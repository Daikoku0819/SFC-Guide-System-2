#!/usr/bin/env python3
"""Corrections applied to the traced plans before they are integrated.

The traces follow the printed plans line by line. A few things that the print leaves out, or draws in a way
that would misguide the route search, are settled here in one place. Each entry says where it comes from.
The traced files in geo/ are never edited.
"""


def _find(feats, id_):
    for f in feats:
        if f['id'] == id_: return f
    return None


def apply(f1, f2, fb3, log):
    """f1: features of geo/1F.json, f2: of geo/2F.json, fb3: of geo/B1F-3F.json (page coordinates of each plan)."""
    n = 0

    # --- 1F, 共用棟: the lift is a closed box, and the stair lobby south of it is entered from the hall.
    # The 1F plan prints thick walls around the lift and around the lobby (797-860 x 1636-1731) and no door at
    # all, so the route search went through the lift cabin. The 2F plan shows the same staircase open towards
    # the hall across the landing in front of the flights. The opening is an inference and is listed as one.
    if _find(f1, 'w-ev') and _find(f1, 'w-wall-hall-ev'):
        f1.append({'id': 'x-w-ev-s', 'kind': 'wall', 'line': [[797, 1636], [860, 1636]],
                   'note': 'south wall of the lift box (printed thick); override'})
        f1.append({'id': 'x-o-evlobby', 'kind': 'opening', 'inferred': True, 'line': [[797, 1640], [797, 1657]],
                   'note': 'inferred doorway from the hall to the stair lobby (none is printed on 1F; 2F shows the landing open to the hall)'})
        n += 2
    else:
        log('OVERRIDE SKIPPED: 共用棟 lift / lobby features not found (w-ev, w-wall-hall-ev)')

    # --- 1F: the thin line down the west side of the courtyard steps is one line in print (y 1932-2182).
    # Traced as the outline of the steps for its upper part and as a wall for the lower part, it let routes
    # cross the side of the steps half way down. It is a wall for its whole length.
    f = _find(f1, 'e-w-steps')
    if f and f.get('line') and abs(f['line'][0][0] - 450) < 1.5:
        top = min(p[1] for p in f['line'])
        if top > 1940:
            x = f['line'][0][0]
            f['line'] = [[x, 1932], [x, max(p[1] for p in f['line'])]]
            f['note'] = (f.get('note', '') + ' | override: runs from the top of the steps (y 1932), as printed').strip(' |')
            n += 1
    else:
        log('OVERRIDE SKIPPED: e-w-steps not found')

    # --- 1F: the small box of steps at the corner of the walkway towards 西校舎 is walked across.
    # It is drawn like a staircase but joins two parts of the same level-free walkway and leads to no other floor;
    # as stairs with closed sides it left a notch in the walkway and a stray building outline around it.
    # It keeps its direction (run) so that its tread lines are drawn. The print divides the box into three treads:
    # upright lines at x 1151 (its west edge), 1156.5 and 1161.5, and on its east side the thin edge of the walkway
    # at 1166.5 (traced 1168), no wall (see below). Three treads on the 17 units of the trace put the two inner lines
    # at 1156.5 and 1162.5.
    f = _find(f1, 'n-t-steps')
    if f and f['kind'] == 'stairs':
        f['kind'] = 'steps'
        f['step'] = 5.7
        f['note'] = (f.get('note', '') + ' | override: outdoor steps, walkable; three treads as printed').strip(' |')
        n += 1
    else:
        log('OVERRIDE SKIPPED: n-t-steps not found or no longer stairs')

    # --- 1F: the small steps n-t-steps have a wall on their north and on their south side.
    # The print draws the top and the bottom of the box as thick as the walls they join: the wall from 教室棟
    # (y 1017) runs on across the top of the box to the upright line at x 1166, and the bottom (y 1031-1034) is
    # the same thick line that then turns down to the stair tower. Only the west and the east end are thin, like
    # the tread lines between them: one walks through the box from west to east. While the box was a stairs
    # polygon its own outline stood for the two walls. As walkable steps (above) it had none: routes cut through
    # it from north to south across both printed walls, and the lift-first search slipped round its corner over
    # one single cell, which is not reported as steps, instead of going round the stair tower.
    # The two traced wall lines that end at the box are drawn on along its sides, as printed.
    a = _find(f1, 'n-w-e1'); b = _find(f1, 'n-w-e2'); f = _find(f1, 'n-t-steps')
    if a and b and f and a.get('line') == [[1096, 1017], [1151, 1017]] and b.get('line') == [[1168, 1033], [1168, 1058]] \
            and f.get('poly') == [[1151, 1017], [1168, 1017], [1168, 1033], [1151, 1033]]:
        a['line'] = [[1096, 1017], [1168, 1017]]
        b['line'] = [[1151, 1033], [1168, 1033], [1168, 1058]]
        for w, side in ((a, 'north'), (b, 'south')):
            w['note'] = (w.get('note', '') + ' | override: runs on along the %s side of the small steps, as printed' % side).strip(' |')
        n += 1
    else:
        log('OVERRIDE SKIPPED: n-w-e1 / n-w-e2 / n-t-steps not as traced')

    # --- 1F: the grey block between and south of 第2体育館 and 第3体育館 is no part of the building outline.
    # The print gives it no outline of its own: on its north edge (y 1589), its south edge (y 2267) and the lower
    # part of its east edge (x 1874) the tint simply ends, and each of its other edges is the wall of a gym or of a
    # neighbour of the gyms. Traced as a part of the building, with three openings that took the outline away
    # again, it was drawn with a white line along those edges and a dark dot at the corner where two of them meet
    # (the openings are painted over the outline, and their square ends leave its corner uncovered).
    # Left out of the outline, the thick line runs round the gyms as printed, and the block ends in the thin line
    # that every closed area has. The three openings have nothing left to open.
    f = _find(f1, 'e-c-g23'); ops = [_find(f1, i) for i in ('e-o-g23-n', 'e-o-g23-s', 'e-o-g23-e')]
    if f and f['kind'] == 'closed' and all(ops):
        f['outside'] = True
        for o in ops: f1.remove(o)
        f['note'] = (f.get('note', '') + ' | override: outside the building outline; its three openings dropped').strip(' |')
        n += 1
    else:
        log('OVERRIDE SKIPPED: e-c-g23 and its three openings not found as traced')

    # --- 1F: the caption 教室棟(プール側) is printed on a banner whose position on the page says nothing.
    # Its anchor sat on the south wall of the pool block; it goes onto the corridor of the classroom wing below.
    f = _find(f1, 'n-l-pool')
    if f and 'at' in f and abs(f['at'][1] - 859) < 6:
        f['at'] = [f['at'][0], 882]
        n += 1
    else:
        log('OVERRIDE SKIPPED: n-l-pool not at its traced place')

    # --- 2F: the balloon 書道展示 is centred 5 px lower than traced (audit of the 2F plan).
    f = _find(f2, 'f2-m-shodo')
    if f and 'at' in f and abs(f['at'][0] - 756) < 2 and abs(f['at'][1] - 1662) < 2:
        f['at'] = [756, 1667]
        n += 1
    else:
        log('OVERRIDE SKIPPED: f2-m-shodo not at its traced place')

    # --- 2F: the box on the east side of the corridor from 共用棟 (page 932-975 x 1390-1551) is a closed area.
    # The plan on p.9 prints it white, but walled in on every side, without a door and without a name; the detail
    # map on p.25 prints the same box grey. As white floor it looked like a room or a passage that can be entered.
    # The wall line that separated it from the corridor goes with it: a closed area has its own outline.
    f = _find(f2, 'f2-fl-box'); w = _find(f2, 'f2-w-box')
    if f and f['kind'] == 'floor' and w and w['kind'] == 'wall':
        f['kind'] = 'closed'
        f.pop('uncertain', None)
        f['note'] = (f.get('note', '') + ' | override: closed, as on p.25').strip(' |')
        f2.remove(w)
        n += 1
    else:
        log('OVERRIDE SKIPPED: f2-fl-box / f2-w-box not found as traced')

    # --- 1F: the food entrance of 第1体育館 (飲食出入口) is the double door in the middle of the hall's west wall.
    # The 1F plan prints the door at 0.17..0.27 of that wall (y 1668..1684 of 1589..1985); the notes of p.29 say
    # 「第1体育館中央にある飲食出入口」, and the organisers asked for the entrance near the middle of the left side
    # (「飲食入り口とゴミ箱を現在の位置から左の辺の中央付近へ移動」). The door keeps its width; its middle goes to the
    # middle of the wall. extras.py places the bin, the counters and the label from the door as it is here.
    f = _find(f1, 'e-d-g1'); g = _find(f1, 'e-gym1')
    if f and f['kind'] == 'door' and g and abs(f['at'][0] - 1048) < 1 and abs(f['at'][1] - 1676) < 2:
        ys = [p[1] for p in g['poly']]
        f['at'] = [f['at'][0], (min(ys) + max(ys)) / 2.0]
        f['note'] = (f.get('note', '') + ' | override: in the middle of the west wall (p.29, the organisers)').strip(' |')
        n += 1
    else:
        log('OVERRIDE SKIPPED: e-d-g1 / e-gym1 not as traced')

    # --- doors between two closed areas are left out.
    # They are printed, but no visitor passes them, and a white door gap on two hatched areas reads as a stray
    # mark at overview zoom (comparison of the 3F plan). 1F: office wing, y 2138; 3F: north wing, y 1250.
    for feats, id_ in ((f1, 'e-d-o3'), (fb3, 'f3-d1')):
        f = _find(feats, id_)
        if f and f['kind'] == 'door':
            feats.remove(f)
            n += 1
        else:
            log('OVERRIDE SKIPPED: door %s not found' % id_)

    log('overrides applied:', n)
    return n
