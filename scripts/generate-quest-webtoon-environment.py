#!/usr/bin/env python3
"""Render the Quest environment offline with Pillow. See --help for preview/check.

Art direction: SNSHero episode_01/scene_01.webp and scene_02.webp (Elwin's
lanterns, log gables, snow-laden firs and watchtower), hs-assets/bg/elwin_intro_bg
(carved gate), elwin_hub_bg (timber ribs), and pack_altar_bg (astral inlay).
The castle, lake, marsh and other unsourced forms are original illustrations.
No panel crops, text, characters, or legacy sprite pixels are rendered.
"""

import argparse
import json
import math
import random
from pathlib import Path

from PIL import Image, ImageChops, ImageColor, ImageDraw, ImageFilter

PUBLIC = Path(__file__).resolve().parents[1] / 'public'
LEGACY = PUBLIC / 'quest-assets/snshero'
OUTPUT = PUBLIC / 'quest-assets/webtoon'
SCALE = 4
INK = '#272535'
LANCZOS = Image.Resampling.LANCZOS


def read(name):
    return json.loads((LEGACY / name).read_text())


def tone(color, amount):
    rgb = ImageColor.getrgb(color) if isinstance(color, str) else color
    return tuple(max(0, min(255, round(c + amount))) for c in rgb[:3])


