#!/usr/bin/env python3
"""
Generate dark-fantasy ornate illustrated 256x256 WebP icons for all 7 SNSHero passive skills
into public/quest-assets/arena/icon_pas_*.webp (matching icon_skill_*.webp visual style).
"""
from __future__ import annotations

import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "public" / "quest-assets" / "arena"
S = 512  # 2x supersample for crisp anti-aliased LANCZOS downscale to 256x256


def hex_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))  # type: ignore[return-value]


def make_backdrop(primary: str, secondary: str) -> Image.Image:
    base = Image.new("RGBA", (S, S), (10, 12, 20, 255))
    pr, pg, pb = hex_rgb(primary)
    sr, sg, sb = hex_rgb(secondary)

    # Subtle radial glow + ornate recessed bronze/arcane border
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for r in range(220, 20, -10):
        t = 1.0 - r / 220.0
        a = int(12 + t * 88)
        cr = int(sr * (1 - t) + pr * t)
        cg = int(sg * (1 - t) + pg * t)
        cb = int(sb * (1 - t) + pb * t)
        gd.ellipse((S // 2 - r, S // 2 - r, S // 2 + r, S // 2 + r), fill=(cr, cg, cb, a))
    glow = glow.filter(ImageFilter.GaussianBlur(14))
    base.alpha_composite(glow)

    d = ImageDraw.Draw(base)
    # Dark obsidian corner frame & gilded circular rune ring
    d.rectangle((14, 14, S - 14, S - 14), outline=(pr, pg, pb, 165), width=4)
    d.rectangle((26, 26, S - 26, S - 26), outline=(255, 240, 195, 75), width=2)
    d.ellipse((54, 54, S - 54, S - 54), outline=(pr, pg, pb, 140), width=5)
    d.ellipse((74, 74, S - 74, S - 74), outline=(sr, sg, sb, 95), width=2)

    # Small directional ticks around ring
    cx, cy = S // 2, S // 2
    for i in range(12):
        ang = i * math.pi / 6.0
        r0, r1 = (196, 214) if i % 3 == 0 else (202, 210)
        d.line(
            (cx + math.cos(ang) * r0, cy + math.sin(ang) * r0, cx + math.cos(ang) * r1, cy + math.sin(ang) * r1),
            fill=(254, 240, 138, 170 if i % 3 == 0 else 95),
            width=4 if i % 3 == 0 else 2,
        )
    return base


def add_glow_layer(canvas: Image.Image, draw_fn, blur: int = 12) -> None:
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(layer))
    blurred = layer.filter(ImageFilter.GaussianBlur(blur))
    canvas.alpha_composite(blurred)
    canvas.alpha_composite(layer)


def draw_star_polygon(d: ImageDraw.ImageDraw, cx: float, cy: float, r_out: float, r_in: float, pts: int, rot: float, fill, outline=None, width: int = 2) -> None:
    coords = []
    for i in range(pts * 2):
        a = rot + i * math.pi / pts
        r = r_out if i % 2 == 0 else r_in
        coords.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    d.polygon(coords, fill=fill, outline=outline, width=width)


def render_atk_surge() -> Image.Image:
    im = make_backdrop("#f59e0b", "#7c2d12")
    cx, cy = S // 2, S // 2

    def fg(d: ImageDraw.ImageDraw) -> None:
        # Radiant 8-point starburst + central golden broadsword blade
        draw_star_polygon(d, cx, cy, 158, 42, 8, -math.pi / 2, (251, 191, 36, 170), (254, 243, 199, 230), 3)
        # Sword blade vertical
        d.polygon(
            [(cx, cy - 175), (cx + 22, cy - 110), (cx + 18, cy + 70), (cx - 18, cy + 70), (cx - 22, cy - 110)],
            fill=(254, 249, 195, 245),
            outline=(180, 83, 9, 255),
            width=4,
        )
        d.line((cx, cy - 155, cx, cy + 62), fill=(245, 158, 11, 220), width=5)
        # Crossguard & hilt
        d.polygon(
            [(cx - 66, cy + 62), (cx + 66, cy + 62), (cx + 50, cy + 84), (cx - 50, cy + 84)],
            fill=(217, 119, 6, 255),
            outline=(254, 240, 138, 255),
            width=3,
        )
        d.rectangle((cx - 10, cy + 84, cx + 10, cy + 144), fill=(120, 53, 15, 255), outline=(251, 191, 36, 230), width=3)
        d.ellipse((cx - 18, cy + 138, cx + 18, cy + 170), fill=(251, 191, 36, 255), outline=(255, 255, 255, 220), width=3)

    add_glow_layer(im, fg, blur=14)
    return im


def render_swiftness() -> Image.Image:
    im = make_backdrop("#34d399", "#065f46")
    cx, cy = S // 2, S // 2

    def fg(d: ImageDraw.ImageDraw) -> None:
        # Three sweeping emerald gale-wing arcs & winged boot crest
        for idx, (ox, oy, rad, span) in enumerate([(0, -40, 145, (195, 345)), (-15, 25, 118, (185, 340)), (10, 80, 92, (190, 335))]):
            col = (167, 243, 208, 245) if idx == 0 else (52, 211, 153, 220)
            d.arc((cx + ox - rad, cy + oy - rad * 0.55, cx + ox + rad, cy + oy + rad * 0.55), start=span[0], end=span[1], fill=col, width=18 - idx * 3)
        # Stylized winged gale emblem in center
        for side in (-1, 1):
            pts = [
                (cx, cy + 40),
                (cx + side * 46, cy - 10),
                (cx + side * 140, cy - 95),
                (cx + side * 112, cy - 32),
                (cx + side * 155, cy - 22),
                (cx + side * 85, cy + 28),
                (cx + side * 120, cy + 45),
                (cx + side * 40, cy + 68),
            ]
            d.polygon(pts, fill=(110, 231, 183, 235), outline=(236, 253, 245, 255), width=3)
        draw_star_polygon(d, cx, cy - 12, 34, 12, 4, 0, (255, 255, 255, 250))

    add_glow_layer(im, fg, blur=12)
    return im


def render_haste() -> Image.Image:
    im = make_backdrop("#a78bfa", "#4c1d95")
    cx, cy = S // 2, S // 2

    def fg(d: ImageDraw.ImageDraw) -> None:
        # Twin crossed violet-silver rapid blades + motion speed arcs
        d.arc((cx - 165, cy - 165, cx + 165, cy + 165), start=210, end=330, fill=(221, 214, 254, 220), width=12)
        d.arc((cx - 165, cy - 165, cx + 165, cy + 165), start=30, end=150, fill=(167, 139, 250, 220), width=12)
        for sign in (-1, 1):
            tip = (cx + sign * 125, cy - 128)
            base_l = (cx - sign * 85 - 14, cy + 92 - 14)
            base_r = (cx - sign * 85 + 14, cy + 92 + 14)
            mid = (cx + sign * 45, cy - 52)
            d.polygon([tip, mid, base_r, base_l], fill=(237, 233, 254, 245), outline=(124, 58, 237, 255), width=4)
            # Crossguard
            hx, hy = cx - sign * 62, cy + 68
            d.line((hx - sign * 28, hy - 22, hx + sign * 28, hy + 22), fill=(251, 191, 36, 255), width=11)
        draw_star_polygon(d, cx, cy, 42, 14, 4, math.pi / 4, (255, 255, 255, 245), (196, 181, 253, 255), 2)

    add_glow_layer(im, fg, blur=12)
    return im


def render_vitality() -> Image.Image:
    im = make_backdrop("#f43f5e", "#881337")
    cx, cy = S // 2, S // 2 + 10

    def fg(d: ImageDraw.ImageDraw) -> None:
        # Ornate faceted ruby heart crystal with golden filigree cradle
        heart = [
            (cx, cy + 135),
            (cx - 135, cy + 8),
            (cx - 148, cy - 68),
            (cx - 88, cy - 122),
            (cx - 24, cy - 95),
            (cx, cy - 58),
            (cx + 24, cy - 95),
            (cx + 88, cy - 122),
            (cx + 148, cy - 68),
            (cx + 135, cy + 8),
        ]
        d.polygon(heart, fill=(225, 29, 72, 245), outline=(254, 205, 211, 255), width=5)
        # Inner crystal facets
        d.polygon([(cx, cy + 125), (cx - 85, cy - 10), (cx, cy - 42), (cx + 85, cy - 10)], fill=(251, 113, 133, 210))
        d.polygon([(cx - 85, cy - 10), (cx - 72, cy - 95), (cx, cy - 42)], fill=(255, 228, 230, 175))
        # Gold cradle & central cross gleam
        d.arc((cx - 165, cy - 40, cx + 165, cy + 160), start=15, end=165, fill=(251, 191, 36, 235), width=9)
        draw_star_polygon(d, cx - 42, cy - 52, 26, 8, 4, 0, (255, 255, 255, 250))

    add_glow_layer(im, fg, blur=14)
    return im


def render_crit() -> Image.Image:
    im = make_backdrop("#facc15", "#713f12")
    cx, cy = S // 2, S // 2

    def fg(d: ImageDraw.ImageDraw) -> None:
        # Golden hunter-eye reticle & piercing starlight needle
        d.ellipse((cx - 135, cy - 82, cx + 135, cy + 82), fill=(30, 20, 8, 220), outline=(250, 204, 21, 255), width=9)
        d.ellipse((cx - 64, cy - 64, cx + 64, cy + 64), fill=(245, 158, 11, 240), outline=(254, 249, 195, 255), width=4)
        # Slit pupil
        d.polygon([(cx, cy - 48), (cx + 16, cy), (cx, cy + 48), (cx - 16, cy)], fill=(15, 10, 5, 255))
        # Crosshair cardinal spikes
        for dx, dy in ((0, -175), (0, 175), (-185, 0), (185, 0)):
            d.line((cx + dx * 0.42, cy + dy * 0.42, cx + dx, cy + dy), fill=(254, 240, 138, 245), width=10)
        draw_star_polygon(d, cx, cy, 28, 8, 4, 0, (255, 255, 255, 240))

    add_glow_layer(im, fg, blur=12)
    return im


def render_mana_circulation() -> Image.Image:
    im = make_backdrop("#38bdf8", "#0c4a6e")
    cx, cy = S // 2, S // 2

    def fg(d: ImageDraw.ImageDraw) -> None:
        # Swirling sapphire-cyan circular vortex arcs + infinity mana streams + orbiting droplets
        for rad, start, end, col, w in [
            (152, 20, 165, (56, 189, 248, 245), 18),
            (152, 200, 345, (186, 230, 253, 245), 18),
            (108, 70, 235, (14, 165, 233, 235), 14),
            (108, 250, 55, (224, 242, 254, 240), 14),
        ]:
            d.arc((cx - rad, cy - rad, cx + rad, cy + rad), start=start, end=end, fill=col, width=w)
        # Arrowheads at ends of outer circulation cycle
        for angle in (-0.25, math.pi - 0.25):
            ax = cx + math.cos(angle) * 152
            ay = cy + math.sin(angle) * 152
            tx = -math.sin(angle)
            ty = math.cos(angle)
            nx = math.cos(angle)
            ny = math.sin(angle)
            d.polygon(
                [
                    (ax + tx * 34, ay + ty * 34),
                    (ax - tx * 12 + nx * 24, ay - ty * 12 + ny * 24),
                    (ax - tx * 12 - nx * 24, ay - ty * 12 - ny * 24),
                ],
                fill=(224, 242, 254, 255),
                outline=(2, 132, 199, 255),
                width=3,
            )
        # Glowing central mana core orb + faceted diamond
        d.ellipse((cx - 56, cy - 56, cx + 56, cy + 56), fill=(14, 165, 233, 235), outline=(224, 242, 254, 255), width=5)
        d.polygon([(cx, cy - 38), (cx + 28, cy), (cx, cy + 38), (cx - 28, cy)], fill=(255, 255, 255, 245))
        for ang in (math.pi * 0.25, math.pi * 1.25):
            ox, oy = cx + math.cos(ang) * 108, cy + math.sin(ang) * 108
            d.ellipse((ox - 13, oy - 13, ox + 13, oy + 13), fill=(186, 230, 253, 255), outline=(255, 255, 255, 255), width=2)

    add_glow_layer(im, fg, blur=14)
    return im


def render_lifesteal() -> Image.Image:
    im = make_backdrop("#c084fc", "#581c87")
    cx, cy = S // 2, S // 2

    def fg(d: ImageDraw.ImageDraw) -> None:
        # Dark-fantasy crimson blood orb wrapped in amethyst siphon crescents
        d.arc((cx - 156, cy - 156, cx + 156, cy + 156), start=125, end=275, fill=(192, 132, 252, 245), width=18)
        d.arc((cx - 156, cy - 156, cx + 156, cy + 156), start=305, end=95, fill=(232, 121, 249, 245), width=18)
        # Rising siphon soul tendrils
        d.ellipse((cx - 72, cy - 64, cx + 72, cy + 80), fill=(190, 18, 60, 250), outline=(244, 114, 182, 255), width=5)
        d.ellipse((cx - 38, cy - 38, cx + 12, cy + 12), fill=(251, 113, 133, 210))
        # Twin fang crescents above the blood sphere
        for sign in (-1, 1):
            d.polygon(
                [
                    (cx + sign * 88, cy - 148),
                    (cx + sign * 42, cy - 40),
                    (cx + sign * 18, cy - 82),
                ],
                fill=(245, 208, 254, 245),
                outline=(147, 51, 234, 255),
                width=3,
            )
        draw_star_polygon(d, cx, cy + 8, 32, 10, 4, 0, (255, 228, 230, 245))

    add_glow_layer(im, fg, blur=14)
    return im


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    targets = {
        "icon_pas_atk_surge.webp": render_atk_surge,
        "icon_pas_swiftness.webp": render_swiftness,
        "icon_pas_haste.webp": render_haste,
        "icon_pas_vitality.webp": render_vitality,
        "icon_pas_crit.webp": render_crit,
        "icon_pas_cdr.webp": render_mana_circulation,
        "icon_pas_lifesteal.webp": render_lifesteal,
    }
    for fname, fn in targets.items():
        hi = fn()
        lo = hi.resize((256, 256), Image.Resampling.LANCZOS)
        lo.save(OUT_DIR / fname, format="WEBP", quality=92, method=4)
        print("Generated:", OUT_DIR / fname)


if __name__ == "__main__":
    main()
