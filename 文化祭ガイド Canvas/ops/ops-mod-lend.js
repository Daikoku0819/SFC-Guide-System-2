/* 文化祭ガイド Canvas 運営システム: 部品「貸出」（要望 3・5: 工具と備品の貸出・返却、3拠点の在庫、追加申請）。 */
/*
  window.OPS.lend (the same object is OPS.mod('lend').api). This file is the centre of the part and is always loaded:
  how the records are read, what is worked out from them, every write, the checks of the store's writes, the
  registration. The screens are in files of their own, loaded when one is first opened (OPS.load):
    ops-lend-scan.js    #scan   委員: 場所 → 団体 → 物（カメラ・写真・コードを打つ）。申請済みの備品と追加申請の受け渡し、取り消し、未送信の再送
    ops-lend-stock.js   #stock  委員: 拠点ごとの在庫・工具の番号ごとの今の場所・団体別・履歴。備品の担当: 調整、拠点の間の移動、書き出し
    ops-lend-req.js     #req    企画団体: 借りている物、申請済みの備品、追加申請。備品の担当: 申請への答え、用意、受け渡し、代理の申請
    ops-lend-admin.js   #stock の中の「品目」「QR ラベル」: 品目のマスタ、CSV（備品マスタ・拠点在庫・申請済みの備品）、ラベルの紙
                        （「品目」は、設定 → 備品 にも出る: 本部総務が、ほかの表の取り込みと同じ所で入れられるように）
    ops-lend.css        the looks of the four

  THE RECORDS (design §4.2; nothing here is a number that is written over: every count is worked out from events)
    opitem/<code>   { v, code, name, kind: 'tool'|'equip', track: 'unit'|'count', units, unit, req, max, stock0: { <loc>: n }, note, off, at }
    opalloc/<gid>   { v, it: { <CODE>: { q, loc } }, at, by }             申請済みの備品（準備日1日目に渡す分）
    opmv/<gid>      { v, g: <gid>, ev: { <eid>: { t: 'o'|'i', i, u, q, l, d, a, n, b, s, r, x: { a, b, why }, sim } } }
                    the ledger of one group; when it nears 180 KiB the next events go to <gid>_2, <gid>_3 …
                    n: the count of a numbered thing's records (its last record is where it is; the time breaks a tie)
                    s: qr | ph (a photograph) | man (typed) | alloc (申請済み) | req (追加申請) | fix
    opadj/main      { v, ev: { <eid>: { i, l, q, why, a, b } | { i, l, to, q, why, a, b } } }   調整 / 拠点の間の移動（1件）
    opreq/<gid>     { v, q: { <rid>: { at, items: { <CODE>: n }, note, cx, by } } }   the group's own claim (団体が書く)
    opans/<gid>     { v, a: { <rid>: { st: 'ok'|'part'|'ng', items, loc, msg, by, at, rdy: { by, at }, done: { by, at } } } }
  A name of a person is in none of them (b and by are ids; the names come from opstaff on a member's screen).

  WHAT IS WORKED OUT (§4.6)  OPS.lend.calc() -> {
    items, itemBy, ev (every ledger event, oldest first), evBy, bad (unreadable ledger entries), adj,
    hold: { <gid>: { <CODE>: { q, units: ['03'], since } } }      what a group has now
    unitAt: { <CODE>: { '03': { gid, loc, a } } }                 where each numbered thing is now
    stock: { <CODE>: { <loc>: n } }, out: { <CODE>: n }, total: { <CODE>: n }
    resv: { <CODE>: { <loc>: n } }                                取り置き (approved and not handed over; 申請済み not handed over)
    alloc: { <gid>: { <CODE>: { q, loc, given, left } } }
    reqs: [{ rid, gid, at, items, note, cx, by, ans, state: 'wait'|'ok'|'rdy'|'half'|'done'|'ng'|'cx' }], reqBad }

  FOR THE OTHER PARTS (作業・鍵閉め: 「貸出工具の有無」)
    var off = OPS.lend.use(fn)      follow the records while a screen is open (fn() after every change); off() when it goes
    OPS.lend.ready()                the first answers of the store have come
    OPS.lend.holding(gid)           { tools: n, equip: n, toolWords: [..], equipWords: [..] }
    OPS.lend.dayCount(gid, ymd)     { out, back } (events of that day, things counted one by one)
    OPS.lend.toolsOut()             { <gid>: n } for every group that has a tool now
*/
(function () {
  'use strict';
  var O = window.OPS;
  if (!O || O.mod('lend')) return;
  var K = O.kit, S = O.store, U = O.util, el = K.el, isObj = U.isObj, own = U.own;

  var CODE = /^[A-Z0-9-]{2,12}$/, UNIT = /^[0-9]{2,3}$/, LOCID = /^[a-z0-9]{2,12}$/, EID = /^[a-z][a-z0-9-]{5,40}$/, RID = /^r[a-z0-9]{6,20}$/;
  var HOW = { qr: 1, ph: 1, man: 1, alloc: 1, req: 1, fix: 1 };
  var COLS = ['opitem', 'opalloc', 'opmv', 'opadj', 'opreq', 'opans'];
  var LIMITS = { docBytes: 180 * 1024, openReqs: 3, nearMs: 5 * 60000, few: 3 };
  var KIND_WORD = { tool: '工具', equip: '備品' };

  function int(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v; }
  function str(v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; }
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : 0; }
  function one(k, v) { var o = {}; o[k] = v; return o; }
  function fail(outcome, message) { return { outcome: outcome, code: 'lend', message: message }; }
  function who(me) { me = me || O.me(); return me ? (me.sid || me.id) : ''; }
  function locName(id) { var l = O.data.loc(id); return l ? l.name : (id ? '場所 ' + id : '（場所の登録なし）'); }
  function groupName(gid) { var g = O.auth.group(gid); return g ? g.name : String(gid || '').toUpperCase(); }
  function pad(n, w) { var s = String(n); while (s.length < w) s = '0' + s; return s; }

  /* ---------------------------------------------------------------- the records, read as a reader must */
  function readItem(id, b) {
    if (!isObj(b) || typeof b.code !== 'string' || !CODE.test(b.code) || b.code.toLowerCase() !== id) return null;
    var name = str(b.name, 30), track = b.track === 'unit' ? 'unit' : 'count';
    var units = track === 'unit' && int(b.units) && b.units >= 1 && b.units <= 999 ? b.units : 0;
    if (!name || (track === 'unit' && !units)) return null;
    var stock0 = {}, k;
    if (isObj(b.stock0)) for (k in b.stock0) if (own(b.stock0, k) && LOCID.test(k) && int(b.stock0[k]) && b.stock0[k] >= 0 && b.stock0[k] <= 99999) stock0[k] = b.stock0[k];
    return { id: id, code: b.code, name: name, kind: b.kind === 'tool' ? 'tool' : 'equip', track: track, units: units, unit: str(b.unit, 4),
      req: b.req === true && track === 'count', max: int(b.max) && b.max > 0 && b.max <= 999 ? b.max : 0, stock0: stock0, note: str(b.note, 100), off: b.off === true, at: num(b.at) };
  }
  function readVoid(x) { return isObj(x) && typeof x.a === 'number' ? { a: x.a, b: str(x.b, 24), why: str(x.why, 60) } : null; }
  function readEvent(eid, e) {
    if (!EID.test(String(eid)) || !isObj(e) || (e.t !== 'o' && e.t !== 'i') || typeof e.i !== 'string' || !CODE.test(e.i)) return null;
    var u = e.u == null || e.u === '' ? '' : (typeof e.u === 'string' && UNIT.test(e.u) ? e.u : null), q = e.q == null ? 1 : e.q;
    if (u === null || !int(q) || q < 1 || q > 9999) return null;
    if (typeof e.l !== 'string' || !LOCID.test(e.l) || !O.clock.ymdOk(e.d) || typeof e.a !== 'number' || !isFinite(e.a)) return null;
    return { eid: eid, t: e.t, i: e.i, u: u, q: u ? 1 : q, l: e.l, d: e.d, a: e.a, n: int(e.n) && e.n > 0 ? e.n : 0, b: str(e.b, 24), s: own(HOW, e.s) ? e.s : 'man', r: str(e.r, 24), x: readVoid(e.x), sim: e.sim === 1, gid: '', doc: '' };
  }
  function readAdj(eid, e) {
    if (!EID.test(String(eid)) || !isObj(e) || typeof e.i !== 'string' || !CODE.test(e.i) || typeof e.l !== 'string' || !LOCID.test(e.l)) return null;
    if (!int(e.q) || e.q === 0 || Math.abs(e.q) > 99999 || typeof e.a !== 'number' || !isFinite(e.a)) return null;
    var to = e.to == null || e.to === '' ? '' : (typeof e.to === 'string' && LOCID.test(e.to) && e.to !== e.l ? e.to : null);
    if (to === null || (to && e.q < 0)) return null;
    return { eid: eid, i: e.i, l: e.l, to: to, q: e.q, why: str(e.why, 60), a: e.a, b: str(e.b, 24), x: readVoid(e.x), doc: '' };
  }
  function readAlloc(b) {
    var out = {}, c;
    if (isObj(b) && isObj(b.it)) for (c in b.it) if (own(b.it, c) && CODE.test(c) && isObj(b.it[c]) && int(b.it[c].q) && b.it[c].q >= 1 && b.it[c].q <= 9999 && typeof b.it[c].loc === 'string' && LOCID.test(b.it[c].loc)) out[c] = { q: b.it[c].q, loc: b.it[c].loc };
    return out;
  }
  // a group's own claims: anything that is not of the form is left out and counted (a group can write this document)
  function readReqs(gid, b, itemBy, nowMs) {
    var out = { list: [], bad: 0 }, rid, c;
    if (!isObj(b) || !isObj(b.q)) return out;
    var d = O.cfg().days, lo = O.clock.at(d.prepFrom), hi = O.clock.at(O.clock.addDays(d.cl, 1));
    for (rid in b.q) if (own(b.q, rid)) {
      var r = b.q[rid], ok = RID.test(rid) && isObj(r) && typeof r.at === 'number' && r.at >= lo && r.at < hi && r.at <= nowMs + LIMITS.nearMs && isObj(r.items), items = {}, n = 0;
      if (ok) for (c in r.items) if (own(r.items, c)) {
        var it = own(itemBy, c) ? itemBy[c] : null, q = r.items[c];
        // (what may be asked for is decided when the claim is written; a claim that is there is read as it is)
        if (!it || it.track !== 'count' || !int(q) || q < 1 || q > 999) { ok = false; break; }
        items[c] = q; n += 1;
      }
      if (!ok || !n || n > 20) { out.bad += 1; continue; }
      out.list.push({ rid: rid, gid: gid, at: r.at, items: items, note: str(r.note, 100), cx: typeof r.cx === 'number' && r.cx > 0 ? r.cx : 0, by: r.by === 'g' ? 'g' : str(r.by, 24), sim: r.sim === 1, ans: null, state: 'wait' });
    }
    return out;
  }
  function readStamp(x) { return isObj(x) && typeof x.at === 'number' && x.at > 0 ? { by: str(x.by, 24), at: x.at } : null; }
  function readAns(b) {
    var out = {}, rid, c;
    if (isObj(b) && isObj(b.a)) for (rid in b.a) if (own(b.a, rid)) {
      var a = b.a[rid];
      if (!RID.test(rid) || !isObj(a) || !/^(?:ok|part|ng)$/.test(String(a.st))) continue;
      var items = {};
      if (a.st !== 'ng' && isObj(a.items)) for (c in a.items) if (own(a.items, c) && CODE.test(c) && int(a.items[c]) && a.items[c] >= 1 && a.items[c] <= 9999) items[c] = a.items[c];
      out[rid] = { st: a.st, items: items, loc: typeof a.loc === 'string' && LOCID.test(a.loc) ? a.loc : '', msg: str(a.msg, 100), by: str(a.by, 24), at: num(a.at), rdy: readStamp(a.rdy), done: readStamp(a.done) };
    }
    return out;
  }

  /* ---------------------------------------------------------------- what is worked out from the records */
  function unitNo(it, n) { return pad(n, it && it.units > 99 ? 3 : 2); }
  // where the numbered things of an item start: the place that holds its first count
  function homeLoc(it) {
    var best = '', n = 0, ls = O.data.locs(), i;
    for (i = 0; i < ls.length; i++) if ((it.stock0[ls[i].id] || 0) > n) { n = it.stock0[ls[i].id]; best = ls[i].id; }
    if (!best) for (var k in it.stock0) if (own(it.stock0, k) && it.stock0[k] > n) { n = it.stock0[k]; best = k; }
    return best;
  }
  function add2(o, a, b, n) { if (!own(o, a)) o[a] = {}; o[a][b] = (o[a][b] || 0) + n; }
  function holdOf(c, gid, code) {
    if (!own(c.hold, gid)) c.hold[gid] = {};
    if (!own(c.hold[gid], code)) c.hold[gid][code] = { q: 0, units: [], since: 0 };
    return c.hold[gid][code];
  }
  function compute(docs, nowMs) {
    var c = { at: nowMs, items: [], itemBy: {}, ev: [], evBy: {}, bad: 0, adj: [], hold: {}, unitAt: {}, stock: {}, out: {}, total: {}, resv: {}, alloc: {}, reqs: [], reqBad: 0, locs: [] };
    var id, k, i;
    Object.keys(docs.opitem).sort().forEach(function (x) { var it = readItem(x, docs.opitem[x]); if (it) { c.items.push(it); c.itemBy[it.code] = it; } });
    c.items.sort(function (a, b) { var ka = (a.kind === 'tool' ? '0' : '1') + (a.track === 'unit' ? '0' : '1') + a.code, kb = (b.kind === 'tool' ? '0' : '1') + (b.track === 'unit' ? '0' : '1') + b.code; return ka < kb ? -1 : ka > kb ? 1 : 0; });
    O.data.locs().forEach(function (l) { c.locs.push(l.id); });
    function seeLoc(l) { if (l && c.locs.indexOf(l) < 0) c.locs.push(l); }
    // the ledgers (a group's documents are <gid>, <gid>_2, …)
    for (id in docs.opmv) if (own(docs.opmv, id)) {
      var b = docs.opmv[id], gid = id.split('_')[0];
      if (!isObj(b) || !isObj(b.ev)) continue;
      for (k in b.ev) if (own(b.ev, k)) {
        var e = readEvent(k, b.ev[k]), it = e && own(c.itemBy, e.i) ? c.itemBy[e.i] : null;
        if (!e || (it && it.track === 'unit' && !e.u) || own(c.evBy, k)) { c.bad += 1; continue; }
        if (it && it.track === 'count') e.u = '';
        e.gid = gid; e.doc = id;
        c.ev.push(e); c.evBy[k] = e;
        seeLoc(e.l);
      }
    }
    c.ev.sort(function (x, y) { return x.a - y.a || (x.eid < y.eid ? -1 : x.eid > y.eid ? 1 : 0); });
    for (id in docs.opadj) if (own(docs.opadj, id)) {
      var ab = docs.opadj[id];
      if (!isObj(ab) || !isObj(ab.ev)) continue;
      for (k in ab.ev) if (own(ab.ev, k)) { var a = readAdj(k, ab.ev[k]); if (a) { a.doc = id; c.adj.push(a); seeLoc(a.l); seeLoc(a.to); } else c.bad += 1; }
    }
    c.adj.sort(function (x, y) { return x.a - y.a; });
    // what each group has: things counted by number add up; a numbered thing is where its last event left it
    var delta = {}, lastU = {}, given = {}, handed = {};
    c.ev.forEach(function (e) {
      if (e.x) return;
      if (e.t === 'o' && e.s === 'alloc') add2(given, e.gid, e.i, e.q);
      if (e.t === 'o' && e.r) handed[e.gid + '/' + e.r] = 1;
      if (e.u) {
        // (a numbered thing is where its last record left it: by the record's own count n, then by the time)
        var was = own(lastU, e.i + '-' + e.u) ? lastU[e.i + '-' + e.u] : null;
        if (!was || !was.n || !e.n || e.n >= was.n) lastU[e.i + '-' + e.u] = e;
        return;
      }
      var h = holdOf(c, e.gid, e.i);
      h.q += e.t === 'o' ? e.q : -e.q;
      if (e.t === 'o' && !h.since) h.since = e.a;
      add2(delta, e.i, e.l, e.t === 'o' ? -e.q : e.q);
    });
    for (k in lastU) if (own(lastU, k) && lastU[k].t === 'o') {
      var le = lastU[k], hu = holdOf(c, le.gid, le.i);
      hu.units.push(le.u); hu.q += 1; hu.since = hu.since ? Math.min(hu.since, le.a) : le.a;
    }
    for (id in c.hold) if (own(c.hold, id)) for (k in c.hold[id]) if (own(c.hold[id], k)) { c.hold[id][k].units.sort(); if (!c.hold[id][k].q && !c.hold[id][k].units.length) delete c.hold[id][k]; }
    // the stock of every place
    c.items.forEach(function (it) {
      var st = {}, out = 0, l, g;
      c.locs.forEach(function (x) { st[x] = 0; });
      if (it.track === 'count') {
        for (l in it.stock0) if (own(it.stock0, l)) { st[l] = (st[l] || 0) + it.stock0[l]; seeLoc(l); }
        c.adj.forEach(function (a) { if (a.x || a.i !== it.code) return; if (a.to) { st[a.l] = (st[a.l] || 0) - a.q; st[a.to] = (st[a.to] || 0) + a.q; } else st[a.l] = (st[a.l] || 0) + a.q; });
        if (own(delta, it.code)) for (l in delta[it.code]) if (own(delta[it.code], l)) st[l] = (st[l] || 0) + delta[it.code][l];
        for (g in c.hold) if (own(c.hold, g) && own(c.hold[g], it.code)) out += c.hold[g][it.code].q;
      } else {
        var home = homeLoc(it), at = {};
        for (var n = 1; n <= it.units; n++) {
          var u = unitNo(it, n), last = own(lastU, it.code + '-' + u) ? lastU[it.code + '-' + u] : null;
          if (last && last.t === 'o') { at[u] = { gid: last.gid, loc: '', a: last.a, n: last.n }; out += 1; continue; }
          var place = last ? last.l : home;
          at[u] = { gid: '', loc: place, a: last ? last.a : 0, n: last ? last.n : 0 };
          st[place] = (st[place] || 0) + 1;
        }
        c.unitAt[it.code] = at;
      }
      var total = out;
      for (l in st) if (own(st, l)) total += st[l];
      c.stock[it.code] = st; c.out[it.code] = out; c.total[it.code] = total;
    });
    // 申請済みの備品, and what of it is still to hand over
    for (id in docs.opalloc) if (own(docs.opalloc, id)) {
      var al = readAlloc(docs.opalloc[id]), any = false, mine = {};
      for (k in al) if (own(al, k)) {
        var got = own(given, id) && given[id][k] ? given[id][k] : 0, left = Math.max(0, al[k].q - got);
        mine[k] = { q: al[k].q, loc: al[k].loc, given: got, left: left };
        any = true;
        if (left) add2(c.resv, k, al[k].loc, left);
      }
      if (any) c.alloc[id] = mine;
    }
    // 追加申請 and their answers
    for (id in docs.opreq) if (own(docs.opreq, id)) {
      var rr = readReqs(id, docs.opreq[id], c.itemBy, nowMs), ans = readAns(docs.opans[id]);
      c.reqBad += rr.bad;
      for (i = 0; i < rr.list.length; i++) {
        var r = rr.list[i], an = own(ans, r.rid) ? ans[r.rid] : null;
        r.ans = an;
        r.state = an && an.done ? 'done' : r.cx ? 'cx' : !an ? 'wait' : an.st === 'ng' ? 'ng' : handed[id + '/' + r.rid] ? 'half' : an.rdy ? 'rdy' : 'ok';
        if (r.state === 'ok' || r.state === 'rdy') for (k in an.items) if (own(an.items, k)) add2(c.resv, k, an.loc, an.items[k]);
        c.reqs.push(r);
      }
    }
    c.reqs.sort(function (x, y) { return x.at - y.at; });
    return c;
  }
  // how much of an item a group may still be promised: the stock of every place less what is kept for someone
  function freeOf(c, code, loc) {
    var st = c.stock[code] || {}, rv = c.resv[code] || {}, n = 0, l;
    if (loc) return (st[loc] || 0) - (rv[loc] || 0);
    for (l in st) if (own(st, l)) n += Math.max(0, st[l] - (rv[l] || 0));
    return n;
  }
  function availWord(n) { return n > LIMITS.few ? 'ok' : n > 0 ? 'few' : 'none'; }

  /* ---------------------------------------------------------------- following the store (while a screen is open) */
  var hub = { n: 0, offs: [], scope: '', docs: null, got: {}, live: {}, subs: [], calc: null, err: '', closing: 0, telling: 0, wide: null };
  function emptyDocs() { var d = {}; COLS.forEach(function (c) { d[c] = {}; }); return d; }
  hub.docs = emptyDocs();
  function touch() {
    hub.calc = null;
    if (hub.telling) return;
    hub.telling = window.setTimeout(function () {
      hub.telling = 0;
      hub.subs.slice().forEach(function (fn) { try { fn(); } catch (e) { K.report(e); } });
    }, 0);
  }
  function openHub() {
    var me = O.me();
    if (!me) return;
    hub.scope = me.kind === 'group' ? me.gid : '*';
    hub.docs = emptyDocs(); hub.got = {}; hub.live = {}; hub.err = ''; hub.calc = null; hub.wide = null;
    function bad(e, soft) { if (!soft) { hub.err = (e && e.message) || '読み込めませんでした。'; touch(); } }
    function col(name) {
      hub.offs.push(S.watch({ col: name }, function (snap) {
        var m = {};
        snap.docs.forEach(function (x) { m[x.id] = x.data; });
        hub.docs[name] = m; hub.got[name] = true; hub.live[name] = hub.live[name] || snap.live;
        touch();
      }, bad));
    }
    function doc(name, id, key) {
      hub.offs.push(S.watch({ doc: name + '/' + id }, function (snap) {
        if (snap.exists) hub.docs[name][id] = snap.data; else delete hub.docs[name][id];
        hub.got[key || name] = true; hub.live[name] = hub.live[name] || snap.live;
        touch();
      }, bad));
    }
    if (hub.scope === '*') { COLS.forEach(col); return; }
    // a group reads the items and its own documents only (its ledger: <gid> and the ones that follow it)
    col('opitem');
    doc('opalloc', hub.scope); doc('opreq', hub.scope); doc('opans', hub.scope); doc('opmv', hub.scope);
    hub.offs.push(S.watch({ col: 'opmv', where: ['g', '==', hub.scope] }, function (snap) {
      snap.docs.forEach(function (x) { if (x.id.split('_')[0] === hub.scope) hub.docs.opmv[x.id] = x.data; });
      touch();
    }, U.noop));
    hub.got.opadj = true;
  }
  function closeHub() {
    if (hub.closing) { window.clearTimeout(hub.closing); hub.closing = 0; }
    hub.offs.forEach(function (off) { try { off(); } catch (e) { /* gone */ } });
    hub.offs = []; hub.scope = ''; hub.docs = emptyDocs(); hub.got = {}; hub.live = {}; hub.calc = null; hub.err = ''; hub.wide = null;
  }
  function use(fn) {
    if (hub.closing) { window.clearTimeout(hub.closing); hub.closing = 0; }
    if (!hub.offs.length) openHub();
    hub.n += 1;
    if (typeof fn === 'function') hub.subs.push(fn);
    var done = false;
    return function () {
      if (done) return;
      done = true;
      var i = hub.subs.indexOf(fn);
      if (i >= 0) hub.subs.splice(i, 1);
      hub.n = Math.max(0, hub.n - 1);
      // (a moment's grace: going from one screen of the part to another keeps the same watches)
      if (!hub.n && hub.offs.length && !hub.closing) hub.closing = window.setTimeout(function () { hub.closing = 0; if (!hub.n) closeHub(); }, 1500);
    };
  }
  function ready() { for (var i = 0; i < COLS.length; i++) if (!hub.got[COLS[i]]) return false; return true; }
  function calc() {
    var t = O.clock.now();
    // (worked out again when a record changed, and when the minute did: a claim is read against the clock)
    if (!hub.calc || Math.floor(hub.calc.at / 60000) !== Math.floor(t / 60000)) hub.calc = compute(hub.docs, t);
    return hub.calc;
  }
  // what this page just wrote is on the screen at once (the watch says the same a moment later)
  function seeWrite(col, id, base, patch) {
    hub.docs[col][id] = U.merge(own(hub.docs[col], id) ? hub.docs[col][id] : base, patch);
    touch();
  }
  // a group's 目安 of what can be asked for: every place's stock, read once (not followed)
  function loadWide() {
    return Promise.all(['opmv', 'opadj', 'opalloc', 'opans', 'opreq'].map(function (c) { return S.list(c); })).then(function (a) {
      var d = emptyDocs(), t = O.clock.now(), out = { at: t, by: {} };
      d.opitem = hub.docs.opitem;
      ['opmv', 'opadj', 'opalloc', 'opans', 'opreq'].forEach(function (c, i) { a[i].forEach(function (x) { d[c][x.id] = x.data; }); });
      var w = compute(d, t);
      w.items.forEach(function (it) { if (it.req) out.by[it.code] = availWord(freeOf(w, it.code)); });
      hub.wide = out;
      touch();
      return out;
    });
  }

  /* ---------------------------------------------------------------- words */
  function itemName(code) { var c = calc(); return own(c.itemBy, code) ? c.itemBy[code].name : code; }
  function thing(code, unit, q) { return itemName(code) + (unit ? ' ' + unit : (q == null ? '' : ' × ' + q)); }
  function itemsText(items) { return Object.keys(items || {}).sort().filter(function (k) { return items[k] > 0; }).map(function (k) { return itemName(k) + ' ' + items[k]; }).join('、'); }
  function holding(gid) {
    var c = calc(), h = c.hold[gid] || {}, out = { tools: 0, equip: 0, toolWords: [], equipWords: [], list: [] }, k;
    Object.keys(h).sort().forEach(function (code) {
      var it = own(c.itemBy, code) ? c.itemBy[code] : null, kind = it ? it.kind : 'equip', x = h[code];
      var w = x.units.length ? itemName(code) + ' ' + x.units.join('・') + (x.q > x.units.length ? ' ほか ' + (x.q - x.units.length) : '') : itemName(code) + ' ' + x.q;
      out.list.push({ code: code, kind: kind, q: x.q, units: x.units.slice(), since: x.since, words: w, odd: x.q < 0 });
      if (x.q <= 0 && !x.units.length) { if (x.q < 0) out[kind === 'tool' ? 'toolWords' : 'equipWords'].push(w + '（数が合いません）'); return; }
      if (kind === 'tool') { out.tools += x.q; out.toolWords.push(w); } else { out.equip += x.q; out.equipWords.push(w); }
    });
    k = null;
    return out;
  }
  function dayCount(gid, day) {
    var n = { out: 0, back: 0 };
    calc().ev.forEach(function (e) { if (e.x || e.gid !== gid || e.d !== day) return; if (e.t === 'o') n.out += e.q; else n.back += e.q; });
    return n;
  }
  function toolsOut() {
    var c = calc(), out = {}, g, k;
    for (g in c.hold) if (own(c.hold, g)) for (k in c.hold[g]) if (own(c.hold[g], k) && own(c.itemBy, k) && c.itemBy[k].kind === 'tool' && c.hold[g][k].q > 0) out[g] = (out[g] || 0) + c.hold[g][k].q;
    return out;
  }
  // the state of a 追加申請 in words: { kind (the mark of kit.state), text }
  function reqState(r) {
    var part = r.ans && r.ans.st === 'part' ? '一部だけ承認' : '承認';
    if (r.state === 'wait') return { kind: 'go', text: '答えを待っています' };
    if (r.state === 'ok') return { kind: 'on', text: part + '（用意しています）' };
    if (r.state === 'rdy') return { kind: 'ok', text: part + '・用意できました' };
    if (r.state === 'half') return { kind: 'warn', text: '受け渡しの記録が途中です' };
    if (r.state === 'done') return { kind: 'none', text: '受け取り済み' };
    if (r.state === 'ng') return { kind: 'err', text: 'お断り' };
    return { kind: 'none', text: '取り下げ' };
  }
  // the day's phase has this kind of thing (本部総務 corrects outside it)
  function featProblem(it, me) {
    me = me || O.me();
    if (!it) return 'この品目は登録されていません。';
    if (me && me.soumu) return '';
    if (it.kind === 'tool' && !O.phase.feat('tool')) return '工具の貸出・返却は、今日は行いません。';
    if (it.kind === 'equip' && !O.phase.feat('equip')) return '備品の貸出・返却は、準備日1日目からです。';
    return '';
  }

  /* ---------------------------------------------------------------- writing: the ledger */
  // the document of a ledger that takes the next event (<base>, then <base>_2, <base>_3 … as each nears its limit)
  function nextDoc(col, base) {
    var docs = hub.docs[col], n = 1, id = base;
    while (own(docs, base + '_' + (n + 1))) { n += 1; id = base + '_' + n; }
    if (own(docs, id) && U.bytes(docs[id]) > LIMITS.docBytes) id = base + '_' + (n + 1);
    return id;
  }
  var lastA = 0;
  function makeEvent(t, code, unit, q, loc, how, more) {
    var now = O.clock.now(), k;
    // (two records of one moment keep their order: the trial's clock can stand still)
    if (now <= lastA && lastA - now < 60000) now = lastA + 1;
    lastA = now;
    var e = { t: t, i: code, q: unit ? 1 : q, l: loc, d: O.clock.ymd(now), a: now, b: who(), s: how };
    if (unit) {
      var c = calc(), at = own(c.unitAt, code) && own(c.unitAt[code], unit) ? c.unitAt[code][unit] : null;
      e.u = unit;
      e.n = (at ? at.n : 0) + 1;
    }
    if (O.clock.sim()) e.sim = 1;
    if (more) for (k in more) if (own(more, k)) e[k] = more[k];
    return e;
  }
  function writeLedger(gid, evs, docId) {
    var id = docId || nextDoc('opmv', gid), base = { v: 1, g: gid, ev: {} };
    return S.update('opmv/' + id, { ev: evs }, { create: base }).then(function () { seeWrite('opmv', id, base, { ev: evs }); return { ok: true, doc: id }; });
  }
  // what could not be sent stays on this device (this tab) until it is sent again
  var QKEY = 'canvas-ops:v1:x:lend-q', queue = [];
  function loadQueue() {
    var v = null;
    try { v = JSON.parse(window.sessionStorage.getItem(QKEY) || '[]'); } catch (e) { v = null; }
    queue = Array.isArray(v) ? v.filter(function (x) { return isObj(x) && typeof x.gid === 'string' && isObj(x.ev) && x.by === who(); }) : [];
  }
  function saveQueue() { try { if (queue.length) window.sessionStorage.setItem(QKEY, JSON.stringify(queue)); else window.sessionStorage.removeItem(QKEY); } catch (e) { /* this page's memory only */ } }
  function transient(e) { return !!e && /^(?:failed|offline|busy|stopped)$/.test(String(e.outcome)); }
  // the records of this visit (今回の記録): what was written here, newest first
  var log = [];
  function note(entry) { log.unshift(entry); if (log.length > 60) log.length = 60; touch(); return entry; }
  // one handing over or taking back: sent, or kept here when the store cannot be reached
  function record(gid, evs, words, t) {
    var eids = Object.keys(evs);
    return writeLedger(gid, evs).then(function () {
      note({ id: eids[0], gid: gid, eids: eids, words: words, t: t, a: evs[eids[0]].a, state: 'ok' });
      return { ok: true, sent: true, words: words };
    }, function (e) {
      if (!transient(e)) throw e;
      queue.push({ id: eids[0], gid: gid, ev: evs, words: words, t: t, by: who() });
      saveQueue();
      note({ id: eids[0], gid: gid, eids: eids, words: words, t: t, a: evs[eids[0]].a, state: 'queued' });
      return { ok: true, sent: false, words: words };
    });
  }
  function resend() {
    var sent = 0, lost = [], stop = false, p = Promise.resolve();
    queue.slice().forEach(function (item) {
      p = p.then(function () {
        if (stop) return null;
        return writeLedger(item.gid, item.ev).then(function () {
          sent += 1;
          queue = queue.filter(function (x) { return x !== item; });
          log.forEach(function (l) { if (l.id === item.id) l.state = 'ok'; });
        }, function (e) {
          if (transient(e)) { stop = true; return; }
          lost.push(item.words + (e && e.message ? '（' + e.message + '）' : ''));
          queue = queue.filter(function (x) { return x !== item; });
          log.forEach(function (l) { if (l.id === item.id) { l.state = 'err'; l.why = (e && e.message) || ''; } });
        });
      });
    });
    return p.then(function () { saveQueue(); touch(); return { ok: true, sent: sent, left: queue.length, lost: lost }; });
  }
  window.addEventListener('beforeunload', function (ev) {
    if (!queue.length) return undefined;
    ev.preventDefault();
    ev.returnValue = '未送信の記録が ' + queue.length + '件あります。';
    return ev.returnValue;
  });
  function needItem(code) {
    var c = calc(), it = own(c.itemBy, code) ? c.itemBy[code] : null;
    if (!it) throw fail('invalid', 'この品目は登録されていません。');
    if (it.off) throw fail('invalid', it.name + ' は、使用停止の品目です。');
    var p = featProblem(it);
    if (p) throw fail('denied', p);
    return it;
  }
  function unitOk(it, unit) { return UNIT.test(String(unit)) && +unit >= 1 && +unit <= it.units && unit === unitNo(it, +unit); }
  // o: { gid, code, unit, q, loc, how, alloc }
  function lendOut(o) {
    try {
      var it = needItem(o.code), c = calc();
      if (!O.can('mv:out')) throw fail('denied', '貸出を記録する権限がありません。');
      if (!o.gid || !O.auth.group(o.gid)) throw fail('invalid', '団体を選んでください。');
      if (!o.loc || !O.data.loc(o.loc)) throw fail('invalid', 'この端末の場所を選んでください。');
      var unit = it.track === 'unit' ? String(o.unit || '') : '', q = it.track === 'unit' ? 1 : o.q;
      if (it.track === 'unit' && !unitOk(it, unit)) throw fail('invalid', it.name + ' の番号は 01〜' + unitNo(it, it.units) + ' です。');
      if (!int(q) || q < 1 || q > 999) throw fail('invalid', '数を 1 以上で入れてください。');
      if (it.track === 'unit') {
        var at = c.unitAt[it.code][unit];
        if (at && at.gid === o.gid) throw fail('invalid', thing(it.code, unit) + ' は、もう ' + groupName(o.gid) + ' に貸出中です。');
        if (at && at.gid) throw { outcome: 'held', code: 'lend', holder: at.gid, message: thing(it.code, unit) + ' は、' + groupName(at.gid) + ' に貸出中です。' };
      }
      // (a thing of the group's 申請済みの備品, handed over at its place, counts as that)
      var left = own(c.alloc, o.gid) && own(c.alloc[o.gid], it.code) && c.alloc[o.gid][it.code].loc === o.loc ? c.alloc[o.gid][it.code].left : 0;
      var how = o.alloc || left >= q ? 'alloc' : o.how || 'man';
      var short = it.track === 'count' && (c.stock[it.code][o.loc] || 0) - q < 0;
      var words = thing(it.code, unit, it.track === 'unit' ? null : q) + ' を ' + groupName(o.gid) + ' に貸しました';
      return record(o.gid, one(U.rid('e', 12), makeEvent('o', it.code, unit, q, o.loc, how)), '貸出 ' + thing(it.code, unit, it.track === 'unit' ? null : q), 'o').then(function (res) {
        res.words = words + (res.sent ? '。' : '（未送信）。') + (short ? '在庫が 0 です。数が合っているか確認してください。' : '');
        res.short = short;
        return res;
      });
    } catch (e) { return Promise.reject(e && e.outcome ? e : fail('failed', K.MSG_FAIL)); }
  }
  function takeBack(o) {
    try {
      var it = needItem(o.code), c = calc();
      if (!O.can('mv:in')) throw fail('denied', '返却を記録する権限がありません。');
      if (!o.loc || !O.data.loc(o.loc)) throw fail('invalid', 'この端末の場所を選んでください。');
      var unit = '', q = o.q, gid = o.gid;
      if (it.track === 'unit') {
        unit = String(o.unit || ''); q = 1;
        if (!unitOk(it, unit)) throw fail('invalid', it.name + ' の番号は 01〜' + unitNo(it, it.units) + ' です。');
        var at = c.unitAt[it.code][unit];
        if (!at || !at.gid) throw fail('invalid', thing(it.code, unit) + ' は、貸出の記録がありません。');
        gid = at.gid;
      } else {
        if (!gid || !O.auth.group(gid)) throw fail('invalid', '団体を選んでください。');
        if (!int(q) || q < 1) throw fail('invalid', '数を 1 以上で入れてください。');
        var has = own(c.hold, gid) && own(c.hold[gid], it.code) ? c.hold[gid][it.code].q : 0;
        if (has <= 0) throw fail('invalid', groupName(gid) + ' は、' + it.name + ' を借りていません。');
        if (q > has) throw fail('invalid', groupName(gid) + ' が借りている ' + it.name + ' は ' + has + ' です。');
      }
      var words = thing(it.code, unit, it.track === 'unit' ? null : q) + ' を ' + groupName(gid) + ' から返却にしました';
      return record(gid, one(U.rid('e', 12), makeEvent('i', it.code, unit, q, o.loc, o.how || 'man')), '返却 ' + thing(it.code, unit, it.track === 'unit' ? null : q), 'i').then(function (res) {
        res.words = words + (res.sent ? '。' : '（未送信）。');
        res.gid = gid;
        return res;
      });
    } catch (e) { return Promise.reject(e && e.outcome ? e : fail('failed', K.MSG_FAIL)); }
  }
  // 付け替える: back from the group that has it and out to another, in one moment
  function moveUnit(o) {
    return takeBack({ code: o.code, unit: o.unit, loc: o.loc, how: o.how }).then(function (res) {
      if (!res.sent) throw fail('failed', '返却の記録が未送信です。送信してから、もう一度貸してください。');
      return lendOut(o);
    });
  }
  function voidEvent(e, why) {
    if (!e || e.x) return Promise.reject(fail('invalid', 'この記録は、もう取り消されています。'));
    if (!O.can('mv:void', undefined, { by: e.b, at: e.a })) return Promise.reject(fail('denied', '取り消せるのは、自分の記録の10分以内だけです。備品の担当か本部に伝えてください。'));
    var patch = { ev: one(e.eid, { x: { a: O.clock.now(), b: who(), why: str(why || '', 60) } }) };
    return S.update('opmv/' + e.doc, patch).then(function () { seeWrite('opmv', e.doc, { v: 1, ev: {} }, patch); return { ok: true }; });
  }
  // 申請済みの備品 handed over at this place: map { <CODE>: n }
  function giveAlloc(gid, loc, map) {
    var c = calc(), evs = {}, words = [], k;
    var mine = c.alloc[gid] || {};
    for (k in map) if (own(map, k) && map[k] > 0) {
      var a = own(mine, k) ? mine[k] : null, it = own(c.itemBy, k) ? c.itemBy[k] : null;
      if (!a || !it || a.loc !== loc) return Promise.reject(fail('invalid', itemName(k) + ' は、この場所で渡す申請済みの備品ではありません。'));
      if (it.track === 'unit') return Promise.reject(fail('invalid', it.name + ' は番号つきです。QR を読むか、番号を入れて記録してください。'));
      if (!int(map[k]) || map[k] > a.left) return Promise.reject(fail('invalid', it.name + ' の残りは ' + a.left + ' です。'));
      var p = featProblem(it);
      if (p) return Promise.reject(fail('denied', p));
      evs[U.rid('e', 12)] = makeEvent('o', k, '', map[k], loc, 'alloc');
      words.push(it.name + ' ' + map[k]);
    }
    if (!words.length) return Promise.reject(fail('invalid', '渡す数を入れてください。'));
    return record(gid, evs, '貸出（申請済み） ' + words.join('、'), 'o').then(function (res) { res.words = groupName(gid) + ' に申請済みの備品を渡しました: ' + words.join('、') + (res.sent ? '。' : '（未送信）。'); return res; });
  }

  /* ---------------------------------------------------------------- writing: the stock (備品の担当) */
  function adjWrite(body) {
    var id = nextDoc('opadj', 'main'), base = { v: 1, ev: {} }, patch = { ev: one(U.rid('j', 12), body) };
    return S.update('opadj/' + id, patch, { create: base }).then(function () { seeWrite('opadj', id, base, patch); return { ok: true }; });
  }
  function countItem(code) {
    var c = calc(), it = own(c.itemBy, code) ? c.itemBy[code] : null;
    if (!it) throw fail('invalid', '品目を選んでください。');
    if (it.track !== 'count') throw fail('invalid', it.name + ' は番号つきです。数ではなく、番号ごとの貸出・返却で管理します。');
    return it;
  }
  function adjust(code, loc, q, why) {
    try {
      var it = countItem(code);
      if (!O.can('stock:adj')) throw fail('denied', '在庫を調整できるのは、備品の担当と本部総務です。');
      if (!O.data.loc(loc)) throw fail('invalid', '場所を選んでください。');
      if (!int(q) || q === 0 || Math.abs(q) > 9999) throw fail('invalid', '数を入れてください。');
      if (!str(why, 60)) throw fail('invalid', '理由を選んでください。');
      var body = { i: it.code, l: loc, q: q, why: str(why, 60), a: O.clock.now(), b: who() };
      if (O.clock.sim()) body.sim = 1;
      return adjWrite(body);
    } catch (e) { return Promise.reject(e && e.outcome ? e : fail('failed', K.MSG_FAIL)); }
  }
  function move(code, from, to, q, why) {
    try {
      var it = countItem(code), c = calc();
      if (!O.can('stock:move')) throw fail('denied', '拠点の間で移せるのは、備品の担当と本部総務です。');
      if (!O.data.loc(from) || !O.data.loc(to) || from === to) throw fail('invalid', '移す元と先に、別の場所を選んでください。');
      if (!int(q) || q < 1 || q > 9999) throw fail('invalid', '数を 1 以上で入れてください。');
      if ((c.stock[it.code][from] || 0) < q) throw fail('invalid', locName(from) + ' の ' + it.name + ' は ' + (c.stock[it.code][from] || 0) + ' です。');
      var body = { i: it.code, l: from, to: to, q: q, why: str(why || '移動', 60), a: O.clock.now(), b: who() };
      if (O.clock.sim()) body.sim = 1;
      return adjWrite(body);
    } catch (e) { return Promise.reject(e && e.outcome ? e : fail('failed', K.MSG_FAIL)); }
  }
  function voidAdj(a) {
    if (!a || a.x) return Promise.reject(fail('invalid', 'この記録は、もう取り消されています。'));
    var patch = { ev: one(a.eid, { x: { a: O.clock.now(), b: who(), why: '' } }) };
    return S.update('opadj/' + a.doc, patch).then(function () { seeWrite('opadj', a.doc, { v: 1, ev: {} }, patch); return { ok: true }; });
  }

  /* ---------------------------------------------------------------- writing: 追加申請 */
  // the words of what is wrong with a claim's items, or ''
  function reqProblem(items, c) {
    var n = 0, k;
    if (!isObj(items)) return '申請する物を選んでください。';
    for (k in items) if (own(items, k)) {
      var it = own(c.itemBy, k) ? c.itemBy[k] : null;
      if (!it || it.off || !it.req) return (it ? it.name : k) + ' は、追加の申請ができません。';
      if (!int(items[k]) || items[k] < 1) return it.name + ' の数を確かめてください。';
      if (it.max && items[k] > it.max) return it.name + ' は、1回の申請で ' + it.max + ' までです。';
      n += 1;
    }
    return n ? (n > 20 ? '1回の申請は 20 品目までです。' : '') : '申請する物を選んでください。';
  }
  function openReqs(c, gid) { return c.reqs.filter(function (r) { return r.gid === gid && r.state === 'wait'; }).length; }
  function windowWords() {
    var w = O.cfg().win, d = O.cfg().days, out = [];
    ['d1', 'd2'].forEach(function (k) { if (w[k] && O.phase.feat('req', k)) out.push(O.phase.word(k) + '（' + O.clock.dayText(d[k]) + '）の ' + (+w[k].from.slice(0, 2)) + ':' + w[k].from.slice(3) + '〜' + (+w[k].to.slice(0, 2)) + ':' + w[k].to.slice(3)); });
    return out.length ? '追加の申請は、' + out.join(' と、') + ' に受け付けます。' : '追加の申請は、いまは受け付けていません。';
  }
  function request(gid, items, noteText) {
    var me = O.me(), c = calc();
    if (!me || !O.can('req:new:' + gid)) return Promise.reject(fail('denied', '追加の申請を出す権限がありません。'));
    var p = reqProblem(items, c);
    if (p) return Promise.reject(fail('invalid', p));
    if (me.kind === 'group' && !O.phase.window().open) return Promise.reject(fail('denied', '受付時間の外です。' + windowWords()));
    if (me.kind === 'group' && openReqs(c, gid) >= LIMITS.openReqs) return Promise.reject(fail('denied', '答えを待っている申請が ' + LIMITS.openReqs + '件あります。答えが出てから、申請してください。'));
    var rid = U.rid('r', 12), body = { at: O.clock.now(), items: U.clone(items), note: str(noteText || '', 100), cx: 0, by: me.kind === 'group' ? 'g' : who() };
    if (O.clock.sim()) body.sim = 1;
    var patch = { q: one(rid, body) }, base = { v: 1, q: {} };
    return S.update('opreq/' + gid, patch, me.kind === 'group' ? undefined : { create: base }).then(function () { seeWrite('opreq', gid, base, patch); return { ok: true, rid: rid }; });
  }
  function cancelRequest(r) {
    if (!r || r.state !== 'wait') return Promise.reject(fail('invalid', '答えが出た後は、取り下げられません。本部に伝えてください。'));
    if (!O.can('req:cancel:' + r.gid)) return Promise.reject(fail('denied', '申請を取り下げる権限がありません。'));
    var patch = { q: one(r.rid, { cx: O.clock.now() }) };
    return S.update('opreq/' + r.gid, patch).then(function () { seeWrite('opreq', r.gid, { v: 1, q: {} }, patch); return { ok: true }; });
  }
  // o: { st: 'ok' | 'ng', items: { <CODE>: n }, loc, msg, force }
  function answer(r, o) {
    var c = calc(), k, items = {}, any = 0, full = true;
    if (!O.can('req:answer')) return Promise.reject(fail('denied', '申請に答えられるのは、備品の担当と本部総務です。'));
    if (!r || !/^(?:wait|ok|rdy|ng)$/.test(r.state)) return Promise.reject(fail('invalid', 'この申請には、もう答えられません（取り下げ・受け渡しの後です）。'));
    if (o.st !== 'ng') {
      for (k in r.items) if (own(r.items, k)) {
        var q = own(o.items || {}, k) ? o.items[k] : 0;
        if (!int(q) || q < 0 || q > r.items[k]) return Promise.reject(fail('invalid', itemName(k) + ' は 0〜' + r.items[k] + ' で入れてください。'));
        items[k] = q; any += q;
        if (q !== r.items[k]) full = false;
      }
      if (!any) return Promise.reject(fail('invalid', '承認する数がすべて 0 です。渡せない時は「お断り」を選んでください。'));
      if (!o.loc || !O.data.loc(o.loc)) return Promise.reject(fail('invalid', '受け取る場所を選んでください。'));
      if (!(o.force && O.me() && O.me().soumu)) for (k in items) if (own(items, k) && items[k] > 0) {
        // (what this claim already keeps at that place is its own)
        var mine = r.ans && (r.state === 'ok' || r.state === 'rdy') && r.ans.loc === o.loc ? (r.ans.items[k] || 0) : 0, free = freeOf(c, k, o.loc) + mine;
        if (free < items[k]) return Promise.reject({ outcome: 'short', code: 'lend', message: '在庫が足りません（' + locName(o.loc) + ' の ' + itemName(k) + ' 残り ' + Math.max(0, free) + '）。' });
      }
    } else for (k in r.items) if (own(r.items, k)) items[k] = 0;
    var body = { st: o.st === 'ng' ? 'ng' : full ? 'ok' : 'part', items: items, loc: o.st === 'ng' ? '' : o.loc, msg: str(o.msg || '', 100), by: who(), at: O.clock.now() };
    // (an answer that changes after 用意できました is to be made ready again)
    if (r.ans && r.ans.rdy) body.rdy = null;
    var patch = { a: one(r.rid, body) }, base = { v: 1, a: {} };
    return S.update('opans/' + r.gid, patch, { create: base }).then(function () { seeWrite('opans', r.gid, base, patch); return { ok: true, st: body.st }; });
  }
  function stamp(r, key) {
    var patch = { a: one(r.rid, one(key, { by: who(), at: O.clock.now() })) };
    return S.update('opans/' + r.gid, patch).then(function () { seeWrite('opans', r.gid, { v: 1, a: {} }, patch); return { ok: true }; });
  }
  function markReady(r) {
    if (!r || r.state !== 'ok') return Promise.reject(fail('invalid', 'この申請は、用意の待ちではありません。'));
    if (!O.can('req:ready')) return Promise.reject(fail('denied', '記録する権限がありません。'));
    return stamp(r, 'rdy');
  }
  // 渡した: the things go into the group's ledger, then the answer is marked done (two writes; 'half' between them)
  function handOver(r) {
    var c = calc(), evs = {}, k;
    if (!r || !/^(?:ok|rdy|half)$/.test(r.state)) return Promise.reject(fail('invalid', 'この申請は、受け渡しの待ちではありません。'));
    if (!O.can('req:hand')) return Promise.reject(fail('denied', '記録する権限がありません。'));
    if (r.state === 'half') return stamp(r, 'done');
    for (k in r.ans.items) if (own(r.ans.items, k) && own(c.itemBy, k)) evs['q' + r.rid.slice(1) + '-' + k.toLowerCase()] = makeEvent('o', k, '', r.ans.items[k], r.ans.loc, 'req', { r: r.rid });
    var words = groupName(r.gid) + ' に追加申請の備品を渡しました: ' + itemsText(r.ans.items) + '。';
    return writeLedger(r.gid, evs).then(function () {
      note({ id: Object.keys(evs)[0], gid: r.gid, eids: Object.keys(evs), words: '貸出（追加申請） ' + itemsText(r.ans.items), t: 'o', a: O.clock.now(), state: 'ok' });
      return stamp(r, 'done');
    }).then(function () { return { ok: true, words: words }; });
  }

  /* ---------------------------------------------------------------- the checks of the store's writes */
  // (asked after the table of ops-auth.js, which already knows who may write the collection at all)
  function near(t) { return typeof t === 'number' && isFinite(t) && Math.abs(t - O.clock.now()) <= LIMITS.nearMs; }
  function onlyKeys(o, allowed) { for (var k in o) if (own(o, k) && allowed.indexOf(k) < 0) return false; return true; }
  function addOnly(w, field, soumuToo) {
    // an update that touches nothing but the named map of events
    if (w.kind !== 'update' || !isObj(w.patch)) return false;
    return onlyKeys(w.patch, [field]) && isObj(w.patch[field]);
  }
  function ruleMv(w, me) {
    if (w.kind !== 'update') return !!me && me.soumu === true;
    if (!addOnly(w, 'ev')) return false;
    if (!/^[a-z0-9-]{2,12}(?:_[0-9]{1,3})?$/.test(w.id)) return false;
    var old = isObj(w.before) && isObj(w.before.ev) ? w.before.ev : {}, today = O.phase.today(), k;
    for (k in w.patch.ev) if (own(w.patch.ev, k)) {
      var p = w.patch.ev[k], was = own(old, k) ? old[k] : null;
      if (!isObj(p)) return false;
      if (was) {
        if (U.contains(was, p)) continue;
        // a record that is there takes a 取り消し only
        if (!onlyKeys(p, ['x']) || !isObj(p.x) || was.x) return 'この記録は、もう記録されているか、取り消されています。';
        if (p.x.b !== who(me) || !near(p.x.a)) return false;
        if (!O.can('mv:void', me, { by: was.b, at: was.a })) return '取り消せるのは、自分の記録の10分以内だけです。備品の担当か本部に伝えてください。';
        continue;
      }
      if (w.before === undefined && onlyKeys(p, ['x'])) continue;   // (not seen yet: asked again just before it is written)
      var e = readEvent(k, p);
      if (!e || e.x || !onlyKeys(p, ['t', 'i', 'u', 'q', 'l', 'd', 'a', 'n', 'b', 's', 'r', 'sim']) || (own(p, 'n') && !e.n)) return false;
      if (e.b !== who(me)) return false;
      if (e.a > O.clock.now() + LIMITS.nearMs || e.d !== O.clock.ymd(e.a)) return false;
      if (!me.soumu && e.d !== today) return '日付が変わったため、この記録は送れません。本部に伝えてください。';
      if (!O.can(e.t === 'o' ? 'mv:out' : 'mv:in', me)) return false;
    }
    return true;
  }
  function ruleAdj(w, me) {
    if (w.kind !== 'update') return !!me && me.soumu === true;
    if (!addOnly(w, 'ev')) return false;
    var old = isObj(w.before) && isObj(w.before.ev) ? w.before.ev : {}, k;
    for (k in w.patch.ev) if (own(w.patch.ev, k)) {
      var p = w.patch.ev[k], was = own(old, k) ? old[k] : null;
      if (!isObj(p)) return false;
      if (was) {
        if (U.contains(was, p)) continue;
        if (!onlyKeys(p, ['x']) || !isObj(p.x) || was.x || p.x.b !== who(me) || !near(p.x.a)) return false;
        continue;
      }
      if (w.before === undefined && onlyKeys(p, ['x'])) continue;
      var a = readAdj(k, p);
      if (!a || a.x || a.b !== who(me) || !near(a.a) || !onlyKeys(p, ['i', 'l', 'to', 'q', 'why', 'a', 'b', 'sim'])) return false;
    }
    return true;
  }
  function ruleReq(w, me) {
    if (me && me.soumu) return true;
    if (!addOnly(w, 'q')) return false;
    var c = calc(), old = isObj(w.before) && isObj(w.before.q) ? w.before.q : {}, ans = readAns(hub.docs.opans[w.id]), k, x, open = 0;
    for (x in old) if (own(old, x) && isObj(old[x]) && !old[x].cx && !own(ans, x)) open += 1;
    for (k in w.patch.q) if (own(w.patch.q, k)) {
      var p = w.patch.q[k], was = own(old, k) ? old[k] : null;
      if (!isObj(p)) return false;
      if (was) {
        if (U.contains(was, p)) continue;
        // a claim that is there takes a 取り下げ only, before it is answered
        if (!onlyKeys(p, ['cx']) || !near(p.cx) || was.cx) return false;
        if (own(ans, k)) return '答えが出た後は、取り下げられません。本部に伝えてください。';
        continue;
      }
      if (w.before === undefined && onlyKeys(p, ['cx'])) continue;
      if (!RID.test(k) || !onlyKeys(p, ['at', 'items', 'note', 'cx', 'by', 'sim']) || p.by !== 'g' || p.cx !== 0 || !near(p.at) || (p.note != null && (typeof p.note !== 'string' || p.note.length > 100))) return false;
      if (!O.phase.window().open) return '受付時間の外です。' + windowWords();
      var prob = reqProblem(p.items, c);
      if (prob) return prob;
      open += 1;
      if (open > LIMITS.openReqs) return '答えを待っている申請が ' + LIMITS.openReqs + '件あります。答えが出てから、申請してください。';
    }
    return true;
  }
  function ruleAns(w, me) {
    if (w.kind !== 'update') return !!me && me.soumu === true;
    if (!addOnly(w, 'a')) return false;
    var old = isObj(w.before) && isObj(w.before.a) ? w.before.a : {}, k;
    for (k in w.patch.a) if (own(w.patch.a, k)) {
      var p = w.patch.a[k], was = own(old, k) ? old[k] : null;
      if (!RID.test(k) || !isObj(p) || !onlyKeys(p, ['st', 'items', 'loc', 'msg', 'by', 'at', 'rdy', 'done'])) return false;
      if (was && U.contains(was, p)) continue;
      if (own(p, 'st') || own(p, 'items') || own(p, 'loc') || own(p, 'msg') || own(p, 'by') || own(p, 'at')) {
        if (!O.can('req:answer', me)) return '申請に答えられるのは、備品の担当と本部総務です。';
        if (!/^(?:ok|part|ng)$/.test(String(p.st)) || p.by !== who(me) || !near(p.at) || !isObj(p.items)) return false;
        if (was && isObj(was.done)) return 'この申請は、もう受け渡しが済んでいます。';
      }
      var marks = ['rdy', 'done'], i;
      for (i = 0; i < marks.length; i++) if (own(p, marks[i])) {
        if (p[marks[i]] === null && marks[i] === 'rdy' && own(p, 'st')) continue;
        if (!isObj(p[marks[i]]) || p[marks[i]].by !== who(me) || !near(p[marks[i]].at) || !O.can(marks[i] === 'rdy' ? 'req:ready' : 'req:hand', me)) return false;
        if (w.before !== undefined && (!was || !/^(?:ok|part)$/.test(String(was.st)))) return 'この申請は、まだ承認されていません。';
        // (用意できました once more on a claim that has it changes nothing that matters; the rest of the write is still asked)
        if (was && isObj(was[marks[i]]) && marks[i] === 'done') return 'この受け渡しは、もう記録されています。';
      }
    }
    return true;
  }
  function ruleItem(w, me) {
    if (w.kind === 'remove') return !!me && me.soumu === true;
    if (w.kind === 'update' && w.before === undefined) return true;   // (not seen yet: asked again just before it is written)
    return !!w.after && typeof w.after.code === 'string' && w.after.code.toLowerCase() === w.id && CODE.test(w.after.code) ? true : '品目のコードを確かめてください。';
  }
  function ruleAlloc(w, me) {
    if (w.kind === 'remove') return !!me && me.soumu === true;
    if (w.kind === 'update' && w.before === undefined) return true;
    return !!w.after && isObj(w.after.it);
  }

  /* ---------------------------------------------------------------- pieces the screens share */
  // － n ＋ : a count with two large buttons; get() is a whole number within min and max
  function stepper(o) {
    var id = K.nid('n'), min = o.min == null ? 0 : o.min, max = o.max == null ? 999 : o.max;
    var input = el('input', { id: id, class: 'adm-input ops-lend-num', type: 'text', inputmode: 'numeric', autocomplete: 'off', value: String(o.value == null ? min : o.value) });
    function val() { var v = parseInt(U.nfkc(input.value).replace(/[^0-9-]/g, ''), 10); return isNaN(v) ? min : Math.max(min, Math.min(max, v)); }
    function put(v) { input.value = String(Math.max(min, Math.min(max, v))); if (o.onChange) o.onChange(val()); }
    var less = el('button', { type: 'button', class: 'btn ops-lend-pm', 'aria-label': o.label + ' を1つ減らす', text: '－' }), more = el('button', { type: 'button', class: 'btn ops-lend-pm', 'aria-label': o.label + ' を1つ増やす', text: '＋' });
    less.addEventListener('click', function () { put(val() - 1); });
    more.addEventListener('click', function () { put(val() + 1); });
    input.addEventListener('change', function () { put(val()); });
    var node = el('div', { class: 'adm-field ops-lend-stepf' }, [
      el('label', { class: o.quiet ? 'adm-label ops-lend-vh' : 'adm-label', for: id, text: o.label }),
      el('div', { class: 'ops-lend-step' }, [less, input, more]),
      o.hint ? el('p', { class: 'adm-hint', text: o.hint }) : null
    ]);
    return { node: node, input: input, get: val, set: function (v) { input.value = String(Math.max(min, Math.min(max, v))); }, limit: function (lo, hi) { min = lo; max = hi; input.value = String(val()); } };
  }
  function groupOptions(none) {
    var list = O.auth.groups().filter(function (g) { return !g.off; }).sort(function (a, b) { var ka = (a.kind === 'class' ? '0' : '1') + a.code, kb = (b.kind === 'class' ? '0' : '1') + b.code; return ka < kb ? -1 : ka > kb ? 1 : 0; });
    return (none ? [{ value: '', label: none }] : []).concat(list.map(function (g) { return { value: g.gid, label: g.name + '（' + g.code + '）' }; }));
  }
  function locOptions(none, kind) {
    var ls = O.data.locs();
    return (none ? [{ value: '', label: none }] : []).concat(ls.map(function (l) { return { value: l.id, label: l.name + (kind ? '' : '（' + (l.kinds.indexOf('tool') >= 0 ? '工具' : '備品') + '）') }; }));
  }
  function itemOptions(none, filter) {
    return (none ? [{ value: '', label: none }] : []).concat(calc().items.filter(function (it) { return !it.off && (!filter || filter(it)); }).map(function (it) { return { value: it.code, label: it.name + '（' + it.code + '・' + KIND_WORD[it.kind] + '）' }; }));
  }
  // the parts of a screen that follow the records: built again only when what they show changed. The status line of a
  // part is one node for as long as the screen lives, so the words of the last write stay when its list is drawn again
  function parts() {
    var sig = {}, msgs = {};
    function msg(key) { return msgs[key] || (msgs[key] = K.msgBox()); }
    return {
      msg: msg,
      reset: function (key) { delete sig[key]; },
      draw: function (box, key, signature, build) {
        var s = JSON.stringify(signature);
        if (sig[key] === s) return false;
        sig[key] = s;
        K.clear(box);
        build(box, msg(key));
        box.appendChild(msg(key));
        return true;
      }
    };
  }
  // a screen of the part: loaded when first opened, built once the records have come, drawn again when they change
  var screens = {};
  function lazy(file, name) {
    return function (host, ctx) {
      var handle = null, gone = false, release = use(function () { if (handle && handle.data) { try { handle.data(); } catch (e) { K.report(e); } } });
      host.appendChild(el('p', { class: 'ops-lend-wait', text: '読み込み中…' }));
      O.load(file).then(function () {
        if (gone) return;
        K.clear(host);
        handle = screens[name](host, ctx) || null;
      }, function (e) {
        if (gone) return;
        K.clear(host);
        host.appendChild(K.note((e && e.message) || 'この画面を読み込めませんでした。ページを開き直してください。', 'err'));
      });
      return {
        refresh: function (why) { if (why === 'tick' || why === 'cfg' || why === 'clock') hub.calc = null; if (handle && handle.refresh) handle.refresh(why); },
        unmount: function () { gone = true; release(); if (handle && handle.unmount) { try { handle.unmount(); } catch (e) { K.report(e); } } }
      };
    };
  }
  // 設定 → 備品: the tool of 在庫 → 品目 once more (the item master and its three CSV tables), where the person who sets the
  // system up looks for it, beside the other tables. The same code (ops-lend-admin.js), nothing of its own.
  function setupItems(host, ctx) {
    var inner = null, gone = false;
    function draw() { if (!gone && inner && inner.draw && ready()) { try { inner.draw(); } catch (e) { K.report(e); } } }
    var release = use(draw);
    host.appendChild(el('p', { class: 'ops-lend-wait', text: '読み込み中…' }));
    O.load('ops-lend-admin.js').then(function () {
      if (gone) return;
      K.clear(host);
      host.appendChild(K.note('品目と、備品マスタ・拠点在庫・申請済みの備品の CSV です（「在庫」の「品目」と同じ画面）。QR ラベルは、「在庫」の「QR ラベル」で作れます。'));
      var box = el('div', { class: 'ops-lend-stock' });
      host.appendChild(box);
      inner = O.lend.admin.items(box, ctx) || null;
      draw();
    }, function (e) {
      if (gone) return;
      K.clear(host);
      host.appendChild(K.note((e && e.message) || 'この画面を読み込めませんでした。ページを開き直してください。', 'err'));
    });
    return { unmount: function () { gone = true; release(); } };
  }
  O.loadCss('ops-lend.css').then(null, U.noop);
  O.on('cfg', function () { if (hub.offs.length) touch(); });

  var L = {
    LIMITS: LIMITS, KIND_WORD: KIND_WORD, CODE: CODE, UNIT: UNIT, COLS: COLS,
    read: { item: readItem, event: readEvent, adj: readAdj, alloc: readAlloc, reqs: readReqs, ans: readAns },
    compute: compute, freeOf: freeOf, availWord: availWord, homeLoc: homeLoc, unitNo: unitNo, unitOk: unitOk,
    use: use, ready: ready, calc: calc, docs: function () { return hub.docs; }, error: function () { return hub.err; }, scope: function () { return hub.scope; },
    live: function () { for (var i = 0; i < COLS.length; i++) if (hub.got[COLS[i]] && hub.live[COLS[i]] === false) return false; return S.health() === 'live'; },
    loadWide: loadWide, wide: function () { return hub.wide; }, touch: touch, seeWrite: seeWrite,
    who: who, locName: locName, groupName: groupName, itemName: itemName, thing: thing, itemsText: itemsText, holding: holding, dayCount: dayCount, toolsOut: toolsOut, featProblem: featProblem, reqState: reqState,
    lendOut: lendOut, takeBack: takeBack, moveUnit: moveUnit, voidEvent: voidEvent, giveAlloc: giveAlloc, record: record,
    queue: function () { return queue.slice(); }, resend: resend, log: function () { return log.slice(); },
    adjust: adjust, move: move, voidAdj: voidAdj,
    reqProblem: reqProblem, windowWords: windowWords, request: request, cancelRequest: cancelRequest, answer: answer, markReady: markReady, handOver: handOver,
    ui: { stepper: stepper, groupOptions: groupOptions, locOptions: locOptions, itemOptions: itemOptions, parts: parts },
    screens: screens, fail: fail, one: one
  };
  O.lend = L;

  O.register({
    id: 'lend', title: '貸出', needs: [3, 5],
    collections: COLS,
    views: [
      { id: 'scan', feat: ['tool', 'equip'], title: '貸出・返却', mount: lazy('ops-lend-scan.js', 'scan') },
      { id: 'stock', feat: ['tool', 'equip'], title: '在庫', mount: lazy('ops-lend-stock.js', 'stock') },
      { id: 'req', feat: ['equip', 'req'], title: '備品の申請', mount: lazy('ops-lend-req.js', 'req') }
    ],
    rules: { opmv: ruleMv, opadj: ruleAdj, opreq: ruleReq, opans: ruleAns, opitem: ruleItem, opalloc: ruleAlloc },
    setup: [{ id: 'items', title: '備品', mount: setupItems }],
    start: function () { loadQueue(); log = []; },
    stop: function () { hub.n = 0; hub.subs = []; closeHub(); log = []; queue = []; },
    api: L
  });
})();
