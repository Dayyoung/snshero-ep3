#!/usr/bin/env python3
"""
Batch pixel-art asset builder for SNSHero /game (public/dia-assets & public/quest-assets).
Generates crisp grid-aligned pixel art under public/pixel-assets/{dia-assets,quest-assets}/**/*.png
while preserving original image dimensions (via nearest-neighbor block expansion) so every
Canvas drawImage source-crop coordinate and sprite sheet grid stays 100% compatible.

Any asset already marked as `pixelbanana` in public/pixel-assets/manifest.json is preserved
unless --force-all is passed.
"""
from __future__ import annotations

import argparse
import concurrent.futures
import json
import os
import time
from pathlib import Path
from typing import Tuple

import numpy as np
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = REPO_ROOT / "public"
OUT_ROOT = PUBLIC_DIR / "pixel-assets"
MANIFEST_PATH = OUT_ROOT / "manifest.json"

TARGET_DIRS = ["dia-assets", "quest-assets"]
IMAGE_EXTS = {".png", ".webp", ".jpg", ".jpeg"}


def choose_grid_and_colors(rel_posix: str, w: int, h: int) -> Tuple[int, int, bool]:
    """Return (target_cell_long_side, max_colors, binarize_alpha)."""
    p = rel_posix.lower()

    # Already native tiny pixel art (BrowserQuest 1x/2x/3x sprites)
    if "/img/1/" in p or "/img/2/" in p or "/img/3/" in p or "/img/story/" in p:
        return max(w, h), 32, True

    # VFX / glowing spells: keep soft alpha so additive/translucent auras don't turn into hard boxes
    if "/skill-vfx/" in p or "/vfx/" in p or "/skills/" in p or "/pixelfx/" in p:
        return 48, 20, False

    # Skill icons & item icons: crisp 32x32 pixel grid
    if "/skill-icons/" in p or "/items/" in p:
        return 32, 20, True

    # Multi-frame sprite sheets (8x3 = 2048x768, 4x1 = 1024x256, etc.)
    if "/summon-sheets/" in p:
        # 4 horizontal frames -> ~48px per frame = 192px wide
        return 192, 24, True
    if "/hd-sprites/" in p or "/webtoon/sheets/" in p or (w >= h * 2 and w >= 512):
        # 8x3 sheets -> ~48px per cell = 384px wide
        return 384, 24, True

    # Portraits, full-body class art, raid bosses, maps, arena backgrounds: 128px grid
    if (
        "/classes/" in p
        or "/raid-bosses/" in p
        or "/portraits/" in p
        or "/actors/" in p
        or "/maps/" in p
        or "/arena/" in p
        or "/palace/" in p
        or "/sky/" in p
        or "/webtoon/" in p
    ):
        return 128, 28, True

    # Combat units, world props, buildings, landmarks, wildlife, chests, vehicles: 64px grid
    return 64, 24, True


