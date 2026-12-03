#!/usr/bin/env python3
"""
Build & Export SNSHero EP01~EP40 Korean & English Webtoons (80 episodes total):
  - Reuses 100% existing cutscene assets (EP01 pilot + EP02~40 project.json & frames)
  - Preserves EP01 pilot visual style (white background #ffffff + black font #11131a,
    colored tilted SFX, varied panel layouts, bottom snshero.com CTA)
  - Exports per episode to output/studio_anime/webtoon_all/ep{ep:02d}/:
      * naver_ko/EP{ep:02d}_KO_{idx:02d}.jpg   (690px wide, <=1280px tall, <2MB/slice, <20MB total)
      * canvas_en/EP{ep:02d}_EN_{idx:02d}.jpg  (800px wide, <=1280px tall, <2MB/slice, <20MB total)
      * thumb_naver_202x120.jpg                (202x120px, <500KB)
      * thumb_canvas_160x151.jpg               (160x151px, <500KB)
      * verify_ko_grid.jpg, verify_en_grid.jpg (contact sheets)
  - Also exports 800px WebP slices + 16:9 KO/EN thumbnails directly to public/webtoon-v2/
    and builds src/content/webtoonV2Manifest.json for snshero.com!
"""

from __future__ import annotations

import argparse
import io
import json
import math
import re
import shutil
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

REPO_ROOT = Path("/Users/dayyoung/project/snshero")
STUDIO_DIR = REPO_ROOT / "output/studio_anime"
EP01_PILOT_DIR = STUDIO_DIR / "snshero_ep01_webtoon"
OUT_ROOT = STUDIO_DIR / "webtoon_all"
KO_TRANS_PATH = OUT_ROOT / "ko_translations.json"
EPISODES_JSON = REPO_ROOT / "src/content/episodes.json"

WEB_V2_DIR = REPO_ROOT / "public/webtoon-v2"
WEB_V2_MANIFEST = REPO_ROOT / "src/content/webtoonV2Manifest.json"

CANVAS_W = 800
NAVER_W = 690
SLICE_H = 1280
MAX_SLICE_BYTES = 2 * 1024 * 1024
MAX_EP_BYTES = 20 * 1024 * 1024

# Pick subtle atmospheric / impact SFX matching scene mood & keywords
SFX_RULES: List[Tuple[re.Pattern, str, str, str]] = [
    (re.compile(r"\b(thunder|lightning|storm|crack|roar|boom|crash|explode|shatter|blast)\b", re.I), "thunder", "콰과광—!!", "KRAKOOM!!"),
    (re.compile(r"\b(fire|flame|burn|blaze|ember|inferno|torch|forge)\b", re.I), "fire", "화르르륵—!!", "ROAAAR—!!"),
    (re.compile(r"\b(blade|sword|spear|dagger|slash|steel|strike|pierce|clash|parry)\b", re.I), "cyan", "스릉—!!", "CLANG!!"),
    (re.compile(r"\b(frost|ice|snow|blizzard|freeze|winter|wind|gale|chill)\b", re.I), "ice", "휘이이잉—", "WHOOOOSH—"),
    (re.compile(r"\b(poison|venom|serpent|toxic|shadow|curse|abyss|dark)\b", re.I), "emerald", "스으윽—", "HISSSS—"),
    (re.compile(r"\b(gold|holy|seal|light|star|rune|shield|glow|radiant|aurora)\b", re.I), "gold", "우웅—", "SHIMMER—"),
]

VILLAIN_SPEAKERS = {
    "Lucian", "Artus", "Death Knight Artus", "Balthazar", "Count Balthazar",
    "Arachne", "Lilith", "Belphegor", "Fake Sylphid", "Phantom Sylphid",
    "Inspector Captain", "Inquisitor Captain", "Assassin", "Assassin Leader",
    "Bandit", "Bargast", "Ursak", "Gorgo", "Medusa Gorgo", "Karnak",
}


