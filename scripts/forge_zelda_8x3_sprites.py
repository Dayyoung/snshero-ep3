#!/usr/bin/env python3
"""
Forge 2048x768 (256x256/cell, 8x3) Zelda-chibi WebP sprite sheets
from three 8:1 Google Flow Nano Banana 3 strips (walk, atk, idle).

Features:
- Edge-seeded flood-fill #00FF00 chroma-key removal (protects green hair/scales/poison inside outlines)
- Secondary pure-chroma interior pocket seeding (R<80, G>205, B<80) for leg/arm gaps
- Boundary green-fringe despill + tiny isolated artifact cleanup
- Valley-aware 8-frame slicing around uniform W/8 boundaries to avoid clipping weapon tips
- Consistent scaling across all 24 frames with ground baseline y=247 and horizontal centering x=128
- Optional raid boss static idle export (--raid-idle-out)
"""

import argparse
from collections import deque
from pathlib import Path
from typing import List, Optional, Tuple
import numpy as np
from PIL import Image


def is_edge_chroma(r: np.ndarray, g: np.ndarray, b: np.ndarray) -> np.ndarray:
    """Detect #00FF00 chroma green background pixels (including slight JPEG/WebP anti-aliasing)."""
    max_rb = np.maximum(r, b)
    return (
        ((g > 135) & ((g - max_rb) > 38))
        | ((g > 175) & ((g - max_rb) > 22) & (r < 145) & (b < 145))
    )


def is_pure_interior_chroma(r: np.ndarray, g: np.ndarray, b: np.ndarray) -> np.ndarray:
    """Strict pure-neon #00FF00 (and cyan-glow-tinted #00FF00 inside closed weapon arcs) while protecting jade skin."""
    return (g > 220) & (r < 35) & ((b < 40) | (((g - r) > 185) & ((g - b) > 110)))


def remove_chroma_floodfill(img: Image.Image) -> Image.Image:
    rgba = img.convert("RGBA")
    arr = np.array(rgba, dtype=np.int16)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    edge_cand = is_edge_chroma(r, g, b)
    pure_cand = is_pure_interior_chroma(r, g, b)

    bg_mask = np.zeros((h, w), dtype=bool)
    q = deque()

    # Seed from all 4 image borders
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

    # Also seed pure chroma green pockets (enclosed holes like between legs)
    py_idx, px_idx = np.where(pure_cand & (~bg_mask))
    for y, x in zip(py_idx.tolist(), px_idx.tolist()):
        if not bg_mask[y, x]:
            bg_mask[y, x] = True
            q.append((y, x))

    # 4-connected flood fill through edge_cand
    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not bg_mask[ny, nx] and edge_cand[ny, nx]:
                bg_mask[ny, nx] = True
                q.append((ny, nx))

    out = arr.copy()
    out[bg_mask, 3] = 0

    # Dilate bg_mask by 1px to find edge pixels for green despill + soft alpha feathering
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

    # Despill boundary pixels without tinting mint/green character details magenta
    ny_idx, nx_idx = np.where(near_bg)
    for y, x in zip(ny_idx.tolist(), nx_idx.tolist()):
        pr, pg, pb, pa = out[y, x]
        mrb = max(pr, pb)
        if pg > mrb + 14 and pr < 120 and pb < 120:
            excess = pg - mrb
            # Dark/neutral outline edge with chroma green spill: clamp G cleanly & feather outer halo
            out[y, x, 1] = mrb
            if excess > 40:
                out[y, x, 3] = 0
            elif excess > 22:
                out[y, x, 3] = max(0, int(pa * 0.45))

    # Second-pass light despill on 2px ring for dark outlines only
    near_bg2 = (
        np.pad(near_bg, 1, mode="constant", constant_values=False)[:-2, 1:-1]
        | np.pad(near_bg, 1, mode="constant", constant_values=False)[2:, 1:-1]
        | np.pad(near_bg, 1, mode="constant", constant_values=False)[1:-1, :-2]
        | np.pad(near_bg, 1, mode="constant", constant_values=False)[1:-1, 2:]
    ) & (~bg_mask) & (~near_bg)
    n2y, n2x = np.where(near_bg2)
    for y, x in zip(n2y.tolist(), n2x.tolist()):
        pr, pg, pb, pa = out[y, x]
        mrb = max(pr, pb)
        if pr < 65 and pb < 65 and pg > mrb + 18:
            out[y, x, 1] = mrb + 4

    # Clean tiny isolated artifacts (<16px) anywhere in the strip
    alpha = out[:, :, 3] > 20
    visited = np.zeros((h, w), dtype=bool)
    ys, xs = np.where(alpha)
    for sy, sx in zip(ys.tolist(), xs.tolist()):
        if visited[sy, sx]:
            continue
        comp = []
        cq = deque([(sy, sx)])
        visited[sy, sx] = True
        while cq:
            cy, cx = cq.popleft()
            comp.append((cy, cx))
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and alpha[ny, nx]:
                    visited[ny, nx] = True
                    cq.append((ny, nx))
        if len(comp) < 16:
            for cy, cx in comp:
                out[cy, cx, 3] = 0

    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGBA")


