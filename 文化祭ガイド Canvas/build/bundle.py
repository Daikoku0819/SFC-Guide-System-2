#!/usr/bin/env python3
"""Bundle the guide into ONE html file (styles, data and code inlined) so that it can be sent to a phone as a single file.

usage: bundle.py [APPDIR] [OUT.html]
"""
import base64, os, re, sys
app = sys.argv[1] if len(sys.argv) > 1 else os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(app, 'guide-single.html')
rd = lambda p: open(os.path.join(app, p), encoding='utf-8').read()
html = rd('index.html')
def js(path):
    code = rd(path)
    if '</script' in code.lower():
        code = re.sub(r'</(script)', r'<\\/\1', code, flags=re.I)
    return '<script>\n' + code + '\n</script>'
css = rd('app.css')
assert '</style' not in css.lower()
css_motion = rd('tab-motion.css')
assert '</style' not in css_motion.lower()
n = 0
def sub(pattern, repl):
    global html, n
    new, k = re.subn(pattern, lambda m: repl, html)
    assert k == 1, (pattern, k)
    html = new; n += 1
# the home logo goes in as a data: address; it is replaced first, while the page is still only index.html
logo = base64.b64encode(open(os.path.join(app, 'img', 'canvas-logo.svg'), 'rb').read()).decode('ascii')
sub(r'src="img/canvas-logo\.svg"', 'src="data:image/svg+xml;base64,' + logo + '"')
sub(r'<link rel="stylesheet" href="app\.css">', '<style>\n' + css + '\n</style>')
sub(r'<link rel="stylesheet" href="tab-motion\.css">', '<style>\n' + css_motion + '\n</style>')
sub(r'<script src="data/festival\.js"></script>', js('data/festival.js'))
sub(r'<script src="data/map\.js"></script>', js('data/map.js'))
sub(r'<script src="app\.js"></script>', js('app.js'))
sub(r'<script src="tab-motion\.js"></script>', js('tab-motion.js'))
# the single file has to work on its own: no file of the guide may still be linked (a new one needs its line above)
assert not re.search(r'<(?:link[^>]*\shref|script[^>]*\ssrc)="(?!https?:)[^"]+"', html), 'a file of the guide is still linked'
open(out, 'w', encoding='utf-8').write(html)
print(out, len(html.encode('utf-8')), 'bytes;', n, 'parts inlined')
