#!/usr/bin/env python3
"""Add the courtyard (中庭) of 1F to data/map.js as a shape of its own (kind 'yard'), so that the map can paint it as
the walkable ground it is. The traced plan has no shape there: the courtyard is what is left between the wings.
It is worked out from the plan itself: inside the convex hull of the buildings' outlines, everything that no shape of
1F covers, and of that the part that holds the label 中庭 (which takes in the open ground round the pool and the lawn,
all white paper in the pamphlet as the corridors are). Nothing else of the data changes, except that an opening in a
wall that gives on the courtyard is drawn in the walkway's colour (sub 'on-walk', as assemble.py does for walkways).
Run after assemble.py (build_map.sh does); running it again gives the same result."""
import json, os, sys
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union

S = os.path.dirname(os.path.abspath(__file__))
P = sys.argv[1] if len(sys.argv) > 1 else os.path.join(S, '..', 'data', 'map.js')
src = open(P, encoding='utf-8').read()
pre, body = src.split('window.MAPDATA = ', 1)
data = json.loads(body.rstrip().rstrip(';'))
B = data['building']
feats = [f for f in B['layers']['1F']['features'] if f['k'] != 'yard']


def shape(rings):
    """Rings filled even-odd, as the map draws them."""
    g = None
    for r in rings:
        pts = list(zip(r[0::2], r[1::2]))
        if len(pts) < 3: continue
        q = Polygon(pts).buffer(0)
        g = q if g is None else g.symmetric_difference(q)
    return g


outline = unary_union([shape(gh['p']) for gh in B['ghost'] if gh.get('fill')])
drawn = unary_union([outline] + [shape(f['p']) for f in feats if f.get('p') and f['k'] not in ('bldg', 'label')])
# shapes that only touch leave hairline gaps between them: closed by 1.5 units, less than a wall's width
drawn = drawn.buffer(1.5, join_style=2).buffer(-1.5, join_style=2)
free = outline.convex_hull.difference(drawn)
label = next(f for f in feats if f['k'] == 'label' and f.get('n') == ['中庭'])
parts = list(free.geoms) if hasattr(free, 'geoms') else [free]
yard = next(g for g in parts if g.contains(Point(label['a'])))
yard = yard.simplify(0.5, preserve_topology=True)


def ring(cs):
    out = []
    for x, y in list(cs)[:-1]: out += [round(x, 1), round(y, 1)]
    return out


f = {'i': '1F-yard', 'k': 'yard', 'p': [ring(yard.exterior.coords)] + [ring(h.coords) for h in yard.interiors]}
n = 0
for o in feats:
    if o['k'] == 'opening' and o.get('sub') == 'on-ground' and len(o.get('l', [])) >= 4:
        l = o['l']
        if yard.buffer(4).contains(Point((l[0] + l[-2]) / 2, (l[1] + l[-1]) / 2)): o['sub'] = 'on-walk'; n += 1
B['layers']['1F']['features'] = [f] + feats
open(P, 'w', encoding='utf-8').write(pre + 'window.MAPDATA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
print('yard on 1F:', round(yard.area), 'units, %d rings;' % len(f['p']), n, 'openings on it now on-walk')
