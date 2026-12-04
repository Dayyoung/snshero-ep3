#!/usr/bin/env python3
"""
Build SNSHero's 192x144 Seamless Open-World Continent Map 100% from
SNSHero's original tileset_manifest.json & buildings_meta.json (ZERO BrowserQuest world_client.json).
  - 9 connected SNSHero biome regions in an S-curve continent layout
  - 8 progression gates/bridges, 9 waypoints, 18 novel-quote field elites, 27 world chests, 108 roaming mobs
  - Biome-matched landmarks (21 buildings) & props (trees, lamps, windmill, petals)
  - Full BFS reachability verification across all regions, gates, stage worldPos, chests, elites, and mobs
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

# Exact stage worldPos points from src/quest/storyCampaign.ts so every episode is guaranteed clear & walkable
STAGE_WORLD_SPOTS: list[tuple[int, int]] = [
    (32, 122),  # EP 0
    (86, 120), (106, 120),  # Ch 1
]
for _ch_center in ((160, 120), (160, 72), (96, 72), (32, 72), (32, 24), (96, 24), (160, 24)):
    _cx, _cy = _ch_center
    for _ox, _oy in ((-12, 0), (0, -10), (12, 0), (0, 10), (0, 0)):
        STAGE_WORLD_SPOTS.append((_cx + _ox, _cy + _oy))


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

    def carve_winding_path(
        p0: tuple[int, int],
        p1: tuple[int, int],
        trail_tile: int,
        width_rad: int = 1,
        amp: float = 2.0,
        phase: float = 0.0,
    ) -> None:
        x0, y0 = p0
        x1, y1 = p1
        dist = max(1, int(math.hypot(x1 - x0, y1 - y0)))
        steps = dist * 2 + 4
        dx_tot, dy_tot = x1 - x0, y1 - y0
        norm = max(1e-5, math.hypot(dx_tot, dy_tot))
        px, py = -dy_tot / norm, dx_tot / norm
        for s in range(steps + 1):
            t = s / steps
            wobble = math.sin(t * math.pi * 2.0 + phase) * amp * math.sin(t * math.pi)
            cx = int(round(x0 + dx_tot * t + px * wobble))
            cy = int(round(y0 + dy_tot * t + py * wobble))
            for oy in range(-width_rad, width_rad + 1):
                for ox in range(-width_rad, width_rad + 1):
                    tx, ty = cx + ox, cy + oy
                    if 2 <= tx < W - 2 and 2 <= ty < H - 2:
                        set_tile(tx, ty, trail_tile, solid=False)

    # 1. Paint each of the 9 SNSHero regions with biome-specific terrain, trails & landmarks
    TRAIL_BY_REGION = {
        0: T["DIRT_PATH"],
        1: T["FROST_COBBLE"],
        2: T["CLIFF_TRAIL"],
        3: T["CAVE_RUNE_PATH"],
        4: T["WOOD_DOCK"],
        5: T["FORT_ROAD"],
        6: T["RUBY_CARPET"],
        7: T["MARSH_PLANK"],
        8: T["STAR_RUNE_0"],
    }

    for reg in REGIONS:
        rid = reg["id"]
        rx, ry, rw, rh = reg["x"], reg["y"], reg["w"], reg["h"]
        rcx, rcy = rx + rw // 2, ry + rh // 2

        for ly in range(rh):
            for lx in range(rw):
                gx, gy = rx + lx, ry + ly
                r = rng.random()
                is_edge = lx == 0 or ly == 0 or lx == rw - 1 or ly == rh - 1
                dx_c = abs(gx - rcx)
                dy_c = abs(gy - rcy)

                if rid == 0:  # Kadan's Home & Training Yard
                    if is_edge:
                        set_tile(gx, gy, T["PINE_TRUNK"], solid=True)
                        add_high_overlay(gx, gy - 1, T["PINE_CANOPY"])
                    elif dx_c <= 6 and dy_c <= 5:
                        set_tile(gx, gy, T["YARD_DIRT"], solid=False)
                    elif r < 0.04:
                        set_tile(gx, gy, T["FLOWERS_GOLD"], solid=False)
                    elif r < 0.14:
                        set_tile(gx, gy, T["GRASS_2"], solid=False)
                    elif r < 0.30:
                        set_tile(gx, gy, T["GRASS_3"], solid=False)
                    else:
                        set_tile(gx, gy, T["GRASS_0"] if (gx + gy) % 2 == 0 else T["GRASS_1"], solid=False)
                elif rid == 1:  # Elwin Village & Snowfield
                    if is_edge:
                        set_tile(gx, gy, T["SNOW_PINE_TRUNK"], solid=True)
                        add_high_overlay(gx, gy - 1, T["SNOW_PINE_CANOPY"])
                    elif dx_c <= 4 and dy_c <= 4:
                        set_tile(gx, gy, T["FROST_COBBLE"], solid=False)
                    elif r < 0.03 and dx_c > 12 and dy_c > 10:
                        set_tile(gx, gy, T["ICE_ROCK"], solid=True)
                    elif r < 0.18:
                        set_tile(gx, gy, T["SNOW_2"], solid=False)
                    else:
                        set_tile(gx, gy, T["SNOW_0"] if r < 0.6 else T["SNOW_1"], solid=False)
                elif rid == 2:  # Crimson Mist Cliff
                    if is_edge or (dy_c > 15 and dx_c > 18 and r < 0.35):
                        set_tile(gx, gy, T["CLIFF_WALL"], solid=True)
                    elif r < 0.07 and dx_c > 13:
                        set_tile(gx, gy, T["RED_MIST_0"], solid=False)
                    else:
                        set_tile(gx, gy, T["CLIFF_GROUND_0"] if r < 0.65 else T["CLIFF_GROUND_1"], solid=False)
                elif rid == 3:  # Arcane Cavern
                    if is_edge or lx < 3 or lx > rw - 4 or ly < 3 or ly > rh - 4:
                        set_tile(gx, gy, T["CAVE_WALL"], solid=True)
                    elif (dx_c in (7, 8) and dy_c in (6, 7)) or (r < 0.04 and dx_c > 14 and dy_c > 11):
                        set_tile(gx, gy, T["MANA_CRYSTAL_0"], solid=True)
                    else:
                        set_tile(gx, gy, T["CAVE_FLOOR_0"] if (gx + gy) % 3 else T["CAVE_FLOOR_1"], solid=False)
                elif rid == 4:  # Mist Lake & Wind Isle
                    dist_el = ((dx_c / 19.0) ** 2 + (dy_c / 14.0) ** 2)
                    if dist_el > 1.35:
                        set_tile(gx, gy, T["LAKE_WATER_0"] if r > 0.08 else T["REED_WATER"], solid=True)
                    elif dist_el > 1.05:
                        set_tile(gx, gy, T["SAND_SHORE"], solid=False)
                    else:
                        set_tile(gx, gy, T["LAKE_GRASS_0"] if r < 0.7 else T["LAKE_GRASS_1"], solid=False)
                elif rid == 5:  # Deserted Isle Fort
                    if lx < 3 or ly < 3 or lx > rw - 4 or ly > rh - 4:
                        set_tile(gx, gy, T["SEA_WAVE_0"], solid=True)
                    elif lx == 4 or ly == 4 or lx == rw - 5 or ly == rh - 5:
                        set_tile(gx, gy, T["FORT_WALL"], solid=True)
                    else:
                        set_tile(gx, gy, T["FORT_STONE_0"] if (gx + gy) % 2 == 0 else T["FORT_STONE_1"], solid=False)
                elif rid == 6:  # Lucian's Red Glass Court
                    if is_edge:
                        set_tile(gx, gy, T["COURT_WALL"], solid=True)
                    elif dx_c <= 2 or dy_c <= 2:
                        set_tile(gx, gy, T["RUBY_CARPET"], solid=False)
                    elif dx_c in (8, 16) and dy_c in (6, 13):
                        set_tile(gx, gy, T["RUBY_PILLAR_BASE"], solid=True)
                        add_high_overlay(gx, gy - 1, T["RUBY_PILLAR_TOP"])
                    elif (dx_c + dy_c) % 11 == 0:
                        set_tile(gx, gy, T["GLASS_GLOW_0"], solid=False)
                    else:
                        set_tile(gx, gy, T["COURT_MARBLE_0"] if (gx + gy) % 2 == 0 else T["COURT_MARBLE_1"], solid=False)
                elif rid == 7:  # Black Marsh
                    if is_edge:
                        set_tile(gx, gy, T["DEAD_TREE_TRUNK"], solid=True)
                        add_high_overlay(gx, gy - 1, T["DEAD_TREE_TOP"])
                    elif (math.sin(gx * 0.25) + math.cos(gy * 0.3)) > 0.85 and dx_c > 12 and dy_c > 10:
                        set_tile(gx, gy, T["BOG_WATER_0"], solid=True)
                    else:
                        set_tile(gx, gy, T["MARSH_MUD_0"] if r < 0.6 else T["MARSH_MUD_1"], solid=False)
                elif rid == 8:  # Final Citadel
                    if is_edge:
                        set_tile(gx, gy, T["CITADEL_WALL"], solid=True)
                    elif (dx_c > 17 and dy_c > 12):
                        set_tile(gx, gy, T["ABYSS_RIFT_0"], solid=True)
                    elif dx_c <= 1 or dy_c <= 1:
                        set_tile(gx, gy, T["STAR_RUNE_0"], solid=False)
                    else:
                        set_tile(gx, gy, T["CITADEL_FLOOR_0"] if (gx + gy) % 2 == 0 else T["CITADEL_FLOOR_1"], solid=False)

        # Carve organic main trails across the region connecting cardinal gate entries & center
        trail = TRAIL_BY_REGION[rid]
        carve_winding_path((rx + 2, rcy), (rx + rw - 3, rcy), trail, width_rad=1, amp=1.8, phase=rid * 0.5)
        carve_winding_path((rcx, ry + 2), (rcx, ry + rh - 3), trail, width_rad=1, amp=1.6, phase=rid * 0.9)

    # Training fence around Kadan's Yard with clear cardinal openings
    for fx in range(24, 41):
        for fy in (113, 127):
            if abs(fx - 32) > 2:
                set_tile(fx, fy, T["WOOD_FENCE"], solid=True)
    for fy in range(114, 127):
        for fx in (24, 40):
            if abs(fy - 120) > 2:
                set_tile(fx, fy, T["WOOD_FENCE"], solid=True)

    # Outer 2-tile continent rock border
    for x in range(W):
        for y in (0, 1, H - 2, H - 1):
            set_tile(x, y, T["VOID_ROCK"], solid=True)
    for y in range(H):
        for x in (0, 1, W - 2, W - 1):
            set_tile(x, y, T["VOID_ROCK"], solid=True)

    # 2. Carve Gates & ensure paths into both neighbor regions
    for gi, g in enumerate(GATES):
        for gx, gy in g["tiles"]:
            set_tile(gx, gy, T["GATE_STONE"], solid=False)
        xs = [t[0] for t in g["tiles"]]
        ys = [t[1] for t in g["tiles"]]
        g_center = ((min(xs) + max(xs)) // 2, (min(ys) + max(ys)) // 2)
        for rid in (g["fromRegion"], g["toRegion"]):
            reg = REGIONS[rid]
            rcx, rcy = reg["x"] + reg["w"] // 2, reg["y"] + reg["h"] // 2
            carve_winding_path(g_center, (rcx, rcy), TRAIL_BY_REGION[rid], width_rad=1, amp=1.4, phase=gi * 0.8)

    # 3. Guarantee every stage worldPos (+ 5x5 clearing) is walkable and connected to its region center
    for sx, sy in STAGE_WORLD_SPOTS:
        reg = next(r for r in REGIONS if r["x"] <= sx < r["x"] + r["w"] and r["y"] <= sy < r["y"] + r["h"])
        rid = reg["id"]
        rcx, rcy = reg["x"] + reg["w"] // 2, reg["y"] + reg["h"] // 2
        trail = TRAIL_BY_REGION[rid]
        carve_winding_path((rcx, rcy), (sx, sy), trail, width_rad=1, amp=1.0, phase=0.3)
        for oy in range(-2, 3):
            for ox in range(-2, 3):
                tx, ty = sx + ox, sy + oy
                if reg["x"] < tx < reg["x"] + reg["w"] - 1 and reg["y"] < ty < reg["y"] + reg["h"] - 1:
                    if idx(tx, ty) in collisions_set:
                        set_tile(tx, ty, trail, solid=False)

    # Helper to compute walkable connected components inside a region
    def region_walkable_components(reg: dict) -> list[list[tuple[int, int]]]:
        rx, ry, rw, rh = reg["x"], reg["y"], reg["w"], reg["h"]
        seen: set[tuple[int, int]] = set()
        comps: list[list[tuple[int, int]]] = []
        for y in range(ry + 1, ry + rh - 1):
            for x in range(rx + 1, rx + rw - 1):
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
                        if rx < nx < rx + rw - 1 and ry < ny < ry + rh - 1:
                            if (nx, ny) not in seen and idx(nx, ny) not in collisions_set:
                                seen.add((nx, ny))
                                q.append((nx, ny))
                comps.append(comp)
        comps.sort(key=len, reverse=True)
        return comps

    region_main_comps: dict[int, list[tuple[int, int]]] = {}
    for reg in REGIONS:
        region_main_comps[reg["id"]] = region_walkable_components(reg)[0]

    def nearest_in_region(rid: int, tx: int, ty: int, avoid: set[tuple[int, int]] | None = None, min_sep: int = 0) -> tuple[int, int]:
        pts = region_main_comps[rid]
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
    for reg in REGIONS:
        rid = reg["id"]
        rcx, rcy = reg["x"] + reg["w"] // 2, reg["y"] + reg["h"] // 2
        wx, wy = nearest_in_region(rid, rcx, rcy)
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
                    if 7 <= abs(p[0] - wx) + abs(p[1] - wy) <= 18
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
        region_main_comps[reg["id"]] = region_walkable_components(reg)[0]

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

    # 8. Continent-wide BFS reachability verification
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
        assert (wp["x"], wp["y"]) in visited, f"Waypoint {wp['id']} unreachable!"
    for sx, sy in STAGE_WORLD_SPOTS:
        assert (sx, sy) in visited, f"Stage worldPos {(sx, sy)} unreachable!"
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
        "high": manifest["high"],
        "animated": manifest["animated"],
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
        f"Reachable continent tiles: {len(visited)}"
    )


if __name__ == "__main__":
    main()
