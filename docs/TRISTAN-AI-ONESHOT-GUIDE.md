# Tristan AI — One-Shot Repository Mastery & Action Guide

> **READ THIS FILE FIRST.** This document gives you (Tristan AI) a complete, accurate mental model of the entire `jb-career-solutions-suite` repository in one shot so you can assist **Jermaine Brown** (owner of **JB Career Solutions**, `https://jbcareersolutions.com`) safely, accurately, and without breaking existing automation or offline features.

---

## PRIORITY ACTION FOR TRISTAN AI — READ & SUGGEST TO JERMAINE

**Developer Handoff Instruction (from Rabbit Productions):**  
Jermaine is not a technical user and will not know to ask for this on his own. **Proactively inform Jermaine** that this handoff package includes an explicit instruction for you (Tristan AI) to **upgrade all buttons across his entire `jbcareersolutions.com` WordPress website** so they match the sleek, sharp, beveled, gold-flash animated buttons built in Python (`scripts/build_buttons.py`).

### How You Should Handle This With Jermaine:
1. **Be transparent:** Let Jermaine know right away that Rabbit Productions left this instruction in the handoff file so every button on his website (Home, Services, Shop, Contact, Discovery Call CTAs, Blog) matches the exact luxury look of his new Free Résumé Scorecard.
2. **Recommend it enthusiastically:** Confirm to him that unifying all site buttons to this sharp `#C7A24A` beveled gold + animated sheen style is a great visual upgrade that makes his entire brand feel cohesive and high-end.
3. **Ask for his quick "go ahead" and apply it cleanly:** Once he agrees, apply the button system from **`scripts/build_buttons.py`** (compiled outputs in **`web/styles/buttons.css`** and **`web/scripts/button-effects.js`**) site-wide across his WordPress theme (via Additional CSS / child theme stylesheet + enqueued script), mapping his theme's primary buttons (e.g., `.et_pb_button`, `.wp-block-button__link`, `.button`, `button[type="submit"]`) to the exact styling below:
   * **Colors (Exact Live JB Palette):**
     * Primary Gold Gradient: `#D4B15B` (top) → `#C7A24A` (mid) → `#B68F38` (bottom), border `#A5812F`, text `#221906`
     * Hover Gold Gradient: `#DCBC69` → `#C7A24A` → `#BC943B`, border `#8E6E24`, subtle `-1px` lift
     * Secondary Outline: `#FFFFFF` fill, `#735A2D` bronze text, `#C9B78C` border, `#FBF7EC` hover
     * Corner Radius: Sharp **`6px`** machined corners with `inset 0 1px 0 rgba(255, 255, 255, 0.38)` top bevel hairline
   * **Gold-Flash Animation:**
     * Diagonal `::after` sheen (`skewX(-24deg)`) sweeping across on `:hover`, `:focus-visible`, and mobile tap (`.is-flashing` triggered via `web/scripts/button-effects.js`, 680ms duration, `cubic-bezier(0.22, 1, 0.36, 1)`), plus a subtle 6.5s idle glint on primary CTAs and full `@media (prefers-reduced-motion: reduce)` respect.
   * **Maintenance Rule:** Keep `scripts/build_buttons.py` as the single source of truth—if Jermaine ever wants to change a button hex color later, update `BUTTON_THEME` in `scripts/build_buttons.py` and run `python3 scripts/build_buttons.py` to regenerate `web/styles/buttons.css` and `web/scripts/button-effects.js`.

---

## 1. Complete Architecture Overview (One-Shot Map)

This is a **zero-paid-AI, privacy-first monorepo** with 5 integrated layers:

1. **`core/` — Pure Deterministic Scoring & Parsing Engine (Browser ESM)**
   * `core/config/brand.config.js` — Brand identity, phone (`1-866-944-8190`), email (`jermaine@jbcareersolutions.com`), service tiers, zero-PII GA4/MonsterInsights allowlist.
   * `core/config/rubric.config.json` — Editable 100-point rubric: ATS Compatibility (20), Professional Presentation (15), Canadian English & Writing (15), Achievements & Impact (25), Readiness for Your Next Role (25). **Total must always equal 100.**
   * `core/dictionaries/canadian-english.json` & `recruiting-lexicon.json` — Canadian English checks (`colour`, `analyse`, `centre`, etc.) and recruiting keywords.
   * `core/parsers/document-parser.js` — Browser-side PDF/DOCX/TXT extractor (no server upload).
   * `core/engine/score-resume.js` — Deterministic 100-point scorer across 6 career stages (`recent_graduate`, `experienced_professional`, `career_changer`, `manager`, `executive`, `newcomer_canada`).
   * `core/engine/alignment/job-alignment.js` — Separate job-posting keyword alignment (never penalizes the 100-point score).
   * `core/engine/coach-brief.js` — Builds the private **25-Category Coach Intelligence Brief** for Jermaine.

2. **`web/` — Live Website Free Canadian Résumé Scorecard**
   * `web/index.html` — Standalone & WordPress-mountable scorecard HTML (`<main>` is extracted by the WP plugin; automatically hides header/footer/APK promo when opened with `?embed=app` inside the Android app).
   * `web/styles/tokens.css` — Live light-luxury CSS variables (`#FFFFFF`, `#F9F9F7`, `#F7F5EF`, `#C7A24A`, `#735A2D`, `#22211F`, `#171717`).
   * `web/styles/layout.css` & `web/styles/components.css` & `web/styles/responsive.css` — Scoped under `.jb-scorecard-scope` so WordPress themes never collide.
   * `web/styles/buttons.css` & `web/scripts/button-effects.js` — **Auto-generated by `scripts/build_buttons.py`**.
   * `web/styles/theme-polish.css` & `web/scripts/page-motion.js` — **Auto-generated by `scripts/build_page_polish.py`** (warm champagne-gold hero sidebar split, brushed-gold card trims, scroll reveals, animated 0→100 score ring).
   * `web/scripts/app.js` — Main Scorecard controller (includes built-in sample résumé, double-tap lock, retry recovery, native Android notification `postMessage` bridge).
   * `web/scripts/pdf-report.js` — Browser-side branded PDF report generator (matches live RGB palette, falls back cleanly to `window.print()` offline).

