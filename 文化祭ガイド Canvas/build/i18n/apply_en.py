#!/usr/bin/env python3
"""English overlay for the festival guide data (festival.js -> festival.en.js).

Usage:
    python3 apply_en.py [festival.js] [festival_en.json] [out.js] [--force]

Defaults (relative to this script's folder):
    festival.js       ../../data/festival.js (the guide's data)
    festival_en.json  ./festival_en.json
    out.js            ../../data/festival.en.js (the guide's overlay)
(in the guide's folder, build/i18n/; elsewhere festival.js and out/festival.en.js beside this script)

What it does:
 1. Reads the data (window.FESTIVAL) and lists every visitor-facing string with a stable key
    (see visitor_strings() below for the rules: which fields count, which are skipped).
 2. Reads the translations (festival_en.json: {"version": 1, "entries": {key: {"ja", "en", "note"?}}})
    and checks every visitor-facing string:
      MISSING  no entry for the key, or an empty "en"
      CHANGED  the entry's "ja" differs from the current Japanese in festival.js
               (the Japanese changed after it was translated: the English must be checked)
      INFO-EN  information[i]: the entry's "en" must equal FESTIVAL.information[i].en (the pamphlet's
               own English, taken unchanged)
    Entries whose key no longer exists in the data are listed as STALE (a warning only).
    Derived entries (see DERIVED below: projects/<id>/orgShort, information/<i>/supplement) are English-only
    fields with no Japanese field of their own; their "ja" is the Japanese text they are made from, and they are
    checked the same way (CHANGED when that text changes, MISSING when "en" is empty). They are optional.
 3. If nothing is MISSING, CHANGED or INFO-EN, writes the overlay out.js:
        window.FESTIVAL_EN = { ...only the English texts, keyed like festival.js... };
    and exits 0. Otherwise prints the problems and exits 1 without writing
    (with --force it writes the overlay anyway, leaving out every missing or changed text, so that
    the app shows the Japanese for those).

The format of the overlay is documented in the comment that this script writes at the top of out.js
(in the guide's folder there is no README.md here: the guide's own README.md, section 英語版, says how to rebuild).
"""
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
# In the guide's folder (build/i18n/ of the app) the data and the overlays are the app's own: ../../data/
_APP_DATA = os.path.normpath(os.path.join(HERE, '..', '..', 'data'))
IN_APP = os.path.isfile(os.path.join(_APP_DATA, 'festival.js')) and os.path.isfile(os.path.join(_APP_DATA, 'map.js'))
DEFAULT_DATA = os.path.join(_APP_DATA, 'festival.js') if IN_APP else os.path.join(HERE, 'festival.js')
DEFAULT_JSON = os.path.join(HERE, 'festival_en.json')
DEFAULT_OUT = os.path.join(_APP_DATA, 'festival.en.js') if IN_APP else os.path.join(HERE, 'out', 'festival.en.js')

# Arrays whose objects are keyed by their "id" (in the keys and in the overlay).
BY_ID = ('groups', 'places', 'projects')

# Fields that are not visitor-facing text: ids, codes, numbers, times, flags, and the pamphlet's own English.
# Every other string in festival.js counts as visitor-facing and needs an entry, so a field added to the
# data later is reported as MISSING until it is translated or listed here.
SKIP = {
    'meta': {'days/*/id', 'days/*/date', 'days/*/label'},   # label is the date '11/14' (stays as it is)
    'groups': {'id'},
    'places': {'id', 'floor', 'kind'},                         # floor code (B1F, 1F ...), kind code (venue, hq ...)
    'projects': {'id', 'group', 'place', 'page', 'rain', 'times', 'hours', 'noTicket'},
    'venues': {'*/place'},
    'food': {'place', 'hours'},
    'information': {'*/en', '*/place', '*/facility'},          # en IS the English of the item
    # the ご案内 page's wording (build/make_data.py: info_page): its codes are not text. kind = ban/must/ask, sign = a
    # pictogram's name, place = a place id of the map, part = a section's id
    'info': {'notes/rules/*/kind', 'notes/rules/*/sign', 'notes/help/*/sign', 'notes/help/*/place', 'notes/help/*/part',
             'food/route/*/sign', 'food/route/*/kind'},
}
# Arrays of strings that are translated as one unit (search words: the English list may be longer or shorter).
UNIT_ARRAYS = {('projects', 'alias')}

