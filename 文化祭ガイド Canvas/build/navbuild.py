#!/usr/bin/env python3
"""Build walkability grids and floor links for approximate route guidance.

Reads build/building.json (written by integrate.py, coordinates in the 1F frame), writes build/nav.json:
  { cell, floors: { key: { x0, y0, nx, ny, bits(base64 of packed rows) } }, links: [...], entrances: {...} }
Cells that cannot be reached from the root place are cleared, so every walkable cell is usable.
"""
import json, math, sys, base64, heapq, os
from collections import deque
import numpy as np
import cv2
from shapely.geometry import Polygon, LineString, Point, box, MultiPolygon
from shapely.ops import unary_union, substring
import shapely

S = os.path.dirname(os.path.abspath(__file__))
CELL = 5.0
# A wall closes every cell whose centre lies within half a cell of it: one unbroken row of cells along the wall.
# Traced coordinates are whole or half numbers, so the grid is shifted off them; a wall then never runs exactly
# between two rows of cells (where it would close both rows, or with a smaller reach neither of them).
WALL_HALF = 2.5
GRID_OFF = (1.2, 1.2)
ROOT_PLACES = ('uketsuke', 'jimu', 'r101', 'r166')
bd = json.load(open(f'{S}/out/building.json', encoding='utf-8'))
B = bd['building']
REPORT = []
def log(*a):
    s = ' '.join(str(x) for x in a); REPORT.append(s); print(s)

def poly_of(f):
    rings = f['p']
    def ring(a): return [(a[i], a[i + 1]) for i in range(0, len(a), 2)]
    p = Polygon(ring(rings[0]), [ring(r) for r in rings[1:]])
    return p if p.is_valid else p.buffer(0)
def line_of(f):
    a = f['l']; return LineString([(a[i], a[i + 1]) for i in range(0, len(a), 2)])

SOLID_ROOM = ('room', 'venue', 'facility', 'closed', 'wc', 'wc_acc', 'water')
def tread_dir(f):
    tr = f.get('tr') or []
    if len(tr) < 4: return None
    return 'H' if abs(tr[2] - tr[0]) > abs(tr[3] - tr[1]) else 'V'
def stair_sides(f):
    """The long sides of a flight (the edges one walks along) are walls: a flight is entered at its ends only.
    The tread lines give the direction: an edge at right angles to the treads is a side."""
    tr = f.get('tr') or []
    if len(tr) < 4: return []
    tx, ty = tr[2] - tr[0], tr[3] - tr[1]
    tl = math.hypot(tx, ty)
    if tl < 1: return []
    tx /= tl; ty /= tl
    a = f['p'][0]; pts = [(a[i], a[i + 1]) for i in range(0, len(a), 2)]
    out = []
    for i in range(len(pts)):
        (x0, y0), (x1, y1) = pts[i], pts[(i + 1) % len(pts)]
        L = math.hypot(x1 - x0, y1 - y0)
        if L < 1: continue
        across = abs((x1 - x0) * tx + (y1 - y0) * ty) / L      # 1 = parallel to the treads (an end), 0 = a side
        if across < 0.34: out.append(LineString([(x0, y0), (x1, y1)]))
    return out
