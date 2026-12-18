/* 文化祭ガイド Canvas 運営システム: お試し版だけの部品（日時を変える・役割を試す・サンプルデータ）。本番では読み込まない。 */
/*
  Loaded by the shell only when OPS_CONFIG.trial is true (the production page never asks for this file, and the store's
  checks refuse opcfg/trial, enterAs and seeding there whatever a page does).

  THE CLOCK (design §9.1)  opcfg/trial = { v: 1, mode: 'real' | 'run' | 'fix', off, t, at, by } is kept in the store, so
    a phone and a PC of the trial show the same "now". 'run': the chosen moment, going on at the real speed (off = the
    difference from the real clock); 'fix': the chosen moment, standing still (t). Every screen asks OPS.clock.now().
    When the real day is outside the period and nothing was chosen yet, the page opens #trial first.
  A ROLE (§9.2)  役割を試す: in as a person of the rosters without a password (OPS.auth.enterAs). The usual login
    (発行 → the first change of the password) can be tried as it is.
  THE SAMPLE (§9.3)  ops-sample.js (made by the tool make-sample.js; nobody real in it) is loaded when asked for and
    written one document after another, only when a person presses the button; what is stored already is left as it
    is, unless 上書きして入れ直す was chosen. Where members (the admin view's roster) holds anyone who is not of
    the sample, the sample's members are left out: a real roster is never mixed with made-up people.

  OPS.trial.setClock({ mode, day, time }), clockDoc(), seed({ overwrite, onProgress }) -> Promise<{ wrote, kept, failed, left }>,
  people() -> Promise<[{ k, id, label }]>, PRESETS
*/
(function () {
  'use strict';
  var O = window.OPS;
  if (!O || O.trial || !O.config.trial) return;
  var K = O.kit, S = O.store, A = O.auth, U = O.util, el = K.el;

  /* ---------------------------------------------------------------- the clock */
  var docKnown = false, docThere = false, asked = false, started = false;
  function apply(b) {
    if (U.isObj(b) && b.mode === 'fix' && typeof b.t === 'number') O.clock.set({ mode: 'fix', t: b.t });
    else if (U.isObj(b) && b.mode === 'run' && typeof b.off === 'number') O.clock.set({ mode: 'run', off: b.off });
    else O.clock.set(null);
  }
  function maybeOpen() {
    if (asked || !started || !docKnown) return;
    asked = true;
    // the real day is outside the period and no moment was chosen: the switch first (the festival is not today)
    if (!docThere && O.phase.of(O.clock.ymd(O.clock.real())) === 'out' && !String(window.location.hash || '').replace(/^#/, '')) O.shell.go('trial');
  }
  S.watch({ doc: 'opcfg/trial' }, function (snap) {
    if (snap.exists) { docThere = true; apply(snap.data); } else if (snap.live) apply(null);
    if (snap.live || snap.exists) { docKnown = true; maybeOpen(); }
  }, function () { docKnown = true; maybeOpen(); });
  O.on('started', function () { started = true; maybeOpen(); });
  function who() { var me = A.me(); return me ? (me.sid || me.id) : ''; }
  function setClock(o) {
    var body = { v: 1, mode: 'real', off: 0, t: 0, at: O.clock.real(), by: who() };
    if (o && (o.mode === 'run' || o.mode === 'fix')) {
      var t = O.clock.at(o.day, o.time);
      if (isNaN(t)) return Promise.reject({ outcome: 'invalid', code: 'time', message: '日付と時刻を確かめてください。' });
      body.mode = o.mode;
      if (o.mode === 'run') body.off = t - O.clock.real(); else body.t = t;
    }
    return S.set('opcfg/trial', body).then(function () { docThere = true; apply(body); return { ok: true }; });
  }
  var PRESETS = [
    { label: '準備期間の平日 16:00', day: '2026-10-14', time: '16:00' },
    { label: '準備日0日目 9:00', key: 'd0', time: '09:00' },
    { label: '準備日1日目 9:00', key: 'd1', time: '09:00' },
    { label: '準備日1日目 13:30（追加申請の受付中）', key: 'd1', time: '13:30' },
    { label: '準備日2日目 10:00', key: 'd2', time: '10:00' },
    { label: '文化祭1日目 9:00', key: 'f1', time: '09:00' },
    { label: '片付け日 9:00', key: 'cl', time: '09:00' },
    { label: '期間外（8/20）', day: '2026-08-20', time: '10:00' }
  ];
  function presetDay(p) { return p.key ? O.cfg().days[p.key] : p.day; }

  /* ---------------------------------------------------------------- the band under the header */
  var band = null, bandText = null;
  function bandNow() {
    var host = O.shell.slot('top');
    if (!host) return;
    if (!band) {
      bandText = el('span', { class: 'ops-trial-t' });
      band = el('p', { class: 'ops-trial-band', role: 'status' }, [bandText, el('a', { class: 'btn adm-small', href: '#trial', text: '日時を変える' })]);
      host.appendChild(band);
    }
    var me = A.me(), t = O.clock.now();
    var text = O.clock.sim() ? 'お試し: ' + O.clock.dayText(O.clock.ymd(t)) + O.clock.timeText(t) + ' として表示中' + (O.clock.state().mode === 'fix' ? '（時計は止めています）' : '') : 'お試し版（実際の時刻）';
    if (me && me.trial) text += ' ／ 役割を試しています: ' + me.roleWord + '（' + me.name + '）';
    if (bandText.textContent !== text) bandText.textContent = text;
  }
  ['tick', 'clock', 'me', 'phase', 'started', 'route'].forEach(function (ev) { O.on(ev, bandNow); });

  /* ---------------------------------------------------------------- #trial: 日時を変える */
  function mountTrial(host) {
    var msg = K.msgBox(), nowLine = el('p', { class: 'adm-lead', role: 'status' });
    function line() {
      var t = O.clock.now(), st = O.clock.state();
      nowLine.textContent = 'いまの表示: ' + O.clock.dayText(O.clock.ymd(t)) + O.clock.timeText(t) + '（' + O.phase.word(O.phase.now()) + '）' +
        (st.mode === 'real' ? ' 実際の時刻です。' : st.mode === 'fix' ? ' 時計は止めています。' : ' 選んだ時刻から、実際と同じ速さで進んでいます。');
    }
    line();
    host.appendChild(el('p', { class: 'adm-hint', text: 'お試し版だけの機能です。ここで選んだ日時は保存先に置くので、ほかの端末のお試し版も同じ「いま」になります。' }));
    host.appendChild(nowLine);
    var how = K.radios('時計の進み方', [{ value: 'run', label: '進める（実際と同じ速さ）' }, { value: 'fix', label: '止める（選んだ時刻のまま）' }]);
    how.set(O.clock.state().mode === 'fix' ? 'fix' : 'run');
    function choose(day, time, b, words) {
      return K.run(b, msg, function () { return setClock({ mode: how.get() || 'run', day: day, time: time }); }, { busy: '切り替えています…', done: words || '日時を切り替えました。', fail: '切り替えられませんでした。もう一度お試しください。' }).then(function (res) { line(); return res; });
    }
    host.appendChild(K.sub('すぐ選ぶ'));
    host.appendChild(how.node);
    host.appendChild(el('div', { class: 'ops-btns' }, PRESETS.map(function (p) {
      return K.btn(p.label, '', function (b) { choose(presetDay(p), p.time, b, p.label + ' に切り替えました。'); });
    })));
    host.appendChild(K.sub('日付と時刻を自分で入れる'));
    var t0 = O.clock.now();
    var dayF = K.textField({ label: '日付', type: 'date', required: true, plain: true, value: O.clock.ymd(t0) });
    var timeF = K.textField({ label: '時刻', type: 'time', required: true, plain: true, value: O.clock.hm(t0) });
    var setBtn = el('button', { type: 'submit', class: 'btn primary', text: 'この日時にする' });
    var form = el('form', { class: 'ops-form', novalidate: true }, [el('div', { class: 'ops-inline' }, [dayF.node, timeF.node]), el('div', { class: 'ops-btns' }, setBtn)]);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (K.firstProblem([dayF, timeF], msg)) return;
      var d = O.csv.date(dayF.get()), t = O.csv.time(timeF.get());
      if (!d || !t) { K.say(msg, '日付と時刻を確かめてください。', 'err'); return; }
      choose(d, t, setBtn);
    });
    host.appendChild(form);
    host.appendChild(K.sub('元に戻す'));
    host.appendChild(el('div', { class: 'ops-btns' }, K.btn('実際の時刻に戻す', '', function (b) {
      K.run(b, msg, function () { return setClock(null); }, { busy: '切り替えています…', done: '実際の時刻に戻しました。', fail: '切り替えられませんでした。' }).then(line);
    })));
    host.appendChild(msg);
    host.appendChild(el('div', { class: 'ops-btns' }, el('a', { class: 'btn', href: A.me() ? '#menu' : '#me', text: A.me() ? 'メニューへ戻る' : 'ログインの画面へ' })));
    return { refresh: function () { line(); } };
  }
  O.register({ id: 'trial', title: 'お試し', views: [{ id: 'trial', title: 'お試し: 日時を変える', mount: mountTrial }] });

  /* ---------------------------------------------------------------- the sample data */
  var ORDER = ['opcfg', 'opzone', 'opitem', 'opgroup', 'opgpw', 'opwork', 'opreq', 'opasg', 'opalloc', 'opstaff', 'opspw', 'members', 'opshift'];
  function wait(ms) { return new Promise(function (resolve) { window.setTimeout(resolve, ms); }); }
  function seed(opts) {
    opts = opts || {};
    var say = typeof opts.onProgress === 'function' ? opts.onProgress : U.noop;
    return O.load('ops-sample.js').then(function () {
      var docs = window.OPS_SAMPLE && Array.isArray(window.OPS_SAMPLE.docs) ? window.OPS_SAMPLE.docs.slice() : [];
      if (!docs.length) throw { outcome: 'failed', code: 'sample', message: 'サンプルデータを読み込めませんでした。' };
      docs.sort(function (a, b) {
        var ia = ORDER.indexOf(a.path.split('/')[0]), ib = ORDER.indexOf(b.path.split('/')[0]);
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      });
      var colsNeeded = [];
      docs.forEach(function (d) { var c = d.path.split('/')[0]; if (colsNeeded.indexOf(c) < 0) colsNeeded.push(c); });
      return A.seeding(function () {
        var have = {}, res = { wrote: 0, kept: 0, failed: 0, left: 0, total: docs.length, stopped: '' };
        // what is there already, read once per kind (a document that exists is not written again)
        var p = Promise.resolve();
        colsNeeded.forEach(function (c) {
          p = p.then(function () { return S.list(c); }).then(function (list) { list.forEach(function (x) { have[c + '/' + x.id] = 1; }); }, function () { /* read as empty */ });
        });
        function writeOne(d, i, n) {
          if (res.stopped) return null;
          say(i + 1, n);
          if (have[d.path] && !opts.overwrite) { res.kept += 1; return null; }
          var tries = 0;
          function once() {
            return S.set(d.path, U.clone(d.data)).then(function () { res.wrote += 1; }, function (e) {
              tries += 1;
              // the store asks for a pause: wait and go on (how many writes it takes in a short time is not known)
              if (e && (e.outcome === 'busy' || e.outcome === 'quota') && tries < 4) return wait(2000 * tries).then(once);
              res.failed += 1;
              if (e && /^(?:denied|stopped|offline|quota)$/.test(String(e.outcome))) res.stopped = e.message || '保存できませんでした。';
              return null;
            });
          }
          return once();
        }
        p = p.then(function () {
          // the admin view's own roster is never mixed with the sample: where members holds anyone who is not of the
          // sample, the sample's members are left out (not added, not written over)
          var mine = {}, real = false, k;
          docs.forEach(function (d) { if (/^members\//.test(d.path)) mine[d.path] = 1; });
          for (k in have) if (U.own(have, k) && /^members\//.test(k) && !mine[k]) real = true;
          var list = real ? docs.filter(function (d) { if (mine[d.path]) { res.left += 1; return false; } return true; }) : docs;
          res.total = list.length;
          var q = Promise.resolve();
          list.forEach(function (d, i) { q = q.then(function () { return writeOne(d, i, list.length); }); });
          return q;
        });
        return p.then(function () { return res; });
      });
    });
  }
  function seedBox(host, withOverwrite) {
    var msg = K.msgBox(), prog = el('p', { class: 'ops-progress', role: 'status' });
    function go(b, overwrite) {
      K.run(b, msg, function () {
        return seed({ overwrite: overwrite, onProgress: function (i, n) { prog.textContent = i + ' / ' + n; } }).then(function (res) {
          if (res.stopped && !res.wrote) throw { outcome: 'failed', code: 'seed', message: res.stopped };
          return res;
        });
      }, { busy: 'サンプルデータを入れています…', done: function (res) {
        return 'サンプルデータを入れました（書いた ' + res.wrote + '件・そのまま ' + res.kept + '件' + (res.failed ? '・失敗 ' + res.failed + '件。もう一度押すと、続きから入れられます' : '') + '）。' +
          (res.left ? '管理画面のメンバーの名簿があるため、サンプルのメンバー ' + res.left + '人は入れていません。' : '');
      }, fail: 'サンプルデータを入れられませんでした。もう一度お試しください。' }).then(function (res) {
        prog.textContent = '';
        if (res) O.emit('seeded', res);
      });
    }
    var btns = [K.btn('サンプルデータを入れる', 'primary', function (b) { go(b, false); })];
    if (withOverwrite) btns.push(K.btn('上書きして入れ直す', '', function (b) {
      K.ask({ title: 'サンプルデータを、上書きして入れ直しますか', text: '同じ名前の記録は、サンプルの中身に戻ります（団体と委員のパスワードは未発行に戻ります）。サンプルにない記録は、そのまま残ります。', yes: '上書きして入れ直す', danger: true }).then(function (yes) { if (yes) go(b, true); });
    }));
    host.appendChild(el('p', { class: 'adm-hint', text: '作り物の団体 57・委員 45・備品・割り当て・シフトを入れます（実在の人の名前は入っていません）。すでにある記録は変えません。' }));
    host.appendChild(el('div', { class: 'ops-btns' }, btns));
    host.appendChild(prog);
    host.appendChild(msg);
  }

  /* ---------------------------------------------------------------- 役割を試す */
  var SHORT = [
    ['member', 'soumu', '総務'], ['member', 'sl-tech', '技術セクションサブリーダー'], ['member', 'sl-gen', '一般セクションサブリーダー'], ['member', 'sl-fac', '施設セクションサブリーダー'],
    ['staff', 'gen', '一般セクションの委員'], ['staff', 'stage', 'ステージセクションの委員'], ['group', 'c-2a', '企画団体'], ['group', 'b-art', '企画団体']
  ];
  function people() {
    return A.people().then(function (all) {
      var out = [], used = {};
      function add(k, id, label) { if (used[k + '/' + id]) return; used[k + '/' + id] = 1; out.push({ k: k, id: id, label: label }); }
      SHORT.forEach(function (s) {
        var i;
        if (s[0] === 'member') { for (i = 0; i < all.members.length; i++) if (all.members[i].role === s[1]) { add('member', all.members[i].mid, s[2] + '（' + all.members[i].name + '）'); break; } }
        else if (s[0] === 'staff') { for (i = 0; i < all.staff.length; i++) if (!all.staff[i].member && !all.staff[i].off && all.staff[i].sec === s[1]) { add('staff', all.staff[i].sid, s[2] + '（' + all.staff[i].name + '）'); break; } }
        else { for (i = 0; i < all.groups.length; i++) if (all.groups[i].gid === s[1] && !all.groups[i].off) add('group', all.groups[i].gid, s[2] + ' ' + all.groups[i].name); }
      });
      var cut = out.length;
      all.members.forEach(function (m) { if (m.role !== 'proj') add('member', m.mid, A.roles.word(m.role) + '（' + m.name + '）'); });
      all.staff.forEach(function (s) { if (!s.member && !s.off) add('staff', s.sid, '委員・' + A.SEC_WORD[s.sec] + '（' + s.name + '）'); });
      all.groups.forEach(function (g) { if (!g.off) add('group', g.gid, '企画団体 ' + g.name); });
      out.cut = cut;
      return out;
    });
  }
  function tryBox(host, atLogin) {
    var hid = K.nid('tryh');
    var box = el('section', { class: 'ops-panel', 'aria-labelledby': hid }, [el('h3', { class: 'adm-sub', id: hid, text: 'お試し: 役割を試す' })]);
    host.appendChild(box);
    var body = el('div', { class: 'ops-panel' }, el('p', { class: 'adm-hint', text: '読み込み中…' }));
    // (the sample's own part stays when the list is drawn again, so that its last words stay on the screen)
    var seedHost = el('div', { class: 'ops-panel' });
    box.appendChild(body);
    box.appendChild(seedHost);
    function draw() {
      people().then(function (list) {
        K.clear(body);
        if (!list.length) {
          body.appendChild(K.note('名簿が空です。まずサンプルデータを入れると、いろいろな役割で試せます。'));
          if (atLogin && !seedHost.firstChild) seedBox(seedHost, false);
          return;
        }
        var sel = K.selectField({ label: '試す役割', options: list.map(function (x, i) { return { value: String(i), label: (i >= list.cut ? '名簿から: ' : '') + x.label }; }), hint: 'パスワードなしで、この人として入ります（お試し版だけ）。' });
        var msg = K.msgBox();
        var go = K.btn('この役割で入る', atLogin ? '' : 'primary', function (b) {
          var x = list[+sel.get()];
          if (!x) return;
          K.run(b, msg, function () { return A.enterAs({ k: x.k, id: x.id }); }, { busy: '切り替えています…', done: '', fail: '切り替えられませんでした。' }).then(function (res) { if (res && !atLogin) O.shell.go(O.shell.ids()[0] || 'me'); });
        });
        body.appendChild(sel.node);
        body.appendChild(el('div', { class: 'ops-btns' }, go));
        body.appendChild(msg);
      }, function () { K.clear(body); body.appendChild(K.note('名簿を読み込めませんでした。', 'err')); });
    }
    draw();
    var off = O.on('seeded', draw);
    return off;
  }
  var offLogin = null, offMenu = null;
  O.on('loginscreen', function (x) { if (offLogin) offLogin(); offLogin = tryBox(x.node, true); });
  O.on('menuscreen', function (x) { if (offMenu) offMenu(); offMenu = tryBox(x.node, false); });
  O.on('setupdata', function (x) {
    x.node.appendChild(K.sub('サンプルデータ（お試し版だけ）'));
    seedBox(x.node, true);
  });

  O.trial = { setClock: setClock, seed: seed, people: people, PRESETS: PRESETS };
})();
