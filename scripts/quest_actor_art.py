"""Native-pixel actor art for /quest. See src/quest/ACTOR_ART.md for references."""
from __future__ import annotations

import argparse
import json
import math
import re
from dataclasses import dataclass, replace
from pathlib import Path

from PIL import Image, ImageDraw

INK = '#201925'
SKIN = '#e6a87c'
STEEL = '#bccbd9'
GOLD = '#f1c368'


def shade(c, factor):
    rgb = (int(c[i:i + 2], 16) for i in (1, 3, 5)) if isinstance(c, str) else c
    return tuple(round(v * factor if factor < 1 else v + (255 - v) * (factor - 1)) for v in rgb)


@dataclass(frozen=True)
class Costume:
    coat: str
    trim: str
    hair: str
    head: str = 'swept'
    drape: str = ''
    skin: str = SKIN
    cut: str = 'tunic'
    prop: str = ''
    beard: str = ''


KADAN = Costume('#344653', '#a1bac7', '#52302a', 'spike', '#b53842')
HUMANS = {
    'clotharmor': KADAN,
    'leatherarmor': replace(KADAN, coat='#81604a', trim='#d5a676'),
    'mailarmor': replace(KADAN, coat='#6c889d', cut='mail'),
    'platearmor': replace(KADAN, coat='#a3adbc', trim=GOLD, cut='plate'),
    'redarmor': replace(KADAN, coat='#9e3f4a', trim=GOLD, cut='plate'),
    'goldenarmor': replace(KADAN, coat='#b58a43', trim='#ffe8a2', cut='plate'),
    'firefox': replace(KADAN, coat='#e7d9c7', trim='#ffa64e', drape='#e0643e', cut='mail'),
    'companion_celia': Costume('#444c80', '#c1e6d2', '#75c6ad', 'long', cut='robe', prop='staff'),
    'companion_ignis': Costume('#4a333a', '#f99051', '#e95d33', 'spike', '#872e3b', prop='flame'),
    'companion_grimli': Costume('#625144', '#f3b058', '#52302a', 'wild', cut='stout', prop='hammer', beard='#d66a2c'),
    'guard': Costume('#8498ad', STEEL, '#604133', 'swept', '#862e3a', cut='plate', prop='shield'),
    'king': Costume('#6a426c', GOLD, '#d6cec2', 'crown', '#a34557', cut='robe', beard='#d6cec2'),
    'villagegirl': Costume('#e2c69e', GOLD, '#573729', 'hood', '#405882', cut='robe'),
    'villager': Costume('#78814a', '#dec180', '#634134', 'cap', skin='#c88d63', prop='satchel'),
    'coder': KADAN,
    'scientist': Costume('#b4c1b6', '#7fced0', '#d5d2c5', 'wild', cut='robe', prop='staff'),
    'priest': Costume('#7b6a56', GOLD, '#55382c', 'swept', '#766956', cut='robe', prop='staff', beard='#55382c'),
    'rick': Costume('#578d99', '#d4eebb', '#e4d27e', 'spike', prop='satchel'),
    'nyan': Costume('#ab5584', '#ffce99', '#db8aa2', 'ears', cut='robe'),
    'sorcerer': Costume('#68734d', '#d9ce9c', '#c2bdab', 'hood', '#424c3d', cut='robe', prop='staff', beard='#c2bdab'),
    'agent': Costume('#4b507b', '#9babc4', '#34334e', 'ponytail', prop='dagger'),
    'octocat': Costume('#53416c', '#d5bcf2', '#39303f', 'ears', prop='satchel'),
    'beachnpc': Costume('#38827f', '#f5db92', '#785048', 'tricorn', skin='#bb805f', cut='robe'),
    'forestnpc': Costume('#444b60', '#ece1c2', '#e0b264', 'blindfold', prop='staff'),
    'desertnpc': Costume('#986441', '#efd6a1', '#5d3e36', 'hood', '#b68650', skin='#cf9164', prop='satchel'),
    'lavanpc': Costume('#a04c3d', '#f4b76c', '#3f3035', 'cap', cut='stout', prop='hammer'),
    'goblin': Costume('#7f5240', '#e1c765', '#456a46', 'goblin', skin='#9caf58', prop='dagger'),
    'crimsonraider': Costume('#9f4b36', GOLD, '#ba703f', 'swept', '#7f313a', cut='plate', prop='axe'),
    'mistassassin': Costume('#4c6557', '#a3e8bd', '#cccfca', 'long', '#274b46', prop='dagger'),
    'corsair': Costume('#354e7b', GOLD, '#b38a5c', 'tricorn', cut='plate', prop='cannon'),
    'palaceguard': Costume('#625063', '#dfb568', '#3c303a', 'visor', '#8b3f46', cut='plate', prop='shield'),
    'ogre': Costume('#775144', '#e3b77a', '#653e33', 'wild', skin='#b57c59', cut='stout', prop='hammer', beard='#a75735'),
    'wizard': Costume('#514575', '#b7a5fa', '#9382cb', 'hood', '#3c315d', cut='robe', prop='staff', beard='#b5a3c9'),
    'spectre': Costume('#347975', '#b6f2db', '#5269a7', 'hood', '#2b495c', skin='#9bd9cc', cut='wraith', prop='staff'),
    'deathknight': Costume('#414456', '#e5a86e', '#343343', 'horns', '#322837', skin='#69647d', cut='plate', prop='sword'),
    'boss': Costume('#695183', '#dcb2f4', '#cdb3e7', 'antlers', '#53345f', cut='robe', prop='staff'),
    'abyssal_lucian': Costume('#9362b2', '#e2a7f6', '#4b2a67', 'abyss', '#562b75', skin='#c797dc', cut='abyss', prop='rift'),
    # Checked-in cutouts: 034_Ysela and 049_Hercul.
    'ysela': Costume('#e2cc9f', '#f7ecce', '#d7dce5', 'long', cut='robe'),
    'hercul_spar': Costume('#86745b', '#eac166', '#4a332b', 'wild', '#625a50', skin='#ca8d62',
                           cut='plate', prop='gauntlet', beard='#5a3b2b'),
}

