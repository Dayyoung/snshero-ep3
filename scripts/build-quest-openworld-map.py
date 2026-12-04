#!/usr/bin/env python3
"""
Build SNSHero's 192x144 Seamless Open-World Continent Map 100% from
SNSHero's original tileset_manifest.json & buildings_meta.json (ZERO BrowserQuest world_client.json).
  - 9 connected SNSHero biome regions in an S-curve continent layout
  - 8 progression gates/bridges, 9 waypoints, 18 novel-quote field elites, 27 world chests, 108 roaming mobs
  - Biome-matched landmarks (21 buildings) & props (trees, lamps, windmill, petals)
  - Four-way BFS verifies reachability and that every locked gate cuts off later regions
Outputs: public/quest-assets/snshero/snshero_world.json
"""
from __future__ import annotations

import json
import math
import random
from collections import deque
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SN_DIR = ROOT / "public" / "quest-assets" / "snshero"
MAP_OUT = SN_DIR / "snshero_world.json"
TILESET_MANIFEST = SN_DIR / "tileset_manifest.json"
BUILDINGS_META = SN_DIR / "buildings_meta.json"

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
    {"id": "gate-7", "fromRegion": 6, "toRegion": 7, "unlockAtEpisode": 31, "nameKo": "검은 늪 외곽 봉인", "nameEn": "Black Marsh Seal", "tiles": [[62, 22], [62, 23], [62, 24], [63, 22], [63, 23], [63, 24], [64, 22], [64, 23], [64, 24], [65, 22], [65, 23], [65, 24]], "sealCol": 63},
    {"id": "gate-8", "fromRegion": 7, "toRegion": 8, "unlockAtEpisode": 36, "nameKo": "최후의 성채 성문", "nameEn": "Final Citadel Gate", "tiles": [[126, 22], [126, 23], [126, 24], [127, 22], [127, 23], [127, 24], [128, 22], [128, 23], [128, 24], [129, 22], [129, 23], [129, 24]], "sealCol": 127},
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

