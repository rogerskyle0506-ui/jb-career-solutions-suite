# Release & Handoff Checklist — JB Career Solutions Suite

> **File:** `docs/RELEASE-CHECKLIST.md`  
> **Suite Version:** `v1.9.0` (Website Scorecard + WordPress Plugin v1.4.0 + Offline Android App + Encrypted Backend)

---

## Step 1: Confirm All 5 Green Workflows in GitHub Actions

Open the **Actions** tab and verify all five workflows pass with green checkmarks:

1. **Validate & Deploy Web Preview** — runs Python button & polish engines, verifies `web/index.html` is the real Scorecard, and deploys GitHub Pages.
2. **Verify Scorecard Engine** — runs Canadian scoring & fairness unit tests (`tests/rubric/verify-engine.mjs`).
3. **Verify Full Suite QA** — runs `python3 scripts/verify_suite.py` (100-point rubric math, all Python files, and all 93 HTML/JS DOM ID bindings).
4. **Build WordPress Plugin Zip** — packages **`jb-resume-scorecard.zip`** (`v1.4.0`).
5. **Build JB Career Solutions Android APK** — bundles `JBNotification.mp3` offline (`res/raw/jb_notification.mp3`), applies custom JB icons/splash, configures Storage & Notification permissions, compiles **`JB-Career-Solutions.apk`**, and auto-stamps **`update-manifest.json`**.

---

## Step 2: Update the WordPress Plugin on `jbcareersolutions.com`

1. Download **`jb-resume-scorecard-wordpress-plugin`** from **Actions → Build WordPress Plugin Zip** and unzip it to get `jb-resume-scorecard.zip`.
2. In WordPress Admin, go to **Plugins → Add New Plugin → Upload Plugin → Replace current with uploaded**.
3. Clear any WordPress page cache and verify `[jb_resume_scorecard]` displays the light-luxury theme, champagne-gold sidebar split, sharp gold-flash buttons, and **Try a sample résumé**.

---

## Step 3: Host the Android APK & Auto-Stamped Manifest

1. Download **`JB-Career-Solutions-Android-APK`** from **Actions → Build JB Career Solutions Android APK**.
2. Upload both **`JB-Career-Solutions.apk`** and the already-stamped **`update-manifest.json`** into `https://jbcareersolutions.com/app/`.
3. Share [`docs/CLIENT-APK-INSTALL-GUIDE.md`](CLIENT-APK-INSTALL-GUIDE.md) with clients who download the app.

---

## Step 4: Quick Final Verification on Android

* App icon on home screen shows Jermaine's **JB** logo.
* First launch prompts for **Storage & Notification** permissions.
* **Score** tab opens the real Free Résumé Scorecard cleanly (no nested loop) and **Try a sample résumé** animates the score ring.
* **Airplane Mode** test: cached Services, FAQs, Blog, and **Profile → Send Test Notification** (playing bundled `JBNotification.mp3`) all work completely offline.
* **Admin Command Center:** Unlocking with `Admin (Jermaine Preview)` opens the Split-Screen Command Center and **Test Alert Sound** plays `JBNotification.mp3`.
