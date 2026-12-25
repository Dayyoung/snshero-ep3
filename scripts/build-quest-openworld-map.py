#!/usr/bin/env python3
"""
Build SNSHero's Official Web Novel 《카단의 여정 (Kadan's Journey, Ep. 1–40)》
Open-World Playable Field Map (280 x 228) matching kadan_journey_world_map.webp 1:1:

  - NW Snowy Mountain Border (Region 0): 라이트헤븐 변경 · 엘윈 마을 (Elwin Village + 3-Zone Base Hub)
  - Center-West & Center-North (Region 1): 안개 절벽 · 황야 (Mist Cliff & The Wastes)
  - Center Inland Lake (Region 2): 안개 호수 (Mist Lake & Eastern Cliff)
  - Center-SW & South-Center Coast (Region 4): 불꽃 궁정 · 용의 뿔 산맥 · 용의 석굴 (Flame Court & Dragon's Cavern)
  - Center-East Ancient Forest (Region 5): 검은 성전 (Black Sanctum overlooking Siren Strait)
  - East / SE Ocean & Two Islands across Siren Strait (Region 3):
      * NE Island: 무인도 (Deserted Island / Castaway Catapult)
      * SE Island: 바람섬 · 은버들 정원 (Wind Isle / Silver Willow Garden)
      * Connected via 3 wooden Siren Strait sea-bridges matching the dotted sea route!
  - SW Dark Volcanic Domain (Region 6): 검은 성채 · 파멸의 제단 (Black Citadel & Abyssal Throne)
  - Central Crossroads Siege Castle: 공성전 성채 (x=134..156, y=72..88)

Outputs:
  - public/quest-assets/maps/snshero_world.json
  - src/quest/episodeWorldSpots.ts
"""
from __future__ import annotations

import json
import math
import random
import subprocess
from collections import deque
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MAP_OUT = ROOT / "public" / "quest-assets" / "maps" / "snshero_world.json"
EP_TS_OUT = ROOT / "src" / "quest" / "episodeWorldSpots.ts"
WORLD_MAP_ART = ROOT / "public" / "quest-assets" / "maps" / "kadan_journey_world_map.webp"
BQ_WORLD = Path("/Users/dayyoung/project/browserquest/client/maps/world_client.json")
FALLBACK_WORLD = ROOT / "public" / "quest-assets" / "maps" / "world_client.json"

W = 280
H = 228
WATER_TILE = 1820

# Ground 2x2 tile palettes directly from BrowserQuest / Zelda-remastered tilesheet
GRASS_2X2 = [179, 180, 199, 200]
GRASS_TUFT = [159, 160, 179, 200]
DIRT_2X2 = [15, 16, 35, 36]
FOREST_ROAD = [558, 559, 558, 559]
SAND_2X2 = [299, 300, 319, 320]
DESERT_2X2 = [871, 872, 891, 892]
MARSH_2X2 = [546, 547, 566, 567]
CAVE_FLOOR = [552, 572, 552, 572]
COBBLE_2X2 = [415, 416, 435, 436]

# 7 Canonical Novel Regions mapped 1:1 to kadan_journey_world_map.webp
CONTINENTS = [
    {
        "id": 0,
        "zone": "village",
        "biomeTheme": "snow_village",
        "nameKo": "라이트헤븐 변경 · 엘윈 마을",
        "nameEn": "Lighthaven Border · Elwin Village",
        "x": 14, "y": 12, "w": 94, "h": 72,
        "color": "#bae6fd",
        "waypoint": (66, 62),
        "episodes": [1, 2, 4, 5, 6, 7],
    },
    {
        "id": 1,
        "zone": "desert",
        "biomeTheme": "crimson_cliff",
        "nameKo": "안개 절벽 · 황야",
        "nameEn": "Mist Cliff & The Wastes",
        "x": 108, "y": 34, "w": 78, "h": 58,
        "color": "#f59e0b",
        "waypoint": (122, 80),
        "episodes": [3, 8],
    },
    {
        "id": 2,
        "zone": "forest",
        "biomeTheme": "oak_sanctuary",
        "nameKo": "안개 호수 · 동쪽 절벽",
        "nameEn": "Mist Lake & Eastern Cliff",
        "x": 130, "y": 92, "w": 42, "h": 54,
        "color": "#38bdf8",
        "waypoint": (150, 134),
        "episodes": [11, 12, 13],
    },
    {
        "id": 3,
        "zone": "beach",
        "biomeTheme": "mist_lake",
        "nameKo": "사이렌 해협 · 바람섬 · 무인도",
        "nameEn": "Siren Strait · Wind Isle & Deserted Island",
        "x": 204, "y": 64, "w": 68, "h": 148,
        "color": "#2dd4bf",
        "waypoint": (232, 174),
        "episodes": [14, 15, 16, 17, 18, 19, 20, 21, 22],
    },
    {
        "id": 4,
        "zone": "lavaland",
        "biomeTheme": "red_palace",
        "nameKo": "불꽃 궁정 · 용의 뿔 산맥",
        "nameEn": "Flame Court & Dragon's Horn Mountains",
        "x": 86, "y": 102, "w": 84, "h": 102,
        "color": "#fb7185",
        "waypoint": (112, 134),
        "episodes": [9, 10, 23, 24, 25, 26, 27, 28, 29],
    },
    {
        "id": 5,
        "zone": "forest",
        "biomeTheme": "black_marsh",
        "nameKo": "검은 성전 · 심연의 경계",
        "nameEn": "Black Sanctum & Abyssal Frontier",
        "x": 172, "y": 64, "w": 38, "h": 82,
        "color": "#a855f7",
        "waypoint": (184, 118),
        "episodes": [30, 31, 32, 33],
    },
    {
        "id": 6,
        "zone": "boss",
        "biomeTheme": "black_citadel",
        "nameKo": "검은 성채 · 파멸의 제단",
        "nameEn": "Black Citadel · Altar of Ruin",
        "x": 24, "y": 148, "w": 96, "h": 68,
        "color": "#c084fc",
        "waypoint": (80, 174),
        "episodes": [34, 35, 36, 37, 38, 39, 40],
    },
]