def pick_sfx(en_text: str, cut_idx: int) -> Optional[Dict[str, Any]]:
    for pat, style, ko_sfx, en_sfx in SFX_RULES:
        if pat.search(en_text):
            pos = (
                {"top": "18px", "right": "22px", "rotate": "7deg"}
                if cut_idx % 2 == 0
                else {"top": "18px", "left": "22px", "rotate": "-8deg"}
            )
            return {
                "kind": "sfx",
                "style": style,
                "pos": pos,
                "text": {"ko": ko_sfx, "en": en_sfx},
            }
    return None


def resolve_cut_image(ep: int, cut_idx: int, cut: Dict[str, Any]) -> Path:
    ep_dir = STUDIO_DIR / f"snshero_ep{ep:02d}_en"
    kf_name = cut.get("keyframe")
    if kf_name:
        kf_path = ep_dir / "keyframes" / kf_name
        if kf_path.is_file() and kf_path.stat().st_size > 1000:
            return kf_path
    sync_path = ep_dir / "sync_frames" / f"sync{cut_idx:02d}.jpg"
    if sync_path.is_file() and sync_path.stat().st_size > 1000:
        return sync_path
    raise FileNotFoundError(f"Missing image for EP{ep:02d} cut{cut_idx:02d}")


def wrap_caption_lines(text: str, max_chars: int) -> str:
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) <= max_chars:
        return text
    # Split cleanly near midpoint at a space or punctuation
    mid = len(text) // 2
    best = None
    for off in range(0, min(20, mid)):
        for sign in (1, -1):
            p = mid + sign * off
            if 10 < p < len(text) - 8 and text[p] in " —,":
                best = p + (0 if text[p] == " " else 1)
                break
        if best is not None:
            break
    if best:
        return text[:best].strip() + "\n" + text[best:].strip()
    return text


