#!/usr/bin/env python3
"""Build SNSHero: The Movie (EP01-EP40 Full 1080p Feature Film + Unified English SRT + Thumbnail).

Strict constraints:
- Read-only access to output/movie_3d/ep01_en .. ep40_en (never overwrite source episode files).
- All outputs go strictly into output/movie_3d/the_movie_en/.
- Zero new AI generation credits: 100% reuses existing 2K refs, keyframes, sync clips, and OSTs.
"""

import argparse
import concurrent.futures
import json
import os
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

ROOT = Path("/Users/dayyoung/project/snshero")
MOVIE_3D_DIR = ROOT / "output" / "movie_3d"
OUT_DIR = MOVIE_3D_DIR / "the_movie_en"
SEG_DIR = OUT_DIR / "segments"
SLIDES_DIR = OUT_DIR / "slides"
OST_DIR = ROOT / "public" / "quest-assets" / "ost"
LOGO_PATH = ROOT / "public" / "hs-assets" / "brand" / "logo-en.webp"

FONT_SERIF_BOLD = "/System/Library/Fonts/Supplemental/Georgia Bold.ttf"
FONT_SERIF = "/System/Library/Fonts/Supplemental/Georgia.ttf"
FONT_SERIF_ITALIC = "/System/Library/Fonts/Supplemental/Georgia Italic.ttf"
FONT_SANS_BOLD = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
FONT_SANS = "/System/Library/Fonts/Supplemental/Arial.ttf"

FINAL_MP4 = OUT_DIR / "SNSHero_The_Movie_EP01_EP40_Full_EN_1080p.mp4"
FINAL_SRT = OUT_DIR / "SNSHero_The_Movie_EP01_EP40_Full_EN_1080p.srt"
FINAL_THUMB = OUT_DIR / "thumb_snshero_the_movie_en.jpg"
MANIFEST_JSON = OUT_DIR / "movie_manifest.json"
CHAPTERS_TXT = OUT_DIR / "chapters_en.txt"

# Standard encode flags ensuring 100% concat-copy compatibility across all segments
V_ENC = [
    "-c:v", "libx264",
    "-crf", "18",
    "-preset", "medium",
    "-pix_fmt", "yuv420p",
    "-r", "30",
    "-g", "60",
    "-video_track_timescale", "15360",
]
A_ENC = [
    "-c:a", "aac",
    "-b:a", "192k",
    "-ar", "48000",
    "-ac", "2",
]

# 39 transitions between EP(i) -> EP(i+1)
# type: "LOCATION" | "TIME_SKIP" | "DISSOLVE"
TRANSITIONS: dict[int, dict] = {
    1:  {"type": "TIME_SKIP", "text": "Three days later..."},
    2:  {"type": "LOCATION",  "text": "Mistfall Cliffs"},
    3:  {"type": "LOCATION",  "text": "The Northern Wildlands", "sub": "Six Winters Later"},
    4:  {"type": "TIME_SKIP", "text": "Six years later..."},
    5:  {"type": "TIME_SKIP", "text": "Through the freezing winters..."},
    6:  {"type": "TIME_SKIP", "text": "Years later..."},
    7:  {"type": "LOCATION",  "text": "Pegasus Valley"},
    8:  {"type": "LOCATION",  "text": "Lighthaven Citadel Arena"},
    9:  {"type": "LOCATION",  "text": "Red Glass Palace, Lighthaven"},
    10: {"type": "LOCATION",  "text": "Beneath the Red Glass Palace"},
    11: {"type": "LOCATION",  "text": "Ancient Oak Sanctuary"},
    12: {"type": "LOCATION",  "text": "Coastal Cedar Trail"},
    13: {"type": "LOCATION",  "text": "Mist Lake"},
    14: {"type": "TIME_SKIP", "text": "Later that night..."},
    15: {"type": "TIME_SKIP", "text": "The night before setting sail..."},
    16: {"type": "LOCATION",  "text": "The Eastern Sea"},
    17: {"type": "LOCATION",  "text": "The Black Temple, Whisperwind Isle"},
    18: {"type": "LOCATION",  "text": "Sky Altar, Whisperwind Isle"},
    19: {"type": "DISSOLVE"},
    20: {"type": "LOCATION",  "text": "Sevenbridge Harbor"},
    21: {"type": "LOCATION",  "text": "Siren Strait"},
    22: {"type": "LOCATION",  "text": "Dragonhorn Sea Cavern"},
    23: {"type": "DISSOLVE"},
    24: {"type": "LOCATION",  "text": "Lighthaven Grand Cathedral"},
    25: {"type": "DISSOLVE"},
    26: {"type": "TIME_SKIP", "text": "Later that night..."},
    27: {"type": "TIME_SKIP", "text": "At midnight..."},
    28: {"type": "TIME_SKIP", "text": "The next morning..."},
    29: {"type": "LOCATION",  "text": "The Four Sluices Fortress"},
    30: {"type": "LOCATION",  "text": "Quicksand River"},
    31: {"type": "LOCATION",  "text": "Whispering Willow Grove"},
    32: {"type": "LOCATION",  "text": "The Black Marsh & Black Citadel"},
    33: {"type": "DISSOLVE"},
    34: {"type": "LOCATION",  "text": "Corridor of Phantom Mist"},
    35: {"type": "LOCATION",  "text": "The Starlight Archive"},
    36: {"type": "LOCATION",  "text": "Black Citadel Sulfur Bridge"},
    37: {"type": "LOCATION",  "text": "Altar of Ruin"},
    38: {"type": "DISSOLVE"},
    39: {"type": "LOCATION",  "text": "Lighthaven Plaza", "sub": "One Month Later"},
}

