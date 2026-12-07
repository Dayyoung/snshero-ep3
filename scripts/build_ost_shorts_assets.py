#!/usr/bin/env python3
"""
Builds 10 vertical 9:16 (1080x1920) mobile-safe OST Shorts cover frames,
58-second chorus highlight MP4 videos (.tmp_ost_shorts/), and bilingual Shorts metadata
(docs/ost-album/youtube_shorts_metadata.json) linking back to the full OST tracks & playlist.
"""

from __future__ import annotations

import json
import math
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

PROJECT_ROOT = Path("/Users/dayyoung/project/snshero")
sys.path.insert(0, str(PROJECT_ROOT / "scripts"))

from build_ost_youtube_assets import (  # noqa: E402
    DOCS_OST_DIR,
    HS_ASSETS,
    OST_MP3_DIR,
    TRACKS,
    TrackSpec,
    draw_vinyl,
    fit_cover,
    load_font,
    paste_char_centered,
    wrap_lines,
)

SHORTS_COVERS_DIR = DOCS_OST_DIR / "shorts_covers"
SHORTS_VIDEOS_DIR = PROJECT_ROOT / ".tmp_ost_shorts"
SHORTS_META_PATH = DOCS_OST_DIR / "youtube_shorts_metadata.json"
FULL_UPLOADED_PATH = DOCS_OST_DIR / "youtube_uploaded.json"
FULL_PLAYLIST_URL = "https://www.youtube.com/playlist?list=PLfSr_CChNqK4"


