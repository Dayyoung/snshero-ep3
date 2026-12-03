#!/usr/bin/env python3
"""
SNSHero: Kadan's Journey — Full-Length English Feature Movie Builder (EP01–EP40)

Assembles the latest 40 English studio anime episodes (snshero_ep01_en .. snshero_ep40_en)
into a seamless 1920x1080 30fps theatrical feature film without per-episode opening/ending cards:
  1. Intro Sequence (bgm_ep01.mp3, copyright-safe original BGM):
     - Opening title card with SNSHero English logo
     - 12 Major Novel Character introductions (English name & role + Ken Burns artwork)
     - Closing Intro Production & IP License card (SNSHero.com)
  2. Clean Episode Bodies (re-assembled from clips_sync + subtitle overlays + bgm_ep{N}):
     - Omits per-episode ov_title.png & ov_ending.png / ending blur
     - Renders clean cut00 subtitle overlays where missing ov_sub_01.png
  3. Context-Aware Episode Transitions (all 40 episode boundaries from setting metadata):
     - Location change -> Pure black English location interstitial card
     - Same location + time passage -> Pure black English time-skip card ("A little later...", etc.)
     - Same location + continuous action -> Smooth 0.6s video xfade & audio acrossfade bridge
  4. Ending Sequence (bgm_ep40.mp3, copyright-safe original BGM):
     - Epilogue title card ("THE END")
     - 14-cut crossfading highlight montage spanning EP01–EP40
     - Final Production & IP License card (SNSHero.com)
  5. Outputs:
     - output/studio_anime/SNSHero_Kadan_Journey_Full_Movie_EN_16x9.mp4
     - output/studio_anime/SNSHero_Kadan_Journey_Full_Movie_EN_chapters.json
     - output/studio_anime/SNSHero_Kadan_Journey_Full_Movie_EN_thumb.jpg
"""

from __future__ import annotations

import argparse
import concurrent.futures
import json
import os
import re
import subprocess
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from PIL import Image, ImageDraw, ImageFilter, ImageFont

REPO_ROOT = Path(__file__).resolve().parents[2]
STUDIO_DIR = REPO_ROOT / "output/studio_anime"
WORK_DIR = STUDIO_DIR / "_kadan_journey_full_movie_en_build"

FINAL_MP4 = STUDIO_DIR / "SNSHero_Kadan_Journey_Full_Movie_EN_16x9.mp4"
FINAL_CHAPTERS = STUDIO_DIR / "SNSHero_Kadan_Journey_Full_Movie_EN_chapters.json"
FINAL_THUMB = STUDIO_DIR / "SNSHero_Kadan_Journey_Full_Movie_EN_thumb.jpg"

LOGO_EN_PATH = REPO_ROOT / "public/hs-assets/brand/logo-en.webp"
INTRO_BGM_PATH = STUDIO_DIR / "snshero_ep01_en/bgm_ep01.mp3"
ENDING_BGM_PATH = STUDIO_DIR / "snshero_ep40_en/bgm_ep40.mp3"

WIDTH = 1920
HEIGHT = 1080
FPS = 30
XFADE_SEC = 0.65
DIRECT_XFADE_SEC = 0.60

FONT_SERIF_ITALIC = "/System/Library/Fonts/Supplemental/Georgia Italic.ttf"
FONT_BASKERVILLE = "/System/Library/Fonts/Supplemental/Baskerville.ttc"
FONT_SANS = "/System/Library/Fonts/Avenir Next.ttc"
SUB_FONT_MAC = "/System/Library/Fonts/AppleSDGothicNeo.ttc"

# Exact stream parameters shared by Intro, Transitions, Episode Bodies, Direct Chains, Ending
VIDEO_ENCODE_FLAGS = [
    "-c:v", "libx264",
    "-profile:v", "high",
    "-level:v", "4.1",
    "-preset", "medium",
    "-crf", "18",
    "-pix_fmt", "yuv420p",
    "-r", str(FPS),
    "-g", "60",
    "-video_track_timescale", "15360",
    "-colorspace", "bt709",
    "-color_trc", "bt709",
    "-color_primaries", "bt709",
    "-color_range", "tv",
]

AUDIO_ENCODE_FLAGS = [
    "-c:a", "aac",
    "-b:a", "192k",
    "-ar", "48000",
    "-ac", "2",
]


# ---------------------------------------------------------------------------
# Intro Cast & Ending Highlight Montage (verified 16:9 sync_frames)
# ---------------------------------------------------------------------------

INTRO_CHARACTERS: List[Dict[str, str]] = [
    {
        "name": "KADAN",
        "role": "The Star-Breathing Swordsman",
        "image": "output/studio_anime/snshero_ep38_en/sync_frames/sync02.jpg",
    },
    {
        "name": "SILIA",
        "role": "Heir of the Whispering Wind",
        "image": "output/studio_anime/snshero_ep08_en/sync_frames/sync09.jpg",
    },
    {
        "name": "IGNIS",
        "role": "Commander of the White Flame",
        "image": "output/studio_anime/snshero_ep08_en/sync_frames/sync18.jpg",
    },
    {
        "name": "RONDOL",
        "role": "Captain of the Breeze Wing",
        "image": "output/studio_anime/snshero_ep14_en/sync_frames/sync03.jpg",
    },
    {
        "name": "GRIMRI",
        "role": "Master Forgemaster of the Six",
        "image": "output/studio_anime/snshero_ep22_en/sync_frames/sync05.jpg",
    },
    {
        "name": "GAWAIN",
        "role": "Sentinel of the Six Masters",
        "image": "output/studio_anime/snshero_ep02_en/sync_frames/sync13.jpg",
    },
    {
        "name": "AILA",
        "role": "Shadow Archer of the Frontier",
        "image": "output/studio_anime/snshero_ep02_en/sync_frames/sync04.jpg",
    },
    {
        "name": "ALEKSANDAR",
        "role": "The Silver Dagger's Vow",
        "image": "output/studio_anime/snshero_ep01_en/sync_frames/sync08.jpg",
    },
    {
        "name": "VALIAN",
        "role": "Spear of the Northern Oath",
        "image": "output/studio_anime/snshero_ep01_en/sync_frames/sync03.jpg",
    },
    {
        "name": "HERCUL",
        "role": "Pilgrim of the Fallen Paladins",
        "image": "output/studio_anime/snshero_ep01_en/sync_frames/sync04.jpg",
    },
    {
        "name": "LEONAR",
        "role": "Master of the Jade Staff",
        "image": "output/studio_anime/snshero_ep13_en/sync_frames/sync04.jpg",
    },
    {
        "name": "LUCIAN",
        "role": "High Chancellor of the Nine Shadows",
        "image": "output/studio_anime/snshero_ep10_en/sync_frames/sync01.jpg",
    },
]

