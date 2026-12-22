# Jermaine's Owner Guide — JB Career Solutions Suite

Welcome, Jermaine! This guide explains everything inside your **JB Career Solutions** package in plain English—no coding background required.

> **Using Tristan AI?** Hand [`docs/TRISTAN-AI-ONESHOT-GUIDE.md`](TRISTAN-AI-ONESHOT-GUIDE.md) (along with this ZIP) directly to Tristan AI. It is written so Tristan AI understands the entire project in one shot and can handle updates or installs for you.

---

## 1. What You Have in This Package

1. **Free Canadian Résumé Scorecard (Website + WordPress Plugin):**
   * Visitors upload a PDF or Word (`.docx`) résumé (or paste text) and get an instant, fair **100-point Canadian recruiting score** across 6 career stages—100% private in their browser with zero AI fees and zero database storage.
   * Includes a **Try a sample résumé** button, an optional **Job-Posting Alignment** check, a **Download Branded PDF Report** button, and an optional **Send My Résumé & Report to Jermaine** form that emails you their résumé + a private **25-Category Coach Intelligence Brief** at `jermaine@jbcareersolutions.com`.
2. **Standalone Offline-Ready Android App (`JB-Career-Solutions.apk`):**
   * Gives your clients your Free Résumé Scorecard, Services, FAQs, Career Corner blog, and 1-tap Discovery Call booking right on their phone—even with **no internet connection**.
   * Includes your **JB** logo as the app icon and splash screen, plus your custom **`JBNotification.mp3`** alert sound built right into the app for both users and admin.
3. **Split-Screen Admin Command Center (Built Inside the App):**
   * Lets you view a client's résumé on the left side and their full **25-Category Coach Intelligence Brief** + **Security Audit Log** on the right side during discovery calls.
4. **Optional Private Encrypted Server (`server/`):**
   * Completely optional for later if you ever decide to store client accounts or encrypted résumés on your own private cloud server. Right now, everything works cleanly with zero monthly server fees.

---

## 2. How to Install Everything on Your Website & Server

### Part A — Installing/Updating the WordPress Plugin on `jbcareersolutions.com`
1. Get the compiled **`jb-resume-scorecard.zip`** file (built by GitHub Actions under **Actions → Build WordPress Plugin Zip**, or ask Tristan AI to package `wordpress/jb-resume-scorecard/` + `web/` + `core/` + `assets/`).
2. Log in to **WordPress Admin** on `jbcareersolutions.com`.
3. Go to **Plugins → Add New Plugin → Upload Plugin**.
4. Choose `jb-resume-scorecard.zip` and click **Install Now** (or **Replace current with uploaded** if updating).
5. Activate the plugin and place the shortcode `[jb_resume_scorecard]` on your Free Résumé Scorecard page.
6. Clear your WordPress page cache so visitors immediately see the sharp animated gold buttons and updated layout.

*(Tip: If you ever move the Android app download link, you can override it directly in WordPress using `[jb_resume_scorecard apk_url="https://your-new-link.apk"]` without touching any code.)*

### Part B — Hosting the Android App (`JB-Career-Solutions.apk`)
1. From your hosting File Manager (or WordPress media/server folder), create a folder at:
   `https://jbcareersolutions.com/app/`