# Central Siege Castle at the crossroads between The Wastes & Mist Lake
SIEGE_CASTLE = {
    "x": 136,
    "y": 68,
    "w": 22,
    "h": 16,
    "gateX": 147,
    "gateY": 84,
    "flagX": 147,
    "flagY": 75,
    "nameKo": "중앙 공성전 성채",
    "nameEn": "Central Siege Citadel",
}

# 3-Zone Compact Base Village organically placed inside NW Elwin Village (x=22..104, y=24..56)
HUB_SPAWN = (62, 42)
HUB_ZONE_SIGNS = [
    {
        "id": "basic",
        "x": 34,
        "y": 24,
        "labelKo": "기본구역",
        "labelEn": "BASIC ZONE",
        "subKo": "금고·무기고·제단·메일·대장간·보급소",
        "subEn": "Bank·Armory·Altar·Mail·Forge·Supply",
        "color": "#f59e0b",
    },
    {
        "id": "combat",
        "x": 62,
        "y": 24,
        "labelKo": "전투구역",
        "labelEn": "COMBAT ZONE",
        "subKo": "실시간 랭킹탑 · 무한의탑",
        "subEn": "Ranking Tower · Infinite Tower",
        "color": "#ef4444",
    },
    {
        "id": "entertainment",
        "x": 89,
        "y": 24,
        "labelKo": "오락구역",
        "labelEn": "ENTERTAINMENT ZONE",
        "subKo": "도서관·영화관·연주장·오락실·선술집",
        "subEn": "Library·Cinema·Concert·Arcade·Tavern",
        "color": "#38bdf8",
    },
]

# Same compact 13-building layout shifted cleanly into Elwin Village (dx=-78, dy=-138)
HUB_BUILDINGS = [
    # 기본구역 (Basic Zone: West Elwin, x=22..46)
    ("bank", "basic", "red", 22, 27, 25, 36, "#fbbf24", "금고", "Bank"),
    ("armory", "basic", "blue_gable", 31, 27, 34, 37, "#f59e0b", "무기고", "Armory"),
    ("altar", "basic", "blue_side", 40, 28, 43, 36, "#38bdf8", "제단", "Altar"),
    ("mailbox", "basic", "red", 22, 41, 25, 50, "#60a5fa", "보상메일함", "Mailbox"),
    ("shop", "basic", "blue_side", 31, 42, 34, 50, "#fb7185", "대장간", "Forge"),
    ("supply_shop", "basic", "red", 39, 41, 42, 50, "#facc15", "보급소", "Supply"),
    # 전투구역 (Combat Zone: Center Elwin, x=53..70)
    ("ranking_tower", "combat", "blue_gable", 53, 27, 56, 37, "#fde047", "실시간 랭킹탑", "Ranking"),
    ("infinite_tower", "combat", "red", 63, 27, 66, 36, "#c084fc", "무한의탑", "Inf. Tower"),
    # 오락구역 (Entertainment Zone: East Elwin, x=76..101)
    ("library", "entertainment", "blue_gable", 76, 27, 79, 37, "#a78bfa", "도서관", "Library"),
    ("cinema", "entertainment", "red", 85, 27, 88, 36, "#f43f5e", "영화관", "Cinema"),
    ("concert_hall", "entertainment", "blue_side", 94, 28, 97, 36, "#f59e0b", "연주장", "Concert"),
    ("arcade", "entertainment", "red", 78, 41, 81, 50, "#ec4899", "오락실", "Arcade"),
    ("tavern", "entertainment", "blue_gable", 88, 41, 91, 51, "#34d399", "선술집", "Tavern"),
]

