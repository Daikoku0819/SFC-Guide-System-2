/* 文化祭ガイド Canvas 星月夜モード: 夜空の見た目への切り替え、絵の動きの一時停止、注記の言語。星月夜版では常に星月夜で、管理画面の代わりの案内。 */
/*
  starry.js: the starry mode (星月夜モード), loaded right after app.js. The guide's own look is the default; the
  menu's switch (topbar.js) turns the starry look on or off, and the choice is kept on the phone (localStorage
  'sfcfes35.starry', '1' while it is on). The 星月夜版 (the Starry Night edition), a folder made from this one by
  build/starry/edition.py, is always in the starry mode and has no switch.

  What the mode is:
    - the page's class starry (html.starry): theme-starry.css and opening-starry.css scope every rule to it, and the
      night blocks of app.css and theme-canvas.css have twins for it (the night whatever the phone's own setting).
      index.html's head sets the class before the first paint when the mode is on, with its theme colour and colour
      scheme, so that a page loaded in the mode never shows the white look first; it also chooses the opening that
      plays (opening-starry.js in the mode, opening.js without it).
    - the hero's painting (img/starry/*, drawn for this guide by build/starry/paint.js after the motifs of van Gogh's
      "The Starry Night", WebP pictures by build/starry/raster.js): put into the hero here, and only while the mode is
      on, so that without it none of its pictures is fetched. With it the hero has the painting's name over its
      plaque (星月夜; 星月夜版 in the edition).
    - the note in このガイドについて: where the look comes from (and, in the edition, which edition this is).
  Switching (G.starry.set, the menu's switch) applies at once, without a reload: a short cross-fade (none with reduced
  motion), and the view, the map's place, an open sheet and every scroll stay as they are (only classes and the
  hero's painting change). An opening does not play on a switch; the next launch plays its own if it was not seen.

  Also, as in the edition before it:
    1. the hero's painting moves only while it is seen (its swirls and glints, theme-starry.css): it pauses while the
       home is scrolled, when the hero is scrolled away, when another view is open and when the page is hidden. With
       reduced motion nothing moves at all (the CSS has no animation then).
    2. the mode's own words (the hero's name, the note, the edition's title and its #admin notice) in Japanese and
       in English: they follow GUIDE.lang() (topbar.js) when the guide's language changes.
    3. the edition only: #admin. The edition has no admin view (admin.js and admin-github.js are not in it, and
       live-github.js never writes there). The notices and the projects' states are kept by the main version, whose
       live folder the edition reads (live-github.js MAIN_LIVE), so the page says so and links to the main version's
       admin view in the sibling folder the edition is meant to sit beside. In the main guide the admin view is the
       same in either look.
*/
(function () {
  'use strict';
  var doc = document, root = doc.documentElement, G = window.GUIDE;
  // what index.html's head decided: 'mode' (the main guide: the switch), 'edition' (always starry), 'none' (a copy
  // without the mode: the main version's single file, build/bundle.py)
  var KIND = root.starryKind === 'edition' || root.starryKind === 'none' ? root.starryKind : 'mode';
  if (!G || KIND === 'none') return;
  var EDITION = KIND === 'edition';
  var KEY = 'sfcfes35.starry';
  // The main version's folder, beside the edition's on the same site. It is named only here: the edition's
  // live-github.js reads its live folder (MAIN_LIVE), its #admin links to its admin view and its menu to its home.
  // When the main version's folder is renamed, change this line.
  var MAIN_FOLDER = '../文化祭ガイド Canvas/';
  if (EDITION) window.STARRY_MAIN = MAIN_FOLDER;
  var on = EDITION || root.classList.contains('starry');
  var switched = false, listeners = [];
  var reduce = null;
  try { reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null; } catch (e) { reduce = null; }
  var home = doc.getElementById('v-home'), hero = home && home.querySelector('.hero');

  /* ---------------------------------------------------------------- words */
  var theme = (G.data && G.data.meta && G.data.meta.theme) || 'Canvas';
  var MAIN_NAME = MAIN_FOLDER.replace(/^(\.\.\/)+/, '').replace(/\/+$/, '');
  var WORDS = {
    title: { ja: '文化祭ガイド Canvas 星月夜版', en: 'Festival Guide Canvas: Starry Night Edition' },
    // the painting's name over the hero's plaque: the mode's, and the edition's
    name: { ja: '星月夜', en: 'Starry Night' },
    edition: { ja: '星月夜版', en: 'Starry Night Edition' },
    // このガイドについて, under where the guide comes from
    note: {
      ja: '星月夜モードでは、フィンセント・ファン・ゴッホ『星月夜』（1889年）に着想を得た夜空の見た目で表示しています。絵はこのガイドのために描き起こしたもので、原画の複製ではありません。企画や地図などの内容は通常の見た目と同じで、メニューの「星月夜モード」でいつでも切り替えられます。',
      en: 'The Starry Night mode shows the guide under a night sky inspired by Vincent van Gogh\'s "The Starry Night" (1889). The painting was drawn anew for this guide and is not a copy of the original. The projects, map and other content are the same as in the usual look; switch it on or off at any time with "Starry Night mode" in the menu.'
    },
    editionNote: {
      ja: 'これは「' + theme + '」ガイドの特別版「星月夜版」です。企画や地図などの内容は通常版と同じで、見た目とオープニングが異なります（管理画面はありません）。この特別版のデザインは、フィンセント・ファン・ゴッホ『星月夜』（1889年）に着想を得ています。絵はこの版のために描き起こしたもので、原画の複製ではありません。',
      en: 'This is the Starry Night Edition, a special edition of the "' + theme + '" guide. Its projects, map and other content are the same as the main version; its look and opening are different (it has no admin view). Its design is inspired by Vincent van Gogh\'s "The Starry Night" (1889). The painting was drawn anew for this edition and is not a copy of the original.'
    },
    adminH: { ja: '管理画面', en: 'Admin' },
    admin1: { ja: 'この星月夜版では管理画面を使えません。', en: 'The admin view cannot be used in the Starry Night Edition.' },
    admin2: {
      ja: 'お知らせ・企画の状況・ステージの変更などは、通常版の管理画面で行ってください。GitHub Pages で通常版と同じリポジトリの隣のフォルダに置いたときは、通常版で保存した内容がこの星月夜版にも表示されます。',
      en: 'Notices, the state of projects and changes to the stage are made in the main version\'s admin view. When this edition is on GitHub Pages in the folder beside the main version, in the same repository, what is saved there shows in this edition too.'
    },
    adminGo: { ja: '通常版の管理画面を開く', en: 'Open the main version\'s admin view' },
    adminNote: {
      ja: '通常版が同じサイトの隣のフォルダ（「' + MAIN_NAME + '」）にないときは、このリンクは開けません。',
      en: 'The link opens only when the main version is in the folder beside this one on the same site (「' + MAIN_NAME + '」).'
    }
  };
  function lang() { return typeof G.lang === 'function' ? G.lang() : 'ja'; }
  function w(k) { var e = WORDS[k]; return e[lang()] || e.ja; }
  // a node of the views (Japanese only for now, topbar.js STILL_JA) whose words follow the language: it says which
  function words(n, k) {
    if (!n) return;
    n.textContent = w(k);
    if (lang() === 'ja') n.removeAttribute('lang'); else n.setAttribute('lang', lang());
  }

  /* ---------------------------------------------------------------- the hero's painting */
  // the sky, two drifting swirls, the moon and the stars with their glints, the hills with the village, the cypress.
  // The addresses are written out whole (img/starry/...): build/bundle.py puts the pictures into a single file by them.
  var PICS = [
    ['sky-l sky-base', 'img/starry/sky.webp', 'img/starry/sky.webp 960w, img/starry/sky@3x.webp 1440w'],
    ['sky-l sky-swirl a', 'img/starry/swirl-a.webp'],
    ['sky-l sky-swirl b', 'img/starry/swirl-b.webp'],
    ['sky-moon', 'img/starry/moon.webp'],
    ['sky-star s1', 'img/starry/star-1.webp'], ['sky-star s2', 'img/starry/star-2.webp'], ['sky-star s3', 'img/starry/star-3.webp'],
    ['sky-star s4', 'img/starry/star-4.webp'], ['sky-star s5', 'img/starry/star-5.webp'], ['sky-star s6', 'img/starry/star-6.webp'],
    ['sky-star s7', 'img/starry/star-7.webp'], ['sky-star s8', 'img/starry/star-8.webp'], ['sky-star s9', 'img/starry/star-9.webp'],
    'glints',
    ['sky-l sky-land', 'img/starry/land.webp'],
    ['sky-l sky-cypress', 'img/starry/cypress.webp']
  ];
  var sky = null, nameTag = null;
  function buildSky() {
    if (sky) return sky;
    sky = doc.createElement('div');
    sky.className = 'sky';
    sky.id = 'sky';
    sky.setAttribute('aria-hidden', 'true');
    var frame = doc.createElement('div');
    frame.className = 'sky-frame';
    PICS.forEach(function (p) {
      if (p === 'glints') {
        ['moon', 's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9'].forEach(function (k) {
          var g = doc.createElement('i');
          g.className = 'glint ' + k;
          frame.appendChild(g);
        });
        return;
      }
      var img = doc.createElement('img');
      img.className = p[0];
      img.alt = '';
      img.decoding = 'async';
      // (the larger sky for 3x screens: the size first, so that the right picture is the one asked for)
      if (p[2] && !/^data:/.test(p[1])) { img.sizes = '480px'; img.srcset = p[2]; }
      img.src = p[1];
      frame.appendChild(img);
    });
    sky.appendChild(frame);
    nameTag = doc.createElement('p');
    nameTag.className = 'edition';
    nameTag.id = 'hero-edition';
    words(nameTag, EDITION ? 'edition' : 'name');
    return sky;
  }
  /* ---------------------------------------------------------------- the painting moves only while it is seen */
  // watched only while the painting is in the hero (the mode on): with the mode off the hero is left as it is
  var watching = false, offScreen = false, hidden = false, moving = false, settle = 0, seen = null;
  function still() { hero.classList.toggle('sky-still', watching && (offScreen || hidden || moving)); }
  // while the home is being scrolled the sky holds still: each frame of a scroll is drawn by the page, and the
  // turning swirls would have their styles worked out again in every one of them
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
      offScreen = false; moving = false; hidden = doc.visibilityState === 'hidden';
      if (home) home.addEventListener('scroll', scrolled, { passive: true });
      // a hidden view (another tab open) is not intersecting either
      if (typeof window.IntersectionObserver === 'function') {
        seen = new window.IntersectionObserver(function (es) {
          offScreen = !es[es.length - 1].isIntersecting;
          still();
        }, { threshold: 0 });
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
      hero.classList.remove('sky-still');
    }
  }
  // the painting stands first in the hero, under its words; the name over the plaque before the school's name
  function showSky(show) {
    if (!hero) return;
    watchStill(show);
    if (show) {
      buildSky();
      var school = doc.getElementById('hero-school');
      if (!sky.parentNode) hero.insertBefore(sky, school || hero.firstChild);
      if (!nameTag.parentNode) hero.insertBefore(nameTag, school || null);
    } else {
      if (sky && sky.parentNode) sky.parentNode.removeChild(sky);
      if (nameTag && nameTag.parentNode) nameTag.parentNode.removeChild(nameTag);
    }
  }
  // the painting's pictures drawn, or a moment gone by (a switch waits for them, so that its cross-fade ends on the
  // whole painting, not on its blurred stand-in)
  function skyReady(ms) {
    var imgs = sky ? Array.prototype.slice.call(sky.querySelectorAll('img')) : [];
    var all = imgs.map(function (img) {
      if (img.complete) return Promise.resolve();
      if (typeof img.decode === 'function') return img.decode().then(null, function () {});
      return new Promise(function (ok) { img.addEventListener('load', ok); img.addEventListener('error', ok); });
    });
    return Promise.race([Promise.all(all), new Promise(function (ok) { window.setTimeout(ok, ms); })]);
  }

  /* ---------------------------------------------------------------- the logo in its own paints */
  // The main look wears the logo recoloured in the theme's oil blues (img/canvas-logo.svg, build/logo/recolour_logo.py);
  // under the night sky it is the logo's own pastel paints (logo.svg in img/starry, a copy of build/logo/canvas-logo-pastel.svg),
  // which read on the painting's blues, as in the edition: the hero's, the top bar's and ご案内's theme picture.
  var LOGO = 'img/starry/logo.svg';
  function showLogo(show) {
    Array.prototype.forEach.call(doc.querySelectorAll('#hero-logo, #tb-mark img, .gd-logo'), function (img) {
      if (show) {
        if (!img.hasAttribute('data-main-src')) img.setAttribute('data-main-src', img.getAttribute('src'));
        img.setAttribute('src', LOGO);
      } else if (img.hasAttribute('data-main-src')) {
        img.setAttribute('src', img.getAttribute('data-main-src'));
        img.removeAttribute('data-main-src');
      }
    });
  }

  /* ---------------------------------------------------------------- the note in このガイドについて */
  // Under where the guide comes from (the colophon's table: the pamphlet, the words, the map), before what it leaves
  // out. The painting's name with its year, and the menu item's name, are each kept on one line (.gd .nb).
  var note = null;
  function noteWords() {
    var k = EDITION ? 'editionNote' : 'note', t = w(k), out = [], at = 0, m, re = /『[^』]+』（[^）]+）|「[^」]+」|"[^"]+" \(\d+\)/g;
    G.clear(note);
    while ((m = re.exec(t))) {
      if (m.index > at) out.push(doc.createTextNode(t.slice(at, m.index)));
      out.push(G.el('span', { class: 'nb', text: m[0] }));
      at = m.index + m[0].length;
    }
    if (at < t.length) out.push(doc.createTextNode(t.slice(at)));
    out.forEach(function (n) { note.appendChild(n); });
    if (lang() === 'ja') note.removeAttribute('lang'); else note.setAttribute('lang', lang());
  }
  function showNote(show) {
    var box = doc.querySelector('#panel-about .gd-colophon'), after = box && (box.querySelector(':scope > dl') || box.querySelector('.gd-first'));
    if (show) {
      if (!note) note = G.el('p', { class: 'gd-starry-note' });
      noteWords();
      if (after && note.previousSibling !== after) after.parentNode.insertBefore(note, after.nextSibling);
    } else if (note && note.parentNode) {
      note.parentNode.removeChild(note);
    }
  }

  /* ---------------------------------------------------------------- the page's colours for the browser */
  // the bar of the browser and the page's own scrollbars and controls: the night while the mode is on; without it,
  // what the main guide has always had (no theme colour, the phone's own scheme)
  function meta(name, content) {
    var m = doc.querySelector('meta[name="' + name + '"]');
    if (content === null) { if (m && m.hasAttribute('data-starry')) m.parentNode.removeChild(m); return; }
    if (!m) {
      m = doc.createElement('meta');
      m.setAttribute('name', name);
      m.setAttribute('data-starry', '');
      doc.head.appendChild(m);
    }
    m.setAttribute('content', content);
  }

  /* ---------------------------------------------------------------- the mode */
  function apply(v) {
    on = v;
    root.classList.toggle('starry', v);
    meta('theme-color', v ? '#0a1230' : null);
    meta('color-scheme', v ? 'dark' : null);
    showSky(v);
    showLogo(v);
    showNote(v);
    listeners.slice().forEach(function (fn) {
      try { fn(v); } catch (e) { window.setTimeout(function () { throw e; }, 0); }
    });
  }
  // a cross-fade of the whole page from one look to the other: the browser's own (a view transition) where it has
  // one, else a veil of the new look's ground that comes and goes. None with reduced motion.
  var busy = null;
  function fade(change, ground) {
    if (reduce && reduce.matches) { change(); return; }
    if (typeof doc.startViewTransition === 'function') {
      root.classList.add('starry-fading');
      try {
        var t = doc.startViewTransition(change);
        t.finished.then(done, done);
        return;
      } catch (e) { done(); }
    }
    var veil = doc.createElement('div');
    veil.className = 'starry-veil';
    veil.style.background = ground;
    doc.body.appendChild(veil);
    void veil.offsetWidth;
    veil.classList.add('up');
    window.setTimeout(function () {
      change();
      veil.classList.remove('up');
      window.setTimeout(function () { if (veil.parentNode) veil.parentNode.removeChild(veil); }, 260);
    }, 140);
    function done() { root.classList.remove('starry-fading'); }
  }
  // The mode's styles (theme-starry.css, opening-starry.css) and its opening's script (opening-starry.js): a page that
  // starts in the main look has none of them (index.html loads them only when it starts in the mode), so the first
  // switch on brings them in, after the main look's own styles, and waits for the styles before the look changes:
  // however long they take (a crowded network), never the night's classes on a page without its styles. If one of
  // them cannot be loaded, the switch is called off (the switch shows off again, nothing is kept) and the next switch
  // on asks for it again. The opening's script, once here, plays nothing in this page load (G.starry.switched), and
  // keeps このガイドについて's replay button for the starry opening.
  var files = null;
  function bring() {
    if (files) return files;
    var wait = [];
    ['theme-starry.css', 'opening-starry.css'].forEach(function (href) {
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
    if (!doc.querySelector('script[src="opening-starry.js"]')) {
      var s = doc.createElement('script');
      s.src = 'opening-starry.js';
      doc.body.appendChild(s);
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
  function tell() {
    listeners.slice().forEach(function (fn) {
      try { fn(on); } catch (e) { window.setTimeout(function () { throw e; }, 0); }
    });
  }
  // a switch on that is still waiting for the mode's files is called off: by a second tap (the visitor's off), or
  // because a file could not be loaded; the look never changed, so only the kept choice and the switch go back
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
    busy = v;
    var go = function () {
      if (busy !== v) return;
      busy = null;
      fade(function () { apply(v); }, v ? '#0a1230' : window.getComputedStyle(doc.body).backgroundColor);
    };
    if (v) {
      bring().then(function (all) {
        if (busy !== v) return;
        if (!all) { callOff(); return; }
        buildSky();
        return skyReady(600).then(go);
      });
    } else go();
    return true;
  }
  G.starry = {
    // the starry look is on now (or is being turned on)
    on: function () { return busy === null ? on : busy; },
    edition: EDITION,
    // the mode was switched in this page load: no opening plays by itself until the next launch
    switched: function () { return switched; },
    set: set,
    onChange: function (fn) { listeners.push(fn); },
    // the main version's folder (the edition's menu links to it)
    main: MAIN_FOLDER
  };
  if (on) {
    if (!root.classList.contains('starry')) root.classList.add('starry');
    showSky(true);
    showLogo(true);
    showNote(true);
  }

  /* ---------------------------------------------------------------- the edition's #admin */
  var view = EDITION ? doc.getElementById('v-admin') : null, adminBuilt = null;
  function buildAdmin() {
    if (!view) return;
    if (adminBuilt && adminBuilt.parentNode) adminBuilt.parentNode.removeChild(adminBuilt);
    var el = G.el;
    adminBuilt = el('div', { class: 'view-pad starry-admin', style: 'padding-top:14px' }, [
      el('h1', { class: 'sec-title', text: w('adminH') }),
      el('section', { class: 'panel' }, [
        el('p', { text: w('admin1') }),
        el('p', { text: w('admin2') }),
        el('div', { class: 'btn-row' }, el('a', { class: 'btn primary', href: encodeURI(MAIN_FOLDER) + '#admin', text: w('adminGo') })),
        el('p', { class: 'small muted', text: w('adminNote') })
      ])
    ]);
    if (lang() !== 'ja') adminBuilt.setAttribute('lang', lang());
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
    if (note && note.parentNode) noteWords();
    if (adminBuilt) buildAdmin();
  }
  // topbar.js (loaded later) brings the language: its words, then whenever it changes
  function hook() {
    if (typeof G.onLang === 'function') G.onLang(redraw);
    if (lang() !== 'ja') redraw();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', hook); else window.setTimeout(hook, 0);
})();
