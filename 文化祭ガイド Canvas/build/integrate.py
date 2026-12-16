#!/usr/bin/env python3
"""Integrate the traced plans into one coordinate frame (the 1F plan) and write data/map.js.

usage: integrate.py [--dev] [--out PATH] [--report]
  --dev   use the unmerged 1F part files when geo/1F.json does not exist yet
"""
import json, math, os, sys, re
import numpy as np
from shapely.geometry import Polygon, LineString, Point, box
from shapely.ops import unary_union
import geolib as G

S = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'map.js')
args = sys.argv[1:]
if '--out' in args: OUT = args[args.index('--out') + 1]
DEV = '--dev' in args
REPORT = []
def log(*a):
    s = ' '.join(str(x) for x in a)
    REPORT.append(s); print(s)

# ------------------------------------------------------------------ load
def load_1f():
    p = f'{S}/geo/1F.json'
    if os.path.exists(p):
        return G.load(p)
    if not DEV: raise SystemExit('geo/1F.json missing (use --dev)')
    feats = []; seen = set()
    for part in ('1F-N', '1F-W', '1F-SE'):
        q = f'{S}/geo/{part}.json'
        if not os.path.exists(q): continue
        for f in G.load(q):
            if f['id'] in seen: continue
            seen.add(f['id']); feats.append(f)
    return feats

f1 = load_1f()
f2 = G.load(f'{S}/geo/2F.json') if os.path.exists(f'{S}/geo/2F.json') else []
fb3 = G.load(f'{S}/geo/B1F-3F.json') if os.path.exists(f'{S}/geo/B1F-3F.json') else []
import overrides as OV
OV.apply(f1, f2, fb3, log)
fb1 = [f for f in fb3 if f.get('floor') == 'B1F']
f3 = [f for f in fb3 if f.get('floor') == '3F']
for f in f1: f['floor'] = '1F'
for f in f2: f['floor'] = '2F'
log('loaded 1F', len(f1), '2F', len(f2), 'B1F', len(fb1), '3F', len(f3))

def by_num(feats, num):
    for f in feats:
        if str(f.get('num', '')) == str(num) and 'poly' in f: return f
    return None
def by_id(feats, id_):
    for f in feats:
        if f['id'] == id_: return f
    return None
def by_name(feats, name, kind=None):
    for f in feats:
        if f.get('name') == name and 'poly' in f and (kind is None or f['kind'] == kind): return f
    return None
def corners(f):
    xs = [p[0] for p in f['poly']]; ys = [p[1] for p in f['poly']]
    return [(min(xs), min(ys)), (max(xs), min(ys)), (max(xs), max(ys)), (min(xs), max(ys))]

# ------------------------------------------------------------------ alignment
def pairs_rooms(src_feats, dst_feats, mapping):
    s = []; d = []; used = []
    for a, b in mapping:
        fa = by_num(src_feats, a) if not str(a).startswith('@') else (by_name(src_feats, a[1:]) or by_id(src_feats, a[1:]))
        fb = by_num(dst_feats, b) if not str(b).startswith('@') else (by_name(dst_feats, b[1:]) or by_id(dst_feats, b[1:]))
        if fa is None or fb is None: continue
        s += corners(fa); d += corners(fb); used.append((a, b))
    return s, d, used

M = {}
# 2F -> 1F: classrooms are stacked
m2 = [(200 + i, 100 + i) for i in range(1, 6)] + [(206, '@生協')] + [(200 + i, 100 + i) for i in range(7, 13)]
s, d, used = pairs_rooms(f2, f1, m2)
if len(s) >= 8:
    M['2F'] = G.fit_axis(s, d)
    r = G.residuals(M['2F'], s, d)
    log('2F->1F pairs', len(used), 'scale', np.round([M['2F'][0, 0], M['2F'][1, 1]], 4), 'resid mean %.2f max %.2f' % (r.mean(), r.max()))
    ma = G.fit_affine(s, d)
    ra = G.residuals(ma, s, d)
    log('   (full affine would give resid mean %.2f max %.2f; shear terms %.4f %.4f)' % (ra.mean(), ra.max(), ma[0, 1], ma[1, 0]))
