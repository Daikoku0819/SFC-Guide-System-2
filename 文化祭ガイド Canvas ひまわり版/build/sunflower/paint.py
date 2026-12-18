#!/usr/bin/env python3
"""The sunflower mode's hero painting (ひまわりモード, design 2: the pale blue-green ground).

Drawn for this guide from nothing but brush strokes, after the motifs of Vincent van Gogh's "Sunflowers" of 1888
(the versions on a blue-green ground): a turquoise wall laid in short hatched strokes, an ochre table, a yellow
pot with a blue line round it, and sunflowers in chrome yellow and orange, open, double, turned away and gone to
seed. Nothing is traced or copied from a photograph of a painting: every stroke is placed by the code below.

Everything is in the hero frame's own measure, 480 x 440 (the starry mode's frame), and written as SVG beside this
file; raster.js turns them into WebP for phones (img/sunflower/).
  ground.svg   the wall and the table, 640 x 440: the frame's middle 480 and 80 more at each side
  vase.svg     the pot, the stems and the leaves (transparent; the frame)
  head-N.svg   each flower head in its own square (transparent), placed by theme-sunflower.css (HEADS below)
  card.svg     a calm piece of the wall for the cards' squares and the top bar (no flowers)
usage: python3 build/sunflower/paint.py   (then node build/sunflower/raster.js APPDIR)
"""
import math
import os
import random

HERE = os.path.dirname(os.path.abspath(__file__))
W, H = 480, 440
TABLE_Y = 352

# the wall: the blue-green of the 1888 pictures, kept light
WALL = ['#8fcdc3', '#9dd5cb', '#a8dbd1', '#86c6c0', '#b4e0d6', '#7dbcb7', '#c0e6dc', '#93d0cc', '#a1d2c3', '#7ab8b0']
WALL_DEEP = ['#6aa9a6', '#5f9f9e', '#74b3a8']
TABLE = ['#e9a63c', '#f1ba4c', '#dc922e', '#f4c65c', '#cd7f27', '#e8ad48', '#d8a03c']
YELLOW = ['#f6c21a', '#f8d24a', '#f0b414', '#fbd95e', '#eeaa12', '#f4c83a']
ORANGE = ['#e99a1c', '#e2861a', '#d97514', '#efa62a']
DISC = ['#b8661c', '#a5581a', '#c5741f', '#8f4b16', '#9c6a1e']
SEED = ['#6b3a12', '#7d4514', '#5a3210', '#8b5a1a']
GREEN = ['#6f8a2a', '#88a23a', '#7d9a30', '#5f7a22', '#9aae46']
BLUE_LINE = ['#3a7fa2', '#2f6f95', '#4a8fae']
OLIVE_DARK = ['#3f4f14', '#4a5a18', '#35440f', '#56661c']   # the dark olive accents: sepals, the shade of stems and leaves

# the flower heads: centre x, y, radius, kind, turn (degrees), seed
HEADS = [
    (338, 98, 50, 'open', 8, 11),
    (414, 168, 40, 'double', -12, 12),
    (282, 196, 40, 'open', -20, 13),
    (366, 214, 42, 'seed', 0, 14),
    (420, 62, 30, 'side', 30, 15),
    (214, 262, 31, 'droop', 40, 16),
    (432, 262, 32, 'open', 14, 17),
    (300, 246, 27, 'double', 6, 18),
    (360, 22, 23, 'bud', -8, 19),
    (462, 112, 22, 'side', -40, 20),
]
VASE_CX, VASE_TOP = 306, 276


def r(n):
    return round(n, 1)


def stroke(x, y, ang, ln, w, col, op=0.92, bend=0.0):
    """one brush stroke: a short curve from (x, y) along ang, with a paler ridge along it (the paint's thickness)"""
    a = math.radians(ang)
    dx, dy = math.cos(a) * ln / 2, math.sin(a) * ln / 2
    x1, y1, x2, y2 = x - dx, y - dy, x + dx, y + dy
    cx, cy = x - math.sin(a) * bend, y + math.cos(a) * bend
    d = 'M%s %sQ%s %s %s %s' % (r(x1), r(y1), r(cx), r(cy), r(x2), r(y2))
    out = '<path d="%s" stroke="%s" stroke-width="%s" stroke-opacity="%s"/>' % (d, col, r(w), op)
    if w > 2.6 and random.random() < 0.55:
        ox, oy = -math.sin(a) * w * .22, math.cos(a) * w * .22
        d2 = 'M%s %sQ%s %s %s %s' % (r(x1 + ox), r(y1 + oy), r(cx + ox), r(cy + oy), r(x2 + ox - dx * .3), r(y2 + oy - dy * .3))
        out += '<path d="%s" stroke="#ffffff" stroke-width="%s" stroke-opacity="%s"/>' % (d2, r(w * .28), round(random.uniform(.12, .26), 2))
    return out


