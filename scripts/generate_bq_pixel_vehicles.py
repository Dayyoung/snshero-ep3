#!/usr/bin/env python3
"""
Generate authentic BrowserQuest 16x16-density pixel art for SNSHero's unique non-BQ elements:
  1. Vehicles & Launch Stations (public/quest-assets/vehicles/*.webp):
     - horse.webp (32x32)
     - carriage.webp (48x32)
     - ship.webp (48x48)
     - paraglider.webp (40x28)
     - harbor_dock.webp (48x32)
     - cliff_launch.webp (32x32)
  2. Red Palace Exterior Facade (public/quest-assets/palace/red_palace_facade.png, 96x80 = 6x5 tiles)

All assets use strict 1px dark outlines (#231a16), limited 16-bit shading ramps,
and zero anti-aliasing so they match tilesheet.png (16x16 per tile) 1:1.
"""
from __future__ import annotations

from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
VEH_DIR = ROOT / "public" / "quest-assets" / "vehicles"
PAL_DIR = ROOT / "public" / "quest-assets" / "palace"
VEH_DIR.mkdir(parents=True, exist_ok=True)
PAL_DIR.mkdir(parents=True, exist_ok=True)

OUTLINE = (35, 26, 22, 255)  # BrowserQuest warm dark brown-black outline
TRANSP = (0, 0, 0, 0)


def px_canvas(w: int, h: int) -> Image.Image:
    return Image.new("RGBA", (w, h), TRANSP)


def put(img: Image.Image, x: int, y: int, col: tuple[int, int, int, int]) -> None:
    if 0 <= x < img.width and 0 <= y < img.height:
        img.putpixel((x, y), col)


def rect(img: Image.Image, x0: int, y0: int, w: int, h: int, col: tuple[int, int, int, int]) -> None:
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            put(img, x, y, col)


def add_outline(img: Image.Image, outline_col=OUTLINE) -> Image.Image:
    """Add crisp 1px 4-neighbor outline around all non-transparent pixels."""
    w, h = img.size
    out = img.copy()
    px = img.load()
    opx = out.load()
    for y in range(h):
        for x in range(w):
            if px[x, y][3] == 0:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] > 0:
                        opx[x, y] = outline_col
                        break
    return out


def make_horse() -> Image.Image:
    """32x32 BrowserQuest-style Crimson-Mane Warhorse facing right."""
    img = px_canvas(32, 32)
    coat_hi = (196, 128, 72, 255)
    coat = (162, 96, 48, 255)
    coat_sh = (118, 66, 32, 255)
    mane_hi = (224, 62, 62, 255)
    mane = (176, 34, 42, 255)
    mane_sh = (120, 20, 30, 255)
    saddle = (96, 52, 34, 255)
    saddle_hi = (140, 82, 52, 255)
    gold = (242, 198, 68, 255)
    hoof = (58, 46, 42, 255)
    eye = (28, 20, 18, 255)
    white = (248, 244, 232, 255)

    # Tail (flowing crimson)
    rect(img, 3, 14, 3, 2, mane_hi)
    rect(img, 2, 16, 3, 3, mane)
    rect(img, 2, 19, 2, 2, mane_sh)

    # Body barrel
    rect(img, 7, 13, 14, 8, coat)
    rect(img, 8, 13, 12, 2, coat_hi)
    rect(img, 7, 19, 14, 2, coat_sh)
    # Hindquarters & chest curve
    rect(img, 6, 14, 2, 6, coat)
    rect(img, 20, 13, 3, 7, coat)
    rect(img, 21, 14, 2, 4, coat_hi)

    # Neck & head (facing right)
    rect(img, 19, 8, 5, 6, coat)
    rect(img, 20, 8, 3, 4, coat_hi)
    rect(img, 22, 6, 6, 5, coat)
    rect(img, 23, 6, 4, 2, coat_hi)
    rect(img, 27, 8, 2, 3, coat_sh)  # muzzle
    put(img, 28, 9, hoof)  # nostril
    put(img, 25, 7, eye)
    put(img, 25, 6, white)  # ear/blaze glint
    # Ears
    rect(img, 22, 4, 2, 2, coat)
    put(img, 22, 4, coat_hi)

    # Flowing crimson mane along neck
    rect(img, 17, 7, 3, 2, mane_hi)
    rect(img, 16, 9, 3, 3, mane)
    rect(img, 18, 12, 2, 2, mane_sh)
    put(img, 21, 5, mane_hi)

    # Saddle & golden trim
    rect(img, 11, 12, 7, 4, saddle)
    rect(img, 12, 12, 5, 1, saddle_hi)
    rect(img, 11, 16, 7, 1, gold)
    rect(img, 14, 17, 2, 2, gold)  # stirrup
    # Bridle
    rect(img, 24, 9, 4, 1, gold)
    put(img, 22, 10, gold)

    # 4 legs + hooves (dynamic trotting stance)
    # Back-left (far)
    rect(img, 8, 21, 2, 6, coat_sh)
    rect(img, 8, 27, 2, 2, hoof)
    # Back-right (near)
    rect(img, 11, 21, 2, 6, coat)
    rect(img, 11, 27, 2, 2, hoof)
    # Front-left (far)
    rect(img, 18, 21, 2, 6, coat_sh)
    rect(img, 18, 27, 2, 2, hoof)
    # Front-right (near, raised slightly)
    rect(img, 21, 20, 2, 6, coat)
    rect(img, 22, 26, 2, 2, hoof)

    return add_outline(img)


