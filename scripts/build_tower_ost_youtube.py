#!/usr/bin/env python3
"""
Builds 1920x1080 covers, 1280x720 YouTube thumbnails, 1080p FFT-equalizer MP4 videos,
and English-only YouTube metadata for SNSHero Tower Battle OST Tracks 13–16.
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from build_ost_youtube_assets import encode_with_fft_bars, fit_cover  # noqa: E402

ROOT = SCRIPT_DIR.parent
OST_MP3_DIR = ROOT / "public/quest-assets/ost"
DOCS_OST_DIR = ROOT / "docs/ost-album"
COVERS_DIR = DOCS_OST_DIR / "covers"
THUMBS_DIR = DOCS_OST_DIR / "thumbnails"
VIDEOS_DIR = ROOT / ".tmp_ost_videos"
META_PATH = DOCS_OST_DIR / "tower_ost_youtube_metadata.json"

RAW_DOWNLOADS_DIR = Path(
    "/Users/dayyoung/.gemini/antigravity/brain/645fdb25-658e-4cfd-b71e-a94a2d0b19d9/browser_sandbox/downloads"
)

TOWER_TRACKS = [
    {
        "no": "13",
        "id": "tower_wave_1",
        "slug": "13_tower_rush_blade",
        "mp3_name": "13_tower_rush_blade.mp3",
        "raw_image": "Knight_dashing_in_battle_tower_1c23f604.jpg",
        "yt_title": "[SNSHero OST 13] Starlight Blitz — Tower Wave Battle I (Instrumental) | Official Soundtrack",
        "cue_en": "Infinite Tower & Trial Arena — Normal Wave Battle Rotation I",
        "notes_en": (
            "Fast, upbeat fantasy action RPG battle instrumental (140 BPM) crafted for SNSHero's "
            "Tower Mode normal wave combat. Driving drums, bright starlight synth leads, strings, "
            "and crisp electric guitar riffs keep the combat momentum flowing without vocals."
        ),
        "accent_rgb": (108, 212, 255),
    },
    {
        "no": "14",
        "id": "tower_wave_2",
        "slug": "14_tower_gale_stride",
        "mp3_name": "14_tower_gale_stride.mp3",
        "raw_image": "Mage_fighting_in_wind_arena_f67e4dac.jpg",
        "yt_title": "[SNSHero OST 14] Gale Stride — Tower Wave Battle II (Instrumental) | Official Soundtrack",
        "cue_en": "Infinite Tower & Trial Arena — Normal Wave Battle Rotation II",
        "notes_en": (
            "Exhilarating arcade-fantasy action instrumental (146 BPM) built for SNSHero's "
            "Tower Mode wave rotation. Punchy percussion, soaring violin and flute melodies, and "
            "high-tempo melodic rock rhythm deliver nonstop arena energy."
        ),
        "accent_rgb": (92, 232, 168),
    },
    {
        "no": "15",
        "id": "tower_boss_1",
        "slug": "15_tower_warden_clash",
        "mp3_name": "15_tower_warden_clash.mp3",
        "raw_image": "Armored_boss_clashing_with_blades_0b7b63c7.jpg",
        "yt_title": "[SNSHero OST 15] Warden's Siege — Tower Boss Battle I (Instrumental) | Official Soundtrack",
        "cue_en": "Infinite Tower & Trial Arena — Tower Boss Battle Rotation I",
        "notes_en": (
            "Grand, urgent orchestral-rock boss battle instrumental (150 BPM) triggered when Tower "
            "guardians enter the arena. Thunderous taiko war drums, dramatic brass stabs, and rapid "
            "string ostinatos heighten the clash against armored colossi."
        ),
        "accent_rgb": (255, 168, 84),
    },
    {
        "no": "16",
        "id": "tower_boss_2",
        "slug": "16_tower_abyss_overdrive",
        "mp3_name": "16_tower_abyss_overdrive.mp3",
        "raw_image": "Hero_fighting_void_overlord_9b448ee8.jpg",
        "yt_title": "[SNSHero OST 16] Abyssal Overdrive — Tower Boss Battle II (Instrumental) | Official Soundtrack",
        "cue_en": "Infinite Tower & Trial Arena — Tower Boss Battle Rotation II",
        "notes_en": (
            "Relentless, climactic symphonic-metal boss battle instrumental (156 BPM) for SNSHero's "
            "highest Tower Mode boss encounters. Urgent timpani, blazing dual-guitar leads, and "
            "soaring dark-heroic brass drive the final showdown."
        ),
        "accent_rgb": (196, 132, 255),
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
        f"Duration: {dur_label} (Pure Instrumental / No Vocals)\n\n"
        f"Track Notes:\n"
        f"{spec['notes_en']}\n\n"
        "Tower Battle OST Quartet (Tracks 13–16):\n"
        "13. Starlight Blitz — Tower Wave Battle I (Normal Wave Rotation)\n"
        "14. Gale Stride — Tower Wave Battle II (Normal Wave Rotation)\n"
        "15. Warden's Siege — Tower Boss Battle I (Tower Boss Rotation)\n"
        "16. Abyssal Overdrive — Tower Boss Battle II (Tower Boss Rotation)\n\n"
        "Play SNSHero FREE in your browser (zero install): https://snshero.com/quest?lang=en\n"
        "Official Web Novel (40 Episodes): https://snshero.com/book?lang=en\n"
        "Official Webtoon: https://snshero.com/webtoon?lang=en\n\n"
        "#SNSHero #GameOST #RPGMusic #BossMusic #BattleTheme #Instrumental #OriginalSoundtrack #IndieGameOST"
    )


def add_subtle_eq_backdrop(base_img: Image.Image, x: int, y: int, w: int, h: int, accent: tuple[int, int, int]) -> Image.Image:
    out = base_img.convert("RGBA")
    overlay = Image.new("RGBA", out.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)
    pad_x, pad_y = 14, 10
    d.rounded_rectangle(
        [x - pad_x, y - pad_y, x + w + pad_x, y + h + pad_y],
        radius=10,
        fill=(10, 12, 20, 165),
        outline=(*accent, 140),
        width=2,
    )
    return Image.alpha_composite(out, overlay).convert("RGB")


def main() -> None:
    COVERS_DIR.mkdir(parents=True, exist_ok=True)
    THUMBS_DIR.mkdir(parents=True, exist_ok=True)
    VIDEOS_DIR.mkdir(parents=True, exist_ok=True)

    metadata = []
    eq_w, eq_h = 472, 42
    overlay_x, overlay_y = 1404, 1006

    for spec in TOWER_TRACKS:
        raw_img_path = RAW_DOWNLOADS_DIR / spec["raw_image"]
        mp3_path = OST_MP3_DIR / spec["mp3_name"]
        if not raw_img_path.exists():
            raise FileNotFoundError(f"Missing raw thumbnail image: {raw_img_path}")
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

        with Image.open(raw_img_path) as im:
            rgb = im.convert("RGB")
            cover_img = fit_cover(rgb, 1920, 1080)
            cover_img.save(cover_path, "JPEG", quality=93, optimize=True)

            thumb_img = fit_cover(rgb, 1280, 720)
            thumb_img.save(thumb_path, "JPEG", quality=90, optimize=True)

            video_bg = add_subtle_eq_backdrop(cover_img, overlay_x, overlay_y, eq_w, eq_h, spec["accent_rgb"])
            video_bg.save(bg_png_path, "PNG")

        print(f"[{spec['no']}] Rendering 1080p MP4 ({dur_label}, {dur_sec}s) -> {mp4_path.name}", flush=True)
        encode_with_fft_bars(
            bg_png=bg_png_path,
            mp3_path=mp3_path,
            mp4_path=mp4_path,
            accent_rgb=spec["accent_rgb"],
            eq_w=eq_w,
            eq_h=eq_h,
            overlay_x=overlay_x,
            overlay_y=overlay_y,
            num_bars=30,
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
    print(f"DONE: Built 4 covers, thumbnails, MP4s, and metadata at {META_PATH}", flush=True)


if __name__ == "__main__":
    main()