def dab(x, y, ang, ln, w, col, light='#fff4c2', dark='#7a4208', op=.95, bend=0.0, lo=1.0):
    """a thick dab of paint standing off the canvas: its shadow a little down and right, the paint, and a ridge of light
    along its upper edge (the impasto the brush leaves)"""
    a = math.radians(ang)
    dx, dy = math.cos(a) * ln / 2, math.sin(a) * ln / 2
    cx, cy = x - math.sin(a) * bend, y + math.cos(a) * bend
    def path(ox, oy, k=1.0):
        return 'M%s %sQ%s %s %s %s' % (r(x - dx * k + ox), r(y - dy * k + oy), r(cx + ox), r(cy + oy), r(x + dx * k + ox), r(y + dy * k + oy))
    sh = w * .18
    out = '<path d="%s" stroke="%s" stroke-width="%s" stroke-opacity=".32"/>' % (path(sh * .6, sh), dark, r(w * 1.08))
    out += '<path d="%s" stroke="%s" stroke-width="%s" stroke-opacity="%s"/>' % (path(0, 0), col, r(w), op)
    nx, ny = math.sin(a) * w * .24, -math.cos(a) * w * .24
    if ny > 0:
        nx, ny = -nx, -ny
    out += '<path d="%s" stroke="%s" stroke-width="%s" stroke-opacity="%s"/>' % (path(nx, ny, .7), light, r(max(.6, w * .26)), round(random.uniform(.35, .6) * lo, 2))
    return out


def svg(body, vb='0 0 %d %d' % (W, H), w=W, h=H, defs=''):
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="%s" width="%s" height="%s">%s'
            '<g fill="none" stroke-linecap="round" stroke-linejoin="round">%s</g></svg>') % (vb, w, h, defs, body)


def ground(table=True, seed=1, w=W, h=H):
    random.seed(seed)
    out = ['<rect width="%d" height="%d" fill="#97d1c7" stroke="none"/>' % (w, h)]
    # the wall: patches of short hatched strokes, each patch at its own slant, as in the 1888 grounds
    top = TABLE_Y if table else h
    for py in range(-10, top + 20, 22):
        for px in range(-10, w + 20, 26):
            base = random.choice([58, -58, 64, -50, 72, -66])
            for _ in range(12):
                x, y = px + random.uniform(0, 28), py + random.uniform(0, 24)
                if y > top + 6:
                    continue
                out.append(stroke(x, y, base + random.uniform(-12, 12), random.uniform(11, 20), random.uniform(3.6, 6.2),
                                  random.choice(WALL if random.random() > .08 else WALL_DEEP), round(random.uniform(.78, .95), 2),
                                  random.uniform(-2, 2)))
    random.seed(seed + 100)
    for _ in range(int(w * top / 2400)):
        x, y = random.uniform(0, w), random.uniform(0, top - 4)
        out.append(dab(x, y, random.choice([58, -58, 64, -50]) + random.uniform(-10, 10), random.uniform(14, 24), random.uniform(4.5, 6.5),
                       random.choice(WALL), '#e2f5ef', '#3f7f7a', .9, random.uniform(-2, 2), .45))
    if table:
        # the table's edge: a long line of the blue, then the ochre table in long level strokes
        out.append('<rect y="%d" width="%d" height="%d" fill="#e0a03c" stroke="none"/>' % (TABLE_Y, w, h - TABLE_Y))
        for y in range(TABLE_Y - 2, h + 12, 6):
            for x in range(-20, w + 20, 34):
                out.append(stroke(x + random.uniform(0, 30), y + random.uniform(-2, 2), random.uniform(-6, 6), random.uniform(26, 44),
                                  random.uniform(5, 8), random.choice(TABLE), .94, random.uniform(-2, 2)))
        for x in range(-10, w + 10, 30):
            out.append(stroke(x + 15, TABLE_Y - 2 + random.uniform(-1, 1), random.uniform(-2, 2), 40, 3.2, random.choice(BLUE_LINE), .9))
    return '\n'.join(out)


