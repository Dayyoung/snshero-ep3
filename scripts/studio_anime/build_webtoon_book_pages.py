#!/usr/bin/env python3
"""
Build uncut cutscene-aligned hardcover book pages (800x1200 WebP) for Elwin Grand Library.

Instead of blindly slicing 800px strips every 1280px (which cuts panels, faces, and speech bubbles
in half), this script measures each atomic block in the rendered EP01~EP40 webtoon DOM
(`title`, `panel`, `split-2col`, `beat`, `snow-fade`, `ending`) and packs whole blocks cleanly
onto 800x1200 book pages without ever splitting a single cutscene block across pages.

Outputs:
  - public/webtoon-v2/book/{ko,en}/ep{ep:02d}/page_{idx:02d}.webp
  - src/content/webtoonBookManifest.json
  - output/studio_anime/webtoon_all/verify_book_ep01_ko.jpg
  - output/studio_anime/webtoon_all/verify_book_ep02_ko.jpg
"""

from __future__ import annotations

import argparse
import io
import json
import math
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

REPO_ROOT = Path("/Users/dayyoung/project/snshero")
STUDIO_DIR = REPO_ROOT / "output/studio_anime"
EP01_PILOT_DIR = STUDIO_DIR / "snshero_ep01_webtoon"
OUT_ROOT = STUDIO_DIR / "webtoon_all"
EPISODES_JSON = REPO_ROOT / "src/content/episodes.json"

BOOK_OUT_DIR = REPO_ROOT / "public/webtoon-v2/book"
BOOK_MANIFEST_PATH = REPO_ROOT / "src/content/webtoonBookManifest.json"

CANVAS_W = 800
CAPTURE_SLICE_H = 1280
PAGE_W = 800
PAGE_H = 1200
PAD_Y = 20
BLOCK_GAP = 18
USABLE_H = PAGE_H - PAD_Y * 2  # 1160px
BG_COLOR = (11, 14, 20)  # #0b0e14 (--bg-canvas)


@dataclass
class AtomicBlock:
    block_type: str
    image: Image.Image


def resolve_ep_html(ep: int) -> Path:
    if ep == 1:
        return EP01_PILOT_DIR / "index.html"
    return OUT_ROOT / f"ep{ep:02d}/index.html"


def capture_full_strip_from_page(page, total_height: int) -> Image.Image:
    full_img = Image.new("RGB", (CANVAS_W, total_height), BG_COLOR)
    prev_y = -1
    for scroll_y in range(0, total_height, CAPTURE_SLICE_H):
        page.evaluate(f"window.scrollTo(0, {scroll_y})")
        page.wait_for_timeout(25)
        actual_y = int(round(page.evaluate("window.scrollY")))
        png_bytes = page.screenshot(type="png")
        chunk = Image.open(io.BytesIO(png_bytes)).convert("RGB")

        take_h = min(CAPTURE_SLICE_H, total_height - actual_y)
        if take_h > 0:
            cropped = chunk.crop((0, 0, CANVAS_W, take_h))
            full_img.paste(cropped, (0, actual_y))

        if actual_y + CAPTURE_SLICE_H >= total_height - 1 or actual_y == prev_y:
            break
        prev_y = actual_y
    return full_img


def measure_dom_blocks(page, html_path: Path, lang: str) -> Dict[str, Any]:
    errors: List[str] = []

    def on_page_error(err):
        errors.append(f"pageerror: {err}")

    def on_console(msg):
        if msg.type == "error":
            errors.append(f"console.error: {msg.text}")

    page.on("pageerror", on_page_error)
    page.on("console", on_console)

    try:
        url = f"{html_path.as_uri()}?export=1&lang={lang}"
        page.goto(url, wait_until="load")
        page.wait_for_function(
            """() => {
                if (!window.__WEBTOON_READY) return false;
                const imgs = Array.from(document.querySelectorAll('img'));
                return imgs.length > 0 && imgs.every(i => i.complete && i.naturalWidth > 0);
            }""",
            timeout=25000,
        )
        page.evaluate("() => document.fonts.ready")
        page.wait_for_timeout(60)
        page.evaluate("window.scrollTo(0, 0)")

        if errors:
            raise RuntimeError(f"Browser errors on {url}: {errors}")

        result = page.evaluate(
            """() => {
                const canvas = document.getElementById('webtoon-canvas');
                const canvasRect = canvas.getBoundingClientRect();
                const canvasWidth = Math.round(canvasRect.width);
                const canvasHeight = Math.ceil(canvasRect.height);

                const classify = (el) => {
                    const cls = el.classList;
                    if (cls.contains('hero-title-block')) return 'title';
                    if (cls.contains('beat-block')) return 'beat';
                    if (cls.contains('snow-fade-block')) return 'snow-fade';
                    if (cls.contains('ending-card-block')) return 'ending';
                    if (cls.contains('split-2col-outer')) return 'split-2col';
                    if (cls.contains('panel-outer')) return 'panel';
                    return 'panel';
                };

                const blocks = [];
                for (const child of Array.from(canvas.children)) {
                    const btype = classify(child);
                    const nodes = [child, ...Array.from(child.querySelectorAll('*'))];
                    let minTop = Infinity;
                    let maxBottom = -Infinity;
                    for (const n of nodes) {
                        const r = n.getBoundingClientRect();
                        if (r.width === 0 && r.height === 0) continue;
                        if (r.top < minTop) minTop = r.top;
                        if (r.bottom > maxBottom) maxBottom = r.bottom;
                    }
                    if (!Number.isFinite(minTop) || !Number.isFinite(maxBottom)) continue;
                    const top = Math.max(0, Math.min(canvasHeight, Math.floor(minTop - canvasRect.top)));
                    const bottom = Math.max(0, Math.min(canvasHeight, Math.ceil(maxBottom - canvasRect.top)));
                    if (bottom > top) {
                        blocks.push({ type: btype, top, bottom });
                    }
                }
                return { canvasWidth, canvasHeight, blocks };
            }"""
        )
        return result
    finally:
        page.remove_listener("pageerror", on_page_error)
        page.remove_listener("console", on_console)


