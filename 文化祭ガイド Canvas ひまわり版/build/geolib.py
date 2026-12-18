"""Shared geometry helpers for the map integration step."""
import json, math
import numpy as np
from shapely.geometry import Polygon, MultiPolygon, LineString, Point, box
from shapely.ops import unary_union
from shapely import affinity

SOLID = ('room', 'venue', 'facility', 'closed', 'wc', 'wc_acc', 'ev', 'stairs', 'floor')


def load(path):
    d = json.load(open(path, encoding='utf-8'))
    return d['features'] if isinstance(d, dict) else d


def fit_affine(src, dst, similarity=False):
    """Least-squares transform taking src points to dst points. Returns 2x3 matrix."""
    src = np.asarray(src, float); dst = np.asarray(dst, float)
    if similarity:
        # x' = a x - b y + tx ; y' = b x + a y + ty
        A = []; b = []
        for (x, y), (u, v) in zip(src, dst):
            A.append([x, -y, 1, 0]); b.append(u)
            A.append([y, x, 0, 1]); b.append(v)
        a, bb, tx, ty = np.linalg.lstsq(np.asarray(A), np.asarray(b), rcond=None)[0]
        return np.array([[a, -bb, tx], [bb, a, ty]])
    A = np.hstack([src, np.ones((len(src), 1))])
    mx = np.linalg.lstsq(A, dst[:, 0], rcond=None)[0]
    my = np.linalg.lstsq(A, dst[:, 1], rcond=None)[0]
    return np.vstack([mx, my])


def fit_axis(src, dst):
    """Axis-preserving transform (independent scale + offset per axis, no rotation/shear)."""
    src = np.asarray(src, float); dst = np.asarray(dst, float)
    out = np.zeros((2, 3))
    for ax in (0, 1):
        A = np.vstack([src[:, ax], np.ones(len(src))]).T
        s, t = np.linalg.lstsq(A, dst[:, ax], rcond=None)[0]
        out[ax, ax] = s; out[ax, 2] = t
    return out


def apply_m(m, pts):
    pts = np.asarray(pts, float)
    return (pts @ m[:, :2].T) + m[:, 2]


def residuals(m, src, dst):
    return np.linalg.norm(apply_m(m, src) - np.asarray(dst, float), axis=1)


def transform_feature(f, m):
    g = dict(f)
    for key in ('poly', 'line'):
        if key in f:
            g[key] = [[float(x), float(y)] for x, y in apply_m(m, f[key])]
    for key in ('at', 'tip'):
        if key in f:
            g[key] = [float(v) for v in apply_m(m, [f[key]])[0]]
    return g


def cluster_values(vals, tol):
    """1-D clustering: returns dict value -> cluster mean (rounded)."""
    vs = sorted(set(vals))
    out = {}
    group = []
    def flush():
        if not group: return
        mean = sum(group) / len(group)
        for v in group: out[v] = mean
    for v in vs:
        if group and v - group[-1] > tol:
            flush(); group = []
        group.append(v)
    flush()
    return out


def largest_rect(poly, cell=3.0, aspect_bias=1.0):
    """Approximate largest axis-aligned rectangle inside a shapely polygon (grid search).
    Returns (cx, cy, w, h)."""
    minx, miny, maxx, maxy = poly.bounds
    nx = max(1, int(math.ceil((maxx - minx) / cell))); ny = max(1, int(math.ceil((maxy - miny) / cell)))
    if nx * ny > 400000:
        cell = math.sqrt((maxx - minx) * (maxy - miny) / 400000.0)
        nx = max(1, int(math.ceil((maxx - minx) / cell))); ny = max(1, int(math.ceil((maxy - miny) / cell)))
    from shapely import contains_xy
    xs = minx + (np.arange(nx) + 0.5) * cell; ys = miny + (np.arange(ny) + 0.5) * cell
    X, Y = np.meshgrid(xs, ys)
    inside = contains_xy(poly, X, Y)
    # shrink by one cell to stay clear of the walls
    best = (0, 0, 0, 0, 0)
    heights = np.zeros(nx, int)
    for r in range(ny):
        heights = np.where(inside[r], heights + 1, 0)
        stack = []
        for c in range(nx + 1):
            h = heights[c] if c < nx else 0
            start = c
            while stack and stack[-1][1] >= h:
                s0, h0 = stack.pop()
                w = c - s0
                score = (w * h0) * (min(w, h0 * aspect_bias) / max(w, h0 * aspect_bias)) ** 0.35 if h0 else 0
                if score > best[0]:
                    best = (score, s0, r - h0 + 1, w, h0)
                start = s0
            stack.append((start, h))
    _, c0, r0, w, h = best
    if w == 0:
        c = poly.representative_point()
        return (c.x, c.y, (maxx - minx) * 0.5, (maxy - miny) * 0.5)
    return (minx + (c0 + w / 2.0) * cell, miny + (r0 + h / 2.0) * cell, w * cell, h * cell)


def dominant_angle(coords):
    """Angle (deg, in [-45,45)) of the longest edges of a ring, modulo 90."""
    acc = {}
    n = len(coords)
    for i in range(n):
        x0, y0 = coords[i]; x1, y1 = coords[(i + 1) % n]
        L = math.hypot(x1 - x0, y1 - y0)
        if L < 1e-6: continue
        a = math.degrees(math.atan2(y1 - y0, x1 - x0)) % 90.0
        if a >= 45: a -= 90
        key = round(a)
        acc[key] = acc.get(key, 0) + L
    if not acc: return 0.0
    k = max(acc, key=acc.get)
    # refine: length-weighted mean of angles near the winner
    num = den = 0.0
    for i in range(n):
        x0, y0 = coords[i]; x1, y1 = coords[(i + 1) % n]
        L = math.hypot(x1 - x0, y1 - y0)
        if L < 1e-6: continue
        a = math.degrees(math.atan2(y1 - y0, x1 - x0)) % 90.0
        if a >= 45: a -= 90
        if abs(a - k) <= 3: num += a * L; den += L
    return num / den if den else float(k)


