/**
 * @file    mobile-app/updater/apk-updater.js
 * @purpose Self-hosted APK update checker for JB Career Solutions.
 *          Checks Jermaine's server first, falls back to static GitHub Pages
 *          manifest in dev mode (zero GitHub REST API calls), and respects
 *          ETag + 12-hour cooldown to treat API calls like gold.
 * @version 1.1.0 (Per-URL ETag & Cooldown Banner Fix)
 */

const CURRENT_APP_VERSION = "1.0.0";
const PRIMARY_MANIFEST_URL = "https://jbcareersolutions.com/app/update-manifest.json";
const DEV_FALLBACK_MANIFEST_URL =
  "https://rogerskyle0506-ui.github.io/jb-career-solutions-suite/app/update-manifest.json";

const META_STORAGE_KEY = "jb_app_updater_meta_v1";
const COOLDOWN_MS = 12 * 60 * 60 * 1000; // 12 hours

function compareSemver(a, b) {
  const pa = String(a || "0.0.0").split(".").map((n) => parseInt(n, 10) || 0);
  const pb = String(b || "0.0.0").split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i += 1) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}

function readMeta() {
  try {
    return JSON.parse(localStorage.getItem(META_STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function writeMeta(meta) {
  try {
    localStorage.setItem(META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage errors
  }
}

async function fetchManifestWithETag(url, savedEtag) {
  const headers = {};
  if (savedEtag) {
    headers["If-None-Match"] = savedEtag;
  }
  const res = await fetch(url, { headers, cache: "no-cache" });
  if (res.status === 304) {
    return { notModified: true, etag: savedEtag };
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const manifest = await res.json();
  return {
    notModified: false,
    etag: res.headers.get("ETag") || savedEtag || "",
    manifest,
  };
}

export async function checkForAppUpdate({ force = false } = {}) {
  if (!navigator.onLine) {
    return { status: "offline", currentVersion: CURRENT_APP_VERSION };
  }

  const meta = readMeta();
  if (!force && meta.lastCheckedAt && Date.now() - meta.lastCheckedAt < COOLDOWN_MS) {
    const cached = meta.lastManifest || null;
    if (cached && compareSemver(cached.latestVersion, CURRENT_APP_VERSION) > 0) {
      return {
        status: "update_available",
        currentVersion: CURRENT_APP_VERSION,
        latestVersion: cached.latestVersion,
        apkUrl: cached.apkUrl || "",
        sha256: cached.sha256 || "",
        changelog: cached.changelog || "",
        source: meta.sourceUrl === PRIMARY_MANIFEST_URL ? "self_hosted" : "github_fallback",
      };
    }
    return {
      status: "cooldown",
      currentVersion: CURRENT_APP_VERSION,
      cachedManifest: cached,
    };
  }

  const urls = [PRIMARY_MANIFEST_URL, DEV_FALLBACK_MANIFEST_URL];
  for (const url of urls) {
    try {
      const etagForUrl = meta.sourceUrl === url ? meta.etag : "";
      const result = await fetchManifestWithETag(url, etagForUrl);
      const now = Date.now();

      if (result.notModified) {
        writeMeta({ ...meta, lastCheckedAt: now });
        return { status: "up_to_date", currentVersion: CURRENT_APP_VERSION };
      }

      const manifest = result.manifest;
      writeMeta({
        lastCheckedAt: now,
        etag: result.etag,
        lastManifest: manifest,
        sourceUrl: url,
      });

      const hasUpdate = compareSemver(manifest.latestVersion, CURRENT_APP_VERSION) > 0;
      return {
        status: hasUpdate ? "update_available" : "up_to_date",
        currentVersion: CURRENT_APP_VERSION,
        latestVersion: manifest.latestVersion,
        apkUrl: manifest.apkUrl || "",
        sha256: manifest.sha256 || "",
        changelog: manifest.changelog || "",
        source: url === PRIMARY_MANIFEST_URL ? "self_hosted" : "github_fallback",
      };
    } catch {
      // Try next fallback silently
    }
  }

  return { status: "unreachable", currentVersion: CURRENT_APP_VERSION };
}

export default { CURRENT_APP_VERSION, checkForAppUpdate };
