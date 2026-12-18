/* 文化祭ガイド Canvas 運営システム: 備品の申請の画面（#req）。企画団体: 借りている物・申請済みの備品・追加申請。備品の担当: 申請への答え。 */
/*
  Loaded by ops-mod-lend.js when #req is first opened. One address, two screens (by who is in):

  企画団体     借りている物（工具・備品）、申請済みの備品（準備日1日目に受け取る分と、その場所）、追加申請（受付時間の中
               だけ: 物と数、在庫の目安 あり / 残りわずか / なし）、申請の状態（答え、受け取る場所、取り下げ）。
               受け取った物は、委員が「渡した」を記録した時に「借りている物」に入る。
  備品の担当   答えを待っている申請（古い順）: 物ごとに 申請の数・その場所で渡せる数・承認する数、受け取る場所、ひとこと。
  （本部総務） 承認 / お断り。承認した申請の「用意できました」「渡した」。本部総務は、在庫が足りない時の「それでも承認」と、
               団体の代わりの申請。
*/
(function () {
  'use strict';
  var O = window.OPS, L = O && O.lend;
  if (!O || !L || L.screens.req) return;
  var K = O.kit, U = O.util, el = K.el, own = U.own;
  var AVAIL = { ok: ['ok', 'あり'], few: ['warn', '残りわずか'], none: ['err', 'なし'] };

  function table(label, head, rows, fit) {
    return el('div', { class: fit ? 'ops-scroll ops-lend-fit' : 'ops-scroll', tabindex: '0', role: 'group', 'aria-label': label }, el('table', { class: 'ops-table' }, [
      el('thead', null, el('tr', null, head.map(function (h) { return el('th', { scope: 'col', text: h }); }))),
      el('tbody', null, rows.map(function (r) { return el('tr', null, r.map(function (c, i) { return el(i === 0 ? 'th' : 'td', i === 0 ? { scope: 'row' } : null, c); })); }))
    ]));
  }
  function spotOf(loc) { var l = O.data.loc(loc); return l && l.spot ? l.spot : ''; }
  // the things of a claim that can be asked for, each with － n ＋ : -> { node, get() { CODE: n }, clear(), hint(c, wide) }
  function pickItems(c, withAvail) {
    var steps = {}, marks = {}, list = c.items.filter(function (it) { return it.req && !it.off; });
    var node = K.rows(list.map(function (it) {
      steps[it.code] = L.ui.stepper({ label: it.name + ' の数', quiet: true, value: 0, min: 0, max: it.max || 99 });
      marks[it.code] = el('span', { class: 'ops-row-x' });
      return [el('div', { class: 'ops-row-main' }, [el('span', { class: 'ops-row-t', text: it.name }), el('span', { class: 'ops-row-x', text: (it.max ? '1回に ' + it.max + (it.unit || '') + ' まで' : '') + (it.note ? (it.max ? '・' : '') + it.note : '') }), withAvail ? marks[it.code] : null]),
        el('div', { class: 'ops-row-btns' }, [steps[it.code].node])];
    }));
    return {
      node: node, count: list.length,
      get: function () { var out = {}, k; for (k in steps) if (own(steps, k) && steps[k].get() > 0) out[k] = steps[k].get(); return out; },
      clear: function () { for (var k in steps) if (own(steps, k)) steps[k].set(0); },
      avail: function (wide) {
        for (var k in marks) if (own(marks, k)) {
          K.clear(marks[k]);
          var w = wide && own(wide.by, k) ? AVAIL[wide.by[k]] : null;
          marks[k].appendChild(el('span', { text: '在庫の目安: ' }));
          marks[k].appendChild(w ? K.state(w[0], w[1]) : el('span', { text: '確認しています…' }));
        }
      }
    };
  }

  /* ---------------------------------------------------------------- 企画団体 */
  function groupSide(host, ctx) {
    var gid = ctx.me.gid, gone = false, P = L.ui.parts(), memo = P.draw, picker = null, map = null;
    var boxes = { lead: el('div', { class: 'ops-panel' }), hold: el('div', { class: 'ops-panel' }), alloc: el('div', { class: 'ops-panel' }), form: el('div', { class: 'ops-panel' }), list: el('div', { class: 'ops-panel' }) };
    var wait = el('p', { class: 'ops-lend-wait', text: '記録を読み込んでいます…' });
    host.appendChild(el('div', { class: 'ops-lend-req' }, [boxes.lead, wait, boxes.hold, boxes.alloc, boxes.form, boxes.list]));
    function loadWide() { L.loadWide().then(function () { if (!gone && picker) picker.avail(L.wide()); }, function () { /* the words stay 確認しています… */ }); }

    function leadNow() {
      var ph = O.phase.now(), words = [];
      if (L.error()) words.push([L.error(), 'err']);
      if (ph === 'd2') words.push(['準備日2日目です。使わない備品は、借りた場所に返してください。足りない物は、下の「追加申請」で申請できます。', '']);
      if (ph === 'cl') words.push(['片付け日です。借りている工具と備品を、すべて返してください。', 'warn']);
      memo(boxes.lead, 'lead', words, function (b) { words.forEach(function (w) { b.appendChild(K.note(w[0], w[1])); }); });
    }
    function holdNow() {
      var h = L.holding(gid);
      memo(boxes.hold, 'hold', h, function (b) {
        b.appendChild(K.sub('借りている物'));
        if (!h.list.length) { b.appendChild(K.note('いま借りている工具・備品はありません。')); return; }
        b.appendChild(K.rows(h.list.map(function (x) {
          return [el('div', { class: 'ops-row-main' }, [el('span', { class: 'ops-row-t', text: x.words }), el('span', { class: 'ops-row-x', text: L.KIND_WORD[x.kind] + (x.since ? '・' + O.clock.stampText(x.since) + ' から' : '') })])];
        })));
        b.appendChild(el('p', { class: 'adm-hint', text: '返す時は、借りた場所の委員に渡してください。委員が返却を記録すると、ここから消えます。' }));
      });
    }
    function allocNow() {
      var c = L.calc(), al = own(c.alloc, gid) ? c.alloc[gid] : null, pend = c.reqs.filter(function (r) { return r.gid === gid && (r.state === 'ok' || r.state === 'rdy'); });
      memo(boxes.alloc, 'alloc', [al, pend.map(function (r) { return [r.rid, r.ans.loc]; }), O.phase.feat('equip')], function (b) {
        if (map) { map.remove(); map = null; }
        b.appendChild(K.sub('申請済みの備品'));
        if (!al) b.appendChild(K.note('申請済みの備品はありません。'));
        else {
          var left = 0;
          // (the group reads this on a phone: the table is kept narrow enough that the place to go to is seen without scrolling sideways)
          b.appendChild(table('申請済みの備品', ['品目', '申請', '受取済み', '残り', '受け取る場所'], Object.keys(al).sort().map(function (code) {
            left += al[code].left;
            return [L.itemName(code), String(al[code].q), String(al[code].given), al[code].left ? K.state('go', String(al[code].left)) : K.state('ok', '0'), L.locName(al[code].loc)];
          }), true));
          b.appendChild(K.note(!left ? '申請済みの備品は、すべて受け取りました。' : O.phase.feat('equip') ? '「受け取る場所」で、委員に団体名を伝えて受け取ってください。' : '準備日1日目から、「受け取る場所」で受け取れます。'));
        }
        // where to go: every place something waits for the group
        var spots = [];
        function see(loc) { var s = spotOf(loc); if (s && spots.indexOf(s) < 0) spots.push(s); }
        if (al) Object.keys(al).forEach(function (code) { if (al[code].left) see(al[code].loc); });
        pend.forEach(function (r) { see(r.ans.loc); });
        // (the places are marked ここ: 'many' is for places with a state of their own, and would mark none of these)
        if (spots.length) { b.appendChild(K.sub('受け取る場所')); map = O.map.draw(b, { spots: spots, mode: 'one' }); }
      });
    }
    function formNow() {
      var c = L.calc(), w = O.phase.window(), items = c.items.filter(function (it) { return it.req && !it.off; }), open = c.reqs.filter(function (r) { return r.gid === gid && r.state === 'wait'; }).length;
      var full = open >= L.LIMITS.openReqs, can = w.open && !ctx.readOnly && !full && items.length > 0;
      var made = memo(boxes.form, 'form', [w.open, w.phase, L.windowWords(), full, !!ctx.readOnly, items.map(function (it) { return [it.code, it.name, it.max, it.unit, it.note]; })], function (b, msg) {
        picker = null;
        b.appendChild(K.sub('追加申請'));
        b.appendChild(K.note(L.windowWords()));
        if (!can) {
          if (w.open && full) b.appendChild(K.note('答えを待っている申請が ' + L.LIMITS.openReqs + '件あります。答えが出てから、次の申請をしてください。', 'warn'));
          else if (w.open && !items.length) b.appendChild(K.note('追加で申請できる備品は、まだ登録されていません。'));
          else if (!w.open && w.from) b.appendChild(K.note('いまは受付時間の外です（今日の受付は ' + (+w.from.slice(0, 2)) + ':' + w.from.slice(3) + '〜' + (+w.to.slice(0, 2)) + ':' + w.to.slice(3) + '）。'));
          return;
        }
        picker = pickItems(c, true);
        var note = K.textField({ label: 'ひとこと（使う場所や理由）', max: 100, rows: 2 });
        b.appendChild(el('p', { class: 'adm-hint', text: '足りない備品と数を選んでください。在庫の目安は、申請した数を約束するものではありません。' }));
        b.appendChild(picker.node);
        b.appendChild(note.node);
        b.appendChild(el('div', { class: 'ops-btns' }, [K.btn('申請する', 'primary', function (btn) {
          var want = picker.get();
          if (K.firstProblem([note], msg)) return;
          var prob = L.reqProblem(want, L.calc());
          if (prob) { K.say(msg, prob, 'err'); return; }
          K.ask({ title: 'この内容で申請しますか', text: L.itemsText(want), yes: '申請する' }).then(function (yes) {
            if (!yes) return;
            K.run(btn, msg, function () { return L.request(gid, want, note.get()); }, { busy: '申請しています…', done: '申請しました。答えが出ると、下の「申請の状態」に出ます。' }).then(function (r) {
              if (r && picker) { picker.clear(); note.set(''); loadWide(); }
            });
          });
        }), K.btn('在庫の目安を更新', '', function () { if (picker) picker.avail(null); loadWide(); })]));
      });
      if (made && picker) { picker.avail(L.wide()); loadWide(); }
    }
    function listNow() {
      var c = L.calc(), mine = c.reqs.filter(function (r) { return r.gid === gid; }).reverse();
      memo(boxes.list, 'list', [mine.map(function (r) { return [r.rid, r.state, r.ans]; }), c.reqBad, !!ctx.readOnly], function (b, msg) {
        b.appendChild(K.sub('申請の状態'));
        if (!mine.length) { b.appendChild(K.note('追加申請は、まだありません。')); return; }
        b.appendChild(K.rows(mine.map(function (r) {
          var s = L.reqState(r), lines = [el('span', { class: 'ops-row-t', text: L.itemsText(r.items) }), el('span', { class: 'ops-row-x' }, [K.state(s.kind, s.text), el('span', { text: '　申請 ' + O.clock.stampText(r.at) })])];
          if (r.ans && r.state !== 'ng' && r.state !== 'cx') {
            lines.push(el('span', { class: 'ops-row-x', text: '承認された物: ' + L.itemsText(r.ans.items) }));
            lines.push(el('span', { class: r.state === 'rdy' ? 'ops-row-x ops-lend-strong' : 'ops-row-x', text: r.state === 'done' ? '受け取った場所: ' + L.locName(r.ans.loc) : r.state === 'rdy' ? L.locName(r.ans.loc) + ' で受け取ってください。' : '受け取る場所: ' + L.locName(r.ans.loc) + '（用意ができたら、ここに出ます）' }));
          }
          if (r.ans && r.ans.msg) lines.push(el('span', { class: 'ops-row-x', text: '委員から: ' + r.ans.msg }));
          if (r.note) lines.push(el('span', { class: 'ops-row-x', text: 'ひとこと: ' + r.note }));
          return [el('div', { class: 'ops-row-main' }, lines), el('div', { class: 'ops-row-btns' }, [r.state === 'wait' && !ctx.readOnly ? K.btn('取り下げる', 'adm-small', function (btn) {
            K.ask({ title: 'この申請を取り下げますか', text: L.itemsText(r.items), yes: '取り下げる', danger: true }).then(function (yes) {
              if (yes) K.run(btn, msg, function () { return L.cancelRequest(r); }, { busy: '取り下げています…', done: '申請を取り下げました。' });
            });
          }) : null])];
        })));
        if (c.reqBad) b.appendChild(K.note('読めない申請が ' + c.reqBad + '件あります。本部に伝えてください。', 'warn'));
      });
    }
    function data() {
      if (gone) return;
      leadNow();
      wait.hidden = L.ready();
      if (!L.ready()) return;
      holdNow(); allocNow(); formNow(); listNow();
    }
    data();
    return { data: data, refresh: function () { data(); }, unmount: function () { gone = true; if (map) map.remove(); } };
  }

  /* ---------------------------------------------------------------- 備品の担当・本部総務 */
  function staffSide(host, ctx) {
    var gone = false, P = L.ui.parts(), memo = P.draw, live = [], editing = {}, soumu = !!ctx.me.soumu;
    var boxes = { lead: el('div', { class: 'ops-panel' }), wait: el('div', { class: 'ops-panel' }), go: el('div', { class: 'ops-panel' }), proxy: el('div', { class: 'ops-panel' }), done: el('div', { class: 'ops-panel' }) };
    var waitP = el('p', { class: 'ops-lend-wait', text: '記録を読み込んでいます…' });
    host.appendChild(el('div', { class: 'ops-lend-req' }, [boxes.lead, waitP, boxes.wait, boxes.go, boxes.proxy, boxes.done]));

    // the place that can best give a claim: where the most of its first thing is free
    function bestLoc(c, r) {
      var code = Object.keys(r.items)[0], best = '', n = -1;
      O.data.locs().forEach(function (l) { var f = L.freeOf(c, code, l.id); if (l.kinds.indexOf('equip') >= 0 && f > n) { n = f; best = l.id; } });
      return best;
    }
    // the form of one answer (a new answer, or one that is corrected before the hand-over)
    function answerForm(r, said) {
      var c = L.calc(), steps = {}, frees = {}, codes = Object.keys(r.items).sort();
      var locF = K.selectField({ label: '受け取る場所', options: L.ui.locOptions('選んでください'), value: r.ans && r.ans.loc ? r.ans.loc : bestLoc(c, r), onChange: function () { upd(); } });
      var note = K.textField({ label: '団体へのひとこと', max: 100, value: r.ans ? r.ans.msg : '' }), msg = K.msgBox(), forceBox = el('div', { class: 'ops-btns' });
      var rows = K.rows(codes.map(function (code) {
        steps[code] = L.ui.stepper({ label: L.itemName(code) + ' を承認する数', quiet: true, value: r.ans && r.state !== 'ng' ? (r.ans.items[code] || 0) : r.items[code], min: 0, max: r.items[code] });
        frees[code] = el('span', { class: 'ops-row-x' });
        return [el('div', { class: 'ops-row-main' }, [el('span', { class: 'ops-row-t', text: L.itemName(code) + ' 申請 ' + r.items[code] }), frees[code]]), el('div', { class: 'ops-row-btns' }, [steps[code].node])];
      }));
      function upd() {
        var cc = L.calc(), loc = locF.get();
        codes.forEach(function (code) {
          var mine = r.ans && (r.state === 'ok' || r.state === 'rdy') && r.ans.loc === loc ? (r.ans.items[code] || 0) : 0;
          var st = loc ? (cc.stock[code] ? cc.stock[code][loc] || 0 : 0) : 0, free = loc ? L.freeOf(cc, code, loc) + mine : 0;
          K.clear(frees[code]);
          if (!loc) { frees[code].appendChild(el('span', { text: '場所を選ぶと、渡せる数が出ます。' })); return; }
          frees[code].appendChild(el('span', { text: L.locName(loc) + ' の在庫 ' + st + '・取置 ' + (st - free) + '・' }));
          frees[code].appendChild(K.state(free >= r.items[code] ? 'ok' : free > 0 ? 'warn' : 'err', '渡せる数 ' + Math.max(0, free)));
        });
      }
      function send(btn, st, force) {
        if (K.firstProblem([note], msg)) return;
        var items = {};
        codes.forEach(function (code) { items[code] = steps[code].get(); });
        K.clear(forceBox);
        K.run(btn, msg, function () { return L.answer(r, { st: st, items: items, loc: locF.get(), msg: note.get(), force: force }); }, {
          busy: '記録しています…',
          done: function (x) { return x.st === 'ng' ? 'お断りを記録しました。' : x.st === 'part' ? '一部だけ承認しました。' : '承認しました。'; },
          onFail: function (e) {
            if (e.outcome !== 'short' || !soumu) return;
            forceBox.appendChild(K.btn('それでも承認', 'adm-danger', function (b2) { send(b2, st, true); }));
          }
        }).then(function (x) {
          if (!x) return;
          delete editing[r.rid];
          K.say(said, L.groupName(r.gid) + ' の申請: ' + (x.st === 'ng' ? 'お断りを記録しました。' : x.st === 'part' ? '一部だけ承認しました。' : '承認しました。'), 'ok');
        });
      }
      var node = el('div', { class: 'ops-lend-ans' }, [
        rows, el('p', { class: 'adm-hint', text: '数を減らすと「一部だけ承認」になります。' }),
        el('div', { class: 'ops-inline' }, [locF.node, note.node]),
        el('div', { class: 'ops-btns' }, [
          K.btn('承認', 'primary', function (b) { send(b, 'ok', false); }),
          K.btn('お断り', '', function (b) {
            K.ask({ title: 'この申請をお断りしますか', text: L.groupName(r.gid) + ': ' + L.itemsText(r.items), yes: 'お断り', danger: true }).then(function (yes) { if (yes) send(b, 'ng', false); });
          }),
          r.ans ? K.btn('直すのをやめる', '', function () { delete editing[r.rid]; P.reset('go'); P.reset('done'); data(); }) : null
        ]),
        forceBox, msg
      ]);
      upd();
      return { node: node, upd: upd };
    }
    function head(r) {
      return [el('span', { class: 'ops-row-t', text: L.groupName(r.gid) + ': ' + L.itemsText(r.items) }),
        el('span', { class: 'ops-row-x', text: '申請 ' + O.clock.stampText(r.at) + (r.by !== 'g' ? '（代理: ' + O.auth.staffName(r.by) + '）' : '') + (r.note ? '・ひとこと: ' + r.note : '') })];
    }
    function waitNow() {
      var c = L.calc(), list = c.reqs.filter(function (r) { return r.state === 'wait'; });
      var made = memo(boxes.wait, 'wait', [list.map(function (r) { return [r.rid, r.items]; }), !!ctx.readOnly], function (b, msg) {
        live = live.filter(function (f) { return f.key !== 'wait'; });
        b.appendChild(K.sub('答えを待っている申請（古い順） ' + list.length + '件'));
        if (!list.length) { b.appendChild(K.note('答えを待っている申請はありません。')); return; }
        list.forEach(function (r) {
          var card = el('div', { class: 'ops-lend-card' }, head(r));
          if (!ctx.readOnly) { var f = answerForm(r, msg); card.appendChild(f.node); live.push({ key: 'wait', upd: f.upd }); }
          b.appendChild(card);
        });
      });
      return made;
    }
    function goNow() {
      var c = L.calc(), list = c.reqs.filter(function (r) { return /^(?:ok|rdy|half)$/.test(r.state); });
      return memo(boxes.go, 'go', [list.map(function (r) { return [r.rid, r.state, r.ans, !!editing[r.rid]]; }), !!ctx.readOnly], function (b, msg) {
        live = live.filter(function (f) { return f.key !== 'go'; });
        b.appendChild(K.sub('承認した申請（用意と受け渡し） ' + list.length + '件'));
        if (!list.length) { b.appendChild(K.note('受け渡しを待っている申請はありません。')); return; }
        list.forEach(function (r) {
          var s = L.reqState(r), card = el('div', { class: 'ops-lend-card' }, head(r).concat([
            el('span', { class: 'ops-row-x' }, [K.state(s.kind, s.text), el('span', { text: '　承認: ' + L.itemsText(r.ans.items) + '・受け取り: ' + L.locName(r.ans.loc) + (r.ans.msg ? '・ひとこと: ' + r.ans.msg : '') })])
          ]));
          if (ctx.readOnly) { b.appendChild(card); return; }
          if (editing[r.rid] && r.state !== 'half') { var f = answerForm(r, msg); card.appendChild(f.node); live.push({ key: 'go', upd: f.upd }); b.appendChild(card); return; }
          card.appendChild(el('div', { class: 'ops-btns' }, [
            r.state === 'ok' ? K.btn('用意できました', 'primary', function (btn) { K.run(btn, msg, function () { return L.markReady(r); }, { busy: '記録しています…', done: L.groupName(r.gid) + ' の用意ができたことを記録しました。' }); }) : null,
            K.btn(r.state === 'half' ? '受け渡しの続きを記録する' : '渡した', r.state === 'ok' ? '' : 'primary', function (btn) {
              K.ask({ title: L.groupName(r.gid) + ' に渡しましたか', text: L.itemsText(r.ans.items) + '（' + L.locName(r.ans.loc) + '）', yes: '渡した' }).then(function (yes) {
                if (yes) K.run(btn, msg, function () { return L.handOver(r); }, { busy: '記録しています…', done: function (x) { return (x && x.words) || '受け渡しを記録しました。'; } });
              });
            }),
            r.state !== 'half' ? K.btn('答えを直す', '', function () { editing[r.rid] = 1; data(); }) : null
          ]));
          b.appendChild(card);
        });
      });
    }
    function proxyNow() {
      if (!soumu || ctx.readOnly) return;
      var c = L.calc(), items = c.items.filter(function (it) { return it.req && !it.off; });
      memo(boxes.proxy, 'proxy', items.map(function (it) { return [it.code, it.name, it.max]; }), function (b, msg) {
        b.appendChild(K.sub('団体の代わりに申請する（本部総務）'));
        if (!items.length) { b.appendChild(K.note('追加で申請できる備品は、まだ登録されていません。')); return; }
        var grpF = K.selectField({ label: '団体', options: L.ui.groupOptions('選んでください') }), picker = pickItems(c, false), note = K.textField({ label: 'ひとこと', max: 100 });
        b.appendChild(el('p', { class: 'adm-hint', text: '受付時間の外でも記録できます。申請は、上の「答えを待っている申請」に入ります。' }));
        b.appendChild(el('div', { class: 'ops-inline' }, [grpF.node]));
        b.appendChild(picker.node);
        b.appendChild(note.node);
        b.appendChild(el('div', { class: 'ops-btns' }, [K.btn('代わりに申請する', '', function (btn) {
          if (!grpF.get()) { K.say(msg, '団体を選んでください。', 'err'); K.focusEl(grpF.input); return; }
          if (K.firstProblem([note], msg)) return;
          var want = picker.get(), gid = grpF.get();
          K.run(btn, msg, function () { return L.request(gid, want, note.get()); }, { busy: '申請しています…', done: L.groupName(gid) + ' の申請を記録しました。' }).then(function (r) { if (r) { picker.clear(); note.set(''); } });
        })]));
      });
    }
    function doneNow() {
      var c = L.calc(), list = c.reqs.filter(function (r) { return /^(?:done|ng|cx)$/.test(r.state); }).reverse();
      memo(boxes.done, 'done', [list.map(function (r) { return [r.rid, r.state]; }), c.reqBad, !!ctx.readOnly], function (b, msg) {
        b.appendChild(K.sub('済んだ申請 ' + list.length + '件'));
        if (c.reqBad) b.appendChild(K.note('読めない申請が ' + c.reqBad + '件あります（数に入れていません）。', 'warn'));
        if (!list.length) { b.appendChild(K.note('済んだ申請はありません。')); return; }
        b.appendChild(K.rows(list.slice(0, 60).map(function (r) {
          var s = L.reqState(r);
          return [el('div', { class: 'ops-row-main' }, head(r).concat([el('span', { class: 'ops-row-x' }, [K.state(s.kind, s.text),
            el('span', { text: r.state === 'done' ? '　' + L.itemsText(r.ans.items) + '（' + L.locName(r.ans.loc) + '）' : r.ans && r.ans.msg ? '　ひとこと: ' + r.ans.msg : '' })])])),
          el('div', { class: 'ops-row-btns' }, [r.state === 'ng' && !ctx.readOnly ? K.btn('答えを直す', 'adm-small', function () { editing[r.rid] = 1; P.reset('done'); data(); }) : null])];
        })));
        // (an お断り that is corrected: its form opens here)
        list.forEach(function (r) {
          if (r.state !== 'ng' || !editing[r.rid] || ctx.readOnly) return;
          var card = el('div', { class: 'ops-lend-card' }, head(r)), f = answerForm(r, msg);
          card.appendChild(f.node);
          b.appendChild(card);
        });
      });
    }
    function data() {
      if (gone) return;
      var err = L.error();
      memo(boxes.lead, 'lead', [err, O.phase.window()], function (b) {
        if (err) b.appendChild(K.note(err, 'err'));
        b.appendChild(K.note(L.windowWords()));
      });
      waitP.hidden = L.ready();
      if (!L.ready()) return;
      var a = waitNow(), g = goNow();
      proxyNow(); doneNow();
      // (the forms stay as the person left them; only the numbers beside them follow the records)
      if (!a || !g) live.forEach(function (f) { f.upd(); });
    }
    data();
    return { data: data, refresh: function () { data(); }, unmount: function () { gone = true; } };
  }

  L.screens.req = function (host, ctx) { return ctx.me && ctx.me.kind === 'group' ? groupSide(host, ctx) : staffSide(host, ctx); };
})();
