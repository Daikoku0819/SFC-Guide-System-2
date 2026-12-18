#!/usr/bin/env python3
"""Make the ひまわり版 (the Sunflowers edition) from the main guide's folder.

usage: edition.py APP_DIR OUT_DIR

Made as the 星月夜版 is (build/starry/edition.py). The edition is the main guide always in its sunflower mode
(sunflower.js): the same files, with
  - index.html: the edition's title and description, the pale wall's theme colour and the colour scheme light,
    SUNFLOWER 'edition' (always the sunflowers: no switch; the menu links to the main version instead) and STARRY
    'none' (the starry mode's files are not in the edition), and no admin view (admin.js, admin-github.js and
    admin-github.css are not loaded: #admin points to the main version's admin view, and the news and the state of
    projects are read from the main version's data/live-data.js, or its live/ folder before that, sunflower.js
    MAIN_FOLDER and live-github.js; the GitHub copy's admin files, data/members.json and admin/, are not copied);
  - README.md: the edition's title and its section (build/sunflower/README-edition.md) after the opening paragraph;
  - guide-single.html: the edition's single file, with its pictures (build/bundle.py).
OUT_DIR is emptied first and written anew: the edition is never edited by hand. What the site keeps in that folder
is left alone: its own live/ (the edition's own news, read when the main version's is missing), .git, and any dotfile
or CNAME (.nojekyll and the like). The app folder's live/, if it has one, is the main version's and is not copied.
"""
import os, re, shutil, subprocess, sys

if len(sys.argv) != 3:
    sys.exit(__doc__)
app = os.path.abspath(sys.argv[1])
out = os.path.abspath(sys.argv[2])
here = os.path.dirname(os.path.abspath(__file__))
assert os.path.isfile(os.path.join(app, 'index.html')) and os.path.isfile(os.path.join(app, 'sunflower.js')), 'not the guide: ' + app
assert out != app and not out.startswith(app + os.sep), 'the edition must not be inside the main folder'

# the files of the guide: those git keeps, when the folder is a git work copy (so nothing left over is copied),
# else every file but git's own; the main version's single file is never copied (the edition makes its own)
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
KEEP = ('.git', 'live', 'CNAME')
# the starry mode is not in this edition: its page files and pictures stay in the main version (its drawing scripts in
# build/starry stay with the other build scripts)
OTHER = ('starry.js', 'theme-starry.css', 'opening-starry.css', 'opening-starry.js')
# the admin view's own files beyond admin.js and admin-github.* (the PC layout, the board, the members' crypto, the
# trial copy) are not loaded in an edition, so they are not copied; nor is the archive of the admin view's painted
# looks (「管理画面 保管」: reference copies for the main folder only)
ADMIN_ONLY = ('admin-pc.css', 'admin-board.css', 'admin-board.js', 'members-crypto.js', 'sandbox.css', 'sandbox.js')
ARCHIVE = '管理画面 保管'
# the GitHub copy's admin view keeps its files in the main folder only (live-github.js): the newest state as code, the
# board, the members' list (with the hashes of the members waiting to join), the restore memo, the uploaded pictures and
# the /admin entry. An edition reads the main version's data/live-data.js (live-github.js, window.STARRY_MAIN) and
# never writes, so none of them is copied
GITHUB_ONLY = ('data/live-data.js', 'data/board-data.js', 'data/members.json', 'data/restore-log.md')
GITHUB_DIRS = ('admin/', 'img/uploads/')
def wanted(n):
    if n == 'guide-single.html' or n.split(os.sep)[0] in KEEP or n.startswith('.'):
        return False
    if n in ADMIN_ONLY or n.split(os.sep)[0] == ARCHIVE:
        return False
    if n in GITHUB_ONLY or n.startswith(GITHUB_DIRS):
        return False
    return n not in OTHER and not n.startswith('img/starry/')
names = sorted(n for n in files() if wanted(n))

os.makedirs(out, exist_ok=True)
for n in os.listdir(out):
    if n in KEEP or n.startswith('.'):
        continue
    p = os.path.join(out, n)
    shutil.rmtree(p) if os.path.isdir(p) and not os.path.islink(p) else os.remove(p)
for n in names:
    os.makedirs(os.path.dirname(os.path.join(out, n)), exist_ok=True)
    shutil.copy2(os.path.join(app, n), os.path.join(out, n))

def edit(text, old, new, count=1, what=''):
    k = text.count(old)
    assert k == count, ('edition.py: expected %d of %r, found %d' % (count, what or old[:70], k))
    return text.replace(old, new)

# ---------------------------------------------------------------- index.html
p = os.path.join(out, 'index.html')
html = open(p, encoding='utf-8').read()
html = edit(html, '<title>文化祭ガイド Canvas</title>', '<title>文化祭ガイド Canvas ひまわり版</title>\n'
            '<meta name="color-scheme" content="light">\n<meta name="theme-color" content="#e5f3ef">')
html, k = re.subn(r'(<meta name="claude:search" content="[^"]*)白いキャンバスに絵の具の色を重ねた見た目の、',
                  r'\1ゴッホ『ひまわり』に着想を得た明るい昼の見た目の特別版（ひまわり版）。', html)
if not k:
    # the main description has changed its words: the edition's words go before its last sentence part
    html, k = re.subn(r'(<meta name="claude:search" content="[^"]*?)(学園祭の会場案内アプリ)',
                      r'\1ゴッホ『ひまわり』に着想を得た明るい昼の見た目の特別版（ひまわり版）。\2', html)
