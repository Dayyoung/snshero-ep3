#!/usr/bin/env python3
"""
Generate 100% original SNSHero 16/32-bit pixel-art assets and seamless open-world map:
  - public/quest-assets/openworld/tilesheet.png (256x256, 16x16 tiles, 16x16 grid)
  - public/quest-assets/openworld/sprites/*.png + sprites_bundle.json
  - public/quest-assets/openworld/vfx/*.png (Celia gust, Ignis flame, Grimli axe, Kadan slash, sparks, death, shadow, gate_seal, chest, quest marks)
  - public/quest-assets/openworld/items/item-*.png
  - public/quest-assets/openworld/ui/wood_plank.png
  - public/quest-assets/maps/snshero_world.json (192x144 seamless open-world continent)
"""
from __future__ import annotations

import json
import math
import random
from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OPENWORLD_DIR = ROOT / "public" / "quest-assets" / "openworld"
SPRITES_DIR = OPENWORLD_DIR / "sprites"
VFX_DIR = OPENWORLD_DIR / "vfx"
ITEMS_DIR = OPENWORLD_DIR / "items"
UI_DIR = OPENWORLD_DIR / "ui"
MAPS_DIR = ROOT / "public" / "quest-assets" / "maps"

OUTLINE = (28, 24, 22, 255)
TILE_SIZE = 16


def ensure_dirs() -> None:
    for d in (OPENWORLD_DIR, SPRITES_DIR, VFX_DIR, ITEMS_DIR, UI_DIR, MAPS_DIR):
        d.mkdir(parents=True, exist_ok=True)


def clamp(v: int) -> int:
    return max(0, min(255, v))


def shade(rgb: tuple[int, int, int], factor: float, a: int = 255) -> tuple[int, int, int, int]:
    return (clamp(int(rgb[0] * factor)), clamp(int(rgb[1] * factor)), clamp(int(rgb[2] * factor)), a)


def rgba(rgb: tuple[int, int, int], a: int = 255) -> tuple[int, int, int, int]:
    return (rgb[0], rgb[1], rgb[2], a)


def mix(c1: tuple[int, int, int], c2: tuple[int, int, int], t: float, a: int = 255) -> tuple[int, int, int, int]:
    return (
        clamp(int(c1[0] * (1 - t) + c2[0] * t)),
        clamp(int(c1[1] * (1 - t) + c2[1] * t)),
        clamp(int(c1[2] * (1 - t) + c2[2] * t)),
        a,
    )


def add_pixel_outline(img: Image.Image, color: tuple[int, int, int, int] = OUTLINE) -> Image.Image:
    w, h = img.size
    src = img.load()
    out = img.copy()
    dst = out.load()
    for y in range(h):
        for x in range(w):
            if src[x, y][3] == 0:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3] > 60:
                        dst[x, y] = color
                        break
    return out


# =============================================================================
# 1. TILESHEET (256x256 = 16x16 grid of 16x16 tiles, 1-based tid 1..256)
# =============================================================================

def make_noise_tile(base: tuple[int, int, int], alt1: tuple[int, int, int], alt2: tuple[int, int, int], seed: int, dither: float = 0.22) -> Image.Image:
    rng = random.Random(seed)
    img = Image.new("RGBA", (16, 16), rgba(base))
    px = img.load()
    for y in range(16):
        for x in range(16):
            r = rng.random()
            if r < dither * 0.55:
                px[x, y] = rgba(alt1)
            elif r < dither:
                px[x, y] = rgba(alt2)
            elif (x + y) % 5 == 0 and rng.random() < 0.35:
                px[x, y] = shade(base, 0.94)
    return img


def make_brick_tile(base: tuple[int, int, int], mortar: tuple[int, int, int], hi: tuple[int, int, int], seed: int) -> Image.Image:
    rng = random.Random(seed)
    img = Image.new("RGBA", (16, 16), rgba(base))
    px = img.load()
    for y in range(16):
        row = y // 4
        offset = 4 if row % 2 == 1 else 0
        for x in range(16):
            if y % 4 == 0 or (x + offset) % 8 == 0:
                px[x, y] = rgba(mortar)
            elif y % 4 == 1:
                px[x, y] = rgba(hi) if rng.random() < 0.65 else rgba(base)
            elif rng.random() < 0.2:
                px[x, y] = shade(base, 0.9)
    return img


def make_water_tile(c_deep: tuple[int, int, int], c_mid: tuple[int, int, int], c_foam: tuple[int, int, int], frame: int, seed: int) -> Image.Image:
    img = make_noise_tile(c_deep, c_mid, shade(c_deep, 0.88), seed, 0.3)
    px = img.load()
    shift = frame * 3
    for y in (3, 8, 13):
        for x in range(16):
            wx = (x + shift + (y * 2)) % 16
            if 2 <= wx <= 6:
                px[x, y] = rgba(c_mid)
            if 3 <= wx <= 4 and y in (3, 13):
                px[x, y] = rgba(c_foam)
    return img


def make_tree_pair(foliage_dark: tuple[int, int, int], foliage_mid: tuple[int, int, int], foliage_hi: tuple[int, int, int], trunk: tuple[int, int, int], snow_cap: bool = False) -> tuple[Image.Image, Image.Image]:
    """Returns (bottom_collision_tile, top_high_tile)."""
    full = Image.new("RGBA", (16, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(full)
    # Trunk
    d.rectangle([6, 20, 9, 30], fill=rgba(trunk))
    d.rectangle([7, 21, 8, 30], fill=shade(trunk, 1.25))
    d.rectangle([5, 29, 10, 31], fill=shade(trunk, 0.7))
    # Canopy layers
    d.ellipse([1, 8, 14, 23], fill=rgba(foliage_dark))
    d.ellipse([2, 4, 13, 18], fill=rgba(foliage_mid))
    d.ellipse([3, 2, 12, 13], fill=rgba(foliage_hi))
    if snow_cap:
        d.ellipse([3, 2, 12, 8], fill=(238, 246, 255, 255))
        d.rectangle([5, 7, 10, 9], fill=(214, 230, 248, 255))
    full = add_pixel_outline(full)
    top = full.crop((0, 0, 16, 16))
    bot = full.crop((0, 16, 16, 32))
    return bot, top


def make_house_wall(wall: tuple[int, int, int], timber: tuple[int, int, int], window: tuple[int, int, int], has_door: bool = False) -> Image.Image:
    img = Image.new("RGBA", (16, 16), rgba(wall))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, 15, 1], fill=rgba(timber))
    d.rectangle([0, 14, 15, 15], fill=shade(timber, 0.75))
    d.rectangle([0, 0, 1, 15], fill=rgba(timber))
    d.rectangle([14, 0, 15, 15], fill=rgba(timber))
    if has_door:
        d.rectangle([5, 5, 10, 15], fill=shade(timber, 0.8))
        d.rectangle([6, 6, 9, 14], fill=timber)
        d.point((9, 10), fill=(245, 208, 66, 255))
    else:
        d.rectangle([4, 4, 11, 10], fill=rgba(timber))
        d.rectangle([5, 5, 10, 9], fill=rgba(window))
        d.line([7, 5, 7, 9], fill=rgba(timber))
        d.line([5, 7, 10, 7], fill=rgba(timber))
    return img


def make_roof_tile(c_dark: tuple[int, int, int], c_mid: tuple[int, int, int], c_hi: tuple[int, int, int], snow: bool = False) -> Image.Image:
    img = Image.new("RGBA", (16, 16), rgba(c_mid))
    px = img.load()
    for y in range(16):
        for x in range(16):
            if y % 4 == 0:
                px[x, y] = rgba(c_dark)
            elif y % 4 == 1:
                px[x, y] = rgba(c_hi)
            if snow and y < 5 and ((x + y) % 3 != 0):
                px[x, y] = (236, 244, 252, 255)
    return img


def make_stained_glass_tile(frame_col: tuple[int, int, int], glass_red: tuple[int, int, int], glass_gold: tuple[int, int, int], variant: int) -> Image.Image:
    img = Image.new("RGBA", (16, 16), rgba(frame_col))
    d = ImageDraw.Draw(img)
    d.rectangle([2, 1, 13, 14], fill=shade(frame_col, 0.7))
    d.polygon([(7, 2), (3, 6), (3, 13), (12, 13), (12, 6)], fill=rgba(glass_red))
    d.polygon([(7, 4), (5, 7), (7, 11), (10, 7)], fill=rgba(glass_gold if variant % 2 == 0 else (252, 110, 120)))
    d.line([7, 2, 7, 13], fill=rgba(frame_col))
    d.line([3, 8, 12, 8], fill=rgba(frame_col))
    if variant == 2:
        d.point((7, 7), fill=(255, 245, 190, 255))
    return img


def make_crystal_tile(bg: tuple[int, int, int], c1: tuple[int, int, int], c2: tuple[int, int, int], frame: int) -> Image.Image:
    img = make_noise_tile(bg, shade(bg, 1.15), shade(bg, 0.85), 310 + frame, 0.25)
    d = ImageDraw.Draw(img)
    glow = mix(c1, (255, 255, 255), 0.35 if frame == 1 else (0.15 if frame == 0 else 0.5))
    d.polygon([(4, 14), (2, 8), (5, 3), (7, 9), (7, 14)], fill=rgba(c1))
    d.polygon([(9, 14), (8, 6), (11, 2), (13, 7), (12, 14)], fill=rgba(c2))
    d.line([5, 4, 5, 11], fill=glow)
    d.line([11, 3, 11, 10], fill=glow)
    return img


def make_brazier_tile(bg: tuple[int, int, int], flame_c1: tuple[int, int, int], flame_c2: tuple[int, int, int], frame: int) -> Image.Image:
    img = make_noise_tile(bg, shade(bg, 1.08), shade(bg, 0.92), 400 + frame, 0.18)
    d = ImageDraw.Draw(img)
    d.rectangle([4, 10, 11, 14], fill=(64, 62, 68, 255))
    d.rectangle([5, 9, 10, 10], fill=(110, 106, 116, 255))
    shift = -1 if frame == 1 else (1 if frame == 2 else 0)
    d.polygon([(5, 9), (8 + shift, 2), (10, 9)], fill=rgba(flame_c1))
    d.polygon([(6, 9), (8 + shift, 5), (9, 9)], fill=rgba(flame_c2))
    return img


