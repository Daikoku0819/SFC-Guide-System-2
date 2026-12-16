#!/usr/bin/env python3
"""Convert the traced campus map (geo/campus.json) into the app's campus layer (build/campus_app.json)."""
import json, sys, os
S = os.path.dirname(os.path.abspath(__file__))
src = json.load(open(f'{S}/geo/campus.json', encoding='utf-8'))
feats = src['features']
R = lambda v: round(float(v) * 2) / 2
def flat(pts):
    out = []
    for x, y in pts: out += [R(x), R(y)]
    return out

POI = {
    'c-poi-school': {'t': '湘南藤沢中・高等部', 'd': ['文化祭の会場です。飲食エリアは校内の第1体育館にあります。'], 'go': 'building'},
    'c-poi-kosei': {'t': '厚生棟', 'shop': 'kosei'},
    'c-poi-subway': {'t': 'SUBWAY', 'shop': 'subway'},
    'c-poi-bus': {'t': 'バス停（慶應大学本館前）', 'lb': 'バス停', 'd': ['バス時刻表はパンフレットの32ページ以降にありますが、このガイドには収録していません。']},
}
KIND = {'ground': 'ground', 'grass': 'grass', 'trees': 'trees', 'water': 'water', 'field': 'field', 'court': 'court',
        'building': 'building', 'bwall': 'bwall', 'area': 'area', 'road': 'road', 'route': 'route', 'poi': 'poi', 'label': 'label'}
out = []; xs = []; ys = []; skipped = []
for f in feats:
    k = KIND.get(f['kind'])
    if not k: skipped.append((f['id'], f['kind'])); continue
    o = {'i': f['id'], 'k': k}
    if 'poly' in f:
        if len(f['poly']) < 3: skipped.append((f['id'], 'short poly')); continue
        o['p'] = [flat(f['poly'])]
        if k == 'road': o['k'] = 'pave'
        if k in ('building', 'bwall') and f['id'].startswith('c-sch-'): o['sub'] = 'school'
        for x, y in f['poly']: xs.append(x); ys.append(y)
    elif 'line' in f:
        o['l'] = flat(f['line'])
        if k == 'road': o['w'] = f.get('width', 8)
        for x, y in f['line']: xs.append(x); ys.append(y)
    elif 'at' in f:
        o['a'] = [R(f['at'][0]), R(f['at'][1])]
        if k == 'poi':
            if f['id'] not in POI: skipped.append((f['id'], 'unknown poi')); continue
            o.update(POI[f['id']])
        elif k == 'label':
            o['n'] = [f.get('name', '')]
    out.append(o)
m = 30
bbox = [R(min(xs) - m), R(min(ys) - m), R(max(xs) + m), R(max(ys) + m)]
# first view: the school, the shops and the bus stop
px = [o['a'][0] for o in out if o['k'] == 'poi']; py = [o['a'][1] for o in out if o['k'] == 'poi']
for o in out:
    if o['k'] == 'area':
        px += o['p'][0][0::2]; py += o['p'][0][1::2]
focus = [R(min(px) - 60), R(min(py) - 60), R(max(px) + 60), R(max(py) + 70)]
json.dump({'bbox': bbox, 'focus': focus, 'features': out}, open(f'{S}/out/campus_app.json', 'w', encoding='utf-8'), ensure_ascii=False)
print('campus features', len(out), 'bbox', bbox, 'skipped', skipped)
missing = [k for k in POI if k not in [o['i'] for o in out]]
if missing: print('MISSING POI', missing)
