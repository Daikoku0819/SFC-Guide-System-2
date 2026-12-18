#!/usr/bin/env python3
"""Draw the place 教員室前ロビー (lobby2, 共用棟 2階: 情報科・生徒会・体連) on the 2F plan as an area like a room,
in place of the pin (marker) the pamphlet prints there.

Why: the pamphlet marks the projects of 情報科, 生徒会 and 体連委員会 with a balloon on the open floor in front of 教員室.
The request for this guide was to replace that balloon with a wide rectangle in front of 教員室, reaching to the line of the
left side of the lift (EV) carried upwards and to the line of the bottom of the toilets carried to the right
(「情報科生徒会体連エリアをピンから教員室前にEVの左側の延長線上とトイレの下の延長線上に至るまでの横長の長方形を作って
置き換えて。」). Each edge of the rectangle is read from the traced plan, not typed in:
  top    the front (bottom) edge of 教員室, the closed area named 教員室 (f2-x-kyoin);
  bottom the bottom of the row of toilets under 教員室 (the wc / wc_acc shapes whose top is that front edge, under
         教員室 or side by side with one that is);
  left   the right side of the narrow closed strip beside those toilets (f2-x-ky-wr: closed, the toilets' height,
         its left side on the toilets' right side), where the open floor begins;
  right  the left side of the lift (f2-ev), carried upwards.
If the plan does not give these edges as described (a shape is missing, the toilets do not line up, the rectangle would
not be wide or would overlap a room, a closed area, a toilet, stairs or the lift), the script stops and changes nothing.

What it writes into data/map.js:
  - building.layers['2F']: the marker of lobby2 is taken away (on every floor: no pin of lobby2 is left), and a shape
    of kind 'room' (f2-lobby2) with pl 'lobby2' is added: the map paints it in the colour of its projects' kind and
    names it as it names a room, and a tap opens the place. Its name lines (n) are what the pamphlet's balloon says,
    on two lines (情報科 / 生徒会・体連), and nf makes the map name it so first (app.js labelCandidates): the four lines
    of the projects' groups and the place (情報科 / 生徒会 / 体連委員会 / 教員室前ロビー) would hide under the end of a
    route on the area. Where the two lines do not fit, the map's own shorter names for a room follow (情報科 他).
    The words are checked against the projects at lobby2 in data/festival.js: each must be the start of the name of
    one of their groups, and each group must be named (体連 for 体連委員会); if not, the script stops. The map makes the
    same check when it draws the label, so a later change of the groups in festival.js alone does not leave a wrong
    name on the map: it then names the place from its projects, as it names a room.
  - nav.entrances['lobby2']: the arrival points of a route. The rectangle is open floor, so a route ends on it at the
    side it comes from: on each side that gives on walkable floor (the bottom and the right), the walkable cell of the
    route grid nearest a point inside the middle of that side. That point is one cell in from the bottom (the end pin
    stands above its point, so it is inside the area and clear of the name in the middle) and three cells in from the
    right (the pin reaches 12 px to each side of its point: one cell in, it stood on the border, and a route from the
    lift came up along the lift's wall over the border to it).
The route grid itself does not change: the area was walkable floor and stays so.

Run after yard.py (build_map.sh does); running it again gives the same file. The marker still comes from the trace
(build/geo/2F.json, integrate.py's MARKER_PLACE) and is removed here on every build."""
import base64, json, os, sys

S = os.path.dirname(os.path.abspath(__file__))
P = sys.argv[1] if len(sys.argv) > 1 else os.path.join(S, '..', 'data', 'map.js')
PLACE, FID, FLOOR = 'lobby2', 'f2-lobby2', '2F'
NAME_LINES = ['情報科', '生徒会・体連']
src = open(P, encoding='utf-8').read()
pre, body = src.split('window.MAPDATA = ', 1)
data = json.loads(body.rstrip().rstrip(';'))
B = data['building']


def stop(msg):
    raise SystemExit('lobby.py: ' + msg + ' (data/map.js left unchanged)')


def bbox(f):
    xs = [v for r in f['p'] for v in r[0::2]]; ys = [v for r in f['p'] for v in r[1::2]]
    return min(xs), min(ys), max(xs), max(ys)


def num(v):
    return int(v) if float(v).is_integer() else v


feats = [f for f in B['layers'][FLOOR]['features'] if f.get('i') != FID]
byid = {f.get('i'): f for f in feats}