2. Upload these two files into that `/app/` folder:
   * **`JB-Career-Solutions.apk`**
   * **`update-manifest.json`** (auto-stamped with the APK's security checksum)
3. Share [`docs/CLIENT-APK-INSTALL-GUIDE.md`](CLIENT-APK-INSTALL-GUIDE.md) with clients who download the app so they know how to tap through Android's third-party install prompt.
4. **Future App Updates:** Whenever a newer APK is uploaded to `/app/` along with a bumped `update-manifest.json`, phones that already have the app installed will automatically show an update banner inside the app.

### Part C — Optional Private Backend Server (`server/`)
You do **not** need this today. If you ever rent a private VPS (like DigitalOcean, Linode, or Railway) for cloud-synced encrypted accounts and centralized audit logs, give **`server/README.md`** to Tristan AI or your server host to deploy it.

---

## 3. How to Access Your Admin Panel & Split-Screen Command Center

Your private **Admin Console** and **Split-Screen Command Center** are built straight into the Android app (and also work in a desktop browser):

1. Open the **JB Career Solutions** app and tap the **Profile** tab in the bottom bar.
2. Scroll down to **Create or Update Encrypted Profile**.
3. Fill in:
   * **Username or Email ID:** e.g., `jermaine@jbcareersolutions.com`
   * **Display Name:** `Jermaine Brown`
   * **Role:** Select **`Admin (Jermaine Preview)`**
   * **Vault Passphrase:** Create a strong passphrase (at least 8 characters) and confirm it.
4. Tap **Save Encrypted Profile**. *(Next time you open the app, just enter your passphrase in **Unlock Your Encrypted Profile**.)*
5. Once unlocked, your private **Security Audit Log & Command Center** card appears automatically inside the **Profile** tab:
   * Tap **`Open Split-Screen Command Center`** to launch your side-by-side recruiter workspace.
   * **Left Pane:** Upload a client's PDF, DOCX, or TXT résumé (or paste it), choose their career stage, optionally paste a target job posting, and tap **`Generate 25-Point Brief`**.
   * **Right Pane:** Search any of the 25 recruiter categories, tap **`Export Brief JSON`** to save a copy, switch to **Audit Log Inspector** to verify the tamper-evident security chain, or tap **`Test Alert Sound`** to test your bundled `JBNotification.mp3` alert.
   * Tap **`← Back to App`** at the top when you're done, and tap **`Lock & Wipe Session Memory`** in the Profile tab whenever you want to lock your vault.

---

## 4. Where to Find Every Feature (Quick Map)

If you (or Tristan AI) ever want to tweak colors, wording, scoring rules, buttons, or sounds, here is exactly where each piece lives:

| What You Want to Change | Exact File Path in Repo |
|---|---|
| **Website Colors & Fonts** | `web/styles/tokens.css` |
| **Page Layout & Spacing** | `web/styles/layout.css` and `web/styles/components.css` |
| **Sharp Animated Gold Buttons (Python Generator)** | `scripts/build_buttons.py` *(generates `web/styles/buttons.css` & `web/scripts/button-effects.js`)* |
| **Gold Sidebar Split, Hover Lifts & Animations (Python Generator)** | `scripts/build_page_polish.py` *(generates `web/styles/theme-polish.css` & `web/scripts/page-motion.js`)* |
| **Main Scorecard Page HTML & Wording** | `web/index.html` |
| **Scorecard Logic & Sample Résumé** | `web/scripts/app.js` |
| **Branded PDF Report Design** | `web/scripts/pdf-report.js` |
| **100-Point Scoring Rules & Weights** | `core/config/rubric.config.json` |
| **Business Name, Phone, Email & Service Packages** | `core/config/brand.config.js` |
| **Canadian English Spelling & Recruiting Dictionary** | `core/dictionaries/canadian-english.json` and `core/dictionaries/recruiting-lexicon.json` |
| **WordPress Plugin & Email Handoff Settings** | `wordpress/jb-resume-scorecard/jb-resume-scorecard.php` |
| **Android App Shell (6 Tabs, Permissions & Offline Cache)** | `mobile-app/app-shell.html` |
| **Split-Screen Admin Command Center** | `mobile-app/admin/admin-center.html` and `mobile-app/scripts/admin-center.js` |
| **WordPress Live Content Sync (Pages, FAQs & Blog)** | `mobile-app/sync/wp-content-sync.js` |
| **Android App Self-Updater Settings** | `mobile-app/updater/apk-updater.js` and `mobile-app/updater/update-manifest.json` |
| **JB Logo (Website, PDF, App Icon & Splash Screen)** | `assets/brand/logos/jb-logo.jpg` *(Android icons generated by `scripts/build_android_icons.py`)* |
| **Custom Offline Notification Sound (User + Admin)** | `assets/Notification Sound/JBNotification.mp3` *(wired by `scripts/configure_android_permissions.py`)* |
