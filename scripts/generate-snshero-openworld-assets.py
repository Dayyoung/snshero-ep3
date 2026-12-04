#!/usr/bin/env python3
"""
Generate 100% SNSHero-original 16/32-bit pixel-art assets under public/quest-assets/snshero/:
  - tilesheet.png + tileset_manifest.json (9 SNSHero biome tile families, animated & high-layer tiles)
  - buildings/*.png + buildings_meta.json (21 biome landmarks)
  - props/*.png (9 biome trees, lamps, windmill, petals)
  - sprites/*.png + sprites_bundle.json (Kadan 7 armors, 7 weapons, 3 companions, 16 NPCs, 22 mobs/bosses)
  - vfx/*.png + pixelfx_meta.json (4 skill VFX sheets + shadow, sparks, death, target, chest, quest marks)
  - items/*.png (18 shimmering 16x16 pixel item icons)
  - ui/wood_plank.png (128x128 seamless pixel wood backdrop)

Use --environment-only to regenerate terrain, buildings and props without touching sprite/VFX/UI outputs.
"""
from __future__ import annotations

import argparse
import json
import math
import random
from pathlib import Path
from PIL import Image, ImageDraw
from quest_actor_art import build_actor_sheets

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "quest-assets" / "snshero"

for sub in ("sprites", "buildings", "props", "vfx", "items", "ui"):
    (OUT / sub).mkdir(parents=True, exist_ok=True)


def hex_rgba(h: str, a: int = 255) -> tuple[int, int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def lerp_rgba(c1: tuple[int, int, int, int], c2: tuple[int, int, int, int], t: float) -> tuple[int, int, int, int]:
    return (
        int(c1[0] + (c2[0] - c1[0]) * t),
        int(c1[1] + (c2[1] - c1[1]) * t),
        int(c1[2] + (c2[2] - c1[2]) * t),
        int(c1[3] + (c2[3] - c1[3]) * t),
    )


def add_pixel_outline(img: Image.Image, outline_col=(24, 18, 22, 255)) -> Image.Image:
    """Add crisp 1px dark outline around non-transparent pixels."""
    w, h = img.size
    src = img.load()
    res = img.copy()
    dst = res.load()
    for y in range(h):
        for x in range(w):
            if src[x, y][3] == 0:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3] > 180:
                        dst[x, y] = outline_col
                        break
    return res


def px_rect(d: ImageDraw.ImageDraw, x: int, y: int, w: int, h: int, col: tuple[int, int, int, int]) -> None:
    if w > 0 and h > 0:
        d.rectangle([x, y, x + w - 1, y + h - 1], fill=col)


# =============================================================================
# 1. TILESHEET (16x16 tiles, 20 columns)
# =============================================================================
TILE_COLS = 20
TILE_DEFS: list[tuple[str, callable]] = []


def make_noise_tile(base_hex: str, hi_hex: str, sh_hex: str, seed: int, motif: str = "noise", accent_hex: str = "#ffffff") -> Image.Image:
    rng = random.Random(seed)
    img = Image.new("RGBA", (16, 16), hex_rgba(base_hex))
    d = ImageDraw.Draw(img)
    base = hex_rgba(base_hex)
    hi = hex_rgba(hi_hex)
    sh = hex_rgba(sh_hex)
    acc = hex_rgba(accent_hex)
    soft_hi = lerp_rgba(base, hi, 0.42)
    soft_sh = lerp_rgba(base, sh, 0.45)

    # Keep ground edges on the common base color. Use clusters, not per-pixel noise.
    if motif in ("noise", "grass_blades", "wildflower", "clover", "drift", "marble"):
        for x, y in ((2, 3), (9, 9), (4, 12)):
            x += rng.randrange(3)
            y += rng.randrange(2)
            d.line((x, y, x + rng.randint(1, 3), y), fill=soft_sh)
            if motif == "grass_blades":
                d.line((x, y - 2, x + 1, y - 1, x + 2, y - 1), fill=soft_hi)
            elif motif != "marble":
                d.line((x + 1, y - 1, x + 3, y - 1), fill=soft_hi)
    if motif == "drift":
        d.line([(2, 10), (5, 9), (8, 9), (11, 7), (13, 7)], fill=soft_sh)
        d.line([(3, 9), (6, 8), (9, 8), (11, 6)], fill=soft_hi)
    elif motif == "marble":
        d.line([(2, 12), (5, 10), (6, 7), (10, 6), (13, 3)], fill=soft_hi)
        d.line([(6, 7), (4, 6), (3, 4)], fill=soft_sh)
    elif motif == "wildflower":
        for bx, by in ((rng.randint(3, 6), 5), (rng.randint(9, 12), 10)):
            d.line((bx, by + 1, bx, by + 2), fill=sh)
            d.line((bx, by, bx + 1, by), fill=lerp_rgba(base, acc, 0.73))
    elif motif == "clover":
        for bx, by in ((4, 5), (10, 11)):
            d.line((bx - 1, by, bx + 1, by), fill=soft_hi)
            d.point((bx, by - 1), fill=hi)
    elif motif == "cobble":
        d = ImageDraw.Draw(img)
        for ry, joints in ((0, (5, 12)), (6, (2, 9)), (12, (6, 14))):
            d.line((0, ry, 15, ry), fill=soft_sh)
            for x in joints:
                d.line((x, ry, x - 1, min(15, ry + 5)), fill=soft_sh)
                d.line((x + 1, ry + 1, min(15, x + 4), ry + 1), fill=soft_hi)
    elif motif == "flagstone":
        d = ImageDraw.Draw(img)
        d.rectangle([0, 0, 15, 15], fill=base)
        for rx, ry, rw, rh in ((0, 0, 8, 8), (8, 0, 8, 8), (0, 8, 5, 8), (5, 8, 11, 8)):
            d.line((rx, ry, rx + rw - 1, ry), fill=soft_sh)
            if rx:
                d.line((rx, ry, rx, ry + rh - 1), fill=soft_sh)
            d.line((rx + 1, ry + 1, rx + rw - 2, ry + 1), fill=soft_hi)
    elif motif == "planks":
        d = ImageDraw.Draw(img)
        for py in range(0, 16, 4):
            d.line([0, py, 15, py], fill=sh)
            d.line([0, py + 1, 15, py + 1], fill=hi)
        d.point((4, 2), fill=sh)
        d.point((12, 6), fill=sh)
        d.point((7, 10), fill=sh)
        d.point((2, 14), fill=sh)
    elif motif == "carpet":
        d = ImageDraw.Draw(img)
        d.polygon([(8, 4), (12, 8), (8, 12), (4, 8)], outline=soft_sh)
        d.polygon([(8, 6), (10, 8), (8, 10), (6, 8)], outline=lerp_rgba(base, acc, 0.36))
    elif motif == "fence":
        img = Image.new("RGBA", (16, 16), hex_rgba("#4b7d3b"))
        d = ImageDraw.Draw(img)
        px_rect(d, 0, 4, 16, 3, base)
        px_rect(d, 0, 10, 16, 3, base)
        px_rect(d, 0, 4, 16, 1, hi)
        px_rect(d, 2, 1, 3, 14, base)
        px_rect(d, 11, 1, 3, 14, base)
        px_rect(d, 2, 1, 1, 14, hi)
        px_rect(d, 11, 1, 1, 14, hi)
        px_rect(d, 4, 1, 1, 14, sh)
        px_rect(d, 13, 1, 1, 14, sh)
    elif motif == "solid_wall":
        d = ImageDraw.Draw(img)
        d.rectangle([0, 0, 15, 15], fill=sh)
        d.rectangle([1, 1, 14, 12], fill=base)
        d.line([1, 1, 14, 1], fill=hi)
        d.line([1, 6, 14, 6], fill=sh)
        d.line([1, 7, 14, 7], fill=hi)
        d.line([7, 1, 7, 6], fill=sh)
        d.line([11, 7, 11, 12], fill=sh)
        d.rectangle([1, 13, 14, 14], fill=acc)
    elif motif == "boulder":
        img = Image.new("RGBA", (16, 16), hex_rgba(accent_hex))
        d = ImageDraw.Draw(img)
        d.polygon([(1, 13), (5, 11), (13, 11), (15, 13), (11, 15), (4, 15)], fill=soft_sh)
        d.polygon([(3, 11), (4, 6), (8, 2), (12, 4), (14, 10), (11, 13), (5, 13)], fill=base, outline=sh)
        d.polygon([(4, 7), (8, 3), (11, 5), (8, 8)], fill=hi)
        d.polygon([(11, 6), (13, 10), (10, 12), (8, 9)], fill=sh)
    return img


