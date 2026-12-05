#!/usr/bin/env python3
"""
Build SNSHero's 40-Stage Seamless S-Curve Open-World Continent Map (324 x 164):
  - 8 columns x 5 rows = 40 dedicated stage regions (EP 1..40), each 36 x 28 tiles
    arranged in a clean S-curve progression from bottom-left (EP 1) to top-right (EP 40)
  - 39 sequential 4-tile-wide gates (`gate-1` .. `gate-39`, unlockAtEpisode = 2..40)
  - Every stage matches the exact novel biome (`biomeTheme`) and enforces:
      * 22 x 16 obstacle-free central arena
      * 5-tile-wide straight highway/bridge corridors directly from Entry Gate -> Center -> Exit Gate
      * Corner-only scenic landmarks, trees, and lamps (zero obstacles ever block AUTO paths)
  - 40 waypoints, 40 world chests, 20 themed field elites, 120 roaming field mobs
  - Verified by strict sequential BFS between every adjacent stage EP i -> EP i+1 (<= 55 tiles)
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

# 13 Exact Novel Biome Definitions -> zone, map color, road tile, client terrain slice (sx, sy)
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

# Exact 40 Novel Episodes (titleKo, titleEn, biomeTheme)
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
    "snow_village":    ["rat", "frostwolf", "crimsonraider"],
    "crimson_cliff":   ["goblin", "crimsonraider", "snake"],
    "northern_tundra": ["frostwolf", "crimsonraider", "goblin"],
    "red_palace":      ["palaceguard", "spectre", "wizard"],
    "lava_prison":     ["bat", "eye", "managolem"],
    "oak_sanctuary":   ["frostwolf", "goblin", "snake"],
    "mist_lake":       ["crab", "mistassassin", "eye"],
    "wind_isle":       ["crab", "mistassassin", "eye"],
    "harbor_isle":     ["corsair", "skeleton2", "crab"],
    "dragon_cavern":   ["bat", "managolem", "eye"],
    "black_marsh":     ["snake", "ogre", "spectre"],
    "black_citadel":   ["deathknight", "wizard", "palaceguard"],
    "dawn_peace":      ["rat", "frostwolf", "crab"],
}

ELITE_BY_BIOME = {
    "snow_village":    ("crimsonraider", "설원 토벌대 척후병",    "Snowfield Vanguard Scout"),
    "crimson_cliff":   ("crimsonraider", "볼튼의 적색 약탈단장",  "Crimson Raider Captain"),
    "northern_tundra": ("frostwolf",     "은빛 송곳니 우두머리",  "Silverfang Alpha"),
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
    srow = idx0 // COLS          # 0 (bottom) .. 4 (top)
    pos_in_row = idx0 % COLS
    col = pos_in_row if (srow % 2 == 0) else (COLS - 1 - pos_in_row)
    vrow = (ROWS - 1) - srow     # 4 (bottom) .. 0 (top)
    rx = MARGIN + col * STEP_X
    ry = MARGIN + vrow * STEP_Y
    return rx, ry, col, srow


def main() -> None:
    wc = json.loads(WORLD_CLIENT.read_text("utf-8"))
    bmeta = json.loads(BUILDINGS_META.read_text("utf-8"))
    wcW = wc["width"]
    wcData = wc["data"]
    wcH = min(wc["height"], len(wcData) // wcW)
    wcCols = set(wc.get("collisions", []))

    # Outer continent walls filled with solid rock tile 4
    data: list[int | list[int]] = [4] * (W * H)
    collisions_set: set[int] = set(range(W * H))
    rng = random.Random(20261205)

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

    # Pre-compute REGIONS and stage entry/exit directions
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
        ep0 = i + 1
        ep1 = i + 2
        if r0["y"] == r1["y"]:
            # Horizontal gate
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
                "nameKo": f"{ep1}화 관문",
                "nameEn": f"EP {ep1} Gate",
                "tiles": tiles,
                "sealCol": gap_x + 1,
            })
        else:
            # Vertical turn upward (r1 is strictly above r0)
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
                "nameKo": f"{ep1}화 관문",
                "nameEn": f"EP {ep1} Gate",
                "tiles": tiles,
                "sealRow": gap_y + 1,
            })

    palace_cells: dict[str, str] = {}
    black_lava_cells: list[int] = []
    water_edge_cells: set[int] = set()

    # 1. Paint each of the 40 stages cleanly + carve guaranteed 22x16 arena + 5-tile Entry/Exit highways
    for reg in REGIONS:
        rid = reg["id"]
        biome = reg["biomeTheme"]
        bdef = BIOME_DEFS[biome]
        rx, ry, rw, rh = reg["x"], reg["y"], reg["w"], reg["h"]
        cx, cy = rx + rw // 2, ry + rh // 2
        edges = stage_edges[rid]
        road_tile = bdef["road"]

        if biome in ("red_palace", "black_citadel"):
            pfx = "r6" if biome == "red_palace" else "r8"
            for y in range(ry, ry + rh):
                for x in range(rx, rx + rw):
                    set_tile(x, y, 553, solid=False)
                    in_h_arch = ("L" in edges and x < rx + 2 and cy - 2 <= y <= cy + 2) or (
                        "R" in edges and x >= rx + rw - 2 and cy - 2 <= y <= cy + 2
                    )
                    in_v_arch = ("T" in edges and y < ry + 2 and cx - 2 <= x <= cx + 2) or (
                        "B" in edges and y >= ry + rh - 2 and cx - 2 <= x <= cx + 2
                    )
                    on_border = x < rx + 2 or x >= rx + rw - 2 or y < ry + 2 or y >= ry + rh - 2
                    if in_h_arch or in_v_arch:
                        palace_cells[str(idx(x, y))] = f"{pfx}_carpet"
                    elif on_border:
                        is_win = (y < ry + 2 or y >= ry + rh - 2) and (x % 6 in (2, 3)) and (rx + 4 <= x <= rx + rw - 5) and not (cx - 3 <= x <= cx + 3)
                        palace_cells[str(idx(x, y))] = f"{pfx}_window" if is_win else f"{pfx}_wall"
                        collisions_set.add(idx(x, y))
                    else:
                        in_dais = (cx - 4 <= x <= cx + 4) and (cy - 3 <= y <= cy + 3)
                        on_h_road = (cy - 2 <= y <= cy + 2) and (
                            ("L" in edges and x <= cx) or ("R" in edges and x >= cx) or (cx - 5 <= x <= cx + 5)
                        )
                        on_v_road = (cx - 2 <= x <= cx + 2) and (
                            ("T" in edges and y <= cy) or ("B" in edges and y >= cy)
                        )
                        if in_dais or on_h_road or on_v_road:
                            palace_cells[str(idx(x, y))] = f"{pfx}_carpet"
                        else:
                            palace_cells[str(idx(x, y))] = f"{pfx}_floor"
            # Decorative corner braziers & pillars strictly outside central 22x16 arena & highways
            for bx, by in ((rx + 4, ry + 4), (rx + rw - 5, ry + 4), (rx + 4, ry + rh - 5), (rx + rw - 5, ry + rh - 5)):
                palace_cells[str(idx(bx, by))] = f"{pfx}_brazier"
                collisions_set.add(idx(bx, by))
            for px, py in ((rx + 6, ry + 4), (rx + rw - 7, ry + 4), (rx + 6, ry + rh - 5), (rx + rw - 7, ry + rh - 5)):
                palace_cells[str(idx(px, py))] = f"{pfx}_pillar"
                collisions_set.add(idx(px, py))

        elif biome in ("mist_lake", "wind_isle", "harbor_isle"):
            # Crisp island surrounded by shimmering ocean/lake water + 5-tile wooden bridges to every gate!
            for y in range(ry, ry + rh):
                for x in range(rx, rx + rw):
                    dx = (x - cx) / 14.5
                    dy = (y - cy) / 10.5
                    ang = math.atan2(y - cy, x - cx)
                    dist2 = dx * dx + dy * dy
                    thresh = 1.0 + 0.06 * math.sin(ang * 4.0)
                    if dist2 <= thresh:
                        set_tile(x, y, 319, solid=False)
                    else:
                        set_tile(x, y, 1820, solid=True)
                        water_edge_cells.add(idx(x, y))

        else:
            sx, sy = bdef["slice"]
            stamp_wc_rect(rx, ry, sx, sy, rw, rh)
            # Clear any water/lava/cliff remnants inside interior corners first, keep walkable base
            for y in range(ry, ry + rh):
                for x in range(rx, rx + rw):
                    ci = idx(x, y)
                    if ci in collisions_set and (
                        biome == "oak_sanctuary" or biome == "dawn_peace"
                    ):
                        # Preserve trees only in far corner bands; keep open meadow everywhere else
                        if not (x < rx + 6 or x >= rx + rw - 6 or y < ry + 5 or y >= ry + rh - 5):
                            set_tile(x, y, 2, solid=False)
            if biome == "black_marsh":
                # Two decorative dark lava streams ONLY in top & bottom perimeter bands (never blocking arena or V/H roads)
                for x in range(rx + 2, rx + rw - 2):
                    if cx - 4 <= x <= cx + 4:
                        continue
                    for ty in (ry + 3, ry + rh - 4):
                        ci = idx(x, ty)
                        collisions_set.add(ci)
                        black_lava_cells.append(ci)

        # GUARANTEE 100% obstacle-free 22x16 Central Arena + 5-tile-wide Gate Highways!
        if biome not in ("red_palace", "black_citadel"):
            for y in range(cy - 7, cy + 8):
                for x in range(cx - 10, cx + 11):
                    set_tile(x, y, road_tile if (abs(x - cx) <= 2 or abs(y - cy) <= 2) else (552 if biome in ("lava_prison", "dragon_cavern") else road_tile), solid=False)

            def pave_highway(x0: int, y0: int, x1: int, y1: int) -> None:
                for y in range(y0, y1 + 1):
                    for x in range(x0, x1 + 1):
                        ci = idx(x, y)
                        if ci in water_edge_cells:
                            set_tile(x, y, [1820, 8], solid=False)
                        else:
                            set_tile(x, y, road_tile, solid=False)

            if "L" in edges:
                pave_highway(rx, cy - 2, cx, cy + 2)
            if "R" in edges:
                pave_highway(cx, cy - 2, rx + rw - 1, cy + 2)
            if "T" in edges:
                pave_highway(cx - 2, ry, cx + 2, cy)
            if "B" in edges:
                pave_highway(cx - 2, cy, cx + 2, ry + rh - 1)

    # 2. Fill all 39 Gate Corridors smoothly so neighboring stages seamlessly link up
    for g in GATES:
        r_from = REGIONS[g["fromRegion"]]
        r_to = REGIONS[g["toRegion"]]
        b_from = r_from["biomeTheme"]
        b_to = r_to["biomeTheme"]
        t_from = [1820, 8] if b_from in ("mist_lake", "wind_isle", "harbor_isle") else BIOME_DEFS[b_from]["road"]
        t_to = [1820, 8] if b_to in ("mist_lake", "wind_isle", "harbor_isle") else BIOME_DEFS[b_to]["road"]
        xs = [t[0] for t in g["tiles"]]
        ys = [t[1] for t in g["tiles"]]
        if "sealCol" in g:
            mid_x = (min(xs) + max(xs)) / 2.0
            from_left = r_from["x"] < r_to["x"]
            for gx, gy in g["tiles"]:
                use_from = (gx < mid_x) if from_left else (gx > mid_x)
                set_tile(gx, gy, t_from if use_from else t_to, solid=False)
        else:
            mid_y = (min(ys) + max(ys)) / 2.0
            from_top = r_from["y"] < r_to["y"]
            for gx, gy in g["tiles"]:
                use_from = (gy < mid_y) if from_top else (gy > mid_y)
                set_tile(gx, gy, t_from if use_from else t_to, solid=False)

    # Helper to test if rectangle overlaps Arena or N/S/E/W highways
    def in_protected_zone(reg: dict, x0: int, y0: int, w_box: int, h_box: int) -> bool:
        rx, ry, rw, rh = reg["x"], reg["y"], reg["w"], reg["h"]
        cx, cy = rx + rw // 2, ry + rh // 2
        x1, y1 = x0 + w_box - 1, y0 + h_box - 1
        # Arena [cx-11 .. cx+11, cy-8 .. cy+8]
        if not (x1 < cx - 11 or x0 > cx + 11 or y1 < cy - 8 or y0 > cy + 8):
            return True
        # Horizontal band [cy-3 .. cy+3]
        if not (y1 < cy - 3 or y0 > cy + 3):
            return True
        # Vertical band [cx-3 .. cx+3]
        if not (x1 < cx - 3 or x0 > cx + 3):
            return True
        return False

    # 3. Place corner-only scenic Landmarks, Props, Chests, Field Elites, and Roaming Mobs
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
        chapter = (ep - 1) // 5  # 0..7
        biome = reg["biomeTheme"]
        rx, ry, rw, rh = reg["x"], reg["y"], reg["w"], reg["h"]
        cx, cy = rx + rw // 2, ry + rh // 2

        waypoints.append({"id": f"wp-reg-{rid}", "regionId": rid, "x": cx, "y": cy})
        occupied = {(cx, cy), (cx, cy + 2), (cx + 2, cy - 1)}

        # Scenic corner landmark (top-left corner outside protected arena & roads)
        bkey = BUILDING_BY_BIOME.get(biome)
        if bkey and bkey in bmeta:
            bm = bmeta[bkey]
            scale = 0.44
            wt = max(3.0, (bm["w"] * scale) / 16.0)
            ht = max(3.0, (bm["h"] * scale) / 16.0)
            fw, fh = int(round(wt)), int(round(ht))
            lx, ly = rx + 2, ry + 2
            if not in_protected_zone(reg, lx, ly, fw + 1, fh + 1):
                landmarks.append({
                    "key": bkey,
                    "regionId": rid,
                    "x": lx,
                    "y": ly,
                    "wTiles": round(wt, 2),
                    "hTiles": round(ht, 2),
                })

        # Scenic corner trees / lamps (only inside the 4 safe outer corner pockets)
        palette = TREE_BY_BIOME.get(biome, [])
        if palette:
            corner_spots = [
                (rx + rw - 5, ry + 3),
                (rx + 4, ry + rh - 4),
                (rx + rw - 5, ry + rh - 4),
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

        # World Chest (1 per stage, safely inside arena upper-left)
        ch_x, ch_y = cx - 7, cy - 5
        assert idx(ch_x, ch_y) not in collisions_set
        world_chests.append({
            "id": f"ow-chest-{rid}",
            "regionId": rid,
            "x": ch_x,
            "y": ch_y,
            "items": TIER_ITEMS_BY_CHAPTER[min(7, chapter)],
        })
        occupied.add((ch_x, ch_y))

        # Field Elite (every 2 stages -> 20 elites across 40 stages!)
        if rid % 2 == 1:
            mkind, nko, nen = ELITE_BY_BIOME[biome]
            ex, ey = cx + 7, cy + 4
            assert idx(ex, ey) not in collisions_set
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

        # 3 Roaming Mobs per stage (zero scarecrows!) cleanly spaced inside arena corners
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

    # Keep outer world perimeter solid
    for x in range(W):
        for y in (0, 1, H - 2, H - 1):
            set_tile(x, y, 4, solid=True)
    for y in range(H):
        for x in (0, 1, W - 2, W - 1):
            set_tile(x, y, 4, solid=True)

    # 4. Strict Sequential & Continent-Wide BFS Verification
    def bfs_path_len(p0: tuple[int, int], p1: tuple[int, int]) -> int:
        q = deque([(p0[0], p0[1], 0)])
        seen = {p0}
        while q:
            ux, uy, d = q.popleft()
            if (ux, uy) == p1:
                return d
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = ux + dx, uy + dy
                if 0 <= nx < W and 0 <= ny < H and (nx, ny) not in seen and idx(nx, ny) not in collisions_set:
                    seen.add((nx, ny))
                    q.append((nx, ny, d + 1))
        return -1

    for i in range(39):
        p0 = (waypoints[i]["x"], waypoints[i]["y"])
        p1 = (waypoints[i + 1]["x"], waypoints[i + 1]["y"])
        dist = bfs_path_len(p0, p1)
        assert 1 <= dist <= 55, f"Stage step EP{i+1}->EP{i+2} failed BFS check: dist={dist} ({p0}->{p1})"

    # Full continent BFS from EP 1 waypoint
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

    world_json = {
        "width": W,
        "height": H,
        "tilesize": 16,
        "collisions": sorted(collisions_set),
        "high": wc.get("high", []),
        "animated": wc.get("animated", {}),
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
        f"Generated {MAP_OUT}: {W}x{H} ({len(REGIONS)} regions, {len(GATES)} gates), "
        f"{len(landmarks)} landmarks, {len(props)} props, {len(roaming_mobs)} roaming mobs, "
        f"{len(field_elites)} elites, {len(world_chests)} chests. Reachable tiles: {len(visited)}"
    )


if __name__ == "__main__":
    main()
