#!/usr/bin/env python3
"""
Post-process 7 Google Flow (Nano Banana 3, 2K) sheets from output/tower_novel_raw/ into:
  1) 16 seamless 512x512 RGB WebP floor tiles under public/quest-assets/arena/ep_tiles/
  2) 10 Zelda-chibi 2048x768 (8x3, 256x256/cell) RGBA WebP monster sprite sheets under
     public/quest-assets/snshero/hd-sprites/

Usage:
  /usr/bin/python3 scripts/forge_novel_tower_assets.py
"""

from __future__ import annotations

from collections import deque
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = ROOT / "output" / "tower_novel_raw"
TILES_OUT = ROOT / "public" / "quest-assets" / "arena" / "ep_tiles"
SPRITES_OUT = ROOT / "public" / "quest-assets" / "snshero" / "hd-sprites"
PREVIEW_OUT = ROOT / "output" / "tower_novel_raw" / "preview"

TILE_SHEETS: Dict[str, List[str]] = {
    "tile_sheet_1.jpg": [
        "ep_tile_snow_bridge",
        "ep_tile_harbor_dock",
        "ep_tile_ice_riverbank",
        "ep_tile_starlight_shrine",
    ],
    "tile_sheet_2.jpg": [
        "ep_tile_obsidian_cliff",
        "ep_tile_pegasus_valley",
        "ep_tile_red_palace",
        "ep_tile_lava_prison",
    ],
    "tile_sheet_3.jpg": [
        "ep_tile_cedar_forest",
        "ep_tile_mist_lake",
        "ep_tile_wind_isle",
        "ep_tile_dark_sanctum",
    ],
    "tile_sheet_4.jpg": [
        "ep_tile_venom_marsh",
        "ep_tile_sand_river",
        "ep_tile_willow_dream",
        "ep_tile_abyss_citadel",
    ],
}

MONSTER_SHEETS: List[Tuple[str, int, List[str]]] = [
    (
        "mob_sheet_a.jpg",
        4,
        [
            "redglass_lancer",
            "obsidian_crystal_golem",
            "redhorse_raider",
            "necrotic_viper",
        ],
    ),
    (
        "mob_sheet_b.jpg",
        4,
        [
            "lake_serpent",
            "sand_goblin",
            "willow_wraith",
            "iron_hound",
        ],
    ),
    (
        "mob_sheet_c.jpg",
        2,
        [
            "bone_drake",
            "blood_knight",
        ],
    ),
]


def make_seamless_tile(quad: Image.Image, target_size: int = 512, blend_px: int = 24) -> Image.Image:
    """Resize quadrant with gentle opposite-edge toroidal feather so 512x512 tiles loop cleanly."""
    # Trim 1.2% margin around edges to avoid any faint divider residue
    qw, qh = quad.size
    mx = max(6, int(round(qw * 0.012)))
    my = max(6, int(round(qh * 0.012)))
    cropped = quad.crop((mx, my, qw - mx, qh - my)).convert("RGB")
    ext = blend_px
    padded_size = target_size + ext * 2
    img_big = cropped.resize((padded_size, padded_size), Image.Resampling.LANCZOS)
    arr = np.array(img_big, dtype=np.float32)

    # Extract core [ext : ext+target_size] and wrap opposite overscan strips linearly
    core = arr[ext : ext + target_size, ext : ext + target_size].copy()
    left_over = arr[ext : ext + target_size, :ext]
    right_over = arr[ext : ext + target_size, ext + target_size :]
    for i in range(ext):
        # Smooth ramp across left (i=0..ext-1) & right (target_size-ext..target_size-1)
        alpha = 0.5 * (i / float(ext))  # 0 at seam -> 0.5 further inside? Wait:
        # At i=0 (seam edge): 0.5 * core[0] + 0.5 * right_over[-1-?] -> guarantee seam match!
        w_self = 0.5 + 0.5 * (i / float(ext))  # 0.5 at edge -> 1.0 at interior
        w_opp = 1.0 - w_self
        # Left edge blends with right overscan; right edge blends with left overscan
        # Specifically match out[:, 0] == 0.5*core[:, 0] + 0.5*core[:, -1]
        core[:, i] = w_self * core[:, i] + w_opp * arr[ext : ext + target_size, ext + target_size - ext + i]
    # Re-run exact symmetric horizontal wrap using original core snapshot
    orig = arr[ext : ext + target_size, ext : ext + target_size].copy()
    core = orig.copy()
    for i in range(ext):
        t = (i + 0.5) / float(ext)  # 0..1 from outer edge inward
        w_self = 0.5 + 0.5 * t
        w_opp = 1.0 - w_self
        # Wrap opposite edge smoothly so edge x=0 matches x=target_size-1
        core[:, i] = w_self * orig[:, i] + w_opp * orig[:, target_size - 1 - i]
        core[:, target_size - 1 - i] = w_self * orig[:, target_size - 1 - i] + w_opp * orig[:, i]

    orig_h = core.copy()
    for j in range(ext):
        t = (j + 0.5) / float(ext)
        w_self = 0.5 + 0.5 * t
        w_opp = 1.0 - w_self
        core[j, :] = w_self * orig_h[j, :] + w_opp * orig_h[target_size - 1 - j, :]
        core[target_size - 1 - j, :] = w_self * orig_h[target_size - 1 - j, :] + w_opp * orig_h[j, :]

    return Image.fromarray(np.clip(core, 0, 255).astype(np.uint8), mode="RGB")


