#!/usr/bin/env python3
"""
Batch slice, chroma-key, normalize, and remaster all 18 Google Flow (Nano Banana 3)
2K sheets in output/flow_tmp/raw_*.webp into public/quest-assets/**.
"""

import shutil
from pathlib import Path
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

from forge_zelda_world_assets import remove_chroma_floodfill, save_image, trim_and_fit

ROOT = Path(__file__).resolve().parents[1]
TMP = ROOT / "output/flow_tmp"
QA = ROOT / "public/quest-assets"


def slice_cells(src: Image.Image, cols: int, rows: int, inset: int = 12):
    w, h = src.size
    cw, ch = w / cols, h / rows
    cells = []
    for r in range(rows):
        for c in range(cols):
            x0 = max(0, int(round(c * cw)) + inset)
            y0 = max(0, int(round(r * ch)) + inset)
            x1 = min(w, int(round((c + 1) * cw)) - inset)
            y1 = min(h, int(round((r + 1) * ch)) - inset)
            cells.append(src.crop((x0, y0, x1, y1)))
    return cells


def black_bg_to_alpha(img: Image.Image, size: int = 512) -> Image.Image:
    rgb = img.convert("RGB").resize((size, size), Image.Resampling.LANCZOS)
    arr = np.array(rgb, dtype=np.float32)
    lum = np.max(arr, axis=2)
    # Smoothly fade near-black background (lum < 22) to transparent, unpremultiplying glow
    alpha = np.clip((lum - 14.0) / 70.0, 0.0, 1.0)
    alpha = np.power(alpha, 0.72)
    out = np.zeros((size, size, 4), dtype=np.uint8)
    nz = alpha > 0.02
    for ch in range(3):
        val = np.zeros_like(lum)
        val[nz] = np.clip(arr[:, :, ch][nz] / np.maximum(0.25, alpha[nz]), 0, 255)
        out[:, :, ch] = val.astype(np.uint8)
    out[:, :, 3] = np.clip(alpha * 255.0, 0, 255).astype(np.uint8)
    return Image.fromarray(out)


def make_6frame_item_strip(icon: Image.Image, frame_sz: int = 64) -> Image.Image:
    base = trim_and_fit(icon, frame_sz, frame_sz, pad_ratio=0.08)
    strip = Image.new("RGBA", (frame_sz * 6, frame_sz), (0, 0, 0, 0))
    arr_base = np.array(base, dtype=np.float32)
    alpha_mask = arr_base[:, :, 3] > 20
    # 6 subtle Zelda-like golden glint frames
    gains = [1.0, 1.04, 1.10, 1.16, 1.08, 1.02]
    for f in range(6):
        g = gains[f]
        fa = arr_base.copy()
        if g > 1.0:
            fa[:, :, :3] = np.clip(fa[:, :, :3] * g + (g - 1.0) * 65.0, 0, 255)
            # Subtle sparkle cross near upper-right on frames 2 & 3
            if f in (2, 3):
                sx = int(frame_sz * (0.68 if f == 2 else 0.72))
                sy = int(frame_sz * (0.26 if f == 2 else 0.22))
                for dx in range(-2, 3):
                    if 0 <= sx + dx < frame_sz:
                        fa[sy, sx + dx, :3] = [255, 252, 220]
                        fa[sy, sx + dx, 3] = max(fa[sy, sx + dx, 3], 220 if abs(dx) <= 1 else 120)
                for dy in range(-2, 3):
                    if 0 <= sy + dy < frame_sz:
                        fa[sy + dy, sx, :3] = [255, 252, 220]
                        fa[sy + dy, sx, 3] = max(fa[sy + dy, sx, 3], 220 if abs(dy) <= 1 else 120)
        fa[~alpha_mask, 3] = arr_base[~alpha_mask, 3]
        frame_img = Image.fromarray(np.clip(fa, 0, 255).astype(np.uint8))
        strip.paste(frame_img, (f * frame_sz, 0), frame_img)
    return strip