def extract_atomic_blocks(strip: Image.Image, blocks_meta: List[Dict[str, Any]]) -> List[AtomicBlock]:
    atomic_blocks: List[AtomicBlock] = []
    max_h = strip.height
    for meta in blocks_meta:
        top = max(0, min(max_h, int(meta["top"])))
        bottom = max(0, min(max_h, int(meta["bottom"])))
        if bottom <= top:
            continue
        cropped = strip.crop((0, top, strip.width, bottom))
        if cropped.width != PAGE_W:
            new_h = max(1, int(round(cropped.height * (PAGE_W / cropped.width))))
            cropped = cropped.resize((PAGE_W, new_h), Image.Resampling.LANCZOS)
        if cropped.height > USABLE_H:
            scale = USABLE_H / cropped.height
            new_w = max(1, int(round(cropped.width * scale)))
            cropped = cropped.resize((new_w, USABLE_H), Image.Resampling.LANCZOS)
        atomic_blocks.append(AtomicBlock(block_type=meta["type"], image=cropped))
    return atomic_blocks


def pack_blocks_into_pages(blocks: List[AtomicBlock]) -> List[List[AtomicBlock]]:
    pages: List[List[AtomicBlock]] = []
    current_page: List[AtomicBlock] = []
    current_h = 0

    for i, blk in enumerate(blocks):
        bh = blk.image.height
        # Prevent orphan beat / snow-fade dividers at the bottom of a page
        if blk.block_type in ("beat", "snow-fade") and current_page and i + 1 < len(blocks):
            next_bh = blocks[i + 1].image.height
            needed_with_next = current_h + BLOCK_GAP + bh + BLOCK_GAP + next_bh
            if needed_with_next > USABLE_H:
                pages.append(current_page)
                current_page = [blk]
                current_h = bh
                continue

        needed = bh if not current_page else current_h + BLOCK_GAP + bh
        if needed <= USABLE_H:
            current_page.append(blk)
            current_h = needed
        else:
            if current_page:
                pages.append(current_page)
            current_page = [blk]
            current_h = bh

    if current_page:
        pages.append(current_page)
    return pages