def process_tiles() -> List[Path]:
    TILES_OUT.mkdir(parents=True, exist_ok=True)
    PREVIEW_OUT.mkdir(parents=True, exist_ok=True)
    written: List[Path] = []

    for fname, names in TILE_SHEETS.items():
        src = RAW_DIR / fname
        if not src.exists():
            raise FileNotFoundError(f"Missing tile sheet: {src}")
        img = Image.open(src).convert("RGB")
        w, h = img.size
        hw, hh = w // 2, h // 2
        quads = [
            img.crop((0, 0, hw, hh)),
            img.crop((hw, 0, w, hh)),
            img.crop((0, hh, hw, h)),
            img.crop((hw, hh, w, h)),
        ]
        for tile_name, quad in zip(names, quads):
            tile = make_seamless_tile(quad, target_size=512, blend_px=20)
            out_path = TILES_OUT / f"{tile_name}.webp"
            tile.save(out_path, "WEBP", quality=86, method=6)
            written.append(out_path)
            print(f"Forged tile: {out_path.name} ({tile.size})")

    # Save a 2x2 tiled seamless check preview of snow_bridge and red_palace
    sample = Image.open(TILES_OUT / "ep_tile_snow_bridge.webp")
    grid_prev = Image.new("RGB", (1024, 1024))
    for r in range(2):
        for c in range(2):
            grid_prev.paste(sample, (c * 512, r * 512))
    grid_prev.save(PREVIEW_OUT / "tile_seamless_check.jpg", quality=88)
    return written


def is_edge_chroma(r: np.ndarray, g: np.ndarray, b: np.ndarray) -> np.ndarray:
    max_rb = np.maximum(r, b)
    return (
        ((g > 135) & ((g - max_rb) > 38))
        | ((g > 175) & ((g - max_rb) > 22) & (r < 145) & (b < 145))
    )


def is_pure_interior_chroma(r: np.ndarray, g: np.ndarray, b: np.ndarray) -> np.ndarray:
    # Ultra-strict pure #00FF00 interior gaps (legs/tails/weapons) while keeping emerald/olive skin intact
    return (g > 230) & (r < 28) & (b < 32)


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

    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def find_split_boundaries(alpha_mask: np.ndarray, count: int, axis: int) -> List[int]:
    size = alpha_mask.shape[1] if axis == 1 else alpha_mask.shape[0]
    proj = alpha_mask.sum(axis=0 if axis == 1 else 1)
    bounds = [0]
    for i in range(1, count):
        ideal = int(round(i * size / count))
        radius = max(12, int(size / (count * 3.5)))
        lo = max(bounds[-1] + 10, ideal - radius)
        hi = min(size - 10, ideal + radius)
        if lo >= hi:
            bounds.append(ideal)
            continue
        window = proj[lo : hi + 1]
        min_val = int(window.min())
        min_indices = np.where(window <= min_val + 2)[0]
        best_rel = int(min_indices[np.argmin(np.abs((lo + min_indices) - ideal))])
        bounds.append(lo + best_rel)
    bounds.append(size)
    return bounds


