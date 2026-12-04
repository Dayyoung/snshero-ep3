"""Build and verify transparent /quest actor stills from checked-in art."""
from __future__ import annotations

import argparse
import json
import re
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps

ROOT = Path(__file__).resolve().parents[1]
OFFICIAL = ROOT / 'public/hs-assets'
ORIGINAL = Path(__file__).with_name('quest_actor_originals')
OUT = ROOT / 'public/quest-assets/webtoon/actors'
PORTRAIT_MANIFEST = OUT.parent / 'actor-portraits.json'
WEAPONS = {'sword1', 'sword2', 'axe', 'morningstar', 'bluesword', 'redsword', 'goldensword'}
KADAN = '041_Kadan'
ARMOR = {
    'clotharmor': None,
    'leatherarmor': '#af784d',
    'mailarmor': '#6a9dc1',
    'platearmor': '#b1b9c5',
    'redarmor': '#ba485b',
    'goldenarmor': '#daab51',
    'firefox': '#f68c39',
}
SOURCE = {
    **dict.fromkeys(ARMOR, KADAN),
    'companion_celia': '062_Celia',
    'companion_ignis': '011_Ignis',
    'companion_grimli': '074_Grimli',
    'rat': None,
    'crab': '303_Coral_Reef_Giant_Crab',
    'bat': None,
    'goblin': '414_Runeedge_Admiral_Greenskin',
    'skeleton': '356_Soulfeast_Shadow_Ghoul',
    'skeleton2': '188_Skull',
    'snake': '385_Jadevenom_Emperor_Cobra',
    'ogre': '411_Plaguemist_Stitched_Colossus',
    'eye': None,
    'wizard': '404_Soulharvest_Dark_Cultist',
    'spectre': '329_Ruins_Pale_Manawraith',
    'deathknight': '060_Death_Knight_Artus',
    'boss': '040_Colossus',
    'scarecrow': 'scarecrow_robot',
    'frostwolf': '326_Snowpack_Alpha_Whitewolf',
    'crimsonraider': 'boss_bolton',
    'managolem': '370_Azurecrystal_Arcane_Golem',
    'mistassassin': '089_Medusa_Gorgo',
    'corsair': '005_Aqualord',
    'palaceguard': '309_Ironwall_Shieldbearer',
    'swampcolossus': '415_Blackmarsh_Bog_Behemoth',
    'abyssal_lucian': 'boss_abyss_lucian',
    'guard': '043_Balian',
    'king': '025_Aeolus',
    'villagegirl': '042_Elwin',
    'villager': '047_Gilgamesh',
    'coder': KADAN,
    'scientist': '324_Twinflask_Alchemist',
    'priest': '049_Hercul',
    'rick': '422_Flamelute_Wandering_Bard',
    'nyan': None,
    'sorcerer': '066_Malfuon',
    'agent': '044_Kaze',
    'octocat': '312_Starveil_Secretkeeper',
    'beachnpc': '023_Sylphid',
    'forestnpc': '045_Gawain',
    'desertnpc': '044_Kaze',
    'lavanpc': '153_Hephas',
    'ysela': '034_Ysela',
    'hercul_spar': '049_Hercul',
}
# Audited campaign aliases. Targets can reuse a base actor or name an official cutout.
PORTRAIT_REUSE = {
    'kadan': 'coder', 'hercul': 'hercul_spar', 'grimli': 'companion_grimli',
    'gawain': 'forestnpc', 'gorgo': 'mistassassin', 'malfuon': 'sorcerer',
    'artus': 'deathknight', 'ignis': 'companion_ignis', 'aqualord': 'corsair',
    'aeolus': 'king', 'colossus': 'boss', 'elwin': 'villagegirl', 'balian': 'guard',
    'kaze': 'agent', 'gilgamesh': 'villager', 'sylphid': 'beachnpc', 'ysela': 'ysela',
    'scarecrow': 'scarecrow', 'bolton': 'crimsonraider', 'abyssLucian': 'abyssal_lucian',
}
PORTRAIT_VARIANTS = {
    'belphegor': '013_Belphegor', 'lucian': '061_Lucian', 'ironforge': '080_Ironforge',
    'leonar': '086_Leonar', 'arachne': '054_Arachne', 'leviathan': '006_Leviathan',
    'gandar': '069_Gandar', 'karg': 'boss_karg', 'zephyr': 'boss_zephyr',
    'malakai': 'boss_malakai', 'balthazar': 'boss_balthazar', 'morgana': 'boss_morgana',
}
PORTRAIT_SKIP = {'krakenlord'}  # Ep. 22 Commander Volkan is not Kraken Lord.
# Reviewed names that do not contain their portrait alias verbatim.
PORTRAIT_NAMES = {
    'malfuon': {'Astral Projection'},
    'colossus': {'Adamantium Guardian'},
    'abyssLucian': {'Abyss Avatar Lucian'},
}
MAX_EDGE = 320
PAD = 2


