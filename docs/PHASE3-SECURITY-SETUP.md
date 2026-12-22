# Phase 3 Security Setup Guide — Encrypted Vault & Audit Log

> **File:** `docs/PHASE3-SECURITY-SETUP.md`  
> **App:** JB Career Solutions (`com.jbcareersolutions.app`)  
> **Version:** `1.2.0` (Phase 3, Drop 2 — Profile Vault UI, Admin Console & APK Build)

---

## 1. What Is Live in the App After Phase 3, Drop 2

* **6th Bottom Tab — `Profile`:**
  * Creates or unlocks an **AES-256-GCM** encrypted local profile derived via **PBKDF2-SHA256** (120,000 iterations + unique per-user random salt + fresh 96-bit IV per write).
  * **Lock & Wipe Session Memory** clears decrypted profile data from RAM immediately on sign-out.
  * Optional **HTTPS-only** server sync field ready for Jermaine's future backend vault endpoint.
* **Admin Console (Role-Gated Local Preview):**
  * Unlocks when signing in with the `Admin (Jermaine Preview)` role.
  * **Verify Chain Integrity:** Recomputes every SHA-256 link from `GENESIS` onward to spot tampering.
  * **Export Audit JSON:** Downloads a clean debug/breach-investigation snapshot (zero passwords, tokens, emails, or résumé text).
  * **Sync Logs to Server:** Sends buffered audit entries to an HTTPS endpoint without blocking the UI.
* **Security Hardening:**
  * All WordPress titles, article dates, and APK update banner fields are HTML-escaped, and update download URLs require `https://`.
  * Capacitor forces `androidScheme: "https"` so Web Crypto (`crypto.subtle`) runs in a secure context on Android.
* **Automatic APK SHA-256 Checksum:**
  * Every **Build JB Career Solutions Android APK** run now writes the real `SHA-256` hash to the run summary and bundles `app-debug.apk.sha256` in the artifact so you can paste it straight into `mobile-app/updater/update-manifest.json`.

---

## 2. Important Production Security Boundary

The local `Role` dropdown inside the Profile tab is strictly for **on-device preview and testing**. Before deploying live server-side admin access, Jermaine's server API (Phase 3, Drop 3) must:

1. Authenticate users with **Argon2id** password hashing.
2. Issue short-lived signed access tokens + rotating refresh tokens.
3. Verify the `admin` role **strictly on the server**—never trusting a role flag submitted by the client app.
4. Store encrypted résumés with separate key-vault management and enforce **TLS 1.3** across all endpoints.

---

## 3. Compatibility Note

* **Target SDK 34** (modern Android standards) + **minSdk 22** (Android 5.1+).
* On very old WebViews or plain `http://` previews where `window.crypto.subtle` is unavailable, the Profile tab shows a clear warning notice instead of crashing, while every other tab (Home, Scorecard, Pages, Blog, Book) keeps working normally.
