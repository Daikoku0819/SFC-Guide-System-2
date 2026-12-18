/* 文化祭ガイド Canvas ひまわりモード: 昼の名画の見た目への切り替え、絵の動きの一時停止、注記の言語。ひまわり版では常にひまわりで、管理画面の代わりの案内。 */
/*
  sunflower.js: the sunflower mode (ひまわりモード), loaded right after starry.js. It is the starry mode's daytime
  sibling and is built the same way. The guide's own look is the default; the menu's switch (topbar.js) turns the
  sunflower look on or off, and the choice is kept on the phone (localStorage 'sfcfes35.sunflower', '1' while it is
  on). The ひまわり版 (the Sunflowers edition), a folder made from this one by build/sunflower/edition.py, is always in
  the sunflower mode and has no switch.

  The two painting modes exclude each other: turning one on turns the other off (the menu says so over the two
  switches). Turning the starry mode on turns this one off within the starry mode's own cross-fade (G.starry.onChange
  below); turning this one on turns the starry mode off first, and this mode's cross-fade follows when that is over.

  What the mode is:
    - the page's class sunflower (html.sunflower): theme-sunflower.css and opening-sunflower.css scope every rule to it.
      The mode is LIGHT on every phone: while it is on, the page carries data-theme="light", so the night blocks of
      app.css and theme-canvas.css (written for :root:not([data-theme="light"])) never apply, whatever the phone's own
      scheme, as the starry mode is night on every phone. index.html's head sets both before the first paint when the
      mode is on, with the theme colour (the pale wall) and the colour scheme light.
    - the hero's painting (img/sunflower/*, drawn for this guide by build/sunflower/paint.py after the motifs of van
      Gogh's "Sunflowers" of 1888 on a blue-green ground; WebP pictures by build/sunflower/raster.js): put into the
      hero only while the mode is on, so that without it none of its pictures is fetched; the painting's name over
      the plaque (ひまわり; ひまわり版 in the edition).
    - the logo in the mode's own deep paints (img/sunflower/logo.svg, build/sunflower/logo.py), which read on the
      light wall; the map's food hall with a pattern of seeds; the note in このガイドについて.
  Switching (G.sunflower.set, the menu's switch) applies at once, without a reload: a short cross-fade where the
  browser has one (none with reduced motion), and the view, the map's place, an open sheet and every scroll stay.
  An opening does not play on a switch; the next launch plays its own (opening-sunflower.js) if it was not seen.

  The mode's own words (the hero's name, the note, the edition's title and its #admin notice) are in words.js
  (sunflower*), in Japanese and in English; they follow the language chosen (GUIDE.say, GUIDE.onLang).
  The edition only: #admin. As the 星月夜版, the edition has no admin view (admin.js and admin-github.js are not in it);
  the notices and the projects' states are kept by the main version, whose data/live-data.js (or its live/ folder,
  before that) the edition reads (live-github.js, from window.STARRY_MAIN, which this file sets in the edition), so
  the page says so and links to the main version's admin view in the sibling folder.
*/
(function () {
  'use strict';
  var doc = document, root = doc.documentElement, G = window.GUIDE;
  // what index.html's head decided: 'mode' (the main guide: the switch), 'edition' (always the sunflowers), 'none'
  // (a copy without the mode: the main version's single file, build/bundle.py; the 星月夜版)
  var KIND = root.sunflowerKind === 'edition' || root.sunflowerKind === 'none' ? root.sunflowerKind : 'mode';
  if (!G || KIND === 'none') return;
  var EDITION = KIND === 'edition';
  var KEY = 'sfcfes35.sunflower';
  // The main version's folder, beside the edition's on the same site (as starry.js's MAIN_FOLDER: when the main
  // version's folder is renamed, change this line and that one). live-github.js reads its newest state by
  // window.STARRY_MAIN, the one name it knows for "the main version's folder".
  var MAIN_FOLDER = '../文化祭ガイド Canvas/';
  if (EDITION) window.STARRY_MAIN = MAIN_FOLDER;
  var on = EDITION || root.classList.contains('sunflower');
  var switched = false, listeners = [];
  var reduce = null;
  try { reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null; } catch (e) { reduce = null; }
  var home = doc.getElementById('v-home'), hero = home && home.querySelector('.hero');
  // the page's own data-theme before the mode (none in every copy today): given back when the mode goes off
  var ownTheme = root.hasAttribute('data-sf-own') ? root.getAttribute('data-sf-own') : (on ? null : root.getAttribute('data-theme'));

  /* ---------------------------------------------------------------- words */
  var theme = (G.data && G.data.meta && G.data.meta.theme) || 'Canvas';
  var MAIN_NAME = MAIN_FOLDER.replace(/^(\.\.\/)+/, '').replace(/\/+$/, '');
  var WORDS = { title: 'sunflowerTitle', name: 'sunflowerName', edition: 'sunflowerEdition', note: 'sunflowerNote', editionNote: 'sunflowerEditionNote',
    adminH: 'admin', admin1: 'sunflowerAdmin1', admin2: 'sunflowerAdmin2', adminGo: 'sunflowerAdminGo', adminNote: 'sunflowerAdminNote' };
  function lang() { return typeof G.lang === 'function' ? G.lang() : 'ja'; }
  // (straight quotes of the English are shown curly, as the guide shows its other English: app.js)
  function w(k) { return G.say(WORDS[k], { theme: theme, folder: MAIN_NAME }).replace(/"([^"\n]+)"/g, '\u201c$1\u201d'); }
  function words(n, k) { if (n) n.textContent = w(k); }

  /* ---------------------------------------------------------------- the hero's painting */
  // the wall and table, the pot with its stems and leaves, then the ten heads (each in its own square, so that each
  // can nod and bloom on its own). The addresses are written out whole (img/sunflower/...): build/bundle.py puts the
  // pictures into the edition's single file by them.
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
      // (the larger ground for 3x screens: the size first, so that the right picture is the one asked for)
      if (p[2] && !/^data:/.test(p[1])) { img.sizes = '640px'; img.srcset = p[2]; }
      img.src = p[1];
      frame.appendChild(img);
    });
    pic.appendChild(frame);
    nameTag = doc.createElement('p');
    nameTag.className = 'sf-name';
    nameTag.id = 'hero-sf-name';
    words(nameTag, EDITION ? 'edition' : 'name');
    return pic;
  }
  /* ---------------------------------------------------------------- the flowers nod only while they are seen */
  // watched only while the painting is in the hero (the mode on): with the mode off the hero is left as it is
  var watching = false, offScreen = false, hidden = false, moving = false, settle = 0, seen = null;
  function still() { hero.classList.toggle('sf-still', watching && (offScreen || hidden || moving)); }
  // while the home is being scrolled the flowers hold still (each frame of a scroll is drawn by the page)
  function scrolled() {
    if (!moving) { moving = true; still(); }
    window.clearTimeout(settle);
    settle = window.setTimeout(function () { moving = false; still(); }, 220);
  }
  function shown() { hidden = doc.visibilityState === 'hidden'; still(); }
  function watchStill(v) {
    if (!hero || !hero.classList || v === watching) return;
    watching = v;
    if (v) {
      offScreen = moving = false; hidden = doc.visibilityState === 'hidden';
      if (home) home.addEventListener('scroll', scrolled, { passive: true });
      // a hidden view (another tab open) is not intersecting either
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
  // the painting stands first in the hero, under its words; the name over the plaque before the school's name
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
  // the painting's pictures drawn, or a moment gone by (a switch waits for them, so that its cross-fade ends on the
  // whole painting)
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
  // the hero's, the top bar's and ご案内's theme picture. The main look's address is kept in data-main-src, the one
  // place both painting modes keep it (starry.js the same): the mode turned on keeps what is there, and a mode going
  // off while the other one is coming on (its class is already on the page) leaves the picture to it.
  var LOGO = 'img/sunflower/logo.svg';
  function showLogo(show) {
    Array.prototype.forEach.call(doc.querySelectorAll('#hero-logo, #tb-mark img, .gd-logo'), function (img) {
      if (show) {
        if (!img.hasAttribute('data-main-src')) img.setAttribute('data-main-src', img.getAttribute('src'));
        img.setAttribute('src', LOGO);
      } else if (img.hasAttribute('data-main-src') && !root.classList.contains('starry')) {
        img.setAttribute('src', img.getAttribute('data-main-src'));
        img.removeAttribute('data-main-src');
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
  // Under where the guide comes from (the colophon's table), before what it leaves out. The painting's name with its
  // year, and the menu item's name, are each kept on one line (.gd .nb).
  var note = null;
  function noteWords() {
    var k = EDITION ? 'editionNote' : 'note', t = w(k), out = [], at = 0, m, re = /『[^』]+』（[^）]+）|「[^」]+」|\u201c[^\u201d]+\u201d \(\d+\)|\u201c[^\u201d]+\u201d/g;
    G.clear(note);
    while ((m = re.exec(t))) {
      if (m.index > at) out.push(doc.createTextNode(t.slice(at, m.index)));
      out.push(G.el('span', { class: 'nb', text: m[0] }));
      at = m.index + m[0].length;
    }
    if (at < t.length) out.push(doc.createTextNode(t.slice(at)));
    out.forEach(function (n) { note.appendChild(n); });
  }
  function showNote(show) {
    var box = doc.querySelector('#panel-about .gd-colophon'), after = box && (box.querySelector(':scope > dl') || box.querySelector('.gd-first'));
    if (show) {
      if (!note) note = G.el('p', { class: 'gd-sunflower-note' });
      noteWords();
      if (after && note.previousSibling !== after) after.parentNode.insertBefore(note, after.nextSibling);
    } else if (note && note.parentNode) {
      note.parentNode.removeChild(note);
    }
  }

  /* ---------------------------------------------------------------- the page's colours for the browser */
  // the bar of the browser and the page's own controls: the pale wall and light while the mode is on; without it,
  // what the main guide has always had (no theme colour, the phone's own scheme). Only the mode's own tags are touched.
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
    else if (ownTheme === null || ownTheme === '') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', ownTheme);
    if (!v) root.removeAttribute('data-sf-own');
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
  // a cross-fade of the whole page from one look to the other where the browser has one (a view transition); else
  // the change at once. None with reduced motion.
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
  // The mode's styles (theme-sunflower.css, opening-sunflower.css) and its opening's script (opening-sunflower.js): a
  // page that starts in the main look has none of them (index.html loads them only when it starts in the mode), so
  // the first switch on brings them in and waits for the styles before the look changes. If one of them cannot be
  // loaded, the switch is called off (the switch shows off again, nothing is kept) and the next switch on asks again.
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
        l.onload = function () { ok(!!l.sheet); };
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
  // busy: the value a switch is on its way to (null: none). A second tap while the mode's files load calls the switch
  // on off; the look never changed, so only the kept choice and the switch go back.
  var busy = null;
  function callOff() {
    busy = null;
    keep(on);
    tell();
  }
  function set(v) {
    v = !!v;
    if (EDITION || busy === v) return false;
    if (busy !== null) { callOff(); return true; }
    if (v === on) return false;
    keep(v);
    switched = true;
    if (!v) { fade(function () { apply(false); }); return true; }
    busy = true;
    // the starry mode goes off first with its own cross-fade (.32 s); this one's starts once that is over, so that the
    // one does not cut the other short
    var after = 0;
    if (G.starry && G.starry.on()) { G.starry.set(false); after = Date.now() + 380; }
    bring().then(function (all) {
      if (busy !== true) return;
      if (!all) { callOff(); return; }
      buildPic();
      return picReady(600).then(function () {
        window.setTimeout(function () {
          if (busy !== true) return;
          busy = null;
          fade(function () { apply(true); });
        }, Math.max(0, after - Date.now()));
      });
    });
    tell();
    return true;
  }
  G.sunflower = {
    // the sunflower look is on now (or is being turned on)
    on: function () { return busy === null ? on : busy; },
    edition: EDITION,
    // the mode was switched in this page load: no opening plays by itself until the next launch
    switched: function () { return switched; },
    set: set,
    // plays the sunflower opening (opening-sunflower.js) on the home: このガイドについて's オープニングをもう一度見る
    play: function () { if (on && typeof G.playSunflowerOpening === 'function') { G.playSunflowerOpening(); return true; } return false; },
    onChange: function (fn) { listeners.push(fn); },
    // the main version's folder (the edition's menu links to it)
    main: MAIN_FOLDER,
    // the page's own data-theme before the mode (null: none), which the mode gives back when it goes off (admin.js
    // gives it to the admin view while the view shows)
    ownTheme: function () { return ownTheme === '' ? null : ownTheme; }
  };
  // the starry mode turned on from the menu turns this one off, inside the starry mode's own cross-fade (its listeners
  // are told as its look changes); a switch on of this one still waiting for its files is called off
  if (G.starry && typeof G.starry.onChange === 'function') G.starry.onChange(function (s) {
    if (!s) return;
    if (busy === true) { busy = null; keep(false); switched = true; tell(); }
    if (on) { keep(false); switched = true; apply(false); }
  });
  if (on) {
    if (!root.classList.contains('sunflower')) root.classList.add('sunflower');
    apply(true);
  }

  /* ---------------------------------------------------------------- the edition's #admin */
  var view = EDITION ? doc.getElementById('v-admin') : null, adminBuilt = null;
  function buildAdmin() {
    if (!view) return;
    if (adminBuilt && adminBuilt.parentNode) adminBuilt.parentNode.removeChild(adminBuilt);
    var el = G.el;
    adminBuilt = el('div', { class: 'view-pad sunflower-admin', style: 'padding-top:14px' }, [
      el('h1', { class: 'sec-title', text: w('adminH') }),
      el('section', { class: 'panel' }, [
        el('p', { text: w('admin1') }),
        el('p', { text: w('admin2') }),
        el('div', { class: 'btn-row' }, el('a', { class: 'btn primary', href: encodeURI(MAIN_FOLDER) + '#admin', text: w('adminGo') })),
        el('p', { class: 'small muted', text: w('adminNote') })
      ])
    ]);
    // the view is marked Japanese in index.html (the main version's admin view stays Japanese); this notice is in the
    // language chosen
    view.setAttribute('lang', lang());
    view.setAttribute('aria-label', w('adminH'));
    view.appendChild(adminBuilt);
  }
  if (view) {
    G.onTab(function (tab) { if (tab === 'admin' && !adminBuilt) buildAdmin(); });
    if (G.tab() === 'admin') buildAdmin();
  }

  /* ---------------------------------------------------------------- the language */
  function redraw() {
    if (EDITION) doc.title = w('title');
    if (nameTag) words(nameTag, EDITION ? 'edition' : 'name');
    // ご案内 is drawn anew in the new language (app.js relang), このガイドについて with it: the note goes into the new one
    if (on) showNote(true);
    if (adminBuilt) buildAdmin();
  }
  function hook() {
    if (typeof G.onLang === 'function') G.onLang(redraw);
    // ご案内 drawn anew (app.js renderInfo, on a language switch): the note goes into the new このガイドについて at once
    if (typeof G.onInfo === 'function') G.onInfo(function () { if (on) showNote(true); });
    if (lang() !== 'ja') redraw();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', hook); else window.setTimeout(hook, 0);
})();
