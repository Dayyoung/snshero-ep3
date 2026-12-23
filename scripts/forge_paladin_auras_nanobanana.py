#!/usr/bin/env python3
"""
Post-process a Google Flow (Nano Banana 3, 2K) 3x3 Paladin Aura VFX sheet
into 9 zero-halo 320x320 RGBA WebP sprites under public/dia-assets/skill-vfx/.

Usage:
  python3 scripts/forge_paladin_auras_nanobanana.py --sheet <path> [--contact-sheet <path>]
"""

from __future__ import annotations

import argparse
from pathlib import Path
import sys
from PIL import Image

SCRIPT_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(SCRIPT_DIR))
from forge_dia_skill_vfx_nanobanana import (  # noqa: E402
    OUT_DIR,
    black_bg_unpremultiply_to_rgba,
    slice_grid,
)

AURA_NAMES = [
    "aura_pal_fanaticism",
    "aura_pal_conviction",
    "aura_pal_might",
    "aura_pal_holy_freeze",
    "aura_pal_holy_shock",
    "aura_pal_holy_fire",
    "aura_pal_sanctuary",
    "aura_pal_prayer",
    "aura_pal_concentration",
]


def build_contact_sheet(dest: Path) -> None:
    cell_sz = 160
    cols, rows = 3, 3
    sheet = Image.new("RGBA", (cols * cell_sz, rows * cell_sz), (18, 18, 22, 255))
    for i, name in enumerate(AURA_NAMES):
        p = OUT_DIR / f"{name}.webp"
        if not p.exists():
            continue
        tile = Image.open(p).convert("RGBA").resize((cell_sz, cell_sz), Image.Resampling.LANCZOS)
        r, c = divmod(i, cols)
        sheet.paste(tile, (c * cell_sz, r * cell_sz), tile)
    dest.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(dest)
    print(f"Saved contact sheet -> {dest}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--sheet", type=Path, required=True)
    parser.add_argument("--contact-sheet", type=Path, default=None)
    args = parser.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    img = Image.open(args.sheet)
    cells = slice_grid(img, cols=3, rows=3, inset_pct=0.024)
    for name, cell in zip(AURA_NAMES, cells):
        rgba = black_bg_unpremultiply_to_rgba(cell, out_size=320)
        dest = OUT_DIR / f"{name}.webp"
        rgba.save(dest, format="WEBP", quality=90, method=6)
        print(f"Saved {dest} ({rgba.size})")

    if args.contact_sheet:
        build_contact_sheet(args.contact_sheet)


if __name__ == "__main__":
    main()
