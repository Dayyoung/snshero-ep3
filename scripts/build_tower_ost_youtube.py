#!/usr/bin/env python3
"""
Builds 1920x1080 character-featured OST covers, 1280x720 YouTube thumbnails,
1080p FFT-equalizer MP4 videos, and English-only YouTube metadata for
SNSHero Tower Battle OST Tracks 13–16 (matching Tracks 01–10 visual layout).
"""

from __future__ import annotations

import argparse
import json
import math
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from build_ost_youtube_assets import (  # noqa: E402
    draw_vinyl,
    encode_with_fft_bars,
    fit_cover,
    load_font,
    paste_char_centered,
    wrap_lines,
)

ROOT = SCRIPT_DIR.parent
HS_ASSETS = ROOT / "public/hs-assets"
OST_MP3_DIR = ROOT / "public/quest-assets/ost"
DOCS_OST_DIR = ROOT / "docs/ost-album"
COVERS_DIR = DOCS_OST_DIR / "covers"
THUMBS_DIR = DOCS_OST_DIR / "thumbnails"
VIDEOS_DIR = ROOT / ".tmp_ost_videos"
META_PATH = DOCS_OST_DIR / "tower_ost_youtube_metadata.json"

TOWER_TRACKS = [
    {
        "no": "13",
        "id": "tower_wave_1",
        "slug": "13_tower_rush_blade",
        "mp3_name": "13_tower_rush_blade.mp3",
        "bg_rel": "bg/pack_altar_bg.webp",
        "chars_rel": ["characters/cutouts/041_Kadan.webp", "characters/cutouts/011_Ignis.webp"],
        "accent_rgb": (108, 212, 255),
        "tint_rgb": (16, 36, 74),
        "title_main": "Starlight Blitz",
        "title_sub": "Tower Wave Battle I — Kadan & Ignis",
        "role_en": "Hero Vanguard · Normal Wave Battle I",
        "cue_en": "Infinite Tower & Trial Arena — Wave Rotation I",
        "yt_title": "[SNSHero OST 13] Starlight Blitz — Tower Wave Battle I (Instrumental) | Official Soundtrack",
        "notes_en": (
            "Fast, upbeat fantasy action RPG battle instrumental (140 BPM) crafted for SNSHero's "
            "Tower Mode normal wave combat, featuring Kadan and Ignis leading the vanguard. "
            "Driving drums, bright starlight synth leads, strings, and crisp electric guitar riffs "
            "keep the combat momentum flowing without vocals."
        ),
    },
    {
        "no": "14",
        "id": "tower_wave_2",
        "slug": "14_tower_gale_stride",
        "mp3_name": "14_tower_gale_stride.mp3",
        "bg_rel": "bg/arena_emerald_wind.webp",
        "chars_rel": ["characters/cutouts/062_Celia.webp", "characters/cutouts/074_Grimli.webp"],
        "accent_rgb": (92, 232, 168),
        "tint_rgb": (14, 52, 40),
        "title_main": "Gale Stride",
        "title_sub": "Tower Wave Battle II — Silia & Grimli",
        "role_en": "Emerald Wind · Normal Wave Battle II",
        "cue_en": "Infinite Tower & Trial Arena — Wave Rotation II",
        "yt_title": "[SNSHero OST 14] Gale Stride — Tower Wave Battle II (Instrumental) | Official Soundtrack",
        "notes_en": (
            "Exhilarating arcade-fantasy action instrumental (146 BPM) built for SNSHero's "
            "Tower Mode wave rotation with Silia and Grimli. Punchy percussion, soaring violin "
            "and flute melodies, and high-tempo melodic rock rhythm deliver nonstop arena energy."
        ),
    },
    {
        "no": "15",
        "id": "tower_boss_1",
        "slug": "15_tower_warden_clash",
        "mp3_name": "15_tower_warden_clash.mp3",
        "bg_rel": "bg/arena_crimson_forge.webp",
        "chars_rel": ["characters/cutouts/040_Colossus.webp", "characters/cutouts/060_Death_Knight_Artus.webp"],
        "accent_rgb": (255, 168, 84),
        "tint_rgb": (58, 22, 18),
        "title_main": "Warden's Siege",
        "title_sub": "Tower Boss Battle I — Colossus & Artus",
        "role_en": "Tower Guardians · Boss Battle I",
        "cue_en": "Infinite Tower & Trial Arena — Boss Rotation I",
        "yt_title": "[SNSHero OST 15] Warden's Siege — Tower Boss Battle I (Instrumental) | Official Soundtrack",
        "notes_en": (
            "Grand, urgent orchestral-rock boss battle instrumental (150 BPM) triggered when Tower "
            "guardians Colossus and Artus enter the arena. Thunderous taiko war drums, dramatic "
            "brass stabs, and rapid string ostinatos heighten every boss clash."
        ),
    },
    {
        "no": "16",
        "id": "tower_boss_2",
        "slug": "16_tower_abyss_overdrive",
        "mp3_name": "16_tower_abyss_overdrive.mp3",
        "bg_rel": "bg/pack_altar_bg.webp",
        "chars_rel": ["bosses/cutouts/boss_abyss_lucian.webp"],
        "accent_rgb": (196, 132, 255),
        "tint_rgb": (32, 16, 56),
        "title_main": "Abyssal Overdrive",
        "title_sub": "Tower Boss Battle II — Abyss Lucian",
        "role_en": "Infinite Tower Overlord · Boss Battle II",
        "cue_en": "Infinite Tower & Trial Arena — Boss Rotation II",
        "yt_title": "[SNSHero OST 16] Abyssal Overdrive — Tower Boss Battle II (Instrumental) | Official Soundtrack",
        "notes_en": (
            "Relentless, climactic symphonic-metal boss battle instrumental (156 BPM) for SNSHero's "
            "highest Tower Mode boss encounters against Abyss Lucian. Urgent timpani, blazing "
            "dual-guitar leads, and soaring dark-heroic brass drive the final showdown."
        ),
    },
]


