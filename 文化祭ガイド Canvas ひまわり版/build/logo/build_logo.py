#!/usr/bin/env python3
"""Make the home logo img/canvas-logo.svg from the festival's logo picture (source_canvas_logo.jpg, next to this file).

The picture is a soft screenshot: brush lettering in pastel paint on a white canvas disc. The paint is cut out of the
canvas, its outline is traced into smooth curves (potrace), and those curves clip the paint's own colours, which are
embedded in the SVG as one small WebP. So the edges stay sharp at any size while the paint keeps its texture.

usage: python3 build/logo/build_logo.py [OUT.svg]      (default: build/logo/canvas-logo-pastel.svg, the logo in its
       own pastel paints; recolour_logo.py turns it into the theme's blues and greens in img/canvas-logo.svg)
needs: numpy, opencv-python, Pillow (with WebP), potracer (pip install potracer; it is imported as potrace)
"""
import sys, os, io, base64
import numpy as np, cv2
from PIL import Image
import potrace

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'source_canvas_logo.jpg')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'canvas-logo-pastel.svg')
X0, Y0, X1, Y1 = 110, 230, 850, 740                 # region of the picture that holds all of the paint, with room around it
CHROMA = 1.15                                        # cut out of the grey disc the paint looks greyer than in the picture: a little more colour keeps it pastel
UP = 4                                               # the outline is traced at 4x, so that the curves fall between source pixels

rgb_full = np.array(Image.open(SRC).convert('RGB'))
roi = rgb_full[Y0:Y1, X0:X1].copy()


