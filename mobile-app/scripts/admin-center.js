/**
 * @file    mobile-app/scripts/admin-center.js
 * @purpose Controller for Jermaine's Split-Screen Admin Command Center.
 *          Connects the résumé reference pane to the deterministic 100-point
 *          scorer + 25-category Coach Intelligence Brief, and provides a
 *          searchable, verifiable SHA-256 audit log inspector.
 * @version 1.0.0 (Phase 4, Drop 1)
 */

import BRAND_CONFIG from "../../core/config/brand.config.js";
import { normalizeResumeText } from "../../core/parsers/document-parser.js";
import scoreResume from "../../core/engine/score-resume.js";
import buildCoachIntelligenceBrief from "../../core/engine/coach-brief.js";
import { verifyAuditChainIntegrity, logSecurityEvent } from "../security/audit-logger.js";

const AUDIT_STORAGE_KEY = "jb_app_security_audit_chain_v1";

const SAMPLE_RESUME = `JORDAN TAYLOR
Toronto, ON | (416) 555-0148 | jordan.taylor@example.ca | linkedin.com/in/jordantaylor

PROFESSIONAL SUMMARY
Operations & Project Manager with 8+ years leading cross-functional service delivery and process improvement across Canadian logistics and financial teams.

WORK EXPERIENCE
Senior Operations Manager | Maple Leaf Logistics | Toronto, ON
Mar 2021 – Present
• Led 18 staff across 3 regional hubs, improving on-time delivery by 22%.
• Managed $2.4M annual operating budget and saved $180,000 through vendor negotiations.

EDUCATION
Bachelor of Commerce (BCom) | York University | 2017
PMP Certification | 2020`;

const el = {
  alert: document.getElementById("jb-admin-alert"),
  resumeInput: document.getElementById("jb-admin-resume-input"),
  txtInput: document.getElementById("jb-admin-txt-input"),
  buildBtn: document.getElementById("jb-admin-build-brief-btn"),
  clearBtn: document.getElementById("jb-admin-clear-resume-btn"),
  loadSampleBtn: document.getElementById("jb-admin-load-sample-btn"),
  exportBriefBtn: document.getElementById("jb-admin-export-brief-btn"),
  chainBadge: document.getElementById("jb-admin-chain-badge"),
  subtabBriefBtn: document.getElementById("jb-subtab-brief-btn"),
  subtabAuditBtn: document.getElementById("jb-subtab-audit-btn"),
  subviewBrief: document.getElementById("jb-subview-brief"),
  subviewAudit: document.getElementById("jb-subview-audit"),
  briefSearch: document.getElementById("jb-brief-search"),
  briefTbody: document.getElementById("jb-brief-tbody"),
  auditSearch: document.getElementById("jb-audit-search"),
  auditSeverity: document.getElementById("jb-audit-severity"),
  verifyBtn: document.getElementById("jb-admin-verify-btn"),
  auditList: document.getElementById("jb-admin-audit-list"),
};

let currentBrief = null;
let resourcesCache = null;

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function showAlert(msg, variant = "info") {
  if (!el.alert) return;
  el.alert.textContent = msg;
  el.alert.className = "jb-alert " + (variant === "error" ? "jb-alert--error" : "jb-alert--info");
  el.alert.hidden = false;
}

async function loadResources() {
  if (!resourcesCache) {
    const [rubricConfig, canadianDict, recruitingLexicon] = await Promise.all([
      fetch("../../core/config/rubric.config.json").then((r) => r.json()),
      fetch("../../core/dictionaries/canadian-english.json").then((r) => r.json()),
      fetch("../../core/dictionaries/recruiting-lexicon.json").then((r) => r.json()),
    ]);
    resourcesCache = { rubricConfig, canadianDict, recruitingLexicon };
  }
  return resourcesCache;
}

function renderBriefTable() {
  if (!el.briefTbody) return;
  if (!currentBrief || !Array.isArray(currentBrief.categories)) {
    el.briefTbody.innerHTML =
      '<tr><th>Status</th><td>Load or paste a résumé on the left and click <strong>Generate 25-Point Brief</strong>.</td></tr>';
    return;
  }

  const query = (el.briefSearch?.value || "").trim().toLowerCase();
  const rows = currentBrief.categories.filter((cat) => {
    if (!query) return true;
    return (
      String(cat.name || "").toLowerCase().includes(query) ||
      String(cat.value || "").toLowerCase().includes(query)
    );
  });

  if (rows.length === 0) {
    el.briefTbody.innerHTML = '<tr><th>No Match</th><td>No categories matched your filter.</td></tr>';
    return;
  }

  el.briefTbody.innerHTML = rows
    .map(
      (cat) =>
        `<tr><th>${escapeHtml(String(cat.id).padStart(2, "0"))}. ${escapeHtml(cat.name)}</th><td>${escapeHtml(cat.value)}</td></tr>`
    )
    .join("");
}

