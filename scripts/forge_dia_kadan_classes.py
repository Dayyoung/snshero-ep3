#!/usr/bin/env python3
"""
Forge Kadan 8-Class Master Portraits (512x768) and Dependent 6x3 Animation Sheets (1536x768)
from Google Flow Nano Banana 3 chroma-key (#00FF00) raw renders.

Usage:
  /usr/bin/python3 scripts/forge_dia_kadan_classes.py --mode master --raw-dir ... --out-dir public/dia-assets/classes
  /usr/bin/python3 scripts/forge_dia_kadan_classes.py --mode anim --raw-dir ... --out-dir public/dia-assets/classes
"""

import argparse
from collections import deque
from pathlib import Path
from typing import List, Optional, Tuple
import numpy as np
from PIL import Image

CLASS_IDS = [
    "amazon",
    "assassin",
    "necromancer",
    "barbarian",
    "paladin",
    "sorceress",
    "druid",
    "warlock",
]


def is_edge_chroma(r: np.ndarray, g: np.ndarray, b: np.ndarray) -> np.ndarray:
    """Detect #00FF00 chroma green background pixels (including anti-aliased fringes)."""
    max_rb = np.maximum(r, b)
    return (
        ((g > 135) & ((g - max_rb) > 38))
        | ((g > 175) & ((g - max_rb) > 22) & (r < 145) & (b < 145))
    )


def is_pure_interior_chroma(r: np.ndarray, g: np.ndarray, b: np.ndarray) -> np.ndarray:
    """Strict pure-neon #00FF00 interior pockets (between legs, bowstring gaps, under arms)."""
    return (g > 215) & (r < 42) & ((b < 48) | (((g - r) > 180) & ((g - b) > 110)))


