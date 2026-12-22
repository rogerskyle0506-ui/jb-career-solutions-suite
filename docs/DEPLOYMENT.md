# Deployment & Self-Management Guide — JB Career Solutions Scorecard

> **File:** `docs/DEPLOYMENT.md`  
> **Audience:** Jermaine Brown (JB Career Solutions) & Rabbit Productions  
> **Version:** `1.0.0` (Phase 1 — Website Résumé Scorecard)

This guide explains how to install the Free Canadian Résumé Scorecard on **jbcareersolutions.com**, how to edit scoring rules and packages yourself without paying for any subscriptions, and how to verify anonymous analytics.

---

## 1. Installing on WordPress (`jbcareersolutions.com`)

Every time changes are pushed to `main`, GitHub Actions automatically builds a clean, ready-to-upload WordPress plugin zip.

1. Open the repository on GitHub and click the **Actions** tab.
2. Click the latest green **Build WordPress Plugin Zip** run.
3. Under **Artifacts**, download **`jb-resume-scorecard-wordpress-plugin`** (which contains `jb-resume-scorecard.zip`).
4. Log in to WordPress Admin on `jbcareersolutions.com`.
5. Go to **Plugins → Add New Plugin → Upload Plugin**, select `jb-resume-scorecard.zip`, and click **Install Now → Activate**.
6. Create or edit a WordPress page (recommended slug: `/free-resume-scorecard/`).
7. Add a **Shortcode** block and enter:

```text
[jb_resume_scorecard]
```

8. Publish the page. The plugin only loads its CSS and JavaScript on pages that contain `[jb_resume_scorecard]`, keeping the rest of your website fast.

---

## 2. Updating Scoring Rules, Dictionaries & Packages Yourself

You do not need a developer or any monthly software to tune how the scorecard grades résumés or recommends your services. Everything lives in four plain-text files:

| What You Want to Change | File to Edit | Notes |
|---|---|---|
| Package prices, discovery call URL, phone, or email | `core/config/brand.config.js` | Update once to refresh the page and branded PDF report together. |
| Point weights, score bands, career-stage word ranges, or deduction explanations | `core/config/rubric.config.json` | Keep all 5 categories summing to **100 points** (GitHub Actions checks this automatically on every save). |
| Canadian English spelling pairs, privacy flags, or recognized credentials | `core/dictionaries/canadian-english.json` | Add new designations (e.g., `CHRL`, `Red Seal`) or spelling pairs anytime. |
| Action verbs, duty-based openers, buzzwords, or qualitative impact phrases | `core/dictionaries/recruiting-lexicon.json` | Add industry-specific verbs or filler phrases you frequently see. |

After editing any file on GitHub and committing to `main`, download the fresh `jb-resume-scorecard.zip` from **Actions** and upload it to WordPress (WordPress will ask to replace the existing plugin with the updated version).

---

## 3. Verifying Anonymous Google Analytics / MonsterInsights Events

The scorecard automatically detects your existing Google Analytics (`gtag`), MonsterInsights (`__gaTracker`), or Google Tag Manager (`dataLayer`) setup and fires five strictly anonymous events:

* `scorecard_assessment_completed` — includes only `career_stage`, `score_band`, `has_job_posting`, and `file_type`.
* `scorecard_report_downloaded` — includes only `career_stage`, `score_band`, and `has_job_posting`.
* `scorecard_discovery_call_clicked` — includes only `cta_location`, `career_stage`, and `score_band`.
* `scorecard_service_clicked` — includes only `recommended_service_id`, `career_stage`, and `score_band`.
* `scorecard_unreadable_file` — includes only `file_type` and `career_stage`.

**Privacy Guarantee:** Résumé text, file names, email addresses, phone numbers, and candidate names are **never** sent to Google Analytics or any external server.

---

## 4. Privacy & Maintenance Checklist

* **Zero Server Storage:** PDF and Word (`.docx`) parsing runs 100% inside the visitor's browser memory.
* **Zero Paid APIs:** No OpenAI/AI keys, no token limits, and no recurring fees.
* **Graceful Scanned-PDF Handling:** If someone uploads an image-only scanned PDF, the scorecard clearly explains why ATS systems struggle with it and opens the plain-text paste box so they can still get immediate value.