# Derived entries: English-only fields that festival.js does not have, each made from one Japanese text of the data.
# Their "ja" in festival_en.json is that Japanese text (so a change of it is reported as CHANGED); they are optional
# (a text without one simply has none in the overlay, and the app falls back to the ordinary field).
#   projects/<id>/orgShort       the short form of projects[id].org for tight places (map room labels, timetable
#                                cells, chips): class codes (org "Class 6A" -> "6A"), glossary short forms of
#                                clubs, committees and departments. ja = projects[id].org.
#   information/<i>/supplement   what the pamphlet's own English of information[i] (kept unchanged) leaves out,
#                                translated from information[i].ja; the app shows it under the item in English.
#                                ja = information[i].ja.
DERIVED_KEY = re.compile(r'^(?:projects/([^/]+)/orgShort|information/(\d+)/supplement)$')


def derived_source(F, key):
    """For a derived key: (japanese source text or None if the source is gone, overlay path). None for other keys."""
    m = DERIVED_KEY.match(key)
    if not m:
        return None
    if m.group(1) is not None:
        pid = m.group(1)
        p = next((x for x in F.get('projects', []) if isinstance(x, dict) and x.get('id') == pid), None)
        return (p.get('org') if p else None), ('projects', pid, 'orgShort')
    i = int(m.group(2))
    info = F.get('information', [])
    return (info[i].get('ja') if i < len(info) and isinstance(info[i], dict) else None), ('information', i, 'supplement')


def load_festival(path):
    """Return window.FESTIVAL of a festival.js file as a Python dict."""
    with open(path, encoding='utf-8') as f:
        src = f.read()
    m = re.search(r'window\.FESTIVAL\s*=', src)
    if not m:
        raise SystemExit('%s: no "window.FESTIVAL =" found' % path)
    body = src[m.end():].strip()
    if body.endswith(';'):
        body = body[:-1]
    try:
        return json.loads(body)
    except ValueError:
        # not plain JSON (hand-edited file?): let node evaluate it
        js = ('global.window = {}; require(%s); process.stdout.write(JSON.stringify(window.FESTIVAL));'
              % json.dumps(os.path.abspath(path)))
        out = subprocess.run(['node', '-e', js], check=True, capture_output=True, text=True).stdout
        return json.loads(out)


def _skipped(section, rel):
    """rel: the path inside the section with ids/indexes replaced by '*', e.g. 'days/*/date' or 'times'."""
    pats = SKIP.get(section, ())
    parts = rel.split('/')
    for p in pats:
        pp = p.split('/')
        if len(pp) <= len(parts) and all(a == '*' or a == b for a, b in zip(pp, parts)):
            return True
    return False


def visitor_strings(F):
    """Yield (key, japanese, overlay_path) for every visitor-facing string, in data order.

    key           'places/r161/name', 'venues/0/ticket', 'theme/body/0', 'timetableNotes/sat', ...
    japanese      the string (for UNIT_ARRAYS: the list of strings)
    overlay_path  tuple of dict keys (str) and list indexes (int) where the English goes in FESTIVAL_EN
    """
    def walk(section, v, kpath, opath, rel):
        if isinstance(v, str):
            # an empty text (info.access.ev.where: a building with no more to say of the place) has nothing to translate
            if v and not _skipped(section, '/'.join(rel)):
                yield '/'.join(kpath), v, tuple(opath)
            return
        if isinstance(v, list):
            if (section, rel[-1] if rel else None) in UNIT_ARRAYS and all(isinstance(x, str) for x in v):
                if not _skipped(section, '/'.join(rel)):
                    yield '/'.join(kpath), list(v), tuple(opath)
                return
            for i, x in enumerate(v):
                yield from walk(section, x, kpath + [str(i)], opath + [i], rel + ['*'])
            return
        if isinstance(v, dict):
            for k, x in v.items():
                yield from walk(section, x, kpath + [k], opath + [k], rel + [k])
        # numbers, booleans, null: not text

    for section, v in F.items():
        if section in BY_ID and isinstance(v, list):
            for obj in v:
                oid = obj.get('id')
                if not isinstance(oid, str) or '/' in oid:
                    raise SystemExit('%s: an object without a usable id: %r' % (section, obj))
                for k, x in obj.items():
                    yield from walk(section, x, [section, oid, k], [section, oid, k], [k])
        else:
            yield from walk(section, v, [section], [section], [])


