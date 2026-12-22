/**
 * @file    web/scripts/app.js
 * @purpose Main browser controller for the JB Career Solutions Free Canadian
 *          Résumé Scorecard. Handles file upload, browser-side parsing,
 *          deterministic 100-point scoring, separate job alignment, branded
 *          PDF download, and zero-PII Google Analytics / MonsterInsights events.
 * @version 1.3.0 (Legacy WebView Submit + Double-Tap Guard + Retry Recovery)
 */

import BRAND_CONFIG from "../core/config/brand.config.js";
import parseResumeInput from "../core/parsers/document-parser.js";
import scoreResume from "../core/engine/score-resume.js";
import assessJobAlignment from "../core/engine/alignment/job-alignment.js";
import downloadBrandedPdfReport from "./pdf-report.js";
import buildCoachIntelligenceBrief from "../core/engine/coach-brief.js";
import { initSharpButtonEffects } from "./button-effects.js";
import { initPageMotion, animateScoreCounter } from "./page-motion.js";


const BUILTIN_SAMPLE_RESUME = `JORDAN TAYLOR
Toronto, ON | (416) 555-0148 | jordan.taylor@example.ca | linkedin.com/in/jordantaylor

PROFESSIONAL SUMMARY
Operations & Project Manager with 8+ years leading cross-functional service delivery and process improvement across Canadian financial and logistics organizations.

CORE COMPETENCIES
Project Management • Process Improvement • Stakeholder Management • Budget Management • Quality Assurance • Regulatory Compliance • Change Management • Power BI • Microsoft Excel

WORK EXPERIENCE

Senior Operations Manager | Maple Leaf Logistics | Toronto, ON
Mar 2021 – Present
• Led a cross-functional team of 18 staff across 3 regional hubs, improving on-time service delivery by 22% within 12 months.
• Streamlined standard operating procedures (SOPs) and audit-ready reporting, reducing quarterly compliance exceptions by 35%.
• Managed a $2.4M annual operating budget and negotiated vendor contracts that generated $180,000 in yearly cost savings.

Operations Coordinator | NorthStar Financial Services | Mississauga, ON
Jan 2018 – Feb 2021
• Coordinated enterprise-wide onboarding workflows for 120+ clients, cutting average turnaround time by 18%.
• Analysed service bottlenecks and partnered with IT leadership to automate weekly KPI dashboards in Power BI.

EDUCATION & CERTIFICATIONS
Bachelor of Commerce (BCom) | York University | Toronto, ON | 2017
Project Management Professional (PMP) | Project Management Institute | 2020`;

const state = {
  selectedFile: null,
  lastReport: null,
  lastAlignment: null,
  lastCoachBrief: null,
  resourcesPromise: null,
  isAnalyzing: false,
};

const el = {
  form: document.getElementById("jb-scorecard-form"),
  trySampleBtn: document.getElementById("jb-try-sample-btn"),
  dropzone: document.getElementById("jb-dropzone"),
  fileInput: document.getElementById("jb-resume-file"),
  fileSelectedPill: document.getElementById("jb-file-selected"),
  pasteFallback: document.getElementById("jb-paste-fallback"),
  resumeTextarea: document.getElementById("jb-resume-text"),
  jobPostingTextarea: document.getElementById("jb-job-posting"),
  statusAlert: document.getElementById("jb-status-alert"),
  analyzeBtn: document.getElementById("jb-analyze-btn"),
  resetBtn: document.getElementById("jb-reset-btn"),
  resultsSection: document.getElementById("jb-results-section"),
  disclaimerText: document.getElementById("jb-disclaimer-text"),
  scoreRing: document.getElementById("jb-score-ring"),
  overallScore: document.getElementById("jb-overall-score"),
  stageBadge: document.getElementById("jb-stage-badge"),
  bandLabel: document.getElementById("jb-score-band-label"),
  bandSummary: document.getElementById("jb-score-band-summary"),
  stageNote: document.getElementById("jb-stage-context-note"),
  downloadPdfBtn: document.getElementById("jb-download-pdf-btn"),
  rescanBtn: document.getElementById("jb-rescan-btn"),
  categoryCards: document.getElementById("jb-category-cards"),
  strengthsList: document.getElementById("jb-strengths-list"),
  canadianList: document.getElementById("jb-canadian-list"),
  alignmentPanel: document.getElementById("jb-alignment-panel"),
  alignmentNote: document.getElementById("jb-alignment-note"),
  alignmentScore: document.getElementById("jb-alignment-score"),
  alignMatched: document.getElementById("jb-align-matched"),
  alignPartial: document.getElementById("jb-align-partial"),
  alignMissing: document.getElementById("jb-align-missing"),
  priorityCards: document.getElementById("jb-priority-cards"),
  recRationale: document.getElementById("jb-recommendation-rationale"),
  serviceRecs: document.getElementById("jb-service-recommendations"),
  handoffForm: document.getElementById("jb-handoff-form"),
  handoffName: document.getElementById("jb-handoff-name"),
  handoffEmail: document.getElementById("jb-handoff-email"),
  handoffConsent: document.getElementById("jb-handoff-consent"),
  handoffBtn: document.getElementById("jb-handoff-btn"),
  handoffStatus: document.getElementById("jb-handoff-status"),
};