ENDING_MONTAGE: List[Dict[str, str]] = [
    {
        "caption": "Aleksandar — The Silver Dagger's Vow",
        "image": "output/studio_anime/snshero_ep01_en/sync_frames/sync08.jpg",
    },
    {
        "caption": "Elwin — Mother of the Northern Frontier",
        "image": "output/studio_anime/snshero_ep01_en/sync_frames/sync19.jpg",
    },
    {
        "caption": "A Childhood Forged in Winter Snow",
        "image": "output/studio_anime/snshero_ep04_en/sync_frames/sync03.jpg",
    },
    {
        "caption": "King Fenrir — Sovereign of the Northern Steppe",
        "image": "output/studio_anime/snshero_ep07_en/sync_frames/sync14.jpg",
    },
    {
        "caption": "Ysela — A Mother's Unbroken Prayer",
        "image": "output/studio_anime/snshero_ep10_en/sync_frames/sync16.jpg",
    },
    {
        "caption": "Balian & Ignis — Fire Tempered in Chains",
        "image": "output/studio_anime/snshero_ep11_en/sync_frames/sync07.jpg",
    },
    {
        "caption": "Leonar — Guardian of the Ancient Sanctum",
        "image": "output/studio_anime/snshero_ep13_en/sync_frames/sync08.jpg",
    },
    {
        "caption": "Rondol — Captain of the Breeze Wing",
        "image": "output/studio_anime/snshero_ep17_en/sync_frames/sync05.jpg",
    },
    {
        "caption": "Ignis — A Promise Kept Beneath Polaris",
        "image": "output/studio_anime/snshero_ep27_en/sync_frames/sync09.jpg",
    },
    {
        "caption": "Silia — The Wind That Refused a Crown",
        "image": "output/studio_anime/snshero_ep29_en/sync_frames/sync05.jpg",
    },
    {
        "caption": "The Six Masters — Pillars of the Realm",
        "image": "output/studio_anime/snshero_ep34_en/sync_frames/sync08.jpg",
    },
    {
        "caption": "Kadan — The Shield That Guards Every Dawn",
        "image": "output/studio_anime/snshero_ep09_en/sync_frames/sync04.jpg",
    },
    {
        "caption": "Returning Home to the Elwin Valley",
        "image": "output/studio_anime/snshero_ep40_en/sync_frames/sync11.jpg",
    },
    {
        "caption": "Kadan & Silia — A World Worth Protecting",
        "image": "output/studio_anime/snshero_ep40_en/sync_frames/sync19.jpg",
    },
]


# ---------------------------------------------------------------------------
# Context-Aware Episode Transitions (EP01..EP40 setting/location analysis)
#   kind: "location" | "time" | "direct"
# ---------------------------------------------------------------------------

EPISODE_TRANSITIONS: Dict[int, Dict[str, str]] = {
    1:  {"kind": "location", "eyebrow": "PROLOGUE · LOCATION", "title": "Elwin Village · Northern Frontier", "subtitle": "Beneath the Lighthaven Mountains"},
    2:  {"kind": "location", "eyebrow": "AFTER THE BLIZZARD", "title": "Ruins of Elwin Village", "subtitle": ""},
    3:  {"kind": "location", "eyebrow": "LOCATION", "title": "Mistfall Cliff", "subtitle": "Gateway to the Northern Wastes"},
    4:  {"kind": "location", "eyebrow": "SIX WINTERS LATER", "title": "Northern Wildlands · Snow-Swept Tundra", "subtitle": ""},
    5:  {"kind": "location", "eyebrow": "YEARS LATER", "title": "Basalt Canyon · Northern Wildlands", "subtitle": ""},
    6:  {"kind": "location", "eyebrow": "THREE YEARS LATER", "title": "Glacial Ice Cliffs · Northern Wildlands", "subtitle": ""},
    7:  {"kind": "location", "eyebrow": "THREE YEARS LATER", "title": "Abandoned Cobalt Mine", "subtitle": "Northern Steppe Frontier"},
    8:  {"kind": "location", "eyebrow": "JOURNEYING SOUTH", "title": "Pegasus Valley · Frontier Market Town", "subtitle": ""},
    9:  {"kind": "location", "eyebrow": "LOCATION", "title": "Lighthaven Citadel · Dueling Arena", "subtitle": ""},
    10: {"kind": "location", "eyebrow": "LOCATION", "title": "The Red Glass Palace · Lighthaven", "subtitle": ""},
    11: {"kind": "location", "eyebrow": "LOCATION", "title": "Subterranean Prison No. 7", "subtitle": "Beneath Lighthaven"},
    12: {"kind": "location", "eyebrow": "LOCATION", "title": "Moss-Draped Oak Sanctuary", "subtitle": "Beyond the Imperial Siege"},
    13: {"kind": "location", "eyebrow": "HEADING EAST", "title": "Coastal Cedar Forest Trail", "subtitle": "Toward Mist Lake"},
    14: {"kind": "location", "eyebrow": "LOCATION", "title": "Mist Lake", "subtitle": "The Seventy-Two Sunken Monoliths"},
    15: {"kind": "time",     "title": "Later that night..."},
    16: {"kind": "time",     "title": "The following night..."},
    17: {"kind": "location", "eyebrow": "SETTING SAIL EAST", "title": "Aboard the Flagship Breeze Wing", "subtitle": "Toward Whispering Wind Island"},
    18: {"kind": "location", "eyebrow": "LOCATION", "title": "The Black Sanctum", "subtitle": "Beneath Razor Reef"},
    19: {"kind": "location", "eyebrow": "LOCATION", "title": "The Sky Altar", "subtitle": "Summit of Whispering Wind Island"},
    20: {"kind": "direct"},
    21: {"kind": "location", "eyebrow": "ACROSS THE SEA", "title": "Scorched Sevenbridge Harbor", "subtitle": ""},
    22: {"kind": "location", "eyebrow": "LOCATION", "title": "Siren Strait", "subtitle": ""},
    23: {"kind": "location", "eyebrow": "LOCATION", "title": "Dragon's Horn Range · Dragon Cave", "subtitle": ""},
    24: {"kind": "direct"},
    25: {"kind": "location", "eyebrow": "RETURN TO THE CAPITAL", "title": "Grand Cathedral of Lighthaven", "subtitle": ""},
    26: {"kind": "location", "eyebrow": "LOCATION", "title": "Sun Gate · Elwin Inner Palace", "subtitle": ""},
    27: {"kind": "time",     "title": "A little later..."},
    28: {"kind": "location", "eyebrow": "AT MIDNIGHT", "title": "The Jade Council Chamber", "subtitle": "Lighthaven Citadel"},
    29: {"kind": "location", "eyebrow": "AT ASHEN DAWN", "title": "Lighthaven Plaza", "subtitle": ""},
    30: {"kind": "location", "eyebrow": "INTO THE NORTHERN WASTES", "title": "Four Gates Fortress", "subtitle": ""},
    31: {"kind": "location", "eyebrow": "LOCATION", "title": "The Quicksand River", "subtitle": "Before the Black Marsh"},
    32: {"kind": "location", "eyebrow": "LOCATION", "title": "Whispering Willow Grove", "subtitle": "Inside the Black Marsh"},
    33: {"kind": "location", "eyebrow": "LOCATION", "title": "The Black Citadel", "subtitle": "Heart of the Black Marsh"},
    34: {"kind": "direct"},
    35: {"kind": "location", "eyebrow": "LOCATION", "title": "Fog Corridor of Illusion", "subtitle": "High Above the Black Citadel"},
    36: {"kind": "location", "eyebrow": "LOCATION", "title": "The Starlight Archive", "subtitle": "Summit of the Black Citadel"},
    37: {"kind": "location", "eyebrow": "BELOW THE CITADEL", "title": "Plains of the Black Citadel", "subtitle": ""},
    38: {"kind": "direct"},
    39: {"kind": "time",     "title": "At daybreak..."},
    40: {"kind": "location", "eyebrow": "ONE MONTH LATER", "title": "Imperial Capital of Lighthaven", "subtitle": "Springtime Festival"},
}

EP01_CUT00_FALLBACK_SUB = [
    "At Lighthaven's frozen edge, winter swallowed Elwin Village,",
    "and dark rumors of Shadow Realm riders crossed the ice.",
]


# ---------------------------------------------------------------------------
# Subprocess & Probe Helpers
# ---------------------------------------------------------------------------

def run_cmd(cmd: List[str], capture: bool = False, check: bool = True) -> subprocess.CompletedProcess:
    if capture:
        return subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=check)
    return subprocess.run(cmd, check=check)


