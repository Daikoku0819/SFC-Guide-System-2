#!/usr/bin/env python3
"""Make 「管理画面 保管」: reference copies of the admin view in the two painted looks.

usage: admin_archive.py APP_DIR [OUT_DIR]      (OUT_DIR defaults to APP_DIR/管理画面 保管)

The main guide shows its admin view in the usual look whatever mode is on (admin.js, plainLook). The admin view as it
looked in the starry and the sunflower modes is kept here for reference: two runnable trial copies (お試し版,
window.ADMIN_SANDBOX = true: no login, every change kept in this browser only, the real store never contacted), each
fixed in its mode (window.ADMIN_LOOK = 'mode': the admin view wears the mode; the mode cannot be switched off). They are
not loaded by visitors (index.html never names them) and are not put into the editions (build/*/edition.py leave the
folder out). Each copy opens at #admin. The screenshots (画面/) are made by the release check, not by this script.
OUT_DIR/星月夜 and OUT_DIR/ひまわり are emptied and written anew; OUT_DIR/README.md is written; anything else in
OUT_DIR is left alone.
"""
import os, re, shutil, subprocess, sys

if len(sys.argv) not in (2, 3):
    sys.exit(__doc__)
app = os.path.abspath(sys.argv[1])
NAME = '管理画面 保管'
out = os.path.abspath(sys.argv[2]) if len(sys.argv) == 3 else os.path.join(app, NAME)
here = os.path.dirname(os.path.abspath(__file__))
assert os.path.isfile(os.path.join(app, 'index.html')) and os.path.isfile(os.path.join(app, 'sandbox.js')), 'not the guide: ' + app

def files():
    try:
        got = subprocess.run(['git', '-C', app, 'ls-files', '-z'], capture_output=True, check=True).stdout.decode('utf-8')
        names = [n for n in got.split('\0') if n]
        if names:
            return [n for n in names if os.path.isfile(os.path.join(app, n))]
    except (OSError, subprocess.CalledProcessError):
        pass
    names = []
    for top, dirs, fs in os.walk(app):
        dirs[:] = [d for d in dirs if d != '.git']
        names += [os.path.relpath(os.path.join(top, f), app) for f in fs]
    return names

STARRY_FILES = ('starry.js', 'theme-starry.css', 'opening-starry.css', 'opening-starry.js')
SUN_FILES = ('sunflower.js', 'theme-sunflower.css', 'opening-sunflower.css', 'opening-sunflower.js')
LOOKS = {
    # folder: (kind, its own files, its pictures, the other mode's files, the other mode's pictures)
    '星月夜': ('starry', STARRY_FILES, 'img/starry/', SUN_FILES, 'img/sunflower/'),
    'ひまわり': ('sunflower', SUN_FILES, 'img/sunflower/', STARRY_FILES, 'img/starry/'),
}

def edit(text, old, new, count=1):
    k = text.count(old)
    assert k == count, 'admin_archive.py: expected %d of %r, found %d' % (count, old[:80], k)
    return text.replace(old, new)

# the GitHub copy's own files (live-github.js: the newest state as code, the board, the members' list with the hashes
# of the members waiting to join, the restore memo, the uploaded pictures, the /admin entry) are never copied here: a
# copy is a trial (sandbox.js) only, and its page names none of them
GITHUB_ONLY = ('data/live-data.js', 'data/board-data.js', 'data/members.json', 'data/restore-log.md')
GITHUB_DIRS = ('admin/', 'img/uploads/')
def wanted(n, other, other_img):
    top = n.split('/')[0]
    if top in ('build', NAME, 'live') or n.startswith('.') or n in ('guide-single.html', 'README.md'):
        return False
    if n in GITHUB_ONLY or n.startswith(GITHUB_DIRS):
        return False
    return n not in other and not n.startswith(other_img)

