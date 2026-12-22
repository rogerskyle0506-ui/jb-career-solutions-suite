#!/usr/bin/env python3
"""
@file    scripts/verify_suite.py
@purpose Full-suite automated QA verifier for JB Career Solutions Suite.
         Checks rubric totals, Python syntax across scripts/ and server/,
         and DOM element wiring across web/ and mobile-app/.
@version 1.0.0
"""

from __future__ import annotations

import json
import py_compile
import re
import sys
from pathlib import Path


def check_rubric(root: Path) -> None:
    rubric_path = root / "core" / "config" / "rubric.config.json"
    if not rubric_path.exists():
        print("WARN: rubric.config.json not found; skipping rubric check.")
        return
    data = json.loads(rubric_path.read_text(encoding="utf-8"))
    total = 0
    for cat in data["categories"]:
        sub = sum(c["maxPoints"] for c in cat["checks"])
        if sub != cat["maxPoints"]:
            raise AssertionError(f"Category {cat['id']} check sum {sub} != {cat['maxPoints']}")
        total += cat["maxPoints"]
    if total != 100:
        raise AssertionError(f"Total rubric points {total} != 100")
    print("PASS: Rubric JSON verified (100/100 points).")


def check_python_files(root: Path) -> None:
    py_files = list((root / "scripts").glob("*.py")) + list((root / "server").glob("*.py"))
    for py_file in py_files:
        py_compile.compile(str(py_file), doraise=True)
    print(f"PASS: Compiled {len(py_files)} Python files with zero syntax errors.")


def check_dom_wiring(root: Path) -> None:
    pairs = [
        (root / "web" / "scripts" / "app.js", root / "web" / "index.html"),
        (root / "mobile-app" / "scripts" / "auth-ui.js", root / "mobile-app" / "app-shell.html"),
        (root / "mobile-app" / "scripts" / "admin-center.js", root / "mobile-app" / "admin" / "admin-center.html"),
    ]
    for js_path, html_path in pairs:
        if not js_path.exists() or not html_path.exists():
            continue
        js_text = js_path.read_text(encoding="utf-8")
        html_text = html_path.read_text(encoding="utf-8")
        ids = set(re.findall(r'getElementById\(["\']([^"\']+)["\']\)', js_text))
        missing = sorted(i for i in ids if f'id="{i}"' not in html_text and f"id='{i}'" not in html_text)
        if missing:
            raise AssertionError(
                f"DOM ID mismatch: {js_path.relative_to(root)} references missing IDs in "
                f"{html_path.relative_to(root)}: {missing}"
            )
        print(f"PASS: Verified {len(ids)} DOM IDs between {js_path.name} and {html_path.name}.")


def main() -> None:
    root = Path(__file__).resolve().parent.parent
    check_rubric(root)
    check_python_files(root)
    check_dom_wiring(root)
    print("ALL JB CAREER SOLUTIONS SUITE CHECKS PASSED.")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"FAIL: {exc}", file=sys.stderr)
        sys.exit(1)