def generate_tilesheet() -> Image.Image:
    sheet = Image.new("RGBA", (256, 256), (0, 0, 0, 0))

    def put(tid: int, tile: Image.Image) -> None:
        idx = tid - 1
        col = idx % 16
        row = idx // 16
        sheet.paste(tile, (col * 16, row * 16))

    # Row 0 (tid 1..16): Common / Bridges / Gates
    put(1, make_noise_tile((14, 16, 24), (20, 22, 32), (10, 12, 18), 1, 0.15))
    put(2, make_noise_tile((138, 126, 104), (150, 138, 114), (124, 112, 92), 2, 0.25))
    put(3, make_noise_tile((126, 116, 98), (138, 128, 108), (112, 102, 86), 3, 0.25))
    put(4, make_brick_tile((132, 130, 126), (92, 90, 86), (156, 154, 148), 4))
    # Bridge wood H / V / rail (5..7)
    for tid_b, vert in ((5, False), (6, True)):
        b = Image.new("RGBA", (16, 16), (124, 82, 48, 255))
        d = ImageDraw.Draw(b)
        if not vert:
            for x in range(0, 16, 4):
                d.line([x, 0, x, 15], fill=(82, 52, 28, 255))
                d.line([x + 1, 0, x + 1, 15], fill=(148, 102, 62, 255))
            d.rectangle([0, 0, 15, 1], fill=(170, 124, 76, 255))
            d.rectangle([0, 14, 15, 15], fill=(68, 42, 22, 255))
        else:
            for y in range(0, 16, 4):
                d.line([0, y, 15, y], fill=(82, 52, 28, 255))
                d.line([0, y + 1, 15, y + 1], fill=(148, 102, 62, 255))
            d.rectangle([0, 0, 1, 15], fill=(170, 124, 76, 255))
            d.rectangle([14, 0, 15, 15], fill=(68, 42, 22, 255))
        put(tid_b, b)
    put(7, make_brick_tile((98, 96, 102), (56, 54, 60), (128, 126, 134), 7))
    # Gate seal anim (8..10) & open gate floor (11..12)
    for f in range(3):
        g = make_brick_tile((64, 58, 72), (38, 34, 46), (86, 78, 96), 8 + f)
        d = ImageDraw.Draw(g)
        c_beam = (239, 68, 68, 220) if f != 1 else (251, 146, 60, 240)
        d.rectangle([0, 5, 15, 10], fill=(120, 20, 30, 180))
        d.line([0, 7 + (f % 2), 15, 7 + (f % 2)], fill=c_beam)
        d.rectangle([6, 3, 9, 12], fill=(245, 208, 66, 255))
        d.point((7, 7), fill=(255, 255, 255, 255))
        put(8 + f, g)
    for k in range(2):
        og = make_brick_tile((150, 142, 124), (104, 96, 82), (176, 168, 146), 11 + k)
        d = ImageDraw.Draw(og)
        d.rectangle([2, 2, 13, 13], outline=(218, 178, 68, 160))
        put(11 + k, og)
    # Signpost (13) & Torch brazier (14..16)
    sp = make_noise_tile((138, 126, 104), (150, 138, 114), (124, 112, 92), 13, 0.2)
    sd = ImageDraw.Draw(sp)
    sd.rectangle([7, 7, 8, 14], fill=(92, 58, 32, 255))
    sd.rectangle([3, 3, 12, 8], fill=(168, 118, 68, 255))
    sd.rectangle([3, 3, 12, 8], outline=OUTLINE)
    put(13, sp)
    for f in range(3):
        put(14 + f, make_brazier_tile((112, 104, 92), (249, 115, 22), (253, 224, 71), f))

    # Row 1 (tid 17..32): Ch.0 Kadan's Home / Training Yard (Snowy Grass, Timber, Pine, Cabin)
    put(17, make_noise_tile((178, 208, 198), (196, 222, 214), (152, 186, 174), 17, 0.28))
    put(18, make_noise_tile((196, 218, 212), (222, 236, 234), (168, 198, 188), 18, 0.30))
    put(19, make_noise_tile((162, 196, 182), (182, 212, 200), (140, 174, 158), 19, 0.24))
    put(20, make_noise_tile((152, 128, 100), (166, 142, 112), (136, 114, 88), 20, 0.26))
    put(21, make_noise_tile((144, 120, 94), (186, 196, 202), (128, 106, 82), 21, 0.28))
    put(22, make_brick_tile((156, 112, 72), (98, 66, 38), (178, 134, 88), 22))
    put(23, make_brick_tile((142, 100, 62), (92, 60, 34), (166, 122, 78), 23))
    pine_b, pine_t = make_tree_pair((36, 78, 56), (48, 102, 72), (72, 132, 92), (96, 62, 38), snow_cap=True)
    put(24, pine_b)
    put(25, pine_t)
    put(26, make_house_wall((218, 204, 178), (112, 74, 42), (248, 208, 112), has_door=False))
    put(27, make_house_wall((218, 204, 178), (112, 74, 42), (248, 208, 112), has_door=True))
    put(28, make_roof_tile((86, 56, 40), (124, 78, 54), (154, 98, 68), snow=True))
    put(29, make_roof_tile((68, 76, 98), (94, 106, 134), (122, 136, 168), snow=True))
    fence = make_noise_tile((178, 208, 198), (196, 222, 214), (152, 186, 174), 30, 0.2)
    fd = ImageDraw.Draw(fence)
    fd.rectangle([1, 4, 3, 14], fill=(124, 82, 44, 255))
    fd.rectangle([12, 4, 14, 14], fill=(124, 82, 44, 255))
    fd.rectangle([0, 6, 15, 8], fill=(154, 106, 58, 255))
    fd.rectangle([0, 10, 15, 12], fill=(138, 92, 50, 255))
    put(30, fence)
    put(31, make_brazier_tile((152, 128, 100), (245, 158, 11), (254, 240, 138), 0))
    put(32, make_brazier_tile((152, 128, 100), (245, 158, 11), (254, 240, 138), 1))

    # Row 2 (tid 33..48): Ch.1 Elwin Village & Snowfield
    put(33, make_noise_tile((206, 224, 234), (228, 240, 248), (182, 204, 218), 33, 0.28))
    put(34, make_noise_tile((194, 214, 226), (218, 234, 244), (170, 192, 208), 34, 0.26))
    put(35, make_noise_tile((180, 202, 214), (206, 224, 236), (158, 182, 196), 35, 0.26))
    put(36, make_brick_tile((168, 174, 184), (112, 118, 128), (196, 202, 212), 36))
    put(37, make_brick_tile((154, 160, 172), (104, 110, 120), (182, 188, 198), 37))
    put(38, make_house_wall((226, 220, 204), (88, 72, 62), (146, 206, 242), has_door=False))
    put(39, make_house_wall((226, 220, 204), (88, 72, 62), (146, 206, 242), has_door=True))
    put(40, make_roof_tile((42, 72, 118), (62, 102, 156), (92, 134, 188), snow=True))
    put(41, make_roof_tile((58, 86, 128), (82, 116, 166), (112, 148, 196), snow=True))
    # Elwin Shrine altar (42..44)
    for k in range(3):
        sh = make_brick_tile((168, 174, 184), (112, 118, 128), (196, 202, 212), 42 + k)
        sd2 = ImageDraw.Draw(sh)
        sd2.rectangle([2, 4, 13, 13], fill=(122, 132, 148, 255), outline=OUTLINE)
        sd2.rectangle([4, 2, 11, 8], fill=(192, 206, 228, 255), outline=OUTLINE)
        if k == 1:
            sd2.ellipse([5, 3, 10, 7], fill=(96, 196, 250, 255))
        put(42 + k, sh)
    fp_b, fp_t = make_tree_pair((46, 86, 98), (66, 116, 128), (98, 152, 164), (86, 62, 46), snow_cap=True)
    put(45, fp_b)
    put(46, fp_t)
    put(47, make_brazier_tile((168, 174, 184), (56, 189, 248), (186, 230, 253), 0))
    fl = make_noise_tile((206, 224, 234), (228, 240, 248), (182, 204, 218), 48, 0.2)
    ImageDraw.Draw(fl).rectangle([7, 2, 8, 14], fill=(90, 90, 96, 255))
    ImageDraw.Draw(fl).polygon([(8, 2), (14, 4), (8, 7)], fill=(59, 130, 246, 255))
    put(48, fl)

    # Row 3 (tid 49..64): Ch.2 Crimson Mist Cliff
    put(49, make_noise_tile((168, 102, 74), (186, 118, 86), (146, 84, 60), 49, 0.28))
    put(50, make_noise_tile((156, 92, 68), (176, 108, 80), (136, 76, 54), 50, 0.28))
    put(51, make_noise_tile((182, 116, 84), (198, 134, 98), (160, 98, 70), 51, 0.25))
    put(52, make_noise_tile((196, 146, 104), (212, 162, 118), (176, 128, 88), 52, 0.26))
    put(53, make_noise_tile((188, 136, 96), (204, 154, 112), (168, 118, 82), 53, 0.24))
    put(54, make_brick_tile((116, 54, 44), (68, 28, 24), (148, 76, 62), 54))
    put(55, make_brick_tile((98, 44, 36), (58, 22, 18), (132, 64, 52), 55))
    put(56, make_brick_tile((132, 64, 52), (76, 34, 28), (166, 88, 72), 56))
    cb = make_noise_tile((168, 102, 74), (186, 118, 86), (146, 84, 60), 57, 0.2)
    cbd = ImageDraw.Draw(cb)
    cbd.ellipse([2, 5, 13, 14], fill=(142, 46, 46, 255), outline=OUTLINE)
    cbd.ellipse([4, 3, 11, 10], fill=(184, 68, 62, 255))
    put(57, cb)
    put(58, make_house_wall((168, 128, 104), (82, 46, 36), (242, 132, 84), has_door=False))
    put(59, make_house_wall((168, 128, 104), (82, 46, 36), (242, 132, 84), has_door=True))
    put(60, make_roof_tile((104, 32, 28), (148, 48, 42), (184, 72, 62), snow=False))
    put(61, make_roof_tile((88, 42, 38), (126, 62, 56), (156, 86, 78), snow=False))
    for f in range(3):
        put(62 + f, make_brazier_tile((156, 92, 68), (220, 38, 38), (253, 186, 116), f))

    # Row 4 (tid 65..80): Ch.3 Arcane Cavern (Deep Indigo Floor, Glowing Mana Crystals, Rune Circle)
    put(65, make_noise_tile((46, 52, 86), (56, 64, 102), (36, 42, 72), 65, 0.26))
    put(66, make_noise_tile((52, 58, 96), (64, 72, 114), (42, 48, 80), 66, 0.24))
    put(67, make_noise_tile((62, 68, 108), (76, 84, 128), (48, 54, 90), 67, 0.24))
    for k in range(2):
        rc = make_brick_tile((58, 64, 102), (34, 38, 66), (78, 86, 128), 68 + k)
        rcd = ImageDraw.Draw(rc)
        rcd.ellipse([2, 2, 13, 13], outline=(56, 224, 214, 220))
        if k == 1:
            rcd.ellipse([5, 5, 10, 10], fill=(168, 85, 247, 160))
        put(68 + k, rc)
    put(70, make_brick_tile((32, 34, 58), (18, 20, 36), (52, 56, 88), 70))
    put(71, make_brick_tile((26, 28, 48), (14, 16, 28), (44, 48, 76), 71))
    put(72, make_brick_tile((42, 44, 72), (24, 26, 44), (66, 70, 106), 72))
    for f in range(3):
        put(73 + f, make_crystal_tile((46, 52, 86), (34, 211, 238), (168, 85, 247), f))
    # Cavern pillar bot/top (76..77)
    p_bot = make_brick_tile((54, 58, 88), (28, 30, 50), (78, 84, 122), 76)
    p_top = make_brick_tile((68, 74, 108), (34, 38, 60), (96, 104, 146), 77)
    put(76, p_bot)
    put(77, p_top)
    for f in range(3):
        put(78 + f, make_brazier_tile((46, 52, 86), (56, 189, 248), (192, 132, 252), f))

    # Row 5 (tid 81..96): Ch.4 Mist Lake & Wind Isle
    put(81, make_noise_tile((84, 148, 104), (98, 164, 118), (70, 130, 88), 81, 0.28))
    put(82, make_noise_tile((96, 158, 112), (114, 176, 128), (80, 140, 96), 82, 0.25))
    put(83, make_noise_tile((110, 168, 124), (128, 186, 140), (92, 150, 106), 83, 0.24))
    put(84, make_noise_tile((216, 198, 148), (228, 212, 164), (196, 178, 130), 84, 0.25))
    put(85, make_noise_tile((204, 186, 138), (218, 200, 154), (186, 168, 122), 85, 0.25))
    for f in range(3):
        put(86 + f, make_water_tile((32, 92, 146), (52, 128, 184), (186, 230, 253), f, 86 + f))
    for k in range(3):
        pier = make_brick_tile((138, 96, 58), (88, 56, 30), (168, 122, 76), 89 + k)
        if k == 2:
            ImageDraw.Draw(pier).rectangle([0, 0, 15, 2], fill=(98, 64, 36, 255))
        put(89 + k, pier)
    for k in range(3):
        lt = make_brick_tile((186, 194, 204), (118, 126, 138), (218, 224, 232), 92 + k)
        if k == 1:
            ImageDraw.Draw(lt).rectangle([5, 4, 10, 11], fill=(125, 211, 252, 255), outline=OUTLINE)
        put(92 + k, lt)
    # Reeds / Wind flowers (95..96)
    rd = make_noise_tile((84, 148, 104), (98, 164, 118), (70, 130, 88), 95, 0.2)
    ImageDraw.Draw(rd).line([4, 13, 4, 4], fill=(44, 96, 54, 255))
    ImageDraw.Draw(rd).line([10, 14, 11, 5], fill=(44, 96, 54, 255))
    ImageDraw.Draw(rd).rectangle([3, 3, 5, 6], fill=(138, 92, 54, 255))
    ImageDraw.Draw(rd).rectangle([10, 4, 12, 7], fill=(138, 92, 54, 255))
    put(95, rd)
    wf = make_noise_tile((96, 158, 112), (114, 176, 128), (80, 140, 96), 96, 0.2)
    for fx, fy in ((4, 5), (11, 10), (7, 12)):
        ImageDraw.Draw(wf).point((fx, fy), fill=(224, 242, 254, 255))
        ImageDraw.Draw(wf).point((fx + 1, fy), fill=(125, 211, 252, 255))
    put(96, wf)

    # Row 6 (tid 97..112): Ch.5 Deserted Isle Fort
    put(97, make_noise_tile((122, 132, 136), (138, 148, 152), (104, 114, 118), 97, 0.26))
    put(98, make_noise_tile((136, 144, 148), (152, 160, 164), (118, 126, 130), 98, 0.24))
    put(99, make_noise_tile((186, 170, 132), (198, 182, 146), (168, 152, 116), 99, 0.24))
    put(100, make_brick_tile((132, 138, 146), (82, 86, 94), (158, 164, 172), 100))
    put(101, make_brick_tile((116, 122, 132), (72, 76, 84), (144, 150, 160), 101))
    put(102, make_brick_tile((86, 92, 104), (48, 52, 62), (116, 124, 138), 102))
    put(103, make_brick_tile((72, 78, 90), (40, 44, 52), (102, 110, 124), 103))
    put(104, make_brick_tile((98, 104, 116), (56, 60, 70), (130, 138, 152), 104))
    put(105, make_brick_tile((124, 88, 56), (76, 52, 30), (150, 112, 74), 105))
    put(106, make_brick_tile((112, 78, 48), (68, 46, 26), (138, 98, 64), 106))
    # Crate/Barricade (107..109)
    cr = make_brick_tile((132, 138, 146), (82, 86, 94), (158, 164, 172), 107)
    crd = ImageDraw.Draw(cr)
    crd.rectangle([2, 2, 13, 13], fill=(148, 102, 56, 255), outline=OUTLINE)
    crd.line([3, 3, 12, 12], fill=(96, 62, 30, 255))
    crd.line([12, 3, 3, 12], fill=(96, 62, 30, 255))
    put(107, cr)
    put(108, make_brazier_tile((132, 138, 146), (249, 115, 22), (254, 240, 138), 0))
    put(109, make_brazier_tile((132, 138, 146), (249, 115, 22), (254, 240, 138), 1))
    for f in range(3):
        put(110 + f, make_water_tile((24, 68, 118), (42, 102, 158), (147, 197, 253), f, 110 + f))

    # Row 7 (tid 113..128): Ch.6 Lucian's Red Glass Court (Shadow Palace)
    put(113, make_brick_tile((54, 46, 58), (28, 24, 34), (78, 68, 86), 113))
    put(114, make_brick_tile((66, 56, 72), (34, 28, 42), (92, 80, 102), 114))
    put(115, make_brick_tile((46, 38, 52), (24, 20, 28), (68, 58, 76), 115))
    # Royal Crimson Carpet (116..118)
    for k in range(3):
        cp = make_noise_tile((138, 24, 38), (156, 32, 48), (118, 18, 30), 116 + k, 0.22)
        cpd = ImageDraw.Draw(cp)
        cpd.line([0, 0, 15, 0], fill=(224, 176, 62, 255))
        cpd.line([0, 15, 15, 15], fill=(224, 176, 62, 255))
        if k == 1:
            cpd.polygon([(7, 4), (11, 8), (7, 12), (3, 8)], outline=(245, 208, 66, 255))
        put(116 + k, cp)
    # Red Stained Glass Windows (119..121)
    for k in range(3):
        put(119 + k, make_stained_glass_tile((58, 48, 66), (186, 28, 48), (245, 158, 11), k))
    put(122, make_brick_tile((72, 42, 52), (38, 20, 28), (104, 62, 76), 122))
    put(123, make_brick_tile((58, 34, 44), (30, 16, 22), (88, 52, 66), 123))
    # Gold/Red Palace Pillar bot/top (124..125)
    pp_b = make_brick_tile((142, 42, 52), (68, 20, 26), (214, 168, 62), 124)
    pp_t = make_brick_tile((168, 54, 66), (82, 26, 34), (242, 198, 86), 125)
    put(124, pp_b)
    put(125, pp_t)
    # Lucian's Crimson Throne Dais (126..128)
    for k in range(3):
        th = make_brick_tile((86, 24, 34), (44, 12, 18), (224, 176, 62), 126 + k)
        thd = ImageDraw.Draw(th)
        thd.rectangle([3, 2, 12, 13], fill=(168, 28, 46, 255), outline=(245, 208, 66, 255))
        if k == 1:
            thd.polygon([(5, 4), (8, 1), (11, 4), (10, 9), (6, 9)], fill=(245, 208, 66, 255))
        put(126 + k, th)

    # Row 8 (tid 129..144): Ch.7 Black Marsh
    put(129, make_noise_tile((68, 86, 66), (82, 102, 78), (54, 70, 52), 129, 0.28))
    put(130, make_noise_tile((58, 76, 58), (72, 92, 70), (46, 62, 46), 130, 0.28))
    put(131, make_noise_tile((78, 94, 72), (92, 110, 86), (62, 78, 58), 131, 0.26))
    for f in range(3):
        put(132 + f, make_water_tile((48, 82, 54), (74, 122, 78), (163, 230, 53), f, 132 + f))
    for k in range(3):
        bw = make_brick_tile((98, 76, 54), (56, 42, 28), (124, 98, 72), 135 + k)
        put(135 + k, bw)
    dt_b, dt_t = make_tree_pair((48, 56, 52), (66, 78, 68), (94, 108, 92), (58, 46, 38), snow_cap=False)
    put(138, dt_b)
    put(139, dt_t)
    for k in range(2):
        ms = make_noise_tile((68, 86, 66), (82, 102, 78), (54, 70, 52), 140 + k, 0.2)
        msd = ImageDraw.Draw(ms)
        msd.rectangle([6, 8, 9, 13], fill=(212, 204, 186, 255))
        msd.ellipse([3, 3, 12, 9], fill=(163, 230, 53, 255) if k == 0 else (192, 132, 252, 255), outline=OUTLINE)
        put(140 + k, ms)
    for k in range(3):
        put(142 + k, make_brick_tile((76, 84, 78), (44, 48, 46), (104, 114, 106), 142 + k))

    # Row 9 (tid 145..160): Ch.8 Final Citadel (Star-Breathing Obsidian & Abyss Rift)
    put(145, make_brick_tile((36, 38, 56), (20, 22, 34), (58, 62, 88), 145))
    put(146, make_brick_tile((44, 46, 68), (24, 26, 42), (68, 72, 102), 146))
    put(147, make_brick_tile((54, 52, 76), (30, 28, 46), (82, 78, 112), 147))
    for k in range(2):
        st = make_brick_tile((44, 46, 68), (24, 26, 42), (76, 82, 118), 148 + k)
        std = ImageDraw.Draw(st)
        std.line([8, 2, 8, 13], fill=(250, 204, 21, 220))
        std.line([2, 8, 13, 8], fill=(250, 204, 21, 220))
        std.point((8, 8), fill=(255, 255, 255, 255))
        put(148 + k, st)
    for f in range(3):
        put(150 + f, make_water_tile((36, 16, 52), (88, 28, 135), (244, 114, 182), f, 150 + f))
    put(153, make_brick_tile((28, 28, 42), (14, 14, 22), (48, 48, 72), 153))
    put(154, make_brick_tile((38, 36, 54), (20, 18, 30), (62, 58, 86), 154))
    put(155, make_brick_tile((52, 42, 68), (28, 22, 38), (82, 66, 106), 155))
    for f in range(3):
        put(156 + f, make_brazier_tile((44, 46, 68), (250, 204, 21), (254, 249, 195), f))
    for k in range(2):
        fa = make_brick_tile((44, 46, 68), (24, 26, 42), (245, 208, 66), 159 + k)
        fad = ImageDraw.Draw(fa)
        fad.ellipse([3, 3, 12, 12], fill=(250, 204, 21, 200) if k == 0 else (168, 85, 247, 220), outline=OUTLINE)
        fad.ellipse([6, 6, 9, 9], fill=(255, 255, 255, 255))
        put(159 + k, fa)

    sheet.save(OPENWORLD_DIR / "tilesheet.png")
    return sheet


