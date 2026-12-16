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
    f = _find(f1, 'n-t-steps')
    if f and f['kind'] == 'stairs':
        f['kind'] = 'steps'
        f.pop('run', None)
        f['note'] = (f.get('note', '') + ' | override: outdoor steps, walkable').strip(' |')
        n += 1
    else:
        log('OVERRIDE SKIPPED: n-t-steps not found or no longer stairs')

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
