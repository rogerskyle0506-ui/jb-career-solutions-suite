/**
 * @file    core/engine/score-resume.js
 * @purpose Transparent, deterministic 100-point recruiter-led résumé scoring
 *          engine for JB Career Solutions (Canadian English standards).
 * @version 1.0.0
 *
 * Design principles:
 * - Zero paid AI APIs; same input always produces the exact same score.
 * - Evaluates document quality only — never personal trustworthiness or hiring odds.
 * - Never automatically penalizes employment gaps, international experience,
 *   or non-quantifiable achievements when clear scope/impact is demonstrated.
 * - Reads editable weights and rules from core/config/rubric.config.json.
 */

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function getTierFromPercent(pct) {
  if (pct >= 85) return "strong";
  if (pct >= 70) return "solid";
  if (pct >= 55) return "developing";
  return "priority";
}

function buildSectionMap(lines, standardHeadings) {
  const found = {};
  const ordered = [];

  lines.forEach((line, idx) => {
    const clean = line
      .replace(/[:\-–—|]+$/g, "")
      .replace(/^[•●▪◦\-*\s]+/, "")
      .trim()
      .toLowerCase();

    if (clean.length < 3 || clean.length > 48) return;

    for (const [sectionKey, variants] of Object.entries(standardHeadings || {})) {
      if (variants.some((v) => clean === v || clean.startsWith(`${v} `))) {
        if (found[sectionKey] === undefined) {
          found[sectionKey] = idx;
          ordered.push({ key: sectionKey, lineIndex: idx, raw: line });
        }
      }
    }
  });

  return { found, ordered };
}

function collectActionVerbSet(lexicon) {
  const all = new Set();
  const leadership = new Set();
  const groups = lexicon?.strongActionVerbs || {};
  for (const [groupName, verbs] of Object.entries(groups)) {
    for (const v of verbs) {
      all.add(v.toLowerCase());
      if (groupName === "leadership") leadership.add(v.toLowerCase());
    }
  }
  return { all, leadership };
}

function extractCandidateBullets(parsed) {
  if (parsed.bulletLines && parsed.bulletLines.length >= 3) {
    return parsed.bulletLines.map((b) =>
      b.replace(/^([•●▪◦‣–—\-*]|\d+[.)])\s+/, "").trim()
    );
  }
  // Fallback when PDF/DOCX strips bullet glyphs: treat mid-length action lines as bullets
  return (parsed.lines || []).filter(
    (line) => line.length >= 38 && line.length <= 260 && !/@/.test(line)
  );
}

function detectDateFormats(text) {
  const styles = new Set();
  if (/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}\b/i.test(text)) {
    styles.add("month_name_year");
  }
  if (/\b(?:0?[1-9]|1[0-2])\/\d{4}\b/.test(text)) {
    styles.add("mm_yyyy_slash");
  }
  if (/\b\d{4}-\d{2}\b/.test(text)) {
    styles.add("yyyy_mm_iso");
  }
  const yearMatches = text.match(/\b(19|20)\d{2}\b/g) || [];
  return { styles: Array.from(styles), yearCount: yearMatches.length };
}

