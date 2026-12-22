#!/usr/bin/env python3
"""
Post-process 3 Google Flow (Nano Banana 3, 2K) Zelda-chibi RPG sheets into
optimized WebP assets under public/dia-assets/world/:
  - tiles/: meadow_grass.webp, village_cobble.webp, sanctuary_stone.webp, crystal_cavern.webp (512x512 RGB)
  - props/: 12 #00FF00 chroma-keyed RGBA props (256x256 RGBA)
  - vfx/:   12 #000000 unpremultiplied zero-halo VFX sprites (256x256 RGBA)

Usage:
  python3 scripts/forge_dia_zelda_world.py --tiles <path> --props <path> --vfx <path>
  python3 scripts/forge_dia_zelda_world.py   # auto-discovers in output/dia_zelda_raw/
"""

from __future__ import annotations

import argparse
from collections import deque
from pathlib import Path
from typing import List, Optional

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = ROOT / "output" / "dia_zelda_raw"
OUT_TILES = ROOT / "public" / "dia-assets" / "world" / "tiles"
OUT_PROPS = ROOT / "public" / "dia-assets" / "world" / "props"
OUT_VFX = ROOT / "public" / "dia-assets" / "world" / "vfx"

TILE_NAMES = [
    "meadow_grass",
    "village_cobble",
    "sanctuary_stone",
    "crystal_cavern",
]

PROP_NAMES = [
    "prop_oak_tree",
    "prop_pine_tree",
    "prop_flower_bush",
    "prop_moss_rocks",
    "prop_signpost",
    "prop_shrine",
    "prop_lantern",
    "prop_barrel_crate",
    "prop_pillar",
    "prop_mana_crystal",
    "prop_campfire",
    "prop_chest",
]

VFX_NAMES = [
    "vfx_fire_burst",
    "vfx_frost_nova",
    "vfx_lightning_orb",
    "vfx_holy_wave",
    "vfx_poison_nova",
    "vfx_arcane_rune",
    "vfx_whirlwind_arc",
    "vfx_meteor_ring",
    "vfx_heal_aura",
    "vfx_dash_swoosh",
    "vfx_loot_sparkle",
    "vfx_crit_flash",
]


def slice_grid(img: Image.Image, cols: int, rows: int, inset_pct: float = 0.015) -> List[Image.Image]:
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


