#!/usr/bin/env python3
"""Offline artwork; requires Node.js + Pillow + Noto Sans CJK JP (Bold).
Run from any directory: python3 tools/ogp/make-social.py"""
from pathlib import Path
import math
import os
import random
import subprocess

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parent.parent / 'public'
FONT = os.environ.get('ICE_SOCIAL_FONT', '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc')
S = 2
LANCZOS = Image.Resampling.LANCZOS
BICUBIC = Image.Resampling.BICUBIC
NAVY = '#153650'
CREAM = '#fffced'
YELLOW = '#ffca3d'

def font(size):
    return ImageFont.truetype(FONT, size*S)

def box(coords):
    return tuple(round(S*c) for c in coords)

def native(layer, w, h):
    data = subprocess.check_output(['node', str(HERE/'render-cover.mjs'), layer])
    return Image.frombytes('RGBA', (w*S, h*S), data)

def instance(img, layer, at, max_size, turn=0, edge=3):
    patch = native(layer, *((620, 510) if layer == 'rider' else (240, 240)))
    patch = patch.crop(patch.getbbox())
    patch.thumbnail(box(max_size), LANCZOS)
    if turn:
        patch = patch.rotate(turn, BICUBIC, expand=True)
    tmp = Image.new('RGBA', tuple(d+(edge*4+10)*S for d in patch.size))
    e = (edge*2+5)*S
    tmp.alpha_composite(patch, (e,e))
    mask = tmp.getchannel('A')
    ink = Image.new('RGBA', tmp.size, '#16425b')
    ink.putalpha(mask.filter(ImageFilter.MaxFilter(edge*2*S+1)))
    ink.alpha_composite(tmp)
    left, top = (round(v*S-n/2) for v,n in zip(at, ink.size))
    img.alpha_composite(ink, (left, top))

def streak(canvas, coords, color, width):
    canvas.line([box(p) for p in coords], fill=color, width=round(width*S))

def outline_text(layer, xy, value, size, spacing, face):
    # Draw each pass on the full line so tight-set adjacent outlines join.
    draw = ImageDraw.Draw(layer)
    f = font(size)
    x,y = box(xy)
    chars = [(x+i*round((size+spacing)*S), ch) for i,ch in enumerate(value)]
    for dy, stroke, ink, fill in [(12, 13, '#14364f', '#14364f'),(-2, 12, '#14364f', '#14364f'),(0, 3, face, face)]:
        for xx,ch in chars:
            draw.text((xx,y+dy*S), ch, anchor='lt', font=f, fill=fill, stroke_width=stroke*S, stroke_fill=ink)

def cover():
    img = native('street',1200,630)
    img = ImageEnhance.Color(img.convert('RGB')).enhance(.93).convert('RGBA')
    blend = Image.new('RGBA', img.size, '#bff3f8')
    alpha = Image.new('L', img.size, 0)
    # An airy color wash leaves storefronts readable but reserves a calm reading field.
    alpha.putdata(bytes(int(171*max(0, 1-(x/(720*S))**1.62)) for x in range(1200*S))*(630*S))
    blend.putalpha(alpha)
    img.alpha_composite(blend)
    marks = Image.new('RGBA', img.size)
    d = ImageDraw.Draw(marks)
    d.ellipse(box((653,424,1149,572)),fill=(22,95,140,116))
    marks=marks.filter(ImageFilter.GaussianBlur(31*S))
    img.alpha_composite(marks)
    marks = Image.new('RGBA', img.size)
    d=ImageDraw.Draw(marks)
    for p,c in [
        ([(541,548),(672,517),(627,535),(423,598)],'#d8f9ff'),
        ([(669,465),(806,424),(833,425),(711,468),(600,481)],'#e9fbff'),
        ([(914,571),(1139,497),(1200,484),(1200,512),(1028,556)],'#e7faff'),
        ([(873,508),(1084,434),(1160,429),(1127,444),(987,499)],'#aeeef8'),
        ([(872,123),(1081,38),(1163,28),(1138,44)],'#d0f6ff'),
        ([(1041,225),(1161,186),(1200,181),(1200,193)],'#e4faff')
    ]:
        d.polygon([box(point) for point in p],fill=c)
    for coords in [[(390,567),(608,501)],[(624,569),(699,549)],[(1135,282),(1182,268)],[(1000,567),(1152,524)],[(1066,147),(1106,134)]]:
        streak(d,coords,'#ecffff',2)
    img.alpha_composite(marks)
    instance(img,'cone-b',(1059,85),(108,100),-9,2)
    instance(img,'rider',(900,340),(485,396),15,3)
    instance(img,'cone-a',(665,503),(145,132),-16,2)

    # Scattered ice chips in the foreground, kept away from the title strokes.
    marks = Image.new('RGBA', img.size)
    d=ImageDraw.Draw(marks)
    rng=random.Random(21)
    for cx,cy,sx,sy,n in [(757,483,161,56,26),(1064,127,100,73,16),(1093,462,106,39,11),(70,516,28,74,9)]:
        for _ in range(n):
            x,y=cx+rng.uniform(-sx,sx),cy+rng.uniform(-sy,sy)
            size=rng.uniform(2,9)
            d.polygon([box((x-size,y+size/4)),box((x+size*.75,y-size*.8)),box((x+size*.53,y+size*.48))],
                      fill=rng.choice(['#f5fdff','#c9f7fd','#8dd9ef','#fff0b5']))
    for x,y,z in [(634,398,13),(1144,357,14),(996,84,10),(590,498,14),(1137,175,9),(635,143,11),(86,526,10)]:
        d.polygon([box((x-z,y)),box((x-2,y-2)),box((x,y-z)),box((x+2,y-2)),box((x+z,y)),box((x+2,y+2)),box((x,y+z)),box((x-2,y+2))], fill='#fffdf0')
    img.alpha_composite(marks)

    lockup=Image.new('RGBA',(640*S,505*S))
    d=ImageDraw.Draw(lockup)
    d.rounded_rectangle(box((48,48,339,94)),radius=10*S,fill=NAVY)
    d.polygon([box(p) for p in [(67,70),(72,65),(77,70),(72,75)]],fill=YELLOW)
    d.text(box((91,70)),'雪坂商店街 • 雪まつり',font=font(23),anchor='lm',fill=CREAM)
    outline_text(lockup,(46,123),'スベって',118,-7,CREAM)
    outline_text(lockup,(42,265),'コロんで',139,-11,YELLOW)
    d.rounded_rectangle(box((47,421,389,474)),radius=9*S,fill=CREAM)
    d.rounded_rectangle(box((47,421,54,474)),radius=3*S,fill='#fb5d37')
    d.text(box((71,449)),'転んでからが、本番だ。',font=font(28),anchor='lm',fill=NAVY)
    img.alpha_composite(lockup.rotate(5,BICUBIC,expand=True),box((25,35)))
    img.convert('RGB').resize((1200,630),LANCZOS).save(PUBLIC/'ogp.png',optimize=True)

