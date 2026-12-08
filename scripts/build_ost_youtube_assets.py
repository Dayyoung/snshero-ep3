#!/usr/bin/env python3
"""
Builds 10 bespoke 1920x1080 OST album covers, 1280x720 YouTube thumbnails,
1080p YouTube MP4 videos, and bilingual metadata for the 10 confirmed SNSHero OST tracks.
"""

from __future__ import annotations

import json
import math
import subprocess
from dataclasses import dataclass
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

PROJECT_ROOT = Path("/Users/dayyoung/project/snshero")
HS_ASSETS = PROJECT_ROOT / "public/hs-assets"
OST_MP3_DIR = PROJECT_ROOT / "public/quest-assets/ost"
DOCS_OST_DIR = PROJECT_ROOT / "docs/ost-album"
COVERS_DIR = DOCS_OST_DIR / "covers"
THUMBS_DIR = DOCS_OST_DIR / "thumbnails"
VIDEOS_DIR = PROJECT_ROOT / ".tmp_ost_videos"
METADATA_PATH = DOCS_OST_DIR / "youtube_metadata.json"

FONT_PATH = "/System/Library/Fonts/AppleSDGothicNeo.ttc"


def load_font(size: int, index: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_PATH, size=size, index=index)


@dataclass
class TrackSpec:
    no: str
    slug: str
    mp3_name: str
    title_ko: str
    title_en: str
    role_ko: str
    role_en: str
    cue_ko: str
    cue_en: str
    story_ko: str
    story_en: str
    duration_label: str
    bg_rel: str
    chars_rel: list[str]
    accent_rgb: tuple[int, int, int]
    tint_rgb: tuple[int, int, int]