def pixelize_image(src_path: Path, dst_path: Path, rel_posix: str) -> Tuple[str, dict]:
    im = Image.open(src_path).convert("RGBA")
    orig_w, orig_h = im.size
    long_side = max(orig_w, orig_h)
    target_long, max_colors, binarize_alpha = choose_grid_and_colors(rel_posix, orig_w, orig_h)

    if long_side <= target_long:
        small = im
    else:
        scale = target_long / float(long_side)
        sw = max(8, int(round(orig_w * scale)))
        sh = max(8, int(round(orig_h * scale)))
        # Premultiplied alpha downsample prevents dark fringes on transparent edges
        arr = np.asarray(im, dtype=np.float32)
        a = arr[..., 3:4] / 255.0
        premul = np.concatenate([arr[..., :3] * a, arr[..., 3:4]], axis=-1)
        pm_img = Image.fromarray(np.clip(premul, 0, 255).astype(np.uint8), mode="RGBA")
        pm_small = pm_img.resize((sw, sh), Image.Resampling.BOX)
        s_arr = np.asarray(pm_small, dtype=np.float32)
        sa = s_arr[..., 3:4]
        safe_a = np.where(sa > 1.0, sa / 255.0, 1.0)
        unpremul_rgb = np.where(sa > 1.0, s_arr[..., :3] / safe_a, 0.0)
        out_arr = np.concatenate([np.clip(unpremul_rgb, 0, 255), sa], axis=-1).astype(np.uint8)
        small = Image.fromarray(out_arr, mode="RGBA")

    # Clean alpha channel
    s_arr = np.asarray(small, dtype=np.uint8).copy()
    alpha = s_arr[..., 3]
    has_transparency = bool((alpha < 250).any())

    if has_transparency and binarize_alpha:
        alpha = np.where(alpha >= 112, 255, 0).astype(np.uint8)
        s_arr[..., 3] = alpha
        # Zero RGB on fully transparent pixels so quantizer ignores background noise
        mask = alpha > 0
        if mask.any():
            rgb_img = Image.fromarray(s_arr[..., :3], mode="RGB")
            q_rgb = rgb_img.quantize(colors=max_colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
            q_arr = np.asarray(q_rgb, dtype=np.uint8)
            s_arr[..., :3] = np.where(mask[..., None], q_arr, 0)
    else:
        rgb_img = Image.fromarray(s_arr[..., :3], mode="RGB")
        q_rgb = rgb_img.quantize(colors=max_colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
        s_arr[..., :3] = np.asarray(q_rgb, dtype=np.uint8)
        if has_transparency:
            # Quantize alpha into crisp 4 steps for pixel VFX
            s_arr[..., 3] = ((alpha.astype(np.uint16) + 32) // 64 * 64).clip(0, 255).astype(np.uint8)

    pixel_1x = Image.fromarray(s_arr, mode="RGBA")

    # Restore exact original dimensions via NEAREST so canvas crop coordinates remain 100% identical
    if pixel_1x.size != (orig_w, orig_h):
        final_img = pixel_1x.resize((orig_w, orig_h), Image.Resampling.NEAREST)
    else:
        final_img = pixel_1x

    dst_path.parent.mkdir(parents=True, exist_ok=True)
    final_img.save(dst_path, format="PNG", optimize=True)

    return rel_posix, {
        "source": "local-pixel",
        "grid": f"{pixel_1x.size[0]}x{pixel_1x.size[1]}",
        "output": f"{orig_w}x{orig_h}",
        "colors": max_colors,
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--force-all", action="store_true", help="Overwrite even pixelbanana assets")
    parser.add_argument("--workers", type=int, default=max(2, (os.cpu_count() or 4) - 1))
    args = parser.parse_args()

    t0 = time.time()
    manifest: dict = {"version": 1, "assets": {}}
    if MANIFEST_PATH.exists():
        try:
            manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
        except Exception:
            pass
    assets_map: dict = manifest.setdefault("assets", {})

    jobs = []
    skipped_pb = 0
    for root_name in TARGET_DIRS:
        base = PUBLIC_DIR / root_name
        if not base.exists():
            continue
        for p in sorted(base.rglob("*")):
            if not p.is_file() or p.suffix.lower() not in IMAGE_EXTS:
                continue
            rel = p.relative_to(PUBLIC_DIR)
            rel_posix = "/" + rel.as_posix()
            dst = OUT_ROOT / rel.with_suffix(".png")
            existing = assets_map.get(rel_posix)
            if not args.force_all and existing and existing.get("source") == "pixelbanana" and dst.exists():
                skipped_pb += 1
                continue
            jobs.append((p, dst, rel_posix))

    print(f"[build_pixel_assets] Processing {len(jobs)} images (preserved pixelbanana: {skipped_pb}) with {args.workers} workers...")
    done = 0
    errors = 0
    with concurrent.futures.ProcessPoolExecutor(max_workers=args.workers) as pool:
        futs = [pool.submit(pixelize_image, src, dst, rel) for src, dst, rel in jobs]
        for fut in concurrent.futures.as_completed(futs):
            try:
                rel_posix, meta = fut.result()
                assets_map[rel_posix] = meta
                done += 1
                if done % 200 == 0 or done == len(jobs):
                    print(f"  ... {done}/{len(jobs)} ({time.time() - t0:.1f}s)")
            except Exception as exc:
                errors += 1
                print(f"  [ERROR] {exc}")

    OUT_ROOT.mkdir(parents=True, exist_ok=True)
    manifest["updatedAt"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    manifest["totalAssets"] = len(assets_map)
    manifest["pixelbananaCount"] = sum(1 for v in assets_map.values() if v.get("source") == "pixelbanana")
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"[build_pixel_assets] Done: {done} generated, {skipped_pb} preserved, {errors} errors in {time.time() - t0:.1f}s")


if __name__ == "__main__":
    main()