def page(html, kind, folder):
    html = edit(html, '<title>文化祭ガイド Canvas</title>',
                '<title>文化祭ガイド Canvas 管理画面 保管（%s）</title>\n<meta name="robots" content="noindex">\n'
                '<!-- 管理画面 保管: a trial copy (sandbox.js) of the admin view fixed in the %s look, for reference only\n'
                '     (build/archive/admin_archive.py). Not the guide for visitors. -->\n'
                '<script>window.ADMIN_SANDBOX = true; window.ADMIN_LOOK = \'mode\'; if (!location.hash) location.replace(\'#admin\');</script>' % (folder, kind))
    if kind == 'starry':
        html = edit(html, "var STARRY = 'mode', SUNFLOWER = 'mode';", "var STARRY = 'mode', SUNFLOWER = 'none';")
        html = edit(html, "try { starry = window.localStorage.getItem('sfcfes35.starry') === '1'; } catch (e) { /* no storage: the main look */ }",
                    "starry = true;   // (管理画面 保管: always the starry look)")
        html = edit(html, '<script>if (document.documentElement.sunflowerOn) document.write(\'<link rel="stylesheet" href="theme-sunflower.css"><link rel="stylesheet" href="opening-sunflower.css">\');</script>\n', '')
        html = edit(html, '<script>if (document.documentElement.sunflowerOn) document.write(\'<script src="opening-sunflower.js"><\\/script>\');</script>\n', '')
        html = edit(html, '<script src="sunflower.js"></script>\n', '')
    else:
        html = edit(html, "var STARRY = 'mode', SUNFLOWER = 'mode';", "var STARRY = 'none', SUNFLOWER = 'mode';")
        html = edit(html, "try { sun = window.localStorage.getItem('sfcfes35.sunflower') === '1'; } catch (e) { /* no storage: the main look */ }",
                    "sun = true;   // (管理画面 保管: always the sunflower look)")
        html = edit(html, '<script>if (document.documentElement.starryOn) document.write(\'<link rel="stylesheet" href="theme-starry.css"><link rel="stylesheet" href="opening-starry.css">\');</script>\n', '')
        html = edit(html, '<script>if (document.documentElement.starryOn) document.write(\'<script src="opening-starry.js"><\\/script>\');</script>\n', '')
        html = edit(html, '<script src="starry.js"></script>\n', '')
    # the trial's files, and no switch for the look in the menu (the mode is fixed here, and a switch would change the
    # choice that this browser keeps for the real guide on the same site)
    html = edit(html, '<link rel="stylesheet" href="admin-board.css">\n',
                '<link rel="stylesheet" href="admin-board.css">\n<link rel="stylesheet" href="sandbox.css">\n'
                '<style>.dr-more:has(.dr-switch) { display: none !important; }</style>\n')
    html = edit(html, '<script src="live.js"></script>\n', '<script src="live.js"></script>\n<script src="sandbox.js"></script>\n')
    html = edit(html, '<!-- the GitHub copy\'s newest state, as code (live-github.js; the admin view rewrites it): not in the single file -->\n<script src="data/live-data.js"></script>\n', '')
    assert 'data/live-data.js' not in html, 'data/live-data.js is still named'
    assert not re.search(r'(src|href)="[^"]*%s' % ('sunflower' if kind == 'starry' else 'starry'), html), 'the other mode is still named'
    return html

README = """# 管理画面 保管

星月夜モードとひまわりモードの見た目の管理画面を、参考として残したものです。

- ガイド本体（このフォルダの外の `index.html`）では、管理画面はどのモードでも、英語を選んでいても、いつもの見た目で表示します。ここにあるのは、その前の、モードの見た目のままの管理画面です。
- `星月夜/` と `ひまわり/` は、それぞれそのモードに固定した、管理画面のお試し版（`window.ADMIN_SANDBOX = true`）です。`index.html` を開くと管理画面（`#admin`）が開きます。ログインは要らず、変更はそのブラウザにだけ保存されます（`localStorage` の `canvas-sandbox:v1:`）。本番の保存先（claude.ai、GitHub）には何も送りません。モードの切り替えはメニューに出しません。
- `画面/` は、それぞれの画面写真です（PC の大きさ: 1280×800 が `pc-*.png`、1366×768 が `pc1366-*.png`。管理画面は PC 専用の画面で、スマートフォンでも同じ PC の画面を縮小して表示するため、スマートフォンの写真はありません）。
- 参考用です。訪問者には読み込まれず（ガイドの `index.html` はこのフォルダを読み込みません）、星月夜版・ひまわり版のフォルダやその zip にも入れません。ガイドを直しても、ここは自動では変わりません。
- 作り直すとき: `python3 build/archive/admin_archive.py .`（ガイドのフォルダで。`星月夜/` と `ひまわり/` を作り直します。画面写真は別に撮ります）。
"""

os.makedirs(out, exist_ok=True)
names = files()
for folder, (kind, own, own_img, other, other_img) in LOOKS.items():
    dst = os.path.join(out, folder)
    keep = None
    shots = os.path.join(dst, '画面')
    if os.path.isdir(shots):
        keep = os.path.join(out, '.shots-' + kind)
        if os.path.isdir(keep):
            shutil.rmtree(keep)
        shutil.move(shots, keep)
    if os.path.isdir(dst):
        shutil.rmtree(dst)
    for n in sorted(n for n in names if wanted(n, other, other_img)):
        os.makedirs(os.path.dirname(os.path.join(dst, n)), exist_ok=True)
        shutil.copy2(os.path.join(app, n), os.path.join(dst, n))
    p = os.path.join(dst, 'index.html')
    html = page(open(p, encoding='utf-8').read(), kind, folder)
    open(p, 'w', encoding='utf-8').write(html)
    if keep:
        shutil.move(keep, shots)
open(os.path.join(out, 'README.md'), 'w', encoding='utf-8').write(README)
print('管理画面 保管:', out)
