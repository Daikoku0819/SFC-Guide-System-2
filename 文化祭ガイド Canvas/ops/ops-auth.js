/* 文化祭ガイド Canvas 運営システム: ログイン・名簿・役割・だれが何をできるか。 */
/*
  window.OPS.auth and window.OPS.can. Who is using the page, and what they may do. Passwords: only the PBKDF2 value
  of ../members-crypto.js (MEMBERS_CRYPTO) is ever stored; a password itself lives in a field and in one function call.

  THE THREE ROSTERS
    members/<id>   the admin view's members (総務, サブリーダー, 企画責任者). READ ONLY here: never written.
    opstaff/<sid>  every committee member (a name, a section; member: the admin view's login ID when the person is in
                   members too). opspw/<sid>: the password value of a member who is not in members.
    opgroup/<gid>  the 企画団体 (one ID per group). opgpw/<gid>: its password value.
  One field takes every kind of ID. A 企画責任者 of the admin view enters here with the group's ID, not their own.

  OPS.auth.me()              null, or who is in:
                             { kind: 'group'|'staff', k: 'group'|'staff'|'member', id, gid, sid, mid, login, name,
                               role ('group' | 'staff' | a role of members), roleWord, sec, soumu (本部総務: 総務 and
                               技術セクションサブリーダー), gen (一般セクション), fac (備品の担当: 施設セクションサブ
                               リーダー and 本部総務), member (in members), persona ('group'|'staff'|'gen'|'fac'|'soumu'),
                               bid (the id on the board), projects, must (a new password must be chosen first), trial }
  OPS.auth.state()           'boot' | 'out' | 'must' | 'in'
  OPS.auth.login(id, pw, keep) / logout(words) / changeOwn(cur, next) / issue('group'|'staff', id) -> Promise
  OPS.auth.fresh()           the person's password was typed on this page within the last 10 minutes
  OPS.auth.enterAs({ k, id })    the trial only (役割を試す): in without a password
  OPS.auth.groups(), group(gid), staff(), staffBy(sid), staffName(sid), members() (staff only), rosterLive()
                             (the rosters while someone is in: they follow the store); people() -> Promise (read once)
  OPS.auth.roles             the roles of members (the same ids and words as live.js LIVE.roles)
  OPS.auth.rule(col, fn)     one more check of a collection's writes: fn(w, me) -> true or the words of the refusal
                             (asked after the table below; a collection with no check at all is never written)
  OPS.auth.seeding(fn)       the trial only: runs fn() (a Promise) with the checks open, for the sample data
  OPS.can(op, me, arg)       the one place that decides (the screens and the store's limitTo both ask it). op: 'view:<name>',
                             'work:start:<gid>', 'work:fix', 'lock:go', 'lock:done', 'lock:undo', 'lock:reopen', 'mv:out',
                             'mv:in', 'mv:void' (arg: { by, at }), 'stock:view', 'stock:adj', 'req:new:<gid>', 'req:answer',
                             'req:hand', 'shift:view', 'shift:edit', 'help:new', 'help:send', 'help:arrive' (arg: { sid, by }),
                             'stby:edit' (arg: { sid }), 'board:use', 'roster:*', 'import:*', 'cfg:*', 'data:*', 'trial:*'
*/
(function () {
  'use strict';
  var O = window.OPS, MC = window.MEMBERS_CRYPTO;
  if (!O || O.auth) return;
  var U = O.util, K = O.kit, S = O.store, el = K.el, isObj = U.isObj, own = U.own;

  /* ---------------------------------------------------------------- the roles of members (as live.js) */
  var ROLE_DEFS = [
    { id: 'soumu', word: '総務', sec: '' },
    { id: 'sl-gen', word: '一般セクションサブリーダー', sec: '一般セクション' },
    { id: 'sl-fac', word: '施設セクションサブリーダー', sec: '施設セクション' },
    { id: 'sl-stage', word: 'ステージセクションサブリーダー', sec: 'ステージセクション' },
    { id: 'sl-media', word: 'メディアセクションサブリーダー', sec: 'メディアセクション' },
    { id: 'sl-tech', word: '技術セクションサブリーダー', sec: '技術セクション' },
    { id: 'proj', word: '企画責任者', sec: '' },
    { id: 'sub', word: 'サブリーダー（セクション未設定）', sec: '' }
  ];
  var ROLE_BY = {};
  ROLE_DEFS.forEach(function (r, i) { ROLE_BY[r.id] = { word: r.word, sec: r.sec, order: i }; });
  function roleOk(r) { return typeof r === 'string' && own(ROLE_BY, r); }
  function soumuLike(r) { return r === 'soumu' || r === 'sl-tech'; }
  var roles = {
    choices: ROLE_DEFS.filter(function (r) { return r.id !== 'sub'; }).map(function (r) { return r.id; }),
    ok: roleOk,
    word: function (r) { return roleOk(r) ? ROLE_BY[r].word : ''; },
    order: function (r) { return roleOk(r) ? ROLE_BY[r].order : 99; },
    soumuLike: soumuLike,
    staff: function (r) { return roleOk(r) && r !== 'proj'; },
    section: function (r) { return roleOk(r) && !soumuLike(r) ? ROLE_BY[r].sec : ''; }
  };
  var SEC_WORD = { soumu: '総務', gen: '一般セクション', fac: '施設セクション', stage: 'ステージセクション', media: 'メディアセクション', tech: '技術セクション' };
  var SEC_OF_ROLE = { soumu: 'soumu', 'sl-gen': 'gen', 'sl-fac': 'fac', 'sl-stage': 'stage', 'sl-media': 'media', 'sl-tech': 'tech' };

  /* ---------------------------------------------------------------- the records, read as a reader must */
  var GID = /^[a-z0-9-]{2,12}$/, SID = /^s[a-z0-9-]{1,20}$/, MID = /^m[a-z0-9]{12}$/;
  var PW_HASH = /^pbkdf2-sha256\$\d{6,7}\$[A-Za-z0-9+\/]{22}==\$[A-Za-z0-9+\/]{43}=$/;
  function str(v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; }
  function normId(s) { return MC ? MC.normId(s) : null; }
  function groupRec(id, b) {
    if (!GID.test(String(id)) || !isObj(b)) return null;
    var code = typeof b.code === 'string' && /^[A-Z0-9-]{2,12}$/.test(b.code) && b.code.toLowerCase() === id ? b.code : null;
    var name = str(b.name, 40);
    if (!code || !name) return null;
    return { gid: id, code: code, name: name, kind: b.kind === 'class' ? 'class' : 'other',
      grade: typeof b.grade === 'number' && b.grade >= 1 && b.grade <= 6 && Math.floor(b.grade) === b.grade ? b.grade : 0,
      login: normId(b.login) || '', projects: Array.isArray(b.projects) ? b.projects.filter(function (x) { return typeof x === 'string' && /^[a-z0-9_-]{1,64}$/.test(x); }).slice(0, 10) : [],
      bid: typeof b.bid === 'string' && MID.test(b.bid) ? b.bid : '', off: b.off === true, note: str(b.note, 200), at: typeof b.at === 'number' ? b.at : 0 };
  }
  function staffRec(id, b) {
    if (!SID.test(String(id)) || !isObj(b)) return null;
    var name = str(b.name, 40);
    if (!name) return null;
    return { sid: id, no: str(b.no, 20), name: name, yomi: str(b.yomi, 60), sec: own(SEC_WORD, b.sec) ? b.sec : 'gen', post: str(b.post, 40),
      login: normId(b.login) || '', member: normId(b.member) || '', off: b.off === true, at: typeof b.at === 'number' ? b.at : 0 };
  }
  function memberRec(id, b) {
    if (!MID.test(String(id)) || !isObj(b)) return null;
    if (typeof b.login !== 'string' || !/^[a-z0-9._-]{3,32}$/.test(b.login) || !roleOk(b.role)) return null;
    if (typeof b.pw !== 'string' || !PW_HASH.test(b.pw) || typeof b.mustChange !== 'boolean') return null;
    var name = str(b.name, 40);
    if (!name) return null;
    return { mid: id, name: name, login: b.login, org: str(b.org, 40), role: b.role, projects: Array.isArray(b.projects) ? b.projects.filter(function (x) { return typeof x === 'string'; }).slice(0, 10) : [],
      pw: b.pw, mustChange: b.mustChange, pwAt: String(b.pwAt == null ? '' : b.pwAt) };
  }
  function pwRec(b) {
    if (!isObj(b)) return null;
    return { pw: typeof b.pw === 'string' && PW_HASH.test(b.pw) ? b.pw : '', mustChange: b.mustChange !== false, pwAt: String(b.pwAt == null ? '' : b.pwAt) };
  }
  function docsTo(docs, fn) {
    var out = [];
    (docs || []).forEach(function (x) { var r = null; try { r = fn(x.id, x.data); } catch (e) { r = null; } if (r) out.push(r); });
    return out;
  }

  /* ---------------------------------------------------------------- the rosters this page knows */
  var R = { groups: [], staff: [], members: [], live: { groups: false, staff: false, members: false } };
  var rosterOffs = [];
  function sortBy(list, key) { list.sort(function (a, b) { return a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0; }); return list; }
  function groupBy(gid) { for (var i = 0; i < R.groups.length; i++) if (R.groups[i].gid === gid) return R.groups[i]; return null; }
  function staffBy(sid) { for (var i = 0; i < R.staff.length; i++) if (R.staff[i].sid === sid) return R.staff[i]; return null; }
  function staffName(sid) { var s = staffBy(sid); return s ? s.name : String(sid || ''); }
  function stopRosters() { rosterOffs.forEach(function (off) { off(); }); rosterOffs = []; R.live = { groups: false, staff: false, members: false }; }
  function watchRosters() {
    stopRosters();
    if (!me) return;
    rosterOffs.push(S.watch({ col: 'opgroup' }, function (snap) {
      R.groups = sortBy(docsTo(snap.docs, groupRec), 'gid');
      R.live.groups = R.live.groups || snap.live;
      recheck('roster');
    }, U.noop));
    if (me.kind !== 'staff') return;
    rosterOffs.push(S.watch({ col: 'opstaff' }, function (snap) {
      R.staff = sortBy(docsTo(snap.docs, staffRec), 'sid');
      R.live.staff = R.live.staff || snap.live;
      recheck('roster');
    }, U.noop));
    rosterOffs.push(S.watch({ col: 'members' }, function (snap) {
      R.members = sortBy(docsTo(snap.docs, memberRec), 'login');
      R.live.members = R.live.members || snap.live;
      recheck('roster');
    }, U.noop));
  }

  /* ---------------------------------------------------------------- this device's memory of the login */
  var SKEY = 'canvas-ops:v1:s', FKEY = 'canvas-ops:v1:x:lf';
  function box(kind) { try { return kind === 'local' ? window.localStorage : window.sessionStorage; } catch (e) { return null; } }
  var memSession = null;
  function readSession() {
    var t = null, where = '';
    ['session', 'local'].forEach(function (k) {
      if (t) return;
      var b = box(k);
      try { var v = b && b.getItem(SKEY); if (v) { t = v; where = k; } } catch (e) { /* none */ }
    });
    var s = null;
    if (t) { try { s = JSON.parse(t); } catch (e) { s = null; } }
    if (!s) s = memSession;
    if (!isObj(s) || !/^(?:group|staff|member)$/.test(String(s.k)) || typeof s.id !== 'string') return null;
    if (where === 'local' && typeof s.exp === 'number' && O.clock.real() > s.exp) { clearSession(); return null; }
    return s;
  }
  function writeSession(s, keep) {
    memSession = s;
    var t = JSON.stringify(s);
    clearStored();
    var b = box(keep ? 'local' : 'session');
    try { if (b) b.setItem(SKEY, t); } catch (e) { /* this page's memory only */ }
  }
  function clearStored() { ['session', 'local'].forEach(function (k) { var b = box(k); try { if (b) b.removeItem(SKEY); } catch (e) { /* none */ } }); }
  function clearSession() { memSession = null; clearStored(); }
  // five failures in a row on this device: 30 seconds
  var memFails = { n: 0, until: 0 };
  function fails() {
    var b = box('local'), v = null;
    try { v = b ? JSON.parse(b.getItem(FKEY) || 'null') : null; } catch (e) { v = null; }
    if (!isObj(v) || typeof v.n !== 'number' || typeof v.until !== 'number') v = memFails;
    return { n: v.n, until: v.until };
  }
  function setFails(v) {
    memFails = v;
    var b = box('local');
    try { if (b) { if (v.n || v.until) b.setItem(FKEY, JSON.stringify(v)); else b.removeItem(FKEY); } } catch (e) { /* memory only */ }
  }

  /* ---------------------------------------------------------------- who is in */
  var me = null, state = 'boot', ownOffs = [], expectPwAt = null, verifiedAt = {}, seedOpen = 0;
  function publicMe() { return me ? U.clone(me) : null; }
  function build(k, rec, staffLink, extra) {
    var m = { kind: k === 'group' ? 'group' : 'staff', k: k, id: '', gid: '', sid: '', mid: '', login: '', name: '', role: '', roleWord: '', sec: '',
      soumu: false, gen: false, fac: false, member: false, persona: 'staff', bid: '', projects: [], must: false, trial: false };
    if (k === 'group') {
      m.id = m.gid = rec.gid; m.login = rec.login; m.name = rec.name; m.role = 'group'; m.roleWord = '企画団体'; m.persona = 'group';
      m.bid = rec.bid; m.projects = rec.projects.slice(); m.code = rec.code; m.groupKind = rec.kind;
    } else if (k === 'staff') {
      m.id = m.sid = rec.sid; m.login = rec.login; m.name = rec.name; m.role = 'staff'; m.sec = rec.sec;
      m.roleWord = '委員（' + SEC_WORD[rec.sec] + '）'; m.gen = rec.sec === 'gen'; m.persona = m.gen ? 'gen' : 'staff';
    } else {
      m.id = m.mid = rec.mid; m.login = rec.login; m.name = staffLink ? staffLink.name : rec.name; m.role = rec.role; m.roleWord = roles.word(rec.role);
      m.member = true; m.bid = rec.mid; m.sid = staffLink ? staffLink.sid : '';
      m.sec = staffLink ? staffLink.sec : (SEC_OF_ROLE[rec.role] || '');
      m.soumu = soumuLike(rec.role);
      m.gen = rec.role === 'sl-gen' || (!!staffLink && staffLink.sec === 'gen');
      m.fac = rec.role === 'sl-fac' || m.soumu;
      m.persona = m.soumu ? 'soumu' : rec.role === 'sl-fac' ? 'fac' : m.gen ? 'gen' : 'staff';
    }
    if (m.soumu) m.fac = true;
    if (extra) for (var x in extra) if (own(extra, x)) m[x] = extra[x];
    return m;
  }
  function stopOwn() { ownOffs.forEach(function (off) { off(); }); ownOffs = []; }
  function enter(m, session, keep) {
    me = m;
    state = m.must ? 'must' : 'in';
    if (session) writeSession(session, keep);
    stopOwn();
    watchRosters();
    watchOwn();
    O.emit('me', publicMe());
  }
  function logout(words) {
    var was = me;
    me = null;
    state = 'out';
    expectPwAt = null;
    verifiedAt = {};
    clearSession();
    stopOwn();
    stopRosters();
    R.groups = []; R.staff = []; R.members = [];
    if (K.cancelAsk) K.cancelAsk();
    // (the words first: the login screen that 'me' brings shows them)
    if (words) O.emit('say', words);
    O.emit('me', null);
    return was;
  }
  // the member's own records, watched: gone, 使用停止, or a password changed elsewhere ends the login
  function watchOwn() {
    if (!me) return;
    var s = readSession();
    function pwChanged(pwAt) {
      if (me.trial || !s) return false;
      var v = String(pwAt == null ? '' : pwAt);
      return v !== String(s.pwAt) && v !== String(expectPwAt);
    }
    function out(w) { logout(w || 'ログインの情報が変わったため、ログアウトしました。もう一度ログインしてください。'); }
    if (me.k === 'group') {
      ownOffs.push(S.watch({ doc: 'opgroup/' + me.gid }, function (snap) {
        if (!snap.live || !me) return;
        var r = snap.exists ? groupRec(me.gid, snap.data) : null;
        if (!r || r.off) { out('この団体の ID は使えなくなりました。本部に確認してください。'); return; }
        if (r.name !== me.name || !U.sameJson(r.projects, me.projects) || r.bid !== me.bid) { me.name = r.name; me.projects = r.projects.slice(); me.bid = r.bid; O.emit('me', publicMe()); }
      }, U.noop));
      ownOffs.push(S.watch({ doc: 'opgpw/' + me.gid }, function (snap) {
        if (!snap.live || !me) return;
        var p = snap.exists ? pwRec(snap.data) : null;
        if (!me.trial && (!p || !p.pw)) { out(); return; }
        if (p && pwChanged(p.pwAt)) out();
      }, U.noop));
    } else if (me.k === 'staff') {
      ownOffs.push(S.watch({ doc: 'opstaff/' + me.sid }, function (snap) {
        if (!snap.live || !me) return;
        var r = snap.exists ? staffRec(me.sid, snap.data) : null;
        if (!r || r.off || r.member) { out('この ID は使えなくなりました。総務に確認してください。'); return; }
        if (r.name !== me.name || r.sec !== me.sec) { var must = me.must, tr = me.trial; me = build('staff', r, null, { must: must, trial: tr }); O.emit('me', publicMe()); }
      }, U.noop));
      ownOffs.push(S.watch({ doc: 'opspw/' + me.sid }, function (snap) {
        if (!snap.live || !me) return;
        var p = snap.exists ? pwRec(snap.data) : null;
        if (!me.trial && (!p || !p.pw)) { out(); return; }
        if (p && pwChanged(p.pwAt)) out();
      }, U.noop));
    } else {
      ownOffs.push(S.watch({ doc: 'members/' + me.mid }, function (snap) {
        if (!snap.live || !me) return;
        var r = snap.exists ? memberRec(me.mid, snap.data) : null;
        if (!r || r.role === 'proj') { out('この ID は使えなくなりました。総務に確認してください。'); return; }
        if (pwChanged(r.pwAt) || (!me.trial && r.mustChange)) { out(); return; }
        if (r.role !== me.role) { var link = linkOf(r.login), tr = me.trial; me = build('member', r, link, { trial: tr }); O.emit('me', publicMe()); }
      }, U.noop));
    }
  }
  function linkOf(login) { for (var i = 0; i < R.staff.length; i++) if (R.staff[i].member === login) return R.staff[i]; return null; }
  // the rosters changed: a member linked to opstaff takes the name and section from there; 使用停止 there ends the login
  function recheck() {
    if (me && me.k === 'member' && R.live.staff) {
      var link = linkOf(me.login);
      if (link && link.off) { logout('この ID は使えなくなりました。総務に確認してください。'); return; }
      var sid = link ? link.sid : '', sec = link ? link.sec : (SEC_OF_ROLE[me.role] || ''), name = link ? link.name : me.name;
      if (sid !== me.sid || sec !== me.sec || name !== me.name) {
        var rec = null;
        for (var i = 0; i < R.members.length; i++) if (R.members[i].mid === me.mid) rec = R.members[i];
        if (rec) { var tr = me.trial; me = build('member', rec, link, { trial: tr }); O.emit('me', publicMe()); return; }
      }
    }
    O.emit('roster', null);
  }

  /* ---------------------------------------------------------------- logging in */
  var DUMMY = 'pbkdf2-sha256$600000$wEVmE5KNOmupHZ9GqzMxTw==$mdDcuAAlUPsVlDgJaau1By6B2DynBYUEfEPP2WWAFX8=';
  var WRONG = 'ID かパスワードが違います。';
  function refuse(outcome, message) { return { outcome: outcome, code: outcome, message: message }; }
  function quiet(p) { return p.then(null, function () { return []; }); }
  function lookUp() {
    return Promise.all([quiet(S.list('opgroup')), quiet(S.list('opstaff')), quiet(S.list('members'))]).then(function (a) {
      return { groups: docsTo(a[0], groupRec), staff: docsTo(a[1], staffRec), members: docsTo(a[2], memberRec) };
    });
  }
  function find(all, id) {
    var i;
    for (i = 0; i < all.groups.length; i++) if (all.groups[i].login === id) return { k: 'group', rec: all.groups[i] };
    for (i = 0; i < all.staff.length; i++) if (!all.staff[i].member && all.staff[i].login === id) return { k: 'staff', rec: all.staff[i] };
    for (i = 0; i < all.members.length; i++) if (all.members[i].login === id) {
      var link = null;
      for (var j = 0; j < all.staff.length; j++) if (all.staff[j].member === id) link = all.staff[j];
      return { k: 'member', rec: all.members[i], link: link };
    }
    return null;
  }
  function login(idRaw, pw, keep) {
    if (!MC || !MC.ok()) return Promise.reject(refuse('nocrypto', 'このブラウザではログインできません。'));
    var f = fails(), nowReal = O.clock.real();
    if (f.until > nowReal) return Promise.reject(refuse('wait', 'ログインに続けて失敗しました。' + Math.ceil((f.until - nowReal) / 1000) + '秒待ってから、もう一度お試しください。'));
    var id = normId(idRaw);
    pw = String(pw == null ? '' : pw);
    function failed() {
      var v = fails();
      v.n += 1;
      if (v.n >= 5) { v = { n: 0, until: O.clock.real() + 30000 }; }
      setFails(v);
      return refuse('wrong', WRONG);
    }
    return lookUp().then(function (all) {
      var hit = id ? find(all, id) : null;
      // an unknown ID costs as much as a wrong password: the password's value is worked out either way
      if (!hit || hit.rec.off || (hit.link && hit.link.off)) return MC.verifyPw(pw, DUMMY).then(function () { throw failed(); });
      var stored = hit.k === 'member' ? Promise.resolve({ pw: hit.rec.pw, mustChange: hit.rec.mustChange, pwAt: hit.rec.pwAt })
        : S.get((hit.k === 'group' ? 'opgpw/' + hit.rec.gid : 'opspw/' + hit.rec.sid)).then(pwRec, function () { return null; });
      return stored.then(function (p) {
        if (!p || !p.pw) return MC.verifyPw(pw, DUMMY).then(function () { throw failed(); });
        return MC.verifyPw(pw, p.pw).then(function (yes) {
          if (!yes) throw failed();
          setFails({ n: 0, until: 0 });
          if (hit.k === 'member' && hit.rec.role === 'proj') throw refuse('proj', '企画団体の ID でログインしてください。');
          if (hit.k === 'member' && p.mustChange) throw refuse('must-admin', '管理画面でパスワードを変えてから、もう一度ログインしてください。');
          var idOf = hit.k === 'group' ? hit.rec.gid : hit.k === 'staff' ? hit.rec.sid : hit.rec.mid;
          verifiedAt[hit.k + '/' + idOf] = O.clock.real();
          var exp = O.clock.at(O.clock.addDays(O.cfg().days.cl, 2));
          enter(build(hit.k, hit.rec, hit.link || null, { must: p.mustChange === true }), { k: hit.k, id: idOf, pwAt: p.pwAt, at: O.clock.real(), exp: exp }, keep === true);
          return { ok: true, state: state };
        });
      });
    });
  }
  // the login kept on this device, checked against the records as they are now
  function restore() {
    var s = readSession();
    if (!s) { state = 'out'; return Promise.resolve(false); }
    if (s.trial && !O.config.trial) { clearSession(); state = 'out'; return Promise.resolve(false); }
    var kept = false;
    try { var lb = box('local'); kept = !!(lb && lb.getItem(SKEY)); } catch (e) { kept = false; }
    function gone() { clearSession(); state = 'out'; return false; }
    var p;
    if (s.k === 'group') {
      p = Promise.all([S.get('opgroup/' + s.id), S.get('opgpw/' + s.id)]).then(function (a) {
        var r = a[0] ? groupRec(s.id, a[0]) : null, pwr = pwRec(a[1]);
        if (!r || r.off) return gone();
        if (!s.trial && (!pwr || !pwr.pw || String(pwr.pwAt) !== String(s.pwAt))) return gone();
        enter(build('group', r, null, { must: !s.trial && pwr.mustChange === true, trial: s.trial === true }), s, kept);
        return true;
      });
    } else if (s.k === 'staff') {
      p = Promise.all([S.get('opstaff/' + s.id), S.get('opspw/' + s.id)]).then(function (a) {
        var r = a[0] ? staffRec(s.id, a[0]) : null, pwr = pwRec(a[1]);
        if (!r || r.off || r.member) return gone();
        if (!s.trial && (!pwr || !pwr.pw || String(pwr.pwAt) !== String(s.pwAt))) return gone();
        enter(build('staff', r, null, { must: !s.trial && pwr.mustChange === true, trial: s.trial === true }), s, kept);
        return true;
      });
    } else {
      p = Promise.all([S.get('members/' + s.id), quiet(S.list('opstaff'))]).then(function (a) {
        var r = a[0] ? memberRec(s.id, a[0]) : null;
        if (!r || r.role === 'proj') return gone();
        if (!s.trial && (r.mustChange || String(r.pwAt) !== String(s.pwAt))) return gone();
        var link = null;
        docsTo(a[1], staffRec).forEach(function (x) { if (x.member === r.login) link = x; });
        if (link && link.off) return gone();
        enter(build('member', r, link, { trial: s.trial === true }), s, kept);
        return true;
      });
    }
    return p.then(null, function () { state = 'out'; return false; });
  }
  // the trial only: in as one of the people of the rosters, with no password (役割を試す)
  function enterAs(who) {
    if (!O.config.trial) return Promise.reject(refuse('denied', 'お試し版ではないため、使えません。'));
    if (!isObj(who) || !/^(?:group|staff|member)$/.test(String(who.k)) || typeof who.id !== 'string') return Promise.reject(refuse('invalid', '選び直してください。'));
    writeSession({ k: who.k, id: who.id, pwAt: '', at: O.clock.real(), trial: true }, false);
    if (me) { stopOwn(); stopRosters(); me = null; }
    return restore().then(function (yes) {
      if (!yes) { O.emit('me', null); throw refuse('gone', 'この人の記録が見つかりません。サンプルデータを入れてから、もう一度お試しください。'); }
      return { ok: true, state: state };
    });
  }

  /* ---------------------------------------------------------------- passwords: a new one of one's own, issuing */
  function pwPath() { return !me ? '' : me.k === 'group' ? 'opgpw/' + me.gid : me.k === 'staff' ? 'opspw/' + me.sid : ''; }
  function changeOwn(cur, next) {
    if (!me) return Promise.reject(refuse('denied', 'ログインしてください。'));
    if (me.trial) return Promise.reject(refuse('denied', '「役割を試す」で入っている間は、パスワードを変えられません。'));
    var path = pwPath(), key = me.k + '/' + me.id;
    if (!path) return Promise.reject(refuse('denied', 'この ID のパスワードは、管理画面で変えてください。'));
    if (!MC || !MC.ok()) return Promise.reject(refuse('nocrypto', 'このブラウザではパスワードを変えられません。'));
    next = String(next == null ? '' : next);
    var problem = MC.pwProblem(next, me.login, me.name);
    if (problem) return Promise.reject(refuse('invalid', problem));
    return S.get(path).then(function (b) {
      var p = pwRec(b);
      if (!p || !p.pw) throw refuse('gone', 'パスワードの記録が見つかりません。総務に確認してください。');
      // the password in use now: asked for, unless it was typed a moment ago (the first login with an issued one)
      var fresh = verifiedAt[key] && O.clock.real() - verifiedAt[key] < 10 * 60000;
      var known = cur == null && fresh ? Promise.resolve(true) : MC.verifyPw(String(cur == null ? '' : cur), p.pw);
      return known.then(function (yes) {
        if (!yes) throw refuse('wrong', '今のパスワードが違います。');
        verifiedAt[key] = O.clock.real();
        return MC.verifyPw(next, p.pw);
      }).then(function (same) {
        if (same) throw refuse('invalid', '今と同じパスワードは使えません。別のパスワードにしてください。');
        return MC.hashPw(next);
      }).then(function (hash) {
        var pwAt = O.clock.real();
        expectPwAt = pwAt;
        return S.update(path, { pw: hash, mustChange: false, pwAt: pwAt, by: 'g' }).then(function () {
          var s = readSession();
          var kept = false;
          try { var lb = box('local'); kept = !!(lb && lb.getItem(SKEY)); } catch (e) { kept = false; }
          if (s) { s.pwAt = pwAt; writeSession(s, kept); }
          if (me) { me.must = false; state = 'in'; stopOwn(); watchOwn(); O.emit('me', publicMe()); }
          return { ok: true };
        });
      });
    });
  }
  // 総務 issues a password: the words are given back once, for the screen; only their value is stored
  function issue(kind, id) {
    if (!can('roster:issue', me)) return Promise.reject(refuse('denied', 'パスワードを発行する権限がありません。'));
    if (!MC || !MC.ok()) return Promise.reject(refuse('nocrypto', 'このブラウザではパスワードを発行できません。'));
    var path = kind === 'group' && GID.test(String(id)) ? 'opgpw/' + id : kind === 'staff' && SID.test(String(id)) ? 'opspw/' + id : '';
    if (!path) return Promise.reject(refuse('invalid', '選び直してください。'));
    var pw = MC.genPassword();
    return MC.hashPw(pw).then(function (hash) {
      var body = { pw: hash, mustChange: true, pwAt: O.clock.real(), by: 's' };
      return S.update(path, body, { create: { v: 1, pw: '', mustChange: true, pwAt: 0, by: 's' } });
    }).then(function () { return { ok: true, pw: pw }; });
  }

  /* ---------------------------------------------------------------- who may do what (one place) */
  function isStaff(m) { return !!m && m.kind === 'staff' && !m.must; }
  function isGroup(m, gid) { return !!m && m.kind === 'group' && !m.must && (gid == null || m.gid === gid); }
  function isSoumu(m) { return isStaff(m) && m.soumu; }
  function isFac(m) { return isStaff(m) && m.fac; }
  function isGen(m) { return isStaff(m) && (m.gen || m.soumu); }
  var VIEW_WHO = {
    now: isStaff, work: function (m) { return isStaff(m) || isGroup(m); }, lock: isStaff, scan: isStaff, stock: isStaff,
    req: function (m) { return isGroup(m) || isFac(m); }, hq: isStaff, shift: isStaff,
    board: function (m) { return isGroup(m) || (isStaff(m) && m.member); },
    setup: isSoumu, me: function (m) { return !!m; }, menu: function (m) { return !!m && !m.must; }, trial: function () { return O.config.trial; }
  };
  function can(op, m, arg) {
    m = m === undefined ? me : m;
    op = String(op);
    var p = op.split(':'), a = p[0], b = p[1] || '', c = p.slice(2).join(':');
    arg = arg || {};
    if (a === 'trial') return O.config.trial === true;
    if (a === 'view') return own(VIEW_WHO, b) ? VIEW_WHO[b](m) : !!m && !m.must;
    if (a === 'pw') return !!m && !m.trial && (m.k === 'group' || m.k === 'staff');
    if (!m || m.must) return false;
    if (a === 'work') {
      if (b === 'start' || b === 'end' || b === 'report') return isGroup(m, c) || isSoumu(m);
      if (b === 'view') return isStaff(m) || isGroup(m, c);
      if (b === 'fix') return isSoumu(m);
      return false;
    }
    if (a === 'lock') {
      if (b === 'view') return isStaff(m) || isGroup(m, c || undefined);
      if (b === 'go' || b === 'done') return isGen(m);
      if (b === 'undo') return isSoumu(m) || (isGen(m) && !!arg.by && arg.by === m.sid);
      if (b === 'reopen' || b === 'assign') return isSoumu(m);
      return false;
    }
    if (a === 'mv') {
      if (b === 'out' || b === 'in') return isStaff(m);
      if (b === 'view') return isStaff(m) || isGroup(m, c);
      if (b === 'void') return isFac(m) || (isStaff(m) && !!arg.by && arg.by === m.sid && typeof arg.at === 'number' && O.clock.now() - arg.at <= 10 * 60000);
      return false;
    }
    if (a === 'stock') return b === 'view' ? isStaff(m) : (b === 'adj' || b === 'move') ? isFac(m) : false;
    if (a === 'req') {
      if (b === 'new' || b === 'cancel') return isGroup(m, c) || isSoumu(m);
      if (b === 'view') return isFac(m) || isGroup(m, c) || (isStaff(m) && !c);
      if (b === 'answer') return isFac(m);
      if (b === 'ready' || b === 'hand') return isStaff(m);
      return false;
    }
    if (a === 'shift') return b === 'view' ? isStaff(m) : b === 'edit' ? isSoumu(m) : false;
    if (a === 'help') {
      if (b === 'view' || b === 'new') return isStaff(m);
      if (b === 'send' || b === 'end' || b === 'refuse') return isSoumu(m);
      if (b === 'cancel') return isSoumu(m) || (isStaff(m) && !!arg.by && arg.by === m.sid);
      if (b === 'arrive' || b === 'back') return isSoumu(m) || (isStaff(m) && !!m.sid && (arg.sid === m.sid || arg.by === m.sid));
      return false;
    }
    if (a === 'stby') return b === 'edit' ? isSoumu(m) || (isStaff(m) && !!m.sid && arg.sid === m.sid) : isStaff(m);
    if (a === 'board') return VIEW_WHO.board(m);
    if (a === 'import') return /^(?:item|stock|alloc)$/.test(b) ? isFac(m) : isSoumu(m);
    if (a === 'roster' || a === 'cfg' || a === 'data' || a === 'sample') return isSoumu(m);
    return false;
  }

  /* ---------------------------------------------------------------- the checks of the store's writes */
  var PW_KEYS = { pw: 1, mustChange: 1, pwAt: 1, by: 1 };
  function ownPwWrite(w, m, key) {
    if (w.kind !== 'update' || !isObj(w.patch)) return false;
    for (var k in w.patch) if (own(w.patch, k) && !PW_KEYS[k]) return false;
    if (typeof w.patch.pw !== 'string' || !PW_HASH.test(w.patch.pw) || w.patch.mustChange !== false || w.patch.by !== 'g' || typeof w.patch.pwAt !== 'number') return false;
    if (w.stage === 'commit' && !w.before) return false;
    return !!verifiedAt[key] && O.clock.real() - verifiedAt[key] < 10 * 60000;
  }
  function soumuOnly(w, m) { return isSoumu(m); }
  function facOnly(w, m) { return isFac(m); }
  function staffOnly(w, m) { return isStaff(m); }
  var TABLE = {
    opcfg: function (w, m) { return w.id === 'trial' ? O.config.trial === true : w.id === 'main' && isSoumu(m); },
    opgroup: soumuOnly, opstaff: soumuOnly, opasg: soumuOnly, opzone: soumuOnly, opwfix: soumuOnly, opshift: soumuOnly,
    opgpw: function (w, m) { return isSoumu(m) || (!!m && m.k === 'group' && !m.trial && w.id === m.gid && ownPwWrite(w, m, 'group/' + m.gid)); },
    opspw: function (w, m) { return isSoumu(m) || (!!m && m.k === 'staff' && !m.trial && w.id === m.sid && ownPwWrite(w, m, 'staff/' + m.sid)); },
    opitem: facOnly, opalloc: facOnly, opadj: facOnly,
    opwork: function (w, m) { return isSoumu(m) || (isGroup(m, w.id) && w.kind === 'update'); },
    opreq: function (w, m) { return isSoumu(m) || (isGroup(m, w.id) && w.kind === 'update'); },
    oplock: function (w, m) { return isGen(m); },
    opmv: staffOnly, opans: staffOnly, opstby: staffOnly, ophelp: staffOnly
  };
  var extra = {};
  function rule(col, fn) {
    if (!S.COL_RE.test(String(col)) || typeof fn !== 'function') throw new TypeError('OPS.auth.rule');
    if (col === 'members') throw new TypeError('OPS.auth.rule: members is never written');
    (extra[col] || (extra[col] = [])).push(fn);
  }
  function check(w) {
    if (seedOpen > 0 && O.config.trial) return true;
    if (w.col === 'members') return 'メンバーの名簿は、管理画面で変えてください。';
    // outside the whole period the system is read only (本部総務 corrects; a password and the settings are not records)
    if (O.phase.now() === 'out' && !isSoumu(me) && !/^(?:opgpw|opspw|opcfg)$/.test(w.col)) return '運営システムの期間ではないため、変更できません。';
    var base = TABLE[w.col], more = extra[w.col] || [], r, snapshot = publicMe();
    if (!base && !more.length) return false;
    if (base) { r = base(w, me); if (r !== true) return r || false; }
    for (var i = 0; i < more.length; i++) { r = more[i](w, snapshot); if (r !== true) return r || false; }
    return true;
  }
  S.limitTo(check);
  function seeding(fn) {
    if (!O.config.trial) return Promise.reject(refuse('denied', 'お試し版ではないため、使えません。'));
    seedOpen += 1;
    var p;
    try { p = Promise.resolve(fn()); } catch (e) { p = Promise.reject(e); }
    return p.then(function (v) { seedOpen -= 1; return v; }, function (e) { seedOpen -= 1; throw e; });
  }
  // the checks a part gave when it registered (mod.rules)
  function takeRules(mod) { for (var col in mod.rules) if (own(mod.rules, col)) rule(col, mod.rules[col]); }
  O.mods.forEach(takeRules);
  O.on('register', takeRules);

  O.auth = {
    me: publicMe, state: function () { return state; }, login: login, logout: logout, restore: restore, enterAs: enterAs,
    changeOwn: changeOwn, issue: issue, roles: roles, SEC_WORD: SEC_WORD,
    // the password of the person who is in was typed on this page a moment ago (within 10 minutes)
    fresh: function () { if (!me) return false; var t = verifiedAt[me.k + '/' + me.id]; return !!t && O.clock.real() - t < 10 * 60000; },
    groups: function () { return U.clone(R.groups); }, group: function (gid) { var g = groupBy(gid); return g ? U.clone(g) : null; },
    staff: function () { return U.clone(R.staff); }, staffBy: function (sid) { var s = staffBy(sid); return s ? U.clone(s) : null; }, staffName: staffName,
    members: function () { return R.members.map(function (m) { return { mid: m.mid, name: m.name, login: m.login, role: m.role, org: m.org }; }); },
    rosterLive: function () { return U.clone(R.live); },
    // the people of the rosters as they are now, read once (no password values): for the trial's 役割を試す and the lists of 設定
    people: function () {
      return lookUp().then(function (all) {
        all.members = all.members.map(function (m) { return { mid: m.mid, name: m.name, login: m.login, role: m.role, org: m.org }; });
        return all;
      });
    },
    rule: rule, check: check, seeding: seeding, read: { group: groupRec, staff: staffRec, member: memberRec, pw: pwRec },
    GID: GID, SID: SID, MID: MID, PW_HASH: PW_HASH, normId: normId
  };
  O.can = can;
  O.me = publicMe;
})();
