#!/usr/bin/env python3
"""
Forge 26 Zelda-Chibi Diablo II Summon & Shapeshift Sprite Assets
from 7 Google Flow Nano Banana 3 multi-row chroma-key (#00FF00) sheets:
  - 6 sheets x (4 cols x 4 rows) = 24 units
  - 1 sheet  x (4 cols x 2 rows) =  2 units
Total = 26 units (2 Druid Shapeshift Forms + 24 Summons/Turrets).

Outputs per key:
  - public/dia-assets/summon-sheets/<key>.png : 1024x256 (256x256 x 4 frames [Idle, WalkA, WalkB, Attack])
  - public/dia-assets/combat/<key>.png        : 256x256 (Frame 0 Idle static cutout)
"""

import argparse
from collections import deque
from pathlib import Path
from typing import Dict, List, Tuple
import numpy as np
from PIL import Image


SHEET_SPECS: List[Tuple[str, int, List[str]]] = [
    (
        "sheet1.jpg",
        4,
        [
            "hero_dru_werewolf",
            "hero_dru_werebear",
            "sum_dru_spirit_wolf",
            "sum_dru_dire_wolf",
        ],
    ),
    (
        "sheet2.jpg",
        4,
        [
            "sum_dru_grizzly",
            "sum_dru_raven",
            "sum_dru_oak_sage",
            "sum_dru_vine",
        ],
    ),
    (
        "sheet3.jpg",
        4,
        [
            "sum_nec_skeleton",
            "sum_nec_mage",
            "sum_nec_revive",
            "sum_ama_valkyrie",
        ],
    ),
    (
        "sheet4.jpg",
        4,
        [
            "sum_nec_clay_golem",
            "sum_nec_blood_golem",
            "sum_nec_iron_golem",
            "sum_nec_fire_golem",
        ],
    ),
    (
        "sheet5.jpg",
        4,
        [
            "sum_ama_decoy",
            "sum_asn_shadow",
            "sum_asn_lightning_trap",
            "sum_asn_fire_trap",
        ],
    ),
    (
        "sheet6.jpg",
        4,
        [
            "sum_asn_death_trap",
            "sum_sor_hydra",
            "sum_war_goatman",
            "sum_war_tainted",
        ],
    ),
    (
        "sheet7.jpg",
        2,
        [
            "sum_war_defiler",
            "sum_war_bound_demon",
        ],
    ),
]


def is_edge_chroma(r: np.ndarray, g: np.ndarray, b: np.ndarray) -> np.ndarray:
    max_rb = np.maximum(r, b)
    return (
        ((g > 135) & ((g - max_rb) > 38))
        | ((g > 175) & ((g - max_rb) > 22) & (r < 145) & (b < 145))
    )


def is_pure_interior_chroma(r: np.ndarray, g: np.ndarray, b: np.ndarray) -> np.ndarray:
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

    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


def find_split_boundaries(alpha_mask: np.ndarray, count: int, axis: int) -> List[int]:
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
        window = proj[lo : hi + 1]
        min_val = int(window.min())
        min_indices = np.where(window <= min_val + 2)[0]
        best_rel = int(min_indices[np.argmin(np.abs((lo + min_indices) - ideal))])
        bounds.append(lo + best_rel)
    bounds.append(size)
    return bounds


def resolve_raw_file(raw_dir: Path, base_name: str) -> Path:
    stem = Path(base_name).stem
    for ext in (".png", ".jpg", ".jpeg", ".webp"):
        p = raw_dir / f"{stem}{ext}"
        if p.exists():
            return p
    raise FileNotFoundError(f"Missing {stem}.* in {raw_dir}")


def process_sheet(
    raw_path: Path,
    keys: List[str],
    sheets_out: Path,
    combat_out: Path,
    cell_size: int = 256,
) -> None:
    img = Image.open(raw_path)
    clean = remove_chroma_floodfill(img)
    arr = np.array(clean)
    alpha = arr[:, :, 3] > 24

    rows = len(keys)
    cols = 4
    row_bounds = find_split_boundaries(alpha, rows, axis=0)
    col_bounds = find_split_boundaries(alpha, cols, axis=1)

    for r_idx, key in enumerate(keys):
        y0, y1 = row_bounds[r_idx], row_bounds[r_idx + 1]
        row_cells = []
        max_w = 1
        max_h = 1

        for c_idx in range(cols):
            x0, x1 = col_bounds[c_idx], col_bounds[c_idx + 1]
            sub = clean.crop((x0, y0, x1, y1))
            s_arr = np.array(sub)
            s_alpha = s_arr[:, :, 3] > 24
            sys, sxs = np.where(s_alpha)
            if len(sxs) == 0:
                row_cells.append((c_idx, Image.new("RGBA", (1, 1), (0, 0, 0, 0)), 1, 1))
                continue
            bx0, bx1 = int(sxs.min()), int(sxs.max()) + 1
            by0, by1 = int(sys.min()), int(sys.max()) + 1
            tight = sub.crop((bx0, by0, bx1, by1))
            tw, th = tight.size
            max_w = max(max_w, tw)
            max_h = max(max_h, th)
            row_cells.append((c_idx, tight, tw, th))

        usable = cell_size - 28
        scale = min(usable / max_w, usable / max_h)
        strip = Image.new("RGBA", (cols * cell_size, cell_size), (0, 0, 0, 0))
        baseline_y = cell_size - 12

        idle_cell = Image.new("RGBA", (cell_size, cell_size), (0, 0, 0, 0))

        for c_idx, tight, tw, th in row_cells:
            if tw <= 1 and th <= 1:
                continue
            nw = max(1, int(round(tw * scale)))
            nh = max(1, int(round(th * scale)))
            resized = tight.resize((nw, nh), Image.Resampling.LANCZOS)
            dst_x = c_idx * cell_size + (cell_size - nw) // 2
            dst_y = max(8, baseline_y - nh)
            strip.paste(resized, (dst_x, dst_y), resized)
            if c_idx == 0:
                idle_cell.paste(resized, ((cell_size - nw) // 2, dst_y), resized)

        sheets_out.mkdir(parents=True, exist_ok=True)
        combat_out.mkdir(parents=True, exist_ok=True)
        strip_path = sheets_out / f"{key}.png"
        combat_path = combat_out / f"{key}.png"
        strip.save(strip_path, "PNG", optimize=True)
        idle_cell.save(combat_path, "PNG", optimize=True)
        print(f"Forged {key}: sheet={strip.size}, icon={idle_cell.size}, scale={scale:.3f}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--raw-dir", required=True)
    parser.add_argument("--sheets-out", default="public/dia-assets/summon-sheets")
    parser.add_argument("--combat-out", default="public/dia-assets/combat")
    args = parser.parse_args()

    raw_dir = Path(args.raw_dir)
    sheets_out = Path(args.sheets_out)
    combat_out = Path(args.combat_out)

    for fname, _, keys in SHEET_SPECS:
        raw_path = resolve_raw_file(raw_dir, fname)
        process_sheet(raw_path, keys, sheets_out, combat_out)


if __name__ == "__main__":
    main()