def vase():
    random.seed(5)
    out = []
    cx = VASE_CX
    # the stems: from the pot's mouth to each head, a little bowed, olive green; leaves on a few
    for (hx, hy, hr, kind, turn, s) in HEADS:
        sx = cx + (hx - cx) * .18 + random.uniform(-6, 6)
        sy = VASE_TOP + 2
        mx, my = (sx + hx) / 2 + random.uniform(-16, 16), (sy + hy) / 2 + random.uniform(-6, 10)
        if kind == 'droop':
            mx, my = hx + 30, hy - 30
        col = random.choice(GREEN)
        out.append('<path d="M%s %sQ%s %s %s %s" stroke="%s" stroke-width="5"/>' % (r(sx), r(sy), r(mx), r(my), r(hx), r(hy), col))
        out.append('<path d="M%s %sQ%s %s %s %s" stroke="%s" stroke-width="1.8" stroke-opacity=".75"/>' % (r(sx - 1.8), r(sy), r(mx - 1.8), r(my), r(hx - 1.8), r(hy), random.choice(OLIVE_DARK)))
        out.append('<path d="M%s %sQ%s %s %s %s" stroke="#c4d27a" stroke-width="1.4" stroke-opacity=".5"/>' % (r(sx + 1), r(sy), r(mx + 1), r(my), r(hx + 1), r(hy), ))
        for _ in range(2 if random.random() < .5 else 1):
            t = random.uniform(.35, .6)
            lx = (1 - t) ** 2 * sx + 2 * (1 - t) * t * mx + t * t * hx
            ly = (1 - t) ** 2 * sy + 2 * (1 - t) * t * my + t * t * hy
            side = random.choice([-1, 1])
            ang = math.degrees(math.atan2(hy - sy, hx - sx)) + side * random.uniform(50, 80)
            out.append(leaf(lx, ly, ang, random.uniform(26, 36)))
    # the pot: yellow above, ochre below, a blue line between and round it
    pot = ('M%d %dC%d %d %d %d %d %dC%d %d %d %d %d %dL%d %dC%d %d %d %d %d %dC%d %d %d %d %d %dZ' % (
        cx - 32, VASE_TOP, cx - 30, VASE_TOP + 14, cx - 52, VASE_TOP + 26, cx - 50, VASE_TOP + 46,
        cx - 50, VASE_TOP + 62, cx - 42, VASE_TOP + 72, cx - 38, VASE_TOP + 78, cx + 38, VASE_TOP + 78,
        cx + 42, VASE_TOP + 72, cx + 50, VASE_TOP + 62, cx + 50, VASE_TOP + 46, cx + 52, VASE_TOP + 26, cx + 30, VASE_TOP + 14,
        cx + 32, VASE_TOP))
    body = ['<path d="%s" fill="#eeb83a" stroke="none"/>' % pot]
    for y in range(VASE_TOP - 2, VASE_TOP + 82, 4):
        upper = y < VASE_TOP + 40
        cols = ['#f6cf48', '#f3c23a', '#fbdc6a', '#eeb52c'] if upper else ['#e39a2e', '#d4861f', '#eaa63c', '#c97a22']
        for x in range(cx - 56, cx + 56, 16):
            out_x = x + random.uniform(0, 14)
            curve = (out_x - cx) / 55
            body.append(stroke(out_x, y + curve * curve * 4, curve * 14 + random.uniform(-5, 5), random.uniform(14, 22), random.uniform(4, 6),
                               random.choice(cols), .95))
    random.seed(55)
    for _ in range(70):
        y = random.uniform(VASE_TOP + 2, VASE_TOP + 78)
        x = cx + random.uniform(-50, 50)
        upper = y < VASE_TOP + 40
        col = random.choice((['#fbe27a', '#fff0a8', '#e8a23a', '#f3c23a', '#fbe27a', '#a8d6ca'] if upper else ['#c97a22', '#e39a2e', '#b86a1c', '#f0b44a', '#c97a22', '#7fb8ad']))
        body.append(dab(x, y, (x - cx) / 55 * 14 + random.uniform(-25, 25), random.uniform(6, 11), random.uniform(2.8, 4.2),
                        col, '#fff6d0', '#7a4208', .85))
    # the shade on the right
    body.append('<path d="M%d %dC%d %d %d %d %d %d" stroke="#b86a1c" stroke-width="7" stroke-opacity=".45"/>' % (
        cx + 40, VASE_TOP + 30, cx + 50, VASE_TOP + 46, cx + 46, VASE_TOP + 66, cx + 34, VASE_TOP + 78))
    clip = '<clipPath id="pot"><path d="%s"/></clipPath>' % pot
    out.append('<g clip-path="url(#pot)">%s</g>' % ''.join(body))
    # the blue line round the middle, and the pot's outline in the blue
    out.append('<path d="M%d %dC%d %d %d %d %d %d" stroke="#2f6f95" stroke-width="3.4"/>' % (
        cx - 49, VASE_TOP + 40, cx - 20, VASE_TOP + 46, cx + 20, VASE_TOP + 46, cx + 49, VASE_TOP + 40))
    out.append('<path d="%s" stroke="#3a7fa2" stroke-width="2.6" stroke-opacity=".85"/>' % pot)
    out.append('<ellipse cx="%d" cy="%d" rx="32" ry="5" fill="#c97a22" stroke="#3a7fa2" stroke-width="2"/>' % (cx, VASE_TOP))
    # the pot's shadow on the table
    out.insert(0, '<ellipse cx="%d" cy="%d" rx="58" ry="7" fill="#b9762a" fill-opacity=".45" stroke="none"/>' % (cx + 10, VASE_TOP + 79))
    return '\n'.join(out), '<defs>%s</defs>' % clip


