/* The opening: the first time the home is shown on this phone, its hero is painted before the visitor's eyes (the
   motion itself is in opening.css). It plays once per phone: the first view of the home is noted in localStorage; where
   the page may not keep anything (a private window that refuses, a sandboxed frame), once per page load. A visitor who
   opens the guide on any other address (a shared link to the map or a project) sees it the next time they come to
   the home: the page they asked for is shown at once, and the page is usable throughout. A link that is not found
   and falls back to the home has shown them the finished home already: they see it the next time the home's own
   address is opened, not over that home in the same visit.
   このガイドについて has a button that plays it again.

   Nothing waits for it: the page can be used while it plays, and a tap, a key, the wheel or a scroll ends it at once
   in its end state, which is the home as it always is. With reduced motion it does not move (the replay fades the
   hero in). The guide does not need this file: without it the home simply appears as before.
   In the starry mode (starry.js) the opening is opening-starry.js's: this one plays only in the guide's own look, and
   neither plays by itself once the look has been switched in this page load (the next launch plays its own). */
(function () {
  'use strict';
  var G = window.GUIDE, doc = document, root = doc.documentElement;
  var home = doc.getElementById('v-home');
  var hero = home && home.querySelector('.hero');
  // index.html's head marks the page op-first when the opening is going to play, so that its first paint is already
  // the opening's empty canvas (opening.css); the mark comes off here, in the same task that starts the opening (or
  // decides not to), so nothing is drawn between the two
  function unmark() { root.className = root.className.replace(/(^|\s)op-first(?=\s|$)/g, ''); }
  if (!G || !hero || !('classList' in hero) || !hero.addEventListener) { unmark(); return; }
  var KEY = 'sfcfes35.opening';
  // the whole opening lasts about 2.2 s (opening.css); the end comes from the clock with some room, so that a phone
  // that started it late still sees it to its end
  var TOTAL_MS = 2300;
  // the guide's own look now, and not switched in this page load (starry.js: G.starry)
  function mine() {
    return (!G.starry || (!G.starry.on() && !G.starry.switched())) && (!G.sunflower || (!G.sunflower.on() && !G.sunflower.switched()));
  }
  var still = null;
  try { still = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null; } catch (e) { still = null; }
  var seenHere = false;
  function seen() {
    if (seenHere) return true;
    try { return window.localStorage.getItem(KEY) === '1'; } catch (e) { return false; }
  }
  // it counts as seen on this phone once it has ended, been skipped or been left (finish): a page that is reloaded or
  // closed while it plays shows it again next time; in this page load it never starts again by itself
  function markSeen() {
    try { window.localStorage.setItem(KEY, '1'); } catch (e) { /* once per page load, then */ }
  }
  function span(cls) { var s = doc.createElement('i'); s.className = cls; return s; }
  var parts = [], timer = 0, playing = false, holding = false, fontWaited = false, fontLate = false;
  // the pieces of paint: drops and tide lines in the hero, the brush in the logo's box (only where the logo is the
  // picture: when the file could not load, its name is written out and there is no stroke to paint)
  function build() {
    var layer = doc.createElement('div');
    layer.className = 'op-layer';
    layer.setAttribute('aria-hidden', 'true');
    ['a', 'b', 'c', 'd', 'e'].forEach(function (k) {
      layer.appendChild(span('op-ring ' + k));
      layer.appendChild(span('op-drop ' + k));
    });
    hero.insertBefore(layer, hero.firstChild);
    parts.push(layer);
    placeDrops(layer);
    var box = hero.querySelector('.logo-box');
    if (box && box.querySelector('.logo-clip')) {
      var brush = doc.createElement('span');
      brush.className = 'op-brush';
      brush.setAttribute('aria-hidden', 'true');
      brush.appendChild(span('op-wet'));
      var rail = span('op-rail');
      rail.appendChild(span('op-head'));
      brush.appendChild(rail);
      ['a', 'b', 'c', 'd', 'e'].forEach(function (k) { brush.appendChild(span('op-spl ' + k)); });
      box.appendChild(brush);
      parts.push(brush);
    }
  }
  // The drops must not fall across the hero's words (the school's name, the heading, the dates and their day badges),
  // and where the words stand depends on the width, the font and the language. opening.css puts each drop at the
  // middle of its wash with a height to fall from; here a drop whose path (the falling drop and its flat splash) would
  // touch a word is moved to the nearest clear landing point, keeping as much of its fall as it can: the washes are
  // wide, so a drop may land a good way from a wash's middle and still burst into it.
  function placeDrops(layer) {
    var hb = hero.getBoundingClientRect(), W = hb.width, H = hb.height, words = [], landed = [];
    function add(r) {
      if (r.width < 1) return;
      // 6 px of room, and the words rise into place from 10 px lower. The web font of the headings often arrives
      // while the opening plays, set wider or narrower than the phone's own font (digits and Latin letters change,
      // the kana and kanji are as wide in any font; the dates grew by a quarter in tests), so each word keeps up to
      // a quarter of its width, at most 24 px, more on either side
      var side = 6 + Math.min(r.width / 4, 24);
      words.push({ l: r.left - hb.left - side, t: r.top - hb.top - 6, r: r.right - hb.left + side, b: r.bottom - hb.top + 16 });
    }
    function lineOf(el) {
      if (!el) return 0;
      var cs = window.getComputedStyle(el), lh = parseFloat(cs.lineHeight);
      return isNaN(lh) ? parseFloat(cs.fontSize) * 1.3 : lh;
    }
    function text(el) {
      if (!el || !doc.createRange) return;
      var rg = doc.createRange();
      rg.selectNodeContents(el);
      Array.prototype.forEach.call(rg.getClientRects(), add);
    }
    var school = hero.querySelector('.school'), title = doc.getElementById('hero-title');
    text(school);
    text(title);
    // each day with its badge as one box: the badge moves along when the font changes the digits' width
    Array.prototype.forEach.call(hero.querySelectorAll('.dates span'), function (n) { add(n.getBoundingClientRect()); });
    // The wait for the English hero's font ran out (holdForFont): when the font comes, the school's name and the
    // heading may each take one line more and push the words below them down. The block of the words is kept clear
    // down to where they may then reach.
    if (fontLate && words.length) {
      var u = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
      words.forEach(function (w) { u.l = Math.min(u.l, w.l); u.t = Math.min(u.t, w.t); u.r = Math.max(u.r, w.r); u.b = Math.max(u.b, w.b); });
      u.b += lineOf(school) + lineOf(title);
      words.push(u);
    }
    function hits(l, t, r, b) {
      for (var i = 0; i < words.length; i++) {
        var w = words[i];
        if (l < w.r && r > w.l && t < w.b && b > w.t) return true;
      }
      return false;
    }
    // the drop is 24 x 30 px (narrower while it falls) and splashes out to 62 x 10 px where it lands; two drops do
    // not land on one spot
    function clear(x, y, fall) {
      for (var i = 0; i < landed.length; i++) {
        if (Math.abs(landed[i].x - x) < 48 && Math.abs(landed[i].y - y) < 36) return false;
      }
      return !hits(x - 13, y + fall - 18, x + 13, y + 18) && !hits(x - 32, y - 8, x + 32, y + 8);
    }
    // the landing points tried for a blocked drop: up to 40 px higher and 140 px lower, 4 px apart, nearest first
    var DYS = [0], k;
    for (k = 4; k <= 140; k += 4) { if (k <= 40) DYS.push(-k); DYS.push(k); }
    Array.prototype.forEach.call(layer.querySelectorAll('.op-drop'), function (d) {
      var cs = window.getComputedStyle(d);
      var x0 = parseFloat(cs.left), y0 = parseFloat(cs.top), f0 = parseFloat(cs.getPropertyValue('--fall'));
      if (isNaN(x0) || isNaN(y0) || isNaN(f0)) return;
      if (clear(x0, y0, f0)) { landed.push({ x: x0, y: y0 }); return; }
      // The nearest rows first (dy 0, -4, 4, -8, 8, ...), so that a good point is found early; a point's cost is never
      // less than dx + |dy|, and the points that cannot do better are not tried. Of points that cost the same, the
      // one with the smallest dy, then dx, then the left one is taken, so the choice is the one a search of every
      // point would make, with a fraction of the work (this runs in the opening's first frame).
      var best = null, x, y, f, cost, dx, dy, sgn, i;
      for (i = 0; i < DYS.length; i++) {
        dy = DYS[i];
        if (best && Math.abs(dy) > best.cost) break;
        for (dx = 0; dx <= 240; dx += 6) {
          if (best && dx + Math.abs(dy) > best.cost) break;
          for (sgn = -1; sgn <= 1; sgn += 2) {
            x = x0 + sgn * dx; y = y0 + dy;
            if (x < 16 || x > W - 16 || y < 24 || y > H - 14) continue;
            // the longest fall, up to the drop's own, that keeps the path clear; a shorter fall weighs more than a
            // longer way from the wash's middle
            for (f = f0; f <= -14; f += 4) {
              cost = dx + Math.abs(dy) + (f - f0) * 3;
              if (best && cost > best.cost) break;
              if (!clear(x, y, f)) continue;
              if (!best || cost < best.cost || (cost === best.cost && (dy < best.dy || (dy === best.dy && (dx < best.dx || (dx === best.dx && sgn < best.sgn)))))) {
                best = { x: x, y: y, f: f, cost: cost, dy: dy, dx: dx, sgn: sgn };
              }
              break;
            }
          }
        }
      }
      // nowhere clear (a very small hero): this drop does not fall, its wash still blooms
      if (!best) { d.style.display = 'none'; return; }
      landed.push(best);
      var ring = layer.querySelector('.op-ring.' + d.className.split(' ')[1]);
      [d, ring].forEach(function (n) {
        if (!n) return;
        n.style.left = best.x + 'px';
        n.style.top = best.y + 'px';
      });
      d.style.setProperty('--fall', best.f + 'px');
    });
  }
  function clean() {
    parts.forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
    parts = [];
  }
  var SKIP = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
  function listen(on) {
    SKIP.forEach(function (t) {
      if (on) window.addEventListener(t, finish, { capture: true, passive: true });
      else window.removeEventListener(t, finish, { capture: true, passive: true });
    });
    if (on) home.addEventListener('scroll', scrolled, { passive: true });
    else home.removeEventListener('scroll', scrolled, { passive: true });
  }
  // a scroll by the visitor; the replay's own move to the top of the home (which arrives a frame later) is not one
  function scrolled() { if (home.scrollTop > 0) finish(); }
  // the end state at once: the opening's animations come off and the washes stay as they are (opening.css, op-done)
  function finish() {
    window.clearTimeout(timer);
    if (holding) {
      // skipped (or left) while it waited for the font on its white canvas: the home as it always is
      holding = false;
      root.opHold = false;
      listen(false);
      markSeen();
      home.classList.add('op-done');
      unmark();
      return;
    }
    if (!playing) return;
    playing = false;
    markSeen();
    listen(false);
    home.classList.remove('op-play', 'op-fade');
    home.classList.add('op-done');
    clean();
  }
  /* The English hero is Latin words. Set in the phone's own font they break into other lines than in the web font
     (the title goes from one line to two, the dates widen), and the web font usually arrives while the opening plays
     (app.js asks for its sheet as the page starts): drops placed for the first lines would fall across the words once
     they move. So the first opening in English waits on its white canvas until the hero's font is in, at most
     FONT_WAIT_MS, and is then placed and played as usual (where the font has not come by then, the drops keep clear
     of where the words may move to: placeDrops); a tap, a key or a move away ends the wait as it ends the opening. The Japanese hero (kana and kanji, as wide in any font; placeDrops leaves room for the digits) and a
     replay (the font is in by then) start at once. Returns true while it waits (it plays by itself afterwards). */
  var FONT_WAIT_MS = 1000;
  function holdForFont() {
    if (fontWaited) return false;
    fontWaited = true;
    var fonts = doc.fonts;
    if (!(G.inEn && G.inEn()) || !fonts || typeof fonts.load !== 'function' || typeof G.afterFontSheet !== 'function' || !window.Promise) return false;
    holding = true;
    // index.html's head leaves the canvas white at DOMContentLoaded while this is set; a home come to from another
    // view is made white here (in the same task, before it is drawn)
    root.opHold = true;
    if (!/(^|\s)op-first(\s|$)/.test(root.className)) root.className += ' op-first';
    function go() {
      if (!holding) return;
      holding = false;
      root.opHold = false;
      listen(false);
      if (G.tab() === 'home') play(false); else { unmark(); }
    }
    timer = window.setTimeout(function () { fontLate = true; go(); }, FONT_WAIT_MS);
    window.setTimeout(function () { if (holding) listen(true); }, 0);
    G.afterFontSheet(function () {
      if (!holding) return;
      // the faces the hero's words are set in, for those very words (only the subsets they need are fetched)
      var asks = [hero.querySelector('.school'), doc.getElementById('hero-title'), hero.querySelector('.dates')].filter(Boolean).map(function (n) {
        var cs = window.getComputedStyle(n);
        return fonts.load(cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily, n.textContent || 'A');
      });
      window.Promise.all(asks).then(go, go);
    });
    return true;
  }
  function play(replay) {
    finish();
    seenHere = true;
    if (!replay && !(still && still.matches) && holdForFont()) return;
    if (still && still.matches) {
      // nothing moves: the first view is the end state; a replay fades the hero in
      home.classList.add('op-done');
      if (!replay) { markSeen(); return; }
      home.classList.remove('op-fade');
      void home.offsetWidth;
      home.classList.add('op-fade');
      playing = true;
      timer = window.setTimeout(finish, 500);
      return;
    }
    build();
    home.classList.remove('op-done');
    // the styles are worked out once without the class, so that a replay starts from its beginning
    void home.offsetWidth;
    home.classList.add('op-play');
    unmark();
    playing = true;
    // the scroll that brought a replay's home to its top, and the press that asked for it, are over by now
    window.setTimeout(function () { if (playing) listen(true); }, 0);
    timer = window.setTimeout(finish, TOTAL_MS);
  }
  // このガイドについて: オープニングをもう一度見る. The home opens at its top and plays it; the focus goes to the home's
  // heading, so that a keyboard or a screen reader goes on from there (the button itself is no longer shown).
  function replay() {
    if (G.starry && G.starry.on()) return;   // the starry opening's button (opening-starry.js)
    if (G.sunflower && G.sunflower.on()) { G.sunflower.play(); return; }   // the sunflower mode plays its own opening
    G.go('home');
    home.scrollTop = 0;
    var h = doc.getElementById('home-title');
    if (h) {
      // focusable for this move only: once the focus goes on, the heading is plain text again (a later click on it
      // does not put a focus ring round it)
      if (!h.hasAttribute('tabindex')) {
        h.setAttribute('tabindex', '-1');
        h.addEventListener('blur', function off() { h.removeEventListener('blur', off); h.removeAttribute('tabindex'); });
      }
      try { h.focus({ preventScroll: true }); } catch (e) { h.focus(); }
    }
    play(true);
  }
  var btn = doc.getElementById('replay-opening');
  if (btn) {
    btn.hidden = false;
    btn.addEventListener('click', replay);
  }
  // the first sight of the home on this phone, now or when the visitor first comes to it. A page opened in a
  // background tab waits until it is looked at (CSS animations run on while nobody sees them).
  var waiting = false;
  // a page opened on any other address than the home's own (another tab, a sheet, an old or mistyped link that falls
  // back to the home under its notice) shows that page as it is: the opening is kept, not marked seen, for the next
  // time the visitor comes to the home (a later move to the home in this page load, or the next load of the home).
  // Where that page was the home itself (the lost link's fallback), the visitor has seen the finished home: in this
  // page load it would only blank and repaint it, so the opening waits for the next load of the home
  // (index.html's head keeps the address the page was opened on: app.js replaces a lost link with #home before this
  // file runs)
  var firstRoute = !/^(#(home)?)?$/.test(typeof root.opFirstHash === 'string' ? root.opFirstHash : window.location.hash);
  function start() {
    if (firstRoute) {
      firstRoute = false;
      if (G.tab() === 'home') seenHere = true;
      return;
    }
    if (seen() || G.tab() !== 'home' || !mine()) return;
    if (doc.visibilityState === 'hidden') {
      if (waiting) return;
      waiting = true;
      doc.addEventListener('visibilitychange', function shown() {
        if (doc.visibilityState === 'hidden') return;
        doc.removeEventListener('visibilitychange', shown);
        waiting = false;
        start();
      });
      return;
    }
    play(false);
  }
  // another view, and the opening is over; its end state (op-done keeps the washes still while the home is on
  // screen) is let go, so that the home's usual short spread of the washes plays when the visitor comes back
  if (typeof G.onTab === 'function') {
    G.onTab(function (tab) {
      if (tab !== 'home') { finish(); home.classList.remove('op-done'); }
      else start();
    });
  }
  start();
  if (!holding) unmark();
  G.playOpening = function () { play(true); };
})();