# B1F -> 1F: 156..152 sit under 166..162, the grey block under 161
mb = [(150 + i, 160 + i) for i in range(2, 7)]
s, d, used = pairs_rooms(fb1, f1, mb)
g1 = by_id(fb1, 'b1-g1'); r161 = by_num(f1, 161)
if g1 and r161: s += corners(g1); d += corners(r161)
if len(s) >= 8:
    M['B1F'] = G.fit_axis(s, d)
    r = G.residuals(M['B1F'], s, d)
    log('B1F->1F pairs', len(s) // 4, 'scale', np.round([M['B1F'][0, 0], M['B1F'][1, 1]], 4), 'resid mean %.2f max %.2f' % (r.mean(), r.max()))

# 3F -> 2F page coordinates by the shared elevator and staircase, then the 2F transform
def centre(f):
    xs = [p[0] for p in f['poly']]; ys = [p[1] for p in f['poly']]
    return ((min(xs) + max(xs)) / 2.0, (min(ys) + max(ys)) / 2.0)
if '2F' in M and f3:
    ev3, ev2 = by_id(f3, 'f3-ev'), by_id(f2, 'f2-ev')
    st3 = [f for f in f3 if f['id'] in ('f3-st2', 'f3-st3')]
    st2 = [f for f in f2 if f['id'] in ('f2-st-1ef-l', 'f2-st-1ef-r')]
    offs = []
    if ev3 and ev2:
        a, b = centre(ev3), centre(ev2); offs.append((b[0] - a[0], b[1] - a[1]))
    if len(st3) == 2 and len(st2) == 2:
        xs3 = [p[0] for f in st3 for p in f['poly']]; ys3 = [p[1] for f in st3 for p in f['poly']]
        xs2 = [p[0] for f in st2 for p in f['poly']]; ys2 = [p[1] for f in st2 for p in f['poly']]
        offs.append(((min(xs2) + max(xs2)) / 2.0 - (min(xs3) + max(xs3)) / 2.0, min(ys2) - min(ys3)))
    if offs:
        dx = sum(o[0] for o in offs) / len(offs); dy = sum(o[1] for o in offs) / len(offs)
        m = M['2F'].copy(); m[0, 2] += m[0, 0] * dx; m[1, 2] += m[1, 1] * dy
        M['3F'] = m
        log('3F->2F page offset', [round(dx, 1), round(dy, 1)], 'from', [tuple(round(v, 1) for v in o) for o in offs])
M['1F'] = np.array([[1.0, 0, 0], [0, 1.0, 0]])

floors = {'1F': f1, '2F': f2, 'B1F': fb1, '3F': f3}
T = {}
for k, feats in floors.items():
    if k not in M:
        if feats: log('WARNING: no transform for', k, '- floor skipped')
        T[k] = []; continue
    T[k] = [G.transform_feature(f, M[k]) for f in feats]

# ------------------------------------------------------------------ snapping of upper floors onto 1F wall coordinates
def axis_values(feats):
    """The x and y values of the upright and level edges of the 1F plan. Outdoor steps are left out: their bands
    are 7 px wide, so a tread line lies within reach of almost any value, and the west wall of room 204 on 2F
    (623.2) went to a tread of the courtyard steps (624) instead of the wall under it (622)."""
    xs = set(); ys = set()
    for f in feats:
        if f['kind'] == 'steps': continue
        pts = f.get('poly') or f.get('line') or []
        n = len(pts)
        for i in range(n):
            if 'line' in f and i == n - 1: break
            a = pts[i]; b = pts[(i + 1) % n]
            if abs(a[0] - b[0]) < 0.01: xs.add(round(a[0], 2))
            if abs(a[1] - b[1]) < 0.01: ys.add(round(a[1], 2))
    return xs, ys

ANCHOR_X, ANCHOR_Y = axis_values(T['1F'])
def snap_floor(feats, tol_anchor=4.0, tol_self=1.6, name=''):
    xs = []; ys = []
    for f in feats:
        for key in ('poly', 'line'):
            for p in f.get(key, []): xs.append(round(p[0], 2)); ys.append(round(p[1], 2))
    def build(vals, anchors):
        cl = G.cluster_values(vals, tol_self)
        out = {}; moved = 0; snapped = 0
        anchors = sorted(anchors)
        for v, m in cl.items():
            t = m
            if anchors:
                j = int(np.searchsorted(anchors, m))
                cand = [anchors[i] for i in (j - 1, j) if 0 <= i < len(anchors)]
                best = min(cand, key=lambda a: abs(a - m))
                if abs(best - m) <= tol_anchor: t = best; snapped += 1
            out[v] = round(t * 2) / 2.0
        return out, snapped
    mx, sx = build(xs, ANCHOR_X); my, sy = build(ys, ANCHOR_Y)
    for f in feats:
        for key in ('poly', 'line'):
            if key in f: f[key] = [[mx[round(p[0], 2)], my[round(p[1], 2)]] for p in f[key]]
        for key in ('at', 'tip'):
            if key in f: f[key] = [round(f[key][0] * 2) / 2.0, round(f[key][1] * 2) / 2.0]
    log('snap', name, 'x values', len(mx), 'snapped to 1F', sx, '| y values', len(my), 'snapped', sy)

def slant_ends(feats):
    """End points of the slanted edges of a floor (rounded as the snapped coordinates are)."""
    pts = set()
    for f in feats:
        ring = f.get('poly') or f.get('line') or []
        n = len(ring)
        for i in range(n):
            if 'line' in f and i == n - 1: break
            a = ring[i]; b = ring[(i + 1) % n]
            if abs(a[0] - b[0]) >= 0.01 and abs(a[1] - b[1]) >= 0.01:
                pts.add((round(a[0], 2), round(a[1], 2))); pts.add((round(b[0], 2), round(b[1], 2)))
    return pts

ANCHOR_PT = slant_ends(T['1F'])
def snap_slant_ends(feats, tol=4.0, name=''):
    """A slanted wall has no x or y value of its own, so the snapping above takes hold of its ends only where a
    level or upright wall happens to meet them. Its ends are therefore matched to the 1F plan as points. Without
    this the neck of the grey block in the north-west corner of 2F kept one end on the 1F wall and the other 3 px
    beside it, and the dashed 1F outline showed as a second line along the wall."""
    move = {}
    for p in sorted(slant_ends(feats)):
        best = min(ANCHOR_PT, key=lambda q: math.hypot(q[0] - p[0], q[1] - p[1])) if ANCHOR_PT else None
        if best is None or best == p or math.hypot(best[0] - p[0], best[1] - p[1]) > tol: continue
        # the level and upright edges that end in this point must stay level and upright
        ok = True
        for f in feats:
            ring = f.get('poly') or f.get('line') or []
            n = len(ring)
            for i in range(n):
                if (round(ring[i][0], 2), round(ring[i][1], 2)) != p: continue
                for j in ((i - 1, i + 1) if 'poly' in f else [v for v in (i - 1, i + 1) if 0 <= v < n]):
                    q = ring[j % n]
                    if abs(q[0] - p[0]) < 0.01 and abs(q[1] - p[1]) < 0.01: continue
                    if abs(q[0] - p[0]) < 0.01 and abs(best[0] - p[0]) > 0.01: ok = False
                    if abs(q[1] - p[1]) < 0.01 and abs(best[1] - p[1]) > 0.01: ok = False
        if ok: move[p] = best
        else: log('slanted end', name, p, 'left alone: moving it to', best, 'would tilt a straight wall')
    for f in feats:
        for key in ('poly', 'line'):
            if key in f: f[key] = [list(move.get((round(p[0], 2), round(p[1], 2)), p)) for p in f[key]]
    log('snap', name, 'ends of slanted walls moved onto 1F points:', len(move), sorted(move.items()) if move else '')

for k in ('2F', 'B1F', '3F'):
    if T.get(k): snap_floor(T[k], name=k); snap_slant_ends(T[k], name=k)
for f in T['1F']:
    for key in ('poly', 'line'):
        if key in f: f[key] = [[float(p[0]), float(p[1])] for p in f[key]]

# drop degenerate vertices created by snapping
def clean_ring(pts):
    out = []
    for p in pts:
        if not out or (abs(p[0] - out[-1][0]) > 1e-6 or abs(p[1] - out[-1][1]) > 1e-6): out.append(p)
    if len(out) > 1 and abs(out[0][0] - out[-1][0]) < 1e-6 and abs(out[0][1] - out[-1][1]) < 1e-6: out.pop()
    return out
for k in T:
    keep = []
    for f in T[k]:
        if 'poly' in f:
            f['poly'] = clean_ring(f['poly'])
            if len(f['poly']) < 3 or Polygon(f['poly']).area < 2:
                log('dropped degenerate polygon', k, f['id']); continue
        keep.append(f)
    T[k] = keep

# ------------------------------------------------------------------ semantics
NAME_PLACE = {'150番教室': 'r150', '第1体育館': 'gym1', '第2体育館': 'gym2', '第3体育館': 'gym3', '茶道部': 'kokusai', '理科部': 'rikab',
              'コンピューター部': 'avca', 'コンピュータ部': 'avca', 'クッキング部': 'hifuku', '電子工学研究部': 'gijutsu', '文化祭本部': 'bc',
              '事務室': 'jimu', '受付': 'uketsuke', '同窓会': 'r406'}
# (the marker of lobby2, 情報科 生徒会 体連, is taken off again by lobby.py, which draws the place as a rectangle)
MARKER_PLACE = {'1A': 'deco-1a', '1B': 'deco-1b', '1C': 'deco-1c', '1D': 'deco-1d', '1EF': 'deco-1ef', '5D': 'foyer150', '4A': 'lawn-a', '4B': 'lawn-b',
                '情報科 生徒会 体連': 'lobby2', '書道展示': 'jimu2f'}
festival = json.loads(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'festival.js'), encoding='utf-8').read().split('window.FESTIVAL = ', 1)[1].rsplit(';', 1)[0])
PLACES = {p['id'] for p in festival['places']}