def actor_ids() -> list[str]:
    registry = (ROOT / 'src/quest/assets.ts').read_text(encoding='utf-8')
    match = re.search(r'const CORE_SPRITES\s*=\s*\[(.*?)\];', registry, re.S)
    if match is None:
        raise ValueError('Cannot find CORE_SPRITES in src/quest/assets.ts')
    keys = re.findall(r"['\"]([a-z0-9_]+)['\"]", match[1])
    actors = [key for key in keys if key not in WEAPONS]
    if len(keys) != len(set(keys)) or set(actors) != SOURCE.keys():
        raise ValueError(f'CORE_SPRITES mismatch: missing={set(actors) - SOURCE.keys()}, '
                         f'extra={SOURCE.keys() - set(actors)} (or duplicate IDs)')
    return actors


def official_cutout(name: str) -> Path:
    folder = 'bosses' if name.startswith(('boss_', 'scarecrow_')) else 'characters'
    return OFFICIAL / folder / 'cutouts' / f'{name}.webp'


def portrait_actors() -> tuple[dict[str, str], dict[str, str]]:
    campaign = (ROOT / 'src/quest/storyCampaign.ts').read_text(encoding='utf-8')
    portraits = re.search(r'^export const PORTRAITS = \{\n(.*?)^\} as const;', campaign, re.M | re.S)
    stages = re.search(r'^const EPISODE_BLUEPRINTS: .*? = \[\n(.*?)^\];', campaign, re.M | re.S)
    if portraits is None or stages is None:
        raise ValueError('Cannot find PORTRAITS and EPISODE_BLUEPRINTS in storyCampaign.ts')
    urls = dict(re.findall(r"^  (\w+): '([^']+)',$", portraits[1], re.M))
    uses = re.findall(r"^    (npc|boss)NameEn: '([^'\n]+)',\n    \1Portrait: PORTRAITS\.(\w+),$", stages[1], re.M)
    audited = PORTRAIT_REUSE.keys() | PORTRAIT_VARIANTS.keys() | PORTRAIT_SKIP
    if (len(uses) != len(re.findall(r'^    (?:npc|boss)Portrait:', stages[1], re.M))
            or {alias for _, _, alias in uses} != audited or not audited <= urls.keys()):
        raise ValueError('Campaign portrait references changed; review the actor portrait audit')

    manifest: dict[str, str] = {}
    variants: dict[str, str] = {}
    for role, display_name, alias in uses:
        if alias in PORTRAIT_SKIP:
            continue
        if not re.search(rf'\b{re.escape(alias)}\b', display_name, re.I) and display_name not in PORTRAIT_NAMES.get(alias, ()):
            raise ValueError(f'Unaudited shared portrait: {role} {display_name!r} uses {alias}')
        if alias in PORTRAIT_REUSE:
            key = PORTRAIT_REUSE[alias]
            cutout = SOURCE[key]
        else:
            key = f'portrait_{alias}'
            cutout = variants[key] = PORTRAIT_VARIANTS[alias]
        # Ysela's campaign URL points to the unrelated red dragon cutout. Keep the URL as the key, not the art.
        expected = '107_Ysela' if alias == 'ysela' else cutout
        path = '/' + official_cutout(expected).relative_to(ROOT / 'public').as_posix()
        allowed_urls = {path, path.replace('/characters/cutouts/', '/upper-hd/')}
        if urls[alias] not in allowed_urls:
            raise ValueError(f'Unaudited portrait URL for {alias}: {urls[alias]}')
        if manifest.setdefault(urls[alias], key) != key:
            raise ValueError(f'Conflicting actor IDs for {urls[alias]}')
    return manifest, variants


def load_actor(key: str, name: str | None) -> Image.Image:
    if name is None:
        import cairosvg

        src = BytesIO(cairosvg.svg2png(url=str(ORIGINAL / f'{key}.svg')))
    else:
        src = official_cutout(name)
    with Image.open(src) as image:
        rgba = image.convert('RGBA')
    if rgba.getchannel('A').getextrema() != (0, 255):
        raise ValueError(f'{key}: source must contain actual transparent and opaque pixels')
    rgba.putalpha(rgba.getchannel('A').point(lambda a: a if a >= 24 else 0))
    return rgba


def tint_armor(image: Image.Image, color: str) -> Image.Image:
    # Coordinates in the native 041_Kadan pose: vest, trousers, and greaves only.
    panels = [((299, 207), (473, 205), (501, 322), (484, 423), (438, 443), (320, 428), (314, 359)),
              ((328, 461), (460, 485), (513, 491), (542, 573), (568, 678), (604, 778),
               (657, 952), (613, 980), (544, 903), (493, 767), (435, 658), (384, 578),
               (326, 681), (297, 803), (276, 902), (191, 950), (185, 914), (204, 773), (235, 654), (261, 567))]
    mask = Image.new('L', image.size)
    draw = ImageDraw.Draw(mask)
    for panel in panels:
        draw.polygon([(round(x * image.width / 768), round(y * image.height / 1024)) for x, y in panel], fill=255)
    # Keep neutral outlines and warm buckles/skin; retain source shading in the recolor.
    rgb = image.convert('RGB')
    weights = Image.new('L', image.size)
    weights.putdata([min(255, max(0, (b - r - 3) * 26)) if flag else 0
                     for (r, _, b), flag in zip(rgb.getdata(), mask.getdata())])
    tinted = ImageOps.colorize(ImageOps.grayscale(rgb), '#131018', '#f7e9d8', color, midpoint=76)
    result = Image.composite(tinted, image, weights)
    result.putalpha(image.getchannel('A'))
    return result


