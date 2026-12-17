/* 文化祭ガイド Canvas ひまわりモード（試作 d2）: 昼の名画の見た目への切り替え、絵の動きの一時停止、注記の言語。 */
/*
  sunflower.js: the sunflower mode (ひまわりモード), design 2 「淡い青緑の地」, a working prototype. Loaded right after
  starry.js. It is the starry mode's daytime sibling and is built the same way:
    - the page's class sunflower (html.sunflower): theme-sunflower.css and opening-sunflower.css scope every rule to it.
      The mode is LIGHT on every phone: while it is on the page carries data-theme="light", so the night blocks of
      app.css and theme-canvas.css (written for :root:not([data-theme="light"])) never apply, whatever the phone's own
      scheme, as the starry mode is night on every phone. index.html's head sets both before the first paint, with the
      theme colour (the pale wall) and the colour scheme light.
    - the hero's painting (img/sunflower/*, drawn for this guide by build/sunflower/paint.py after the motifs of van
      Gogh's "Sunflowers" of 1888 on a blue-green ground): put into the hero only while the mode is on, so that without
      it none of its pictures is fetched; the painting's name over the plaque (ひまわり).
    - the logo in the mode's own deep paints (img/sunflower/logo.svg, build/sunflower/logo.py), which read on the
      light wall; the note in このガイドについて.
  For the prototype the mode is on when the address has ?sunflower (?sunflower=0 turns it off), or when the menu's
  switch (topbar.js: ひまわりモード) turned it on; the choice is kept on the phone (localStorage 'sfcfes35.sunflower').
  The two masterpiece modes exclude each other: turning one on turns the other off.
*/
(function () {
  'use strict';
  var doc = document, root = doc.documentElement, G = window.GUIDE;
  if (!G) return;
  var KEY = 'sfcfes35.sunflower';
  var on = root.classList.contains('sunflower');
  var switched = false, listeners = [];
  var reduce = null;
  try { reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null; } catch (e) { reduce = null; }
  var home = doc.getElementById('v-home'), hero = home && home.querySelector('.hero');
  // the page's own data-theme before the mode (none in every copy today): given back when the mode goes off
  var ownTheme = on ? root.getAttribute('data-sf-own') : root.getAttribute('data-theme');

  /* ---------------------------------------------------------------- words */
  var WORDS = {
    name: { ja: 'ひまわり', en: 'Sunflowers' },
    note: {
      ja: 'ひまわりモードでは、フィンセント・ファン・ゴッホ『ひまわり』（1888年）に着想を得た明るい昼の見た目で表示しています。絵はこのガイドのために描き起こしたもので、原画の複製ではありません。企画や地図などの内容は通常の見た目と同じで、メニューの「ひまわりモード」でいつでも切り替えられます。',
      en: 'The Sunflowers mode shows the guide in a bright daylight look inspired by Vincent van Gogh\'s "Sunflowers" (1888). The painting was drawn anew for this guide and is not a copy of the original. The projects, map and other content are the same as in the usual look; switch it on or off at any time with "Sunflowers mode" in the menu.'
    }
  };
  function lang() { return typeof G.lang === 'function' ? G.lang() : 'ja'; }
  function w(k) { var e = WORDS[k]; return e[lang()] || e.ja; }
  function words(n, k) {
    if (!n) return;
    n.textContent = w(k);
    if (lang() === 'ja') n.removeAttribute('lang'); else n.setAttribute('lang', lang());
  }

  /* ---------------------------------------------------------------- the hero's painting */
  // the wall and table, the pot with its stems and leaves, then the ten heads (each in its own square, so that each
  // can nod and bloom on its own). The addresses are written out whole (img/sunflower/...), for a bundler.
  var PICS = [
    ['sf-l sf-ground', 'img/sunflower/ground.webp', 'img/sunflower/ground.webp 1280w, img/sunflower/ground@3x.webp 1920w'],
    ['sf-l sf-vase', 'img/sunflower/vase.webp'],
    ['sf-head h9', 'img/sunflower/head-9.webp'], ['sf-head h5', 'img/sunflower/head-5.webp'], ['sf-head h10', 'img/sunflower/head-10.webp'],
    ['sf-head h2', 'img/sunflower/head-2.webp'], ['sf-head h4', 'img/sunflower/head-4.webp'], ['sf-head h1', 'img/sunflower/head-1.webp'],
    ['sf-head h3', 'img/sunflower/head-3.webp'], ['sf-head h7', 'img/sunflower/head-7.webp'], ['sf-head h6', 'img/sunflower/head-6.webp'],
    ['sf-head h8', 'img/sunflower/head-8.webp']
  ];
  var pic = null, nameTag = null;
  function buildPic() {
    if (pic) return pic;
    pic = doc.createElement('div');
    pic.className = 'sf-pic';
    pic.setAttribute('aria-hidden', 'true');
    var frame = doc.createElement('div');
    frame.className = 'sf-frame';
    PICS.forEach(function (p) {
      var img = doc.createElement('img');
      img.className = p[0];
      img.alt = '';
      img.decoding = 'async';
      if (p[2]) { img.sizes = '640px'; img.srcset = p[2]; }
      img.src = p[1];
      frame.appendChild(img);
    });
    pic.appendChild(frame);
    nameTag = doc.createElement('p');
    nameTag.className = 'sf-name';
    nameTag.id = 'hero-sf-name';
    words(nameTag, 'name');
    return pic;
  }
  /* ---------------------------------------------------------------- the flowers nod only while they are seen */
  var watching = false, offScreen = false, hidden = false, moving = false, settle = 0, seen = null;
  function still() { hero.classList.toggle('sf-still', watching && (offScreen || hidden || moving)); }
  function scrolled() {
    if (!moving) { moving = true; still(); }
    window.clearTimeout(settle);
    settle = window.setTimeout(function () { moving = false; still(); }, 220);
  }
  function shown() { hidden = doc.visibilityState === 'hidden'; still(); }
  function watchStill(v) {
    if (!hero || v === watching) return;
    watching = v;
    if (v) {
      offScreen = moving = false; hidden = doc.visibilityState === 'hidden';
      if (home) home.addEventListener('scroll', scrolled, { passive: true });
      if (typeof window.IntersectionObserver === 'function') {
        seen = new window.IntersectionObserver(function (es) { offScreen = !es[es.length - 1].isIntersecting; still(); }, { threshold: 0 });
        seen.observe(hero);
      }
      doc.addEventListener('visibilitychange', shown);
      still();
    } else {
      if (home) home.removeEventListener('scroll', scrolled, { passive: true });
      if (seen) { seen.disconnect(); seen = null; }
      doc.removeEventListener('visibilitychange', shown);
      window.clearTimeout(settle);
      offScreen = hidden = moving = false;
      hero.classList.remove('sf-still');
    }
  }
  function showPic(show) {
    if (!hero) return;
    watchStill(show);
    if (show) {
      buildPic();
      var school = doc.getElementById('hero-school');
      if (!pic.parentNode) hero.insertBefore(pic, school || hero.firstChild);
      if (!nameTag.parentNode) hero.insertBefore(nameTag, school || null);
    } else {
      if (pic && pic.parentNode) pic.parentNode.removeChild(pic);
      if (nameTag && nameTag.parentNode) nameTag.parentNode.removeChild(nameTag);
    }
  }
  function picReady(ms) {
    var imgs = pic ? Array.prototype.slice.call(pic.querySelectorAll('img')) : [];
    var all = imgs.map(function (img) {
      if (img.complete) return Promise.resolve();
      if (typeof img.decode === 'function') return img.decode().then(null, function () {});
      return new Promise(function (ok) { img.addEventListener('load', ok); img.addEventListener('error', ok); });
    });
    return Promise.race([Promise.all(all), new Promise(function (ok) { window.setTimeout(ok, ms); })]);
  }

  /* ---------------------------------------------------------------- the logo in the mode's deep paints */
  var LOGO = 'img/sunflower/logo.svg';
  function showLogo(show) {
    Array.prototype.forEach.call(doc.querySelectorAll('#hero-logo, #tb-mark img, .gd-logo'), function (img) {
      if (show) {
        if (!img.hasAttribute('data-sf-src')) img.setAttribute('data-sf-src', img.getAttribute('data-main-src') || img.getAttribute('src'));
        img.setAttribute('src', LOGO);
      } else if (img.hasAttribute('data-sf-src')) {
        img.setAttribute('src', img.getAttribute('data-sf-src'));
        img.removeAttribute('data-sf-src');
      }
    });
  }

  /* ---------------------------------------------------------------- the map: the food hall's seeds
     Small dots of a deeper beige (--m-seed) on the hall's beige, a pattern in the map's defs that theme-sunflower.css
     fills the food hall with while the mode is on: the hall then differs from the class rooms' blue by pattern as well
     (the weakest pair in monochrome, 7.0 CIEDE2000). Made once; it stays (unused) when the mode goes off. */
  var SVGNS = 'http://www.w3.org/2000/svg';
  function mapSeeds() {
    var defs = doc.querySelector('#map defs');
    if (!defs || doc.getElementById('sf-seeds')) return;
    var q = doc.createElementNS(SVGNS, 'pattern');
    q.setAttribute('id', 'sf-seeds');
    q.setAttribute('width', '8'); q.setAttribute('height', '8');
    q.setAttribute('patternUnits', 'userSpaceOnUse');
    q.setAttribute('patternTransform', 'rotate(30)');
    var qr = doc.createElementNS(SVGNS, 'rect');
    qr.setAttribute('width', '8'); qr.setAttribute('height', '8');
    qr.setAttribute('style', 'fill: var(--mk-food)');
    q.appendChild(qr);
    [[2, 2], [6, 6]].forEach(function (c) {
      var d = doc.createElementNS(SVGNS, 'circle');
      d.setAttribute('cx', c[0]); d.setAttribute('cy', c[1]); d.setAttribute('r', '1.25');
      d.setAttribute('style', 'fill: var(--m-seed)');
      q.appendChild(d);
    });
    defs.appendChild(q);
  }

  /* ---------------------------------------------------------------- the note in このガイドについて */
  var note = null;
  function noteWords() {
    var t = w('note'), at = 0, m, re = /『[^』]+』（[^）]+）|「[^」]+」|"[^"]+" \(\d+\)/g;
    G.clear(note);
    while ((m = re.exec(t))) {
      if (m.index > at) note.appendChild(doc.createTextNode(t.slice(at, m.index)));
      note.appendChild(G.el('span', { class: 'nb', text: m[0] }));
      at = m.index + m[0].length;
    }
    if (at < t.length) note.appendChild(doc.createTextNode(t.slice(at)));
    if (lang() === 'ja') note.removeAttribute('lang'); else note.setAttribute('lang', lang());
  }
  function showNote(show) {
    var box = doc.querySelector('#panel-about .gd-colophon'), after = box && (box.querySelector(':scope > dl') || box.querySelector('.gd-first'));
    if (show) {
      if (!note) note = G.el('p', { class: 'gd-sunflower-note' });
      noteWords();
      if (after && note.previousSibling !== after) after.parentNode.insertBefore(note, after.nextSibling);
    } else if (note && note.parentNode) note.parentNode.removeChild(note);
  }

  /* ---------------------------------------------------------------- the page's colours for the browser */
  function meta(name, content) {
    var m = doc.querySelector('meta[name="' + name + '"][data-sunflower]');
    if (content === null) { if (m) m.parentNode.removeChild(m); return; }
    if (!m) {
      m = doc.createElement('meta');
      m.setAttribute('name', name);
      m.setAttribute('data-sunflower', '');
      doc.head.appendChild(m);
    }
    m.setAttribute('content', content);
  }
  // light on every phone: data-theme="light" while the mode is on (the night blocks never apply), the page's own back after
  function lightAlways(v) {
    if (v) root.setAttribute('data-theme', 'light');
    else if (ownTheme === null) root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', ownTheme);
  }

  /* ---------------------------------------------------------------- the mode */
  function tell() {
    listeners.slice().forEach(function (fn) {
      try { fn(on); } catch (e) { window.setTimeout(function () { throw e; }, 0); }
    });
  }
  function apply(v) {
    on = v;
    root.classList.toggle('sunflower', v);
    lightAlways(v);
    meta('theme-color', v ? '#e5f3ef' : null);
    meta('color-scheme', v ? 'light' : null);
    showPic(v);
    showLogo(v);
    showNote(v);
    if (v) mapSeeds();
    tell();
  }
  function fade(change) {
    if ((reduce && reduce.matches) || typeof doc.startViewTransition !== 'function') { change(); return; }
    root.classList.add('sf-fading');
    try {
      var t = doc.startViewTransition(change);
      t.finished.then(done, done);
      // a transition skipped by another rejects these: nothing is lost, the change is made all the same
      if (t.ready) t.ready.then(null, function () {});
      if (t.updateCallbackDone) t.updateCallbackDone.then(null, function () {});
    } catch (e) { change(); done(); }
    function done() { root.classList.remove('sf-fading'); }
  }
  var files = null;
  function bring() {
    if (files) return files;
    var wait = [];
    ['theme-sunflower.css', 'opening-sunflower.css'].forEach(function (href) {
      if (doc.querySelector('link[href="' + href + '"]')) return;
      var l = doc.createElement('link');
      l.rel = 'stylesheet';
      l.href = href;
      wait.push(new Promise(function (ok) {
        l.onload = function () { ok(true); };
        l.onerror = function () { if (l.parentNode) l.parentNode.removeChild(l); ok(false); };
      }));
      doc.head.appendChild(l);
    });
    // the opening's script too (it does not play on the switch itself: G.sunflower.switched()), so that
    // このガイドについて's オープニングをもう一度見る plays the sunflower opening in this page load as well
    if (typeof G.playSunflowerOpening !== 'function' && !doc.querySelector('script[src="opening-sunflower.js"]')) {
      var sc = doc.createElement('script');
      sc.src = 'opening-sunflower.js';
      doc.body.appendChild(sc);
    }
    files = Promise.all(wait).then(function (got) {
      var all = got.every(function (x) { return x; });
      if (!all) files = null;
      return all;
    });
    return files;
  }
  function keep(v) {
    try { if (v) window.localStorage.setItem(KEY, '1'); else window.localStorage.removeItem(KEY); } catch (e) { /* this visit only */ }
  }
  var busy = false;
  function set(v) {
    v = !!v;
    if (busy || v === on) return false;
    keep(v);
    switched = true;
    // the starry mode goes off first with its own cross-fade (.32 s); this one's starts once that is over, so that the
    // one does not cut the other short
    var after = 0;
    if (v && G.starry && G.starry.on()) { G.starry.set(false); after = Date.now() + 380; }
    if (!v) { fade(function () { apply(false); }); return true; }
    busy = true;
    bring().then(function (all) {
      if (!all) { busy = false; keep(false); tell(); return; }
      buildPic();
      return picReady(600).then(function () {
        window.setTimeout(function () { busy = false; fade(function () { apply(true); }); }, Math.max(0, after - Date.now()));
      });
    });
    return true;
  }
  G.sunflower = {
    on: function () { return on; },
    switched: function () { return switched; },
    set: set,
    // plays the sunflower opening (opening-sunflower.js) on the home: このガイドについて's オープニングをもう一度見る
    play: function () { if (on && typeof G.playSunflowerOpening === 'function') { G.playSunflowerOpening(); return true; } return false; },
    onChange: function (fn) { listeners.push(fn); }
  };
  // the starry mode turned on from the menu turns this one off
  if (G.starry && typeof G.starry.onChange === 'function') G.starry.onChange(function (s) { if (s && on) { keep(false); switched = true; apply(false); } });
  if (on) apply(true);

  /* ---------------------------------------------------------------- the language */
  function redraw() {
    if (nameTag) words(nameTag, 'name');
    if (note && note.parentNode) noteWords();
  }
  function hook() {
    if (typeof G.onLang === 'function') G.onLang(redraw);
    if (lang() !== 'ja') redraw();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', hook); else window.setTimeout(hook, 0);
})();
