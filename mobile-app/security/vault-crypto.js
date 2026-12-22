/**
 * @file    mobile-app/security/vault-crypto.js
 * @purpose Zero-dependency AES-256-GCM encryption & PBKDF2-SHA256 key
 *          derivation using the browser/Android WebView Web Crypto API.
 * @version 1.0.0 (Phase 3 — Encrypted Client Vault)
 *
 * Encrypts user profile data and saved résumé metadata before storage or
 * server sync so plaintext PII is never exposed at rest.
 */

const TEXT_ENCODER = new TextEncoder();
const TEXT_DECODER = new TextDecoder();
const PBKDF2_ITERATIONS = 120000;

function toBase64(bytes) {
  let binary = "";
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < arr.byteLength; i += 1) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary);
}

function fromBase64(b64) {
  const binary = atob(String(b64 || ""));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function generateSaltBase64(byteLength = 16) {
  const buf = new Uint8Array(byteLength);
  crypto.getRandomValues(buf);
  return toBase64(buf);
}

export async function deriveVaultKey(passphrase, saltBase64) {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    TEXT_ENCODER.encode(String(passphrase || "")),
    { name: "PBKDF2" },
    false,
    ["deriveKey"]
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: fromBase64(saltBase64),
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptPayload(dataObject, cryptoKey) {
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const plaintext = TEXT_ENCODER.encode(JSON.stringify(dataObject));

  const cipherBuffer = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    cryptoKey,
    plaintext
  );

  return {
    alg: "AES-256-GCM",
    v: 1,
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(cipherBuffer)),
  };
}

export async function decryptPayload(envelope, cryptoKey) {
  if (!envelope || !envelope.iv || !envelope.ciphertext) {
    throw new Error("Invalid encrypted vault envelope.");
  }

  const plainBuffer = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(envelope.iv) },
    cryptoKey,
    fromBase64(envelope.ciphertext)
  );

  return JSON.parse(TEXT_DECODER.decode(plainBuffer));
}

export async function sha256Hex(inputString) {
  const hashBuf = await crypto.subtle.digest(
    "SHA-256",
    TEXT_ENCODER.encode(String(inputString || ""))
  );
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export default {
  generateSaltBase64,
  deriveVaultKey,
  encryptPayload,
  decryptPayload,
  sha256Hex,
};
