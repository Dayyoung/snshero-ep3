#!/usr/bin/env python3
"""
Builds 133 license-clean dark-fantasy transparent PNG item icons in public/dia-assets/items/*.png:
- Reuses & color-grades SNSHero's 40 genuine in-repo Nano Banana item cutouts
  (public/quest-assets/items/*.webp & public/hs-assets/items/prop_001..020.webp) for all
  equipment, jewelry, charms, torches, orbs, shields, weapons, helms, armors, gloves, belts, and boots.
- Renders multi-layered, textured dark-fantasy alchemical potions (21), faceted gems/skulls (35),
  and weathered Horadric stone rune tablets #1 El .. #33 Zod (33) at 2x supersampling (512->256).
Zero third-party copyrighted Diablo II images are used.
"""

from __future__ import annotations

import colorsys
import math
import random
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "dia-assets" / "items"
QUEST_ITEMS = ROOT / "public" / "quest-assets" / "items"
HS_ITEMS = ROOT / "public" / "hs-assets" / "items"
S = 512
FINAL_S = 256


def new_canvas() -> tuple[Image.Image, ImageDraw.ImageDraw]:
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    return img, ImageDraw.Draw(img)


def add_ambient_glow(
    base: Image.Image,
    color: tuple[int, int, int],
    radius: int = 148,
    alpha: int = 68,
    center: tuple[int, int] = (256, 260),
) -> Image.Image:
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    cx, cy = center
    for step in range(8, 0, -1):
        r = int(radius * (step / 8.0))
        a = int(alpha * ((9 - step) / 8.0) ** 1.5 * 0.34)
        gd.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(color[0], color[1], color[2], a))
    glow = glow.filter(ImageFilter.GaussianBlur(20))
    return Image.alpha_composite(glow, base)


def add_drop_shadow(img: Image.Image) -> Image.Image:
    alpha = img.split()[3]
    shadow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    dark = Image.new("RGBA", (S, S), (8, 5, 4, 175))
    shadow.paste(dark, (0, 10), alpha)
    shadow = shadow.filter(ImageFilter.GaussianBlur(12))
    return Image.alpha_composite(shadow, img)


def save_icon(img: Image.Image, name: str, glow_color: tuple[int, int, int] | None = None) -> None:
    composed = add_drop_shadow(img)
    if glow_color:
        composed = add_ambient_glow(composed, glow_color)
    out = composed.resize((FINAL_S, FINAL_S), Image.Resampling.LANCZOS)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out.save(OUT_DIR / f"{name}.png", "PNG", optimize=True)


