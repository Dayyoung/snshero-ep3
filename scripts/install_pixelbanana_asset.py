#!/usr/bin/env python3
"""
Install a 1x pixelbanana PNG into public/pixel-assets/<rel>.png, preserving the original asset's
exact dimensions via nearest-neighbor fit (aspect-ratio preserving, bottom-centered or centered),
and mark its source as 'pixelbanana' in public/pixel-assets/manifest.json.

Usage:
  python scripts/install_pixelbanana_asset.py <pixelbanana_1x.png> <rel_asset_path> [--align center|bottom]
Example:
  python scripts/install_pixelbanana_asset.py .../kadan_128x128_1x.png /quest-assets/webtoon/actors/clotharmor.webp
"""
from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = REPO_ROOT / "public"
OUT_ROOT = PUBLIC_DIR / "pixel-assets"
MANIFEST_PATH = OUT_ROOT / "manifest.json"


def install_asset(src_1x: Path, rel_asset: str, align: str = "bottom") -> None:
    rel_clean = rel_asset.lstrip("/")
    orig_path = PUBLIC_DIR / rel_clean
    if not orig_path.exists():
        raise SystemExit(f"Original asset not found: {orig_path}")

    orig_w, orig_h = Image.open(orig_path).size
    pb = Image.open(src_1x).convert("RGBA")
    pb_w, pb_h = pb.size

    # Trim transparent padding from 1x pixel art before fitting
    bbox = pb.getchannel("A").getbbox()
    trimmed = pb.crop(bbox) if bbox else pb
    tw, th = trimmed.size

    # Compute largest integer scale (or crisp nearest fit) with ~6% margin
    pad_w = max(4, int(orig_w * 0.90))
    pad_h = max(4, int(orig_h * 0.90))
    scale = min(pad_w / tw, pad_h / th)
    if scale >= 1.0:
        int_scale = max(1, int(scale))
        nw, nh = tw * int_scale, th * int_scale
    else:
        nw, nh = max(1, int(round(tw * scale))), max(1, int(round(th * scale)))

    fitted = trimmed.resize((nw, nh), Image.Resampling.NEAREST)
    canvas = Image.new("RGBA", (orig_w, orig_h), (0, 0, 0, 0))
    x0 = (orig_w - nw) // 2
    if align == "bottom":
        y0 = max(0, orig_h - nh - max(2, int(orig_h * 0.04)))
    else:
        y0 = (orig_h - nh) // 2
    canvas.alpha_composite(fitted, (x0, y0))

    dst = OUT_ROOT / Path(rel_clean).with_suffix(".png")
    dst.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(dst, format="PNG", optimize=True)

    # Update manifest
    manifest = {"version": 1, "assets": {}}
    if MANIFEST_PATH.exists():
        manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    assets_map = manifest.setdefault("assets", {})
    rel_key = "/" + rel_clean
    assets_map[rel_key] = {
        "source": "pixelbanana",
        "grid": f"{pb_w}x{pb_h}",
        "output": f"{orig_w}x{orig_h}",
        "installedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    }
    manifest["updatedAt"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    manifest["totalAssets"] = len(assets_map)
    manifest["pixelbananaCount"] = sum(1 for v in assets_map.values() if v.get("source") == "pixelbanana")
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"[installed pixelbanana] {rel_key} ({pb_w}x{pb_h} -> {orig_w}x{orig_h}) => {dst}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("src_1x", type=Path)
    ap.add_argument("rel_asset", type=str)
    ap.add_argument("--align", choices=["center", "bottom"], default="bottom")
    args = ap.parse_args()
    install_asset(args.src_1x, args.rel_asset, args.align)


if __name__ == "__main__":
    main()
