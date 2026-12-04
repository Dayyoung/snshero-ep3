#!/usr/bin/env python3
"""
Generate BrowserQuest-style pixel-art assets for SNSHero /quest 40-Episode Story RPG:
  - 20 Story Relic Icons (24x24): public/quest-assets/img/story/relics/prop-001..020.png
  - 9 Chapter Emblems (24x24):    public/quest-assets/img/story/chapters/ch-0..8.png
  - 5 Stage Type Badges (16x16):  public/quest-assets/img/story/badges/type-*.png
  - Story NPC Markers:            public/quest-assets/img/story/ui/npc-quest-mark.png (32x16), npc-quest-done.png (16x16)
  - 9 Story Mob/Boss Sheets:      public/quest-assets/img/story/mobs/*.png
"""
from __future__ import annotations

import colorsys
import os
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
STORY_DIR = ROOT / "public" / "quest-assets" / "img" / "story"
BQ_IMG_DIR = ROOT / "public" / "quest-assets" / "img" / "1"

OUTLINE = (35, 30, 25, 255)  # #231e19 BrowserQuest dark outline


def ensure_dirs() -> None:
    for sub in ("relics", "chapters", "badges", "ui", "mobs"):
        (STORY_DIR / sub).mkdir(parents=True, exist_ok=True)


def new_grid(w: int, h: int) -> list[list[tuple[int, int, int, int] | None]]:
    return [[None for _ in range(w)] for _ in range(h)]


def draw_ascii_sprite(
    rows: list[str],
    palette: dict[str, tuple[int, int, int, int]],
    auto_outline: bool = True,
) -> Image.Image:
    h = len(rows)
    w = len(rows[0])
    grid = new_grid(w, h)
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch != "." and ch in palette:
                grid[y][x] = palette[ch]

    if auto_outline:
        outlined = new_grid(w, h)
        for y in range(h):
            for x in range(w):
                if grid[y][x] is not None:
                    outlined[y][x] = grid[y][x]
                else:
                    # 4-neighbor check for crisp pixel-art silhouette outline
                    has_neighbor = False
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < w and 0 <= ny < h and grid[ny][nx] is not None:
                            has_neighbor = True
                            break
                    if has_neighbor:
                        outlined[y][x] = OUTLINE
        grid = outlined

    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = img.load()
    for y in range(h):
        for x in range(w):
            c = grid[y][x]
            if c is not None:
                px[x, y] = c
    return img


def pad_to(img: Image.Image, target_w: int, target_h: int) -> Image.Image:
    out = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    ox = (target_w - img.width) // 2
    oy = (target_h - img.height) // 2
    out.paste(img, (ox, oy))
    return out


# ---------------------------------------------------------------------------
# 1. Story NPC Overhead Markers
# ---------------------------------------------------------------------------
def generate_ui_markers() -> None:
    pal_mark = {
        "Y": (245, 208, 66, 255),   # #f5d042 bright gold
        "H": (255, 245, 168, 255),  # highlight
        "D": (196, 134, 22, 255),   # deep gold shade
    }
    f0 = [
        "................",
        "......HHHH......",
        "......HYYH......",
        "......HYYD......",
        "......HYYD......",
        "......YYDD......",
        "......YYDD......",
        ".......YD.......",
        ".......YD.......",
        ".......DD.......",
        "................",
        ".......HH.......",
        "......HYYD......",
        ".......DD.......",
        "................",
        "................",
    ]
    f1 = [
        "................",
        "................",
        "......HHHH......",
        "......HYYH......",
        "......HYYD......",
        "......HYYD......",
        "......YYDD......",
        "......YYDD......",
        ".......YD.......",
        ".......YD.......",
        ".......DD.......",
        "................",
        ".......HH.......",
        "......HYYD......",
        ".......DD.......",
        "................",
    ]
    im0 = draw_ascii_sprite(f0, pal_mark)
    im1 = draw_ascii_sprite(f1, pal_mark)
    sheet = Image.new("RGBA", (32, 16), (0, 0, 0, 0))
    sheet.paste(im0, (0, 0))
    sheet.paste(im1, (16, 0))
    sheet.save(STORY_DIR / "ui" / "npc-quest-mark.png")

    pal_done = {
        "G": (74, 222, 128, 255),
        "H": (187, 247, 208, 255),
        "D": (22, 163, 74, 255),
    }
    done_rows = [
        "................",
        "................",
        "................",
        "............HH..",
        "...........HGG..",
        "..........HGGD..",
        ".........HGGD...",
        "..HH....HGGD....",
        "..HGG..HGGD.....",
        "...HGGHGGD......",
        "....HGGGD.......",
        ".....GGD........",
        "......D.........",
        "................",
        "................",
        "................",
    ]
    draw_ascii_sprite(done_rows, pal_done).save(STORY_DIR / "ui" / "npc-quest-done.png")


