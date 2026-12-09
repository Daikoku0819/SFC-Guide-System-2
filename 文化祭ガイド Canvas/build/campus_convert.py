#!/usr/bin/env python3
"""Convert the traced campus map (geo/campus.json) into the app's campus layer (build/campus_app.json).

The trace is never edited. Where the app shows something other than the trace, it is listed under CORRECTIONS
below: what, why, and the review finding it answers (work/compare2_campus.json, finding #N = campus#N).
build_map.sh runs this before assemble.py."""
import json, math, sys, os
from shapely.geometry import Polygon, LineString, Point
S = os.path.dirname(os.path.abspath(__file__))
src = json.load(open(f'{S}/geo/campus.json', encoding='utf-8'))
feats = src['features']
R = lambda v: round(float(v) * 2) / 2
def flat(pts):
    out = []
    for x, y in pts: out += [R(x), R(y)]
    return out

POI = {
    # The dot on the roof of 第1体育館 is the one whose leader line runs to the call-out 第1体育館（飲食エリア） at
    # the bottom left of p.6, with the three sellers and their hours (campus#0): it is the pin of the food area.
    # Its sheet lists the sellers from the festival data (the projects of group food and FESTIVAL.food.hours, as the
    # ご案内 tab shows them), and its button opens the place gym1 on the building map. The id stays as it was, so
    # that a link to the published guide (#f-c-poi-school) still opens this pin. The name of the school is the
    # caption of the dashed outline of the school grounds (c-lb-school, under CORRECTIONS 7).
    'c-poi-school': {'t': '第1体育館（飲食エリア）', 'lb': '飲食エリア', 'shop': 'food', 'go': 'gym1',
                     'd': ['文化祭の会場、湘南藤沢中・高等部の校内にあります。']},
    'c-poi-kosei': {'t': '厚生棟', 'shop': 'kosei'},
    'c-poi-subway': {'t': 'SUBWAY', 'shop': 'subway'},
    'c-poi-bus': {'t': 'バス停（慶應大学本館前）', 'lb': 'バス停', 'd': ['バス時刻表はパンフレット p.32以降にありますが、このガイドには収録していません。']},
}
KIND = {'ground': 'ground', 'grass': 'grass', 'trees': 'trees', 'water': 'water', 'field': 'field', 'court': 'court',
        'building': 'building', 'bwall': 'bwall', 'area': 'area', 'road': 'road', 'route': 'route', 'poi': 'poi', 'label': 'label'}

# ---------------------------------------------------------------- CORRECTIONS
# 1. Trees in front of a road or a wall (campus#1). The app paints the campus by kind (app.js, CZ): ground, lawns,
#    water, field and courts, then trees, then paving and roads, steps, wall faces and roofs. So the woods show on
#    the lawns, and a tree that overlaps a road gives way to it. A tree that the print draws in front of a road or of
#    a wall is painted just above that kind instead: 'over' names the kind. Each one was checked on the print
#    (its crowns are drawn over the kerb line or the wall); woods whose edge only grazes a road keep the rule.
OVER = {
    # rows on the south kerb of the north road, drawn over the kerb line
    'c-tr-row-n1': 'road', 'c-tr-row-n2': 'road', 'c-tr-row-n3': 'road', 'c-tr-row-ne00': 'road', 'c-tr-row-ne0': 'road',
    # the clump in the junction of the entrance road and the north road
    'c-tr-gate-clump': 'road',
    # trees standing on the kerb of the road between 厚生棟 and the main building, and the row inside the top of the east loop
    'c-tr-main-nw-a': 'road', 'c-tr-main-nw-b': 'road', 'c-tr-loop-row': 'road',
    # bushes that hide the end of a path (geo/campus.review.md: paths partly hidden by vegetation)
    'c-tr-bus-w': 'road', 'c-tr-loop-s': 'road', 'c-tr-w31c': 'road',
    # the row in front of the wall of the long low building at the north edge (the tracer put it after that building)
    'c-tr-row-ne2': 'building', 'c-tr-row-ne3': 'building',
}