def check(F, entries):
    """Return (problems, stale): problems is a list of (kind, key, detail)."""
    problems = []
    seen = set()
    for key, ja, opath in visitor_strings(F):
        seen.add(key)
        e = entries.get(key)
        if e is None:
            problems.append(('MISSING', key, 'no entry; ja = %s' % json.dumps(ja, ensure_ascii=False)))
            continue
        en = e.get('en')
        if en is None or (isinstance(en, str) and not en.strip()) or (isinstance(en, list) and not [x for x in en if str(x).strip()]):
            problems.append(('MISSING', key, 'empty "en"'))
        if e.get('ja') != ja:
            problems.append(('CHANGED', key, 'translated from %s, the data now says %s'
                             % (json.dumps(e.get('ja'), ensure_ascii=False), json.dumps(ja, ensure_ascii=False))))
        m = re.match(r'^information/(\d+)/ja$', key)
        if m:
            official = F['information'][int(m.group(1))].get('en')
            if official is not None and en != official:
                problems.append(('INFO-EN', key, 'must equal FESTIVAL.information[%s].en = %s'
                                 % (m.group(1), json.dumps(official, ensure_ascii=False))))
    stale = []
    for key in sorted(k for k in entries if k not in seen):
        src = derived_source(F, key)
        if src is None or src[0] is None:
            stale.append(key)                     # no such text (or the text it is made from is gone)
            continue
        e = entries[key]
        en = e.get('en')
        if not isinstance(en, str) or not en.strip():
            problems.append(('MISSING', key, 'empty "en"'))
        if e.get('ja') != src[0]:
            problems.append(('CHANGED', key, 'made from %s, the data now says %s'
                             % (json.dumps(e.get('ja'), ensure_ascii=False), json.dumps(src[0], ensure_ascii=False))))
    return problems, stale


def _set(root, opath, value):
    node = root
    for i, step in enumerate(opath):
        last = i == len(opath) - 1
        nxt = None if last else opath[i + 1]
        if isinstance(step, int):
            while len(node) <= step:
                node.append(None)
            if last:
                node[step] = value
            else:
                if node[step] is None:
                    node[step] = [] if isinstance(nxt, int) else {}
                node = node[step]
        else:
            if last:
                node[step] = value
            else:
                if step not in node:
                    node[step] = [] if isinstance(nxt, int) else {}
                node = node[step]


def build_overlay(F, entries, skip_keys=()):
    out = {}
    for key, ja, opath in visitor_strings(F):
        if key in skip_keys or key not in entries:
            continue
        en = entries[key].get('en')
        if en is None or (isinstance(en, str) and not en.strip()):
            continue
        _set(out, opath, en)
    for key in sorted(entries):
        if key in skip_keys:
            continue
        src = derived_source(F, key)
        if src is None or src[0] is None:
            continue
        en = entries[key].get('en')
        if isinstance(en, str) and en.strip():
            _set(out, src[1], en)
    return out