INTRO_CHARACTERS = [
    {
        "name": "KADAN",
        "role": "The Northern Shield",
        "desc": "Raised in the frozen Wildlands by six masters to guard truth and dawn.",
        "char_ref": "ep07_en/refs/characters/char_kadan_youth.png",
        "bg_kf": "ep06_en/keyframes/kf19.png",
        "accent": (96, 165, 250),
    },
    {
        "name": "SILIA",
        "role": "Princess of Whisperwind Isle",
        "desc": "Wielder of the Jade Staff whose wind guides Kadan through every storm.",
        "char_ref": "ep08_en/refs/characters/char_silia.png",
        "bg_kf": "ep17_en/keyframes/kf19.png",
        "accent": (52, 211, 153),
    },
    {
        "name": "IGNIS",
        "role": "Heir of the White Flame",
        "desc": "A proud rival forged in fire who becomes Kadan's truest brother.",
        "char_ref": "ep08_en/refs/characters/char_ignis.png",
        "bg_kf": "ep16_en/keyframes/kf19.png",
        "accent": (251, 146, 60),
    },
    {
        "name": "ALEKSANDAR & ELWIN",
        "role": "Guardians of Elwin Village",
        "desc": "A father's sacrifice and a mother's vow that lit the path of hope.",
        "char_ref": "ep01_en/refs/characters/char_aleksandar.png",
        "bg_kf": "ep01_en/keyframes/kf19.png",
        "accent": (253, 224, 71),
    },
    {
        "name": "VALIAN",
        "role": "Paladin of the Arcane Spear",
        "desc": "Sworn brother of Aleksandar who endured darkness without breaking.",
        "char_ref": "ep01_en/refs/characters/char_valian.png",
        "bg_kf": "ep12_en/keyframes/kf19.png",
        "accent": (147, 197, 253),
    },
    {
        "name": "HERCUL & THE SIX MASTERS",
        "role": "Keepers of the Ancient Oath",
        "desc": "Seven pursuers bound by honor to shelter and train the realm's hope.",
        "char_ref": "ep01_en/refs/characters/char_hercul.png",
        "bg_kf": "ep02_en/keyframes/kf19.png",
        "accent": (252, 211, 77),
    },
    {
        "name": "GRANDMASTER LEONAR",
        "role": "Master of the Jade Staff",
        "desc": "Keeper of Mist Lake who reveals the deeper wisdom of wind and balance.",
        "char_ref": "ep13_en/refs/characters/char_leonar.png",
        "bg_kf": "ep14_en/keyframes/kf19.png",
        "accent": (110, 231, 183),
    },
    {
        "name": "CHANCELLOR LUCIAN",
        "role": "Lord of the Nine Shadows",
        "desc": "Architect of the dark codex whose ambition threatens the entire realm.",
        "char_ref": "ep01_en/refs/characters/char_lucian.png",
        "bg_kf": "ep38_en/keyframes/kf01.png",
        "accent": (192, 132, 252),
    },
]

ENDING_FLASHBACKS = [
    ("ep01_en/keyframes/kf19.png", "Elwin Village — Where the Vow Began"),
    ("ep02_en/keyframes/kf19.png", "Oath of the Seven Pursuers"),
    ("ep06_en/keyframes/kf19.png", "The Six Masters & the Breath of Stars"),
    ("ep08_en/keyframes/kf19.png", "Kadan, Silia & the Road South"),
    ("ep12_en/keyframes/kf19.png", "Valian & Isella — Spring Between Two Graves"),
    ("ep16_en/keyframes/kf19.png", "Brothers of Starlight and White Flame"),
    ("ep20_en/keyframes/kf19.png", "Whisperwind Isle & the Flower Fleet"),
    ("ep28_en/keyframes/kf19.png", "Ignis's Unfading Lantern of Hope"),
    ("ep38_en/keyframes/kf19.png", "Altar of Ruin — Dawn Shatters the Shadow"),
    ("ep40_en/keyframes/kf19.png", "A Person, Not Just a Hero — Spring Has Begun"),
]


def ffprobe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration",
            "-of", "csv=p=0",
            str(path),
        ],
        text=True,
    ).strip()
    return float(out)


def format_srt_ts(seconds: float) -> str:
    total_ms = max(0, int(round(seconds * 1000)))
    ms = total_ms % 1000
    total_s = total_ms // 1000
    s = total_s % 60
    total_m = total_s // 60
    m = total_m % 60
    h = total_m // 60
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def format_chapter_ts(seconds: float) -> str:
    total_s = max(0, int(round(seconds)))
    s = total_s % 60
    total_m = total_s // 60
    m = total_m % 60
    h = total_m // 60
    if h > 0:
        return f"{h:d}:{m:02d}:{s:02d}"
    return f"{m:02d}:{s:02d}"


def draw_centered_text(draw: ImageDraw.ImageDraw, y: int, text: str, font, fill, stroke_width=0, stroke_fill=None):
    bbox = draw.textbbox((0, 0), text, font=font)
    w = bbox[2] - bbox[0]
    x = (1920 - w) // 2
    if stroke_width > 0 and stroke_fill:
        draw.text((x, y), text, font=font, fill=fill, stroke_width=stroke_width, stroke_fill=stroke_fill)
    else:
        draw.text((x, y), text, font=font, fill=fill)
    return bbox[3] - bbox[1]


def paste_logo_centered(img: Image.Image, center_y: int, target_w: int = 520):
    if not LOGO_PATH.exists():
        return
    logo = Image.open(LOGO_PATH).convert("RGBA")
    target_h = int(round(logo.height * (target_w / logo.width)))
    logo = logo.resize((target_w, target_h), Image.Resampling.LANCZOS)
    x = (1920 - target_w) // 2
    y = center_y - target_h // 2
    alpha = logo.split()[3]
    shadow = Image.new("RGBA", logo.size, (0, 0, 0, 0))
    shadow.paste((0, 0, 0, 190), (0, 0), alpha)
    shadow = shadow.filter(ImageFilter.GaussianBlur(10))
    img.alpha_composite(shadow, (x + 6, y + 8))
    img.alpha_composite(logo, (x, y))