def remaster_tilesheet_hd(raw_palette: Image.Image, ts_path: Path):
    """
    Remaster tilesheet.png (320x1568, 16px/tile, 20x98) into 640x3136 (32px/tile, 20x98)
    by matching each opaque tile region's hue/luma to the 16 Zelda terrain/wall swatches
    and blending crisp high-pass Zelda texture + warm palette while preserving alpha 100%.
    """
    orig = Image.open(ts_path).convert("RGBA")
    ow, oh = orig.size  # 320x1568
    cols = 20
    rows = oh // 16
    hd_tile = 32

    swatches = slice_cells(raw_palette.convert("RGB"), 4, 4, inset=16)
    swatch_means = []
    swatch_tiled = []
    for sw in swatches:
        sw_small = sw.resize((128, 128), Image.Resampling.LANCZOS)
        # Make seamless 32x32 sample & compute detail residual
        sample = sw_small.resize((hd_tile, hd_tile), Image.Resampling.LANCZOS)
        arr = np.array(sample, dtype=np.float32)
        mean_rgb = arr.mean(axis=(0, 1))
        swatch_means.append(mean_rgb)
        # Detail layer centered at 0
        detail = arr - arr.mean(axis=(0, 1), keepdims=True)
        swatch_tiled.append((arr, detail))
    swatch_means_arr = np.array(swatch_means)  # (16, 3)

    orig_hd = orig.resize((ow * 2, oh * 2), Image.Resampling.LANCZOS)
    orig_arr = np.array(orig_hd, dtype=np.float32)
    out_arr = orig_arr.copy()

    for r in range(rows):
        for c in range(cols):
            y0, y1 = r * hd_tile, (r + 1) * hd_tile
            x0, x1 = c * hd_tile, (c + 1) * hd_tile
            tile = orig_arr[y0:y1, x0:x1]
            alpha = tile[:, :, 3]
            opaque = alpha > 40
            if opaque.sum() < 12:
                continue
            rgb = tile[:, :, :3]
            tile_mean = rgb[opaque].mean(axis=0)
            # Find nearest Zelda swatch by Euclidean RGB distance
            dists = np.linalg.norm(swatch_means_arr - tile_mean, axis=1)
            best_idx = int(np.argmin(dists))
            sw_rgb, sw_detail = swatch_tiled[best_idx]
            # Preserve structural luminance & edges of original tile while infusing Zelda swatch tone + texture
            orig_luma = rgb.mean(axis=2, keepdims=True)
            sw_luma = np.maximum(1.0, sw_rgb.mean(axis=2, keepdims=True))
            # If tile is mostly flat ground (low variance), blend strongly toward Zelda swatch; if structural/outline, blend moderately
            std_val = float(rgb[opaque].std())
            w_tex = 0.58 if std_val < 28 else 0.34
            tinted = rgb * (1.0 - w_tex) + (sw_rgb * (0.45 + 0.55 * (orig_luma / sw_luma))) * w_tex + sw_detail * 0.28
            out_arr[y0:y1, x0:x1, :3] = np.clip(tinted, 0, 255)
            # Crisp preserved alpha (keep soft edges clean)
            out_arr[y0:y1, x0:x1, 3] = alpha

    hd_img = Image.fromarray(out_arr.astype(np.uint8))
    # Slight saturation & crispness boost for Zelda warmth
    rgb_boost = ImageEnhance.Color(hd_img.convert("RGB")).enhance(1.12)
    r_ch, g_ch, b_ch = rgb_boost.split()
    hd_final = Image.merge("RGBA", (r_ch, g_ch, b_ch, hd_img.split()[3]))
    save_image(hd_final, ts_path)


def warm_remaster_rgba(path: Path, color_boost: float = 1.18, contrast_boost: float = 1.08):
    im = Image.open(path).convert("RGBA")
    rgb = ImageEnhance.Contrast(ImageEnhance.Color(im.convert("RGB")).enhance(color_boost)).enhance(contrast_boost)
    r, g, b = rgb.split()
    out = Image.merge("RGBA", (r, g, b, im.split()[3]))
    save_image(out, path)


