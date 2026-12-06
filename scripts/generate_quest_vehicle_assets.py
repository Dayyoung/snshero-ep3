#!/usr/bin/env python3
"""Generate SNSHero Quest vehicle, harbor dock, and cliff launch WebP assets."""

from pathlib import Path
from PIL import Image, ImageDraw

OUT_DIR = Path(__file__).resolve().parent.parent / "public" / "quest-assets" / "vehicles"
OUT_DIR.mkdir(parents=True, exist_ok=True)


def make_canvas(w: int, h: int):
    img = Image.new("RGBA", (w * 2, h * 2), (0, 0, 0, 0))
    return img, ImageDraw.Draw(img, "RGBA")


def save_webp(img: Image.Image, w: int, h: int, name: str):
    out = img.resize((w, h), Image.Resampling.LANCZOS)
    path = OUT_DIR / f"{name}.webp"
    out.save(path, format="WEBP", quality=92, method=6)
    print(f"Generated {path} ({w}x{h})")


def draw_horse():
    w, h = 128, 128
    img, d = make_canvas(w, h)
    ink = (34, 22, 18, 255)

    # Soft ground shadow
    d.ellipse((46, 202, 210, 234), fill=(15, 10, 8, 95))

    # Tail (crimson-chestnut flowing hair)
    d.polygon(
        [(52, 118), (22, 146), (34, 178), (58, 150)],
        fill=(146, 39, 32, 255),
        outline=ink,
        width=4,
    )
    d.polygon([(48, 126), (30, 152), (42, 166)], fill=(196, 68, 48, 230))

    # Back legs
    d.rounded_rectangle((68, 146, 86, 214), radius=7, fill=(102, 48, 30, 255), outline=ink, width=4)
    d.rounded_rectangle((158, 146, 176, 214), radius=7, fill=(102, 48, 30, 255), outline=ink, width=4)

    # Body (warm chestnut bay warhorse)
    d.rounded_rectangle((56, 104, 188, 162), radius=26, fill=(148, 72, 42, 255), outline=ink, width=5)
    d.ellipse((70, 110, 176, 144), fill=(176, 94, 56, 165))

    # Front legs
    d.rounded_rectangle((84, 148, 104, 218), radius=8, fill=(138, 66, 38, 255), outline=ink, width=4)
    d.rounded_rectangle((170, 148, 190, 218), radius=8, fill=(138, 66, 38, 255), outline=ink, width=4)
    # Hooves
    for lx in (68, 84, 158, 170):
        d.rectangle((lx, 202, lx + 18, 218), fill=(42, 34, 32, 255), outline=ink, width=3)

    # Neck & head
    d.polygon(
        [(154, 118), (178, 56), (206, 62), (186, 134)],
        fill=(148, 72, 42, 255),
        outline=ink,
        width=5,
    )
    # Crimson mane (EP8 Crimson Mane homage)
    d.polygon(
        [(150, 112), (168, 48), (182, 52), (164, 108)],
        fill=(185, 48, 38, 255),
        outline=ink,
        width=4,
    )
    # Head & muzzle
    d.polygon(
        [(176, 54), (222, 74), (216, 98), (178, 88)],
        fill=(158, 78, 46, 255),
        outline=ink,
        width=5,
    )
    # Ears
    d.polygon([(176, 54), (182, 34), (194, 54)], fill=(148, 72, 42, 255), outline=ink, width=4)
    # White star & eye
    d.ellipse((196, 64, 206, 74), fill=(250, 240, 215, 255))
    d.ellipse((188, 66, 196, 74), fill=(24, 18, 16, 255))

    # Leather saddle & gold trim
    d.rounded_rectangle((96, 94, 148, 126), radius=10, fill=(78, 42, 26, 255), outline=ink, width=4)
    d.rectangle((100, 114, 144, 126), fill=(234, 179, 58, 255), outline=ink, width=3)
    d.line([(122, 122), (122, 152)], fill=(70, 40, 22, 255), width=5)
    d.rectangle((114, 150, 130, 160), outline=(234, 179, 58, 255), width=4)

    # Gold bridle
    d.line([(196, 86), (144, 104)], fill=(234, 179, 58, 255), width=4)
    save_webp(img, w, h, "horse")


