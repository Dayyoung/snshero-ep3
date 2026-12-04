#!/usr/bin/env python3
"""
agent-sprite-forge style deterministic sprite processor for /quest:
  1. Updates public/quest-assets/webtoon/actors/*.webp with full-body webtoon illustrations
     (replacing all 8 waist-up boss busts + upgrading Kadan/Celia/Ignis).
  2. Performs chroma-key matting + edge green-despill + 4x2 grid slicing +
     foot-baseline & center-of-mass stabilization on AI-forged 4x2 sheets
     (Kadan 7 armors + coder, Celia, Ignis, Grimli, Scarecrow, Crimson Raider, Abyssal Lucian).
  3. Synthesizes articulated 4x2 multi-frame walk/idle/attack sheets for all remaining
     full-body actors in public/quest-assets/webtoon/actors/*.webp.
  4. Outputs public/quest-assets/webtoon/sheets/*.webp (1024x512, 256x256 cells)
     and public/quest-assets/webtoon/sheets-meta.json.
"""
from __future__ import annotations

import json
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageOps

ROOT = Path(__file__).resolve().parents[1]
ORIG = ROOT / "scripts" / "quest_actor_originals"
FULLBODY_DIR = ORIG / "fullbody"
SHEETS_RAW_DIR = ORIG / "sheets_raw"
WEBTOON = ROOT / "public" / "quest-assets" / "webtoon"
ACTORS_OUT = WEBTOON / "actors"
SHEETS_OUT = WEBTOON / "sheets"
SHEETS_META_OUT = WEBTOON / "sheets-meta.json"

FRAME_W, FRAME_H = 256, 256
COLS, ROWS = 4, 2
FOOT_Y = 248
ACTOR_MAX_EDGE = 320
ACTOR_PAD = 2

KADAN_ARMORS: dict[str, str | None] = {
    "clotharmor": None,
    "coder": None,
    "leatherarmor": "#af784d",
    "mailarmor": "#6a9dc1",
    "platearmor": "#b1b9c5",
    "redarmor": "#ba485b",
    "goldenarmor": "#daab51",
    "firefox": "#f68c39",
}

AI_SHEET_SOURCES = {
    "kadan": "kadan.png",
    "companion_celia": "companion_celia.png",
    "companion_ignis": "companion_ignis.png",
    "companion_grimli": "companion_grimli.png",
    "scarecrow": "scarecrow.png",
    "crimsonraider": "crimsonraider.png",
    "abyssal_lucian": "abyssal_lucian.png",
}


