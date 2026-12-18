#!/usr/bin/env python3
"""Assemble data/map.js from build/building.json (+ build/campus_app.json, build/nav.json)."""
import json, os, sys
S = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'map.js')
data = {'version': 1, 'building': json.load(open(f'{S}/out/building.json', encoding='utf-8'))['building']}
for name, key in (('campus_app.json', 'campus'), ('nav.json', 'nav')):
    p = f'{S}/out/{name}'
    if os.path.exists(p) and not (key == 'nav' and '--no-nav' in sys.argv):
        data[key] = json.load(open(p, encoding='utf-8'))
if 'nav' in data:
    for n, fo in enumerate(data['nav'].pop('forced', [])):
        data['building']['layers'][fo['f']]['features'].append({'i': 'x-op-%d' % n, 'k': 'opening', 'l': fo['l']})
# An opening is drawn as a short stroke in the colour of the floor that hides the wall line under it.
# Where no open floor lies on either side it takes the colour of the surface outdoors instead: a gap in the outline
# of a covered walkway, or an edge between a closed (grey) area and the ground or a walkway. In floor colour such
# an edge showed as a white line beside the hatching. (The grey block between the gyms, which the print leaves
# without an outline, is kept out of the outline in overrides.py and needs no opening; the rule is for an opening
# that is traced on an edge of this kind all the same.)
def _surface_tags(layer):
    from shapely.geometry import Polygon, Point
    import math
    INDOOR = ('floor', 'stairs', 'ev', 'room', 'venue', 'facility', 'wc', 'wc_acc', 'water')
    polys = {'in': [], 'closed': [], 'walk': []}
    for f in layer['features']:
        if 'p' not in f: continue
        kind = 'in' if f['k'] in INDOOR else 'closed' if f['k'] == 'closed' else 'walk' if f['k'] in ('walkway', 'steps') else None
        if not kind: continue
        a = f['p'][0]; P = Polygon([(a[i], a[i + 1]) for i in range(0, len(a), 2)], [[(r[i], r[i + 1]) for i in range(0, len(r), 2)] for r in f['p'][1:]])
        polys[kind].append(P if P.is_valid else P.buffer(0))
    n = 0
    for f in layer['features']:
        if f['k'] != 'opening' or len(f.get('l', [])) < 4: continue
        l = f['l']; x0, y0, x1, y1 = l[0], l[1], l[-2], l[-1]
        L = math.hypot(x1 - x0, y1 - y0)
        if L < 0.5: continue
        nx, ny = -(y1 - y0) / L, (x1 - x0) / L; mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        sides = []
        for sgn in (1, -1):
            pt = Point(mx + nx * 3.5 * sgn, my + ny * 3.5 * sgn)
            sides.append(next((kind for kind in ('in', 'closed', 'walk') if any(P.contains(pt) for P in polys[kind])), 'ground'))
        if 'in' in sides: continue
        if sides == ['closed', 'closed']:
            print('opening', f['i'], 'lies between two closed areas: left in floor colour'); continue
        f['sub'] = 'on-walk' if 'walk' in sides else 'on-ground'; n += 1
    return n
if 'building' in data:
    for k, layer in data['building']['layers'].items():
        n = _surface_tags(layer)
        if n: print('openings without open floor on either side on', k, ':', n, [(f['i'], f['sub']) for f in layer['features'] if f['k'] == 'opening' and f.get('sub')])
head = '/* 校内マップの図形データ。パンフレットの平面図をなぞり直して作成。座標は1階平面図の画像ピクセルを基準にした相対値で、実寸ではない。 */\n'
js = head + 'window.MAPDATA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(OUT, 'w', encoding='utf-8').write(js)
print('wrote', OUT, len(js.encode()), 'bytes;', 'parts:', [k for k in data if k != 'version'])
