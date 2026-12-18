/* 文化祭ガイド Canvas 運営システム: 画面の道具（管理画面の道具と同じ名前・同じ引数）。 */
/*
  window.OPS.kit. The pieces every screen is built from. The names, the arguments and the class names (adm-…, btn) are
  those of the admin view's own helpers (admin.js: el, section, part, tabRow, textField, radios, checkbox, ask, say,
  msgBox, run, selectIn, firstProblem, focusEl, nid, report, isWide), so that the board (../admin-board.js) can be given
  the same kit, and so that a screen written for one reads like the other. ops.css styles them under .ops.

  el(tag, attrs, kids)       attrs: class, text, on: { event: fn }, data: { k: v }; null and false are left out
  sv(tag, attrs, kids)       the same for SVG
  clear(node), nid(prefix), focusEl(node), report(error), isWide() (a PC: 900 px wide and 540 px tall or more)
  ic(name)                   a small line icon (24 x 24, aria-hidden); names: ICONS below
  msgBox() / say(box, text, kind)          a status line by a form; kind: '' | 'ok' | 'err' | 'busy'
  btn(label, cls, onClick)   a button (.btn); disabled with aria-disabled while its write runs (the focus stays)
  run(btn, msg, task, words) one write: the button waits, the line says how it went. task() -> Promise. A rejection
                             { outcome, code, message } is shown as it is; words: { busy, done (text or fn(res)), fail, same }
  textField(o)               { label, max, rows, required, hint, type, name, autocomplete, inputmode, lang, onInput, value }
                             -> { node, input, label, max, get(), set(v), problem() }
  selectField(o)             { label, options: [{ value, label }], hint, value, onChange } -> { node, input, get(), set(v), problem() }
  radios(legend, items, onChange) / checkbox(label, hint) / firstProblem(fields, msg)
  ask({ title, text, yes, no, danger }) -> Promise<boolean>   the confirmation dialog (no alert, confirm or prompt)
  tabRow(cls, label, items, onPick) / selectIn(row, btn)      a row of tabs (role tablist; arrow keys, Home, End)
  section(key, title, lead) / part(section, key, label, kids) a named group of a screen (ids adm-<key>, as the admin view)
  state(kind, text)          a state in words with its mark: kind 'ok' ✓ | 'warn' ！ | 'err' ✕ | 'go' → | 'on' ● | 'none' －
  note(text, kind)           a paragraph (.ops-note); kind: '' | 'warn' | 'err'
  rows(items)                a plain list of rows (ul.ops-rows): items are nodes or arrays of nodes
  dl(pairs)                  a definition list: [[term, value or node]]
  sub(text)                  a third-level heading (h3.adm-sub)
  soon(lines)                the place of a screen that is not built yet
  saveFile(filename, data)   Promise: a file for the person (the host's save where the page is in a frame, a download link elsewhere)
*/
(function () {
  'use strict';
  var O = window.OPS, doc = document;
  if (!O || O.kit) return;
  var SVGNS = 'http://www.w3.org/2000/svg';
  var seq = 0, root = null;

  function setAttrs(node, attrs) {
    for (var k in attrs) {
      if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') node.setAttribute('class', v);
      else if (k === 'text') node.textContent = v;
      else if (k === 'on') { for (var ev in v) node.addEventListener(ev, v[ev]); }
      else if (k === 'data') { for (var d in v) if (v[d] != null) node.setAttribute('data-' + d, v[d]); }
      else node.setAttribute(k, v === true ? '' : v);
    }
    return node;
  }
  function append(node, kids) {
    if (kids == null) return node;
    if (!Array.isArray(kids)) kids = [kids];
    for (var i = 0; i < kids.length; i++) {
      var c = kids[i];
      if (c == null || c === false) continue;
      if (Array.isArray(c)) append(node, c);
      else node.appendChild(typeof c === 'string' || typeof c === 'number' ? doc.createTextNode(String(c)) : c);
    }
    return node;
  }
  function el(tag, attrs, kids) { return append(setAttrs(doc.createElement(tag), attrs || {}), kids); }
  function sv(tag, attrs, kids) { return append(setAttrs(doc.createElementNS(SVGNS, tag), attrs || {}), kids); }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); return node; }
  function nid(p) { seq += 1; return 'adm-' + p + '-' + seq; }
  function focusEl(n) { if (!n) return; try { n.focus({ preventScroll: true }); } catch (e) { n.focus(); } }
  function report(e) { window.setTimeout(function () { throw e; }, 0); }
  function $$(sel, node) { return Array.prototype.slice.call((node || doc).querySelectorAll(sel)); }
  function host() { return root || (root = doc.getElementById('ops')) || doc.body; }

  var PC_Q = '(min-width: 900px) and (min-height: 540px)';
  var pcQuery = window.matchMedia ? window.matchMedia(PC_Q) : null;
  function isWide() { return !!(pcQuery && pcQuery.matches); }
  function onWide(fn) {
    if (!pcQuery) return;
    if (pcQuery.addEventListener) pcQuery.addEventListener('change', fn); else if (pcQuery.addListener) pcQuery.addListener(fn);
  }

  /* ---------------------------------------------------------------- icons (lines, 24 x 24) */
  var ICONS = {
    now: [['circle', { cx: 12, cy: 12, r: 8.5 }], 'M12 7v5l3.5 2'],
    work: ['M8 4h8v3H8z', 'M6 5.5H5a1 1 0 0 0-1 1V20a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V6.5a1 1 0 0 0-1-1h-1', 'M8.5 14l2.5 2.5 4.5-5'],
    lock: [['rect', { x: 5, y: 10.5, width: 14, height: 10, rx: 1.5 }], 'M8 10.5V8a4 4 0 0 1 8 0v2.5', 'M12 14.5v2.5'],
    scan: ['M4 8V5a1 1 0 0 1 1-1h3', 'M16 4h3a1 1 0 0 1 1 1v3', 'M20 16v3a1 1 0 0 1-1 1h-3', 'M8 20H5a1 1 0 0 1-1-1v-3', 'M8 8h3v3H8z', 'M13 13h3v3h-3z', 'M13 8h3', 'M8 14v2'],
    stock: ['M4 8l8-4 8 4-8 4z', 'M4 8v8l8 4 8-4V8', 'M12 12v8'],
    req: [['rect', { x: 4, y: 4, width: 16, height: 16, rx: 2 }], 'M12 8v8', 'M8 12h8'],
    hq: ['M4 11l8-7 8 7', 'M6 10v10h12V10', 'M10 20v-6h4v6'],
    shift: [['rect', { x: 4, y: 5.5, width: 16, height: 14.5, rx: 1.5 }], 'M4 10h16', 'M8 3.5v4', 'M16 3.5v4'],
    board: ['M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-7l-4.5 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z', 'M8 9h8', 'M8 12h5'],
    setup: ['M4 7h9', 'M17 7h3', 'M4 17h3', 'M11 17h9', ['circle', { cx: 15, cy: 7, r: 2 }], ['circle', { cx: 9, cy: 17, r: 2 }]],
    me: [['circle', { cx: 12, cy: 8.5, r: 3.5 }], 'M5 20a7 7 0 0 1 14 0'],
    menu: ['M4 7h16', 'M4 12h16', 'M4 17h16'],
    x: ['M6 6l12 12', 'M18 6L6 18'],
    back: ['M14 6l-6 6 6 6']
  };
  function ic(name) {
    var s = sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false', class: 'ops-ic' });
    (ICONS[name] || []).forEach(function (p) { s.appendChild(typeof p === 'string' ? sv('path', { d: p }) : sv(p[0], p[1])); });
    return s;
  }

  /* ---------------------------------------------------------------- a status line, a button, one write */
  var MSG_FAIL = '保存できませんでした。もう一度お試しください。';
  function msgBox() { return el('p', { class: 'adm-msg', role: 'status' }); }
  function say(box, text, kind) {
    if (!box) return;
    window.clearTimeout(box.admSay);
    box.className = 'adm-msg' + (kind ? ' ' + kind : '');
    // the same words again are read out again
    if (text && box.textContent === text) {
      box.textContent = '';
      box.admSay = window.setTimeout(function () { box.textContent = text; }, 60);
    } else box.textContent = text || '';
  }
  function btn(label, cls, onClick) {
    var b = el('button', { type: 'button', class: 'btn' + (cls ? ' ' + cls : '') }, label);
    if (onClick) b.addEventListener('click', function (e) {
      if (b.getAttribute('aria-disabled') === 'true') { e.preventDefault(); return; }
      onClick(b, e);
    });
    return b;
  }
  function setBusy(b, on) {
    if (!b) return;
    if (on) { b.setAttribute('data-busy', '1'); b.setAttribute('aria-disabled', 'true'); }
    else { b.removeAttribute('data-busy'); b.removeAttribute('aria-disabled'); }
  }
  function run(button, msg, task, words) {
    words = words || {};
    if (button && button.getAttribute('data-busy')) return Promise.resolve(null);
    setBusy(button, true);
    say(msg, words.busy || '保存しています…', 'busy');
    var p;
    try { p = Promise.resolve(task(msg)); } catch (e) { p = Promise.reject(e); }
    return p.then(function (res) {
      var t = res && res.unchanged ? (words.same || '変更はありません。') : typeof words.done === 'function' ? words.done(res) : (words.done == null ? '保存しました。' : words.done);
      say(msg, t, t ? 'ok' : '');
      return res || { ok: true };
    }, function (e) {
      if (!(e && e.outcome)) report(e);
      say(msg, e && e.outcome && e.message ? e.message : (words.fail || MSG_FAIL), 'err');
      if (e && words.onFail) words.onFail(e);
      return null;
    }).then(function (res) { setBusy(button, false); return res; });
  }

  /* ---------------------------------------------------------------- fields */
  function textField(o) {
    var id = o.id || nid('f'), hid = nid('h');
    var input = o.rows
      ? el('textarea', { id: id, class: 'adm-input adm-area', rows: o.rows, lang: o.lang || null })
      : el('input', { id: id, class: 'adm-input', type: o.type || 'text', autocomplete: o.autocomplete || 'off', inputmode: o.inputmode || null, lang: o.lang || null,
        autocapitalize: o.type === 'password' || o.plain ? 'none' : null, spellcheck: o.type === 'password' || o.plain ? 'false' : null });
    if (o.name) input.setAttribute('name', o.name);
    if (o.required) input.setAttribute('aria-required', 'true');
    if (o.value != null) input.value = o.value;
    var hintText = (o.hint ? o.hint : '') + (o.max ? (o.hint ? ' ' : '') + o.max + '文字まで' : '') + (o.required ? '（必須）' : '');
    var count = o.max ? el('span', { class: 'adm-count', 'aria-hidden': 'true' }) : null;
    var hint = hintText ? el('p', { id: hid, class: 'adm-hint', text: hintText }) : null;
    if (hint) input.setAttribute('aria-describedby', hid);
    var node = el('div', { class: 'adm-field' }, [
      el('div', { class: 'adm-lrow' }, [el('label', { for: id, class: 'adm-label', text: o.label }), count]),
      input, hint
    ]);
    function sync() {
      if (!count) return;
      var n = input.value.length, over = n > o.max;
      count.textContent = n + ' / ' + o.max;
      count.classList.toggle('over', over);
      if (over) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    }
    input.addEventListener('input', function () { sync(); if (o.onInput) o.onInput(); });
    sync();
    return {
      node: node, input: input, label: o.label, max: o.max || 0,
      get: function () {
        if (o.type === 'password') return input.value;
        return o.rows ? input.value.replace(/\r\n?/g, '\n').replace(/^\s+|\s+$/g, '') : input.value.replace(/^\s+|\s+$/g, '');
      },
      set: function (v) { input.value = v == null ? '' : v; sync(); },
      problem: function () {
        var v = this.get();
        if (o.required && !v) return o.label + 'を入力してください。';
        if (o.max && v.length > o.max) return o.label + 'は' + o.max + '文字までにしてください。';
        if (o.check) return o.check(v) || '';
        return '';
      }
    };
  }
  function selectField(o) {
    var id = o.id || nid('f'), hid = o.hint ? nid('h') : null;
    var input = el('select', { id: id, class: 'adm-input adm-select', 'aria-describedby': hid });
    function fill(options) {
      clear(input);
      (options || []).forEach(function (x) { input.appendChild(el('option', { value: x.value, text: x.label })); });
    }
    fill(o.options);
    if (o.value != null) input.value = o.value;
    if (o.onChange) input.addEventListener('change', function () { o.onChange(input.value); });
    var node = el('div', { class: 'adm-field' }, [
      el('div', { class: 'adm-lrow' }, [el('label', { for: id, class: 'adm-label', text: o.label })]),
      input, o.hint ? el('p', { id: hid, class: 'adm-hint', text: o.hint }) : null
    ]);
    return {
      node: node, input: input, label: o.label, fill: fill,
      get: function () { return input.value; },
      set: function (v) { input.value = v == null ? '' : v; },
      problem: function () { return o.required && !input.value ? o.label + 'を選んでください。' : ''; }
    };
  }
  function radios(legend, items, onChange) {
    var name = nid('g');
    var fs = el('fieldset', { class: 'adm-radios' }, [el('legend', { class: 'adm-label', text: legend })]);
    var inputs = items.map(function (it) {
      var id = nid('r');
      var r = el('input', { type: 'radio', name: name, id: id, value: it.value });
      r.addEventListener('change', function () { if (onChange) onChange(r.value); });
      fs.appendChild(el('label', { class: 'adm-radio', for: id }, [r, el('span', { text: it.label })]));
      return r;
    });
    return {
      node: fs, first: inputs[0],
      get: function () { for (var i = 0; i < inputs.length; i++) if (inputs[i].checked) return inputs[i].value; return ''; },
      set: function (v) { inputs.forEach(function (r) { r.checked = r.value === v; }); },
      focus: function () { var onr = inputs.filter(function (r) { return r.checked; })[0] || inputs[0]; focusEl(onr); }
    };
  }
  function checkbox(label, hint) {
    var id = nid('c'), hid = hint ? nid('h') : null;
    var box = el('input', { type: 'checkbox', id: id, 'aria-describedby': hid });
    var node = el('div', { class: 'adm-check' }, [el('label', { for: id }, [box, el('span', { text: label })]), hint ? el('p', { id: hid, class: 'adm-hint', text: hint }) : null]);
    return { node: node, input: box };
  }
  function firstProblem(fields, msg) {
    for (var i = 0; i < fields.length; i++) {
      var t = fields[i].problem();
      if (t) { say(msg, t, 'err'); if (fields[i].input) { fields[i].input.setAttribute('aria-invalid', 'true'); focusEl(fields[i].input); } return true; }
      if (fields[i].input && !(fields[i].max && fields[i].input.value.length > fields[i].max)) fields[i].input.removeAttribute('aria-invalid');
    }
    return false;
  }

  /* ---------------------------------------------------------------- the confirmation dialog */
  // In the page (a frame allows no alert or confirm). Modal; the focus goes to the harmless button and back to the
  // control that opened it; Escape, やめる and a tap beside it cancel. Resolves true or false.
  var asking = null;
  function ask(o) {
    if (asking) return Promise.resolve(false);
    return new Promise(function (resolve) {
      var opener = doc.activeElement, tid = nid('dt'), did = nid('dd'), done = false;
      var no = el('button', { type: 'button', class: 'btn', text: o.no || 'やめる' });
      var yes = el('button', { type: 'button', class: 'btn ' + (o.danger ? 'adm-danger' : 'primary'), text: o.yes || 'はい' });
      var d = el('dialog', { class: 'adm-dlg', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': tid, 'aria-describedby': o.text ? did : null },
        el('div', { class: 'adm-dlg-in' }, [
          el('h2', { id: tid, class: 'adm-dlg-t', text: o.title }),
          o.text ? el('p', { id: did, class: 'adm-dlg-x', text: o.text }) : null,
          el('div', { class: 'adm-dlg-btns' }, [no, yes])
        ]));
      var scrim = null;
      asking = { cancel: function () { finish(false); } };
      function finish(v) {
        if (done) return;
        done = true;
        asking = null;
        try { if (d.open && typeof d.close === 'function') d.close(); } catch (e) { /* closed already */ }
        if (d.parentNode) d.parentNode.removeChild(d);
        if (scrim && scrim.parentNode) scrim.parentNode.removeChild(scrim);
        focusEl(opener && doc.contains(opener) ? opener : o.back);
        resolve(v);
      }
      no.addEventListener('click', function () { finish(false); });
      yes.addEventListener('click', function () { finish(true); });
      d.addEventListener('cancel', function (e) { e.preventDefault(); finish(false); });
      d.addEventListener('close', function () { finish(false); });
      d.addEventListener('click', function (e) { if (e.target === d) finish(false); });
      d.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); return; }
        if (e.key === 'Tab') { e.preventDefault(); focusEl(doc.activeElement === no ? yes : no); }
      });
      host().appendChild(d);
      if (typeof d.showModal === 'function') {
        try { d.showModal(); } catch (e) { d.setAttribute('open', ''); }
      } else {
        scrim = el('div', { class: 'adm-scrim' });
        scrim.addEventListener('click', function () { finish(false); });
        host().appendChild(scrim);
        d.setAttribute('open', '');
        d.classList.add('fallback');
      }
      focusEl(no);
    });
  }
  function cancelAsk() { if (asking) asking.cancel(); }

  /* ---------------------------------------------------------------- tabs, sections */
  function tabRow(cls, label, items, onPick) {
    var row = el('div', { class: cls, role: 'tablist', 'aria-label': label });
    items.forEach(function (it) {
      var b = el('button', { type: 'button', role: 'tab', id: it.id, 'aria-controls': it.controls, 'aria-selected': 'false', tabindex: '-1', class: it.cls || null, text: it.label });
      b.addEventListener('click', function () { onPick(it.key, b); });
      it.btn = b;
      row.appendChild(b);
    });
    row.addEventListener('keydown', function (e) {
      var all = $$('[role="tab"]', row).filter(function (b) { return !b.hidden; });
      var i = all.indexOf(doc.activeElement);
      if (i < 0) return;
      var j = e.key === 'ArrowRight' ? (i + 1) % all.length : e.key === 'ArrowLeft' ? (i - 1 + all.length) % all.length
        : e.key === 'Home' ? 0 : e.key === 'End' ? all.length - 1 : -1;
      if (j < 0) return;
      e.preventDefault();
      focusEl(all[j]);
      all[j].click();
    });
    return row;
  }
  function selectIn(row, button) {
    $$('[role="tab"]', row).forEach(function (b) {
      var onb = b === button;
      b.setAttribute('aria-selected', onb ? 'true' : 'false');
      b.tabIndex = onb ? 0 : -1;
    });
  }
  function section(key, title, lead) {
    var hid = 'adm-' + key + '-h';
    var h = el('h2', { id: hid, class: 'adm-h', tabindex: '-1', text: title });
    var node = el('section', { class: 'panel adm-sec', id: 'adm-' + key, 'aria-labelledby': hid }, [h, lead ? el('p', { class: 'adm-lead', text: lead }) : null]);
    var s = { key: key, label: title, node: node, head: h, draw: null, chip: null, tab: null, parts: [], sub: null, subRow: null };
    s.count = function (pk, n) {
      var pt = partOf(s, pk);
      if (pt && pt.tab) pt.tab.textContent = pt.label + '（' + n + '）';
      if (pt) pt.n = n;
    };
    s.subHidden = function (pk, onoff) {
      var pt = partOf(s, pk);
      if (!pt) return;
      pt.off = onoff;
      if (pt.tab) pt.tab.hidden = onoff;
    };
    return s;
  }
  function part(s, key, label, kids) {
    var id = 'adm-' + s.key + '-p-' + key;
    var node = el('div', { class: 'adm-part', id: id, 'data-part': key }, kids);
    s.parts.push({ key: key, label: label, node: node, tab: null, off: false, n: null });
    return node;
  }
  function partOf(s, key) { for (var i = 0; i < s.parts.length; i++) if (s.parts[i].key === key) return s.parts[i]; return null; }

  /* ---------------------------------------------------------------- words with a mark, notes, plain lists */
  var MARK = { ok: '✓', warn: '！', err: '✕', go: '→', on: '●', none: '－' };
  function state(kind, text) {
    var k = MARK[kind] ? kind : 'none';
    return el('span', { class: 'ops-st ops-st-' + k }, [el('span', { class: 'ops-st-m', 'aria-hidden': 'true', text: MARK[k] }), el('span', { text: text })]);
  }
  function note(text, kind) { return el('p', { class: 'ops-note' + (kind ? ' ' + kind : ''), role: kind === 'err' ? 'alert' : null, text: text }); }
  function rows(items) { return el('ul', { class: 'ops-rows' }, (items || []).map(function (it) { return el('li', { class: 'ops-row' }, it); })); }
  function dl(pairs) {
    return el('dl', { class: 'ops-dl' }, (pairs || []).map(function (p) { return el('div', { class: 'ops-dl-r' }, [el('dt', { text: p[0] }), el('dd', null, p[1])]); }));
  }
  // the place of a screen that is not built yet: what will be here, in words
  function soon(lines) {
    return el('div', { class: 'ops-soon' }, [el('p', { class: 'ops-soon-t', text: 'この画面は準備中です。' }),
      lines && lines.length ? el('ul', { class: 'ops-soon-l' }, lines.map(function (t) { return el('li', { text: t }); })) : null]);
  }
  // a file for the person to keep: through the page's host where it has a way (a frame cannot download by itself), else a link
  function saveFile(filename, data, type) {
    var use = window.claude && typeof window.claude.use === 'function' ? window.claude.use : null;
    function byLink() {
      return new Promise(function (resolve, reject) {
        try {
          var blob = data instanceof Blob ? data : new Blob([data], { type: type || 'text/plain;charset=utf-8' });
          var url = URL.createObjectURL(blob), a = el('a', { href: url, download: filename, hidden: true });
          host().appendChild(a);
          a.click();
          window.setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); URL.revokeObjectURL(url); }, 2000);
          resolve({ ok: true });
        } catch (e) { reject({ outcome: 'failed', code: 'save', message: 'ファイルを保存できませんでした。' }); }
      });
    }
    if (!use) return byLink();
    return Promise.resolve(use.call(window.claude, 'downloads')).then(function (d) {
      if (!d || typeof d.save !== 'function') throw { outcome: 'hide', code: 'absent', message: 'この画面では、ファイルを保存できません。' };
      return d.save({ filename: filename, data: data }).then(function () { return { ok: true }; }, function (e) {
        var code = e && e.code ? String(e.code) : 'unavailable';
        throw { outcome: code === 'declined' ? 'declined' : 'failed', code: code, message: code === 'declined' ? '保存をやめました。' : 'ファイルを保存できませんでした。' };
      });
    });
  }
  // a third-level heading with its rule under it
  function sub(text, id) { return el('h3', { class: 'adm-sub', id: id || null, text: text }); }

  O.kit = {
    el: el, sv: sv, clear: clear, nid: nid, focusEl: focusEl, report: report, $$: $$, isWide: isWide, onWide: onWide, PC_Q: PC_Q,
    ic: ic, ICONS: ICONS, msgBox: msgBox, say: say, btn: btn, setBusy: setBusy, run: run,
    textField: textField, selectField: selectField, radios: radios, checkbox: checkbox, firstProblem: firstProblem,
    ask: ask, cancelAsk: cancelAsk, tabRow: tabRow, selectIn: selectIn, section: section, part: part,
    state: state, note: note, rows: rows, dl: dl, sub: sub, soon: soon, saveFile: saveFile, MSG_FAIL: MSG_FAIL
  };
})();