def place_of(f):
    if f['kind'] == 'marker':
        return MARKER_PLACE.get(re.sub(r'\s+', ' ', f.get('name', '')).strip())
    num = str(f.get('num', '')).strip()
    if num and ('r' + num) in PLACES: return 'r' + num
    nm = (f.get('name') or '').strip()
    if nm in NAME_PLACE: return NAME_PLACE[nm]
    return None

def label_lines(f):
    nm = (f.get('name') or '').strip(); sub = (f.get('sub') or '').strip(); num = str(f.get('num', '') or '').strip()
    lines = [s for s in re.split(r'\s+', nm) if s] if nm else []
    if f['kind'] in ('venue', 'facility'):
        lines = [nm] if nm else []
        if sub: lines.append(re.split(r'[（(]', sub)[0].strip())
    elif sub: lines.append(sub)
    if num: lines.append(num)
    if f['kind'] == 'wc': lines = [nm] if nm else ['WC']
    if f['kind'] == 'ev': lines = ['EV']
    return [l for l in lines if l]

def R(v):
    r = round(float(v) * 2) / 2.0
    return int(r) if r == int(r) else r
def flat_pts(pts):
    out = []
    for p in pts: out += [R(p[0]), R(p[1])]
    return out

def door_openings(feats):
    """Turn door points into short opening segments lying on the nearest wall edge."""
    edges = []
    for f in feats:
        if 'poly' not in f or f['kind'] in ('lawn', 'walkway', 'water', 'steps'): continue
        pts = f['poly']; n = len(pts)
        for i in range(n):
            edges.append((pts[i], pts[(i + 1) % n]))
    out = []
    for f in feats:
        if f['kind'] != 'door': continue
        x, y = f['at']; best = None
        for a, b in edges:
            dx, dy = b[0] - a[0], b[1] - a[1]; L2 = dx * dx + dy * dy
            if L2 < 1: continue
            t = max(0.0, min(1.0, ((x - a[0]) * dx + (y - a[1]) * dy) / L2))
            px, py = a[0] + t * dx, a[1] + t * dy
            d = math.hypot(px - x, py - y)
            if best is None or d < best[0] - 1e-9: best = (d, px, py, dx / math.sqrt(L2), dy / math.sqrt(L2), math.sqrt(L2))
        half = 8.0 if f.get('leaves', 2) == 2 else 5.0
        if best is None or best[0] > 9:
            w = f.get('wall', 'h')
            ux, uy = (1.0, 0.0) if w == 'h' else (0.0, 1.0)
            px, py = x, y
            log('door', f['id'], 'not on a traced edge (dist %s); using its own position' % (None if best is None else round(best[0], 1)))
        else:
            _, px, py, ux, uy, L = best
            half = min(half, L / 2.0 - 1) if L > 6 else half
        out.append({'id': f['id'], 'kind': 'opening', 'door': True, 'line': [[px - ux * half, py - uy * half], [px + ux * half, py + uy * half]]})
    return out