# ---------------------------------------------------------------------------
# 2. 5 Stage-Type Badges (16x16)
# ---------------------------------------------------------------------------
def generate_stage_badges() -> None:
    badges: dict[str, tuple[list[str], dict[str, tuple[int, int, int, int]]]] = {
        "type-intro": (
            [
                "................",
                ".......SS.......",
                "......SBBW......",
                ".....SBBBW......",
                ".....SBBBW......",
                "......SBBW......",
                ".......SS.......",
                ".....GGGGGG.....",
                "......GGGG......",
                ".......WW.......",
                ".......WW.......",
                ".......WW.......",
                "......DDDD......",
                "................",
                "................",
                "................",
            ],
            {
                "S": (147, 197, 253, 255),
                "B": (59, 130, 246, 255),
                "W": (224, 242, 254, 255),
                "G": (245, 208, 66, 255),
                "D": (133, 77, 14, 255),
            },
        ),
        "type-elite": (
            [
                "................",
                "...........HH...",
                "..........HSS...",
                ".........HSSD...",
                "........HSSD....",
                ".......HSSD.....",
                "......HSSD......",
                "...GG.SSD.......",
                "....GGGD........",
                "...WWGG.........",
                "..WW..GG........",
                "................",
                "................",
                "................",
                "................",
                "................",
            ],
            {
                "H": (248, 250, 252, 255),
                "S": (203, 213, 225, 255),
                "D": (100, 116, 139, 255),
                "G": (245, 158, 11, 255),
                "W": (146, 64, 14, 255),
            },
        ),
        "type-midboss": (
            [
                "................",
                ".....HHHHHH.....",
                "...HHWWWWWWDD...",
                "..HWWWWWWWWDDD..",
                "..WW..WWWW..DD..",
                "..WW..WWWW..DD..",
                "..WWWWWWWWWWDD..",
                "...WWWDWWWDWW...",
                "....WWWWWWWW....",
                "....W.W..W.W....",
                "....D.D..D.D....",
                "................",
                "................",
                "................",
                "................",
                "................",
            ],
            {
                "H": (254, 240, 138, 255),
                "W": (249, 115, 22, 255),
                "D": (154, 52, 18, 255),
            },
        ),
        "type-trial": (
            [
                "................",
                ".......HH.......",
                "......HAAH......",
                ".....HAAAAD.....",
                "....HAAAAAAD....",
                "....AAAAAAAA....",
                "....AAAHHAAA....",
                "....AAAAAAAA....",
                ".....AAAAAAD....",
                "......AAAAD.....",
                ".......AAD......",
                "........D.......",
                "................",
                "................",
                "................",
                "................",
            ],
            {
                "H": (221, 214, 254, 255),
                "A": (168, 85, 247, 255),
                "D": (107, 33, 168, 255),
            },
        ),
        "type-boss": (
            [
                "................",
                "..H..........H..",
                "..GH...HH...HG..",
                "..GGH.HGGH.HGG..",
                "..GGGGGGGGGGGG..",
                "..GGRRGGGGRRGG..",
                "..GGGGGGGGGGGG..",
                "..GGGGGGGGGGGG..",
                "...DDDDDDDDDD...",
                "...GGGGGGGGGG...",
                "................",
                "................",
                "................",
                "................",
                "................",
                "................",
            ],
            {
                "H": (254, 249, 195, 255),
                "G": (245, 208, 66, 255),
                "D": (161, 98, 7, 255),
                "R": (220, 38, 38, 255),
            },
        ),
    }
    for name, (rows, pal) in badges.items():
        draw_ascii_sprite(rows, pal).save(STORY_DIR / "badges" / f"{name}.png")


