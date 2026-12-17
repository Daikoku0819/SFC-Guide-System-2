#!/usr/bin/env python3
"""The night of the starry mode (星月夜モード) whatever the phone's own setting.

app.css and theme-canvas.css keep their night rules in blocks "@media (prefers-color-scheme: dark)" whose rules start
with :root:not([data-theme="light"]). The starry mode (html.starry, starry.js) wears that night on every phone, so each
such block is followed by its twin: the same rules, outside the media query, for TWIN (as specific as the block's
own selector, and right after it, so that it wins and loses against every other rule exactly as the block does).
The twin also serves a page set to data-theme="dark" (app.css had its twins for that already).

  python3 build/starry/night_twins.py APP_DIR           check: every block has its twin, word for word (exit 1 if not)
  python3 build/starry/night_twins.py APP_DIR --write   write the missing twins (a block that changed: fix its twin by hand
                                                        or delete it and write again)
"""
import os
import re
import sys

FILES = ['app.css', 'theme-canvas.css']
DARK = re.compile(r'@media \(prefers-color-scheme: dark\) \{')
OWN = ':root:not([data-theme="light"])'
TWIN = ':root:is([data-theme="dark"], .starry)'


def blocks(s):
    for m in DARK.finditer(s):
        i, d = m.end(), 1
        while d:
            if s[i] == '{':
                d += 1
            elif s[i] == '}':
                d -= 1
            i += 1
        yield m.start(), i, s[m.end():i - 1]


def strip(css):
    return re.sub(r'\s+', ' ', re.sub(r'/\*.*?\*/', '', css, flags=re.S)).strip()


def twin_of(inner):
    rules = re.sub(r'/\*.*?\*/', '', inner, flags=re.S)
    assert OWN in rules, 'a night block without ' + OWN
    # the block's rules, one step less indented (comments and blank lines left out)
    lines = [ln[2:] if ln.startswith('  ') else ln.strip() for ln in rules.replace(OWN, TWIN).split('\n')]
    return '\n'.join(ln.rstrip() for ln in lines if ln.strip())


def main():
    app, write = sys.argv[1], '--write' in sys.argv
    bad = 0
    for f in FILES:
        p = os.path.join(app, f)
        s = open(p, encoding='utf-8').read()
        out, last = [], 0
        for a, b, inner in blocks(s):
            want = twin_of(inner)
            # the twin stands right after the block (blank lines and comments between are allowed)
            rest = s[b:]
            lead = re.match(r'(?:\s|/\*.*?\*/)*', rest, flags=re.S).end()
            if strip(rest[lead:lead + len(want) + 400]).startswith(strip(want)):
                continue
            line = s[:a].count('\n') + 1
            if not write:
                print('%s:%d: the night block has no twin for %s' % (f, line, TWIN))
                bad += 1
                continue
            out.append(s[last:b])
            out.append('\n' + want)
            last = b
        if write and out:
            out.append(s[last:])
            open(p, 'w', encoding='utf-8').write(''.join(out))
            print('%s: twins written' % f)
    if bad:
        sys.exit(1)
    if not write:
        print('night twins: every block has its twin')


if __name__ == '__main__':
    main()
