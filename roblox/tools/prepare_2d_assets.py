#!/usr/bin/env python3
"""
SNSHero Roblox 2.5D (HD-2D) Asset Preprocessor (Read-Only from public/ -> roblox/build/upload_ready/images/)
- Converts .webp -> lossless RGBA .png via `dwebp` + `ffmpeg`
- Repacks 6x3 (1536x768) class sheets into 3 clip sheets of 768x512 (3x2 @ 256x256, <=1024px lossless)
- Repacks 8x3 (2048x768) mob/boss/NPC sheets into 3 clip sheets of 1024x512 (4x2 @ 256x256, <=1024px lossless)
- Generates a soft radial ground contact shadow blob PNG (128x128 RGBA)
- Records SHA-256 and grid metadata in roblox/assets_manifest.json without overwriting existing uploaded assetIds
"""
from __future__ import annotations

import hashlib
import json
import math
import struct
import subprocess
import sys
import tempfile
import zlib
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
PUBLIC_DIR = REPO_ROOT / "public"
OUT_IMAGES = REPO_ROOT / "roblox" / "build" / "upload_ready" / "images"
MANIFEST_PATH = REPO_ROOT / "roblox" / "assets_manifest.json"


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def run(cmd: list[str]) -> None:
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"Command failed ({res.returncode}): {' '.join(cmd)}\n{res.stderr}")


def decode_to_png(src: Path, dst: Path) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    if src.suffix.lower() == ".webp":
        run(["dwebp", str(src), "-o", str(dst)])
    elif src.suffix.lower() == ".png":
        dst.write_bytes(src.read_bytes())
    else:
        run(["ffmpeg", "-y", "-i", str(src), str(dst)])


def png_dims(path: Path) -> tuple[int, int]:
    head = path.read_bytes()[:24]
    assert head[:8] == b"\x89PNG\r\n\x1a\n", f"Not a PNG: {path}"
    return struct.unpack(">II", head[16:24])


def repack_6x3(src: Path, prefix: str) -> list[dict]:
    """Repacks 1536x768 (6x3 @ 256px) -> 3 files of 768x512 (3x2 @ 256px): walk, atk, idle."""
    clips = [("walk", 0), ("atk", 1), ("idle", 2)]
    results = []
    with tempfile.TemporaryDirectory() as td:
        full_png = Path(td) / "full.png"
        decode_to_png(src, full_png)
        w, h = png_dims(full_png)
        assert (w, h) == (1536, 768), f"Expected 1536x768 for {src}, got {w}x{h}"
        for clip_name, row in clips:
            out_path = OUT_IMAGES / f"{prefix}_{clip_name}.png"
            y = row * 256
            fg = (
                f"[0:v]crop=768:256:0:{y}[top];"
                f"[0:v]crop=768:256:768:{y}[bot];"
                f"[top][bot]vstack=inputs=2"
            )
            run(["ffmpeg", "-y", "-i", str(full_png), "-filter_complex", fg, "-pix_fmt", "rgba", str(out_path)])
            ow, oh = png_dims(out_path)
            assert (ow, oh) == (768, 512), f"Bad output size {ow}x{oh}"
            results.append({
                "key": f"{prefix}_{clip_name}",
                "file": str(out_path.relative_to(REPO_ROOT)),
                "source": str(src.relative_to(REPO_ROOT)),
                "width": ow,
                "height": oh,
                "cols": 3,
                "rows": 2,
                "frames": 6,
                "cellW": 256,
                "cellH": 256,
                "sha256": sha256_file(out_path),
            })
    return results


def repack_8x3(src: Path, prefix: str) -> list[dict]:
    """Repacks 2048x768 (8x3 @ 256px) -> 3 files of 1024x512 (4x2 @ 256px): walk, atk, idle."""
    clips = [("walk", 0), ("atk", 1), ("idle", 2)]
    results = []
    with tempfile.TemporaryDirectory() as td:
        full_png = Path(td) / "full.png"
        decode_to_png(src, full_png)
        w, h = png_dims(full_png)
        assert (w, h) == (2048, 768), f"Expected 2048x768 for {src}, got {w}x{h}"
        for clip_name, row in clips:
            out_path = OUT_IMAGES / f"{prefix}_{clip_name}.png"
            y = row * 256
            fg = (
                f"[0:v]crop=1024:256:0:{y}[top];"
                f"[0:v]crop=1024:256:1024:{y}[bot];"
                f"[top][bot]vstack=inputs=2"
            )
            run(["ffmpeg", "-y", "-i", str(full_png), "-filter_complex", fg, "-pix_fmt", "rgba", str(out_path)])
            ow, oh = png_dims(out_path)
            assert (ow, oh) == (1024, 512), f"Bad output size {ow}x{oh}"
            results.append({
                "key": f"{prefix}_{clip_name}",
                "file": str(out_path.relative_to(REPO_ROOT)),
                "source": str(src.relative_to(REPO_ROOT)),
                "width": ow,
                "height": oh,
                "cols": 4,
                "rows": 2,
                "frames": 8,
                "cellW": 256,
                "cellH": 256,
                "sha256": sha256_file(out_path),
            })
    return results