def probe_media(path: Path) -> Dict[str, Any]:
    out = run_cmd(
        ["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(path)],
        capture=True,
        check=True,
    ).stdout
    return json.loads(out)


def get_duration(path: Path) -> float:
    return float(probe_media(path)["format"]["duration"])


def fmt_hms(sec: float) -> str:
    s_total = max(0, int(sec))
    h = s_total // 3600
    m = (s_total % 3600) // 60
    s = s_total % 60
    return f"{h:02d}:{m:02d}:{s:02d}"


def ep_dir(ep: int) -> Path:
    return STUDIO_DIR / f"snshero_ep{ep:02d}_en"


def clean_ep_path(ep: int) -> Path:
    return WORK_DIR / "clean_eps" / f"clean_ep{ep:02d}.mp4"


# ---------------------------------------------------------------------------
# Pillow Typography & Card Renderers (1920x1080)
# ---------------------------------------------------------------------------

def load_font(path: str, size: int, index: int = 0) -> ImageFont.FreeTypeFont:
    try:
        return ImageFont.truetype(path, size=size, index=index)
    except Exception:
        return ImageFont.load_default()


def draw_centered_text(
    draw: ImageDraw.ImageDraw,
    y: int,
    text: str,
    font: ImageFont.FreeTypeFont,
    fill: Tuple[int, int, int, int],
    tracking: int = 0,
    canvas_w: int = WIDTH,
) -> int:
    if tracking <= 0:
        bbox = draw.textbbox((0, 0), text, font=font)
        tw = bbox[2] - bbox[0]
        th = bbox[3] - bbox[1]
        x = (canvas_w - tw) // 2 - bbox[0]
        draw.text((x, y), text, font=font, fill=fill)
        return th
    widths = []
    max_h = 0
    for ch in text:
        bb = draw.textbbox((0, 0), ch, font=font)
        widths.append((ch, bb[2] - bb[0]))
        max_h = max(max_h, bb[3] - bb[1])
    total_w = sum(w for _, w in widths) + tracking * max(0, len(widths) - 1)
    cx = (canvas_w - total_w) // 2
    for ch, w in widths:
        draw.text((cx, y), ch, font=font, fill=fill)
        cx += w + tracking
    return max_h


def render_brand_card(
    out_png: Path,
    title: str,
    subtitle: str,
    footer_lines: List[str],
    include_logo: bool = True,
) -> None:
    """Render an atmospheric dark slate card (1920x1080) with EN logo, gold border, and crisp serif typography."""
    img = Image.new("RGBA", (WIDTH, HEIGHT), (8, 10, 16, 255))
    glow = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse((360, 120, 1560, 930), fill=(36, 42, 64, 115))
    glow = glow.filter(ImageFilter.GaussianBlur(135))
    img = Image.alpha_composite(img, glow)

    draw = ImageDraw.Draw(img)
    draw.rectangle((63, 51, WIDTH - 63, HEIGHT - 51), outline=(186, 152, 78, 75), width=2)
    draw.rectangle((75, 63, WIDTH - 75, HEIGHT - 63), outline=(186, 152, 78, 38), width=1)

    if include_logo and LOGO_EN_PATH.is_file():
        logo = Image.open(LOGO_EN_PATH).convert("RGBA")
        target_w = 500
        target_h = int(logo.height * (target_w / logo.width))
        logo = logo.resize((target_w, target_h), Image.LANCZOS)
        img.paste(logo, ((WIDTH - target_w) // 2, 124), logo)
        y_cursor = 124 + target_h + 40
    else:
        y_cursor = 350

    f_title = load_font(FONT_BASKERVILLE, 68, index=1)
    f_sub = load_font(FONT_SERIF_ITALIC, 36)
    f_foot = load_font(FONT_SANS, 27, index=0)

    draw_centered_text(draw, y_cursor, title, f_title, (245, 236, 214, 255), tracking=6)
    y_cursor += 96

    draw.line((WIDTH // 2 - 225, y_cursor, WIDTH // 2 + 225, y_cursor), fill=(212, 175, 55, 195), width=3)
    y_cursor += 36

    if subtitle:
        draw_centered_text(draw, y_cursor, subtitle, f_sub, (214, 200, 170, 235), tracking=2)
        y_cursor += 68

    y_foot = HEIGHT - 172 if len(footer_lines) <= 2 else HEIGHT - 205
    for line in footer_lines:
        draw_centered_text(draw, y_foot, line, f_foot, (176, 182, 196, 225), tracking=1)
        y_foot += 42

    img.convert("RGB").save(out_png, quality=95)


def render_character_overlay_png(out_png: Path, name: str, role: str, index_num: int, total_num: int) -> None:
    """Render 1920x1080 transparent RGBA lower-third vignette + sharp serif character name & role."""
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    for dy in range(375):
        alpha = int(225 * (dy / 374.0) ** 1.45)
        y = HEIGHT - 375 + dy
        draw.line((0, y, WIDTH, y), fill=(6, 8, 13, alpha))

    for dy in range(105):
        alpha = int(120 * (1.0 - dy / 104.0))
        draw.line((0, dy, WIDTH, dy), fill=(6, 8, 13, alpha))

    f_eyebrow = load_font(FONT_SANS, 23, index=0)
    f_name = load_font(FONT_BASKERVILLE, 80, index=1)
    f_role = load_font(FONT_SERIF_ITALIC, 38)

    eyebrow = f"CHARACTER  {index_num:02d} / {total_num:02d}"
    draw.text((114, HEIGHT - 252), eyebrow, font=f_eyebrow, fill=(212, 175, 55, 225))
    draw.text((110, HEIGHT - 216), name, font=f_name, fill=(250, 245, 232, 255))
    draw.line((114, HEIGHT - 122, 520, HEIGHT - 122), fill=(212, 175, 55, 205), width=3)
    draw.text((114, HEIGHT - 104), role, font=f_role, fill=(216, 212, 200, 245))

    overlay.save(out_png)


def render_montage_overlay_png(out_png: Path, caption: str) -> None:
    """Render 1920x1080 transparent RGBA bottom vignette + poetic epilogue caption."""
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    for dy in range(285):
        alpha = int(215 * (dy / 284.0) ** 1.5)
        y = HEIGHT - 285 + dy
        draw.line((0, y, WIDTH, y), fill=(6, 8, 13, alpha))

    f_cap = load_font(FONT_SERIF_ITALIC, 40)
    draw.line((WIDTH // 2 - 180, HEIGHT - 142, WIDTH // 2 + 180, HEIGHT - 142), fill=(212, 175, 55, 165), width=2)
    draw_centered_text(draw, HEIGHT - 120, caption, f_cap, (242, 234, 216, 245), tracking=1)
    overlay.save(out_png)


def render_transition_card_png(
    out_png: Path,
    kind: str,
    title: str,
    eyebrow: str = "",
    subtitle: str = "",
) -> None:
    """Render pure-black 1920x1080 interstitial title card for location change or time passage."""
    img = Image.new("RGB", (WIDTH, HEIGHT), (0, 0, 0))
    draw = ImageDraw.Draw(img)

    if kind == "time":
        f_time = load_font(FONT_SERIF_ITALIC, 66)
        draw_centered_text(draw, HEIGHT // 2 - 42, title, f_time, (236, 230, 214, 255), tracking=2)
    else:
        f_eye = load_font(FONT_SANS, 27, index=0)
        f_title = load_font(FONT_BASKERVILLE, 68, index=1)
        f_sub = load_font(FONT_SERIF_ITALIC, 38)

        center_y = HEIGHT // 2 - 50
        if eyebrow:
            draw_centered_text(draw, center_y - 70, eyebrow, f_eye, (212, 175, 55, 225), tracking=6)
        draw.line((WIDTH // 2 - 210, center_y - 20, WIDTH // 2 + 210, center_y - 20), fill=(212, 175, 55, 180), width=2)
        draw_centered_text(draw, center_y + 8, title, f_title, (248, 242, 226, 255), tracking=3)
        if subtitle:
            draw_centered_text(draw, center_y + 102, subtitle, f_sub, (186, 182, 172, 225), tracking=2)

    img.save(out_png, quality=95)


def render_cut_subtitle_png(
    out_png: Path,
    speaker: str,
    spk_color_hex: str,
    lines: List[str],
) -> None:
    """Render clean 1920x1080 subtitle PNG matching flow-drama-video's render_overlays.py aesthetic."""
    img = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    f_spk = load_font(SUB_FONT_MAC, 23, index=4)
    f_txt = load_font(SUB_FONT_MAC, 38, index=6)

    h = spk_color_hex.lstrip("#")
    spk_col = (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255) if len(h) == 6 else (203, 213, 225, 255)

    def _tsize(d: ImageDraw.ImageDraw, t: str, f: ImageFont.FreeTypeFont) -> Tuple[int, int]:
        bb = d.textbbox((0, 0), t, font=f)
        return bb[2] - bb[0], bb[3] - bb[1]

    def _draw_shadow(base_img: Image.Image, pos: Tuple[int, int], text: str, font: ImageFont.FreeTypeFont,
                     fill=(255, 255, 255, 255), shadow_alpha=150, blur=4, offset=(0, 2)) -> Image.Image:
        sh = Image.new("RGBA", base_img.size, (0, 0, 0, 0))
        ImageDraw.Draw(sh).text((pos[0] + offset[0], pos[1] + offset[1]), text, font=font, fill=(0, 0, 0, shadow_alpha))
        sh = sh.filter(ImageFilter.GaussianBlur(blur))
        out = Image.alpha_composite(base_img, sh)
        fg = Image.new("RGBA", base_img.size, (0, 0, 0, 0))
        ImageDraw.Draw(fg).text(pos, text, font=font, fill=fill)
        return Image.alpha_composite(out, fg)

    dummy = ImageDraw.Draw(img)
    sw, sh = _tsize(dummy, speaker, f_spk)
    line_metrics = [_tsize(dummy, ln, f_txt) for ln in lines]
    max_tw = max(w for w, _ in line_metrics)
    line_gap = 12
    total_th = sum(hh for _, hh in line_metrics) + line_gap * (len(lines) - 1)

    scrim = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    sd = ImageDraw.Draw(scrim)
    for y in range(820, HEIGHT):
        ratio = (y - 820) / (HEIGHT - 820)
        sd.line([(0, y), (WIDTH, y)], fill=(6, 9, 8, int(140 * (ratio ** 1.5))))
    img = Image.alpha_composite(img, scrim)

    pad_x, pad_y = 32, 16
    pill_w = max(max_tw, sw) + pad_x * 2
    pill_h = total_th + pad_y * 2
    by2 = HEIGHT - 50
    by1 = by2 - pill_h
    bx1 = (WIDTH - pill_w) // 2
    bx2 = bx1 + pill_w

    pill = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    pd = ImageDraw.Draw(pill)
    pd.rounded_rectangle([(bx1, by1), (bx2, by2)], radius=14, fill=(10, 14, 13, 168))

    sp_pad_x, sp_pad_y = 16, 6
    sp_w, sp_h = sw + sp_pad_x * 2, sh + sp_pad_y * 2
    sp_x1, sp_y2 = (WIDTH - sp_w) // 2, by1 - 8
    sp_y1 = sp_y2 - sp_h
    pd.rounded_rectangle([(sp_x1, sp_y1), (sp_x1 + sp_w, sp_y2)], radius=8, fill=(10, 14, 13, 185))
    img = Image.alpha_composite(img, pill)

    img = _draw_shadow(img, ((WIDTH - sw) // 2, sp_y1 + sp_pad_y - 2), speaker, f_spk, fill=spk_col, shadow_alpha=90, blur=2, offset=(0, 1))
    ty = by1 + pad_y - 3
    for i, ln in enumerate(lines):
        lw, lh = line_metrics[i]
        img = _draw_shadow(img, ((WIDTH - lw) // 2, ty), ln, f_txt, shadow_alpha=150, blur=4, offset=(0, 2))
        ty += lh + line_gap

    img.save(out_png)


# ---------------------------------------------------------------------------
# Audio BGM Loudnorm & Sequence Video Builder (Intro / Ending)
# ---------------------------------------------------------------------------

def prepare_normalized_bgm(src_bgm: Path, target_duration: float, fade_in: float, fade_out: float, out_wav: Path) -> None:
    """Trim project BGM to exact duration, fade in/out, and two-pass loudnorm to -16 LUFS."""
    if not src_bgm.is_file():
        raise FileNotFoundError(f"Missing BGM source: {src_bgm}")

    src_dur = get_duration(src_bgm)
    raw_wav = out_wav.with_suffix(".raw.wav")
    fade_out_st = max(0.5, target_duration - fade_out)

    # Loop only if strictly shorter than target_duration (ep01=189.6s, ep40=51.5s so neither needs looping)
    in_flags = ["-stream_loop", "-1"] if src_dur < target_duration + 0.5 else []
    run_cmd(
        [
            "ffmpeg", "-y", "-v", "error",
            *in_flags, "-i", str(src_bgm),
            "-t", f"{target_duration:.4f}",
            "-af", f"aformat=sample_rates=48000:channel_layouts=stereo,afade=t=in:st=0:d={fade_in:.2f},afade=t=out:st={fade_out_st:.3f}:d={fade_out:.2f}",
            "-c:a", "pcm_s16le", "-ar", "48000", "-ac", "2",
            str(raw_wav),
        ],
        check=True,
    )

    m_res = run_cmd(
        ["ffmpeg", "-y", "-i", str(raw_wav), "-af", "loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-"],
        capture=True,
        check=False,
    )
    ln_filter = "loudnorm=I=-16:TP=-1.5:LRA=11"
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", m_res.stderr, re.DOTALL)
    if m:
        try:
            st = json.loads(m.group(0))
            if st.get("input_i") not in (None, "-inf", "inf"):
                ln_filter = (
                    f"loudnorm=I=-16:TP=-1.5:LRA=11:linear=true:"
                    f"measured_I={st['input_i']}:measured_TP={st['input_tp']}:"
                    f"measured_LRA={st['input_lra']}:measured_thresh={st['input_thresh']}:"
                    f"offset={st['target_offset']}"
                )
        except Exception:
            pass

    run_cmd(
        [
            "ffmpeg", "-y", "-v", "error",
            "-i", str(raw_wav),
            "-af", f"{ln_filter},afade=t=in:st=0:d={fade_in:.2f},afade=t=out:st={fade_out_st:.3f}:d={fade_out:.2f}",
            "-c:a", "pcm_s16le", "-ar", "48000", "-ac", "2",
            str(out_wav),
        ],
        check=True,
    )
    raw_wav.unlink(missing_ok=True)


def build_sequence_video(
    items: List[Dict[str, Any]],
    bgm_src: Path,
    out_mp4: Path,
    seq_work: Path,
    fade_in_start: float = 0.8,
    fade_out_end: float = 1.2,
) -> float:
    """Build crossfaded sequence (Intro or Ending) at 1920x1080 30fps with Ken Burns & copyright-safe BGM."""
    seq_work.mkdir(parents=True, exist_ok=True)
    silent_video = seq_work / "video_only.mp4"
    clip_paths: List[Path] = []

    for idx, item in enumerate(items):
        dur = float(item["duration"])
        frames = int(round(dur * FPS))
        cpath = seq_work / f"slide_{idx:02d}.mp4"
        if item["type"] == "card":
            cmd = [
                "ffmpeg", "-y", "-v", "error",
                "-loop", "1", "-framerate", str(FPS), "-i", str(item["card_png"]),
                "-t", f"{dur:.4f}",
                "-vf", f"scale={WIDTH}:{HEIGHT},fps={FPS},setsar=1,format=yuv420p",
                "-c:v", "libx264", "-preset", "fast", "-crf", "16", "-pix_fmt", "yuv420p",
                str(cpath),
            ]
        else:
            zoom_dir = "in" if idx % 2 == 0 else "out"
            if zoom_dir == "in":
                z_expr = f"1.0+0.055*on/{max(1, frames - 1)}"
            else:
                z_expr = f"1.055-0.055*on/{max(1, frames - 1)}"
            fc = (
                f"[0:v]scale=2560:1440:force_original_aspect_ratio=increase,crop=2560:1440,"
                f"zoompan=z='{z_expr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={WIDTH}x{HEIGHT}:fps={FPS}[bg];"
                f"[bg][1:v]overlay=0:0:shortest=1,setsar=1,format=yuv420p[v]"
            )
            cmd = [
                "ffmpeg", "-y", "-v", "error",
                "-i", str(item["art_path"]),
                "-loop", "1", "-framerate", str(FPS), "-i", str(item["overlay_png"]),
                "-filter_complex", fc,
                "-map", "[v]",
                "-t", f"{dur:.4f}",
                "-c:v", "libx264", "-preset", "fast", "-crf", "16", "-pix_fmt", "yuv420p",
                str(cpath),
            ]
        run_cmd(cmd, check=True)
        clip_paths.append(cpath)

    durs = [get_duration(p) for p in clip_paths]
    cmd = ["ffmpeg", "-y", "-v", "error"]
    for p in clip_paths:
        cmd.extend(["-i", str(p)])

    fc_parts = []
    cur_dur = durs[0]
    prev_lbl = "[0:v]"
    for i in range(1, len(clip_paths)):
        offset = max(0.0, cur_dur - XFADE_SEC)
        out_lbl = f"[vx{i}]" if i < len(clip_paths) - 1 else "[vx_all]"
        fc_parts.append(
            f"{prev_lbl}[{i}:v]xfade=transition=fade:duration={XFADE_SEC:.4f}:offset={offset:.4f}{out_lbl}"
        )
        cur_dur = offset + durs[i]
        prev_lbl = out_lbl

    fade_out_st = max(0.5, cur_dur - fade_out_end)
    fc_parts.append(
        f"{prev_lbl}fade=t=in:st=0:d={fade_in_start:.2f},fade=t=out:st={fade_out_st:.4f}:d={fade_out_end:.2f},setsar=1,format=yuv420p[vout]"
    )

    cmd.extend([
        "-filter_complex", ";".join(fc_parts),
        "-map", "[vout]",
        "-r", str(FPS),
        "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p",
        str(silent_video),
    ])
    run_cmd(cmd, check=True)

    actual_v_dur = get_duration(silent_video)
    bgm_wav = seq_work / "bgm_norm.wav"
    prepare_normalized_bgm(bgm_src, actual_v_dur, fade_in=1.2, fade_out=2.2, out_wav=bgm_wav)

    run_cmd(
        [
            "ffmpeg", "-y", "-v", "error",
            "-i", str(silent_video),
            "-i", str(bgm_wav),
            "-map", "0:v:0", "-map", "1:a:0",
            *VIDEO_ENCODE_FLAGS,
            *AUDIO_ENCODE_FLAGS,
            "-shortest",
            "-movflags", "+faststart",
            str(out_mp4),
        ],
        check=True,
    )
    return get_duration(out_mp4)


def build_intro(out_mp4: Path, force: bool = False) -> float:
    if out_mp4.is_file() and not force:
        return get_duration(out_mp4)

    print("[1/5] Building Intro sequence (bgm_ep01.mp3 + 12 characters + license card)...")
    seq_work = WORK_DIR / "intro"
    seq_work.mkdir(parents=True, exist_ok=True)

    items: List[Dict[str, Any]] = []
    opening_png = seq_work / "card_opening.png"
    render_brand_card(
        opening_png,
        title="KADAN'S JOURNEY",
        subtitle="Full-Length Feature Animation · Episodes 1–40",
        footer_lines=["An Original Fantasy Saga from Elwin Village to the Black Citadel"],
        include_logo=True,
    )
    items.append({"type": "card", "card_png": opening_png, "duration": 4.2})

    total_chars = len(INTRO_CHARACTERS)
    for idx, ch in enumerate(INTRO_CHARACTERS, start=1):
        art_p = REPO_ROOT / ch["image"]
        if not art_p.is_file():
            raise FileNotFoundError(f"Missing intro character frame: {art_p}")
        ov_png = seq_work / f"overlay_char_{idx:02d}.png"
        render_character_overlay_png(ov_png, ch["name"], ch["role"], idx, total_chars)
        items.append({"type": "kenburns", "art_path": art_p, "overlay_png": ov_png, "duration": 3.4})

    lic_png = seq_work / "card_intro_license.png"
    render_brand_card(
        lic_png,
        title="PRODUCED BY SNSHERO.COM",
        subtitle="Original Story, World & Animation",
        footer_lines=[
            "© SNSHero.com. All Rights Reserved.",
            "Official SNSHero Original Intellectual Property & Animation License · https://SNSHero.com",
        ],
        include_logo=True,
    )
    items.append({"type": "card", "card_png": lic_png, "duration": 4.5})

    dur = build_sequence_video(items, INTRO_BGM_PATH, out_mp4, seq_work, fade_in_start=0.8, fade_out_end=1.0)
    print(f"      Intro ready: {dur:.2f}s -> {out_mp4.name}")
    return dur


def build_ending(out_mp4: Path, force: bool = False) -> float:
    if out_mp4.is_file() and not force:
        return get_duration(out_mp4)

    print("[4/5] Building Ending sequence (bgm_ep40.mp3 + 14 highlight cuts + license card)...")
    seq_work = WORK_DIR / "ending"
    seq_work.mkdir(parents=True, exist_ok=True)

    items: List[Dict[str, Any]] = []
    epilogue_png = seq_work / "card_epilogue.png"
    render_brand_card(
        epilogue_png,
        title="THE END",
        subtitle="The Journey of Kadan & Silia · Episodes 1–40",
        footer_lines=["Thank You for Watching"],
        include_logo=False,
    )
    items.append({"type": "card", "card_png": epilogue_png, "duration": 3.4})

    for idx, m in enumerate(ENDING_MONTAGE, start=1):
        art_p = REPO_ROOT / m["image"]
        if not art_p.is_file():
            raise FileNotFoundError(f"Missing ending montage frame: {art_p}")
        ov_png = seq_work / f"overlay_montage_{idx:02d}.png"
        render_montage_overlay_png(ov_png, m["caption"])
        items.append({"type": "kenburns", "art_path": art_p, "overlay_png": ov_png, "duration": 3.1})

    lic_png = seq_work / "card_ending_license.png"
    render_brand_card(
        lic_png,
        title="PRODUCED BY SNSHERO.COM",
        subtitle="© SNSHero.com. All Rights Reserved.",
        footer_lines=[
            "Original Story, Characters & Feature Animation Exclusively Licensed by SNSHero.com",
            "Play & Explore the Full Universe at https://SNSHero.com",
        ],
        include_logo=True,
    )
    items.append({"type": "card", "card_png": lic_png, "duration": 5.0})

    dur = build_sequence_video(items, ENDING_BGM_PATH, out_mp4, seq_work, fade_in_start=0.9, fade_out_end=1.4)
    print(f"      Ending ready: {dur:.2f}s -> {out_mp4.name}")
    return dur


# ---------------------------------------------------------------------------
# Clean Episode Body Re-Assembly (No Episode Opening/Ending Cards)
# ---------------------------------------------------------------------------

def build_clean_episode(ep: int, force: bool = False) -> Tuple[int, float, str]:
    """
    Assemble episode body from snshero_ep{N}_en/clips_sync + overlays + bgm_ep{N}.mp3
    WITHOUT ov_title.png and WITHOUT ov_ending.png / ending blur.
    """
    out_mp4 = clean_ep_path(ep)
    d = ep_dir(ep)
    cfg = json.loads((d / "project.json").read_text(encoding="utf-8"))
    ep_title = cfg.get("opening", {}).get("subtitle", f"Episode {ep}")

    if out_mp4.is_file() and not force:
        return ep, get_duration(out_mp4), ep_title

    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    sync_dir = d / "clips_sync"
    ov_dir = d / "overlays"
    meta = json.loads((d / "sync_meta.json").read_text(encoding="utf-8"))
    bgm_path = d / f"bgm_ep{ep:02d}.mp3"
    bgm_volume = float(cfg.get("bgm_volume", 0.05))
    speech_speed = float(cfg.get("speech_speed", 1.12))

    char_colors = {c["name"]: c.get("color", "#CBD5E1") for c in cfg.get("characters", [])}

    cuts = []
    t_cursor = 0.0
    sub_idx = 1

    # Check if episode overlays start at ov_sub_01 or ov_sub_02
    has_ov_sub_01 = (ov_dir / "ov_sub_01.png").is_file()

    for idx_c, raw_c in enumerate(cfg["cuts"]):
        entry = dict(raw_c)
        clip_name = entry["clip"]
        m = meta[clip_name]
        clip_dur = m["dur"]
        sp_end = min(clip_dur - 0.05, m["speech_end"])
        speed = float(entry.get("speed", speech_speed))
        src_dur = round(min(clip_dur - 0.05, sp_end + 0.45), 3)
        out_dur = round(src_dur / speed, 3)

        # Strip ov_title.png & ov_ending.png; assign clean subtitle overlay
        ov_path: Optional[Path] = None
        if entry.get("is_intro"):
            sub_lines = entry.get("subtitle_lines") or (EP01_CUT00_FALLBACK_SUB if ep == 1 else [])
            if sub_lines:
                if has_ov_sub_01 and entry.get("subtitle_lines"):
                    ov_path = ov_dir / "ov_sub_01.png"
                else:
                    custom_ov = WORK_DIR / "cut00_overlays" / f"ep{ep:02d}_cut00_sub.png"
                    custom_ov.parent.mkdir(parents=True, exist_ok=True)
                    spk = entry.get("speaker", "Narrator")
                    render_cut_subtitle_png(custom_ov, spk, char_colors.get(spk, "#CBD5E1"), sub_lines)
                    ov_path = custom_ov
            if entry.get("subtitle_lines"):
                sub_idx += 1
        else:
            if entry.get("subtitle_lines"):
                cand = ov_dir / f"ov_sub_{sub_idx:02d}.png"
                if cand.is_file():
                    ov_path = cand
                else:
                    # Fallback render if named differently
                    custom_ov = WORK_DIR / "cut00_overlays" / f"ep{ep:02d}_cut{idx_c:02d}_sub.png"
                    custom_ov.parent.mkdir(parents=True, exist_ok=True)
                    spk = entry.get("speaker", "Narrator")
                    render_cut_subtitle_png(custom_ov, spk, char_colors.get(spk, "#CBD5E1"), entry["subtitle_lines"])
                    ov_path = custom_ov
                sub_idx += 1

        entry["clip_path"] = sync_dir / clip_name
        entry["ov_path"] = ov_path
        entry["speed"] = speed
        entry["src_dur"] = src_dur
        entry["dur"] = out_dur
        entry["t_start"] = round(t_cursor, 3)
        t_cursor += out_dur
        cuts.append(entry)

    total_dur = round(t_cursor, 3)

    inputs: List[str] = []
    for c in cuts:
        inputs.extend(["-i", str(c["clip_path"])])

    ov_idx_map: Dict[Path, int] = {}
    next_idx = len(cuts)
    for c in cuts:
        op = c["ov_path"]
        if op and op not in ov_idx_map:
            inputs.extend(["-i", str(op)])
            ov_idx_map[op] = next_idx
            next_idx += 1

    bgm_idx = next_idx
    inputs.extend(["-i", str(bgm_path)])

    filter_parts: List[str] = []
    concat_pairs: List[str] = []

    for i, c in enumerate(cuts):
        src_dur = c["src_dur"]
        dur = c["dur"]
        speed = c["speed"]

        filter_parts.append(
            f"[{i}:v]trim=start=0:duration={src_dur:.3f},setpts=(PTS-STARTPTS)/{speed:.4f},"
            f"fps={FPS},scale={WIDTH}:{HEIGHT}:force_original_aspect_ratio=increase:flags=lanczos,"
            f"crop={WIDTH}:{HEIGHT},setsar=1,format=yuv420p[vb{i}]"
        )
        cur_v = f"vb{i}"
        op = c["ov_path"]
        if op and op in ov_idx_map:
            ov_in = ov_idx_map[op]
            ov_s = 0.08
            ov_e = max(0.2, round(dur - 0.08, 2))
            next_v = f"vov{i}"
            filter_parts.append(
                f"[{cur_v}][{ov_in}:v]overlay=0:0:eof_action=repeat:enable='between(t,{ov_s:.2f},{ov_e:.2f})'[{next_v}]"
            )
            cur_v = next_v

        fade_out_st = max(0.2, round(dur - 0.08, 3))
        a_lbl = f"ab{i}"
        filter_parts.append(
            f"[{i}:a]atrim=start=0:duration={src_dur:.3f},asetpts=PTS-STARTPTS,"
            f"atempo={speed:.4f},aformat=sample_rates=48000:channel_layouts=stereo,"
            f"highpass=f=85,loudnorm=I=-16:TP=-1.5:LRA=11,"
            f"afade=t=in:st=0:d=0.04,afade=t=out:st={fade_out_st:.3f}:d=0.08[{a_lbl}]"
        )
        concat_pairs.append(f"[{cur_v}][{a_lbl}]")

    filter_parts.append(f"{''.join(concat_pairs)}concat=n={len(cuts)}:v=1:a=1[vout][adlg]")

    bgm_fade_out = max(1.0, round(total_dur - 2.4, 2))
    filter_parts.append("[adlg]asplit=2[adlg_mix][adlg_sc]")
    filter_parts.append(
        f"[{bgm_idx}:a]atrim=0:{total_dur:.3f},asetpts=PTS-STARTPTS,"
        f"aformat=sample_rates=48000:channel_layouts=stereo,"
        f"lowpass=f=4800,afade=t=in:st=0:d=1.0,afade=t=out:st={bgm_fade_out:.2f}:d=2.4,volume={bgm_volume}[bgm_raw]"
    )
    filter_parts.append(
        "[bgm_raw][adlg_sc]sidechaincompress=threshold=0.03:ratio=4:attack=25:release=350[bgm_duck]"
    )
    filter_parts.append(
        "[adlg_mix][bgm_duck]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.95[aout]"
    )

    cmd = [
        "ffmpeg", "-y", "-v", "error",
        *inputs,
        "-filter_complex", ";".join(filter_parts),
        "-map", "[vout]", "-map", "[aout]",
        *VIDEO_ENCODE_FLAGS,
        *AUDIO_ENCODE_FLAGS,
        "-movflags", "+faststart",
        str(out_mp4),
    ]
    run_cmd(cmd, check=True)
    return ep, get_duration(out_mp4), ep_title


# ---------------------------------------------------------------------------
# Transition Cards & Direct Crossfade Chains
# ---------------------------------------------------------------------------

def build_transition_clip(ep: int, spec: Dict[str, str], out_mp4: Path, force: bool = False) -> float:
    if out_mp4.is_file() and not force:
        return get_duration(out_mp4)

    tdir = WORK_DIR / "transitions"
    tdir.mkdir(parents=True, exist_ok=True)
    png_path = tdir / f"trans_ep{ep:02d}.png"
    kind = spec["kind"]
    dur = 2.8 if kind == "time" else 3.2
    render_transition_card_png(
        png_path,
        kind=kind,
        title=spec["title"],
        eyebrow=spec.get("eyebrow", ""),
        subtitle=spec.get("subtitle", ""),
    )
    fade_out_st = dur - 0.6
    vf = f"scale={WIDTH}:{HEIGHT},fps={FPS},setsar=1,fade=t=in:st=0:d=0.6,fade=t=out:st={fade_out_st:.2f}:d=0.6,format=yuv420p"
    run_cmd(
        [
            "ffmpeg", "-y", "-v", "error",
            "-loop", "1", "-framerate", str(FPS), "-i", str(png_path),
            "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000",
            "-t", f"{dur:.4f}",
            "-vf", vf,
            *VIDEO_ENCODE_FLAGS,
            *AUDIO_ENCODE_FLAGS,
            "-shortest",
            str(out_mp4),
        ],
        check=True,
    )
    return get_duration(out_mp4)


def build_direct_chain(eps: List[int], out_mp4: Path, force: bool = False) -> Tuple[float, List[Tuple[int, float, float]]]:
    raw_durs = [get_duration(clean_ep_path(ep)) for ep in eps]
    offsets: List[Tuple[int, float, float]] = []
    cur = 0.0
    for idx, ep in enumerate(eps):
        offsets.append((ep, cur, raw_durs[idx]))
        if idx < len(eps) - 1:
            cur += raw_durs[idx] - DIRECT_XFADE_SEC

    if out_mp4.is_file() and not force:
        return get_duration(out_mp4), offsets

    print(f"      Crossfading direct chain EP{' -> EP'.join(f'{e:02d}' for e in eps)}...")
    cmd = ["ffmpeg", "-y", "-v", "error"]
    for ep in eps:
        cmd.extend(["-i", str(clean_ep_path(ep))])

    fc_parts = []
    for i in range(len(eps)):
        fc_parts.append(f"[{i}:v]setpts=PTS-STARTPTS,setsar=1[v{i}]")
        fc_parts.append(f"[{i}:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,asetpts=PTS-STARTPTS[a{i}]")

    v_prev = "[v0]"
    a_prev = "[a0]"
    running_dur = raw_durs[0]
    for i in range(1, len(eps)):
        xf_off = max(0.0, running_dur - DIRECT_XFADE_SEC)
        v_out = f"[vx{i}]" if i < len(eps) - 1 else "[vout]"
        a_out = f"[ax{i}]" if i < len(eps) - 1 else "[aout]"
        fc_parts.append(f"{v_prev}[v{i}]xfade=transition=fade:duration={DIRECT_XFADE_SEC:.4f}:offset={xf_off:.4f}{v_out}")
        fc_parts.append(f"{a_prev}[a{i}]acrossfade=d={DIRECT_XFADE_SEC:.4f}:c1=tri:c2=tri{a_out}")
        running_dur = xf_off + raw_durs[i]
        v_prev = v_out
        a_prev = a_out

    cmd.extend([
        "-filter_complex", ";".join(fc_parts),
        "-map", "[vout]", "-map", "[aout]",
        *VIDEO_ENCODE_FLAGS,
        *AUDIO_ENCODE_FLAGS,
        "-movflags", "+faststart",
        str(out_mp4),
    ])
    run_cmd(cmd, check=True)
    return get_duration(out_mp4), offsets


# ---------------------------------------------------------------------------
# YouTube Thumbnail Generator (1280x720)
# ---------------------------------------------------------------------------

def generate_thumbnail(out_jpg: Path) -> None:
    hero_art = REPO_ROOT / "output/studio_anime/snshero_ep38_en/sync_frames/sync02.jpg"
    im = Image.open(hero_art).convert("RGBA").resize((1280, 720), Image.LANCZOS)

    # Strong left & bottom gradient scrim so typography pops cleanly against the golden shield
    scrim = Image.new("RGBA", (1280, 720), (0, 0, 0, 0))
    sd = ImageDraw.Draw(scrim)
    for x in range(820):
        a = int(235 * (1.0 - x / 820.0) ** 1.1)
        sd.line([(x, 0), (x, 720)], fill=(8, 10, 18, a))
    for y in range(480, 720):
        a = int(195 * ((y - 480) / 240.0))
        sd.line([(0, y), (1280, y)], fill=(8, 10, 18, a))
    im = Image.alpha_composite(im, scrim)

    if LOGO_EN_PATH.is_file():
        logo = Image.open(LOGO_EN_PATH).convert("RGBA")
        lw = 360
        lh = int(logo.height * (lw / logo.width))
        logo = logo.resize((lw, lh), Image.LANCZOS)
        im.paste(logo, (54, 48), logo)

    def _draw_shadow_txt(pos: Tuple[int, int], txt: str, font: ImageFont.FreeTypeFont, fill: Tuple[int, int, int, int]) -> None:
        nonlocal im
        sh = Image.new("RGBA", im.size, (0, 0, 0, 0))
        ImageDraw.Draw(sh).text((pos[0] + 2, pos[1] + 3), txt, font=font, fill=(0, 0, 0, 220))
        sh = sh.filter(ImageFilter.GaussianBlur(5))
        im = Image.alpha_composite(im, sh)
        fg = Image.new("RGBA", im.size, (0, 0, 0, 0))
        ImageDraw.Draw(fg).text(pos, txt, font=font, fill=fill)
        im = Image.alpha_composite(im, fg)

    f_badge = load_font(FONT_SANS, 24, index=0)
    f_title = load_font(FONT_BASKERVILLE, 62, index=1)
    f_sub = load_font(FONT_SERIF_ITALIC, 28)

    draw = ImageDraw.Draw(im)
    draw.rounded_rectangle([(56, 250), (380, 298)], radius=6, fill=(212, 175, 55, 245))
    draw.text((76, 260), "FULL MOVIE · EP01–EP40", font=f_badge, fill=(14, 16, 22, 255))

    _draw_shadow_txt((56, 326), "KADAN'S", f_title, (250, 245, 232, 255))
    _draw_shadow_txt((56, 396), "JOURNEY", f_title, (250, 245, 232, 255))
    ImageDraw.Draw(im).line((56, 476, 360, 476), fill=(212, 175, 55, 220), width=3)
    _draw_shadow_txt((56, 496), "Complete English Fantasy Anime", f_sub, (240, 232, 212, 255))
    _draw_shadow_txt((56, 650), "SNSHero.com · Original Feature Film", f_badge, (210, 218, 232, 245))

    im.convert("RGB").save(out_jpg, quality=94)


# ---------------------------------------------------------------------------
# Main Orchestrator
# ---------------------------------------------------------------------------

def main() -> int:
    parser = argparse.ArgumentParser(description="Build SNSHero: Kadan's Journey Full Movie EN (EP01-EP40)")
    parser.add_argument("--force-rebuild", action="store_true", help="Rebuild all cached intermediates")
    parser.add_argument("--workers", type=int, default=3, help="Parallel ffmpeg workers for clean episodes")
    args = parser.parse_args()

    # Safety check: never overwrite legacy file
    legacy = STUDIO_DIR / "SNSHero_Full_Anime_EP01_EP40_EN_16x9.mp4"
    assert FINAL_MP4.resolve() != legacy.resolve()

    missing = [ep for ep in range(1, 41) if not (ep_dir(ep) / "project.json").is_file()]
    if missing:
        print(f"ERROR: Missing episode project.json: {missing}", file=sys.stderr)
        return 1

    WORK_DIR.mkdir(parents=True, exist_ok=True)
    force = args.force_rebuild

    # 1. Intro
    intro_mp4 = WORK_DIR / "00_intro_en.mp4"
    intro_dur = build_intro(intro_mp4, force=force)

    # 2. Clean Episode Bodies (parallel)
    print(f"[2/5] Re-assembling 40 clean episode bodies (no per-ep opening/ending cards, workers={args.workers})...")
    ep_titles: Dict[int, str] = {}
    ep_durs: Dict[int, float] = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        futs = [pool.submit(build_clean_episode, ep, force) for ep in range(1, 41)]
        for fut in concurrent.futures.as_completed(futs):
            ep, dur, title = fut.result()
            ep_durs[ep] = dur
            ep_titles[ep] = title
            print(f"      Clean EP{ep:02d} ready ({dur:.2f}s) - {title}")

    # 3. Context-Aware Transition Cards & Direct Chains
    print("[3/5] Building context-aware transitions & direct xfade chains...")
    trans_files: Dict[int, Tuple[Path, float]] = {}
    for ep in range(1, 41):
        spec = EPISODE_TRANSITIONS[ep]
        if spec["kind"] in ("location", "time"):
            tp = WORK_DIR / "transitions" / f"trans_ep{ep:02d}.mp4"
            td = build_transition_clip(ep, spec, tp, force=force)
            trans_files[ep] = (tp, td)

    groups: List[List[int]] = []
    cur_group: List[int] = [1]
    for ep in range(2, 41):
        if EPISODE_TRANSITIONS[ep]["kind"] == "direct":
            cur_group.append(ep)
        else:
            groups.append(cur_group)
            cur_group = [ep]
    groups.append(cur_group)

    group_segments: List[Dict[str, Any]] = []
    chains_dir = WORK_DIR / "chains"
    chains_dir.mkdir(parents=True, exist_ok=True)

    for grp in groups:
        if len(grp) == 1:
            ep = grp[0]
            mp4 = clean_ep_path(ep)
            dur = ep_durs[ep]
            group_segments.append({
                "eps": grp,
                "mp4": mp4,
                "dur": dur,
                "rel_offsets": [(ep, 0.0, dur)],
            })
        else:
            chain_mp4 = chains_dir / f"chain_ep{grp[0]:02d}_ep{grp[-1]:02d}.mp4"
            dur, rel_offsets = build_direct_chain(grp, chain_mp4, force=force)
            group_segments.append({
                "eps": grp,
                "mp4": chain_mp4,
                "dur": dur,
                "rel_offsets": rel_offsets,
            })

    # 4. Ending
    ending_mp4 = WORK_DIR / "99_ending_en.mp4"
    ending_dur = build_ending(ending_mp4, force=force)

    # 5. Concatenate & Write Chapters JSON + Thumbnail
    print("[5/5] Concatenating full movie, chapters JSON & YouTube thumbnail...")
    concat_entries: List[Tuple[str, Path, float]] = []
    chapters: List[Dict[str, Any]] = []

    cursor = 0.0
    concat_entries.append(("intro", intro_mp4, intro_dur))
    chapters.append({
        "id": "intro",
        "title": "Opening & Character Introductions",
        "start_sec": round(cursor, 3),
        "end_sec": round(cursor + intro_dur, 3),
        "timestamp": fmt_hms(cursor),
    })
    cursor += intro_dur

    for grp_seg in group_segments:
        first_ep = grp_seg["eps"][0]
        if first_ep in trans_files:
            tp, td = trans_files[first_ep]
            concat_entries.append((f"trans_ep{first_ep:02d}", tp, td))
            cursor += td

        seg_start = cursor
        concat_entries.append((f"grp_ep{first_ep:02d}", grp_seg["mp4"], grp_seg["dur"]))

        for ep, rel_start, ep_raw_dur in grp_seg["rel_offsets"]:
            ep_abs_start = seg_start + rel_start
            spec = EPISODE_TRANSITIONS[ep]
            chapters.append({
                "id": f"ep{ep:02d}",
                "episode": ep,
                "title": ep_titles[ep],
                "transition_in": spec["kind"],
                "transition_label": spec.get("title", "Direct Cut"),
                "start_sec": round(ep_abs_start, 3),
                "end_sec": round(ep_abs_start + ep_raw_dur, 3),
                "timestamp": fmt_hms(ep_abs_start),
            })

        cursor += grp_seg["dur"]

    concat_entries.append(("ending", ending_mp4, ending_dur))
    chapters.append({
        "id": "ending",
        "title": "Epilogue Highlight Montage & Credits (SNSHero.com)",
        "start_sec": round(cursor, 3),
        "end_sec": round(cursor + ending_dur, 3),
        "timestamp": fmt_hms(cursor),
    })
    cursor += ending_dur

    concat_txt = WORK_DIR / "concat_list.txt"
    with concat_txt.open("w", encoding="utf-8") as fh:
        for _, path, _ in concat_entries:
            escaped = str(path.resolve()).replace("'", "'\\''")
            fh.write(f"file '{escaped}'\n")

    run_cmd(
        [
            "ffmpeg", "-y", "-v", "error",
            "-f", "concat", "-safe", "0", "-i", str(concat_txt),
            "-c", "copy",
            "-movflags", "+faststart",
            str(FINAL_MP4),
        ],
        check=True,
    )

    generate_thumbnail(FINAL_THUMB)

    final_info = probe_media(FINAL_MP4)
    final_dur = float(final_info["format"]["duration"])
    v_stream = [s for s in final_info["streams"] if s["codec_type"] == "video"][0]
    a_stream = [s for s in final_info["streams"] if s["codec_type"] == "audio"][0]

    meta = {
        "title": "SNSHero: Kadan's Journey — Full Movie (EP01–EP40) | Complete English Fantasy Anime",
        "producer": "SNSHero.com",
        "license": "© SNSHero.com. All Rights Reserved.",
        "output_mp4": str(FINAL_MP4.relative_to(REPO_ROOT)),
        "output_thumb": str(FINAL_THUMB.relative_to(REPO_ROOT)),
        "expected_duration_sec": round(cursor, 3),
        "actual_duration_sec": round(final_dur, 3),
        "video_duration_sec": float(v_stream["duration"]),
        "audio_duration_sec": float(a_stream["duration"]),
        "resolution": f"{v_stream['width']}x{v_stream['height']}",
        "fps": v_stream["r_frame_rate"],
        "chapters": chapters,
    }
    FINAL_CHAPTERS.write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")

    print("\n=== FULL MOVIE BUILD COMPLETE ===")
    print(f"MP4      : {FINAL_MP4} ({FINAL_MP4.stat().st_size / (1024**3):.2f} GB)")
    print(f"Thumb    : {FINAL_THUMB}")
    print(f"Chapters : {FINAL_CHAPTERS} ({len(chapters)} chapters)")
    print(f"Duration : {final_dur:.2f}s ({final_dur/60:.2f} min) | {v_stream['width']}x{v_stream['height']} @ {v_stream['r_frame_rate']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