function readAuditEntries() {
  try {
    const raw = localStorage.getItem(AUDIT_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function renderAuditInspector() {
  if (!el.auditList) return;
  const query = (el.auditSearch?.value || "").trim().toLowerCase();
  const sev = el.auditSeverity?.value || "all";

  const filtered = readAuditEntries()
    .slice()
    .reverse()
    .filter((entry) => {
      if (sev !== "all" && entry.severity !== sev) return false;
      if (!query) return true;
      return (
        String(entry.action || "").toLowerCase().includes(query) ||
        String(entry.userId || "").toLowerCase().includes(query) ||
        String(entry.hash || "").toLowerCase().includes(query)
      );
    });

  if (filtered.length === 0) {
    el.auditList.innerHTML = '<div class="jb-card"><p class="jb-card__body">No matching audit entries.</p></div>';
    return;
  }

  el.auditList.innerHTML = filtered
    .map(
      (entry) =>
        `<div class="jb-audit-row">
          <div class="jb-audit-row__top">
            <span>${escapeHtml(entry.action)}</span>
            <span class="jb-audit-item__sev jb-audit-item__sev--${escapeHtml(entry.severity || "info")}">${escapeHtml(entry.severity || "info")}</span>
          </div>
          <div class="jb-audit-row__meta">
            ${escapeHtml(entry.ts || "")} • user=${escapeHtml(String(entry.userId || "").slice(0, 12))} • hash=${escapeHtml(String(entry.hash || "").slice(0, 16))}…
          </div>
        </div>`
    )
    .join("");
}

async function generateBriefFromText(rawText) {
  const clean = String(rawText || "").trim();
  if (clean.length < 20) {
    showAlert("Paste or load a fuller résumé text before generating the 25-point brief.", "error");
    return;
  }
  const { rubricConfig, canadianDict, recruitingLexicon } = await loadResources();
  const parsed = normalizeResumeText(clean);
  const report = scoreResume({
    parsedDocument: parsed,
    careerStage: "experienced_professional",
    rubricConfig,
    canadianDict,
    recruitingLexicon,
    brandConfig: BRAND_CONFIG,
  });
  currentBrief = buildCoachIntelligenceBrief({
    parsedDocument: parsed,
    publicReport: report,
    alignmentResult: null,
  });
  renderBriefTable();
  showAlert(`Generated ${currentBrief.categoriesCount}-category Coach Intelligence Brief (${report.overallScore}/100).`, "info");
  await logSecurityEvent({
    action: "admin_brief_generated",
    severity: "info",
    userId: "admin_console",
    sessionId: "split_screen",
    meta: { categories: currentBrief.categoriesCount },
  });
  renderAuditInspector();
}

function setSubtab(which) {
  const isBrief = which === "brief";
  el.subviewBrief.hidden = !isBrief;
  el.subviewAudit.hidden = isBrief;
  el.subtabBriefBtn.classList.toggle("is-active", isBrief);
  el.subtabAuditBtn.classList.toggle("is-active", !isBrief);
  if (!isBrief) renderAuditInspector();
}

el.subtabBriefBtn?.addEventListener("click", () => setSubtab("brief"));
el.subtabAuditBtn?.addEventListener("click", () => setSubtab("audit"));
el.briefSearch?.addEventListener("input", renderBriefTable);
el.auditSearch?.addEventListener("input", renderAuditInspector);
el.auditSeverity?.addEventListener("change", renderAuditInspector);

el.buildBtn?.addEventListener("click", () => generateBriefFromText(el.resumeInput?.value || ""));
el.clearBtn?.addEventListener("click", () => {
  if (el.resumeInput) el.resumeInput.value = "";
  currentBrief = null;
  renderBriefTable();
});

el.loadSampleBtn?.addEventListener("click", () => {
  if (el.resumeInput) el.resumeInput.value = SAMPLE_RESUME;
  generateBriefFromText(SAMPLE_RESUME);
});

el.txtInput?.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const text = await file.text();
  if (el.resumeInput) el.resumeInput.value = text;
  generateBriefFromText(text);
});

el.exportBriefBtn?.addEventListener("click", () => {
  if (!currentBrief) {
    showAlert("Generate a 25-point brief first before exporting JSON.", "error");
    return;
  }
  const blob = new Blob([JSON.stringify(currentBrief, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "jb-coach-intelligence-brief.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showAlert("Exported 25-category Coach Intelligence Brief as JSON.", "info");
});

el.verifyBtn?.addEventListener("click", async () => {
  const res = await verifyAuditChainIntegrity();
  if (el.chainBadge) {
    el.chainBadge.textContent = res.valid ? `Chain Valid (${res.total})` : `Broken @ ${res.brokenAtIndex}`;
    el.chainBadge.dataset.state = res.valid ? "unlocked" : "locked";
  }
  showAlert(
    res.valid
      ? `Audit hash chain verified: all ${res.total} entries intact.`
      : `Audit hash chain broken at index ${res.brokenAtIndex}.`,
    res.valid ? "info" : "error"
  );
  renderAuditInspector();
});

renderBriefTable();
renderAuditInspector();