TRACKS: list[TrackSpec] = [
    TrackSpec(
        no="01",
        slug="01_main_theme",
        mp3_name="01_main_theme_mr.mp3",
        title_ko="Catchy Vibe (Main Theme MR)",
        title_en="Catchy Vibe — SNSHero Main Theme (Instrumental)",
        role_ko="타이틀 · 메인 오프닝 테마",
        role_en="Title Screen & Main Opening Theme",
        cue_ko="게임 시작 타이틀 화면 & OST 앨범 오프닝",
        cue_en="Game Title Screen & OST Opener",
        story_ko="카단과 실리아의 여정이 시작되는 타이틀 오프닝 테마! 경쾌한 신스팝 비트와 희망찬 멜로디를 순수 인스트루멘탈 MR 사운드로 담았습니다.",
        story_en="The energetic title opening theme of SNSHero! Bright synth-pop grooves and uplifting heroic melodies arranged as a pure instrumental mix.",
        duration_label="2:57",
        bg_rel="bg/elwin_intro_bg.webp",
        chars_rel=["characters/cutouts/041_Kadan.webp", "characters/cutouts/062_Celia.webp"],
        accent_rgb=(245, 196, 81),
        tint_rgb=(22, 34, 68),
    ),
    TrackSpec(
        no="02",
        slug="02_ending_theme",
        mp3_name="02_ending_theme_mr.mp3",
        title_ko="별빛 아래 새벽 (Dawn of Peace MR)",
        title_en="Dawn of Peace — EP 40 Ending Theme (Instrumental)",
        role_ko="40화 피날레 · 엔딩 크레딧 테마",
        role_en="EP 40 Finale & Ending Credits Theme",
        cue_ko="EP 40 완결 엔딩 크레딧 & 환생 화면",
        cue_en="EP 40 Ending Credits & Reincarnation Screen",
        story_ko="긴 겨울과 어둠을 이겨내고 맞이한 약속의 새벽을 노래한 40화 완결 피날레 엔딩 테마의 원곡 오케스트라 팝 발라드 반주 버전입니다.",
        story_en="The heartfelt orchestral pop ballad instrumental for SNSHero's 40-episode finale, celebrating dawn breaking over Elwin after winter's end.",
        duration_label="3:00",
        bg_rel="bg/elwin_hub_bg.webp",
        chars_rel=["characters/cutouts/041_Kadan.webp", "characters/cutouts/062_Celia.webp"],
        accent_rgb=(248, 189, 108),
        tint_rgb=(44, 30, 52),
    ),
    TrackSpec(
        no="03",
        slug="03_kadan_starlight",
        mp3_name="03_kadan_starlight.mp3",
        title_ko="별빛의 서약 (Starlight Vow)",
        title_en="Starlight Vow — Kadan's Theme",
        role_ko="주인공 카단 · 해안/전장 BGM",
        role_en="Hero Kadan — Coastline & Battlefield Theme",
        cue_ko="별빛 해안 사냥터 & 3x3 전장 테마",
        cue_en="Starlight Coast Field & Battlefield BGM",
        story_ko="달빛과 별빛이 부서지는 해안 절벽 위, 쌍검에 별빛 마력을 담아 운명에 맞서는 주인공 카단의 결의를 그린 심포닉 록 테마입니다.",
        story_en="Kadan's heroic theme beneath moonlit coastal skies, blending twin-blade determination with soaring starlight symphonic rock.",
        duration_label="2:58",
        bg_rel="bg/pack_altar_bg.webp",
        chars_rel=["characters/cutouts/041_Kadan.webp"],
        accent_rgb=(110, 195, 255),
        tint_rgb=(16, 36, 74),
    ),
    TrackSpec(
        no="04",
        slug="04_silia_gale",
        mp3_name="04_silia_gale.mp3",
        title_ko="바람의 소녀 (Breeze of Silia)",
        title_en="Breeze of Silia — Silia's Theme",
        role_ko="주인공 실리아 · 에메랄드 숲 BGM",
        role_en="Heroine Silia — Emerald Woodland Theme",
        cue_ko="에메랄드 숲 사냥터 & 바람 마법 테마",
        cue_en="Emerald Forest Field & Wind Magic Theme",
        story_ko="햇살이 스며드는 고대 에메랄드 숲속, 에메랄드빛 바람과 나뭇잎을 자유롭게 부리는 실리아의 청아하고 신비로운 선율을 담았습니다.",
        story_en="Silia's ethereal forest melody swirling through sunlit emerald canopies, carried by delicate flutes, strings, and wind chimes.",
        duration_label="2:55",
        bg_rel="bg/arena_emerald_wind.webp",
        chars_rel=["characters/cutouts/062_Celia.webp"],
        accent_rgb=(82, 224, 160),
        tint_rgb=(14, 52, 40),
    ),
    TrackSpec(
        no="05",
        slug="05_ignis_white_flame",
        mp3_name="05_ignis_white_flame.mp3",
        title_ko="백색 화염의 춤 (Dance of White Flame)",
        title_en="Dance of White Flame — Ignis's Theme",
        role_ko="동료 이그니스 · 사막/황야 BGM",
        role_en="Companion Ignis — Twilight Desert Theme",
        cue_ko="황혼의 사막 · 백색 불꽃 전장 테마",
        cue_en="Twilight Desert & White Flame Arena Theme",
        story_ko="황혼빛 모래폭풍 속에서 눈부신 백색 화염을 피워 올리는 동료 이그니스의 열정적이고 역동적인 전투 테마입니다.",
        story_en="Blazing across twilight desert dunes, Ignis's fiery motif radiates white-gold energy with driving percussion and dramatic brass.",
        duration_label="2:59",
        bg_rel="bg/arena_crimson_forge.webp",
        chars_rel=["characters/cutouts/011_Ignis.webp"],
        accent_rgb=(255, 198, 92),
        tint_rgb=(64, 34, 16),
    ),
    TrackSpec(
        no="06",
        slug="06_kaze_elwin_village",
        mp3_name="06_kaze_elwin_village.mp3",
        title_ko="엘윈 마을의 화롯가 (Elwin Village Hearth)",
        title_en="Elwin Village Hearth — Master Kaze's Theme",
        role_ko="스승 카제 · 엘윈 마을/시설 BGM",
        role_en="Master Kaze — Elwin Village & Sanctuary Theme",
        cue_ko="엘윈 마을 허브 · 대장간 · 도서관 BGM",
        cue_en="Elwin Village Hub, Forge & Library BGM",
        story_ko="눈 내리는 엘윈 마을의 아늑한 등불과 따뜻한 화롯가 곁에서 제자들을 맞이하는 스승 카제의 포근하고 낭만적인 어쿠스틱 선율입니다.",
        story_en="A warm, comforting acoustic hearth theme for Elwin Village—glowing lanterns, gentle snowfall, and Master Kaze's quiet wisdom.",
        duration_label="3:01",
        bg_rel="bg/arena_elwin_snow.webp",
        chars_rel=["characters/cutouts/044_Kaze.webp"],
        accent_rgb=(245, 180, 102),
        tint_rgb=(42, 32, 24),
    ),
    TrackSpec(
        no="07",
        slug="07_hercul_iron_vanguard",
        mp3_name="07_hercul_iron_vanguard.mp3",
        title_ko="강철 선봉대장 (Iron Vanguard)",
        title_en="Iron Vanguard — Boss Hercul's Theme",
        role_ko="악당 헤르쿨 · 초반 보스전 (EP 1~9)",
        role_en="Boss Hercul — Early Boss Battle (EP 1–9)",
        cue_ko="강철 요새 보스전 & 초반 관문 결투",
        cue_en="Iron Fortress Gate & Early Boss Encounter",
        story_ko="거대한 할버드와 중갑으로 길을 가로막는 강철 선봉대장 헤르쿨의 육중한 발걸음과 웅장한 군악 리듬을 담은 보스 테마입니다.",
        story_en="Heavy iron armor and thunderous martial percussion herald Iron Vanguard Commander Hercul in SNSHero's opening boss arc.",
        duration_label="2:57",
        bg_rel="bg/arena_crimson_forge.webp",
        chars_rel=["characters/cutouts/049_Hercul.webp"],
        accent_rgb=(236, 112, 92),
        tint_rgb=(54, 22, 22),
    ),
    TrackSpec(
        no="08",
        slug="08_balian_crimson_order",
        mp3_name="08_balian_crimson_order.mp3",
        title_ko="진홍 기사단의 음모 (Crimson Order)",
        title_en="Crimson Order — Commander Balian's Theme",
        role_ko="진홍 기사단 발리안 · 동굴/중반 결전 (EP 10~21)",
        role_en="Commander Balian — Crimson Order Arc (EP 10–21)",
        cue_ko="지하 수정 동굴 & 진홍 기사단 결전",
        cue_en="Subterranean Crystal Cavern & Crimson Clash",
        story_ko="붉은 횃불이 일렁이는 지하 동굴 깊은 곳, 진홍 기사단의 비밀을 쥔 냉혹한 지휘관 발리안과의 긴장감 넘치는 중반 보스전 테마입니다.",
        story_en="Echoing through torch-lit crystal caverns, Crimson Order Commander Balian's theme weaves dark intrigue with razor-sharp intensity.",
        duration_label="2:57",
        bg_rel="bg/arena_crimson_forge.webp",
        chars_rel=["characters/cutouts/043_Balian.webp"],
        accent_rgb=(225, 68, 86),
        tint_rgb=(56, 14, 26),
    ),
    TrackSpec(
        no="09",
        slug="09_leonar_sky_grandmaster",
        mp3_name="09_leonar_sky_grandmaster.mp3",
        title_ko="천공의 대사제 (Sky Grandmaster)",
        title_en="Sky Grandmaster — Leonar's Theme",
        role_ko="천공의 대사제 레오나르 · 궁전/후반 결전 (EP 22~34)",
        role_en="Sky Grandmaster Leonar — Sky Citadel Arc (EP 22–34)",
        cue_ko="천공 신전 & 후반부 성전 보스 배틀",
        cue_en="Sky Citadel Sanctum & Late-Arc Boss Battle",
        story_ko="찬란한 스테인드글라스와 천공의 번개 아래 군림하는 대사제 레오나르의 신성하면서도 위압적인 파이프오르간·합창 풍 오케스트라 테마입니다.",
        story_en="Majestic yet ominous celestial strings and organ chords embody Sky Grandmaster Leonar beneath towering cathedral storm clouds.",
        duration_label="2:59",
        bg_rel="bg/pack_altar_bg.webp",
        chars_rel=["characters/cutouts/086_Leonar.webp"],
        accent_rgb=(250, 214, 112),
        tint_rgb=(46, 38, 18),
    ),
    TrackSpec(
        no="10",
        slug="10_abyss_lucian_finale",
        mp3_name="10_abyss_lucian_finale.mp3",
        title_ko="심연의 결전 (Abyssal Finale)",
        title_en="Abyssal Finale — Final Boss Abyss Lucian",
        role_ko="최종보스 심연 루시안 · EP 35~40 / 무한의 탑",
        role_en="Final Boss Abyss Lucian — EP 35–40 & Infinite Tower",
        cue_ko="심연의 탑 정상 최종 결전 & 무한의 탑",
        cue_en="Infinite Tower Summit & Final Boss Showdown",
        story_ko="부서진 무한의 탑 정상에서 보랏빛 심연의 불꽃을 두른 최종 보스 루시안과 운명을 건 최후의 일전을 펼치는 장엄한 클라이맥스 테마입니다.",
        story_en="At the shattered summit of the Infinite Tower, void flames and starlit lightning collide in SNSHero's climactic final battle.",
        duration_label="2:57",
        bg_rel="bg/pack_altar_bg.webp",
        chars_rel=["characters/cutouts/061_Lucian.webp"],
        accent_rgb=(188, 128, 255),
        tint_rgb=(32, 16, 56),
    ),
]