ROAMING_KINDS_BY_REGION = {
    0: ["rat", "rat", "frostwolf", "crab", "rat", "frostwolf", "rat", "crab", "rat", "frostwolf", "rat", "rat"],
    1: ["frostwolf", "goblin", "frostwolf", "goblin", "rat", "frostwolf", "goblin", "rat", "frostwolf", "goblin", "frostwolf", "rat"],
    2: ["goblin", "crimsonraider", "goblin", "snake", "crimsonraider", "goblin", "snake", "crimsonraider", "goblin", "ogre", "snake", "goblin"],
    3: ["bat", "skeleton", "bat", "skeleton", "managolem", "bat", "skeleton", "eye", "bat", "skeleton", "managolem", "bat"],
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

# Distinct worldPos anchors from storyCampaign.ts. EP 1-3 are Chronicles;
# they share the EP 4 anchor rather than having separate clearings.
STAGE_WORLD_SPOTS: list[tuple[int, int]] = [
    (32, 122),  # EP 0
    (86, 120), (106, 120),  # Ch 1
]
for _ch_center in ((160, 120), (160, 72), (96, 72), (32, 72), (32, 24), (96, 24), (160, 24)):
    _cx, _cy = _ch_center
    for _ox, _oy in ((-12, 0), (0, -10), (12, 0), (0, 10), (0, 0)):
        STAGE_WORLD_SPOTS.append((_cx + _ox, _cy + _oy))

# Intermediate bends relative to each waypoint. Gate mouths supply the endpoints.
# These are single routes, not independent roads radiating from each stage.
ROUTE_BENDS = [
    [(0, 0), (9, 0), (16, -4), (24, -3)],                       # yard lane
    [(-25, -2), (-17, -7), (-10, 0), (0, 0), (10, 0), (19, 5), (24, 2)],  # snow pass
    [(-23, 0), (-16, 5), (-8, 7), (0, 0), (7, -8), (5, -16)],  # cliff switchback
    [],                                                        # cavern uses an enclosed floor plan
    [(23, 0), (17, -5), (10, -6), (0, 0), (-9, 4), (-19, 5), (-24, 1)],  # Wind Isle piers
    [(24, -1), (18, 6), (9, 8), (0, 0), (-7, -7), (-6, -14), (0, -18)],  # fort ramparts
    [(0, 17), (-6, 12), (-6, 6), (0, 0), (8, -6), (17, -7), (24, -4)],  # court processional
    [(-24, -4), (-17, -7), (-9, -3), (0, 0), (7, 6), (17, 7), (24, 3)],  # marsh boardwalk
    [],                                                        # citadel uses an enclosed floor plan
]

# Inclusive bounds (left, top, right, bottom) relative to the region waypoint.
INDOOR_ROOMS = {
    3: [(-25, -12, -9, 12), (-5, -17, 6, 5), (10, -12, 25, 15), (-6, 8, 8, 17)],
    8: [(-25, -8, -20, 7), (-17, -13, -7, 14), (-3, -17, 25, 18)],
}
# Each passage records its bounds and two walkable probes on opposite sides of
# the wall. The middle cross-section must be the only connection between them.
INDOOR_PASSAGES = {
    3: [
        ("south entry threshold", (-2, 17, 0, 21), (-1, 21), (0, 14)),
        ("west exit passage", (-30, -2, -25, 0), (-30, -1), (-20, -1)),
        ("west gallery passage", (-9, 2, -5, 4), (-12, 0), (0, 0)),
        ("east vault passage", (6, -5, 10, -3), (0, 0), (12, 0)),
        ("south antechamber passage", (3, 5, 5, 8), (0, 0), (0, 10)),
    ],
    8: [
        ("citadel entry threshold", (-30, -2, -25, 0), (-30, -1), (-23, 0)),
        ("guard hall passage", (-20, -5, -17, -3), (-23, 0), (-12, 0)),
        ("final arena choke", (-7, 4, -3, 6), (-12, 0), (0, 0)),
    ],
}

DIRS = ((1, 0), (-1, 0), (0, 1), (0, -1))


def oval(x: float, y: float, cx: float, cy: float, rx: float, ry: float) -> float:
    return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2


def indoor_tile(rid: int, x: int, y: int, r: float) -> tuple[str, bool]:
    cavern = rid == 3
    for _, (left, top, right, bottom), _, _ in INDOOR_PASSAGES[rid]:
        if left <= x <= right and top <= y <= bottom:
            return ("CAVE_RUNE_PATH" if cavern else "STAR_RUNE_0"), False

    for left, top, right, bottom in INDOOR_ROOMS[rid]:
        edge_x, edge_y = min(x - left, right - x), min(y - top, bottom - y)
        if min(edge_x, edge_y) < 0 or edge_x + edge_y < (2 if cavern else 1):
            continue
        if cavern:
            # Crystal clusters hug the rock instead of filling the chamber floors.
            crystal = min(oval(x, y, -21, 8, 3, 2), oval(x, y, 21, -8, 3, 2), oval(x, y, 4, -14, 2, 2))
            if crystal < 1:
                return "MANA_CRYSTAL_0", True
            return f"CAVE_FLOOR_{int(min(edge_x, edge_y) == 0 or r < 0.20)}", False
        # Floor borders and an eastern dais read as masonry, not an exposed platform.
        if left == -3 and x in (18, 22) and abs(y) <= 6:
            return "STAR_RUNE_0", False
        return f"CITADEL_FLOOR_{int(min(edge_x, edge_y) <= 1 or (x >= 19 and abs(y) <= 6))}", False

    return ("CAVE_WALL" if cavern else "CITADEL_WALL"), True


def biome_tile(rid: int, x: int, y: int, r: float) -> tuple[str, bool]:
    if rid in INDOOR_ROOMS:
        return indoor_tile(rid, x, y, r)
    # Low-frequency offsets make the silhouettes irregular without random holes.
    u = x + 1.7 * math.sin(y * 0.27 + rid)
    v = y + 1.4 * math.sin(x * 0.24 - rid)
    if rid == 0:  # Woodland basin, with two tree-covered headlands.
        rim = oval(u, v, 0, 0, 28, 21)
        grove = min(oval(u, v, -17, -12, 8, 4), oval(u, v, 13, 14, 8, 4))
        if rim > 1 or grove < 1:
            return "PINE_TRUNK", True
        if abs(x) <= 7 and abs(y) <= 6:
            return "YARD_DIRT", False
        if grove < 1.7 and r < 0.28:
            return "FLOWERS_GOLD", False
        return ("GRASS_3" if rim > 0.72 else "GRASS_2" if r < 0.18 else f"GRASS_{int(r > 0.55)}"), False
    if rid == 1:  # Arctic pass: ice ridges, sheltered village and wind-swept drifts.
        rim = oval(u, v, 1, 0, 30, 20)
        glacier = min(oval(u, v, 4, -13, 15, 5), oval(u, v, -11, 15, 12, 4))
        if rim > 1 or glacier < 1:
            return ("SNOW_PINE_TRUNK" if x < -12 and y > 2 else "ICE_ROCK"), True
        village = min(oval(x, y, -10, 0, 7, 5), oval(x, y, 0, 0, 6, 5))
        if village < 1:
            return "FROST_COBBLE", False
        drift = math.sin(y * 0.77 + x * 0.34 + math.sin(x * 0.2))
        return ("SNOW_2" if glacier < 1.45 or drift > 0.65 else f"SNOW_{int(r > 0.65)}"), False
    if rid == 2:  # Overlapping cliff shelves, with narrow red-mist gullies.
        shelf = min(oval(u, v, -14, 1, 17, 13), oval(u, v, 10, 5, 18, 15), oval(u, v, 4, -11, 15, 9))
        if shelf > 1.12:
            return ("RED_MIST_0" if shelf < 1.42 else "CLIFF_WALL"), True
        return f"CLIFF_GROUND_{int(shelf > 0.78 or r < 0.22)}", False
    if rid == 4:  # Wind Isle: a hooked sand spit, a reed inlet and open lake beyond two piers.
        island = min(oval(u, v, -4, 1, 20, 15), oval(u, v, 13, -6, 12, 8), oval(u, v, 17, -11, 8, 5))
        inlet = oval(u, v, 16, 8, 9, 6)
        if island > 1.22 or inlet < 0.69:
            return ("REED_WATER" if inlet < 1.1 or island < 1.42 else "LAKE_WATER_0"), True
        if island > 0.85 or inlet < 1.25:
            return "SAND_SHORE", False
        return f"LAKE_GRASS_{int(r < 0.26)}", False
    if rid == 5:  # A sea stack with an angled bastion and a low south beach.
        coast = min(oval(u, v, 0, -2, 26, 19), oval(u, v, 12, 9, 15, 12))
        bastion = max(abs(x + 0.36 * y) / 17, abs(y - 0.17 * x + 1) / 12)
        if coast > 1.12:
            return "SEA_WAVE_0", True
        if 0.92 < bastion < 1.08:
            return "FORT_WALL", True
        return ("SAND_SHORE" if coast > 0.84 else f"FORT_STONE_{int(r < 0.27)}"), False
    if rid == 6:  # Raised Red Glass Court with an octagonal plaza and staggered terraces.
        plaza = max(abs(x + 2) / 23, abs(y + 1) / 17, (abs(x + 2) + abs(y + 1)) / 32)
        terrace = min(oval(x, y, 0, 14, 12, 8), oval(x, y, 19, -3, 13, 8))
        if plaza > 1 and terrace > 1:
            return ("GLASS_GLOW_0" if min(plaza, terrace) < 1.24 else "COURT_WALL"), True
        if (x, y) in {(-10, 9), (-2, 12), (4, 16), (4, -7), (10, -3), (16, -11), (22, -1)}:
            return "RUBY_PILLAR_BASE", True
        if 0.49 < plaza < 0.58 or 0.76 < terrace < 0.9:
            return "GLASS_GLOW_0", False
        return f"COURT_MARBLE_{int((x // 3 + y // 3) % 2)}", False
    if rid == 7:  # Peat hummocks divided by north and south oxbows.
        rim = oval(u, v, 0, 0, 29, 21)
        bog = min(oval(u, v, 12, -14, 13, 6), oval(u, v, -11, 11, 13, 7), oval(u, v, 23, 11, 7, 9))
        if rim > 1:
            return "DEAD_TREE_TRUNK", True
        if bog < 1:
            return "BOG_WATER_0", True
        return f"MARSH_MUD_{int(bog < 1.32 or r < 0.2)}", False
    raise ValueError(f"Unknown region: {rid}")


def main() -> None:
    manifest = json.loads(TILESET_MANIFEST.read_text("utf-8"))
    bmeta = json.loads(BUILDINGS_META.read_text("utf-8"))
    T = manifest["tiles"]

    data: list[int | list[int]] = [T["VOID_ROCK"]] * (W * H)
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

    def add_high_overlay(x: int, y: int, high_tid: int) -> None:
        if x < 0 or y < 0 or x >= W or y >= H:
            return
        cur = data[idx(x, y)]
        if isinstance(cur, list):
            if high_tid not in cur:
                cur.append(high_tid)
        else:
            data[idx(x, y)] = [cur, high_tid]

    trails = ("DIRT_PATH", "FROST_COBBLE", "CLIFF_TRAIL", None, "SAND_SHORE",
              "FORT_ROAD", "RUBY_CARPET", "MARSH_PLANK", None)
    floors = ("YARD_DIRT", "SNOW_0", "CLIFF_GROUND_0", "CAVE_FLOOR_0", "LAKE_GRASS_0",
              "FORT_STONE_0", "COURT_MARBLE_0", "MARSH_MUD_0", "CITADEL_FLOOR_0")
    walls = ("PINE_TRUNK", "ICE_ROCK", "CLIFF_WALL", "CAVE_WALL", "LAKE_WATER_0",
             "SEA_WAVE_0", "COURT_WALL", "BOG_WATER_0", "CITADEL_WALL")

    # Solid water joins the shorelines across the gaps without opening new crossings.
    for y in range(46, 98):
        for x in range(2, 130):
            set_tile(x, y, T["SEA_WAVE_0" if x < 63 else "LAKE_WATER_0"], solid=True)

    protected: set[tuple[int, int]] = set()
    indoor_passage_tiles: set[tuple[int, int]] = set()
    centers = [(r["x"] + r["w"] // 2, r["y"] + r["h"] // 2) for r in REGIONS]
    for reg in REGIONS:
        rid = reg["id"]
        rx, ry, rw, rh = reg["x"], reg["y"], reg["w"], reg["h"]
        rcx, rcy = centers[rid]
        for y in range(ry, ry + rh):
            for x in range(rx, rx + rw):
                name, solid = biome_tile(rid, x - rcx, y - rcy, rng.random())
                set_tile(x, y, T[name], solid)

        if rid in INDOOR_PASSAGES:
            for _, (left, top, right, bottom), _, _ in INDOOR_PASSAGES[rid]:
                passage = {(rcx + x, rcy + y) for x in range(left, right + 1) for y in range(top, bottom + 1)}
                indoor_passage_tiles.update(passage)
                protected.update(passage)

        def mouth(gate: dict) -> tuple[int, int]:
            xs, ys = zip(*gate["tiles"])
            x, y = (min(xs) + max(xs)) // 2, (min(ys) + max(ys)) // 2
            return max(rx, min(rx + rw - 1, x)), max(ry, min(ry + rh - 1, y))

        route = []
        if rid not in INDOOR_ROOMS:
            route = [mouth(g) for g in GATES if g["toRegion"] == rid]
            route += [(rcx + dx, rcy + dy) for dx, dy in ROUTE_BENDS[rid]]
            route += [mouth(g) for g in GATES if g["fromRegion"] == rid]
        route_tiles: set[tuple[int, int]] = set()
        for (x0, y0), (x1, y1) in zip(route, route[1:]):
            steps = 2 * max(abs(x1 - x0), abs(y1 - y0), 1)
            for step in range(steps + 1):
                cx = round(x0 + (x1 - x0) * step / steps)
                cy = round(y0 + (y1 - y0) * step / steps)
                for y in range(max(ry, cy - 1), min(ry + rh, cy + 2)):
                    for x in range(max(rx, cx - 1), min(rx + rw, cx + 2)):
                        route_tiles.add((x, y))
        for x, y in route_tiles:
            trail = trails[rid]
            if rid == 4 and data[idx(x, y)] in (T["LAKE_WATER_0"], T["REED_WATER"]):
                trail = "WOOD_DOCK"
            set_tile(x, y, T[trail])
        protected.update(route_tiles)

        for sx, sy in STAGE_WORLD_SPOTS:
            if rx <= sx < rx + rw and ry <= sy < ry + rh:
                # Preserve existing walkable terrain instead of drawing approach spokes.
                for y in range(sy - 2, sy + 4):
                    for x in range(sx - 2, sx + 3):
                        if idx(x, y) in collisions_set:
                            assert rid not in INDOOR_ROOMS, f"Stage clearing {(sx, sy)} overlaps indoor wall at {(x, y)}"
                            set_tile(x, y, T[floors[rid]])
                        protected.add((x, y))

    # Training fence around Kadan's Yard with clear cardinal openings
    for fx in range(24, 41):
        for fy in (113, 127):
            if abs(fx - 32) > 2:
                set_tile(fx, fy, T["WOOD_FENCE"], solid=True)
    for fy in range(114, 127):
        for fx in (24, 40):
            if abs(fy - 120) > 2:
                set_tile(fx, fy, T["WOOD_FENCE"], solid=True)

    # Only these tiles may open in the four-tile seams between regions.
    for g in GATES:
        for gx, gy in g["tiles"]:
            set_tile(gx, gy, T["GATE_STONE"])

    def flood(start: tuple[int, int], bounds=(0, 0, W, H), locked=frozenset()) -> set[tuple[int, int]]:
        rx, ry, rw, rh = bounds
        assert idx(*start) not in collisions_set
        seen = {start}
        queue = deque([start])
        while queue:
            x, y = queue.popleft()
            for dx, dy in DIRS:
                nx, ny = pt = (x + dx, y + dy)
                if rx <= nx < rx + rw and ry <= ny < ry + rh and pt not in seen and pt not in locked:
                    if idx(nx, ny) not in collisions_set:
                        seen.add(pt)
                        queue.append(pt)
        return seen

    def region_component(reg: dict) -> list[tuple[int, int]]:
        bounds = tuple(reg[key] for key in ("x", "y", "w", "h"))
        return sorted(flood(centers[reg["id"]], bounds), key=lambda p: (p[1], p[0]))

    region_main_comps: dict[int, list[tuple[int, int]]] = {}
    for reg in REGIONS:
        rid = reg["id"]
        region_main_comps[rid] = region_component(reg)
        reachable = set(region_main_comps[rid])
        for y in range(reg["y"], reg["y"] + reg["h"]):
            for x in range(reg["x"], reg["x"] + reg["w"]):
                if idx(x, y) not in collisions_set and (x, y) not in reachable and (x, y) not in protected:
                    set_tile(x, y, T[walls[rid]], solid=True)

    # The interior of a glacier is a continuous shelf, not a grid of individual boulders.
    arctic = REGIONS[1]
    ice = {
        (x, y) for y in range(arctic["y"], arctic["y"] + arctic["h"])
        for x in range(arctic["x"], arctic["x"] + arctic["w"]) if data[idx(x, y)] == T["ICE_ROCK"]
    }
    for x, y in ice:
        if all((x + dx, y + dy) in ice for dx, dy in DIRS):
            set_tile(x, y, T["ICE_SHELF"], solid=True)

    # Add high layers after carving, so removed obstacles cannot leave floating canopies.
    high_by_base = {T[base]: T[top] for base, top in (
        ("PINE_TRUNK", "PINE_CANOPY"), ("SNOW_PINE_TRUNK", "SNOW_PINE_CANOPY"),
        ("RUBY_PILLAR_BASE", "RUBY_PILLAR_TOP"), ("DEAD_TREE_TRUNK", "DEAD_TREE_TOP"),
    )}
    for y in range(2, H - 2):
        for x in range(2, W - 2):
            base = data[idx(x, y)]  # North-to-south scan has not yet layered this tile.
            if base in high_by_base and (base == T["RUBY_PILLAR_BASE"] or data[idx(x, y - 1)] != base):
                if (x, y - 1) not in protected:
                    add_high_overlay(x, y - 1, high_by_base[base])

    def nearest_in_region(rid: int, tx: int, ty: int, avoid: set[tuple[int, int]] | None = None, min_sep: int = 0) -> tuple[int, int]:
        pts = (p for p in region_main_comps[rid] if p not in indoor_passage_tiles)
        ordered = sorted(pts, key=lambda p: (p[0] - tx) ** 2 + (p[1] - ty) ** 2)
        if not avoid:
            return ordered[0]
        for px, py in ordered:
            if all(abs(px - ax) + abs(py - ay) >= min_sep for ax, ay in avoid):
                return (px, py)
        return ordered[0]

    # 4. Waypoints
    waypoints = []
    waypoint_coords: dict[int, tuple[int, int]] = {}
    for rid, (wx, wy) in enumerate(centers):
        waypoint_coords[rid] = (wx, wy)
        waypoints.append({"id": f"wp-reg-{rid}", "regionId": rid, "x": wx, "y": wy})

    # 5. Landmark Buildings (all 21 SNSHero buildings + windmill + petals)
    building_candidates = {
        0: [("ch0_cabin", 0.92), ("ch0_cottage", 0.90), ("ch0_barn", 0.92), ("windmill_marker", 0.0)],
        1: [("ch1_shrine", 0.92), ("ch1_inn", 0.90), ("ch1_smithy", 0.90)],
        2: [("ch2_keep", 0.92), ("ch2_tower", 0.90)],
        3: [("ch3_grotto", 0.92), ("ch3_hall", 0.90)],
        4: [("ch4_lakehut", 0.92), ("ch4_isle", 0.92), ("ch4_ferry", 0.90)],
        5: [("ch5_fort", 0.92), ("ch5_castellum", 0.90)],
        6: [("ch6_court", 0.95), ("ch6_palace", 0.92)],
        7: [("ch7_marshhut", 0.90), ("ch7_temple", 0.92)],
        8: [("ch8_citadel", 0.95), ("ch8_portal", 0.92)],
    }

    landmarks: list[dict] = []
    props: list[dict] = []
    occupied_features: set[tuple[int, int]] = set(waypoint_coords.values()) | set(STAGE_WORLD_SPOTS)

    for reg in REGIONS:
        rid = reg["id"]
        rx, ry, rw, rh = reg["x"], reg["y"], reg["w"], reg["h"]
        main_set = set(region_main_comps[rid])
        wx, wy = waypoint_coords[rid]

        for bkey, scale in building_candidates.get(rid, []):
            if bkey == "windmill_marker":
                candidates = [
                    p for p in region_main_comps[rid]
                    if p not in protected and 7 <= abs(p[0] - wx) + abs(p[1] - wy) <= 18
                    and all((p[0] + dx, p[1] + dy) in main_set for dx in range(-2, 3) for dy in range(-2, 3))
                    and all(abs(p[0] - sx) > 5 or abs(p[1] - sy) > 5 for sx, sy in STAGE_WORLD_SPOTS)
                ]
                if candidates:
                    px, py = candidates[len(candidates) // 3]
                    props.append({"key": "windmill", "regionId": rid, "x": px, "y": py, "scaleTiles": 3.5})
                    collisions_set.add(idx(px, py))
                    occupied_features.add((px, py))
                continue

            bm = bmeta[bkey]
            wt = max(3.6, (bm["w"] * scale) / 16.0)
            ht = max(3.6, (bm["h"] * scale) / 16.0)
            fw, fh = int(round(wt)), int(round(ht))

            placed = False
            for py in range(ry + 4, ry + rh - fh - 4, 2):
                if placed:
                    break
                for px in range(rx + 4, rx + rw - fw - 4, 2):
                    if abs(px + fw / 2 - wx) < 8 and abs(py + fh / 2 - wy) < 8:
                        continue
                    if any(px - 2 <= sx <= px + fw + 2 and py - 2 <= sy <= py + fh + 2 for sx, sy in STAGE_WORLD_SPOTS):
                        continue
                    if any(abs(px - lm["x"]) < 9 and abs(py - lm["y"]) < 8 for lm in landmarks if lm["regionId"] == rid):
                        continue
                    if all((px + cx, py + cy) in main_set for cx in range(-1, fw + 2) for cy in range(-1, fh + 2)):
                        if any((fx, fy) in protected for fx in range(px, px + fw) for fy in range(py, py + fh)):
                            continue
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

        # Scatter decorative blossom petals on open grass in Region 0 & 4
        if rid in (0, 4):
            for _ in range(6):
                pt = rng.choice(region_main_comps[rid])
                props.append({"key": "petals", "regionId": rid, "x": pt[0], "y": pt[1], "scaleTiles": 1.6})

    for reg in REGIONS:
        region_main_comps[reg["id"]] = region_component(reg)

    # 6. World Chests (27), Field Elites (18), Roaming Mobs (108)
    world_chests = []
    for reg in REGIONS:
        rid = reg["id"]
        rcx, rcy = reg["x"] + reg["w"] // 2, reg["y"] + reg["h"] // 2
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
            if (px, py) in indoor_passage_tiles:
                continue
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

    # 7. Biome Props (trees & street lamps)
    tree_palette_by_region = {
        0: ["birch", "willow", "pine", "street_lamp"],
        1: ["snowy_pine1", "snowy_pine2", "birch", "street_lamp"],
        2: ["pine", "street_lamp"],
        3: [],
        4: ["palm_tree", "willow", "street_lamp"],
        5: ["palm_tree", "pine", "street_lamp"],
        6: [],
        7: ["willow", "pine"],
        8: [],
    }
    for reg in REGIONS:
        rid = reg["id"]
        palette = tree_palette_by_region[rid]
        if not palette:
            continue
        pts = list(region_main_comps[rid])
        rng.shuffle(pts)
        main_set = set(pts)
        target_cnt = 16 if rid in (0, 1, 4, 7) else 8
        placed = 0
        for px, py in pts:
            if placed >= target_cnt:
                break
            if (px, py) in protected:
                continue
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

    # Match the engine: a locked gate blocks every tile in its footprint.
    start_pt = waypoint_coords[0]
    visited = flood(start_pt)
    for gate in GATES:
        threshold = gate["unlockAtEpisode"]
        locked = {tuple(tile) for g in GATES if g["unlockAtEpisode"] >= threshold for tile in g["tiles"]}
        before_unlock = flood(start_pt, locked=locked)
        after_unlock = flood(start_pt, locked=locked - {tuple(tile) for tile in gate["tiles"]})
        assert waypoint_coords[gate["fromRegion"]] in before_unlock, f"Cannot approach {gate['id']}"
        assert waypoint_coords[gate["toRegion"]] in after_unlock, f"Cannot cross unlocked {gate['id']}"
        for reg in REGIONS[gate["toRegion"]:]:
            assert not any(
                (x, y) in before_unlock
                for y in range(reg["y"], reg["y"] + reg["h"])
                for x in range(reg["x"], reg["x"] + reg["w"])
            ), f"Bypass around {gate['id']} into region {reg['id']}"

    for wp in waypoints:
        assert (wp["x"], wp["y"]) in visited, f"Waypoint {wp['id']} unreachable!"
    for sx, sy in STAGE_WORLD_SPOTS:
        assert (sx, sy) in visited, f"Stage worldPos {(sx, sy)} unreachable!"
        assert (sx, sy + 3) in visited, f"Stage spawn near {(sx, sy)} unreachable!"
    for fe in field_elites:
        assert (fe["x"], fe["y"]) in visited, f"Elite {fe['id']} unreachable!"
    for ch in world_chests:
        assert (ch["x"], ch["y"]) in visited, f"Chest {ch['id']} unreachable!"
    for rm in roaming_mobs:
        assert (rm["x"], rm["y"]) in visited, f"Roaming mob {rm['id']} unreachable!"
    assert len(visited) + len(collisions_set) == W * H, "Disconnected walkable terrain"

    # Closing only the three-tile cross-section must disconnect the rooms even
    # in a world with all progression gates open.
    for rid, passages in INDOOR_PASSAGES.items():
        cx, cy = centers[rid]
        for name, (left, top, right, bottom), (ax, ay), (bx, by) in passages:
            if right - left > bottom - top:
                cut = {(cx + (left + right) // 2, cy + y) for y in range(top, bottom + 1)}
            else:
                cut = {(cx + x, cy + (top + bottom) // 2) for x in range(left, right + 1)}
            start, end = (cx + ax, cy + ay), (cx + bx, cy + by)
            assert len(cut) == 3 and cut <= visited, f"Blocked or widened {name}"
            assert start in visited and end in visited and start not in cut and end not in cut
            assert end not in flood(start, locked=cut), f"Bypass around {name}"

    world_json = {
        "width": W,
        "height": H,
        "tilesize": 16,
        "collisions": sorted(collisions_set),
        "high": manifest["high"],
        "animated": manifest["animated"],
        "sceneryTiles": {
            **{T[name]: "water" for name in ("LAKE_WATER_0", "REED_WATER", "SEA_WAVE_0")},
            **{T[name]: "glass" for name in ("COURT_MARBLE_0", "COURT_MARBLE_1", "GLASS_GLOW_0")},
            T["CAVE_WALL"]: "caveWall",
            T["CITADEL_WALL"]: "citadelWall",
        },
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
        f"Generated {MAP_OUT}: {W}x{H}, {len(landmarks)} landmarks, {len(props)} props, "
        f"{len(roaming_mobs)} roaming mobs, {len(field_elites)} elites, {len(world_chests)} chests. "
        f"Reachable continent tiles: {len(visited)}; progression verified across all {len(GATES)} gates; "
        f"verified {sum(map(len, INDOOR_PASSAGES.values()))} indoor chokepoints"
    )


if __name__ == "__main__":
    main()
