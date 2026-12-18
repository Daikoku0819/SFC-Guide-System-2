/* 文化祭ガイド Canvas 運営システム: 土台（設定・時計・期間・知らせ・部品の登録）。 */
/*
  window.OPS. Loaded first of the ops files (after ../data/*.js, ../members-crypto.js, vendor/* and ops-config.js).
  ES5 syntax only; Promise and the browser's own features are used as in the guide's files.

  OPS.config                 { trial, backend, guide, self, site } (ops-config.js, cleaned)
  OPS.util                   isObj, own, clone, merge (the store's update(): nested objects merge, the rest replaces),
                             contains(a, part), pad2, rid(prefix, n), nfkc, bytes(o), sameJson(a, b)
  OPS.clock                  now()  the only source of "now" (never Date.now() in the screens): the real clock, moved by
                                    the trial's date switch (set) and replaced in tests (window.__OPS_TEST.now: ms or fn)
                             real(), sim() (true while the trial's switch is on), set({ mode, off, t }), state()
                             Japan time, by adding 9 hours (no Intl, no device time zone):
                             parts(ms), ymd(ms), hm(ms), at(ymd, hm), addDays(ymd, n), dow(ymd), ymdOk(s), hmOk(s),
                             minutes(hm), dayText(ymd) '11/12（木）', timeText(ms) '15:32', stampText(ms)
  OPS.cfg()                  the settings (opcfg/main over the defaults); OPS.setCfg(raw) by the shell's watch
  OPS.phase                  of(ymd) 'prep'|'d0'|'d1'|'d2'|'f1'|'f2'|'cl'|'out', now(), today(), word(phase),
                             feat(name, phase) (work, tool, lock, equip, req, shift, hq, board), days() [{ id, ymd, word }],
                             window(ms) { open, from, to } (the hours of 追加申請), KEYS, FEATS
  OPS.on(type, fn) -> off()  'tick' (the minute changed), 'phase' (the day or its phase changed), 'cfg', 'clock' (the
                             trial moved the clock), 'me' (login, logout, the member's record changed), 'status' (the
                             store's health), 'route'
  OPS.emit(type, data)
  OPS.register(mod)          a part of the system gives its screens here (see README.md 「部品の登録」)
  OPS.mods, OPS.mod(id), OPS.views() [{ id, mod, feat, title, show, mount }]
  OPS.load(src)              Promise: one of this folder's scripts, loaded once (OPS.config.self + src)
  OPS.loadSite(src)          Promise: a script of the guide's folder (OPS.config.site + src)
  OPS.loadCss(href, site)    Promise: a stylesheet (this folder's, or the guide's folder's with site === true)
*/
(function () {
  'use strict';
  if (window.OPS) return;
  var doc = document;

  /* ---------------------------------------------------------------- the settings of the place */
  var RAW = window.OPS_CONFIG || {};
  function pathOf(v, d) { return typeof v === 'string' && /^(?:[A-Za-z0-9_.-]+\/)*$/.test(v) ? v : d; }
  var config = {
    trial: RAW.trial === true,
    backend: /^(?:auto|db|local|http)$/.test(String(RAW.backend)) ? RAW.backend : 'auto',
    guide: typeof RAW.guide === 'string' && /^(?:\.\.\/|[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.html$/.test(RAW.guide) ? RAW.guide : null,
    self: pathOf(RAW.self, ''),
    site: typeof RAW.site === 'string' && /^(?:\.\.\/)?(?:[A-Za-z0-9_.-]+\/)*$/.test(RAW.site) ? RAW.site : '../'
  };

  /* ---------------------------------------------------------------- small helpers */
  function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function clone(o) { return o === undefined ? undefined : JSON.parse(JSON.stringify(o)); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function nfkc(s) { s = String(s == null ? '' : s); return typeof s.normalize === 'function' ? s.normalize('NFKC') : s; }
  // the store's update(): nested objects merge, anything else (arrays too) replaces the field
  function merge(a, b) {
    var out = isObj(a) ? clone(a) : {};
    for (var k in b) if (own(b, k)) out[k] = isObj(b[k]) && isObj(out[k]) ? merge(out[k], b[k]) : clone(b[k]);
    return out;
  }
  // every field of part is in a with the same value (objects: field by field)
  function contains(a, part) {
    if (!isObj(part)) return JSON.stringify(a) === JSON.stringify(part);
    if (!isObj(a)) return false;
    for (var k in part) if (own(part, k) && !contains(a[k], part[k])) return false;
    return true;
  }
  function sameJson(a, b) { return JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b); }
  function bytes(o) { try { return unescape(encodeURIComponent(JSON.stringify(o))).length; } catch (e) { return Infinity; } }
  var ID_CH = 'abcdefghijklmnopqrstuvwxyz0123456789';
  // an id made on this device: prefix + n of a-z 0-9 (no serial numbers: two devices would make the same one)
  function rid(prefix, n) {
    n = n || 12;
    var s = String(prefix || ''), i, a = null;
    try { if (window.crypto && window.crypto.getRandomValues) { a = new Uint8Array(n * 2); window.crypto.getRandomValues(a); } } catch (e) { a = null; }
    if (a) { for (i = 0; i < a.length && s.length < String(prefix || '').length + n; i++) if (a[i] < 252) s += ID_CH.charAt(a[i] % 36); }
    while (s.length < String(prefix || '').length + n) s += ID_CH.charAt(Math.floor(Math.random() * 36));
    return s;
  }

  /* ---------------------------------------------------------------- listeners */
  var fns = {};
  function on(type, fn) {
    (fns[type] || (fns[type] = [])).push(fn);
    return function () { var a = fns[type] || [], i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); };
  }
  function emit(type, data) {
    (fns[type] || []).slice().forEach(function (fn) {
      try { fn(data); } catch (e) { window.setTimeout(function () { throw e; }, 0); }
    });
  }

  /* ---------------------------------------------------------------- the clock (Japan time) */
  var JST = 9 * 3600000, DAY = 86400000;
  var DOW = ['日', '月', '火', '水', '木', '金', '土'];
  var trialClock = { mode: 'real', off: 0, t: 0 };
  function real() {
    var T = window.__OPS_TEST;
    if (T && typeof T.now === 'number') return T.now;
    if (T && typeof T.now === 'function') return T.now();
    return Date.now();
  }
  function now() {
    if (trialClock.mode === 'fix') return trialClock.t;
    if (trialClock.mode === 'run') return real() + trialClock.off;
    return real();
  }
  function setClock(c) {
    var next = { mode: 'real', off: 0, t: 0 };
    if (isObj(c) && c.mode === 'fix' && typeof c.t === 'number' && isFinite(c.t)) next = { mode: 'fix', off: 0, t: Math.floor(c.t) };
    else if (isObj(c) && c.mode === 'run' && typeof c.off === 'number' && isFinite(c.off)) next = { mode: 'run', off: Math.floor(c.off), t: 0 };
    if (sameJson(next, trialClock)) return;
    trialClock = next;
    emit('clock', clone(trialClock));
  }
  function parts(ms) {
    var d = new Date(ms + JST);
    return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds(), dow: d.getUTCDay() };
  }
  function ymd(ms) { var p = parts(ms); return p.y + '-' + pad2(p.mo) + '-' + pad2(p.d); }
  function hm(ms) { var p = parts(ms); return pad2(p.h) + ':' + pad2(p.mi); }
  function ymdOk(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s));
    if (!m) return false;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), d = new Date(t);
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
  }
  function hmOk(s) { var m = /^(\d{2}):(\d{2})$/.exec(String(s)); return !!m && +m[1] < 24 && +m[2] < 60; }
  function minutes(s) { return hmOk(s) ? +s.slice(0, 2) * 60 + +s.slice(3) : NaN; }
  // the moment of a Japan-time day and time (hm: 'HH:MM', none: 00:00)
  function at(day, time) {
    if (!ymdOk(day)) return NaN;
    var mins = time == null ? 0 : minutes(time);
    if (isNaN(mins)) return NaN;
    return Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) - JST + mins * 60000;
  }
  function addDays(day, n) { return ymdOk(day) ? ymd(at(day) + n * DAY + JST / 2) : ''; }
  function dowOf(day) { return ymdOk(day) ? parts(at(day)).dow : -1; }
  function dayText(day) {
    if (!ymdOk(day)) return '';
    return +day.slice(5, 7) + '/' + +day.slice(8, 10) + '（' + DOW[dowOf(day)] + '）';
  }
  function timeText(ms) { var p = parts(ms); return p.h + ':' + pad2(p.mi); }
  function stampText(ms) { return dayText(ymd(ms)) + timeText(ms); }

  /* ---------------------------------------------------------------- the settings (opcfg/main over the defaults) */
  var DEFAULT_CFG = {
    v: 1,
    days: { prepFrom: '2026-09-01', d0: '2026-11-11', d1: '2026-11-12', d2: '2026-11-13', f1: '2026-11-14', f2: '2026-11-15', cl: '2026-11-16' },
    feat: {},
    win: { d1: { from: '13:00', to: '16:30' }, d2: { from: '08:30', to: '16:30' } },
    closeAt: '18:00',
    locs: {
      gym1: { name: '第一体育館', kinds: ['equip'], spot: 'p:gym1' },
      westb1: { name: '西校舎地下', kinds: ['equip'], spot: 'z:westb1' },
      hoken: { name: '保健室前', kinds: ['equip'], spot: 'f:w-c-hoken' },
      honbu: { name: '文化祭本部（BC会議室）', kinds: ['tool'], spot: 'p:bc' }
    },
    hq: { spot: 'p:bc', name: '文化祭本部（BC会議室）' },
    showSpotBeforeStart: false,
    nolock: ['gym1', 'gym2', 'gym3', 'lawn-a', 'lawn-b'],
    notice: ''
  };
  var KEYS = ['d0', 'd1', 'd2', 'f1', 'f2', 'cl'];
  var FEATS = ['work', 'tool', 'lock', 'equip', 'req', 'shift', 'hq', 'board'];
  var FEAT_BY = {
    prep: { work: 1, tool: 1, lock: 1, equip: 0, req: 0, shift: 0, hq: 0, board: 1 },
    d0: { work: 1, tool: 1, lock: 1, equip: 0, req: 0, shift: 1, hq: 1, board: 1 },
    d1: { work: 1, tool: 1, lock: 1, equip: 1, req: 1, shift: 1, hq: 1, board: 1 },
    d2: { work: 1, tool: 1, lock: 1, equip: 1, req: 1, shift: 1, hq: 1, board: 1 },
    f1: { work: 1, tool: 1, lock: 1, equip: 1, req: 0, shift: 1, hq: 1, board: 1 },
    f2: { work: 1, tool: 1, lock: 1, equip: 1, req: 0, shift: 1, hq: 1, board: 1 },
    cl: { work: 1, tool: 1, lock: 1, equip: 1, req: 0, shift: 1, hq: 1, board: 1 },
    out: { work: 0, tool: 0, lock: 0, equip: 0, req: 0, shift: 0, hq: 0, board: 0 }
  };
  var WORD = { prep: '準備期間', d0: '準備日0日目', d1: '準備日1日目', d2: '準備日2日目', f1: '文化祭1日目', f2: '文化祭2日目', cl: '片付け日', out: '期間外' };
  var cfgNow = clone(DEFAULT_CFG), cfgStored = false;
  // what is stored, read as a reader must: a field that is not of its kind gives way to the default
  function cleanCfg(raw) {
    var c = clone(DEFAULT_CFG), k;
    if (!isObj(raw)) return c;
    if (isObj(raw.days)) {
      var d = {}, ok = true;
      ['prepFrom'].concat(KEYS).forEach(function (key) { if (ymdOk(raw.days[key])) d[key] = raw.days[key]; else ok = false; });
      // (the days in their order, or the stored days are not used at all)
      if (ok && d.prepFrom <= d.d0 && d.d0 < d.d1 && d.d1 < d.d2 && d.d2 < d.f1 && d.f1 < d.f2 && d.f2 < d.cl) c.days = d;
    }
    if (isObj(raw.feat)) {
      for (k in raw.feat) if (own(raw.feat, k) && own(FEAT_BY, k) && isObj(raw.feat[k])) {
        var f = {};
        FEATS.forEach(function (name) { if (raw.feat[k][name] === 0 || raw.feat[k][name] === 1) f[name] = raw.feat[k][name]; });
        c.feat[k] = f;
      }
    }
    if (isObj(raw.win)) {
      for (k in raw.win) if (own(raw.win, k) && KEYS.indexOf(k) >= 0) {
        var w = raw.win[k];
        if (w === null) delete c.win[k];
        else if (isObj(w) && hmOk(w.from) && hmOk(w.to) && w.from < w.to) c.win[k] = { from: w.from, to: w.to };
      }
    }
    if (hmOk(raw.closeAt)) c.closeAt = raw.closeAt;
    if (isObj(raw.locs)) {
      var locs = {}, n = 0;
      for (k in raw.locs) if (own(raw.locs, k) && /^[a-z0-9]{2,12}$/.test(k) && isObj(raw.locs[k]) && typeof raw.locs[k].name === 'string' && raw.locs[k].name) {
        var l = raw.locs[k];
        locs[k] = { name: l.name.slice(0, 40), kinds: Array.isArray(l.kinds) ? l.kinds.filter(function (x) { return x === 'equip' || x === 'tool'; }) : [], spot: typeof l.spot === 'string' ? l.spot.slice(0, 40) : '' };
        n += 1;
      }
      if (n) c.locs = locs;
    }
    if (isObj(raw.hq) && typeof raw.hq.name === 'string' && raw.hq.name) c.hq = { spot: typeof raw.hq.spot === 'string' ? raw.hq.spot.slice(0, 40) : '', name: raw.hq.name.slice(0, 40) };
    if (typeof raw.showSpotBeforeStart === 'boolean') c.showSpotBeforeStart = raw.showSpotBeforeStart;
    if (Array.isArray(raw.nolock)) c.nolock = raw.nolock.filter(function (x) { return typeof x === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(x); }).slice(0, 200);
    if (typeof raw.notice === 'string') c.notice = raw.notice.slice(0, 400);
    return c;
  }
  function setCfg(raw) {
    var next = cleanCfg(raw);
    cfgStored = isObj(raw);
    if (sameJson(next, cfgNow)) return;
    var before = phaseNow();
    cfgNow = next;
    emit('cfg', cfg());
    if (phaseNow() !== before) emit('phase', { phase: phaseNow(), day: today() });
  }
  function cfg() { return clone(cfgNow); }

  /* ---------------------------------------------------------------- the phase of a day */
  function phaseOf(day) {
    var d = cfgNow.days;
    if (!ymdOk(day) || day < d.prepFrom || day > d.cl) return 'out';
    for (var i = 0; i < KEYS.length; i++) if (d[KEYS[i]] === day) return KEYS[i];
    return day < d.d0 ? 'prep' : 'out';
  }
  function today() { return ymd(now()); }
  function phaseNow() { return phaseOf(today()); }
  function feat(name, phase) {
    phase = phase || phaseNow();
    var base = FEAT_BY[own(FEAT_BY, phase) ? phase : 'out'], over = cfgNow.feat[phase];
    if (over && own(over, name)) return over[name] === 1;
    return base[name] === 1;
  }
  function daysList() {
    return KEYS.map(function (k) { return { id: k, ymd: cfgNow.days[k], word: WORD[k] }; });
  }
  // the hours of 追加申請 at a moment: open (within them, and the day takes requests), from and to of that day
  function reqWindow(ms) {
    ms = ms == null ? now() : ms;
    var day = ymd(ms), ph = phaseOf(day), w = cfgNow.win[ph];
    if (!w || !feat('req', ph)) return { open: false, phase: ph, from: '', to: '' };
    var t = hm(ms);
    return { open: t >= w.from && t < w.to, phase: ph, from: w.from, to: w.to };
  }

  /* ---------------------------------------------------------------- the parts (modules) and their screens */
  var mods = [], modBy = {};
  var VIEW_ID = /^[a-z]{2,10}$/;
  // the names the host of the page keeps for itself in a page's address
  var RESERVED = { settings: 1, sidebar: 1, customize: 1, upgrade: 1, downloads: 1, comment: 1 };
  function register(mod) {
    if (!isObj(mod) || typeof mod.id !== 'string' || !/^[a-z]{2,12}$/.test(mod.id)) throw new TypeError('OPS.register: id');
    if (modBy[mod.id]) throw new TypeError('OPS.register: twice ' + mod.id);
    var views = Array.isArray(mod.views) ? mod.views : [];
    views.forEach(function (v) {
      if (!isObj(v) || !VIEW_ID.test(String(v.id)) || RESERVED[v.id] || typeof v.mount !== 'function') throw new TypeError('OPS.register: view of ' + mod.id);
      if (viewOf(v.id)) throw new TypeError('OPS.register: view twice ' + v.id);
    });
    var m = { id: mod.id, title: String(mod.title || mod.id), needs: Array.isArray(mod.needs) ? mod.needs.slice() : [],
      collections: Array.isArray(mod.collections) ? mod.collections.slice() : [], views: views,
      rules: isObj(mod.rules) ? mod.rules : {}, csv: Array.isArray(mod.csv) ? mod.csv : [], setup: Array.isArray(mod.setup) ? mod.setup : [],
      start: typeof mod.start === 'function' ? mod.start : null, stop: typeof mod.stop === 'function' ? mod.stop : null,
      api: isObj(mod.api) ? mod.api : {}, ready: mod.ready !== false };
    mods.push(m);
    modBy[m.id] = m;
    emit('register', m);
    return m;
  }
  function viewOf(id) {
    for (var i = 0; i < mods.length; i++) for (var j = 0; j < mods[i].views.length; j++) if (mods[i].views[j].id === id) return { mod: mods[i], view: mods[i].views[j] };
    return null;
  }
  function allViews() {
    var out = [];
    mods.forEach(function (m) { m.views.forEach(function (v) { out.push({ id: v.id, mod: m.id, feat: v.feat || null, title: v.title || '', show: v.show || null, mount: v.mount }); }); });
    return out;
  }

  /* ---------------------------------------------------------------- loading a file of the page's own */
  var loads = {};
  function loadUrl(url) {
    if (loads[url]) return loads[url];
    loads[url] = new Promise(function (resolve, reject) {
      var s = doc.createElement('script');
      s.src = url;
      s.onload = function () { resolve(true); };
      s.onerror = function () { delete loads[url]; reject({ outcome: 'failed', code: 'load', message: '画面の一部を読み込めませんでした。ページを開き直してください。' }); };
      (doc.head || doc.documentElement).appendChild(s);
    });
    return loads[url];
  }
  function fileOk(src) { return typeof src === 'string' && /^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:js|css)$/.test(src) && src.indexOf('..') < 0; }
  function load(src) { return fileOk(src) ? loadUrl(config.self + src) : Promise.reject(new TypeError('OPS.load: ' + src)); }
  function loadSite(src) { return fileOk(src) ? loadUrl(config.site + src) : Promise.reject(new TypeError('OPS.loadSite: ' + src)); }
  function loadCss(href, site) {
    if (!fileOk(href)) return Promise.reject(new TypeError('OPS.loadCss: ' + href));
    var url = (site === true ? config.site : config.self) + href;
    if (loads[url]) return loads[url];
    loads[url] = new Promise(function (resolve, reject) {
      var l = doc.createElement('link');
      l.rel = 'stylesheet';
      l.href = url;
      l.onload = function () { resolve(true); };
      l.onerror = function () { delete loads[url]; reject({ outcome: 'failed', code: 'load', message: '画面の一部を読み込めませんでした。ページを開き直してください。' }); };
      (doc.head || doc.documentElement).appendChild(l);
    });
    return loads[url];
  }

  window.OPS = {
    config: config,
    util: { noop: function () { /* nothing */ }, isObj: isObj, own: own, clone: clone, merge: merge, contains: contains, pad2: pad2, rid: rid, nfkc: nfkc, bytes: bytes, sameJson: sameJson },
    clock: { now: now, real: real, sim: function () { return trialClock.mode !== 'real'; }, set: setClock, state: function () { return clone(trialClock); },
      parts: parts, ymd: ymd, hm: hm, at: at, addDays: addDays, dow: dowOf, ymdOk: ymdOk, hmOk: hmOk, minutes: minutes,
      dayText: dayText, timeText: timeText, stampText: stampText, DOW: DOW.slice() },
    cfg: cfg, setCfg: setCfg, cfgStored: function () { return cfgStored; }, cfgDefault: function () { return clone(DEFAULT_CFG); }, cleanCfg: cleanCfg,
    phase: { of: phaseOf, now: phaseNow, today: today, word: function (p) { return WORD[p] || WORD.out; }, feat: feat, days: daysList, window: reqWindow, KEYS: KEYS.slice(), FEATS: FEATS.slice() },
    on: on, emit: emit,
    register: register, mods: mods, mod: function (id) { return modBy[id] || null; }, views: allViews, viewOf: viewOf,
    load: load, loadSite: loadSite, loadCss: loadCss
  };
})();
