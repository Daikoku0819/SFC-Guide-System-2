#!/usr/bin/env python3
"""Draw three projects that the pamphlet marks with a balloon (pin) on the 1F plan as areas like rooms, in place of
their pins: 5D (place foyer150, 150番教室前ホワイエ) and the two outdoor class projects 4A and 4B on the lawn (places
lawn-a, lawn-b).

Why: the organisers asked for it (「5Dはピンをやめて、今引かれている線に長方形を書いてそこを塗りつぶして他企画のように
拡大したら企画名を出せるようにして。4A/4Bは芝生に推定サイズの長方形を作って、教室企画のような処理を施して。」).
Each area is a shape of kind 'room' with the place's id (pl): the map paints it in the colour of its projects' kind
(class), names it as it names a classroom (the class code; with the project's name when zoomed in far enough), a tap
opens the place, and selection, favourites and routes treat it as they treat a room (in the rain 4A and 4B are
shown by boxes of their own in 第1体育館, extras.py).

Where the numbers come from (plan units, the pixels of the traced 1F plan maps/1F.png, y downwards):
  5D   The print draws only a short line in the hall south of rooms 166-164, with the balloon of 5D hanging under it
       (the trace keeps it as the wall n-w-5d, x 352-420 at y 389). The rectangle has that whole line as its top side
       and lies under it, on the side of the balloon. Its depth is that of the row the line stands in: the lift n-s-ev
       and the first flight of the stairs n-s-st-w1 beside it are 29 deep (y 389-418). So the hall keeps a passage of
       29 under it to its south opening n-o-hall (y 447) and the passages of 66 and 72 beside it, between it and the
       stairs (x 286) and the lift (x 492); the stairs, the lift and the openings are not touched.
  4A/4B The pamphlet gives no size. The balloons that p.8 prints for them on the lawn are each almost exactly a
       classroom in size (their ink, measured on maps/1F.png: 4A x 1023-1121, y 1182-1287; 4B x 1027-1124,
       y 1406-1512), and a class project out of doors is the work of one class, which indoors has one classroom. So
       each is a square the size of the classrooms of the 教室棟 just north of the lawn (room 105, n-r105: 104 x 104),
       standing where its balloon stands: its lower side on the balloon's tip (the spot the print points at), the two
       in one column on the middle of the two balloons, to the whole unit (x 1074; their middles are 3.5 apart,
       within the reading of the print). Both lie wholly on the lawn (e-lawn) with 20 or more to spare. In the rain they
       move into 第1体育館: extras.py draws a box for each there (where the 78 seats of fair weather are), and these
       squares are drawn faded.
       The lawn's own name (芝生) stands between them, as in the print: its anchor c is moved to the middle of the
       gap between the two squares, and its box (lh) is as tall as that gap (121), so that the name stands there only
       where it fits between them (seen from afar it would lie across both). Below that (scale 0.117, the overview of a
       phone held sideways and the smallest scales of the others) it stands beside them, on the free east part of the
       lawn right of 4B (alt: a second anchor and box, app.js layoutLabel): x 1263, y 1471, the box 264 x 170, wide
       enough for the name at the smallest size the map uses (8.2 px) down to the overview of 760 x 360 (0.0866). The
       name as the map draws it there (2.04 em wide, 1.24 em high, at the size its box gives) is checked to lie on the
       lawn and clear of the two squares at every scale from that one up to 0.118. The anchor stands as far from 4B as
       the lawn's sloping east edge allows: the name keeps 3.4 px or more from 4B and 0.5 px from that edge (at x 1250,
       y 1460 it came within 2 px of 4B at 844 x 390; further right, as at x 1280, y 1478, it leaves the lawn). (Further out, at 844 x 390 pinched
       out to 0.075, the name at 8.2 px only fits the free part of the lawn where 4B's badge stands when 4B is a
       favourite, and it is not shown there.)
  Names: each area's name box (c, lw, lh) is its rectangle, as a room's is, except 5D's: its rectangle is only 68 x 29,
       too narrow for the room rule to show the project's name until the map is zoomed in twice as far as for the
       rooms beside it. Its box stays centred on it but is as wide as the rooms 166 and 165 just north of it (131,
       n-r166 / n-r165: their names show the project from the same scale) and as deep as the row it stands in, the
       two flights of the stairs beside it (58, y 389-447). That box lies in the open hall (x 320.5-451.5, y 374.5-432.5;
       the stairs end at x 286, the lift starts at x 492, the rooms end at y 339) and covers nothing but the hall.
  Pins keep clear of the three areas (clr: 1, app.js spreadTops): seen from afar 5D is smaller than a pin, and the
       pin of 1C (n-m1c, just south-west of it) would stand on it, hide it and take its taps.

What it writes into data/map.js:
  - building.layers['1F']: the markers of the three places are taken away (on every floor), the three shapes are
    added after the last room of 1F (ids n-area-5d, e-area-4a, e-area-4b; name lines n: the class code, as the balloon
    says; clr: 1), and the anchor and the box of the lawn's name change.
  - nav.floors['1F'].bits: the cells of the route grid whose middle lies inside one of the shapes are closed, as the
    cells of a room are (a route passes around them, not through the project); the script stops if that would cut
    any walkable part of the floor in two.
  - nav.entrances of the three places: the arrival points of a route, outside the shape: on each side of it that does
    not lie on a wall, the walkable cell nearest the middle of that side (the search ends at the first it reaches).
    5D is reached in the hall (west, south and east of it; its top is the wall), 4A and 4B from the lawn around them.
If the plan does not look as described (a shape missing, a rectangle overlapping something solid, off the lawn, on
the name of the lawn), the script stops and changes nothing.

Run after yard.py (build_map.sh does); running it again gives the same file. The markers still come from the trace
(build/geo/1F.json, integrate.py's MARKER_PLACE) and are removed here on every build."""
import base64, json, os, sys
from collections import deque

