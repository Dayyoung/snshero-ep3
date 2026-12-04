#!/usr/bin/env python3
"""Bake /quest interactive WebP art (Python 3, Pillow with WebP, CairoSVG).

Run: python3 scripts/generate-quest-interactive-art.py [--check]
No network or external font dependencies. Sources:
* public/hs-assets/items/prop_001..020.webp: in-repo SNSHero Story Encounter
  cutouts, introduced in ab5bf5a and catalogued in storyEncounterData.ts.
  PROP-001/-014 also supply the blue/red blades; PROP-015 is a visual reference
  for the newly drawn glassware (not reused as a health item with a snake).
* All remaining paths and animation poses are original vector artwork below.
  Legacy PNGs are checked for layout only, not sampled. The BrowserQuest
  license and vendor pixelfx attribution still apply to the untouched fallbacks.

Game sheets retain the legacy rows, columns, and world-space frames at 4x
source resolution. Multiply drawImage source coordinates/sizes by SCALE only;
keep legacy offsets, destination sizes and logical pivots. Relics are UI-only
single images, sized at 96x96 rather than 64x64.
"""

from __future__ import annotations

import argparse
from io import BytesIO
import json
from math import cos, pi, sin
from pathlib import Path
from random import Random

from cairosvg import svg2png
from PIL import Image, ImageOps


PUBLIC = Path(__file__).resolve().parents[1] / 'public'
LEGACY = PUBLIC / 'quest-assets/snshero'
OUTPUT = PUBLIC / 'quest-assets/webtoon'
RELICS = PUBLIC / 'hs-assets/items'
SCALE = 4
INK = '#251b2c'


def path(d, fill, stroke=INK, width=2.6):
    return (f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{width}" '
            'stroke-linecap="round" stroke-linejoin="round"/>')


def line(d, color, width=2):
    return path(d, 'none', color, width)


def dot(x, y, r, color):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{color}"/>'


def gradient(name, light, dark, x='85%', y='92%'):
    return (f'<linearGradient id="{name}" x1="12%" y1="8%" x2="{x}" y2="{y}">'
            f'<stop stop-color="{light}"/><stop offset="1" stop-color="{dark}"/></linearGradient>')


def render(art, w=64, h=64):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">{art}</svg>'
    return Image.open(BytesIO(svg2png(bytestring=svg.encode(), output_width=w, output_height=h))).convert('RGBA')