def draw_carriage():
    w, h = 160, 128
    img, d = make_canvas(w, h)
    ink = (30, 22, 18, 255)

    # Shadow
    d.ellipse((32, 210, 288, 240), fill=(12, 10, 8, 95))

    # Coach canopy roof (Elwin Guild navy & gold trim)
    d.rounded_rectangle((62, 54, 246, 92), radius=14, fill=(38, 64, 112, 255), outline=ink, width=5)
    d.rectangle((66, 82, 242, 94), fill=(234, 179, 58, 255), outline=ink, width=3)

    # Wooden carriage cabin
    d.rounded_rectangle((70, 92, 238, 178), radius=12, fill=(138, 86, 46, 255), outline=ink, width=5)
    # Cabin window & curtain
    d.rounded_rectangle((96, 104, 150, 142), radius=6, fill=(248, 226, 158, 255), outline=ink, width=4)
    d.rounded_rectangle((164, 104, 212, 142), radius=6, fill=(248, 226, 158, 255), outline=ink, width=4)
    d.line([(123, 104), (123, 142)], fill=ink, width=3)
    d.line([(188, 104), (188, 142)], fill=ink, width=3)

    # Driver seat & front shaft
    d.rounded_rectangle((236, 126, 276, 172), radius=8, fill=(108, 64, 34, 255), outline=ink, width=4)
    d.line([(266, 166), (308, 172)], fill=(96, 58, 30, 255), width=8)

    # Warm hanging lantern on front
    d.line([(256, 94), (256, 112)], fill=ink, width=4)
    d.rounded_rectangle((246, 110, 266, 134), radius=4, fill=(254, 240, 138, 255), outline=ink, width=3)

    # Gold crest on door
    d.ellipse((146, 148, 166, 168), fill=(245, 194, 66, 255), outline=ink, width=3)

    # Wheels (large rear, medium front)
    for cx, cy, r in ((102, 184, 38), (222, 190, 32)):
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(92, 54, 28, 255), outline=ink, width=6)
        d.ellipse((cx - r + 10, cy - r + 10, cx + r - 10, cy + r - 10), outline=(212, 164, 68, 255), width=4)
        for ang in range(0, 180, 45):
            import math
            dx = int(math.cos(math.radians(ang)) * (r - 6))
            dy = int(math.sin(math.radians(ang)) * (r - 6))
            d.line([(cx - dx, cy - dy), (cx + dx, cy + dy)], fill=ink, width=4)
        d.ellipse((cx - 8, cy - 8, cx + 8, cy + 8), fill=(234, 179, 58, 255), outline=ink, width=3)

    save_webp(img, w, h, "carriage")


def draw_ship():
    w, h = 160, 160
    img, d = make_canvas(w, h)
    ink = (26, 24, 32, 255)

    # Water wake shadow
    d.ellipse((34, 248, 288, 290), fill=(28, 112, 158, 120))
    d.arc((42, 254, 280, 286), start=10, end=170, fill=(224, 247, 250, 210), width=5)

    # Hull (SNSHero Starlight Galleon)
    d.polygon(
        [(46, 206), (274, 206), (298, 178), (254, 258), (74, 258), (34, 184)],
        fill=(124, 72, 38, 255),
        outline=ink,
        width=5,
    )
    # Upper deck & stern cabin
    d.rounded_rectangle((52, 172, 118, 208), radius=8, fill=(148, 88, 48, 255), outline=ink, width=4)
    d.rectangle((48, 204, 278, 218), fill=(234, 179, 58, 255), outline=ink, width=3)
    # Portholes
    for px in (110, 148, 186, 224):
        d.ellipse((px - 8, 224, px + 8, 240), fill=(254, 240, 138, 255), outline=ink, width=3)

    # Main mast & bowsprit
    d.line([(160, 42), (160, 206)], fill=(86, 50, 26, 255), width=10)
    d.line([(268, 192), (308, 166)], fill=(86, 50, 26, 255), width=8)

    # Billowing Starlight Sail
    d.polygon(
        [(96, 74), (226, 74), (240, 168), (88, 168)],
        fill=(248, 244, 232, 255),
        outline=ink,
        width=5,
    )
    # Navy & gold star emblem on sail
    d.polygon(
        [(160, 92), (170, 114), (192, 118), (174, 134), (178, 156), (160, 144), (142, 156), (146, 134), (128, 118), (150, 114)],
        fill=(37, 99, 235, 255),
        outline=(234, 179, 58, 255),
        width=3,
    )

    # Pennant flag on top
    d.polygon([(160, 34), (208, 44), (160, 56)], fill=(220, 38, 38, 255), outline=ink, width=3)

    save_webp(img, w, h, "ship")


