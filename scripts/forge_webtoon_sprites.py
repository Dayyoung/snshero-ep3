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
    "hercul_spar": "hercul_spar.png",
    "aleksandar": "aleksandar.png",
    "gawain": "gawain.png",
    "villagegirl": "villagegirl.png",
    "guard": "guard.png",
    "ysela": "ysela.png",
    "beachnpc": "beachnpc.png",
    "king": "king.png",
    "sorcerer": "sorcerer.png",
    "agent": "agent.png",
    "portrait_lucian": "portrait_lucian.png",
    "priest": "priest.png",
}

SYNC_ACTOR_FROM_SHEET = {
    "hercul_spar",
    "gawain",
    "guard",
    "portrait_lucian",
    "priest",
    "companion_celia",
    "companion_ignis",
    "companion_grimli",
}


def strip_grid_lines(im: Image.Image) -> Image.Image:
    """
    Detect and erase straight dark/grey grid divider lines spanning full width/height
    or near 4x2 cell boundaries by turning them into pure #00FF00
    so chroma-key flood-fill removes both lines and enclosed green backgrounds cleanly.
    """
    arr = np.array(im.convert("RGB"), dtype=np.int16)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    is_neutral_line = (r < 120) & (g < 120) & (b < 120) & ((g - np.maximum(r, b)) < 35)

    row_ratio = is_neutral_line.mean(axis=1)
    col_ratio = is_neutral_line.mean(axis=0)

    # Genuine grid divider lines span almost the entire width/height (>90%) with minimal breaks
    row_mask = row_ratio > 0.90
    seam_y = h // 2
    row_mask[max(0, seam_y - 28) : min(h, seam_y + 29)] |= (
        row_ratio[max(0, seam_y - 28) : min(h, seam_y + 29)] > 0.86
    )

    col_mask = col_ratio > 0.90
    for k in range(1, COLS):
        sx = (w * k) // COLS
        col_mask[max(0, sx - 28) : min(w, sx + 29)] |= (
            col_ratio[max(0, sx - 28) : min(w, sx + 29)] > 0.86
        )

    for y in np.where(row_mask)[0]:
        y0, y1 = max(0, y - 2), min(h, y + 3)
        sub = arr[y0:y1, :, :]
        sub_line = (sub[:, :, 0] < 135) & (sub[:, :, 1] < 135) & (sub[:, :, 2] < 135) & (
            (sub[:, :, 1] - np.maximum(sub[:, :, 0], sub[:, :, 2])) < 40
        )
        arr[y0:y1, :, 0][sub_line] = 0
        arr[y0:y1, :, 1][sub_line] = 255
        arr[y0:y1, :, 2][sub_line] = 0

    for x in np.where(col_mask)[0]:
        x0, x1 = max(0, x - 2), min(w, x + 3)
        sub = arr[:, x0:x1, :]
        sub_line = (sub[:, :, 0] < 135) & (sub[:, :, 1] < 135) & (sub[:, :, 2] < 135) & (
            (sub[:, :, 1] - np.maximum(sub[:, :, 0], sub[:, :, 2])) < 40
        )
        arr[:, x0:x1, 0][sub_line] = 0
        arr[:, x0:x1, 1][sub_line] = 255
        arr[:, x0:x1, 2][sub_line] = 0

    return Image.fromarray(arr.astype(np.uint8), mode="RGB")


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

    print(f"Prepared full-body actors directory ({len(list(ACTORS_OUT.glob('*.webp')))} actors).")


def audit_no_busts() -> None:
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


def strip_edge_slivers(cell_rgba: Image.Image, pad_px: int = 16) -> Image.Image:
    """Remove tiny disconnected neighbor fragments or thin divider lines near left/right edges."""
    arr = np.array(cell_rgba, dtype=np.uint8)
    a = arr[:, :, 3] > 24
    h, w = a.shape
    visited = np.zeros_like(a, dtype=bool)
    comps: list[tuple[int, bool, int, list[tuple[int, int]]]] = []
    for y in range(h):
        for x in range(w):
            if a[y, x] and not visited[y, x]:
                q: deque[tuple[int, int]] = deque([(y, x)])
                visited[y, x] = True
                pts: list[tuple[int, int]] = []
                touches_lr = False
                min_x, max_x = x, x
                while q:
                    cy, cx = q.popleft()
                    pts.append((cy, cx))
                    if cx < min_x:
                        min_x = cx
                    if cx > max_x:
                        max_x = cx
                    if cx < pad_px or cx >= w - pad_px:
                        touches_lr = True
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h and 0 <= nx < w and a[ny, nx] and not visited[ny, nx]:
                            visited[ny, nx] = True
                            q.append((ny, nx))
                comps.append((len(pts), touches_lr, max_x - min_x + 1, pts))
    if not comps:
        return cell_rgba
    max_area = max(c[0] for c in comps)
    for area, touches_lr, x_span, pts in comps:
        min_px_x = min(c[1] for c in pts)
        max_px_x = max(c[1] for c in pts)
        near_edge = touches_lr or min_px_x < 48 or max_px_x >= w - 48
        is_thin_divider = near_edge and x_span <= 6 and area < max_area * 0.35
        is_small_sliver = touches_lr and area < max_area * 0.12
        if is_thin_divider or is_small_sliver:
            for cy, cx in pts:
                arr[cy, cx, 3] = 0
    return Image.fromarray(arr)


