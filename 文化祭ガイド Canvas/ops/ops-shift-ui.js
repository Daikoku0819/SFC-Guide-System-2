/* 文化祭ガイド Canvas 運営システム: 部品「シフト」の画面（いま・シフト・設定のシフト CSV）。 */
/*
  Loaded when one of these screens is first opened (ops-mod-shift.js: OPS.load). The records, what is worked out from
  them and every write are in ops-mod-shift.js (OPS.shift); this file only shows them and asks for the writes.

    #now     委員: 送り出しが出ていれば、それをいちばん上に（行き先、内容、「到着しました」「本部に戻りました」）。
             いまの持ち場（時刻、持ち場、場所の言葉と地図、メモ）、つぎ、まもなく交代です（5分前）、シフトが変わりました、
             今日の予定。シフトのない段階（準備期間）は、今日の作業の数と、作業の一覧への入口。
    #shift   日を選ぶ（0日目〜片付け日）→ 自分 / 時間ごと（その時間の「持ち場: 人」）/ 人ごと（表）。名前で探せる。
             本部総務: コマを直す・足す・取り消す・元に戻す、重なりと名簿にない人の知らせ、CSV の取り込みへの入口。
    設定 → シフト   日ごとのコマの数、CSV の取り込み（CSV に出てくる日を置き換える）、今のシフトの書き出し。

  Every part of a screen is built again only when what it shows has changed (a signature of its content), so that a
  button a person is about to press does not move, and a notice is read out once.
*/
(function () {
  'use strict';
  var O = window.OPS, Sh = O && O.shift;
  if (!O || !Sh || Sh.screens.now) return;
  var K = O.kit, S = O.store, A = O.auth, U = O.util, C = O.clock, el = K.el, own = U.own;

  function fill(node, sig, build) {
    if (node.opsSig === sig) return false;
    node.opsSig = sig;
    var tmp = el('div', null, build());
    K.clear(node);
    while (tmp.firstChild) node.appendChild(tmp.firstChild);
    return true;
  }
  function slotSig(s) { return s ? [s.id, s.p, s.f, s.t, s.n, s.sp, s.k, s.m, s.x] : null; }
  function span(s) { return s.f + '〜' + s.t; }
  function slotRow(s, tag) {
    var place = Sh.slotPlace(s), x = [place, s.m ? 'メモ: ' + s.m : ''].filter(function (t) { return !!t; }).join('　');
    return [el('span', { class: 'ops-shift-time', text: span(s) }),
      el('span', { class: 'ops-row-main' }, [el('span', { class: 'ops-row-t', text: s.n }), x ? el('span', { class: 'ops-row-x', text: x }) : null]),
      tag || null];
  }
  function mapOk(code) { return !!code && !!O.map && typeof O.map.draw === 'function' && O.data.spot(code).ok; }

  /* ================================================================ #now */
  Sh.screens.now = function (host, ctx) {
    var me = ctx.me, w = Sh.who(me);
    var head = el('p', { class: 'ops-now-head' });
    var outBox = el('div', { class: 'ops-now-part' }), outMap = el('div', { class: 'ops-now-map' }), outMsg = K.msgBox();
    var noteBox = el('div', { class: 'ops-now-part' }), curBox = el('div', { class: 'ops-now-part' }), curMap = el('div', { class: 'ops-now-map' });
    var listBox = el('div', { class: 'ops-now-part' }), workBox = el('div', { class: 'ops-now-part' });
    var foot = el('div', { class: 'ops-btns' }, [
      K.btn('ほかの日のシフトを見る', '', function () { O.shell.go('shift'); }),
      K.btn('本部・ヘルプ', '', function () { O.shell.go('hq'); }),
      Sh.soundBtn()
    ]);
    host.appendChild(el('div', { class: 'ops-panel ops-now' }, [head, outBox, noteBox, curBox, listBox, workBox, foot]));
    var maps = { out: null, cur: null }, mapKey = { out: '', cur: '' }, workOff = null, dead = false;
    function mapNow(which, box, code) {
      var key = mapOk(code) ? code : '';
      if (key === mapKey[which] && (!key || box.firstChild)) return;
      mapKey[which] = key;
      if (maps[which]) { try { maps[which].remove(); } catch (e) { K.report(e); } maps[which] = null; }
      K.clear(box);
      if (!key) return;
      try { maps[which] = O.map.draw(box, { spots: [key], mode: 'one' }); } catch (e) { K.report(e); }
    }
    function act(b, task, done) { K.run(b, outMsg, task, { busy: '記録しています…', done: done }); }

    function drawOut(n) {
      var o = n.out;
      var sig = o ? JSON.stringify([o.req.hid, o.sent, o.req.what, o.req.sp, o.req.where, o.req.n, o.req.by, o.req.at, !!o.req.end, Sh.active(o.req).map(function (e) { return e.sid + (e.back ? 'b' : ''); })]) : '';
      fill(outBox, sig, function () {
        if (!o) return null;
        var r = o.req, e = o.sent, others = Sh.active(r).filter(function (x) { return x.sid !== w && !x.back; }).map(function (x) { return x.sid; });
        var title = r.end ? 'ヘルプは終わりました' : e.arr ? 'ヘルプ中です' : 'ヘルプに向かってください';
        var arrBtn = !e.arr && !r.end ? K.btn('到着しました', 'primary', function (b) { act(b, function () { return Sh.arrive(r.hid, w); }, '到着を記録しました。'); }) : null;
        var backBtn = K.btn('本部に戻りました', e.arr || r.end ? 'primary' : '', function (b) { act(b, function () { return Sh.back(r.hid, w); }, '本部に戻ったことを記録しました。'); });
        return el('section', { class: 'ops-now-out', 'aria-label': 'ヘルプの送り出し' }, [
          el('div', { role: 'alert' }, [
            el('h3', { class: 'ops-now-k', text: title }),
            el('p', { class: 'ops-now-big', text: Sh.reqPlace(r) })
          ]),
          K.dl([
            ['内容', r.what],
            ['人数', r.n + '人' + (others.length ? '（いっしょに: ' + Sh.names(others) + '）' : '')],
            ['申請', Sh.label(r.by) + ' ' + C.timeText(r.at) + (r.urg ? '　急ぎ' : '')],
            ['送り出し', Sh.personName(e.by) + ' ' + C.timeText(e.at) + (e.arr ? '　到着 ' + C.timeText(e.arr) : '')]
          ]),
          r.end ? K.note('本部に戻ったら、「本部に戻りました」を押してください。待機中の一覧に戻ります。') : null,
          outMap,
          el('div', { class: 'ops-btns' }, [arrBtn, backBtn]), outMsg
        ]);
      });
      mapNow('out', outMap, o && !o.req.end ? o.req.sp : '');
    }
    function drawCur(n, on) {
      var cur = n.cur, next = n.next, chg = Sh.changedAt();
      fill(noteBox, JSON.stringify([chg, n.soon && slotSig(next), n.overlap]), function () {
        return [
          chg ? el('div', { class: 'ops-note warn ops-now-chg', role: 'status' }, [
            el('span', { text: 'シフトが変わりました（' + C.timeText(chg) + '）。今日の予定を確かめてください。' }),
            K.btn('確認しました', 'adm-small', function () { Sh.ackChange(); })
          ]) : null,
          n.soon && next ? el('p', { class: 'ops-note warn', role: 'status', text: 'まもなく交代です（' + next.f + ' から ' + Sh.slotWords(next) + '）。' }) : null,
          n.overlap ? K.note('この時間のコマが重なっています。本部総務に確認してください。', 'warn') : null
        ];
      });
      var sig = JSON.stringify([on, !!me.sid, slotSig(cur), slotSig(next), n.list.length, !!n.out, O.cfg().hq]);
      fill(curBox, sig, function () {
        if (!on) return null;
        if (!me.sid) return K.note('この ID は委員名簿に結び付いていないため、シフトを出せません。総務に確認してください。', 'warn');
        if (!n.list.length) return K.note('あなたのシフトは登録されていません。総務に確認してください。', 'warn');
        var nextLine = next ? el('p', { class: 'ops-now-next' }, [el('span', { class: 'ops-now-k', text: 'つぎ' }), el('span', { class: 'ops-shift-time', text: span(next) }), el('span', { text: Sh.slotWords(next) })]) : null;
        if (!cur) {
          return [el('section', { class: 'ops-now-cur none', 'aria-label': 'いまの持ち場' }, [
            el('p', { class: 'ops-now-big', text: next ? 'いま: 予定なし（つぎは ' + next.f + ' から ' + Sh.slotWords(next) + '）' : 'いま: 予定なし（今日の予定は終わりました）' })
          ]), nextLine];
        }
        var place = Sh.slotPlace(cur);
        return [el('section', { class: 'ops-now-cur' + (n.out ? ' under' : ''), 'aria-label': 'いまの持ち場' }, [
          el('p', { class: 'ops-now-k' }, [el('span', { text: n.out ? 'シフトの予定（ヘルプが先です）' : 'いま' }), el('span', { class: 'ops-shift-time', text: span(cur) })]),
          el('p', { class: 'ops-now-big', text: cur.n }),
          // (the map says the place in words itself; without a map the words stand here)
          place && !(mapOk(Sh.spotOf(cur)) && !n.out) ? el('p', { class: 'ops-now-place', text: place }) : null,
          cur.m ? el('p', { class: 'ops-now-memo', text: 'メモ: ' + cur.m }) : null,
          cur.k === 'stby' ? el('p', { class: 'adm-hint', text: '本部総務から声がかかったら、ヘルプに向かいます。' }) : null,
          curMap
        ]), nextLine];
      });
      mapNow('cur', curMap, on && cur && !n.out ? Sh.spotOf(cur) : '');
    }
    function drawList(n, on) {
      fill(listBox, JSON.stringify([on, n.list.map(slotSig), n.cur && n.cur.id, n.next && n.next.id, n.min >= 0 && n.list.map(function (s) { return s.tm <= n.min; })]), function () {
        if (!on || !n.list.length) return null;
        return [K.sub('今日の予定'), el('ul', { class: 'ops-rows ops-shift-list' }, n.list.map(function (s) {
          var tag = n.cur && s.id === n.cur.id ? K.state('on', 'いま') : n.next && s.id === n.next.id ? K.state('go', 'つぎ') : s.tm <= n.min ? K.state('none', '終わり') : null;
          return el('li', { class: 'ops-row' + (n.cur && s.id === n.cur.id ? ' cur' : s.tm <= n.min ? ' past' : '') }, slotRow(s, tag));
        }))];
      });
    }
    // シフトのない段階: 今日の作業の数（作業の部品があれば）と、作業の一覧への入口
    function drawWork(on) {
      var W = O.work, day = O.phase.today(), ok = !on && !!W && typeof W.board === 'function' && typeof W.use === 'function';
      if (ok && !workOff) workOff = W.use(function () { if (!dead) draw(); });
      var rows = ok && W.ready() ? W.board(day) : null, cnt = { none: 0, on: 0, done: 0 };
      if (rows) rows.forEach(function (r) { if (own(cnt, r.day.state)) cnt[r.day.state] += 1; });
      fill(workBox, JSON.stringify([on, ok, rows ? cnt : null, O.cfg().days, O.can('view:work')]), function () {
        if (on) return null;
        var d = O.cfg().days;
        return [
          K.note('シフトは、準備日0日目（' + C.dayText(d.d0) + '）から片付け日（' + C.dayText(d.cl) + '）までです。その間は、この画面に「いまの持ち場」が出ます。'),
          rows ? K.sub('今日の作業状況') : null,
          rows ? el('p', { class: 'ops-sum' }, [K.state('on', '作業中 ' + cnt.on + '団体'), K.state('ok', '終了 ' + cnt.done + '団体'), K.state('none', '未開始 ' + cnt.none + '団体')]) : null,
          O.can('view:work') ? el('div', { class: 'ops-btns' }, K.btn('作業の一覧を開く', '', function () { O.shell.go('work'); })) : null
        ];
      });
    }
    function draw() {
      if (dead) return;
      var now = C.now(), on = O.phase.feat('shift') || Sh.shift().slots.length > 0;
      head.textContent = me.name + ' さん　' + C.dayText(C.ymd(now)) + ' ' + C.timeText(now);
      if (!Sh.ready()) {
        fill(curBox, 'wait/' + Sh.error(), function () { return Sh.error() ? K.note(Sh.error(), 'err') : el('p', { class: 'ops-wait', text: '読み込み中…' }); });
        return;
      }
      var n = Sh.nowOf(w, now);
      drawOut(n); drawCur(n, on); drawList(n, on); drawWork(on);
    }
    var off = Sh.use(draw);
    draw();
    return {
      refresh: function () { draw(); },
      unmount: function () {
        dead = true; off();
        if (workOff) workOff();
        ['out', 'cur'].forEach(function (k) { if (maps[k]) { try { maps[k].remove(); } catch (e) { K.report(e); } } });
      }
    };
  };

  /* ================================================================ #shift */
  function shiftDays() {
    var d = O.cfg().days, out = [], day = d.d0, i = 0;
    while (day && day <= d.cl && i < 21) { out.push(day); day = C.addDays(day, 1); i += 1; }
    return out;
  }
  // the bands of a day: between one boundary of the slots and the next, where some slot covers it
  function bandsOf(slots) {
    var marks = {}, list = [], out = [];
    slots.forEach(function (s) { marks[s.fm] = 1; marks[s.tm] = 1; });
    Object.keys(marks).forEach(function (k) { list.push(+k); });
    list.sort(function (a, b) { return a - b; });
    for (var i = 0; i + 1 < list.length; i++) {
      var f = list[i], t = list[i + 1];
      if (slots.some(function (s) { return s.fm <= f && s.tm >= t; })) out.push({ fm: f, tm: t, f: Sh.hmOf(f), t: Sh.hmOf(t) });
    }
    return out;
  }
  function spotCell(code) {
    if (!code) return '';
    var s = O.data.spot(code), r;
    if (!s.ok) return code;
    r = O.data.findSpot(s.name);
    return r.ok && r.code === code ? s.name : code;
  }
  function staffList() { return A.staff().filter(function (s) { return !s.off; }).sort(function (a, b) { return (a.no + ' ' + a.sid) < (b.no + ' ' + b.sid) ? -1 : 1; }); }
  function personOption(s) { return { value: s.sid, label: (s.no ? s.no + ' ' : '') + s.name + (Sh.SEC_SHORT[s.sec] ? '（' + Sh.SEC_SHORT[s.sec] + '）' : '') }; }
  function hit(sid, q) {
    if (!q) return true;
    var s = A.staffBy(sid), hay = ((s ? s.no + ' ' + s.name + ' ' + (s.yomi || '') : '') + ' ' + sid + ' ' + Sh.secWord(sid)).toLowerCase();
    return q.toLowerCase().split(/\s+/).every(function (t) { return !t || hay.indexOf(t) >= 0; });
  }

  Sh.screens.shift = function (host, ctx) {
    var me = ctx.me, w = Sh.who(me), can = O.can('shift:edit') && !ctx.readOnly;
    var days = shiftDays(), today = O.phase.today();
    var st = { day: days.indexOf(today) >= 0 ? today : (today > days[days.length - 1] ? days[days.length - 1] : days[0]), view: 'me', band: -1, q: '', person: '', edit: null };
    var dead = false, offDay = null;
    var dayF = K.selectField({ label: '日', options: days.map(function (d) { return { value: d, label: C.dayText(d) + ' ' + O.phase.word(O.phase.of(d)) + (d === today ? '（今日）' : '') }; }), value: st.day,
      onChange: function (v) { st.day = v; st.band = -1; st.person = ''; st.edit = null; follow(); draw(); } });
    var views = [{ key: 'me', label: '自分' }, { key: 'time', label: '時間ごと' }, { key: 'people', label: '人ごと' }];
    views.forEach(function (v) { v.id = K.nid('t'); });
    var viewRow = K.tabRow('ops-subtabs', '表示', views, function (key, b) { st.view = key; st.person = ''; st.edit = null; K.selectIn(viewRow, b); draw(); });
    var bandF = K.selectField({ label: '時間帯', options: [], onChange: function (v) { st.band = +v; draw(); } });
    var qF = K.textField({ label: '名前・番号でさがす', onInput: function () { st.q = qF.get(); draw(); } });
    var tools = el('div', { class: 'ops-inline ops-shift-tools' }, [bandF.node, qF.node]);
    var sumBox = el('div', { class: 'ops-shift-sum' }), warnBox = el('div', { class: 'ops-shift-warn' }), body = el('div', { class: 'ops-shift-body' });
    var personBox = el('div', { class: 'ops-panel ops-shift-person', tabindex: '-1' }), formBox = el('div', { class: 'ops-panel ops-shift-edit', tabindex: '-1' }), msg = K.msgBox();
    var addBtn = can ? K.btn('コマを足す', '', function () { st.edit = { id: '', p: st.person || '' }; draw(); K.focusEl(formBox); }) : null;
    // (設定 opens on the tab it showed last: once it is on the screen, it is asked for the tab シフト)
    var csvBtn = can ? K.btn('CSV で取り込む（設定 → シフト）', '', function () {
      var off = O.on('route', function (id) { off(); if (id === 'setup' && O.setup && O.setup.tab) O.setup.tab('shift'); });
      O.shell.go('setup');
    }) : null;
    host.appendChild(el('div', { class: 'ops-panel ops-shift' }, [
      el('div', { class: 'ops-form' }, dayF.node), viewRow, tools, sumBox, warnBox,
      can ? el('div', { class: 'ops-btns' }, [addBtn, csvBtn]) : null, msg, body, personBox, formBox
    ]));
    K.selectIn(viewRow, views[0].btn);

    function follow() { if (offDay) offDay(); offDay = Sh.useDay(st.day, function () { if (!dead) draw(); }); }
    function slotsNow() { return Sh.shift(st.day).slots.filter(function (s) { return !s.x; }); }

    function viewMe(slots, min) {
      var mine = slots.filter(function (s) { return s.p === w; });
      if (!me.sid) return K.note('この ID は委員名簿に結び付いていないため、自分のシフトはありません。「時間ごと」「人ごと」で全員の予定を見られます。');
      if (!mine.length) return K.note(slots.length ? 'この日のあなたのシフトは登録されていません。' : 'この日のシフトは、まだ登録されていません。');
      return el('ul', { class: 'ops-rows ops-shift-list' }, mine.map(function (s) {
        var cur = min >= 0 && s.fm <= min && min < s.tm;
        return el('li', { class: 'ops-row' + (cur ? ' cur' : '') }, slotRow(s, cur ? K.state('on', 'いま') : null));
      }));
    }
    function viewTime(slots, bands) {
      if (!bands.length) return K.note('この日のシフトは、まだ登録されていません。');
      var b = bands[st.band] || bands[0], groups = {}, keys = [];
      slots.forEach(function (s) {
        if (!(s.fm <= b.fm && s.tm >= b.tm) || !hit(s.p, st.q)) return;
        var key = (s.k === 'post' ? '0' : s.k === 'stby' ? '1' : '2') + '|' + Sh.slotWords(s);
        if (!groups[key]) { groups[key] = { words: Sh.slotWords(s), k: s.k, place: Sh.slotPlace(s), people: [] }; keys.push(key); }
        if (groups[key].people.indexOf(s.p) < 0) groups[key].people.push(s.p);
      });
      keys.sort();
      if (!keys.length) return K.note('当てはまる人がいません。');
      return [el('p', { class: 'ops-note', role: 'status', text: b.f + '〜' + b.t + ' の持ち場（' + keys.length + 'か所）' }), el('ul', { class: 'ops-rows ops-shift-posts' }, keys.map(function (key) {
        var g = groups[key];
        g.people.sort(function (x, y) { return Sh.order(x) < Sh.order(y) ? -1 : 1; });
        return el('li', { class: 'ops-row' }, el('span', { class: 'ops-row-main' }, [
          el('span', { class: 'ops-row-t' }, [g.words, el('span', { class: 'ops-shift-n', text: '　' + g.people.length + '人' })]),
          el('span', { text: g.people.map(Sh.label).join('、') }),
          g.place && g.words.indexOf(g.place) < 0 ? el('span', { class: 'ops-row-x', text: g.place }) : null
        ]));
      }))];
    }
    function viewPeople(slots, bands) {
      var by = {}, ids = [];
      slots.forEach(function (s) { if (!by[s.p]) { by[s.p] = []; ids.push(s.p); } by[s.p].push(s); });
      // (本部総務 sees everyone of the roster, so that a person with no slot can be given one)
      if (can) staffList().forEach(function (s) { if (!by[s.sid]) { by[s.sid] = []; ids.push(s.sid); } });
      ids = ids.filter(function (p) { return hit(p, st.q); }).sort(function (x, y) { return Sh.order(x) < Sh.order(y) ? -1 : 1; });
      if (!ids.length) return K.note(slots.length ? '当てはまる人がいません。' : 'この日のシフトは、まだ登録されていません。');
      var head = el('tr', null, [el('th', { scope: 'col', text: '人' })].concat(bands.map(function (b) { return el('th', { scope: 'col', text: b.f + '〜' + b.t }); })));
      var tb = el('tbody', null, ids.map(function (p) {
        var known = !!A.staffBy(p);
        var nameBtn = el('button', { type: 'button', class: 'ops-shift-who', 'aria-expanded': st.person === p ? 'true' : 'false', text: Sh.label(p) });
        nameBtn.addEventListener('click', function () { st.person = st.person === p ? '' : p; st.edit = null; draw(); if (st.person) K.focusEl(personBox); });
        return el('tr', { class: st.person === p ? 'cur' : null }, [el('th', { scope: 'row' }, [nameBtn, known ? null : K.state('warn', '名簿にない人')])].concat(bands.map(function (b) {
          var here = by[p].filter(function (s) { return s.fm <= b.fm && s.tm >= b.tm; });
          return el('td', { class: here.length ? 'k-' + here[0].k : null }, here.length ? [here.map(function (s) { return s.n; }).join(' ／ '), here.length > 1 ? K.state('warn', '重なり') : null] : el('span', { class: 'ops-shift-none', text: '－' }));
        })));
      }));
      return [el('p', { class: 'adm-hint', text: '名前を押すと、その人の予定（場所とメモ）が下に出ます。' + (bands.length > 4 ? '表は横に動かせます。' : '') }),
        el('div', { class: 'ops-scroll', tabindex: '0', role: 'group', 'aria-label': '人ごとのシフトの表' }, el('table', { class: 'ops-table ops-shift-table' }, [el('thead', null, head), tb]))];
    }
    function drawPerson(all) {
      var p = st.person, list = p ? all.filter(function (s) { return s.p === p; }) : [];
      fill(personBox, JSON.stringify([p, st.day, list.map(slotSig), can]), function () {
        if (!p) return null;
        var live = list.filter(function (s) { return !s.x; }), gone = list.filter(function (s) { return !!s.x; });
        return [K.sub(Sh.label(p) + ' の予定（' + C.dayText(st.day) + '）'),
          live.length ? el('ul', { class: 'ops-rows ops-shift-list' }, live.map(function (s) {
            return el('li', { class: 'ops-row' }, slotRow(s, can ? el('span', { class: 'ops-row-btns' }, [
              K.btn('直す', 'adm-small', function () { st.edit = { id: s.id, p: s.p }; draw(); K.focusEl(formBox); }),
              K.btn('取り消す', 'adm-small', function (b) {
                K.ask({ title: 'このコマを取り消しますか', text: Sh.label(p) + '　' + span(s) + ' ' + s.n + '。記録は残り、元に戻せます。', yes: '取り消す', danger: true }).then(function (yes) {
                  if (yes) K.run(b, msg, function () { return Sh.cancelSlot(st.day, s.id); }, { done: 'コマを取り消しました。' });
                });
              })
            ]) : null));
          })) : K.note('この日のコマはありません。'),
          can && gone.length ? el('details', { class: 'ops-shift-gone' }, [el('summary', { text: '取り消したコマ（' + gone.length + '）' }), el('ul', { class: 'ops-rows ops-shift-list' }, gone.map(function (s) {
            return el('li', { class: 'ops-row past' }, slotRow(s, el('span', { class: 'ops-row-btns' }, K.btn('元に戻す', 'adm-small', function (b) { K.run(b, msg, function () { return Sh.restoreSlot(st.day, s.id); }, { done: 'コマを元に戻しました。' }); }))));
          }))]) : null,
          can ? el('div', { class: 'ops-btns' }, K.btn('この人にコマを足す', '', function () { st.edit = { id: '', p: p }; draw(); K.focusEl(formBox); })) : null];
      });
    }
    function drawForm(all) {
      var e = st.edit, old = e && e.id ? all.filter(function (s) { return s.id === e.id; })[0] : null;
      fill(formBox, JSON.stringify([e, st.day, slotSig(old)]), function () {
        if (!e || !can) return null;
        var people = staffList().map(personOption);
        if (old && !A.staffBy(old.p)) people.unshift({ value: old.p, label: Sh.personName(old.p) });
        var pF = K.selectField({ label: '人', required: true, options: [{ value: '', label: '選んでください' }].concat(people), value: old ? old.p : e.p });
        var fF = K.textField({ label: '開始', type: 'time', required: true, value: old ? old.f : '' }), tF = K.textField({ label: '終了', type: 'time', required: true, value: old ? old.t : '' });
        var kR = K.radios('種別', [{ value: 'post', label: '持ち場' }, { value: 'stby', label: '待機（本部）' }, { value: 'brk', label: '休憩' }]);
        kR.set(old ? old.k : 'post');
        var nF = K.textField({ label: '持ち場の名前', max: Sh.LIMITS.name, hint: '空なら、種別の名前（本部で待機・休憩）になります。', value: old ? old.n : '' });
        var sF = K.textField({ label: '場所', hint: '教室の番号（207）か、場所の名前。空でもかまいません。', value: old ? spotCell(old.sp) : '' });
        var mF = K.textField({ label: 'メモ', max: Sh.LIMITS.memo, value: old ? old.m : '' });
        var fmsg = K.msgBox();
        var save = K.btn('保存する', 'primary', function (b) {
          if (K.firstProblem([pF, fF, tF, nF, mF], fmsg)) return;
          var f = O.csv.time(fF.get()), t = O.csv.time(tF.get()), sp = '', k = kR.get() || 'post', n = nF.get();
          if (!f || !t) { K.say(fmsg, '開始と終了は、9:00 のように入れてください。', 'err'); K.focusEl(!f ? fF.input : tF.input); return; }
          if (!(f < t)) { K.say(fmsg, '終了は、開始より後の時刻にしてください。', 'err'); K.focusEl(tF.input); return; }
          if (sF.get()) {
            var r = O.data.findSpot(sF.get());
            if (!r.ok) { K.say(fmsg, '場所「' + sF.get() + '」が見つかりません。' + (r.near && r.near.length ? '近い名前: ' + r.near.join('、') : '教室の番号か、場所の名前で入れてください。'), 'err'); K.focusEl(sF.input); return; }
            sp = r.code;
          }
          if (k === 'post' && !n) { K.say(fmsg, '持ち場の名前を入力してください。', 'err'); K.focusEl(nF.input); return; }
          var pid = pF.get();
          K.run(b, fmsg, function () { return Sh.saveSlot(st.day, e.id, { p: pid, f: f, t: t, n: n, sp: sp, k: k, m: mF.get() }); }, { done: '' }).then(function (res) {
            if (!res) return;
            st.edit = null; st.person = pid;
            draw();
            K.say(msg, 'コマを保存しました。', 'ok');
            K.focusEl(personBox);
          });
        });
        return [K.sub(old ? 'コマを直す' : 'コマを足す（' + C.dayText(st.day) + '）'),
          el('div', { class: 'ops-form' }, [pF.node, el('div', { class: 'ops-inline' }, [fF.node, tF.node]), kR.node, nF.node, sF.node, mF.node]),
          el('div', { class: 'ops-btns' }, [save, K.btn('やめる', '', function () { st.edit = null; draw(); K.focusEl(st.person ? personBox : addBtn); })]), fmsg];
      });
    }
    function draw() {
      if (dead) return;
      if (!Sh.shiftGot(st.day)) { fill(body, 'wait/' + Sh.error(), function () { return Sh.error() ? K.note(Sh.error(), 'err') : el('p', { class: 'ops-wait', text: '読み込み中…' }); }); return; }
      var sh = Sh.shift(st.day), slots = sh.slots.filter(function (s) { return !s.x; }), bands = bandsOf(slots), now = C.now(), min = st.day === C.ymd(now) ? Sh.dayMin(now) : -1;
      if (st.band < 0 || st.band >= bands.length) {
        st.band = 0;
        if (min >= 0) bands.forEach(function (b, i) { if (b.fm <= min && min < b.tm) st.band = i; });
      }
      var bandSig = JSON.stringify(bands);
      if (bandF.node.opsSig !== bandSig) { bandF.node.opsSig = bandSig; bandF.fill(bands.map(function (b, i) { return { value: String(i), label: b.f + '〜' + b.t }; })); }
      bandF.set(String(st.band));
      bandF.node.hidden = st.view !== 'time' || !bands.length;
      qF.node.hidden = st.view === 'me';
      tools.hidden = st.view === 'me';
      var people = {};
      slots.forEach(function (s) { people[s.p] = 1; });
      var ov = can ? Sh.compute.overlaps(sh) : [], unknown = can ? Object.keys(people).filter(function (p) { return !A.staffBy(p); }) : [];
      fill(sumBox, JSON.stringify([slots.length, Object.keys(people).length, sh.at, sh.by, sh.src, sh.has]), function () {
        if (!sh.has) return null;
        var src = sh.src === 'csv' ? 'CSV' : sh.src === 'sample' ? 'サンプル' : '画面';
        return el('p', { class: 'adm-hint', text: Object.keys(people).length + '人・' + slots.length + 'コマ' + (sh.at ? '　最後の変更: ' + C.stampText(sh.at) + '（' + src + '）' : '') });
      });
      fill(warnBox, JSON.stringify([ov.map(function (x) { return [x.p, x.a.id, x.b.id]; }), unknown, can ? sh.bad : 0]), function () {
        if (!can) return null;
        return [
          ov.length ? el('div', { class: 'ops-note warn' }, [el('p', null, K.state('warn', '時間の重なり ' + ov.length + '件')), el('ul', { class: 'ops-shift-ov' }, ov.slice(0, 8).map(function (x) {
            return el('li', { text: Sh.label(x.p) + ': ' + span(x.a) + ' ' + x.a.n + ' と ' + span(x.b) + ' ' + x.b.n });
          })), ov.length > 8 ? el('p', { text: 'ほか ' + (ov.length - 8) + '件' }) : null]) : null,
          unknown.length ? K.note('名簿にない人のコマがあります: ' + unknown.slice(0, 10).join('、') + (unknown.length > 10 ? ' ほか' : '') + '。委員名簿を確かめてください。', 'warn') : null,
          sh.bad ? K.note('読めないコマが ' + sh.bad + '件あります（表には出ません）。CSV を取り込み直してください。', 'warn') : null
        ];
      });
      fill(body, JSON.stringify([st.view, st.day, st.band, st.q, st.person, min >= 0 ? Math.floor(min) : -1, slots.map(slotSig), can, A.staff().length]), function () {
        return st.view === 'me' ? viewMe(slots, min) : st.view === 'time' ? viewTime(slots, bands) : viewPeople(slots, bands);
      });
      drawPerson(sh.slots);
      drawForm(sh.slots);
    }
    follow();
    draw();
    return { refresh: function () { draw(); }, unmount: function () { dead = true; if (offDay) offDay(); } };
  };

  /* ================================================================ 設定 → シフト: the CSV */
  var KIND_WORDS = { '': 'post', '持ち場': 'post', '待機': 'stby', '本部で待機': 'stby', '本部待機': 'stby', '休憩': 'brk' };
  var csvDone = false;
  function defineCsv() {
    if (csvDone || !O.csv) return;
    csvDone = true;
    if (O.csv.kind('shift')) return;
    var Cs = O.csv;
    function bad(r, why) { r.state = 'err'; r.why = why; }
    function keyOf(v) { return [v.p, v.f, v.t, v.n, v.sp, v.k, v.m].join('\u0001'); }
    O.csv.define({
      id: 'shift', title: 'シフト', who: 'import:shift', always: true,
      lead: 'CSV に出てくる日付について、その日のシフトをすべて置き換えます（画面で直した分も置き換わります）。CSV にない日は、そのまま残ります。',
      cols: [{ key: 'day', name: '日付', required: true }, { key: 'no', name: '委員番号', required: true, alias: ['番号'] }, { key: 'f', name: '開始', required: true }, { key: 't', name: '終了', required: true },
        { key: 'n', name: '持ち場' }, { key: 'sp', name: '場所' }, { key: 'k', name: '種別' }, { key: 'm', name: 'メモ' }],
      sample: [['2026-11-12', '014', '9:00', '10:00', '本部で待機', 'BC会議室', '待機', ''], ['2026-11-12', '014', '10:00', '11:30', '正門受付', '受付', '持ち場', '腕章を付ける'], ['2026-11-12', '014', '12:30', '13:15', '休憩', '', '休憩', '']],
      load: function () {
        var days = shiftDays(), ctx = { days: {}, staff: A.staff() };
        return Promise.all(days.map(function (d) { return S.get('opshift/' + d).then(function (b) { ctx.days[d] = Sh.read.shift(b); }); })).then(function () { return ctx; });
      },
      check: function (rows, ctx) {
        var days = shiftDays(), byNo = {}, bySid = {}, have = {}, seen = {}, per = {}, notes = [], nOver = 0;
        ctx.staff.forEach(function (s) { if (s.no) { byNo[s.no] = s; if (/^\d+$/.test(s.no)) byNo['#' + (+s.no)] = s; } bySid[s.sid] = s; });
        days.forEach(function (d) { have[d] = {}; ctx.days[d].slots.forEach(function (s) { if (!s.x) have[d][keyOf(s)] = 1; }); });
        rows.forEach(function (r) {
          var c = r.c, day = Cs.date(c.day), no = Cs.norm(c.no), f = Cs.time(c.f), t = Cs.time(c.t), kw = Cs.norm(c.k || ''), n = Cs.norm(c.n || ''), m = Cs.norm(c.m || ''), spw = Cs.norm(c.sp || ''), sp = '';
          if (!day) return bad(r, '日付を読めません（2026-11-12 のように書いてください）。');
          if (days.indexOf(day) < 0) return bad(r, '日付は、準備日0日目（' + C.dayText(days[0]) + '）から片付け日（' + C.dayText(days[days.length - 1]) + '）までにしてください。');
          var s = byNo[no] || (/^\d+$/.test(no) ? byNo['#' + (+no)] : null) || bySid[no.toLowerCase()];
          if (!s) return bad(r, '名簿にない委員番号です。先に委員名簿を取り込んでください。');
          if (!f || !t) return bad(r, '開始と終了は、9:00 のように書いてください。');
          if (!(f < t)) return bad(r, '終了は、開始より後の時刻にしてください。');
          if (!own(KIND_WORDS, kw)) return bad(r, '種別は「持ち場」「待機」「休憩」のどれかにしてください（空は持ち場）。');
          if (n.length > Sh.LIMITS.name) return bad(r, '持ち場は ' + Sh.LIMITS.name + '文字までにしてください。');
          if (m.length > Sh.LIMITS.memo) return bad(r, 'メモは ' + Sh.LIMITS.memo + '文字までにしてください。');
          if (spw) {
            var found = O.data.findSpot(spw);
            if (!found.ok) return bad(r, '場所「' + spw + '」が見つかりません。' + (found.near && found.near.length ? '近い名前: ' + found.near.join('、') : ''));
            sp = found.code;
          }
          var k = KIND_WORDS[kw];
          if (k === 'post' && !n) return bad(r, '持ち場の名前を書いてください。');
          var v = { p: s.sid, f: f, t: t, n: n || Sh.KIND_NAME[k], sp: sp, k: k, m: m, x: 0 }, key = day + '\u0001' + keyOf(v);
          if (seen[key]) return bad(r, '同じコマが ' + seen[key] + '行目にもあります。');
          seen[key] = r.n;
          r.value = { day: day, slot: v };
          r.state = have[day][keyOf(v)] ? 'same' : 'add';
          (per[day + '/' + s.sid] || (per[day + '/' + s.sid] = [])).push(r);
        });
        Object.keys(per).forEach(function (k) {
          var l = per[k];
          for (var i = 0; i < l.length; i++) for (var j = i + 1; j < l.length; j++) {
            var a = l[i].value.slot, b = l[j].value.slot;
            if (a.f < b.t && b.f < a.t) { nOver += 1; l[j].why = '時間が ' + l[i].n + '行目と重なっています（取り込めます）'; if (!l[i].why) l[i].why = '時間が ' + l[j].n + '行目と重なっています（取り込めます）'; }
          }
        });
        var inCsv = {};
        rows.forEach(function (r) { if (r.value) inCsv[r.value.day] = (inCsv[r.value.day] || 0) + 1; });
        Object.keys(inCsv).sort().forEach(function (d) {
          var old = ctx.days[d].slots.filter(function (s) { return !s.x; }).length;
          notes.push(C.dayText(d) + ': ' + (old ? '今の ' + old + 'コマを、CSV の ' + inCsv[d] + 'コマに置き換えます。' : 'CSV の ' + inCsv[d] + 'コマを入れます。'));
        });
        if (nOver) notes.push('同じ人の時間の重なりが ' + nOver + '件あります。そのまま取り込めますが、確かめてください。');
        return { notes: notes };
      },
      writes: function (rows) {
        var by = {}, now = C.now(), me = Sh.who();
        rows.forEach(function (r) { if (r.value) (by[r.value.day] || (by[r.value.day] = [])).push(r.value.slot); });
        return Object.keys(by).sort().map(function (d) {
          var s = {};
          by[d].forEach(function (v, i) { s['c' + ('000' + (i + 1)).slice(-4)] = v; });
          return { label: C.dayText(d), run: function () { return S.set('opshift/' + d, { v: 1, s: s, at: now, by: me, src: 'csv' }); } };
        });
      },
      current: function (ctx) {
        var out = [], no = {};
        ctx.staff.forEach(function (s) { no[s.sid] = s.no || s.sid; });
        shiftDays().forEach(function (d) {
          ctx.days[d].slots.filter(function (s) { return !s.x; }).sort(function (a, b) { var ka = (no[a.p] || a.p) + ' ' + a.f, kb = (no[b.p] || b.p) + ' ' + b.f; return ka < kb ? -1 : ka > kb ? 1 : 0; }).forEach(function (s) {
            out.push([d, no[s.p] || s.p, s.f, s.t, s.n, spotCell(s.sp), Sh.KIND[s.k], s.m]);
          });
        });
        return out;
      }
    });
  }
  Sh.defineCsv = defineCsv;
  Sh.screens.setup = function (host) {
    defineCsv();
    var dead = false, sum = el('div', { class: 'ops-shift-days', 'aria-live': 'polite' });
    host.appendChild(el('div', { class: 'ops-panel ops-shift-setup' }, [
      el('p', { class: 'adm-lead', text: '全委員のシフト（準備日0日目〜片付け日）を、日ごとに CSV で取り込みます。1行が1コマです。細かい手直しは「シフト」の画面でできます。' }),
      K.sub('今のシフト'), sum,
      el('div', { class: 'ops-btns' }, K.btn('シフトの画面を開く', '', function () { O.shell.go('shift'); })),
      O.csv.panel('shift')
    ]));
    function load() {
      var days = shiftDays();
      Promise.all(days.map(function (d) { return S.get('opshift/' + d); })).then(function (docs) {
        if (dead) return;
        K.clear(sum);
        sum.appendChild(el('div', { class: 'ops-scroll', tabindex: '0', role: 'group', 'aria-label': '日ごとのシフトの数' }, el('table', { class: 'ops-table' }, [
          el('thead', null, el('tr', null, ['日', '人', 'コマ', '重なり', '最後の変更'].map(function (t) { return el('th', { scope: 'col', text: t }); }))),
          el('tbody', null, days.map(function (d, i) {
            var sh = Sh.read.shift(docs[i]), slots = sh.slots.filter(function (s) { return !s.x; }), people = {}, ov = Sh.compute.overlaps(sh).length;
            slots.forEach(function (s) { people[s.p] = 1; });
            return el('tr', null, [el('th', { scope: 'row', text: C.dayText(d) + ' ' + O.phase.word(O.phase.of(d)) }), el('td', { text: slots.length ? Object.keys(people).length + '人' : '－' }),
              el('td', null, slots.length ? slots.length + 'コマ' : K.state('warn', 'まだありません')), el('td', null, ov ? K.state('warn', ov + '件') : '－'),
              el('td', { text: sh.at ? C.stampText(sh.at) + '（' + (sh.src === 'csv' ? 'CSV' : sh.src === 'sample' ? 'サンプル' : '画面') + '）' : '－' })]);
          }))
        ])));
      }, function (e) { if (!dead) { K.clear(sum); sum.appendChild(K.note((e && e.message) || '読み込めませんでした。', 'err')); } });
    }
    var off = O.on('imported', function (x) { if (x && x.kind === 'shift') load(); });
    load();
    return { refresh: function (why) { if (why === 'cfg') load(); }, unmount: function () { dead = true; off(); } };
  };
})();
