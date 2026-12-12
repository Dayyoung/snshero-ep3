#!/usr/bin/env python3
"""
Post-process Google Flow (Nano Banana 3, 2K) assets for SNSHero /game Zelda-style renewal.

Subcommands:
  logo      Remove #00FF00 chroma key, trim, export public/brand/logo-{ko,en}.webp + favicons.
  single    Remove #00FF00 chroma key (optional), center/resize to WxH WebP or PNG.
  grid      Slice a CxR grid image, optionally remove #00FF00 chroma key per cell, save WxH outputs.
  floors    Slice a CxR grid of opaque top-down arena floor textures into 512x512 RGB WebPs.
  tilesheet Remaster public/quest-assets/img/1/tilesheet.png (640x3136, 32px/tile, 20x98) from a Zelda tile atlas
            while preserving 100% of original alpha masks and tile IDs used by snshero_world.json.
"""

import argparse
import json
from collections import deque
from pathlib import Path
from typing import List, Optional, Tuple
import numpy as np
from PIL import Image


def is_edge_chroma(r: np.ndarray, g: np.ndarray, b: np.ndarray) -> np.ndarray:
    max_rb = np.maximum(r, b)
    return (
        ((g > 135) & ((g - max_rb) > 36))
        | ((g > 175) & ((g - max_rb) > 20) & (r < 145) & (b < 145))
    )


def is_pure_interior_chroma(r: np.ndarray, g: np.ndarray, b: np.ndarray, aggressive: bool = False) -> np.ndarray:
    max_rb = np.maximum(r, b)
    if aggressive:
        return (g > 140) & ((g - max_rb) > 48) & (r < 120) & (b < 120)
    return (g > 180) & ((g - max_rb) > 85) & (r < 85) & (b < 85)


def remove_chroma_floodfill(img: Image.Image, aggressive: bool = False) -> Image.Image:
    rgba = img.convert("RGBA")
    arr = np.array(rgba, dtype=np.int16)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    edge_cand = is_edge_chroma(r, g, b)
    pure_cand = is_pure_interior_chroma(r, g, b, aggressive=aggressive)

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
            if excess > 38:
                out[y, x, 3] = 0
            elif excess > 20:
                out[y, x, 3] = max(0, int(pa * 0.45))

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
        if pr < 70 and pb < 70 and pg > mrb + 16:
            out[y, x, 1] = mrb + 2

    # Clean tiny isolated artifacts (<16px)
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


