# JB Career Solutions Suite

> **Strategy Before Documents.** — A complete, privacy-first career platform built for **[JB Career Solutions](https://jbcareersolutions.com)** (Canada), combining a browser-private **Free Canadian Résumé Scorecard**, a **WordPress Plugin**, a standalone **Offline-Ready Android App**, a **Split-Screen Admin Command Center**, and an optional **Self-Hosted Encrypted Vault Backend**.

**Built & Maintained by:** Rabbit Productions  
**Client Brand:** JB Career Solutions (`https://jbcareersolutions.com` • `1-866-944-8190` • `jermaine@jbcareersolutions.com`)  
**Suite Release:** `v1.9.0` (Audited & Launch-Ready)

---

## Start Here — Which Guide Do You Need?

| Audience | File | What It Covers |
|---|---|---|
| **Jermaine (Site Owner)** | [`docs/JERMAINE-OWNER-GUIDE.md`](docs/JERMAINE-OWNER-GUIDE.md) | Plain-English guide on how everything works, how to install on WordPress/server, where every feature lives, and how to open the Admin Panel. |
| **Tristan AI (AI Assistant)** | [`docs/TRISTAN-AI-ONESHOT-GUIDE.md`](docs/TRISTAN-AI-ONESHOT-GUIDE.md) | Complete one-shot technical map of the entire ZIP + instructions to upgrade all buttons across `jbcareersolutions.com` to match our Python-generated sharp gold-flash style. |
| **Clients (Android Users)** | [`docs/CLIENT-APK-INSTALL-GUIDE.md`](docs/CLIENT-APK-INSTALL-GUIDE.md) | Simple post-download instructions for installing `JB-Career-Solutions.apk`, enabling Unknown Sources, and handling the Play Protect scan prompt. |
| **Deployment & Handoff** | [`docs/RELEASE-CHECKLIST.md`](docs/RELEASE-CHECKLIST.md) | Step-by-step release checklist for WordPress plugin `v1.4.0`, Android APK hosting, and update manifest verification. |
| **Encrypted Server (Optional)** | [`server/README.md`](server/README.md) | Self-hosted Python FastAPI + PostgreSQL setup guide if Jermaine ever enables cloud-synced encrypted vaults. |
| **Security Architecture** | [`docs/PHASE3-SECURITY-SETUP.md`](docs/PHASE3-SECURITY-SETUP.md) | Technical overview of AES-256-GCM encryption, SHA-256 hash-chained audit logs, and Zero-PII privacy rules. |

---

## What This Suite Does

### 1. Website Free Canadian Résumé Scorecard (`web/` + `core/` + `wordpress/`)
* **100% Browser-Private:** Reads text-based PDF and Word (`.docx`) résumés directly in the visitor's browser memory. Zero files are stored on the website, and zero paid AI APIs are used.
* **Transparent 100-Point Canadian Rubric:** Deterministic scoring across 5 categories (**ATS Compatibility 20**, **Professional Presentation 15**, **Canadian English & Writing 15**, **Achievements & Impact 25**, and **Readiness for Your Next Role 25**) tailored across **6 career stages** (*Recent Graduate, Experienced Professional, Career Changer, Manager, Executive, Newcomer to Canada*).
* **Separate Job-Posting Alignment:** Compares a résumé against an optional job posting without penalizing the 100-point résumé quality score.
* **Branded PDF Export & Opt-In Coach Handoff:** Clients can download a branded PDF report or explicitly opt in to email their résumé + a private **25-Category Coach Intelligence Brief** straight to `jermaine@jbcareersolutions.com` (with built-in IP anti-spam throttling and immediate temp-file deletion).
* **Live Theme + Python Design Engines:** Matched to Jermaine's live light-luxury palette (`#FFFFFF`, `#F9F9F7`, `#C7A24A`, `#735A2D`, `#22211F`, `#171717`) with Python-generated sharp beveled gold-flash buttons (`scripts/build_buttons.py`) and editorial layout polish (`scripts/build_page_polish.py`).

### 2. Standalone Offline-Ready Android App (`mobile-app/`)
* **6 Native Tabs:** `Home`, `Score` (built-in Scorecard), `Pages` (indexed WordPress sections & FAQs), `Blog` (Career Corner articles), `Book` (1-tap discovery call, phone, email), and `Profile` (AES-256-GCM encrypted vault, permissions, and Admin Console).
* **Works Completely Offline:** Caches WordPress pages, FAQs, and articles locally with auto-refresh when online, and bundles Jermaine's custom **`JBNotification.mp3`** alert sound directly inside the APK (`res/raw/jb_notification.mp3`) for both users and admin—zero external links needed.
* **Modern + Legacy Android Support:** Compiles cleanly against **targetSdk 34** with **minSdk 22** (Android 5.1 through Android 14+), custom JB launcher icons & splash screens, native Storage & Notification permission prompts, and self-hosted APK update checking (`update-manifest.json`).

### 3. Split-Screen Admin Command Center (`mobile-app/admin/`)
* Side-by-side workspace built for Jermaine: upload or paste a candidate's PDF/DOCX/TXT résumé on the left, and view/search the full **25-Category Coach Intelligence Brief** (with JSON export) and **Hash-Chained Security Audit Inspector** on the right.

---

## Complete Repository Breakdown

| Folder / File | Purpose |
|---|---|
| `core/` | Deterministic 100-point scoring engine (`engine/`), PDF/DOCX parser (`parsers/`), Canadian English & recruiting dictionaries (`dictionaries/`), and brand/rubric configs (`config/`). |
| `web/` | Live Free Canadian Résumé Scorecard (`index.html`), styles (`tokens.css`, `layout.css`, `components.css`, `buttons.css`, `theme-polish.css`, `responsive.css`), and browser scripts (`app.js`, `pdf-report.js`, `button-effects.js`, `page-motion.js`). |
| `wordpress/jb-resume-scorecard/` | WordPress plugin wrapper (`jb-resume-scorecard.php` v1.4.0) mounting the `[jb_resume_scorecard]` shortcode and rate-limited opt-in Coach Handoff REST endpoint. |
| `mobile-app/` | Standalone offline-ready Android app shell (`app-shell.html`), WordPress REST sync (`sync/`), self-hosted updater (`updater/`), AES-256-GCM vault & hash-chained audit logger (`security/`), UI controllers (`scripts/`), and Split-Screen Admin Command Center (`admin/`). |
| `scripts/` | Python automation engines: `build_buttons.py` (sharp gold-flash buttons), `build_page_polish.py` (editorial theme & motion), `build_android_icons.py` (custom JB app icons/splash), `configure_android_permissions.py` (Storage, Notifications & bundled offline sound), `stamp_release_manifest.py` (APK SHA-256 auto-stamper), and `verify_suite.py` (full-suite QA verifier). |
| `assets/` | Official brand assets (`assets/brand/logos/jb-logo.jpg`) and offline notification sound (`assets/Notification Sound/JBNotification.mp3`). |
| `server/` | Optional self-hosted Python FastAPI + PostgreSQL backend (`main.py`, `schema.sql`, `requirements.txt`, `README.md`) with Argon2id auth, rotating refresh tokens, server-side RBAC, and AES-256-GCM encrypted storage. |
| `tests/` | Deterministic rubric & Canadian fairness automated test suite (`tests/rubric/verify-engine.mjs`). |
| `docs/` | All owner, AI, client, release, and security documentation. |
| `.github/workflows/` | Automated CI/CD pipelines: `deploy-web-preview.yml`, `verify-suite.yml`, `verify-scorecard.yml`, `build-wp-plugin.yml`, and `build-android-apk.yml`. |
