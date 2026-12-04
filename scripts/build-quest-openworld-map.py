#!/usr/bin/env python3
"""
Build SNSHero's 192x144 Seamless Open-World Continent Map by compositing
authentic hand-crafted BrowserQuest (world_client.json) terrain & dungeon slices:
  - Authentic winding footpaths, bridges, coastlines, forest groves, and underground
    cave chambers (never shearing multi-tile cliffs inside outdoor regions)
  - Preserves BrowserQuest native `high` (overhead tree tops/pillars) and `animated` tiles
  - Connects regions through naturally open 3-tile gate mouths (plus clean rock-only cave corridors in R3)
  - Layers biome-matched CC0 pixel-buildings landmarks, extra cordon-sprites trees/lamps/windmill,
    108 roaming field mobs (12 per region), 18 story-quote elites, and 27 chests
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

W, H = 192, 144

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

# Source slices copied verbatim from world_client.json (172 x 314).
# Every outdoor slice's main connected walkable terrain naturally aligns with its 3-tile gate mouths
# so zero outdoor cliffs or ledges are ever sheared or carved.
REGION_SLICES = {
    0: {"sx": 1, "sy": 194, "dx": 0, "dy": 0, "w": 60, "h": 44, "trail": 36},     # Village center/west
    1: {"sx": 22, "sy": 194, "dx": 0, "dy": 0, "w": 60, "h": 44, "trail": 36},    # Village east + bridges/river (L & R [20,21,22] open)
    2: {"sx": 12, "sy": 74, "dx": 0, "dy": 0, "w": 60, "h": 44, "trail": 319},    # Desert cliffs & mesas (sand trail 319)
    3: {"sx": 112, "sy": 205, "dx": 1, "dy": 4, "w": 58, "h": 38, "trail": 552},   # Main connected Cave Dungeon!
    4: {"sx": 4, "sy": 262, "dx": 0, "dy": 0, "w": 60, "h": 44, "trail": 319},    # Beach coastline & cove
    5: {"sx": 20, "sy": 260, "dx": 0, "dy": 0, "w": 60, "h": 44, "trail": 319},   # Eastern beach & cliffs (R [20,21,22] & T [28,29,30] open)
    6: {"sx": 2, "sy": 4, "dx": 0, "dy": 0, "w": 60, "h": 44, "trail": 553},      # Lavaland obsidian bridges
    7: {"sx": 10, "sy": 140, "dx": 0, "dy": 0, "w": 60, "h": 44, "trail": 36},    # Forest / Marsh winding woods
    8: {"sx": 54, "sy": 4, "dx": 0, "dy": 0, "w": 60, "h": 44, "trail": 553},     # Pure seamless Lavaland citadel
}

FIELD_ELITE_DEFS = [
    ("elite-0a", 0, 16, 110, "frostwolf", "길 잃은 설원 늑대", "Stray Snow Wolf", "크르릉… 수련장의 피 냄새가 난다!", "Grrr... I smell fresh training blades!"),
    ("elite-0b", 0, 46, 130, "scarecrow", "폭주한 고대 허수아비", "Runaway Ancient Scarecrow", "경고! 카단, 별의 호흡을 완성하라!", "Warning! Kadan, master the Star-Breathing!"),
    ("elite-1a", 1, 80, 108, "crimsonraider", "적색 약탈단 척후장", "Crimson Raider Scout", "엘윈마을의 비밀은 우리 손에 떨어진다!", "Elwin Village's secret belongs to us!"),
    ("elite-1b", 1, 112, 130, "frostwolf", "은빛 송곳니 우두머리", "Silverfang Alpha", "설원을 지나는 자, 이빨을 각오하라!", "None cross the snowfield unscathed!"),
    ("elite-2a", 2, 144, 112, "crimsonraider", "볼튼의 선봉 도적", "Bolton's Vanguard", "적갈기 명마도 이 절벽은 못 넘는다!", "Not even Crimson Mane can leap this cliff!"),
    ("elite-2b", 2, 174, 130, "ogre", "붉은 바위 거인", "Crimson Cliff Ogre", "성진호흡? 내 몽둥이 맛을 봐라!", "Star-Breathing? Taste my boulder club!"),
    ("elite-3a", 3, 144, 62, "managolem", "수정 핵 수호 골렘", "Crystal-Core Golem", "마력 수정의 주인이 아니면 돌아가라!", "Turn back unless you bear the Arcane Seal!"),
    ("elite-3b", 3, 175, 82, "eye", "심연의 수정 감시안", "Abyssal Crystal Beholder", "수정 동굴의 깊은 어둠을 엿보는 자를 삼킨다!", "The cavern's gaze devours all intruders!"),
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

ROAMING_KINDS_BY_REGION = {
    0: ["rat", "rat", "frostwolf", "crab", "rat", "frostwolf", "rat", "crab", "rat", "frostwolf", "rat", "rat"],
    1: ["frostwolf", "goblin", "frostwolf", "goblin", "rat", "frostwolf", "goblin", "rat", "frostwolf", "goblin", "frostwolf", "rat"],
    2: ["goblin", "crimsonraider", "goblin", "snake", "crimsonraider", "goblin", "snake", "crimsonraider", "goblin", "ogre", "snake", "goblin"],
    3: ["bat", "eye", "bat", "managolem", "snake", "bat", "eye", "managolem", "bat", "snake", "eye", "managolem"],
    4: ["crab", "crab", "mistassassin", "crab", "eye", "mistassassin", "crab", "rat", "mistassassin", "crab", "eye", "crab"],
    5: ["skeleton2", "corsair", "crab", "skeleton2", "corsair", "skeleton2", "crab", "corsair", "skeleton2", "eye", "corsair", "skeleton2"],
    6: ["palaceguard", "spectre", "palaceguard", "wizard", "spectre", "palaceguard", "spectre", "wizard", "palaceguard", "deathknight", "spectre", "wizard"],
    7: ["snake", "ogre", "snake", "spectre", "ogre", "snake", "bat", "snake", "ogre", "spectre", "snake", "bat"],
    8: ["deathknight", "wizard", "palaceguard", "deathknight", "wizard", "deathknight", "spectre", "palaceguard", "deathknight", "wizard", "spectre", "deathknight"],
}

CHEST_OFFSETS = [(-18, -12), (18, -12), (18, 12)]
TIER_ITEMS_BY_REGION = [
    [35, 61], [35, 22, 61], [35, 23, 65],
    [36, 23, 64], [36, 24, 64], [36, 24, 66],
    [39, 25, 66], [39, 25, 62], [39, 26, 63],
]


def main() -> None:
    wc = json.loads(WORLD_CLIENT.read_text("utf-8"))
    bmeta = json.loads(BUILDINGS_META.read_text("utf-8"))
    wcW = wc["width"]
    wcData = wc["data"]
    wcH = min(wc["height"], len(wcData) // wcW)
    wcCols = set(wc.get("collisions", []))

    # Base continent initialized as solid rock/void tile 4
    data: list[int | list[int]] = [4] * (W * H)
    collisions_set: set[int] = set(range(W * H))
    rng = random.Random(20260412)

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
                sx = src_x + lx
                sy = src_y + ly
                if 0 <= sx < wcW and 0 <= sy < wcH:
                    si = sy * wcW + sx
                    tile = wcData[si]
                    if tile and tile != 0:
                        set_tile(dst_x + lx, dst_y + ly, tile, solid=(si in wcCols))

    # 1. Stamp authentic BrowserQuest biome/dungeon terrain into regions (except R5/R6/R8 bespoke designs)
    palace_cells: dict[str, str] = {}
    black_lava_cells: list[int] = []

    for reg in REGIONS:
        rid = reg["id"]
        rx, ry, rw, rh = reg["x"], reg["y"], reg["w"], reg["h"]
        if rid == 5:
            # Region 5: Round Deserted Island surrounded by expansive BrowserQuest ocean (tile 1820)
            cx_i, cy_i = rx + rw // 2, ry + rh // 2  # (32, 72)
            for y in range(ry, ry + rh):
                for x in range(rx, rx + rw):
                    dx = (x - cx_i) / 18.5
                    dy = (y - cy_i) / 13.5
                    ang = math.atan2(y - cy_i, x - cx_i)
                    dist2 = dx * dx + dy * dy
                    thresh = 1.0 + 0.08 * math.sin(ang * 5.0) + 0.05 * math.cos(ang * 3.0)
                    if dist2 <= thresh:
                        set_tile(x, y, 319, solid=False)
                    else:
                        set_tile(x, y, 1820, solid=True)
            # East wooden bridge connecting round island to gate-5 (x=61, y=70..72)
            for x in range(cx_i + 15, rx + rw):
                set_tile(x, 70, [1820, 8], solid=False)
                set_tile(x, 71, [1820, 8], solid=False)
                set_tile(x, 72, [1820, 8], solid=False)
            # North wooden bridge connecting round island to gate-6 (x=30..32, y=50)
            for y in range(ry, cy_i - 10):
                set_tile(30, y, [1820, 7], solid=False)
                set_tile(31, y, [1820, 8], solid=False)
                set_tile(32, y, [1820, 9], solid=False)
            continue

        if rid == 6:
            # Region 6: Lucian's Refined Crimson Stained-Glass Palace (x=2..61, y=2..45)
            for y in range(ry, ry + rh):
                for x in range(rx, rx + rw):
                    set_tile(x, y, 553, solid=False)
                    on_border = x < rx + 2 or x >= rx + rw - 2 or y < ry + 2 or y >= ry + rh - 2
                    south_arch = y >= ry + rh - 2 and 30 <= x <= 32
                    east_arch = x >= rx + rw - 2 and 22 <= y <= 24
                    if south_arch or east_arch:
                        palace_cells[str(idx(x, y))] = "r6_carpet"
                    elif on_border:
                        is_win = (y < ry + 2 or y >= ry + rh - 2) and (x % 7 in (2, 3, 4)) and (rx + 5 <= x <= rx + rw - 6)
                        palace_cells[str(idx(x, y))] = "r6_window" if is_win else "r6_wall"
                        collisions_set.add(idx(x, y))
                    else:
                        # Royal carpet cross & central crimson throne dais
                        in_dais = 25 <= x <= 37 and 13 <= y <= 25
                        on_south_runner = 29 <= x <= 33 and y >= 13
                        on_east_runner = 21 <= y <= 25 and x >= 25
                        if in_dais or on_south_runner or on_east_runner:
                            palace_cells[str(idx(x, y))] = "r6_carpet"
                        else:
                            palace_cells[str(idx(x, y))] = "r6_floor"
            # Symmetrical 2x2 colonnade pillars
            for px, py in (
                (12, 10), (48, 10), (12, 34), (48, 34),
                (21, 10), (39, 10), (21, 32), (39, 32),
            ):
                for dy in (0, 1):
                    for dx in (0, 1):
                        palace_cells[str(idx(px + dx, py + dy))] = "r6_pillar"
                        collisions_set.add(idx(px + dx, py + dy))
            # Glowing crimson palace braziers
            for bx, by in (
                (27, 41), (35, 41), (27, 29), (35, 29),
                (24, 12), (38, 12), (46, 19), (46, 27), (56, 20), (56, 26),
            ):
                palace_cells[str(idx(bx, by))] = "r6_brazier"
                collisions_set.add(idx(bx, by))
            continue

        if rid == 8:
            # Region 8: Final Citadel - Grand Dark Gothic Dracula Castle (x=130..189, y=2..45)
            for y in range(ry, ry + rh):
                for x in range(rx, rx + rw):
                    set_tile(x, y, 553, solid=False)
                    on_border = x < rx + 2 or x >= rx + rw - 2 or y < ry + 2 or y >= ry + rh - 2
                    west_arch = x < rx + 2 and 22 <= y <= 24
                    if west_arch:
                        palace_cells[str(idx(x, y))] = "r8_carpet"
                    elif on_border:
                        is_win = (y < ry + 2 or y >= ry + rh - 2) and (x % 7 in (2, 3, 4)) and (rx + 5 <= x <= rx + rw - 6)
                        palace_cells[str(idx(x, y))] = "r8_window" if is_win else "r8_wall"
                        collisions_set.add(idx(x, y))
                    elif (x in (141, 142, 177, 178)) and (ry + 5 <= y <= ry + rh - 6):
                        # Twin blood-lava cathedral moats with stone bridges
                        if (21 <= y <= 25) or (11 <= y <= 13):
                            palace_cells[str(idx(x, y))] = "r8_bridge"
                        else:
                            palace_cells[str(idx(x, y))] = "r8_moat"
                            collisions_set.add(idx(x, y))
                    else:
                        in_throne = 154 <= x <= 166 and 8 <= y <= 16
                        on_west_carpet = 21 <= y <= 25 and x <= 162
                        on_center_nave = 157 <= x <= 163 and 8 <= y <= 38
                        if in_throne:
                            palace_cells[str(idx(x, y))] = "r8_throne"
                        elif on_west_carpet or on_center_nave:
                            palace_cells[str(idx(x, y))] = "r8_carpet"
                        else:
                            palace_cells[str(idx(x, y))] = "r8_floor"
            # Symmetrical 2x2 Gothic spire pillars
            for px, py in (
                (148, 12), (170, 12), (148, 32), (170, 32),
                (135, 11), (183, 11), (135, 33), (183, 33),
            ):
                for dy in (0, 1):
                    for dx in (0, 1):
                        palace_cells[str(idx(px + dx, py + dy))] = "r8_pillar"
                        collisions_set.add(idx(px + dx, py + dy))
            # Flickering abyssal candelabra braziers
            for bx, by in (
                (134, 20), (134, 26), (155, 19), (165, 19),
                (153, 7), (167, 7), (155, 30), (165, 30),
                (145, 20), (174, 20), (145, 26), (174, 26),
            ):
                palace_cells[str(idx(bx, by))] = "r8_brazier"
                collisions_set.add(idx(bx, by))
            continue

        sl = REGION_SLICES[rid]
        stamp_wc_rect(rx + sl["dx"], ry + sl["dy"], sl["sx"], sl["sy"], sl["w"], sl["h"])

        if rid == 7:
            # Region 7: Flowing Black Lava Rivers across the Black Marsh (preserving 3 wide crossings!)
            crossings = [(78, 82), (95, 99), (112, 116)]
            for x in range(rx + 2, rx + rw - 2):
                if any(a <= x <= b for a, b in crossings):
                    continue
                y1 = int(round((ry + 10) + 2.2 * math.sin((x - rx) * 0.18)))
                y2 = int(round((ry + 33) + 2.2 * math.cos((x - rx) * 0.16)))
                for yc in (y1, y2):
                    for oy in (0, 1):
                        ty = yc + oy
                        if ry + 2 <= ty < ry + rh - 2:
                            ci = idx(x, ty)
                            collisions_set.add(ci)
                            black_lava_cells.append(ci)

    # Ensure outer border walls (2-tile margin) remain solid
    for x in range(W):
        for y in (0, 1, H - 2, H - 1):
            set_tile(x, y, 4, solid=True)
    for y in range(H):
        for x in (0, 1, W - 2, W - 1):
            set_tile(x, y, 4, solid=True)

    # Helper to compute walkable connected components inside a region
    # Using full region bounds (rx..rx+rw-1, ry..ry+rh-1) so border tiles align cleanly with gates.
    def region_walkable_components(reg: dict) -> list[list[tuple[int, int]]]:
        rx, ry, rw, rh = reg["x"], reg["y"], reg["w"], reg["h"]
        seen: set[tuple[int, int]] = set()
        comps: list[list[tuple[int, int]]] = []
        for y in range(ry, ry + rh):
            for x in range(rx, rx + rw):
                if (x, y) in seen or idx(x, y) in collisions_set:
                    continue
                q = deque([(x, y)])
                seen.add((x, y))
                comp: list[tuple[int, int]] = []
                while q:
                    ux, uy = q.popleft()
                    comp.append((ux, uy))
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        nx, ny = ux + dx, uy + dy
                        if rx <= nx < rx + rw and ry <= ny < ry + rh:
                            if (nx, ny) not in seen and idx(nx, ny) not in collisions_set:
                                seen.add((nx, ny))
                                q.append((nx, ny))
                comps.append(comp)
        comps.sort(key=len, reverse=True)
        return comps

    # 2. NEVER carve through multi-tile BrowserQuest cliffs inside any region.
    # Leave disconnected scenic pockets (comps[1:]) visually intact, and simply mark them non-walkable
    # so nothing spawns in unreachable pockets.
    region_main_comps: dict[int, list[tuple[int, int]]] = {}
    for reg in REGIONS:
        rid = reg["id"]
        comps = region_walkable_components(reg)
        if not comps:
            raise RuntimeError(f"Region {rid} has zero walkable tiles!")
        region_main_comps[rid] = comps[0]
        for sub in comps[1:]:
            for sx, sy in sub:
                collisions_set.add(idx(sx, sy))

    def carve_solid_line_3w(p0: tuple[int, int], p1: tuple[int, int], floor_tile: int) -> None:
        """Draw a clean 3-tile-wide straight orthogonal corridor replacing ONLY solid rock/void tiles."""
        x0, y0 = p0
        x1, y1 = p1
        if x0 == x1:
            step = 1 if y1 >= y0 else -1
            for y in range(y0, y1 + step, step):
                for ox in (-1, 0, 1):
                    tx, ty = x0 + ox, y
                    if idx(tx, ty) in collisions_set:
                        set_tile(tx, ty, floor_tile, solid=False)
        elif y0 == y1:
            step = 1 if x1 >= x0 else -1
            for x in range(x0, x1 + step, step):
                for oy in (-1, 0, 1):
                    tx, ty = x, y0 + oy
                    if idx(tx, ty) in collisions_set:
                        set_tile(tx, ty, floor_tile, solid=False)
        else:
            raise ValueError("Expected axis-aligned segment")

    # 3. Clean Gate Connections without shearing outdoor cliffs:
    # Fill the 4x3 gate passage itself smoothly (fromRegion trail on entry half, toRegion trail on exit half).
    for g in GATES:
        xs = [t[0] for t in g["tiles"]]
        ys = [t[1] for t in g["tiles"]]
        r_from = g["fromRegion"]
        r_to = g["toRegion"]
        trail_from = REGION_SLICES[r_from]["trail"]
        trail_to = REGION_SLICES[r_to]["trail"]
        horizontal_gate = "sealCol" in g  # bridges two horizontally adjacent regions
        if horizontal_gate:
            mid_x = (min(xs) + max(xs)) / 2.0
            from_on_left = REGIONS[r_from]["x"] < REGIONS[r_to]["x"]
            for gx, gy in g["tiles"]:
                use_from = (gx < mid_x) if from_on_left else (gx > mid_x)
                set_tile(gx, gy, trail_from if use_from else trail_to, solid=False)
        else:
            mid_y = (min(ys) + max(ys)) / 2.0
            from_on_top = REGIONS[r_from]["y"] < REGIONS[r_to]["y"]
            for gx, gy in g["tiles"]:
                use_from = (gy < mid_y) if from_on_top else (gy > mid_y)
                set_tile(gx, gy, trail_from if use_from else trail_to, solid=False)

    # ONLY for Region 3 (Underground Cave Dungeon surrounded by solid black rock padding),
    # connect its south mouth (gate-3 at x=159, y=93) and west mouth (gate-4 at x=130, y=71)
    # via straight 3-tile-wide rock-only L-corridors using cave floor tile 552.
    r3_main = region_main_comps[3]
    r3_south_target = min(r3_main, key=lambda p: (p[0] - 159) ** 2 + (p[1] - 93) ** 2)
    carve_solid_line_3w((159, 93), (159, r3_south_target[1]), 552)
    carve_solid_line_3w((159, r3_south_target[1]), r3_south_target, 552)

    r3_west_target = min(r3_main, key=lambda p: (p[0] - 130) ** 2 + (p[1] - 71) ** 2)
    carve_solid_line_3w((130, 71), (r3_west_target[0], 71), 552)
    carve_solid_line_3w((r3_west_target[0], 71), r3_west_target, 552)

    # Recompute main walkable component per region after cave corridor carving
    for reg in REGIONS:
        comps = region_walkable_components(reg)
        region_main_comps[reg["id"]] = comps[0]
        for sub in comps[1:]:
            for sx, sy in sub:
                collisions_set.add(idx(sx, sy))

    # Build nearest walkable helper restricted to main_comp
    def nearest_in_region(rid: int, tx: int, ty: int, avoid: set[tuple[int, int]] | None = None, min_sep: int = 0) -> tuple[int, int]:
        pts = region_main_comps[rid]
        ordered = sorted(pts, key=lambda p: (p[0] - tx) ** 2 + (p[1] - ty) ** 2)
        if not avoid:
            return ordered[0]
        for px, py in ordered:
            if all(abs(px - ax) + abs(py - ay) >= min_sep for ax, ay in avoid):
                return (px, py)
        return ordered[0]

    # 4. Waypoints (center/plaza walkable point per region)
    waypoints = []
    waypoint_coords: dict[int, tuple[int, int]] = {}
    for reg in REGIONS:
        rid = reg["id"]
        rcx = reg["x"] + reg["w"] // 2
        rcy = reg["y"] + reg["h"] // 2
        wx, wy = nearest_in_region(rid, rcx, rcy)
        waypoint_coords[rid] = (wx, wy)
        waypoints.append({"id": f"wp-reg-{rid}", "regionId": rid, "x": wx, "y": wy})

    # 5. Biome-matched CC0 Pixel-Buildings landmarks on naturally open walkable clearings
    # (Region 3 Cave stays pure underground cavern with no outdoor houses!)
    building_candidates = {
        0: [("ch4_lakehut", 0.50), ("windmill_marker", 0.0)],
        1: [("ch0_cabin", 0.48), ("ch0_cottage", 0.50), ("ch1_inn", 0.48)],
        2: [("ch2_keep", 0.50), ("ch2_tower", 0.48)],
        3: [],  # Pure dungeon cave!
        4: [("ch4_lakehut", 0.50), ("ch4_ferry", 0.48)],
        5: [("ch5_fort", 0.48), ("ch5_castellum", 0.48)],
        6: [],  # Refined Crimson Glass Palace interior!
        7: [("ch7_marshhut", 0.48), ("ch7_temple", 0.48)],
        8: [],  # Grand Dark Gothic Dracula Castle interior!
    }

    landmarks: list[dict] = []
    props: list[dict] = []
    occupied_features: set[tuple[int, int]] = set(waypoint_coords.values())

    for reg in REGIONS:
        rid = reg["id"]
        rx, ry, rw, rh = reg["x"], reg["y"], reg["w"], reg["h"]
        main_set = set(region_main_comps[rid])
        wx, wy = waypoint_coords[rid]

        for bkey, scale in building_candidates.get(rid, []):
            if bkey == "windmill_marker":
                candidates = [
                    p for p in region_main_comps[rid]
                    if 5 <= abs(p[0] - wx) + abs(p[1] - wy) <= 15
                    and all((p[0] + dx, p[1] + dy) in main_set for dx in range(-1, 3) for dy in range(-1, 3))
                ]
                if candidates:
                    px, py = candidates[len(candidates) // 3]
                    props.append({"key": "windmill", "regionId": rid, "x": px, "y": py, "scaleTiles": 3.8})
                    collisions_set.add(idx(px, py))
                    occupied_features.add((px, py))
                continue

            bm = bmeta[bkey]
            wt = max(3.4, (bm["w"] * scale) / 16.0)
            ht = max(3.4, (bm["h"] * scale) / 16.0)
            fw, fh = int(round(wt)), int(round(ht))

            placed = False
            for py in range(ry + 3, ry + rh - fh - 3, 2):
                if placed:
                    break
                for px in range(rx + 3, rx + rw - fw - 3, 2):
                    if abs(px - wx) < 6 and abs(py - wy) < 6:
                        continue
                    if any(abs(px - lm["x"]) < 8 and abs(py - lm["y"]) < 7 for lm in landmarks if lm["regionId"] == rid):
                        continue
                    if all((px + cx, py + cy) in main_set for cx in range(-1, fw + 1) for cy in range(-1, fh + 1)):
                        landmarks.append({
                            "key": bkey,
                            "regionId": rid,
                            "x": px,
                            "y": py,
                            "wTiles": round(wt, 2),
                            "hTiles": round(ht, 2),
                        })
                        for fy in range(py + int(fh * 0.55), py + fh):
                            for fx in range(px + 1, px + max(2, fw - 1)):
                                collisions_set.add(idx(fx, fy))
                                occupied_features.add((fx, fy))
                        placed = True
                        break

    # Recompute main walkable comp after landmark footprints
    for reg in REGIONS:
        region_main_comps[reg["id"]] = region_walkable_components(reg)[0]

    # 6. Place World Chests (27), Field Elites (18), and 108 Roaming Field Mobs
    world_chests = []
    for reg in REGIONS:
        rid = reg["id"]
        rcx = reg["x"] + reg["w"] // 2
        rcy = reg["y"] + reg["h"] // 2
        for ci, (ox, oy) in enumerate(CHEST_OFFSETS):
            cx, cy = nearest_in_region(rid, rcx + ox, rcy + oy, occupied_features, min_sep=4)
            occupied_features.add((cx, cy))
            world_chests.append({
                "id": f"ow-chest-{rid}-{ci}",
                "regionId": rid,
                "x": cx,
                "y": cy,
                "items": TIER_ITEMS_BY_REGION[rid],
            })

    field_elites = []
    for eid, rid, ex, ey, mob_kind, name_ko, name_en, quote_ko, quote_en in FIELD_ELITE_DEFS:
        fx, fy = nearest_in_region(rid, ex, ey, occupied_features, min_sep=4)
        occupied_features.add((fx, fy))
        field_elites.append({
            "id": eid,
            "regionId": rid,
            "x": fx,
            "y": fy,
            "mobKind": mob_kind,
            "nameKo": name_ko,
            "nameEn": name_en,
            "quoteKo": quote_ko,
            "quoteEn": quote_en,
        })

    roaming_mobs = []
    for reg in REGIONS:
        rid = reg["id"]
        pts = list(region_main_comps[rid])
        rng.shuffle(pts)
        kinds = ROAMING_KINDS_BY_REGION[rid]
        wx, wy = waypoint_coords[rid]
        placed = 0
        for px, py in pts:
            if placed >= 12:
                break
            if abs(px - wx) + abs(py - wy) < 6:
                continue
            if any(abs(px - ox) + abs(py - oy) < 4 for ox, oy in occupied_features):
                continue
            occupied_features.add((px, py))
            roaming_mobs.append({
                "id": f"roam-{rid}-{placed}",
                "regionId": rid,
                "x": px,
                "y": py,
                "mobKind": kinds[placed % len(kinds)],
            })
            placed += 1
        while placed < 12:
            px, py = nearest_in_region(rid, wx + rng.randint(-18, 18), wy + rng.randint(-12, 12), occupied_features, min_sep=2)
            occupied_features.add((px, py))
            roaming_mobs.append({
                "id": f"roam-{rid}-{placed}",
                "regionId": rid,
                "x": px,
                "y": py,
                "mobKind": kinds[placed % len(kinds)],
            })
            placed += 1

    # 7. Layer rich extra cordon-sprites trees & street lamps on non-blocking scenic spots
    tree_palette_by_region = {
        0: ["snowy_pine1", "snowy_pine2", "birch"],  # Snowstorm village winter trees
        1: ["street_lamp", "street_lamp", "birch", "street_lamp"],  # Dark night village with lit roadside street lamps
        2: ["pine", "street_lamp"],
        3: [],  # Cave uses authentic BQ torches, mushrooms & stalagmites!
        4: ["palm_tree", "willow", "street_lamp"],
        5: ["palm_tree"],  # Tropical palms on the round deserted island!
        6: [],  # Crimson Glass Palace interior
        7: ["willow", "pine"],
        8: [],  # Dark Gothic Dracula Castle interior
    }

    for reg in REGIONS:
        rid = reg["id"]
        palette = tree_palette_by_region[rid]
        if not palette:
            continue
        pts = list(region_main_comps[rid])
        rng.shuffle(pts)
        main_set = set(pts)
        target_cnt = 26 if rid == 1 else (18 if rid in (0, 4, 7) else 10)
        placed = 0
        for px, py in pts:
            if placed >= target_cnt:
                break
            if any(abs(px - ox) + abs(py - oy) < 4 for ox, oy in occupied_features):
                continue
            if sum(1 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)) if (px + dx, py + dy) in main_set) < 4:
                continue
            if any(lm["x"] - 1 <= px <= lm["x"] + lm["wTiles"] + 1 and lm["y"] - 1 <= py <= lm["y"] + lm["hTiles"] + 1 for lm in landmarks if lm["regionId"] == rid):
                continue
            key = palette[placed % len(palette)]
            scale = 1.8 if key == "street_lamp" else 2.5
            props.append({"key": key, "regionId": rid, "x": px, "y": py, "scaleTiles": scale})
            collisions_set.add(idx(px, py))
            occupied_features.add((px, py))
            placed += 1

    # 8. Final continent-wide BFS reachability verification from Region 0 waypoint
    start_pt = waypoint_coords[0]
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

    for wp in waypoints:
        assert (wp["x"], wp["y"]) in visited, f"Waypoint {wp['id']} {(wp['x'], wp['y'])} unreachable!"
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
        f"Generated {MAP_OUT}: {W}x{H}, {len(landmarks)} landmarks, {len(props)} props/trees/lamps, "
        f"{len(roaming_mobs)} roaming mobs, {len(field_elites)} elites, {len(world_chests)} chests. "
        f"Reachable continent tiles: {len(visited)}"
    )


if __name__ == "__main__":
    main()