def make_intro_slides() -> list[tuple[Path, float]]:
    """Create 1080p PNG slides for the Intro sequence (Title + 8 Characters + License Card)."""
    SLIDES_DIR.mkdir(parents=True, exist_ok=True)
    slides: list[tuple[Path, float]] = []

    # 1. Opening Title Slide (5.5s)
    bg_path = MOVIE_3D_DIR / "ep01_en" / "keyframes" / "kf00.png"
    bg = Image.open(bg_path).convert("RGB").resize((1920, 1080), Image.Resampling.LANCZOS)
    bg = bg.filter(ImageFilter.GaussianBlur(4))
    bg = ImageEnhance.Brightness(bg).enhance(0.45)
    img = bg.convert("RGBA")
    ov = Image.new("RGBA", (1920, 1080), (6, 10, 20, 110))
    img = Image.alpha_composite(img, ov)
    paste_logo_centered(img, center_y=390, target_w=640)
    draw = ImageDraw.Draw(img)
    f_big = ImageFont.truetype(FONT_SERIF_BOLD, 74)
    f_sub = ImageFont.truetype(FONT_SERIF_ITALIC, 34)
    f_tag = ImageFont.truetype(FONT_SANS_BOLD, 24)
    draw.line([(660, 560), (1260, 560)], fill=(245, 190, 90, 220), width=2)
    draw_centered_text(draw, 588, "THE MOVIE", f_big, (255, 248, 225, 255), 3, (10, 14, 24, 255))
    draw_centered_text(draw, 690, "Kadan's Journey — Complete 40-Episode 3D Fantasy Feature", f_sub, (226, 232, 240, 240))
    draw_centered_text(draw, 770, "ORIGINAL 3D CGI ANIMATION  ·  SNSHero.com", f_tag, (245, 190, 90, 230))
    p_title = SLIDES_DIR / "intro_00_title.png"
    img.convert("RGB").save(p_title)
    slides.append((p_title, 5.5))

    # 2..9. Character Intro Slides (4.2s each)
    f_kicker = ImageFont.truetype(FONT_SANS_BOLD, 24)
    f_name = ImageFont.truetype(FONT_SERIF_BOLD, 70)
    f_role = ImageFont.truetype(FONT_SERIF_ITALIC, 38)
    f_desc = ImageFont.truetype(FONT_SANS, 30)

    for idx, ch in enumerate(INTRO_CHARACTERS, start=1):
        bg_kf = MOVIE_3D_DIR / ch["bg_kf"]
        bg = Image.open(bg_kf).convert("RGB").resize((1920, 1080), Image.Resampling.LANCZOS)
        bg = bg.filter(ImageFilter.GaussianBlur(14))
        bg = ImageEnhance.Brightness(bg).enhance(0.32)
        canvas = bg.convert("RGBA")

        # Left-to-right dark cinematic gradient
        grad = Image.new("RGBA", (1920, 1080), (0, 0, 0, 0))
        gd = ImageDraw.Draw(grad)
        for x in range(1100):
            a = int(205 * (1.0 - x / 1100.0) ** 0.7)
            gd.line([(x, 0), (x, 1080)], fill=(8, 12, 22, a))
        canvas = Image.alpha_composite(canvas, grad)

        # Extract center 3/4 portrait from the 3-view character turnaround sheet
        ref_img = Image.open(MOVIE_3D_DIR / ch["char_ref"]).convert("RGB")
        rw, rh = ref_img.size
        # Center third of the turnaround sheet has the crispest 3/4 character pose
        crop_box = (int(rw * 0.34), int(rh * 0.02), int(rw * 0.66), int(rh * 0.98))
        portrait = ref_img.crop(crop_box)
        target_h = 840
        target_w = int(round(portrait.width * (target_h / portrait.height)))
        if target_w > 660:
            target_w = 660
            target_h = int(round(portrait.height * (target_w / portrait.width)))
        portrait = portrait.resize((target_w, target_h), Image.Resampling.LANCZOS)
        portrait = ImageEnhance.Contrast(portrait).enhance(1.06)
        portrait = ImageEnhance.Color(portrait).enhance(1.08)

        px = 1480 - target_w // 2
        py = (1080 - target_h) // 2

        # Portrait frame with subtle glow/shadow
        frame_ov = Image.new("RGBA", (1920, 1080), (0, 0, 0, 0))
        fd = ImageDraw.Draw(frame_ov)
        fd.rounded_rectangle([px - 10, py - 10, px + target_w + 10, py + target_h + 10], radius=18, fill=(0, 0, 0, 155))
        frame_ov = frame_ov.filter(ImageFilter.GaussianBlur(12))
        canvas = Image.alpha_composite(canvas, frame_ov)

        mask = Image.new("L", (target_w, target_h), 0)
        md = ImageDraw.Draw(mask)
        md.rounded_rectangle([0, 0, target_w, target_h], radius=14, fill=255)
        canvas.paste(portrait.convert("RGBA"), (px, py), mask)

        draw = ImageDraw.Draw(canvas)
        ac = ch["accent"]
        draw.rounded_rectangle(
            [px - 2, py - 2, px + target_w + 2, py + target_h + 2],
            radius=15,
            outline=(ac[0], ac[1], ac[2], 210),
            width=3,
        )

        # Typography on the left side
        tx = 130
        draw.text((tx, 290), f"MAIN CHARACTER  ·  0{idx} / 08", font=f_kicker, fill=(ac[0], ac[1], ac[2], 240))
        draw.rectangle([tx, 336, tx + 92, 342], fill=(ac[0], ac[1], ac[2], 255))

        # Fit long character names cleanly
        name_size = 70
        fn = ImageFont.truetype(FONT_SERIF_BOLD, name_size)
        while name_size > 44:
            nb = draw.textbbox((0, 0), ch["name"], font=fn)
            if (nb[2] - nb[0]) <= 920:
                break
            name_size -= 4
            fn = ImageFont.truetype(FONT_SERIF_BOLD, name_size)
        draw.text((tx, 370), ch["name"], font=fn, fill=(255, 255, 255, 255))
        draw.text((tx, 370 + name_size + 26), ch["role"], font=f_role, fill=(ac[0], ac[1], ac[2], 255))

        # Word-wrap description
        words = ch["desc"].split()
        lines, cur = [], ""
        for w in words:
            test = (cur + " " + w).strip()
            if draw.textbbox((0, 0), test, font=f_desc)[2] <= 880:
                cur = test
            else:
                lines.append(cur)
                cur = w
        if cur:
            lines.append(cur)
        dy = 370 + name_size + 106
        for ln in lines:
            draw.text((tx, dy), ln, font=f_desc, fill=(226, 232, 240, 235))
            dy += 44

        # Subtle bottom brand mark
        draw.text((tx, 960), "SNSHero: The Movie  ·  SNSHero.com", font=ImageFont.truetype(FONT_SANS, 20), fill=(148, 163, 184, 180))

        p_ch = SLIDES_DIR / f"intro_{idx:02d}_{ch['name'].split()[0].lower()}.png"
        canvas.convert("RGB").save(p_ch)
        slides.append((p_ch, 4.2))

    # 10. Intro Production & License Card (5.5s)
    lic = Image.new("RGBA", (1920, 1080), (6, 8, 14, 255))
    paste_logo_centered(lic, center_y=340, target_w=520)
    ld = ImageDraw.Draw(lic)
    ld.line([(560, 500), (1360, 500)], fill=(245, 190, 90, 200), width=2)
    draw_centered_text(ld, 540, "Presented & Produced by SNSHero.com", ImageFont.truetype(FONT_SERIF_BOLD, 48), (255, 255, 255, 255))
    draw_centered_text(ld, 622, "https://snshero.com", ImageFont.truetype(FONT_SANS_BOLD, 34), (245, 190, 90, 255))
    draw_centered_text(
        ld,
        696,
        "Original Story & Characters Licensed by SNSHero.com",
        ImageFont.truetype(FONT_SERIF_ITALIC, 32),
        (203, 213, 225, 240),
    )
    draw_centered_text(
        ld,
        830,
        "CHAPTER I  ·  ELWIN VILLAGE",
        ImageFont.truetype(FONT_SANS_BOLD, 24),
        (148, 163, 184, 220),
    )
    p_lic = SLIDES_DIR / "intro_09_license.png"
    lic.convert("RGB").save(p_lic)
    slides.append((p_lic, 5.5))

    return slides