def leaf(x, y, ang, ln):
    a = math.radians(ang)
    tx, ty = x + math.cos(a) * ln, y + math.sin(a) * ln
    nx, ny = -math.sin(a) * ln * .32, math.cos(a) * ln * .32
    mx, my = (x + tx) / 2, (y + ty) / 2
    d = 'M%s %sQ%s %s %s %sQ%s %s %s %sZ' % (r(x), r(y), r(mx + nx), r(my + ny), r(tx), r(ty), r(mx - nx), r(my - ny), r(x), r(y))
    return ('<path d="%s" fill="%s" stroke="#4f6a1c" stroke-width="1.2"/>' % (d, random.choice(GREEN)) +
            '<path d="M%s %sQ%s %s %s %sZ" fill="%s" fill-opacity=".55" stroke="none"/>' % (r(x), r(y), r(mx - nx), r(my - ny), r(tx), r(ty), random.choice(OLIVE_DARK)) +
            '<path d="M%s %sL%s %s" stroke="#4f6a1c" stroke-width="1.2" stroke-opacity=".8"/>' % (r(x), r(y), r(tx), r(ty)))


def head(cx, cy, rad, kind, turn, seed):
    """one flower head in frame coordinates; returns (svg body, half size of its square)"""
    random.seed(seed)
    out = []
    sx = .5 if kind == 'side' else (.82 if kind == 'droop' else 1)
    g_open = '<g transform="translate(%s %s) rotate(%s) scale(%s 1)">' % (cx, cy, turn, sx)
    out.append(g_open)
    if kind in ('open', 'side', 'droop', 'bud', 'seed'):
        n = {'open': 22, 'side': 18, 'droop': 14, 'bud': 12, 'seed': 9}[kind]
        rd = rad * {'open': .42, 'side': .4, 'droop': .5, 'bud': .55, 'seed': .7}[kind]
        for layer in (0, 1):
            for i in range(n):
                a = (i + layer * .5) / n * 360 + random.uniform(-6, 6)
                ln = rad * random.uniform(.85, 1.08) - rd * .6
                if kind == 'droop':
                    ln *= random.uniform(.7, 1.0)
                    a2 = a + random.uniform(10, 40) * (1 if math.sin(math.radians(a)) > 0 else -1)
                else:
                    a2 = a + random.uniform(-14, 14)
                if kind == 'seed' and random.random() < .4:
                    continue
                aa = math.radians(a)
                x0, y0 = math.cos(aa) * rd * .9, math.sin(aa) * rd * .9
                a2r = math.radians(a2)
                x1, y1 = x0 + math.cos(a2r) * ln, y0 + math.sin(a2r) * ln
                xm, ym = (x0 + x1) / 2 + math.cos(aa + 1.4) * ln * .12, (y0 + y1) / 2 + math.sin(aa + 1.4) * ln * .12
                col = random.choice(YELLOW if layer else YELLOW + ORANGE)
                w = rad * random.uniform(.16, .22) * (1.1 if layer == 0 else .9)
                out.append('<path d="M%s %sQ%s %s %s %s" stroke="%s" stroke-width="%s" stroke-opacity=".9"/>' % (r(x0), r(y0), r(xm), r(ym), r(x1), r(y1), random.choice(['#c9780f', '#d98a14', '#b86a10']), r(w * 1.3)))
                out.append('<path d="M%s %sQ%s %s %s %s" stroke="%s" stroke-width="%s"/>' % (r(x0), r(y0), r(xm), r(ym), r(x1 * .97), r(y1 * .97), col, r(w)))
                out.append('<path d="M%s %sQ%s %s %s %s" stroke="%s" stroke-width="%s" stroke-opacity=".55"/>' % (
                    r(x0 * 1.05), r(y0 * 1.05), r(xm), r(ym), r(x1 * .96), r(y1 * .96), random.choice(ORANGE + ['#fff1a8']), r(w * .3)))
                # the thick paint of the upper petals: a raised dab from the petal's root to its middle
                if layer and random.random() < .6:
                    out.append(dab((x0 + xm) / 2, (y0 + ym) / 2, math.degrees(math.atan2(ym - y0, xm - x0)), ln * .55, w * 1.05,
                                   random.choice(YELLOW + ['#fbe27a']), '#fff6c8', '#a2560a'))
        # the back of a turned or drooping head: the green of its sepals, in short dark olive points behind the petals
        if kind in ('side', 'droop'):
            sep = []
            for i in range(7):
                a = math.radians(180 + (i - 3) * 22 + random.uniform(-6, 6))
                sep.append(stroke(math.cos(a) * rd * 1.3, math.sin(a) * rd * 1.3, math.degrees(a), rad * .5, rad * .12,
                                  random.choice(OLIVE_DARK), .9))
            out.insert(1, ''.join(sep))
        # the disc: orange-brown, a ring of darker seeds, then the seeds themselves in thick raised dabs, packed in the
        # spiral of a seed head, with a light on each, and a few deep holes between them
        out.append('<circle r="%s" fill="%s" stroke="none"/>' % (r(rd), random.choice(DISC)))
        for i in range(int(rd * 3.2)):
            a = random.uniform(0, 2 * math.pi)
            d = rd * math.sqrt(random.uniform(0, 1)) * .95
            out.append(stroke(math.cos(a) * d, math.sin(a) * d, math.degrees(a) + 90, rd * .28, rd * .16,
                              random.choice(SEED + DISC + (['#9c8a2a', '#8a8a2a'] if d < rd * .4 else [])), .9))
        golden = math.radians(137.508)
        nseed = int(rd * rd * .55) + 8
        for i in range(nseed):
            d = rd * .93 * math.sqrt((i + .5) / nseed)
            a = i * golden
            col = random.choice((['#9c8a2a', '#8a8a2a', '#a8762a'] if d < rd * .38 else []) + SEED + DISC)
            out.append(dab(math.cos(a) * d, math.sin(a) * d, math.degrees(a) + random.uniform(60, 120), rd * .2, rd * .13,
                           col, '#e7b45a', '#2e1606', .95))
        for i in range(int(rd * .9)):
            a = random.uniform(0, 2 * math.pi)
            d = rd * math.sqrt(random.uniform(.05, .8))
            out.append('<circle cx="%s" cy="%s" r="%s" fill="#2a1505" fill-opacity=".7" stroke="none"/>' % (r(math.cos(a) * d), r(math.sin(a) * d), r(rd * .05)))
        out.append('<circle r="%s" stroke="#5a3210" stroke-width="%s" stroke-opacity=".7"/>' % (r(rd * .98), r(rd * .12)))
        if kind in ('open', 'bud'):
            out.append('<circle r="%s" fill="#8f8a2a" fill-opacity=".4" stroke="none"/>' % r(rd * .32))
    else:  # double: a ball of short petals, orange at its heart
        for i in range(int(rad * 4.2)):
            a = random.uniform(0, 2 * math.pi)
            d = rad * math.sqrt(random.uniform(0, 1)) * .92
            col = random.choice(ORANGE + ['#d97514']) if d < rad * .35 else random.choice(YELLOW + YELLOW + ORANGE)
            out.append(stroke(math.cos(a) * d, math.sin(a) * d, math.degrees(a) + random.uniform(-30, 30), rad * random.uniform(.28, .4),
                              rad * random.uniform(.15, .2), col, .95, random.uniform(-2, 2)))
        # the double head's thick curls on top: raised dabs, deeper orange at the heart
        for i in range(int(rad * 1.3)):
            a = random.uniform(0, 2 * math.pi)
            d = rad * math.sqrt(random.uniform(0, 1)) * .8
            col = random.choice(['#e2861a', '#d97514', '#c96a10']) if d < rad * .3 else random.choice(YELLOW + ['#fbe27a'])
            out.append(dab(math.cos(a) * d, math.sin(a) * d, math.degrees(a) + random.uniform(60, 120), rad * random.uniform(.22, .32),
                           rad * random.uniform(.13, .17), col, '#fff6c8', '#a2560a', .95, random.uniform(-1.5, 1.5)))
    out.append('</g>')
    return '\n'.join(out), rad * 1.18


