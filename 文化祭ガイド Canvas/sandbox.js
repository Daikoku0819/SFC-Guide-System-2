/* 文化祭ガイド Canvas: お試し版（管理画面をログインなしで開き、変更をこのブラウザにだけ保存する）。 */
/*
  THE TRIAL (お試し版). People who test the trial copy of the guide open the admin view (#admin) freely, with no login,
  no password, no GitHub token and no editor check, and every change they make is kept in this browser only. The real
  guide (the platform's store on claude.ai, the GitHub copy's live/data.json) is never read, written or contacted.

  WHEN: only when the page set window.ADMIN_SANDBOX = true before live.js loaded. index.html never sets it: the trial
  copy gets the line <script>window.ADMIN_SANDBOX = true;</script> when it is published. Without it this file does
  nothing at all, and neither do the few lines of live.js, live-github.js, topbar.js and admin.js that ask for it.
  Loaded right after live.js and before live-github.js (which steps aside in the trial).

  WHAT IT DOES
    - live.js treats the platform as absent (no db, user, assets or sample, whatever window.claude offers); this file
      attaches itself as LIVE's source (LIVE.attach, the same way as the GitHub copy) and keeps the documents of
      live.js's DATA in localStorage. Every write goes through LIVE's own validate() and limits, as on the platform.
      The documents are read back at load, so the visitors' screens of this browser show the changes (notices, status,
      stage, rain, corrections, images); other tabs of the same browser follow at once (the storage event).
    - images/<pid> is { file, alt, at } as on the GitHub copy (file: LIVE's IMG_FILE pattern, i<time>-<random>.webp);
      the picture itself (the admin view's 600 x 600 square) is kept as a data: address under its file name.
    - LIVE.isAdmin() is true (the admin view opens at once with every section), LIVE.translator() is false (英訳を作成
      is not offered; the admin view says so where its button would be; the English fields stay editable by hand).
    - Where localStorage cannot be used (a private window that refuses it, a frame without storage) the same happens in
      this page's memory: everything is gone when the page is closed, and the notice at the top of the admin view says so.

  LOCALSTORAGE (one prefix, PREFIX = 'canvas-sandbox:v1:'; nothing else of the trial is stored elsewhere)
    canvas-sandbox:v1:doc:<collection>/<id>   the JSON body of one LIVE document, e.g. doc:news/n…, doc:status/c-1a,
                                              doc:stage/s-ess_sat_1300, doc:settings/main, doc:edits/c-1d, doc:images/c-1a
    canvas-sandbox:v1:img:<file>              data:image/webp;base64,… (or jpeg, png) of an image document's file
    canvas-sandbox:v1:x:<key>                 SANDBOX.set(key, value) of the features built on top of the trial (JSON)
    canvas-sandbox:v1:role                    { role, projectId } of SANDBOX.setRole
    canvas-sandbox:v1:seen                    live.js's marks of the notices seen (sfcfes35.newsSeen of the real guide)
  CAPS: one image at most MAX_IMG (300 KB of picture; the admin view makes about 150 KB at most; a new picture may pass
  MAX_TOTAL by the size of the largest one kept, as a replace saves the new one before it deletes the old); one SANDBOX.set value at
  most MAX_VALUE characters of JSON; everything under the prefix at most MAX_TOTAL (4,000,000 characters, keys
  included: about 8 MB as the browser counts, under the usual 5 million characters of one site's localStorage, which
  the guide's own few keys share). A write that would pass the cap, or that the browser refuses as full, changes nothing
  (each document and each picture is one setItem, which is all or nothing) and rejects with outcome 'quota' and the
  Japanese sentence FULL; an image whose document could not be written is taken back by the admin view (deleteAsset).
  A picture without a document older than 10 minutes (a tab closed between the upload and the save) is removed at load.

  window.SANDBOX (only in the trial; absent otherwise: check window.SANDBOX && window.SANDBOX.on === true)
    on                     true (the flag; the listener is listen(fn), as on cannot be both)
    persistent             true when localStorage works (false: this page's memory only)
    PREFIX                 'canvas-sandbox:v1:'
    get(key)               the value kept under x:<key> (parsed JSON), or null. key: A-Z a-z 0-9 _ . : / -, 1-128
    set(key, value)        { ok: true } or { ok: false, outcome: 'invalid'|'too_large'|'quota'|'failed', message }
                           (message: a short Japanese sentence for a form's status line). Synchronous.
    remove(key)            { ok: true }
    list(prefix)           [{ key, value }] of every x: key that starts with prefix ('' or none: all), by key
    listen(fn) -> off()    fn({ type: 'set'|'remove'|'clear'|'role', key, value, role, local }) after each change of an
                           x: key or of the role, from this page (local: true, called just after, never inside set) or
                           from another tab of this browser (local: false); 'clear': everything was cleared
    role()                 { role: one of ROLES, projectId: <project id>|null }; default 総務
    setRole({ role, projectId })   { ok: true, role } or { ok: false, outcome: 'invalid', message }. 企画責任者 needs a
                           projectId the guide knows; the others keep projectId null
    ROLES                  ['総務', '一般セクションサブリーダー', …, '技術セクションサブリーダー', '企画責任者']
                           (the words of LIVE.roles). role() and setRole also take 'サブリーダー（セクション未設定）'
                           (the サブリーダー of before the sections, not in ROLES; a kept 'サブリーダー' reads as it)
    usage()                { used, max } in characters
    clear()                removes every key under the prefix (no question asked; the admin view's button asks first)
    notice({ ask })        the line at the top of the admin view (admin.js calls it once). ask(o) -> Promise<boolean>:
                           the admin view's own small dialog ({ title, text, yes, danger }); window.confirm without it
    addNoticeTool(fn)      fn(node) puts a control of a later feature (e.g. 「役割を試す」) in the notice line's tool
                           place (.sbx-tools); called for the line already built and for any built later
  Tests only: window.__LIVE_TEST.sandboxMax (characters) set before the page loads lowers MAX_TOTAL.
*/
(function () {
  'use strict';

  var G = window.GUIDE, L = window.LIVE, doc = document;
  if (window.ADMIN_SANDBOX !== true || !G || !L || typeof L.attach !== 'function' || window.SANDBOX) return;
  var el = G.el;
  var TEST = window.__LIVE_TEST || {};

  var PREFIX = 'canvas-sandbox:v1:';
  var DOC = PREFIX + 'doc:', IMG = PREFIX + 'img:', X = PREFIX + 'x:', ROLE_KEY = PREFIX + 'role';
  var MAX_TOTAL = TEST.sandboxMax > 0 ? TEST.sandboxMax : 4000000, MAX_IMG = 300 * 1024, MAX_VALUE = 200000;
  var GC_AGE = 10 * 60000;
  var DOC_KEY = /^(?:news|status|stage|settings|edits|images)\/[A-Za-z0-9_-]{1,64}$/;
  var X_KEY = /^[A-Za-z0-9_.:\/-]{1,128}$/;
  var DATA_URL = /^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+\/=]+$/;
  var EXT = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' };
  // (the words of LIVE.roles, in its order. The サブリーダー of before the sections: SUB, not offered; a role kept from
  // then (サブリーダー) reads as SUB, never as 総務)
  var ROLES = ['総務', '一般セクションサブリーダー', '施設セクションサブリーダー', 'ステージセクションサブリーダー', 'メディアセクションサブリーダー', '技術セクションサブリーダー', '企画責任者'];
  var SUB = 'サブリーダー（セクション未設定）', OLD_SUB = 'サブリーダー';
  var FULL = 'このブラウザに保存できる量の上限に達したため、保存できませんでした。使っていない画像やお知らせを削除するか、「お試しの変更をすべて消す」で消してから、もう一度お試しください。';
  var NOTE = 'お試し版: 変更はこのブラウザにだけ保存されます。本番のガイドには反映されません。';

  function isObj(b) { return !!b && typeof b === 'object' && !Array.isArray(b); }
  function later(fn) { window.setTimeout(fn, 0); }
  function parse(t) { if (typeof t !== 'string') return null; try { return JSON.parse(t); } catch (e) { return null; } }

  /* ---------------------------------------------------------------- the storage (localStorage, else this page's memory) */
  var ls = null;
  try {
    ls = window.localStorage;
    ls.setItem(PREFIX + 'probe', '1');
    ls.removeItem(PREFIX + 'probe');
  } catch (e) { ls = null; }
  var mem = Object.create(null);
  function sget(k) {
    if (!ls) return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null;
    try { return ls.getItem(k); } catch (e) { return null; }
  }
  function skeys() {
    var out = [], k;
    if (ls) {
      try { for (var i = 0; i < ls.length; i++) { k = ls.key(i); if (k && k.indexOf(PREFIX) === 0) out.push(k); } } catch (e) { /* none */ }
    } else for (k in mem) out.push(k);
    return out.sort();
  }
  function used() {
    var n = 0;
    skeys().forEach(function (k) { var v = sget(k); n += k.length + (v ? v.length : 0); });
    return n;
  }
  function isFull(e) {
    return !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014);
  }
  // all or nothing: throws { full: true } (over the cap, or the browser's storage is full) or { failed: true }.
  // slack: characters the write may pass the cap by (a new picture, which the admin view saves before it deletes the
  // old one: a replace that fits once the old one is gone is not refused; the browser's own quota still guards)
  function sset(k, v, slack) {
    var old = sget(k);
    if (used() - (old === null ? 0 : k.length + old.length) + k.length + v.length > MAX_TOTAL + (slack || 0)) throw { full: true };
    if (!ls) { mem[k] = v; return; }
    try { ls.setItem(k, v); } catch (e) { throw isFull(e) ? { full: true } : { failed: true }; }
  }
  function sremove(k) {
    if (!ls) { delete mem[k]; return; }
    try { ls.removeItem(k); } catch (e) { /* gone already */ }
  }

  /* ---------------------------------------------------------------- the documents */
  function readDocs() {
    var docs = {};
    skeys().forEach(function (k) {
      if (k.indexOf(DOC) !== 0) return;
      var path = k.slice(DOC.length), b = parse(sget(k));
      if (DOC_KEY.test(path) && isObj(b)) docs[path] = b;
    });
    return docs;
  }
  var hooks = null, refreshing = false;
  // what is kept now, to the screens (live.js checks each document, and draws only what changed)
  function refresh() { if (hooks) hooks.take(readDocs()); }
  function refreshSoon() {
    if (refreshing) return;
    refreshing = true;
    later(function () { refreshing = false; refresh(); });
  }
  function fail(e, verb, what) {
    if (e && e.full) return { outcome: 'quota', code: 'sandbox_full', message: FULL };
    return { outcome: 'failed', code: 'sandbox_failed', message: (what === 'image' ? '画像を' : '') + verb + 'できませんでした。もう一度お試しください。' };
  }
  // the size of the picture an image document names now, when the new body names another: the admin view deletes it
  // right after this write, so the write may pass the cap by that much
  function oldPicture(path, body) {
    if (String(path).indexOf('images/') !== 0 || !isObj(body)) return 0;
    var cur = parse(sget(DOC + path)), pic;
    if (!isObj(cur) || typeof cur.file !== 'string' || cur.file === body.file) return 0;
    pic = sget(IMG + cur.file);
    return pic === null ? 0 : IMG.length + cur.file.length + pic.length;
  }
  function write(path, body, verb) {
    verb = verb || '保存';
    return new Promise(function (resolve, reject) {
      if (!DOC_KEY.test(String(path))) { reject({ outcome: 'invalid', code: 'invalid_path', message: '入力内容を確認してください。' }); return; }
      try {
        if (body === null) sremove(DOC + path); else sset(DOC + path, JSON.stringify(body), oldPicture(path, body));
      } catch (e) { reject(fail(e, verb)); return; }
      // shown after the caller's click has run its course, as a store's answer would come
      later(function () { refresh(); resolve(); });
    });
  }

  /* ---------------------------------------------------------------- the pictures */
  var imgCache = Object.create(null);
  function newName(type) {
    var r = '';
    for (var i = 0; i < 6; i++) r += Math.floor(Math.random() * 36).toString(36);
    return 'i' + Date.now().toString(36) + '-' + r + '.' + EXT[type];
  }
  function dataUrl(blob, type) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () {
        var s = String(fr.result), i = s.indexOf(',');
        resolve(i >= 0 ? 'data:' + type + ';base64,' + s.slice(i + 1) : '');
      };
      fr.onerror = function () { reject({ failed: true }); };
      fr.readAsDataURL(blob);
    });
  }
  // the largest picture an image document names: a new picture may pass the cap by that much, as it may replace that one
  // (the admin view deletes the old picture once the new document is saved; a picture for a project without one does not
  // fit, and its document is then refused too, and the admin view takes the picture back)
  function biggestPicture() {
    var docs = readDocs(), n = 0, p, pic;
    for (p in docs) {
      if (p.indexOf('images/') !== 0 || typeof docs[p].file !== 'string') continue;
      pic = sget(IMG + docs[p].file);
      if (pic !== null) n = Math.max(n, IMG.length + docs[p].file.length + pic.length);
    }
    return n;
  }
  function upload(blob, type) {
    type = type || (blob && blob.type) || '';
    if (!EXT[type]) return Promise.reject({ outcome: 'unsupported', code: 'unsupported_type', message: 'この形式の画像は使えません。JPEG、PNG、WebP の画像でお試しください。' });
    if (!blob || blob.size > MAX_IMG) return Promise.reject({ outcome: 'too_large', code: 'too_large', message: 'お試し版で保存できる画像は、1枚300KBまでです。別の画像でお試しください。' });
    return dataUrl(blob, type).then(function (url) {
      if (!DATA_URL.test(url)) throw { failed: true };
      var name = newName(type);
      sset(IMG + name, url, biggestPicture());
      imgCache[name] = url;
      return { id: name, url: url, sizeBytes: blob.size, contentType: type };
    }).then(null, function (e) { throw fail(e, '保存', 'image'); });
  }
  function deleteFile(name) {
    if (!hooks || !hooks.IMG_FILE.test(String(name))) return Promise.reject({ outcome: 'failed', code: 'invalid_request', message: '画像のファイルを削除できませんでした。' });
    var had = sget(IMG + name) !== null;
    sremove(IMG + name);
    delete imgCache[name];
    return Promise.resolve({ deleted: had });
  }
  function imageUrl(name) {
    var s = String(name);
    if (!hooks || !hooks.IMG_FILE.test(s)) return '';
    if (!imgCache[s]) { var v = sget(IMG + s); if (v && DATA_URL.test(v)) imgCache[s] = v; }
    return imgCache[s] || '';
  }
  // pictures that no document names, left by a tab closed between its upload and its save (not the ones of a moment ago:
  // another tab may be about to save its own)
  function sweep() {
    var docs = readDocs(), named = Object.create(null), now = Date.now();
    for (var p in docs) if (p.indexOf('images/') === 0 && typeof docs[p].file === 'string') named[docs[p].file] = true;
    skeys().forEach(function (k) {
      if (k.indexOf(IMG) !== 0) return;
      var name = k.slice(IMG.length), m = /^i([0-9a-z]+)-/.exec(name), t = m ? parseInt(m[1], 36) : 0;
      if (!named[name] && (!t || now - t > GC_AGE)) sremove(k);
    });
  }

  /* ---------------------------------------------------------------- attach to LIVE */
  hooks = L.attach({
    health: function () { return 'live'; },
    confirmed: function () { return true; },
    writable: function () { return true; },
    write: write,
    upload: upload,
    deleteFile: deleteFile,
    imageUrl: imageUrl
  });
  if (!hooks) return;
  try { sweep(); } catch (e) { /* kept as it is */ }

  /* ---------------------------------------------------------------- the API for the features built on the trial */
  var listeners = [];
  function tell(ev) {
    listeners.slice().forEach(function (fn) { try { fn(ev); } catch (e) { window.setTimeout(function () { throw e; }, 0); } });
  }
  function tellSoon(ev) { later(function () { tell(ev); }); }
  function xkey(key) { return typeof key === 'string' && X_KEY.test(key) ? X + key : null; }
  function get(key) { var k = xkey(key); return k ? parse(sget(k)) : null; }
  // over: characters the value may pass MAX_VALUE by (live.js: the small record of a long thread's deletion)
  function set(key, value, over) {
    var k = xkey(key), t;
    if (!k) return { ok: false, outcome: 'invalid', message: '保存する名前を確認してください。' };
    try { t = JSON.stringify(value); } catch (e) { t = undefined; }
    if (typeof t !== 'string') return { ok: false, outcome: 'invalid', message: '入力内容を確認してください。' };
    if (t.length > MAX_VALUE + (over > 0 ? over : 0)) return { ok: false, outcome: 'too_large', message: 'お試し版で一度に保存できる量を超えています。内容を短くしてから、もう一度お試しください。' };
    try { sset(k, t); } catch (e) { var f = fail(e, '保存'); return { ok: false, outcome: f.outcome, message: f.message }; }
    tellSoon({ type: 'set', key: key, value: parse(t), local: true });
    return { ok: true };
  }
  function remove(key) {
    var k = xkey(key);
    if (!k) return { ok: false, outcome: 'invalid', message: '保存する名前を確認してください。' };
    sremove(k);
    tellSoon({ type: 'remove', key: key, value: null, local: true });
    return { ok: true };
  }
  function list(prefix) {
    var pre = X + (typeof prefix === 'string' ? prefix : '');
    return skeys().filter(function (k) { return k.indexOf(pre) === 0; }).map(function (k) { return { key: k.slice(X.length), value: parse(sget(k)) }; });
  }
  function cleanRole(r) {
    if (isObj(r) && (r.role === SUB || r.role === OLD_SUB)) return { role: SUB, projectId: null };
    if (!isObj(r) || ROLES.indexOf(r.role) < 0) return null;
    if (r.role !== '企画責任者') return { role: r.role, projectId: null };
    return typeof r.projectId === 'string' && G.projById[r.projectId] ? { role: r.role, projectId: r.projectId } : null;
  }
  function role() { return cleanRole(parse(sget(ROLE_KEY))) || { role: '総務', projectId: null }; }
  function setRole(r) {
    var c = cleanRole(r);
    if (!c) return { ok: false, outcome: 'invalid', message: '役割を確認してください。企画責任者は企画を選んでください。' };
    try { sset(ROLE_KEY, JSON.stringify(c)); } catch (e) { var f = fail(e, '保存'); return { ok: false, outcome: f.outcome, message: f.message }; }
    tellSoon({ type: 'role', role: { role: c.role, projectId: c.projectId }, local: true });
    return { ok: true, role: { role: c.role, projectId: c.projectId } };
  }
  function clearAll() {
    var ks = skeys();
    ks.forEach(sremove);
    imgCache = Object.create(null);
    refresh();
    tellSoon({ type: 'clear', key: null, value: null, local: true });
    return ks.length;
  }

  /* ---------------------------------------------------------------- the line at the top of the admin view */
  var tools = [], notices = [];
  function runTool(fn, box) { try { fn(box); } catch (e) { window.setTimeout(function () { throw e; }, 0); } }
  function notice(o) {
    o = o || {};
    var ask = typeof o.ask === 'function' ? o.ask : function (q) { return Promise.resolve(window.confirm(q.title + '\n' + (q.text || ''))); };
    var msg = el('p', { class: 'sbx-msg', role: 'status' });
    var btn = el('button', { type: 'button', class: 'btn sbx-clear', text: 'お試しの変更をすべて消す' });
    var box = el('div', { class: 'sbx-tools' });
    btn.addEventListener('click', function () {
      ask({ title: 'お試しの変更をすべて消しますか？', text: 'このブラウザに保存したお試しの変更（お知らせ、企画の状況、ステージ、雨天時プログラム、掲載内容の修正、画像など）をすべて消して、ページを開き直します。本番のガイドには影響しません。', yes: 'すべて消す', danger: true }).then(function (yes) {
        if (!yes) return;
        clearAll();
        msg.textContent = 'お試しの変更をすべて消しました。ページを開き直しています…';
        window.setTimeout(function () { window.location.reload(); }, 150);
      });
    });
    var node = el('div', { class: 'sbx-note', role: 'note', 'aria-label': 'お試し版' }, [
      el('p', { class: 'sbx-t' }, [el('b', { text: 'お試し版:' }), document.createTextNode(NOTE.slice('お試し版:'.length))]),
      ls ? null : el('p', { class: 'sbx-t2', text: 'このブラウザには保存できないため、変更はこのページを閉じると消えます。' }),
      el('div', { class: 'sbx-row' }, [box, btn]),
      msg
    ]);
    notices.push(node);
    tools.forEach(function (fn) { runTool(fn, box); });
    return node;
  }
  function addNoticeTool(fn) {
    if (typeof fn !== 'function') return;
    tools.push(fn);
    notices.forEach(function (n) { runTool(fn, n.querySelector('.sbx-tools')); });
  }

  /* ---------------------------------------------------------------- other tabs of this browser */
  window.addEventListener('storage', function (e) {
    if (!ls || (e.storageArea && e.storageArea !== ls)) return;
    var k = e.key;
    if (k === null) {
      // the whole storage was cleared
      imgCache = Object.create(null);
      refreshSoon();
      tell({ type: 'clear', key: null, value: null, local: false });
      return;
    }
    if (k.indexOf(PREFIX) !== 0) return;
    if (k.indexOf(IMG) === 0) { delete imgCache[k.slice(IMG.length)]; return; }
    if (k.indexOf(DOC) === 0) { refreshSoon(); return; }
    if (k.indexOf(X) === 0) { tell({ type: e.newValue === null ? 'remove' : 'set', key: k.slice(X.length), value: parse(e.newValue), local: false }); return; }
    if (k === ROLE_KEY) tell({ type: 'role', role: role(), local: false });
  });

  function listen(fn) {
    if (typeof fn !== 'function') return function () {};
    listeners.push(fn);
    return function () { var i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); };
  }
  window.SANDBOX = {
    on: true,
    persistent: !!ls,
    PREFIX: PREFIX,
    ROLES: ROLES.slice(),
    get: get,
    set: set,
    remove: remove,
    list: list,
    listen: listen,
    role: role,
    setRole: setRole,
    usage: function () { return { used: used(), max: MAX_TOTAL }; },
    clear: clearAll,
    notice: notice,
    addNoticeTool: addNoticeTool
  };

  // what is kept, shown now (the first drawing of the guide has run: live.js draws what changed in place)
  refresh();
  hooks.healthChanged();
})();
