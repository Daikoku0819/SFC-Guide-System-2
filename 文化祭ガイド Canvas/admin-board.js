/* 文化祭ガイド Canvas: 管理画面の掲示板（文実業務連絡・文実ヘルプ依頼・企画団体）。 */
/*
  The board of the admin view (S/work/board/DESIGN.md; the claude.ai copy and the trial only: the GitHub copy has no
  board). Three boards, one thread per document, read and written through LIVE.board (live.js):
    msg  文実業務連絡   総務 and the サブリーダー     states 未対応 / 対応中 / 完了
    help 文実ヘルプ依頼 総務 and the サブリーダー     states 未解決 / 対応中 / 派遣済み / 到着済み; where, when, how many people
    qa   企画団体       総務, サブリーダー, 企画責任者    states 未解決 / 解決済み; a question of one project, クラス or
                       クラス以外, seen by that project's 企画責任者 (and by every 企画責任者 when 「全体公開」)
  Who sees what is kept by this view (and by LIVE.limitTo, asked before every write): the store itself cannot tell
  members apart. What each member has read is kept per member (bdseen/<member>, bdqseen/<member>) and written only on
  the member's own actions (opening a thread, a reply, going back to the list, another board, すべて既読).
  On 企画団体, what 総務 and サブリーダー write is also recorded in bdqok/<tid> (who, and a hash of the text) before the
  thread is written; a write in their name that does not match is shown as 確かめられない書き込み (DESIGN A-R11, §16).

  admin.js calls window.ADMIN_BOARD(kit) while it builds the view and gets the section back. kit: the view's own
  helpers (el, section, part, run, say, msgBox, textField, radios, checkbox, firstProblem, ask, tabRow, selectIn, isWide,
  focusEl, ic, report, pname, dayText) and who ({ m, name, role }), mine(pid), myProjects(), badge(n), sandbox.
  The section gives admin.js: stop() (the view goes: every subscription ends), hasDraft(), shown() (its tab opened).
*/
(function () {
  'use strict';
  var G = window.GUIDE, L = window.LIVE, F = window.FESTIVAL;
  if (!G || !L || !F) return;

  // the 権限 (LIVE.roles): 総務 and 技術セクションサブリーダー have the same (soumuLike); a section's サブリーダー writes
  // help requests from their own section (依頼元 fixed)
  var RL = L.roles;
  var MARGIN = 15 * 60000;
  var MAX_SEEN = 1000, MAX_REPLIES = 100, MAX_HIST = 50;
  // a thread near the store's limit (LIVE.board refuses a write past 200 KiB): 「続きのスレッドを立てる」 is offered
  var NEAR_BYTES = 180 * 1024;
  // the festival committee's sections: 依頼元 of a help request, 送信先 of a 業務連絡 (besides 全体)
  var SECTIONS = ['一般セクション', '施設セクション', 'ステージセクション', 'メディアセクション', '技術セクション'];
  function toWord(to) { return to === 'all' ? '全体' : to; }
  var BOARDS = {
    msg: { col: 'bdmsg', label: '文実業務連絡', st: { open: '未対応', doing: '対応中', done: '完了' }, open: '未対応' },
    help: { col: 'bdhelp', label: '文実ヘルプ依頼', st: { open: '未解決', doing: '対応中', sent: '派遣済み', done: '到着済み' }, open: '未解決' },
    qa: { col: 'bdqa', label: '企画団体', st: { open: '未解決', done: '解決済み' }, open: '未解決' }
  };
  var ID_CH = 'abcdefghijklmnopqrstuvwxyz0123456789';
  function rnd(n) { var s = ''; for (var i = 0; i < n; i++) s += ID_CH.charAt(Math.floor(Math.random() * 36)); return s; }
  function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function iso(v) { return typeof v === 'string' && v && !isNaN(Date.parse(v)) ? v : null; }
  function ms(v) { var t = Date.parse(v); return isNaN(t) ? 0 : t; }
  function str(v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; }
  function person(p, withRole) {
    if (!isObj(p) || typeof p.m !== 'string' || !p.m || typeof p.name !== 'string') return null;
    var o = { m: p.m.slice(0, 64), name: p.name.slice(0, 40) };
    if (withRole) o.role = RL.ok(p.role) ? p.role : 'proj';
    return o;
  }
  function stamp(p) { return p ? { m: p.m, name: p.name } : null; }
  // who did something to a post (hid, a reply's del, a thread's del): with their 権限 when it was written (older records
  // have none: then the words say 「運営」)
  function actor(p) { var o = person(p); if (o && isObj(p) && RL.ok(p.role)) o.role = p.role; return o; }
  function actorStamp(p) { return p ? { m: p.m, name: p.name, role: p.role } : null; }
  function roleWord(r) { return r === 'sub' ? 'サブリーダー' : RL.word(r); }
  function actorWord(p) { return p && p.role ? roleWord(p.role) : '運営'; }

  /* ---------------------------------------------------------------- what a reader keeps of a thread */
  var TID = /^t[a-z0-9]{6,20}$/;
  function cleanThread(id, d, b) {
    if (!isObj(d) || d.b !== b || !TID.test(id)) return null;
    var by = person(d.by, true), at = iso(d.at);
    if (!by || !at || typeof d.title !== 'string' || typeof d.body !== 'string') return null;
    var st = isObj(d.st) && BOARDS[b].st[d.st.v] ? { v: d.st.v, by: person(d.st.by), at: iso(d.st.at) } : { v: 'open', by: null, at: null };
    var th = {
      id: id, b: b, title: str(d.title, 400), body: str(d.body, 6000), by: by, at: at, edAt: iso(d.edAt),
      n: typeof d.n === 'number' && d.n >= 1 ? Math.floor(d.n) : 1, last: iso(d.last) || at,
      st: st, hist: [], mod: { pin: !!(isObj(d.mod) && d.mod.pin), lock: !!(isObj(d.mod) && d.mod.lock) },
      hid: isObj(d.hid) ? { by: actor(d.hid.by), at: iso(d.hid.at) } : null, replies: [], help: null, qa: null, vis: null, qpid: null,
      // deleted: kept as a record (not shown on the board; written out by 書き出す)
      del: isObj(d.del) ? { by: actor(d.del.by), at: iso(d.del.at), all: d.del.all === true } : null,
      to: b === 'msg' ? (SECTIONS.indexOf(d.to) >= 0 ? d.to : 'all') : null,
      // the thread this one goes on from, and the one that goes on from it (「続きのスレッドを立てる」)
      prev: TID.test(d.prev) ? d.prev : null, next: TID.test(d.next) ? d.next : null
    };
    if (Array.isArray(d.hist)) d.hist.slice(-MAX_HIST).forEach(function (h) {
      if (isObj(h) && (BOARDS[b].st[h.v] || h.v === 'edit') && iso(h.at)) th.hist.push({ v: h.v, by: person(h.by), at: h.at });
    });
    if (isObj(d.replies)) Object.keys(d.replies).forEach(function (rid) {
      var r = d.replies[rid], rb = isObj(r) ? person(r.by, true) : null;
      if (!rb || !/^r[a-z0-9]{6,20}$/.test(rid) || !iso(r.at)) return;
      th.replies.push({ id: rid, by: rb, at: r.at, body: str(r.body, 6000), edAt: iso(r.edAt),
        del: isObj(r.del) ? { by: actor(r.del.by), at: iso(r.del.at), hid: !!r.del.hid } : null });
    });
    // (a hidden body, or a deleted or hidden reply, stays hidden even if its text was written back into the document)
    if (th.hid) th.body = '';
    th.replies.forEach(function (r) { if (r.del) r.body = ''; });
    th.replies.sort(function (x, y) { return ms(x.at) - ms(y.at) || (x.id < y.id ? -1 : 1); });
    if (b === 'help') {
      var h = isObj(d.help) ? d.help : {}, pl = isObj(h.place) ? h.place : {};
      th.help = {
        place: { id: typeof pl.id === 'string' ? pl.id : null, text: str(pl.text, 60) },
        day: h.day === 'sat' || h.day === 'sun' ? h.day : null,
        from: /^\d\d:\d\d$/.test(h.from) ? h.from : null, to: /^\d\d:\d\d$/.test(h.to) ? h.to : null,
        now: h.now === true, people: typeof h.people === 'number' ? Math.max(1, Math.min(50, Math.floor(h.people))) : 1,
        who: str(h.who, 40)
      };
    }
    if (b === 'qa') {
      var q = isObj(d.qa) ? d.qa : {};
      if (typeof q.pid !== 'string') return null;
      th.qa = { pid: q.pid, tag: q.tag === 'class' || q.tag === 'other' ? q.tag : autoTag(q.pid), tagBy: person(q.tagBy), tagAt: iso(q.tagAt),
        // (a record made for a project is a 総務's or a サブリーダー's: any other is not shown as one)
        proxy: isObj(q.proxy) && RL.staff(by.role) ? { from: str(q.proxy.from, 40) } : null };
      th.qpid = q.pid;
      th.vis = d.vis === 'all' ? 'all' : 'group';
      th.visBy = person(d.visBy);
      th.visAt = iso(d.visAt);
    }
    return th;
  }
  function autoTag(pid) { var p = G.projById[pid]; return p && p.group === 'class' ? 'class' : 'other'; }
  // the number of events of a thread, as read: n, or more when two writes at once kept only one of their numbers
  // (a reply deleted or hidden counts twice: its post, and its removal)
  function nOf(th) {
    var c = 1 + th.replies.length + th.replies.filter(function (r) { return !!r.del; }).length +
      (th.b === 'msg' ? 0 : th.hist.filter(function (h) { return h.v !== 'edit'; }).length);
    return Math.max(th.n, c);
  }

  // SHA-256 of a string's UTF-8 (ES5, synchronous: the screen checks many short texts as it draws); the first 16 bytes,
  // base64 (the h of bdqok, DESIGN §4.1)
  var SHA_K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01,
    0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f,
    0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70,
    0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
    0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  var hashMemo = {}, hashN = 0;
  function sha256(str) {
    var s = unescape(encodeURIComponent(str)), n = s.length, i, j;
    var words = [], bits = n * 8;
    for (i = 0; i < n; i++) words[i >> 2] |= s.charCodeAt(i) << (24 - (i % 4) * 8);
    words[n >> 2] |= 0x80 << (24 - (n % 4) * 8);
    var len = (((n + 8) >> 6) + 1) * 16;
    for (i = 0; i < len; i++) words[i] = words[i] | 0;
    words[len - 1] = bits;
    words[len - 2] = Math.floor(bits / 0x100000000);
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19], w = [];
    function rotr(x, c) { return (x >>> c) | (x << (32 - c)); }
    for (i = 0; i < len; i += 16) {
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (j = 0; j < 64; j++) {
        if (j < 16) w[j] = words[i + j];
        else {
          var x = w[j - 15], y = w[j - 2];
          w[j] = (w[j - 16] + (rotr(x, 7) ^ rotr(x, 18) ^ (x >>> 3)) + w[j - 7] + (rotr(y, 17) ^ rotr(y, 19) ^ (y >>> 10))) | 0;
        }
        var t1 = (h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + SHA_K[j] + w[j]) | 0;
        var t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    var out = [];
    for (i = 0; i < 8; i++) out.push((H[i] >>> 24) & 255, (H[i] >>> 16) & 255, (H[i] >>> 8) & 255, H[i] & 255);
    return out;
  }
  function textHash(str) {
    str = String(str);
    if (Object.prototype.hasOwnProperty.call(hashMemo, str)) return hashMemo[str];
    if (++hashN > 2000) { hashMemo = {}; hashN = 1; }
    var b = sha256(str).slice(0, 16), bin = '';
    for (var i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]);
    return (hashMemo[str] = window.btoa(bin));
  }

  window.ADMIN_BOARD = function (K) {
    var el = K.el, who = K.who, staff = who.role !== 'proj', soumu = RL.soumuLike(who.role), mySec = RL.section(who.role);
    // 総務 itself: 「掲示板をすべて削除」 and the deletion of another member's thread (技術セクションサブリーダー has the
    // rest of the 総務 tools)
    var boss = who.role === 'soumu';
    // the 業務連絡 of a section's サブリーダー (not 技術): sent to 全体 or their own section; the list starts with those
    // two, as two groups (TO_MINE)
    var TO_MINE = 'mine', toStart = mySec ? TO_MINE : 'all';
    var LB = L.board;
    var boards = staff ? ['msg', 'help', 'qa'] : ['qa'];
    var store = { msg: {}, help: {}, qa: {} };          // board -> tid -> thread
    var qaSrc = {};                                     // the 企画責任者's queries: key -> { tid: thread }
    var answered = {};                                  // query key -> has answered once
    var raw = {};                                       // path -> the document as stored (for update's full)
    var offs = [];
    var seenPath = (staff ? 'bdseen/' : 'bdqseen/') + who.m;
    var seen = { v: 1, base: null, t: {}, at: null }, seenIn = false, seenDirty = false, seenBusy = false, seenAgain = false;
    // a read that failed (not only slow): the own marks were not read (seenErr), or a board's threads were not (qFail:
    // query key -> true). Then nothing is written that would lose marks: the marks are read again first, and the record
    // is not made smaller (compact) while some threads are missing
    var seenErr = false, qFail = {};
    // (a 総務 or サブリーダー who was a 企画責任者: their marks still in bdqseen, if the 総務's screen did not move them;
    // read at the start, taken in, and the old document removed after the first save, DESIGN §4.1)
    var oldSeen = null;
    // 【A-R11】the records only 総務 and サブリーダー write (bdqok/<tid>): what each of their writes on a 企画団体 question
    // is (who, and a hash of the text). A write in a 総務's or サブリーダー's name that does not match is shown as one that
    // cannot be checked (on claude.ai every 企画責任者 is an editor too: §16, so this only tells, it does not keep out)
    var okDocs = {}, okIn = false, okV = 0;
    // what this screen wrote in those records (tid -> { t, r: { rid: entry }, x }), and the records being written back
    // (healing: tid -> true): two first writes at once each make the record with set, and the later one drops the other's
    // entry. The author's own screen writes its missing entry back on its next action, as an update (merged: never a
    // set), and only an entry it wrote itself whose text is still the thread's (DESIGN §4.3)
    var okMine = {}, healing = {};
    var ready = false, known = null, fresh = 0, loadErr = '';
    var cur = { b: boards[0], tid: null, mode: 'list', st: 'all', tag: 'all', to: toStart, q: '', fkey: null };
    var full = {};                                      // tid -> a write was refused as too large
    var forms = {}, replies = {};
    var sound = soundPref();

    /* ---------------------------------------------------------------- the section */
    var s = K.section('board', '掲示板', null);
    var LABEL = { msg: BOARDS.msg.label, help: BOARDS.help.label, qa: staff ? BOARDS.qa.label : '文実への質問' };
    var boardRow = null, toolsTab = null, toolsOn = false;
    // (総務 writes out and removes the whole board; 技術セクションサブリーダー only writes out)
    var TOOLS_TAB = boss ? '書き出しと削除' : '書き出し', TOOLS_HEAD = boss ? '掲示板の書き出しと削除' : '掲示板の書き出し';
    if (boards.length > 1) {
      // (総務 and 技術セクションサブリーダー: the export (総務: and the removal of the whole board) are a tab of their own after the boards)
      var tabItems = boards.map(function (b) {
        return { key: b, id: K.nid('bdtab'), controls: 'adm-board-split', label: LABEL[b] };
      });
      if (soumu) tabItems.push({ key: 'tools', id: K.nid('bdtab'), controls: 'adm-board-tools', label: TOOLS_TAB });
      boardRow = K.tabRow('adm-subtabs bd-boards', '掲示板の種類', tabItems, function (k) { if (k === 'tools') showTools(); else switchBoard(k); });
      if (soumu) toolsTab = tabItems[tabItems.length - 1].btn;
    }
    var newLine = el('p', { class: 'bd-newline', role: 'status' });
    var newBtn = el('button', { type: 'button', class: 'btn primary bd-new' }, [K.ic('plus'), el('span')]);
    var qIn = el('input', { type: 'search', class: 'adm-q', autocomplete: 'off', enterkeyhint: 'search', 'aria-label': '掲示板を検索' });
    var soundBtn = soumu ? el('button', { type: 'button', class: 'btn adm-small bd-sound', 'aria-pressed': sound ? 'true' : 'false', text: '音を出す' }) : null;
    var flt = el('div', { class: 'bd-flts' });
    var countLine = el('p', { class: 'bd-count', 'aria-live': 'polite' });
    var allRead = el('button', { type: 'button', class: 'btn adm-small bd-allread', text: 'すべて既読' });
    var list = el('ul', { class: 'bd-list', 'aria-label': 'スレッドの一覧' });
    var listMsg = el('p', { class: 'adm-msg bd-loadmsg', role: 'status' });
    var tools = el('div', { class: 'bd-tools' }, [newBtn, el('div', { class: 'search adm-search' }, [K.ic('search'), qIn])]);
    var left = el('div', { class: 'bd-left' }, [tools, flt, el('div', { class: 'bd-cbar' }, [countLine, soundBtn, allRead]), newLine, listMsg, list]);
    var right = el('div', { class: 'bd-right' });
    var split = el('div', { class: 'bd-split', id: 'adm-board-split' }, [left, right]);
    var toolsBox = soumu ? toolsPart() : null;
    s.node.classList.add(staff ? 'bd-staff' : 'bd-proj');
    // (the board tabs control the two sides; a 企画責任者 has one board: its heading 文実への質問 instead)
    if (boardRow) split.setAttribute('role', 'tabpanel');
    if (toolsBox && toolsTab) { toolsBox.id = 'adm-board-tools'; toolsBox.hidden = true; toolsBox.setAttribute('role', 'tabpanel'); toolsBox.setAttribute('aria-labelledby', toolsTab.id); }
    s.node.appendChild(K.part(s, 'board', '掲示板', [boardRow || el('h3', { class: 'adm-sub bd-head', text: LABEL.qa }), split, toolsBox]));

    newBtn.addEventListener('click', function () { openForm(); });
    var qTimer = 0;
    qIn.addEventListener('input', function () { window.clearTimeout(qTimer); qTimer = window.setTimeout(function () { cur.q = qIn.value; drawList(); }, 120); });
    allRead.addEventListener('click', function () {
      if (allRead.getAttribute('aria-disabled') === 'true') return;
      visibleIn(cur.b).forEach(function (th) { seen.t[th.id] = nOf(th); });
      seenDirty = true;
      saveSeen();
      drawAll();
    });
    if (soundBtn) soundBtn.addEventListener('click', function () {
      sound = !sound;
      soundBtn.setAttribute('aria-pressed', sound ? 'true' : 'false');
      keepSoundPref(sound);
      if (sound) beep(true);
    });
    newLine.addEventListener('click', function (e) {
      if (!e.target.closest || !e.target.closest('button')) return;
      fresh = 0; newLine.textContent = '';
      left.scrollTop = 0;
      var first = list.querySelector('.bd-row');
      if (first) K.focusEl(first);
    });

    /* ---------------------------------------------------------------- who sees what */
    function mine(pid) { return K.mine(pid); }
    function visible(th) { return !th.del && (staff || (th.b === 'qa' && (mine(th.qa.pid) || th.vis === 'all'))); }
    // a thread on the board (not deleted)
    function liveTh(b, tid) { var t = tid ? store[b][tid] : null; return t && !t.del ? t : null; }
    function visibleIn(b) {
      var out = [];
      for (var id in store[b]) if (visible(store[b][id])) out.push(store[b][id]);
      return out;
    }
    function own(x) { return x.by.m === who.m; }
    function isStaffBy(p) { return RL.staff(p.role); }
    // 【A-R11】a 企画団体 thread against its bdqok record: th.bad (the thread in a 総務's or サブリーダー's name does not
    // match), r.bad (the same for a reply), th.qa.proxyBad; and what a 総務 hid stays hidden (x), even if the text was
    // written back. Once per thread object and record (cleanThread makes a new object on every read)
    function thHash(t, b) { return textHash(t + '\n' + b); }
    function checkOk(th) {
      if (!th || th.b !== 'qa' || th.okV === okV) return;
      th.okV = okV;
      var o = isObj(okDocs[th.id]) ? okDocs[th.id] : {}, t = isObj(o.t) ? o.t : null, rs = isObj(o.r) ? o.r : {}, x = isObj(o.x) ? o.x : {};
      if (x._t && !th.hid) { th.hid = { by: null, at: null }; th.body = ''; }
      th.bad = isStaffBy(th.by) && !(t && t.m === th.by.m && (th.hid || t.h === thHash(th.title, th.body)));
      th.qa.proxyBad = !!th.qa.proxy && (th.bad || !(t && t.proxy));
      th.replies.forEach(function (r) {
        if (x[r.id] === true && !r.del) { r.del = { by: null, at: null, hid: true }; r.body = ''; }
        var e = isObj(rs[r.id]) ? rs[r.id] : null;
        r.bad = isStaffBy(r.by) && !(e && e.m === r.by.m && (r.del || e.h === textHash(r.body)));
      });
    }
    // written before the thread itself (DESIGN §4.3): an update of the record when it is there, else a new record (one
    // that came meanwhile from another 総務 is merged: the update's gone is not expected then). Only 総務 and
    // サブリーダー, only for 企画団体
    function okPut(tid, qpid, fields) {
      if (!staff) return Promise.resolve(null);
      var path0 = 'bdqok/' + tid, was = okDocs[tid];
      var kept = function (res) { okMine[tid] = LB.merge(okMine[tid] || {}, fields); return res; };
      var fresh0 = function () {
        var d = LB.merge({ v: 1, qpid: qpid, t: null, r: {}, x: {} }, fields);
        return LB.set(path0, d).then(function (res) { okDocs[tid] = d; okV++; return kept(res); });
      };
      if (!isObj(was)) return fresh0();
      var full = LB.merge(was, fields);
      return LB.update(path0, fields, full).then(function (res) { okDocs[tid] = LB.merge(okDocs[tid] || was, fields); okV++; return kept(res); },
        function (e) { if (e && e.outcome === 'gone') return fresh0(); throw e; });
    }
    // the entries this screen wrote that its record has lost (a race of two first writes), written back: an update of
    // those entries only. An entry is written back only while the thread still holds the text it was made for (and a
    // hidden one, x, always: it only hides). Called on the member's actions (saveSeen), never from a subscription
    function healOk() {
      if (!staff || !okIn) return;
      Object.keys(okMine).forEach(function (tid) {
        var th = store.qa[tid], mineR = okMine[tid], rec = isObj(okDocs[tid]) ? okDocs[tid] : null;
        if (!th || th.del || healing[tid]) return;
        var miss = {}, n = 0, rr = rec && isObj(rec.r) ? rec.r : {}, rx = rec && isObj(rec.x) ? rec.x : {};
        var same = function (a, b) { return isObj(a) && isObj(b) && a.m === b.m && a.h === b.h; };
        if (isObj(mineR.t) && !same(rec && rec.t, mineR.t) && th.by.m === who.m && !th.hid && thHash(th.title, th.body) === mineR.t.h) { miss.t = mineR.t; n++; }
        if (isObj(mineR.r)) Object.keys(mineR.r).forEach(function (rid) {
          var e = mineR.r[rid], r = null;
          th.replies.forEach(function (x) { if (x.id === rid) r = x; });
          if (r && !r.del && r.by.m === who.m && textHash(r.body) === e.h && !same(rr[rid], e)) { miss.r = miss.r || {}; miss.r[rid] = e; n++; }
        });
        if (isObj(mineR.x)) Object.keys(mineR.x).forEach(function (k) { if (mineR.x[k] === true && rx[k] !== true) { miss.x = miss.x || {}; miss.x[k] = true; n++; } });
        if (!n || !rec) return;
        healing[tid] = true;
        okPut(tid, th.qpid, miss).then(function () { delete healing[tid]; drawAll(); }, function () { delete healing[tid]; });
      });
    }
    function okMe(h) { return { m: who.m, name: who.name, role: who.role, h: h }; }
    // the record first (a 企画団体 thread, by 総務 or サブリーダー), then the write
    function okThen(th, fields, write) {
      if (!staff || th.b !== 'qa' || !fields) return write();
      return okPut(th.id, th.qpid, fields).then(write);
    }
    function canState(th) { return staff || (th.b === 'qa' && mine(th.qa.pid)); }
    function canVis(th) {
      if (th.b !== 'qa') return false;
      if (soumu) return true;
      if (staff) return !!th.qa.proxy && own(th);
      return mine(th.qa.pid) && (own(th) || !!th.qa.proxy);
    }
    function othersReplied(th) { return th.replies.some(function (r) { return r.by.m !== th.by.m; }); }
    function canEditText(th) { return own(th) && !th.hid && !othersReplied(th); }
    function canEditHelp(th) { return th.b === 'help' && own(th) && !th.hid; }
    // 送信先 of a 業務連絡: who posted it, and a 総務, change it at any time (also after replies: it is not the text)
    function canTo(th) { return th.b === 'msg' && (own(th) || soumu); }
    // a thread: who posted it (while it has no reply) and 総務 (not 技術セクションサブリーダー: LIVE.limitTo refuses it too)
    function canDelete(th) { return boss || (own(th) && !th.replies.length); }
    function canReply(th) { return !th.mod.lock && visible(th); }

    /* ---------------------------------------------------------------- unread */
    function unread(th) {
      if (Object.prototype.hasOwnProperty.call(seen.t, th.id)) return nOf(th) > seen.t[th.id];
      return seen.base !== null && ms(th.last) > ms(seen.base);
    }
    function maxLast(b) {
      var m = 0;
      (b ? [b] : boards).forEach(function (x) { visibleIn(x).forEach(function (th) { m = Math.max(m, ms(th.last)); }); });
      return m;
    }
    function markRead(th) {
      if (!th) return;
      if (seen.t[th.id] !== nOf(th)) { seen.t[th.id] = nOf(th); seenDirty = true; }
    }
    // the record made smaller before it is written: the base moves up to just before the oldest unread thread (never
    // past the newest thread less MARGIN: a device whose clock is behind), and what it covers is dropped
    function compact() {
      if (Object.keys(qFail).length) return;
      var all = [], ids = {};
      boards.forEach(function (b) { visibleIn(b).forEach(function (th) { all.push(th); ids[th.id] = th; }); });
      var top = maxLast(), cap = top ? top - MARGIN : 0, oldest = Infinity;
      all.forEach(function (th) { if (unread(th)) oldest = Math.min(oldest, ms(th.last)); });
      var nb = oldest < Infinity ? Math.min(oldest - 1, cap) : cap;
      if (nb > ms(seen.base)) seen.base = new Date(nb).toISOString();
      var t = {};
      for (var id in seen.t) if (ids[id] && ms(ids[id].last) > ms(seen.base)) t[id] = seen.t[id];
      var keys = Object.keys(t);
      if (keys.length > MAX_SEEN) {
        keys.sort(function (a, c) { return ms(ids[a].last) - ms(ids[c].last); });
        keys.slice(0, keys.length - MAX_SEEN).forEach(function (k) { seen.base = new Date(Math.max(ms(seen.base), ms(ids[k].last))).toISOString(); delete t[k]; });
      }
      seen.t = t;
    }
    // written on the member's own actions only (never from a subscription or a timer)
    function saveSeen() {
      healOk();
      if (!seenDirty || !ready) return;
      if (seenBusy) { seenAgain = true; return; }
      if (seenErr) {
        // (the own marks could not be read: read them now, before anything is written over them)
        seenBusy = true;
        LB.get(seenPath).then(function (d) {
          seenErr = false;
          if (d) takeSeen(d);
          else if (seen.base === null) { var top = maxLast(); seen.base = new Date(top ? top - MARGIN : 0).toISOString(); }
        }, function () { /* still not read: nothing is written */ }).then(function () {
          seenBusy = false; seenAgain = false;
          if (!seenErr) { saveSeen(); drawAll(); }
        });
        return;
      }
      compact();
      seenDirty = false;
      seenBusy = true;
      seen.at = new Date().toISOString();
      LB.set(seenPath, { v: 1, base: seen.base, t: seen.t, at: seen.at }).then(function () {
        if (oldSeen) { var od = oldSeen; oldSeen = null; LB.remove('bdqseen/' + who.m, od).then(null, function () { /* left: no harm */ }); }
      }, function () { seenDirty = true; }).then(function () {
        seenBusy = false;
        if (seenAgain) { seenAgain = false; saveSeen(); }
      });
    }
    function takeSeen(d) {
      if (!isObj(d)) return;
      if (iso(d.base) && ms(d.base) > ms(seen.base)) seen.base = d.base;
      if (isObj(d.t)) for (var id in d.t) if (typeof d.t[id] === 'number' && !(seen.t[id] >= d.t[id])) seen.t[id] = d.t[id];
    }
    function counts(b) {
      var c = { all: 0, open: 0, doing: 0, sent: 0, done: 0, un: 0, unOwn: 0, cls: 0, oth: 0 };
      visibleIn(b).forEach(function (th) {
        c.all++; c[th.st.v]++;
        if (unread(th)) { c.un++; if (staff || mine(th.qa.pid)) c.unOwn++; }
        if (th.qa) { if (th.qa.tag === 'class') c.cls++; else c.oth++; }
      });
      return c;
    }

    /* ---------------------------------------------------------------- reading */
    function take(b, docs, key) {
      var map = {};
      docs.forEach(function (x) {
        var th = cleanThread(x.id, x.data, b);
        if (th) { map[th.id] = th; raw[BOARDS[b].col + '/' + th.id] = x.data; }
      });
      if (b === 'qa' && key) {
        qaSrc[key] = map;
        map = {};
        for (var k in qaSrc) for (var id in qaSrc[k]) map[id] = qaSrc[k][id];
      }
      store[b] = map;
    }
    function queries() {
      var qs = [];
      if (staff) boards.forEach(function (b) { qs.push({ key: b, b: b, q: { col: BOARDS[b].col } }); });
      else {
        K.myProjects().forEach(function (p) { qs.push({ key: 'p:' + p.id, b: 'qa', q: { col: 'bdqa', where: ['qpid', '==', p.id] } }); });
        qs.push({ key: 'all', b: 'qa', q: { col: 'bdqa', where: ['vis', '==', 'all'] } });
      }
      return qs;
    }
    function start() {
      if (offs.length || !LB || !LB.available()) { if (!LB || !LB.available()) listMsg.textContent = '掲示板を読み込めません。'; return; }
      var qs = queries();
      qs.forEach(function (x) {
        offs.push(LB.watch(x.q, function (snap) {
          take(x.b, snap.docs, x.key);
          delete qFail[x.key];
          if (snap.live) answered[x.key] = true;
          changed();
        }, function (e, soft) {
          loadErr = e.message;
          if (!soft) { answered[x.key] = true; qFail[x.key] = true; }
          changed();
        }));
      });
      offs.push(LB.watch({ col: 'bdqok' }, function (snap) {
        var m = {};
        snap.docs.forEach(function (x) { if (isObj(x.data)) m[x.id] = x.data; });
        okDocs = m; okV++;
        if (snap.live) okIn = true;
        changed();
      }, function (e, soft) { if (!soft) { okIn = true; okV++; } changed(); }));
      if (staff) LB.get('bdqseen/' + who.m).then(function (d) {
        if (!isObj(d)) return;
        oldSeen = d;
        takeSeen(d);
        seenDirty = true;
        changed();
      }, function () { /* (none, or not read: nothing to move) */ });
      offs.push(LB.watch({ doc: seenPath }, function (snap) {
        if (snap.data) takeSeen(snap.data);
        if (snap.live) { seenIn = true; seenErr = false; }
        changed();
      }, function (e, soft) { if (!soft) { seenIn = true; seenErr = seen.base === null; } changed(); }));
    }
    function allAnswered() {
      var ok = seenIn && okIn;
      queries().forEach(function (x) { if (!answered[x.key]) ok = false; });
      return ok;
    }
    function changed() {
      boards.forEach(function (b) { for (var id in store[b]) checkOk(store[b][id]); });
      if (!ready && allAnswered()) {
        ready = true;
        // the first time: what is older than the newest thread less MARGIN counts as read
        if (seen.base === null && !seenErr) {
          var top = maxLast();
          seen.base = new Date(top ? top - MARGIN : 0).toISOString();
          seenDirty = true;
        }
      }
      // what came while it was open is read (written on the next action)
      var th = liveTh(cur.b, cur.tid);
      if (th && cur.mode === 'thread' && shownNow()) markRead(th);
      if (cur.tid && !th && cur.mode === 'thread') {
        // (deleted, or out of sight now)
        cur.tid = null; cur.mode = 'list';
        say(listMsg, 'このスレッドは削除されたか、表示できなくなりました。');
      }
      noticeNew();
      drawAll();
    }
    // a new thread that someone else posted: the line over the list, and (help, 総務) a short sound
    function noticeNew() {
      if (!ready) return;
      var ids = {};
      boards.forEach(function (b) { for (var id in store[b]) ids[id] = store[b][id]; });
      if (known) {
        var n = 0, help = false;
        for (var id in ids) if (!known[id] && !own(ids[id]) && visible(ids[id])) { if (ids[id].b === cur.b) n++; if (ids[id].b === 'help') help = true; }
        if (n && shownNow()) { fresh += n; newLine.textContent = ''; newLine.appendChild(el('button', { type: 'button', class: 'link-btn', text: '新しい投稿が' + fresh + '件あります' })); }
        if (help && soumu && sound) beep(false);
      }
      known = ids;
    }
    function say(box, t) { box.textContent = t || ''; }

    /* ---------------------------------------------------------------- the sound (総務 only) */
    var actx = null;
    function soundPref() {
      if (!soumu) return false;
      try { return K.sandbox ? K.sandbox.get('bdSound') === true : window.localStorage.getItem('sfcfes35.bdSound') === '1'; } catch (e) { return false; }
    }
    function keepSoundPref(on) {
      try { if (K.sandbox) K.sandbox.set('bdSound', on); else window.localStorage.setItem('sfcfes35.bdSound', on ? '1' : '0'); } catch (e) { /* this visit only */ }
    }
    function beep(first) {
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!actx) { if (!first) return; actx = new AC(); }
        var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
        o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
        o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + 0.4);
      } catch (e) { /* no sound */ }
    }

    /* ---------------------------------------------------------------- words */
    function whoText(p) {
      if (!p) return '';
      // (the サブリーダー of before the sections: as their posts said then)
      var r = p.role === 'sub' ? 'サブリーダー' : RL.word(p.role);
      return p.name + (r && p.name.indexOf(r) < 0 ? '（' + r + '）' : '');
    }
    function placeName(id) { var pl = id ? G.placeById[id] : null; return pl ? pl.name : id ? '（見つからない場所）' : ''; }
    function whereText(h) { var n = placeName(h.place.id); return n && h.place.text ? n + '（' + h.place.text + '）' : n || h.place.text; }
    function whenText(h) {
      if (h.now) return 'すぐ';
      return (h.day ? K.dayText(h.day) + ' ' : '') + (h.from || '') + '〜' + (h.to || '');
    }
    function projName(pid) { var p = G.projById[pid]; return p ? K.pname(p) : '（見つからない企画）'; }
    function plain(t) { return G.fmt ? G.fmt.plain(t) : t; }
    function stWord(th) { return BOARDS[th.b].st[th.st.v] + ((th.st.v === 'doing' || th.st.v === 'sent') && th.st.by ? ' ' + th.st.by.name : ''); }
    function stTag(th, big) {
      return el('span', { class: 'bd-st ' + th.st.v + (big ? ' big' : '') }, [th.st.v === 'done' ? el('span', { 'aria-hidden': 'true', text: '✓' }) : null, el('span', { text: big ? BOARDS[th.b].st[th.st.v] : stWord(th) })]);
    }
    function excerpt(th) {
      if (th.b === 'help') return whereText(th.help) + '・' + whenText(th.help) + '・' + th.help.people + '人';
      if (th.b === 'qa') return projName(th.qa.pid) + '・' + (th.qa.tag === 'class' ? 'クラス' : 'クラス以外');
      var t = th.hid ? '' : plain(th.body).replace(/\s+/g, ' ');
      return t.length > 40 ? t.slice(0, 40) + '…' : t;
    }
    // (only a reply that matches its record counts: 【A-R11】)
    function staffAnswered(th) { checkOk(th); return th.replies.some(function (r) { return !r.del && isStaffBy(r.by) && !r.bad; }); }
    var BAD = '（確かめられない書き込み）';
    function byText(x) { checkOk(x.b ? x : null); return whoText(x.by) + (x.bad ? BAD : ''); }
    function proxyText(th) { return th.qa.proxyBad ? '代理で記録（記録した人を確かめられません）' : '代理で記録: ' + whoText(th.by); }

    /* ---------------------------------------------------------------- the list */
    function sortList(b, arr) {
      var rank = function (th) { return th.mod.pin ? 0 : (b !== 'qa' && th.st.v !== 'done') ? 1 : 2; };
      var when = function (th) {
        var h = th.help;
        if (h.now) return 0;
        var d = h.day === 'sun' ? 1 : 0, m = h.from ? parseInt(h.from, 10) * 60 + parseInt(h.from.slice(3), 10) : 1440;
        return 1 + d * 1440 + m;
      };
      return arr.sort(function (x, y) {
        return rank(x) - rank(y) || (b === 'help' && rank(x) === 1 ? when(x) - when(y) : 0) || ms(y.last) - ms(x.last) || (x.id < y.id ? -1 : 1);
      });
    }
    function hay(th) {
      var f = [th.title, plain(th.body)];
      th.replies.forEach(function (r) { if (!r.del) f.push(plain(r.body)); });
      if (th.help) { f.push(whereText(th.help)); f.push(th.help.who); }
      if (th.to) f.push(toWord(th.to));
      if (th.qa) f.push(projName(th.qa.pid));
      return G.hayOf(f);
    }
    function filtered() {
      var toks = G.tokensOf(cur.q || '');
      return sortList(cur.b, visibleIn(cur.b).filter(function (th) {
        if (cur.st !== 'all' && th.st.v !== cur.st) return false;
        if (cur.b === 'qa' && cur.tag !== 'all' && th.qa.tag !== cur.tag) return false;
        if (cur.b === 'msg' && cur.to === TO_MINE) { if (th.to !== 'all' && th.to !== mySec) return false; }
        else if (cur.b === 'msg' && cur.to !== 'all' && th.to !== cur.to.slice(3)) return false;
        return !toks.length || G.hasAll(hay(th), toks);
      }));
    }
    function fBtn(label, n, on, fn) {
      var b = el('button', { type: 'button', class: 'adm-fbtn', 'aria-pressed': on ? 'true' : 'false' }, [el('span', { text: label }), el('span', { class: 'adm-fn', text: String(n) })]);
      b.addEventListener('click', fn);
      return b;
    }
    var toSelId = K.nid('bdto');
    function drawFilters(c) {
      var keep = document.activeElement && flt.contains(document.activeElement) ? document.activeElement.textContent : null;
      var keepSel = document.activeElement && flt.contains(document.activeElement) && document.activeElement.tagName === 'SELECT';
      K.clear(flt);
      var W = BOARDS[cur.b].st;
      var stItems = [['all', 'すべて', c.all]].concat(Object.keys(W).map(function (k) { return [k, W[k], c[k]]; }));
      if (cur.b === 'msg') {
        // 送信先: すべて, 全体, or one section (cur.to 'all' or 'to:' + the stored value)
        var tc = {};
        visibleIn('msg').forEach(function (th) { tc[th.to] = (tc[th.to] || 0) + 1; });
        // (one choice with the number of each: the buttons took three lines. A section's サブリーダー first has 全体と〇〇,
        // their start, shown as two groups)
        var toSel = el('select', { id: toSelId, class: 'adm-input adm-csel bd-tosel', 'aria-label': '送信先' },
          (mySec ? [[TO_MINE, '全体と' + mySec, (tc.all || 0) + (tc[mySec] || 0)]] : []).concat([['all', 'すべて', c.all], ['to:all', '全体', tc.all || 0]]).concat(SECTIONS.map(function (x) { return ['to:' + x, x, tc[x] || 0]; })).map(function (x) {
            return el('option', { value: x[0], text: x[1] + '（' + x[2] + '）' });
          }));
        toSel.value = cur.to;
        toSel.addEventListener('change', function () { cur.to = toSel.value; drawList(); });
        flt.appendChild(el('div', { class: 'bd-flt' }, [el('label', { class: 'bd-flt-l', for: toSelId, text: '送信先' }), toSel]));
      }
      if (cur.b === 'qa') {
        flt.appendChild(el('div', { class: 'bd-flt' }, [el('span', { class: 'bd-flt-l', text: '種類' }), el('div', { class: 'adm-fbtns', role: 'group', 'aria-label': '種類' },
          [['all', 'すべて', c.all], ['class', 'クラス', c.cls], ['other', 'クラス以外', c.oth]].map(function (x) {
            return fBtn(x[1], x[2], cur.tag === x[0], function () { cur.tag = x[0]; drawList(); });
          }))]));
      }
      flt.appendChild(el('div', { class: 'bd-flt' }, [el('span', { class: 'bd-flt-l', text: '状態' }), el('div', { class: 'adm-fbtns', role: 'group', 'aria-label': '状態' },
        stItems.map(function (x) { return fBtn(x[1], x[2], cur.st === x[0], function () { cur.st = x[0]; drawList(); }); }))]));
      if (keepSel) K.focusEl(document.getElementById(toSelId));
      else if (keep) $$('button', flt).forEach(function (b) { if (b.textContent === keep) K.focusEl(b); });
    }
    function $$(sel, r) { return Array.prototype.slice.call(r.querySelectorAll(sel)); }
    function row(th) {
      var un = unread(th);
      var meta = [stTag(th)];
      if (th.to) meta.push(el('span', { class: 'bd-to', text: '送信先 ' + toWord(th.to) }));
      if (th.mod.pin) meta.unshift(el('span', { class: 'bd-pin', text: '固定' }));
      if (th.vis === 'all') meta.push(el('span', { class: 'bd-pub', text: '全体公開' }));
      if (th.b === 'qa' && staffAnswered(th) && th.st.v !== 'done') meta.push(el('span', { class: 'bd-ans', text: '回答あり' }));
      checkOk(th);
      meta.push(el('span', { class: 'bd-who', text: th.qa && th.qa.proxy ? proxyText(th) : byText(th) }));
      meta.push(el('span', { class: 'bd-rep', text: '返信 ' + th.replies.filter(function (r) { return !r.del; }).length }));
      if (th.mod.lock) meta.push(el('span', { class: 'bd-who', text: '締め切り' }));
      var b = el('button', { type: 'button', class: 'bd-row' + (th.st.v === 'done' ? ' done' : ''), 'data-tid': th.id, 'aria-current': cur.tid === th.id && cur.mode !== 'form' ? 'true' : null }, [
        el('span', { class: 'bd-un' + (un ? '' : ' off'), 'aria-hidden': 'true' }),
        el('span', { class: 'bd-row-t' }, [un ? el('span', { class: 'vh', text: '未読 ' }) : null, document.createTextNode(th.title)]),
        el('time', { class: 'bd-row-at', datetime: th.last, text: L.timeText(th.last) }),
        el('span', { class: 'bd-row-x', text: excerpt(th) }),
        el('span', { class: 'bd-row-m' }, meta)
      ]);
      b.addEventListener('click', function () { openThread(th.id); });
      return el('li', null, b);
    }
    function drawList() {
      var c = counts(cur.b), items = filtered();
      drawFilters(c);
      var focusTid = document.activeElement && list.contains(document.activeElement) ? document.activeElement.getAttribute('data-tid') : null;
      K.clear(list);
      if (cur.b === 'msg' && cur.to === TO_MINE) {
        // (a section's サブリーダー: 全体あて, then their own section's, each under its heading with its number)
        [['all', '全体あて'], [mySec, mySec + 'あて']].forEach(function (g) {
          var its = items.filter(function (th) { return th.to === g[0]; });
          list.appendChild(el('li', { class: 'bd-grp' }, el('h4', { class: 'bd-grp-h' }, [el('span', { text: g[1] }), el('span', { class: 'bd-grp-n', text: ready ? its.length + '件' : '' })])));
          its.forEach(function (th) { list.appendChild(row(th)); });
          if (ready && !its.length) list.appendChild(el('li', { class: 'bd-none bd-grp-none', text: 'ありません。' }));
        });
      } else items.forEach(function (th) { list.appendChild(row(th)); });
      if (focusTid) { var f = list.querySelector('[data-tid="' + focusTid + '"]'); if (f) K.focusEl(f); }
      // (the unread among the threads listed, as their number)
      var un = items.filter(unread).length;
      countLine.textContent = !ready ? '読み込んでいます…' : items.length + '件' + (un ? '（未読 ' + un + '）' : '');
      if (ready && !items.length && !(cur.b === 'msg' && cur.to === TO_MINE)) list.appendChild(el('li', { class: 'bd-none', text: c.all ? '条件に合うスレッドはありません。' : 'まだ投稿はありません。' }));
      if (c.un && ready) allRead.removeAttribute('aria-disabled'); else allRead.setAttribute('aria-disabled', 'true');
      if (loadErr && !ready) listMsg.textContent = loadErr;
    }
    function drawTabs() {
      var total = 0;
      boards.forEach(function (b) {
        var c = counts(b);
        total += c.unOwn;
        if (!boardRow) return;
        var btn = null;
        $$('[role="tab"]', boardRow).forEach(function (x, i) { if (boards[i] === b) btn = x; });
        if (!btn) return;
        K.clear(btn);
        btn.appendChild(document.createTextNode(LABEL[b] + (b !== 'qa' && c.open ? '（' + BOARDS[b].open + ' ' + c.open + '）' : '')));
        if (c.un) btn.appendChild(badge(c.un));
      });
      K.badge(ready ? total : 0);
    }
    function badge(n) {
      return el('span', { class: 'bd-badge' }, [el('span', { 'aria-hidden': 'true', text: n > 99 ? '99+' : String(n) }), el('span', { class: 'vh', text: '（未読 ' + n + '件）' })]);
    }
    // on a PC the two sides fill the window below the tabs (each scrolls on its own; the view itself does not)
    function fitSplit() {
      if (!K.isWide() || !s.node.isConnected || s.node.classList.contains('adm-off')) { split.style.height = ''; return; }
      var v = document.getElementById('v-admin'), top = split.getBoundingClientRect().top + (v ? v.scrollTop : 0) - (v ? v.getBoundingClientRect().top : 0);
      split.style.height = Math.max(420, Math.floor((v ? v.clientHeight : window.innerHeight) - top - 12)) + 'px';
    }
    window.addEventListener('resize', function () { fitSplit(); });
    function drawAll() {
      newBtn.lastChild.textContent = cur.b === 'help' ? '新しく依頼する' : cur.b === 'qa' ? (staff ? '代理で質問を記録する' : '質問する') : '新しく連絡する';
      qIn.placeholder = cur.b === 'help' ? '題・行先・本文をさがす' : cur.b === 'qa' ? '題・企画名・本文をさがす' : '題・本文をさがす';
      drawList();
      drawTabs();
      drawRight();
      fitSplit();
    }

    /* ---------------------------------------------------------------- switching */
    function shownNow() {
      var v = document.getElementById('v-admin');
      if (!v || v.hidden || !s.node.isConnected) return false;
      // (書き出しと削除 open: the list and the thread are hidden, so nothing new is read)
      if (toolsOn) return false;
      if (K.isWide()) return !s.node.classList.contains('adm-off');
      var r = s.node.getBoundingClientRect();
      return r.bottom > 0 && r.top < window.innerHeight;
    }
    // 書き出しと削除 / 書き出し: its panel in the place of the list and the thread
    function showTools() {
      if (toolsOn) return;
      saveSeen();
      toolsOn = true;
      split.hidden = true;
      toolsBox.hidden = false;
      K.selectIn(boardRow, toolsTab);
    }
    function switchBoard(b) {
      if (toolsOn) {
        toolsOn = false;
        toolsBox.hidden = true;
        split.hidden = false;
        if (b === cur.b) {
          $$('[role="tab"]', boardRow).forEach(function (x, i) { if (boards[i] === b) K.selectIn(boardRow, x); });
          drawAll();
          return;
        }
      }
      if (b === cur.b) return;
      saveSeen();
      cur.b = b; cur.tid = null; cur.mode = 'list'; cur.st = 'all'; cur.tag = 'all'; cur.to = toStart;
      fresh = 0; newLine.textContent = '';
      if (boardRow) $$('[role="tab"]', boardRow).forEach(function (x, i) { if (boards[i] === b) { K.selectIn(boardRow, x); split.setAttribute('aria-labelledby', x.id); } });
      drawAll();
    }
    function openThread(tid) {
      var th = liveTh(cur.b, tid);
      if (!th) return;
      cur.tid = tid; cur.mode = 'thread'; cur.menu = null;
      thMsg.textContent = '';
      markRead(th);
      saveSeen();
      drawAll();
      right.scrollTop = 0;   // (on a PC the right side scrolls on its own: a thread opens at its top)
      var h = right.querySelector('.bd-th-t');
      if (h) K.focusEl(h);
      if (!K.isWide()) s.node.scrollIntoView({ block: 'start' });
    }
    // after a post or a reply: the board from its top (掲示板の最上段), on a phone and on a PC; the focus on the thread's
    // title (what was sent is in it)
    function toTop() {
      left.scrollTop = 0; right.scrollTop = 0;
      var h = right.querySelector('.bd-th-t');
      if (h) K.focusEl(h);
      try { s.node.scrollIntoView({ block: 'start' }); } catch (e) { s.node.scrollIntoView(true); }
    }
    function backToList() {
      var tid = cur.tid;
      cur.mode = 'list';
      if (!K.isWide()) cur.tid = null;
      saveSeen();
      drawAll();
      var r = tid ? list.querySelector('[data-tid="' + tid + '"]') : null;
      K.focusEl(r || newBtn);
    }
    function backBtn() {
      var b = el('button', { type: 'button', class: 'bd-back' }, [el('span', { 'aria-hidden': 'true', text: '←' }), el('span', { text: '一覧へ' })]);
      b.addEventListener('click', backToList);
      return b;
    }

    /* ---------------------------------------------------------------- the right side */
    var drawnKey = null;
    function drawRight() {
      split.classList.toggle('bd-open', cur.mode !== 'list');
      if (cur.mode === 'form' || cur.mode === 'edit') {
        var f = cur.mode === 'form' ? forms[cur.fkey || 'new:' + cur.b] : forms['edit:' + cur.tid];
        if (f && right.firstChild !== f.node) { K.clear(right); right.appendChild(f.node); }
        drawnKey = null;
        return;
      }
      var th = liveTh(cur.b, cur.tid);
      if (!th) {
        drawnKey = null;
        K.clear(right);
        right.appendChild(el('p', { class: 'bd-hint', text: '左の一覧からスレッドを選ぶか、「' + newBtn.lastChild.textContent + '」を押してください。' }));
        return;
      }
      var key = JSON.stringify(th) + ':' + (cur.menu || '') + ':' + K.isWide();
      if (key === drawnKey && right.querySelector('.bd-th')) return;
      drawnKey = key;
      var act = document.activeElement, actKey = act && right.contains(act) ? act.getAttribute('data-k') : null;
      var view = right.querySelector('.bd-th');
      var rep = replyBox(th);
      if (rep && rep.editing && !th.replies.some(function (r) { return r.id === rep.editing && !r.del; })) {
        // the reply being edited was deleted or hidden meanwhile: no longer an edit, and its text leaves the field (a
        // press of 返信する would post it again as a new reply)
        var gr = null;
        th.replies.forEach(function (r) { if (r.id === rep.editing) gr = r; });
        endReplyEdit(rep);
        K.say(rep.msg, gr && gr.del && gr.del.hid ? '編集していた返信は、' + actorWord(gr.del.by) + 'が非表示にしました。' : '編集していた返信は削除されました。', 'err');
      }
      var content = threadContent(th);
      if (!view || view.getAttribute('data-tid') !== th.id) {
        K.clear(right);
        view = el('article', { class: 'bd-th', 'data-tid': th.id, 'aria-labelledby': 'bd-th-t' }, el('div', { class: 'bd-th-c' }));
        right.appendChild(view);
      }
      // (the reply field stays where it is while the thread is drawn again: what is typed, and its focus, stay)
      $$('.bd-reply, .bd-locked', view).forEach(function (n) { if (!rep || n !== rep.node) view.removeChild(n); });
      if (rep && rep.node.parentNode !== view) view.appendChild(rep.node);
      var c = view.querySelector('.bd-th-c');
      K.clear(c);
      content.forEach(function (n) { if (n) c.appendChild(n); });
      if (actKey) { var f2 = right.querySelector('[data-k="' + actKey + '"]'); if (f2) K.focusEl(f2); }
    }
    function linkify(nodes) {
      var box = el('div', null, nodes);
      var walk = document.createTreeWalker(box, 4, null, false), texts = [], n;
      while ((n = walk.nextNode())) texts.push(n);
      texts.forEach(function (t) {
        var v = t.nodeValue, re = /https:\/\/[^\s<>"'「」、。（）()]+/g, m, at = 0, out = [];
        while ((m = re.exec(v))) {
          if (m.index > at) out.push(document.createTextNode(v.slice(at, m.index)));
          out.push(el('a', { href: m[0], target: '_blank', rel: 'noopener noreferrer', text: m[0] }));
          at = m.index + m[0].length;
        }
        if (!out.length) return;
        if (at < v.length) out.push(document.createTextNode(v.slice(at)));
        out.forEach(function (x) { t.parentNode.insertBefore(x, t); });
        t.parentNode.removeChild(t);
      });
      return Array.prototype.slice.call(box.childNodes);
    }
    function rich(t) { return linkify(G.fmt ? G.fmt.nodes(t) : [t]); }
    function kbtn(label, k, cls, fn) {
      var b = el('button', { type: 'button', class: 'btn ' + (cls || ''), 'data-k': k, text: label });
      b.addEventListener('click', function () { fn(b); });
      return b;
    }
    function link(label, k, fn) {
      var b = el('button', { type: 'button', class: 'bd-linkbtn', 'data-k': k, text: label });
      b.addEventListener('click', function () { fn(b); });
      return b;
    }
    var thMsg = el('p', { class: 'adm-msg', role: 'status' });
    function threadContent(th) {
      var W = BOARDS[th.b].st, acts = [];
      if (canState(th)) {
        // ヘルプ依頼: 未解決 → 対応中 → 派遣済み → 到着済み (one step on, or back one step)
        var go = th.b === 'help' ? ({ open: [['doing', '対応中にする'], ['sent', '派遣済みにする']], doing: [['open', '未解決に戻す'], ['sent', '派遣済みにする']],
            sent: [['doing', '対応中に戻す'], ['done', '到着済みにする']], done: [['sent', '派遣済みに戻す']] })[th.st.v]
          : th.b === 'qa' ? (th.st.v === 'done' ? [['open', W.open + 'に戻す']] : [['done', '解決済みにする']])
          : th.st.v === 'open' ? [['doing', '対応中にする'], ['done', W.done + 'にする']]
          : th.st.v === 'doing' ? [['open', W.open + 'に戻す'], ['done', W.done + 'にする']] : [['open', W.open + 'に戻す']];
        go.forEach(function (x) { acts.push(kbtn(x[1], 'st-' + x[0], x[0] === 'done' ? 'bd-done' : 'bd-key', function (b) { setState(th, x[0], b); })); });
      }
      var menu = moreMenu(th);
      if (menu) acts.push(menu.btn);
      var meta = [stTag(th, true)];
      if (th.st.by && th.st.at && th.st.v !== 'open') meta.push(el('span', { text: W[th.st.v] + ': ' + th.st.by.name + '・' + L.timeText(th.st.at) }));
      checkOk(th);
      meta.push(el('span', null, [document.createTextNode(th.b === 'help' ? '依頼: ' : '投稿: '), el('b', { text: byText(th) })]));
      if (th.to) meta.push(el('span', null, [document.createTextNode('送信先: '), el('b', { text: toWord(th.to) })]));
      meta.push(el('time', { datetime: th.at, text: L.timeText(th.at) }));
      if (th.edAt) meta.push(el('span', { class: 'bd-edited', text: '編集済み ' + L.timeText(th.edAt) }));
      if (th.mod.pin) meta.push(el('span', { class: 'bd-pin', text: '固定' }));
      var out = [
        K.isWide() ? null : backBtn(),
        el('div', { class: 'bd-th-head' }, [
          el('h3', { class: 'bd-th-t', id: 'bd-th-t', tabindex: '-1', text: th.title }),
          el('div', { class: 'bd-th-meta' }, meta),
          acts.length ? el('div', { class: 'bd-th-acts' }, acts) : null
        ]),
        menu && menu.items ? el('div', { class: 'bd-menu', id: 'bd-menu', role: 'group', 'aria-label': 'ほかの操作' }, menu.items) : null,
        // (what an operation of the thread did: under its buttons, where it is seen, also on a phone)
        thMsg
      ];
      if (th.prev) out.push(chainLine('前のスレッド: ', th.b, th.prev));
      if (th.next) out.push(chainLine('続きのスレッド: ', th.b, th.next));
      if (!K.isWide() && canReply(th)) out.push(link('返信を書く', 'toreply', function () { var r = replies[th.id]; if (r) { r.field.input.scrollIntoView({ block: 'center' }); K.focusEl(r.field.input); } }));
      if (th.help) {
        var h = th.help;
        out.push(el('dl', { class: 'bd-facts' }, [
          el('dt', { text: '行先' }), el('dd', { class: 'wide' }, [el('span', { class: 'big', text: placeName(h.place.id) || h.place.text }), h.place.id && h.place.text ? el('span', { text: h.place.text }) : null]),
          el('dt', { text: '日時' }), el('dd', null, el('span', { class: 'big', text: whenText(h) })),
          el('dt', { text: '人数' }), el('dd', null, el('span', { class: 'big', text: h.people + '人' })),
          h.who ? el('dt', { text: '依頼元' }) : null, h.who ? el('dd', { class: 'wide', text: h.who }) : null
        ]));
      }
      if (th.qa) {
        var q = th.qa;
        out.push(el('dl', { class: 'bd-facts' }, [
          el('dt', { text: '企画' }), el('dd', { class: 'wide' }, [el('span', { class: 'big', text: projName(q.pid) }), el('span', { class: 'bd-kind ' + (q.tag === 'class' ? 'cls' : 'oth'), text: q.tag === 'class' ? 'クラス' : 'クラス以外' })]),
          el('dt', { text: '公開範囲' }), el('dd', { class: 'wide' }, [el('span', { text: th.vis === 'all' ? '全体公開' : '限定公開' }),
            th.visBy && th.visAt ? el('span', { class: 'sub', text: '変更: ' + th.visBy.name + '・' + L.timeText(th.visAt) }) : null,
            canVis(th) ? link(th.vis === 'all' ? '限定公開にする' : '全体公開にする', 'vis', function (b) { setVis(th, th.vis === 'all' ? 'group' : 'all', b); }) : null]),
          q.proxy ? el('dt', { text: '記録' }) : null,
          q.proxy ? el('dd', { class: 'wide', text: proxyText(th) + (q.proxy.from ? '・' + q.proxy.from : '') }) : null
        ]));
      }
      out.push(th.hid ? el('p', { class: 'bd-body bd-gone', text: actorWord(th.hid.by) + 'が本文を非表示にしました。' }) : th.body ? el('div', { class: 'bd-body' }, rich(th.body)) : null);
      var mine2 = [];
      if (own(th) && (canEditText(th) || canEditHelp(th))) mine2.push(link('編集', 'edit', function () { openEdit(th); }));
      else if (canTo(th)) mine2.push(link('送信先を変える', 'edit', function () { openEdit(th); }));
      if (own(th) && canDelete(th) && !boss) mine2.push(link('削除', 'del', function (b) { removeThread(th, b); }));
      if (mine2.length) out.push(el('div', { class: 'bd-rp-acts bd-own-acts' }, mine2));
      if (th.hist.length) {
        out.push(el('details', { class: 'bd-hist' }, [el('summary', { text: '状態の記録（' + th.hist.length + '件）' }),
          el('ul', null, th.hist.slice().reverse().map(function (x) {
            return el('li', { text: L.timeText(x.at) + '　' + (x.v === 'edit' ? '依頼の内容が変わりました' : W[x.v]) + (x.by ? '（' + x.by.name + '）' : '') });
          }))]));
      }
      var shown2 = th.replies;
      out.push(el('h4', { class: 'adm-sub bd-rh', text: '返信 ' + shown2.filter(function (r) { return !r.del; }).length + '件' }));
      if (shown2.length) out.push(el('ol', { class: 'bd-replies' }, shown2.map(function (r, i) { return replyItem(th, r, i === shown2.length - 1); })));
      if (isFull(th) && !th.next && canCont(th)) {
        out.push(el('div', { class: 'bd-cont' }, [el('p', { text: full[th.id] || th.replies.length >= MAX_REPLIES ? 'このスレッドには、これ以上書き込めません。' : 'このスレッドは長くなりました。' }),
          kbtn('続きのスレッドを立てる', 'cont', 'adm-small', function () { openForm(th); })]));
      }
      return out;
    }
    // 「続きのスレッドを立てる」: a thread near the store's limit (or refused as too large, or at 100 replies)
    function isFull(th) { return !!full[th.id] || th.replies.length >= MAX_REPLIES || LB.bytes(raw[path(th)]) >= NEAR_BYTES; }
    function canCont(th) { return staff || (th.b === 'qa' && mine(th.qa.pid)); }
    // a line that opens the thread before or after this one
    function chainLine(label, b, tid) {
      var t = liveTh(b, tid);
      return el('p', { class: 'bd-chain' }, [document.createTextNode(label), t ? link('「' + t.title + '」', 'chain-' + tid, function () { openThread(tid); }) : el('span', { text: '（見つからないスレッド）' })]);
    }
    function replyItem(th, r, isLast) {
      var acts = [];
      if (!r.del && own(r) && isLast && !th.mod.lock) acts.push(link('編集', 'redit-' + r.id, function () { editReply(th, r); }));
      if (!r.del && own(r)) acts.push(link('削除', 'rdel-' + r.id, function (b) { delReply(th, r, false, b); }));
      if (!r.del && soumu && !own(r)) acts.push(link('隠す', 'rhide-' + r.id, function (b) { delReply(th, r, true, b); }));
      return el('li', { 'data-rid': r.id }, [
        el('span', { class: 'bd-rp-who' }, [document.createTextNode(whoText(r.by) + (r.bad ? BAD : '')), own(r) ? el('span', { class: 'r', text: '（自分）' }) : null]),
        el('time', { class: 'bd-rp-at', datetime: r.at, text: L.timeText(r.at) }),
        r.del ? el('p', { class: 'bd-rp-b bd-gone', text: r.del.hid ? actorWord(r.del.by) + 'が非表示にしました。' : 'この返信は削除されました。' })
          : el('div', { class: 'bd-rp-b' }, rich(r.body).concat(r.edAt ? [el('span', { class: 'bd-edited', text: '（編集済み）' })] : [])),
        acts.length ? el('div', { class: 'bd-rp-acts' }, acts) : null
      ]);
    }
    // the 総務's tools of a thread: a menu behind 「…」
    function moreMenu(th) {
      if (!soumu) return null;
      var open = cur.menu === th.id;
      var b = el('button', { type: 'button', class: 'btn bd-more', 'data-k': 'more', 'aria-expanded': open ? 'true' : 'false', 'aria-controls': open ? 'bd-menu' : null, 'aria-label': 'ほかの操作' }, el('span', { 'aria-hidden': 'true', text: '…' }));
      b.addEventListener('click', function () { cur.menu = open ? null : th.id; drawRight(); });
      if (!open) return { btn: b, items: null };
      var items = [
        kbtn(th.mod.pin ? 'ピン留めを外す' : 'ピン留め', 'm-pin', 'adm-small', function (x) { mod(th, { pin: !th.mod.pin }, x); }),
        kbtn(th.mod.lock ? '再開する' : '締め切る', 'm-lock', 'adm-small', function (x) { mod(th, { lock: !th.mod.lock }, x); })
      ];
      if (th.qa) {
        items.push(kbtn('タグ: クラス', 'm-tc', 'adm-small', function (x) { setTag(th, 'class', x); }));
        items.push(kbtn('タグ: クラス以外', 'm-to', 'adm-small', function (x) { setTag(th, 'other', x); }));
        items.push(kbtn('タグを自動に戻す', 'm-ta', 'adm-small', function (x) { setTag(th, null, x); }));
      }
      if (!th.hid && !own(th)) items.push(kbtn('本文を隠す', 'm-hide', 'adm-small', function (x) { hideBody(th, x); }));
      if (boss) items.push(kbtn('スレッドを削除', 'm-del', 'adm-small adm-danger', function (x) { removeThread(th, x); }));
      return { btn: b, items: items };
    }

    /* ---------------------------------------------------------------- the reply field (kept per thread: what is typed stays) */
    function replyBox(th) {
      if (!canReply(th)) {
        var r0 = replies[th.id];
        if (r0) delete replies[th.id];
        return th.mod.lock ? { node: el('p', { class: 'bd-locked', text: '締め切られています。' }) } : null;
      }
      if (replies[th.id]) return replies[th.id];
      var f = K.textField({ label: '返信を書く', max: 2000, rows: 4, fmt: true });
      var m = K.msgBox();
      var send = el('button', { type: 'button', class: 'btn primary', 'data-k': 'send', text: '返信する' });
      var box = { node: el('div', { class: 'bd-reply' }, [f.node, el('div', { class: 'btn-row' }, [send]), m]), field: f, msg: m, editing: null };
      send.addEventListener('click', function () {
        var t = liveTh(cur.b, th.id);
        if (!t) return;
        var p = f.problem();
        if (!f.get()) p = '返信を入力してください。';
        if (p) { K.say(m, p, 'err'); K.focusEl(f.input); return; }
        if (box.editing) { saveReplyEdit(t, box, send); return; }
        reply(t, f.get(), send, m).then(function (ok) { if (ok) f.set(''); });
      });
      replies[th.id] = box;
      return box;
    }

    /* ---------------------------------------------------------------- writing */
    function path(th) { return BOARDS[th.b].col + '/' + th.id; }
    function nextLast(th) {
      var t = Math.max(Date.now(), th ? ms(th.last) + 1 : 0, maxLast(th ? th.b : cur.b) + 1);
      return new Date(t).toISOString();
    }
    // one change of a thread: fields go out as an update; full is what the document becomes (LIVE.limitTo's question)
    function change(th, fields, o) {
      o = o || {};
      var base = raw[path(th)];
      // (deleted meanwhile: kept as a record, not written again)
      if (isObj(base) && isObj(base.del)) return Promise.reject({ outcome: 'gone', code: 'gone', message: 'このスレッドは削除されました。' });
      if (o.bump) { fields.n = nOf(th) + 1; fields.last = nextLast(th); }
      var whole = LB.merge(base, fields);
      return LB.update(path(th), fields, whole, { slack: !!o.slack, was: base }).then(function (res) {
        // (another member's write may have come in while this one was on its way: what is kept is the newest copy with
        // these fields merged in, as the store does, so their reply is not taken off the screen)
        var now0 = raw[path(th)];
        if (now0 && now0 !== base) whole = LB.merge(now0, fields);
        raw[path(th)] = whole;
        // (one's own change is read)
        var t2 = cleanThread(th.id, whole, th.b);
        if (t2) { store[th.b][th.id] = t2; seen.t[th.id] = nOf(t2); seenDirty = true; }
        return res;
      });
    }
    function who0() { return { m: who.m, name: who.name, role: who.role }; }
    // a write found the thread deleted (before its snapshot came): back to the list, which says so
    function gone(e) {
      if (!e || e.outcome !== 'gone') return;
      if (cur.tid && store[cur.b][cur.tid] && !store[cur.b][cur.tid].del) delete store[cur.b][cur.tid];
      cur.tid = null; cur.mode = 'list';
      say(listMsg, e.message);
    }
    // (a write refused as too large: the thread offers 「続きのスレッドを立てる」)
    function failed(th) { return function (e) { gone(e); if (e && e.outcome === 'too_large') { full[th.id] = true; drawnKey = null; } }; }
    function done() { saveSeen(); drawAll(); }
    // after an operation the thread is drawn again and its button may be gone: the focus goes to the first of keys
    // still there (data-k), or to the thread's title, never to the page's start
    function refocus(keys) {
      var a = document.activeElement;
      if (a && a !== document.body && right.contains(a)) return;
      var n = null;
      (keys || []).some(function (k) { n = right.querySelector('[data-k="' + k + '"]'); return !!n; });
      n = n || right.querySelector('.bd-th-t');
      if (!n) return;
      K.focusEl(n);
      if (!K.isWide()) { try { n.scrollIntoView({ block: 'center' }); } catch (e) { n.scrollIntoView(); } }
    }
    function setState(th, v, btn) {
      var at = new Date().toISOString();
      var hist = (raw[path(th)].hist || []).concat([{ v: v, by: stamp(who0()), at: at }]).slice(-MAX_HIST);
      K.run(btn, thMsg, function () { return change(th, { st: { v: v, by: stamp(who0()), at: at }, hist: hist }, { bump: th.b !== 'msg' }); },
        { done: BOARDS[th.b].st[v] + 'にしました。', plain: true, onFail: gone }).then(function () {
          done();
          // the next step on (派遣済み → 到着済み …), else a step back
          var ks = $$('.bd-th-acts [data-k^="st-"]', right).map(function (x) { return x.getAttribute('data-k'); });
          var fwd = ks.filter(function (k) { return k !== 'st-open' && !/に戻す$/.test((right.querySelector('[data-k="' + k + '"]') || {}).textContent || ''); });
          refocus(fwd.concat(ks));
        });
    }
    function setVis(th, v, btn) {
      var ask = v === 'group' ? K.ask({ title: '限定公開にしますか？', text: 'ほかの企画責任者には表示されなくなります。ただし、これまでに読んだ人の記憶は消せません。', yes: '限定公開にする' })
        : K.ask({ title: '全体公開にしますか？', text: 'すべての企画責任者が、この質問と返信を読めるようになります。', yes: '全体公開にする' });
      ask.then(function (yes) {
        if (!yes) return;
        K.run(btn, thMsg, function () { return change(th, { vis: v, visBy: stamp(who0()), visAt: new Date().toISOString() }, { bump: true }); },
          { done: '公開範囲を変えました。', plain: true, onFail: gone }).then(function () { done(); refocus(['vis']); });
      });
    }
    function setTag(th, tag, btn) {
      var f = { qa: { tag: tag || autoTag(th.qa.pid), tagBy: tag ? stamp(who0()) : null, tagAt: tag ? new Date().toISOString() : null } };
      cur.menu = null;
      K.run(btn, thMsg, function () { return change(th, f); }, { done: 'タグを変えました。', plain: true, onFail: gone }).then(function () { done(); refocus(['more']); });
    }
    function mod(th, m, btn) {
      cur.menu = null;
      K.run(btn, thMsg, function () { return change(th, { mod: m }); }, { done: '変更しました。', plain: true, onFail: gone }).then(function () { done(); refocus(['more']); });
    }
    function hideBody(th, btn) {
      cur.menu = null;
      K.ask({ title: 'この本文を隠しますか？', text: '本文は消え、元に戻せません。', yes: '隠す', danger: true }).then(function (yes) {
        if (!yes) return;
        K.run(btn, thMsg, function () { return okThen(th, { x: { _t: true } }, function () { return change(th, { body: '', hid: { by: actorStamp(who0()), at: new Date().toISOString() } }, { bump: true }); }); },
          { done: '本文を隠しました。', plain: true, onFail: gone }).then(function () { done(); refocus(['more']); });
      });
    }
    function removeThread(th, btn) {
      cur.menu = null;
      K.ask({ title: '「' + th.title + '」を削除しますか？', text: '返信も含めて掲示板から消え、元に戻せません。削除した記録（だれがいつ削除したか）は残り、書き出しに含まれます。', yes: '削除する', danger: true }).then(function (yes) {
        if (!yes) return;
        // (kept as a record: del, who and when; its bdqok record stays with it)
        K.run(btn, thMsg, function () { return change(th, { del: { by: actorStamp(who0()), at: new Date().toISOString() } }, { slack: true }); },
          { done: '削除しました。', plain: true, onFail: gone }).then(function (r) {
          if (!r) return;
          cur.tid = null; cur.mode = 'list';
          say(listMsg, '「' + th.title + '」を削除しました。');
          done();
          K.focusEl(newBtn);
        });
      });
    }
    function reply(th, body, btn, msg) {
      if (th.replies.length >= MAX_REPLIES) { K.say(msg, 'このスレッドは返信が多くなったため、これ以上書き込めません。新しいスレッドを立ててください。', 'err'); return Promise.resolve(false); }
      var rid = 'r' + rnd(10), r = {};
      r[rid] = { id: rid, by: who0(), at: new Date().toISOString(), body: body, edAt: null, del: null };
      var okf = { r: {} };
      okf.r[rid] = okMe(textHash(body));
      return K.run(btn, msg, function () { return okThen(th, okf, function () { return change(th, { replies: r }, { bump: true }); }); }, { done: '返信しました。', busy: '送っています…', plain: true, onFail: failed(th) })
        .then(function (res) { done(); if (res) { K.say(msg, ''); K.say(thMsg, '返信しました。', 'ok'); toTop(); } return !!res; });
    }
    function editReply(th, r) {
      var box = replies[th.id];
      if (!box) return;
      box.editing = r.id;
      box.field.set(r.body);
      box.node.querySelector('[data-k="send"]').textContent = '返信を直す';
      var cancel = box.node.querySelector('.bd-cancel');
      if (!cancel) {
        cancel = el('button', { type: 'button', class: 'btn bd-cancel', text: 'やめる' });
        cancel.addEventListener('click', function () { endReplyEdit(box); });
        box.node.querySelector('.btn-row').appendChild(cancel);
      }
      K.focusEl(box.field.input);
    }
    function endReplyEdit(box) {
      box.editing = null;
      box.field.set('');
      box.node.querySelector('[data-k="send"]').textContent = '返信する';
      var c = box.node.querySelector('.bd-cancel');
      if (c) c.parentNode.removeChild(c);
    }
    function saveReplyEdit(th, box, btn) {
      var rid = box.editing, prev = (raw[path(th)].replies || {})[rid], r = {};
      var later = th.replies.length && th.replies[th.replies.length - 1].id !== rid;
      // (deleted on another device, or hidden by a 総務, while it was being edited: the text stays out of the store)
      if (!prev || (isObj(prev) && prev.del)) {
        var pd = isObj(prev) && isObj(prev.del) && prev.del.hid ? actor(prev.del.by) || {} : null;
        K.say(box.msg, pd ? 'この返信は、' + actorWord(pd) + 'が非表示にしたため、直せません。' : 'この返信は削除されたため、直せません。', 'err'); endReplyEdit(box); return;
      }
      if (later) { K.say(box.msg, 'この後に返信が付いたため、編集できません。', 'err'); endReplyEdit(box); return; }
      r[rid] = LB.merge(prev, { body: box.field.get(), edAt: new Date().toISOString() });
      var okf = { r: {} };
      okf.r[rid] = okMe(textHash(r[rid].body));
      K.run(btn, box.msg, function () { return okThen(th, okf, function () { return change(th, { replies: r }, { bump: true }); }); }, { done: '返信を直しました。', plain: true, onFail: failed(th) })
        .then(function (res) { if (res) endReplyEdit(box); done(); if (res) { K.say(box.msg, ''); K.say(thMsg, '返信を直しました。', 'ok'); toTop(); } });
    }
    function delReply(th, r, hide, btn) {
      K.ask({ title: hide ? 'この返信を隠しますか？' : 'この返信を削除しますか？', text: '元に戻せません。', yes: hide ? '隠す' : '削除する', danger: true }).then(function (yes) {
        if (!yes) return;
        var prev = raw[path(th)].replies[r.id], x = {};
        x[r.id] = LB.merge(prev, { body: '', del: { by: actorStamp(who0()), at: new Date().toISOString(), hid: hide } });
        // (an operation as the others, DESIGN §2.6: n and last move on, so who read the thread sees it again)
        var okx = { x: {} };
        okx.x[r.id] = true;
        K.run(btn, thMsg, function () { return okThen(th, okx, function () { return change(th, { replies: x }, { bump: true }); }); }, { done: hide ? '隠しました。' : '削除しました。', plain: true, onFail: gone }).then(function () { done(); refocus(['send']); });
      });
    }

    /* ---------------------------------------------------------------- the forms: a new thread, and editing one's own */
    function openForm(cont) {
      var key = cont ? 'cont:' + cont.id : 'new:' + cur.b;
      if (!forms[key]) forms[key] = buildForm(cur.b, null, cont);
      cur.mode = 'form'; cur.fkey = key;
      drawAll();
      right.scrollTop = 0;
      K.focusEl(forms[key].first());
      if (!K.isWide()) s.node.scrollIntoView({ block: 'start' });
    }
    function openEdit(th) {
      var key = 'edit:' + th.id;
      forms[key] = buildForm(th.b, th);
      cur.mode = 'edit';
      drawAll();
      right.scrollTop = 0;
      K.focusEl(forms[key].first());
    }
    function closeForm(key, toTid) {
      if (forms[key]) forms[key].close();
      if (key.indexOf('edit:') === 0 || toTid) delete forms[key];
      cur.mode = toTid ? 'thread' : cur.tid ? 'thread' : 'list';
      if (toTid) cur.tid = toTid;
      drawAll();
      right.scrollTop = 0;
      var h = right.querySelector('.bd-th-t');
      K.focusEl(h || newBtn);
    }
    var HELP_FROM = SECTIONS;
    function selectField(label, groups, hint) {
      var id = K.nid('sel');
      var sl = el('select', { id: id, class: 'adm-input adm-select' }, groups);
      return { node: el('div', { class: 'adm-field' }, [el('label', { class: 'adm-label', for: id, text: label }), sl, hint ? el('p', { class: 'adm-hint', text: hint }) : null]), input: sl };
    }
    function placeOptions() {
      var by = {}, order = [];
      F.places.forEach(function (pl) {
        var k = (pl.bldg || 'そのほか') + ' ' + (G.floorName ? G.floorName(pl.floor) : pl.floor || '');
        if (!by[k]) { by[k] = []; order.push(k); }
        by[k].push(pl);
      });
      return [el('option', { value: '', text: '選んでください（一覧にない場所は下の説明に）' })].concat(order.map(function (k) {
        return el('optgroup', { label: k }, by[k].map(function (pl) {
          var ps = (G.projsByPlace[pl.id] || []).map(function (p) { return p.org || p.title; }).slice(0, 3);
          return el('option', { value: pl.id, text: pl.name + (ps.length ? '（' + ps.join('・') + '）' : '') });
        }));
      }));
    }
    function projectOptions(ps) {
      if (ps.length <= 12) return ps.map(function (p) { return el('option', { value: p.id, text: K.pname(p) }); });
      return [el('option', { value: '', text: '選んでください' })].concat(F.groups.map(function (gr) {
        var in2 = ps.filter(function (p) { return p.group === gr.id; });
        return in2.length ? el('optgroup', { label: gr.name }, in2.map(function (p) { return el('option', { value: p.id, text: K.pname(p) }); })) : null;
      }).filter(Boolean));
    }
    // 行先を「地図で選ぶ」: a copy of the guide's map (G.map.copy, as on 雨天時プログラム) that can be tapped here; the
    // place tapped goes into the 行先 list. The list stays the way to choose by keyboard (the picture is hidden from
    // assistive technology; the line under the button says what was chosen)
    var MAP_FLOORS = ['B1F', '1F', '2F', '3F'];
    function mapPick(sel) {
      if (!G.map || typeof G.map.copy !== 'function') return null;
      var floors = MAP_FLOORS.filter(function (k) { return F.places.some(function (pl) { return pl.floor === k; }); });
      if (!floors.length) return null;
      var btn = el('button', { type: 'button', class: 'btn adm-small bd-mapbtn', 'aria-expanded': 'false', text: '地図で選ぶ' });
      var stage = el('div', { class: 'bd-mapstage' });
      var fl = el('div', { class: 'adm-fbtns bd-mapfl', role: 'group', 'aria-label': '階' });
      var note = el('p', { class: 'adm-hint bd-mapnote', role: 'status' });
      var box = el('div', { class: 'bd-mappick', hidden: true }, [fl, stage]);
      var cp = null, floor = null, raf = 0;
      function draw() {
        raf = 0;
        if (!cp || box.hidden) return;
        var W = stage.clientWidth, H = stage.clientHeight;
        if (W && H) { try { cp.draw({ floor: floor, box: null, w: W, h: H, pad: 10 }); } catch (e) { K.report(e); } }
      }
      function later() { if (!raf) raf = (window.requestAnimationFrame || window.setTimeout)(draw); }
      function setFloor(k) {
        floor = k;
        $$('button', fl).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-fl') === k ? 'true' : 'false'); });
        later();
      }
      floors.forEach(function (k) {
        var b = el('button', { type: 'button', class: 'adm-fbtn', 'data-fl': k, 'aria-pressed': 'false', text: G.floorName ? G.floorName(k) : k });
        b.addEventListener('click', function () { setFloor(k); });
        fl.appendChild(b);
      });
      function open(on) {
        box.hidden = !on;
        btn.setAttribute('aria-expanded', on ? 'true' : 'false');
        btn.textContent = on ? '地図を閉じる' : '地図で選ぶ';
        if (on) {
          if (!cp) { cp = G.map.copy(later); stage.appendChild(cp.node); }
          var pl0 = sel.value ? G.placeById[sel.value] : null;
          setFloor(pl0 && floors.indexOf(pl0.floor) >= 0 ? pl0.floor : floors.indexOf('1F') >= 0 ? '1F' : floors[0]);
          note.textContent = '場所を押すと、行先に入ります。';
          if (!K.isWide()) { try { box.scrollIntoView({ block: 'nearest' }); } catch (e) { /* (an old browser) */ } }
        } else if (cp) { cp.dispose(); cp = null; }
      }
      btn.addEventListener('click', function () { open(box.hidden); });
      stage.addEventListener('click', function (e) {
        if (!cp) return;
        var id = cp.placeAt(e.target);
        // (a name or a pin over the room: the shapes under the point)
        if (!id && document.elementsFromPoint) document.elementsFromPoint(e.clientX, e.clientY).some(function (n) { id = stage.contains(n) ? cp.placeAt(n) : null; return !!id; });
        var pl = id ? G.placeById[id] : null;
        if (!pl) { note.textContent = 'そこは一覧にない場所です。下の説明に書いてください。'; return; }
        sel.value = id;
        // (as a choice in the list: a mark of a wrong 行先 goes)
        sel.dispatchEvent(new Event('change'));
        open(false);
        note.textContent = '行先: ' + pl.name;
        K.focusEl(sel);
      });
      if (window.ResizeObserver) new window.ResizeObserver(later).observe(stage);
      return { node: el('div', { class: 'bd-mapwrap' }, [btn, note, box]), close: function () { if (!box.hidden) open(false); } };
    }
    // the 全企画 list (総務・サブリーダー: どの企画の質問か) gets a search box above it: what is typed narrows the list
    // (name, 団体, place); one match is chosen at once. Enter or ↓ in the box goes on to the list
    function projSearch(pick, ps) {
      var sid = K.nid('pq'), cid = K.nid('pqn');
      var q = el('input', { id: sid, type: 'search', class: 'adm-input bd-pq', autocomplete: 'off', enterkeyhint: 'next', 'aria-describedby': cid, 'aria-controls': pick.input.id });
      var cnt = el('p', { id: cid, class: 'adm-hint bd-pqn', 'aria-live': 'polite' });
      var hays = {};
      ps.forEach(function (p) {
        var pl = G.placeById[p.place];
        hays[p.id] = G.hayOf([K.pname(p), p.title, p.org || '', pl ? pl.name : '']);
      });
      function sync() {
        var toks = G.tokensOf(q.value || ''), was = pick.input.value;
        var hit = ps.filter(function (p) { return !toks.length || G.hasAll(hays[p.id], toks); });
        K.clear(pick.input);
        // (with a search: the matches as one list, without the groups)
        var opts = toks.length ? hit.map(function (p) { return el('option', { value: p.id, text: K.pname(p) }); }) : projectOptions(hit);
        if (toks.length || hit.length <= 12) pick.input.appendChild(el('option', { value: '', text: hit.length ? '選んでください' : '見つかりません' }));
        opts.forEach(function (o) { pick.input.appendChild(o); });
        var still = hit.some(function (p) { return p.id === was; });
        pick.input.value = hit.length === 1 && toks.length ? hit[0].id : still ? was : '';
        cnt.textContent = toks.length ? hit.length + '件' : '';
      }
      q.addEventListener('input', sync);
      q.addEventListener('keydown', function (e) {
        if (e.isComposing) return;
        if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); K.focusEl(pick.input); }
      });
      var lab = pick.node.querySelector('label');
      pick.node.insertBefore(el('div', { class: 'bd-pqrow' }, [el('label', { for: sid, class: 'adm-label bd-pql', text: '企画をさがす' }), q, cnt]), lab.nextSibling);
      return q;
    }
    // th: an own thread to edit; cont: the thread a new one goes on from (「続きのスレッドを立てる」: its title with 「（続き）」,
    // its 送信先, 依頼元 or 企画 and 公開範囲)
    function buildForm(b, th, cont) {
      var key = th ? 'edit:' + th.id : cont ? 'cont:' + cont.id : 'new:' + b, editing = !!th;
      var msg = K.msgBox(), parts = [], fields = [];
      var textOk = !th || canEditText(th);
      var title = K.textField({ label: b === 'help' ? '題（空なら行先と人数から）' : '題', max: 60, required: b !== 'help' });
      var body = K.textField({ label: b === 'help' ? '本文（任意）' : '本文', max: 2000, rows: 6, fmt: true, required: b !== 'help' });
      var hf = null, qf = null, quiet = null;
      if (b === 'help') {
        var today = G.festivalToday ? G.festivalToday() : null;
        var place = selectField('行先', placeOptions());
        var ptext = K.textField({ label: '行先の詳しい説明', max: 60, hint: '例: 南側の入口' });
        var day = K.radios('日にち', F.meta.days.map(function (d) { return { value: d.id, label: K.dayText(d.id) }; }));
        var fromId = K.nid('tm'), toId = K.nid('tm');
        var from = el('input', { id: fromId, type: 'time', step: '300', class: 'adm-input' });
        var to = el('input', { id: toId, type: 'time', step: '300', class: 'adm-input', 'aria-label': '終わり' });
        var now = K.checkbox('すぐ');
        var syncNow = function () { var on = now.input.checked; from.disabled = on; to.disabled = on; Array.prototype.forEach.call(day.node.querySelectorAll('input'), function (x) { x.disabled = on; }); };
        now.input.addEventListener('change', syncNow);
        var people = el('input', { type: 'number', min: '1', max: '50', step: '1', value: '1', class: 'adm-input', id: K.nid('pp') });
        var minus = el('button', { type: 'button', class: 'btn', 'aria-label': '1人減らす', text: '−' });
        var plus = el('button', { type: 'button', class: 'btn', 'aria-label': '1人増やす', text: '＋' });
        minus.addEventListener('click', function () { people.value = String(Math.max(1, (parseInt(people.value, 10) || 1) - 1)); });
        plus.addEventListener('click', function () { people.value = String(Math.min(50, (parseInt(people.value, 10) || 0) + 1)); });
        // 依頼元: one of the festival committee's sections (the organisers: 選択式)
        var whoF = selectField('依頼元', [el('option', { value: '', text: '選んでください' })].concat(HELP_FROM.map(function (w) { return el('option', { value: w, text: w }); })));
        var h = th ? th.help : null;
        if (h) {
          place.input.value = h.place.id || ''; ptext.set(h.place.text); if (h.day) day.set(h.day);
          from.value = h.from || ''; to.value = h.to || ''; now.input.checked = h.now; people.value = String(h.people);
          if (h.who && HELP_FROM.indexOf(h.who) < 0) whoF.input.appendChild(el('option', { value: h.who, text: h.who }));
          whoF.input.value = h.who || '';
        } else {
          now.input.checked = !!today;
          day.set(today && today.day ? today.day.id : F.meta.days[0].id);
          if (cont && cont.help && cont.help.who) {
            if (HELP_FROM.indexOf(cont.help.who) < 0) whoF.input.appendChild(el('option', { value: cont.help.who, text: cont.help.who }));
            whoF.input.value = cont.help.who;
          }
        }
        // (a section's サブリーダー: their own section, not to be changed)
        if (mySec) { whoF.input.value = mySec; whoF.input.disabled = true; }
        syncNow();
        var mp = mapPick(place.input);
        if (mp) place.node.appendChild(mp.node);
        parts.push(place.node, ptext.node, el('div', { class: 'adm-field' }, [day.node,
          el('div', { class: 'bd-timerow' }, [el('label', { for: fromId, class: 'adm-label', text: '時間' }), from, el('span', { class: 'tilde', text: '〜' }), to, now.node])]),
          el('div', { class: 'adm-field' }, [el('label', { for: people.id, class: 'adm-label', text: '人数' }), el('div', { class: 'bd-step' }, [minus, people, plus])]),
          whoF.node);
        hf = {
          first: place.input,
          problem: function () {
            if (!place.input.value && !ptext.get()) return [place.input, '行先を選ぶか、説明を入力してください。'];
            if (ptext.problem()) return [ptext.input, ptext.problem()];
            if (!now.input.checked && !from.value) return [from, '時間を入力するか、「すぐ」を選んでください。'];
            if (!now.input.checked && to.value && to.value <= from.value) return [to, '終わりの時間は、始まりより後にしてください。'];
            var n = parseInt(people.value, 10);
            if (!(n >= 1 && n <= 50) || String(n) !== String(people.value).trim()) return [people, '人数は1〜50で入力してください。'];
            if (!whoF.input.value) return [whoF.input, '依頼元を選んでください。'];
            return null;
          },
          get: function () {
            var nw = now.input.checked;
            return { place: { id: place.input.value || null, text: ptext.get() }, day: nw ? null : day.get() || null, from: nw ? null : from.value || null,
              to: nw ? null : to.value || null, now: nw, people: parseInt(people.value, 10), who: mySec || whoF.input.value };
          }
        };
      }
      if (b === 'qa' && !editing) {
        var ps = staff ? F.projects : K.myProjects();
        var pick = ps.length > 1 || staff ? selectField(staff ? 'どの企画の質問か' : 'どの企画について', projectOptions(ps)) : null;
        var fromF = staff ? K.textField({ label: '質問してきた人・方法（任意）', max: 40, hint: '例: 電話: 2年B組 田中' }) : null;
        var vis = K.radios('公開範囲', [{ value: 'group', label: '限定公開' }, { value: 'all', label: '全体公開' }]);
        vis.set(cont && cont.vis === 'all' ? 'all' : 'group');
        if (pick && cont && cont.qa) pick.input.value = cont.qa.pid;
        var visHint = el('p', { class: 'adm-hint', text: '全体公開にすると、すべての企画責任者が読めます。限定公開にすると、その企画の企画責任者だけが読めます。総務と各セクションのサブリーダーは、どちらでも読めます。' });
        if (staff) parts.push(el('p', { class: 'adm-hint', text: 'この質問は、選んだ企画の質問として、その企画の企画責任者にも表示されます。記録した人として、あなたの名前が表示されます。' }));
        var pq = pick && staff ? projSearch(pick, ps) : null;
        if (pick) parts.push(pick.node); else if (ps[0]) parts.push(el('p', { class: 'bd-fixed' }, [el('span', { text: '企画: ' }), el('b', { text: K.pname(ps[0]) })]));
        if (fromF) parts.push(fromF.node);
        parts.push(el('div', { class: 'adm-field bd-scopepick' }, [vis.node, visHint]));
        qf = {
          first: pq || (pick ? pick.input : null),
          problem: function () {
            var pid = pick ? pick.input.value : ps[0] && ps[0].id;
            if (!pid || !G.projById[pid]) return [pick ? pick.input : title.input, '企画を選んでください。'];
            if (fromF && fromF.problem()) return [fromF.input, fromF.problem()];
            return null;
          },
          get: function () { return { pid: pick ? pick.input.value : ps[0].id, from: fromF ? fromF.get() : '', vis: vis.get() || 'group' }; }
        };
      }
      var toF = null;
      if (b === 'msg') {
        // (a section's サブリーダー: 全体 and their own section only, also in 「送信先を変える」; a new post starts with
        // their section)
        var tos = mySec ? [mySec] : SECTIONS.slice();
        // (a thread of theirs sent to another section before, kept as it is unless they choose otherwise)
        var keepTo = th && th.to && th.to !== 'all' && tos.indexOf(th.to) < 0 ? th.to : null;
        toF = selectField('送信先', [el('option', { value: 'all', text: '全体' })].concat(tos.map(function (w) { return el('option', { value: w, text: w }); }))
          .concat(keepTo ? [el('option', { value: keepTo, text: keepTo + '（いまの送信先）' })] : []));
        if (keepTo) tos = tos.concat([keepTo]);
        var to0 = th && th.to ? th.to : cont && cont.to ? cont.to : mySec || 'all';
        toF.input.value = to0 === 'all' || tos.indexOf(to0) >= 0 ? to0 : mySec || 'all';
        parts.push(toF.node);
      }
      if (b === 'msg' && !editing) {
        quiet = K.checkbox('対応の要らない連絡（はじめから完了にする）');
      }
      if (th) { title.set(th.title); body.set(th.body); }
      var t0 = cont ? ('（続き）' + cont.title).slice(0, 60) : '';
      if (cont) {
        title.set(t0);
        parts.unshift(el('p', { class: 'bd-fixed' }, [el('span', { text: '前のスレッド: ' }), el('b', { text: cont.title })]));
      }
      if (textOk) { parts.push(title.node, body.node); fields.push(title, body); }
      else if (th && own(th)) parts.push(el('p', { class: 'adm-hint', text: th.hid ? actorWord(th.hid.by) + 'が本文を非表示にしたため、題と本文は直せません。' : 'ほかの人の返信が付いたため、題と本文は直せません。返信で補ってください。' }));
      if (quiet) parts.push(quiet.node);
      var sendLabel = editing ? '保存する' : b === 'help' ? '依頼する' : b === 'qa' ? (staff ? '代理で記録する' : '質問を送る') : '投稿する';
      var send = el('button', { type: 'button', class: 'btn primary', text: sendLabel });
      var cancel = el('button', { type: 'button', class: 'btn', text: editing ? 'やめる' : '閉じる' });
      var head = editing ? (b === 'msg' && !textOk ? '送信先を変える' : '編集する') : cont ? '続きのスレッドを立てる' : b === 'help' ? '新しく依頼する' : b === 'qa' ? (staff ? '企画団体の代わりに質問を記録する' : '文実に質問する') : '新しく連絡する';
      var h3 = el('h3', { class: 'bd-form-t', tabindex: '-1', text: head });
      var node = el('div', { class: 'bd-formwrap' }, [K.isWide() ? null : backBtnForm(), el('div', { class: 'bd-form-head' }, [h3]),
        el('div', { class: 'bd-form' }, parts), el('div', { class: 'btn-row' }, [send, cancel]), msg]);
      function backBtnForm() {
        var bb = el('button', { type: 'button', class: 'bd-back' }, [el('span', { 'aria-hidden': 'true', text: '←' }), el('span', { text: '一覧へ' })]);
        bb.addEventListener('click', function () { closeForm(key); });
        return bb;
      }
      cancel.addEventListener('click', function () { closeForm(key); });
      msg.id = K.nid('bdfm');
      var flagged = null;
      // on a phone the message also stands right under the wrong field (the summary under the buttons is far below it)
      var ferr = el('p', { class: 'adm-msg err bd-ferr', id: K.nid('bdfe') });
      // the field that is wrong: marked (aria-invalid, and the message as its description), focused and scrolled to
      function flag(input, text) {
        unflag();
        if (!input) return;
        flagged = { input: input, desc: input.getAttribute('aria-describedby') };
        input.setAttribute('aria-invalid', 'true');
        var said = msg.id;
        if (!K.isWide() && text) {
          // (under the field itself; under its row where it shares one: 時間, 人数)
          var at = input.parentNode && /\b(bd-timerow|bd-step)\b/.test(input.parentNode.className) ? input.parentNode : input;
          ferr.textContent = text;
          at.parentNode.insertBefore(ferr, at.nextSibling);
          said = ferr.id;
          input.addEventListener('input', unflag);
          input.addEventListener('change', unflag);
        }
        input.setAttribute('aria-describedby', (flagged.desc ? flagged.desc + ' ' : '') + said);
        K.focusEl(input);
        try { input.scrollIntoView({ block: 'center' }); } catch (e) { input.scrollIntoView(); }
      }
      function unflag() {
        if (ferr.parentNode) ferr.parentNode.removeChild(ferr);
        if (!flagged) return;
        flagged.input.removeEventListener('input', unflag);
        flagged.input.removeEventListener('change', unflag);
        flagged.input.removeAttribute('aria-invalid');
        if (flagged.desc) flagged.input.setAttribute('aria-describedby', flagged.desc); else flagged.input.removeAttribute('aria-describedby');
        flagged = null;
      }
      send.addEventListener('click', function () {
        unflag();
        var pb = hf ? hf.problem() : qf ? qf.problem() : null;
        if (pb) { K.say(msg, pb[1], 'err'); flag(pb[0], pb[1]); return; }
        var fp = null;
        fields.some(function (f) { var t = f.problem(); if (t) fp = [f.input, t]; return !!t; });
        if (fp) { K.say(msg, fp[1], 'err'); flag(fp[0], fp[1]); return; }
        var to = toF ? toF.input.value : null;
        if (editing) { saveEdit(th, title, body, hf, textOk, send, msg, key, to); return; }
        create(b, title, body, hf, qf, quiet, send, msg, key, to, cont);
      });
      return {
        node: node,
        // (業務連絡: 送信先 comes first in the form, so the focus starts there and it is not skipped)
        first: function () { return (hf && hf.first) || (qf && qf.first) || (toF && toF.input) || (textOk ? title.input : h3); },
        dirty: function () { return !!((title.get() && title.get() !== t0) || body.get()); },
        // (the map of 地図で選ぶ is let go when the form is left)
        close: function () { if (mp) mp.close(); }
      };
    }
    function create(b, title, body, hf, qf, quiet, btn, msg, key, to, cont) {
      var at = new Date().toISOString(), tid = 't' + rnd(14), me = who0();
      var help = hf ? hf.get() : null, q = qf ? qf.get() : null;
      if (help && mySec) help.who = mySec;
      var t = title.get();
      if (b === 'help' && !t) {
        var nm = placeName(help.place.id) || help.place.text.slice(0, 20);
        t = nm + 'に' + help.people + '人';
      }
      var th = {
        v: 1, id: tid, b: b, title: t, body: body.get(), by: me, at: at, edAt: null, n: 1, last: nextLast(null),
        help: help, qa: q ? { pid: q.pid, tag: autoTag(q.pid), tagBy: null, tagAt: null, proxy: staff ? { from: q.from } : null } : null,
        qpid: q ? q.pid : null, vis: q ? q.vis : null,
        st: quiet && quiet.input.checked ? { v: 'done', by: stamp(me), at: at } : { v: 'open', by: null, at: null },
        hist: quiet && quiet.input.checked ? [{ v: 'done', by: stamp(me), at: at }] : [],
        mod: { pin: false, lock: false }, hid: null, replies: {}
      };
      if (b === 'msg') th.to = to || 'all';
      if (cont) th.prev = cont.id;
      var write = function () { return LB.set(BOARDS[b].col + '/' + tid, th); };
      var doneText = b === 'qa' ? (staff ? '記録しました。' : '質問を送りました。') : b === 'help' ? '依頼しました。' : '投稿しました。';
      K.run(btn, msg, function () {
        if (b !== 'qa' || !staff) return write();
        return okPut(tid, q.pid, { t: { m: me.m, name: me.name, role: me.role, h: thHash(t, th.body), proxy: true } }).then(write);
      }, { done: doneText, plain: true })
        .then(function (res) {
          if (!res) return;
          raw[BOARDS[b].col + '/' + tid] = th;
          var c = cleanThread(tid, th, b);
          if (c && !store[b][tid]) store[b][tid] = c;
          seen.t[tid] = 1; seenDirty = true;
          thMsg.textContent = '';
          closeForm(key, tid);
          K.say(thMsg, doneText, 'ok');
          toTop();
          saveSeen();
          // the thread it goes on from points to it (a small write: allowed a little past the limit)
          var old = cont ? store[cont.b][cont.id] : null;
          if (old && raw[path(old)]) change(old, { next: tid }, { slack: true }).then(function () { drawAll(); }, function (e) { K.say(thMsg, '前のスレッドに続きの案内を書けませんでした。' + (e && e.message ? e.message : ''), 'err'); });
        });
    }
    function saveEdit(th0, title, body, hf, textOk, btn, msg, key, to) {
      var f = {}, at = new Date().toISOString(), th = liveTh(th0.b, th0.id);
      if (!th) { gone({ outcome: 'gone', message: 'このスレッドは削除されました。' }); closeForm(key); return; }
      // the form was made earlier: a 総務 may have hidden the body, or someone else replied, since. Then the title and
      // the body (and, once hidden, a help request's facts) are not written (DESIGN §7)
      var textNow = textOk && canEditText(th), helpNow = !!hf && canEditHelp(th);
      var dropped = (textOk && !textNow) || (!!hf && !helpNow);
      var why = th.hid ? actorWord(th.hid.by) + 'が本文を非表示にしたため、題と本文は直せません。' : 'ほかの人の返信が付いたため、題と本文は直せません。';
      if (to && th.b === 'msg' && to !== th.to) f.to = to;
      if (textNow) { f.title = title.get() || th.title; f.body = body.get(); }
      if (helpNow) {
        f.help = hf.get();
        if (mySec) f.help.who = mySec;
        if (JSON.stringify(f.help) !== JSON.stringify(raw[path(th)].help)) f.hist = (raw[path(th)].hist || []).concat([{ v: 'edit', by: stamp(who0()), at: at }]).slice(-MAX_HIST);
      }
      if (dropped && !f.to && !f.hist && !textNow) { K.say(msg, why, 'err'); return; }
      if (!textNow && !helpNow && !f.to) { K.say(msg, '変更はありません。', 'ok'); return; }
      // (編集済み is about the text and the help request's facts; a new 送信先 alone is not shown as an edit)
      if (textNow || f.hist) f.edAt = at;
      var okf = textNow && th.b === 'qa' ? { t: { m: who.m, name: who.name, role: who.role, h: thHash(f.title, f.body), proxy: !!th.qa.proxy } } : null;
      K.run(btn, msg, function () { return okThen(th, okf, function () { return change(th, f, { bump: true }); }); }, { done: '保存しました。', plain: true, onFail: gone }).then(function (res) {
        if (res) closeForm(key, th.id);
        if (res && dropped) K.say(thMsg, '保存しました。' + why, 'err');
        else if (res && f.to && !textNow) K.say(thMsg, '送信先を「' + toWord(f.to) + '」に変えました。', 'ok');
        done();
      });
    }

    /* ---------------------------------------------------------------- 総務: 掲示板の書き出しと削除（任意） */
    function toolsPart() {
      var m = K.msgBox();
      var exp = el('button', { type: 'button', class: 'btn adm-small', text: '書き出す' });
      // (「掲示板をすべて削除」: 総務 only, not 技術セクションサブリーダー)
      var delAll = boss ? el('button', { type: 'button', class: 'btn adm-small adm-danger', text: '掲示板をすべて削除' }) : null;
      var nums = el('p', { class: 'adm-hint bd-nums' });
      var confirmBox = el('div', { class: 'bd-delall', hidden: true });
      var cf = K.textField({ label: '確認のため「削除」と入力', max: 2 });
      var go = el('button', { type: 'button', class: 'btn adm-danger', text: 'すべて削除する' });
      confirmBox.appendChild(cf.node); confirmBox.appendChild(el('div', { class: 'btn-row' }, [go]));
      exp.addEventListener('click', function () {
        var all = [], txt = [];
        boards.forEach(function (b) {
          txt.push('■ ' + LABEL[b]);
          // (the deleted threads too, after the others: marked 削除済み, with who deleted them and when)
          var gone0 = [];
          for (var id in store[b]) if (store[b][id].del) gone0.push(store[b][id]);
          sortList(b, visibleIn(b)).concat(sortList(b, gone0)).forEach(function (th) {
            all.push(exportDoc(raw[path(th)]));
            txt.push('', (th.del ? '【削除済み】' : '') + '「' + th.title + '」 ' + stWord(th) + ' ' + byText(th) + ' ' + L.timeText(th.at));
            if (th.del) txt.push('削除: ' + (th.del.by ? whoText(th.del.by) : '（不明）') + (th.del.at ? '・' + L.timeText(th.del.at) : '') + (th.del.all ? '（掲示板をすべて削除）' : ''));
            if (th.help) txt.push('行先: ' + whereText(th.help) + ' / 日時: ' + whenText(th.help) + ' / 人数: ' + th.help.people + '人' + (th.help.who ? ' / 依頼元: ' + th.help.who : ''));
            if (th.to) txt.push('送信先: ' + toWord(th.to));
            if (th.qa) txt.push('企画: ' + projName(th.qa.pid) + (th.qa.proxy ? ' / ' + (th.qa.proxyBad ? '代理で記録（記録した人を確かめられません）' : '代理で記録') : '') + ' / ' + (th.vis === 'all' ? '全体公開' : '限定公開'));
            if (th.body && !th.hid) txt.push(plain(th.body));
            th.replies.forEach(function (r) { txt.push('  - ' + whoText(r.by) + (r.bad ? BAD : '') + ' ' + L.timeText(r.at) + ': ' + (r.del ? '（削除）' : plain(r.body))); });
          });
          txt.push('');
        });
        var stampS = new Date().toISOString().slice(0, 10);
        download('keijiban-' + stampS + '.json', JSON.stringify({ exported: new Date().toISOString(), threads: all }, null, 2), 'application/json');
        download('keijiban-' + stampS + '.txt', txt.join('\n'), 'text/plain');
        K.say(m, '書き出しました。ファイルはこの端末に残ります。扱いに注意してください。', 'ok');
      });
      if (delAll) delAll.addEventListener('click', function () { confirmBox.hidden = !confirmBox.hidden; if (!confirmBox.hidden) K.focusEl(cf.input); });
      go.addEventListener('click', function () {
        if (!boss) return;
        if (cf.get() !== '削除') { K.say(m, '「削除」と入力してください。', 'err'); K.focusEl(cf.input); return; }
        // every thread is kept as a record (del: who, when, all), as one deleted alone; the records of 企画団体 (bdqok)
        // stay with them. The marks of what was read go (every member's, as many as can be read)
        var ths = [], paths = [seenPath], at = new Date().toISOString(), by = actorStamp(who0());
        boards.forEach(function (b) { visibleIn(b).forEach(function (th) { ths.push(th); }); });
        var i = 0, total = 0;
        K.run(go, m, function () {
          var marks = function (col) {
            return window.ADMIN_BOARD.onceIds(col).then(function (ids) {
              ids.forEach(function (id) { if (paths.indexOf(col + '/' + id) < 0) paths.push(col + '/' + id); });
            }, function () { /* not read: those stay */ });
          };
          var next = function () {
            if (i >= total) return Promise.resolve({ ok: true });
            K.say(m, '削除しています…（' + i + ' / ' + total + '）', 'busy');
            var k = i++;
            if (k < ths.length) {
              var th = ths[k];
              // (deleted meanwhile, alone: kept as it is)
              return change(th, { del: { by: by, at: at, all: true } }, { slack: true }).then(next, function (e) { if (e && e.outcome === 'gone') return next(); throw e; });
            }
            var pth = paths[k - ths.length];
            return LB.remove(pth, raw[pth] || null).then(next);
          };
          return marks('bdseen').then(function () { return marks('bdqseen'); }).then(function () { total = ths.length + paths.length; return next(); });
        }, { done: '掲示板をすべて削除しました。', plain: true }).then(function (r) {
          if (!r) return;
          cf.set(''); confirmBox.hidden = true;
          seen = { v: 1, base: new Date(0).toISOString(), t: {}, at: null };
          cur.tid = null; cur.mode = 'list';
          drawAll();
        });
      });
      s.syncNums = function () { nums.textContent = boards.map(function (b) { return LABEL[b] + ' ' + visibleIn(b).length + '件'; }).join('・'); };
      return el('div', { class: 'bd-admin' }, [el('h3', { class: 'adm-sub adm-dup', text: TOOLS_HEAD }), nums, el('div', { class: 'btn-row' }, [exp, delAll]), boss ? confirmBox : null, m]);
    }
    // a document as written out: a hidden body and deleted or hidden replies without their text (as on the screen)
    function exportDoc(d) {
      var o = LB.merge(d, {});
      if (isObj(o.hid)) o.body = '';
      if (isObj(o.replies)) for (var rid in o.replies) if (isObj(o.replies[rid]) && isObj(o.replies[rid].del)) o.replies[rid].body = '';
      return o;
    }
    function download(name, text, type) {
      try {
        var a = el('a', { href: URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' })), download: name });
        document.body.appendChild(a); a.click();
        window.setTimeout(function () { URL.revokeObjectURL(a.href); a.parentNode.removeChild(a); }, 1000);
      } catch (e) { K.report(e); }
    }

    /* ---------------------------------------------------------------- for admin.js */
    var drawAll0 = drawAll;
    drawAll = function () { drawAll0(); if (s.syncNums) s.syncNums(); };
    s.draw = function () {};
    s.stop = function () { offs.forEach(function (f) { try { f(); } catch (e) { /* gone */ } }); offs = []; };
    s.hasDraft = function () {
      for (var k in forms) if (forms[k].dirty()) return true;
      for (var r in replies) if (replies[r].field && replies[r].field.get()) return true;
      return false;
    };
    s.shown = function () { if (ready) saveSeen(); drawAll(); };
    s.forget = function () { saveSeen(); };
    if (boardRow) { K.selectIn(boardRow, boardRow.querySelector('[role="tab"]')); split.setAttribute('aria-labelledby', boardRow.querySelector('[role="tab"]').id); }
    start();
    drawAll();
    return s;
  };

  /* ---------------------------------------------------------------- the marks of a member whose 権限 changed */
  // the ids of a collection's documents, read once (a subscription ended at its first answer from the store)
  function onceIds(col) {
    return new Promise(function (resolve, reject) {
      var off = null, end = false;
      var stop = function () { end = true; window.setTimeout(function () { if (off) off(); }, 0); };
      off = L.board.watch({ col: col }, function (snap) {
        if (end || !snap.live) return;
        stop();
        resolve(snap.docs.map(function (x) { return x.id; }));
      }, function (e, soft) { if (end || soft) return; stop(); reject(e); });
    });
  }
  // two records of marks as one (DESIGN §2.5: per thread the larger, the later base); only: the threads to keep (or null)
  function mergeSeen(a, b, only) {
    var out = { v: 1, base: null, t: {}, at: new Date().toISOString() };
    [a, b].forEach(function (d) {
      if (!isObj(d)) return;
      if (iso(d.base) && (!out.base || ms(d.base) > ms(out.base))) out.base = d.base;
      if (isObj(d.t)) for (var id in d.t) if (typeof d.t[id] === 'number' && (!only || only[id]) && !(out.t[id] >= d.t[id])) out.t[id] = d.t[id];
    });
    return out;
  }
  // a member's 権限 changed between 総務・サブリーダー (bdseen/<m>) and 企画責任者 (bdqseen/<m>): their marks go to the
  // new place and the old document is removed (DESIGN §4.1). Called by a 総務's screen when the change is saved
  // (admin.js, メンバー): the member cannot do it for themselves on the way down (a 企画責任者 cannot read bdseen).
  // To bdqseen only the marks of 企画団体 threads go (every 企画責任者 can read it). Promise<boolean>: moved
  window.ADMIN_BOARD.moveSeen = function (m, fromRole, toRole) {
    var wasStaff = fromRole !== 'proj', isStaff = toRole !== 'proj';
    if (!L.board || !m || wasStaff === isStaff) return Promise.resolve(false);
    var src = (wasStaff ? 'bdseen/' : 'bdqseen/') + m, dst = (isStaff ? 'bdseen/' : 'bdqseen/') + m;
    return L.board.get(src).then(function (d) {
      if (!isObj(d)) return false;
      return (isStaff ? Promise.resolve(null) : onceIds('bdqa')).then(function (ids) {
        var only = null;
        if (ids) { only = {}; ids.forEach(function (id) { only[id] = true; }); }
        return L.board.get(dst).then(function (cur) {
          return L.board.set(dst, mergeSeen(cur, d, only));
        }).then(function () { return L.board.remove(src, d); }).then(function () { return true; });
      });
    });
  };
  window.ADMIN_BOARD.onceIds = onceIds;
})();