def make_ending_slides() -> list[tuple[Path, float]]:
    """Create 1080p PNG slides for the Ending Flashback Montage + Final License Card."""
    SLIDES_DIR.mkdir(parents=True, exist_ok=True)
    slides: list[tuple[Path, float]] = []

    f_cap = ImageFont.truetype(FONT_SERIF_ITALIC, 38)
    f_sub = ImageFont.truetype(FONT_SANS_BOLD, 20)

    for idx, (kf_rel, caption) in enumerate(ENDING_FLASHBACKS, start=1):
        im = Image.open(MOVIE_3D_DIR / kf_rel).convert("RGB").resize((1920, 1080), Image.Resampling.LANCZOS)
        im = ImageEnhance.Color(im).enhance(1.06)
        im = ImageEnhance.Contrast(im).enhance(1.04)
        canvas = im.convert("RGBA")

        # Bottom cinematic gradient bar
        grad = Image.new("RGBA", (1920, 1080), (0, 0, 0, 0))
        gd = ImageDraw.Draw(grad)
        for y in range(740, 1080):
            a = int(225 * ((y - 740) / 340.0) ** 1.15)
            gd.line([(0, y), (1920, y)], fill=(6, 10, 18, a))
        canvas = Image.alpha_composite(canvas, grad)

        draw = ImageDraw.Draw(canvas)
        draw_centered_text(draw, 895, "MEMORIES OF THE JOURNEY", f_sub, (245, 190, 90, 225))
        draw_centered_text(draw, 935, caption, f_cap, (255, 255, 255, 255), 2, (0, 0, 0, 200))

        p = SLIDES_DIR / f"ending_{idx:02d}_flashback.png"
        canvas.convert("RGB").save(p)
        slides.append((p, 4.4))

    # Final License & Credits Card (8.5s)
    end = Image.new("RGBA", (1920, 1080), (5, 7, 12, 255))
    paste_logo_centered(end, center_y=290, target_w=560)
    ed = ImageDraw.Draw(end)
    ed.line([(520, 455), (1400, 455)], fill=(245, 190, 90, 210), width=2)
    draw_centered_text(ed, 490, "SNSHero: The Movie", ImageFont.truetype(FONT_SERIF_BOLD, 60), (255, 248, 225, 255))
    draw_centered_text(
        ed,
        588,
        "SNSHero.com — Produced & All Rights / Characters Licensed by https://snshero.com",
        ImageFont.truetype(FONT_SANS_BOLD, 30),
        (245, 190, 90, 255),
    )
    draw_centered_text(
        ed,
        652,
        "Original Story, 3D CGI Animation & Official Soundtrack  © SNSHero.com",
        ImageFont.truetype(FONT_SERIF_ITALIC, 30),
        (226, 232, 240, 235),
    )
    draw_centered_text(
        ed,
        742,
        "Play the Game & Read the Full Saga at  https://snshero.com",
        ImageFont.truetype(FONT_SANS, 28),
        (148, 163, 184, 230),
    )
    draw_centered_text(
        ed,
        850,
        "THE END",
        ImageFont.truetype(FONT_SERIF_BOLD, 42),
        (255, 255, 255, 230),
    )
    p_end = SLIDES_DIR / "ending_99_credits.png"
    end.convert("RGB").save(p_end)
    slides.append((p_end, 8.5))

    return slides


def render_montage_with_ost(slides: list[tuple[Path, float]], ost_path: Path, out_mp4: Path, xfade_dur: float = 0.6, ost_vol: float = 0.55):
    """Render Ken Burns slide sequence with cross-dissolves and OST audio."""
    inputs = []
    filter_parts = []
    for i, (sp, dur) in enumerate(slides):
        inputs.extend(["-loop", "1", "-t", f"{dur:.3f}", "-i", str(sp)])
        # Smooth subtle Ken Burns zoom (1.0 -> 1.06) without jitter via high-res scale + crop expression
        frames = int(round(dur * 30))
        if i == len(slides) - 1:
            # Keep final license card steady and razor sharp
            filter_parts.append(
                f"[{i}:v]fps=30,scale=1920:1080,setsar=1,format=yuv420p,trim=duration={dur:.3f},setpts=PTS-STARTPTS[v{i}]"
            )
        else:
            # Alternate subtle zoom-in and zoom-out
            if i % 2 == 0:
                z_expr = f"1+0.055*on/{max(1, frames)}"
            else:
                z_expr = f"1.055-0.055*on/{max(1, frames)}"
            filter_parts.append(
                f"[{i}:v]scale=3840:2160,zoompan=z='{z_expr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s=1920x1080:fps=30,"
                f"setsar=1,format=yuv420p,trim=duration={dur:.3f},setpts=PTS-STARTPTS[v{i}]"
            )

    ost_idx = len(slides)
    inputs.extend(["-stream_loop", "-1", "-i", str(ost_path)])

    cur = "v0"
    acc_dur = slides[0][1]
    for i in range(1, len(slides)):
        offset = round(acc_dur - xfade_dur, 3)
        nxt = f"vx{i}"
        filter_parts.append(f"[{cur}][v{i}]xfade=transition=fade:duration={xfade_dur:.3f}:offset={offset:.3f}[{nxt}]")
        cur = nxt
        acc_dur = acc_dur + slides[i][1] - xfade_dur

    total_dur = round(acc_dur, 3)
    fade_out_st = max(0.5, round(total_dur - 1.4, 3))
    filter_parts.append(
        f"[{cur}]fade=t=in:st=0:d=0.8,fade=t=out:st={fade_out_st:.3f}:d=1.4,format=yuv420p[vout]"
    )
    a_fade_out = max(0.5, round(total_dur - 2.2, 3))
    filter_parts.append(
        f"[{ost_idx}:a]atrim=0:{total_dur:.3f},asetpts=PTS-STARTPTS,"
        f"aformat=sample_rates=48000:channel_layouts=stereo,"
        f"volume={ost_vol},afade=t=in:st=0:d=1.0,afade=t=out:st={a_fade_out:.3f}:d=2.2,"
        f"alimiter=limit=0.88:level=disabled[aout]"
    )

    cmd = [
        "ffmpeg", "-y", "-v", "error",
        *inputs,
        "-filter_complex", ";".join(filter_parts),
        "-map", "[vout]",
        "-map", "[aout]",
        *V_ENC,
        *A_ENC,
        "-movflags", "+faststart",
        str(out_mp4),
    ]
    subprocess.run(cmd, check=True)
    print(f"RENDERED MONTAGE -> {out_mp4.name} ({total_dur:.2f}s)")