# =============================================================================
# 2. 16/32-BIT DIRECTIONAL CHARACTER, COMPANION, NPC & MONSTER SPRITE GENERATOR
# =============================================================================

ANIM_ROWS = [
    ("walk_down", 4),
    ("idle_down", 2),
    ("atk_down", 4),
    ("walk_up", 4),
    ("idle_up", 2),
    ("atk_up", 4),
    ("walk_right", 4),
    ("idle_right", 2),
    ("atk_right", 4),
]


def draw_humanoid_frame(
    size: int,
    direction: str,
    pose: str,
    frame: int,
    hair: tuple[int, int, int],
    skin: tuple[int, int, int],
    tunic: tuple[int, int, int],
    trim: tuple[int, int, int],
    cape: tuple[int, int, int] | None,
    boots: tuple[int, int, int],
    headgear: str = "none",
    held_weapon: str = "none",
) -> Image.Image:
    """Draw a crisp 32x32 (or 48x48) 16/32-bit character frame."""
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    s = size / 32.0
    d = ImageDraw.Draw(img)

    bob = 0
    leg_l = 0
    leg_r = 0
    if pose == "walk":
        bob = -1 if frame % 2 == 1 else 0
        leg_l = -2 if frame == 1 else (2 if frame == 3 else 0)
        leg_r = 2 if frame == 1 else (-2 if frame == 3 else 0)
    elif pose == "idle":
        bob = -1 if frame == 1 else 0
    elif pose == "atk":
        bob = -1 if frame in (1, 2) else 0

    cx = int(16 * s)
    top_y = int((4 + bob) * s)

    # Cape behind
    if cape is not None and direction in ("down", "right"):
        if direction == "down":
            d.polygon(
                [(cx - int(6 * s), top_y + int(10 * s)), (cx + int(6 * s), top_y + int(10 * s)),
                 (cx + int(7 * s), top_y + int(22 * s)), (cx - int(7 * s), top_y + int(22 * s))],
                fill=shade(cape, 0.85),
            )
        else:
            d.polygon(
                [(cx - int(3 * s), top_y + int(10 * s)), (cx - int(8 * s), top_y + int(21 * s)),
                 (cx - int(2 * s), top_y + int(21 * s))],
                fill=shade(cape, 0.85),
            )

    # Legs / Boots
    if direction != "right":
        d.rectangle([cx - int(4 * s), top_y + int(19 * s) + leg_l, cx - int(1 * s), top_y + int(24 * s) + leg_l], fill=rgba(boots))
        d.rectangle([cx + int(1 * s), top_y + int(19 * s) + leg_r, cx + int(4 * s), top_y + int(24 * s) + leg_r], fill=rgba(boots))
    else:
        d.rectangle([cx - int(2 * s) + leg_l, top_y + int(19 * s), cx + int(1 * s) + leg_l, top_y + int(24 * s)], fill=shade(boots, 0.85))
        d.rectangle([cx - int(1 * s) + leg_r, top_y + int(19 * s), cx + int(3 * s) + leg_r, top_y + int(24 * s)], fill=rgba(boots))

    # Torso / Armor
    tw = int(5 * s) if direction != "right" else int(4 * s)
    d.rectangle([cx - tw, top_y + int(11 * s), cx + tw, top_y + int(20 * s)], fill=rgba(tunic))
    # Chest trim / belt
    d.rectangle([cx - tw, top_y + int(17 * s), cx + tw, top_y + int(19 * s)], fill=rgba(trim))
    d.rectangle([cx - int(2 * s), top_y + int(12 * s), cx + int(2 * s), top_y + int(16 * s)], fill=shade(tunic, 1.2))

    # Back-facing cape covers back
    if cape is not None and direction == "up":
        d.polygon(
            [(cx - int(6 * s), top_y + int(10 * s)), (cx + int(6 * s), top_y + int(10 * s)),
             (cx + int(7 * s), top_y + int(22 * s)), (cx - int(7 * s), top_y + int(22 * s))],
            fill=rgba(cape),
        )

    # Head
    hw = int(5 * s) if direction != "right" else int(4 * s)
    d.ellipse([cx - hw, top_y + int(1 * s), cx + hw, top_y + int(11 * s)], fill=rgba(skin))

    # Hair & Face
    if direction == "down":
        d.rectangle([cx - hw, top_y + int(1 * s), cx + hw, top_y + int(5 * s)], fill=rgba(hair))
        d.point((cx - int(2 * s), top_y + int(7 * s)), fill=(30, 30, 40, 255))
        d.point((cx + int(2 * s), top_y + int(7 * s)), fill=(30, 30, 40, 255))
        d.point((cx - int(2 * s), top_y + int(6 * s)), fill=(255, 255, 255, 255))
        d.point((cx + int(2 * s), top_y + int(6 * s)), fill=(255, 255, 255, 255))
    elif direction == "up":
        d.ellipse([cx - hw, top_y + int(1 * s), cx + hw, top_y + int(10 * s)], fill=rgba(hair))
    else:
        d.rectangle([cx - hw, top_y + int(1 * s), cx + int(2 * s), top_y + int(6 * s)], fill=rgba(hair))
        d.rectangle([cx - hw, top_y + int(4 * s), cx - int(1 * s), top_y + int(10 * s)], fill=rgba(hair))
        d.point((cx + int(2 * s), top_y + int(7 * s)), fill=(30, 30, 40, 255))

    # Headgear / Grimli beard / Helm / Crown / Hood
    if headgear == "grimli_helm":
        d.arc([cx - hw - 1, top_y, cx + hw + 1, top_y + int(8 * s)], 180, 360, fill=(175, 184, 198, 255), width=2)
        d.polygon([(cx - hw - 2, top_y + int(3 * s)), (cx - hw - 5, top_y), (cx - hw, top_y + int(5 * s))], fill=(235, 224, 190, 255))
        d.polygon([(cx + hw + 2, top_y + int(3 * s)), (cx + hw + 5, top_y), (cx + hw, top_y + int(5 * s))], fill=(235, 224, 190, 255))
        if direction != "up":
            d.polygon([(cx - int(4 * s), top_y + int(9 * s)), (cx + int(4 * s), top_y + int(9 * s)), (cx, top_y + int(17 * s))], fill=rgba(hair))
    elif headgear == "hood":
        d.ellipse([cx - hw - 1, top_y, cx + hw + 1, top_y + int(7 * s)], fill=shade(tunic, 0.8))
    elif headgear == "crown":
        d.rectangle([cx - int(4 * s), top_y - int(1 * s), cx + int(4 * s), top_y + int(2 * s)], fill=(245, 208, 66, 255))
        d.point((cx, top_y - int(1 * s)), fill=(220, 38, 38, 255))
    elif headgear == "mage_hat":
        d.polygon([(cx, top_y - int(4 * s)), (cx - int(7 * s), top_y + int(3 * s)), (cx + int(7 * s), top_y + int(3 * s))], fill=rgba(trim))
    elif headgear == "helm":
        d.rectangle([cx - hw, top_y, cx + hw, top_y + int(5 * s)], fill=rgba(trim))

    # Arms & Held Weapon (for companions / NPCs / bosses)
    atk_reach = int(4 * s) if (pose == "atk" and frame in (1, 2)) else 0
    if held_weapon != "none":
        wx = cx + (int(6 * s) if direction != "right" else int(4 * s) + atk_reach)
        wy = top_y + int(13 * s) + (int(3 * s) if direction == "down" and atk_reach else -atk_reach)
        if held_weapon == "wind_staff":
            d.line([wx, wy + int(6 * s), wx + int(2 * s), wy - int(7 * s)], fill=(120, 82, 46, 255), width=2)
            d.ellipse([wx, wy - int(10 * s), wx + int(4 * s), wy - int(6 * s)], fill=(52, 211, 153, 255))
        elif held_weapon == "flame_sword":
            d.line([wx, wy + int(2 * s), wx + int(5 * s), wy - int(7 * s)], fill=(249, 115, 22, 255), width=2)
            d.point((wx + int(5 * s), wy - int(7 * s)), fill=(254, 240, 138, 255))
        elif held_weapon == "rune_axe":
            d.line([wx, wy + int(4 * s), wx + int(3 * s), wy - int(7 * s)], fill=(112, 74, 42, 255), width=2)
            d.polygon([(wx + int(1 * s), wy - int(7 * s)), (wx + int(7 * s), wy - int(9 * s)), (wx + int(6 * s), wy - int(3 * s))], fill=(212, 220, 234, 255))
        elif held_weapon == "dark_blade":
            d.line([wx, wy + int(2 * s), wx + int(6 * s), wy - int(9 * s)], fill=(185, 28, 28, 255), width=2)
            d.line([wx + 1, wy + int(1 * s), wx + int(5 * s), wy - int(8 * s)], fill=(252, 165, 165, 255), width=1)

    return add_pixel_outline(img)


