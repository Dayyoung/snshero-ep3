#!/usr/bin/env python3
"""
Forge Round 5 Nano Banana 3 (2K) Boss Portraits (Sheet #3) & Boss VFX / Defeat Crest (Sheet #4).
- Sheet #3 (3x2 on #00FF00 chroma green) -> public/quest-assets/portraits/boss_*.webp (512x512 RGBA)
- Sheet #4 (3x2 on #000000 pure black)   -> public/dia-assets/ui-vfx/{vfx_*,ui_defeat_crest}.webp
Outputs a dual-backdrop (dark + warm cream #faf7f0) contact sheet for visual QA.
"""
import os
from collections import deque
import numpy as np
from PIL import Image

ROOT = "/Users/dayyoung/project/snshero"
PORTRAIT_SRC = "/Users/dayyoung/Downloads/Dark_fantasy_RPG_boss_portraits_53baab3b.jpg"
VFX_SRC = "/Users/dayyoung/Downloads/Game_VFX_sprite_sheet_grid_ef383f09.jpg"

PORTRAIT_OUT = os.path.join(ROOT, "public/quest-assets/portraits")
VFX_OUT = os.path.join(ROOT, "public/dia-assets/ui-vfx")
CONTACT_OUT = "/Users/dayyoung/.gemini/antigravity/brain/71b198c4-3bad-442f-b291-b05c1f4b1c1a/scratch/r5_assets_contact.png"

os.makedirs(PORTRAIT_OUT, exist_ok=True)
os.makedirs(VFX_OUT, exist_ok=True)


def remove_chroma_green(cell: Image.Image) -> Image.Image:
    """Flood-fill + soft-edge chroma green removal with clean green-spill neutralization."""
    arr = np.array(cell.convert("RGBA"), dtype=np.float32)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    h, w = r.shape

    # Background green mask: strong bright chroma green (#00FF00 family)
    max_rb = np.maximum(r, b)
    green_excess = g - max_rb
    is_bg_seed = (g > 150) & (green_excess > 65) & (r < 140) & (b < 140)

    # Flood fill from outer border (and all 4 corners/edges) so enclosed interior olive skin is untouched
    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if is_bg_seed[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_bg_seed[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))

    # Also allow flood into enclosed pure-chroma background holes (e.g. between arm and flail chain / wing)
    # Pure neon green (g > 215, r < 65, b < 65) never appears inside dark fantasy character art.
    pure_neon = (g > 210) & (r < 70) & (b < 70)
    ys, xs = np.where(pure_neon & ~visited)
    for y, x in zip(ys, xs):
        visited[y, x] = True
        q.append((int(y), int(x)))

    is_bg_expand = (g > 120) & (green_excess > 40)
    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_expand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    alpha = np.where(visited, 0.0, 255.0)

    # Soft anti-aliased fringe pass (2px around bg) + green spill suppression
    near_bg = visited.copy()
    for _ in range(2):
        up = np.pad(near_bg[:-1, :], ((1, 0), (0, 0)), constant_values=False)
        dn = np.pad(near_bg[1:, :], ((0, 1), (0, 0)), constant_values=False)
        lf = np.pad(near_bg[:, :-1], ((0, 0), (1, 0)), constant_values=False)
        rt = np.pad(near_bg[:, 1:], ((0, 0), (0, 1)), constant_values=False)
        near_bg = near_bg | up | dn | lf | rt

    fringe = near_bg & ~visited
    # Compute smooth alpha falloff on green-contaminated border pixels
    g_dom = np.clip((green_excess - 12.0) / 55.0, 0.0, 1.0)
    alpha = np.where(fringe, 255.0 * (1.0 - g_dom * 0.85), alpha)

    # Despill green fringe: cap G at max(R, B) * 1.04 on border pixels
    cap_g = np.minimum(g, max_rb * 1.03 + 4.0)
    arr[:, :, 1] = np.where(fringe & (green_excess > 8), cap_g, g)
    arr[:, :, 3] = np.clip(alpha, 0, 255)
    return Image.fromarray(arr.astype(np.uint8), "RGBA")


