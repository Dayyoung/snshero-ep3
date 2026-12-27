#!/usr/bin/env python3
"""
Post-process Google Flow (Nano Banana 3, 2K, High) HUD/Pickup/Combat VFX (4x3)
and UI Emblem (2x2) sheets into 16 crisp, zero-halo WebP assets under
public/dia-assets/ui-vfx/.

Usage:
  python3 scripts/forge_dia_ui_vfx_nanobanana.py \
    --sheet1 ~/Downloads/Dark_fantasy_game_asset_grid_326b25ac.jpg \
    --sheet2 ~/Downloads/Dark_fantasy_RPG_UI_emblems_0b0601b4.jpg \
    --contact-sheet /tmp/ui_vfx_contact.png
"""

from __future__ import annotations

import argparse
from collections import deque
from pathlib import Path
from typing import List, Tuple

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "public" / "dia-assets" / "ui-vfx"

# (name, mode, out_size)
# mode: 'plaque' (crop opaque square tile), 'opaque_black' (flood-fill black bg), 'glow_vfx' (unpremultiply luminous)
SHEET1_SPECS: List[Tuple[str, str, int]] = [
    ("icon_dash_evade", "plaque", 160),
    ("icon_hp_elixir", "opaque_black_tight", 160),
    ("icon_mp_elixir", "opaque_black_tight", 160),
    ("vfx_xp_orb", "glow_vfx", 256),
    ("vfx_gold_coins", "opaque_black_tight", 256),
    ("vfx_hit_slash_crit", "glow_vfx", 256),
    ("vfx_hit_spark", "glow_vfx", 256),
    ("vfx_levelup_pillar", "glow_vfx", 256),
    ("vfx_boss_telegraph_sigil", "glow_vfx", 320),
    ("vfx_companion_aura", "glow_vfx", 256),
    ("vfx_portal_blue", "glow_vfx", 256),
    ("vfx_portal_red", "glow_vfx", 256),
]

SHEET2_SPECS: List[Tuple[str, str, int]] = [
    ("ui_atlas_compass", "opaque_black", 320),
    ("ui_boss_skull_crest", "opaque_black", 256),
    ("ui_victory_crest", "opaque_black", 320),
    ("vfx_waypoint_circle", "glow_vfx", 320),
]


def slice_grid(img: Image.Image, cols: int, rows: int, inset_pct: float = 0.008) -> List[Image.Image]:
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


def extract_plaque(cell: Image.Image, out_size: int = 160) -> Image.Image:
    """Trim pure black border cleanly around the carved stone skill plaque."""
    rgb = cell.convert("RGB")
    arr = np.array(rgb, dtype=np.uint8)
    lum = np.max(arr, axis=2)
    mask = lum > 22
    ys, xs = np.where(mask)
    if len(xs) > 0 and len(ys) > 0:
        x0, x1 = int(xs.min()), int(xs.max()) + 1
        y0, y1 = int(ys.min()), int(ys.max()) + 1
        # Shave 2px anti-aliased edge against black so icon fills skill slot edge-to-edge cleanly
        pad = 2
        x0 = min(x1 - 4, x0 + pad)
        y0 = min(y1 - 4, y0 + pad)
        x1 = max(x0 + 4, x1 - pad)
        y1 = max(y0 + 4, y1 - pad)
        cropped = rgb.crop((x0, y0, x1, y1))
    else:
        cropped = rgb
    return cropped.resize((out_size, out_size), Image.Resampling.LANCZOS).convert("RGBA")