assert k == 1, 'edition.py: the page description'
html = edit(html, "var STARRY = 'mode', SUNFLOWER = 'mode';", "var STARRY = 'none', SUNFLOWER = 'edition';")
# always the sunflowers: the mode's styles and its opening's script are plain links (the main guide loads them only in the mode)
html = re.sub(r"<!-- the sunflower mode's styles, only while it is on.*?-->\n", '', html, count=1, flags=re.S)
html = edit(html, '<script>if (document.documentElement.sunflowerOn) document.write(\'<link rel="stylesheet" href="theme-sunflower.css"><link rel="stylesheet" href="opening-sunflower.css">\');</script>\n',
            '<link rel="stylesheet" href="theme-sunflower.css">\n<link rel="stylesheet" href="opening-sunflower.css">\n')
html = edit(html, '<script>if (document.documentElement.sunflowerOn) document.write(\'<script src="opening-sunflower.js"><\\/script>\');</script>\n',
            '<script src="opening-sunflower.js"></script>\n')
# no starry mode: its loaders and its script go (its files are not in the edition)
html = re.sub(r"<!-- the starry mode's styles, only while it is on.*?-->\n", '', html, count=1, flags=re.S)
html = edit(html, '<script>if (document.documentElement.starryOn) document.write(\'<link rel="stylesheet" href="theme-starry.css"><link rel="stylesheet" href="opening-starry.css">\');</script>\n', '')
html = edit(html, '<script>if (document.documentElement.starryOn) document.write(\'<script src="opening-starry.js"><\\/script>\');</script>\n', '')
html = edit(html, '<script src="starry.js"></script>\n', '')
html = edit(html, '<link rel="stylesheet" href="admin-github.css">\n', '')
html = edit(html, '<link rel="stylesheet" href="admin-pc.css">\n<link rel="stylesheet" href="admin-board.css">\n', '')
html = edit(html, '<script src="members-crypto.js"></script>\n', '')
html = edit(html, '<script src="admin-github.js"></script>\n<script src="admin-board.js"></script>\n<script src="admin.js"></script>\n',
            '<!-- ひまわり版: no admin view (admin-github.js, admin-board.js, admin.js): #admin points to the main version\'s (sunflower.js) -->\n')
assert not re.search(r'(src|href)="[^"]*starry[^"]*"', html), 'edition.py: a starry file is still named'
assert not re.search(r'(src|href)="(admin-pc|admin-board|members-crypto|sandbox)[^"]*"', html), 'edition.py: an admin-only file is still named'
# no admin view, so nothing would give the guide its own width back: an address of the view keeps the phone's width here
# (index.html sets the PC's width for #admin in the main version only, where admin.js gives it back when the view is left)
html = edit(html, """    // the admin view is laid out for a PC, and a phone shows it as on a PC: an address of the view takes the PC's width
    // from the start (admin.js keeps the guide's own in admVp, and gives it back when the view is left)
    if (/^#admin(-[a-z]+)?$/.test(location.hash)) { var vp = document.querySelector('meta[name="viewport"]'); if (vp) { d.admVp = vp.getAttribute('content'); vp.setAttribute('content', 'width=1280'); } }
""", '')
assert 'width=1280' not in html, 'edition.py: the PC width of the admin view is still set'
# the main version's newest state is read by live-github.js from the main folder (as text): no script tag of its own
html = edit(html, '<!-- the GitHub copy\'s newest state, as code (live-github.js; the admin view rewrites it): not in the single file -->\n<script src="data/live-data.js"></script>\n', '')
assert 'data/live-data.js' not in html, 'edition.py: data/live-data.js is still named'
open(p, 'w', encoding='utf-8').write(html)

# ---------------------------------------------------------------- README.md
p = os.path.join(out, 'README.md')
readme = open(p, encoding='utf-8').read()
part = open(os.path.join(here, 'README-edition.md'), encoding='utf-8').read().strip('\n')
readme = edit(readme, '# 文化祭ガイド Canvas\n', '# 文化祭ガイド Canvas ひまわり版\n')
head, rest = readme.split('\n## ', 1)
readme = head.rstrip('\n') + '\n\n' + part + '\n\n## ' + rest
# the main version's own words for making the editions are the edition's section above
readme = re.sub(r'## 星月夜版（別のフォルダ）の作り方\n.*?(?=\n## )', '', readme, count=1, flags=re.S)
readme = re.sub(r'## ひまわり版（別のフォルダ）の作り方\n.*?(?=\n## )', '', readme, count=1, flags=re.S)
# the archive of the admin view's painted looks stays in the main folder only
readme = re.sub(r'\| `' + ARCHIVE + r'/` \|[^\n]*\n', '', readme)
# the rows of files this folder does not have (the trial copy's sandbox.*, the other painting mode's files) go too; every
# file a row of the table still names is in the folder (checked; guide-single.html is made below)
def row_names(line):
    return re.findall(r'`([^`]+)`', line.split('|')[1])
def there(n):
    return n == 'guide-single.html' or os.path.exists(os.path.join(out, n))
readme = re.sub(r'(?m)^\| `[^\n]*\n', lambda m: '' if not any(there(n) for n in row_names(m.group(0))) else m.group(0), readme)
for line in readme.split('\n'):
    if line.startswith('| `'):
        for n in row_names(line):
            assert there(n), 'edition.py: README names ' + n + ', which is not in the edition'
readme = readme.replace('\n\n\n', '\n\n')
open(p, 'w', encoding='utf-8').write(readme)

# ---------------------------------------------------------------- guide-single.html
subprocess.run([sys.executable, os.path.join(out, 'build', 'bundle.py'), out, os.path.join(out, 'guide-single.html')], check=True)
print('ひまわり版:', out, len(names) + 1, 'files')