def convert_single(src: Path, key: str) -> dict:
    out_path = OUT_IMAGES / f"{key}.png"
    decode_to_png(src, out_path)
    ow, oh = png_dims(out_path)
    return {
        "key": key,
        "file": str(out_path.relative_to(REPO_ROOT)),
        "source": str(src.relative_to(REPO_ROOT)),
        "width": ow,
        "height": oh,
        "sha256": sha256_file(out_path),
    }


def write_shadow_blob(key: str = "shadow_blob", size: int = 128) -> dict:
    """Writes a soft radial black alpha-feathered ground shadow PNG with pure stdlib."""
    out_path = OUT_IMAGES / f"{key}.png"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    raw = bytearray()
    cx = (size - 1) / 2.0
    cy = (size - 1) / 2.0
    r_max = size * 0.46
    for y in range(size):
        raw.append(0)  # PNG filter type None
        for x in range(size):
            dx = (x - cx) / r_max
            dy = (y - cy) / r_max
            d = math.hypot(dx, dy)
            if d >= 1.0:
                a = 0
            else:
                # Smoothstep falloff for soft contact shadow
                t = 1.0 - d
                a = int(round(215 * (t * t * (3.0 - 2.0 * t))))
            raw.extend((0, 0, 0, a))

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    png_bytes = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    out_path.write_bytes(png_bytes)
    return {
        "key": key,
        "file": str(out_path.relative_to(REPO_ROOT)),
        "source": "generated:shadow_blob",
        "width": size,
        "height": size,
        "sha256": sha256_file(out_path),
    }


def load_manifest() -> dict:
    if MANIFEST_PATH.exists():
        return json.loads(MANIFEST_PATH.read_text())
    return {"images": {}, "models": {}, "audio": {}}


def save_manifest(manifest: dict) -> None:
    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2, ensure_ascii=False, sort_keys=True) + "\n")


def build_phase0() -> None:
    OUT_IMAGES.mkdir(parents=True, exist_ok=True)
    manifest = load_manifest()
    entries: list[dict] = []
    entries.extend(repack_6x3(PUBLIC_DIR / "dia-assets/classes/barbarian_anim_6x3.webp", "cls_barbarian"))
    entries.extend(repack_8x3(PUBLIC_DIR / "quest-assets/snshero/hd-sprites/frostwolf_8x3.webp", "mob_frostwolf"))
    entries.append(convert_single(PUBLIC_DIR / "dia-assets/skill-vfx/vfx_bar_whirlwind.webp", "vfx_bar_whirlwind"))
    entries.append(convert_single(PUBLIC_DIR / "dia-assets/ui-vfx/vfx_hit_slash_crit.webp", "vfx_hit_slash_crit"))
    entries.append(convert_single(PUBLIC_DIR / "dia-assets/world/tiles/meadow_grass.webp", "tile_meadow_grass"))
    entries.append(write_shadow_blob("shadow_blob", 128))

    for e in entries:
        k = e["key"]
        prev = manifest["images"].get(k, {})
        # Preserve previously uploaded assetId if sha256 matches
        if prev.get("sha256") == e["sha256"] and prev.get("assetId"):
            e["assetId"] = prev["assetId"]
        manifest["images"][k] = e
        print(f"  [OK] {k:22s} -> {e['width']}x{e['height']} ({e['file']})")

    save_manifest(manifest)
    print(f"\nPhase 0 prepared {len(entries)} images -> {MANIFEST_PATH.relative_to(REPO_ROOT)}")


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "phase0"
    if mode == "phase0":
        build_phase0()
    else:
        raise SystemExit(f"Unknown mode: {mode}")