LABEL_ROT = {'教室棟（グラウンド側）': -90}
def label_rotation(key, f, nm, feats):
    """Banner labels keep the direction they are printed in: vertical for the ground-side wing, along the building for the west wing."""
    if 'rot' in f: return f['rot']
    if nm in LABEL_ROT: return LABEL_ROT[nm]
    if nm == '西校舎':
        # direction of the long walls of the nearest slanted room
        best = None
        for g in feats:
            if 'poly' not in g or not g.get('diagonal'): continue
            c = Polygon(g['poly']).centroid
            d = math.hypot(c.x - f['at'][0], c.y - f['at'][1])
            if best is None or d < best[0]: best = (d, g)
        if best:
            pts = best[1]['poly']; n = len(pts); edge = None
            for i in range(n):
                a, b = pts[i], pts[(i + 1) % n]; L = math.hypot(b[0] - a[0], b[1] - a[1])
                if edge is None or L > edge[0]: edge = (L, a, b)
            ang = math.degrees(math.atan2(edge[2][1] - edge[1][1], edge[2][0] - edge[1][0]))
            while ang > 90: ang -= 180
            while ang < -90: ang += 180
            return round(ang, 1)
    return 0

def solid_polys(feats, with_outside=False):
    """The areas that make up the mass of a floor. An area marked 'outside' (overrides.py) has no outline in print,
    the outer wall does not go round it: it is left out unless it is asked for."""
    out = []
    for f in feats:
        if 'poly' in f and f['kind'] in G.SOLID and (with_outside or not f.get('outside')):
            p = Polygon(f['poly'])
            if not p.is_valid: p = p.buffer(0)
            out.append(p)
    return out

