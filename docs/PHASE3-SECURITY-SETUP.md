# Security & Privacy Architecture — JB Career Solutions Suite

> **File:** `docs/PHASE3-SECURITY-SETUP.md`  
> **Applies To:** Website Scorecard (`web/`), WordPress Plugin (`v1.4.0`), Offline Android App (`v1.9.0`), and Optional Backend (`server/` v1.1.0).

---

## 1. Browser-First & Offline-First Privacy
* **Zero Database Storage on WordPress:** PDF and Word (`.docx`) résumés are parsed directly in browser memory. If a visitor opts in to email Jermaine, `jb-resume-scorecard.php` emails `jermaine@jbcareersolutions.com`, enforces a 5/hour per-IP anti-spam throttle, and immediately deletes the temporary file.
* **Zero-PII Analytics:** Only allowlisted anonymous metadata (`career_stage`, `score_band`, `has_job_posting`, `file_type`, `cta_location`) can ever reach Google Analytics / MonsterInsights.
* **100% Offline Audio & Cache:** WordPress HTML synced into the Android app is sanitized (stripping `<script>`, `<iframe>`, `<object>`, `<svg>`, inline `on*` handlers, and `javascript:` links), and `JBNotification.mp3` is compiled directly inside the APK (`res/raw/jb_notification.mp3`) with zero external links.

---

## 2. Client-Side Encrypted Vault (`mobile-app/security/`)
* **Key Derivation:** `PBKDF2-SHA256` (150,000+ iterations) with a random per-vault salt.
* **Encryption:** Authenticated **AES-256-GCM** via the native Web Crypto API (`vault-crypto.js`, `profile-store.js`).
* **Memory Hygiene:** Decrypted profile fields exist only in memory during an active session and are wiped immediately when tapping **Lock & Wipe Session Memory**.

---

## 3. Tamper-Evident Hash-Chained Audit Logging
* **Client (`mobile-app/security/audit-logger.js` v1.1.0):** Every security event is SHA-256 linked to the previous entry's hash using a serialized write queue (preventing rapid-tap race conditions) and a rolling `chainAnchorHash` when trimming past 250 local entries so integrity checks remain valid long-term.
* **Server (`server/main.py` v1.1.0):** Uses `SELECT pg_advisory_xact_lock(9448190)` in PostgreSQL and canonical UTC microsecond timestamps so concurrent requests cannot fork or break the audit chain.
* **Strict Redaction:** Passwords, passphrases, tokens, secrets, emails, phone numbers, SINs, and raw résumé text are stripped before any log entry is created.

---

## 4. Android Permissions (`scripts/configure_android_permissions.py` v1.3.0)
* Requests only `POST_NOTIFICATIONS` (Android 13–14) and scoped `READ_EXTERNAL_STORAGE` / `WRITE_EXTERNAL_STORAGE` (legacy Android 5.1–12) for résumé uploads and alerts.
* Cleans up the native `JBAndroidNative` WebView bridge in `MainActivity.onDestroy()` to prevent context memory leaks.