def render_interstitial_card(ep_from: int, info: dict, out_mp4: Path):
    """Render black background white typography interstitial card (LOCATION or TIME_SKIP)."""
    SLIDES_DIR.mkdir(parents=True, exist_ok=True)
    is_loc = info["type"] == "LOCATION"
    dur = 3.0 if is_loc else 2.6

    img = Image.new("RGB", (1920, 1080), (0, 0, 0))
    draw = ImageDraw.Draw(img)

    if is_loc:
        title = info["text"]
        sub = info.get("sub")
        f_title = ImageFont.truetype(FONT_SERIF_BOLD, 62)
        f_sub = ImageFont.truetype(FONT_SERIF_ITALIC, 34)
        # Decorative subtle gold hairline above & below
        cy = 480 if not sub else 448
        draw.line([(760, cy - 36), (1160, cy - 36)], fill=(215, 175, 95), width=2)
        draw_centered_text(draw, cy, title, f_title, (255, 255, 255))
        if sub:
            draw_centered_text(draw, cy + 92, sub, f_sub, (203, 213, 225))
            draw.line([(760, cy + 158), (1160, cy + 158)], fill=(215, 175, 95), width=2)
        else:
            draw.line([(760, cy + 102), (1160, cy + 102)], fill=(215, 175, 95), width=2)
    else:
        f_time = ImageFont.truetype(FONT_SERIF_ITALIC, 52)
        draw_centered_text(draw, 504, info["text"], f_time, (241, 245, 249))

    slide_png = SLIDES_DIR / f"card_{ep_from:02d}_to_{ep_from+1:02d}.png"
    img.save(slide_png)

    fade_out_st = round(dur - 0.55, 3)
    cmd = [
        "ffmpeg", "-y", "-v", "error",
        "-loop", "1", "-t", f"{dur:.3f}", "-i", str(slide_png),
        "-f", "lavfi", "-t", f"{dur:.3f}", "-i", "anullsrc=r=48000:cl=stereo",
        "-filter_complex",
        f"[0:v]fps=30,scale=1920:1080,setsar=1,fade=t=in:st=0:d=0.55,fade=t=out:st={fade_out_st:.3f}:d=0.55,format=yuv420p[vout];"
        f"[1:a]atrim=0:{dur:.3f},asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo[aout]",
        "-map", "[vout]",
        "-map", "[aout]",
        *V_ENC,
        *A_ENC,
        "-movflags", "+faststart",
        str(out_mp4),
    ]
    subprocess.run(cmd, check=True)


