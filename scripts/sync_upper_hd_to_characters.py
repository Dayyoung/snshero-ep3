#!/usr/bin/env python3
"""
Regenerates public/hs-assets/characters/busts/ (upper-body 600x600 RGBA WebP)
from the high-definition upper-body portraits in public/hs-assets/upper-hd/.
Full-body cutouts in public/hs-assets/characters/cutouts/ are preserved and
managed separately via scripts/finalize_fullbody_cutouts.py.
"""

from __future__ import annotations

import re
from pathlib import Path
from PIL import Image

PROJECT_ROOT = Path("/Users/dayyoung/project/snshero")
UPPER_HD_DIR = PROJECT_ROOT / "public/hs-assets/upper-hd"
CUTOUTS_DIR = PROJECT_ROOT / "public/hs-assets/characters/cutouts"
BUSTS_DIR = PROJECT_ROOT / "public/hs-assets/characters/busts"

NUMBERED_RE = re.compile(r"^(\d{3})_(.+)\.webp$")


def trim_alpha(im: Image.Image) -> Image.Image:
    rgba = im.convert("RGBA")
    bbox = rgba.getbbox()
    if bbox:
        return rgba.crop(bbox)
    return rgba


def make_bust(trimmed: Image.Image, size: int = 600, max_dim: int = 580) -> Image.Image:
    w, h = trimmed.size
    scale = min(max_dim / w, max_dim / h)
    new_w = max(1, int(round(w * scale)))
    new_h = max(1, int(round(h * scale)))
    resized = trimmed.resize((new_w, new_h), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    x = (size - new_w) // 2
    y = size - new_h
    canvas.alpha_composite(resized, (x, y))
    return canvas


def main() -> None:
    BUSTS_DIR.mkdir(parents=True, exist_ok=True)

    synced = 0
    for src_path in sorted(UPPER_HD_DIR.glob("*.webp")):
        m = NUMBERED_RE.match(src_path.name)
        if not m:
            print(f"Skipping non-numbered asset: {src_path.name}")
            continue
        char_no = m.group(1)
        with Image.open(src_path) as src_im:
            trimmed = trim_alpha(src_im)
            bust_im = make_bust(trimmed, size=600, max_dim=580)
            bust_out = BUSTS_DIR / f"{char_no}_bust.webp"
            bust_im.save(bust_out, "WEBP", quality=90, method=6)
            print(f"[{char_no}] {src_path.name} -> busts/{bust_out.name} (600, 600)")
            synced += 1

    print(f"Synced {synced} upper-body busts from upper-hd/ into busts/.")


if __name__ == "__main__":
    main()
