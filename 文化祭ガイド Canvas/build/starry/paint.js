// Paints the 星月夜版's hero: original brushstroke SVGs after the motifs of van Gogh's "The Starry Night" (1889).
// Deterministic (seeded). Frame 480 x 440. Writes the SVGs here (build/starry/), the two the page shows as they are
// (land.svg, band.svg) also into <app>/img/starry/; raster.js makes the hero's WebP pictures from them.
// usage: node paint.js <appdir>
const fs = require('fs'), path = require('path');
const OUT = path.join(process.argv[2], 'img', 'starry');
fs.mkdirSync(OUT, { recursive: true });
const W = 480, H = 440;
let seed = 35;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function pick(a) { return a[Math.floor(rnd() * a.length)]; }
const f1 = n => (Math.round(n * 10) / 10).toString();

// ---------- the sky's motifs (frame coordinates)
const MOON = { x: 390, y: 50, r: 17, halo: 42 };
const STARS = [
  { x: 128, y: 40, r: 7, halo: 27 }, { x: 236, y: 30, r: 6, halo: 22 }, { x: 318, y: 34, r: 5, halo: 19 },
  { x: 54, y: 122, r: 5, halo: 19 }, { x: 160, y: 112, r: 4, halo: 16 }, { x: 424, y: 150, r: 6, halo: 24 },
  { x: 140, y: 214, r: 5, halo: 19 }, { x: 426, y: 256, r: 4, halo: 17 }, { x: 470, y: 64, r: 5, halo: 18 },
];
// the great rolling wave: a wide swirl whose calm eye holds the logo, and a smaller one turning against it
const VORT = [
  { x: 278, y: 166, R: 112, s: 1.0, dir: 1, eye: 64 },
  { x: 166, y: 262, R: 40, s: 1.0, dir: -1, eye: 0 },
];
const HORIZON = 300; // where the hills begin, roughly

function field(x, y) {
  // the sky's wind: to the right, rolling in long waves
  let vx = 1, vy = .32 * Math.sin(x / 62 + y / 44) + .18 * Math.sin(x / 23 - y / 31);
  for (const v of VORT) {
    const dx = x - v.x, dy = y - v.y, r = Math.hypot(dx, dy) || 1;
    const k = 3.2 * Math.exp(-Math.pow(r / (v.R * 1.25), 2));
    // tangential with a little inward pull, so the strokes spiral
    vx += k * (v.dir * -dy / r - .22 * dx / r);
    vy += k * (v.dir * dx / r - .22 * dy / r);
  }
  for (const s of STARS.concat([MOON])) {
    const dx = x - s.x, dy = y - s.y, r = Math.hypot(dx, dy) || 1;
    if (r < s.halo * 1.15) { const k = 6; vx += k * -dy / r; vy += k * dx / r; }
  }
  const n = Math.hypot(vx, vy) || 1;
  return [vx / n, vy / n];
}
function trace(x, y, len, step) {
  const pts = [[x, y]];
  let px = x, py = y;
  const n = Math.max(2, Math.round(len / step));
  for (let i = 0; i < n; i++) { const [ux, uy] = field(px, py); px += ux * step; py += uy * step; pts.push([px, py]); }
  return pts;
}
function pathOf(pts) {
  // a quadratic through the traced line: start, middle as control, end
  const a = pts[0], m = pts[Math.floor(pts.length / 2)], b = pts[pts.length - 1];
  const cx = 2 * m[0] - (a[0] + b[0]) / 2, cy = 2 * m[1] - (a[1] + b[1]) / 2;
  return `M${f1(a[0])} ${f1(a[1])}Q${f1(cx)} ${f1(cy)} ${f1(b[0])} ${f1(b[1])}`;
}
// ribbon strength (0..1) at a point: bands along spiral arms of the two vortices, the paler swirls
function ribbon(x, y) {
  let best = 0;
  for (const v of VORT) {
    const dx = x - v.x, dy = y - v.y, r = Math.hypot(dx, dy);
    if (r > v.R * 1.55) continue;
    const th = Math.atan2(dy, dx) * v.dir;
    const period = v.R * .42;
    const ph = r / period - th / (2 * Math.PI);
    const band = Math.pow(Math.max(0, Math.cos(2 * Math.PI * ph)), 3);
    const fade = (1 - Math.pow(Math.min(1, r / (v.R * 1.55)), 2.2)) * (v.eye ? Math.min(1, Math.max(0, (r - v.eye) / 18)) : 1);
    best = Math.max(best, band * fade);
  }
  // the long wind-band across the sky, from the left edge into the wave and on to the right
  const yb = 252 + 16 * Math.sin(x / 60);
  const d = Math.abs(y - yb) / 12;
  if (d < 1) best = Math.max(best, .5 * (1 - d) * (x < 150 || x > 400 ? 1 : .25));
  return best;
}

