#!/usr/bin/env python3
"""
Build SNSHero's BrowserQuest-Sequel Continent-Based Seamless Open-World Map (280 x 200):
  - Abolishes the 40-box (8x5) episode grid completely.
  - 7 organic continents & archipelagos inspired by SNSHero Webtoon & Novel lore:
      0. 엘윈 설원 대륙 (Elwin Snowfield Continent) — EP 1,2,4,5,6,7
      1. 붉은 사막 · 적갈기 협곡 (Crimson Desert & Canyon) — EP 3,8
      2. 에메랄드 숲 · 성소 대륙 (Emerald Sanctuary) — EP 11,12,13
      3. 안개 호수 · 바람섬 · 칠교 군도 (Mist Lake & Wind Archipelago) — EP 14..22
      4. 붉은 궁정 · 용의 석굴 대륙 (Red Palace & Dragon Cavern) — EP 9,10,23..29
      5. 검은 늪 · 유사강 반도 (Black Marsh Peninsula) — EP 30..33
      6. 검은 성채 · 새벽의 언덕 대륙 (Black Citadel & Dawn Hills) — EP 34..40
  - 100% authentic BrowserQuest tilesheet.png grammar (houses, wells, fences, oak/palm/dead
    trees, cacti, tents, crypt huts, campfires, boulders, woodpiles, gravestones, wooden
    bridges, animated shorelines) — ZERO external trees or vendor buildings!
  - Only unique non-BQ landmark exception: Red Palace exterior (red_palace_facade), crafted
    in strict 16x16 BrowserQuest pixel art.
  - Zero locked gates: GTA-style free movement across every continent & sea lane from minute 1,
    while Main Quests (!) follow Episodes 1..40 sequentially.

Outputs:
  - public/quest-assets/maps/snshero_world.json
  - src/quest/episodeWorldSpots.ts (auto-synced single source of truth for EP 1..40 coordinates)
"""
from __future__ import annotations

import json
import math
import random
from collections import deque
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MAP_OUT = ROOT / "public" / "quest-assets" / "maps" / "snshero_world.json"
EP_TS_OUT = ROOT / "src" / "quest" / "episodeWorldSpots.ts"
BQ_WORLD = Path("/Users/dayyoung/project/browserquest/client/maps/world_client.json")
FALLBACK_WORLD = ROOT / "public" / "quest-assets" / "maps" / "world_client.json"

W = 280
H = 200
WATER_TILE = 1820

# Ground 2x2 tile palettes directly from BrowserQuest tilesheet.png
GRASS_2X2 = [179, 180, 199, 200]
GRASS_TUFT = [159, 160, 179, 200]
DIRT_2X2 = [15, 16, 35, 36]
FOREST_ROAD = [558, 559, 558, 559]
SAND_2X2 = [299, 300, 319, 320]
BEACH_SAND = [359, 359, 340, 400]
DESERT_2X2 = [871, 872, 891, 892]
MARSH_2X2 = [546, 547, 566, 567]
CAVE_FLOOR = [552, 572, 552, 572]
COBBLE_2X2 = [415, 416, 435, 436]

# 7 Geographical Continents / Archipelagos
CONTINENTS = [
    {
        "id": 0,
        "zone": "village",
        "biomeTheme": "snow_village",
        "nameKo": "엘윈 설원 대륙",
        "nameEn": "Elwin Snowfield",
        "x": 10, "y": 126, "w": 86, "h": 60,
        "color": "#bae6fd",
        "waypoint": (36, 158),
        "episodes": [1, 2, 4, 5, 6, 7],
    },
    {
        "id": 1,
        "zone": "desert",
        "biomeTheme": "crimson_cliff",
        "nameKo": "붉은 사막 · 적갈기 협곡",
        "nameEn": "Crimson Desert & Canyon",
        "x": 100, "y": 128, "w": 76, "h": 58,
        "color": "#f87171",
        "waypoint": (138, 156),
        "episodes": [3, 8],
    },
    {
        "id": 2,
        "zone": "forest",
        "biomeTheme": "oak_sanctuary",
        "nameKo": "에메랄드 숲 · 성소",
        "nameEn": "Emerald Sanctuary",
        "x": 182, "y": 120, "w": 86, "h": 66,
        "color": "#4ade80",
        "waypoint": (224, 154),
        "episodes": [11, 12, 13],
    },
    {
        "id": 3,
        "zone": "beach",
        "biomeTheme": "mist_lake",
        "nameKo": "안개 호수 · 바람섬 · 칠교 군도",
        "nameEn": "Mist Lake & Wind Archipelago",
        "x": 10, "y": 62, "w": 166, "h": 58,
        "color": "#38bdf8",
        "waypoint": (92, 92),
        "episodes": [14, 15, 16, 17, 18, 19, 20, 21, 22],
    },
    {
        "id": 4,
        "zone": "lavaland",
        "biomeTheme": "red_palace",
        "nameKo": "붉은 궁정 · 용의 석굴",
        "nameEn": "Red Palace & Dragon Cavern",
        "x": 182, "y": 54, "w": 86, "h": 60,
        "color": "#fb7185",
        "waypoint": (224, 88),
        "episodes": [9, 10, 23, 24, 25, 26, 27, 28, 29],
    },
    {
        "id": 5,
        "zone": "forest",
        "biomeTheme": "black_marsh",
        "nameKo": "검은 늪 · 유사강 반도",
        "nameEn": "Black Marsh Peninsula",
        "x": 10, "y": 8, "w": 98, "h": 50,
        "color": "#a3e635",
        "waypoint": (58, 34),
        "episodes": [30, 31, 32, 33],
    },
    {
        "id": 6,
        "zone": "boss",
        "biomeTheme": "black_citadel",
        "nameKo": "검은 성채 · 새벽의 언덕",
        "nameEn": "Black Citadel & Dawn Hills",
        "x": 114, "y": 8, "w": 154, "h": 42,
        "color": "#c084fc",
        "waypoint": (166, 28),
        "episodes": [34, 35, 36, 37, 38, 39, 40],
    },
]