# 2. The dotted route (campus#2). The printed arrows run school -> 厚生棟 -> SUBWAY, and the last one ends at about
#    (1053,816), just above the SUBWAY marker. The trace went on to the bus stop along a way that the print does not
#    draw (geo/campus.review.md lists that stretch as inferred), so the route starts there (the trace runs bus stop
#    -> school). The legend calls it 学校から厚生棟・SUBWAYへの道順.
ROUTE_START = (1053, 816)

# 3. The short printed arrow from the walkway to the entrance of 厚生棟, (1080,706) -> (1064,705) (campus#4), is not
#    added as a branch of the route. It was tried at the scales a visitor uses (work/fixC1/spur_sheet.png): on the
#    first view (0.5) it does not show at all, and from 1 to 2.5 it is three to six loose dots beside the route that
#    end on the wall face of 厚生棟 as the app draws it (c-kosei-w1, over the printed terrace), where no door is drawn.
#    It reads as a stray mark, not as the way in; the pin of 厚生棟 already stands where that walk ends.

# 4. Steps (campus#3). The broad outdoor stairs between the bus stop and the plaza in front of the main building, the
#    stepped terrace inside the south loop and the fan-shaped steps at the bottom right were traced as roofs (kind
#    building) and looked like university buildings. They are kind steps: paving with tread lines ('tr', drawn as the
#    stairs on the building floors are), without the wall face that the print draws on the east side of the stairs.
#    How the tread lines run: 'quad' from the top edge of a four-sided flight to its foot, n treads;
#    'dir' parallel to a direction, step apart; 'arc' round a centre, step apart (the tiers of the fan).
STEPS = {
    # the print draws about twenty steps from the plaza down to the bus road; nine treads (a line every 6 units) keep
    # the flight readable as steps on the first view instead of a grey block, as the floors draw their stairs with
    # one pitch rather than the printed count
    'c-stairs': ('quad', 9),
    'c-terrace': ('dir', (48, 19), 13),          # the five bands of the terrace as printed, parallel to its north-east edge
    'c-amphi': ('arc', (1576, 1234), 4.5),       # tiers round the foot of the fan
    # the upper part of the same steps: the print hatches it across its long side, parallel to its lower rail
    # (about (17,11)), not along it
    'c-amphi-up': ('dir', (17, 11), 4.5),
}
DROP = {
    'c-stairs-w1': 'the side wall of the outdoor stairs, a wall face like those of the buildings; the plan shows the flight only',
}

# 5. Small additions (campus#5, #6), only what the print shows clearly.
EXTRA = [
    # Below the SUBWAY call-out box the print continues the white lot c-rd-lot2 printed above the box: a paved band
    # between the kerb of the road c-rd-s2 and a second kerb line about 50 units east (tone 214, as the roads; lawn on
    # this page is 160-190), and a narrow strip beyond that line up to the frame of the amphitheatre (tone 217).
    {'after': 'c-rd-lot2', 'id': 'c-rd-lot2-s', 'kind': 'road', 'poly': [[1488, 1198], [1537, 1198], [1552, 1242], [1501, 1242]]},
    {'after': 'c-rd-lot2-s', 'id': 'c-rd-lot2-s2', 'kind': 'road', 'poly': [[1537, 1198], [1551, 1198], [1563, 1236], [1566, 1242], [1552, 1242]]},
    # The lower wing of the building at the east page edge: a white roof in front of c-fe and, beside it, a wall face
    # with a column of windows, both cut by the page edge (the print has lawn only further west).
    {'after': 'c-fe', 'id': 'c-fe-wing-w1', 'kind': 'bwall', 'poly': [[1617, 943], [1625, 937], [1626, 966], [1618, 970]]},
    {'after': 'c-fe-wing-w1', 'id': 'c-fe-wing', 'kind': 'building', 'poly': [[1610, 945], [1617, 943], [1618, 970], [1612, 974], [1597, 967]]},
]