def render_clean_episode(ep: int, force: bool = False) -> dict:
    """Render EP(N) body cuts (excluding cut00_intro, ov_title, ov_ending, gblur, and burned subtitles)."""
    ep_dir = MOVIE_3D_DIR / f"ep{ep:02d}_en"
    proj = json.loads((ep_dir / "project.json").read_text(encoding="utf-8"))
    meta = json.loads((ep_dir / "sync_meta.json").read_text(encoding="utf-8"))

    out_mp4 = SEG_DIR / f"ep{ep:02d}_clean.mp4"
    bgm_path = proj["bgm_path"]
    bgm_volume = float(proj.get("bgm_volume", 0.025))
    speech_speed = float(proj.get("speech_speed", 1.0))

    cuts_info = []
    t_cursor = 0.0

    for c in proj["cuts"]:
        if c.get("is_intro"):
            continue
        entry = dict(c)
        if entry.get("muted"):
            speed = 1.0
            src_dur = float(entry.get("dur", 3.0))
            out_dur = src_dur
            sp_end = 0.0
            gain_db = 0.0
            clip_path = entry["clip"] if os.path.isabs(entry["clip"]) else str(ep_dir / entry["clip"])
        else:
            speed = float(entry.get("speed", speech_speed))
            clip_name = entry["clip"]
            m = meta[clip_name]
            clip_dur = float(m["dur"])
            sp_end = min(clip_dur - 0.02, float(m["speech_end"]))
            mean_db = float(m.get("mean_db", -19.0))
            gain_db = max(-4.0, min(6.0, round(-18.5 - mean_db, 2)))
            clip_path = str(ep_dir / "clips_sync" / clip_name)

            # For full movie: trim ending cut cleanly after speech_end (no Episode N Complete card pause)
            if sp_end >= clip_dur - 0.9:
                src_dur = round(clip_dur - 0.02, 3)
            else:
                src_dur = round(min(clip_dur - 0.02, sp_end + 0.90), 3)
            out_dur = round(src_dur / speed, 3)

        entry["path"] = clip_path
        entry["speed"] = speed
        entry["src_dur"] = src_dur
        entry["dur"] = out_dur
        entry["sp_end"] = sp_end
        entry["gain_db"] = gain_db
        entry["t_start"] = round(t_cursor, 3)
        t_cursor += out_dur
        cuts_info.append(entry)

    total_dur = round(t_cursor, 3)

    if force or not out_mp4.exists() or out_mp4.stat().st_size < 100_000:
        inputs = []
        for c in cuts_info:
            inputs.extend(["-i", c["path"]])
        bgm_idx = len(cuts_info)
        inputs.extend(["-stream_loop", "-1", "-i", bgm_path])

        filter_parts = []
        concat_pairs = []

        for i, c in enumerate(cuts_info):
            src_dur = c["src_dur"]
            dur = c["dur"]
            speed = c["speed"]

            v_f = (
                f"[{i}:v]trim=start=0:duration={src_dur:.3f},setpts=(PTS-STARTPTS)/{speed:.4f},"
                f"fps=30,scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,"
                f"crop=1920:1080,setsar=1,format=yuv420p[vb{i}]"
            )
            filter_parts.append(v_f)

            if c.get("muted"):
                filter_parts.append(
                    f"anullsrc=r=48000:cl=stereo,atrim=0:{dur:.3f},asetpts=PTS-STARTPTS[ab{i}]"
                )
            else:
                fade_out_st = max(0.2, round(dur - 0.05, 3))
                gain_db = c["gain_db"]
                chain = [f"[{i}:a]atrim=start=0:duration={src_dur:.3f},asetpts=PTS-STARTPTS"]
                if abs(speed - 1.0) >= 0.001:
                    chain.append(f"atempo={speed:.4f}")
                chain.extend([
                    "aformat=sample_rates=48000:channel_layouts=stereo",
                    f"highpass=f=75,volume={gain_db:+.2f}dB,alimiter=limit=0.90:level=disabled",
                    f"afade=t=in:st=0:d=0.02,afade=t=out:st={fade_out_st:.3f}:d=0.05[ab{i}]",
                ])
                filter_parts.append(",".join(chain))

            concat_pairs.append(f"[vb{i}][ab{i}]")

        filter_parts.append(f"{''.join(concat_pairs)}concat=n={len(cuts_info)}:v=1:a=1[vcat][adlg]")

        # Subtle fade-in/out only when bordered by interstitial cards (not dissolve boundaries)
        prev_is_dissolve = (ep > 1 and TRANSITIONS.get(ep - 1, {}).get("type") == "DISSOLVE")
        next_is_dissolve = (ep < 40 and TRANSITIONS.get(ep, {}).get("type") == "DISSOLVE")
        v_post = []
        if not prev_is_dissolve:
            v_post.append("fade=t=in:st=0:d=0.45")
        if not next_is_dissolve:
            v_post.append(f"fade=t=out:st={max(0.5, round(total_dur - 0.45, 3)):.3f}:d=0.45")
        if v_post:
            filter_parts.append(f"[vcat]{','.join(v_post)},format=yuv420p[vout]")
        else:
            filter_parts.append("[vcat]format=yuv420p[vout]")

        bgm_fade_out = max(1.0, round(total_dur - 1.2, 2))
        filter_parts.append("[adlg]asplit=2[adlg_mix][adlg_sc]")
        filter_parts.append(
            f"[{bgm_idx}:a]atrim=0:{total_dur:.3f},asetpts=PTS-STARTPTS,"
            f"aformat=sample_rates=48000:channel_layouts=stereo,"
            f"lowpass=f=4800,afade=t=in:st=0:d=0.8,afade=t=out:st={bgm_fade_out:.2f}:d=1.2,volume={bgm_volume}[bgm_raw]"
        )
        filter_parts.append(
            "[bgm_raw][adlg_sc]sidechaincompress=threshold=0.015:ratio=8:attack=15:release=450[bgm_duck]"
        )
        filter_parts.append(
            "[adlg_mix][bgm_duck]amix=inputs=2:duration=first:dropout_transition=0:normalize=0,"
            "alimiter=limit=0.88:level=disabled[aout]"
        )

        cmd = [
            "ffmpeg", "-y", "-v", "error",
            *inputs,
            "-filter_complex", ";".join(filter_parts),
            "-map", "[vout]",
            "-map", "[aout]",
            *V_ENC,
            *A_ENC,
            "-movflags", "+faststart",
            str(out_mp4),
        ]
        subprocess.run(cmd, check=True)
        print(f"RENDERED EP{ep:02d} -> {out_mp4.name} ({total_dur:.2f}s)")
    else:
        print(f"CACHED   EP{ep:02d} -> {out_mp4.name}")

    actual_dur = ffprobe_duration(out_mp4)
    return {
        "episode": ep,
        "title": proj.get("opening", {}).get("subtitle", f"Episode {ep}"),
        "mp4": str(out_mp4),
        "planned_dur": total_dur,
        "actual_dur": actual_dur,
        "cuts": [
            {
                "id": c["id"],
                "speaker": c.get("speaker", ""),
                "spoken_line": c.get("spoken_line", ""),
                "subtitle_lines": c.get("subtitle_lines", []),
                "muted": bool(c.get("muted", False)),
                "t_start": c["t_start"],
                "dur": c["dur"],
                "sp_end": c["sp_end"],
                "speed": c["speed"],
            }
            for c in cuts_info
        ],
    }


def render_dissolve_pair(ep_a: int, ep_b: int, dur_a: float, out_mp4: Path, xfade_dur: float = 0.5):
    """Join two consecutive same-location episodes with a smooth cross-dissolve."""
    mp4_a = SEG_DIR / f"ep{ep_a:02d}_clean.mp4"
    mp4_b = SEG_DIR / f"ep{ep_b:02d}_clean.mp4"
    offset = round(dur_a - xfade_dur, 3)
    cmd = [
        "ffmpeg", "-y", "-v", "error",
        "-i", str(mp4_a),
        "-i", str(mp4_b),
        "-filter_complex",
        f"[0:v][1:v]xfade=transition=fade:duration={xfade_dur:.3f}:offset={offset:.3f},format=yuv420p[vout];"
        f"[0:a][1:a]acrossfade=d={xfade_dur:.3f}:c1=tri:c2=tri[aout]",
        "-map", "[vout]",
        "-map", "[aout]",
        *V_ENC,
        *A_ENC,
        "-movflags", "+faststart",
        str(out_mp4),
    ]
    subprocess.run(cmd, check=True)
    print(f"RENDERED DISSOLVE EP{ep_a:02d}+EP{ep_b:02d} -> {out_mp4.name} (actual={ffprobe_duration(out_mp4):.2f}s)")


