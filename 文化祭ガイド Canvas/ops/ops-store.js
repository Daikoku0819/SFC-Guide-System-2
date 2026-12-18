/* 文化祭ガイド Canvas 運営システム: 保存の口（db: 保存先つきのページ / local: この端末だけ / http: 学校サーバー用の形だけ）。 */
/*
  window.OPS.store. Every read and write of the system goes through here; the screens never touch window.claude or
  localStorage for shared data themselves. Documents are JSON objects at <collection>/<id>.

  THE THREE WAYS IN (OPS.config.backend; 'auto': db where window.claude is, local elsewhere)
    db     the page's own database (window.claude.use('db')). Where it is not there (null) the store says so
           (health 'none', 「接続できません」) and never falls back to another way in.
    local  this browser only: localStorage under 'canvas-ops:v1:doc:<path>' (this page's memory where localStorage
           cannot be used). The board's documents (bdmsg, bdhelp, bdqa, bdqok, bdseen, bdqseen) are kept where the
           admin view's trial keeps them ('canvas-sandbox:v1:x:bd/<path>'), so one browser shows one board in both.
           Other tabs of the browser follow at once (the storage event).
    http   the school's server: the same functions, none of them working yet (every call says 'offline').

  init()                       Promise<{ backend, ok }>: finds the way in (the shell calls it once)
  backend()                    'db' | 'local' | 'http' | '' (not known yet)
  health()                     'loading' | 'live' | 'stale' (a copy from an earlier visit is on screen) | 'slow' (no
                               answer after 10 s) | 'none' (no store) | 'error' (a listener ended)
  viewer()                     { owner, edit, write } of the platform's user (db only; null: not told). For hints on
                               the screen only, never for a role.
  watch({ col } | { col, where: [field, '==', value] } | { doc }, next, error) -> off()
                               next({ docs: [{ id, data }], live }) or, for a document, next({ exists, data, live });
                               live false: a copy from an earlier visit. error({ outcome, code, message }, soft): soft:
                               no answer yet after 10 s (the subscription goes on). Subscribe once per screen, end it
                               when the screen goes; at most 20 at a time is the rule of the screens (the store allows 64).
  get(path)                    Promise<body | null>
  list(col)                    Promise<[{ id, data }]>
  set(path, body, opts)        the whole document
  update(path, fields, opts)   nested objects merge, anything else (arrays too) replaces; the document must exist, or
                               opts.create: the body to make it from first (「作ってから足す」: a lease, read, set if
                               missing, update, read again and add once more if the fields are not there)
  remove(path, opts)
                               Promise<{ ok: true }>; rejects { outcome, code, message } (outcome: 'denied' | 'gone' |
                               'too_large' | 'quota' | 'busy' | 'failed' | 'stopped' | 'offline' | 'invalid').
                               One write at a time per document. A write is asked of limitTo's function twice: before
                               it is sent (with the document as this page last saw it) and just before it is written
                               (with the document read again from the store). A transient fault is tried once more.
                               Never call a write from inside a watch callback: it is refused ('from_callback').
  limitTo(fn)                  fn({ path, col, id, kind: 'set'|'update'|'remove', patch, before, after, stage: 'pre'|
                               'commit', create }) -> true, or the Japanese words of the refusal (false: the usual
                               words). before: undefined when this page has not seen the document yet ('pre' only),
                               null when there is none. Without a function every write is refused.
  merge(a, b), bytes(o), MAX   the store's own merge, the size of a body in bytes, the largest body written (250 KiB)
*/
(function () {
  'use strict';
  var O = window.OPS;
  if (!O || O.store) return;
  var U = O.util, isObj = U.isObj, clone = U.clone, merge = U.merge, own = U.own;

  var TIMEOUT = 10000;
  var DOC_RE = /^[a-z]{2,10}\/[A-Za-z0-9_.-]{1,64}$/, COL_RE = /^[a-z]{2,10}$/;
  var BD_COL = /^bd(?:msg|help|qa|qok|seen|qseen)$/;
  var MAX = 250 * 1024;
  var LOCAL_PREFIX = 'canvas-ops:v1:', LOCAL_DOC = LOCAL_PREFIX + 'doc:', BD_PREFIX = 'canvas-sandbox:v1:x:bd/';
  var HOLDER = U.rid('h', 16);
  var KNOWN = { invalid_argument: 1, resource_exhausted: 1, quota_exceeded: 1, unavailable: 1, revoked: 1, not_granted: 1, capability_disabled: 1, capability_removed: 1, transform_error: 1 };
  var STOP = { revoked: 1, not_granted: 1, capability_disabled: 1, capability_removed: 1 };
  var GONE = 'この記録は、まだ作られていないか、削除されました。画面を開き直してください。';

  function fail(outcome, code, message) { return { outcome: outcome, code: code, message: message }; }
  function storeFail(e, verb) {
    if (e && e.outcome) return e;
    var code = e && e.code ? String(e.code) : 'unavailable';
    if (code === 'invalid_argument' || code === 'transform_error') return fail('denied', code, '権限がないため' + verb + 'できません。');
    if (code === 'quota_exceeded') return fail('quota', code, '保存できる量の上限に達したため' + verb + 'できません。総務に連絡してください。');
    if (code === 'resource_exhausted') return fail('busy', code, '混み合っているため' + verb + 'できませんでした。少し待ってから、もう一度お試しください。');
    if (STOP[code] || code === 'queue_overflow') return fail('stopped', code, verb + 'できませんでした。ページを開き直してからお試しください。');
    if (code === 'no_store') return fail('offline', code, '接続できないため' + verb + 'できません。');
    return fail('failed', code, verb + 'できませんでした。もう一度お試しください。');
  }
  function wait(ms) { return new Promise(function (r) { window.setTimeout(r, ms); }); }
  function noop() { /* nothing */ }
  function colOf(path) { return path.slice(0, path.indexOf('/')); }
  function idOf(path) { return path.slice(path.indexOf('/') + 1); }

  /* ---------------------------------------------------------------- the way in: this browser only */
  function localBackend() {
    var ls = null;
    try {
      ls = window.localStorage;
      ls.setItem(LOCAL_PREFIX + 'probe', '1');
      ls.removeItem(LOCAL_PREFIX + 'probe');
    } catch (e) { ls = null; }
    var mem = Object.create(null), subs = [];
    function keyOf(path) { return BD_COL.test(colOf(path)) ? BD_PREFIX + path : LOCAL_DOC + path; }
    function pathOfKey(k) {
      if (typeof k !== 'string') return null;
      var p = k.indexOf(LOCAL_DOC) === 0 ? k.slice(LOCAL_DOC.length) : k.indexOf(BD_PREFIX) === 0 ? k.slice(BD_PREFIX.length) : null;
      return p && DOC_RE.test(p) ? p : null;
    }
    function raw(k) {
      if (!ls) return own(mem, k) ? mem[k] : null;
      try { return ls.getItem(k); } catch (e) { return null; }
    }
    function read(path) {
      var t = raw(keyOf(path)), b = null;
      if (typeof t === 'string') { try { b = JSON.parse(t); } catch (e) { b = null; } }
      return isObj(b) ? b : null;
    }
    function keys() {
      var out = [], k;
      if (ls) { try { for (var i = 0; i < ls.length; i++) { k = ls.key(i); if (k) out.push(k); } } catch (e) { /* none */ } }
      else for (k in mem) out.push(k);
      return out;
    }
    function listCol(col) {
      var out = [];
      keys().forEach(function (k) {
        var p = pathOfKey(k);
        if (!p || colOf(p) !== col) return;
        var b = read(p);
        if (b) out.push({ id: idOf(p), data: b });
      });
      out.sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
      return out;
    }
    function put(path, body) {
      var k = keyOf(path), t = JSON.stringify(body);
      if (!ls) { mem[k] = t; return; }
      try { ls.setItem(k, t); } catch (e) {
        var full = !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);
        throw { code: full ? 'quota_exceeded' : 'unavailable' };
      }
    }
    function drop(path) {
      var k = keyOf(path);
      if (!ls) { delete mem[k]; return; }
      try { ls.removeItem(k); } catch (e) { /* gone already */ }
    }
    function tell(s) {
      if (s.dead) return;
      if (s.q.doc) { var b = read(s.q.doc); s.next({ exists: !!b, data: b, live: true }); return; }
      var docs = listCol(s.q.col);
      if (s.q.where) docs = docs.filter(function (x) { return x.data[s.q.where[0]] === s.q.where[2]; });
      s.next({ docs: docs, live: true });
    }
    function changed(path) {
      subs.slice().forEach(function (s) {
        if (s.dead) return;
        if (path === null || (s.q.doc ? s.q.doc === path : colOf(path) === s.q.col)) window.setTimeout(function () { tell(s); }, 0);
      });
    }
    window.addEventListener('storage', function (ev) {
      if (ev.key === null) { changed(null); return; }
      var p = pathOfKey(ev.key);
      if (p) changed(p);
    });
    function soon(fn) { return new Promise(function (resolve, reject) { window.setTimeout(function () { try { resolve(fn()); } catch (e) { reject(e); } }, 0); }); }
    return {
      name: 'local', persistent: !!ls,
      watch: function (q, next) {
        var s = { q: q, next: next, dead: false };
        subs.push(s);
        window.setTimeout(function () { tell(s); }, 0);
        return function () { s.dead = true; var i = subs.indexOf(s); if (i >= 0) subs.splice(i, 1); };
      },
      get: function (path) { return soon(function () { return read(path); }); },
      list: function (col) { return soon(function () { return listCol(col); }); },
      set: function (path, body) { return soon(function () { put(path, body); changed(path); }); },
      update: function (path, body) {
        return soon(function () {
          var cur = read(path);
          if (!cur) throw { code: 'invalid_argument' };
          put(path, merge(cur, body));
          changed(path);
        });
      },
      remove: function (path) { return soon(function () { drop(path); changed(path); }); },
      lease: function () { return Promise.resolve(true); }
    };
  }

  /* ---------------------------------------------------------------- the way in: the page's database */
  function dbBackend(d) {
    function body(s) { var b = s && s.exists ? s.data() : null; return isObj(b) ? clone(b) : null; }
    function docsOf(snap) {
      var docs = [];
      (snap && snap.docs || []).forEach(function (x) { if (x.exists === false) return; var b = x.data(); if (isObj(b)) docs.push({ id: x.id, data: clone(b) }); });
      return docs;
    }
    return {
      name: 'db', persistent: true,
      watch: function (q, next, error) {
        var ref = q.doc ? d.doc(q.doc) : q.where ? d.collection(q.col).where(q.where[0], '==', q.where[2]) : d.collection(q.col);
        return ref.onSnapshot(function (snap) {
          var live = !(snap.metadata && snap.metadata.fromCache);
          if (q.doc) { var b = body(snap); next({ exists: !!b, data: b, live: live }); return; }
          next({ docs: docsOf(snap), live: live });
        }, error);
      },
      get: function (path) { return Promise.resolve(d.doc(path).get()).then(body); },
      list: function (col) { return Promise.resolve(d.collection(col).get()).then(docsOf); },
      set: function (path, b) { return Promise.resolve(d.doc(path).set(b)); },
      update: function (path, b) { return Promise.resolve(d.doc(path).update(b)); },
      remove: function (path) { return Promise.resolve(d.doc(path)['delete']()); },
      // a short cooperative lease while a document is made (not a lock: it only keeps two makers apart)
      lease: function (path) {
        var ref = d.doc(path);
        if (typeof ref.acquire !== 'function') return Promise.resolve(true);
        return Promise.resolve(ref.acquire({ holder: HOLDER, ttlMs: 8000 })).then(function (r) { return !!(r && r.acquired); }, function () { return true; });
      }
    };
  }

  /* ---------------------------------------------------------------- the way in: the school's server (a shape only) */
  function httpBackend() {
    function no() { return Promise.reject({ code: 'no_store' }); }
    return { name: 'http', persistent: false, watch: function (q, next, error) { window.setTimeout(function () { error({ code: 'no_store' }); }, 0); return noop; },
      get: no, list: no, set: no, update: no, remove: no, lease: no };
  }

  /* ---------------------------------------------------------------- finding the way in */
  var B = null, name = '', readyP = null, viewerInfo = null, noStore = false;
  function init() {
    if (readyP) return readyP;
    var want = O.config.backend;
    if (want === 'auto') want = window.claude && typeof window.claude.use === 'function' ? 'db' : 'local';
    name = want;
    if (want === 'local') { B = localBackend(); readyP = Promise.resolve(); }
    else if (want === 'http') { B = httpBackend(); noStore = true; readyP = Promise.resolve(); }
    else {
      var use = window.claude && typeof window.claude.use === 'function' ? function (n) { try { return Promise.resolve(window.claude.use(n)).then(null, function () { return null; }); } catch (e) { return Promise.resolve(null); } } : function () { return Promise.resolve(null); };
      readyP = use('db').then(function (d) {
        if (!d) { noStore = true; return; }
        B = dbBackend(d);
        // who the platform says is looking (for hints only)
        use('user').then(function (u) {
          if (!u) return;
          Promise.all([u.isOwner(), u.canEdit(), typeof u.can === 'function' ? u.can('data.write') : null]).then(function (a) {
            viewerInfo = { owner: a[0] === true, edit: a[1] === true, write: a[2] === true ? true : a[2] === false ? false : null };
            O.emit('status', health());
          }, noop);
        });
      });
    }
    readyP = readyP.then(function () { tellHealth(); return { backend: name, ok: !!B && !noStore }; });
    return readyP;
  }

  /* ---------------------------------------------------------------- health */
  var watches = [], lastHealth = '';
  function health() {
    if (!readyP) return 'loading';
    if (noStore) return 'none';
    if (!B) return 'loading';
    var worst = 0;   // 0 live, 1 loading, 2 stale, 3 slow, 4 error
    watches.forEach(function (w) {
      var n = w.state === 'dead' ? 4 : w.state === 'slow' ? 3 : w.state === 'cache' ? 2 : w.state === 'wait' ? 1 : 0;
      if (n > worst) worst = n;
    });
    return ['live', 'loading', 'stale', 'slow', 'error'][worst];
  }
  function tellHealth() {
    var h = health();
    if (h === lastHealth) return;
    lastHealth = h;
    O.emit('status', h);
  }

  /* ---------------------------------------------------------------- reading */
  var seen = Object.create(null);   // path -> the body this page last saw (null: none)
  var emitting = 0;
  function checkQuery(q) {
    if (!isObj(q)) throw new TypeError('OPS.store.watch: query');
    if (q.doc ? !DOC_RE.test(String(q.doc)) : !COL_RE.test(String(q.col))) throw new TypeError('OPS.store.watch: bad path');
    if (q.where && !(Array.isArray(q.where) && q.where.length === 3 && typeof q.where[0] === 'string' && q.where[1] === '==')) throw new TypeError('OPS.store.watch: where');
  }
  function watch(q, next, error) {
    checkQuery(q);
    if (typeof next !== 'function') throw new TypeError('OPS.store.watch: next');
    var w = { q: q, state: 'wait', off: null, timer: 0 };
    watches.push(w);
    function call(fn, a, b) {
      emitting += 1;
      try { fn(a, b); } catch (e) { window.setTimeout(function () { throw e; }, 0); }
      emitting -= 1;
    }
    function stopTimer() { if (w.timer) { window.clearTimeout(w.timer); w.timer = 0; } }
    function end(f) {
      if (w.state === 'off') return;
      stopTimer();
      w.state = 'dead';
      tellHealth();
      if (error) call(error, f, false);
    }
    w.timer = window.setTimeout(function () {
      w.timer = 0;
      if (w.state !== 'wait' && w.state !== 'cache') return;
      w.state = 'slow';
      tellHealth();
      if (error) call(error, fail('slow', 'timeout', '読み込めません。電波を確認して、もう一度開いてください。'), true);
    }, TIMEOUT);
    (readyP || init()).then(function () {
      if (w.state === 'off') return;
      if (!B || noStore) { end(fail('offline', 'no_store', '接続できません。')); return; }
      try {
        w.off = B.watch(q, function (snap) {
          if (w.state === 'off' || w.state === 'dead') return;
          if (snap.live) { stopTimer(); w.state = 'live'; } else if (w.state === 'wait') w.state = 'cache';
          if (q.doc) seen[q.doc] = snap.exists ? clone(snap.data) : null;
          else if (!q.where) snap.docs.forEach(function (x) { seen[q.col + '/' + x.id] = clone(x.data); });
          tellHealth();
          call(next, snap);
        }, function (e) {
          var code = e && e.code ? String(e.code) : 'unavailable';
          end(code === 'no_store' ? fail('offline', code, '接続できません。') : code === 'resource_exhausted' ? fail('busy', code, '読み込めません。開いている画面を減らしてから、ページを開き直してください。') : fail('failed', code, '読み込めませんでした。ページを開き直してください。'));
        });
      } catch (e) { end(fail('failed', 'bad_ref', '読み込めませんでした。')); }
    });
    return function () {
      if (w.state === 'off') return;
      stopTimer();
      w.state = 'off';
      var i = watches.indexOf(w);
      if (i >= 0) watches.splice(i, 1);
      if (w.off) { try { w.off(); } catch (e) { /* gone */ } }
      tellHealth();
    };
  }
  function ready() { return (readyP || init()).then(function () { if (!B || noStore) throw fail('offline', 'no_store', '接続できません。'); }); }
  function get(path) {
    if (!DOC_RE.test(String(path))) return Promise.reject(fail('invalid', 'invalid_path', '読み込めませんでした。'));
    return ready().then(function () { return B.get(path); }).then(function (b) { seen[path] = b ? clone(b) : null; return b; }, function (e) { throw storeFail(e, '読み込み'); });
  }
  function list(col) {
    if (!COL_RE.test(String(col))) return Promise.reject(fail('invalid', 'invalid_path', '読み込めませんでした。'));
    return ready().then(function () { return B.list(col); }).then(function (docs) {
      docs.forEach(function (x) { seen[col + '/' + x.id] = clone(x.data); });
      return docs;
    }, function (e) { throw storeFail(e, '読み込み'); });
  }

  /* ---------------------------------------------------------------- writing */
  var limit = null, queues = Object.create(null);
  function limitTo(fn) { limit = typeof fn === 'function' ? fn : null; }
  function asked(w, verb) {
    var r = false;
    try { r = limit ? limit(w) : false; } catch (e) { r = false; window.setTimeout(function () { throw e; }, 0); }
    if (r === true) return null;
    return fail('denied', 'role', typeof r === 'string' && r ? r : 'この内容を' + (verb === '削除' ? '削除' : '変更') + 'する権限がありません。');
  }
  function enqueue(path, job) {
    var p = (queues[path] || Promise.resolve()).then(job);
    queues[path] = p.then(noop, noop);
    return p;
  }
  // a transient fault: once more after a short, random pause
  function attempt(fn, verb) {
    return Promise.resolve().then(fn).then(null, function (e) {
      if (e && e.outcome) throw e;
      var code = e && e.code ? String(e.code) : 'unavailable';
      if (code === 'unavailable' || !KNOWN[code]) return wait(300 + Math.random() * 700).then(fn).then(null, function (e2) { throw storeFail(e2, verb); });
      throw storeFail(e, verb);
    });
  }
  function there(b) { return isObj(b); }
  function write(kind, path, body, opts) {
    opts = opts || {};
    var verb = kind === 'remove' ? '削除' : '保存';
    path = String(path);
    if (!DOC_RE.test(path)) return Promise.reject(fail('invalid', 'invalid_path', '入力内容を確認してください。'));
    if (kind !== 'remove' && !isObj(body)) return Promise.reject(fail('invalid', 'invalid_body', '入力内容を確認してください。'));
    if (emitting) return Promise.reject(fail('failed', 'from_callback', verb + 'できませんでした。もう一度お試しください。'));
    var col = colOf(path), id = idOf(path), base = kind === 'update' && isObj(opts.create) ? opts.create : null;
    body = kind === 'remove' ? null : clone(body);
    function question(stage, before) {
      var after = kind === 'remove' ? null : kind === 'set' ? body : merge(there(before) ? before : base || {}, body);
      return { path: path, col: col, id: id, kind: kind, patch: kind === 'update' ? clone(body) : null, before: before === undefined ? undefined : before ? clone(before) : null,
        after: after ? clone(after) : null, stage: stage, create: kind === 'update' && !!base && before !== undefined && !there(before) };
    }
    return ready().then(function () {
      // 1. before it is sent: the document as this page last saw it (undefined: not seen)
      var was = opts.was !== undefined ? opts.was : own(seen, path) ? seen[path] : undefined;
      var no = asked(question('pre', was), verb);
      if (no) throw no;
      return enqueue(path, function () {
        // 2. just before it is written: the document as the store has it now
        var makes = false, stored = null;
        return attempt(function () { return B.get(path); }, verb).then(function (now) {
          now = there(now) ? now : null;
          stored = now;
          if (kind === 'update' && !now && !base) throw fail('gone', 'gone', GONE);
          var q = question('commit', now), no2 = asked(q, verb);
          if (no2) throw no2;
          if (q.after && U.bytes(q.after) > MAX) throw fail('too_large', 'too_large', 'この記録は大きくなったため、これ以上書き込めません。総務に連絡してください。');
          if (kind === 'remove') return attempt(function () { return B.remove(path); }, verb);
          if (kind === 'set') return attempt(function () { return B.set(path, clone(body)); }, verb);
          if (now && now.v != null) return attempt(function () { return B.update(path, clone(body)); }, verb);
          if (!base) return attempt(function () { return B.update(path, clone(body)); }, verb);
          // 「作ってから足す」: a lease, the document read again, made if it is still not there, then the fields
          makes = true;
          return B.lease(path).then(function (got) { return got ? null : wait(600 + Math.random() * 600); }).then(function () {
            return attempt(function () { return B.get(path); }, verb);
          }).then(function (again) {
            if (there(again) && again.v != null) return null;
            return attempt(function () { return B.set(path, merge(there(again) ? again : {}, base)); }, verb);
          }).then(function () {
            return attempt(function () { return B.update(path, clone(body)); }, verb);
          });
        }).then(function () {
          if (!makes) return null;
          // two devices may have made it at the same moment: the fields once more if they are not there
          return attempt(function () { return B.get(path); }, verb).then(function (after) {
            if (there(after) && U.contains(after, body)) return null;
            return attempt(function () { return there(after) ? B.update(path, clone(body)) : B.set(path, merge(base, body)); }, verb);
          });
        }).then(function () {
          // what this page now takes the document to be (a watch, where there is one, says it again)
          if (kind === 'remove') seen[path] = null;
          else if (kind === 'set') seen[path] = clone(body);
          else if (makes) delete seen[path];
          else seen[path] = merge(stored || {}, body);
          return { ok: true };
        });
      });
    }).then(null, function (e) { throw storeFail(e, verb); });
  }

  O.store = {
    init: init, backend: function () { return name; }, health: health, viewer: function () { return viewerInfo ? clone(viewerInfo) : null; },
    persistent: function () { return !!B && B.persistent !== false; },
    watch: watch, get: get, list: list,
    set: function (path, body, opts) { return write('set', path, body, opts); },
    update: function (path, fields, opts) { return write('update', path, fields, opts); },
    remove: function (path, opts) { return write('remove', path, null, opts); },
    limitTo: limitTo, merge: merge, bytes: U.bytes, MAX: MAX, DOC_RE: DOC_RE, COL_RE: COL_RE, TIMEOUT: TIMEOUT
  };
})();