# Episode 1..40 Main Quest (!) locations following the exact Kadan's Journey map route
EPISODE_SPOTS: dict[int, tuple[int, int, int]] = {
    # Region 0: NW Lighthaven Border · Elwin Village (EP 1,2,4,5,6,7)
    1:  (0, 62, 60),   # Elwin Village Sanctuary Plaza
    2:  (0, 76, 66),   # Seven Pursuers Snow Pine Road
    4:  (0, 88, 68),   # Northern Border Clearing
    5:  (0, 96, 74),   # Blizzard Watch Outpost
    6:  (0, 50, 72),   # Star-Breathing Shrine
    7:  (0, 80, 78),   # Pursuer Camp
    # Region 1: Center-West Mist Cliff & Center-North The Wastes (EP 3,8)
    3:  (1, 114, 82),  # Mist Cliff Rim
    8:  (1, 152, 54),  # The Wastes Plateau
    # Region 4 (North): Center-SW Flame Court (EP 9,10)
    9:  (4, 102, 118), # Outer Flame Court Gate
    10: (4, 112, 134), # Flame Court Grand Courtyard
    # Region 2: Center Mist Lake & Eastern Cliff (EP 11,12,13)
    11: (2, 136, 134), # Mist Lake West Shore
    12: (2, 152, 136), # Mist Lake South Pier
    13: (2, 164, 120), # Eastern Mist Cliff
    # Region 3: Siren Strait, Wind Isle (Silver Willow Garden) & Deserted Island (EP 14..22)
    14: (3, 214, 156), # Wind Isle Arrival Pier
    15: (3, 224, 166), # Mist Shore Lookout
    16: (3, 242, 156), # Silver Willow North Grove
    17: (3, 232, 174), # Silver Willow Garden Heart
    18: (3, 248, 176), # Ancient Spirit Glade
    19: (3, 236, 186), # Three Trials Meadow
    20: (3, 222, 182), # Flower Fleet Cove
    21: (3, 244, 102), # Deserted Island Burned Ship Beach
    22: (3, 242, 90),  # Deserted Island Catapult Ridge
    # Region 4 (South): Coastal Dragon's Horn Mountains & Dragon's Cavern (EP 23..29)
    23: (4, 154, 184), # Dragon's Cavern Sea Entrance
    24: (4, 144, 174), # Sealed Paladin Archive
    25: (4, 134, 164), # Dragon's Horn Pass
    26: (4, 158, 168), # Eastern Horn Cliff
    27: (4, 140, 154), # Twin Promises Ridge
    28: (4, 124, 150), # South Highland Road
    29: (4, 150, 158), # Queen of Wind Overlook
    # Region 5: Center-East Black Sanctum & Dark Forest (EP 30..33)
    30: (5, 180, 96),  # Black Sanctum North Gate
    31: (5, 184, 118), # Black Sanctum Inner Ruins
    32: (5, 194, 110), # Whispering Darkwoods
    33: (5, 192, 132), # Siren Strait Embarkation Wharf
    # Region 6: SW Black Citadel & Altar of Ruin (EP 34..40)
    34: (6, 108, 166), # Ashen Frontier Gate
    35: (6, 98, 178),  # Hall of Illusions Approach
    36: (6, 86, 168),  # Obsidian Rampart
    37: (6, 72, 174),  # Sulfur Chasm Courtyard
    38: (6, 66, 186),  # Three Silk Seals Chamber
    39: (6, 80, 184),  # Altar of Ruin (Abyssal Lucian Throne)
    40: (6, 48, 174),  # Dawn Overlook Epilogue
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


def smin(a: float, b: float, k: float) -> float:
    h = max(k - abs(a - b), 0.0) / k
    return min(a, b) - h * h * k * 0.25


def sd_ellipse(x: float, y: float, cx: float, cy: float, rx: float, ry: float) -> float:
    return (math.hypot((x - cx) / rx, (y - cy) / ry) - 1.0) * min(rx, ry)


def sd_capsule(
    px: float, py: float, ax: float, ay: float, bx: float, by: float, ra: float, rb: float
) -> float:
    pax, pay = px - ax, py - ay
    bax, bay = bx - ax, by - ay
    denom = bax * bax + bay * bay
    h = max(0.0, min(1.0, (pax * bax + pay * bay) / denom)) if denom > 0 else 0.0
    dx = pax - bax * h
    dy = pay - bay * h
    r = ra + (rb - ra) * h
    return math.hypot(dx, dy) - r


def kadan_continent_sdf(x: float, y: float) -> float:
    """
    Signed Distance Field (<= 0 is land, > 0 is ocean) matching kadan_journey_world_map.webp:
      - Mainland Continent:
          * NW Snowy Lighthaven peninsula (x=14..112, y=14..88)
          * Central-North Wastes & Central-East Black Sanctum headland (x=96..206, y=38..146)
          * West wooded bulge (x=28..92, y=92..152)
          * SW Dark Volcanic Black Citadel peninsula (x=28..120, y=150..212)
          * South-Central Dragon's Horn coastal headland (x=118..178, y=144..200)
      - East/SE Siren Strait Ocean separating:
          * NE Deserted Island centered at (244, 92)
          * SE Wind Isle (Silver Willow Garden) centered at (236, 168)
    """
    wob = (
        2.4 * math.sin(x * 0.09 + y * 0.06)
        + 1.6 * math.cos(y * 0.11 - x * 0.05)
        + 0.9 * math.sin(x * 0.21 - y * 0.17)
    )

    # 1. NW Snowy Lighthaven Border (wraps Elwin 3-Zone Base Village cleanly)
    d_nw = sd_capsule(x, y, 36.0, 40.0, 88.0, 44.0, 27.0, 29.0)
    d_nw_south = sd_capsule(x, y, 64.0, 48.0, 102.0, 80.0, 32.0, 26.0)
    d_main = smin(d_nw, d_nw_south, 14.0)

    # 2. Central-North Wastes & Central Inland
    d_wastes = sd_ellipse(x, y, 148.0, 74.0, 44.0, 34.0)
    d_main = smin(d_main, d_wastes, 16.0)

    # 3. Central-West Green Coast & Flame Court
    d_west = sd_ellipse(x, y, 78.0, 124.0, 46.0, 32.0)
    d_main = smin(d_main, d_west, 16.0)

    # 4. Central-East Black Sanctum Headland (jutting toward Siren Strait)
    d_east = sd_capsule(x, y, 152.0, 104.0, 194.0, 102.0, 34.0, 22.0)
    d_east_tip = sd_ellipse(x, y, 186.0, 118.0, 22.0, 24.0)
    d_main = smin(d_main, smin(d_east, d_east_tip, 12.0), 14.0)

    # 5. South-Central Dragon's Horn Mountains & Cavern Coast
    d_dragon = sd_capsule(x, y, 134.0, 146.0, 156.0, 184.0, 30.0, 20.0)
    d_main = smin(d_main, d_dragon, 14.0)

    # 6. SW Volcanic Black Citadel Peninsula
    d_citadel = sd_capsule(x, y, 56.0, 178.0, 104.0, 184.0, 28.0, 26.0)
    d_citadel_s = sd_ellipse(x, y, 76.0, 192.0, 38.0, 20.0)
    d_main = smin(d_main, smin(d_citadel, d_citadel_s, 12.0), 14.0)

    d_main += wob

    # 7. NE Island across Siren Strait: Deserted Island (무인도)
    d_deserted = sd_ellipse(x, y, 244.0, 92.0, 19.0, 16.0) + wob * 0.55

    # 8. SE Island across Siren Strait: Wind Isle · Silver Willow Garden (바람섬)
    d_wind_isle = sd_ellipse(x, y, 236.0, 168.0, 30.0, 26.0) + wob * 0.65

    return min(d_main, d_deserted, d_wind_isle)


def sample_kadan_artwork_mask() -> tuple[list[list[bool]], bytes]:
    """
    Sample the exact 280x228 coastline, lakes, islands & biome RGB directly from
    public/quest-assets/maps/kadan_journey_world_map.webp so the playable 2D open-world
    field matches the Kadan's Journey continent map silhouette 1:1.
    """
    proc = subprocess.run(
        [
            "ffmpeg", "-v", "error", "-i", str(WORLD_MAP_ART),
            "-vf", "crop=iw*0.952:ih*0.924:iw*0.024:ih*0.038,scale=280:228:flags=area",
            "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1",
        ],
        check=True,
        capture_output=True,
    )
    raw = proc.stdout
    assert len(raw) == W * H * 3, f"Unexpected raw RGB size: {len(raw)}"

    def px(x: int, y: int) -> tuple[int, int, int]:
        o = (y * W + x) * 3
        return raw[o], raw[o + 1], raw[o + 2]

    land = [[False] * W for _ in range(H)]
    for y in range(10, H - 10):
        for x in range(8, W - 8):
            r, g, b = px(x, y)
            # Exclude floating cartouches, compass rose, and ocean ribbon banners
            if x >= 224 and y <= 72:
                continue  # compass rose
            if 104 <= x <= 176 and y <= 28:
                continue  # top title cartouche
            if 212 <= x <= 258 and 118 <= y <= 146:
                continue  # Wind Isle ribbon banner over Siren Strait
            if x <= 32 and y >= 152:
                continue  # SW ocean margin
            if x < 28 and y < 96:
                continue  # NW floating icebergs
            # Trim top-left snowy sky edge gently into a natural northern coastline
            if x < 112 and y < 18 + int(4 * math.sin(x * 0.12)):
                continue
            # Trim southern border below SW Black Citadel & Dragon's Cavern so ocean wraps cleanly
            if y >= 212 + int(3 * math.cos(x * 0.08)):
                continue

            is_ocean = (b >= r + 12 and r < 118 and g < 142) or (b >= r + 18 and r < 135)
            is_mist_lake = (124 <= x <= 164 and 98 <= y <= 134 and b >= r + 8 and g >= r + 4 and r < 165)
            is_west_lake = (46 <= x <= 66 and 106 <= y <= 122 and b >= r + 10 and r < 135)
            if not is_ocean and not is_mist_lake and not is_west_lake:
                land[y][x] = True

    # Ensure NW Elwin Base Village valley (x=20..104, y=22..64) has solid snowy ground (no pine-shadow holes)
    for y in range(22, 66):
        for x in range(20, 105):
            if math.hypot((x - 62) / 45.0, (y - 44) / 24.0) <= 1.05:
                land[y][x] = True

    # Fill tiny interior holes in NW snowfield & SW Black Citadel
    for _ in range(2):
        nxt = [row[:] for row in land]
        for y in range(2, H - 2):
            for x in range(2, W - 2):
                cnt = sum(land[y + dy][x + dx] for dy in (-1, 0, 1) for dx in (-1, 0, 1))
                if cnt >= 6:
                    nxt[y][x] = True
                elif cnt <= 3:
                    nxt[y][x] = False
        land = nxt

    # Keep only the 3 real landmasses (Mainland + Wind Isle + Deserted Island), drop tiny <60px specks
    seen = [[False] * W for _ in range(H)]
    for y in range(H):
        for x in range(W):
            if land[y][x] and not seen[y][x]:
                comp = []
                q = deque([(x, y)])
                seen[y][x] = True
                while q:
                    ux, uy = q.popleft()
                    comp.append((ux, uy))
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        nx, ny = ux + dx, uy + dy
                        if 0 <= nx < W and 0 <= ny < H and land[ny][nx] and not seen[ny][nx]:
                            seen[ny][nx] = True
                            q.append((nx, ny))
                if len(comp) < 60:
                    for cx, cy in comp:
                        land[cy][cx] = False

    return land, raw


def main() -> None:
    src_wc = BQ_WORLD if BQ_WORLD.exists() else FALLBACK_WORLD
    wc = json.loads(src_wc.read_text("utf-8"))
    high_set = set(wc.get("high", []))
    art_land, art_rgb = sample_kadan_artwork_mask()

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

    # ── 1. Carve Exact Artwork-Sampled Continent + Wind Isle + Deserted Island ─
    def biome_palette_at(x: int, y: int) -> list[int]:
        o = (y * W + x) * 3
        r, g, b = art_rgb[o], art_rgb[o + 1], art_rgb[o + 2]
        # Islands across Siren Strait
        if x >= 204:
            if y < 128:
                return SAND_2X2       # 무인도 (Deserted Island)
            return GRASS_2X2          # 바람섬 · 은버들 정원 (Emerald Wind Isle)
        # NW Lighthaven Snowfield (Elwin Village)
        if x < 112 and y < 86:
            return GRASS_2X2          # Snow-tinted in 2D map & snow_village biome
        # SW Dark Volcanic Domain (Black Citadel)
        if x < 126 and y >= 146:
            return CAVE_FLOOR
        # Center-East Black Sanctum Ancient Forest
        if x >= 166 and 52 <= y < 146:
            return MARSH_2X2 if (g >= r - 6 or x >= 176) else DIRT_2X2
        # South-Central Dragon's Horn Mountains & Cavern
        if 124 <= x < 176 and y >= 148:
            return CAVE_FLOOR if y >= 168 else DIRT_2X2
        # West lush green peninsula (west of Mist Cliff / Flame Court)
        if x < 92 and 86 <= y < 148:
            return GRASS_2X2
        # Center-North The Wastes (golden-ochre highlands)
        if 108 <= x < 174 and y < 94:
            return DESERT_2X2
        # Flame Court plateau
        if 88 <= x < 130 and 104 <= y < 150:
            return DIRT_2X2
        return GRASS_2X2 if g > r else DESERT_2X2

    def is_near_water(x: int, y: int, radius: int = 2) -> bool:
        for dy in range(-radius, radius + 1):
            for dx in range(-radius, radius + 1):
                nx, ny = x + dx, y + dy
                if not in_bounds(nx, ny) or not art_land[ny][nx]:
                    return True
        return False

    for y in range(4, H - 4):
        for x in range(4, W - 4):
            if art_land[y][x]:
                pal = biome_palette_at(x, y)
                # Natural sandy beaches along coastlines (except snowy NW & volcanic SW)
                if is_near_water(x, y, 2) and not (x < 108 and y < 84) and not (x < 124 and y >= 150):
                    set_ground(x, y, pat_tile(SAND_2X2, x, y), solid=False)
                else:
                    t = pat_tile(pal, x, y)
                    if pal is GRASS_2X2 and ((x * 7 + y * 13) % 17 == 0):
                        t = pat_tile(GRASS_TUFT, x, y)
                    set_ground(x, y, t, solid=False)

    # Ensure Mist Lake center remains open water (preserving exact sampled shoreline)
    for y in range(106, 124):
        for x in range(138, 156):
            if math.hypot((x - 147.0) / 9.0, (y - 115.0) / 8.0) <= 1.0:
                set_ground(x, y, WATER_TILE, solid=True)

    # ── 3. Build 3 Wooden Siren Strait Sea-Bridges (Matching Dotted Sea Route) ─
    def build_sea_bridge(x0: int, y0: int, x1: int, y1: int, half_w: int = 1) -> None:
        steps = max(abs(x1 - x0), abs(y1 - y0), 1)
        for s in range(steps + 1):
            t = s / steps
            cx = int(round(x0 + (x1 - x0) * t))
            cy = int(round(y0 + (y1 - y0) * t))
            for dy in range(-half_w, half_w + 1):
                for dx in range(-half_w, half_w + 1):
                    px, py = cx + dx, cy + dy
                    if not in_bounds(px, py):
                        continue
                    if not land_mask[idx(px, py)]:
                        set_ground(px, py, WATER_TILE, solid=False)
                        add_overlay(px, py, 8 if (px + py) % 2 == 0 else 9, solid=False)
                    else:
                        set_ground(px, py, pat_tile(DIRT_2X2, px, py), solid=False)

    # Bridge 1: Black Sanctum East Coast -> Wind Isle (바람섬)
    build_sea_bridge(188, 126, 224, 160, half_w=1)
    # Bridge 2: Wind Isle -> Deserted Island (무인도)
    build_sea_bridge(238, 156, 246, 94, half_w=1)
    # Bridge 3: Wind Isle -> Dragon's Cavern South Coast (용의 석굴)
    build_sea_bridge(220, 180, 152, 184, half_w=1)

    BRIDGE_MARKERS = [
        {"x": 203, "y": 141},
        {"x": 242, "y": 124},
        {"x": 187, "y": 180},
    ]

    # ── 4. Roads, Plazas & Kadan's Journey Golden Overland Trail ──────────────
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
        # Elwin 3-Zone Base Village avenues
        (20, 38, 102, 38),
        (20, 52, 98, 52),
        (34, 26, 34, 52),
        (62, 26, 62, 66),
        (89, 26, 89, 54),
        # Main Journey Trail: Elwin Village -> Mist Cliff -> The Wastes -> Siege Castle
        (62, 62, 92, 72),
        (92, 72, 114, 82),
        (114, 82, 152, 54),
        (114, 82, 147, 86),
        # Mist Cliff -> Flame Court -> South Mist Lake -> Black Sanctum
        (114, 82, 112, 134),
        (112, 134, 150, 136),
        (150, 136, 184, 118),
        (184, 118, 192, 130),
        (152, 54, 184, 96),
        (184, 96, 184, 118),
        (164, 120, 184, 118),
        # Wind Isle & Deserted Island internal trails
        (214, 152, 232, 174),
        (232, 174, 248, 176),
        (232, 174, 240, 144),
        (232, 174, 210, 176),
        (244, 104, 242, 90),
        # Dragon's Cavern -> Dragon's Horn Pass -> Flame Court & Black Citadel
        (164, 184, 144, 174),
        (144, 174, 134, 164),
        (134, 164, 150, 136),
        (134, 164, 112, 134),
        (134, 164, 108, 166),
        # Black Citadel Final March (SW)
        (108, 166, 80, 174),
        (80, 174, 80, 188),
        (80, 174, 48, 174),
        (66, 186, 98, 178),
        # Episode branch spurs
        (50, 72, 62, 62),
        (80, 78, 92, 72),
        (158, 168, 144, 174),
        (140, 154, 134, 164),
    ]
    for x0, y0, x1, y1 in road_links:
        paint_road_line(x0, y0, x1, y1, half_w=1, palette=DIRT_2X2)

    # Cobblestone plazas
    for px, py, hw, hh in [
        (62, 41, 8, 3),    # Elwin 3-Zone Base Village Central Spawn Plaza
        (34, 38, 5, 2),    # Basic Zone Square
        (89, 38, 5, 2),    # Entertainment Zone Square
        (62, 60, 4, 3),    # Elwin Sanctuary Plaza
        (147, 84, 5, 2),   # Central Siege Castle South Courtyard
        (112, 134, 4, 3),  # Flame Court Courtyard
        (232, 174, 5, 3),  # Silver Willow Garden Plaza
        (80, 182, 5, 3),   # Black Citadel Altar Courtyard
    ]:
        for y in range(py - hh, py + hh + 1):
            for x in range(px - hw, px + hw + 1):
                if in_bounds(x, y) and land_mask[idx(x, y)]:
                    set_ground(x, y, pat_tile(DIRT_2X2, x, y), solid=False)
                    add_overlay(x, y, pat_tile(COBBLE_2X2, x, y), solid=False)
                    road_cells.add((x, y))

    # ── 5. Central Siege Castle, Flame Court Courtyard, Black Citadel & Lava ─
    sx0, sy0, sw, sh = SIEGE_CASTLE["x"], SIEGE_CASTLE["y"], SIEGE_CASTLE["w"], SIEGE_CASTLE["h"]
    for y in range(sy0, sy0 + sh + 1):
        for x in range(sx0, sx0 + sw + 1):
            k = str(idx(x, y))
            on_edge = (x in (sx0, sx0 + sw) or y in (sy0, sy0 + sh))
            is_gate = (y == sy0 + sh and 144 <= x <= 150)
            if on_edge and not is_gate:
                palace_cells[k] = "r8_window" if (y in (sy0, sy0 + sh) and x % 4 == 0) else "r8_wall"
                collisions_set.add(idx(x, y))
            elif 145 <= x <= 149:
                palace_cells[k] = "r6_carpet"
                collisions_set.discard(idx(x, y))
            else:
                palace_cells[k] = "r8_floor"
                collisions_set.discard(idx(x, y))
    for bx, by in ((sx0 + 3, sy0 + 3), (sx0 + sw - 3, sy0 + 3), (sx0 + 3, sy0 + sh - 3), (sx0 + sw - 3, sy0 + sh - 3)):
        palace_cells[str(idx(bx, by))] = "r6_brazier"
        collisions_set.add(idx(bx, by))

    # Flame Court Royal Courtyard (Center-SW: x=102..122, y=124..142)
    for y in range(124, 143):
        for x in range(102, 123):
            k = str(idx(x, y))
            on_edge = (x in (102, 122) or y in (124, 142))
            is_gate = (109 <= x <= 115) or (131 <= y <= 136)
            if on_edge and not is_gate:
                palace_cells[k] = "r6_window" if (y in (124, 142) and x % 4 == 0) else "r6_wall"
                collisions_set.add(idx(x, y))
            elif (110 <= x <= 114) or (132 <= y <= 135):
                palace_cells[k] = "r6_carpet"
                collisions_set.discard(idx(x, y))
            else:
                palace_cells[k] = "r6_floor"
                collisions_set.discard(idx(x, y))
    for bx, by in ((105, 127), (119, 127), (105, 139), (119, 139)):
        palace_cells[str(idx(bx, by))] = "r6_brazier"
        collisions_set.add(idx(bx, by))

    # Black Citadel Gothic Hall (SW Dark Domain: x=58..102, y=172..198)
    for y in range(172, 199):
        for x in range(58, 103):
            k = str(idx(x, y))
            on_edge = (x in (58, 102) or y in (172, 198))
            is_gate = (77 <= x <= 83) or (182 <= y <= 188)
            if on_edge and not is_gate:
                palace_cells[k] = "r8_window" if (y in (172, 198) and x % 5 == 0) else "r8_wall"
                collisions_set.add(idx(x, y))
            elif (78 <= x <= 82) or (183 <= y <= 187):
                palace_cells[k] = "r8_carpet"
                collisions_set.discard(idx(x, y))
            else:
                palace_cells[k] = "r8_floor"
                collisions_set.discard(idx(x, y))
    for bx, by in ((62, 175), (98, 175), (62, 194), (98, 194)):
        palace_cells[str(idx(bx, by))] = "r8_brazier"
        collisions_set.add(idx(bx, by))

    # Volcanic Sulfur & Abyssal Lava Fissures around SW Black Citadel
    lava_zones = [
        (36, 160, 48, 165),
        (40, 184, 52, 190),
        (56, 202, 72, 206),
        (88, 202, 104, 206),
        (106, 176, 114, 184),
    ]
    for lx0, ly0, lx1, ly1 in lava_zones:
        for my in range(ly0, ly1 + 1):
            for mx in range(lx0, lx1 + 1):
                if (mx, my) in road_cells or not land_mask[idx(mx, my)]:
                    continue
                ci = idx(mx, my)
                collisions_set.add(ci)
                black_lava_cells.append(ci)

    # ── 6. Landmarks & Protected Zones ────────────────────────────────────────
    landmarks = [
        {"key": "lm_elwin_sanctuary",      "regionId": 0, "x": 66,  "y": 54,  "wTiles": 5.0, "hTiles": 4.0},
        {"key": "lm_mist_cliff_lake",      "regionId": 1, "x": 110, "y": 72,  "wTiles": 5.0, "hTiles": 4.0},
        {"key": "lm_flame_court",          "regionId": 4, "x": 109, "y": 116, "wTiles": 6.0, "hTiles": 5.0},
        {"key": "lm_mist_lake_shrine",     "regionId": 2, "x": 156, "y": 128, "wTiles": 4.0, "hTiles": 4.0},
        {"key": "lm_black_sanctum",        "regionId": 5, "x": 180, "y": 102, "wTiles": 5.0, "hTiles": 4.0},
        {"key": "lm_silver_willow_garden", "regionId": 3, "x": 230, "y": 162, "wTiles": 6.0, "hTiles": 5.0},
        {"key": "lm_castaway_catapult",    "regionId": 3, "x": 238, "y": 84,  "wTiles": 5.0, "hTiles": 4.0},
        {"key": "lm_dragonhorn_cavern",    "regionId": 4, "x": 146, "y": 176, "wTiles": 5.0, "hTiles": 4.0},
        {"key": "lm_black_citadel",        "regionId": 6, "x": 77,  "y": 162, "wTiles": 6.0, "hTiles": 5.0},
    ]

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
    for lm in landmarks:
        for dy in range(-1, int(lm["hTiles"]) + 2):
            for dx in range(-1, int(lm["wTiles"]) + 2):
                occupied_decor.add((int(lm["x"]) + dx, int(lm["y"]) + dy))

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

    # Stamp 3-Zone Base Village inside NW Elwin Village
    for _bid, _zid, style, bx, by, _dx, _dy, _fc, _lko, _len in HUB_BUILDINGS:
        if style == "red":
            stamp_house_red(bx, by, pad=0)
        elif style == "blue_side":
            stamp_house_blue_side(bx, by, pad=0)
        else:
            stamp_house_blue_gable(bx, by, pad=0)

    stamp_well(48, 40)
    stamp_well(72, 40)
    stamp_campfire(58, 44)
    stamp_campfire(66, 44)

    # Regional Settlements
    stamp_tent(144, 48)
    stamp_tent(158, 50)
    stamp_campfire(152, 56)
    stamp_crypt(176, 94)
    stamp_crypt(190, 114)
    stamp_house_blue_side(220, 152)
    stamp_house_blue_gable(246, 160)
    stamp_tent(236, 96)
    stamp_campfire(244, 98)

    # Scatter Biome-Authentic Nature & Rocks matching kadan_journey_world_map.webp
    rng = random.Random(20261225)
    for c in CONTINENTS:
        theme = c["biomeTheme"]
        x0, y0, x1, y1 = c["x"] + 3, c["y"] + 3, c["x"] + c["w"] - 5, c["y"] + c["h"] - 5
        for _ in range(90):
            tx = rng.randint(x0, x1)
            ty = rng.randint(y0, y1)
            if not land_mask[idx(tx, ty)]:
                continue
            if theme == "snow_village":
                stamp_oak(tx, ty) if rng.random() < 0.72 else stamp_boulder(tx, ty)
            elif theme == "crimson_cliff":
                r = rng.random()
                if r < 0.45:
                    stamp_boulder(tx, ty)
                elif r < 0.78:
                    stamp_cactus(tx, ty)
                else:
                    stamp_dead_tree(tx, ty)
            elif theme == "oak_sanctuary":
                stamp_oak(tx, ty) if rng.random() < 0.82 else stamp_boulder(tx, ty)
            elif theme == "mist_lake":
                if ty < 126:
                    stamp_palm(tx, ty) if rng.random() < 0.65 else stamp_boulder(tx, ty)
                else:
                    stamp_oak(tx, ty) if rng.random() < 0.78 else stamp_palm(tx, ty)
            elif theme == "red_palace":
                stamp_boulder(tx, ty) if rng.random() < 0.65 else stamp_dead_tree(tx, ty)
            elif theme == "black_marsh":
                r = rng.random()
                if r < 0.58:
                    stamp_oak(tx, ty)
                elif r < 0.85:
                    stamp_dead_tree(tx, ty)
                else:
                    stamp_gravestone(tx, ty)
            elif theme == "black_citadel":
                r = rng.random()
                if r < 0.55:
                    stamp_boulder(tx, ty)
                elif r < 0.85:
                    stamp_dead_tree(tx, ty)
                else:
                    stamp_gravestone(tx, ty)

    # Western wooded coast flora (x=36..84, y=94..144)
    for _ in range(60):
        tx = rng.randint(36, 84)
        ty = rng.randint(94, 144)
        if land_mask[idx(tx, ty)]:
            stamp_oak(tx, ty) if rng.random() < 0.82 else stamp_boulder(tx, ty)

    # ── 7. Animated Shoreline Wave Border ─────────────────────────────────────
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

    # ── 8. Ensure Walkability & Entities ──────────────────────────────────────
    def ensure_walkable(x: int, y: int) -> tuple[int, int]:
        if in_bounds(x, y) and idx(x, y) not in collisions_set:
            return (x, y)
        for r in range(1, 12):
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

    ELITE_SPECS = [
        (0, 74, 64, "crimsonraider", "설원 토벌대 척후병", "Snowfield Vanguard Scout"),
        (0, 92, 72, "crimsonraider", "은빛 설원 토벌대장", "Silver Tundra Raider Captain"),
        (1, 118, 84, "mistassassin", "안개 절벽 추적자", "Mist Cliff Stalker"),
        (1, 158, 60, "ogre", "황야의 거인 약탈자", "Wastes Brute Raider"),
        (2, 144, 134, "mistassassin", "안개 호수 자객", "Mist Lake Assassin"),
        (2, 162, 124, "managolem", "동쪽 절벽 수호 골렘", "Eastern Cliff Golem"),
        (3, 224, 168, "eye", "바람섬 결계 감시안", "Wind Isle Barrier Eye"),
        (3, 244, 164, "corsair", "사이렌 해협 해적 대장", "Siren Strait Corsair Captain"),
        (3, 240, 96, "corsair", "무인도 표류단장", "Deserted Island Captain"),
        (4, 108, 126, "palaceguard", "불꽃 궁정 근위대장", "Flame Court Guard Captain"),
        (4, 142, 168, "managolem", "용의 석굴 수호자", "Dragon's Cavern Guardian"),
        (5, 184, 112, "swampcolossus", "검은 성전 고대 수호자", "Black Sanctum Guardian"),
        (5, 192, 122, "spectre", "심연 경계의 원령 군주", "Abyssal Frontier Wraith"),
        (6, 76, 180, "deathknight", "검은 성채 사령 기사단장", "Black Citadel Death Commander"),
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
        (0, 56, 66), (0, 86, 64),
        (1, 120, 74), (1, 162, 54),
        (2, 138, 136), (2, 160, 132),
        (3, 220, 178), (3, 246, 170), (3, 246, 88),
        (4, 116, 138), (4, 154, 176),
        (5, 180, 124), (5, 194, 104),
        (6, 64, 180), (6, 94, 186),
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
        2: ["managolem", "ogre", "mistassassin"],
        3: ["corsair", "mistassassin", "eye"],
        4: ["palaceguard", "spectre", "wizard"],
        5: ["spectre", "ogre", "wizard"],
        6: ["deathknight", "wizard", "palaceguard"],
    }
    ROAM_SPOTS = [
        (0, 56, 62), (0, 70, 68), (0, 82, 66), (0, 94, 72), (0, 60, 74),
        (1, 112, 84), (1, 128, 76), (1, 144, 60), (1, 160, 58), (1, 168, 66),
        (2, 134, 132), (2, 148, 136), (2, 158, 134), (2, 166, 122), (2, 140, 128),
        (3, 218, 160), (3, 228, 176), (3, 244, 172), (3, 236, 182), (3, 242, 94),
        (4, 106, 132), (4, 118, 136), (4, 136, 162), (4, 148, 172), (4, 156, 180),
        (5, 178, 104), (5, 186, 114), (5, 192, 118), (5, 188, 128), (5, 182, 98),
        (6, 102, 168), (6, 88, 172), (6, 74, 182), (6, 64, 184), (6, 52, 174),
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

    # ── 9. Full Open-World BFS Reachability Verification ─────────────────────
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
        assert (wp["x"], wp["y"]) in visited, f"Waypoint {wp['id']} at {(wp['x'], wp['y'])} unreachable!"
    for ep, (rid, ex, ey) in EPISODE_SPOTS.items():
        ex2, ey2 = ensure_walkable(ex, ey)
        EPISODE_SPOTS[ep] = (rid, ex2, ey2)
        assert (ex2, ey2) in visited, f"Episode {ep} at {(ex2, ey2)} unreachable!"
    for fe in field_elites:
        assert (fe["x"], fe["y"]) in visited, f"Elite {fe['id']} at {(fe['x'], fe['y'])} unreachable!"
    for ch in world_chests:
        assert (ch["x"], ch["y"]) in visited, f"Chest {ch['id']} at {(ch['x'], ch['y'])} unreachable!"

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
        "props": [],
        "siegeCastle": SIEGE_CASTLE,
        "hubSpawn": {"x": start_pt[0], "y": start_pt[1]},
        "hubZoneSigns": HUB_ZONE_SIGNS,
        "hubFacilities": hub_facilities_out,
        "riverBridges": BRIDGE_MARKERS,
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
        f"Generated Kadan's Journey Open-World {MAP_OUT}: {W}x{H} | walkableLand={len(visited)}, "
        f"ocean+lake={ocean_count}, lava={len(black_lava_cells)}, hubBuildings={len(hub_facilities_out)}, "
        f"landmarks={len(landmarks)}, elites={len(field_elites)}, chests={len(world_chests)}"
    )


if __name__ == "__main__":
    main()