S = os.path.dirname(os.path.abspath(__file__))
P = sys.argv[1] if len(sys.argv) > 1 else os.path.join(S, '..', 'data', 'map.js')
FLOOR = '1F'
src = open(P, encoding='utf-8').read()
pre, body = src.split('window.MAPDATA = ', 1)
data = json.loads(body.rstrip().rstrip(';'))
B = data['building']
FIDS = {'foyer150': 'n-area-5d', 'lawn-a': 'e-area-4a', 'lawn-b': 'e-area-4b'}
CODES = {'foyer150': '5D', 'lawn-a': '4A', 'lawn-b': '4B'}
# the ink of the printed balloons of 4A and 4B on maps/1F.png (x0, y0, x1, y1); y1 is the tip
# 5D's name box: as wide as the rooms 166 / 165 north of it, as deep as the stairs' two flights (see above)
NAME_5D_ROOMS = ('n-r166', 'n-r165')
NAME_5D_ROW = ('n-s-st-w1', 'n-s-st-w2')
BALLOONS = {'lawn-a': (1023, 1182, 1121, 1287), 'lawn-b': (1027, 1406, 1124, 1512)}


def stop(msg):
    raise SystemExit('areas.py: ' + msg + ' (data/map.js left unchanged)')


def bbox(f):
    if 'p' in f:
        xs = [v for r in f['p'] for v in r[0::2]]; ys = [v for r in f['p'] for v in r[1::2]]
    else:
        xs = f['l'][0::2]; ys = f['l'][1::2]
    return min(xs), min(ys), max(xs), max(ys)


def num(v):
    v = round(v, 2)
    return int(v) if float(v).is_integer() else v


def inside_poly(ring, x, y):
    n, c = len(ring) // 2, False
    for i in range(n):
        x1, y1, x2, y2 = ring[2 * i], ring[2 * i + 1], ring[(2 * i + 2) % len(ring)], ring[(2 * i + 3) % len(ring)]
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1): c = not c
    return c


feats = [f for f in B['layers'][FLOOR]['features'] if f.get('i') not in FIDS.values()]
byid = {f.get('i'): f for f in feats}


def need(i, k):
    f = byid.get(i)
    if not f or f.get('k') != k: stop('no %s %s on %s' % (k, i, FLOOR))
    return f


# ---- 5D: under the line n-w-5d, as deep as the lift and the first flight beside it
wall = need('n-w-5d', 'wall')
wx0, wy0, wx1, wy1 = bbox(wall)
if wy0 != wy1 or len(wall['l']) != 4: stop('the line n-w-5d is not one level line')
ev, st = bbox(need('n-s-ev', 'ev')), bbox(need('n-s-st-w1', 'stairs'))
if not (ev[1] == st[1] == wy0 and ev[3] == st[3]): stop('the lift and the first flight do not stand in the row of the line')
hall = bbox(need('n-o-hall', 'opening'))
r5d = (wx0, wy0, wx1, ev[3])
if not (st[2] < r5d[0] and r5d[2] < ev[0] and r5d[3] < hall[1]): stop('the rectangle of 5D would reach the stairs, the lift or the opening')

# ---- 4A, 4B: a classroom each, the lower side on the balloon's tip, in one column
room = bbox(need('n-r105', 'room'))
side = room[2] - room[0]
if abs((room[3] - room[1]) - side) > 1: stop('room 105 is not square')
cx = round(sum((b[0] + b[2]) / 2 for b in BALLOONS.values()) / len(BALLOONS))      # 1073.75: to the whole unit
rects = {'foyer150': r5d}
for pl, b in BALLOONS.items():
    rects[pl] = (cx - side / 2, b[3] - side, cx + side / 2, b[3])
