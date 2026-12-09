/* Tab bar: icon motions (the motions themselves are in tab-motion.css).
   A press on a tab of the bar plays its icon's motion, also on the tab that is open already (a tab that is not open
   yet plays it as the guide opens the tab, see below). A tap, a click and Enter on a focused tab all arrive as a click
   on the tab, so one listener on the bar serves them all. Nothing else plays a motion: the first view, a link
   elsewhere in the guide and the back button open a tab without a click on the bar.
   The guide does not need this file: without it the icons just stay still. */
(function () {
  'use strict';
  var bar = document.querySelector('.tabbar');
  if (!bar || !bar.addEventListener || !('classList' in bar)) return;
  var still = null;
  try { still = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null; } catch (e) { still = null; }
  var PLAY = 'tm-play';
  // The class comes off again once the motion has come to rest, so that nothing can start it again later by itself (a
  // motion restarts when its animation is taken away and given back, as a change of the reduced-motion setting does).
  // Its end is taken from the motion itself: on a busy phone the motion may start well after the press (opening the
  // map takes a while), and a timer counted from the press could cut it short. The timer is only a safety net, and the
  // way to clean up where the browser cannot list running animations.
  var SAFETY_MS = 2000;
  var timers = {};
  function tabOf(node) {
    while (node && node !== bar) {
      if (node.nodeType === 1 && node.classList && node.classList.contains('tab')) return node;
      node = node.parentNode;
    }
    return null;
  }
  // the parts of a tab's motion that have not ended yet (none where the browser cannot list running animations)
  function moving(tab) {
    if (!document.getAnimations) return [];
    return document.getAnimations().filter(function (a) {
      return /^tm-/.test(a.animationName || '') && a.playState !== 'finished' && a.playState !== 'idle' &&
        a.effect && a.effect.target && tab.contains(a.effect.target);
    });
  }
  function settle(tab) {
    window.clearTimeout(timers[tab.getAttribute('data-tab') || '']);
    tab.classList.remove(PLAY);
  }
  // The safety net takes the class off after SAFETY_MS, unless the motion is still going then (it began very late, the
  // phone having been busy for longer than the net's time): it waits as long again.
  function guard(tab, key) {
    timers[key] = window.setTimeout(function () {
      if (moving(tab).length) guard(tab, key);
      else tab.classList.remove(PLAY);
    }, SAFETY_MS);
  }
  // A press while the motion is still in its main part leaves it running: starting it again there would bring the
  // icon back to its rest in a single frame (an open map would snap shut, the clock's hand jump back). Once every part
  // is in its last small swing, past NEAR_REST of its course, the icon is within a fraction of a unit of its rest and
  // the motion can start again from there without a visible jump.
  var NEAR_REST = 0.8;
  function early(tab) {
    var run = moving(tab), i, t, d;
    for (i = 0; i < run.length; i++) {
      t = run[i].currentTime;
      d = run[i].effect.getTiming ? run[i].effect.getTiming() : null;
      if (typeof t === 'number' && d && typeof d.duration === 'number' && t < (d.delay || 0) + d.duration * NEAR_REST) return true;
    }
    return false;
  }
  function play(tab) {
    if (early(tab)) return;
    var key = tab.getAttribute('data-tab') || '';
    window.clearTimeout(timers[key]);
    // A press near the end of the motion starts it again from its beginning: the class comes off, the styles are
    // worked out once without it (reading offsetWidth does that), and it goes on again.
    tab.classList.remove(PLAY);
    void tab.offsetWidth;
    tab.classList.add(PLAY);
    guard(tab, key);
  }
  // A press on a tab that is not open yet plays its motion when the guide opens the tab (and marks it with
  // aria-current), not at the press. The lens of the bar glides to the new tab only while the bar is touched, pointed
  // at or holds the focus (app.css), and マップ does not keep the focus (following its address #map takes the focus
  // from the tab). After a tap, Chrome lets go of the touch as soon as something on the page is laid out anew, as it is
  // when a motion starts: started at the press, the motion made Chrome let go of the touch before the tab opened, and
  // the lens jumped to マップ instead of gliding. Started as the tab opens, the motion and the lens set off together. A
  // tab that has not opened WAIT_MS after the press plays anyway.
  var WAIT_MS = 300;
  var waits = {};
  function opened(tab) {
    var key = tab.getAttribute('data-tab') || '';
    if (!waits[key]) return;
    window.clearTimeout(waits[key]);
    waits[key] = 0;
    play(tab);
  }
  function playWhenOpen(tab) {
    var key = tab.getAttribute('data-tab') || '';
    window.clearTimeout(waits[key]);
    waits[key] = window.setTimeout(function () { opened(tab); }, WAIT_MS);
  }
  var watch = null;
  try {
    watch = new window.MutationObserver(function () {
      var open = bar.querySelector('.tab[aria-current="page"]');
      if (open) opened(open);
    });
    watch.observe(bar, { attributes: true, subtree: true, attributeFilter: ['aria-current'] });
  } catch (e) { watch = null; }
  bar.addEventListener('click', function (e) {
    if (still && still.matches) return;
    var tab = tabOf(e.target);
    if (!tab) return;
    // the open tab plays at once (the guide closes its sheet or scrolls its view to the top); so does every tab where
    // the browser cannot tell when a tab opens
    if (!watch || tab.getAttribute('aria-current') === 'page') play(tab);
    else playWhenOpen(tab);
  });
  // each part of a motion that ends sends animationend up here; the last one to end lets the tab come to rest
  bar.addEventListener('animationend', function (e) {
    var tab = tabOf(e.target);
    if (!tab || !tab.classList.contains(PLAY) || !document.getAnimations) return;
    if (!moving(tab).length) settle(tab);
  });
})();
