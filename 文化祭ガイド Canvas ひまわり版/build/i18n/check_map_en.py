#!/usr/bin/env python3
"""Check map_en.json against the labels of map.js.

Lists
  - labels of map.js (fields n, t and lb of every feature: building floors, ghost outlines, campus) without an entry,
  - entries of map_en.json without a label in map.js,
  - the same for the d texts (section "texts"),
  - entries that are not usable (en or short missing or empty, non-ASCII or Japanese punctuation in en/short;
    short_lines, where present, must be a list of such usable lines),
  - and, as warnings only, entries whose count differs from the number of occurrences in map.js.
Exits 1 when any label/text is missing, any entry has no label/text, or an entry is not usable; otherwise 0.

Usage: python3 check_map_en.py [--map /path/to/map.js] [--json /path/to/map_en.json] [--quiet]
"""
import json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
_APP_MAP = os.path.normpath(os.path.join(HERE, '..', '..', 'data', 'map.js'))
# in the guide's folder (build/i18n/ of the app) the map is the app's own
MAPJS = _APP_MAP if os.path.isfile(_APP_MAP) else os.path.join(HERE, 'map.js')
MAPEN = os.path.join(HERE, 'map_en.json')
args = sys.argv[1:]
if '--map' in args:
    MAPJS = args[args.index('--map') + 1]
if '--json' in args:
    MAPEN = args[args.index('--json') + 1]
QUIET = '--quiet' in args


def load_mapdata(path):
    """window.MAPDATA from map.js: through node if it is there (the way the app loads it), else as JSON."""
    js = ("global.window = {}; require(%s); process.stdout.write(JSON.stringify(window.MAPDATA));"
          % json.dumps(os.path.abspath(path)))
    try:
        out = subprocess.run(['node', '-e', js], check=True, capture_output=True, text=True, timeout=60).stdout
        return json.loads(out)
    except (OSError, subprocess.SubprocessError, ValueError):
        src = open(path, encoding='utf-8').read()
        src = re.sub(r'^\s*/\*.*?\*/', '', src, flags=re.S).strip()
        src = re.sub(r'^window\.MAPDATA\s*=\s*', '', src).rstrip().rstrip(';')
        return json.loads(src)


def features(M):
    B = M['building']
    for floor, layer in B['layers'].items():
        for f in layer.get('features', []):
            yield floor, f
    for f in B.get('ghost') or []:
        yield 'ghost', f
    for f in M.get('campus', {}).get('features', []):
        yield 'campus', f


def as_list(v):
    if v is None:
        return []
    return v if isinstance(v, list) else [v]


M = load_mapdata(MAPJS)
labels, texts = {}, {}
for floor, f in features(M):
    for field in ('n', 't', 'lb'):
        for s in as_list(f.get(field)):
            if isinstance(s, str) and s.strip():
                labels.setdefault(s, []).append('%s:%s.%s' % (floor, f.get('i'), field))
    for s in as_list(f.get('d')):
        if isinstance(s, str) and s.strip():
            texts.setdefault(s, []).append('%s:%s.d' % (floor, f.get('i')))

data = json.load(open(MAPEN, encoding='utf-8'))
entries = data.get('labels', {})
tentries = data.get('texts', {})

NON_ASCII = re.compile(r'[^\x20-\x7e]')
JP_PUNCT = re.compile(r'[、。「」『』（）・〜※：；！？　【】]')
problems = 0


def report(title, items):
    global problems
    print('%s: %d' % (title, len(items)))
    for x in items:
        print('   ', x)
    problems += len(items)


missing = ['%r  (%s)' % (s, ', '.join(w[:3]) + (' ...' if len(w) > 3 else '')) for s, w in labels.items() if s not in entries]
extra = [repr(s) for s in entries if s not in labels]
tmissing = ['%r  (%s)' % (s, ', '.join(w[:3])) for s, w in texts.items() if s not in tentries]
textra = [repr(s) for s in tentries if s not in texts]
bad = []
for s, e in entries.items():
    for key in ('en', 'short'):
        v = e.get(key) if isinstance(e, dict) else None
        if not isinstance(v, str) or not v.strip():
            bad.append('%r: %s missing or empty' % (s, key))
        elif NON_ASCII.search(v) or JP_PUNCT.search(v):
            bad.append('%r: %s has non-ASCII characters or Japanese punctuation: %r' % (s, key, v))
    # short_lines (optional): the short form split into lines, drawn by the app one item per line
    if isinstance(e, dict) and 'short_lines' in e:
        sl = e['short_lines']
        if not isinstance(sl, list) or len(sl) < 2:
            bad.append('%r: short_lines must be a list of at least two lines: %r' % (s, sl))
        else:
            for line in sl:
                if not isinstance(line, str) or not line.strip() or line != line.strip():
                    bad.append('%r: short_lines item empty or with stray spaces: %r' % (s, line))
                elif NON_ASCII.search(line) or JP_PUNCT.search(line):
                    bad.append('%r: short_lines item has non-ASCII characters or Japanese punctuation: %r' % (s, line))
for s, e in tentries.items():
    v = e.get('en') if isinstance(e, dict) else None
    if not isinstance(v, str) or not v.strip():
        bad.append('text %r: en missing or empty' % s)
    elif NON_ASCII.search(v) or JP_PUNCT.search(v):
        bad.append('text %r: en has non-ASCII characters or Japanese punctuation' % s)
count_warn = ['%r: count %s in map_en.json, %d in map.js' % (s, entries[s].get('count'), len(w))
              for s, w in labels.items() if s in entries and isinstance(entries[s], dict) and entries[s].get('count') != len(w)]

print('map.js:       %s' % MAPJS)
print('map_en.json:  %s' % MAPEN)
print('labels in map.js: %d distinct, %d occurrences; entries: %d' % (len(labels), sum(len(w) for w in labels.values()), len(entries)))
print('texts in map.js:  %d distinct; entries: %d' % (len(texts), len(tentries)))
report('labels of map.js without an entry', missing)
report('entries without a label in map.js', extra)
report('texts of map.js without an entry', tmissing)
report('text entries without a text in map.js', textra)
report('entries that are not usable', bad)
if count_warn:
    print('warnings (count differs, not an error): %d' % len(count_warn))
    for x in count_warn:
        print('   ', x)
print('RESULT: %s' % ('OK' if not problems else '%d problem(s)' % problems))
sys.exit(1 if problems else 0)