def crop_and_fit_square(img: Image.Image, out_size: int, pad_ratio: float = 0.04, align_bottom: bool = False) -> Image.Image:
    alpha = np.array(img.split()[3])
    ys, xs = np.where(alpha > 20)
    if len(xs) == 0:
        return img.resize((out_size, out_size), Image.LANCZOS)
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    cropped = img.crop((x0, y0, x1, y1))
    cw, ch = cropped.size
    inner = int(out_size * (1.0 - pad_ratio * 2))
    scale = min(inner / cw, inner / ch)
    nw, nh = max(1, int(round(cw * scale))), max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new("RGBA", (out_size, out_size), (0, 0, 0, 0))
    ox = (out_size - nw) // 2
    oy = (out_size - nh) if align_bottom else (out_size - nh) // 2
    canvas.paste(resized, (ox, oy), resized)
    return canvas


def extract_additive_glow(cell: Image.Image, out_w: int, out_h: int, black_floor: float = 14.0, gamma: float = 0.82, keep_full_width: bool = False) -> Image.Image:
    """Convert pure-black VFX glow sprite to crisp premultiplication-corrected RGBA."""
    arr = np.array(cell.convert("RGB"), dtype=np.float32)
    peak = arr.max(axis=2)
    norm = np.clip((peak - black_floor) / (255.0 - black_floor), 0.0, 1.0)
    alpha = np.power(norm, gamma)
    # Unpremultiply color from black so edges glow brightly instead of turning grey
    safe_a = np.maximum(alpha, 0.04)[:, :, None]
    rgb = np.clip(arr / safe_a, 0.0, 255.0)
    # Zero out completely dark pixels cleanly
    rgb = np.where((alpha < 0.015)[:, :, None], 0.0, rgb)
    alpha = np.where(alpha < 0.015, 0.0, alpha)

    rgba = np.dstack([rgb, alpha * 255.0]).astype(np.uint8)
    img = Image.fromarray(rgba, "RGBA")

    # Trim empty margins
    a = rgba[:, :, 3]
    ys, xs = np.where(a > 16)
    if len(xs) > 0:
        x0 = 0 if keep_full_width else max(0, int(xs.min()) - 4)
        x1 = img.width if keep_full_width else min(img.width, int(xs.max()) + 5)
        y0 = max(0, int(ys.min()) - 4)
        y1 = min(img.height, int(ys.max()) + 5)
        img = img.crop((x0, y0, x1, y1))

    if out_w == out_h:
        return crop_and_fit_square(img, out_w, pad_ratio=0.04)

    # Fit strip cleanly into (out_w, out_h)
    cw, ch = img.size
    scale = min((out_w * 0.98) / cw, (out_h * 0.92) / ch)
    nw, nh = max(1, int(round(cw * scale))), max(1, int(round(ch * scale)))
    resized = img.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new("RGBA", (out_w, out_h), (0, 0, 0, 0))
    canvas.paste(resized, ((out_w - nw) // 2, (out_h - nh) // 2), resized)
    return canvas


def extract_opaque_crest_black(cell: Image.Image, out_size: int, thresh: int = 24) -> Image.Image:
    """Flood-fill outer pure-black background for opaque dark metallic crest without eating iron shadows."""
    work_sz = max(448, out_size * 2)
    cell = cell.convert("RGBA")
    scale = min(work_sz / cell.width, work_sz / cell.height)
    cell = cell.resize((int(cell.width * scale), int(cell.height * scale)), Image.LANCZOS)
    arr = np.array(cell, dtype=np.float32)
    h, w, _ = arr.shape
    lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]

    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if lum[y, x] < thresh and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if lum[y, x] < thresh and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))

    # Only seed outer triangle gaps between sword hilts/blades where pixel is virtually pure black (lum < 8)
    cy_mid, cx_mid = h * 0.52, w * 0.5
    yy, xx = np.ogrid[:h, :w]
    dist_center = np.hypot((xx - cx_mid) / (w * 0.28), (yy - cy_mid) / (h * 0.28))
    outer_holes = (lum < 8) & (dist_center > 1.0) & ~visited
    ys, xs = np.where(outer_holes)
    for y, x in zip(ys, xs):
        visited[y, x] = True
        q.append((int(y), int(x)))

    while q:
        cy, cx = q.popleft()
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and lum[ny, nx] < thresh:
                visited[ny, nx] = True
                q.append((ny, nx))

    alpha = np.where(visited, 0.0, 255.0)
    up = np.pad(visited[:-1, :], ((1, 0), (0, 0)), constant_values=False)
    dn = np.pad(visited[1:, :], ((0, 1), (0, 0)), constant_values=False)
    lf = np.pad(visited[:, :-1], ((0, 0), (1, 0)), constant_values=False)
    rt = np.pad(visited[:, 1:], ((0, 0), (0, 1)), constant_values=False)
    border = (up | dn | lf | rt) & ~visited
    soft = np.clip((lum - 10.0) / 28.0, 0.25, 1.0)
    alpha = np.where(border & (lum < 36), 255.0 * soft, alpha)

    arr[:, :, 3] = np.clip(alpha, 0, 255)
    img = Image.fromarray(arr.astype(np.uint8), "RGBA")
    return crop_and_fit_square(img, out_size, pad_ratio=0.04)