def generate_full_movie_thumbnail(out_path: Path):
    """Create 1280x720 (<1MB) full movie thumbnail with official SNSHero English logo."""
    kf = MOVIE_3D_DIR / "ep40_en" / "keyframes" / "kf19.png"
    base = Image.open(kf).convert("RGB").resize((1280, 720), Image.Resampling.LANCZOS)
    base = ImageEnhance.Color(base).enhance(1.14)
    base = ImageEnhance.Contrast(base).enhance(1.08)
    base = ImageEnhance.Sharpness(base).enhance(1.12)
    img = base.convert("RGBA")

    ov = Image.new("RGBA", img.size, (0, 0, 0, 0))
    dov = ImageDraw.Draw(ov)
    for y in range(220):
        a = int(160 * ((220 - y) / 220) ** 1.3)
        dov.line([(0, y), (1280, y)], fill=(8, 12, 22, a))
    for y in range(420, 720):
        a = int(235 * ((y - 420) / 300) ** 1.15)
        dov.line([(0, y), (1280, y)], fill=(8, 12, 22, a))
    img = Image.alpha_composite(img, ov)

    # Official SNSHero English logo at top-left
    if LOGO_PATH.exists():
        logo = Image.open(LOGO_PATH).convert("RGBA")
        tw = 350
        th = int(round(logo.height * (tw / logo.width)))
        logo = logo.resize((tw, th), Image.Resampling.LANCZOS)
        amask = logo.split()[3]
        sh = Image.new("RGBA", logo.size, (0, 0, 0, 0))
        sh.paste((0, 0, 0, 195), (0, 0), amask)
        sh = sh.filter(ImageFilter.GaussianBlur(6))
        img.alpha_composite(sh, (42, 30))
        img.alpha_composite(logo, (38, 26))

    draw = ImageDraw.Draw(img)

    # Top-right golden ribbon badge: FULL MOVIE · EP 1-40
    f_badge = ImageFont.truetype(FONT_SANS_BOLD, 34)
    badge = "FULL MOVIE · EP 1–40"
    bb = draw.textbbox((0, 0), badge, font=f_badge)
    bw, bh = bb[2] - bb[0], bb[3] - bb[1]
    px2, py1 = 1242, 34
    px1, py2 = px2 - (bw + 52), py1 + bh + 28
    draw.rounded_rectangle([px1 + 4, py1 + 5, px2 + 4, py2 + 5], radius=16, fill=(0, 0, 0, 160))
    draw.rounded_rectangle([px1, py1, px2, py2], radius=16, fill=(245, 158, 11, 245), outline=(255, 255, 255, 255), width=3)
    draw.text((px1 + 26, py1 + 10), badge, font=f_badge, fill=(20, 16, 12, 255))

    # Bottom tag pill + bold title
    f_tag = ImageFont.truetype(FONT_SANS_BOLD, 24)
    tag = "COMPLETE 3D FANTASY FILM · 95 MIN · 1080P"
    tx, ty = 46, 518
    tb = draw.textbbox((0, 0), tag, font=f_tag)
    draw.rounded_rectangle([tx, ty, tx + (tb[2] - tb[0]) + 28, ty + (tb[3] - tb[1]) + 14], radius=8, fill=(254, 240, 138, 240))
    draw.text((tx + 14, ty + 5), tag, font=f_tag, fill=(24, 20, 14, 255))

    f_title = ImageFont.truetype(FONT_SANS_BOLD, 60)
    sy = 576
    draw.rounded_rectangle([tx, sy + 8, tx + 10, sy + 66], radius=4, fill=(245, 158, 11, 255))
    draw.text(
        (tx + 24, sy),
        "THE MOVIE — KADAN'S JOURNEY",
        font=f_title,
        fill=(255, 255, 255, 255),
        stroke_width=5,
        stroke_fill=(10, 14, 24, 255),
    )

    draw.rectangle([0, 712, 1280, 720], fill=(245, 158, 11, 255))
    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.convert("RGB").save(out_path, format="JPEG", quality=92, optimize=True)
    print(f"DONE THUMBNAIL -> {out_path} ({out_path.stat().st_size:,} bytes)")