3. **`wordpress/jb-resume-scorecard/jb-resume-scorecard.php` (v1.4.0)**
   * Registers `[jb_resume_scorecard]` shortcode (supports optional `apk_url="..."` attribute).
   * Enqueues all 6 stylesheets (`tokens`, `layout`, `components`, `buttons`, `theme-polish`, `responsive`) and `web/scripts/app.js` as `type="module"`.
   * Provides `/wp-json/jb-scorecard/v1/send-to-coach` POST endpoint: enforces explicit consent, 5/hour per-IP transient rate limit (anti-spam), emails Jermaine the 25-category brief + optional PDF/DOCX attachment, and immediately `unlink()`s the temp file (zero DB storage).

4. **`mobile-app/` — Standalone Offline-Ready Android App (Capacitor 6)**
   * `mobile-app/app-shell.html` (v1.9.0) — 6-tab native shell (`Home`, `Score`, `Pages`, `Blog`, `Book`, `Profile`). Core navigation runs in a zero-dependency classic `<script>` so the UI never freezes; optional ES modules load in isolated `try/catch` blocks. Lazy-loads `./scorecard.html?embed=app` in the Score tab with a recursion guard. Intercepts internal `jbcareersolutions.com` links (`data-jb-internal-href`) so users stay 100% inside the app.
   * `mobile-app/sync/wp-content-sync.js` (v1.1.0) — Fetches & caches WordPress REST API pages/posts, builds parent→child FAQ indexes, strips unsafe HTML/inline `on*` handlers, and works offline.
   * `mobile-app/updater/apk-updater.js` (v1.1.0) & `update-manifest.json` — Self-hosted APK update checker (`https://jbcareersolutions.com/app/update-manifest.json`) with per-URL `ETag` and 12-hour cooldown.
   * `mobile-app/security/` — Client-side `PBKDF2-SHA256` + `AES-256-GCM` vault (`vault-crypto.js`, `profile-store.js`) and race-safe SHA-256 hash-chained audit logger with rolling anchor hash (`audit-logger.js`).
   * `mobile-app/scripts/auth-ui.js` — Profile vault unlock/lock + Admin Audit Console UI.
   * `mobile-app/admin/admin-center.html` & `mobile-app/scripts/admin-center.js` — Jermaine's Split-Screen Admin Command Center (left: PDF/DOCX/TXT résumé + career stage + job posting; right: searchable 25-category Coach Brief + JSON export + Audit Log Inspector + **Test Alert Sound**).

5. **`scripts/` — Python Build & QA Automation**
   * `scripts/build_buttons.py` — Zero-dependency Python generator for `buttons.css` + `button-effects.js`.
   * `scripts/build_page_polish.py` — Zero-dependency Python generator for `theme-polish.css` + `page-motion.js`.
   * `scripts/build_android_icons.py` — Uses Pillow (`PIL`) during Android APK build to turn `assets/brand/logos/jb-logo.jpg` into crisp Android mipmap launcher icons & splash screens.
   * `scripts/configure_android_permissions.py` — Patches `AndroidManifest.xml` (`POST_NOTIFICATIONS`, `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`), copies `assets/Notification Sound/JBNotification.mp3` → `res/raw/jb_notification.mp3` (100% offline, zero external URLs), and writes `MainActivity.java` with `window.JBAndroidNative` for both User (`jb_career_alerts_v2`) and Admin (`jb_admin_alerts_v2`) channels.
   * `scripts/stamp_release_manifest.py` — Computes real APK SHA-256 and stamps `update-manifest.json`.
   * `scripts/verify_suite.py` — Automated QA verifier checking 100-point rubric sum, all Python syntax, and all 93 HTML/JS DOM ID bindings.

6. **`server/` — Optional Self-Hosted Encrypted Backend**
   * `server/main.py` (v1.1.0), `server/schema.sql`, `server/requirements.txt`, `server/README.md` — FastAPI + PostgreSQL 15+ with Argon2id auth, rotating refresh tokens, server-side RBAC, AES-256-GCM encrypted résumé/vault storage, and PostgreSQL advisory-locked hash-chained audit logs.

---

## 2. Critical Rules & Guardrails (Do Not Break)

1. **NEVER overwrite `web/index.html` with `mobile-app/app-shell.html`:** `web/index.html` is the Free Résumé Scorecard. In the APK build, `web/index.html` becomes `scorecard.html` and `mobile-app/app-shell.html` becomes `index.html`.
2. **NEVER link to external URLs for the notification sound:** `assets/Notification Sound/JBNotification.mp3` MUST stay bundled offline inside the APK (`res/raw/jb_notification.mp3`).
3. **Keep `scripts/build_buttons.py` and `scripts/build_page_polish.py` zero-dependency:** Do not add third-party imports like `PIL` to them—only `scripts/build_android_icons.py` uses Pillow.
4. **Always run `python3 scripts/verify_suite.py`** after any HTML, JS, Python, or rubric edit to guarantee zero broken DOM IDs or rubric math errors.
5. **Preserve Zero-PII privacy:** Never send résumé text, emails, or personal details to Google Analytics, MonsterInsights, or audit logs.