def render_shorts_cover(spec: TrackSpec) -> Image.Image:
    W, H = 1080, 1920
    with Image.open(HS_ASSETS / spec.bg_rel).convert("RGBA") as bg_src:
        bg = fit_cover(bg_src, W, H).filter(ImageFilter.GaussianBlur(radius=8))
    bg = ImageEnhance.Brightness(bg).enhance(0.40)
    bg = ImageEnhance.Contrast(bg).enhance(1.12)

    overlay = Image.new("RGBA", (W, H), (*spec.tint_rgb, 145))
    canvas = Image.alpha_composite(bg, overlay)

    # Vertical vignette & bottom scrim
    vignette = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    vd = ImageDraw.Draw(vignette)
    for y in range(H):
        if y < 220:
            a = int((1 - y / 220) * 145)
        elif y > 920:
            a = int(min(220, ((y - 920) / 560) * 205))
        else:
            a = 30
        vd.line([(0, y), (W, y)], fill=(7, 8, 15, a))
    canvas = Image.alpha_composite(canvas, vignette)

    # Outer gold frame
    frame = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    fd = ImageDraw.Draw(frame)
    fd.rectangle((22, 22, W - 22, H - 22), outline=(*spec.accent_rgb, 100), width=2)
    canvas = Image.alpha_composite(canvas, frame)

    # Top safe badge (y=145)
    txt_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(txt_layer)
    f_badge = load_font(26, 6)
    badge_txt = f"SNSHero OFFICIAL OST SHORTS  ·  TRACK {spec.no} / 10"
    bb = d.textbbox((0, 0), badge_txt, font=f_badge)
    bw, bh = bb[2] - bb[0] + 48, bb[3] - bb[1] + 24
    bx, by = (W - bw) // 2, 145
    d.rectangle((bx, by, bx + bw, by + bh), fill=(18, 20, 32, 235), outline=(*spec.accent_rgb, 240), width=2)
    d.text((bx + 24, by + 11), badge_txt, font=f_badge, fill=(*spec.accent_rgb, 255))
    canvas = Image.alpha_composite(canvas, txt_layer)

    # Center square album sleeve + peeking vinyl on right
    sleeve_size = 640
    sleeve_x = 120
    sleeve_y = 250
    draw_vinyl(canvas, sleeve_x + sleeve_size - 15, sleeve_y + sleeve_size // 2, 275, spec.accent_rgb, spec.no)

    sh_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sh_d = ImageDraw.Draw(sh_layer)
    sh_d.rectangle(
        (sleeve_x + 12, sleeve_y + 16, sleeve_x + sleeve_size + 12, sleeve_y + sleeve_size + 16),
        fill=(0, 0, 0, 175),
    )
    sh_layer = sh_layer.filter(ImageFilter.GaussianBlur(radius=14))
    canvas = Image.alpha_composite(canvas, sh_layer)

    sleeve = Image.new("RGBA", (sleeve_size, sleeve_size), (14, 16, 26, 255))
    with Image.open(HS_ASSETS / spec.bg_rel).convert("RGBA") as sbg:
        s_crop = fit_cover(sbg, sleeve_size, sleeve_size)
        s_crop = ImageEnhance.Brightness(s_crop).enhance(0.75)
        sleeve.alpha_composite(s_crop)

    glow = Image.new("RGBA", (sleeve_size, sleeve_size), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for r in range(280, 20, -25):
        a = int((1 - r / 280) * 95)
        gd.ellipse(
            (sleeve_size // 2 - r, sleeve_size // 2 - r, sleeve_size // 2 + r, sleeve_size // 2 + r),
            fill=(*spec.accent_rgb, a),
        )
    sleeve = Image.alpha_composite(sleeve, glow)

    if len(spec.chars_rel) == 2:
        paste_char_centered(sleeve, HS_ASSETS / spec.chars_rel[0], sleeve_size, 0.34, 0.88)
        paste_char_centered(sleeve, HS_ASSETS / spec.chars_rel[1], sleeve_size, 0.68, 0.85)
    else:
        paste_char_centered(sleeve, HS_ASSETS / spec.chars_rel[0], sleeve_size, 0.50, 0.92)

    scrim = Image.new("RGBA", (sleeve_size, sleeve_size), (0, 0, 0, 0))
    sd = ImageDraw.Draw(scrim)
    for y in range(sleeve_size - 150, sleeve_size):
        alpha = int(((y - (sleeve_size - 150)) / 150) * 195)
        sd.line([(0, y), (sleeve_size, y)], fill=(8, 10, 18, alpha))
    sd.rectangle((0, 0, sleeve_size - 1, sleeve_size - 1), outline=(*spec.accent_rgb, 235), width=4)
    sd.rectangle((10, 10, sleeve_size - 11, sleeve_size - 11), outline=(255, 255, 255, 45), width=1)
    sleeve = Image.alpha_composite(sleeve, scrim)
    canvas.alpha_composite(sleeve, (sleeve_x, sleeve_y))

    # Lower-middle safe zone typography (y=950..1510, strictly above Shorts bottom UI overlay)
    txt2 = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d2 = ImageDraw.Draw(txt2)
    margin_x = 85
    max_tw = W - margin_x * 2

    # Dark card backing behind lower text for crisp contrast
    d2.rectangle((56, 945, W - 56, 1525), fill=(10, 12, 20, 195), outline=(*spec.accent_rgb, 110), width=1)

    f_title = load_font(54, 14)
    ty = 985
    t_lines = wrap_lines(d2, spec.title_ko, f_title, max_tw)
    if len(t_lines) > 2:
        f_title = load_font(46, 14)
        t_lines = wrap_lines(d2, spec.title_ko, f_title, max_tw)
    for line in t_lines:
        tw = d2.textbbox((0, 0), line, font=f_title)[2]
        tx = (W - tw) // 2
        d2.text((tx + 2, ty + 3), line, font=f_title, fill=(0, 0, 0, 200))
        d2.text((tx, ty), line, font=f_title, fill=(253, 252, 252, 255))
        ty += int(f_title.size * 1.24)

    f_en = load_font(28, 4)
    en_y = ty + 10
    for line in wrap_lines(d2, spec.title_en, f_en, max_tw):
        ew = d2.textbbox((0, 0), line, font=f_en)[2]
        d2.text(((W - ew) // 2, en_y), line, font=f_en, fill=(*spec.accent_rgb, 245))
        en_y += int(f_en.size * 1.30)

    div_y = en_y + 20
    d2.rectangle(((W - 360) // 2, div_y, (W + 360) // 2, div_y + 3), fill=(*spec.accent_rgb, 235))

    f_role = load_font(27, 6)
    role_y = div_y + 24
    rw = d2.textbbox((0, 0), spec.role_ko, font=f_role)[2]
    d2.text(((W - rw) // 2, role_y), spec.role_ko, font=f_role, fill=(238, 235, 228, 255))

    # Decorative equalizer bars centered
    bar_y = 1365
    num_bars = 26
    total_bar_w = num_bars * 16 - 7
    bx0 = (W - total_bar_w) // 2
    for i in range(num_bars):
        ratio = 0.25 + 0.75 * abs(math.sin((i + int(spec.no) * 2) * 0.48) * math.cos(i * 0.21))
        bh_px = int(52 * ratio)
        bx = bx0 + i * 16
        d2.rectangle((bx, bar_y + (52 - bh_px), bx + 9, bar_y + 52), fill=(*spec.accent_rgb, 230 if i % 3 else 150))

    f_foot = load_font(23, 6)
    foot_txt = "58s HIGHLIGHT  ·  FULL OST ON @snshero  ·  snshero.com"
    fw = d2.textbbox((0, 0), foot_txt, font=f_foot)[2]
    d2.text(((W - fw) // 2, 1455), foot_txt, font=f_foot, fill=(215, 218, 230, 235))

    canvas = Image.alpha_composite(canvas, txt2)
    return canvas.convert("RGB")


def build_shorts_title(spec: TrackSpec) -> str:
    t = f"[SNSHero OST {spec.no}] {spec.title_ko} | 눈히어로 공식 OST #Shorts"
    if len(t) > 99:
        t = f"[SNSHero OST {spec.no}] {spec.title_ko} #Shorts"[:99]
    return t


def build_shorts_description(spec: TrackSpec, full_url: str) -> str:
    return (
        f"🎵 [눈히어로 SNSHero 공식 OST 쇼츠 · Track {spec.no}/10 · 58s Highlight]\n"
        f"{spec.title_ko}\n"
        f"{spec.title_en}\n\n"
        f"📌 {spec.role_ko} ({spec.cue_ko})\n"
        f"🎧 풀버전(Full Version) 바로 듣기: {full_url}\n"
        f"📀 전 10곡 공식 OST 앨범 재생목록: {FULL_PLAYLIST_URL}\n\n"
        f"🇰🇷 {spec.story_ko}\n"
        f"🌐 {spec.story_en}\n\n"
        f"⚔️ 무료 카드 배틀 RPG & 인게임 OST 감상:\n"
        f"https://snshero.com/quest\n\n"
        f"#Shorts #SNSHero #눈히어로 #눈히어로OST #GameOST #RPGMusic #OriginalSoundtrack"
    )


def main() -> None:
    SHORTS_COVERS_DIR.mkdir(parents=True, exist_ok=True)
    SHORTS_VIDEOS_DIR.mkdir(parents=True, exist_ok=True)

    full_tracks: dict = {}
    if FULL_UPLOADED_PATH.exists():
        full_tracks = json.loads(FULL_UPLOADED_PATH.read_text(encoding="utf-8")).get("tracks", {})

    metadata: list[dict[str, str]] = []
    for spec in TRACKS:
        cover_path = SHORTS_COVERS_DIR / f"{spec.no}_short_cover.jpg"
        mp3_path = OST_MP3_DIR / spec.mp3_name
        mp4_path = SHORTS_VIDEOS_DIR / f"{spec.slug}_short.mp4"
        full_url = full_tracks.get(spec.no, {}).get("url", FULL_PLAYLIST_URL)

        print(f"[{spec.no}/10] Rendering 9:16 Shorts cover -> {cover_path.name}...", flush=True)
        img = render_shorts_cover(spec)
        img.save(cover_path, "JPEG", quality=92, optimize=True)

        print(f"[{spec.no}/10] Encoding 58s vertical MP4 -> {mp4_path.name}...", flush=True)
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-v",
                "error",
                "-loop",
                "1",
                "-framerate",
                "2",
                "-i",
                str(cover_path),
                "-ss",
                "45",
                "-t",
                "58",
                "-i",
                str(mp3_path),
                "-t",
                "58",
                "-c:v",
                "libx264",
                "-preset",
                "veryfast",
                "-tune",
                "stillimage",
                "-crf",
                "20",
                "-pix_fmt",
                "yuv420p",
                "-af",
                "afade=t=in:st=0:d=1.5,afade=t=out:st=55.5:d=2.5",
                "-c:a",
                "aac",
                "-b:a",
                "192k",
                "-shortest",
                "-movflags",
                "+faststart",
                str(mp4_path),
            ],
            check=True,
        )

        metadata.append(
            {
                "no": spec.no,
                "slug": f"{spec.slug}_short",
                "title": build_shorts_title(spec),
                "description": build_shorts_description(spec, full_url),
                "cover_path": str(cover_path),
                "mp4_path": str(mp4_path),
                "full_url": full_url,
            }
        )

    SHORTS_META_PATH.write_text(json.dumps(metadata, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"✅ All 10 vertical 9:16 Shorts covers, 58s MP4s, and metadata written to {SHORTS_META_PATH}", flush=True)


if __name__ == "__main__":
    main()