const BLUES = ['#18296c', '#1c3280', '#21408f', '#2a4fa6', '#1a3a78', '#153062', '#2d5bb4', '#24479a', '#14275e'];
const MIDS = ['#3c6cc0', '#4a7ccc', '#3a78b8', '#2f6aa8', '#4f86c4'];
const PALES = ['#7fb3d8', '#9fc8e0', '#bcdbe4', '#d9ebe6', '#8ec6cf', '#6aa9c9', '#e8f0de'];
const TURQ = ['#4b9fb2', '#5cb0bd', '#3e8ea8'];

// buckets: { key: [paths] }, key = color|width|opacity; ordered layers
function Layer() { const m = new Map(); return { add(c, w, o, d) { const k = c + '|' + w + '|' + o; if (!m.has(k)) m.set(k, []); m.get(k).push(d); }, svg() { let s = ''; for (const [k, ds] of m) { const [c, w, o] = k.split('|'); s += `<path stroke="${c}" stroke-width="${w}"${o !== '1' ? ` stroke-opacity="${o}"` : ''} d="${ds.join('')}"/>`; } return s; }, size() { let n = 0; for (const ds of m.values()) n += ds.length; return n; } }; }
const W_Q = [2.2, 2.8, 3.4, 4];
function qw(lo, hi) { const w = lo + rnd() * (hi - lo); return W_Q.reduce((a, b) => Math.abs(b - w) < Math.abs(a - w) ? b : a); }