def main():
    # 00: lastwar bg (720x1280 RGB)
    im00 = Image.open(TMP / "raw_00.webp").convert("RGB").resize((720, 1280), Image.Resampling.LANCZOS)
    save_image(im00, QA / "minigames/lastwar/lw_bg_highway.webp", quality=88)

    # 01: slot bg (1280x720 RGB)
    im01 = Image.open(TMP / "raw_01.webp").convert("RGB").resize((1280, 720), Image.Resampling.LANCZOS)
    save_image(im01, QA / "minigames/slot/slot_bg.webp", quality=88)

    # 02: slime tracks 1x3 (1280x420 RGB)
    tracks = slice_cells(Image.open(TMP / "raw_02.webp"), 1, 3, inset=8)
    for name, cell in zip(["track_meadow", "track_glacier", "track_volcano"], tracks):
        save_image(cell.convert("RGB").resize((1280, 420), Image.Resampling.LANCZOS), QA / f"minigames/slime/{name}.webp", quality=88)

    # 03: slime 5 + portals 2 + target (4x2, #00FF00 default flood-fill to protect green gale slime!)
    c03 = slice_cells(Image.open(TMP / "raw_03.webp"), 4, 2, inset=14)
    slime_names = ["slime_gale", "slime_frost", "slime_blaze", "slime_iron", "slime_abyss"]
    for name, cell in zip(slime_names, c03[:5]):
        clean = remove_chroma_floodfill(cell, aggressive=False)
        save_image(trim_and_fit(clean, 256, 256, pad_ratio=0.06), QA / f"minigames/slime/{name}.webp", quality=92)
    for name, cell in zip(["d2_portal_blue", "d2_portal_red"], c03[5:7]):
        clean = remove_chroma_floodfill(cell, aggressive=False)
        save_image(trim_and_fit(clean, 256, 320, pad_ratio=0.04), QA / f"webtoon/vfx/{name}.webp", quality=92)

    # 04: lastwar units/objects (3x2, #00FF00)
    c04 = slice_cells(Image.open(TMP / "raw_04.webp"), 3, 2, inset=14)
    lw_names = ["lw_soldier_blue", "lw_soldier_celia", "lw_zombie", "lw_boss_titan", "lw_barrel", "lw_crate_weapon"]
    for name, cell in zip(lw_names, c04):
        clean = remove_chroma_floodfill(cell, aggressive=False)
        save_image(trim_and_fit(clean, 256, 256, pad_ratio=0.06), QA / f"minigames/lastwar/{name}.webp", quality=92)

    # 05: vehicles (3x2, #00FF00)
    c05 = slice_cells(Image.open(TMP / "raw_05.webp"), 3, 2, inset=14)
    veh_names = ["horse", "carriage", "ship", "paraglider", "harbor_dock", "cliff_launch"]
    for name, cell in zip(veh_names, c05):
        clean = remove_chroma_floodfill(cell, aggressive=False)
        save_image(trim_and_fit(clean, 256, 256, pad_ratio=0.05), QA / f"vehicles/{name}.webp", quality=92)

    # 06: equipment 20 items (5x4, #00FF00) -> items/<baseId>.webp & remove old .svg
    c06 = slice_cells(Image.open(TMP / "raw_06.webp"), 5, 4, inset=12)
    equip_ids = [
        "elwin_blade", "star_greatsword", "crimson_fang", "golden_oath", "grimli_axe",
        "silver_dagger", "arcane_tome", "silver_buckler", "scout_hood", "paladin_helm",
        "leather_brigandine", "mail_hauberk", "plate_cuirass", "crimson_mail", "royal_golden",
        "wind_gloves", "forge_gauntlets", "stride_boots", "oath_ring", "star_amulet",
    ]
    for eid, cell in zip(equip_ids, c06):
        clean = remove_chroma_floodfill(cell, aggressive=False)
        save_image(trim_and_fit(clean, 256, 256, pad_ratio=0.06), QA / f"items/{eid}.webp", quality=92)
        old_svg = QA / f"items/{eid}.svg"
        if old_svg.exists():
            old_svg.unlink()

    # 07: relics prop-001..020 (5x4, #00FF00)
    c07 = slice_cells(Image.open(TMP / "raw_07.webp"), 5, 4, inset=12)
    for idx, cell in enumerate(c07, 1):
        clean = remove_chroma_floodfill(cell, aggressive=False)
        save_image(trim_and_fit(clean, 128, 128, pad_ratio=0.06), QA / f"img/story/relics/prop-{idx:03d}.png")

    # 08: chapters ch-1..8, badges type-*, ui quest marks, chest.png (4x4, #00FF00)
    c08 = slice_cells(Image.open(TMP / "raw_08.webp"), 4, 4, inset=12)
    for idx in range(8):
        clean = remove_chroma_floodfill(c08[idx], aggressive=False)
        save_image(trim_and_fit(clean, 256, 256, pad_ratio=0.05), QA / f"webtoon/chapters/ch-{idx+1}.webp", quality=92)
    badge_names = ["type-intro", "type-elite", "type-midboss", "type-trial", "type-boss"]
    for bname, cell in zip(badge_names, c08[8:13]):
        clean = remove_chroma_floodfill(cell, aggressive=False)
        save_image(trim_and_fit(clean, 256, 256, pad_ratio=0.05), QA / f"webtoon/badges/{bname}.webp", quality=92)
    for uname, cell in zip(["npc-quest-mark", "npc-quest-done"], c08[13:15]):
        clean = remove_chroma_floodfill(cell, aggressive=False)
        save_image(trim_and_fit(clean, 64, 64, pad_ratio=0.06), QA / f"img/story/ui/{uname}.png")
    chest_field = remove_chroma_floodfill(c08[15], aggressive=False)
    save_image(trim_and_fit(chest_field, 64, 64, pad_ratio=0.06), QA / "img/1/chest.png")

    # 09: tilesheet HD remaster + wood.png
    im09 = Image.open(TMP / "raw_09.webp")
    remaster_tilesheet_hd(im09, QA / "img/1/tilesheet.png")
    c09 = slice_cells(im09, 4, 4, inset=14)
    wood_swatch = c09[8].convert("RGB").resize((256, 256), Image.Resampling.LANCZOS)
    save_image(wood_swatch, QA / "img/1/wood.png")

    # 10: 16 field pickup items (4x4, #00FF00) -> 6-frame 384x64 strips
    c10 = slice_cells(Image.open(TMP / "raw_10.webp"), 4, 4, inset=12)
    field_item_paths = [
        QA / "img/1/item-flask.png",
        QA / "img/1/item-burger.png",
        QA / "img/1/item-cake.png",
        QA / "img/1/item-firepotion.png",
        QA / "img/1/item-sword2.png",
        QA / "img/1/item-axe.png",
        QA / "img/1/item-morningstar.png",
        QA / "img/1/item-bluesword.png",
        QA / "img/1/item-redsword.png",
        QA / "img/1/item-goldensword.png",
        QA / "img/1/item-leatherarmor.png",
        QA / "img/1/item-mailarmor.png",
        QA / "img/1/item-platearmor.png",
        QA / "img/1/item-redarmor.png",
        QA / "img/1/item-goldenarmor.png",
        QA / "snshero/items/item-firefox.png",
    ]
    for path, cell in zip(field_item_paths, c10):
        clean = remove_chroma_floodfill(cell, aggressive=False)
        strip = make_6frame_item_strip(clean, frame_sz=64)
        save_image(strip, path)

    # 11: arena VFX 4 (2x2, black background -> RGBA luminance-to-alpha)
    c11 = slice_cells(Image.open(TMP / "raw_11.webp"), 2, 2, inset=12)
    vfx_names = ["vfx_star_circle", "vfx_meteor_crater", "vfx_frost_nova", "vfx_abyss_vortex"]
    for vname, cell in zip(vfx_names, c11):
        save_image(black_bg_to_alpha(cell, size=512), QA / f"arena/{vname}.webp", quality=92)

    # 12: slot symbols 9 (3x3 opaque)
    c12 = slice_cells(Image.open(TMP / "raw_12.webp"), 3, 3, inset=8)
    slot_names = ["sym_wild", "sym_scatter", "sym_kadan", "sym_celia", "sym_ignis", "sym_grimli", "sym_ruby", "sym_sword", "sym_potion"]
    for sname, cell in zip(slot_names, c12):
        save_image(cell.convert("RGB").resize((256, 256), Image.Resampling.LANCZOS), QA / f"minigames/slot/{sname}.webp", quality=90)

    # 13: skill & passive icons 15 (4x4 opaque)
    c13 = slice_cells(Image.open(TMP / "raw_13.webp"), 4, 4, inset=8)
    skill_names = [
        "icon_skill_star_slash", "icon_skill_celia_gale", "icon_skill_grimli_whirl", "icon_skill_frost_seal",
        "icon_skill_thunder_chain", "icon_skill_ember_wave", "icon_skill_star_beam", "icon_skill_ignis_meteor",
        "icon_pas_atk_surge", "icon_pas_swiftness", "icon_pas_haste", "icon_pas_vitality",
        "icon_pas_crit", "icon_pas_cdr", "icon_pas_lifesteal",
    ]
    for skname, cell in zip(skill_names, c13[:15]):
        save_image(cell.convert("RGB").resize((256, 256), Image.Resampling.LANCZOS), QA / f"arena/{skname}.webp", quality=90)

    # 14: arena floors 9 (3x3 opaque)
    c14 = slice_cells(Image.open(TMP / "raw_14.webp"), 3, 3, inset=8)
    floor_names = [
        "floor_snow", "floor_forest", "floor_desert",
        "floor_palace", "floor_cave", "floor_lake",
        "floor_swamp", "floor_lava", "floor_abyss",
    ]
    for fname, cell in zip(floor_names, c14):
        save_image(cell.convert("RGB").resize((512, 512), Image.Resampling.LANCZOS), QA / f"arena/{fname}.webp", quality=88)

    # 15: chests 3 (3x1, #00FF00)
    c15 = slice_cells(Image.open(TMP / "raw_15.webp"), 3, 1, inset=16)
    for cname, cell in zip(["chest_bronze", "chest_silver", "chest_gold"], c15):
        clean = remove_chroma_floodfill(cell, aggressive=False)
        save_image(trim_and_fit(clean, 512, 512, pad_ratio=0.06), QA / f"chests/{cname}.webp", quality=92)

    # 16: siege_castle + red_palace_facade (2x1, #00FF00)
    c16 = slice_cells(Image.open(TMP / "raw_16.webp"), 2, 1, inset=16)
    siege_clean = remove_chroma_floodfill(c16[0], aggressive=False)
    save_image(trim_and_fit(siege_clean, 512, 512, pad_ratio=0.04, anchor_bottom=True), QA / "buildings/siege_castle.webp", quality=92)
    palace_clean = remove_chroma_floodfill(c16[1], aggressive=False)
    save_image(trim_and_fit(palace_clean, 384, 320, pad_ratio=0.03, anchor_bottom=True), QA / "palace/red_palace_facade.png")

    # 17: elwin hub buildings & tree (2x2, #00FF00)
    c17 = slice_cells(Image.open(TMP / "raw_17.webp"), 2, 2, inset=16)
    elwin_names = ["elwin_house_red", "elwin_house_blue", "elwin_house_gold", "elwin_oak_tree"]
    for ename, cell in zip(elwin_names, c17):
        clean = remove_chroma_floodfill(cell, aggressive=False)
        save_image(trim_and_fit(clean, 512, 512, pad_ratio=0.04, anchor_bottom=True), QA / f"buildings/{ename}.webp", quality=92)
    shutil.copyfile(QA / "buildings/elwin_house_blue.webp", QA / "webtoon/buildings/elwin_library.webp")
    print("Copied elwin_house_blue.webp -> webtoon/buildings/elwin_library.webp")

    # Warm Zelda palette remaster for remaining frame-strict PixelFX & micro-VFX
    for pfx in ["celia_gust.png", "ignis_flame.png", "grimli_axe.png", "kadan_slash.png"]:
        warm_remaster_rgba(QA / f"vendor/pixelfx/{pfx}", color_boost=1.22, contrast_boost=1.08)
    for bqv in ["sparks.png", "death.png", "target.png", "shadow16.png"]:
        warm_remaster_rgba(QA / f"img/1/{bqv}", color_boost=1.18, contrast_boost=1.06)

    print("ALL ZELDA WORLD ASSETS APPLIED SUCCESSFULLY!")


if __name__ == "__main__":
    main()
