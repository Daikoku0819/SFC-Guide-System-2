/* The starry opening (星月夜モード and the 星月夜版): the first time the home is shown on this phone in the starry
   mode, the night sky is painted onto a blank canvas (the motion itself is in opening-starry.css). It plays once per
   phone, under its own key (sfcfes35.opening.starry), apart from the main look's opening (opening.js, which plays in
   the guide's own look): the first view of the home in the mode is noted in localStorage; where the page may not keep
   anything (a private window that refuses, a sandboxed frame), once per page load. A visitor who opens the guide on
   any other address (a shared link to the map or a project) sees it the next time they come to the home: the page
   they asked for is shown at once, and the page is usable throughout. A link that is not found and falls back to the
   home has shown them the finished home already: they see it the next time the home's own address is opened, not
   over that home in the same visit. The mode switched on from the menu does not play it: the next launch in the mode
   does, if it has not been seen. このガイドについて has a button that plays it again (in the mode).

   Nothing waits for it: the page can be used while it plays, and a tap, a key, the wheel or a scroll ends it at once
   in its end state, which is the home as it always is. With reduced motion it does not move (the replay fades the
   hero in). Its classes are its own (sop-first on the page, sop-play, sop-done and sop-fade on the home, sop-on on
   the page), so that the main opening's styles never meet it. The guide does not need this file: without it the
   home simply appears in the mode as before. */
