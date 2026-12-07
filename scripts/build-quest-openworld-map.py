#!/usr/bin/env python3
"""
Build SNSHero's Seamless Multi-Continent, Ocean & Island Open-World Map (324 x 164):
  - Entire world canvas sits in a vast navigable ocean (tile 1820 + sceneryTiles water).
  - 6 cohesive continents & archipelagos inspired by SNSHero Webtoon & Novel lore:
      1. Northern Snowfield & Crimson-Mane Southern Continent (EP 1..8)
      2. Flame Palace & Emerald Sanctuary Eastern Continent (EP 9..13)
      3. Mist Lake, Wind Isle & Sevenbridge Archipelago Islands (EP 14..22)
      4. Dragon Cavern & Red Palace Northeast Continent (EP 23..29)
      5. Black Marsh Western Peninsula (EP 30..33)
      6. Black Citadel & Dawn Epilogue Northern Continent (EP 34..40)
  - No cramped 4-tile box-to-box wall tunnels inside continents: neighboring land regions
    merge organically into wide open plains, roads, coasts, and beaches.
  - Islands sit in open water with coastal harbor docks AND narrow wooden sea bridges
    so players can both sail ships across open sea lanes AND walk/AUTO-quest smoothly.
Outputs: public/quest-assets/maps/snshero_world.json
"""
from __future__ import annotations

import json
import math
import random
from collections import deque
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MAP_OUT = ROOT / "public" / "quest-assets" / "maps" / "snshero_world.json"
WORLD_CLIENT = ROOT / "public" / "quest-assets" / "maps" / "world_client.json"
BUILDINGS_META = ROOT / "public" / "quest-assets" / "vendor" / "buildings" / "buildings_meta.json"

COLS = 8
ROWS = 5
STAGE_W = 36
STAGE_H = 28
GATE_GAP = 4
STEP_X = STAGE_W + GATE_GAP  # 40
STEP_Y = STAGE_H + GATE_GAP  # 32
MARGIN = 4

W = MARGIN + COLS * STAGE_W + (COLS - 1) * GATE_GAP + MARGIN  # 324
H = MARGIN + ROWS * STAGE_H + (ROWS - 1) * GATE_GAP + MARGIN  # 164

WATER_TILE = 1820

BIOME_DEFS = {
    "snow_village":    {"zone": "village",  "color": "#bae6fd", "road": 36,  "slice": (1, 194)},
    "crimson_cliff":   {"zone": "desert",   "color": "#fdba74", "road": 319, "slice": (12, 74)},
    "northern_tundra": {"zone": "village",  "color": "#93c5fd", "road": 36,  "slice": (18, 194)},
    "red_palace":      {"zone": "lavaland", "color": "#f87171", "road": 553, "slice": None},
    "lava_prison":     {"zone": "cave",     "color": "#818cf8", "road": 552, "slice": (122, 206)},
    "oak_sanctuary":   {"zone": "forest",   "color": "#86efac", "road": 36,  "slice": (10, 140)},
    "mist_lake":       {"zone": "beach",    "color": "#67e8f9", "road": 319, "slice": None},
    "wind_isle":       {"zone": "beach",    "color": "#38bdf8", "road": 319, "slice": None},
    "harbor_isle":     {"zone": "beach",    "color": "#94a3b8", "road": 319, "slice": None},
    "dragon_cavern":   {"zone": "cave",     "color": "#6366f1", "road": 552, "slice": (118, 212)},
    "black_marsh":     {"zone": "forest",   "color": "#a3e635", "road": 36,  "slice": (10, 140)},
    "black_citadel":   {"zone": "boss",     "color": "#c084fc", "road": 553, "slice": None},
    "dawn_peace":      {"zone": "village",  "color": "#fde047", "road": 36,  "slice": (4, 194)},
}

