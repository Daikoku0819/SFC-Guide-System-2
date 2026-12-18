/* 文化祭ガイド Canvas 運営システム: 部品「作業」の画面（#work・#lock・設定の「割り当て」）。ops-mod-work.js が、ログインの後に読み込む。 */
/*
  The screens of the part. Everything they show is worked out by OPS.work (ops-mod-work.js) from the records; every
  write goes through OPS.work too. Nothing is written from here directly except the two imports (教室割当, 廊下・区画),
  which go through the store like every other write.

  #work  企画団体   今日の作業（状態、[作業開始を報告する] [作業終了を報告する] [作業を再開する]、開始の取り消し）、開始の後に
                    今日の作業場所（言葉と地図）、鍵閉めの進み、借りている物、団体の QR
         委員・総務  その日の団体の一覧（数、絞り込み、PC は表・スマートフォンは行）、団体の詳しい画面、地図、書き出し。
                    本部総務: 代理・訂正（理由つき）、日付を変えて見る
  #lock  委員       教室別（鍵閉め待ち → 向かっています → 作業中 → 鍵閉め済み → 作業前）・団体別（終了報告 → 委員が向かった → 鍵閉め）・地図。
                    一般セクションと本部総務: [向かいます] [鍵を閉めました]（確認つき）、取り消し。本部総務: [開け直す] [担当を変える]
  設定 → 割り当て   今の割り当て（団体ごと）、CSV: 教室割当（→ opasg）、廊下・区画（→ opzone）

  HOW A SCREEN IS KEPT  The parts a person types in or has the focus on (the filters, a form, the buttons of the group's
  screen) are built once and stay; the lists are built again when a record changes, and the focus goes back to the
  same row's button. A state is always words with a mark (OPS.kit.state), never a colour alone.
*/
(function () {
  'use strict';
  var O = window.OPS, W = O && O.work;
  if (!O || !W || W.ui) return;
  var K = O.kit, S = O.store, A = O.auth, U = O.util, C = O.clock, el = K.el, own = U.own, doc = document;

  /* ---------------------------------------------------------------- words */
  function hm(ms, day) { return !day || C.ymd(ms) === day ? C.timeText(ms) : C.dayText(C.ymd(ms)) + C.timeText(ms); }
  function ago(ms, now) {
    var m = Math.max(0, Math.floor((now - ms) / 60000));
    return m < 60 ? m + '分' : Math.floor(m / 60) + '時間' + (m % 60) + '分';
  }
  function spotName(code) { var s = O.data.spot(code); return s.ok ? s.name : '（場所が見つかりません）'; }
  function spotNames(spots) { return spots.map(spotName).join('・'); }
  function person(sid) { return A.staffName(sid) || '委員'; }
  function dayWords(day) { return O.phase.word(O.phase.of(day)) + ' ' + C.dayText(day); }
  function toolPlace() {
    var names = O.data.locs().filter(function (l) { return l.kinds.indexOf('tool') >= 0; }).map(function (l) { return l.name; });
    return names.length ? names.join('・') : O.cfg().hq.name;
  }
  var LEGEND = { on: '作業中', warn: '鍵閉め待ち', go: '向かっています', ok: '鍵閉め済み' };
  var ROOM_KIND = { wait: 'warn', going: 'go', on: 'on', locked: 'ok', before: 'none' };
  // the state of a room in words: for a member of the committee (with who), or for a group (without)
  function roomWords(r, now, forGroup) {
    if (r.state === 'locked') return '鍵閉め済み ' + hm(r.lk.at, r.day) + (forGroup ? '' : '（' + person(r.lk.by) + '）');
    if (r.state === 'going') return forGroup ? '委員が向かっています' : '向かっています（' + person(r.go.by) + '）' + ago(r.since, now);
    if (r.state === 'wait') return forGroup ? '鍵閉めを待っています' : '終了報告あり・鍵閉め待ち ' + ago(r.since, now);
    if (r.state === 'on') return forGroup ? 'ほかの団体が作業中です' : '作業中（' + r.started + '団体中 ' + r.done + '団体が終了）';
    return '作業前';
  }
  function reopenWords(r) { return r.re ? '開け直し ' + hm(r.re.at, r.day) + (r.re.why ? '（' + r.re.why + '）' : '') : ''; }
  // the kids of a box, built again only when what they say changed (a live region is not read out twice)
  function setKids(box, key, build) {
    if (box.opsKey === key) return false;
    box.opsKey = key;
    K.clear(box);
    var kids = build();
    (Array.isArray(kids) ? kids : [kids]).forEach(function (n) { if (n) box.appendChild(n); });
    return true;
  }
  function show(node, on) { node.hidden = !on; }
  function gate(btn, label, ok) {
    if (ok) { btn.removeAttribute('aria-disabled'); if (btn.opsLabel) { btn.textContent = btn.opsLabel; } }
    else { if (!btn.opsLabel) btn.opsLabel = label; btn.setAttribute('aria-disabled', 'true'); btn.textContent = '確認中…'; }
  }
  // every screen of this file that is open is drawn again when the page becomes a PC or a phone
  var wideSubs = [];
  K.onWide(function () { wideSubs.slice().forEach(function (fn) { try { fn(); } catch (e) { K.report(e); } }); });
  function onWide(fn) { wideSubs.push(fn); return function () { var i = wideSubs.indexOf(fn); if (i >= 0) wideSubs.splice(i, 1); }; }
  // the day a member looks at: a select of the days of the period (the newest first), today marked
  function dayOptions() {
    var days = [], c = O.cfg().days, today = O.phase.today(), d = c.cl, n = 0;
    while (d >= c.prepFrom && n < 120) { days.push(d); d = C.addDays(d, -1); n += 1; }
    if (days.indexOf(today) < 0) days.unshift(today);
    return days.map(function (x) { return { value: x, label: C.dayText(x) + ' ' + O.phase.word(O.phase.of(x)) + (x === today ? '（今日）' : '') }; });
  }
  function dayField(value, onChange) { return K.selectField({ label: '日付を変えて見る', value: value, onChange: onChange, options: dayOptions() }); }

  /* ================================================================ #work: 企画団体 */
  function mountGroup(host, ctx) {
    var me = ctx.me, gid = me.gid, dead = false, map = null, qrOpen = false, lastState = '', writing = 0;
    ctx.setTitle('作業');
    var head = el('p', { class: 'ops-work-day' });
    var stateBox = el('div', { class: 'ops-work-state', tabindex: '-1', role: 'group', 'aria-label': '今日の作業の状態', 'aria-live': 'polite' });
    var notes = el('div', { class: 'ops-work-notes' });
    var msg = K.msgBox();
    var startBtn = K.btn('作業開始を報告する', 'primary ops-work-big', onStart);
    var endBtn = K.btn('作業終了を報告する', 'primary ops-work-big', onEnd);
    var resumeBtn = K.btn('作業を再開する', '', onResume);
    var undoBtn = K.btn('開始を取り消す（10分以内）', 'adm-small', onUndo);
    var hint = el('p', { class: 'adm-hint' });
    var acts = el('div', { class: 'ops-btns ops-work-acts' }, [startBtn, endBtn, resumeBtn, undoBtn]);
    var placeBox = el('div', { class: 'ops-work-place' });
    var mapHost = el('div', { class: 'ops-work-map' });
    var placeAfter = el('div', { class: 'ops-work-place' });
    var lockBox = el('div', { class: 'ops-work-lockline', 'aria-live': 'polite' });
    var toolBox = el('div', { class: 'ops-work-tools' });
    var qrBtn = K.btn('団体の QR を出す', '', onQr);
    var qrBox = el('div', { class: 'ops-work-qr', hidden: true });
    qrBtn.setAttribute('aria-expanded', 'false');
    host.appendChild(el('div', { class: 'ops-work ops-work-g' }, [
      head,
      K.sub('今日の作業'), stateBox, notes, acts, hint, msg, placeBox, mapHost, placeAfter, lockBox,
      K.sub('借りている物'), toolBox,
      K.sub('団体の QR'), el('p', { class: 'adm-hint', text: '貸出の窓口で見せると、委員がこの団体の受け渡しの画面を開けます。' }), el('div', { class: 'ops-btns' }, qrBtn), qrBox
    ]));

    function spotsNow() { return W.asgOf(gid, O.phase.today()).spots; }
    function write(b, task, words, after) {
      writing += 1;
      return K.run(b, msg, task, words).then(function (res) {
        writing -= 1;
        if (dead) return;
        // (what this page wrote has its own words: it is not said again as a change from elsewhere)
        if (W.ready()) lastState = W.dayOf(gid, O.phase.today()).state;
        if (!res) return;
        render();
        if (after) after();
        // the button that was pressed is gone with the new state: the focus goes to the state itself
        if (b.hidden) K.focusEl(stateBox);
      });
    }
    function onStart(b) {
      var day = O.phase.today();
      K.ask({ title: '作業開始を報告しますか', text: C.dayText(day) + ' の作業を始めます。', yes: '開始を報告する' }).then(function (yes) {
        if (!yes || dead) return;
        write(b, function () { return W.start(gid); }, { busy: '報告しています…', done: function (r) { return '作業開始を報告しました（' + C.timeText(r.at) + '）。'; }, fail: '報告できませんでした。もう一度お試しください。' });
      });
    }
    function onEnd(b) {
      var spots = spotsNow(), t = W.tools(gid);
      var text = (spots.length ? spotNames(spots) + 'の作業を終了します。' : '今日の作業を終了します。') + '工具は返しましたか。' +
        (t.known && t.tools ? '未返却の工具があります（' + t.words.join('、') + '）。' : '');
      K.ask({ title: '作業終了を報告しますか', text: text, yes: '終了を報告する' }).then(function (yes) {
        if (!yes || dead) return;
        write(b, function () { return W.end(gid); }, { busy: '報告しています…', done: function (r) { return '作業終了を報告しました（' + C.timeText(r.at) + '）。'; }, fail: '報告できませんでした。もう一度お試しください。' });
      });
    }
    function onResume(b) {
      K.ask({ title: '作業を再開しますか', text: '終了の報告を取り消して、作業中に戻します。鍵を閉める前だけできます。', yes: '再開する' }).then(function (yes) {
        if (!yes || dead) return;
        write(b, function () { return W.resume(gid); }, { busy: '報告しています…', done: '作業を再開しました。', fail: '再開できませんでした。もう一度お試しください。' });
      });
    }
    function onUndo(b) {
      K.ask({ title: '開始の報告を取り消しますか', text: '間違えて報告した時だけ使います。', yes: '取り消す', danger: true }).then(function (yes) {
        if (!yes || dead) return;
        write(b, function () { return W.cancelStart(gid); }, { busy: '取り消しています…', done: '開始の報告を取り消しました。', fail: '取り消せませんでした。もう一度お試しください。' });
      });
    }
    function onQr() {
      qrOpen = !qrOpen;
      qrBtn.setAttribute('aria-expanded', qrOpen ? 'true' : 'false');
      qrBtn.textContent = qrOpen ? '団体の QR を閉じる' : '団体の QR を出す';
      qrBox.hidden = !qrOpen;
      if (!qrOpen) return;
      if (qrBox.firstChild) { qrSeen(); return; }
      var code = O.qr && me.code ? O.qr.code('G', me.code) : null;
      if (!code) { qrBox.appendChild(K.note('QR を作れませんでした。団体コード（' + (me.code || '') + '）を口頭で伝えてください。', 'warn')); return; }
      qrBox.appendChild(el('p', { class: 'adm-hint', role: 'status', text: 'QR を作っています…' }));
      O.qr.make(code).then(function (q) {
        if (dead) return;
        K.clear(qrBox);
        qrBox.appendChild(q.svg({ px: 220, label: me.name + ' の QR コード' }));
        qrBox.appendChild(el('p', { class: 'ops-work-code', text: code }));
        qrSeen();
      }, function () {
        if (dead) return;
        K.clear(qrBox);
        qrBox.appendChild(K.note('QR を作れませんでした。団体コード（' + me.code + '）を口頭で伝えてください。', 'warn'));
      });
    }
    // the QR opens below the button, at the foot of the page: bring it onto the screen (above the bar at the foot), or the press seems to do nothing
    function qrSeen() { if (!qrOpen) return; try { qrBox.scrollIntoView({ block: 'center' }); } catch (e) { /* an old browser */ } }
    function mapNow(spots) {
      if (!spots) { if (map) { map.remove(); map = null; } return; }
      if (!map) map = O.map.draw(mapHost, { spots: spots, mode: 'one' });
      else map.update({ spots: spots, mode: 'one' });
    }
    function render() {
      if (dead) return;
      var now = C.now(), day = C.ymd(now), ok = W.ready(), cfg = O.cfg();
      head.textContent = me.name + '　' + dayWords(day);
      if (!ok) {
        setKids(stateBox, 'wait:' + W.error(), function () { return W.error() ? K.note(W.error(), 'err') : el('p', { class: 'adm-hint', text: '読み込んでいます…' }); });
        [startBtn, endBtn, resumeBtn, undoBtn, hint].forEach(function (n) { show(n, false); });
        return;
      }
      var d = W.dayOf(gid, day, now), a = W.asgOf(gid, day), locked = W.lockedRooms(gid, day), ro = !!ctx.readOnly;
      var canUndo = d.state === 'on' && d.s.src === 'g' && now - d.s.at <= W.UNDO;
      // ---- the state, in words
      var bySoumu = function (m) { return m && m.src === 'f' ? '（本部が記録）' : ''; };
      setKids(stateBox, [d.state, d.s && d.s.at, d.e && d.e.at, d.s && d.s.src, d.e && d.e.src].join('|'), function () {
        if (d.state === 'none') return el('p', null, K.state('none', 'まだ開始していません'));
        var line = [K.state('ok', '作業開始 ' + C.timeText(d.s ? d.s.at : d.e.at) + bySoumu(d.s))];
        if (d.state === 'done') line.push(K.state('ok', '作業終了 ' + C.timeText(d.e.at) + bySoumu(d.e)));
        else line.push(K.state('on', '作業中'));
        return el('p', { class: 'ops-sum' }, line);
      });
      // ---- what can be pressed now
      var hadFocus = doc.activeElement;
      show(startBtn, !ro && d.state === 'none');
      show(endBtn, !ro && d.state === 'on');
      show(resumeBtn, !ro && d.state === 'done' && !locked.length);
      show(undoBtn, !ro && canUndo);
      if (hadFocus && hadFocus.hidden && acts.contains(hadFocus)) K.focusEl(stateBox);
      var showPlace = d.state !== 'none' || cfg.showSpotBeforeStart;
      hint.textContent = d.state === 'none' && a.has && !showPlace ? '開始を報告すると、今日の作業場所を表示します。'
        : d.state === 'done' && !locked.length ? 'まだ作業がある時は、再開できます（鍵を閉める前だけ）。' : '';
      show(hint, !ro && !!hint.textContent);
      // ---- notes: no place, no work today, the place changed, a room already locked
      var changedAt = d.s && a.has && a.at > d.s.at && C.ymd(a.at) === day ? a.at : 0;
      setKids(notes, [a.has, a.none, a.any, a.note, changedAt, locked.join(','), d.state, d.future, ro].join('|'), function () {
        var out = [];
        if (a.none) out.push(K.note('今日は作業の予定がありません。' + (a.note ? '（' + a.note + '）' : '')));
        else if (!a.has) out.push(K.note('今日の作業場所は登録されていません。本部に確認してください。', 'warn'));
        if (changedAt) out.push(K.note('作業場所が変わりました（' + C.timeText(changedAt) + '）。下の場所を確かめてください。', 'warn'));
        if (locked.length && d.state !== 'done') out.push(K.note(locked.map(function (id) { return spotName('p:' + id); }).join('・') + 'は、鍵閉め済みです。作業をする時は、本部に連絡してください。', 'warn'));
        if (d.future) out.push(K.note('この端末の時計より先の時刻の報告があります。端末の時計を確かめてください。', 'warn'));
        return out;
      });
      // ---- today's place: words, the map, the hours
      var placed = a.has && showPlace;
      setKids(placeBox, placed ? 'p' : '', function () { return placed ? el('h4', { class: 'adm-label ops-work-h4', text: '今日の作業場所' }) : null; });
      mapNow(placed ? a.spots : null);
      setKids(placeAfter, placed ? [a.time && a.time.s, a.time && a.time.e, a.note].join('|') : '', function () {
        if (!placed) return null;
        return [a.time ? el('p', { class: 'ops-work-time', text: '作業できる時間: ' + C.timeText(C.at(day, a.time.s)) + '〜' + C.timeText(C.at(day, a.time.e)) }) : null,
          a.note ? el('p', { class: 'adm-hint', text: 'メモ: ' + a.note }) : null];
      });
      // ---- the rooms' locks (after the end report)
      var rs = d.state === 'done' ? a.rooms.map(function (id) { return W.room(day, id, now); }).filter(function (r) { return !!r; }) : [];
      setKids(lockBox, rs.map(function (r) { return r.id + ':' + roomWords(r, now, true); }).join('|') + '/' + d.state, function () {
        if (d.state !== 'done') return null;
        if (!rs.length) return el('p', { class: 'adm-hint', text: '鍵閉めの対象の教室はありません。' });
        return el('ul', { class: 'ops-work-locks' }, rs.map(function (r) {
          return el('li', null, [el('span', { class: 'ops-work-lk', text: '鍵閉め（' + r.name + '）' }), K.state(ROOM_KIND[r.state], roomWords(r, now, true))]);
        }));
      });
      // ---- 借りている物
      var t = W.tools(gid, day);
      setKids(toolBox, t.known ? [t.tools, t.words.join(','), t.equipWords.join(','), t.out, t.back].join('|') : 'wait', function () {
        if (!t.known) return el('p', { class: 'adm-hint', text: '読み込んでいます…' });
        return [
          t.tools ? K.note('未返却の工具があります: ' + t.words.join('、') + '。' + toolPlace() + 'へ返してください。', 'warn')
            : el('p', null, K.state('ok', '未返却の工具はありません')),
          K.dl([['工具', t.tools ? t.words.join('、') : 'なし'], ['備品', t.equip ? t.equipWords.join('、') : 'なし'], ['今日', '貸出 ' + t.out + '・返却 ' + t.back]])
        ];
      });
      // a change that did not come from this page (本部総務 recorded or corrected it): said once
      if (lastState && lastState !== d.state && !writing) K.say(msg, d.state === 'on' ? '本部の記録で、作業中になりました。' : d.state === 'done' ? '本部の記録で、作業終了になりました。' : '本部の記録で、開始の報告が取り消されました。', '');
      lastState = d.state;
    }
    var off = W.use(render);
    render();
    return {
      refresh: function () { render(); },
      unmount: function () { dead = true; off(); if (map) map.remove(); }
    };
  }

  /* ================================================================ #work: 委員・総務（団体の一覧） */
  var F = { kind: '', grade: '', noEnd: false, tools: false, q: '', spot: '' };
  function groupWords(b, now, day, cfg) {
    var d = b.day;
    if (d.state === 'none') return { kind: 'none', text: b.asg.none ? '作業なしの日' : '未開始' };
    if (d.state === 'on') return b.late ? { kind: 'warn', text: day === C.ymd(now) ? '作業中（' + C.timeText(C.at(day, cfg.closeAt)) + ' を過ぎています）' : '終了報告なし' } : { kind: 'on', text: '作業中' };
    if (b.lock === 'wait') return { kind: 'warn', text: '鍵閉め待ち ' + ago(b.since, now) };
    if (b.lock === 'going') return { kind: 'go', text: '向かっています' };
    if (b.lock === 'on') return { kind: 'on', text: '終了（同じ教室で作業中の団体あり）' };
    if (b.lock === 'locked') return { kind: 'ok', text: '鍵閉め済み ' + hm(b.lockAt, day) };
    return { kind: 'ok', text: '終了' };
  }
  function mountBoard(host, ctx) {
    var me = ctx.me, dead = false, today = O.phase.today(), day = today, offDay = null, sel = '', map = null, mapOn = false, detail = null;
    var canFix = O.can('work:fix', me);
    ctx.setTitle(me.soumu ? '作業の状況（総務）' : '作業の状況');
    var head = el('p', { class: 'ops-work-day' });
    var dayF = dayField(day, function (v) {
      if (offDay) { offDay(); offDay = null; }
      day = C.ymdOk(v) ? v : today;
      if (day !== today) offDay = W.viewDay(day);
      closeDetail(false);
      render();
    });
    var sum = el('p', { class: 'ops-sum ops-work-sum', 'aria-live': 'polite' });
    var notes = el('div', { class: 'ops-work-notes' });
    var kindF = K.selectField({ label: '区分', value: F.kind, options: [{ value: '', label: 'すべて' }, { value: 'class', label: 'クラス' }, { value: 'other', label: 'クラス以外' }], onChange: function (v) { F.kind = v; list(); } });
    var gradeF = K.selectField({ label: '学年', value: F.grade, options: [{ value: '', label: 'すべて' }].concat([1, 2, 3, 4, 5, 6].map(function (n) { return { value: String(n), label: n + '年' }; })), onChange: function (v) { F.grade = v; list(); } });
    var noEndF = K.checkbox('終了報告なしだけ'), toolsF = K.checkbox('工具ありだけ');
    noEndF.input.checked = F.noEnd; toolsF.input.checked = F.tools;
    noEndF.input.addEventListener('change', function () { F.noEnd = noEndF.input.checked; list(); });
    toolsF.input.addEventListener('change', function () { F.tools = toolsF.input.checked; list(); });
    var qF = K.textField({ label: '検索', hint: '団体名・団体コード・場所', value: F.q, onInput: function () { F.q = qF.get(); list(); } });
    var spotLine = el('div', { class: 'ops-work-spotf' });
    var msg = K.msgBox();
    var mapBtn = K.btn('地図で見る', '', function () { mapOn = !mapOn; render(); if (mapOn) K.focusEl(mapBox); });
    mapBtn.setAttribute('aria-expanded', 'false');
    var csvBtn = K.btn('この日の状態を CSV で保存', '', function (b) {
      K.run(b, msg, function () { return K.saveFile('sagyo-' + day + '.csv', O.csv.text(CSV_HEAD, csvRows()), 'text/csv;charset=utf-8'); }, { busy: '保存しています…', done: 'CSV を保存しました。', fail: 'ファイルを保存できませんでした。' });
    });
    var mapBox = el('div', { class: 'ops-work-map', hidden: true, tabindex: '-1', role: 'group', 'aria-label': 'その日の作業場所の地図' });
    var detailBox = el('div', { class: 'ops-work-detail', hidden: true });
    var listBox = el('div', { class: 'ops-work-list' });
    host.appendChild(el('div', { class: 'ops-work ops-work-b' }, [
      head, el('div', { class: 'ops-inline ops-work-dayrow' }, dayF.node), sum, notes,
      el('div', { class: 'ops-btns' }, [mapBtn, csvBtn]), msg, mapBox, detailBox,
      K.sub('団体'),
      el('div', { class: 'ops-inline ops-work-filters', role: 'group', 'aria-label': '絞り込み' }, [kindF.node, gradeF.node, qF.node, noEndF.node, toolsF.node]),
      spotLine, listBox
    ]));

    var CSV_HEAD = ['団体コード', '団体名', '区分', '学年', '場所', '開始', '終了', '状態', '未返却の工具', '鍵閉め'];
    function csvRows() {
      var now = C.now(), cfg = O.cfg();
      return W.board(day, now).sort(byCode).map(function (b) {
        var w = groupWords(b, now, day, cfg);
        return [b.code, b.name, b.kind === 'class' ? 'クラス' : 'クラス以外', b.grade || '', b.asg.none ? 'なし' : spotNames(b.asg.spots),
          b.day.s ? hm(b.day.s.at, day) : '', b.day.e ? hm(b.day.e.at, day) : '', b.day.state === 'none' ? '未開始' : b.day.state === 'on' ? '作業中' : '終了', b.tools || 0,
          b.rooms.map(function (r) { return r.name + ' ' + roomWords(r, now, false); }).join(' / ') || w.text];
      });
    }
    function byCode(a, b) { var ka = (a.kind === 'class' ? '0' : '1') + a.code, kb = (b.kind === 'class' ? '0' : '1') + b.code; return ka < kb ? -1 : ka > kb ? 1 : 0; }
    function filtered(all) {
      var q = U.nfkc(F.q).replace(/\s+/g, '').toLowerCase();
      return all.filter(function (b) {
        if (F.kind && b.kind !== F.kind) return false;
        if (F.grade && String(b.grade) !== F.grade) return false;
        if (F.noEnd && b.day.state !== 'on') return false;
        if (F.tools && !b.tools) return false;
        if (F.spot && b.asg.spots.indexOf(F.spot) < 0) return false;
        if (q && (b.name + b.code + spotNames(b.asg.spots)).replace(/\s+/g, '').toLowerCase().indexOf(q) < 0) return false;
        return true;
      }).sort(function (a, b) { return a.late !== b.late ? (a.late ? -1 : 1) : byCode(a, b); });
    }
    function openBtn(b) {
      var bt = K.btn('詳しく', 'adm-small', function () { openDetail(b.gid); });
      bt.setAttribute('aria-label', b.name + ' を詳しく見る');
      bt.setAttribute('data-k', 'd:' + b.gid);
      return bt;
    }
    function toolWord(b) { return W.toolsKnown() ? (b.tools ? 'あり ' + b.tools : 'なし') : '…'; }
    function list() {
      if (dead) return;
      var now = C.now(), cfg = O.cfg(), all = W.board(day, now), rows = filtered(all), keep = doc.activeElement && listBox.contains(doc.activeElement) ? doc.activeElement.getAttribute('data-k') : null;
      setKids(spotLine, F.spot, function () {
        if (!F.spot) return null;
        return el('p', { class: 'ops-work-spotp' }, [el('span', { text: '場所で絞り込み中: ' + spotName(F.spot) + ' ' }), K.btn('場所の絞り込みをやめる', 'adm-small', function () { F.spot = ''; list(); K.focusEl(qF.input); })]);
      });
      K.clear(listBox);
      listBox.appendChild(el('p', { class: 'adm-hint', role: 'status', text: rows.length === all.length ? all.length + '団体' : all.length + '団体のうち ' + rows.length + '団体' }));
      if (!rows.length) { listBox.appendChild(K.note(all.length ? '当てはまる団体はありません。' : '団体が登録されていません。')); return; }
      if (K.isWide()) {
        listBox.appendChild(el('div', { class: 'ops-scroll', tabindex: '0', role: 'group', 'aria-label': '団体の表' }, el('table', { class: 'ops-table ops-work-table' }, [
          el('thead', null, el('tr', null, ['団体', '場所', '開始', '終了', '工具', '状態', ''].map(function (h) { return el('th', { scope: 'col' }, h ? h : el('span', { class: 'ops-work-vh', text: '操作' })); }))),
          el('tbody', null, rows.map(function (b) {
            var w = groupWords(b, now, day, cfg);
            return el('tr', { class: b.late ? 'late' : null, 'data-gid': b.gid }, [
              el('th', { scope: 'row', text: b.name }), el('td', { class: 'wrap', text: b.asg.none ? '（作業なし）' : b.asg.has ? spotNames(b.asg.spots) : '（登録なし）' }),
              el('td', { text: b.day.s ? hm(b.day.s.at, day) : '－' }), el('td', { text: b.day.e ? hm(b.day.e.at, day) : '－' }),
              el('td', { text: toolWord(b) }), el('td', null, K.state(w.kind, w.text)), el('td', null, openBtn(b))
            ]);
          }))
        ])));
      } else {
        listBox.appendChild(el('ul', { class: 'ops-rows' }, rows.map(function (b) {
          var w = groupWords(b, now, day, cfg);
          return el('li', { class: 'ops-row' + (b.late ? ' late' : ''), 'data-gid': b.gid }, [
            el('div', { class: 'ops-row-main' }, [
              el('span', { class: 'ops-row-t' }, [b.name + ' ', K.state(w.kind, w.text)]),
              el('span', { class: 'ops-row-x', text: (b.asg.none ? '作業なし' : b.asg.has ? spotNames(b.asg.spots) : '場所の登録なし') + '　開始 ' + (b.day.s ? hm(b.day.s.at, day) : '－') + '・終了 ' + (b.day.e ? hm(b.day.e.at, day) : '－') + '　工具 ' + toolWord(b) })
            ]),
            el('div', { class: 'ops-row-btns' }, openBtn(b))
          ]);
        })));
      }
      if (keep) { var again = listBox.querySelector('[data-k="' + keep.replace(/[^a-z0-9:_-]/g, '') + '"]'); if (again) K.focusEl(again); }
    }
    /* ---- one group: the day in detail, 代理・訂正 */
    function closeDetail(focus) {
      var was = sel, old = detail;
      sel = '';
      detail = null;
      if (old) old.close();
      K.clear(detailBox);
      detailBox.hidden = true;
      if (focus && was) { var b = listBox.querySelector('[data-k="d:' + was + '"]'); K.focusEl(b || qF.input); }
    }
    function openDetail(gid) {
      closeDetail(false);
      var g = A.group(gid);
      if (!g) return;
      sel = gid;
      var h = el('h3', { class: 'adm-sub', tabindex: '-1', text: g.name + '（' + g.code + '）' });
      var body = el('div', { class: 'ops-work-dbody', 'aria-live': 'polite' });
      var gmap = null, gmapBox = el('div', { class: 'ops-work-map' });
      var kids = [h, body, gmapBox];
      detail = { body: body, fill: fill, close: function () { if (gmap) { gmap.remove(); gmap = null; } } };
      function fill() {
        var now = C.now(), d = W.dayOf(gid, day, now), a = W.asgOf(gid, day), t = W.tools(gid, day);
        var by = function (m) { return m.src === 'f' ? '（本部が記録: ' + person(m.by) + (m.why ? '・' + m.why : '') + '）' : '（団体の報告）'; };
        var rs = a.rooms.map(function (id) { return W.room(day, id, now); }).filter(function (r) { return !!r; });
        setKids(body, JSON.stringify([d.s, d.e, d.state, a, t, rs.map(function (r) { return roomWords(r, now, false) + reopenWords(r); }), d.bad, d.future]), function () {
          return [K.dl([
            ['日付', dayWords(day)],
            ['場所', a.none ? '作業なしの日' + (a.note ? '（' + a.note + '）' : '') : a.has ? O.data.spotsText(a.spots) : '登録なし'],
            ['時間', a.time ? C.timeText(C.at(day, a.time.s)) + '〜' + C.timeText(C.at(day, a.time.e)) : '－'],
            ['開始', d.s ? hm(d.s.at, day) + by(d.s) : '－'],
            ['終了', d.e ? hm(d.e.at, day) + by(d.e) : d.state === 'on' ? '－（作業中）' : '－'],
            ['鍵閉め', rs.length ? el('ul', { class: 'ops-work-locks' }, rs.map(function (r) {
              return el('li', null, [el('span', { class: 'ops-work-lk', text: r.name }), K.state(ROOM_KIND[r.state], roomWords(r, now, false)), r.reopened ? el('span', { class: 'ops-row-x', text: reopenWords(r) }) : null]);
            })) : '対象の教室なし'],
            ['工具', !t.known ? '…' : t.tools ? '未返却 ' + t.tools + '（' + t.words.join('、') + '）' : 'なし'],
            ['備品', !t.known ? '…' : t.equip ? t.equipWords.join('、') : 'なし'],
            ['この日の貸出', !t.known ? '…' : '貸出 ' + t.out + '・返却 ' + t.back]
          ]), d.bad || d.future ? K.note('この日の報告に、読めない記録があります（' + (d.bad + d.future) + '件）。使っていません。', 'warn') : null];
        });
        if (a.has && a.spots.length) { if (!gmap) gmap = O.map.draw(gmapBox, { spots: a.spots, mode: 'one' }); else gmap.update({ spots: a.spots, mode: 'one' }); }
        else if (gmap) { gmap.remove(); gmap = null; }
      }
      if (canFix && !ctx.readOnly) {
        var what = K.radios('直す報告', [{ value: 's', label: '開始' }, { value: 'e', label: '終了' }]);
        var d0 = W.dayOf(gid, day);
        what.set(d0.state === 'on' ? 'e' : 's');
        var timeF = K.textField({ label: '時刻', hint: '例 15:30', inputmode: 'numeric', value: day === today ? C.hm(C.now()) : '', required: true });
        var whyF = K.selectField({ label: '理由', options: W.FIX_WHY.map(function (x) { return { value: x, label: x }; }) });
        var fmsg = K.msgBox();
        var word = function () { return what.get() === 'e' ? '終了' : '開始'; };
        var saveBtn = K.btn('この時刻で記録する', 'primary', function (b) {
          if (K.firstProblem([timeF], fmsg)) return;
          var t = O.csv.time(timeF.get()), key = what.get();
          if (!t) { K.say(fmsg, '時刻は 15:30 の形で入れてください。', 'err'); timeF.input.setAttribute('aria-invalid', 'true'); K.focusEl(timeF.input); return; }
          K.run(b, fmsg, function () { return W.fix(gid, day, key, { at: C.at(day, t) }, whyF.get()); }, { busy: '記録しています…', done: g.name + 'の' + word() + 'を ' + C.timeText(C.at(day, t)) + ' で記録しました。', fail: '記録できませんでした。もう一度お試しください。' }).then(function (res) { if (res) render(); });
        });
        var cancelBtn = K.btn('この報告を取り消す', 'adm-danger', function (b) {
          var key = what.get();
          K.ask({ title: g.name + 'の' + word() + 'の報告を取り消しますか', text: key === 's' ? '開始を取り消すと、終了の報告も取り消します。' : '作業中に戻ります。', yes: '取り消す', danger: true }).then(function (yes) {
            if (!yes || dead) return;
            K.run(b, fmsg, function () { return W.fix(gid, day, key, { cancel: true }, whyF.get()); }, { busy: '取り消しています…', done: g.name + 'の' + word() + 'の報告を取り消しました。', fail: '取り消せませんでした。もう一度お試しください。' }).then(function (res) { if (res) render(); });
          });
        });
        kids.push(el('h4', { class: 'adm-label ops-work-h4', text: '代理・訂正（本部総務）' }));
        kids.push(el('div', { class: 'ops-form ops-work-fix' }, [what.node, timeF.node, whyF.node, fmsg, el('div', { class: 'ops-btns' }, [saveBtn, cancelBtn])]));
      }
      kids.push(el('div', { class: 'ops-btns' }, K.btn('閉じる', '', function () { closeDetail(true); })));
      kids.forEach(function (n) { detailBox.appendChild(n); });
      detailBox.hidden = false;
      fill();
      K.focusEl(h);
    }
    function render() {
      if (dead) return;
      var now = C.now(), cfg = O.cfg(), nowDay = C.ymd(now);
      // (a page left open over midnight: 今日 moves on; a screen that showed 今日 follows it)
      if (nowDay !== today) {
        if (day === today) { day = nowDay; closeDetail(false); } else if (day === nowDay && offDay) { offDay(); offDay = null; }
        today = nowDay;
        dayF.fill(dayOptions()); dayF.set(day);
      }
      head.textContent = dayWords(day) + (day === today ? '　' + C.timeText(now) : '　（' + C.dayText(today) + ' に見ています）');
      if (!W.ready()) {
        setKids(sum, 'wait:' + W.error(), function () { return el('span', { text: W.error() || '読み込んでいます…' }); });
        return;
      }
      var all = W.board(day, now), rs = W.rooms(day, now), n = { none: 0, on: 0, done: 0, late: 0, tools: 0, toolGroups: 0 }, rn = { wait: 0, going: 0, on: 0, locked: 0, before: 0 };
      all.forEach(function (b) { n[b.day.state] += 1; if (b.late) n.late += 1; if (b.tools) { n.tools += b.tools; n.toolGroups += 1; } });
      rs.forEach(function (r) { rn[r.state] += 1; });
      setKids(sum, JSON.stringify([n, rn, W.toolsKnown()]), function () {
        return [K.state('none', '未開始 ' + n.none), K.state('on', '作業中 ' + n.on), K.state('ok', '終了 ' + n.done),
          K.state(rn.wait ? 'warn' : 'none', '鍵閉め待ち ' + rn.wait), K.state(rn.going ? 'go' : 'none', '向かっています ' + rn.going), K.state('ok', '鍵閉め済み ' + rn.locked),
          W.toolsKnown() ? K.state(n.tools ? 'warn' : 'none', '未返却の工具 ' + n.tools + '（' + n.toolGroups + '団体）') : null];
      });
      // ---- what needs a look: past the closing time, yesterday without an end, records not used
      var prev = C.addDays(day, -1), prevOpen = O.phase.of(prev) !== 'out' ? W.board(prev, now).filter(function (b) { return b.day.state === 'on'; }) : [];
      var un = me.soumu ? W.unread(now) : { bad: 0, future: 0 };
      setKids(notes, JSON.stringify([n.late, day === today, prevOpen.map(function (b) { return b.gid; }), un, W.error(), day]), function () {
        var out = [];
        if (W.error()) out.push(K.note(W.error(), 'err'));
        if (day !== today) out.push(K.note(C.dayText(day) + ' の記録を見ています。' + (canFix ? '' : '見るだけです。'), 'warn'));
        if (n.late && day === today) out.push(K.note(C.timeText(C.at(day, cfg.closeAt)) + ' を過ぎて、終了報告のない団体が ' + n.late + ' あります（一覧のいちばん上）。', 'warn'));
        if (n.late && day !== today) out.push(K.note('この日、終了報告のない団体が ' + n.late + ' あります（一覧のいちばん上）。', 'warn'));
        if (prevOpen.length && day === today) out.push(K.note('前日の終了報告がありません（' + prevOpen.length + '団体）: ' + prevOpen.slice(0, 8).map(function (b) { return b.name; }).join('、') + (prevOpen.length > 8 ? ' ほか' : '') + '。「日付を変えて見る」で前日を開けます。', 'warn'));
        if (un.bad) out.push(K.note('読めない記録 ' + un.bad + '件（形や日付が合わない報告。使っていません）。', 'warn'));
        if (un.future) out.push(K.note('先の時刻の記録 ' + un.future + '件（この端末の時計より5分以上先の報告。使っていません）。', 'warn'));
        return out;
      });
      // ---- the map of the day
      mapBtn.setAttribute('aria-expanded', mapOn ? 'true' : 'false');
      mapBtn.textContent = mapOn ? '地図を閉じる' : '地図で見る';
      mapBox.hidden = !mapOn;
      if (mapOn) {
        var spots = [], states = {}, roomBy = {};
        rs.forEach(function (r) { roomBy[r.spot] = r; });
        all.forEach(function (b) {
          b.asg.spots.forEach(function (s) {
            if (spots.indexOf(s) < 0) spots.push(s);
            if (own(roomBy, s)) { var k = ROOM_KIND[roomBy[s].state]; if (k !== 'none') states[s] = k; }
            else if (b.day.state === 'on') states[s] = 'on';
          });
        });
        var opts = { spots: spots.sort(), mode: 'many', states: states, legend: LEGEND, onPick: function (s) { F.spot = s; list(); K.focusEl(listBox.querySelector('[data-k]') || qF.input); } };
        if (!map) map = O.map.draw(mapBox, opts); else map.update(opts);
      } else if (map) { map.remove(); map = null; }
      if (detail) detail.fill();
      list();
    }
    var off = W.use(render), offWide = onWide(list);
    render();
    return {
      refresh: function (why) { if (why === 'tick' || why === 'clock' || why === 'cfg' || why === 'roster' || why === 'status' || why === 'me') render(); },
      unmount: function () { dead = true; off(); offWide(); if (offDay) offDay(); if (map) map.remove(); closeDetail(false); }
    };
  }
  function mountWork(host, ctx) { return ctx.me && ctx.me.kind === 'group' ? mountGroup(host, ctx) : mountBoard(host, ctx); }

  /* ================================================================ #lock: 鍵閉め */
  var lockTab = 'room';
  function mountLock(host, ctx) {
    var me = ctx.me, dead = false, today = O.phase.today(), day = today, offDay = null, map = null, panel = null;
    var canGo = O.can('lock:go', me), canDone = O.can('lock:done', me), isSoumu = O.can('lock:reopen', me), ro = !!ctx.readOnly;
    var head = el('p', { class: 'ops-work-day' });
    var dayF = dayField(day, function (v) {
      if (offDay) { offDay(); offDay = null; }
      day = C.ymdOk(v) ? v : today;
      if (day !== today) offDay = W.viewDay(day);
      closePanel(false);
      render();
    });
    var sum = el('p', { class: 'ops-sum ops-work-sum', 'aria-live': 'polite' });
    var notes = el('div', { class: 'ops-work-notes' });
    var msg = K.msgBox();
    var panelBox = el('div', { class: 'ops-work-detail', hidden: true });
    var tabs = [{ key: 'room', label: '教室別' }, { key: 'group', label: '団体別' }, { key: 'map', label: '地図' }].map(function (t) { return { key: t.key, label: t.label, id: 'ops-lock-t-' + t.key, controls: 'ops-lock-p' }; });
    var tabRow = K.tabRow('ops-subtabs', '鍵閉めの見方', tabs, function (key) { lockTab = key; render(); });
    var pane = el('div', { class: 'ops-panel ops-work-list', id: 'ops-lock-p', role: 'tabpanel', tabindex: '-1' });
    var mapBox = el('div', { class: 'ops-work-map' });
    host.appendChild(el('div', { class: 'ops-work ops-work-l' }, [head, el('div', { class: 'ops-inline ops-work-dayrow' }, dayF.node), sum, notes, msg, panelBox, tabRow, pane]));

    function acts() { return !ro && (day === today || isSoumu); }
    function names(us, now) {
      return us.map(function (u) {
        return W.groupName(u.gid) + ' ' + (u.state === 'done' ? '終了 ' + hm(u.e.at, day) : u.state === 'on' ? '作業中' : '未開始');
      }).join(' / ');
    }
    function doWrite(b, task, words, pid) {
      return K.run(b, msg, task, words).then(function (res) {
        if (dead) return;
        render();
        // the button that was pressed is gone with the new state: the focus goes to the row's next button, or the row
        if (res && pid && !doc.contains(b)) focusRow(pid);
      });
    }
    function focusRow(pid) {
      var row = pane.querySelector('[data-row="' + pid.replace(/[^A-Za-z0-9_-]/g, '') + '"]');
      if (!row) return;
      K.focusEl(row.querySelector('button:not([aria-disabled="true"])') || row);
    }
    function btnFor(r, kind, label, cls, fn) {
      var b = K.btn(label, cls, fn);
      b.setAttribute('data-k', r.id + ':' + kind);
      b.setAttribute('aria-label', r.name + ': ' + label);
      gate(b, label, W.live());
      if (!W.live()) b.setAttribute('aria-label', r.name + ': 確認中');
      return b;
    }
    function roomButtons(r) {
      var out = [], mine = r.goOk && r.go.by === W.who(me);
      if (!acts()) return out;
      if (r.state === 'wait' && canGo) out.push(btnFor(r, 'go', '向かいます', 'primary', function (b) {
        doWrite(b, function () { return W.go(day, r.id); }, { busy: '記録しています…', done: r.name + 'へ向かうことを記録しました。', fail: '記録できませんでした。もう一度お試しください。' }, r.id);
      }));
      if (canDone && ((r.state === 'wait') || (r.state === 'going' && (mine || isSoumu)) || (isSoumu && (r.state === 'on' || r.state === 'before')))) {
        out.push(btnFor(r, 'lk', '鍵を閉めました', r.state === 'going' ? 'primary' : '', function (b) {
          var text = '窓・電気・忘れ物を確認しましたか。' + (r.state === 'on' ? 'まだ作業中の団体があります。' : r.state === 'before' ? 'まだ終了の報告がありません。' : '');
          K.ask({ title: r.name + 'の鍵を閉めましたか', text: text, yes: '鍵を閉めました' }).then(function (yes) {
            if (dead) return;
            // (the list may have been built again while the question was open: the focus goes back to the row)
            if (!yes) { if (!doc.contains(b)) focusRow(r.id); return; }
            doWrite(b, function () { return W.lock(day, r.id); }, { busy: '記録しています…', done: r.name + 'の鍵閉めを記録しました。', fail: '記録できませんでした。もう一度お試しください。' }, r.id);
          });
        }));
      }
      if (r.goOk && r.state !== 'locked' && O.can('lock:undo', me, { by: r.go.by })) out.push(btnFor(r, 'un', '向かうのをやめる', 'adm-small', function (b) {
        doWrite(b, function () { return W.ungo(day, r.id); }, { busy: '取り消しています…', done: r.name + 'へ向かう記録を取り消しました。', fail: '取り消せませんでした。もう一度お試しください。' }, r.id);
      }));
      if (isSoumu && r.state === 'locked') out.push(btnFor(r, 're', '開け直す', 'adm-small', function () { openPanel('re', r); }));
      if (isSoumu && r.state !== 'locked') out.push(btnFor(r, 'as', '担当を変える', 'adm-small', function () { openPanel('as', r); }));
      return out;
    }
    /* ---- 開け直す, 担当を変える: a small form of its own above the list (the list is built again under it) */
    function closePanel(focus) {
      var was = panel;
      panel = null;
      K.clear(panelBox);
      panelBox.hidden = true;
      if (focus && was) { var b = pane.querySelector('[data-k="' + was.pid + ':' + was.kind + '"]'); if (b) K.focusEl(b); else focusRow(was.pid); }
    }
    function openPanel(kind, r) {
      closePanel(false);
      panel = { kind: kind, pid: r.id };
      var h = el('h3', { class: 'adm-sub', tabindex: '-1', text: r.name + (kind === 're' ? 'を開け直す' : 'の担当を変える') });
      var pmsg = K.msgBox(), field, okBtn;
      if (kind === 're') {
        field = K.selectField({ label: '理由', options: [{ value: '', label: '選んでください' }].concat(W.REOPEN_WHY.map(function (x) { return { value: x, label: x }; })), required: true });
        okBtn = K.btn('開け直す', 'primary', function (b) {
          if (K.firstProblem([field], pmsg)) return;
          K.run(b, pmsg, function () { return W.reopen(day, r.id, field.get()); }, { busy: '記録しています…', done: '', fail: '記録できませんでした。もう一度お試しください。' }).then(function (res) {
            if (!res || dead) return;
            K.say(msg, r.name + 'を開け直しました（' + field.get() + '）。', 'ok');
            closePanel(false); render(); focusRow(r.id);
          });
        });
      } else {
        var people = A.staff().filter(function (s) { return !s.off && (s.sec === 'gen' || s.sec === 'soumu'); });
        field = K.selectField({ label: '担当の人', hint: '一般セクションと総務の委員から選びます。', required: true,
          options: [{ value: '', label: '選んでください' }].concat(people.map(function (s) { return { value: s.sid, label: s.name + (s.no ? '（' + s.no + '）' : '') }; })) });
        okBtn = K.btn('担当を変える', 'primary', function (b) {
          if (K.firstProblem([field], pmsg)) return;
          var sid = field.get();
          K.run(b, pmsg, function () { return W.assign(day, r.id, sid); }, { busy: '記録しています…', done: '', fail: '記録できませんでした。もう一度お試しください。' }).then(function (res) {
            if (!res || dead) return;
            K.say(msg, r.name + 'の担当を ' + person(sid) + ' にしました。', 'ok');
            closePanel(false); render(); focusRow(r.id);
          });
        });
      }
      [h, el('div', { class: 'ops-form' }, [field.node, pmsg, el('div', { class: 'ops-btns' }, [okBtn, K.btn('やめる', '', function () { closePanel(true); })])])].forEach(function (n) { panelBox.appendChild(n); });
      panelBox.hidden = false;
      K.focusEl(field.input);
    }
    function roomRow(r, now, t) {
      var n = 0;
      r.users.forEach(function (u) { n += own(t, u.gid) ? t[u.gid] : 0; });
      var mark = ROOM_KIND[r.state];
      return el('li', { class: 'ops-row ops-work-room s-' + r.state, 'data-row': r.id, tabindex: '-1' }, [
        el('div', { class: 'ops-row-main' }, [
          el('span', { class: 'ops-row-t', text: r.text }),
          K.state(mark, roomWords(r, now, false)),
          el('span', { class: 'ops-row-x', text: names(r.users, now) }),
          r.reopened ? el('span', { class: 'ops-row-x', text: reopenWords(r) }) : null,
          r.goOk && r.go.as ? el('span', { class: 'ops-row-x', text: '担当は ' + person(r.go.as) + ' が決めました。' }) : null,
          n ? K.state('warn', '未返却の工具 ' + n) : null
        ]),
        el('div', { class: 'ops-row-btns' }, roomButtons(r))
      ]);
    }
    function stepsOf(u, r) {
      var reAt = r.re ? r.re.at : 0, went = r.go && !r.go.x && r.go.at > reAt, out = [];
      out.push(u.state === 'done' ? K.state('ok', '終了報告 ' + hm(u.e.at, day)) : K.state('none', '終了報告 ' + (u.state === 'on' ? '（作業中）' : '（未開始）')));
      out.push(el('span', { class: 'ops-work-arrow', 'aria-hidden': 'true', text: '→' }));
      out.push(went ? K.state(r.lkOk ? 'ok' : 'go', '委員が向かった ' + hm(r.go.at, day) + '（' + person(r.go.by) + '）') : K.state('none', '委員が向かった －'));
      out.push(el('span', { class: 'ops-work-arrow', 'aria-hidden': 'true', text: '→' }));
      out.push(r.lkOk ? K.state('ok', '鍵閉め ' + hm(r.lk.at, day) + '（' + person(r.lk.by) + '）') : K.state('none', '鍵閉め －'));
      return out;
    }
    function render() {
      if (dead) return;
      var now = C.now(), nowDay = C.ymd(now);
      if (nowDay !== today) {
        if (day === today) { day = nowDay; closePanel(false); } else if (day === nowDay && offDay) { offDay(); offDay = null; }
        today = nowDay;
        dayF.fill(dayOptions()); dayF.set(day);
      }
      head.textContent = dayWords(day) + (day === today ? '　' + C.timeText(now) : '');
      K.selectIn(tabRow, tabs.filter(function (t) { return t.key === lockTab; })[0].btn);
      pane.setAttribute('aria-labelledby', 'ops-lock-t-' + lockTab);
      if (!W.ready()) {
        setKids(sum, 'wait:' + W.error(), function () { return el('span', { text: W.error() || '読み込んでいます…' }); });
        return;
      }
      var rs = W.rooms(day, now), rn = { wait: 0, going: 0, on: 0, locked: 0, before: 0 }, t = W.toolsOut();
      rs.forEach(function (r) { rn[r.state] += 1; });
      // a 向かいます of this page that another person's replaced (two people at the same moment, or 本部総務 changed it)
      var tk = W.taken();
      if (tk.length) K.say(msg, tk.map(function (x) {
        return spotName('p:' + x.pid) + 'は、' + person(x.by) + ' が向かっています' + (x.as ? '（本部総務が担当を変えました）' : '（同時に押されました）') + '。';
      }).join(' '), 'err');
      setKids(sum, JSON.stringify(rn), function () {
        return [K.state(rn.wait ? 'warn' : 'none', '鍵閉め待ち ' + rn.wait), K.state(rn.going ? 'go' : 'none', '向かっています ' + rn.going), K.state('on', '作業中 ' + rn.on),
          K.state('ok', '鍵閉め済み ' + rn.locked), K.state('none', '作業前 ' + rn.before)];
      });
      setKids(notes, [day, today, W.live(), W.error(), canGo, ro].join('|'), function () {
        var out = [];
        if (W.error()) out.push(K.note(W.error(), 'err'));
        if (day !== today) out.push(K.note(C.dayText(day) + ' の記録を見ています。' + (isSoumu ? '' : '見るだけです。'), 'warn'));
        if (!canGo && !ro) out.push(K.note('鍵閉めの記録は、一般セクションの委員と本部総務が行います。ここでは見るだけです。'));
        if (!W.live() && acts() && canGo) out.push(K.note('最新の記録を確認しています。確認できるまで、ボタンは押せません。', 'warn'));
        return out;
      });
      var keep = doc.activeElement && pane.contains(doc.activeElement) ? (doc.activeElement.getAttribute('data-k') || '') : null;
      var keepRow = keep != null ? (keep.split(':')[0] || (doc.activeElement.getAttribute('data-row') || '')) : '';
      if (lockTab !== 'map' && map) { map.remove(); map = null; }
      if (lockTab !== 'map') K.clear(pane);
      if (!rs.length && lockTab !== 'map') { pane.appendChild(K.note('この日に、鍵閉めの対象の教室はありません。')); return; }
      if (lockTab === 'room') {
        pane.appendChild(el('ul', { class: 'ops-rows' }, rs.map(function (r) { return roomRow(r, now, t); })));
      } else if (lockTab === 'group') {
        var rows = [];
        W.board(day, now).sort(function (a, b) { var ka = (a.kind === 'class' ? '0' : '1') + a.code, kb = (b.kind === 'class' ? '0' : '1') + b.code; return ka < kb ? -1 : ka > kb ? 1 : 0; }).forEach(function (b) {
          b.rooms.forEach(function (r) {
            var u = r.users.filter(function (x) { return x.gid === b.gid; })[0];
            if (!u) return;
            rows.push(el('li', { class: 'ops-row', 'data-gid': b.gid }, el('div', { class: 'ops-row-main' }, [
              el('span', { class: 'ops-row-t', text: b.name + '（' + r.name + '）' }),
              el('span', { class: 'ops-work-steps' }, stepsOf(u, r)),
              r.reopened ? el('span', { class: 'ops-row-x', text: reopenWords(r) }) : null
            ])));
          });
        });
        pane.appendChild(el('ul', { class: 'ops-rows' }, rows));
      } else {
        var states = {};
        rs.forEach(function (r) { var k = ROOM_KIND[r.state]; if (k !== 'none') states[r.spot] = k; });
        var opts = { spots: rs.map(function (r) { return r.spot; }).sort(), mode: 'many', states: states, legend: LEGEND, onPick: function (s) { lockTab = 'room'; render(); focusRow(s.slice(2)); } };
        if (!map) { K.clear(pane); pane.appendChild(mapBox); map = O.map.draw(mapBox, opts); } else map.update(opts);
      }
      if (keep != null && lockTab === 'room') {
        var again = keep ? pane.querySelector('[data-k="' + keep.replace(/[^A-Za-z0-9:_-]/g, '') + '"]') : null;
        if (again) K.focusEl(again); else if (keepRow) focusRow(keepRow);
      }
    }
    var off = W.use(render);
    render();
    return {
      refresh: function (why) { if (why === 'tick' || why === 'clock' || why === 'cfg' || why === 'roster' || why === 'status' || why === 'me') render(); },
      unmount: function () { dead = true; off(); if (offDay) offDay(); if (map) map.remove(); }
    };
  }

  /* ================================================================ 設定 → 割り当て: the two imports, what is stored now */
  var DOW = ['日', '月', '火', '水', '木', '金', '土'];
  function dowText(dow) { return dow ? dow.slice().sort().map(function (d) { return DOW[d]; }).join('') : ''; }
  function spotCell(code) {
    var s = O.data.spot(code), r;
    if (!s.ok) return code;
    r = O.data.findSpot(s.name);
    return r.ok && r.code === code ? s.name : code;
  }
  function rowKey(r) { return JSON.stringify([r.from, r.to, r.dow ? r.dow.slice().sort() : null, r.spots, r.time ? [r.time.s, r.time.e] : null, !!r.lock, !!r.none, r.note || '']); }
  function setKey(rows) { return rows.map(rowKey).sort().join('\n'); }
  var PLACE_KEYS = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10', 's11', 's12'];
  // the groups that use the same room on the same day (not an error: said under the check table)
  function sharedNotes(asgBy, names) {
    var c = O.cfg().days, d = c.prepFrom, n = 0, by = {}, out = [];
    while (d <= c.cl && n < 200) {
      var roomsOfDay = {};
      Object.keys(asgBy).forEach(function (gid) {
        var a = W.asgFrom(asgBy[gid], d);
        a.spots.forEach(function (s) { if (s.charAt(0) === 'p') (roomsOfDay[s] || (roomsOfDay[s] = [])).push(gid); });
      });
      Object.keys(roomsOfDay).forEach(function (s) {
        if (roomsOfDay[s].length < 2) return;
        var k = s + '|' + roomsOfDay[s].sort().join(',');
        if (!by[k]) by[k] = { spot: s, gids: roomsOfDay[s], from: d, to: d, n: 0 };
        by[k].to = d; by[k].n += 1;
      });
      d = C.addDays(d, 1); n += 1;
    }
    Object.keys(by).sort().forEach(function (k) {
      var x = by[k];
      out.push(spotName(x.spot) + ': ' + x.gids.map(function (g) { return names[g] || g; }).join('・') + '（' + C.dayText(x.from) + (x.to !== x.from ? '〜' + C.dayText(x.to) : '') + ' の ' + x.n + '日）');
    });
    return out;
  }
  var kindsDone = false;
  function defineKinds() {
    if (kindsDone || !O.csv) return;
    kindsDone = true;
    var Cs = O.csv;
    if (!Cs.kind('asg')) Cs.define({
      id: 'asg', title: '教室割当', who: 'import:asg',
      lead: '団体ごとに、期間・曜日・場所（教室、廊下の区画）・時間・鍵閉めを入れます。CSV に出てくる団体は、その団体の行をすべて置き換えます。CSV にない団体は変わりません。',
      cols: [
        { key: 'code', name: '団体コード', required: true, alias: ['コード'] }, { key: 'from', name: '開始日', required: true }, { key: 'to', name: '終了日' }, { key: 'dow', name: '曜日' },
        { key: 's1', name: '場所1', required: true, alias: ['場所'] }, { key: 's2', name: '場所2' }, { key: 's3', name: '場所3' }, { key: 's4', name: '場所4' }, { key: 's5', name: '場所5' }, { key: 's6', name: '場所6' },
        { key: 'ts', name: '開始', alias: ['開始時刻'] }, { key: 'te', name: '終了', alias: ['終了時刻'] }, { key: 'lock', name: '鍵', alias: ['鍵閉め'] }, { key: 'note', name: 'メモ' }
      ],
      col: function (h) { var m = /^場所(\d{1,2})$/.exec(h); return m && +m[1] >= 7 && +m[1] <= 12 ? { key: 's' + (+m[1]) } : null; },
      sample: [
        ['C-2A', '2026-09-01', '2026-11-10', '月火水木金', '207', '2階 廊下（207・208教室の前）', '', '', '', '', '15:30', '18:00', '要', ''],
        ['C-2A', '2026-11-12', '2026-11-13', '', '207', '2階 廊下（207・208教室の前）', '', '', '', '', '8:30', '17:30', '要', ''],
        ['C-2A', '2026-10-10', '', '', 'なし', '', '', '', '', '', '', '', '', '模試のため']
      ],
      load: function () {
        return S.list('opasg').then(function (docs) {
          var asg = {}, names = {}, groups = {};
          docs.forEach(function (x) { asg[x.id] = W.read.asg(x.data); });
          A.groups().forEach(function (g) { groups[g.gid] = g; names[g.gid] = g.name; });
          return { asg: asg, groups: groups, names: names };
        });
      },
      check: function (rows, ctx) {
        var c = O.cfg(), byGid = {}, notes = [];
        rows.forEach(function (row) {
          var x = row.c, gid = x.code.toLowerCase(), g = own(ctx.groups, gid) ? ctx.groups[gid] : null;
          function bad(why) { row.state = 'err'; row.why = why; }
          if (!g) return bad('団体コードが名簿にありません。');
          (byGid[gid] || (byGid[gid] = [])).push(row);
          var from = Cs.date(x.from), to = x.to ? Cs.date(x.to) : from;
          if (!from) return bad('開始日を 2026-11-12 の形で入れてください。');
          if (!to) return bad('終了日を 2026-11-13 の形で入れてください。');
          if (to < from) return bad('終了日が開始日より前です。');
          if (to < c.days.prepFrom || from > c.days.cl) return bad('運営システムの期間（' + C.dayText(c.days.prepFrom) + '〜' + C.dayText(c.days.cl) + '）の外です。');
          var dow = null, i, ch, at;
          if (x.dow) {
            dow = [];
            for (i = 0; i < x.dow.length; i++) {
              ch = x.dow.charAt(i);
              if (/[\s・、,曜日]/.test(ch) && DOW.indexOf(ch) < 0) continue;
              at = DOW.indexOf(ch);
              // (日 is a day's name and a part of 曜日: read as the day only where it is not after 曜)
              if (ch === '日' && i > 0 && x.dow.charAt(i - 1) === '曜') continue;
              if (at < 0) return bad('曜日は「月火水木金土日」の字で入れてください。');
              if (dow.indexOf(at) < 0) dow.push(at);
            }
            dow.sort();
            if (!dow.length || dow.length === 7) dow = null;
          }
          var cells = PLACE_KEYS.map(function (k) { return x[k] || ''; }).filter(function (v) { return !!v; });
          var none = cells.some(function (v) { return v === 'なし'; }), spots = [], miss = '';
          if (none && cells.length > 1) return bad('「なし」の行には、ほかの場所を入れないでください。');
          if (!cells.length) return bad('場所1 を入れてください（作業のない日は「なし」）。');
          if (!none) cells.forEach(function (v) {
            var r = O.data.findSpot(v);
            if (r.ok) { if (spots.indexOf(r.code) < 0) spots.push(r.code); }
            else if (!miss) miss = '場所が見つかりません: ' + v + (r.near && r.near.length ? '（近い名前: ' + r.near.join('、') + '）' : '');
          });
          if (miss) return bad(miss);
          var time = null;
          if (x.ts || x.te) {
            var s = Cs.time(x.ts), e = Cs.time(x.te);
            if (!s || !e) return bad('開始と終了の時刻は、15:30 の形で両方入れてください。');
            if (s >= e) return bad('終了の時刻が、開始より前です。');
            time = { s: s, e: e };
          }
          var lock;
          if (x.lock === '要') lock = true; else if (x.lock === '不要') lock = false;
          else if (!x.lock) lock = spots.some(function (sp) { return sp.charAt(0) === 'p' && c.nolock.indexOf(sp.slice(2)) < 0; });
          else return bad('鍵は「要」か「不要」を入れてください（空欄は、教室が要・廊下などが不要）。');
          if (x.note.length > 200) return bad('メモは200文字までにしてください。');
          row.value = { gid: gid, row: { from: from, to: to, dow: dow, spots: spots, time: time, lock: none ? false : lock, none: none, note: x.note } };
        });
        // a group is replaced as a whole: one bad row keeps the whole group out
        var after = {};
        Object.keys(ctx.asg).forEach(function (g) { after[g] = ctx.asg[g]; });
        Object.keys(byGid).forEach(function (gid) {
          var list = byGid[gid], anyBad = list.some(function (r) { return r.state === 'err'; });
          if (anyBad) { list.forEach(function (r) { if (r.state !== 'err') { r.state = 'err'; r.why = '同じ団体のほかの行にエラーがあるため、この団体は取り込みません。'; } }); return; }
          var next = list.map(function (r) { return r.value.row; }), cur = ctx.asg[gid] || [];
          var same = setKey(next) === setKey(cur);
          list.forEach(function (r) { r.state = same ? 'same' : cur.length ? 'change' : 'add'; r.why = same ? '' : cur.length ? '今の ' + cur.length + ' 行を、CSV の ' + next.length + ' 行に置き換えます。' : ''; });
          after[gid] = next.map(function (r, i) { return { id: 'n' + i, from: r.from, to: r.to, dow: r.dow, spots: r.spots, time: r.time, lock: r.lock, none: r.none, note: r.note, at: 0 }; });
        });
        var shared = sharedNotes(after, ctx.names);
        if (shared.length) notes.push('同じ教室を同じ日に使う団体（エラーではありません）: ' + shared.slice(0, 30).join(' ／ ') + (shared.length > 30 ? ' ほか' + (shared.length - 30) + '件' : ''));
        return { notes: notes };
      },
      writes: function (rows, ctx) {
        var byGid = {}, order = [], now = C.now(), by = W.who();
        rows.forEach(function (r) {
          if (r.state === 'same' || !r.value) return;
          if (!byGid[r.value.gid]) { byGid[r.value.gid] = []; order.push(r.value.gid); }
          byGid[r.value.gid].push(r.value.row);
        });
        return order.map(function (gid) {
          return { label: ctx.names[gid] || gid, run: function () {
            var body = { v: 1, r: {} };
            byGid[gid].forEach(function (r) { body.r[U.rid('a', 8)] = { from: r.from, to: r.to, dow: r.dow, spots: r.spots, time: r.time, lock: r.lock, none: r.none, note: r.note, at: now, by: by }; });
            return S.set('opasg/' + gid, body);
          } };
        });
      },
      current: function (ctx) {
        var out = [];
        Object.keys(ctx.asg).sort().forEach(function (gid) {
          var g = ctx.groups[gid];
          ctx.asg[gid].slice().sort(function (a, b) { return a.from < b.from ? -1 : a.from > b.from ? 1 : 0; }).forEach(function (r) {
            var cells = r.none ? ['なし'] : r.spots.map(spotCell);
            while (cells.length < 6) cells.push('');
            out.push([g ? g.code : gid.toUpperCase(), r.from, r.to, dowText(r.dow)].concat(cells.slice(0, 6)).concat([r.time ? r.time.s : '', r.time ? r.time.e : '', r.none ? '' : r.lock ? '要' : '不要', r.note]));
          });
        });
        return out;
      }
    });
    if (!Cs.kind('zone')) Cs.define({
      id: 'zone', title: '廊下・区画', who: 'import:zone',
      lead: '教室の前の廊下など、地図の一部を「区画」として入れます（x・y・幅・高さは地図の座標）。幅と高さが空の行は、地図にない場所（点と言葉）です。',
      cols: [
        { key: 'code', name: '区画コード', required: true, alias: ['コード'] }, { key: 'name', name: '名前', required: true }, { key: 'floor', name: '階' },
        { key: 'x', name: 'x', required: true }, { key: 'y', name: 'y', required: true }, { key: 'w', name: '幅' }, { key: 'h', name: '高さ' }, { key: 'near', name: '近くの教室' }, { key: 'words', name: '言葉' }
      ],
      sample: [
        ['K2F-207', '2階 廊下（207・208教室の前）', '2F', '306', '1129', '48', '208', '207 208', ''],
        ['WESTB1', '西校舎地下', '1F', '1538', '1101', '', '', '', '西校舎の階段を下りた所です。地図には地下の図がありません。']
      ],
      load: function () { return S.list('opzone').then(function (docs) { var z = {}; docs.forEach(function (x) { z[x.id] = x.data; }); return { zones: z }; }); },
      check: function (rows, ctx) {
        var seen = {};
        rows.forEach(function (row) {
          var x = row.c, id = x.code.toLowerCase();
          function bad(why) { row.state = 'err'; row.why = why; }
          if (!O.data.ZID.test(id)) return bad('区画コードは、英数字とハイフンで2〜20文字にしてください。');
          if (seen[id]) return bad('同じ区画コードが、この CSV に2回あります。');
          seen[id] = 1;
          if (x.name.length > 60) return bad('名前は60文字までにしてください。');
          var fl = x.floor.toUpperCase(), m = /^(地下)?(\d)階$/.exec(x.floor);
          if (m) fl = (m[1] ? 'B' : '') + m[2] + 'F';
          if (!fl) fl = '1F';
          if (!O.data.floorWord(fl) || ['B1F', '1F', '2F', '3F'].indexOf(fl) < 0) return bad('階は B1F・1F・2F・3F のどれかにしてください。');
          var nx = Number(x.x), ny = Number(x.y);
          if (x.x === '' || x.y === '' || !isFinite(nx) || !isFinite(ny)) return bad('x と y に、地図の座標（数字）を入れてください。');
          var body = { v: 1, name: x.name, floor: fl, near: [], nomap: false, words: x.words };
          if (!x.w && !x.h) {
            if (!x.words) return bad('地図にない場所（幅と高さが空）は、「言葉」に行き方を入れてください。');
            body.pin = [nx, ny]; body.nomap = true;
          } else {
            var nw = Number(x.w), nh = Number(x.h);
            if (!(isFinite(nw) && isFinite(nh) && nw > 0 && nh > 0)) return bad('幅と高さは、0 より大きい数字を両方入れてください。');
            body.rect = [nx, ny, nw, nh];
          }
          if (x.words.length > 200) return bad('言葉は200文字までにしてください。');
          var miss = '';
          Cs.list(x.near).forEach(function (v) {
            var r = O.data.findSpot(v);
            if (r.ok && r.code.charAt(0) === 'p') { if (body.near.indexOf(r.code.slice(2)) < 0) body.near.push(r.code.slice(2)); }
            else if (!miss) miss = '近くの教室が見つかりません: ' + v;
          });
          if (miss) return bad(miss);
          var cur = own(ctx.zones, id) ? O.data.readZone(id, ctx.zones[id]) : null, next = O.data.readZone(id, body);
          if (!next) return bad('この行を読めませんでした。');
          row.value = { id: id, body: body };
          row.state = !cur ? 'add' : U.sameJson(cur, next) ? 'same' : 'change';
        });
        return { notes: [] };
      },
      writes: function (rows) {
        var now = C.now();
        return rows.filter(function (r) { return r.state !== 'same' && r.value; }).map(function (r) {
          return { label: r.value.body.name, run: function () { var b = U.clone(r.value.body); b.at = now; return S.set('opzone/' + r.value.id, b); } };
        });
      },
      current: function (ctx) {
        return Object.keys(ctx.zones).sort().map(function (id) {
          var z = O.data.readZone(id, ctx.zones[id]);
          if (!z) return [id.toUpperCase(), '', '', '', '', '', '', '', ''];
          return [id.toUpperCase(), z.name, z.floor, z.rect ? z.rect[0] : z.pin[0], z.rect ? z.rect[1] : z.pin[1], z.rect && !z.nomap ? z.rect[2] : '', z.rect && !z.nomap ? z.rect[3] : '',
            z.near.map(function (p) { var pl = O.data.place(p); return pl && pl.short ? pl.short : p; }).join(' '), z.words];
        });
      }
    });
  }
  function mountAsg(host) {
    var dead = false, picked = '';
    defineKinds();
    var groups = A.groups().filter(function (g) { return !g.off; }).sort(function (a, b) { var ka = (a.kind === 'class' ? '0' : '1') + a.code, kb = (b.kind === 'class' ? '0' : '1') + b.code; return ka < kb ? -1 : ka > kb ? 1 : 0; });
    var sum = el('p', { class: 'ops-sum' });
    var gF = K.selectField({ label: '団体', options: [{ value: '', label: '選んでください' }].concat(groups.map(function (g) { return { value: g.gid, label: g.name + '（' + g.code + '）' }; })), onChange: function (v) { picked = v; render(); } });
    var rowsBox = el('div', { class: 'ops-work-list', 'aria-live': 'polite' });
    var zoneBox = el('div', { class: 'ops-work-list' });
    host.appendChild(el('div', { class: 'ops-work ops-work-a' }, [
      el('p', { class: 'adm-lead', text: '団体がその日に使う教室と廊下を決めます。企画団体には、作業開始を報告した後に、その日の場所が地図で出ます。' }),
      K.sub('今の割り当て'), sum, el('div', { class: 'ops-form' }, gF.node), rowsBox,
      O.csv.panel('asg'),
      K.sub('廊下・区画'), zoneBox,
      O.csv.panel('zone')
    ]));
    function render() {
      if (dead) return;
      var all = W.asgAll(), today = O.phase.today(), withRows = groups.filter(function (g) { return own(all, g.gid) && all[g.gid].length; }).length;
      setKids(sum, groups.length + '/' + withRows, function () { return [K.state(withRows === groups.length ? 'ok' : 'warn', '割り当てのある団体 ' + withRows + ' / ' + groups.length)]; });
      var rows = picked && own(all, picked) ? all[picked].slice().sort(function (a, b) { return a.from < b.from ? -1 : a.from > b.from ? 1 : 0; }) : [];
      setKids(rowsBox, picked + '|' + JSON.stringify(rows) + '|' + today, function () {
        if (!picked) return el('p', { class: 'adm-hint', text: '団体を選ぶと、その団体の行が出ます。' });
        if (!rows.length) return K.note('この団体の割り当ては、まだありません。');
        var a = W.asgOf(picked, today);
        return [el('p', { class: 'ops-note', text: '今日（' + C.dayText(today) + '）: ' + (a.none ? '作業なし' : a.has ? O.data.spotsText(a.spots) : '当てはまる行がありません') }),
          K.rows(rows.map(function (r) {
            return el('div', { class: 'ops-row-main' }, [
              el('span', { class: 'ops-row-t', text: C.dayText(r.from) + (r.to !== r.from ? '〜' + C.dayText(r.to) : '') + (r.dow ? '（' + dowText(r.dow) + '）' : '') }),
              el('span', { text: r.none ? '作業なし' : O.data.spotsText(r.spots) }),
              el('span', { class: 'ops-row-x', text: (r.time ? r.time.s + '〜' + r.time.e + '　' : '') + (r.none ? '' : '鍵閉め: ' + (W.lockRooms(r).length ? '要（' + W.lockRooms(r).map(function (id) { return spotName('p:' + id); }).join('・') + '）' : '不要')) + (r.note ? '　メモ: ' + r.note : '') })
            ]);
          }))];
      });
      var zs = O.data.zones();
      setKids(zoneBox, JSON.stringify(zs), function () {
        if (!zs.length) return K.note('区画は、まだありません。');
        return K.rows(zs.map(function (z) {
          return el('div', { class: 'ops-row-main' }, [
            el('span', { class: 'ops-row-t', text: z.name + '（' + z.id.toUpperCase() + '）' }),
            el('span', { class: 'ops-row-x', text: O.data.floorWord(z.floor) + (z.nomap ? '・地図にない場所（点と言葉）' : '・地図の区画') + (z.near.length ? '　近くの教室: ' + z.near.map(function (p) { return spotName('p:' + p); }).join('・') : '') + (z.words ? '　' + z.words : '') })
          ]);
        }));
      });
    }
    var off = W.use(render), offZ = O.on('zones', render);
    render();
    return { refresh: function (why) { if (why === 'roster' || why === 'cfg') render(); }, unmount: function () { dead = true; off(); offZ(); } };
  }

  W.ui = { work: mountWork, lock: mountLock, asg: mountAsg, defineKinds: defineKinds };
})();
