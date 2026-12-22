/**
 * @file    mobile-app/security/profile-store.js
 * @purpose Encrypted user profile & RBAC session manager for the
 *          JB Career Solutions App.
 * @version 1.0.0 (Phase 3 — Encrypted Profiles & Access Control)
 *
 * Supports Candidate and Admin (Jermaine) roles, encrypts profile records
 * with AES-256-GCM before saving, logs every auth/profile event to the
 * hash-chained audit logger, and wipes sensitive memory on logout.
 */

import {
  generateSaltBase64,
  deriveVaultKey,
  encryptPayload,
  decryptPayload,
  sha256Hex,
} from "./vault-crypto.js";
import { logSecurityEvent } from "./audit-logger.js";

const PROFILE_VAULT_KEY = "jb_app_encrypted_profile_v1";

let activeSession = null;

export function getActiveSession() {
  return activeSession
    ? {
        userId: activeSession.userId,
        role: activeSession.role,
        sessionId: activeSession.sessionId,
        displayName: activeSession.profile?.displayName || "",
      }
    : null;
}

export async function saveEncryptedProfile({
  username,
  passphrase,
  role = "candidate",
  profileData = {},
  syncEndpoint = "",
}) {
  const cleanUser = String(username || "").trim().toLowerCase();
  if (!cleanUser || !passphrase || passphrase.length < 8) {
    throw new Error("Username and a passphrase of at least 8 characters are required.");
  }

  const userId = (await sha256Hex(`jb-user:${cleanUser}`)).slice(0, 24);
  const salt = generateSaltBase64(16);
  const key = await deriveVaultKey(passphrase, salt);
  const safeRole = role === "admin" ? "admin" : "candidate";

  const payload = {
    userId,
    username: cleanUser,
    role: safeRole,
    updatedAt: new Date().toISOString(),
    ...profileData,
  };

  const envelope = await encryptPayload(payload, key);
  const record = { userId, salt, role: safeRole, envelope };
  localStorage.setItem(PROFILE_VAULT_KEY, JSON.stringify(record));

  const sessionId = generateSaltBase64(12);
  activeSession = { userId, role: safeRole, sessionId, profile: payload };

  await logSecurityEvent({
    action: "profile_saved_encrypted",
    severity: "info",
    userId,
    sessionId,
    meta: { role: safeRole, encrypted: true },
  });

  if (syncEndpoint && navigator.onLine) {
    try {
      await fetch(syncEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(record),
      });
    } catch {
      // Offline-safe: encrypted vault remains safely stored locally
    }
  }

  return getActiveSession();
}

export async function unlockEncryptedProfile({ passphrase }) {
  const raw = localStorage.getItem(PROFILE_VAULT_KEY);
  if (!raw) {
    throw new Error("No saved profile found on this device.");
  }

  const record = JSON.parse(raw);
  const sessionId = generateSaltBase64(12);

  try {
    const key = await deriveVaultKey(passphrase, record.salt);
    const profile = await decryptPayload(record.envelope, key);
    activeSession = {
      userId: record.userId,
      role: record.role || "candidate",
      sessionId,
      profile,
    };

    await logSecurityEvent({
      action: "login_success",
      severity: "info",
      userId: record.userId,
      sessionId,
      meta: { role: activeSession.role },
    });

    return { ok: true, session: getActiveSession(), profile };
  } catch {
    await logSecurityEvent({
      action: "login_failed",
      severity: "warn",
      userId: record.userId || "unknown",
      sessionId,
      meta: { reason: "invalid_passphrase" },
    });
    throw new Error("Incorrect passphrase. Access denied.");
  }
}

export async function logoutAndWipeSession() {
  const prev = activeSession;
  activeSession = null;
  if (prev) {
    await logSecurityEvent({
      action: "logout_session_wiped",
      severity: "info",
      userId: prev.userId,
      sessionId: prev.sessionId,
    });
  }
}

export default {
  getActiveSession,
  saveEncryptedProfile,
  unlockEncryptedProfile,
  logoutAndWipeSession,
};
