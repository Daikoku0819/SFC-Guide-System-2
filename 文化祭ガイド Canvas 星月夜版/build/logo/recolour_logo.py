#!/usr/bin/env python3
"""Turn the logo's pastel paints into the theme's (theme-canvas.css 「油絵具」): img/canvas-logo.svg.

The pastel logo (canvas-logo-pastel.svg, made by build_logo.py) keeps its outline and the texture of its paint; only
the colours of the embedded WebP change. Each pastel moves to a paint of the theme's cool families, so the logo is no
rainbow: pink and lilac to indigo and violet indigo, yellow to a blue teal, the sage green to viridian, the sky to
Prussian blue. Every colour keeps its lightness, and its saturation is raised, so the light paint glows on the home's
dark ground instead of looking chalky, and still reads on the white top bar.

usage: python3 build/logo/recolour_logo.py [IN.svg [OUT.svg]]
       (default: build/logo/canvas-logo-pastel.svg -> img/canvas-logo.svg of this project)
needs: numpy, Pillow (with WebP)
"""
import sys, os, io, re, base64
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'canvas-logo-pastel.svg')
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.normpath(os.path.join(HERE, '..', '..', 'img', 'canvas-logo.svg'))
# where each hue of the pastel logo goes (degrees, pastel -> theme), read round the circle between the points
HUES = [(0, 250), (45, 198), (65, 190), (110, 166), (160, 178), (205, 212), (260, 234), (320, 247), (360, 250)]
SAT_K, SAT_ADD, SAT_MAX = 1.6, .06, .9          # saturation: times 1.6, plus .06, at most .9

svg = open(SRC, encoding='ascii').read()
m = re.search(r'xlink:href="data:image/webp;base64,([^"]+)"', svg)
a = np.asarray(Image.open(io.BytesIO(base64.b64decode(m.group(1)))).convert('RGB')).astype(float) / 255

# RGB -> HLS
r, g, b = a[..., 0], a[..., 1], a[..., 2]
mx, mn = a.max(-1), a.min(-1)
l = (mx + mn) / 2
d = mx - mn
s = np.where(d == 0, 0, d / np.where(l < .5, mx + mn, 2 - mx - mn + 1e-9))
rc, gc, bc = [np.where(d > 1e-9, (mx - c) / (d + 1e-9), 0) for c in (r, g, b)]
h = np.where(r == mx, bc - gc, np.where(g == mx, 2 + rc - bc, 4 + gc - rc))
h = (h / 6) % 1 * 360

h = np.interp(h, [p[0] for p in HUES], [p[1] for p in HUES])
s = np.clip(s * SAT_K + SAT_ADD, 0, SAT_MAX)

# HLS -> RGB
q = np.where(l < .5, l * (1 + s), l + s - l * s)
p = 2 * l - q
def channel(t):
    t = t % 1
    return np.where(t < 1 / 6, p + (q - p) * 6 * t, np.where(t < .5, q, np.where(t < 2 / 3, p + (q - p) * (2 / 3 - t) * 6, p)))
out = np.stack([channel(h / 360 + 1 / 3), channel(h / 360), channel(h / 360 - 1 / 3)], -1)

buf = io.BytesIO()
Image.fromarray((np.clip(out, 0, 1) * 255 + .5).astype('uint8')).save(buf, 'WEBP', quality=82, method=6)
open(OUT, 'w', encoding='ascii').write(svg.replace(m.group(1), base64.b64encode(buf.getvalue()).decode('ascii')))
print('wrote', OUT, len(buf.getvalue()), 'bytes of paint')