// ---------- base sky
const base = Layer(), base2 = Layer(), swirlA = Layer(), swirlB = Layer(), halos = Layer();
const SP = 6.2;
for (let gy = -6; gy < HORIZON + 40; gy += SP * .82) {
  for (let gx = -6; gx < W + 6; gx += SP) {
    const x = gx + (rnd() - .5) * SP, y = gy + (rnd() - .5) * SP;
    const len = 9 + rnd() * 9;
    const pts = trace(x, y, len, 3);
    const d = pathOf(pts);
    // darker towards the top corners and the horizon, a lighter mid sky
    const dark = Math.min(1, Math.max(0, (y - 180) / 140)) * .6 + (y < 40 ? .2 : 0);
    const c = rnd() < .22 - dark * .18 ? pick(MIDS) : pick(BLUES);
    base.add(c, qw(2.8, 4), rnd() < .5 ? '1' : '.9', d);
  }
}
// a second, sparser pass: the broken colour of the sky, lighter blues and greens
for (let i = 0; i < 900; i++) {
  const x = rnd() * W, y = rnd() * (HORIZON + 10);
  const pts = trace(x, y, 8 + rnd() * 8, 3);
  const r = rnd();
  base2.add(r < .55 ? pick(MIDS) : r < .8 ? pick(TURQ) : '#0f1f52', qw(2.2, 3), '1', pathOf(pts));
}
// ---------- the swirls (paler), split by vortex for the two drifting layers
for (let i = 0; i < 7000; i++) {
  const x = rnd() * W, y = rnd() * (HORIZON - 10);
  const s = ribbon(x, y);
  if (s < .18 || rnd() > s * 1.15) continue;
  const pts = trace(x, y, 14 + rnd() * 14, 3);
  const nearA = Math.hypot(x - VORT[0].x, y - VORT[0].y) / VORT[0].R < Math.hypot(x - VORT[1].x, y - VORT[1].y) / VORT[1].R;
  const L = nearA ? swirlA : swirlB;
  const c = s > .75 ? pick(PALES.slice(2)) : s > .45 ? pick(PALES) : pick(MIDS.concat(TURQ));
  L.add(c, qw(2.2, 3.6), rnd() < .3 ? '.85' : '1', pathOf(pts));
}
// ---------- halos round the stars and the moon: rings of tangential strokes
function halo(s, isMoon, halos) {
  const rings = isMoon
    ? [[.42, .6, ['#fbe9a8', '#f8e08e', '#fff0c0']], [.6, .78, ['#f5c84a', '#f2c230', '#f7d35a']], [.78, .95, ['#cfe0b0', '#b9d8c4', '#dbe7c0']], [.95, 1.12, ['#7fb3d0', '#9cc4d2', '#6aa0c8']]]
    : [[.0, .32, ['#fffbe6', '#fff2b8', '#fde88e']], [.32, .55, ['#f5cf3c', '#f2c230', '#f8dc62']], [.55, .78, ['#e5e2a0', '#d6e4b4', '#f0e08a']], [.78, 1.0, ['#9ccad4', '#b6d6d6', '#7fbad0']], [1.0, 1.12, ['#5d93c6', '#6aa6c8']]];
  for (const [a, b, cols] of rings) {
    const r0 = s.halo * a, r1 = s.halo * b;
    const rm = (r0 + r1) / 2;
    const n = Math.max(6, Math.round(2 * Math.PI * Math.max(rm, 4) / 6.5) * (rm < 6 ? 1 : 1.4));
    for (let i = 0; i < n; i++) {
      const th = (i / n) * 2 * Math.PI + rnd() * .5;
      const r = r0 + rnd() * (r1 - r0);
      const arc = Math.min(1.2, (7 + rnd() * 7) / Math.max(r, 3));
      if (r < 2.5) { halos.add(pick(cols), qw(3.4, 4), '1', `M${f1(s.x - 2)} ${f1(s.y)}h4`); continue; }
      const t0 = th, t1 = th + arc, tm = (t0 + t1) / 2;
      const p = t => [s.x + r * Math.cos(t), s.y + r * Math.sin(t)];
      const A = p(t0), B = p(t1), M = p(tm);
      const cx = 2 * M[0] - (A[0] + B[0]) / 2, cy = 2 * M[1] - (A[1] + B[1]) / 2;
      halos.add(pick(cols), qw(2.2, a < .3 ? 4 : 3.4), '1', `M${f1(A[0])} ${f1(A[1])}Q${f1(cx)} ${f1(cy)} ${f1(B[0])} ${f1(B[1])}`);
    }
  }
}
const starLayers = STARS.map(s => { const L = Layer(); halo(s, false, L); return L; });
const moonHalo = Layer(); halo(MOON, true, moonHalo);
// the crescent itself, crisp: an orange-gold sickle whose dark side is the night (a disc of the sky's deep blues cut
// out of it, so it reads as a crescent and not as a sun), painted in short strokes along its curve over a solid
// silhouette. Its own seeded strokes; the land below keeps the strokes it was first drawn with (seed reset there)
const moon = Layer(), moonFill = [];
{
  let ms = 1889;
  const mr = () => { ms = (ms * 1664525 + 1013904223) >>> 0; return ms / 4294967296; };
  const mp = a => a[Math.floor(mr() * a.length)];
  const R = MOON.r, BX = MOON.x + 8.5, BY = MOON.y - 5.5, BR = R * .9;   // the bite: an offset disc to the upper right
  const inBite = (x, y) => Math.hypot(x - BX, y - BY) < BR;
  // the silhouette: the gold disc, then the dark of the bite inside it (clipped to the disc)
  moonFill.push(`<clipPath id="mc"><circle cx="${MOON.x}" cy="${MOON.y}" r="${R}"/></clipPath>` +
    `<circle cx="${MOON.x}" cy="${MOON.y}" r="${R}" fill="#f2a62a"/>` +
    `<circle clip-path="url(#mc)" cx="${BX}" cy="${BY}" r="${BR}" fill="#162a6e"/>`);
  for (let i = 0; i < 260; i++) {
    const th = mr() * Math.PI * 2, r = Math.sqrt(mr()) * R * .96;
    const x = MOON.x + r * Math.cos(th), y = MOON.y + r * Math.sin(th);
    if (inBite(x, y)) {
      // the dark side: deep blue strokes turning with the halo
      const a = th + Math.PI / 2;
      moon.add(mp(['#14276a', '#1a3078', '#203a86', '#112260']), 2.2, '1', `M${f1(x - 1.6 * Math.cos(a))} ${f1(y - 1.6 * Math.sin(a))}L${f1(x + 1.6 * Math.cos(a))} ${f1(y + 1.6 * Math.sin(a))}`);
    } else {
      // the sickle: strokes along its curve, brighter toward its outer rim
      const a = th + Math.PI / 2, rim = r / R;
      const c = rim > .72 ? mp(['#ffd04a', '#ffdc6a', '#ffe58a']) : mp(['#f39c1e', '#f6a623', '#f7b52a', '#ee9214']);
      moon.add(c, 2.2, '1', `M${f1(x - 2 * Math.cos(a))} ${f1(y - 2 * Math.sin(a))}L${f1(x + 2 * Math.cos(a))} ${f1(y + 2 * Math.sin(a))}`);
    }
  }
  // a thin bright line along the sickle's outer edge
  moon.add('#fff1b0', 1.6, '.9', (() => { const p = t => [MOON.x + (R - .8) * Math.cos(t), MOON.y + (R - .8) * Math.sin(t)]; const A = p(.75), B = p(2.57), C = p(4.4); return `M${f1(A[0])} ${f1(A[1])}A${R - .8} ${R - .8} 0 0 1 ${f1(B[0])} ${f1(B[1])}A${R - .8} ${R - .8} 0 0 1 ${f1(C[0])} ${f1(C[1])}`; })());
}
seed = 1624703075;   // where the first painting's moon left the sequence: the land is drawn as it was

