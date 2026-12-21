#!/usr/bin/env python3
"""
Nano Banana (Gemini Image Generation API / Google Flow Nano Banana 2.1) batch generator
for /dia Diablo II-style item icons.

Usage:
  GEMINI_API_KEY="your_api_key" python3 scripts/generate_dia_nanobanana_items.py [--only rune_33,hlm_shako] [--model gemini-2.5-flash-image]

Replaces / overwrites the exact same license-clean filenames under public/dia-assets/items/<key>.png
and automatically removes solid backgrounds to clean RGBA transparency.
"""

from __future__ import annotations

import argparse
import base64
import json
import os
import sys
import time
import urllib.error
import urllib.request
from io import BytesIO
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "dia-assets" / "items"

STYLE_SUFFIX = (
    "dark gothic fantasy ARPG inventory item icon, isolated single object centered on a pure solid black "
    "background (#000000), rich hand-painted metallic and crystalline shading, crisp silhouette, zero text, "
    "zero watermark, zero UI frame, original dark-fantasy design."
)

PROMPTS: dict[str, str] = {
    # Potions
    "pot_heal_1": "tiny rough glass alchemical vial half-filled with crimson healing elixir, cork stopper",
    "pot_heal_2": "small round glass potion bottle with glowing ruby red healing liquid, cork stopper",
    "pot_heal_3": "classic bulbous alchemical flask filled with rich crimson healing potion and bubbles",
    "pot_heal_4": "faceted diamond-cut crystal flask filled with radiant scarlet healing elixir, silver collar",
    "pot_heal_5": "ornate royal gold-filigree crystal flask brimming with incandescent crimson healing potion",
    "pot_mana_1": "tiny rough glass alchemical vial half-filled with cobalt blue mana elixir, cork stopper",
    "pot_mana_2": "small round glass potion bottle with glowing sapphire blue mana liquid, cork stopper",
    "pot_mana_3": "classic bulbous alchemical flask filled with luminous azure mana potion",
    "pot_mana_4": "faceted diamond-cut crystal flask filled with electric sapphire mana elixir, silver collar",
    "pot_mana_5": "ornate royal gold-filigree crystal flask brimming with incandescent sapphire mana potion",
    "pot_rejuv_1": "slender alchemical vial filled with swirling violet-purple rejuvenation elixir",
    "pot_rejuv_2": "grand ornate gold-trimmed diamond flask filled with glowing royal purple full rejuvenation potion",
    "pot_stamina": "small alchemical vial filled with milky pearl-white stamina elixir",
    "pot_antidote": "small alchemical vial filled with chartreuse lime-green antidote potion",
    "pot_thawing": "small alchemical vial filled with warm amber-gold thawing elixir",
    "pot_oil_1": "round clay-and-glass throwing flask filled with volatile orange fire oil and ember wisps",
    "pot_oil_2": "volatile alchemical fire bomb flask glowing with molten orange oil and rising flame wisps",
    "pot_oil_3": "heavy explosive alchemical fire potion flask radiating bright magma orange heat",
    "pot_gas_1": "cracked alchemical throwing globe seeping toxic emerald green choking gas",
    "pot_gas_2": "alchemical glass bomb swirling with dense venomous green poison vapor",
    "pot_gas_3": "ornate alchemical plague globe erupting with luminous toxic emerald fumes",
    # Gems & Skulls
    **{
        f"gem_{gem}_{grade}": f"{cut} {gem} gemstone"
        for gem in ["amethyst", "sapphire", "emerald", "ruby", "diamond", "topaz"]
        for grade, cut in [
            (1, "small chipped jagged shard of"),
            (2, "slightly cracked rough-cut flawed"),
            (3, "classic octagonal cushion-cut"),
            (4, "large radiant brilliant-cut flawless"),
            (5, "majestic sparkling royal-cut perfect"),
        ]
    },
    "gem_skull_1": "small chipped weathered bone skull fragment with fracture line",
    "gem_skull_2": "flawed cracked ancient human cranium skull relic",
    "gem_skull_3": "intact dark-fantasy carved bone skull socket relic",
    "gem_skull_4": "flawless ancient ivory skull relic with faint amber eye glow",
    "gem_skull_5": "perfect mystic dark-fantasy bone skull relic with blazing crimson eye sockets",
    # 33 Runes
    **{
        f"rune_{i:02d}": (
            f"weathered grey Horadric stone rune tablet #{i} carved with a single unique ancient mystical glyph "
            + ("glowing with blazing fiery orange-gold energy" if i >= 21 else "etched with warm amber carving" if i >= 11 else "chiseled deeply in dark iron")
        )
        for i in range(1, 34)
    },
    # Jewelry & Charms
    "ring_gold": "ornate antique gold signet ring set with a crimson ruby cabochon",
    "ring_sapphire": "legendary antique gold band set with a radiant deep-blue star sapphire (Stone of Jordan inspired)",
    "ring_obsidian": "forged dark meteoric iron wedding band glowing with subtle ember runes",
    "amulet_sun": "golden sunburst medallion amulet on a heavy chain with a fiery ruby core",
    "amulet_pentagram": "gothic silver talisman amulet on chain set with a glowing violet arcane crystal",
    "amulet_kaleidoscope": "ornate prismatic gold amulet on chain with a multi-hued emerald-teal gem",
    "jewel_facet": "diamond-shaped socketable arcane jewel divided into four glowing elemental prismatic facets",
    "charm_small": "small carved bone-and-bronze pocket talisman charm etched with a golden sigil",
    "charm_large": "rectangular carved stone horn-rimmed large talisman charm glowing with cyan runes",
    "charm_grand": "tall ornate gold-bound ancient slate grand charm tablet inscribed with radiant runes",
    "charm_torch": "blazing dark-iron braziers Hellfire Torch talisman erupting with golden-orange demonic flames",
    "charm_annihilus": "dark crimson faceted soulstone crystal relic pulsating with abyssal ruby light",
    # Equipment Archetypes
    "wpn_dagger": "ornate steel ritual kris dagger with brass crossguard and leather grip",
    "wpn_short_sword": "classic tempered steel arming sword with bronze crossguard",
    "wpn_crystal_sword": "translucent faceted azure crystal broadsword with golden hilt",
    "wpn_phase_blade": "ethereal glowing cyan dimensional crystal phase blade with gold crossguard",
    "wpn_colossus_blade": "massive two-handed dark-steel greatsword with gilded fuller and guard",
    "wpn_axe": "heavy single-bladed gothic steel berserker war axe with oak haft",
    "wpn_mace_flail": "iron spiked morningstar flail on heavy chain with leather-wrapped oak handle",
    "wpn_polearm": "long dark-wood battle scythe thresher polearm with curved steel blade",
    "wpn_jav_spear": "gilded ceremonial throwing javelin spear with gleaming golden tip",
    "wpn_bow": "ornate recurve golden reflex longbow with nocked steel-tipped arrow",
    "wpn_staff": "gnarled elderwood archmage staff crowned with a glowing sapphire orb",
    "wpn_wand": "carved bone necromancer wand tipped with an emerald soul gem",
    "wpn_orb": "sorceress handheld golden wand-orb crowned with a swirling violet crystal sphere",
    "wpn_claw": "three-bladed steel wrist katar assassin claw gauntlet",
    "off_buckler": "round iron-rimmed studded oak buckler shield",
    "off_monarch": "heavy gothic steel kite monarch shield with silver boss",
    "off_paladin_shield": "crimson-and-gold heraldic paladin heater shield emblazoned with a radiant cross",
    "off_shrunken_head": "preserved mystic necromancer shrunken head fetish trophy with glowing emerald eyes",
    "hlm_shako": "emerald-green boiled leather Harlequin Crest war cap helm with brass rivet",
    "hlm_great_helm": "heavy medieval steel crusader great helm with brass cross visor",
    "hlm_diadem": "ornate golden circlet diadem set with a glowing sky-blue lightning gem",
    "hlm_bone_visage": "horned bleached bone visage skull helmet",
    "arm_quilted": "stitched brown quilted leather gambeson chest armor",
    "arm_vipermagi": "royal cobalt-blue serpent-scale mage cuirass trimmed in gold filigree",
    "arm_archon_plate": "gleaming fluted steel gothic archon full plate cuirass",
    "arm_sacred_gold": "resplendent golden sacred full plate armor engraved with celestial reliefs",
    "glv_leather": "stitched dark brown leather hunting bracer gloves",
    "glv_gauntlets": "articulated steel plate war gauntlets with brass cuffs",
    "blt_sash": "heavy brown leather waist belt with forged brass buckle",
    "blt_arachnid": "dark violet silk-and-obsidian arachnid mesh sash belt with glowing purple clasp",
    "bts_boots": "rugged stitched brown leather adventurer boots",
    "bts_greaves": "plated steel war greaves boots with gilded knee guards",
}


