#!/usr/bin/env python3
"""
Converts generated full-body #FFFFFF-background artworks in the conversation
artifact directory into clean transparent RGBA WebP cutouts under
public/hs-assets/characters/cutouts/<NNN>_<Name>.webp.

Pipeline:
1. Border-seeded 4-neighbor BFS flood-fill on near-white pixels removes the
   exterior white background while preserving cel-shaded white interior armor/eyes.
2. Enclosed flat pure-white background holes (e.g., loops between limbs, capes,
   weapons, or serpentine coils) are detected as connected components of pure
   unshaded paper white (area >= 180, mean >= 252.0, std <= 3.0) and removed.
3. 1px anti-aliased edge transition + white-halo un-premultiplication ensures clean
   compositing on dark UI backgrounds.
4. Tight alpha bounding-box crop with 12px padding, LANCZOS resize to max 1024px,
   and save as RGBA WebP (quality=92, method=6).
"""

from __future__ import annotations

from collections import deque
from pathlib import Path
import glob
import sys
import numpy as np
from PIL import Image

PROJECT_ROOT = Path("/Users/dayyoung/project/snshero")
ARTIFACT_DIR = Path(
    "/Users/dayyoung/.gemini/antigravity/brain/e865b04e-3d34-4f8c-b643-069be3fdea2e"
)
CUTOUTS_DIR = PROJECT_ROOT / "public/hs-assets/characters/cutouts"

# Exact prefix matching between generated artifact filenames and target cutout filenames
TARGETS: dict[str, str] = {
    "005": "005_Aqualord.webp",
    "006": "006_Leviathan.webp",
    "010": "010_Poseidon.webp",
    "011": "011_Ignis.webp",
    "013": "013_Belphegor.webp",
    "025": "025_Aeolus.webp",
    "030": "030_Wind_God_Toram.webp",
    "040": "040_Colossus.webp",
    "041": "041_Kadan.webp",
    "045": "045_Gawain.webp",
    "049": "049_Hercul.webp",
    "050": "050_Aleksandar.webp",
    "054": "054_Arachne.webp",
    "060": "060_Death_Knight_Artus.webp",
    "061": "061_Lucian.webp",
    "062": "062_Celia.webp",
    "066": "066_Malfuon.webp",
    "069": "069_Gandar.webp",
    "070": "070_Aila.webp",
    "074": "074_Grimli.webp",
    "080": "080_Ironforge.webp",
    "081": "081_Fenrir.webp",
    "086": "086_Leonar.webp",
    "089": "089_Medusa_Gorgo.webp",
}


def find_latest_artifact(char_no: str) -> Path | None:
    patterns = [
        str(ARTIFACT_DIR / f"{char_no}_*full*.jpg"),
        str(ARTIFACT_DIR / f"{char_no}_*full*.png"),
        str(ARTIFACT_DIR / f"{char_no}_*full*.webp"),
    ]
    candidates: list[Path] = []
    for pat in patterns:
        candidates.extend(Path(p) for p in glob.glob(pat))
    if not candidates:
        return None
    candidates.sort(key=lambda p: p.stat().st_mtime, reverse=True)
    return candidates[0]


