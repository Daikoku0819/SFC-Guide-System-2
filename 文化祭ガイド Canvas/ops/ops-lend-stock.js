/* 文化祭ガイド Canvas 運営システム: 在庫の画面（#stock）。拠点ごとの在庫、工具の番号ごとの今の場所、団体別、履歴、調整と移動。 */
/*
  Loaded by ops-mod-lend.js when #stock is first opened. Every number here is worked out from the records
  (OPS.lend.calc()); nothing on this screen writes a count over another.

  備品        品目 × 拠点 の表（在庫、取置、貸出中、合計）。場所を選ぶと、その場所の在庫と、そこで渡す予定（取り置き）。
              番号つきの備品は、番号ごとの今の場所。書き出す（CSV）。
  工具        番号ごとの今の場所（どの団体が持っているか）、数で数える工具の在庫。
  団体別      団体ごとの、借りている工具・備品、申請済みの残り、追加申請。団体を選ぶと、その団体の記録。
  履歴        貸出・返却の記録（新しい順）。団体・品目・日で絞る。取り消し（本人の10分以内、備品の担当）。書き出す。
  調整・移動  備品の担当と本部総務: 数え直しなどの調整、拠点の間の移動、その取り消し。
  品目 / QR ラベル   備品の担当と本部総務: ops-lend-admin.js（品目のマスタ、CSV の取り込み、ラベルの紙）。
*/
(function () {
  'use strict';
  var O = window.OPS, L = O && O.lend;
  if (!O || !L || L.screens.stock) return;
  var K = O.kit, U = O.util, el = K.el, own = U.own;
  var HOW_WORD = { qr: 'QR', ph: '写真', man: '手入力', alloc: '申請済み', req: '追加申請', fix: '訂正' };
  var WHY = ['数え直し', '破損', '紛失', '追加で入った', 'その他'];
  var SHOW = 200;

  // a table that scrolls sideways by itself (the page never does)
  function table(label, head, rows) {
    return el('div', { class: 'ops-scroll', tabindex: '0', role: 'group', 'aria-label': label }, el('table', { class: 'ops-table' }, [
      el('thead', null, el('tr', null, head.map(function (h) { return el('th', { scope: 'col', text: h }); }))),
      el('tbody', null, rows.map(function (r) {
        return el('tr', { class: r.err ? 'err' : null }, r.cells.map(function (c, i) { return el(i === 0 ? 'th' : 'td', i === 0 ? { scope: 'row' } : null, c); }));
      }))
    ]));
  }
  function csvSave(name, head, rows) { return K.saveFile(name + '-' + O.clock.ymd(O.clock.now()) + '.csv', O.csv.text(head, rows), 'text/csv;charset=utf-8'); }
  function locsOf(c, kind) {
    return c.locs.filter(function (l) {
      var info = O.data.loc(l);
      if (info && info.kinds.indexOf(kind) >= 0) return true;
      return c.items.some(function (it) { return it.kind === kind && ((c.stock[it.code][l] || 0) !== 0 || (own(c.resv, it.code) && c.resv[it.code][l])); });
    });
  }
  function resvOf(c, code, l) { return own(c.resv, code) && c.resv[code][l] ? c.resv[code][l] : 0; }
  function shown(c, it) { return !it.off || c.total[it.code] > 0 || c.out[it.code] > 0; }
  // the words of one record of the ledger
  function evThing(e) { return L.thing(e.i, e.u, e.u ? null : e.q); }

  L.screens.stock = function (host, ctx) {
    var gone = false, cur = '', sig = {}, built = {}, fac = O.can('stock:adj'), admin = O.can('import:item'), P = L.ui.parts();
    var defs = [{ key: 'equip', label: '備品' }, { key: 'tool', label: '工具' }, { key: 'group', label: '団体別' }, { key: 'hist', label: '履歴' }];
    if (fac) defs.push({ key: 'adj', label: '調整・移動' });
    if (admin) { defs.push({ key: 'items', label: '品目' }); defs.push({ key: 'labels', label: 'QR ラベル' }); }
    var panels = {}, wait = el('p', { class: 'ops-lend-wait', text: '記録を読み込んでいます…' }), lead = el('div', { class: 'ops-panel' });
    defs.forEach(function (d) { d.id = K.nid('st'); d.controls = K.nid('sp'); });
    var row = K.tabRow('ops-subtabs', '在庫の表示', defs, function (key) { pick(key); });
    host.appendChild(el('div', { class: 'ops-lend-stock' }, [lead, row, wait].concat(defs.map(function (d) {
      panels[d.key] = el('div', { class: 'ops-panel', id: d.controls, role: 'tabpanel', 'aria-labelledby': d.id, hidden: true });
      return panels[d.key];
    }))));

    function memo(box, key, signature, build) { return P.draw(box, key, signature, build); }
    function pick(key) {
      cur = key;
      defs.forEach(function (d) { panels[d.key].hidden = d.key !== key; if (d.key === key) K.selectIn(row, d.btn); });
      data();
    }

    /* -- the table of items and places (備品, and the tools that are counted) */
    function matrix(box, c, kind, track, loc) {
      var locs = locsOf(c, kind), items = c.items.filter(function (it) { return it.kind === kind && (!track || it.track === track) && shown(c, it); }), odd = [];
      if (!items.length) { box.appendChild(K.note(L.KIND_WORD[kind] + 'は、まだ登録されていません。')); return; }
      if (loc) {
        var rows = [];
        items.forEach(function (it) {
          var n = c.stock[it.code][loc] || 0, r = resvOf(c, it.code, loc);
          if (!n && !r) return;
          if (n < 0) odd.push(it.name);
          rows.push({ err: n < 0, cells: [it.name, String(n) + (it.unit || ''), r ? String(r) : '－', n - r < 0 ? K.state('warn', String(n - r)) : String(n - r)] });
        });
        if (!rows.length) box.appendChild(K.note(L.locName(loc) + ' には、' + L.KIND_WORD[kind] + 'の在庫がありません。'));
        else box.appendChild(table(L.locName(loc) + ' の在庫', ['品目', '在庫', '取置', '渡せる数'], rows));
      } else {
        box.appendChild(table(L.KIND_WORD[kind] + 'の在庫', ['品目'].concat(locs.map(L.locName)).concat(['貸出中', '合計', '状態']), items.map(function (it) {
          var bad = false, tight = false;
          var cells = [el('span', null, [it.name, el('span', { class: 'ops-lend-code', text: ' ' + it.code })])].concat(locs.map(function (l) {
            var n = c.stock[it.code][l] || 0, r = resvOf(c, it.code, l);
            if (n < 0) bad = true;
            if (r > n) tight = true;
            return String(n) + (r ? '（取置 ' + r + '）' : '');
          }));
          if (bad) odd.push(it.name);
          cells.push(String(c.out[it.code]), String(c.total[it.code]) + (it.unit || ''), bad ? K.state('err', '数が合いません') : tight ? K.state('warn', '取置が在庫より多い') : it.off ? K.state('none', '使用停止') : '－');
          return { err: bad, cells: cells };
        })));
      }
      if (odd.length) box.insertBefore(K.note('数が合いません。数え直して、調整してください: ' + odd.join('、'), 'err'), box.firstChild);
    }
    // what is kept for someone at a place: 申請済みの備品 not handed over yet, 追加申請 approved and waiting
    function promised(box, c, loc) {
      var by = {}, gids = [];
      function put(gid, words) { if (!own(by, gid)) { by[gid] = []; gids.push(gid); } by[gid].push(words); }
      Object.keys(c.alloc).sort().forEach(function (gid) {
        var w = [];
        Object.keys(c.alloc[gid]).sort().forEach(function (code) { var a = c.alloc[gid][code]; if (a.loc === loc && a.left) w.push(L.itemName(code) + ' ' + a.left); });
        if (w.length) put(gid, '申請済み: ' + w.join('、'));
      });
      c.reqs.forEach(function (r) { if ((r.state === 'ok' || r.state === 'rdy') && r.ans.loc === loc) put(r.gid, '追加申請: ' + L.itemsText(r.ans.items) + '（' + L.reqState(r).text + '）'); });
      box.appendChild(K.sub(L.locName(loc) + ' で渡す予定（取り置き）'));
      if (!gids.length) { box.appendChild(K.note('この場所の取り置きはありません。')); return; }
      box.appendChild(K.rows(gids.map(function (gid) {
        return [el('div', { class: 'ops-row-main' }, [el('span', { class: 'ops-row-t', text: L.groupName(gid) })].concat(by[gid].map(function (w) { return el('span', { class: 'ops-row-x', text: w }); })))];
      })));
    }
    // the numbered things of a kind: where each one is now
    function units(box, c, kind, onlyOut) {
      var rows = [], all = 0, out = 0;
      c.items.forEach(function (it) {
        if (it.kind !== kind || it.track !== 'unit' || !shown(c, it)) return;
        for (var n = 1; n <= it.units; n++) {
          var u = L.unitNo(it, n), at = c.unitAt[it.code][u];
          all += 1;
          if (at.gid) out += 1;
          if (onlyOut && !at.gid) continue;
          rows.push({ cells: [it.name, u, at.gid ? K.state('go', '貸出中: ' + L.groupName(at.gid)) : L.locName(at.loc), at.a ? O.clock.stampText(at.a) : '－'] });
        }
      });
      if (!all) return;
      box.appendChild(el('p', { class: 'ops-sum' }, [K.state(out ? 'go' : 'none', '貸出中 ' + out), el('span', { text: '全 ' + all })]));
      if (rows.length) box.appendChild(table('番号ごとの今の場所', ['品目', '番号', 'いまの場所', 'いつから'], rows));
      else box.appendChild(K.note('貸出中の物はありません。'));
    }
    function stockSig(c, kind) {
      return c.items.filter(function (it) { return it.kind === kind; }).map(function (it) { return [it.code, it.name, it.off, c.stock[it.code], c.resv[it.code] || 0, c.out[it.code], c.unitAt[it.code] || 0]; });
    }

    var build = {};
    build.equip = function (box) {
      var locF = K.selectField({ label: '場所', options: [{ value: '', label: 'すべての場所' }].concat(O.data.locs().map(function (l) { return { value: l.id, label: l.name }; })), value: '', onChange: function () { draw(); } });
      var out = el('div', { class: 'ops-panel' }), msg = K.msgBox();
      box.appendChild(el('div', { class: 'ops-inline' }, [locF.node]));
      box.appendChild(out);
      box.appendChild(el('div', { class: 'ops-btns' }, [K.btn('書き出す（CSV）', '', function (b) {
        K.run(b, msg, function () {
          var c = L.calc(), locs = c.locs;
          return csvSave('zaiko', ['コード', '名前', '種類', '管理'].concat(locs.map(L.locName)).concat(['取置', '貸出中', '合計']), c.items.map(function (it) {
            var rv = 0;
            locs.forEach(function (l) { rv += resvOf(c, it.code, l); });
            return [it.code, it.name, L.KIND_WORD[it.kind], it.track === 'unit' ? '番号' : '数'].concat(locs.map(function (l) { return String(c.stock[it.code][l] || 0); })).concat([String(rv), String(c.out[it.code]), String(c.total[it.code])]);
          }));
        }, { busy: '保存しています…', done: '在庫を CSV で保存しました。', fail: 'ファイルを保存できませんでした。' });
      }), fac ? K.btn('調整・移動へ', '', function () { pick('adj'); K.focusEl(panels.adj.querySelector('select')); }) : null]));
      box.appendChild(msg);
      function draw() {
        var c = L.calc(), loc = locF.get();
        memo(out, 'equip', [loc, stockSig(c, 'equip'), loc ? [c.alloc, c.reqs.map(function (r) { return [r.rid, r.state]; })] : 0], function (b) {
          matrix(b, c, 'equip', '', loc);
          if (loc) promised(b, c, loc);
          else if (c.items.some(function (it) { return it.kind === 'equip' && it.track === 'unit'; })) { b.appendChild(K.sub('番号つきの備品')); units(b, c, 'equip', false); }
        });
      }
      return { draw: draw };
    };
    build.tool = function (box) {
      var only = K.checkbox('貸出中の物だけを出す'), out = el('div', { class: 'ops-panel' });
      only.input.addEventListener('change', function () { draw(); });
      box.appendChild(only.node);
      box.appendChild(out);
      function draw() {
        var c = L.calc();
        memo(out, 'tool', [only.input.checked, stockSig(c, 'tool')], function (b) {
          if (!c.items.some(function (it) { return it.kind === 'tool'; })) { b.appendChild(K.note('工具は、まだ登録されていません。')); return; }
          b.appendChild(K.sub('番号つきの工具'));
          units(b, c, 'tool', only.input.checked);
          if (c.items.some(function (it) { return it.kind === 'tool' && it.track === 'count'; })) { b.appendChild(K.sub('数で数える工具')); matrix(b, c, 'tool', 'count', ''); }
        });
      }
      return { draw: draw };
    };
    build.group = function (box) {
      var grpF = K.selectField({ label: '団体', options: L.ui.groupOptions('すべての団体（一覧）'), value: '', onChange: function () { draw(); } });
      var only = K.checkbox('借りている物がある団体だけを出す'), out = el('div', { class: 'ops-panel' });
      only.input.addEventListener('change', function () { draw(); });
      box.appendChild(el('div', { class: 'ops-inline' }, [grpF.node]));
      box.appendChild(only.node);
      box.appendChild(out);
      function draw() {
        var c = L.calc(), gid = grpF.get();
        only.node.hidden = !!gid;
        memo(out, 'group', [gid, only.input.checked, c.hold, c.alloc, c.reqs.map(function (r) { return [r.rid, r.state]; }), gid ? c.ev.length + '/' + c.ev.filter(function (e) { return !!e.x; }).length : 0], function (b) {
          if (gid) { one(b, c, gid); return; }
          var rows = [], holders = 0;
          O.auth.groups().sort(function (x, y) { return x.code < y.code ? -1 : x.code > y.code ? 1 : 0; }).forEach(function (g) {
            var h = L.holding(g.gid), al = own(c.alloc, g.gid) ? c.alloc[g.gid] : {}, left = [], rq = c.reqs.filter(function (r) { return r.gid === g.gid && /^(?:wait|ok|rdy|half)$/.test(r.state); });
            Object.keys(al).sort().forEach(function (code) { if (al[code].left) left.push(L.itemName(code) + ' ' + al[code].left); });
            var has = h.tools + h.equip > 0;
            if (has) holders += 1;
            if (only.input.checked ? !has : (!has && !left.length && !rq.length && !h.list.length)) return;
            rows.push({ cells: [g.name, h.toolWords.join('、') || '－', h.equipWords.join('、') || '－', left.join('、') || '－', rq.length ? rq.map(function (r) { return L.reqState(r).text; }).join('、') : '－'] });
          });
          b.appendChild(el('p', { class: 'ops-sum' }, [K.state(holders ? 'go' : 'ok', '返っていない物がある団体 ' + holders)]));
          if (O.phase.now() === 'cl' && holders) b.appendChild(K.note('片付け日です。下の団体から、工具と備品を返してもらってください。', 'warn'));
          if (!rows.length) b.appendChild(K.note(only.input.checked ? '借りている物がある団体はありません。' : '貸出・申請の記録がある団体はありません。'));
          else b.appendChild(table('団体別の貸出', ['団体', '工具', '備品', '申請済みの残り', '追加申請'], rows.map(function (r) { r.cells = r.cells.map(function (x, i) { return i === 0 ? x : el('span', { class: 'ops-lend-cell', text: x }); }); return r; })));
        });
      }
      function one(b, c, gid) {
        var h = L.holding(gid), al = own(c.alloc, gid) ? c.alloc[gid] : null, rq = c.reqs.filter(function (r) { return r.gid === gid; }), evs = c.ev.filter(function (e) { return e.gid === gid; }).reverse();
        b.appendChild(K.sub(L.groupName(gid) + ' が借りている物'));
        if (!h.list.length) b.appendChild(K.note('いま借りている物はありません。'));
        else b.appendChild(K.rows(h.list.map(function (x) {
          return [el('div', { class: 'ops-row-main' }, [el('span', { class: 'ops-row-t', text: x.words }), el('span', { class: 'ops-row-x', text: L.KIND_WORD[x.kind] + (x.since ? '・' + O.clock.stampText(x.since) + ' から' : '') + (x.odd ? '・返却の数が貸出より多くなっています' : '') })])];
        })));
        b.appendChild(K.sub('申請済みの備品'));
        if (!al) b.appendChild(K.note('申請済みの備品はありません。'));
        else b.appendChild(table('申請済みの備品', ['品目', '申請', '渡した数', '残り', '受け取る場所'], Object.keys(al).sort().map(function (code) {
          return { cells: [L.itemName(code), String(al[code].q), String(al[code].given), al[code].left ? K.state('go', String(al[code].left)) : K.state('ok', '0'), L.locName(al[code].loc)] };
        })));
        b.appendChild(K.sub('追加申請'));
        if (!rq.length) b.appendChild(K.note('追加申請はありません。'));
        else b.appendChild(K.rows(rq.slice().reverse().map(function (r) {
          var s = L.reqState(r);
          return [el('div', { class: 'ops-row-main' }, [el('span', { class: 'ops-row-t', text: L.itemsText(r.items) }),
            el('span', { class: 'ops-row-x' }, [K.state(s.kind, s.text), el('span', { text: '　申請 ' + O.clock.stampText(r.at) + (r.ans && r.ans.loc ? '・受け取り ' + L.locName(r.ans.loc) + '（' + L.itemsText(r.ans.items) + '）' : '') })])])];
        })));
        b.appendChild(K.sub('記録（新しい順）'));
        if (!evs.length) b.appendChild(K.note('貸出・返却の記録はありません。'));
        else b.appendChild(table(L.groupName(gid) + ' の記録', ['日時', '種別', '物', '場所', '方法', '状態'], evs.slice(0, 100).map(function (e) {
          return { cells: [O.clock.stampText(e.a), e.t === 'o' ? '貸出' : '返却', evThing(e), L.locName(e.l), HOW_WORD[e.s], e.x ? K.state('none', '取り消し') : '－'] };
        })));
      }
      return { draw: draw, roster: function () { var g = grpF.get(); grpF.fill(L.ui.groupOptions('すべての団体（一覧）')); grpF.set(O.auth.group(g) ? g : ''); } };
    };
    build.hist = function (box) {
      var limit = SHOW, msg = K.msgBox(), out = el('div', { class: 'ops-panel' });
      var grpF = K.selectField({ label: '団体', options: L.ui.groupOptions('すべての団体'), value: '', onChange: function () { limit = SHOW; draw(); } });
      var itemF = K.selectField({ label: '品目', options: [{ value: '', label: 'すべての品目' }], value: '', onChange: function () { limit = SHOW; draw(); } });
      var dayF = K.selectField({ label: '日', options: [{ value: '', label: 'すべての日' }], value: '', onChange: function () { limit = SHOW; draw(); } });
      box.appendChild(el('div', { class: 'ops-inline' }, [grpF.node, itemF.node, dayF.node]));
      box.appendChild(out);
      box.appendChild(el('div', { class: 'ops-btns' }, [K.btn('書き出す（CSV）', '', function (b) {
        K.run(b, msg, function () {
          return csvSave('kashidashi', ['日時', '種別', 'コード', '番号', '数', '団体コード', '団体', '場所', '方法', '記録した人', '取り消し'], list().map(function (e) {
            var g = O.auth.group(e.gid);
            return [O.clock.ymd(e.a) + ' ' + O.clock.hm(e.a), e.t === 'o' ? '貸出' : '返却', e.i, e.u, String(e.q), g ? g.code : e.gid.toUpperCase(), L.groupName(e.gid), L.locName(e.l), HOW_WORD[e.s], O.auth.staffName(e.b), e.x ? '取り消し' : ''];
          }));
        }, { busy: '保存しています…', done: '記録を CSV で保存しました。', fail: 'ファイルを保存できませんでした。' });
      })]));
      box.appendChild(msg);
      function list() {
        var g = grpF.get(), i = itemF.get(), d = dayF.get();
        return L.calc().ev.filter(function (e) { return (!g || e.gid === g) && (!i || e.i === i) && (!d || e.d === d); }).reverse();
      }
      function options() {
        var c = L.calc(), days = {}, items = [{ value: '', label: 'すべての品目' }].concat(c.items.map(function (it) { return { value: it.code, label: it.name }; }));
        c.ev.forEach(function (e) { days[e.d] = 1; });
        days[O.phase.today()] = 1;
        var dl = [{ value: '', label: 'すべての日' }].concat(Object.keys(days).sort().reverse().map(function (d) { return { value: d, label: O.clock.dayText(d) + (d === O.phase.today() ? '（今日）' : '') }; }));
        var s = JSON.stringify([items, dl]);
        if (sig.histOpts === s) return;
        sig.histOpts = s;
        var wi = itemF.get(), wd = dayF.get();
        itemF.fill(items); itemF.set(own(c.itemBy, wi) ? wi : '');
        dayF.fill(dl); dayF.set(own(days, wd) ? wd : '');
      }
      function draw() {
        options();
        var c = L.calc(), evs = list(), bad = c.bad;
        memo(out, 'hist', [grpF.get(), itemF.get(), dayF.get(), limit, evs.length, evs.slice(0, limit).map(function (e) { return [e.eid, e.x ? 1 : 0, O.can('mv:void', undefined, { by: e.b, at: e.a }) ? 1 : 0]; }), bad], function (b, vmsg) {
          b.appendChild(el('p', { class: 'ops-sum' }, [el('span', { text: evs.length + '件' }), bad ? K.state('warn', '読めない記録 ' + bad + '件（数に入れていません）') : null]));
          if (!evs.length) { b.appendChild(K.note('この条件の記録はありません。')); return; }
          b.appendChild(table('貸出・返却の記録', ['日時', '種別', '物', '団体', '場所', '方法', '記録した人', '状態', '操作'], evs.slice(0, limit).map(function (e) {
            var can = !e.x && !ctx.readOnly && O.can('mv:void', undefined, { by: e.b, at: e.a });
            return { cells: [O.clock.stampText(e.a), e.t === 'o' ? '貸出' : '返却', evThing(e), L.groupName(e.gid), L.locName(e.l), HOW_WORD[e.s] + (e.sim ? '（お試しの時計）' : ''), O.auth.staffName(e.b),
              e.x ? K.state('none', '取り消し' + (e.x.why ? '（' + e.x.why + '）' : '')) : '－',
              can ? K.btn('取り消す', 'adm-small', function (btn) {
                K.ask({ title: 'この記録を取り消しますか', text: (e.t === 'o' ? '貸出 ' : '返却 ') + evThing(e) + '（' + L.groupName(e.gid) + '・' + O.clock.stampText(e.a) + '）', yes: '取り消す', danger: true }).then(function (yes) {
                  if (yes) K.run(btn, vmsg, function () { return L.voidEvent(e, fac ? '担当の訂正' : '打ち間違い'); }, { busy: '取り消しています…', done: '記録を取り消しました。' });
                });
              }) : '－'] };
          })));
          if (evs.length > limit) b.appendChild(el('div', { class: 'ops-btns' }, [K.btn('さらに表示（残り ' + (evs.length - limit) + '件）', '', function () { limit += SHOW; draw(); })]));
        });
      }
      return { draw: draw, roster: function () { var g = grpF.get(); grpF.fill(L.ui.groupOptions('すべての団体')); grpF.set(O.auth.group(g) ? g : ''); } };
    };
    build.adj = function (box) {
      function counted(it) { return it.track === 'count'; }
      var aItem = K.selectField({ label: '品目', options: [], onChange: function () { hint(); } }), aLoc = K.selectField({ label: '場所', options: L.ui.locOptions('選んでください'), onChange: function () { hint(); } });
      var aDir = K.radios('増減', [{ value: '+', label: '増やす' }, { value: '-', label: '減らす' }], function () { hint(); });
      var aQty = L.ui.stepper({ label: '数', value: 1, min: 1, max: 9999, onChange: function () { hint(); } });
      var aWhy = K.selectField({ label: '理由', options: WHY.map(function (w) { return { value: w, label: w }; }) }), aNote = K.textField({ label: 'メモ', max: 40 });
      var aHint = el('p', { class: 'adm-hint', role: 'status' }), aMsg = K.msgBox();
      aDir.set('-');
      var mItem = K.selectField({ label: '品目', options: [], onChange: function () { hint(); } }), mFrom = K.selectField({ label: '移す元', options: L.ui.locOptions('選んでください'), onChange: function () { hint(); } });
      var mTo = K.selectField({ label: '移す先', options: L.ui.locOptions('選んでください') }), mQty = L.ui.stepper({ label: '数', value: 1, min: 1, max: 9999 });
      var mHint = el('p', { class: 'adm-hint', role: 'status' }), mMsg = K.msgBox(), recent = el('div', { class: 'ops-panel' });
      box.appendChild(K.note('数を書きかえるのではなく、「いくつ増えた・減った」を記録します。番号つきの物（工具など）は、貸出・返却の記録で管理します。'));
      box.appendChild(K.sub('調整'));
      box.appendChild(el('div', { class: 'ops-inline' }, [aItem.node, aLoc.node]));
      box.appendChild(aDir.node);
      box.appendChild(el('div', { class: 'ops-inline' }, [aQty.node, aWhy.node, aNote.node]));
      box.appendChild(aHint);
      box.appendChild(el('div', { class: 'ops-btns' }, [K.btn('調整を記録', 'primary', function (b) {
        if (K.firstProblem([aNote], aMsg)) return;
        var q = aQty.get() * (aDir.get() === '-' ? -1 : 1), why = aWhy.get() + (aNote.get() ? ': ' + aNote.get() : '');
        K.run(b, aMsg, function () { return L.adjust(aItem.get(), aLoc.get(), q, why); }, { busy: '記録しています…', done: '調整を記録しました。' }).then(function (r) { if (r) { aQty.set(1); aNote.set(''); hint(); } });
      })]));
      box.appendChild(aMsg);
      box.appendChild(K.sub('拠点の間で移す'));
      box.appendChild(el('div', { class: 'ops-inline' }, [mItem.node, mFrom.node, mTo.node, mQty.node]));
      box.appendChild(mHint);
      box.appendChild(el('div', { class: 'ops-btns' }, [K.btn('移動を記録', 'primary', function (b) {
        K.run(b, mMsg, function () { return L.move(mItem.get(), mFrom.get(), mTo.get(), mQty.get(), '移動'); }, { busy: '記録しています…', done: '移動を記録しました。' }).then(function (r) { if (r) { mQty.set(1); hint(); } });
      })]));
      box.appendChild(mMsg);
      box.appendChild(recent);
      function hint() {
        var c = L.calc(), it = own(c.itemBy, aItem.get()) ? c.itemBy[aItem.get()] : null, n, after;
        if (it && aLoc.get()) {
          n = c.stock[it.code][aLoc.get()] || 0; after = n + aQty.get() * (aDir.get() === '-' ? -1 : 1);
          aHint.textContent = 'いまの在庫 ' + n + ' → 調整の後 ' + after + (after < 0 ? '（0 より少なくなります。数を確かめてください）' : '');
        } else aHint.textContent = '';
        it = own(c.itemBy, mItem.get()) ? c.itemBy[mItem.get()] : null;
        mHint.textContent = it && mFrom.get() ? L.locName(mFrom.get()) + ' の在庫 ' + (c.stock[it.code][mFrom.get()] || 0) : '';
      }
      function draw() {
        var c = L.calc(), opts = L.ui.itemOptions('選んでください', counted), s = JSON.stringify(opts);
        if (sig.adjOpts !== s) {
          sig.adjOpts = s;
          var wa = aItem.get(), wm = mItem.get();
          aItem.fill(opts); aItem.set(own(c.itemBy, wa) ? wa : '');
          mItem.fill(opts); mItem.set(own(c.itemBy, wm) ? wm : '');
        }
        hint();
        var adj = c.adj.slice().reverse().slice(0, 40);
        memo(recent, 'adj', adj.map(function (a) { return [a.eid, a.x ? 1 : 0]; }), function (b, vmsg) {
          b.appendChild(K.sub('調整と移動の記録（新しい順）'));
          if (!adj.length) { b.appendChild(K.note('調整と移動の記録はありません。')); return; }
          b.appendChild(K.rows(adj.map(function (a) {
            var words = a.to ? L.itemName(a.i) + ' ' + a.q + ' を ' + L.locName(a.l) + ' から ' + L.locName(a.to) + ' へ' : L.itemName(a.i) + ' ' + (a.q > 0 ? '+' : '−') + Math.abs(a.q) + '（' + L.locName(a.l) + '）';
            return [el('div', { class: 'ops-row-main' }, [
              el('span', { class: 'ops-row-t', text: (a.to ? '移動 ' : '調整 ') + words }),
              el('span', { class: 'ops-row-x' }, [el('span', { text: O.clock.stampText(a.a) + '・' + O.auth.staffName(a.b) + (a.why && !a.to ? '・' + a.why : '') + '　' }), a.x ? K.state('none', '取り消し') : null])
            ]), el('div', { class: 'ops-row-btns' }, [a.x ? null : K.btn('取り消す', 'adm-small', function (btn) {
              K.ask({ title: 'この記録を取り消しますか', text: words, yes: '取り消す', danger: true }).then(function (yes) {
                if (yes) K.run(btn, vmsg, function () { return L.voidAdj(a); }, { busy: '取り消しています…', done: '記録を取り消しました。' });
              });
            })])];
          })));
        });
      }
      return { draw: draw };
    };
    // the two parts of the 備品の担当 (a file of their own, loaded when first opened)
    function later(name) {
      return function (box) {
        var inner = null;
        box.appendChild(el('p', { class: 'ops-lend-wait', text: '読み込み中…' }));
        O.load('ops-lend-admin.js').then(function () {
          if (gone) return;
          K.clear(box);
          inner = L.admin[name](box, ctx) || null;
          if (inner && inner.draw && L.ready()) inner.draw();
        }, function (e) { if (!gone) { K.clear(box); box.appendChild(K.note((e && e.message) || 'この画面を読み込めませんでした。', 'err')); } });
        return { draw: function () { if (inner && inner.draw) inner.draw(); } };
      };
    }
    build.items = later('items');
    build.labels = later('labels');

    function data() {
      if (gone) return;
      var err = L.error();
      if (sig.lead !== err) { sig.lead = err; K.clear(lead); if (err) lead.appendChild(K.note(err, 'err')); }
      wait.hidden = L.ready();
      if (!L.ready() || !cur) return;
      if (!built[cur]) built[cur] = build[cur](panels[cur]) || {};
      if (built[cur].draw) built[cur].draw();
    }
    pick('equip');
    return {
      data: data,
      refresh: function (why) {
        if (why === 'roster') for (var k in built) if (own(built, k) && built[k].roster) built[k].roster();
        data();
      },
      unmount: function () { gone = true; }
    };
  };
})();