def remove_chroma_green(im: Image.Image) -> Image.Image:
    """
    Deterministic chroma-key removal + border green despill.
    Protects internal character colors (like Celia's mint hair/emerald staff)
    by keying via:
      1) border flood-fill on green-dominant pixels, AND
      2) enclosed neon-green pockets (high G, very low R/B, bright neon).
    """
    arr = np.array(im.convert("RGBA"), dtype=np.int16)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # Broad green-key candidate for flood-fill from image borders
    broad_green = (g > 130) & ((g - np.maximum(r, b)) > 40) & (r < 140) & (b < 140)
    # Strict neon-green candidate for enclosed holes (between legs/arms)
    # Celia's mint hair has B ~ 130..180 and G - B < 65; neon key has G > 175 and G - max(R,B) > 95
    neon_hole = (g > 170) & ((g - np.maximum(r, b)) > 92) & (r < 95) & (b < 95)

    bg_mask = neon_hole.copy()
    visited = bg_mask.copy()
    q: deque[tuple[int, int]] = deque()

    for x in range(w):
        for y in (0, h - 1):
            if broad_green[y, x] and not visited[y, x]:
                visited[y, x] = True
                bg_mask[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if broad_green[y, x] and not visited[y, x]:
                visited[y, x] = True
                bg_mask[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and broad_green[ny, nx]:
                visited[ny, nx] = True
                bg_mask[ny, nx] = True
                q.append((ny, nx))

    alpha = arr[:, :, 3].copy()
    alpha[bg_mask] = 0

    # Find 1-2px fringe around bg_mask for green despill + soft alpha
    dilated = bg_mask.copy()
    for _ in range(2):
        up = np.pad(dilated[:-1, :], ((1, 0), (0, 0)), constant_values=False)
        dn = np.pad(dilated[1:, :], ((0, 1), (0, 0)), constant_values=False)
        lt = np.pad(dilated[:, :-1], ((0, 0), (1, 0)), constant_values=False)
        rt = np.pad(dilated[:, 1:], ((0, 0), (0, 1)), constant_values=False)
        dilated = dilated | up | dn | lt | rt

    fringe = dilated & (~bg_mask)
    green_excess = g - np.maximum(r, b)
    despill = fringe & (green_excess > 8)
    arr[:, :, 1][despill] = np.maximum(r, b)[despill]

    # Soften anti-aliased neon fringe pixels adjacent to transparent background
    semi = fringe & (green_excess > 48)
    alpha[semi] = np.clip(alpha[semi] - (green_excess[semi] - 40) * 3, 0, 255)

    arr[:, :, 3] = np.where(alpha < 16, 0, alpha)
    return Image.fromarray(arr.astype(np.uint8), mode="RGBA")


def tint_kadan_armor_rgba(image: Image.Image, color_hex: str) -> Image.Image:
    """Apply subtle armor color shift onto Kadan's dark slate-navy tunic/greaves while preserving skin, hair, scarf, sword, and snowflake shield."""
    arr = np.array(image.convert("RGBA"), dtype=np.float32)
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]

    # Kadan's dark navy/slate tunic & greaves: cool hue (b >= r + 3), low-mid luminance, opaque, excluding bright cyan sword/snowflake (g > 150 or b > 175)
    armor_mask = (
        (a > 128)
        & ((b - r) >= 3)
        & (r < 110)
        & (g < 125)
        & (b < 155)
    )
    h_hex = color_hex.lstrip("#")
    tr, tg, tb = int(h_hex[0:2], 16) / 255.0, int(h_hex[2:4], 16) / 255.0, int(h_hex[4:6], 16) / 255.0
    lum = (0.299 * r + 0.587 * g + 0.114 * b)
    boost = np.clip(lum * 1.45 + 18, 0, 255)

    nr = np.where(armor_mask, boost * tr, r)
    ng = np.where(armor_mask, boost * tg, g)
    nb = np.where(armor_mask, boost * tb, b)

    out = np.stack([nr, ng, nb, a], axis=-1).clip(0, 255).astype(np.uint8)
    return Image.fromarray(out, mode="RGBA")


def trim_and_save_actor(im: Image.Image, out_path: Path) -> None:
    bbox = im.getchannel("A").getbbox()
    if not bbox:
        raise ValueError(f"Empty alpha for {out_path}")
    cropped = im.crop(bbox)
    scale = (ACTOR_MAX_EDGE - 2 * ACTOR_PAD) / max(cropped.size)
    resized = cropped.resize((max(1, round(cropped.width * scale)), max(1, round(cropped.height * scale))), Image.Resampling.LANCZOS)
    resized.putalpha(resized.getchannel("A").point(lambda v: v if v >= 14 else 0))
    final = ImageOps.expand(resized.crop(resized.getchannel("A").getbbox()), ACTOR_PAD)
    final.save(out_path, format="WEBP", quality=88, method=6)


def update_fullbody_actors() -> None:
    for png in sorted(FULLBODY_DIR.glob("*.png")):
        key = png.stem
        matted = remove_chroma_green(Image.open(png))
        if key == "kadan":
            for armor_id, tint in KADAN_ARMORS.items():
                variant = tint_kadan_armor_rgba(matted, tint) if tint else matted
                trim_and_save_actor(variant, ACTORS_OUT / f"{armor_id}.webp")
        else:
            trim_and_save_actor(matted, ACTORS_OUT / f"{key}.webp")

    # Audit zero waist-up flat-bottom busts remain
    busts = []
    for f in sorted(ACTORS_OUT.glob("*.webp")):
        im = Image.open(f)
        w, h = im.size
        a = im.getchannel("A")
        bot_row = [a.getpixel((x, h - 3)) for x in range(w)]
        bot_fill = sum(1 for v in bot_row if v > 128) / w
        if bot_fill > 0.35:
            busts.append((f.name, round(bot_fill, 2)))
    if busts:
        raise RuntimeError(f"Flat-bottom bust actors still present: {busts}")
    print("Full-body actor audit passed: 0 flat-bottom busts in actors/")


def normalize_cell_to_frame(
    cell_rgba: Image.Image,
    ref_scale: float | None = None,
    x_offset: int = 0,
    y_offset: int = 0,
) -> tuple[Image.Image, float]:
    alpha = cell_rgba.getchannel("A")
    bbox = alpha.getbbox()
    if not bbox:
        return Image.new("RGBA", (FRAME_W, FRAME_H), (0, 0, 0, 0)), 1.0
    crop = cell_rgba.crop(bbox)
    cw, ch = crop.size
    max_w, max_h = FRAME_W - 16, FOOT_Y - 10
    if ref_scale is None:
        scale = min(max_w / cw, max_h / ch)
    else:
        scale = min(ref_scale, max_w / cw, max_h / ch)
    nw, nh = max(1, round(cw * scale)), max(1, round(ch * scale))
    resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)

    # Center horizontally by alpha center-of-mass, clamped so sprite stays inside cell
    ra = np.array(resized.getchannel("A"), dtype=np.float32)
    xs = np.arange(nw, dtype=np.float32)[None, :]
    mass = float(ra.sum())
    com_x = float((ra * xs).sum() / mass) if mass > 0 else nw / 2.0
    dx = round(FRAME_W / 2 - com_x) + x_offset
    dx = max(4, min(FRAME_W - nw - 4, dx))
    dy = max(4, min(FRAME_H - nh - 2, FOOT_Y - nh + y_offset))

    frame = Image.new("RGBA", (FRAME_W, FRAME_H), (0, 0, 0, 0))
    frame.paste(resized, (dx, dy), resized)
    return frame, scale