def build_ep_script_data(ep: int, ko_trans: Dict[str, Any], ep_meta: Dict[str, Any]) -> Tuple[Dict[str, Any], Dict[str, Path]]:
    """Build script_data JSON and asset mapping for EP02..EP40."""
    proj = json.loads((STUDIO_DIR / f"snshero_ep{ep:02d}_en/project.json").read_text(encoding="utf-8"))
    cuts = proj.get("cuts", [])
    tr_ep = ko_trans[str(ep)]
    tr_cuts = tr_ep["cuts"]

    title_ko = ep_meta["titleKo"]
    title_en = ep_meta["titleEn"]
    sub_ko = tr_ep.get("subtitleKo", "")
    sub_en = tr_ep.get("subtitleEn", "")

    asset_map: Dict[str, Path] = {}
    for idx, c in enumerate(cuts):
        src = resolve_cut_image(ep, idx, c)
        rel = f"assets/p{idx + 1:02d}_{src.name}"
        asset_map[rel] = src

    blocks: List[Dict[str, Any]] = [
        {"id": "hero_title", "type": "title", "height": 330}
    ]

    n = len(cuts)
    i = 0
    while i < n:
        c = cuts[i]
        tc = tr_cuts[i]
        speaker = (c.get("speaker") or "Narrator").strip()
        en_text = tc["en"]
        ko_text = tc["ko"]
        img_rel = f"assets/p{i + 1:02d}_{resolve_cut_image(ep, i, c).name}"

        # Insert atmospheric beat divider at ~1/3 and ~2/3 of episode for pacing
        if i == 7:
            blocks.append({
                "id": f"beat_{ep}_1",
                "type": "beat",
                "theme": "frost",
                "height": 112,
                "text": {"ko": "이어지는 운명의 장", "en": "Meanwhile — The Path Ahead"},
            })
        elif i == 14:
            blocks.append({
                "id": f"beat_{ep}_2",
                "type": "beat",
                "theme": "ember" if ep % 2 == 1 else "frost",
                "height": 118,
                "text": {"ko": "절정으로 치닫는 순간", "en": "And then — Turning Point"},
            })

        # Check if we can pair i and i+1 into a dynamic 2-column split panel!
        # Conditions: not first/last cut, not right before beat, both are dialogue (non-Narrator),
        # different speakers, concise lines (<= 115 chars EN)
        can_split = (
            1 <= i < n - 2
            and i not in (6, 13)
            and speaker != "Narrator"
            and (cuts[i + 1].get("speaker") or "Narrator").strip() != "Narrator"
            and speaker != (cuts[i + 1].get("speaker") or "").strip()
            and len(en_text) <= 115
            and len(tr_cuts[i + 1]["en"]) <= 115
        )
        if can_split:
            c2 = cuts[i + 1]
            tc2 = tr_cuts[i + 1]
            sp2 = (c2.get("speaker") or "Kadan").strip()
            img_rel2 = f"assets/p{i + 2:02d}_{resolve_cut_image(ep, i + 1, c2).name}"

            st1 = "villain" if speaker in VILLAIN_SPEAKERS else ("shout" if "!" in en_text else "normal")
            st2 = "villain" if sp2 in VILLAIN_SPEAKERS else ("shout" if "!" in tc2["en"] else "normal")

            col1_ov = [{
                "kind": "bubble",
                "style": st1,
                "tail": "top-center",
                "speaker": speaker,
                "pos": {"bottom": "14px", "left": "12px", "right": "12px"},
                "text": {"ko": ko_text, "en": en_text},
            }]
            sfx1 = pick_sfx(en_text, i)
            if sfx1:
                sfx1["pos"] = {"top": "14px", "right": "14px", "rotate": "-8deg", "fontSize": "26px"}
                col1_ov.insert(0, sfx1)

            col2_ov = [{
                "kind": "bubble",
                "style": st2,
                "tail": "top-center",
                "speaker": sp2,
                "pos": {"bottom": "14px", "left": "12px", "right": "12px"},
                "text": {"ko": tc2["ko"], "en": tc2["en"]},
            }]
            sfx2 = pick_sfx(tc2["en"], i + 1)
            if sfx2 and not sfx1:
                sfx2["pos"] = {"top": "14px", "left": "14px", "rotate": "7deg", "fontSize": "26px"}
                col2_ov.insert(0, sfx2)

            blocks.append({
                "id": f"p{i + 1:02d}_p{i + 2:02d}",
                "type": "split-2col",
                "gutterTop": 46,
                "height": 510,
                "gap": 14,
                "columns": [
                    {"id": f"p{i + 1:02d}", "image": img_rel, "objectPosition": "50% 28%", "overlays": col1_ov},
                    {"id": f"p{i + 2:02d}", "image": img_rel2, "objectPosition": "50% 28%", "overlays": col2_ov},
                ],
            })
            i += 2
            continue

        # Single panel layout rhythm
        gutter_top = 0 if i in (0, 7, 14) else (48 if i % 3 == 0 else 42)
        overlays: List[Dict[str, Any]] = []
        caption_bottom: Optional[Dict[str, str]] = None

        if i == 0:
            layout = "full-tall"
            height = 560
            vignette = "bottom"
            if en_text:
                overlays.append({
                    "kind": "narration",
                    "pos": {"top": "20px", "right": "22px", "maxWidth": "380px"},
                    "text": {"ko": wrap_caption_lines(ko_text, 34), "en": en_text},
                })
            sfx = pick_sfx(en_text, i) or {
                "kind": "sfx",
                "style": "ice" if ep <= 12 else "gold",
                "pos": {"bottom": "24px", "left": "24px", "rotate": "-7deg"},
                "text": {"ko": "스으윽—", "en": "WHOOOOSH—"},
            }
            sfx["pos"] = {"bottom": "24px", "left": "24px", "rotate": "-7deg"}
            overlays.append(sfx)
        elif i == n - 1:
            layout = "full-bleed-finale"
            height = 530
            vignette = "bottom"
            if speaker == "Narrator" and en_text:
                overlays.append({
                    "kind": "narration",
                    "pos": {"top": "18px", "left": "50%", "transform": "translateX(-50%)", "width": "620px"},
                    "text": {"ko": wrap_caption_lines(ko_text, 44), "en": en_text},
                })
            elif en_text:
                caption_bottom = {"ko": ko_text, "en": en_text}
        elif speaker == "Narrator":
            vignette = None
            if i % 4 == 1 or len(en_text) > 95:
                layout = "framed-wide"
                height = 450
                if en_text:
                    caption_bottom = {"ko": ko_text, "en": en_text}
                sfx = pick_sfx(en_text, i)
                if sfx:
                    overlays.append(sfx)
            else:
                layout = "full-bleed-wide" if i % 2 == 0 else "insert-wide"
                height = 465
                if en_text:
                    pos = (
                        {"top": "16px", "left": "22px", "maxWidth": "460px"}
                        if i % 2 == 0
                        else {"top": "16px", "right": "22px", "maxWidth": "460px"}
                    )
                    overlays.append({
                        "kind": "narration",
                        "pos": pos,
                        "text": {"ko": wrap_caption_lines(ko_text, 38), "en": en_text},
                    })
                sfx = pick_sfx(en_text, i)
                if sfx:
                    sfx["pos"] = {"bottom": "20px", "right": "24px", "rotate": "-7deg"} if i % 2 == 0 else {"bottom": "20px", "left": "24px", "rotate": "7deg"}
                    overlays.append(sfx)
        else:
            # Character dialogue cut
            vignette = None
            is_climax = ("!" in en_text and i >= 11) or i in (15, 16, 17)
            layout = "full-bleed-climax" if is_climax and i in (15, 16) else ("impact-tall" if is_climax else "framed-wide")
            height = 560 if layout in ("full-bleed-climax", "impact-tall") else 465

            is_villain = speaker in VILLAIN_SPEAKERS
            is_shout = "!" in en_text or "!!" in en_text
            if is_villain and is_shout:
                bstyle = "villain-shout"
            elif is_villain:
                bstyle = "villain"
            elif is_shout:
                bstyle = "shout"
            else:
                bstyle = "normal"

            sfx = pick_sfx(en_text, i)
            if sfx:
                overlays.append(sfx)

            if en_text:
                # Position speech bubble along lower third so character faces remain clearly visible
                if len(en_text) > 105:
                    bpos = {"bottom": "16px", "left": "50%", "transform": "translateX(-50%)", "width": "560px"}
                    btail = "top-center"
                elif i % 2 == 0:
                    bpos = {"bottom": "16px", "left": "20px", "maxWidth": "440px"}
                    btail = "top-left"
                else:
                    bpos = {"bottom": "16px", "right": "20px", "maxWidth": "440px"}
                    btail = "top-right"

                overlays.append({
                    "kind": "bubble",
                    "style": bstyle,
                    "tail": btail,
                    "speaker": speaker,
                    "pos": bpos,
                    "text": {"ko": ko_text, "en": en_text},
                })

        panel_obj: Dict[str, Any] = {
            "id": f"p{i + 1:02d}",
            "type": "panel",
            "layout": layout,
            "image": img_rel,
            "height": height,
            "objectPosition": "50% 42%" if speaker != "Narrator" else "50% 48%",
            "gutterTop": gutter_top,
            "overlays": overlays,
        }
        if vignette:
            panel_obj["vignette"] = vignette
        if caption_bottom:
            panel_obj["captionBottom"] = caption_bottom

        blocks.append(panel_obj)
        i += 1

    blocks.append({"id": "ending_card", "type": "ending", "height": 320})

    ending_kicker_ko = "40화 대단원 완결 · snshero.com 에서 이어집니다" if ep == 40 else f"{ep}화 완결 · 다음 화에서 계속"
    ending_kicker_en = "EPISODE 40 FINALE · PLAY THE FULL SAGA" if ep == 40 else f"END OF EPISODE {ep} · TO BE CONTINUED"

    script_data = {
        "meta": {
            "episode": ep,
            "series": {"ko": "눈히어로 : 카단의 여정", "en": "SNSHero : Kadan's Journey"},
            "badge": {"ko": f"EPISODE {ep:02d} · 눈히어로 공식 웹툰", "en": f"EPISODE {ep:02d} · OFFICIAL WEBTOON"},
            "title": {"ko": title_ko, "en": title_en},
            "subtitle": {"ko": sub_ko, "en": sub_en},
            "ui": {
                "scrollHint": {"ko": "아래로 스크롤하여 감상하세요", "en": "SCROLL DOWN TO READ"},
                "switchLangLabel": {"ko": "ENGLISH", "en": "한국어"},
                "backToTop": {"ko": "맨 위로", "en": "TOP"},
                "playCta": {"ko": "snshero.com 에서 무료 카드 배틀 플레이 →", "en": "Play the Free Story Card Game at snshero.com →"},
                "endingKicker": {"ko": ending_kicker_ko, "en": ending_kicker_en},
                "endingSub": {
                    "ko": "웹툰의 영웅과 보스를 직접 지휘하는 무료 전략 카드 배틀 · 로그인 시 3팩 무료",
                    "en": "Command these heroes & bosses in the Free Strategy Card Game · 3 Free Packs on Login",
                },
            },
        },
        "blocks": blocks,
    }
    return script_data, asset_map