def outline_rings(solids):
    """Outline of a set of areas: for each separate mass its rings, the outer one first."""
    u = unary_union(solids).buffer(0.01, join_style=2).buffer(-0.01, join_style=2)      # mitred: corners stay single points
    return [[[R(v) for v in r] for r in rings] for rings in G.rings_of(u, 1)]

def build_floor(key, feats):
    res = []
    solids = solid_polys(feats)
    named_polys = set(re.sub(r'\s+', '', f.get('name', '')) for f in feats if 'poly' in f and f.get('name') and f['kind'] in ('lawn', 'venue', 'facility', 'room', 'closed'))
    # 1) merged corridors
    fl = [Polygon(f['poly']).buffer(0) for f in feats if f['kind'] == 'floor']
    if fl:
        u = unary_union(fl)
        for i, rings in enumerate(G.rings_of(u, 1)):
            res.append({'i': f'{key}-fl{i}', 'k': 'floor', 'p': [[R(v) for v in r] for r in rings]})
    # 2) outer walls of the buildings
    if solids:
        for i, rings in enumerate(outline_rings(solids)):
            res.append({'i': f'{key}-bd{i}', 'k': 'bldg', 'p': rings})
    # 3) everything else
    for f in feats:
        k = f['kind']
        if k in ('floor', 'door'): continue
        o = {'i': f['id'], 'k': k}
        if 'poly' in f:
            o['p'] = [flat_pts(f['poly'])]
            pl = place_of(f)
            if pl: o['pl'] = pl
            lines = label_lines(f)
            if k in ('room', 'venue', 'facility', 'closed', 'wc', 'ev', 'lawn') and lines: o['n'] = lines
            if k == 'wc_acc': o['ic'] = 'acc'
            if k in ('room', 'venue', 'facility', 'closed', 'wc', 'wc_acc', 'ev', 'lawn'):
                lb = G.label_box(f['poly'])
                o['c'] = [R(lb['c'][0]), R(lb['c'][1])]; o['lw'] = R(lb['lw']); o['lh'] = R(lb['lh'])
                if lb.get('lr'): o['lr'] = lb['lr']
            if k == 'stairs' or (k == 'steps' and f.get('run')):
                # tread lines: for stairs, and for outdoor steps traced as one box with a direction
                # (the courtyard steps are traced tread by tread and need none); 'step' is the tread pitch
                tr = G.treads(f['poly'], f.get('run', 'x'), step=f.get('step', 10.0))
                if tr: o['tr'] = [R(v) for v in tr]
                if f.get('grey'): o['g'] = 1
        elif 'line' in f:
            o['l'] = flat_pts(f['line'])
        elif 'at' in f:
            if k == 'marker':
                pl = place_of(f)
                tip = f.get('tip') or f['at']
                o['a'] = [R(tip[0]), R(tip[1])]
                vx, vy = f['at'][0] - tip[0], f['at'][1] - tip[1]
                vl = math.hypot(vx, vy)
                if vl > 1: o['dv'] = [round(vx / vl, 2), round(vy / vl, 2)]
                nm = re.sub(r'\s+', ' ', f.get('name', '')).strip()
                o['n'] = [nm]
                if pl: o['pl'] = pl
                else: log('marker without place:', key, f['id'], nm)
            elif k == 'label':
                nm = re.sub(r'\s+', '', f.get('name', '')).replace('(', '（').replace(')', '）')
                if nm in named_polys:
                    log('label dropped (a polygon carries this name):', key, f['id'], nm); continue
                o['a'] = [R(f['at'][0]), R(f['at'][1])]
                o['n'] = [nm]
                rot = label_rotation(key, f, nm, feats)
                if rot: o['lr'] = rot
            else:
                o['a'] = [R(f['at'][0]), R(f['at'][1])]
        res.append(o)
    for d in door_openings(feats):
        res.append({'i': d['id'], 'k': 'opening', 'l': flat_pts(d['line']), 'dr': 1})
    return res