def make_carriage() -> Image.Image:
    """48x32 BrowserQuest-style Royal Guild Carriage."""
    img = px_canvas(48, 32)
    wood_hi = (182, 124, 68, 255)
    wood = (138, 86, 44, 255)
    wood_sh = (92, 54, 26, 255)
    roof_hi = (206, 54, 66, 255)
    roof = (158, 34, 48, 255)
    roof_sh = (108, 20, 34, 255)
    gold = (244, 198, 66, 255)
    win_bg = (254, 240, 168, 255)
    win_gl = (255, 252, 224, 255)
    wheel = (86, 52, 28, 255)
    rim = (168, 122, 72, 255)

    # Hitch shafts extending right
    rect(img, 36, 19, 10, 2, wood)
    rect(img, 36, 19, 10, 1, wood_hi)
    rect(img, 44, 17, 2, 4, gold)

    # Arched crimson canopy roof
    rect(img, 7, 4, 26, 3, roof_hi)
    rect(img, 5, 7, 30, 4, roof)
    rect(img, 5, 10, 30, 2, roof_sh)
    # Gold roof trim
    rect(img, 5, 11, 30, 1, gold)

    # Cabin body
    rect(img, 6, 12, 28, 10, wood)
    rect(img, 7, 12, 26, 2, wood_hi)
    rect(img, 6, 20, 28, 2, wood_sh)
    # Gold corner brackets
    rect(img, 6, 12, 2, 9, gold)
    rect(img, 32, 12, 2, 9, gold)

    # Glowing arched windows
    for wx in (10, 22):
        rect(img, wx, 14, 7, 5, win_bg)
        rect(img, wx + 1, 14, 2, 2, win_gl)
        rect(img, wx + 3, 14, 1, 5, wood_sh)
        rect(img, wx, 16, 7, 1, wood_sh)

    # Driver seat on front right
    rect(img, 34, 14, 4, 7, wood_sh)
    rect(img, 34, 13, 4, 2, roof)
    # Front brass lantern
    rect(img, 36, 10, 2, 3, win_bg)
    put(img, 36, 9, gold)
    put(img, 37, 9, gold)

    # Two spoked wheels
    for cx in (12, 28):
        rect(img, cx - 4, 22, 9, 7, wheel)
        rect(img, cx - 3, 21, 7, 9, wheel)
        rect(img, cx - 2, 22, 5, 7, rim)
        rect(img, cx - 1, 24, 3, 3, gold)
        # Spokes dark cutouts
        put(img, cx - 2, 23, wood_sh)
        put(img, cx + 2, 23, wood_sh)
        put(img, cx - 2, 27, wood_sh)
        put(img, cx + 2, 27, wood_sh)

    return add_outline(img)


def make_ship() -> Image.Image:
    """48x48 BrowserQuest-style Starlight Caravel Sailboat."""
    img = px_canvas(48, 48)
    wood_hi = (188, 132, 74, 255)
    wood = (142, 88, 46, 255)
    wood_sh = (94, 56, 28, 255)
    sail_hi = (252, 248, 234, 255)
    sail = (226, 216, 192, 255)
    sail_sh = (182, 170, 146, 255)
    gold = (244, 196, 62, 255)
    flag = (214, 48, 60, 255)
    foam = (188, 236, 246, 255)

    # Mast & yardarms
    rect(img, 23, 5, 2, 26, wood_sh)
    rect(img, 23, 5, 1, 26, wood)
    rect(img, 12, 10, 24, 2, wood)
    rect(img, 11, 25, 26, 2, wood)

    # Crimson pennant at top
    rect(img, 25, 4, 7, 3, flag)
    rect(img, 32, 5, 3, 2, flag)
    put(img, 24, 4, gold)

    # Billowing square sail
    rect(img, 13, 12, 22, 13, sail)
    rect(img, 14, 12, 18, 4, sail_hi)
    rect(img, 13, 22, 22, 3, sail_sh)
    rect(img, 33, 13, 3, 11, sail_hi)  # wind billow right
    # Golden SNSHero Star emblem on sail
    rect(img, 23, 15, 2, 6, gold)
    rect(img, 21, 17, 6, 2, gold)
    put(img, 22, 16, gold)
    put(img, 25, 16, gold)
    put(img, 22, 19, gold)
    put(img, 25, 19, gold)

    # Wooden hull (curved caravel)
    rect(img, 7, 30, 34, 4, wood_hi)
    rect(img, 9, 34, 30, 5, wood)
    rect(img, 12, 39, 24, 3, wood_sh)
    # Raised stern & bow
    rect(img, 6, 27, 7, 4, wood)
    rect(img, 6, 27, 7, 1, gold)
    rect(img, 36, 28, 7, 3, wood_hi)
    rect(img, 42, 27, 3, 2, gold)  # bowsprit tip
    # Deck railing & portholes
    rect(img, 13, 30, 23, 1, gold)
    for px_x in (15, 23, 31):
        rect(img, px_x, 35, 2, 2, gold)

    # Water foam ripple at waterline
    rect(img, 10, 42, 28, 2, foam)

    return add_outline(img)


