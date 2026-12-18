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
    # Some shapes hold in one weather only (wx: 'dry' or 'rain'): the map shows them while the rain programme is off
    # or on (app.js, syncWeather). The organisers' corrections (「座席数を雨天時210晴天時288に訂正」「マップ拡大時の
    # 表示を晴天時は288席、雨天時は晴天時78席の位置に4A、4Bのボックスを移動」「4A,4Bのマークの位置は第一体育館の
    # 右側(晴天時78席だった位置)に配置」):
    #   fair: the seats are the two blocks of the diagram, 288 in all, named on the large block; the small block on
    #         the right is seating too ('座席');
    #   rain: the large block holds 210; the small block's place takes the two outdoor class projects 4A and 4B,
    #         each a box of its own (kind 'room' with the place of its project on the lawn, pl lawn-a / lawn-b: the
    #         map names, colours and opens it as it does their squares on the lawn).
    if gym1:
        x0, y0, x1, y1 = _bbox(gym1); W = x1 - x0; H = y1 - y0
        LOD = 0.85     # shapes appear from this scale
        LMIN = 1.25    # labels appear from this scale
        # The food entrance is the gym's own door on the west wall (p.29: 左上図中の扉マーク = 左下図中の☆マーク), in
        # the middle of that wall (overrides.py; p.29 「第1体育館中央にある飲食出入口」). What stands on the west wall north
        # of it is placed from the door, in the diagram's order and as the organisers asked (「飲食入り口とゴミ箱を…
        # 左の辺の中央付近へ移動し、Subwayをその上段にボックスで表示」): from the north, the counter of タブリエ where
        # the diagram has it, then SUBWAY as a box of its own with its name inside (it reaches from the counters' line
        # to near the seats), the bin, the door; 生協 south of the door as before. The entrance label is anchored at
        # the door.
        DOOR_HALF = 21     # half the printed double door (y 1655..1698 on the 1F plan)
        GAP = 6.5          # between two things along the wall, as the diagram leaves between the counter and the bin
        dy = None
        for f in F1:
            if f['k'] != 'opening' or not f.get('dr'): continue
            l = f['l']
            if abs(l[0] - x0) < 2 and abs(l[2] - x0) < 2 and y0 < min(l[1], l[3]) and max(l[1], l[3]) < y1:
                dy = (l[1] + l[3]) / 2
        if dy is None:
            dy = y0 + 0.5 * H
            log('EXTRAS: west door of gym 1 not found, interior placed from the middle of the west wall')
        def box(i, kind, ax, ay, bx, by, lines=None, sub=None, wx=None, extra=None):
            p = [[_R(ax), _R(ay), _R(bx), _R(ay), _R(bx), _R(by), _R(ax), _R(by)]]
            o = {'i': i, 'k': kind, 'p': p}
            if kind != 'room': o['lod'] = LOD
            if sub: o['sub'] = sub
            if wx: o['wx'] = wx
            if lines:
                o['n'] = lines; o['c'] = [_R((ax + bx) / 2), _R((ay + by) / 2)]
                o['lw'] = _R(bx - ax); o['lh'] = _R(by - ay)
                if kind != 'room': o['lmin'] = LMIN
            if extra: o.update(extra)
            out['1F'].append(o)
            return o
        def zone(i, kind, u0, u1, v0, v1, lines=None, sub=None, wx=None):
            # u runs north -> south, v runs west -> east, both 0..1
            return box(i, kind, x0 + v0 * W, y0 + u0 * H, x0 + v1 * W, y0 + u1 * H, lines, sub, wx)
        zone('x-g1-shut', 'zone', 0.452, 1.0, 0.60, 1.0, None, 'shut')
        zone('x-g1-seat', 'zone', 0.042, 0.926, 0.23, 0.55, ['座席 288席', '（右側を含む）'], None, 'dry')
        zone('x-g1-seat210', 'zone', 0.042, 0.926, 0.23, 0.55, ['座席', '210席'], None, 'rain')
        s78 = zone('x-g1-seat78', 'zone', 0.044, 0.416, 0.662, 0.90, ['座席'], None, 'dry')
        # 4A and 4B in the rain: the block of the 78 seats, cut in two across, 4A to the north as on the lawn
        bx0, by0, bx1, by1 = s78['p'][0][0], s78['p'][0][1], s78['p'][0][4], s78['p'][0][5]
        mid, half_gap = (by0 + by1) / 2.0, 3
        box('x-g1-4a', 'room', bx0, by0, bx1, mid - half_gap, ['4A'], None, 'rain', {'pl': 'lawn-a'})
        box('x-g1-4b', 'room', bx0, mid + half_gap, bx1, by1, ['4B'], None, 'rain', {'pl': 'lawn-b'})
        # the west wall, north to south
        bin_b = dy - DOOR_HALF; bin_t = bin_b - 15
        sw_b = bin_t - GAP; sw_t = sw_b - 38.5
        box('x-g1-stall-a', 'stall', x0 + 0.028 * W, y0 + 6, x0 + 0.075 * W, y0 + 44.5)
        # SUBWAY: a counter of the same shape and size as タブリエ's, its name beside it as タブリエ's and 生協's
        # (the organisers: 「タブリエの机と同じ形、大きさに変更して、タブリエ・生協と書式を合わせて」)
        box('x-g1-stall-s', 'stall', x0 + 0.028 * W, sw_t, x0 + 0.075 * W, sw_b)
        box('x-g1-bin-a', 'stall', x0, bin_t, x0 + 0.067 * W, bin_b, None, 'bin')
        zone('x-g1-stall-b', 'stall', 0.626, 0.926, 0.010, 0.057)
        zone('x-g1-bin-b', 'stall', 0.953, 0.997, 0.36, 0.51, None, 'bin')
        def label_at(i, x, y, text, rot=0, wx=None):
            o = {'i': i, 'k': 'label', 'a': [_R(x), _R(y)], 'n': text if isinstance(text, list) else [text], 'minS': LMIN, 'fs': 10.5, 'sub': 'note'}
            if rot: o['lr'] = rot
            if wx: o['wx'] = wx
            out['1F'].append(o)
        def label(i, u, v, text, rot=0, wx=None):
            label_at(i, x0 + v * W, y0 + u * H, text, rot, wx)
        label_at('x-g1-l-stall-a', x0 + 41, y0 + 25.5, 'タブリエ')
        label_at('x-g1-l-stall-s', x0 + 41, (sw_t + sw_b) / 2, 'SUBWAY')
        label_at('x-g1-l-bin-a', x0 + 37, (bin_t + bin_b) / 2, 'ゴミ箱')
        label('x-g1-l-stall-b', 0.776, 0.117, '生協', 90)
        label('x-g1-l-bin-b', 0.93, 0.435, 'ゴミ箱')
        label_at('x-g1-l-in', x0 - 22, dy, '飲食出入口', 90)
        # The exits. The organisers asked for a gap in the north wall at the lawn-side exit, and in the rain one more
        # beside it, the way in for the class projects (「晴天時は芝生側出口の位置に穴を1つ追加し雨天時はその隣にクラス
        # 企画用出入口をもう一つ穴として追加して」). The lawn-side exit stands where the diagram names it (0.63 of the
        # wall); the class projects' door east of it, over their boxes. Both are drawn as openings in the wall but are
        # no door for the route search (no dr): p.29 lets visitors into the food area at 飲食出入口 only (one-way
        # traffic), and the class projects' door is there in the rain only. The south exit keeps its name only: the
        # diagram on p.28 prints the name across an unbroken wall and nothing asks for a gap there.
        OPEN_HALF = 8      # as wide as the doors of the plan (integrate.py door_openings: a double door is 16)
        ex = x0 + 0.63 * W
        out['1F'].append({'i': 'x-g1-d-out-n', 'k': 'opening', 'l': [_R(ex - OPEN_HALF), _R(y0), _R(ex + OPEN_HALF), _R(y0)]})
        cx = ex + 44.5
        out['1F'].append({'i': 'x-g1-d-class', 'k': 'opening', 'l': [_R(cx - OPEN_HALF), _R(y0), _R(cx + OPEN_HALF), _R(y0)], 'wx': 'rain'})
        # (the two names stand a little apart, each 3 off the middle of its gap, so that they clear each other from the
        # scale where they appear)
        label_at('x-g1-l-out-n', ex - 3, y0 - 14, '芝生側出口')
        label_at('x-g1-l-class', cx + 3, y0 - 17, ['クラス企画用', '出入口'], 0, 'rain')
        label('x-g1-l-out-s', 1.035, 0.57, '第2体育館側出口')
        # once the interior is drawn, the venue name moves to the top of the main seating zone
        # so that it neither crosses the dashed outline nor disappears when zoomed in
        gym1['lmax'] = LOD
        # seen from afar the name stands on the part of the hall south of the block of 4A and 4B (the rain boxes are
        # drawn at every scale) and keeps clear of them
        gym1['c'] = [_R((x0 + x1) / 2), _R((by1 + 4 + y1) / 2)]
        gym1['lh'] = _R(y1 - by1 - 4)
        out['1F'].append({'i': 'x-g1-l-name', 'k': 'label', 'a': [_R(x0 + 0.39 * W), _R(y0 + 0.115 * H)],
                          'n': ['第1体育館', '飲食エリア'], 'minS': LOD, 'fs': 11.5, 'sub': 'venue'})
        log('gym 1 interior added', len([o for o in out['1F'] if o['i'].startswith('x-g1')]), 'features; gym bbox', [x0, y0, x1, y1],
            'door at', _R(dy), '4A/4B at', [bx0, by0, bx1, by1])
    return out