WEAPONS = {
    'sword1': ('sword', STEEL, '#a97b55'),
    'sword2': ('sword', '#e0ecec', GOLD),
    'axe': ('axe', '#a4bac7', '#a77550'),
    'morningstar': ('mace', '#d8a660', '#866149'),
    'bluesword': ('sword', '#61bde1', '#536895'),
    'redsword': ('sword', '#ed7762', '#a63f47'),
    'goldensword': ('sword', '#ffdd83', '#ba8146'),
}

NPCS = ('guard', 'king', 'villagegirl', 'villager', 'coder', 'scientist', 'priest', 'rick',
        'nyan', 'sorcerer', 'agent', 'octocat', 'beachnpc', 'forestnpc', 'desertnpc', 'lavanpc')
CONSTRUCTS = ('scarecrow', 'managolem', 'swampcolossus')
BEASTS = ('rat', 'frostwolf', 'crab', 'bat', 'snake', 'eye')
SKELETONS = ('skeleton', 'skeleton2')
LARGE = {'ogre': 48, 'managolem': 48, 'palaceguard': 48, 'deathknight': 48,
         'boss': 64, 'swampcolossus': 64, 'abyssal_lucian': 64, 'hercul_spar': 64}
ROWS = tuple((f'{state}_{direction}', count) for direction in ('right', 'up', 'down')
             for state, count in (('atk', 5), ('walk', 4), ('idle', 2)))
NPC_ROWS = (('idle_down', 2), ('walk_down', 4), ('idle_right', 2), ('idle_up', 2))
ARMORS = ('clotharmor', 'leatherarmor', 'mailarmor', 'platearmor', 'redarmor', 'goldenarmor', 'firefox')
COMPANIONS = ('companion_celia', 'companion_ignis', 'companion_grimli')
PLAYER_LAYERS = (*ARMORS, *WEAPONS, *COMPANIONS)
MOBS = ('scarecrow', 'frostwolf', 'crimsonraider', 'managolem', 'mistassassin', 'corsair', 'palaceguard',
        'swampcolossus', 'abyssal_lucian', 'rat', 'crab', 'bat', 'goblin', 'skeleton', 'snake', 'ogre',
        'skeleton2', 'eye', 'wizard', 'spectre', 'deathknight', 'boss')
ACTOR_IDS = (*PLAYER_LAYERS, *NPCS, *MOBS, 'ysela', 'hercul_spar')
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'public/quest-assets/snshero'


class Pixels:
    """Draw directly at the cell resolution, around a local (x, ground-y) pivot."""

    def __init__(self, image, x, y, zoom=1):
        self.d = ImageDraw.Draw(image)
        self.x, self.y, self.zoom = x, y, zoom

    def points(self, xy):
        return [(self.x + round(x * self.zoom), self.y + round(y * self.zoom)) for x, y in xy]

    def poly(self, color, *xy, edge=INK):
        self.d.polygon(self.points(xy), fill=color, outline=edge)

    def line(self, color, *xy, width=1):
        self.d.line(self.points(xy), fill=color, width=max(1, round(width * self.zoom)))

    def dot(self, color, x, y):
        self.d.point(self.points([(x, y)])[0], fill=color)