HEADER = """/* English overlay of the festival guide data. Written by apply_en.py from festival_en.json; do not edit by hand
   (change festival_en.json and run: python3 apply_en.py [festival.js] [festival_en.json] [out.js]).

   window.FESTIVAL_EN holds ONLY the English texts, at the same place as the Japanese in window.FESTIVAL:
     - objects of groups, places and projects are keyed by their id:
         FESTIVAL_EN.places[id].name   = English of the place's name   (also short, bldg, area, note)
         FESTIVAL_EN.projects[id].desc = English of the project's desc  (also title, org, type, descNote, note, rainNote)
         FESTIVAL_EN.groups[id].name
     - every other array is kept by index, every object by its keys:
         FESTIVAL_EN.venues[i].ticket, .stageNotes[i], .admission[i].title, .timetableNotes.sat, .food.seats[i],
         .campusShops[i].hours, .theme.body[i], .meta.days[i].dow, .missing[i], .informationClosingEn ...
     - information[i].ja holds the English of the item: the pamphlet's own English, the same text as
       FESTIVAL.information[i].en (unchanged); information[i].tag is the English of the tag.
     - projects[id].alias is a list of English search words (not a translation item by item).
     - English-only fields (festival.js has no such field; optional, fall back to the ordinary field):
         FESTIVAL_EN.projects[id].orgShort   = the short form of the org for tight places (map room labels,
                                               timetable cells): '6A' for org 'Class 6A', 'ESS', 'Wind Orch.' ...
         FESTIVAL_EN.information[i].supplement = what the pamphlet's English of item i leaves out, translated from
                                               the Japanese: show it under information[i].ja in English.
   A text that is missing here (no English yet, or the Japanese changed after translation) should be shown in
   Japanese: look up FESTIVAL_EN first and fall back to FESTIVAL.
   Not here (the same in both languages): ids, codes, floor codes, times, dates, page numbers, flags.
   Source data: %(data)s; translations: %(json)s (%(n)d entries). In the guide's folder both and the scripts are in
   build/i18n/ (README.md says how to rebuild this file). */
"""


def main(argv):
    force = '--force' in argv
    args = [a for a in argv if a != '--force']
    data_path = args[0] if len(args) > 0 else DEFAULT_DATA
    json_path = args[1] if len(args) > 1 else DEFAULT_JSON
    out_path = args[2] if len(args) > 2 else DEFAULT_OUT

    F = load_festival(data_path)
    with open(json_path, encoding='utf-8') as f:
        doc = json.load(f)
    if doc.get('version') != 1 or not isinstance(doc.get('entries'), dict):
        raise SystemExit('%s: expected {"version": 1, "entries": {...}}' % json_path)
    entries = doc['entries']

    problems, stale = check(F, entries)
    total = sum(1 for _ in visitor_strings(F))
    for kind, key, detail in problems:
        print('%-8s %s: %s' % (kind, key, detail))
    for key in stale:
        print('STALE    %s: the data has no such text any more (entry ignored)' % key)
    counts = {}
    for kind, _, _ in problems:
        counts[kind] = counts.get(kind, 0) + 1
    n_derived = sum(1 for k in entries if derived_source(F, k) is not None)
    print('visitor-facing strings: %d; entries: %d (derived: %d); problems: %s; stale: %d'
          % (total, len(entries), n_derived, ', '.join('%s %d' % kv for kv in sorted(counts.items())) or 'none',
             len(stale)))

    if problems and not force:
        print('NOT written: %s (fix the problems above, or use --force to write without those texts)' % out_path)
        return 1
    bad = {key for kind, key, _ in problems}
    overlay = build_overlay(F, entries, skip_keys=bad)
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    text = HEADER % {'data': 'data/' + os.path.basename(data_path), 'json': os.path.basename(json_path), 'n': len(entries)}
    text += 'window.FESTIVAL_EN = ' + json.dumps(overlay, ensure_ascii=False, indent=1) + ';\n'
    with open(out_path, 'w', encoding='utf-8') as f:
        f.write(text)
    nd = sum(1 for k in entries if k not in bad and derived_source(F, k) not in (None,) and derived_source(F, k)[0] is not None)
    print('written: %s (%d texts + %d derived%s)' % (out_path, total - len([k for k in bad if derived_source(F, k) is None]),
                                                      nd, ', %d left out' % len(bad) if bad else ''))
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
