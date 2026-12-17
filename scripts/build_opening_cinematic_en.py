#!/usr/bin/env python3
"""Assemble SNSHero English 3D CGI Opening Cinematic (~47s, 1920x1080 30fps).

Inputs : output/movie_3d/opening_cinematic_en/{keyframes/kf0N.png, clips_sync/sync0N.mp4}
Outputs: MP4, SRT, overlays, cutscenes/, thumbnail, verify_frames/ (same folder).
"""
import json
import os
import shutil
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

ROOT = Path("/Users/dayyoung/project/snshero")
WORK = ROOT / "output/movie_3d/opening_cinematic_en"
LOGO = ROOT / "public/hs-assets/brand/logo-en.webp"
OST = ROOT / "public/quest-assets/ost/01_main_theme_mr.mp3"
FONT_BOLD = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"
FONT_BLACK = "/System/Library/Fonts/Supplemental/Arial Black.ttf"
OUT_MP4 = WORK / "SNSHero_Opening_Cinematic_EN_1080p.mp4"
OUT_SRT = WORK / "SNSHero_Opening_Cinematic_EN_1080p.srt"
THUMB = WORK / "thumb_opening_cinematic_en.jpg"

FADE = 0.3
# (clip, trimmed duration, is_vo)
CUTS = [
    ("sync00.mp4", 5.5, False),
    ("sync01.mp4", 6.4, True),
    ("sync02.mp4", 6.8, True),
    ("sync03.mp4", 5.0, False),
    ("sync04.mp4", 8.0, True),
    ("sync05.mp4", 5.5, False),
    ("sync06.mp4", 7.6, True),
    ("sync07.mp4", 8.0, False),
]
# SRT cues: (cut index, start offset in cut, end offset in cut, text)
CUES = [
    (1, 0.3, 5.4, "When the Nine Shadows stole the warmth of the north..."),
    (2, 1.5, 6.2, "One northern shield rose beneath the blizzard."),
    (4, 0.8, 7.4, "Together with Wind and White Flame, an unbreakable oath was forged."),
    (6, 0.3, 2.3, "Defy the shadow."),
    (6, 5.0, 7.2, "Reclaim the dawn."),
]
CTA = "Play Free Now at SNSHero.com"
SUB = "Free-to-Play Fantasy RPG & Card Adventure  \u00b7  snshero.com"


def font(path, size):
    return ImageFont.truetype(path, size)


def text_c(draw, xy_center, text, fnt, fill, stroke=6):
    w = draw.textlength(text, font=fnt)
    x = xy_center[0] - w / 2
    draw.text((x, xy_center[1]), text, font=fnt, fill=fill, stroke_width=stroke, stroke_fill=(8, 12, 22, 255))