def knock_out_black_background(raw_bytes: bytes) -> Image.Image:
    im = Image.open(BytesIO(raw_bytes)).convert("RGBA")
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            lum = max(r, g, b)
            if lum <= 14:
                px[x, y] = (0, 0, 0, 0)
            elif lum <= 36:
                fade = int(a * ((lum - 14) / 22.0))
                px[x, y] = (r, g, b, fade)
    return im.resize((256, 256), Image.Resampling.LANCZOS)


def generate_via_nano_banana(api_key: str, model: str, prompt: str) -> bytes:
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    payload = {
        "contents": [{"parts": [{"text": f"{prompt}, {STYLE_SUFFIX}"}]}],
        "generationConfig": {"responseModalities": ["TEXT", "IMAGE"]},
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=90) as resp:
        body = json.loads(resp.read().decode("utf-8"))
    for cand in body.get("candidates", []):
        for part in cand.get("content", {}).get("parts", []):
            inline = part.get("inlineData") or part.get("inline_data")
            if inline and inline.get("data"):
                return base64.b64decode(inline["data"])
    raise RuntimeError(f"No image returned by {model}: {json.dumps(body)[:300]}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate /dia D2 item icons with Nano Banana API.")
    parser.add_argument("--model", default="gemini-2.5-flash-image", help="Nano Banana model ID")
    parser.add_argument("--only", default="", help="Comma-separated subset of keys (e.g. rune_33,hlm_shako)")
    parser.add_argument("--sleep", type=float, default=0.6, help="Delay between calls (sec)")
    args = parser.parse_args()

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        print("ERROR: GEMINI_API_KEY environment variable is required to call Nano Banana API.", file=sys.stderr)
        print("Example: GEMINI_API_KEY='AIza...' python3 scripts/generate_dia_nanobanana_items.py", file=sys.stderr)
        return 1

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    keys = [k.strip() for k in args.only.split(",") if k.strip()] if args.only else list(PROMPTS.keys())

    ok = 0
    for idx, key in enumerate(keys, start=1):
        prompt = PROMPTS.get(key)
        if not prompt:
            print(f"[{idx}/{len(keys)}] Unknown key '{key}', skipping.")
            continue
        try:
            raw = generate_via_nano_banana(api_key, args.model, prompt)
            rgba = knock_out_black_background(raw)
            out_path = OUT_DIR / f"{key}.png"
            rgba.save(out_path, "PNG", optimize=True)
            ok += 1
            print(f"[{idx}/{len(keys)}] Generated {out_path.relative_to(ROOT)}")
            time.sleep(args.sleep)
        except urllib.error.HTTPError as e:
            err_txt = e.read().decode("utf-8", errors="ignore")
            print(f"[{idx}/{len(keys)}] HTTP {e.code} on {key}: {err_txt[:240]}", file=sys.stderr)
        except Exception as e:
            print(f"[{idx}/{len(keys)}] Failed on {key}: {e}", file=sys.stderr)

    print(f"Done: {ok}/{len(keys)} Nano Banana item icons saved to {OUT_DIR}")
    return 0 if ok > 0 else 2


if __name__ == "__main__":
    raise SystemExit(main())
