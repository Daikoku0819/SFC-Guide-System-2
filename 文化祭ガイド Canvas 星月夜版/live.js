/* 文化祭ガイド Canvas: 運営からの最新情報（お知らせ、企画の状況、ステージの遅れと中止、雨天時プログラム、掲載内容の修正、企画の画像）。 */
/*
  window.LIVE: what the festival staff change during the event, read from the platform's shared store (db) and laid over the
  printed contents. Without the platform (signed out, opened outside claude.ai, the tests, the single-file copy, or
  claude.use answering null) nothing of this shows: the guide is the printed guide. Loaded after app.js (it uses window.GUIDE).

  DATA (one document per item; a reader ignores documents of the wrong shape, ids the guide does not know and values
  outside the allowed sets; every text has a length limit, LIVE.LIMITS)
    news/<id>                 { title (1-60), body (≤1000, line breaks kept), category 'important'|'project',
                                projects [≤10 known project ids; unknown ones are dropped], title_en (≤120), body_en (≤2000),
                                at (ISO time of saving), hidden (boolean) }          <id>: a-z 0-9 and -, ≤48 (LIVE.newId())
    status/<projectId>        { state 'busy'|'wait'|'ticket-out'|'sold-out'|'paused'|'closed'|'cancelled',
                                wait (1-300 minutes, only with 'wait'), note (≤60), at }       no document: as printed
    stage/<pid>_<day>_<HHMM>  { state 'delay'|'cancelled', delay (1-180 minutes, with 'delay'), note (≤60), at }
                                one per performance of the timetable, e.g. stage/s-jdrama_sat_1450 (LIVE.stageKey)
    settings/main             { rain (boolean), at }    rain on: projects that print a rain venue (rain, rainNote) move there
    edits/<projectId>         { title (≤60), desc (≤400), note (≤120), at }    an empty field keeps the printed text
    images/<projectId>        { asset (the id assets.upload returned: A-Z a-z 0-9 _ -, 16-64), alt (≤100), at }
                                shown from "/_blob/" + asset; no document: no image (the card shows its placeholder)

  READING (synchronous, from the validated state in memory)
    LIVE.available()               true while the store answers this viewer
    LIVE.health(names)             'off' (no platform) | 'loading' | 'live' | 'slow' (no answer after 10 s, the store
                                   itself included) | 'stale' (only a copy from an earlier visit after 10 s) | 'stopped'.
                                   names: one collection ('news') or a list of them; none: the whole store
    LIVE.on(fn) -> off()           fn({ type, ids }) after each change. type: 'news' 'status' 'stage' 'settings' 'edits'
                                   'images' (ids: the documents that changed), 'health', 'access' (a write was refused: from
                                   now on LIVE.readOnly() is true), 'seen' (LIVE.markSeen ran)
    LIVE.news({ category, all })   notices, newest first; category 'important'|'project'; all: hidden ones too (admin view)
    LIVE.notice(id)                one notice (hidden ones too) or null
    LIVE.newsFor(projectId)        the visible notices that name this project
    LIVE.unseen()                  how many visible notices this device has not seen (LIVE.unseenNews(): them, newest first)
    LIVE.markSeen()                call when #news shows the notices: they count as seen (kept in localStorage on this
                                   device only: the time of this device's clock, and the notices dated after it). Until
                                   the store has answered, only the notices shown count, not the time
    LIVE.status(projectId)         { state, wait, note, at, label, short } or null
    LIVE.stage(key)                { key, pid, day, start, end, state, delay, note, at, label } or null
    LIVE.stageKey(pid, day, start) 'pid_day_HHMM';   LIVE.performances(): [{ key, pid, day, start, end, place }]
    LIVE.rain()                    true while the rain programme is on;   LIVE.placeOf(p): the rain venue id then, else null
    LIVE.edit(projectId)           { title, desc, note, at } or null;     LIVE.printed(projectId): { title, desc, note }
    LIVE.image(projectId)          { asset, alt, at, url } or null;       LIVE.imageUrl(asset): '/_blob/' + asset
    LIVE.updatesFor(projectIds)    live changes of these projects (for あなたへ), newest first:
                                   [{ kind 'status'|'stage', pid, key, text, note, at }]
    LIVE.timeText(iso)             '12:34' today, '11/14 12:34' on another day, '2027/11/14 12:34' in another year (the
                                   viewer's local time)
    LIVE.STATES, LIVE.LIMITS       the states with the visitors' words; the length limits
    LIVE.validate.<news|status|stage|settings|edits|images>(id, body)   the clean body, or null: what the reader keeps

  WRITING (admins only). Each returns a Promise of { ok: true, id, at } (unchanged: true when nothing differed) or rejects
  with { outcome, code, message }. outcome: 'denied' (no permission; LIVE.readOnly() is true for the rest of the visit),
  'quota', 'busy', 'failed' (a transient error, after one retry), 'stopped' (the store is gone for this page load),
  'invalid' (the body does not pass LIVE.validate), 'offline' (no store). message: a short Japanese sentence for the
  form's aria-live line. One write at a time per document: a write that comes while another to the same document waits
  takes the waiting one's place. Never call these from render code or from a LIVE.on callback.
    LIVE.isAdmin()                 Promise<boolean>: user.canEdit()          LIVE.readOnly()
    LIVE.write.news(id|null, { title, body, category, projects, title_en, body_en, hidden, at }, { keepTime })
                                   null: a new notice; keepTime keeps body.at (hiding, or a small fix, without moving it
                                   up; the admin view shows a hidden notice again as a new one)
    LIVE.remove.news(id)
    LIVE.write.status(projectId, { state, wait, note })     LIVE.remove.status(projectId)   (back to 通常)
    LIVE.write.stage(key, { state, delay, note })           LIVE.remove.stage(key)          (on time)
    LIVE.write.rain(true|false)
    LIVE.write.edit(projectId, { title, desc, note })       LIVE.remove.edit(projectId)
    LIVE.write.image(projectId, { asset, alt })             LIVE.remove.image(projectId)    (the document only)

  ADMIN HELPERS (the image editor — file input, square crop, canvas, encoding — and every control live in admin.js)
    LIVE.use(name)                 Promise<namespace|null>: claude.use, guarded (null without the platform)
    LIVE.translator()              Promise<boolean>: 英訳を作成 can be offered (sample present and not refused in this view)
    LIVE.translate({ title, body, names }, { signal, onText, fresh })   Promise<{ title, body, cut }>: an English draft (call
                                   only on a click). names: [{ ja, en }], the names of projects and places the notice uses (en:
                                   the English guide's name, or '' to keep the Japanese). Asks for JSON { title_en, body_en };
                                   onText gets that JSON as it arrives. Rejects { outcome, code, message }: 'cancelled' (restore the idle state quietly),
                                   'hide' (hide the button for this view), 'retry' (show message, keep the button), 'bug'
    LIVE.upload(blob, type)        Promise<{ id, url, sizeBytes, contentType }> (assets.upload; store_unavailable retried once)
    LIVE.deleteAsset(id)           Promise<{ deleted }> (assets.delete). Both reject { outcome, code, message }; outcome
                                   'hide' 'quota' 'denied' 'busy' 'auth' 'too_large' 'unsupported' 'bug' 'failed'
    Replacing an image: LIVE.upload, then LIVE.write.image, then LIVE.deleteAsset(old id) only after that write resolved.
    Removing one: LIVE.remove.image, then LIVE.deleteAsset.

  WHAT VISITORS SEE: app.js calls LIVE.card, LIVE.block, LIVE.sheet, LIVE.timetable, LIVE.placeOf and LIVE.slot (liveHook);
  this file also keeps the banners of the home tab (#home-live) and the rain marks on the map. topbar.js may set
  GUIDE.openNotice = function (id) {...}: the banners and the project sheets call it to open a notice (else they open #news).
  Tests only: window.__LIVE_TEST = { timeoutMs } set before the page loads shortens the 10 s wait for the store.

  THE COPY ON GITHUB PAGES (live-github.js, loaded right after this file): without the platform, a second source of the
  same documents can attach itself once, at load (LIVE.attach(src); on the platform it gets null and nothing of it runs).
  It reads the documents from the file live/data.json beside the page and writes them as commits through the GitHub API.
  Every reader above behaves the same; what differs while it is attached:
    images/<projectId>        { file (a name under live/img/, LIVE.github's pattern), alt, at }; LIVE.image() gives
                                { file, asset: file, alt, at, url } (asset: the name, so that the admin view's editor,
                                which compares ids, works unchanged); LIVE.write.image(pid, { asset: name, alt }) is taken
                                as { file: name, alt }
    LIVE.upload / LIVE.deleteAsset add and delete a file under live/img/; LIVE.imageUrl(name): 'live/img/' + name (this
    page's own uploads: their blob: address, until GitHub Pages has published them)
    LIVE.available()               true once this visit has a checked token (LIVE.github)
    the writes reject with the same outcomes, and words about the token or GitHub; 'denied' does not set readOnly
    LIVE.isAdmin() and LIVE.translator() stay false (no platform): the admin view has its own gate (admin-github.js)
*/
(function () {
  'use strict';

  var G = window.GUIDE, F = window.FESTIVAL, doc = document;
  if (!G || !F || window.LIVE) return;
  var el = G.el, clear = G.clear;
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var TEST = window.__LIVE_TEST || {};
  var TIMEOUT = TEST.timeoutMs > 0 ? TEST.timeoutMs : 10000;
  var SEEN_KEY = 'sfcfes35.newsSeen';

  /* ---------------------------------------------------------------- words and limits */
  var LIMITS = { newsTitle: 60, newsBody: 1000, newsTitleEn: 120, newsBodyEn: 2000, newsProjects: 10, statusNote: 60,
    stageNote: 60, editTitle: 60, editDesc: 400, editNote: 120, imageAlt: 100, waitMax: 300, delayMax: 180 };
  var STATES = [
    { id: 'busy', label: '混雑しています', short: '混雑' },
    { id: 'wait', label: '待ち時間 約{n}分', short: '待ち 約{n}分' },
    { id: 'ticket-out', label: '整理券の配布を終了しました', short: '整理券終了' },
    { id: 'sold-out', label: '売り切れ', short: '売り切れ' },
    { id: 'paused', label: '一時休止中', short: '一時休止中' },
    { id: 'closed', label: '本日の受付は終了しました', short: '受付終了' },
    { id: 'cancelled', label: '中止', short: '中止' }
  ];
  var STATE_BY = Object.create(null);
  STATES.forEach(function (s) { STATE_BY[s.id] = s; });
  var NEWS_ID = /^[a-z0-9][a-z0-9-]{0,47}$/;
  var ASSET_ID = /^[A-Za-z0-9_-]{16,64}$/;
  // the GitHub copy's picture files (live/img/<name>): a new name for each upload
  var IMG_FILE = /^i[0-9a-z]{6,12}-[0-9a-z]{4,12}\.(?:jpg|png|webp)$/;

  /* ---------------------------------------------------------------- the performances of the timetable */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function stageKey(pid, day, start) { var a = String(start).split(':'); return pid + '_' + day + '_' + pad(+a[0]) + pad(+a[1]); }
  function hhmm(min) { return Math.floor(min / 60) + ':' + pad(min % 60); }
  var perfs = [], perfByKey = Object.create(null);
  F.projects.forEach(function (p) {
    (p.times || []).forEach(function (t) {
      var v = { key: stageKey(p.id, t.day, t.start), pid: p.id, day: t.day, start: t.start, end: t.end, place: p.place };
      perfs.push(v);
      perfByKey[v.key] = v;
      t._pid = p.id;       // so that app.js can ask about a time slot alone (LIVE.slot)
    });
  });

  /* ---------------------------------------------------------------- validation */
  // Every reader check is also the writer's: nothing is written that a reader would throw away.
  var BAD = {};
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function isObj(b) { return !!b && typeof b === 'object' && !Array.isArray(b); }
  function text(v, max, required) {
    if (v === undefined || v === null || v === '') return required ? BAD : '';
    if (typeof v !== 'string' || v.length > max || (required && !v.trim())) return BAD;
    return v;
  }
  function isoTime(v) { return typeof v === 'string' && v.length <= 40 && /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(v) && !isNaN(Date.parse(v)) ? v : BAD; }
  function whole(v, lo, hi) { return typeof v === 'number' && Math.floor(v) === v && v >= lo && v <= hi ? v : BAD; }
  function clean(o) { for (var k in o) if (o[k] === BAD) return null; return o; }
  function known(pid) { return typeof pid === 'string' && !!G.projById[pid]; }
  var validate = {
    news: function (id, b) {
      if (!NEWS_ID.test(String(id)) || !isObj(b)) return null;
      var pr = [];
      if (b.projects !== undefined && b.projects !== null) {
        if (!Array.isArray(b.projects) || b.projects.length > LIMITS.newsProjects) return null;
        for (var i = 0; i < b.projects.length; i++) {
          if (typeof b.projects[i] !== 'string') return null;
          if (known(b.projects[i]) && pr.indexOf(b.projects[i]) < 0) pr.push(b.projects[i]);
        }
      }
      return clean({
        id: id, title: text(b.title, LIMITS.newsTitle, true), body: text(b.body, LIMITS.newsBody),
        category: b.category === 'important' || b.category === 'project' ? b.category : BAD, projects: pr,
        title_en: text(b.title_en, LIMITS.newsTitleEn), body_en: text(b.body_en, LIMITS.newsBodyEn),
        at: isoTime(b.at), hidden: b.hidden === undefined ? false : typeof b.hidden === 'boolean' ? b.hidden : BAD
      });
    },
    status: function (id, b) {
      if (!known(id) || !isObj(b) || !STATE_BY[b.state]) return null;
      return clean({ state: b.state, wait: b.state === 'wait' ? whole(b.wait, 1, LIMITS.waitMax) : 0,
        note: text(b.note, LIMITS.statusNote), at: isoTime(b.at) });
    },
    stage: function (id, b) {
      var pf = perfByKey[id];
      if (!pf || !isObj(b) || (b.state !== 'delay' && b.state !== 'cancelled')) return null;
      return clean({ key: id, pid: pf.pid, day: pf.day, start: pf.start, end: pf.end, state: b.state,
        delay: b.state === 'delay' ? whole(b.delay, 1, LIMITS.delayMax) : 0, note: text(b.note, LIMITS.stageNote), at: isoTime(b.at) });
    },
    settings: function (id, b) {
      if (id !== 'main' || !isObj(b) || typeof b.rain !== 'boolean') return null;
      return clean({ rain: b.rain, at: isoTime(b.at) });
    },
    edits: function (id, b) {
      if (!known(id) || !isObj(b)) return null;
      return clean({ title: text(b.title, LIMITS.editTitle), desc: text(b.desc, LIMITS.editDesc), note: text(b.note, LIMITS.editNote), at: isoTime(b.at) });
    },
    images: function (id, b) {
      if (ext) {
        // the GitHub copy: a file under live/img/, named by the strict pattern (the address is built from it)
        if (!known(id) || !isObj(b) || typeof b.file !== 'string' || !IMG_FILE.test(b.file)) return null;
        return clean({ file: b.file, asset: b.file, alt: text(b.alt, LIMITS.imageAlt), at: isoTime(b.at) });
      }
      if (!known(id) || !isObj(b) || typeof b.asset !== 'string' || !ASSET_ID.test(b.asset)) return null;
      return clean({ asset: b.asset, alt: text(b.alt, LIMITS.imageAlt), at: isoTime(b.at) });
    }
  };

  /* ---------------------------------------------------------------- state */
  var NAMES = ['news', 'status', 'stage', 'settings', 'edits', 'images'];
  var state = { news: Object.create(null), status: Object.create(null), stage: Object.create(null), settings: Object.create(null),
    edits: Object.create(null), images: Object.create(null) };
  function rainOn() { return !!(state.settings.main && state.settings.main.rain); }
  function visibleNews() {
    var out = [];
    for (var id in state.news) if (!state.news[id].hidden) out.push(state.news[id]);
    return out.sort(newestFirst);
  }
  function newestFirst(a, b) { return Date.parse(b.at) - Date.parse(a.at) || (a.id < b.id ? -1 : 1); }
  // anything to lay over the printed contents? (most page loads have nothing, and the hooks then do no work)
  function anyData() {
    for (var i = 0; i < NAMES.length; i++) if (Object.keys(state[NAMES[i]]).length) return true;
    return false;
  }

  /* ---------------------------------------------------------------- the platform */
  var hasPlatform = !!(window.claude && typeof window.claude.use === 'function');
  // the source of the copy on GitHub Pages, when it has attached itself (LIVE.attach): never on the platform
  var ext = null;
  var uses = Object.create(null);
  function use(name) {
    if (!hasPlatform) return Promise.resolve(null);
    if (!uses[name]) {
      uses[name] = new Promise(function (resolve) {
        try { Promise.resolve(window.claude.use(name)).then(function (ns) { resolve(ns || null); }, function () { resolve(null); }); }
        catch (e) { resolve(null); }
      });
    }
    return uses[name];
  }
  var db = null, dbAsked = false, dbAnswered = false, dbSlow = false, stopped = false;
  var subs = Object.create(null);         // name -> { unsub, timer, state, retried }
  var STOP_ALL = { revoked: 1, not_granted: 1, capability_disabled: 1, capability_removed: 1 };

  function listen(name) {
    var s = subs[name] || (subs[name] = { retried: false });
    var over = false;
    // the store itself took longer than the wait (dbSlow): the note about it stays until this listener answers
    s.state = dbSlow ? 'slow' : 'loading';
    s.timer = dbSlow ? 0 : window.setTimeout(function () {
      s.timer = 0;
      if (s.state === 'loading') s.state = 'slow';
      else if (s.state === 'cached') s.state = 'stale';
      healthChanged();
    }, TIMEOUT);
    function end() { over = true; if (s.timer) { window.clearTimeout(s.timer); s.timer = 0; } }
    try {
      var ref = name === 'settings' ? db.doc('settings/main') : db.collection(name);
      s.unsub = ref.onSnapshot(function (snap) {
        if (over || stopped) return;
        if (!(snap.metadata && snap.metadata.fromCache)) {
          // the store has answered: the wait and its note are over
          if (s.timer) { window.clearTimeout(s.timer); s.timer = 0; }
          s.state = 'live';
        } else if (s.state === 'loading') s.state = 'cached';
        else if (s.state === 'slow') s.state = 'stale';
        take(name, snap);
        healthChanged();
      }, function (err) {
        if (over || stopped) return;
        end();
        var code = err && err.code ? String(err.code) : 'unavailable';
        if (STOP_ALL[code]) { stopAll(); return; }
        if ((code === 'unavailable' || !KNOWN_DB[code]) && !s.retried) {
          // the listener ended while it was being set up: a fresh one is the only way back, once
          s.retried = true;
          s.state = 'loading';
          window.setTimeout(function () { if (!stopped) listen(name); }, 1500 + Math.random() * 2500);
          healthChanged();
          return;
        }
        s.state = 'stopped';
        forget(name);
        healthChanged();
      });
    } catch (e) {
      end();
      s.state = 'stopped';
      healthChanged();
    }
  }
  var KNOWN_DB = { invalid_argument: 1, resource_exhausted: 1, quota_exceeded: 1, unavailable: 1, revoked: 1, not_granted: 1,
    capability_disabled: 1, capability_removed: 1, transform_error: 1, queue_overflow: 1 };

  // a snapshot: the documents of a collection (or the one settings document), checked one by one
  function take(name, snap) {
    var next = Object.create(null), check = validate[name];
    if (name === 'settings') {
      var b = snap.exists ? check('main', snap.data()) : null;
      if (b) next.main = b;
    } else {
      (snap.docs || []).forEach(function (d) {
        if (d.exists === false) return;
        var v = null;
        try { v = check(d.id, d.data()); } catch (e) { v = null; }
        if (v) next[d.id] = v;
      });
    }
    put(name, next);
  }
  function put(name, next) {
    var prev = state[name], ids = [], k;
    for (k in next) if (!prev[k] || JSON.stringify(prev[k]) !== JSON.stringify(next[k])) ids.push(k);
    for (k in prev) if (!next[k]) ids.push(k);
    state[name] = next;
    // the store's copy of these documents has moved on: what this page wrote there last no longer tells anything
    ids.forEach(function (id) { delete lastWritten[name + '/' + id]; });
    if (ids.length) changed(name, ids);
  }
  function forget(name) { put(name, Object.create(null)); }
  // the GitHub copy's whole file at once ({ 'news/<id>': body, ... }): each document checked as a snapshot's would be
  function takeAll(docs) {
    NAMES.forEach(function (name) {
      var next = Object.create(null), check = validate[name];
      Object.keys(docs || {}).forEach(function (path) {
        var i = path.indexOf('/');
        if (i <= 0 || path.slice(0, i) !== name) return;
        var id = path.slice(i + 1), v = null;
        try { v = check(id, docs[path]); } catch (e) { v = null; }
        if (v) next[id] = v;
      });
      put(name, next);
    });
  }
  // the store is gone for this page load: back to the printed contents, without a word about why
  function stopAll() {
    if (stopped) return;
    stopped = true;
    for (var k in subs) {
      var s = subs[k];
      if (s.timer) { window.clearTimeout(s.timer); s.timer = 0; }
      try { if (typeof s.unsub === 'function') s.unsub(); } catch (e) { /* already ended */ }
      s.state = 'stopped';
    }
    NAMES.forEach(forget);
    healthChanged();
  }
  function start() {
    if (!hasPlatform || dbAsked) return;
    dbAsked = true;
    // claude.use can take a minute to answer: the same wait as for the data, then the note that it has not come
    var slow = window.setTimeout(function () { if (!dbAnswered) { dbSlow = true; healthChanged(); } }, TIMEOUT);
    use('db').then(function (d) {
      window.clearTimeout(slow);
      dbAnswered = true;
      if (!d || stopped) { healthChanged(); return; }
      db = d;
      NAMES.forEach(listen);
      healthChanged();
    });
  }

  /* ---------------------------------------------------------------- health and events */
  var lastHealth = null;
  // names: one collection or a list of them (the state of those listeners only); none: the whole store
  function health(names) {
    if (!hasPlatform) return ext ? ext.health() : 'off';
    if (stopped) return 'stopped';
    if (!db) return dbAnswered ? 'off' : dbSlow ? 'slow' : 'loading';
    var which = (typeof names === 'string' ? [names] : Array.isArray(names) ? names : []).filter(function (n) { return NAMES.indexOf(n) >= 0; });
    var st = (which.length ? which : NAMES).map(function (n) { return subs[n] ? subs[n].state : 'loading'; });
    if (st.indexOf('stale') >= 0) return 'stale';
    if (st.indexOf('slow') >= 0) return 'slow';
    if (st.every(function (x) { return x === 'stopped'; })) return 'stopped';
    if (st.indexOf('loading') >= 0 || st.indexOf('cached') >= 0) return 'loading';
    return 'live';
  }
  function healthChanged() {
    var h = health();
    if (h === lastHealth) return;
    lastHealth = h;
    showHome();
    redecorateAll();
    emit({ type: 'health', ids: [] });
  }
  var handlers = [], emitting = 0;
  function emit(ev) {
    emitting++;
    try {
      handlers.slice().forEach(function (fn) {
        try { fn(ev); } catch (e) { window.setTimeout(function () { throw e; }, 0); }
      });
    } finally { emitting--; }
  }

  /* ---------------------------------------------------------------- texts */
  function timeText(iso) {
    var d = new Date(iso), now = new Date();
    if (isNaN(d.getTime())) return '';
    var hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (d.toDateString() === now.toDateString()) return hm;
    // a time of another year (a clock that was wrong when it was saved) says its year
    return (d.getFullYear() === now.getFullYear() ? '' : d.getFullYear() + '/') + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hm;
  }
  function statusWords(st, short) {
    var w = STATE_BY[st.state];
    return w ? (short ? w.short : w.label).replace('{n}', String(st.wait)) : '';
  }
  function dayText(dayId) { var d = G.dayById(dayId); return d ? d.label + '（' + d.dow + '）' : ''; }
  // 14:50 開始予定 → 15:05 頃   /   14:50 の公演は中止
  function stageWords(sg) {
    if (sg.state === 'cancelled') return sg.start + ' の公演は中止になりました';
    return sg.start + ' 開始予定 → ' + hhmm(G.toMin(sg.start) + sg.delay) + ' 頃（' + sg.delay + '分遅れ）';
  }
  function slotOf(pid, day, start) { return state.stage[stageKey(pid, day, start)] || null; }

  /* ---------------------------------------------------------------- corrections of the printed texts */
  var printed = Object.create(null);     // pid -> the printed texts and search text, kept before the first correction
  function printedOf(p) {
    return printed[p.id] || { title: p.title, desc: p.desc, note: p.note, descNote: p.descNote, head: p._head, hay: p._hay };
  }
  // The corrected words go into the project itself, so that every view of it (cards, sheets, the timetable, the names on the
  // map, other files) shows them. The printed ones are kept to go back to, and stay findable by search.
  function applyEdit(pid) {
    var p = G.projById[pid];
    if (!p) return;
    var o = printed[pid] || (printed[pid] = printedOf(p)), e = state.edits[pid] || null;
    setField(p, 'title', e && e.title ? e.title : o.title);
    setField(p, 'desc', e && e.desc ? e.desc : o.desc);
    setField(p, 'note', e && e.note ? e.note : o.note);
    // the remark about a blurred photo belongs to the printed description only
    setField(p, 'descNote', e && e.desc ? undefined : o.descNote);
    p._head = e && e.title ? G.hayPlus(o.head, [e.title]) : o.head;
    p._hay = e ? G.hayPlus(o.hay, [e.title, e.desc, e.note]) : o.hay;
  }
  function setField(p, k, v) { if (v === undefined || v === null || v === '') delete p[k]; else p[k] = v; }

  /* ---------------------------------------------------------------- the rain programme */
  function placeOf(p) { return rainOn() && p && p.rain && G.placeById[p.rain] ? p.rain : null; }
  function movedTo(placeId) { return F.projects.filter(function (p) { return placeOf(p) === placeId; }); }
  function shortName(id) { var pl = G.placeById[id]; return pl ? pl.short || pl.name : ''; }
  // the marks on the map: one at each rain venue, with the classes that move there; the pins they leave are faded
  function syncMarks() {
    var marks = [], away = [], by = Object.create(null), order = [];
    if (rainOn()) F.projects.forEach(function (p) {
      var to = placeOf(p);
      if (!to || !G.map.hasPlace(to)) return;
      if (!by[to]) { by[to] = []; order.push(to); }
      by[to].push(p);
      var rest = (G.projsByPlace[p.place] || []).filter(function (o) { return !placeOf(o); });
      if (!rest.length) away.push({ place: p.place, note: '雨天のため' + shortName(to) + 'に移動しています' });
    });
    order.forEach(function (to) {
      var ps = by[to], note = ps[0].rainNote || '';
      marks.push({ place: to, side: /西側/.test(note) ? 'west' : /東側/.test(note) ? 'east' : null,
        code: ps.map(function (p) { return p.org; }).join('・'), icon: 'umbrella', caption: '雨天時の会場', cls: G.gclass(ps[0]) });
    });
    G.map.setMarks(marks, away);
  }

  /* ---------------------------------------------------------------- images */
  var brokenImg = Object.create(null);
  function imageUrl(asset) { return ext ? ext.imageUrl(asset) : '/_blob/' + asset; }
  function photo(pid, cls) {
    var im = state.images[pid];
    if (!im || brokenImg[im.asset]) return null;
    var img = doc.createElement('img');
    img.className = cls;
    img.alt = im.alt || '';
    img.setAttribute('loading', 'lazy');
    img.setAttribute('decoding', 'async');
    img.width = 600; img.height = 600;
    img.addEventListener('error', function () {
      // gone from the store, or refused to this viewer: the placeholder again
      brokenImg[im.asset] = true;
      var box = img.parentNode;
      if (box) { box.removeChild(img); box.classList.remove('has-img'); if (box.classList.contains('lv-figure')) box.parentNode.removeChild(box); }
    });
    img.src = imageUrl(im.asset);
    return img;
  }
  function setCardImage(box, pid) {
    var im = state.images[pid], cur = box.querySelector('img.lv-img');
    if (cur && im && cur.getAttribute('src') === imageUrl(im.asset)) { cur.alt = im.alt || ''; return; }
    if (cur) box.removeChild(cur);
    var img = photo(pid, 'lv-img');
    box.classList.toggle('has-img', !!img);
    if (img) box.appendChild(img);
  }

  /* ---------------------------------------------------------------- project cards */
  function rm(n) { if (n && n.parentNode) n.parentNode.removeChild(n); }
  function decorateCard(card, p) {
    $$('.lv', card).forEach(rm);
    var opts = card._liveOpts || {};
    // the texts that a correction or the rain programme change
    var t = card.querySelector('.card-title');
    if (t && t.textContent !== p.title) t.textContent = p.title;
    var wh = card.querySelectorAll('.card-where');
    var wsp = wh[0] ? wh[0].querySelector('span') : null, here = placeOf(p) || p.place, wt = G.where(G.placeById[here]);
    if (wsp && wsp.textContent !== wt) wsp.textContent = wt;
    if (p.group === 'food' && wh[1] && p.desc && wh[1].textContent !== p.desc) wh[1].textContent = p.desc;
    var meta = card.querySelector('.card-meta');
    var st = state.status[p.id];
    if (meta && st) meta.appendChild(el('span', { class: 'lv tag lv-st lv-' + st.state, text: statusWords(st, true) }));
    if (meta && placeOf(p)) meta.appendChild(el('span', { class: 'lv tag lv-rain', text: '雨天会場' }));
    // performances: the shifted time (or 中止) after the printed start. The card is one line high, so a changed run
    // takes the place of its printed end (still read out: .lv-chg hides it on screen only) and comes first, before
    // the runs that print as planned; the runs go back to the printed order first, as a change may have been undone.
    var times = card.querySelector('.card-times');
    if (times) {
      var slots = opts.slot ? [opts.slot] : (p.times || []), spans = $$('.card-times > span', card), changed = [];
      spans.sort(function (a, b) { return (+a.getAttribute('data-i') || 0) - (+b.getAttribute('data-i') || 0); });
      spans.forEach(function (sp) { sp.classList.remove('lv-chg'); times.appendChild(sp); });
      slots.forEach(function (tm, i) {
        var sg = slotOf(p.id, tm.day, tm.start), sp = times.querySelector('[data-slot="' + tm.day + '_' + tm.start + '"]') || spans[i];
        if (!sg || !sp) return;
        sp.classList.add('lv-chg');
        sp.appendChild(el('span', { class: 'lv lv-shift' + (sg.state === 'cancelled' ? ' off' : ''),
          text: sg.state === 'cancelled' ? '中止' : '→ ' + hhmm(G.toMin(tm.start) + sg.delay) + ' 頃' }));
        changed.push(sp);
      });
      for (var ci = changed.length - 1; ci >= 0; ci--) times.insertBefore(changed[ci], times.firstChild);
    }
    var media = card.querySelector('.card-media');
    if (media) setCardImage(media, p.id);
  }

  /* ---------------------------------------------------------------- the project sheet */
  function lineEl(cls, kids) { return el('p', { class: 'lv lv-line ' + cls }, kids); }
  // the printed note says where the project goes in the rain ('雨天時は第1体育館内西側に移動します。'): that place,
  // else the venue's name
  function rainWhere(p, to) {
    var m = /^雨天時は(.+?)に移動します。?$/.exec(p.rainNote || '');
    return m ? m[1] : G.where(G.placeById[to]);
  }
  // the block is drawn again while a sheet shows it: a control of it that had the focus (a notice below it) keeps it
  function decorateBlock(block, p) { keepFocus(block, function () { drawBlock(block, p); }); }
  function drawBlock(block, p) {
    $$('.lv', block).forEach(rm);
    block.classList.remove('lv-off');
    var head = block.querySelector('.pj-head'), anchor = head ? head.nextSibling : block.firstChild;
    var top = [], end = [];
    var st = state.status[p.id], h = health();
    if (st) {
      top.push(lineEl('lv-status lv-' + st.state, [el('b', { text: statusWords(st, false) }),
        st.note ? el('span', { class: 'lv-note', text: st.note }) : null,
        el('span', { class: 'lv-when', text: timeText(st.at) + ' 更新' + (h === 'stale' ? '（最新の情報を確認できていません）' : '') })]));
    }
    var to = placeOf(p);
    if (to) top.push(lineEl('lv-rainline', [el('b', { text: '雨天時プログラム' }), el('span', { text: rainWhere(p, to) + 'で開催しています。' })]));
    // the printed note about the rain (what will happen) steps aside while the line above says what is happening
    if (p.rainNote) $$('.callout', block).forEach(function (c) { if (c.textContent === p.rainNote) c.hidden = !!to; });
    var img = photo(p.id, 'lv-img');
    if (img) top.push(el('div', { class: 'lv lv-figure' }, img));
    top.forEach(function (n) { block.insertBefore(n, anchor); });
    // the performances: the shifted time or the cancellation beside the printed time
    var dl = block.querySelector('.pj-times');
    if (dl && p.times) {
      var dds = $$('dd', dl);
      p.times.forEach(function (tm, i) {
        var sg = slotOf(p.id, tm.day, tm.start), dd = dds[i];
        if (!sg || !dd) return;
        dd.appendChild(el('span', { class: 'lv lv-shift-line' + (sg.state === 'cancelled' ? ' off' : '') }, [
          el('b', { text: stageWords(sg) }), sg.note ? el('span', { class: 'lv-note', text: sg.note }) : null,
          el('span', { class: 'lv-when', text: timeText(sg.at) + ' 更新' })]));
      });
    }
    var e = state.edits[p.id];
    if (e && (e.title || e.desc || e.note)) {
      // the note is the callout of the sheet: 注意書き, not to be taken for one of the notices (お知らせ) listed below it
      var what = [e.title ? 'タイトル' : '', e.desc ? '紹介文' : '', e.note ? '注意書き' : ''].filter(Boolean).join('・');
      end.push(lineEl('lv-fix', [el('span', { class: 'tag lv-fixtag', text: '運営による修正' }), el('span', { text: what + '（' + timeText(e.at) + '）' })]));
    }
    var ns = newsFor(p.id);
    if (ns.length) {
      end.push(el('div', { class: 'lv lv-related' }, [el('h3', { class: 'small muted', text: 'この企画のお知らせ' })].concat(ns.slice(0, 3).map(newsButton))));
    }
    end.forEach(function (n) { block.appendChild(n); });
  }
  // place sheets: a rain venue lists what has moved in
  function decorateSheet(body, cfg) {
    $$('.lv-moved', body).forEach(rm);
    if (!cfg || cfg.kind !== 'place') return;
    var ps = movedTo(cfg.id);
    if (!ps.length) return;
    body.insertBefore(el('div', { class: 'sec lv lv-moved' }, [
      el('h3', { class: 'small muted', text: '雨天時プログラムでこの場所に移動している企画' }),
      el('div', { class: 'cards' }, ps.map(function (q) { return G.projectCard(q); }))
    ]), body.firstChild);
  }
  // A sheet that is open when data arrives is drawn again where it stands: the same scroll position, focus on the same
  // control (found again by what it is, not by its place: a notice added above it moves it down).
  function refreshSheet() {
    var s = G.sheet();
    if (!s || !s.cfg || typeof s.cfg.reopen !== 'function' || s.cfg.kind === 'route') return;
    var top = s.body.scrollTop, act = doc.activeElement, inside = act !== s.node && s.node.contains(act);
    var sig = inside ? focusSig(act) : null, idx = inside ? $$(FOC, s.node).indexOf(act) : -1;
    s.cfg.reopen();
    var s2 = G.sheet();
    if (!s2) return;
    s2.body.scrollTop = top;
    if (act === s.node) focusNode(s2.node);
    else if (inside && !s2.node.contains(act) && !refocus(s2.node, sig, idx)) focusNode(s2.node);
  }
  // Blocks of an open sheet decorated again in place keep the sheet's scroll position as a number, as refreshSheet
  // keeps it: a line added at the top (a new status, the image) then shows where the visitor is looking. Left to the
  // browser, scroll anchoring moves the view down by the new line's height, and what is new stays out of sight above it.
  function keepSheetScroll(fn) {
    var s = G.sheet(), top = s ? s.body.scrollTop : 0;
    fn();
    if (s && G.sheet() && s.body.scrollTop !== top) s.body.scrollTop = top;
  }
  /* the focus, when what holds it is drawn again */
  var FOC = 'button, a[href], select, input, textarea, summary, [tabindex]';
  // what tells a control again once its box is drawn anew: the notice or the project it opens, else its kind and its name
  function focusSig(n) {
    var k = n.getAttribute('data-nid') || n.getAttribute('data-lvp');
    if (k) return 'k:' + k;
    return [n.tagName, n.getAttribute('class') || '', n.getAttribute('aria-label') || '', (n.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60)].join('|');
  }
  function focusNode(n) { try { n.focus({ preventScroll: true }); } catch (e) { n.focus(); } }
  // the control that is the same as the one that had the focus, else the one in its place; false when there is none
  function refocus(root, sig, idx) {
    var list = $$(FOC, root), hit = null;
    for (var i = 0; i < list.length && !hit; i++) if (focusSig(list[i]) === sig) hit = list[i];
    if (!hit && idx >= 0 && list.length) hit = list[Math.min(idx, list.length - 1)];
    if (hit) focusNode(hit);
    return !!hit;
  }
  // fn draws (part of) box again: a control in it that had the focus and was replaced gives the focus to its new copy
  function keepFocus(box, fn) {
    var act = doc.activeElement;
    if (!act || act === box || !box.contains(act)) { fn(); return; }
    var sig = focusSig(act), idx = $$(FOC, box).indexOf(act);
    fn();
    if (!box.contains(act)) refocus(box, sig, idx);
  }

  /* ---------------------------------------------------------------- the timetable */
  function decorateStage(tt, day) {
    $$('.tt-ev', tt).forEach(function (b) {
      $$('.lv', b).forEach(rm);
      b.classList.remove('lv-late', 'lv-off');
      var key = b.getAttribute('data-key') || '', at = key.indexOf('@');
      var sg = at > 0 ? slotOf(key.slice(0, at), day, key.slice(at + 1)) : null;
      if (!sg) return;
      var s0 = G.toMin(sg.start), s1 = G.toMin(sg.end), tEl = b.querySelector('.t');
      var tag = el('span', { class: 'lv lv-tt', text: sg.state === 'cancelled' ? '中止' : '→' + hhmm(s0 + sg.delay) + '頃' });
      if (tEl && tEl.nextSibling) b.insertBefore(tag, tEl.nextSibling); else b.appendChild(tag);
      if (sg.state === 'cancelled') {
        // never marked as running: it does not take place
        b.classList.add('lv-off');
        b.setAttribute('data-s', '100000'); b.setAttribute('data-e', '100000');
      } else {
        b.classList.add('lv-late');
        b.setAttribute('data-s', String(s0 + sg.delay)); b.setAttribute('data-e', String(s1 + sg.delay));
      }
    });
  }

  /* ---------------------------------------------------------------- notices */
  function newsFor(pid) { return visibleNews().filter(function (n) { return n.projects.indexOf(pid) >= 0; }); }
  function openNotice(id) { if (typeof G.openNotice === 'function') G.openNotice(id); else G.go('news'); }
  function newsButton(n) {
    var b = el('button', { type: 'button', class: 'lv-news ' + (n.category === 'important' ? 'imp' : 'prj'), 'data-nid': n.id }, [
      el('span', { class: 'lv-cat', text: n.category === 'important' ? '重要' : '企画情報' }),
      el('span', { class: 'lv-ntitle', text: n.title }),
      el('span', { class: 'lv-when', text: timeText(n.at) }),
      G.icon('arrow')
    ]);
    b.addEventListener('click', function () { openNotice(n.id); });
    return b;
  }

  /* ---------------------------------------------------------------- the notices this device has seen */
  // Kept on this device only: { t: a time of this device's clock up to which every notice has been seen, a: { id: at }
  // the notices seen that are dated after t }. A notice is new while it is dated after t and is not in a with its date.
  // t never comes from a notice: one whose writer's clock ran ahead (dated in the future here) goes into a, so that the
  // notices saved after it are new all the same. Earlier versions kept a time alone, sometimes such a future date: a time
  // ahead of this clock is not trusted (every notice is new once more, until #news is opened).
  var memSeen = null;      // this page's own mark, for when the storage cannot keep it
  function parseSeen(v) {
    if (typeof v !== 'string' || !v) return null;
    var o = null;
    if (v.charAt(0) === '{') { try { o = JSON.parse(v); } catch (e) { o = null; } } else o = { t: v };
    if (!isObj(o) || typeof o.t !== 'string') return null;
    var t = Date.parse(o.t);
    if (isNaN(t) || t > Date.now() + 60000) return null;
    var a = Object.create(null);
    if (isObj(o.a)) for (var k in o.a) if (own(o.a, k) && typeof o.a[k] === 'string') a[k] = o.a[k];
    return { t: t, a: a };
  }
  function readSeen() {
    var v = null;
    try { v = window.localStorage.getItem(SEEN_KEY); } catch (e) { v = null; }
    // the later of the stored mark (another page of the guide may have set it) and this page's own
    var s = parseSeen(v), m = parseSeen(memSeen);
    if (m && (!s || m.t > s.t)) return m;
    if (m && s && m.t === s.t) for (var k in m.a) if (!s.a[k]) s.a[k] = m.a[k];
    return s || { t: 0, a: Object.create(null) };
  }
  function isNew(n, s) { return Date.parse(n.at) > s.t && s.a[n.id] !== n.at; }
  function unseenNews() { var s = readSeen(); return visibleNews().filter(function (n) { return isNew(n, s); }); }
  function markSeen() {
    var s = readSeen();
    // a copy from an earlier visit, shown before the store has answered, may lack notices saved since: until the store's
    // own answer, the notices shown count as seen and the time stays
    var t = confirmed('news') ? Math.max(s.t, Date.now()) : s.t, a = {};
    visibleNews().forEach(function (n) { if (Date.parse(n.at) > t) a[n.id] = n.at; });
    var v = JSON.stringify({ t: new Date(t).toISOString(), a: a });
    memSeen = v;
    try { window.localStorage.setItem(SEEN_KEY, v); } catch (e) { /* kept for this page only (memSeen) */ }
    emit({ type: 'seen', ids: [] });
  }
  // another page of this guide on this device marked the notices as seen (its #news was opened): the bell and the menu
  // of this page follow at once
  window.addEventListener('storage', function (e) {
    if (e.key === SEEN_KEY || e.key === null) emit({ type: 'seen', ids: [] });
  });

  /* ---------------------------------------------------------------- the home tab */
  var homeBox = null;
  function showHome() {
    if (!homeBox) {
      var hero = doc.querySelector('#v-home .hero');
      if (!hero) return;
      homeBox = el('div', { id: 'home-live', class: 'lv-home', hidden: true });
      hero.parentNode.insertBefore(homeBox, hero.nextSibling);
    }
    var kids = [], h = health();
    if (rainOn()) {
      var ps = F.projects.filter(function (p) { return !!placeOf(p); });
      kids.push(el('section', { class: 'lv-banner lv-rain-banner', 'aria-labelledby': 'lv-rain-h' }, [
        el('h2', { id: 'lv-rain-h', class: 'lv-bh' }, [G.icon('umbrella'), '雨天時プログラムで開催しています']),
        el('p', { class: 'lv-bt', text: '次の企画は、雨天時の会場に移動しています。' }),
        el('div', { class: 'lv-moves' }, ps.map(function (p) {
          var b = el('button', { type: 'button', class: 'lv-move', 'data-lvp': p.id }, [el('span', { class: 'lv-mt', text: p.org + ' ' + p.title }),
            el('span', { class: 'lv-mw', text: shortName(p.place) + ' → ' + shortName(placeOf(p)) }), G.icon('arrow')]);
          b.addEventListener('click', function () { G.openProject(p.id, b); });
          return b;
        }))
      ]));
    }
    var imp = visibleNews().filter(function (n) { return n.category === 'important'; }).slice(0, 2);
    if (imp.length) kids.push(el('div', { class: 'lv-imp', role: 'group', 'aria-label': '重要なお知らせ' }, imp.map(newsButton)));
    if (h === 'slow' || h === 'stale') {
      kids.push(el('p', { class: 'lv-health' }, [G.icon('info'), h === 'slow' ? '運営からの最新情報を読み込めていません。' : '運営からの最新情報を確認できていません。表示が古い場合があります。']));
    }
    keepFocus(homeBox, function () { clear(homeBox); kids.forEach(function (k) { homeBox.appendChild(k); }); });
    homeBox.hidden = !kids.length;
  }

  /* ---------------------------------------------------------------- after a change */
  function eachShown(pid) {
    var p = G.projById[pid];
    if (!p) return;
    $$('.card[data-pid="' + pid + '"]').forEach(function (c) { decorateCard(c, p); });
    $$('.pj[data-pid="' + pid + '"]').forEach(function (b) { decorateBlock(b, p); });
  }
  function redecorateAll() {
    $$('.card[data-pid]').forEach(function (c) { var p = G.projById[c.getAttribute('data-pid')]; if (p) decorateCard(c, p); });
    $$('.pj[data-pid]').forEach(function (b) { var p = G.projById[b.getAttribute('data-pid')]; if (p) decorateBlock(b, p); });
  }
  function sheetShows(pids) {
    var s = G.sheet();
    if (!s) return false;
    for (var i = 0; i < pids.length; i++) if (s.node.querySelector('[data-pid="' + pids[i] + '"]')) return true;
    return !!(s.cfg && pids.indexOf(s.cfg.id) >= 0);
  }
  // A change is drawn where it shows now; whatever is drawn later picks it up through the hooks.
  function changed(name, ids) {
    var pids = ids;
    if (name === 'stage') {
      pids = [];
      ids.forEach(function (k) { var pf = perfByKey[k]; if (pf && pids.indexOf(pf.pid) < 0) pids.push(pf.pid); });
    } else if (name === 'settings') pids = F.projects.filter(function (p) { return !!p.rain; }).map(function (p) { return p.id; });
    if (name === 'edits') {
      ids.forEach(applyEdit);
      // the names on the map come from the projects of each room
      ids.forEach(function (pid) { var p = G.projById[pid]; if (p) G.map.relabel(p.place); });
    }
    // the rain programme moves projects (4A and 4B to 第1体育館): the favourites' marks follow them before the away notes are drawn
    if (name === 'settings') { G.map.syncFavs(); syncMarks(); }
    // a corrected text, a new venue or a performance moved or called off changes the whole sheet (its 公演中 and まもなく
    // marks too): it is drawn again where it stands
    if ((name === 'edits' || name === 'settings' || name === 'stage') && sheetShows(name === 'settings' ? pids.concat(rainVenues()) : pids)) refreshSheet();
    keepSheetScroll(function () { if (name === 'news') redecorateAll(); else pids.forEach(eachShown); });
    if (name === 'stage' || name === 'edits' || name === 'settings') {
      if (G.tab() === 'stage' && name !== 'settings') G.renderStage();
      G.refreshNow();
    }
    // the home tab names the moved projects and the notices
    if (name === 'news' || name === 'settings' || name === 'edits') showHome();
    emit({ type: name, ids: ids });
  }
  function rainVenues() { var out = []; F.projects.forEach(function (p) { if (p.rain && out.indexOf(p.rain) < 0) out.push(p.rain); }); return out; }

  /* ---------------------------------------------------------------- writing */
  var readOnly = false;
  // what this page last wrote at a path (without the time), until the store's copy of that document changes: a write of
  // the same thing again is skipped even before the store's answer has come back
  var lastWritten = Object.create(null);
  function keyOf(body) {
    if (body === null) return 'null';
    var x = {};
    for (var k in body) if (k !== 'at') x[k] = body[k];
    return JSON.stringify(x);
  }
  var MSG = {
    denied: function (v) { return '権限がないため' + v + 'できません。'; },
    quota: function () { return '保存できる量の上限に達したため保存できません。使っていないお知らせや画像を削除してから、もう一度お試しください。'; },
    busy: function (v) { return '混み合っているため' + v + 'できませんでした。少し待ってから、もう一度お試しください。'; },
    failed: function (v) { return v + 'できませんでした。もう一度お試しください。'; },
    stopped: function (v) { return v + 'できませんでした。ページを開き直してからお試しください。'; },
    invalid: function () { return '入力内容を確認してください。'; },
    offline: function (v) { return '管理機能に接続できないため' + v + 'できません。'; }
  };
  function failure(outcome, code, verb) { return { outcome: outcome, code: code, message: MSG[outcome](verb || '保存') }; }
  function dbFailure(e, verb) {
    var code = e && e.code ? String(e.code) : 'unavailable';
    if (code === 'invalid_argument' || code === 'transform_error') {
      // a well-formed write refused: this viewer may not write; the controls stay read-only for the rest of the visit
      if (!readOnly) { readOnly = true; window.setTimeout(function () { emit({ type: 'access', ids: [] }); }, 0); }
      return failure('denied', code, verb);
    }
    if (code === 'quota_exceeded') return failure('quota', code, verb);
    if (code === 'resource_exhausted') return failure('busy', code, verb);
    if (STOP_ALL[code] || code === 'queue_overflow') { if (STOP_ALL[code]) window.setTimeout(stopAll, 0); return failure('stopped', code, verb); }
    return failure('failed', code, verb);
  }
  function wait(ms) { return new Promise(function (r) { window.setTimeout(r, ms); }); }
  // one write at a time per document; a write that waits gives its place to a newer one for the same document
  var queues = Object.create(null);
  function writeDoc(path, body, verb) {
    if (emitting) return Promise.reject(failure('failed', 'from_callback', verb));
    if (ext ? !ext.writable() : !db || stopped) return Promise.reject(failure(stopped ? 'stopped' : 'offline', 'no_store', verb));
    if (readOnly) return Promise.reject(failure('denied', 'read_only', verb));
    return new Promise(function (resolve, reject) {
      var q = queues[path] || (queues[path] = { busy: false, next: null });
      if (q.next) { q.next.body = body; q.next.verb = verb; q.next.waiters.push([resolve, reject]); return; }
      q.next = { body: body, verb: verb, waiters: [[resolve, reject]] };
      if (!q.busy) run(path, q);
    });
  }
  function run(path, q) {
    var job = q.next;
    q.next = null;
    q.busy = true;
    var id = path.split('/')[1];
    if (lastWritten[path] === keyOf(job.body)) {
      // the write before this one, to the same document, already said the same
      job.waiters.forEach(function (w) { w[0]({ ok: true, id: id, at: null, unchanged: true }); });
      q.busy = false;
      return;
    }
    (ext ? ext.write(path, job.body, job.verb) : attempt(path, job.body, false)).then(function () {
      lastWritten[path] = keyOf(job.body);
      var res = { ok: true, id: id, at: job.body ? job.body.at : null };
      job.waiters.forEach(function (w) { w[0](res); });
    }, function (e) {
      // (the GitHub source words its own refusals)
      var f = ext && e && e.outcome ? e : dbFailure(e, job.verb);
      job.waiters.forEach(function (w) { w[1](f); });
    }).then(function () {
      q.busy = false;
      if (q.next) run(path, q);
    });
  }
  function attempt(path, body, retried) {
    var p;
    try {
      var ref = db.doc(path);
      p = body === null ? ref.delete() : ref.set(body);
    } catch (e) { return Promise.reject({ code: 'invalid_argument' }); }
    return Promise.resolve(p).then(null, function (e) {
      var code = e && e.code ? String(e.code) : 'unavailable';
      // a transient fault: once more after a short, random pause
      if (!retried && (code === 'unavailable' || !KNOWN_DB[code])) return wait(300 + Math.random() * 700).then(function () { return attempt(path, body, true); });
      throw e;
    });
  }
  function same(a, b) {
    if (!a || !b) return !a && !b;
    var x = {}, y = {}, k;
    for (k in a) if (k !== 'at') x[k] = a[k];
    for (k in b) if (k !== 'at') y[k] = b[k];
    return JSON.stringify(x) === JSON.stringify(y);
  }
  function confirmed(name) { return ext ? ext.confirmed() : subs[name] && subs[name].state === 'live'; }
  // checks the body as a reader would, then writes the whole document
  function save(name, id, body, keepTime) {
    if (!isObj(body)) return Promise.reject(failure('invalid', 'invalid_body'));
    var b = {};
    for (var k in body) if (own(body, k)) b[k] = body[k];
    if (!keepTime || isoTime(b.at) === BAD) b.at = new Date().toISOString();
    var v = validate[name](id, b);
    if (!v) return Promise.reject(failure('invalid', 'invalid_body'));
    if (confirmed(name) && same(v, state[name][id])) return Promise.resolve({ ok: true, id: id, at: state[name][id].at, unchanged: true });
    var out = {};
    if (name === 'news') {
      ['title', 'body', 'category', 'projects', 'title_en', 'body_en', 'at', 'hidden'].forEach(function (f) { out[f] = v[f]; });
    } else if (name === 'status') {
      out.state = v.state; if (v.state === 'wait') out.wait = v.wait; out.note = v.note; out.at = v.at;
    } else if (name === 'stage') {
      out.state = v.state; if (v.state === 'delay') out.delay = v.delay; out.note = v.note; out.at = v.at;
    } else if (name === 'settings') { out.rain = v.rain; out.at = v.at; }
    else if (name === 'edits') { out.title = v.title; out.desc = v.desc; out.note = v.note; out.at = v.at; }
    else if (name === 'images' && ext) { out.file = v.file; out.alt = v.alt; out.at = v.at; }
    else if (name === 'images') { out.asset = v.asset; out.alt = v.alt; out.at = v.at; }
    if (lastWritten[name + '/' + id] === keyOf(out)) return Promise.resolve({ ok: true, id: id, at: null, unchanged: true });
    return writeDoc(name + '/' + id, out, '保存');
  }
  function removeDoc(name, id) {
    if (name === 'news' ? !NEWS_ID.test(String(id)) : name === 'stage' ? !perfByKey[id] : !known(id)) return Promise.reject(failure('invalid', 'invalid_id', '削除'));
    if ((confirmed(name) && !state[name][id]) || lastWritten[name + '/' + id] === 'null') return Promise.resolve({ ok: true, id: id, at: null, unchanged: true });
    return writeDoc(name + '/' + id, null, '削除');
  }
  function newId() { return 'n' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e9).toString(36); }

  /* ---------------------------------------------------------------- the English draft of a notice (sample) */
  var sampleHidden = false;
  var SAMPLE_HIDE = { not_granted: 1, sampling_disabled: 1, not_declared: 1, capability_disabled: 1, capability_removed: 1 };
  var SAMPLE_BUG = { invalid_request: 1, prompt_too_large: 1, transform_error: 1, queue_overflow: 1 };
  var SAMPLE_SAY = {
    rate_limited: '翻訳の依頼が混み合っています。少し待ってから、もう一度お試しください。',
    session_expired: 'ログインの有効期限が切れました。ページを開き直してからお試しください。',
    refused: 'この文章は翻訳できませんでした。英語の欄に直接入力してください。',
    empty_completion: '翻訳の結果が空でした。もう一度お試しください。',
    invalid_json: '翻訳の結果を読み取れませんでした。もう一度お試しください。',
    upstream_error: '翻訳できませんでした。もう一度お試しください。'
  };
  function sampleFailure(e) {
    if (e && e.outcome) return e;
    var code = e && e.code ? String(e.code) : 'upstream_error';
    if (code === 'cancelled') return { outcome: 'cancelled', code: code, message: '' };
    if (SAMPLE_HIDE[code]) { sampleHidden = true; return { outcome: 'hide', code: code, message: '英訳の作成はこの画面では使えません。英語の欄に直接入力してください。' }; }
    if (SAMPLE_BUG[code]) return { outcome: 'bug', code: code, message: '翻訳できませんでした。文章が長すぎる可能性があります。' };
    return { outcome: 'retry', code: code, message: SAMPLE_SAY[code] || SAMPLE_SAY.upstream_error, partial: e && typeof e.text === 'string' ? e.text : '' };
  }
  // The names a notice uses, for the draft: [{ ja, en }] (en: how the English guide writes it, or '' to keep it as written)
  function nameRule(names) {
    var given = [], keep = [];
    (names || []).forEach(function (n) {
      if (!n || typeof n.ja !== 'string' || !n.ja) return;
      if (typeof n.en === 'string' && n.en) given.push('"' + n.ja + '" as "' + n.en + '"'); else keep.push(n.ja);
    });
    var out = 'Proper names (of projects, clubs and places) stay as the guide writes them, so that visitors can find them';
    if (given.length) out += '; write ' + given.join(', ');
    if (keep.length) out += '; keep ' + keep.join(', ') + ' exactly as written in Japanese';
    return out + '; leave any other proper name as it is written.\n';
  }
  function translate(ja, opts) {
    opts = opts || {};
    var title = ja && typeof ja.title === 'string' ? ja.title : '', body = ja && typeof ja.body === 'string' ? ja.body : '';
    var names = ja && Array.isArray(ja.names) ? ja.names : [];
    return use('sample').then(function (s) {
      if (!s || typeof s.json !== 'function' || sampleHidden) throw { outcome: 'hide', code: 'absent', message: '英訳の作成はこの画面では使えません。' };
      var prompt = 'You help the staff of a school festival in Japan (the 35th school festival "Canvas" of Keio Shonan Fujisawa Junior and ' +
        'Senior High School, on 14 and 15 November 2026) put a notice for its visitors into English.\n' +
        'Write natural, polite and plain English for visitors who do not read Japanese. Keep every fact as written: times, dates, ' +
        'numbers and class names such as 4A. Keep the line breaks of the body. Add nothing that the Japanese does not say.\n' +
        nameRule(names) +
        'Answer with one JSON object and nothing else: {"title_en": "<the English title, at most ' + LIMITS.newsTitleEn +
        ' characters>", "body_en": "<the English body, at most ' + LIMITS.newsBodyEn + ' characters; an empty string when the Japanese ' +
        'body is empty>"}\n\n' +
        'Title:\n' + title + '\n\nBody:\n' + body + '\n';
      var o = { modelTier: 'quick' };
      if (opts.signal) o.signal = opts.signal;
      if (typeof opts.onText === 'function') o.onText = opts.onText;
      if (opts.fresh) o.cache = false;
      return s.json(prompt, o);
    }).then(function (r) {
      // nothing in the answer is checked by the platform: the fields asked for (an answer with the plain names is taken too)
      var t0 = isObj(r) ? (typeof r.title_en === 'string' ? r.title_en : r.title) : null;
      var b0 = isObj(r) ? (typeof r.body_en === 'string' ? r.body_en : r.body) : null;
      if (typeof t0 !== 'string' || typeof b0 !== 'string' || !t0.trim()) throw { code: 'invalid_json' };
      var t = t0.trim(), b = b0.replace(/^\s+|\s+$/g, '');
      return { title: t.slice(0, LIMITS.newsTitleEn), body: b.slice(0, LIMITS.newsBodyEn), cut: t.length > LIMITS.newsTitleEn || b.length > LIMITS.newsBodyEn };
    }).then(null, function (e) { throw sampleFailure(e); });
  }

  /* ---------------------------------------------------------------- files (assets) */
  var ASSET_SAY = {
    hide: '画像の保存はこの画面では使えません。',
    quota: '画像を保存できる量の上限に達しているか、今は保存できません。使っていない画像を削除してから、もう一度お試しください。',
    denied: 'この画像は削除できません。',
    busy: '混み合っています。少し待ってから、もう一度お試しください。',
    auth: 'ページを開き直すか、ログインし直してからお試しください。',
    too_large: '画像が大きすぎます。別の画像でお試しください。',
    unsupported: 'この形式の画像は使えません。JPEG、PNG、WebP の画像でお試しください。',
    bug: '画像を保存できませんでした。別の画像でお試しください。',
    failed: '画像を保存できませんでした。もう一度お試しください。'
  };
  var ASSET_OUT = { capability_disabled: 'hide', capability_removed: 'hide', quota_or_state: 'quota', not_uploader: 'denied',
    rate_limited: 'busy', upstream_auth: 'auth', too_large: 'too_large', unsupported_type: 'unsupported', invalid_request: 'bug' };
  function assetFailure(e, verb) {
    if (e && e.outcome) return e;
    var code = e && e.code ? String(e.code) : 'upstream_error', out = ASSET_OUT[code] || 'failed';
    var msg = ASSET_SAY[out];
    if (verb === 'delete' && out === 'failed') msg = '画像を削除できませんでした。もう一度お試しください。';
    return { outcome: out, code: code, message: msg };
  }
  function withAssets(fn, verb) {
    return use('assets').then(function (a) {
      if (!a) throw { outcome: 'hide', code: 'absent', message: ASSET_SAY.hide };
      return (function go(retried) {
        return Promise.resolve().then(function () { return fn(a); }).then(null, function (e) {
          // the only code worth one more try, after a short pause
          if (!retried && e && e.code === 'store_unavailable') return wait(500 + Math.random() * 800).then(function () { return go(true); });
          throw e;
        });
      })(false);
    }).then(null, function (e) { throw assetFailure(e, verb); });
  }
  function upload(blob, type) {
    if (ext) return ext.upload(blob, type);
    return withAssets(function (a) { return a.upload(blob, type ? { type: type } : {}); }, 'upload').then(function (r) {
      if (!r || typeof r.id !== 'string' || !ASSET_ID.test(r.id)) throw assetFailure({ code: 'upstream_error' }, 'upload');
      return { id: r.id, url: r.url, sizeBytes: r.sizeBytes, contentType: r.contentType };
    });
  }
  function deleteAsset(id) {
    if (ext) return IMG_FILE.test(String(id)) ? ext.deleteFile(id) : Promise.reject(assetFailure({ code: 'invalid_request' }, 'delete'));
    if (typeof id !== 'string' || !ASSET_ID.test(id)) return Promise.reject(assetFailure({ code: 'invalid_request' }, 'delete'));
    return withAssets(function (a) { return a.delete(id); }, 'delete');
  }

  /* ---------------------------------------------------------------- the interface */
  // what a caller gets is its own: the list of a notice's projects too (a caller that edits it changes nothing here)
  function copy(o) { var c = {}; for (var k in o) c[k] = Array.isArray(o[k]) ? o[k].slice() : o[k]; return c; }
  var LIVE = window.LIVE = {
    STATES: STATES.map(copy), LIMITS: copy(LIMITS), validate: validate,
    available: function () { return ext ? ext.writable() : !!db && !stopped; },
    health: health,
    on: function (fn) { handlers.push(fn); return function () { var i = handlers.indexOf(fn); if (i >= 0) handlers.splice(i, 1); }; },
    news: function (o) {
      o = o || {};
      var out = [];
      for (var id in state.news) {
        var n = state.news[id];
        if ((o.all || !n.hidden) && (!o.category || n.category === o.category)) out.push(copy(n));
      }
      return out.sort(newestFirst);
    },
    notice: function (id) { return state.news[id] ? copy(state.news[id]) : null; },
    newsFor: function (pid) { return newsFor(pid).map(copy); },
    unseen: function () { return unseenNews().length; },
    unseenNews: function () { return unseenNews().map(copy); },
    markSeen: markSeen,
    status: function (pid) {
      var st = state.status[pid];
      if (!st) return null;
      var o = copy(st); o.label = statusWords(st, false); o.short = statusWords(st, true);
      return o;
    },
    stage: function (key) { var sg = state.stage[key]; if (!sg) return null; var o = copy(sg); o.label = stageWords(sg); return o; },
    stageKey: stageKey,
    performances: function () { return perfs.map(copy); },
    rain: rainOn,
    edit: function (pid) { return state.edits[pid] ? copy(state.edits[pid]) : null; },
    printed: function (pid) { var p = G.projById[pid]; if (!p) return null; var o = printedOf(p); return { title: o.title, desc: o.desc || '', note: o.note || '' }; },
    image: function (pid) { var im = state.images[pid]; if (!im) return null; var o = copy(im); o.url = imageUrl(im.asset); return o; },
    imageUrl: imageUrl,
    updatesFor: function (pids) {
      var out = [];
      (pids || []).forEach(function (pid) {
        var st = state.status[pid];
        if (st) out.push({ kind: 'status', pid: pid, key: pid, text: statusWords(st, false), note: st.note, at: st.at });
        perfs.forEach(function (pf) {
          var sg = pf.pid === pid ? state.stage[pf.key] : null;
          if (sg) out.push({ kind: 'stage', pid: pid, key: pf.key, text: dayText(sg.day) + ' ' + stageWords(sg), note: sg.note, at: sg.at });
        });
      });
      return out.sort(function (a, b) { return Date.parse(b.at) - Date.parse(a.at); });
    },
    timeText: timeText,
    newId: newId,
    isAdmin: (function () {
      var p = null;
      return function () {
        if (!p) p = use('user').then(function (u) {
          if (!u || typeof u.canEdit !== 'function') return false;
          return Promise.resolve(u.canEdit()).then(function (v) { return v === true; }, function () { return false; });
        });
        return p;
      };
    })(),
    readOnly: function () { return readOnly; },
    write: {
      news: function (id, body, o) { return save('news', id || newId(), body, !!(o && o.keepTime)); },
      status: function (pid, body) { return save('status', pid, body); },
      stage: function (key, body) { return save('stage', key, body); },
      rain: function (on) { return save('settings', 'main', { rain: on === true }); },
      edit: function (pid, body) { return save('edits', pid, body); },
      // (the GitHub copy keeps the file's name as file; the admin view gives it as asset)
      image: function (pid, body) { return save('images', pid, ext && isObj(body) && body.file === undefined ? { file: body.asset, alt: body.alt } : body); }
    },
    remove: {
      news: function (id) { return removeDoc('news', id); },
      status: function (pid) { return removeDoc('status', pid); },
      stage: function (key) { return removeDoc('stage', key); },
      edit: function (pid) { return removeDoc('edits', pid); },
      image: function (pid) { return removeDoc('images', pid); }
    },
    use: use,
    translator: function () {
      return use('sample').then(function (s) { return !!s && typeof s.json === 'function' && !sampleHidden; });
    },
    translate: translate,
    upload: upload,
    deleteAsset: deleteAsset,
    // the hooks app.js calls (see liveHook there)
    card: function (node, p, opts) { node._liveOpts = opts || null; if (anyData()) decorateCard(node, p); },
    block: function (node, p) { if (anyData() || health() === 'stale') decorateBlock(node, p); },
    sheet: function (body, cfg) { if (rainOn()) decorateSheet(body, cfg); },
    timetable: function (tt, day) { if (anyData()) decorateStage(tt, day); },
    placeOf: placeOf,
    slot: function (t) {
      var sg = t && t._pid ? slotOf(t._pid, t.day, t.start) : null;
      return !sg ? null : sg.state === 'cancelled' ? { cancelled: true } : { delay: sg.delay };
    },
    // The copy on GitHub Pages (live-github.js) attaches its source here, once, at load; never on the platform. src:
    // { health(), confirmed(), writable(), write(path, body, verb), upload(blob, type), deleteFile(name), imageUrl(name) }.
    // It gets what it needs to show what it read or wrote: take(docs) and healthChanged().
    attach: function (src) {
      if (hasPlatform || ext || !isObj(src)) return null;
      ext = src;
      return { take: takeAll, healthChanged: healthChanged, IMG_FILE: IMG_FILE };
    }
  };
  start();
})();