def pose(direction, state, frame):
    stride = (2, 0, -2, 0)[frame] if state == 'walk' else 0
    attack = (0, -1, 2, 1, 0)[frame] if state == 'atk' else 0
    rise = -int(frame % 2 == 1) if state != 'atk' else int(frame == 1)
    return stride, attack, rise


def grip(direction, state, frame, width=0):
    stride, attack, rise = pose(direction, state, frame)
    if direction == 'right':
        return 5 + width + min(1, attack) - stride // 2, -9 + rise - int(state == 'atk' and frame == 1) * 3
    if direction == 'up':
        return 6 + width - int(state == 'atk' and frame == 3) * 3, -12 + rise + stride // 2 - attack
    return 6 + width - int(state == 'atk' and frame == 3) * 4, -8 + rise - stride // 2 + attack


def draw_prop(p, style, color, trim, direction, state, frame, width=0):
    x, y = grip(direction, state, frame, width)
    if style == 'shield':
        p.poly(color, (x-4,y-5), (x+2,y-6), (x+4,y-4), (x+3,y+2), (x,y+5), (x-4,y+1))
        p.line(trim, (x-2,y-3), (x+2,y-4), (x+1,y+1), (x,y+2))
        return
    if style == 'satchel':
        p.poly(color, (x-2,y-1), (x+2,y-1), (x+3,y+3), (x-2,y+3))
        p.dot(trim, x, y+1)
        return
    if style == 'cannon':
        p.poly(color, (x-5,y-5), (x+5,y-6), (x+7,y-4), (x+7,y), (x-5,y+1))
        p.line(trim, (x-4,y-3), (x+4,y-4))
        p.line('#7fe5ff', (x+5,y-4), (x+5,y-1))
        return
    angles = {'right': (-1.1, -1.45, -.25, .65, -1.1),
              'up': (-1.5, -1.05, -1.55, -2.4, -1.5),
              'down': (.85, -.75, .66, 1.85, .85)}
    angle = angles[direction][frame if state == 'atk' else 0]
    if style == 'staff' and state != 'atk':
        angle = -1.58
    ux, uy = math.cos(angle), math.sin(angle)

    def point(long, side=0):
        return x + long * ux - side * uy, y + long * uy + side * ux

    length = {'dagger': 5, 'staff': 9, 'hammer': 6, 'axe': 7, 'mace': 7, 'rift': 10}.get(style, 8)
    if state == 'atk' and frame in (2, 3) and direction != 'up':
        length = min(length, 5 if width and direction == 'right' else 6)
    p.line(INK, point(-3), point(length-1), width=3)
    p.line(trim, point(-2), point(length-1))
    if style in ('axe', 'hammer', 'mace', 'staff'):
        edge = 3 if style in ('axe', 'hammer') else 2
        p.poly(color, point(length-3,-edge), point(length+1,-edge), point(length+2,0),
               point(length+1,edge), point(length-2,edge))
        p.line(shade(color, 1.55), point(length,-edge+1), point(length,edge-1))
        if style == 'staff':
            p.dot('#fbfff0', *point(length))
    else:
        p.poly(color, point(1,-2), point(length-2,-1.5), point(length+1), point(length-2,1), point(1,1.5))
        p.line(shade(color, 1.55), point(2,-.5), point(length-1,-.5))
        p.line(trim, point(1,-2), point(1,2))
        if style in ('flame', 'rift'):
            p.line('#ffd5a5' if style == 'flame' else '#efbbff', point(length-5,2), point(length-2,3), point(length,1))
    # Leave the center of the grip transparent: the body layer supplies the fist.
    p.dot((0, 0, 0, 0), x, y)


