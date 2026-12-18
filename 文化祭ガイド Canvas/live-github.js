/* 文化祭ガイド Canvas: GitHub Pages に置いたコピーの最新情報（live/data.json の読み込みと、GitHub への直接保存）。 */
/*
  The copy of the guide on GitHub Pages has no platform: no store, no user, no files. There the staff's changes are kept
  in the repository itself, beside the page, and this file is LIVE's source for them (LIVE.attach, live.js). Loaded right
  after live.js. On the platform, in the single file opened from the phone (file://) and on any other host it does nothing.

  WHEN (decided once, at load)
    - not the trial (window.ADMIN_SANDBOX !== true: sandbox.js is the source there), AND
    - no window.claude (live.js found no platform), AND
    - the page is on <owner>.github.io over https: the repository is in the address (below), OR
    - tests only: the host is a loopback name (127.0.0.1, localhost, [::1]) and window.__LIVE_GH = { owner, repo, folder,
      branch? } was set before the page loaded (folder: 'a/b', the page's folder in the repository).
    claude.ai shows the guide from an address of its own, never from github.io: the GitHub mode cannot start there, even
    if window.claude came late. Every request checks again that window.claude is absent; if it ever appears, this
    source stops for the page load. The API's host is fixed here (API): no setting sends the token elsewhere.

  THE REPOSITORY, from the address https://<owner>.github.io/<repo>/<folder...>/index.html: the owner is the first label
  of the host, the repository the first part of the path, the folder the parts after it up to the page's file (decoded).
  The branch: the repository's default_branch, asked with the token (GET /repos/{owner}/{repo}).

  THE FILES (in the repository, in the page's folder)
    live/data.json        { "format": 1, "rev": n, "docs": { "<collection>/<id>": body, ... } }
                          the documents of live.js's DATA, keyed as the platform's store keys them; rev goes up by one
                          with each commit (a page that has seen rev n ignores an older copy that GitHub Pages still serves)
    live/img/<name>       the squares of the projects; images/<pid> is { file: <name>, alt, at }; the name is new for each
                          upload (LIVE's IMG_FILE pattern: i<time>-<random>.webp|jpg|png), so a cached old picture never shows

  READING (every visitor): live/data.json, same origin, with a query that changes each minute (GitHub Pages and its CDN
  keep a copy about 10 minutes per address) and the browser's own copy checked again each time; at load, every 3 minutes while the page is shown, and when it comes back
  into view (or online) after 45 s. No file (404): no documents, which is an answer (#news: there are no notices). A
  file that does not parse: no documents either. A failed read: 'slow' before any answer, 'stale' after one.
  Once this page has a checked token (the staff's device, after #admin), it reads through the API instead: the
  repository's own copy, ahead of what GitHub Pages serves.

  WRITING: each write of LIVE.write.* and LIVE.remove.* is one commit of data.json through the contents API (GET with its
  sha, change the one document, PUT with the sha), one commit at a time; a conflict (409, or 422 about the sha) reads
  again and applies the change again, up to 4 tries. The token goes only to https://api.github.com, only in the
  Authorization header; never in an address, a message, a log or a commit message. Commit messages say what kind of
  document changed and its key, nothing else.

  LIVE.github (for admin-github.js)
    repo()                 { owner, repo, name ('owner/repo' as GitHub writes it, once known), folder, branch }
    hasToken() / tokenReady()   a token is kept on this device / it has been checked in this page load
    remembered()           'local' (this device) | 'session' (this visit) | null
    check()                Promise<{ ok, message?, outcome? }>: checks the kept token (GET /repos: permissions.push)
    setToken(t, remember)  the same for a new token; kept (remember: localStorage, else sessionStorage) only if it passes
    forget()               the token goes from this page and both storages
    login()                who the token belongs to, if GitHub said ('' otherwise)
    lastSave()             { at: Date, rev, published: boolean } of this page's last commit of data.json, or null
    on(fn) -> off()        fn({ type: 'token' | 'saved' | 'published' })
  For the admin view's members (admin-github.js; the file live/members.json, members-crypto.js):
    useToken(t)            Promise<as check()>: a token held in this page's memory only (never kept in a storage): the one
                           the members' list holds, opened with a member's password
    eraseKept()            the token kept on this device by the older way in (password + token) goes from both storages
    members.pages()        Promise<{ status: 'none' | 'ok' | 'error', text }>: GitHub Pages' copy (same origin)
    members.api()          Promise<{ status: 'none' | 'ok', sha, text }>: the repository's copy (a checked token)
    members.write(fn, message)   one commit of members.json, in the same queue as data.json: fn({ sha, text }, token)
                           -> Promise<new text>; a conflict reads again and calls fn again (up to 4 tries); rejects with
                           fn's own refusal, or { outcome, code, message } as the other writes
    setMode('members')     the words of a refused write about the token say to ask 総務 (no token is entered here)
    probe(t)               Promise<{ status: 'push' | 'read' | 'dead' | 'unknown' }>: another token asked about (GET of the
                           repository with it), the one in use stays: before a new token is registered, the old one
                           must be 'dead' (deleted on GitHub)
  Tests only: window.__LIVE_TEST.ghEveryMs, .ghAgainMs, .ghPollMs shorten the 3 minutes, the 45 s and the 20 s.
*/
(function () {
  'use strict';

  var L = window.LIVE, doc = document;
  // (the trial, sandbox.js: never GitHub, not even on github.io)
  if (!L || typeof L.attach !== 'function' || L.github || window.claude || window.ADMIN_SANDBOX === true) return;

  var API = 'https://api.github.com';
  var TEST = window.__LIVE_TEST || {};
  var TIMEOUT = TEST.timeoutMs > 0 ? TEST.timeoutMs : 10000;
  var EVERY = TEST.ghEveryMs > 0 ? TEST.ghEveryMs : 180000;
  var AGAIN = TEST.ghAgainMs > 0 ? TEST.ghAgainMs : 45000;
  var POLL = TEST.ghPollMs > 0 ? TEST.ghPollMs : 20000;
  var ABORT = 20000, MAX_FILE = 2 * 1024 * 1024, MAX_IMG = 5 * 1024 * 1024, POLL_FOR = 15 * 60000;
  var DATA = 'live/data.json', IMG_DIR = 'live/img/', MEMBERS = 'live/members.json', MAX_MEMBERS = 256 * 1024;
  var TOKEN_KEY = 'sfcfes35.ghToken';
  var TOKEN = /^(?:github_pat_[A-Za-z0-9_]{20,255}|gh[pousr]_[A-Za-z0-9]{20,255})$/;
  var OWNER = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/, REPO = /^[A-Za-z0-9._-]{1,100}$/, BRANCH = /^[A-Za-z0-9._\/-]{1,200}$/;
  var DOC_KEY = /^(?:news|status|stage|settings|edits|images)\/[A-Za-z0-9_-]{1,64}$/;

  function isObj(b) { return !!b && typeof b === 'object' && !Array.isArray(b); }
  function noop() {}
  function wait(ms) { return new Promise(function (r) { window.setTimeout(r, ms); }); }
  var enc = encodeURIComponent;

  /* ---------------------------------------------------------------- where: the repository from the address */
  function segOk(s) { return typeof s === 'string' && s.length > 0 && s.length <= 255 && s !== '.' && s !== '..' && !/[\u0000-\u001f\u007f\/\\]/.test(s); }
  function repoOk(r) { return typeof r === 'string' && REPO.test(r) && r !== '.' && r !== '..'; }
  function branchOk(b) { return typeof b === 'string' && BRANCH.test(b) && b.indexOf('..') < 0 && b.charAt(0) !== '/'; }
  function where() {
    var loc = window.location, host = String(loc.hostname || '').toLowerCase(), m, parts = [], i;
    if (loc.protocol === 'https:' && (m = /^([a-z0-9][a-z0-9-]{0,38})\.github\.io$/.exec(host))) {
      var segs = String(loc.pathname || '').split('/').slice(1);
      try { for (i = 0; i < segs.length; i++) parts.push(decodeURIComponent(segs[i])); } catch (e) { return null; }
      // the last part is the page's own file ('' when the address ends in /)
      if (parts.length && (parts[parts.length - 1] === '' || /\.html?$/i.test(parts[parts.length - 1]))) parts.pop();
      if (!parts.length || !repoOk(parts[0]) || !parts.slice(1).every(segOk)) return null;
      return { owner: m[1], repo: parts[0], folder: parts.slice(1), branch: null };
    }
    // the tests' stand-in for GitHub Pages, on this machine only
    var c = window.__LIVE_GH;
    if (/^(?:127\.0\.0\.1|localhost|\[::1\])$/.test(host) && (loc.protocol === 'http:' || loc.protocol === 'https:') && isObj(c)) {
      var f = typeof c.folder === 'string' && c.folder ? c.folder.split('/') : [];
      if (typeof c.owner !== 'string' || !OWNER.test(c.owner) || !repoOk(c.repo) || !f.every(segOk)) return null;
      if (c.branch !== undefined && c.branch !== null && !branchOk(c.branch)) return null;
      return { owner: c.owner, repo: c.repo, folder: f, branch: c.branch || null };
    }
    return null;
  }
  var at = where();
  if (!at) return;

  /* ---------------------------------------------------------------- state */
  var hooks = null, dead = false;
  var answered = false, failing = false, slow = false, lastRead = 0, reading = null, timer = 0, slowTimer = 0;
  var floorRev = 0;          // the newest rev this page has written or read through the API: older copies are ignored
  var token = null, kept = null, tokenOk = false, branch = at.branch, login = '', fullName = '';
  var saved = null;          // { at, rev, published } of this page's last commit of data.json
  var watchUntil = 0, watchTimer = 0, polls = 0;
  var localImg = Object.create(null);   // name -> blob: address of this page's own uploads
  var shas = Object.create(null);       // name -> sha of the files this page uploaded
  var listeners = [];
  function tell(type) {
    listeners.slice().forEach(function (fn) { try { fn({ type: type }); } catch (e) { window.setTimeout(function () { throw e; }, 0); } });
  }

  // window.claude appeared after all (it should not, outside claude.ai): this source stops, without a further request
  function guard() {
    if (dead) return false;
    if (!window.claude) return true;
    dead = true;
    window.clearTimeout(timer); window.clearTimeout(slowTimer); window.clearTimeout(watchTimer);
    tokenOk = false;
    if (hooks) { hooks.take({}); hooks.healthChanged(); }
    return false;
  }
  function health() {
    if (dead) return 'off';
    if (!answered) return slow || failing ? 'slow' : 'loading';
    return failing ? 'stale' : 'live';
  }

  /* ---------------------------------------------------------------- the file */
  // { rev, docs } from the text of data.json; anything malformed reads as no documents (live.js checks each document)
  function parseFile(t) {
    var o = null;
    if (typeof t === 'string' && t.length <= MAX_FILE) { try { o = JSON.parse(t); } catch (e) { o = null; } }
    var docs = Object.create(null), rev = 0;
    if (isObj(o)) {
      if (typeof o.rev === 'number' && Math.floor(o.rev) === o.rev && o.rev >= 0) rev = o.rev;
      if (isObj(o.docs)) Object.keys(o.docs).forEach(function (k) { if (DOC_KEY.test(k)) docs[k] = o.docs[k]; });
    }
    return { rev: rev, docs: docs };
  }
  // one document a line, keys in order: a commit's diff shows the one document that changed
  function fileText(rev, docs) {
    var keys = Object.keys(docs).sort();
    return '{"format":1,"rev":' + rev + ',"docs":{' + keys.map(function (k) { return '\n' + JSON.stringify(k) + ':' + JSON.stringify(docs[k]); }).join(',') + '\n}}\n';
  }
  function toB64(str) { return bytesB64(new TextEncoder().encode(str)); }
  function bytesB64(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, Array.prototype.slice.call(bytes.subarray(i, i + 0x8000)));
    return window.btoa(bin);
  }
  function fromB64(b64) {
    var bin = window.atob(String(b64).replace(/\s+/g, '')), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes);
  }

  /* ---------------------------------------------------------------- reading from GitHub Pages */
  function within(url, opts) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null, t = 0;
    if (ctl) { opts.signal = ctl.signal; t = window.setTimeout(function () { ctl.abort(); }, ABORT); }
    return fetch(url, opts).then(function (r) { window.clearTimeout(t); return r; }, function (e) { window.clearTimeout(t); throw e; });
  }
  // q: the query that picks the copy (the minute; a poll after a save adds its own count, to see past the CDN's copy).
  // no-cache: the browser asks again each time (an unchanged file is a short 304), so its own copy adds no delay
  function readPages(q) {
    if (!guard()) return Promise.resolve();
    if (reading) return reading;
    lastRead = Date.now();
    var url = DATA + '?v=' + Math.floor(Date.now() / 60000) + (q || '');
    reading = within(url, { credentials: 'same-origin', cache: 'no-cache' }).then(function (r) {
      if (r.status === 404) return { rev: 0, docs: Object.create(null) };
      if (!r.ok) throw new Error('status ' + r.status);
      return r.text().then(parseFile);
    }).then(function (f) { got(f, false); }, function () { missed(); }).then(function () { reading = null; });
    return reading;
  }
  // through the API (a checked token): the repository's own copy
  function readApi() {
    if (!guard()) return Promise.resolve();
    if (reading) return reading;
    lastRead = Date.now();
    reading = serial(readFile).then(function (f) { got(f, true); }, function () {
      // the API did not answer (a limit, the network): GitHub Pages' copy, as for every visitor
      reading = null;
      return readPages();
    }).then(function () { reading = null; });
    return reading;
  }
  function readNow() { return tokenOk ? readApi() : readPages(); }
  function got(f, own) {
    if (dead) return;
    answered = true; failing = false;
    window.clearTimeout(slowTimer);
    if (own || f.rev >= floorRev) {
      if (own) floorRev = f.rev;
      hooks.take(f.docs);
    }
    hooks.healthChanged();
    if (saved && !saved.published && !own && f.rev >= saved.rev) {
      saved.published = true;
      watchUntil = 0;
      window.clearTimeout(watchTimer);
      tell('published');
    }
  }
  function missed() {
    if (dead) return;
    failing = true;
    hooks.healthChanged();
  }
  function tick() {
    window.clearTimeout(timer);
    timer = window.setTimeout(function () {
      if (!doc.hidden) readNow();
      tick();
    }, EVERY);
  }
  // after a save: GitHub Pages' copy is asked for every 20 s until it has the save (at most 15 minutes)
  function watchPublish() {
    watchUntil = Date.now() + POLL_FOR;
    window.clearTimeout(watchTimer);
    (function next() {
      watchTimer = window.setTimeout(function () {
        if (dead || !saved || saved.published || Date.now() > watchUntil) return;
        polls += 1;
        readPages('&p=' + polls).then(next);
      }, POLL);
    })();
  }

  /* ---------------------------------------------------------------- the token */
  function store(kind) { try { return kind === 'local' ? window.localStorage : window.sessionStorage; } catch (e) { return null; } }
  function storedToken() {
    var kinds = ['session', 'local'];
    for (var i = 0; i < kinds.length; i++) {
      var s = store(kinds[i]), v = null;
      try { v = s ? s.getItem(TOKEN_KEY) : null; } catch (e) { v = null; }
      if (typeof v === 'string' && TOKEN.test(v)) return { token: v, kind: kinds[i] };
    }
    return null;
  }
  function keep(t, kind) {
    ['local', 'session'].forEach(function (k) {
      var s = store(k);
      try { if (s) { if (k === kind) s.setItem(TOKEN_KEY, t); else s.removeItem(TOKEN_KEY); } } catch (e) { /* kept in this page only */ }
    });
  }
  function forget() {
    token = null; kept = null; tokenOk = false; login = '';
    keep('', null);
    tell('token');
  }
  (function () { var s = storedToken(); if (s) { token = s.token; kept = s.kind; } })();

  /* ---------------------------------------------------------------- the API */
  function repoPath() { return '/repos/' + enc(at.owner) + '/' + enc(at.repo); }
  function filePath(rel) { return repoPath() + '/contents/' + at.folder.concat(rel.split('/')).map(enc).join('/'); }
  // { status, body, headers }; status 0: the network (or the request was cut off)
  function api(method, path, o) {
    o = o || {};
    if (!guard()) return Promise.reject({ status: 0, code: 'stopped' });
    var tk = o.token || token;
    if (!tk) return Promise.reject({ status: 401, code: 'no_token' });
    var h = { 'Accept': o.accept || 'application/vnd.github+json', 'Authorization': 'Bearer ' + tk, 'X-GitHub-Api-Version': '2022-11-28' };
    if (o.body) h['Content-Type'] = 'application/json';
    return within(API + path, { method: method, headers: h, body: o.body ? JSON.stringify(o.body) : undefined, cache: 'no-store',
      credentials: 'omit', referrerPolicy: 'no-referrer', mode: 'cors' }).then(function (r) {
      return r.text().then(function (t) {
        var b = t;
        if (!o.raw || !r.ok) { try { b = t ? JSON.parse(t) : null; } catch (e) { b = null; } }
        return { status: r.status, body: b, headers: r.headers };
      });
    }, function () { throw { status: 0, code: 'network' }; });
  }
  function header(res, k) { try { return res.headers ? res.headers.get(k) : null; } catch (e) { return null; } }
  // a rate limit: the minutes to wait (at least 1), else 0
  function limited(res) {
    if (!res || (res.status !== 403 && res.status !== 429)) return 0;
    var ra = parseInt(header(res, 'retry-after'), 10), rem = header(res, 'x-ratelimit-remaining'), reset = parseInt(header(res, 'x-ratelimit-reset'), 10);
    var msg = res.body && typeof res.body.message === 'string' ? res.body.message : '';
    if (ra > 0) return Math.max(1, Math.ceil(ra / 60));
    if (rem === '0' && reset > 0) return Math.max(1, Math.ceil((reset * 1000 - Date.now()) / 60000));
    if (res.status === 429 || /rate limit/i.test(msg)) return 1;
    return 0;
  }
  function conflict(res) {
    if (!res) return false;
    var msg = res.body && typeof res.body.message === 'string' ? res.body.message : '';
    return res.status === 409 || (res.status === 422 && /sha/i.test(msg));
  }
  // one request that writes at a time (and the reads that go with it): GitHub refuses two commits that cross
  var chain = Promise.resolve();
  function serial(fn) { var p = chain.then(fn, fn); chain = p.then(noop, noop); return p; }

  /* ---------------------------------------------------------------- the token, checked */
  var SAY = {
    format: 'トークンの形式が違います。github_pat_ で始まる文字列を、そのまま貼り付けてください。',
    wrong: 'このトークンは使えません。間違っているか、有効期限が切れています。',
    other: 'このトークンでは、このガイドのリポジトリを開けません。トークンを作るときに選んだリポジトリを確かめてください。',
    nopush: 'このトークンには、このリポジトリに書き込む権限がありません。Contents を Read and write にしたトークンを作ってください。',
    offline: 'インターネットに接続できないため、トークンを確かめられませんでした。接続を確かめてから、もう一度お試しください。',
    failed: 'GitHub に接続できませんでした。少し待ってから、もう一度お試しください。'
  };
  function busyWords(n, what) { return 'GitHub が混み合っているため' + what + '。約' + n + '分後に、もう一度お試しください。'; }
  function check() {
    if (!token) return Promise.resolve({ ok: false, outcome: 'denied', message: SAY.wrong });
    return serial(function () { return api('GET', repoPath()); }).then(function (res) {
      var b = res.body, n = limited(res);
      if (res.status === 200 && isObj(b)) {
        if (!isObj(b.permissions) || b.permissions.push !== true) return { ok: false, outcome: 'denied', message: SAY.nopush };
        var br = at.branch || b.default_branch;
        if (!branchOk(br)) return { ok: false, outcome: 'failed', message: SAY.failed };
        branch = br;
        fullName = typeof b.full_name === 'string' && /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/.test(b.full_name) ? b.full_name : '';
        tokenOk = true;
        // who the token belongs to, if GitHub says: the login only
        api('GET', '/user').then(function (u) {
          if (u.status === 200 && isObj(u.body) && typeof u.body.login === 'string' && OWNER.test(u.body.login)) { login = u.body.login; tell('token'); }
        }, noop);
        return { ok: true };
      }
      if (n) return { ok: false, outcome: 'busy', message: busyWords(n, '確かめられませんでした') };
      if (res.status === 401) return { ok: false, outcome: 'denied', code: 'wrong', message: SAY.wrong };
      if (res.status === 403 || res.status === 404) return { ok: false, outcome: 'denied', message: SAY.other };
      return { ok: false, outcome: 'failed', message: SAY.failed };
    }, function (e) {
      return { ok: false, outcome: e && e.code === 'stopped' ? 'failed' : 'offline', message: e && e.code === 'stopped' ? SAY.failed : SAY.offline };
    }).then(function (r) {
      if (r.ok) { tell('token'); readApi(); }
      return r;
    });
  }
  function setToken(t, remember) {
    t = typeof t === 'string' ? t.trim() : '';
    if (!TOKEN.test(t)) return Promise.resolve({ ok: false, outcome: 'invalid', message: SAY.format });
    var before = { token: token, kept: kept };
    token = t; tokenOk = false; login = '';
    return check().then(function (r) {
      if (r.ok) { kept = remember ? 'local' : 'session'; keep(t, kept); tell('token'); }
      else { token = before.token; kept = before.kept; }
      return r;
    });
  }

  // a token for this page load only (the members' list holds it): checked, never kept in a storage
  function useToken(t) {
    t = typeof t === 'string' ? t.trim() : '';
    if (!TOKEN.test(t)) return Promise.resolve({ ok: false, outcome: 'denied', code: 'wrong', message: SAY.wrong });
    token = t; kept = null; tokenOk = false; login = '';
    return check();
  }
  var membersMode = false;
  // another token, asked about without being used (the one in use stays): 'push' (it can write to this repository),
  // 'read' (it cannot), 'dead' (GitHub does not take it: deleted or expired), 'unknown' (no answer: the network, a limit)
  function probe(t) {
    t = typeof t === 'string' ? t.trim() : '';
    if (!TOKEN.test(t)) return Promise.resolve({ status: 'dead' });
    return api('GET', repoPath(), { token: t }).then(function (res) {
      if (res.status === 200 && isObj(res.body)) return { status: isObj(res.body.permissions) && res.body.permissions.push === true ? 'push' : 'read' };
      if (limited(res)) return { status: 'unknown' };
      if (res.status === 401) return { status: 'dead' };
      if (res.status === 404) return { status: 'read' };
      return { status: 'unknown' };
    }, function () { return { status: 'unknown' }; });
  }

  /* ---------------------------------------------------------------- writing data.json */
  // the repository's copy of data.json: { sha, rev, docs } (sha null: no file yet)
  function readFile() {
    var path = filePath(DATA) + '?ref=' + enc(branch);
    return api('GET', path).then(function (res) {
      if (res.status === 404) return { sha: null, rev: 0, docs: Object.create(null) };
      var b = res.body;
      if (res.status !== 200 || !isObj(b) || typeof b.sha !== 'string') throw res;
      if (typeof b.content === 'string' && b.encoding === 'base64' && (b.content || b.size === 0)) {
        var f = parseFile(b.content ? fromB64(b.content) : '');
        f.sha = b.sha;
        return f;
      }
      // over 1 MB the reply carries no content: the file itself, as raw text
      return api('GET', path, { accept: 'application/vnd.github.raw+json', raw: true }).then(function (r2) {
        if (r2.status !== 200) throw r2;
        var f2 = parseFile(r2.body);
        f2.sha = b.sha;
        return f2;
      });
    });
  }
  var KIND = { news: 'お知らせ', status: '企画の状況', stage: 'ステージの遅れ・中止', settings: '雨天時プログラムの設定', edits: '掲載内容の修正', images: '企画の画像' };
  function messageFor(path, body) {
    var name = path.split('/')[0];
    if (name === 'settings') return '管理画面: ' + (body && body.rain ? '雨天時プログラムに切り替え' : '晴天時プログラムに戻す');
    return '管理画面: ' + (KIND[name] || 'データ') + 'を' + (body === null ? '削除' : '保存') + ' (' + path + ')';
  }
  function words(e, verb, what) {
    var n = limited(e), v = verb || '保存';
    if (e && e.status === 0) return { outcome: 'offline', code: 'network', message: 'インターネットに接続できないため' + v + 'できませんでした。接続を確かめてから、もう一度お試しください。' };
    if (n) return { outcome: 'busy', code: 'rate_limited', wait: n, message: busyWords(n, v + 'できませんでした') };
    if (e && e.status === 401) return { outcome: 'denied', code: 'token', message: 'GitHub のトークンが使えないため' + v + 'できませんでした。' + (membersMode ? '総務に連絡してください（登録されているトークンの有効期限が切れている可能性があります）。' : '有効期限が切れていないか確かめて、「トークンを削除」から入力し直してください。') };
    if (e && (e.status === 403 || e.status === 404)) return { outcome: 'denied', code: 'no_write', message: 'このトークンには書き込みの権限がないため' + v + 'できませんでした。Contents を Read and write にしたトークンを入力し直してください。' };
    if (conflict(e)) return { outcome: 'failed', code: 'conflict', message: 'ほかの端末の保存と重なったため' + v + 'できませんでした。もう一度お試しください。' };
    if (e && e.status === 413) return { outcome: what === 'image' ? 'too_large' : 'failed', code: 'too_large', message: what === 'image' ? '画像が大きすぎます。別の画像でお試しください。' : v + 'できませんでした。' };
    return { outcome: 'failed', code: 'github_' + (e && e.status ? e.status : 'error'), message: v + 'できませんでした。少し待ってから、もう一度お試しください。' };
  }
  // tries again after a conflict (up to 4 tries) or a fault of GitHub's (once)
  function retrying(fn) {
    var tries = 0;
    function go() {
      tries += 1;
      return fn().then(null, function (e) {
        if (tries < 4 && (conflict(e) || (e && e.status >= 500 && tries < 2))) return wait(300 + Math.random() * 700 * tries).then(go);
        throw e;
      });
    }
    return go();
  }
  function write(path, body, verb) {
    if (!tokenOk || !guard()) return Promise.reject(words({ status: 401 }, verb));
    return serial(function () {
      return retrying(function () {
        return readFile().then(function (f) {
          var docs = f.docs;
          if (body === null) delete docs[path]; else docs[path] = body;
          var rev = f.rev + 1, put = { message: messageFor(path, body), content: toB64(fileText(rev, docs)), branch: branch };
          if (f.sha) put.sha = f.sha;
          return api('PUT', filePath(DATA), { body: put }).then(function (res) {
            if (res.status !== 200 && res.status !== 201) throw res;
            // what was written shows at once (GitHub Pages publishes it a minute or two later)
            floorRev = rev;
            saved = { at: new Date(), rev: rev, published: false };
            got({ rev: rev, docs: docs }, true);
            tell('saved');
            watchPublish();
          });
        });
      });
    }).then(null, function (e) { throw words(e, verb); });
  }

  /* ---------------------------------------------------------------- the pictures (files under live/img/) */
  var EXT = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' };
  function newName(type) {
    var r = '';
    for (var i = 0; i < 6; i++) r += Math.floor(Math.random() * 36).toString(36);
    return 'i' + Date.now().toString(36) + '-' + r + '.' + EXT[type];
  }
  function blobB64(blob) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { var s = String(fr.result), i = s.indexOf(','); resolve(i >= 0 ? s.slice(i + 1) : ''); };
      fr.onerror = function () { reject({ status: -1 }); };
      fr.readAsDataURL(blob);
    });
  }
  function upload(blob, type) {
    type = type || (blob && blob.type) || '';
    if (!EXT[type]) return Promise.reject({ outcome: 'unsupported', code: 'unsupported_type', message: 'この形式の画像は使えません。JPEG、PNG、WebP の画像でお試しください。' });
    if (!blob || blob.size > MAX_IMG) return Promise.reject({ outcome: 'too_large', code: 'too_large', message: '画像が大きすぎます。別の画像でお試しください。' });
    if (!tokenOk || !guard()) return Promise.reject(words({ status: 401 }, 'アップロード', 'image'));
    var name = newName(type);
    return blobB64(blob).then(function (b64) {
      return serial(function () {
        return retrying(function () {
          return api('PUT', filePath(IMG_DIR + name), { body: { message: '管理画面: 企画の画像のファイルを追加 (' + IMG_DIR + name + ')', content: b64, branch: branch } }).then(function (res) {
            if (res.status !== 200 && res.status !== 201) throw res;
            var c = res.body && res.body.content;
            if (c && typeof c.sha === 'string') shas[name] = c.sha;
          });
        });
      });
    }).then(function () {
      // this page shows its own upload from memory: GitHub Pages has not published it yet
      try { localImg[name] = URL.createObjectURL(blob); } catch (e) { /* shown from GitHub Pages once there */ }
      return { id: name, url: imageUrl(name), sizeBytes: blob.size, contentType: type };
    }, function (e) {
      if (e && e.outcome) throw e;
      var w = words(e, 'アップロード', 'image');
      if (w.outcome === 'denied' && w.code === 'token') w.outcome = 'auth';
      if (w.outcome === 'offline') w.outcome = 'failed';
      throw w;
    });
  }
  function deleteFile(name) {
    if (!tokenOk || !guard()) return Promise.reject({ outcome: 'failed', code: 'no_token', message: '画像のファイルを削除できませんでした。' });
    var path = filePath(IMG_DIR + name);
    return serial(function () {
      return retrying(function () {
        var sha = shas[name];
        var getSha = sha ? Promise.resolve(sha) : api('GET', path + '?ref=' + enc(branch)).then(function (res) {
          if (res.status === 404) return null;
          if (res.status !== 200 || !isObj(res.body) || typeof res.body.sha !== 'string') throw res;
          return res.body.sha;
        });
        return getSha.then(function (s) {
          if (!s) return { deleted: false };
          return api('DELETE', path, { body: { message: '管理画面: 使わなくなった画像のファイルを削除 (' + IMG_DIR + name + ')', sha: s, branch: branch } }).then(function (res) {
            if (res.status === 404) return { deleted: false };
            // a sha this page kept may be out of date: asked again on the next try
            if (res.status !== 200) { delete shas[name]; throw res; }
            delete shas[name];
            return { deleted: true };
          });
        });
      });
    }).then(function (r) {
      if (localImg[name]) { try { URL.revokeObjectURL(localImg[name]); } catch (e) { /* gone */ } delete localImg[name]; }
      return r;
    }, function (e) {
      var w = words(e, '削除', 'image');
      return Promise.reject({ outcome: w.outcome === 'denied' ? 'denied' : w.outcome === 'busy' ? 'busy' : 'failed', code: w.code, message: '画像のファイルを削除できませんでした。' });
    });
  }
  function imageUrl(name) {
    var s = String(name);
    if (!hooks || !hooks.IMG_FILE.test(s)) return '';
    return localImg[s] || IMG_DIR + s;
  }

  /* ---------------------------------------------------------------- the members' list (live/members.json) */
  // GitHub Pages' copy, as every visitor could read it (only the admin view's gate asks for it)
  function membersPages() {
    if (!guard()) return Promise.resolve({ status: 'error', text: null });
    return within(MEMBERS + '?v=' + Math.floor(Date.now() / 60000), { credentials: 'same-origin', cache: 'no-cache' }).then(function (r) {
      if (r.status === 404) return { status: 'none', text: null };
      if (!r.ok) return { status: 'error', text: null };
      return r.text().then(function (t) { return { status: 'ok', text: t.length <= MAX_MEMBERS ? t : '' }; });
    }, function () { return { status: 'error', text: null }; });
  }
  // the repository's copy (inside the queue: no other commit crosses it)
  function membersFile() {
    return api('GET', filePath(MEMBERS) + '?ref=' + enc(branch)).then(function (res) {
      if (res.status === 404) return { status: 'none', sha: null, text: null };
      var b = res.body;
      if (res.status !== 200 || !isObj(b) || typeof b.sha !== 'string' || typeof b.content !== 'string' || b.encoding !== 'base64') throw res;
      var t = fromB64(b.content);
      return { status: 'ok', sha: b.sha, text: t.length <= MAX_MEMBERS ? t : '' };
    });
  }
  function membersApi() {
    if (!tokenOk || !guard()) return Promise.reject(words({ status: 401 }, '読み込み'));
    return serial(membersFile).then(null, function (e) { throw e && e.outcome ? e : words(e, '読み込み'); });
  }
  function membersWrite(fn, message) {
    if (!tokenOk || !guard()) return Promise.reject(words({ status: 401 }, '保存'));
    return serial(function () {
      return retrying(function () {
        return membersFile().then(function (cur) {
          return Promise.resolve(fn(cur, token)).then(function (text) {
            if (typeof text !== 'string') return null;
            var put = { message: message, content: toB64(text), branch: branch };
            if (cur.sha) put.sha = cur.sha;
            return api('PUT', filePath(MEMBERS), { body: put }).then(function (res) {
              if (res.status !== 200 && res.status !== 201) throw res;
              return { ok: true };
            });
          });
        });
      });
    }).then(null, function (e) { throw e && e.status === undefined && (e.outcome || e.code) ? e : words(e, '保存'); });
  }

  /* ---------------------------------------------------------------- attach */
  hooks = L.attach({
    health: health,
    confirmed: function () { return answered; },
    writable: function () { return tokenOk && !dead && !!branch; },
    write: write,
    upload: upload,
    deleteFile: deleteFile,
    imageUrl: imageUrl
  });
  if (!hooks) return;
  L.github = {
    repo: function () { return { owner: at.owner, repo: at.repo, name: fullName || at.owner + '/' + at.repo, folder: at.folder.join('/'), branch: branch || '' }; },
    hasToken: function () { return !!token; },
    tokenReady: function () { return tokenOk; },
    remembered: function () { return token ? kept : null; },
    check: check,
    setToken: setToken,
    forget: forget,
    login: function () { return login; },
    useToken: useToken,
    probe: probe,
    eraseKept: function () { keep('', null); if (kept) { kept = null; tell('token'); } },
    members: { pages: membersPages, api: membersApi, write: membersWrite },
    setMode: function (m) { membersMode = m === 'members'; },
    lastSave: function () { return saved ? { at: saved.at, rev: saved.rev, published: saved.published } : null; },
    on: function (fn) { listeners.push(fn); return function () { var i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; }
  };
  hooks.healthChanged();
  slowTimer = window.setTimeout(function () { if (!answered && !dead) { slow = true; hooks.healthChanged(); } }, TIMEOUT);
  // the first read after this script's run (the rest of the page is set up by then)
  window.setTimeout(function () { readPages(); tick(); }, 0);
  doc.addEventListener('visibilitychange', function () { if (!doc.hidden && Date.now() - lastRead > AGAIN) readNow(); });
  window.addEventListener('online', function () { if (!doc.hidden) readNow(); });
})();