EPISODE_SPECS: list[tuple[int, str, str, str]] = [
    (1,  "1화·눈보라 아래 두 서약",      "EP1·Blizzard Oath",         "snow_village"),
    (2,  "2화·일곱 추적자의 맹세",        "EP2·Seven Pursuers",        "snow_village"),
    (3,  "3화·안개 절벽의 피",            "EP3·Mistfall Cliff",        "crimson_cliff"),
    (4,  "4화·황야에서 자란 아이",        "EP4·Child of Tundra",       "northern_tundra"),
    (5,  "5화·폭우 속의 유령",            "EP5·Phantom in Storm",      "northern_tundra"),
    (6,  "6화·별을 호흡하는 법",          "EP6·Star Breathing",        "northern_tundra"),
    (7,  "7화·배신자들의 천막",          "EP7·Traitor's Camp",        "northern_tundra"),
    (8,  "8화·붉은 갈기의 기수",          "EP8·Crimson Mane",          "crimson_cliff"),
    (9,  "9화·거지 옷의 바람",            "EP9·Wind in Rags",          "red_palace"),
    (10, "10화·불꽃 궁정의 포로",         "EP10·Flame Captive",        "red_palace"),
    (11, "11화·기억을 깨우는 단검",       "EP11·Dagger Memory",        "lava_prison"),
    (12, "12화·두 무덤 사이의 봄",        "EP12·Spring Graves",        "oak_sanctuary"),
    (13, "13화·녹옥 지팡이의 주인",       "EP13·Emerald Staff",        "oak_sanctuary"),
    (14, "14화·안개 호수의 손님들",       "EP14·Mist Lake Guests",     "mist_lake"),
    (15, "15화·독사와 사자의 밤",         "EP15·Viper & Lion",         "mist_lake"),
    (16, "16화·폐허 앞의 형제",           "EP16·Brothers at Ruins",    "mist_lake"),
    (17, "17화·바람섬의 초대장",          "EP17·Wind Isle",            "wind_isle"),
    (18, "18화·검은 성전의 비밀",         "EP18·Dark Sanctum",         "wind_isle"),
    (19, "19화·세 가지 시험",             "EP19·Three Trials",         "wind_isle"),
    (20, "20화·꽃배를 삼킨 파도",         "EP20·Flower Fleet",         "wind_isle"),
    (21, "21화·불탄 배의 흔적",           "EP21·Sevenbridge Port",     "harbor_isle"),
    (22, "22화·무인도의 투석기",          "EP22·Isle Catapults",       "harbor_isle"),
    (23, "23화·석굴의 기록",              "EP23·Dragon Cavern",        "dragon_cavern"),
    (24, "24화·봉인된 석실",              "EP24·Sealed Vault",         "dragon_cavern"),
    (25, "25화·거짓된 혼례",              "EP25·False Wedding",        "red_palace"),
    (26, "26화·열린 문, 닫힌 마음",       "EP26·Sun Iron Gate",        "red_palace"),
    (27, "27화·두 개의 약속 사이에서",    "EP27·Two Promises",         "red_palace"),
    (28, "28화·비취 평의회의 반란",       "EP28·Jade Council",         "red_palace"),
    (29, "29화·바람의 여왕",              "EP29·Queen of Wind",        "red_palace"),
    (30, "30화·네 수문의 맹독",           "EP30·Four Sluices",         "black_marsh"),
    (31, "31화·내기에 건 손",             "EP31·Quicksand River",      "black_marsh"),
    (32, "32화·첫사랑의 메아리",          "EP32·Whispering Willows",   "black_marsh"),
    (33, "33화·검은 늪",                  "EP33·Black Marsh Core",     "black_marsh"),
    (34, "34화·쓰러진 바람섬",            "EP34·Falling Citadel",      "black_citadel"),
    (35, "35화·안개 속의 착각",           "EP35·Mist Corridor",        "black_citadel"),
    (36, "36화·십자 흉터의 지도",         "EP36·Starlight Archive",    "black_citadel"),
    (37, "37화·패왕의 전쟁",              "EP37·Conqueror's War",      "black_citadel"),
    (38, "38화·세 개의 명주 봉인",        "EP38·Three Silk Seals",     "black_citadel"),
    (39, "39화·지킬 만한 가치가 있는 세상", "EP39·World Worth Saving", "black_citadel"),
    (40, "40화·영웅이 아닌 사람",         "EP40·Dawn Epilogue",        "dawn_peace"),
]

ROAMING_BY_BIOME = {
    "snow_village":    ["crimsonraider", "palaceguard", "skeleton"],
    "crimson_cliff":   ["crimsonraider", "ogre", "mistassassin"],
    "northern_tundra": ["crimsonraider", "palaceguard", "skeleton2"],
    "red_palace":      ["palaceguard", "spectre", "wizard"],
    "lava_prison":     ["managolem", "eye", "skeleton2"],
    "oak_sanctuary":   ["managolem", "ogre", "crimsonraider"],
    "mist_lake":       ["corsair", "mistassassin", "eye"],
    "wind_isle":       ["corsair", "mistassassin", "eye"],
    "harbor_isle":     ["corsair", "skeleton2", "managolem"],
    "dragon_cavern":   ["managolem", "eye", "skeleton2"],
    "black_marsh":     ["spectre", "ogre", "wizard"],
    "black_citadel":   ["deathknight", "wizard", "palaceguard"],
    "dawn_peace":      ["managolem", "palaceguard", "crimsonraider"],
}