def draw_paraglider():
    w, h = 160, 128
    img, d = make_canvas(w, h)
    ink = (28, 24, 38, 255)

    # Subtle air stream lines
    d.arc((24, 176, 296, 228), start=195, end=345, fill=(186, 230, 253, 150), width=4)

    # Canopy wing (Celia Wind-Silk & Starlight Glider)
    d.chord((26, 36, 294, 164), start=185, end=355, fill=(56, 189, 248, 255), outline=ink, width=5)
    # Wing rib panels (cream & gold trim)
    d.polygon([(160, 38), (122, 98), (198, 98)], fill=(254, 243, 199, 240), outline=ink, width=4)
    d.polygon([(78, 52), (46, 98), (108, 98)], fill=(14, 116, 144, 220), outline=ink, width=3)
    d.polygon([(242, 52), (212, 98), (274, 98)], fill=(14, 116, 144, 220), outline=ink, width=3)

    # Gold leading edge
    d.arc((26, 36, 294, 164), start=188, end=352, fill=(250, 204, 21, 255), width=6)

    # Suspension cords to harness bar
    for sx in (64, 112, 160, 208, 256):
        d.line([(sx, 98), (160, 176)], fill=(226, 232, 240, 220), width=3)

    # Harness & control crossbar
    d.line([(128, 176), (192, 176)], fill=(120, 74, 38, 255), width=8)
    d.rounded_rectangle((144, 176, 176, 206), radius=8, fill=(51, 65, 85, 255), outline=ink, width=4)
    d.ellipse((152, 184, 168, 198), fill=(250, 204, 21, 255))

    save_webp(img, w, h, "paraglider")


def draw_harbor_dock():
    w, h = 160, 96
    img, d = make_canvas(w, h)
    ink = (28, 20, 14, 255)

    # Water ripples beneath pier
    d.ellipse((18, 118, 302, 178), fill=(30, 118, 168, 120))

    # Wooden support pilings
    for px in (44, 116, 196, 268):
        d.rounded_rectangle((px - 10, 64, px + 10, 162), radius=5, fill=(92, 54, 28, 255), outline=ink, width=4)
        # Rope wrap
        d.rectangle((px - 11, 88, px + 11, 98), fill=(214, 178, 118, 255), outline=ink, width=2)

    # Pier planks
    d.rounded_rectangle((28, 78, 292, 134), radius=8, fill=(146, 94, 52, 255), outline=ink, width=5)
    for x in range(48, 280, 24):
        d.line([(x, 80), (x, 132)], fill=(96, 58, 30, 220), width=3)

    # Harbor lantern post
    d.rectangle((36, 28, 48, 86), fill=(72, 46, 28, 255), outline=ink, width=4)
    d.line([(42, 32), (66, 32)], fill=ink, width=5)
    d.rounded_rectangle((56, 36, 76, 62), radius=5, fill=(254, 240, 138, 255), outline=ink, width=3)
    d.ellipse((46, 26, 86, 72), fill=(253, 224, 71, 60))

    # Coiled mooring rope
    d.ellipse((234, 92, 268, 118), fill=(214, 178, 118, 255), outline=ink, width=4)
    d.ellipse((244, 98, 258, 112), fill=(146, 94, 52, 255), outline=ink, width=2)

    save_webp(img, w, h, "harbor_dock")


def draw_cliff_launch():
    w, h = 128, 128
    img, d = make_canvas(w, h)
    ink = (26, 26, 34, 255)

    # Stone cliff base
    d.polygon(
        [(30, 222), (56, 138), (202, 138), (228, 222)],
        fill=(94, 102, 118, 255),
        outline=ink,
        width=5,
    )
    # Wooden launch ramp
    d.polygon(
        [(54, 146), (218, 108), (224, 126), (58, 166)],
        fill=(152, 98, 54, 255),
        outline=ink,
        width=5,
    )
    # Wind sock / glider banner pole
    d.line([(74, 40), (74, 154)], fill=(74, 48, 28, 255), width=8)
    d.polygon(
        [(74, 44), (150, 56), (138, 72), (74, 68)],
        fill=(56, 189, 248, 255),
        outline=ink,
        width=4,
    )
    d.polygon([(74, 50), (118, 58), (112, 65), (74, 62)], fill=(250, 204, 21, 255))

    save_webp(img, w, h, "cliff_launch")


if __name__ == "__main__":
    draw_horse()
    draw_carriage()
    draw_ship()
    draw_paraglider()
    draw_harbor_dock()
    draw_cliff_launch()