# ---------------------------------------------------------------------------
# 3. 9 Chapter Emblems (24x24)
# ---------------------------------------------------------------------------
def generate_chapter_emblems() -> None:
    # Draw 18x18 pixel artwork and pad centered to 24x24
    chapters: dict[int, tuple[list[str], dict[str, tuple[int, int, int, int]]]] = {
        0: (  # Training Target / Straw
            [
                ".................."[0:18],
                "......RRRRRR......",
                "....RRWWWWWWRR....",
                "...RWWWRRRRWWWR...",
                "..RWWRRWWWWWRRWR..",
                "..RWWRWWRRWWWRWR..",
                "..RWWRWRYYRWRRWR..",
                "..RWWRWRYYRWRRWR..",
                "..RWWRWWRRWWWRWR..",
                "..RWWRRWWWWWRRWR..",
                "...RWWWRRRRWWWR...",
                "....RRWWWWWWRR....",
                "......RRRRRR......",
                "........DD........",
                "........DD........",
                ".......DDDD.......",
                ".................."[0:18],
                ".................."[0:18],
            ],
            {
                "R": (220, 38, 38, 255),
                "W": (248, 250, 252, 255),
                "Y": (250, 204, 21, 255),
                "D": (120, 53, 15, 255),
            },
        ),
        1: (  # Ch1 Elwin Snowfield (Ice Snowflake Crest)
            [
                "........HH........",
                "........CC........",
                "....CC..CC..CC....",
                ".....CC.CC.CC.....",
                "..HH..CCCCCC..HH..",
                "...CCCCCCCCCCCC...",
                "....CCCHHHHCCC....",
                "CCCCCCCCWWCCCCCCCC",
                "....CCCHHHHCCC....",
                "...CCCCCCCCCCCC...",
                "..HH..CCCCCC..HH..",
                ".....CC.CC.CC.....",
                "....CC..CC..CC....",
                "........CC........",
                "........HH........",
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
            ],
            {
                "H": (224, 242, 254, 255),
                "C": (56, 189, 248, 255),
                "W": (255, 255, 255, 255),
            },
        ),
        2: (  # Ch2 Crimson Mist Cliff (Crossed Flame Blades)
            [
                ".............HH...",
                "..HH........HRR...",
                "..RRH......HRRD...",
                "...RRH....HRRD....",
                "....RRH..HRRD.....",
                ".....RRHHRRD......",
                "......RRRRD.......",
                ".....HRRRRRD......",
                "....HRRD.RRRD.....",
                "...GGGD...GGGD....",
                "..GGG.......GGG...",
                "..DD.........DD...",
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
            ],
            {
                "H": (254, 202, 202, 255),
                "R": (239, 68, 68, 255),
                "D": (153, 27, 27, 255),
                "G": (245, 208, 66, 255),
            },
        ),
        3: (  # Ch3 Arcane Mana Cavern (Glowing Sapphire Crystal)
            [
                "........HH........",
                ".......HBBH.......",
                "......HBBBBH......",
                ".....HBBBBBBH.....",
                "....HBBBWWBBBD....",
                "....BBBBWWBBBD....",
                "...HBBBBBBBBBD....",
                "...BBBBBBBBBBDD...",
                "...BBBBBBBBBBDD...",
                "....BBBBBBBBDD....",
                "....DBBBBBBBDD....",
                ".....DBBBBBDD.....",
                "......DBBBDD......",
                ".......DDDD.......",
                "........DD........",
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
            ],
            {
                "H": (191, 219, 254, 255),
                "W": (240, 249, 255, 255),
                "B": (59, 130, 246, 255),
                "D": (30, 64, 175, 255),
            },
        ),
        4: (  # Ch4 Mist Lake (Jade Lotus & Wave)
            [
                "........HH........",
                ".......HGGH.......",
                "....HH.GGGG.HH....",
                "....GGGGGGGGGG....",
                "..HHGGGGWWGGGGHH..",
                "..GGGGGGWWGGGGGG..",
                "...GGGGGGGGGGGG...",
                "....DDDDDDDDDD....",
                "..BBBBBBBBBBBBBB..",
                ".BBWWBBBBBBWWBBBB.",
                "..BBBBBBBBBBBBBB..",
                "...DDDDDDDDDDDD...",
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
            ],
            {
                "H": (167, 243, 208, 255),
                "G": (16, 185, 129, 255),
                "D": (6, 95, 70, 255),
                "W": (236, 253, 245, 255),
                "B": (56, 189, 248, 255),
            },
        ),
        5: (  # Ch5 Deserted Isle Fortress (Golden Anchor & Banner)
            [
                ".......GGGG.......",
                "......GYYYYG......",
                ".......GGGG.......",
                "........GG........",
                "....GGGGGGGGGG....",
                "........GG........",
                "........GG........",
                "..GG....GG....GG..",
                "..G.G...GG...G.G..",
                "..GGG...GG...GGG..",
                "...GGG..GG..GGG...",
                "....GGGGGGGGGG....",
                "......DDDDDD......",
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
            ],
            {
                "Y": (254, 240, 138, 255),
                "G": (234, 179, 8, 255),
                "D": (146, 64, 14, 255),
            },
        ),
        6: (  # Ch6 Shadow Palace (Violet Crown & Ruby)
            [
                "..Y............Y..",
                "..GY....YY....YG..",
                "..GGY..YGGY..YGG..",
                "..GGGGGGGGGGGGGG..",
                "..GVVVGGGGGGVVVG..",
                "..GVVVGRRRRGGVVG..",
                "..GGGGGRRRRGGGGG..",
                "..GGGGGGGGGGGGGG..",
                "...DDDDDDDDDDDD...",
                "...GGGGGGGGGGGG...",
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
            ],
            {
                "Y": (254, 249, 195, 255),
                "G": (234, 179, 8, 255),
                "D": (133, 77, 14, 255),
                "V": (147, 51, 234, 255),
                "R": (220, 38, 38, 255),
            },
        ),
        7: (  # Ch7 Black Marsh (Venom Skull & Purple Flames)
            [
                "......PPPPPP......",
                "....PPWWWWWWPP....",
                "...PWWWWWWWWWWP...",
                "..PWWWWWWWWWWWWP..",
                "..WWWWWWWWWWWWWW..",
                "..WW..WWWWWW..WW..",
                "..WWGGWWWWWWGGWW..",
                "..WWWWWWWWWWWWWW..",
                "...WWWWWDDWWWWW...",
                "....WWWWWWWWWW....",
                "....W.W.WW.W.W....",
                "....D.D.DD.D.D....",
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
            ],
            {
                "P": (126, 34, 206, 255),
                "W": (226, 232, 240, 255),
                "G": (74, 222, 128, 255),
                "D": (71, 85, 105, 255),
            },
        ),
        8: (  # Ch8 Final Citadel (Solar Paladin Shield & Crimson Sun)
            [
                "......GGGGGG......",
                "....GGYYYYYYGG....",
                "...GYYRRRRRRYYG...",
                "..GYYRRWWWWWRRYG..",
                "..GYRRWWYYWWWRYG..",
                "..GYRRWYYYYWWRYG..",
                "..GYRRWWYYWWWRYG..",
                "..GYYRRWWWWWRRYG..",
                "...GYYRRRRRRYYG...",
                "....GGYYYYYYGG....",
                ".....GGDDDDGG.....",
                "......GGDDGG......",
                ".......GGGG.......",
                "........DD........",
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
                ".................."[0:18],
            ],
            {
                "G": (234, 179, 8, 255),
                "Y": (254, 240, 138, 255),
                "R": (220, 38, 38, 255),
                "W": (255, 255, 255, 255),
                "D": (146, 64, 14, 255),
            },
        ),
    }

    for cid, (rows, pal) in chapters.items():
        # Trim completely empty bottom rows so centering looks balanced
        non_empty = [r for r in rows if any(c != "." for c in r)]
        im = draw_ascii_sprite(non_empty, pal)
        pad_to(im, 24, 24).save(STORY_DIR / "chapters" / f"ch-{cid}.png")