/**
 * Privacy-first anonymous GA4 / MonsterInsights event tracker.
 * Strictly strips any parameter not in BRAND_CONFIG.analytics.allowedAnonymousParams.
 */

/**
 * Notifies the host Android app shell (when running inside the APK iframe)
 * so the user gets a native notification when uploads or reports finish.
 */
function notifyNativeApp(title, body) {
  try {
    if (window.parent && window.parent !== window) {
      const targetOrigin =
        window.location.origin && window.location.origin !== "null"
          ? window.location.origin
          : "*";
      window.parent.postMessage({ type: "jb_notify", title, body }, targetOrigin);
    }
  } catch {
    // Non-fatal in standalone browser
  }
}

function trackAnonymousEvent(eventKey, rawParams = {}) {
  if (!BRAND_CONFIG.analytics?.enabled) return;
  const eventName = BRAND_CONFIG.analytics.events?.[eventKey];
  if (!eventName) return;

  const allowed = new Set(BRAND_CONFIG.analytics.allowedAnonymousParams || []);
  const safeParams = {};
  for (const [k, v] of Object.entries(rawParams)) {
    if (allowed.has(k) && v !== undefined && v !== null) {
      safeParams[k] = String(v).slice(0, 64);
    }
  }

  try {
    if (typeof window.gtag === "function") {
      window.gtag("event", eventName, safeParams);
    } else if (typeof window.__gaTracker === "function") {
      window.__gaTracker("send", "event", "JB Resume Scorecard", eventName, safeParams.cta_location || safeParams.score_band || "");
    } else if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push({ event: eventName, ...safeParams });
    }
  } catch {
    // Analytics must never interrupt user experience
  }
}

async function loadEditableResources() {
  if (!state.resourcesPromise) {
    const rubricUrl = new URL("../core/config/rubric.config.json", import.meta.url);
    const caUrl = new URL("../core/dictionaries/canadian-english.json", import.meta.url);
    const lexUrl = new URL("../core/dictionaries/recruiting-lexicon.json", import.meta.url);

    state.resourcesPromise = Promise.all([
      fetch(rubricUrl).then((r) => {
        if (!r.ok) throw new Error("Unable to load rubric.config.json");
        return r.json();
      }),
      fetch(caUrl).then((r) => {
        if (!r.ok) throw new Error("Unable to load canadian-english.json");
        return r.json();
      }),
      fetch(lexUrl).then((r) => {
        if (!r.ok) throw new Error("Unable to load recruiting-lexicon.json");
        return r.json();
      }),
    ])
      .then(([rubricConfig, canadianDict, recruitingLexicon]) => ({
        rubricConfig,
        canadianDict,
        recruitingLexicon,
      }))
      .catch((err) => {
        state.resourcesPromise = null; // Never poison cache on transient error
        throw err;
      });
  }
  return state.resourcesPromise;
}