(function () {
  'use strict';
  var G = window.GUIDE, doc = document, root = doc.documentElement;
  var home = doc.getElementById('v-home');
  var hero = home && home.querySelector('.hero');
  // index.html's head marks the page sop-first when the opening is going to play in the starry mode, so that its first
  // paint is already the opening's empty canvas (opening-starry.css); the mark comes off here, in the same task that
  // starts the opening (or decides not to), so nothing is drawn between the two
  function unmark() { root.className = root.className.replace(/(^|\s)sop-first(?=\s|$)/g, ''); }
  if (!G || !G.starry || !hero || !('classList' in hero) || !hero.addEventListener) { unmark(); return; }
  var KEY = 'sfcfes35.opening.starry';   // its own key, so the main look's opening does not silence it
  // the starry look now, and not switched in this page load (starry.js)
  function mine() { return G.starry.on() && !G.starry.switched(); }
  // the whole opening lasts about 2.9 s (opening-starry.css); the end comes from the clock with some room, so that a phone
  // that started it late still sees it to its end
  var TOTAL_MS = 3000;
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
  var parts = [], timer = 0, playing = false;
  // the night sky is painted onto the blank canvas. Broad strokes of the painted sky are laid across the
  // hero one after another, each with a brushy leading edge (opening-starry.css): a band of the hero's own sky picture that
  // slides in while the picture inside it slides back, so the picture stands still and only the edge moves (only
  // transforms move). The swirls, stars, moon, hills, cypress and logo are the hero's own layers; opening-starry.css brings
  // them in. The bands go once the opening is over, leaving the hero's own sky, which they match exactly.
  var BANDS = [
    // top and height of each band, in % of the painting's height; the side it starts from
    [-2, 22, 'l'], [16, 22, 'r'], [33, 22, 'l'], [50, 22, 'r'], [64, 38, 'l']
  ];
  function build() {
    var frame = hero.querySelector('.sky-frame'), base = frame && frame.querySelector('.sky-base');
    if (!frame || !base) return;
    var layer = doc.createElement('div');
    layer.className = 'op-sky';
    layer.setAttribute('aria-hidden', 'true');
    BANDS.forEach(function (b, i) {
      var band = span('op-band ' + b[2] + ' n' + i), slide = span('op-slide'), img = doc.createElement('img');
      band.style.setProperty('--t', b[0]);
      band.style.setProperty('--h', b[1]);
      img.className = 'op-img';
      img.alt = '';
      img.src = base.currentSrc || base.src;
      slide.appendChild(img);
      band.appendChild(slide);
      layer.appendChild(band);
    });
    frame.insertBefore(layer, base.nextSibling);
    parts.push(layer);
    // the night over the canvas: three strokes under the painting, from a little above its foot (under its brushed
    // edge) to the foot of the screen, and one across the top bar (opening-starry.css)
    // (wide screens and phones held sideways, where the painting hangs on the hero's right and the words stand on its
    // left: from the hero's top, so that the canvas beside the painting is brushed over too, not cut away at the end)
    var hr = hero.getBoundingClientRect(), fr = frame.getBoundingClientRect(), ht = home.getBoundingClientRect().top - home.scrollTop;
    var top = Math.max(0, fr.left > hr.left + 8 ? hr.top - ht : hr.bottom - ht - 60);
    var night = doc.createElement('div'), left = Math.max(home.clientHeight, window.innerHeight || 0) - top + 40;
    night.className = 'op-night';
    night.setAttribute('aria-hidden', 'true');
    night.style.top = top + 'px';
    night.style.height = Math.max(left, 120) + 'px';
    [[-1, 36, 'l'], [33, 35, 'r'], [66, 35, 'l']].forEach(function (b, i) {
      var band = span('op-band ' + b[2] + ' n' + (5 + i));
      band.style.setProperty('--t', b[0]);
      band.style.setProperty('--h', b[1]);
      band.appendChild(span('op-slide'));
      night.appendChild(band);
    });
    home.insertBefore(night, home.firstChild);
    parts.push(night);
    // and the strip of the hero above the painting (where the picture is less high than the hero), with the top bar
    var gap = Math.round(frame.getBoundingClientRect().top - home.getBoundingClientRect().top + home.scrollTop);
    if (gap > 0) {
      var over = doc.createElement('div'), ob = span('op-band l n8');
      over.className = 'op-night';
      over.setAttribute('aria-hidden', 'true');
      over.style.top = '0';
      over.style.height = (gap + 4) + 'px';
      ob.style.setProperty('--t', 0);
      ob.style.setProperty('--h', 100);
      ob.appendChild(span('op-slide'));
      over.appendChild(ob);
      home.insertBefore(over, home.firstChild);
      parts.push(over);
    }
    var bar = doc.getElementById('topbar');
    if (bar) {
      var tb = span('op-topband'), tbb = span('op-band l');
      tb.setAttribute('aria-hidden', 'true');
      tbb.appendChild(span('op-slide'));
      tb.appendChild(tbb);
      bar.insertBefore(tb, bar.firstChild);
      parts.push(tb);
    }
  }
  // how much of an element can be seen (its own opacity and its ancestors'), 0 when it or one of them is hidden
  function shown(n) {
    var o = 1;
    for (; n && n.nodeType === 1 && o > 0; n = n.parentNode) {
      var cs = window.getComputedStyle(n);
      if (cs.visibility === 'hidden' || cs.display === 'none') return 0;
      o *= parseFloat(cs.opacity) || 0;
    }
    return o;
  }
  function clean() {
    parts.forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
    parts = [];
  }
  // the control a press is on (a link, a button, a field), if any
  function control(n) {
    return n && n.closest ? n.closest('a, button, input, select, textarea, label, summary, [role="button"], [tabindex]') : null;
  }
  // A press that ends the opening ends it and does nothing else, unless it was on a control already shown: as the
  // opening ends, the search, the buttons and the tab bar appear under the finger, and the tap (its mousedown, which
  // would focus the search, and its click) must not reach one the visitor could not see when they pressed
  function guard(pressed) {
    var until = Date.now() + 1000;
    function stop(e) {
      if (e.type === 'click') off();
      if (Date.now() > until || (pressed && control(e.target) === pressed)) return;
      e.preventDefault();
      e.stopPropagation();
    }
    function off() { window.removeEventListener('mousedown', stop, true); window.removeEventListener('click', stop, true); }
    window.addEventListener('mousedown', stop, true);
    window.addEventListener('click', stop, true);
    window.setTimeout(off, 1000);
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
  // the end state at once: the opening's animations come off and the washes stay as they are (opening-starry.css, sop-done)
  function finish(e) {
    window.clearTimeout(timer);
    if (!playing) return;
    if (e && (e.type === 'pointerdown' || e.type === 'touchstart') && e.target) guard(shown(e.target) >= .5 ? control(e.target) : null);
    playing = false;
    markSeen();
    listen(false);
    home.classList.remove('sop-play', 'sop-fade');
    root.classList.remove('sop-on');
    home.classList.add('sop-done');
    clean();
  }
  function play(replay) {
    finish();
    seenHere = true;
    if (still && still.matches) {
      // nothing moves: the first view is the end state; a replay fades the hero in
      home.classList.add('sop-done');
      if (!replay) { markSeen(); return; }
      home.classList.remove('sop-fade');
      void home.offsetWidth;
      home.classList.add('sop-fade');
      playing = true;
      timer = window.setTimeout(finish, 500);
      return;
    }
    build();
    home.classList.remove('sop-done');
    // the styles are worked out once without the class, so that a replay starts from its beginning
    void home.offsetWidth;
    home.classList.add('sop-play');
    root.classList.add('sop-on');
    unmark();
    playing = true;
    // the scroll that brought a replay's home to its top, and the press that asked for it, are over by now
    window.setTimeout(function () { if (playing) listen(true); }, 0);
    timer = window.setTimeout(finish, TOTAL_MS);
  }
  // このガイドについて: オープニングをもう一度見る. The home opens at its top and plays it; the focus goes to the home's
  // heading, so that a keyboard or a screen reader goes on from there (the button itself is no longer shown).
  function replay() {
    if (!G.starry.on()) return;   // the main look's opening plays (opening.js)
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
  // another view, and the opening is over; its end state (sop-done keeps the washes still while the home is on
  // screen) is let go, so that the home's usual short spread of the washes plays when the visitor comes back
  if (typeof G.onTab === 'function') {
    G.onTab(function (tab) {
      if (tab !== 'home') { finish(); home.classList.remove('sop-done'); }
      else start();
    });
  }
  // The page's last scripts (live.js, live-github.js, topbar.js) still run after this file, and the page is laid out
  // again when they are done and when the web fonts' stylesheet comes in (app.js): an opening started now would stall
  // in its first strokes while that work holds the page. So the first one starts in the frame after the page has
  // loaded, or at most 0.9 s after its scripts are done; until then the head's mark (sop-first) keeps the blank canvas,
  // and root.opWait tells the head's own fallback not to take it off.
  // A press, a key, the wheel or a scroll while the blank canvas waits ends the opening there, as it would while it
  // plays: the home is shown as it always is, the opening counts as seen, and the press reaches nothing it could not
  // see (guard).
  if (doc.readyState === 'loading' && root.className.indexOf('sop-first') >= 0) {
    root.opWait = true;
    var early = function (e) {
      if (!root.opWait) return;
      root.opWait = false;
      quiet();
      if (e && (e.type === 'pointerdown' || e.type === 'touchstart') && e.target) guard(shown(e.target) >= .5 ? control(e.target) : null);
      if (!firstRoute && !seen() && G.tab() === 'home' && mine()) { markSeen(); home.classList.add('sop-done'); }
      firstRoute = false;
      seenHere = true;
      unmark();
    };
    var earlyScroll = function () { if (home.scrollTop > 0) early(); };
    var quiet = function () {
      SKIP.forEach(function (t) { window.removeEventListener(t, early, { capture: true, passive: true }); });
      home.removeEventListener('scroll', earlyScroll, { passive: true });
    };
    SKIP.forEach(function (t) { window.addEventListener(t, early, { capture: true, passive: true }); });
    home.addEventListener('scroll', earlyScroll, { passive: true });
    var go = function () {
      if (!root.opWait) return;
      (window.requestAnimationFrame || window.setTimeout)(function () {
        if (!root.opWait) return;
        root.opWait = false; quiet(); start(); unmark();
      });
    };
    doc.addEventListener('DOMContentLoaded', function () {
      if (doc.readyState === 'complete') go(); else window.addEventListener('load', go);
      window.setTimeout(go, 900);
    });
  } else {
    start();
    unmark();
  }
  // GUIDE.playOpening: the opening of the look that is on (opening.js's in the guide's own look)
  var playMain = G.playOpening;
  G.playOpening = function () { if (G.starry.on()) play(true); else if (playMain) playMain(); };
})();