def lerp_col(c1: tuple[int, int, int], c2: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    t = max(0.0, min(1.0, t))
    return (
        int(c1[0] + (c2[0] - c1[0]) * t),
        int(c1[1] + (c2[1] - c1[1]) * t),
        int(c1[2] + (c2[2] - c1[2]) * t),
    )


def load_nanobanana_cutout(
    src_path: Path,
    hue_shift: float = 0.0,
    sat_mult: float = 1.0,
    bright_mult: float = 1.0,
    rotate_deg: float = 0.0,
    pad_ratio: float = 0.86,
) -> Image.Image:
    im = Image.open(src_path).convert("RGBA")
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    if abs(rotate_deg) > 0.1:
        im = im.rotate(rotate_deg, Image.Resampling.BICUBIC, expand=True)
        bbox2 = im.getbbox()
        if bbox2:
            im = im.crop(bbox2)

    if abs(hue_shift) > 0.005 or abs(sat_mult - 1.0) > 0.02:
        # Fast HSV grade at 256px max before upscaling to canvas
        w0, h0 = im.size
        px = im.load()
        for y in range(h0):
            for x in range(w0):
                r, g, b, a = px[x, y]
                if a == 0:
                    continue
                h, s, v = colorsys.rgb_to_hsv(r / 255.0, g / 255.0, b / 255.0)
                h = (h + hue_shift) % 1.0
                s = max(0.0, min(1.0, s * sat_mult))
                v = max(0.0, min(1.0, v * bright_mult))
                nr, ng, nb = colorsys.hsv_to_rgb(h, s, v)
                px[x, y] = (int(nr * 255), int(ng * 255), int(nb * 255), a)
    elif abs(bright_mult - 1.0) > 0.02:
        rgb = ImageEnhance.Brightness(im.convert("RGB")).enhance(bright_mult)
        im = Image.merge("RGBA", (*rgb.split(), im.split()[3]))

    target = int(S * pad_ratio)
    w, h = im.size
    scale = min(target / max(1, w), target / max(1, h))
    nw, nh = max(1, int(w * scale)), max(1, int(h * scale))
    resized = im.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    canvas.paste(resized, ((S - nw) // 2, (S - nh) // 2), resized)
    return canvas


# ============================================================================
# 1. 21 POTIONS (Healing 1-5, Mana 1-5, Rejuv 1-2, Utility 3, Throwing 6)
# ============================================================================

def draw_potion(
    name: str,
    liquid_dark: tuple[int, int, int],
    liquid_bright: tuple[int, int, int],
    tier: int,
    shape: str = "round",
    gold_trim: bool = False,
    fumes: tuple[int, int, int] | None = None,
) -> None:
    img, d = new_canvas()
    cx = 256
    scale = 0.64 + tier * 0.085
    bw = int(148 * scale)
    bh = int(162 * scale)
    by = int(300 + (5 - tier) * 10)
    neck_w = int(42 * (0.8 + tier * 0.05))
    neck_top = by - bh - int(72 * scale)

    outline_col = (24, 18, 16, 255)
    glass_col = (215, 232, 245, 82)
    glass_edge = (175, 198, 218, 175)

    if shape == "vial":
        body_box = (cx - int(bw * 0.68), by - bh, cx + int(bw * 0.68), by + int(bh * 0.55))
        d.rounded_rectangle(
            (body_box[0] - 8, body_box[1] - 8, body_box[2] + 8, body_box[3] + 8),
            radius=int(bw * 0.55),
            fill=outline_col,
        )
        d.rounded_rectangle(body_box, radius=int(bw * 0.5), fill=glass_col, outline=glass_edge, width=6)
        liq_box = (body_box[0] + 12, body_box[1] + int(bh * 0.25), body_box[2] - 12, body_box[3] - 12)
        for y in range(liq_box[1], liq_box[3]):
            t = (y - liq_box[1]) / max(1, liq_box[3] - liq_box[1])
            col = lerp_col(liquid_bright, liquid_dark, t)
            pad = int(max(0, (y - (liq_box[3] - 34)) * 0.55)) if y > liq_box[3] - 34 else 0
            d.line((liq_box[0] + pad, y, liq_box[2] - pad, y), fill=(*col, 245))
        d.ellipse(
            (liq_box[0], liq_box[1] - 12, liq_box[2], liq_box[1] + 12),
            fill=(*lerp_col(liquid_bright, (255, 255, 255), 0.35), 240),
        )
    elif shape == "diamond":
        pts_out = [
            (cx, by - bh - 14),
            (cx + bw + 10, by - int(bh * 0.15)),
            (cx + int(bw * 0.62), by + int(bh * 0.72) + 8),
            (cx - int(bw * 0.62), by + int(bh * 0.72) + 8),
            (cx - bw - 10, by - int(bh * 0.15)),
        ]
        pts_in = [
            (cx, by - bh),
            (cx + bw, by - int(bh * 0.15)),
            (cx + int(bw * 0.56), by + int(bh * 0.68)),
            (cx - int(bw * 0.56), by + int(bh * 0.68)),
            (cx - bw, by - int(bh * 0.15)),
        ]
        d.polygon(pts_out, fill=outline_col)
        d.polygon(pts_in, fill=glass_col, outline=glass_edge)
        pts_liq = [
            (cx - int(bw * 0.78), by - int(bh * 0.22)),
            (cx + int(bw * 0.78), by - int(bh * 0.22)),
            (cx + int(bw * 0.50), by + int(bh * 0.62)),
            (cx - int(bw * 0.50), by + int(bh * 0.62)),
        ]
        d.polygon(pts_liq, fill=(*liquid_dark, 245))
        pts_core = [
            (cx - int(bw * 0.55), by - int(bh * 0.18)),
            (cx + int(bw * 0.35), by - int(bh * 0.18)),
            (cx + int(bw * 0.20), by + int(bh * 0.45)),
            (cx - int(bw * 0.35), by + int(bh * 0.45)),
        ]
        d.polygon(pts_core, fill=(*liquid_bright, 220))
    else:
        bbox_out = (cx - bw - 8, by - bh - 8, cx + bw + 8, by + int(bh * 0.78) + 8)
        bbox = (cx - bw, by - bh, cx + bw, by + int(bh * 0.78))
        d.ellipse(bbox_out, fill=outline_col)
        d.ellipse(bbox, fill=glass_col, outline=glass_edge, width=6)

        l_top = by - int(bh * (0.48 + tier * 0.06))
        l_bot = by + int(bh * 0.78) - 12
        cy_sphere = (bbox[1] + bbox[3]) / 2.0
        rx = bw - 12
        ry = (bbox[3] - bbox[1]) / 2.0 - 12
        for y in range(l_top, l_bot):
            dy = (y - cy_sphere) / max(1.0, ry)
            if abs(dy) >= 1.0:
                continue
            half_x = int(rx * math.sqrt(1.0 - dy * dy))
            t = (y - l_top) / max(1, l_bot - l_top)
            col = lerp_col(liquid_bright, liquid_dark, t)
            d.line((cx - half_x, y, cx + half_x, y), fill=(*col, 245))
        dy_top = (l_top - cy_sphere) / max(1.0, ry)
        top_rx = int(rx * math.sqrt(max(0.05, 1.0 - dy_top * dy_top)))
        d.ellipse(
            (cx - top_rx, l_top - 11, cx + top_rx, l_top + 11),
            fill=(*lerp_col(liquid_bright, (255, 255, 255), 0.38), 235),
        )
        rng = random.Random(hash(name) & 0xFFFFFFFF)
        for _ in range(3 + tier):
            bx_b = cx + rng.randint(-int(rx * 0.55), int(rx * 0.55))
            by_b = rng.randint(l_top + 16, l_bot - 22)
            br = rng.randint(4, 10)
            d.ellipse((bx_b - br, by_b - br, bx_b + br, by_b + br), fill=(255, 255, 255, 135))

    neck_bot = by - bh + 18
    d.rectangle((cx - neck_w - 7, neck_top - 6, cx + neck_w + 7, neck_bot), fill=outline_col)
    d.rectangle((cx - neck_w, neck_top, cx + neck_w, neck_bot), fill=(195, 215, 232, 135), outline=glass_edge, width=4)
    cork_top = neck_top - int(32 * scale)
    d.polygon(
        [
            (cx - int(neck_w * 0.85), neck_top + 6),
            (cx + int(neck_w * 0.85), neck_top + 6),
            (cx + int(neck_w * 1.02), cork_top),
            (cx - int(neck_w * 1.02), cork_top),
        ],
        fill=(146, 98, 54, 255),
        outline=outline_col,
    )
    collar_col = (214, 172, 68, 255) if (gold_trim or tier >= 4) else (130, 136, 146, 255)
    d.rounded_rectangle(
        (cx - neck_w - 12, neck_top - 6, cx + neck_w + 12, neck_top + 14),
        radius=6,
        fill=collar_col,
        outline=outline_col,
        width=4,
    )
    if gold_trim or tier >= 5:
        band_y = by - int(bh * 0.14)
        d.rectangle((cx - bw + 6, band_y - 10, cx + bw - 6, band_y + 10), fill=(196, 152, 52, 235), outline=outline_col, width=3)
        d.polygon([(cx, band_y - 22), (cx + 18, band_y), (cx, band_y + 22), (cx - 18, band_y)], fill=(255, 232, 140, 255), outline=outline_col)

    hl = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    hd = ImageDraw.Draw(hl)
    hd.ellipse(
        (cx - int(bw * 0.72), by - int(bh * 0.72), cx - int(bw * 0.25), by + int(bh * 0.28)),
        fill=(255, 255, 255, 96),
    )
    hl = hl.filter(ImageFilter.GaussianBlur(6))
    img = Image.alpha_composite(img, hl)

    if fumes:
        fm = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        fd = ImageDraw.Draw(fm)
        for idx, off in enumerate([(-26, -34), (18, -56), (-8, -84)]):
            r = 22 + idx * 10
            fd.ellipse(
                (cx + off[0] - r, cork_top + off[1] - r, cx + off[0] + r, cork_top + off[1] + r),
                fill=(*fumes, 125 - idx * 25),
            )
        fm = fm.filter(ImageFilter.GaussianBlur(10))
        img = Image.alpha_composite(img, fm)

    save_icon(img, name, glow_color=liquid_bright)


def generate_all_potions() -> None:
    for t in range(1, 6):
        sh = "vial" if t == 1 else "diamond" if t == 4 else "round"
        draw_potion(f"pot_heal_{t}", (118, 12, 22), (238, 52, 62), t, shape=sh, gold_trim=(t == 5))
        draw_potion(f"pot_mana_{t}", (14, 38, 138), (56, 148, 252), t, shape=sh, gold_trim=(t == 5))
    # Use genuine Nano Banana Amethyst Vial (prop_015.webp) for Full Rejuvenation!
    rejuv_nb = HS_ITEMS / "prop_015.webp"
    if rejuv_nb.exists():
        draw_potion("pot_rejuv_1", (92, 18, 128), (198, 74, 245), 3, shape="vial")
        save_icon(load_nanobanana_cutout(rejuv_nb, sat_mult=1.18, bright_mult=1.06), "pot_rejuv_2", glow_color=(210, 88, 255))
    else:
        draw_potion("pot_rejuv_1", (92, 18, 128), (198, 74, 245), 3, shape="vial")
        draw_potion("pot_rejuv_2", (86, 14, 132), (218, 92, 255), 5, shape="diamond", gold_trim=True)
    draw_potion("pot_stamina", (185, 180, 168), (248, 246, 238), 2, shape="vial")
    draw_potion("pot_antidote", (88, 110, 24), (188, 226, 64), 2, shape="vial")
    draw_potion("pot_thawing", (168, 122, 18), (252, 214, 72), 2, shape="vial")
    for idx, t in enumerate([2, 3, 4], start=1):
        draw_potion(f"pot_oil_{idx}", (164, 52, 8), (255, 146, 28), t, shape="round", fumes=(255, 132, 24))
        draw_potion(f"pot_gas_{idx}", (22, 108, 34), (92, 232, 86), t, shape="round", fumes=(102, 240, 96))


# ============================================================================
# 2. 35 GEMS & SKULLS (7 Types x 5 Grades)
# ============================================================================

GEM_PALETTES: dict[str, tuple[tuple[int, int, int], tuple[int, int, int], tuple[int, int, int]]] = {
    "amethyst": ((68, 18, 112), (168, 68, 242), (236, 188, 255)),
    "sapphire": ((12, 42, 128), (44, 132, 248), (186, 228, 255)),
    "emerald": ((10, 88, 38), (38, 204, 92), (184, 255, 206)),
    "ruby": ((112, 10, 24), (232, 36, 58), (255, 182, 192)),
    "diamond": ((126, 148, 168), (218, 236, 252), (255, 255, 255)),
    "topaz": ((136, 78, 8), (246, 184, 32), (255, 244, 178)),
}


def draw_gem(gem_key: str, grade: int) -> None:
    img, d = new_canvas()
    dark, mid, bright = GEM_PALETTES[gem_key]
    cx, cy = 256, 260
    outline = (20, 15, 14, 255)
    scale = 0.46 + grade * 0.11
    r = int(170 * scale)

    if grade == 1:
        pts = [
            (cx - int(r * 0.2), cy - r),
            (cx + int(r * 0.75), cy - int(r * 0.35)),
            (cx + int(r * 0.55), cy + int(r * 0.85)),
            (cx - int(r * 0.65), cy + int(r * 0.65)),
            (cx - int(r * 0.85), cy - int(r * 0.2)),
        ]
    elif grade == 2:
        pts = [
            (cx, cy - r),
            (cx + int(r * 0.82), cy - int(r * 0.42)),
            (cx + int(r * 0.74), cy + int(r * 0.52)),
            (cx, cy + r),
            (cx - int(r * 0.78), cy + int(r * 0.44)),
            (cx - int(r * 0.70), cy - int(r * 0.50)),
        ]
    elif grade == 3:
        pts = [
            (cx - int(r * 0.38), cy - r),
            (cx + int(r * 0.38), cy - r),
            (cx + int(r * 0.88), cy - int(r * 0.42)),
            (cx + int(r * 0.88), cy + int(r * 0.42)),
            (cx + int(r * 0.38), cy + r),
            (cx - int(r * 0.38), cy + r),
            (cx - int(r * 0.88), cy + int(r * 0.42)),
            (cx - int(r * 0.88), cy - int(r * 0.42)),
        ]
    else:
        sides = 8 if grade == 4 else 10
        pts = []
        for i in range(sides):
            ang = -math.pi / 2 + (i * 2 * math.pi / sides)
            rx = r * (0.92 if grade == 5 else 0.88)
            pts.append((cx + int(math.cos(ang) * rx), cy + int(math.sin(ang) * r)))

    pts_border = [(cx + int((x - cx) * 1.07), cy + int((y - cy) * 1.07)) for x, y in pts]
    d.polygon(pts_border, fill=outline)
    d.polygon(pts, fill=(*dark, 255))

    inner_pts = [(cx + int((x - cx) * 0.52), cy + int((y - cy) * 0.52)) for x, y in pts]
    n = len(pts)
    for i in range(n):
        p1, p2 = pts[i], pts[(i + 1) % n]
        ip1, ip2 = inner_pts[i], inner_pts[(i + 1) % n]
        f_col = lerp_col(dark, bright, 0.22 + 0.68 * abs(math.cos((i / n) * math.pi * 2 + 0.8)))
        d.polygon([p1, p2, ip2, ip1], fill=(*f_col, 255), outline=(*lerp_col(mid, bright, 0.45), 180))

    d.polygon(inner_pts, fill=(*mid, 255), outline=(*bright, 230))
    d.polygon([inner_pts[0], inner_pts[1 % len(inner_pts)], (cx, cy), inner_pts[-1]], fill=(*bright, 210))

    if grade == 2:
        d.line([(cx - int(r * 0.3), cy - int(r * 0.2)), (cx + int(r * 0.15), cy + int(r * 0.25)), (cx + int(r * 0.35), cy + int(r * 0.1))], fill=(25, 18, 20, 210), width=4)
    if grade == 5:
        gx, gy = cx - int(r * 0.32), cy - int(r * 0.38)
        for length, w in [(42, 5), (24, 9)]:
            d.line((gx - length, gy, gx + length, gy), fill=(255, 255, 255, 235), width=w)
            d.line((gx, gy - length, gx, gy + length), fill=(255, 255, 255, 235), width=w)

    save_icon(img, f"gem_{gem_key}_{grade}", glow_color=mid if grade >= 3 else None)


def draw_skull(grade: int) -> None:
    img, d = new_canvas()
    cx, cy = 256, 252
    scale = 0.54 + grade * 0.095
    rw = int(136 * scale)
    rh = int(146 * scale)
    outline = (22, 17, 15, 255)
    bone_dark = (128, 116, 98)
    bone_mid = (196, 184, 162)
    bone_bright = (242, 234, 216)

    d.ellipse((cx - rw - 8, cy - rh - 8, cx + rw + 8, cy + int(rh * 0.52) + 8), fill=outline)
    jw = int(rw * 0.62)
    d.rounded_rectangle((cx - jw - 8, cy + int(rh * 0.1) - 8, cx + jw + 8, cy + rh + 8), radius=22, fill=outline)

    d.ellipse((cx - rw, cy - rh, cx + rw, cy + int(rh * 0.52)), fill=(*bone_mid, 255))
    d.rounded_rectangle((cx - jw, cy + int(rh * 0.1), cx + jw, cy + rh), radius=18, fill=(*bone_dark, 255))
    d.ellipse((cx - int(rw * 0.72), cy - int(rh * 0.86), cx + int(rw * 0.58), cy - int(rh * 0.08)), fill=(*bone_bright, 225))

    ew = int(rw * 0.34)
    eh = int(rh * 0.28)
    ey = cy + int(rh * 0.06)
    for sign in (-1, 1):
        ex = cx + sign * int(rw * 0.42)
        d.ellipse((ex - ew, ey - eh, ex + ew, ey + eh), fill=(20, 14, 14, 255))
        if grade >= 4:
            eye_col = (248, 68, 52, 235) if grade == 5 else (212, 145, 48, 195)
            er = int(ew * 0.45)
            d.ellipse((ex - er, ey - er, ex + er, ey + er), fill=eye_col)

    nw = int(rw * 0.16)
    d.polygon([(cx, ey + int(eh * 0.6)), (cx - nw, cy + int(rh * 0.48)), (cx + nw, cy + int(rh * 0.48))], fill=(20, 14, 14, 255))
    ty1 = cy + int(rh * 0.64)
    ty2 = cy + rh - 8
    d.line((cx - jw + 10, ty1, cx + jw - 10, ty1), fill=outline, width=5)
    for tx in range(cx - int(jw * 0.65), cx + int(jw * 0.7), max(12, int(jw * 0.34))):
        d.line((tx, ty1, tx, ty2), fill=outline, width=4)
    if grade <= 2:
        d.line([(cx + int(rw * 0.2), cy - rh + 6), (cx + int(rw * 0.05), cy - int(rh * 0.42)), (cx + int(rw * 0.35), cy - int(rh * 0.22))], fill=outline, width=6)

    save_icon(img, f"gem_skull_{grade}", glow_color=(220, 72, 58) if grade == 5 else None)


def generate_all_gems() -> None:
    for g in range(1, 6):
        for key in GEM_PALETTES:
            draw_gem(key, g)
        draw_skull(g)


# ============================================================================
# 3. 33 RUNES (#1 El .. #33 Zod)
# ============================================================================

RUNE_GLYPHS: list[list[list[tuple[float, float]]]] = [
    [[(0.5, 0.15), (0.5, 0.85)], [(0.28, 0.35), (0.5, 0.15), (0.72, 0.35)], [(0.32, 0.62), (0.68, 0.62)]],
    [[(0.32, 0.18), (0.32, 0.82)], [(0.32, 0.22), (0.72, 0.42), (0.32, 0.60)], [(0.32, 0.60), (0.70, 0.80)]],
    [[(0.22, 0.24), (0.78, 0.24)], [(0.5, 0.24), (0.5, 0.84)], [(0.30, 0.52), (0.70, 0.52)]],
    [[(0.28, 0.82), (0.28, 0.20), (0.72, 0.80), (0.72, 0.18)]],
    [[(0.28, 0.20), (0.72, 0.20)], [(0.28, 0.50), (0.68, 0.50)], [(0.28, 0.80), (0.72, 0.80)], [(0.36, 0.20), (0.36, 0.80)]],
    [[(0.5, 0.16), (0.5, 0.84)], [(0.26, 0.36), (0.5, 0.54), (0.74, 0.36)]],
    [[(0.25, 0.22), (0.75, 0.22)], [(0.5, 0.22), (0.5, 0.84)], [(0.28, 0.84), (0.5, 0.64), (0.72, 0.84)]],
    [[(0.30, 0.84), (0.30, 0.18), (0.68, 0.36), (0.30, 0.54), (0.72, 0.84)]],
    [[(0.5, 0.16), (0.76, 0.50), (0.5, 0.84), (0.24, 0.50), (0.5, 0.16)], [(0.5, 0.32), (0.5, 0.68)]],
    [[(0.34, 0.16), (0.34, 0.84)], [(0.34, 0.34), (0.72, 0.50), (0.34, 0.66)]],
    [[(0.24, 0.82), (0.5, 0.18), (0.76, 0.82)], [(0.33, 0.58), (0.67, 0.58)], [(0.5, 0.18), (0.5, 0.78)]],
    [[(0.68, 0.20), (0.30, 0.38), (0.70, 0.62), (0.32, 0.82)], [(0.5, 0.14), (0.5, 0.86)]],
    [[(0.26, 0.26), (0.74, 0.74)], [(0.74, 0.26), (0.26, 0.74)], [(0.5, 0.14), (0.5, 0.86)]],
    [[(0.30, 0.18), (0.30, 0.82), (0.68, 0.66), (0.68, 0.34), (0.30, 0.18)], [(0.18, 0.50), (0.52, 0.50)]],
    [[(0.30, 0.18), (0.30, 0.82)], [(0.70, 0.18), (0.70, 0.82)], [(0.30, 0.46), (0.70, 0.54)], [(0.24, 0.30), (0.76, 0.30)]],
    [[(0.5, 0.16), (0.5, 0.84)], [(0.32, 0.34), (0.5, 0.18), (0.68, 0.34)], [(0.32, 0.66), (0.5, 0.82), (0.68, 0.66)]],
    [[(0.32, 0.18), (0.32, 0.78), (0.72, 0.78)], [(0.32, 0.46), (0.62, 0.30)]],
    [[(0.30, 0.18), (0.30, 0.82)], [(0.72, 0.20), (0.34, 0.50), (0.72, 0.80)]],
    [[(0.32, 0.84), (0.32, 0.18), (0.74, 0.18)], [(0.32, 0.48), (0.66, 0.48)], [(0.52, 0.48), (0.68, 0.78)]],
    [[(0.26, 0.22), (0.5, 0.78), (0.74, 0.22)], [(0.24, 0.48), (0.76, 0.48)]],
    [[(0.30, 0.84), (0.30, 0.18), (0.70, 0.34), (0.30, 0.52)], [(0.52, 0.50), (0.72, 0.82)]],
    [[(0.26, 0.20), (0.26, 0.68), (0.5, 0.84), (0.74, 0.68), (0.74, 0.20)], [(0.5, 0.28), (0.5, 0.66)]],
    [[(0.22, 0.80), (0.26, 0.22), (0.5, 0.56), (0.74, 0.22), (0.78, 0.80)]],
    [[(0.5, 0.16), (0.5, 0.84)], [(0.26, 0.26), (0.74, 0.26)], [(0.26, 0.74), (0.74, 0.74)], [(0.32, 0.50), (0.68, 0.50)]],
    [[(0.68, 0.24), (0.32, 0.24), (0.24, 0.52), (0.34, 0.80), (0.70, 0.80), (0.70, 0.52), (0.48, 0.52)]],
    [[(0.24, 0.20), (0.5, 0.82), (0.76, 0.20)], [(0.36, 0.20), (0.5, 0.52), (0.64, 0.20)]],
    [[(0.28, 0.80), (0.22, 0.46), (0.36, 0.20), (0.64, 0.20), (0.78, 0.46), (0.72, 0.80)], [(0.20, 0.80), (0.38, 0.80)], [(0.62, 0.80), (0.80, 0.80)]],
    [[(0.28, 0.20), (0.5, 0.44), (0.72, 0.20)], [(0.5, 0.44), (0.5, 0.84)], [(0.26, 0.68), (0.74, 0.68)]],
    [[(0.26, 0.24), (0.74, 0.24), (0.30, 0.56), (0.74, 0.56), (0.5, 0.86)], [(0.5, 0.14), (0.5, 0.34)]],
    [[(0.28, 0.18), (0.28, 0.82)], [(0.28, 0.18), (0.68, 0.34), (0.28, 0.50), (0.72, 0.66), (0.28, 0.82)], [(0.18, 0.50), (0.46, 0.50)]],
    [[(0.64, 0.18), (0.64, 0.70), (0.46, 0.84), (0.28, 0.70)], [(0.34, 0.26), (0.76, 0.26)], [(0.26, 0.48), (0.64, 0.48)]],
    [[(0.72, 0.26), (0.42, 0.20), (0.24, 0.50), (0.42, 0.80), (0.72, 0.74)], [(0.44, 0.36), (0.68, 0.50), (0.44, 0.64)]],
    [[(0.24, 0.20), (0.76, 0.20), (0.24, 0.80), (0.76, 0.80)], [(0.28, 0.50), (0.72, 0.50)], [(0.5, 0.12), (0.5, 0.88)]],
]


def draw_rune(num: int) -> None:
    img, d = new_canvas()
    rng = random.Random(1000 + num * 73)
    cx, cy = 256, 258
    is_high = num >= 21
    is_mid = 11 <= num <= 20
    outline = (22, 17, 14, 255)

    pts = []
    for i in range(12):
        ang = -math.pi / 2 + (i * 2 * math.pi / 12)
        jitter = rng.uniform(0.92, 1.07)
        pts.append((cx + int(math.cos(ang) * 148 * jitter), cy + int(math.sin(ang) * 182 * jitter)))

    pts_out = [(cx + int((x - cx) * 1.06), cy + int((y - cy) * 1.06)) for x, y in pts]
    d.polygon(pts_out, fill=outline)

    stone_base = (86, 78, 70) if not is_high else (74, 66, 62)
    stone_light = (138, 128, 114) if not is_high else (126, 114, 104)
    stone_shadow = (52, 46, 42)
    d.polygon(pts, fill=(*stone_base, 255))

    pts_in = [(cx + int((x - cx) * 0.84), cy + int((y - cy) * 0.84)) for x, y in pts]
    for i in range(12):
        p1, p2 = pts[i], pts[(i + 1) % 12]
        ip1, ip2 = pts_in[i], pts_in[(i + 1) % 12]
        col = stone_light if i in (9, 10, 11, 0, 1, 2) else stone_shadow
        d.polygon([p1, p2, ip2, ip1], fill=(*col, 255))
    d.polygon(pts_in, fill=(*stone_base, 255))

    for _ in range(22):
        px = cx + rng.randint(-105, 105)
        py = cy + rng.randint(-130, 130)
        pr = rng.randint(2, 7)
        d.ellipse((px - pr, py - pr, px + pr, py + pr), fill=(44, 38, 34, 145))
    for _ in range(3):
        edge_idx = rng.randint(0, 11)
        ex, ey = pts[edge_idx]
        ix = ex + int((cx - ex) * rng.uniform(0.18, 0.34))
        iy = ey + int((cy - ey) * rng.uniform(0.18, 0.34))
        d.line([(ex, ey), (ix, iy)], fill=(32, 26, 24, 220), width=4)

    if is_high:
        glow_col = (255, 128, 24)
        core_col = (255, 226, 132, 255)
        groove_col = (196, 62, 12, 255)
    elif is_mid:
        glow_col = (224, 112, 32)
        core_col = (244, 174, 78, 255)
        groove_col = (92, 36, 14, 255)
    else:
        glow_col = (168, 86, 42)
        core_col = (54, 34, 28, 255)
        groove_col = (158, 136, 114, 220)

    strokes = RUNE_GLYPHS[num - 1]
    gw, gh = 200, 244
    gx0, gy0 = cx - gw // 2, cy - gh // 2

    if is_mid or is_high:
        gl = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        gd = ImageDraw.Draw(gl)
        for st in strokes:
            mapped = [(gx0 + int(px * gw), gy0 + int(py * gh)) for px, py in st]
            gd.line(mapped, fill=(*glow_col, 210 if is_high else 140), width=28 if is_high else 20, joint="curve")
        gl = gl.filter(ImageFilter.GaussianBlur(10))
        img = Image.alpha_composite(img, gl)
        d = ImageDraw.Draw(img)

    for st in strokes:
        mapped = [(gx0 + int(px * gw), gy0 + int(py * gh)) for px, py in st]
        d.line([(x + 3, y + 3) for x, y in mapped], fill=groove_col, width=18, joint="curve")
        d.line(mapped, fill=(28, 18, 14, 255), width=16, joint="curve")
        d.line(mapped, fill=core_col, width=9 if is_high else 7, joint="curve")

    save_icon(img, f"rune_{num:02d}", glow_color=glow_col if is_high else None)


def generate_all_runes() -> None:
    for n in range(1, 34):
        draw_rune(n)


# ============================================================================
# 4. JEWELRY, CHARMS & 32 EQUIPMENT ARCHETYPES (Genuine In-Repo Nano Banana Art!)
# ============================================================================

def generate_nanobanana_equipment_and_jewelry() -> None:
    # Map all 44 equipment + jewelry + charm icons directly from SNSHero's in-repo Nano Banana cutouts!
    nb_mappings: list[tuple[str, Path, float, float, float, float, tuple[int, int, int] | None]] = [
        # Rings (from oath_ring.webp)
        ("ring_sapphire", QUEST_ITEMS / "oath_ring.webp", 0.0, 1.05, 1.02, 0.0, (56, 148, 255)),
        ("ring_gold", QUEST_ITEMS / "oath_ring.webp", 0.42, 1.15, 1.02, 0.0, (238, 64, 72)),
        ("ring_obsidian", QUEST_ITEMS / "oath_ring.webp", 0.52, 0.55, 0.78, 0.0, (245, 128, 42)),
        # Amulets (from star_amulet.webp & prop_019.webp)
        ("amulet_kaleidoscope", QUEST_ITEMS / "star_amulet.webp", 0.0, 1.08, 1.02, 0.0, (72, 212, 238)),
        ("amulet_sun", QUEST_ITEMS / "star_amulet.webp", 0.44, 1.25, 1.04, 0.0, (246, 148, 42)),
        ("amulet_pentagram", HS_ITEMS / "prop_019.webp", 0.35, 1.12, 1.0, 0.0, (182, 86, 248)),
        # Charms & Relics (from prop_013, prop_012, prop_009, prop_006, prop_011)
        ("charm_small", HS_ITEMS / "prop_019.webp", 0.0, 1.0, 1.02, 0.0, (112, 206, 168)),
        ("charm_large", HS_ITEMS / "prop_013.webp", 0.0, 1.05, 1.02, 0.0, (72, 220, 152)),
        ("charm_grand", HS_ITEMS / "prop_009.webp", 0.0, 1.08, 1.02, 0.0, (238, 184, 62)),
        ("charm_torch", HS_ITEMS / "prop_006.webp", -0.04, 1.35, 1.05, 0.0, (255, 142, 36)),
        ("charm_annihilus", HS_ITEMS / "prop_012.webp", 0.0, 1.15, 1.0, 0.0, (236, 52, 76)),
        # Weapons
        ("wpn_dagger", HS_ITEMS / "prop_001.webp", 0.0, 1.05, 1.02, 0.0, (92, 192, 255)),
        ("wpn_short_sword", QUEST_ITEMS / "elwin_blade.webp", 0.0, 1.0, 1.02, 0.0, None),
        ("wpn_crystal_sword", QUEST_ITEMS / "star_greatsword.webp", 0.0, 1.18, 1.08, 0.0, (86, 204, 255)),
        ("wpn_phase_blade", QUEST_ITEMS / "star_greatsword.webp", -0.06, 1.25, 1.14, 0.0, (124, 236, 255)),
        ("wpn_colossus_blade", HS_ITEMS / "prop_014.webp", 0.0, 1.1, 1.04, 0.0, (232, 68, 76)),
        ("wpn_axe", QUEST_ITEMS / "grimli_axe.webp", 0.0, 1.05, 1.02, 0.0, None),
        ("wpn_mace_flail", QUEST_ITEMS / "golden_oath.webp", 0.0, 1.05, 1.02, 0.0, (242, 192, 68)),
        ("wpn_polearm", HS_ITEMS / "prop_020.webp", -0.08, 1.05, 1.02, 0.0, (96, 212, 255)),
        ("wpn_jav_spear", HS_ITEMS / "prop_020.webp", 0.42, 1.15, 1.06, 0.0, (244, 196, 72)),
        ("wpn_staff", HS_ITEMS / "prop_005.webp", 0.0, 1.05, 1.02, 0.0, (72, 224, 146)),
        ("wpn_wand", QUEST_ITEMS / "crimson_fang.webp", 0.28, 1.1, 1.02, 0.0, (92, 232, 152)),
        ("wpn_orb", HS_ITEMS / "prop_011.webp", 0.0, 1.12, 1.05, 0.0, (192, 84, 252)),
        ("wpn_claw", QUEST_ITEMS / "silver_dagger.webp", 0.0, 1.05, 1.04, -12.0, None),
        # Offhands / Shields
        ("off_buckler", HS_ITEMS / "prop_003.webp", 0.0, 1.02, 1.0, 0.0, None),
        ("off_monarch", QUEST_ITEMS / "silver_buckler.webp", 0.0, 1.05, 1.04, 0.0, None),
        ("off_paladin_shield", HS_ITEMS / "prop_002.webp", 0.0, 1.1, 1.04, 0.0, (112, 204, 255)),
        ("off_shrunken_head", QUEST_ITEMS / "arcane_tome.webp", 0.24, 1.15, 0.98, 0.0, (86, 224, 132)),
        # Helms
        ("hlm_shako", QUEST_ITEMS / "scout_hood.webp", 0.0, 1.12, 1.02, 0.0, (62, 196, 98)),
        ("hlm_great_helm", QUEST_ITEMS / "paladin_helm.webp", 0.0, 1.05, 1.02, 0.0, None),
        ("hlm_diadem", QUEST_ITEMS / "paladin_helm.webp", 0.12, 1.35, 1.08, 0.0, (250, 212, 88)),
        ("hlm_bone_visage", QUEST_ITEMS / "paladin_helm.webp", 0.08, 0.35, 1.06, 0.0, None),
        # Armors
        ("arm_quilted", QUEST_ITEMS / "leather_brigandine.webp", 0.0, 1.02, 1.0, 0.0, None),
        ("arm_vipermagi", QUEST_ITEMS / "crimson_mail.webp", 0.62, 1.25, 1.04, 0.0, (64, 148, 255)),
        ("arm_archon_plate", QUEST_ITEMS / "plate_cuirass.webp", 0.0, 1.05, 1.04, 0.0, None),
        ("arm_sacred_gold", QUEST_ITEMS / "royal_golden.webp", 0.0, 1.1, 1.04, 0.0, (252, 208, 82)),
        # Gloves
        ("glv_leather", QUEST_ITEMS / "wind_gloves.webp", -0.22, 0.85, 0.95, 0.0, None),
        ("glv_gauntlets", QUEST_ITEMS / "forge_gauntlets.webp", 0.0, 1.05, 1.02, 0.0, None),
        # Boots
        ("bts_boots", QUEST_ITEMS / "stride_boots.webp", -0.15, 0.88, 0.96, 0.0, None),
        ("bts_greaves", QUEST_ITEMS / "stride_boots.webp", 0.08, 1.15, 1.05, 0.0, None),
        # Belts (from Crimson Mane silver-leather harness prop_018.webp)
        ("blt_sash", HS_ITEMS / "prop_018.webp", 0.04, 0.92, 0.98, 0.0, None),
        ("blt_arachnid", HS_ITEMS / "prop_018.webp", 0.74, 1.25, 0.88, 0.0, (186, 82, 252)),
    ]

    for out_name, src, h_shift, s_mult, b_mult, rot, glow in nb_mappings:
        if src.exists():
            cut = load_nanobanana_cutout(src, hue_shift=h_shift, sat_mult=s_mult, bright_mult=b_mult, rotate_deg=rot)
            save_icon(cut, out_name, glow_color=glow)

    # Bow & Rainbow Facet Jewel (crafted with rich multi-stop metallic shading)
    outline = (20, 15, 13, 255)
    img, d = new_canvas()
    cx, cy = 256, 256
    d.polygon([(cx, 96), (384, cy), (cx, 416), (128, cy)], fill=outline)
    d.polygon([(cx, 110), (370, cy), (cx, 402), (142, cy)], fill=(212, 168, 56, 255))
    for qpts, qcol in [
        ([(cx, 134), (344, cy), (cx, cy)], (244, 68, 84)),
        ([(344, cy), (cx, 378), (cx, cy)], (52, 198, 108)),
        ([(cx, 378), (168, cy), (cx, cy)], (56, 148, 252)),
        ([(168, cy), (cx, 134), (cx, cy)], (248, 198, 52)),
    ]:
        d.polygon(qpts, fill=(*qcol, 255), outline=outline)
    d.ellipse((cx - 28, cy - 28, cx + 28, cy + 28), fill=(255, 255, 255, 235), outline=outline, width=4)
    save_icon(img, "jewel_facet", glow_color=(236, 146, 255))

    img, d = new_canvas()
    d.line([(168, 114), (356, 362)], fill=(226, 232, 240, 230), width=5)
    d.arc((116, 86, 404, 418), start=232, end=52, fill=outline, width=30)
    d.arc((116, 86, 404, 418), start=232, end=52, fill=(196, 148, 46, 255), width=18)
    d.arc((122, 92, 398, 412), start=236, end=48, fill=(250, 222, 124, 235), width=7)
    d.line([(178, 326), (376, 146)], fill=outline, width=12)
    d.line([(178, 326), (376, 146)], fill=(242, 214, 118, 255), width=6)
    d.polygon([(392, 130), (350, 142), (374, 168)], fill=(236, 244, 255, 255), outline=outline)
    save_icon(img, "wpn_bow", glow_color=(238, 196, 78))


def main() -> None:
    generate_all_potions()
    generate_all_gems()
    generate_all_runes()
    generate_nanobanana_equipment_and_jewelry()
    count = len(list(OUT_DIR.glob("*.png")))
    print(f"[dia-items] Successfully built {count} license-clean item PNGs in {OUT_DIR}")


if __name__ == "__main__":
    main()
