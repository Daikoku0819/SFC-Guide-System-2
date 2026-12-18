/* 文化祭ガイド Canvas 運営システム: 設定（本部総務だけ）: 団体と委員の名簿・パスワードの発行・期間・データ。 */
/*
  The screen #setup and the two roster kinds of the CSV import (団体名簿, 委員名簿).

  SUB-TABS  団体 / 委員 / (what the parts give: mod.setup = [{ id, title, mount(host, ctx) }]) / 期間 / データ
  A PASSWORD is made by [パスワードを発行] (OPS.auth.issue), shown once on the screen and never again: only its PBKDF2
  value is stored; it is in no CSV, no download, no storage of the browser. The first login asks for a new one.
  A LOGIN ID is one name space over members (the admin view's), opstaff and opgroup: checked on every add, change and import.

  OPS.setup.ensureGroupDocs(gid)   the empty documents a new group needs (opgpw, opwork, opreq): a group may only add to
                                   documents that are there (the store's update), so 本部総務 makes them
  OPS.setup.ensureStaffDocs(sid)   the same for a committee member who is not in members (opspw)
  OPS.setup.tab(key)               opens a sub-tab of the screen that is open
  OPS.on('setupdata', fn({ node }))  the foot of データ, for the trial's sample data
*/
(function () {
  'use strict';
  var O = window.OPS;
  if (!O || O.setup) return;
  var K = O.kit, S = O.store, A = O.auth, C = O.csv, U = O.util, el = K.el, own = U.own;

  var SEC = [['soumu', '総務'], ['gen', '一般'], ['fac', '施設'], ['stage', 'ステージ'], ['media', 'メディア'], ['tech', '技術']];
  var SEC_BY_WORD = {}, SEC_WORD = {};
  SEC.forEach(function (s) { SEC_BY_WORD[s[1]] = s[0]; SEC_BY_WORD[s[1] + 'セクション'] = s[0]; SEC_WORD[s[0]] = s[1]; });
  var EMPTY = {
    opgpw: function () { return { v: 1, pw: '', mustChange: true, pwAt: 0, by: 's' }; },
    opspw: function () { return { v: 1, pw: '', mustChange: true, pwAt: 0, by: 's' }; },
    opwork: function () { return { v: 1, d: {} }; },
    opreq: function () { return { v: 1, q: {} }; }
  };
  function ensure(cols, id) {
    var p = Promise.resolve();
    cols.forEach(function (col) {
      p = p.then(function () { return S.get(col + '/' + id); }).then(function (b) { return b ? null : S.set(col + '/' + id, EMPTY[col]()); });
    });
    return p.then(function () { return { ok: true }; });
  }
  function ensureGroupDocs(gid) { return ensure(['opgpw', 'opwork', 'opreq'], gid); }
  function ensureStaffDocs(sid) { return ensure(['opspw'], sid); }
  function who() { var me = A.me(); return me ? (me.sid || me.id) : ''; }

  /* ---------------------------------------------------------------- what is stored now (for a check) */
  function loadRosters() {
    return A.people().then(function (all) {
      var logins = {};
      all.members.forEach(function (m) { logins[m.login] = { k: 'member', id: m.mid, word: '管理画面のメンバー' }; });
      all.staff.forEach(function (s) { if (!s.member && s.login) logins[s.login] = { k: 'staff', id: s.sid, word: '委員 ' + (s.no || s.sid.slice(1)) + ' ' }; });
      all.groups.forEach(function (g) { if (g.login) logins[g.login] = { k: 'group', id: g.gid, word: '団体 ' + g.code + ' ' }; });
      var gBy = {}, sBy = {}, mBy = {};
      all.groups.forEach(function (g) { gBy[g.gid] = g; });
      all.staff.forEach(function (s) { sBy[s.sid] = s; });
      all.members.forEach(function (m) { mBy[m.login] = m; });
      return { groups: all.groups, staff: all.staff, members: all.members, logins: logins, gBy: gBy, sBy: sBy, mBy: mBy };
    });
  }
  // a login ID that someone else has: the words, or ''
  function taken(ctx, login, k, id) {
    var o = ctx.logins[login];
    return o && !(o.k === k && o.id === id) ? 'ログインID「' + login + '」は、' + o.word + 'が使っています。' : '';
  }

  /* ---------------------------------------------------------------- a group and a member, from words (a form or a CSV row) */
  var KIND_WORD = { class: 'クラス', other: 'クラス以外' };
  function groupValue(c, ctx) {
    var p = [], code = String(c.code || '').toUpperCase();
    if (!/^[A-Z0-9-]{2,12}$/.test(code)) p.push('団体コードは、英数字とハイフンで2〜12文字にしてください。');
    var gid = code.toLowerCase();
    var name = String(c.name || '');
    if (!name) p.push('団体名がありません。'); else if (name.length > 40) p.push('団体名は40文字までです。');
    var kind = c.kind === 'クラス' || c.kind === 'class' ? 'class' : c.kind === 'クラス以外' || c.kind === 'other' ? 'other' : '';
    if (!kind) p.push('区分は「クラス」か「クラス以外」にしてください。');
    var grade = 0;
    if (c.grade) { if (/^[1-6]$/.test(String(c.grade).replace(/年$/, ''))) grade = +String(c.grade).replace(/年$/, ''); else p.push('学年は1〜6か、空にしてください。'); }
    var login = c.login ? A.normId(c.login) : gid;
    if (!login || !/^[a-z0-9._-]{3,32}$/.test(login)) { p.push('ログインIDは、英小文字・数字・「.」「_」「-」で3〜32文字にしてください。'); login = ''; }
    else { var t = taken(ctx, login, 'group', gid); if (t) p.push(t); }
    var projects = [];
    C.list(c.projects).forEach(function (x) {
      if (!O.data.project(x)) p.push('企画ID「' + x + '」は、ガイドの企画にありません。');
      else if (projects.indexOf(x) < 0) projects.push(x);
    });
    if (projects.length > 10) p.push('企画IDは10個までです。');
    var note = String(c.note || '');
    if (note.length > 200) p.push('メモは200文字までです。');
    return { problems: p, id: gid, login: login, value: { code: code, name: name, kind: kind, grade: grade, login: login, projects: projects, note: note } };
  }
  function staffValue(c, ctx) {
    var p = [], warn = [], no = String(c.no || '').toLowerCase();
    if (!/^[a-z0-9-]{1,20}$/.test(no)) p.push('委員番号は、英数字とハイフンで1〜20文字にしてください。');
    var sid = 's' + no;
    var name = String(c.name || '');
    if (!name) p.push('氏名がありません。'); else if (name.length > 40) p.push('氏名は40文字までです。');
    var sec = own(SEC_BY_WORD, c.sec) ? SEC_BY_WORD[c.sec] : own(SEC_WORD, c.sec) ? c.sec : '';
    if (!sec) p.push('セクションは「総務・一般・施設・ステージ・メディア・技術」のどれかにしてください。');
    var member = c.member ? A.normId(c.member) : '', login = '';
    if (c.member && !member) p.push('管理画面IDの形が違います。');
    if (member) {
      if (!ctx.mBy[member]) warn.push('管理画面に ID「' + member + '」がありません（管理画面でメンバーを登録すると、ログインできるようになります）。');
      ctx.staff.forEach(function (s) { if (s.member === member && s.sid !== sid) p.push('管理画面ID「' + member + '」は、委員 ' + s.no + ' に結び付いています。'); });
    } else {
      login = c.login ? A.normId(c.login) : '';
      if (!c.login) p.push('ログインID か 管理画面ID のどちらかを入れてください。');
      else if (!login || !/^[a-z0-9._-]{3,32}$/.test(login)) { p.push('ログインIDは、英小文字・数字・「.」「_」「-」で3〜32文字にしてください。'); login = ''; }
      else { var t = taken(ctx, login, 'staff', sid); if (t) p.push(t); }
    }
    var yomi = String(c.yomi || ''), post = String(c.post || ''), note = String(c.note || '');
    if (yomi.length > 60) p.push('よみは60文字までです。');
    if (post.length > 40) p.push('役職は40文字までです。');
    if (note.length > 200) p.push('メモは200文字までです。');
    return { problems: p, warn: warn, id: sid, login: login, value: { no: no, name: name, yomi: yomi, sec: sec, post: post, login: login, member: member, note: note } };
  }
  function diff(now, next, keys) {
    var out = {}, n = 0;
    keys.forEach(function (k) { if (!U.sameJson(now[k], next[k])) { out[k] = next[k]; n += 1; } });
    return n ? out : null;
  }
  var G_KEYS = ['code', 'name', 'kind', 'grade', 'login', 'projects', 'note'], S_KEYS = ['no', 'name', 'yomi', 'sec', 'post', 'login', 'member', 'note'];
  function saveGroup(gid, value, now) {
    if (!now) {
      var body = U.merge({ v: 1 }, value);
      body.bid = U.rid('m', 12); body.off = false; body.at = O.clock.real();
      return S.set('opgroup/' + gid, body).then(function () { return ensureGroupDocs(gid); });
    }
    var d = diff(now, value, G_KEYS);
    return (d ? S.update('opgroup/' + gid, d) : Promise.resolve()).then(function () { return ensureGroupDocs(gid); });
  }
  function saveStaff(sid, value, now) {
    var after = function () { return value.member ? { ok: true } : ensureStaffDocs(sid); };
    if (!now) {
      var body = U.merge({ v: 1 }, value);
      body.off = false; body.at = O.clock.real();
      return S.set('opstaff/' + sid, body).then(after);
    }
    var d = diff(now, value, S_KEYS);
    return (d ? S.update('opstaff/' + sid, d) : Promise.resolve()).then(after);
  }
  // the stored record in the words of the comparison (a field that is not stored reads as empty)
  function groupNow(g) { return { code: g.code, name: g.name, kind: g.kind, grade: g.grade, login: g.login, projects: g.projects, note: g.note }; }
  function staffNow(s, raw) { return { no: s.no, name: s.name, yomi: s.yomi, sec: s.sec, post: s.post, login: s.member ? '' : s.login, member: s.member, note: raw && typeof raw.note === 'string' ? raw.note : '' }; }

  /* ---------------------------------------------------------------- the two CSV kinds */
  function checkRows(rows, ctx, valueOf, byId, nowOf, keys, k) {
    var seen = {}, logins = {};
    rows.forEach(function (r) {
      var v = valueOf(r.c, ctx), p = v.problems.slice();
      if (seen[v.id]) p.push('同じ' + (k === 'group' ? '団体コード' : '委員番号') + 'が、' + seen[v.id] + '行目にもあります。');
      else seen[v.id] = r.n;
      if (v.login) { if (logins[v.login] && logins[v.login] !== v.id) p.push('ログインID「' + v.login + '」が、このファイルの中で重なっています。'); else logins[v.login] = v.id; }
      if (p.length) { r.state = 'err'; r.why = p.join(' '); return; }
      var now = byId[v.id] ? nowOf(byId[v.id]) : null;
      r.value = { id: v.id, value: v.value, now: now };
      r.state = !now ? 'add' : diff(now, v.value, keys) ? 'change' : 'same';
      r.why = (v.warn || []).join(' ');
    });
  }
  C.define({
    id: 'group', title: '団体名簿', who: 'import:group',
    lead: '団体コードで突き合わせます。ある団体は直し、ない団体は足します。CSV にない団体は変えません。パスワードは CSV に入れません（取り込みの後に、画面で発行します）。',
    cols: [
      { key: 'code', name: '団体コード', required: true }, { key: 'name', name: '団体名', required: true }, { key: 'kind', name: '区分', required: true },
      { key: 'grade', name: '学年' }, { key: 'login', name: 'ログインID', alias: ['ログイン ID'] }, { key: 'projects', name: '企画ID', alias: ['企画 ID'] }, { key: 'note', name: 'メモ' }
    ],
    sample: [['C-2A', '2年A組', 'クラス', '2', 'c-2a', 'c-2a', ''], ['B-ART', '美術部', 'クラス以外', '', 'b-art', 'b-art', ''], ['S-KEION', '軽音楽部', 'クラス以外', '', 's-keion', 's-keion', '']],
    load: loadRosters,
    check: function (rows, ctx) {
      checkRows(rows, ctx, groupValue, ctx.gBy, groupNow, G_KEYS, 'group');
      var inFile = {}, rest = 0;
      rows.forEach(function (r) { if (r.value) inFile[r.value.id] = 1; });
      ctx.groups.forEach(function (g) { if (!inFile[g.gid]) rest += 1; });
      return { notes: rest ? ['CSV にない団体 ' + rest + '（変えません）'] : [] };
    },
    writes: function (rows) {
      return rows.filter(function (r) { return r.state !== 'same'; }).map(function (r) {
        return { label: r.value.value.code, run: function () { return saveGroup(r.value.id, r.value.value, r.value.now); } };
      });
    },
    current: function (ctx) {
      return ctx.groups.map(function (g) { return [g.code, g.name, KIND_WORD[g.kind], g.grade ? String(g.grade) : '', g.login, g.projects.join(' '), g.note]; });
    },
    after: function () { return K.note('パスワードが未発行の団体は、上の一覧の「まとめて発行」で発行できます。'); }
  });
  C.define({
    id: 'staff', title: '委員名簿', who: 'import:staff',
    lead: '委員番号で突き合わせます。CSV にない委員は変えません。管理画面にいる人（総務・サブリーダー）は、管理画面IDを入れると、管理画面の ID とパスワードでログインします。',
    cols: [
      { key: 'no', name: '委員番号', required: true }, { key: 'name', name: '氏名', required: true }, { key: 'yomi', name: 'よみ' }, { key: 'sec', name: 'セクション', required: true },
      { key: 'post', name: '役職' }, { key: 'login', name: 'ログインID', alias: ['ログイン ID'] }, { key: 'member', name: '管理画面ID', alias: ['管理画面 ID'] }, { key: 'note', name: 'メモ' }
    ],
    sample: [['014', '委員14', 'いいん14', '一般', '', 's014', '', ''], ['001', '委員01', 'いいん01', '総務', '総務', '', 'soumu01', '']],
    load: function () {
      return Promise.all([loadRosters(), S.list('opstaff')]).then(function (a) {
        a[0].rawStaff = {};
        a[1].forEach(function (x) { a[0].rawStaff[x.id] = x.data; });
        return a[0];
      });
    },
    check: function (rows, ctx) {
      checkRows(rows, ctx, staffValue, ctx.sBy, function (s) { return staffNow(s, ctx.rawStaff[s.sid]); }, S_KEYS, 'staff');
      var inFile = {}, rest = 0, members = {};
      rows.forEach(function (r) {
        if (!r.value) return;
        inFile[r.value.id] = 1;
        var m = r.value.value.member;
        if (m && members[m]) { r.state = 'err'; r.why = '管理画面ID「' + m + '」が、このファイルの中で重なっています。'; r.value = null; }
        else if (m) members[m] = 1;
      });
      ctx.staff.forEach(function (s) { if (!inFile[s.sid]) rest += 1; });
      return { notes: rest ? ['CSV にない委員 ' + rest + '（変えません）'] : [] };
    },
    writes: function (rows) {
      return rows.filter(function (r) { return r.state !== 'same'; }).map(function (r) {
        return { label: r.value.value.no, run: function () { return saveStaff(r.value.id, r.value.value, r.value.now); } };
      });
    },
    current: function (ctx) {
      return ctx.staff.map(function (s) { var n = staffNow(s, ctx.rawStaff[s.sid]); return [s.no || s.sid.slice(1), n.name, n.yomi, SEC_WORD[n.sec], n.post, n.login, n.member, n.note]; });
    }
  });

  /* ---------------------------------------------------------------- the screen */
  var lastTab = 'group', openTab = null;
  function pwState(rec, pwBy, k) {
    if (rec.off) return K.state('none', '使用停止');
    if (k === 'staff' && rec.member) {
      var known = A.members().some(function (m) { return m.login === rec.member; });
      return known ? K.state('ok', '管理画面の ID（' + rec.member + '）') : K.state('warn', '管理画面に ' + rec.member + ' がありません');
    }
    var p = pwBy[k === 'group' ? rec.gid : rec.sid];
    if (!p || !p.pw) return K.state('warn', 'パスワード未発行');
    return p.mustChange ? K.state('go', '発行済み（まだ変えていません）') : K.state('ok', 'パスワード変更済み');
  }
  function unissued(rec, pwBy, k) {
    if (rec.off || (k === 'staff' && rec.member)) return false;
    var p = pwBy[k === 'group' ? rec.gid : rec.sid];
    return !p || !p.pw;
  }
  // the words of issued passwords: on the screen once, in no storage; gone when the box is closed or the screen changes
  function showIssued(host, list, back) {
    K.clear(host);
    var hid = K.nid('pwh');
    var close = K.btn('閉じる（パスワードを消す）', '', function () { K.clear(host); K.focusEl(back); });
    var box = el('div', { class: 'ops-pw', role: 'group', 'aria-labelledby': hid, tabindex: '-1' }, [
      el('p', { id: hid, class: 'adm-label', text: '発行したパスワード（' + list.length + '件）' }),
      K.note('この画面を閉じると、もう表示できません。書き写すか、その場で渡してください。最初のログインで、新しいパスワードに変えてもらいます。', 'warn'),
      list.length === 1
        ? K.dl([['名前', list[0].name], ['ID', list[0].login], ['パスワード', el('span', { class: 'ops-pw-v', text: list[0].pw })]])
        : el('div', { class: 'ops-scroll', tabindex: '0', role: 'group', 'aria-label': '発行したパスワードの表' }, el('table', { class: 'ops-table' }, [
          el('thead', null, el('tr', null, [el('th', { scope: 'col', text: '名前' }), el('th', { scope: 'col', text: 'ID' }), el('th', { scope: 'col', text: 'パスワード' })])),
          el('tbody', null, list.map(function (x) { return el('tr', null, [el('td', { text: x.name }), el('td', { text: x.login }), el('td', null, el('span', { class: 'ops-pw-v', text: x.pw }))]); }))
        ])),
      el('div', { class: 'ops-btns' }, close)
    ]);
    host.appendChild(box);
    K.focusEl(box);
  }
  function rosterTab(host, k) {
    var isG = k === 'group', word = isG ? '団体' : '委員';
    var pwBy = {}, offs = [];
    var sum = el('p', { class: 'ops-sum', role: 'status' }), msg = K.msgBox(), editor = el('div', { class: 'ops-panel' }), issued = el('div', { class: 'ops-panel' }), listBox = el('div');
    var addBtn = K.btn(word + 'を足す', 'primary', function () { edit(null); });
    var bulkBtn = K.btn('まとめて発行', '', function () { bulk(); });
    host.appendChild(sum);
    host.appendChild(el('div', { class: 'ops-btns' }, [addBtn, bulkBtn]));
    host.appendChild(msg);
    host.appendChild(issued);
    host.appendChild(editor);
    host.appendChild(K.sub(word + 'の一覧'));
    host.appendChild(listBox);
    host.appendChild(C.panel(k));
    offs.push(S.watch({ col: isG ? 'opgpw' : 'opspw' }, function (snap) {
      pwBy = {};
      snap.docs.forEach(function (x) { var p = A.read.pw(x.data); if (p) pwBy[x.id] = p; });
      draw();
    }, U.noop));
    // classes first (by grade and code), then the others; the committee by its number
    function recs() {
      if (!isG) return A.staff();
      return A.groups().sort(function (a, b) { var ka = (a.kind === 'class' ? '0' : '1') + a.code, kb = (b.kind === 'class' ? '0' : '1') + b.code; return ka < kb ? -1 : ka > kb ? 1 : 0; });
    }
    function idOf(r) { return isG ? r.gid : r.sid; }
    function draw() {
      var all = recs(), off = 0, un = 0;
      all.forEach(function (r) { if (r.off) off += 1; if (unissued(r, pwBy, k)) un += 1; });
      K.clear(sum);
      sum.appendChild(el('span', { text: word + ' ' + all.length + '（使用停止 ' + off + '）' }));
      sum.appendChild(un ? K.state('warn', 'パスワードが未発行 ' + un) : K.state('ok', 'パスワードが未発行 0'));
      bulkBtn.textContent = 'まとめて発行（未発行 ' + un + '）';
      if (un) bulkBtn.removeAttribute('aria-disabled'); else bulkBtn.setAttribute('aria-disabled', 'true');
      K.clear(listBox);
      if (!all.length) { listBox.appendChild(K.note(word + 'は、まだ登録されていません。「' + word + 'を足す」か、下の CSV の取り込みで登録してください。')); return; }
      listBox.appendChild(K.rows(all.map(function (r) {
        var line = isG ? r.code + ' ／ ID: ' + r.login + ' ／ ' + KIND_WORD[r.kind] + (r.grade ? ' ' + r.grade + '年' : '') + (r.projects.length ? ' ／ 企画: ' + r.projects.join(' ') : '')
          : '委員番号 ' + (r.no || r.sid.slice(1)) + ' ／ ' + A.SEC_WORD[r.sec] + (r.post ? ' ／ ' + r.post : '') + (r.member ? '' : ' ／ ID: ' + r.login);
        var btns = [K.btn('直す', 'adm-small', function () { edit(r); })];
        if (!(k === 'staff' && r.member) && !r.off) btns.push(K.btn('パスワードを発行', 'adm-small', function (b) { issueOne(r, b); }));
        btns.push(K.btn(r.off ? '使用を再開' : '使用停止', 'adm-small', function (b) { setOff(r, !r.off, b); }));
        btns.forEach(function (b) { b.setAttribute('aria-label', b.textContent + ': ' + r.name); });
        return [el('div', { class: 'ops-row-main' }, [el('span', { class: 'ops-row-t', text: r.name }), el('span', { class: 'ops-row-x', text: line }), pwState(r, pwBy, k)]), el('div', { class: 'ops-row-btns' }, btns)];
      })));
    }
    function issueOne(r, b) {
      var p = pwBy[idOf(r)];
      var sure = p && p.pw ? K.ask({ title: r.name + ' のパスワードを発行し直しますか', text: '今のパスワードは使えなくなります。ログインしている端末は、ログアウトになります。', yes: '発行し直す', danger: true }) : Promise.resolve(true);
      sure.then(function (yes) {
        if (!yes) return;
        K.run(b, msg, function () { return A.issue(k, idOf(r)); }, { busy: 'パスワードを作っています…', done: 'パスワードを発行しました。下に1回だけ表示しています。', fail: 'パスワードを発行できませんでした。' }).then(function (res) {
          if (res && res.pw) showIssued(issued, [{ name: r.name, login: r.login, pw: res.pw }], addBtn);
          res = null;
        });
      });
    }
    function bulk() {
      var todo = recs().filter(function (r) { return unissued(r, pwBy, k); });
      if (!todo.length) return;
      K.ask({ title: 'パスワードが未発行の' + word + ' ' + todo.length + '件に、まとめて発行しますか', text: '発行したパスワードは、この画面に1回だけ表示します。1件ごとに少し時間がかかります。', yes: '発行する' }).then(function (yes) {
        if (!yes) return;
        var out = [], failed = 0;
        K.run(bulkBtn, msg, function () {
          var p = Promise.resolve();
          todo.forEach(function (r, i) {
            p = p.then(function () {
              K.say(msg, 'パスワードを作っています… ' + (i + 1) + ' / ' + todo.length, 'busy');
              return A.issue(k, idOf(r)).then(function (res) { out.push({ name: r.name, login: r.login, pw: res.pw }); }, function (e) { failed += 1; if (e && e.outcome === 'denied') throw e; });
            });
          });
          return p.then(function () { if (!out.length) throw { outcome: 'failed', code: 'issue', message: 'パスワードを発行できませんでした。もう一度お試しください。' }; return { ok: true }; });
        }, { busy: 'パスワードを作っています…', done: function () { return out.length + '件のパスワードを発行しました。下に1回だけ表示しています。' + (failed ? failed + '件は発行できませんでした。' : ''); }, fail: 'パスワードを発行できませんでした。' }).then(function () {
          if (out.length) showIssued(issued, out, addBtn);
          out = [];
        });
      });
    }
    function setOff(r, off, b) {
      var sure = off ? K.ask({ title: r.name + ' を使用停止にしますか', text: 'この ID では、ログインできなくなります。記録は残ります。', yes: '使用停止にする', danger: true }) : Promise.resolve(true);
      sure.then(function (yes) {
        if (!yes) return;
        K.run(b, msg, function () { return S.update((isG ? 'opgroup/' : 'opstaff/') + idOf(r), { off: off }); }, { done: off ? '使用停止にしました。' : '使用を再開しました。' });
      });
    }
    function edit(r) {
      K.clear(editor);
      var fs = [], f = {}, hid = K.nid('edh');
      function add(key, field) { f[key] = field; fs.push(field); return field.node; }
      var nodes = [];
      if (isG) {
        if (!r) nodes.push(add('code', K.textField({ label: '団体コード', required: true, plain: true, hint: '英数字とハイフンで2〜12文字（例 C-2A）。作った後は変えられません。' })));
        nodes.push(add('name', K.textField({ label: '団体名', required: true, max: 40, value: r ? r.name : '' })));
        nodes.push(add('kind', K.selectField({ label: '区分', options: [{ value: 'クラス', label: 'クラス' }, { value: 'クラス以外', label: 'クラス以外' }], value: r ? KIND_WORD[r.kind] : 'クラス' })));
        nodes.push(add('grade', K.selectField({ label: '学年', options: [{ value: '', label: 'なし' }].concat([1, 2, 3, 4, 5, 6].map(function (n) { return { value: String(n), label: n + '年' }; })), value: r && r.grade ? String(r.grade) : '' })));
        nodes.push(add('login', K.textField({ label: 'ログインID', plain: true, value: r ? r.login : '', hint: '空なら、団体コードの小文字になります。' })));
        nodes.push(add('projects', K.textField({ label: '企画ID', plain: true, value: r ? r.projects.join(' ') : '', hint: 'ガイドの企画の ID。複数は空白で区切ります。' })));
        nodes.push(add('note', K.textField({ label: 'メモ', max: 200, value: r ? r.note : '' })));
      } else {
        if (!r) nodes.push(add('no', K.textField({ label: '委員番号', required: true, plain: true, hint: '英数字とハイフン（例 014）。作った後は変えられません。' })));
        nodes.push(add('name', K.textField({ label: '氏名', required: true, max: 40, value: r ? r.name : '' })));
        nodes.push(add('yomi', K.textField({ label: 'よみ', max: 60, value: r ? r.yomi : '' })));
        nodes.push(add('sec', K.selectField({ label: 'セクション', options: SEC.map(function (s) { return { value: s[1], label: s[1] }; }), value: r ? SEC_WORD[r.sec] : '一般' })));
        nodes.push(add('post', K.textField({ label: '役職', max: 40, value: r ? r.post : '', hint: '表示だけに使います（権限は変わりません）。' })));
        nodes.push(add('login', K.textField({ label: 'ログインID', plain: true, value: r && !r.member ? r.login : '', hint: '管理画面IDを入れる時は、空にします。' })));
        nodes.push(add('member', K.textField({ label: '管理画面ID', plain: true, value: r ? r.member : '', hint: '管理画面にいる人（総務・サブリーダー）は、その ID を入れます。' })));
      }
      var m2 = K.msgBox();
      var ok = el('button', { type: 'submit', class: 'btn primary', text: r ? '保存する' : '足す' });
      var form = el('form', { class: 'ops-form', novalidate: true, 'aria-labelledby': hid }, [
        el('h3', { class: 'adm-sub', id: hid, tabindex: '-1', text: r ? r.name + ' を直す' : word + 'を足す' })
      ].concat(nodes, [m2, el('div', { class: 'ops-btns' }, [ok, K.btn('やめる', '', function () { K.clear(editor); K.focusEl(addBtn); })])]));
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (K.firstProblem(fs, m2)) return;
        var c = {};
        for (var key in f) if (own(f, key)) c[key] = C.norm(f[key].get());
        if (r) { if (isG) c.code = r.code; else c.no = r.no || r.sid.slice(1); }
        K.run(ok, m2, function () {
          return (isG ? loadRosters() : Promise.all([loadRosters(), S.get('opstaff/' + (r ? r.sid : 's' + String(c.no).toLowerCase()))]).then(function (a) { a[0].raw = a[1]; return a[0]; })).then(function (ctx) {
            if (!isG) c.note = ctx.raw && typeof ctx.raw.note === 'string' ? ctx.raw.note : '';
            var v = isG ? groupValue(c, ctx) : staffValue(c, ctx);
            if (!r && (isG ? ctx.gBy[v.id] : ctx.sBy[v.id])) v.problems.unshift(isG ? 'この団体コードは、もう登録されています。' : 'この委員番号は、もう登録されています。');
            if (v.problems.length) throw { outcome: 'invalid', code: 'form', message: v.problems[0] };
            var now = r ? (isG ? groupNow(ctx.gBy[v.id] || r) : staffNow(ctx.sBy[v.id] || r, ctx.raw)) : null;
            return isG ? saveGroup(v.id, v.value, now) : saveStaff(v.id, v.value, now);
          });
        }, { done: r ? '保存しました。' : word + 'を足しました。' }).then(function (res) {
          if (!res) return;
          K.clear(editor);
          K.say(msg, r ? r.name + ' を保存しました。' : word + 'を足しました。パスワードは「パスワードを発行」で発行してください。', 'ok');
          K.focusEl(addBtn);
        });
      });
      editor.appendChild(form);
      K.focusEl(form.firstChild);
    }
    draw();
    return { refresh: function (why) { if (why === 'roster') draw(); }, unmount: function () { offs.forEach(function (off) { off(); }); K.clear(issued); K.clear(editor); } };
  }

  /* ---------------------------------------------------------------- 期間 */
  var DAY_ROWS = [['prepFrom', '準備期間の初日'], ['d0', '準備日0日目'], ['d1', '準備日1日目'], ['d2', '準備日2日目'], ['f1', '文化祭1日目'], ['f2', '文化祭2日目'], ['cl', '片付け日']];
  var FEAT_WORD = { work: '作業の報告', tool: '工具の貸出', lock: '鍵閉め', equip: '備品の貸出', req: '追加申請', shift: 'シフト', hq: '本部・ヘルプ', board: '掲示板' };
  function periodTab(host) {
    var c = O.cfg(), f = {}, fs = [], msg = K.msgBox();
    function fld(key, o) { o.plain = true; var x = K.textField(o); f[key] = x; fs.push(x); return x.node; }
    host.appendChild(el('p', { class: 'adm-lead', text: 'いまは ' + O.phase.word(O.phase.now()) + '（' + O.clock.dayText(O.phase.today()) + '）です。' + (O.cfgStored() ? '' : 'まだ保存された設定がないので、初めの値を出しています。') }));
    var days = el('div', { class: 'ops-grid' }, DAY_ROWS.map(function (d) { return fld(d[0], { label: d[1], type: 'date', required: true, value: c.days[d[0]] }); }));
    var win = el('div', { class: 'ops-grid' }, [
      fld('w1f', { label: '追加申請の受付: 準備日1日目 開始', type: 'time', required: true, value: c.win.d1 ? c.win.d1.from : '' }),
      fld('w1t', { label: '準備日1日目 終了', type: 'time', required: true, value: c.win.d1 ? c.win.d1.to : '' }),
      fld('w2f', { label: '追加申請の受付: 準備日2日目 開始', type: 'time', required: true, value: c.win.d2 ? c.win.d2.from : '' }),
      fld('w2t', { label: '準備日2日目 終了', type: 'time', required: true, value: c.win.d2 ? c.win.d2.to : '' }),
      fld('closeAt', { label: '終了報告の目安の時刻', type: 'time', required: true, value: c.closeAt, hint: 'この時刻を過ぎて終了報告がない団体を、一覧で目立たせます。' })
    ]);
    var notice = K.textField({ label: '全員へのお知らせ', rows: 3, max: 400, value: c.notice, hint: 'ログインした人の画面の上に出ます。' });
    var spot = K.checkbox('開始報告の前から、作業場所を見せる');
    spot.input.checked = c.showSpotBeforeStart;
    var ok = el('button', { type: 'submit', class: 'btn primary', text: '保存する' });
    var form = el('form', { class: 'ops-panel', novalidate: true }, [K.sub('日付'), days, K.sub('時刻'), win, K.sub('お知らせと表示'), notice.node, spot.node, msg, el('div', { class: 'ops-btns' }, ok)]);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (K.firstProblem(fs.concat([notice]), msg)) return;
      var d = {}, bad = '';
      DAY_ROWS.forEach(function (r) { d[r[0]] = C.date(f[r[0]].get()); if (!d[r[0]]) bad = bad || r[1] + 'の日付を確かめてください。'; });
      if (!bad && !(d.prepFrom <= d.d0 && d.d0 < d.d1 && d.d1 < d.d2 && d.d2 < d.f1 && d.f1 < d.f2 && d.f2 < d.cl)) bad = '日付の順番が違います（準備期間の初日 → 0日目 → 1日目 → 2日目 → 文化祭1日目 → 2日目 → 片付け日）。';
      var t = {};
      ['w1f', 'w1t', 'w2f', 'w2t', 'closeAt'].forEach(function (key) { t[key] = C.time(f[key].get()); if (!t[key]) bad = bad || f[key].label + 'の時刻を確かめてください。'; });
      if (!bad && !(t.w1f < t.w1t && t.w2f < t.w2t)) bad = '受付の開始は、終了より前にしてください。';
      if (bad) { K.say(msg, bad, 'err'); return; }
      var body = { days: d, win: { d1: { from: t.w1f, to: t.w1t }, d2: { from: t.w2f, to: t.w2t } }, closeAt: t.closeAt, notice: notice.get(), showSpotBeforeStart: spot.input.checked, at: O.clock.real(), by: who() };
      K.run(ok, msg, function () { return S.update('opcfg/main', body, { create: { v: 1 } }); }, { done: '期間の設定を保存しました。' });
    });
    host.appendChild(form);
    host.appendChild(K.sub('日の段階と、使う機能'));
    host.appendChild(el('div', { class: 'ops-scroll', tabindex: '0', role: 'group', 'aria-label': '日の段階と機能の表' }, el('table', { class: 'ops-table' }, [
      el('thead', null, el('tr', null, [el('th', { scope: 'col', text: '段階' })].concat(O.phase.FEATS.map(function (x) { return el('th', { scope: 'col', text: FEAT_WORD[x] }); })))),
      el('tbody', null, ['prep'].concat(O.phase.KEYS).map(function (ph) {
        return el('tr', null, [el('th', { scope: 'row', text: O.phase.word(ph) })].concat(O.phase.FEATS.map(function (x) { return el('td', { text: O.phase.feat(x, ph) ? '○ 使う' : '－' }); })));
      }))
    ])));
    host.appendChild(K.sub('貸出場所と本部'));
    host.appendChild(K.dl(O.data.locs().map(function (l) { return [l.name, (l.kinds.indexOf('tool') >= 0 ? '工具' : '備品') + 'の貸出場所']; }).concat([['本部', c.hq.name]])));
    host.appendChild(el('p', { class: 'adm-hint', text: '使う機能・貸出場所・本部の場所は、この画面ではまだ変えられません。' }));
    return null;
  }

  /* ---------------------------------------------------------------- データ */
  var CORE_COLS = ['opcfg', 'opgroup', 'opgpw', 'opstaff', 'opspw'];
  var COL_WORD = { opcfg: '設定', opgroup: '団体の名簿', opgpw: '団体のパスワード（計算した値）', opstaff: '委員の名簿（氏名）', opspw: '委員のパスワード（計算した値）',
    opasg: '教室・廊下の割り当て', opzone: '廊下の区画', opwork: '作業の報告', opwfix: '報告の代理・訂正', oplock: '鍵閉め', opitem: '備品・工具', opalloc: '申請済みの備品',
    opmv: '貸出・返却の台帳', opadj: '在庫の調整と移動', opreq: '追加申請', opans: '追加申請への答え', opshift: 'シフト', opstby: '本部の待機', ophelp: 'ヘルプ' };
  function cols() {
    var out = CORE_COLS.slice();
    O.mods.forEach(function (m) { m.collections.forEach(function (c) { if (out.indexOf(c) < 0 && !/^bd/.test(c)) out.push(c); }); });
    return out;
  }
  function dataTab(host) {
    var msg = K.msgBox(), countBox = el('div');
    var all = cols();
    host.appendChild(K.sub('保存されている数'));
    host.appendChild(el('div', { class: 'ops-btns' }, K.btn('数える', '', function (b) {
      K.run(b, msg, function () {
        return Promise.all(all.map(function (c) { return S.list(c).then(function (d) { return d.length; }, function () { return -1; }); })).then(function (n) {
          K.clear(countBox);
          countBox.appendChild(K.dl(all.map(function (c, i) { return [(COL_WORD[c] || c) + '（' + c + '）', n[i] < 0 ? '読めません' : n[i] + '件']; })));
          return { ok: true };
        });
      }, { busy: '数えています…', done: '', fail: '読み込めませんでした。' });
    })));
    host.appendChild(countBox);
    host.appendChild(K.sub('書き出し'));
    host.appendChild(el('p', { class: 'adm-hint', text: 'パスワードの記録（計算した値）と、管理画面のメンバーの名簿は、書き出しに入れません。' }));
    host.appendChild(el('div', { class: 'ops-btns' }, K.btn('全部を JSON で保存', '', function (b) {
      K.run(b, msg, function () {
        var list0 = all.filter(function (c) { return c !== 'opgpw' && c !== 'opspw'; }), out = { v: 1, at: O.clock.real(), cols: {} };
        return Promise.all(list0.map(function (c) { return S.list(c); })).then(function (a) {
          list0.forEach(function (c, i) { out.cols[c] = {}; a[i].forEach(function (x) { out.cols[c][x.id] = x.data; }); });
          return K.saveFile('ops-data-' + O.clock.ymd(O.clock.real()) + '.json', JSON.stringify(out, null, 1), 'application/json');
        });
      }, { busy: '集めています…', done: '保存しました。', fail: 'ファイルを保存できませんでした。' });
    })));
    host.appendChild(msg);
    var extra = el('div', { class: 'ops-panel' });
    host.appendChild(extra);
    O.emit('setupdata', { node: extra });
    host.appendChild(K.sub('データを消す'));
    host.appendChild(K.note('選んだ種類の記録を、すべて消します。元に戻せません。先に「全部を JSON で保存」で控えを取ってください。', 'warn'));
    var sel = K.selectField({ label: '消す種類', options: [{ value: '', label: '選んでください' }].concat(all.map(function (c) { return { value: c, label: (COL_WORD[c] || c) + '（' + c + '）' }; })), required: true });
    var word = K.textField({ label: '確認の言葉', plain: true, required: true, hint: '消す種類の英字の名前（例 opwork）を、そのまま打ってください。' });
    var msg2 = K.msgBox(), prog = el('p', { class: 'ops-progress', role: 'status' });
    var del = K.btn('この種類の記録をすべて消す', 'adm-danger', function (b) {
      if (K.firstProblem([sel, word], msg2)) return;
      var c = sel.get();
      if (word.get() !== c) { K.say(msg2, '確認の言葉が違います。「' + c + '」と打ってください。', 'err'); K.focusEl(word.input); return; }
      K.ask({ title: (COL_WORD[c] || c) + 'を、すべて消しますか', text: '元に戻せません。', yes: 'すべて消す', danger: true }).then(function (yes) {
        if (!yes) return;
        var n = 0;
        K.run(b, msg2, function () {
          return S.list(c).then(function (docs) {
            var p = Promise.resolve();
            docs.forEach(function (x, i) { p = p.then(function () { prog.textContent = (i + 1) + ' / ' + docs.length; return S.remove(c + '/' + x.id); }).then(function () { n += 1; }); });
            return p;
          }).then(function () { return { ok: true }; });
        }, { busy: '消しています…', done: function () { return n + '件を消しました。'; }, fail: '消せませんでした。' }).then(function () { prog.textContent = ''; word.set(''); });
      });
    });
    host.appendChild(el('div', { class: 'ops-form' }, [sel.node, word.node, msg2, prog, el('div', { class: 'ops-btns' }, del)]));
    host.appendChild(K.sub('文化祭が終わったら'));
    host.appendChild(K.note('氏名の入っている「委員の名簿（opstaff）」と「シフト（opshift）」は、文化祭の後に、控えを取ってから消してください。'));
    return null;
  }

  function mount(host, ctx) {
    var tabs = [{ key: 'group', label: '団体', draw: function (h) { return rosterTab(h, 'group'); } }, { key: 'staff', label: '委員', draw: function (h) { return rosterTab(h, 'staff'); } }];
    O.mods.forEach(function (m) {
      m.setup.forEach(function (t) {
        if (t && /^[a-z]{2,10}$/.test(String(t.id)) && typeof t.mount === 'function') tabs.push({ key: t.id, label: String(t.title || t.id), draw: function (h) { return t.mount(h, ctx); } });
      });
    });
    tabs.push({ key: 'period', label: '期間', draw: periodTab });
    tabs.push({ key: 'data', label: 'データ', draw: dataTab });
    var items = tabs.map(function (t) { return { key: t.key, label: t.label, id: 'ops-setup-t-' + t.key, controls: 'ops-setup-p' }; });
    var panelNode = el('div', { class: 'ops-panel', id: 'ops-setup-p', role: 'tabpanel', tabindex: '-1' });
    var handle = null;
    function leave() { var h = handle; handle = null; if (h && typeof h.unmount === 'function') { try { h.unmount(); } catch (e) { K.report(e); } } }
    function pick(key, focus) {
      var t = tabs.filter(function (x) { return x.key === key; })[0] || tabs[0], it = items.filter(function (x) { return x.key === t.key; })[0];
      leave();
      lastTab = t.key;
      K.selectIn(row, it.btn);
      K.clear(panelNode);
      panelNode.setAttribute('aria-labelledby', it.id);
      try { handle = t.draw(panelNode) || null; } catch (e) { K.report(e); panelNode.appendChild(K.note('この項目を表示できませんでした。', 'err')); }
      if (focus) K.focusEl(panelNode);
    }
    var row = K.tabRow('ops-subtabs', '設定の項目', items, function (key) { pick(key, false); });
    // (in the heading row beside 設定 on a PC)
    if (ctx && typeof ctx.headTabs === 'function') ctx.headTabs(row); else host.appendChild(row);
    host.appendChild(panelNode);
    pick(lastTab, false);
    openTab = function (key) { pick(key, true); };
    return {
      refresh: function (why) { if (handle && typeof handle.refresh === 'function') handle.refresh(why); },
      unmount: function () { leave(); openTab = null; }
    };
  }
  O.register({ id: 'setup', title: '設定', collections: CORE_COLS, views: [{ id: 'setup', title: '設定', mount: mount }] });
  O.setup = { ensureGroupDocs: ensureGroupDocs, ensureStaffDocs: ensureStaffDocs, tab: function (key) { if (openTab) openTab(key); }, cols: cols, COL_WORD: COL_WORD };
})();