def favicon():
    # Deliberately simplify to the yellow knit cap and teal scarf silhouette.
    # 8x supersampling keeps the hand-drawn icon crisp down to browser-tab size.
    n=128*8
    im=Image.new('RGBA',(n,n)); d=ImageDraw.Draw(im)
    def f(v): return int(v*8)
    def bounds(args): return tuple(f(v) for v in args)
    def rect(args,r,color): d.rounded_rectangle(bounds(args),radius=f(r),fill=color)
    def oval(args,color): d.ellipse(bounds(args),fill=color)
    def poly(args,color): d.polygon([bounds(p) for p in args],fill=color)
    rect((1,1,127,127),31,'#102f48')
    rect((6,6,122,122),27,'#228cba')
    rect((10,10,118,118),24,'#b8f4fa')
    poly([(10,95),(47,60),(116,60),(116,99),(105,117),(29,117)],'#72d9e9')
    oval((52,101,109,111),'#3195b7')
    rect((53,88,108,107),9,'#273a55')
    rect((56,87,105,103),8,'#fc4f47')
    oval((51,40,108,94),NAVY)
    oval((55,45,103,94),'#ec8a62')
    oval((58,44,104,87),'#ffd29c')
    oval((63,60,72,73),NAVY)
    oval((84,60,93,73),NAVY)
    oval((68,61,71,65),CREAM)
    oval((89,61,92,65),CREAM)
    oval((59,74,69,79),'#f37f71')
    oval((90,73,100,78),'#f37f71')
    oval((52,21,103,60),NAVY)
    oval((56,22,100,58),'#fb9b25')
    oval((57,23,96,52),'#ffbe2c')
    oval((70,14,89,33),NAVY)
    oval((73,13,87,28),CREAM)
    rect((46,45,109,60),6,NAVY)
    rect((49,44,106,56),4,YELLOW)
    poly([(54,47),(62,46),(64,54),(56,55)],'#ffe998')
    poly([(66,46),(74,45),(76,54),(68,54)],'#ffe998')
    poly([(80,46),(88,45),(90,54),(82,54)],'#ffe998')
    # One readable scarf stripe survives nearest 16px reduction.
    poly([(63,77),(57,99),(19,98),(13,87),(25,75),(44,80)],NAVY)
    poly([(54,83),(54,95),(21,94),(17,87),(27,79),(43,84)],'#07a9b7')
    poly([(25,79),(32,81),(28,94),(21,93),(18,88)],'#aef7ec')
    poly([(33,82),(38,83),(35,94),(30,94)],'#69e3dd')
    rect((51,77,107,95),7,NAVY)
    rect((54,79,105,91),5,'#008393')
    rect((55,79,103,85),3,'#33d0d0')
    im.resize((180,180), LANCZOS).save(PUBLIC/'favicon.png',optimize=True)
    im.resize((64,64), LANCZOS).save(PUBLIC/'favicon.ico',sizes=[(16,16),(32,32),(48,48),(64,64)])

if __name__=='__main__':
    cover()
    favicon()
