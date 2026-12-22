#!/usr/bin/env python3
"""
@file    scripts/build_android_icons.py
@purpose Replaces Capacitor's default Android launcher icons and splash screens
         with JB Career Solutions' official logo (assets/brand/logos/jb-logo.jpg)
         across all Android mipmap & drawable densities.
@version 1.0.0
"""

from pathlib import Path
from PIL import Image, ImageDraw, ImageOps

BG_WHITE = (255, 255, 255, 255)
GOLD_TRIM = (199, 162, 74, 255)  # Exact live JB gold #C7A24A

MIPMAP_SIZES = {
    "mipmap-mdpi": (48, 108),
    "mipmap-hdpi": (72, 162),
    "mipmap-xhdpi": (96, 216),
    "mipmap-xxhdpi": (144, 324),
    "mipmap-xxxhdpi": (192, 432),
}

SPLASH_SIZES = {
    "drawable": (480, 800),
    "drawable-port-mdpi": (320, 480),
    "drawable-port-hdpi": (480, 800),
    "drawable-port-xhdpi": (720, 1280),
    "drawable-port-xxhdpi": (960, 1600),
    "drawable-port-xxxhdpi": (1280, 1920),
    "drawable-land-mdpi": (480, 320),
    "drawable-land-hdpi": (800, 480),
    "drawable-land-xhdpi": (1280, 720),
    "drawable-land-xxhdpi": (1600, 960),
    "drawable-land-xxxhdpi": (1920, 1280),
}


def crop_monogram(logo_img: Image.Image) -> Image.Image:
    """Tightly trims outer white margins so the JB monogram fills icons cleanly."""
    rgb = logo_img.convert("RGB")
    inv = ImageOps.invert(rgb)
    bbox = inv.getbbox()
    if not bbox:
        return logo_img.convert("RGBA")
    x0, y0, x1, y1 = bbox
    pad = max(8, int(max(x1 - x0, y1 - y0) * 0.08))
    x0 = max(0, x0 - pad)
    y0 = max(0, y0 - pad)
    x1 = min(rgb.width, x1 + pad)
    y1 = min(rgb.height, y1 + pad)
    return logo_img.convert("RGBA").crop((x0, y0, x1, y1))


def fit_on_canvas(img: Image.Image, width: int, height: int, fill_ratio: float = 0.72, bg=BG_WHITE) -> Image.Image:
    canvas = Image.new("RGBA", (width, height), bg)
    max_w = int(width * fill_ratio)
    max_h = int(height * fill_ratio)
    scaled = img.copy()
    scaled.thumbnail((max_w, max_h), Image.Resampling.LANCZOS)
    ox = (width - scaled.width) // 2
    oy = (height - scaled.height) // 2
    canvas.paste(scaled, (ox, oy), scaled)
    return canvas


def make_square_icon(monogram: Image.Image, size: int) -> Image.Image:
    icon = fit_on_canvas(monogram, size, size, fill_ratio=0.72, bg=BG_WHITE)
    draw = ImageDraw.Draw(icon)
    border = max(1, size // 36)
    draw.rectangle([0, 0, size - 1, size - 1], outline=GOLD_TRIM, width=border)
    return icon


def make_round_icon(monogram: Image.Image, size: int) -> Image.Image:
    base = fit_on_canvas(monogram, size, size, fill_ratio=0.68, bg=BG_WHITE)
    mask = Image.new("L", (size, size), 0)
    mdraw = ImageDraw.Draw(mask)
    mdraw.ellipse([0, 0, size - 1, size - 1], fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(base, (0, 0), mask)
    draw = ImageDraw.Draw(out)
    border = max(1, size // 32)
    draw.ellipse([border // 2, border // 2, size - 1 - border // 2, size - 1 - border // 2], outline=GOLD_TRIM, width=border)
    return out


def main() -> None:
    repo_root = Path(__file__).resolve().parent.parent
    logo_path = repo_root / "assets" / "brand" / "logos" / "jb-logo.jpg"
    res_dir = repo_root / "build-app" / "android" / "app" / "src" / "main" / "res"

    if not logo_path.exists():
        print(f"Logo not found at {logo_path}; skipping custom Android icon generation.")
        return
    if not res_dir.exists():
        print(f"Android res directory not found at {res_dir}; skipping.")
        return

    raw_logo = Image.open(logo_path)
    monogram = crop_monogram(raw_logo)

    # 1. Generate Launcher Icons (Legacy, Round & Adaptive Foreground)
    for folder, (legacy_px, fg_px) in MIPMAP_SIZES.items():
        out_dir = res_dir / folder
        out_dir.mkdir(parents=True, exist_ok=True)
        make_square_icon(monogram, legacy_px).save(out_dir / "ic_launcher.png", "PNG")
        make_round_icon(monogram, legacy_px).save(out_dir / "ic_launcher_round.png", "PNG")
        fit_on_canvas(monogram, fg_px, fg_px, fill_ratio=0.52, bg=(255, 255, 255, 0)).save(
            out_dir / "ic_launcher_foreground.png", "PNG"
        )

    # 2. Set Adaptive Icon Background Color to Crisp White (#FFFFFF)
    bg_xml = res_dir / "values" / "ic_launcher_background.xml"
    bg_xml.parent.mkdir(parents=True, exist_ok=True)
    bg_xml.write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<resources>\n'
        '    <color name="ic_launcher_background">#FFFFFF</color>\n'
        '</resources>\n',
        encoding="utf-8",
    )

    # 3. Generate Clean White + Gold-Framed Splash Screens
    for folder, (w, h) in SPLASH_SIZES.items():
        out_dir = res_dir / folder
        out_dir.mkdir(parents=True, exist_ok=True)
        splash = fit_on_canvas(raw_logo.convert("RGBA"), w, h, fill_ratio=0.55, bg=BG_WHITE)
        splash.convert("RGB").save(out_dir / "splash.png", "PNG")

    print("Generated custom JB Career Solutions Android icons and splash screens cleanly.")


if __name__ == "__main__":
    main()