def band():
    """the table's edge as a thin painted band (under the top bar, the menu's head): ochre and chrome yellow in level
    strokes, the blue line along its foot"""
    random.seed(31)
    out = ['<rect width="480" height="16" fill="#e8ad48" stroke="none"/>']
    for y in (2, 5, 8, 11):
        for x in range(-20, 500, 22):
            out.append(dab(x + random.uniform(0, 20), y + random.uniform(-1, 1), random.uniform(-4, 4), random.uniform(20, 34), random.uniform(3.4, 4.6),
                           random.choice(TABLE + YELLOW), '#fff4c2', '#8a4a08', .95, random.uniform(-1, 1)))
    for x in range(-10, 490, 26):
        out.append(stroke(x + 13, 14 + random.uniform(-.4, .4), random.uniform(-1.5, 1.5), 34, 2.6, random.choice(BLUE_LINE), .95))
    return '\n'.join(out)


def mark():
    """a small sunflower head (24 x 24) for the section titles and the plaque: chrome-yellow petals with a darker
    edge round a seed disc, drawn as plain vector shapes so that it stays sharp at 14 to 20 px"""
    parts = []
    for i in range(13):
        a = i / 13 * 360
        parts.append('<ellipse cx="12" cy="4.6" rx="2.1" ry="4.3" transform="rotate(%.1f 12 12)" fill="#f2b614" stroke="#a65e08" stroke-width=".7"/>' % a)
    for i in range(13):
        a = (i + .5) / 13 * 360
        parts.append('<ellipse cx="12" cy="5.4" rx="1.6" ry="3.4" transform="rotate(%.1f 12 12)" fill="#f9d34a"/>' % a)
    parts.append('<circle cx="12" cy="12" r="5" fill="#5a3a0c"/>')
    random.seed(7)
    golden = math.radians(137.508)
    for i in range(18):
        d = 4.2 * math.sqrt((i + .5) / 18)
        a = i * golden
        parts.append('<circle cx="%.2f" cy="%.2f" r=".55" fill="%s"/>' % (12 + math.cos(a) * d, 12 + math.sin(a) * d, random.choice(['#a5701c', '#c08a1c', '#8a5a14'])))
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">%s</svg>\n' % ''.join(parts)