def build_actor(key: str, name: str | None) -> bytes:
    image = load_actor(key, name)
    if color := ARMOR.get(key):
        image = tint_armor(image, color)
    image = image.crop(image.getchannel('A').getbbox())
    scale = (MAX_EDGE - 2 * PAD) / max(image.size)
    image = image.resize(tuple(round(v * scale) for v in image.size), Image.Resampling.LANCZOS)
    image.putalpha(image.getchannel('A').point(lambda a: a if a >= 12 else 0))
    image = ImageOps.expand(image.crop(image.getchannel('A').getbbox()), PAD)
    buffer = BytesIO()
    image.save(buffer, format='WEBP', quality=87, method=6)
    return buffer.getvalue()


def verify(data: bytes, key: str) -> None:
    with Image.open(BytesIO(data)) as image:
        if image.format != 'WEBP' or image.mode != 'RGBA' or image.n_frames != 1:
            raise ValueError(f'{key}: expected one RGBA WebP frame')
        w, h = image.size
        alpha = image.getchannel('A')
        if (not MAX_EDGE - 4 <= max(w, h) <= MAX_EDGE
                or alpha.getbbox() != (PAD, PAD, w - PAD, h - PAD)
                or alpha.getextrema() != (0, 255) or not sum(alpha.histogram()[1:255])
                or alpha.histogram()[0] < w * h * 0.12):
            raise ValueError(f'{key}: invalid trim, size, or transparency')


def montage(actors: dict[str, bytes], path: Path) -> None:
    cols, w, h = 8, 155, 172
    sheet = Image.new('RGB', (cols * w, ((len(actors) + cols - 1) // cols) * h), '#111522')
    draw = ImageDraw.Draw(sheet)
    for i, (key, data) in enumerate(actors.items()):
        x, y = (i % cols) * w, (i // cols) * h
        draw.rectangle((x + 2, y + 2, x + w - 3, y + h - 3), fill=('#e6dbc9' if i % 2 else '#30384a'))
        with Image.open(BytesIO(data)) as image:
            image.thumbnail((w - 10, h - 24), Image.Resampling.LANCZOS)
            sheet.paste(image, (x + (w - image.width) // 2, y + h - 19 - image.height), image)
        draw.rectangle((x + 2, y + h - 18, x + w - 3, y + h - 3), fill='#111522')
        draw.text((x + w // 2, y + h - 11), key, anchor='mm', fill='#f5efdf')
    sheet.save(path)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='verify shipped files without rewriting them')
    parser.add_argument('--montage', type=Path, help='also render a labeled visual QA PNG to this path')
    args = parser.parse_args()
    manifest, variants = portrait_actors()
    sources = {key: SOURCE[key] for key in actor_ids()} | variants
    extras = {p.stem for p in OUT.glob('*.webp')} - sources.keys()
    if extras:
        parser.error(f'unexpected actor WebPs: {sorted(extras)}')
    manifest_bytes = (json.dumps(manifest, sort_keys=True, separators=(',', ':')) + '\n').encode('utf-8')
    if args.check and (not PORTRAIT_MANIFEST.exists() or PORTRAIT_MANIFEST.read_bytes() != manifest_bytes):
        parser.error(f'missing or stale: {PORTRAIT_MANIFEST.relative_to(ROOT)}')
    actors = {}
    for key, name in sources.items():
        data = build_actor(key, name)
        verify(data, key)
        path = OUT / f'{key}.webp'
        if args.check and (not path.exists() or path.read_bytes() != data):
            parser.error(f'missing or stale: {path.relative_to(ROOT)}')
        actors[key] = data
    if not args.check:
        OUT.mkdir(parents=True, exist_ok=True)
        for key, data in actors.items():
            path = OUT / f'{key}.webp'
            if not path.exists() or path.read_bytes() != data:
                path.write_bytes(data)
        PORTRAIT_MANIFEST.write_bytes(manifest_bytes)
    if args.montage:
        montage(actors, args.montage)
    print(f'{len(actors)} actor WebPs, {sum(map(len, actors.values())):,} bytes; {len(WEAPONS)} weapon layers excluded')
    print(f'{len(manifest)} portrait URLs, {len(variants)} new variants ({sum(len(actors[key]) for key in variants):,} bytes)')


if __name__ == '__main__':
    main()