def strip_edge_slivers(cell_rgba: Image.Image, pad_px: int = 8) -> Image.Image:
    """Remove tiny disconnected neighbor fragments touching the left/right cut edge."""
    arr = np.array(cell_rgba, dtype=np.uint8)
    a = arr[:, :, 3] > 24
    h, w = a.shape
    visited = np.zeros_like(a, dtype=bool)
    comps: list[tuple[int, bool, list[tuple[int, int]]]] = []
    for y in range(h):
        for x in range(w):
            if a[y, x] and not visited[y, x]:
                q: deque[tuple[int, int]] = deque([(y, x)])
                visited[y, x] = True
                pts: list[tuple[int, int]] = []
                touches_lr = False
                while q:
                    cy, cx = q.popleft()
                    pts.append((cy, cx))
                    if cx < pad_px or cx >= w - pad_px:
                        touches_lr = True
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h and 0 <= nx < w and a[ny, nx] and not visited[ny, nx]:
                            visited[ny, nx] = True
                            q.append((ny, nx))
                comps.append((len(pts), touches_lr, pts))
    if not comps:
        return cell_rgba
    max_area = max(c[0] for c in comps)
    for area, touches_lr, pts in comps:
        if touches_lr and area < max_area * 0.12:
            for cy, cx in pts:
                arr[cy, cx, 3] = 0
    return Image.fromarray(arr)


