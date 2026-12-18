/* 文化祭ガイド Canvas 運営システム: 掲示板の渡し役（管理画面の掲示板 ../admin-board.js を、変えずにこのページで動かす）。 */
/*
  window.OPS.board. Loaded when #board is first opened (ops-mod-board.js). The board itself is NOT copied: the admin
  view's own file (../admin-board.js) and its stylesheet (../admin-board.css) are loaded as they are, and run on the
  same collections (bdmsg, bdhelp, bdqa, bdqok, bdseen, bdqseen), so the admin view's board and this one are one board
  wherever they share a store. What that file expects of its page is given here:

    window.GUIDE   the few things it uses of the guide: data, projById, placeById, projsByPlace, floorName, tokensOf,
                   hayOf, hasAll, festivalToday, fmt, el, icon, clear. No map: the board then offers no 「地図で選ぶ」 for a
                   help request's place (the place is chosen from the list).
    window.LIVE    roles (OPS.auth.roles: the same ids and words), timeText, board (watch, get, set, update, remove,
                   merge, bytes, available, sandbox) over OPS.store, with LIVE.board's outcomes ('gone' for a thread
                   that was deleted, 'too_large' past 200 KiB; 250 KiB for a small note on a full thread).
    the kit        OPS.kit, with the admin view's extras: who ({ m, name, role }), mine(pid), myProjects(), badge(n),
                   pname(p), dayText(id), ic('plus' | 'search'), and a text field that takes the staff's formatting
                   (fmt: true): its limit counts the characters shown; a small bar of buttons puts the marks round the
                   chosen words (simpler than the admin view's: it only adds marks).

  COPIES (the same text as the original, kept so by the tool make-board-copies.js and compared by a test): what the
  board needs but cannot reach from outside: the guide's folding of search words and the staff's formatting (app.js),
  and the checks of a board write (admin.js: boardAllowed and its helpers). Nothing else is copied.

  WHO  a member of members (総務, サブリーダー): the admin view's own member (the same id, role and name: three boards,
       the same marks of what was read). A 企画団体: as a 企画責任者 (role 'proj'), id opgroup.bid, projects
       opgroup.projects: the 企画団体 board only. A committee member who is not in members has no board (ops-auth.js).

  OPS.board.load() -> Promise   the stylesheets, the stand-ins, then ../admin-board.js
  OPS.board.mount(host, ctx)    the board of the person who is in, kept alive (off the page) between visits so that
                                a draft and the count of unread threads stay; OPS.board.stop() ends it (logout)
  OPS.board.rule(w, me)         the check of a write to a bd… collection (asked by the store before and at the write)
  OPS.board.unread()            the number the board last gave (the tab shows it)
  OPS.board.warm()              starts the board without its screen (after the login), so that the number is there
*/
(function () {
  'use strict';
  var O = window.OPS, doc = document;
  if (!O || O.board) return;
  var K = O.kit, S = O.store, U = O.util, A = O.auth, el = K.el, isObj = U.isObj;
  var F = window.FESTIVAL || { meta: { days: [] }, places: [], projects: [], groups: [] };

  /* ---------------------------------------------------------------- the guide's data, as the board reads it */
  var placeById = {}, projById = {}, projsByPlace = {};
  (F.places || []).forEach(function (p) { placeById[p.id] = p; });
  (F.projects || []).forEach(function (p) { projById[p.id] = p; (projsByPlace[p.place] || (projsByPlace[p.place] = [])).push(p); });
  var FLOOR_JA = { B1F: '地下1階', '1F': '1階', '2F': '2階', '3F': '3階' };
  // the festival's day that the clock of this page says it is (the trial's clock too), as the guide gives it
  function festivalToday() {
    var t = O.clock.now(), day = O.clock.ymd(t), p = O.clock.parts(t), days = (F.meta && F.meta.days) || [];
    for (var i = 0; i < days.length; i++) if (days[i].date === day) return { day: days[i], min: p.h * 60 + p.mi };
    return null;
  }

  /* >>> app.js と同じ文（道具 make-board-copies.js が写す。手で直さない） */
  function fold(s) {
    return String(s || '').normalize('NFKC').toLowerCase()
      .replace(/應/g, '応')
      .replace(/第([一二三])(?=体育館)/g, function (m, d) { return '第' + ('一二三'.indexOf(d) + 1); })
      .replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); });
  }
  var SIGNS = /[・･,.、。!?！？〜~\-‐－―「」『』()（）\/／'’"”“:：;；]/g;
  function asWords(s) { return fold(s).replace(SIGNS, ' ').replace(/\s+/g, ' ').trim(); }
  function asRun(s) { return fold(s).replace(SIGNS, '').replace(/\s+/g, ''); }
  function noBar(s) { return s.replace(/ー/g, ''); }
  function tokensOf(q) { var w = asWords(q); return w ? w.split(' ') : []; }
  function hayOf(fields) {
    var w = [], r = [];
    fields.forEach(function (f) { if (f) { w.push(asWords(f)); r.push(asRun(f)); } });
    var run = r.join('\n');
    return { w: w.join('\n'), r: run, n: noBar(run) };
  }
  function hasToken(h, t) {
    if (h.w.indexOf(t) >= 0) return true;
    if (t.length >= 3 && h.r.indexOf(t) >= 0) return true;
    var n = noBar(t);
    return t.length >= 4 && n.length >= 4 && h.n.indexOf(n) >= 0;
  }
  function hasAll(h, toks) {
    for (var i = 0; i < toks.length; i++) if (!hasToken(h, toks[i])) return false;
    return true;
  }
  var FMT_KINDS = { '太字': ['b'], '斜体': ['i'], '赤': ['c', 'red'], 'オレンジ': ['c', 'orange'], '緑': ['c', 'green'], '青': ['c', 'blue'] };
  var FMT_COLORS = [{ id: 'red', name: '赤' }, { id: 'orange', name: 'オレンジ' }, { id: 'green', name: '緑' }, { id: 'blue', name: '青' }];
  var FMT_DEPTH = 3, FMT_RAW = 3, FMT_OPEN = /^\[\[(太字|斜体|赤|オレンジ|緑|青):/;
  function fmtTokens(s) {
    var toks = [], i = 0, run = '', runAt = 0, m;
    function flush(at) { if (run) toks.push({ t: 'x', v: run, a: runAt, b: at }); run = ''; }
    while (i < s.length) {
      var c = s.charAt(i);
      if (c === '\\' && (s.substr(i + 1, 2) === '[[' || s.substr(i + 1, 2) === ']]')) {
        if (!run) runAt = i;
        run += s.substr(i + 1, 2); i += 3; continue;
      }
      if (c === '[' && s.charAt(i + 1) === '[' && (m = FMT_OPEN.exec(s.slice(i, i + 8)))) {
        flush(i); toks.push({ t: 'o', name: m[1], a: i, b: i + m[0].length }); i += m[0].length; continue;
      }
      if (c === ']' && s.charAt(i + 1) === ']') { flush(i); toks.push({ t: 'c', a: i, b: i + 2 }); i += 2; continue; }
      if (!run) runAt = i;
      run += c; i += 1;
    }
    flush(i);
    // pair the marks; what has no partner, or stands too deep, is text again
    var stack = [];
    toks.forEach(function (k) {
      if (k.t === 'o') stack.push(k);
      else if (k.t === 'c') {
        if (!stack.length) { k.t = 'x'; k.v = ']]'; k.stray = true; return; }
        var o = stack.pop();
        o.pair = k; k.pair = o;
      }
    });
    stack.forEach(function (o) { o.t = 'x'; o.v = s.slice(o.a, o.b); o.stray = true; });
    // the depth of each pair among the pairs (an unclosed mark round it does not count)
    var d = 0;
    toks.forEach(function (k) { if (k.t === 'o') k.depth = ++d; else if (k.t === 'c') d--; });
    toks.forEach(function (k) {
      if (k.t === 'o' && k.depth > FMT_DEPTH) { k.t = 'x'; k.v = s.slice(k.a, k.b); k.pair.t = 'x'; k.pair.v = ']]'; k.stray = k.pair.stray = true; }
    });
    return toks;
  }
  function fmtParse(s) {
    s = typeof s === 'string' ? s : '';
    var root = { kids: [] }, cur = root, up = [];
    fmtTokens(s).forEach(function (k) {
      if (k.t === 'x') {
        var last = cur.kids[cur.kids.length - 1];
        if (typeof last === 'string') cur.kids[cur.kids.length - 1] = last + k.v; else cur.kids.push(k.v);
      } else if (k.t === 'o') {
        var kind = FMT_KINDS[k.name], n = { k: kind[0], c: kind[1] || null, name: k.name, kids: [], a: k.a, b: k.b, d: k.pair.a, e: k.pair.b, depth: k.depth };
        cur.kids.push(n); up.push(cur); cur = n;
      } else cur = up.pop();
    });
    return root.kids;
  }
  function fmtPlain(s) {
    var out = '';
    (function walk(list) { list.forEach(function (n) { if (typeof n === 'string') out += n; else walk(n.kids); }); })(fmtParse(s));
    return out;
  }
  function fmtSpans(s) {
    var out = [];
    (function walk(list) { list.forEach(function (n) { if (typeof n !== 'string') { out.push(n); walk(n.kids); } }); })(fmtParse(s));
    return out;
  }
  function fmtChars(s) {
    s = typeof s === 'string' ? s : '';
    var out = [], stack = [];
    function look() {
      var o = { bo: false, it: false, c: null };
      stack.forEach(function (name) { var k = FMT_KINDS[name]; if (k[0] === 'b') o.bo = true; else if (k[0] === 'i') o.it = true; else o.c = k[1]; });
      return o;
    }
    function add(ch, a, b, lk) { out.push({ ch: ch, a: a, b: b, bo: lk.bo, it: lk.it, c: lk.c }); }
    fmtTokens(s).forEach(function (k) {
      if (k.t === 'o') { stack.push(k.name); return; }
      if (k.t === 'c') { stack.pop(); return; }
      var lk = look(), i = k.a;
      if (k.stray) { for (; i < k.b; i++) add(s.charAt(i), i, i + 1, lk); return; }
      while (i < k.b) {
        if (s.charAt(i) === '\\' && (s.substr(i + 1, 2) === '[[' || s.substr(i + 1, 2) === ']]')) {
          add(s.charAt(i + 1), i, i + 2, lk); add(s.charAt(i + 2), i + 2, i + 3, lk); i += 3;
        } else { add(s.charAt(i), i, i + 1, lk); i += 1; }
      }
    });
    return out;
  }
  function fmtEsc(t) {
    var o = '', i = 0;
    while (i < t.length) {
      var c = t.charAt(i);
      // (a row of ] is written in pairs from its end, an odd one first: a mark after it, ]] or [[, stays a mark)
      if (c === ']' && t.charAt(i + 1) === ']') {
        var k = 0;
        while (t.charAt(i + k) === ']') k++;
        if (k % 2) { o += ']'; i += 1; k -= 1; }
        for (; k > 0; k -= 2) { o += '\\]]'; i += 2; }
        continue;
      }
      if (c === '[' && t.charAt(i + 1) === '[' && (FMT_OPEN.test(t.slice(i, i + 8)) || (i > 0 && t.charAt(i - 1) === '\\'))) { o += '\\[['; i += 2; continue; }
      o += c; i += 1;
    }
    return o;
  }
  function fmtBuild(chars) {
    var out = '', open = [], run = '', names = {};
    FMT_COLORS.forEach(function (c) { names[c.id] = c.name; });
    function flush() { out += fmtEsc(run); run = ''; }
    chars.forEach(function (x) {
      var want = [];
      if (x.c && names[x.c]) want.push(names[x.c]);
      if (x.bo) want.push('太字');
      if (x.it) want.push('斜体');
      var k = 0;
      while (k < open.length && k < want.length && open[k] === want[k]) k++;
      if (k < open.length || k < want.length) {
        flush();
        while (open.length > k) { out += ']]'; open.pop(); }
        while (open.length < want.length) { open.push(want[open.length]); out += '[[' + open[open.length - 1] + ':'; }
      }
      run += x.ch;
    });
    flush();
    while (open.length) { out += ']]'; open.pop(); }
    return out;
  }
  function fmtLook(s) { return fmtChars(s).map(function (x) { return x.ch + (x.bo ? 'b' : '-') + (x.it ? 'i' : '-') + (x.c || '-'); }).join('|'); }
  function fmtCut(s, max) {
    var ch = fmtChars(s), n = Math.min(max, ch.length), out;
    for (;;) {
      out = fmtBuild(ch.slice(0, n));
      if (out.length <= max * FMT_RAW || n === 0) break;
      n = Math.floor(n * 0.9);
    }
    var want = ch.slice(0, n).map(function (x) { return x.ch; }).join('');
    // (formatting that cannot be written: the words without it)
    if (fmtPlain(out) !== want) out = fmtEsc(want);
    return out;
  }
  function fmtTree(list) {
    var out = [];
    list.forEach(function (n) {
      if (typeof n === 'string') { out.push(n); return; }
      var kids = fmtTree(n.kids);
      if (!kids.length) return;
      out.push(n.k === 'b' ? el('strong', { class: 'fmt-b' }, kids) : n.k === 'i' ? el('em', { class: 'fmt-i' }, kids)
        : el('span', { class: 'fmt-c fmt-' + n.c }, kids));
    });
    return out;
  }
  var fmt = {
    COLORS: FMT_COLORS, DEPTH: FMT_DEPTH, RAW: FMT_RAW, KINDS: FMT_KINDS,
    parse: fmtParse, plain: fmtPlain, spans: fmtSpans,
    // the marks that are shown as characters (unclosed, without a partner, too deep): { a, b } in the raw string
    strays: function (s) { return fmtTokens(typeof s === 'string' ? s : '').filter(function (k) { return k.stray; }).map(function (k) { return { a: k.a, b: k.b }; }); },
    // the text as nodes for el(): text nodes, <strong>, <em> and the colour spans, never HTML
    nodes: function (s) { return fmtTree(fmtParse(s)); },
    len: function (s) { return fmtPlain(s).length; },
    has: function (s) { return fmtSpans(s).length > 0; },
    // a formatted text within its limit: the characters shown at most max, the marks with them at most RAW times max
    fits: function (s, max) { return typeof s === 'string' && s.length <= max * FMT_RAW && fmtPlain(s).length <= max; },
    // (for the editor and the checks: see fmtChars, fmtBuild, fmtCut) escape: words that show as they are, marks and all
    chars: fmtChars, build: fmtBuild, look: fmtLook, cut: fmtCut,
    escape: function (t) { return fmtEsc(typeof t === 'string' ? t : ''); }
  };
  /* <<< app.js */

  /* ---------------------------------------------------------------- who writes on the board */
  var RL = A.roles;
  function boardWho() {
    var me = A.me();
    if (!me) return { m: '', name: '', role: 'proj' };
    if (me.kind === 'group') return { m: me.bid, name: me.name, role: 'proj' };
    return { m: me.bid || me.mid, name: me.name, role: me.role };
  }
  function full() { return boardWho().role !== 'proj'; }
  function mine(pid) { var me = A.me(); return !!me && (me.kind !== 'group' || (me.projects || []).indexOf(pid) >= 0); }
  function myProjects() { return (F.projects || []).filter(function (p) { return mine(p.id); }); }

  /* >>> admin.js と同じ文（道具 make-board-copies.js が写す。手で直さない） */
  function pname(p) { return p.org && p.org !== p.title ? p.org + ' ' + p.title : p.title; }
  function boardAllowed(col, id, body, was) {
    var me = boardWho();
    // (a 総務 also moves the marks of a member whose 権限 changed, and removes them all with the board: DESIGN §4.1)
    if ((col === 'bdseen' || col === 'bdqseen') && me.role === 'soumu' && full()) return true;
    if (col === 'bdseen') return full() && id === me.m;
    if (col === 'bdqseen') return id === me.m;
    if (col === 'bdmsg' || col === 'bdhelp' || col === 'bdqa') { var t = threadDelOk(col, body, was, me); if (t !== null) return t; }
    if (col === 'bdmsg') return full() && msgToOk(body, was, me);
    if (col === 'bdhelp' || col === 'bdqok') return full();
    if (col !== 'bdqa') return false;
    if (full()) return true;
    return !!body && typeof body === 'object' && (mine(body.qpid) || body.vis === 'all');
  }
  function isRec(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function threadDelOk(col, body, was, me) {
    var boss = me.role === 'soumu' && full();
    if (body === null) return boss;
    if (!isRec(body)) return false;
    var wasDel = isRec(was) && isRec(was.del);
    if (wasDel) return false;
    // (a thread kept: who posted it stays, and only a 総務 takes another's reply off (a reply is deleted by its del
    // mark, kept); else a thread made one's own first, then deleted, would pass)
    if (isRec(was)) {
      if (isRec(was.by) && (!isRec(body.by) || body.by.m !== was.by.m)) return false;
      var br = isRec(body.replies) ? body.replies : {};
      if (!boss && isRec(was.replies) && Object.keys(was.replies).some(function (k) { return !(k in br); })) return false;
      if (!boss && !repliesOk(br, isRec(was.replies) ? was.replies : {}, me)) return false;
    }
    if (!isRec(body.del)) return null;
    // (the record says who deleted it: the member logged in, with their own 権限)
    if (!isRec(body.del.by) || body.del.by.m !== me.m || body.del.by.role !== me.role) return false;
    if (body.del.all === true) return boss;
    if (boss) return true;
    if (!isRec(was) || !isRec(was.by) || was.by.m !== me.m || Object.keys(isRec(was.replies) ? was.replies : {}).length) return false;
    return col === 'bdqa' ? full() || mine(was.qpid) : full();
  }
  function sameJson(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    var ka = Object.keys(a), kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    return ka.every(function (k) { return Object.prototype.hasOwnProperty.call(b, k) && sameJson(a[k], b[k]); });
  }
  function repliesOk(br, wr, me) {
    var k, w, r;
    for (k in br) {
      if (!Object.prototype.hasOwnProperty.call(br, k)) continue;
      w = wr[k]; r = br[k];
      if (!Object.prototype.hasOwnProperty.call(wr, k)) continue;
      if (!isRec(w) || !isRec(w.by)) { if (!sameJson(r, w)) return false; continue; }
      if (!isRec(r) || !isRec(r.by) || r.by.m !== w.by.m) return false;
      if (w.by.m === me.m || sameJson(r, w)) continue;
      // (hidden, as delReply writes it: LB.merge(prev, { body: '', del }), the del mark theirs)
      if (!RL.soumuLike(me.role) || isRec(w.del) || r.body !== '' || !isRec(r.del) || !isRec(r.del.by) || r.del.by.m !== me.m) return false;
    }
    return true;
  }
  function msgToOk(body, was, me) {
    var sec = RL.section(me.role);
    if (!sec || body === null || !isRec(body)) return true;
    if (body.to === 'all' || body.to === sec) return true;
    return isRec(was) && was.to === body.to;
  }
  /* <<< admin.js */

  /* ---------------------------------------------------------------- the board's store (LIVE.board over OPS.store) */
  var BD_THREAD = /^(?:bdmsg|bdhelp|bdqa)\//, BD_COL = /^bd(?:msg|help|qa|qok|seen|qseen)$/;
  var BD_MAX = 200 * 1024, BD_SLACK = 250 * 1024;
  var BD_GONE = 'このスレッドは削除されました。', BD_BIG = 'このスレッドは長くなったため、これ以上書き込めません。新しいスレッドを立ててください。';
  var slack = {};
  function delOnly(w) {
    if (w.kind !== 'update' || !BD_THREAD.test(w.path) || !isObj(w.patch) || !isObj(w.patch.del)) return false;
    for (var k in w.patch) if (k !== 'del') return false;
    return true;
  }
  // the check of a write (the store asks before it is sent, and again with the document as stored): the admin view's
  // own rule, then LIVE.board's two limits (a deleted thread is not written again; a thread's size)
  function rule(w) {
    if (!BD_COL.test(w.col) || !A.me() || !O.can('board:use')) return false;
    var was = isObj(w.before) ? w.before : null, after = w.kind === 'remove' ? null : w.after;
    if (w.kind === 'update' && BD_THREAD.test(w.path) && was && isObj(was.del)) return BD_GONE;
    if (!boardAllowed(w.col, w.id, after, was)) return false;
    if (after && !delOnly(w) && U.bytes(after) > (slack[w.path] ? BD_SLACK : BD_MAX)) return BD_BIG;
    return true;
  }
  function mapFail(path) {
    return function (e) {
      if (e && e.outcome === 'denied' && e.message === BD_GONE) throw { outcome: 'gone', code: 'gone', message: BD_GONE };
      if (e && ((e.outcome === 'denied' && e.message === BD_BIG) || e.outcome === 'too_large')) throw { outcome: 'too_large', code: 'too_large', message: BD_BIG };
      if (e && e.outcome === 'gone' && BD_THREAD.test(path)) throw { outcome: 'gone', code: 'gone', message: BD_GONE };
      throw e;
    };
  }
  var LB = {
    sandbox: function () { return S.backend() === 'local'; },
    available: function () { return S.health() !== 'none'; },
    watch: function (q, next, error) { return S.watch(q, next, error); },
    get: function (path) { return S.get(path); },
    set: function (path, body) { return S.set(path, body).then(null, mapFail(path)); },
    update: function (path, fields, whole, o) {
      if (o && o.slack) slack[path] = 1;
      return S.update(path, fields, { was: o && isObj(o.was) ? o.was : undefined }).then(function (res) { delete slack[path]; return res; }, function (e) { delete slack[path]; return mapFail(path)(e); });
    },
    remove: function (path, was) { return S.remove(path, { was: isObj(was) ? was : undefined }).then(null, mapFail(path)); },
    merge: S.merge, bytes: S.bytes
  };
  // a time of the board (an ISO string, written with the device's real clock): the hour today, else the date too
  function timeText(iso) {
    var t = Date.parse(iso);
    if (isNaN(t)) return '';
    var d = O.clock.parts(t), n = O.clock.parts(O.clock.real()), hm = U.pad2(d.h) + ':' + U.pad2(d.mi);
    if (d.y === n.y && d.mo === n.mo && d.d === n.d) return hm;
    return (d.y === n.y ? '' : d.y + '/') + d.mo + '/' + d.d + ' ' + hm;
  }

  /* ---------------------------------------------------------------- the kit's extras */
  var MARKS = { plus: ['M12 5v14M5 12h14'], search: [['circle', { cx: 11, cy: 11, r: 6.5 }], 'M16 16l4.5 4.5'] };
  function ic(name) {
    if (!MARKS[name]) return K.ic(name);
    var s = K.sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false', class: 'ops-ic' });
    MARKS[name].forEach(function (p) { s.appendChild(typeof p === 'string' ? K.sv('path', { d: p }) : K.sv(p[0], p[1])); });
    return s;
  }
  function dayText(id) {
    var days = (F.meta && F.meta.days) || [];
    for (var i = 0; i < days.length; i++) if (days[i].id === id) return days[i].label + '（' + days[i].dow + '）';
    return '';
  }
  // the bar of a field that takes formatting: each button puts its marks round the chosen words (or empty marks at
  // the caret). A change that would leave a mark without its partner, or go deeper than the format allows, is not made.
  function fmtBar(input, label, tell) {
    var names = ['太字', '斜体'].concat(fmt.COLORS.map(function (c) { return c.name; }));
    var bar = el('div', { class: 'ops-fmtbar', role: 'group', 'aria-label': label + 'の書式' });
    names.forEach(function (name) {
      var kind = fmt.KINDS[name], b = el('button', { type: 'button', class: 'ops-fmtbtn' + (kind[0] === 'c' ? ' fmt-c fmt-' + kind[1] : kind[0] === 'b' ? ' fmt-b' : ' fmt-i'), text: name });
      b.addEventListener('click', function () {
        var v = input.value, a = input.selectionStart || 0, z = input.selectionEnd || 0, t;
        if (a > z) { t = a; a = z; z = t; }
        var open = '[[' + name + ':', out = v.slice(0, a) + open + v.slice(a, z) + ']]' + v.slice(z);
        if (fmt.strays(out).length > fmt.strays(v).length || fmt.plain(out) !== fmt.plain(v)) { tell('ここには書式を付けられません（重ねられるのは' + fmt.DEPTH + 'つまでです）。'); K.focusEl(input); return; }
        input.value = out;
        K.focusEl(input);
        try { input.setSelectionRange(a + open.length, z + open.length); } catch (e) { /* the caret stays where the browser put it */ }
        var ev = doc.createEvent('Event');
        ev.initEvent('input', true, false);
        input.dispatchEvent(ev);
      });
      bar.appendChild(b);
    });
    return bar;
  }
  function textField(o) {
    if (!o.fmt) return K.textField(o);
    var id = K.nid('f'), hid = K.nid('h'), wid = K.nid('w');
    var input = o.rows ? el('textarea', { id: id, class: 'adm-input adm-area', rows: o.rows, 'aria-describedby': hid, lang: o.lang || null })
      : el('input', { id: id, class: 'adm-input', type: 'text', autocomplete: 'off', 'aria-describedby': hid, lang: o.lang || null });
    if (o.required) input.setAttribute('aria-required', 'true');
    var count = el('span', { class: 'adm-count', 'aria-hidden': 'true' });
    var warn = el('p', { id: wid, class: 'adm-fmtwarn', role: 'status', hidden: true }), barSaid = '';
    var bar = fmtBar(input, o.label, function (t) { barSaid = t; sync(); });
    var node = el('div', { class: 'adm-field adm-fmtfield' }, [
      el('div', { class: 'adm-lrow' }, [el('label', { for: id, class: 'adm-label', text: o.label }), count]),
      bar, input, warn,
      el('p', { id: hid, class: 'adm-hint', text: (o.hint ? o.hint + ' ' : '') + o.max + '文字まで（[[…]] は書式の記号で、数えません）' + (o.required ? '（必須）' : '') })
    ]);
    function stray(v) { var k = fmt.strays(v)[0]; return k ? v.slice(k.a, k.b) : ''; }
    function sync() {
      var n = fmt.len(input.value), over = n > o.max || input.value.length > o.max * fmt.RAW, k = stray(input.value);
      count.textContent = n + ' / ' + o.max;
      if (over) count.classList.add('over'); else count.classList.remove('over');
      if (over) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
      var w = barSaid || (k ? '記号「' + k + '」の組が合っていません。このままでは、記号がそのまま見えます。' : '');
      barSaid = '';
      warn.textContent = w;
      warn.hidden = !w;
      input.setAttribute('aria-describedby', w ? wid + ' ' + hid : hid);
    }
    input.addEventListener('input', function () { sync(); if (o.onInput) o.onInput(); });
    sync();
    return {
      node: node, input: input, label: o.label, max: o.max, bar: null,
      get: function () {
        var v = o.rows ? input.value.replace(/\r\n?/g, '\n').replace(/^\s+|\s+$/g, '') : input.value.replace(/^\s+|\s+$/g, '');
        return !fmt.plain(v).replace(/^\s+|\s+$/g, '') ? '' : v;
      },
      set: function (v) { input.value = v || ''; sync(); if (o.onSet) o.onSet(); },
      problem: function () {
        var v = this.get(), n = fmt.len(v), k = stray(v);
        if (o.required && !v) return o.label + 'を入力してください。';
        if (n > o.max) return o.label + 'が' + o.max + '文字を超えています（' + n + '文字）。';
        if (v.length > o.max * fmt.RAW) return o.label + 'の書式が多すぎます。いくつか外してください。';
        if (k) return o.label + 'の記号「' + k + '」の組が合っていません。記号を直してください。';
        return '';
      }
    };
  }
  // the number of unread threads: after 掲示板 in the shell's tabs, and at the start of the page's title
  var unread = 0, navWatch = null;
  function badgeNow() {
    var want = unread ? (unread > 99 ? '99+' : String(unread)) : '';
    K.$$('.ops-tab[data-view="board"] .ops-tab-l').forEach(function (l) {
      var old = l.querySelector('.bd-badge');
      if ((old ? old.getAttribute('data-n') : '') === want) return;   // (already there: nothing is touched)
      if (old) l.removeChild(old);
      if (want) l.appendChild(el('span', { class: 'bd-badge', 'data-n': want }, [el('span', { 'aria-hidden': 'true', text: want }), el('span', { class: 'vh', text: '（未読 ' + unread + '件）' })]));
    });
    if (O.shift && typeof O.shift.mark === 'function') O.shift.mark('board', want ? '(掲示板' + want + ')' : '');
  }
  function badge(n) {
    unread = typeof n === 'number' && n > 0 ? Math.floor(n) : 0;
    if (!navWatch && window.MutationObserver) {
      // (the shell builds its tabs again on every change of screen: the mark is put back)
      navWatch = new window.MutationObserver(function () { badgeNow(); });
      K.$$('.ops-tabs, .ops-tabbar').forEach(function (n2) { navWatch.observe(n2, { childList: true }); });
    }
    badgeNow();
  }
  O.on('route', function () { window.setTimeout(badgeNow, 0); });
  function kit() {
    return {
      el: el, ic: ic, clear: K.clear, nid: K.nid, focusEl: K.focusEl, report: K.report, pname: pname, dayText: dayText,
      section: K.section, part: K.part, run: K.run, say: K.say, msgBox: K.msgBox, textField: textField, radios: K.radios, checkbox: K.checkbox,
      firstProblem: K.firstProblem, ask: K.ask, tabRow: K.tabRow, selectIn: K.selectIn, isWide: K.isWide,
      who: boardWho(), mine: mine, myProjects: myProjects, sandbox: null, badge: badge
    };
  }

  /* ---------------------------------------------------------------- loading, and the screen */
  var loading = null;
  function load() {
    if (loading) return loading;
    // (the board reads window.GUIDE and window.LIVE as its file is run: they are put there first; this page has no
    // guide and no admin view of its own, so the names are free)
    if (!window.GUIDE) window.GUIDE = { data: F, projById: projById, placeById: placeById, projsByPlace: projsByPlace, floorName: function (k) { return FLOOR_JA[k] || k; },
      tokensOf: tokensOf, hayOf: hayOf, hasAll: hasAll, festivalToday: festivalToday, fmt: fmt, el: el, icon: K.ic, clear: K.clear };
    if (!window.LIVE) window.LIVE = { roles: RL, timeText: timeText, board: LB };
    loading = Promise.all([O.loadCss('admin-board.css', true), O.loadCss('ops-board.css')]).then(function () { return O.loadSite('admin-board.js'); }).then(function () {
      if (typeof window.ADMIN_BOARD !== 'function') throw { outcome: 'failed', code: 'load', message: '掲示板を読み込めませんでした。ページを開き直してください。' };
      return true;
    });
    loading.then(null, function () { loading = null; });
    return loading;
  }
  var live = null;   // { key, wrap, sec }
  function keyOf(me) { return [me.k, me.id, me.role, me.bid, me.name, (me.projects || []).join(',')].join('/'); }
  function onPage(n) { return !!n && document.documentElement.contains(n); }
  function fit() {
    if (!live) return;
    var w = live.wrap, wide = K.isWide();
    if (wide) w.classList.add('adm-pc'); else w.classList.remove('adm-pc');
    // on a PC the board fills the window below the page's header, and its two sides scroll on their own
    if (wide && onPage(w)) w.style.height = Math.max(480, Math.floor(window.innerHeight - w.getBoundingClientRect().top - 12)) + 'px';
    else w.style.height = '';
  }
  window.addEventListener('resize', fit);
  K.onWide(function () { fit(); if (live && onPage(live.wrap) && live.sec.shown) live.sec.shown(); });
  function stop() {
    if (live) { try { live.sec.stop(); } catch (e) { K.report(e); } if (live.wrap.parentNode) live.wrap.parentNode.removeChild(live.wrap); }
    live = null;
    badge(0);
  }
  function build(me) {
    stop();
    // (#v-admin is the name the board looks for to know that it is on the screen, and how tall its window is)
    var wrap = el('div', { id: 'v-admin', class: 'adm ops-board' });
    var sec = window.ADMIN_BOARD(kit());
    if (!sec || !sec.node) throw new Error('ADMIN_BOARD gave no section');
    // (the screen's own heading, 掲示板, is the shell's: the section's second one is not shown)
    sec.head.hidden = true;
    sec.node.setAttribute('aria-labelledby', 'ops-v-board-h');
    wrap.appendChild(sec.node);
    live = { key: keyOf(me), wrap: wrap, sec: sec };
  }
  // the board without its screen (it follows the store and counts the unread; the screen takes it over when opened)
  function warm() {
    var me = A.me();
    if (!me || !O.can('board:use') || !boardWho().m || typeof window.ADMIN_BOARD !== 'function') return false;
    try { if (!live || live.key !== keyOf(me)) build(me); } catch (e) { K.report(e); return false; }
    return true;
  }
  function mount(host, ctx) {
    var me = A.me();
    if (!me || !O.can('board:use')) { host.appendChild(K.note('掲示板は、総務・サブリーダーと企画団体が使います。')); return null; }
    if (!boardWho().m) { host.appendChild(K.note('この ID は、掲示板に結び付いていません。総務に確認してください。', 'warn')); return null; }
    if (me.kind === 'group' && !(me.projects || []).length) host.appendChild(K.note('この団体には、ガイドの企画が結び付いていないため、新しい質問は書けません。総務に確認してください。', 'warn'));
    if (me.kind === 'staff' && S.backend() === 'local') host.appendChild(el('p', { class: 'adm-hint', text: 'この端末だけに保存する設定のため、同じブラウザで開いた管理画面のお試し版と、同じ掲示板になります。' }));
    function place() {
      if (!live || live.key !== keyOf(A.me())) build(A.me());
      host.appendChild(live.wrap);
      fit();
      if (live.sec.shown) live.sec.shown();
    }
    try { place(); } catch (e) { K.report(e); host.appendChild(K.note('掲示板を表示できませんでした。ページを開き直してください。', 'err')); return null; }
    return {
      refresh: function (why) {
        if (why !== 'me' || !A.me() || !live) return;
        if (live.key !== keyOf(A.me())) { try { if (live.wrap.parentNode === host) host.removeChild(live.wrap); place(); } catch (e) { K.report(e); } }
      },
      unmount: function () {
        if (!live) return;
        try { if (live.sec.forget) live.sec.forget(); } catch (e) { K.report(e); }
        if (live.wrap.parentNode) live.wrap.parentNode.removeChild(live.wrap);
      }
    };
  }

  O.board = { load: load, mount: mount, warm: warm, stop: stop, rule: rule, unread: function () { return unread; }, who: boardWho, store: LB, fmt: fmt, kit: kit,
    BD_MAX: BD_MAX, BD_SLACK: BD_SLACK };
})();