def fit_cover(im: Image.Image, target_w: int, target_h: int) -> Image.Image:
    src_w, src_h = im.size
    scale = max(target_w / src_w, target_h / src_h)
    new_w, new_h = int(round(src_w * scale)), int(round(src_h * scale))
    resized = im.resize((new_w, new_h), Image.Resampling.LANCZOS)
    left = (new_w - target_w) // 2
    top = (new_h - target_h) // 2
    return resized.crop((left, top, left + target_w, top + target_h))


def draw_vinyl(canvas: Image.Image, center_x: int, center_y: int, radius: int, accent: tuple[int, int, int], track_no: str) -> None:
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    # Shadow
    d.ellipse(
        (center_x - radius + 8, center_y - radius + 12, center_x + radius + 8, center_y + radius + 12),
        fill=(0, 0, 0, 145),
    )
    # Main disc
    d.ellipse(
        (center_x - radius, center_y - radius, center_x + radius, center_y + radius),
        fill=(18, 18, 22, 255),
        outline=(70, 70, 80, 220),
        width=3,
    )
    # Vinyl grooves
    for r in range(int(radius * 0.42), radius - 14, 11):
        alpha = 45 if (r // 11) % 2 == 0 else 24
        d.ellipse((center_x - r, center_y - r, center_x + r, center_y + r), outline=(220, 220, 240, alpha), width=2)
    # Center label
    lbl_r = int(radius * 0.34)
    d.ellipse(
        (center_x - lbl_r, center_y - lbl_r, center_x + lbl_r, center_y + lbl_r),
        fill=(accent[0], accent[1], accent[2], 245),
        outline=(255, 244, 210, 220),
        width=4,
    )
    inner_r = int(radius * 0.27)
    d.ellipse(
        (center_x - inner_r, center_y - inner_r, center_x + inner_r, center_y + inner_r),
        fill=(22, 18, 28, 255),
        outline=(accent[0], accent[1], accent[2], 200),
        width=2,
    )
    f_lbl = load_font(34, 14)
    txt = f"OST {track_no}"
    bbox = d.textbbox((0, 0), txt, font=f_lbl)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    d.text((center_x - tw / 2, center_y - th / 2 - 4), txt, font=f_lbl, fill=(255, 245, 220, 240))
    # Spindle hole
    sp_r = 16
    d.ellipse((center_x - sp_r, center_y - sp_r, center_x + sp_r, center_y + sp_r), fill=(10, 10, 14, 255))
    canvas.alpha_composite(layer)


def paste_char_centered(box_img: Image.Image, char_path: Path, box_size: int, x_center_ratio: float, scale_h_ratio: float) -> None:
    with Image.open(char_path).convert("RGBA") as ch:
        cw, ch_h = ch.size
        target_h = int(box_size * scale_h_ratio)
        target_w = int(round(cw * (target_h / ch_h)))
        ch_resized = ch.resize((target_w, target_h), Image.Resampling.LANCZOS)
        x = int(box_size * x_center_ratio - target_w / 2)
        y = max(0, box_size - target_h)
        layer = Image.new("RGBA", box_img.size, (0, 0, 0, 0))
        layer.paste(ch_resized, (x, y), ch_resized)
        box_img.alpha_composite(layer)


def wrap_lines(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, max_w: int) -> list[str]:
    words = text.split(" ")
    lines: list[str] = []
    cur = ""
    for w in words:
        cand = f"{cur} {w}".strip()
        if draw.textbbox((0, 0), cand, font=font)[2] <= max_w:
            cur = cand
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def render_cover(spec: TrackSpec, include_static_bars: bool = True) -> Image.Image:
    W, H = 1920, 1080
    with Image.open(HS_ASSETS / spec.bg_rel).convert("RGBA") as bg_src:
        bg = fit_cover(bg_src, W, H).filter(ImageFilter.GaussianBlur(radius=6))
    bg = ImageEnhance.Brightness(bg).enhance(0.42)
    bg = ImageEnhance.Contrast(bg).enhance(1.12)

    # Rich dark-gold gradient & theme tint overlay
    overlay = Image.new("RGBA", (W, H), (*spec.tint_rgb, 140))
    canvas = Image.alpha_composite(bg, overlay)

    vignette = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    vd = ImageDraw.Draw(vignette)
    for x in range(W):
        # Stronger dark backdrop on right text column + outer edges
        a_right = int(max(0, min(190, ((x - 720) / 720) * 165)))
        a_edge = int(abs(x - W / 2) / (W / 2) * 55)
        vd.line([(x, 0), (x, H)], fill=(8, 9, 16, min(225, a_right + a_edge)))
    for y in range(0, 200):
        alpha = int((1 - y / 200) * 90)
        vd.line([(0, y), (W, y)], fill=(6, 7, 12, alpha))
    for y in range(H - 220, H):
        alpha = int(((y - (H - 220)) / 220) * 140)
        vd.line([(0, y), (W, y)], fill=(6, 7, 12, alpha))
    canvas = Image.alpha_composite(canvas, vignette)

    # Subtle gold album frame border on whole canvas
    frame = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    fd = ImageDraw.Draw(frame)
    fd.rectangle((24, 24, W - 24, H - 24), outline=(*spec.accent_rgb, 95), width=2)
    canvas = Image.alpha_composite(canvas, frame)

    # Vinyl disc peeking out to the right of the square sleeve
    sleeve_size = 640
    sleeve_x = 100
    sleeve_y = (H - sleeve_size) // 2
    draw_vinyl(canvas, sleeve_x + sleeve_size - 10, sleeve_y + sleeve_size // 2, 300, spec.accent_rgb, spec.no)

    # Drop shadow behind sleeve
    sh_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sh_d = ImageDraw.Draw(sh_layer)
    sh_d.rectangle((sleeve_x + 14, sleeve_y + 18, sleeve_x + sleeve_size + 14, sleeve_y + sleeve_size + 18), fill=(0, 0, 0, 170))
    sh_layer = sh_layer.filter(ImageFilter.GaussianBlur(radius=14))
    canvas = Image.alpha_composite(canvas, sh_layer)

    # Square album sleeve artwork
    sleeve = Image.new("RGBA", (sleeve_size, sleeve_size), (14, 16, 26, 255))
    with Image.open(HS_ASSETS / spec.bg_rel).convert("RGBA") as sbg:
        s_crop = fit_cover(sbg, sleeve_size, sleeve_size)
        s_crop = ImageEnhance.Brightness(s_crop).enhance(0.75)
        sleeve.alpha_composite(s_crop)

    # Soft radial spotlight behind character(s)
    glow = Image.new("RGBA", (sleeve_size, sleeve_size), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for r in range(300, 20, -25):
        a = int((1 - r / 300) * 95)
        gd.ellipse((sleeve_size // 2 - r, sleeve_size // 2 - r, sleeve_size // 2 + r, sleeve_size // 2 + r), fill=(*spec.accent_rgb, a))
    sleeve = Image.alpha_composite(sleeve, glow)

    if len(spec.chars_rel) == 2:
        paste_char_centered(sleeve, HS_ASSETS / spec.chars_rel[0], sleeve_size, 0.30, 0.80)
        paste_char_centered(sleeve, HS_ASSETS / spec.chars_rel[1], sleeve_size, 0.70, 0.78)
    else:
        paste_char_centered(sleeve, HS_ASSETS / spec.chars_rel[0], sleeve_size, 0.50, 0.90)

    # Bottom scrim inside sleeve + clean gold border
    scrim = Image.new("RGBA", (sleeve_size, sleeve_size), (0, 0, 0, 0))
    sd = ImageDraw.Draw(scrim)
    for y in range(sleeve_size - 160, sleeve_size):
        alpha = int(((y - (sleeve_size - 160)) / 160) * 195)
        sd.line([(0, y), (sleeve_size, y)], fill=(8, 10, 18, alpha))
    sd.rectangle((0, 0, sleeve_size - 1, sleeve_size - 1), outline=(*spec.accent_rgb, 235), width=4)
    sd.rectangle((10, 10, sleeve_size - 11, sleeve_size - 11), outline=(255, 255, 255, 45), width=1)
    sleeve = Image.alpha_composite(sleeve, scrim)
    canvas.alpha_composite(sleeve, (sleeve_x, sleeve_y))

    # Right column typography
    txt_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(txt_layer)
    rx = 1070
    max_tw = W - rx - 80

    # Top pill badge
    f_badge = load_font(26, 6)
    badge_txt = f"SNSHero OFFICIAL OST  ·  TRACK {spec.no} / 10"
    bb = d.textbbox((0, 0), badge_txt, font=f_badge)
    bw, bh = bb[2] - bb[0] + 44, bb[3] - bb[1] + 24
    by = 215
    d.rectangle((rx, by, rx + bw, by + bh), fill=(18, 20, 32, 235), outline=(*spec.accent_rgb, 240), width=2)
    d.text((rx + 22, by + 11), badge_txt, font=f_badge, fill=(*spec.accent_rgb, 255))

    # Korean Title
    f_title = load_font(62, 14)
    title_y = by + bh + 38
    title_lines = wrap_lines(d, spec.title_ko, f_title, max_tw)
    if len(title_lines) > 2:
        f_title = load_font(52, 14)
        title_lines = wrap_lines(d, spec.title_ko, f_title, max_tw)
    for line in title_lines:
        d.text((rx + 3, title_y + 4), line, font=f_title, fill=(0, 0, 0, 190))
        d.text((rx, title_y), line, font=f_title, fill=(253, 252, 252, 255))
        title_y += int(f_title.size * 1.24)

    # English Subtitle
    f_en = load_font(30, 4)
    en_lines = wrap_lines(d, spec.title_en, f_en, max_tw)
    en_y = title_y + 12
    for line in en_lines:
        d.text((rx, en_y), line, font=f_en, fill=(*spec.accent_rgb, 245))
        en_y += int(f_en.size * 1.28)

    # Divider line
    div_y = en_y + 24
    d.rectangle((rx, div_y, rx + 260, div_y + 4), fill=(*spec.accent_rgb, 255))
    d.rectangle((rx + 274, div_y + 1, rx + max_tw, div_y + 3), fill=(255, 255, 255, 55))

    # Role & Cue
    f_role = load_font(30, 6)
    f_cue = load_font(25, 2)
    role_y = div_y + 34
    d.text((rx, role_y), spec.role_ko, font=f_role, fill=(244, 240, 232, 255))
    cue_y = role_y + 46
    for line in wrap_lines(d, spec.cue_ko, f_cue, max_tw):
        d.text((rx, cue_y), line, font=f_cue, fill=(195, 200, 214, 240))
        cue_y += 34

    # Equalizer well + optional static bars (thumbnail/cover) vs live audio-reactive wave (video)
    bar_y = 775
    num_bars = 20
    d.rectangle((rx, bar_y - 6, rx + 336, bar_y + 60), fill=(10, 12, 22, 185), outline=(*spec.accent_rgb, 110), width=1)
    if include_static_bars:
        for i in range(num_bars):
            ratio = 0.25 + 0.75 * abs(math.sin((i + int(spec.no) * 2) * 0.48) * math.cos(i * 0.21))
            bh_px = int(50 * ratio)
            bx = rx + 8 + i * 16
            d.rectangle((bx, bar_y + (54 - bh_px), bx + 9, bar_y + 54), fill=(*spec.accent_rgb, 225 if i % 3 else 145))

    f_meta = load_font(23, 6)
    d.text((rx + 358, bar_y + 18), f"DURATION  {spec.duration_label}  ·  INSTRUMENTAL", font=f_meta, fill=(235, 236, 244, 235))

    # Footer
    f_foot = load_font(23, 0)
    d.text((rx, 872), "눈히어로 SNSHero 공식 오리지널 사운드트랙  ·  https://snshero.com/quest", font=f_foot, fill=(165, 172, 190, 220))

    canvas = Image.alpha_composite(canvas, txt_layer)
    return canvas.convert("RGB")


def build_description(spec: TrackSpec) -> str:
    tracklist_lines = "\n".join(
        f"{'▶ ' if t.no == spec.no else ''}{t.no}. {t.title_ko} ({t.duration_label}) — {t.role_ko}"
        for t in TRACKS
    )
    return (
        f"🎵 [눈히어로 SNSHero 공식 OST 앨범 · Track {spec.no}/10]\n"
        f"{spec.title_ko}\n"
        f"{spec.title_en}\n\n"
        f"📌 테마 / 등장 구간: {spec.role_ko} ({spec.cue_ko})\n"
        f"📌 Theme / In-Game Cue: {spec.role_en} ({spec.cue_en})\n\n"
        f"🇰🇷 [곡 소개]\n"
        f"{spec.story_ko}\n\n"
        f"🌐 [Track Notes]\n"
        f"{spec.story_en}\n\n"
        f"📀 [SNSHero Official OST 전 10곡 트랙리스트]\n"
        f"{tracklist_lines}\n\n"
        f"⚔️ 지금 바로 게임 플레이하기 (카단의 여정 40화 · OST 앨범 감상):\n"
        f"https://snshero.com/quest\n\n"
        f"#SNSHero #눈히어로 #눈히어로OST #GameOST #RPGMusic #OriginalSoundtrack #인디게임OST #카단의여정"
    )


def build_title(spec: TrackSpec) -> str:
    title = f"[SNSHero OST {spec.no}] {spec.title_ko} | 눈히어로 공식 사운드트랙"
    if len(title) > 99:
        title = title[:99]
    return title


def encode_with_fft_bars(
    bg_png: Path,
    mp3_path: Path,
    mp4_path: Path,
    accent_rgb: tuple[int, int, int],
    eq_w: int,
    eq_h: int,
    overlay_x: int,
    overlay_y: int,
    num_bars: int,
    fps: int = 24,
    start_sec: float | None = None,
    duration_sec: float | None = None,
    audio_filter: str | None = None,
) -> None:
    sr = 22050
    win_size = 1024
    ss_args: list[str] = []
    if start_sec is not None:
        ss_args.extend(["-ss", str(start_sec)])
    if duration_sec is not None:
        ss_args.extend(["-t", str(duration_sec)])

    pcm_bytes = subprocess.check_output(
        [
            "ffmpeg",
            "-v",
            "error",
            *ss_args,
            "-i",
            str(mp3_path),
            "-f",
            "f32le",
            "-ac",
            "1",
            "-ar",
            str(sr),
            "pipe:1",
        ]
    )
    samples = np.frombuffer(pcm_bytes, dtype=np.float32)
    actual_dur = float(duration_sec) if duration_sec is not None else len(samples) / float(sr)
    n_frames = max(1, int(round(actual_dur * fps)))

    win = np.hanning(win_size).astype(np.float32)
    freqs = np.fft.rfftfreq(win_size, d=1.0 / sr)
    edges = np.geomspace(55.0, 7500.0, num_bars + 1)
    band_indices: list[np.ndarray] = []
    for b in range(num_bars):
        idx = np.where((freqs >= edges[b]) & (freqs < edges[b + 1]))[0]
        if len(idx) == 0:
            center_f = 0.5 * (edges[b] + edges[b + 1])
            idx = np.array([int(np.argmin(np.abs(freqs - center_f)))])
        band_indices.append(idx)

    raw_levels = np.zeros((n_frames, num_bars), dtype=np.float32)
    half_win = win_size // 2
    n_samples = len(samples)
    for fi in range(n_frames):
        center = int(round((fi + 0.5) / fps * sr))
        s0 = center - half_win
        s1 = s0 + win_size
        if s0 < 0 or s1 > n_samples:
            chunk = np.zeros(win_size, dtype=np.float32)
            src0 = max(0, s0)
            src1 = min(n_samples, s1)
            if src1 > src0:
                dst0 = src0 - s0
                chunk[dst0 : dst0 + (src1 - src0)] = samples[src0:src1]
        else:
            chunk = samples[s0:s1]
        spec_mag = np.abs(np.fft.rfft(chunk * win))
        for b, idx in enumerate(band_indices):
            raw_levels[fi, b] = float(np.mean(spec_mag[idx]))

    log_levels = np.log1p(raw_levels * 20.0)
    p98 = float(np.percentile(log_levels, 98))
    if p98 <= 1e-6:
        p98 = 1.0
    norm_levels = np.clip(log_levels / p98, 0.0, 1.0)

    r, g, b_col = accent_rgb
    bar_fill = np.array([r, g, b_col, 235], dtype=np.uint8)
    cap_fill = np.array([min(255, r + 50), min(255, g + 50), min(255, b_col + 50), 255], dtype=np.uint8)

    bar_w = 9
    pitch = 16
    total_span = (num_bars - 1) * pitch + bar_w
    x0 = max(0, (eq_w - total_span) // 2)
    bar_xs = [x0 + bi * pitch for bi in range(num_bars)]

    cmd = [
        "ffmpeg",
        "-y",
        "-v",
        "error",
        "-loop",
        "1",
        "-framerate",
        str(fps),
        "-i",
        str(bg_png),
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgba",
        "-s",
        f"{eq_w}x{eq_h}",
        "-r",
        str(fps),
        "-i",
        "pipe:0",
        *ss_args,
        "-i",
        str(mp3_path),
        "-filter_complex",
        f"[0:v][1:v]overlay={overlay_x}:{overlay_y}:shortest=1[v]",
        "-map",
        "[v]",
        "-map",
        "2:a",
    ]
    if audio_filter:
        cmd.extend(["-af", audio_filter])
    cmd.extend(
        [
            "-t",
            f"{n_frames / fps:.3f}",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "22",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-movflags",
            "+faststart",
            str(mp4_path),
        ]
    )

    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    assert proc.stdin is not None
    buf = np.zeros((eq_h, eq_w, 4), dtype=np.uint8)
    prev = np.zeros(num_bars, dtype=np.float32)
    try:
        for fi in range(n_frames):
            decayed = np.maximum(norm_levels[fi], prev * 0.70)
            prev = 0.55 * decayed + 0.45 * prev
            ratios = np.clip(0.12 + 0.84 * prev, 0.12, 0.96)
            buf.fill(0)
            for bi, bx in enumerate(bar_xs):
                bh = max(4, int(round(float(ratios[bi]) * (eq_h - 4))))
                y_top = eq_h - 2 - bh
                y_bot = eq_h - 2
                cap_bot = min(y_bot, y_top + 3)
                buf[y_top:y_bot, bx : bx + bar_w] = bar_fill
                buf[y_top:cap_bot, bx : bx + bar_w] = cap_fill
            proc.stdin.write(buf.tobytes())
        proc.stdin.close()
    except BrokenPipeError:
        pass
    ret = proc.wait()
    if ret != 0:
        raise subprocess.CalledProcessError(ret, cmd)


def main() -> None:
    COVERS_DIR.mkdir(parents=True, exist_ok=True)
    THUMBS_DIR.mkdir(parents=True, exist_ok=True)
    VIDEOS_DIR.mkdir(parents=True, exist_ok=True)

    metadata: list[dict[str, str]] = []

    for spec in TRACKS:
        cover_path = COVERS_DIR / f"{spec.no}_cover.jpg"
        thumb_path = THUMBS_DIR / f"{spec.no}_thumb.jpg"
        mp3_path = OST_MP3_DIR / spec.mp3_name
        mp4_path = VIDEOS_DIR / f"{spec.slug}.mp4"

        if not mp3_path.exists():
            raise FileNotFoundError(f"Missing MP3: {mp3_path}")

        print(f"[{spec.no}/10] Rendering cover, thumbnail & video backdrop for {spec.title_ko}...", flush=True)
        cover_img = render_cover(spec, include_static_bars=True)
        cover_img.save(cover_path, "JPEG", quality=93, optimize=True)

        thumb_img = cover_img.resize((1280, 720), Image.Resampling.LANCZOS)
        thumb_img.save(thumb_path, "JPEG", quality=90, optimize=True)

        bg_png_path = VIDEOS_DIR / f"{spec.slug}_bg.png"
        render_cover(spec, include_static_bars=False).save(bg_png_path, "PNG")

        mp3_dur = subprocess.check_output(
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

        print(f"[{spec.no}/10] Encoding 1080p 24fps FFT wave MP4 ({mp3_dur}s) -> {mp4_path.name}...", flush=True)
        encode_with_fft_bars(
            bg_png=bg_png_path,
            mp3_path=mp3_path,
            mp4_path=mp4_path,
            accent_rgb=spec.accent_rgb,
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
                "no": spec.no,
                "slug": spec.slug,
                "mp3_name": spec.mp3_name,
                "title": build_title(spec),
                "description": build_description(spec),
                "cover_path": str(cover_path),
                "thumb_path": str(thumb_path),
                "mp4_path": str(mp4_path),
                "duration_label": spec.duration_label,
                "role_ko": spec.role_ko,
            }
        )

    METADATA_PATH.write_text(json.dumps(metadata, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"✅ All 10 covers, thumbnails, MP4s, and metadata written to {DOCS_OST_DIR}", flush=True)


if __name__ == "__main__":
    main()