def main():
    parser = argparse.ArgumentParser(description="Build SNSHero: The Movie full feature MP4 & SRT.")
    parser.add_argument("--workers", type=int, default=4, help="Parallel episode render workers")
    parser.add_argument("--force", action="store_true", help="Re-render all segments")
    args = parser.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    SEG_DIR.mkdir(parents=True, exist_ok=True)
    SLIDES_DIR.mkdir(parents=True, exist_ok=True)

    # Step 1: Render Intro & Ending montages
    intro_mp4 = SEG_DIR / "00_intro.mp4"
    if args.force or not intro_mp4.exists():
        intro_slides = make_intro_slides()
        render_montage_with_ost(intro_slides, OST_DIR / "01_main_theme_mr.mp3", intro_mp4, xfade_dur=0.6, ost_vol=0.52)

    ending_mp4 = SEG_DIR / "99_ending.mp4"
    if args.force or not ending_mp4.exists():
        ending_slides = make_ending_slides()
        render_montage_with_ost(ending_slides, OST_DIR / "02_ending_theme_mr.mp3", ending_mp4, xfade_dur=0.7, ost_vol=0.55)

    # Step 2: Render all 34 interstitial cards
    for ep_from, info in sorted(TRANSITIONS.items()):
        if info["type"] in ("LOCATION", "TIME_SKIP"):
            card_mp4 = SEG_DIR / f"card_{ep_from:02d}_to_{ep_from+1:02d}.mp4"
            if args.force or not card_mp4.exists():
                render_interstitial_card(ep_from, info, card_mp4)
    print("DONE 34 interstitial cards")

    # Step 3: Render all 40 clean episodes in parallel
    ep_data: dict[int, dict] = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = {ex.submit(render_clean_episode, ep, args.force): ep for ep in range(1, 41)}
        for fut in concurrent.futures.as_completed(futs):
            res = fut.result()
            ep_data[res["episode"]] = res

    # Step 4: Render 5 DISSOLVE pairs
    dissolve_pairs = [ep for ep, info in sorted(TRANSITIONS.items()) if info["type"] == "DISSOLVE"]
    dissolve_mp4s: dict[int, Path] = {}
    for ep_a in dissolve_pairs:
        ep_b = ep_a + 1
        d_mp4 = SEG_DIR / f"dissolve_{ep_a:02d}_{ep_b:02d}.mp4"
        if args.force or not d_mp4.exists():
            render_dissolve_pair(ep_a, ep_b, ep_data[ep_a]["actual_dur"], d_mp4, xfade_dur=0.5)
        dissolve_mp4s[ep_a] = d_mp4

    # Step 5: Assemble ordered concat list and calculate exact cumulative timeline
    concat_files: list[Path] = []
    timeline_entries: list[dict] = []
    chapters: list[tuple[float, str]] = []
    srt_cues: list[str] = []
    cue_num = 1
    t_offset = 0.0

    # Intro
    intro_dur = ffprobe_duration(intro_mp4)
    concat_files.append(intro_mp4)
    chapters.append((0.0, "Intro — Main Characters & SNSHero.com Credits"))
    timeline_entries.append({"kind": "intro", "file": str(intro_mp4), "t_start": 0.0, "dur": intro_dur})
    t_offset += intro_dur

    def append_ep_srt(ep_num: int, ep_start: float):
        nonlocal cue_num
        ep_info = ep_data[ep_num]
        # Clean title for YouTube chapters
        raw_title = ep_info["title"]
        clean_title = raw_title.replace("Episode ", "Ep ").replace(" — ", ": ")
        chapters.append((ep_start, clean_title))

        for c in ep_info["cuts"]:
            if c.get("muted"):
                continue
            raw_lines = c.get("subtitle_lines")
            if not raw_lines and c.get("spoken_line"):
                raw_lines = [c["spoken_line"]]
            lines = [str(ln).strip() for ln in (raw_lines or []) if str(ln).strip()]
            if not lines:
                continue
            s_t = ep_start + c["t_start"] + 0.08
            rel_e = min(c["dur"] - 0.08, (c["sp_end"] + 0.35) / c["speed"])
            e_t = ep_start + c["t_start"] + rel_e
            e_t = max(s_t + 0.40, min(ep_start + c["t_start"] + c["dur"] - 0.05, e_t))

            speaker = (c.get("speaker") or "").strip()
            if speaker and speaker != "Narrator":
                lines[0] = f"{speaker}: {lines[0]}"

            srt_cues.append(
                f"{cue_num}\n"
                f"{format_srt_ts(s_t)} --> {format_srt_ts(e_t)}\n"
                + "\n".join(lines)
                + "\n"
            )
            cue_num += 1

    ep = 1
    while ep <= 40:
        if ep in dissolve_mp4s:
            ep_b = ep + 1
            d_mp4 = dissolve_mp4s[ep]
            d_dur = ffprobe_duration(d_mp4)
            concat_files.append(d_mp4)

            ep_a_start = t_offset
            ep_b_start = t_offset + ep_data[ep]["actual_dur"] - 0.5
            append_ep_srt(ep, ep_a_start)
            append_ep_srt(ep_b, ep_b_start)

            timeline_entries.append({
                "kind": "dissolve_pair",
                "episodes": [ep, ep_b],
                "file": str(d_mp4),
                "t_start": round(t_offset, 3),
                "dur": round(d_dur, 3),
            })
            t_offset += d_dur
            ep_after = ep_b
            ep += 2
        else:
            e_mp4 = Path(ep_data[ep]["mp4"])
            e_dur = ep_data[ep]["actual_dur"]
            concat_files.append(e_mp4)
            append_ep_srt(ep, t_offset)
            timeline_entries.append({
                "kind": "episode",
                "episode": ep,
                "file": str(e_mp4),
                "t_start": round(t_offset, 3),
                "dur": round(e_dur, 3),
            })
            t_offset += e_dur
            ep_after = ep
            ep += 1

        # Add interstitial card after ep_after if ep_after < 40 and not dissolve
        if ep_after < 40 and ep_after in TRANSITIONS and TRANSITIONS[ep_after]["type"] != "DISSOLVE":
            card_mp4 = SEG_DIR / f"card_{ep_after:02d}_to_{ep_after+1:02d}.mp4"
            c_dur = ffprobe_duration(card_mp4)
            concat_files.append(card_mp4)
            timeline_entries.append({
                "kind": "interstitial",
                "after_episode": ep_after,
                "type": TRANSITIONS[ep_after]["type"],
                "text": TRANSITIONS[ep_after]["text"],
                "file": str(card_mp4),
                "t_start": round(t_offset, 3),
                "dur": round(c_dur, 3),
            })
            t_offset += c_dur

    # Ending
    ending_dur = ffprobe_duration(ending_mp4)
    concat_files.append(ending_mp4)
    chapters.append((t_offset, "Ending — Journey Flashback & SNSHero.com Credits"))
    timeline_entries.append({"kind": "ending", "file": str(ending_mp4), "t_start": round(t_offset, 3), "dur": round(ending_dur, 3)})
    t_offset += ending_dur

    # Step 6: Lossless concat into final full feature MP4
    concat_txt = OUT_DIR / "concat_list.txt"
    concat_txt.write_text("\n".join(f"file '{p}'" for p in concat_files) + "\n", encoding="utf-8")

    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error",
            "-f", "concat", "-safe", "0",
            "-i", str(concat_txt),
            "-c", "copy",
            "-movflags", "+faststart",
            str(FINAL_MP4),
        ],
        check=True,
    )
    final_dur = ffprobe_duration(FINAL_MP4)
    print(f"DONE FINAL MP4 -> {FINAL_MP4} ({final_dur:.2f}s / {final_dur/60:.2f} min, {FINAL_MP4.stat().st_size / (1024**3):.2f} GB)")

    # Step 7: Write unified English SRT
    FINAL_SRT.write_text("\n".join(srt_cues), encoding="utf-8", newline="\n")
    print(f"DONE UNIFIED SRT -> {FINAL_SRT} ({len(srt_cues)} cues)")

    # Step 8: Write chapters & manifest
    chap_lines = [f"{format_chapter_ts(ts)} {title}" for ts, title in chapters]
    CHAPTERS_TXT.write_text("\n".join(chap_lines) + "\n", encoding="utf-8")
    print(f"DONE CHAPTERS -> {CHAPTERS_TXT} ({len(chap_lines)} chapters)")

    MANIFEST_JSON.write_text(
        json.dumps(
            {
                "final_mp4": str(FINAL_MP4),
                "final_srt": str(FINAL_SRT),
                "final_thumb": str(FINAL_THUMB),
                "planned_total_sec": round(t_offset, 3),
                "actual_total_sec": round(final_dur, 3),
                "srt_cue_count": len(srt_cues),
                "chapter_count": len(chap_lines),
                "transitions": TRANSITIONS,
                "timeline": timeline_entries,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )

    # Step 9: Generate official thumbnail
    generate_full_movie_thumbnail(FINAL_THUMB)


if __name__ == "__main__":
    main()