def main():
    os.makedirs(HERE, exist_ok=True)
    # the wall and table run on a third further than the frame at each side (640 wide, the frame in its middle), so that
    # a short screen can show the whole picture without bare edges
    open(os.path.join(HERE, 'ground.svg'), 'w').write(svg(ground(True, 1, 640), vb='0 0 640 440', w=640, h=440))
    body, defs = vase()
    open(os.path.join(HERE, 'vase.svg'), 'w').write(svg(body, defs=defs))
    css = []
    for i, h in enumerate(HEADS, 1):
        b, half = head(*h)
        cx, cy = h[0], h[1]
        x0, y0, s = cx - half, cy - half, 2 * half
        open(os.path.join(HERE, 'head-%d.svg' % i), 'w').write(svg(b, vb='%s %s %s %s' % (r(x0), r(y0), r(s), r(s)), w=r(s), h=r(s)))
        css.append(':where(html.sunflower) .sf-head.h%d { left: %.2f%%; top: %.2f%%; width: %.2f%%; }' % (i, x0 / W * 100, y0 / H * 100, s / W * 100))
    # a calm piece of the wall (no table) for the cards' squares and the top bar
    open(os.path.join(HERE, 'card.svg'), 'w').write(svg(ground(False, 9, 480, 240), vb='0 0 480 240', w=480, h=240))
    open(os.path.join(HERE, 'band.svg'), 'w').write(svg(band(), vb='0 0 480 16', w=480, h=16))
    open(os.path.join(HERE, '..', '..', 'img', 'sunflower', 'mark.svg'), 'w').write(mark())
    open(os.path.join(HERE, 'heads.css'), 'w').write('\n'.join(css) + '\n')
    print('\n'.join(css))


if __name__ == '__main__':
    main()