def prepare_html_template() -> str:
    """Adapt EP01 pilot index.html so it reads window.WEBTOON_DATA cleanly."""
    src_html = (EP01_PILOT_DIR / "index.html").read_text(encoding="utf-8")
    # Support generic window.WEBTOON_DATA fallback to window.WEBTOON_EP01
    html = src_html.replace(
        "const DATA = window.WEBTOON_EP01;",
        "const DATA = window.WEBTOON_DATA || window.WEBTOON_EP01;",
    )
    # Remove any fixed width override conflicts on split-2col bubbles
    html = html.replace(
        ".speech-bubble {",
        ".speech-bubble {\n      max-width: calc(100% - 24px);",
    )
    return html


def capture_full_strip(page, url: str, min_imgs: int) -> Image.Image:
    errors: List[str] = []
    page.on("pageerror", lambda err: errors.append(f"pageerror: {err}"))
    page.on("console", lambda msg: errors.append(f"console.{msg.type}: {msg.text}") if msg.type == "error" else None)

    page.goto(url, wait_until="load")
    page.wait_for_function(
        f"""() => {{
            if (!window.__WEBTOON_READY) return false;
            const imgs = Array.from(document.querySelectorAll('img'));
            return imgs.length >= {min_imgs} && imgs.every(i => i.complete && i.naturalWidth > 0);
        }}""",
        timeout=25000,
    )
    page.evaluate("() => document.fonts.ready")
    page.wait_for_timeout(80)

    if errors:
        raise RuntimeError(f"Browser errors on {url}: {errors}")

    total_height = page.evaluate("() => Math.ceil(document.getElementById('webtoon-canvas').getBoundingClientRect().height)")
    canvas_width = page.evaluate("() => Math.round(document.getElementById('webtoon-canvas').getBoundingClientRect().width)")
    if canvas_width != CANVAS_W:
        raise AssertionError(f"Expected canvas width {CANVAS_W}, got {canvas_width}")

    full_img = Image.new("RGB", (CANVAS_W, total_height), (11, 14, 20))
    prev_y = -1
    for scroll_y in range(0, total_height, SLICE_H):
        page.evaluate(f"window.scrollTo(0, {scroll_y})")
        page.wait_for_timeout(25)
        actual_y = int(round(page.evaluate("window.scrollY")))
        png_bytes = page.screenshot(type="png")
        chunk = Image.open(io.BytesIO(png_bytes)).convert("RGB")

        take_h = min(SLICE_H, total_height - actual_y)
        if take_h > 0:
            cropped = chunk.crop((0, 0, CANVAS_W, take_h))
            full_img.paste(cropped, (0, actual_y))

        if actual_y + SLICE_H >= total_height - 1 or actual_y == prev_y:
            break
        prev_y = actual_y

    return full_img


