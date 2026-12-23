#!/usr/bin/env python3
"""
Post-process 2 Google Flow (Nano Banana 3, 2K) 4x3 Diablo II class skill VFX
sheets into 24 zero-halo RGBA WebP sprites under public/dia-assets/skill-vfx/.

Usage:
  python3 scripts/forge_dia_skill_vfx_nanobanana.py --sheet-a <path> --sheet-b <path>
"""

from __future__ import annotations

import argparse
from pathlib import Path
from typing import List

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "public" / "dia-assets" / "skill-vfx"

SHEET_A_NAMES = [
    "vfx_bar_shout",
    "vfx_bar_battle_orders",
    "vfx_bar_battle_command",
    "vfx_bar_warcry",
    "vfx_bar_howl_cry",
    "vfx_pal_heal_aura",
    "vfx_pal_holy_fire",
    "vfx_pal_holy_freeze",
    "vfx_pal_holy_shock",
    "vfx_pal_sanctuary",
    "vfx_nec_curse_sigil",
    "vfx_nec_corpse_blast",
]

SHEET_B_NAMES = [
    "vfx_sor_frost_nova",
    "vfx_sor_lightning_nova",
    "vfx_sor_meteor_flame",
    "vfx_dru_shockwave",
    "vfx_dru_hurricane",
    "vfx_dru_armageddon",
    "vfx_asn_shadow_veil",
    "vfx_asn_mind_blast",
    "vfx_asn_phoenix_burst",
    "vfx_ama_lightning_fury",
    "vfx_ama_frost_fire",
    "vfx_war_eldritch_sigil",
]


def slice_grid(img: Image.Image, cols: int = 4, rows: int = 3, inset_pct: float = 0.024) -> List[Image.Image]:
    w, h = img.size
    cw, ch = w / cols, h / rows
    ix, iy = int(cw * inset_pct), int(ch * inset_pct)
    cells: List[Image.Image] = []
    for r in range(rows):
        for c in range(cols):
            x0 = int(round(c * cw)) + ix
            y0 = int(round(r * ch)) + iy
            x1 = int(round((c + 1) * cw)) - ix
            y1 = int(round((r + 1) * ch)) - iy
            cells.append(img.crop((x0, y0, x1, y1)))
    return cells


def black_bg_unpremultiply_to_rgba(cell: Image.Image, out_size: int = 256) -> Image.Image:
    """
    Eliminate #000000 background halos cleanly using RGB unpremultiplication.
    """
    rgb = cell.convert("RGB")
    arr = np.array(rgb, dtype=np.float32)
    h, w, _ = arr.shape
    lum = np.max(arr, axis=2)

    alpha = np.clip((lum - 12.0) / 86.0, 0.0, 1.0)
    alpha = np.where(lum > 98.0, 1.0, np.power(alpha, 0.78))
    alpha = np.where(alpha < 0.05, 0.0, alpha)

    out = np.zeros((h, w, 4), dtype=np.uint8)
    nz = alpha > 0.0
    for c in range(3):
        ch = np.zeros_like(lum)
        ch[nz] = np.clip(arr[..., c][nz] / np.maximum(alpha[nz], 0.18), 0.0, 255.0)
        out[..., c] = ch.astype(np.uint8)
    out[..., 3] = (alpha * 255.0).astype(np.uint8)

    res = Image.fromarray(out, mode="RGBA")
    bbox = res.getbbox()
    if bbox:
        cropped = res.crop(bbox)
        cw, ch_px = cropped.size
        scale = min((out_size - 16) / max(1, cw), (out_size - 16) / max(1, ch_px))
        nw, nh = max(1, int(round(cw * scale))), max(1, int(round(ch_px * scale)))
        resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (out_size, out_size), (0, 0, 0, 0))
        canvas.paste(resized, ((out_size - nw) // 2, (out_size - nh) // 2))
        return canvas
    return res.resize((out_size, out_size), Image.Resampling.LANCZOS)


def process_sheet(sheet_path: Path, names: List[str], out_size: int = 256) -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    img = Image.open(sheet_path)
    cells = slice_grid(img, cols=4, rows=3, inset_pct=0.024)
    for name, cell in zip(names, cells):
        rgba = black_bg_unpremultiply_to_rgba(cell, out_size=out_size)
        dest = OUT_DIR / f"{name}.webp"
        rgba.save(dest, format="WEBP", quality=88, method=6)
        print(f"Saved {dest} ({rgba.size})")


def build_contact_sheet(dest: Path) -> None:
    names = SHEET_A_NAMES + SHEET_B_NAMES
    cell_sz = 128
    cols, rows = 6, 4
    sheet = Image.new("RGBA", (cols * cell_sz, rows * cell_sz), (18, 18, 22, 255))
    for i, name in enumerate(names):
        p = OUT_DIR / f"{name}.webp"
        if not p.exists():
            continue
        tile = Image.open(p).convert("RGBA").resize((cell_sz, cell_sz), Image.Resampling.LANCZOS)
        r, c = divmod(i, cols)
        sheet.paste(tile, (c * cell_sz, r * cell_sz), tile)
    sheet.save(dest)
    print(f"Saved contact sheet -> {dest}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--sheet-a", type=Path, required=True)
    parser.add_argument("--sheet-b", type=Path, required=True)
    parser.add_argument("--contact-sheet", type=Path, default=None)
    args = parser.parse_args()

    process_sheet(args.sheet_a, SHEET_A_NAMES)
    process_sheet(args.sheet_b, SHEET_B_NAMES)
    if args.contact_sheet:
        build_contact_sheet(args.contact_sheet)


if __name__ == "__main__":
    main()
