# JB Career Solutions Suite

> **Strategy Before Documents.** — Modular, privacy-first web scorecard, WordPress plugin, and future mobile app suite for [JB Career Solutions](https://jbcareersolutions.com).

**Maintained by:** Rabbit Productions  
**Client Brand:** JB Career Solutions (Canada)  
**Current Release:** `1.0.0` (Phase 1 — Website Free Canadian Résumé Scorecard Complete)

---

## What Is Live in Phase 1

1. **Free Canadian Résumé Scorecard (`web/` + `core/`):**
   * **100% Browser-Private:** Reads PDF and Word (`.docx`) files directly in browser memory—no server storage, no email wall, and zero paid AI APIs.
   * **6 Career-Stage Contexts:** Recent Graduate, Experienced Professional, Career Changer, Manager, Executive, and Newcomer to Canada.
   * **Transparent 100-Point Recruiter Rubric:** ATS Compatibility (20), Professional Presentation (15), Canadian English & Writing Quality (15), Achievements & Impact (25), and Career Positioning (25).
   * **Fairness Guardrails:** Never automatically penalizes employment gaps, international experience/credentials, or non-quantifiable achievements when clear scope is shown.
   * **Separate Job-Posting Alignment:** Compares a pasted job posting into *Reflected*, *Partially Reflected*, and *Not Yet Mentioned* without altering the 100-point résumé quality score or assuming missing skills.
   * **Branded Black, Gold & Cream PDF Export:** Generated directly in the browser with Top 3 Priority Improvements and non-invented before/after rewrite patterns.
   * **Value-First Service Routing & Zero-PII Analytics:** Full feedback appears before JB Career Solutions package/coaching recommendations, with anonymous GA4/MonsterInsights event tracking.
2. **WordPress Plugin (`wordpress/jb-resume-scorecard/`):**
   * Drop-in `[jb_resume_scorecard]` shortcode built automatically into `jb-resume-scorecard.zip` via GitHub Actions.

---

## Repository Structure

```text
jb-career-solutions-suite/
├── .github/
│   └── workflows/
│       ├── deploy-web-preview.yml   # Validates 100-pt rubric & deploys GitHub Pages preview
│       └── build-wp-plugin.yml      # Packages ready-to-upload jb-resume-scorecard.zip
├── core/
│   ├── config/
│   │   ├── brand.config.js          # Brand, packages, contact, SEO & zero-PII analytics config
│   │   └── rubric.config.json       # Editable 100-pt rubric, career stages & fairness guardrails
│   ├── dictionaries/
│   │   ├── canadian-english.json    # Canadian spelling, privacy flags & credential recognition
│   │   └── recruiting-lexicon.json  # Action verbs, duty openers, filler & qualitative impact
│   ├── parsers/
│   │   └── document-parser.js       # Browser-side PDF & DOCX parser with scanned-PDF fallback
│   └── engine/
│       ├── score-resume.js          # Deterministic 100-pt scoring engine
│       └── alignment/
│           └── job-alignment.js     # Separate job-posting alignment matcher
├── web/
│   ├── index.html                   # SEO-ready, WCAG AA accessible Scorecard interface
│   ├── styles/                      # Scoped tokens, layout, components & responsive CSS
│   └── scripts/                     # app.js controller & pdf-report.js branded PDF exporter
├── wordpress/
│   └── jb-resume-scorecard/
│       └── jb-resume-scorecard.php  # Lightweight [jb_resume_scorecard] WordPress plugin
├── docs/
│   └── DEPLOYMENT.md                # Installation, self-editing & analytics verification guide
└── README.md
```

---

## Phase 2 Roadmap (Parked Until Website Testing Is Complete)

* Standalone **JB Career Solutions** Android app (`com.jbcareersolutions.app`) with native in-app tabs, self-hosted APK updater (with static GitHub fallback), and optional encrypted client vault & audit logging.