def make_water_tile(c0: str, c1: str, c2: str, phase: int, reeds: bool = False) -> Image.Image:
    img = Image.new("RGBA", (16, 16), hex_rgba(c0))
    px = img.load()
    base = hex_rgba(c0)
    dark = lerp_rgba(base, hex_rgba(c1), 0.52)
    glint = lerp_rgba(base, hex_rgba(c2), 0.38)
    # Wrapped ripples stay continuous when the same tile fills open water.
    for left, y, length in ((0, 3, 9), (8, 9, 7), (3, 13, 5)):
        for k in range(length):
            x = (left + k + phase) % 16
            yy = y + (k // 4) - 1
            px[x, yy + 1] = dark
            if 0 < k < length - 2:
                px[x, yy] = glint
    if reeds:
        d = ImageDraw.Draw(img)
        d.line([(6, 12), (5, 8), (3, 6)], fill="#204e47")
        d.line([(6, 12), (7, 6), (9, 4)], fill="#598366")
        d.line([(7, 12), (10, 9), (12, 8)], fill="#396e5b")
    return img


def make_crystal_tile(bg: str, c_main: str, c_hi: str, phase: int) -> Image.Image:
    img = make_noise_tile(bg, "#2a304d", "#141729", 99)
    d = ImageDraw.Draw(img)
    col = hex_rgba(c_main)
    hi = hex_rgba(c_hi)
    if phase == 1:
        col = lerp_rgba(col, (255, 255, 255, 255), 0.25)
    elif phase == 2:
        col = lerp_rgba(col, (255, 255, 255, 255), 0.48)
    d.polygon([(8, 1), (12, 7), (10, 14), (6, 14), (4, 7)], fill=col, outline=(18, 20, 34, 255))
    d.line([8, 2, 7, 12], fill=hi)
    d.polygon([(3, 6), (5, 9), (4, 14), (2, 14)], fill=col, outline=(18, 20, 34, 255))
    d.polygon([(12, 5), (14, 8), (13, 14), (11, 14)], fill=col, outline=(18, 20, 34, 255))
    return img


def make_tree_tile(bg_hex: str, trunk: bool, snow: bool = False, dead: bool = False) -> Image.Image:
    if trunk:
        img = Image.new("RGBA", (16, 16), hex_rgba(bg_hex))
        d = ImageDraw.Draw(img)
        d.ellipse((2, 9, 13, 14), fill="#b5ccdd" if snow else "#344730" if dead else "#416933")
        d.polygon([(6, 0), (10, 0), (9, 9), (12, 13), (8, 12), (4, 14), (6, 9)], fill="#493637" if dead else "#574338")
        d.line([(7, 0), (7, 9), (5, 12)], fill="#937967")
        if not dead:
            d.polygon([(5, 0), (10, 0), (14, 6), (11, 7), (8, 5), (5, 8), (1, 7)], fill="#274a55" if snow else "#204b33")
            d.polygon([(5, 0), (9, 0), (12, 4), (8, 3), (5, 5), (2, 5)], fill="#bccfdc" if snow else "#488151")
        return img
    else:
        img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        if dead:
            col = hex_rgba("#382b2e")
            d.line([(8, 15), (8, 10), (10, 6), (9, 3)], fill=col, width=3)
            d.line([(8, 12), (4, 8), (2, 3)], fill=col, width=2)
            d.line([(10, 8), (13, 5), (14, 1)], fill=col, width=2)
            d.line([(7, 14), (7, 10), (4, 7)], fill="#775d55")
        else:
            c_dark, c_mid, c_hi = ("#274a55", "#afc8d9", "#eefaff") if snow else ("#204b33", "#377248", "#63a168")
            d.polygon([(8, 1), (11, 7), (10, 7), (13, 11), (11, 11), (14, 14), (10, 15), (5, 15), (1, 14), (4, 11), (2, 12), (5, 7), (4, 8)], fill=c_dark)
            d.polygon([(8, 2), (10, 6), (7, 5), (5, 7)], fill=c_hi)
            d.polygon([(7, 7), (10, 8), (12, 10), (8, 9), (5, 11), (3, 11)], fill=c_mid)
            d.polygon([(7, 11), (12, 13), (13, 14), (8, 13), (5, 15), (2, 14)], fill=c_mid)
        return img


def make_rune_tile(bg: str, rune_col: str, phase: int) -> Image.Image:
    img = make_noise_tile(bg, "#3a3752", "#1b1929", 77, motif="flagstone")
    d = ImageDraw.Draw(img)
    c = hex_rgba(rune_col)
    if phase == 1:
        c = lerp_rgba(c, (255, 255, 255, 255), 0.3)
    elif phase == 2:
        c = lerp_rgba(c, (255, 255, 255, 255), 0.6)
    d.polygon([(8, 3), (12, 8), (8, 13), (4, 8)], outline=c)
    d.point((8, 8), fill=c)
    return img


def make_pillar_tile(top: bool) -> Image.Image:
    img = (Image.new("RGBA", (16, 16)) if top else
           make_noise_tile("#342432", "#493242", "#291d29", 50))
    d = ImageDraw.Draw(img)
    y = 5 if top else 0
    d.rectangle((5, y, 11, 15 if top else 10), fill="#792338")
    d.line((6, y, 6, 15 if top else 10), fill="#d35969")
    d.line((10, y, 10, 15 if top else 10), fill="#4a2033")
    if top:
        d.polygon([(4, 3), (8, 1), (12, 3), (12, 6), (4, 6)], fill="#c68c57", outline="#492937")
        d.line((6, 3, 10, 3), fill="#efd29a")
    else:
        d.polygon([(4, 10), (12, 10), (14, 13), (13, 15), (3, 15), (2, 13)], fill="#65404b")
        d.line((4, 12, 12, 12), fill="#c68c57")
    return img


def make_mist_tile(phase: int) -> Image.Image:
    img = make_noise_tile("#9e523e", "#b5644e", "#7d3d2c", 19)
    d = ImageDraw.Draw(img)
    off = phase * 3
    for x, y in ((1 + off, 4), (8 - off, 11)):
        d.line([(x, y), (x + 2, y - 1), (x + 5, y - 1), (x + 6, y - 2)], fill="#ba7066")
        d.line((x + 1, y, x + 4, y), fill="#aa5d51")
    return img


def make_glass_glow(phase: int) -> Image.Image:
    img = make_noise_tile("#342432", "#493242", "#291d29", 50)
    d = ImageDraw.Draw(img)
    c1 = "#974356" if phase == 0 else "#b34c60"
    c2 = "#d98a83" if phase == 0 else "#f6ad97"
    d.polygon([(8, 3), (13, 8), (8, 13), (3, 8)], fill=c1, outline="#533041")
    d.line([(5, 8), (8, 5), (10, 7)], fill=c2)
    d.line([(6, 9), (8, 11), (11, 8)], fill="#692c45")
    return img


def build_tilesheet() -> dict:
    specs: list[tuple[str, callable]] = [
        ("VOID_ROCK", lambda: make_noise_tile("#181824", "#27273a", "#0c0c14", 1, "solid_wall", "#0f0f1a")),
        # Region 0: Kadan's Home & Yard
        ("GRASS_0", lambda: make_noise_tile("#4b7d3b", "#5c9447", "#3b652d", 2, "grass_blades")),
        ("GRASS_1", lambda: make_noise_tile("#4b7d3b", "#598f44", "#38602a", 3, "grass_blades")),
        ("GRASS_2", lambda: make_noise_tile("#4b7d3b", "#5c9447", "#3b652d", 4, "wildflower", "#fde047")),
        ("GRASS_3", lambda: make_noise_tile("#4b7d3b", "#60994a", "#3a632c", 5, "clover")),
        ("DIRT_PATH", lambda: make_noise_tile("#9e794c", "#b58d5b", "#82613b", 6)),
        ("YARD_DIRT", lambda: make_noise_tile("#8f6c43", "#a68052", "#755632", 7)),
        ("HEARTH_STONE", lambda: make_noise_tile("#8a8376", "#a39b8c", "#6b655a", 8, "flagstone")),
        ("WOOD_FENCE", lambda: make_noise_tile("#784b2a", "#9c643b", "#52321b", 9, "fence")),
        ("PINE_TRUNK", lambda: make_tree_tile("#4b7d3b", True, False)),
        ("PINE_CANOPY", lambda: make_tree_tile("#4b7d3b", False, False)),
        # Region 1: Elwin Village & Snowfield
        ("SNOW_0", lambda: make_noise_tile("#dcebf7", "#f8fcff", "#c4d8eb", 12)),
        ("SNOW_1", lambda: make_noise_tile("#dcebf7", "#f4faff", "#aec9e0", 13, "drift")),
        ("SNOW_2", lambda: make_noise_tile("#dcebf7", "#ffffff", "#c7dceb", 14, "clover")),
        ("FROST_COBBLE", lambda: make_noise_tile("#a6b9ca", "#dcebf7", "#77899e", 15, "cobble")),
        ("ICE_ROCK", lambda: make_noise_tile("#86b6cc", "#ecfaff", "#416f8f", 16, "boulder", "#dcebf7")),
        ("SNOW_PINE_TRUNK", lambda: make_tree_tile("#dcebf7", True, True)),
        ("SNOW_PINE_CANOPY", lambda: make_tree_tile("#dcebf7", False, True)),
        # Region 2: Crimson Mist Cliff
        ("CLIFF_GROUND_0", lambda: make_noise_tile("#9e523e", "#b5644e", "#7d3d2c", 19)),
        ("CLIFF_GROUND_1", lambda: make_noise_tile("#914a37", "#a85a45", "#703526", 20, "grass_blades")),
        ("CLIFF_TRAIL", lambda: make_noise_tile("#b88463", "#cf9976", "#966647", 21, "cobble")),
        ("CLIFF_WALL", lambda: make_noise_tile("#5e281d", "#7a3628", "#3d1810", 22, "solid_wall", "#33120c")),
        ("RED_MIST_0", lambda: make_mist_tile(0)),
        ("RED_MIST_1", lambda: make_mist_tile(1)),
        ("RED_MIST_2", lambda: make_mist_tile(2)),
        # Region 3: Arcane Cavern
        ("CAVE_FLOOR_0", lambda: make_noise_tile("#282c42", "#353b57", "#1c1f30", 26)),
        ("CAVE_FLOOR_1", lambda: make_noise_tile("#282c42", "#353b57", "#1c1f30", 27, "marble")),
        ("CAVE_RUNE_PATH", lambda: make_noise_tile("#343c5e", "#495480", "#222842", 28, "cobble")),
        ("CAVE_WALL", lambda: make_noise_tile("#171929", "#252940", "#0d0e18", 29, "solid_wall", "#090a12")),
        ("MANA_CRYSTAL_0", lambda: make_crystal_tile("#23273b", "#38bdf8", "#e0f2fe", 0)),
        ("MANA_CRYSTAL_1", lambda: make_crystal_tile("#23273b", "#38bdf8", "#e0f2fe", 1)),
        ("MANA_CRYSTAL_2", lambda: make_crystal_tile("#23273b", "#38bdf8", "#e0f2fe", 2)),
        ("CAVE_ARCH_TOP", lambda: make_tree_tile("#23273b", False, True)),
        # Region 4: Mist Lake & Wind Isle
        ("LAKE_GRASS_0", lambda: make_noise_tile("#3d8265", "#4fa17f", "#2c614b", 34, "grass_blades")),
        ("LAKE_GRASS_1", lambda: make_noise_tile("#3d8265", "#57ab87", "#326b52", 35, "wildflower", "#f5c9d1")),
        ("SAND_SHORE", lambda: make_noise_tile("#d9c28b", "#edd7a1", "#b89f69", 36)),
        ("WOOD_DOCK", lambda: make_noise_tile("#8a5a32", "#a87143", "#633e1f", 37, "planks")),
        ("LAKE_WATER_0", lambda: make_water_tile("#296f80", "#1e536b", "#8dcccf", 0)),
        ("LAKE_WATER_1", lambda: make_water_tile("#296f80", "#1e536b", "#8dcccf", 1)),
        ("LAKE_WATER_2", lambda: make_water_tile("#296f80", "#1e536b", "#8dcccf", 2)),
        ("REED_WATER", lambda: make_water_tile("#296f80", "#1e536b", "#8dcccf", 0, reeds=True)),
        # Region 5: Deserted Isle Fort
        ("FORT_STONE_0", lambda: make_noise_tile("#566070", "#6c788a", "#3f4754", 42, "marble")),
        ("FORT_STONE_1", lambda: make_noise_tile("#566070", "#636e80", "#475161", 43)),
        ("FORT_ROAD", lambda: make_noise_tile("#7a8596", "#95a1b3", "#5a6373", 44, "cobble")),
        ("FORT_WALL", lambda: make_noise_tile("#343b47", "#485261", "#1e232b", 45, "solid_wall", "#151920")),
        ("SEA_WAVE_0", lambda: make_water_tile("#16466b", "#0f314d", "#60a5fa", 0)),
        ("SEA_WAVE_1", lambda: make_water_tile("#16466b", "#0f314d", "#60a5fa", 1)),
        ("SEA_WAVE_2", lambda: make_water_tile("#16466b", "#0f314d", "#60a5fa", 2)),
        # Region 6: Lucian's Red Glass Court
        ("COURT_MARBLE_0", lambda: make_noise_tile("#342432", "#553744", "#251824", 49, "marble")),
        ("COURT_MARBLE_1", lambda: make_noise_tile("#342432", "#493242", "#291d29", 50)),
        ("RUBY_CARPET", lambda: make_noise_tile("#7c283b", "#b74752", "#501c32", 51, "carpet", "#d8a365")),
        ("GLASS_GLOW_0", lambda: make_glass_glow(0)),
        ("GLASS_GLOW_1", lambda: make_glass_glow(1)),
        ("COURT_WALL", lambda: make_noise_tile("#240c14", "#451424", "#120408", 54, "solid_wall", "#991b1b")),
        ("RUBY_PILLAR_BASE", lambda: make_pillar_tile(False)),
        ("RUBY_PILLAR_TOP", lambda: make_pillar_tile(True)),
        # Region 7: Black Marsh
        ("MARSH_MUD_0", lambda: make_noise_tile("#3b4a33", "#4c6142", "#293323", 57, "grass_blades")),
        ("MARSH_MUD_1", lambda: make_noise_tile("#32402b", "#43543a", "#212b1c", 58)),
        ("MARSH_PLANK", lambda: make_noise_tile("#634d36", "#7a6146", "#453423", 59, "planks")),
        ("BOG_WATER_0", lambda: make_water_tile("#284f34", "#183320", "#84cc16", 0)),
        ("BOG_WATER_1", lambda: make_water_tile("#284f34", "#183320", "#84cc16", 1)),
        ("BOG_WATER_2", lambda: make_water_tile("#284f34", "#183320", "#84cc16", 2)),
        ("DEAD_TREE_TRUNK", lambda: make_tree_tile("#3b4a33", True, False, True)),
        ("DEAD_TREE_TOP", lambda: make_tree_tile("#3b4a33", False, False, True)),
        # Region 8: Final Citadel
        ("CITADEL_FLOOR_0", lambda: make_noise_tile("#231c33", "#322847", "#161121", 65, "marble")),
        ("CITADEL_FLOOR_1", lambda: make_noise_tile("#231c33", "#2a213d", "#120e1c", 66)),
        ("STAR_RUNE_0", lambda: make_rune_tile("#231c33", "#facc15", 0)),
        ("STAR_RUNE_1", lambda: make_rune_tile("#231c33", "#facc15", 1)),
        ("STAR_RUNE_2", lambda: make_rune_tile("#231c33", "#facc15", 2)),
        ("CITADEL_WALL", lambda: make_noise_tile("#161124", "#271e3d", "#0b0812", 70, "solid_wall", "#581c87")),
        ("ABYSS_RIFT_0", lambda: make_water_tile("#450a2c", "#240417", "#e879f9", 0)),
        ("ABYSS_RIFT_1", lambda: make_water_tile("#450a2c", "#240417", "#e879f9", 1)),
        ("ABYSS_RIFT_2", lambda: make_water_tile("#450a2c", "#240417", "#e879f9", 2)),
        ("CITADEL_SPIRE_TOP", lambda: make_pillar_tile(True)),
        # Shared
        ("GATE_STONE", lambda: make_noise_tile("#9ca3af", "#d1d5db", "#6b7280", 75, "flagstone")),
        ("FLOWERS_GOLD", lambda: make_noise_tile("#4b7d3b", "#5c9447", "#3b652d", 76, "wildflower", "#f59e0b")),
        ("ICE_SHELF", lambda: make_noise_tile("#b9d5e9", "#c8e1f2", "#a8c8df", 77, "drift")),
    ]

    rows = (len(specs) + TILE_COLS - 1) // TILE_COLS
    sheet = Image.new("RGBA", (TILE_COLS * 16, rows * 16), (0, 0, 0, 0))
    tile_ids: dict[str, int] = {}
    for idx0, (name, fn) in enumerate(specs):
        tid = idx0 + 1  # 1-based!
        tile_ids[name] = tid
        tx = (idx0 % TILE_COLS) * 16
        ty = (idx0 // TILE_COLS) * 16
        tile_img = fn()
        sheet.paste(tile_img, (tx, ty))

    sheet.save(OUT / "tilesheet.png")

    high_tiles = [
        tile_ids["PINE_CANOPY"],
        tile_ids["SNOW_PINE_CANOPY"],
        tile_ids["CAVE_ARCH_TOP"],
        tile_ids["RUBY_PILLAR_TOP"],
        tile_ids["DEAD_TREE_TOP"],
        tile_ids["CITADEL_SPIRE_TOP"],
    ]
    animated_tiles = {
        str(tile_ids["RED_MIST_0"]): {"l": 3, "d": 260},
        str(tile_ids["MANA_CRYSTAL_0"]): {"l": 3, "d": 220},
        str(tile_ids["LAKE_WATER_0"]): {"l": 3, "d": 280},
        str(tile_ids["SEA_WAVE_0"]): {"l": 3, "d": 260},
        str(tile_ids["GLASS_GLOW_0"]): {"l": 2, "d": 320},
        str(tile_ids["BOG_WATER_0"]): {"l": 3, "d": 280},
        str(tile_ids["STAR_RUNE_0"]): {"l": 3, "d": 240},
        str(tile_ids["ABYSS_RIFT_0"]): {"l": 3, "d": 220},
    }
    manifest = {
        "tileSize": 16,
        "columns": TILE_COLS,
        "tiles": tile_ids,
        "high": high_tiles,
        "animated": animated_tiles,
    }
    (OUT / "tileset_manifest.json").write_text(json.dumps(manifest, indent=2), "utf-8")
    return manifest


# =============================================================================
# 2. LANDMARK BUILDINGS (21) & BIOME PROPS (9)
# =============================================================================
def draw_pixel_building(
    w: int,
    h: int,
    wall_hex: str,
    wall_sh_hex: str,
    roof_hex: str,
    roof_hi_hex: str,
    trim_hex: str,
    win_hex: str,
    style: str = "cottage",
) -> Image.Image:
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    wall = hex_rgba(wall_hex)
    wsh = hex_rgba(wall_sh_hex)
    roof = hex_rgba(roof_hex)
    rhi = hex_rgba(roof_hi_hex)
    trim = hex_rgba(trim_hex)
    win = hex_rgba(win_hex)
    dark = hex_rgba("#1b151a")

    roof_h = int(h * 0.48)
    body_top = roof_h - 4
    body_bot = h - 4
    mx = w // 2

    if style in ("cottage", "inn", "smithy", "barn", "lakehut", "marshhut", "ferry"):
        # Stone plinth
        px_rect(d, 6, body_bot - 6, w - 12, 6, wsh)
        # Walls
        px_rect(d, 8, body_top, w - 16, body_bot - body_top - 4, wall)
        px_rect(d, 8, body_top, 5, body_bot - body_top - 4, wsh)
        # Timber beams
        for bx in range(10, w - 10, 14):
            px_rect(d, bx, body_top, 2, body_bot - body_top - 4, trim)
        # Pitched roof
        for ry in range(0, roof_h):
            inset = max(2, int((roof_h - ry) * (w * 0.34 / roof_h)))
            col = rhi if ry % 4 == 0 else roof
            d.line([inset, ry + 2, w - 1 - inset, ry + 2], fill=col)
        d.line([2, roof_h + 2, w - 3, roof_h + 2], fill=trim, width=2)
        # Chimney
        if style in ("cottage", "inn", "smithy"):
            px_rect(d, w - 18, 4, 8, 16, wsh)
            px_rect(d, w - 19, 3, 10, 3, trim)
        # Door
        dw, dh = 12, 16
        px_rect(d, mx - dw // 2, body_bot - dh, dw, dh, trim)
        px_rect(d, mx - dw // 2 + 2, body_bot - dh + 2, dw - 4, dh - 2, dark)
        d.point((mx + 2, body_bot - 7), fill=win)
        # Windows
        for wx in (14, w - 24):
            if abs(wx - mx) > 10:
                px_rect(d, wx, body_top + 8, 8, 8, trim)
                px_rect(d, wx + 1, body_top + 9, 6, 6, win)
    elif style in ("keep", "tower", "fort", "castellum", "grotto", "hall", "isle"):
        # Fortress / Sanctum towers
        px_rect(d, 6, 18, w - 12, body_bot - 18, wall)
        px_rect(d, 6, 18, 6, body_bot - 18, wsh)
        # Side turrets
        px_rect(d, 4, 8, 16, body_bot - 8, wsh)
        px_rect(d, w - 20, 8, 16, body_bot - 8, wall)
        # Battlements
        for bx in range(4, w - 6, 8):
            px_rect(d, bx, 4, 5, 6, roof)
            px_rect(d, bx, 4, 5, 2, rhi)
        # Center spire / archway
        px_rect(d, mx - 12, 10, 24, 12, roof)
        d.polygon([(mx, 2), (mx + 14, 14), (mx - 14, 14)], fill=rhi)
        px_rect(d, mx - 9, body_bot - 20, 18, 20, dark)
        d.arc([mx - 9, body_bot - 26, mx + 9, body_bot - 12], 180, 360, fill=trim, width=2)
        for wx in (10, w - 16, mx - 3):
            px_rect(d, wx, 24, 5, 9, win)
    else:
        # Grand Palace / Shrine / Red Glass Court / Citadel / Portal
        px_rect(d, 8, 20, w - 16, body_bot - 20, wall)
        px_rect(d, 4, body_bot - 8, w - 8, 8, wsh)
        # Grand central dome / spire
        d.polygon([(mx, 2), (mx + 20, 24), (mx - 20, 24)], fill=roof)
        d.polygon([(mx, 4), (mx + 12, 22), (mx - 12, 22)], fill=rhi)
        # Side spires
        for sx in (12, w - 12):
            d.polygon([(sx, 8), (sx + 8, 24), (sx - 8, 24)], fill=roof)
        # Stained glass tall lancet windows
        for wx in (14, mx - 4, w - 22):
            px_rect(d, wx, 28, 8, 16, trim)
            px_rect(d, wx + 1, 29, 6, 14, win)
        # Grand portal arch
        px_rect(d, mx - 10, body_bot - 20, 20, 20, trim)
        px_rect(d, mx - 8, body_bot - 18, 16, 18, dark)
        px_rect(d, mx - 4, body_bot - 14, 8, 14, win)

    if style in ("palace", "keep", "tower", "fort", "castellum", "grotto", "hall", "isle"):
        for cx_col in range(12, w - 12, 18):
            if abs(cx_col - mx) < 13:
                continue
            d.line([cx_col, 24, cx_col, body_bot - 8], fill=wsh, width=2)
            d.line([cx_col + 2, 24, cx_col + 2, body_bot - 8], fill=rhi, width=1)
        d.ellipse([mx - 6, 16, mx + 6, 26], fill=win, outline=trim, width=1)

    return add_pixel_outline(img)


def draw_story_landmark(key: str, w: int, h: int, *colors: str) -> Image.Image:
    """Original pixel silhouettes guided by webtoon-v2/en EP01, EP06, EP19, EP26 and EP27."""
    img = Image.new("RGBA", (w, h))
    d = ImageDraw.Draw(img)
    wall, shade, roof, light, trim, glass = colors
    ink = "#24202a"
    m, b = w // 2, h - 5

    def box(x0, y0, x1, y1, color):
        d.rectangle((x0, y0, x1, y1), fill=color)

    def poly(points, color, edge=None):
        d.polygon(points, fill=color, outline=edge)

    def arch(x, y, half, bottom, color):
        poly([(x, y), (x + half, y + half), (x + half, bottom),
              (x - half, bottom), (x - half, y + half)], color)

    def steps(x, half, color, edge):
        for i in range(3):
            y = b - 8 + i * 3
            box(x - half - i * 3, y, x + half + i * 3, y + 2, edge)
            d.line((x - half - i * 3, y, x + half + i * 3, y), fill=color)

    if key == "ch3_grotto":
        # Uneven rock shelves over a wide, recessed mouth. Crystals sit at its feet.
        poly([(3, b - 7), (8, b - 22), (14, b - 25), (19, b - 39), (30, b - 45),
              (41, b - 43), (49, b - 48), (62, b - 43), (66, b - 35), (76, b - 31),
              (80, b - 21), (84, b - 9), (79, b - 2), (65, b), (27, b), (11, b - 2)], shade)
        poly([(9, b - 22), (19, b - 39), (30, b - 45), (41, b - 43), (49, b - 48),
              (62, b - 43), (66, b - 35), (76, b - 31), (71, b - 23), (59, b - 31),
              (47, b - 34), (33, b - 30), (23, b - 23)], wall)
        poly([(21, b - 37), (30, b - 43), (41, b - 41), (50, b - 46), (60, b - 42),
              (48, b - 40), (40, b - 36), (31, b - 37), (27, b - 32)], light)
        poly([(19, b - 7), (22, b - 23), (31, b - 32), (43, b - 36), (55, b - 33),
              (65, b - 27), (70, b - 12), (67, b - 4), (28, b - 3)], roof)
        poly([(24, b - 8), (28, b - 22), (35, b - 29), (44, b - 31), (55, b - 28),
              (63, b - 21), (66, b - 9), (57, b - 6), (34, b - 6)], "#131622")
        poly([(26, b - 5), (36, b - 11), (55, b - 12), (68, b - 5), (61, b), (33, b)], wall)
        d.line([(30, b - 5), (42, b - 7), (53, b - 7), (59, b - 5)], fill=light)
        for x, y, r, rise in ((13, b - 10, 4, 12), (18, b - 6, 5, 20), (73, b - 9, 5, 16), (79, b - 6, 3, 10)):
            poly([(x - r, y), (x - r, y - rise // 2), (x - 1, y - rise),
                  (x + r, y - rise // 2), (x + r - 1, y + 1)], trim, shade)
            poly([(x - 1, y - rise + 2), (x - 3, y - rise // 2), (x, y - 2)], glass)
        for x, y in ((12, b - 4), (23, b - 2), (66, b - 3), (75, b - 1)):
            d.line((x, y, x + 3, y - 1), fill=light)
    elif key == "ch3_hall":
        # Squared-off roof and four carved supports frame an altar in shadow.
        poly([(7, 24), (19, 12), (68, 12), (80, 24), (81, b - 5),
              (72, b), (15, b), (6, b - 5)], shade)
        poly([(7, 24), (19, 12), (68, 12), (80, 24)], wall)
        d.line([(10, 23), (20, 14), (66, 14), (76, 23)], fill=light)
        d.line([(29, 15), (27, 18), (28, 19), (25, 23)], fill=shade)
        d.line([(57, 15), (59, 18), (57, 20), (59, 22)], fill=shade)
        box(10, 25, 77, 31, roof)
        d.line((10, 25, 77, 25), fill=light)
        poly([(31, 34), (56, 34), (59, b - 11), (28, b - 11)], "#171522")
        poly([(32, b - 22), (38, b - 27), (49, b - 27), (55, b - 22),
              (53, b - 15), (34, b - 15)], roof)
        d.line((33, b - 22, 54, b - 22), fill=light)
        poly([(m, b - 36), (m + 4, b - 31), (m, b - 26), (m - 4, b - 31)], trim)
        d.line((m, b - 34, m - 2, b - 31), fill=glass)
        for x, y in ((17, 32), (30, 35), (57, 35), (70, 32)):
            box(x - 4, y, x + 4, b - 9, roof)
            box(x - 3, y + 4, x - 1, b - 13, wall)
            box(x - 5, y, x + 5, y + 3, wall)
            box(x - 5, b - 13, x + 5, b - 9, wall)
            d.line((x - 4, y, x + 3, y), fill=light)
            d.line((x - 5, b - 13, x + 3, b - 13), fill=light)
        steps(m, 25, wall, roof)
    elif key == "ch4_isle":
        # Sky Altar: exposed jade facets above a pale stone bridge and dais.
        for x, y, r, end in ((22, 27, 13, b - 16), (w - 22, 20, 11, b - 16), (m, 2, 16, b - 18)):
            poly([(x, y), (x + r, y + r + 7), (x + r - 3, end), (x - r + 2, end), (x - r, y + r + 8)], "#25826e", "#194e50")
            poly([(x, y + 1), (x + 4, end), (x - r + 3, end), (x - r + 1, y + r + 8)], "#62c5a4")
            d.line((x, y + 3, x - 4, y + r + 17), fill="#c5f9d9", width=2)
        poly([(5, b - 19), (23, b - 28), (w - 24, b - 28), (w - 6, b - 19), (w - 11, b - 3), (10, b - 3)], "#6a8791", "#384f63")
        poly([(6, b - 19), (23, b - 28), (w - 24, b - 28), (w - 7, b - 19), (w - 18, b - 13), (17, b - 13)], "#e1dbc5")
        d.ellipse((m - 12, b - 27, m + 12, b - 16), fill="#9bb4ad", outline="#55777e")
        d.ellipse((m - 5, b - 25, m + 5, b - 18), fill="#caf3d3")
        for x in (17, w - 18):
            box(x - 4, b - 31, x + 4, b - 17, "#9bbcc2")
            box(x - 5, b - 33, x + 5, b - 30, "#e6e5d1")
        steps(m, 13, "#e1dbc5", "#829b9d")
    elif key in ("ch1_shrine", "ch6_court", "ch6_palace"):
        frozen = key == "ch1_shrine"
        court = key == "ch6_court"
        stone, flank, cap, gleam = (("#869fb3", "#47627b", "#52778c", "#d6eef3") if frozen
                                     else ("#453441", "#2c2535", "#5b2940", "#bd6572"))
        gilt = "#bbd6de" if frozen else "#d5a16a"
        box(8, 36, w - 9, b - 3, flank)
        for x, y, r in ((18, 22 if court else 16, 13), (w - 19, 15 if court else 23, 13), (m, 7 if court else 2, 22 if court else 17)):
            eave = y + r + 10
            box(x - r + 3, eave, x + r - 3, b - 4, stone)
            box(x + r - 7, eave, x + r - 3, b - 4, flank)
            poly([(x, y), (x + 4, y + r), (x + r, eave), (x - r, eave), (x - 4, y + r)], cap, ink)
            poly([(x, y + 3), (x - 3, y + r), (x - r + 3, eave - 2), (x - 1, eave - 5)], gleam)
            d.line((x - r + 1, eave, x + r - 1, eave), fill=gilt)
            for yy in range(eave + 5, b - 6, 11):
                d.line((x - r + 4, yy, x - r + 9, yy), fill=flank)
            if x != m or not court:
                wy = eave + 5
                arch(x, wy, 5, wy + 13, ink)
                arch(x, wy + 2, 3, wy + 11, "#dc7790" if not frozen else "#b8f1f4")
                d.line((x, wy + 4, x, wy + 11), fill=ink)
        gate_w = 14 if court else 9
        gate_top = b - (36 if court else 25)
        arch(m, gate_top, gate_w, b - 5, gilt)
        arch(m, gate_top + 4, gate_w - 3, b - 5, "#7e4b40" if court else ink)
        if court:
            sy = gate_top + 18
            for dx, dy in ((0, -9), (0, 9), (-8, 0), (8, 0), (-6, -6), (6, -6), (-6, 6), (6, 6)):
                d.line((m, sy, m + dx, sy + dy), fill=gilt)
            d.ellipse((m - 4, sy - 4, m + 4, sy + 4), fill="#ffe29a")
        elif frozen:
            poly([(m, gate_top + 8), (m + 4, gate_top + 14), (m, gate_top + 20), (m - 4, gate_top + 14)], "#8ce0ed")
        else:
            for x in (m - 25, m + 25):
                poly([(x - 3, b - 25), (x + 3, b - 25), (x + 3, b - 12), (x, b - 9), (x - 3, b - 12)], "#a34357")
        steps(m, gate_w + 1, gilt, stone)
    else:
        # Distinct roof profiles (gable, gambrel, lean-to and ferry canopy).
        snow = key.startswith("ch1_")
        smith = key == "ch1_smithy"
        inn = key == "ch1_inn"
        barn = key == "ch0_barn"
        ferry = key == "ch4_ferry"
        lake = key == "ch4_lakehut"
        e = int(h * (0.49 if inn else 0.58))
        r = m - (12 if smith else 14 if key == "ch0_cabin" else 8)
        box(9, e - 1, w - 11, b - (5 if lake or ferry else 1), wall)
        poly([(r + 7, e), (w - 11, e), (w - 11, b - 3), (r + 7, b - 3)], shade)
        if snow or key == "ch0_cabin":
            chimney = w - (22 if smith else 28)
            box(chimney, 8 if smith else 12, chimney + 8, e, shade)
            box(chimney - 1, 7 if smith else 11, chimney + 10, 10 if smith else 14, "#b1c5ce" if snow else trim)
        peak = 8 if inn else 12
        if barn:
            poly([(4, e), (12, e - 18), (m - 13, 10), (m + 13, 10), (w - 13, e - 18), (w - 5, e)], roof, ink)
            poly([(m - 13, 10), (m + 13, 10), (w - 13, e - 18), (12, e - 18)], light)
        elif smith or ferry:
            poly([(4, e), (18, e - 15), (w - 19, e - 15), (w - 5, e)], "#a8c2d2" if snow else roof, ink)
            d.line((19, e - 14, w - 20, e - 14), fill="#e5f1f5" if snow else light, width=2)
        else:
            poly([(4, e), (r, peak), (w - 21, peak + 4), (w - 5, e), (r + 17, e)], "#506c83" if snow else roof, ink)
            poly([(r, peak), (w - 21, peak + 4), (w - 6, e - 2), (r + 17, e - 2)], "#bccfdb" if snow else light)
            if inn:
                d.line([(6, e - 1), (r, peak + 1), (r + 16, e - 1)], fill="#e7f3f8", width=2)
                arch(r - 1, e - 14, 3, e - 5, ink)
                box(r - 2, e - 10, r, e - 7, glass)
            d.line((r + 2, peak + 2, w - 22, peak + 6), fill="#f1f8f8" if snow else lerp_rgba(hex_rgba(light), hex_rgba("#fff0b8"), .3), width=2)
            for i in (1, 2):
                y = peak + (e - peak) * i // 3
                d.line((r + 17 * i // 3 + 3, y, w - 23 + 14 * i // 3, y + 3), fill="#91adbf" if snow else roof)
        if snow:
            d.line([(5, e), (18, e), (21, e + 2), (29, e), (w - 6, e)], fill="#eef7fa", width=2)
            for x in (14, w - 18):
                d.line((x, e + 1, x, e + 4), fill="#c6e2ee")
        else:
            d.line((5, e, w - 6, e), fill=trim, width=2)
        floor = b - (5 if lake or ferry else 1)
        for y in range(e + 5, floor, 5):
            d.line((10, y, w - 12, y), fill=lerp_rgba(hex_rgba(wall), hex_rgba(shade), .6))
        for x in (9, w - 13):
            box(x, e + 2, x + 2, b - 1, trim)
        dw = 10 if barn or smith else 6
        arch(r, floor - 16, dw + 1, floor, trim)
        arch(r, floor - 13, dw - 1, floor, ink)
        if barn:
            box(r - 8, floor - 9, r + 8, floor, shade)
            d.line((r - 8, floor - 9, r + 8, floor), fill=trim, width=2)
            d.line((r + 8, floor - 9, r - 8, floor), fill=trim, width=2)
        elif smith:
            arch(r - 2, floor - 11, 5, floor - 1, "#c7613e")
            poly([(r - 5, floor - 1), (r - 4, floor - 6), (r - 2, floor - 4), (r, floor - 9), (r + 2, floor - 1)], "#ffd084")
        elif not ferry:
            d.point((r + 3, floor - 5), fill=glass)
        for x in (w - 23, w - 36) if inn else (w - 24,):
            y = e + 6
            box(x - 5, y, x + 5, y + 9, ink)
            box(x - 3, y + 2, x + 3, y + 7, glass)
            d.line((x, y + 2, x, y + 7), fill=trim)
            d.line((x - 3, y + 4, x + 3, y + 4), fill=trim)
        if ferry:
            box(13, floor - 9, 24, floor - 2, ink)
            d.line((19, floor - 16, 19, floor - 8), fill="#b7dae3")
            poly([(20, floor - 16), (28, floor - 10), (20, floor - 10)], "#dce9db")
        if lake or ferry:
            box(7, floor, w - 8, floor + 3, trim)
            d.line((8, floor, w - 9, floor), fill=wall)
        if lake or ferry:
            steps(r, dw - 2, wall, trim)
        else:
            d.line((r - dw, b, r + dw, b), fill=shade, width=2)

    return add_pixel_outline(img, hex_rgba(ink))


def build_buildings_and_props() -> dict:
    b_specs = {
        "ch0_cabin": (80, 68, "#a6754b", "#7a512e", "#b45309", "#d97706", "#451a03", "#fde047", "cottage"),
        "ch0_cottage": (64, 60, "#d6ccb8", "#a89c84", "#9a3412", "#c2410c", "#5c3a21", "#fef08a", "cottage"),
        "ch0_barn": (76, 64, "#991b1b", "#7f1d1d", "#78350f", "#92400e", "#d6ccb8", "#fde047", "barn"),
        "ch1_shrine": (96, 84, "#e2e8f0", "#94a3b8", "#38bdf8", "#e0f2fe", "#1e3a8a", "#bae6fd", "palace"),
        "ch1_inn": (78, 72, "#cbd5e1", "#64748b", "#1e40af", "#60a5fa", "#475569", "#fef08a", "inn"),
        "ch1_smithy": (72, 60, "#64748b", "#475569", "#334155", "#cbd5e1", "#1e293b", "#fb923c", "smithy"),
        "ch2_keep": (84, 76, "#9a3412", "#7c2d12", "#7f1d1d", "#b91c1c", "#451a03", "#fdba74", "keep"),
        "ch2_tower": (80, 82, "#7c2d12", "#431407", "#991b1b", "#ef4444", "#292524", "#fde047", "tower"),
        "ch3_grotto": (88, 78, "#4d5c6c", "#303746", "#414b59", "#647789", "#426675", "#82b1ba", "grotto"),
        "ch3_hall": (88, 74, "#525064", "#2c2939", "#373446", "#726c84", "#786589", "#b39abb", "hall"),
        "ch4_lakehut": (80, 66, "#b48a5a", "#855e36", "#0d9488", "#2dd4bf", "#451a03", "#fef08a", "lakehut"),
        "ch4_isle": (88, 80, "#cbd5e1", "#64748b", "#0f766e", "#5eead4", "#1e293b", "#a7f3d0", "isle"),
        "ch4_ferry": (84, 64, "#92400e", "#78350f", "#0369a1", "#38bdf8", "#451a03", "#fef08a", "ferry"),
        "ch5_fort": (96, 76, "#475569", "#334155", "#1e293b", "#64748b", "#0f172a", "#38bdf8", "fort"),
        "ch5_castellum": (88, 84, "#334155", "#1e293b", "#475569", "#94a3b8", "#0f172a", "#facc15", "castellum"),
        "ch6_court": (92, 92, "#3b0722", "#240314", "#991b1b", "#ef4444", "#facc15", "#f87171", "palace"),
        "ch6_palace": (96, 88, "#450a28", "#2b0518", "#b91c1c", "#f87171", "#eab308", "#fde047", "palace"),
        "ch7_marshhut": (76, 72, "#4d5e3a", "#364228", "#166534", "#4ade80", "#292524", "#bef264", "marshhut"),
        "ch7_temple": (88, 84, "#3f4f2e", "#28331c", "#15803d", "#84cc16", "#1c1917", "#d9f99d", "palace"),
        "ch8_citadel": (96, 90, "#1e1b4b", "#0f0a29", "#581c87", "#a855f7", "#facc15", "#e879f9", "palace"),
        "ch8_portal": (84, 84, "#312e81", "#1e1b4b", "#7e22ce", "#c084fc", "#fde047", "#38bdf8", "palace"),
    }
    meta: dict[str, dict[str, int]] = {}
    for key, (w, h, *args) in b_specs.items():
        if key[:3] in ("ch0", "ch1", "ch3", "ch4", "ch6"):
            img = draw_story_landmark(key, w, h, *args[:-1])
        else:
            img = draw_pixel_building(w, h, *args)
        img.save(OUT / "buildings" / f"{key}.png")
        meta[key] = {"w": w, "h": h}
    (OUT / "buildings_meta.json").write_text(json.dumps(meta, indent=2), "utf-8")

    # Props (trees, lamp, windmill, petals)
    def make_prop_tree(c1: str, c2: str, c3: str, bark: str, shape: str) -> Image.Image:
        img = Image.new("RGBA", (32, 44))
        d = ImageDraw.Draw(img)
        d.polygon([(14, 20), (18, 20), (18, 36), (21, 41), (16, 40), (11, 41), (14, 36)], fill=bark)
        if shape in ("pine", "leaning_pine"):
            leaning = shape == "leaning_pine"
            for x, y, r in reversed(((13 if leaning else 16, 2, 7), (14 if leaning else 16, 10, 10),
                                     (15 if leaning else 16, 19 if leaning else 17, 12))):
                d.polygon([(x, y), (x + r - 2, y + 11), (x + r, y + 14), (x + 4, y + 14),
                           (x + 1, y + 12), (x - 5, y + 16), (x - r, y + 15), (x - r + 3, y + 11)], fill=c1)
                d.polygon([(x, y + 1), (x + 5, y + 9), (x + 1, y + 8),
                           (x - 4, y + 12), (x - r + 2, y + 12)], fill=c2)
                d.line([(x, y + 2), (x - 3, y + 8), (x - 5, y + 9)], fill=c3, width=2)
            d.line((15, 36, 14, 39), fill="#aa8264")
        elif shape == "birch":
            d.line([(16, 38), (16, 29), (22, 19)], fill=bark, width=3)
            d.line([(16, 30), (10, 23)], fill=bark, width=2)
            for yy in (31, 35, 39):
                d.line((15, yy, 17, yy), fill="#686576")
            for x, y, r in ((5, 13, 7), (12, 5, 8), (19, 12, 7), (10, 13, 8)):
                d.ellipse((x, y, x + r * 2, y + r * 2), fill=c1)
                d.ellipse((x + 1, y + 1, x + r * 2 - 3, y + r * 2 - 4), fill=c2)
                d.line((x + 4, y + 3, x + 7, y + 2), fill=c3)
        elif shape == "willow":
            d.line([(16, 35), (17, 24), (21, 17)], fill=bark, width=4)
            d.polygon([(3, 20), (5, 12), (12, 7), (22, 5), (28, 9), (30, 15), (29, 30),
                       (26, 27), (24, 34), (22, 27), (19, 30), (18, 22), (14, 21), (11, 27),
                       (10, 21), (6, 28)], fill=c1)
            d.polygon([(5, 18), (8, 12), (19, 7), (24, 7), (28, 11), (25, 22), (22, 16),
                       (17, 18), (13, 15), (8, 24)], fill=c2)
            for x, y in ((9, 13), (14, 11), (21, 10), (25, 12)):
                d.line([(x, y), (x + 2, y - 1), (x + 1, y + 4), (x, y + 8)], fill=c3)
        elif shape == "palm":
            d.polygon([(14, 41), (17, 29), (15, 20), (12, 13), (15, 11), (20, 22), (21, 30), (19, 41)], fill=bark)
            d.line([(16, 40), (19, 30), (16, 19)], fill="#b98b51")
            for tips in ([(14, 13), (7, 10), (2, 15), (4, 9), (9, 7)],
                         [(14, 13), (7, 15), (4, 22), (3, 17), (8, 10)],
                         [(14, 13), (12, 7), (7, 4), (14, 4), (18, 9)],
                         [(14, 13), (21, 5), (27, 7), (30, 12), (24, 9)],
                         [(14, 13), (22, 10), (29, 14), (30, 21), (24, 16), (20, 19)]):
                d.polygon(tips, fill=c1)
                d.line([tips[0], tips[1], tips[2]], fill=c2, width=2)
            d.point((14, 12), fill=c3)
        return add_pixel_outline(img)

    make_prop_tree("#284952", "#b7cfdf", "#f4fbff", "#634e46", "pine").save(OUT / "props" / "snowy_pine1.png")
    make_prop_tree("#304f61", "#9ebcd0", "#e5f5fd", "#4a3e39", "leaning_pine").save(OUT / "props" / "snowy_pine2.png")
    make_prop_tree("#224837", "#427c51", "#80a96a", "#60422d", "pine").save(OUT / "props" / "pine.png")
    make_prop_tree("#355f54", "#65967d", "#b7c494", "#e0dccc", "birch").save(OUT / "props" / "birch.png")
    make_prop_tree("#226451", "#63ad7b", "#bacc83", "#7c5837", "palm").save(OUT / "props" / "palm_tree.png")
    make_prop_tree("#265752", "#4f9677", "#8fc2a2", "#5c4d42", "willow").save(OUT / "props" / "willow.png")

    # Street lamp
    lamp = Image.new("RGBA", (20, 36), (0, 0, 0, 0))
    d = ImageDraw.Draw(lamp)
    px_rect(d, 8, 12, 4, 22, hex_rgba("#334155"))
    px_rect(d, 6, 31, 8, 4, hex_rgba("#1e293b"))
    px_rect(d, 5, 4, 10, 8, hex_rgba("#fef08a"))
    px_rect(d, 4, 2, 12, 3, hex_rgba("#0f172a"))
    add_pixel_outline(lamp).save(OUT / "props" / "street_lamp.png")

    # Windmill
    wm = Image.new("RGBA", (48, 56), (0, 0, 0, 0))
    d = ImageDraw.Draw(wm)
    d.polygon([(14, 54), (18, 16), (30, 16), (34, 54)], fill=hex_rgba("#e2e8f0"), outline=hex_rgba("#1e293b"))
    d.polygon([(24, 6), (33, 18), (15, 18)], fill=hex_rgba("#b91c1c"))
    px_rect(d, 21, 40, 6, 14, hex_rgba("#78350f"))
    # Sails
    for ax, ay in ((-16, -16), (16, 16), (-16, 16), (16, -16)):
        d.line([24, 20, 24 + ax, 20 + ay], fill=hex_rgba("#92400e"), width=3)
        d.line([24 + ax // 3, 20 + ay // 3, 24 + ax, 20 + ay], fill=hex_rgba("#fef9c3"), width=5)
    add_pixel_outline(wm).save(OUT / "props" / "windmill.png")

    # Petals
    pet = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
    d = ImageDraw.Draw(pet)
    for px0, py0, col in ((4, 5, "#fbcfe8"), (14, 4, "#f9a8d4"), (8, 14, "#fef08a"), (17, 16, "#fbcfe8"), (11, 9, "#f472b6")):
        px_rect(d, px0, py0, 3, 2, hex_rgba(col, 220))
    pet.save(OUT / "props" / "petals.png")

    return meta


# =============================================================================
# 3. CHARACTERS, COMPANIONS, WEAPONS, NPCS & MOBS/BOSSES SPRITESHEETS
# =============================================================================
def build_all_sprites() -> dict:
    bundle = build_actor_sheets(OUT / "sprites")

    # Core entity metadata entries
    bundle["chest"] = {"id": "chest", "width": 16, "height": 16, "animations": {"idle_down": {"length": 1, "row": 0}}, "offset_x": 0, "offset_y": 0}
    bundle["shadow16"] = {"id": "shadow16", "width": 16, "height": 16, "animations": {"idle_down": {"length": 1, "row": 0}}, "offset_x": 0, "offset_y": 0}
    bundle["death"] = {"id": "death", "width": 24, "height": 24, "animations": {"death": {"length": 6, "row": 0}}, "offset_x": -4, "offset_y": -4}
    bundle["sparks"] = {"id": "sparks", "width": 16, "height": 16, "animations": {"idle": {"length": 6, "row": 0}}, "offset_x": 0, "offset_y": 0}
    bundle["target"] = {"id": "target", "width": 16, "height": 16, "animations": {"move": {"length": 4, "row": 0}, "atk": {"length": 4, "row": 1}}, "offset_x": 0, "offset_y": 0}

    return bundle


# =============================================================================
# 4. SKILL VFX, ITEMS, CORE VFX & WOOD UI BACKDROP
# =============================================================================
def build_vfx_and_items(bundle: dict) -> None:
    # 4.1 Skill VFX
    pixelfx_meta: dict[str, dict] = {}

    # Celia Gust (8 frames, 64x64)
    gust = Image.new("RGBA", (64 * 8, 64), (0, 0, 0, 0))
    for i in range(8):
        fr = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
        d = ImageDraw.Draw(fr)
        t = i / 7.0
        rings = 4
        for r_i in range(rings):
            y = 50 - r_i * 11 - int(t * 6)
            rx = 8 + r_i * 5 + int(math.sin(t * math.pi) * 6)
            col = hex_rgba("#6ee7b7" if r_i % 2 == 0 else "#a7f3d0", int(230 * (1 - t * 0.55)))
            d.arc([32 - rx, y - 5, 32 + rx, y + 5], (i * 55 + r_i * 40) % 360, (i * 55 + r_i * 40 + 230) % 360, fill=col, width=3)
        gust.paste(fr, (i * 64, 0))
    gust.save(OUT / "vfx" / "celia_gust.png")
    pixelfx_meta["celia_gust"] = {"id": "celia_gust", "frameWidth": 64, "frameHeight": 64, "frames": 8, "columns": 8, "fps": 18, "pivot": [32, 46]}

    # Ignis Flame (8 frames, 64x64)
    flame = Image.new("RGBA", (64 * 8, 64), (0, 0, 0, 0))
    for i in range(8):
        fr = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
        d = ImageDraw.Draw(fr)
        t = i / 7.0
        rad = int(10 + math.sin(t * math.pi) * 18)
        alpha = int(245 * (1 - t * 0.45))
        d.ellipse([32 - rad, 44 - rad * 1.4, 32 + rad, 48], fill=hex_rgba("#dc2626", alpha))
        d.ellipse([32 - rad * 0.65, 44 - rad, 32 + rad * 0.65, 46], fill=hex_rgba("#fb923c", alpha))
        d.ellipse([32 - rad * 0.35, 44 - rad * 0.6, 32 + rad * 0.35, 45], fill=hex_rgba("#fef08a", alpha))
        flame.paste(fr, (i * 64, 0))
    flame.save(OUT / "vfx" / "ignis_flame.png")
    pixelfx_meta["ignis_flame"] = {"id": "ignis_flame", "frameWidth": 64, "frameHeight": 64, "frames": 8, "columns": 8, "fps": 18, "pivot": [32, 46]}

    # Grimli Rune Axe Shockwave (8 frames, 64x64)
    axe_fx = Image.new("RGBA", (64 * 8, 64), (0, 0, 0, 0))
    for i in range(8):
        fr = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
        d = ImageDraw.Draw(fr)
        t = i / 7.0
        rad = int(8 + t * 22)
        alpha = int(245 * (1 - t * 0.6))
        d.ellipse([32 - rad, 44 - rad // 2, 32 + rad, 44 + rad // 2], outline=hex_rgba("#facc15", alpha), width=4)
        d.polygon([(32, 44 - rad), (35, 44), (32, 44 + 4), (29, 44)], fill=hex_rgba("#fef08a", alpha))
        d.line([32 - rad, 44, 32 + rad, 44], fill=hex_rgba("#f59e0b", alpha), width=2)
        axe_fx.paste(fr, (i * 64, 0))
    axe_fx.save(OUT / "vfx" / "grimli_axe.png")
    pixelfx_meta["grimli_axe"] = {"id": "grimli_axe", "frameWidth": 64, "frameHeight": 64, "frames": 8, "columns": 8, "fps": 18, "pivot": [32, 44]}

    # Kadan Star-Breathing Slash (6 frames, 48x48)
    slash = Image.new("RGBA", (48 * 6, 48), (0, 0, 0, 0))
    for i in range(6):
        fr = Image.new("RGBA", (48, 48), (0, 0, 0, 0))
        d = ImageDraw.Draw(fr)
        t = i / 5.0
        alpha = int(240 * (1 - t * 0.6))
        d.arc([6, 6, 42, 42], -50 + i * 25, 110 + i * 25, fill=hex_rgba("#fde047", alpha), width=4)
        d.arc([10, 10, 38, 38], -35 + i * 25, 95 + i * 25, fill=hex_rgba("#ffffff", alpha), width=2)
        slash.paste(fr, (i * 48, 0))
    slash.save(OUT / "vfx" / "kadan_slash.png")
    pixelfx_meta["kadan_slash"] = {"id": "kadan_slash", "frameWidth": 48, "frameHeight": 48, "frames": 6, "columns": 6, "fps": 20, "pivot": [24, 24]}
    (OUT / "pixelfx_meta.json").write_text(json.dumps(pixelfx_meta, indent=2), "utf-8")

    # 4.2 Core VFX sprites
    shad = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    ImageDraw.Draw(shad).ellipse([2, 5, 13, 12], fill=(0, 0, 0, 110))
    shad.save(OUT / "vfx" / "shadow16.png")

    sparks = Image.new("RGBA", (96, 16), (0, 0, 0, 0))
    for i in range(6):
        fr = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
        d = ImageDraw.Draw(fr)
        r = 2 + (i % 3) * 2
        d.line([8 - r, 8, 8 + r, 8], fill=hex_rgba("#fde047", 230))
        d.line([8, 8 - r, 8, 8 + r], fill=hex_rgba("#ffffff", 230))
        sparks.paste(fr, (i * 16, 0))
    sparks.save(OUT / "vfx" / "sparks.png")

    death = Image.new("RGBA", (144, 24), (0, 0, 0, 0))
    for i in range(6):
        fr = Image.new("RGBA", (24, 24), (0, 0, 0, 0))
        d = ImageDraw.Draw(fr)
        rad = 3 + i * 2
        a = max(40, 230 - i * 35)
        d.ellipse([12 - rad, 12 - rad, 12 + rad, 12 + rad], fill=hex_rgba("#cbd5e1", a))
        d.ellipse([12 - rad // 2, 12 - rad // 2, 12 + rad // 2, 12 + rad // 2], fill=hex_rgba("#f8fafc", a))
        death.paste(fr, (i * 24, 0))
    death.save(OUT / "vfx" / "death.png")

    target = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    ImageDraw.Draw(target).ellipse([2, 2, 13, 13], outline=hex_rgba("#fde047", 220), width=2)
    target.save(OUT / "vfx" / "target.png")

    chest = Image.new("RGBA", (32, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(chest)
    px_rect(d, 2, 4, 12, 10, hex_rgba("#92400e"))
    px_rect(d, 2, 4, 12, 4, hex_rgba("#b45309"))
    px_rect(d, 2, 7, 12, 2, hex_rgba("#facc15"))
    px_rect(d, 7, 6, 2, 4, hex_rgba("#fef08a"))
    # Frame 1 open
    px_rect(d, 18, 6, 12, 8, hex_rgba("#78350f"))
    px_rect(d, 18, 2, 12, 4, hex_rgba("#b45309"))
    px_rect(d, 20, 6, 8, 3, hex_rgba("#fde047"))
    add_pixel_outline(chest).save(OUT / "vfx" / "chest.png")

    qm = Image.new("RGBA", (32, 16), (0, 0, 0, 0))
    for i in range(2):
        fr = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
        d = ImageDraw.Draw(fr)
        oy = 1 if i == 1 else 0
        d.ellipse([2, 1 + oy, 13, 14 + oy], fill=hex_rgba("#f59e0b"), outline=hex_rgba("#231e19"))
        px_rect(d, 7, 3 + oy, 2, 6, hex_rgba("#ffffff"))
        px_rect(d, 7, 10 + oy, 2, 2, hex_rgba("#ffffff"))
        qm.paste(fr, (i * 16, 0))
    qm.save(OUT / "vfx" / "npc-quest-mark.png")

    qd = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(qd)
    d.ellipse([2, 2, 13, 13], fill=hex_rgba("#22c55e"), outline=hex_rgba("#231e19"))
    d.line([5, 8, 7, 10, 11, 5], fill=hex_rgba("#ffffff"), width=2)
    qd.save(OUT / "vfx" / "npc-quest-done.png")

    # 4.3 18 Item icons (96x16 = 6 frames of 16x16)
    item_specs = {
        "item-flask": ("potion", "#ef4444", "#fca5a5"),
        "item-burger": ("food", "#d97706", "#22c55e"),
        "item-cake": ("food", "#fbcfe8", "#ef4444"),
        "item-firepotion": ("potion", "#f59e0b", "#fef08a"),
        "item-sword1": ("sword", "#cbd5e1", "#78350f"),
        "item-sword2": ("sword", "#f8fafc", "#f59e0b"),
        "item-axe": ("axe", "#94a3b8", "#92400e"),
        "item-morningstar": ("mace", "#eab308", "#78350f"),
        "item-bluesword": ("sword", "#38bdf8", "#1e3a8a"),
        "item-redsword": ("sword", "#ef4444", "#7f1d1d"),
        "item-goldensword": ("sword", "#facc15", "#fef08a"),
        "item-clotharmor": ("armor", "#e2e8f0", "#38bdf8"),
        "item-leatherarmor": ("armor", "#92400e", "#f59e0b"),
        "item-mailarmor": ("armor", "#94a3b8", "#38bdf8"),
        "item-platearmor": ("armor", "#cbd5e1", "#facc15"),
        "item-redarmor": ("armor", "#b91c1c", "#facc15"),
        "item-goldenarmor": ("armor", "#eab308", "#fef08a"),
        "item-firefox": ("armor", "#f8fafc", "#f59e0b"),
    }
    for name, (itype, c1, c2) in item_specs.items():
        strip = Image.new("RGBA", (96, 16), (0, 0, 0, 0))
        icon = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
        d = ImageDraw.Draw(icon)
        if itype == "potion":
            px_rect(d, 6, 2, 4, 3, hex_rgba("#cbd5e1"))
            d.ellipse([4, 5, 11, 13], fill=hex_rgba(c1))
            px_rect(d, 6, 7, 2, 3, hex_rgba(c2))
        elif itype == "food":
            d.ellipse([3, 5, 12, 12], fill=hex_rgba(c1))
            px_rect(d, 4, 7, 8, 2, hex_rgba(c2))
        elif itype == "sword":
            d.line([4, 12, 12, 3], fill=hex_rgba(c1), width=2)
            d.line([3, 10, 6, 13], fill=hex_rgba(c2), width=2)
        elif itype == "axe":
            d.line([4, 13, 11, 4], fill=hex_rgba(c2), width=2)
            px_rect(d, 8, 3, 5, 5, hex_rgba(c1))
        elif itype == "mace":
            d.line([4, 12, 10, 6], fill=hex_rgba(c2), width=2)
            d.ellipse([8, 2, 13, 7], fill=hex_rgba(c1))
        else:
            px_rect(d, 4, 3, 8, 10, hex_rgba(c1))
            px_rect(d, 2, 3, 3, 4, hex_rgba(c1))
            px_rect(d, 11, 3, 3, 4, hex_rgba(c1))
            px_rect(d, 6, 5, 4, 6, hex_rgba(c2))
        icon = add_pixel_outline(icon)
        for fi in range(6):
            fr = icon.copy()
            if fi in (2, 3):
                ImageDraw.Draw(fr).point((4 + fi, 3), fill=(255, 255, 255, 220))
            strip.paste(fr, (fi * 16, 0))
        strip.save(OUT / "items" / f"{name}.png")
        bundle[name] = {"id": name, "width": 16, "height": 16, "animations": {"idle": {"length": 6, "row": 0}}, "offset_x": 0, "offset_y": 0}

    # 4.4 Wood plank backdrop (128x128)
    wood = Image.new("RGBA", (128, 128), hex_rgba("#4b2e19"))
    d = ImageDraw.Draw(wood)
    rng = random.Random(2026)
    for py in range(0, 128, 16):
        plank_col = hex_rgba("#59371e" if (py // 16) % 2 == 0 else "#4f301a")
        px_rect(d, 0, py, 128, 15, plank_col)
        d.line([0, py, 127, py], fill=hex_rgba("#6e4426"))
        d.line([0, py + 15, 127, py + 15], fill=hex_rgba("#2b190c"))
        joint = (py * 3 + 32) % 128
        d.line([joint, py, joint, py + 15], fill=hex_rgba("#2b190c"))
        for _ in range(18):
            gx = rng.randint(2, 120)
            gy = py + rng.randint(2, 13)
            d.line([gx, gy, gx + rng.randint(4, 12), gy], fill=hex_rgba("#3b2312"))
    wood.save(OUT / "ui" / "wood_plank.png")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--environment-only", action="store_true", help="only write terrain, buildings and props")
    args = parser.parse_args()
    manifest = build_tilesheet()
    bmeta = build_buildings_and_props()
    if args.environment_only:
        print(f"Generated SNSHero environment in {OUT}: {len(manifest['tiles'])} tiles, {len(bmeta)} buildings and props.")
        return
    bundle = build_all_sprites()
    build_vfx_and_items(bundle)
    (OUT / "sprites_bundle.json").write_text(json.dumps(bundle, indent=2), "utf-8")
    print(
        f"Generated SNSHero pixel-art assets in {OUT}: "
        f"{len(manifest['tiles'])} tiles, {len(bmeta)} buildings, {len(bundle)} sprites/items."
    )


if __name__ == "__main__":
    main()