def draw_weapon_overlay_frame(size: int, direction: str, pose: str, frame: int, blade_col: tuple[int, int, int], hilt_col: tuple[int, int, int], shape: str) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx, cy = 16, 17
    atk = pose == "atk" and frame in (1, 2)

    if direction == "down":
        x0, y0 = (cx + 6, cy + (4 if atk else 0))
        x1, y1 = (x0 + (2 if atk else 4), y0 + (9 if atk else 6))
    elif direction == "up":
        x0, y0 = (cx + 6, cy - (6 if atk else 2))
        x1, y1 = (x0 + 2, y0 - (9 if atk else 6))
    else:
        x0, y0 = (cx + (6 if atk else 3), cy + 1)
        x1, y1 = (x0 + (10 if atk else 6), y0 - (2 if atk else 6))

    d.line([x0, y0, x1, y1], fill=rgba(blade_col), width=2)
    d.point((x1, y1), fill=shade(blade_col, 1.3))
    if shape == "axe":
        d.ellipse([x1 - 2, y1 - 2, x1 + 2, y1 + 2], fill=rgba(blade_col))
    elif shape == "morningstar":
        d.ellipse([x1 - 2, y1 - 2, x1 + 2, y1 + 2], fill=rgba(hilt_col))
    d.rectangle([x0 - 1, y0 - 1, x0 + 1, y0 + 1], fill=rgba(hilt_col))
    return add_pixel_outline(img)


def draw_monster_frame(
    size: int,
    mob_kind: str,
    direction: str,
    pose: str,
    frame: int,
) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    s = size / 32.0
    d = ImageDraw.Draw(img)
    bob = -1 if (pose == "walk" and frame % 2 == 1) or (pose == "idle" and frame == 1) else 0
    lunge = 3 if (pose == "atk" and frame in (1, 2)) else 0
    cx = int(16 * s) + (lunge if direction == "right" else 0)
    cy = int((16 + bob) * s) + (lunge if direction == "down" else (-lunge if direction == "up" else 0))

    if mob_kind == "scarecrow":
        d.line([cx, cy - 8, cx, cy + 11], fill=(128, 86, 46, 255), width=2)
        d.line([cx - 8, cy - 2, cx + 8, cy - 2], fill=(128, 86, 46, 255), width=2)
        d.polygon([(cx - 5, cy - 3), (cx + 5, cy - 3), (cx + 6, cy + 6), (cx - 6, cy + 6)], fill=(196, 152, 74, 255))
        d.ellipse([cx - 4, cy - 11, cx + 4, cy - 4], fill=(218, 174, 92, 255))
        d.polygon([(cx - 6, cy - 9), (cx + 6, cy - 9), (cx, cy - 15)], fill=(116, 72, 42, 255))
        if direction != "up":
            d.point((cx - 2, cy - 8), fill=(220, 38, 38, 255))
            d.point((cx + 2, cy - 8), fill=(220, 38, 38, 255))
    elif mob_kind in ("frostwolf", "rat"):
        body_c = (164, 206, 232) if mob_kind == "frostwolf" else (136, 118, 112)
        d.ellipse([cx - 8, cy - 3, cx + 8, cy + 7], fill=rgba(body_c))
        d.ellipse([cx - 5, cy - 8, cx + 5, cy], fill=shade(body_c, 1.1))
        d.polygon([(cx - 5, cy - 7), (cx - 6, cy - 12), (cx - 2, cy - 8)], fill=rgba(body_c))
        d.polygon([(cx + 5, cy - 7), (cx + 6, cy - 12), (cx + 2, cy - 8)], fill=rgba(body_c))
        if direction != "up":
            d.point((cx - 2, cy - 5), fill=(56, 189, 248, 255) if mob_kind == "frostwolf" else (239, 68, 68, 255))
            d.point((cx + 2, cy - 5), fill=(56, 189, 248, 255) if mob_kind == "frostwolf" else (239, 68, 68, 255))
    elif mob_kind in ("crab", "bat", "eye", "snake"):
        col_map = {
            "crab": (214, 78, 62),
            "bat": (108, 72, 138),
            "eye": (168, 85, 247),
            "snake": (74, 148, 82),
        }
        c = col_map[mob_kind]
        if mob_kind == "bat":
            flap = -3 if frame % 2 == 0 else 2
            d.polygon([(cx, cy), (cx - 11, cy - 4 + flap), (cx - 6, cy + 4)], fill=shade(c, 0.85))
            d.polygon([(cx, cy), (cx + 11, cy - 4 + flap), (cx + 6, cy + 4)], fill=shade(c, 0.85))
            d.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], fill=rgba(c))
        elif mob_kind == "eye":
            d.ellipse([cx - 7, cy - 7, cx + 7, cy + 7], fill=rgba(c))
            d.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], fill=(248, 250, 252, 255))
            d.ellipse([cx - 2, cy - 2, cx + 2, cy + 2], fill=(220, 38, 38, 255))
        elif mob_kind == "snake":
            d.arc([cx - 8, cy - 2, cx + 8, cy + 9], 0, 270, fill=rgba(c), width=4)
            d.ellipse([cx - 3, cy - 7, cx + 4, cy], fill=shade(c, 1.2))
            if direction != "up":
                d.point((cx + 1, cy - 4), fill=(250, 204, 21, 255))
        else:
            d.ellipse([cx - 7, cy - 3, cx + 7, cy + 6], fill=rgba(c))
            d.ellipse([cx - 10, cy - 7, cx - 5, cy - 1], fill=shade(c, 1.15))
            d.ellipse([cx + 5, cy - 7, cx + 10, cy - 1], fill=shade(c, 1.15))
            d.point((cx - 2, cy - 2), fill=(255, 255, 255, 255))
            d.point((cx + 2, cy - 2), fill=(255, 255, 255, 255))
    elif mob_kind in ("managolem", "ogre", "swampcolossus", "boss"):
        # Large 48x48 colossus / golem / dragon-guardian
        base_col = {
            "managolem": (62, 138, 178),
            "ogre": (122, 146, 86),
            "swampcolossus": (74, 118, 72),
            "boss": (146, 36, 48),
        }[mob_kind]
        core_col = {
            "managolem": (56, 224, 214),
            "ogre": (245, 158, 11),
            "swampcolossus": (163, 230, 53),
            "boss": (250, 204, 21),
        }[mob_kind]
        r = int(12 * s)
        d.rectangle([cx - r, cy - int(6 * s), cx + r, cy + int(12 * s)], fill=rgba(base_col))
        d.ellipse([cx - int(8 * s), cy - int(15 * s), cx + int(8 * s), cy - int(3 * s)], fill=shade(base_col, 1.15))
        d.ellipse([cx - int(4 * s), cy - int(1 * s), cx + int(4 * s), cy + int(7 * s)], fill=rgba(core_col))
        d.rectangle([cx - r - int(3 * s), cy - int(4 * s), cx - r + int(2 * s), cy + int(11 * s)], fill=shade(base_col, 0.85))
        d.rectangle([cx + r - int(2 * s), cy - int(4 * s), cx + r + int(3 * s), cy + int(11 * s)], fill=shade(base_col, 0.85))
        if direction != "up":
            d.rectangle([cx - int(4 * s), cy - int(10 * s), cx - int(2 * s), cy - int(8 * s)], fill=rgba(core_col))
            d.rectangle([cx + int(2 * s), cy - int(10 * s), cx + int(4 * s), cy - int(8 * s)], fill=rgba(core_col))
    elif mob_kind == "abyssal_lucian":
        return draw_humanoid_frame(
            size,
            direction,
            pose,
            frame,
            hair=(226, 232, 240),
            skin=(224, 212, 226),
            tunic=(98, 22, 38),
            trim=(245, 208, 66),
            cape=(153, 27, 45),
            boots=(38, 24, 34),
            headgear="crown",
            held_weapon="dark_blade",
        )
    else:
        # Humanoid warriors / raiders / undead / assassins / guards
        presets = {
            "goblin": ((76, 128, 64), (104, 156, 86), (118, 78, 46), (176, 134, 72), None, "none", "none"),
            "crimsonraider": ((124, 38, 38), (222, 186, 160), (168, 38, 44), (228, 176, 72), (120, 20, 28), "helm", "flame_sword"),
            "skeleton": ((214, 210, 198), (226, 222, 210), (74, 76, 86), (146, 152, 164), None, "none", "none"),
            "skeleton2": ((200, 216, 232), (220, 230, 240), (62, 86, 118), (186, 204, 224), None, "helm", "none"),
            "wizard": ((196, 178, 226), (222, 198, 180), (76, 46, 118), (168, 85, 247), (58, 34, 92), "mage_hat", "wind_staff"),
            "spectre": ((164, 216, 232), (186, 226, 242), (46, 86, 118), (125, 211, 252), (38, 68, 96), "hood", "none"),
            "mistassassin": ((148, 163, 184), (210, 196, 190), (48, 54, 74), (56, 189, 248), (34, 40, 58), "hood", "dark_blade"),
            "corsair": ((58, 42, 34), (218, 178, 148), (44, 76, 112), (218, 172, 68), (138, 38, 44), "none", "dark_blade"),
            "palaceguard": ((64, 68, 82), (214, 192, 180), (126, 28, 44), (234, 188, 74), (92, 18, 30), "helm", "dark_blade"),
            "deathknight": ((42, 44, 54), (168, 176, 188), (36, 38, 48), (185, 28, 28), (64, 18, 26), "helm", "dark_blade"),
        }
        p = presets.get(mob_kind, presets["goblin"])
        return draw_humanoid_frame(
            size,
            direction,
            pose,
            frame,
            hair=p[0],
            skin=p[1],
            tunic=p[2],
            trim=p[3],
            cape=p[4],
            boots=(48, 40, 38),
            headgear=p[5],
            held_weapon=p[6],
        )

    return add_pixel_outline(img)