lawn = need('e-lawn', 'lawn')
for pl in BALLOONS:
    x0, y0, x1, y1 = rects[pl]
    for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1)):
        if not inside_poly(lawn['p'][0], x, y): stop('the rectangle of %s leaves the lawn at %s,%s' % (pl, x, y))
ra, rb = rects['lawn-a'], rects['lawn-b']
if not ra[3] < rb[1]: stop('the rectangles of 4A and 4B overlap')
lawn_c = [num(cx), num((ra[3] + rb[1]) / 2)]
lawn_lh = num(rb[1] - ra[3])
# the name beside them, seen from afar (see above): the drawn name lies on the lawn, right of the squares
LAWN_ALT = (1263, 1471, 264, 170)
em, s_ = len(lawn['n'][0]) * 1.02, 0.0866
while s_ <= 0.118:
    fs = min(13, (LAWN_ALT[2] * s_ - 6) / em, (LAWN_ALT[3] * s_ - 4) / 1.24)
    if fs < 8.2: stop('the name of the lawn does not fit its second box at scale %.4f' % s_)
    w, h = em * fs / s_, 1.24 * fs / s_
    x0, y0, x1, y1 = LAWN_ALT[0] - w / 2, LAWN_ALT[1] - h / 2, LAWN_ALT[0] + w / 2, LAWN_ALT[1] + h / 2
    if not all(inside_poly(lawn['p'][0], x, y) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))) or x0 <= max(ra[2], rb[2]):
        stop('the name of the lawn would leave the lawn or touch 4A or 4B at scale %.4f' % s_)
    s_ *= 1.002

# 5D's name box, in the hall around it
widths = {bbox(need(i, 'room'))[2] - bbox(need(i, 'room'))[0] for i in NAME_5D_ROOMS}
if len(widths) != 1: stop('the rooms 166 and 165 are not as wide as each other')
lw5 = widths.pop()
row = [bbox(need(i, 'stairs')) for i in NAME_5D_ROW]
lh5 = max(b[3] for b in row) - min(b[1] for b in row)
c5 = ((r5d[0] + r5d[2]) / 2, (r5d[1] + r5d[3]) / 2)
box5 = (c5[0] - lw5 / 2, c5[1] - lh5 / 2, c5[0] + lw5 / 2, c5[1] + lh5 / 2)
above = max(bbox(need(i, 'room'))[3] for i in ('n-r166', 'n-r165', 'n-r164'))
if not (st[2] < box5[0] and box5[2] < ev[0] and above < box5[1] and box5[3] < hall[1]):
    stop("5D's name box would leave the hall")
NAMEBOX = {'foyer150': (c5, lw5, lh5)}

# nothing solid inside a rectangle (shapes that only touch its edges are fine)
for pl, (x0, y0, x1, y1) in rects.items():
    for f in feats:
        if f.get('k') in ('room', 'closed', 'wc', 'wc_acc', 'ev', 'stairs', 'venue', 'facility', 'water', 'zone', 'stall') and f.get('p'):
            b = bbox(f)
            if b[0] < x1 - 0.01 and b[2] > x0 + 0.01 and b[1] < y1 - 0.01 and b[3] > y0 + 0.01:
                stop('the rectangle of %s would overlap %s (%s)' % (pl, f.get('i'), f.get('k')))

# ---- the shapes, in place of the markers
removed = 0
for key, L in B['layers'].items():
    removed += sum(1 for f in L['features'] if f.get('k') == 'marker' and f.get('pl') in FIDS)
    L['features'] = [f for f in L['features'] if not (f.get('k') == 'marker' and f.get('pl') in FIDS) and f.get('i') not in FIDS.values()]
feats = B['layers'][FLOOR]['features']
at = max([i for i, f in enumerate(feats) if f.get('k') == 'room'] or [len(feats) - 1]) + 1
for pl in ('foyer150', 'lawn-a', 'lawn-b'):
    x0, y0, x1, y1 = (num(v) for v in rects[pl])
    c, lw, lh = NAMEBOX.get(pl, (((x0 + x1) / 2, (y0 + y1) / 2), x1 - x0, y1 - y0))
    feats.insert(at, {'i': FIDS[pl], 'k': 'room', 'p': [[x0, y0, x1, y0, x1, y1, x0, y1]], 'pl': pl, 'n': [CODES[pl]],
                      'c': [num(c[0]), num(c[1])], 'lw': num(lw), 'lh': num(lh), 'clr': 1})
    at += 1
lf = next(f for f in feats if f.get('i') == 'e-lawn')
lf['c'] = lawn_c
lf['lh'] = lawn_lh
lf['alt'] = list(LAWN_ALT)

