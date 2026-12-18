#!/usr/bin/env python3
"""The logo in the sunflower mode's paints (img/sunflower/logo.svg), from the pastel logo (build/logo/canvas-logo-pastel.svg).
The outline and the texture of the paint stay; only the colours of the embedded WebP change, as build/logo/recolour_logo.py
does for the main look. On the light blue-green wall of the painting the logo has to be dark: each pastel turns into a
deep paint of the sunflower pictures (pink to vermilion orange, yellow to a deep ochre, green to olive, sky to
ultramarine, lilac to a deep violet blue) and its lightness is brought down, so that the word reads 3:1 and more on the wall.
usage: python3 build/sunflower/logo.py APPDIR"""
import sys, os, io, re, base64
import numpy as np
from PIL import Image
APP = sys.argv[1]
svg = open(os.path.join(APP, 'build/logo/canvas-logo-pastel.svg'), encoding='ascii').read()
m = re.search(r'xlink:href="data:image/webp;base64,([^"]+)"', svg)
a = np.asarray(Image.open(io.BytesIO(base64.b64decode(m.group(1)))).convert('RGB')).astype(float) / 255
r, g, b = a[..., 0], a[..., 1], a[..., 2]
mx, mn = a.max(-1), a.min(-1)
l = (mx + mn) / 2
d = mx - mn
s = np.where(d == 0, 0, d / np.where(l < .5, mx + mn, 2 - mx - mn + 1e-9))
rc, gc, bc = [np.where(d > 1e-9, (mx - c) / (d + 1e-9), 0) for c in (r, g, b)]
h = np.where(r == mx, bc - gc, np.where(g == mx, 2 + rc - bc, 4 + gc - rc))
h = (h / 6) % 1 * 360
HUES = [(0, 16), (45, 34), (65, 44), (110, 62), (160, 200), (205, 222), (260, 236), (320, 8), (360, 16)]
h = np.interp(h, [p[0] for p in HUES], [p[1] for p in HUES])
s = np.clip(s * 2.2 + .25, 0, .92)
l = np.clip(.06 + (l - .45) * .62, .05, .5)
q = np.where(l < .5, l * (1 + s), l + s - l * s)
p = 2 * l - q
def ch(t):
    t = t % 1
    return np.where(t < 1 / 6, p + (q - p) * 6 * t, np.where(t < .5, q, np.where(t < 2 / 3, p + (q - p) * (2 / 3 - t) * 6, p)))
out = np.stack([ch(h / 360 + 1 / 3), ch(h / 360), ch(h / 360 - 1 / 3)], -1)
buf = io.BytesIO()
Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype('uint8')).save(buf, 'WEBP', quality=82, method=6)
Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype('uint8')).save('/tmp/claude-0/s/197317610536/scratchpad/work/sf-d2/logo-sf.png')
open(os.path.join(APP, 'img/sunflower/logo.svg'), 'w', encoding='ascii').write(svg.replace(m.group(1), base64.b64encode(buf.getvalue()).decode('ascii')))
print('lightness range', float(l.min()), float(l.max()))