function showAlert(message, type = "warning") {
  if (!el.statusAlert) return;
  el.statusAlert.textContent = message;
  el.statusAlert.className = `jb-alert ${type === "error" ? "jb-alert--error" : type === "info" ? "jb-alert--info" : ""}`.trim();
  el.statusAlert.hidden = false;
}

function clearAlert() {
  if (!el.statusAlert) return;
  el.statusAlert.hidden = true;
  el.statusAlert.textContent = "";
}

function getSelectedCareerStage() {
  const checked = el.form?.querySelector('input[name="careerStage"]:checked');
  return checked ? checked.value : "unspecified";
}

function setSelectedFile(file) {
  state.selectedFile = file || null;
  if (file) {
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    el.fileSelectedPill.textContent = `Selected: ${file.name} (${sizeKb} KB)`;
    el.fileSelectedPill.hidden = false;
    el.resetBtn.hidden = false;
    clearAlert();
  } else {
    el.fileSelectedPill.hidden = true;
    el.fileSelectedPill.textContent = "";
  }
}

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function tierForPercent(pct) {
  if (pct >= 85) return "strong";
  if (pct >= 70) return "solid";
  if (pct >= 55) return "developing";
  return "priority";
}

function renderChipGroup(container, items, modifierClass = "") {
  if (!container) return;
  if (!items || items.length === 0) {
    container.innerHTML = `<span class="jb-chip">None flagged</span>`;
    return;
  }
  container.innerHTML = items
    .map((item) => `<span class="jb-chip ${modifierClass}">${escapeHtml(item)}</span>`)
    .join("");
}