def extract_opaque_black_bg(cell: Image.Image, out_size: int = 256, thresh: int = 18) -> Image.Image:
    """
    Border flood-fill black removal for solid dark-fantasy objects (flasks, coins,
    compass rose, skull crest, victory swords) so interior dark outlines/crevices stay 100% solid.
    """
    # Resize down to working resolution first for 10x faster crisp flood-fill
    work_sz = max(384, out_size * 2)
    cw0, ch0 = cell.size
    if max(cw0, ch0) > work_sz:
        scale0 = work_sz / max(cw0, ch0)
        cell = cell.resize((int(cw0 * scale0), int(ch0 * scale0)), Image.Resampling.LANCZOS)

    rgb = cell.convert("RGB")
    arr = np.array(rgb, dtype=np.float32)
    h, w, _ = arr.shape
    lum = np.max(arr, axis=2)

    is_bg_cand = lum <= thresh
    bg = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        if is_bg_cand[0, x]:
            bg[0, x] = True
            q.append((0, x))
        if is_bg_cand[h - 1, x] and not bg[h - 1, x]:
            bg[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_bg_cand[y, 0] and not bg[y, 0]:
            bg[y, 0] = True
            q.append((y, 0))
        if is_bg_cand[y, w - 1] and not bg[y, w - 1]:
            bg[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not bg[ny, nx] and is_bg_cand[ny, nx]:
                bg[ny, nx] = True
                q.append((ny, nx))

    # Also catch clean pure-black interior holes (e.g. inside wreath/compass filigree)
    pure_dark = lum <= max(8, thresh // 2)
    rem_dark = pure_dark & (~bg)
    visited = np.zeros((h, w), dtype=bool)
    dy_idx, dx_idx = np.where(rem_dark)
    for sy, sx in zip(dy_idx.tolist(), dx_idx.tolist()):
        if visited[sy, sx]:
            continue
        comp = []
        cq = deque([(sy, sx)])
        visited[sy, sx] = True
        while cq:
            cy, cx = cq.popleft()
            comp.append((cy, cx))
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and rem_dark[ny, nx]:
                    visited[ny, nx] = True
                    cq.append((ny, nx))
        if len(comp) >= 28:
            for cy, cx in comp:
                bg[cy, cx] = True

    # Soft anti-aliased edge transition around bg boundary
    alpha_raw = np.where(bg, 0.0, 255.0).astype(np.uint8)
    alpha_blur = Image.fromarray(alpha_raw).filter(ImageFilter.GaussianBlur(0.8))
    a_f = np.array(alpha_blur, dtype=np.float32) / 255.0
    padded = np.pad(bg, 2, mode="constant", constant_values=True)
    near_bg = np.zeros((h, w), dtype=bool)
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            near_bg |= padded[2 + dy : 2 + dy + h, 2 + dx : 2 + dx + w]
    near_bg &= ~bg

    a_f = np.where(bg, 0.0, a_f)
    fringe_hi = max(48, thresh + 24)
    fringe = near_bg & (lum < fringe_hi)
    a_f = np.where(fringe, np.minimum(a_f, np.clip((lum - thresh * 0.65) / max(16.0, fringe_hi - thresh * 0.65), 0.0, 1.0)), a_f)
    a_f = np.where(a_f < 0.08, 0.0, a_f)

    out = np.zeros((h, w, 4), dtype=np.uint8)
    nz = a_f > 0.0
    semi = (a_f > 0.06) & (a_f < 0.94) & near_bg
    for c in range(3):
        ch = arr[..., c]
        fixed = np.where(semi, np.clip(ch / np.maximum(a_f, 0.28), 0.0, 255.0), ch)
        out[..., c] = np.where(nz, fixed, 0.0).astype(np.uint8)
    out[..., 3] = (a_f * 255.0).astype(np.uint8)

    res = Image.fromarray(out)
    return fit_square_canvas(res, out_size, pad_px=8)


def extract_glow_vfx(cell: Image.Image, out_size: int = 256) -> Image.Image:
    """RGB unpremultiplied alpha extraction for luminous VFX on #000000."""
    rgb = cell.convert("RGB")
    arr = np.array(rgb, dtype=np.float32)
    h, w, _ = arr.shape
    lum = np.max(arr, axis=2)

    alpha = np.clip((lum - 18.0) / 90.0, 0.0, 1.0)
    alpha = np.where(lum > 108.0, 1.0, np.power(alpha, 0.85))
    alpha = np.where(alpha < 0.07, 0.0, alpha)

    out = np.zeros((h, w, 4), dtype=np.uint8)
    nz = alpha > 0.0
    for c in range(3):
        ch = np.zeros_like(lum)
        ch[nz] = np.clip(arr[..., c][nz] / np.maximum(alpha[nz], 0.22), 0.0, 255.0)
        out[..., c] = ch.astype(np.uint8)
    out[..., 3] = (alpha * 255.0).astype(np.uint8)

    res = Image.fromarray(out)
    return fit_square_canvas(res, out_size, pad_px=10)


def fit_square_canvas(img: Image.Image, out_size: int, pad_px: int = 10) -> Image.Image:
    bbox = img.getbbox()
    if not bbox:
        return img.resize((out_size, out_size), Image.Resampling.LANCZOS)
    cropped = img.crop(bbox)
    cw, ch = cropped.size
    avail = max(16, out_size - pad_px * 2)
    scale = min(avail / max(1, cw), avail / max(1, ch))
    nw, nh = max(1, int(round(cw * scale))), max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (out_size, out_size), (0, 0, 0, 0))
    canvas.paste(resized, ((out_size - nw) // 2, (out_size - nh) // 2))
    return canvas


def process_all(sheet1_path: Path, sheet2_path: Path, contact_path: Path | None) -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    saved_names: List[str] = []

    img1 = Image.open(sheet1_path)
    cells1 = slice_grid(img1, cols=4, rows=3, inset_pct=0.006)
    for (name, mode, sz), cell in zip(SHEET1_SPECS, cells1):
        if mode == "plaque":
            out = extract_plaque(cell, out_size=sz)
        elif mode == "opaque_black_tight":
            out = extract_opaque_black_bg(cell, out_size=sz, thresh=72)
        elif mode == "opaque_black":
            out = extract_opaque_black_bg(cell, out_size=sz, thresh=22)
        else:
            out = extract_glow_vfx(cell, out_size=sz)
        dest = OUT_DIR / f"{name}.webp"
        out.save(dest, format="WEBP", quality=90, method=6)
        saved_names.append(name)
        print(f"Saved {dest} ({out.size}, mode={mode})")

    img2 = Image.open(sheet2_path)
    cells2 = slice_grid(img2, cols=2, rows=2, inset_pct=0.008)
    for (name, mode, sz), cell in zip(SHEET2_SPECS, cells2):
        if mode == "opaque_black":
            out = extract_opaque_black_bg(cell, out_size=sz)
        else:
            out = extract_glow_vfx(cell, out_size=sz)
        dest = OUT_DIR / f"{name}.webp"
        out.save(dest, format="WEBP", quality=90, method=6)
        saved_names.append(name)
        print(f"Saved {dest} ({out.size}, mode={mode})")

    if contact_path:
        # Build dual-backdrop contact sheet (top: dark arena #181c24, bottom: parchment #faf7f0)
        cell_sz = 140
        cols = 4
        rows = 4
        sheet = Image.new("RGBA", (cols * cell_sz * 2 + 16, rows * cell_sz), (20, 24, 30, 255))
        # Left half dark, right half parchment paper
        right_bg = Image.new("RGBA", (cols * cell_sz, rows * cell_sz), (250, 247, 240, 255))
        sheet.paste(right_bg, (cols * cell_sz + 16, 0))
        for i, name in enumerate(saved_names):
            p = OUT_DIR / f"{name}.webp"
            tile = Image.open(p).convert("RGBA").resize((cell_sz - 12, cell_sz - 12), Image.Resampling.LANCZOS)
            r, c = divmod(i, cols)
            sheet.paste(tile, (c * cell_sz + 6, r * cell_sz + 6), tile)
            sheet.paste(tile, (cols * cell_sz + 16 + c * cell_sz + 6, r * cell_sz + 6), tile)
        contact_path.parent.mkdir(parents=True, exist_ok=True)
        sheet.save(contact_path)
        print(f"Saved dual-backdrop contact sheet -> {contact_path}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--sheet1", type=Path, required=True)
    parser.add_argument("--sheet2", type=Path, required=True)
    parser.add_argument("--contact-sheet", type=Path, default=None)
    args = parser.parse_args()
    process_all(args.sheet1, args.sheet2, args.contact_sheet)


if __name__ == "__main__":
    main()
