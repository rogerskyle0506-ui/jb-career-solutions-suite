# JB Career Solutions Suite

> **Strategy Before Documents.** — Privacy-first web résumé scorecard, WordPress plugin, standalone offline-ready Android app, encrypted vault backend, and split-screen recruiter command center for [JB Career Solutions](https://jbcareersolutions.com).

**Maintained by:** Rabbit Productions  
**Client Brand:** JB Career Solutions (Canada)  
**Release:** `1.3.0` (Phases 1–4 Complete)

---

## Suite Modules

1. **Phase 1 — Website Free Canadian Résumé Scorecard & WordPress Plugin (`web/`, `core/`, `wordpress/`):**
   * 100% browser-private PDF/DOCX parsing and deterministic 100-point Canadian recruiting rubric across 6 career stages (zero paid AI APIs).
   * Separate Job-Posting Alignment matcher, branded black/gold/cream PDF report export, opt-in 25-category Coach Intelligence Brief email handoff, and `[jb_resume_scorecard]` WordPress plugin zip.
2. **Phase 2 — Standalone Offline-Ready Android App (`mobile-app/`):**
   * Native 6-tab navigation (`Home`, `Score`, `Pages`, `Blog`, `Book`, `Profile`), in-app indexed WordPress sections & FAQs, pagination, unified Back-history + Android hardware Back support, offline local caching with auto-refresh, and self-hosted APK updater (`update-manifest.json` + GitHub Pages static fallback).
   * Compiles in GitHub Actions against modern Android **SDK 34** with legacy **minSdk 22** (Android 5.1+) support and emits a verified SHA-256 checksum.
3. **Phase 3 — Encrypted Vault, Audit Logging & Self-Hosted Backend (`mobile-app/security/`, `server/`):**
   * Client-side **AES-256-GCM** profile vault (`PBKDF2-SHA256`), tamper-evident SHA-256 hash-chained audit logging, and a self-hosted Python **FastAPI + PostgreSQL** backend (`server/`) with Argon2id auth, rotating refresh tokens, server-side RBAC, and append-only audit logs.
4. **Phase 4 — Split-Screen Coach Command Center (`mobile-app/admin/`):**
   * Side-by-side PDF/DOCX/TXT résumé reference pane, filterable 25-category Coach Intelligence Brief (with JSON export), and searchable audit log integrity inspector linked directly from the Admin Console.

---

## Automated GitHub Actions Workflows

| Workflow | Purpose |
|---|---|
| `Validate & Deploy Web Preview` | Checks 100-point rubric math and deploys the live preview + static `update-manifest.json` to GitHub Pages. |
| `Verify Scorecard Engine` | Runs deterministic Canadian scoring & fairness unit tests (`tests/rubric/verify-engine.mjs`). |
| `Build WordPress Plugin Zip` | Packages `jb-resume-scorecard.zip` ready to upload into `jbcareersolutions.com`. |
| `Build JB Career Solutions Android APK` | Compiles `app-debug.apk` and generates its `SHA-256` checksum artifact. |
