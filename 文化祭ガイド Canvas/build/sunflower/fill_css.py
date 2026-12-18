#!/usr/bin/env python3
"""Writes paint.py's head positions (heads.css) and raster.js's tiny ground into theme-sunflower.css.
usage: python3 build/sunflower/fill_css.py APPDIR RASTER_LOG"""
import sys, os, re
app, log = sys.argv[1], sys.argv[2]
p = os.path.join(app, 'theme-sunflower.css'); s = open(p, encoding='utf-8').read()
heads = open(os.path.join(app, 'build/sunflower/heads.css')).read().strip()
s = re.sub(r'(:where\(html\.sunflower\) \.sf-head\.h\d+ \{[^}]*\}\n)+', heads + '\n', s, count=1)
tiny = re.search(r'tiny (data:image/webp;base64,\S+)', open(log).read()).group(1)
s = re.sub(r'url\("data:image/webp;base64,[^"]+"\) 0 0 / 100% 100% no-repeat;', 'url("%s") 0 0 / 100%% 100%% no-repeat;' % tiny, s, count=1)
open(p, 'w', encoding='utf-8').write(s)
