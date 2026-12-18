/* 文化祭ガイド Canvas 運営システム: CSV の取り込み（読む → 確認の表 → 取り込む）と書き出しの枠組み。 */
/*
  window.OPS.csv. One way of reading a CSV for every table of the system (design §8.0). A part gives a KIND (what the
  columns are, how a row is checked, what is written); this file reads the file, shows the check table, and writes
  only after [取り込む] is pressed. A password is never read from a CSV and never written to one.

  READING   UTF-8 (with or without BOM), else Shift_JIS; CRLF or LF; commas, or tabs (a paste from a spreadsheet);
            "quoted" cells with commas, line breaks and "" inside. Full-width digits, Latin letters, ： － ／ ． ； ＿
            and the wide space become half-width (a name keeps its other letters); spaces around a cell are dropped. Empty lines and lines that begin with # are skipped.
            The first line is the header: columns are found by their names, in any order; a column nobody knows is
            ignored and named on the screen; a missing required column stops the import.
            At most 5,000 rows and 1 MB.

  OPS.csv.define(kind)       kind: {
    id        'group' (a-z, 2-12)            title  '団体名簿'           lead  a sentence for the screen
    who       'import:group'                 the op asked of OPS.can (the store's checks still decide each write)
    cols      [{ key: 'code', name: '団体コード', required: true, alias: ['コード'] }]
    sample    [['C-2A', '2年A組', …], …]      rows in the order of cols (見本の CSV)
    load()    -> Promise<ctx>                what is stored now (asked again for every check)
    check(rows, ctx) -> { notes: [text] }    rows: [{ n (the file's line), c: { key: text }, state, why, value }]: sets on
                                             each row state 'add' | 'change' | 'same' | 'err', why (words), value
    writes(rows, ctx) -> [{ label, run() -> Promise }]   for the rows without an error; run one after another
    current(ctx) -> [[…], …]                 今のデータ, rows in the order of cols (optional)
  }
  OPS.csv.kinds(), kind(id)
  OPS.csv.panel(id)          the whole screen part of a kind: a node (file, paste, check table, 取り込む, the two saves)
  OPS.csv.parse(text) -> [[cell]] (no header logic), decode(ArrayBuffer) -> { text, enc }, read(text, kind) ->
            { ok, rows, unknown, missing, problem }, text(header, rows) -> the text of a CSV file (BOM, CRLF, a ' before
            a cell that begins with = + - @), norm(s), date(s) '2026-11-12' | '', time(s) '09:00' | '', list(s) [words]
*/
(function () {
  'use strict';
  var O = window.OPS;
  if (!O || O.csv) return;
  var K = O.kit, el = K.el, own = O.util.own;
  var MAX_ROWS = 5000, MAX_BYTES = 1024 * 1024, SHOW = 300;
  var kinds = [], kindBy = {};

  /* ---------------------------------------------------------------- cells */
  // full-width digits, Latin letters, the signs of a code, a date or a time (： － ／ ． ； ＿) and the wide space to
  // half-width; nothing else changes (a name keeps its letters and its brackets)
  function norm(s) {
    s = String(s == null ? '' : s).replace(/[\uFF10-\uFF19\uFF21-\uFF3A\uFF41-\uFF5A\uFF1A\uFF0D\uFF0F\uFF0E\uFF1B\uFF3F]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0); }).replace(/\u3000/g, ' ');
    return s.replace(/^[\s\uFEFF]+|\s+$/g, '');
  }
  function date(s) {
    s = norm(s);
    var m = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})$/.exec(s), y, mo, d;
    if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else { m = /^(\d{1,2})[\/.](\d{1,2})$/.exec(s) || /^(\d{1,2})月(\d{1,2})日$/.exec(s); if (!m) return ''; y = +O.cfg().days.f1.slice(0, 4); mo = +m[1]; d = +m[2]; }
    var out = y + '-' + O.util.pad2(mo) + '-' + O.util.pad2(d);
    return O.clock.ymdOk(out) ? out : '';
  }
  function time(s) {
    s = norm(s);
    var m = /^(\d{1,2}):(\d{2})$/.exec(s) || /^(\d{1,2})(\d{2})$/.exec(s) || /^(\d{1,2})時(\d{2})分?$/.exec(s);
    if (!m) { m = /^(\d{1,2})時$/.exec(s); if (!m) return ''; m = [0, m[1], '00']; }
    var out = O.util.pad2(+m[1]) + ':' + m[2];
    return O.clock.hmOk(out) ? out : '';
  }
  function list(s) { return norm(s).split(/[\s;,、]+/).filter(function (x) { return !!x; }); }

  /* ---------------------------------------------------------------- the text of a file */
  function decode(buf) {
    var bytes = new Uint8Array(buf), text = '', enc = 'utf-8';
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch (e) {
      try { text = new TextDecoder('shift_jis', { fatal: false }).decode(bytes); enc = 'shift_jis'; }
      catch (e2) { return { text: '', enc: '', bad: true }; }
    }
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    return { text: text, enc: enc };
  }
  // the cells of a text: [[cell]]; with the line of the file each row began on (row.n)
  function parse(text) {
    text = String(text == null ? '' : text);
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    // a paste from a spreadsheet has tabs; a file has commas (the first line decides)
    var first = text.split(/\r\n|\n|\r/)[0] || '';
    var sep = first.indexOf('\t') >= 0 && first.split('\t').length >= first.split(',').length ? '\t' : ',';
    var rows = [], row = [], cell = '', q = false, i = 0, line = 1, startLine = 1, any = false;
    function endRow() { row.push(cell); cell = ''; row.n = startLine; rows.push(row); row = []; any = false; }
    while (i < text.length) {
      var ch = text.charAt(i);
      if (q) {
        if (ch === '"') { if (text.charAt(i + 1) === '"') { cell += '"'; i += 2; continue; } q = false; i += 1; continue; }
        if (ch === '\n') line += 1;
        cell += ch; i += 1; continue;
      }
      if (ch === '"' && cell === '') { q = true; any = true; i += 1; continue; }
      if (ch === sep) { row.push(cell); cell = ''; any = true; i += 1; continue; }
      if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && text.charAt(i + 1) === '\n') i += 1;
        endRow();
        line += 1; startLine = line; i += 1; continue;
      }
      cell += ch; any = true; i += 1;
    }
    if (any || cell !== '' || row.length) endRow();
    return rows;
  }
  // a text read as a kind's table
  function read(text, kind) {
    if (O.util.bytes(String(text)) - 2 > MAX_BYTES) return { ok: false, problem: 'ファイルが大きすぎます（1 MB まで）。' };
    var all = parse(text).filter(function (r) {
      var t = r.map(norm);
      return t.join('') !== '' && t[0].charAt(0) !== '#';
    });
    if (!all.length) return { ok: false, problem: '中身がありません。1行目に見出し、2行目から内容を入れてください。' };
    var head = all[0].map(norm), at = {}, unknown = [], missing = [], twice = [];
    head.forEach(function (h, i) {
      if (!h) return;
      var hit = null;
      kind.cols.forEach(function (c) { if (c.name === h || (c.alias || []).indexOf(h) >= 0) hit = c; });
      if (!hit && kind.col) hit = kind.col(h);
      if (!hit) { unknown.push(h); return; }
      if (own(at, hit.key)) { twice.push(h); return; }
      at[hit.key] = i;
    });
    kind.cols.forEach(function (c) { if (c.required && !own(at, c.key)) missing.push(c.name); });
    if (twice.length) return { ok: false, problem: '同じ見出しが2つあります: ' + twice.join('、') };
    if (missing.length) return { ok: false, problem: '必要な列がありません: ' + missing.join('、') + '。1行目の見出しを確かめてください。', missing: missing, unknown: unknown };
    var body = all.slice(1);
    if (!body.length) return { ok: false, problem: '見出しの下に、内容の行がありません。' };
    if (body.length > MAX_ROWS) return { ok: false, problem: '行が多すぎます（' + MAX_ROWS + '行まで）。分けて取り込んでください。' };
    var rows = body.map(function (r) {
      var c = {};
      for (var k in at) if (own(at, k)) c[k] = norm(r[at[k]]);
      kind.cols.forEach(function (col) { if (!own(c, col.key)) c[col.key] = ''; });
      return { n: r.n, c: c, state: '', why: '', value: null };
    });
    return { ok: true, rows: rows, unknown: unknown, missing: [], keys: Object.keys(at) };
  }
  function cellOut(v) {
    v = String(v == null ? '' : v);
    // a spreadsheet must not run a cell as a formula
    if (/^[=+\-@\t\r]/.test(v)) v = '\'' + v;
    return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  function toText(header, rows) {
    return '\uFEFF' + [header].concat(rows || []).map(function (r) { return r.map(cellOut).join(','); }).join('\r\n') + '\r\n';
  }

  /* ---------------------------------------------------------------- the kinds */
  function define(kind) {
    if (!O.util.isObj(kind) || !/^[a-z]{2,12}$/.test(String(kind.id)) || kindBy[kind.id]) throw new TypeError('OPS.csv.define: id');
    if (!Array.isArray(kind.cols) || !kind.cols.length || typeof kind.check !== 'function' || typeof kind.writes !== 'function') throw new TypeError('OPS.csv.define: ' + kind.id);
    kinds.push(kind);
    kindBy[kind.id] = kind;
    return kind;
  }
  // the kinds a part gave when it registered (mod.csv)
  function take(mod) { (mod.csv || []).forEach(function (k) { if (!kindBy[k.id]) define(k); }); }
  O.mods.forEach(take);
  O.on('register', take);

  /* ---------------------------------------------------------------- the screen part of a kind */
  var WORD = { add: '追加', change: '変更', same: '同じ', err: 'エラー' }, MARK = { add: 'go', change: 'on', same: 'none', err: 'err' };
  function count(rows) {
    var n = { add: 0, change: 0, same: 0, err: 0 };
    rows.forEach(function (r) { if (own(n, r.state)) n[r.state] += 1; });
    return n;
  }
  function panel(id) {
    var kind = kindBy[id];
    if (!kind) return K.note('この取り込みは、まだ用意されていません。');
    var hid = K.nid('csvh');
    var node = el('section', { class: 'ops-panel ops-csv', 'aria-labelledby': hid, 'data-csv': id });
    node.appendChild(K.sub('CSV を取り込む: ' + kind.title, hid));
    if (!O.can(kind.who)) { node.appendChild(K.note('この取り込みは、' + (/^import:(?:item|stock|alloc)$/.test(kind.who) ? '本部総務と備品の担当' : '本部総務') + 'だけが使えます。')); return node; }
    if (kind.lead) node.appendChild(el('p', { class: 'adm-hint', text: kind.lead }));
    node.appendChild(el('p', { class: 'adm-hint', text: '見出しの列: ' + kind.cols.map(function (c) { return c.name + (c.required ? '（必須）' : ''); }).join('、') }));
    var fid = K.nid('csvf');
    var file = el('input', { type: 'file', id: fid, accept: '.csv,.tsv,.txt,text/csv,text/plain' });
    var area = K.textField({ label: '貼り付け', rows: 4, hint: '表計算ソフトから、見出しの行を含めて貼り付けられます。' });
    var msg = K.msgBox(), out = el('div', { class: 'ops-panel', 'aria-live': 'polite' });
    var checkBtn = K.btn('確認する', 'primary', function () { startCheck(); });
    var sampleBtn = K.btn('見本の CSV を保存', '', function (b) {
      K.run(b, msg, function () { return K.saveFile('mihon-' + kind.id + '.csv', toText(kind.cols.map(function (c) { return c.name; }), kind.sample || []), 'text/csv;charset=utf-8'); }, { busy: '保存しています…', done: '見本の CSV を保存しました。', fail: 'ファイルを保存できませんでした。' });
    });
    var curBtn = typeof kind.current === 'function' ? K.btn('今のデータを CSV で保存', '', function (b) {
      K.run(b, msg, function () {
        return Promise.resolve(kind.load ? kind.load() : null).then(function (ctx) {
          return K.saveFile(kind.id + '-' + O.clock.ymd(O.clock.real()) + '.csv', toText(kind.cols.map(function (c) { return c.name; }), kind.current(ctx)), 'text/csv;charset=utf-8');
        });
      }, { busy: '保存しています…', done: '今のデータを CSV で保存しました。', fail: 'ファイルを保存できませんでした。' });
    }) : null;
    node.appendChild(el('div', { class: 'ops-file' }, [el('label', { class: 'adm-label', for: fid, text: 'CSV ファイル' }), file]));
    node.appendChild(area.node);
    node.appendChild(el('div', { class: 'ops-btns' }, [checkBtn, sampleBtn, curBtn]));
    node.appendChild(msg);
    node.appendChild(out);

    var run = 0;
    function textOf() {
      var f = file.files && file.files[0];
      if (!f) return Promise.resolve({ text: area.input.value, from: 'paste' });
      if (f.size > MAX_BYTES) return Promise.reject({ outcome: 'invalid', code: 'big', message: 'ファイルが大きすぎます（1 MB まで）。' });
      return new Promise(function (resolve, reject) {
        var fr = new FileReader();
        fr.onload = function () {
          var d = decode(fr.result);
          if (d.bad) reject({ outcome: 'invalid', code: 'enc', message: 'ファイルを読めませんでした。UTF-8 か Shift_JIS の CSV にしてください。' });
          else resolve({ text: d.text, from: 'file', enc: d.enc });
        };
        fr.onerror = function () { reject({ outcome: 'failed', code: 'file', message: 'ファイルを読めませんでした。もう一度選んでください。' }); };
        fr.readAsArrayBuffer(f);
      });
    }
    function startCheck() {
      var mine = ++run;
      K.clear(out);
      K.run(checkBtn, msg, function () {
        return textOf().then(function (src) {
          if (!norm(src.text)) throw { outcome: 'invalid', code: 'empty', message: 'CSV ファイルを選ぶか、内容を貼り付けてください。' };
          var r = read(src.text, kind);
          if (!r.ok) throw { outcome: 'invalid', code: 'read', message: r.problem };
          return Promise.resolve(kind.load ? kind.load() : null).then(function (ctx) {
            var res = kind.check(r.rows, ctx) || {};
            r.rows.forEach(function (row) { if (!own(WORD, row.state)) { row.state = 'err'; row.why = row.why || '読めない行です。'; } });
            return { src: src, r: r, ctx: ctx, notes: res.notes || [] };
          });
        });
      }, { busy: '読んでいます…', done: '', fail: 'CSV を読めませんでした。' }).then(function (v) {
        if (!v || mine !== run) return;
        showCheck(v);
      });
    }
    function showCheck(v) {
      var rows = v.r.rows, n = count(rows), keys = kind.cols.filter(function (c) { return v.r.keys.indexOf(c.key) >= 0; });
      K.clear(out);
      var hh = el('h4', { class: 'adm-label', tabindex: '-1', text: '確認（まだ何も保存していません）' });
      out.appendChild(hh);
      out.appendChild(el('p', { class: 'ops-sum' }, [
        K.state('go', '追加 ' + n.add), K.state('on', '変更 ' + n.change), K.state('none', '同じ ' + n.same), K.state(n.err ? 'err' : 'none', 'エラー ' + n.err),
        el('span', { text: '（' + rows.length + '行' + (v.src.enc === 'shift_jis' ? '・Shift_JIS として読みました' : '') + '）' })
      ]));
      if (v.r.unknown.length) out.appendChild(K.note('使わない列がありました（無視します）: ' + v.r.unknown.join('、'), 'warn'));
      v.notes.forEach(function (t) { out.appendChild(K.note(t)); });
      // the rows of the table: every error first when there are too many rows to show
      var shown = rows;
      if (rows.length > SHOW) {
        var errs = rows.filter(function (r) { return r.state === 'err'; }).slice(0, SHOW);
        var rest = rows.filter(function (r) { return r.state !== 'err'; }).slice(0, SHOW - errs.length);
        shown = errs.concat(rest).sort(function (a, b) { return a.n - b.n; });
        out.appendChild(K.note('行が多いため、' + shown.length + '行だけを出しています（エラーの行は先に入れています）。'));
      }
      var tb = el('tbody');
      shown.forEach(function (r) {
        tb.appendChild(el('tr', { class: r.state === 'err' ? 'err' : null }, [
          el('td', { text: String(r.n) }), el('td', null, K.state(MARK[r.state], WORD[r.state])), el('td', { class: 'wrap', text: r.why || '' })
        ].concat(keys.map(function (c) { return el('td', { text: r.c[c.key] }); }))));
      });
      out.appendChild(el('div', { class: 'ops-scroll', tabindex: '0', role: 'group', 'aria-label': '確認の表' }, el('table', { class: 'ops-table' }, [
        el('thead', null, el('tr', null, [el('th', { scope: 'col', text: '行' }), el('th', { scope: 'col', text: '結果' }), el('th', { scope: 'col', text: '理由' })].concat(keys.map(function (c) { return el('th', { scope: 'col', text: c.name }); })))),
        tb
      ])));
      var good = rows.filter(function (r) { return r.state !== 'err'; });
      var todo = n.add + n.change;
      var skip = n.err && good.length ? K.checkbox('エラーの行を除いて取り込む') : null;
      var msg2 = K.msgBox(), prog = el('p', { class: 'ops-progress', role: 'status' });
      var goBtn = K.btn('取り込む', 'primary', function () { doImport(); });
      function gate() {
        var okNow = good.length > 0 && (!n.err || (skip && skip.input.checked)) && (todo > 0 || kind.always === true);
        if (okNow) goBtn.removeAttribute('aria-disabled'); else goBtn.setAttribute('aria-disabled', 'true');
      }
      if (skip) { skip.input.addEventListener('change', gate); out.appendChild(skip.node); }
      if (n.err && !good.length) out.appendChild(K.note('すべての行にエラーがあります。CSV を直して、もう一度確認してください。', 'err'));
      else if (n.err) out.appendChild(K.note('エラーの行があります。CSV を直してもう一度確認するか、エラーの行を除いて取り込んでください。', 'err'));
      else if (!todo && kind.always !== true) out.appendChild(K.note('保存されている内容と同じです。取り込むものはありません。'));
      out.appendChild(el('div', { class: 'ops-btns' }, [goBtn, K.btn('やめる', '', function () { run += 1; K.clear(out); K.say(msg, '取り込みをやめました。', ''); K.focusEl(checkBtn); })]));
      out.appendChild(prog);
      out.appendChild(msg2);
      gate();
      K.focusEl(hh);
      function doImport() {
        var mine = run, list0 = [];
        try { list0 = kind.writes(good, v.ctx) || []; } catch (e) { K.report(e); K.say(msg2, '取り込みを始められませんでした。もう一度確認してください。', 'err'); return; }
        var done = 0, failed = [], stop = '';
        K.run(goBtn, msg2, function () {
          var p = Promise.resolve();
          list0.forEach(function (w, i) {
            p = p.then(function () {
              if (stop || mine !== run) return null;
              prog.textContent = (i + 1) + ' / ' + list0.length;
              return Promise.resolve().then(function () { return w.run(); }).then(function () { done += 1; }, function (e) {
                failed.push(w.label + (e && e.message ? '（' + e.message + '）' : ''));
                if (e && /^(?:denied|stopped|offline|quota)$/.test(String(e.outcome))) stop = e.message || '保存できませんでした。';
                if (!(e && e.outcome)) K.report(e);
              });
            });
          });
          return p.then(function () {
            if (stop && !done) throw { outcome: 'failed', code: 'import', message: stop };
            return { ok: true };
          });
        }, { busy: '取り込んでいます…', done: function () {
          return failed.length ? done + '件を取り込みました。' + failed.length + '件は保存できませんでした。' : done + '件を取り込みました。';
        }, fail: '取り込めませんでした。もう一度お試しください。' }).then(function (res) {
          prog.textContent = '';
          if (failed.length) out.appendChild(K.note('保存できなかったもの: ' + failed.slice(0, 20).join('、') + (failed.length > 20 ? ' ほか' + (failed.length - 20) + '件' : '') + '。同じ CSV をもう一度取り込むと、続きから入れられます。', 'err'));
          if (!res) return;
          goBtn.setAttribute('aria-disabled', 'true');
          file.value = '';
          O.emit('imported', { kind: kind.id, done: done, failed: failed.length });
          if (typeof kind.after === 'function') { var extra = kind.after({ done: done, failed: failed.length }); if (extra) out.appendChild(extra); }
        });
      }
    }
    return node;
  }

  O.csv = {
    define: define, kinds: function () { return kinds.slice(); }, kind: function (id) { return kindBy[id] || null; }, panel: panel,
    parse: parse, decode: decode, read: read, text: toText, norm: norm, date: date, time: time, list: list, MAX_ROWS: MAX_ROWS, MAX_BYTES: MAX_BYTES
  };
})();
