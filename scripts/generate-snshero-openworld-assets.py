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
"""
from __future__ import annotations

import json
import math
import random
from pathlib import Path
from PIL import Image, ImageDraw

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
    px = img.load()
    base = hex_rgba(base_hex)
    hi = hex_rgba(hi_hex)
    sh = hex_rgba(sh_hex)
    acc = hex_rgba(accent_hex)

    for y in range(16):
        for x in range(16):
            r = rng.random()
            if r < 0.16:
                px[x, y] = sh
            elif r > 0.85:
                px[x, y] = hi

    if motif == "grass_blades":
        for _ in range(5):
            gx, gy = rng.randint(1, 14), rng.randint(2, 14)
            px[gx, gy] = sh
            px[gx, gy - 1] = hi
    elif motif == "wildflower":
        for bx, by in ((4, 5), (11, 10), (7, 13)):
            px[bx, by] = acc
            px[bx + 1, by] = acc
            px[bx, by + 1] = sh
    elif motif == "clover":
        for bx, by in ((3, 4), (10, 6), (6, 12)):
            px[bx, by] = hi
            px[bx + 1, by] = hi
            px[bx, by + 1] = hi
    elif motif == "cobble":
        d = ImageDraw.Draw(img)
        for ry in (0, 8):
            off = 0 if ry == 0 else 4
            for rx in (-4 + off, 4 + off, 12 + off):
                d.rectangle([rx, ry, rx + 6, ry + 6], fill=base, outline=sh)
                d.line([rx + 1, ry + 1, rx + 5, ry + 1], fill=hi)
    elif motif == "flagstone":
        d = ImageDraw.Draw(img)
        d.rectangle([0, 0, 15, 15], fill=base)
        for rx, ry, rw, rh in ((0, 0, 8, 8), (8, 0, 8, 8), (0, 8, 5, 8), (5, 8, 11, 8)):
            d.rectangle([rx, ry, rx + rw - 1, ry + rh - 1], outline=sh)
            d.line([rx + 1, ry + 1, rx + rw - 2, ry + 1], fill=hi)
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
        d.rectangle([0, 0, 15, 15], fill=base)
        for y in range(0, 16, 4):
            for x in range(0, 16, 4):
                if (x + y) % 8 == 0:
                    d.point((x + 1, y + 1), fill=hi)
        # Subtle woven gold diamond motif in center
        d.polygon([(8, 5), (10, 8), (8, 11), (6, 8)], outline=acc)
        d.point((8, 8), fill=hi)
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
        d.ellipse([2, 2, 13, 14], fill=base, outline=sh)
        d.arc([3, 3, 12, 10], 190, 340, fill=hi)
    return img


def make_water_tile(c0: str, c1: str, c2: str, phase: int, seed: int) -> Image.Image:
    rng = random.Random(seed)
    img = Image.new("RGBA", (16, 16), hex_rgba(c0))
    px = img.load()
    dark = hex_rgba(c1)
    foam = hex_rgba(c2)
    for y in range(16):
        for x in range(16):
            v = math.sin((x + phase * 3) * 0.65 + y * 0.4)
            if v > 0.72:
                px[x, y] = foam
            elif v < -0.45 or rng.random() < 0.12:
                px[x, y] = dark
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
        t_col = hex_rgba("#4b3832" if dead else "#6b4423")
        t_hi = hex_rgba("#6d554d" if dead else "#8d5b32")
        px_rect(d, 5, 4, 6, 11, t_col)
        px_rect(d, 6, 4, 2, 11, t_hi)
        if not dead:
            fol = hex_rgba("#d8f0ff" if snow else "#2b6b3a")
            d.polygon([(1, 6), (8, 0), (14, 6)], fill=fol, outline=(20, 32, 22, 255))
        return img
    else:
        img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        if dead:
            col = hex_rgba("#382b2e")
            d.line([8, 15, 8, 5], fill=col, width=2)
            d.line([8, 9, 2, 3], fill=col, width=1)
            d.line([8, 8, 13, 2], fill=col, width=1)
            d.line([4, 5, 2, 8], fill=col, width=1)
        else:
            c_dark = hex_rgba("#1e4d2b" if not snow else "#2c5f4e")
            c_mid = hex_rgba("#2f7a44" if not snow else "#e2f3ff")
            c_hi = hex_rgba("#52a85f" if not snow else "#ffffff")
            d.polygon([(8, 1), (14, 13), (2, 13)], fill=c_dark, outline=(18, 24, 20, 255))
            d.polygon([(8, 2), (12, 10), (4, 10)], fill=c_mid)
            d.polygon([(8, 3), (10, 7), (6, 7)], fill=c_hi)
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
    if not top:
        img = make_noise_tile("#2a1622", "#3b2030", "#180b12", 60, motif="flagstone")
        d = ImageDraw.Draw(img)
        px_rect(d, 4, 2, 8, 13, hex_rgba("#7f1d1d"))
        px_rect(d, 5, 2, 2, 13, hex_rgba("#ef4444"))
        px_rect(d, 3, 12, 10, 3, hex_rgba("#eab308"))
        return img
    img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    px_rect(d, 3, 2, 10, 13, hex_rgba("#991b1b"))
    px_rect(d, 4, 3, 3, 11, hex_rgba("#f87171"))
    px_rect(d, 2, 1, 12, 3, hex_rgba("#facc15"))
    return img


def make_mist_tile(phase: int) -> Image.Image:
    img = make_noise_tile("#8b4a3a", "#a35b49", "#693427", 21 + phase)
    d = ImageDraw.Draw(img)
    off = phase * 3
    col = hex_rgba("#fca5a5", 170)
    x_a = (2 + off) % 10
    x_b = (8 - off) % 10
    px_rect(d, x_a, 4, 5, 3, col)
    px_rect(d, x_b, 10, 5, 3, col)
    return img


def make_glass_glow(phase: int) -> Image.Image:
    img = make_noise_tile("#3d1624", "#5c2034", "#240a14", 66)
    d = ImageDraw.Draw(img)
    c1 = hex_rgba("#ef4444" if phase == 0 else "#f87171")
    c2 = hex_rgba("#facc15" if phase == 0 else "#fde047")
    d.polygon([(8, 2), (13, 8), (8, 14), (3, 8)], fill=c1, outline=(24, 10, 16, 255))
    d.polygon([(8, 5), (10, 8), (8, 11), (6, 8)], fill=c2)
    return img


def build_tilesheet() -> dict:
    specs: list[tuple[str, callable]] = [
        ("VOID_ROCK", lambda: make_noise_tile("#181824", "#27273a", "#0c0c14", 1, "solid_wall", "#0f0f1a")),
        # Region 0: Kadan's Home & Yard
        ("GRASS_0", lambda: make_noise_tile("#4b7d3b", "#5c9447", "#3b652d", 2, "grass_blades")),
        ("GRASS_1", lambda: make_noise_tile("#487838", "#598f44", "#38602a", 3, "grass_blades")),
        ("GRASS_2", lambda: make_noise_tile("#4b7d3b", "#5c9447", "#3b652d", 4, "wildflower", "#fde047")),
        ("GRASS_3", lambda: make_noise_tile("#4d803c", "#60994a", "#3a632c", 5, "clover")),
        ("DIRT_PATH", lambda: make_noise_tile("#9e794c", "#b58d5b", "#82613b", 6)),
        ("YARD_DIRT", lambda: make_noise_tile("#8f6c43", "#a68052", "#755632", 7)),
        ("HEARTH_STONE", lambda: make_noise_tile("#8a8376", "#a39b8c", "#6b655a", 8, "flagstone")),
        ("WOOD_FENCE", lambda: make_noise_tile("#784b2a", "#9c643b", "#52321b", 9, "fence")),
        ("PINE_TRUNK", lambda: make_tree_tile("#4b7d3b", True, False)),
        ("PINE_CANOPY", lambda: make_tree_tile("#4b7d3b", False, False)),
        # Region 1: Elwin Village & Snowfield
        ("SNOW_0", lambda: make_noise_tile("#dcebf7", "#ffffff", "#b8d2e8", 12)),
        ("SNOW_1", lambda: make_noise_tile("#d4e5f4", "#f4faff", "#aec9e0", 13)),
        ("SNOW_2", lambda: make_noise_tile("#cce0f0", "#eef7ff", "#98b8d4", 14, "clover")),
        ("FROST_COBBLE", lambda: make_noise_tile("#94a3b8", "#cbd5e1", "#64748b", 15, "cobble")),
        ("ICE_ROCK", lambda: make_noise_tile("#7dd3fc", "#e0f2fe", "#0284c7", 16, "boulder", "#dcebf7")),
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
        ("CAVE_FLOOR_1", lambda: make_noise_tile("#23273b", "#303650", "#171a29", 27, "flagstone")),
        ("CAVE_RUNE_PATH", lambda: make_noise_tile("#343c5e", "#495480", "#222842", 28, "cobble")),
        ("CAVE_WALL", lambda: make_noise_tile("#171929", "#252940", "#0d0e18", 29, "solid_wall", "#090a12")),
        ("MANA_CRYSTAL_0", lambda: make_crystal_tile("#23273b", "#38bdf8", "#e0f2fe", 0)),
        ("MANA_CRYSTAL_1", lambda: make_crystal_tile("#23273b", "#38bdf8", "#e0f2fe", 1)),
        ("MANA_CRYSTAL_2", lambda: make_crystal_tile("#23273b", "#38bdf8", "#e0f2fe", 2)),
        ("CAVE_ARCH_TOP", lambda: make_tree_tile("#23273b", False, True)),
        # Region 4: Mist Lake & Wind Isle
        ("LAKE_GRASS_0", lambda: make_noise_tile("#3d8265", "#4fa17f", "#2c614b", 34, "grass_blades")),
        ("LAKE_GRASS_1", lambda: make_noise_tile("#448c6d", "#57ab87", "#326b52", 35, "wildflower", "#a7f3d0")),
        ("SAND_SHORE", lambda: make_noise_tile("#d9c28b", "#edd7a1", "#b89f69", 36)),
        ("WOOD_DOCK", lambda: make_noise_tile("#8a5a32", "#a87143", "#633e1f", 37, "planks")),
        ("LAKE_WATER_0", lambda: make_water_tile("#1d6f8a", "#145369", "#7dd3fc", 0, 38)),
        ("LAKE_WATER_1", lambda: make_water_tile("#1d6f8a", "#145369", "#7dd3fc", 1, 39)),
        ("LAKE_WATER_2", lambda: make_water_tile("#1d6f8a", "#145369", "#7dd3fc", 2, 40)),
        ("REED_WATER", lambda: make_water_tile("#1b637a", "#124759", "#34d399", 0, 41)),
        # Region 5: Deserted Isle Fort
        ("FORT_STONE_0", lambda: make_noise_tile("#566070", "#6c788a", "#3f4754", 42, "flagstone")),
        ("FORT_STONE_1", lambda: make_noise_tile("#4d5666", "#636e80", "#383f4d", 43)),
        ("FORT_ROAD", lambda: make_noise_tile("#7a8596", "#95a1b3", "#5a6373", 44, "cobble")),
        ("FORT_WALL", lambda: make_noise_tile("#343b47", "#485261", "#1e232b", 45, "solid_wall", "#151920")),
        ("SEA_WAVE_0", lambda: make_water_tile("#16466b", "#0f314d", "#60a5fa", 0, 46)),
        ("SEA_WAVE_1", lambda: make_water_tile("#16466b", "#0f314d", "#60a5fa", 1, 47)),
        ("SEA_WAVE_2", lambda: make_water_tile("#16466b", "#0f314d", "#60a5fa", 2, 48)),
        # Region 6: Lucian's Red Glass Court
        ("COURT_MARBLE_0", lambda: make_noise_tile("#331823", "#4a2232", "#1f0d15", 49, "flagstone")),
        ("COURT_MARBLE_1", lambda: make_noise_tile("#2a131c", "#3d1b29", "#190910", 50)),
        ("RUBY_CARPET", lambda: make_noise_tile("#991b1b", "#dc2626", "#5c0b0b", 51, "carpet", "#facc15")),
        ("GLASS_GLOW_0", lambda: make_glass_glow(0)),
        ("GLASS_GLOW_1", lambda: make_glass_glow(1)),
        ("COURT_WALL", lambda: make_noise_tile("#240c14", "#451424", "#120408", 54, "solid_wall", "#991b1b")),
        ("RUBY_PILLAR_BASE", lambda: make_pillar_tile(False)),
        ("RUBY_PILLAR_TOP", lambda: make_pillar_tile(True)),
        # Region 7: Black Marsh
        ("MARSH_MUD_0", lambda: make_noise_tile("#3b4a33", "#4c6142", "#293323", 57, "grass_blades")),
        ("MARSH_MUD_1", lambda: make_noise_tile("#32402b", "#43543a", "#212b1c", 58)),
        ("MARSH_PLANK", lambda: make_noise_tile("#634d36", "#7a6146", "#453423", 59, "planks")),
        ("BOG_WATER_0", lambda: make_water_tile("#284f34", "#183320", "#84cc16", 0, 60)),
        ("BOG_WATER_1", lambda: make_water_tile("#284f34", "#183320", "#84cc16", 1, 61)),
        ("BOG_WATER_2", lambda: make_water_tile("#284f34", "#183320", "#84cc16", 2, 62)),
        ("DEAD_TREE_TRUNK", lambda: make_tree_tile("#3b4a33", True, False, True)),
        ("DEAD_TREE_TOP", lambda: make_tree_tile("#3b4a33", False, False, True)),
        # Region 8: Final Citadel
        ("CITADEL_FLOOR_0", lambda: make_noise_tile("#231c33", "#322847", "#161121", 65, "flagstone")),
        ("CITADEL_FLOOR_1", lambda: make_noise_tile("#1d172b", "#2a213d", "#120e1c", 66)),
        ("STAR_RUNE_0", lambda: make_rune_tile("#231c33", "#facc15", 0)),
        ("STAR_RUNE_1", lambda: make_rune_tile("#231c33", "#facc15", 1)),
        ("STAR_RUNE_2", lambda: make_rune_tile("#231c33", "#facc15", 2)),
        ("CITADEL_WALL", lambda: make_noise_tile("#161124", "#271e3d", "#0b0812", 70, "solid_wall", "#581c87")),
        ("ABYSS_RIFT_0", lambda: make_water_tile("#450a2c", "#240417", "#e879f9", 0, 71)),
        ("ABYSS_RIFT_1", lambda: make_water_tile("#450a2c", "#240417", "#e879f9", 1, 72)),
        ("ABYSS_RIFT_2", lambda: make_water_tile("#450a2c", "#240417", "#e879f9", 2, 73)),
        ("CITADEL_SPIRE_TOP", lambda: make_pillar_tile(True)),
        # Shared
        ("GATE_STONE", lambda: make_noise_tile("#9ca3af", "#d1d5db", "#6b7280", 75, "flagstone")),
        ("FLOWERS_GOLD", lambda: make_noise_tile("#4b7d3b", "#5c9447", "#3b652d", 76, "wildflower", "#f59e0b")),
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
        "ch3_grotto": (88, 78, "#312e81", "#1e1b4b", "#0284c7", "#38bdf8", "#0f172a", "#67e8f9", "grotto"),
        "ch3_hall": (88, 74, "#3730a3", "#1e1b4b", "#4f46e5", "#818cf8", "#0f172a", "#a5f3fc", "hall"),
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
        img = draw_pixel_building(w, h, *args)
        img.save(OUT / "buildings" / f"{key}.png")
        meta[key] = {"w": w, "h": h}
    (OUT / "buildings_meta.json").write_text(json.dumps(meta, indent=2), "utf-8")

    # Props (trees, lamp, windmill, petals)
    def make_prop_tree(c1: str, c2: str, c3: str, trunk_c: str, shape: str) -> Image.Image:
        img = Image.new("RGBA", (32, 44), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        px_rect(d, 13, 28, 6, 14, hex_rgba(trunk_c))
        px_rect(d, 14, 28, 2, 14, lerp_rgba(hex_rgba(trunk_c), (255, 255, 255, 255), 0.25))
        if shape == "pine":
            for top_y, rad in ((2, 8), (10, 11), (18, 13)):
                d.polygon([(16, top_y), (16 + rad, top_y + 12), (16 - rad, top_y + 12)], fill=hex_rgba(c1))
                d.polygon([(16, top_y + 1), (16 + rad - 3, top_y + 9), (16 - rad + 2, top_y + 9)], fill=hex_rgba(c2))
                d.polygon([(16, top_y + 1), (16 + 3, top_y + 5), (16 - 3, top_y + 5)], fill=hex_rgba(c3))
        elif shape == "round":
            d.ellipse([4, 4, 27, 29], fill=hex_rgba(c1))
            d.ellipse([6, 6, 24, 24], fill=hex_rgba(c2))
            d.ellipse([8, 7, 18, 16], fill=hex_rgba(c3))
        elif shape == "palm":
            px_rect(d, 14, 14, 4, 28, hex_rgba(trunk_c))
            for dx, dy in ((-11, -3), (11, -3), (-9, 5), (9, 5), (0, -8)):
                d.polygon([(16, 14), (16 + dx, 14 + dy), (16 + dx // 2, 10)], fill=hex_rgba(c2))
        return add_pixel_outline(img)

    make_prop_tree("#1e4d3b", "#cbd5e1", "#ffffff", "#5c3a21", "pine").save(OUT / "props" / "snowy_pine1.png")
    make_prop_tree("#22543d", "#e2e8f0", "#ffffff", "#4a2e19", "pine").save(OUT / "props" / "snowy_pine2.png")
    make_prop_tree("#164e2a", "#257a43", "#4ade80", "#5c3a21", "pine").save(OUT / "props" / "pine.png")
    make_prop_tree("#2d6a3e", "#48a158", "#86efac", "#e2e8f0", "round").save(OUT / "props" / "birch.png")
    make_prop_tree("#155e43", "#22a06b", "#6ee7b7", "#7c4a26", "palm").save(OUT / "props" / "palm_tree.png")
    make_prop_tree("#1b4d3e", "#2d7d63", "#5eead4", "#4b3832", "round").save(OUT / "props" / "willow.png")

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
ANIM_ROWS = [
    ("atk_right", 5),
    ("walk_right", 4),
    ("idle_right", 2),
    ("atk_up", 5),
    ("walk_up", 4),
    ("idle_up", 2),
    ("atk_down", 5),
    ("walk_down", 4),
    ("idle_down", 2),
]


def draw_humanoid_frame(
    size: int,
    direction: str,
    state: str,
    frame: int,
    hair_hex: str,
    skin_hex: str,
    armor_hex: str,
    trim_hex: str,
    cape_hex: str | None = None,
    helm: bool = False,
    horns: bool = False,
    beard_hex: str | None = None,
    aura_hex: str | None = None,
    stout: bool = False,
) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx = size // 2
    base_y = size - 4

    hair = hex_rgba(hair_hex)
    hair_hi = lerp_rgba(hair, (255, 255, 255, 255), 0.28)
    skin = hex_rgba(skin_hex)
    armor = hex_rgba(armor_hex)
    armor_hi = lerp_rgba(armor, (255, 255, 255, 255), 0.3)
    armor_sh = lerp_rgba(armor, (0, 0, 0, 255), 0.35)
    trim = hex_rgba(trim_hex)
    eye = hex_rgba("#0f172a")

    bob = 0
    lunge_x, lunge_y = 0, 0
    leg_off = 0
    if state == "idle":
        bob = 1 if frame % 2 == 1 else 0
    elif state == "walk":
        bob = -1 if frame % 2 == 1 else 0
        leg_off = (1, 0, -1, 0)[frame % 4]
    elif state == "atk":
        step = (0, 1, 2, 1, 0)[frame % 5]
        if direction == "right":
            lunge_x = step
        elif direction == "down":
            lunge_y = step
        elif direction == "up":
            lunge_y = -step

    ox = cx + lunge_x
    oy = base_y + bob + lunge_y
    body_w = 12 if stout else 10
    head_y = oy - (19 if stout else 21)

    # Aura sparks added after outline so no dark oval cage forms

    # Cape behind when facing down or side
    if cape_hex and direction in ("down", "right"):
        cc = hex_rgba(cape_hex)
        px_rect(d, ox - body_w // 2 - 2, oy - 13, body_w + 4, 10, cc)

    # Legs / boots
    boot_col = hex_rgba("#3b271c")
    if direction == "right":
        px_rect(d, ox - 3 + leg_off, oy - 4, 3, 4, boot_col)
        px_rect(d, ox + 1 - leg_off, oy - 4, 3, 4, boot_col)
    else:
        px_rect(d, ox - 4, oy - 4 + (leg_off if leg_off > 0 else 0), 3, 4, boot_col)
        px_rect(d, ox + 1, oy - 4 + (-leg_off if leg_off < 0 else 0), 3, 4, boot_col)

    # Torso / Armor
    px_rect(d, ox - body_w // 2, oy - 13, body_w, 9, armor)
    px_rect(d, ox - body_w // 2, oy - 13, 2, 9, armor_sh)
    px_rect(d, ox - body_w // 2 + 2, oy - 12, body_w - 5, 3, armor_hi)
    # Belt / trim
    px_rect(d, ox - body_w // 2, oy - 6, body_w, 2, trim)

    # Cape in front if facing up
    if cape_hex and direction == "up":
        cc = hex_rgba(cape_hex)
        px_rect(d, ox - body_w // 2 - 1, oy - 13, body_w + 2, 11, cc)

    # Arms
    arm_swing = leg_off * 2
    if direction == "right":
        arm_x = ox + 2 + (3 if state == "atk" and frame in (1, 2) else arm_swing)
        px_rect(d, arm_x, oy - 12, 3, 5, armor_hi)
        px_rect(d, arm_x, oy - 7, 3, 2, skin)
    else:
        px_rect(d, ox - body_w // 2 - 2, oy - 12 + arm_swing, 2, 5, armor_sh)
        px_rect(d, ox + body_w // 2, oy - 12 - arm_swing + (2 if state == "atk" and frame in (1, 2) else 0), 2, 5, armor_hi)

    # Head
    hw = 10
    px_rect(d, ox - 5, head_y, hw, 8, skin)
    if direction == "up":
        px_rect(d, ox - 5, head_y - 2, hw, 9, hair)
        px_rect(d, ox - 3, head_y - 1, 5, 3, hair_hi)
    else:
        if helm:
            px_rect(d, ox - 6, head_y - 3, 12, 6, armor)
            px_rect(d, ox - 4, head_y - 2, 7, 2, armor_hi)
            px_rect(d, ox - 5, head_y + 1, 10, 2, trim)
            if horns:
                px_rect(d, ox - 8, head_y - 4, 3, 4, trim)
                px_rect(d, ox + 5, head_y - 4, 3, 4, trim)
        else:
            # Spiky / flowing hair
            px_rect(d, ox - 6, head_y - 3, 12, 5, hair)
            px_rect(d, ox - 4, head_y - 4, 3, 2, hair_hi)
            px_rect(d, ox + 1, head_y - 4, 3, 2, hair)
            if direction == "down":
                px_rect(d, ox - 5, head_y + 1, 2, 3, hair)
                px_rect(d, ox + 3, head_y + 1, 2, 3, hair)
            else:
                px_rect(d, ox - 6, head_y + 1, 4, 4, hair)

        # Eyes
        if direction == "down":
            px_rect(d, ox - 3, head_y + 4, 2, 2, eye)
            px_rect(d, ox + 1, head_y + 4, 2, 2, eye)
        elif direction == "right":
            px_rect(d, ox + 2, head_y + 4, 2, 2, eye)

        if beard_hex and direction in ("down", "right"):
            bc = hex_rgba(beard_hex)
            px_rect(d, ox - 4, head_y + 6, 8, 5, bc)

    outlined = add_pixel_outline(img)
    if aura_hex:
        ad = ImageDraw.Draw(outlined)
        ac = hex_rgba(aura_hex, 210)
        sp_off = (frame % 2) * 2
        for sx, sy in ((ox - 9, head_y + 2 + sp_off), (ox + 8, oy - 12 - sp_off), (ox - 7, oy - 4)):
            if 0 <= sx < size and 0 <= sy < size:
                ad.point((sx, sy), fill=ac)
    return outlined


def draw_weapon_frame(size: int, direction: str, state: str, frame: int, blade_hex: str, hilt_hex: str, weapon_style: str = "sword") -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx = size // 2
    base_y = size - 4
    blade = hex_rgba(blade_hex)
    blade_hi = lerp_rgba(blade, (255, 255, 255, 255), 0.45)
    hilt = hex_rgba(hilt_hex)

    bob = 1 if (state == "idle" and frame % 2 == 1) else (-1 if (state == "walk" and frame % 2 == 1) else 0)
    hy = base_y - 8 + bob

    if state == "atk":
        # Sweeping pixel slash arc + extended blade
        ang_step = frame / 4.0
        if direction == "right":
            hx, hy = cx + 6, base_y - 10
            tx = int(hx + math.cos(-0.9 + ang_step * 1.8) * 11)
            ty = int(hy + math.sin(-0.9 + ang_step * 1.8) * 11)
            d.line([hx, hy, tx, ty], fill=blade, width=2)
            d.point((tx, ty), fill=blade_hi)
            if frame in (1, 2, 3):
                d.arc([cx - 2, base_y - 20, cx + 16, base_y], -60, 70, fill=blade_hi, width=2)
        elif direction == "down":
            hx, hy = cx + 5, base_y - 6
            tx = int(hx - 10 * ang_step + 4)
            ty = int(hy + 8)
            d.line([hx, hy, tx, ty], fill=blade, width=2)
            if frame in (1, 2, 3):
                d.arc([cx - 12, base_y - 12, cx + 12, base_y + 2], 10, 170, fill=blade_hi, width=2)
        else:  # up
            hx, hy = cx + 5, base_y - 16
            tx = int(hx - 10 * ang_step + 4)
            ty = int(hy - 9)
            d.line([hx, hy, tx, ty], fill=blade, width=2)
            if frame in (1, 2, 3):
                d.arc([cx - 12, base_y - 28, cx + 12, base_y - 10], 190, 350, fill=blade_hi, width=2)
    else:
        # Held weapon
        if direction == "right":
            px_rect(d, cx + 4, hy - 7, 2, 8, blade)
            px_rect(d, cx + 4, hy - 7, 1, 6, blade_hi)
            px_rect(d, cx + 3, hy, 4, 2, hilt)
            if weapon_style == "axe":
                px_rect(d, cx + 6, hy - 8, 4, 4, blade)
            elif weapon_style == "mace":
                px_rect(d, cx + 3, hy - 9, 4, 4, blade)
        elif direction == "down":
            px_rect(d, cx + 6, hy - 5, 2, 8, blade)
            px_rect(d, cx + 5, hy - 5, 4, 2, hilt)
            if weapon_style == "axe":
                px_rect(d, cx + 7, hy + 1, 3, 4, blade)
        else:
            px_rect(d, cx + 6, hy - 9, 2, 8, blade)
            px_rect(d, cx + 5, hy - 2, 4, 2, hilt)
            if weapon_style == "axe":
                px_rect(d, cx + 7, hy - 10, 3, 4, blade)

    return add_pixel_outline(img)


def draw_mob_frame(kind: str, size: int, direction: str, state: str, frame: int) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx = size // 2
    cy = size // 2 + 2
    bob = -1 if (state in ("walk", "atk") and frame % 2 == 1) else (1 if frame % 2 == 1 else 0)
    lunge = 3 if (state == "atk" and frame in (1, 2)) else 0
    if direction == "right":
        cx += lunge
    elif direction == "down":
        cy += lunge
    elif direction == "up":
        cy -= lunge
    cy += bob

    if kind == "scarecrow":
        px_rect(d, cx - 1, cy - 10, 2, 20, hex_rgba("#78350f"))
        px_rect(d, cx - 9, cy - 3, 18, 3, hex_rgba("#92400e"))
        px_rect(d, cx - 5, cy - 5, 10, 10, hex_rgba("#ca8a04"))
        px_rect(d, cx - 4, cy - 12, 8, 7, hex_rgba("#fde047"))
        px_rect(d, cx - 7, cy - 13, 14, 2, hex_rgba("#713f12"))
        px_rect(d, cx - 4, cy - 17, 8, 4, hex_rgba("#92400e"))
        px_rect(d, cx - 2, cy - 9, 2, 2, hex_rgba("#dc2626"))
        px_rect(d, cx + 1, cy - 9, 2, 2, hex_rgba("#dc2626"))
    elif kind == "frostwolf":
        px_rect(d, cx - 8, cy - 2, 16, 8, hex_rgba("#cbd5e1"))
        px_rect(d, cx - 6, cy - 4, 12, 4, hex_rgba("#f8fafc"))
        px_rect(d, cx - 7, cy + 6, 3, 5, hex_rgba("#94a3b8"))
        px_rect(d, cx + 4, cy + 6, 3, 5, hex_rgba("#94a3b8"))
        hx = cx + 4 if direction == "right" else cx - 4
        px_rect(d, hx, cy - 7, 7, 6, hex_rgba("#e2e8f0"))
        px_rect(d, hx + 1, cy - 10, 2, 3, hex_rgba("#94a3b8"))
        px_rect(d, hx + 4, cy - 5, 2, 2, hex_rgba("#38bdf8"))
    elif kind == "rat":
        px_rect(d, cx - 6, cy, 12, 7, hex_rgba("#94a3b8"))
        px_rect(d, cx - 4, cy - 3, 8, 5, hex_rgba("#cbd5e1"))
        px_rect(d, cx - 5, cy - 5, 3, 3, hex_rgba("#fda4af"))
        px_rect(d, cx + 2, cy - 5, 3, 3, hex_rgba("#fda4af"))
        px_rect(d, cx - 2, cy, 2, 2, hex_rgba("#ef4444"))
        px_rect(d, cx + 1, cy, 2, 2, hex_rgba("#ef4444"))
    elif kind == "crab":
        px_rect(d, cx - 7, cy - 2, 14, 8, hex_rgba("#ef4444"))
        px_rect(d, cx - 5, cy - 4, 10, 4, hex_rgba("#f87171"))
        px_rect(d, cx - 10, cy - 5, 4, 5, hex_rgba("#dc2626"))
        px_rect(d, cx + 6, cy - 5, 4, 5, hex_rgba("#dc2626"))
        px_rect(d, cx - 3, cy - 2, 2, 2, hex_rgba("#fef08a"))
        px_rect(d, cx + 1, cy - 2, 2, 2, hex_rgba("#fef08a"))
    elif kind == "bat":
        wing_y = cy - 4 if frame % 2 == 0 else cy + 1
        d.polygon([(cx, cy), (cx - 12, wing_y), (cx - 6, cy + 4)], fill=hex_rgba("#581c87"))
        d.polygon([(cx, cy), (cx + 12, wing_y), (cx + 6, cy + 4)], fill=hex_rgba("#581c87"))
        px_rect(d, cx - 4, cy - 4, 8, 8, hex_rgba("#3b0764"))
        px_rect(d, cx - 2, cy - 1, 2, 2, hex_rgba("#f43f5e"))
        px_rect(d, cx + 1, cy - 1, 2, 2, hex_rgba("#f43f5e"))
    elif kind in ("goblin", "crimsonraider", "corsair", "mistassassin"):
        pal = {
            "goblin": ("#4d7c0f", "#713f12", "#fde047", "#94a3b8"),
            "crimsonraider": ("#fca5a5", "#991b1b", "#fef08a", "#ef4444"),
            "corsair": ("#e2e8f0", "#1e293b", "#facc15", "#38bdf8"),
            "mistassassin": ("#c4b5fd", "#1e1b4b", "#2dd4bf", "#67e8f9"),
        }[kind]
        px_rect(d, cx - 5, cy - 2, 10, 10, hex_rgba(pal[1]))
        px_rect(d, cx - 5, cy - 10, 10, 8, hex_rgba(pal[0]))
        if kind == "corsair":
            d.polygon([(cx - 8, cy - 9), (cx, cy - 15), (cx + 8, cy - 9)], fill=hex_rgba("#0f172a"))
            px_rect(d, cx - 2, cy - 12, 4, 2, hex_rgba("#facc15"))
        elif kind == "crimsonraider":
            px_rect(d, cx - 6, cy - 12, 12, 4, hex_rgba("#7f1d1d"))
        px_rect(d, cx - 3, cy - 7, 2, 2, hex_rgba(pal[2]))
        px_rect(d, cx + 1, cy - 7, 2, 2, hex_rgba(pal[2]))
        px_rect(d, cx + 6, cy - 6, 3, 9, hex_rgba(pal[3]))
    elif kind in ("skeleton", "skeleton2"):
        col = "#e2e8f0" if kind == "skeleton" else "#cbd5e1"
        acc = "#94a3b8" if kind == "skeleton" else "#f87171"
        px_rect(d, cx - 4, cy - 11, 8, 7, hex_rgba(col))
        px_rect(d, cx - 3, cy - 8, 2, 2, hex_rgba(acc))
        px_rect(d, cx + 1, cy - 8, 2, 2, hex_rgba(acc))
        px_rect(d, cx - 4, cy - 3, 8, 8, hex_rgba(col))
        px_rect(d, cx - 2, cy - 2, 4, 6, hex_rgba("#1e293b"))
        px_rect(d, cx + 5, cy - 6, 2, 10, hex_rgba("#94a3b8"))
    elif kind == "snake":
        d.arc([cx - 8, cy - 2, cx + 8, cy + 10], 0, 270, fill=hex_rgba("#15803d"), width=4)
        px_rect(d, cx - 4, cy - 7, 8, 6, hex_rgba("#22c55e"))
        px_rect(d, cx - 2, cy - 5, 2, 2, hex_rgba("#ef4444"))
        px_rect(d, cx + 1, cy - 5, 2, 2, hex_rgba("#ef4444"))
    elif kind == "eye":
        d.ellipse([cx - 8, cy - 8, cx + 8, cy + 8], fill=hex_rgba("#7e22ce"))
        d.ellipse([cx - 5, cy - 5, cx + 5, cy + 5], fill=hex_rgba("#fef9c3"))
        d.ellipse([cx - 2, cy - 2, cx + 2, cy + 2], fill=hex_rgba("#dc2626"))
    elif kind in ("wizard", "spectre"):
        c_robe = "#4c1d95" if kind == "wizard" else "#0f766e"
        c_glow = "#a78bfa" if kind == "wizard" else "#5eead4"
        d.polygon([(cx, cy - 13), (cx + 8, cy + 9), (cx - 8, cy + 9)], fill=hex_rgba(c_robe))
        px_rect(d, cx - 4, cy - 10, 8, 6, hex_rgba("#1e1b4b"))
        px_rect(d, cx - 3, cy - 8, 2, 2, hex_rgba(c_glow))
        px_rect(d, cx + 1, cy - 8, 2, 2, hex_rgba(c_glow))
        px_rect(d, cx + 6, cy - 11, 2, 18, hex_rgba("#facc15"))
    elif kind in ("ogre", "managolem", "palaceguard", "deathknight"):
        pal = {
            "ogre": ("#9a3412", "#c2410c", "#fde047"),
            "managolem": ("#334155", "#38bdf8", "#e0f2fe"),
            "palaceguard": ("#7f1d1d", "#ef4444", "#facc15"),
            "deathknight": ("#1e1b4b", "#6366f1", "#f43f5e"),
        }[kind]
        px_rect(d, cx - 11, cy - 6, 22, 16, hex_rgba(pal[0]))
        px_rect(d, cx - 8, cy - 16, 16, 11, hex_rgba(pal[0]))
        px_rect(d, cx - 6, cy - 3, 12, 8, hex_rgba(pal[1]))
        px_rect(d, cx - 5, cy - 12, 4, 3, hex_rgba(pal[2]))
        px_rect(d, cx + 1, cy - 12, 4, 3, hex_rgba(pal[2]))
        px_rect(d, cx - 14, cy - 4, 4, 12, hex_rgba(pal[0]))
        px_rect(d, cx + 10, cy - 4, 4, 12, hex_rgba(pal[0]))
        if kind in ("palaceguard", "deathknight"):
            px_rect(d, cx + 12, cy - 16, 3, 24, hex_rgba(pal[2]))
    else:
        # 64x64 Bosses: boss, swampcolossus, abyssal_lucian
        pal = {
            "boss": ("#581c87", "#a855f7", "#fde047", "#f43f5e"),
            "swampcolossus": ("#14532d", "#4ade80", "#bef264", "#84cc16"),
            "abyssal_lucian": ("#2e071d", "#dc2626", "#facc15", "#e879f9"),
        }[kind]
        # Grand boss cloak & armor
        d.polygon([(cx, cy - 22), (cx + 18, cy + 20), (cx - 18, cy + 20)], fill=hex_rgba(pal[0]))
        px_rect(d, cx - 12, cy - 8, 24, 18, hex_rgba(pal[1]))
        px_rect(d, cx - 8, cy - 22, 16, 13, hex_rgba(pal[0]))
        # Crown / horns
        px_rect(d, cx - 10, cy - 27, 4, 7, hex_rgba(pal[2]))
        px_rect(d, cx + 6, cy - 27, 4, 7, hex_rgba(pal[2]))
        px_rect(d, cx - 6, cy - 24, 12, 3, hex_rgba(pal[2]))
        # Glowing eyes
        px_rect(d, cx - 5, cy - 16, 3, 3, hex_rgba(pal[3]))
        px_rect(d, cx + 2, cy - 16, 3, 3, hex_rgba(pal[3]))
        # Twin boss energy blades
        px_rect(d, cx - 20, cy - 14, 4, 22, hex_rgba(pal[3]))
        px_rect(d, cx + 16, cy - 14, 4, 22, hex_rgba(pal[3]))

    return add_pixel_outline(img)


def build_spritesheet(frame_size: int, drawer_fn: callable, anims: list[tuple[str, int]] | None = None) -> tuple[Image.Image, dict]:
    rows = anims or ANIM_ROWS
    max_cols = max(length for _, length in rows)
    sheet = Image.new("RGBA", (frame_size * max_cols, frame_size * len(rows)), (0, 0, 0, 0))
    anim_meta: dict[str, dict[str, int]] = {}
    for row_idx, (anim_name, length) in enumerate(rows):
        anim_meta[anim_name] = {"length": length, "row": row_idx}
        parts = anim_name.split("_")
        state = parts[0]
        direction = parts[1] if len(parts) > 1 else "down"
        for col_idx in range(length):
            frame_img = drawer_fn(frame_size, direction, state, col_idx)
            sheet.paste(frame_img, (col_idx * frame_size, row_idx * frame_size))
    return sheet, anim_meta


def build_all_sprites() -> dict:
    bundle: dict[str, dict] = {}

    # Kadan 7 armor tiers
    kadan_armors = {
        "clotharmor": ("#1e293b", "#f3cfb3", "#e2e8f0", "#38bdf8", "#1d4ed8", False, None),
        "leatherarmor": ("#1e293b", "#f3cfb3", "#92400e", "#f59e0b", "#78350f", False, None),
        "mailarmor": ("#1e293b", "#f3cfb3", "#94a3b8", "#38bdf8", "#334155", False, None),
        "platearmor": ("#1e293b", "#f3cfb3", "#cbd5e1", "#facc15", "#1e3a8a", True, None),
        "redarmor": ("#1e293b", "#f3cfb3", "#b91c1c", "#facc15", "#7f1d1d", True, "#f87171"),
        "goldenarmor": ("#1e293b", "#f3cfb3", "#eab308", "#fef08a", "#b45309", True, "#fde047"),
        "firefox": ("#1e293b", "#f3cfb3", "#f8fafc", "#38bdf8", "#f59e0b", False, "#fde047"),
    }
    for name, (hair, skin, arm, trim, cape, helm, aura) in kadan_armors.items():
        sheet, anims = build_spritesheet(
            32,
            lambda sz, d, s, f, h=hair, sk=skin, a=arm, t=trim, c=cape, hl=helm, au=aura: draw_humanoid_frame(
                sz, d, s, f, h, sk, a, t, cape_hex=c, helm=hl, aura_hex=au
            ),
        )
        sheet.save(OUT / "sprites" / f"{name}.png")
        bundle[name] = {"id": name, "width": 32, "height": 32, "animations": anims, "offset_x": -8, "offset_y": -14}

    # Kadan 7 weapons
    weapons = {
        "sword1": ("#cbd5e1", "#78350f", "sword"),
        "sword2": ("#f8fafc", "#f59e0b", "sword"),
        "axe": ("#94a3b8", "#92400e", "axe"),
        "morningstar": ("#eab308", "#78350f", "mace"),
        "bluesword": ("#38bdf8", "#1e3a8a", "sword"),
        "redsword": ("#ef4444", "#7f1d1d", "sword"),
        "goldensword": ("#facc15", "#fde047", "sword"),
    }
    for name, (blade, hilt, wstyle) in weapons.items():
        sheet, anims = build_spritesheet(
            32,
            lambda sz, d, s, f, b=blade, hi=hilt, ws=wstyle: draw_weapon_frame(sz, d, s, f, b, hi, ws),
        )
        sheet.save(OUT / "sprites" / f"{name}.png")
        bundle[name] = {"id": name, "width": 32, "height": 32, "animations": anims, "offset_x": -8, "offset_y": -14}

    # 3 Dedicated Companions: Celia (Wind), Ignis (Flame), Grimli (Rune Axe)
    def draw_companion(cid: str, sz: int, direction: str, state: str, frame: int) -> Image.Image:
        if cid == "companion_celia":
            base = draw_humanoid_frame(sz, direction, state, frame, "#a7f3d0", "#fde2cc", "#10b981", "#ecfdf5", cape_hex="#047857", aura_hex="#6ee7b7")
            wpn = draw_weapon_frame(sz, direction, state, frame, "#6ee7b7", "#065f46", "sword")
        elif cid == "companion_ignis":
            base = draw_humanoid_frame(sz, direction, state, frame, "#fb923c", "#f3cfb3", "#dc2626", "#fde047", cape_hex="#991b1b", aura_hex="#fb923c")
            wpn = draw_weapon_frame(sz, direction, state, frame, "#fb923c", "#facc15", "sword")
        else:
            base = draw_humanoid_frame(sz, direction, state, frame, "#78350f", "#f3cfb3", "#b45309", "#facc15", cape_hex="#713f12", helm=True, horns=True, beard_hex="#94a3b8", aura_hex="#facc15", stout=True)
            wpn = draw_weapon_frame(sz, direction, state, frame, "#facc15", "#78350f", "axe")
        base.alpha_composite(wpn)
        return base

    for cid in ("companion_celia", "companion_ignis", "companion_grimli"):
        sheet, anims = build_spritesheet(32, lambda sz, d, s, f, c=cid: draw_companion(c, sz, d, s, f))
        sheet.save(OUT / "sprites" / f"{cid}.png")
        bundle[cid] = {"id": cid, "width": 32, "height": 32, "animations": anims, "offset_x": -8, "offset_y": -14}

    # 16 Story NPCs
    npc_palettes = {
        "guard": ("#475569", "#94a3b8", "#facc15", True),
        "king": ("#f8fafc", "#7e22ce", "#facc15", True),
        "villagegirl": ("#b45309", "#f472b6", "#fef08a", False),
        "villager": ("#78350f", "#65a30d", "#d97706", False),
        "coder": ("#1e293b", "#38bdf8", "#e2e8f0", False),
        "scientist": ("#cbd5e1", "#f8fafc", "#0284c7", False),
        "priest": ("#e2e8f0", "#facc15", "#ffffff", False),
        "rick": ("#7dd3fc", "#0284c7", "#fef08a", False),
        "nyan": ("#f472b6", "#ec4899", "#fde047", False),
        "sorcerer": ("#312e81", "#6366f1", "#38bdf8", False),
        "agent": ("#0f172a", "#334155", "#e2e8f0", False),
        "octocat": ("#1e1b4b", "#a855f7", "#38bdf8", False),
        "beachnpc": ("#fbbf24", "#06b6d4", "#fef08a", False),
        "forestnpc": ("#166534", "#22c55e", "#fde047", False),
        "desertnpc": ("#9a3412", "#f59e0b", "#fef3c7", False),
        "lavanpc": ("#7f1d1d", "#ef4444", "#facc15", False),
    }
    npc_anims = [("idle_down", 2), ("walk_down", 4), ("idle_right", 2), ("idle_up", 2)]
    for name, (hair, arm, trim, helm) in npc_palettes.items():
        sheet, anims = build_spritesheet(
            24,
            lambda sz, d, s, f, h=hair, a=arm, t=trim, hl=helm: draw_humanoid_frame(
                sz, d, s, f, h, "#f3cfb3", a, t, helm=hl
            ),
            anims=npc_anims,
        )
        sheet.save(OUT / "sprites" / f"{name}.png")
        bundle[name] = {"id": name, "width": 24, "height": 24, "animations": anims, "offset_x": -4, "offset_y": -8}

    # 22 Mobs & Bosses
    mob_sizes = {
        "ogre": 48,
        "managolem": 48,
        "palaceguard": 48,
        "deathknight": 48,
        "boss": 64,
        "swampcolossus": 64,
        "abyssal_lucian": 64,
    }
    all_mobs = [
        "scarecrow", "frostwolf", "crimsonraider", "managolem", "mistassassin",
        "corsair", "palaceguard", "swampcolossus", "abyssal_lucian",
        "rat", "crab", "bat", "goblin", "skeleton", "snake", "ogre",
        "skeleton2", "eye", "wizard", "spectre", "deathknight", "boss",
    ]
    for kind in all_mobs:
        sz = mob_sizes.get(kind, 32)
        ox = -(sz - 16) // 2
        oy = -(sz - 16) - (4 if sz >= 48 else 2)
        sheet, anims = build_spritesheet(sz, lambda s_z, d, s, f, k=kind: draw_mob_frame(k, s_z, d, s, f))
        sheet.save(OUT / "sprites" / f"{kind}.png")
        bundle[kind] = {"id": kind, "width": sz, "height": sz, "animations": anims, "offset_x": ox, "offset_y": oy}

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
    manifest = build_tilesheet()
    bmeta = build_buildings_and_props()
    bundle = build_all_sprites()
    build_vfx_and_items(bundle)
    (OUT / "sprites_bundle.json").write_text(json.dumps(bundle, indent=2), "utf-8")
    print(
        f"Generated SNSHero pixel-art assets in {OUT}: "
        f"{len(manifest['tiles'])} tiles, {len(bmeta)} buildings, {len(bundle)} sprites/items."
    )


if __name__ == "__main__":
    main()
