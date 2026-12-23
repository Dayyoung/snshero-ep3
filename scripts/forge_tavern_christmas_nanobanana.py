#!/usr/bin/env python3
"""
Post-process a 2x2 Google Flow (Nano Banana 3, 2K) chroma-key green sheet into
4 transparent RGBA WebP Christmas props under public/quest-assets/buildings/:
  - xmas_tree.webp (512x512)
  - xmas_wreath.webp (256x256)
  - xmas_gifts.webp (256x256)
  - xmas_fireplace.webp (256x256)

Usage:
  /opt/homebrew/bin/python3.14 scripts/forge_tavern_christmas_nanobanana.py --sheet <path>
"""

from __future__ import annotations

import argparse
from collections import deque
from pathlib import Path
from typing import List, Tuple

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "public" / "quest-assets" / "buildings"

TARGETS: List[Tuple[str, int]] = [
    ("xmas_tree", 512),
    ("xmas_wreath", 256),
    ("xmas_gifts", 256),
    ("xmas_fireplace", 256),
]


def slice_grid(img: Image.Image, cols: int = 2, rows: int = 2, inset_pct: float = 0.022) -> List[Image.Image]:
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


def remove_chroma_green_to_rgba(cell: Image.Image, out_size: int = 256, anchor_bottom: bool = False) -> Image.Image:
    rgba = cell.convert("RGBA")
    arr = np.array(rgba, dtype=np.float32)
    h, w, _ = arr.shape
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    max_rb = np.maximum(r, b)

    is_green = ((g > 110) & ((g - max_rb) > 26)) | ((g > 160) & ((g - max_rb) > 14) & (r < 145) & (b < 145))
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
    a_f = np.where(a_f < 0.14, 0.0, np.clip((a_f - 0.14) / 0.8, 0.0, 1.0))

    # Suppress bright chroma-green spill on semi-transparent fringe only (keep dark pine needles natural!)
    spill = (g > max_rb + 12.0) & (g > 110.0) & (a_f > 0.0) & (a_f < 0.96)
    g_clean = np.where(spill, np.minimum(g, max_rb + 8.0), g)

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
        margin = max(12, out_size // 16)
        scale = min((out_size - margin * 2) / max(1, cw), (out_size - margin * 2) / max(1, ch_px))
        nw, nh = max(1, int(round(cw * scale))), max(1, int(round(ch_px * scale)))
        resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
        canvas = Image.new("RGBA", (out_size, out_size), (0, 0, 0, 0))
        y_off = (out_size - nh - margin // 2) if anchor_bottom else ((out_size - nh) // 2)
        canvas.paste(resized, ((out_size - nw) // 2, y_off))
        return canvas
    return res.resize((out_size, out_size), Image.Resampling.LANCZOS)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--sheet", type=Path, required=True)
    parser.add_argument("--contact-sheet", type=Path, default=None)
    args = parser.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    img = Image.open(args.sheet)
    cells = slice_grid(img, cols=2, rows=2, inset_pct=0.022)
    preview_tiles = []
    for (name, sz), cell in zip(TARGETS, cells):
        rgba = remove_chroma_green_to_rgba(cell, out_size=sz, anchor_bottom=(name in {"xmas_tree", "xmas_fireplace", "xmas_gifts"}))
        dest = OUT_DIR / f"{name}.webp"
        rgba.save(dest, format="WEBP", quality=88, method=6)
        print(f"Saved {dest} ({rgba.size})")
        preview_tiles.append(rgba.resize((256, 256), Image.Resampling.LANCZOS))

    if args.contact_sheet:
        sheet = Image.new("RGBA", (512, 512), (42, 24, 16, 255))
        for idx, tile in enumerate(preview_tiles):
            r, c = divmod(idx, 2)
            sheet.paste(tile, (c * 256, r * 256), tile)
        sheet.save(args.contact_sheet)
        print(f"Saved contact sheet -> {args.contact_sheet}")


if __name__ == "__main__":
    main()
