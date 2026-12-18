// Rasters the sunflower mode's painting (the SVGs paint.py wrote beside this file) to WebP for phones (img/sunflower/):
//   ground.webp (1280 x 880, the frame and its sides at 2x) and ground@3x.webp (1920 x 1320); vase.webp (the frame at 2x, transparent);
//   head-1 .. head-10 (their own squares at 3x, transparent); card.webp (960 x 480); band.webp (960 x 32, the table's edge as a thin band).
// Also a preview of the whole painting (preview.png, beside this file) and a tiny ground as a data URL.
// usage: node build/sunflower/raster.js <appdir>   (needs Playwright's Chromium)
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
(async () => {
  const dir = path.join(process.argv[2], 'img', 'sunflower');
  fs.mkdirSync(dir, { recursive: true });
  const read = n => fs.readFileSync(path.join(__dirname, n + '.svg'), 'utf8');
  const b = await chromium.launch();
  const p = await b.newPage();
  const shot = (svg, scale, w, h, q) => p.evaluate(async ([svg, scale, w, h, q]) => {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    const c = document.createElement('canvas');
    c.width = w || Math.round(img.naturalWidth * scale); c.height = h || Math.round(img.naturalHeight * scale);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL(q ? 'image/webp' : 'image/png', q || undefined);
  }, [svg, scale, w || 0, h || 0, q]);
  const save = (n, u, d) => { const buf = Buffer.from(u.split(',')[1], 'base64'); fs.writeFileSync(path.join(d || dir, n), buf); console.log(n, buf.length); };
  save('ground.webp', await shot(read('ground'), 0, 1280, 880, .8));
  save('ground@3x.webp', await shot(read('ground'), 0, 1920, 1320, .76));
  save('vase.webp', await shot(read('vase'), 0, 960, 880, .85));
  save('card.webp', await shot(read('card'), 0, 960, 480, .8));
  save('band.webp', await shot(read('band'), 0, 960, 32, .85));
  for (let i = 1; i <= 10; i++) save('head-' + i + '.webp', await shot(read('head-' + i), 3, 0, 0, .86));
  const tiny = await shot(read('ground'), 0, 32, 22, .6);
  console.log('tiny', tiny);
  await b.close();
})();
