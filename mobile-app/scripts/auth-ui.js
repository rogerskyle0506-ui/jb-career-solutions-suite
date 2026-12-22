/**
 * @file    mobile-app/scripts/auth-ui.js
 * @purpose Wires the encrypted Profile & Vault tab and Jermaine's private
 *          Admin Audit Console inside mobile-app/app-shell.html.
 * @version 1.2.0 (Safe Deferred Blob URL Revoke)
 *
 * Security notes:
 * - Client-side AES-256-GCM encryption runs via Web Crypto API (HTTPS / Capacitor).
 * - Local role selection ('candidate' vs 'admin') is for local testing/preview only;
 *   production server endpoints MUST verify signed tokens and roles server-side.
 * - Audit logs omit passwords, passphrases, tokens, emails, and raw résumé text.
 */

import {
  getActiveSession,
  saveEncryptedProfile,
  unlockEncryptedProfile,
  logoutAndWipeSession,
} from "../security/profile-store.js";
import {
  logSecurityEvent,
  verifyAuditChainIntegrity,
  flushAuditLogsToServer,
} from "../security/audit-logger.js";

const PROFILE_VAULT_KEY = "jb_app_encrypted_profile_v1";
const AUDIT_STORAGE_KEY = "jb_app_security_audit_chain_v1";