def make_paraglider() -> Image.Image:
    """40x28 BrowserQuest-style Celia's Wind-Silk Paraglider."""
    img = px_canvas(40, 28)
    wing_hi = (102, 226, 194, 255)
    wing = (52, 174, 150, 255)
    wing_sh = (32, 118, 106, 255)
    gold = (244, 202, 74, 255)
    wood = (138, 88, 46, 255)
    rope = (212, 194, 156, 255)

    # Arched wind-silk canopy
    rect(img, 8, 3, 24, 3, wing_hi)
    rect(img, 4, 6, 32, 4, wing)
    rect(img, 2, 10, 36, 4, wing)
    rect(img, 3, 13, 34, 2, wing_sh)
    # Rib stripes & gold trim
    for rx in (10, 19, 20, 29):
        rect(img, rx, 4, 1, 11, wing_sh)
    rect(img, 3, 14, 34, 1, gold)
    # Center wooden keel spar
    rect(img, 19, 3, 2, 12, wood)
    # Harness ropes down to center bar
    for i in range(9):
        put(img, 8 + i, 15 + i, rope)
        put(img, 31 - i, 15 + i, rope)
    rect(img, 15, 23, 10, 2, wood)
    rect(img, 18, 23, 4, 2, gold)

    return add_outline(img)


def make_harbor_dock() -> Image.Image:
    """48x32 BrowserQuest-style Wooden Harbor Pier."""
    img = px_canvas(48, 32)
    plank_hi = (188, 136, 82, 255)
    plank = (146, 98, 54, 255)
    plank_sh = (102, 66, 36, 255)
    post = (84, 52, 28, 255)
    gold = (244, 196, 66, 255)
    rope = (218, 194, 140, 255)
    lamp = (255, 238, 146, 255)

    # Support pilings into water
    for px_x in (6, 22, 38):
        rect(img, px_x, 22, 4, 8, post)
        rect(img, px_x + 1, 22, 1, 8, plank_sh)

    # Horizontal timber deck planks
    rect(img, 4, 10, 40, 13, plank)
    for py in range(10, 23, 3):
        rect(img, 4, py, 40, 1, plank_hi)
        rect(img, 4, py + 2, 40, 1, plank_sh)

    # Corner mooring bollards + coiled rope
    for bx in (5, 39):
        rect(img, bx, 7, 4, 6, post)
        rect(img, bx, 7, 4, 2, plank_hi)
        rect(img, bx, 10, 4, 1, rope)

    # Harbor lantern post on left
    rect(img, 9, 2, 2, 9, post)
    rect(img, 10, 2, 4, 1, post)
    rect(img, 12, 3, 3, 4, lamp)
    rect(img, 12, 3, 3, 1, gold)

    return add_outline(img)


def make_cliff_launch() -> Image.Image:
    """32x32 BrowserQuest-style Paraglider Cliff Launch Pad & Windsock."""
    img = px_canvas(32, 32)
    plank_hi = (188, 136, 82, 255)
    plank = (146, 98, 54, 255)
    plank_sh = (98, 62, 34, 255)
    wind_hi = (102, 226, 194, 255)
    wind = (52, 174, 150, 255)
    gold = (244, 198, 68, 255)

    # Wooden launch deck ramp
    rect(img, 5, 18, 22, 10, plank)
    for py in range(18, 28, 3):
        rect(img, 5, py, 22, 1, plank_hi)
        rect(img, 5, py + 2, 22, 1, plank_sh)
    # Arrow chevron painted on deck
    rect(img, 14, 21, 4, 2, gold)
    rect(img, 12, 23, 8, 2, gold)

    # Windsock pole & fluttering teal pennant
    rect(img, 7, 4, 2, 16, plank_sh)
    rect(img, 9, 5, 11, 4, wind)
    rect(img, 9, 5, 9, 2, wind_hi)
    rect(img, 20, 6, 4, 3, wind)
    rect(img, 13, 5, 2, 4, gold)

    return add_outline(img)


