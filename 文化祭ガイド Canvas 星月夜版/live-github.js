/* 文化祭ガイド Canvas: GitHub Pages に置いたコピーの最新情報（data/live-data.js の読み込みと、GitHub への直接保存）。 */
/*
  The copy of the guide on GitHub Pages has no platform: no store, no user, no files. There the staff's changes are kept
  in the repository itself, beside the page, and this file is LIVE's source for them (LIVE.attach, live.js). Loaded right
  after live.js. On the platform, in the trial and in the single file opened from the phone it does nothing; on any
  other host, only THE COPY below.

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

  THE FILES (in the repository, in the page's folder). Nothing is ever written under a folder named live/ (an older copy
  of the site kept its files in live/: they are read, for the move below, never changed or deleted).
    data/live-data.js     the staff's changes AS CODE: the page loads it as a script (index.html), so the folder itself
                          holds the newest state, and a plain copy of it shows that state anywhere (below, THE COPY):
                            (line 1: a fixed comment)
                            window.LIVE_DATA = {"format":2,"kind":"sfcfes35-live","rev":n,"at":"<ISO>","from":null,
                            "oldImg":[...],"docs":{
                            "<collection>/<id>":body,      (one document a line, keys in order: a commit's diff shows it)
                            ...
                            }};
                          the documents of live.js's DATA, keyed as the platform's store keys them; rev goes up by one
                          with each commit (a page that has seen rev n ignores an older copy that GitHub Pages still
                          serves). Read back as TEXT (never run again): the JSON after "window.LIVE_DATA = " up to the
                          last ";". U+2028 and U+2029 are written escaped. from: { file: 'live/data.json', rev } once the
                          older file was taken over; oldImg: the names of pictures still in live/img/ (the older place).
    img/uploads/<name>    the squares of the projects; images/<pid> is { file: <name>, alt, at }; the name is new for each
                          upload (LIVE's IMG_FILE pattern: i<time>-<random>.webp|jpg|png), so a cached old picture never shows
    data/members.json     the members' list (members-crypto.js, admin-github.js)
    data/board-data.js    the admin board (live.js's board), as code too: window.BOARD_DATA = {"format":1,"rev":n,
                          "docs":{...}}, one document a line, NOT encrypted (the repository is public: trials only).
                          LIVE.attach gets it as ext.board { watch, get, write }: live.js keeps every rule of the board
                          (boardAllowed, threadDelOk, the recheck) and hands each write a check(now) that runs on the
                          copy read inside the commit. Read through the API every ghBoardMs (15 s) while watched. Thread
                          create, delete and delete-all add a restore memo entry; replies and read marks do not.
    data/restore-log.md   the restore memo: every commit of data/live-data.js or data/members.json (and some of data/board-data.js) adds an entry to it in
                          the same commit (what changed, the value before and after, who by 権限 and 記録番号, the commit
                          before the change; the change's own commit is filled in at the next save). Newest first, at
                          most 300 entries and 400 KB (older ones stay in git history). No names, login IDs, passwords,
                          hashes or tokens.
    live/data.json, live/img/   the older place: while data/live-data.js is missing or still rev 0, both readings below
                          read live/data.json as well, and the first save takes its documents over (rev + 1).

  READING (every visitor): first window.LIVE_DATA as the page's script tag loaded it (shown at once; GitHub Pages' copy
  can be some minutes old), then data/live-data.js, same origin, as text, with a query that changes each minute (GitHub
  Pages and its CDN keep a copy about 10 minutes per address) and the browser's own copy checked again each time; at
  load, every 3 minutes while the page is shown, and when it comes back into view (or online) after 45 s. A copy with a
  lower rev than one already seen is ignored. No file (404) or rev 0: live/data.json (the older place), and if that is
  missing too, no documents, which is an answer (#news: there are no notices). A failed read: 'slow' before any answer,
  'stale' after one (or while only the script tag's copy is shown). Once this page has a checked token (the staff's
  device, after #admin), it reads through the API instead: the repository's own copy, ahead of what GitHub Pages serves.

  THE COPY (no GitHub): a page that is neither on github.io nor the tests' stand-in (the folder copied to a school's
  server, or index.html opened from a disk) and whose window.LIVE_DATA has rev 1 or more: a source that only reads.
  It shows the script tag's documents, reads data/live-data.js again as above over http(s) (not from file://), says
  'live' after a read that worked and 'stale' otherwise, never writes and makes no LIVE.github (the admin view says it
  cannot be used here). rev 0 (the empty file the repository starts with): nothing, as before.

  THE EDITIONS (星月夜版 and ひまわり版: build/starry/edition.py, build/sunflower/edition.py; window.STARRY_MAIN, the main
  version's folder, is set by starry.js or sunflower.js only there, before this file runs): on GitHub Pages (or the tests'
  stand-in) in the folder beside the main version, an edition shows the main version's notices and never writes. Each
  read asks the main version's data/live-data.js first (as text, never run; its pictures from the main version's
  img/uploads/, or its live/img/ for the names in oldImg); missing (404) or rev 0: the main version's live/data.json as
  before (its pictures in its live/img/); that missing too (404): the edition's own live/data.json. A failed read of the
  main version's files (no answer, a timeout, 5xx) is a failed read ('slow' / 'stale'), never a switch. The edition's
  page has no script tag of data/live-data.js (edition.py), no token and no LIVE.github; elsewhere it does nothing.

  WRITING: each write of LIVE.write.* and LIVE.remove.* (and each change of the members' list) is ONE commit through the
  Git Data API: the branch's head (GET git/ref), its tree, the files at that commit (contents ?ref=<sha>), then a new
  tree with the changed file and the restore memo, a commit on the head, and the branch moved to it (PATCH git/refs,
  never forced). Another commit in between (422 "not a fast forward", or 409): read again and apply the change again,
  up to 4 tries; a fault of GitHub's: once more. One commit at a time from this page (serial). The pictures' files are
  added and deleted through the contents API (img/uploads/ only; a picture still in live/img/ is never deleted). The
  token goes only to https://api.github.com, only in the Authorization header; never in an address, a message, a log or
  a commit message. Commit messages say what kind of document changed and its key, and [r<rev>] (data) or [m<rev>]
  (members), nothing else. A path with a folder named live is refused before any request.

  LIVE.github (for admin-github.js)
    repo()                 { owner, repo, name ('owner/repo' as GitHub writes it, once known), folder, branch }
    hasToken() / tokenReady()   a token is kept on this device / it has been checked in this page load
    remembered()           'local' (this device) | 'session' (this visit) | null
    check()                Promise<{ ok, message?, outcome? }>: checks the kept token (GET /repos: permissions.push)
    setToken(t, remember)  the same for a new token; kept (remember: localStorage, else sessionStorage) only if it passes
    forget()               the token goes from this page and both storages
    login()                who the token belongs to, if GitHub said ('' otherwise)
    lastSave()             { at: Date, rev, published: boolean } of this page's last commit of data/live-data.js, or null
    actor(o)               who saves from this page, for the restore memo: { role, mark } (a member: 権限 and 記録番号) or
                           null (the older way in: the token's GitHub login is written, if known)
    on(fn) -> off()        fn({ type: 'token' | 'saved' | 'published' })
  For the admin view's members (admin-github.js; the file data/members.json, members-crypto.js):
    useToken(t)            Promise<as check()>: a token held in this page's memory only (never kept in a storage): the one
                           the members' list holds, opened with a member's password
    eraseKept()            the token kept on this device by the older way in (password + token) goes from both storages
    members.pages()        Promise<{ status: 'none' | 'ok' | 'error', text }>: GitHub Pages' copy (same origin)
    members.api()          Promise<{ status: 'none' | 'ok', sha, text }>: the repository's copy (a checked token)
    members.write(fn, message, memo)   one commit of members.json (and the restore memo), in the same queue as the data:
                           fn({ status, sha, text }, token) -> Promise<new text>; memo() then gives the memo's entry
                           ({ title, prev, next }: nothing secret); a conflict reads again and calls fn again (up to 4
                           tries); rejects with fn's own refusal, or { outcome, code, message } as the other writes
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
  var DATA = 'data/live-data.js', IMG_DIR = 'img/uploads/', MEMBERS = 'data/members.json', LOG = 'data/restore-log.md', MAX_MEMBERS = 256 * 1024;
  // the older place (read only: never written, never deleted)
  var LEGACY = 'live/data.json', LEGACY_IMG = 'live/img/';
  var CODE_HEAD = '/* 文化祭ガイド Canvas: 管理画面で保存した最新の情報。管理画面が保存のたびに書き換えます（手で直すときは README の「変更を元に戻す」）。 */\n';
  var CODE_START = '\nwindow.LIVE_DATA = ';
  var LOG_MAX = 300, LOG_BYTES = 400 * 1024, LOG_VALUE = 16 * 1024;
  var TOKEN_KEY = 'sfcfes35.ghToken';
  var TOKEN = /^(?:github_pat_[A-Za-z0-9_]{20,255}|gh[pousr]_[A-Za-z0-9]{20,255})$/;
  var OWNER = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/, REPO = /^[A-Za-z0-9._-]{1,100}$/, BRANCH = /^[A-Za-z0-9._\/-]{1,200}$/;
  var DOC_KEY = /^(?:news|status|stage|settings|edits|images)\/[A-Za-z0-9_-]{1,64}$/;
  var SHA = /^[0-9a-f]{40}$/;

  function isObj(b) { return !!b && typeof b === 'object' && !Array.isArray(b); }
  function noop() {}
  function wait(ms) { return new Promise(function (r) { window.setTimeout(r, ms); }); }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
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

  /* ---------------------------------------------------------------- the files */
  function none() { return { rev: 0, docs: Object.create(null), oldImg: [], from: null }; }
  function namesOk(a) { return Array.isArray(a) ? a.filter(function (n, i) { return typeof n === 'string' && /^i[0-9a-z]{6,12}-[0-9a-z]{4,12}\.(?:jpg|png|webp)$/.test(n) && a.indexOf(n) === i; }).slice(0, 500) : []; }
  // { rev, docs, oldImg, from } from the object of a file; anything malformed reads as no documents (live.js checks each)
  function fromObj(o, format) {
    var f = none();
    if (!isObj(o) || (format && o.format !== format)) return f;
    if (typeof o.rev === 'number' && Math.floor(o.rev) === o.rev && o.rev >= 0) f.rev = o.rev;
    if (isObj(o.docs)) Object.keys(o.docs).forEach(function (k) { if (DOC_KEY.test(k)) f.docs[k] = o.docs[k]; });
    f.oldImg = namesOk(o.oldImg);
    if (isObj(o.from) && o.from.file === LEGACY && typeof o.from.rev === 'number') f.from = { file: LEGACY, rev: o.from.rev };
    return f;
  }
  // a "," left before a closing } or ] on a later line (a line deleted by hand: the script still runs, JSON.parse would
  // not). A raw line break is never inside a JSON string, so only such commas are taken out.
  function lenient(s) { return s.replace(/,([ \t\r]*\n[ \t\r\n]*[}\]])/g, '$1'); }
  function badFile(f) { f.bad = true; return f; }
  // data/live-data.js, as text: never run (the JSON between "window.LIVE_DATA = " and the last ";"). A file that is there
  // but cannot be read (a mistake made by hand) is marked bad: never taken as "no documents", never written over
  function parseCode(t) {
    if (typeof t !== 'string' || t.length > MAX_FILE) return badFile(none());
    var i = t.indexOf(CODE_START), j = t.lastIndexOf(';'), o = null;
    if (i < 0 || j < i) return badFile(none());
    try { o = JSON.parse(lenient(t.slice(i + CODE_START.length, j))); } catch (e) { o = null; }
    if (!isObj(o) || o.format !== 2) return badFile(none());
    return fromObj(o, 2);
  }
  // the older live/data.json: its pictures are in live/img/
  function parseLegacy(t) {
    var o = null;
    if (typeof t === 'string' && t.length <= MAX_FILE) { try { o = JSON.parse(t); } catch (e) { o = null; } }
    var f = fromObj(o, 0);
    f.oldImg = imgNames(f.docs);
    f.from = null;
    f.legacy = true;
    return f;
  }
  function imgNames(docs) {
    var out = [];
    Object.keys(docs).forEach(function (k) { var b = docs[k]; if (/^images\//.test(k) && isObj(b) && typeof b.file === 'string' && out.indexOf(b.file) < 0) out.push(b.file); });
    return namesOk(out);
  }
  function safeJson(v) { return JSON.stringify(v).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'); }
  // one document a line, keys in order: a commit's diff shows the one document that changed
  function codeText(f) {
    var keys = Object.keys(f.docs).sort();
    return CODE_HEAD + 'window.LIVE_DATA = {"format":2,"kind":"sfcfes35-live","rev":' + f.rev + ',"at":' + JSON.stringify(f.at || new Date().toISOString()) +
      ',"from":' + safeJson(f.from || null) + ',"oldImg":' + safeJson(f.oldImg || []) + ',"docs":{' +
      keys.map(function (k) { return '\n' + JSON.stringify(k) + ':' + safeJson(f.docs[k]); }).join(',') + '\n}};\n';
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
  // what the page's script tag loaded (a copy: the documents are checked as any other read)
  var initial = (function () {
    var o = null;
    try { o = isObj(window.LIVE_DATA) ? JSON.parse(JSON.stringify(window.LIVE_DATA)) : null; } catch (e) { o = null; }
    return o ? fromObj(o, 2) : null;
  })();

  var at = where();
  // 星月夜版 / ひまわり版: the main version's folder (named once, in starry.js / sunflower.js MAIN_FOLDER), read only (THE EDITIONS above)
  var MAIN = typeof window.STARRY_MAIN === 'string' && window.STARRY_MAIN ? window.STARRY_MAIN : null;
  if (MAIN && !at) return;
  // THE COPY: not on GitHub Pages, a script tag with saved documents: read only
  var copy = !at && !MAIN;
  if (copy && !(initial && initial.rev >= 1 && /^(?:https?|file):$/.test(window.location.protocol))) return;
  var canFetch = /^https?:$/.test(window.location.protocol);

  /* ---------------------------------------------------------------- state */
  var hooks = null, dead = false;
  var answered = false, failing = false, slow = false, lastRead = 0, reading = null, timer = 0, slowTimer = 0;
  var floorRev = 0;          // the newest rev this page has seen (written, read, or in its script tag): older copies are ignored
  var shownCopy = false;     // the script tag's documents are shown, not yet confirmed by a read
  var oldImg = [];           // the pictures still in live/img/ (the newest file's list)
  var imgDirs = null;        // 星月夜版 / ひまわり版: { up, old }, the folders of the pictures of the file shown (readEdition)
  var token = null, kept = null, tokenOk = false, branch = at ? at.branch : null, login = '', fullName = '';
  var saved = null;          // { at, rev, published } of this page's last commit of the data
  var watchUntil = 0, watchTimer = 0, polls = 0;
  var localImg = Object.create(null);   // name -> blob: address of this page's own uploads
  var shas = Object.create(null);       // name -> sha of the files this page uploaded
  var actorNow = null;                  // who saves from this page (the restore memo): { role, mark } or null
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
    if (!answered) return slow || failing ? (shownCopy ? 'stale' : 'slow') : 'loading';
    return failing ? 'stale' : 'live';
  }

  /* ---------------------------------------------------------------- reading from GitHub Pages (or the copy's server) */
  function within(url, opts) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null, t = 0;
    if (ctl) { opts.signal = ctl.signal; t = window.setTimeout(function () { ctl.abort(); }, ABORT); }
    return fetch(url, opts).then(function (r) { window.clearTimeout(t); return r; }, function (e) { window.clearTimeout(t); throw e; });
  }
  // q: the query that picks the copy (the minute; a poll after a save adds its own count, to see past the CDN's copy).
  // no-cache: the browser asks again each time (an unchanged file is a short 304), so its own copy adds no delay
  function pagesFile(rel, q, parse) {
    var url = rel + '?v=' + Math.floor(Date.now() / 60000) + (q || '');
    return within(url, { credentials: 'same-origin', cache: 'no-cache' }).then(function (r) {
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('status ' + r.status);
      return r.text().then(parse);
    });
  }
  function readPages(q) {
    if (!guard()) return Promise.resolve();
    if (!canFetch) { missed(); return Promise.resolve(); }
    if (reading) return reading;
    lastRead = Date.now();
    reading = (MAIN ? readEdition(q) : pagesFile(DATA, q, parseCode)).then(function (f) {
      if (MAIN || (f && (f.rev >= 1 || f.bad))) return f;
      // the older place, until the first save here (not for a copy elsewhere: it keeps what it was given)
      if (copy) return f || none();
      return pagesFile(LEGACY, q, parseLegacy).then(function (g) { return g && g.rev >= 1 ? g : f || none(); });
    }).then(function (f) { got(f, false); }, function () { missed(); }).then(function () { reading = null; });
    return reading;
  }
  // 星月夜版 / ひまわり版: the main version's data/live-data.js (rev 1 or more), else its live/data.json, else (404) the
  // edition's own live/data.json; each answer says where its pictures are (dirs: up, the uploads; old, the older ones)
  function readEdition(q) {
    function from(f, dirs) { f.dirs = dirs; return f; }
    return pagesFile(encodeURI(MAIN + DATA), q, parseCode).then(function (f) {
      // (like the main version's own reading of the older place, but a file broken by hand reads as missing here)
      if (f && !f.bad && f.rev >= 1) return from(f, { up: MAIN + IMG_DIR, old: MAIN + LEGACY_IMG });
      return pagesFile(encodeURI(MAIN + LEGACY), q, parseLegacy).then(function (g) {
        if (g) return from(g, { up: MAIN + LEGACY_IMG, old: MAIN + LEGACY_IMG });
        return pagesFile(LEGACY, q, parseLegacy).then(function (h) {
          return h ? from(h, { up: LEGACY_IMG, old: LEGACY_IMG }) : from(none(), { up: MAIN + IMG_DIR, old: MAIN + LEGACY_IMG });
        });
      });
    });
  }
  // through the API (a checked token): the repository's own copy
  function readApi() {
    if (!guard()) return Promise.resolve();
    if (reading) return reading;
    lastRead = Date.now();
    reading = serial(function () { return readData(branch); }).then(function (f) { got(f, true); }, function () {
      // the API did not answer (a limit, the network): GitHub Pages' copy, as for every visitor
      reading = null;
      return readPages();
    }).then(function () { reading = null; });
    return reading;
  }
  function readNow() { return tokenOk ? readApi() : readPages(); }
  function got(f, own) {
    if (dead) return;
    // a file broken by hand: what is shown stays as it is (the script tag's copy, or the last good read)
    if (f && f.bad) { if (window.console) console.warn('文化祭ガイド: ' + DATA + ' を読み込めません（書き方の誤り）。'); missed(); return; }
    answered = true; failing = false; shownCopy = false;
    window.clearTimeout(slowTimer);
    if (own || f.rev >= floorRev) {
      floorRev = Math.max(own ? f.rev : floorRev, f.rev);
      if (own) floorRev = f.rev;
      oldImg = f.oldImg || [];
      imgDirs = f.dirs || null;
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
  function imageUrl(name) {
    var s = String(name);
    if (!hooks || !hooks.IMG_FILE.test(s)) return '';
    if (localImg[s]) return localImg[s];
    if (imgDirs) return encodeURI(oldImg.indexOf(s) >= 0 ? imgDirs.old : imgDirs.up) + s;
    return (oldImg.indexOf(s) >= 0 ? LEGACY_IMG : IMG_DIR) + s;
  }

  /* ---------------------------------------------------------------- THE COPY and THE EDITIONS: read only, then done */
  if (copy || MAIN) {
    hooks = L.attach({
      health: health,
      confirmed: function () { return answered; },
      writable: function () { return false; },
      write: function () { return Promise.reject({ outcome: 'denied', code: 'read_only', message: 'ここでは保存できません。' }); },
      upload: function () { return Promise.reject({ outcome: 'denied', code: 'read_only', message: 'ここでは保存できません。' }); },
      deleteFile: function () { return Promise.reject({ outcome: 'denied', code: 'read_only', message: 'ここでは削除できません。' }); },
      imageUrl: imageUrl
    });
    if (!hooks) return;
    // the documents saved last, shown at once; 'stale' until a read of the file has worked (never, from a disk)
    if (copy) {
      floorRev = initial.rev;
      oldImg = initial.oldImg;
      shownCopy = true;
      hooks.take(initial.docs);
      failing = !canFetch;
    }
    hooks.healthChanged();
    slowTimer = window.setTimeout(function () { if (!answered && !dead) { slow = true; hooks.healthChanged(); } }, TIMEOUT);
    if (canFetch) {
      window.setTimeout(function () { readPages(); tick(); }, 0);
      doc.addEventListener('visibilitychange', function () { if (!doc.hidden && Date.now() - lastRead > AGAIN) readPages(); });
      window.addEventListener('online', function () { if (!doc.hidden) readPages(); });
    }
    return;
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
    // (the board read with the token goes too: it is read again after the next login)
    if (typeof bd === 'object') { bd.docs = Object.create(null); bd.loaded = false; bd.rev = 0; }
    keep('', null);
    tell('token');
  }
  (function () { var s = storedToken(); if (s) { token = s.token; kept = s.kind; } })();

  /* ---------------------------------------------------------------- the API */
  function repoPath() { return '/repos/' + enc(at.owner) + '/' + enc(at.repo); }
  function fullPath(rel) { return at.folder.concat(rel.split('/')).join('/'); }
  function filePath(rel) { return repoPath() + '/contents/' + at.folder.concat(rel.split('/')).map(enc).join('/'); }
  function refPath() { return repoPath() + '/git/refs/heads/' + branch.split('/').map(enc).join('/'); }
  // nothing is ever written under a folder named live (the older place) or outside this page's folder
  function writableRel(rel) {
    var segs = at.folder.concat(String(rel).split('/'));
    return segs.every(segOk) && segs.every(function (s) { return s.toLowerCase() !== 'live'; }) && /^(?:data\/(?:live-data\.js|board-data\.js|members\.json|restore-log\.md)|img\/uploads\/[^\/]+)$/.test(rel);
  }
  var NOT_HERE = { status: -2, code: 'path' };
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
  // another commit came in between: the branch moved ("not a fast forward") or a file's sha is out of date
  function conflict(res) {
    if (!res) return false;
    var msg = res.body && typeof res.body.message === 'string' ? res.body.message : '';
    return res.status === 409 || (res.status === 422 && (/sha/i.test(msg) || /fast.forward/i.test(msg)));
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

  /* ---------------------------------------------------------------- reading the repository */
  // a file of this folder at ref (a branch or a commit): { sha, text } or null (no file)
  function readAt(rel, ref) {
    var path = filePath(rel) + '?ref=' + enc(ref);
    return api('GET', path).then(function (res) {
      if (res.status === 404) return null;
      var b = res.body;
      if (res.status !== 200 || !isObj(b) || typeof b.sha !== 'string') throw res;
      if (typeof b.content === 'string' && b.encoding === 'base64' && (b.content || b.size === 0)) return { sha: b.sha, text: b.content ? fromB64(b.content) : '' };
      // over 1 MB the reply carries no content: the file itself, as raw text
      return api('GET', path, { accept: 'application/vnd.github.raw+json', raw: true }).then(function (r2) {
        if (r2.status !== 200 || typeof r2.body !== 'string') throw r2;
        return { sha: b.sha, text: r2.body };
      });
    });
  }
  // the data at ref: data/live-data.js, or (missing or rev 0) the older live/data.json, read only, to take over
  function readData(ref) {
    return readAt(DATA, ref).then(function (c) {
      var f = c ? parseCode(c.text) : none();
      if (f.bad) throw { status: -3, code: 'broken', file: DATA };
      if (f.rev >= 1) return f;
      return readAt(LEGACY, ref).then(function (g) {
        var h = g ? parseLegacy(g.text) : null;
        return h && h.rev >= 1 ? h : f;
      });
    });
  }

  /* ---------------------------------------------------------------- the restore memo (data/restore-log.md) */
  var LOG_HEAD = [
    '# 管理画面の変更の記録（復元用のメモ）',
    '',
    'このファイルは、GitHub 版の管理画面で保存するたびに、同じコミットで自動的に書き足されます（新しい順）。',
    'メンバーの名前・ログインID・所属・パスワード・トークンは書きません。「だれが」は権限と記録番号（メンバーの画面で総務が確かめられます）です。掲示板の記録には、掲示板そのものと同じく、投稿者の名前と本文が入ります。',
    '',
    '## 元に戻す方法',
    '',
    '1. 値を入れ直す（おすすめ）: 管理画面で「前の値」の内容をもう一度保存します。手で直すときは、`data/live-data.js` のそのキーの1行（`"キー":{…}`）を「前の値」に書き換えます（前の値が `null` なら行を消し、いちばん下の行だったときは1つ上の行の末尾の `,` も消します）。そして2行目の `"rev":` の数を1つ上げてコミットします。掲示板は `data/board-data.js` で同じようにします。',
    '2. 企画の画像: 前の画像のファイルは削除されています。その記録の「画像のファイル」の `git checkout` でファイルも戻してください。',
    '3. ある時点の状態にまとめて戻す: 「変更の前の状態」のコミットの `data/live-data.js`（と `img/uploads/`）を取り出して、`"rev":` をいまより大きくしてコミットします。',
    '4. メンバーの一覧（`data/members.json`）は暗号化されているため、手で古い版に戻さないでください（古い版に戻すと、ログインできなくなります）。管理画面で操作をやり直してください。',
    '5. `git revert` は使わないでください（GitHub Desktop の「Revert Changes in Commit」も同じです）。保存のたびに rev の行とこのメモが書き換わるため、いちばん新しいコミット以外では競合します。',
    '',
    '<!-- entries -->',
    ''
  ].join('\n');
  var LOG_OLDER = '<!-- older -->\nこれより前の記録は git の履歴にあります（`git log -p -- data/restore-log.md`）。\n';
  var NO_SHA = '（まだ記入されていません。次の保存のときに記入されます）';
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function jst(d) {
    var t = new Date(d.getTime() + 9 * 3600000);
    return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate()) + ' ' + pad(t.getUTCHours()) + ':' + pad(t.getUTCMinutes());
  }
  function logEntries(text) {
    var t = typeof text === 'string' ? text : '', i = t.indexOf('<!-- entries -->');
    if (i < 0) return [];
    t = t.slice(i + '<!-- entries -->'.length);
    // the mark of the cut, only on a line of its own (values and titles never hold "<": memoValue, oneLine)
    var o = t.lastIndexOf('\n<!-- older -->\n');
    if (o >= 0) t = t.slice(0, o + 1);
    return t.split(/\n(?=<!-- entry [a-z0-9-]{1,20} -->\n)/).map(function (s) { return s.replace(/^\s+|\s+$/g, ''); }).filter(function (s) { return /^<!-- entry /.test(s); });
  }
  // a value of the memo, one line of JSON (backquotes, < and > escaped, so that the block cannot end early and no
  // value can look like a mark of the memo; still JSON that reads back the same)
  function memoValue(v, file) {
    var s = v === undefined ? 'null' : JSON.stringify(v);
    if (s.length > LOG_VALUE) return '"（長いため省略。変更の前のコミットの ' + (file || DATA) + ' を見てください）"';
    return s.replace(/`/g, '\\u0060').replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  }
  // a title or key on the heading line: one line, no marks (a thread's title is anyone's text)
  function oneLine(t) { return String(t).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/</g, '＜').replace(/>/g, '＞').replace(/`/g, '｀'); }
  function who() {
    var a = actorNow;
    if (a && typeof a.role === 'string' && typeof a.mark === 'string') return (L.roles && L.roles.word ? L.roles.word(a.role) : a.role) + '（記録番号 ' + a.mark + '）';
    return 'メンバー登録前の入口（共通のパスワードとこの端末のトークン' + (login ? '・GitHub の ' + login : '') + '）';
  }
  function entryText(e, parent) {
    return ['<!-- entry ' + e.id + ' -->',
      '## ' + e.id + ' · ' + jst(new Date()) + '（日本時間） · ' + oneLine(e.title) + (e.key ? ' · ' + oneLine(e.key) : ''),
      '- だれが: ' + who(),
      '- 変更の前の状態: コミット ' + parent + '（このコミットに戻せば、この変更の前の状態になります）',
      '- この変更のコミット: ' + NO_SHA + '（`git log -F --grep "[' + e.id + ']"` でも探せます）',
      '- 前の値:',
      '````json',
      memoValue(e.prev, e.file),
      '````',
      '- 新しい値:',
      '````json',
      memoValue(e.next, e.file),
      '````'].concat(imgNote(e, parent)).join('\n');
  }
  // a picture replaced or removed: its file was deleted from img/uploads/ too (the value alone would point at nothing)
  function imgNote(e, parent) {
    var p = e.prev, n = e.next;
    if (!/^images\//.test(String(e.key)) || !isObj(p) || typeof p.file !== 'string' || !/^[0-9a-z.-]+$/.test(p.file) || (isObj(n) && n.file === p.file)) return [];
    if (oldImg.indexOf(p.file) >= 0) return [];
    return ['- 画像のファイル: 前の値の画像（' + p.file + '）のファイルは、この変更で削除されます。前の値に戻すときは、ファイルも戻してください: `git checkout ' + parent + ' -- "' + fullPath(IMG_DIR + p.file) + '"`'];
  }
  // the entries whose own commit is not written yet: every commit that writes an entry changes data/restore-log.md, so
  // the list of the commits that changed it (one request) names them, however many other commits (the board's replies
  // and read marks) came in between; that list failing, the commits from the head back (at most 8)
  var OPEN = '- この変更のコミット: ' + NO_SHA;
  function idOf(s) { var m = /^<!-- entry ([a-z0-9-]+) -->/.exec(s); return m ? m[1] : ''; }
  function fillWith(list, cs) {
    return list.map(function (s) {
      var id = idOf(s);
      if (!id || s.indexOf(OPEN) < 0) return s;
      for (var i = 0; i < cs.length; i++) if (cs[i].message.indexOf('[' + id + ']') >= 0) return s.replace(OPEN, '- この変更のコミット: ' + cs[i].sha);
      return s;
    });
  }
  function anyOpen(list) { return list.slice(0, 60).some(function (s) { return s.indexOf(OPEN) >= 0; }); }
  function fillShas(list, head) {
    if (!anyOpen(list)) return Promise.resolve(list);
    return api('GET', repoPath() + '/commits?sha=' + enc(head.sha) + '&path=' + enc(fullPath(LOG)) + '&per_page=60').then(function (res) {
      if (res.status !== 200 || !Array.isArray(res.body)) throw res;
      var cs = res.body.filter(function (c) { return isObj(c) && typeof c.sha === 'string' && SHA.test(c.sha) && isObj(c.commit) && typeof c.commit.message === 'string'; })
        .map(function (c) { return { sha: c.sha, message: c.commit.message }; });
      // the head itself may change the log too: it is in the list already
      return fillWith(list, cs);
    }).then(null, function () {
      var steps = 0;
      function look(c) {
        steps += 1;
        list = fillWith(list, [c]);
        if (!anyOpen(list) || steps >= 8 || !c.parent) return list;
        return commitInfo(c.parent).then(look, function () { return list; });
      }
      return look(head);
    });
  }
  function logText(prevText, add, head) {
    return fillShas(logEntries(prevText), head).then(function (list) {
      var all = add.map(function (e) { return entryText(e, head.sha); }).concat(list), out = [], size = LOG_HEAD.length, cut = false;
      for (var i = 0; i < all.length; i++) {
        var n = new TextEncoder().encode(all[i]).length + 2;
        if (out.length >= LOG_MAX || (out.length && size + n > LOG_BYTES)) { cut = true; break; }
        out.push(all[i]); size += n;
      }
      if (!cut && typeof prevText === 'string' && prevText.indexOf('<!-- older -->') >= 0) cut = true;
      return LOG_HEAD + out.join('\n\n') + '\n' + (cut ? '\n' + LOG_OLDER : '');
    });
  }

  /* ---------------------------------------------------------------- one commit (the Git Data API) */
  function commitInfo(sha) {
    return api('GET', repoPath() + '/git/commits/' + enc(sha)).then(function (res) {
      var b = res.body;
      if (res.status !== 200 || !isObj(b) || !isObj(b.tree) || typeof b.tree.sha !== 'string') throw res;
      var p = Array.isArray(b.parents) && b.parents[0] && typeof b.parents[0].sha === 'string' ? b.parents[0].sha : null;
      return { sha: sha, tree: b.tree.sha, message: typeof b.message === 'string' ? b.message : '', parent: p };
    });
  }
  function head() {
    return api('GET', repoPath() + '/git/ref/heads/' + branch.split('/').map(enc).join('/')).then(function (res) {
      var b = res.body;
      if (res.status !== 200 || !isObj(b) || !isObj(b.object) || typeof b.object.sha !== 'string' || !SHA.test(b.object.sha)) throw res;
      return commitInfo(b.object.sha);
    });
  }
  // plan(at) -> Promise<{ files: { rel: text }, memo: [{ id, title, key, prev, next }], message, done(sha) } | null>;
  // the files and the memo in one commit on the head; another commit in between: all again
  function transact(plan) {
    return serial(function () {
      return retrying(function () {
        return head().then(function (h) {
          return Promise.resolve(plan(h)).then(function (p) {
            if (!p) return null;
            var rels = Object.keys(p.files);
            if (!rels.every(writableRel)) throw NOT_HERE;
            // (no entry for the memo, as for the marks of what was read on the board: the memo stays as it is)
            var memo = p.memo && p.memo.length ? p.memo : null;
            return (memo ? readAt(LOG, h.sha).then(function (lg) { return logText(lg ? lg.text : null, memo, h); }) : Promise.resolve(null)).then(function (lt) {
              var tree = rels.map(function (r) { return { path: fullPath(r), mode: '100644', type: 'blob', content: p.files[r] }; });
              if (lt !== null) tree.push({ path: fullPath(LOG), mode: '100644', type: 'blob', content: lt });
              return api('POST', repoPath() + '/git/trees', { body: { base_tree: h.tree, tree: tree } });
            }).then(function (res) {
              if (res.status !== 201 || !isObj(res.body) || typeof res.body.sha !== 'string') throw res;
              return api('POST', repoPath() + '/git/commits', { body: { message: p.message, tree: res.body.sha, parents: [h.sha] } });
            }).then(function (res) {
              if (res.status !== 201 || !isObj(res.body) || typeof res.body.sha !== 'string' || !SHA.test(res.body.sha)) throw res;
              var sha = res.body.sha;
              return api('PATCH', refPath(), { body: { sha: sha, force: false } }).then(function (r2) {
                if (r2.status !== 200) throw r2;
                return p.done ? p.done(sha) : sha;
              });
            });
          });
        });
      });
    });
  }

  /* ---------------------------------------------------------------- writing the data */
  var KIND = { news: 'お知らせ', status: '企画の状況', stage: 'ステージの遅れ・中止', settings: '雨天時プログラムの設定', edits: '掲載内容の修正', images: '企画の画像' };
  function titleFor(path, body) {
    var name = path.split('/')[0];
    if (name === 'settings') return body && body.rain ? '雨天時プログラムに切り替え' : '晴天時プログラムに戻す';
    return (KIND[name] || 'データ') + 'を' + (body === null ? '削除' : '保存');
  }
  function messageFor(path, body) { return '管理画面: ' + titleFor(path, body) + (path.split('/')[0] === 'settings' ? '' : ' (' + path + ')'); }
  function words(e, verb, what) {
    var n = limited(e), v = verb || '保存';
    if (e && e.status === 0) return { outcome: 'offline', code: 'network', message: 'インターネットに接続できないため' + v + 'できませんでした。接続を確かめてから、もう一度お試しください。' };
    if (n) return { outcome: 'busy', code: 'rate_limited', wait: n, message: busyWords(n, v + 'できませんでした') };
    if (e && e.status === 401) return { outcome: 'denied', code: 'token', message: 'GitHub のトークンが使えないため' + v + 'できませんでした。' + (membersMode ? '総務に連絡してください（登録されているトークンの有効期限が切れている可能性があります）。' : '有効期限が切れていないか確かめて、「トークンを削除」から入力し直してください。') };
    if (e && (e.status === 403 || e.status === 404)) return { outcome: 'denied', code: 'no_write', message: 'このトークンには書き込みの権限がないため' + v + 'できませんでした。Contents を Read and write にしたトークンを入力し直してください。' };
    if (conflict(e)) return { outcome: 'failed', code: 'conflict', message: 'ほかの端末の保存と重なったため' + v + 'できませんでした。もう一度お試しください。' };
    if (e && e.status === 413) return { outcome: what === 'image' ? 'too_large' : 'failed', code: 'too_large', message: what === 'image' ? '画像が大きすぎます。別の画像でお試しください。' : v + 'できませんでした。' };
    if (e && e.status === -3) return { outcome: 'failed', code: 'broken', message: v + 'できませんでした。' + (e.file || DATA) + ' の書き方に誤りがあり、読み込めません（手で直したときの「,」や「}」の過不足など）。ほかのデータを消さないよう、保存を止めています。ファイルを直すか、直前のコミットに戻してから、もう一度お試しください。' };
    if (e && e.status === -2) return { outcome: 'failed', code: 'path', message: v + 'できませんでした（保存先のフォルダが正しくありません）。' };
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
    return transact(function (h) {
      return readData(h.sha).then(function (f) {
        var docs = f.docs, prev = has(docs, path) ? docs[path] : null;
        if (body === null) delete docs[path]; else docs[path] = body;
        // (above any rev this page has seen: a file put back by hand to an older rev is still taken by open pages)
        var rev = Math.max(f.rev, floorRev) + 1, used = imgNames(docs);
        var nf = { rev: rev, at: new Date().toISOString(), from: f.legacy ? { file: LEGACY, rev: f.rev } : f.from,
          oldImg: f.oldImg.filter(function (n) { return used.indexOf(n) >= 0; }), docs: docs };
        var title = titleFor(path, body);
        if (f.legacy) title = '旧 live/data.json（rev ' + f.rev + '）から移して、' + title;
        return { files: (function () { var o = {}; o[DATA] = codeText(nf); return o; })(),
          memo: [{ id: 'r' + rev, title: title, key: path, prev: prev, next: body }],
          message: messageFor(path, body) + ' [r' + rev + ']',
          done: function () {
            // what was written shows at once (GitHub Pages publishes it a minute or two later)
            floorRev = rev;
            saved = { at: new Date(), rev: rev, published: false };
            got(nf, true);
            tell('saved');
            watchPublish();
          } };
      });
    }).then(null, function (e) { throw words(e, verb); });
  }

  /* ---------------------------------------------------------------- the pictures (files under img/uploads/) */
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
    if (!writableRel(IMG_DIR + name)) return Promise.reject(words(NOT_HERE, 'アップロード', 'image'));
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
    // a picture of the older place stays where it is (live/ is never changed)
    if (oldImg.indexOf(String(name)) >= 0 || !writableRel(IMG_DIR + name)) return Promise.resolve({ deleted: false });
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

  /* ---------------------------------------------------------------- the members' list (data/members.json) */
  // GitHub Pages' copy, as every visitor could read it (only the admin view's gate asks for it)
  function membersPages() {
    if (!guard()) return Promise.resolve({ status: 'error', text: null });
    return within(MEMBERS + '?v=' + Math.floor(Date.now() / 60000), { credentials: 'same-origin', cache: 'no-cache' }).then(function (r) {
      if (r.status === 404) return { status: 'none', text: null };
      if (!r.ok) return { status: 'error', text: null };
      return r.text().then(function (t) { return { status: 'ok', text: t.length <= MAX_MEMBERS ? t : '' }; });
    }, function () { return { status: 'error', text: null }; });
  }
  // the repository's copy at ref (inside the queue: no other commit crosses it)
  function membersFile(ref) {
    return readAt(MEMBERS, ref || branch).then(function (c) {
      if (!c) return { status: 'none', sha: null, text: null };
      return { status: 'ok', sha: c.sha, text: c.text.length <= MAX_MEMBERS ? c.text : '' };
    });
  }
  function membersApi() {
    if (!tokenOk || !guard()) return Promise.reject(words({ status: 401 }, '読み込み'));
    return serial(function () { return membersFile(branch); }).then(null, function (e) { throw e && e.outcome ? e : words(e, '読み込み'); });
  }
  function membersWrite(fn, message, memo) {
    if (!tokenOk || !guard()) return Promise.reject(words({ status: 401 }, '保存'));
    return transact(function (h) {
      return membersFile(h.sha).then(function (cur) {
        return Promise.resolve(fn(cur, token)).then(function (text) {
          if (typeof text !== 'string') return null;
          var rev = 0;
          try { rev = JSON.parse(text).rev; } catch (e) { rev = 0; }
          var m = memo ? memo() : null;
          var o = {};
          o[MEMBERS] = text;
          return { files: o, memo: [{ id: 'm' + rev, title: m && m.title ? m.title : 'メンバーの一覧を更新', key: MEMBERS, prev: m ? m.prev : null, next: m ? m.next : null }],
            message: message + ' [m' + rev + ']', done: function () { return { ok: true }; } };
        });
      });
    }).then(null, function (e) { throw e && e.status === undefined && (e.outcome || e.code) ? e : words(e, '保存'); });
  }

  /* ---------------------------------------------------------------- the board of the admin view (data/board-data.js) */
  // The staff's board (掲示板, admin-board.js through LIVE.board, live.js): on this copy its documents are kept in the
  // repository, as code like the data (one document a line), in plain text: the repository is public, so anyone can read
  // them (the user's decision for the trials; README says so). Read through the API with this page's token only (the
  // admin view), again every BD_EVERY while the board is watched; each write is one commit (asked again by live.js with the
  // document as it is at that commit). The restore memo gets an entry for a thread made, deleted or deleted with all
  // the others, and for a thread's record removed; not for replies or the marks of what was read.
  var BOARD = 'data/board-data.js', BOARD_START = '\nwindow.BOARD_DATA = ', MAX_BOARD = 20 * 1024 * 1024;
  var BOARD_HEAD = '/* 文化祭ガイド Canvas: 管理画面の掲示板（GitHub 版のお試し用。公開のリポジトリに平文で保存されます）。管理画面が書き換えます。 */\n';
  var BD_KEY = /^(?:bdmsg|bdhelp|bdqa|bdqok|bdseen|bdqseen)\/[A-Za-z0-9_-]{1,64}$/, BD_THREAD = /^(?:bdmsg|bdhelp|bdqa)\//;
  var BD_EVERY = TEST.ghBoardMs > 0 ? TEST.ghBoardMs : 15000;
  var bd = { rev: 0, docs: Object.create(null), loaded: false, ws: [], timer: 0, reading: null, failed: false };
  function parseBoard(t) {
    var f = { rev: 0, docs: Object.create(null) }, o = null;
    if (typeof t !== 'string' || t.length > MAX_BOARD) return badFile(f);
    var i = t.indexOf(BOARD_START), j = t.lastIndexOf(';');
    if (i < 0 || j < i) return badFile(f);
    try { o = JSON.parse(lenient(t.slice(i + BOARD_START.length, j))); } catch (e) { o = null; }
    if (!isObj(o) || o.format !== 1) return badFile(f);
    if (typeof o.rev === 'number' && Math.floor(o.rev) === o.rev && o.rev >= 0) f.rev = o.rev;
    if (isObj(o.docs)) Object.keys(o.docs).forEach(function (k) { if (BD_KEY.test(k) && isObj(o.docs[k])) f.docs[k] = o.docs[k]; });
    return f;
  }
  function boardText(f) {
    return BOARD_HEAD + 'window.BOARD_DATA = {"format":1,"kind":"sfcfes35-board","rev":' + f.rev + ',"at":' + JSON.stringify(new Date().toISOString()) + ',"docs":{' +
      Object.keys(f.docs).sort().map(function (k) { return '\n' + JSON.stringify(k) + ':' + safeJson(f.docs[k]); }).join(',') + '\n}};\n';
  }
  function clone(o) { return o === undefined || o === null ? null : JSON.parse(JSON.stringify(o)); }
  function bdTell(w) {
    var q = w.q;
    if (q.doc) { var d = bd.docs[q.doc]; w.next({ exists: isObj(d), data: isObj(d) ? clone(d) : null, live: true }); return; }
    var pre = q.col + '/', out = [];
    Object.keys(bd.docs).forEach(function (k) {
      if (k.indexOf(pre) !== 0) return;
      var d = bd.docs[k];
      if (q.where && !(isObj(d) && d[q.where[0]] === q.where[2])) return;
      out.push({ id: k.slice(pre.length), data: clone(d) });
    });
    w.next({ docs: out, live: true });
  }
  function bdTellAll() { bd.ws.slice().forEach(function (w) { if (!w.dead) { try { bdTell(w); } catch (e) { window.setTimeout(function () { throw e; }, 0); } } }); }
  function bdTake(f) {
    var before = bd.loaded ? JSON.stringify(bd.docs) : null;
    if (bd.loaded && f.rev < bd.rev) return;
    bd.rev = f.rev; bd.docs = f.docs; bd.loaded = true; bd.failed = false;
    if (JSON.stringify(bd.docs) !== before) bdTellAll();
  }
  function bdRead() {
    if (bd.reading) return bd.reading;
    if (!tokenOk || !guard()) return Promise.reject(words({ status: 401 }, '読み込み'));
    bd.reading = serial(function () { return readAt(BOARD, branch); }).then(function (c) {
      var f = c ? parseBoard(c.text) : { rev: 0, docs: Object.create(null) };
      if (f.bad) throw { status: -3, code: 'broken', file: BOARD };
      bd.reading = null;
      bdTake(f);
    }).then(null, function (e) {
      bd.reading = null;
      var w = words(e, '読み込み');
      if (!bd.failed) {
        bd.failed = true;
        bd.ws.slice().forEach(function (x) { if (!x.dead && x.error) x.error({ outcome: w.outcome, code: w.code, message: '掲示板を読み込めませんでした。' + (w.outcome === 'offline' ? '接続を確かめてください。' : '少し待つと、もう一度読み込みます。') }, true); });
      }
      throw w;
    });
    return bd.reading;
  }
  function bdTick() {
    window.clearTimeout(bd.timer);
    if (!bd.ws.length) return;
    bd.timer = window.setTimeout(function () {
      if (!bd.ws.length) return;
      (doc.hidden ? Promise.resolve() : bdRead()).then(bdTick, bdTick);
    }, BD_EVERY);
  }
  function bdWatch(q, next, error) {
    var w = { q: q, next: next, error: error, dead: false };
    bd.ws.push(w);
    if (bd.loaded) window.setTimeout(function () { if (!w.dead) bdTell(w); }, 0);
    else bdRead().then(noop, noop);
    if (bd.ws.length === 1) bdTick();
    return function () {
      w.dead = true;
      var i = bd.ws.indexOf(w);
      if (i >= 0) bd.ws.splice(i, 1);
      if (!bd.ws.length) window.clearTimeout(bd.timer);
    };
  }
  function bdGet(path) {
    return (bd.loaded ? Promise.resolve() : bdRead()).then(function () { var d = bd.docs[path]; return isObj(d) ? clone(d) : null; });
  }
  function threadTitle(d) { return isObj(d) && typeof d.title === 'string' ? d.title.slice(0, 40) : ''; }
  // o: { kind: 'set' | 'update' | 'remove', path, body, merge(a, b), check(now) (throws a refusal), verb }
  function bdWrite(o) {
    if (!tokenOk || !guard()) return Promise.reject(words({ status: 401 }, o.verb));
    if (!BD_KEY.test(String(o.path))) return Promise.reject(words({ status: 422 }, o.verb));
    var result = null;
    return transact(function (h) {
      return readAt(BOARD, h.sha).then(function (c) {
        var f = c ? parseBoard(c.text) : { rev: 0, docs: Object.create(null) };
        if (f.bad) throw { status: -3, code: 'broken', file: BOARD };
        var now = isObj(f.docs[o.path]) ? f.docs[o.path] : null;
        o.check(now);
        var after = o.kind === 'remove' ? null : o.kind === 'set' ? o.body : o.merge(now, o.body);
        if (after === null) delete f.docs[o.path]; else f.docs[o.path] = after;
        f.rev += 1;
        var memo = [], thread = BD_THREAD.test(o.path), t = '';
        if (thread && o.kind === 'set' && !now) t = '掲示板: スレッドを作成';
        else if (thread && o.kind === 'remove') t = '掲示板: スレッドの記録を削除';
        else if (thread && o.kind === 'update' && isObj(o.body) && isObj(o.body.del) && !(now && isObj(now.del))) t = o.body.del.all === true ? '掲示板: すべて削除（このスレッド）' : '掲示板: スレッドを削除';
        if (t) memo.push({ id: 'b' + f.rev, title: t + (threadTitle(now || after) ? '「' + threadTitle(now || after) + '」' : ''), key: o.path, prev: now, next: after, file: BOARD });
        var files = {};
        files[BOARD] = boardText(f);
        result = f;
        return { files: files, memo: memo, message: '管理画面: 掲示板 (' + o.path + ') [b' + f.rev + ']' };
      });
    }).then(function () {
      bdTake(result);
      return { ok: true };
    }, function (e) { throw e && e.outcome ? e : words(e, o.verb); });
  }
  var boardSrc = { watch: bdWatch, get: bdGet, write: bdWrite };

  /* ---------------------------------------------------------------- attach */
  hooks = L.attach({
    health: health,
    confirmed: function () { return answered; },
    writable: function () { return tokenOk && !dead && !!branch; },
    write: write,
    upload: upload,
    deleteFile: deleteFile,
    imageUrl: imageUrl,
    board: boardSrc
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
    actor: function (o) { actorNow = isObj(o) && typeof o.role === 'string' && typeof o.mark === 'string' ? { role: o.role, mark: o.mark } : null; },
    paths: { data: DATA, images: IMG_DIR, members: MEMBERS, log: LOG },
    lastSave: function () { return saved ? { at: saved.at, rev: saved.rev, published: saved.published } : null; },
    on: function (fn) { listeners.push(fn); return function () { var i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; }
  };
  // the script tag's documents at once (GitHub Pages' copy can be some minutes old: the first read below confirms them)
  if (initial && initial.rev >= 1) {
    floorRev = initial.rev;
    oldImg = initial.oldImg;
    shownCopy = true;
    hooks.take(initial.docs);
  }
  hooks.healthChanged();
  slowTimer = window.setTimeout(function () { if (!answered && !dead) { slow = true; hooks.healthChanged(); } }, TIMEOUT);
  // the first read after this script's run (the rest of the page is set up by then)
  window.setTimeout(function () { readPages(); tick(); }, 0);
  doc.addEventListener('visibilitychange', function () { if (!doc.hidden && Date.now() - lastRead > AGAIN) readNow(); });
  window.addEventListener('online', function () { if (!doc.hidden) readNow(); });
})();