def humanoid(p, c, direction, state, frame):
    stride, attack, rise = pose(direction, state, frame)
    side, back = direction == 'right', direction == 'up'
    lean = attack if side else 0
    squat = int(c.cut == 'stout') * 3
    w = 2 if c.cut in ('stout', 'abyss') else 0
    top = rise + squat
    dark, light = shade(c.coat, .61), shade(c.coat, 1.34)
    deep, sheen = shade(c.hair, .67), shade(c.hair, 1.33)

    if c.drape:
        scarf = c.head == 'spike'
        if scarf:
            p.poly(c.drape, (-3+lean,-15+top), (-7+lean,-16+top), (-11-stride//2,-13+top),
                   (-10,-12+top), (-7,-13+top), (-3,-12+top))
            p.line(shade(c.drape, 1.35), (-10,-13+top), (-7,-15+top), (-4,-14+top))
        else:
            p.poly(c.drape, (-5-w,-15+top), (4+w,-15+top), (5+w,-9), (8+w,-3),
                   (1,-4), (-5+stride//2,-2), (-7-w,-5))
    if c.cut != 'wraith':
        for idx in (-1, 1):
            dx = idx * (2 + w) + (idx * stride if side else 0)
            foot = 0 if side else -max(0, stride * idx)
            p.poly(dark, (dx-2,-7), (dx+1,-7), (dx+2,foot-2), (dx+3 if side else dx+2,foot), (dx-2,foot), (dx-2,foot-3))
            p.line(light, (dx,foot-4), (dx+1,foot-2))

    shoulder = -15 + top
    hem = -2 if c.cut in ('robe', 'wraith') else -5
    p.poly(c.coat, (-4-w+lean,shoulder), (4+w+lean,shoulder), (5+w,-11+top),
           (6+w,hem), (1,hem+int(c.cut == 'wraith')*3), (-3,hem), (-6-w,hem+1))
    p.poly(dark, (1,shoulder+1), (4+w,shoulder+1), (5+w,hem), (1,hem-1), edge=None)
    if back and c.drape and c.head != 'spike':
        p.poly(c.drape, (-4-w,shoulder), (4+w,shoulder), (5+w,hem+1), (-4,hem-1), (-6-w,hem+1))
        p.line(shade(c.drape, 1.28), (-2,shoulder+2), (-3,hem+1))
    else:
        p.line(light, (-3-w+lean,shoulder+1), (-4-w,-8), (-4,hem+1))
        if c.cut in ('plate', 'mail', 'abyss'):
            p.line(c.trim, (-3-w,shoulder+2), (0,shoulder+4), (3+w,shoulder+2))
            for yy in (shoulder+5, shoulder+7):
                if yy < hem:
                    p.line(light, (-2-w,yy), (0,yy+1), (2+w,yy))
        elif c.cut in ('robe', 'wraith'):
            p.line(c.trim, (-2,shoulder+1), (-1,-8), (-1,hem))
        else:
            p.line(c.trim, (-3,shoulder+2), (2,-8))
        if hem == -5:
            p.line(INK, (-4-w,-7), (4+w,-7))
            p.dot(c.trim, 0, -7)

    x, y = grip(direction, state, frame, w)
    for sx, tx, ty in ((-4-w+lean, -6-w+lean, -8+rise+stride//2), (3+w+lean, x, y)):
        p.poly(light, (sx-2,shoulder+1), (sx+1,shoulder), (tx+1,ty-1), (tx+1,ty+1), (tx-1,ty+1), (sx-2,shoulder+4))
        p.dot(c.skin, tx, ty)
        if c.prop == 'gauntlet':
            p.poly('#534d45', (tx-2,ty-3), (tx+2,ty-3), (tx+3,ty), (tx+2,ty+2), (tx-2,ty+2), (tx-3,ty))
            p.line(c.trim, (tx-2,ty-1), (tx-1,ty-2), (tx+1,ty-2), (tx+2,ty-1))
            if state == 'atk' and frame in (1, 2, 3):
                p.line('#ffe29b', (tx-3,ty-2), (tx-4,ty), (tx-3,ty+2), (tx-1,ty+3))

    if c.cut == 'abyss':
        for s in (-1, 1):
            sx = s*5 + lean
            p.poly('#442553', (sx,shoulder+2), (sx+s*6,shoulder-4), (sx+s*4,shoulder+2),
                   (sx+s*5,shoulder+4), (sx+s*2,shoulder+5))
            p.line('#b577d5', (sx+s*2,shoulder+2), (sx+s*5,shoulder-3))
        if not back:
            p.poly('#643181', (lean,shoulder+1), (lean+2,shoulder+3), (lean,shoulder+5), (lean-2,shoulder+3))
            p.dot(c.trim, lean, shoulder+2)

    h = shoulder - 4
    n = lean + int(side)*2
    if c.head in ('long', 'hood', 'ponytail'):
        hair = c.drape if c.head == 'hood' and c.drape else c.hair
        p.poly(hair, (n-4,h-3), (n+3,h-4), (n+5,h), (n+5-int(side)*3,h+8), (n-5-int(side)*2,h+7))
    p.poly(c.hair if back else c.skin, (n-4,h-2), (n-1,h-4), (n+3,h-3), (n+4,h+int(side)),
           (n+5,h+2) if side else (n+4,h+2), (n+2,h+5), (n-2,h+5), (n-4,h+3))
    if not back:
        p.line(shade(c.skin, .73), (n-2,h+4), (n+2,h+4))
        p.dot(INK, n+2, h+1)
        if not side:
            p.dot(INK, n-2, h+1)
    if c.head in ('visor', 'horns', 'antlers'):
        p.poly(c.hair, (n-5,h-3), (n+2,h-5), (n+5,h-2), (n+4,h+3), (n,h+4), (n-4,h+2))
        p.line(sheen, (n-3,h-3), (n+1,h-4), (n+3,h-2))
        if not back:
            p.line(c.trim, (n+(1 if side else -2),h+1), (n+3,h+1))
        if c.head != 'visor':
            for s in (-1, 1):
                p.poly(deep, (n+s*2,h-3), (n+s*6,h-6), (n+s*6,h-8), (n+s*9,h-9),
                       (n+s*8,h-5), (n+s*5,h-2))
                p.line(c.trim, (n+s*4,h-4), (n+s*7,h-6))
                if c.head == 'antlers':
                    p.line(c.trim, (n+s*6,h-6), (n+s*5,h-9), (n+s*3,h-10))
    else:
        aw = 2 if c.head in ('spike', 'wild', 'ears') else 0
        hair = c.drape if c.head == 'hood' and c.drape else c.hair
        p.poly(hair, (n-5,h+1), (n-5-aw,h-3), (n-3,h-3), (n-2,h-5-aw),
               (n+1,h-5), (n+3,h-4-aw), (n+5,h-2), (n+4,h),
               (n+1,h-1 if not back else h+4), (n-2,h+1), (n-3,h-1), (n-4,h+2))
        p.line(shade(hair, 1.32), (n-4,h-3), (n-2,h-4), (n+1,h-3), (n+2,h-4))
        if c.head in ('cap', 'tricorn', 'crown'):
            p.poly(c.trim if c.head == 'crown' else dark, (n-6,h-1), (n-5,h-5), (n-2,h-3),
                   (n,h-6), (n+2,h-3), (n+4,h-5), (n+6,h-1), (n+2,h-2), (n-3,h-2))
            p.dot(light, n, h-3)
        if c.head == 'goblin':
            for s in (-1, 1):
                p.poly(c.skin, (n+s*4,h-1), (n+s*7,h-3), (n+s*6,h+1), (n+s*4,h+2))
        if c.head == 'blindfold':
            p.line('#e9dec5', (n-4,h+1), (n+4,h+1), width=2)
            p.line('#b7ab9c', (n-4,h+1), (n-7,h-1), (n-9,h))
        if c.head == 'abyss':
            for s in (-1, 1):
                p.poly('#512e6c', (n+s*2,h-3), (n+s*7,h-5), (n+s*8,h-7),
                       (n+s*6,h-9), (n+s*9,h-8), (n+s*10,h-6), (n+s*9,h-4), (n+s*4,h-2))
                p.line('#a366bf', (n+s*5,h-4), (n+s*8,h-5), (n+s*9,h-6))
    if c.beard and not back:
        p.poly(c.beard, (n-4,h+2), (n-1,h+4), (n+3,h+2), (n+4,h+5), (n,h+8), (n-3,h+6))
        p.line(shade(c.beard, 1.45), (n-2,h+4), (n-1,h+6), (n,h+7))
    if c.drape and c.head == 'spike':
        p.line(c.drape, (n-4,h+5), (n+3,h+5), width=2)
        p.line(shade(c.drape, 1.36), (n-3,h+5), (n+1,h+5))
    if c.prop and c.prop != 'gauntlet':
        prop_color = c.trim if c.prop in ('staff', 'flame', 'rift') else light
        draw_prop(p, c.prop, prop_color, c.trim, direction, state, frame, w)


def construct(p, kind, direction, state, frame):
    stride, attack, rise = pose(direction, state, frame)
    side, back = direction == 'right', direction == 'up'
    t = rise - (attack if back else 0)
    lean = attack if side else 0
    if kind == 'scarecrow':
        base, light, gem = '#b5874c', '#e8c275', '#65d6ed'
        helm, dark, bright = '#747c84', '#57525b', '#c2c7b7'
    elif kind == 'managolem':
        base, light, gem = '#445776', '#7288a1', '#73def5'
        helm, dark, bright = '#526b8b', '#3d3b58', '#a0a9db'
    else:
        base, light, gem = '#526451', '#a0a56b', '#d8db80'
        helm, dark, bright = '#6d7855', '#494843', '#b7ab6f'
    for s in (-1, 1):
        x = s * 4 + (s * stride if side else 0)
        y = -max(0, s * stride) if not side else 0
        p.poly(dark, (x-2,-7), (x+2,-7), (x+3,y-1), (x+2,y), (x-3,y), (x-3,y-3))
        p.line(light, (x-2,y-2), (x+1,y-2))
    for s in (-1, 1):
        x = s * (8 + int(side and s == 1) * attack) + lean
        y = -8 + s * stride // 2 + t
        p.poly(dark, (x-2,-15+t), (x+2,-15+t), (x+3,y), (x+2,y+2), (x-2,y+2), (x-3,y))
        p.poly(helm, (x-3,-17+t), (x+1,-18+t), (x+3,-16+t), (x+3,-12+t), (x-3,-12+t))
        p.line(bright, (x-2,-16+t), (x,-17+t), (x+2,-15+t))
        p.line(light, (x-2,y-1), (x+2,y-1))
    p.poly(base, (-6+lean,-17+t), (4+lean,-18+t), (7+lean,-14+t), (6,-8+t),
           (2,-5+t), (-3,-5+t), (-6,-7+t), (-8,-13+t))
    p.line(light, (-6+lean,-14+t), (-5,-9+t), (-2,-7+t))
    p.line(dark, (-4,-11+t), (-2,-11+t), (0,-8+t), (4,-9+t), (5,-11+t))
    if not back:
        p.poly(gem, (lean,-15+t), (4+lean,-12+t), (lean,-8+t), (-3+lean,-12+t))
        p.line(shade(gem, 1.66), (lean,-13+t), (lean+1,-11+t))
    x = lean + int(side) * 3
    p.poly(helm, (x-5,-23+t), (x-1,-25+t), (x+4,-23+t), (x+5,-20+t), (x+3,-17+t), (x-3,-17+t), (x-5,-19+t))
    p.line(bright, (x-3,-22+t), (x,-24+t), (x+3,-22+t))
    if not back:
        p.line(dark, (x-3,-20+t), (x+4,-20+t), width=2)
        p.dot(gem, x+2, -20+t)
        if not side:
            p.dot(gem, x-2, -20+t)
    if kind == 'scarecrow':
        p.poly(light, (x-8,-22+t), (x-4,-24+t), (x-2,-27+t), (x+2,-27+t),
               (x+4,-24+t), (x+8,-22+t), (x+5,-21+t), (x-6,-21+t))
        p.line(helm, (x,-26+t), (x,-23+t))
        p.dot(bright, x-4, -23+t)
    elif kind == 'swampcolossus':
        p.line('#80974f', (-8,-16+t), (-10,-13+t), (-8,-11+t), (-9,-8+t), width=2)
        p.line('#ad9e59', (6,-15+t), (7,-11+t), (6,-8+t), (8,-6+t))
        p.poly('#747954', (x-4,-23+t), (x-7,-28+t), (x-3,-27+t), (x,-24+t), edge=dark)


def beast(p, kind, direction, state, frame):
    stride, attack, rise = pose(direction, state, frame)
    side, back = direction == 'right', direction == 'up'
    if kind in ('rat', 'frostwolf'):
        wolf = kind == 'frostwolf'
        coat, light, muzzle, eye = ('#8497ad', '#dce7e9', '#b6c9d5', '#5bd4ed') if wolf else ('#7d636a', '#b19a97', '#d4a1a0', '#f38a7c')
        spread = 3 if wolf else 0
        neck = (-11 if wolf else -7) + rise
        x = 6 + attack if side else 0
        y = neck + (-4 if back else 2 if not side else 0) + (min(1, attack) if not side and not back else 0)
        tail = -9-spread if side else -8
        p.line(INK, (tail+5,-6), (tail,-9+rise), (tail+2,-13+rise), width=3 if wolf else 2)
        p.line(light if wolf else muzzle, (tail+5,-6), (tail,-9+rise), (tail+2,-13+rise))
        for s in (-1, 1):
            paw = s*(3+spread+stride) if side else s*(3+spread//2)
            py = -max(0, s*stride)
            p.poly(coat, (paw-1,-6), (paw+1,-6), (paw+2,py), (paw-1,py))
        p.poly(coat, (-6-spread,neck), (-3-spread,neck-3), (3,neck-3), (7,neck), (6,-3), (-5-spread,-3), (-7-spread,-5))
        p.line(light, (-6-spread,neck), (-3-spread,neck-2), (2,neck-2), (4,neck-1))
        for s in (-1, 1):
            p.poly(coat, (x+s*2,y-1), (x+s*4,y-5), (x+s*5,y-2), (x+s*4,y+2))
            p.dot(light if wolf else muzzle, x+s*4, y-2)
        p.poly(light, (x-4,y-1), (x+2,y-2), (x+4,y), (x+(6 if side else 2),y+3), (x+1,y+5), (x-3,y+3))
        if not back:
            p.dot(eye, x+2, y+1)
            if not side:
                p.dot(eye, x-2, y+1)
            p.dot(INK, x+(5 if side else 0), y+3)
    elif kind == 'crab':
        y = -6+rise
        for s in (-1, 1):
            for i in range(3):
                x = s*(6+i)
                p.line(INK, (x,y+i-3), (x+s*2,y+i-1), (x+s*3,y+i+2+s*stride//2), width=2)
                p.dot('#e78265', x+s*2, y+i-1)
            x = s*9 + (attack if side else 0)
            claw = y-5-attack+s*stride//2
            p.poly('#c45555', (x-3,claw-4), (x-1,claw-1), (x+2,claw-4), (x+4,claw-1), (x+2,claw+2), (x-2,claw+2))
        p.poly('#bc4b52', (-8,y), (-6,y-4), (-3,y-6), (4,y-6), (7,y-3), (8,y+1), (4,y+3), (-4,y+3))
        p.line('#f39b75', (-5,y-3), (-2,y-5), (3,y-5), (5,y-3))
        if not back:
            x = 3 if side else 0
            for s in (-1, 1):
                p.line(INK, (x+s*2,y), (x+s*3,y-3), width=2)
                p.dot('#ffdf92', x+s*3, y-3)
    elif kind == 'bat':
        y = -13 + rise*2
        for s in (-1, 1):
            flap = (-6, 0, 3, -2)[frame % 4]
            x = (8 if side and s == 1 else 12) * s
            p.poly('#68486f', (0,y), (s*5,y-3), (x,y+flap), (x-s*3,y+flap+5), (s*5,y+2), (s*3,y+5))
            p.line('#a17297', (s,y), (s*5,y-2), (x-s,y+flap+1))
        x = 2 if side else 0
        p.poly('#483955', (x-4,y-6), (x-1,y-4), (x+1,y-4), (x+3,y-6), (x+4,y+2), (x+1,y+5), (x-2,y+5), (x-4,y+2))
        if not back:
            p.dot('#f6a57f', x+2, y)
            if not side:
                p.dot('#f6a57f', x-2, y)
    elif kind == 'snake':
        s = 1 if frame % 2 == 0 else -1
        p.line(INK, (-8,-7), (-7+s,-3), (-3,-1), (5,-2), (8,-5), (4,-7), (0,-6), (0,-10), width=5)
        p.line('#648846', (-8,-7), (-7+s,-3), (-3,-1), (5,-2), (8,-5), (4,-7), (0,-6), (0,-10), width=3)
        p.line('#b1b86c', (-4,-2), (1,-2), (6,-4))
        x, y = (4+attack if side else 0), -13+rise-attack
        p.poly('#79924b', (x-4,y-1), (x-2,y-4), (x+2,y-4), (x+4,y-1), (x+4,y+2), (x,y+4), (x-4,y+2))
        if not back:
            p.dot('#f2aa69', x+2, y)
            if not side:
                p.dot('#f2aa69', x-2, y)
    else:  # Floating eye, with the pupil tracking its facing direction.
        x, y = (attack if side else 0), -12+rise*2
        for i in (-1, 0, 1):
            p.line('#57445f', (x+i*5,y+5), (x+i*6+stride,y+8), (x+i*7,y+10), width=2)
        p.poly('#795774', (x-8,y-3), (x-4,y-7), (x+4,y-7), (x+8,y-3), (x+8,y+3), (x+4,y+6), (x-4,y+6), (x-8,y+3))
        p.line('#bb809b', (x-6,y-2), (x-3,y-5), (x+3,y-5))
        if not back:
            cx = x + 2*int(side)
            p.poly('#ebe0bd', (cx-5,y), (cx-2,y-3), (cx+2,y-3), (cx+5,y), (cx+2,y+3), (cx-2,y+3))
            p.line('#bd625e', (cx,y-2), (cx,y+2), width=3)
            p.dot('#fff1c1', cx, y-1)


def skeleton(p, kind, direction, state, frame):
    stride, attack, rise = pose(direction, state, frame)
    side, back = direction == 'right', direction == 'up'
    c = '#d4c3a5' if kind == 'skeleton' else '#9ba7b3'
    x, y = (attack if side else 0), rise
    for s in (-1, 1):
        dx = s*3 + (stride*s if side else 0)
        dy = -max(0, stride*s) if not side else 0
        p.line(INK, (s*2,-8+y), (dx,dy-2), (dx+s,dy), width=3)
        p.line(c, (s*2,-8+y), (dx,dy-2), (dx+s,dy))
    p.line(INK, (x,-18+y), (0,-7+y), width=5)
    p.line(c, (x,-18+y), (0,-7+y), width=2)
    for yy in (-15,-12,-9):
        p.line(INK, (x-4,yy+y), (x,yy+y+2), (x+4,yy+y), width=3)
        p.line(c, (x-4,yy+y), (x,yy+y+2), (x+4,yy+y))
    gx, gy = grip(direction, state, frame)
    p.line(INK, (x+3,-16+y), (gx-1,gy-3), (gx,gy), width=3)
    p.line(c, (x+3,-16+y), (gx-1,gy-3), (gx,gy))
    x += int(side)*2
    p.poly(c, (x-5,-20+y), (x-3,-24+y), (x+2,-24+y), (x+5,-21+y), (x+4,-17+y), (x+2,-15+y), (x-2,-15+y), (x-4,-17+y))
    if not back:
        p.line(INK, (x+1,-20+y), (x+3,-20+y), width=2)
        if not side:
            p.line(INK, (x-3,-20+y), (x-2,-20+y), width=2)
        p.dot(INK, x, -17+y)
    draw_prop(p, 'sword' if kind == 'skeleton' else 'axe', '#b6a99d', '#a27354', direction, state, frame)


def metadata(name):
    is_npc = name in NPCS or name == 'ysela'
    size = 24 if is_npc else LARGE.get(name, 32)
    oy = -8 if size == 24 else -14 if name in PLAYER_LAYERS else 12 - size if size >= 48 else -18
    rows = NPC_ROWS if is_npc else ROWS
    return dict(id=name, width=size, height=size, offset_x=(16-size)//2, offset_y=oy,
                animations={key: dict(length=count, row=i) for i, (key, count) in enumerate(rows)})


def draw_frame(name, meta, direction, state, frame):
    size = meta['width']
    # Overscan deliberately catches clipping before the cell is packed into the atlas.
    margin = 16
    image = Image.new('RGBA', (size + margin * 2,) * 2)
    zoom = {24: .74, 32: 1, 48: 1.48, 64: 1.85}[size]
    ground_y = 14 if name in PLAYER_LAYERS else 8 if size >= 48 else 10 if name in ('bat', 'eye', 'spectre') else 12
    ground = ground_y - meta['offset_y']
    if name == 'scarecrow':
        zoom = .94
    p = Pixels(image, margin + size//2, margin + ground, zoom)
    if name in HUMANS:
        humanoid(p, HUMANS[name], direction, state, frame)
    elif name in WEAPONS:
        draw_prop(p, *WEAPONS[name], direction, state, frame)
    elif name in CONSTRUCTS:
        construct(p, name, direction, state, frame)
    elif name in SKELETONS:
        skeleton(p, name, direction, state, frame)
    else:
        beast(p, name, direction, state, frame)
    bounds = image.getbbox()
    cell = (margin, margin, margin + size, margin + size)
    if not bounds or any(a < b for a, b in zip(bounds[:2], cell[:2])) or any(a > b for a, b in zip(bounds[2:], cell[2:])):
        raise ValueError(f'{name} {state}_{direction} frame {frame}: pixels outside cell {bounds}, expected {cell}')
    return image.crop(cell)


def render_sheet(name, meta):
    size = meta['width']
    animations = meta['animations']
    sheet = Image.new('RGBA', (size * max(a['length'] for a in animations.values()), size * len(animations)))
    for key, anim in animations.items():
        state, direction = key.split('_')
        for frame in range(anim['length']):
            sheet.paste(draw_frame(name, meta, direction, state, frame), (frame * size, anim['row'] * size))
    return sheet


def build_actor_sheets(folder):
    bundle = {}
    for name in ACTOR_IDS:
        meta = metadata(name)
        render_sheet(name, meta).save(folder / f'{name}.png', optimize=True)
        bundle[name] = meta
    return bundle


def main():
    parser = argparse.ArgumentParser(description='Generate only the /quest actor PNGs, or verify the shipped sheets.')
    parser.add_argument('--check', action='store_true', help='compare every shipped sheet with generated pixels')
    args = parser.parse_args()
    bundle = json.loads((OUT / 'sprites_bundle.json').read_text())
    loader = (ROOT / 'src/quest/assets.ts').read_text().split('const CORE_SPRITES = [', 1)[1].split('];', 1)[0]
    expected = set(re.findall(r"'([a-z0-9_]+)'", loader))
    if expected != set(ACTOR_IDS) or len(ACTOR_IDS) != len(expected):
        raise ValueError(f'Actor registry does not match loader: {expected ^ set(ACTOR_IDS)}')
    frames = 0
    for name in ACTOR_IDS:
        meta = metadata(name)
        if bundle.get(name) != meta:
            raise ValueError(f'{name}: sprite metadata differs from the existing engine contract')
        frames += sum(anim['length'] for anim in meta['animations'].values())
    if args.check:
        for name in ACTOR_IDS:
            sheet = render_sheet(name, bundle[name])
            with Image.open(OUT / 'sprites' / f'{name}.png') as shipped:
                if shipped.mode != sheet.mode or shipped.size != sheet.size or shipped.tobytes() != sheet.tobytes():
                    raise ValueError(f'{name}: shipped PNG differs from generated sheet')
    else:
        build_actor_sheets(OUT / 'sprites')
    print(f'{"Verified" if args.check else "Generated"} {len(ACTOR_IDS)} actor/weapon sheets ({frames} active cells).')


if __name__ == '__main__':
    main()