def remove_chroma_green_to_rgba(cell: Image.Image, out_size: int = 256) -> Image.Image:
    rgba = cell.convert("RGBA")
    arr = np.array(rgba, dtype=np.float32)
    h, w, _ = arr.shape
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    max_rb = np.maximum(r, b)

    # Edge-connected green chroma floodfill
    is_green = ((g > 115) & ((g - max_rb) > 28)) | ((g > 165) & ((g - max_rb) > 16) & (r < 145) & (b < 145))
    pure_green = (g > 160) & ((g - max_rb) > 65) & (r < 110) & (b < 110)

    bg = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        if is_green[0, x]:
            bg[0, x] = True
            q.append((0, x))
        if is_green[h - 1, x] and not bg[h - 1, x]:
            bg[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_green[y, 0] and not bg[y, 0]:
            bg[y, 0] = True
            q.append((y, 0))
        if is_green[y, w - 1] and not bg[y, w - 1]:
            bg[y, w - 1] = True
            q.append((y, w - 1))

    py, px = np.where(pure_green & (~bg))
    for y, x in zip(py.tolist(), px.tolist()):
        if not bg[y, x]:
            bg[y, x] = True
            q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not bg[ny, nx] and is_green[ny, nx]:
                bg[ny, nx] = True
                q.append((ny, nx))

    alpha = np.where(bg, 0.0, 255.0).astype(np.uint8)
    alpha_img = Image.fromarray(alpha, mode="L").filter(ImageFilter.GaussianBlur(0.6))
    a_f = np.array(alpha_img, dtype=np.float32) / 255.0
    a_f = np.where(a_f < 0.12, 0.0, np.clip((a_f - 0.12) / 0.82, 0.0, 1.0))

    # Green spill suppression on remaining semi-transparent border pixels
    spill = (g > max_rb) & (a_f > 0.0) & (a_f < 0.98)
    g_clean = np.where(spill, np.minimum(g, max_rb + 4.0), g)

    out = np.zeros((h, w, 4), dtype=np.uint8)
    out[..., 0] = np.clip(r, 0, 255).astype(np.uint8)
    out[..., 1] = np.clip(g_clean, 0, 255).astype(np.uint8)
    out[..., 2] = np.clip(b, 0, 255).astype(np.uint8)
    out[..., 3] = (a_f * 255.0).astype(np.uint8)

    res = Image.fromarray(out, mode="RGBA")
    bbox = res.getbbox()
    if bbox:
        cropped = res.crop(bbox)
        cw, ch_px = cropped.size
        scale = min((out_size - 16) / max(1, cw), (out_size - 16) / max(1, ch_px))
        nw, nh = max(1, int(round(cw * scale))), max(1, int(round(ch_px * scale)))
        resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (out_size, out_size), (0, 0, 0, 0))
        canvas.paste(resized, ((out_size - nw) // 2, out_size - nh - 8))
        return canvas
    return res.resize((out_size, out_size), Image.Resampling.LANCZOS)


def black_bg_unpremultiply_to_rgba(cell: Image.Image, out_size: int = 256) -> Image.Image:
    rgb = cell.convert("RGB")
    arr = np.array(rgb, dtype=np.float32)
    h, w, _ = arr.shape
    lum = np.max(arr, axis=2)

    alpha = np.clip((lum - 14.0) / 88.0, 0.0, 1.0)
    alpha = np.where(lum > 102.0, 1.0, np.power(alpha, 0.78))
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
        scale = min((out_size - 20) / max(1, cw), (out_size - 20) / max(1, ch_px))
        nw, nh = max(1, int(round(cw * scale))), max(1, int(round(ch_px * scale)))
        resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (out_size, out_size), (0, 0, 0, 0))
        canvas.paste(resized, ((out_size - nw) // 2, (out_size - nh) // 2))
        return canvas
    return res.resize((out_size, out_size), Image.Resampling.LANCZOS)


def find_raw(explicit: Optional[str], prefix: str) -> Path:
    if explicit:
        p = Path(explicit)
        if p.exists():
            return p
    matches = sorted(RAW_DIR.glob(f"{prefix}*"))
    if not matches:
        raise FileNotFoundError(f"Could not find {prefix}* in {RAW_DIR} or explicit path {explicit}")
    return matches[0]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--tiles", type=str, default=None)
    parser.add_argument("--props", type=str, default=None)
    parser.add_argument("--vfx", type=str, default=None)
    args = parser.parse_args()

    OUT_TILES.mkdir(parents=True, exist_ok=True)
    OUT_PROPS.mkdir(parents=True, exist_ok=True)
    OUT_VFX.mkdir(parents=True, exist_ok=True)

    tiles_img = Image.open(find_raw(args.tiles, "dia_zelda_tiles_sheet")).convert("RGB")
    tile_cells = slice_grid(tiles_img, 2, 2, inset_pct=0.012)
    for name, cell in zip(TILE_NAMES, tile_cells):
        out_path = OUT_TILES / f"{name}.webp"
        cell.resize((512, 512), Image.Resampling.LANCZOS).save(out_path, "WEBP", quality=86, method=6)
        print(f"[tile] wrote {out_path} ({out_path.stat().st_size} bytes)")

    props_img = Image.open(find_raw(args.props, "dia_zelda_props_sheet"))
    prop_cells = slice_grid(props_img, 4, 3, inset_pct=0.02)
    for name, cell in zip(PROP_NAMES, prop_cells):
        rgba = remove_chroma_green_to_rgba(cell, 256)
        out_path = OUT_PROPS / f"{name}.webp"
        rgba.save(out_path, "WEBP", quality=90, method=6)
        print(f"[prop] wrote {out_path} ({out_path.stat().st_size} bytes)")

    vfx_img = Image.open(find_raw(args.vfx, "dia_zelda_vfx_sheet"))
    vfx_cells = slice_grid(vfx_img, 4, 3, inset_pct=0.02)
    for name, cell in zip(VFX_NAMES, vfx_cells):
        rgba = black_bg_unpremultiply_to_rgba(cell, 256)
        out_path = OUT_VFX / f"{name}.webp"
        rgba.save(out_path, "WEBP", quality=90, method=6)
        print(f"[vfx]  wrote {out_path} ({out_path.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
