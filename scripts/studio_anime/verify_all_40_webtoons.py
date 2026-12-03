#!/usr/bin/env python3
"""Verify all 40 KO/EN webtoon episodes (80 episodes total) against platform & website specs."""

from __future__ import annotations

import json
from pathlib import Path
from PIL import Image

REPO_ROOT = Path("/Users/dayyoung/project/snshero")
OUT_ROOT = REPO_ROOT / "output/studio_anime/webtoon_all"
WEB_V2_DIR = REPO_ROOT / "public/webtoon-v2"
MANIFEST_PATH = REPO_ROOT / "src/content/webtoonV2Manifest.json"

MAX_SLICE_BYTES = 2 * 1024 * 1024
MAX_EP_BYTES = 20 * 1024 * 1024


def main():
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    assert len(manifest) == 40, f"Expected 40 episodes in manifest, got {len(manifest)}"

    errors = []
    naver_total_slices = 0
    canvas_total_slices = 0

    for ep in range(1, 41):
        ep_dir = OUT_ROOT / f"ep{ep:02d}"
        naver_dir = ep_dir / "naver_ko"
        canvas_dir = ep_dir / "canvas_en"

        # Thumbnails
        t_naver = ep_dir / "thumb_naver_202x120.jpg"
        t_canvas = ep_dir / "thumb_canvas_160x151.jpg"
        for t_path, ew, eh in [(t_naver, 202, 120), (t_canvas, 160, 151)]:
            if not t_path.is_file():
                errors.append(f"Missing thumbnail {t_path}")
                continue
            with Image.open(t_path) as im:
                if im.size != (ew, eh):
                    errors.append(f"{t_path} size {im.size} != {(ew, eh)}")
            if t_path.stat().st_size > 500 * 1024:
                errors.append(f"{t_path} > 500KB")

        # Naver KO slices (<= 690px wide, <= 1280px tall, < 2MB/slice, < 20MB total)
        ko_files = sorted(naver_dir.glob("*.jpg"))
        if not ko_files:
            errors.append(f"EP{ep:02d} no naver_ko slices")
        ko_ep_bytes = 0
        for sp in ko_files:
            sz = sp.stat().st_size
            ko_ep_bytes += sz
            if sz > MAX_SLICE_BYTES:
                errors.append(f"{sp} size {sz} > 2MB")
            with Image.open(sp) as im:
                if im.width != 690 or im.height > 1280 or im.height < 10:
                    errors.append(f"{sp} invalid dims {im.size}")
        if ko_ep_bytes > MAX_EP_BYTES:
            errors.append(f"EP{ep:02d} naver_ko total {ko_ep_bytes} > 20MB")
        naver_total_slices += len(ko_files)

        # WEBTOON Canvas EN slices (800 x <= 1280px, < 2MB/slice, < 20MB total)
        en_files = sorted(canvas_dir.glob("*.jpg"))
        if not en_files:
            errors.append(f"EP{ep:02d} no canvas_en slices")
        en_ep_bytes = 0
        for sp in en_files:
            sz = sp.stat().st_size
            en_ep_bytes += sz
            if sz > MAX_SLICE_BYTES:
                errors.append(f"{sp} size {sz} > 2MB")
            with Image.open(sp) as im:
                if im.width != 800 or im.height > 1280 or im.height < 10:
                    errors.append(f"{sp} invalid dims {im.size}")
        if en_ep_bytes > MAX_EP_BYTES:
            errors.append(f"EP{ep:02d} canvas_en total {en_ep_bytes} > 20MB")
        canvas_total_slices += len(en_files)

        # Website WebP slices
        m = manifest[str(ep)]
        for rel in m["ko"] + m["en"]:
            fp = REPO_ROOT / "public" / rel.lstrip("/")
            if not fp.is_file() or fp.stat().st_size == 0:
                errors.append(f"Missing or empty webp: {fp}")
            else:
                with Image.open(fp) as im:
                    if im.width != 800 or im.height < 10 or im.height > 1280:
                        errors.append(f"Invalid webp dims {fp}: {im.size}")

    for thumb in ("thumb_webtoon_ko.webp", "thumb_webtoon_en.webp"):
        tp = WEB_V2_DIR / thumb
        if not tp.is_file():
            errors.append(f"Missing promo thumbnail {tp}")

    web_v2_bytes = sum(p.stat().st_size for p in WEB_V2_DIR.rglob("*") if p.is_file())
    print(f"Verified 40 KO + 40 EN episodes:")
    print(f"  Naver KO slices: {naver_total_slices}")
    print(f"  Canvas EN slices: {canvas_total_slices}")
    print(f"  public/webtoon-v2 total size: {web_v2_bytes / (1024 * 1024):.2f} MB")
    print(f"  Errors: {len(errors)}")
    for e in errors[:20]:
        print("  ERROR:", e)
    if errors:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