// ---------- the land: hills, the village, the ground
const land = Layer(), landFill = [];
function hillY(x, k) {
  if (k === 0) return 292 + 14 * Math.sin(x / 70 + .6) + 8 * Math.sin(x / 31) - (x > 330 ? (x - 330) * .18 : 0);
  return 324 + 10 * Math.sin(x / 55 + 2) + 5 * Math.sin(x / 19);
}
// far hills: a blue band with pale ridge strokes
landFill.push(`<path fill="#1b2a63" d="M0 ${f1(hillY(0, 0))}${Array.from({ length: 49 }, (_, i) => `L${i * 10} ${f1(hillY(i * 10, 0))}`).join('')}L480 440H0Z"/>`);
for (let i = 0; i < 700; i++) {
  const x = rnd() * W, y0 = hillY(x, 0), y = y0 + rnd() * 46;
  const ang = Math.atan2(hillY(x + 4, 0) - hillY(x - 4, 0), 8) + (y - y0) / 60 * .4;
  const L = 8 + rnd() * 10;
  const c = y - y0 < 6 ? pick(['#6d8fc8', '#5a7fbf', '#8aa6d4']) : pick(['#22357a', '#2b4290', '#1d2d6a', '#33509a', '#3d5ea6']);
  land.add(c, qw(2.8, 4), '1', `M${f1(x)} ${f1(y)}l${f1(Math.cos(ang) * L)} ${f1(Math.sin(ang) * L)}`);
}
// near ground: deep blue-green, darker downwards, fading to the page's night at the bottom (CSS adds the fade)
landFill.push(`<path fill="#13204a" d="M0 ${f1(hillY(0, 1))}${Array.from({ length: 49 }, (_, i) => `L${i * 10} ${f1(hillY(i * 10, 1))}`).join('')}L480 440H0Z"/>`);
for (let i = 0; i < 900; i++) {
  const x = rnd() * W, y0 = hillY(x, 1), y = y0 + rnd() * (H - y0);
  const L = 8 + rnd() * 10, ang = (rnd() - .5) * .5 + Math.sin(x / 40) * .25;
  const deep = (y - y0) / (H - y0);
  const c = deep < .3 ? pick(['#1f3566', '#243e6e', '#2a4a5e', '#1c3a52']) : pick(['#142449', '#12203f', '#16284a', '#101b38']);
  land.add(c, qw(2.8, 4), '1', `M${f1(x)} ${f1(y)}l${f1(Math.cos(ang) * L)} ${f1(Math.sin(ang) * L)}`);
}
// the village: small houses between the hills, painted in short strokes, a church with a spire, lit windows
const houses = [], windows = [], vill = Layer();
const VX = [150, 166, 188, 204, 222, 238, 256, 300, 316, 332, 350, 366, 384, 400, 418, 436, 452];
VX.forEach((x, i) => {
  const w = 11 + (i * 7 % 7), h = 8 + (i * 5 % 7), base = hillY(x, 1) + 9 + (i % 3) * 5;
  const rh = 5 + (i % 3);
  const wall = ['#2a4f7c', '#24467a', '#1f3f6c', '#2d5a78', '#355a86'][i % 5], wall2 = ['#3b6a96', '#2f5f8a', '#46719a'][i % 3];
  const roof = ['#3c5f9a', '#2c4a86', '#4a6aa6', '#5a7ab0'][i % 4];
  houses.push(`<path fill="${wall}" d="M${x} ${base}v-${h}h${w}v${h}z"/><path fill="${roof}" d="M${x - 2} ${base - h}l${w / 2 + 2} -${rh}l${w / 2 + 2} ${rh}z"/>`);
  for (let k = 0; k < 4; k++) vill.add(pick([wall, wall2]), 2.2, '1', `M${f1(x + 1.5 + rnd() * (w - 3))} ${f1(base - 1)}l${f1((rnd() - .5) * 1.5)} -${f1(h * (.5 + rnd() * .4))}`);
  vill.add('#0b1430', 2.2, '1', `M${x - 2.5} ${f1(base - h + .3)}l${f1(w / 2 + 2.5)} -${rh}l${f1(w / 2 + 2.5)} ${rh}`);
  vill.add('#0b1430', 1.6, '1', `M${x} ${base - h}v${h}M${x + w} ${base - h}v${h}`);
  vill.add(pick(['#7f9fd0', '#8fb0d8']), 1.6, '.8', `M${f1(x + 1)} ${f1(base - h - 1.5)}l${f1(w / 2 - 1)} -${rh - 1.5}`);
  if (i % 4 !== 3) windows.push([x + 2.5 + (i % 2) * 4, base - h + 3]);
  if (i % 3 === 0 && w > 13) windows.push([x + w - 5.5, base - h + 4]);
});
// dark round trees among the houses
[[180, 6], [244, 7], [292, 5], [344, 6], [410, 7]].forEach(([x, r]) => {
  const y = hillY(x, 1) + 8;
  for (let k = 0; k < 10; k++) { const a = rnd() * 6.28, q = rnd() * r; vill.add(pick(['#12301f', '#183a28', '#0f2418']), 3.4, '1', `M${f1(x + q * Math.cos(a))} ${f1(y - r + q * Math.sin(a))}l${f1((rnd() - .5) * 3)} -${f1(3 + rnd() * 3)}`); }
});
// the church: a tall narrow spire
const CX = 278, CB = hillY(278, 1) + 13;
houses.push(`<path fill="#2a4f84" stroke="#0b1430" stroke-width="1.4" stroke-linejoin="round" d="M${CX - 9} ${CB}v-16h20v16z"/><path fill="#355c94" stroke="#0b1430" stroke-width="1.4" stroke-linejoin="round" d="M${CX - 3} ${CB - 16}v-12l4 -28l4 28v12z"/>`);
windows.push([CX - 5, CB - 11], [CX + 4, CB - 11]);
const wins = windows.map(([x, y]) => `<rect x="${x}" y="${y}" width="3.4" height="3.4" rx=".6" fill="#ffd24a"/>`).join('');
const winGlow = windows.map(([x, y]) => `<circle cx="${x + 1.7}" cy="${y + 1.7}" r="5.5" fill="#ffcf40" fill-opacity=".2"/>`).join('');