# ---------------------------------------------------------------------------
# 4. 20 Canonical Story Relics (PROP-001 ~ PROP-020, 24x24)
# ---------------------------------------------------------------------------
def generate_relic_icons() -> None:
    relics: dict[str, tuple[list[str], dict[str, tuple[int, int, int, int]]]] = {
        "prop-001": (  # Silver Dagger
            [
                "............HH..",
                "...........HWW..",
                "..........HWWC..",
                ".........HWWC...",
                "........HWWC....",
                ".......HWWC.....",
                "......HWWC......",
                "....GGWWC.......",
                ".....GBG........",
                "....GGWGG.......",
                "...GG...D.......",
                "..DD............",
                ".DD.............",
            ],
            {"H": (255, 255, 255, 255), "W": (203, 213, 225, 255), "C": (147, 197, 253, 255), "G": (234, 179, 8, 255), "B": (37, 99, 235, 255), "D": (120, 53, 15, 255)},
        ),
        "prop-002": (  # Dragon Breaker Shield
            [
                "....GGGGGGGG....",
                "..GGHHHHHHHHGG..",
                ".GHBBBBBBBBBBHG.",
                ".GHBBWWWWWWBBHG.",
                ".GHBBWCCCCWBBHG.",
                ".GHBBWCWWCWBBHG.",
                ".GHBBWCCCCWBBHG.",
                "..GHBWWWWWWBHG..",
                "..GHBBBBBBBBHG..",
                "...GHBBBBBBHG...",
                "....GHBBBBHG....",
                ".....GHBBHG.....",
                "......GGGG......",
            ],
            {"G": (234, 179, 8, 255), "H": (241, 245, 249, 255), "B": (37, 99, 235, 255), "C": (125, 211, 252, 255), "W": (255, 255, 255, 255)},
        ),
        "prop-003": (  # Northern Iron Shield
            [
                "....IIIIIIII....",
                "..IIWWWWWWWWII..",
                ".IIWWOOOOOOWWII.",
                ".IWOOCCCCCCOOOI.",
                ".IWOOCGGGGCOOII.",
                ".IWOOCCCCCCOOOI.",
                ".IWOOCGGGGCOOII.",
                ".IIWWOOOOOOWWII.",
                "..IIWWWWWWWWII..",
                "....IIIIIIII....",
            ],
            {"I": (100, 116, 139, 255), "W": (203, 213, 225, 255), "O": (146, 64, 14, 255), "C": (180, 83, 9, 255), "G": (226, 232, 240, 255)},
        ),
        "prop-004": (  # Nine Shadows Codex
            [
                "...PPPPPPPPPP...",
                "..PPVVVVVVVVPP..",
                "..PVVVGGGGVVVP..",
                "..PVVGVVVVGVVP..",
                "..PVVGVRRVGVVP..",
                "..PVVGVVVVGVVP..",
                "..PVVVGGGGVVVP..",
                "..PPVVVVVVVVPP..",
                "..WWPPPPPPPPWW..",
                "..WWWWWWWWWWWW..",
                "...DDDDDDDDDD...",
            ],
            {"P": (76, 29, 149, 255), "V": (126, 34, 206, 255), "G": (234, 179, 8, 255), "R": (239, 68, 68, 255), "W": (241, 245, 249, 255), "D": (100, 116, 139, 255)},
        ),
        "prop-005": (  # Jade Staff
            [
                ".........HHHH...",
                "........HGGGGH..",
                "........GWWWWG..",
                "........HGGGGH..",
                ".........YYYY...",
                "........YY......",
                ".......DD.......",
                "......DD........",
                ".....DD.........",
                "....DD..........",
                "...DD...........",
                "..DD............",
            ],
            {"H": (167, 243, 208, 255), "G": (16, 185, 129, 255), "W": (236, 253, 245, 255), "Y": (234, 179, 8, 255), "D": (120, 53, 15, 255)},
        ),
        "prop-006": (  # White Glass Ember
            [
                "......GGGG......",
                ".......GG.......",
                "....GGGGGGGG....",
                "...GCCCCCCCCG...",
                "...GCWWWWWWCG...",
                "...GCWYYYYWCG...",
                "...GCWYYYYWCG...",
                "...GCWWWWWWCG...",
                "...GCCCCCCCCG...",
                "....GGGGGGGG....",
                "...DDDDDDDDDD...",
            ],
            {"G": (217, 119, 6, 255), "C": (224, 242, 254, 255), "W": (255, 255, 255, 255), "Y": (254, 240, 138, 255), "D": (146, 64, 14, 255)},
        ),
        "prop-007": (  # Snowdrop Flower
            [
                "......GGGG......",
                "....GG....GG....",
                "...G..WWWW..G...",
                ".....WWWWWW.....",
                "....WWCCCCWW....",
                "....WW....WW....",
                ".....W....W.....",
                ".......GG.......",
                "......GGGG......",
                "....GGGGGGGG....",
                "......DDDD......",
            ],
            {"G": (34, 197, 94, 255), "W": (255, 255, 255, 255), "C": (186, 230, 253, 255), "D": (21, 128, 61, 255)},
        ),
        "prop-008": (  # Moonlit Herb
            [
                "....CC....CC....",
                "...CWWC..CWWC...",
                "....CCC..CCC....",
                "..CC..CCCC..CC..",
                ".CWWCCCCCCCCWWC.",
                "..CCCC....CCCC..",
                "......GGGG......",
                ".....GGGGGG.....",
                "......DDDD......",
                ".......DD.......",
            ],
            {"C": (56, 189, 248, 255), "W": (224, 242, 254, 255), "G": (45, 212, 191, 255), "D": (15, 118, 110, 255)},
        ),
        "prop-009": (  # Three Silk Seals
            [
                "..RRRR....BBBB..",
                "..RYYR....BYYB..",
                "..RRRR....BBBB..",
                "..WWWW....WWWW..",
                "..WWWW....WWWW..",
                "......GGGG......",
                "......GYYG......",
                "......GGGG......",
                "......WWWW......",
                "......WWWW......",
            ],
            {"R": (220, 38, 38, 255), "B": (37, 99, 235, 255), "G": (234, 179, 8, 255), "Y": (254, 240, 138, 255), "W": (245, 238, 220, 255)},
        ),
        "prop-010": (  # Cross-Scar Star Map
            [
                "..PPPPPPPPPPPP..",
                ".PPYYYYYYYYYYPP.",
                ".PYBBBBBBBBBBYP.",
                ".PYBBBRBBRBBBYP.",
                ".PYBBBBRRBBBBYP.",
                ".PYBBBRBBRBBBYP.",
                ".PYBBBBBBBBBBYP.",
                ".PYBBYYBBYYBBYP.",
                ".PPYYYYYYYYYYPP.",
                "..DDDDDDDDDDDD..",
            ],
            {"P": (245, 238, 220, 255), "Y": (217, 179, 108, 255), "B": (30, 58, 138, 255), "R": (239, 68, 68, 255), "D": (161, 130, 82, 255)},
        ),
        "prop-011": (  # Abyssal Core Orb
            [
                "....IIIIIIII....",
                "...I.PPPPPP.I...",
                "..I.PVVVVVVP.I..",
                "..I.PVWWWWVP.I..",
                "..I.PVWWWWVP.I..",
                "..I.PVVVVVVP.I..",
                "...I.PPPPPP.I...",
                "....IIIIIIII....",
                "......DDDD......",
            ],
            {"I": (71, 85, 105, 255), "P": (126, 34, 206, 255), "V": (192, 132, 252, 255), "W": (250, 232, 255, 255), "D": (51, 65, 85, 255)},
        ),
        "prop-012": (  # Imperial Throne Seal
            [
                ".....GGGGGG.....",
                "....GYYYYYYG....",
                ".....GDDDDG.....",
                "......GGGG......",
                "...RRRRRRRRRR...",
                "..RRRRYYYYRRRR..",
                "..RRRRRRRRRRRR..",
                "..DDDDDDDDDDDD..",
                "...GGGGGGGGGG...",
            ],
            {"G": (234, 179, 8, 255), "Y": (254, 240, 138, 255), "D": (146, 64, 14, 255), "R": (185, 28, 28, 255)},
        ),
        "prop-013": (  # Tripartite Seal & Jade Key
            [
                "....GGGG........",
                "...GWWWWG.......",
                "...GW..WG.......",
                "...GWWWWG.......",
                "....GGGG........",
                ".......G........",
                ".......GGGG.....",
                ".......G..G.....",
                ".......GGGG.....",
                ".......G..G.....",
            ],
            {"G": (16, 185, 129, 255), "W": (167, 243, 208, 255)},
        ),
        "prop-014": (  # Obsidian Greatsword
            [
                "...........HHH..",
                "..........HKKR..",
                ".........HKKR...",
                "........HKKR....",
                ".......HKKR.....",
                "......HKKR......",
                ".....HKKR.......",
                "...GGKKR........",
                "....GKK.........",
                "...GGGGG........",
                "..DD............",
                ".DD.............",
            ],
            {"H": (148, 163, 184, 255), "K": (30, 41, 59, 255), "R": (239, 68, 68, 255), "G": (217, 119, 6, 255), "D": (71, 85, 105, 255)},
        ),
        "prop-015": (  # Amethyst Venom Vial
            [
                "......DDDD......",
                ".......GG.......",
                "......GGGG......",
                ".....PPPPPP.....",
                "....PVWWWWVP....",
                "...PVVVVVVVVP...",
                "...PVVVVVVVVP...",
                "...PPPPPPPPPP...",
                "....DDDDDDDD....",
            ],
            {"D": (120, 53, 15, 255), "G": (203, 213, 225, 255), "P": (126, 34, 206, 255), "V": (192, 132, 252, 255), "W": (243, 232, 255, 255)},
        ),
        "prop-016": (  # Star-Breathing Scroll
            [
                "..GGGGGGGGGGGG..",
                ".GGYYYYYYYYYYGG.",
                "..PPPPPPPPPPPP..",
                "..PBBBBYYBBBBP..",
                "..PBBYYYYYYBBP..",
                "..PBBBBYYBBBBP..",
                "..PPPPPPPPPPPP..",
                ".GGYYYYYYYYYYGG.",
                "..DDDDDDDDDDDD..",
            ],
            {"G": (217, 119, 6, 255), "Y": (253, 224, 71, 255), "P": (245, 238, 220, 255), "B": (37, 99, 235, 255), "D": (146, 64, 14, 255)},
        ),
        "prop-017": (  # Wind Isle Invitation & Flute
            [
                "..WWWWWWWWWW....",
                "..WPPPPPPPPW..GG",
                "..WPPPRRPPPW.GG.",
                "..WPPPPPPPPWGG..",
                "..WWWWWWWWWWG...",
                "..........GG....",
                ".........GG.....",
                "........GG......",
                ".......DD.......",
            ],
            {"W": (248, 250, 252, 255), "P": (244, 114, 182, 255), "R": (225, 29, 72, 255), "G": (16, 185, 129, 255), "D": (6, 95, 70, 255)},
        ),
        "prop-018": (  # Crimson Mane Saddle
            [
                "....RRRRRR......",
                "...RRRRRRRR.....",
                "..RRRRGGGRRR....",
                "..RRRRRRRRRRR...",
                "..DDDDGGGGDDD...",
                "..DD..GGGG..DD..",
                "..DD........DD..",
                "..GG........GG..",
            ],
            {"R": (185, 28, 28, 255), "G": (203, 213, 225, 255), "D": (127, 29, 29, 255)},
        ),
        "prop-019": (  # Bronze Bell Medallion
            [
                "......GGGG......",
                ".....GYYYYG.....",
                "....GGGGGGGG....",
                "....GGCCCCGG....",
                "...GGGCCCCGGG...",
                "...GGGGGGGGGG...",
                "..GGGGGGGGGGGG..",
                ".....DDYYDD.....",
            ],
            {"G": (180, 83, 9, 255), "Y": (251, 191, 36, 255), "C": (45, 212, 191, 255), "D": (120, 53, 15, 255)},
        ),
        "prop-020": (  # Salt-Crystal Spear
            [
                "...........HH...",
                "..........HCC...",
                ".........HCCC...",
                "........HCCC....",
                ".......GGGG.....",
                "......GGDD......",
                ".....DD.........",
                "....DD.GG.......",
                "...DD.GG........",
                "..DD............",
            ],
            {"H": (224, 242, 254, 255), "C": (34, 211, 238, 255), "G": (148, 163, 184, 255), "D": (100, 116, 139, 255)},
        ),
    }

    for code, (rows, pal) in relics.items():
        im = draw_ascii_sprite(rows, pal)
        pad_to(im, 24, 24).save(STORY_DIR / "relics" / f"{code}.png")