def save_jpeg_under_limit(img: Image.Image, path: Path, max_bytes: int, start_q: int = 91) -> int:
    q = start_q
    while q >= 60:
        img.save(path, format="JPEG", quality=q, optimize=True)
        sz = path.stat().st_size
        if sz <= max_bytes:
            return sz
        q -= 5
    return path.stat().st_size


def slice_and_save_jpeg(
    strip: Image.Image,
    out_dir: Path,
    prefix: str,
    target_w: int,
    max_slice_bytes: int = MAX_SLICE_BYTES,
    max_total_bytes: int = MAX_EP_BYTES,
) -> List[Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    for old in out_dir.glob("*.jpg"):
        old.unlink()

    if strip.width != target_w:
        new_h = int(round(strip.height * (target_w / strip.width)))
        strip = strip.resize((target_w, new_h), Image.Resampling.LANCZOS)

    total_h = strip.height
    num_slices = math.ceil(total_h / SLICE_H)

    q = 91
    while q >= 65:
        paths: List[Path] = []
        total_bytes = 0
        for idx in range(num_slices):
            top = idx * SLICE_H
            bottom = min((idx + 1) * SLICE_H, total_h)
            tile = strip.crop((0, top, target_w, bottom))
            sp = out_dir / f"{prefix}_{idx + 1:02d}.jpg"
            sz = save_jpeg_under_limit(tile, sp, max_slice_bytes, start_q=q)
            total_bytes += sz
            paths.append(sp)
        if total_bytes <= max_total_bytes:
            return paths
        q -= 6

    raise RuntimeError(f"{out_dir} exceeded {max_total_bytes} bytes even at q={q}")


def slice_and_save_webp(strip: Image.Image, out_dir: Path) -> List[Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    for old in out_dir.glob("*.webp"):
        old.unlink()
    total_h = strip.height
    num_slices = math.ceil(total_h / SLICE_H)
    paths: List[Path] = []
    for idx in range(num_slices):
        top = idx * SLICE_H
        bottom = min((idx + 1) * SLICE_H, total_h)
        tile = strip.crop((0, top, strip.width, bottom))
        sp = out_dir / f"slice_{idx + 1:02d}.webp"
        tile.save(sp, format="WEBP", quality=82, method=4)
        paths.append(sp)
    return paths


def save_contact_sheet(slice_paths: List[Path], grid_path: Path):
    cols = 4
    thumb_w = 340
    thumb_h = 544
    pad = 12
    rows = math.ceil(len(slice_paths) / cols)
    grid = Image.new("RGB", (cols * thumb_w + (cols + 1) * pad, rows * thumb_h + (rows + 1) * pad), (24, 28, 38))
    draw = ImageDraw.Draw(grid)
    for i, sp in enumerate(slice_paths):
        r, c = divmod(i, cols)
        x = pad + c * (thumb_w + pad)
        y = pad + r * (thumb_h + pad)
        with Image.open(sp) as im:
            im_rgb = im.convert("RGB")
            sh = int(round(im_rgb.height * (thumb_w / im_rgb.width)))
            grid.paste(im_rgb.resize((thumb_w, sh), Image.Resampling.LANCZOS), (x, y))
            draw.rectangle([x, y, x + 92, y + 22], fill=(11, 14, 20))
            draw.text((x + 5, y + 5), f"#{i + 1:02d} ({im_rgb.width}x{im_rgb.height})", fill=(250, 204, 21))
    grid_path.parent.mkdir(parents=True, exist_ok=True)
    grid.save(grid_path, format="JPEG", quality=84)


def crop_center_thumb(src_img_path: Path, out_path: Path, target_w: int, target_h: int):
    with Image.open(src_img_path) as im:
        im = im.convert("RGB")
        sw, sh = im.size
        target_ratio = target_w / target_h
        src_ratio = sw / sh
        if src_ratio > target_ratio:
            crop_w = int(round(sh * target_ratio))
            x0 = (sw - crop_w) // 2
            cropped = im.crop((x0, 0, x0 + crop_w, sh))
        else:
            crop_h = int(round(sw / target_ratio))
            y0 = max(0, (sh - crop_h) // 3)
            cropped = im.crop((0, y0, sw, y0 + crop_h))
        resized = cropped.resize((target_w, target_h), Image.Resampling.LANCZOS)
        save_jpeg_under_limit(resized, out_path, 480 * 1024, start_q=92)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--start", type=int, default=1)
    parser.add_argument("--end", type=int, default=40)
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()

    OUT_ROOT.mkdir(parents=True, exist_ok=True)
    WEB_V2_DIR.mkdir(parents=True, exist_ok=True)

    ko_trans = json.loads(KO_TRANS_PATH.read_text(encoding="utf-8"))
    episodes_meta = {int(e["ep"]): e for e in json.loads(EPISODES_JSON.read_text(encoding="utf-8"))}
    html_tpl = prepare_html_template()

    manifest: Dict[str, Any] = {}
    if WEB_V2_MANIFEST.exists():
        try:
            manifest = json.loads(WEB_V2_MANIFEST.read_text(encoding="utf-8"))
        except Exception:
            manifest = {}

    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": CANVAS_W, "height": SLICE_H}, device_scale_factor=1)
        page = ctx.new_page()

        for ep in range(args.start, args.end + 1):
            ep_out = OUT_ROOT / f"ep{ep:02d}"
            naver_dir = ep_out / "naver_ko"
            canvas_dir = ep_out / "canvas_en"
            web_ko_dir = WEB_V2_DIR / "ko" / f"ep{ep:02d}"
            web_en_dir = WEB_V2_DIR / "en" / f"ep{ep:02d}"
            ep_meta = episodes_meta[ep]

            # Prepare episode folder
            if ep == 1:
                ep_html = EP01_PILOT_DIR / "index.html"
                min_imgs = 22
                thumb_src = EP01_PILOT_DIR / "assets/p01_kf00.jpg"
            else:
                ep_out.mkdir(parents=True, exist_ok=True)
                assets_dir = ep_out / "assets"
                assets_dir.mkdir(parents=True, exist_ok=True)
                script_data, asset_map = build_ep_script_data(ep, ko_trans, ep_meta)
                for rel, src in asset_map.items():
                    dst = ep_out / rel
                    if not dst.exists() or dst.stat().st_size != src.stat().st_size:
                        shutil.copy2(src, dst)
                (ep_out / "script_data.json").write_text(json.dumps(script_data, ensure_ascii=False, indent=2), encoding="utf-8")
                (ep_out / "script_data.js").write_text(
                    "window.WEBTOON_DATA = " + json.dumps(script_data, ensure_ascii=False, indent=2) + ";\n",
                    encoding="utf-8",
                )
                ep_html = ep_out / "index.html"
                ep_html.write_text(html_tpl, encoding="utf-8")
                min_imgs = len(asset_map)
                # Use cut00 or cut01 for thumbnail
                thumb_src = resolve_cut_image(ep, 0, {}) if (STUDIO_DIR / f"snshero_ep{ep:02d}_en/keyframes/kf00.jpg").is_file() else (STUDIO_DIR / f"snshero_ep{ep:02d}_en/sync_frames/sync00.jpg")
                first_rel = next(iter(asset_map.values()))
                thumb_src = first_rel

            done_marker = ep_out / ".done.json"
            if not args.force and done_marker.exists() and naver_dir.exists() and canvas_dir.exists() and web_ko_dir.exists() and web_en_dir.exists():
                info = json.loads(done_marker.read_text(encoding="utf-8"))
                manifest[str(ep)] = info["manifestEntry"]
                print(f"[EP{ep:02d}] cached ({info['koSlices']} KO / {info['enSlices']} EN slices)", flush=True)
                continue

            ep_out.mkdir(parents=True, exist_ok=True)
            base_url = ep_html.as_uri()

            # Capture KO 800px
            ko_strip = capture_full_strip(page, f"{base_url}?export=1&lang=ko", min_imgs)
            ko_strip.save(ep_out / "webtoon_ko_800_full.jpg", format="JPEG", quality=91, optimize=True)
            naver_slices = slice_and_save_jpeg(ko_strip, naver_dir, f"EP{ep:02d}_KO", NAVER_W)
            web_ko_slices = slice_and_save_webp(ko_strip, web_ko_dir)
            save_contact_sheet(naver_slices, ep_out / "verify_ko_grid.jpg")

            # Capture EN 800px
            en_strip = capture_full_strip(page, f"{base_url}?export=1&lang=en", min_imgs)
            en_strip.save(ep_out / "webtoon_en_800_full.jpg", format="JPEG", quality=91, optimize=True)
            canvas_slices = slice_and_save_jpeg(en_strip, canvas_dir, f"EP{ep:02d}_EN", CANVAS_W)
            web_en_slices = slice_and_save_webp(en_strip, web_en_dir)
            save_contact_sheet(canvas_slices, ep_out / "verify_en_grid.jpg")

            # Thumbnails for Naver (202x120) & WEBTOON Canvas (160x151)
            crop_center_thumb(thumb_src, ep_out / "thumb_naver_202x120.jpg", 202, 120)
            crop_center_thumb(thumb_src, ep_out / "thumb_canvas_160x151.jpg", 160, 151)

            manifest_entry = {
                "episodeNumber": ep,
                "titleKo": ep_meta["titleKo"],
                "titleEn": ep_meta["titleEn"],
                "ko": [f"/webtoon-v2/ko/ep{ep:02d}/{p.name}" for p in web_ko_slices],
                "en": [f"/webtoon-v2/en/ep{ep:02d}/{p.name}" for p in web_en_slices],
            }
            manifest[str(ep)] = manifest_entry

            naver_kb = sum(p.stat().st_size for p in naver_slices) // 1024
            canvas_kb = sum(p.stat().st_size for p in canvas_slices) // 1024
            done_info = {
                "ep": ep,
                "koSlices": len(naver_slices),
                "enSlices": len(canvas_slices),
                "naverTotalKB": naver_kb,
                "canvasTotalKB": canvas_kb,
                "manifestEntry": manifest_entry,
            }
            done_marker.write_text(json.dumps(done_info, ensure_ascii=False, indent=2), encoding="utf-8")
            print(
                f"[EP{ep:02d}] DONE | Naver KO: {len(naver_slices)}x690px ({naver_kb}KB) | "
                f"Canvas EN: {len(canvas_slices)}x800px ({canvas_kb}KB)",
                flush=True,
            )

        ctx.close()
        browser.close()

    # Build 16:9 Promo thumbnails from EP01 new webtoon top slice (title + p01 hero art)
    for lang_key, src_strip_path, out_thumb_name in [
        ("ko", OUT_ROOT / "ep01/webtoon_ko_800_full.jpg", "thumb_webtoon_ko.webp"),
        ("en", OUT_ROOT / "ep01/webtoon_en_800_full.jpg", "thumb_webtoon_en.webp"),
    ]:
        if src_strip_path.exists():
            with Image.open(src_strip_path) as full:
                # Crop top 800x450 (16:9) starting around y=220 so title + snowy Elwin panel appear cleanly
                # Or compose a clean 800x450 banner from the hero title & p01
                crop_y = 140
                banner = full.crop((0, crop_y, 800, crop_y + 450))
                banner.save(WEB_V2_DIR / out_thumb_name, format="WEBP", quality=86, method=4)

    ordered_manifest = {str(k): manifest[str(k)] for k in sorted(map(int, manifest.keys()))}
    WEB_V2_MANIFEST.write_text(json.dumps(ordered_manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"All requested episodes complete! Manifest written: {WEB_V2_MANIFEST} ({len(ordered_manifest)} eps)")


if __name__ == "__main__":
    main()