def label_box(coords):
    """Label placement for a polygon: returns dict c=[x,y], lw, lh, lr (rotation in degrees)."""
    poly = Polygon(coords)
    if not poly.is_valid: poly = poly.buffer(0)
    ang = dominant_angle(coords)
    if abs(ang) < 4:
        cx, cy, w, h = largest_rect(poly)
        return {'c': [round(cx, 1), round(cy, 1)], 'lw': round(w, 1), 'lh': round(h, 1)}
    c0 = poly.centroid
    rot = affinity.rotate(poly, -ang, origin=(c0.x, c0.y))
    cx, cy, w, h = largest_rect(rot)
    p = affinity.rotate(Point(cx, cy), ang, origin=(c0.x, c0.y))
    return {'c': [round(p.x, 1), round(p.y, 1)], 'lw': round(w, 1), 'lh': round(h, 1), 'lr': round(ang, 1)}


def treads(coords, run, step=9.0):
    """Tread lines of a stair polygon. run='x': walking along x, tread lines are vertical."""
    poly = Polygon(coords)
    if not poly.is_valid: poly = poly.buffer(0)
    ang = dominant_angle(coords)
    c0 = poly.centroid
    work = affinity.rotate(poly, -ang, origin=(c0.x, c0.y)) if abs(ang) >= 4 else poly
    minx, miny, maxx, maxy = work.bounds
    out = []
    if run == 'x':
        n = max(2, int(round((maxx - minx) / step)))
        for i in range(1, n):
            x = minx + (maxx - minx) * i / n
            seg = work.intersection(LineString([(x, miny - 1), (x, maxy + 1)]))
            out += _segs(seg)
    else:
        n = max(2, int(round((maxy - miny) / step)))
        for i in range(1, n):
            y = miny + (maxy - miny) * i / n
            seg = work.intersection(LineString([(minx - 1, y), (maxx + 1, y)]))
            out += _segs(seg)
    res = []
    for (x0, y0), (x1, y1) in out:
        if abs(ang) >= 4:
            a = affinity.rotate(Point(x0, y0), ang, origin=(c0.x, c0.y)); b = affinity.rotate(Point(x1, y1), ang, origin=(c0.x, c0.y))
            x0, y0, x1, y1 = a.x, a.y, b.x, b.y
        res += [round(x0, 1), round(y0, 1), round(x1, 1), round(y1, 1)]
    return res


def _segs(g):
    if g.is_empty: return []
    if g.geom_type == 'LineString':
        cs = list(g.coords)
        return [(cs[0], cs[-1])] if len(cs) >= 2 else []
    if hasattr(g, 'geoms'):
        out = []
        for s in g.geoms: out += _segs(s)
        return out
    return []


def rings_of(geom, ndigits=1):
    """Shapely (Multi)Polygon -> list of polygons, each a list of flat rings [x,y,...]."""
    polys = []
    if geom.is_empty: return polys
    geoms = geom.geoms if hasattr(geom, 'geoms') else [geom]
    for g in geoms:
        if g.geom_type != 'Polygon' or g.area < 1: continue
        rings = [flat(g.exterior.coords, ndigits)]
        for hole in g.interiors:
            if Polygon(hole).area >= 4: rings.append(flat(hole.coords, ndigits))
        polys.append(rings)
    return polys


def flat(coords, ndigits=1):
    cs = list(coords)
    if len(cs) > 1 and cs[0] == cs[-1]: cs = cs[:-1]
    cs = drop_collinear(cs)
    out = []
    for x, y in cs:
        out += [num(x, ndigits), num(y, ndigits)]
    return out


def num(v, ndigits=1):
    r = round(float(v), ndigits)
    return int(r) if r == int(r) else r


def drop_collinear(cs, eps=0.05, tol=0.15):
    """Clean a closed ring: merge points that (nearly) coincide, then drop every point that lies on the straight
    line between its neighbours. Each point is tested against the last vertex that was KEPT; testing against the
    original neighbours lets both points of a near-duplicate pair vote each other out, which once reduced the
    outline of a whole building to five points."""
    if len(cs) < 4: return cs
    pts = []
    for p in cs:
        if pts and math.hypot(p[0] - pts[-1][0], p[1] - pts[-1][1]) < tol: continue
        pts.append(p)
    while len(pts) > 3 and math.hypot(pts[0][0] - pts[-1][0], pts[0][1] - pts[-1][1]) < tol: pts.pop()
    changed = True
    while changed and len(pts) > 3:
        changed = False
        out = []
        n = len(pts)
        for i in range(n):
            p0 = out[-1] if out else pts[i - 1]; p1 = pts[i]; p2 = pts[(i + 1) % n]
            cross = (p1[0] - p0[0]) * (p2[1] - p1[1]) - (p1[1] - p0[1]) * (p2[0] - p1[0])
            d = math.hypot(p2[0] - p0[0], p2[1] - p0[1])
            if d > 1e-9 and abs(cross) / d < eps and (p1[0] - p0[0]) * (p2[0] - p1[0]) + (p1[1] - p0[1]) * (p2[1] - p1[1]) >= 0:
                changed = True
                continue
            out.append(p1)
        if len(out) < 3: break
        pts = out
    return pts if len(pts) >= 3 else cs