ELITE_BY_BIOME = {
    "snow_village":    ("crimsonraider", "설원 토벌대 척후병",    "Snowfield Vanguard Scout"),
    "crimson_cliff":   ("crimsonraider", "볼튼의 적색 약탈단장",  "Crimson Raider Captain"),
    "northern_tundra": ("crimsonraider", "은빛 설원 토벌대장",    "Silver Tundra Raider Captain"),
    "red_palace":      ("palaceguard",   "붉은 유리 근위대장",    "Red Glass Guard Captain"),
    "lava_prison":     ("managolem",     "지하 감옥 수호 골렘",    "Prison Core Golem"),
    "oak_sanctuary":   ("ogre",          "삼나무 숲 거인 약탈자",  "Cedar Forest Brute"),
    "mist_lake":       ("mistassassin",  "안개 호수 자객",        "Mist Lake Assassin"),
    "wind_isle":       ("eye",           "바람섬 결계 감시안",    "Wind Isle Barrier Eye"),
    "harbor_isle":     ("corsair",       "사이렌 해협 포격 대장",  "Siren Strait Corsair"),
    "dragon_cavern":   ("managolem",     "아다만티움 석실 수호자", "Adamantium Vault Guardian"),
    "black_marsh":     ("swampcolossus", "검은 늪의 고대 수호자",  "Black Marsh Guardian"),
    "black_citadel":   ("deathknight",   "사령 기사단 정예장",    "Necro Legion Commander"),
    "dawn_peace":      ("palaceguard",   "새벽 수련장 명예 기사",  "Dawn Honor Knight"),
}

TIER_ITEMS_BY_CHAPTER = [
    [35, 61], [35, 22, 61], [35, 23, 65], [36, 23, 64],
    [36, 24, 64], [39, 25, 66], [39, 25, 62], [39, 26, 63],
]


def stage_grid_pos(ep: int) -> tuple[int, int, int, int]:
    """Return (rx, ry, col, srow) in S-curve bottom-left -> top-right order."""
    idx0 = ep - 1
    srow = idx0 // COLS
    pos_in_row = idx0 % COLS
    col = pos_in_row if (srow % 2 == 0) else (COLS - 1 - pos_in_row)
    vrow = (ROWS - 1) - srow
    rx = MARGIN + col * STEP_X
    ry = MARGIN + vrow * STEP_Y
    return rx, ry, col, srow


def continent_group(ep: int) -> str:
    """Map episode 1..40 to 6 geographical continents/archipelagos."""
    if 1 <= ep <= 8:
        return "south_snow"
    if 9 <= ep <= 13:
        return "east_flame_forest"
    if 14 <= ep <= 22:
        return "archipelago"
    if 23 <= ep <= 29:
        return "northeast_palace"
    if 30 <= ep <= 33:
        return "northwest_marsh"
    return "north_citadel"