def build_spritesheet(size: int, draw_fn) -> tuple[Image.Image, dict]:
    cols = 4
    rows = len(ANIM_ROWS)
    sheet = Image.new("RGBA", (size * cols, size * rows), (0, 0, 0, 0))
    anims = {}
    for row_idx, (anim_name, length) in enumerate(ANIM_ROWS):
        direction = anim_name.split("_")[1]
        pose = anim_name.split("_")[0]
        anims[anim_name] = {"length": length, "row": row_idx}
        for f in range(length):
            tile = draw_fn(size, direction, pose, f)
            sheet.paste(tile, (f * size, row_idx * size))
    offset_x = -(size - 16) // 2
    offset_y = -(size - 16)
    return sheet, {"width": size, "height": size, "animations": anims, "offset_x": offset_x, "offset_y": offset_y}


def generate_all_sprites() -> dict:
    bundle: dict[str, dict] = {}

    # 1. Kadan Armor Tiers (7)
    kadan_armors = {
        "clotharmor": ((196, 186, 162), (112, 82, 54), (72, 108, 148), "none"),
        "leatherarmor": ((142, 92, 52), (212, 168, 92), (82, 54, 34), "none"),
        "mailarmor": ((156, 164, 178), (92, 134, 192), (58, 78, 118), "none"),
        "platearmor": ((204, 212, 224), (234, 188, 72), (48, 86, 146), "helm"),
        "redarmor": ((176, 38, 48), (242, 198, 86), (118, 22, 30), "helm"),
        "goldenarmor": ((242, 198, 66), (255, 246, 180), (168, 38, 48), "crown"),
        "firefox": ((234, 88, 12), (253, 224, 71), (185, 28, 28), "crown"),
    }
    for key, (tunic, trim, cape, hg) in kadan_armors.items():
        sheet, meta = build_spritesheet(
            32,
            lambda sz, d, p, f, tu=tunic, tr=trim, ca=cape, h=hg: draw_humanoid_frame(
                sz, d, p, f, hair=(34, 38, 52), skin=(242, 208, 184), tunic=tu, trim=tr, cape=ca, boots=(64, 44, 32), headgear=h
            ),
        )
        sheet.save(SPRITES_DIR / f"{key}.png")
        bundle[key] = {"id": key, **meta}

    # 2. Weapon Overlays (7)
    weapons = {
        "sword1": ((196, 206, 218), (138, 96, 54), "sword"),
        "sword2": ((226, 234, 244), (218, 172, 62), "sword"),
        "axe": ((188, 198, 212), (118, 74, 42), "axe"),
        "morningstar": ((168, 178, 194), (234, 179, 8), "morningstar"),
        "bluesword": ((56, 189, 248), (226, 232, 240), "sword"),
        "redsword": ((239, 68, 68), (245, 208, 66), "sword"),
        "goldensword": ((250, 204, 21), (255, 255, 255), "sword"),
    }
    for key, (bc, hc, shp) in weapons.items():
        sheet, meta = build_spritesheet(
            32,
            lambda sz, d, p, f, b=bc, h=hc, sp=shp: draw_weapon_overlay_frame(sz, d, p, f, b, h, sp),
        )
        sheet.save(SPRITES_DIR / f"{key}.png")
        bundle[key] = {"id": key, **meta}

    # 3. Companions (Celia, Ignis, Grimli)
    companions = {
        "companion_celia": ((224, 232, 244), (246, 214, 194), (52, 168, 128), (226, 240, 232), (34, 124, 96), "none", "wind_staff"),
        "companion_ignis": ((239, 68, 68), (244, 208, 182), (168, 38, 38), (245, 158, 11), (220, 68, 32), "none", "flame_sword"),
        "companion_grimli": ((208, 146, 68), (234, 192, 164), (118, 94, 72), (218, 176, 68), (82, 56, 38), "grimli_helm", "rune_axe"),
    }
    for key, (hr, sk, tu, tr, ca, hg, wp) in companions.items():
        sheet, meta = build_spritesheet(
            32,
            lambda sz, d, p, f, hr_=hr, sk_=sk, tu_=tu, tr_=tr, ca_=ca, hg_=hg, wp_=wp: draw_humanoid_frame(
                sz, d, p, f, hair=hr_, skin=sk_, tunic=tu_, trim=tr_, cape=ca_, boots=(58, 42, 30), headgear=hg_, held_weapon=wp_
            ),
        )
        sheet.save(SPRITES_DIR / f"{key}.png")
        bundle[key] = {"id": key, **meta}

    # 4. NPCs (all NpcKind keys)
    npc_presets = {
        "guard": ((62, 68, 84), (236, 200, 176), (72, 102, 156), (206, 214, 226), None, "helm", "none"),
        "king": ((234, 228, 218), (236, 202, 180), (146, 38, 52), (245, 208, 66), (118, 24, 36), "crown", "none"),
        "villagegirl": ((156, 98, 62), (244, 212, 190), (216, 108, 126), (248, 240, 226), None, "none", "none"),
        "villager": ((96, 68, 48), (236, 198, 174), (124, 104, 78), (176, 152, 116), None, "none", "none"),
        "coder": ((34, 38, 52), (242, 208, 184), (62, 104, 156), (234, 188, 72), (44, 74, 118), "none", "none"),
        "scientist": ((224, 228, 236), (238, 206, 184), (72, 128, 138), (186, 230, 253), (48, 92, 104), "none", "wind_staff"),
        "priest": ((226, 230, 238), (240, 208, 186), (214, 220, 232), (245, 208, 66), (92, 146, 206), "none", "wind_staff"),
        "rick": ((186, 118, 62), (238, 202, 178), (92, 124, 78), (218, 172, 68), None, "none", "none"),
        "nyan": ((244, 114, 182), (248, 224, 232), (96, 165, 250), (250, 204, 21), (244, 114, 182), "mage_hat", "wind_staff"),
        "sorcerer": ((196, 168, 232), (228, 198, 186), (86, 48, 128), (192, 132, 252), (56, 28, 92), "mage_hat", "wind_staff"),
        "agent": ((42, 46, 58), (232, 198, 176), (52, 58, 72), (168, 176, 192), (32, 36, 46), "hood", "dark_blade"),
        "octocat": ((56, 189, 248), (238, 212, 192), (48, 92, 138), (125, 211, 252), None, "none", "none"),
        "beachnpc": ((234, 196, 86), (240, 204, 178), (56, 152, 178), (248, 240, 216), None, "none", "none"),
        "forestnpc": ((82, 128, 68), (236, 204, 180), (68, 116, 72), (168, 132, 76), (48, 86, 52), "hood", "none"),
        "desertnpc": ((186, 86, 52), (228, 186, 156), (176, 112, 68), (234, 186, 86), (138, 62, 42), "hood", "none"),
        "lavanpc": ((226, 88, 52), (232, 192, 172), (138, 38, 46), (245, 158, 11), (92, 22, 28), "none", "flame_sword"),
    }
    for key, (hr, sk, tu, tr, ca, hg, wp) in npc_presets.items():
        sheet, meta = build_spritesheet(
            32,
            lambda sz, d, p, f, hr_=hr, sk_=sk, tu_=tu, tr_=tr, ca_=ca, hg_=hg, wp_=wp: draw_humanoid_frame(
                sz, d, p, f, hair=hr_, skin=sk_, tunic=tu_, trim=tr_, cape=ca_, boots=(56, 42, 34), headgear=hg_, held_weapon=wp_
            ),
        )
        sheet.save(SPRITES_DIR / f"{key}.png")
        bundle[key] = {"id": key, **meta}

    # 5. Mobs & Bosses (all 22 MobKind keys)
    all_mobs = [
        ("rat", 32), ("crab", 32), ("bat", 32), ("goblin", 32),
        ("skeleton", 32), ("snake", 32), ("ogre", 48), ("skeleton2", 32),
        ("eye", 32), ("wizard", 32), ("spectre", 32), ("deathknight", 32),
        ("boss", 48), ("scarecrow", 32), ("frostwolf", 32), ("crimsonraider", 32),
        ("managolem", 48), ("mistassassin", 32), ("corsair", 32), ("palaceguard", 32),
        ("swampcolossus", 48), ("abyssal_lucian", 48),
    ]
    for mob_id, sz in all_mobs:
        sheet, meta = build_spritesheet(
            sz,
            lambda s, d, p, f, mk=mob_id: draw_monster_frame(s, mk, d, p, f),
        )
        sheet.save(SPRITES_DIR / f"{mob_id}.png")
        bundle[mob_id] = {"id": mob_id, **meta}

    with open(OPENWORLD_DIR / "sprites_bundle.json", "w", encoding="utf-8") as fp:
        json.dump(bundle, fp, indent=2)
    return bundle


