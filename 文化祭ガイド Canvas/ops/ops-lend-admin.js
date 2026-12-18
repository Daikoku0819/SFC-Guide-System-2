/* 文化祭ガイド Canvas 運営システム: 貸出の担当の道具（品目のマスタ、CSV の取り込み3つ、QR ラベルの紙）。 */
/*
  Loaded by ops-lend-stock.js when 「品目」 or 「QR ラベル」 is first opened (備品の担当 and 本部総務).

  OPS.lend.admin.items(box)    品目の一覧、追加と直し（1件ずつ）、CSV でまとめて入れる:
                               備品マスタ (opitem)       コード,名前,種類,管理,数,単位,申請,上限,メモ
                               拠点在庫 (opitem.stock0)  コード,<貸出場所の名前>…   「初めの数」。途中の数え直しは 調整 で
                               申請済みの備品 (opalloc)  団体コード,コード,数,受取場所   CSV に出てくる団体の分を置き換える
  OPS.lend.admin.labels(box)   QR ラベル: 番号つきの物、数で数える物、団体、貸出場所。画面で確かめて、紙を 1つの HTML
                               （QR は SVG で中に入る。外への通信なし）として保存する。A4 縦、3列 × 8段、QR は 22 mm 以上。
                               保存したファイルを開いて、ブラウザで印刷する（ページの中から印刷は呼ばない）。
  OPS.lend.admin.labelsOf(what, code) -> [{ text, name, hand }], sheet(labels, title) -> Promise<string>
*/
(function () {
  'use strict';
  var O = window.OPS, L = O && O.lend;
  if (!O || !L || L.admin) return;
  var K = O.kit, S = O.store, U = O.util, el = K.el, own = U.own, isObj = U.isObj;
  var KIND_OF = { '工具': 'tool', '備品': 'equip' }, TRACK_OF = { '番号': 'unit', '数': 'count' }, TRACK_WORD = { unit: '番号', count: '数' };

  function bad(r, why) { r.state = 'err'; r.why = why; }
  function intCell(s, min, max) { if (!/^\d{1,6}$/.test(String(s))) return null; var n = parseInt(s, 10); return n >= min && n <= max ? n : null; }
  function shortName(name) { return String(name).replace(/[（(].*$/, ''); }
  function locByWord(w) {
    var t = O.csv.norm(w), ls = O.data.locs(), i;
    for (i = 0; i < ls.length; i++) if (ls[i].name === t || ls[i].id === t.toLowerCase() || shortName(ls[i].name) === t) return ls[i].id;
    return '';
  }
  function firstLoc(kind) {
    var ls = O.data.locs(), i;
    for (i = 0; i < ls.length; i++) if (ls[i].kinds.indexOf(kind) >= 0) return ls[i].id;
    return ls.length ? ls[0].id : '';
  }
  function stockWords(it) {
    var out = [];
    O.data.locs().forEach(function (l) { if (it.stock0[l.id]) out.push(shortName(l.name) + ' ' + it.stock0[l.id]); });
    return out.join('、') || '－';
  }
  function loadItems() {
    return Promise.all([S.list('opitem'), S.list('opmv')]).then(function (a) {
      var items = {}, used = {}, k;
      a[0].forEach(function (x) { items[x.id] = x.data; });
      a[1].forEach(function (x) { if (isObj(x.data) && isObj(x.data.ev)) for (k in x.data.ev) if (own(x.data.ev, k) && isObj(x.data.ev[k]) && typeof x.data.ev[k].i === 'string') used[x.data.ev[k].i] = true; });
      return { items: items, used: used };
    });
  }
  // the 初めの数 of a numbered item: all of them at one place
  function unitStock(old, home, units) {
    var m = {}, k;
    if (old) for (k in old.stock0) if (own(old.stock0, k)) m[k] = 0;
    if (home) m[home] = units;
    return m;
  }

  /* ---------------------------------------------------------------- CSV: 備品マスタ、拠点在庫、申請済みの備品 */
  var stockKind = null;
  function stockCols() {
    var ls = O.data.locs();
    stockKind.cols = [{ key: 'code', name: 'コード', required: true, alias: ['品目コード'] }].concat(ls.map(function (l) {
      return { key: 'loc:' + l.id, name: l.name, alias: [shortName(l.name), l.id, l.id.toUpperCase()].filter(function (a) { return a !== l.name; }) };
    }));
    stockKind.sample = [['TSUKUE'].concat(ls.map(function (l, i) { return l.kinds.indexOf('equip') >= 0 ? String([80, 90, 30][i] || 0) : '0'; })),
      ['NOKO'].concat(ls.map(function (l) { return l.id === firstLoc('tool') ? '12' : '0'; }))];
  }
  function defineCsv() {
    if (O.csv.kind('item')) { stockCols(); return; }
    O.csv.define({
      id: 'item', title: '備品マスタ', who: 'import:item',
      lead: 'コードで突き合わせます。CSV にない品目は、そのまま残ります。それぞれの場所の「初めの数」は、「拠点在庫」で入れます。',
      cols: [
        { key: 'code', name: 'コード', required: true, alias: ['品目コード'] }, { key: 'name', name: '名前', required: true, alias: ['品目'] },
        { key: 'kind', name: '種類', required: true }, { key: 'track', name: '管理', required: true },
        { key: 'units', name: '数' }, { key: 'unit', name: '単位' }, { key: 'req', name: '申請' }, { key: 'max', name: '上限' }, { key: 'note', name: 'メモ' }
      ],
      sample: [['NOKO', 'のこぎり', '工具', '番号', '12', '本', '不可', '', ''], ['TAPE', '養生テープ', '工具', '数', '', '巻', '不可', '', ''], ['TSUKUE', '机', '備品', '数', '', '台', '可', '4', ''], ['PANEL', 'パネル', '備品', '数', '', '枚', '可', '2', '']],
      load: loadItems,
      check: function (rows, ctx) {
        var seen = {};
        rows.forEach(function (r) {
          var c = r.c, code = c.code.toUpperCase(), kind = own(KIND_OF, c.kind) ? KIND_OF[c.kind] : '', track = own(TRACK_OF, c.track) ? TRACK_OF[c.track] : '';
          if (!L.CODE.test(code)) return bad(r, 'コードは、英大文字・数字・ハイフンで 2〜12文字にしてください。');
          if (seen[code]) return bad(r, '同じコードが ' + seen[code] + '行目にもあります。');
          seen[code] = r.n;
          if (!c.name || c.name.length > 30) return bad(r, '名前は 1〜30文字にしてください。');
          if (!kind) return bad(r, '種類は「工具」か「備品」にしてください。');
          if (!track) return bad(r, '管理は「番号」か「数」にしてください。');
          var units = track === 'unit' ? intCell(c.units, 1, 999) : 0;
          if (units === null) return bad(r, '管理が「番号」の品目は、数（番号の数）を 1〜999 で入れてください。');
          if (c.req && c.req !== '可' && c.req !== '不可') return bad(r, '申請は「可」か「不可」にしてください。');
          if (c.req === '可' && track === 'unit') return bad(r, '番号つきの品目は、追加申請の対象にできません。');
          var max = c.max === '' ? 0 : intCell(c.max, 1, 999);
          if (max === null) return bad(r, '上限は 1〜999 の数字にしてください（空は上限なし）。');
          if (c.unit.length > 4) return bad(r, '単位は 4文字までにしてください。');
          if (c.note.length > 100) return bad(r, 'メモは 100文字までにしてください。');
          var id = code.toLowerCase(), old = L.read.item(id, ctx.items[id]);
          if (old && old.track !== track && ctx.used[code]) return bad(r, '貸出の記録がある品目の「管理」は変えられません。');
          r.value = { code: code, name: c.name, kind: kind, track: track, units: units, unit: c.unit, req: c.req === '可', max: max, note: c.note };
          if (!old) { r.state = 'add'; return; }
          var diff = [];
          if (old.name !== c.name) diff.push('名前');
          if (old.kind !== kind) diff.push('種類');
          if (old.track !== track) diff.push('管理');
          if (old.units !== units) diff.push('数');
          if (old.unit !== c.unit) diff.push('単位');
          if (old.req !== (c.req === '可')) diff.push('申請');
          if (old.max !== max) diff.push('上限');
          if (old.note !== c.note) diff.push('メモ');
          r.state = diff.length ? 'change' : 'same';
          r.why = diff.length ? '変わる所: ' + diff.join('、') : '';
        });
        return { notes: [] };
      },
      writes: function (rows, ctx) {
        return rows.filter(function (r) { return r.state === 'add' || r.state === 'change'; }).map(function (r) {
          var v = r.value, id = v.code.toLowerCase(), old = L.read.item(id, ctx.items[id]), patch = U.clone(v);
          patch.v = 1;
          patch.at = O.clock.now();
          if (!old) patch.off = false;
          // (the numbered things stay at their place; a new item starts at the first place of its kind)
          if (v.track === 'unit' && (!old || old.track !== 'unit' || old.units !== v.units)) patch.stock0 = unitStock(old, (old && L.homeLoc(old)) || firstLoc(v.kind), v.units);
          return { label: v.code, run: function () { return S.update('opitem/' + id, patch, { create: { v: 1, stock0: {} } }); } };
        });
      },
      current: function (ctx) {
        return Object.keys(ctx.items).sort().map(function (id) { return L.read.item(id, ctx.items[id]); }).filter(function (it) { return !!it; }).map(function (it) {
          return [it.code, it.name, L.KIND_WORD[it.kind], TRACK_WORD[it.track], it.track === 'unit' ? String(it.units) : '', it.unit, it.req ? '可' : '不可', it.max ? String(it.max) : '', it.note];
        });
      }
    });
    stockKind = O.csv.define({
      id: 'stock', title: '拠点在庫（初めの数）', who: 'import:stock',
      lead: '品目ごとに、それぞれの場所の「初めの数」を入れます。列の名前は貸出場所の名前、空の欄は 0 です。途中の数え直しは「調整・移動」で記録してください。',
      cols: [{ key: 'code', name: 'コード', required: true }],
      // (a column nobody knows is an error here, not something to skip: a misspelt place would lose its numbers)
      col: function (h) { return { key: 'x:' + h }; },
      load: loadItems,
      check: function (rows, ctx) {
        var seen = {}, ls = O.data.locs(), warn = false;
        rows.forEach(function (r) {
          var unknown = Object.keys(r.c).filter(function (k) { return k.indexOf('x:') === 0; }).map(function (k) { return k.slice(2); });
          if (unknown.length) return bad(r, '知らない列があります: ' + unknown.join('、') + '。列の名前は、貸出場所の名前にしてください。');
          var code = r.c.code.toUpperCase(), id = code.toLowerCase(), old = L.CODE.test(code) ? L.read.item(id, ctx.items[id]) : null, map = {}, some = [], i, n;
          if (!old) return bad(r, '登録されていない品目です。先に「備品マスタ」を取り込んでください。');
          if (seen[code]) return bad(r, '同じコードが ' + seen[code] + '行目にもあります。');
          seen[code] = r.n;
          for (i = 0; i < ls.length; i++) {
            n = !own(r.c, 'loc:' + ls[i].id) || r.c['loc:' + ls[i].id] === '' ? 0 : intCell(r.c['loc:' + ls[i].id], 0, 99999);
            if (n === null) return bad(r, ls[i].name + ' の数は、0〜99999 の数字にしてください。');
            map[ls[i].id] = n;
            if (n) some.push(ls[i].id);
          }
          if (old.track === 'unit' && (some.length !== 1 || map[some[0]] !== old.units)) return bad(r, '番号つきの品目は、1つの場所だけに、番号の数（' + old.units + '）を入れてください。');
          var same = ls.every(function (l) { return (old.stock0[l.id] || 0) === map[l.id]; });
          r.value = { id: id, code: code, map: map };
          r.state = same ? 'same' : 'change';
          if (!same && ctx.used[code]) { warn = true; r.why = '貸出の記録がある品目です'; }
        });
        return { notes: warn ? ['初めの数を変えると、今の在庫の計算が変わります。途中の数え直しは、在庫の画面の「調整・移動」で行ってください。'] : [] };
      },
      writes: function (rows) {
        return rows.filter(function (r) { return r.state === 'change'; }).map(function (r) {
          return { label: r.value.code, run: function () { return S.update('opitem/' + r.value.id, { stock0: r.value.map, at: O.clock.now() }); } };
        });
      },
      current: function (ctx) {
        var ls = O.data.locs();
        return Object.keys(ctx.items).sort().map(function (id) { return L.read.item(id, ctx.items[id]); }).filter(function (it) { return !!it; }).map(function (it) {
          return [it.code].concat(ls.map(function (l) { return String(it.stock0[l.id] || 0); }));
        });
      }
    });
    stockCols();
    O.csv.define({
      id: 'alloc', title: '申請済みの備品', who: 'import:alloc', always: true,
      lead: 'CSV に出てくる団体について、その団体の申請済みの備品をすべて置き換えます。CSV にない団体は、そのまま残ります。',
      cols: [{ key: 'gcode', name: '団体コード', required: true }, { key: 'code', name: 'コード', required: true, alias: ['品目コード'] }, { key: 'q', name: '数', required: true }, { key: 'loc', name: '受取場所', required: true, alias: ['受け取る場所', '場所'] }],
      sample: [['C-2A', 'TSUKUE', '8', '第一体育館'], ['C-2A', 'PANEL', '4', '西校舎地下']],
      load: function () {
        return Promise.all([S.list('opgroup'), S.list('opitem'), S.list('opalloc')]).then(function (a) {
          var ctx = { groups: {}, items: {}, alloc: {} };
          a[0].forEach(function (x) { var g = O.auth.read.group(x.id, x.data); if (g) ctx.groups[x.id] = g; });
          a[1].forEach(function (x) { var it = L.read.item(x.id, x.data); if (it) ctx.items[it.code] = it; });
          a[2].forEach(function (x) { ctx.alloc[x.id] = L.read.alloc(x.data); });
          return ctx;
        });
      },
      check: function (rows, ctx) {
        var seen = {}, by = {}, errGid = {}, notes = [], gid, code;
        rows.forEach(function (r) {
          var g = r.c.gcode.toLowerCase();
          r.gid = own(ctx.groups, g) ? g : '';
          if (!r.gid) return bad(r, '登録されていない団体コードです。');
          var c = r.c.code.toUpperCase(), it = own(ctx.items, c) ? ctx.items[c] : null, q = intCell(r.c.q, 1, 9999), loc = locByWord(r.c.loc);
          if (!it) return bad(r, '登録されていない品目です。先に「備品マスタ」を取り込んでください。');
          if (q === null) return bad(r, '数は 1〜9999 の数字にしてください。');
          if (!loc) return bad(r, '受取場所は、貸出場所の名前にしてください。');
          if (seen[g + '/' + c]) return bad(r, '同じ団体の同じ品目が ' + seen[g + '/' + c] + '行目にもあります。数を1行にまとめてください。');
          seen[g + '/' + c] = r.n;
          var cur = own(ctx.alloc, g) && own(ctx.alloc[g], c) ? ctx.alloc[g][c] : null;
          r.value = { gid: g, code: c, q: q, loc: loc };
          r.state = !cur ? 'add' : cur.q === q && cur.loc === loc ? 'same' : 'change';
          r.why = '';
        });
        // a group with a wrong row is not replaced at all (its other rows would become the whole of it)
        rows.forEach(function (r) { if (r.state === 'err' && r.gid) errGid[r.gid] = true; });
        rows.forEach(function (r) { if (r.state !== 'err' && errGid[r.gid]) bad(r, '同じ団体の別の行にエラーがあるため、この団体は取り込みません。'); });
        rows.forEach(function (r) { if (r.state !== 'err') { (by[r.gid] || (by[r.gid] = {}))[r.value.code] = r.value; } });
        for (gid in by) if (own(by, gid) && own(ctx.alloc, gid)) {
          var gone = [];
          for (code in ctx.alloc[gid]) if (own(ctx.alloc[gid], code) && !own(by[gid], code)) gone.push((own(ctx.items, code) ? ctx.items[code].name : code) + ' ' + ctx.alloc[gid][code].q);
          if (gone.length) notes.push(ctx.groups[gid].name + ': CSV にない ' + gone.join('、') + ' は、申請済みから外れます。');
        }
        // the sums of every place after the import, against the first counts
        var sum = {}, k;
        function add(c2, loc, q) { var key = c2 + '/' + loc; sum[key] = (sum[key] || 0) + q; }
        for (gid in ctx.alloc) if (own(ctx.alloc, gid) && !own(by, gid)) for (code in ctx.alloc[gid]) if (own(ctx.alloc[gid], code)) add(code, ctx.alloc[gid][code].loc, ctx.alloc[gid][code].q);
        for (gid in by) if (own(by, gid)) for (code in by[gid]) if (own(by[gid], code)) add(code, by[gid][code].loc, by[gid][code].q);
        Object.keys(sum).sort().forEach(function (key) {
          var c2 = key.split('/')[0], loc = key.split('/')[1], it = own(ctx.items, c2) ? ctx.items[c2] : null, first = it ? (it.stock0[loc] || 0) : 0;
          if (it && sum[key] > first) notes.push('注意: ' + L.locName(loc) + ' の ' + it.name + ' は、申請済みの合計 ' + sum[key] + ' が、初めの数 ' + first + ' より ' + (sum[key] - first) + ' 多くなります。');
        });
        k = Object.keys(by).length;
        if (k) notes.unshift(k + '団体の申請済みの備品を置き換えます。');
        return { notes: notes };
      },
      writes: function (rows, ctx) {
        var by = {}, out = [];
        rows.forEach(function (r) { (by[r.value.gid] || (by[r.value.gid] = [])).push(r); });
        Object.keys(by).sort().forEach(function (gid) {
          var it = {}, changed = by[gid].some(function (r) { return r.state !== 'same'; }), cur = own(ctx.alloc, gid) ? ctx.alloc[gid] : {};
          by[gid].forEach(function (r) { it[r.value.code] = { q: r.value.q, loc: r.value.loc }; });
          if (!changed && Object.keys(cur).length === Object.keys(it).length) return;
          out.push({ label: ctx.groups[gid].code, run: function () { return S.set('opalloc/' + gid, { v: 1, it: it, at: O.clock.now(), by: L.who() }); } });
        });
        return out;
      },
      current: function (ctx) {
        var out = [];
        Object.keys(ctx.alloc).sort().forEach(function (gid) {
          if (!own(ctx.groups, gid)) return;
          Object.keys(ctx.alloc[gid]).sort().forEach(function (code) { out.push([ctx.groups[gid].code, code, String(ctx.alloc[gid][code].q), L.locName(ctx.alloc[gid][code].loc)]); });
        });
        return out;
      }
    });
  }

  /* ---------------------------------------------------------------- 品目 */
  function itemsPart(box, ctx) {
    defineCsv();
    var sig = '', listBox = el('div', { class: 'ops-panel' }), formBox = el('div', { class: 'ops-panel' }), csvHost = el('div', { class: 'ops-panel' });
    // (one status line for the form, whichever item it shows: the words of a save stay when the form is made again)
    var msg = K.msgBox();
    var kindF = K.selectField({ label: '取り込む表', options: [{ value: 'item', label: '備品マスタ（品目）' }, { value: 'stock', label: '拠点在庫（初めの数）' }, { value: 'alloc', label: '申請済みの備品' }], value: 'item', onChange: function () { csvNow(); } });
    box.appendChild(listBox);
    box.appendChild(formBox);
    box.appendChild(K.sub('CSV でまとめて入れる'));
    box.appendChild(el('div', { class: 'ops-inline' }, [kindF.node]));
    box.appendChild(csvHost);
    function csvNow() { K.clear(csvHost); stockCols(); csvHost.appendChild(O.csv.panel(kindF.get())); }

    function edit(code, keep) {
      var c = L.calc(), it = code && own(c.itemBy, code) ? c.itemBy[code] : null, used = !!it && c.ev.some(function (e) { return e.i === it.code; }), ls = O.data.locs(), homeSet = false;
      K.clear(formBox);
      if (!keep) K.say(msg, '');
      var hid = K.nid('ih'), head = K.sub(it ? it.name + '（' + it.code + '）を直す' : '品目を追加する', hid);
      head.tabIndex = -1;
      var codeF = it ? null : K.textField({ label: 'コード', required: true, plain: true, hint: '英大文字・数字・ハイフンで 2〜12文字（例: NOKO）。後から変えられません。' });
      var nameF = K.textField({ label: '名前', required: true, max: 30, value: it ? it.name : '' });
      var kindR = K.radios('種類', [{ value: 'tool', label: '工具' }, { value: 'equip', label: '備品' }], function () { sync(); });
      var trackR = K.radios('管理', [{ value: 'unit', label: '番号つき（1つずつ QR）' }, { value: 'count', label: '数で数える' }], function () { sync(); });
      var unitsS = L.ui.stepper({ label: '番号の数（01 から）', value: it && it.units ? it.units : 1, min: 1, max: 999 });
      var homeF = K.selectField({ label: '置き場所', options: ls.map(function (l) { return { value: l.id, label: l.name }; }), value: it && it.track === 'unit' ? L.homeLoc(it) : '', onChange: function () { homeSet = true; } });
      var unitF = K.textField({ label: '単位', max: 4, value: it ? it.unit : '', hint: '例: 本、台、枚' });
      var reqC = K.checkbox('追加申請で選べるようにする', '数で数える品目だけです。');
      var maxS = L.ui.stepper({ label: '1回の申請の上限', value: it ? it.max : 0, min: 0, max: 999, hint: '0 は上限なしです。' });
      var noteF = K.textField({ label: 'メモ', max: 100, value: it ? it.note : '' });
      var offC = K.checkbox('使用停止にする', '貸出・申請で選べなくなります。記録は残ります。');
      var stockS = {}, stockBox = el('div', { class: 'ops-inline' }, ls.map(function (l) {
        stockS[l.id] = L.ui.stepper({ label: shortName(l.name) + ' の初めの数', value: it ? (it.stock0[l.id] || 0) : 0, min: 0, max: 99999 });
        return stockS[l.id].node;
      }));
      var stockHint = el('p', { class: 'adm-hint', text: used ? '貸出の記録がある品目です。初めの数を変えると、今の在庫の計算が変わります。途中の数え直しは「調整・移動」で記録してください。' : '初めの数は、貸出を始める前の、それぞれの場所の数です。' });
      kindR.set(it ? it.kind : 'equip');
      trackR.set(it ? it.track : 'count');
      reqC.input.checked = !!it && it.req;
      offC.input.checked = !!it && it.off;
      if (!homeF.get() && ls.length) homeF.set(firstLoc(kindR.get()));
      var trackFixed = used ? el('p', { class: 'ops-note', text: '管理: ' + (it.track === 'unit' ? '番号つき' : '数で数える') + '（貸出の記録があるため、変えられません）' }) : null;
      function sync() {
        var unit = trackR.get() === 'unit';
        // (a thing that has no place yet starts at the first place of its kind, until the person chooses one)
        if (!(it && it.track === 'unit') && !homeSet && ls.length) homeF.set(firstLoc(kindR.get()));
        unitsS.node.hidden = homeF.node.hidden = !unit;
        stockBox.hidden = unit;
        reqC.node.hidden = maxS.node.hidden = unit;
      }
      formBox.appendChild(head);
      [codeF ? codeF.node : null, nameF.node, kindR.node, used ? trackFixed : trackR.node, el('div', { class: 'ops-inline' }, [unitsS.node, homeF.node, unitF.node]), stockBox, stockHint, reqC.node, maxS.node, noteF.node, it ? offC.node : null].forEach(function (n) { if (n) formBox.appendChild(n); });
      formBox.appendChild(el('div', { class: 'ops-btns' }, [K.btn('保存', 'primary', function (b) {
        var fields = (codeF ? [codeF] : []).concat([nameF, unitF, noteF]);
        if (K.firstProblem(fields, msg)) return;
        var cc = L.calc(), newCode = it ? it.code : U.nfkc(codeF.get()).toUpperCase(), track = trackR.get(), kind = kindR.get(), id = newCode.toLowerCase(), k;
        if (!L.CODE.test(newCode)) { K.say(msg, 'コードは、英大文字・数字・ハイフンで 2〜12文字にしてください。', 'err'); K.focusEl(codeF.input); return; }
        if (!it && own(cc.itemBy, newCode)) { K.say(msg, 'このコードは、もう使われています。一覧の「直す」から変えてください。', 'err'); K.focusEl(codeF.input); return; }
        var body = { v: 1, code: newCode, name: nameF.get(), kind: kind, track: track, units: track === 'unit' ? unitsS.get() : 0, unit: unitF.get(), req: track === 'count' && reqC.input.checked, max: track === 'count' ? maxS.get() : 0, note: noteF.get(), off: !!it && offC.input.checked, at: O.clock.now() };
        if (track === 'unit') body.stock0 = unitStock(it, homeF.get(), body.units);
        else { body.stock0 = {}; if (it) for (k in it.stock0) if (own(it.stock0, k)) body.stock0[k] = 0; for (k in stockS) if (own(stockS, k)) body.stock0[k] = stockS[k].get(); }
        K.run(b, msg, function () {
          return (it ? S.update('opitem/' + id, body) : S.set('opitem/' + id, body)).then(function (r) { L.seeWrite('opitem', id, {}, body); return r; });
        }, { busy: '保存しています…', done: (it ? '品目を直しました: ' : '品目を追加しました: ') + body.name }).then(function (r) { if (r && !it) edit('', true); });
      }), it ? K.btn('直すのをやめる', '', function () { edit(''); }) : null]));
      formBox.appendChild(msg);
      sync();
      if (code) K.focusEl(head);
    }
    function draw() {
      var c = L.calc(), s = JSON.stringify(c.items);
      if (sig === s) return;
      sig = s;
      K.clear(listBox);
      listBox.appendChild(K.sub('品目の一覧 ' + c.items.length + '件'));
      if (!c.items.length) { listBox.appendChild(K.note('品目は、まだありません。下で追加するか、CSV で入れてください。')); return; }
      listBox.appendChild(el('div', { class: 'ops-scroll', tabindex: '0', role: 'group', 'aria-label': '品目の一覧' }, el('table', { class: 'ops-table' }, [
        el('thead', null, el('tr', null, ['コード', '名前', '種類', '管理', '申請', '初めの数', '状態', '操作'].map(function (h) { return el('th', { scope: 'col', text: h }); }))),
        el('tbody', null, c.items.map(function (it) {
          return el('tr', null, [
            el('th', { scope: 'row', text: it.code }), el('td', { text: it.name }), el('td', { text: L.KIND_WORD[it.kind] }),
            el('td', { text: it.track === 'unit' ? '番号 01〜' + L.unitNo(it, it.units) : '数' + (it.unit ? '（' + it.unit + '）' : '') }),
            el('td', { text: it.req ? '可' + (it.max ? '（上限 ' + it.max + '）' : '') : '不可' }), el('td', { text: stockWords(it) }),
            el('td', null, it.off ? K.state('none', '使用停止') : K.state('ok', '使用中')),
            el('td', null, K.btn('直す', 'adm-small', function () { edit(it.code); }))
          ]);
        }))
      ])));
    }
    edit('');
    csvNow();
    return { draw: draw };
  }

  /* ---------------------------------------------------------------- QR ラベル */
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  // what: 'tool' | 'equip' (numbered things of the kind) | 'count' | 'item' (one item: code) | 'group' | 'loc'
  function labelsOf(what, code) {
    var c = L.calc(), out = [];
    function unitsOf(it) { for (var n = 1; n <= it.units; n++) { var u = L.unitNo(it, n); out.push({ text: O.qr.code('U', it.code, u), name: it.name + ' ' + u, hand: it.code + '-' + u }); } }
    function countOf(it) { out.push({ text: O.qr.code('I', it.code), name: it.name, hand: it.code }); }
    if (what === 'tool' || what === 'equip') c.items.forEach(function (it) { if (it.kind === what && it.track === 'unit' && !it.off) unitsOf(it); });
    else if (what === 'count') c.items.forEach(function (it) { if (it.track === 'count' && !it.off) countOf(it); });
    else if (what === 'item') { var it = own(c.itemBy, code) ? c.itemBy[code] : null; if (it && it.track === 'unit') unitsOf(it); else if (it) countOf(it); }
    else if (what === 'group') O.auth.groups().filter(function (g) { return !g.off; }).sort(function (a, b) { return a.code < b.code ? -1 : a.code > b.code ? 1 : 0; }).forEach(function (g) { out.push({ text: O.qr.code('G', g.code), name: g.name, hand: g.code }); });
    else if (what === 'loc') O.data.locs().forEach(function (l) { out.push({ text: O.qr.code('L', l.id.toUpperCase()), name: l.name, hand: l.id.toUpperCase() }); });
    return out.filter(function (x) { return !!x.text; });
  }
  // the sheet as one HTML file: A4 portrait, 3 x 8 a page; each QR 26.5 mm with a margin of 2 modules (the label's own
  // white is around it), so the code itself is 22 mm or more
  function sheet(labels, title) {
    var p = Promise.resolve(), cells = [];
    labels.forEach(function (lb) {
      p = p.then(function () { return O.qr.make(lb.text); }).then(function (q) {
        var side = q.size + 4;
        cells.push('<div class="label"><svg xmlns="http://www.w3.org/2000/svg" viewBox="2 2 ' + side + ' ' + side + '" shape-rendering="crispEdges" role="img" aria-label="' + esc(lb.hand) + '"><rect x="2" y="2" width="' + side + '" height="' + side + '" fill="#ffffff"/><path d="' + q.path() + '" fill="#000000"/></svg><div class="n">' + esc(lb.name) + '</div><div class="c">' + esc(lb.hand) + '</div></div>');
      });
    });
    return p.then(function () {
      var pages = [], i;
      for (i = 0; i < cells.length; i += 24) pages.push('<section class="sheet">' + cells.slice(i, i + 24).join('') + '</section>');
      return '<!doctype html>\n<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(title) + '</title><style>' +
        '@page{size:A4 portrait;margin:8mm}*{box-sizing:border-box}body{margin:0;font-family:"BIZ UDPGothic","Hiragino Sans","Yu Gothic UI",Meiryo,sans-serif;color:#000;background:#fff}' +
        '.how{margin:8px;font-size:14px}.sheet{display:grid;grid-template-columns:repeat(3,1fr);grid-auto-rows:35mm;width:194mm;margin:0 auto;page-break-after:always;break-after:page}.sheet:last-child{page-break-after:auto;break-after:auto}' +
        '.label{display:flex;flex-direction:column;align-items:center;justify-content:center;padding:1mm;border:0.2mm dashed #999;overflow:hidden;text-align:center}' +
        '.label svg{width:26.5mm;height:26.5mm;display:block}.n{font-size:8.5pt;font-weight:700;line-height:1.2;white-space:nowrap;overflow:hidden;max-width:100%}.c{font-size:7.5pt;line-height:1.2;font-family:ui-monospace,Menlo,Consolas,monospace;letter-spacing:.03em}' +
        '@media print{.how{display:none}}</style></head><body><p class="how">' + esc(title) + '（' + cells.length + '枚）。このページをブラウザで印刷してください（A4 縦、倍率 100%、余白は「既定」か「なし」）。点線で切り取ります。</p>' +
        pages.join('') + '</body></html>\n';
    });
  }
  function labelsPart(box) {
    var WHAT = [{ value: 'tool', label: '工具（番号つき）' }, { value: 'equip', label: '備品（番号つき）' }, { value: 'count', label: '数で数える物（工具・備品）' }, { value: 'item', label: '品目を選ぶ' }, { value: 'group', label: '団体' }, { value: 'loc', label: '貸出場所' }];
    var whatF = K.selectField({ label: '何のラベル', options: WHAT, value: 'tool', onChange: function () { sync(); } });
    var itemF = K.selectField({ label: '品目', options: [{ value: '', label: '選んでください' }] });
    var msg = K.msgBox(), out = el('div', { class: 'ops-panel' }), turn = 0, optSig = '';
    function sync() { itemF.node.hidden = whatF.get() !== 'item'; }
    function title() { for (var i = 0; i < WHAT.length; i++) if (WHAT[i].value === whatF.get()) return 'QR ラベル: ' + (whatF.get() === 'item' ? L.itemName(itemF.get()) : WHAT[i].label); return 'QR ラベル'; }
    function list() {
      if (whatF.get() === 'item' && !itemF.get()) throw L.fail('invalid', '品目を選んでください。');
      var ls = labelsOf(whatF.get(), itemF.get());
      if (!ls.length) throw L.fail('invalid', 'この種類のラベルは、まだありません（品目や団体を先に登録してください）。');
      return ls;
    }
    box.appendChild(K.note('QR の下に、名前と、手で入れるためのコードが入ります。紙は A4 縦、1枚に 24枚（3列 × 8段）です。保存したファイルを開いて、ブラウザで印刷してください。'));
    box.appendChild(el('div', { class: 'ops-inline' }, [whatF.node, itemF.node]));
    box.appendChild(el('div', { class: 'ops-btns' }, [K.btn('ラベルを出す', 'primary', function (b) {
      var mine = ++turn;
      K.clear(out);
      K.run(b, msg, function () {
        var ls = list(), show = ls.slice(0, 48), p = Promise.resolve(), nodes = [];
        show.forEach(function (lb) {
          p = p.then(function () { return O.qr.make(lb.text); }).then(function (q) {
            nodes.push(el('figure', { class: 'ops-lend-label' }, [q.svg({ px: 132, label: 'QR: ' + lb.hand }), el('figcaption', null, [el('span', { class: 'ops-lend-label-n', text: lb.name }), el('span', { class: 'ops-lend-label-c', text: lb.hand })])]));
          });
        });
        return p.then(function () {
          if (mine !== turn) return { n: ls.length };
          out.appendChild(el('p', { class: 'ops-sum' }, [el('span', { text: ls.length + '枚（A4 の紙 ' + Math.ceil(ls.length / 24) + '枚）' })]));
          out.appendChild(el('div', { class: 'ops-lend-labels' }, nodes));
          if (ls.length > show.length) out.appendChild(K.note('ほかの ' + (ls.length - show.length) + '枚は、保存した紙に入ります。'));
          return { n: ls.length };
        });
      }, { busy: 'QR を作っています…', done: function (r) { return r.n + '枚のラベルを出しました。'; }, fail: 'QR を作れませんでした。もう一度お試しください。' });
    }), K.btn('ラベルの紙を保存（HTML）', '', function (b) {
      K.run(b, msg, function () {
        var ls = list(), t = title();
        return sheet(ls, t).then(function (html) { return K.saveFile('qr-label-' + whatF.get() + (whatF.get() === 'item' ? '-' + itemF.get().toLowerCase() : '') + '.html', html, 'text/html;charset=utf-8'); });
      }, { busy: 'ラベルの紙を作っています…', done: 'ラベルの紙を保存しました。ファイルを開いて、印刷してください。', fail: 'ファイルを保存できませんでした。' });
    })]));
    box.appendChild(msg);
    box.appendChild(out);
    function draw() {
      var opts = L.ui.itemOptions('選んでください'), s = JSON.stringify(opts);
      if (optSig === s) return;
      optSig = s;
      var was = itemF.get();
      itemF.fill(opts);
      itemF.set(own(L.calc().itemBy, was) ? was : '');
    }
    sync();
    return { draw: draw };
  }

  L.admin = { items: itemsPart, labels: labelsPart, defineCsv: defineCsv, labelsOf: labelsOf, sheet: sheet };
})();
