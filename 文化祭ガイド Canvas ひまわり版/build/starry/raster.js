// Rasters the 星月夜版's hero (the SVGs paint.js wrote beside this file) to WebP for phones: an SVG of thousands of
// strokes costs a noticeable raster on a slow phone the moment it is first shown, which held the opening's frames
// still as each layer came in; a picture of it costs almost nothing.
//   sky.webp (960 x 880, the frame at 2x) and sky@3x.webp (1440 x 1320): the sky, which fills the frame;
//   swirl-a, swirl-b, land, cypress (the frame at 2x), moon and star-1 to star-9 (their own squares at 3x): the
//   layers in front of it, with their transparency.
// and prints a tiny sky (24 x 22) as a data URL for theme-starry.css, shown blurred until the picture arrives.
// usage: node raster.js <appdir>   (needs Playwright's Chromium)
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const LAYERS = [['swirl-a', 2], ['swirl-b', 2], ['land', 2], ['cypress', 2], ['moon', 3]]
  .concat([1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => ['star-' + i, 3]));
(async () => {
  const dir = path.join(process.argv[2], 'img', 'starry');
  const read = n => fs.readFileSync(path.join(__dirname, n + '.svg'), 'utf8');
  const b = await chromium.launch();
  const p = await b.newPage();
  // one SVG at a scale (or a set size), as a WebP data URL
  const shot = (svg, scale, w, h, q) => p.evaluate(async ([svg, scale, w, h, q]) => {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    const c = document.createElement('canvas');
    c.width = w || Math.round(img.naturalWidth * scale); c.height = h || Math.round(img.naturalHeight * scale);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/webp', q);
  }, [svg, scale, w || 0, h || 0, q]);
  const save = (n, u) => { const buf = Buffer.from(u.split(',')[1], 'base64'); fs.writeFileSync(path.join(dir, n), buf); console.log(n, buf.length); };
  const sky = read('sky');
  save('sky.webp', await shot(sky, 0, 960, 880, .82));
  save('sky@3x.webp', await shot(sky, 0, 1440, 1320, .8));
  for (const [n, scale] of LAYERS) save(n + '.webp', await shot(read(n), scale, 0, 0, .85));
  const tiny = await shot(sky, 0, 24, 22, .6);
  await b.close();
  console.log('tiny', tiny.length, tiny);
})();