def trim_and_fit(img: Image.Image, target_w: int, target_h: int, pad_ratio: float = 0.06, anchor_bottom: bool = False) -> Image.Image:
    bbox = img.getbbox()
    if not bbox:
        return Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    cropped = img.crop(bbox)
    cw, ch = cropped.size
    avail_w = max(1, int(target_w * (1 - 2 * pad_ratio)))
    avail_h = max(1, int(target_h * (1 - 2 * pad_ratio)))
    scale = min(avail_w / cw, avail_h / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    ox = (target_w - nw) // 2
    if anchor_bottom:
        oy = target_h - nh - max(1, int(target_h * pad_ratio))
    else:
        oy = (target_h - nh) // 2
    canvas.paste(resized, (ox, oy), resized)
    return canvas


def save_image(img: Image.Image, out_path: Path, quality: int = 92) -> None:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    ext = out_path.suffix.lower()
    if ext == ".webp":
        img.save(out_path, "WEBP", quality=quality, method=6)
    elif ext == ".png":
        img.save(out_path, "PNG", optimize=True)
    else:
        img.save(out_path)
    print(f"Saved {out_path} ({img.size}, {img.mode}, {out_path.stat().st_size // 1024} KB)")


def cmd_logo(args):
    src = Image.open(args.input)
    clean = remove_chroma_floodfill(src, aggressive=True)
    bbox = clean.getbbox()
    if bbox:
        clean = clean.crop(bbox)
    cw, ch = clean.size
    if cw > args.width:
        nh = max(1, int(round(ch * (args.width / cw))))
        clean = clean.resize((args.width, nh), Image.Resampling.LANCZOS)
    save_image(clean, Path(args.output), quality=94)

    if args.favicon:
        # Center-square emblem crop from upper-center or full logo
        icon = trim_and_fit(clean, 192, 192, pad_ratio=0.06)
        pub = Path(args.output).resolve().parents[1]
        for sz in (48, 96, 192):
            r = icon.resize((sz, sz), Image.Resampling.LANCZOS)
            save_image(r, pub / f"favicon-{sz}x{sz}.png")
        save_image(icon.resize((64, 64), Image.Resampling.LANCZOS), pub / "quest-assets/img/common/favicon.png")
        icon.resize((48, 48), Image.Resampling.LANCZOS).save(pub / "favicon.ico", format="ICO", sizes=[(48, 48), (32, 32), (16, 16)])
        print(f"Updated favicons in {pub}")


def cmd_single(args):
    src = Image.open(args.input)
    if args.chroma:
        clean = remove_chroma_floodfill(src)
        out = trim_and_fit(clean, args.width, args.height, pad_ratio=args.pad, anchor_bottom=args.anchor_bottom)
    else:
        out = src.convert("RGB" if args.rgb else "RGBA").resize((args.width, args.height), Image.Resampling.LANCZOS)
    save_image(out, Path(args.output), quality=args.quality)


def cmd_grid(args):
    src = Image.open(args.input)
    w, h = src.size
    cols, rows = args.cols, args.rows
    outputs = args.outputs
    cw = w / cols
    ch = h / rows
    idx = 0
    for r in range(rows):
        for c in range(cols):
            if idx >= len(outputs):
                break
            out_path = Path(outputs[idx])
            idx += 1
            if str(out_path) == "SKIP":
                continue
            x0 = int(round(c * cw)) + args.inset
            y0 = int(round(r * ch)) + args.inset
            x1 = int(round((c + 1) * cw)) - args.inset
            y1 = int(round((r + 1) * ch)) - args.inset
            cell = src.crop((x0, y0, x1, y1))
            if args.chroma:
                cell = remove_chroma_floodfill(cell)
                out = trim_and_fit(cell, args.cell_w, args.cell_h, pad_ratio=args.pad, anchor_bottom=args.anchor_bottom)
            else:
                out = cell.convert("RGB" if args.rgb else "RGBA").resize((args.cell_w, args.cell_h), Image.Resampling.LANCZOS)
            save_image(out, out_path, quality=args.quality)


def main():
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)

    p_logo = sub.add_parser("logo")
    p_logo.add_argument("input")
    p_logo.add_argument("output")
    p_logo.add_argument("--width", type=int, default=1200)
    p_logo.add_argument("--favicon", action="store_true")

    p_s = sub.add_parser("single")
    p_s.add_argument("input")
    p_s.add_argument("output")
    p_s.add_argument("--width", type=int, required=True)
    p_s.add_argument("--height", type=int, required=True)
    p_s.add_argument("--chroma", action="store_true")
    p_s.add_argument("--rgb", action="store_true")
    p_s.add_argument("--pad", type=float, default=0.05)
    p_s.add_argument("--anchor-bottom", action="store_true")
    p_s.add_argument("--quality", type=int, default=90)

    p_g = sub.add_parser("grid")
    p_g.add_argument("input")
    p_g.add_argument("--cols", type=int, required=True)
    p_g.add_argument("--rows", type=int, required=True)
    p_g.add_argument("--cell-w", type=int, required=True)
    p_g.add_argument("--cell-h", type=int, required=True)
    p_g.add_argument("--inset", type=int, default=12)
    p_g.add_argument("--chroma", action="store_true")
    p_g.add_argument("--rgb", action="store_true")
    p_g.add_argument("--pad", type=float, default=0.06)
    p_g.add_argument("--anchor-bottom", action="store_true")
    p_g.add_argument("--quality", type=int, default=90)
    p_g.add_argument("outputs", nargs="+")

    args = ap.parse_args()
    if args.cmd == "logo":
        cmd_logo(args)
    elif args.cmd == "single":
        cmd_single(args)
    elif args.cmd == "grid":
        cmd_grid(args)


if __name__ == "__main__":
    main()