// ---------- the cypress: a dark flame rising from the foreground, of long upward curling strokes
const cyp = Layer(), cypFill = [];
const CYX = 92, CYTOP = 6;
function cypHalfW(y) { // width profile: a flame, wide low, a thin wavering tip; tongues lick out along the edges
  const t = (y - CYTOP) / (H - CYTOP);
  return Math.max(1.5, 40 * Math.pow(t, .8) + 3);
}
function tongue(y, side) { const k = Math.sin(y / 23 + side * 1.7); return Math.pow(Math.max(0, k), 4) * (6 + 10 * (y - CYTOP) / H); }
function cypCX(y) { return CYX + 9 * Math.sin((y - CYTOP) / 64) + (y < 140 ? (140 - y) * .1 : 0); }
let left = '', right = '';
for (let y = CYTOP; y <= H; y += 4) {
  const hw = cypHalfW(y), cx = cypCX(y);
  left += `L${f1(cx - hw - tongue(y, 0))} ${y}`;
  right = `L${f1(cx + hw + tongue(y, 1))} ${y}` + right;
}
cypFill.push(`<path fill="#0a1510" d="M${f1(cypCX(CYTOP))} ${CYTOP - 6}${left}${right}Z"/>`);
for (let i = 0; i < 1300; i++) {
  const y = CYTOP + 4 + Math.pow(rnd(), .8) * (H - CYTOP), hw = cypHalfW(y), cx = cypCX(y);
  const side = rnd() * 2 - 1;
  const x = cx + side * (hw + tongue(y, side < 0 ? 0 : 1) * .7);
  const L = 14 + rnd() * 20;
  const sway = 7 * Math.sin(y / 23 + (side < 0 ? 0 : 1) * 1.7) + side * 6;
  const r = rnd();
  const c = r < .035 ? pick(['#4f5a2c', '#5d6431', '#3e5230']) : r < .3 ? pick(['#142a1c', '#183020', '#1d3424', '#2a3a2a']) : pick(['#0b1712', '#0e1d15', '#0a140f', '#101a18', '#1a2418', '#121c24']);
  cyp.add(c, qw(2.8, 4), '1', `M${f1(x)} ${f1(y)}c${f1(sway * .2)} ${f1(-L * .35)} ${f1(sway * 1.1)} ${f1(-L * .6)} ${f1(sway * .6)} ${f1(-L)}`);
}