OUTF = {}
for k in ('B1F', '1F', '2F', '3F'):
    if T.get(k): OUTF[k] = build_floor(k, T[k])

# ------------------------------------------------------------------ checks
def check_floor(key, feats):
    polys = [(f['id'], f['kind'], Polygon(f['poly']).buffer(0)) for f in feats if 'poly' in f and f['kind'] in G.SOLID]
    bad = 0
    for i in range(len(polys)):
        for j in range(i + 1, len(polys)):
            a = polys[i][2].intersection(polys[j][2]).area
            if a > 6:
                bad += 1
                log('  overlap', key, polys[i][0], polys[j][0], 'area %.0f' % a)
    placed = [f.get('pl') for f in OUTF.get(key, []) if f.get('pl')]
    return bad, placed
all_placed = []
for k in OUTF:
    bad, placed = check_floor(k, T[k]); all_placed += placed
    log('floor', k, 'features', len(OUTF[k]), 'overlaps', bad)
missing = sorted(PLACES - set(all_placed))
log('places without a map feature:', missing)
dup = sorted({p for p in all_placed if all_placed.count(p) > 1})
log('places with several features:', dup)

# ------------------------------------------------------------------ extents, ghost, output
def extent(featlists):
    x0 = y0 = 1e9; x1 = y1 = -1e9
    for feats in featlists:
        for f in feats:
            arrs = (f.get('p') or []) + ([f['l']] if 'l' in f else []) + ([f['a']] if 'a' in f else [])
            for a in arrs:
                xs = a[0::2]; ys = a[1::2]
                x0 = min(x0, min(xs)); x1 = max(x1, max(xs)); y0 = min(y0, min(ys)); y1 = max(y1, max(ys))
    return [x0, y0, x1, y1]
ext = extent([[f for f in feats if f['k'] != 'label'] for feats in OUTF.values()])
pad = 40
bbox = [ext[0] - pad, ext[1] - pad, ext[2] + pad, ext[3] + pad]
for feats in OUTF.values():
    for f in feats:
        if f['k'] != 'label': continue
        x, y = f['a']; m = 26
        bbox = [min(bbox[0], x - m), min(bbox[1], y - m), max(bbox[2], x + m), max(bbox[3], y + m)]
bbox = [R(v) for v in bbox]
ghost = []
if '1F' in OUTF:
    # Under the other floors the ground floor shows as a dashed footprint: all that stands on 1F, the areas without
    # a printed outline ('outside') included. Taken from the outline alone, the footprint showed open ground
    # between the gyms, where the 1F plan draws a closed block.
    for rings in outline_rings(solid_polys(T['1F'], True)): ghost.append({'p': rings, 'fill': 1}); ghost.append({'p': rings})
    for f in OUTF['1F']:
        if f['k'] == 'lawn': ghost.append({'p': f['p']})

building = {'bbox': bbox, 'floors': [k for k in ('B1F', '1F', '2F', '3F') if k in OUTF], 'defaultFloor': '1F', 'ghost': ghost,
            'layers': {k: {'features': v} for k, v in OUTF.items()}}
log('bbox', bbox)

# ------------------------------------------------------------------ extras authored by hand (ticket booths, gym interior, labels)
import extras as EX
for k, feats in EX.build(OUTF, log).items():
    if k in building['layers']:
        building['layers'][k]['features'] += feats
        log('extras', k, len(feats))
json.dump({'building': building, 'M': {k: v.tolist() for k, v in M.items()}}, open(f'{S}/out/building.json', 'w'), ensure_ascii=False)
log('wrote build/building.json')
if '--report' in args: open(f'{S}/out/integrate.report.txt', 'w').write('\n'.join(REPORT) + '\n')