function renderResults(report, alignment) {
  el.disclaimerText.textContent = report.disclaimer;
  animateScoreCounter(el.overallScore, el.scoreRing, report.overallScore);
  el.stageBadge.textContent = `Career Stage Context: ${report.careerStageLabel}`;
  el.bandLabel.textContent = report.scoreBand.label;
  el.bandSummary.textContent = report.scoreBand.summary;
  el.stageNote.textContent = report.stageContextNote;

  // Category Cards with Transparent Check Breakdowns
  el.categoryCards.innerHTML = report.categories
    .map((cat) => {
      const tier = tierForPercent(cat.percent);
      const checksHtml = cat.checks
        .map(
          (ch) => `
            <div class="jb-check-row">
              <div class="jb-check-row__head">
                <span>${escapeHtml(ch.label)}</span>
                <span>${ch.score} / ${ch.maxPoints}</span>
              </div>
              <p class="jb-check-row__reason">${escapeHtml(ch.reason)}</p>
            </div>
          `
        )
        .join("");

      return `
        <article class="jb-cat-card">
          <div class="jb-cat-card__top">
            <h4 class="jb-cat-card__title">${escapeHtml(cat.label)}</h4>
            <span class="jb-cat-card__score">${cat.score} / ${cat.maxPoints} pts</span>
          </div>
          <p class="jb-card__body">${escapeHtml(cat.description)}</p>
          <div class="jb-progress" role="progressbar" aria-valuenow="${cat.score}" aria-valuemin="0" aria-valuemax="${cat.maxPoints}" aria-label="${escapeHtml(cat.label)} score">
            <div class="jb-progress__fill" data-tier="${tier}" style="width: ${cat.percent}%;"></div>
          </div>
          <details class="jb-disclosure" open>
            <summary class="jb-disclosure__summary">View scoring details (${cat.percent}%)</summary>
            <div class="jb-disclosure__body jb-cat-checks">${checksHtml}</div>
          </details>
        </article>
      `;
    })
    .join("");

  // Strengths & Canadian Standards
  el.strengthsList.innerHTML = report.strengths
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join("");

  el.canadianList.innerHTML = report.canadianStandardsNotes
    .map((item) => `<li>${escapeHtml(item)}</li>`)
    .join("");

  // Separate Job-Posting Alignment Panel
  if (alignment) {
    el.alignmentPanel.hidden = false;
    el.alignmentNote.textContent = alignment.neutralNote;
    el.alignmentScore.textContent =
      alignment.hasEnoughData && alignment.scorePercent !== null
        ? `${alignment.scorePercent}%`
        : "—";
    renderChipGroup(el.alignMatched, alignment.matched, "jb-chip--match");
    renderChipGroup(el.alignPartial, alignment.partial, "jb-chip--partial");
    renderChipGroup(el.alignMissing, alignment.notMentioned, "");
  } else {
    el.alignmentPanel.hidden = true;
  }

  // Top 3 Priority Improvements
  el.priorityCards.innerHTML = report.priorityImprovements
    .map(
      (p) => `
        <article class="jb-priority-card">
          <span class="jb-priority-card__rank">Priority #${p.rank} • ${escapeHtml(p.categoryLabel)}</span>
          <h4 class="jb-card__title">${escapeHtml(p.title)}</h4>
          <p class="jb-card__body">${escapeHtml(p.action)}</p>
          <div class="jb-before-after">
            <div class="jb-before-after__before"><strong>Before:</strong> ${escapeHtml(p.before)}</div>
            <div class="jb-before-after__after"><strong>Stronger Pattern:</strong> ${escapeHtml(p.after)}</div>
          </div>
        </article>
      `
    )
    .join("");

  // Post-Feedback Service Recommendations
  el.recRationale.textContent = report.recommendations.rationale;
  el.serviceRecs.innerHTML = report.recommendations.cards
    .map(
      (card) => `
        <article class="jb-rec-card">
          <div>
            <span class="jb-rec-card__tag">${escapeHtml(card.tag)}</span>
            <h4 class="jb-rec-card__name">${escapeHtml(card.name)}</h4>
            <p class="jb-rec-card__price">${escapeHtml(card.priceLabel)}</p>
            <p class="jb-rec-card__desc">${escapeHtml(card.description)}</p>
          </div>
          <a
            class="jb-btn jb-btn--gold-outline jb-btn--sm"
            href="${escapeHtml(card.url)}"
            target="_blank"
            rel="noopener noreferrer"
            data-jb-track="service_click"
            data-jb-service-id="${escapeHtml(card.id)}"
          >
            ${escapeHtml(card.ctaLabel)}
          </a>
        </article>
      `
    )
    .join("");

  el.resultsSection.hidden = false;
  el.resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function handleFormSubmit(event) {
  if (event && typeof event.preventDefault === "function") {
    event.preventDefault();
  }
  if (state.isAnalyzing) return;
  clearAlert();

  const pastedText = el.resumeTextarea?.value || "";
  const jobPostingText = el.jobPostingTextarea?.value || "";
  const careerStage = getSelectedCareerStage();

  if (!state.selectedFile && !pastedText.trim()) {
    showAlert(
      "Please upload a PDF or Word (.docx) résumé, or open the text box to paste your résumé text.",
      "info"
    );
    return;
  }

  state.isAnalyzing = true;
  const originalBtnText = el.analyzeBtn.textContent;
  el.analyzeBtn.disabled = true;
  el.analyzeBtn.textContent = "Analysing Privately in Your Browser...";

  try {
    const [parsed, resources] = await Promise.all([
      parseResumeInput({ file: state.selectedFile, pastedText }),
      loadEditableResources(),
    ]);

    if (!parsed.ok) {
      showAlert(parsed.warningMessage || "Could not read this document.", "warning");
      if (parsed.isUnreadableOrScanned) {
        if (el.pasteFallback) el.pasteFallback.open = true;
        trackAnonymousEvent("unreadableFileDetected", {
          file_type: parsed.fileExtension || "unknown",
          career_stage: careerStage,
        });
      }
      return;
    }

    const report = scoreResume({
      parsedDocument: parsed,
      careerStage,
      rubricConfig: resources.rubricConfig,
      canadianDict: resources.canadianDict,
      recruitingLexicon: resources.recruitingLexicon,
      brandConfig: BRAND_CONFIG,
    });

    const alignment = assessJobAlignment(
      parsed.rawText,
      jobPostingText,
      resources.rubricConfig
    );

    state.lastReport = report;
    state.lastAlignment = alignment;
    state.lastCoachBrief = buildCoachIntelligenceBrief({
      parsedDocument: parsed,
      publicReport: report,
      alignmentResult: alignment,
    });

    renderResults(report, alignment);
    notifyNativeApp("Résumé Scorecard Ready", `Your review finished: ${report.overallScore}/100 (${report.scoreBand.label}).`);

    trackAnonymousEvent("assessmentCompleted", {
      career_stage: report.careerStageId,
      score_band: report.scoreBand.id,
      has_job_posting: Boolean(alignment),
      file_type: parsed.fileExtension || "txt",
    });
  } catch (err) {
    showAlert(
      "Something went wrong while analysing your file locally. Please try pasting your résumé text below or refreshing the page.",
      "error"
    );
    console.error("[JB Scorecard]", err);
  } finally {
    state.isAnalyzing = false;
    el.analyzeBtn.disabled = false;
    el.analyzeBtn.textContent = originalBtnText;
  }
}

function handleReset() {
  el.form?.reset();
  setSelectedFile(null);
  clearAlert();
  el.resetBtn.hidden = true;
  el.resultsSection.hidden = true;
  state.lastReport = null;
  state.lastAlignment = null;
  state.lastCoachBrief = null;
  el.handoffForm?.reset();
  if (el.handoffStatus) {
    el.handoffStatus.hidden = true;
    el.handoffStatus.textContent = "";
  }
  el.form?.scrollIntoView({ behavior: "smooth", block: "start" });
}


function showHandoffStatus(message, type = "info") {
  if (!el.handoffStatus) return;
  el.handoffStatus.textContent = message;
  el.handoffStatus.className = `jb-alert ${type === "error" ? "jb-alert--error" : "jb-alert--info"}`.trim();
  el.handoffStatus.hidden = false;
}

async function handleCoachHandoffSubmit(event) {
  event.preventDefault();
  if (!state.lastCoachBrief) {
    showHandoffStatus("Please generate your scorecard first before sending it to Jermaine.", "error");
    return;
  }
  if (!el.handoffConsent?.checked) {
    showHandoffStatus("Please check the consent box above before sending your résumé and report.", "error");
    return;
  }

  const endpoint = window.JB_SCORECARD_WP?.handoffEndpoint;
  const nonce = window.JB_SCORECARD_WP?.nonce || "";

  if (!endpoint) {
    showHandoffStatus(
      "Preview Mode: Direct email delivery with your résumé attachment activates automatically once installed on jbcareersolutions.com via WordPress. In the meantime, you can download your PDF report above and email it to jermaine@jbcareersolutions.com.",
      "info"
    );
    return;
  }

  const origText = el.handoffBtn.textContent;
  el.handoffBtn.disabled = true;
  el.handoffBtn.textContent = "Sending Securely to Jermaine...";

  try {
    const formData = new FormData();
    formData.append("consent", "true");
    formData.append("clientName", (el.handoffName?.value || "").trim());
    formData.append("clientEmail", (el.handoffEmail?.value || "").trim());
    formData.append("coachBriefJson", JSON.stringify(state.lastCoachBrief));
    if (state.selectedFile) {
      formData.append("resumeFile", state.selectedFile, state.selectedFile.name);
    }

    const res = await fetch(endpoint, {
      method: "POST",
      headers: nonce ? { "X-WP-Nonce": nonce } : {},
      body: formData,
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok || !data.ok) {
      throw new Error(data.error || "Unable to send at this moment.");
    }

    showHandoffStatus(
      "Sent! Jermaine has received your résumé and private coach brief—and no copy was stored on the website.",
      "info"
    );
    notifyNativeApp("Sent to Jermaine", "Your résumé and scorecard brief were delivered to JB Career Solutions.");
    el.handoffForm?.reset();
  } catch (err) {
    showHandoffStatus(
      "We could not complete the email handoff right now. You can download your branded PDF report above and email it directly to jermaine@jbcareersolutions.com.",
      "error"
    );
    console.error("[JB Coach Handoff]", err);
  } finally {
    el.handoffBtn.disabled = false;
    el.handoffBtn.textContent = origText;
  }
}

function wireEvents() {
  if (!el.form) return;

  el.form.addEventListener("submit", handleFormSubmit);
  el.trySampleBtn?.addEventListener("click", () => {
    setSelectedFile(null);
    if (el.pasteFallback) el.pasteFallback.open = true;
    if (el.resumeTextarea) el.resumeTextarea.value = BUILTIN_SAMPLE_RESUME;
    const expRadio = el.form?.querySelector('input[name="careerStage"][value="experienced_professional"]');
    if (expRadio) expRadio.checked = true;
    if (el.resetBtn) el.resetBtn.hidden = false;
    if (el.form && typeof el.form.requestSubmit === "function") {
      el.form.requestSubmit();
    } else {
      handleFormSubmit({ preventDefault() {} });
    }
  });

  el.handoffForm?.addEventListener("submit", handleCoachHandoffSubmit);
  el.resetBtn?.addEventListener("click", handleReset);
  el.rescanBtn?.addEventListener("click", handleReset);

  el.fileInput?.addEventListener("change", (e) => {
    const file = e.target.files?.[0] || null;
    setSelectedFile(file);
  });

  el.resumeTextarea?.addEventListener("input", () => {
    const hasText = (el.resumeTextarea?.value || "").trim().length > 0;
    if (el.resetBtn) {
      el.resetBtn.hidden = !hasText && !state.selectedFile;
    }
  });

  // Drag-and-drop ergonomics
  if (el.dropzone) {
    ["dragenter", "dragover"].forEach((evt) => {
      el.dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        el.dropzone.classList.add("is-dragover");
      });
    });

    ["dragleave", "drop"].forEach((evt) => {
      el.dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        el.dropzone.classList.remove("is-dragover");
      });
    });

    el.dropzone.addEventListener("drop", (e) => {
      const file = e.dataTransfer?.files?.[0] || null;
      if (file) {
        setSelectedFile(file);
      }
    });
  }

  // Branded PDF report download
  el.downloadPdfBtn?.addEventListener("click", async () => {
    if (!state.lastReport) return;
    const origText = el.downloadPdfBtn.textContent;
    el.downloadPdfBtn.disabled = true;
    el.downloadPdfBtn.textContent = "Preparing Branded PDF...";
    try {
      await downloadBrandedPdfReport(state.lastReport, state.lastAlignment, BRAND_CONFIG);
      notifyNativeApp("PDF Report Ready", "Your branded JB Career Solutions scorecard PDF is ready.");
      trackAnonymousEvent("reportDownloaded", {
        career_stage: state.lastReport.careerStageId,
        score_band: state.lastReport.scoreBand.id,
        has_job_posting: Boolean(state.lastAlignment),
      });
    } finally {
      el.downloadPdfBtn.disabled = false;
      el.downloadPdfBtn.textContent = origText;
    }
  });

  // Delegated zero-PII CTA click tracking
  document.addEventListener("click", (e) => {
    const target = e.target.closest("[data-jb-track]");
    if (!target) return;
    const action = target.getAttribute("data-jb-track");

    if (action === "discovery_call") {
      trackAnonymousEvent("discoveryCallClicked", {
        cta_location: target.getAttribute("data-jb-cta-location") || "unknown",
        career_stage: state.lastReport?.careerStageId || getSelectedCareerStage(),
        score_band: state.lastReport?.scoreBand?.id || "pre_scan",
      });
    } else if (action === "service_click") {
      trackAnonymousEvent("serviceClicked", {
        recommended_service_id: target.getAttribute("data-jb-service-id") || "unknown",
        career_stage: state.lastReport?.careerStageId || "unspecified",
        score_band: state.lastReport?.scoreBand?.id || "unknown",
      });
    }
  });
}

initSharpButtonEffects();
initPageMotion();
wireEvents();