def process_ai_sheet(raw_path: Path) -> Image.Image:
    raw = Image.open(raw_path).convert("RGBA")
    matted_full = remove_chroma_green(raw)
    rw, rh = matted_full.size
    a_full = np.array(matted_full.getchannel("A"), dtype=np.int32)

    # Find minimum-alpha horizontal split near rh // 2
    row_mid = rh // 2
    row_scores = a_full[row_mid - 25 : row_mid + 26, :].sum(axis=1)
    y_split = (row_mid - 25) + int(np.argmin(row_scores))
    y_bounds = [(0, y_split), (y_split, rh)]

    # Per row, find minimum-alpha vertical seam around each 1/4 boundary so outstretched swords/hammers stay intact!
    cells: list[Image.Image] = []
    for y0, y1 in y_bounds:
        row_a = a_full[y0:y1, :]
        cuts = [0]
        for k in range(1, COLS):
            approx = (rw * k) // COLS
            lo, hi = max(1, approx - 65), min(rw - 1, approx + 65)
            col_scores = row_a[:, lo:hi].sum(axis=0)
            cuts.append(lo + int(np.argmin(col_scores)))
        cuts.append(rw)
        for c in range(COLS):
            sub = matted_full.crop((cuts[c], y0, cuts[c + 1], y1))
            cells.append(strip_edge_slivers(sub))

    # Compute uniform reference scale from idle frames (cells 4, 5) or median walk height so character height stays consistent across frames
    heights = []
    for idx in (0, 1, 2, 3, 4, 5):
        bb = cells[idx].getchannel("A").getbbox()
        if bb:
            heights.append(bb[3] - bb[1])
    med_h = sorted(heights)[len(heights) // 2] if heights else 300
    ref_scale = (FOOT_Y - 24) / max(1, med_h)

    sheet = Image.new("RGBA", (FRAME_W * COLS, FRAME_H * ROWS), (0, 0, 0, 0))
    for i, cell in enumerate(cells):
        fr, _ = normalize_cell_to_frame(cell, ref_scale=ref_scale)
        col, row = i % COLS, i // COLS
        sheet.paste(fr, (col * FRAME_W, row * FRAME_H))
    return sheet


def synthesize_articulated_sheet(actor_webp: Path) -> Image.Image:
    """
    Synthesize a smooth 4x2 whole-body articulated sprite sheet without slicing upper/lower body:
      Row 0 (walk): 4 frames with C1-continuous smoothstep lower-body stride + whole-body hop/tilt
      Row 1 cols 0-1 (idle): gentle breathing squash-and-stretch
      Row 1 cols 2-3 (atk): windup pull-back & forward attack lunge
    """
    src = Image.open(actor_webp).convert("RGBA")
    sw, sh = src.size
    pad_x = 32
    padded = Image.new("RGBA", (sw + pad_x * 2, sh), (0, 0, 0, 0))
    padded.paste(src, (pad_x, 0), src)
    pw, ph = padded.size
    arr = np.array(padded, dtype=np.float32)

    waist_y = 0.50 * ph
    ys = np.arange(ph, dtype=np.float32)
    u = np.clip((ys - waist_y) / max(1.0, (ph - 1) - waist_y), 0.0, 1.0)
    w_smooth = u * u * (3.0 - 2.0 * u)
    x_grid = np.arange(pw, dtype=np.float32)[None, :]
    y_idx = np.arange(ph, dtype=np.int32)[:, None]

    def deform_pose(
        stride_px: float,
        bob_y: int,
        tilt_deg: float,
        scale_x: float = 1.0,
        scale_y: float = 1.0,
        lunge_x: int = 0,
    ) -> tuple[Image.Image, int, int]:
        if abs(stride_px) > 0.01:
            row_shift = stride_px * w_smooth - stride_px * 0.22 * (1.0 - w_smooth)
            sample_x = x_grid - row_shift[:, None]
            x0 = np.floor(sample_x).astype(np.int32)
            fx = sample_x - x0
            x0c = np.clip(x0, 0, pw - 1)
            x1c = np.clip(x0 + 1, 0, pw - 1)
            warped = arr[y_idx, x0c] * (1.0 - fx[:, :, None]) + arr[y_idx, x1c] * fx[:, :, None]
            pose_img = Image.fromarray(np.clip(warped, 0, 255).astype(np.uint8), mode="RGBA")
        else:
            pose_img = padded.copy()

        if abs(scale_x - 1.0) > 0.001 or abs(scale_y - 1.0) > 0.001:
            pose_img = pose_img.resize(
                (max(1, round(pw * scale_x)), max(1, round(ph * scale_y))),
                Image.Resampling.LANCZOS,
            )
        if abs(tilt_deg) > 0.05:
            pose_img = pose_img.rotate(tilt_deg, resample=Image.Resampling.BICUBIC, expand=True)
        return pose_img, lunge_x, bob_y

    poses = [
        # Row 0: Walk 4 frames (smooth stride + subtle hop)
        deform_pose(-10.0, -2, -2.2, 1.00, 1.00, 0),
        deform_pose(0.0, -6, 0.0, 0.99, 1.015, 0),
        deform_pose(+10.0, -2, +2.2, 1.00, 1.00, 0),
        deform_pose(0.0, -5, 0.0, 0.99, 1.010, 0),
        # Row 1: Idle 2 frames + Attack 2 frames
        deform_pose(0.0, 0, 0.0, 1.00, 1.00, 0),
        deform_pose(0.0, 0, 0.0, 1.015, 0.985, 0),
        deform_pose(-6.0, 1, +4.5, 1.02, 0.98, -8),
        deform_pose(+12.0, -1, -6.5, 1.03, 0.98, +14),
    ]

    ref_scale = (FOOT_Y - 26) / max(1, sh)
    sheet = Image.new("RGBA", (FRAME_W * COLS, FRAME_H * ROWS), (0, 0, 0, 0))
    for i, (pose_img, lx, by) in enumerate(poses):
        fr, _ = normalize_cell_to_frame(pose_img, ref_scale=ref_scale, x_offset=lx, y_offset=by)
        col, row = i % COLS, i // COLS
        sheet.paste(fr, (col * FRAME_W, row * FRAME_H))
    return sheet


def build_all_sheets() -> None:
    import sys

    SHEETS_OUT.mkdir(parents=True, exist_ok=True)
    meta: dict[str, dict] = {}
    base_spec = {
        "cols": COLS,
        "rows": ROWS,
        "frameW": FRAME_W,
        "frameH": FRAME_H,
        "walkRow": 0,
        "walkFrames": 4,
        "idleRow": 1,
        "idleStart": 0,
        "idleFrames": 2,
        "atkRow": 1,
        "atkStart": 2,
        "atkFrames": 2,
    }
    ai_only = "--ai-only" in sys.argv
    articulated_only = "--articulated-only" in sys.argv

    # 1. Process or preserve AI-forged 4x2 sheets
    ai_ids = set(KADAN_ARMORS.keys()) | set(AI_SHEET_SOURCES.keys()) - {"kadan"}
    if articulated_only:
        for aid in sorted(ai_ids):
            if (SHEETS_OUT / f"{aid}.webp").exists():
                meta[aid] = {**base_spec, "aiForged": True}
    else:
        kadan_sheet = process_ai_sheet(SHEETS_RAW_DIR / "kadan.png")
        for armor_id, tint in KADAN_ARMORS.items():
            s = tint_kadan_armor_rgba(kadan_sheet, tint) if tint else kadan_sheet
            s.save(SHEETS_OUT / f"{armor_id}.webp", format="WEBP", quality=86, method=4)
            meta[armor_id] = {**base_spec, "aiForged": True}

        for actor_id, fname in AI_SHEET_SOURCES.items():
            if actor_id == "kadan":
                continue
            s = process_ai_sheet(SHEETS_RAW_DIR / fname)
            s.save(SHEETS_OUT / f"{actor_id}.webp", format="WEBP", quality=86, method=4)
            meta[actor_id] = {**base_spec, "aiForged": True}

    # 2. Synthesize whole-body articulated 4x2 sheets for all remaining actors
    for actor_webp in sorted(ACTORS_OUT.glob("*.webp")):
        aid = actor_webp.stem
        if aid in meta:
            continue
        out_p = SHEETS_OUT / f"{aid}.webp"
        if not (ai_only and out_p.exists()):
            s = synthesize_articulated_sheet(actor_webp)
            s.save(out_p, format="WEBP", quality=85, method=4)
        meta[aid] = {**base_spec, "aiForged": False}

    SHEETS_META_OUT.write_text(json.dumps(meta, indent=2, sort_keys=True), encoding="utf-8")
    print(f"Forged {len(meta)} multi-frame 4x2 sprite sheets ({sum(1 for v in meta.values() if v['aiForged'])} AI-forged, {sum(1 for v in meta.values() if not v['aiForged'])} articulated).")


def main() -> None:
    import sys

    if "--articulated-only" not in sys.argv:
        update_fullbody_actors()
    build_all_sheets()


if __name__ == "__main__":
    main()