const head = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`;
const box = st => { const h = st.halo * 1.25; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f1(st.x - h)} ${f1(st.y - h)} ${f1(2 * h)} ${f1(2 * h)}" width="${Math.round(2 * h)}" height="${Math.round(2 * h)}">`; };
const strokeG = s => `<g fill="none" stroke-linecap="round">${s}</g>`;
const files = {
  // the sky: a ground colour, the base strokes, the broken colour, the halos and the moon (still)
  'sky.svg': head + `<rect width="${W}" height="${H}" fill="#1a2c70"/>` + strokeG(base.svg() + base2.svg()) + '</svg>',
  // the moon and each star on its own, in a square round its halo (so the opening can light them one by one)
  'moon.svg': box(MOON) + strokeG(moonHalo.svg()) + moonFill.join('') + strokeG(moon.svg()) + '</svg>',
  ...Object.fromEntries(STARS.map((st, i) => ['star-' + (i + 1) + '.svg', box(st) + strokeG(starLayers[i].svg()) + '</svg>'])),
  'cypress.svg': head + cypFill.join('') + strokeG(cyp.svg()) + '</svg>',
  // the two drifting swirls (transparent)
  'swirl-a.svg': head + strokeG(swirlA.svg()) + '</svg>',
  'swirl-b.svg': head + strokeG(swirlB.svg()) + '</svg>',
  // the hills, the village and the cypress, in front of the sky (transparent above the hills)
  'land.svg': head + landFill.join('') + strokeG(land.svg()) + houses.join('') + strokeG(vill.svg()) + winGlow + wins + '</svg>',
};
// the hero's pictures are WebP (raster.js): a slow phone rasters an SVG of thousands of strokes on the spot, and that
// held the opening's frames still as each layer came in. Their SVGs are the sources and stay here, beside the tools;
// land.svg is also served as it is (theme-starry.css: the sleeping village at the foot of the home and ご案内), as is
// band.svg below (the top bar's strip of sky)
const SERVED = { 'land.svg': 1 };
for (const [n, s] of Object.entries(files)) {
  fs.writeFileSync(path.join(__dirname, n), s);
  if (SERVED[n]) fs.writeFileSync(path.join(OUT, n), s);
  console.log(n, s.length);
}
// star and moon positions for the CSS (glimmer)
{
  const pc = (v, d) => (Math.round(v / d * 10000) / 100) + '%';
  const rule = (sel, st) => { const h = st.halo * 1.25; return `${sel} { left: ${pc(st.x - h, W)}; top: ${pc(st.y - h, H)}; width: ${pc(2 * h, W)}; }`; };
  console.log([rule('.sky-moon', MOON)].concat(STARS.map((st, i) => rule('.sky-star.s' + (i + 1), st))).join('\n'));
}
fs.writeFileSync(path.join(__dirname, 'stars.json'), JSON.stringify({ W, H, MOON, STARS, VORT }, null, 0));
console.log('strokes', base.size(), base2.size(), swirlA.size(), swirlB.size(), halos.size(), land.size(), cyp.size());