# top: the front of 教員室
kyoin = byid.get('f2-x-kyoin')
if not kyoin or kyoin.get('k') != 'closed' or kyoin.get('n') != ['教員室']: stop('no closed area 教員室 (f2-x-kyoin) on 2F')
top = bbox(kyoin)[3]
# bottom: the toilets whose top is the front of 教員室, all of one height
# (one row: those under 教員室, and those beside them side by side; a toilet elsewhere on the same line is not one)
kx0, kx1 = bbox(kyoin)[0], bbox(kyoin)[2]
cand = [f for f in feats if f.get('k') in ('wc', 'wc_acc') and f.get('p') and abs(bbox(f)[1] - top) < 0.01]
wcs = [f for f in cand if bbox(f)[2] > kx0 + 0.01 and bbox(f)[0] < kx1 - 0.01]
grew = True
while wcs and grew:
    lo, hi = min(bbox(f)[0] for f in wcs), max(bbox(f)[2] for f in wcs)
    more = [f for f in cand if f not in wcs and (abs(bbox(f)[2] - lo) < 0.01 or abs(bbox(f)[0] - hi) < 0.01)]
    wcs += more
    grew = bool(more)
wcs.sort(key=lambda f: bbox(f)[0])
if len(wcs) < 2: stop('no row of toilets under 教員室 (found %d)' % len(wcs))
bottoms = {bbox(f)[3] for f in wcs}
if len(bottoms) != 1: stop('the toilets under 教員室 do not end on one line: %s' % sorted(bottoms))
bottom = bottoms.pop()
wc_right = max(bbox(f)[2] for f in wcs)
# left: the closed strip beside the toilets, from their right side, as high as they are
strips = [f for f in feats if f.get('k') == 'closed' and f.get('p') and abs(bbox(f)[0] - wc_right) < 0.01
          and abs(bbox(f)[1] - top) < 0.01 and abs(bbox(f)[3] - bottom) < 0.01]
if len(strips) != 1: stop('no single closed strip right of the toilets (found %d)' % len(strips))
left = bbox(strips[0])[2]
# right: the left side of the lift
evs = [f for f in feats if f.get('k') == 'ev' and f.get('p')]
if len(evs) != 1: stop('not one lift on 2F (found %d)' % len(evs))
ev = bbox(evs[0])
right = ev[0]
w, h = right - left, bottom - top
if not (w > 0 and h > 0 and w > h): stop('the rectangle is not wide: x %s-%s, y %s-%s' % (left, right, top, bottom))
if not (left < right <= bbox(kyoin)[2] and ev[1] < bottom + h and ev[3] > top): stop('the lift is not beside the rectangle')
# nothing solid inside it (shapes that only touch its edges are fine)
for f in feats:
    if f.get('k') in ('room', 'closed', 'wc', 'wc_acc', 'ev', 'stairs', 'venue', 'facility') and f.get('p'):
        b = bbox(f)
        if b[0] < right - 0.01 and b[2] > left + 0.01 and b[1] < bottom - 0.01 and b[3] > top + 0.01:
            stop('the rectangle would overlap %s (%s)' % (f.get('i'), f.get('k')))

# the name lines: the words of the pamphlet's mark, each the start of the name of one group with a project at lobby2,
# every such group named (festival.js, next to map.js)
FP = os.path.join(os.path.dirname(os.path.abspath(P)), 'festival.js')
fest = open(FP, encoding='utf-8').read()
fest = json.loads(fest.split('window.FESTIVAL = ', 1)[1].rstrip().rstrip(';'))
orgs = []
for pj in fest['projects']:
    if pj.get('place') == PLACE and pj.get('org') not in orgs: orgs.append(pj.get('org'))
words = '・'.join(NAME_LINES).split('・')
if not orgs: stop('no project at %s in %s' % (PLACE, FP))
if not (all(any(o.startswith(w) for o in orgs) for w in words) and all(any(o.startswith(w) for w in words) for o in orgs)):
    stop('the name %s does not name the groups at %s: %s' % ('/'.join(NAME_LINES), PLACE, orgs))
for L in B['layers'].values():
    for f in L['features']:
        if f.get('k') == 'marker' and f.get('pl') == PLACE and f.get('n'):
            if ' '.join(f['n']).replace('・', ' ').split() != words: stop('the mark of %s says %s, not %s' % (PLACE, f['n'], words))

# the pin of the place goes (on any floor), the area takes its place in the list where the pin was (an area of an
# earlier run is taken out and written again)
removed = 0
for key, L in B['layers'].items():
    keep = [f for f in L['features'] if not (f.get('k') == 'marker' and f.get('pl') == PLACE) and f.get('i') != FID]
    removed += sum(1 for f in L['features'] if f.get('k') == 'marker' and f.get('pl') == PLACE)
    L['features'] = keep
