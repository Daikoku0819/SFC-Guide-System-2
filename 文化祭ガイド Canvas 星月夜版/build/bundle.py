#!/usr/bin/env python3
"""Bundle the guide into ONE html file (styles, data and code inlined) so that it can be sent to a phone as a single file.

usage: bundle.py [APPDIR] [OUT.html]
"""
import base64, os, re, sys
app = sys.argv[1] if len(sys.argv) > 1 else os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(app, 'guide-single.html')
rd = lambda p: open(os.path.join(app, p), encoding='utf-8').read()
html = rd('index.html')
# 星月夜モード (starry.js) and ひまわりモード (sunflower.js): the main guide's single file is made without the modes
# (STARRY and SUNFLOWER 'none': no switch, none of their files or pictures), which would make it half as large again
# for each; an edition's single file (the 星月夜版's, STARRY 'edition', build/starry/edition.py; the ひまわり版's,
# SUNFLOWER 'edition', build/sunflower/edition.py) has its look and its pictures in it, below.
def kind_of(name):
    m = re.search(r"\b" + name + r" = '(mode|edition|none)'", html)
    return m.group(1) if m else 'none'
kinds = {}
for name, cls, script in (('STARRY', 'starry', 'starry'), ('SUNFLOWER', 'sunflower', 'sunflower')):
    kinds[name] = kind_of(name)
    if kinds[name] == 'mode':
        html, k = re.subn(r"\b" + name + r" = 'mode'", name + " = 'none'", html, count=1)
        assert k == 1, name
        for part, count in ((r"<!-- the " + cls + r" mode's styles, only while it is on.*?-->\n", 1),
                            (r"<script>if \(document\.documentElement\." + cls + r"On\) document\.write\('[^\n]*?'\);</script>\n", 2),
                            (r'<script src="' + script + r'\.js"></script>\n', 1)):
            html, k = re.subn(part, '', html, flags=re.S)
            assert k == count, (part, k)
        kinds[name] = 'none'
kind = 'edition' if kinds['STARRY'] == 'edition' else 'none'
sun_kind = kinds['SUNFLOWER']
def js(path):
    code = rd(path)
    if '</script' in code.lower():
        code = re.sub(r'</(script)', r'<\\/\1', code, flags=re.I)
    return '<script>\n' + code + '\n</script>'
css = rd('app.css')
assert '</style' not in css.lower()
n = 0
def sub(pattern, repl):
    global html, n
    new, k = re.subn(pattern, lambda m: repl, html)
    assert k == 1, (pattern, k)
    html = new; n += 1
# the theme's picture logo (the home's hero, the top bar's mark) goes in as a data: address wherever the page shows it;
# it is replaced first, while the page is still only index.html. A copy without the logo shows it nowhere.
if re.search(r'src="img/canvas-logo\.svg"', html):
    logo = base64.b64encode(open(os.path.join(app, 'img', 'canvas-logo.svg'), 'rb').read()).decode('ascii')
    html = re.sub(r'src="img/canvas-logo\.svg"', lambda m: 'src="data:image/svg+xml;base64,' + logo + '"', html)
    n += 1
sub(r'<link rel="stylesheet" href="app\.css">', '<style>\n' + css + '\n</style>')
# every other stylesheet of this folder that the page links (the design's theme-canvas.css, the tab icon motions'
# tab-motion.css, and any later one), where it stands; the single file must not keep a link to a file it does not hold
def css_local(m):
    global n
    s = rd(m.group(1))
    assert '</style' not in s.lower(), m.group(1)
    n += 1
    return '<style>\n' + s + '\n</style>'
