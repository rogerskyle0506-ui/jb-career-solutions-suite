/**
 * @file    mobile-app/security/audit-logger.js
 * @purpose Tamper-evident, hash-chained security & debug audit logger for the
 *          JB Career Solutions App.
 * @version 1.1.0 (Race-Safe Queue + Rolling Anchor Hash Fix)
 *
 * - Serializes hash-chain writes so rapid taps cannot fork the chain
 * - Preserves rolling anchor hash when trimming past 250 entries so
 *   verifyAuditChainIntegrity() stays accurate long-term
 * - Strictly strips passwords, tokens, and raw résumé text (Zero-PII policy)
 */

import { sha256Hex } from "./vault-crypto.js";

const AUDIT_STORAGE_KEY = "jb_app_security_audit_chain_v1";
const AUDIT_ANCHOR_KEY = "jb_app_security_audit_anchor_v1";
const MAX_LOCAL_ENTRIES = 250;
const FORBIDDEN_KEYS = new Set([
  "password", "passphrase", "token", "secret", "resumetext", "rawtext",
  "sin", "dob", "email", "phone", "address", "ciphertext"
]);

let writeQueue = Promise.resolve();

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

function readAnchor() {
  try {
    return localStorage.getItem(AUDIT_ANCHOR_KEY) || "GENESIS";
  } catch {
    return "GENESIS";
  }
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
    let trimmed = entries;
    if (entries.length > MAX_LOCAL_ENTRIES) {
      const dropCount = entries.length - MAX_LOCAL_ENTRIES;
      const lastDropped = entries[dropCount - 1];
      if (lastDropped && lastDropped.hash) {
        localStorage.setItem(AUDIT_ANCHOR_KEY, lastDropped.hash);
      }
      trimmed = entries.slice(dropCount);
    }
    localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Never crash app on storage pressure
  }
}

export function logSecurityEvent({
  action,
  severity = "info",
  userId = "anonymous",
  sessionId = "local",
  meta = {},
}) {
  const task = async () => {
    const chain = readChain();
    const prevHash = chain.length > 0 ? chain[chain.length - 1].hash : readAnchor();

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
  };

  writeQueue = writeQueue.then(task, task);
  return writeQueue;
}

export async function verifyAuditChainIntegrity() {
  try {
    await writeQueue;
  } catch {
    // Ignore earlier write errors
  }

  const chain = readChain();
  const anchor = readAnchor();
  for (let i = 0; i < chain.length; i += 1) {
    const current = chain[i];
    const expectedPrev = i === 0 ? anchor : chain[i - 1].hash;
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
  await writeQueue.catch(() => {});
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