def make_overlays():
    ov = WORK / "overlays"
    ov.mkdir(exist_ok=True)
    # Title card
    t = Image.new("RGBA", (1920, 1080), (0, 0, 0, 0))
    d = ImageDraw.Draw(t)
    glow = Image.new("RGBA", (1920, 1080), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((260, 360, 1660, 760), fill=(6, 10, 24, 150))
    glow = glow.filter(ImageFilter.GaussianBlur(90))
    t = Image.alpha_composite(t, glow)
    d = ImageDraw.Draw(t)
    text_c(d, (960, 440), "SNSHero", font(FONT_BLACK, 170), (255, 244, 214, 255), stroke=8)
    text_c(d, (960, 650), "OFFICIAL OPENING CINEMATIC", font(FONT_BOLD, 46), (190, 220, 255, 255), stroke=4)
    t.save(ov / "ov_title.png")
    # Ending card
    e = Image.new("RGBA", (1920, 1080), (0, 0, 0, 0))
    logo = Image.open(LOGO).convert("RGBA")
    lw = 820
    logo = logo.resize((lw, int(logo.height * lw / logo.width)), Image.LANCZOS)
    sh = Image.new("RGBA", logo.size, (0, 0, 0, 0))
    sh.putalpha(logo.split()[3].point(lambda v: int(v * 0.7)))
    sh = sh.filter(ImageFilter.GaussianBlur(14))
    lx, ly = (1920 - lw) // 2, 150
    e.alpha_composite(sh, (lx + 6, ly + 10))
    e.alpha_composite(logo, (lx, ly))
    d = ImageDraw.Draw(e)
    cy = ly + logo.height + 70
    text_c(d, (960, cy), CTA, font(FONT_BLACK, 82), (255, 236, 160, 255), stroke=7)
    text_c(d, (960, cy + 120), SUB, font(FONT_BOLD, 36), (225, 235, 250, 255), stroke=4)
    e.save(ov / "ov_ending.png")


def total_duration():
    return sum(d for _, d, _ in CUTS) - FADE * (len(CUTS) - 1)


def starts():
    s, out = 0.0, []
    for _, d, _ in CUTS:
        out.append(s)
        s += d - FADE
    return out


def build_video():
    T = total_duration()
    inputs = []
    for clip, d, _ in CUTS:
        inputs += ["-i", str(WORK / "clips_sync" / clip)]
    inputs += ["-loop", "1", "-t", f"{T:.2f}", "-i", str(WORK / "overlays/ov_title.png")]
    inputs += ["-loop", "1", "-t", f"{T:.2f}", "-i", str(WORK / "overlays/ov_ending.png")]
    inputs += ["-ss", "8", "-i", str(OST)]
    n = len(CUTS)
    i_title, i_end, i_ost = n, n + 1, n + 2
    f = []
    for i, (clip, d, vo) in enumerate(CUTS):
        extra = ""
        f.append(
            f"[{i}:v]trim=0:{d},setpts=PTS-STARTPTS,scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,"
            f"crop=1920:1080,fps=30,setsar=1,format=yuv420p{extra}[v{i}]"
        )
        gain = "volume=1.0" if vo else "volume=1.6"
        f.append(f"[{i}:a]atrim=0:{d},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,{gain}[a{i}]")
    # xfade chain
    acc_v, acc_a = "v0", "a0"
    cum = CUTS[0][1]
    for i in range(1, n):
        off = cum - FADE
        f.append(f"[{acc_v}][v{i}]xfade=transition=fade:duration={FADE}:offset={off:.3f}[xv{i}]")
        f.append(f"[{acc_a}][a{i}]acrossfade=d={FADE}[xa{i}]")
        acc_v, acc_a = f"xv{i}", f"xa{i}"
        cum += CUTS[i][1] - FADE
    # title + ending overlays
    f.append(
        f"[{i_title}:v]format=rgba,fade=in:st=1.0:d=0.8:alpha=1,fade=out:st=4.2:d=0.8:alpha=1[tt]"
    )
    f.append(f"[{acc_v}][tt]overlay=0:0:eof_action=pass,format=yuv420p[vt]")
    es = T - 4.6
    f.append("[vt]split[vb][vc]")
    f.append(
        f"[vc]gblur=sigma=18,eq=brightness=-0.14:saturation=0.95,format=rgba,fade=in:st={es:.2f}:d=1.0:alpha=1[vblur]"
    )
    f.append("[vb][vblur]overlay=0:0:eof_action=pass[vm]")
    f.append(f"[{i_end}:v]format=rgba,fade=in:st={es + 0.6:.2f}:d=0.9:alpha=1[ee]")
    f.append("[vm][ee]overlay=0:0:eof_action=pass,format=yuv420p[vout]")
    # audio: VO/SFX bus + OST bed with sidechain ducking
    f.append(f"[{acc_a}]asplit[bus][key]")
    f.append(
        f"[{i_ost}:a]atrim=0:{T:.2f},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,"
        f"volume=0.55,afade=in:st=0:d=0.8,afade=out:st={T - 2.2:.2f}:d=2.2[ost]"
    )
    f.append("[ost][key]sidechaincompress=threshold=0.02:ratio=5:attack=20:release=400[ostd]")
    f.append("[bus][ostd]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.85:attack=5:release=60:level=0,volume=-0.4dB[aout]")
    cmd = (
        ["ffmpeg", "-y", "-v", "error"]
        + inputs
        + ["-filter_complex", ";".join(f), "-map", "[vout]", "-map", "[aout]", "-t", f"{T:.3f}"]
        + ["-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p", "-r", "30", "-crf", "17", "-preset", "medium",
           "-movflags", "+faststart", "-c:a", "aac", "-ar", "48000", "-ac", "2", "-b:a", "192k", str(OUT_MP4)]
    )
    subprocess.run(cmd, check=True)
    print(f"DONE MP4 -> {OUT_MP4} ({T:.2f}s)")


def fmt(t):
    ms = int(round(t * 1000))
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


def build_srt():
    st = starts()
    T = total_duration()
    cues = [(st[c] + a, st[c] + b, tx) for c, a, b, tx in CUES]
    cues.append((T - 3.4, T - 0.2, CTA + " (https://snshero.com)"))
    with open(OUT_SRT, "w", encoding="utf-8", newline="\n") as fh:
        for k, (a, b, tx) in enumerate(cues, 1):
            fh.write(f"{k}\n{fmt(a)} --> {fmt(b)}\n{tx}\n\n")
    print(f"DONE SRT -> {OUT_SRT} ({len(cues)} cues)")


def export_cutscenes():
    cs = WORK / "cutscenes"
    cs.mkdir(exist_ok=True)
    items = []
    for i, (clip, d, _) in enumerate(CUTS):
        src_kf = WORK / "keyframes" / f"kf0{i}.png"
        dst_kf = cs / f"opening_cinematic_cut0{i}_2k.png"
        shutil.copy2(src_kf, dst_kf)
        dst_act = cs / f"opening_cinematic_cut0{i}_action.jpg"
        subprocess.run(
            ["ffmpeg", "-y", "-v", "error", "-ss", f"{min(d, 8) / 2:.2f}", "-i", str(WORK / "clips_sync" / clip),
             "-vf", "scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080",
             "-frames:v", "1", "-q:v", "2", str(dst_act)], check=True)
        items.append({"index": i, "clip": clip, "keyframe_2k": dst_kf.name, "action_still": dst_act.name,
                      "spoken_line": next((tx for c, _, _, tx in CUES if c == i), "")})
    with open(cs / "webtoon_manifest.json", "w", encoding="utf-8") as fh:
        json.dump({"episode": "opening_cinematic", "opening": {"title": "SNSHero", "subtitle": "OFFICIAL OPENING CINEMATIC"},
                   "count": len(items), "cuts": items}, fh, ensure_ascii=False, indent=2)
    print(f"DONE CUTSCENES -> {cs}")


def build_thumbnail():
    base = Image.open(WORK / "keyframes/kf05.png").convert("RGB").resize((1280, 720), Image.LANCZOS)
    base = ImageEnhance.Contrast(ImageEnhance.Color(base).enhance(1.2)).enhance(1.1)
    img = base.convert("RGBA")
    ov = Image.new("RGBA", img.size, (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    for y in range(240):
        od.line([(0, y), (1280, y)], fill=(8, 12, 22, int(170 * ((240 - y) / 240) ** 1.3)))
    for y in range(430, 720):
        od.line([(0, y), (1280, y)], fill=(8, 12, 22, int(235 * ((y - 430) / 290) ** 1.15)))
    img = Image.alpha_composite(img, ov)
    logo = Image.open(LOGO).convert("RGBA")
    lw = 360
    logo = logo.resize((lw, int(logo.height * lw / logo.width)), Image.LANCZOS)
    sh = Image.new("RGBA", logo.size, (0, 0, 0, 0))
    sh.putalpha(logo.split()[3].point(lambda v: int(v * 0.7)))
    sh = sh.filter(ImageFilter.GaussianBlur(8))
    img.alpha_composite(sh, (34, 24))
    img.alpha_composite(logo, (30, 18))
    d = ImageDraw.Draw(img)
    d.text((640 - d.textlength("OFFICIAL OPENING CINEMATIC", font=font(FONT_BLACK, 62)) / 2, 500),
           "OFFICIAL OPENING CINEMATIC", font=font(FONT_BLACK, 62), fill=(255, 244, 214, 255), stroke_width=6, stroke_fill=(8, 12, 22, 255))
    d.text((640 - d.textlength("PLAY FREE NOW AT SNSHERO.COM", font=font(FONT_BLACK, 44)) / 2, 610),
           "PLAY FREE NOW AT SNSHERO.COM", font=font(FONT_BLACK, 44), fill=(255, 214, 90, 255), stroke_width=5, stroke_fill=(8, 12, 22, 255))
    rgb = img.convert("RGB")
    for q in (92, 88, 84, 80, 74):
        rgb.save(THUMB, quality=q, optimize=True)
        if THUMB.stat().st_size < 1_000_000:
            break
    print(f"DONE THUMB -> {THUMB} ({THUMB.stat().st_size} bytes)")


def extract_verify_frames():
    vf = WORK / "verify_frames"
    vf.mkdir(exist_ok=True)
    T = total_duration()
    stamps = [2.5, 9.0, 15.0, 22.0, 29.0, 36.0, 42.0, T - 1.5]
    for k, t in enumerate(stamps, 1):
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", f"{t:.2f}", "-i", str(OUT_MP4), "-frames:v", "1",
                        "-q:v", "3", str(vf / f"{k:02d}.jpg")], check=True)
    print(f"DONE VERIFY FRAMES -> {vf}")


if __name__ == "__main__":
    make_overlays()
    build_video()
    build_srt()
    export_cutscenes()
    build_thumbnail()
    extract_verify_frames()