floors_out = {}; geom = {}
for key in B['floors']:
    feats = B['layers'][key]['features']
    fl = [poly_of(f) for f in feats if f['k'] == 'floor']
    conn = [poly_of(f) for f in feats if f['k'] in ('stairs', 'ev') and not f.get('g')]
    walkway = [poly_of(f) for f in feats if f['k'] in ('walkway', 'steps', 'lawn', 'ground') and 'p' in f]
    blocked = [poly_of(f) for f in feats if f['k'] in SOLID_ROOM and 'p' in f] + [poly_of(f) for f in feats if f['k'] == 'stairs' and f.get('g')]
    bldg = [poly_of(f) for f in feats if f['k'] == 'bldg']
    corridor = unary_union(fl) if fl else Polygon()
    indoor = unary_union(fl + conn) if (fl or conn) else Polygon()
    bu = unary_union(bldg) if bldg else Polygon()
    blk = unary_union(blocked) if blocked else Polygon()
    walls = [bu.boundary] if not bu.is_empty else []
    inner_lines = [line_of(f) for f in feats if f['k'] == 'wall']
    for f in feats:
        if f['k'] == 'stairs' and not f.get('g'): inner_lines += stair_sides(f)
    walls += inner_lines
    # An opening takes a wall away only where that wall runs along it. One that merely ends on a wall, or crosses one
    # (the line where a corridor turns from open to closed, drawn up to the outer wall), opens nothing: the wall it
    # touches stays whole. The page draws openings by the same rule.
    walls_u = unary_union(walls) if walls else None
    def gap_of(f):
        l = line_of(f)
        if walls_u is None: return None
        along = walls_u.intersection(l.buffer(1.5, cap_style=2))
        if along.length < 0.5 * l.length:
            log('  opening', f['i'], 'on', key, 'lies on no wall (%.0f of %.0f units): nothing opened' % (along.length, l.length))
            return None
        return l.buffer(WALL_HALF + 1.2, cap_style=2)
    # The openings that extras.py draws in the walls of 第1体育館 (x-g1-d-: the lawn-side exit, and the class projects'
    # door in the rain) are drawings only and open nothing: p.29 lets visitors in at 飲食出入口 only, and the grid is the
    # same in every weather.
    gaps = [g_ for g_ in (gap_of(f) for f in feats if f['k'] == 'opening' and not f['i'].startswith('x-g1-d-')) if g_ is not None]
    wall_geom = unary_union(walls).buffer(WALL_HALF, cap_style=2) if walls else Polygon()
    gap_geom = unary_union(gaps) if gaps else Polygon()
    if key == '1F':
        x0, y0, x1, y1 = B['bbox']
        site = box(x0, y0, x1, y1)
        outdoor = site.difference(bu).difference(blk)
    else:
        outdoor = unary_union(walkway) if walkway else Polygon()
    walk0 = unary_union([indoor, outdoor] + walkway).difference(blk)
    walk = walk0.difference(wall_geom.difference(gap_geom))
    geom[key] = {'walk': walk, 'indoor': indoor, 'corridor': corridor, 'outdoor': outdoor, 'feats': feats, 'bu': bu, 'blk': blk}
    minx, miny, maxx, maxy = walk.bounds if not walk.is_empty else (0, 0, 1, 1)
    gx0 = math.floor(minx / CELL) * CELL - CELL + GRID_OFF[0]; gy0 = math.floor(miny / CELL) * CELL - CELL + GRID_OFF[1]
    nx = int(math.ceil((maxx - gx0) / CELL)) + 2; ny = int(math.ceil((maxy - gy0) / CELL)) + 2
    xs = gx0 + (np.arange(nx) + 0.5) * CELL; ys = gy0 + (np.arange(ny) + 0.5) * CELL
    X, Y = np.meshgrid(xs, ys)
    grid = shapely.contains_xy(walk, X, Y)
    geom[key]['grid'] = grid; geom[key]['g0'] = (gx0, gy0)
    # cells on drawn steps or on a stair flight: level ground for nobody on wheels
    stepped = [poly_of(f) for f in feats if 'p' in f and (f['k'] == 'steps' or (f['k'] == 'stairs' and not f.get('g')))]
    geom[key]['step'] = shapely.contains_xy(unary_union(stepped), X, Y) if stepped else np.zeros_like(grid)
    geom[key]['X'] = X; geom[key]['Y'] = Y
    # cells closed by an inner wall line only (not by the outer wall of the building, a room or a closed area)
    outer = shapely.contains_xy(bu.boundary.buffer(WALL_HALF + 0.2), X, Y) if not bu.is_empty else np.zeros_like(grid)
    geom[key]['soft'] = shapely.contains_xy(walk0, X, Y) & ~grid & ~outer
    geom[key]['outer'] = outer
    ob = bu.boundary if not bu.is_empty else None
    geom[key]['outer_lines'] = [] if ob is None else (list(ob.geoms) if hasattr(ob, 'geoms') else [ob])
    geom[key]['grid0'] = shapely.contains_xy(walk0, X, Y)
    geom[key]['wall_lines'] = inner_lines
    log(key, 'grid', nx, 'x', ny, 'walkable cells', int(grid.sum()))