# ---------------------------------------------------------------------------
# 5. 9 Story Mob/Boss Spritesheets (Palette-recolored BQ Spritesheets)
# ---------------------------------------------------------------------------
def recolor_spritesheet(
    src_name: str,
    dest_name: str,
    hue_shift_target: float | None = None,
    sat_scale: float = 1.0,
    val_scale: float = 1.0,
    tint_rgb: tuple[int, int, int] | None = None,
    tint_strength: float = 0.0,
    keep_dark_threshold: int = 52,
) -> None:
    src = Image.open(BQ_IMG_DIR / f"{src_name}.png").convert("RGBA")
    out = Image.new("RGBA", src.size, (0, 0, 0, 0))
    sp = src.load()
    dp = out.load()
    w, h = src.size

    for y in range(h):
        for x in range(w):
            r, g, b, a = sp[x, y]
            if a < 10:
                dp[x, y] = (0, 0, 0, 0)
                continue
            lum = max(r, g, b)
            # Keep BrowserQuest crisp dark outlines untouched
            if lum <= keep_dark_threshold:
                dp[x, y] = (r, g, b, a)
                continue

            hr, hg, hb = r / 255.0, g / 255.0, b / 255.0
            hue, sat, val = colorsys.rgb_to_hsv(hr, hg, hb)
            if hue_shift_target is not None:
                hue = hue_shift_target
            sat = min(1.0, max(0.0, sat * sat_scale))
            val = min(1.0, max(0.0, val * val_scale))
            nr, ng, nb = colorsys.hsv_to_rgb(hue, sat, val)
            rr, gg, bb = int(nr * 255), int(ng * 255), int(nb * 255)

            if tint_rgb is not None and tint_strength > 0:
                tr, tg, tb = tint_rgb
                rr = int(rr * (1.0 - tint_strength) + tr * tint_strength)
                gg = int(gg * (1.0 - tint_strength) + tg * tint_strength)
                bb = int(bb * (1.0 - tint_strength) + tb * tint_strength)

            dp[x, y] = (max(0, min(255, rr)), max(0, min(255, gg)), max(0, min(255, bb)), a)

    out.save(STORY_DIR / "mobs" / f"{dest_name}.png")