# ------------------------------------------------------------------ 1. soft alpha: paint against the canvas disc
def soft_alpha(roi):
    lab = cv2.cvtColor(roi, cv2.COLOR_RGB2LAB).astype(np.float32)
    L = lab[..., 0]
    C = np.hypot(lab[..., 1] - 128, lab[..., 2] - 128)
    # rough mask: clearly coloured or clearly darker than the pale canvas
    rough = ((C > 10) | (L < 212)).astype(np.uint8)
    rough = cv2.morphologyEx(rough, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    grow = cv2.dilate(rough, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    # the canvas behind the paint: inpaint the grown mask, then smooth (the wash only changes slowly)
    bg = cv2.inpaint(roi, grow * 255, 9, cv2.INPAINT_TELEA)
    bg = cv2.GaussianBlur(bg, (0, 0), 6)
    blab = cv2.cvtColor(bg, cv2.COLOR_RGB2LAB).astype(np.float32)
    d = lab - blab
    # colour counts more than lightness, so the grey shading the picture puts around the letters stays out
    # while pale yellow paint comes in
    D = np.sqrt((0.55 * d[..., 0]) ** 2 + (1.6 * d[..., 1]) ** 2 + (1.6 * d[..., 2]) ** 2)
    return np.clip((D - 9.0) / 13.0, 0, 1)


alpha = soft_alpha(roi)
binm = (alpha > 0.5).astype(np.uint8)
n, lbl, stats, _ = cv2.connectedComponentsWithStats(binm, 8)
keep = stats[:, cv2.CC_STAT_AREA] >= 12               # specks of JPEG noise go
keep[0] = False
# the small grey ring right of the green smear is not paint (no colour; it looks like a speck on the screen): leave it out
DROP_BOXES = [(675, 185, 20, 20)]                     # in region coordinates
for i in range(1, n):
    x, y, w, h, area = stats[i]
    for bx, by, bw, bh in DROP_BOXES:
        if bx <= x and by <= y and x + w <= bx + bw and y + h <= by + bh:
            keep[i] = False
km = cv2.dilate(keep[lbl].astype(np.uint8), np.ones((5, 5), np.uint8))
alpha = alpha * km

# tight box of the paint, with a margin of 4 source px
ys, xs = np.nonzero(alpha > 0.02)
M = 4
cx0, cy0, cx1, cy1 = xs.min() - M, ys.min() - M, xs.max() + M + 1, ys.max() + M + 1
assert cx0 > 0 and cy0 > 0 and cx1 < roi.shape[1] and cy1 < roi.shape[0], 'paint touches the edge of the region'
alpha = alpha[cy0:cy1, cx0:cx1]
col = roi[cy0:cy1, cx0:cx1].astype(np.float32)
H, W = alpha.shape


# ------------------------------------------------------------------ 2. cleaned colours: paint pushed outward past its edge
def extend_colours(col, alpha):
    """Keep the colour where the paint is solid; outside, continue the nearest paint colour smoothly,
    so that an edge drawn anywhere near the outline never shows the canvas or a light fringe."""
    core = (alpha >= 0.9).astype(np.float32)
    core = cv2.erode(core, np.ones((2, 2), np.uint8))
    out = col.copy()
    filled = core > 0
    for sigma in (1.0, 2.0, 3.5, 6.0, 10.0, 18.0):
        wgt = cv2.GaussianBlur(core, (0, 0), sigma)
        num = np.stack([cv2.GaussianBlur(col[..., k] * core, (0, 0), sigma) for k in range(3)], -1)
        ok = (wgt > 0.08) & ~filled
        out[ok] = num[ok] / wgt[ok][:, None]
        filled |= ok
    out[~filled] = col[core > 0].mean(0)
    return out


def more_colour(rgb, k):
    lab = cv2.cvtColor(np.uint8(np.clip(rgb, 0, 255)), cv2.COLOR_RGB2LAB).astype(np.float32)
    lab[..., 1:] = 128 + (lab[..., 1:] - 128) * k
    return cv2.cvtColor(np.uint8(np.clip(lab, 0, 255)), cv2.COLOR_LAB2RGB).astype(np.float32)


colours = Image.fromarray(np.uint8(np.clip(more_colour(extend_colours(col, alpha), CHROMA), 0, 255)))


# ------------------------------------------------------------------ 3. the outline, traced into curves
a_s = cv2.GaussianBlur(alpha, (0, 0), 1.0)            # calm the JPEG noise along the edge before tracing
a_up = cv2.resize(a_s, (W * UP, H * UP), interpolation=cv2.INTER_CUBIC)
plist = potrace.Bitmap(~(a_up >= 0.5)).trace(turdsize=40, alphamax=1.0, opticurve=True, opttolerance=0.6)


def num(v):
    # 0.1 px in the source grid is enough; no leading zero, no trailing zeros
    s = ('%.1f' % v).rstrip('0').rstrip('.')
    if s.startswith('0.'):
        s = s[1:]
    elif s.startswith('-0.'):
        s = '-' + s[2:]
    return '0' if s in ('', '-0', '-') else s


def join(nums):
    # numbers after a command letter: a space only where the next number does not start with '-' or '.'
    out = ''
    for i, n in enumerate(nums):
        if i and not (n.startswith('-') or (n.startswith('.') and ('.' in nums[i - 1]))):
            out += ' '
        out += n
    return out


def implicit(seg):
    # 'c1 2 3 4 5 6c7 8...' -> 'c1 2 3 4 5 6 7 8...': a command letter that repeats the one before may be left out
    out, last = [], None
    for piece in seg:
        cmd, rest = piece[0], piece[1:]
        if cmd == last and cmd in 'cl':
            out.append(('' if rest.startswith('-') else ' ') + rest)
        else:
            out.append(piece)
        last = cmd
    return ''.join(out)


def path_d(plist, scale):
    """potrace curves as compact SVG path data: relative commands, in source pixels."""
    parts = []
    for curve in plist:
        cur = [round(curve.start_point.x / scale, 1), round(curve.start_point.y / scale, 1)]
        seg = ['M' + join([num(cur[0]), num(cur[1])])]
        for s in curve:
            if s.is_corner:
                c, e = s.c, s.end_point
                p1 = [round(c.x / scale, 1), round(c.y / scale, 1)]
                p2 = [round(e.x / scale, 1), round(e.y / scale, 1)]
                seg.append('l' + join([num(p1[0] - cur[0]), num(p1[1] - cur[1]), num(p2[0] - p1[0]), num(p2[1] - p1[1])]))
                cur = p2
            else:
                q1 = [round(s.c1.x / scale, 1), round(s.c1.y / scale, 1)]
                q2 = [round(s.c2.x / scale, 1), round(s.c2.y / scale, 1)]
                q3 = [round(s.end_point.x / scale, 1), round(s.end_point.y / scale, 1)]
                seg.append('c' + join([num(v) for v in (q1[0] - cur[0], q1[1] - cur[1], q2[0] - cur[0], q2[1] - cur[1], q3[0] - cur[0], q3[1] - cur[1])]))
                cur = q3
        seg.append('z')
        parts.append(implicit(seg))
    return ''.join(parts)


# ------------------------------------------------------------------ 4. the SVG: the traced outline clips the embedded colours
buf = io.BytesIO()
colours.save(buf, 'WEBP', quality=80, method=6)
data = base64.b64encode(buf.getvalue()).decode('ascii')
svg = ('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 %d %d" width="%d" height="%d">'
       '<clipPath id="p"><path clip-rule="evenodd" d="%s"/></clipPath>'
       '<image width="%d" height="%d" preserveAspectRatio="none" clip-path="url(#p)" xlink:href="data:image/webp;base64,%s"/></svg>\n'
       % (W, H, W, H, path_d(plist, UP), W, H, data))
open(OUT, 'w', encoding='ascii').write(svg)
print('%s: %d x %d, %d bytes (colours %d bytes of WebP), %d curves' % (OUT, W, H, len(svg.encode('ascii')), len(buf.getvalue()), len(plist)))