// ---------- the band under which every other view lies (the top bar): a strip of wind over the night, a few small
// stars where the bar has no words or signs (on a phone: between the menu and the mark, and between the mark and the
// bell). 480 x 64, shown centred.
{
  const BW = 480, BH = 64, band = Layer(), bh = Layer();
  const BST = [{ x: 136, y: 22, r: 1.6, halo: 7 }, { x: 178, y: 44, r: 1.2, halo: 5 }, { x: 318, y: 18, r: 1.6, halo: 7 }, { x: 356, y: 42, r: 1.2, halo: 5 }];
  const bf = (x, y) => {
    let vx = 1, vy = .5 * Math.sin(x / 38 + y / 20) + .25 * Math.sin(x / 17);
    for (const s of BST) { const dx = x - s.x, dy = y - s.y, r = Math.hypot(dx, dy) || 1; if (r < s.halo * 1.3) { vx += 5 * -dy / r; vy += 5 * dx / r; } }
    const n = Math.hypot(vx, vy); return [vx / n, vy / n];
  };
  for (let gy = -4; gy < BH + 4; gy += 4.6) for (let gx = -4; gx < BW + 4; gx += 6) {
    let x = gx + (rnd() - .5) * 5, y = gy + (rnd() - .5) * 4; const pts = [[x, y]];
    for (let i = 0; i < 4; i++) { const [ux, uy] = bf(x, y); x += ux * 3.2; y += uy * 3.2; pts.push([x, y]); }
    const r = rnd();
    band.add(r < .1 ? pick(['#3c6cc0', '#2f6aa8']) : r < .16 ? pick(['#3e8ea8', '#4b9fb2']) : pick(['#14275e', '#18296c', '#1c3280', '#21408f', '#153062', '#24479a']), qw(2.8, 3.4), '1', pathOf(pts));
  }
  // each star crisp and small: a soft glow, four fine rays of starlight and a bright core (no rings: at this size
  // rings read as targets)
  const bstar = [];
  for (const s of BST) {
    const R = s.halo, r = R * .16;
    bstar.push(`<circle cx="${s.x}" cy="${s.y}" r="${f1(R * .9)}" fill="#f5c84a" fill-opacity=".16"/>` +
      `<path fill="#f5d36a" d="M${s.x} ${f1(s.y - R)}L${f1(s.x + r)} ${f1(s.y - r)}L${f1(s.x + R)} ${s.y}L${f1(s.x + r)} ${f1(s.y + r)}L${s.x} ${f1(s.y + R)}L${f1(s.x - r)} ${f1(s.y + r)}L${f1(s.x - R)} ${s.y}L${f1(s.x - r)} ${f1(s.y - r)}Z"/>` +
      `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="#fffbe8"/>`);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BW} ${BH}" width="${BW}" height="${BH}"><rect width="${BW}" height="${BH}" fill="#13235c"/><g fill="none" stroke-linecap="round">${band.svg()}${bh.svg()}</g>${bstar.join('')}</svg>`;
  fs.writeFileSync(path.join(OUT, 'band.svg'), svg); console.log('band.svg', svg.length);
}