def render_pose_cell(
    tight: Image.Image,
    scale: float,
    cell_size: int = 256,
    baseline_y: int = 242,
    dx: int = 0,
    dy: int = 0,
    sx: float = 1.0,
    sy: float = 1.0,
) -> Image.Image:
    tw, th = tight.size
    nw = max(1, int(round(tw * scale * sx)))
    nh = max(1, int(round(th * scale * sy)))
    resized = tight.resize((nw, nh), Image.Resampling.LANCZOS)
    cell = Image.new("RGBA", (cell_size, cell_size), (0, 0, 0, 0))
    px = max(2, min(cell_size - nw - 2, (cell_size - nw) // 2 + dx))
    py = max(4, min(cell_size - nh - 2, baseline_y - nh + dy))
    cell.paste(resized, (px, py), resized)
    return cell


def process_monsters() -> List[Path]:
    SPRITES_OUT.mkdir(parents=True, exist_ok=True)
    written: List[Path] = []
    cell_size = 256

    for fname, expected_rows, keys in MONSTER_SHEETS:
        src = RAW_DIR / fname
        if not src.exists():
            raise FileNotFoundError(f"Missing monster sheet: {src}")
        img = Image.open(src)
        clean = remove_chroma_floodfill(img)
        arr = np.array(clean)
        alpha = arr[:, :, 3] > 24

        row_bounds = find_split_boundaries(alpha, expected_rows, axis=0)
        col_bounds = find_split_boundaries(alpha, 4, axis=1)

        for r_idx, key in enumerate(keys):
            y0, y1 = row_bounds[r_idx], row_bounds[r_idx + 1]
            poses: List[Image.Image] = []
            max_w, max_h = 1, 1

            for c_idx in range(4):
                x0, x1 = col_bounds[c_idx], col_bounds[c_idx + 1]
                sub = clean.crop((x0, y0, x1, y1))
                s_arr = np.array(sub)
                s_alpha = s_arr[:, :, 3] > 24
                sys, sxs = np.where(s_alpha)
                if len(sxs) == 0:
                    poses.append(Image.new("RGBA", (1, 1), (0, 0, 0, 0)))
                    continue
                bx0, bx1 = int(sxs.min()), int(sxs.max()) + 1
                by0, by1 = int(sys.min()), int(sys.max()) + 1
                tight = sub.crop((bx0, by0, bx1, by1))
                max_w = max(max_w, tight.width)
                max_h = max(max_h, tight.height)
                poses.append(tight)

            usable = cell_size - 28
            scale = min(usable / max_w, usable / max_h)
            f_idle, f_walk_a, f_walk_b, f_atk = poses

            # Build 2048x768 (8 cols x 3 rows): Row 0 = Walk, Row 1 = Attack, Row 2 = Idle
            sheet = Image.new("RGBA", (cell_size * 8, cell_size * 3), (0, 0, 0, 0))

            walk_seq = [
                (f_walk_a, 0, -2, 1.0, 1.0),
                (f_walk_a, 3, -5, 1.0, 1.01),
                (f_idle, 2, -2, 1.0, 0.99),
                (f_walk_b, 0, -5, 1.0, 1.01),
                (f_walk_b, -2, -2, 1.0, 1.0),
                (f_walk_b, 0, -5, 1.0, 1.01),
                (f_idle, -2, -2, 1.0, 0.99),
                (f_walk_a, 0, -5, 1.0, 1.01),
            ]
            atk_seq = [
                (f_idle, -4, 0, 0.98, 1.02),
                (f_walk_a, 2, -2, 1.0, 1.0),
                (f_atk, -4, -3, 0.98, 1.02),
                (f_atk, 8, -2, 1.04, 0.99),
                (f_atk, 10, 0, 1.05, 0.98),
                (f_atk, 4, 0, 1.02, 1.0),
                (f_walk_b, 0, -2, 1.0, 1.0),
                (f_idle, 0, 0, 1.0, 1.0),
            ]
            idle_seq = [
                (f_idle, 0, 0, 1.0, 1.0),
                (f_idle, 0, 0, 1.01, 0.99),
                (f_idle, 0, 0, 1.02, 0.98),
                (f_idle, 0, 0, 1.025, 0.975),
                (f_idle, 0, 0, 1.02, 0.98),
                (f_idle, 0, 0, 1.01, 0.99),
                (f_idle, 0, 0, 1.0, 1.0),
                (f_idle, 0, 0, 0.995, 1.005),
            ]

            for r_row, seq in enumerate([walk_seq, atk_seq, idle_seq]):
                for c_col, (pose_img, dx, dy, sx, sy) in enumerate(seq):
                    cell = render_pose_cell(
                        pose_img,
                        scale=scale,
                        cell_size=cell_size,
                        baseline_y=242,
                        dx=dx,
                        dy=dy,
                        sx=sx,
                        sy=sy,
                    )
                    sheet.paste(cell, (c_col * cell_size, r_row * cell_size), cell)

            out_path = SPRITES_OUT / f"{key}_8x3.webp"
            sheet.save(out_path, "WEBP", lossless=False, quality=90, method=6)
            written.append(out_path)
            print(f"Forged monster 8x3: {out_path.name} ({sheet.size}, scale={scale:.3f})")

    return written


def main() -> None:
    tiles = process_tiles()
    monsters = process_monsters()
    print(f"DONE: {len(tiles)} floor tiles + {len(monsters)} monster 8x3 sheets forged.")


if __name__ == "__main__":
    main()