feats = B['layers'][FLOOR]['features']
area = {'i': FID, 'k': 'room', 'p': [[num(left), num(top), num(right), num(top), num(right), num(bottom), num(left), num(bottom)]],
        'pl': PLACE, 'n': NAME_LINES, 'nf': 1, 'c': [num(round((left + right) / 2, 2)), num(round((top + bottom) / 2, 2))], 'lw': num(w), 'lh': num(h)}
# after the last room of the floor, so that it is drawn with the rooms
at = max([i for i, f in enumerate(feats) if f.get('k') == 'room'] or [len(feats) - 1]) + 1
feats.insert(at, area)

# the arrival points of a route: the area is open floor, so a route ends on it, at the side it comes from. On each side
# of the rectangle that gives on walkable floor (the front of 教員室 above and the closed strip on the left do not), the
# walkable cell of the route grid nearest a point IN[side] cells inside the middle of that side, and no nearer to that
# side than IN - 1/2 cells; the search ends at the first it reaches. The end pin stands above its point and reaches 12 px to each side:
# from the bottom one cell in is enough, from the left or right three cells keep it off the border (and the line off
# the wall of the lift, beside the right side).
N = data.get('nav')
if not N or FLOOR not in N.get('floors', {}): stop('no route grid for 2F')
g, CS = N['floors'][FLOOR], N['cell']
bits = base64.b64decode(g['bits'])


def walk_at(x, y):
    c, r = int((x - g['x0']) // CS), int((y - g['y0']) // CS)
    if not (0 <= c < g['nx'] and 0 <= r < g['ny']): return False
    i = r * g['nx'] + c
    return bool((bits[i >> 3] >> (7 - (i & 7))) & 1)


def cell_near(px, py, m):
    best = None
    for r in range(g['ny']):
        y = g['y0'] + (r + 0.5) * CS
        if not (top + m[1] <= y <= bottom - m[3]): continue
        for c in range(g['nx']):
            x = g['x0'] + (c + 0.5) * CS
            if not (left + m[0] <= x <= right - m[2]) or not walk_at(x, y): continue
            d = (x - px) ** 2 + (y - py) ** 2
            if best is None or d < best[0]: best = (d, round(x, 1), round(y, 1))
    return best


IN = {'top': 1, 'bottom': 1, 'left': 3, 'right': 3}
mx, my = (left + right) / 2, (top + bottom) / 2
sides = {'top': (mx, top, 0, -1), 'bottom': (mx, bottom, 0, 1), 'left': (left, my, -1, 0), 'right': (right, my, 1, 0)}
pts, open_sides = [], []
for name, (sx, sy, dx, dy) in sides.items():
    if not walk_at(sx + dx * 1.5 * CS, sy + dy * 1.5 * CS): continue      # a wall, a room or a closed area beyond it
    d = IN[name] * CS
    # the least distance of the cell's middle from each side (left, top, right, bottom)
    # (its cell lies in the rectangle: its middle is half a cell in from every side, and IN - 1/2 cells from this one)
    m = [d - CS / 2 if (dx, dy) == (-1, 0) else CS / 2, d - CS / 2 if (dx, dy) == (0, -1) else CS / 2,
         d - CS / 2 if (dx, dy) == (1, 0) else CS / 2, d - CS / 2 if (dx, dy) == (0, 1) else CS / 2]
    best = cell_near(sx - dx * d, sy - dy * d, m)
    if best and [best[1], best[2], 'area'] not in pts: pts.append([best[1], best[2], 'area']); open_sides.append(name)
if not pts: stop('no side of the rectangle gives on walkable floor of the route grid')
N['entrances'][PLACE] = [{'f': FLOOR, 'fid': FID, 'pts': pts}]

open(P, 'w', encoding='utf-8').write(pre + 'window.MAPDATA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
print('lobby2 on 2F: rectangle x %s-%s, y %s-%s (%s x %s): top 教員室 %s, bottom toilets %s, left %s, right %s;'
      % (num(left), num(right), num(top), num(bottom), num(w), num(h), kyoin['i'], ','.join(f['i'] for f in wcs), strips[0]['i'], evs[0]['i']),
      'markers removed %d; arrival points %s' % (removed, ', '.join('%s %s,%s' % (n, q[0], q[1]) for n, q in zip(open_sides, pts))))