function sendBridgeNotification(channel, title, body) {
  try {
    const bridge = window.__JB_APP_BRIDGE__;
    if (channel === "admin" && bridge && typeof bridge.notifyAdmin === "function") {
      bridge.notifyAdmin(title, body);
      return;
    }
    if (bridge && typeof bridge.notifyUser === "function") {
      bridge.notifyUser(title, body);
    }
  } catch {
    // Non-fatal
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

function hasWebCrypto() {
  return Boolean(window.crypto && window.crypto.subtle);
}

function hasSavedProfile() {
  try {
    return Boolean(localStorage.getItem(PROFILE_VAULT_KEY));
  } catch {
    return false;
  }
}

function readLocalAuditEntries() {
  try {
    const raw = localStorage.getItem(AUDIT_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function logNavAudit(action, meta = {}) {
  if (!hasWebCrypto()) return;
  try {
    const session = getActiveSession();
    await logSecurityEvent({
      action,
      severity: "info",
      userId: session?.userId || "anonymous",
      sessionId: session?.sessionId || "local",
      meta,
    });
  } catch {
    // Logging must never block navigation
  }
}

function setStatusBanner(el, message, variant = "info") {
  if (!el) return;
  el.textContent = message;
  el.className = "jb-alert " + (variant === "error" ? "jb-alert--error" : "jb-alert--info");
  el.hidden = false;
}

function clearStatusBanner(el) {
  if (!el) return;
  el.hidden = true;
  el.textContent = "";
}

function renderAuditList(listEl) {
  if (!listEl) return;
  const entries = readLocalAuditEntries().slice(-25).reverse();
  if (entries.length === 0) {
    listEl.innerHTML =
      '<div class="jb-card"><p class="jb-card__body">No security events recorded yet.</p></div>';
    return;
  }

  listEl.innerHTML = entries
    .map((entry) => {
      const sevClass =
        entry.severity === "warn" || entry.severity === "error"
          ? "jb-audit-item__sev--warn"
          : "jb-audit-item__sev--info";
      const shortHash = String(entry.hash || "").slice(0, 12);
      const shortUser = String(entry.userId || "anonymous").slice(0, 10);
      const tsDisplay = String(entry.ts || "").replace("T", " ").slice(0, 19) + " UTC";
      return (
        '<div class="jb-audit-item">' +
          '<div class="jb-audit-item__top">' +
            '<span class="jb-audit-item__action">' + escapeHtml(entry.action) + '</span>' +
            '<span class="jb-audit-item__sev ' + sevClass + '">' + escapeHtml(entry.severity || "info") + '</span>' +
          '</div>' +
          '<div class="jb-audit-item__meta">' +
            '<span>' + escapeHtml(tsDisplay) + '</span>' +
            '<span>User: ' + escapeHtml(shortUser) + '</span>' +
            '<span>Hash: ' + escapeHtml(shortHash) + '…</span>' +
          '</div>' +
        '</div>'
      );
    })
    .join("");
}

export function initAuthUi() {
  const els = {
    cryptoWarning: document.getElementById("jb-vault-crypto-warning"),
    vaultBadge: document.getElementById("jb-vault-status-badge"),
    vaultAlert: document.getElementById("jb-vault-alert"),
    unlockCard: document.getElementById("jb-vault-unlock-card"),
    unlockForm: document.getElementById("jb-vault-unlock-form"),
    unlockPass: document.getElementById("jb-unlock-passphrase"),
    createCard: document.getElementById("jb-vault-create-card"),
    createForm: document.getElementById("jb-vault-create-form"),
    createUser: document.getElementById("jb-create-username"),
    createName: document.getElementById("jb-create-displayname"),
    createStage: document.getElementById("jb-create-stage"),
    createRole: document.getElementById("jb-create-role"),
    createEndpoint: document.getElementById("jb-create-sync-endpoint"),
    createPass: document.getElementById("jb-create-passphrase"),
    createPassConfirm: document.getElementById("jb-create-passphrase-confirm"),
    createBtn: document.getElementById("jb-create-submit-btn"),
    sessionCard: document.getElementById("jb-vault-session-card"),
    sessionName: document.getElementById("jb-session-name"),
    sessionRole: document.getElementById("jb-session-role"),
    sessionId: document.getElementById("jb-session-userid"),
    sessionStage: document.getElementById("jb-session-stage"),
    logoutBtn: document.getElementById("jb-vault-logout-btn"),
    adminConsole: document.getElementById("jb-admin-console"),
    verifyBtn: document.getElementById("jb-audit-verify-btn"),
    refreshAuditBtn: document.getElementById("jb-audit-refresh-btn"),
    exportAuditBtn: document.getElementById("jb-audit-export-btn"),
    auditEndpointInput: document.getElementById("jb-audit-endpoint"),
    flushAuditBtn: document.getElementById("jb-audit-flush-btn"),
    auditStatus: document.getElementById("jb-audit-status"),
    auditList: document.getElementById("jb-audit-list"),
    auditCount: document.getElementById("jb-audit-count"),
    adminRefreshSummaryBtn: document.getElementById("jb-admin-toggle-brief"),
    adminBriefDetails: document.getElementById("jb-admin-brief-info"),
  };

  if (!els.vaultBadge) return;

  if (!hasWebCrypto()) {
    if (els.cryptoWarning) {
      els.cryptoWarning.hidden = false;
    }
    els.vaultBadge.textContent = "Unavailable on HTTP / Legacy WebView";
    return;
  }

  let currentProfileStage = "Unspecified";

  function syncUiState() {
    const session = getActiveSession();
    const savedExists = hasSavedProfile();

    if (session) {
      els.vaultBadge.textContent =
        session.role === "admin" ? "Unlocked • Admin" : "Unlocked • Encrypted";
      els.vaultBadge.dataset.state = "unlocked";
      if (els.unlockCard) els.unlockCard.hidden = true;
      if (els.createCard) els.createCard.hidden = true;
      if (els.sessionCard) els.sessionCard.hidden = false;

      if (els.sessionName) els.sessionName.textContent = session.displayName || "Saved Member";
      if (els.sessionRole) {
        els.sessionRole.textContent =
          session.role === "admin" ? "Admin (JB Career Solutions)" : "Candidate";
      }
      if (els.sessionId) els.sessionId.textContent = String(session.userId || "").slice(0, 12) + "…";
      if (els.sessionStage) els.sessionStage.textContent = currentProfileStage;

      if (els.adminConsole) {
        const isAdmin = session.role === "admin";
        els.adminConsole.hidden = !isAdmin;
        if (isAdmin) {
          renderAuditList(els.auditList);
          if (els.auditCount) {
            els.auditCount.textContent = String(readLocalAuditEntries().length) + " local events";
          }
        }
      }
    } else {
      els.vaultBadge.textContent = savedExists ? "Locked Vault" : "Not Set Up";
      els.vaultBadge.dataset.state = "locked";
      if (els.unlockCard) els.unlockCard.hidden = !savedExists;
      if (els.createCard) els.createCard.hidden = false;
      if (els.sessionCard) els.sessionCard.hidden = true;
      if (els.adminConsole) els.adminConsole.hidden = true;
    }
  }

  // Create / Replace Encrypted Profile
  els.createForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearStatusBanner(els.vaultAlert);

    const username = (els.createUser?.value || "").trim();
    const displayName = (els.createName?.value || "").trim();
    const targetStage = els.createStage?.value || "unspecified";
    const role = els.createRole?.value || "candidate";
    const syncEndpoint = (els.createEndpoint?.value || "").trim();
    const passphrase = els.createPass?.value || "";
    const confirmPass = els.createPassConfirm?.value || "";

    if (!username) {
      setStatusBanner(els.vaultAlert, "Please enter a username or email identifier.", "error");
      return;
    }
    if (passphrase.length < 8) {
      setStatusBanner(
        els.vaultAlert,
        "Please use a passphrase of at least 8 characters to protect your encrypted vault.",
        "error"
      );
      return;
    }
    if (passphrase !== confirmPass) {
      setStatusBanner(els.vaultAlert, "Passphrases do not match. Please try again.", "error");
      return;
    }
    if (syncEndpoint && !syncEndpoint.startsWith("https://")) {
      setStatusBanner(
        els.vaultAlert,
        "Server sync endpoints must use HTTPS (TLS) to protect encrypted profile payloads.",
        "error"
      );
      return;
    }

    const origLabel = els.createBtn?.textContent || "Save Encrypted Profile";
    if (els.createBtn) {
      els.createBtn.disabled = true;
      els.createBtn.textContent = "Encrypting (AES-256-GCM)…";
    }

    try {
      await saveEncryptedProfile({
        username,
        passphrase,
        role,
        syncEndpoint,
        profileData: {
          displayName: displayName || username,
          careerStage: targetStage,
        },
      });
      currentProfileStage = els.createStage?.options[els.createStage.selectedIndex]?.text || "General";
      els.createForm.reset();
      setStatusBanner(
        els.vaultAlert,
        "Encrypted profile saved locally with AES-256-GCM. All auth events were recorded in the hash-chained audit log.",
        "info"
      );
      syncUiState();
    } catch (err) {
      setStatusBanner(
        els.vaultAlert,
        err instanceof Error ? err.message : "Could not save encrypted profile.",
        "error"
      );
    } finally {
      if (els.createBtn) {
        els.createBtn.disabled = false;
        els.createBtn.textContent = origLabel;
      }
    }
  });

  // Unlock Saved Vault
  els.unlockForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearStatusBanner(els.vaultAlert);

    const passphrase = els.unlockPass?.value || "";
    if (!passphrase) {
      setStatusBanner(els.vaultAlert, "Enter your vault passphrase to unlock.", "error");
      return;
    }

    try {
      const res = await unlockEncryptedProfile({ passphrase });
      currentProfileStage = res.profile?.careerStage || "General";
      if (els.unlockPass) els.unlockPass.value = "";
      setStatusBanner(els.vaultAlert, "Vault unlocked cleanly for this session.", "info");
      syncUiState();
      if (res.session?.role === "admin") {
        await logNavAudit("admin_console_opened", { source: "vault_unlock" });
        sendBridgeNotification("admin", "Admin Console Unlocked", "JB Career Solutions Admin Console is active.");
      } else {
        sendBridgeNotification("user", "Profile Vault Unlocked", "Your encrypted JB Career Solutions profile is ready.");
      }
    } catch (err) {
      setStatusBanner(
        els.vaultAlert,
        err instanceof Error ? err.message : "Access denied.",
        "error"
      );
      syncUiState();
    }
  });

  // Lock & Wipe Session Memory
  els.logoutBtn?.addEventListener("click", async () => {
    await logoutAndWipeSession();
    currentProfileStage = "Unspecified";
    setStatusBanner(
      els.vaultAlert,
      "Session locked and decrypted profile data wiped from memory.",
      "info"
    );
    syncUiState();
  });

  // Admin: Verify Audit Hash Chain Integrity
  els.verifyBtn?.addEventListener("click", async () => {
    const result = await verifyAuditChainIntegrity();
    await logNavAudit("audit_chain_verified", { valid: result.valid, count: result.totalEntries });
    renderAuditList(els.auditList);
    if (els.auditCount) {
      els.auditCount.textContent = String(readLocalAuditEntries().length) + " local events";
    }
    if (result.valid) {
      setStatusBanner(
        els.auditStatus,
        "Integrity check passed: all " + result.totalEntries + " hash-chained entries are intact with zero detected tampering.",
        "info"
      );
      sendBridgeNotification("admin", "Audit Chain Verified", "All " + result.totalEntries + " security log entries are intact.");
    } else {
      setStatusBanner(
        els.auditStatus,
        "Warning: chain mismatch detected at entry index " + result.brokenAtIndex + " of " + result.totalEntries + ".",
        "error"
      );
      sendBridgeNotification("admin", "Audit Chain Warning", "Hash mismatch detected at entry #" + result.brokenAtIndex + ".");
    }
  });

  // Admin: Refresh local audit list
  els.refreshAuditBtn?.addEventListener("click", () => {
    renderAuditList(els.auditList);
    if (els.auditCount) {
      els.auditCount.textContent = String(readLocalAuditEntries().length) + " local events";
    }
    clearStatusBanner(els.auditStatus);
  });

  // Admin: Export Audit JSON for debug / incident investigation
  els.exportAuditBtn?.addEventListener("click", async () => {
    const entries = readLocalAuditEntries();
    await logNavAudit("audit_log_exported", { count: entries.length });
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), entries }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "jb-security-audit-log.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusBanner(
      els.auditStatus,
      "Exported " + entries.length + " zero-PII audit log entries as JSON.",
      "info"
    );
    sendBridgeNotification("admin", "Audit Log Exported", "Exported " + entries.length + " audit entries as JSON.");
  });

  // Admin: Flush Audit Logs to Jermaine's HTTPS Server
  els.flushAuditBtn?.addEventListener("click", async () => {
    const endpoint = (els.auditEndpointInput?.value || "").trim();
    if (!endpoint || !endpoint.startsWith("https://")) {
      setStatusBanner(
        els.auditStatus,
        "Enter a valid HTTPS server endpoint (e.g., https://api.jbcareersolutions.com/v1/audit/ingest) before syncing.",
        "error"
      );
      return;
    }

    const orig = els.flushAuditBtn.textContent;
    els.flushAuditBtn.disabled = true;
    els.flushAuditBtn.textContent = "Syncing Logs…";
    try {
      const res = await flushAuditLogsToServer(endpoint);
      if (res.ok) {
        setStatusBanner(
          els.auditStatus,
          "Uploaded " + res.flushed + " audit log entries to server cleanly.",
          "info"
        );
        sendBridgeNotification("admin", "Audit Logs Synced", "Uploaded " + res.flushed + " entries to the server.");
      } else {
        setStatusBanner(
          els.auditStatus,
          "Server sync did not complete (" + (res.reason || res.error || "offline") + "). Local chain remains intact.",
          "error"
        );
      }
    } finally {
      els.flushAuditBtn.disabled = false;
      els.flushAuditBtn.textContent = orig;
    }
  });

  // Admin: Toggle 25-Category Brief Schema Reference
  els.adminRefreshSummaryBtn?.addEventListener("click", () => {
    if (!els.adminBriefDetails) return;
    els.adminBriefDetails.hidden = !els.adminBriefDetails.hidden;
  });

  syncUiState();
}

export default { initAuthUi, logNavAudit };
