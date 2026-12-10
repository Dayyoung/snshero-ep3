#!/usr/bin/env python3
"""
Build SNSHero's WoW-style Unified Continent Open-World Map (280 x 200):
  - Single seamless unified landmass (NO artificial separate islands!)
  - Central Han-style Great River flowing West <-> East across the heart of the continent,
    crossed by 4 sturdy wooden/stone bridges.
  - Central Siege Castle positioned on the strategic riverfront crossroads (x=126..150, y=72..90)
    for the 30-minute Siege World Event.
  - 7 Webtoon/Novel-inspired regions with rich lore terrain & atmosphere:
      0. 엘윈 설원 (Elwin Snowfield) — EP 1,2,4,5,6,7
      1. 붉은 사막 · 적갈기 협곡 (Crimson Desert & Canyon) — EP 3,8
      2. 에메랄드 숲 · 성소 (Emerald Sanctuary) — EP 11,12,13
      3. 안개 호수 · 바람섬 · 칠교 (Mist Lake & Windshore) — EP 14..22
      4. 붉은 궁정 · 용의 석굴 (Red Palace & Dragon Cavern) — EP 9,10,23..29
      5. 검은 늪 · 유사강 (Black Marsh & Poison Lava) — EP 30..33 (toxic lava rivers/pools!)
      6. 검은 성채 · 새벽의 언덕 (Black Citadel & Dawn Hills) — EP 34..40
  - BrowserQuest-style 3-Zone Base Village organically connected at the bottom of the continent
    (y=158..193):
      - 기본구역 (Basic Zone): 금고, 무기고, 제단, 보상메일함, 대장간, 보급소
      - 전투구역 (Combat Zone): 실시간 랭킹탑, 무한의탑
      - 오락구역 (Entertainment Zone): 도서관, 영화관, 연주장, 오락실, 선술집

Outputs:
  - public/quest-assets/maps/snshero_world.json
  - src/quest/episodeWorldSpots.ts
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
H = 228
WATER_TILE = 1820

# Ground 2x2 tile palettes directly from BrowserQuest tilesheet.png
GRASS_2X2 = [179, 180, 199, 200]
GRASS_TUFT = [159, 160, 179, 200]
DIRT_2X2 = [15, 16, 35, 36]
FOREST_ROAD = [558, 559, 558, 559]
SAND_2X2 = [299, 300, 319, 320]
DESERT_2X2 = [871, 872, 891, 892]
MARSH_2X2 = [546, 547, 566, 567]
CAVE_FLOOR = [552, 572, 552, 572]
COBBLE_2X2 = [415, 416, 435, 436]

# 7 Unified Continent Regions
CONTINENTS = [
    {
        "id": 0,
        "zone": "village",
        "biomeTheme": "snow_village",
        "nameKo": "엘윈 설원",
        "nameEn": "Elwin Snowfield",
        "x": 14, "y": 108, "w": 82, "h": 48,
        "color": "#bae6fd",
        "waypoint": (46, 134),
        "episodes": [1, 2, 4, 5, 6, 7],
    },
    {
        "id": 1,
        "zone": "desert",
        "biomeTheme": "crimson_cliff",
        "nameKo": "붉은 사막 · 적갈기 협곡",
        "nameEn": "Crimson Desert & Canyon",
        "x": 96, "y": 108, "w": 86, "h": 48,
        "color": "#f87171",
        "waypoint": (138, 134),
        "episodes": [3, 8],
    },
    {
        "id": 2,
        "zone": "forest",
        "biomeTheme": "oak_sanctuary",
        "nameKo": "에메랄드 숲 · 성소",
        "nameEn": "Emerald Sanctuary",
        "x": 182, "y": 108, "w": 84, "h": 48,
        "color": "#4ade80",
        "waypoint": (224, 134),
        "episodes": [11, 12, 13],
    },
    {
        "id": 3,
        "zone": "beach",
        "biomeTheme": "mist_lake",
        "nameKo": "안개 호수 · 바람섬 · 칠교",
        "nameEn": "Mist Lake & Windshore",
        "x": 14, "y": 54, "w": 108, "h": 44,
        "color": "#38bdf8",
        "waypoint": (66, 76),
        "episodes": [14, 15, 16, 17, 18, 19, 20, 21, 22],
    },
    {
        "id": 4,
        "zone": "lavaland",
        "biomeTheme": "red_palace",
        "nameKo": "붉은 궁정 · 용의 석굴",
        "nameEn": "Red Palace & Dragon Cavern",
        "x": 156, "y": 54, "w": 110, "h": 44,
        "color": "#fb7185",
        "waypoint": (222, 82),
        "episodes": [9, 10, 23, 24, 25, 26, 27, 28, 29],
    },
    {
        "id": 5,
        "zone": "forest",
        "biomeTheme": "black_marsh",
        "nameKo": "검은 늪 · 독용암 지대",
        "nameEn": "Black Marsh & Poison Lava",
        "x": 14, "y": 12, "w": 108, "h": 42,
        "color": "#a855f7",
        "waypoint": (64, 34),
        "episodes": [30, 31, 32, 33],
    },
    {
        "id": 6,
        "zone": "boss",
        "biomeTheme": "black_citadel",
        "nameKo": "검은 성채 · 새벽의 언덕",
        "nameEn": "Black Citadel & Dawn Hills",
        "x": 122, "y": 12, "w": 144, "h": 42,
        "color": "#c084fc",
        "waypoint": (170, 30),
        "episodes": [34, 35, 36, 37, 38, 39, 40],
    },
]

# Central Siege Castle metadata (north bank of central Great River)
SIEGE_CASTLE = {
    "x": 126,
    "y": 72,
    "w": 24,
    "h": 18,
    "gateX": 138,
    "gateY": 90,
    "flagX": 138,
    "flagY": 79,
    "nameKo": "중앙 공성전 성채",
    "nameEn": "Central Siege Citadel",
}

# 3-Zone Compact BrowserQuest Base Village at the bottom of the unified continent (x=96..184, y=160..192)
HUB_SPAWN = (140, 178)
HUB_ZONE_SIGNS = [
    {
        "id": "basic",
        "x": 112,
        "y": 162,
        "labelKo": "기본구역",
        "labelEn": "BASIC ZONE",
        "subKo": "금고·무기고·제단·메일·대장간·보급소",
        "subEn": "Bank·Armory·Altar·Mail·Forge·Supply",
        "color": "#f59e0b",
    },
    {
        "id": "combat",
        "x": 140,
        "y": 162,
        "labelKo": "전투구역",
        "labelEn": "COMBAT ZONE",
        "subKo": "실시간 랭킹탑 · 무한의탑",
        "subEn": "Ranking Tower · Infinite Tower",
        "color": "#ef4444",
    },
    {
        "id": "entertainment",
        "x": 167,
        "y": 162,
        "labelKo": "오락구역",
        "labelEn": "ENTERTAINMENT ZONE",
        "subKo": "도서관·영화관·연주장·오락실·선술집",
        "subEn": "Library·Cinema·Concert·Arcade·Tavern",
        "color": "#38bdf8",
    },
]

# Compact spacing (1-2 tiles between houses, 4 tiles between zones) for effortless navigation!
# (id, zoneId, houseStyle, x, y, doorX, doorY, flagColor, labelKo, labelEn)
HUB_BUILDINGS = [
    # 기본구역 (Basic Zone: West, x=100..124)
    ("bank", "basic", "red", 100, 165, 103, 174, "#fbbf24", "금고", "Bank"),
    ("armory", "basic", "blue_gable", 109, 165, 112, 175, "#f59e0b", "무기고", "Armory"),
    ("altar", "basic", "blue_side", 118, 166, 121, 174, "#38bdf8", "제단", "Altar"),
    ("mailbox", "basic", "red", 100, 179, 103, 188, "#60a5fa", "보상메일함", "Mailbox"),
    ("shop", "basic", "blue_side", 109, 180, 112, 188, "#fb7185", "대장간", "Forge"),
    ("supply_shop", "basic", "red", 117, 179, 120, 188, "#facc15", "보급소", "Supply"),
    # 전투구역 (Combat Zone: Center, x=131..148)
    ("ranking_tower", "combat", "blue_gable", 131, 165, 134, 175, "#fde047", "실시간 랭킹탑", "Ranking"),
    ("infinite_tower", "combat", "red", 141, 165, 144, 174, "#c084fc", "무한의탑", "Inf. Tower"),
    # 오락구역 (Entertainment Zone: East, x=154..179)
    ("library", "entertainment", "blue_gable", 154, 165, 157, 175, "#a78bfa", "도서관", "Library"),
    ("cinema", "entertainment", "red", 163, 165, 166, 174, "#f43f5e", "영화관", "Cinema"),
    ("concert_hall", "entertainment", "blue_side", 172, 166, 175, 174, "#f59e0b", "연주장", "Concert"),
    ("arcade", "entertainment", "red", 156, 179, 159, 188, "#ec4899", "오락실", "Arcade"),
    ("tavern", "entertainment", "blue_gable", 166, 179, 169, 189, "#34d399", "선술집", "Tavern"),
]

# Hand-crafted Episode 1..40 Main Quest (!) locations across the unified continent
EPISODE_SPOTS: dict[int, tuple[int, int, int]] = {
    # Region 0: Elwin Snowfield (SW, above Basic Zone)
    1:  (0, 46, 134),  # Elwin Snowfield Plaza
    2:  (0, 58, 122),  # Seven Pursuers Pine Road
    4:  (0, 72, 134),  # Northern Tundra Clearing
    5:  (0, 82, 120),  # Storm Watch Outpost
    6:  (0, 58, 144),  # Star-Breathing Shrine
    7:  (0, 80, 144),  # Traitor's Tent Camp
    # Region 1: Crimson Desert & Canyon (S-Center, above Combat Zone)
    3:  (1, 118, 124), # Mistfall Cliff Rim
    8:  (1, 154, 136), # Crimson Mane Canyon
    # Region 2: Emerald Sanctuary (SE, above Entertainment Zone)
    11: (2, 200, 142), # Underground Cellar Ruin
    12: (2, 224, 134), # Spring Graves Glade
    13: (2, 246, 122), # Emerald Staff Grove
    # Region 3: Mist Lake, Windshore & Sevenbridge (W-Center, north of Great River)
    14: (3, 30, 82),   # Mist Village Square
    15: (3, 46, 66),   # Mist Lake North Pier
    16: (3, 28, 64),   # Old Ruins Clearing
    17: (3, 66, 76),   # Windshore Landing
    18: (3, 82, 64),   # Dark Sanctum Pillars
    19: (3, 92, 82),   # Three Trials Plaza
    20: (3, 76, 86),   # Flower Fleet Cove
    21: (3, 108, 76),  # Sevenbridge Harbor Square
    22: (3, 114, 64),  # Isle Catapult Ridge
    # Region 4: Red Palace & Dragon Cavern (E-Center, north of Great River)
    9:  (4, 198, 86),  # Outer Palace Gate
    10: (4, 222, 86),  # Red Palace Grand Courtyard
    23: (4, 196, 62),  # Dragon Cavern Entrance
    24: (4, 224, 60),  # Sealed Vault Chamber
    25: (4, 246, 72),  # Crimson Wedding Hall
    26: (4, 248, 88),  # Sun Iron Gate
    27: (4, 208, 76),  # Twin Promises Terrace
    28: (4, 236, 78),  # Jade Council Courtyard
    29: (4, 222, 72),  # Queen of Wind Throne
    # Region 5: Black Marsh & Poison Lava (NW)
    30: (5, 34, 44),   # Four Sluices Wharf
    31: (5, 64, 34),   # Quicksand River Crossing
    32: (5, 90, 40),   # Whispering Deadwoods
    33: (5, 62, 20),   # Black Marsh Core Crypt
    # Region 6: Black Citadel & Dawn Hills (N-Center & NE)
    34: (6, 132, 32),  # Falling Citadel Gate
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


def river_center_y(x: int) -> float:
    """Smooth Han-river-like winding river flowing West to East across the center."""
    return 100.0 + 3.2 * math.sin(x * 0.042) + 1.4 * math.cos(x * 0.095)


def smin(a: float, b: float, k: float) -> float:
    """Polynomial smooth minimum for organic coastline blending."""
    h = max(k - abs(a - b), 0.0) / k
    return min(a, b) - h * h * k * 0.25


def sd_capsule(
    px: float, py: float, ax: float, ay: float, bx: float, by: float, ra: float, rb: float
) -> float:
    """Tapered capsule signed distance from (ax, ay, ra) to (bx, by, rb)."""
    pax, pay = px - ax, py - ay
    bax, bay = bx - ax, by - ay
    denom = bax * bax + bay * bay
    h = max(0.0, min(1.0, (pax * bax + pay * bay) / denom)) if denom > 0 else 0.0
    dx = pax - bax * h
    dy = pay - bay * h
    r = ra + (rb - ra) * h
    return math.hypot(dx, dy) - r


def tooth_island_sdf(x: float, y: float) -> float:
    """
    Natural Asymmetric Fantasy Continent Signed Distance Field (<= 0 is land, > 0 is ocean):
      - Upper continent: shifted northern bay/cusp, broader NW Black Marsh shoulder,
        sweeping NE Dawn Hills peninsula, deeper west-mid Mist Bay, convex east Red Palace bluff.
      - Lower peninsulas: asymmetric West Elwin cape (shorter, curved westward),
        Broad Central Base-Village peninsula (preserving x=98..184, y=160..192 with angled south tip),
        and longer SE Emerald peninsula + two small scenic coastal islets to break mirror symmetry.
    """
    # Subtle coordinate skew so the upper landmass leans naturally rather than mirroring x=140
    sx = x + 6.0 * math.sin((y - 84.0) * 0.028) - 4.0 * math.cos(y * 0.019)
    sy = y + 4.5 * math.sin((x - 120.0) * 0.022)

    cx0, cy0 = 138.0, 84.0
    rx0, ry0 = 126.0, 75.0
    nx = (sx - cx0) / rx0
    ny = (sy - cy0) / ry0

    # Offset northern bay toward west-center (x ~ 112) instead of center (140)
    north_bay = 0.095 * math.exp(-((x - 112.0) / 28.0) ** 2) if y < cy0 else 0.0
    # Secondary smaller cove in NE near x ~ 206
    ne_cove = 0.045 * math.exp(-((x - 208.0) / 18.0) ** 2) if y < 56.0 else 0.0
    # Deeper western Mist Bay pinch vs gentler eastern Red Palace indentation
    west_bay = 0.095 * math.exp(-((y - 104.0) / 20.0) ** 2) if x < cx0 else 0.0
    east_pinch = 0.042 * math.exp(-((y - 112.0) / 18.0) ** 2) if x >= cx0 else 0.0
    # Protruding headlands (NW Marsh headland, NE Dawn cape, East Palace bluff)
    nw_headland = 0.055 * math.exp(-(((x - 56.0) / 36.0) ** 2 + ((y - 34.0) / 26.0) ** 2))
    ne_cape = 0.068 * math.exp(-(((x - 246.0) / 30.0) ** 2 + ((y - 32.0) / 24.0) ** 2))
    east_bluff = 0.048 * math.exp(-(((x - 252.0) / 28.0) ** 2 + ((y - 86.0) / 22.0) ** 2))

    ang = math.atan2(ny, nx)
    wob = (
        1.0
        - north_bay
        - ne_cove
        - (west_bay + east_pinch) * (abs(nx) ** 1.8)
        + nw_headland
        + ne_cape
        + east_bluff
        + 0.034 * math.sin(ang * 3.0 + 0.45)
        + 0.026 * math.cos(ang * 5.0 - 0.95)
        + 0.018 * math.sin(ang * 7.0 + 1.85)
        + 0.011 * math.cos(ang * 11.0 - 2.3)
    )
    dist = (abs(nx) ** 3.1 + abs(ny) ** 3.1) ** (1.0 / 3.1)
    d_crown = (dist - wob) * 90.0

    # Three distinctly asymmetric southern peninsulas:
    # 1) West Elwin cape: slightly shorter, sweeping westward
    d_root_l = sd_capsule(x, y, 48.0, 144.0, 29.0, 184.0, 31.0, 14.0)
    # 2) East Emerald peninsula: longer, curving southeast
    d_root_r = sd_capsule(x, y, 228.0, 145.0, 249.0, 203.0, 32.0, 11.0)
    # 3) Central Base-Village peninsula: safely wraps HUB_BUILDINGS (x=98..184, y=160..192)
    #    with an asymmetric southern coastline leaning slightly east
    d_root_cl = sd_capsule(x, y, 113.0, 152.0, 116.0, 187.0, 32.0, 27.0)
    d_root_cr = sd_capsule(x, y, 168.0, 152.0, 166.0, 190.0, 32.0, 28.0)
    d_root_ctip = sd_capsule(x, y, 143.0, 168.0, 147.0, 202.0, 50.0, 18.0)
    d_root_c = smin(smin(d_root_cl, d_root_cr, 20.0), d_root_ctip, 18.0)

    root_wob = (
        2.1 * math.sin(x * 0.12 + y * 0.08 + 0.6)
        + 1.4 * math.cos(y * 0.15 - x * 0.07 - 0.9)
    )
    d_roots = min(d_root_l, d_root_r, d_root_c) + root_wob
    d_main = smin(d_crown, d_roots, 14.0)

    # Small natural offshore islets (southwest & far northeast) to reinforce organic asymmetry
    d_islet_sw = math.hypot((x - 74.0) / 1.25, (y - 203.0) / 0.85) - 7.5 + 0.8 * math.sin(x * 0.35 + y * 0.25)
    d_islet_ne = math.hypot((x - 266.0) / 0.9, (y - 18.0) / 1.1) - 5.5 + 0.6 * math.cos(x * 0.4 - y * 0.3)

    return min(d_main, d_islet_sw, d_islet_ne)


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
        land_mask[i] = tile != WATER_TILE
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

    # ── 1. Carve ONE Unified WoW-Style Continent Landmass ─────────────────────
    # Organic coastline surrounding a single contiguous landmass (x ~ 10..268, y ~ 10..194)
    def region_palette_at(x: int, y: int) -> list[int]:
        if y >= 156:
            return GRASS_2X2  # Southern 3-Zone Base Village lush BrowserQuest meadow
        if y >= 100:
            if x < 96:
                return GRASS_2X2       # Elwin Snowfield
            if x < 182:
                return DESERT_2X2      # Crimson Desert & Canyon
            return GRASS_2X2           # Emerald Sanctuary
        if y >= 54:
            if 122 <= x <= 154:
                return DIRT_2X2        # Central Siege Citadel highland
            if x < 122:
                return SAND_2X2 if (58 <= x <= 90 and y >= 70) else GRASS_2X2  # Mist Lake & Windshore
            if y < 68 and 192 <= x <= 240:
                return CAVE_FLOOR      # Dragon Cavern pocket
            return DIRT_2X2            # Red Palace plateau
        # Northern tier (y < 54)
        if x < 122:
            return MARSH_2X2           # Black Marsh & Poison Lava
        if x < 216:
            return CAVE_FLOOR          # Black Citadel
        return GRASS_2X2               # Dawn Hills sunlit meadow

    for y in range(4, H - 8):
        for x in range(6, W - 6):
            d = tooth_island_sdf(float(x), float(y))
            if d <= 0.0:
                pal = region_palette_at(x, y)
                if d > -4.2:
                    # Continuous, uniform sandy beach along the ENTIRE island & root coastline
                    set_ground(x, y, pat_tile(SAND_2X2, x, y), solid=False)
                else:
                    t = pat_tile(pal, x, y)
                    if pal is GRASS_2X2 and ((x * 7 + y * 13) % 17 == 0):
                        t = pat_tile(GRASS_TUFT, x, y)
                    set_ground(x, y, t, solid=False)

    # ── 2. Carve Central Han-Style Great River (West <-> East) + 4 Bridges ────
    river_half_w = 3
    for x in range(2, W - 2):
        ry = river_center_y(x)
        # Slightly wider estuary near coasts
        extra = 1 if (x < 22 or x > W - 24) else 0
        y0 = int(round(ry)) - river_half_w - extra
        y1 = int(round(ry)) + river_half_w + extra
        for y in range(max(2, y0), min(H - 2, y1 + 1)):
            set_ground(x, y, WATER_TILE, solid=True)

    # Also carve a scenic Mist Lake inlet north of Mist Village (x=34..54, y=68..76)
    for y in range(68, 76):
        for x in range(34, 54):
            dx = (x - 44) / 10.0
            dy = (y - 72) / 4.0
            if dx * dx + dy * dy <= 1.0:
                set_ground(x, y, WATER_TILE, solid=True)

    def build_bridge_v(x: int, y0: int, y1: int, width: int = 4) -> None:
        """Sturdy vertical wooden/stone bridge spanning the Central Great River."""
        for y in range(min(y0, y1), max(y0, y1) + 1):
            for dx in range(width):
                px = x + dx
                set_ground(px, y, WATER_TILE, solid=False)
                tid = 8 if dx == 0 else (9 if dx == width - 1 else (8 if dx % 2 == 0 else 9))
                add_overlay(px, y, tid, solid=False)

    # 4 Major Bridges across the Central Great River
    BRIDGE_XS = [44, 110, 164, 224]
    for bx in BRIDGE_XS:
        cy = int(round(river_center_y(bx)))
        build_bridge_v(bx, cy - 5, cy + 5, width=4)

    # ── 3. Roads, Plazas & 3-Zone Base Village Avenues ────────────────────────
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

    road_links = [
        # Southern continent east-west highway
        (30, 134, 250, 134),
        # Connectors from Southern highway down to the compact 3-Zone Base Village!
        (112, 134, 112, 177),   # Basic Zone connector
        (140, 134, 140, 182),   # Combat Zone & Hub Plaza connector
        (167, 134, 167, 177),   # Entertainment Zone connector
        # Compact Base Village horizontal main avenue & lower avenue + south dock trail
        (98, 176, 180, 176),
        (98, 190, 176, 190),
        (140, 190, 140, 212),
        # Scenic trails down into the West & East southern tooth roots
        (46, 134, 42, 186),
        (224, 134, 236, 186),
        # Connectors up to the 4 Great River Bridges
        (46, 64, 46, 134),
        (112, 64, 112, 134),
        (166, 64, 166, 134),
        (226, 60, 226, 134),
        # Central Siege Castle approach roads
        (112, 90, 166, 90),
        (138, 66, 138, 92),
        # Mid-north east-west highway (Mist Lake <-> Siege Castle <-> Red Palace)
        (26, 78, 126, 78),
        (150, 82, 252, 82),
        # Northern highway (Black Marsh <-> Black Citadel <-> Dawn Hills)
        (28, 34, 252, 30),
        (64, 20, 64, 66),
        (170, 16, 170, 66),
        (226, 28, 226, 62),
        # Episode branch spurs
        (58, 122, 58, 144), (80, 120, 80, 144),
        (118, 124, 118, 134), (154, 134, 154, 142),
        (200, 134, 200, 144), (246, 122, 246, 134),
    ]
    for x0, y0, x1, y1 in road_links:
        paint_road_line(x0, y0, x1, y1, half_w=1, palette=DIRT_2X2)

    # Cobblestone plazas (including the compact 3-Zone Base Village grand plaza!)
    for px, py, hw, hh in [
        (140, 179, 8, 3),  # 3-Zone Base Village Central Spawn Plaza
        (112, 176, 5, 2),  # Basic Zone Square
        (167, 176, 5, 2),  # Entertainment Zone Square
        (46, 134, 4, 3),   # Elwin Snowfield Outpost
        (138, 90, 5, 2),   # Siege Castle South Gate Courtyard
        (224, 134, 4, 3),  # Emerald Shrine Clearing
        (242, 28, 5, 3),   # Dawn Hills Village Square
    ]:
        for y in range(py - hh, py + hh + 1):
            for x in range(px - hw, px + hw + 1):
                if in_bounds(x, y) and land_mask[idx(x, y)]:
                    set_ground(x, y, pat_tile(DIRT_2X2, x, y), solid=False)
                    add_overlay(x, y, pat_tile(COBBLE_2X2, x, y), solid=False)
                    road_cells.add((x, y))

    # ── 4. Central Siege Castle, Red Palace, Black Citadel & Poison Lava ─────
    # Central Siege Castle (x=126..150, y=72..90) — styled with fortress walls & red carpet
    sx0, sy0, sw, sh = SIEGE_CASTLE["x"], SIEGE_CASTLE["y"], SIEGE_CASTLE["w"], SIEGE_CASTLE["h"]
    for y in range(sy0, sy0 + sh + 1):
        for x in range(sx0, sx0 + sw + 1):
            k = str(idx(x, y))
            on_edge = (x in (sx0, sx0 + sw) or y in (sy0, sy0 + sh))
            is_gate = (y == sy0 + sh and 135 <= x <= 141)
            if on_edge and not is_gate:
                palace_cells[k] = "r8_window" if (y in (sy0, sy0 + sh) and x % 4 == 0) else "r8_wall"
                collisions_set.add(idx(x, y))
            elif 136 <= x <= 140:
                palace_cells[k] = "r6_carpet"
                collisions_set.discard(idx(x, y))
            else:
                palace_cells[k] = "r8_floor"
                collisions_set.discard(idx(x, y))
    for bx, by in ((sx0 + 3, sy0 + 3), (sx0 + sw - 3, sy0 + 3), (sx0 + 3, sy0 + sh - 3), (sx0 + sw - 3, sy0 + sh - 3)):
        palace_cells[str(idx(bx, by))] = "r6_brazier"
        collisions_set.add(idx(bx, by))

    # Red Palace Royal Courtyard (Region 4: x=210..234, y=72..90)
    for y in range(72, 91):
        for x in range(210, 235):
            k = str(idx(x, y))
            on_edge = (x in (210, 234) or y in (72, 90))
            is_gate = (219 <= x <= 225) or (79 <= y <= 84)
            if on_edge and not is_gate:
                is_win = (y in (72, 90)) and (x % 4 == 0)
                palace_cells[k] = "r6_window" if is_win else "r6_wall"
                collisions_set.add(idx(x, y))
            elif (220 <= x <= 224) or (81 <= y <= 83):
                palace_cells[k] = "r6_carpet"
                collisions_set.discard(idx(x, y))
            else:
                palace_cells[k] = "r6_floor"
                collisions_set.discard(idx(x, y))
    for bx, by in ((214, 75), (230, 75), (214, 87), (230, 87)):
        palace_cells[str(idx(bx, by))] = "r6_brazier"
        collisions_set.add(idx(bx, by))
    for px, py in ((217, 76), (227, 76), (217, 86), (227, 86)):
        palace_cells[str(idx(px, py))] = "r6_pillar"
        collisions_set.add(idx(px, py))

    # Black Citadel Gothic Hall (Region 6 West: x=144..196, y=16..38)
    for y in range(16, 39):
        for x in range(144, 197):
            k = str(idx(x, y))
            on_edge = (x in (144, 196) or y in (16, 38))
            is_gate = (167 <= x <= 173) or (26 <= y <= 32)
            if on_edge and not is_gate:
                is_win = (y in (16, 38)) and (x % 5 == 0)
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

    # Black Marsh Webtoon Concept: Flowing Toxic Poison Lava Rivers & Pools (Region 5)
    # Two winding streams + volcanic poison lava pools that do NOT block the main roads/spots!
    lava_zones = [
        # West toxic lava pool
        (24, 24, 38, 29),
        # Central-North poison lava river
        (46, 22, 56, 27),
        # South-West poison lava mire
        (40, 42, 54, 47),
        # East poison lava fissure
        (74, 22, 92, 27),
        (78, 44, 96, 48),
    ]
    for lx0, ly0, lx1, ly1 in lava_zones:
        for my in range(ly0, ly1 + 1):
            for mx in range(lx0, lx1 + 1):
                if (mx, my) in road_cells:
                    continue
                if not land_mask[idx(mx, my)]:
                    continue
                ci = idx(mx, my)
                collisions_set.add(ci)
                black_lava_cells.append(ci)

    # ── 5. Authentic BrowserQuest Architectural & Nature Stamps ──────────────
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
    # Protect Hub zone signs & doors & spawn
    for zs in HUB_ZONE_SIGNS:
        for dy in range(-2, 3):
            for dx in range(-2, 3):
                protected.add((zs["x"] + dx, zs["y"] + dy))
    for b in HUB_BUILDINGS:
        _bid, _zid, _style, _bx, _by, dx0, dy0, _fc, _lko, _len = b
        for dy in range(-1, 3):
            for dx in range(-2, 3):
                protected.add((dx0 + dx, dy0 + dy))
    for dy in range(-3, 4):
        for dx in range(-4, 5):
            protected.add((HUB_SPAWN[0] + dx, HUB_SPAWN[1] + dy))
    # Protect Red Palace landmark footprint
    for dy in range(-1, 6):
        for dx in range(-1, 7):
            occupied_decor.add((219 + dx, 67 + dy))

    def mark_decor(x0: int, y0: int, sw_d: int, sh_d: int, pad: int = 0) -> None:
        for dy in range(-pad, sh_d + pad):
            for dx in range(-pad, sw_d + pad):
                occupied_decor.add((x0 + dx, y0 + dy))

    def can_stamp(x0: int, y0: int, sw_d: int, sh_d: int, ignore_protected: bool = False) -> bool:
        for dy in range(sh_d):
            for dx in range(sw_d):
                x, y = x0 + dx, y0 + dy
                if not in_bounds(x, y):
                    return False
                i = idx(x, y)
                if not land_mask[i] or str(i) in palace_cells or i in black_lava_cells:
                    return False
                if (x, y) in occupied_decor:
                    return False
                if not ignore_protected and (x, y) in protected:
                    return False
        return True

    def stamp_block(x0: int, y0: int, base_tid: int, sw_d: int, sh_d: int, solid_rows: range, solid_cols: range | None = None, ignore_protected: bool = False) -> bool:
        if not can_stamp(x0, y0, sw_d, sh_d, ignore_protected=ignore_protected):
            return False
        for dy in range(sh_d):
            for dx in range(sw_d):
                tid = base_tid + dy * 20 + dx
                is_solid = (dy in solid_rows) and (solid_cols is None or dx in solid_cols)
                add_overlay(x0 + dx, y0 + dy, tid, solid=is_solid)
        mark_decor(x0, y0, sw_d, sh_d, pad=0)
        return True

    def stamp_house_red(x0: int, y0: int, pad: int = 1) -> None:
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
        mark_decor(x0, y0, 7, 9, pad=pad)

    def stamp_house_blue_side(x0: int, y0: int, pad: int = 1) -> None:
        if not can_stamp(x0, y0, 6, 8, ignore_protected=True):
            return
        for dy in range(8):
            for dx in range(6):
                tid = 45 + dy * 20 + dx
                solid = (2 <= dy <= 6)
                add_overlay(x0 + dx, y0 + dy, tid, solid=solid)
        mark_decor(x0, y0, 6, 8, pad=pad)

    def stamp_house_blue_gable(x0: int, y0: int, pad: int = 1) -> None:
        if not can_stamp(x0, y0, 7, 10, ignore_protected=True):
            return
        for dy in range(10):
            for dx in range(7):
                tid = 1453 + dy * 20 + dx
                solid = (4 <= dy <= 8) and (dx <= 5)
                add_overlay(x0 + dx, y0 + dy, tid, solid=solid)
        mark_decor(x0, y0, 7, 10, pad=pad)

    def stamp_well(x0: int, y0: int) -> None:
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
        stamp_block(x0, y0, 141, 3, 3, solid_rows=range(1, 3), solid_cols=range(0, 2), ignore_protected=True)

    def stamp_cactus(x0: int, y0: int) -> None:
        stamp_block(x0, y0, 332, 2, 2, solid_rows=range(1, 2), solid_cols=range(0, 1))

    def stamp_boulder(x0: int, y0: int) -> None:
        stamp_block(x0, y0, 18, 3, 3, solid_rows=range(1, 3), solid_cols=range(0, 2))

    def stamp_campfire(x: int, y: int) -> None:
        if in_bounds(x, y) and land_mask[idx(x, y)]:
            add_overlay(x, y, 241, solid=True)

    def stamp_gravestone(x: int, y: int) -> None:
        if can_stamp(x, y, 1, 2):
            add_overlay(x, y, 101, solid=False)
            add_overlay(x, y + 1, 121, solid=True)

    # ── 5A. Stamp BrowserQuest 3-Zone Base Village Buildings (Bottom of Continent) ──
    for _bid, _zid, style, bx, by, _dx, _dy, _fc, _lko, _len in HUB_BUILDINGS:
        if style == "red":
            stamp_house_red(bx, by, pad=0)
        elif style == "blue_side":
            stamp_house_blue_side(bx, by, pad=0)
        else:
            stamp_house_blue_gable(bx, by, pad=0)

    # Village wells, fences, campfires, oak groves framing the compact 3 zones
    stamp_well(126, 178)
    stamp_well(150, 178)
    stamp_campfire(136, 181)
    stamp_campfire(144, 181)
    stamp_fence_h(98, 163, 8)
    stamp_fence_h(176, 163, 8)
    for ox, oy in [
        (92, 165), (92, 178), (94, 187), (183, 165), (183, 178), (182, 187),
    ]:
        stamp_oak(ox, oy)

    # ── 5B. Regional Webtoon-Concept Settlements & Landmarks ──────────────────
    # Region 0: Elwin Snowfield Outpost & Tundra Camp
    stamp_house_red(24, 122)
    stamp_house_blue_side(36, 122)
    stamp_well(34, 134)
    stamp_campfire(42, 136)
    stamp_tent(74, 140)
    stamp_tent(84, 140)
    stamp_campfire(80, 145)

    # Region 1: Crimson Desert Caravan Oasis & Canyon Outpost
    stamp_tent(110, 118)
    stamp_tent(122, 118)
    stamp_campfire(116, 124)
    stamp_tent(148, 128)
    stamp_tent(160, 128)
    stamp_well(136, 126)

    # Region 2: Emerald Sanctuary Woodland Shrine
    stamp_house_blue_gable(208, 120)
    stamp_house_blue_side(232, 120)
    stamp_well(228, 134)
    stamp_campfire(220, 136)

    # Region 3: Mist Lake, Windshore & Sevenbridge
    stamp_house_red(20, 72)
    stamp_house_blue_side(56, 62)
    stamp_tent(72, 70)
    stamp_house_blue_gable(98, 66)
    stamp_well(104, 78)

    # Region 5: Black Marsh Crypt Settlement
    stamp_crypt(26, 32)
    stamp_crypt(58, 22)
    stamp_crypt(84, 30)
    stamp_campfire(62, 34)

    # Region 6: Dawn Hills Epilogue Village
    stamp_house_red(228, 17)
    stamp_house_blue_gable(248, 16)
    stamp_house_blue_side(230, 32)
    stamp_well(244, 26)
    stamp_campfire(238, 28)

    # ── 5C. Scatter Regional Webtoon-Lore Flora, Rocks & Atmosphere Props ────
    rng = random.Random(20261210)
    for c in CONTINENTS:
        cid = c["id"]
        theme = c["biomeTheme"]
        x0, y0, x1, y1 = c["x"] + 3, c["y"] + 3, c["x"] + c["w"] - 5, c["y"] + c["h"] - 5
        attempts = 95 if cid in (0, 2, 3, 5) else 70
        for _ in range(attempts):
            tx = rng.randint(x0, x1)
            ty = rng.randint(y0, y1)
            if cid == 6 and tx < 216:
                continue
            if theme == "snow_village":
                if rng.random() < 0.72:
                    stamp_oak(tx, ty)
                elif rng.random() < 0.6:
                    stamp_boulder(tx, ty)
                else:
                    stamp_dead_tree(tx, ty)
            elif theme == "crimson_cliff":
                if rng.random() < 0.55:
                    stamp_cactus(tx, ty)
                elif rng.random() < 0.65:
                    stamp_boulder(tx, ty)
                else:
                    stamp_dead_tree(tx, ty)
            elif theme == "oak_sanctuary":
                stamp_oak(tx, ty) if rng.random() < 0.85 else stamp_boulder(tx, ty)
            elif theme == "mist_lake":
                if tx < 56:
                    stamp_oak(tx, ty) if rng.random() < 0.75 else stamp_boulder(tx, ty)
                else:
                    stamp_palm(tx, ty) if rng.random() < 0.75 else stamp_oak(tx, ty)
            elif theme == "red_palace":
                stamp_boulder(tx, ty) if rng.random() < 0.55 else stamp_dead_tree(tx, ty)
            elif theme == "black_marsh":
                r = rng.random()
                if r < 0.52:
                    stamp_dead_tree(tx, ty)
                elif r < 0.82:
                    stamp_gravestone(tx, ty)
                else:
                    stamp_boulder(tx, ty)
            elif theme == "black_citadel":
                stamp_oak(tx, ty) if rng.random() < 0.82 else stamp_boulder(tx, ty)

    # Southern Tooth-Root coastal flora (West Elwin root & East Emerald root)
    for _ in range(42):
        tx = rng.randint(24, 68)
        ty = rng.randint(156, 196)
        if land_mask[idx(tx, ty)]:
            stamp_oak(tx, ty) if rng.random() < 0.72 else stamp_boulder(tx, ty)
    for _ in range(42):
        tx = rng.randint(212, 256)
        ty = rng.randint(156, 196)
        if land_mask[idx(tx, ty)]:
            stamp_oak(tx, ty) if rng.random() < 0.78 else stamp_boulder(tx, ty)

    # ── 6. Animated Shoreline Wave Border ─────────────────────────────────────
    for y in range(2, H - 2):
        for x in range(2, W - 2):
            i = idx(x, y)
            if data[i] == WATER_TILE and land_mask[idx(x, y - 1)]:
                data[i] = 1801

    for x in range(W):
        for y in (0, 1, H - 2, H - 1):
            set_ground(x, y, WATER_TILE, solid=True)
    for y in range(H):
        for x in (0, 1, W - 2, W - 1):
            set_ground(x, y, WATER_TILE, solid=True)

    # ── 7. Ensure Walkability & Build World Entities ──────────────────────────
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

    landmarks = [
        {
            "key": "red_palace_facade",
            "regionId": 4,
            "x": 219,
            "y": 67,
            "wTiles": 6.0,
            "hTiles": 5.0,
        }
    ]
    props: list[dict] = []

    ELITE_SPECS = [
        (0, 66, 126, "crimsonraider", "설원 토벌대 척후병", "Snowfield Vanguard Scout"),
        (0, 82, 138, "crimsonraider", "은빛 설원 토벌대장", "Silver Tundra Raider Captain"),
        (1, 128, 140, "crimsonraider", "볼튼의 적색 약탈단장", "Crimson Raider Captain"),
        (1, 160, 126, "ogre", "붉은 협곡 거인 약탈자", "Crimson Canyon Brute"),
        (2, 214, 144, "ogre", "에메랄드 숲 수호 거인", "Emerald Grove Brute"),
        (2, 248, 138, "managolem", "고대 성소 골렘", "Ancient Sanctuary Golem"),
        (3, 42, 82, "mistassassin", "안개 호수 자객", "Mist Lake Assassin"),
        (3, 86, 74, "eye", "바람섬 결계 감시안", "Windshore Barrier Eye"),
        (3, 108, 84, "corsair", "칠교항구 포격 대장", "Sevenbridge Corsair Captain"),
        (4, 204, 84, "palaceguard", "붉은 유리 근위대장", "Red Glass Guard Captain"),
        (4, 240, 82, "managolem", "아다만티움 석실 수호자", "Adamantium Vault Guardian"),
        (5, 48, 36, "swampcolossus", "검은 늪의 고대 수호자", "Black Marsh Guardian"),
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

    CHEST_SPECS = [
        (0, 28, 136), (0, 70, 146),
        (1, 118, 144), (1, 158, 144),
        (2, 204, 124), (2, 244, 142),
        (3, 26, 78), (3, 84, 84), (3, 112, 70),
        (4, 212, 88), (4, 238, 64),
        (5, 32, 30), (5, 86, 38),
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
        (0, 50, 134), (0, 64, 128), (0, 74, 124), (0, 70, 142), (0, 54, 146),
        (1, 114, 136), (1, 132, 126), (1, 144, 140), (1, 162, 136), (1, 140, 146),
        (2, 198, 134), (2, 214, 126), (2, 236, 138), (2, 250, 128), (2, 224, 146),
        (3, 38, 80), (3, 60, 82), (3, 78, 74), (3, 94, 78), (3, 108, 72),
        (4, 200, 82), (4, 210, 66), (4, 232, 66), (4, 246, 80), (4, 236, 90),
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

    # ── 8. Full Open-World BFS Reachability Verification ─────────────────────
    start_pt = ensure_walkable(*HUB_SPAWN)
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
    # Verify every 3-Zone Base Village building door & Siege Castle gate is reachable
    hub_facilities_out = []
    for bid, zid, style, bx, by, dx0, dy0, fcol, lko, len_ in HUB_BUILDINGS:
        dx2, dy2 = ensure_walkable(dx0, dy0)
        assert (dx2, dy2) in visited, f"Hub building {bid} door {(dx2, dy2)} unreachable!"
        hub_facilities_out.append({
            "id": bid,
            "zoneId": zid,
            "style": style,
            "x": bx,
            "y": by,
            "doorX": dx2,
            "doorY": dy2,
            "flagColor": fcol,
            "labelKo": lko,
            "labelEn": len_,
        })
    sgx, sgy = ensure_walkable(SIEGE_CASTLE["gateX"], SIEGE_CASTLE["gateY"])
    assert (sgx, sgy) in visited, f"Siege Castle gate {(sgx, sgy)} unreachable!"
    SIEGE_CASTLE["gateX"], SIEGE_CASTLE["gateY"] = sgx, sgy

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
        "gates": [],
        "waypoints": waypoints,
        "fieldElites": field_elites,
        "worldChests": world_chests,
        "roamingMobs": roaming_mobs,
        "landmarks": landmarks,
        "props": props,
        "siegeCastle": SIEGE_CASTLE,
        "hubSpawn": {"x": start_pt[0], "y": start_pt[1]},
        "hubZoneSigns": HUB_ZONE_SIGNS,
        "hubFacilities": hub_facilities_out,
        "riverBridges": [{"x": bx + 1, "y": int(round(river_center_y(bx)))} for bx in BRIDGE_XS],
    }
    MAP_OUT.write_text(json.dumps(world_json), "utf-8")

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
        f"Generated {MAP_OUT}: {W}x{H} | unifiedLand={len(visited)}, ocean+river={ocean_count}, "
        f"poisonLava={len(black_lava_cells)}, hubBuildings={len(hub_facilities_out)}, "
        f"siegeGate=({sgx},{sgy}), elites={len(field_elites)}, chests={len(world_chests)}"
    )


if __name__ == "__main__":
    main()
