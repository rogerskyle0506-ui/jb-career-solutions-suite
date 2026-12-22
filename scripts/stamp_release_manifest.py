#!/usr/bin/env python3
"""
@file    scripts/stamp_release_manifest.py
@purpose Computes the real SHA-256 checksum of the compiled Android APK and
         writes a ready-to-upload update-manifest.json beside the APK.
@version 1.0.0
"""

from __future__ import annotations

import hashlib
import json
import sys
from datetime import datetime, timezone
from pathlib import Path


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    repo_root = Path(__file__).resolve().parent.parent
    apk_path = Path(sys.argv[1]) if len(sys.argv) > 1 else repo_root / "build-app" / "release" / "JB-Career-Solutions.apk"
    out_manifest = Path(sys.argv[2]) if len(sys.argv) > 2 else apk_path.parent / "update-manifest.json"
    template_path = repo_root / "mobile-app" / "updater" / "update-manifest.json"

    if not apk_path.exists():
        raise FileNotFoundError(f"APK not found at {apk_path}")

    if template_path.exists():
        manifest = json.loads(template_path.read_text(encoding="utf-8"))
    else:
        manifest = {
            "appId": "com.jbcareersolutions.app",
            "appName": "JB Career Solutions",
            "latestVersion": "1.0.0",
            "minSupportedVersion": "1.0.0",
            "apkUrl": "https://jbcareersolutions.com/app/JB-Career-Solutions.apk",
            "changelog": "Offline-ready JB Career Solutions Android app.",
        }

    digest = sha256_file(apk_path)
    manifest["sha256"] = digest
    manifest["sizeBytes"] = apk_path.stat().st_size
    manifest["releasedAt"] = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    out_manifest.parent.mkdir(parents=True, exist_ok=True)
    out_manifest.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Stamped {out_manifest} with SHA-256: {digest}")


if __name__ == "__main__":
    main()