# =============================================================================
# 3. VFX, ITEMS & UI TEXTURES
# =============================================================================

def generate_vfx_and_items() -> None:
    # 1. Companion & Kadan Skill VFX (32x32 x 6 frames = 192x32)
    # Celia Gust (emerald wind swirl)
    celia_img = Image.new("RGBA", (192, 32), (0, 0, 0, 0))
    for f in range(6):
        fr = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
        d = ImageDraw.Draw(fr)
        r = 5 + f * 2
        a0 = f * 45
        d.arc([16 - r, 16 - r, 16 + r, 16 + r], a0, a0 + 210, fill=(52, 211, 153, 240), width=3)
        d.arc([16 - r + 3, 16 - r + 3, 16 + r - 3, 16 + r - 3], a0 + 90, a0 + 290, fill=(209, 250, 229, 255), width=2)
        celia_img.paste(fr, (f * 32, 0))
    celia_img.save(VFX_DIR / "vfx_celia_gust.png")

    # Ignis Flame (fiery burst)
    ignis_img = Image.new("RGBA", (192, 32), (0, 0, 0, 0))
    for f in range(6):
        fr = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
        d = ImageDraw.Draw(fr)
        r = 4 + f * 2
        d.ellipse([16 - r, 16 - r, 16 + r, 16 + r], fill=(239, 68, 68, max(60, 240 - f * 28)))
        r2 = max(2, r - 3)
        d.ellipse([16 - r2, 16 - r2, 16 + r2, 16 + r2], fill=(249, 115, 22, 235))
        if f < 4:
            d.ellipse([13, 13, 19, 19], fill=(254, 240, 138, 255))
        ignis_img.paste(fr, (f * 32, 0))
    ignis_img.save(VFX_DIR / "vfx_ignis_flame.png")

    # Grimli Rune Axe Slam (gold shockwave + axe arc)
    grimli_img = Image.new("RGBA", (192, 32), (0, 0, 0, 0))
    for f in range(6):
        fr = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
        d = ImageDraw.Draw(fr)
        r = 4 + f * 2
        d.ellipse([16 - r, 18 - r // 2, 16 + r, 18 + r // 2], outline=(250, 204, 21, 245), width=2)
        if f < 4:
            d.line([16, 4 + f * 2, 16, 20], fill=(255, 255, 255, 240), width=3)
            d.polygon([(12, 12 + f), (20, 12 + f), (16, 20 + f)], fill=(217, 119, 6, 255))
        grimli_img.paste(fr, (f * 32, 0))
    grimli_img.save(VFX_DIR / "vfx_grimli_axe.png")

    # Kadan Star-Breathing Slash (4 frames, 128x32)
    kadan_img = Image.new("RGBA", (128, 32), (0, 0, 0, 0))
    for f in range(4):
        fr = Image.new("RGBA", (32, 32), (0, 0, 0, 0))
        d = ImageDraw.Draw(fr)
        d.arc([4, 4, 28, 28], -40 + f * 25, 110 + f * 25, fill=(125, 211, 252, 245), width=3)
        d.arc([7, 7, 25, 25], -20 + f * 25, 95 + f * 25, fill=(255, 255, 255, 255), width=2)
        kadan_img.paste(fr, (f * 32, 0))
    kadan_img.save(VFX_DIR / "vfx_kadan_slash.png")

    # Sparks (6 frames 16x16 = 96x16)
    sparks = Image.new("RGBA", (96, 16), (0, 0, 0, 0))
    for f in range(6):
        fr = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
        d = ImageDraw.Draw(fr)
        for i in range(4):
            ang = (f * 30 + i * 90) * math.pi / 180.0
            sx = int(8 + math.cos(ang) * (3 + (f % 3)))
            sy = int(8 + math.sin(ang) * (3 + (f % 3)))
            d.point((sx, sy), fill=(254, 240, 138, 255))
        sparks.paste(fr, (f * 16, 0))
    sparks.save(VFX_DIR / "sparks.png")

    # Death puff (6 frames 24x24 = 144x24)
    death = Image.new("RGBA", (144, 24), (0, 0, 0, 0))
    for f in range(6):
        fr = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
        d = ImageDraw.Draw(fr)
        r = 3 + f * 2
        a = max(40, 230 - f * 35)
        d.ellipse([12 - r, 12 - r, 12 + r, 12 + r], fill=(226, 232, 240, a))
        death.paste(fr, (f * 24, 0))
    death.save(VFX_DIR / "death.png")

    # Shadow16 (16x16)
    sh = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    ImageDraw.Draw(sh).ellipse([2, 6, 13, 12], fill=(12, 10, 14, 110))
    sh.save(VFX_DIR / "shadow16.png")

    # Chest closed & open (16x16)
    for is_open, fname in ((False, "chest_closed.png"), (True, "chest_open.png")):
        ch = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
        d = ImageDraw.Draw(ch)
        if not is_open:
            d.rectangle([2, 4, 13, 13], fill=(148, 92, 42, 255))
            d.rectangle([2, 4, 13, 8], fill=(186, 122, 58, 255))
            d.rectangle([2, 8, 13, 9], fill=(245, 208, 66, 255))
            d.rectangle([7, 7, 8, 10], fill=(254, 240, 138, 255))
        else:
            d.rectangle([2, 2, 13, 6], fill=(124, 74, 34, 255))
            d.rectangle([2, 7, 13, 13], fill=(148, 92, 42, 255))
            d.rectangle([4, 7, 11, 9], fill=(250, 204, 21, 255))
        add_pixel_outline(ch).save(VFX_DIR / fname)

    # NPC quest mark (32x16, 2 frames) & done (16x16)
    qm = Image.new("RGBA", (32, 16), (0, 0, 0, 0))
    for f in range(2):
        fr = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
        d = ImageDraw.Draw(fr)
        col = (250, 204, 21, 255) if f == 0 else (254, 240, 138, 255)
        d.rectangle([6, 2, 9, 9], fill=col)
        d.rectangle([6, 11, 9, 14], fill=col)
        qm.paste(add_pixel_outline(fr), (f * 16, 0))
    qm.save(VFX_DIR / "npc_quest_mark.png")

    qd = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(qd)
    d.line([3, 8, 6, 12], fill=(74, 222, 128, 255), width=2)
    d.line([6, 12, 13, 4], fill=(74, 222, 128, 255), width=2)
    add_pixel_outline(qd).save(VFX_DIR / "npc_quest_done.png")

    # 2. Item icons (16x16)
    weapon_colors = {
        "sword1": ((196, 206, 218), (138, 96, 54)),
        "sword2": ((226, 234, 244), (218, 172, 62)),
        "axe": ((188, 198, 212), (118, 74, 42)),
        "morningstar": ((168, 178, 194), (234, 179, 8)),
        "bluesword": ((56, 189, 248), (226, 232, 240)),
        "redsword": ((239, 68, 68), (245, 208, 66)),
        "goldensword": ((250, 204, 21), (255, 255, 255)),
    }
    for k, (bc, hc) in weapon_colors.items():
        ic = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
        d = ImageDraw.Draw(ic)
        if k == "axe":
            d.line([3, 13, 12, 4], fill=rgba(hc), width=2)
            d.polygon([(8, 2), (14, 4), (11, 9)], fill=rgba(bc))
        elif k == "morningstar":
            d.line([3, 13, 10, 6], fill=rgba((118, 74, 42)), width=2)
            d.ellipse([8, 2, 14, 8], fill=rgba(hc))
        else:
            d.line([3, 13, 13, 3], fill=rgba(bc), width=2)
            d.line([3, 9, 7, 13], fill=rgba(hc), width=2)
        add_pixel_outline(ic).save(ITEMS_DIR / f"item-{k}.png")

    armor_colors = {
        "clotharmor": (196, 186, 162),
        "leatherarmor": (142, 92, 52),
        "mailarmor": (156, 164, 178),
        "platearmor": (204, 212, 224),
        "redarmor": (176, 38, 48),
        "goldenarmor": (242, 198, 66),
        "firefox": (234, 88, 12),
    }
    for k, c in armor_colors.items():
        ic = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
        d = ImageDraw.Draw(ic)
        d.polygon([(3, 3), (12, 3), (14, 7), (11, 8), (11, 13), (4, 13), (4, 8), (1, 7)], fill=rgba(c))
        d.rectangle([5, 6, 10, 9], fill=shade(c, 1.25))
        add_pixel_outline(ic).save(ITEMS_DIR / f"item-{k}.png")

    # Consumables
    # flask
    fl = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(fl)
    d.rectangle([6, 2, 9, 5], fill=(186, 142, 92, 255))
    d.ellipse([3, 5, 12, 14], fill=(220, 38, 38, 255))
    d.point((6, 8), fill=(254, 202, 202, 255))
    add_pixel_outline(fl).save(ITEMS_DIR / "item-flask.png")

    # burger
    bg = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(bg)
    d.ellipse([2, 3, 13, 8], fill=(217, 148, 66, 255))
    d.rectangle([2, 8, 13, 10], fill=(120, 53, 15, 255))
    d.rectangle([2, 10, 13, 13], fill=(217, 148, 66, 255))
    add_pixel_outline(bg).save(ITEMS_DIR / "item-burger.png")

    # cake
    ck = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(ck)
    d.rectangle([3, 6, 12, 13], fill=(254, 243, 199, 255))
    d.rectangle([3, 5, 12, 8], fill=(244, 114, 182, 255))
    d.point((8, 3), fill=(220, 38, 38, 255))
    add_pixel_outline(ck).save(ITEMS_DIR / "item-cake.png")

    # firepotion
    fp = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(fp)
    d.rectangle([6, 2, 9, 5], fill=(245, 208, 66, 255))
    d.ellipse([3, 5, 12, 14], fill=(249, 115, 22, 255))
    d.ellipse([6, 8, 9, 11], fill=(254, 240, 138, 255))
    add_pixel_outline(fp).save(ITEMS_DIR / "item-firepotion.png")

    # 3. Wood Plank UI Backdrop (64x64)
    wood = Image.new("RGBA", (64, 64), (75, 46, 25, 255))
    rng = random.Random(77)
    px = wood.load()
    for y in range(64):
        plank_edge = (y % 16 == 0)
        for x in range(64):
            if plank_edge:
                px[x, y] = (44, 26, 14, 255)
            elif (x + (y // 16) * 23) % 32 == 0:
                px[x, y] = (52, 31, 16, 255)
            else:
                r = rng.random()
                if r < 0.12:
                    px[x, y] = (88, 55, 31, 255)
                elif r < 0.24:
                    px[x, y] = (64, 38, 20, 255)
    wood.save(UI_DIR / "wood_plank.png")


# =============================================================================
# 4. SEAMLESS 192x144 OPEN-WORLD CONTINENT MAP GENERATOR
# =============================================================================

REGIONS = [
    {"id": 0, "zone": "village", "nameKo": "카단의 고향·수련장", "nameEn": "Kadan's Home & Yard", "x": 2, "y": 98, "w": 60, "h": 44, "color": "#86efac", "episodes": [0]},
    {"id": 1, "zone": "village", "nameKo": "엘윈마을·설원", "nameEn": "Elwin Village & Snowfield", "x": 66, "y": 98, "w": 60, "h": 44, "color": "#bae6fd", "episodes": [4, 5]},
    {"id": 2, "zone": "desert", "nameKo": "붉은 안개 절벽", "nameEn": "Crimson Mist Cliff", "x": 130, "y": 98, "w": 60, "h": 44, "color": "#fdba74", "episodes": [6, 7, 8, 9, 10]},
    {"id": 3, "zone": "cave", "nameKo": "마력 동굴", "nameEn": "Arcane Cavern", "x": 130, "y": 50, "w": 60, "h": 44, "color": "#818cf8", "episodes": [11, 12, 13, 14, 15]},
    {"id": 4, "zone": "beach", "nameKo": "안개 호수·바람섬", "nameEn": "Mist Lake & Wind Isle", "x": 66, "y": 50, "w": 60, "h": 44, "color": "#67e8f9", "episodes": [16, 17, 18, 19, 20]},
    {"id": 5, "zone": "beach", "nameKo": "무인도 요새", "nameEn": "Deserted Isle Fort", "x": 2, "y": 50, "w": 60, "h": 44, "color": "#94a3b8", "episodes": [21, 22, 23, 24, 25]},
    {"id": 6, "zone": "lavaland", "nameKo": "루시안의 붉은 유리 궁정", "nameEn": "Lucian's Red Glass Court", "x": 2, "y": 2, "w": 60, "h": 44, "color": "#f87171", "episodes": [26, 27, 28, 29, 30]},
    {"id": 7, "zone": "forest", "nameKo": "검은 늪", "nameEn": "Black Marsh", "x": 66, "y": 2, "w": 60, "h": 44, "color": "#a3e635", "episodes": [31, 32, 33, 34, 35]},
    {"id": 8, "zone": "boss", "nameKo": "최후의 성채", "nameEn": "Final Citadel", "x": 130, "y": 2, "w": 60, "h": 44, "color": "#c084fc", "episodes": [36, 37, 38, 39, 40]},
]

GATES = [
    {"id": "gate-1", "fromRegion": 0, "toRegion": 1, "unlockAtEpisode": 4, "nameKo": "엘윈마을 관문", "nameEn": "Elwin Village Gate", "tiles": [[62, 118], [62, 119], [62, 120], [63, 118], [63, 119], [63, 120], [64, 118], [64, 119], [64, 120], [65, 118], [65, 119], [65, 120]], "sealCol": 63},
    {"id": "gate-2", "fromRegion": 1, "toRegion": 2, "unlockAtEpisode": 6, "nameKo": "붉은 안개 절벽 관문", "nameEn": "Crimson Cliff Gate", "tiles": [[126, 118], [126, 119], [126, 120], [127, 118], [127, 119], [127, 120], [128, 118], [128, 119], [128, 120], [129, 118], [129, 119], [129, 120]], "sealCol": 127},
    {"id": "gate-3", "fromRegion": 2, "toRegion": 3, "unlockAtEpisode": 11, "nameKo": "마력 동굴 입구 봉인", "nameEn": "Arcane Cavern Seal", "tiles": [[158, 94], [159, 94], [160, 94], [158, 95], [159, 95], [160, 95], [158, 96], [159, 96], [160, 96], [158, 97], [159, 97], [160, 97]], "sealRow": 95},
    {"id": "gate-4", "fromRegion": 3, "toRegion": 4, "unlockAtEpisode": 16, "nameKo": "안개 호수 서부 다리", "nameEn": "Mist Lake Bridge", "tiles": [[126, 70], [126, 71], [126, 72], [127, 70], [127, 71], [127, 72], [128, 70], [128, 71], [128, 72], [129, 70], [129, 71], [129, 72]], "sealCol": 127},
    {"id": "gate-5", "fromRegion": 4, "toRegion": 5, "unlockAtEpisode": 21, "nameKo": "무인도 요새 해협 다리", "nameEn": "Isle Fort Strait Bridge", "tiles": [[62, 70], [62, 71], [62, 72], [63, 70], [63, 71], [63, 72], [64, 70], [64, 71], [64, 72], [65, 70], [65, 71], [65, 72]], "sealCol": 63},
    {"id": "gate-6", "fromRegion": 5, "toRegion": 6, "unlockAtEpisode": 26, "nameKo": "붉은 유리 궁정 대문", "nameEn": "Red Glass Court Gate", "tiles": [[30, 46], [31, 46], [32, 46], [30, 47], [31, 47], [32, 47], [30, 48], [31, 48], [32, 48], [30, 49], [31, 49], [32, 49]], "sealRow": 47},
    {"id": "gate-7", "fromRegion": 6, "toRegion": 7, "unlockAtEpisode": 31, "nameKo": "검은 늪 북부 관문", "nameEn": "Black Marsh Gate", "tiles": [[62, 22], [62, 23], [62, 24], [63, 22], [63, 23], [63, 24], [64, 22], [64, 23], [64, 24], [65, 22], [65, 23], [65, 24]], "sealCol": 63},
    {"id": "gate-8", "fromRegion": 7, "toRegion": 8, "unlockAtEpisode": 36, "nameKo": "최후의 성채 심연 봉인", "nameEn": "Final Citadel Seal", "tiles": [[126, 22], [126, 23], [126, 24], [127, 22], [127, 23], [127, 24], [128, 22], [128, 23], [128, 24], [129, 22], [129, 23], [129, 24]], "sealCol": 127},
]

FIELD_ELITE_DEFS = [
    ("elite-0a", 0, 16, 110, "frostwolf", "길 잃은 설원 늑대", "Stray Snow Wolf", "크르릉… 수련장의 피 냄새가 난다!", "Grrr... I smell fresh training blades!"),
    ("elite-0b", 0, 46, 130, "scarecrow", "폭주한 고대 허수아비", "Runaway Ancient Scarecrow", "경고! 카단, 별의 호흡을 완성하라!", "Warning! Kadan, master the Star-Breathing!"),
    ("elite-1a", 1, 80, 108, "crimsonraider", "적색 약탈단 척후장", "Crimson Raider Scout", "엘윈마을의 비밀은 우리 손에 떨어진다!", "Elwin Village's secret belongs to us!"),
    ("elite-1b", 1, 112, 130, "frostwolf", "은빛 송곳니 우두머리", "Silverfang Alpha", "설원을 지나는 자, 이빨을 각오하라!", "None cross the snowfield unscathed!"),
    ("elite-2a", 2, 144, 112, "crimsonraider", "볼튼의 선봉 도적", "Bolton's Vanguard", "적갈기 명마도 이 절벽은 못 넘는다!", "Not even Crimson Mane can leap this cliff!"),
    ("elite-2b", 2, 174, 130, "ogre", "붉은 바위 거인", "Crimson Cliff Ogre", "성진호흡? 내 몽둥이 맛을 봐라!", "Star-Breathing? Taste my boulder club!"),
    ("elite-3a", 3, 144, 62, "managolem", "수정 핵 수호 골렘", "Crystal-Core Golem", "마력 수정의 주인이 아니면 돌아가라!", "Turn back unless you bear the Arcane Seal!"),
    ("elite-3b", 3, 175, 82, "wizard", "심연 서클 비술사", "Abyssal Circle Mage", "은빛 단검의 기억이 네 발목을 잡을 거다!", "The Silver Dagger's memory will bind you!"),
    ("elite-4a", 4, 80, 62, "mistassassin", "안개 칼날 암살자", "Mistblade Assassin", "소리 없이 스며드는 안개가 네 그림자를 벤다!", "Silent mist severs your very shadow!"),
    ("elite-4b", 4, 110, 82, "eye", "바람섬 감시안", "Wind Isle Watcher", "아에올루스의 결계 너머를 엿보지 마라!", "Do not peer beyond Aeolus's barrier!"),
    ("elite-5a", 5, 16, 62, "corsair", "검은 돛 해적 선장", "Black-Sail Corsair", "요새 해협의 황금과 공주는 내 것이다!", "The strait's gold and captive belong to me!"),
    ("elite-5b", 5, 48, 82, "skeleton2", "침몰선 백골 검사", "Sunken Swordsman", "해적왕의 맹세가 우릴 다시 일으켰다!", "The Pirate King's oath raises our blades!"),
    ("elite-6a", 6, 16, 14, "palaceguard", "붉은 유리 근위대장", "Red Glass Guard Captain", "루시안 폐하의 붉은 유리 궁정을 더럽히지 마라!", "Do not soil Lord Lucian's Red Glass Court!"),
    ("elite-6b", 6, 48, 34, "deathknight", "스테인드글라스 흑기사", "Stained-Glass Knight", "피빛 유리 아래 무릎을 꿇어라, 엘윈의 아이여!", "Kneel beneath crimson glass, child of Elwin!"),
    ("elite-7a", 7, 80, 14, "snake", "독안개 늪지 히드라", "Venom-Mist Hydra", "검은 늪의 진흙 아래로 가라앉아라!", "Sink beneath the mire of the Black Marsh!"),
    ("elite-7b", 7, 112, 34, "swampcolossus", "늪지의 고대 수호자", "Ancient Marsh Guardian", "여섯 스승의 제자라도 여긴 못 지나간다!", "Not even the Six Masters' heir passes here!"),
    ("elite-8a", 8, 144, 14, "deathknight", "성채 문지기 아투스", "Citadel Warden Artus", "성진호흡의 끝을 이 자리에서 증명해 봐라!", "Prove the pinnacle of Star-Breathing right here!"),
    ("elite-8b", 8, 174, 34, "palaceguard", "심연의 어둠 근위병", "Abyssal Citadel Guard", "루시안 님의 최후의 성채가 곧 완성된다!", "Lord Lucian's Final Citadel nears completion!"),
]


def generate_openworld_map() -> dict:
    W, H = 192, 144
    data: list[int | list[int]] = [1] * (W * H)
    collisions_set: set[int] = set()
    rng = random.Random(2026)

    def idx(x: int, y: int) -> int:
        return y * W + x

    def set_tile(x: int, y: int, val: int | list[int], solid: bool = False) -> None:
        if x < 0 or y < 0 or x >= W or y >= H:
            return
        i = idx(x, y)
        data[i] = val
        if solid:
            collisions_set.add(i)
        else:
            collisions_set.discard(i)

    # Start with outer abyss solid
    for y in range(H):
        for x in range(W):
            collisions_set.add(idx(x, y))

    # Region floor palettes & obstacle palettes
    region_styles = {
        0: {"floor": [17, 18, 19], "road": 20, "plaza": 22, "wall": 28, "tree": (24, 25), "lamp": 31},
        1: {"floor": [33, 34, 35], "road": 36, "plaza": 37, "wall": 40, "tree": (45, 46), "lamp": 47},
        2: {"floor": [49, 50, 51], "road": 52, "plaza": 53, "wall": 54, "tree": (57, 57), "lamp": 62},
        3: {"floor": [65, 66, 67], "road": 68, "plaza": 69, "wall": 70, "tree": (73, 73), "lamp": 78},
        4: {"floor": [81, 82, 83], "road": 84, "plaza": 89, "wall": 92, "tree": (95, 95), "lamp": 47},
        5: {"floor": [97, 98, 99], "road": 100, "plaza": 105, "wall": 102, "tree": (107, 107), "lamp": 108},
        6: {"floor": [113, 114, 115], "road": 116, "plaza": 117, "wall": 122, "tree": (124, 125), "lamp": 62},
        7: {"floor": [129, 130, 131], "road": 135, "plaza": 136, "wall": 142, "tree": (138, 139), "lamp": 140},
        8: {"floor": [145, 146, 147], "road": 148, "plaza": 149, "wall": 153, "tree": (159, 159), "lamp": 156},
    }

    for reg in REGIONS:
        rid = reg["id"]
        st = region_styles[rid]
        rx, ry, rw, rh = reg["x"], reg["y"], reg["w"], reg["h"]
        cx, cy = rx + rw // 2, ry + rh // 2

        # Fill base walkable floor & perimeter walls
        for y in range(ry, ry + rh):
            for x in range(rx, rx + rw):
                is_border = x == rx or x == rx + rw - 1 or y == ry or y == ry + rh - 1
                if is_border:
                    set_tile(x, y, st["wall"], solid=True)
                else:
                    tid = st["floor"][(x * 7 + y * 13 + rng.randint(0, 2)) % len(st["floor"])]
                    set_tile(x, y, tid, solid=False)

        # Central plaza (14x10)
        for y in range(cy - 5, cy + 5):
            for x in range(cx - 7, cx + 7):
                set_tile(x, y, st["plaza"], solid=False)

        # Cross roads across region
        for x in range(rx + 2, rx + rw - 2):
            for dy in (-1, 0, 1):
                set_tile(x, cy + dy, st["road"], solid=False)
        for y in range(ry + 2, ry + rh - 2):
            for dx in (-1, 0, 1):
                set_tile(cx + dx, y, st["road"], solid=False)

        # Decorative landmarks per region (carefully keeping roads clear)
        # Top-left & top-right landmark structures
        if rid in (0, 1, 2):
            # Houses/Watchtowers in upper corners
            for bx in (rx + 7, rx + rw - 14):
                by = ry + 5
                roof_tid = 28 if rid == 0 else (40 if rid == 1 else 60)
                wall_tid = 26 if rid == 0 else (38 if rid == 1 else 58)
                door_tid = 27 if rid == 0 else (39 if rid == 1 else 59)
                for hx in range(bx, bx + 5):
                    set_tile(hx, by, roof_tid, solid=True)
                    set_tile(hx, by + 1, roof_tid, solid=True)
                    set_tile(hx, by + 2, door_tid if hx == bx + 2 else wall_tid, solid=True)
        elif rid == 3:
            # Arcane Cavern glowing crystal clusters
            for (kx, ky) in [(rx + 10, ry + 8), (rx + rw - 11, ry + 8), (rx + 10, ry + rh - 9), (rx + rw - 11, ry + rh - 9)]:
                set_tile(kx, ky, [65, 73], solid=True)
                set_tile(kx + 1, ky, [65, 74], solid=True)
        elif rid == 4:
            # Mist Lake water pools with wooden pier bridges
            for y in range(ry + 6, ry + 14):
                for x in range(rx + 6, rx + 20):
                    set_tile(x, y, 86, solid=True)
            for y in range(ry + rh - 14, ry + rh - 6):
                for x in range(rx + rw - 20, rx + rw - 6):
                    set_tile(x, y, 86, solid=True)
            for x in range(rx + 10, rx + 16):
                set_tile(x, ry + 10, 89, solid=False)
        elif rid == 5:
            # Deserted Isle Fort water moat & docks
            for y in range(ry + 5, ry + 11):
                for x in range(rx + 6, rx + 22):
                    set_tile(x, y, 110, solid=True)
            for x in range(rx + 8, rx + 20):
                set_tile(x, ry + 8, 105, solid=False)
        elif rid == 6:
            # Lucian's Red Glass Court: Stained glass windows on north wall + crimson carpet + throne
            for x in range(rx + 10, rx + rw - 10, 4):
                set_tile(x, ry + 2, 119, solid=True)
                set_tile(x + 1, ry + 2, 120, solid=True)
            for y in range(ry + 5, cy + 4):
                set_tile(cx, y, 116, solid=False)
                set_tile(cx - 1, y, 117, solid=False)
            set_tile(cx, ry + 6, [113, 127], solid=True)
        elif rid == 7:
            # Black Marsh venom pools + wooden boardwalks
            for y in range(ry + 6, ry + 14):
                for x in range(rx + 8, rx + 20):
                    set_tile(x, y, 132, solid=True)
            for y in range(ry + 9, ry + 11):
                for x in range(rx + 7, rx + 22):
                    set_tile(x, y, 135, solid=False)
        elif rid == 8:
            # Final Citadel abyssal rifts + star altar
            for (kx, ky) in [(rx + 12, ry + 8), (rx + rw - 14, ry + 8), (rx + 12, ry + rh - 10), (rx + rw - 14, ry + rh - 10)]:
                for dy in range(3):
                    for dx in range(4):
                        set_tile(kx + dx, ky + dy, 150, solid=True)
            set_tile(cx, ry + 7, [146, 159], solid=True)

        # Scatter scenic trees/pillars/lamps away from main cross roads & spawns
        tree_bot, tree_top = st["tree"]
        for _ in range(18):
            tx = rng.randint(rx + 4, rx + rw - 5)
            ty = rng.randint(ry + 5, ry + rh - 5)
            if abs(tx - cx) <= 8 or abs(ty - cy) <= 6:
                continue
            if tree_bot != tree_top:
                set_tile(tx, ty, [st["floor"][0], tree_bot], solid=True)
                top_val = data[idx(tx, ty - 1)]
                base_top = top_val if isinstance(top_val, int) else top_val[0]
                set_tile(tx, ty - 1, [base_top, tree_top], solid=False)
            else:
                set_tile(tx, ty, [st["floor"][0], tree_bot], solid=True)

        for (lx, ly) in [(cx - 7, cy - 5), (cx + 7, cy - 5), (cx - 7, cy + 4), (cx + 7, cy + 4)]:
            set_tile(lx, ly, st["lamp"], solid=True)

    # Carve Gate corridors & connecting bridges between adjacent regions
    for g in GATES:
        for gx, gy in g["tiles"]:
            # Determine bridge/road floor tile
            is_vert = "sealRow" in g
            tid = 6 if is_vert else 5
            set_tile(gx, gy, tid, solid=False)
        # Ensure entry approaches inside both regions are walkable road tiles
        xs = [t[0] for t in g["tiles"]]
        ys = [t[1] for t in g["tiles"]]
        for x in range(min(xs) - 3, max(xs) + 4):
            for y in range(min(ys) - 3, max(ys) + 4):
                if 2 <= x < W - 2 and 2 <= y < H - 2:
                    # Only clear immediate approach on the corridor axis
                    if ("sealCol" in g and min(ys) <= y <= max(ys)) or ("sealRow" in g and min(xs) <= x <= max(xs)):
                        set_tile(x, y, 4, solid=False)

    # Ensure Episode worldPos coordinates & Elite / Chest coords are clear walkable tiles
    def clear_pad(px: int, py: int, rad: int = 3) -> None:
        for dy in range(-rad, rad + 1):
            for dx in range(-rad, rad + 1):
                tx, ty = px + dx, py + dy
                if 3 <= tx < W - 3 and 3 <= ty < H - 3:
                    cur = data[idx(tx, ty)]
                    if isinstance(cur, list):
                        set_tile(tx, ty, cur[0], solid=False)
                    elif idx(tx, ty) in collisions_set:
                        # Replace solid obstacle with road
                        set_tile(tx, ty, 4, solid=False)

    # Build 27 world chests (3 per region)
    world_chests = []
    chest_offsets = [(-18, -12), (18, -12), (18, 12)]
    tier_items_by_region = [
        [35, 61],         # Ch0: flask, sword2
        [35, 22, 61],     # Ch1: flask, leatherarmor, sword2
        [35, 23, 65],     # Ch2: flask, mailarmor, axe
        [36, 23, 64],     # Ch3: burger, mailarmor, morningstar
        [36, 24, 64],     # Ch4: burger, platearmor, morningstar
        [36, 24, 66],     # Ch5: burger, platearmor, bluesword
        [39, 25, 66],     # Ch6: cake, redarmor, bluesword
        [39, 25, 62],     # Ch7: cake, redarmor, redsword
        [39, 26, 63],     # Ch8: cake, goldenarmor, goldensword
    ]
    for reg in REGIONS:
        rid = reg["id"]
        rcx = reg["x"] + reg["w"] // 2
        rcy = reg["y"] + reg["h"] // 2
        for ci, (ox, oy) in enumerate(chest_offsets):
            cx = rcx + ox
            cy = rcy + oy
            clear_pad(cx, cy, 2)
            world_chests.append({
                "id": f"ow-chest-{rid}-{ci}",
                "regionId": rid,
                "x": cx,
                "y": cy,
                "items": tier_items_by_region[rid],
            })

    field_elites = []
    for eid, rid, ex, ey, mob_kind, name_ko, name_en, quote_ko, quote_en in FIELD_ELITE_DEFS:
        clear_pad(ex, ey, 3)
        field_elites.append({
            "id": eid,
            "regionId": rid,
            "x": ex,
            "y": ey,
            "mobKind": mob_kind,
            "nameKo": name_ko,
            "nameEn": name_en,
            "quoteKo": quote_ko,
            "quoteEn": quote_en,
        })

    # Verify full continent connectivity (with all gates open) via BFS from Region 0 center
    start_pt = (REGIONS[0]["x"] + REGIONS[0]["w"] // 2, REGIONS[0]["y"] + REGIONS[0]["h"] // 2)
    q = deque([start_pt])
    visited = {start_pt}
    while q:
        ux, uy = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = ux + dx, uy + dy
            if 0 <= nx < W and 0 <= ny < H and (nx, ny) not in visited:
                if idx(nx, ny) not in collisions_set:
                    visited.add((nx, ny))
                    q.append((nx, ny))

    for reg in REGIONS:
        rc = (reg["x"] + reg["w"] // 2, reg["y"] + reg["h"] // 2)
        assert rc in visited, f"Region {reg['id']} center {rc} unreachable!"
    for fe in field_elites:
        assert (fe["x"], fe["y"]) in visited, f"Elite {fe['id']} unreachable!"
    for ch in world_chests:
        assert (ch["x"], ch["y"]) in visited, f"Chest {ch['id']} unreachable!"

    waypoints = [
        {"id": f"wp-reg-{r['id']}", "regionId": r["id"], "x": r["x"] + r["w"] // 2, "y": r["y"] + r["h"] // 2}
        for r in REGIONS
    ]

    world_json = {
        "width": W,
        "height": H,
        "tilesize": 16,
        "collisions": sorted(collisions_set),
        "high": [25, 46, 125, 139],
        "animated": {
            "8": {"l": 3, "d": 220},
            "14": {"l": 3, "d": 160},
            "62": {"l": 3, "d": 160},
            "73": {"l": 3, "d": 260},
            "78": {"l": 3, "d": 160},
            "86": {"l": 3, "d": 280},
            "110": {"l": 3, "d": 260},
            "132": {"l": 3, "d": 280},
            "150": {"l": 3, "d": 220},
            "156": {"l": 3, "d": 160},
        },
        "data": data,
        "regions": REGIONS,
        "gates": GATES,
        "waypoints": waypoints,
        "fieldElites": field_elites,
        "worldChests": world_chests,
    }

    with open(MAPS_DIR / "snshero_world.json", "w", encoding="utf-8") as fp:
        json.dump(world_json, fp)
    return world_json


def main() -> None:
    ensure_dirs()
    print("[1/4] Generating SNSHero 16/32-bit open-world tilesheet...")
    generate_tilesheet()
    print("[2/4] Generating directional character, companion, NPC, mob & boss spritesheets...")
    bundle = generate_all_sprites()
    print(f"      -> {len(bundle)} sprites generated.")
    print("[3/4] Generating pixel skill VFX, items & wood UI texture...")
    generate_vfx_and_items()
    print("[4/4] Generating seamless 192x144 open-world continent map...")
    w = generate_openworld_map()
    print(
        f"      -> Map {w['width']}x{w['height']}, {len(w['regions'])} regions, "
        f"{len(w['gates'])} gates, {len(w['fieldElites'])} elites, {len(w['worldChests'])} chests verified connected!"
    )


if __name__ == "__main__":
    main()