def generate_story_mobs() -> None:
    # Scarecrow Bot (from goblin): golden straw & warm wood
    recolor_spritesheet("goblin", "scarecrow", hue_shift_target=0.11, sat_scale=1.15, val_scale=1.15, tint_rgb=(234, 179, 8), tint_strength=0.32)
    # Frost Wolf (from rat): icy silver-blue
    recolor_spritesheet("rat", "frostwolf", hue_shift_target=0.55, sat_scale=0.85, val_scale=1.18, tint_rgb=(186, 230, 253), tint_strength=0.35)
    # Crimson Raider (from goblin): crimson & dark iron
    recolor_spritesheet("goblin", "crimsonraider", hue_shift_target=0.98, sat_scale=1.2, val_scale=0.98, tint_rgb=(220, 38, 38), tint_strength=0.38)
    # Mana Golem (from ogre): sapphire arcane stone
    recolor_spritesheet("ogre", "managolem", hue_shift_target=0.61, sat_scale=1.25, val_scale=1.08, tint_rgb=(96, 165, 250), tint_strength=0.38)
    # Mist Assassin (from spectre): misty teal-cyan
    recolor_spritesheet("spectre", "mistassassin", hue_shift_target=0.49, sat_scale=1.1, val_scale=1.05, tint_rgb=(45, 212, 191), tint_strength=0.35)
    # Corsair Pirate (from skeleton2): sea navy & brass gold
    recolor_spritesheet("skeleton2", "corsair", hue_shift_target=0.58, sat_scale=1.15, val_scale=1.05, tint_rgb=(56, 189, 248), tint_strength=0.30)
    # Palace Shadow Guard (from deathknight): violet & crimson steel
    recolor_spritesheet("deathknight", "palaceguard", hue_shift_target=0.77, sat_scale=1.25, val_scale=1.05, tint_rgb=(168, 85, 247), tint_strength=0.38)
    # Swamp Colossus (from boss): venom emerald & dark moss
    recolor_spritesheet("boss", "swampcolossus", hue_shift_target=0.36, sat_scale=1.35, val_scale=1.02, tint_rgb=(34, 197, 94), tint_strength=0.35)
    # Abyssal Lucian (from boss): void purple & crimson
    recolor_spritesheet("boss", "abyssal_lucian", hue_shift_target=0.82, sat_scale=1.3, val_scale=1.05, tint_rgb=(192, 38, 211), tint_strength=0.40)


def main() -> None:
    ensure_dirs()
    generate_ui_markers()
    generate_stage_badges()
    generate_chapter_emblems()
    generate_relic_icons()
    generate_story_mobs()

    count = sum(1 for _ in STORY_DIR.rglob("*.png"))
    print(f"Generated {count} BrowserQuest-style story pixel PNGs in {STORY_DIR}")


if __name__ == "__main__":
    main()
