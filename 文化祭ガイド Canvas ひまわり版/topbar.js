/* 文化祭ガイド Canvas: 上部バー（メニュー、言語の選択、お知らせ）とお知らせのページ。 */
/*
  topbar.js: the bar at the top of every view (the menu button, the festival's mark, the globe and the bell), the menu (a
  drawer from the left), the choice of language and its state, and the notifications page. Loaded after live.js: it reads
  window.LIVE when it is there. Without it (or without the platform) the bell has no dot and the page says there are no
  notices; the bar, the menu and the language work all the same.

  LANGUAGE (the hooks for the translation of the guide, which comes later)
    LANG_CHOOSER (below)        the one switch that offers the choice to visitors; off until the English version is out
    GUIDE.langChooser()         true when that choice is offered (the admin view words its notes by it)
    GUIDE.lang()                'ja' | 'en'. Kept on this device only (localStorage 'sfcfes35.lang'); 'ja' until chosen.
    GUIDE.setLang(code)         switches; <html lang> follows and the words of this file switch at once
    GUIDE.onLang(fn) -> off()   fn(code, previous) after each change. The same news goes to window as the event
                                'guide-lang' (event.detail = { lang, previous }).
    GUIDE.say(key)              a word of WORDS (below) in the language chosen
    STILL_JA (below)            the parts of the page whose text is still in Japanese only: they carry lang="ja" while the
                                guide is in English, so that screen readers read them as Japanese. Take a part off the
                                list once its text follows the language.

  NOTIFICATIONS
    #news                       the list: 重要 / 企画情報 / あなたへ (the notices that name a favourite, and the live
                                changes of the favourites), newest first. Opening the page marks every notice as seen.
    #news-<id>                  one notice in full (app.js shows the news view for it; this file draws the notice)
    GUIDE.openNotice(id)        opens a notice (live.js calls it from the home tab and the project sheets)
*/
(function () {
  'use strict';

  var G = window.GUIDE, doc = document;
  if (!G || typeof G.lang === 'function') return;
  var el = G.el, clear = G.clear;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var SVGNS = 'http://www.w3.org/2000/svg';
  // the live data of the festival staff (live.js); without it the bar and the page show the printed state of things
  function live() { var L = window.LIVE; return L && typeof L.news === 'function' ? L : null; }
  function focus(n) { if (!n) return; try { n.focus({ preventScroll: true }); } catch (e) { n.focus(); } }
  function later(fn) { window.setTimeout(fn, 0); }

  /* ---------------------------------------------------------------- words */
  // Every word of the bar, the menu, the language chooser and the notifications page, in Japanese and in English.
  var WORDS = {
    menu: { ja: 'メニュー', en: 'Menu' },
    close: { ja: '閉じる', en: 'Close' },
    lang: { ja: '言語 / Language', en: 'Language / 言語' },
    news: { ja: 'お知らせ', en: 'Notifications' },
    newsUnread: { ja: 'お知らせ（未読あり）', en: 'Notifications (unread)' },
    unread: { ja: '未読あり', en: 'unread' },
    home: { ja: 'ホーム', en: 'Home' },
    map: { ja: 'マップ', en: 'Map' },
    list: { ja: '企画', en: 'Projects' },
    stage: { ja: 'ステージ', en: 'Stage' },
    info: { ja: 'ご案内', en: 'Information' },
    infoParts: { ja: 'ご案内の項目', en: 'Parts of Information' },
    favs: { ja: 'お気に入り', en: 'Favorites' },
    about: { ja: 'このガイドについて', en: 'About this guide' },
    admin: { ja: '管理画面', en: 'Admin' },
    // the starry mode's switch (starry.js); in the 星月夜版, which is always starry, the way to the main version
    starry: { ja: '星月夜モード', en: 'Starry Night mode' },
    // the sunflower mode's switch (sunflower.js, a prototype)
    sunflower: { ja: 'ひまわりモード', en: 'Sunflowers mode' },
    starryMain: { ja: '通常版で見る', en: 'View the main version' },
    back: { ja: '戻る', en: 'Back' },
    toList: { ja: 'お知らせ一覧に戻る', en: 'Back to notifications' },
    kinds: { ja: 'お知らせの種類', en: 'Kinds of notifications' },
    important: { ja: '重要', en: 'Important' },
    project: { ja: '企画情報', en: 'Projects' },
    forYou: { ja: 'あなたへ', en: 'For you' },
    hasNew: { ja: '新着あり', en: 'new' },
    isNew: { ja: '新着', en: 'New' },
    status: { ja: '企画の状況', en: 'Project status' },
    stageKind: { ja: 'ステージ', en: 'Stage' },
    updated: { ja: '{t} 更新', en: 'Updated {t}' },
    noneImportant: { ja: '重要なお知らせはありません。', en: 'There are no important notifications.' },
    noneProject: { ja: '企画情報のお知らせはありません。', en: 'There are no notifications about projects.' },
    // without live data nothing can be known about the notices: the page says so, never that there are none.
    // unavailable: outside the claude.ai viewer (a local server, a file, the single file)
    unavailable: { ja: '運営からのお知らせは、ここでは表示できません。claude.ai で公開されているこのガイドを、ログインした状態で開くと表示されます。',
      en: 'Notifications from the organizers cannot be shown here. They appear when this guide is opened on claude.ai while signed in.' },
    // inside the claude.ai viewer the platform can still give no store: the visitor is signed out, or it was not granted
    // or failed to load, which the platform does not tell apart; so the sign-in is named only as a possible cause
    noStore: { ja: '運営からのお知らせを読み込めませんでした。claude.ai にログインしていない場合は、ログインすると表示されます。',
      en: 'Notifications from the organizers could not be loaded. If you are not signed in to claude.ai, they appear once you sign in.' },
    stopped: { ja: '運営からのお知らせを、いまは表示できません。', en: 'Notifications from the organizers cannot be shown right now.' },
    noFavs: { ja: '企画の星印をタップしてお気に入りに追加すると、その企画のお知らせと最新の状況がここに表示されます。',
      en: 'Tap the star of a project to add it to your favorites. Its notifications and latest status will appear here.' },
    noneForYou: { ja: 'お気に入りの企画に関するお知らせはありません。', en: 'There are no notifications about your favorite projects.' },
    forYouNote: { ja: 'お気に入りはこの端末にだけ保存されています。どこにも送られません。',
      en: 'Your favorites are kept on this device only. They are not sent anywhere.' },
    findProjects: { ja: '企画をさがす', en: 'Find projects' },
    loading: { ja: 'お知らせを確認しています…', en: 'Checking for notifications…' },
    slow: { ja: '運営からのお知らせを読み込めていません。', en: 'Notifications from the organizers cannot be loaded yet.' },
    stale: { ja: '最新のお知らせを確認できていません。表示が古い場合があります。',
      en: 'The latest notifications could not be checked. What is shown may be out of date.' },
    arrived: { ja: '新しいお知らせがあります。', en: 'There is a new notification.' },
    jaOnly: { ja: '日本語のみ', en: 'Japanese only' },
    jaOnlyNote: { ja: 'このお知らせは日本語のみです。', en: 'This notification is only available in Japanese.' },
    notFound: { ja: 'このお知らせは見つかりませんでした。', en: 'This notification could not be found.' },
    related: { ja: '関連する企画', en: 'Related projects' }
  };
  // the states of a project and of a performance in English (live.js has the Japanese words)
  var STATE_EN = { busy: 'Crowded', wait: 'Waiting time about {n} min', 'ticket-out': 'All numbered tickets have been handed out',
    'sold-out': 'Sold out', paused: 'Paused for now', closed: 'No more entries today', cancelled: 'Cancelled' };
  var DOW_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  /* ---------------------------------------------------------------- the language */
  // The one switch for the choice of language, off in this version. Only the bar, the menu and the notifications page
  // have their words in English so far (the views are Japanese only: STILL_JA below), so a visitor who chose English
  // would get a page in two languages. While it is off the globe and the menu's language item are not shown, a language
  // kept on the device from an earlier visit is not used, and the page is Japanese. The words in English and the hooks
  // (GUIDE.lang, setLang, onLang, the event 'guide-lang') stay as they are: the English version turns this on.
  var LANG_CHOOSER = false;
  var LANG_KEY = 'sfcfes35.lang', LANGS = ['ja', 'en'], LANG_NAME = { ja: '日本語', en: 'English' };
  var lang = 'ja';
  if (LANG_CHOOSER) {
    try { var kept = window.localStorage.getItem(LANG_KEY); if (LANGS.indexOf(kept) >= 0) lang = kept; } catch (e) { /* no storage: Japanese */ }
  }
  // the parts of the page that are still in Japanese only, whatever the language chosen
  var STILL_JA = ['#views', '.tabbar'];
  var langListeners = [];
  // code: a language other than the one chosen (the admin view's preview shows a notice in both)
  function w(key, vars, code) {
    var e = WORDS[key], s = e ? (e[code || lang] || e.ja) : key;
    if (vars) for (var k in vars) s = s.split('{' + k + '}').join(String(vars[k]));
    return s;
  }
  var newsView = $('#v-news');
  function setLangAttrs() {
    doc.documentElement.setAttribute('lang', lang);
    STILL_JA.forEach(function (s) { $$(s).forEach(function (n) { if (lang === 'ja') n.removeAttribute('lang'); else n.setAttribute('lang', 'ja'); }); });
    // the notifications page follows the language (it lies inside #views)
    if (newsView) { newsView.setAttribute('lang', lang); newsView.setAttribute('aria-label', w('news')); }
  }
  function setLang(code) {
    if (LANGS.indexOf(code) < 0 || code === lang) return false;
    var prev = lang;
    lang = code;
    try { window.localStorage.setItem(LANG_KEY, code); } catch (e) { /* kept for this visit only */ }
    setLangAttrs();
    redrawWords();
    langListeners.slice().forEach(function (fn) {
      try { fn(code, prev); } catch (e) { window.setTimeout(function () { throw e; }, 0); }
    });
    var ev = null;
    try { ev = new window.CustomEvent('guide-lang', { detail: { lang: code, previous: prev } }); } catch (e) {
      try { ev = doc.createEvent('CustomEvent'); ev.initCustomEvent('guide-lang', false, false, { lang: code, previous: prev }); } catch (e2) { ev = null; }
    }
    if (ev) window.dispatchEvent(ev);
    return true;
  }
  G.langChooser = function () { return LANG_CHOOSER; };
  G.lang = function () { return lang; };
  G.setLang = setLang;
  G.onLang = function (fn) {
    langListeners.push(fn);
    return function () { var i = langListeners.indexOf(fn); if (i >= 0) langListeners.splice(i, 1); };
  };
  G.say = function (key) { return w(key); };
  setLangAttrs();

  /* ---------------------------------------------------------------- icons of this file */
  var ICON = {
    back: ['M15 5l-7 7 7 7'],
    next: ['M9.5 5.5l6.5 6.5-6.5 6.5'],
    close: ['M6 6l12 12M18 6L6 18'],
    check: ['M5 12.5l4.5 4.5L19 7.5'],
    bell: ['M6.5 16.5v-5.2a5.5 5.5 0 0 1 11 0v5.2l1.6 2.1H4.9z', 'M10 20.6a2.1 2.1 0 0 0 4 0'],
    globe: [['circle', { cx: 12, cy: 12, r: 8.5 }], 'M3.5 12h17', 'M12 3.5c2.3 2.3 3.5 5.2 3.5 8.5s-1.2 6.2-3.5 8.5c-2.3-2.3-3.5-5.2-3.5-8.5s1.2-6.2 3.5-8.5z'],
    home: ['M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z'],
    doc: ['M7 3.5h7l4.5 4.5v12a.5.5 0 0 1-.5.5H7a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5z', 'M13.5 3.5v5h5', 'M9.5 12.5h5M9.5 16h5'],
    tools: ['M4 7h8M16 7h4M4 17h4M12 17h8', ['circle', { cx: 14, cy: 7, r: 2 }], ['circle', { cx: 10, cy: 17, r: 2 }]],
    // a crescent with a small four-pointed star: the starry mode
    moon: ['M15.5 4.6a7.6 7.6 0 1 0 3.9 12.9A6.4 6.4 0 0 1 15.5 4.6z', 'M18 3.2l.6 1.6 1.6.6-1.6.6-.6 1.6-.6-1.6-1.6-.6 1.6-.6z'],
    // a sunflower: a round heart with eight petals and a stem: the sunflower mode
    sunflower: [['circle', { cx: 12, cy: 9, r: 3 }], 'M12 1.8v2.4M4.8 9h2.4M16.8 9h2.4M6.9 3.9l1.7 1.7M17.1 3.9l-1.7 1.7M8.6 12.4l-1.7 1.7M15.4 12.4l1.7 1.7', 'M12 13.6v7.9', 'M12 19.2c-1.6-1.7-3.6-2-5.2-1.4 1.2 1.8 3.2 2.2 5.2 1.4z']
  };
  function ic(name) {
    if (!ICON[name]) return G.icon(name);
    var s = doc.createElementNS(SVGNS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('focusable', 'false');
    ICON[name].forEach(function (p) {
      var n;
      if (typeof p === 'string') { n = doc.createElementNS(SVGNS, 'path'); n.setAttribute('d', p); }
      else { n = doc.createElementNS(SVGNS, p[0]); for (var k in p[1]) n.setAttribute(k, p[1][k]); }
      s.appendChild(n);
    });
    return s;
  }
  // the words of the markup in index.html: data-w names the text, data-wl the accessible name
  function applyWords(root) {
    $$('[data-w]', root).forEach(function (n) { n.textContent = w(n.getAttribute('data-w')); });
    $$('[data-wl]', root).forEach(function (n) { n.setAttribute('aria-label', w(n.getAttribute('data-wl'))); });
  }

  /* ---------------------------------------------------------------- the bar */
  var bar = $('#topbar'), menuBtn = $('#tb-menu'), langBtn = $('#tb-lang'), bell = $('#tb-bell');
  if (!bar || !menuBtn || !langBtn || !bell || !newsView) return;
  // the globe shows only while the choice of language is offered (LANG_CHOOSER, above)
  langBtn.hidden = !LANG_CHOOSER;

  /* ---------------------------------------------------------------- the festival's mark */
  // The bar's mark is the theme's picture logo, the hero's file; it says nothing to a screen reader (alt="", hidden):
  // the home's heading carries the name. The home's hero shows the same logo large right under the bar, so while the
  // hero's logo is in sight the mark stands back (.tb-hero), and the first screen does not show the logo twice; it
  // comes back once the hero has scrolled away, and on every other view (a hidden view is out of sight). Without
  // IntersectionObserver the mark simply stays. If the picture cannot load, the theme's name stands in its place.
  var mark = $('#tb-mark'), markImg = mark ? $('img', mark) : null, heroMark = $('#hero-theme');
  function markAsWord() {
    var F = window.FESTIVAL, name = F && F.meta && F.meta.theme;
    if (!markImg || !markImg.parentNode || !name) return;
    markImg.parentNode.replaceChild(el('span', { class: 'tb-word', text: name }), markImg);
    markImg = null;
  }
  if (markImg) {
    if (markImg.complete && !markImg.naturalWidth) markAsWord();
    else markImg.addEventListener('error', markAsWord);
  }
  if (mark && heroMark && typeof window.IntersectionObserver === 'function') {
    // the first state at once, from the hero logo's box: the observer answers only after a frame has been drawn, and the
    // mark must not show in that frame beside the hero's logo (app.css keeps it hidden on the home until the bar is ready)
    var r0 = heroMark.getBoundingClientRect();
    bar.classList.toggle('tb-hero', r0.width > 0 && r0.bottom > 0 && r0.top < (window.innerHeight || doc.documentElement.clientHeight));
    new window.IntersectionObserver(function (entries) {
      bar.classList.toggle('tb-hero', entries[entries.length - 1].isIntersecting);
    }).observe(heroMark);
  }
  var dot = $('.tb-dot', bell);
  applyWords(bar);

  function histState() { try { return window.history.state; } catch (e) { return null; } }
  // Opens #news or #news-<id> (app.js routes the new address). The entry notes the address it came from, so that the
  // back arrows of the page can step back there.
  function navTo(name) {
    var from = location.hash || '#home';
    if (from === '#' + name) { syncNewsRoute(); return; }
    try { location.hash = '#' + name; } catch (e) { return; }
    try { window.history.replaceState({ tbNews: 1, from: from }, ''); } catch (e) { /* the back arrows then go by the tabs */ }
  }
  G.openNotice = function (id) {
    if (!/^[a-z0-9-]+$/.test(String(id))) return;
    closeChooser(false);
    // as from a card of the list, the notice's title takes the focus: the control that opened it (a banner of the home
    // tab, a button in a project's sheet) is no longer shown, and the focus would otherwise fall to the page itself
    NW.focus = 'title';
    navTo('news-' + id);
    if (location.hash !== '#news-' + id) NW.focus = null;
  };

  function syncBell() {
    var L = live(), n = L ? L.unseen() : 0;
    if (dot) dot.hidden = !n;
    bell.setAttribute('aria-label', w(n ? 'newsUnread' : 'news'));
    if (G.tab() === 'news') bell.setAttribute('aria-current', 'page'); else bell.removeAttribute('aria-current');
    if (drawerOpen) syncDrawerNews();
  }
  bell.addEventListener('click', function (e) {
    e.preventDefault();
    closeChooser(false);
    if (G.tab() === 'news' && location.hash === '#news') { scrollTop(newsView); return; }
    navTo('news');
  });
  function scrollTop(v) {
    if (!v) return;
    try { v.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); } catch (e) { v.scrollTop = 0; }
  }

  /* ---------------------------------------------------------------- the history entry of the menu */
  // The open menu has an entry of its own in the history (same address), so the back button closes it. When it is closed
  // on screen the entry is taken back, and what was chosen in it happens once that step back has arrived.
  var pushed = false, expectPop = 0, popWait = null;
  function pushEntry() {
    try { window.history.pushState({ tbMenu: 1 }, ''); pushed = true; } catch (e) { pushed = false; }
  }
  function runAll(fns) { fns.forEach(function (fn) { try { fn(); } catch (e) { window.setTimeout(function () { throw e; }, 0); } }); }
  function leaveEntry(then) {
    var fns = then ? [then] : [];
    if (!pushed) { runAll(fns); return; }
    pushed = false;
    var wt = { fns: fns, timer: 0 };
    popWait = wt;
    expectPop++;
    wt.timer = window.setTimeout(function () {
      // the step back did not arrive (a frame can refuse it): go on without it
      if (popWait !== wt) return;
      popWait = null;
      expectPop = Math.max(0, expectPop - 1);
      runAll(wt.fns);
    }, 600);
    try { window.history.back(); } catch (e) { window.clearTimeout(wt.timer); popWait = null; expectPop = Math.max(0, expectPop - 1); runAll(fns); }
  }
  window.addEventListener('popstate', function () {
    if (expectPop > 0) {
      expectPop--;
      var wt = popWait;
      popWait = null;
      // what comes next waits until the browser is done with the step back (it may move the focus to the element the
      // address names, such as the map)
      if (wt) { window.clearTimeout(wt.timer); later(function () { runAll(wt.fns); }); }
      return;
    }
    if (drawerOpen) { pushed = false; closeDrawer('menu', null, true); }
  });

  /* ---------------------------------------------------------------- the menu */
  var drawerLayer = null, drawer = null, drawerNav = null, drawerOpen = false, isAdmin = false;
  // the parts of ご案内 in the menu fold out under its item, with the arrow beside it; closed until opened
  var infoPartsOpen = false;
  function buildDrawer() {
    if (drawerLayer) return;
    var close = el('button', { type: 'button', class: 'dr-close', 'data-wl': 'close', 'data-key': 'close' }, ic('close'));
    close.addEventListener('click', function () { closeDrawer('menu'); });
    drawerNav = el('nav', { class: 'dr-nav', 'aria-labelledby': 'dr-title' });
    drawer = el('div', { class: 'drawer', id: 'drawer', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'dr-title', tabindex: '-1' }, [
      el('div', { class: 'dr-head' }, [el('h2', { class: 'dr-title', id: 'dr-title', 'data-w': 'menu' }), close]),
      drawerNav
    ]);
    var scrim = el('div', { class: 'dr-scrim' });
    scrim.addEventListener('click', function () { closeDrawer('menu'); });
    drawerLayer = el('div', { class: 'dr-layer', hidden: true }, [scrim, el('div', { class: 'dr-col' }, drawer)]);
    doc.body.appendChild(drawerLayer);
    drawer.addEventListener('keydown', drawerKeys);
    menuBtn.setAttribute('aria-controls', 'drawer');
  }
  // the parts of the ご案内 tab as it is drawn now (whatever it holds); このガイドについて has an item of its own
  function infoParts() {
    return $$('#info-body > section').filter(function (s) { return s.id !== 'panel-about' && !!$('h2', s); });
  }
  function goTab(tab) {
    if (G.tab() === tab && !(tab === 'news' && location.hash !== '#news')) {
      // the view that is open already: its sheet closes, or it goes back to its top (as on the tab bar)
      if (G.sheet()) G.closeSheet();
      else if (tab !== 'map') scrollTop($('#v-' + tab));
      return;
    }
    G.go(tab);
  }
  // a part of the ご案内 tab: it opens (the parts show their titles only until tapped), comes into view and its title
  // takes the focus (the title's button, else the heading), so that reading goes on from there
  function showPart(sec) {
    if (G.tab() !== 'info') G.go('info'); else if (G.sheet()) G.closeSheet();
    if (!sec || !doc.contains(sec)) return;
    if (sec.id && typeof G.openPanel === 'function') G.openPanel(sec.id);
    try { sec.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' }); } catch (e) { sec.scrollIntoView(true); }
    var h = $('h2 button', sec) || $('h2', sec);
    if (h) { if (h.tagName !== 'BUTTON' && !h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1'); focus(h); }
  }
  function renderDrawer() {
    var had = doc.activeElement && drawer.contains(doc.activeElement) ? doc.activeElement.getAttribute('data-key') : null;
    applyWords(drawer);
    var cur = G.tab(), nav = clear(drawerNav);
    function item(key, iconName, color, run, opts) {
      opts = opts || {};
      var n = opts.href ? el('a', { class: 'dr-item', href: opts.href, 'data-key': key }) : el('button', { type: 'button', class: 'dr-item', 'data-key': key });
      if (color) n.style.setProperty('--c', color);
      n.appendChild(ic(iconName));
      n.appendChild(el('span', { class: 'dr-label', text: opts.label || w(key) }));
      if (opts.current) n.setAttribute('aria-current', 'page');
      n.addEventListener('click', function (e) {
        e.preventDefault();
        closeDrawer(opts.moves ? 'none' : 'menu', run);
      });
      return el('li', null, n);
    }
    var parts = infoParts();
    nav.appendChild(el('ul', { class: 'dr-list' }, [
      item('home', 'home', 'var(--p-vermilion)', function () { goTab('home'); }, { href: '#home', current: cur === 'home' }),
      item('news', 'bell', 'var(--p-rose)', function () { goTab('news'); }, { href: '#news', current: cur === 'news' }),
      item('map', 'map', 'var(--p-cobalt)', function () { goTab('map'); }, { href: '#map', current: cur === 'map' }),
      item('list', 'grid', 'var(--p-viridian)', function () { goTab('list'); }, { href: '#list', current: cur === 'list' }),
      item('stage', 'clock', 'var(--p-orange)', function () { goTab('stage'); }, { href: '#stage', current: cur === 'stage' }),
      item('info', 'info', 'var(--p-violet)', function () { goTab('info'); }, { href: '#info', current: cur === 'info' })
    ]));
    // the parts of ご案内, under its item
    if (parts.length) {
      var sub = el('ul', { class: 'dr-sub', 'aria-label': w('infoParts') }, parts.map(function (sec, i) {
        var b = el('button', { type: 'button', class: 'dr-item dr-part', 'data-key': 'part-' + i }, el('span', { class: 'dr-label', lang: 'ja', text: $('h2', sec).textContent }));
        b.addEventListener('click', function () { closeDrawer('none', function () { showPart(sec); }); });
        return el('li', null, b);
      }));
      sub.id = 'dr-sub-info';
      sub.hidden = !infoPartsOpen;
      var tg = el('button', { type: 'button', class: 'dr-toggle', 'data-key': 'info-parts', 'aria-controls': 'dr-sub-info',
        'aria-expanded': infoPartsOpen ? 'true' : 'false', 'aria-label': w('infoParts') }, ic('next'));
      tg.addEventListener('click', function () {
        infoPartsOpen = !infoPartsOpen;
        sub.hidden = !infoPartsOpen;
        tg.setAttribute('aria-expanded', infoPartsOpen ? 'true' : 'false');
      });
      var host = $('li:last-child', nav.lastChild);
      host.classList.add('dr-has-sub');
      host.appendChild(tg);
      host.appendChild(sub);
    }
    // the item of the admin view, for the people who can edit the guide: right after the views, so that it shows without
    // a scroll of the menu on a phone
    if (isAdmin) nav.appendChild(el('ul', { class: 'dr-list dr-more' }, item('admin', 'tools', 'var(--ink-2)', function () { goTab('admin'); }, { href: '#admin', current: cur === 'admin' })));
    nav.appendChild(el('ul', { class: 'dr-list dr-more' }, [
      item('favs', 'star', 'var(--p-yellow)', function () { if (typeof G.showFavs === 'function') G.showFavs(); else goTab('list'); }),
      LANG_CHOOSER ? item('lang', 'globe', 'var(--p-turquoise)', function () { openChooser(menuBtn); }, { moves: true }) : null,
      starryItem(),
      sunflowerItem(),
      item('about', 'doc', 'var(--ink-2)', function () { showPart($('#panel-about')); }, { moves: true })
    ]));
    syncDrawerNews();
    if (had) focus($('[data-key="' + had + '"]', drawer));
  }
  // 星月夜モード: a switch (role switch, its state in aria-checked) that turns the starry look on or off at once and
  // keeps the menu open, so that the change is seen behind it; the choice is kept on the phone (starry.js). In the
  // 星月夜版, which is always starry, the item is a link to the main version (通常版で見る) instead. A copy without the
  // mode (G.starry missing: the main version's single file) has neither.
  function starryItem() {
    var S = G.starry;
    if (!S) return null;
    if (S.edition) {
      var a = el('a', { class: 'dr-item', href: encodeURI(S.main), 'data-key': 'starryMain' }, [ic('palette'), el('span', { class: 'dr-label', text: w('starryMain') })]);
      a.style.setProperty('--c', 'var(--p-vermilion)');
      return el('li', null, a);
    }
    var b = el('button', { type: 'button', class: 'dr-item dr-switch', role: 'switch', 'aria-checked': S.on() ? 'true' : 'false', 'data-key': 'starry' }, [
      ic('moon'),
      el('span', { class: 'dr-label', text: w('starry') }),
      el('span', { class: 'dr-toggle', 'aria-hidden': 'true' }, el('span', { class: 'dr-knob' }))
    ]);
    b.style.setProperty('--c', 'var(--p-yellow)');
    b.addEventListener('click', function () {
      S.set(!S.on());
      b.setAttribute('aria-checked', S.on() ? 'true' : 'false');
    });
    return el('li', null, b);
  }
  if (G.starry && !G.starry.edition) G.starry.onChange(function () {
    var b = drawer ? $('.dr-switch[data-key="starry"]', drawer) : null;
    if (b) b.setAttribute('aria-checked', G.starry.on() ? 'true' : 'false');
  });
  // ひまわりモード (a prototype): the same switch for the sunflower mode (sunflower.js); the two modes exclude each other
  function sunflowerItem() {
    var S = G.sunflower;
    if (!S || (G.starry && G.starry.edition)) return null;
    var b = el('button', { type: 'button', class: 'dr-item dr-switch', role: 'switch', 'aria-checked': S.on() ? 'true' : 'false', 'data-key': 'sunflower' }, [
      ic('sunflower'),
      el('span', { class: 'dr-label', text: w('sunflower') }),
      el('span', { class: 'dr-toggle', 'aria-hidden': 'true' }, el('span', { class: 'dr-knob' }))
    ]);
    b.style.setProperty('--c', 'var(--p-orange)');
    b.addEventListener('click', function () {
      S.set(!S.on());
      b.setAttribute('aria-checked', S.on() ? 'true' : 'false');
    });
    return el('li', null, b);
  }
  function syncSwitches() {
    if (!drawer) return;
    var a = $('.dr-switch[data-key="starry"]', drawer), b = $('.dr-switch[data-key="sunflower"]', drawer);
    if (a && G.starry) a.setAttribute('aria-checked', G.starry.on() ? 'true' : 'false');
    if (b && G.sunflower) b.setAttribute('aria-checked', G.sunflower.on() ? 'true' : 'false');
  }
  if (G.sunflower) G.sunflower.onChange(syncSwitches);
  if (G.starry && !G.starry.edition) G.starry.onChange(syncSwitches);
  // the お知らせ item carries the mark of the bell
  function syncDrawerNews() {
    var n = drawer ? $('.dr-item[data-key="news"]', drawer) : null, L = live(), k = L ? L.unseen() : 0;
    if (!n) return;
    var m = $('.dr-new', n);
    if (k && !m) n.appendChild(el('span', { class: 'dr-new' }, el('span', { class: 'vh', text: '（' + w('unread') + '）' })));
    if (!k && m) m.parentNode.removeChild(m);
  }
  function setInert(on) {
    var app = $('#app');
    if (!app) return;
    if (on) app.setAttribute('inert', ''); else app.removeAttribute('inert');
  }
  function openDrawer() {
    if (drawerOpen) return;
    buildDrawer();
    closeChooser(false);
    renderDrawer();
    drawerOpen = true;
    drawerLayer.hidden = false;
    setInert(true);
    menuBtn.setAttribute('aria-expanded', 'true');
    pushEntry();
    focus($('.dr-item[aria-current]', drawer) || $('.dr-item', drawer) || drawer);
  }
  // focusTo: 'menu' (back to the menu button) or 'none' (what was chosen moves the focus itself)
  function closeDrawer(focusTo, then, fromHistory) {
    if (!drawerOpen) { if (then) then(); return; }
    drawerOpen = false;
    drawerLayer.hidden = true;
    setInert(false);
    menuBtn.setAttribute('aria-expanded', 'false');
    // the focus goes back to the menu button at once, and again once the step back through the history and what was
    // chosen are over (either can move it: to the map the address names, or nowhere)
    var after = function () { if (then) then(); if (focusTo !== 'none' && !drawerOpen) focus(menuBtn); };
    if (focusTo !== 'none') focus(menuBtn);
    if (fromHistory) { later(after); return; }
    leaveEntry(after);
  }
  function focusables(root) {
    return $$('a[href], button:not([disabled])', root).filter(function (n) { return n.getClientRects().length > 0; });
  }
  function drawerKeys(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeDrawer('menu'); return; }
    var f = focusables(drawer), i = f.indexOf(doc.activeElement);
    if (e.key === 'Tab' && f.length) {
      // the focus goes round inside the menu
      if (e.shiftKey && i <= 0) { e.preventDefault(); focus(f[f.length - 1]); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); focus(f[0]); }
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      var items = f.filter(function (n) { return n.classList.contains('dr-item'); }), j = items.indexOf(doc.activeElement);
      if (j < 0) return;
      e.preventDefault();
      focus(items[(j + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]);
    }
  }
  // for browsers without inert: the focus may not leave the open menu
  doc.addEventListener('focusin', function (e) {
    if (drawerOpen && drawer && !drawer.contains(e.target)) focus($('.dr-item', drawer) || drawer);
  });
  // any other move through the history (a link, a typed address) closes the menu too
  window.addEventListener('hashchange', function () { if (drawerOpen) { pushed = false; closeDrawer('none', null, true); } });
  menuBtn.addEventListener('click', function () { if (drawerOpen) closeDrawer('menu'); else openDrawer(); });

  /* ---------------------------------------------------------------- the language chooser */
  var chooser = null, chooserOpen = false, chooserBack = null;
  function buildChooser() {
    if (chooser) return;
    var menu = el('div', { class: 'lang-menu', id: 'lang-menu', role: 'menu', 'data-wl': 'lang' }, LANGS.map(function (code) {
      var b = el('button', { type: 'button', class: 'lang-item', role: 'menuitemradio', 'aria-checked': 'false', tabindex: '-1', lang: code, 'data-code': code }, [ic('check'), el('span', { text: LANG_NAME[code] })]);
      b.addEventListener('click', function () { setLang(code); closeChooser(true); });
      return b;
    }));
    chooser = el('div', { class: 'lang-pop', hidden: true }, [el('p', { class: 'lang-h', 'aria-hidden': 'true', 'data-w': 'lang' }), menu]);
    applyWords(chooser);
    langBtn.parentNode.insertBefore(chooser, langBtn.nextSibling);
    chooser.addEventListener('keydown', chooserKeys);
    langBtn.setAttribute('aria-controls', 'lang-menu');
  }
  function syncChooser() {
    if (!chooser) return;
    $$('.lang-item', chooser).forEach(function (b) { b.setAttribute('aria-checked', b.getAttribute('data-code') === lang ? 'true' : 'false'); });
  }
  // back: where the focus goes when it closes (the globe, or the menu button when it was opened from the menu)
  function openChooser(back) {
    buildChooser();
    syncChooser();
    chooser.hidden = false;
    chooserOpen = true;
    chooserBack = back || langBtn;
    langBtn.setAttribute('aria-expanded', 'true');
    focus($('.lang-item[aria-checked="true"]', chooser));
  }
  function closeChooser(restore) {
    if (!chooserOpen) return;
    chooserOpen = false;
    chooser.hidden = true;
    langBtn.setAttribute('aria-expanded', 'false');
    if (restore) focus(chooserBack || langBtn);
    chooserBack = null;
  }
  function chooserKeys(e) {
    var items = $$('.lang-item', chooser), i = items.indexOf(doc.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); focus(items[(Math.max(i, 0) + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]); }
    else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); focus(items[e.key === 'Home' ? 0 : items.length - 1]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeChooser(true); }
    else if (e.key === 'Tab') closeChooser(false);
  }
  langBtn.addEventListener('click', function () { if (chooserOpen) closeChooser(true); else openChooser(langBtn); });
  langBtn.addEventListener('keydown', function (e) {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !chooserOpen) { e.preventDefault(); openChooser(langBtn); }
  });
  // a tap anywhere else, or the focus moving elsewhere, closes it
  doc.addEventListener('pointerdown', function (e) {
    if (chooserOpen && !chooser.contains(e.target) && !langBtn.contains(e.target)) closeChooser(false);
  }, true);
  doc.addEventListener('focusin', function (e) {
    if (chooserOpen && !chooser.contains(e.target) && e.target !== langBtn) closeChooser(false);
  });

  /* ---------------------------------------------------------------- the notifications page */
  var SEGS = ['important', 'project', 'foryou'], SEG_WORD = { important: 'important', project: 'project', foryou: 'forYou' };
  // seg: the kind shown. fresh: the notices this visitor had not seen when the page showed them (marked 新着). segNew:
  // kinds with fresh notices not looked at yet. shown: 'list' or the id of the notice drawn. waitSeen: the page opened
  // before the notices had come in. listY: where the list was scrolled to when a notice was opened from it.
  var NW = { seg: 'important', fresh: {}, segNew: {}, shown: null, prevTab: 'home', focus: null, waitSeen: false, listY: null };
  var newsBox = el('div', { class: 'nw-box' }), newsLive = el('p', { class: 'vh', role: 'status', 'aria-live': 'polite' });
  clear(newsView);
  newsView.appendChild(newsBox);
  newsView.appendChild(newsLive);

  function dayWords(dayId) {
    var d = G.dayById(dayId);
    if (!d) return '';
    if (lang !== 'en') return d.label + '（' + d.dow + '）';
    var t = new Date(d.date + 'T12:00:00');
    return (isNaN(t.getTime()) ? '' : DOW_EN[t.getDay()] + ' ') + d.label;
  }
  function timeWords(iso) { var L = live(); return L ? L.timeText(iso) : ''; }
  // a live change of a favourite in words: live.js has them in Japanese; the English ones are made here
  function updateWords(u) {
    var L = live();
    if (lang !== 'en' || !L) return u.text;
    if (u.kind === 'status') {
      var st = L.status(u.pid);
      return st && STATE_EN[st.state] ? STATE_EN[st.state].replace('{n}', String(st.wait)) : u.text;
    }
    var sg = L.stage(u.key);
    if (!sg) return u.text;
    if (sg.state === 'cancelled') return dayWords(sg.day) + ': the ' + sg.start + ' performance is cancelled';
    var m = G.toMin(sg.start) + sg.delay, hm = Math.floor(m / 60) + ':' + (m % 60 < 10 ? '0' : '') + (m % 60);
    return dayWords(sg.day) + ': starts about ' + hm + ' instead of ' + sg.start + ' (' + sg.delay + ' min late)';
  }
  function excerpt(s) {
    var t = String(s || '').replace(/\s+/g, ' ').trim();
    return t.length > 80 ? t.slice(0, 80) + '…' : t;
  }
  function isFavNotice(n, favs) {
    for (var i = 0; i < n.projects.length; i++) if (favs.indexOf(n.projects[i]) >= 0) return true;
    return false;
  }
  function itemsFor(seg) {
    var L = live(), out = [];
    if (!L) return out;
    if (seg === 'foryou') {
      var favs = G.favIds();
      if (!favs.length) return out;
      L.news().forEach(function (n) { if (isFavNotice(n, favs)) out.push({ n: n, at: n.at }); });
      L.updatesFor(favs).forEach(function (u) { out.push({ u: u, at: u.at }); });
      out.sort(function (a, b) { return Date.parse(b.at) - Date.parse(a.at); });
      return out;
    }
    return L.news({ category: seg }).map(function (n) { return { n: n, at: n.at }; });
  }
  function kindTag(n, code) { return el('span', { class: 'tag nw-kind', text: w(n.category === 'important' ? 'important' : 'project', null, code) }); }
  // The card of a notice. code: its language (the one chosen when not given). look: a picture of the card for the admin
  // view's preview (GUIDE.noticeLook), which cannot be used: no button, no address, no mark of what is new.
  function noticeCard(n, withKind, code, look) {
    var c = code || lang, en = c === 'en', title = en && n.title_en ? n.title_en : n.title, body = en && n.body_en ? n.body_en : n.body;
    var jaOnly = en && !n.title_en, tags = [];
    if (withKind) tags.push(kindTag(n, c));
    if (!look && NW.fresh[n.id]) tags.push(el('span', { class: 'tag nw-new', text: w('isNew') }));
    if (jaOnly) tags.push(el('span', { class: 'tag nw-ja', text: w('jaOnly', null, c) }));
    var cls = 'nw-card ' + (n.category === 'important' ? 'nw-imp' : 'nw-prj');
    var b = el(look ? 'div' : 'button', look ? { class: cls } : { type: 'button', class: cls, 'data-nid': n.id }, [
      el('span', { class: 'nw-bar', 'aria-hidden': 'true' }),
      el('span', { class: 'nw-main' }, [
        tags.length ? el('span', { class: 'nw-tags' }, tags) : null,
        el('span', { class: 'nw-title', lang: jaOnly ? 'ja' : null, text: title }),
        body ? el('span', { class: 'nw-ex', lang: en && !n.body_en ? 'ja' : null, text: excerpt(body) }) : null,
        el('span', { class: 'nw-when' }, [G.icon('clock'), el('span', { text: timeWords(n.at) })])
      ]),
      ic('next')
    ]);
    if (look) return b;
    b.addEventListener('click', function () { NW.focus = 'title'; navTo('news-' + n.id); });
    return el('li', null, b);
  }
  // One notice in full: the page's article, or with look a picture of it for the admin view's preview (no ids, no
  // headings; the projects it names by their names, where the page shows their cards).
  function noticeFull(n, code, look) {
    var c = code || lang, en = c === 'en', title = en && n.title_en ? n.title_en : n.title, body = en && n.body_en ? n.body_en : n.body;
    var jaTitle = en && !n.title_en, jaBody = en && !!n.body && !n.body_en, L = live();
    var rel = n.projects.map(function (pid) { return G.projById[pid]; }).filter(Boolean), relBox = null;
    if (rel.length && look) {
      relBox = el('div', { class: 'nw-rel' }, [
        el('p', { class: 'nw-rel-h', text: w('related', null, c) }),
        el('ul', { class: 'nw-relnames' }, rel.map(function (p) {
          // the title as the festival staff corrected it, if they did
          var ed = L ? L.edit(p.id) : null, t = ed && ed.title ? ed.title : p.title;
          return el('li', { lang: en ? 'ja' : null, text: p.org && p.org !== t ? p.org + ' ' + t : t });
        }))
      ]);
    } else if (rel.length) {
      relBox = el('section', { class: 'nw-rel', 'aria-labelledby': 'nw-rel-h' }, [
        el('h2', { class: 'nw-rel-h', id: 'nw-rel-h', text: w('related') }),
        el('div', { class: 'cards' }, rel.map(function (p) { return G.projectCard(p); }))
      ]);
    }
    return el(look ? 'div' : 'article', { class: 'nw-detail ' + (n.category === 'important' ? 'nw-imp' : 'nw-prj'), 'aria-labelledby': look ? null : 'nw-dtitle' }, [
      el('div', { class: 'nw-dhead' }, [
        el('span', { class: 'nw-bar', 'aria-hidden': 'true' }),
        el('div', { class: 'nw-dmain' }, [
          el('p', { class: 'nw-tags' }, kindTag(n, c)),
          look ? el('p', { class: 'nw-dtitle', lang: jaTitle ? 'ja' : null, text: title })
            : el('h1', { class: 'nw-dtitle', id: 'nw-dtitle', tabindex: '-1', lang: jaTitle ? 'ja' : null, text: title }),
          el('p', { class: 'nw-when' }, [G.icon('clock'), el('time', { datetime: n.at, text: timeWords(n.at) })])
        ])
      ]),
      jaTitle || jaBody ? el('p', { class: 'nw-note', text: w('jaOnlyNote', null, c) }) : null,
      body ? el('div', { class: 'nw-dbody', lang: jaBody ? 'ja' : null, text: body }) : null,
      relBox
    ]);
  }
  // How a notice will look to visitors, for the preview of the admin view (admin.js): its card (with its kind, as in
  // あなたへ) and the notice in full, in the language given, drawn by the code of this page.
  // n: { title, body, category, projects, title_en, body_en, at }
  G.noticeLook = function (n, code) {
    var c = LANGS.indexOf(code) >= 0 ? code : lang;
    var v = { id: '', title: String(n.title || ''), body: String(n.body || ''), category: n.category === 'important' ? 'important' : 'project',
      projects: Array.isArray(n.projects) ? n.projects.slice() : [], title_en: String(n.title_en || ''), body_en: String(n.body_en || ''),
      at: n.at || new Date().toISOString() };
    return { card: noticeCard(v, true, c, true), full: noticeFull(v, c, true) };
  };
  function updateCard(u) {
    var p = G.projById[u.pid], L = live();
    if (!p) return null;
    // the title as the festival staff corrected it, if they did
    var ed = L ? L.edit(u.pid) : null, title = ed && ed.title ? ed.title : p.title;
    var words = updateWords(u);
    var b = el('button', { type: 'button', class: 'nw-card nw-upd', 'data-ukey': u.kind + ':' + u.key }, [
      el('span', { class: 'nw-bar', 'aria-hidden': 'true' }),
      el('span', { class: 'nw-main' }, [
        el('span', { class: 'nw-tags' }, el('span', { class: 'tag nw-kind', text: w(u.kind === 'stage' ? 'stageKind' : 'status') })),
        el('span', { class: 'nw-title', lang: 'ja', text: p.org !== title ? p.org + ' ' + title : title }),
        el('span', { class: 'nw-ex nw-st', lang: words === u.text ? 'ja' : null, text: words }),
        u.note ? el('span', { class: 'nw-ex', lang: 'ja', text: excerpt(u.note) }) : null,
        el('span', { class: 'nw-when' }, [G.icon('clock'), el('span', { text: w('updated', { t: timeWords(u.at) }) })])
      ]),
      ic('next')
    ]);
    b.addEventListener('click', function () { G.openProject(u.pid, b); });
    return el('li', null, b);
  }
  // the state of the data a kind of the page shows: the notices (あなたへ: the live changes of the projects too)
  function healthOf(seg) { var L = live(); return !L ? 'off' : L.health(seg === 'foryou' ? ['news', 'status', 'stage'] : 'news'); }
  // the words for no live data: outside the viewer (no window.claude) the page can say how the notices are seen;
  // inside it, it can only say what may be the cause
  function offWord() { return window.claude && typeof window.claude.use === 'function' ? 'noStore' : 'unavailable'; }
  function listBody() {
    var L = live(), h = healthOf(NW.seg), items = itemsFor(NW.seg), box = el('div', { class: 'nw-body' });
    if (h === 'slow' || h === 'stale') box.appendChild(el('p', { class: 'nw-note', text: w(h) }));
    if (items.length) {
      box.appendChild(el('ul', { class: 'nw-cards' }, items.map(function (it) { return it.n ? noticeCard(it.n, NW.seg === 'foryou') : updateCard(it.u); })));
    } else if (h === 'loading') {
      box.appendChild(el('p', { class: 'empty nw-empty', text: w('loading') }));
    } else if (!L || h === 'off' || h === 'stopped') {
      box.appendChild(el('p', { class: 'empty nw-empty', text: w(h === 'stopped' ? 'stopped' : offWord()) }));
    } else if (NW.seg === 'foryou' && !G.favIds().length) {
      var find = el('button', { type: 'button', class: 'btn', text: w('findProjects') });
      find.addEventListener('click', function () { G.go('list'); });
      box.appendChild(el('div', { class: 'empty nw-empty' }, [el('p', { text: w('noFavs') }), find]));
    } else if (h !== 'slow') {
      // (while nothing has come, the note above is all there is to say: "there are none" is not known)
      var none = NW.seg === 'foryou' ? 'noneForYou' : NW.seg === 'important' ? 'noneImportant' : 'noneProject';
      box.appendChild(el('p', { class: 'empty nw-empty', text: w(none) }));
    }
    if (NW.seg === 'foryou') box.appendChild(el('p', { class: 'footnote', text: w('forYouNote') }));
    return box;
  }
  function backButton(label, withText, run) {
    var b = el('button', { type: 'button', class: 'nw-back' + (withText ? ' with-text' : ''), 'aria-label': withText ? null : label }, [ic('back'), withText ? el('span', { text: label }) : null]);
    b.addEventListener('click', run);
    return b;
  }
  // the control that had the focus before the page was drawn again: the same one gets it back
  function focusKey(n) {
    if (!n || !newsBox.contains(n)) return null;
    var c = n.closest ? n.closest('[data-nid],[data-ukey],[data-seg],.star[data-id],.cvisit[data-id]') : null;
    if (c) {
      var a = ['data-nid', 'data-ukey', 'data-seg', 'data-id'].filter(function (k) { return c.hasAttribute(k); })[0];
      return (c.classList.contains('star') ? '.star' : c.classList.contains('cvisit') ? '.cvisit' : '') + '[' + a + '="' + c.getAttribute(a) + '"]';
    }
    // the card of a project a notice names (the sheet it opened gives the focus back to it)
    var card = n.classList.contains('card-main') && n.closest ? n.closest('.card[data-pid]') : null;
    if (card) return '.card[data-pid="' + card.getAttribute('data-pid') + '"] .card-main';
    if (n.classList.contains('nw-back')) return '.nw-back';
    if (n.id) return '#' + n.id;
    return null;
  }
  function restoreFocus(key) { if (key) focus($(key, newsBox)); }
  // draws the page again in place: the scroll position and the focus stay
  function paint(kids, key) {
    var y = newsView.scrollTop;
    clear(newsBox);
    newsBox.appendChild(el('div', { class: 'view-pad nw-pad' }, kids));
    newsView.scrollTop = y;
    restoreFocus(key);
  }
  function drawList() {
    var key = focusKey(doc.activeElement), wasList = NW.shown === 'list';
    var seg = el('div', { class: 'seg nw-seg', role: 'group', 'aria-label': w('kinds') }, SEGS.map(function (s) {
      var on = NW.seg === s;
      var b = el('button', { type: 'button', 'aria-pressed': on ? 'true' : 'false', 'data-seg': s }, [
        el('span', { text: w(SEG_WORD[s]) }),
        NW.segNew[s] && !on ? el('span', { class: 'nw-segnew' }, el('span', { class: 'vh', text: '（' + w('hasNew') + '）' })) : null
      ]);
      b.addEventListener('click', function () {
        if (NW.seg === s) return;
        NW.seg = s;
        NW.segNew[s] = false;
        drawList();
      });
      return b;
    }));
    paint([
      el('div', { class: 'nw-top' }, [
        backButton(w('back'), false, listBack),
        el('h1', { class: 'nw-h', id: 'nw-title', tabindex: '-1', text: w('news') })
      ]),
      seg,
      listBody()
    ], key);
    if (!wasList) { newsView.scrollTop = NW.listY || 0; NW.listY = null; }
    NW.shown = 'list';
    var to = NW.focus;
    NW.focus = null;
    if (to && to.id) restoreFocus('[data-nid="' + to.id + '"]');
  }
  function drawNotice(id) {
    var key = NW.shown === id ? focusKey(doc.activeElement) : null;
    var L = live(), n = L ? L.notice(id) : null, h = L ? L.health() : 'off';
    if (n && n.hidden) n = null;
    var kids = [el('div', { class: 'nw-top' }, backButton(w('toList'), true, detailBack))];
    if (!n) {
      kids.push(el('h1', { class: 'nw-h', id: 'nw-dtitle', tabindex: '-1', text: w('news') }));
      kids.push(el('p', { class: 'empty nw-empty', text: w(h === 'loading' ? 'loading' : h === 'slow' ? 'slow' : h === 'off' ? offWord() : h === 'stopped' ? 'stopped' : 'notFound') }));
    } else {
      kids.push(noticeFull(n));
    }
    var first = NW.shown !== id;
    if (NW.shown === 'list') NW.listY = newsView.scrollTop;
    paint(kids, key);
    NW.shown = id;
    if (first) newsView.scrollTop = 0;
    if (NW.focus === 'title') { NW.focus = null; focus($('#nw-dtitle', newsBox)); }
  }
  function syncNewsRoute() {
    if (G.tab() !== 'news') return;
    var hs = location.hash || '', m = /^#news-([a-z0-9-]+)$/.exec(hs);
    if (m) {
      if (NW.shown !== m[1]) drawNotice(m[1]);
      // the notice stood under a project's sheet that has just closed to open it: it is shown from its top, as when it is
      // opened from elsewhere, and its title gets the focus
      else if (NW.focus === 'title') { NW.focus = null; newsView.scrollTop = 0; focus($('#nw-dtitle', newsBox)); }
      return;
    }
    // any other address (a project opened from the page: its sheet stands over it) leaves the page as it is
    if (hs !== '#news') return;
    if (NW.shown === 'list') return;
    // back from a notice: its card takes the focus again
    if (NW.shown && !NW.focus) NW.focus = { id: NW.shown };
    var L = NW.waitSeen ? null : live();
    // what arrived while a notice was open is new too
    if (L) noteFresh();
    drawList();
    if (L) L.markSeen();
  }
  var newsLater = false;
  function redrawNews() {
    if (G.tab() !== 'news') return;
    // a sheet stands over the page (a project opened from it): the page is drawn once it closes, so that the control
    // that opened the sheet is still there to take the focus back
    if (G.sheet()) { newsLater = true; return; }
    newsLater = false;
    if (NW.shown === 'list') drawList(); else if (NW.shown) drawNotice(NW.shown);
  }
  var sheetNode = $('#sheet');
  if (sheetNode && typeof window.MutationObserver === 'function') {
    new window.MutationObserver(function () { if (newsLater && !G.sheet()) later(redrawNews); }).observe(sheetNode, { attributes: true, attributeFilter: ['hidden'] });
  }
  // have the notices come in? (until then, what is new cannot be told)
  function newsIn() { var L = live(), h = healthOf('news'); return !L || h !== 'loading' && h !== 'slow' || L.news().length > 0; }
  // the notices this visitor has not seen (new since the last visit, or arrived since the page opened) are marked as new
  // for this visit; the kinds they belong to get a dot while they are not shown. Returns how many there are.
  function noteFresh() {
    var L = live();
    if (!L) return 0;
    var favs = G.favIds(), fresh = L.unseenNews();
    fresh.forEach(function (n) {
      NW.fresh[n.id] = true;
      if (NW.seg !== n.category) NW.segNew[n.category] = true;
      if (NW.seg !== 'foryou' && isFavNotice(n, favs)) NW.segNew.foryou = true;
    });
    return fresh.length;
  }
  // then every notice counts as seen
  function takeFresh() {
    var L = live();
    NW.waitSeen = false;
    if (!L) return;
    noteFresh();
    L.markSeen();
  }
  function enterNews() {
    var L = live();
    NW.fresh = {};
    NW.segNew = {};
    NW.shown = null;
    NW.listY = null;
    NW.waitSeen = !newsIn();
    // the page opens on the kind that has something new, else on the one chosen last
    if (L && !NW.waitSeen) {
      var fresh = L.unseenNews();
      if (fresh.some(function (n) { return n.category === 'important'; })) NW.seg = 'important';
      else if (fresh.length && NW.seg !== 'foryou') NW.seg = 'project';
      takeFresh();
    }
    newsView.setAttribute('lang', lang);
    syncNewsRoute();
  }
  function listBack() {
    var st = histState();
    if (st && st.tbNews && st.from && st.from.indexOf('#news') !== 0) { window.history.back(); return; }
    G.go(NW.prevTab && NW.prevTab !== 'news' ? NW.prevTab : 'home');
  }
  function detailBack() {
    var st = histState();
    if (st && st.tbNews && st.from === '#news') { window.history.back(); return; }
    // the notice was opened from elsewhere (the home tab, a project, a link): the list takes its place in the history
    var from = st && st.tbNews ? st.from : null;
    try { location.replace('#news'); } catch (e) { location.hash = '#news'; }
    try { window.history.replaceState({ tbNews: 1, from: from }, ''); } catch (e) { /* the back arrow then goes by the tabs */ }
  }
  window.addEventListener('hashchange', syncNewsRoute);
  var lastTab = G.tab();
  G.onTab(function (tab) {
    if (tab === 'news' && lastTab !== 'news') { NW.prevTab = lastTab || 'home'; enterNews(); }
    if (tab !== 'news') NW.shown = null;
    lastTab = tab;
    closeChooser(false);
    syncBell();
  });
  if (typeof G.onFav === 'function') G.onFav(function () { if (G.tab() === 'news' && NW.shown === 'list' && NW.seg === 'foryou') drawList(); });

  /* ---------------------------------------------------------------- live changes */
  var L0 = live();
  if (L0) {
    L0.on(function (ev) {
      if (ev.type === 'news' || ev.type === 'seen' || ev.type === 'health') syncBell();
      if (['news', 'status', 'stage', 'edits', 'health'].indexOf(ev.type) < 0) return;
      // the page is drawn again once this round of changes is over (never from inside the listener)
      later(function () {
        if (G.tab() !== 'news') return;
        if (NW.waitSeen) {
          if (!newsIn()) { redrawNews(); return; }
          // the notices have come in after the page opened
          var fresh = L0.unseenNews();
          if (NW.shown === 'list' && fresh.some(function (n) { return n.category === 'important'; })) NW.seg = 'important';
          takeFresh();
          NW.segNew[NW.seg] = false;
          redrawNews();
          return;
        }
        // a notice that arrives while the page is open (or one saved again) is new; seen at once if the list is in view
        var arrived = noteFresh();
        redrawNews();
        if (arrived && NW.shown === 'list') {
          newsLive.textContent = '';
          later(function () { newsLive.textContent = w('arrived'); });
          L0.markSeen();
        }
      });
    });
    // the item of the admin view, for the people who can edit the guide
    L0.isAdmin().then(function (yes) {
      isAdmin = yes === true;
      if (drawerOpen) renderDrawer();
    }, function () { /* not an admin */ });
  }

  /* ---------------------------------------------------------------- the words, again */
  function redrawWords() {
    applyWords(bar);
    syncBell();
    if (drawer) { applyWords(drawer); if (drawerOpen) renderDrawer(); }
    if (chooser) applyWords(chooser);
    syncChooser();
    redrawNews();
  }

  syncBell();
  if (G.tab() === 'news') { NW.prevTab = 'home'; enterNews(); }
  // the buttons of the bar work from now on: they show (app.css hides them until then)
  bar.classList.add('tb-ready');
})();
