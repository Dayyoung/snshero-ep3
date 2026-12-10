"""Convert captured PNGs (/tmp/promo_cap) into landing WebP assets.

Usage: python3 scripts/promo_landing/export_webp.py
Output: public/promo-assets/screenshots/<key>_<lang>.webp
"""
import os
from PIL import Image, ImageDraw

SRC = "/tmp/promo_cap"
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "promo-assets", "screenshots")
os.makedirs(OUT, exist_ok=True)

SINGLE = {
    # Hero slider: tower-mode gameplay moments
    "hero_tower_1": ("tower_1", (1600, 900)),
    "hero_tower_2": ("tower_2", (1600, 900)),
    "hero_tower_3": ("tower_3", (1600, 900)),
    "hero_tower_4": ("tower_4", (1600, 900)),
    "openworld": ("openworld", (1280, 720)),
    "village": ("village", (1280, 720)),
    "tower": ("tower", (1280, 720)),
    "party": ("party", (1280, 720)),
    "story": ("story", (1280, 720)),
    "mounts": ("mounts", (1280, 720)),
    "fishing": ("fishing", (1280, 720)),
    "worldboss": ("worldboss", (1280, 720)),
    "siege": ("siege", (1280, 720)),
    "card": ("card", (1280, 720)),
}
COLLAGE = {"arcade": ["othello", "slot", "lastwar", "slime"]}


def save(img, key, lang, size):
    img = img.convert("RGB").resize(size, Image.LANCZOS)
    path = os.path.join(OUT, f"{key}_{lang}.webp")
    img.save(path, "WEBP", quality=80, method=6)
    print(f"{path}  {os.path.getsize(path) // 1024} KB")


for lang in ("en", "ko"):
    for key, (src, size) in SINGLE.items():
        p = os.path.join(SRC, f"{src}_{lang}.png")
        if not os.path.exists(p):
            print("MISSING", p)
            continue
        save(Image.open(p), key, lang, size)
    for key, parts in COLLAGE.items():
        W, H, G = 1920, 1080, 6
        canvas = Image.new("RGB", (W, H), (35, 30, 25))  # ink #231e19 gutters
        cw, ch = (W - G) // 2, (H - G) // 2
        for i, part in enumerate(parts):
            p = os.path.join(SRC, f"{part}_{lang}.png")
            if not os.path.exists(p):
                print("MISSING", p)
                continue
            im = Image.open(p).convert("RGB").resize((cw, ch), Image.LANCZOS)
            canvas.paste(im, ((i % 2) * (cw + G), (i // 2) * (ch + G)))
        save(canvas, key, lang, (1280, 720))