def format_duration(seconds: float) -> tuple[int, str]:
    total = int(round(seconds))
    return total, f"{total // 60}:{total % 60:02d}"


def build_english_description(spec: dict, dur_label: str) -> str:
    return (
        f"SNSHero Official Original Soundtrack — Track {spec['no']}/16\n"
        f"{spec['yt_title']}\n\n"
        f"In-Game Cue: {spec['cue_en']}\n"
        f"Featured Characters: {spec['title_sub']}\n"
        f"Duration: {dur_label} (Pure Instrumental / No Vocals)\n\n"
        f"Track Notes:\n"
        f"{spec['notes_en']}\n\n"
        "Tower Battle OST Quartet (Tracks 13–16):\n"
        "13. Starlight Blitz — Tower Wave Battle I (Kadan & Ignis)\n"
        "14. Gale Stride — Tower Wave Battle II (Silia & Grimli)\n"
        "15. Warden's Siege — Tower Boss Battle I (Colossus & Artus)\n"
        "16. Abyssal Overdrive — Tower Boss Battle II (Abyss Lucian)\n\n"
        "Play SNSHero FREE in your browser (zero install): https://snshero.com/quest?lang=en\n"
        "Official Web Novel (40 Episodes): https://snshero.com/book?lang=en\n"
        "Official Webtoon: https://snshero.com/webtoon?lang=en\n\n"
        "#SNSHero #GameOST #RPGMusic #BossMusic #BattleTheme #Instrumental #OriginalSoundtrack #IndieGameOST"
    )


def paste_single_char_fit(box_img: Image.Image, char_path: Path, box_size: int) -> None:
    with Image.open(char_path).convert("RGBA") as ch:
        cw, ch_h = ch.size
        scale = min((box_size * 0.90) / ch_h, (box_size * 0.92) / cw)
        tw, th = int(round(cw * scale)), int(round(ch_h * scale))
        resized = ch.resize((tw, th), Image.Resampling.LANCZOS)
        x = (box_size - tw) // 2
        y = max(0, box_size - th)
        layer = Image.new("RGBA", box_img.size, (0, 0, 0, 0))
        layer.paste(resized, (x, y), resized)
        box_img.alpha_composite(layer)


