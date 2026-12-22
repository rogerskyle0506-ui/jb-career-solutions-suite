# Release & Handoff Checklist — JB Career Solutions Suite

> **File:** `docs/RELEASE-CHECKLIST.md`  
> **Suite Version:** `1.4.0` (Website Scorecard + WordPress Plugin + Android App + Encrypted Backend)

Use this 4-step checklist to publish everything live on **jbcareersolutions.com** and share the Android app.

---

## Step 1: Verify All 4 Green Workflows in GitHub Actions

Open the **Actions** tab in your GitHub repository and confirm all four workflows show green checkmarks:

1. **Validate & Deploy Web Preview** — updates your live GitHub Pages preview.
2. **Verify Scorecard Engine** — confirms the 100-point rubric, Canadian English checks, and job-posting alignment pass every test.
3. **Build WordPress Plugin Zip** — produces `jb-resume-scorecard.zip` (v1.2.0).
4. **Build JB Career Solutions Android APK** — produces `JB-Career-Solutions.apk` (with Jermaine's custom JB app icon & splash screen) and `JB-Career-Solutions.apk.sha256`.

---

## Step 2: Update the WordPress Plugin on `jbcareersolutions.com`

1. Download **`jb-resume-scorecard-wordpress-plugin`** from **Actions → Build WordPress Plugin Zip** and unzip it to get `jb-resume-scorecard.zip`.
2. In WordPress Admin on `jbcareersolutions.com`, go to **Plugins → Add New Plugin → Upload Plugin**.
3. Upload `jb-resume-scorecard.zip` and click **Replace current with uploaded**.
4. Clear any WordPress page cache so visitors immediately see the sharp animated gold buttons, **Try a sample résumé**, and the opt-in **Send My Résumé & Report to Jermaine** handoff.

---

## Step 3: Host the Android APK & Update Manifest

1. Download **`JB-Career-Solutions-Android-APK`** from **Actions → Build JB Career Solutions Android APK**.
2. Copy the **SHA-256** line from `JB-Career-Solutions.apk.sha256` into `mobile-app/updater/update-manifest.json` (replacing `REPLACE_WITH_SHA256_AFTER_RELEASE_BUILD`).
3. Upload both **`JB-Career-Solutions.apk`** and **`update-manifest.json`** into `https://jbcareersolutions.com/app/` via WordPress/hosting file manager.
4. Test the live download button on the Scorecard page (**Take JB Career Solutions With You → Download the JB Career Solutions App (APK)**) on an Android phone and confirm:
   * Home screen icon shows Jermaine’s **JB** monogram (not the default Capacitor logo).
   * All 6 tabs (`Home`, `Score`, `Pages`, `Blog`, `Book`, `Profile`) load cleanly.
   * Turning on Airplane Mode still lets you open cached FAQs, pages, and the Free Résumé Scorecard.

---

## Step 4: Optional Next-Level Upgrades (Whenever Ready)

* **Encrypted Server Sync (`server/`):** Follow `server/README.md` if Jermaine chooses to host the FastAPI + PostgreSQL vault on a VPS for server-side encrypted résumés and centralized audit logs.
* **Future App Updates:** Whenever you bump `latestVersion` inside `mobile-app/updater/update-manifest.json` and upload a new `JB-Career-Solutions.apk` to `jbcareersolutions.com/app/`, installed phones automatically display the in-app update banner on their next sync.
