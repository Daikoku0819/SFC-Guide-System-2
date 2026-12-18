/* 文化祭ガイド Canvas 運営システム: 部品「作業」（要望 1・2・4: 作業の報告、その日の場所、鍵閉め）。 */
/*
  window.OPS.work (the same object is OPS.mod('work').api). This file is the centre of the part and is always loaded:
  how the records are read, what is worked out from them, every write, the checks of the store's writes, the
  registration. The screens are in a file of their own, loaded after the login (OPS.load):
    ops-work-ui.js   #work  企画団体: 作業開始・終了の報告、開始の後にその日の教室と廊下を地図で、鍵閉めの進み、借りている物
                            委員・総務: 団体ごとの、その日の状態の一覧（未開始・作業中・終了・鍵閉め待ち・鍵閉め済み、工具の有無）、
                            本部総務の代理・訂正、地図、書き出し
                     #lock  鍵閉め: 教室別・団体別・地図。終了報告あり → 向かいます → 鍵を閉めました（だれが・いつ）、開け直し、担当の変更
                     設定 → 割り当て: 教室割当と廊下・区画の CSV、今の割り当ての一覧
    ops-work.css     the looks of them
    ops-map.js       the map (OPS.map; its own file, used by every part that shows a place)

  THE RECORDS (design §4.2)
    opasg/<gid>   { v, r: { <rid>: { from, to, dow: [0-6] | null, spots: ['p:r207', 'z:k2f-207'], time: { s, e }, lock, none, note, at, by } } }
                  本部総務が書く。その日に当てはまる行のうち、日付の幅がいちばん狭い行（同じ幅なら at が新しい行）。none = その日は作業なし
    opwork/<gid>  { v, d: { <ymd>: { s: { at, x }, e: { at, x } } } }        the group's own claim (団体が書く). x: when it was taken back (0: valid)
    opwfix/<gid>  { v, d: { <ymd>: { s | e: { at, x, by, why, m } } } }      代理・訂正 (本部総務). m: when this was written
                  what counts, for s and for e: whichever of the two was changed last (group: x or at; 本部総務: m)
    oplock/<ymd>  { v, r: { <place id>: { go: { by, at, x, as }, lk: { by, at }, re: { by, at, why } } } }   委員が書く（事実）
                  go: 向かいます (x: taken back; as: who gave the room to that person), lk: 鍵を閉めました, re: 開け直し.
                  Nothing is deleted: 鍵閉め済み = lk.at is later than re.at; 向かっています = go is valid, later than re.at, and not 鍵閉め済み
  A name of a person is in none of them (by is an id).

  WHAT IS WORKED OUT (§4.6; nothing of it is stored)
    OPS.work.asgOf(gid, ymd)      { has, none, any, spots, rooms (the place ids to lock), time, note, at }
    OPS.work.dayOf(gid, ymd)      { s, e ({ at, src: 'g'|'f', by, why } or null), state: 'none' | 'on' | 'done', bad, future }
    OPS.work.rooms(ymd)           [{ id, spot, name, users: [{ gid, state, s, e }], started, done, state: 'before' | 'on' | 'wait' |
                                     'going' | 'locked', since, go, goOk, lk, lkOk, re, reopened }]   the rooms to lock that day
    OPS.work.room(ymd, placeId), lockedRooms(gid, ymd), board(ymd) (every group of the day, for the list), unread(ymd)
    OPS.work.tools(gid, ymd)      { known, tools, words, equip, equipWords, out, back }   「工具の有無」: from the 貸出 part
                                  (OPS.lend) when it is there, else read here from the ledger (opmv, opitem)
    OPS.work.toolsOut()           { <gid>: n } for every group that has a tool now
  FOLLOWING THE STORE
    OPS.work.use(fn) -> off()     while a screen is open: fn() after every change (never inside the store's callback)
    OPS.work.viewDay(ymd) -> off()  one more day's oplock (日付を変えて見る)
    OPS.work.ready(), live()      the first answers have come / they are the store's own answers (not an earlier copy)
  WRITING (every one a Promise; a refusal is { outcome, code, message })
    start(gid), cancelStart(gid), end(gid), resume(gid)             the group, for today
    fix(gid, ymd, 's'|'e', { at } | { cancel: true }, why)          本部総務: 代理・訂正 (opwfix)
    go(ymd, pid), ungo(ymd, pid), lock(ymd, pid), reopen(ymd, pid, why), assign(ymd, pid, sid)

  THE CHECKS OF THE STORE'S WRITES (rules below; asked after the table of ops-auth.js, before a write is sent and again
  just before it is written with the document read again)
    opwork  a group: update only, only d.<today>.s and .e, only at, x (and sim); the times are now (within 5 minutes) or
            what was there; 開始 only when not started, 終了 only while working, 開始の取り消し within 10 minutes,
            再開 only while no room of the group is 鍵閉め済み (「鍵を閉めた後です。本部に連絡してください。」)
    opwfix  本部総務 (the table): the shape of a mark, the day inside the period, the time on that day and not ahead
    oplock  一般セクション and 本部総務 (the table): only r.<a place>.go / lk / re; 向かいます is refused when someone else is
            on the way (「委員22 が向かっています。」), 鍵を閉めました when the room is 鍵閉め済み or another person is on the way,
            開け直し and 担当を変える by 本部総務 only; another day than today by 本部総務 only
  As everywhere in this system these checks are the page's own (design §4.4): the store itself only knows 投稿者 and 管理者.
*/
(function () {
  'use strict';
  var O = window.OPS;
  if (!O || O.mod('work')) return;
  var K = O.kit, S = O.store, A = O.auth, U = O.util, C = O.clock, el = K.el, isObj = U.isObj, own = U.own;

  var NEAR = 5 * 60000, UNDO = 10 * 60000, DAY = 86400000;
  var SPOT = /^[pfz]:[A-Za-z0-9_-]{1,40}$/, PID = /^[A-Za-z0-9_-]{1,40}$/, GID = /^[a-z0-9-]{2,12}$/;
  var REOPEN_WHY = ['忘れ物', '作業の再開', '間違い'];
  var FIX_WHY = ['代理で記録', '報告忘れ', '時刻の間違い', '間違えて報告'];
  var MSG_LOCKED = '鍵を閉めた後です。本部に連絡してください。';
  var MSG_CLOCK = 'この端末の時計が合っていないため、記録できません。時計を合わせてから、もう一度お試しください。';
  var MSG_NO = 'この操作はできません。';

  function num(v) { return typeof v === 'number' && isFinite(v); }
  function fail(message, code) { return { outcome: 'denied', code: code || 'work', message: message }; }
  function who(me) { me = me === undefined ? O.me() : me; return me ? (me.sid || me.id) : ''; }
  function simFlag() { return C.sim() ? 1 : 0; }
  var CFG = O.cfg();
  O.on('cfg', function (c) { CFG = c || O.cfg(); changed(); });

  /* ---------------------------------------------------------------- reading: the rooms of a group (opasg) */
  function readAsg(body) {
    var out = [];
    if (!isObj(body) || !isObj(body.r)) return out;
    Object.keys(body.r).sort().forEach(function (id) {
      var r = body.r[id];
      if (!isObj(r) || !C.ymdOk(r.from) || !C.ymdOk(r.to) || r.from > r.to) return;
      var dow = null;
      if (Array.isArray(r.dow)) {
        dow = r.dow.filter(function (d) { return num(d) && Math.floor(d) === d && d >= 0 && d <= 6; });
        if (!dow.length) dow = null;
      }
      var spots = [];
      (Array.isArray(r.spots) ? r.spots : []).forEach(function (s) { if (typeof s === 'string' && SPOT.test(s) && spots.indexOf(s) < 0 && spots.length < 12) spots.push(s); });
      var time = isObj(r.time) && C.hmOk(r.time.s) && C.hmOk(r.time.e) && r.time.s < r.time.e ? { s: r.time.s, e: r.time.e } : null;
      out.push({ id: id, from: r.from, to: r.to, dow: dow, spots: spots, time: time, lock: r.lock === true, none: r.none === true,
        note: typeof r.note === 'string' ? r.note.slice(0, 200) : '', at: num(r.at) ? r.at : 0 });
    });
    return out;
  }
  function span(r) { return Math.round((C.at(r.to) - C.at(r.from)) / DAY); }
  // the row of a day: of the rows that hold the day, the one with the narrowest range of dates (the same: the newer)
  function rowFor(rows, day) {
    var best = null, dw = C.dow(day);
    (rows || []).forEach(function (r) {
      if (day < r.from || day > r.to) return;
      if (r.dow && r.dow.indexOf(dw) < 0) return;
      if (!best || span(r) < span(best) || (span(r) === span(best) && r.at > best.at)) best = r;
    });
    return best;
  }
  // the places of a row that are locked after the work: rooms of the guide (p:), not the ones the settings leave out
  function lockRooms(r) {
    var out = [];
    if (!r || !r.lock || r.none) return out;
    r.spots.forEach(function (s) {
      var id = s.slice(2);
      if (s.charAt(0) === 'p' && CFG.nolock.indexOf(id) < 0 && O.data.place(id) && out.indexOf(id) < 0) out.push(id);
    });
    return out;
  }
  function asgFrom(rows, day) {
    var r = rowFor(rows, day);
    if (!r) return { has: false, none: false, any: !!(rows && rows.length), spots: [], rooms: [], time: null, note: '', at: 0, id: '' };
    return { has: !r.none, none: r.none, any: true, spots: r.none ? [] : r.spots.slice(), rooms: lockRooms(r), time: r.none ? null : r.time, note: r.note, at: r.at, id: r.id };
  }

  /* ---------------------------------------------------------------- reading: the reports (opwork, opwfix) */
  // one mark as a reader must read it (§4.4): the wrong kind, a time that is not of that day -> not used (bad);
  // a time more than 5 minutes ahead of this device's clock -> not used (future)
  function readMark(m, day, now, fix) {
    if (m == null) return { m: null, bad: 0, future: 0 };
    if (!isObj(m) || !num(m.at) || C.ymd(m.at) !== day || (m.x != null && !(num(m.x) && m.x >= 0))) return { m: null, bad: 1, future: 0 };
    var x = m.x || 0, t = fix && num(m.m) ? m.m : 0;
    if (m.at > now + NEAR || x > now + NEAR || t > now + NEAR) return { m: null, bad: 0, future: 1 };
    var out = { at: m.at, x: x, stamp: fix ? (t || x || m.at) : (x || m.at) };
    if (fix) { out.by = typeof m.by === 'string' ? m.by.slice(0, 40) : ''; out.why = typeof m.why === 'string' ? m.why.slice(0, 60) : ''; }
    return { m: out, bad: 0, future: 0 };
  }
  // what counts: whichever was changed last (the same moment: 本部総務's); taken back -> nothing
  function effective(g, f) {
    var pick = null, src = '';
    if (g && f) { if (f.stamp >= g.stamp) { pick = f; src = 'f'; } else { pick = g; src = 'g'; } }
    else if (f) { pick = f; src = 'f'; }
    else if (g) { pick = g; src = 'g'; }
    if (!pick || pick.x) return null;
    return { at: pick.at, src: src, by: src === 'f' ? pick.by : '', why: src === 'f' ? pick.why : '' };
  }
  function dayFrom(work, fix, gid, day, now) {
    var wd = isObj(work) && isObj(work.d) && own(work.d, day) ? work.d[day] : null;
    var fd = isObj(fix) && isObj(fix.d) && own(fix.d, day) ? fix.d[day] : null;
    var out = { gid: gid, day: day, s: null, e: null, eOld: null, state: 'none', bad: 0, future: 0, own: { s: null, e: null }, fx: { s: 0, e: 0 } };
    if (wd != null && !isObj(wd)) { out.bad += 1; wd = null; }
    if (fd != null && !isObj(fd)) { out.bad += 1; fd = null; }
    ['s', 'e'].forEach(function (k) {
      var g = readMark(wd ? wd[k] : null, day, now, false), f = readMark(fd ? fd[k] : null, day, now, true);
      out.bad += g.bad + f.bad;
      out.future += g.future + f.future;
      out.own[k] = g.m;
      out.fx[k] = f.m ? f.m.stamp : 0;
      out[k] = effective(g.m, f.m);
    });
    if (out.e && out.s && out.e.at < out.s.at) { out.eOld = out.e; out.e = null; }
    out.state = out.e ? 'done' : out.s ? 'on' : 'none';
    return out;
  }

  /* ---------------------------------------------------------------- reading: the locks (oplock) */
  function readLock(r) {
    var out = { go: null, lk: null, re: null, goOk: false, lkOk: false };
    if (!isObj(r)) return out;
    if (isObj(r.re) && num(r.re.at) && typeof r.re.by === 'string') out.re = { by: r.re.by.slice(0, 40), at: r.re.at, why: typeof r.re.why === 'string' ? r.re.why.slice(0, 40) : '' };
    if (isObj(r.lk) && num(r.lk.at) && typeof r.lk.by === 'string') out.lk = { by: r.lk.by.slice(0, 40), at: r.lk.at };
    if (isObj(r.go) && num(r.go.at) && typeof r.go.by === 'string') out.go = { by: r.go.by.slice(0, 40), at: r.go.at, x: num(r.go.x) && r.go.x > 0 ? r.go.x : 0, as: typeof r.go.as === 'string' ? r.go.as.slice(0, 40) : '' };
    var reAt = out.re ? out.re.at : 0;
    out.lkOk = !!out.lk && out.lk.at > reAt;
    out.goOk = !!out.go && !out.go.x && out.go.at > reAt && !out.lkOk;
    return out;
  }
  function lockIn(doc, pid) { return readLock(isObj(doc) && isObj(doc.r) && own(doc.r, pid) ? doc.r[pid] : null); }

  /* ---------------------------------------------------------------- what this page knows (followed while someone is in) */
  var D = null, offs = {}, meNow = null, subs = [], telling = 0, ver = 0, extraDays = {}, users = 0;
  function fresh() { return { asg: {}, work: {}, fix: {}, lock: {}, got: {}, live: {}, err: '' }; }
  D = fresh();
  function changed() {
    ver += 1;
    if (telling) return;
    telling = window.setTimeout(function () {
      telling = 0;
      if (meNow) sync();
      subs.slice().forEach(function (fn) { try { fn(); } catch (e) { K.report(e); } });
    }, 0);
  }
  function onErr(e, soft) { if (!soft) { D.err = (e && e.message) || '読み込めませんでした。'; changed(); } }
  function open(key) {
    if (offs[key]) return;
    var kind = key.charAt(0), path = key.slice(2), col = kind === 'c' ? path : path.slice(0, path.indexOf('/')), id = kind === 'c' ? '' : path.slice(path.indexOf('/') + 1);
    var bucket = col === 'opasg' ? 'asg' : col === 'opwork' ? 'work' : col === 'opwfix' ? 'fix' : 'lock';
    var data = D;
    function put(docId, body) { data[bucket][docId] = bucket === 'asg' ? readAsg(body) : body; }
    offs[key] = kind === 'c' ? S.watch({ col: col }, function (snap) {
      if (data !== D) return;
      data[bucket] = {};
      snap.docs.forEach(function (x) { put(x.id, x.data); });
      data.got[key] = true; data.live[key] = data.live[key] || snap.live;
      changed();
    }, onErr) : S.watch({ doc: path }, function (snap) {
      if (data !== D) return;
      if (snap.exists) put(id, snap.data); else delete data[bucket][id];
      data.got[key] = true; data.live[key] = data.live[key] || snap.live;
      changed();
    }, onErr);
  }
  function close(key) { var off = offs[key]; delete offs[key]; if (off) { try { off(); } catch (e) { /* gone */ } } delete D.got[key]; delete D.live[key]; }
  // the groups that use a room of this group today (their reports decide when the room can be locked)
  function coUsers(gid, day) {
    var mine = asgFrom(D.asg[gid], day).rooms, out = [];
    if (!mine.length) return out;
    Object.keys(D.asg).sort().forEach(function (g) {
      if (g === gid) return;
      var a = asgFrom(D.asg[g], day);
      if (a.spots.some(function (s) { return s.charAt(0) === 'p' && mine.indexOf(s.slice(2)) >= 0; })) out.push(g);
    });
    return out;
  }
  function wanted() {
    var want = {}, today = C.ymd(C.now()), d;
    if (!meNow) return want;
    want['c:opasg'] = 1;
    if (meNow.kind === 'staff') { want['c:opwork'] = 1; want['c:opwfix'] = 1; }
    else {
      want['d:opwork/' + meNow.gid] = 1; want['d:opwfix/' + meNow.gid] = 1;
      coUsers(meNow.gid, today).slice(0, 6).forEach(function (g) { want['d:opwork/' + g] = 1; want['d:opwfix/' + g] = 1; });
    }
    want['d:oplock/' + today] = 1;
    for (d in extraDays) if (own(extraDays, d) && extraDays[d] > 0 && meNow.kind === 'staff') want['d:oplock/' + d] = 1;
    return want;
  }
  var syncDay = '';
  function sync() {
    var want = wanted(), k;
    syncDay = C.ymd(C.now());
    for (k in offs) if (own(offs, k) && !own(want, k)) close(k);
    for (k in want) if (own(want, k)) open(k);
  }
  function startPart(me) {
    stopPart();
    meNow = me || null;
    if (!meNow) return;
    D = fresh();
    sync();
    // the screens, ahead of the first tap
    loadUi().then(null, U.noop);
  }
  function stopPart() {
    var k;
    for (k in offs) if (own(offs, k)) close(k);
    offs = {};
    meNow = null;
    extraDays = {};
    D = fresh();
    mine = {};
    stopTools();
    users = 0;
    ver += 1;
  }
  O.on('phase', function () { if (meNow) { sync(); changed(); } });
  function ready() {
    var want, k;
    if (!meNow) return false;
    // (a page left open over midnight follows the new day's records)
    if (syncDay !== C.ymd(C.now())) sync();
    want = wanted();
    for (k in want) if (own(want, k) && !D.got[k]) return false;
    return true;
  }
  function live() {
    var want = wanted(), k;
    if (!ready() || S.health() !== 'live') return false;
    for (k in want) if (own(want, k) && !D.live[k]) return false;
    return true;
  }
  function use(fn) {
    var done = false;
    if (typeof fn === 'function') subs.push(fn);
    users += 1;
    startTools();
    return function () {
      if (done) return;
      done = true;
      var i = subs.indexOf(fn);
      if (i >= 0) subs.splice(i, 1);
      users = Math.max(0, users - 1);
      if (!users) stopTools();
    };
  }
  function viewDay(day) {
    var done = false;
    if (!C.ymdOk(day)) return U.noop;
    extraDays[day] = (extraDays[day] || 0) + 1;
    if (meNow) sync();
    return function () {
      if (done) return;
      done = true;
      extraDays[day] = Math.max(0, (extraDays[day] || 0) - 1);
      if (meNow) sync();
    };
  }
  // what this page just wrote is on the screen at once (the watch says the same a moment later)
  function see(bucket, id, base, patch) {
    if (bucket === 'asg') D.asg[id] = readAsg(patch);
    else D[bucket][id] = U.merge(own(D[bucket], id) && isObj(D[bucket][id]) ? D[bucket][id] : base, patch);
    changed();
  }

  /* ---------------------------------------------------------------- what is worked out */
  function groupName(gid) { var g = A.group(gid); return g ? g.name : String(gid || '').toUpperCase(); }
  function asgOf(gid, day) { return asgFrom(D.asg[gid], day || C.ymd(C.now())); }
  function dayOf(gid, day, now) { return dayFrom(D.work[gid], D.fix[gid], gid, day || C.ymd(C.now()), now == null ? C.now() : now); }
  function lockOf(day, pid) { return lockIn(D.lock[day], pid); }
  function lockedRooms(gid, day) { return asgOf(gid, day).rooms.filter(function (id) { return lockOf(day, id).lkOk; }); }
  function groupIds() {
    var out = [];
    A.groups().forEach(function (g) { if (!g.off) out.push(g.gid); });
    return out;
  }
  function roomFrom(id, gids, day, now) {
    var us = gids.map(function (gid) { var d = dayOf(gid, day, now); return { gid: gid, state: d.state, s: d.s, e: d.e }; });
    var started = us.filter(function (u) { return u.state !== 'none'; }), done = started.filter(function (u) { return u.state === 'done'; });
    var L = lockOf(day, id), lastEnd = 0, p = O.data.spot('p:' + id);
    done.forEach(function (u) { if (u.e.at > lastEnd) lastEnd = u.e.at; });
    var state = L.lkOk ? 'locked' : !started.length ? (L.goOk ? 'going' : 'before') : done.length < started.length ? 'on' : L.goOk ? 'going' : 'wait';
    return { id: id, day: day, spot: 'p:' + id, name: p.ok ? p.name : id, text: p.ok ? p.text : id, users: us, started: started.length, done: done.length, state: state,
      since: state === 'wait' ? Math.max(lastEnd, L.re ? L.re.at : 0) : state === 'going' ? L.go.at : state === 'locked' ? L.lk.at : 0,
      lastEnd: lastEnd, go: L.go, goOk: L.goOk, lk: L.lk, lkOk: L.lkOk, re: L.re, reopened: !!L.re && !L.lkOk };
  }
  var ORDER = { wait: 0, going: 1, on: 2, locked: 3, before: 4 };
  // the rooms to lock on a day, in the order of the 鍵閉め screen: waiting (the longest first), on the way, working, locked, not used yet
  function rooms(day, now) {
    day = day || C.ymd(C.now());
    now = now == null ? C.now() : now;
    var by = {}, ids = [];
    groupIds().forEach(function (gid) {
      var a = asgOf(gid, day);
      if (!a.has) return;
      a.spots.forEach(function (s) {
        var id = s.slice(2);
        if (s.charAt(0) !== 'p' || !O.data.place(id)) return;
        if (!own(by, id)) { by[id] = { gids: [], lock: false }; ids.push(id); }
        if (by[id].gids.indexOf(gid) < 0) by[id].gids.push(gid);
        if (a.rooms.indexOf(id) >= 0) by[id].lock = true;
      });
    });
    return ids.filter(function (id) { return by[id].lock; }).sort().map(function (id) { return roomFrom(id, by[id].gids, day, now); }).sort(function (a, b) {
      if (ORDER[a.state] !== ORDER[b.state]) return ORDER[a.state] - ORDER[b.state];
      if (a.state === 'wait' || a.state === 'going') return a.since - b.since;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
  }
  function room(day, pid, now) {
    var list = rooms(day, now);
    for (var i = 0; i < list.length; i++) if (list[i].id === pid) return list[i];
    return null;
  }
  // every group of a day, for the list of 総務: its place, its reports, its rooms' locks
  function board(day, now) {
    day = day || C.ymd(C.now());
    now = now == null ? C.now() : now;
    var rs = rooms(day, now), roomBy = {}, t = toolsOut();
    rs.forEach(function (r) { roomBy[r.id] = r; });
    var closeAt = C.at(day, CFG.closeAt), isToday = day === C.ymd(now);
    return A.groups().filter(function (g) { return !g.off; }).map(function (g) {
      var a = asgOf(g.gid, day), d = dayOf(g.gid, day, now), mine = a.rooms.map(function (id) { return roomBy[id]; }).filter(function (r) { return !!r; });
      var lockState = '';
      if (d.state === 'done' && mine.length) {
        lockState = mine.every(function (r) { return r.state === 'locked'; }) ? 'locked'
          : mine.some(function (r) { return r.state === 'wait'; }) ? 'wait'
          : mine.some(function (r) { return r.state === 'going'; }) ? 'going'
          : mine.some(function (r) { return r.state === 'on'; }) ? 'on' : 'locked';
      }
      var since = 0, lockAt = 0;
      mine.forEach(function (r) { if (r.state === 'wait' && (!since || r.since < since)) since = r.since; if (r.state === 'locked' && r.lk.at > lockAt) lockAt = r.lk.at; });
      return { gid: g.gid, code: g.code, name: g.name, kind: g.kind, grade: g.grade, asg: a, day: d, rooms: mine, lock: lockState, since: since, lockAt: lockAt,
        tools: own(t, g.gid) ? t[g.gid] : 0, late: d.state === 'on' && (isToday ? !isNaN(closeAt) && now >= closeAt : day < C.ymd(now)) };
    });
  }
  // the records that were not used, over every day of every group this page has read (総務's 「読めない記録 n件」)
  var unreadMemo = { ver: -1, min: -1, v: null };
  function unread(now) {
    now = now == null ? C.now() : now;
    var min = Math.floor(now / 60000);
    if (unreadMemo.ver === ver && unreadMemo.min === min) return unreadMemo.v;
    var out = { bad: 0, future: 0 };
    function scan(doc, fix) {
      if (!isObj(doc)) return;
      if (!isObj(doc.d)) { if (doc.d != null) out.bad += 1; return; }
      Object.keys(doc.d).forEach(function (day) {
        var d = doc.d[day];
        if (!C.ymdOk(day) || O.phase.of(day) === 'out' || !isObj(d)) { out.bad += 1; return; }
        ['s', 'e'].forEach(function (k) { var r = readMark(d[k], day, now, fix); out.bad += r.bad; out.future += r.future; });
      });
    }
    Object.keys(D.work).forEach(function (g) { scan(D.work[g], false); });
    Object.keys(D.fix).forEach(function (g) { scan(D.fix[g], true); });
    unreadMemo = { ver: ver, min: min, v: out };
    return out;
  }

  /* ---------------------------------------------------------------- 工具の有無: from the 貸出 part, or read here */
  function lend() {
    var m = O.mod('lend'), a = m && m.api;
    return a && typeof a.use === 'function' && typeof a.ready === 'function' && typeof a.holding === 'function' ? a : null;
  }
  var lendOff = null, T = { offs: [], items: {}, mv: {}, got: {}, memo: null, memoVer: -1 };
  function startTools() {
    var L = lend(), me = meNow;
    if (!me || lendOff || T.offs.length) return;
    if (L) { try { lendOff = L.use(changed); } catch (e) { lendOff = null; K.report(e); } return; }
    // no 貸出 part on this page: the ledger is read here (the same reading: §4.6)
    T.items = {}; T.mv = {}; T.got = {};
    T.offs.push(S.watch({ col: 'opitem' }, function (snap) {
      T.items = {};
      snap.docs.forEach(function (x) {
        var b = x.data;
        if (isObj(b) && typeof b.code === 'string' && typeof b.name === 'string') T.items[b.code] = { code: b.code, name: b.name.slice(0, 40), kind: b.kind === 'tool' ? 'tool' : 'equip', unit: b.track === 'unit' };
      });
      T.got.item = true;
      changed();
    }, U.noop));
    if (me.kind === 'staff') {
      T.offs.push(S.watch({ col: 'opmv' }, function (snap) {
        T.mv = {};
        snap.docs.forEach(function (x) { T.mv[x.id] = x.data; });
        T.got.mv = true;
        changed();
      }, U.noop));
    } else {
      [me.gid, me.gid + '_2', me.gid + '_3'].forEach(function (id, i) {
        T.offs.push(S.watch({ doc: 'opmv/' + id }, function (snap) {
          if (snap.exists) T.mv[id] = snap.data; else delete T.mv[id];
          if (!i) T.got.mv = true;
          changed();
        }, U.noop));
      });
    }
  }
  function stopTools() {
    if (lendOff) { try { lendOff(); } catch (e) { /* gone */ } lendOff = null; }
    T.offs.forEach(function (off) { try { off(); } catch (e) { /* gone */ } });
    T.offs = []; T.items = {}; T.mv = {}; T.got = {}; T.memo = null;
  }
  function ownCalc() {
    if (T.memo && T.memoVer === ver) return T.memo;
    var hold = {}, evs = [], now = C.now();
    Object.keys(T.mv).forEach(function (id) {
      var b = T.mv[id], gid = id.split('_')[0];
      if (!isObj(b) || !isObj(b.ev)) return;
      Object.keys(b.ev).forEach(function (eid) {
        var e = b.ev[eid];
        if (!isObj(e) || (e.t !== 'o' && e.t !== 'i') || typeof e.i !== 'string' || !own(T.items, e.i) || !num(e.a) || e.a > now + NEAR) return;
        if (isObj(e.x) && num(e.x.a)) return;
        var q = num(e.q) && e.q > 0 && Math.floor(e.q) === e.q ? e.q : 1, u = typeof e.u === 'string' && /^[0-9]{2,3}$/.test(e.u) ? e.u : '';
        evs.push({ gid: gid, t: e.t, i: e.i, u: u, q: u ? 1 : q, a: e.a, d: typeof e.d === 'string' ? e.d : C.ymd(e.a), id: eid });
      });
    });
    evs.sort(function (a, b) { return a.a - b.a || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
    var last = {};
    evs.forEach(function (e) {
      var h = hold[e.gid] || (hold[e.gid] = {}), x = h[e.i] || (h[e.i] = { q: 0, units: [] });
      if (e.u) { last[e.i + '/' + e.u] = e; return; }
      x.q += e.t === 'o' ? e.q : -e.q;
    });
    Object.keys(last).forEach(function (k) {
      var e = last[k];
      if (e.t !== 'o') return;
      var x = hold[e.gid][e.i];
      x.q += 1; x.units.push(e.u);
    });
    T.memo = { hold: hold, evs: evs };
    T.memoVer = ver;
    return T.memo;
  }
  function tools(gid, day) {
    var L = lend(), out = { known: false, tools: 0, words: [], equip: 0, equipWords: [], out: 0, back: 0 }, h, n;
    day = day || C.ymd(C.now());
    if (L) {
      try {
        if (!lendOff || !L.ready()) return out;
        h = L.holding(gid) || {};
        n = typeof L.dayCount === 'function' ? (L.dayCount(gid, day) || {}) : {};
        out.known = true;
        out.tools = num(h.tools) ? h.tools : 0; out.equip = num(h.equip) ? h.equip : 0;
        out.words = Array.isArray(h.toolWords) ? h.toolWords.slice(0, 40).map(String) : [];
        out.equipWords = Array.isArray(h.equipWords) ? h.equipWords.slice(0, 40).map(String) : [];
        out.out = num(n.out) ? n.out : 0; out.back = num(n.back) ? n.back : 0;
      } catch (e) { K.report(e); }
      return out;
    }
    if (!T.got.item || !T.got.mv) return out;
    var c = ownCalc(), hold = c.hold[gid] || {};
    out.known = true;
    Object.keys(hold).sort().forEach(function (code) {
      var x = hold[code], it = T.items[code];
      if (x.q <= 0) return;
      var w = it.name + (x.units.length ? ' ' + x.units.sort().join('・') : ' ' + x.q);
      if (it.kind === 'tool') { out.tools += x.q; out.words.push(w); } else { out.equip += x.q; out.equipWords.push(w); }
    });
    c.evs.forEach(function (e) { if (e.gid !== gid || e.d !== day) return; if (e.t === 'o') out.out += e.q; else out.back += e.q; });
    return out;
  }
  function toolsOut() {
    var L = lend(), out = {}, r;
    if (L) {
      try { if (lendOff && L.ready() && typeof L.toolsOut === 'function') { r = L.toolsOut(); if (isObj(r)) out = r; } } catch (e) { K.report(e); }
      return out;
    }
    if (!T.got.item || !T.got.mv) return out;
    var hold = ownCalc().hold;
    Object.keys(hold).forEach(function (g) {
      Object.keys(hold[g]).forEach(function (code) { if (T.items[code].kind === 'tool' && hold[g][code].q > 0) out[g] = (out[g] || 0) + hold[g][code].q; });
    });
    return out;
  }
  function toolsKnown() { var L = lend(); return L ? !!lendOff && L.ready() : !!(T.got.item && T.got.mv); }

  /* ---------------------------------------------------------------- writing: the group's reports */
  function markPatch(day, key, mark) { var p = { d: {} }; p.d[day] = {}; p.d[day][key] = mark; return p; }
  // the locks as the store has them now (a room locked a moment ago on another device must be known before 開始 and 再開)
  function freshLock(day) {
    return S.get('oplock/' + day).then(function (b) { if (b) D.lock[day] = b; else delete D.lock[day]; ver += 1; return b; });
  }
  function report(gid, key, mark, lockFirst) {
    var me = O.me(), now = C.now(), day = C.ymd(now);
    if (!me || me.kind !== 'group' || me.gid !== gid || !O.can('work:report:' + gid, me)) return Promise.reject(fail(MSG_NO));
    // (a report made after a record of 本部総務 must be the later of the two, whatever the two clocks say: §4.4)
    var t = Math.max(now, dayOf(gid, day, now).fx[key] + 1);
    var patch = markPatch(day, key, mark(t));
    return (lockFirst ? freshLock(day) : Promise.resolve()).then(function () {
      return S.update('opwork/' + gid, patch);
    }).then(function () { see('work', gid, { v: 1, d: {} }, patch); return { ok: true, at: t, day: day }; });
  }
  function start(gid) { return report(gid, 's', function (now) { return { at: now, x: 0, sim: simFlag() }; }, true); }
  function cancelStart(gid) { return report(gid, 's', function (now) { return { x: now }; }, false); }
  function end(gid) { return report(gid, 'e', function (now) { return { at: now, x: 0, sim: simFlag() }; }, false); }
  // 再開: the end is taken back. An end that 本部総務 recorded has no mark of the group's own to take back: one is written, taken back at once
  function resume(gid) {
    return report(gid, 'e', function (now) {
      var d = dayOf(gid, C.ymd(now), now);
      return d.own.e || !d.e ? { x: now } : { at: d.e.at, x: now, sim: simFlag() };
    }, true);
  }

  /* ---------------------------------------------------------------- writing: 代理・訂正 (本部総務) */
  function fix(gid, day, key, o, why) {
    var me = O.me(), now = C.now(), w = who(me);
    o = o || {};
    if (!O.can('work:fix', me)) return Promise.reject(fail('代理・訂正は、本部総務だけができます。'));
    if (!GID.test(String(gid)) || !A.group(gid)) return Promise.reject(fail('団体を選び直してください。'));
    if (!C.ymdOk(day) || O.phase.of(day) === 'out') return Promise.reject(fail('期間の外の日付です。'));
    if (key !== 's' && key !== 'e') return Promise.reject(fail(MSG_NO));
    why = typeof why === 'string' && why ? why.slice(0, 60) : FIX_WHY[0];
    var d = dayOf(gid, day, now), marks = {}, cur = key === 'e' ? (d.e || d.eOld) : d.s, sim = simFlag();
    if (o.cancel) {
      if (!cur) return Promise.reject(fail('取り消す報告がありません。'));
      marks[key] = { at: cur.at, x: now, by: w, why: why, m: now, sim: sim };
      // (the start taken back: an end after it means nothing, and goes with it)
      if (key === 's' && (d.e || d.eOld)) marks.e = { at: (d.e || d.eOld).at, x: now, by: w, why: why, m: now, sim: sim };
    } else {
      if (!num(o.at) || C.ymd(o.at) !== day) return Promise.reject(fail('時刻を入れ直してください。'));
      if (o.at > now + NEAR) return Promise.reject(fail('まだ来ていない時刻は記録できません。'));
      if (key === 'e' && !d.s) return Promise.reject(fail('先に、開始を記録してください。'));
      if (key === 'e' && o.at < d.s.at) return Promise.reject(fail('終了は、開始より後の時刻にしてください。'));
      if (key === 's' && d.e && o.at > d.e.at) return Promise.reject(fail('開始は、終了より前の時刻にしてください。'));
      marks[key] = { at: Math.floor(o.at), x: 0, by: w, why: why, m: now, sim: sim };
    }
    var patch = { d: {} };
    patch.d[day] = marks;
    return S.update('opwfix/' + gid, patch, { create: { v: 1, d: {} } }).then(function () { see('fix', gid, { v: 1, d: {} }, patch); return { ok: true, at: now }; });
  }

  /* ---------------------------------------------------------------- writing: the locks */
  function lockWrite(day, pid, entry) {
    var p = { r: {} };
    p.r[pid] = entry;
    return S.update('oplock/' + day, p, { create: { v: 1, r: {} } }).then(function () { see('lock', day, { v: 1, r: {} }, p); return { ok: true }; });
  }
  function lockCheck(day, pid, op) {
    var me = O.me();
    if (!me || !O.can(op, me)) return fail(MSG_NO);
    if (!C.ymdOk(day) || !PID.test(String(pid)) || !O.data.place(pid)) return fail('教室を選び直してください。');
    return null;
  }
  // (a time later than what it must follow, whatever the clocks of two devices say)
  function after(now, a, b) { return Math.max(now, (a || 0) + 1, (b || 0) + 1); }
  // Two people may press 向かいます at the same moment: the check just before the write stops the second one when the
  // first write is already in the store; when both writes cross, the store keeps the later one. So the document is
  // read once more after the write, and a 向かいます of this page that another person's replaced is said on the
  // screen (taken()), so that nobody walks to a room that someone else is already going to.
  var mine = {};
  function go(day, pid) {
    var no = lockCheck(day, pid, 'lock:go'), L = lockOf(day, pid), now = C.now(), me = who();
    if (no) return Promise.reject(no);
    return lockWrite(day, pid, { go: { by: me, at: after(now, L.re && L.re.at), x: 0, as: '', sim: simFlag() } }).then(function () {
      return S.get('oplock/' + day).then(function (b) { return b; }, function () { return null; });
    }).then(function (b) {
      var N = b ? lockIn(b, pid) : null;
      if (b) { D.lock[day] = b; ver += 1; changed(); }
      if (N && N.goOk && N.go.by !== me) throw fail(nameOf(N.go.by) + ' が向かっています。');
      mine[day + '/' + pid] = now;
      return { ok: true };
    });
  }
  // the rooms where a 向かいます of this page was replaced by another person's (each is given once)
  function taken() {
    var out = [], me = who();
    Object.keys(mine).forEach(function (k) {
      var i = k.indexOf('/'), day = k.slice(0, i), pid = k.slice(i + 1), L = lockOf(day, pid);
      if (L.goOk && L.go.by === me) return;
      if (L.goOk) out.push({ day: day, pid: pid, by: L.go.by, as: L.go.as });
      delete mine[k];
    });
    return out;
  }
  function ungo(day, pid) {
    var L = lockOf(day, pid), me = O.me();
    if (!L.go || !O.can('lock:undo', me, { by: L.go.by })) return Promise.reject(fail('取り消せるのは、本人と本部総務だけです。'));
    delete mine[day + '/' + pid];
    return lockWrite(day, pid, { go: { x: C.now() } });
  }
  function lock(day, pid) {
    var no = lockCheck(day, pid, 'lock:done'), L = lockOf(day, pid), now = C.now();
    if (no) return Promise.reject(no);
    return lockWrite(day, pid, { lk: { by: who(), at: after(now, L.re && L.re.at, L.goOk ? L.go.at : 0), sim: simFlag() } });
  }
  function reopen(day, pid, why) {
    var no = lockCheck(day, pid, 'lock:reopen'), L = lockOf(day, pid), now = C.now();
    if (no) return Promise.reject(no.message === MSG_NO ? fail('開け直しは、本部総務だけができます。') : no);
    if (REOPEN_WHY.indexOf(why) < 0) return Promise.reject(fail('理由を選んでください。'));
    return lockWrite(day, pid, { re: { by: who(), at: after(now, L.lk && L.lk.at), why: why, sim: simFlag() } });
  }
  function assign(day, pid, sid) {
    var no = lockCheck(day, pid, 'lock:assign'), L = lockOf(day, pid), now = C.now();
    if (no) return Promise.reject(no.message === MSG_NO ? fail('担当を変えられるのは、本部総務だけです。') : no);
    if (!A.staffBy(sid)) return Promise.reject(fail('担当の人を選び直してください。'));
    return lockWrite(day, pid, { go: { by: sid, at: after(now, L.re && L.re.at), x: 0, as: who(), sim: simFlag() } });
  }

  /* ---------------------------------------------------------------- the checks of the store's writes */
  function onlyKeys(o, keys) { for (var k in o) if (own(o, k) && keys.indexOf(k) < 0) return false; return true; }
  function nearNow(v, now) { return num(v) && Math.abs(v - now) <= NEAR; }
  function ruleWork(w, me) {
    // 本部総務 (the table lets no other member of the committee here): a correction of the document itself
    if (me && me.kind === 'staff') return true;
    if (!me || w.kind !== 'update' || !isObj(w.patch) || !onlyKeys(w.patch, ['d'])) return false;
    // (no d: nothing is written. d: null would put nothing in the place of every day's reports, so it is not an object and is refused below)
    if (!own(w.patch, 'd')) return true;
    if (!isObj(w.patch.d)) return false;
    var now = C.now(), today = C.ymd(now), seen = w.before !== undefined, day, k, pd, bd, pm, bm, am, st, locked;
    for (day in w.patch.d) if (own(w.patch.d, day)) {
      if (day !== today) return 'ほかの日の報告は、変えられません。本部に連絡してください。';
      pd = w.patch.d[day];
      if (!isObj(pd) || !onlyKeys(pd, ['s', 'e'])) return false;
      bd = isObj(w.before) && isObj(w.before.d) && isObj(w.before.d[day]) ? w.before.d[day] : {};
      st = seen ? dayFrom(w.before, D.fix[w.id], w.id, day, now).state : '';
      locked = lockedRooms(w.id, day).length > 0;
      for (k in pd) if (own(pd, k)) {
        pm = pd[k];
        if (!isObj(pm) || !onlyKeys(pm, ['at', 'x', 'sim'])) return false;
        bm = isObj(bd[k]) ? bd[k] : null;
        am = U.merge(bm || {}, pm);
        if (!num(am.at) || !num(am.x) || am.x < 0 || C.ymd(am.at) !== today) return false;
        if (own(pm, 'sim') && pm.sim !== 0 && pm.sim !== 1) return false;
        // a time of the patch is now, or what was there (the time of a mark that is taken back at once: any of today so far)
        if (own(pm, 'at') && !(bm && pm.at === bm.at) && !nearNow(pm.at, now) && !(am.x > 0 && pm.at <= now + NEAR)) return MSG_CLOCK;
        if (own(pm, 'x') && pm.x !== 0 && !(bm && pm.x === bm.x) && !nearNow(pm.x, now)) return MSG_CLOCK;
        if (!seen) continue;
        if (k === 's' && am.x > 0) {
          if (!bm || !num(bm.at) || bm.x || st === 'none') return '取り消す開始の報告がありません。';
          if (st !== 'on') return '終了を報告した後は、開始を取り消せません。';
          if (now - bm.at > UNDO) return '開始の取り消しは、報告から10分以内だけです。本部に連絡してください。';
        } else if (k === 's') {
          if (st === 'on') return 'すでに開始を報告しています。';
          if (locked) return MSG_LOCKED;
        } else if (am.x > 0) {
          if (st !== 'done') return '取り消す終了の報告がありません。';
          if (locked) return MSG_LOCKED;
        } else if (st !== 'on') return st === 'done' ? 'すでに終了を報告しています。' : 'まだ開始を報告していません。';
      }
    }
    return true;
  }
  function ruleFix(w, me) {
    if (w.kind !== 'update') return true;
    if (!me || !isObj(w.patch) || !onlyKeys(w.patch, ['d'])) return false;
    if (!own(w.patch, 'd')) return true;
    if (!isObj(w.patch.d)) return false;
    var now = C.now(), day, k, m;
    for (day in w.patch.d) if (own(w.patch.d, day)) {
      if (!C.ymdOk(day) || O.phase.of(day) === 'out') return '期間の外の日付です。';
      if (!isObj(w.patch.d[day]) || !onlyKeys(w.patch.d[day], ['s', 'e'])) return false;
      for (k in w.patch.d[day]) if (own(w.patch.d[day], k)) {
        m = w.patch.d[day][k];
        if (!isObj(m) || !onlyKeys(m, ['at', 'x', 'by', 'why', 'm', 'sim'])) return false;
        if (!num(m.at) || C.ymd(m.at) !== day || !num(m.x) || m.x < 0) return '時刻を入れ直してください。';
        if (m.at > now + NEAR || m.x > now + NEAR) return 'まだ来ていない時刻は記録できません。';
        if (m.by !== who(me) || typeof m.why !== 'string' || !m.why || m.why.length > 60 || !nearNow(m.m, now)) return false;
      }
    }
    return true;
  }
  function nameOf(sid) { return A.staffName(sid) || '委員'; }
  function ruleLock(w, me) {
    if (!me) return false;
    if (w.kind !== 'update') return me.soumu ? true : 'この記録を置き換えられるのは、本部総務だけです。';
    if (!isObj(w.patch) || !onlyKeys(w.patch, ['r'])) return false;
    // (no r: nothing is written. r: null would empty every room's record of the day, whoever wrote it: refused below)
    if (!own(w.patch, 'r')) return true;
    if (!isObj(w.patch.r)) return false;
    var now = C.now(), today = C.ymd(now), me0 = who(me), seen = w.before !== undefined, pid, p, L, r;
    if (!C.ymdOk(w.id)) return false;
    for (pid in w.patch.r) if (own(w.patch.r, pid)) {
      p = w.patch.r[pid];
      if (!PID.test(pid) || !O.data.place(pid) || !isObj(p) || !onlyKeys(p, ['go', 'lk', 're'])) return false;
      if (w.id !== today && !me.soumu) return 'ほかの日の鍵閉めは、本部総務だけが記録できます。';
      L = seen ? lockIn(w.before, pid) : null;
      if (own(p, 'go')) {
        if (!isObj(p.go)) return false;
        if (onlyKeys(p.go, ['x'])) {
          // 向かうのをやめる
          if (!nearNow(p.go.x, now)) return MSG_CLOCK;
          if (L && !L.goOk) return '取り消す「向かいます」がありません。';
          if (L && L.go.by !== me0 && !me.soumu) return '取り消せるのは、本人と本部総務だけです。';
        } else {
          if (!onlyKeys(p.go, ['by', 'at', 'x', 'as', 'sim']) || typeof p.go.by !== 'string' || !p.go.by || p.go.x !== 0 || typeof p.go.as !== 'string') return false;
          if (!num(p.go.at) || p.go.at < now - NEAR || p.go.at > now + NEAR) return MSG_CLOCK;
          if (p.go.by !== me0 || p.go.as) {
            // 担当を変える
            if (!me.soumu) return '担当を変えられるのは、本部総務だけです。';
            if (p.go.as !== me0 || !A.staffBy(p.go.by)) return false;
          } else if (L && L.goOk && L.go.by !== me0) return nameOf(L.go.by) + ' が向かっています。';
          if (L && L.lkOk) return 'この教室は、鍵閉め済みです。';
          if (L && L.re && p.go.at <= L.re.at) return MSG_CLOCK;
        }
      }
      if (own(p, 'lk')) {
        if (!isObj(p.lk) || !onlyKeys(p.lk, ['by', 'at', 'sim']) || p.lk.by !== me0) return false;
        if (!num(p.lk.at) || p.lk.at < now - NEAR || p.lk.at > now + NEAR) return MSG_CLOCK;
        if (L && L.lkOk) return 'すでに鍵閉め済みです（' + nameOf(L.lk.by) + '）。';
        if (L && L.goOk && L.go.by !== me0 && !me.soumu) return nameOf(L.go.by) + ' が向かっています。担当の人か、本部総務が記録してください。';
        if (L && L.re && p.lk.at <= L.re.at) return MSG_CLOCK;
        if (!me.soumu) {
          // (a room where a group is still working is not locked by a tap; 本部総務 can)
          r = room(w.id, pid, now);
          if (r && r.state === 'on') return 'まだ作業中の団体があります。本部総務に確認してください。';
          if (r && r.state === 'before') return 'まだ終了の報告がありません。本部総務に確認してください。';
        }
      }
      if (own(p, 're')) {
        if (!me.soumu) return '開け直しは、本部総務だけができます。';
        if (!isObj(p.re) || !onlyKeys(p.re, ['by', 'at', 'why', 'sim']) || p.re.by !== me0 || REOPEN_WHY.indexOf(p.re.why) < 0) return false;
        if (!num(p.re.at) || p.re.at < now - NEAR || p.re.at > now + NEAR) return MSG_CLOCK;
        if (L && !L.lkOk) return 'この教室は、鍵閉め済みではありません。';
        if (L && L.lk && p.re.at <= L.lk.at) return MSG_CLOCK;
      }
    }
    return true;
  }

  /* ---------------------------------------------------------------- the screens (a file of their own) */
  var uiP = null;
  function loadUi() {
    if (uiP) return uiP;
    uiP = Promise.all([O.loadCss('ops-work.css'), O.load('ops-work-ui.js')]).then(function () {
      if (!api.ui) throw { outcome: 'failed', code: 'load', message: '画面の一部を読み込めませんでした。ページを開き直してください。' };
      return api.ui;
    });
    uiP.then(null, function () { uiP = null; });
    return uiP;
  }
  function lazy(name) {
    return function (host, ctx) {
      var handle = null, gone = false;
      host.appendChild(el('p', { class: 'adm-hint ops-work-wait', role: 'status', text: '読み込んでいます…' }));
      loadUi().then(function (ui) {
        if (gone) return;
        K.clear(host);
        handle = ui[name](host, ctx) || null;
      }, function (e) {
        if (gone) return;
        K.clear(host);
        host.appendChild(K.note((e && e.outcome && e.message) || 'この画面を表示できませんでした。ページを開き直してください。', 'err'));
      });
      return {
        refresh: function (why) { if (handle && typeof handle.refresh === 'function') handle.refresh(why); },
        unmount: function () { gone = true; if (handle && typeof handle.unmount === 'function') { try { handle.unmount(); } catch (e) { K.report(e); } } }
      };
    };
  }

  var api = {
    NEAR: NEAR, UNDO: UNDO, REOPEN_WHY: REOPEN_WHY.slice(), FIX_WHY: FIX_WHY.slice(), MSG_LOCKED: MSG_LOCKED,
    read: { asg: readAsg, mark: readMark, lock: readLock }, rowFor: rowFor, asgFrom: asgFrom, dayFrom: dayFrom, lockRooms: lockRooms,
    use: use, viewDay: viewDay, ready: ready, live: live, error: function () { return D.err; }, touch: changed, see: see,
    rows: function (gid) { return (D.asg[gid] || []).map(function (r) { return U.clone(r); }); },
    asgAll: function () { var out = {}; Object.keys(D.asg).forEach(function (g) { out[g] = D.asg[g].map(function (r) { return U.clone(r); }); }); return out; },
    asgOf: asgOf, dayOf: dayOf, lockOf: lockOf, lockedRooms: lockedRooms, rooms: rooms, room: room, board: board, unread: unread, groupName: groupName,
    tools: tools, toolsOut: toolsOut, toolsKnown: toolsKnown,
    start: start, cancelStart: cancelStart, end: end, resume: resume, fix: fix,
    go: go, ungo: ungo, lock: lock, reopen: reopen, assign: assign, taken: taken,
    who: who, fail: fail, loadUi: loadUi, ui: null
  };
  O.work = api;

  O.register({
    id: 'work', title: '作業', needs: [1, 2, 4],
    collections: ['opasg', 'opzone', 'opwork', 'opwfix', 'oplock'],
    views: [
      { id: 'work', feat: 'work', title: '作業', mount: lazy('work') },
      { id: 'lock', feat: 'lock', title: '鍵閉め', mount: lazy('lock') }
    ],
    rules: { opwork: ruleWork, opwfix: ruleFix, oplock: ruleLock },
    setup: [{ id: 'asg', title: '割り当て', mount: lazy('asg') }],
    start: startPart, stop: stopPart,
    api: api
  });
})();
