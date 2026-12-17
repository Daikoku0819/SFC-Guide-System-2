#!/usr/bin/env python3
"""Hand-authored additions to the integrated plan: ticket booths (p.15 sketch) and the inside of gym 1 (p.28 diagram).

Positions are computed from the traced geometry, so they follow it when the traces change.
"""
import math


def _bbox(f):
    xs = f['p'][0][0::2]; ys = f['p'][0][1::2]
    return min(xs), min(ys), max(xs), max(ys)


def _R(v):
    r = round(float(v) * 2) / 2.0
    return int(r) if r == int(r) else r


def build(OUTF, log):
    out = {'1F': []}
    F1 = OUTF.get('1F', [])
    def by_place(pl):
        return next((f for f in F1 if f.get('pl') == pl and 'p' in f), None)
    gym1, gym2, gym3, r150 = by_place('gym1'), by_place('gym2'), by_place('gym3'), by_place('r150')
    note = '位置はパンフレット p.15の略図から読み取った目安です。'

    # ---- ticket booths
    if r150:
        x0, y0, x1, y1 = _bbox(r150)
        # the door of room 150 on its north wall, if one was traced
        door = None
        for f in F1:
            if f['k'] != 'opening' or not f.get('dr'): continue
            l = f['l']; mx, my = (l[0] + l[2]) / 2, (l[1] + l[3]) / 2
            if abs(my - y0) < 4 and x0 - 2 <= mx <= x1 + 2 and (door is None or mx < door[0]): door = (mx, my)
        # the sketch puts the booth above the left end of the room's north wall, in the foyer
        px, py = (door[0], door[1] - 28) if door else (x0 + (x1 - x0) * 0.12, y0 - 30)
        out['1F'].append({'i': 'x-ticket-150', 'k': 'ticket', 'a': [_R(px), _R(py)], 't': '当日券配布ブース（150番教室前）',
                          'd': ['150番教室公演の当日券を配布します。開演15分前に配布は終了します。', note]})
        log('ticket booth 150 at', _R(px), _R(py), 'door' if door else 'no door found')
    else: log('EXTRAS: room 150 not found, no ticket booth')
    if gym1:
        x0, y0, x1, y1 = _bbox(gym1)
        px, py = x0 - 20, y0 + (y1 - y0) * 0.34
        out['1F'].append({'i': 'x-ticket-gym1', 'k': 'ticket', 'a': [_R(px), _R(py)], 't': '当日券配布ブース（第1体育館前）',
                          'd': ['第2体育館公演の当日券を配布します。開演15分前に配布は終了します。', note]})
        log('ticket booth gym1 at', _R(px), _R(py))
    else: log('EXTRAS: gym 1 not found, no ticket booth')
    if gym2 and gym3:
        ax0, ay0, ax1, ay1 = _bbox(gym2); bx0, by0, bx1, by1 = _bbox(gym3)
        px, py = ax1 + (bx0 - ax1) * 0.08, ay0 - 50
        out['1F'].append({'i': 'x-ticket-gym3', 'k': 'ticket', 'a': [_R(px), _R(py)], 't': '当日券配布ブース（第3体育館前）',
                          'd': ['第3体育館公演の当日券を配布します。開演15分前に配布は終了します。', note]})
        log('ticket booth gym3 at', _R(px), _R(py))
    else: log('EXTRAS: gym 2 or 3 not found, no ticket booth')

    # ---- inside gym 1 (p.28 "第1体育館内の拡大図"; the diagram is turned so that its left side is north)
    if gym1:
        x0, y0, x1, y1 = _bbox(gym1); W = x1 - x0; H = y1 - y0
        LOD = 0.85     # shapes appear from this scale
        LMIN = 1.25    # labels appear from this scale
        # The food entrance is the gym's own door on the west wall (p.29: 左上図中の扉マーク = 左下図中の☆マーク).
        # The diagram is not to scale along that wall: it draws the entrance at 0.41..0.50 of its length, the
        # 1F plan prints the door at 0.17..0.27. What stands on the west wall north of the entrance is placed
        # relative to the traced door, in the diagram's order (lawn side: counter, bin | door | 生協), and the
        # entrance label is anchored at the door.
        DOOR_HALF = 21     # half the printed double door (y 1655..1698 on the 1F plan)
        dy = None
        for f in F1:
            if f['k'] != 'opening' or not f.get('dr'): continue
            l = f['l']
            if abs(l[0] - x0) < 2 and abs(l[2] - x0) < 2 and y0 < min(l[1], l[3]) and max(l[1], l[3]) < y1:
                dy = (l[1] + l[3]) / 2
        if dy is None: log('EXTRAS: west door of gym 1 not found, interior left in the proportions of the diagram')
        kn = (dy - DOOR_HALF - y0) / (0.41 * H) if dy is not None else 1.0   # squeeze of the stretch north of the door
        def rect(u0, u1, v0, v1):
            # u runs north -> south, v runs west -> east, both 0..1
            ax, bx = x0 + v0 * W, x0 + v1 * W; ay, by = y0 + u0 * H, y0 + u1 * H
            return [[_R(ax), _R(ay), _R(bx), _R(ay), _R(bx), _R(by), _R(ax), _R(by)]]
        def zone(i, kind, u0, u1, v0, v1, lines=None, sub=None):
            p = rect(u0, u1, v0, v1)
            o = {'i': i, 'k': kind, 'p': p, 'lod': LOD}
            if sub: o['sub'] = sub
            if lines:
                xs = p[0][0::2]; ys = p[0][1::2]
                o['n'] = lines; o['c'] = [_R((min(xs) + max(xs)) / 2), _R((min(ys) + max(ys)) / 2)]
                o['lw'] = _R(max(xs) - min(xs)); o['lh'] = _R(max(ys) - min(ys)); o['lmin'] = LMIN
            out['1F'].append(o)
        zone('x-g1-shut', 'zone', 0.452, 1.0, 0.60, 1.0, None, 'shut')
        zone('x-g1-seat210', 'zone', 0.042, 0.926, 0.23, 0.55, ['座席', '210席'])
        zone('x-g1-seat78', 'zone', 0.044, 0.416, 0.662, 0.90, ['座席 78席', '晴天時のみ'])
        zone('x-g1-stall-a', 'stall', 0.038 * kn, 0.277 * kn, 0.028, 0.075)
        zone('x-g1-stall-b', 'stall', 0.626, 0.926, 0.010, 0.057)
        zone('x-g1-bin-a', 'stall', 0.318 * kn, 0.41 * kn, 0.0, 0.067, None, 'bin')
        zone('x-g1-bin-b', 'stall', 0.953, 0.997, 0.36, 0.51, None, 'bin')
        def label(i, u, v, text, rot=0):
            out['1F'].append({'i': i, 'k': 'label', 'a': [_R(x0 + v * W), _R(y0 + u * H)], 'n': text if isinstance(text, list) else [text], 'minS': LMIN, 'fs': 10.5, 'sub': 'note', **({'lr': rot} if rot else {})})
        if dy is not None: label('x-g1-l-stall-a', 0.158 * kn, 0.151, ['タブリエ', 'SUBWAY'])
        else: label('x-g1-l-stall-a', 0.158, 0.135, 'タブリエ・SUBWAY', 90)
        label('x-g1-l-stall-b', 0.776, 0.117, '生協', 90)
        if dy is not None: label('x-g1-l-bin-a', 0.364 * kn, 0.136, 'ゴミ箱')
        else: label('x-g1-l-bin-a', 0.364, 0.125, 'ゴミ箱', 90)
        label('x-g1-l-bin-b', 0.93, 0.435, 'ゴミ箱')
        out['1F'].append({'i': 'x-g1-l-in', 'k': 'label', 'a': [_R(x0 - 22), _R(dy)] if dy is not None else [_R(x0 - 46), _R(y0 + 0.36 * H)], 'n': ['飲食出入口'], 'minS': LMIN, 'fs': 10.5, 'sub': 'note', 'lr': 90})
        # The two side exits get their names and nothing else. The diagram on p.28 prints the names across wall
        # lines that are not broken, and the 1F plan (p.8) draws both walls without a gap, so no door is drawn:
        # its place and width would be invented. A gap would also be a way in for the route search, and p.29 lets
        # visitors in at 飲食出入口 only (one-way traffic). The names stand where the diagram has them along the walls.
        label('x-g1-l-out-n', -0.035, 0.63, '芝生側出口')
        label('x-g1-l-out-s', 1.035, 0.57, '第2体育館側出口')
        # once the interior is drawn, the venue name moves to the top of the main seating zone
        # so that it neither crosses the dashed outline nor disappears when zoomed in
        gym1['lmax'] = LOD
        out['1F'].append({'i': 'x-g1-l-name', 'k': 'label', 'a': [_R(x0 + 0.39 * W), _R(y0 + 0.115 * H)],
                          'n': ['第1体育館', '飲食エリア'], 'minS': LOD, 'fs': 11.5, 'sub': 'venue'})
        log('gym 1 interior added', len([o for o in out['1F'] if o['i'].startswith('x-g1')]), 'features; gym bbox', [x0, y0, x1, y1])
    return out