def cell_of(key, x, y):
    gx0, gy0 = geom[key]['g0']
    return int((x - gx0) // CELL), int((y - gy0) // CELL)
def centre(key, c, r):
    gx0, gy0 = geom[key]['g0']
    return gx0 + (c + 0.5) * CELL, gy0 + (r + 0.5) * CELL
def nearest_walk(key, x, y, maxr=14, level=False):
    """Nearest walkable cell centre to (x,y) -> (px, py) or None.
    With level=True a cell that is not on steps or on a stair flight is taken if there is one within reach:
    a place is reached in front of the stairs it stands at, not on them."""
    grid = geom[key]['grid']; ny, nx = grid.shape
    c, r = cell_of(key, x, y)
    def look(ok):
        best = None
        for rad in range(0, maxr + 1):
            for rr in range(r - rad, r + rad + 1):
                for cc in range(c - rad, c + rad + 1):
                    if max(abs(rr - r), abs(cc - c)) != rad: continue
                    if 0 <= rr < ny and 0 <= cc < nx and ok[rr, cc]:
                        px, py = centre(key, cc, rr)
                        d = math.hypot(px - x, py - y)
                        if best is None or d < best[0]: best = (d, px, py)
            if best is not None and rad >= 1: break
        return best
    best = look(grid & ~geom[key]['step']) if level else None
    if best is None: best = look(grid)
    return None if best is None else (best[1], best[2])

# ------------------------------------------------------------------ a lift is a dead end, not a passage
# The box of a lift is drawn as floor, and a route that only passes by could cut straight through the cabin.
# Each lift keeps a single lane of cells from its middle to the side on which most open floor lies; the rest
# of the box is closed. (A lift that is walled in on every side is left alone: it gets one opening further down.)
# One shaft has its door on the same side on every floor. The print shows no lift doors, so the side is taken
# from where the open floor lies; for the lift of the shared building that is the hall side (west) on 1F,
# and the floors above follow it.
LIFT_SIDE = {'f2-ev': 'W', 'f3-ev': 'W'}
LIFT_MOUTH = {}
def carve_lifts(key):
    g = geom[key]; grid = g['grid']; X, Y = g['X'], g['Y']
    for f in g['feats']:
        if f['k'] != 'ev' or 'p' not in f: continue
        P = poly_of(f); inside = shapely.contains_xy(P, X, Y)
        if not (inside & grid).any(): continue
        x0, y0, x1, y1 = P.bounds; cx, cy = P.centroid.x, P.centroid.y
        outside = grid & ~inside
        best = None
        for side, (ex, ey, dx, dy) in (('W', (x0, cy, -1, 0)), ('E', (x1, cy, 1, 0)), ('N', (cx, y0, 0, -1)), ('S', (cx, y1, 0, 1))):
            def band(depth):
                if dx: return box(min(ex, ex + dx * depth), y0 + 1, max(ex, ex + dx * depth), y1 - 1)
                return box(x0 + 1, min(ey, ey + dy * depth), x1 - 1, max(ey, ey + dy * depth))
            first = int((shapely.contains_xy(band(CELL * 1.05), X, Y) & outside).sum())
            deep = int((shapely.contains_xy(band(CELL * 8), X, Y) & outside).sum())
            # the lane must reach open floor: follow it outwards from the middle
            lane = LineString([(cx, cy), (ex + dx * CELL * 1.6, ey + dy * CELL * 1.6)]).buffer(CELL * 0.55, cap_style=2)
            cells = shapely.contains_xy(lane, X, Y)
            ok = bool((cells & outside).any()) and bool((cells & grid & inside).any()) and not bool((cells & ~grid).any())
            score = (1 if ok else 0, 1 if LIFT_SIDE.get(f['i']) == side else 0, first, deep)
            if best is None or score > best[0]: best = (score, side, cells, (ex + dx * CELL * 0.9, ey + dy * CELL * 0.9))
        if best is None or best[0][0] == 0:
            log('  lift', key, f['i'], 'has no open side: left as it is')
            continue
        before = int((inside & grid).sum())
        grid[inside] = False
        grid |= best[2] & g['grid0'] & (inside | outside)
        LIFT_MOUTH[f['i']] = best[3]
        log('  lift', key, f['i'], 'entered from the', {'W': 'west', 'E': 'east', 'N': 'north', 'S': 'south'}[best[1]], 'side%s (open cells beside it %d, in front %d); cells kept %d of %d' % (' (set by hand)' if best[0][1] else '', best[0][2], best[0][3], int((inside & grid).sum()), before))
for key in B['floors']: carve_lifts(key)

# ------------------------------------------------------------------ links between floors (stairs / lifts stacked in plan)
order = B['floors']
def conn_feats(key):
    return [(f, poly_of(f)) for f in geom[key]['feats'] if f['k'] in ('stairs', 'ev') and not f.get('g')]
def find_links():
    """Pair stairs / lifts of adjacent floors one to one: as many pairs as possible, then the smallest total distance."""
    links = []
    for i in range(len(order) - 1):
        a, b = order[i], order[i + 1]
        A = list(conn_feats(a)); B = list(conn_feats(b))
        cand = {}
        for ia, (fa, pa) in enumerate(A):
            for ib, (fb, pb) in enumerate(B):
                if fa['k'] != fb['k']: continue
                d = pa.centroid.distance(pb.centroid)
                if d >= 60: continue
                cand.setdefault(ia, []).append((d - (40 if pa.intersection(pb).area > 0 else 0), ib, d))
        keys = sorted(cand)
        best = [(-1, 0.0, [])]
        def rec(n, used, count, total, picked):
            if n == len(keys):
                if (count, -total) > (best[0][0], -best[0][1]): best[0] = (count, total, list(picked))
                return
            if count + (len(keys) - n) < best[0][0]: return
            ia = keys[n]
            for score, ib, d in cand[ia]:
                if ib in used: continue
                used.add(ib); picked.append((ia, ib, d))
                rec(n + 1, used, count + 1, total + score, picked)
                picked.pop(); used.discard(ib)
            rec(n + 1, used, count, total, picked)
        rec(0, set(), 0, 0.0, [])
        for ia, ib, d in best[0][2]:
            fa, pa = A[ia]; fb, pb = B[ib]
            na = nearest_walk(a, pa.centroid.x, pa.centroid.y); nb = nearest_walk(b, pb.centroid.x, pb.centroid.y)
            if not na or not nb:
                log('link endpoints not walkable', a, fa['i'], b, fb['i']); continue
            links.append({'t': fa['k'], 'a': [a, round(na[0], 1), round(na[1], 1)], 'b': [b, round(nb[0], 1), round(nb[1], 1)], 'ids': [fa['i'], fb['i']], 'd': round(d, 1)})
    return links
links = find_links()

# ------------------------------------------------------------------ stairs and lifts open onto their floor
# The plans print a line between a stair hall and its corridor, and stairs at the edge of a block sit inside the
# building outline. Traced as walls these lines would seal the stairs off, so every stair or lift that is paired
# with another floor gets an opening if it has none:
#   1. through an inner wall line, preferably from a landing, else at an end of the flight (across the treads);
#   2. failing that, through the outer wall, only at an end of a flight.
FORCED = []
def stair_groups(key):
    """Flights that touch each other form one staircase. -> {stair id: [(f, P), ...]}"""
    st = [(f, P) for f, P in conn_feats(key) if f['k'] == 'stairs']
    parent = list(range(len(st)))
    def find(i):
        while parent[i] != i: parent[i] = parent[parent[i]]; i = parent[i]
        return i
    for i in range(len(st)):
        for j in range(i + 1, len(st)):
            if st[i][1].distance(st[j][1]) < 1.5: parent[find(i)] = find(j)
    out = {}
    for i, (f, P) in enumerate(st):
        out[f['i']] = [st[j] for j in range(len(st)) if find(j) == find(i)]
    return out
def access_side(key, fid):
    """From which side is this staircase entered on its floor? Unit vector from the staircase to the cells of
    the main walkable area that touch it (landings shut in behind the flights do not count). None if unclear."""
    g = geom[key]; grid = g['grid']
    grp = stair_groups(key).get(fid)
    if not grp: return None
    cells = np.zeros_like(grid)
    for f, P in grp: cells |= shapely.contains_xy(P, g['X'], g['Y'])
    cells &= grid
    if not cells.any(): return None
    rest = grid & ~cells
    n, lab = cv2.connectedComponents(rest.astype(np.uint8), connectivity=4)
    sizes = np.bincount(lab.ravel(), minlength=n); sizes[0] = 0
    main = int(sizes.argmax())
    near = cv2.dilate(cells.astype(np.uint8), np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], np.uint8)).astype(bool)
    portal = near & (lab == main)
    if not portal.any(): return None
    c = unary_union([P for _, P in grp]).centroid
    vx, vy = float(g['X'][portal].mean()) - c.x, float(g['Y'][portal].mean()) - c.y
    L = math.hypot(vx, vy)
    return (vx / L, vy / L) if L > 6 else None