# 6. Silhouette (campus#7). The ground and the big lawn c-grass-w1 followed the border of the 第1体育館 call-out box
#    at the bottom left, so the whole campus showed a box-shaped bite with rounded corners. Between the last drawn
#    point above the box (625,1050) and the first one below it (925,1242) the edge now takes a plain rounded course,
#    as the drawing's own corner; what lies behind the box in the print is not known, so only lawn is shown there
#    (no buildings, paths or trees). The wood c-tr-w9 ended in the straight top border of the box, which now lay on
#    the lawn as a ruled line: its foot takes a slightly uneven course inside the traced shape (nothing added). The
#    courts cut by the same border keep their straight ends, which read as the edge of a court. The straight cut along
#    the top, under the 厚生棟 box, is left as it is: it reads as the frame of the drawing, as the straight east and
#    bottom edges where the page ends do, and anything rounder there would be guessed.
CORNER = [(625, 1050), (640, 1075), (665, 1105), (700, 1135), (745, 1165), (800, 1195), (860, 1222), (925, 1242)]
RESHAPE = {
    'c-ground': CORNER,
    'c-grass-w1': CORNER,
    'c-tr-w9': [(702, 1052), (688, 1046), (672, 1047), (656, 1043), (640, 1046), (625, 1050)],
}

# 7. The caption of the school grounds (campus#0). The print names the school in a label box at the north-west of the
#    bold outline of the grounds; the app had no caption there (the name was on the pin, which is now the pin of the
#    food area). It stands at the north-west corner of the outline, below the place of the printed box (whose top is
#    outside the drawing's frame), and far enough west that the balloon of the food-area pin does not cover it on the
#    first view or after 全体を表示.
LABELS = [
    {'id': 'c-lb-school', 'at': [540, 504], 'name': '湘南藤沢中・高等部', 'sub': 'school', 'fs': 11.5},
]


def reroute(ring, a, b, new):
    """The ring with the vertices from a to b (both on the ring, a before b) replaced by the points new (a ... b)."""
    pts = [tuple(p) for p in ring]
    i, j = pts.index(tuple(a)), pts.index(tuple(b))
    if not i < j: raise SystemExit('reroute: %s does not come before %s' % (a, b))
    return pts[:i] + [tuple(p) for p in new] + pts[j + 1:]

def _segs(g):
    if g.is_empty: return []
    if g.geom_type == 'LineString':
        cs = list(g.coords); return [cs]
    if hasattr(g, 'geoms'):
        out = []
        for s in g.geoms: out += _segs(s)
        return out
    return []

def treads(ring, how):
    """Tread lines of a flight of steps as [x0, y0, x1, y1, ...] (each pair of points one straight piece)."""
    P = Polygon(ring)
    lines = []
    if how[0] == 'quad':
        (ax, ay), (bx, by), (cx, cy), (dx, dy) = ring[:4]
        n = how[1]
        for k in range(1, n):
            t = k / n
            lines.append([(ax + (dx - ax) * t, ay + (dy - ay) * t), (bx + (cx - bx) * t, by + (cy - by) * t)])
    elif how[0] == 'dir':
        ux, uy = how[1]; L = math.hypot(ux, uy); ux, uy = ux / L, uy / L; nx, ny = -uy, ux
        offs = [x * nx + y * ny for x, y in ring]; lo, hi = min(offs), max(offs)
        n = max(2, int(round((hi - lo) / how[2])))
        far = 1000
        for k in range(1, n):
            o = lo + (hi - lo) * k / n
            px, py = nx * o, ny * o
            seg = P.intersection(LineString([(px - ux * far * 3, py - uy * far * 3), (px + ux * far * 3, py + uy * far * 3)]))
            lines += _segs(seg)
    elif how[0] == 'arc':
        c = Point(how[1]); step = how[2]
        rmax = max(math.hypot(x - how[1][0], y - how[1][1]) for x, y in ring)
        r = 2 * step                                  # the foot of the fan is too narrow for a tier
        while r < rmax:
            seg = P.intersection(c.buffer(r, quad_segs=6).exterior)
            lines += _segs(seg)
            r += step
    out = []
    for cs in lines:
        if LineString(cs).length < 3: continue        # a sliver in a corner reads as a speck, not as a step
        for (x0, y0), (x1, y1) in zip(cs, cs[1:]):
            out += [round(x0, 1), round(y0, 1), round(x1, 1), round(y1, 1)]
    return out