def cutout(number, size, flip=False):
    with Image.open(RELICS / f'prop_{number:03}.webp') as src:
        art = src.convert('RGBA')
    art = art.crop(art.getbbox())
    if flip:
        art = ImageOps.mirror(ImageOps.flip(art))
    art.thumbnail((size * 7 // 8, size * 7 // 8), Image.Resampling.LANCZOS)
    frame = Image.new('RGBA', (size, size))
    frame.paste(art, ((size - art.width) // 2, (size - art.height) // 2))
    return frame


def star(x, y, r, color='#fff4ce'):
    return path(f'M{x} {y-r} q1 {r-1} {r} {r} q{-r+1} 1 {-r} {r} '
                f'q-1 {-r+1} {-r} {-r} q{r-1} -1 {r} {-r}Z', color, 'none')


def sword(kind):
    light, dark, edge = {
        'sword1': ('#e2af6c', '#875034', '#ffcf8d'),
        'sword2': ('#edf4f9', '#627691', '#faffff'),
        'goldensword': ('#fff1a7', '#c47623', '#fff6cd'),
    }[kind]
    gold = kind == 'goldensword'
    blade = 'M12 31L9 14L16 2L23 14L20 31Z' if gold else 'M11 32L10 11L16 3L22 11L21 32Z'
    return (gradient('blade', light, dark) + gradient('guard', '#f3d491', '#88603f')
            + '<g transform="translate(10 6) rotate(41 16 27)">'
            + path('M12 34H20V52L16 56L12 52Z', '#53323d')
            + path(blade, 'url(#blade)')
            + line('M16 8V29', edge, 1.8)
            + line('M12 14L13 24' if kind == 'sword1' else 'M19 13V23', dark, 1.3)
            + path('M5 29L13 32H19L27 29L25 37H7Z', 'url(#guard)')
            + line('M13 41L19 39M13 47L19 45', '#bc8080', 1.6)
            + (path('M16 29L20 34L16 38L12 34Z', '#50d4de', '#5d452c', 1.3) if gold else '')
            + '</g>')


def haft_weapon(axe):
    art = gradient('edge', '#e6f3fa', '#63748b') + '<g transform="rotate(30 32 34)">'
    art += path('M28 17H35L35 55Q31 61 28 55Z', '#966447') + line('M31 34V51', '#f9c77c', 1.5)
    if axe:
        art += path('M24 15L39 10L46 6Q55 15 53 33L43 28L35 23L24 24Z', 'url(#edge)')
        art += path('M45 8Q53 18 51 30L45 27Q49 17 43 10Z', '#def0f9', 'none')
        art += path('M23 14Q17 12 14 17L14 24L25 25Z', '#9aabba') + dot(34, 18, 2.3, '#f9c173')
    else:
        art += path('M30 3L34 9L42 8L41 15L47 20L40 24L39 32L32 29L25 33L24 25L16 21L22 16L21 9L28 10Z', 'url(#edge)')
        art += path('M31 12L39 18L35 25L27 25L24 18Z', '#9daabb', '#49516c', 1.4)
        art += line('M26 17L31 14L35 16', '#f7f7fa', 1.6)
    return art + line('M28 46L35 43M28 52L35 49', '#e1a46b', 1.8) + '</g>'


ARMOR = {
    'clotharmor': ('#acd9e0', '#3c657c', '#f4e0ae', 'cloth'),
    'leatherarmor': ('#d6995d', '#714230', '#f5c37c', 'leather'),
    'mailarmor': ('#cad4e6', '#596683', '#e7c693', 'mail'),
    'platearmor': ('#e4f5fa', '#5d7e9f', '#c0f1ff', 'plate'),
    'redarmor': ('#ff9d81', '#842941', '#ffd2a3', 'plate'),
    'goldenarmor': ('#fff0a3', '#b77930', '#fff2cb', 'plate'),
}


def armor(light, dark, trim, style):
    art = gradient('body', light, dark) + path('M23 10L17 12L7 16L4 30L13 34L17 30L17 52Q31 60 47 52V30L51 34L60 30L57 16L47 12L41 10Z', 'url(#body)')
    art += path('M22 11Q32 27 42 11L37 8Q32 17 27 8Z', trim)
    if style == 'plate':
        art += path('M17 23L32 28L47 23L44 43Q32 55 20 43Z', 'url(#body)')
        art += path('M5 26L10 15L19 13L23 22L16 31Z M59 26L54 15L45 13L41 22L48 31Z', trim)
        art += line('M21 29L32 34L43 29M22 38L32 43L42 38', trim)
        art += path('M32 28L37 34L32 41L27 34Z', '#467796' if dark == '#5d7e9f' else '#852e49')
    elif style == 'leather':
        art += path('M19 13L24 17L46 41L45 48L39 47L15 20Z', '#804e37')
        art += path('M23 33L29 29L34 34L29 39Z', trim)
        art += line('M10 18L8 26M53 18L56 26M20 39V47', trim, 1.6)
    elif style == 'mail':
        for y in (28, 34, 40, 46):
            for x in (21, 28, 35, 42):
                art += line(f'M{x-2} {y}q2 4 4 0q-2 -4 -4 0Z', '#4c5877', 1.5)
        art += line('M10 18L8 27M54 18L56 27', light, 2.5)
    else:
        art += path('M23 16L32 24L39 18L37 25L36 51L30 54V28Z', '#efd7a3', '#365567', 1.5)
        art += line('M8 28L15 31M49 31L56 28M20 49L26 52M39 52L44 50', trim, 1.6)
    return art + line('M20 53Q31 58 44 53', dark, 1.6)


def fox_hood():
    return (gradient('fur', '#ffbc71', '#c55830')
            + path('M10 29L8 6Q19 9 25 19Q32 16 39 19Q45 9 56 6L54 29Q61 39 53 49Q44 52 32 59Q20 52 11 49Q3 39 10 29Z', 'url(#fur)')
            + path('M12 11L21 21L13 25Z M52 11L43 21L51 25Z', '#79374a', 'none')
            + path('M7 39Q15 31 24 40L32 50L40 40Q49 31 57 39L53 49L32 58L11 49Z', '#ffedc5')
            + path('M20 33Q32 26 44 33L42 44Q32 53 22 44Z', '#442b3e')
            + path('M29 50Q32 48 35 50L32 54Z', INK, 'none') + line('M19 26Q26 22 33 23', '#ffe0a2', 2))


def potion(flame):
    light, dark = ('#ffd968', '#c84224') if flame else ('#ff9595', '#a8244f')
    body = ('M27 15H38L38 24L48 33L51 50L42 58H22L13 50L16 33L27 24Z' if flame
            else 'M25 15H39L39 25Q54 30 53 44Q52 57 32 58Q12 57 11 44Q10 30 25 25Z')
    fluid = ('M18 38L28 34L46 38L48 48L40 55H24L16 49Z' if flame
             else 'M14 38Q32 31 50 38Q53 54 32 55Q11 54 14 38Z')
    return (gradient('glass', '#ffedd2' if flame else '#eaf6ff', '#777498')
            + gradient('liquid', light, dark) + gradient('cork', '#ead199', '#8b5b3c')
            + path(body, 'url(#glass)') + path(fluid, 'url(#liquid)', dark, 1.3)
            + path('M24 8Q32 4 40 8L38 17H26Z', 'url(#cork)')
            + path('M23 14Q32 17 41 14V21Q32 24 23 21Z', 'url(#glass)')
            + line('M22 30Q16 36 17 43M18 47L20 49', '#fff2da', 2)
            + (path('M33 32Q39 39 38 45Q37 51 31 51Q23 49 27 42Q28 46 31 43Q34 39 33 32Z', '#fff1a0', dark, 1.1)
               if flame else line('M32 39V49M27 44H37', '#ffe8e4', 2.9))
            + dot(41, 40, 1.6, '#fff6d5'))


def food(cake):
    if cake:
        return (gradient('icing', '#fff6de', '#f3a5af')
                + path('M8 33L37 18L55 32V49L26 58L8 48Z', '#c57b57')
                + path('M8 40L26 50L55 41V45L26 54L8 45Z', '#ffd49e', 'none')
                + path('M8 33L37 17Q49 18 57 31L27 44Z', 'url(#icing)')
                + path('M29 30Q28 20 33 13Q38 12 42 21Q44 29 36 32Z', '#e8575f')
                + line('M33 15L35 10L42 11M36 13L40 8', '#48896b', 2.3)
                + dot(33, 22, 1.1, '#ffd8b1') + dot(38, 25, 1.1, '#ffd8b1'))
    return (gradient('bun', '#ffd18c', '#be6337')
            + path('M7 43Q11 55 32 55Q54 55 57 44L54 39H10Z', 'url(#bun)')
            + path('M8 33L56 33Q60 41 54 44L41 42L34 47L23 41L12 45Q6 43 8 33Z', '#675042')
            + path('M8 31Q29 36 56 31L55 38L45 37L38 41L26 37L20 40L9 37Z', '#84a952')
            + path('M7 32Q9 14 29 12Q49 12 56 25L58 33Q32 39 7 32Z', 'url(#bun)')
            + line('M15 25Q20 18 29 18', '#ffedb7', 2.2)
            + ''.join(line(f'M{x} {y}l2 -1', '#fff1c7', 1.6) for x, y in [(25, 23), (43, 22), (32, 17), (33, 28), (47, 29)]))


def chest(opened):
    art = (gradient('wood', '#b76c49', '#633743') + gradient('gold', '#ffe6a2', '#b8793d')
           + path('M7 31L49 30L58 24L58 48L49 54L7 51Z', 'url(#wood)'))
    if opened:
        art += path('M6 32L5 17Q7 10 16 8L53 9L57 14L57 24L48 30Z', 'url(#gold)')
        art += path('M10 28L9 18L49 14L51 22Z', '#593747')
        art += path('M7 32L47 25L58 24L49 39Z', '#402932')
        art += path('M16 32L24 27L34 30L42 26L47 31L44 35Z', '#ffd480', '#b6743b', 1.5)
    else:
        art += path('M7 31L7 24Q8 15 20 13L48 13Q57 15 58 24L49 36Z', 'url(#wood)')
        art += path('M7 26L48 29L58 22V28L49 36L7 33Z', 'url(#gold)')
        art += line('M16 17Q12 20 12 26M43 16Q47 21 47 28', '#e6ad66', 3)
    art += path('M7 46L49 49L58 43V48L49 54L7 51Z', 'url(#gold)')
    art += path('M24 31L36 32L36 43L24 42Z', 'url(#gold)') + line('M30 36V39', INK, 2.5)
    return art + line('M12 40L21 41M39 42L46 43', '#e49b66', 1.5)


def marker(done, frame=0):
    if done:
        shape = 'M9 33L17 25L27 36L47 15L55 23L27 49Z'
        return gradient('mark', '#d4ffb1', '#37c58e') + path(shape, 'url(#mark)', '#164a44', 3.4) + line('M15 32L27 43L49 21', '#b7f2ad', 1.8)
    return (gradient('mark', '#fff4b3', '#fdb045' if frame else '#ed8b38')
            + path('M25 7Q32 4 39 7L36 37Q32 41 28 37Z M26 48Q26 42 32 42Q38 42 38 48Q38 54 32 54Q26 54 26 48Z', 'url(#mark)', '#593334', 3.4)
            + line('M29 10L30 29', '#fff5cb', 2.4)
            + (star(47, 14, 6) if frame else ''))


def target():
    return ''.join(line(d, '#2a3046', 6) + line(d, '#ffe396', 2.9) for d in (
        'M7 22V9H20', 'M44 9H57V22', 'M57 42V55H44', 'M20 55H7V42',
    )) + f'<ellipse cx="32" cy="48" rx="18" ry="5" fill="none" stroke="#ffdb80" stroke-width="2"/>'


def sparks(frame):
    t = frame / 6
    return ''.join(f'<g opacity="{a:.3f}">{star(x, y, r)}{dot(x+4, y+4, 1.4, "#ffc36d")}</g>'
                   for j, (x, y) in enumerate(((11, 15), (53, 20), (45, 48)))
                   for a in (.15 + .8 * sin(pi * ((t + j / 3) % 1)) ** 2,)
                   for r in (3 + a * 4,))


def death(frame):
    t = frame / 5
    art = (gradient('smoke', '#e6cdff', '#64658c')
           + f'<ellipse cx="32" cy="49" rx="{11+17*t}" ry="{3+4*t}" fill="none" stroke="#e8c8fb" stroke-width="2"/>')
    for i in range(6):
        angle = (i + .4) * pi / 3
        x = 32 + cos(angle) * (7 + 19*t)
        y = 36 - 11*t + sin(angle) * (6 + 11*t)
        r = (9 - 6*t) * (1 - (i % 3)*.13)
        art += path(f'M{x-r:.1f} {y:.1f}q0 {-r:.1f} {r:.1f} {-r:.1f}q{r:.1f} -6 {r:.1f} {r:.1f}q0 {r:.1f} {-r:.1f} {r:.1f}q{-r:.1f} 0 {-r:.1f} {-r:.1f}Z', 'url(#smoke)', '#7b658e', 1.3)
    return f'<g opacity="{1-.89*t:.3f}">{art}</g>'


def skill(key, index, count):
    t = index / (count - 1)
    opacity = .12 + .87 * sin(pi * (.08 + .9*t))
    if key == 'celia_gust':
        art = gradient('fx', '#f2fff4', '#37ad9e')
        for j in range(3):
            y = 19 + 10*j - 9*t
            r = (22 - 5*j) * (.73 + .25*t)
            shift = 4*sin(2*pi*t + j)
            art += (f'<g transform="translate({32+shift:.2f} {y:.2f})">'
                    + path(f'M{-r:.2f} 0 Q{-r*.65:.2f} -11 {r*.95:.2f} -6Q{r:.2f} 1 {r*.5:.2f} 3Q0 11 {-r:.2f} 0Z', 'url(#fx)', '#287f89', 1.2)
                    + line(f'M{-r*.86:.2f} 0Q-2 5 {r*.87:.2f} -3', '#ecfff5', 1.5) + '</g>')
        art += line('M11 48Q27 36 48 42M9 38Q13 32 22 30', '#87efc8', 1.6)
    elif key == 'ignis_flame':
        art = (gradient('fx', '#ffe99d', '#d63432')
               + f'<g transform="translate({5*t:.2f} {-5*t:.2f}) rotate({8*sin(5*t):.2f} 32 43)">'
               + path('M14 39Q12 26 24 18Q22 28 29 28Q34 18 29 7Q45 12 45 28Q50 26 52 20Q59 38 49 47Q37 57 19 48Z', 'url(#fx)', '#9e2e39', 1.6)
               + path('M24 43Q20 38 28 33Q28 41 32 38Q39 33 39 25Q49 35 44 44Q35 52 24 43Z', '#fff1ba', '#ffac54', 1.4) + '</g>')
    else:
        grimli = key == 'grimli_axe'
        angle = (-46 + 90*t) if grimli else (-56 + 105*t)
        art = (gradient('fx', '#ffeb9b' if grimli else '#f6fbff', '#e5753d' if grimli else '#4baff0')
               + f'<g transform="rotate({angle:.2f} 32 34)">'
               + path('M6 40Q17 14 50 14L59 22Q22 24 6 40Z' if grimli else 'M4 43Q14 15 55 13Q49 29 37 33Q18 34 4 43Z', 'url(#fx)', '#b56547' if grimli else '#4781ba', 1.45)
               + line('M9 37Q27 16 52 17', '#fff7d1' if grimli else '#f1fdff', 1.9)
               + line('M14 45Q24 37 37 37M35 10L47 9', '#eeba70' if grimli else '#91d7fa', 1.5) + '</g>')
    for i in range(5):
        angle = i * 2*pi/5 + t * 1.2
        x, y = 32 + cos(angle) * (17 + 10*t), 28 + sin(angle) * (11 + 8*t)
        art += star(round(x, 2), round(y, 2), 2 + (i % 2), '#e8fff4' if key == 'celia_gust' else '#fff1ad' if key != 'kadan_slash' else '#e9fcff')
    return f'<g opacity="{opacity:.3f}">{art}</g>'


CHAPTERS = (
    ('#498c87', '#225252', '#ffdf9e', 'M15 41L25 29L40 29L49 41V46H15Z M20 30L32 16L44 30Z M29 36H35V46H29Z'),
    ('#699fbd', '#304c73', '#d9f6ff', 'M13 43L28 19L35 29L40 23L52 43Z M26 23L24 35L29 31L34 36L32 26L28 19Z'),
    ('#ba645e', '#612d42', '#ffd1a2', 'M15 43L22 36L23 28L34 25L39 17L48 15L45 25L42 30L40 39L49 43Z M19 37L32 35L40 32'),
    ('#797ac1', '#3c315f', '#b6eeff', 'M20 40L17 31L24 24L28 39L31 42Z M28 38L25 25L33 13L41 24L36 42Z M37 41L43 26L50 31L47 39Z M33 16V39'),
    ('#4d958f', '#1f4f64', '#cff3de', 'M17 38H48L42 45H24Z M31 16L42 34H31Z M28 23V34H20Z M15 48Q20 45 25 48T35 48T45 48'),
    ('#c08d5a', '#704637', '#ffe0a8', 'M15 45V23H19V27H23V23H27V30H37V23H41V27H45V23H49V45Z M29 44V36Q32 32 35 36V44Z'),
    ('#986a93', '#472b54', '#ffe0aa', 'M14 23L24 29L32 17L40 29L50 23L46 42H18Z M20 45H44 M32 27L36 34L32 39L28 34Z'),
    ('#78965c', '#3d5441', '#e9edbb', 'M28 44Q14 38 17 25Q29 27 31 41L32 44Q31 27 43 19Q47 33 33 44Z M18 47Q23 44 28 47T38 47T48 47'),
    ('#ac7667', '#603045', '#ffe3a4', 'M19 45V30H24V24H28V19L32 15L36 19V24H40V30H45V45Z M28 45V35Q32 29 36 35V45Z'),
)

BADGES = {
    'intro': ('#4f9b97', '#264b62', '#def6db', 'M17 22Q25 20 32 26Q39 20 47 22V42Q39 40 32 46Q25 40 17 42Z M32 26V46 M21 29L27 30 M37 30L43 29'),
    'elite': ('#648abc', '#32456e', '#d5f4ff', 'M32 15L46 21V31Q44 43 32 49Q20 43 18 31V21Z M32 23L37 31L32 40L27 31Z'),
    'midboss': ('#995f9c', '#4a315e', '#f5d8fb', 'M18 17L26 19L43 39L38 44L20 25Z M46 17L38 19L21 39L26 44L44 25Z M19 35L30 46 M34 46L45 35'),
    'trial': ('#b99857', '#68503e', '#fff1bc', 'M32 14L46 32L32 50L18 32Z M32 22L40 32L32 42L24 32Z M19 32H45'),
    'boss': ('#b65c60', '#652e3e', '#ffdfaf', 'M16 23L24 27L32 16L40 27L48 23L44 39L40 43L32 49L24 43L20 39Z M22 32L29 35L25 38Z M42 32L35 35L39 38Z'),
}


def insignia(light, dark, enamel, symbol, chapter):
    rim = ('M32 4L54 12L58 34Q55 48 32 60Q9 48 6 34L10 12Z' if chapter
           else 'M23 5H41L56 18L59 32L54 48L40 58H24L10 48L5 32L8 18Z')
    return (gradient('rim', '#ffe6b5', '#a2684b') + gradient('field', light, dark)
            + path(rim, 'url(#rim)', width=2.8)
            + '<g transform="translate(4 4) scale(.875)">'
            + path(rim, 'url(#field)', '#472f3e', 1.65) + '</g>'
            + '<g fill-rule="evenodd">' + path(symbol, enamel, '#302a3a', 1.8) + '</g>'
            + dot(13, 33, 1.2, '#ffe6b5') + dot(51, 33, 1.2, '#ffe6b5'))


def title_backdrop():
    # A dark, etched landscape that keeps the center legible behind the title UI.
    rng = Random(41)
    art = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 640">'
           '<defs><radialGradient id="sky" cx="50%" cy="35%" r="72%">'
           '<stop stop-color="#46374b"/><stop offset=".6" stop-color="#292234"/>'
           '<stop offset="1" stop-color="#1a1624"/></radialGradient></defs>'
           '<rect width="960" height="640" fill="url(#sky)"/>')
    for _ in range(155):
        x, y = rng.randrange(960), rng.randrange(425)
        art += dot(x, y, rng.choice((.45, .65, .85, 1.25)), rng.choice(('#8c7480', '#775e71', '#544354')))
    art += ''.join(star(x, y, r, '#a58b80') for x, y, r in ((101, 127, 4), (322, 54, 3), (602, 84, 4), (834, 145, 6)))
    art += path('M0 432L126 293L181 349L272 245L362 337L413 294L476 350L564 263L634 327L704 234L785 314L836 267L960 383V640H0Z', '#302638', 'none')
    art += line('M0 432L126 293L181 349L272 245L362 337L413 294L476 350L564 263L634 327L704 234L785 314L836 267L960 383', '#544151', 1)
    art += path('M0 525L80 460L146 478L244 399L332 455L420 413L498 457L585 393L690 472L765 405L836 453L960 375V640H0Z', '#271f31', 'none')
    art += path('M0 542Q119 503 236 537T470 557T695 528T960 501V640H0Z', '#211b2b', 'none')
    for x, y, size in ((24, 587, 84), (93, 559, 55), (170, 596, 38), (277, 595, 30), (686, 589, 38), (751, 579, 43), (835, 590, 68), (913, 566, 92), (957, 575, 61)):
        art += path(f'M{x} {y-size}L{x+size*.14} {y-size*.63}L{x+size*.08} {y-size*.63}L{x+size*.27} {y-size*.19}H{x+2}V{y}H{x-2}V{y-size*.19}H{x-size*.27}L{x-size*.08} {y-size*.63}H{x-size*.14}Z', '#191724', 'none')
    art += line('M16 64V17H63 M897 17H944V64 M16 576V623H63 M897 623H944V576', '#806358', 1.5)
    return Image.open(BytesIO(svg2png(bytestring=(art + '</svg>').encode()))).convert('RGB')


def atlas(frames, columns):
    w, h = frames[0].size
    result = Image.new('RGBA', (columns*w, ((len(frames)+columns-1)//columns)*h))
    for i, frame in enumerate(frames):
        result.paste(frame, ((i % columns)*w, (i // columns)*h))
    return result


def generate(save):
    items = {k: render(sword(k)) for k in ('sword1', 'sword2', 'goldensword')}
    items.update({k: render(armor(*v)) for k, v in ARMOR.items()})
    items.update(bluesword=cutout(1, 64, flip=True), redsword=cutout(14, 64, flip=True),
                 flask=render(potion(False)), firepotion=render(potion(True)),
                 burger=render(food(False)), cake=render(food(True)), firefox=render(fox_hood()),
                 axe=render(haft_weapon(True)), morningstar=render(haft_weapon(False)))
    for key, base in items.items():
        # Frame zero is neutral; retain all six slots for atlas consumers.
        frames = [base] + [Image.alpha_composite(base, render(star(44+i, 14+2*i, r)))
                           for i, r in enumerate((3, 5, 7, 5, 3))]
        save('items', f'item-{key}', atlas(frames, 6))
    for i in range(1, 21):
        save('items', f'prop-{i:03}', cutout(i, 96))
    for i, style in enumerate(CHAPTERS):
        save('chapters', f'ch-{i}', render(insignia(*style, chapter=True), 96, 96))
    for key, style in BADGES.items():
        save('badges', f'type-{key}', render(insignia(*style, chapter=False)))
    save('ui', 'title-backdrop', title_backdrop())

    save('vfx', 'chest', atlas([render(chest(False)), render(chest(True))], 2))
    save('vfx', 'npc-quest-mark', atlas([render(marker(False, i)) for i in range(2)], 2))
    save('vfx', 'npc-quest-done', render(marker(True)))
    save('vfx', 'target', render(target()))
    save('vfx', 'shadow16', render('<radialGradient id="shadow"><stop stop-color="#16172b" stop-opacity=".48"/>'
                                   '<stop offset=".66" stop-color="#16172b" stop-opacity=".26"/>'
                                   '<stop offset="1" stop-color="#16172b" stop-opacity="0"/></radialGradient>'
                                   '<ellipse cx="32" cy="35" rx="30" ry="14" fill="url(#shadow)"/>'))
    save('vfx', 'sparks', atlas([render(sparks(i)) for i in range(6)], 6))
    save('vfx', 'death', atlas([render(death(i), 96, 96) for i in range(6)], 6))
    for key, meta in json.loads((LEGACY / 'pixelfx_meta.json').read_text()).items():
        frames = [render(skill(key, i, meta['frames']), meta['frameWidth']*SCALE, meta['frameHeight']*SCALE)
                  for i in range(meta['frames'])]
        save('vfx', key, atlas(frames, meta['columns']))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='verify generated files without writing')
    args = parser.parse_args()
    stale = []
    outputs = []

    def save(folder, key, art):
        if folder == 'vfx' or key.startswith('item-'):
            with Image.open(LEGACY / folder / f'{key}.png') as source:
                if art.size != (source.width*SCALE, source.height*SCALE):
                    raise ValueError(f'{key}: {art.size} does not match 4x {source.size}')
        dest = OUTPUT / folder / f'{key}.webp'
        data = BytesIO()
        art.save(data, format='WEBP', lossless=True, method=6)
        if args.check:
            if not dest.is_file() or dest.read_bytes() != data.getvalue():
                stale.append(f'{folder}/{dest.name}')
        else:
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(data.getvalue())
        outputs.append(data.tell())

    generate(save)
    if stale:
        parser.exit(1, 'Missing or stale art: ' + ', '.join(stale) + '\n')
    print(f'{"Verified" if args.check else "Generated"} {len(outputs)} WebPs ({sum(outputs)/1024:.1f} KiB)')


if __name__ == '__main__':
    main()
