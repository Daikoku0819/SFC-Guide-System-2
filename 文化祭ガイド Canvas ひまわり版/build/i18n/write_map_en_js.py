#!/usr/bin/env python3
"""Write out/map.en.js (window.MAP_EN) from map_en.json, for the app.

It runs check_map_en.py first and writes nothing if that check fails (a map.js label without English, an entry that
is not usable ...). Run it again whenever map_en.json changes (after map_work/build_map_en.py).

Usage: python3 write_map_en_js.py [map_en.json] [out/map.en.js] [map.js]
(in the guide's folder, build/i18n/, the defaults are the app's ../../data/map.js and ../../data/map.en.js)
"""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
# In the guide's folder (build/i18n/ of the app) the data and the overlays are the app's own: ../../data/
_APP_DATA = os.path.normpath(os.path.join(HERE, '..', '..', 'data'))
IN_APP = os.path.isfile(os.path.join(_APP_DATA, 'festival.js')) and os.path.isfile(os.path.join(_APP_DATA, 'map.js'))
DEFAULT_JSON = os.path.join(HERE, 'map_en.json')
DEFAULT_OUT = os.path.join(_APP_DATA, 'map.en.js') if IN_APP else os.path.join(HERE, 'out', 'map.en.js')
DEFAULT_MAP = os.path.join(_APP_DATA, 'map.js') if IN_APP else os.path.join(HERE, 'map.js')

HEADER = """/* English for the map (data/map.js), made from %(json)s by write_map_en_js.py. Do not edit by hand (in the guide's
   folder the source and the scripts are in build/i18n/; README.md says how to rebuild this file).
   window.MAP_EN = { <Japanese string exactly as in map.js>: { en, short, short_lines? } }
   Keys: every label of map.js (fields n, t and lb of the features of all floors and of the campus map; %(nl)d strings)
         and every d text (the sentences in the sheets of the ticket pins and campus pins; %(nt)d strings).
     en          the name in sheets, lists, titles and accessible names; for a d text: the English sentence(s)
     short       the form drawn on the plan (equal to en where en is short already; for a d text the same as en)
     short_lines only for labels that name several things on one line (%(nsl)d): draw these lines, one per line,
                 instead of short; never turn spaces into a joiner such as the Japanese middle dot.
   Look up a string with MAP_EN[ja]; if there is no entry (map.js changed after the translation), show the Japanese.
   Keep tests on the Japanese text in the code (for example facilityTag() looks for 女子 in the Japanese label). */
"""


def main(argv):
    json_path = argv[0] if len(argv) > 0 else DEFAULT_JSON
    out_path = argv[1] if len(argv) > 1 else DEFAULT_OUT
    map_path = argv[2] if len(argv) > 2 else DEFAULT_MAP
    chk = subprocess.run([sys.executable, os.path.join(HERE, 'check_map_en.py'), '--json', json_path, '--map', map_path],
                         capture_output=True, text=True)
    if chk.returncode != 0:
        sys.stdout.write(chk.stdout)
        print('NOT written: %s (check_map_en.py failed, see above)' % out_path)
        return 1
    data = json.load(open(json_path, encoding='utf-8'))
    out = {}
    n_lines = 0
    for ja, e in data['labels'].items():
        item = {'en': e['en'], 'short': e['short']}
        if e.get('short_lines'):
            item['short_lines'] = list(e['short_lines'])
            n_lines += 1
        out[ja] = item
    for ja, e in data['texts'].items():
        if ja in out:
            raise SystemExit('write_map_en_js: %r is both a label and a text' % ja)
        out[ja] = {'en': e['en'], 'short': e['en']}
    text = HEADER % {'json': os.path.basename(json_path), 'nl': len(data['labels']), 'nt': len(data['texts']),
                     'nsl': n_lines}
    text += 'window.MAP_EN = ' + json.dumps(out, ensure_ascii=False, indent=1) + ';\n'
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    with open(out_path, 'w', encoding='utf-8') as f:
        f.write(text)
    print('written: %s (%d labels, %d texts, %d with short_lines)' % (out_path, len(data['labels']), len(data['texts']),
                                                                      n_lines))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