def make_red_palace_facade() -> Image.Image:
    """96x80 (6x5 tiles at 16x16) BrowserQuest-style Red Palace Grand Exterior."""
    img = px_canvas(96, 80)
    roof_hi = (224, 62, 74, 255)
    roof = (176, 36, 52, 255)
    roof_sh = (122, 22, 36, 255)
    wall_hi = (228, 210, 194, 255)
    wall = (192, 168, 152, 255)
    wall_sh = (142, 118, 108, 255)
    gold = (244, 198, 68, 255)
    gold_sh = (188, 136, 36, 255)
    ruby = (244, 63, 94, 255)
    ruby_hi = (254, 180, 192, 255)
    door = (68, 24, 30, 255)
    door_in = (36, 12, 18, 255)
    stone = (152, 146, 140, 255)

    # Twin side towers (left x=6..26, right x=70..90)
    for tx in (6, 70):
        # Conical crimson spire roof
        for r in range(16):
            hw = 1 + (r * 10) // 16
            cx = tx + 10
            rect(img, cx - hw, 4 + r, hw * 2, 1, roof_hi if r % 3 == 0 else roof)
        rect(img, tx, 20, 20, 3, roof_sh)
        rect(img, tx + 9, 2, 2, 3, gold)  # spire finial
        # Tower body
        rect(img, tx + 2, 23, 16, 48, wall)
        rect(img, tx + 2, 23, 4, 48, wall_hi)
        rect(img, tx + 14, 23, 4, 48, wall_sh)
        # Gold bands
        rect(img, tx + 2, 38, 16, 2, gold)
        rect(img, tx + 2, 56, 16, 2, gold)
        # Ruby stained-glass lancet windows
        for wy in (28, 44):
            rect(img, tx + 7, wy, 6, 8, ruby)
            rect(img, tx + 8, wy + 1, 2, 4, ruby_hi)
            rect(img, tx + 7, wy, 6, 1, gold)

    # Central grand palace keep (x=24..72)
    # Pitched crimson shingle roof
    for r in range(18):
        inset = max(0, 14 - r)
        rect(img, 24 + inset, 10 + r, 48 - inset * 2, 1, roof_hi if r % 3 == 0 else roof)
    rect(img, 22, 28, 52, 3, roof_sh)
    rect(img, 22, 30, 52, 2, gold)
    # Golden crown finial
    rect(img, 45, 5, 6, 5, gold)
    rect(img, 47, 3, 2, 3, ruby_hi)

    # Central facade masonry
    rect(img, 24, 32, 48, 40, wall)
    rect(img, 24, 32, 48, 4, wall_sh)
    # Horizontal stone brick lines
    for by in range(36, 72, 6):
        rect(img, 24, by, 48, 1, wall_sh)

    # Grand Ruby Rose Window above entrance
    rect(img, 42, 36, 12, 12, gold)
    rect(img, 44, 38, 8, 8, ruby)
    rect(img, 46, 40, 4, 4, ruby_hi)
    rect(img, 47, 38, 2, 8, gold)
    rect(img, 44, 41, 8, 2, gold)

    # Grand arched palace gate
    rect(img, 39, 53, 18, 19, gold)
    rect(img, 41, 55, 14, 17, door)
    rect(img, 43, 57, 10, 15, door_in)
    # Crimson banner drapes flanking gate
    for bx in (30, 60):
        rect(img, bx, 46, 6, 18, roof)
        rect(img, bx + 1, 46, 2, 16, roof_hi)
        rect(img, bx, 46, 6, 2, gold)
        rect(img, bx + 2, 62, 2, 2, gold)

    # Cobblestone steps apron
    rect(img, 36, 72, 24, 5, stone)
    rect(img, 38, 73, 20, 1, wall_hi)
    rect(img, 36, 76, 24, 1, wall_sh)

    return add_outline(img)


def main() -> None:
    generators = {
        VEH_DIR / "horse.webp": make_horse,
        VEH_DIR / "carriage.webp": make_carriage,
        VEH_DIR / "ship.webp": make_ship,
        VEH_DIR / "paraglider.webp": make_paraglider,
        VEH_DIR / "harbor_dock.webp": make_harbor_dock,
        VEH_DIR / "cliff_launch.webp": make_cliff_launch,
        PAL_DIR / "red_palace_facade.png": make_red_palace_facade,
    }
    for path, fn in generators.items():
        img = fn()
        if path.suffix == ".webp":
            img.save(path, "WEBP", lossless=True)
        else:
            img.save(path, "PNG")
        print(f"Saved {path.relative_to(ROOT)} ({img.size[0]}x{img.size[1]})")


if __name__ == "__main__":
    main()