def slice_grid(img: Image.Image, cols: int, rows: int):
    w, h = img.size
    cw, ch = w / cols, h / rows
    cells = []
    for r in range(rows):
        for c in range(cols):
            box = (int(round(c * cw)), int(round(r * ch)), int(round((c + 1) * cw)), int(round((r + 1) * ch)))
            cells.append(img.crop(box))
    return cells


def main():
    saved_items = []

    # 1. Sheet #3: 6 Boss Bust Portraits
    p_img = Image.open(PORTRAIT_SRC)
    p_cells = slice_grid(p_img, 3, 2)
    p_names = [
        "boss_bogart.webp",
        "boss_lilith.webp",
        "boss_barto.webp",
        "boss_bonedragon.webp",
        "boss_karnak.webp",
        "boss_redhorse_assassin.webp",
    ]
    for cell, fname in zip(p_cells, p_names):
        keyed = remove_chroma_green(cell)
        final_img = crop_and_fit_square(keyed, 512, pad_ratio=0.03, align_bottom=True)
        out_path = os.path.join(PORTRAIT_OUT, fname)
        final_img.save(out_path, "WEBP", quality=92, method=6)
        saved_items.append((fname, final_img))
        print(f"Saved portrait: {out_path} ({os.path.getsize(out_path):,} B)")

    # 2. Sheet #4: 6 Boss VFX Seals, Beams & Defeat Crest
    v_img = Image.open(VFX_SRC)
    v_cells = slice_grid(v_img, 3, 2)
    v_specs = [
        ("vfx_act_boss_seal.webp", "glow", 384, 384, 14.0, 0.80, False),
        ("vfx_boss_frost_seal.webp", "glow", 384, 384, 14.0, 0.80, False),
        ("vfx_boss_poison_ring.webp", "glow", 384, 384, 14.0, 0.82, False),
        ("vfx_lightning_beam.webp", "glow", 512, 192, 12.0, 0.78, True),
        ("vfx_fire_beam.webp", "glow", 512, 224, 12.0, 0.80, False),
        ("ui_defeat_crest.webp", "crest", 256, 256, 22, 0, False),
    ]
    for cell, (fname, mode, ow, oh, p1, p2, keep_w) in zip(v_cells, v_specs):
        if mode == "glow":
            final_img = extract_additive_glow(cell, ow, oh, black_floor=p1, gamma=p2, keep_full_width=keep_w)
        else:
            final_img = extract_opaque_crest_black(cell, ow, thresh=int(p1))
        out_path = os.path.join(VFX_OUT, fname)
        final_img.save(out_path, "WEBP", quality=92, method=6)
        saved_items.append((fname, final_img))
        print(f"Saved VFX/UI:   {out_path} ({os.path.getsize(out_path):,} B)")

    # 3. Build dual-backdrop contact sheet (6 cols x 4 rows: top 2 rows dark #120e14, bottom 2 rows warm cream #faf7f0)
    tile = 200
    cols = 6
    rows = 4
    sheet = Image.new("RGBA", (cols * tile, rows * tile), (18, 14, 20, 255))
    # Fill bottom 2 rows with warm cream #faf7f0
    cream = Image.new("RGBA", (cols * tile, 2 * tile), (250, 247, 240, 255))
    sheet.paste(cream, (0, 2 * tile))

    for idx, (fname, im) in enumerate(saved_items):
        r0 = idx // cols
        c0 = idx % cols
        thumb = im.copy()
        thumb.thumbnail((tile - 16, tile - 16), Image.LANCZOS)
        ox = c0 * tile + (tile - thumb.width) // 2
        oy_dark = r0 * tile + (tile - thumb.height) // 2
        oy_cream = (r0 + 2) * tile + (tile - thumb.height) // 2
        sheet.alpha_composite(thumb, (ox, oy_dark))
        sheet.alpha_composite(thumb, (ox, oy_cream))

    sheet.convert("RGB").save(CONTACT_OUT, "PNG")
    print(f"Saved dual-backdrop contact sheet: {CONTACT_OUT}")


if __name__ == "__main__":
    main()