def remove_white_bg_rgba(im: Image.Image) -> Image.Image:
    rgba = np.array(im.convert("RGBA"), dtype=np.uint8)
    h, w, _ = rgba.shape
    rgb = rgba[:, :, :3].astype(np.float32)
    alpha_in = rgba[:, :, 3]

    cmax = rgb.max(axis=2)
    cmin = rgb.min(axis=2)
    sat = cmax - cmin

    # Candidate exterior background: near-white low-saturation (or already transparent)
    bg_cand = (
        ((rgb[:, :, 0] >= 236) & (rgb[:, :, 1] >= 236) & (rgb[:, :, 2] >= 236) & (sat <= 24))
        | (alpha_in < 16)
    )

    bg_mask = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    def seed(y: int, x: int) -> None:
        if bg_cand[y, x] and not bg_mask[y, x]:
            bg_mask[y, x] = True
            q.append((y, x))

    for x in range(w):
        seed(0, x)
        seed(h - 1, x)
    for y in range(h):
        seed(y, 0)
        seed(y, w - 1)

    while q:
        cy, cx = q.popleft()
        if cy > 0 and bg_cand[cy - 1, cx] and not bg_mask[cy - 1, cx]:
            bg_mask[cy - 1, cx] = True
            q.append((cy - 1, cx))
        if cy + 1 < h and bg_cand[cy + 1, cx] and not bg_mask[cy + 1, cx]:
            bg_mask[cy + 1, cx] = True
            q.append((cy + 1, cx))
        if cx > 0 and bg_cand[cy, cx - 1] and not bg_mask[cy, cx - 1]:
            bg_mask[cy, cx - 1] = True
            q.append((cy, cx - 1))
        if cx + 1 < w and bg_cand[cy, cx + 1] and not bg_mask[cy, cx + 1]:
            bg_mask[cy, cx + 1] = True
            q.append((cy, cx + 1))

    # Detect enclosed pure flat paper-white background holes (between cape/limbs/coils)
    hole_cand = (~bg_mask) & (rgb[:, :, 0] >= 246) & (rgb[:, :, 1] >= 246) & (rgb[:, :, 2] >= 246) & (sat <= 10)
    visited = np.zeros((h, w), dtype=bool)
    lum = rgb.mean(axis=2)
    ys, xs = np.where(hole_cand)
    for sy, sx in zip(ys.tolist(), xs.tolist()):
        if visited[sy, sx]:
            continue
        comp: list[tuple[int, int]] = []
        hq: deque[tuple[int, int]] = deque([(sy, sx)])
        visited[sy, sx] = True
        while hq:
            cy, cx = hq.popleft()
            comp.append((cy, cx))
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if 0 <= ny < h and 0 <= nx < w and hole_cand[ny, nx] and not visited[ny, nx]:
                    visited[ny, nx] = True
                    hq.append((ny, nx))
        if len(comp) >= 180:
            vals = np.array([lum[y, x] for y, x in comp], dtype=np.float32)
            if float(vals.mean()) >= 252.0 and float(vals.std()) <= 3.0:
                for y, x in comp:
                    bg_mask[y, x] = True

    # Build 8-neighbor transition zone right outside bg_mask for smooth defringe & AA
    adj = np.zeros((h, w), dtype=bool)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            if dy == 0 and dx == 0:
                continue
            shifted = np.roll(np.roll(bg_mask, dy, axis=0), dx, axis=1)
            if dy > 0:
                shifted[:dy, :] = False
            elif dy < 0:
                shifted[dy:, :] = False
            if dx > 0:
                shifted[:, :dx] = False
            elif dx < 0:
                shifted[:, dx:] = False
            adj |= shifted
    adj &= ~bg_mask

    out_alpha = np.where(bg_mask, 0.0, alpha_in.astype(np.float32) / 255.0)

    # Feather & un-premultiply white halo ONLY on high-lum / low-sat boundary pixels
    edge_white = adj & (lum > 205) & (sat <= 32)
    if np.any(edge_white):
        # Map lum 255 -> 0.0 alpha, lum 205 -> 1.0 alpha
        feather = np.clip((252.0 - lum) / 47.0, 0.0, 1.0)
        out_alpha = np.where(edge_white, np.minimum(out_alpha, feather), out_alpha)

    # Un-premultiply white background contamination along translucent boundary pixels
    defringe = adj & (out_alpha > 0.02) & (out_alpha < 0.99)
    out_rgb = rgb.copy()
    if np.any(defringe):
        a3 = out_alpha[:, :, None]
        unpre = np.clip((out_rgb - (1.0 - a3) * 255.0) / np.maximum(a3, 0.2), 0.0, 255.0)
        out_rgb = np.where(defringe[:, :, None], unpre, out_rgb)

    out_rgba = np.zeros((h, w, 4), dtype=np.uint8)
    out_rgba[:, :, :3] = np.clip(np.round(out_rgb), 0, 255).astype(np.uint8)
    out_rgba[:, :, 3] = np.clip(np.round(out_alpha * 255.0), 0, 255).astype(np.uint8)
    return Image.fromarray(out_rgba, mode="RGBA")


def trim_pad_resize(im: Image.Image, pad: int = 12, max_dim: int = 1024) -> Image.Image:
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    w, h = im.size
    padded = Image.new("RGBA", (w + pad * 2, h + pad * 2), (0, 0, 0, 0))
    padded.paste(im, (pad, pad))
    pw, ph = padded.size
    if max(pw, ph) > max_dim:
        scale = max_dim / max(pw, ph)
        nw = max(1, int(round(pw * scale)))
        nh = max(1, int(round(ph * scale)))
        padded = padded.resize((nw, nh), Image.Resampling.LANCZOS)
    return padded


def main() -> None:
    only = set(sys.argv[1:]) if len(sys.argv) > 1 else None
    CUTOUTS_DIR.mkdir(parents=True, exist_ok=True)
    processed = 0
    missing: list[str] = []

    for char_no, out_name in sorted(TARGETS.items()):
        if only and char_no not in only:
            continue
        src = find_latest_artifact(char_no)
        if src is None:
            missing.append(char_no)
            continue
        with Image.open(src) as im:
            rgba = remove_white_bg_rgba(im)
            final_im = trim_pad_resize(rgba, pad=12, max_dim=1024)
            out_path = CUTOUTS_DIR / out_name
            final_im.save(out_path, "WEBP", quality=92, method=6)
            arr = np.array(final_im)
            trans_pct = float((arr[:, :, 3] < 16).mean() * 100.0)
            print(f"[{char_no}] {src.name} -> {out_name} {final_im.size} (trans {trans_pct:.1f}%)")
            processed += 1

    print(f"Processed: {processed}, Missing: {missing}")


if __name__ == "__main__":
    main()