def access_preferences(key, links):
    """Where should a shut-in staircase of this floor be opened, if it has to be? {stair id: unit vector}"""
    pref = {}
    k = order.index(key)
    cen = {}
    for kk in order:
        for f, P in conn_feats(kk): cen[f['i']] = (kk, P.centroid.x, P.centroid.y)
    partners = {}
    for l in links:
        i, j = l['ids']
        partners.setdefault(i, []).append(j); partners.setdefault(j, []).append(i)
    groups = stair_groups(key)
    for fid, grp in groups.items():
        ps = partners.get(fid, [])
        if len(grp) >= 2:
            # turns back on itself: one arrives on the side from which one set out on the floor below
            if k == 0: continue
            below = [j for f2, _ in grp for j in partners.get(f2['i'], []) if cen[j][0] == order[k - 1]]
            for j in below:
                v = access_side(order[k - 1], j)
                if v: pref[fid] = v; break
        elif len(ps) == 1:
            # one straight flight: one steps on at the end opposite to where the flight meets its other floor;
            # if that is not known, its other floor's part is taken to lie towards the far end
            pk, px, py = cen[ps[0]]
            other = stair_groups(pk).get(ps[0]) or []
            v = access_side(pk, ps[0]) if len(other) == 1 else None
            if v: pref[fid] = (-v[0], -v[1]); continue
            _, x, y = cen[fid]
            d = math.hypot(x - px, y - py)
            if d > 15: pref[fid] = ((x - px) / d, (y - py) / d)
    return pref