def render_tower_cover(spec: dict, dur_label: str, include_static_bars: bool = True) -> Image.Image:
    W, H = 1920, 1080
    accent = spec["accent_rgb"]
    tint = spec["tint_rgb"]

    with Image.open(HS_ASSETS / spec["bg_rel"]).convert("RGBA") as bg_src:
        bg = fit_cover(bg_src, W, H).filter(ImageFilter.GaussianBlur(radius=6))
    bg = ImageEnhance.Brightness(bg).enhance(0.42)
    bg = ImageEnhance.Contrast(bg).enhance(1.12)

    overlay = Image.new("RGBA", (W, H), (*tint, 140))
    canvas = Image.alpha_composite(bg, overlay)

    vignette = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    vd = ImageDraw.Draw(vignette)
    for x in range(W):
        a_right = int(max(0, min(190, ((x - 720) / 720) * 165)))
        a_edge = int(abs(x - W / 2) / (W / 2) * 55)
        vd.line([(x, 0), (x, H)], fill=(8, 9, 16, min(225, a_right + a_edge)))
    for y in range(0, 200):
        vd.line([(0, y), (W, y)], fill=(6, 7, 12, int((1 - y / 200) * 90)))
    for y in range(H - 220, H):
        vd.line([(0, y), (W, y)], fill=(6, 7, 12, int(((y - (H - 220)) / 220) * 140)))
    canvas = Image.alpha_composite(canvas, vignette)

    frame = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    fd = ImageDraw.Draw(frame)
    fd.rectangle((24, 24, W - 24, H - 24), outline=(*accent, 95), width=2)
    canvas = Image.alpha_composite(canvas, frame)

    # Vinyl disc peeking right of square album sleeve
    sleeve_size = 640
    sleeve_x = 100
    sleeve_y = (H - sleeve_size) // 2
    draw_vinyl(canvas, sleeve_x + sleeve_size - 10, sleeve_y + sleeve_size // 2, 300, accent, spec["no"])

    # Sleeve drop shadow
    sh_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sh_d = ImageDraw.Draw(sh_layer)
    sh_d.rectangle(
        (sleeve_x + 14, sleeve_y + 18, sleeve_x + sleeve_size + 14, sleeve_y + sleeve_size + 18),
        fill=(0, 0, 0, 170),
    )
    sh_layer = sh_layer.filter(ImageFilter.GaussianBlur(radius=14))
    canvas = Image.alpha_composite(canvas, sh_layer)

    # Square album sleeve with background + spotlight + official characters
    sleeve = Image.new("RGBA", (sleeve_size, sleeve_size), (14, 16, 26, 255))
    with Image.open(HS_ASSETS / spec["bg_rel"]).convert("RGBA") as sbg:
        s_crop = fit_cover(sbg, sleeve_size, sleeve_size)
        s_crop = ImageEnhance.Brightness(s_crop).enhance(0.75)
        sleeve.alpha_composite(s_crop)

    glow = Image.new("RGBA", (sleeve_size, sleeve_size), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for r in range(300, 20, -25):
        a = int((1 - r / 300) * 95)
        gd.ellipse(
            (sleeve_size // 2 - r, sleeve_size // 2 - r, sleeve_size // 2 + r, sleeve_size // 2 + r),
            fill=(*accent, a),
        )
    sleeve = Image.alpha_composite(sleeve, glow)

    chars = spec["chars_rel"]
    if len(chars) == 2:
        paste_char_centered(sleeve, HS_ASSETS / chars[0], sleeve_size, 0.30, 0.80)
        paste_char_centered(sleeve, HS_ASSETS / chars[1], sleeve_size, 0.70, 0.78)
    else:
        paste_single_char_fit(sleeve, HS_ASSETS / chars[0], sleeve_size)

    scrim = Image.new("RGBA", (sleeve_size, sleeve_size), (0, 0, 0, 0))
    sd = ImageDraw.Draw(scrim)
    for y in range(sleeve_size - 160, sleeve_size):
        alpha = int(((y - (sleeve_size - 160)) / 160) * 195)
        sd.line([(0, y), (sleeve_size, y)], fill=(8, 10, 18, alpha))
    sd.rectangle((0, 0, sleeve_size - 1, sleeve_size - 1), outline=(*accent, 235), width=4)
    sd.rectangle((10, 10, sleeve_size - 11, sleeve_size - 11), outline=(255, 255, 255, 45), width=1)
    sleeve = Image.alpha_composite(sleeve, scrim)
    canvas.alpha_composite(sleeve, (sleeve_x, sleeve_y))

    # Right-column 100% English typography
    txt_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(txt_layer)
    rx = 1070
    max_tw = W - rx - 80

    f_badge = load_font(26, 6)
    badge_txt = f"SNSHero OFFICIAL OST  ·  TRACK {spec['no']} / 16"
    bb = d.textbbox((0, 0), badge_txt, font=f_badge)
    bw, bh = bb[2] - bb[0] + 44, bb[3] - bb[1] + 24
    by = 215
    d.rectangle((rx, by, rx + bw, by + bh), fill=(18, 20, 32, 235), outline=(*accent, 240), width=2)
    d.text((rx + 22, by + 11), badge_txt, font=f_badge, fill=(*accent, 255))

    f_title = load_font(62, 14)
    title_y = by + bh + 38
    title_lines = wrap_lines(d, spec["title_main"], f_title, max_tw)
    if len(title_lines) > 2:
        f_title = load_font(52, 14)
        title_lines = wrap_lines(d, spec["title_main"], f_title, max_tw)
    for line in title_lines:
        d.text((rx + 3, title_y + 4), line, font=f_title, fill=(0, 0, 0, 190))
        d.text((rx, title_y), line, font=f_title, fill=(253, 252, 252, 255))
        title_y += int(f_title.size * 1.24)

    f_sub = load_font(30, 4)
    sub_lines = wrap_lines(d, spec["title_sub"], f_sub, max_tw)
    sub_y = title_y + 12
    for line in sub_lines:
        d.text((rx, sub_y), line, font=f_sub, fill=(*accent, 245))
        sub_y += int(f_sub.size * 1.28)

    div_y = sub_y + 24
    d.rectangle((rx, div_y, rx + 260, div_y + 4), fill=(*accent, 255))
    d.rectangle((rx + 274, div_y + 1, rx + max_tw, div_y + 3), fill=(255, 255, 255, 55))

    f_role = load_font(30, 6)
    f_cue = load_font(25, 2)
    role_y = div_y + 34
    d.text((rx, role_y), spec["role_en"], font=f_role, fill=(244, 240, 232, 255))
    cue_y = role_y + 46
    for line in wrap_lines(d, spec["cue_en"], f_cue, max_tw):
        d.text((rx, cue_y), line, font=f_cue, fill=(195, 200, 214, 240))
        cue_y += 34

    # Equalizer well matching Tracks 01–10 (rx=1070, bar_y=775 -> overlay_x=1074, overlay_y=772, eq_w=328, eq_h=56)
    bar_y = 775
    num_bars = 20
    d.rectangle(
        (rx, bar_y - 6, rx + 336, bar_y + 60),
        fill=(10, 12, 22, 185),
        outline=(*accent, 110),
        width=1,
    )
    if include_static_bars:
        for i in range(num_bars):
            ratio = 0.25 + 0.75 * abs(math.sin((i + int(spec["no"]) * 2) * 0.48) * math.cos(i * 0.21))
            bh_px = int(50 * ratio)
            bx = rx + 8 + i * 16
            d.rectangle(
                (bx, bar_y + (54 - bh_px), bx + 9, bar_y + 54),
                fill=(*accent, 225 if i % 3 else 145),
            )

    f_meta = load_font(23, 6)
    d.text(
        (rx + 358, bar_y + 18),
        f"DURATION  {dur_label}  ·  INSTRUMENTAL",
        font=f_meta,
        fill=(235, 236, 244, 235),
    )

    f_foot = load_font(23, 0)
    d.text(
        (rx, 872),
        "SNSHero Official Original Soundtrack  ·  https://snshero.com/quest?lang=en",
        font=f_foot,
        fill=(165, 172, 190, 220),
    )

    canvas = Image.alpha_composite(canvas, txt_layer)
    return canvas.convert("RGB")


def main() -> None:
    parser = argparse.ArgumentParser(description="Build character-featured Tower OST covers, thumbnails & 1080p MP4s")
    parser.add_argument("--covers-only", action="store_true", help="Only generate covers, thumbnails, and metadata")
    args = parser.parse_args()

    COVERS_DIR.mkdir(parents=True, exist_ok=True)
    THUMBS_DIR.mkdir(parents=True, exist_ok=True)
    VIDEOS_DIR.mkdir(parents=True, exist_ok=True)

    metadata = []

    for spec in TOWER_TRACKS:
        mp3_path = OST_MP3_DIR / spec["mp3_name"]
        if not mp3_path.exists():
            raise FileNotFoundError(f"Missing MP3: {mp3_path}")

        dur_raw = float(
            subprocess.check_output(
                [
                    "ffprobe",
                    "-v",
                    "error",
                    "-show_entries",
                    "format=duration",
                    "-of",
                    "csv=p=0",
                    str(mp3_path),
                ],
                text=True,
            ).strip()
        )
        dur_sec, dur_label = format_duration(dur_raw)

        cover_path = COVERS_DIR / f"{spec['no']}_cover.jpg"
        thumb_path = THUMBS_DIR / f"{spec['no']}_thumb.jpg"
        mp4_path = VIDEOS_DIR / f"{spec['slug']}.mp4"
        bg_png_path = VIDEOS_DIR / f"{spec['slug']}_bg.png"

        print(f"[{spec['no']}] Rendering character-featured cover & thumbnail ({spec['title_main']})...", flush=True)
        cover_img = render_tower_cover(spec, dur_label, include_static_bars=True)
        cover_img.save(cover_path, "JPEG", quality=93, optimize=True)

        thumb_img = cover_img.resize((1280, 720), Image.Resampling.LANCZOS)
        thumb_img.save(thumb_path, "JPEG", quality=90, optimize=True)

        if not args.covers_only:
            render_tower_cover(spec, dur_label, include_static_bars=False).save(bg_png_path, "PNG")
            print(f"[{spec['no']}] Rendering 1080p MP4 ({dur_label}, {dur_sec}s) -> {mp4_path.name}", flush=True)
            encode_with_fft_bars(
                bg_png=bg_png_path,
                mp3_path=mp3_path,
                mp4_path=mp4_path,
                accent_rgb=spec["accent_rgb"],
                eq_w=328,
                eq_h=56,
                overlay_x=1074,
                overlay_y=772,
                num_bars=20,
                fps=24,
            )
            bg_png_path.unlink(missing_ok=True)

        metadata.append(
            {
                "no": spec["no"],
                "id": spec["id"],
                "slug": spec["slug"],
                "mp3_name": spec["mp3_name"],
                "duration_sec": dur_sec,
                "duration_label": dur_label,
                "title": spec["yt_title"],
                "description": build_english_description(spec, dur_label),
                "cover_path": str(cover_path),
                "thumb_path": str(thumb_path),
                "mp4_path": str(mp4_path),
            }
        )

    META_PATH.write_text(json.dumps(metadata, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"DONE: Wrote metadata at {META_PATH}", flush=True)


if __name__ == "__main__":
    main()