def render_page_image(page_blocks: List[AtomicBlock]) -> Image.Image:
    canvas = Image.new("RGB", (PAGE_W, PAGE_H), BG_COLOR)
    content_h = sum(b.image.height for b in page_blocks) + BLOCK_GAP * max(0, len(page_blocks) - 1)
    y = max(0, (PAGE_H - content_h) // 2)
    for blk in page_blocks:
        img = blk.image
        x = (PAGE_W - img.width) // 2
        canvas.paste(img, (x, y))
        y += img.height + BLOCK_GAP
    return canvas


def save_contact_sheet(page_paths: List[Path], grid_path: Path) -> None:
    cols = 4
    thumb_w = 320
    thumb_h = 480  # exact 800:1200 aspect ratio (2:3)
    pad = 12
    rows = max(1, math.ceil(len(page_paths) / cols))
    grid = Image.new("RGB", (cols * thumb_w + (cols + 1) * pad, rows * thumb_h + (rows + 1) * pad), (24, 28, 38))
    draw = ImageDraw.Draw(grid)
    for i, pp in enumerate(page_paths):
        r, c = divmod(i, cols)
        x = pad + c * (thumb_w + pad)
        y = pad + r * (thumb_h + pad)
        with Image.open(pp) as im:
            im_rgb = im.convert("RGB")
            resized = im_rgb.resize((thumb_w, thumb_h), Image.Resampling.LANCZOS)
            grid.paste(resized, (x, y))
            draw.rectangle([x, y, x + 115, y + 22], fill=(11, 14, 20))
            draw.text((x + 6, y + 5), f"p.{i + 1:02d} ({im_rgb.width}x{im_rgb.height})", fill=(250, 204, 21))
    grid_path.parent.mkdir(parents=True, exist_ok=True)
    grid.save(grid_path, format="JPEG", quality=85)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--start", type=int, default=1)
    parser.add_argument("--end", type=int, default=40)
    args = parser.parse_args()

    BOOK_OUT_DIR.mkdir(parents=True, exist_ok=True)
    episodes_meta = {int(e["ep"]): e for e in json.loads(EPISODES_JSON.read_text(encoding="utf-8"))}

    manifest: Dict[str, Any] = {}
    if BOOK_MANIFEST_PATH.exists():
        try:
            manifest = json.loads(BOOK_MANIFEST_PATH.read_text(encoding="utf-8"))
        except Exception:
            manifest = {}

    fallback_captures = 0

    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": CANVAS_W, "height": CAPTURE_SLICE_H}, device_scale_factor=1)
        page = ctx.new_page()

        for ep in range(args.start, args.end + 1):
            ep_meta = episodes_meta[ep]
            ep_html = resolve_ep_html(ep)
            if not ep_html.is_file():
                raise FileNotFoundError(f"Missing HTML for EP{ep:02d}: {ep_html}")

            lang_pages: Dict[str, List[str]] = {}
            for lang in ("ko", "en"):
                dom_info = measure_dom_blocks(page, ep_html, lang)
                canvas_w = int(dom_info["canvasWidth"])
                canvas_h = int(dom_info["canvasHeight"])
                if canvas_w != CANVAS_W:
                    raise AssertionError(f"EP{ep:02d} {lang}: expected width {CANVAS_W}, got {canvas_w}")

                strip_path = OUT_ROOT / f"ep{ep:02d}/webtoon_{lang}_800_full.jpg"
                strip: Image.Image
                if strip_path.is_file():
                    with Image.open(strip_path) as im:
                        strip = im.convert("RGB")
                else:
                    strip = capture_full_strip_from_page(page, canvas_h)
                    fallback_captures += 1

                if abs(strip.height - canvas_h) > 4:
                    print(
                        f"[EP{ep:02d} {lang}] strip height mismatch ({strip.height} vs DOM {canvas_h}); recapturing...",
                        flush=True,
                    )
                    strip = capture_full_strip_from_page(page, canvas_h)
                    fallback_captures += 1

                atomic_blocks = extract_atomic_blocks(strip, dom_info["blocks"])
                packed_pages = pack_blocks_into_pages(atomic_blocks)

                out_dir = BOOK_OUT_DIR / lang / f"ep{ep:02d}"
                out_dir.mkdir(parents=True, exist_ok=True)
                for old in out_dir.glob("*.webp"):
                    old.unlink()

                saved_paths: List[Path] = []
                for idx, page_blocks in enumerate(packed_pages, start=1):
                    page_img = render_page_image(page_blocks)
                    out_path = out_dir / f"page_{idx:02d}.webp"
                    page_img.save(out_path, format="WEBP", quality=82, method=4)
                    saved_paths.append(out_path)

                lang_pages[lang] = [f"/webtoon-v2/book/{lang}/ep{ep:02d}/{sp.name}" for sp in saved_paths]

                if lang == "ko" and ep in (1, 2):
                    save_contact_sheet(saved_paths, OUT_ROOT / f"verify_book_ep{ep:02d}_ko.jpg")

            manifest[str(ep)] = {
                "episodeNumber": ep,
                "titleKo": ep_meta["titleKo"],
                "titleEn": ep_meta["titleEn"],
                "ko": lang_pages["ko"],
                "en": lang_pages["en"],
            }
            print(
                f"[EP{ep:02d}] DONE | KO: {len(lang_pages['ko'])} pages | EN: {len(lang_pages['en'])} pages",
                flush=True,
            )

        ctx.close()
        browser.close()

    ordered_manifest = {str(k): manifest[str(k)] for k in sorted(map(int, manifest.keys()))}
    BOOK_MANIFEST_PATH.write_text(json.dumps(ordered_manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(
        f"Complete! {len(ordered_manifest)} episodes written to {BOOK_MANIFEST_PATH} (fallback_captures={fallback_captures})",
        flush=True,
    )


if __name__ == "__main__":
    main()