def force_access(key, ids, pref):
    g = geom[key]; grid = g['grid']; ny, nx = grid.shape
    feats = [(f, P) for f, P in conn_feats(key)]
    inside = {f['i']: shapely.contains_xy(P, g['X'], g['Y']) for f, P in feats}
    any_conn = np.zeros_like(grid)
    for m in inside.values(): any_conn |= m
    for f, P in feats:
        if f['i'] not in ids: continue
        for attempt in range(3):
            n, lab = cv2.connectedComponents(grid.astype(np.uint8), connectivity=4)
            sizes = np.bincount(lab.ravel(), minlength=n); sizes[0] = 0
            main = int(sizes.argmax())
            labs = set(int(v) for v in np.unique(lab[inside[f['i']] & grid])) - {0}
            if not labs:
                log('  STAIRS WITHOUT WALKABLE CELLS', key, f['i']); break
            if main in labs: break
            src = np.isin(lab, list(labs))
            # every stair of this sealed area may offer the opening; rank them together
            group = [(f2, P2) for f2, P2 in feats if (inside[f2['i']] & src).any()]
            gc = unary_union([P2 for _, P2 in group]).centroid
            want = next((pref[f2['i']] for f2, _ in group if f2['i'] in pref), None)
            # landings shut in with the flights: an opening from a landing is centred on it
            nl, land = cv2.connectedComponents((src & ~any_conn).astype(np.uint8), connectivity=4)
            land_c = {}
            for li in range(1, nl):
                m = land == li
                land_c[li] = (float(g['X'][m].mean()), float(g['Y'][m].mean()))
            best = None
            for kindrank, (through, maxd) in enumerate(((g['soft'], 3), (g['outer'] & ~grid, 2))):
                prev = {}; origin = {}; q = deque()
                for r, c in zip(*np.nonzero(src)):
                    for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        rr, cc = r + dr, c + dc
                        if 0 <= rr < ny and 0 <= cc < nx and through[rr, cc] and (rr, cc) not in prev:
                            prev[(rr, cc)] = None; origin[(rr, cc)] = (r, c, dr, dc); q.append((rr, cc, 1))
                while q:
                    r, c, d = q.popleft()
                    for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        rr, cc = r + dr, c + dc
                        if not (0 <= rr < ny and 0 <= cc < nx): continue
                        if grid[rr, cc] and not src[rr, cc]:
                            orr, occ, odr, odc = origin[(r, c)]
                            x, y = centre(key, c, r)
                            if not any_conn[orr, occ]:
                                rank = 0; lc = land_c.get(int(land[orr, occ]), (x, y))      # from a landing
                                dist = math.hypot(x - lc[0], y - lc[1])
                            else:
                                own = [(f2, P2) for f2, P2 in group if inside[f2['i']][orr, occ]]
                                f2, P2 = own[0] if own else (f, P)
                                td = tread_dir(f2)
                                along = td is None or (td == 'H' and odr != 0) or (td == 'V' and odc != 0)
                                rank = 1 if along else 2
                                dist = P2.centroid.distance(Point(x, y))
                            if kindrank == 1 and rank != 1: continue      # outer wall: flight ends only
                            off = 0 if want is None or (x - gc.x) * want[0] + (y - gc.y) * want[1] > 0 else 1
                            cand = (0 if lab[rr, cc] == main else 1, rank, off, kindrank, d, round(dist, 1), (r, c))
                            if best is None or cand < best[0]: best = (cand, prev)
                        elif through[rr, cc] and (rr, cc) not in prev and d < maxd:
                            prev[(rr, cc)] = (r, c); origin[(rr, cc)] = origin[(r, c)]; q.append((rr, cc, d + 1))
            if best is None:
                log('  NO WAY OUT found for', f['k'], f['i'], 'on', key); break
            cand, prev = best
            kind = 'inner wall' if cand[3] == 0 else 'outer wall'
            path = []; cur = cand[6]
            while cur is not None: path.append(cur); cur = prev[cur]
            mid = path[len(path) // 2]; mx, my = centre(key, mid[1], mid[0])
            pt = Point(mx, my)
            pool = g['wall_lines'] if kind == 'inner wall' else g['outer_lines']
            lines = [l for l in pool if l.distance(pt) < CELL * 1.5]
            if not lines:
                log('  NO WALL LINE near the crossing for', f['i'], key, (mx, my)); break
            line = min(lines, key=lambda l: l.distance(pt))
            t = line.project(pt); seg = substring(line, max(0, t - 8), min(line.length, t + 8))
            if seg.length < 6:
                log('  WALL TOO SHORT for an opening', f['i'], key); break
            cells = shapely.contains_xy(seg.buffer(WALL_HALF + 1.2, cap_style=2), g['X'], g['Y']) & g['grid0']
            grid |= cells
            co = [round(v, 1) for xy in seg.coords for v in xy]
            FORCED.append({'f': key, 'l': co, 'for': f['i']})
            log('  opening made for', f['k'], f['i'], 'on', key, 'at', (round(mx), round(my)), 'through the', kind, '(%d cell(s), %s%s)' % (len(path), ('from a landing', 'at a flight end', 'through the side of a flight')[cand[1]],
                '' if want is None else (', on the expected side' if cand[2] == 0 else ', NOT on the expected side')),
                '' if cand[0] == 0 else 'into a neighbouring area')
linked_now = set(i for l in links for i in l['ids'])
for key in order: force_access(key, linked_now, access_preferences(key, links))
links = find_links()
log('links', len(links))
for l in links: log('  link', l['t'], l['a'][0], '<->', l['b'][0], l['ids'], 'centroid distance', l['d'])
linked_ids = set(i for l in links for i in l['ids'])
for key in order:
    for f, p in conn_feats(key):
        if f['i'] not in linked_ids: log('  unlinked', f['k'], key, f['i'])

# ------------------------------------------------------------------ entrances of places
# Entrances that no floor plan prints but another page of the pamphlet shows: {feature id: (side, position along it 0..1)}.
# 150番教室: the 1F plan and the p.22 detail print no door. The sketch of the ticket booths on p.15 draws a double
# door at the west end of the north wall, under the booth, and the index calls the foyer in front 150番教室前ホワイエ.
ENTRANCE_AT = {'n-150': ('N', 0.20)}
# Pins that the print draws in the empty space beside a staircase, with the tip on the stairs: the place is
# reached on the level floor in front of those stairs, not on a landing between the flights.
#   1A 「206-207階段前」: the passage that leads from the corridor to the stairs beside room 206
#   1EF 「共用棟ガラス」: the hall of the shared building at the head of the stairs
ARRIVE_AT = {'f2-m-1a': (370.0, 1050.0), 'f2-m-1ef': (796.0, 1648.0)}
def entrance_candidates(key, f):
    g = geom[key]; cands = []
    if f.get('i') in ARRIVE_AT: return [ARRIVE_AT[f['i']] + ('front',)]
    if f.get('i') in ENTRANCE_AT and 'p' in f:
        side, t = ENTRANCE_AT[f['i']]
        xs = f['p'][0][0::2]; ys = f['p'][0][1::2]
        if side == 'N': return [(min(xs) + (max(xs) - min(xs)) * t, min(ys), 'front')]
        if side == 'S': return [(min(xs) + (max(xs) - min(xs)) * t, max(ys), 'front')]
        if side == 'W': return [(min(xs), min(ys) + (max(ys) - min(ys)) * t, 'front')]
        if side == 'E': return [(max(xs), min(ys) + (max(ys) - min(ys)) * t, 'front')]
    doors = [line_of(x) for x in g['feats'] if x['k'] == 'opening' and x.get('dr')]
    if 'p' in f:
        P = poly_of(f)
        for d in doors:
            # a door of this room lies along its wall: both ends on the outline
            if all(P.boundary.distance(Point(c)) < 2.5 for c in d.coords):
                m = d.interpolate(0.5, normalized=True); cands.append((m.x, m.y, 'door'))
        if not cands:
            for region, how in ((g['corridor'], 'corridor'), (g['outdoor'], 'outside')):
                if region.is_empty: continue
                shared = P.boundary.intersection(region.buffer(1.2))
                segs = [s for s in (shared.geoms if hasattr(shared, 'geoms') else [shared]) if s.geom_type == 'LineString' and s.length > 8]
                if segs:
                    s = max(segs, key=lambda s: s.length); m = s.interpolate(0.5, normalized=True); cands.append((m.x, m.y, how))
                    break
        if not cands:
            c = P.representative_point(); cands.append((c.x, c.y, 'nearest'))
    else:
        cands.append((f['a'][0], f['a'][1], 'pin'))
    return cands
def find_entrances():
    ent = {}
    for key in B['floors']:
        for f in geom[key]['feats']:
            pl = f.get('pl')
            # the boxes of 4A and 4B inside 第1体育館 stand there in the rain only (wx): no way in for a route
            if not pl or f.get('wx'): continue
            pts = []
            for x, y, how in entrance_candidates(key, f):
                nw = nearest_walk(key, x, y, level=True)
                if nw and [round(nw[0], 1), round(nw[1], 1)] not in [p[:2] for p in pts]: pts.append([round(nw[0], 1), round(nw[1], 1), how])
            if not pts:
                log('NO ENTRANCE', key, f['i'], pl); continue
            ent.setdefault(pl, []).append({'f': key, 'fid': f['i'], 'pts': pts})
    return ent
entrances = find_entrances()

# ------------------------------------------------------------------ keep only what can be reached from the root
def flood(seeds):
    seen = {k: np.zeros_like(geom[k]['grid'], dtype=bool) for k in order}
    LINK = {}
    for l in links:
        a = (l['a'][0],) + cell_of(*l['a']); b = (l['b'][0],) + cell_of(*l['b'])
        LINK.setdefault(a, []).append(b); LINK.setdefault(b, []).append(a)
    stack = list(seeds)
    for k, c, r in stack: seen[k][r, c] = True
    while stack:
        k, c, r = stack.pop()
        g = geom[k]['grid']; ny, nx = g.shape
        for dc in (-1, 0, 1):
            for dr in (-1, 0, 1):
                if not dc and not dr: continue
                cc, rr = c + dc, r + dr
                if 0 <= cc < nx and 0 <= rr < ny and g[rr, cc] and not seen[k][rr, cc]:
                    if dc and dr and not (g[r, cc] and g[rr, c]): continue
                    seen[k][rr, cc] = True; stack.append((k, cc, rr))
        for (k2, c2, r2) in LINK.get((k, c, r), []):
            if not seen[k2][r2, c2]: seen[k2][r2, c2] = True; stack.append((k2, c2, r2))
    return seen
root = None
for pl in ROOT_PLACES:
    if pl in entrances:
        e = entrances[pl][0]; root = (e['f'],) + cell_of(e['f'], e['pts'][0][0], e['pts'][0][1]); log('root place', pl, root); break
if root is None: raise SystemExit('no root place has an entrance')
seen = flood([root])
for k in order:
    before = int(geom[k]['grid'].sum()); geom[k]['grid'] &= seen[k]
    log(k, 'reachable cells', int(geom[k]['grid'].sum()), 'of', before)
links = find_links()        # endpoints again, now on reachable cells only
entrances = find_entrances()
all_places = sorted(set(f['pl'] for k in order for f in geom[k]['feats'] if f.get('pl')))
log('entrances for', len(entrances), 'of', len(all_places), 'mapped places; without:', [p for p in all_places if p not in entrances])
for pl, ents in sorted(entrances.items()):
    for e in ents:
        f = next(x for x in geom[e['f']]['feats'] if x['i'] == e['fid'])
        far = []
        for x, y, how in e['pts']:
            ref = poly_of(f) if 'p' in f else Point(f['a'])
            d = ref.distance(Point(x, y))
            if d > 30: far.append((how, round(d)))
        log('  %-10s %-4s %-14s %s%s' % (pl, e['f'], e['fid'], ' '.join(p[2] for p in e['pts']), ('  FAR ' + str(far)) if far else ''))

# facilities that are not festival places: one arrival point each
feat_pts = {}
for key in order:
    for f in geom[key]['feats']:
        if f.get('pl') or f['k'] not in ('wc', 'wc_acc', 'ev', 'info', 'ticket', 'wcp', 'accp', 'evp'): continue
        got = None
        cands = entrance_candidates(key, f)
        if f['i'] in LIFT_MOUTH: cands = [LIFT_MOUTH[f['i']] + ('door',)] + list(cands)     # in front of the lift's door
        for x, y, how in cands:
            nw = nearest_walk(key, x, y, level=True)
            if nw: got = [key, round(nw[0], 1), round(nw[1], 1)]; break
        if got: feat_pts[f['i']] = got
        else: log('NO ARRIVAL POINT', key, f['i'], f['k'])
log('facility arrival points', len(feat_pts))

for key in order:
    grid = geom[key]['grid']; ny, nx = grid.shape; gx0, gy0 = geom[key]['g0']
    step = grid & geom[key]['step']
    floors_out[key] = {'x0': gx0, 'y0': gy0, 'nx': nx, 'ny': ny, 'bits': base64.b64encode(np.packbits(grid, axis=None).tobytes()).decode()}
    if step.any(): floors_out[key]['steps'] = base64.b64encode(np.packbits(step, axis=None).tobytes()).decode()
    log(key, 'cells on steps or stair flights', int(step.sum()))
json.dump({'cell': CELL, 'floors': floors_out, 'links': links, 'entrances': entrances, 'feats': feat_pts, 'forced': FORCED}, open(f'{S}/out/nav.json', 'w'), ensure_ascii=False)
open(f'{S}/out/nav.report.txt', 'w').write('\n'.join(REPORT) + '\n')