function evaluateAtsCategory(parsed, textLower, sectionMap, canadianDict, catConfig) {
  const checks = [];
  const canadianNotes = [];
  const strengths = [];

  // 1. Extractable text (5)
  const c1 = catConfig.checks[0];
  let s1 = c1.maxPoints;
  let r1 = "Clean, machine-readable text extracted with no encoding corruption.";
  if (parsed.layoutSignals?.garbledRatio > 0.015) {
    s1 = Math.max(2, c1.maxPoints - 2);
    r1 = "Some unusual character symbols were detected; exporting directly from Word or Google Docs improves ATS parsing.";
  } else if (parsed.wordCount < 180) {
    s1 = Math.max(2, c1.maxPoints - 2);
    r1 = "Very limited text was extracted. Make sure key sections are not embedded inside graphics or text boxes.";
  } else {
    strengths.push("Your résumé text extracts cleanly for Applicant Tracking Systems (ATS).");
  }
  checks.push({ id: c1.id, label: c1.label, score: s1, maxPoints: c1.maxPoints, reason: r1 });

  // 2. Standard headings (5)
  const c2 = catConfig.checks[1];
  const coreKeys = ["experience", "education", "skills"];
  const presentCore = coreKeys.filter((k) => sectionMap.found[k] !== undefined);
  const hasSummaryOrProjects =
    sectionMap.found.summary !== undefined || sectionMap.found.projectsOrVolunteer !== undefined;
  let s2 = c2.maxPoints;
  let r2 = "Recognizable Canadian ATS headings (Experience, Education, Skills) are clearly present.";
  if (presentCore.length === 3 && hasSummaryOrProjects) {
    s2 = c2.maxPoints;
    strengths.push("Standard section headings make your résumé easy for both ATS software and recruiters to scan.");
  } else if (presentCore.length === 3) {
    s2 = c2.maxPoints - 1;
    r2 = "Core headings are present; adding a clear 'Professional Summary' heading can further strengthen top-of-page clarity.";
  } else if (presentCore.length === 2) {
    const missing = coreKeys.filter((k) => !presentCore.includes(k)).join(", ");
    s2 = Math.max(2, c2.maxPoints - 2);
    r2 = `Missing a clearly labelled standard heading for: ${missing}. Use plain headings like 'Work Experience', 'Skills', and 'Education'.`;
  } else {
    s2 = 1;
    r2 = "Standard section headings were not clearly detected. Use simple, recognizable headings so ATS parsers categorize your background accurately.";
  }
  checks.push({ id: c2.id, label: c2.label, score: s2, maxPoints: c2.maxPoints, reason: r2 });

  // 3. Layout & table safety (5)
  const c3 = catConfig.checks[2];
  let s3 = c3.maxPoints;
  let r3 = "Single-column, ATS-safe structure with no complex table or column traps detected.";
  const layoutFlags = [];
  if (parsed.layoutSignals?.hasTables) layoutFlags.push("Word tables");
  if (parsed.layoutSignals?.hasMultiColumnLayout) layoutFlags.push("multi-column layout");
  if (parsed.layoutSignals?.hasEmbeddedImages) layoutFlags.push("embedded images");

  if (layoutFlags.length >= 2) {
    s3 = Math.max(1, c3.maxPoints - 3);
    r3 = `Detected ${layoutFlags.join(" and ")}. Older Canadian ATS platforms can scramble text order inside tables or multi-column templates.`;
  } else if (layoutFlags.length === 1) {
    s3 = Math.max(2, c3.maxPoints - 2);
    r3 = `Detected ${layoutFlags[0]}. A clean single-column layout gives the most reliable ATS reading order.`;
  }
  checks.push({ id: c3.id, label: c3.label, score: s3, maxPoints: c3.maxPoints, reason: r3 });

  // 4. Contact clarity & Canadian privacy hygiene (5)
  const c4 = catConfig.checks[3];
  const hasEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(parsed.rawText);
  const hasPhone = /(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/.test(parsed.rawText);
  const provinces = canadianDict?.canadianProvincesAndTerritories || [];
  const hasLocation = provinces.some((p) =>
    new RegExp(`\\b${escapeRegex(p)}\\b`, p.length === 2 ? "" : "i").test(parsed.rawText)
  );

  const personalInfoFound = [];
  for (const item of canadianDict?.unnecessaryPersonalInfoPatterns || []) {
    if (new RegExp(item.pattern, "i").test(parsed.rawText)) {
      personalInfoFound.push(item.label);
    }
  }

  let s4 = c4.maxPoints;
  const contactIssues = [];
  if (!hasEmail) {
    s4 -= 2;
    contactIssues.push("email address");
  }
  if (!hasPhone) {
    s4 -= 1;
    contactIssues.push("phone number");
  }
  if (personalInfoFound.length > 0) {
    s4 -= 2;
    canadianNotes.push(
      `Remove unnecessary personal details (${personalInfoFound.join(", ")}). Canadian hiring standards exclude photos, DOB, SIN, and marital status.`
    );
  } else {
    canadianNotes.push(
      "Privacy-clean header: no unnecessary personal identifiers (such as SIN, DOB, or marital status) were detected."
    );
  }

  if (/\b\d{1,5}\s+[A-Za-z]+\s+(Street|St\.|Avenue|Ave\.|Road|Rd\.|Drive|Dr\.|Boulevard|Blvd\.|Crescent|Cres\.)\b/i.test(parsed.rawText)) {
    canadianNotes.push(
      "Tip: City and Province (e.g., Toronto, ON) is preferred over a full street address on modern Canadian résumés."
    );
  } else if (hasLocation) {
    canadianNotes.push("Location formatting aligns well with Canadian city/province conventions.");
  }

  s4 = clamp(s4, 0, c4.maxPoints);
  let r4 = "Core contact details are clear and aligned with Canadian privacy norms.";
  if (contactIssues.length > 0 && personalInfoFound.length > 0) {
    r4 = `Missing ${contactIssues.join(" and ")}, and includes unnecessary personal details (${personalInfoFound.join(", ")}).`;
  } else if (contactIssues.length > 0) {
    r4 = `Could not clearly detect ${contactIssues.join(" or ")} in plain text. Avoid placing contact details solely inside Word headers or graphics.`;
  } else if (personalInfoFound.length > 0) {
    r4 = `Includes personal details not recommended on Canadian résumés: ${personalInfoFound.join(", ")}.`;
  }
  checks.push({ id: c4.id, label: c4.label, score: s4, maxPoints: c4.maxPoints, reason: r4 });

  const score = checks.reduce((sum, ch) => sum + ch.score, 0);
  return {
    category: {
      id: catConfig.id,
      label: catConfig.label,
      description: catConfig.description,
      score,
      maxPoints: catConfig.maxPoints,
      percent: Math.round((score / catConfig.maxPoints) * 100),
      checks,
    },
    strengths,
    canadianNotes,
  };
}

function evaluatePresentationCategory(parsed, sectionMap, stageRule, canadianDict, catConfig) {
  const checks = [];
  const strengths = [];
  const canadianNotes = [];

  // 1. Career-stage length fit (4)
  const c1 = catConfig.checks[0];
  const [minW, maxW] = stageRule.idealWordRange || [350, 950];
  const [minP, maxP] = stageRule.recommendedPages || [1, 2];
  let s1 = c1.maxPoints;
  let r1 = `Length (${parsed.wordCount} words, ~${parsed.pageCount} page${parsed.pageCount === 1 ? "" : "s"}) fits well for the ${stageRule.label} stage.`;

  if (parsed.wordCount < minW * 0.72) {
    s1 = Math.max(1, c1.maxPoints - 2);
    r1 = `At ${parsed.wordCount} words, this draft is brief for a ${stageRule.label} résumé (typical range: ${minW}–${maxW} words). Expand key outcomes and scope.`;
  } else if (parsed.wordCount > maxW * 1.35 || parsed.pageCount > maxP + 1) {
    s1 = Math.max(1, c1.maxPoints - 2);
    r1 = `At ${parsed.wordCount} words (~${parsed.pageCount} pages), this runs long for a ${stageRule.label} résumé (typical Canadian target: ${minP}–${maxP} pages). Tighten older or repetitive bullets.`;
  } else if (parsed.wordCount < minW || parsed.wordCount > maxW) {
    s1 = c1.maxPoints - 1;
    r1 = `Length (${parsed.wordCount} words) is slightly outside the typical ${minW}–${maxW} word target for ${stageRule.label}; minor trimming or expansion could sharpen readability.`;
  } else {
    strengths.push(`Document length is well calibrated for the ${stageRule.label} stage.`);
  }
  checks.push({ id: c1.id, label: c1.label, score: s1, maxPoints: c1.maxPoints, reason: r1 });

  // 2. Logical section order & hierarchy (4)
  const c2 = catConfig.checks[1];
  let s2 = c2.maxPoints;
  let r2 = "Section flow prioritizes high-value information near the top of page one.";
  const summaryIdx = sectionMap.found.summary;
  const expIdx = sectionMap.found.experience;
  const eduIdx = sectionMap.found.education;

  if (sectionMap.ordered.length < 3) {
    s2 = Math.max(1, c2.maxPoints - 2);
    r2 = "Clear section breaks and hierarchy are limited. Group content into distinct sections (Summary, Core Skills, Experience, Education).";
  } else if (
    stageRule.label !== "Recent Graduate" &&
    eduIdx !== undefined &&
    expIdx !== undefined &&
    eduIdx < expIdx
  ) {
    s2 = c2.maxPoints - 1;
    r2 = "Education appears before Experience. For experienced professionals, leading with Summary and Work Experience usually grabs recruiter attention faster.";
  } else if (summaryIdx !== undefined && summaryIdx > 12) {
    s2 = c2.maxPoints - 1;
    r2 = "Summary appears fairly low on the page; keep your opening headline and value summary right below contact details.";
  }
  checks.push({ id: c2.id, label: c2.label, score: s2, maxPoints: c2.maxPoints, reason: r2 });

  // 3. Date & format consistency (4)
  const c3 = catConfig.checks[2];
  const dateInfo = detectDateFormats(parsed.rawText);
  let s3 = c3.maxPoints;
  let r3 = "Date styling appears consistent across your timeline.";
  if (dateInfo.styles.length > 1) {
    s3 = Math.max(1, c3.maxPoints - 2);
    r3 = "Mixed date formats detected (for example, combining '03/2022' with 'Mar 2022'). Pick one clean Canadian style such as 'Jan 2022 – Present'.";
    canadianNotes.push("Standardize dates to a single format (for example, 'Mon YYYY – Mon YYYY') across all roles.");
  } else if (dateInfo.yearCount < 2) {
    s3 = Math.max(2, c3.maxPoints - 1);
    r3 = "Few timeline years were detected. Clear start and end dates help recruiters follow career progression.";
  }
  checks.push({ id: c3.id, label: c3.label, score: s3, maxPoints: c3.maxPoints, reason: r3 });

  // 4. Bullet balance & whitespace (3)
  const c4 = catConfig.checks[3];
  const longLines = (parsed.lines || []).filter((l) => l.length > 230).length;
  let s4 = c4.maxPoints;
  let r4 = "Good scannability with concise bullet points rather than dense walls of text.";
  if (parsed.bulletLines.length < 4 && longLines >= 3) {
    s4 = 1;
    r4 = "Large paragraph blocks reduce skimmability. Break role highlights into crisp 1–2 line bullet points.";
  } else if (longLines >= 3) {
    s4 = c4.maxPoints - 1;
    r4 = `${longLines} very long text blocks detected. Trimming bullets to 1–2 lines makes achievements stand out during a 10-second recruiter scan.`;
  } else if (parsed.bulletLines.length >= 6) {
    strengths.push("Clean bullet-point formatting supports fast recruiter scanning.");
  }
  checks.push({ id: c4.id, label: c4.label, score: s4, maxPoints: c4.maxPoints, reason: r4 });

  // Advisory check for "References available upon request"
  const hasRefLine = (canadianDict?.referencesLinePatterns || []).some((p) =>
    parsed.rawText.toLowerCase().includes(p)
  );
  if (hasRefLine) {
    canadianNotes.push(
      "You can remove 'References available upon request' to reclaim space—Canadian employers assume references are available when requested."
    );
  }

  const score = checks.reduce((sum, ch) => sum + ch.score, 0);
  return {
    category: {
      id: catConfig.id,
      label: catConfig.label,
      description: catConfig.description,
      score,
      maxPoints: catConfig.maxPoints,
      percent: Math.round((score / catConfig.maxPoints) * 100),
      checks,
    },
    strengths,
    canadianNotes,
  };
}

function evaluateGrammarCategory(parsed, bullets, canadianDict, lexicon, catConfig) {
  const checks = [];
  const strengths = [];
  const canadianNotes = [];
  const textLower = parsed.rawText.toLowerCase();

  // 1. Canadian English spelling consistency (4)
  const c1 = catConfig.checks[0];
  const nonCaHits = [];
  for (const pair of canadianDict?.spellingPairs || []) {
    const rx = new RegExp(`\\b${escapeRegex(pair.nonCanadian)}\\b`, "i");
    if (rx.test(parsed.rawText)) {
      nonCaHits.push(`${pair.nonCanadian} → ${pair.canadian}`);
    }
  }
  let s1 = c1.maxPoints;
  let r1 = "Spelling aligns consistently with Canadian English conventions.";
  if (nonCaHits.length >= 4) {
    s1 = Math.max(1, c1.maxPoints - 2);
    r1 = `Multiple non-Canadian spellings found (e.g., ${nonCaHits.slice(0, 4).join(", ")}). Using consistent Canadian English strengthens polish for Canadian employers.`;
    canadianNotes.push(`Canadian spelling updates suggested: ${nonCaHits.slice(0, 4).join(", ")}.`);
  } else if (nonCaHits.length >= 1) {
    s1 = c1.maxPoints - 1;
    r1 = `Non-Canadian spelling detected (${nonCaHits.slice(0, 3).join(", ")}). Switch to consistent Canadian English.`;
    canadianNotes.push(`Minor Canadian spelling check: ${nonCaHits.slice(0, 3).join(", ")}.`);
  } else {
    strengths.push("Writing follows clean Canadian English spelling conventions.");
  }
  checks.push({ id: c1.id, label: c1.label, score: s1, maxPoints: c1.maxPoints, reason: r1 });

  // 2. Tense & mechanics consistency (4)
  const c2 = catConfig.checks[1];
  const firstPersonHits = (parsed.rawText.match(/\b(I|me|my|myself)\b/g) || []).length;
  const doubleSpaces = (parsed.rawText.match(/\s{2,}/g) || []).length;
  const gerundOpeners = bullets.filter((b) => /^[A-Za-z]+ing\b/.test(b)).length;
  let s2 = c2.maxPoints;
  const mechIssues = [];

  if (firstPersonHits >= 3) {
    s2 -= 2;
    mechIssues.push("first-person pronouns ('I', 'my')—use implied first-person résumé style instead");
  } else if (firstPersonHits >= 1) {
    s2 -= 1;
    mechIssues.push("occasional first-person pronouns ('I'/'my')");
  }
  if (gerundOpeners >= 3) {
    s2 -= 1;
    mechIssues.push("bullets starting with '-ing' verbs (e.g., 'Managing...')—use crisp past tense for prior roles and present tense for current roles");
  }
  if (doubleSpaces >= 8) {
    s2 -= 1;
    mechIssues.push("irregular spacing/punctuation");
  }
  s2 = clamp(s2, 1, c2.maxPoints);
  const r2 =
    mechIssues.length === 0
      ? "Consistent verb phrasing and clean résumé mechanics."
      : `Refinements suggested: ${mechIssues.join("; ")}.`;
  checks.push({ id: c2.id, label: c2.label, score: s2, maxPoints: c2.maxPoints, reason: r2 });

  // 3. Clarity & vague filler check (4)
  const c3 = catConfig.checks[2];
  const fillerHits = [];
  for (const phrase of lexicon?.vagueFillerPhrases || []) {
    if (textLower.includes(phrase.toLowerCase())) {
      fillerHits.push(phrase);
    }
  }
  let s3 = c3.maxPoints;
  let r3 = "Language stays concrete and avoids generic résumé clichés.";
  if (fillerHits.length >= 4) {
    s3 = 1;
    r3 = `Frequent vague buzzwords detected (${fillerHits.slice(0, 4).join(", ")}). Replace self-descriptions with concrete proof of your work.`;
  } else if (fillerHits.length >= 2) {
    s3 = c3.maxPoints - 2;
    r3 = `Vague filler phrases found (${fillerHits.slice(0, 3).join(", ")}). Show these qualities through specific examples instead of labels.`;
  } else if (fillerHits.length === 1) {
    s3 = c3.maxPoints - 1;
    r3 = `Minor cliché detected ('${fillerHits[0]}'). Replacing it with a concrete result makes the line stronger.`;
  } else {
    strengths.push("Writing avoids generic filler phrases in favour of clearer, professional language.");
  }
  checks.push({ id: c3.id, label: c3.label, score: s3, maxPoints: c3.maxPoints, reason: r3 });

  // 4. Repetition control (3)
  const c4 = catConfig.checks[3];
  const openerCounts = new Map();
  for (const b of bullets) {
    const firstWord = (b.split(/\s+/)[0] || "").toLowerCase().replace(/[^a-z]/g, "");
    if (firstWord.length >= 3) {
      openerCounts.set(firstWord, (openerCounts.get(firstWord) || 0) + 1);
    }
  }
  const repeatedOpeners = Array.from(openerCounts.entries())
    .filter(([, count]) => count >= 3)
    .map(([word, count]) => `'${word}' (${count}x)`);

  let s4 = c4.maxPoints;
  let r4 = "Strong variety in opening action verbs across experience bullets.";
  if (repeatedOpeners.length >= 2) {
    s4 = 1;
    r4 = `Repeated bullet openers detected: ${repeatedOpeners.slice(0, 3).join(", ")}. Vary your opening verbs so distinct contributions stand out.`;
  } else if (repeatedOpeners.length === 1) {
    s4 = c4.maxPoints - 1;
    r4 = `Opening verb ${repeatedOpeners[0]} repeats frequently; rotating in more specific verbs adds punch.`;
  }
  checks.push({ id: c4.id, label: c4.label, score: s4, maxPoints: c4.maxPoints, reason: r4 });

  const score = checks.reduce((sum, ch) => sum + ch.score, 0);
  return {
    category: {
      id: catConfig.id,
      label: catConfig.label,
      description: catConfig.description,
      score,
      maxPoints: catConfig.maxPoints,
      percent: Math.round((score / catConfig.maxPoints) * 100),
      checks,
    },
    strengths,
    canadianNotes,
    diagnostics: { nonCaHits, fillerHits, repeatedOpeners },
  };
}

function evaluateImpactCategory(parsed, bullets, stageRule, lexicon, catConfig) {
  const checks = [];
  const strengths = [];
  const textLower = parsed.rawText.toLowerCase();
  const { all: allVerbs, leadership: leadershipVerbs } = collectActionVerbSet(lexicon);
  const dutyOpeners = lexicon?.dutyBasedOpeners || [];
  const qualitativeTerms = lexicon?.qualitativeImpactIndicators || [];

  const totalBullets = Math.max(1, bullets.length);

  // 1. Accomplishments over generic responsibilities (8)
  const c1 = catConfig.checks[0];
  let dutyHits = 0;
  let strongVerbBullets = 0;

  for (const b of bullets) {
    const bLower = b.toLowerCase();
    if (dutyOpeners.some((d) => bLower.startsWith(d) || bLower.includes(` ${d} `))) {
      dutyHits += 1;
    }
    const firstWord = (bLower.split(/\s+/)[0] || "").replace(/[^a-z]/g, "");
    if (allVerbs.has(firstWord)) {
      strongVerbBullets += 1;
    }
  }

  const dutyRatio = dutyHits / totalBullets;
  const strongRatio = strongVerbBullets / totalBullets;
  let s1 = c1.maxPoints;
  let r1 = "Bullets emphasize active contributions and deliverables rather than passive job duties.";

  if (dutyHits >= 4 || dutyRatio > 0.35) {
    s1 = Math.max(2, c1.maxPoints - 5);
    r1 = `${dutyHits} bullets read like generic responsibilities ('responsible for', 'duties included'). Reframe around what you delivered, improved, or solved.`;
  } else if (dutyHits >= 2 || strongRatio < 0.3) {
    s1 = Math.max(4, c1.maxPoints - 3);
    r1 = "Several bullets describe routine duties rather than outcomes. Lead with strong action verbs and show the result of your work.";
  } else if (dutyHits === 1 || strongRatio < 0.45) {
    s1 = c1.maxPoints - 1;
    r1 = "Mostly accomplishment-focused; a few remaining duty-style lines can be tightened into outcome statements.";
  } else {
    strengths.push("Experience bullets lead with strong action verbs and focus on active deliverables.");
  }
  checks.push({ id: c1.id, label: c1.label, score: s1, maxPoints: c1.maxPoints, reason: r1 });

  // 2. Evidence of impact — metrics OR qualitative scope (8)
  // Fairness guardrail: non-quantifiable achievements are credited when scope/outcome is clear.
  const c2 = catConfig.checks[1];
  const metricMatches =
    parsed.rawText.match(
      /(\$\s?\d[\d,.]*[kmbKMB]?|\b\d+(?:\.\d+)?%|\b\d{1,3}(?:,\d{3})+\+?|\b\d+\+\s*(?:clients|customers|projects|staff|employees|team|accounts|locations|sites|users|stores|patients|students))/gi
    ) || [];

  const qualitativeHits = qualitativeTerms.filter((term) =>
    textLower.includes(term.toLowerCase())
  );

  const combinedImpactSignals =
    metricMatches.length + Math.min(4, Math.ceil(qualitativeHits.length * 0.75));
  const targetSignals = stageRule.targetImpactSignals || 4;

  let s2 = c2.maxPoints;
  let r2 =
    "Strong evidence of impact combining measurable results and/or clear operational scope.";

  if (combinedImpactSignals >= targetSignals + 2) {
    s2 = c2.maxPoints;
    strengths.push(
      metricMatches.length >= 2
        ? "Clear measurable results and scope help recruiters quickly see the scale of your impact."
        : "Clear qualitative scope and outcomes demonstrate meaningful value even without heavy numbers."
    );
  } else if (combinedImpactSignals >= targetSignals) {
    s2 = c2.maxPoints - 1;
    r2 = "Good evidence of impact. Adding 1–2 more concrete results or scope markers (team size, volume, quality gains) will raise recruiter confidence further.";
  } else if (combinedImpactSignals >= Math.max(1, Math.floor(targetSignals / 2))) {
    s2 = Math.max(3, c2.maxPoints - 3);
    r2 = "Some impact signals appear, though many bullets could clarify scope, scale, or outcome (measurable where available, or clear qualitative impact where numbers do not apply).";
  } else {
    s2 = Math.max(2, c2.maxPoints - 5);
    r2 = "Very few measurable results or clear scope indicators detected. Add context on volume, stakeholders, process improvements, or outcomes without inventing figures.";
  }
  checks.push({ id: c2.id, label: c2.label, score: s2, maxPoints: c2.maxPoints, reason: r2 });

  // 3. Ownership, initiative & leadership signals (5)
  const c3 = catConfig.checks[2];
  let leadershipHits = 0;
  for (const b of bullets) {
    const firstWord = (b.toLowerCase().split(/\s+/)[0] || "").replace(/[^a-z]/g, "");
    if (leadershipVerbs.has(firstWord)) leadershipHits += 1;
  }
  const leadershipNeeded =
    stageRule.leadershipWeight === "high" ? 3 : stageRule.leadershipWeight === "low" ? 1 : 2;

  let s3 = c3.maxPoints;
  let r3 = `Ownership and leadership signals align well with the ${stageRule.label} level.`;
  if (leadershipHits >= leadershipNeeded) {
    s3 = c3.maxPoints;
  } else if (leadershipHits >= 1 || strongVerbBullets >= 4) {
    s3 = stageRule.leadershipWeight === "high" ? c3.maxPoints - 2 : c3.maxPoints - 1;
    r3 =
      stageRule.leadershipWeight === "high"
        ? `For ${stageRule.label} roles, highlight stronger leadership ownership (team size, cross-functional direction, mentoring, or budget accountability).`
        : "Good ownership overall; highlighting where you led initiatives, trained peers, or owned outcomes will add strength.";
  } else {
    s3 = Math.max(1, c3.maxPoints - 3);
    r3 = "Limited ownership verbs detected. Start bullets with verbs that show initiative (e.g., Led, Built, Streamlined, Resolved, Coordinated).";
  }
  checks.push({ id: c3.id, label: c3.label, score: s3, maxPoints: c3.maxPoints, reason: r3 });

  // 4. Progression & scope of responsibility (4) — NEVER penalizes gaps
  const c4 = catConfig.checks[3];
  const dateYears = (parsed.rawText.match(/\b(19|20)\d{2}\b/g) || []).length;
  const hasScopeWords =
    /\b(promoted|expanded|scaled|advanced|led|managed|oversaw|multi-site|portfolio|cross-functional|enterprise|senior|lead|principal|supervisor|director|co-op|capstone|project)\b/i.test(
      parsed.rawText
    );
  let s4 = c4.maxPoints;
  let r4 = "Scope of responsibility and career story come through clearly (employment gaps are never penalized).";
  if (!hasScopeWords && dateYears < 2) {
    s4 = Math.max(2, c4.maxPoints - 2);
    r4 = "Clarify the scope of each role (who you supported, systems/projects owned, or growing responsibilities) so recruiters can trace your progression.";
  } else if (!hasScopeWords) {
    s4 = c4.maxPoints - 1;
    r4 = "Adding brief scope context under each role (team, clientele, or project complexity) makes your progression easier to see.";
  }
  checks.push({ id: c4.id, label: c4.label, score: s4, maxPoints: c4.maxPoints, reason: r4 });

  const score = checks.reduce((sum, ch) => sum + ch.score, 0);
  return {
    category: {
      id: catConfig.id,
      label: catConfig.label,
      description: catConfig.description,
      score,
      maxPoints: catConfig.maxPoints,
      percent: Math.round((score / catConfig.maxPoints) * 100),
      checks,
    },
    strengths,
    diagnostics: { dutyHits, metricCount: metricMatches.length, qualitativeCount: qualitativeHits.length },
  };
}

function evaluatePositioningCategory(parsed, sectionMap, stageRule, canadianDict, lexicon, catConfig) {
  const checks = [];
  const strengths = [];
  const canadianNotes = [];
  const textLower = parsed.rawText.toLowerCase();

  // 1. Target headline & value summary (7)
  const c1 = catConfig.checks[0];
  const hasSummary = sectionMap.found.summary !== undefined;
  const hasGenericObjective = (canadianDict?.genericObjectivePatterns || []).some((pattern) =>
    new RegExp(pattern, "i").test(parsed.rawText)
  );
  const topLines = (parsed.lines || []).slice(0, 8).join(" ");
  const hasHeadlineSignal = topLines.includes("|") || topLines.includes("•") || hasSummary;

  let s1 = c1.maxPoints;
  let r1 = "Strong top-of-page positioning with a focused professional summary.";
  if (hasGenericObjective) {
    s1 = Math.max(2, c1.maxPoints - 4);
    r1 = "Opens with a generic objective statement ('seeking a challenging role...'). Replace it with a 2–3 line summary stating what you bring to an employer.";
    canadianNotes.push("Replace generic career objectives with an employer-focused Professional Summary.");
  } else if (!hasSummary && !hasHeadlineSignal) {
    s1 = Math.max(3, c1.maxPoints - 3);
    r1 = "No dedicated Professional Summary or target headline detected at the top. A 3-line summary anchors your direction immediately.";
  } else if (!hasSummary) {
    s1 = c1.maxPoints - 2;
    r1 = "Headline cues are present, but adding a concise Professional Summary section will clarify your value proposition even faster.";
  } else {
    strengths.push("Top-of-page Professional Summary helps recruiters grasp your positioning quickly.");
  }
  checks.push({ id: c1.id, label: c1.label, score: s1, maxPoints: c1.maxPoints, reason: r1 });

  // 2. Operating level & role alignment (6)
  const c2 = catConfig.checks[1];
  const execSignals = (lexicon?.senioritySignals?.executive || []).filter((w) =>
    new RegExp(`\\b${escapeRegex(w)}\\b`, "i").test(parsed.rawText)
  );
  const mgrSignals = (lexicon?.senioritySignals?.manager || []).filter((w) =>
    new RegExp(`\\b${escapeRegex(w)}\\b`, "i").test(parsed.rawText)
  );
  const earlySignals = (lexicon?.senioritySignals?.earlyCareer || []).filter((w) =>
    new RegExp(`\\b${escapeRegex(w)}\\b`, "i").test(parsed.rawText)
  );

  let s2 = c2.maxPoints;
  let r2 = `Role framing communicates a clear operating level for the ${stageRule.label} stage.`;
  if (stageRule.label === "Executive" && execSignals.length < 2) {
    s2 = Math.max(2, c2.maxPoints - 3);
    r2 = "For Executive positioning, elevate strategic scope (enterprise leadership, P&L, governance, or organizational transformation) near the top.";
  } else if (stageRule.label === "Manager" && mgrSignals.length < 2 && execSignals.length === 0) {
    s2 = Math.max(3, c2.maxPoints - 2);
    r2 = "For Manager roles, surface people/operations leadership, coaching, and team scope more clearly in your summary and titles.";
  } else if (stageRule.label === "Recent Graduate" && (earlySignals.length >= 1 || sectionMap.found.projectsOrVolunteer !== undefined)) {
    s2 = c2.maxPoints;
    strengths.push("Projects, academic work, or early-career experience are positioned constructively for a recent graduate.");
  } else if (!hasSummary && execSignals.length === 0 && mgrSignals.length === 0 && earlySignals.length === 0) {
    s2 = c2.maxPoints - 2;
    r2 = "Operating level is slightly understated. Clarify your target role level and scope in your opening headline and summary.";
  }
  checks.push({ id: c2.id, label: c2.label, score: s2, maxPoints: c2.maxPoints, reason: r2 });

  // 3. Transferable & core skills focus (6)
  const c3 = catConfig.checks[2];
  const hasSkillsSection = sectionMap.found.skills !== undefined;
  let s3 = c3.maxPoints;
  let r3 = "Dedicated Core Skills / Competencies section reinforces your target direction.";
  if (!hasSkillsSection) {
    s3 = Math.max(2, c3.maxPoints - 3);
    r3 =
      stageRule.transferableEmphasis === "high"
        ? "Add a dedicated 'Core & Transferable Skills' section near the top so recruiters immediately see how your background connects to your target field."
        : "Add a clearly labelled 'Core Competencies' or 'Skills' section with 8–14 relevant capabilities.";
  } else if (stageRule.transferableEmphasis === "high" && !hasSummary) {
    s3 = c3.maxPoints - 1;
    r3 = "Skills section is present; pairing it with a tailored summary bridges your transferable strengths directly to your target role.";
  } else {
    strengths.push("Dedicated Skills section makes your core capabilities easy to scan.");
  }
  checks.push({ id: c3.id, label: c3.label, score: s3, maxPoints: c3.maxPoints, reason: r3 });

  // 4. Canadian & international credential recognition (6)
  // Fairness guardrail: Canadian and international credentials are weighted equally.
  const c4 = catConfig.checks[3];
  const designations = canadianDict?.credentialRecognition?.canadianAndGlobalDesignations || [];
  const equivalencySignals = canadianDict?.credentialRecognition?.equivalencySignals || [];

  const matchedDesignations = designations.filter((d) =>
    new RegExp(`\\b${escapeRegex(d)}\\b`, d.length <= 3 ? "" : "i").test(parsed.rawText)
  );
  const matchedEquivalency = equivalencySignals.filter((e) =>
    textLower.includes(e.toLowerCase())
  );
  const hasEduOrCert =
    sectionMap.found.education !== undefined || sectionMap.found.certifications !== undefined;

  let s4 = c4.maxPoints;
  let r4 = "Education and credentials are presented clearly and recognized equally whether earned in Canada or internationally.";

  if (matchedDesignations.length > 0) {
    canadianNotes.push(
      `Credentials recognized (${matchedDesignations.slice(0, 4).join(", ")}). Both Canadian and international designations are valued equally.`
    );
  }
  if (stageRule.label === "Newcomer to Canada") {
    if (matchedEquivalency.length > 0) {
      canadianNotes.push(
        "Great detail: credential equivalency context (e.g., WES/ECA) helps Canadian recruiters understand international qualifications immediately."
      );
    } else {
      canadianNotes.push(
        "Newcomer tip: your international experience is a real asset—never downplay it. Where helpful, add a brief parenthetical note on employer scale or ECA/WES status."
      );
    }
  }
  if (!hasEduOrCert && matchedDesignations.length === 0) {
    s4 = Math.max(3, c4.maxPoints - 2);
    r4 = "No dedicated Education or Certifications section detected. Include relevant degrees, diplomas, trades tickets, or professional development.";
  }
  checks.push({ id: c4.id, label: c4.label, score: s4, maxPoints: c4.maxPoints, reason: r4 });

  const score = checks.reduce((sum, ch) => sum + ch.score, 0);
  return {
    category: {
      id: catConfig.id,
      label: catConfig.label,
      description: catConfig.description,
      score,
      maxPoints: catConfig.maxPoints,
      percent: Math.round((score / catConfig.maxPoints) * 100),
      checks,
    },
    strengths,
    canadianNotes,
    diagnostics: { hasGenericObjective, hasSummary, hasSkillsSection },
  };
}

/**
 * Generates Top 3 Priority Improvements with practical before-and-after
 * rewrite patterns using neutral placeholders — never inventing experience.
 */
function buildPriorityImprovements(categories) {
  const templates = {
    accomplishments_over_duties: {
      title: "Reframe Generic Duties Into Accomplishments",
      action: "Replace passive openers ('Responsible for...') with an action verb + what you owned + the practical outcome.",
      before: "Responsible for handling customer inquiries and updating account records.",
      after: "Resolved [type of client inquiries] across [channel/volume], maintaining [service quality or turnaround standard] and clean account documentation.",
    },
    evidence_of_impact_metrics_or_scope: {
      title: "Add Measurable Results or Clear Operational Scope",
      action: "Show scale where you have numbers—and where work isn't numerical, clarify complexity, stakeholders, or quality impact.",
      before: "Assisted with onboarding new staff and improving team workflows.",
      after: "Streamlined onboarding documentation for [team/department], helping new hires ramp up smoothly while supporting [stakeholder group or compliance standard].",
    },
    target_value_proposition_and_headline: {
      title: "Lead With a Targeted Professional Summary",
      action: "Swap generic objectives for a 2–3 line employer-focused summary naming your target focus and core strengths.",
      before: "Objective: Seeking a challenging role where I can utilize my skills and grow.",
      after: "[Target Role Title] bringing [X years / background] in [core specialty 1] and [core specialty 2], known for [key verified strength or operational outcome].",
    },
    operating_level_and_scope_clarity: {
      title: "Clarify Your Operating Level & Role Scope",
      action: "Make your seniority and decision-making scope unmistakable in your opening headline and role descriptions.",
      before: "Worked closely with internal teams on operational initiatives.",
      after: "Coordinated [project or operational scope] across [departments/stakeholders], aligning [deliverable] with [business or service priority].",
    },
    transferable_and_core_skills_focus: {
      title: "Add a Focused Core & Transferable Skills Section",
      action: "Group 8–14 relevant capabilities under a clear 'Core Competencies' heading right below your summary.",
      before: "Skills buried inside long job descriptions without a scannable summary.",
      after: "Core Competencies: [Key Skill 1] • [Key Skill 2] • [Transferable Strength 3] • [Relevant Tool or Method 4]",
    },
    layout_and_table_safety: {
      title: "Simplify Layout for Canadian ATS Readability",
      action: "Move away from multi-column templates, tables, or text boxes into a crisp single-column layout.",
      before: "Two-column template with contact info and skills placed inside a sidebar table.",
      after: "Single-column layout with Name + City, Province + Email/Phone at the top, followed by standard stacked sections.",
    },
    standard_headings: {
      title: "Use Standard, Recruiter-Recognized Section Headings",
      action: "Rename creative headings to standard labels ATS systems map cleanly.",
      before: "'My Journey' / 'What I Bring to the Table'",
      after: "'Professional Summary' • 'Core Competencies' • 'Work Experience' • 'Education & Credentials'",
    },
    canadian_english_conventions: {
      title: "Align Spelling to Consistent Canadian English",
      action: "Review spelling conventions (-our, -re, -ll-, -ize) so your résumé reads cleanly for Canadian employers.",
      before: "Managed labor scheduling and program center color-coded tracking.",
      after: "Managed labour scheduling and programme centre colour-coded tracking.",
    },
    clarity_and_vague_filler_check: {
      title: "Replace Vague Buzzwords With Concrete Evidence",
      action: "Cut self-labels ('hard worker', 'detail-oriented team player') and show the behaviour in action.",
      before: "Detail-oriented team player with strong communication skills.",
      after: "Collaborated with [team/stakeholders] to review [reports/deliverables], catching discrepancies before [client or regulatory deadline].",
    },
    date_and_format_consistency: {
      title: "Standardize Timeline Dates & Formatting",
      action: "Use one consistent date format across every role and credential.",
      before: "03/2021 - 2023  |  June 2023 to Present",
      after: "Mar 2021 – May 2023  |  Jun 2023 – Present",
    },
    contact_and_canadian_privacy_hygiene: {
      title: "Follow Canadian Header & Privacy Standards",
      action: "Keep only Name, City/Province, Phone, Email, and optional LinkedIn URL—remove personal identifiers.",
      before: "Full street address, DOB, marital status, or photo included in header.",
      after: "[Full Name] | [City, Province] | [Phone] | [Professional Email] | [LinkedIn URL]",
    },
    career_stage_length_fit: {
      title: "Calibrate Résumé Length to Your Career Stage",
      action: "Keep the spotlight on your most relevant 10–15 years (or key projects for early-career roles) within 1–2 crisp pages.",
      before: "Dense multi-page history giving equal space to outdated or repetitive tasks.",
      after: "Concise 1–2 page layout dedicating the most detail to roles and accomplishments aligned with your next target move.",
    },
    leadership_and_ownership_verbs: {
      title: "Strengthen Ownership & Leadership Language",
      action: "Open bullets with decisive verbs that clarify what you led, initiated, or owned.",
      before: "Helped manage shift schedules and assisted new team members.",
      after: "Coordinated [shift/project] scheduling for [team scope] and mentored incoming staff on [core processes or standards].",
    },
  };

  // Rank all individual checks by largest points lost
  const allLost = [];
  for (const cat of categories) {
    for (const ch of cat.checks) {
      const lost = ch.maxPoints - ch.score;
      if (lost > 0) {
        allLost.push({
          categoryLabel: cat.label,
          checkId: ch.id,
          checkLabel: ch.label,
          lost,
          reason: ch.reason,
        });
      }
    }
  }

  allLost.sort((a, b) => b.lost - a.lost);

  const top3 = [];
  for (const item of allLost) {
    if (top3.length >= 3) break;
    const tpl = templates[item.checkId] || {
      title: `Strengthen ${item.checkLabel}`,
      action: item.reason,
      before: "General statement lacking specific context or structure.",
      after: "[Strong Action Verb] + [specific work/project you owned] + [clear outcome or scope using your real experience].",
    };
    top3.push({
      rank: top3.length + 1,
      categoryLabel: item.categoryLabel,
      pointsAvailable: item.lost,
      ...tpl,
    });
  }

  // If the résumé scored near-perfect, still give 1 helpful polish tip
  if (top3.length === 0) {
    top3.push({
      rank: 1,
      categoryLabel: "Role-Specific Tailoring",
      pointsAvailable: 0,
      title: "Tailor Your Top Third for Each Target Posting",
      action: "Your baseline document is strong. Mirror priority phrasing from each specific posting in your Professional Summary and Core Competencies where it genuinely reflects your experience.",
      before: "One master résumé sent unchanged to every application.",
      after: "Core master résumé with a 2-minute summary adjustment aligning your real strengths to the target employer's top priorities.",
    });
  }

  return top3;
}

/**
 * Intelligent, low-pressure service routing placed strictly AFTER full feedback.
 */
function buildServiceRecommendations(overallScore, categories, stageId, rubricConfig, brandConfig) {
  const stageRule = rubricConfig.careerStages?.[stageId] || rubricConfig.careerStages.unspecified;
  const resumePackages = brandConfig.packages?.resumeAndBranding || [];
  const coachingPackages = brandConfig.packages?.coaching || [];
  const freeResources = brandConfig.packages?.freeResources || [];

  const positioningCat = categories.find((c) => c.id === "positioning");
  const primaryPkg =
    resumePackages.find((p) => p.id === stageRule.primaryPackageId) || resumePackages[1];
  const lowPosTrigger = rubricConfig.recommendationPolicy?.routingOverrides?.lowPositioningTriggerPct || 65;

  const secondaryCoachId =
    positioningCat && positioningCat.percent < lowPosTrigger
      ? "career-clarity"
      : stageRule.secondaryCoachingId || "career-clarity";

  const coachingPkg =
    coachingPackages.find((c) => c.id === secondaryCoachId) || coachingPackages[0];
  const blogResource = freeResources.find((r) => r.id === "career-corner-blog") || freeResources[0];

  const cards = [];

  if (overallScore >= (rubricConfig.recommendationPolicy?.routingOverrides?.highScoreFreeResourceThreshold || 85)) {
    cards.push({
      id: blogResource.id,
      tag: "Free Resource • Strong Foundation",
      name: blogResource.name,
      priceLabel: "Free",
      description:
        "Your résumé already has a strong foundation. Explore our Career Corner insights for targeted interview and LinkedIn refinements.",
      ctaLabel: "Explore Career Corner",
      url: blogResource.url,
    });
  }

  if (primaryPkg) {
    cards.push({
      id: primaryPkg.id,
      tag: `Recommended for ${stageRule.label}`,
      name: primaryPkg.name,
      priceLabel: `From $${primaryPkg.resumeOnlyPriceCad} CAD (${primaryPkg.fullPackageName}: $${primaryPkg.fullPackagePriceCad} CAD)`,
      description: primaryPkg.audience,
      ctaLabel: "Explore Résumé Package",
      url: primaryPkg.url,
    });
  }

  if (coachingPkg) {
    cards.push({
      id: coachingPkg.id,
      tag: positioningCat && positioningCat.percent < lowPosTrigger ? "Strategy & Positioning Fit" : "1:1 Career Coaching",
      name: coachingPkg.name,
      priceLabel: `$${coachingPkg.priceCad} CAD • ${coachingPkg.duration}`,
      description: coachingPkg.bestFor,
      ctaLabel: "Explore Coaching",
      url: coachingPkg.url,
    });
  }

  if (cards.length < 3 && blogResource && !cards.some((c) => c.id === blogResource.id)) {
    cards.push({
      id: blogResource.id,
      tag: "Free Canadian Career Resource",
      name: blogResource.name,
      priceLabel: "Free",
      description: blogResource.description,
      ctaLabel: "Read Free Insights",
      url: blogResource.url,
    });
  }

  const rationale =
    positioningCat && positioningCat.percent < lowPosTrigger
      ? `Because Career Positioning had the biggest room to grow for your ${stageRule.label} goals, pairing strategic clarity with recruiter-led writing will make the fastest difference.`
      : `Matched to your ${stageRule.label} context and scorecard results—zero pressure, explore at your own pace.`;

  return { rationale, cards: cards.slice(0, 3) };
}

/**
 * Main deterministic scoring entry point.
 */
export function scoreResume({
  parsedDocument,
  careerStage = "unspecified",
  rubricConfig,
  canadianDict,
  recruitingLexicon,
  brandConfig,
}) {
  const stageKey = rubricConfig.careerStages?.[careerStage] ? careerStage : "unspecified";
  const stageRule = rubricConfig.careerStages[stageKey];
  const textLower = (parsedDocument.rawText || "").toLowerCase();
  const sectionMap = buildSectionMap(parsedDocument.lines || [], recruitingLexicon?.standardHeadings);
  const bullets = extractCandidateBullets(parsedDocument);

  const byId = {};
  for (const c of rubricConfig.categories) byId[c.id] = c;

  const atsRes = evaluateAtsCategory(parsedDocument, textLower, sectionMap, canadianDict, byId.ats);
  const presRes = evaluatePresentationCategory(parsedDocument, sectionMap, stageRule, canadianDict, byId.presentation);
  const gramRes = evaluateGrammarCategory(parsedDocument, bullets, canadianDict, recruitingLexicon, byId.grammar);
  const impRes = evaluateImpactCategory(parsedDocument, bullets, stageRule, recruitingLexicon, byId.impact);
  const posRes = evaluatePositioningCategory(parsedDocument, sectionMap, stageRule, canadianDict, recruitingLexicon, byId.positioning);

  const categories = [
    atsRes.category,
    presRes.category,
    gramRes.category,
    impRes.category,
    posRes.category,
  ];

  const overallScore = clamp(
    categories.reduce((sum, cat) => sum + cat.score, 0),
    0,
    100
  );

  const scoreBand =
    (rubricConfig.scoreBands || []).find(
      (b) => overallScore >= b.min && overallScore <= b.max
    ) || {
      id: getTierFromPercent(overallScore),
      label: "Assessment Complete",
      summary: "Review your category breakdown and priority improvements below.",
    };

  const strengths = [
    ...atsRes.strengths,
    ...presRes.strengths,
    ...gramRes.strengths,
    ...impRes.strengths,
    ...posRes.strengths,
  ];
  if (strengths.length === 0) {
    strengths.push("Your résumé provides a solid starting base to build clearer Canadian recruiter positioning.");
  }

  const canadianStandardsNotes = Array.from(
    new Set([
      ...atsRes.canadianNotes,
      ...presRes.canadianNotes,
      ...gramRes.canadianNotes,
      ...posRes.canadianNotes,
    ])
  );
  if (canadianStandardsNotes.length === 0) {
    canadianStandardsNotes.push(
      "Your document aligns cleanly with core Canadian résumé privacy and formatting expectations."
    );
  }

  const priorityImprovements = buildPriorityImprovements(categories);
  const recommendations = buildServiceRecommendations(
    overallScore,
    categories,
    stageKey,
    rubricConfig,
    brandConfig
  );

  return {
    overallScore,
    scoreBand,
    careerStageId: stageKey,
    careerStageLabel: stageRule.label,
    stageContextNote: stageRule.stageNote,
    disclaimer: rubricConfig.meta?.disclaimer || brandConfig.privacy?.guidanceDisclaimer,
    documentStats: {
      wordCount: parsedDocument.wordCount,
      pageCount: parsedDocument.pageCount,
      bulletCount: bullets.length,
      sourceType: parsedDocument.sourceType,
    },
    categories,
    strengths: strengths.slice(0, 6),
    canadianStandardsNotes: canadianStandardsNotes.slice(0, 6),
    priorityImprovements,
    recommendations,
    generatedAtIso: new Date().toISOString(),
  };
}

export default scoreResume;