def process_ai_sheet(raw_path: Path, sync_actor_id: str | None = None) -> Image.Image:
    raw = strip_grid_lines(Image.open(raw_path))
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

    if sync_actor_id and len(cells) > 4:
        trim_and_save_actor(cells[4], ACTORS_OUT / f"{sync_actor_id}.webp")

    sheet = Image.new("RGBA", (FRAME_W * COLS, FRAME_H * ROWS), (0, 0, 0, 0))
    for i, cell in enumerate(cells):
        fr, _ = normalize_cell_to_frame(cell, ref_scale=ref_scale)
        col, row = i % COLS, i // COLS
        sheet.paste(fr, (col * FRAME_W, row * FRAME_H))
    return sheet


def synthesize_articulated_sheet(actor_webp: Path) -> Image.Image:
    """
    Synthesize a clean 4x2 whole-body sprite sheet WITHOUT horizontal waist shearing
    or upper/lower body separation. Every frame preserves full-body anatomy seamlessly
    using subtle walk bob/step-lean, idle breathing squash-stretch, and attack lunge.
    """
    src = Image.open(actor_webp).convert("RGBA")
    sw, sh = src.size
    pad_x = 32
    padded = Image.new("RGBA", (sw + pad_x * 2, sh), (0, 0, 0, 0))
    padded.paste(src, (pad_x, 0), src)
    pw, ph = padded.size

    def deform_pose(
        bob_y: int,
        tilt_deg: float,
        scale_x: float = 1.0,
        scale_y: float = 1.0,
        lunge_x: int = 0,
    ) -> tuple[Image.Image, int, int]:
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
        # Row 0: Walk 4 frames (smooth whole-body rhythmic stride hop & lean, zero torso tear)
        deform_pose(-2, -2.0, 1.00, 1.00, -3),
        deform_pose(-6, -0.5, 0.99, 1.015, 0),
        deform_pose(-2, +2.0, 1.00, 1.00, +3),
        deform_pose(-5, +0.5, 0.99, 1.010, 0),
        # Row 1: Idle 2 frames + Attack 2 frames
        deform_pose(0, 0.0, 1.00, 1.00, 0),
        deform_pose(0, 0.0, 1.015, 0.985, 0),
        deform_pose(1, +4.0, 1.02, 0.98, -7),
        deform_pose(-2, -6.0, 1.03, 0.98, +12),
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
    actor_ids = {p.stem for p in ACTORS_OUT.glob("*.webp")}

    # 1. Process all AI-forged 4x2 sheets discovered in SHEETS_RAW_DIR
    raw_sheets = sorted(
        p for p in SHEETS_RAW_DIR.iterdir() if p.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"}
    )
    if articulated_only:
        for aid in sorted(set(KADAN_ARMORS.keys()) | {p.stem for p in raw_sheets if p.stem != "kadan"}):
            if (SHEETS_OUT / f"{aid}.webp").exists():
                meta[aid] = {**base_spec, "aiForged": True}
    else:
        kadan_raw = SHEETS_RAW_DIR / "kadan.png"
        if kadan_raw.exists():
            kadan_sheet = process_ai_sheet(kadan_raw)
            for armor_id, tint in KADAN_ARMORS.items():
                s = tint_kadan_armor_rgba(kadan_sheet, tint) if tint else kadan_sheet
                s.save(SHEETS_OUT / f"{armor_id}.webp", format="WEBP", quality=86, method=4)
                meta[armor_id] = {**base_spec, "aiForged": True}

        for raw_p in raw_sheets:
            aid = raw_p.stem
            if aid == "kadan":
                continue
            if aid not in actor_ids and aid not in AI_SHEET_SOURCES:
                continue
            s = process_ai_sheet(raw_p, sync_actor_id=aid if aid in SYNC_ACTOR_FROM_SHEET else None)
            s.save(SHEETS_OUT / f"{aid}.webp", format="WEBP", quality=86, method=4)
            meta[aid] = {**base_spec, "aiForged": True}

    # 2. Synthesize tear-free whole-body 4x2 sheets for any remaining actors without raw AI sheets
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
    ai_cnt = sum(1 for v in meta.values() if v["aiForged"])
    whole_cnt = sum(1 for v in meta.values() if not v["aiForged"])
    print(f"Forged {len(meta)} multi-frame 4x2 sprite sheets ({ai_cnt} AI-forged per-cut, {whole_cnt} tear-free whole-body).")


def main() -> None:
    import sys

    if "--articulated-only" not in sys.argv:
        update_fullbody_actors()
    build_all_sheets()
    if "--articulated-only" not in sys.argv:
        audit_no_busts()


if __name__ == "__main__":
    main()
