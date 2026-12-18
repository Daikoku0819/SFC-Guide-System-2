/* 文化祭ガイド Canvas 運営システム: 部品「シフト」の画面（本部・ヘルプ）。 */
/*
  Loaded when #hq is first opened (ops-mod-shift.js: OPS.load). The records and every write are in ops-mod-shift.js
  (OPS.shift); this file shows them and asks for the writes.

    委員（だれでも）  本部で待機中の人（いつまで）、自分の出入り（本部にいます・席を外します）、
                      ヘルプを呼ぶ（場所 ＋ 補足、内容、人数、希望する人、急ぎ）、自分の申請とその返事、
                      自分への送り出し（到着しました・本部に戻りました）。
    本部総務          ヘルプの申請の一覧（新しいものが上）: 待機中の人を選んで [送り出す]、[今は出せません]（言葉を添える）、
                      到着・本部に戻った・送り出しの取り消し・終了、出ている人、終わった申請、待機の出入りを直す。
                      新しい申請は、音（入れた端末だけ）とページの題名の数でも知らせる。
  送り出しは、総務が本人に声でも伝える。画面は、送り出された人のページ（どの画面でも、上の行と「いま」）に行き先を出す。
*/
(function () {
  'use strict';
  var O = window.OPS, Sh = O && O.shift;
  if (!O || !Sh || Sh.screens.hq) return;
  var K = O.kit, S = O.store, A = O.auth, U = O.util, C = O.clock, el = K.el, own = U.own;

  function fill(node, sig, build) {
    if (node.opsSig === sig) return false;
    node.opsSig = sig;
    var tmp = el('div', null, build());
    K.clear(node);
    while (tmp.firstChild) node.appendChild(tmp.firstChild);
    return true;
  }
  function reqSig(r) { return [r.hid, r.by, r.at, r.sp, r.where, r.what, r.n, r.want, r.urg, r.sent, r.ans, r.cx, r.end, r.state]; }
  function reqLine(r) {
    return [r.what, r.n + '人', r.want.length ? '希望: ' + Sh.names(r.want) : '', r.urg ? '急ぎ' : ''].filter(function (t) { return !!t; }).join(' / ');
  }
  function stateMark(r) { return r.state === 'new' ? 'warn' : r.state === 'ng' ? 'err' : r.state === 'sent' ? 'go' : r.state === 'arr' ? 'on' : r.state === 'cx' ? 'none' : 'ok'; }
  function staffList() { return A.staff().filter(function (s) { return !s.off; }).sort(function (a, b) { return (a.no + ' ' + a.sid) < (b.no + ' ' + b.sid) ? -1 : 1; }); }

  Sh.screens.hq = function (host, ctx) {
    var me = ctx.me, w = Sh.who(me), soumu = !!me.soumu, ro = !!ctx.readOnly, dead = false;
    var sumBox = el('div'), stbyBox = el('div', { class: 'ops-hq-part' }), selfBox = el('div', { class: 'ops-hq-part' }), myOutBox = el('div', { class: 'ops-hq-part' });
    var askBox = el('div', { class: 'ops-hq-part' }), mineBox = el('div', { class: 'ops-hq-part', tabindex: '-1' });
    var queueBox = el('div', { class: 'ops-hq-part' }), outsBox = el('div', { class: 'ops-hq-part' }), doneBox = el('div', { class: 'ops-hq-part' }), fixBox = el('div', { class: 'ops-hq-part' });
    var footBox = el('div', { class: 'ops-hq-part' }), msg = K.msgBox(), qMsg = K.msgBox(), myMsg = K.msgBox(), selfMsg = K.msgBox(), oMsg = K.msgBox();
    var st = { asking: false, pick: {}, extra: {}, ng: {}, ngOpen: {}, more: {}, fixing: false, bd: null };
    var askBtn = K.btn('ヘルプを呼ぶ', 'primary', function () { st.asking = true; draw(); var f = askBox.querySelector('select, input, textarea'); K.focusEl(f); });
    host.appendChild(el('div', { class: 'ops-panel ops-hq' }, [sumBox, soumu ? queueBox : null, soumu ? qMsg : null, myOutBox, myMsg, askBox, msg, mineBox,
      stbyBox, selfBox, selfMsg, soumu ? outsBox : null, soumu ? oMsg : null, soumu ? fixBox : null, soumu ? doneBox : null, footBox]));
    // (each part has its own line for how a write went, next to the button that was pressed)
    function run(b, task, done, box) { return K.run(b, box || msg, task, { busy: '記録しています…', done: done }); }

    /* ---------------------------------------------------------------- 待機中 */
    function drawStby(sb, now) {
      fill(sumBox, JSON.stringify([sb.list.length, sb.out.length, sb.brk.length, Math.floor(now / 60000)]), function () {
        return el('p', { class: 'ops-sum ops-hq-sum' }, [K.state('on', '待機中 ' + sb.list.length + '人'), K.state('go', '出ている人 ' + sb.out.length + '人'), K.state('none', '休憩 ' + sb.brk.length + '人'),
          el('span', { class: 'ops-hq-at', text: C.dayText(C.ymd(now)) + ' ' + C.timeText(now) + ' の時点' })]);
      });
      fill(stbyBox, JSON.stringify([sb.list, sb.off, A.staff().length]), function () {
        return [K.sub('本部で待機中（' + sb.list.length + '人）'),
          sb.list.length ? el('ul', { class: 'ops-rows ops-hq-stby' }, sb.list.map(function (p) {
            return el('li', { class: 'ops-row' }, [el('span', { class: 'ops-row-main' }, [el('span', { class: 'ops-row-t', text: Sh.label(p.sid) + (p.sid === w ? '（自分）' : '') }),
              p.src === 'in' ? el('span', { class: 'ops-row-x', text: 'シフト外（手で入れた記録）' + (p.m ? '　' + p.m : '') }) : null]),
              el('span', { class: 'ops-hq-until', text: p.until ? p.until + ' まで' : '' })]);
          })) : K.note('いま、本部で待機中の人はいません。'),
          sb.off.length ? el('p', { class: 'adm-hint', text: '席を外している人: ' + sb.off.map(function (x) { return Sh.label(x.sid) + (x.m ? '（' + x.m + '）' : ''); }).join('、') }) : null];
      });
    }
    function drawSelf(sb, n) {
      var mine = null, offNow = false;
      sb.list.forEach(function (p) { if (p.sid === w) mine = p; });
      sb.off.forEach(function (x) { if (x.sid === w) offNow = true; });
      fill(selfBox, JSON.stringify([mine, offNow, !!n.out, ro]), function () {
        if (ro || n.out) return null;
        var b;
        if (mine && mine.src === 'shift') b = K.btn('席を外します（待機から外れる）', '', function (x) { run(x, function () { return Sh.setStby(w, 'out', ''); }, '待機から外しました。戻ったら「本部に戻りました」を押してください。', selfMsg); });
        else if (mine) b = K.btn('本部を離れます（待機から外れる）', '', function (x) { run(x, function () { return Sh.setStby(w, '', ''); }, '待機から外しました。', selfMsg); });
        else if (offNow) b = K.btn('本部に戻りました（待機に戻る）', '', function (x) { run(x, function () { return Sh.setStby(w, '', ''); }, '待機に戻しました。', selfMsg); });
        else b = K.btn('本部にいます（待機に入る）', '', function (x) { run(x, function () { return Sh.setStby(w, 'in', ''); }, '待機に入れました。次のコマが始まるまで、待機中の一覧に出ます。', selfMsg); });
        return el('div', { class: 'ops-btns' }, b);
      });
    }

    /* ---------------------------------------------------------------- 自分への送り出し */
    function drawMyOut(n) {
      var o = n.out;
      fill(myOutBox, o ? JSON.stringify([o.req.hid, o.sent, !!o.req.end, o.req.what, o.req.sp, o.req.where]) : '', function () {
        if (!o) return null;
        var r = o.req, e = o.sent;
        return el('section', { class: 'ops-now-out', 'aria-label': 'ヘルプの送り出し' }, [
          el('div', { role: 'alert' }, [el('h3', { class: 'ops-now-k', text: r.end ? 'ヘルプは終わりました' : e.arr ? 'ヘルプ中です' : 'ヘルプに向かってください' }), el('p', { class: 'ops-now-big', text: Sh.reqPlace(r) })]),
          el('p', { text: r.what + '（' + Sh.label(r.by) + ' の申請。' + Sh.personName(e.by) + 'から ' + C.timeText(e.at) + (e.arr ? '、到着 ' + C.timeText(e.arr) : '') + '）' }),
          el('div', { class: 'ops-btns' }, [
            !e.arr && !r.end ? K.btn('到着しました', 'primary', function (b) { run(b, function () { return Sh.arrive(r.hid, w); }, '到着を記録しました。', myMsg); }) : null,
            K.btn('本部に戻りました', e.arr || r.end ? 'primary' : '', function (b) { run(b, function () { return Sh.back(r.hid, w); }, '本部に戻ったことを記録しました。', myMsg); }),
            K.btn('「いま」で地図を見る', '', function () { O.shell.go('now'); })
          ])
        ]);
      });
    }

    /* ---------------------------------------------------------------- ヘルプを呼ぶ */
    function placeOptions(n) {
      var out = [], seen = {}, hq = O.cfg().hq, cur = n.cur ? Sh.spotOf(n.cur) : '';
      function add(code, label) { if (!code || seen[code] || !O.data.spot(code).ok) return; seen[code] = 1; out.push({ value: code, label: label || O.data.spot(code).name }); }
      if (cur) add(cur, 'いまの持ち場: ' + O.data.spot(cur).name);
      if (hq.spot) add(hq.spot, hq.name);
      O.data.places().forEach(function (p) { add('p:' + p.id, p.name); });
      (O.data.zones ? O.data.zones() : []).forEach(function (z) { add('z:' + z.id, z.name); });
      out.push({ value: '', label: 'その他（下の「補足」に書く）' });
      return out;
    }
    function drawAsk(sb, n) {
      var canAsk = !ro && O.can('help:new');
      fill(askBox, JSON.stringify([st.asking, canAsk]), function () {
        if (!canAsk) return null;
        if (!st.asking) return [el('div', { class: 'ops-btns' }, askBtn), el('p', { class: 'adm-hint', text: 'いま本部にいる人を呼びます。前もって人手を頼む時は、掲示板の「文実ヘルプ依頼」を使ってください。' })];
        var opts = placeOptions(n);
        var spF = K.selectField({ label: '場所', options: opts, value: opts[0].value });
        var whF = K.textField({ label: '補足（場所のくわしい説明）', max: Sh.LIMITS.where, hint: '例: 入口の左。' });
        var whatF = K.textField({ label: '内容（何を手伝ってほしいか）', rows: 2, max: Sh.LIMITS.what, required: true });
        var nOpts = [];
        for (var i = 1; i <= 10; i++) nOpts.push({ value: String(i), label: i + '人' });
        var nF = K.selectField({ label: '人数', options: nOpts, value: '1' });
        var wants = sb.list.filter(function (p) { return p.sid !== w; }).map(function (p) { var c = K.checkbox(Sh.label(p.sid) + (p.until ? '　' + p.until + ' まで' : '')); c.sid = p.sid; return c; });
        var urg = K.checkbox('急ぎ');
        var fmsg = K.msgBox();
        var sendBtn = K.btn('申請する', 'primary', function (b) {
          if (K.firstProblem([whF, whatF], fmsg)) return;
          if (!spF.get() && !whF.get()) { K.say(fmsg, '場所を選ぶか、補足に場所を書いてください。', 'err'); K.focusEl(whF.input); return; }
          var want = wants.filter(function (c) { return c.input.checked; }).map(function (c) { return c.sid; });
          if (want.length > Sh.LIMITS.want) { K.say(fmsg, '希望する人は ' + Sh.LIMITS.want + '人までにしてください。', 'err'); return; }
          K.run(b, fmsg, function () { return Sh.askHelp({ sp: spF.get(), where: whF.get(), what: whatF.get(), n: +nF.get(), want: want, urg: urg.input.checked }); }, { busy: '送っています…', done: '' }).then(function (res) {
            if (!res) return;
            st.asking = false;
            draw();
            K.say(msg, 'ヘルプを申請しました。本部総務の返事を、この画面で待ってください。', 'ok');
            K.focusEl(mineBox);
          });
        });
        return el('section', { class: 'ops-hq-form', 'aria-label': 'ヘルプを呼ぶ' }, [K.sub('ヘルプを呼ぶ'),
          el('div', { class: 'ops-form' }, [spF.node, whF.node, whatF.node, nF.node,
            el('fieldset', { class: 'adm-radios ops-hq-want' }, [el('legend', { class: 'adm-label', text: '希望する人（任意）' }),
              wants.length ? wants.map(function (c) { return c.node; }) : el('p', { class: 'adm-hint', text: 'いま、待機中の人はいません。申請は送れます。' }),
              el('p', { class: 'adm-hint', text: '選ばなければ「だれでもよい」です。' })]),
            urg.node]),
          el('div', { class: 'ops-btns' }, [sendBtn, K.btn('やめる', '', function () { st.asking = false; draw(); K.focusEl(askBtn); })]), fmsg]);
      });
    }

    /* ---------------------------------------------------------------- 自分の申請 */
    function sentWords(r) {
      return Sh.active(r).map(function (e) {
        return Sh.personName(e.sid) + '　送り出し ' + C.timeText(e.at) + (e.arr ? '　到着 ' + C.timeText(e.arr) : '') + (e.back ? '　戻り ' + C.timeText(e.back) : '');
      });
    }
    function drawMine(h) {
      var mine = h.list.filter(function (r) { return r.by === w; });
      fill(mineBox, JSON.stringify([mine.map(reqSig), ro]), function () {
        if (!mine.length) return null;
        return [K.sub('自分の申請'), el('ul', { class: 'ops-rows ops-hq-reqs' }, mine.map(function (r) {
          var acts = [];
          if (!ro && (r.state === 'new' || r.state === 'ng')) acts.push(K.btn('取り下げる', 'adm-small', function (b) {
            K.ask({ title: 'この申請を取り下げますか', text: Sh.reqPlaceShort(r) + ' / ' + r.what, yes: '取り下げる', danger: true }).then(function (yes) { if (yes) run(b, function () { return Sh.cancel(r.hid); }, '申請を取り下げました。'); });
          }));
          if (!ro) Sh.active(r).forEach(function (e) {
            if (!e.arr && !e.back && !r.end) acts.push(K.btn(Sh.personName(e.sid) + ' が到着しました', 'adm-small', function (b) { run(b, function () { return Sh.arrive(r.hid, e.sid); }, '到着を記録しました。'); }));
          });
          return el('li', { class: 'ops-row ops-hq-req' }, [el('span', { class: 'ops-row-main' }, [
            el('span', { class: 'ops-row-t' }, [el('span', { class: 'ops-shift-time', text: C.timeText(r.at) }), ' ' + Sh.reqPlaceShort(r)]),
            el('span', { text: reqLine(r) }),
            el('span', null, K.state(stateMark(r), Sh.reqWords(r))),
            sentWords(r).map(function (t) { return el('span', { class: 'ops-row-x', text: t }); })
          ]), acts.length ? el('span', { class: 'ops-row-btns' }, acts) : null]);
        }))];
      });
    }

    /* ---------------------------------------------------------------- 本部総務: 申請の一覧 */
    function pickOf(r, sb) {
      // who is ticked for a request: what the person chose, else the wanted people who are on standby
      if (!st.pick[r.hid]) { st.pick[r.hid] = {}; r.want.forEach(function (sid) { if (sb.list.some(function (p) { return p.sid === sid; })) st.pick[r.hid][sid] = true; }); }
      return st.pick[r.hid];
    }
    function picker(r, sb) {
      var pick = pickOf(r, sb), extra = st.extra[r.hid] || (st.extra[r.hid] = []), gone = {};
      Sh.active(r).forEach(function (e) { if (!e.back) gone[e.sid] = 1; });
      var onList = sb.list.filter(function (p) { return !gone[p.sid]; }).map(function (p) { return p.sid; });
      var ids = onList.concat(extra.filter(function (sid) { return onList.indexOf(sid) < 0 && !gone[sid]; }));
      var boxes = ids.map(function (sid) {
        var onStby = onList.indexOf(sid) >= 0;
        var c = K.checkbox(Sh.label(sid) + (r.want.indexOf(sid) >= 0 ? '（希望）' : '') + (onStby ? '' : '（待機中ではありません）'));
        c.input.checked = !!pick[sid];
        c.input.addEventListener('change', function () { pick[sid] = c.input.checked; });
        return c.node;
      });
      var others = staffList().filter(function (s) { return ids.indexOf(s.sid) < 0 && !gone[s.sid]; });
      var addF = K.selectField({ label: 'ほかの人を足す（待機中ではない人）', options: [{ value: '', label: '選んでください' }].concat(others.map(function (s) { return { value: s.sid, label: (s.no ? s.no + ' ' : '') + Sh.label(s.sid) }; })),
        onChange: function (v) { if (!v) return; extra.push(v); pick[v] = true; draw(); } });
      var wantOff = r.want.filter(function (sid) { return ids.indexOf(sid) < 0 && !gone[sid]; });
      return el('fieldset', { class: 'adm-radios ops-hq-pick' }, [el('legend', { class: 'adm-label', text: '送り出す人（待機中 ' + onList.length + '人）' }),
        boxes.length ? boxes : el('p', { class: 'adm-hint', text: 'いま、待機中の人はいません。' }),
        wantOff.length ? el('p', { class: 'adm-hint', text: '希望の ' + Sh.names(wantOff) + ' は、いま待機中ではありません。' }) : null,
        addF.node]);
    }
    // (the list of people to send is long: it is open in the first request that waits for an answer, and in a card
    // where it was asked for; the other cards stay short, so that a phone shows several requests at once)
    function reqCard(r, sb, live, first) {
      var open = r.state === 'new' || r.state === 'ng', showPick = !!st.more[r.hid] || (open && first);
      var kids = [
        el('p', { class: 'ops-hq-req-h' }, [K.state(stateMark(r), Sh.STATE_WORD[r.state]), el('span', { class: 'ops-shift-time', text: C.timeText(r.at) }),
          el('span', { class: 'ops-row-t', text: Sh.label(r.by) + ' → ' + Sh.reqPlaceShort(r) }), r.urg ? K.state('warn', '急ぎ') : null]),
        el('p', { text: reqLine(r) }),
        r.sp ? el('p', { class: 'ops-row-x', text: Sh.reqPlace(r) }) : null,
        r.ans && open ? el('p', { class: 'ops-row-x', text: '返事: 今は出せません' + (r.ans.msg ? '（' + r.ans.msg + '）' : '') + '　' + Sh.personName(r.ans.by) + ' ' + C.timeText(r.ans.at) }) : null
      ];
      var act = Sh.active(r);
      if (act.length) kids.push(el('ul', { class: 'ops-hq-sent' }, act.map(function (e) {
        return el('li', null, [el('span', { text: Sh.label(e.sid) + '　送り出し ' + C.timeText(e.at) + (e.arr ? '　到着 ' + C.timeText(e.arr) : '') + (e.back ? '　本部に戻りました ' + C.timeText(e.back) : '') }),
          e.back || ro ? null : el('span', { class: 'ops-row-btns' }, [
            e.arr ? null : K.btn('到着にする', 'adm-small', function (b) { run(b, function () { return Sh.arrive(r.hid, e.sid); }, '到着を記録しました。', qMsg); }),
            K.btn('本部に戻った', 'adm-small', function (b) { run(b, function () { return Sh.back(r.hid, e.sid); }, Sh.personName(e.sid) + ' を待機に戻しました。', qMsg); }),
            e.arr ? null : K.btn('送り出しを取り消す', 'adm-small', function (b) {
              K.ask({ title: 'この送り出しを取り消しますか', text: Sh.label(e.sid) + ' → ' + Sh.reqPlaceShort(r) + '。本人の画面から、送り出しの知らせが消えます。', yes: '取り消す', danger: true }).then(function (yes) {
                if (yes) run(b, function () { return Sh.unsend(r.hid, e.sid); }, '送り出しを取り消しました。', qMsg);
              });
            })
          ])]);
      })));
      if (ro) return el('li', { class: 'ops-hq-card', 'data-state': r.state }, kids);
      if (showPick) kids.push(picker(r, sb));
      var btns = [];
      if (showPick) btns.push(K.btn(live ? '送り出す' : '確認中…', 'primary', function (b) {
        var pick = st.pick[r.hid] || {}, sids = Object.keys(pick).filter(function (sid) { return pick[sid]; });
        if (!sids.length) { K.say(qMsg, '送り出す人を選んでください。', 'err'); return; }
        run(b, function () { return Sh.send(r.hid, sids); }, Sh.names(sids) + ' を送り出しました。本人に、声でも伝えてください。', qMsg).then(function (res) {
          if (res) { delete st.pick[r.hid]; delete st.extra[r.hid]; delete st.more[r.hid]; st.pick[r.hid] = {}; draw(); }
        });
      }));
      else if (open) btns.push(K.btn('送り出す人を選ぶ', 'primary', function () { st.more[r.hid] = true; draw(); focusPick(r.hid); }));
      else btns.push(K.btn('人を足す', '', function () { st.more[r.hid] = true; st.pick[r.hid] = {}; draw(); focusPick(r.hid); }));
      if (!live && showPick) btns[0].setAttribute('aria-disabled', 'true');
      if (open) btns.push(K.btn('今は出せません', '', function () { st.ngOpen[r.hid] = !st.ngOpen[r.hid]; draw(); var f = queueBox.querySelector('[data-ng="' + r.hid + '"] input'); if (f) K.focusEl(f); }));
      btns.push(K.btn('終了', '', function (b) {
        var out = act.filter(function (e) { return !e.back; });
        K.ask({ title: 'この申請を終了にしますか', text: Sh.label(r.by) + ' → ' + Sh.reqPlaceShort(r) + (out.length ? '。' + Sh.names(out.map(function (e) { return e.sid; })) + ' は、本部に戻るまで「出ている人」に残ります。' : ''), yes: '終了にする' }).then(function (yes) {
          if (yes) run(b, function () { return Sh.end(r.hid); }, '申請を終了にしました。', qMsg);
        });
      }));
      kids.push(el('div', { class: 'ops-btns' }, btns));
      if (open && st.ngOpen[r.hid]) {
        var ngF = K.textField({ label: '添える言葉（任意）', max: Sh.LIMITS.msg, hint: '例: 10:30 以降なら出せます。', value: st.ng[r.hid] || '', onInput: function () { st.ng[r.hid] = ngF.get(); } });
        kids.push(el('div', { class: 'ops-inline ops-hq-ng', 'data-ng': r.hid }, [ngF.node, K.btn('返事を送る', '', function (b) {
          if (K.firstProblem([ngF], qMsg)) return;
          run(b, function () { return Sh.refuse(r.hid, ngF.get()); }, '「今は出せません」と返事しました。', qMsg).then(function (res) { if (res) { delete st.ngOpen[r.hid]; delete st.ng[r.hid]; draw(); } });
        })]));
      }
      return el('li', { class: 'ops-hq-card', 'data-state': r.state, 'data-hid': r.hid }, kids);
    }
    function focusPick(hid) {
      var f = queueBox.querySelector('[data-hid="' + hid + '"] .ops-hq-pick input');
      if (f) K.focusEl(f);
    }
    function drawQueue(h, sb) {
      var open = h.list.filter(Sh.open), rank = { 'new': 0, ng: 1, sent: 2, arr: 3 }, live = Sh.live();
      open.sort(function (a, b) { return rank[a.state] - rank[b.state] || (a.state === 'new' && a.urg !== b.urg ? (a.urg ? -1 : 1) : 0) || a.at - b.at; });
      var nNew = open.filter(function (r) { return r.state === 'new'; }).length;
      fill(queueBox, JSON.stringify([open.map(reqSig), sb.list.map(function (p) { return p.sid; }), st.extra, st.more, st.ngOpen, live, ro, A.staff().length]), function () {
        return [K.sub('ヘルプの申請' + (nNew ? '（新しい ' + nNew + '）' : '')),
          open.length ? el('ul', { class: 'ops-hq-cards' }, open.map(function (r, i) { return reqCard(r, sb, live, i === 0); })) : K.note('いま、対応する申請はありません。')];
      });
    }
    function drawOuts(sb) {
      fill(outsBox, JSON.stringify([sb.out.map(function (o) { return [o.sid, o.req.hid, o.sent, !!o.req.end]; }), ro]), function () {
        if (!sb.out.length) return null;
        return [K.sub('出ている人（' + sb.out.length + '人）'), el('ul', { class: 'ops-rows' }, sb.out.map(function (o) {
          return el('li', { class: 'ops-row' }, [el('span', { class: 'ops-row-main' }, [
            el('span', { class: 'ops-row-t', text: Sh.label(o.sid) + ' → ' + Sh.reqPlaceShort(o.req) }),
            el('span', { class: 'ops-row-x', text: '送り出し ' + C.timeText(o.sent.at) + (o.sent.arr ? '　到着 ' + C.timeText(o.sent.arr) : '') + (o.req.end ? '　申請は終了' : '') })]),
            ro ? null : el('span', { class: 'ops-row-btns' }, K.btn('本部に戻った', 'adm-small', function (b) { run(b, function () { return Sh.back(o.req.hid, o.sid); }, Sh.personName(o.sid) + ' を待機に戻しました。', oMsg); }))]);
        }))];
      });
    }
    function drawDone(h) {
      var done = h.list.filter(function (r) { return !Sh.open(r); });
      fill(doneBox, JSON.stringify([done.map(reqSig), h.bad]), function () {
        return [done.length ? el('details', { class: 'ops-hq-done' }, [el('summary', { text: '終わった申請（今日 ' + done.length + '件）' }), el('ul', { class: 'ops-rows' }, done.map(function (r) {
          return el('li', { class: 'ops-row' }, el('span', { class: 'ops-row-main' }, [
            el('span', { class: 'ops-row-t' }, [el('span', { class: 'ops-shift-time', text: C.timeText(r.at) }), ' ' + Sh.label(r.by) + ' → ' + Sh.reqPlaceShort(r)]),
            el('span', { text: reqLine(r) }), el('span', null, K.state(stateMark(r), Sh.reqWords(r))),
            sentWords(r).map(function (t) { return el('span', { class: 'ops-row-x', text: t }); })]));
        }))]) : null,
          h.bad ? K.note('読めない申請が ' + h.bad + '件あります。', 'warn') : null];
      });
    }
    /* ---------------------------------------------------------------- 本部総務: 待機の出入りを直す */
    function drawFix(sb) {
      var marks = Sh.stby(), ids = Object.keys(marks).sort(function (a, b) { return marks[b].at - marks[a].at; });
      fill(fixBox, JSON.stringify([st.fixing, ids.map(function (k) { return marks[k]; }), ro, A.staff().length]), function () {
        if (ro) return null;
        if (!st.fixing) return el('div', { class: 'ops-btns' }, K.btn('待機の出入りを直す', '', function () { st.fixing = true; draw(); var f = fixBox.querySelector('select'); K.focusEl(f); }));
        var pF = K.selectField({ label: '人', required: true, options: [{ value: '', label: '選んでください' }].concat(staffList().map(function (s) { return { value: s.sid, label: (s.no ? s.no + ' ' : '') + Sh.label(s.sid) }; })) });
        var kR = K.radios('記録すること', [{ value: 'in', label: '本部にいる（待機に入れる）' }, { value: 'out', label: '本部にいない（待機から外す）' }]);
        kR.set('in');
        var mF = K.textField({ label: 'メモ（任意）', max: Sh.LIMITS.stbyMemo });
        var fmsg = K.msgBox();
        return el('section', { class: 'ops-hq-form', 'aria-label': '待機の出入りを直す' }, [K.sub('待機の出入りを直す'),
          el('p', { class: 'adm-hint', text: 'シフトにない人が本部にいる時、待機の人が席を外した時に記録します。その人の次のコマが始まるまで有効です。' }),
          el('div', { class: 'ops-form' }, [pF.node, kR.node, mF.node]),
          el('div', { class: 'ops-btns' }, [K.btn('記録する', 'primary', function (b) {
            if (K.firstProblem([pF, mF], fmsg)) return;
            K.run(b, fmsg, function () { return Sh.setStby(pF.get(), kR.get() || 'in', mF.get()); }, { busy: '記録しています…', done: '記録しました。' });
          }), K.btn('閉じる', '', function () { st.fixing = false; draw(); })]), fmsg,
          ids.length ? el('ul', { class: 'ops-rows' }, ids.map(function (sid) {
            var e = marks[sid];
            return el('li', { class: 'ops-row' }, [el('span', { class: 'ops-row-main' }, [el('span', { class: 'ops-row-t', text: Sh.label(sid) + ': ' + (e.st === 'in' ? '本部にいる' : '本部にいない') }),
              el('span', { class: 'ops-row-x', text: C.timeText(e.at) + ' ' + Sh.personName(e.by) + (e.m ? '　' + e.m : '') })]),
              el('span', { class: 'ops-row-btns' }, K.btn('消す', 'adm-small', function (b) { K.run(b, fmsg, function () { return Sh.setStby(sid, '', ''); }, { busy: '記録しています…', done: '手直しを消しました。' }); }))]);
          })) : null]);
      });
    }
    function drawFoot() {
      fill(footBox, JSON.stringify([st.bd, soumu]), function () {
        return [st.bd ? el('p', { class: 'ops-note' }, [K.state('warn', '掲示板のヘルプ依頼: 未解決 ' + st.bd), ' ', el('a', { href: '#board', text: '掲示板を開く' })]) : null,
          el('div', { class: 'ops-btns' }, Sh.soundBtn()),
          el('p', { class: 'adm-hint', text: soumu ? '音を入れた端末では、新しい申請が来た時に音が鳴ります（この画面を開いている間）。ページの題名にも数が出ます。' : '音を入れた端末では、自分が送り出された時に音が鳴ります（この画面を開いている間）。' })];
      });
    }
    function draw() {
      if (dead) return;
      if (!Sh.ready()) { fill(stbyBox, 'wait/' + Sh.error(), function () { return Sh.error() ? K.note(Sh.error(), 'err') : el('p', { class: 'ops-wait', text: '読み込み中…' }); }); return; }
      var now = C.now(), sb = Sh.standby(now), h = Sh.help(), n = Sh.nowOf(w, now);
      drawStby(sb, now); drawSelf(sb, n); drawMyOut(n); drawAsk(sb, n); drawMine(h);
      if (soumu) { drawQueue(h, sb); drawOuts(sb); drawDone(h); drawFix(sb); }
      drawFoot();
    }
    var off = Sh.use(draw), offBd = null;
    // 掲示板の「文実ヘルプ依頼」で、まだ解決していないものの数（掲示板を使える委員だけ）
    if (me.kind === 'staff' && O.can('board:use')) {
      offBd = S.watch({ col: 'bdhelp' }, function (snap) {
        var n = 0;
        snap.docs.forEach(function (x) { var d = x.data; if (U.isObj(d) && !U.isObj(d.del) && U.isObj(d.st) && d.st.v !== 'done') n += 1; });
        st.bd = n || null;
        window.setTimeout(function () { if (!dead) drawFoot(); }, 0);
      }, U.noop);
    }
    draw();
    return { refresh: function () { draw(); }, unmount: function () { dead = true; off(); if (offBd) offBd(); } };
  };
})();