# Hand-crafted Episode 1..40 Main Quest (!) locations across the 7 continents
EPISODE_SPOTS: dict[int, tuple[int, int, int]] = {
    # Continent 0: Elwin Snowfield
    1:  (0, 36, 158),  # Elwin Village Square
    2:  (0, 56, 146),  # Seven Pursuers Pine Road
    4:  (0, 74, 156),  # Northern Tundra Clearing
    5:  (0, 82, 142),  # Storm Watch Outpost
    6:  (0, 62, 170),  # Star-Breathing Shrine
    7:  (0, 84, 170),  # Traitor's Tent Camp
    # Continent 1: Crimson Desert & Canyon
    3:  (1, 120, 148), # Mistfall Cliff Rim
    8:  (1, 154, 160), # Crimson Mane Canyon
    # Continent 2: Emerald Sanctuary
    11: (2, 200, 166), # Underground Cellar Ruin
    12: (2, 224, 154), # Spring Graves Glade
    13: (2, 246, 142), # Emerald Staff Grove
    # Continent 3: Mist Lake, Wind Isle & Sevenbridge Archipelago
    14: (3, 30, 96),   # Mist Village Square (West Isle)
    15: (3, 46, 82),   # Mist Lake North Pier
    16: (3, 28, 76),   # Old Ruins Clearing
    17: (3, 84, 92),   # Wind Isle Landing (Center Isle)
    18: (3, 98, 76),   # Dark Sanctum Pillars
    19: (3, 108, 96),  # Three Trials Plaza
    20: (3, 92, 106),  # Flower Fleet Cove
    21: (3, 144, 90),  # Sevenbridge Harbor Square (East Isle)
    22: (3, 160, 78),  # Isle Catapult Ridge
    # Continent 4: Red Palace & Dragon Cavern
    9:  (4, 204, 100), # Outer Palace Gate
    10: (4, 224, 92),  # Red Palace Grand Courtyard
    23: (4, 202, 68),  # Dragon Cavern Entrance
    24: (4, 226, 64),  # Sealed Vault Chamber
    25: (4, 246, 76),  # Crimson Wedding Hall
    26: (4, 248, 96),  # Sun Iron Gate
    27: (4, 212, 82),  # Twin Promises Terrace
    28: (4, 236, 82),  # Jade Council Courtyard
    29: (4, 224, 76),  # Queen of Wind Throne
    # Continent 5: Black Marsh Peninsula
    30: (5, 34, 44),   # Four Sluices Wharf
    31: (5, 58, 36),   # Quicksand River Crossing
    32: (5, 82, 42),   # Whispering Deadwoods
    33: (5, 62, 20),   # Black Marsh Core Crypt
    # Continent 6: Black Citadel & Dawn Hills
    34: (6, 132, 30),  # Falling Citadel Gate
    35: (6, 152, 24),  # Mist Corridor Hall
    36: (6, 170, 34),  # Starlight Archive
    37: (6, 186, 22),  # Conqueror's War Courtyard
    38: (6, 202, 32),  # Three Silk Seals
    39: (6, 170, 18),  # Abyssal Throne (Final Boss)
    40: (6, 242, 28),  # Dawn Hills Epilogue Village
}

TIER_ITEMS_BY_REGION = [
    [35, 61],
    [35, 22, 61],
    [35, 23, 65],
    [36, 23, 64],
    [36, 24, 66],
    [39, 25, 62],
    [39, 26, 63],
]


