/* The sunflower opening (ひまわりモード, prototype d2): the first time the home is shown on this phone in the mode, the
   painting is laid on the blank canvas: the blue-green wall is brushed across, the table and the pot come, the
   flowers open one after another, and the logo and the plaque appear (the motion is in opening-sunflower.css, about
   2.6 s). It plays once per phone under its own key (sfcfes35.opening.sunflower), apart from the main look's and the
   starry mode's. As the other openings: only on the home's own address, nothing waits for it (a tap, a key, the wheel
   or a scroll ends it at once in its end state, the home as it always is), none with reduced motion, and none in the
   page load in which the mode was switched on. Its classes are its own (sfop-first on the page, sfop-play on the home). */
(function () {
  'use strict';
  var G = window.GUIDE, doc = document, root = doc.documentElement;
  var home = doc.getElementById('v-home');
  var hero = home && home.querySelector('.hero');
  function unmark() { root.className = root.className.replace(/(^|\s)sfop-first(?=\s|$)/g, ''); }
  if (!G || !G.sunflower || !hero || !('classList' in hero)) { unmark(); return; }
  var KEY = 'sfcfes35.opening.sunflower';
  var TOTAL_MS = 2600;
  var still = null;
  try { still = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null; } catch (e) { still = null; }
  function mine() { return G.sunflower.on() && !G.sunflower.switched(); }
  var seenHere = false, timer = 0, playing = false;
  function seen() {
    if (seenHere) return true;
    try { return window.localStorage.getItem(KEY) === '1'; } catch (e) { return false; }
  }
  function markSeen() { seenHere = true; try { window.localStorage.setItem(KEY, '1'); } catch (e) { /* this page load */ } }
  var ENDS = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
  function listen(v) {
    ENDS.forEach(function (t) { (v ? window.addEventListener : window.removeEventListener).call(window, t, finish, { passive: true, capture: true }); });
    (v ? home.addEventListener : home.removeEventListener).call(home, 'scroll', finish, { passive: true });
  }
  function finish() {
    if (!playing) return;
    playing = false;
    window.clearTimeout(timer);
    listen(false);
    home.classList.remove('sfop-play');
    root.classList.remove('sfop-on');
    markSeen();
  }
  function play() {
    if (still && still.matches) { unmark(); markSeen(); return; }
    void home.offsetWidth;
    home.classList.add('sfop-play');
    root.classList.add('sfop-on');
    unmark();
    playing = true;
    window.setTimeout(function () { if (playing) listen(true); }, 0);
    timer = window.setTimeout(finish, TOTAL_MS);
  }
  var firstRoute = !/^(#(home)?)?$/.test(typeof root.opFirstHash === 'string' ? root.opFirstHash : window.location.hash);
  function start() {
    if (firstRoute) { firstRoute = false; if (G.tab() === 'home') seenHere = true; return; }
    if (playing || seen() || G.tab() !== 'home' || !mine()) return;
    play();
  }
  if (typeof G.onTab === 'function') G.onTab(function (tab) { if (tab !== 'home') finish(); else start(); });
  start();
  unmark();
  G.playSunflowerOpening = function () { seenHere = false; if (!playing) { G.go('home'); home.scrollTop = 0; play(); } };
})();