def main() -> None:
    wc = json.loads(WORLD_CLIENT.read_text("utf-8"))
    bmeta = json.loads(BUILDINGS_META.read_text("utf-8"))
    wcW = wc["width"]
    wcData = wc["data"]
    wcH = min(wc["height"], len(wcData) // wcW)
    wcCols = set(wc.get("collisions", []))

    # Fill the entire world with navigable open Ocean (WATER_TILE = 1820, solid for walking, navigable for Ships!)
    data: list[int | list[int]] = [WATER_TILE] * (W * H)
    collisions_set: set[int] = set(range(W * H))
    water_edge_cells: set[int] = set(range(W * H))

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
            if val != WATER_TILE:
                water_edge_cells.discard(i)

    def stamp_wc_rect(dst_x: int, dst_y: int, src_x: int, src_y: int, sw: int, sh: int) -> None:
        for ly in range(sh):
            for lx in range(sw):
                sx = (src_x + lx) % wcW
                sy = (src_y + ly) % wcH
                si = sy * wcW + sx
                tile = wcData[si]
                if tile and tile != 0:
                    set_tile(dst_x + lx, dst_y + ly, tile, solid=(si in wcCols))
                else:
                    set_tile(dst_x + lx, dst_y + ly, 2, solid=False)

    # Pre-compute REGIONS
    REGIONS: list[dict] = []
    stage_edges: dict[int, set[str]] = {i: set() for i in range(40)}

    for ep, name_ko, name_en, biome in EPISODE_SPECS:
        rid = ep - 1
        rx, ry, col, srow = stage_grid_pos(ep)
        bdef = BIOME_DEFS[biome]
        REGIONS.append({
            "id": rid,
            "zone": bdef["zone"],
            "biomeTheme": biome,
            "nameKo": name_ko,
            "nameEn": name_en,
            "x": rx,
            "y": ry,
            "w": STAGE_W,
            "h": STAGE_H,
            "color": bdef["color"],
            "episodes": [ep],
        })

    GATES: list[dict] = []
    for i in range(39):
        r0 = REGIONS[i]
        r1 = REGIONS[i + 1]
        ep1 = i + 2
        if r0["y"] == r1["y"]:
            if r1["x"] > r0["x"]:
                stage_edges[i].add("R")
                stage_edges[i + 1].add("L")
                gap_x = r0["x"] + STAGE_W
            else:
                stage_edges[i].add("L")
                stage_edges[i + 1].add("R")
                gap_x = r1["x"] + STAGE_W
            gy_mid = r0["y"] + STAGE_H // 2
            tiles = [[gx, gy] for gx in range(gap_x, gap_x + GATE_GAP) for gy in range(gy_mid - 2, gy_mid + 2)]
            GATES.append({
                "id": f"gate-{i + 1}",
                "fromRegion": i,
                "toRegion": i + 1,
                "unlockAtEpisode": ep1,
                "nameKo": f"{ep1}화 해협",
                "nameEn": f"EP {ep1} Crossing",
                "tiles": tiles,
                "sealCol": gap_x + 1,
            })
        else:
            stage_edges[i].add("T")
            stage_edges[i + 1].add("B")
            gap_y = r1["y"] + STAGE_H
            gx_mid = r0["x"] + STAGE_W // 2
            tiles = [[gx, gy] for gx in range(gx_mid - 2, gx_mid + 2) for gy in range(gap_y, gap_y + GATE_GAP)]
            GATES.append({
                "id": f"gate-{i + 1}",
                "fromRegion": i,
                "toRegion": i + 1,
                "unlockAtEpisode": ep1,
                "nameKo": f"{ep1}화 해협",
                "nameEn": f"EP {ep1} Crossing",
                "tiles": tiles,
                "sealRow": gap_y + 1,
            })

    palace_cells: dict[str, str] = {}
    black_lava_cells: list[int] = []

    # 1. Carve organic Continents (wide open land inside each continent) & Islands (surrounded by Ocean)
    def paint_land_ellipse(cx: float, cy: float, rx_rad: float, ry_rad: float, road_tile: int, biome: str) -> None:
        sx, sy = BIOME_DEFS[biome]["slice"] or (10, 140)
        x0 = max(3, int(cx - rx_rad - 2))
        x1 = min(W - 4, int(cx + rx_rad + 2))
        y0 = max(3, int(cy - ry_rad - 2))
        y1 = min(H - 4, int(cy + ry_rad + 2))
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                dx = (x - cx) / rx_rad
                dy = (y - cy) / ry_rad
                ang = math.atan2(y - cy, x - cx)
                wobble = 1.0 + 0.09 * math.sin(ang * 5.0 + cx * 0.1) + 0.05 * math.cos(ang * 3.0 - cy * 0.1)
                if dx * dx + dy * dy <= wobble:
                    tx = (sx + (x % 32)) % wcW
                    ty = (sy + (y % 24)) % wcH
                    si = ty * wcW + tx
                    tile = wcData[si] if wcData[si] else road_tile
                    # Keep coastal terrain walkable (strip dense inner rocks/trees)
                    set_tile(x, y, tile if si not in wcCols else road_tile, solid=False)

    # First pass: carve wide continuous continental landmasses for non-island continents
    # 1) Southern Continent (EP 1..8): y=130..157, x=6..317
    for x in range(8, 316, 18):
        b = "snow_village" if x < 84 else "crimson_cliff" if x < 122 else "northern_tundra" if x < 280 else "crimson_cliff"
        paint_land_ellipse(x + 9, 145, 18.0, 13.5, BIOME_DEFS[b]["road"], b)

    # 2) Eastern Flame & Emerald Continent (EP 9..13): x=126..316, y=99..126
    for x in range(132, 314, 18):
        b = "oak_sanctuary" if x < 204 else "crimson_cliff"
        paint_land_ellipse(x + 9, 113, 17.5, 13.0, BIOME_DEFS[b]["road"], b)

    # 3) Northeast Palace Continent (EP 23..29): x=126..316, y=35..91 (surrounded by coastal plains)
    for x in range(132, 314, 18):
        paint_land_ellipse(x + 9, 49, 17.5, 13.0, 319, "crimson_cliff")
    paint_land_ellipse(262, 81, 18.5, 13.5, 552, "dragon_cavern")
    paint_land_ellipse(302, 81, 18.5, 13.5, 552, "dragon_cavern")

    # 4) Northwest Black Marsh Peninsula (EP 30..33): x=8..118, y=36..62 + y=6..30(EP33)
    for x in range(16, 114, 18):
        paint_land_ellipse(x + 6, 49, 17.0, 13.0, 36, "black_marsh")
    paint_land_ellipse(22, 18, 17.5, 13.5, 36, "black_marsh")

    # 5) Northern Dawn & Citadel Continent (EP 34..40): x=48..316, y=5..31
    for x in range(54, 314, 18):
        b = "dawn_peace" if x >= 278 else "oak_sanctuary"
        paint_land_ellipse(x + 8, 18, 17.5, 13.0, BIOME_DEFS[b]["road"], b)

    # Second pass: carve each of the 40 Episode regions with authentic terrain/indoor palaces/islands
    for reg in REGIONS:
        rid = reg["id"]
        ep = reg["episodes"][0]
        biome = reg["biomeTheme"]
        bdef = BIOME_DEFS[biome]
        rx, ry, rw, rh = reg["x"], reg["y"], reg["w"], reg["h"]
        cx, cy = rx + rw // 2, ry + rh // 2
        edges = stage_edges[rid]
        road_tile = bdef["road"]

        if biome in ("red_palace", "black_citadel"):
            # Indoor Palace / Citadel surrounded by walkable coastal courtyard, with open N/S/E/W archways
            pfx = "r6" if biome == "red_palace" else "r8"
            for y in range(ry, ry + rh):
                for x in range(rx, rx + rw):
                    set_tile(x, y, 553, solid=False)
                    in_h_arch = (x < rx + 3 and cy - 3 <= y <= cy + 3) or (x >= rx + rw - 3 and cy - 3 <= y <= cy + 3)
                    in_v_arch = (y < ry + 3 and cx - 3 <= x <= cx + 3) or (y >= ry + rh - 3 and cx - 3 <= x <= cx + 3)
                    on_border = x < rx + 2 or x >= rx + rw - 2 or y < ry + 2 or y >= ry + rh - 2
                    if in_h_arch or in_v_arch:
                        palace_cells[str(idx(x, y))] = f"{pfx}_carpet"
                    elif on_border:
                        is_win = (y < ry + 3 or y >= ry + rh - 3) and (x % 6 in (2, 3)) and (rx + 5 <= x <= rx + rw - 6) and not (cx - 4 <= x <= cx + 4)
                        palace_cells[str(idx(x, y))] = f"{pfx}_window" if is_win else f"{pfx}_wall"
                        collisions_set.add(idx(x, y))
                    else:
                        in_dais = (cx - 4 <= x <= cx + 4) and (cy - 3 <= y <= cy + 3)
                        on_h_road = (cy - 2 <= y <= cy + 2)
                        on_v_road = (cx - 2 <= x <= cx + 2)
                        if in_dais or on_h_road or on_v_road:
                            palace_cells[str(idx(x, y))] = f"{pfx}_carpet"
                        else:
                            palace_cells[str(idx(x, y))] = f"{pfx}_floor"
            for bx, by in ((rx + 5, ry + 5), (rx + rw - 6, ry + 5), (rx + 5, ry + rh - 6), (rx + rw - 6, ry + rh - 6)):
                palace_cells[str(idx(bx, by))] = f"{pfx}_brazier"
                collisions_set.add(idx(bx, by))
            for px, py in ((rx + 7, ry + 5), (rx + rw - 8, ry + 5), (rx + 7, ry + rh - 6), (rx + rw - 8, ry + rh - 6)):
                palace_cells[str(idx(px, py))] = f"{pfx}_pillar"
                collisions_set.add(idx(px, py))

        elif biome in ("mist_lake", "wind_isle", "harbor_isle"):
            # True Ocean Islands surrounded by navigable sea water (WATER_TILE = 1820)
            for y in range(ry, ry + rh):
                for x in range(rx, rx + rw):
                    dx = (x - cx) / 14.0
                    dy = (y - cy) / 10.5
                    ang = math.atan2(y - cy, x - cx)
                    dist2 = dx * dx + dy * dy
                    thresh = 1.0 + 0.08 * math.sin(ang * 5.0 + ep)
                    if dist2 <= thresh:
                        set_tile(x, y, 319 if dist2 > 0.72 else 2, solid=False)
                    else:
                        set_tile(x, y, WATER_TILE, solid=True)
                        water_edge_cells.add(idx(x, y))

        elif biome in ("lava_prison", "dragon_cavern"):
            # Underground Vault / Dragon Cavern carved inside continent
            sx, sy = bdef["slice"]
            stamp_wc_rect(rx + 1, ry + 1, sx, sy, rw - 2, rh - 2)
            for y in range(ry + 3, ry + rh - 3):
                for x in range(rx + 3, rx + rw - 3):
                    set_tile(x, y, 552, solid=False)

        else:
            # Open-air continental biome: natural wide terrain without hard wall borders
            sx, sy = bdef["slice"]
            stamp_wc_rect(rx + 2, ry + 2, sx, sy, rw - 4, rh - 4)
            for y in range(ry + 3, ry + rh - 3):
                for x in range(rx + 3, rx + rw - 3):
                    ci = idx(x, y)
                    if ci in collisions_set:
                        # Keep interior wide open for riding horses & exploring
                        if not (x < rx + 5 or x >= rx + rw - 5 or y < ry + 5 or y >= ry + rh - 5):
                            set_tile(x, y, 2 if biome in ("oak_sanctuary", "dawn_peace") else road_tile, solid=False)
            if biome == "black_marsh":
                for x in range(rx + 4, rx + rw - 4):
                    if cx - 5 <= x <= cx + 5:
                        continue
                    for ty in (ry + 4, ry + rh - 5):
                        ci = idx(x, ty)
                        collisions_set.add(ci)
                        black_lava_cells.append(ci)

        # Ensure clean 20x14 central plaza & wide crossways inside every region
        if biome not in ("red_palace", "black_citadel"):
            for y in range(cy - 6, cy + 7):
                for x in range(cx - 9, cx + 10):
                    t = road_tile if (abs(x - cx) <= 2 or abs(y - cy) <= 2) else (552 if biome in ("lava_prison", "dragon_cavern") else (2 if biome in ("oak_sanctuary", "dawn_peace") else road_tile))
                    set_tile(x, y, t, solid=False)

            # Wooden harbor piers / sea bridges leading out to edges where islands meet sea
            def pave_coast_way(x0: int, y0: int, x1: int, y1: int) -> None:
                for y in range(y0, y1 + 1):
                    for x in range(x0, x1 + 1):
                        ci = idx(x, y)
                        if ci in water_edge_cells:
                            set_tile(x, y, [WATER_TILE, 8], solid=False)
                        else:
                            set_tile(x, y, road_tile, solid=False)

            if "L" in edges:
                pave_coast_way(rx, cy - 1, cx, cy + 1)
            if "R" in edges:
                pave_coast_way(cx, cy - 1, rx + rw - 1, cy + 1)
            if "T" in edges:
                pave_coast_way(cx - 1, ry, cx + 1, cy)
            if "B" in edges:
                pave_coast_way(cx - 1, cy, cx + 1, ry + rh - 1)

    # 2. Carve wide open continental plains between regions on the SAME continent,
    #    and wooden sea bridges across open sea straits between separate continents/islands!
    for i in range(39):
        r0 = REGIONS[i]
        r1 = REGIONS[i + 1]
        same_continent = continent_group(i + 1) == continent_group(i + 2)
        b0 = r0["biomeTheme"]
        b1 = r1["biomeTheme"]
        if r0["y"] == r1["y"]:
            x0 = min(r0["x"] + r0["w"], r1["x"] + r1["w"])
            x1 = max(r0["x"], r1["x"])
            cy = r0["y"] + STAGE_H // 2
            if same_continent and b0 not in ("mist_lake", "wind_isle", "harbor_isle"):
                # Wide open land strip connecting neighboring regions on the same continent!
                road = BIOME_DEFS[b0]["road"]
                for y in range(r0["y"] + 4, r0["y"] + STAGE_H - 4):
                    for x in range(x0, x1):
                        set_tile(x, y, road if abs(y - cy) <= 2 else (2 if b0 in ("oak_sanctuary", "dawn_peace") else road), solid=False)
            else:
                # Wooden sea bridge over open ocean strait between islands
                for y in range(cy - 1, cy + 2):
                    for x in range(x0, x1):
                        set_tile(x, y, [WATER_TILE, 8], solid=False)
        else:
            # Vertical strait or land pass between rows
            y0 = r1["y"] + STAGE_H
            y1 = r0["y"]
            cx = r0["x"] + STAGE_W // 2
            if same_continent:
                road = BIOME_DEFS[b0]["road"]
                for y in range(y0, y1):
                    for x in range(r0["x"] + 6, r0["x"] + STAGE_W - 6):
                        set_tile(x, y, road if abs(x - cx) <= 2 else (2 if b0 in ("oak_sanctuary", "dawn_peace") else road), solid=False)
            else:
                for y in range(y0, y1):
                    for x in range(cx - 1, cx + 2):
                        set_tile(x, y, [WATER_TILE, 8], solid=False)

    # Extra open sea channels around EP 1..8 south coast & west archipelago so ships can sail freely!
    for x in range(4, W - 4):
        for y in (H - 5, H - 4, H - 3):
            set_tile(x, y, WATER_TILE, solid=True)
            water_edge_cells.add(idx(x, y))

    # Helper to test if rectangle overlaps central arena or highways
    def in_protected_zone(reg: dict, x0: int, y0: int, w_box: int, h_box: int) -> bool:
        rx, ry, rw, rh = reg["x"], reg["y"], reg["w"], reg["h"]
        cx, cy = rx + rw // 2, ry + rh // 2
        x1, y1 = x0 + w_box - 1, y0 + h_box - 1
        if not (x1 < cx - 10 or x0 > cx + 10 or y1 < cy - 7 or y0 > cy + 7):
            return True
        if not (y1 < cy - 2 or y0 > cy + 2):
            return True
        if not (x1 < cx - 2 or x0 > cx + 2):
            return True
        return False

    BUILDING_BY_BIOME = {
        "snow_village":    "ch0_cabin",
        "crimson_cliff":   "ch2_tower",
        "northern_tundra": "ch0_cottage",
        "red_palace":      None,
        "lava_prison":     None,
        "oak_sanctuary":   "ch1_shrine",
        "mist_lake":       "ch4_lakehut",
        "wind_isle":       "ch4_isle",
        "harbor_isle":     "ch5_fort",
        "dragon_cavern":   None,
        "black_marsh":     "ch7_marshhut",
        "black_citadel":   None,
        "dawn_peace":      "ch1_inn",
    }

    TREE_BY_BIOME = {
        "snow_village":    ["snowy_pine1", "snowy_pine2", "birch"],
        "crimson_cliff":   ["pine", "street_lamp"],
        "northern_tundra": ["snowy_pine1", "snowy_pine2"],
        "red_palace":      [],
        "lava_prison":     [],
        "oak_sanctuary":   ["birch", "willow", "street_lamp"],
        "mist_lake":       ["palm_tree", "willow", "street_lamp"],
        "wind_isle":       ["palm_tree", "willow"],
        "harbor_isle":     ["palm_tree", "street_lamp"],
        "dragon_cavern":   [],
        "black_marsh":     ["willow", "pine"],
        "black_citadel":   [],
        "dawn_peace":      ["birch", "willow", "street_lamp"],
    }

    waypoints: list[dict] = []
    landmarks: list[dict] = []
    props: list[dict] = []
    world_chests: list[dict] = []
    field_elites: list[dict] = []
    roaming_mobs: list[dict] = []

    for reg in REGIONS:
        rid = reg["id"]
        ep = reg["episodes"][0]
        chapter = (ep - 1) // 5
        biome = reg["biomeTheme"]
        rx, ry, rw, rh = reg["x"], reg["y"], reg["w"], reg["h"]
        cx, cy = rx + rw // 2, ry + rh // 2

        waypoints.append({"id": f"wp-reg-{rid}", "regionId": rid, "x": cx, "y": cy})
        occupied = {(cx, cy), (cx, cy + 2), (cx + 2, cy - 1)}

        bkey = BUILDING_BY_BIOME.get(biome)
        if bkey and bkey in bmeta:
            bm = bmeta[bkey]
            scale = 0.44
            wt = max(3.0, (bm["w"] * scale) / 16.0)
            ht = max(3.0, (bm["h"] * scale) / 16.0)
            fw, fh = int(round(wt)), int(round(ht))
            lx, ly = rx + 3, ry + 2
            if not in_protected_zone(reg, lx, ly, fw + 1, fh + 1):
                landmarks.append({
                    "key": bkey,
                    "regionId": rid,
                    "x": lx,
                    "y": ly,
                    "wTiles": round(wt, 2),
                    "hTiles": round(ht, 2),
                })

        palette = TREE_BY_BIOME.get(biome, [])
        if palette:
            corner_spots = [
                (rx + rw - 6, ry + 4),
                (rx + 6, ry + rh - 5),
                (rx + rw - 6, ry + rh - 5),
            ]
            for ti, (tx, ty) in enumerate(corner_spots):
                if in_protected_zone(reg, tx, ty, 2, 2):
                    continue
                if idx(tx, ty) in collisions_set:
                    continue
                pkey = palette[ti % len(palette)]
                props.append({
                    "key": pkey,
                    "regionId": rid,
                    "x": tx,
                    "y": ty,
                    "scaleTiles": 1.8 if pkey == "street_lamp" else 2.4,
                })
                collisions_set.add(idx(tx, ty))
                occupied.add((tx, ty))

        ch_x, ch_y = cx - 7, cy - 5
        assert idx(ch_x, ch_y) not in collisions_set, f"Chest blocked at {(ch_x, ch_y)}"
        world_chests.append({
            "id": f"ow-chest-{rid}",
            "regionId": rid,
            "x": ch_x,
            "y": ch_y,
            "items": TIER_ITEMS_BY_CHAPTER[min(7, chapter)],
        })
        occupied.add((ch_x, ch_y))

        if rid % 2 == 1:
            mkind, nko, nen = ELITE_BY_BIOME[biome]
            ex, ey = cx + 7, cy + 4
            assert idx(ex, ey) not in collisions_set, f"Elite blocked at {(ex, ey)}"
            field_elites.append({
                "id": f"elite-{rid}",
                "regionId": rid,
                "x": ex,
                "y": ey,
                "mobKind": mkind,
                "nameKo": nko,
                "nameEn": nen,
                "quoteKo": f"{nko}: 감히 이곳을 지나가려 하느냐!",
                "quoteEn": f"{nen}: Halt, challenger!",
            })
            occupied.add((ex, ey))

        rkinds = ROAMING_BY_BIOME[biome]
        roam_spots = [(cx - 7, cy + 4), (cx + 7, cy - 5), (cx - 5, cy - 5)]
        for mi, (mx, my) in enumerate(roam_spots):
            if idx(mx, my) not in collisions_set and (mx, my) not in occupied:
                roaming_mobs.append({
                    "id": f"roam-{rid}-{mi}",
                    "regionId": rid,
                    "x": mx,
                    "y": my,
                    "mobKind": rkinds[mi % len(rkinds)],
                })
                occupied.add((mx, my))

    # Outer world boundary remains ocean/solid perimeter
    for x in range(W):
        for y in (0, 1, H - 2, H - 1):
            set_tile(x, y, WATER_TILE, solid=True)
    for y in range(H):
        for x in (0, 1, W - 2, W - 1):
            set_tile(x, y, WATER_TILE, solid=True)

    # Full open-world BFS verification across all continents & islands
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
    for fe in field_elites:
        assert (fe["x"], fe["y"]) in visited, f"Elite {fe['id']} unreachable!"
    for ch in world_chests:
        assert (ch["x"], ch["y"]) in visited, f"Chest {ch['id']} unreachable!"
    for rm in roaming_mobs:
        assert (rm["x"], rm["y"]) in visited, f"Roaming mob {rm['id']} unreachable!"

    ocean_count = sum(1 for v in data if v == WATER_TILE)
    world_json = {
        "width": W,
        "height": H,
        "tilesize": 16,
        "collisions": sorted(collisions_set),
        "high": wc.get("high", []),
        "animated": wc.get("animated", {}),
        "sceneryTiles": {str(WATER_TILE): "water"},
        "blackLavaCells": sorted(set(black_lava_cells)),
        "palaceCells": palace_cells,
        "data": data,
        "regions": REGIONS,
        "gates": GATES,
        "waypoints": waypoints,
        "fieldElites": field_elites,
        "worldChests": world_chests,
        "roamingMobs": roaming_mobs,
        "landmarks": landmarks,
        "props": props,
    }
    MAP_OUT.write_text(json.dumps(world_json), "utf-8")
    print(
        f"Generated {MAP_OUT}: {W}x{H} | oceanTiles={ocean_count}, walkableLand={len(visited)}, "
        f"regions={len(REGIONS)}, landmarks={len(landmarks)}, props={len(props)}, "
        f"roaming={len(roaming_mobs)}, elites={len(field_elites)}, chests={len(world_chests)}"
    )


if __name__ == "__main__":
    main()