def main() -> None:
    src_wc = BQ_WORLD if BQ_WORLD.exists() else FALLBACK_WORLD
    wc = json.loads(src_wc.read_text("utf-8"))
    high_set = set(wc.get("high", []))

    data: list[int | list[int]] = [WATER_TILE] * (W * H)
    collisions_set: set[int] = set(range(W * H))
    land_mask: list[bool] = [False] * (W * H)
    palace_cells: dict[str, str] = {}
    black_lava_cells: list[int] = []

    def idx(x: int, y: int) -> int:
        return y * W + x

    def in_bounds(x: int, y: int) -> bool:
        return 0 <= x < W and 0 <= y < H

    def set_ground(x: int, y: int, tile: int, solid: bool = False) -> None:
        if not in_bounds(x, y):
            return
        i = idx(x, y)
        data[i] = tile
        if tile != WATER_TILE:
            land_mask[i] = True
        else:
            land_mask[i] = False
        if solid:
            collisions_set.add(i)
        else:
            collisions_set.discard(i)

    def add_overlay(x: int, y: int, tid: int, solid: bool = False) -> None:
        if not in_bounds(x, y) or tid <= 0:
            return
        i = idx(x, y)
        cur = data[i]
        if isinstance(cur, list):
            if tid not in cur:
                cur.append(tid)
        else:
            data[i] = [cur, tid]
        if solid:
            collisions_set.add(i)

    def pat_tile(palette: list[int], x: int, y: int) -> int:
        return palette[((y & 1) << 1) | (x & 1)]

    # ── 1. Carve organic continents & archipelago islands ─────────────────────
    def carve_blob(
        cx: float,
        cy: float,
        rx: float,
        ry: float,
        palette: list[int],
        seed: float,
        beach_ring: bool = True,
    ) -> None:
        x0 = max(3, int(cx - rx - 3))
        x1 = min(W - 4, int(cx + rx + 3))
        y0 = max(3, int(cy - ry - 3))
        y1 = min(H - 4, int(cy + ry + 3))
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                dx = (x - cx) / rx
                dy = (y - cy) / ry
                ang = math.atan2(y - cy, x - cx)
                wob = 1.0 + 0.08 * math.sin(ang * 5.0 + seed) + 0.05 * math.cos(ang * 3.0 - seed * 0.7)
                d2 = dx * dx + dy * dy
                if d2 <= wob:
                    if beach_ring and d2 > wob * 0.80:
                        set_ground(x, y, pat_tile(SAND_2X2, x, y), solid=False)
                    else:
                        t = pat_tile(palette, x, y)
                        if palette is GRASS_2X2 and ((x * 7 + y * 13) % 17 == 0):
                            t = pat_tile(GRASS_TUFT, x, y)
                        set_ground(x, y, t, solid=False)

    # Continent 0: Elwin Snowfield (SW)
    carve_blob(38, 156, 28, 25, GRASS_2X2, 1.1)
    carve_blob(72, 156, 24, 24, GRASS_2X2, 2.3)

    # Continent 1: Crimson Desert & Canyon (S-Center)
    carve_blob(126, 156, 26, 24, DESERT_2X2, 3.7, beach_ring=False)
    carve_blob(154, 158, 23, 23, DESERT_2X2, 4.9, beach_ring=False)

    # Land bridge / highland pass joining Continent 0 & Continent 1
    for y in range(150, 164):
        for x in range(90, 108):
            set_ground(x, y, pat_tile(DIRT_2X2 if 154 <= y <= 159 else DESERT_2X2, x, y), solid=False)

    # Continent 2: Emerald Sanctuary (SE)
    carve_blob(206, 154, 24, 26, GRASS_2X2, 5.4)
    carve_blob(240, 152, 26, 26, GRASS_2X2, 6.2)

    # Land bridge joining Continent 1 & Continent 2
    for y in range(152, 162):
        for x in range(170, 190):
            set_ground(x, y, pat_tile(DIRT_2X2 if 155 <= y <= 158 else SAND_2X2, x, y), solid=False)

    # Continent 3: Mist Lake, Wind Isle & Sevenbridge Archipelago (3 distinct ocean islands!)
    carve_blob(36, 88, 23, 21, GRASS_2X2, 7.1)    # West: Mist Village Island
    carve_blob(96, 90, 24, 22, SAND_2X2, 8.3)     # Center: Wind Isle
    carve_blob(150, 88, 22, 21, GRASS_2X2, 9.5)   # East: Sevenbridge Harbor Island

    # Continent 4: Red Palace & Dragon Cavern (NE)
    carve_blob(210, 86, 26, 25, DIRT_2X2, 10.2)
    carve_blob(242, 84, 24, 24, DIRT_2X2, 11.4)
    # Northern Dragon Cavern floor pocket
    for y in range(60, 74):
        for x in range(196, 240):
            set_ground(x, y, pat_tile(CAVE_FLOOR, x, y), solid=False)

    # Continent 5: Black Marsh Peninsula (NW)
    carve_blob(38, 34, 26, 21, MARSH_2X2, 12.6, beach_ring=False)
    carve_blob(78, 34, 27, 21, MARSH_2X2, 13.8, beach_ring=False)

    # Continent 6: Black Citadel & Dawn Hills (N-Center & NE)
    carve_blob(146, 28, 30, 18, CAVE_FLOOR, 14.1, beach_ring=False)
    carve_blob(190, 28, 26, 18, CAVE_FLOOR, 15.3, beach_ring=False)
    carve_blob(238, 28, 26, 18, GRASS_2X2, 16.5, beach_ring=True)  # Dawn Hills sunlit meadow!

    # ── 2. Authentic BrowserQuest Roads & Wooden Sea Bridges ──────────────────
    road_cells: set[tuple[int, int]] = set()

    def paint_road_line(x0: int, y0: int, x1: int, y1: int, half_w: int = 1, palette=DIRT_2X2) -> None:
        steps = max(abs(x1 - x0), abs(y1 - y0), 1)
        for s in range(steps + 1):
            t = s / steps
            cx = int(round(x0 + (x1 - x0) * t))
            cy = int(round(y0 + (y1 - y0) * t))
            for dy in range(-half_w, half_w + 1):
                for dx in range(-half_w, half_w + 1):
                    px, py = cx + dx, cy + dy
                    if in_bounds(px, py) and land_mask[idx(px, py)]:
                        set_ground(px, py, pat_tile(palette, px, py), solid=False)
                        road_cells.add((px, py))

    def build_bridge_h(x0: int, x1: int, y: int) -> None:
        """BrowserQuest horizontal wooden plank bridge (tiles 1440 top, 1460 bottom)."""
        for x in range(min(x0, x1), max(x0, x1) + 1):
            set_ground(x, y, WATER_TILE, solid=False)
            add_overlay(x, y, 1440, solid=False)
            set_ground(x, y + 1, WATER_TILE, solid=False)
            add_overlay(x, y + 1, 1460, solid=False)

    def build_bridge_v(x: int, y0: int, y1: int) -> None:
        """BrowserQuest vertical wooden plank bridge (tiles 8 left, 9 right)."""
        for y in range(min(y0, y1), max(y0, y1) + 1):
            set_ground(x, y, WATER_TILE, solid=False)
            add_overlay(x, y, 8, solid=False)
            set_ground(x + 1, y, WATER_TILE, solid=False)
            add_overlay(x + 1, y, 9, solid=False)

    # Inter-continent wooden sea bridges (walkable + navigable sea around them!)
    build_bridge_v(36, 108, 134)    # Elwin Snowfield <-> Mist Village Island
    build_bridge_h(57, 74, 90)      # Mist Village Island <-> Wind Isle
    build_bridge_h(118, 130, 90)    # Wind Isle <-> Sevenbridge Harbor
    build_bridge_h(170, 188, 88)    # Sevenbridge Harbor <-> Red Palace Continent
    build_bridge_v(222, 108, 130)   # Emerald Sanctuary <-> Red Palace Continent
    build_bridge_v(36, 52, 70)      # Mist Village Island <-> Black Marsh Peninsula
    build_bridge_h(102, 120, 30)    # Black Marsh Peninsula <-> Black Citadel
    build_bridge_v(222, 44, 62)     # Red Palace Continent <-> Dawn Hills

    # Intra-continent winding dirt/cobble roads connecting all 40 episode spots
    road_links = [
        # Elwin Snowfield
        (24, 158, 96, 156), (36, 144, 36, 176), (56, 146, 56, 158), (62, 158, 62, 172), (82, 142, 84, 170),
        # Crimson Desert
        (102, 156, 174, 156), (120, 148, 120, 156), (154, 146, 154, 168),
        # Emerald Sanctuary
        (188, 156, 250, 154), (222, 128, 224, 172), (200, 156, 200, 168), (246, 140, 246, 156),
        # Mist Village, Wind Isle, Sevenbridge
        (24, 90, 58, 90), (36, 70, 36, 108), (28, 76, 46, 82),
        (74, 90, 118, 90), (96, 74, 96, 108),
        (130, 90, 170, 90), (144, 78, 160, 92),
        # Red Palace & Dragon Cavern
        (188, 88, 254, 88), (222, 60, 224, 110), (202, 68, 246, 76),
        # Black Marsh
        (24, 36, 102, 32), (36, 36, 36, 52), (62, 20, 62, 36), (82, 34, 82, 44),
        # Black Citadel & Dawn Hills
        (120, 30, 254, 28), (170, 16, 170, 36), (222, 28, 222, 44), (242, 20, 242, 36),
    ]
    for x0, y0, x1, y1 in road_links:
        paint_road_line(x0, y0, x1, y1, half_w=1, palette=DIRT_2X2)

    # Cobblestone town plazas (layered over dirt so zero transparency gaps!)
    for px, py, hw, hh in [
        (36, 158, 5, 3),   # Elwin Village Plaza
        (30, 96, 4, 3),    # Mist Village Plaza
        (144, 90, 5, 3),   # Sevenbridge Harbor Square
        (224, 154, 4, 3),  # Emerald Shrine Clearing
        (242, 28, 5, 3),   # Dawn Hills Village Square
    ]:
        for y in range(py - hh, py + hh + 1):
            for x in range(px - hw, px + hw + 1):
                if land_mask[idx(x, y)]:
                    set_ground(x, y, pat_tile(DIRT_2X2, x, y), solid=False)
                    add_overlay(x, y, pat_tile(COBBLE_2X2, x, y), solid=False)
                    road_cells.add((x, y))

    # ── 3. Red Palace Courtyard & Black Citadel Interiors (palaceCells) ──────
    # Red Palace Royal Courtyard (Continent 4: x=212..236, y=76..94)
    for y in range(76, 95):
        for x in range(212, 237):
            k = str(idx(x, y))
            on_edge = (x in (212, 236) or y in (76, 94))
            is_gate = (221 <= x <= 227) or (83 <= y <= 88)
            if on_edge and not is_gate:
                is_win = (y in (76, 94)) and (x % 4 == 0)
                palace_cells[k] = "r6_window" if is_win else "r6_wall"
                collisions_set.add(idx(x, y))
            elif (222 <= x <= 226) or (85 <= y <= 87):
                palace_cells[k] = "r6_carpet"
                collisions_set.discard(idx(x, y))
            else:
                palace_cells[k] = "r6_floor"
                collisions_set.discard(idx(x, y))
    for bx, by in ((216, 79), (232, 79), (216, 91), (232, 91)):
        palace_cells[str(idx(bx, by))] = "r6_brazier"
        collisions_set.add(idx(bx, by))
    for px, py in ((219, 80), (229, 80), (219, 90), (229, 90)):
        palace_cells[str(idx(px, py))] = "r6_pillar"
        collisions_set.add(idx(px, py))

    # Black Citadel Gothic Hall (Continent 6 West: x=144..196, y=14..38)
    for y in range(14, 39):
        for x in range(144, 197):
            k = str(idx(x, y))
            on_edge = (x in (144, 196) or y in (14, 38))
            is_gate = (167 <= x <= 173) or (26 <= y <= 32)
            if on_edge and not is_gate:
                is_win = (y in (14, 38)) and (x % 5 == 0)
                palace_cells[k] = "r8_window" if is_win else "r8_wall"
                collisions_set.add(idx(x, y))
            elif (168 <= x <= 172) or (28 <= y <= 30):
                palace_cells[k] = "r8_carpet"
                collisions_set.discard(idx(x, y))
            else:
                palace_cells[k] = "r8_floor"
                collisions_set.discard(idx(x, y))
    for bx, by in ((150, 18), (190, 18), (150, 34), (190, 34)):
        palace_cells[str(idx(bx, by))] = "r8_brazier"
        collisions_set.add(idx(bx, by))
    for px, py in ((158, 19), (182, 19), (158, 33), (182, 33)):
        palace_cells[str(idx(px, py))] = "r8_pillar"
        collisions_set.add(idx(px, py))

    # Black Marsh dark glowing lava/mire pools (Continent 5)
    for my in (22, 23, 44, 45):
        for mx in range(44, 52):
            ci = idx(mx, my)
            collisions_set.add(ci)
            black_lava_cells.append(ci)

    # ── 4. Authentic BrowserQuest Architectural & Nature Stamps ──────────────
    protected: set[tuple[int, int]] = set(road_cells)
    occupied_decor: set[tuple[int, int]] = set()
    for _ep, (_rid, ex, ey) in EPISODE_SPOTS.items():
        for dy in range(-3, 4):
            for dx in range(-3, 4):
                protected.add((ex + dx, ey + dy))
    for c in CONTINENTS:
        wx, wy = c["waypoint"]
        for dy in range(-3, 4):
            for dx in range(-3, 4):
                protected.add((wx + dx, wy + dy))
    # Protect Red Palace landmark footprint
    for dy in range(-1, 6):
        for dx in range(-1, 7):
            occupied_decor.add((221 + dx, 71 + dy))

    def mark_decor(x0: int, y0: int, sw: int, sh: int, pad: int = 0) -> None:
        for dy in range(-pad, sh + pad):
            for dx in range(-pad, sw + pad):
                occupied_decor.add((x0 + dx, y0 + dy))

    def can_stamp(x0: int, y0: int, sw: int, sh: int, ignore_protected: bool = False) -> bool:
        for dy in range(sh):
            for dx in range(sw):
                x, y = x0 + dx, y0 + dy
                if not in_bounds(x, y):
                    return False
                i = idx(x, y)
                if not land_mask[i] or str(i) in palace_cells:
                    return False
                if (x, y) in occupied_decor:
                    return False
                if not ignore_protected and (x, y) in protected:
                    return False
        return True

    def stamp_block(x0: int, y0: int, base_tid: int, sw: int, sh: int, solid_rows: range, solid_cols: range | None = None, ignore_protected: bool = False) -> bool:
        if not can_stamp(x0, y0, sw, sh, ignore_protected=ignore_protected):
            return False
        for dy in range(sh):
            for dx in range(sw):
                tid = base_tid + dy * 20 + dx
                is_solid = (dy in solid_rows) and (solid_cols is None or dx in solid_cols)
                add_overlay(x0 + dx, y0 + dy, tid, solid=is_solid)
        mark_decor(x0, y0, sw, sh, pad=0)
        return True

    def stamp_house_red(x0: int, y0: int) -> None:
        # 7x9 BrowserQuest red-roofed gable house (base 204), solid walls rows 4..8 except center door
        if not can_stamp(x0, y0, 7, 9, ignore_protected=True):
            return
        for dy in range(9):
            for dx in range(7):
                tid = 204 + dy * 20 + dx
                if dy == 7 and dx in (2, 3, 4):
                    tid = 1661 + (dx - 2)
                elif dy == 8 and dx in (2, 3, 4):
                    tid = 1681 + (dx - 2)
                solid = (4 <= dy <= 8) and not (dy == 8 and dx == 3)
                add_overlay(x0 + dx, y0 + dy, tid, solid=solid)
        mark_decor(x0, y0, 7, 9, pad=1)

    def stamp_house_blue_side(x0: int, y0: int) -> None:
        # 6x8 BrowserQuest blue-roofed side-gable house (base 45)
        if not can_stamp(x0, y0, 6, 8, ignore_protected=True):
            return
        for dy in range(8):
            for dx in range(6):
                tid = 45 + dy * 20 + dx
                solid = (2 <= dy <= 6)
                add_overlay(x0 + dx, y0 + dy, tid, solid=solid)
        mark_decor(x0, y0, 6, 8, pad=1)

    def stamp_house_blue_gable(x0: int, y0: int) -> None:
        # 7x10 BrowserQuest blue-roofed gable house (base 1453)
        if not can_stamp(x0, y0, 7, 10, ignore_protected=True):
            return
        for dy in range(10):
            for dx in range(7):
                tid = 1453 + dy * 20 + dx
                solid = (4 <= dy <= 8) and (dx <= 5)
                add_overlay(x0 + dx, y0 + dy, tid, solid=solid)
        mark_decor(x0, y0, 7, 10, pad=1)

    def stamp_well(x0: int, y0: int) -> None:
        # 3x4 BrowserQuest village well (281..343)
        if not can_stamp(x0, y0, 3, 4, ignore_protected=True):
            return
        rows = [(281, 282, 0), (301, 302, 0), (321, 322, 323), (341, 342, 343)]
        for dy, r in enumerate(rows):
            for dx, tid in enumerate(r):
                if tid:
                    add_overlay(x0 + dx, y0 + dy, tid, solid=(dy >= 2 and dx < 2))
        mark_decor(x0, y0, 3, 4, pad=1)

    def stamp_fence_h(x0: int, y0: int, length: int) -> None:
        for dx in range(length):
            x = x0 + dx
            if not in_bounds(x, y0) or not land_mask[idx(x, y0)] or (x, y0) in protected or (x, y0) in occupied_decor:
                continue
            tid = 736 if dx == 0 else (739 if dx == length - 1 else 738)
            add_overlay(x, y0, tid, solid=True)
            occupied_decor.add((x, y0))

    def stamp_oak(x0: int, y0: int) -> None:
        stamp_block(x0, y0, 213, 4, 5, solid_rows=range(3, 5), solid_cols=range(1, 3))

    def stamp_palm(x0: int, y0: int) -> None:
        # 4x5 BrowserQuest palm tree including cast shadow tiles 1864 & 1884
        if not can_stamp(x0, y0, 4, 5):
            return
        rows = [
            (1821, 1822, 1823, 0),
            (1841, 1842, 1843, 0),
            (1861, 1862, 1863, 1864),
            (1881, 1882, 1883, 1884),
            (1901, 1902, 1903, 0),
        ]
        for dy, r in enumerate(rows):
            for dx, tid in enumerate(r):
                if tid:
                    add_overlay(x0 + dx, y0 + dy, tid, solid=(dy == 4 and dx == 1))
        mark_decor(x0, y0, 4, 5, pad=0)

    def stamp_dead_tree(x0: int, y0: int) -> None:
        stamp_block(x0, y0, 814, 3, 4, solid_rows=range(3, 4), solid_cols=range(1, 2))

    def stamp_crypt(x0: int, y0: int) -> None:
        stamp_block(x0, y0, 1857, 3, 4, solid_rows=range(1, 4), solid_cols=range(0, 3), ignore_protected=True)

    def stamp_tent(x0: int, y0: int) -> None:
        # 3x3 BrowserQuest tent including right cast shadow column (143, 163, 183)
        stamp_block(x0, y0, 141, 3, 3, solid_rows=range(1, 3), solid_cols=range(0, 2), ignore_protected=True)

    def stamp_cactus(x0: int, y0: int) -> None:
        stamp_block(x0, y0, 332, 2, 2, solid_rows=range(1, 2), solid_cols=range(0, 1))

    def stamp_boulder(x0: int, y0: int) -> None:
        # 3x3 BrowserQuest boulder including right edge & shadow column (20, 40, 60)
        stamp_block(x0, y0, 18, 3, 3, solid_rows=range(1, 3), solid_cols=range(0, 2))

    def stamp_campfire(x: int, y: int) -> None:
        if in_bounds(x, y) and land_mask[idx(x, y)]:
            add_overlay(x, y, 241, solid=True)

    def stamp_gravestone(x: int, y: int) -> None:
        if can_stamp(x, y, 1, 2):
            add_overlay(x, y, 101, solid=False)
            add_overlay(x, y + 1, 121, solid=True)

    # ── Place unique Continent Villages & Settlements (NO copy-pasted BQ layouts!) ─
    # Continent 0: Elwin Snowfield Village + Northern Tundra Tent Camp
    stamp_house_red(22, 145)
    stamp_house_blue_side(44, 145)
    stamp_house_blue_gable(22, 164)
    stamp_house_red(45, 164)
    stamp_well(42, 156)
    stamp_fence_h(22, 163, 7)
    stamp_fence_h(45, 163, 7)
    stamp_campfire(38, 160)
    # Northern Tundra Tent Camp (EP 7)
    stamp_tent(76, 166)
    stamp_tent(80, 166)
    stamp_tent(87, 166)
    stamp_campfire(81, 170)

    # Continent 1: Crimson Desert Caravan Oasis & Canyon Outpost
    stamp_tent(112, 146)
    stamp_tent(116, 144)
    stamp_campfire(115, 150)
    stamp_tent(146, 152)
    stamp_tent(158, 152)
    stamp_campfire(152, 158)
    stamp_well(136, 152)

    # Continent 2: Emerald Sanctuary Woodland Shrine Village
    stamp_house_blue_gable(208, 141)
    stamp_house_blue_side(232, 142)
    stamp_house_red(210, 162)
    stamp_well(228, 154)
    stamp_fence_h(208, 160, 8)
    stamp_campfire(220, 156)

    # Continent 3: Mist Village (West Isle), Wind Isle Sanctum (Center), Sevenbridge Port (East)
    stamp_house_red(20, 84)
    stamp_house_blue_side(39, 85)
    stamp_house_blue_gable(20, 99)
    stamp_well(36, 95)
    stamp_fence_h(20, 98, 6)
    # Wind Isle camp
    stamp_tent(88, 84)
    stamp_tent(102, 84)
    stamp_campfire(96, 88)
    # Sevenbridge Harbor Town
    stamp_house_blue_gable(136, 77)
    stamp_house_blue_side(152, 77)
    stamp_house_red(138, 95)
    stamp_well(148, 92)
    stamp_fence_h(136, 94, 7)

    # Continent 5: Black Marsh Crypt Settlement
    stamp_crypt(26, 32)
    stamp_crypt(52, 22)
    stamp_crypt(74, 24)
    stamp_crypt(84, 30)
    stamp_campfire(58, 33)

    # Continent 6: Dawn Hills Epilogue Village (East side of Continent 6)
    stamp_house_red(228, 17)
    stamp_house_blue_gable(248, 16)
    stamp_house_blue_side(230, 32)
    stamp_well(244, 26)
    stamp_fence_h(228, 31, 6)
    stamp_campfire(238, 28)

    # ── Scatter Natural BrowserQuest Groves, Palms, Cacti, Dead Trees & Boulders ─
    rng = random.Random(20261209)
    for c in CONTINENTS:
        cid = c["id"]
        theme = c["biomeTheme"]
        x0, y0, x1, y1 = c["x"] + 3, c["y"] + 3, c["x"] + c["w"] - 5, c["y"] + c["h"] - 5
        attempts = 110 if cid in (0, 2, 3, 5) else 75
        for _ in range(attempts):
            tx = rng.randint(x0, x1)
            ty = rng.randint(y0, y1)
            if cid == 6 and tx < 216:
                continue  # keep Black Citadel hall clean
            if theme == "snow_village":
                if tx < 56:
                    stamp_oak(tx, ty) if rng.random() < 0.85 else stamp_boulder(tx, ty)
                elif rng.random() < 0.65:
                    stamp_oak(tx, ty)
                elif rng.random() < 0.55:
                    stamp_dead_tree(tx, ty)
                else:
                    stamp_boulder(tx, ty)
            elif theme == "crimson_cliff":
                if rng.random() < 0.55:
                    stamp_cactus(tx, ty)
                elif rng.random() < 0.65:
                    stamp_boulder(tx, ty)
                else:
                    stamp_dead_tree(tx, ty)
            elif theme == "oak_sanctuary":
                if rng.random() < 0.85:
                    stamp_oak(tx, ty)
                else:
                    stamp_boulder(tx, ty)
            elif theme == "mist_lake":
                if tx < 65:
                    stamp_oak(tx, ty) if rng.random() < 0.8 else stamp_boulder(tx, ty)
                elif tx < 125:
                    stamp_palm(tx, ty) if rng.random() < 0.8 else stamp_boulder(tx, ty)
                else:
                    stamp_oak(tx, ty) if rng.random() < 0.5 else stamp_palm(tx, ty)
            elif theme == "red_palace":
                if rng.random() < 0.5:
                    stamp_boulder(tx, ty)
                else:
                    stamp_dead_tree(tx, ty)
            elif theme == "black_marsh":
                r = rng.random()
                if r < 0.55:
                    stamp_dead_tree(tx, ty)
                elif r < 0.82:
                    stamp_gravestone(tx, ty)
                else:
                    stamp_boulder(tx, ty)
            elif theme == "black_citadel":
                # Dawn Hills eastern meadow
                if rng.random() < 0.82:
                    stamp_oak(tx, ty)
                else:
                    stamp_boulder(tx, ty)

    # ── 5. Animated BrowserQuest Ocean Shoreline Wave Border ─────────────────
    for y in range(2, H - 2):
        for x in range(2, W - 2):
            i = idx(x, y)
            if data[i] == WATER_TILE and land_mask[idx(x, y - 1)]:
                # South-facing beach shoreline wave foam (tile 1801!)
                data[i] = 1801

    # Outer ocean border stays solid
    for x in range(W):
        for y in (0, 1, H - 2, H - 1):
            set_ground(x, y, WATER_TILE, solid=True)
    for y in range(H):
        for x in (0, 1, W - 2, W - 1):
            set_ground(x, y, WATER_TILE, solid=True)

    # ── 6. Clear Episode Quest Spots & Build World Entities ──────────────────
    def ensure_walkable(x: int, y: int) -> tuple[int, int]:
        if in_bounds(x, y) and idx(x, y) not in collisions_set:
            return (x, y)
        for r in range(1, 10):
            for dy in range(-r, r + 1):
                for dx in range(-r, r + 1):
                    nx, ny = x + dx, y + dy
                    if in_bounds(nx, ny) and idx(nx, ny) not in collisions_set:
                        return (nx, ny)
        set_ground(x, y, pat_tile(DIRT_2X2, x, y), solid=False)
        return (x, y)

    waypoints = []
    for c in CONTINENTS:
        wx, wy = ensure_walkable(*c["waypoint"])
        waypoints.append({"id": f"wp-reg-{c['id']}", "regionId": c["id"], "x": wx, "y": wy})

    # ONLY Red Palace grand pixel-art exterior facade as custom landmark (Requirement 4)
    landmarks = [
        {
            "key": "red_palace_facade",
            "regionId": 4,
            "x": 221,
            "y": 71,
            "wTiles": 6.0,
            "hTiles": 5.0,
        }
    ]
    # ZERO external props (Requirement 2)
    props: list[dict] = []

    # Field Elites (2 per continent = 14 total)
    ELITE_SPECS = [
        (0, 66, 148, "crimsonraider", "설원 토벌대 척후병", "Snowfield Vanguard Scout"),
        (0, 80, 166, "crimsonraider", "은빛 설원 토벌대장", "Silver Tundra Raider Captain"),
        (1, 128, 162, "crimsonraider", "볼튼의 적색 약탈단장", "Crimson Raider Captain"),
        (1, 160, 148, "ogre", "붉은 협곡 거인 약탈자", "Crimson Canyon Brute"),
        (2, 214, 168, "ogre", "에메랄드 숲 수호 거인", "Emerald Grove Brute"),
        (2, 248, 158, "managolem", "고대 성소 골렘", "Ancient Sanctuary Golem"),
        (3, 42, 96, "mistassassin", "안개 호수 자객", "Mist Lake Assassin"),
        (3, 100, 84, "eye", "바람섬 결계 감시안", "Wind Isle Barrier Eye"),
        (3, 154, 96, "corsair", "칠교항구 포격 대장", "Sevenbridge Corsair Captain"),
        (4, 206, 92, "palaceguard", "붉은 유리 근위대장", "Red Glass Guard Captain"),
        (4, 240, 88, "managolem", "아다만티움 석실 수호자", "Adamantium Vault Guardian"),
        (5, 48, 38, "swampcolossus", "검은 늪의 고대 수호자", "Black Marsh Guardian"),
        (5, 76, 36, "spectre", "유사강 원령 군주", "Quicksand Wraith Lord"),
        (6, 162, 26, "deathknight", "사령 기사단 정예장", "Necro Legion Commander"),
    ]
    field_elites = []
    for ei, (rid, ex, ey, mkind, nko, nen) in enumerate(ELITE_SPECS):
        ex, ey = ensure_walkable(ex, ey)
        field_elites.append({
            "id": f"elite-{ei}",
            "regionId": rid,
            "x": ex,
            "y": ey,
            "mobKind": mkind,
            "nameKo": nko,
            "nameEn": nen,
            "quoteKo": f"{nko}: 감히 이곳을 지나가려 하느냐!",
            "quoteEn": f"{nen}: Halt, challenger!",
        })

    # World Chests (2 per continent = 14 total)
    CHEST_SPECS = [
        (0, 28, 156), (0, 70, 168),
        (1, 118, 164), (1, 158, 166),
        (2, 204, 146), (2, 244, 164),
        (3, 26, 86), (3, 96, 102), (3, 156, 86),
        (4, 214, 96), (4, 238, 66),
        (5, 32, 26), (5, 86, 38),
        (6, 180, 34), (6, 250, 32),
    ]
    world_chests = []
    for ci_idx, (rid, cx, cy) in enumerate(CHEST_SPECS):
        cx, cy = ensure_walkable(cx, cy)
        world_chests.append({
            "id": f"ow-chest-{ci_idx}",
            "regionId": rid,
            "x": cx,
            "y": cy,
            "items": TIER_ITEMS_BY_REGION[min(6, rid)],
        })

    # Roaming Mobs (spread naturally across all 7 continents)
    ROAM_POOL = {
        0: ["crimsonraider", "skeleton", "palaceguard"],
        1: ["crimsonraider", "ogre", "mistassassin"],
        2: ["managolem", "ogre", "crimsonraider"],
        3: ["corsair", "mistassassin", "eye"],
        4: ["palaceguard", "spectre", "wizard"],
        5: ["spectre", "ogre", "wizard"],
        6: ["deathknight", "wizard", "palaceguard"],
    }
    ROAM_SPOTS = [
        (0, 50, 156), (0, 64, 150), (0, 74, 146), (0, 70, 164), (0, 54, 168),
        (1, 114, 158), (1, 132, 148), (1, 144, 162), (1, 162, 158), (1, 140, 170),
        (2, 198, 154), (2, 214, 148), (2, 236, 160), (2, 250, 148), (2, 224, 168),
        (3, 38, 86), (3, 44, 98), (3, 88, 96), (3, 104, 88), (3, 148, 84), (3, 158, 92),
        (4, 200, 88), (4, 210, 70), (4, 232, 70), (4, 246, 86), (4, 236, 98),
        (5, 38, 38), (5, 52, 32), (5, 68, 38), (5, 84, 34), (5, 48, 22),
        (6, 138, 28), (6, 156, 32), (6, 178, 26), (6, 192, 30), (6, 226, 30),
    ]
    roaming_mobs = []
    for ri, (rid, rx, ry) in enumerate(ROAM_SPOTS):
        rx, ry = ensure_walkable(rx, ry)
        pool = ROAM_POOL[rid]
        roaming_mobs.append({
            "id": f"roam-{rid}-{ri}",
            "regionId": rid,
            "x": rx,
            "y": ry,
            "mobKind": pool[ri % len(pool)],
        })

    # ── 7. Full Open-World BFS Reachability Verification ─────────────────────
    start_pt = (waypoints[0]["x"], waypoints[0]["y"])
    q = deque([start_pt])
    visited = {start_pt}
    while q:
        ux, uy = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = ux + dx, uy + dy
            if 0 <= nx < W and 0 <= ny < H and (nx, ny) not in visited and idx(nx, ny) not in collisions_set:
                visited.add((nx, ny))
                q.append((nx, ny))

    for wp in waypoints:
        assert (wp["x"], wp["y"]) in visited, f"Waypoint {wp['id']} unreachable!"
    for ep, (rid, ex, ey) in EPISODE_SPOTS.items():
        ex2, ey2 = ensure_walkable(ex, ey)
        EPISODE_SPOTS[ep] = (rid, ex2, ey2)
        assert (ex2, ey2) in visited, f"Episode {ep} at {(ex2, ey2)} unreachable!"
    for fe in field_elites:
        assert (fe["x"], fe["y"]) in visited, f"Elite {fe['id']} unreachable!"
    for ch in world_chests:
        assert (ch["x"], ch["y"]) in visited, f"Chest {ch['id']} unreachable!"

    regions_out = [
        {
            "id": c["id"],
            "zone": c["zone"],
            "biomeTheme": c["biomeTheme"],
            "nameKo": c["nameKo"],
            "nameEn": c["nameEn"],
            "x": c["x"],
            "y": c["y"],
            "w": c["w"],
            "h": c["h"],
            "color": c["color"],
            "episodes": c["episodes"],
        }
        for c in CONTINENTS
    ]

    world_json = {
        "width": W,
        "height": H,
        "tilesize": 16,
        "collisions": sorted(collisions_set),
        "high": sorted(high_set),
        "animated": wc.get("animated", {}),
        "sceneryTiles": {str(WATER_TILE): "water"},
        "blackLavaCells": sorted(set(black_lava_cells)),
        "palaceCells": palace_cells,
        "data": data,
        "regions": regions_out,
        "gates": [],  # GTA-style seamless open world: ZERO locked barriers!
        "waypoints": waypoints,
        "fieldElites": field_elites,
        "worldChests": world_chests,
        "roamingMobs": roaming_mobs,
        "landmarks": landmarks,
        "props": props,
    }
    MAP_OUT.write_text(json.dumps(world_json), "utf-8")

    # Auto-generate src/quest/episodeWorldSpots.ts so storyCampaign.ts stays 100% synced
    ts_lines = [
        "// Auto-generated by scripts/build-quest-openworld-map.py — DO NOT EDIT MANUALLY",
        "export interface EpisodeWorldSpot {",
        "  regionId: number;",
        "  x: number;",
        "  y: number;",
        "}",
        "",
        "export const EPISODE_WORLD_SPOTS: Record<number, EpisodeWorldSpot> = {",
    ]
    for ep in sorted(EPISODE_SPOTS.keys()):
        rid, ex, ey = EPISODE_SPOTS[ep]
        ts_lines.append(f"  {ep}: {{ regionId: {rid}, x: {ex}, y: {ey} }},")
    ts_lines.append("};")
    ts_lines.append("")
    EP_TS_OUT.write_text("\n".join(ts_lines), "utf-8")

    ocean_count = sum(1 for v in data if v == WATER_TILE or v == 1801)
    print(
        f"Generated {MAP_OUT}: {W}x{H} | continents={len(regions_out)}, "
        f"walkableLand={len(visited)}, oceanTiles={ocean_count}, "
        f"landmarks={len(landmarks)}, props={len(props)}, "
        f"elites={len(field_elites)}, chests={len(world_chests)}, roaming={len(roaming_mobs)}"
    )


if __name__ == "__main__":
    main()