def remove_chroma_floodfill(img: Image.Image) -> Image.Image:
    rgba = img.convert("RGBA")
    arr = np.array(rgba, dtype=np.int16)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    edge_cand = is_edge_chroma(r, g, b)
    pure_cand = is_pure_interior_chroma(r, g, b)

    bg_mask = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        if edge_cand[0, x]:
            bg_mask[0, x] = True
            q.append((0, x))
        if edge_cand[h - 1, x] and not bg_mask[h - 1, x]:
            bg_mask[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if edge_cand[y, 0] and not bg_mask[y, 0]:
            bg_mask[y, 0] = True
            q.append((y, 0))
        if edge_cand[y, w - 1] and not bg_mask[y, w - 1]:
            bg_mask[y, w - 1] = True
            q.append((y, w - 1))

    py_idx, px_idx = np.where(pure_cand & (~bg_mask))
    for y, x in zip(py_idx.tolist(), px_idx.tolist()):
        if not bg_mask[y, x]:
            bg_mask[y, x] = True
            q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not bg_mask[ny, nx] and edge_cand[ny, nx]:
                bg_mask[ny, nx] = True
                q.append((ny, nx))

    out = arr.copy()
    out[bg_mask, 3] = 0

    padded = np.pad(bg_mask, 1, mode="constant", constant_values=True)
    near_bg = (
        padded[:-2, 1:-1]
        | padded[2:, 1:-1]
        | padded[1:-1, :-2]
        | padded[1:-1, 2:]
        | padded[:-2, :-2]
        | padded[:-2, 2:]
        | padded[2:, :-2]
        | padded[2:, 2:]
    ) & (~bg_mask)

    ny_idx, nx_idx = np.where(near_bg)
    for y, x in zip(ny_idx.tolist(), nx_idx.tolist()):
        pr, pg, pb, pa = out[y, x]
        mrb = max(pr, pb)
        if pg > mrb + 14 and pr < 125 and pb < 125:
            excess = pg - mrb
            out[y, x, 1] = mrb
            if excess > 40:
                out[y, x, 3] = 0
            elif excess > 22:
                out[y, x, 3] = max(0, int(pa * 0.45))

    near_bg2 = (
        np.pad(near_bg, 1, mode="constant", constant_values=False)[:-2, 1:-1]
        | np.pad(near_bg, 1, mode="constant", constant_values=False)[2:, 1:-1]
        | np.pad(near_bg, 1, mode="constant", constant_values=False)[1:-1, :-2]
        | np.pad(near_bg, 1, mode="constant", constant_values=False)[1:-1, 2:]
    ) & (~bg_mask) & (~near_bg)
    n2y, n2x = np.where(near_bg2)
    for y, x in zip(n2y.tolist(), n2x.tolist()):
        pr, pg, pb, _ = out[y, x]
        mrb = max(pr, pb)
        if pg > mrb + 18 and pr < 100 and pb < 100:
            out[y, x, 1] = mrb

    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGBA")


def find_split_boundaries(alpha_mask: np.ndarray, count: int, axis: int) -> List[int]:
    """Find valley cuts around uniform divisions so weapons/capes are not clipped."""
    size = alpha_mask.shape[1] if axis == 1 else alpha_mask.shape[0]
    proj = alpha_mask.sum(axis=0 if axis == 1 else 1)
    bounds = [0]
    for i in range(1, count):
        ideal = int(round(i * size / count))
        radius = max(8, int(size / (count * 3.5)))
        lo = max(bounds[-1] + 10, ideal - radius)
        hi = min(size - 10, ideal + radius)
        if lo >= hi:
            bounds.append(ideal)
            continue
        window = proj[lo:hi + 1]
        min_val = int(window.min())
        min_indices = np.where(window <= min_val + 2)[0]
        # Prefer split closest to ideal among zero/near-zero valleys
        best_rel = int(min_indices[np.argmin(np.abs((lo + min_indices) - ideal))])
        bounds.append(lo + best_rel)
    bounds.append(size)
    return bounds


def forge_master(raw_path: Path, out_path: Path) -> None:
    img = Image.open(raw_path)
    clean = remove_chroma_floodfill(img)
    arr = np.array(clean)
    alpha = arr[:, :, 3] > 20
    ys, xs = np.where(alpha)
    if len(xs) == 0:
        raise RuntimeError(f"Empty foreground in {raw_path}")
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    cropped = clean.crop((x0, y0, x1, y1))

    target_w, target_h = 512, 512
    usable_w, usable_h = 464, 464
    cw, ch = cropped.size
    scale = min(usable_w / cw, usable_h / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    px = (target_w - nw) // 2
    py = 492 - nh
    canvas.paste(resized, (px, max(12, py)), resized)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path, "WEBP", quality=92, method=6)
    print(f"Forged master: {out_path} ({nw}x{nh} inside {target_w}x{target_h})")


def forge_anim(raw_path: Path, out_path: Path, cols: int = 6, rows: int = 3, cell_size: int = 256) -> None:
    img = Image.open(raw_path)
    clean = remove_chroma_floodfill(img)
    arr = np.array(clean)
    alpha = arr[:, :, 3] > 24

    col_bounds = find_split_boundaries(alpha, cols, axis=1)
    row_bounds = find_split_boundaries(alpha, rows, axis=0)

    cells: List[Tuple[int, int, Image.Image, int, int]] = []
    max_w = 1
    max_h = 1

    for r in range(rows):
        y0, y1 = row_bounds[r], row_bounds[r + 1]
        for c in range(cols):
            x0, x1 = col_bounds[c], col_bounds[c + 1]
            sub = clean.crop((x0, y0, x1, y1))
            s_arr = np.array(sub)
            s_alpha = s_arr[:, :, 3] > 24
            sys, sxs = np.where(s_alpha)
            if len(sxs) == 0:
                cells.append((r, c, Image.new("RGBA", (1, 1), (0, 0, 0, 0)), 1, 1))
                continue
            bx0, bx1 = int(sxs.min()), int(sxs.max()) + 1
            by0, by1 = int(sys.min()), int(sys.max()) + 1
            tight = sub.crop((bx0, by0, bx1, by1))
            tw, th = tight.size
            max_w = max(max_w, tw)
            max_h = max(max_h, th)
            cells.append((r, c, tight, tw, th))

    # Uniform scale across all 18 frames based on the bounding envelope (92nd percentile or max)
    usable = cell_size - 28
    global_scale = min(usable / max_w, usable / max_h)

    sheet = Image.new("RGBA", (cols * cell_size, rows * cell_size), (0, 0, 0, 0))
    baseline_y = cell_size - 12

    for r, c, tight, tw, th in cells:
        if tw <= 1 and th <= 1:
            continue
        nw = max(1, int(round(tw * global_scale)))
        nh = max(1, int(round(th * global_scale)))
        resized = tight.resize((nw, nh), Image.Resampling.LANCZOS)
        dst_x = c * cell_size + (cell_size - nw) // 2
        dst_y = r * cell_size + max(8, baseline_y - nh)
        sheet.paste(resized, (dst_x, dst_y), resized)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, "WEBP", quality=92, method=6)
    print(f"Forged anim 6x3: {out_path} ({sheet.size[0]}x{sheet.size[1]}, scale={global_scale:.3f})")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["master", "anim"], required=True)
    parser.add_argument("--raw-dir", required=True)
    parser.add_argument("--out-dir", required=True)
    parser.add_argument("--classes", nargs="*", default=CLASS_IDS)
    args = parser.parse_args()

    raw_dir = Path(args.raw_dir)
    out_dir = Path(args.out_dir)

    for cid in args.classes:
        cand = None
        for ext in (".png", ".webp", ".jpg", ".jpeg"):
            p = raw_dir / f"{cid}{ext}"
            if p.exists():
                cand = p
                break
        if cand is None:
            print(f"[SKIP] Missing raw file for {cid} in {raw_dir}")
            continue
        if args.mode == "master":
            forge_master(cand, out_dir / f"{cid}_master.webp")
        else:
            forge_anim(cand, out_dir / f"{cid}_anim_6x3.webp")


if __name__ == "__main__":
    main()