class Art:
    """Normalized illustration canvas; supersampled then resolved into WebP."""

    def __init__(self, seed, base=None):
        self.im = Image.new('RGBA', (300, 300), base or (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)
        self.r = random.Random(seed)

    def poly(self, points, fill, edge=None, width=0.8):
        xy = [(round(x*3), round(y*3)) for x, y in points]
        self.d.polygon(xy, fill=fill)
        if edge:
            self.d.line(xy + xy[:1], fill=edge, width=max(1, round(width*3)), joint='curve')

    def line(self, points, fill, width=0.8):
        self.d.line([(round(x*3), round(y*3)) for x, y in points], fill=fill,
                    width=max(1, round(width*3)), joint='curve')

    def ellipse(self, box, fill, edge=None, width=0.8):
        self.d.ellipse(tuple(round(v*3) for v in box), fill, edge, max(1, round(width*3)))

    def arc(self, box, start, end, fill, width=0.8):
        self.d.arc(tuple(round(v*3) for v in box), start, end, fill, max(1, round(width*3)))

    def rect(self, box, fill, edge=None):
        self.d.rectangle(tuple(round(v*3) for v in box), fill, edge, 3)

    def facet(self, x, y, w, h, c, edge=INK):
        self.poly([(x,y+h*.65),(x+w*.16,y+h*.22),(x+w*.61,y),(x+w*.9,y+h*.21),
                   (x+w,y+h*.7),(x+w*.76,y+h),(x+w*.18,y+h*.93)], c, edge)
        self.poly([(x,y+h*.65),(x+w*.16,y+h*.22),(x+w*.61,y),(x+w*.75,y+h*.36),
                   (x+w*.39,y+h*.59)], tone(c, 19))
        self.line([(x+w*.39,y+h*.59),(x+w*.76,y+h),(x+w,y+h*.7)], tone(c,-23), 1)

    def finish(self, size, grain):
        rgb = self.im.convert('RGB')
        rgb = ImageChops.add(rgb, grain, offset=-128)
        rgb.putalpha(self.im.getchannel('A'))
        return rgb.resize(size, LANCZOS)


def paper_grain():
    # Use only the unadorned center of the checked-in forge board. Remove its
    # lighting and feather to neutral at the edges before applying to the art.
    with Image.open(PUBLIC / 'hs-assets/bg/arena_crimson_forge.webp') as src:
        w, h = src.size
        stone = src.crop((int(w*.22), int(h*.23), int(w*.75), int(h*.78)))
        stone = stone.convert('L').resize((300, 300), LANCZOS)
    highpass = ImageChops.subtract(stone, stone.filter(ImageFilter.GaussianBlur(9)), offset=128)
    mask = Image.new('L', stone.size)
    ImageDraw.Draw(mask).rectangle((19, 19, 280, 280), fill=200)
    mask = mask.filter(ImageFilter.GaussianBlur(6))
    return Image.composite(highpass, Image.new('L', stone.size, 128), mask).convert('RGB')


def boughs(a, snowy=False, leaning=0, trunk=True):
    if trunk:
        a.poly([(45,57),(57,61),(54,89),(65,98),(47,96),(31,100),(42,88)], '#695149', INK)
        a.line([(49,63),(47,90),(39,95)], '#a38064', 2)
    colors = ('#29444b', '#42696a', '#63827d') if snowy else ('#243d3b', '#396459', '#61866a')
    for y, w, h in [(50,48,36),(36,41,35),(22,34,32),(8,26,31),(0,15,29)]:
        x = 49 + leaning*(50-y)/50
        tips = [(x-w,y+h*.9),(x-w*.71,y+h*.65),(x-w*.9,y+h*.7),
                (x-w*.39,y+h*.43),(x,y),(x+w*.5,y+h*.62),(x+w*.83,y+h*.76),
                (x+w*.68,y+h*.74),(x+w,y+h),(x+w*.5,y+h*.9),
                (x+w*.22,y+h*.97),(x-w*.05,y+h*.82),(x-w*.5,y+h*.98)]
        a.poly(tips, colors[0], INK)
        a.poly([tips[j] for j in (0,1,2,3,4)] + [(x+w*.22,y+h*.67),
               (x-w*.23,y+h*.57),(x-w*.43,y+h*.79)], colors[1])
        snow = '#b7cbdc' if snowy else colors[2]
        a.poly([tips[2],tips[3],tips[4],(x+w*.23,y+h*.47),(x+w*.48,y+h*.62),
                (x+w*.18,y+h*.58),(x-w*.05,y+h*.66),(x-w*.28,y+h*.58)], snow)
        if snowy:
            a.line([tips[3],tips[4],(x+w*.23,y+h*.47)], '#ebf0f6', 1.5)
        for _ in range(10):
            t = a.r.uniform(.23,.72)
            ux = x + a.r.uniform(-.75,.58)*w*t
            uy = y + h*t + 4
            a.line([(ux,uy),(ux-2,uy+3)], colors[2], .55)


def crystal(a, x, y, w, h, c):
    p = [(x-w*.52,y+h*.88),(x-w*.43,y+h*.38),(x,y),(x+w*.46,y+h*.35),
         (x+w*.54,y+h*.87),(x+w*.12,y+h)]
    a.poly(p, tone(c,-26), INK)
    q = (x-w*.09,y+h*.42)
    a.poly([p[0],p[1],p[2],q,p[5]], tone(c,19))
    a.poly([p[2],p[3],q], tone(c,65))
    a.line([p[2],q,p[5]], tone(c,96), 1.15)


def floor_tile(name, index, grain, cell):
    family = name.rstrip('_0123')
    frame = int(name[-1]) if name[-1].isdigit() else 0
    overlay = family in {'PINE_CANOPY','SNOW_PINE_CANOPY','CAVE_ARCH_TOP',
                         'RUBY_PILLAR_TOP','DEAD_TREE_TOP','CITADEL_SPIRE_TOP'}
    palettes = {
        'GRASS':'#618354','LAKE_GRASS':'#4c8472','DIRT_PATH':'#aa8863','YARD_DIRT':'#977655',
        'SAND_SHORE':'#c6ae79','FLOWERS_GOLD':'#65864c','SNOW':'#b9cddd','ICE_SHELF':'#91b9cc',
        'FROST_COBBLE':'#8ba2b5','ICE_ROCK':'#9abed3','SNOW_PINE_TRUNK':'#a9c1d1',
        'PINE_TRUNK':'#57764d','WOOD_FENCE':'#688458','HEARTH_STONE':'#897a6d',
        'VOID_ROCK':'#272634','CLIFF_GROUND':'#8c5550','CLIFF_TRAIL':'#ad7863',
        'CLIFF_WALL':'#67403c','RED_MIST':'#905653','CAVE_FLOOR':'#39374f',
        'CAVE_RUNE_PATH':'#514963','CAVE_WALL':'#29273c','MANA_CRYSTAL':'#38364e',
        'LAKE_WATER':'#366e82','REED_WATER':'#366e76','SEA_WAVE':'#2f5474',
        'WOOD_DOCK':'#9c7356','FORT_STONE':'#65717c','FORT_ROAD':'#839198','FORT_WALL':'#424e60',
        'COURT_MARBLE':'#654553','RUBY_CARPET':'#934352','GLASS_GLOW':'#833f58',
        'COURT_WALL':'#4f293b','RUBY_PILLAR_BASE':'#664050','MARSH_MUD':'#4d5943',
        'MARSH_PLANK':'#776348','BOG_WATER':'#394e43','DEAD_TREE_TRUNK':'#424c3b',
        'CITADEL_FLOOR':'#363149','STAR_RUNE':'#38304e','CITADEL_WALL':'#33283f',
        'ABYSS_RIFT':'#482746','GATE_STONE':'#9b999d',
    }
    c = palettes[family] if not overlay else None
    a = Art(family if family in {'RED_MIST','LAKE_WATER','SEA_WAVE','BOG_WATER','ABYSS_RIFT',
                                 'STAR_RUNE','GLASS_GLOW','MANA_CRYSTAL'} else index, c)
    if not overlay:
        # Small strokes inside the cell, not edge outlines: repeated terrain stays quiet.
        for _ in range(14):
            x,y = a.r.uniform(10,78),a.r.uniform(9,91)
            w,h = a.r.uniform(7,21),a.r.uniform(2,7)
            a.poly([(x-5,y+1),(x+w*.22,y-h),(x+w*.76,y-h*.68),(x+w,y),
                    (x+w*.45,y+h*.34)], tone(c,a.r.choice([-9,-6,5,8])))
        for _ in range(24):
            x,y = a.r.uniform(5,94),a.r.uniform(6,96)
            w,h = a.r.uniform(1,12),a.r.uniform(1,4)
            k = a.r.choice([-12,-8,5,8,13])
            a.poly([(x,y),(min(98,x+w*.68),y-h),(min(99,x+w),y-h*.5),
                    (min(99,x+w*.65),y+h*.25)], tone(c,k))

    if family in {'GRASS','LAKE_GRASS','FLOWERS_GOLD'}:
        for _ in range(4 + (frame % 3)):
            x,y = a.r.uniform(8,90),a.r.uniform(14,93)
            a.line([(x-5,y-4),(x,y),(x+1,y-8)],tone(c,-22),.95)
            a.line([(x,y),(x+5,y-5),(x+7,y-5)],tone(c,27),1)
            if family == 'FLOWERS_GOLD' or frame == 3:
                a.ellipse((x+3,y-9,x+8,y-6),'#dec58c')
    elif family in {'SNOW','ICE_SHELF','RED_MIST','LAKE_WATER','SEA_WAVE','BOG_WATER','REED_WATER','ABYSS_RIFT'}:
        a.r.seed(family)
        for j in range(5):
            x,y = a.r.uniform(7,52),a.r.uniform(10,90)
            if family not in {'SNOW','ICE_SHELF','REED_WATER'}:
                y += math.sin(frame*2*math.pi/3+j)*3
            w = a.r.uniform(16,38)
            bright = 18 if family in {'SNOW','BOG_WATER'} else 30
            a.poly([(x,y),(x+w*.35,y-3),(x+w*.82,y-3.7),(x+w,y-2),
                    (x+w*.44,y-1),(x+w*.22,y+1.8)],tone(c,bright))
            a.line([(x+4,y+3),(x+w*.48,y+1.7),(x+w*.73,y+2)],tone(c,-16),.8)
            if family == 'REED_WATER':
                a.line([(x+10,y+9),(x+9,y-5),(x+5,y-10)], '#87915e',1.4)
    elif family in {'HEARTH_STONE','FROST_COBBLE','CLIFF_TRAIL','CLIFF_WALL','VOID_ROCK','CAVE_WALL',
                    'FORT_ROAD','FORT_WALL','COURT_MARBLE','COURT_WALL','CITADEL_WALL','GATE_STONE'}:
        wall = family.endswith('WALL') or family == 'VOID_ROCK'
        for j in range(3 if not wall else 2):
            y = j*(33.333 if not wall else 50)
            dx = 22 if j % 2 else 56
            a.poly([(0,y+1),(dx-1,y+1),(dx-4,y+9),(0,y+11)], tone(c,17))
            a.poly([(dx+1,y+1),(100,y+1),(100,y+9),(dx+3,y+7)], tone(c,10))
            a.line([(0,y),(22,y+.8),(67,y),(100,y)],tone(c,-27),1.3)
            a.line([(dx,y),(dx-2,y+10),(dx+1,y+20),(dx,y+(50 if wall else 33.33))],tone(c,-30),1.4)
            if wall:
                a.line([(3,y+43),(37,y+44),(83,y+42),(96,y+43)],tone(c,-11),3)
    elif family in {'WOOD_DOCK','MARSH_PLANK','WOOD_FENCE'}:
        for y in (8,33,58,83):
            a.poly([(0,y-7),(100,y-9),(100,y+11),(0,y+10)],tone(c,-12),tone(c,-30))
            a.line([(0,y-4),(41,y-6),(70,y-4),(100,y-6)],tone(c,15),1.25)
            a.arc((22,y-2,46,y+4),40,250,tone(c,-24),1)
        if family == 'WOOD_FENCE':
            for x in (16,76):
                a.poly([(x-5,93),(x-4,16),(x,6),(x+7,13),(x+7,95)],'#855b44',INK,1.7)
                a.line([(x,17),(x-1,84)],'#bb8b61',1.4)
    elif family in {'STAR_RUNE','GLASS_GLOW','RUBY_CARPET','CAVE_RUNE_PATH'}:
        light = '#f2cb81' if family in {'STAR_RUNE','RUBY_CARPET'} else '#cb9ed5'
        light = tone(light, 10*frame-14)
        a.poly([(50,16),(74,48),(50,82),(26,48)], tone(c,-8), light, 1.5)
        a.poly([(50,29),(63,48),(50,67),(37,48)], tone(c,16),light)
        a.line([(50,25),(50,72)],light,1)
        a.line([(33,48),(67,48)],light,1)
        for x,y in [(16,48),(84,48),(50,9),(50,89)]:
            a.ellipse((x-1.6,y-1.6,x+1.6,y+1.6),light)
    elif family == 'MANA_CRYSTAL':
        for x,y,w,h in [(27,36,26,49),(69,43,24,44),(52,12,30,74)]:
            crystal(a,x,y,w,h,tone('#55acc1',frame*10))
    elif family == 'ICE_ROCK':
        a.facet(12,37,74,52,'#5d8bab')
        a.facet(24,16,49,52,'#aaccdc')
    elif family.endswith('PINE_TRUNK') or family == 'DEAD_TREE_TRUNK':
        a.poly([(29,87),(43,64),(40,0),(59,0),(57,62),(70,88),(55,83),(49,93),(43,83)],'#5e4947',INK,1.5)
        a.line([(48,4),(48,67),(39,82)],'#a38268',1.7)
        if family != 'DEAD_TREE_TRUNK':
            snow = family.startswith('SNOW')
            a.poly([(8,52),(25,40),(17,43),(40,20),(38,0),(60,0),(73,29),
                    (91,48),(75,48),(85,58),(63,55),(52,59),(36,53),(24,58)],
                   '#345157' if snow else '#35574a',INK,1.4)
            a.poly([(16,48),(39,27),(48,9),(58,18),(78,45),(60,39),(45,46),(36,44)],
                   '#acc5d6' if snow else '#648469')
            a.line([(18,48),(39,27),(48,9),(58,18),(72,39)],
                   '#dfeaf0' if snow else '#7d9c75',1.3)
    elif family.endswith('PINE_CANOPY'):
        boughs(a, family.startswith('SNOW'), trunk=False)
    elif family == 'DEAD_TREE_TOP':
        a.poly([(43,99),(38,63),(21,51),(8,24),(11,15),(27,42),(40,47),(42,25),
                (55,10),(60,14),(50,34),(52,52),(65,45),(82,49),(94,31),(98,33),
                (90,57),(72,57),(56,71),(59,99)],'#594c49',INK,1.4)
        a.line([(47,96),(44,61),(25,49),(12,22)],'#9c8172',2)
    elif family == 'CAVE_ARCH_TOP':
        a.arc((3,11,97,154),185,355,'#242232',20)
        a.arc((3,11,97,154),186,354,'#696179',12)
        a.arc((3,14,97,153),190,350,'#9690a4',2)
    elif family.startswith('RUBY_PILLAR') or family == 'CITADEL_SPIRE_TOP':
        if family == 'CITADEL_SPIRE_TOP':
            a.poly([(50,3),(88,92),(58,84),(19,96)],'#544767',INK,2)
            a.poly([(50,3),(58,84),(19,96)],'#776181')
            a.line([(50,13),(51,71)],'#b197a7',2)
        else:
            a.rect((38,30 if overlay else 0,62,56 if overlay else 80),'#8f465c',INK)
            a.line([(43,34 if overlay else 0),(43,55 if overlay else 78)],'#d08587',2)
            a.rect((26,21 if overlay else 75,74,34 if overlay else 87),'#ab785c',INK)
            a.line([(29,24 if overlay else 78),(70,24 if overlay else 78)],'#e0b484',2)
    return a.finish((cell,cell), grain)


def lantern(a, x, y, s=1):
    a.line([(x,y-4*s),(x,y+1*s)], '#392b34', 1.3*s)
    p = [(x-4*s,y+2*s),(x+4*s,y+2*s),(x+3*s,y+11*s),(x-3*s,y+11*s)]
    a.poly(p, '#ed9d53', INK, 1.05*s)
    a.poly([(x-2*s,y+3*s),(x+1*s,y+3*s),(x+s,y+9*s),(x-2*s,y+9*s)], '#ffdf91')
    a.line([(x,y+2*s),(x,y+11*s)], '#965538', .7*s)
    a.line([p[0],p[1]], '#79544a', 1.8*s)


def arch(a, x, y, w, h, color, rim, window=False):
    p = [(x,y+h),(x,y+h*.38),(x+w*.13,y+h*.16),(x+w*.5,y),
         (x+w*.84,y+h*.16),(x+w,y+h*.38),(x+w,y+h)]
    a.poly(p, color, INK, 1.2)
    a.line(p[1:5], rim, 1.25)
    if window:
        a.line([(x+w*.5,y+1),(x+w*.5,y+h)], tone(rim,-52), 1.15)
        a.line([(x,y+h*.52),(x+w,y+h*.52)], tone(rim,-52), 1.05)
    else:
        for k in (.23,.47,.75):
            a.line([(x+w*k,y+h*.43),(x+w*k,y+h-1)], tone(color,13), .75)
        a.ellipse((x+w*.74,y+h*.65,x+w*.84,y+h*.73), rim)


def masonry(a, x, y, w, h, color):
    a.rect((x,y,x+w,y+h),color,INK)
    for row in range(1, max(1, round(h/7))):
        yy = y + row*7
        a.line([(x+.4,yy),(x+w*.52,yy-.6),(x+w-.4,yy)], tone(color,-22), .65)
        for i in range(2):
            xx = x+w*(.22+i*.42+(row%2)*.13)
            a.line([(xx,yy),(xx+.5,min(yy+7,y+h-.4))],tone(color,-17),.64)
            a.line([(xx+1.9,yy+1.1),(min(x+w-1,xx+6),yy+1.4)],tone(color,18),.65)


def roof(a, left, right, ridge, top, eave, color, snow=False, curved=False):
    end = eave - (7 if curved else 0)
    p = [(left,end),(left+9,eave-9),(ridge,top),(right-10,eave-10),
         (right,end),(right-8,eave+2),(left+8,eave+2)]
    a.poly(p,color,INK,1.45)
    a.poly([p[2],p[3],p[4],p[5],(ridge+8,eave+2)], tone(color,-24))
    for row in range(1,6):
        t = row/6
        y = top+(eave-top)*t
        xl = ridge+(left+9-ridge)*t
        xr = ridge+(right-9-ridge)*t
        a.line([(xl,y),(ridge+4*t,y+1.2),(xr,y-.8)],tone(color,-17),.87)
        for j in range(row):
            xx = xl + (xr-xl)*(j+.6)/(row+.4)
            a.line([(xx,y+.4),(xx-1,y+2.4),(xx-.4,y+3.7)],tone(color,15),.63)
    if snow:
        a.poly([p[1],p[2],(ridge+4,top+.5),(right-10,eave-10),(right-19,eave-10),
                (ridge+9,eave-11),(ridge+2,eave-6),(ridge-9,eave-13),
                (left+18,eave-9),(left+13,eave-6)],'#a8bed2')
        a.line([(left+10,eave-11),p[2],(ridge+4,top+.5),(right-11,eave-12)],'#e0e9ef',1.7)
        a.line([(ridge-11,eave-14),(ridge-2,eave-8),(ridge+9,eave-13)],'#7796b3',1.15)
    a.line([p[0],p[6],p[5],p[4]],tone(color,-36),1.7)
    a.line([(left+9,eave+.1),(right-9,eave+.1)], tone(color,18),.8)


def timber(a, palette, variant, snow=False, stilts=False):
    wall, cap, lit = palette
    body = 84 if stilts else 92
    upper = 51 if variant == 'barn' else 55
    ridge = {'cabin':43,'cottage':53,'barn':57,'inn':45,'smithy':57,'lakehut':47,'marshhut':43}[variant]
    foot = body-5
    if stilts:
        for x in (18,31,70,84):
            a.poly([(x,76),(x+5,76),(x+4,98),(x,99)],tone(wall,-19),INK)
            a.line([(x+1.7,85),(x+1.3,97)],tone(wall,33),.9)
        a.line([(20,97),(39,81)],tone(wall,-13),2)
        a.line([(67,82),(82,96)],tone(wall,-13),2)
    a.poly([(15,upper),(75,upper),(86,upper-8),(86,foot-5),(75,body),(15,body)],wall,INK,1.4)
    a.poly([(75,upper),(86,upper-8),(86,foot-5),(75,body)],tone(wall,-32),INK)
    masonry(a, 15, foot, 60, 6, '#686572' if snow else '#70645c')
    for y in range(upper+4,foot,5):
        a.line([(15,y),(47,y+.2),(74,y),(86,y-5)],tone(wall,-25),.9)
        a.line([(16,y+1),(38,y+1.3),(72,y+1)],tone(wall,22),.75)
        for _ in range(2):
            x = a.r.uniform(18,68)
            a.line([(x,y+2),(x+4,y+2.6),(x+8,y+2)],tone(wall,9),.61)
    if variant in {'cabin','inn','smithy'}:
        masonry(a, 67, 14 if variant == 'smithy' else 19, 10, 32, '#817372')
        a.rect((65,14 if variant == 'smithy' else 19,79,23),'#656271',INK)
        if snow:
            a.line([(66,15 if variant == 'smithy' else 20),(78,15 if variant == 'smithy' else 20)],'#d6e5ec',1.9)
    roof(a,5,96,ridge,9 if variant == 'inn' else 14,upper,cap,snow,variant=='marshhut')
    if variant in {'inn','cottage','barn'}:
        a.poly([(21,upper+2),(36,upper-15),(53,upper+2),(52,upper+12),(22,upper+12)],tone(wall,12),INK)
        a.line([(19,upper+3),(36,upper-16),(54,upper+3)],tone(cap,26),2)
        arch(a,32,upper-4,9,14,lit,'#d9a572',True)
    dw = 23 if variant == 'barn' else 15
    dx = 53 if variant in {'cabin','cottage','inn'} else 38
    arch(a,dx,foot-21,dw,26, tone(wall,-22),'#c2946a')
    if variant == 'barn':
        a.line([(dx+1,foot-10),(dx+dw-1,foot+3)],tone(wall,32),1.6)
        a.line([(dx+dw-1,foot-10),(dx+1,foot+3)],tone(wall,32),1.6)
    for x in ((24,66) if dx == 38 else (24,39)):
        arch(a,x,upper+15,8,12,lit,'#f1be7f',True)
    if variant in {'cabin','inn','smithy','lakehut','marshhut'}:
        lantern(a,dx+dw+4,foot-22,.66)
    a.poly([(dx-3,body),(dx+dw+3,body),(dx+dw+6,body+4),(dx-5,body+4)], '#8a7772',INK)
    a.line([(dx-4,body+2),(dx+dw+4,body+2)],'#baaaa1',.8)


def tower(a, x, bot, w, rise, stone, cap, accent, kind='spire'):
    y = bot-rise
    masonry(a,x,y,w,rise,stone)
    a.poly([(x+w,y),(x+w+5,y-3),(x+w+5,bot-4),(x+w,bot)],tone(stone,-24),INK)
    for oy in (rise*.27,rise*.7):
        arch(a,x+w*.36,y+oy,w*.26,min(11,rise*.23),'#302938',accent,True)
    a.rect((x-2,y-1,x+w+3,y+4),tone(stone,15),INK)
    if kind == 'spire':
        roof(a,x-4,x+w+6,x+w*.44,max(2,y-30),y,cap,curved=True)
        a.line([(x+w*.44,max(0,y-32)),(x+w*.44,max(1,y-36))],accent,1.5)
    elif kind == 'wood':
        roof(a,x-4,x+w+6,x+w*.43,max(1,y-15),y,cap,True)
    else:
        for i in range(3):
            xx = x-2+(w+3)*i/3
            a.rect((xx,y-7,xx+w*.22,y+1),tone(stone,13),INK)


def rosette(a, x, y, r, fill, trim):
    a.ellipse((x-r,y-r,x+r,y+r),fill,trim,1.1)
    a.poly([(x,y-r*.8),(x+r*.62,y),(x,y+r*.8),(x-r*.62,y)],tone(fill,20),trim)
    for deg in range(0,360,45):
        ang = math.radians(deg)
        xx, yy = x+math.cos(ang)*r*.82,y+math.sin(ang)*r*.82
        a.ellipse((xx-.6,yy-.6,xx+.6,yy+.6),trim)


def fortress(a, mode, stone, cap, accent):
    dark = tone(stone,-20)
    if mode == 'tower':  # Snowy palisade watchtower from Elwin's second panel.
        for x, lean in [(22,11),(69,-10)]:
            a.poly([(x,92),(x+lean,42),(x+lean+7,42),(x+7,94)],stone,INK,1.3)
            a.line([(x+2,89),(x+lean+3,48)],tone(stone,28),1.5)
        a.line([(26,91),(65,47)],INK,4)
        a.line([(26,91),(65,47)],tone(stone,13),2)
        a.line([(34,50),(73,91)],tone(stone,-12),2.8)
        a.poly([(20,40),(71,40),(81,34),(81,47),(73,57),(20,57)],stone,INK)
        for x in range(23,73,7):
            a.line([(x,42),(x,55)],tone(stone,32),1.45)
        roof(a,13,86,45,10,40,cap,True)
        lantern(a,72,51,.76)
        for x in (17,65):
            a.facet(x,88,19,9,'#6c6570')
        return
    elegant = mode in {'shrine','hall','isle','court','palace','temple'}
    style = 'spire' if elegant or mode == 'citadel' else 'crenel'
    side_y = 46 if mode in {'palace','citadel','castellum'} else 56
    masonry(a,12,59,74,30,dark)
    if mode not in {'shrine','isle','hall'}:
        tower(a,9,86,16,86-side_y,stone,cap,accent,style)
        tower(a,76,87,13,90-side_y,dark,cap,accent,style)
    left,wide = (27,43) if elegant else (28,43)
    top = {'shrine':43,'hall':42,'isle':49,'court':44,'palace':41,'temple':47,
           'keep':34,'fort':43,'castellum':34,'citadel':35}[mode]
    masonry(a,left,top,wide,88-top,stone)
    a.poly([(left+wide,top),(left+wide+7,top-4),(left+wide+7,84),(left+wide,88)],dark,INK)
    if elegant:
        roof(a,left-7,left+wide+11,49,max(4,top-31),top+3,cap,mode=='shrine',True)
        if mode in {'palace','court','temple'}:
            roof(a,37,68,50,2,top-18,cap,False,True)
        rosette(a,49,top+11,6, tone(accent,-36), accent)
        for x in (33,62):
            arch(a,x,top+21,6,13,tone(accent,-20),accent,True)
    elif mode in {'castellum','citadel'}:
        roof(a,23,78,48,3,top+3,cap,False,mode=='citadel')
        rosette(a,49,top+13,7,tone(accent,-42),accent)
    else:
        a.rect((left-3,top-3,left+wide+3,top+4),tone(stone,13),INK)
        for x in (26,40,54,68):
            a.rect((x,top-10,x+7,top),tone(stone,18),INK)
        for x in (34,59):
            arch(a,x,top+13,6,12,'#332d39',accent,True)
    arch(a,42,65,16,24,'#302633',accent)
    for x in (34,64):
        if elegant:
            a.line([(x,top+16),(x,86)],tone(stone,32),1.3)
        lantern(a,x,72,.58)
    for i in range(3):
        y=88+3*i
        a.poly([(40-i*2,y),(60+i*2,y),(63+i*2,y+4),(37-i*2,y+4)],tone(stone,12-i*5),INK)
        a.line([(40-i,y+.7),(60+i,y+.7)],tone(stone,32),.65)
    if mode == 'isle':
        for x,y in [(8,79),(19,87),(72,84),(83,77)]:
            a.facet(x,y,11,9,'#708c72')


def gate(a, mode, stone, cap, accent):
    if mode == 'grotto':
        for x,y,w,h in [(3,53,32,36),(20,32,32,52),(37,15,33,53),(60,27,31,54),(73,55,25,36)]:
            a.facet(x,y,w,h,stone)
        a.poly([(27,88),(32,61),(43,45),(59,44),(72,62),(77,88),(57,94)], '#272437',INK,1.4)
        a.line([(28,87),(34,62),(44,46),(58,45),(68,57)],tone(stone,29),2)
        for x,y,w,h in [(18,56,12,33),(76,48,13,37),(86,68,9,21),(29,76,6,13)]:
            crystal(a,x,y,w,h,accent)
    else:
        for x in (16,68):
            a.facet(x,79,19,14,stone)
        a.ellipse((24,16,77,88),'#423957',accent,1.7)
        for k in range(6):
            a.arc((28+k*2,20+k*4,73-k*2,84-k*2),195+k*36,353+k*36,tone(cap,11*k),1.1)
        a.line([(50,24),(62,53),(49,76),(38,51),(50,24),(50,76)],'#c6b0d1',1.05)
        for deg in range(180,361,18):
            rad = math.radians(deg)
            x, y = 50+30*math.cos(rad),53+39*math.sin(rad)
            a.facet(x-6,y-4,11,9,stone)
        for x in (18,75):
            masonry(a,x,54,8,30,stone)
            crystal(a,x+4,40,8,16,accent)
        crystal(a,50,4,13,16,accent)
    a.ellipse((26,84,75,97),tone(stone,-14),INK)
    a.arc((29,84,72,95),10,173,tone(stone,29),1.15)


def ferry(a):
    a.poly([(7,70),(85,70),(98,83),(80,94),(12,94),(3,84)],'#855a43',INK,1.3)
    for y in (74,79,85,90):
        a.line([(8,y),(43,y-.5),(87,y)],'#543b38',1)
        a.line([(18,y+1),(64,y+1.2),(82,y+1)],'#b28a5e',.85)
    a.poly([(24,63),(90,62),(80,83),(39,84)],'#45353b',INK,1.35)
    a.poly([(24,63),(39,74),(76,73),(90,62),(72,58),(43,58)],'#b58759',INK)
    a.line([(32,66),(46,69),(73,68),(83,64)],'#d7ab73',1.35)
    a.line([(55,67),(54,15)],'#56413d',3)
    a.poly([(55,14),(67,25),(80,56),(59,52),(44,57)],'#ddd1ac',INK)
    a.poly([(55,14),(63,31),(61,50),(44,57)],'#a5b3aa')
    a.line([(56,28),(62,44),(69,51)],'#f3dfb8',1.25)
    a.poly([(55,13),(75,18),(65,23),(55,19)],'#a45857',INK)
    for x in (9,87):
        a.line([(x,82),(x,66)],'#493737',3)
        a.line([(x+1,80),(x+1,67)],'#bb996a',1)


def building(a, key):
    kind = key.split('_',1)[1]
    timbers = {
        'cabin':('#9a7153','#704b49','#eaaa59'), 'cottage':('#ba9972','#5b7470','#e8af64'),
        'barn':('#926355','#8e534f','#bc825c'), 'inn':('#7e6560','#485469','#e7a555'),
        'smithy':('#6e6069','#525569','#e49b54'), 'lakehut':('#a4835f','#547d75','#e1ad68'),
        'marshhut':('#70634c','#6d7853','#cab16b'),
    }
    if kind in timbers:
        timber(a,timbers[kind],kind,key.startswith('ch1'),kind in {'lakehut','marshhut'})
    elif kind == 'ferry':
        ferry(a)
    else:
        schemes = [None, ('#858697','#535b73','#e3b677'), ('#946761','#724751','#e0a577'),
                   ('#6a607a','#4e4864','#7ecbd2'), ('#6b8c82','#426f73','#d1b276'),
                   ('#7f8791','#526276','#c9a47c'), ('#9a6574','#773c57','#edbc85'),
                   ('#69775f','#455f53','#c2bc86'), ('#675774','#514063','#ba98c8')]
        draw = gate if kind in {'portal','grotto'} else fortress
        draw(a,kind,*schemes[int(key[2])])


def prop(a, key):
    if key in {'pine','snowy_pine1','snowy_pine2'}:
        boughs(a,key != 'pine',-8 if key == 'snowy_pine2' else 2)
    elif key in {'birch','palm_tree','willow'}:
        birch, palm = key == 'birch', key == 'palm_tree'
        trunk = '#c9b9a4' if birch else '#8b6951'
        a.poly([(38,97),(44,84),(45,64),(48,37),(55,26),(59,31),(55,59),
                (56,85),(63,97),(53,95),(48,99)],trunk,INK,1.35)
        a.line([(45,95),(48,76),(49,54),(54,33)],tone(trunk,30),1.4)
        for j in range(7):
            y=49+j*6
            a.line([(51-(j%2)*3,y),(55-j*.2,y+1)],tone(trunk,-45),1)
        if palm:
            for dx, dy in [(-45,7),(-47,31),(-18,31),(10,22),(42,24),(42,3),(20,-18),(-18,-16)]:
                x,y=54+dx,27+dy
                a.poly([(54,29),(54+dx*.45,19+dy*.37),(x,y),(x-dx*.16,y+5),
                        (54+dx*.48,32+dy*.48)],'#587963',INK)
                a.line([(54,29),(54+dx*.45,24+dy*.37),(x,y)],'#8aa777',1.1)
            for x,y in [(48,29),(53,35),(59,30)]:
                a.ellipse((x-3,y-4,x+4,y+4),'#9a7449',INK)
        else:
            green = '#78965e' if birch else '#5f8b68'
            for x,y,w,h in [(50,29,74,44),(72,40,51,43),(27,37,49,43),(54,18,50,34),(36,29,50,34),(65,24,56,38)]:
                points=[]
                for k in range(24):
                    t=k*math.tau/24
                    r=a.r.uniform(.84,1.08)
                    points.append((x+math.cos(t)*w*.5*r,y+math.sin(t)*h*.5*r))
                a.poly(points, tone(green,a.r.randint(-16,14)),INK,.8)
                for _ in range(17):
                    ux,uy=x+a.r.uniform(-.29,.28)*w,y+a.r.uniform(-.29,.28)*h
                    a.line([(ux-1,uy),(ux+2,uy-1),(ux+4,uy)],tone(green,a.r.choice([-18,18,26])),.72)
            if not birch:
                for x,y in [(13,43),(21,48),(28,43),(66,49),(73,46),(84,43),(91,37)]:
                    a.poly([(x-4,y-7),(x+2,y-3),(x+2,y+15),(x-2,y+23),(x-1,y+12)],green,INK)
                    a.line([(x-1,y),(x,y+10),(x-2,y+18)],tone(green,25),.83)
    elif key == 'street_lamp':
        a.poly([(15,98),(23,90),(24,9),(29,4),(35,10),(35,88),(48,98)],'#5e4943',INK)
        a.line([(26,88),(27,11),(32,8)],'#a78669',1.7)
        a.line([(30,17),(61,11),(75,15),(77,23)],INK,3.2)
        a.line([(33,16),(61,12),(74,16)],'#b28a69',1.1)
        lantern(a,76,26,2.6)
    elif key == 'windmill':
        masonry(a,29,58,44,34,'#9d8571')
        a.poly([(29,89),(34,39),(64,39),(73,89),(59,95),(36,95)],'#ad9479',INK)
        a.poly([(57,41),(64,39),(73,89),(59,95)],'#78655e',INK)
        roof(a,26,72,48,19,42,'#795858')
        arch(a,42,72,12,22,'#62494b','#bc9c79')
        for deg in (38,128,218,308):
            t=math.radians(deg)
            def pt(r,d):
                return 49+math.cos(t)*r-math.sin(t)*d,48+math.sin(t)*r+math.cos(t)*d
            a.line([pt(0,0),pt(55,0)],INK,2.4)
            a.poly([pt(17,0),pt(54,0),pt(55,9),pt(19,12)],'#d9c6a0',INK)
            for r in (25,32,39,46):
                a.line([pt(r,1),pt(r,10)],'#947d67',.8)
        a.ellipse((45,44,53,52),'#ae8869',INK)
    elif key == 'petals':
        for _ in range(17):
            x,y = a.r.uniform(4,93),a.r.uniform(6,94)
            r=a.r.uniform(1.8,4.2)
            shade=a.r.choice(['#e2a4a1','#f0bcb5','#d58987','#ead19d'])
            a.poly([(x-r,y),(x-r*.4,y-r*.85),(x+r,y-r*.5),(x+r*.6,y+r*.52),
                    (x-r*.16,y+r*.8)],shade)
            a.line([(x-r*.67,y),(x+r*.32,y-r*.48)],tone(shade,25),.65)
    else:
        raise ValueError(key)


def atlas_box(tile_id, columns, cell):
    y, x = divmod(tile_id-1, columns)
    return x*cell, y*cell, (x+1)*cell, (y+1)*cell


def render_assets(manifest):
    grain = paper_grain()
    with Image.open(LEGACY / 'tilesheet.png') as old:
        atlas = Image.new('RGBA', tuple(n*SCALE for n in old.size))
    for name, tile_id in manifest['tiles'].items():
        cell = manifest['tileSize']*SCALE
        atlas.paste(floor_tile(name,tile_id,grain,cell), atlas_box(tile_id,manifest['columns'],cell))
    yield 'tilesheet.webp', atlas
    for directory, draw in [('buildings',building), ('props',prop)]:
        for old_path in sorted((LEGACY / directory).glob('*.png')):
            with Image.open(old_path) as old:
                box = tuple(n*SCALE for n in old.convert('RGBA').getchannel('A').getbbox())
                canvas = Image.new('RGBA', tuple(n*SCALE for n in old.size))
            a = Art(old_path.stem)
            draw(a,old_path.stem)
            art = a.finish((300,300),grain)
            # Retain the normalized transparent margins and footprint in the
            # complete sprite; don't pack sprites to their visible bounds.
            crop = art.crop(art.getchannel('A').getbbox())
            canvas.paste(crop.resize((box[2]-box[0],box[3]-box[1]),LANCZOS),box[:2])
            yield f'{directory}/{old_path.stem}.webp', canvas


def decode(path):
    with Image.open(path) as im:
        if im.format != 'WEBP':
            raise ValueError(f'Not WebP: {path}')
        return im.convert('RGBA')


def verify(manifest, world, images):
    buildings = read('buildings_meta.json')
    for directory, keys, count in [('buildings',buildings,21),('props',{p['key'] for p in world['props']},9)]:
        found = {p.stem for p in (OUTPUT / directory).glob('*.webp')}
        if found != set(keys) or len(found) != count:
            raise ValueError(f'{directory}: unexpected or missing IDs: {found ^ set(keys)}')
        for key in keys:
            art = images[f'{directory}/{key}.webp']
            with Image.open(LEGACY / directory / f'{key}.png') as old:
                old_box = old.convert('RGBA').getchannel('A').getbbox()
                expected = (keys[key]['w'],keys[key]['h']) if directory == 'buildings' else old.size
            alpha = art.getchannel('A')
            if (art.size != tuple(n*SCALE for n in expected)
                    or alpha.getbbox() != tuple(n*SCALE for n in old_box)
                    or alpha.getextrema() != (0,255)):
                raise ValueError(f'Dimensions or alpha bounds differ: {directory}/{key}')
    if set(buildings) != {lm['key'] for lm in world['landmarks']}:
        raise ValueError('Landmark keys differ from building metadata')
    atlas = images['tilesheet.webp']
    columns, tile = manifest['columns'], manifest['tileSize']
    ids = set(manifest['tiles'].values())
    used = {i for raw in world['data'] for i in (raw if isinstance(raw,list) else [raw]) if i}
    frames = {int(i)+n for i,v in world['animated'].items() for n in range(v['l'])}
    if not (used | frames | set(world['high'])) <= ids:
        raise ValueError('Some map IDs are not covered by the atlas')
    with Image.open(LEGACY / 'tilesheet.png') as old:
        if atlas.size != tuple(n*SCALE for n in old.size):
            raise ValueError('Atlas dimensions differ from legacy dimensions x4')
        old_a = old.convert('RGBA').getchannel('A')
        for i in range(1, old.width//tile * (old.height//tile)+1):
            alpha = atlas.crop(atlas_box(i,columns,tile*SCALE)).getchannel('A').getextrema()
            if alpha != old_a.crop(atlas_box(i,columns,tile)).getextrema():
                raise ValueError(f'Atlas slot {i} changed alpha class')


def preview(path, manifest, world, images):
    # Sample real map cells and position objects with the same destination
    # geometry and ordering as the game. This is an asset preview, not a game capture.
    centers = [(29,106),(81,109),(155,108),(140,64),(102,61),
               (12,62),(20,11),(104,18),(172,11)]
    tile_px, cw, ch, gap = 26, 16, 10, 14
    w,h = cw*tile_px,ch*tile_px
    board = Image.new('RGB', (3*w+4*gap, 3*(h+28)+4*gap+46), '#23232f')
    draw = ImageDraw.Draw(board)
    draw.text((gap,16),'SNSHERO / QUEST     ENVIRONMENT ATLAS IN CONTEXT',fill='#f4d8a9',font_size=22)
    cols, cell = manifest['columns'],manifest['tileSize']*SCALE
    tiles = {i: images['tilesheet.webp'].crop(atlas_box(i,cols,cell)).resize((tile_px,tile_px),LANCZOS)
             for i in manifest['tiles'].values()}
    for region, (cx,cy) in zip(world['regions'],centers):
        ox,oy=cx-cw//2,cy-ch//2
        scene = Image.new('RGBA',(w,h),'#302c3f')
        queue,high=[],[]
        for y in range(ch):
            for x in range(cw):
                raw = world['data'][(y+oy)*world['width']+x+ox]
                for gid in raw if isinstance(raw,list) else [raw]:
                    if gid in world['high']:
                        high.append((gid,x,y))
                    elif gid:
                        scene.alpha_composite(tiles[gid],(x*tile_px,y*tile_px))
        for lm in world['landmarks']:
            queue.append((lm['y']+lm['hTiles']*.72,images[f"buildings/{lm['key']}.webp"],
                          lm['x'],lm['y'],lm['wTiles'],lm['hTiles']))
        for pr in world['props']:
            key,s=pr['key'],pr['scaleTiles']
            x,y=pr['x'],pr['y']
            ground=key=='petals'
            queue.append((-1 if ground else y+.6,images[f'props/{key}.webp'],
                          x-s/2+(0 if ground else .5),y-s/2 if ground else y-s+1,s,s))
        for _, im, x,y,dw,dh in sorted(queue,key=lambda item:item[0]):
            if x+dw <= ox or x >= ox+cw or y+dh <= oy or y >= oy+ch:
                continue
            scene.alpha_composite(im.resize((round(dw*tile_px),round(dh*tile_px)),LANCZOS),
                                  (round((x-ox)*tile_px),round((y-oy)*tile_px)))
        for gid,x,y in high:
            scene.alpha_composite(tiles[gid],(x*tile_px,y*tile_px))
        row,col=divmod(region['id'],3)
        sx,sy=gap+col*(w+gap),46+gap+row*(h+28+gap)
        board.paste(scene,(sx,sy))
        draw.text((sx+4,sy+h+6),f"{region['id']:02d}   {region['nameEn']}",fill='#e3d1bf',font_size=15)
    board.save(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='verify existing WebPs without rewriting them')
    parser.add_argument('--preview', type=Path, help='write a PNG of all nine regions using the new art')
    args = parser.parse_args()
    manifest, world = read('tileset_manifest.json'),read('snshero_world.json')
    if not args.check:
        for name, im in render_assets(manifest):
            path = OUTPUT / name
            path.parent.mkdir(parents=True, exist_ok=True)
            im.save(path,lossless=True,method=6)
    images = {'tilesheet.webp':decode(OUTPUT / 'tilesheet.webp')}
    for directory in ('buildings','props'):
        images.update({f'{directory}/{p.name}':decode(p) for p in (OUTPUT / directory).glob('*.webp')})
    verify(manifest,world,images)
    if args.preview:
        preview(args.preview,manifest,world,images)
    print(f'Verified {len(manifest["tiles"])} atlas IDs, 21 buildings and 9 props.')


if __name__ == '__main__':
    main()
