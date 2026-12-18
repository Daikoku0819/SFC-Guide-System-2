/* 文化祭ガイド Canvas 運営システム: 部品「シフト」（要望 7・8: 全委員のシフト、いまの持ち場、本部の待機とヘルプ）。 */
/*
  window.OPS.shift (the same object is OPS.mod('shift').api). This file is the centre of the part and is always loaded:
  how the records are read, what is worked out from them, every write, the checks of the store's writes, the line
  under the header that tells a person they were sent out, the registration. The screens are in files of their own,
  loaded when a screen is first opened (OPS.load):
    ops-shift-ui.js   #now    委員: いまの持ち場（場所は地図で）、つぎ、今日の予定、送り出しの知らせと「到着しました」「本部に戻りました」
                      #shift  0日目〜片付け日: 自分・時間ごと（持ち場: 人）・人ごと（表）。本部総務はコマを直す・足す・取り消す
                      設定 → シフト: CSV の取り込み（日ごとに置き換え）、今のシフトの書き出し
    ops-shift-hq.js   #hq     本部で待機中の人、ヘルプを呼ぶ（どこに・何を・何人・だれを）、自分の申請、
                              本部総務: 送り出す・今は出せません・到着・本部に戻った・終了、待機の出入りを直す
    ops-shift.css     the looks of them

  THE RECORDS (design §4.2; one document a day, id = the day 'YYYY-MM-DD')
    opshift/<day>  { v, s: { <slot id>: { p: <sid>, f: 'HH:MM', t: 'HH:MM', n: 持ち場, sp: 場所, k: 'post'|'stby'|'brk', m: メモ, x } }, at, by, src }
                   本部総務が書く。x: when the slot was taken back (0: valid). Nothing is deleted by hand; a CSV replaces a day.
    opstby/<day>   { v, p: { <sid>: { st: 'in'|'out'|'', at, by, m } } }      シフトにない出入り（本人か本部総務）。
                   It holds until that person's next slot begins ('': taken back).
    ophelp/<day>   { v, q: { <hid>: { by, at, sp, where, what, n, want: [sid], urg,
                                      sent: { <sid>: { by, at, arr, back, x } }, ans: { st: 'ng', msg, by, at },
                                      cx: { by, at }, end: { by, at } } } }
                   by: who asked. sent: 本部総務が送り出した人（arr: 到着, back: 本部に戻った, x: 送り出しの取り消し）.
  A name of a person is in none of them (p, by and the keys of sent are ids).

  WHAT IS WORKED OUT (§4.6; nothing of it is stored)
    OPS.shift.nowOf(sid, now)   { list (today's slots), cur, next, overlap, soon (the next begins within 5 minutes), out }
                                out: { req, sent } while the person is sent out and not back: it comes before the shift
    OPS.shift.standby(now)      { list: [{ sid, until, src: 'shift'|'in', m }], out: [{ sid, req, sent }], brk: [{ sid, until }],
                                  off: [{ sid, m }] }   本部で待機中 = 待機のコマ ＋ in − out − 送り出されて戻っていない人
    OPS.shift.help()            today's requests, newest first, each with state:
                                'new' | 'ng' (今は出せません) | 'sent' (向かっています) | 'arr' (到着) | 'back' (全員が戻った) | 'done' (終了) | 'cx' (取り下げ)
  FOLLOWING THE STORE
    The three documents of today are followed from the login of a 委員 to the logout (three subscriptions), so that a
    person who is sent out is told on whatever screen they are. OPS.shift.use(fn) -> off(): fn() after every change
    (never inside the store's callback). OPS.shift.useDay(day, fn) -> off(): one more day's shifts.
  WRITING (every one a Promise; a refusal is { outcome, code, message })
    saveSlot(day, id | '', slot), cancelSlot(day, id), restoreSlot(day, id)       本部総務
    setStby(sid, 'in' | 'out' | '', memo)                                          本人か本部総務
    askHelp({ sp, where, what, n, want, urg }), cancel(hid)                        委員
    send(hid, [sid]), unsend(hid, sid), refuse(hid, msg), end(hid)                 本部総務
    arrive(hid, sid), back(hid, sid)                                               送り出された本人・申請した人・本部総務

  THE CHECKS OF THE STORE'S WRITES (rules below; asked after the table of ops-auth.js, before a write is sent and again
  just before it is written with the document read again)
    opshift  本部総務 (the table): a day's id, the shape of every slot that is written
    opstby   a 委員 only their own entry, 本部総務 anyone's; today; the time is now (within 5 minutes)
    ophelp   a new request: by = the writer, the time is now, nothing but the request itself.
             sent.<sid> new: 本部総務; the request is open; the person is not out on another request.
             arr, back: the person, the one who asked, or 本部総務. ans, end, x: 本部総務. cx: the one who asked, before
             anyone was sent. Another field of a request is never changed.
  As everywhere in this system these checks are the page's own (design §4.4).
*/
(function () {
  'use strict';
  var O = window.OPS, doc = document;
  if (!O || O.mod('shift')) return;
  var K = O.kit, S = O.store, A = O.auth, U = O.util, C = O.clock, el = K.el, isObj = U.isObj, own = U.own;

  var NEAR = 5 * 60000, SOON = 5;
  var LIMITS = { name: 40, memo: 100, where: 60, what: 200, msg: 100, people: 20, want: 10, slots: 4000, stbyMemo: 60 };
  var SLOT_ID = /^[a-z][a-z0-9]{1,23}$/, ID = /^[A-Za-z0-9_-]{1,40}$/, HID = /^h[a-z0-9]{6,23}$/, SPOT = /^[pfz]:[A-Za-z0-9_-]{1,40}$/;
  var KIND = { post: '持ち場', stby: '待機', brk: '休憩' }, KIND_NAME = { post: '', stby: '本部で待機', brk: '休憩' };
  var SEC_SHORT = { soumu: '総務', gen: '一般', fac: '施設', stage: 'ステージ', media: 'メディア', tech: '技術' };
  var STATE_WORD = { 'new': '新しい申請', ng: '今は出せません', sent: '向かっています', arr: '到着', back: '本部に戻りました', done: '終了', cx: '取り下げ' };
  var MSG_NO = 'この操作はできません。', MSG_CLOCK = 'この端末の時計が合っていないため、記録できません。時計を合わせてから、もう一度お試しください。';
  var MSG_OVER = 'この申請は、もう終わっています。', MSG_PHASE = '本部・ヘルプは、準備日0日目から片付け日までです。';

  function num(v) { return typeof v === 'number' && isFinite(v); }
  function str(v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; }
  function fail(message, code) { return { outcome: 'denied', code: code || 'shift', message: message }; }
  function who(me) { me = me === undefined ? O.me() : me; return me ? (me.sid || me.id) : ''; }
  function near(t) { return num(t) && Math.abs(t - C.now()) <= NEAR; }
  function onlyKeys(o, keys) { for (var k in o) if (own(o, k) && keys.indexOf(k) < 0) return false; return true; }
  function dayMin(ms) { var p = C.parts(ms); return p.h * 60 + p.mi; }
  function hmOf(min) { return U.pad2(Math.floor(min / 60)) + ':' + U.pad2(min % 60); }
  function today() { return C.ymd(C.now()); }

  /* ---------------------------------------------------------------- reading */
  function readSlot(id, b) {
    if (!SLOT_ID.test(String(id)) || !isObj(b)) return null;
    if (typeof b.p !== 'string' || !ID.test(b.p)) return null;
    if (!C.hmOk(b.f) || !C.hmOk(b.t) || !(b.f < b.t)) return null;
    var k = own(KIND, b.k) ? b.k : 'post';
    return { id: id, p: b.p, f: b.f, t: b.t, fm: C.minutes(b.f), tm: C.minutes(b.t), n: str(b.n, LIMITS.name) || KIND_NAME[k] || '持ち場', k: k,
      sp: typeof b.sp === 'string' && SPOT.test(b.sp) ? b.sp : '', m: str(b.m, LIMITS.memo), x: num(b.x) && b.x > 0 ? b.x : 0 };
  }
  function bySlot(a, b) { return a.fm - b.fm || a.tm - b.tm || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); }
  // a day's shifts: every slot that can be read (the ones taken back too: x), how many could not be read
  function readShift(d) {
    var out = { slots: [], bad: 0, at: 0, by: '', src: '', has: isObj(d) };
    if (!isObj(d)) return out;
    out.at = num(d.at) ? d.at : 0; out.by = str(d.by, 40); out.src = str(d.src, 12);
    if (!isObj(d.s)) return out;
    for (var id in d.s) if (own(d.s, id)) {
      var s = readSlot(id, d.s[id]);
      if (s) out.slots.push(s); else out.bad += 1;
    }
    out.slots.sort(bySlot);
    return out;
  }
  function readStby(d) {
    var out = {};
    if (!isObj(d) || !isObj(d.p)) return out;
    for (var sid in d.p) if (own(d.p, sid) && ID.test(sid) && isObj(d.p[sid])) {
      var e = d.p[sid];
      if (!num(e.at) || (e.st !== 'in' && e.st !== 'out')) continue;
      out[sid] = { sid: sid, st: e.st, at: e.at, by: str(e.by, 40), m: str(e.m, LIMITS.stbyMemo) };
    }
    return out;
  }
  function readMark(m) { return isObj(m) && num(m.at) && m.at > 0 ? { by: str(m.by, 40), at: m.at } : null; }
  function readReq(hid, b) {
    if (!HID.test(String(hid)) || !isObj(b) || !num(b.at) || typeof b.by !== 'string' || !ID.test(b.by)) return null;
    var what = str(b.what, LIMITS.what), sp = typeof b.sp === 'string' && SPOT.test(b.sp) ? b.sp : '', where = str(b.where, LIMITS.where);
    if (!what || (!sp && !where)) return null;
    var r = { hid: hid, by: b.by, at: b.at, sp: sp, where: where, what: what, n: num(b.n) && b.n >= 1 ? Math.min(LIMITS.people, Math.floor(b.n)) : 1,
      want: Array.isArray(b.want) ? b.want.filter(function (x) { return typeof x === 'string' && ID.test(x); }).slice(0, LIMITS.want) : [],
      urg: b.urg === true, sim: b.sim === 1, sent: [], ans: null, cx: readMark(b.cx), end: readMark(b.end), state: 'new' };
    if (isObj(b.sent)) {
      for (var sid in b.sent) if (own(b.sent, sid) && ID.test(sid) && isObj(b.sent[sid]) && num(b.sent[sid].at)) {
        var e = b.sent[sid];
        r.sent.push({ sid: sid, by: str(e.by, 40), at: e.at, arr: num(e.arr) && e.arr > 0 ? e.arr : 0, back: num(e.back) && e.back > 0 ? e.back : 0, x: num(e.x) && e.x > 0 ? e.x : 0 });
      }
      r.sent.sort(function (a, c) { return a.at - c.at || (a.sid < c.sid ? -1 : 1); });
    }
    if (isObj(b.ans) && b.ans.st === 'ng' && num(b.ans.at)) r.ans = { st: 'ng', msg: str(b.ans.msg, LIMITS.msg), by: str(b.ans.by, 40), at: b.ans.at };
    r.state = reqState(r);
    return r;
  }
  function active(r) { return r.sent.filter(function (e) { return !e.x; }); }
  function reqState(r) {
    if (r.cx) return 'cx';
    if (r.end) return 'done';
    var a = active(r);
    if (a.length) {
      if (a.every(function (e) { return !!e.back; })) return 'back';
      return a.some(function (e) { return !e.arr && !e.back; }) ? 'sent' : 'arr';
    }
    return r.ans ? 'ng' : 'new';
  }
  function open(r) { return r.state === 'new' || r.state === 'ng' || r.state === 'sent' || r.state === 'arr'; }
  // a day's requests, newest first
  function readHelp(d) {
    var out = { list: [], bad: 0 };
    if (!isObj(d) || !isObj(d.q)) return out;
    for (var hid in d.q) if (own(d.q, hid)) {
      var r = readReq(hid, d.q[hid]);
      if (r) out.list.push(r); else out.bad += 1;
    }
    out.list.sort(function (a, b) { return b.at - a.at || (a.hid < b.hid ? -1 : 1); });
    return out;
  }

  /* ---------------------------------------------------------------- working out */
  function slotsOf(shift, sid) { return shift.slots.filter(function (s) { return !s.x && s.p === sid; }); }
  // the request a person is out on (sent, not taken back, not back at 本部), the latest one
  function outOf(help, sid) {
    var hit = null;
    help.list.forEach(function (r) {
      if (r.cx) return;
      r.sent.forEach(function (e) { if (e.sid === sid && !e.x && !e.back && (!hit || e.at > hit.sent.at)) hit = { req: r, sent: e }; });
    });
    return hit;
  }
  function nowOfIn(shift, help, sid, now) {
    var min = dayMin(now), list = slotsOf(shift, sid), cur = null, next = null, n = 0, i;
    for (i = 0; i < list.length; i++) if (list[i].fm <= min && min < list[i].tm) { cur = list[i]; n += 1; }
    for (i = 0; i < list.length; i++) if (list[i].fm > min) { next = list[i]; break; }
    return { sid: sid, min: min, list: list, cur: cur, next: next, overlap: n > 1, soon: !!next && next.fm - min <= SOON, out: outOf(help, sid) };
  }
  // the pairs of one person's slots that share time (総務 is told; a CSV with them can still be taken)
  function overlaps(shift) {
    var by = {}, out = [];
    shift.slots.forEach(function (s) { if (!s.x) (by[s.p] || (by[s.p] = [])).push(s); });
    Object.keys(by).forEach(function (p) {
      var l = by[p];
      for (var i = 0; i < l.length; i++) for (var j = i + 1; j < l.length; j++) if (l[j].fm < l[i].tm && l[i].fm < l[j].tm) out.push({ p: p, a: l[i], b: l[j] });
    });
    return out;
  }
  function standbyIn(shift, stby, help, now, day) {
    var min = dayMin(now), by = {}, people = {}, brk = [], off = [], outs = [];
    shift.slots.forEach(function (s) { if (!s.x) (by[s.p] || (by[s.p] = [])).push(s); });
    Object.keys(by).forEach(function (p) {
      var l = by[p], i, until = -1, rest = -1;
      for (i = 0; i < l.length; i++) if (l[i].fm <= min && min < l[i].tm) {
        if (l[i].k === 'stby') until = Math.max(until, l[i].tm);
        if (l[i].k === 'brk') rest = Math.max(rest, l[i].tm);
      }
      // (待機 that goes on into the next slot is one stay)
      for (i = 0; until >= 0 && i < l.length; i++) if (l[i].k === 'stby' && l[i].fm === until) { until = l[i].tm; i = -1; }
      if (until >= 0) people[p] = { sid: p, until: hmOf(until), src: 'shift', m: '' };
      else if (rest >= 0) brk.push({ sid: p, until: hmOf(rest) });
    });
    // what was written by hand holds until the person's next slot begins
    Object.keys(stby).forEach(function (sid) {
      var e = stby[sid], l = by[sid] || [], i, nextAt = -1;
      if (e.at > now + NEAR || C.ymd(e.at) !== day) return;
      for (i = 0; i < l.length; i++) {
        var begins = C.at(day, l[i].f);
        if (begins > e.at && l[i].fm <= min) return;
        if (l[i].fm > min && (nextAt < 0 || l[i].fm < nextAt)) nextAt = l[i].fm;
      }
      if (e.st === 'in' && !people[sid]) people[sid] = { sid: sid, until: nextAt >= 0 ? hmOf(nextAt) : '', src: 'in', m: e.m };
      else if (e.st === 'out' && people[sid]) { delete people[sid]; off.push({ sid: sid, m: e.m, at: e.at }); }
    });
    help.list.forEach(function (r) {
      if (r.cx) return;
      r.sent.forEach(function (e) { if (!e.x && !e.back) { outs.push({ sid: e.sid, req: r, sent: e }); delete people[e.sid]; } });
    });
    var list = Object.keys(people).map(function (k) { return people[k]; });
    list.sort(function (a, b) { return order(a.sid) < order(b.sid) ? -1 : order(a.sid) > order(b.sid) ? 1 : 0; });
    outs.sort(function (a, b) { return a.sent.at - b.sent.at; });
    return { list: list, out: outs, brk: brk, off: off };
  }

  /* ---------------------------------------------------------------- people and places, in words */
  function staffOf(sid) { return A.staffBy(sid); }
  function order(sid) { var s = staffOf(sid); return s ? (s.no || '') + ' ' + s.sid : '~' + sid; }
  function personName(sid) {
    var s = staffOf(sid);
    if (s) return s.name;
    var ms = A.members();
    for (var i = 0; i < ms.length; i++) if (ms[i].mid === sid) return ms[i].name;
    return sid ? '名簿にない人（' + sid + '）' : '';
  }
  function secWord(sid) { var s = staffOf(sid); return s && SEC_SHORT[s.sec] ? SEC_SHORT[s.sec] : ''; }
  function label(sid) { var w = secWord(sid); return personName(sid) + (w ? '（' + w + '）' : ''); }
  function names(sids) { return sids.map(personName).join('・'); }
  // where a slot is: its own place, or 本部 for 待機
  function spotOf(slot) { return slot.sp || (slot.k === 'stby' ? (O.cfg().hq.spot || '') : ''); }
  function placeText(code) { if (!code) return ''; var s = O.data.spot(code); return s.ok ? s.text : ''; }
  function placeName(code) { if (!code) return ''; var s = O.data.spot(code); return s.ok ? s.name : ''; }
  function slotPlace(slot) { var t = placeText(spotOf(slot)); return t || (slot.k === 'stby' ? O.cfg().hq.name : ''); }
  // 「正門受付（受付）」: the post and, where it says more, the short name of the place
  function slotWords(slot) {
    var p = placeName(spotOf(slot)) || (slot.k === 'stby' ? O.cfg().hq.name : '');
    return slot.n + (p && slot.n.indexOf(p) < 0 && p.indexOf(slot.n) < 0 ? '（' + p + '）' : '');
  }
  function reqPlace(r) { var t = placeText(r.sp); return t ? t + (r.where ? '　' + r.where : '') : r.where; }
  function reqPlaceShort(r) { var t = placeName(r.sp); return t ? t + (r.where ? ' ' + r.where : '') : r.where; }

  /* ---------------------------------------------------------------- following the store */
  var COLS = ['opshift', 'opstby', 'ophelp'];
  var hub = { day: '', offs: [], docs: {}, got: {}, live: {}, subs: [], err: '', telling: 0, ver: 0, memo: {}, extra: {}, timer: 0,
    known: null, mineSig: null, changedAt: 0, minute: -1 };
  function touch() {
    hub.ver += 1; hub.memo = {};
    if (hub.telling) return;
    hub.telling = window.setTimeout(function () {
      hub.telling = 0;
      try { notice(); } catch (e) { K.report(e); }
      topNow();
      hub.subs.slice().forEach(function (fn) { try { fn(); } catch (e) { K.report(e); } });
    }, 0);
  }
  function openHub() {
    closeDocs();
    hub.day = today();
    hub.docs = {}; hub.got = {}; hub.live = {}; hub.err = ''; hub.known = null; hub.mineSig = null; hub.changedAt = 0;
    COLS.forEach(function (name) {
      hub.offs.push(S.watch({ doc: name + '/' + hub.day }, function (snap) {
        hub.docs[name] = snap.exists ? snap.data : null; hub.got[name] = true; hub.live[name] = hub.live[name] || snap.live;
        touch();
      }, function (e, soft) { if (!soft) { hub.err = (e && e.message) || '読み込めませんでした。'; touch(); } }));
    });
  }
  function closeDocs() {
    hub.offs.forEach(function (off) { try { off(); } catch (e) { /* gone */ } });
    hub.offs = []; hub.day = ''; hub.docs = {}; hub.got = {}; hub.live = {}; hub.memo = {};
  }
  function ready() { for (var i = 0; i < COLS.length; i++) if (!hub.got[COLS[i]]) return false; return true; }
  // are today's three records the store's own answer (not a copy kept from an earlier visit)? Only these three are asked:
  // another screen's reading that is still on its way must not hold a dispatch back.
  function live() { for (var i = 0; i < COLS.length; i++) if (!hub.got[COLS[i]] || !hub.live[COLS[i]]) return false; return true; }
  function use(fn) {
    if (typeof fn === 'function') hub.subs.push(fn);
    var done = false;
    return function () {
      if (done) return;
      done = true;
      var i = hub.subs.indexOf(fn);
      if (i >= 0) hub.subs.splice(i, 1);
    };
  }
  // one more day's shifts, while a screen shows that day (counted; today's are the hub's own)
  function useDay(day, fn) {
    var off = use(fn), x = null;
    if (C.ymdOk(day) && day !== hub.day) {
      x = hub.extra[day] || (hub.extra[day] = { n: 0, off: null, doc: null, got: false, live: false, err: '' });
      x.n += 1;
      if (!x.off) x.off = S.watch({ doc: 'opshift/' + day }, function (snap) { x.doc = snap.exists ? snap.data : null; x.got = true; x.live = x.live || snap.live; touch(); },
        function (e, soft) { if (!soft) { x.err = (e && e.message) || '読み込めませんでした。'; touch(); } });
    }
    var done = false;
    return function () {
      if (done) return;
      done = true;
      off();
      if (x) { x.n -= 1; if (x.n <= 0) { try { if (x.off) x.off(); } catch (e) { /* gone */ } if (hub.extra[day] === x) delete hub.extra[day]; } }
    };
  }
  function memo(key, fn) { if (!own(hub.memo, key)) hub.memo[key] = fn(); return hub.memo[key]; }
  function shiftDoc(day) { return day === hub.day ? hub.docs.opshift : hub.extra[day] ? hub.extra[day].doc : null; }
  function shiftGot(day) { return day === hub.day ? !!hub.got.opshift : !!(hub.extra[day] && hub.extra[day].got); }
  function shift(day) { day = day || hub.day; return memo('shift/' + day, function () { return readShift(shiftDoc(day)); }); }
  function stby() { return memo('stby', function () { return readStby(hub.docs.opstby); }); }
  function help() { return memo('help', function () { return readHelp(hub.docs.ophelp); }); }
  function nowOf(sid, now) { return nowOfIn(shift(), help(), sid, now == null ? C.now() : now); }
  function standby(now) { return standbyIn(shift(), stby(), help(), now == null ? C.now() : now, hub.day); }

  /* ---------------------------------------------------------------- telling: the line under the header, the title, a sound */
  var SOUND_KEY = 'canvas-ops:v1:x:hqSound', audio = null, beeps = 0, marks = {}, baseTitle = null;
  function soundOn() { try { return window.localStorage.getItem(SOUND_KEY) === '1'; } catch (e) { return false; } }
  function audioCtx() {
    if (audio) return audio;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { audio = new AC(); } catch (e) { audio = null; }
    return audio;
  }
  // a short tone made here (no sound file): n times
  function beep(n) {
    beeps += 1;
    var a = audioCtx();
    if (!a) return;
    try {
      if (a.state === 'suspended' && a.resume) a.resume();
      for (var i = 0; i < (n || 1); i++) {
        var t = a.currentTime + i * 0.32, o = a.createOscillator(), g = a.createGain();
        o.type = 'sine'; o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
        o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + 0.26);
      }
    } catch (e) { /* no sound on this device */ }
  }
  function setSound(on) {
    try { window.localStorage.setItem(SOUND_KEY, on ? '1' : '0'); } catch (e) { /* this visit only */ }
    if (on) beep(1);
  }
  // the switch of the sound, for a screen (知らせの音: 入 / 切)
  function soundBtn() {
    var b = K.btn('', 'adm-small', function () { setSound(!soundOn()); sync(); });
    function sync() { var on = soundOn(); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.textContent = on ? '知らせの音: 入' : '知らせの音: 切'; }
    sync();
    return b;
  }
  // the marks at the start of the page's title ('(ヘルプ2) (掲示板1) …'): one for each key, set by this part and by the
  // board, each with its name (two bare numbers side by side would say nothing). ヘルプ comes first.
  var MARK_ORDER = ['help', 'board'];
  function mark(key, text) {
    if (baseTitle === null) baseTitle = doc.title;
    if (text) marks[key] = String(text); else delete marks[key];
    var t = Object.keys(marks).sort(function (a, b2) { return (MARK_ORDER.indexOf(a) + 1 || 99) - (MARK_ORDER.indexOf(b2) + 1 || 99) || (a < b2 ? -1 : 1); }).map(function (k) { return marks[k]; }).join(' ');
    doc.title = (t ? t + ' ' : '') + baseTitle;
  }
  // what is new since the last look: a request for 本部総務, a sending out for the person (a sound where it is on; a
  // phone also shakes). The first answer of a visit tells nothing.
  function notice() {
    var me = O.me();
    if (!me || me.kind !== 'staff' || !ready()) return;
    var w = who(me), h = help(), now = { req: {}, sent: {} }, was = hub.known, askedNew = 0, sentNew = 0;
    h.list.forEach(function (r) {
      now.req[r.hid] = 1;
      if (was && !was.req[r.hid] && r.state === 'new' && r.by !== w) askedNew += 1;
      r.sent.forEach(function (e) {
        if (e.sid !== w || e.x || e.back) return;
        now.sent[r.hid + '/' + e.at] = 1;
        if (was && !was.sent[r.hid + '/' + e.at]) sentNew += 1;
      });
    });
    hub.known = now;
    if (sentNew) {
      if (soundOn()) beep(3);
      try { if (window.navigator && typeof window.navigator.vibrate === 'function') window.navigator.vibrate([200, 100, 200]); } catch (e) { /* not on this device */ }
    } else if (askedNew && me.soumu && soundOn()) beep(2);
    // the person's own slots of today changed while they were looking (「シフトが変わりました」)
    var sig = JSON.stringify(slotsOf(shift(), w).map(function (s) { return [s.f, s.t, s.n, s.sp, s.k, s.m]; }));
    if (hub.mineSig !== null && hub.mineSig !== sig) hub.changedAt = C.now();
    hub.mineSig = sig;
  }
  function outWords(o) {
    var r = o.req, where = reqPlace(r);
    if (r.end) return 'ヘルプは終わりました。本部に戻ったら「本部に戻りました」を押してください。';
    if (o.sent.arr) return 'ヘルプ中: ' + where + '（' + r.what + '）。終わったら本部に戻り、「本部に戻りました」を押してください。';
    return 'ヘルプ: ' + where + ' へ向かってください（' + r.what + '）。' + personName(o.sent.by) + 'から ' + C.timeText(o.sent.at);
  }
  // how a request stands, in words (for the one who asked, and for the lists)
  function reqWords(r) {
    var a = active(r), going = a.filter(function (e) { return !e.back; });
    if (r.state === 'cx') return '取り下げました（' + C.timeText(r.cx.at) + '）';
    if (r.state === 'done') return '終了（' + C.timeText(r.end.at) + '）';
    if (r.state === 'back') return names(a.map(function (e) { return e.sid; })) + ' が対応しました（本部に戻りました）';
    if (r.state === 'sent' || r.state === 'arr') {
      var came = going.filter(function (e) { return !!e.arr; }), onWay = going.filter(function (e) { return !e.arr; });
      return (onWay.length ? names(onWay.map(function (e) { return e.sid; })) + ' が向かいます' : '') + (onWay.length && came.length ? '。' : '') +
        (came.length ? names(came.map(function (e) { return e.sid; })) + ' が到着しました' : '');
    }
    if (r.state === 'ng') return '今は出せません' + (r.ans.msg ? '（' + r.ans.msg + '）' : '');
    return '本部総務の返事を待っています';
  }
  var top = { node: null, sig: '' };
  function topNow() {
    var slot = O.shell && typeof O.shell.slot === 'function' ? O.shell.slot('top') : null;
    if (!slot) return;
    var me = O.me(), lines = [], n = 0, flag = '';
    if (me && me.kind === 'staff' && !me.must && ready()) {
      var w = who(me), cur = O.shell.current(), h = help(), o = outOf(h, w);
      if (o) {
        flag = '(!)';
        if (cur !== 'now') lines.push({ key: 'out/' + o.req.hid + '/' + o.sent.at + '/' + (o.sent.arr ? 1 : 0) + (o.req.end ? 'e' : ''), alert: true, text: outWords(o), go: 'now', label: 'くわしく見る' });
      }
      if (hub.changedAt && cur !== 'now') lines.push({ key: 'chg/' + hub.changedAt, text: 'シフトが変わりました（' + C.timeText(hub.changedAt) + '）。', go: 'now', label: '「いま」で確かめる' });
      var mine = h.list.filter(function (r) { return r.by === w && (r.state === 'sent' || r.state === 'arr' || r.state === 'ng'); });
      if (mine.length && cur !== 'hq') lines.push({ key: 'mine/' + mine.map(function (r) { return r.hid + r.state + active(r).length; }).join(','), text: 'あなたのヘルプ申請: ' + reqWords(mine[0]) + (mine.length > 1 ? '（ほか' + (mine.length - 1) + '件）' : '') + '。', go: 'hq', label: '本部・ヘルプを開く' });
      if (me.soumu) {
        n = h.list.filter(function (r) { return r.state === 'new'; }).length;
        if (n && cur !== 'hq') lines.push({ key: 'new/' + n + '/' + h.list[0].at, alert: true, text: '新しいヘルプの申請が ' + n + '件あります。', go: 'hq', label: '本部・ヘルプを開く' });
      }
    }
    mark('help', n ? '(ヘルプ' + n + ')' : flag);
    // the marks on the items of the shell's menu: 本部 (new asks, 本部総務), いま (sent out to help)
    if (O.shell && typeof O.shell.badge === 'function') {
      O.shell.badge('hq', n ? (n > 99 ? '99+' : String(n)) : '', n ? '新しいヘルプの申請 ' + n + '件' : '');
      O.shell.badge('now', flag ? '!' : '', flag ? 'ヘルプの呼び出しがあります' : '');
    }
    var sig = JSON.stringify(lines);
    if (!top.node) top.node = el('div', { class: 'ops-shift-top' });
    if (lines.length && top.node.parentNode !== slot) slot.appendChild(top.node);
    if (!lines.length && top.node.parentNode) top.node.parentNode.removeChild(top.node);
    if (sig === top.sig) return;
    top.sig = sig;
    K.clear(top.node);
    lines.forEach(function (l) {
      top.node.appendChild(el('p', { class: 'ops-shift-line' + (l.alert ? ' alert' : ''), role: l.alert ? 'alert' : 'status' }, [
        el('span', { class: 'ops-shift-line-t', text: l.text }),
        el('a', { class: 'ops-shift-go', href: '#' + l.go, text: l.label })
      ]));
    });
  }
  function ackChange() { if (!hub.changedAt) return; hub.changedAt = 0; topNow(); touch(); }

  /* ---------------------------------------------------------------- writing */
  function denied(op, arg) { return O.can(op, undefined, arg) ? null : fail(MSG_NO); }
  function stamp(o) { if (C.sim()) o.sim = 1; return o; }
  function cleanSlot(v) {
    var k = own(KIND, v.k) ? v.k : 'post';
    return { p: String(v.p || ''), f: String(v.f || ''), t: String(v.t || ''), n: str(String(v.n || ''), LIMITS.name) || KIND_NAME[k] || '持ち場', sp: typeof v.sp === 'string' && SPOT.test(v.sp) ? v.sp : '',
      k: k, m: str(String(v.m || ''), LIMITS.memo), x: 0 };
  }
  function saveSlot(day, id, v) {
    var no = denied('shift:edit'), slot = cleanSlot(v || {});
    if (no) return Promise.reject(no);
    id = id || U.rid('m', 9);
    if (!C.ymdOk(day) || !readSlot(id, slot)) return Promise.reject({ outcome: 'invalid', code: 'slot', message: '入力内容を確認してください。' });
    var s = {};
    s[id] = slot;
    return S.update('opshift/' + day, { s: s, at: C.now(), by: who() }, { create: { v: 1, s: {} } }).then(function () { return { ok: true, id: id }; });
  }
  function markSlot(day, id, x) {
    var no = denied('shift:edit'), s = {};
    if (no) return Promise.reject(no);
    s[id] = { x: x };
    return S.update('opshift/' + day, { s: s, at: C.now(), by: who() });
  }
  function setStby(sid, st, m) {
    var no = denied('stby:edit', { sid: sid }), p = {};
    if (no && sid !== who()) return Promise.reject(no);
    p[sid] = { st: st === 'in' || st === 'out' ? st : '', at: C.now(), by: who(), m: str(String(m || ''), LIMITS.stbyMemo) };
    return S.update('opstby/' + today(), { p: p }, { create: { v: 1, p: {} } });
  }
  function helpUpdate(hid, fields, was) {
    var q = {};
    q[hid] = fields;
    return S.update('ophelp/' + today(), { q: q }, { create: { v: 1, q: {} }, was: was });
  }
  function askHelp(v) {
    var no = denied('help:new');
    if (no) return Promise.reject(no);
    var hid = U.rid('h', 11), now = C.now();
    var body = stamp({ by: who(), at: now, sp: typeof v.sp === 'string' && SPOT.test(v.sp) ? v.sp : '', where: str(String(v.where || ''), LIMITS.where), what: str(String(v.what || ''), LIMITS.what),
      n: Math.max(1, Math.min(LIMITS.people, Math.floor(+v.n || 1))), want: (Array.isArray(v.want) ? v.want : []).filter(function (x) { return ID.test(String(x)); }).slice(0, LIMITS.want), urg: v.urg === true });
    return helpUpdate(hid, body).then(function () { return { ok: true, hid: hid }; });
  }
  function send(hid, sids) {
    var no = denied('help:send'), sent = {}, now = C.now(), w = who();
    if (no) return Promise.reject(no);
    (sids || []).forEach(function (sid) { sent[sid] = { by: w, at: now, arr: 0, back: 0, x: 0 }; });
    if (!Object.keys(sent).length) return Promise.reject({ outcome: 'invalid', code: 'nobody', message: '送り出す人を選んでください。' });
    return helpUpdate(hid, { sent: sent });
  }
  function sentMark(hid, sid, field) { var sent = {}, e = {}; e[field] = C.now(); sent[sid] = e; return helpUpdate(hid, { sent: sent }); }
  function unsend(hid, sid) { var no = denied('help:send'); return no ? Promise.reject(no) : sentMark(hid, sid, 'x'); }
  function arrive(hid, sid) { return sentMark(hid, sid, 'arr'); }
  function back(hid, sid) { return sentMark(hid, sid, 'back'); }
  function refuse(hid, msg) { var no = denied('help:refuse'); return no ? Promise.reject(no) : helpUpdate(hid, { ans: { st: 'ng', msg: str(String(msg || ''), LIMITS.msg), by: who(), at: C.now() } }); }
  function end(hid) { var no = denied('help:end'); return no ? Promise.reject(no) : helpUpdate(hid, { end: { by: who(), at: C.now() } }); }
  function cancel(hid) { return helpUpdate(hid, { cx: { by: who(), at: C.now() } }); }

  /* ---------------------------------------------------------------- the checks of the store's writes */
  // (the table of ops-auth.js was asked first: opshift 本部総務, opstby and ophelp a 委員)
  function ruleShift(w) {
    if (!C.ymdOk(w.id)) return false;
    if (w.kind === 'remove') return true;
    var after = w.after, ids, i;
    if (!isObj(after) || after.v !== 1 || !isObj(after.s)) return false;
    ids = w.kind === 'update' ? (isObj(w.patch) && isObj(w.patch.s) ? Object.keys(w.patch.s) : []) : Object.keys(after.s);
    // (an update touches slots and the notes of the record: when, by whom, where it came from ('csv', 'sample', …))
    if (w.kind === 'update' && (!isObj(w.patch) || !onlyKeys(w.patch, ['s', 'at', 'by', 'src']))) return false;
    if (own(after, 'src') && (typeof after.src !== 'string' || after.src.length > 20)) return false;
    if (Object.keys(after.s).length > LIMITS.slots) return 'この日のコマが多すぎます（' + LIMITS.slots + 'コマまで）。';
    for (i = 0; i < ids.length; i++) {
      // (at the first asking the page may not have seen the day yet: a mark on a slot is judged with the stored one)
      if (w.kind === 'update' && w.stage === 'pre' && w.before === undefined && onlyKeys(w.patch.s[ids[i]], ['x'])) continue;
      if (!readSlot(ids[i], after.s[ids[i]])) return 'コマの内容を確認してください（人・開始・終了）。';
    }
    return true;
  }
  function ruleStby(w, me) {
    if (!C.ymdOk(w.id)) return false;
    if (w.kind !== 'update') return !!me && me.soumu;
    if (!me || !isObj(w.patch) || !onlyKeys(w.patch, ['p']) || !isObj(w.patch.p)) return false;
    if (!me.soumu && !O.phase.feat('hq')) return MSG_PHASE;
    if (w.id !== today()) return me.soumu ? '待機の出入りは、今日の分だけ記録できます。' : false;
    for (var sid in w.patch.p) if (own(w.patch.p, sid)) {
      var e = w.patch.p[sid];
      if (!ID.test(sid) || !isObj(e) || !onlyKeys(e, ['st', 'at', 'by', 'm'])) return false;
      if (e.st !== 'in' && e.st !== 'out' && e.st !== '') return false;
      if (e.by !== who(me) || typeof e.m !== 'string' || e.m.length > LIMITS.stbyMemo) return false;
      if (!near(e.at)) return MSG_CLOCK;
      if (sid !== who(me) && !O.can('stby:edit', me, { sid: sid })) return false;
    }
    return true;
  }
  function ruleHelp(w, me) {
    if (!C.ymdOk(w.id)) return false;
    if (w.kind !== 'update') return !!me && me.soumu;
    if (!me || !isObj(w.patch) || !onlyKeys(w.patch, ['q']) || !isObj(w.patch.q)) return false;
    if (!me.soumu && !O.phase.feat('hq')) return MSG_PHASE;
    if (w.id !== today()) return false;
    var commit = w.stage === 'commit', seen = w.before !== undefined, stored = isObj(w.before) && isObj(w.before.q) ? w.before.q : {}, mine = who(me), all = null, hid, r;
    for (hid in w.patch.q) if (own(w.patch.q, hid)) {
      var p = w.patch.q[hid], old = own(stored, hid) ? readReq(hid, stored[hid]) : null;
      if (!HID.test(hid) || !isObj(p)) return false;
      if (own(p, 'by')) {
        // a new request
        if (!O.can('help:new', me) || (seen && own(stored, hid))) return false;
        if (!onlyKeys(p, ['by', 'at', 'sp', 'where', 'what', 'n', 'want', 'urg', 'sim']) || p.by !== mine) return false;
        if (!near(p.at)) return MSG_CLOCK;
        if (typeof p.what !== 'string' || !p.what || p.what.length > LIMITS.what) return '内容を入力してください（' + LIMITS.what + '文字まで）。';
        if (typeof p.where !== 'string' || p.where.length > LIMITS.where || typeof p.sp !== 'string' || (p.sp && !SPOT.test(p.sp)) || (!p.sp && !p.where)) return '場所を入れてください。';
        if (!num(p.n) || p.n < 1 || p.n > LIMITS.people || Math.floor(p.n) !== p.n) return '人数は 1〜' + LIMITS.people + ' の数字にしてください。';
        if (!Array.isArray(p.want) || p.want.length > LIMITS.want || !p.want.every(function (x) { return typeof x === 'string' && ID.test(x); }) || typeof p.urg !== 'boolean') return false;
        if (own(p, 'sim') && p.sim !== 1) return false;
        continue;
      }
      // something added to a request that is there
      if (!onlyKeys(p, ['sent', 'ans', 'end', 'cx']) || !Object.keys(p).length) return false;
      if (seen && !old) return 'この申請は見つかりません。';
      if (own(p, 'sent')) {
        if (!isObj(p.sent) || !Object.keys(p.sent).length) return false;
        for (var sid in p.sent) if (own(p.sent, sid)) {
          var e = p.sent[sid], was = null;
          if (!ID.test(sid) || !isObj(e)) return false;
          if (old) old.sent.forEach(function (x) { if (x.sid === sid) was = x; });
          if (own(e, 'by')) {
            // 送り出す
            if (!O.can('help:send', me)) return false;
            if (!onlyKeys(e, ['by', 'at', 'arr', 'back', 'x']) || e.by !== mine || e.arr !== 0 || e.back !== 0 || e.x !== 0) return false;
            if (!near(e.at)) return MSG_CLOCK;
            if (!staffOf(sid)) return 'この人は、委員名簿にありません。';
            if (old && (old.end || old.cx)) return MSG_OVER;
            if (was && !was.x && !was.back) return personName(sid) + ' は、すでに送り出しています。';
            if (seen) {
              all = all || readHelp(w.before);
              r = outOf(all, sid);
              if (r && r.req.hid !== hid) return personName(sid) + ' は、ほかのヘルプに出ています。本部に戻ってから送り出してください。';
            }
            continue;
          }
          if (!onlyKeys(e, ['arr', 'back', 'x']) || Object.keys(e).length !== 1) return false;
          if (seen && (!was || was.x)) return 'この送り出しは見つかりません。';
          if (own(e, 'x')) {
            if (!O.can('help:send', me)) return false;
            if (!near(e.x)) return MSG_CLOCK;
            if (was && was.back) return 'この人は、もう本部に戻っています。';
            continue;
          }
          // 到着・本部に戻った: the person, the one who asked, or 本部総務 (before the page has seen the day, the stored one decides)
          if (!me.soumu && sid !== mine && !(old ? old.by === mine : !seen)) return false;
          if (!near(own(e, 'arr') ? e.arr : e.back)) return MSG_CLOCK;
          if (was && own(e, 'arr') && (was.arr || was.back)) return 'すでに記録されています。';
          if (was && own(e, 'back') && was.back) return 'すでに記録されています。';
        }
      }
      if (own(p, 'ans')) {
        if (!O.can('help:refuse', me)) return false;
        if (!isObj(p.ans) || !onlyKeys(p.ans, ['st', 'msg', 'by', 'at']) || p.ans.st !== 'ng' || p.ans.by !== mine || typeof p.ans.msg !== 'string' || p.ans.msg.length > LIMITS.msg) return false;
        if (!near(p.ans.at)) return MSG_CLOCK;
        if (old && old.state !== 'new' && old.state !== 'ng') return old.state === 'sent' || old.state === 'arr' ? 'すでに送り出しています。' : MSG_OVER;
      }
      if (own(p, 'end')) {
        if (!O.can('help:end', me)) return false;
        if (!isObj(p.end) || !onlyKeys(p.end, ['by', 'at']) || p.end.by !== mine) return false;
        if (!near(p.end.at)) return MSG_CLOCK;
        if (old && (old.end || old.cx)) return MSG_OVER;
      }
      if (own(p, 'cx')) {
        if (!isObj(p.cx) || !onlyKeys(p.cx, ['by', 'at']) || p.cx.by !== mine) return false;
        if (!near(p.cx.at)) return MSG_CLOCK;
        if (old && old.by !== mine && !me.soumu) return false;
        if (old && (old.state === 'sent' || old.state === 'arr')) return '送り出しの後は、取り下げられません。本部総務に伝えてください。';
        if (old && old.state !== 'new' && old.state !== 'ng') return MSG_OVER;
      }
      if (commit && !old) return 'この申請は見つかりません。';
    }
    return true;
  }

  /* ---------------------------------------------------------------- the part's life */
  function tick() {
    var me = O.me();
    if (!me || me.kind !== 'staff') return;
    if (hub.day && hub.day !== today()) { openHub(); touch(); return; }
    var m = Math.floor(C.now() / 60000);
    if (m !== hub.minute) { hub.minute = m; topNow(); }
  }
  function startPart(me) {
    stopPart();
    if (!me || me.kind !== 'staff') return;
    openHub();
    hub.timer = window.setInterval(tick, 5000);
  }
  function stopPart() {
    if (hub.timer) { window.clearInterval(hub.timer); hub.timer = 0; }
    closeDocs();
    Object.keys(hub.extra).forEach(function (d) { var x = hub.extra[d]; try { if (x.off) x.off(); } catch (e) { /* gone */ } });
    hub.extra = {}; hub.known = null; hub.mineSig = null; hub.changedAt = 0; hub.err = '';
    mark('help', '');
    top.sig = '';
    if (top.node) { K.clear(top.node); if (top.node.parentNode) top.node.parentNode.removeChild(top.node); }
  }
  O.on('route', function () { topNow(); });
  O.on('clock', function () { hub.memo = {}; tick(); touch(); });
  O.on('phase', function () { tick(); });
  O.on('roster', function () { hub.memo = {}; touch(); });

  /* ---------------------------------------------------------------- the screens (each in a file of its own) */
  var screens = {};
  function lazy(file, name) {
    return function (host, ctx) {
      var handle = null, gone = false, wait = el('p', { class: 'ops-wait', text: '読み込み中…' });
      host.appendChild(wait);
      O.load(file).then(function () {
        if (gone) return;
        K.clear(host);
        handle = screens[name](host, ctx) || null;
      }, function (e) {
        if (gone) return;
        K.clear(host);
        host.appendChild(K.note((e && e.outcome && e.message) || 'この画面を読み込めませんでした。ページを開き直してください。', 'err'));
      });
      return {
        refresh: function (why) { if (handle && handle.refresh) handle.refresh(why); },
        unmount: function () { gone = true; if (handle && handle.unmount) { try { handle.unmount(); } catch (e) { K.report(e); } } }
      };
    };
  }
  O.loadCss('ops-shift.css').then(null, U.noop);

  var api = {
    LIMITS: LIMITS, KIND: KIND, KIND_NAME: KIND_NAME, STATE_WORD: STATE_WORD, SEC_SHORT: SEC_SHORT, SOON: SOON, SPOT: SPOT,
    read: { slot: readSlot, shift: readShift, stby: readStby, req: readReq, help: readHelp },
    compute: { nowOf: nowOfIn, standby: standbyIn, overlaps: overlaps, outOf: outOf, state: reqState },
    day: function () { return hub.day; }, use: use, useDay: useDay, ready: ready, live: live, error: function () { return hub.err; }, docs: function () { return U.clone(hub.docs); },
    shift: shift, shiftGot: shiftGot, stby: stby, help: help, nowOf: nowOf, standby: standby, overlaps: function (day) { return overlaps(shift(day)); },
    slotsOf: function (sid, day) { return slotsOf(shift(day), sid); }, active: active, open: open,
    who: who, personName: personName, secWord: secWord, label: label, names: names, order: order,
    spotOf: spotOf, placeText: placeText, placeName: placeName, slotPlace: slotPlace, slotWords: slotWords, reqPlace: reqPlace, reqPlaceShort: reqPlaceShort, reqWords: reqWords, outWords: outWords,
    saveSlot: saveSlot, cancelSlot: function (day, id) { return markSlot(day, id, C.now()); }, restoreSlot: function (day, id) { return markSlot(day, id, 0); },
    setStby: setStby, askHelp: askHelp, send: send, unsend: unsend, arrive: arrive, back: back, refuse: refuse, end: end, cancel: cancel,
    mark: mark, sound: { on: soundOn, set: setSound, count: function () { return beeps; } }, soundBtn: soundBtn, changedAt: function () { return hub.changedAt; }, ackChange: ackChange,
    touch: touch, fail: fail, screens: screens, hmOf: hmOf, dayMin: dayMin
  };
  O.shift = api;

  O.register({
    id: 'shift', title: 'シフト', needs: [7, 8],
    collections: COLS,
    views: [
      { id: 'now', title: 'いま', mount: lazy('ops-shift-ui.js', 'now') },
      { id: 'shift', feat: 'shift', title: 'シフト', mount: lazy('ops-shift-ui.js', 'shift') },
      { id: 'hq', feat: 'hq', title: '本部・ヘルプ', mount: lazy('ops-shift-hq.js', 'hq') }
    ],
    rules: { opshift: ruleShift, opstby: ruleStby, ophelp: ruleHelp },
    setup: [{ id: 'shift', title: 'シフト', mount: lazy('ops-shift-ui.js', 'setup') }],
    start: startPart, stop: stopPart,
    api: api
  });
})();