out = []; xs = []; ys = []; skipped = []; done = set()
def emit(f):
    k = 'steps' if f['id'] in STEPS else KIND.get(f['kind'])
    if not k: skipped.append((f['id'], f['kind'])); return
    if f['id'] in DROP: skipped.append((f['id'], 'dropped: ' + DROP[f['id']])); done.add(f['id']); return
    o = {'i': f['id'], 'k': k}
    if 'poly' in f:
        if len(f['poly']) < 3: skipped.append((f['id'], 'short poly')); return
        poly = f['poly']
        if f['id'] in RESHAPE:
            new = RESHAPE[f['id']]; poly = reroute(poly, new[0], new[-1], new); done.add('reshape:' + f['id'])
        o['p'] = [flat(poly)]
        if k == 'road': o['k'] = 'pave'
        if k in ('building', 'bwall') and f['id'].startswith('c-sch-'): o['sub'] = 'school'
        if k == 'steps': o['tr'] = treads(poly, STEPS[f['id']]); done.add(f['id'])
        for x, y in poly: xs.append(x); ys.append(y)
    elif 'line' in f:
        line = f['line']
        if f['id'] == 'c-route':
            line = [tuple(p) for p in line]; line = line[line.index(ROUTE_START):]; done.add('route')
        o['l'] = flat(line)
        if k == 'road': o['w'] = f.get('width', 8)
        for x, y in line: xs.append(x); ys.append(y)
    elif 'at' in f:
        o['a'] = [R(f['at'][0]), R(f['at'][1])]
        if k == 'poi':
            if f['id'] not in POI: skipped.append((f['id'], 'unknown poi')); return
            o.update(POI[f['id']])
        elif k == 'label':
            o['n'] = [f.get('name', '')]
            if f.get('sub'): o['sub'] = f['sub']
            if f.get('fs'): o['fs'] = f['fs']
    if f['id'] in OVER: o['over'] = OVER[f['id']]; done.add(f['id'])
    out.append(o)
    for e in EXTRA:
        if e['after'] == f['id']:
            emit(e); done.add(e['id'])

for f in feats: emit(f)
for lb in LABELS:
    emit({'id': lb['id'], 'kind': 'label', 'at': lb['at'], 'name': lb['name'], 'sub': lb.get('sub'), 'fs': lb.get('fs')}); done.add(lb['id'])
want = set(OVER) | set(STEPS) | set(DROP) | {e['id'] for e in EXTRA} | {lb['id'] for lb in LABELS} | {'route'} | {'reshape:' + i for i in RESHAPE}
if want - done: raise SystemExit('corrections that found nothing to correct: %s' % sorted(want - done))

m = 30
bbox = [R(min(xs) - m), R(min(ys) - m), R(max(xs) + m), R(max(ys) + m)]
# first view: the pins and the school grounds, and the whole caption of the grounds. A caption keeps its size on the
# screen; on the first view of a phone (scale about 0.45) half of this one is about 120 units wide, so the view
# reaches 110 units west of its middle and the fit's own margin keeps it off the edge.
px = [o['a'][0] for o in out if o['k'] == 'poi']; py = [o['a'][1] for o in out if o['k'] == 'poi']
for o in out:
    if o['k'] == 'area':
        px += o['p'][0][0::2]; py += o['p'][0][1::2]
x0 = min([min(px) - 60] + [lb['at'][0] - 110 for lb in LABELS])
focus = [R(x0), R(min(py) - 60), R(max(px) + 60), R(max(py) + 70)]
json.dump({'bbox': bbox, 'focus': focus, 'features': out}, open(f'{S}/out/campus_app.json', 'w', encoding='utf-8'), ensure_ascii=False)
print('campus features', len(out), 'bbox', bbox, 'focus', focus)
print('left out:', skipped)
missing = [k for k in POI if k not in [o['i'] for o in out]]
if missing: print('MISSING POI', missing)
