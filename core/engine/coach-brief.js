/**
 * @file    core/engine/coach-brief.js
 * @purpose Generates a private, politically correct 25-category Recruiter &
 *          Employment Coach Intelligence Brief for Jermaine Brown
 *          (JB Career Solutions) when a client opts in to share their résumé.
 * @version 1.0.0
 *
 * Strictly deterministic (zero paid AI APIs). Uses objective, professional
 * recruiting terminology suitable for Canadian HR and career coaching.
 */

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function extractYears(text) {
  const matches = String(text || "").match(/\b(19[89]\d|20[0-2]\d)\b/g) || [];
  return matches.map(Number).filter((y) => y >= 1980 && y <= 2030);
}

function estimateTenureProfile(text) {
  const years = extractYears(text);
  const uniqueYears = Array.from(new Set(years)).sort((a, b) => a - b);
  const roleDateRanges =
    String(text || "").match(
      /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|\d{1,2}\/)?[a-z.]*\s*(?:19|20)\d{2}\s*(?:-|–|—|to)\s*(?:Present|Current|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|\d{1,2}\/)?[a-z.]*\s*(?:19|20)\d{2})/gi
    ) || [];

  const spanYears =
    uniqueYears.length >= 2
      ? Math.max(1, uniqueYears[uniqueYears.length - 1] - uniqueYears[0])
      : 1;
  const roleCount = Math.max(1, roleDateRanges.length);
  const avgTenureYears = Number((spanYears / roleCount).toFixed(1));

  let retentionRisk = "Low — Stable Tenure Pattern";
  if (roleCount >= 4 && avgTenureYears < 1.2) {
    retentionRisk = "Elevated — Frequent Role Transitions (Explore contract/seasonal context in discovery call)";
  } else if (roleCount >= 3 && avgTenureYears < 1.8) {
    retentionRisk = "Moderate — Shorter Average Tenure (Clarify progression or contract nature)";
  }

  return { spanYears, roleCount, avgTenureYears, retentionRisk };
}

function inferPrimaryDomain(textLower) {
  const domains = [
    {
      id: "operations_pm",
      label: "Operations, Supply Chain & Project Management",
      roles: ["Operations Manager", "Project Coordinator", "Process Improvement Specialist"],
      salaryCad: "$72,000 – $115,000 CAD",
      marketDemand: "High (Steady demand across Canadian logistics, finance, and enterprise ops)",
      keywords: ["operations", "project management", "supply chain", "logistics", "sop", "vendor", "kpi", "lean", "six sigma"],
    },
    {
      id: "finance_accounting",
      label: "Finance, Accounting & Audit",
      roles: ["Financial Analyst", "Senior Accountant", "Payroll & Compliance Specialist"],
      salaryCad: "$68,000 – $110,000 CAD",
      marketDemand: "High (Consistent hiring across corporate, public, and accounting firms)",
      keywords: ["accounting", "accountant", "financial", "audit", "payroll", "tax", "ledger", "accounts payable", "cpa", "budget"],
    },
    {
      id: "tech_data",
      label: "Technology, Analytics & IT",
      roles: ["Data / Business Analyst", "IT Support / Systems Specialist", "Software / Web Developer"],
      salaryCad: "$75,000 – $125,000 CAD",
      marketDemand: "Moderate-High (Competitive; strong preference for quantified impact and modern tools)",
      keywords: ["sql", "python", "javascript", "power bi", "cloud", "cybersecurity", "it support", "data analysis", "software", "developer"],
    },
    {
      id: "sales_marketing",
      label: "Sales, Client Relations & Marketing",
      roles: ["Account Manager", "Business Development Specialist", "Digital Marketing Coordinator"],
      salaryCad: "$60,000 – $105,000 CAD (plus commission where applicable)",
      marketDemand: "High (Strong demand for retention-focused and revenue-generating talent)",
      keywords: ["sales", "account management", "client retention", "crm", "salesforce", "marketing", "seo", "business development", "customer service"],
    },
    {
      id: "trades_construction",
      label: "Skilled Trades, Construction & Field Services",
      roles: ["Lead Technician / Glazier", "Site Supervisor", "Project Estimator / Foreman"],
      salaryCad: "$65,000 – $105,000 CAD",
      marketDemand: "Very High (Ongoing skilled-trades shortage across Ontario and Canada)",
      keywords: ["construction", "glazier", "carpenter", "electrician", "plumber", "foreman", "superintendent", "red seal", "installation", "safety"],
    },
    {
      id: "hr_admin",
      label: "Human Resources, Administration & People Ops",
      roles: ["HR Generalist", "Talent Acquisition Specialist", "Executive / Operations Administrator"],
      salaryCad: "$58,000 – $95,000 CAD",
      marketDemand: "Moderate-High (Steady hiring for compliance and people-operations support)",
      keywords: ["human resources", "recruiting", "talent acquisition", "onboarding", "chrp", "chrl", "employee relations", "administration", "scheduling"],
    },
  ];

  let best = {
    id: "general_business",
    label: "General Business & Client Services",
    roles: ["Operations Coordinator", "Client Services Specialist", "Administrative / Team Lead"],
    salaryCad: "$55,000 – $85,000 CAD",
    marketDemand: "Moderate-High (Broad opportunities; sharper role targeting speeds up placement)",
    hits: 0,
  };

  for (const d of domains) {
    const hits = d.keywords.filter((kw) => textLower.includes(kw)).length;
    if (hits > best.hits) {
      best = { ...d, hits };
    }
  }
  return best;
}