html = re.sub(r'<link rel="stylesheet" href="([A-Za-z0-9_-]+(?:/[A-Za-z0-9_-]+)*\.css)">', css_local, html)
left = re.findall(r'<link rel="stylesheet" href="(?!https:)[^"]*"', html)
assert not left, ('stylesheets left out of the single file', left)
# the GitHub copy's newest state (data/live-data.js, rewritten by its admin view) is not part of the single file: the
# tag and its comment go, so the single file (and the artifact made from it) behaves as before
k = html.count('<script src="data/live-data.js"></script>')
assert k <= 1, k
html = re.sub(r'<!-- the GitHub copy\'s newest state[^>]*-->\n', '', html)
html = html.replace('<script src="data/live-data.js"></script>\n', '')
sub(r'<script src="data/festival\.js"></script>', js('data/festival.js'))
sub(r'<script src="data/map\.js"></script>', js('data/map.js'))
sub(r'<script src="app\.js"></script>', js('app.js'))
# every other script of this folder that the page names (the tab icon motions' tab-motion.js, live.js and the files
# that build on it, the English overlays data/festival.en.js and data/map.en.js, whose names hold a dot), where it stands
def local(m):
    global n
    n += 1
    return js(m.group(1))
html = re.sub(r'<script src="([A-Za-z0-9_-]+(?:/[A-Za-z0-9_-]+)*(?:\.[A-Za-z0-9_-]+)*\.js)"></script>', local, html)
left = re.findall(r'<script[^>]* src="(?!https:)[^"]*"', html)
assert not left, ('scripts left out of the single file', left)
# 星月夜版: the starry pictures (img/starry/: the hero's layers that starry.js puts in, the pastel logo, the top bar's
# band, the card squares' sky and the village at the foot of the views in its styles) go in as data: addresses too.
# The sky's larger copy for 3x screens is left out (starry.js's srcset): the 2x picture serves every screen here.
if kind == 'edition':
    html, k = re.subn(r"'img/starry/[^' ]+ \d+w(?:, img/starry/[^' ]+ \d+w)*'", 'null', html)
    assert k == 1, ('the sky\'s srcset', k)
    starry = {}
    def starry_url(m):
        global n
        name = m.group(1)
        if name not in starry:
            kind_ = 'image/svg+xml' if name.endswith('.svg') else 'image/webp'
            starry[name] = 'data:' + kind_ + ';base64,' + base64.b64encode(open(os.path.join(app, 'img', 'starry', name), 'rb').read()).decode('ascii')
            n += 1
        return starry[name]
    html = re.sub(r'img/starry/([A-Za-z0-9_@.-]+\.(?:svg|webp))', starry_url, html)
assert not re.search(r'img/starry/[A-Za-z0-9_@.-]+\.(?:svg|webp)', html), 'a starry picture is still named by its file'
# ひまわり版: the sunflower pictures (img/sunflower/: the hero's layers that sunflower.js puts in, the deep-paint logo,
# the small head beside the titles, the top bar's band and the painted wall in its styles) go in the same way; the
# ground's larger copy for 3x screens is left out (sunflower.js's srcset).
if sun_kind == 'edition':
    html, k = re.subn(r"'img/sunflower/[^' ]+ \d+w(?:, img/sunflower/[^' ]+ \d+w)*'", 'null', html)
    assert k == 1, ('the ground\'s srcset', k)
    sun = {}
    def sun_url(m):
        global n
        name = m.group(1)
        if name not in sun:
            kind_ = 'image/svg+xml' if name.endswith('.svg') else 'image/webp'
            sun[name] = 'data:' + kind_ + ';base64,' + base64.b64encode(open(os.path.join(app, 'img', 'sunflower', name), 'rb').read()).decode('ascii')
            n += 1
        return sun[name]
    html = re.sub(r'img/sunflower/([A-Za-z0-9_@.-]+\.(?:svg|webp))', sun_url, html)
assert not re.search(r'img/sunflower/[A-Za-z0-9_@.-]+\.(?:svg|webp)', html), 'a sunflower picture is still named by its file'
# the single file has to work on its own: no file of the guide may still be linked or shown as a picture (a new one
# needs its line above)
assert not re.search(r'<(?:link[^>]*\shref|script[^>]*\ssrc|img[^>]*\ssrc)="(?!https?:|data:)[^"]+"', html), 'a file of the guide is still linked'
open(out, 'w', encoding='utf-8').write(html)
print(out, len(html.encode('utf-8')), 'bytes;', n, 'parts inlined')