def slice_strip_8(strip: Image.Image) -> List[Image.Image]:
    """Slice an 8-frame (or 9-blob -> best 8) horizontal strip without clipping extended poses."""
    arr = np.array(strip)
    h, w, _ = arr.shape
    col_alpha = (arr[:, :, 3] > 20).sum(axis=0)
    ideal_w = w / 8.0

    # Detect contiguous foreground blobs to catch 9-frame strips (drop 1) or cleanly split 8 frames
    blobs: List[Tuple[int, int]] = []
    in_fg = False
    fg_start = 0
    for x in range(w):
        if col_alpha[x] > 2 and not in_fg:
            in_fg = True
            fg_start = x
        elif col_alpha[x] <= 2 and in_fg:
            in_fg = False
            if x - fg_start > 40:
                blobs.append((fg_start, x))
    if in_fg and w - fg_start > 40:
        blobs.append((fg_start, w))

    if len(blobs) == 9:
        bounds = [0] + [(blobs[i][1] + blobs[i + 1][0]) // 2 for i in range(8)] + [w]
        return [strip.crop((bounds[i], 0, bounds[i + 1], h)) for i in range(8)]
    if len(blobs) == 8:
        bounds = [0] + [(blobs[i][1] + blobs[i + 1][0]) // 2 for i in range(7)] + [w]
        return [strip.crop((bounds[i], 0, bounds[i + 1], h)) for i in range(8)]

    # Detect contiguous empty/near-empty interior gaps so wide spell frames aren't bisected
    gaps: List[int] = []
    in_gap = False
    gap_start = 0
    for x in range(w):
        if col_alpha[x] <= 2 and not in_gap:
            in_gap = True
            gap_start = x
        elif col_alpha[x] > 2 and in_gap:
            in_gap = False
            if x - gap_start >= 4:
                mid = (gap_start + x) // 2
                if 0.05 * w < mid < 0.95 * w:
                    gaps.append(mid)

    cuts: Optional[List[int]] = None
    if len(gaps) >= 7:
        m = len(gaps)
        INF = 10**12
        dp = [[INF] * m for _ in range(7)]
        parent = [[-1] * m for _ in range(7)]
        for j in range(m):
            if abs(gaps[j] - ideal_w) <= ideal_w * 0.48 and gaps[j] <= ideal_w * 1.45:
                dp[0][j] = abs(gaps[j] - ideal_w)
        for k in range(1, 7):
            target = (k + 1) * ideal_w
            for j in range(k, m):
                if abs(gaps[j] - target) > ideal_w * 0.48:
                    continue
                best_val = INF
                best_p = -1
                for p in range(k - 1, j):
                    span = gaps[j] - gaps[p]
                    if span < ideal_w * 0.45 or span > ideal_w * 1.45:
                        continue
                    v = dp[k - 1][p] + abs(gaps[j] - target)
                    if v < best_val:
                        best_val = v
                        best_p = p
                dp[k][j] = best_val
                parent[k][j] = best_p
        last_j = min(range(6, m), key=lambda j: dp[6][j])
        if dp[6][last_j] < INF and (w - gaps[last_j]) <= ideal_w * 1.45:
            chosen = [0] * 7
            cur = last_j
            for k in range(6, -1, -1):
                chosen[k] = gaps[cur]
                cur = parent[k][cur]
            cuts = [0] + chosen + [w]

    if cuts is None:
        search_rad = max(4, int(ideal_w * 0.14))
        cuts = [0]
        for k in range(1, 8):
            center = int(round(k * ideal_w))
            lo = max(cuts[-1] + 8, center - search_rad)
            hi = min(w - (8 - k) * 8, center + search_rad)
            if lo >= hi:
                cuts.append(center)
                continue
            window = col_alpha[lo:hi + 1]
            min_val = int(window.min())
            best_x = center
            best_dist = 10**9
            for offset, val in enumerate(window.tolist()):
                if val == min_val:
                    cand_x = lo + offset
                    d = abs(cand_x - center)
                    if d < best_dist:
                        best_dist = d
                        best_x = cand_x
            cuts.append(best_x)
        cuts.append(w)

    frames: List[Image.Image] = []
    for i in range(8):
        cell = strip.crop((cuts[i], 0, cuts[i + 1], h))
        frames.append(cell)
    return frames


def get_bbox(im: Image.Image, alpha_thresh: int = 24) -> Optional[Tuple[int, int, int, int]]:
    arr = np.array(im)
    ys, xs = np.where(arr[:, :, 3] > alpha_thresh)
    if len(ys) == 0:
        return None
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def assemble_8x3(
    walk_path: Path,
    atk_path: Path,
    idle_path: Path,
    out_path: Path,
    target_height: int = 216,
    raid_idle_out: Optional[Path] = None,
) -> None:
    row_paths = [walk_path, atk_path, idle_path]
    rows_frames: List[List[Image.Image]] = []
    rows_bboxes: List[List[Optional[Tuple[int, int, int, int]]]] = []

    for p in row_paths:
        clean_strip = remove_chroma_floodfill(Image.open(p))
        frames = slice_strip_8(clean_strip)
        bboxes = [get_bbox(f) for f in frames]
        rows_frames.append(frames)
        rows_bboxes.append(bboxes)

    # Compute uniform scale from walk + idle frames so normal poses stay consistent height;
    # oversize wide attack frames (e.g. spell jets) clamp per-frame rather than shrinking the character.
    ref_heights = []
    ref_max_w = 0
    ref_max_h = 0
    for r_idx in (0, 2):
        for bb in rows_bboxes[r_idx]:
            if bb is not None:
                bw = bb[2] - bb[0]
                bh = bb[3] - bb[1]
                ref_heights.append(bh)
                ref_max_w = max(ref_max_w, bw)
                ref_max_h = max(ref_max_h, bh)
    if not ref_heights:
        raise RuntimeError("No foreground pixels detected in walk/idle strips")

    median_h = float(np.median(ref_heights))
    scale = target_height / max(1.0, median_h)
    if ref_max_w * scale > 246:
        scale = min(scale, 246.0 / max(1.0, float(ref_max_w)))
    if ref_max_h * scale > 244:
        scale = min(scale, 244.0 / max(1.0, float(ref_max_h)))

    sheet = Image.new("RGBA", (2048, 768), (0, 0, 0, 0))
    baseline_y = 247

    for r_idx in range(3):
        for c_idx in range(8):
            frame = rows_frames[r_idx][c_idx]
            bb = rows_bboxes[r_idx][c_idx]
            if bb is None:
                continue
            cropped = frame.crop(bb)
            f_scale = min(
                scale,
                246.0 / max(1.0, float(cropped.width)),
                244.0 / max(1.0, float(cropped.height)),
            )
            nw = max(1, int(round(cropped.width * f_scale)))
            nh = max(1, int(round(cropped.height * f_scale)))
            resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

            paste_x = 128 - nw // 2
            paste_y = baseline_y - nh
            # Clamp cleanly within 256x256 cell
            paste_x = max(2, min(254 - nw, paste_x))
            paste_y = max(2, min(252 - nh, paste_y))

            sheet.paste(resized, (c_idx * 256 + paste_x, r_idx * 256 + paste_y), resized)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, "WEBP", quality=92, method=6)
    print(f"[OK] Saved {out_path} ({sheet.size}, scale={scale:.3f}, refH={median_h:.1f})")

    # Optional static raid idle export (Row 2 Col 0 cropped & padded to max 512px)
    if raid_idle_out is not None:
        bb_idle0 = rows_bboxes[2][0]
        if bb_idle0 is not None:
            raw_idle = rows_frames[2][0].crop(bb_idle0)
            max_side = max(raw_idle.width, raw_idle.height)
            if max_side > 0:
                s = 512.0 / max_side
                rw = max(1, int(round(raw_idle.width * s)))
                rh = max(1, int(round(raw_idle.height * s)))
                raid_img = raw_idle.resize((rw, rh), Image.Resampling.LANCZOS)
                raid_idle_out.parent.mkdir(parents=True, exist_ok=True)
                raid_img.save(raid_idle_out, "WEBP", quality=92, method=6)
                print(f"[OK] Saved raid idle {raid_idle_out} ({raid_img.size})")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--walk", required=True, type=Path)
    ap.add_argument("--atk", required=True, type=Path)
    ap.add_argument("--idle", required=True, type=Path)
    ap.add_argument("--out", required=True, type=Path)
    ap.add_argument("--target-height", type=int, default=216)
    ap.add_argument("--raid-idle-out", type=Path, default=None)
    args = ap.parse_args()
    assemble_8x3(
        walk_path=args.walk,
        atk_path=args.atk,
        idle_path=args.idle,
        out_path=args.out,
        target_height=args.target_height,
        raid_idle_out=args.raid_idle_out,
    )


if __name__ == "__main__":
    main()