# ---- the route grid: the cells of the shapes close; the arrival points lie outside them
N = data.get('nav')
if not N or FLOOR not in N.get('floors', {}): stop('no route grid for ' + FLOOR)
g, CS = N['floors'][FLOOR], N['cell']
nx, ny = g['nx'], g['ny']
bits = bytearray(base64.b64decode(g['bits']))


def get(i): return (bits[i >> 3] >> (7 - (i & 7))) & 1
def mid(c, r): return g['x0'] + (c + 0.5) * CS, g['y0'] + (r + 0.5) * CS


def parts(skip):
    """Label the walkable cells (4 neighbours), leaving out those in skip."""
    lab, n = [0] * (nx * ny), 0
    for s in range(nx * ny):
        if lab[s] or not get(s) or s in skip: continue
        n += 1; lab[s] = n; q = deque([s])
        while q:
            u = q.popleft(); c, r = u % nx, u // nx
            for cc, rr in ((c + 1, r), (c - 1, r), (c, r + 1), (c, r - 1)):
                if 0 <= cc < nx and 0 <= rr < ny:
                    v = rr * nx + cc
                    if not lab[v] and get(v) and v not in skip: lab[v] = n; q.append(v)
    return lab


inside = set()
for (x0, y0, x1, y1) in rects.values():
    for r in range(ny):
        for c in range(nx):
            x, y = mid(c, r)
            if x0 < x < x1 and y0 < y < y1: inside.add(r * nx + c)
before, after = parts(set()), parts(inside)
# every walkable part of the floor stays one part once the cells of the areas are closed
groups = {}
for s in range(nx * ny):
    if s not in inside and get(s): groups.setdefault(before[s], set()).add(after[s])
if any(len(v) > 1 for v in groups.values()): stop('closing the areas would cut the floor in two')
for s in inside: bits[s >> 3] &= ~(1 << (7 - (s & 7))) & 0xff
g['bits'] = base64.b64encode(bytes(bits)).decode('ascii')

walls = [f['l'] for f in feats if f.get('k') == 'wall' and f.get('l')]


def on_wall(ax, ay, bx, by):
    """Does the side from a to b lie on a wall line (both ends within 1 of it, level or upright alike)?"""
    for l in walls:
        for i in range(0, len(l) - 2, 2):
            px, py, qx, qy = l[i], l[i + 1], l[i + 2], l[i + 3]
            def d(x, y):
                dx, dy = qx - px, qy - py; L = dx * dx + dy * dy
                t = max(0, min(1, ((x - px) * dx + (y - py) * dy) / L)) if L else 0
                return ((x - px - t * dx) ** 2 + (y - py - t * dy) ** 2) ** 0.5
            if d(ax, ay) < 1 and d(bx, by) < 1: return True
    return False


report = []
for pl in ('foyer150', 'lawn-a', 'lawn-b'):
    x0, y0, x1, y1 = rects[pl]
    mx, my = (x0 + x1) / 2, (y0 + y1) / 2
    sides = (('top', (x0, y0, x1, y0), (mx, y0), lambda x, y: y < y0), ('bottom', (x0, y1, x1, y1), (mx, y1), lambda x, y: y > y1),
             ('left', (x0, y0, x0, y1), (x0, my), lambda x, y: x < x0), ('right', (x1, y0, x1, y1), (x1, my), lambda x, y: x > x1))
    pts, names = [], []
    for name, seg, (sx, sy), beyond in sides:
        if on_wall(*seg): continue
        best = None
        for r in range(max(0, int((sy - g['y0']) // CS) - 2), min(ny, int((sy - g['y0']) // CS) + 3)):
            for c in range(max(0, int((sx - g['x0']) // CS) - 2), min(nx, int((sx - g['x0']) // CS) + 3)):
                x, y = mid(c, r)
                if not get(r * nx + c) or not beyond(x, y): continue
                d = (x - sx) ** 2 + (y - sy) ** 2
                if best is None or d < best[0]: best = (d, round(x, 1), round(y, 1))
        if best and best[0] <= (1.5 * CS) ** 2: pts.append([best[1], best[2], 'outside']); names.append(name)
    if not pts: stop('no side of the area of %s gives on walkable ground' % pl)
    N['entrances'][pl] = [{'f': FLOOR, 'fid': FIDS[pl], 'pts': pts}]
    report.append('%s %s x %s-%s y %s-%s, arrivals %s' % (CODES[pl], FIDS[pl], num(x0), num(x1), num(y0), num(y1),
                                                         ', '.join('%s %s,%s' % (n, q[0], q[1]) for n, q in zip(names, pts))))

open(P, 'w', encoding='utf-8').write(pre + 'window.MAPDATA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
print('areas on 1F:', '; '.join(report) + ';', 'markers removed %d; route cells closed %d; 芝生 at %s,%s, %s high; 5D name box %s x %s' % (removed, len(inside), lawn_c[0], lawn_c[1], lawn_lh, num(lw5), num(lh5)))