/**
 * Generates the 25-category Coach Intelligence Brief for Jermaine.
 */
export function buildCoachIntelligenceBrief({ parsedDocument, publicReport, alignmentResult = null }) {
  const raw = parsedDocument.rawText || "";
  const textLower = raw.toLowerCase();
  const words = raw.split(/\s+/).filter(Boolean);
  const avgWordLen =
    words.length > 0
      ? Number((words.reduce((s, w) => s + w.replace(/[^a-z]/gi, "").length, 0) / words.length).toFixed(2))
      : 0;

  const tenure = estimateTenureProfile(raw);
  const domain = inferPrimaryDomain(textLower);

  const byId = {};
  for (const c of publicReport.categories || []) byId[c.id] = c;

  const atsPct = byId.ats?.percent ?? 0;
  const presPct = byId.presentation?.percent ?? 0;
  const gramPct = byId.grammar?.percent ?? 0;
  const impPct = byId.impact?.percent ?? 0;
  const posPct = byId.positioning?.percent ?? 0;

  // Writing sophistication & English polish tier (politically correct)
  let writingTier = "Average / Functional Business English";
  if (gramPct >= 85 && avgWordLen >= 5.2) {
    writingTier = "Executive / Polished Professional Writing";
  } else if (gramPct >= 75) {
    writingTier = "Clear & Professional Business Writing";
  } else if (gramPct < 60) {
    writingTier = "Developing — Would Benefit from Editorial & Canadian English Polish";
  }

  // Employability & Speed-to-Place readiness indicator
  const readinessScore = clamp(Math.round(publicReport.overallScore * 0.8 + (tenure.avgTenureYears >= 1.5 ? 16 : 8)), 20, 98);
  const speedToPlace =
    readinessScore >= 82
      ? "Fast (2–6 weeks with active targeted applications)"
      : readinessScore >= 68
      ? "Moderate (4–10 weeks; quick résumé polish will accelerate callbacks)"
      : "Extended (Needs strategic repositioning before heavy applying)";

  const leadershipTier = /\b(ceo|cfo|coo|vp|vice president|director|executive|p&l|board)\b/i.test(raw)
    ? "Executive / Director Level"
    : /\b(manager|supervisor|team lead|foreman|superintendent|direct reports)\b/i.test(raw)
    ? "People / Operations Manager"
    : /\b(lead|senior|coordinator|specialist)\b/i.test(raw)
    ? "Senior Individual Contributor / Lead"
    : "Individual Contributor / Early Career";

  const metricCount = (raw.match(/(\$\s?\d|\b\d+(?:\.\d+)?%|\b\d{1,3}(?:,\d{3})+)/g) || []).length;
  const hasBilingual = /\b(bilingual|french|français)\b/i.test(raw);
  const hasCredentials = /\b(cpa|p\.eng|pmp|chrp|chrl|mba|red seal|six sigma|wes|eca|bcom|bsc|ba|msc|phd)\b/i.test(raw);
  const hasRemoteOrHybrid = /\b(remote|hybrid|distributed|virtual)\b/i.test(raw);
  const hasLinkedIn = /linkedin\.com/i.test(raw);

  const coachPriorityTier =
    publicReport.overallScore >= 82
      ? "Tier 1 — Ready to Market (Light Polish / Interview Prep)"
      : publicReport.overallScore >= 65
      ? "Tier 2 — Quick Polish Needed (High-ROI Résumé Rewrite)"
      : "Tier 3 — Deep Coaching & Repositioning Track";

  const categories25 = [
    { id: 1, name: "Overall Document Score", value: `${publicReport.overallScore}/100 (${publicReport.scoreBand.label})` },
    { id: 2, name: "Coach Priority Triage Tier", value: coachPriorityTier },
    { id: 3, name: "Primary Career Domain", value: domain.label },
    { id: 4, name: "Best-Fit Target Roles", value: domain.roles.join(" • ") },
    { id: 5, name: "Estimated Annual Income Band (Canada)", value: domain.salaryCad },
    { id: 6, name: "Market Demand & Hiring Outlook", value: domain.marketDemand },
    { id: 7, name: "Placement Readiness & Speed Estimate", value: `${readinessScore}/100 — ${speedToPlace}` },
    { id: 8, name: "Retention & Turnover Pattern", value: `${tenure.retentionRisk} (Est. ${tenure.roleCount} roles over ~${tenure.spanYears} yrs; avg ~${tenure.avgTenureYears} yrs/role)` },
    { id: 9, name: "Writing Sophistication & English Polish", value: `${writingTier} (Grammar score: ${gramPct}%, avg word length: ${avgWordLen})` },
    { id: 10, name: "ATS Survival & Parsing Health", value: `${atsPct}% (${parsedDocument.layoutSignals?.hasTables || parsedDocument.layoutSignals?.hasMultiColumnLayout ? "Layout risk flagged" : "Clean structure"})` },
    { id: 11, name: "Leadership & Autonomy Tier", value: leadershipTier },
    { id: 12, name: "Quantified Impact Density", value: metricCount >= 4 ? `Strong (${metricCount} measurable figures detected)` : metricCount >= 1 ? `Moderate (${metricCount} figures — coach to uncover more)` : "Low (0 hard metrics — prompt client for volume/scope wins)" },
    { id: 13, name: "Accomplishment vs. Duty Ratio", value: `${impPct}% Impact Score — ${impPct >= 75 ? "Outcome-driven" : "Leans toward duty descriptions"}` },
    { id: 14, name: "Career Positioning Clarity", value: `${posPct}% (${publicReport.careerStageLabel} context)` },
    { id: 15, name: "Professional Presentation & Length", value: `${presPct}% (${parsedDocument.wordCount} words, ~${parsedDocument.pageCount} page(s))` },
    { id: 16, name: "Transferable Skills Leverage", value: domain.hits >= 3 ? "Clear domain alignment with transferable leadership/ops skills" : "Broad background — good candidate for transferable-skills reframing" },
    { id: 17, name: "Credentials & Designations", value: hasCredentials ? "Recognized degree/designation or Canadian equivalency detected" : "No formal designations detected (verify tickets/certifications on call)" },
    { id: 18, name: "Bilingual / Language Advantage", value: hasBilingual ? "Bilingual (English/French) signal detected — strong Canadian advantage" : "English-only detected" },
    { id: 19, name: "Digital Brand & LinkedIn Presence", value: hasLinkedIn ? "LinkedIn URL present (offer LinkedIn optimization upsell)" : "No LinkedIn URL on résumé (strong opportunity for LinkedIn Optimization)" },
    { id: 20, name: "Work Environment Fit", value: hasRemoteOrHybrid ? "Experience with Remote/Hybrid environments" : "Standard on-site / field / office framing" },
    { id: 21, name: "Canadian Privacy & Standards Hygiene", value: publicReport.canadianStandardsNotes?.[0] || "Aligned with Canadian privacy standards" },
    { id: 22, name: "Interview Coaching Cue (Likely Employer Question)", value: tenure.avgTenureYears < 1.5 ? "Prepare a crisp, positive narrative explaining frequent transitions or contract roles." : metricCount < 2 ? "Coach client to prepare 3 concrete STAR stories with measurable outcomes." : "Focus on senior-level value framing and salary negotiation." },
    { id: 23, name: "Top 3 Quick-Win Edits", value: (publicReport.priorityImprovements || []).map((p) => p.title).join(" | ") },
    { id: 24, name: "Job-Posting Alignment (If Provided)", value: alignmentResult?.hasEnoughData ? `${alignmentResult.scorePercent}% match (${alignmentResult.matched.length} matched, ${alignmentResult.notMentioned.length} not yet mentioned)` : "No target job posting submitted" },
    { id: 25, name: "Recommended JB Career Solutions Offer", value: (publicReport.recommendations?.cards || []).map((c) => c.name).join(" / ") },
  ];

  return {
    version: "1.0.0",
    generatedAtIso: new Date().toISOString(),
    careerStage: publicReport.careerStageLabel,
    categoriesCount: categories25.length,
    categories: categories25,
  };
}

export default buildCoachIntelligenceBrief;
