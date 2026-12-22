/**
 * @file    mobile-app/security/audit-logger.js
 * @purpose Tamper-evident, hash-chained security & debug audit logger for the
 *          JB Career Solutions App.
 * @version 1.0.0 (Phase 3 — Security & Breach Investigation)
 *
 * - Links every log entry mathematically to the previous entry's SHA-256 hash
 * - Strictly strips passwords, tokens, and raw résumé text (Zero-PII policy)
 * - Buffers asynchronously in local storage and flushes to Jermaine's server
 *   in batches so logging never slows down the app UI
 */

import { sha256Hex } from "./vault-crypto.js";

const AUDIT_STORAGE_KEY = "jb_app_security_audit_chain_v1";
const MAX_LOCAL_ENTRIES = 250;
const FORBIDDEN_KEYS = new Set([
  "password", "passphrase", "token", "secret", "resumeText", "rawText",
  "sin", "dob", "email", "phone", "address", "ciphertext"
]);

function sanitizeMeta(meta = {}) {
  const clean = {};
  for (const [k, v] of Object.entries(meta || {})) {
    if (FORBIDDEN_KEYS.has(k.toLowerCase())) continue;
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
      clean[k] = String(v).slice(0, 120);
    }
  }
  return clean;
}

function readChain() {
  try {
    const raw = localStorage.getItem(AUDIT_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeChain(entries) {
  try {
    localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(entries.slice(-MAX_LOCAL_ENTRIES)));
  } catch {
    // Never crash app on storage pressure
  }
}

export async function logSecurityEvent({
  action,
  severity = "info",
  userId = "anonymous",
  sessionId = "local",
  meta = {},
}) {
  const chain = readChain();
  const prevHash = chain.length > 0 ? chain[chain.length - 1].hash : "GENESIS";

  const record = {
    ts: new Date().toISOString(),
    action: String(action || "unknown_action").slice(0, 64),
    severity,
    userId: String(userId).slice(0, 64),
    sessionId: String(sessionId).slice(0, 64),
    meta: sanitizeMeta(meta),
    prevHash,
  };

  const hash = await sha256Hex(JSON.stringify(record));
  const entry = { ...record, hash };
  chain.push(entry);
  writeChain(chain);
  return entry;
}

export async function verifyAuditChainIntegrity() {
  const chain = readChain();
  for (let i = 0; i < chain.length; i += 1) {
    const current = chain[i];
    const expectedPrev = i === 0 ? "GENESIS" : chain[i - 1].hash;
    if (current.prevHash !== expectedPrev) {
      return { valid: false, brokenAtIndex: i, totalEntries: chain.length };
    }
    const { hash, ...body } = current;
    const recomputed = await sha256Hex(JSON.stringify(body));
    if (recomputed !== hash) {
      return { valid: false, brokenAtIndex: i, totalEntries: chain.length };
    }
  }
  return { valid: true, totalEntries: chain.length };
}

export async function flushAuditLogsToServer(endpointUrl, authToken = "") {
  if (!navigator.onLine || !endpointUrl) {
    return { flushed: 0, reason: "offline_or_no_endpoint" };
  }
  const chain = readChain();
  if (chain.length === 0) return { flushed: 0 };

  try {
    const headers = { "Content-Type": "application/json" };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;

    const res = await fetch(endpointUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({ entries: chain }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { flushed: chain.length, ok: true };
  } catch (err) {
    return { flushed: 0, ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export default {
  logSecurityEvent,
  verifyAuditChainIntegrity,
  flushAuditLogsToServer,
};
