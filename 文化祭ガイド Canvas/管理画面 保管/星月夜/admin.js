/* 文化祭ガイド Canvas: 管理画面（運営スタッフ用）。 */
/*
  The admin view (#admin). The people who run the festival change here what visitors see during the event, without
  publishing a new version of the guide: the state of each project, stage delays and cancellations, the notices, the rain
  programme, corrections of the printed texts and the images of the projects. Everything is read from and written through
  window.LIVE (live.js), one document at a time, and only on a click: never from render code or from a LIVE.on callback.

  WHO: the guide's owner and its editors (LIVE.isAdmin(): the platform's user.canEdit()). Anyone else who opens #admin
  reads one calm explanation; while the platform has not answered, 確認しています; without the platform (the page opened
  outside it, signed out, the tests, the single-file copy) the view says why it cannot be used.

  SECTIONS, in the order of use during the event: 企画の状況, ステージ, お知らせ (with an English draft of a notice, asked
  through the platform's sample capability), 雨天時プログラム, 掲載内容の修正, 企画の画像 (the platform's assets, which it
  grants to editors only; the section stays hidden without them) and who sees what. A bar at the top keeps the state of
  the store and of the last save in view. Each form checks its values before it writes, keeps its button disabled while
  its write is pending and says next to it, in Japanese, how the write went (a live region). Deleting, resetting and the
  rain switch ask first, in a small dialog of the page itself. The lists follow what other admins change, live.

  The view is built the first time #admin is opened; nothing of it runs for visitors who never open it.

  THE COPY ON GITHUB PAGES (window.ADMIN_GH, admin-github.js; LIVE.github, live-github.js): the view is reached by its
  address only; before it, the password and this device's GitHub token (ADMIN_GH.gate), and at its top a box that says
  where it saves (ADMIN_GH.panel) with 「ロック」. Every section works as on the platform with the same forms (the images
  through files in the repository); 英訳を作成 is not offered (LIVE.translator() is false). A save says when visitors
  will see it (ADMIN_GH.SOON: once GitHub Pages has published it).

  THE TRIAL (window.ADMIN_SANDBOX = true set by the page; window.SANDBOX, sandbox.js): no gate at all, every section
  at once (the images too), saved in this browser only. Above the sections, SANDBOX.notice(): 「お試し版: 変更はこの
  ブラウザにだけ保存されます。…」 and 「お試しの変更をすべて消す」 (asked first in this view's own dialog). Where 英訳を作成
  would be, a line says it is not offered in the trial; the header and 表示される範囲 say where it saves.
*/
(function () {
  'use strict';

  var G = window.GUIDE, L = window.LIVE, F = window.FESTIVAL, doc = document;
  var view = doc.getElementById('v-admin');
  if (!G || !L || !F || !view || window.ADMIN) return;
  var el = G.el, icon = G.icon, clear = G.clear, LIM = L.LIMITS;
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  // the trial (お試し版, sandbox.js): the page set window.ADMIN_SANDBOX = true. The view opens at once for everyone and
  // saves in this browser only (SB: window.SANDBOX); the platform is never asked, even where window.claude is there
  var SB_FLAG = window.ADMIN_SANDBOX === true;
  var SB = SB_FLAG && window.SANDBOX && window.SANDBOX.on === true ? window.SANDBOX : null;
  var hasPlatform = !SB_FLAG && !!(window.claude && typeof window.claude.use === 'function');
  // the copy on GitHub Pages (admin-github.js): null on the platform and everywhere else
  var GH = window.ADMIN_GH || null;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var seq = 0;
  // visitors can choose English (topbar.js's switch); until then they see the Japanese words, and the notes here say so
  function langOffered() { return typeof G.langChooser === 'function' && G.langChooser() === true; }
  function nid(p) { seq += 1; return 'adm-' + p + '-' + seq; }
  function append(node, kids) { kids.forEach(function (k) { if (k) node.appendChild(k); }); return node; }
  function focusEl(n) { if (!n) return; try { n.focus({ preventScroll: true }); } catch (e) { n.focus(); } }
  // An editor that opens comes into view as scrollIntoView 'nearest' would bring it (below the sticky parts of the view:
  // its scroll padding), and so does the control that has the focus: on a short screen the editor can be taller than
  // the view, and that control must not stay under the tab bar.
  function reveal(box, target) {
    // On a PC an editor of a tab's part opens with the top of the view in sight (the breadcrumb and the title stay on
    // screen); the view scrolls only as far as its save row needs, when it does not fit
    if (isWide() && !box.classList.contains('adm-inline')) {
      // (an editor beside the list of every project stays at the top of the view while the list scrolls (admin-pc.css):
      // the list keeps its place, and the editor shows from its top)
      var side = box.classList.contains('adm-side');
      if (side) box.scrollTop = 0; else view.scrollTop = 0;
      var rows = $$('.btn-row', box).filter(function (r) { return r.getClientRects().length; });
      var last = rows.length ? rows[rows.length - 1] : target;
      if (!last) return;
      // (an editor taller than the window scrolls inside itself)
      if (side) { var bb = box.getBoundingClientRect().bottom, sb = last.getBoundingClientRect().bottom; if (sb > bb) box.scrollTop += sb - bb; }
      var vb = view.getBoundingClientRect().bottom - (parseFloat(window.getComputedStyle(view).scrollPaddingBottom) || 0);
      var lb = last.getBoundingClientRect().bottom;
      if (lb > vb) view.scrollBy({ top: lb - vb, behavior: 'auto' });
      return;
    }
    var cs = window.getComputedStyle(view), v = view.getBoundingClientRect(), b = box.getBoundingClientRect();
    var top = v.top + (parseFloat(cs.scrollPaddingTop) || 0), bottom = v.bottom - (parseFloat(cs.scrollPaddingBottom) || 0);
    var dy = b.top < top ? b.top - top : b.bottom > bottom ? Math.min(b.top - top, b.bottom - bottom) : 0;
    if (target) { var t = target.getBoundingClientRect(); if (t.bottom - dy > bottom) dy = t.bottom - bottom; }
    if (Math.abs(dy) >= 1) view.scrollBy({ top: dy, behavior: reduceMotion ? 'auto' : 'smooth' });
  }
  // On a PC, what visitors will see stays in sight while a note is typed: when it grows past the bottom of the view, the
  // view moves up as far as that needs, never so far that the field typed in (keep) goes under the sticky tabs
  function keepInSight(node, keep) {
    if (!isWide()) return;
    var cs = window.getComputedStyle(view), v = view.getBoundingClientRect();
    var top = v.top + (parseFloat(cs.scrollPaddingTop) || 0), bottom = v.bottom - (parseFloat(cs.scrollPaddingBottom) || 0);
    var dy = node.getBoundingClientRect().bottom - bottom;
    if (keep) dy = Math.min(dy, keep.getBoundingClientRect().top - top);
    if (dy >= 1) view.scrollBy({ top: dy, behavior: 'auto' });
  }
  // a few marks of this view only (the guide's own are GUIDE.icon)
  var SVGNS = 'http://www.w3.org/2000/svg';
  var MARKS = {
    search: [['circle', { cx: 11, cy: 11, r: 7 }], 'M20 20l-3.5-3.5'],
    plus: ['M12 5v14M5 12h14'],
    image: [['rect', { x: 3.5, y: 4.5, width: 17, height: 15, rx: 2 }], ['circle', { cx: 9, cy: 9.8, r: 1.7 }], 'M4 17l5-4.5 4 3.5 3-2.5 4.5 3.5'],
    // the column at the right of the PC header: where it saves, who is working, the way out
    store: [['ellipse', { cx: 12, cy: 6, rx: 7.5, ry: 2.8 }], 'M4.5 6v12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V6', 'M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8'],
    user: [['circle', { cx: 12, cy: 8.5, r: 3.8 }], 'M4.5 20.5c.8-4 3.8-6.3 7.5-6.3s6.7 2.3 7.5 6.3'],
    exit: ['M14 4.5H6.5v15H14', 'M10.5 12h10', 'M17 8.5l3.5 3.5-3.5 3.5'],
    lock: [['rect', { x: 5, y: 10.5, width: 14, height: 10, rx: 2 }], 'M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7']
  };
  function ic(name) {
    if (!MARKS[name]) return icon(name);
    var s = doc.createElementNS(SVGNS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    MARKS[name].forEach(function (d) {
      var n = doc.createElementNS(SVGNS, typeof d === 'string' ? 'path' : d[0]);
      if (typeof d === 'string') n.setAttribute('d', d); else for (var k in d[1]) n.setAttribute(k, d[1][k]);
      s.appendChild(n);
    });
    return s;
  }
  // a fault in this view must not cost the admin the page: it is reported, and the view goes on
  function report(e) { window.setTimeout(function () { throw e; }, 0); }

  /* ---------------------------------------------------------------- words */
  function pname(p) { return p.org && p.org !== p.title ? p.org + ' ' + p.title : p.title; }
  // names in a sentence, each in brackets (a name may hold a comma of its own): 「A」と「B」, 「A」、「B」、「C」
  function nameList(ps) {
    var q = ps.map(function (p) { return '「' + pname(p) + '」'; });
    return q.length === 2 ? q[0] + 'と' + q[1] : q.join('、');
  }
  // the admin view is in Japanese whatever the visitors' language (the guide's own parts drawn here too)
  function inJa(fn) { return typeof G.inJa === 'function' ? G.inJa(fn) : fn(); }
  function where(pl) { return inJa(function () { return G.where(pl); }); }
  // a floor's name in Japanese (G.floorName follows the visitors' language)
  function floorJa(k) { return inJa(function () { return G.floorName(k); }); }
  function placeText(p) { return where(G.placeById[L.placeOf(p) || p.place]); }
  function dayText(id) { var d = G.dayById(id); return d ? d.label + '（' + d.dow + '）' : ''; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hm(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function hhmm(min) { return Math.floor(min / 60) + ':' + pad(min % 60); }
  function stateWord(id, n, short) {
    var s = null;
    L.STATES.forEach(function (x) { if (x.id === id) s = x; });
    return s ? (short ? s.short : s.label).replace('{n}', String(n)) : '';
  }
  // what the visitors read of a performance (the same words as the project sheet)
  function stageWords(pf, state, delay) {
    if (state === 'cancelled') return pf.start + ' の公演は中止になりました';
    if (state === 'delay') return pf.start + ' 開始予定 → ' + hhmm(G.toMin(pf.start) + delay) + ' 頃（' + delay + '分遅れ）';
    return pf.start + ' 開始（定刻どおり）';
  }
  var MSG_FAIL = '保存できませんでした。もう一度お試しください。';
  // words that say a save shows to visitors now: on the GitHub copy it shows once GitHub Pages has published it, which
  // run() adds to every save there (GH.SOON)
  // (the trial: the screens of this browser only)
  function shown(t) { return GH ? '' : SB ? 'このブラウザのガイドの画面に表示しています。' : t; }

  /* ---------------------------------------------------------------- finding a project by typing */
  // The guide's own search texts (p._hay: title, organisation, place, description, corrections included; p._head: title
  // and organisation) and the list's own rule for the words typed (GUIDE.tokensOf, GUIDE.hasAll), so that a project is
  // found here exactly as in the list of projects, whatever that rule becomes.
  function tokens(q) { return G.tokensOf(String(q || '')); }
  function hasAll(h, toks) { return !!h && G.hasAll(h, toks); }
  function findProjects(q) {
    var toks = tokens(q);
    if (!toks.length) return [];
    // (a 企画責任者 finds the projects given to them only)
    var out = F.projects.filter(function (p) { return mine(p.id) && hasAll(p._hay, toks); });
    // a hit in the title or the organisation first, as in the list of projects
    out.sort(function (a, b) {
      return (hasAll(a._head, toks) ? 0 : 1) - (hasAll(b._head, toks) ? 0 : 1) || F.projects.indexOf(a) - F.projects.indexOf(b);
    });
    return out;
  }

  /* ---------------------------------------------------------------- state of the view */
  var root = null, bar = null, gate = null, main = null;
  var access = 'idle';         // 'idle' | 'checking' | 'absent' | 'noplatform' | 'viewer' | 'nostore' | 'admin' | 'stopped' | 'github'
  var pending = 0, lastSave = null;
  var sections = [];           // { key, label, node, chip, draw(ev) }

  // a write can go out: an admin, the store answers, and no write has been refused
  function writable() { return access === 'admin' && L.available() && !L.readOnly() && L.health() !== 'loading'; }
  function blockedText() {
    if (L.readOnly()) return '権限がないため保存できません。';
    if (!L.available()) return '管理機能に接続できないため保存できません。';
    if (L.health() === 'loading') return '最新の情報を読み込んでいます。読み込みが終わってからお試しください。';
    return MSG_FAIL;
  }

  /* ---------------------------------------------------------------- pieces of the forms */
  // A message next to a form. role=status: read out politely; the same words again are read again.
  function msgBox() { return el('p', { class: 'adm-msg', role: 'status' }); }
  function say(box, text, kind) {
    // the same words on their way back (below) give way to newer ones
    window.clearTimeout(box.admSay);
    box.className = 'adm-msg' + (kind ? ' ' + kind : '');
    if (text && box.textContent === text) {
      box.textContent = '';
      box.admSay = window.setTimeout(function () { box.textContent = text; }, 60);
    } else box.textContent = text || '';
  }
  // A control that writes. While its write is pending, or while nothing can be written, it is disabled with
  // aria-disabled (the focus stays on it, which the disabled attribute would take away).
  function actBtn(label, cls, onClick) {
    var b = el('button', { type: 'button', class: 'btn adm-act' + (cls ? ' ' + cls : '') }, label);
    b.addEventListener('click', function (e) {
      if (b.getAttribute('aria-disabled') === 'true') { e.preventDefault(); return; }
      onClick(b, e);
    });
    syncAct(b);
    return b;
  }
  function syncAct(b) {
    if (b.getAttribute('data-busy') || !writable()) b.setAttribute('aria-disabled', 'true');
    else b.removeAttribute('aria-disabled');
  }
  function setBusy(b, on) {
    if (on) b.setAttribute('data-busy', '1'); else b.removeAttribute('data-busy');
    syncAct(b);
  }
  function syncActs() { if (root) $$('.adm-act', root).forEach(syncAct); }

  // Runs one write (or a chain that ends in one): the button waits, the message says how it went, the bar too.
  // task() returns a Promise; LIVE's refusals carry a Japanese message, which is shown as it is.
  function run(btn, msg, task, words) {
    words = words || {};
    if (btn && btn.getAttribute('data-busy')) return Promise.resolve(null);
    if (!writable()) { say(msg, blockedText(), 'err'); return Promise.resolve(null); }
    if (btn) setBusy(btn, true);
    pending += 1;
    syncBar();
    say(msg, words.busy || '保存しています…', 'busy');
    var p;
    try { p = Promise.resolve(task(msg)); } catch (e) { p = Promise.reject(e); }
    return p.then(function (res) {
      lastSave = { ok: true, at: new Date() };
      var t = res && res.unchanged ? (words.same || '変更はありません。') : typeof words.done === 'function' ? words.done(res) : (words.done || '保存しました。');
      if (GH && !words.plain && !(res && res.unchanged)) t += GH.SOON;
      say(msg, t, 'ok');
      return res || { ok: true };
    }, function (e) {
      lastSave = { ok: false, at: new Date() };
      if (!(e && e.outcome)) report(e);
      say(msg, e && e.outcome && e.message ? e.message : (words.fail || MSG_FAIL), 'err');
      if (e && words.onFail) words.onFail(e);
      return null;
    }).then(function (res) {
      pending -= 1;
      if (btn) setBusy(btn, false);
      syncBar();
      return res;
    });
  }

  // a labelled text field with its limit; past the limit the counter warns (nothing typed is cut off).
  // o.fmt: the field takes the staff's formatting (bold, italics, colours: GUIDE.fmt) with a bar of tools above it; its
  // limit counts the characters visitors see, not the marks. A one-line field stays one line (an input: a pasted line
  // break becomes a space, as the browser does)
  var FMT_WIDE = /［［|］］|\[\[(太字|斜体|赤|オレンジ|緑|青)：|［\[|\[［/;
  function textField(o) {
    var id = nid('f'), hid = nid('h'), wid = nid('w');
    var input = o.rows
      ? el('textarea', { id: id, class: 'adm-input adm-area', rows: o.rows, 'aria-describedby': hid, lang: o.lang || null })
      : el('input', { id: id, class: 'adm-input', type: 'text', autocomplete: 'off', 'aria-describedby': hid, lang: o.lang || null });
    if (o.required) input.setAttribute('aria-required', 'true');
    var count = el('span', { class: 'adm-count', 'aria-hidden': 'true' });
    var bar = o.fmt ? fmtBar(input, o.label) : null;
    // what is wrong with the marks (a mark without its partner, full-width brackets), under the field as it is typed
    var warn = o.fmt ? el('p', { id: wid, class: 'adm-fmtwarn', hidden: true }) : null;
    // (a one-line field keeps its tools in the row of its name: beside it where the field is wide, under it where not;
    // app.css .adm-lrow-fmt. A field of several lines has them on a row of their own above it)
    var inRow = !!bar && !o.rows;
    var node = el('div', { class: 'adm-field' + (o.fmt ? ' adm-fmtfield' : '') }, [
      el('div', { class: 'adm-lrow' + (inRow ? ' adm-lrow-fmt' : '') }, [el('label', { for: id, class: 'adm-label', text: o.label }), inRow ? bar.node : null, count]),
      bar && !inRow ? bar.node : null,
      input,
      warn,
      el('p', { id: hid, class: 'adm-hint', text: (o.hint ? o.hint + ' ' : '') + o.max + '文字まで' + (o.fmt ? '（[[…]] は書式の記号で、数えません）' : '') + (o.required ? '（必須）' : '') })
    ]);
    function size(v) { return o.fmt ? G.fmt.len(v) : v.length; }
    // the first mark shown as characters, or ''
    function stray(v) {
      var k = G.fmt.strays(v)[0];
      return k ? v.slice(k.a, k.b) : '';
    }
    function sync() {
      var n = size(input.value), over = n > o.max || (!!o.fmt && input.value.length > o.max * G.fmt.RAW);
      count.textContent = n + ' / ' + o.max;
      count.classList.toggle('over', over);
      if (over) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
      if (warn) {
        var k = stray(input.value), w = k ? '記号「' + k + '」の組が合っていません。このままでは訪問者に記号がそのまま見えます。'
          : FMT_WIDE.test(input.value) ? '全角の［ ］や：では書式になりません。書式は上のボタンでつけてください。' : '';
        warn.textContent = w;
        warn.hidden = !w;
        input.setAttribute('aria-describedby', w ? wid + ' ' + hid : hid);
      }
      if (bar) bar.sync();
    }
    input.addEventListener('input', function () { sync(); if (o.onInput) o.onInput(); });
    sync();
    return {
      node: node, input: input, label: o.label, max: o.max, bar: bar,
      get: function () {
        var v = o.rows ? input.value.replace(/\r\n?/g, '\n').replace(/^\s+|\s+$/g, '') : input.value.trim();
        // (marks round nothing but spaces show nothing: the field is empty)
        return o.fmt && !G.fmt.plain(v).trim() ? '' : v;
      },
      set: function (v) { input.value = v || ''; sync(); if (o.onSet) o.onSet(); },
      // the words for what is wrong, or ''
      problem: function () {
        var v = this.get(), n = size(v), k = o.fmt ? stray(v) : '';
        if (o.required && !v) return o.label + 'を入力してください。';
        if (n > o.max) return o.label + 'が' + o.max + '文字を超えています（' + n + '文字）。';
        if (o.fmt && v.length > o.max * G.fmt.RAW) return o.label + 'の書式が多すぎます。いくつか外してください。';
        if (k) return o.label + 'の記号「' + k + '」の組が合っていません。記号を直すか、その部分を選んで「書式を消す」を押してください。';
        return '';
      }
    };
  }

  /* ---------------------------------------------------------------- formatting (bold, italics, colours) */
  /* The bar of tools above a field that takes formatting: 太字, 斜体, 色 (a short list of the palette) and 書式を消す.
     They put the marks of GUIDE.fmt round the selected words of the plain field (a textarea or an input stays one:
     what is typed is what is saved, the browser's undo works, nothing is pasted as HTML). Ctrl/⌘+B and +I do the same.
     The buttons show what the caret stands in (aria-pressed; the colour button its colour). */
  var MAC = /Mac|iPhone|iPad|iPod/.test(window.navigator.platform || '');
  var FMT_MARK = { b: '太字', i: '斜体' };
  // the spans of v that hold the range a..b: those whose words hold it, or that it covers exactly (marks and all)
  function holds(sp, a, b) { return (sp.b <= a && b <= sp.d) || (sp.a === a && sp.e === b); }
  function holding(v, a, b) { return G.fmt.spans(v).filter(function (sp) { return holds(sp, a, b); }); }
  // how many characters shown stand before the raw position r (a position in a mark counts the words next to it)
  function visAt(ch, r) { var n = 0; while (n < ch.length && ch[n].a < r) n++; return n; }
  function lookOf(list) { return list.map(function (x) { return x.ch + (x.bo ? 'b' : '-') + (x.it ? 'i' : '-') + (x.c || '-'); }).join('|'); }
  var FMT_STUCK = { error: 'ここでは書式を変えられません。記号（\\ や [ ]）のすぐそばを避けて選んでください。' };
  /* The characters from..to (of GUIDE.fmt.chars) change how they look (fn). The marks are written anew only in the parts
     of the text that hold them (the spans at the top level they are in, and the words between): bold, italics and a
     colour each at most once round a character, so that nothing is ever deeper than 3 and no marks cross. A span that
     is cut by the range is cut in two: only what was chosen changes. Gives { value, start, end } with the same
     characters chosen, or FMT_STUCK when the result would not show what was meant (a \ or [ ] by the marks). */
  function restyle(v, ch, from, to, fn) {
    var next = ch.map(function (x) { return { ch: x.ch, a: x.a, bo: x.bo, it: x.it, c: x.c }; });
    for (var i = from; i < to; i++) fn(next[i]);
    var segs = [], at = 0;
    G.fmt.parse(v).forEach(function (n) {
      if (typeof n === 'string') return;
      if (n.a > at) segs.push([at, n.a]);
      segs.push([n.a, n.e]);
      at = n.e;
    });
    if (at < v.length) segs.push([at, v.length]);
    var ra = -1, rb = -1;
    segs.forEach(function (sg) {
      var cs = visAt(ch, sg[0]), ce = visAt(ch, sg[1]);
      if (cs < to && ce > from) { if (ra < 0) ra = sg[0]; rb = sg[1]; }
    });
    if (ra < 0) return FMT_STUCK;
    var ci = visAt(ch, ra), cj = visAt(ch, rb);
    var out = v.slice(0, ra) + G.fmt.build(next.slice(ci, cj)) + v.slice(rb);
    if (G.fmt.look(out) !== lookOf(next)) return FMT_STUCK;
    var nc = G.fmt.chars(out);
    return { value: out, start: nc[from].a, end: nc[to - 1].b };
  }
  // new empty marks at the caret x, the caret inside them (what is typed next takes the formatting)
  function insertMarks(v, x, name) {
    var deep = G.fmt.spans(v).filter(function (sp) { return sp.b <= x && x <= sp.d; }).length;
    if (deep + 1 > G.fmt.DEPTH) return { error: '書式は' + G.fmt.DEPTH + 'つまでしか重ねられません。' };
    var open = '[[' + name + ':', out = v.slice(0, x) + open + ']]' + v.slice(x), in0 = x + open.length;
    var made = G.fmt.spans(out).filter(function (sp) { return sp.a === x && sp.b === in0 && sp.d === in0; }).length;
    if (!made || G.fmt.look(out) !== G.fmt.look(v)) return FMT_STUCK;
    return { value: out, start: in0, end: in0, made: true };
  }
  // empty marks taken away (they show nothing)
  function dropEmpty(v, sp) {
    var out = v.slice(0, sp.a) + v.slice(sp.e);
    if (G.fmt.look(out) !== G.fmt.look(v)) return FMT_STUCK;
    return { value: out, start: sp.a, end: sp.a };
  }
  function colorName(id) { var n = ''; G.fmt.COLORS.forEach(function (c) { if (c.id === id) n = c.name; }); return n; }
  /* One tool at the caret x (nothing chosen). 太字 / 斜体: in such a span, at its end the caret steps out after it (so
     that what is typed next is plain again, as in a word processor), at its start before it; in the middle the span's
     words lose it; empty marks go; elsewhere new empty marks. 色: in a colour span its colour changes (or goes); else
     new empty marks. 書式を消す: the outermost span round the caret loses all its formatting. */
  function caretEdit(v, ch, x, act) {
    var spans = G.fmt.spans(v), moved = true;
    while (moved) {
      moved = false;
      spans.forEach(function (sp) {
        if (sp.a < x && x < sp.b) { x = sp.a; moved = true; } else if (sp.d < x && x < sp.e) { x = sp.e; moved = true; }
      });
      ch.forEach(function (c) { if (c.a < x && x < c.b) { x = c.a; moved = true; } });
    }
    var round = spans.filter(function (sp) { return sp.b <= x && x <= sp.d; }), inner = null, outer = round[0] || null;
    var kind = act.k === 'clear' ? null : act.k;
    round.forEach(function (sp) { if (sp.k === kind && (!inner || sp.depth > inner.depth)) inner = sp; });
    function range(sp, fn) { return restyle(v, ch, visAt(ch, sp.b), visAt(ch, sp.d), fn); }
    if (act.k === 'clear') {
      if (!outer) return { value: v, start: x, end: x, none: true };
      if (outer.b === outer.d) return dropEmpty(v, outer);
      return range(outer, function (c) { c.bo = c.it = false; c.c = null; });
    }
    if (act.k === 'c') {
      if (!inner) return act.c ? insertMarks(v, x, colorName(act.c)) : { value: v, start: x, end: x, none: true };
      if (!act.c) return inner.b === inner.d ? dropEmpty(v, inner) : range(inner, function (c) { c.c = null; });
      var name = colorName(act.c), d = name.length - inner.name.length;
      var out = v.slice(0, inner.a + 2) + name + v.slice(inner.b - 1);
      if (G.fmt.plain(out) !== G.fmt.plain(v)) return FMT_STUCK;
      return { value: out, start: x + (x >= inner.b ? d : 0), end: x + (x >= inner.b ? d : 0) };
    }
    if (!inner) return insertMarks(v, x, FMT_MARK[act.k]);
    if (inner.b === inner.d) return dropEmpty(v, inner);
    if (x === inner.d) return { value: v, start: inner.e, end: inner.e, out: true };
    if (x === inner.b) return { value: v, start: inner.a, end: inner.a, out: true };
    var key = act.k === 'b' ? 'bo' : 'it';
    return range(inner, function (c) { c[key] = false; });
  }
  /* One tool on a text: act is { k: 'b' | 'i' } (on for the chosen words, or off when they all have it already),
     { k: 'c', c: a colour or null } (the chosen words take the colour, or lose theirs) or { k: 'clear' } (the chosen
     words lose all their formatting). With nothing chosen, caretEdit. Gives { value, start, end } or { error }; none:
     nothing to take off; out: the caret stepped out of a span. */
  function fmtEdit(v, a, b, act) {
    if (a > b) { var t = a; a = b; b = t; }
    var ch = G.fmt.chars(v), va = visAt(ch, a), vb = visAt(ch, b);
    if (va === vb) return caretEdit(v, ch, a, act);
    var sel = ch.slice(va, vb), fn, off = false;
    function none() { return { value: v, start: a, end: b, none: true }; }
    if (act.k === 'b' || act.k === 'i') {
      var key = act.k === 'b' ? 'bo' : 'it';
      off = sel.every(function (c) { return c[key]; });
      fn = function (c) { c[key] = !off; };
    } else if (act.k === 'c') {
      if (!act.c && sel.every(function (c) { return !c.c; })) return none();
      fn = function (c) { c.c = act.c || null; };
    } else {
      if (sel.every(function (c) { return !c.bo && !c.it && !c.c; })) return none();
      fn = function (c) { c.bo = c.it = false; c.c = null; };
    }
    var r = restyle(v, ch, va, vb, fn);
    if (r.error) {
      // a \ just before the words, or a \ or ] at their end, cannot stand by marks: the \ before goes in, those at the
      // end stay out (a ]] or \[[ would be read otherwise)
      var a2 = va, b2 = vb;
      while (a2 > 0 && ch[a2 - 1].ch === '\\') a2--;
      while (b2 > a2 && (ch[b2 - 1].ch === '\\' || ch[b2 - 1].ch === ']')) b2--;
      if (b2 > a2 && (a2 !== va || b2 !== vb)) r = restyle(v, ch, a2, b2, fn);
    }
    if (!r.error && (act.k === 'b' || act.k === 'i')) r.off = off;
    return r;
  }
  // what the range a..b stands in: { b, i, c }. Chosen words: what they all have (a colour only if they all have the
  // same); a caret: the spans round it (at the end of a span the caret is still in it: what is typed goes in)
  function fmtState(v, a, b) {
    var st = { b: false, i: false, c: null };
    if (a > b) { var t = a; a = b; b = t; }
    var ch = G.fmt.chars(v), va = visAt(ch, a), vb = visAt(ch, b);
    if (va < vb) {
      var sel = ch.slice(va, vb);
      st.b = sel.every(function (c) { return c.bo; });
      st.i = sel.every(function (c) { return c.it; });
      st.c = sel.every(function (c) { return c.c === sel[0].c; }) ? sel[0].c : null;
      return st;
    }
    holding(v, a, b).forEach(function (sp) { if (sp.k === 'c') st.c = sp.c; else st[sp.k] = true; });
    return st;
  }
  // the field's value becomes v, through the browser's editing where it can (so that undo takes the step back)
  function putValue(input, v, a, b) {
    var ov = input.value;
    if (v !== ov) {
      var p = 0, q = 0;
      while (p < ov.length && p < v.length && ov.charAt(p) === v.charAt(p)) p++;
      while (q < ov.length - p && q < v.length - p && ov.charAt(ov.length - 1 - q) === v.charAt(v.length - 1 - q)) q++;
      focusEl(input);
      input.setSelectionRange(p, ov.length - q);
      var done = false;
      try { done = doc.execCommand('insertText', false, v.slice(p, v.length - q)); } catch (e) { done = false; }
      if (!done || input.value !== v) {
        input.value = v;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
    focusEl(input);
    input.setSelectionRange(a, b);
  }
  /* The bars of the page: one listener of the document for them all (a click elsewhere closes a colour list, a change of
     the selection updates the buttons). A bar whose field was on the page and has left it (a form closed) is dropped then. */
  var fmtBars = [];
  function liveBars() {
    fmtBars = fmtBars.filter(function (b) {
      var on = doc.documentElement.contains(b.input);
      if (on) b.seen = true;
      return on || !b.seen;
    });
    return fmtBars;
  }
  doc.addEventListener('mousedown', function (e) { liveBars().forEach(function (b) { b.away(e.target); }); });
  doc.addEventListener('selectionchange', function () { liveBars().forEach(function (b) { if (doc.activeElement === b.input) b.sync(); }); });
  function fmtBar(input, label) {
    var say0 = el('p', { class: 'adm-fmtmsg', 'aria-live': 'polite' });
    // (what a tool did, for a screen reader only: the words show it)
    var said = el('span', { class: 'vh', 'aria-live': 'polite' });
    function tool(text, cls, keys) {
      var b = el('button', { type: 'button', class: 'adm-fmtbtn ' + cls, tabindex: '-1', 'aria-keyshortcuts': keys || null }, text);
      // a click keeps the caret and the selection in the field
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      return b;
    }
    var key = MAC ? '⌘' : 'Ctrl+';
    var bB = tool([el('span', { class: 'adm-fmtico b', 'aria-hidden': 'true', text: 'B' }), '太字'], 'is-b', MAC ? 'Meta+B' : 'Control+B');
    var bI = tool([el('span', { class: 'adm-fmtico i', 'aria-hidden': 'true', text: 'I' }), '斜体'], 'is-i', MAC ? 'Meta+I' : 'Control+I');
    bB.setAttribute('title', '太字（' + key + 'B）');
    bI.setAttribute('title', '斜体（' + key + 'I）');
    var swatch = el('span', { class: 'adm-swatch', 'aria-hidden': 'true' });
    var palId = nid('pal');
    var bC = tool([swatch, el('span', { class: 'adm-fmtcw', text: '色' }), el('span', { class: 'adm-fmtcaret', 'aria-hidden': 'true', text: '▾' })], 'is-c');
    bC.setAttribute('aria-expanded', 'false');
    bC.setAttribute('aria-controls', palId);
    var bX = tool('書式を消す', 'is-x');
    var tools = [bB, bI, bC, bX];
    tools[0].setAttribute('tabindex', '0');
    var choices = G.fmt.COLORS.map(function (c) { return { id: c.id, name: c.name }; }).concat([{ id: null, name: '色なし' }]);
    var palBtns = choices.map(function (c) {
      var b = el('button', { type: 'button', class: 'adm-palbtn', 'data-color': c.id || 'none' }, [
        el('span', { class: 'adm-swatch' + (c.id ? ' fmt-sw-' + c.id : ' none'), 'aria-hidden': 'true' }),
        el('span', { class: c.id ? 'fmt-c fmt-' + c.id : null, text: c.name })
      ]);
      b.addEventListener('mousedown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () { closePal(false); act({ k: 'c', c: c.id }); });
      return b;
    });
    // (the list opens above the tools: the words to colour, under them, stay in sight)
    var palTip = el('p', { class: 'adm-paltip', id: nid('pt'), text: '色だけでは伝わらない人もいます。大事なことは太字や言葉でも書いてください。' });
    var pal = el('div', { class: 'adm-fmtpal', id: palId, role: 'group', 'aria-label': '文字の色', 'aria-describedby': palTip.id, hidden: true }, palBtns.concat([palTip]));
    var node = el('div', { class: 'adm-fmtwrap' }, [
      el('div', { class: 'adm-fmtbar', role: 'toolbar', 'aria-label': label + 'の書式', 'aria-controls': input.id }, tools.concat([pal])),
      say0, said
    ]);
    var NAME = { b: '太字', i: '斜体' };
    function act(a) {
      var s0 = input.selectionStart, s1 = input.selectionEnd, r = fmtEdit(input.value, s0, s1, a);
      said.textContent = '';
      if (r.error) { say0.textContent = r.error; focusEl(input); return; }
      putValue(input, r.value, r.start, r.end);
      say0.textContent = r.none ? (a.k === 'clear' ? 'ここには書式はありません。' : 'ここには色はついていません。') : '';
      sync();
      if (r.none) return;
      var st = fmtState(input.value, r.start, r.end);
      said.textContent = a.k === 'clear' ? '書式を消しました。'
        : a.k === 'c' ? (a.c ? colorName(a.c) + 'にしました。' : '色を外しました。')
        : r.made ? NAME[a.k] + 'で入力します。' : r.out ? NAME[a.k] + 'の外に出ました。' : NAME[a.k] + (st[a.k] ? 'にしました。' : 'を外しました。');
    }
    function sync() {
      var st = fmtState(input.value, input.selectionStart || 0, input.selectionEnd || 0);
      bB.setAttribute('aria-pressed', String(st.b));
      bI.setAttribute('aria-pressed', String(st.i));
      swatch.className = 'adm-swatch' + (st.c ? ' fmt-sw-' + st.c : ' none');
      bC.setAttribute('aria-label', '色' + (st.c ? '（いまは' + colorName(st.c) + '）' : '') + 'を選ぶ');
      palBtns.forEach(function (b, i) { b.setAttribute('aria-pressed', String((choices[i].id || null) === (st.c || null))); });
    }
    function openPal() {
      pal.hidden = false;
      bC.setAttribute('aria-expanded', 'true');
      // on the colour in use; with none, on the first colour
      var on = palBtns.filter(function (b) { return b.getAttribute('aria-pressed') === 'true' && b.getAttribute('data-color') !== 'none'; })[0];
      focusEl(on || palBtns[0]);
    }
    function closePal(back) {
      if (pal.hidden) return;
      pal.hidden = true;
      bC.setAttribute('aria-expanded', 'false');
      if (back) focusEl(bC);
    }
    bB.addEventListener('click', function () { act({ k: 'b' }); });
    bI.addEventListener('click', function () { act({ k: 'i' }); });
    bX.addEventListener('click', function () { act({ k: 'clear' }); });
    bC.addEventListener('click', function () { if (pal.hidden) openPal(); else closePal(true); });
    // the bar is one stop of the Tab key; the arrows move along it (a toolbar)
    node.addEventListener('keydown', function (e) {
      var k = e.key;
      if (pal.contains(e.target)) {
        var i = palBtns.indexOf(e.target);
        if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); closePal(true); }
        else if (k === 'ArrowDown' || k === 'ArrowRight') { e.preventDefault(); focusEl(palBtns[(i + 1) % palBtns.length]); }
        else if (k === 'ArrowUp' || k === 'ArrowLeft') { e.preventDefault(); focusEl(palBtns[(i + palBtns.length - 1) % palBtns.length]); }
        else if (k === 'Home') { e.preventDefault(); focusEl(palBtns[0]); }
        else if (k === 'End') { e.preventDefault(); focusEl(palBtns[palBtns.length - 1]); }
        else if (k === 'Tab') closePal(false);
        return;
      }
      var at = tools.indexOf(e.target);
      if (at < 0) return;
      var to = k === 'ArrowRight' ? (at + 1) % tools.length : k === 'ArrowLeft' ? (at + tools.length - 1) % tools.length : k === 'Home' ? 0 : k === 'End' ? tools.length - 1 : -1;
      if (k === 'ArrowDown' && e.target === bC) { e.preventDefault(); openPal(); return; }
      if (k === 'Escape' && !pal.hidden) { e.preventDefault(); closePal(true); return; }
      if (to < 0) return;
      e.preventDefault();
      tools.forEach(function (b, j) { b.setAttribute('tabindex', j === to ? '0' : '-1'); });
      focusEl(tools[to]);
    });
    node.addEventListener('focusin', function (e) {
      var at = tools.indexOf(e.target);
      if (at >= 0) tools.forEach(function (b, j) { b.setAttribute('tabindex', j === at ? '0' : '-1'); });
    });
    // the list closes when the focus or a click goes elsewhere
    node.addEventListener('focusout', function (e) { if (!pal.hidden && !(e.relatedTarget && node.contains(e.relatedTarget))) closePal(false); });
    input.addEventListener('keydown', function (e) {
      if (!(MAC ? e.metaKey : e.ctrlKey) || e.altKey || e.shiftKey || e.isComposing) return;
      var k = String(e.key).toLowerCase();
      if (k === 'b' || k === 'i') { e.preventDefault(); act({ k: k }); }
    });
    ['keyup', 'mouseup', 'select', 'focus', 'selectionchange'].forEach(function (t) { input.addEventListener(t, sync); });
    // what the last tool said goes once the words change
    input.addEventListener('input', function () { say0.textContent = ''; });
    var bar = { node: node, input: input, sync: sync, act: act, away: function (t) { if (!pal.hidden && !node.contains(t)) closePal(false); } };
    fmtBars.push(bar);
    sync();
    return bar;
  }
  // a stored text as a field gives it back: one line (an input drops line breaks) or several, without the outer spaces
  function normLine(s) { return typeof s === 'string' ? s.replace(/[\r\n]/g, '').trim() : ''; }
  function normArea(s) { return typeof s === 'string' ? s.replace(/\r\n?/g, '\n').replace(/^\s+|\s+$/g, '') : ''; }
  // minutes as the form holds them: the number, or what was typed when it is not one
  function minutesKey(f) { var n = f.get(); return isNaN(n) ? '?' + f.input.value : String(n); }
  // a whole number of minutes, with quick choices
  function minutesField(label, lo, hi, quick) {
    var id = nid('m'), hid = nid('h');
    var input = el('input', { id: id, class: 'adm-input adm-num', type: 'text', inputmode: 'numeric', autocomplete: 'off', 'aria-describedby': hid });
    var chips = el('div', { class: 'adm-quick', role: 'group', 'aria-label': label + 'をえらぶ' }, quick.map(function (n) {
      var b = el('button', { type: 'button', class: 'chip', text: n + '分' });
      b.addEventListener('click', function () { input.value = String(n); input.dispatchEvent(new Event('input')); });
      return b;
    }));
    var node = el('div', { class: 'adm-field' }, [
      el('label', { for: id, class: 'adm-label', text: label }),
      el('div', { class: 'adm-numrow' }, [input, el('span', { class: 'adm-unit', text: '分' })]),
      el('p', { id: hid, class: 'adm-hint', text: lo + '〜' + hi + '分（数字で入力するか、下から選んでください）' }),
      chips
    ]);
    return {
      node: node, input: input,
      get: function () {
        var v = input.value;
        if (typeof v.normalize === 'function') v = v.normalize('NFKC');
        v = v.replace(/\s+/g, '');
        return /^\d{1,4}$/.test(v) ? parseInt(v, 10) : NaN;
      },
      set: function (n) { input.value = n ? String(n) : ''; },
      problem: function () {
        var n = this.get();
        return n >= lo && n <= hi ? '' : label + 'は' + lo + '〜' + hi + 'の数字で入力してください。';
      }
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
      focus: function () { var on = inputs.filter(function (r) { return r.checked; })[0] || inputs[0]; focusEl(on); }
    };
  }
  function checkbox(label, hint) {
    var id = nid('c'), hid = hint ? nid('h') : null;
    var box = el('input', { type: 'checkbox', id: id, 'aria-describedby': hid });
    var node = el('div', { class: 'adm-check' }, [el('label', { for: id }, [box, el('span', { text: label })]), hint ? el('p', { id: hid, class: 'adm-hint', text: hint }) : null]);
    return { node: node, input: box };
  }
  // the first field with a problem says so and gets the focus
  function firstProblem(fields, msg) {
    for (var i = 0; i < fields.length; i++) {
      var t = fields[i].problem();
      if (t) { say(msg, t, 'err'); focusEl(fields[i].input); return true; }
    }
    return false;
  }
  function closeBtn(label, fn) {
    var b = el('button', { type: 'button', class: 'adm-x', 'aria-label': label }, icon('x'));
    b.addEventListener('click', fn);
    return b;
  }
  // the project at the top of an editor
  function projectHead(p, onClose) {
    return el('div', { class: 'adm-ed-head ' + G.gclass(p) }, [
      el('span', { class: 'adm-sw', 'aria-hidden': 'true' }),
      el('div', { class: 'adm-ed-name' }, [
        el('h3', { class: 'adm-ed-t', text: pname(p) }),
        el('p', { class: 'adm-ed-w', text: placeText(p) })
      ]),
      onClose ? closeBtn('「' + pname(p) + '」の編集を閉じる', onClose) : null
    ]);
  }
  // A list drawn again keeps the focus on the same control of the same row; when that row is gone, on the next one,
  // else on the section's heading.
  function redraw(box, build, fallback) {
    var act = doc.activeElement, key = null, what = null, rows, i;
    if (act && box.contains(act)) {
      var row = act.closest ? act.closest('[data-key]') : null;
      key = row ? row.getAttribute('data-key') : null;
      what = act.getAttribute('data-act');
      rows = $$('[data-key]', box).map(function (r) { return r.getAttribute('data-key'); });
      i = rows.indexOf(key);
    }
    clear(box);
    build(box);
    if (key === null) return;
    var target = box.querySelector('[data-key="' + key + '"] [data-act="' + what + '"]') || box.querySelector('[data-key="' + key + '"] [data-act]');
    if (!target) {
      var all = $$('[data-key]', box), next = all[Math.min(i, all.length - 1)];
      target = next ? next.querySelector('[data-act]') : null;
    }
    focusEl(target || fallback);
  }
  // keeps an open form in step with the store: before the admin has changed anything, a change made elsewhere is shown
  // at once; after that, a note says so and offers the stored version.
  // values(): the form's contents as a string; valuesOf(data): the same string for a stored document (null: none), so
  // that what the store shows can be told apart from what the form holds. The store shows this page's own write at once,
  // before it is confirmed (and takes it back if it is refused): neither is a change made elsewhere.
  function tracker(fill, values, note, valuesOf) {
    var base = '', expect = null;
    function quiet() { note.hidden = true; clear(note); }
    var t = {
      values: values, valuesOf: valuesOf,
      load: function (data) { fill(data); base = values(); expect = null; quiet(); },
      dirty: function () { return values() !== base; },
      // a write of these values (valuesOf(null): a removal) is on its way
      expecting: function (v) { expect = v; },
      // the write went through: what was sent is what is stored (anything typed since is still a change)
      saved: function (v) { base = v === undefined ? values() : v; expect = null; quiet(); },
      failed: function () { expect = null; },
      // the document is gone from the store (another admin deleted it): the form keeps what it shows and says so
      gone: function (text) {
        clear(note);
        note.appendChild(el('span', { text: text }));
        note.hidden = false;
      },
      changed: function (data, at) {
        var theirs = valuesOf(data);
        // this page's own write on its way, or the stored version again (a refused write taken back)
        if ((expect !== null && theirs === expect) || theirs === base) { if (theirs === base) quiet(); return; }
        // stored elsewhere exactly as typed here: nothing left to save
        if (theirs === values()) { base = theirs; quiet(); return; }
        if (!t.dirty()) { t.load(data); return; }
        clear(note);
        var b = el('button', { type: 'button', class: 'link-btn', text: '保存されている内容を表示する' });
        b.addEventListener('click', function () {
          t.load(data);
          // the button sat in the note that load() has just emptied: the note says what was done and takes the focus, so
          // that the keyboard goes on from here and not from the top of the page
          var done = el('span', { tabindex: '-1', text: '保存されている内容を表示しました。' });
          note.appendChild(done);
          note.hidden = false;
          focusEl(done);
        });
        append(note, [el('span', { text: 'ほかの端末で、この内容が変更されました' + (at ? '（' + L.timeText(at) + '）' : '') + '。このまま保存すると、入力中の内容で上書きします。' }), b]);
        note.hidden = false;
      }
    };
    return t;
  }
  function noteBox() { return el('p', { class: 'adm-note', role: 'status', hidden: true }); }

  /* ---------------------------------------------------------------- a project picked by typing */
  function finder(o) {
    var qid = nid('q'), cid = nid('cnt');
    var input = el('input', { id: qid, type: 'search', class: 'adm-q', autocomplete: 'off', enterkeyhint: 'search', placeholder: '企画名・団体・教室など', 'aria-describedby': cid });
    var count = el('p', { id: cid, class: 'adm-hint', 'aria-live': 'polite' });
    var list = el('ul', { class: 'adm-hits' });
    var hits = [], tmr = 0;
    var node = el('div', { class: 'adm-finder' }, [
      el('label', { for: qid, class: 'adm-label', text: o.label }),
      el('div', { class: 'search adm-search' }, [ic('search'), input]),
      count, list
    ]);
    function draw() {
      clear(list);
      hits = findProjects(input.value);
      if (!tokens(input.value).length) { count.textContent = o.hint || ''; return; }
      count.textContent = hits.length ? hits.length + '件見つかりました' + (hits.length > 8 ? '（上位8件）' : '') : full() ? '見つかりませんでした' : '担当する企画の中に見つかりませんでした';
      hits.slice(0, 8).forEach(function (p) {
        var b = el('button', { type: 'button', class: 'adm-hit ' + G.gclass(p) }, [
          el('span', { class: 'adm-sw', 'aria-hidden': 'true' }),
          el('span', { class: 'adm-hit-t', text: pname(p) }),
          el('span', { class: 'adm-hit-w', text: placeText(p) + (o.mark ? o.mark(p) : '') })
        ]);
        b.addEventListener('click', function () { o.pick(p, b); });
        list.appendChild(el('li', null, b));
      });
    }
    input.addEventListener('input', function () { window.clearTimeout(tmr); tmr = window.setTimeout(draw, 120); });
    input.addEventListener('keydown', function (e) {
      // Enter takes the first project found
      if (e.key === 'Enter') { e.preventDefault(); window.clearTimeout(tmr); draw(); if (hits[0]) o.pick(hits[0], null); }
    });
    if (o.hint) count.textContent = o.hint;
    return { node: node, input: input, reset: function () { input.value = ''; draw(); }, draw: draw };
  }

  /* ---------------------------------------------------------------- every project under a search */
  // The lists of 企画の状況, 掲載内容の修正 and 企画の画像 where a project is chosen: every project under the search field
  // from the start, narrowed as the admin types (the guide's own rule for the words: findProjects), with the visitor list's
  // filters (the kinds of F.groups by their short names, the places of GUIDE.listAreas, tested on where a project is now: a
  // rain programme moves some), the page's own filter (すべて | 設定中 | the others), and on 企画の状況 the order. A project
  // found in its title or organisation comes first, as in the list of projects. An item is a button that opens the page's
  // editor of its project: on a PC beside the list, on a phone under it. On a phone the list starts with its first items
  // (「すべて表示」 shows the rest); the search and the filters always look at every project.
  // The same list stands in both tabs of these pages, each with its own search and filters: under 状況を設定 (修正する,
  // 画像を設定) an item is one button (the kind's mark, the name, the place, the setting at its end); under プレビュー
  // (its first tab) an item is the visitor's own card of the list of projects (o.card); before it, an item was a row as the list of the settings had it (the setting's tag, the name, the place, its note and
  // the time of its update, and 変更; 通常, 修正なし or 画像なし and 設定 or 修正 for the others), ordered by the
  // setting (状況順 | 設定順) from the start.
  // o: label (of the search field), name (of the list), flt ([[key, words]] for all / set / none), has(p), order (the
  // words of the choice that puts the projects with a setting first (newer(a, b) among them), beside パンフレット順; none:
  // no choice, the pamphlet's order), lead(p) (the node at the start of an item; the kind's mark when none), and either
  // more(p) (a line under the place, or null) and end(p) (the nodes at its end) for a button, or row(p) ({ tag, title,
  // note, when, act, aria }) for a row; none (the words when no project has a setting), pick(pid, src)
  var AREAS = G.listAreas || [];
  function kindName(gr) { return G.kindName ? inJa(function () { return G.kindName(gr); }) : gr.name; }
  function areaById(id) { for (var i = 0; i < AREAS.length; i++) if (AREAS[i].id === id) return AREAS[i]; return null; }
  function whereNow(p) { return G.placeById[L.placeOf(p) || p.place] || null; }
  function hayNow(p) { return L.placeOf(p) ? G.hayPlus(p._hay, [placeText(p)]) : p._hay; }
  // (企画責任者: only their own projects in the lists and their counts; everyone else: all projects)
  function myProjects() { return F.projects.filter(function (p) { return mine(p.id); }); }
  // where a project is now (a rain programme's place, and the place in fine weather under it)
  function whereNodes(p, cls) {
    var pl = whereNow(p), moved = !!L.placeOf(p);
    return [el('span', { class: cls, text: where(pl) }),
      moved ? el('span', { class: 'adm-hit-was' }, [el('span', { class: 'tag lv-rain', text: '雨天会場' }), el('span', { text: '晴天時は ' + where(G.placeById[p.place]) })]) : null];
  }
  function projectList(o) {
    var qid = nid('q'), cid = nid('cnt'), lid = nid('hits'), fid = nid('fl'), kid = nid('kd'), aid = nid('ar'), oid = nid('or');
    var input = el('input', { id: qid, type: 'search', class: 'adm-q', autocomplete: 'off', enterkeyhint: 'search', placeholder: '企画名・団体・場所', 'aria-describedby': cid, 'aria-controls': lid });
    var count = el('p', { id: cid, class: 'adm-ccount', 'aria-live': 'polite' });
    // (a preview: the visitor's own cards of the list of projects, in the visitor's own box of cards)
    var did = nid('pvd');
    var list = o.card ? el('div', { class: 'cards adm-pcards', id: lid, role: 'list', 'aria-label': o.name })
      : el('ul', { class: 'adm-hits adm-plist-l' + (o.row ? ' adm-plist-r' : ''), id: lid, 'aria-label': o.name });
    var cardNote = o.card ? el('p', { id: did, class: 'vh', text: '選ぶと、この企画の' + o.card + 'が開きます。' }) : null;
    // (an item that leaves the list by a change made elsewhere while it has the focus: said here)
    var gone = el('p', { class: 'adm-hint adm-cgone', role: 'status' });
    var clr = el('button', { type: 'button', class: 'link-btn adm-cclear', text: '条件をクリア', hidden: true });
    var PHONE_N = 8, more = false;
    var moreBtn = el('button', { type: 'button', class: 'btn adm-cmore-b', 'aria-controls': lid });
    var moreRow = el('p', { class: 'adm-cmore', hidden: true }, moreBtn);
    var flt = 'all', kind = '', area = '', order = o.order ? 'state' : 'book', tmr = 0, keep = null, sel = null, shown = [];
    var fBtns = o.flt.map(function (f) {
      var b = el('button', { type: 'button', class: 'adm-fbtn', 'aria-pressed': f[0] === flt ? 'true' : 'false', 'data-f': f[0] }, [el('span', { text: f[1] }), el('span', { class: 'adm-fn' })]);
      b.addEventListener('click', function () { flt = f[0]; refresh(); });
      return b;
    });
    // (named by aria-label: the first choice says what the list is, すべての種類, すべての場所; the order its own words)
    function select(id, label, opts, onPick) {
      var sl = el('select', { id: id, class: 'adm-input adm-csel', 'aria-label': label }, opts.map(function (x) { return el('option', { value: x[0], text: x[1] }); }));
      sl.addEventListener('change', function () { onPick(sl.value); refresh(); });
      return sl;
    }
    var kSel = select(kid, '種類', [['', 'すべての種類']].concat(F.groups.map(function (gr) { return [gr.id, kindName(gr)]; })), function (v) { kind = v; });
    var aSel = select(aid, '場所', [['', 'すべての場所']].concat(AREAS.map(function (a) { return [a.id, a.label]; })), function (v) { area = v; });
    var oSel = o.order ? select(oid, '並び順', [['state', o.order], ['book', 'パンフレット順']], function (v) { order = v; }) : null;
    var tools = el('div', { class: 'adm-ptools' }, [
      el('div', { class: 'adm-pfind' }, [
        // (on a preview the heading and its line are not shown: the label stays for screen readers)
        el('label', { for: qid, class: o.card ? 'vh' : 'adm-label', text: o.label }),
        el('div', { class: 'search adm-search' }, [ic('search'), input])
      ]),
      el('div', { class: 'adm-pflt' }, [
        el('span', { id: fid, class: 'vh', text: '表示する企画' }),
        el('div', { class: 'adm-fbtns', role: 'group', 'aria-labelledby': fid }, fBtns)
      ]),
      el('div', { class: 'adm-psels' }, [kSel, aSel]),
      el('div', { class: 'adm-cbar' }, [count, clr, oSel, gone])
    ]);
    var node = el('div', { class: 'adm-finder adm-plist' + (o.card ? ' adm-preview' : '') }, [tools, cardNote, list, moreRow]);

    input.addEventListener('input', function () { window.clearTimeout(tmr); tmr = window.setTimeout(refresh, 120); });
    input.addEventListener('keydown', function (e) {
      // Enter takes the first project found (with words typed)
      if (e.key !== 'Enter') return;
      e.preventDefault();
      window.clearTimeout(tmr);
      refresh();
      var first = shown[0];
      if (first && tokens(input.value).length) o.pick(first.id, 'search');
    });
    clr.addEventListener('click', function () { clearAll(); });
    moreBtn.addEventListener('click', function () {
      more = !more;
      var n0 = list.querySelectorAll('[data-key]').length;
      refresh();
      // shown: the focus to the first item that was not there; fewer: it stays on the button
      var next = more ? list.querySelectorAll('[data-key] [data-act]')[n0] : null;
      if (next) focusEl(next); else focusEl(moreBtn);
    });
    if (pcQuery) { var onW = function () { refresh(); }; if (pcQuery.addEventListener) pcQuery.addEventListener('change', onW); else if (pcQuery.addListener) pcQuery.addListener(onW); }
    function clearAll() {
      input.value = ''; flt = 'all'; kind = ''; area = ''; kSel.value = ''; aSel.value = '';
      refresh();
      focusEl(input);
    }
    function matches(p, toks) {
      if (kind && p.group !== kind) return false;
      if (area) { var a = areaById(area), pl = whereNow(p); if (!a || !pl || !a.test(pl.bldg || '')) return false; }
      return !toks.length || hasAll(hayNow(p), toks);
    }
    // the places without a project now (a rain programme moved them) say so in the list of places (counted over all the
    // projects: a 企画責任者's place without one of their own is not empty for the rain)
    function syncAreas() {
      [].slice.call(aSel.options).forEach(function (op) {
        var a = areaById(op.value);
        if (!a) return;
        var n = F.projects.filter(function (p) { var pl = whereNow(p); return !!pl && a.test(pl.bldg || ''); }).length;
        var t = n ? a.label : a.label + '（雨天のため、いまは企画なし）';
        if (op.textContent !== t) op.textContent = t;
      });
    }
    function build(box) {
      var toks = tokens(input.value);
      var base = myProjects().filter(function (p) { return matches(p, toks); });
      var n = { all: base.length, set: 0, none: 0 };
      base.forEach(function (p) { n[o.has(p) ? 'set' : 'none'] += 1; });
      fBtns.forEach(function (b) {
        var f = b.getAttribute('data-f');
        b.setAttribute('aria-pressed', f === flt ? 'true' : 'false');
        b.lastChild.textContent = String(n[f]);
      });
      var ps = base.filter(function (p) { return flt === 'all' || (flt === 'set') === o.has(p); });
      ps.sort(function (a, b) {
        var r = toks.length ? (hasAll(a._head, toks) ? 0 : 1) - (hasAll(b._head, toks) ? 0 : 1) : 0;
        if (!r && o.order && order === 'state') {
          var ha = o.has(a), hb = o.has(b);
          r = ha !== hb ? (ha ? -1 : 1) : ha ? o.newer(a, b) : 0;
        }
        return r || F.projects.indexOf(a) - F.projects.indexOf(b);
      });
      shown = ps;
      syncAreas();
      var lim = ps.length;
      if (!isWide() && !more && ps.length > PHONE_N + 2) {
        lim = PHONE_N;
        // (the item that has the focus, or that the editor was opened from, stays in the list)
        var ki = -1;
        ps.forEach(function (p, i) { if (p.id === keep) ki = i; });
        if (ki >= lim) lim = ki + 1;
      }
      var all = ps.length === myProjects().length;
      var t = all ? '全' + ps.length + '件' : ps.length + '件を表示（全' + myProjects().length + '件）';
      if (lim < ps.length) t = (all ? '全' + ps.length + '件' : ps.length + '件（全' + myProjects().length + '件）') + 'のうち' + lim + '件を表示';
      if (count.textContent !== t) count.textContent = t;
      clr.hidden = !(input.value || flt !== 'all' || kind || area);
      moreRow.hidden = !(lim < ps.length || (more && !isWide() && ps.length > PHONE_N + 2));
      var mt = lim < ps.length ? 'すべて表示（あと' + (ps.length - lim) + '件）' : 'はじめの' + PHONE_N + '件だけ表示';
      if (moreBtn.textContent !== mt) moreBtn.textContent = mt;
      if (!ps.length) {
        var none = o.none && flt === 'set' && !n.set && !toks.length && !kind && !area;
        box.appendChild(el(o.card ? 'p' : 'li', { class: 'adm-empty', text: none ? o.none : '条件に合う企画はありません。' }));
        return;
      }
      ps.slice(0, lim).forEach(function (p) { box.appendChild(o.card ? card(p) : o.row ? row(p) : item(p)); });
    }
    // a row of the tab 設定中: what is set (or not), the name, where it is, the note and the time; its button opens the
    // editor, and so does a click on the rest of the row (the button is the way of the keyboard)
    function row(p) {
      var r = o.row(p);
      var b = el('button', { type: 'button', class: 'btn adm-small', 'data-act': 'edit', 'aria-label': r.aria, 'aria-current': sel === p.id ? 'true' : null }, r.act);
      b.addEventListener('click', function () { o.pick(p.id, 'hit'); });
      var li = el('li', { class: 'adm-row adm-prow' + (o.lead ? ' lead' : '') + (o.has(p) ? ' on' : '') + (sel === p.id ? ' cur' : ''), 'data-key': p.id }, [
        o.lead ? o.lead(p) : null,
        el('div', { class: 'adm-row-main' }, [
          r.tag,
          el('b', { class: 'adm-row-t', text: r.title }),
          r.when ? el('span', { class: 'lv-when adm-at', text: r.when }) : null,
          el('span', { class: 'adm-row-w' }, whereNodes(p, 'adm-row-pl')),
          r.note ? el('span', { class: 'adm-row-x', text: r.note }) : null
        ]),
        b
      ]);
      li.addEventListener('click', function (e) { if (!(e.target.closest && e.target.closest('button, a, input, select'))) b.click(); });
      return li;
    }
    // a card of the preview: the very card of the visitor's list (G.projectCard, with what live.js adds to it: the state,
    // the corrected title, the image, the place of the rain programme), whose own button opens the page's editor instead
    // of the project's sheet; its star and its foot are a picture only here (out of reach, not read out, not pressed),
    // so the preview never changes this browser's favourites or visited projects
    function card(p) {
      // (in Japanese whatever the visitors' language, as the rest of the admin view)
      var c = inJa(function () { return G.projectCard(p, { onOpen: function () { o.pick(p.id, 'hit'); } }); });
      c.setAttribute('data-key', p.id);
      c.setAttribute('role', 'listitem');
      if (sel === p.id) c.classList.add('cur');
      var mb = c.querySelector('.card-main');
      if (mb) {
        mb.setAttribute('data-act', 'pick');
        mb.removeAttribute('aria-haspopup');
        mb.setAttribute('aria-describedby', did);
        if (sel === p.id) mb.setAttribute('aria-current', 'true');
      }
      [].slice.call(c.children).forEach(function (b) {
        if (!b.classList.contains('star') && !b.classList.contains('cvisit')) return;
        b.setAttribute('tabindex', '-1');
        b.setAttribute('aria-hidden', 'true');
        b.setAttribute('inert', '');
      });
      return c;
    }
    function item(p) {
      var x = o.more ? o.more(p) : null;
      var b = el('button', { type: 'button', class: 'adm-hit ' + G.gclass(p), 'data-act': 'pick', 'aria-current': sel === p.id ? 'true' : null }, [
        o.lead ? o.lead(p) : el('span', { class: 'adm-sw', 'aria-hidden': 'true' }),
        el('span', { class: 'adm-hit-m' }, [el('span', { class: 'adm-hit-t', text: pname(p) })].concat(whereNodes(p, 'adm-hit-w'), [x])),
        el('span', { class: 'adm-hit-e' }, o.end(p))
      ]);
      b.addEventListener('click', function () { o.pick(p.id, 'hit'); });
      return el('li', { class: 'adm-pitem' + (o.has(p) ? ' on' : ''), 'data-key': p.id }, b);
    }
    // drawn again, the focus stays on its item (redraw); when its item has left the list (a change made elsewhere), the
    // pressed filter takes it and a line says why
    function repaint(pin, live) {
      var a = doc.activeElement, li = a && list.contains(a) && a.closest ? a.closest('[data-key]') : null;
      var had = li ? li.getAttribute('data-key') : null;
      keep = pin || had;
      if (!live) gone.textContent = '';
      var fb = null;
      fBtns.forEach(function (b) { if (b.getAttribute('aria-pressed') === 'true') fb = b; });
      redraw(list, build, fb || input);
      keep = null;
      if (had && live && !list.querySelector('[data-key="' + had + '"]')) {
        var gp = G.projById[had];
        gone.textContent = '「' + (gp ? pname(gp) : had) + '」は、ほかの端末での変更で、いまの条件に合わなくなりました。';
      }
    }
    function refresh() { repaint(null, false); }
    return {
      node: node, input: input, list: list,
      draw: function (live) { repaint(null, !!live); },
      // the project whose editor is open: marked in the list (aria-current)
      select: function (pid) {
        sel = pid;
        $$('[data-key]', list).forEach(function (li) {
          var on = li.getAttribute('data-key') === pid, b = li.querySelector('[data-act]');
          if (o.row || o.card) li.classList.toggle('cur', on);
          if (!b) return;
          if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
        });
      },
      // an item, drawn into the list if needed (a phone's short list): its button, or null when it is not in the list
      item: function (pid) { repaint(pid, false); return list.querySelector('[data-key="' + pid + '"] [data-act]'); }
    };
  }
  // A project chosen in one of the two lists of a page (both tabs have one: lists, [{ key: the part's key, pl, node: the
  // part, hint }]), from an item ('hit') or by Enter in its search ('search'): the page's one editor moves to that tab,
  // beside its list on a PC and under it on a phone, and opens there (another project's editor with something typed and
  // not saved asks first: leave()); closing it goes back to the item or the search it was opened from.
  function chooser(s, lists, edBox, o) {
    var from = null, at = lists[lists.length - 1];
    function listOf(key) { for (var i = 0; i < lists.length; i++) if (lists[i].key === key) return lists[i]; return lists[lists.length - 1]; }
    // (the project of the open editor is marked in the list beside it, the one of the tab the editor is in)
    function selectAll(pid) { lists.forEach(function (x) { x.pl.select(x === at ? pid : null); }); }
    // (the editor goes to the tab of the list it was chosen from: before its hint, which it replaces while it is open)
    function moveTo(x) {
      at = x;
      if (edBox.parentNode !== x.node || edBox.nextSibling !== x.hint) x.node.insertBefore(edBox, x.hint);
    }
    function openFrom(pid, src, key) {
      var x = listOf(key), c = o.cur();
      var top = view.scrollTop;
      function go() {
        from = { src: src, x: x, top: src === 'hit' ? top : null };
        moveTo(x);
        showSub(s, x.key);
      }
      // its own editor, open already, keeps what is typed (moved, if it was opened from the other tab)
      if (c && c.pid === pid) {
        go();
        selectAll(pid);
        c.focus();
        reveal(edBox, doc.activeElement);
        return;
      }
      o.leave().then(function (ok) {
        if (!ok) return;
        go();
        selectAll(pid);
        o.open(pid);
      });
    }
    function nearest(b) {
      var r = b.getBoundingClientRect(), v = view.getBoundingClientRect();
      if ((r.top < v.top || r.bottom > v.bottom) && b.scrollIntoView) b.scrollIntoView({ block: 'nearest' });
    }
    // the editor has closed: back to the item or the search it was opened from
    function back(pid) {
      var f = from || { src: 'search', x: at, top: null };
      from = null;
      selectAll(null);
      if (f.src === 'hit') {
        var b = f.x.pl.item(pid);
        // (the list scrolled back to where it was when the item was pressed; the item then brought into view if it moved)
        if (f.top !== null) view.scrollTop = f.top;
        if (b) { focusEl(b); nearest(b); } else focusEl(f.x.pl.input);
        return;
      }
      focusEl(f.x.pl.input);
    }
    // opened by the view itself (a 企画責任者 with one project: from the start), in the tab the editor is in, marked there
    function openNow(pid, quiet) {
      // (the editor in its place first: with one list it is not in the page until a project is chosen)
      moveTo(at);
      o.open(pid, quiet);
      var c = o.cur();
      if (c && c.pid === pid) selectAll(pid);
    }
    return { open: openFrom, openNow: openNow, back: back, at: function () { return at.key; } };
  }
  // the two tabs of a page with a list of every project: プレビュー (the visitor's cards, ordered by the setting) | 状況を設定 (the
  // buttons): each part has its list, the place of the editor and the hint that holds that place on a PC
  function pickParts(s, labels, lists, edBox, hint) {
    var out = [];
    lists.forEach(function (x, i) {
      x.key = i ? 'set' : 'list';
      x.hint = pickHint(hint);
      x.node = part(s, x.key, labels[i], [x.pl.node].concat(i ? [edBox] : [], [x.hint]));
      x.node.classList.add('adm-pick');
      out.push(x.node);
    });
    return out;
  }

  /* ---------------------------------------------------------------- the confirmation dialog */
  // A small dialog in the page (the platform's frame allows no alert or confirm). It is modal (showModal: the rest of the
  // page is out of reach), the focus goes to its least harmful button and back to the control that opened it; Escape,
  // the button やめる and a tap beside it cancel. Resolves true or false.
  var asking = null;
  function ask(o) {
    if (asking) return Promise.resolve(false);
    return new Promise(function (resolve) {
      var opener = doc.activeElement, tid = nid('dt'), did = nid('dd'), done = false;
      var no = el('button', { type: 'button', class: 'btn', text: o.no || 'やめる' });
      var yes = el('button', { type: 'button', class: 'btn ' + (o.danger ? 'adm-danger' : 'primary'), text: o.yes });
      var d = el('dialog', { class: 'adm-dlg', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': tid, 'aria-describedby': o.text ? did : null },
        el('div', { class: 'adm-dlg-in' }, [
          o.titleNodes ? el('h2', { id: tid, class: 'adm-dlg-t' }, o.titleNodes) : el('h2', { id: tid, class: 'adm-dlg-t', text: o.title }),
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
        var back = opener && doc.contains(opener) ? opener : o.back;
        focusEl(back);
        resolve(v);
      }
      no.addEventListener('click', function () { finish(false); });
      yes.addEventListener('click', function () { finish(true); });
      d.addEventListener('cancel', function (e) { e.preventDefault(); finish(false); });
      d.addEventListener('close', function () { finish(false); });
      // a tap on the dimmed page around it (the dialog itself, outside its inner box)
      d.addEventListener('click', function (e) { if (e.target === d) finish(false); });
      d.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); return; }
        if (e.key === 'Tab') {
          // the focus stays on the two buttons (also where showModal is missing)
          e.preventDefault();
          focusEl(doc.activeElement === no ? yes : no);
        }
      });
      root.appendChild(d);
      if (typeof d.showModal === 'function') {
        try { d.showModal(); } catch (e) { d.setAttribute('open', ''); }
      } else {
        // an older browser: the dialog stands over a dimmed page of its own making
        scrim = el('div', { class: 'adm-scrim' });
        scrim.addEventListener('click', function () { finish(false); });
        root.appendChild(scrim);
        d.setAttribute('open', '');
        d.classList.add('fallback');
      }
      focusEl(no);
    });
  }

  /* ---------------------------------------------------------------- the bar at the top: the store and the last save */
  function syncBar() {
    if (!bar) return;
    var h = L.health(), t, cls;
    if (access === 'stopped' || h === 'stopped' || !L.available()) { t = '接続できません'; cls = 'off'; }
    else if (L.readOnly()) { t = '保存する権限がありません'; cls = 'warn'; }
    else if (h === 'loading') { t = '読み込んでいます…'; cls = 'wait'; }
    else if (h === 'slow' || h === 'stale') { t = '最新の情報を確認できていません'; cls = 'warn'; }
    else { t = '最新の情報を表示しています'; cls = 'ok'; }
    bar.className = 'adm-bar ' + cls;
    bar.querySelector('.adm-bar-t').textContent = t;
    bar.querySelector('.adm-bar-s').textContent = pending ? '保存しています…' : lastSave ? (lastSave.ok ? '保存しました ' : '保存できませんでした ') + hm(lastSave.at) : '';
    syncHead();
    // its words can take a second line
    if (main && !main.hidden) stickH();
  }

  /* ================================================================ 企画の状況 */
  function statusSection() {
    var s = section('status', '企画の状況', '');
    // two tabs, each with every project under its search: プレビュー (the visitor's cards: the projects that show a state first, newest first,
    // each with its tag, note, time and 変更; the others 通常 and 設定) | 状況を設定 (buttons); the editor beside the list
    var edBox = el('div', { class: 'adm-editor adm-side', hidden: true });
    function has(p) { return !!L.status(p.id); }
    function newer(a, b) { return (Date.parse(L.status(b.id).at) || 0) - (Date.parse(L.status(a.id).at) || 0); }
    var FLT = [['all', 'すべて'], ['set', '設定中'], ['none', '通常']];
    var plA = projectList({
      label: 'プレビューをしぼりこむ', name: 'プレビュー（企画一覧での表示）', order: '状況順', flt: FLT, has: has, newer: newer,
      none: 'いまはありません。すべての企画が通常の表示です。',
      card: '状況の設定',
      pick: function (pid, src) { flow.open(pid, src, 'list'); }
    });
    var pl = projectList({
      label: '企画をさがして状況を設定', name: 'すべての企画', order: '状況順', flt: FLT, has: has, newer: newer,
      more: function (p) { var st = L.status(p.id); return st && st.note ? el('span', { class: 'adm-hit-n', text: G.fmt.plain(st.note) }) : null; },
      // the state as the guide's tag (read as いま「混雑」), and its time; 通常 without one
      end: function (p) {
        var st = L.status(p.id);
        if (!st) return [el('span', { class: 'adm-hit-0', text: '通常' })];
        return [el('span', { class: 'adm-hit-st' }, [el('span', { class: 'vh', text: 'いま「' }), el('span', { class: 'tag lv-st lv-' + st.state, text: st.short }), el('span', { class: 'vh', text: '」' })]),
          el('span', { class: 'lv-when', text: L.timeText(st.at) })];
      },
      pick: function (pid, src) { flow.open(pid, src, 'set'); }
    });
    var lists = [{ pl: plA }];  // (プレビュー only: the 設定 list was removed at the user's request)
    append(s.node, pickParts(s, ['プレビュー', '状況を設定'], lists, edBox, '左の一覧から企画を選ぶと、ここで状況を設定できます。'));
    var cur = null;
    var flow = chooser(s, lists, edBox, { cur: function () { return cur; }, leave: leave, open: open });

    // a state chosen and not saved is not dropped without asking when another project is opened
    function leave() {
      if (!cur || !cur.tr.dirty()) return Promise.resolve(true);
      return ask({ title: '選んだ状況を破棄しますか？', text: '「' + pname(G.projById[cur.pid]) + '」の状況は、まだ保存していません。ほかの企画を開くと、選んだ内容は失われます。', yes: '破棄する', danger: true });
    }

    function open(pid, quiet) {
      var p = G.projById[pid];
      if (!p || !mine(pid)) return;
      showSub(s, flow.at());
      clear(edBox);
      edBox.hidden = false;
      var msg = msgBox(), note = noteBox();
      var current = el('p', { class: 'adm-current' });
      var prev = el('div', { class: 'adm-prev', 'aria-hidden': 'true' });
      var rg = radios('状況', L.STATES.map(function (x) { return { value: x.id, label: x.id === 'wait' ? '待ち時間（分を入力）' : x.label }; }), sync);
      var wait = minutesField('待ち時間', 1, LIM.waitMax, [10, 20, 30, 45, 60]);
      var memo = textField({ label: '補足（任意）', max: LIM.statusNote, hint: '例: 最後尾は廊下の端です。', fmt: true, onInput: sync });
      wait.input.addEventListener('input', sync);
      wait.node.classList.add('adm-wait');
      memo.node.classList.add('adm-memo');
      var save = actBtn('保存', 'primary', doSave);
      var reset = actBtn('通常に戻す', '', doReset);
      save.setAttribute('data-act', 'save');
      append(edBox, [projectHead(p, close), current, note, rg.node, wait.node, memo.node,
        el('div', { class: 'adm-prevbox' }, [el('p', { class: 'adm-hint', text: '訪問者に見える表示' }), prev]),
        el('div', { class: 'btn-row' }, [save, reset]), msg]);
      var tr = tracker(function (st) {
        rg.set(st ? st.state : '');
        wait.set(st && st.state === 'wait' ? st.wait : '');
        memo.set(st ? st.note : '');
        sync();
      }, function () { return JSON.stringify([rg.get(), rg.get() === 'wait' ? minutesKey(wait) : '', memo.get()]); }, note, function (st) {
        return JSON.stringify([st ? st.state : '', st && st.state === 'wait' ? String(st.wait) : '', st ? normLine(st.note) : '']);
      });
      cur = { pid: pid, tr: tr, show: showCurrent, focus: function () { rg.focus(); } };
      function showCurrent() {
        var st = L.status(pid);
        current.textContent = st ? 'いまの表示: ' + st.label + (st.note ? '（' + G.fmt.plain(st.note) + '）' : '') + '　' + L.timeText(st.at) + ' 更新' : 'いまの表示: 通常（何も表示していません）';
        reset.hidden = !st;
      }
      function sync() {
        var v = rg.get();
        wait.node.hidden = v !== 'wait';
        clear(prev);
        if (!v) { prev.appendChild(el('span', { class: 'adm-hint', text: '状況を選ぶと、ここに表示されます。' })); return; }
        var n = wait.get();
        var shortW = stateWord(v, n > 0 ? n : '–', true), longW = stateWord(v, n > 0 ? n : '–', false);
        // (the tag of the cards, and the line of the project's sheet as visitors read it: on the colour of the state,
        // the note with its formatting, GUIDE.fmt; live.js decorateBlock)
        var nt = memo.get();
        append(prev, [el('span', { class: 'tag lv-st lv-' + v, text: shortW }),
          el('span', { class: 'lv lv-line lv-status lv-' + v + ' adm-prev-line' }, [el('b', { text: longW }), nt ? el('span', { class: 'lv-note' }, G.fmt.nodes(nt)) : null])]);
        if (doc.activeElement === memo.input) keepInSight(prev, memo.input);
      }
      function doSave(b) {
        var v = rg.get();
        if (!v) { say(msg, '状況を選んでください。', 'err'); rg.focus(); return; }
        if (firstProblem(v === 'wait' ? [wait, memo] : [memo], msg)) return;
        var body = { state: v, note: memo.get() };
        if (v === 'wait') body.wait = wait.get();
        var sent = tr.values();
        tr.expecting(sent);
        run(b, msg, function () { return L.write.status(pid, body); }, { done: '保存しました。' + shown('訪問者の画面に表示しています。') }).then(function (r) { if (r) tr.saved(sent); else tr.failed(); });
      }
      function doReset(b) {
        ask({ title: '通常の表示に戻しますか？', text: '「' + pname(p) + '」の状況の表示を消して、通常の表示に戻します。', yes: '通常に戻す', danger: true, back: save }).then(function (yes) {
          if (!yes) return;
          tr.expecting(tr.valuesOf(null));
          run(b, msg, function () { return L.remove.status(pid); }, { busy: '通常に戻しています…', done: '通常の表示に戻しました。', same: '通常の表示です。' }).then(function (r) {
            if (r) { tr.load(null); focusEl(save); } else tr.failed();
          });
        });
      }
      // (back to the row, the item or the search it was opened from)
      function close() { edBox.hidden = true; clear(edBox); cur = null; flow.back(pid); }
      tr.load(L.status(pid));
      showCurrent();
      syncActs();
      if (quiet) return;
      rg.focus();
      reveal(edBox, doc.activeElement);
    }

    s.draw = function (ev) {
      // (settings: a rain programme moves some projects; edits: a corrected title)
      if (ev && ev.type !== 'status' && ev.type !== 'health' && ev.type !== 'edits' && ev.type !== 'settings') return;
      plA.draw(!!ev);
      pl.draw(!!ev);
      if (cur) {
        cur.show();
        if (ev && ev.type === 'status' && ev.ids.indexOf(cur.pid) >= 0) { var st = L.status(cur.pid); cur.tr.changed(st, st ? st.at : null); }
      }
    };
    s.openFor = flow.openNow;
    return s;
  }

  /* ================================================================ ステージ */
  function stageSection() {
    var s = section('stage', 'ステージ', '');
    var dayOrder = F.meta.days.map(function (d) { return d.id; });
    var perfs = L.performances().filter(function (pf) { return mine(pf.pid); }).sort(function (a, b) {
      return dayOrder.indexOf(a.day) - dayOrder.indexOf(b.day) || G.toMin(a.start) - G.toMin(b.start) || (a.place < b.place ? -1 : 1);
    });
    var rows = {};
    s.empty = !perfs.length;
    dayOrder.forEach(function (day) {
      // (a 企画責任者 sees the days of their own performances only)
      if (!perfs.some(function (pf) { return pf.day === day; })) return;
      var list = el('ul', { class: 'adm-rows adm-perfs' });
      perfs.filter(function (pf) { return pf.day === day; }).forEach(function (pf) {
        var p = G.projById[pf.pid];
        var edId = nid('pe');
        var badge = el('span', { class: 'adm-pst' });
        var b = el('button', { type: 'button', class: 'btn adm-small', 'aria-expanded': 'false', 'aria-controls': edId }, '変更');
        var ed = el('div', { class: 'adm-editor adm-inline', id: edId, hidden: true });
        var li = el('li', { class: 'adm-row adm-perf', 'data-perf': pf.key }, [
          el('div', { class: 'adm-row-main' }, [
            el('span', { class: 'adm-ptime', text: pf.start + '〜' + pf.end }),
            el('b', { class: 'adm-row-t', text: pname(p) }),
            el('span', { class: 'adm-row-x', text: where(G.placeById[pf.place]) }),
            badge
          ]),
          b, ed
        ]);
        rows[pf.key] = { pf: pf, p: p, li: li, badge: badge, btn: b, ed: ed, form: null };
        nameBtn(rows[pf.key]);
        b.addEventListener('click', function () { toggle(pf.key); });
        list.appendChild(li);
      });
      append(s.node, [part(s, day, dayText(day), [el('h3', { class: 'adm-sub', text: dayText(day) }), list])]);
    });

    function badgeOf(r) {
      var sg = L.stage(r.pf.key);
      r.badge.className = 'adm-pst' + (sg ? ' ' + sg.state : '');
      r.badge.textContent = !sg ? '定刻' : sg.state === 'cancelled' ? '中止' : sg.delay + '分遅れ → ' + hhmm(G.toMin(r.pf.start) + sg.delay) + '頃';
    }
    // the button's name says what it does now: open the performance's form, or close it
    function nameBtn(r) {
      var open = !r.ed.hidden;
      r.btn.textContent = open ? '閉じる' : '変更';
      r.btn.setAttribute('aria-label', dayText(r.pf.day) + ' ' + r.pf.start + '「' + pname(r.p) + '」' + (open ? 'の変更を閉じる' : 'を変更'));
    }
    function toggle(key) {
      var r = rows[key];
      if (!r.ed.hidden) { shut(r); return; }
      // one performance at a time
      for (var k in rows) if (!rows[k].ed.hidden) shut(rows[k]);
      r.ed.hidden = false;
      r.btn.setAttribute('aria-expanded', 'true');
      nameBtn(r);
      if (!r.form) r.form = form(r);
      r.form.tr.load(L.stage(key));
      syncActs();
      // a row low on the screen: its form comes up into view (its top first when it is taller than the screen)
      r.form.rg.focus();
      reveal(r.li, doc.activeElement);
    }
    function shut(r) {
      r.ed.hidden = true;
      r.btn.setAttribute('aria-expanded', 'false');
      nameBtn(r);
    }
    function form(r) {
      var key = r.pf.key, msg = msgBox(), note = noteBox();
      var prev = el('p', { class: 'adm-prev adm-prev-l' });
      var rg = radios('この公演', [{ value: 'ontime', label: '定刻どおり' }, { value: 'delay', label: '遅れている' }, { value: 'cancelled', label: '中止' }], sync);
      var delay = minutesField('遅れ', 1, LIM.delayMax, [5, 10, 15, 20, 30]);
      var memo = textField({ label: '補足（任意）', max: LIM.stageNote, hint: '例: 機材の調整のため。', fmt: true, onInput: sync });
      delay.input.addEventListener('input', sync);
      var save = actBtn('保存', 'primary', doSave);
      save.setAttribute('data-act', 'save');
      append(r.ed, [note, rg.node, delay.node, memo.node,
        el('div', { class: 'adm-prevbox' }, [el('p', { class: 'adm-hint', text: '訪問者に見える表示' }), prev]),
        el('div', { class: 'btn-row' }, [save]), msg]);
      var tr = tracker(function (sg) {
        rg.set(sg ? sg.state : 'ontime');
        delay.set(sg && sg.state === 'delay' ? sg.delay : '');
        memo.set(sg ? sg.note : '');
        sync();
      }, function () {
        // (on time, the note is not shown and not saved)
        var v = rg.get();
        return JSON.stringify([v, v === 'delay' ? minutesKey(delay) : '', v === 'ontime' ? '' : memo.get()]);
      }, note, function (sg) {
        return JSON.stringify([sg ? sg.state : 'ontime', sg && sg.state === 'delay' ? String(sg.delay) : '', sg ? normLine(sg.note) : '']);
      });
      function sync() {
        var v = rg.get(), n = delay.get();
        delay.node.hidden = v !== 'delay';
        memo.node.hidden = v === 'ontime';
        clear(prev);
        // (the line of the timetable as visitors read it: live.js decorateBlock, the note with its formatting)
        var nt = v !== 'ontime' ? memo.get() : '';
        prev.appendChild(el('span', { class: 'lv lv-shift-line adm-prev-line' + (v === 'cancelled' ? ' off' : '') }, [
          el('b', { text: stageWords(r.pf, v, n > 0 ? n : 0) }), nt ? el('span', { class: 'lv-note' }, G.fmt.nodes(nt)) : null]));
        if (doc.activeElement === memo.input) keepInSight(prev, memo.input);
      }
      function doSave(b) {
        var v = rg.get();
        if (v === 'ontime') {
          if (!L.stage(key)) { say(msg, '定刻どおりの表示です。変更はありません。', 'ok'); return; }
          ask({ title: '定刻どおりに戻しますか？', text: dayText(r.pf.day) + ' ' + r.pf.start + '「' + pname(r.p) + '」の遅れや中止の表示を消します。', yes: '定刻どおりに戻す', danger: true }).then(function (yes) {
            if (!yes) return;
            tr.expecting(tr.valuesOf(null));
            run(b, msg, function () { return L.remove.stage(key); }, { busy: '戻しています…', done: '定刻どおりの表示に戻しました。' }).then(function (res) { if (res) tr.load(null); else tr.failed(); });
          });
          return;
        }
        if (firstProblem(v === 'delay' ? [delay, memo] : [memo], msg)) return;
        var body = { state: v, note: memo.get() };
        if (v === 'delay') body.delay = delay.get();
        var sent = tr.values();
        tr.expecting(sent);
        run(b, msg, function () { return L.write.stage(key, body); }, { done: '保存しました。' + shown('タイムテーブルに表示しています。') }).then(function (res) { if (res) tr.saved(sent); else tr.failed(); });
      }
      return { tr: tr, rg: rg };
    }
    s.draw = function (ev) {
      if (ev && ev.type !== 'stage' && ev.type !== 'health' && ev.type !== 'edits') return;
      for (var k in rows) {
        var r = rows[k];
        badgeOf(r);
        if (ev && ev.type === 'edits') { r.li.querySelector('.adm-row-t').textContent = pname(r.p); nameBtn(r); }
        if (ev && ev.type === 'stage' && r.form && !r.ed.hidden && ev.ids.indexOf(k) >= 0) { var sg = L.stage(k); r.form.tr.changed(sg, sg ? sg.at : null); }
      }
    };
    return s;
  }

  /* ================================================================ お知らせ */
  function newsSection() {
    var s = section('news', 'お知らせ', '');
    var listMsg = msgBox();
    var add = el('button', { type: 'button', class: 'btn primary adm-new', 'data-act': 'new' }, [ic('plus'), '新しいお知らせを作る']);
    var formBox = el('div', { class: 'adm-editor adm-newsform', hidden: true });
    var list = el('ul', { class: 'adm-rows adm-news' });
    // (the list's tab comes first; the form's tab shows while a notice is open in it)
    // (the list's message stays the section's own child, above the list: what a hide or a delete did is read there)
    // (and under the list's heading, as on the phone before: the heading is the section's child too, and on a PC it
    // shows with the list's part only: admin-pc.css)
    var listPart = part(s, 'list', 'お知らせの一覧', [list]);
    append(s.node, [add, part(s, 'form', '編集中のお知らせ', [formBox]), el('h3', { class: 'adm-sub adm-news-h', text: 'お知らせの一覧' }), listMsg, listPart]);
    s.subHidden('form', true);
    add.addEventListener('click', function () { leaveForm().then(function (ok) { if (ok) openForm(null); }); });
    var form = null, removing = null;

    function drawList(box) {
      var ns = L.news({ all: true });
      s.count('list', ns.length);
      if (!ns.length) { box.appendChild(el('li', { class: 'adm-empty', text: 'お知らせはまだありません。' })); return; }
      ns.forEach(function (n) {
        var edit = el('button', { type: 'button', class: 'btn adm-small', 'data-act': 'edit', 'aria-label': '「' + n.title + '」を編集' }, '編集');
        var hide = actBtn(n.hidden ? '表示する' : '非表示にする', 'adm-small', function (b) { toggleHidden(n.id, b); });
        var del = actBtn('削除', 'adm-small adm-danger-t', function (b) { remove(n.id, b); });
        hide.setAttribute('data-act', 'hide');
        hide.setAttribute('aria-label', '「' + n.title + '」を' + (n.hidden ? '表示する' : '非表示にする'));
        del.setAttribute('data-act', 'del');
        del.setAttribute('aria-label', '「' + n.title + '」を削除');
        edit.addEventListener('click', function () { leaveForm().then(function (ok) { if (ok) openForm(n.id); }); });
        box.appendChild(el('li', { class: 'adm-row adm-nrow' + (n.hidden ? ' off' : ''), 'data-key': n.id }, [
          el('div', { class: 'adm-row-main' }, [
            el('span', { class: 'adm-cat ' + (n.category === 'important' ? 'imp' : 'prj'), text: n.category === 'important' ? '重要' : '企画情報' }),
            n.hidden ? el('span', { class: 'tag adm-hiddentag', text: '非表示' }) : null,
            el('b', { class: 'adm-row-t', text: n.title }),
            el('span', { class: 'lv-when', text: L.timeText(n.at) + (n.title_en ? '・英語あり' : '') })
          ]),
          el('div', { class: 'adm-row-btns' }, [edit, hide, del])
        ]));
      });
    }
    function toggleHidden(id, b) {
      var n = L.notice(id);
      if (!n) return;
      var body = { title: n.title, body: n.body, category: n.category, projects: n.projects, title_en: n.title_en, body_en: n.body_en, at: n.at, hidden: !n.hidden };
      // Hiding keeps the notice's time. Showing makes it new to visitors (the time of showing): a notice prepared hidden
      // and shown when it is needed must light the bell and come first, as one saved at that moment would.
      run(b, listMsg, function () { return L.write.news(id, body, { keepTime: !n.hidden }); }, {
        busy: n.hidden ? '表示しています…' : '非表示にしています…',
        done: '「' + n.title + '」を' + (n.hidden ? '表示しました。新しいお知らせとして扱われ、ベルに印がつきます。' : '非表示にしました。')
      });
    }
    function remove(id, b) {
      var n = L.notice(id);
      if (!n) return;
      ask({ title: 'お知らせを削除しますか？', text: '「' + n.title + '」を削除します。削除すると元に戻せません。', yes: '削除する', danger: true, back: s.head }).then(function (yes) {
        if (!yes) return;
        removing = id;
        run(b, listMsg, function () { return L.remove.news(id); }, { busy: '削除しています…', done: '「' + n.title + '」を削除しました。', same: '削除済みです。' }).then(function (r) {
          removing = null;
          if (r && form && form.id === id) closeForm(true);
        });
      });
    }
    // a form with changes that are not saved asks before it goes
    function leaveForm() {
      if (!form || !form.tr.dirty()) return Promise.resolve(true);
      return ask({ title: '入力中の内容を破棄しますか？', text: '保存していない変更は失われます。', yes: '破棄する', danger: true });
    }
    function closeForm(quiet) {
      if (form && form.stop) form.stop();
      form = null;
      formBox.hidden = true;
      clear(formBox);
      s.subHidden('form', true);
      showSub(s, 'list');
      if (!quiet) focusEl(add);
    }

    function openForm(id) {
      if (form && form.stop) form.stop();
      s.subHidden('form', false);
      showSub(s, 'form');
      clear(formBox);
      formBox.hidden = false;
      var editing = id ? L.notice(id) : null;
      // a new notice gets its id now: a save tried again writes the same document, never a second notice
      var nid0 = id || L.newId();
      var msg = msgBox(), note = noteBox(), tmsg = msgBox();
      var title = el('h3', { class: 'adm-form-t', tabindex: '-1', text: editing ? 'お知らせを編集' : '新しいお知らせ' });
      var cat = radios('種類', [{ value: 'important', label: '重要（ホームにも表示）' }, { value: 'project', label: '企画情報' }], update);
      var ti = textField({ label: 'タイトル', max: LIM.newsTitle, required: true, onInput: update });
      var bo = textField({ label: '本文', max: LIM.newsBody, rows: 6, hint: '改行はそのまま表示されます。', fmt: true, onInput: update });
      var pk = picker(LIM.newsProjects, update);
      var te = textField({ label: 'タイトル（英語）', max: LIM.newsTitleEn, lang: 'en', onInput: update });
      var be = textField({ label: '本文（英語）', max: LIM.newsBodyEn, rows: 6, lang: 'en', fmt: true, onInput: update });
      var show = checkbox('訪問者に表示する', '外すと非表示で保存します。訪問者のお知らせには出ませんが、内容は秘密にはなりません。あとから一覧で表示できます。');
      var bump = checkbox('更新したお知らせとして一番上に表示する', '訪問者のお知らせで新しいお知らせとして扱われ、ベルに印がつきます。誤字の修正だけなら外してください。');
      show.input.addEventListener('change', update);
      var save = actBtn('保存', 'primary', doSave);
      save.setAttribute('data-act', 'save');
      var cancel = el('button', { type: 'button', class: 'btn', text: '閉じる' });
      cancel.addEventListener('click', function () { leaveForm().then(function (ok) { if (ok) closeForm(); }); });
      // the English draft
      var tbtn = el('button', { type: 'button', class: 'btn adm-tr', hidden: true, text: '英訳を作成' });
      var tstop = el('button', { type: 'button', class: 'btn', hidden: true, text: '停止' });
      var tnote = el('p', { class: 'adm-hint', hidden: true, text: '英訳の作成には、あなたのアカウントの利用枠が使われます。初めて使うときは、許可を求める画面が表示されます。下書きは確認してから保存してください。' });
      // (the trial: no 英訳を作成; said where its button would be)
      var tsbx = SB ? el('p', { class: 'adm-hint adm-trsbx', text: 'お試し版では「英訳を作成」は使えません。英語の欄に直接入力してください。' }) : null;
      var pvJa = el('div', { class: 'adm-pv' }), pvEn = el('div', { class: 'adm-pv', lang: 'en' });
      // (on a phone the preview of the whole notice is far below: each body has its own under it, as visitors read it)
      function bodyPv(lang) {
        var box = el('div', { class: 'adm-fmtpv-v' });
        return { box: box, node: el('div', { class: 'adm-fmtpv adm-fmtpv-narrow', 'aria-hidden': 'true' }, [el('p', { class: 'adm-hint adm-fmtpv-h', text: '訪問者に見える表示' }), box]), lang: lang };
      }
      var bpJa = bodyPv('ja'), bpEn = bodyPv('en');
      function drawBodyPv(bp, v) {
        clear(bp.box);
        bp.node.hidden = !v;
        if (v) bp.box.appendChild(el('div', { class: 'nw-dbody', lang: bp.lang }, G.fmt.nodes(v)));
      }
      append(formBox, [
        el('div', { class: 'adm-form-head' }, [title, closeBtn('お知らせの編集を閉じる', function () { leaveForm().then(function (ok) { if (ok) closeForm(); }); })]),
        note, cat.node, ti.node, bo.node, bpJa.node, pk.node,
        el('fieldset', { class: 'adm-en' }, [
          el('legend', { class: 'adm-label', text: '英語（任意）' }),
          el('p', { class: 'adm-hint', text: langOffered()
            ? '英語を選んだ訪問者には、英語の欄が空のあいだ、日本語のお知らせが表示されます。'
            : '英語版を公開するまで、訪問者には日本語のお知らせが表示されます。' }),
          el('div', { class: 'btn-row adm-trrow' }, [tbtn, tstop]), tsbx, tnote, tmsg,
          te.node, be.node, bpEn.node
        ]),
        show.node, editing ? bump.node : null,
        el('div', { class: 'adm-pvbox' }, [
          el('h4', { class: 'adm-label', text: 'プレビュー（訪問者に見える形）' }),
          el('p', { class: 'adm-hint', text: '日本語で見た場合' }), pvJa,
          el('p', { class: 'adm-hint', text: langOffered() ? '英語を選んだ場合' : '英語を選んだ場合（英語版を公開したあと）' }), pvEn
        ]),
        el('div', { class: 'btn-row' }, [save, cancel]), msg
      ]);
      var tr = tracker(function (n) {
        cat.set(n ? n.category : 'important');
        ti.set(n ? n.title : '');
        bo.set(n ? n.body : '');
        pk.set(n ? n.projects : []);
        te.set(n ? n.title_en : '');
        be.set(n ? n.body_en : '');
        show.input.checked = n ? !n.hidden : true;
        update();
      }, function () { return JSON.stringify([cat.get(), ti.get(), bo.get(), pk.get(), te.get(), be.get(), show.input.checked]); }, note, function (n) {
        if (!n) return JSON.stringify(['important', '', '', [], '', '', true]);
        var pr = (n.projects || []).filter(function (id) { return !!G.projById[id]; }).slice(0, LIM.newsProjects);
        return JSON.stringify([n.category, normLine(n.title), normArea(n.body), pr, normLine(n.title_en), normArea(n.body_en), !n.hidden]);
      });
      // moving it up is the default once, when the form opens (a reload of the stored notice keeps the admin's choice)
      bump.input.checked = true;
      form = { id: nid0, editing: !!editing, tr: tr, stop: null };
      var me = form;
      var pvTimer = 0;
      function update() { window.clearTimeout(pvTimer); pvTimer = window.setTimeout(preview, 150); trLabel(); }
      // The texts this form has asked a draft for. Asked again, the platform's stored answer (kept a few minutes) is not
      // used: a draft that could not be read, or one the admin wants anew, comes fresh.
      var asked = Object.create(null);
      function askKey() { return JSON.stringify([ti.get(), bo.get(), pk.get()]); }
      function trLabel() { tbtn.textContent = asked[askKey()] ? '英訳を作り直す' : '英訳を作成'; }
      function values() {
        return { title: ti.get(), body: bo.get(), category: cat.get(), projects: pk.get(), title_en: te.get(), body_en: be.get(), hidden: !show.input.checked };
      }
      function preview() {
        var v = values(), at = editing && !bump.input.checked ? editing.at : new Date().toISOString();
        clear(pvJa); clear(pvEn);
        drawBodyPv(bpJa, v.body);
        drawBodyPv(bpEn, v.body_en);
        noticePreview(pvJa, v, at, false);
        noticePreview(pvEn, v, at, true);
      }
      function doSave(b) {
        if (firstProblem([ti, bo, te, be], msg)) return;
        if (te.get() && !be.get() && bo.get()) { /* an English title alone is allowed: the body then shows in Japanese */ }
        var body = values(), keep = !!editing && !bump.input.checked, sent = tr.values();
        if (keep) body.at = editing.at;
        tr.expecting(sent);
        run(b, msg, function () { return L.write.news(me.id, body, { keepTime: keep }); }, {
          done: function () { return body.hidden ? '保存しました。非表示のお知らせです。' : '保存しました。' + shown('訪問者に表示しています。'); }
        }).then(function (r) {
          if (!r) { tr.failed(); return; }
          if (form !== me) return;
          // from now on the form edits the notice it has written
          editing = L.notice(me.id) || editing || { at: r.at };
          me.editing = true;
          title.textContent = 'お知らせを編集';
          tr.saved(sent);
          if (!bump.node.parentNode) show.node.parentNode.insertBefore(bump.node, show.node.nextSibling);
        });
      }

      /* the English draft: asked only on a click, streamed into the English fields, never saved without the admin */
      var running = null;
      L.translator().then(function (can) { if (form === me) { tbtn.hidden = !can; tnote.hidden = !can; } });
      tbtn.addEventListener('click', function () {
        if (running) return;
        if (!ti.get()) { say(tmsg, '先に日本語のタイトルを入力してください。', 'err'); focusEl(ti.input); return; }
        if (firstProblem([ti, bo], tmsg)) return;
        var go = te.get() || be.get()
          ? ask({ title: '英語の欄を置き換えますか？', text: 'いま英語の欄にある文章を、新しい下書きで置き換えます。', yes: '置き換える' })
          : Promise.resolve(true);
        go.then(function (yes) { if (yes && form === me) translate(); });
      });
      tstop.addEventListener('click', function () { if (running && running.ac) running.ac.abort(); });
      function translate() {
        var keep = { t: te.get(), b: be.get() };
        var ac = typeof window.AbortController === 'function' ? new window.AbortController() : null;
        var job = running = { ac: ac };
        te.input.readOnly = true; be.input.readOnly = true;
        tbtn.setAttribute('aria-disabled', 'true');
        tstop.hidden = !ac;
        say(tmsg, '翻訳しています…', 'busy');
        if (ac) focusEl(tstop);
        me.stop = function () { if (ac) ac.abort(); };
        var key = askKey(), fresh = !!asked[key];
        asked[key] = true;
        L.translate({ title: ti.get(), body: bo.get(), names: namesFor(ti.get() + '\n' + bo.get(), pk.get()) }, {
          fresh: fresh,
          signal: ac ? ac.signal : undefined,
          onText: function (x) {
            if (running !== job || !x || typeof x.text !== 'string') return;
            // the answer is JSON that is still arriving: what has come of each field shows in it
            var t = partialField(x.text, 'title_en'), bd = partialField(x.text, 'body_en');
            if (t !== null) te.set(t);
            if (bd !== null) be.set(bd);
          }
        }).then(function (r) {
          if (running !== job) return;
          te.set(r.title);
          be.set(r.body);
          say(tmsg, '英訳の下書きを入れました。内容を確かめてから保存してください。' + (r.cut ? '長すぎた部分は切りました。' : ''), 'ok');
          update();
        }, function (e) {
          if (running !== job) return;
          te.set(keep.t); be.set(keep.b);
          update();
          if (e && e.outcome === 'cancelled') { say(tmsg, '', ''); return; }
          if (e && e.outcome === 'hide') { tbtn.hidden = true; tnote.hidden = true; }
          if (!(e && e.outcome)) report(e);
          say(tmsg, e && e.message ? e.message : '翻訳できませんでした。もう一度お試しください。', 'err');
        }).then(function () {
          if (running !== job) return;
          running = null;
          me.stop = null;
          te.input.readOnly = false; be.input.readOnly = false;
          tbtn.removeAttribute('aria-disabled');
          trLabel();
          var hadFocus = doc.activeElement === tstop;
          tstop.hidden = true;
          if (hadFocus) focusEl(tbtn.hidden ? te.input : tbtn);
        });
      }

      tr.load(editing);
      syncActs();
      if (!isWide()) formBox.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
      focusEl(title);
    }

    s.draw = function (ev) {
      if (ev && ev.type !== 'news' && ev.type !== 'health' && ev.type !== 'edits') return;
      redraw(list, drawList, s.head);
      if (form && form.editing && ev && ev.type === 'news' && ev.ids.indexOf(form.id) >= 0) {
        var n = L.notice(form.id);
        if (n) form.tr.changed(n, n.at);
        else if (removing !== form.id) form.tr.gone('このお知らせは、ほかの端末で削除されました。保存すると、もう一度作られます。');
      }
    };
    return s;
  }
  // The names in a notice, for the English draft: the projects it names and the places and projects its text mentions.
  // The guide writes them in Japanese; where an English overlay of the data exists (window.FESTIVAL_EN, once the English
  // version is merged in), its English names go along, so that the draft uses the names the English guide shows.
  function namesFor(text, pids) {
    var EN = window.FESTIVAL_EN && typeof window.FESTIVAL_EN === 'object' ? window.FESTIVAL_EN : null;
    var out = [], seen = Object.create(null);
    function add(ja, en) {
      if (!ja || seen[ja]) return;
      seen[ja] = true;
      out.push({ ja: ja, en: typeof en === 'string' && en ? en : '' });
    }
    function enOf(kind, id, field) { var o = EN && EN[kind] && EN[kind][id]; return o ? o[field] : ''; }
    F.projects.forEach(function (p) {
      var named = pids.indexOf(p.id) >= 0;
      if (named || (p.title.length > 1 && text.indexOf(p.title) >= 0)) add(p.title, enOf('projects', p.id, 'title'));
      if (named || (p.org.length > 2 && text.indexOf(p.org) >= 0)) add(p.org, enOf('projects', p.id, 'org'));
      if (named) { var pl = G.placeById[p.place]; if (pl) add(pl.name, enOf('places', pl.id, 'name')); }
    });
    F.places.forEach(function (pl) {
      if (pl.name && pl.name.length > 1 && text.indexOf(pl.name) >= 0) add(pl.name, enOf('places', pl.id, 'name'));
    });
    return out.slice(0, 30);
  }
  // the value of a string field of a JSON text that is still arriving: '{"title_en": "Sta' gives 'Sta'; null before the field
  function partialField(text, key) {
    var m = new RegExp('"' + key + '"\\s*:\\s*"').exec(text);
    if (!m) return null;
    var i = m.index + m[0].length, out = '';
    while (i < text.length) {
      var c = text.charAt(i);
      if (c === '"') return out;
      if (c !== '\\') { out += c; i += 1; continue; }
      var n = text.charAt(i + 1);
      if (!n) break;
      if (n === 'u') {
        var hex = text.substr(i + 2, 4);
        if (!/^[0-9a-fA-F]{4}$/.test(hex)) break;
        out += String.fromCharCode(parseInt(hex, 16));
        i += 6;
        continue;
      }
      out += n === 'n' ? '\n' : n === 't' ? '\t' : n === 'r' || n === 'b' || n === 'f' ? '' : n;
      i += 2;
    }
    return out;
  }
  // how a notice will look to visitors: as a card of the notices, and opened. The notifications page draws both itself
  // (GUIDE.noticeLook, topbar.js), so that the preview is exactly what visitors will see; without it, a sketch of them.
  function noticePreview(box, v, at, en) {
    if (v.title && typeof G.noticeLook === 'function') {
      var look = G.noticeLook({ title: v.title, body: v.body, category: v.category, projects: v.projects, title_en: v.title_en, body_en: v.body_en, at: at }, en ? 'en' : 'ja');
      append(box, [
        v.hidden ? el('p', null, el('span', { class: 'tag adm-hiddentag', lang: 'ja', text: '非表示（訪問者の画面には出ません）' })) : null,
        look.card, look.full
      ]);
      return;
    }
    var useEn = en && !!v.title_en;
    var title = useEn ? v.title_en : v.title, body = useEn ? (v.body_en || v.body) : v.body;
    // in the English preview, what is still Japanese is marked so (screen readers switch their voice)
    var tl = en ? (useEn ? 'en' : 'ja') : null, bl = en ? (useEn && v.body_en ? 'en' : 'ja') : null;
    var imp = v.category === 'important';
    var cat = en ? (imp ? 'Important' : 'Projects') : (imp ? '重要' : '企画情報');
    if (!v.title) { box.appendChild(el('p', { class: 'adm-hint', text: 'タイトルを入力すると、ここに表示されます。' })); return; }
    var first = G.fmt.plain(body || '').split('\n')[0];
    append(box, [
      el('div', { class: 'adm-pv-card ' + (imp ? 'imp' : 'prj') }, [
        el('span', { class: 'adm-pv-cat', text: cat }),
        el('b', { class: 'adm-pv-t', lang: tl, text: title }),
        first ? el('span', { class: 'adm-pv-x', lang: bl, text: first }) : null,
        el('span', { class: 'lv-when', text: L.timeText(at) }),
        v.hidden ? el('span', { class: 'tag adm-hiddentag', lang: 'ja', text: '非表示（訪問者の画面には出ません）' }) : null
      ]),
      el('div', { class: 'adm-pv-open' }, [
        el('b', { class: 'adm-pv-t', lang: tl, text: title }),
        el('span', { class: 'lv-when', text: L.timeText(at) }),
        en && !useEn ? el('p', { class: 'adm-pv-ja', text: 'This notice is available in Japanese only.' }) : null,
        body ? el('p', { class: 'adm-pv-body', lang: useEn && v.body_en ? 'en' : 'ja' }, G.fmt.nodes(body)) : null,
        v.projects.length ? el('p', { class: 'adm-pv-links' }, v.projects.map(function (pid) {
          var p = G.projById[pid];
          return p ? el('span', { class: 'adm-pv-link', lang: 'ja', text: pname(p) }) : null;
        })) : null
      ])
    ]);
  }
  // the projects a notice names: picked by typing, at most `max`
  function picker(max, onChange, o) {
    var chosen = [];
    var lid = nid('pk');
    var chips = el('ul', { class: 'adm-chosen', id: lid, 'aria-label': '選んだ企画' });
    var pmsg = el('p', { class: 'adm-hint', 'aria-live': 'polite' });
    var fd = finder({ label: o && o.label ? o.label : '関係する企画（任意・' + max + '件まで）', pick: add,
      hint: o && o.hint !== undefined ? o.hint : '選んだ企画は、お知らせの中に表示されます。その企画をお気に入りにしている訪問者には「あなたへ」にも表示されます。' });
    var node = el('div', { class: 'adm-picker' }, [fd.node, chips, pmsg]);
    function add(p) {
      if (chosen.indexOf(p.id) >= 0) { pmsg.textContent = '「' + pname(p) + '」はもう選んであります。'; return; }
      if (chosen.length >= max) { pmsg.textContent = '選べるのは' + max + '件までです。'; return; }
      chosen.push(p.id);
      pmsg.textContent = '「' + pname(p) + '」を追加しました（' + chosen.length + '件）。';
      draw();
      fd.reset();
      focusEl(fd.input);
      onChange();
    }
    function draw() {
      clear(chips);
      chosen.forEach(function (pid) {
        var p = G.projById[pid];
        var x = el('button', { type: 'button', class: 'adm-chip-x', 'aria-label': '「' + pname(p) + '」を外す' }, icon('x'));
        x.addEventListener('click', function () {
          var i = chosen.indexOf(pid);
          chosen.splice(i, 1);
          pmsg.textContent = '「' + pname(p) + '」を外しました。';
          draw();
          var rest = $$('.adm-chip-x', chips);
          focusEl(rest[Math.min(i, rest.length - 1)] || fd.input);
          onChange();
        });
        chips.appendChild(el('li', { class: 'adm-chip ' + G.gclass(p) }, [el('span', { text: pname(p) }), x]));
      });
      chips.hidden = !chosen.length;
    }
    draw();
    return {
      node: node,
      get: function () { return chosen.slice(); },
      set: function (ids) { chosen = (ids || []).filter(function (id) { return !!G.projById[id]; }).slice(0, max); pmsg.textContent = ''; draw(); }
    };
  }

  /* ================================================================ 雨天時プログラム */
  function rainSection() {
    var s = section('rain', '雨天時プログラム', null);
    var moved = F.projects.filter(function (p) { return p.rain && G.placeById[p.rain]; });
    var did = nid('rd');
    var stateLine = el('p', { class: 'adm-current' });
    var sw = actBtn([el('span', { class: 'adm-sw-l', text: '雨天時プログラム' }), el('span', { class: 'adm-sw-v', 'aria-hidden': 'true' }), el('span', { class: 'adm-track', 'aria-hidden': 'true' }, el('span', { class: 'adm-knob' }))], 'adm-switch', flip);
    sw.setAttribute('role', 'switch');
    sw.setAttribute('aria-describedby', did);
    var msg = msgBox();
    var rm = rainMap(moved, on);
    append(s.node, [
      el('h3', { class: 'adm-sub adm-wideonly adm-rain-h1', text: '切り替え' }),
      el('h3', { class: 'adm-sub adm-wideonly adm-rain-h2', text: '雨天時の会場に移る企画' }),
      stateLine,
      el('div', { id: did, class: 'adm-rain-x' }, [
        el('ul', { class: 'adm-moves' }, moved.map(function (p) {
          return el('li', null, [el('b', { text: pname(p) }), el('span', { text: '：' + where(G.placeById[p.place]) + ' → ' + where(G.placeById[p.rain]) + (p.rainNote ? '（' + p.rainNote + '）' : '') })]);
        }))
      ]),
      sw, msg, rm.node
    ]);
    function on() { return L.rain(); }
    function flip(b) {
      var to = !on();
      ask(to
        ? { title: '雨天時プログラムに切り替えますか？', titleNodes: [el('strong', { class: 'fmt-blue', text: '雨天時プログラム' }), document.createTextNode('に切り替えますか？')], text: nameList(moved) + 'が' + moved.map(function (p) { var pl = G.placeById[p.rain]; return pl ? pl.short || pl.name : ''; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; }).join('・') + 'に移動します。', yes: '雨天時プログラムにする' }
        : { title: '晴天時プログラムに戻しますか？', titleNodes: [el('strong', { class: 'fmt-orange', text: '晴天時プログラム' }), document.createTextNode('に戻しますか？')], text: nameList(moved) + 'が、' + moved.map(function (p) { var pl = G.placeById[p.place]; return pl ? pl.short || pl.name : ''; }).filter(function (v, i, a) { return v && a.indexOf(v) === i; }).join('・') + 'の位置に戻ります。', yes: '晴天時プログラムに戻す' }
      ).then(function (yes) {
        if (!yes) return;
        // (while the switch is being saved, the map says so: other visitors see it once it is saved)
        rm.busy(true);
        run(b, msg, function () { return L.write.rain(to); }, {
          busy: '切り替えています…',
          done: to ? '雨天時プログラムに切り替えました。' : '晴天時プログラムに戻しました。'
        }).then(function () { rm.busy(false); });
      });
    }
    s.draw = function (ev) {
      // (a correction of a project's name changes the names on the map)
      if (ev && ev.type === 'edits') { rm.sync(ev); return; }
      if (ev && ev.type !== 'settings' && ev.type !== 'health') return;
      var r = on();
      sw.setAttribute('aria-checked', r ? 'true' : 'false');
      sw.querySelector('.adm-sw-v').textContent = r ? 'オン' : 'オフ';
      // (the programme in force in bold, fine weather in orange, rain in blue: the palette's colours of the formatting)
      clear(stateLine);
      append(stateLine, [document.createTextNode('現在、'), el('strong', { class: r ? 'fmt-blue' : 'fmt-orange', text: r ? '雨天時プログラム' : '晴天時プログラム' }), document.createTextNode('が適用されています。')]);
      rm.sync(ev);
    };
    return s;
  }
  /* The map as visitors see it, at the right of the switch (PC) or under it (phone). It is drawn by the guide's own map
     code (G.map.copy, app.js) in a picture of its own: with the rain programme as it is now, or, as a preview that saves
     nothing, as it will be once switched. It starts at the places that change (the old places and the rain venues of the
     projects that move: the lawn of 4A and 4B and 第1体育館), or shows the whole floor, and follows the switch, from this
     admin or another, as it changes. The visitor's map (its view, selection, favourites, the address) is not touched.
     It is drawn only while it is on screen. The picture is hidden from assistive technology: the words above and under
     it say what it shows, and the list of the projects that move says the rest. */
  function rainMap(moved, on) {
    var ids = [];
    moved.forEach(function (p) { [p.place, p.rain].forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); }); });
    var can = !!(G.map && typeof G.map.copy === 'function' && typeof L.rainAway === 'function' && ids.length);
    var cp = null, area = null, preview = false, whole = false, dirty = true, seen = false, raf = 0, lastOn = null, drawn = '', saving = false;
    var sid = nid('rms');
    var stage = el('div', { class: 'adm-rm-stage' });
    var state = el('p', { id: sid, class: 'adm-rm-state' });
    function opt(label, pick) {
      var b = el('button', { type: 'button', class: 'adm-rm-opt', 'aria-pressed': 'false', text: label });
      b.addEventListener('click', pick);
      return b;
    }
    var bNow = opt('現在の表示', function () { setPreview(false); });
    var bPrev = opt('', function () { setPreview(true); });
    var bPart = opt('変更箇所', function () { setWhole(false); });
    // (the floor of the places, from the data: the copy finds the same when it is first drawn)
    var pl0 = G.placeById[ids[0]], floor0 = pl0 && pl0.floor ? pl0.floor : '1F';
    // (the whole floor is given a taller picture: it is brought on the screen, with the choices still above it)
    var bAll = opt(floorJa(floor0) + '全体', function () { setWhole(true); try { stage.scrollIntoView({ block: 'nearest' }); } catch (e) { /* (an old browser) */ } });
    var node = el('figure', { class: 'adm-rainmap', 'aria-labelledby': sid, hidden: !can }, [
      el('h3', { class: 'adm-sub adm-rm-h', text: '地図の表示' }),
      el('div', { class: 'adm-rm-opts' }, [
        el('div', { class: 'adm-rm-seg', role: 'group', 'aria-label': '地図に表示する状態' }, [bNow, bPrev]),
        el('div', { class: 'adm-rm-seg', role: 'group', 'aria-label': '地図の範囲' }, [bPart, bAll])
      ]),
      state, stage
    ]);
    function setPreview(v) { if (preview === v) return; preview = v; dirty = true; words(); later(); }
    function setWhole(v) { if (whole === v) return; whole = v; dirty = true; words(); later(); }
    function shortName(id) { var pl = G.placeById[id]; return pl ? pl.short || pl.name : ''; }
    /* The line above the map: what it shows, and how that stands to what visitors see (admin-pc.css: after it on a PC,
       on a line of its own on a phone, so that the map does not move when the preview is turned on or off). */
    function words() {
      var r = on(), shown = preview ? !r : r, label = shown ? '雨天時' : '晴天時';
      clear(state);
      if (preview) {
        append(state, [el('span', { class: 'adm-rm-tag', text: 'プレビュー' }), el('b', { text: label }),
          el('span', { class: 'adm-rm-sub', text: 'まだ切り替えていません（訪問者にはいま' + (r ? '雨天時' : '晴天時') + '）' })]);
      } else {
        append(state, [el('span', { text: '表示中：' }), el('b', { text: label }),
          saving ? el('span', { class: 'adm-rm-sub', text: '切り替えを保存しています…' }) : null]);
      }
      bPrev.textContent = (r ? '晴天時' : '雨天時') + 'をプレビュー';
      bNow.setAttribute('aria-pressed', preview ? 'false' : 'true');
      bPrev.setAttribute('aria-pressed', preview ? 'true' : 'false');
      bPart.setAttribute('aria-pressed', whole ? 'false' : 'true');
      bAll.setAttribute('aria-pressed', whole ? 'true' : 'false');
      node.classList.toggle('is-preview', preview);
      node.classList.toggle('is-whole', whole);
    }
    // (the box of the places, with room round it for the names near by: the squares on the lawn and 第1体育館 with the
    // boxes of 4A and 4B in it while it rains)
    function grow(b) {
      var w = b[2] - b[0], h = b[3] - b[1], m = Math.max(w, h) * 0.12;
      return [b[0] - m, b[1] - m, b[2] + m, b[3] + m];
    }
    function later() { if (can && !raf) raf = (window.requestAnimationFrame || window.setTimeout)(render); }
    function render() {
      raf = 0;
      var W = stage.clientWidth, H = stage.clientHeight;
      if (!seen || !W || !H || G.tab() !== 'admin') return;
      var key = W + 'x' + H;
      if (!dirty && key === drawn) return;
      if (!cp) {
        cp = G.map.copy(function () { dirty = true; later(); });
        area = cp.area(ids);
        stage.appendChild(cp.node);
        if (area) bAll.textContent = floorJa(area.floor) + '全体';
      }
      var r = on(), wet = preview ? !r : r;
      try {
        cp.draw({ floor: area ? area.floor : floor0, box: whole || !area ? null : grow(area.box), w: W, h: H, pad: 14, rain: wet, away: L.rainAway(wet) });
        // (a draw that failed is tried again at the next change or resize)
        dirty = false;
        drawn = key;
      } catch (e) { report(e); }
    }
    // (made once: the admin view is built once, build. A copy that was to be let go would disconnect these observers
    // and call cp.dispose())
    if (can) {
      if (window.IntersectionObserver) {
        new window.IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; if (seen) later(); }).observe(stage);
      } else seen = true;
      if (window.ResizeObserver) new window.ResizeObserver(function () { later(); }).observe(stage);
      else window.addEventListener('resize', later);
      // (the admin view comes back from another tab of the guide)
      G.onTab(function (t) { if (t === 'admin') later(); });
    }
    words();
    return {
      node: node,
      // the switch is being saved (true), or the save has ended (false)
      busy: function (v) { if (saving === !!v) return; saving = !!v; words(); },
      sync: function (ev) {
        if (!can) return;
        // the names of the projects have changed (a correction): the copy is drawn anew
        if (ev && ev.type === 'edits') { if (cp) cp.reset(); }
        var r = on();
        // the switch has changed (here or from another admin): the preview of the other state ends
        if (lastOn !== null && r !== lastOn) preview = false;
        lastOn = r;
        dirty = true;
        words();
        later();
      }
    };
  }


  /* ================================================================ 掲載内容の修正 */
  function editsSection() {
    var s = section('edits', '掲載内容の修正', '');
    // two tabs as on 企画の状況: プレビュー (the visitor's cards: the corrected projects first, the latest first; the others 修正なし)
    // | 修正する (buttons)
    var edBox = el('div', { class: 'adm-editor adm-side', hidden: true });
    var FIELDS = [
      { key: 'title', label: 'タイトル', max: LIM.editTitle },
      { key: 'desc', label: '紹介文', max: LIM.editDesc, rows: 5, fmt: true, cls: 'pj-desc' },
      { key: 'note', label: '注意書き', max: LIM.editNote, rows: 3, fmt: true, cls: 'callout' }
    ];
    function what(e) { return FIELDS.filter(function (f) { return !!e[f.key]; }).map(function (f) { return f.label; }).join('・'); }
    function fixOf(p) { var e = L.edit(p.id); return e && (e.title || e.desc || e.note) ? e : null; }
    function has(p) { return !!fixOf(p); }
    var FLT = [['all', 'すべて'], ['set', '設定中'], ['none', '修正なし']];
    var plA = projectList({
      label: 'プレビューをしぼりこむ', name: 'プレビュー（企画一覧での表示）', order: '設定順', flt: FLT, has: has,
      newer: function (a, b) { return (Date.parse(fixOf(b).at) || 0) - (Date.parse(fixOf(a).at) || 0); },
      none: '何もありません。',
      card: '修正',
      pick: function (pid, src) { flow.open(pid, src, 'list'); }
    });
    var pl = projectList({
      label: '企画をさがして修正', name: 'すべての企画', flt: FLT, has: has,
      // what is corrected, and when
      end: function (p) {
        var e = fixOf(p);
        if (!e) return [];
        return [el('span', { class: 'tag adm-fixtag', text: '修正あり' }), el('span', { class: 'lv-when', text: L.timeText(e.at) })];
      },
      more: function (p) { var e = fixOf(p); return e ? el('span', { class: 'adm-hit-n', text: what(e) + 'を修正' }) : null; },
      pick: function (pid, src) { flow.open(pid, src, 'set'); }
    });
    var lists = [{ pl: plA }];  // (プレビュー only: the 設定 list was removed at the user's request)
    append(s.node, pickParts(s, ['プレビュー', '修正する'], lists, edBox, '左の一覧から企画を選ぶと、ここでタイトル・紹介文・注意書きを修正できます。'));
    var cur = null;
    var flow = chooser(s, lists, edBox, { cur: function () { return cur; }, leave: leave, open: open });
    // a correction typed and not saved (a description can be long) is not dropped without asking
    function leave() {
      if (!cur || !cur.tr.dirty()) return Promise.resolve(true);
      return ask({ title: '入力中の修正を破棄しますか？', text: '保存していない修正は失われます。', yes: '破棄する', danger: true });
    }
    function open(pid, quiet) {
      var p = G.projById[pid];
      if (!p || !mine(pid)) return;
      showSub(s, flow.at());
      clear(edBox);
      edBox.hidden = false;
      var pr = L.printed(pid), msg = msgBox(), note = noteBox();
      var fields = FIELDS.map(function (f) {
        var tf = textField({ label: f.label + '（修正後）', max: f.max, rows: f.rows, fmt: f.fmt, hint: '空欄のときは、もとの文のとおりに表示します。',
          onInput: function () { if (pv) pv(); }, onSet: function () { if (pv) pv(); } });
        var copy = el('button', { type: 'button', class: 'link-btn', text: 'もとの文を入れて直す' });
        // (with formatting, the printed words are written so that they show as they are: GUIDE.fmt.escape)
        copy.addEventListener('click', function () { tf.set(f.fmt ? G.fmt.escape(pr[f.key]) : pr[f.key]); focusEl(tf.input); });
        copy.hidden = !pr[f.key];
        tf.key = f.key;
        tf.fmt = !!f.fmt;
        // what visitors will read in the project's sheet, as its sheet draws it (the same classes, GUIDE.fmt)
        var pvBox = f.fmt ? el('div', { class: 'adm-fmtpv-v adm-pvcard' }) : null;
        var pv = f.fmt ? function () {
          var v = tf.get();
          clear(pvBox);
          if (v) pvBox.appendChild(el('p', { class: f.cls }, G.fmt.nodes(v)));
          else if (pr[f.key]) pvBox.appendChild(el('p', { class: f.cls, text: pr[f.key] }));
          else pvBox.appendChild(el('p', { class: 'adm-hint', text: '（表示しません）' }));
        } : null;
        tf.box = el('div', { class: 'adm-fix' }, [
          el('p', { class: 'adm-printed' }, [el('span', { class: 'adm-printed-l', text: 'もとの' + f.label }), el('span', { class: 'adm-printed-t', text: pr[f.key] || '（なし）' })]),
          tf.node, copy,
          f.fmt ? el('div', { class: 'adm-fmtpv' }, [el('p', { class: 'adm-hint adm-fmtpv-h', text: '訪問者に見える表示' }), pvBox]) : null
        ]);
        tf.pv = pv;
        if (pv) pv();
        return tf;
      });
      var save = actBtn('保存', 'primary', doSave);
      var reset = actBtn('もとの掲載内容に戻す', '', doReset);
      save.setAttribute('data-act', 'save');
      append(edBox, [projectHead(p, function () { leave().then(function (ok) { if (ok) close(); }); }), note].concat(fields.map(function (f) { return f.box; })).concat([el('div', { class: 'btn-row' }, [save, reset]), msg]));
      // the printed words written again are no correction (they are saved as an empty field): so they count here too
      // (the printed words as they are: no correction; with formatting also as GUIDE.fmt.escape writes them)
      function fixOf(f, v) { var p0 = pr[f.key] || ''; return v === p0 || (f.fmt && v === G.fmt.escape(p0)) ? '' : v; }
      var tr = tracker(function (e) {
        fields.forEach(function (f) { f.set(e ? e[f.key] : ''); });
      }, function () { return JSON.stringify(fields.map(function (f) { return fixOf(f, f.get()); })); }, note, function (e) {
        return JSON.stringify(fields.map(function (f) { var v = e ? e[f.key] : ''; return fixOf(f, f.key === 'title' ? normLine(v) : normArea(v)); }));
      });
      cur = { pid: pid, tr: tr, show: function () { reset.hidden = !L.edit(pid); }, focus: function () { focusEl(fields[0].input); } };
      function doSave(b) {
        if (firstProblem(fields, msg)) return;
        var body = {};
        fields.forEach(function (f) { body[f.key] = fixOf(f, f.get()); });
        if (!body.title && !body.desc && !body.note) {
          if (L.edit(pid)) doReset(reset); else say(msg, 'もとの掲載内容のとおりです。変更はありません。', 'ok');
          return;
        }
        var sent = tr.values();
        tr.expecting(sent);
        run(b, msg, function () { return L.write.edit(pid, body); }, { done: '保存しました。' + shown('ガイドの表示を直しました。') }).then(function (r) { if (r) { tr.saved(sent); if (cur) cur.show(); } else tr.failed(); });
      }
      function doReset(b) {
        ask({ title: 'もとの掲載内容に戻しますか？', text: '「' + pr.title + '」の修正をすべて取り消して、もとの文に戻します。', yes: '戻す', danger: true, back: save }).then(function (yes) {
          if (!yes) return;
          tr.expecting(tr.valuesOf(null));
          run(b, msg, function () { return L.remove.edit(pid); }, { busy: '戻しています…', done: 'もとの掲載内容に戻しました。', same: 'もとの掲載内容のとおりです。' }).then(function (r) {
            if (r) { tr.load(null); focusEl(save); } else tr.failed();
          });
        });
      }
      function close() { edBox.hidden = true; clear(edBox); cur = null; flow.back(pid); }
      tr.load(L.edit(pid));
      cur.show();
      syncActs();
      if (quiet) return;
      focusEl(fields[0].input);
      reveal(edBox, fields[0].input);
    }
    s.draw = function (ev) {
      // (settings: a rain programme moves some projects)
      if (ev && ev.type !== 'edits' && ev.type !== 'health' && ev.type !== 'settings') return;
      plA.draw(!!ev);
      pl.draw(!!ev);
      if (cur) {
        cur.show();
        if (ev && ev.type === 'edits' && ev.ids.indexOf(cur.pid) >= 0) { var e = L.edit(cur.pid); cur.tr.changed(e, e ? e.at : null); }
      }
    };
    s.openFor = flow.openNow;
    return s;
  }

  /* ================================================================ 企画の画像 */
  var OUT = 600, MAX_BYTES = 150 * 1024;
  function imagesSection() {
    var s = section('images', '企画の画像', '');
    s.node.hidden = true;
    // two tabs as on 企画の状況: プレビュー (the visitor's cards: the projects with an image first, the latest first, each with its
    // description; the others 画像なし) | 画像を設定 (buttons)
    var edBox = el('div', { class: 'adm-editor adm-side', hidden: true });
    function has(p) { return !!L.image(p.id); }
    var FLT = [['all', 'すべて'], ['set', '設定中'], ['none', '画像なし']];
    // the image, small (its description is in the row of the first tab: in the second it would be read for every item),
    // or the kind's colour where there is none, as the guide shows it
    function lead(p) {
      var im = L.image(p.id);
      if (im) { var t = thumb({ url: im.url, alt: '' }, 'adm-thumb'); t.appendChild(el('span', { class: 'vh', text: '画像あり' })); return t; }
      return el('span', { class: 'adm-thumb adm-nothumb' }, [ic('image'), el('span', { class: 'vh', text: '画像なし' })]);
    }
    var plA = projectList({
      label: 'プレビューをしぼりこむ', name: 'プレビュー（企画一覧での表示）', order: '設定順', flt: FLT, has: has,
      newer: function (a, b) { return (Date.parse(L.image(b.id).at) || 0) - (Date.parse(L.image(a.id).at) || 0); },
      none: 'まだありません。',
      card: '画像の設定',
      pick: function (pid, src) { flow.open(pid, src, 'list'); }
    });
    var pl = projectList({
      label: '企画をさがして画像を設定', name: 'すべての企画', flt: FLT, has: has, lead: lead,
      end: function () { return []; },
      pick: function (pid, src) { flow.open(pid, src, 'set'); }
    });
    var off = el('p', { class: 'adm-current', role: 'status', hidden: true });
    var lists = [{ pl: plA }];  // (プレビュー only: the 設定 list was removed at the user's request)
    append(s.node, [off].concat(pickParts(s, ['プレビュー', '画像を設定'], lists, edBox, '左の一覧から企画を選ぶと、ここで画像を選んで切り抜けます。')));
    var cur = null;
    var flow = chooser(s, lists, edBox, { cur: function () { return cur; }, leave: leave, open: open });

    // an image of the store; one that fails to load shows an empty square (the asset is gone or refused)
    function thumb(im, cls) {
      var box = el('span', { class: cls });
      var img = el('img', { alt: im.alt || '', src: im.url, width: '600', height: '600', decoding: 'async', loading: 'lazy' });
      img.addEventListener('error', function () { if (img.parentNode) img.parentNode.removeChild(img); box.classList.add('gone'); });
      box.appendChild(img);
      return box;
    }
    // (a picture chosen, or a 説明 written, and not saved)
    function leave() {
      if (!cur || !(cur.pendingImage() || cur.tr.dirty())) return Promise.resolve(true);
      if (!cur.pendingImage()) return ask({ title: '入力中の説明を破棄しますか？', text: 'まだ保存していない画像の説明は失われます。', yes: '破棄する', danger: true });
      return ask({ title: '選んだ画像を破棄しますか？', text: 'まだ保存していない画像は失われます。', yes: '破棄する', danger: true });
    }

    function open(pid, quiet) {
      var p = G.projById[pid];
      if (!p || !mine(pid)) return;
      if (cur) cur.drop();
      imgPid = pid;
      showSub(s, flow.at());
      clear(edBox);
      edBox.hidden = false;
      var msg = msgBox(), note = noteBox();
      var nowFig = el('div', { class: 'adm-nowimg' });
      var fileId = nid('file');
      var file = el('input', { type: 'file', id: fileId, accept: 'image/*', class: 'vh' });
      var pickLabel = el('span', { text: '画像を選ぶ' });
      var pickBtn = el('label', { for: fileId, class: 'btn adm-file' }, [ic('image'), pickLabel]);
      var cropBox = el('div', { class: 'adm-cropbox', hidden: true });
      var alt = textField({ label: '画像の説明（代替テキスト）', max: LIM.imageAlt, hint: '任意です。何が写っているかを短く書くと、画面の読み上げに使われます。' });
      var save = actBtn('保存', 'primary', doSave);
      save.setAttribute('data-act', 'save');
      var drop = el('button', { type: 'button', class: 'btn', hidden: true, text: '選んだ画像をやめる' });
      var remove = actBtn('画像を外す', 'adm-danger-t', doRemove);
      append(edBox, [projectHead(p, function () { leave().then(function (ok) { if (ok) close(); }); }), note, nowFig,
        el('div', { class: 'adm-filerow' }, [file, pickBtn, el('p', { class: 'adm-hint', text: 'スマートフォンでは、写真の一覧かカメラから選べます。保存するときに、600×600ピクセルの正方形に縮小し、撮影場所などの情報は取り除きます。' })]),
        cropBox, alt.node, el('div', { class: 'btn-row' }, [save, drop, remove]), msg]);
      var crop = null, srcUrl = null, uploaded = null, saving = false, removing = false;
      var tr = tracker(function (im) { alt.set(im ? im.alt : ''); }, function () { return alt.get(); }, note, function (im) { return normLine(im ? im.alt : ''); });
      // while a new image is being saved, no other can be chosen or dropped (the save would end on the new choice)
      function lockPick(on) {
        saving = on;
        file.disabled = on;
        [pickBtn, drop].forEach(function (n) { if (on) n.setAttribute('aria-disabled', 'true'); else n.removeAttribute('aria-disabled'); });
      }
      // an upload that no saved pointer uses (a save that failed for good, or an image given up) is deleted, best effort:
      // nothing shows it, it only takes space
      function discardUpload() {
        var u = uploaded, im = L.image(pid);
        uploaded = null;
        if (u && !(im && im.asset === u.id)) L.deleteAsset(u.id).then(null, function () { /* left over: nothing points at it */ });
      }
      cur = {
        pid: pid, tr: tr,
        pendingImage: function () { return !!crop; },
        removing: function () { return removing; },
        drop: function () { dropImage(); },
        show: function () { showNow(); },
        focus: function () { focusEl(pickBtn); }
      };
      // the image now (over: what this page has just saved or removed, before the store's own copy comes back)
      function showNow(over) {
        var im = over === undefined ? L.image(pid) : over;
        clear(nowFig);
        if (im) append(nowFig, [thumb(im, 'adm-bigthumb'), el('p', { class: 'adm-hint', text: 'いまの画像（' + L.timeText(im.at) + ' 保存）' })]);
        else nowFig.appendChild(el('p', { class: 'adm-hint', text: 'まだ画像はありません。カードには、色付きの四角にクラス名かマークが表示されています。' }));
        remove.hidden = !im;
        pickLabel.textContent = im ? '別の画像を選ぶ' : '画像を選ぶ';
      }
      file.addEventListener('change', function () {
        var f = file.files && file.files[0];
        file.value = '';
        if (!f || saving) return;
        if (!/^image\//.test(f.type || '')) { say(msg, '画像のファイルを選んでください。', 'err'); return; }
        dropImage();
        say(msg, '画像を読み込んでいます…', 'busy');
        srcUrl = URL.createObjectURL(f);
        var img = new Image();
        img.onload = function () {
          if (cur === null || cur.pid !== pid) return;
          if (!img.naturalWidth || !img.naturalHeight) { img.onerror(); return; }
          crop = cropper(img, p);
          uploaded = null;
          clear(cropBox);
          cropBox.appendChild(crop.node);
          cropBox.hidden = false;
          drop.hidden = false;
          crop.draw();
          var small = Math.min(img.naturalWidth, img.naturalHeight) < 300;
          say(msg, small ? '画像が小さいため、ぼやけて見えることがあります。表示する範囲を決めてから保存してください。' : '表示する範囲を決めて、画像の説明を入れてから保存してください。', '');
          // the controls that take the focus come into view (with the square above them, where the screen allows)
          var ctrl = crop.node.querySelector('.adm-ctrl');
          if (ctrl) ctrl.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
          focusEl(crop.focusTarget);
        };
        img.onerror = function () {
          img.onerror = null;
          dropImage();
          say(msg, 'この画像は読み込めませんでした。JPEG、PNG、WebP の画像でお試しください。', 'err');
        };
        img.src = srcUrl;
      });
      drop.addEventListener('click', function () {
        if (drop.getAttribute('aria-disabled') === 'true') return;
        dropImage(); say(msg, '選んだ画像をやめました。', ''); focusEl(pickBtn);
      });
      function dropImage() {
        if (crop) crop.stop();
        crop = null;
        // (while a save is on its way, its upload is about to be pointed at: it stays)
        if (saving) uploaded = null; else discardUpload();
        if (srcUrl) { URL.revokeObjectURL(srcUrl); srcUrl = null; }
        clear(cropBox);
        cropBox.hidden = true;
        drop.hidden = true;
      }
      function doSave(b) {
        var im = L.image(pid);
        if (!crop && !im) { say(msg, 'まず画像を選んでください。', 'err'); focusEl(pickBtn); return; }
        if (firstProblem([alt], msg)) return;
        var text = alt.get(), sent = tr.values();
        tr.expecting(sent);
        if (!crop) {
          // only the description of the image changes
          run(b, msg, function () { return L.write.image(pid, { asset: im.asset, alt: text }); }, { done: '画像の説明を保存しました。' }).then(function (r) { if (r) tr.saved(sent); else tr.failed(); });
          return;
        }
        var job = crop, oldLeft = false, newId = null, lost = false;
        lockPick(true);
        run(b, msg, function (m) {
          // an upload that has already been made (a save tried again) is not made twice
          var up = uploaded && uploaded.job === job ? Promise.resolve(uploaded) : encode(job.img, job.rect()).then(function (blob) {
            say(m, 'アップロードしています…', 'busy');
            return L.upload(blob, blob.type).then(function (u) { uploaded = { job: job, id: u.id }; return uploaded; });
          });
          return up.then(function (u) {
            newId = u.id;
            say(m, '保存しています…', 'busy');
            var before = L.image(pid), old = before && before.asset !== u.id ? before.asset : null;
            return L.write.image(pid, { asset: u.id, alt: text }).then(function (res) {
              // the old file goes only now that the new pointer is saved
              if (!old) return res;
              return L.deleteAsset(old).then(function () { return res; }, function (e) { oldLeft = true; lost = !!e && e.outcome === 'hide'; return res; });
            });
          });
        }, {
          busy: '画像を準備しています…',
          done: function () { return oldLeft ? '画像を保存しました。前の画像のファイルは削除できませんでした。' : '画像を保存しました。' + shown('訪問者のカードに表示しています。'); },
          onFail: function (e) {
            // a pointer that can never be saved from here: its upload goes (another try would upload anew anyway); the
            // trial's storage full: the upload goes too, so that nothing is left half-saved in it
            if (e.outcome === 'denied' || e.outcome === 'stopped' || (SB && e.outcome === 'quota')) discardUpload();
            if (e.outcome === 'hide') hideAssets();
          }
        }).then(function (r) {
          lockPick(false);
          // failed: the image stays chosen, and its upload is kept for another try
          if (!r) { tr.failed(); return; }
          // the saved pointer uses the upload now
          uploaded = null;
          if (cur === null || cur.pid !== pid) return;
          if (crop === job) dropImage();
          tr.saved(sent);
          showNow({ asset: newId, alt: text, at: new Date().toISOString(), url: L.imageUrl(newId) });
          // the platform took the files away while the old one was deleted: the image is saved, the controls go
          if (lost) { hideAssets('画像を保存しました。前の画像のファイルは削除できませんでした。'); return; }
          focusEl(pickBtn);
        });
      }
      function doRemove(b) {
        var im = L.image(pid);
        if (!im) return;
        ask({ title: '画像を外しますか？', text: '「' + pname(p) + '」の画像を外して、画像のファイルも削除します。カードには、色付きの四角にクラス名かマークが表示されます。', yes: '画像を外す', danger: true, back: pickBtn }).then(function (yes) {
          if (!yes) return;
          var fileLeft = false, lost = false;
          removing = true;
          tr.expecting(tr.valuesOf(null));
          run(b, msg, function () {
            return L.remove.image(pid).then(function (res) {
              return L.deleteAsset(im.asset).then(function () { return res; }, function (e) { fileLeft = true; lost = !!e && e.outcome === 'hide'; return res; });
            });
          }, {
            busy: '画像を外しています…',
            done: function () { return fileLeft ? '画像を外しました。画像のファイルは削除できませんでした。' : '画像を外しました。'; },
            onFail: function (e) { if (e.outcome === 'hide') hideAssets(); }
          }).then(function (r) {
            removing = false;
            if (!r) { tr.failed(); return; }
            if (lost) { hideAssets('画像を外しました。画像のファイルは削除できませんでした。'); return; }
            showNow(null); tr.load(null); focusEl(pickBtn);
          });
        });
      }
      function close() { dropImage(); edBox.hidden = true; clear(edBox); cur = null; imgPid = null; flow.back(pid); }
      tr.load(L.image(pid));
      showNow();
      syncActs();
      if (quiet) return;
      focusEl(pickBtn);
      reveal(edBox, pickBtn);
    }
    // the platform has taken the files away for this view: the controls go, a line says so
    function hideAssets(done) {
      // the focus was in the editor (or nowhere: a control it held went away meanwhile)
      var a = doc.activeElement, had = !a || a === doc.body || edBox.contains(a);
      if (cur) cur.drop();
      cur = null;
      pl.select(null);
      plA.select(null);
      edBox.hidden = true;
      clear(edBox);
      pl.node.hidden = true;
      plA.node.hidden = true;
      off.hidden = false;
      off.textContent = (done ? done + ' ' : '') + '画像の保存は、この画面では使えません。';
      if (had) focusEl(s.head);
    }
    s.draw = function (ev) {
      if (ev && ev.type !== 'images' && ev.type !== 'health' && ev.type !== 'edits' && ev.type !== 'settings') return;
      plA.draw(!!ev);
      pl.draw(!!ev);
      if (cur) {
        cur.show();
        if (ev && ev.type === 'images' && ev.ids.indexOf(cur.pid) >= 0) {
          var im = L.image(cur.pid);
          cur.tr.changed(im, im ? im.at : null);
          // the image was taken away on another device while a description was being typed here and no new picture is
          // chosen: a save cannot keep the description without a picture, so the note says that, not that it overwrites
          if (!im && cur.tr.dirty() && !cur.pendingImage() && !cur.removing()) cur.tr.gone('ほかの端末で、この企画の画像が外されました。説明を保存するには、画像を選んでください。');
        }
      }
    };
    s.openFor = flow.openNow;
    s.assets = function (a) {
      // (a view built again since: this one is gone)
      if (sections.indexOf(s) < 0) return;
      s.node.hidden = !a;
      if (s.chip) s.chip.hidden = !a;
      if (s.tab) s.tab.hidden = !a;
      // (the tab of a section that goes away gives way to the first one)
      if (!a && curTab === s.key) showTab(firstTab());
      // (the tab asked for before the images were known: 企画の画像 kept from before a reload)
      if (a && wantTab === s.key) showTab(s.key);
      chipNow();
    };
    return s;
  }

  // The square of the image: drag (or pinch) to move it, the slider and the buttons to zoom and move. It shows exactly the
  // part that will be saved, and the card beside it as visitors will see it.
  function cropper(img, p) {
    var iw = img.naturalWidth, ih = img.naturalHeight, m = Math.min(iw, ih);
    // a smaller copy for drawing while the admin moves it; the saved square is cut from the full picture
    var k = Math.min(1, 1600 / Math.max(iw, ih));
    var work = doc.createElement('canvas');
    work.width = Math.max(1, Math.round(iw * k));
    work.height = Math.max(1, Math.round(ih * k));
    work.getContext('2d').drawImage(img, 0, 0, work.width, work.height);
    var st = { z: 1, cx: iw / 2, cy: ih / 2 }, ZMAX = 4;
    var cv = el('canvas', { class: 'adm-crop-cv', 'aria-hidden': 'true' });
    var frame = el('div', { class: 'adm-crop', role: 'img', 'aria-label': '保存する範囲（正方形）。ドラッグで位置を、下のスライダーで大きさを変えられます。' }, [cv, el('span', { class: 'adm-crop-grid', 'aria-hidden': 'true' })]);
    var zid = nid('z');
    var zoom = el('input', { type: 'range', id: zid, class: 'adm-range', min: '1', max: String(ZMAX), step: '0.05', value: '1' });
    function zbtn(label, f) { var b = el('button', { type: 'button', class: 'btn adm-ibtn', 'aria-label': label }, f); return b; }
    var zout = zbtn('縮小', el('span', { 'aria-hidden': 'true', text: '−' })), zin = zbtn('拡大', el('span', { 'aria-hidden': 'true', text: '＋' }));
    var mv = [['画像を左へ動かす', '←', 1, 0], ['画像を上へ動かす', '↑', 0, 1], ['画像を下へ動かす', '↓', 0, -1], ['画像を右へ動かす', '→', -1, 0]].map(function (a) {
      var b = zbtn(a[0], el('span', { 'aria-hidden': 'true', text: a[1] }));
      b.addEventListener('click', function () { move(a[2], a[3]); });
      return b;
    });
    var card = inJa(function () { return G.projectCard(p); });
    // a picture of a card, not one of the guide's cards: live.js must not draw on it, and it cannot be used
    card.removeAttribute('data-pid');
    card.setAttribute('inert', '');
    card.setAttribute('aria-hidden', 'true');
    card.classList.add('adm-pvcard');
    var media = card.querySelector('.card-media');
    var pv = el('canvas', { class: 'lv-img' });
    if (media) { $$('img', media).forEach(function (n) { media.removeChild(n); }); media.classList.add('has-img'); media.appendChild(pv); }
    var node = el('div', { class: 'adm-cropper' }, [
      frame,
      el('div', { class: 'adm-ctrl' }, [
        el('label', { for: zid, class: 'adm-label', text: '大きさ' }),
        el('div', { class: 'adm-zoomrow' }, [zout, zoom, zin]),
        el('div', { class: 'adm-moverow', role: 'group', 'aria-label': '位置' }, mv)
      ]),
      el('div', { class: 'adm-pvbox' }, [el('p', { class: 'adm-hint', text: 'カードでの見え方' }), el('div', { class: 'cards' }, card)])
    ]);
    function side() { return m / st.z; }
    function clampAll() {
      st.z = Math.min(ZMAX, Math.max(1, st.z));
      var h = side() / 2;
      st.cx = Math.min(iw - h, Math.max(h, st.cx));
      st.cy = Math.min(ih - h, Math.max(h, st.cy));
    }
    function rect() { var sd = side(); return { x: st.cx - sd / 2, y: st.cy - sd / 2, s: sd }; }
    function paint(c, px) {
      if (c.width !== px) { c.width = px; c.height = px; }
      var r = rect(), x = c.getContext('2d');
      x.fillStyle = '#ffffff';
      x.fillRect(0, 0, px, px);
      x.drawImage(work, r.x * k, r.y * k, r.s * k, r.s * k, 0, 0, px, px);
    }
    var raf = 0, stopped = false;
    function draw() {
      if (stopped) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 3);
      paint(cv, Math.max(1, Math.round((frame.clientWidth || 280) * dpr)));
      paint(pv, Math.max(1, Math.round(((media && media.clientWidth) || 66) * dpr)));
      var r = rect();
      frame.setAttribute('data-crop', [Math.round(r.x), Math.round(r.y), Math.round(r.s)].join(' '));
      zoom.value = String(st.z);
      zoom.setAttribute('aria-valuetext', st.z.toFixed(1) + '倍');
    }
    function soon() { if (!raf) raf = window.requestAnimationFrame(function () { raf = 0; draw(); }); }
    function setZoom(z) { st.z = z; clampAll(); soon(); }
    function move(dx, dy) { var step = side() * 0.08; st.cx += dx * step; st.cy += dy * step; clampAll(); soon(); }
    zoom.addEventListener('input', function () { setZoom(parseFloat(zoom.value) || 1); });
    zout.addEventListener('click', function () { setZoom(st.z / 1.2); });
    zin.addEventListener('click', function () { setZoom(st.z * 1.2); });
    // drag with one finger (or the mouse), pinch with two
    var ptrs = {};
    frame.addEventListener('pointerdown', function (e) {
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { frame.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      e.preventDefault();
    });
    frame.addEventListener('pointermove', function (e) {
      var q = ptrs[e.pointerId];
      if (!q) return;
      var ids = Object.keys(ptrs);
      if (ids.length === 1) {
        var per = side() / (frame.clientWidth || 1);
        st.cx -= (e.clientX - q.x) * per;
        st.cy -= (e.clientY - q.y) * per;
      } else if (ids.length === 2) {
        var o = ptrs[ids[0] === String(e.pointerId) ? ids[1] : ids[0]];
        var d0 = Math.sqrt(Math.pow(q.x - o.x, 2) + Math.pow(q.y - o.y, 2)), d1 = Math.sqrt(Math.pow(e.clientX - o.x, 2) + Math.pow(e.clientY - o.y, 2));
        if (d0 > 0) st.z = st.z * d1 / d0;
      }
      q.x = e.clientX;
      q.y = e.clientY;
      clampAll();
      soon();
    });
    function up(e) { delete ptrs[e.pointerId]; }
    frame.addEventListener('pointerup', up);
    frame.addEventListener('pointercancel', up);
    frame.addEventListener('wheel', function (e) { e.preventDefault(); setZoom(st.z * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); }, { passive: false });
    window.addEventListener('resize', soon);
    return {
      node: node, img: img, rect: rect, draw: draw, focusTarget: zoom,
      stop: function () { stopped = true; window.removeEventListener('resize', soon); }
    };
  }
  // the chosen square at 600 x 600: WebP where the browser can write it, else JPEG, quality about 0.82, under about
  // 150 KB. Drawing it anew leaves the photo's own data (its place and time) behind.
  function encode(img, r) {
    var c = doc.createElement('canvas');
    c.width = OUT;
    c.height = OUT;
    var x = c.getContext('2d');
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, OUT, OUT);
    if ('imageSmoothingQuality' in x) x.imageSmoothingQuality = 'high';
    x.drawImage(img, r.x, r.y, r.s, r.s, 0, 0, OUT, OUT);
    function blob(type, q) {
      return new Promise(function (resolve) {
        if (typeof c.toBlob === 'function') c.toBlob(resolve, type, q); else resolve(null);
      });
    }
    function fit(type, b, q) {
      if (!b) throw { outcome: 'bug', code: 'encode', message: '画像を準備できませんでした。別の画像でお試しください。' };
      if (b.size <= MAX_BYTES || q <= 0.45) return b;
      return blob(type, q - 0.12).then(function (n) { return fit(type, n, q - 0.12); });
    }
    return blob('image/webp', 0.82).then(function (b) {
      if (b && b.type === 'image/webp') return fit('image/webp', b, 0.82);
      return blob('image/jpeg', 0.82).then(function (j) { return fit('image/jpeg', j, 0.82); });
    });
  }

  /* ================================================================ who sees what */
  // what 表示される範囲 says of the board (none where there is no board)
  function boardAbout() {
    if (!boardSec) return [];
    var out = [
      '掲示板の文実業務連絡と文実ヘルプ依頼は、総務と各セクションのサブリーダーだけに表示されます。企画団体の質問は、総務・各セクションのサブリーダーと、その企画の企画責任者に表示されます。「全体公開」にした質問は、企画責任者全員に表示されます。訪問者には表示されません。',
      '総務と各セクションのサブリーダーは、企画団体の代わりに質問を記録できます。その質問には「代理で記録」と、記録した人の名前を表示します。',
      'セクションのサブリーダーが書くヘルプ依頼の依頼元は、そのセクションになります（技術セクションサブリーダーは、総務と同じく選べます）。',
      'セクションのサブリーダー（技術セクションを除く）が書く業務連絡の送信先は、全体か自分のセクションです。ほかのセクションあての連絡も読めます。',
      'スレッドを削除できるのは、投稿した本人（返信が付く前）と総務です。「掲示板をすべて削除」は総務だけが使えます。削除したスレッドは掲示板から消えますが、だれがいつ削除したかとともに記録として残り、書き出しに「削除済み」として含まれます。',
      '掲示板の内容は、文化祭の後も消さずに残します。',
      '新しい投稿は、管理画面を開いている間だけ確かめます。ページを閉じている時や画面が消えている時には届きません。急ぎの依頼は、電話や無線でも伝えてください。',
      '新しいヘルプ依頼が届いた時の音は、総務と技術セクションサブリーダーの端末で「音を出す」を選んだ時だけ鳴ります。',
      '掲示板を表示している間は、操作がなくても2時間はロックしません。'
    ];
    if (SB) return out.concat([
      'お試し版の掲示板は、このブラウザにだけ保存されます。「役割を試す」で役割を変えると、その役割に見える掲示板になります。投稿者の名前は「総務（お試し）」などの仮の名前です。',
      '既読のしるしは、役割ごとにこのブラウザに記録します。'
    ]);
    return out.concat([
      '掲示板の保存先は、このガイドの編集者だけが読み書きできます。企画責任者も編集者のため、文実業務連絡と文実ヘルプ依頼を企画責任者に見せないのは、この管理画面の働きです。編集者は、技術的にはすべての掲示板を読み書きできます。',
      '既読のしるしはメンバーごとに記録し、どの端末でも同じになります。'
    ]);
  }
  function aboutSection() {
    var s = section('about', '表示される範囲', null);
    // the GitHub copy: on a wide screen, the box that says where it saves stands in a tab of its own here (moved in by
    // placeAll); on a phone it stays at the top of the view as before
    if (GH) s.node.appendChild(part(s, 'gh', '保存先（GitHub）', []));
    s.node.appendChild(part(s, 'about', '表示される範囲', [el('h3', { class: 'adm-sub adm-wideonly', text: '表示される範囲' }), el('ul', { class: 'note-list adm-about' }, (GH ? GH.about() : (SB ? [
      'お試し版です。ここで保存した内容は、このブラウザの中にだけ保存され、このブラウザで開いたガイドの画面（同じブラウザのほかのタブも）にだけ表示されます。',
      '本番のガイド（claude.ai で公開しているガイドと GitHub Pages のコピー）には、何も保存されず、何も反映されません。ほかの人の端末にも表示されません。',
      '画像は1枚300KBまで、お試しの変更は全部で約400万文字分まで保存できます（ブラウザによっては、もっと少なくなります）。いっぱいになったときは、何も保存せずにそのことをお知らせします。',
      'お試し版では「英訳を作成」は使えません。英語の欄には直接入力できます。',
      '上の「役割を試す」で、総務・各セクションのサブリーダー・企画責任者のそれぞれに見える管理画面を試せます。お試し版にはログインがないため、メンバーの登録とパスワードの変更は試せません。',
      '上の「お試しの変更をすべて消す」で、お試しで保存した内容をすべて消して、パンフレットのとおりの表示に戻せます。'
    ] : [
      'ここで保存した内容は、claude.ai にログインしてこのガイドを開いている方に、すぐに表示されます。',
      'ログインしていない方や、claude.ai の外で開いたガイド（1つのファイルにまとめたものなど）には、パンフレットの内容だけが表示されます。',
      '企画の画像は、ガイドの所有者と別の組織の方には表示されないことがあります。そのときは、画像がないときと同じ表示になります。',
      '非表示にしたお知らせも、ガイドを開ける方ならデータとして読み取れます。公開できない内容は、ここに保存しないでください。',
      langOffered() ? '訪問者についての情報は保存しません。お気に入り、既読のお知らせ、選んだ言語は、それぞれの端末の中にだけ記録されます。'
        : '訪問者についての情報は保存しません。お気に入りと既読のお知らせは、それぞれの端末の中にだけ記録されます。',
      'この管理画面を使えるのは、このガイドの所有者と編集者です。所有者は、claude.ai の共有メニューで編集者を追加できます。'
    ].concat(membersOn() ? [
      '管理画面に入れるのは、このガイドの編集者のうち、メンバーに登録された人です。ログインIDとパスワードは、編集者の間で使う画面と権限を分けるためのものです。権限（総務・各セクションのサブリーダー・企画責任者。技術セクションサブリーダーは総務と同じ権限）による制限はこの管理画面が守るもので、編集者は技術的には、この画面を通さずに、すべての内容（メンバーの一覧も）を書き換えられます。',
      'メンバーのパスワードは、元に戻せない形（ハッシュ）にして、このガイドの編集者だけが読めるデータに保存しています。パスワードそのものは保存しません。編集者はこのハッシュを読めるため、ほかで使っているパスワード（GitHub のガイドを含む）と同じものは使わないでください。',
      '再読み込みしたときや、ページを開き直したときは、もう一度ログインします。'
    ] : M ? ['メンバーがまだ登録されていません。「メンバー」で最初の総務を登録すると、この後は、編集者もログインIDとパスワードで管理画面に入るようになります。'] : [])).concat(boardAbout())).map(function (t) { return el('li', { text: t }); }))]));
    s.draw = function () {};
    return s;
  }

  /* ================================================================ メンバー（ログインIDとパスワード、権限） */
  // Who may use the view, and what each may change: S/work/members/DESIGN.md. The members' list lives on GitHub in
  // data/members.json (admin-github.js) and on the platform in members/<id> (LIVE.roster, platformMembers below); both
  // give the same interface, window.ADMIN_MEMBERS (M). Before the first 総務 is registered ('legacy'), the view opens as
  // before (the platform: an editor; GitHub: the shared password and this device's token) and offers to register one.
  // The limits of 権限 are kept by this view (and by LIVE.limitTo, asked before every write): not by the store.
  var MC = window.MEMBERS_CRYPTO || null;
  var RL = L.roles;
  function roleWord(r) { return RL.word(r); }
  var PICK_HINT = '企画責任者は、ここで選んだ企画の状況・掲載内容の修正・企画の画像（とステージ）だけを編集できます。';
  var SAME_PW = 'いまのパスワードと同じです。別のパスワードを決めてください。';
  var PW_HINT = GH ? '8文字以上。名前やログインIDを含めず、ほかで使っているパスワードとは別のものにしてください。' : '8文字以上。名前やログインIDを含めず、ほかで使っているパスワード（もう一方のガイドを含む）とは別のものにしてください。';
  var TEST = window.__LIVE_TEST || {};
  var IDLE_MS = TEST.idleMs > 0 ? TEST.idleMs : 30 * 60000;
  // while the board shows, the view waits 2 hours before it locks (the staff keep it open to wait for requests)
  var BOARD_IDLE_MS = TEST.boardIdleMs > 0 ? TEST.boardIdleMs : 2 * 60 * 60000;
  var boardSec = null;
  function boardShowing() {
    if (!boardSec || !boardSec.node.isConnected) return false;
    if (isWide()) return curTab === 'board';
    var r = boardSec.node.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  }
  var viewWho = null;          // the member this view was built for (null: no members yet, or no members' list)
  var imgPid = null;           // the project whose image editor is open (LIVE.limitTo's question for the files)
  var lockReason = '';         // the words for the login form after a lock
  var lockedNow = false;       // the gate comes after a lock: its heading takes the focus
  var flash = null;            // words for a section of the view about to be built ({ key, text }): said there once

  function projNames(ids, max) {
    var ps = (ids || []).map(function (id) { return G.projById[id]; }).filter(Boolean);
    if (!ps.length) return '（見つからない企画）';
    var shown = ps.slice(0, max || 3).map(pname).join('、');
    return ps.length > (max || 3) ? shown + ' ほか' + (ps.length - (max || 3)) + '件' : shown;
  }
  function membersOn() { return !!M && M.mode() === 'members'; }
  function myRole() { return viewWho ? viewWho.role : 'legacy'; }
  function full() { return myRole() !== 'proj'; }
  function mine(pid) { return !viewWho || viewWho.role !== 'proj' || viewWho.projects.indexOf(pid) >= 0; }
  // the trial: no members and no login; the view is built for the role chosen in 「役割を試す」 (SANDBOX.role()), and
  // its limits are kept as for a member of that role (LIVE.limitTo included). No メンバー or パスワード tab: no logins
  // (the サブリーダー of before the sections, kept from an earlier visit: 'sub', never 総務)
  function sbRole(word) { for (var i = 0; i < RL.choices.length; i++) if (RL.word(RL.choices[i]) === word) return RL.choices[i]; return word === RL.word('sub') ? 'sub' : 'soumu'; }
  function sbWho() {
    if (!SB) return null;
    var r = SB.role();
    return { e: 'sandbox', name: 'お試し', role: sbRole(r.role), projects: r.projectId ? [r.projectId] : [], trial: true };
  }
  function sbWhoText() {
    var r = SB.role(), p = r.projectId ? G.projById[r.projectId] : null;
    return r.role + (p ? '・担当: ' + pname(p) : '');
  }
  var perfPid = null;
  function pidOfPerf(key) {
    if (!perfPid) { perfPid = {}; L.performances().forEach(function (pf) { perfPid[pf.key] = pf.pid; }); }
    return perfPid[key] || null;
  }
  // the question LIVE.limitTo asks before each write of this page (body: what a member's document would become)
  function allowedPath(path, body, was) {
    path = String(path);
    if (path === 'asset') return full() || (!!imgPid && mine(imgPid));
    var i = path.indexOf('/'), col = i > 0 ? path.slice(0, i) : path, id = i > 0 ? path.slice(i + 1) : '';
    if (col === 'members') return !viewWho ? (!!M && M.kind === 'platform' && M.state().n === 0 && !M.state().bad) : RL.soumuLike(viewWho.role) || ownPwOnly(path, body);
    if (/^bd/.test(col)) return boardAllowed(col, id, body, was);
    if (full()) return true;
    if (col === 'status' || col === 'edits' || col === 'images') return mine(id);
    if (col === 'stage') { var pid = pidOfPerf(id); return !!pid && mine(pid); }
    return false;
  }
  function denyAll() { return false; }
  // the board (admin-board.js): 文実業務連絡 and 文実ヘルプ依頼 for 総務 and the サブリーダー; 企画団体 for them and for a
  // 企画責任者 on their own projects' questions and on questions open to everyone; each
  // member writes their own marks of what was read only
  function boardAllowed(col, id, body, was) {
    var me = boardWho();
    // (a 総務 also moves the marks of a member whose 権限 changed, and removes them all with the board: DESIGN §4.1)
    if ((col === 'bdseen' || col === 'bdqseen') && me.role === 'soumu' && full()) return true;
    if (col === 'bdseen') return full() && id === me.m;
    if (col === 'bdqseen') return id === me.m;
    if (col === 'bdmsg' || col === 'bdhelp' || col === 'bdqa') { var t = threadDelOk(col, body, was, me); if (t !== null) return t; }
    if (col === 'bdmsg') return full() && msgToOk(body, was, me);
    if (col === 'bdhelp' || col === 'bdqok') return full();
    if (col !== 'bdqa') return false;
    if (full()) return true;
    return !!body && typeof body === 'object' && (mine(body.qpid) || body.vis === 'all');
  }
  function isRec(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  // the deletion of a thread: it is kept as a record (del: { by, at }; all: 「掲示板をすべて削除」). Deletes: who posted it
  // (while it has no reply; a 企画責任者 on their own project's question) and 総務 (not 技術セクションサブリーダー);
  // 「掲示板をすべて削除」 and a removal of the document itself: 総務 only. A deleted thread is not written again.
  // null: not a deletion (the other rules decide)
  function threadDelOk(col, body, was, me) {
    var boss = me.role === 'soumu' && full();
    if (body === null) return boss;
    if (!isRec(body)) return false;
    var wasDel = isRec(was) && isRec(was.del);
    if (wasDel) return false;
    // (a thread kept: who posted it stays, and only a 総務 takes another's reply off (a reply is deleted by its del
    // mark, kept); else a thread made one's own first, then deleted, would pass)
    if (isRec(was)) {
      if (isRec(was.by) && (!isRec(body.by) || body.by.m !== was.by.m)) return false;
      var br = isRec(body.replies) ? body.replies : {};
      if (!boss && isRec(was.replies) && Object.keys(was.replies).some(function (k) { return !(k in br); })) return false;
      if (!boss && !repliesOk(br, isRec(was.replies) ? was.replies : {}, me)) return false;
    }
    if (!isRec(body.del)) return null;
    // (the record says who deleted it: the member logged in, with their own 権限)
    if (!isRec(body.del.by) || body.del.by.m !== me.m || body.del.by.role !== me.role) return false;
    if (body.del.all === true) return boss;
    if (boss) return true;
    if (!isRec(was) || !isRec(was.by) || was.by.m !== me.m || Object.keys(isRec(was.replies) ? was.replies : {}).length) return false;
    return col === 'bdqa' ? full() || mine(was.qpid) : full();
  }
  // the replies a member who is not 総務 writes (br: as the thread would become; wr: as it is): another's reply stays as
  // it is (not emptied to null, not rewritten), except that 技術セクションサブリーダー hides it (as 「隠す」: its text
  // emptied, the del mark theirs); one's own reply stays one's own. A new reply is not asked here
  function sameJson(a, b) {
    if (a === b) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    var ka = Object.keys(a), kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    return ka.every(function (k) { return Object.prototype.hasOwnProperty.call(b, k) && sameJson(a[k], b[k]); });
  }
  function repliesOk(br, wr, me) {
    var k, w, r;
    for (k in br) {
      if (!Object.prototype.hasOwnProperty.call(br, k)) continue;
      w = wr[k]; r = br[k];
      if (!Object.prototype.hasOwnProperty.call(wr, k)) continue;
      if (!isRec(w) || !isRec(w.by)) { if (!sameJson(r, w)) return false; continue; }
      if (!isRec(r) || !isRec(r.by) || r.by.m !== w.by.m) return false;
      if (w.by.m === me.m || sameJson(r, w)) continue;
      // (hidden, as delReply writes it: LB.merge(prev, { body: '', del }), the del mark theirs)
      if (!RL.soumuLike(me.role) || isRec(w.del) || r.body !== '' || !isRec(r.del) || !isRec(r.del.by) || r.del.by.m !== me.m) return false;
    }
    return true;
  }
  // 送信先 of a 業務連絡: a section's サブリーダー (not 技術) sends to 全体 or their own section only (a thread kept as it
  // was may keep another 送信先: a reply to it)
  function msgToOk(body, was, me) {
    var sec = RL.section(me.role);
    if (!sec || body === null || !isRec(body)) return true;
    if (body.to === 'all' || body.to === sec) return true;
    return isRec(was) && was.to === body.to;
  }
  // who writes on the board: the member logged in; in the trial a made-up member of the role tried (their names say
  // so); before the first 総務 is registered, one shared 編集者
  function boardWho() {
    if (SB) {
      var r = SB.role(), p = r.projectId ? G.projById[r.projectId] : null;
      if (r.role === '企画責任者' && p) return { m: 'sbx-p-' + p.id, name: (p.org || p.title) + 'の企画責任者（お試し）', role: 'proj' };
      var sr = sbRole(r.role);
      if (sr !== 'soumu' && sr !== 'proj') return { m: 'sbx-' + sr, name: RL.word(sr) + '（お試し）', role: sr };
      return { m: 'sbx-soumu', name: '総務（お試し）', role: 'soumu' };
    }
    if (viewWho) return { m: String(viewWho.e), name: viewWho.name, role: viewWho.role };
    return { m: 'editor', name: '編集者', role: 'soumu' };
  }
  // 「ロック」: a post being written on the board is lost; asked first
  function lockAsk() {
    if (!boardSec || !boardSec.hasDraft || !boardSec.hasDraft()) { M.lock(''); return; }
    ask({ title: '書きかけの投稿は消えます。ロックしますか？', yes: 'ロックする' }).then(function (yes) { if (yes && M && M.loggedIn()) M.lock(''); });
  }
  // what admin-board.js is given: this view's own helpers
  function boardKit() {
    return {
      el: el, ic: ic, clear: clear, nid: nid, focusEl: focusEl, report: report, pname: pname, dayText: dayText,
      section: section, part: part, run: run, say: say, msgBox: msgBox, textField: textField, radios: radios, checkbox: checkbox,
      firstProblem: firstProblem, ask: ask, tabRow: tabRow, selectIn: selectIn, isWide: isWide,
      who: boardWho(), mine: mine, myProjects: myProjects, sandbox: SB, badge: function (n) { boardBadge(n); }
    };
  }
  // the number of unread threads: after 掲示板 in its tab and its chip (●3), and at the start of the page's title
  var boardUnread = 0, baseTitle = null;
  function boardBadge(n) {
    boardUnread = n;
    if (baseTitle === null) baseTitle = doc.title.replace(/^\(\d+\+?\) /, '');
    doc.title = (n ? '(' + (n > 99 ? '99+' : n) + ') ' : '') + baseTitle;
    if (!boardSec) return;
    [boardSec.tab, boardSec.chip].forEach(function (b) {
      if (!b) return;
      var label = b === boardSec.tab ? boardSec.tabLabel || '掲示板' : '掲示板';
      clear(b);
      b.appendChild(doc.createTextNode(label));
      if (n) b.appendChild(el('span', { class: 'bd-badge' }, [el('span', { 'aria-hidden': 'true', text: n > 99 ? '99+' : String(n) }), el('span', { class: 'vh', text: '（未読 ' + n + '件）' })]));
    });
    chipNow();
  }
  // a member who is not 総務 writes their own document only, and in it only the password (pw, mustChange, pwAt, at):
  // never their name, 所属, 権限 or projects, and never its removal
  function ownPwOnly(path, body) {
    var m = M && M.loggedIn() ? M.me() : null;
    if (!m || String(path) !== 'members/' + m.e || !body || typeof body !== 'object') return false;
    return body.name === m.name && body.login === m.login && body.org === m.org && body.role === m.role &&
      Array.isArray(body.projects) && body.projects.join(',') === m.projects.join(',');
  }
  // before the view, while a new password must be chosen: this member's own password only
  function ownDocOnly(path, body) { return ownPwOnly(path, body); }

  // ---- the platform's members (members/<id> through LIVE.roster)
  function platformMembers() {
    var R = L.roster;
    // (a login is never resumed after a reload: what an earlier version kept in this tab goes. Everything a mark there
    // could hold is readable by every editor, so it would let any of them in without a password)
    try { window.sessionStorage.removeItem('sfcfes35.admWho'); } catch (e) { /* none */ }
    var st = { status: 'loading', list: [], bad: [] }, sess = null, fns = [], off = null;
    function tell(ev) { fns.slice().forEach(function (fn) { try { fn(ev); } catch (e) { report(e); } }); }
    function byId(id) { for (var i = 0; i < st.list.length; i++) if (st.list[i].id === id) return st.list[i]; return null; }
    function pub(m) { return m ? { e: m.id, name: m.name, login: m.login, org: m.org, role: m.role, projects: m.projects.slice(), mustChange: m.mustChange, pwAt: m.pwAt, at: m.at, dup: dupOf(m.login) > 1 } : null; }
    function dupOf(login) { return st.list.filter(function (m) { return m.login === login; }).length; }
    function body(m) { return { name: m.name, login: m.login, org: m.org, role: m.role, projects: m.projects.slice(), pw: m.pw, mustChange: m.mustChange, pwAt: m.pwAt, at: m.at }; }
    // (総務 and 技術セクションサブリーダー: both may manage the members)
    function soumu(list) { return list.filter(function (m) { return RL.soumuLike(m.role); }).length; }
    function fail(code, message, outcome) { return { ok: false, outcome: outcome || 'invalid', code: code, message: message }; }
    function onList(s) {
      var was = sess ? JSON.stringify(pub(byId(sess.id))) : null;
      st = s;
      if (sess) {
        var m = byId(sess.id);
        if (!m && s.status === 'live') { lock('このアカウントは削除されています。'); return; }
        if (m && m.pwAt !== sess.pwAt) { lock('パスワードが変更されています。もう一度ログインしてください。'); return; }
        if (m && JSON.stringify(pub(m)) !== was) { tell({ type: 'me' }); return; }
        tell({ type: 'list' });
        return;
      }
      tell({ type: 'state' });
    }
    function need() { var m = sess ? pub(byId(sess.id)) : null; return m && RL.soumuLike(m.role) ? null : Promise.reject(fail('role', 'メンバーを管理する権限がありません。', 'denied')); }
    function now() { return new Date().toISOString(); }
    function login(id, pw) {
      var login = MC.normId(id);
      var cands = login ? st.list.filter(function (m) { return m.login === login; }) : [];
      if (cands.length > 1) return Promise.resolve(fail('dup', 'このログインIDが重複しています。総務に連絡してください。', 'wrong'));
      var target = cands[0] || st.list[0];
      // (an unknown ID takes as long as a wrong password)
      return MC.verifyPw(pw, target ? target.pw : '').then(function (yes) {
        if (!cands[0] || !yes) return fail('wrong', 'ログインIDかパスワードが違います。', 'wrong');
        sess = { id: cands[0].id, pwAt: cands[0].pwAt, fresh: true };
        return { ok: true, me: pub(cands[0]) };
      });
    }
    function lock(reason) {
      var had = !!sess;
      sess = null;
      if (had || reason) tell({ type: 'locked', reason: reason || '' });
    }
    function write(id, b) { return R.write(id, b).then(function () { return { ok: true }; }); }
    function add(rec, pw) {
      var no = need();
      if (no) return no;
      var login = MC.normId(rec.login);
      if (!login) return Promise.reject(fail('id', 'ログインIDは、半角の英小文字・数字・「.」「_」「-」で3〜32文字にしてください。'));
      if (dupOf(login)) return Promise.reject(fail('dup', 'このログインIDはもう使われています。'));
      if (st.list.length >= 100) return Promise.reject(fail('max', '登録できるのは100人までです。'));
      return MC.hashPw(pw).then(function (h) {
        var t = now();
        return write(R.newId(), { name: rec.name, login: login, org: rec.org, role: rec.role, projects: rec.role === 'proj' ? rec.projects : [], pw: h, mustChange: true, pwAt: t, at: t });
      });
    }
    function update(id, rec) {
      var no = need();
      if (no) return no;
      var m = byId(id);
      if (!m) return Promise.reject(fail('gone', 'このメンバーは、ほかの端末で削除されています。', 'failed'));
      if (RL.soumuLike(m.role) && !RL.soumuLike(rec.role) && soumu(st.list) <= 1) return Promise.reject(fail('last', '総務が1人だけのため、権限を変えられません。'));
      var b = body(m);
      b.name = rec.name; b.org = rec.org; b.role = rec.role; b.projects = rec.role === 'proj' ? rec.projects : []; b.at = now();
      return write(id, b);
    }
    function reset(id, pw) {
      var no = need();
      if (no) return no;
      if (id === sess.id) return Promise.reject(fail('self', 'ご自身のパスワードは「自分のパスワード」で変更してください。'));
      var m = byId(id);
      if (!m) return Promise.reject(fail('gone', 'このメンバーは、ほかの端末で削除されています。', 'failed'));
      return MC.hashPw(pw).then(function (h) {
        var b = body(m);
        b.pw = h; b.mustChange = true; b.pwAt = now(); b.at = b.pwAt;
        return write(id, b);
      });
    }
    function remove(id) {
      var no = need();
      if (no) return no;
      var m = byId(id);
      if (!m) return Promise.resolve({ ok: true });
      if (RL.soumuLike(m.role) && soumu(st.list) <= 1) return Promise.reject(fail('last', '総務が1人だけのため、削除できません。先に別の総務を追加してください。'));
      var self = id === sess.id;
      return R.remove(id).then(function () { if (self) lock('ご自身をメンバーから削除しました。'); return { ok: true }; });
    }
    function changeOwn(oldPw, newPw) {
      var m = sess ? byId(sess.id) : null;
      if (!m) return Promise.reject(fail('locked', 'ロックされています。もう一度ログインしてください。', 'denied'));
      if (oldPw !== null && oldPw === newPw) return Promise.reject(fail('samepw', SAME_PW));
      var proof = oldPw === null ? Promise.resolve(!!(sess.fresh && m.mustChange)) : MC.verifyPw(oldPw, m.pw);
      var before = sess.pwAt;
      return proof.then(function (yes) {
        if (!yes) throw fail('wrongpw', 'いまのパスワードが違います。');
        // (after a login with a password 総務 handed over: the new one must not be that one)
        return oldPw === null ? MC.verifyPw(newPw, m.pw) : false;
      }).then(function (same) {
        if (same) throw fail('samepw', SAME_PW);
        return MC.hashPw(newPw);
      }).then(function (h) {
        var b = body(byId(sess.id) || m);
        b.pw = h; b.mustChange = false; b.pwAt = now(); b.at = b.pwAt;
        // (this page's own write comes back at once: it must not read as someone else's reset)
        sess.pwAt = b.pwAt;
        sess.fresh = false;
        return write(sess.id, b).then(null, function (e) { if (sess) sess.pwAt = before; throw e; });
      });
    }
    function bootstrap(rec, pw) {
      if (sess || st.status !== 'live' || st.list.length || st.bad.length) return Promise.reject(fail('state', 'ほかの端末で先に登録されました。ページを開き直して、ログインしてください。', 'failed'));
      var login = MC.normId(rec.login);
      if (!login) return Promise.reject(fail('id', 'ログインIDは、半角の英小文字・数字・「.」「_」「-」で3〜32文字にしてください。'));
      var id = R.newId();
      return MC.hashPw(pw).then(function (h) {
        var t = now();
        sess = { id: id, pwAt: t, fresh: false };
        return write(id, { name: rec.name, login: login, org: rec.org, role: 'soumu', projects: [], pw: h, mustChange: false, pwAt: t, at: t }).then(function (r) {
          tell({ type: 'me' });
          return r;
        }, function (e) { sess = null; throw e; });
      });
    }
    // members, and not one 総務 among them (two edits at once can do that: the store has no transactions): the owner
    // of the guide chooses one
    function repair(id) {
      var m = byId(id);
      if (!m || soumu(st.list)) return Promise.resolve({ ok: true });
      var b = body(m);
      b.role = 'soumu'; b.projects = []; b.at = now();
      return write(id, b);
    }
    // documents under members/ that are not a member's record (written by hand, or by a newer version): the owner of the
    // guide removes them (with no valid member left, nobody could log in, and the view must not open as if there were no
    // members)
    function purge() {
      var ids = st.bad.slice();
      return ids.reduce(function (p, id) { return p.then(function () { return R.remove(id); }); }, Promise.resolve()).then(function () { return { ok: true }; });
    }
    return {
      kind: 'platform',
      start: function () { if (!off) off = R.watch(onList); },
      state: function () { return { status: st.status, n: st.list.length, soumu: soumu(st.list), bad: (st.bad || []).length }; },
      mode: function () { return st.status === 'live' && !st.list.length && !(st.bad || []).length && !sess ? 'legacy' : 'members'; },
      ready: function () { return st.status === 'live'; },
      me: function () { return sess ? pub(byId(sess.id)) : null; },
      list: function () {
        var m = sess ? pub(byId(sess.id)) : null;
        if (!m) return [];
        return RL.soumuLike(m.role) ? st.list.map(pub) : [m];
      },
      loggedIn: function () { return !!sess && !!byId(sess.id); },
      mustChange: function () { var m = sess ? byId(sess.id) : null; return !!(m && m.mustChange); },
      login: login, lock: lock, bootstrap: bootstrap, add: add, update: update, reset: reset, remove: remove,
      changeOwn: changeOwn, repair: repair, purge: purge, rotate: function () { return null; }, handed: function () { return null; }, token: null,
      candidates: function () { return st.list.map(pub); },
      on: function (fn) { fns.push(fn); return function () { var i = fns.indexOf(fn); if (i >= 0) fns.splice(i, 1); }; }
    };
  }
  var M = GH ? (window.ADMIN_MEMBERS || null) : (hasPlatform && L.roster && MC ? platformMembers() : null);
  if (!GH && M) window.ADMIN_MEMBERS = M;

  // ---- 30 minutes without use: the view locks itself
  var idleTimer = 0;
  function poke() {
    if (!M || !M.loggedIn() || access !== 'admin') return;
    window.clearTimeout(idleTimer);
    var onBoard = boardShowing();
    idleTimer = window.setTimeout(function () {
      if (M && M.loggedIn()) M.lock(onBoard ? '2時間操作がなかったため、ロックしました。' : '30分操作がなかったため、ロックしました。');
    }, onBoard ? BOARD_IDLE_MS : IDLE_MS);
  }
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (t) { doc.addEventListener(t, poke, { passive: true, capture: true }); });

  // ---- a password field with 表示 / 隠す (the GitHub gate's look: .agh-row, .agh-show)
  function pwField(o) {
    var id = nid('pw'), hid = nid('h');
    var input = el('input', { id: id, class: 'adm-input agh-secret', type: 'password', name: o.name || null, autocomplete: o.autocomplete || 'off',
      spellcheck: 'false', autocapitalize: 'off', 'aria-describedby': o.hint ? hid : null });
    var show = el('button', { type: 'button', class: 'btn agh-show', 'aria-controls': id, 'aria-label': o.label + 'を表示', text: '表示' });
    function shown(on) {
      input.type = on ? 'text' : 'password';
      show.textContent = on ? '隠す' : '表示';
      show.setAttribute('aria-label', o.label + (on ? 'を隠す' : 'を表示'));
    }
    show.addEventListener('click', function () { shown(input.type === 'password'); });
    var row = el('div', { class: 'agh-row' }, [input, show]);
    var gen = null;
    if (o.gen) {
      gen = el('button', { type: 'button', class: 'btn adm-gen', text: '自動で作る' });
      gen.addEventListener('click', function () { input.value = MC.genPassword(); shown(true); input.dispatchEvent(new Event('input')); focusEl(input); });
      row.appendChild(gen);
    }
    var node = el('div', { class: 'adm-field' }, [el('label', { for: id, class: 'adm-label', text: o.label }), row, o.hint ? el('p', { id: hid, class: 'adm-hint', text: o.hint }) : null]);
    return { node: node, input: input, label: o.label, get: function () { return input.value; }, clear: function () { input.value = ''; shown(false); } };
  }
  // Enter in a text or password field of a group sends it, as a form would (never while an IME is composing: Japanese
  // input confirms its words with Enter); a project's search field keeps its own Enter
  function enterSends(box, btn) {
    box.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229 || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
      var t = e.target;
      if (!t || t.tagName !== 'INPUT' || /^(search|checkbox|radio|button|submit|hidden)$/.test(t.type) || t.readOnly) return;
      e.preventDefault();
      btn.click();
    });
  }
  function plainField(o) {
    var id = nid('f'), hid = o.hint ? nid('h') : null;
    var input = el('input', { id: id, class: 'adm-input', type: 'text', autocomplete: o.autocomplete || 'off', 'aria-describedby': hid, autocapitalize: o.id ? 'off' : null, spellcheck: o.id ? 'false' : null, maxlength: String(o.max || 40) });
    if (o.required) input.setAttribute('aria-required', 'true');
    var node = el('div', { class: 'adm-field' }, [el('label', { for: id, class: 'adm-label', text: o.label }), input, hid ? el('p', { id: hid, class: 'adm-hint', text: o.hint }) : null]);
    return { node: node, input: input, get: function () { return input.value.replace(/^\s+|\s+$/g, ''); }, set: function (v) { input.value = v || ''; } };
  }
  function roleSelect(label, value) {
    var id = nid('role');
    // (a new member: no 権限 chosen yet; the old サブリーダー without a section: shown as such until 総務 picks one)
    var ids = (value ? [] : ['']).concat(value === 'sub' ? ['sub'] : []).concat(RL.choices);
    var sel = el('select', { id: id, class: 'adm-input adm-select' }, ids.map(function (r) { return el('option', { value: r, text: r ? RL.word(r) : '選んでください' }); }));
    sel.value = value || '';
    // (no explanation of the roles under the choice: the user's decision 「権限の説明は不要」)
    return { node: el('div', { class: 'adm-field' }, [el('label', { for: id, class: 'adm-label', text: label }), sel]), input: sel, get: function () { return sel.value; } };
  }
  // what is wrong with a member's record, or ''
  function recordProblem(rec, needId) {
    if (!rec.name) return '名前を入力してください。';
    if (rec.name.length > 40) return '名前は40文字までにしてください。';
    if (needId && !MC.normId(rec.login)) return 'ログインIDは、半角の英小文字・数字・「.」「_」「-」で3〜32文字にしてください。';
    if (rec.org.length > 40) return '所属は40文字までにしてください。';
    if (!RL.ok(rec.role)) return '権限を選んでください。';
    if (rec.role === 'proj' && !rec.projects.length) return '企画責任者には、担当する企画を1つ以上選んでください。';
    return '';
  }
  // a member's write: as run(), without the words about GitHub Pages (the list is not shown to visitors)
  function runM(btn, msg, task, words) { words.plain = true; return run(btn, msg, task, words); }

  // ---- the login form (both copies) and the new password after a login that must choose one
  // Wrong tries, counted on this device (localStorage) and in this page (a count cleared from the storage stays here).
  // From the third, a wait before the next: 5 s, then twice as long each time, at most 60 s. M.login itself waits (it is
  // wrapped below), so calling it from the developer tools is slowed down the same way. This slows the screen only: the
  // list (GitHub: the public file; claude.ai: the hashes editors can read) can be tried elsewhere without a wait.
  var TRIES_KEY = 'sfcfes35.mbTries', loginWait = 0, triesHere = { n: 0, t: 0 };
  function mbTries() {
    var v = null;
    try { v = JSON.parse(window.localStorage.getItem(TRIES_KEY) || 'null'); } catch (e) { v = null; }
    v = v && typeof v.n === 'number' && typeof v.t === 'number' ? v : { n: 0, t: 0 };
    return v.n >= triesHere.n ? v : triesHere;
  }
  function mbWaitLeft() { var t = mbTries(); if (t.n < 3) return 0; return Math.max(0, t.t + Math.min(60000, 5000 * Math.pow(2, t.n - 3)) - Date.now()); }
  function mbWrong() { var t = mbTries(); triesHere = { n: t.n + 1, t: Date.now() }; try { window.localStorage.setItem(TRIES_KEY, JSON.stringify(triesHere)); } catch (e) { /* this page only */ } }
  function mbRight() { triesHere = { n: 0, t: 0 }; try { window.localStorage.removeItem(TRIES_KEY); } catch (e) { /* none */ } }
  function waitWords(left) { return 'ログインIDかパスワードが続けて違ったため、' + Math.ceil(left / 1000) + '秒後にもう一度お試しください。'; }
  if (M) {
    var rawLogin = M.login;
    M.login = function (id, pw) {
      var left = mbWaitLeft();
      if (left) return Promise.resolve({ ok: false, outcome: 'wait', code: 'wait', message: waitWords(left) });
      return rawLogin(id, pw).then(function (r) {
        if (r && r.ok) mbRight(); else if (r && r.outcome === 'wrong') mbWrong();
        return r;
      });
    };
  }
  function gateHead(text) { return el('h2', { class: 'adm-gate-t', tabindex: '-1', text: text }); }
  function loginUI(node, again) {
    window.clearTimeout(loginWait);
    syncHead();
    clear(node);
    node.hidden = false;
    node.className = 'adm-gate agh-gate adm-login';
    node.setAttribute('aria-busy', 'false');
    var h = gateHead('管理画面にログイン');
    var idf = plainField({ label: 'ログインID', autocomplete: 'username', id: true, max: 64 });
    idf.input.name = 'username';
    var pw = pwField({ label: 'パスワード', name: 'password', autocomplete: 'current-password' });
    var msg = el('p', { class: 'adm-msg', role: 'status' });
    var go = el('button', { type: 'submit', class: 'btn primary', text: 'ログイン' });
    var home = el('button', { type: 'button', class: 'btn', text: 'ホームへ' });
    home.addEventListener('click', function () { G.go('home'); });
    var form = el('form', { class: 'agh-form', method: 'post', action: '#admin', novalidate: true }, [idf.node, pw.node, msg, el('div', { class: 'btn-row' }, [go, home])]);
    var reason = lockReason;
    lockReason = '';
    append(node, [h,
      reason ? el('p', { class: 'adm-note adm-locked', role: 'status', text: reason }) : null,
      el('p', { text: '運営スタッフ用の画面です。総務から受け取ったログインIDとパスワードを入力してください。' }),
      form,
      el('p', { class: 'adm-hint agh-note', text: GH ? 'ログインすると、この端末からそのまま保存できます。パスワードはこの端末にもサーバーにも保存されません。忘れた場合は総務に再設定を依頼してください。'
        : '再設定が必要な場合は総務までお問い合わせください。' })]);
    var busy = false;
    function hold() {
      var left = mbWaitLeft();
      window.clearTimeout(loginWait);
      if (!left) { go.removeAttribute('aria-disabled'); return false; }
      go.setAttribute('aria-disabled', 'true');
      say(msg, waitWords(left), 'err');
      loginWait = window.setTimeout(function () { if (!busy) { go.removeAttribute('aria-disabled'); say(msg, 'もう一度お試しいただけます。', 'busy'); } }, left);
      return true;
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy || hold()) return;
      var id = idf.get(), p = pw.get();
      if (!id) { say(msg, 'ログインIDを入力してください。', 'err'); focusEl(idf.input); return; }
      if (!p) { say(msg, 'パスワードを入力してください。', 'err'); focusEl(pw.input); return; }
      busy = true;
      go.setAttribute('aria-disabled', 'true');
      node.setAttribute('aria-busy', 'true');
      say(msg, '確かめています…', 'busy');
      M.login(id, p).then(function (r) {
        busy = false;
        node.setAttribute('aria-busy', 'false');
        go.removeAttribute('aria-disabled');
        if (!node.contains(form)) return;
        if (!r.ok) {
          if (r.outcome === 'wrong' || r.outcome === 'wait') { if (hold()) { pw.clear(); focusEl(pw.input); return; } }
          say(msg, r.message, 'err');
          pw.clear();
          focusEl(r.outcome === 'wrong' ? pw.input : h);
          return;
        }
        pw.clear();
        afterLogin(node);
      }, function (er) {
        busy = false;
        node.setAttribute('aria-busy', 'false');
        go.removeAttribute('aria-disabled');
        report(er);
        say(msg, 'ログインできませんでした。もう一度お試しください。', 'err');
      });
    });
    hold();
    if (again || reason) focusEl(h);
  }
  function afterLogin(node) {
    // (the GitHub copy: a 総務 taken over from the platform, before the list there is set up: admin-github.js's step)
    if (GH && GH.setupUI && M.setupNeeded && M.setupNeeded()) { L.limitTo(denyAll); GH.setupUI(node, function () { afterLogin(node); }); return; }
    if (M.mustChange()) { newPasswordUI(node); return; }
    lockReason = '';
    setAccess('admin');
  }
  function newPasswordUI(node) {
    clear(node);
    L.limitTo(GH ? denyAll : ownDocOnly);
    node.className = 'adm-gate agh-gate adm-login';
    var m = M.me();
    var h = gateHead('新しいパスワードを決めてください');
    var user = el('input', { type: 'text', name: 'username', autocomplete: 'username', value: m ? m.login : '', hidden: true, tabindex: '-1', 'aria-hidden': 'true' });
    var a = pwField({ label: '新しいパスワード', name: 'new-password', autocomplete: 'new-password', hint: PW_HINT });
    var b = pwField({ label: '新しいパスワード（確認）', name: 'new-password-2', autocomplete: 'new-password' });
    var msg = el('p', { class: 'adm-msg', role: 'status' });
    var go = el('button', { type: 'submit', class: 'btn primary', text: '決定' });
    var out = el('button', { type: 'button', class: 'btn', text: 'ロック' });
    out.addEventListener('click', function () { M.lock(''); });
    var form = el('form', { class: 'agh-form', method: 'post', action: '#admin', novalidate: true }, [user, a.node, b.node, msg, el('div', { class: 'btn-row' }, [go, out])]);
    append(node, [h, el('p', { text: (m ? m.name + 'さん、' : '') + '総務が決めたパスワードでログインしました。管理画面を使う前に、ご自身だけが知っている新しいパスワードを決めてください（総務から受け取ったものとは別のもの）。' }), form]);
    syncHead();
    var busy = false;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      var p = a.get(), q = b.get(), me = M.me();
      var bad = MC.pwProblem(p, me ? me.login : '', me ? me.name : '');
      if (bad) { say(msg, bad, 'err'); focusEl(a.input); return; }
      if (p !== q) { say(msg, '新しいパスワードが確認と一致しません。', 'err'); focusEl(b.input); return; }
      busy = true;
      go.setAttribute('aria-disabled', 'true');
      say(msg, '保存しています…', 'busy');
      M.changeOwn(null, p).then(function () {
        busy = false;
        a.clear(); b.clear();
        lockReason = '';
        setAccess('admin');
      }, function (er) {
        busy = false;
        go.removeAttribute('aria-disabled');
        say(msg, er && er.message ? er.message : MSG_FAIL, 'err');
      });
    });
    focusEl(h);
  }

  // ---- the section メンバー (総務; before the first 総務, its registration) and 自分のパスワード (everyone)
  function ownPart(s) {
    var m = viewWho;
    var user = el('input', { type: 'text', name: 'username', autocomplete: 'username', value: m ? m.login : '', hidden: true, tabindex: '-1', 'aria-hidden': 'true' });
    var cur = pwField({ label: 'いまのパスワード', name: 'current-password', autocomplete: 'current-password' });
    var a = pwField({ label: '新しいパスワード', name: 'new-password', autocomplete: 'new-password', hint: PW_HINT });
    var b = pwField({ label: '新しいパスワード（確認）', name: 'new-password-2', autocomplete: 'new-password' });
    var msg = msgBox();
    var go = actBtn('変更する', 'primary', function (btn) {
      var me = M.me();
      if (!cur.get()) { say(msg, 'いまのパスワードを入力してください。', 'err'); focusEl(cur.input); return; }
      var bad = MC.pwProblem(a.get(), me ? me.login : '', me ? me.name : '');
      if (bad) { say(msg, bad, 'err'); focusEl(a.input); return; }
      if (a.get() !== b.get()) { say(msg, '新しいパスワードが確認と一致しません。', 'err'); focusEl(b.input); return; }
      var o = cur.get(), n = a.get();
      if (o === n) { say(msg, SAME_PW, 'err'); focusEl(a.input); return; }
      runM(btn, msg, function () { return M.changeOwn(o, n); }, { busy: '確かめています…', done: 'パスワードを変更しました。次からは新しいパスワードでログインしてください。' }).then(function (r) {
        if (r) { cur.clear(); a.clear(); b.clear(); }
        else { cur.clear(); focusEl(cur.input); }
      });
    });
    var form = el('form', { class: 'agh-form adm-ownform', method: 'post', action: '#admin', novalidate: true }, [user, cur.node, a.node, b.node, el('div', { class: 'btn-row' }, [go]), msg]);
    form.addEventListener('submit', function (e) { e.preventDefault(); go.click(); });
    enterSends(form, go);
    return part(s, 'own', '自分のパスワード', [el('h3', { class: 'adm-sub', text: '自分のパスワードを変更' }), form]);
  }
  function ownSection() {
    var s = section('own', '自分のパスワード', 'ログインに使うパスワードを変更します。パスワードはどこにも保存されません。再設定が必要な場合は総務までお問い合わせください。');
    s.node.appendChild(ownPart(s));
    s.draw = function () {};
    return s;
  }
  function bootPart(s) {
    var name = plainField({ label: '名前', max: 40, required: true, autocomplete: 'name' });
    var login = plainField({ label: 'ログインID', max: 32, id: true, autocomplete: 'username', hint: '半角の英小文字・数字・「.」「_」「-」で3〜32文字。' });
    var org = plainField({ label: '所属（任意）', max: 40, hint: '例: 文化祭実行委員会 技術セクション' });
    var a = pwField({ label: 'パスワード', name: 'new-password', autocomplete: 'new-password', hint: PW_HINT });
    var b = pwField({ label: 'パスワード（確認）', name: 'new-password-2', autocomplete: 'new-password' });
    var msg = msgBox();
    var go = actBtn('最初の総務として登録する', 'primary', function (btn) {
      var rec = { name: name.get(), login: login.get(), org: org.get(), role: 'soumu', projects: [] };
      var bad = recordProblem(rec, true) || MC.pwProblem(a.get(), rec.login, rec.name);
      if (bad) { say(msg, bad, 'err'); focusEl(!rec.name ? name.input : !MC.normId(rec.login) ? login.input : a.input); return; }
      if (a.get() !== b.get()) { say(msg, 'パスワードが確認と一致しません。', 'err'); focusEl(b.input); return; }
      var p = a.get();
      // (the view is built again for the new 総務: the words and the focus go to the members' list there)
      runM(btn, msg, function () {
        flash = { key: 'members', text: rec.name + 'さんを最初の総務として登録しました。ここで、ほかのメンバーを追加できます。' };
        return M.bootstrap(rec, p).then(null, function (e) { flash = null; throw e; });
      }, { busy: '登録しています…', done: '登録しました。' }).then(function (r) { if (r) { a.clear(); b.clear(); } });
    });
    var form = el('form', { class: 'agh-form adm-bootform', method: 'post', action: '#admin', novalidate: true }, [name.node, login.node, org.node, a.node, b.node, el('div', { class: 'btn-row' }, [go]), msg]);
    form.addEventListener('submit', function (e) { e.preventDefault(); go.click(); });
    enterSends(form, go);
    return part(s, 'boot', '最初の総務を登録', [
      el('h3', { class: 'adm-sub', text: '最初の総務を登録' }),
      el('p', { class: 'adm-bootx', text: GH
        ? 'メンバーがまだ登録されていません。最初の総務を登録すると、この後はログインIDとパスワードで入るようになり、共通のパスワードでは入れなくなります。いまこの端末で使っている GitHub のトークンは、メンバーのパスワードで開ける形に暗号化して保存され、この端末からは消えます。'
        : 'メンバーがまだ登録されていません。最初の総務を登録すると、この後は、このガイドの編集者も、ログインIDとパスワードで管理画面に入るようになります。' }),
      form]);
  }
  // why the token is to be replaced, and how (both the list and the token's part say it)
  function rotateWords(r) {
    if (!r) return '';
    var a = [];
    if (r.why.indexOf('del') >= 0) a.push('削除したメンバーは、いまの GitHub のトークンを見たことがあります。');
    if (r.why.indexOf('reset') >= 0) a.push('再設定の前のパスワードは、git の履歴に残るメンバーの一覧の古い版を開けるため、いまのトークンを読み取れます。');
    return a.join('') + 'トークンを差し替えてください。先に GitHub でいまのトークンを削除（Delete）し、そのあと新しいトークンを作って「GitHub のトークン」で登録します。';
  }
  function handedWords(h) {
    if (!h) return '';
    return h.all ? '全員が自分のパスワードを決めました。最初のパスワードは、git の履歴に残る古い版を開けるため、トークンを差し替えてください（先に GitHub でいまのトークンを削除してから登録します）。'
      : '最初のパスワードのままのメンバーがいます。最初のパスワードは、本人が変えた後も git の履歴に残る古い版を開けるため、全員が自分のパスワードを決めたら、トークンを差し替えてください。';
  }
  function tokenPart(s) {
    var stateLine = el('p', { class: 'adm-current adm-tokstate' });
    var warn = el('p', { class: 'adm-note adm-rotate', role: 'status', hidden: true });
    var soft = el('p', { class: 'adm-hint adm-handed', hidden: true });
    var steps = el('ol', { class: 'agh-steps adm-toksteps' }, [
      'GitHub で、いまのトークンを削除します（Settings → Developer settings → Fine-grained tokens → いまのトークン → Delete）。',
      '新しいトークンを作ります（下の「トークンの作り方」）。',
      '新しいトークンを下に貼り付けて「確かめて登録」を押します。トークンを開けるメンバーの名前が出るので、確かめてから登録します。'
    ].map(function (t) { return el('li', { text: t }); }));
    var tf = pwField({ label: '新しいトークン', name: 'gh-token', autocomplete: 'off', hint: 'このガイドのリポジトリだけを選び、Contents を Read and write にした fine-grained token（github_pat_ で始まる文字列）。有効期限は文化祭が終わった少しあとの日にしてください。' });
    tf.input.setAttribute('data-lpignore', 'true');
    var msg = msgBox();
    var go = el('button', { type: 'button', class: 'btn primary', text: '確かめて登録' });
    function idle() { go.removeAttribute('aria-disabled'); }
    go.addEventListener('click', function () {
      if (go.getAttribute('aria-disabled') === 'true') return;
      var t = tf.get().trim();
      if (!t) { say(msg, 'トークンを入力してください。', 'err'); focusEl(tf.input); return; }
      go.setAttribute('aria-disabled', 'true');
      say(msg, 'GitHub に確かめています…', 'busy');
      M.token.check(t).then(function (r) {
        // who will be able to open it: 総務 sees the names first (a name that should not be there: someone has written
        // the list, and the token must not go to them)
        var names = r.recipients.map(function (m) { return m.name + '（' + m.login + '・' + roleWord(m.role) + '）'; }).join('、');
        say(msg, '');
        return ask({ title: 'このトークンを登録しますか？', text: 'このトークンを開けるのは、次の' + r.recipients.length + '人です: ' + names + '。知らない人や、削除したはずの人がいる場合は、登録しないでください（メンバーの一覧が書き換えられています）。', yes: '登録する', back: go }).then(function (yes) {
          if (!yes) {
            return M.token.cancel().then(function () { idle(); say(msg, '登録をやめました。', ''); draw(); });
          }
          say(msg, '登録しています…', 'busy');
          return M.token.set(t, r.recipients.map(function (m) { return m.e; })).then(function () {
            tf.clear();
            idle();
            say(msg, 'トークンを登録しました。メンバー全員がこのトークンで保存します。', 'ok');
            draw();
            syncActs();
            syncBar();
          });
        });
      }).then(null, function (er) {
        idle();
        say(msg, er && er.message ? er.message : MSG_FAIL, 'err');
        draw();
        focusEl(tf.input);
      });
    });
    enterSends(tf.node, go);
    function draw() {
      var t = M.token.status() || {};
      stateLine.textContent = !t.set ? '登録されていません。' : t.ok ? '登録済み（' + (t.who ? t.who + ' のトークン、' : '') + '確認済み）' : '登録されているトークンが使えません。新しいトークンを登録してください。';
      var r = M.rotate();
      warn.hidden = !r;
      warn.textContent = rotateWords(r);
      var h = r ? null : M.handed();
      soft.hidden = !h;
      soft.textContent = handedWords(h);
    }
    draw();
    var node = part(s, 'token', 'GitHub のトークン', [
      el('h3', { class: 'adm-sub', text: 'GitHub のトークン' }), stateLine, warn, soft,
      el('p', { class: 'adm-hint', text: 'トークンを差し替える手順:' }), steps,
      tf.node,
      GH && GH.howTo ? GH.howTo() : null,
      el('div', { class: 'btn-row' }, [go]), msg,
      el('p', { class: 'adm-hint', text: 'トークンはメンバーのパスワードで開ける形に暗号化して、リポジトリの data/members.json に保存します。トークンそのものは画面に表示しません。古いトークンがまだ使える間は、新しいトークンを登録できません。' })]);
    return { node: node, draw: draw };
  }
  function membersSection() {
    var legacy = !viewWho;
    var s = section('members', 'メンバー', legacy ? '管理画面にログインできる人（メンバー）と、その権限を管理します。まず、最初の総務を登録してください。' : '');
    if (legacy) {
      s.node.appendChild(bootPart(s));
      s.draw = function () {};
      return s;
    }
    var warn = el('p', { class: 'adm-note adm-rotate', role: 'status', hidden: true });
    var soft = el('p', { class: 'adm-hint adm-handed', hidden: true });
    var badLine = el('p', { class: 'adm-note adm-mbad', role: 'status', hidden: true });
    // (the GitHub copy: members taken over from the platform who have not joined there yet)
    var pendLine = el('p', { class: 'adm-note adm-mpend', hidden: true });
    var cid = nid('cap');
    var tbody = el('tbody');
    var table = el('table', { class: 'adm-mtable', 'aria-labelledby': cid }, [
      el('colgroup', null, ['name', 'id', 'org', 'role', 'proj', 'ops'].map(function (c) { return el('col', { class: 'adm-mc-' + c }); })),
      el('thead', null, el('tr', null, ['名前', 'ログインID', '所属', '権限', '担当する企画', '操作'].map(function (t) { return el('th', { scope: 'col', text: t }); }))),
      tbody
    ]);
    var listMsg = msgBox();
    var given = el('div', { class: 'adm-given', hidden: true });
    var open = null, dirty = false;   // open: { e, kind: 'edit' | 'reset' }

    // the row that adds a member: the same columns as the table
    var aName = plainField({ label: '名前', max: 40, required: true });
    var aId = plainField({ label: 'ログインID', max: 32, id: true });
    var aOrg = plainField({ label: '所属', max: 40 });
    var aRole = roleSelect('権限', '');
    // (another person's password: a password manager must not keep it as 総務's own)
    var aPw = pwField({ label: '最初のパスワード', name: 'member-first-pw', autocomplete: 'off', gen: true });
    aPw.input.setAttribute('data-lpignore', 'true');
    var aPick = picker(10, function () {}, { label: '担当する企画（1〜10件）', hint: PICK_HINT });
    var addMsg = msgBox();
    var addBtn = actBtn('追加する', 'adm-danger adm-addbtn', doAdd);
    var pickBox = el('div', { class: 'adm-madd-pick', hidden: true }, [aPick.node]);
    var addForm = el('div', { class: 'adm-madd', role: 'group', 'aria-label': 'メンバーを追加' }, [aName.node, aId.node, aOrg.node, aRole.node, aPw.node, pickBox, el('div', { class: 'adm-madd-go' }, [addBtn])]);
    aRole.input.addEventListener('change', function () { pickBox.hidden = aRole.get() !== 'proj'; addForm.classList.toggle('is-proj', aRole.get() === 'proj'); });
    enterSends(addForm, addBtn);
    // words of an earlier try go once something is typed again
    addForm.addEventListener('input', function () { if (/\berr\b/.test(addMsg.className)) say(addMsg, ''); });

    append(s.node, [
      part(s, 'list', 'メンバーの一覧', [el('h3', { id: cid, class: 'adm-sub', tabindex: '-1', text: 'メンバーの一覧' }), warn, soft, badLine, pendLine, listMsg, el('div', { class: 'adm-mwrap' }, table), given,
        el('h3', { class: 'adm-sub adm-madd-h', text: 'メンバーを追加' }), addForm, addMsg]),
      ownPart(s)
    ]);
    var tok = null;
    if (M.token) { tok = tokenPart(s); s.node.appendChild(tok.node); }

    // the password given to a new member (or set again): shown once, in a field of its own, until the admin leaves
    function showGiven(who, pw, words, reset) {
      clear(given);
      var id = nid('given');
      var f = el('input', { id: id, class: 'adm-input adm-given-pw', type: 'text', readonly: true, autocomplete: 'off', spellcheck: 'false' });
      f.value = pw;
      var copy = el('button', { type: 'button', class: 'btn adm-small', text: 'コピー' });
      var cmsg = el('span', { class: 'adm-hint', role: 'status' });
      copy.addEventListener('click', function () {
        f.select();
        var done = function () { cmsg.textContent = 'コピーしました。'; };
        try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(f.value).then(done, function () { try { doc.execCommand('copy'); done(); } catch (e) { /* select it */ } }); return; } } catch (e) { /* below */ }
        try { doc.execCommand('copy'); done(); } catch (e) { cmsg.textContent = '選択しました。コピーしてください。'; }
      });
      append(given, [el('p', { class: 'adm-given-t', text: words }), el('label', { for: id, class: 'adm-label', text: who + 'さんの' + (reset ? '新しい' : '最初の') + 'パスワード（次の操作をするか、この画面を離れると消えます）' }), el('div', { class: 'agh-row' }, [f, copy]), cmsg,
        el('p', { class: 'adm-hint', text: 'コピーした場合は、伝え終わったら、ほかの文字をコピーしてクリップボードから消してください。' })]);
      given.hidden = false;
    }
    s.forget = function () { clear(given); given.hidden = true; aPw.clear(); };
    // a new step: the password shown for the last one, and the words of the last one, go
    function fresh() { clear(given); given.hidden = true; say(addMsg, ''); say(listMsg, ''); }
    s.flash = function (text) { fresh(); say(listMsg, text, 'ok'); focusEl(doc.getElementById(cid)); };

    function doAdd(btn) {
      clear(given); given.hidden = true; say(listMsg, '');
      var rec = { name: aName.get(), login: aId.get(), org: aOrg.get(), role: aRole.get(), projects: aRole.get() === 'proj' ? aPick.get() : [] };
      var p = aPw.get();
      var bad = recordProblem(rec, true);
      if (!bad && M.list().some(function (m) { return m.login === MC.normId(rec.login); })) bad = 'このログインIDはもう使われています。';
      if (!bad) bad = MC.pwProblem(p, rec.login, rec.name);
      if (bad) {
        say(addMsg, bad, 'err');
        focusEl(!rec.name ? aName.input : /ログインID/.test(bad) && !/パスワード/.test(bad) ? aId.input : /企画/.test(bad) ? pickBox.querySelector('input') : aPw.input);
        return;
      }
      runM(btn, addMsg, function () { return M.add(rec, p); }, { busy: '追加しています…', done: rec.name + 'さんを追加しました。' }).then(function (r) {
        if (!r) return;
        showGiven(rec.name, p, rec.name + 'さんを追加しました。ログインIDと最初のパスワードを本人に伝えてください。最初のログインで、本人が新しいパスワードを決めます。');
        aName.set(''); aId.set(''); aOrg.set(''); aPw.clear(); aPick.set([]);
        aRole.input.value = ''; aRole.input.dispatchEvent(new Event('change'));
        focusEl(aName.input);
      });
    }
    // who a row is, in words (a member waiting to join the GitHub copy may have no name in the list yet)
    function whoOf(m) { return m.name || '記録番号 ' + (m.mark || '') + ' の'; }
    function rowFor(m) {
      var me = viewWho && m.e === viewWho.e;
      var tr = el('tr', { 'data-key': m.e, class: me ? 'adm-me' : m.pending ? 'adm-mpending' : null });
      var nm = (m.name || '（名前は参加の手続きで入ります）') + (me ? '（あなた）' : '');
      function cell(label, kids, cls) { return el('td', { 'data-l': label, class: cls || null }, kids); }
      if (open && open.e === m.e && open.kind === 'edit') return editRows(m, tr, cell);
      var acts = el('div', { class: 'adm-mops' });
      var who = whoOf(m);
      (m.pending ? [['join', '参加の手続き', 'primary']] : []).concat([['edit', '編集', ''], ['reset', 'パスワード再設定', ''], ['del', '削除', 'adm-danger-t']]).forEach(function (a) {
        var b = el('button', { type: 'button', class: 'btn adm-small ' + a[2], 'data-act': a[0], 'aria-label': a[0] === 'edit' ? who + 'さんを編集' : a[0] === 'reset' ? who + 'さんのパスワード再設定' : a[0] === 'join' ? who + 'さんの参加の手続き' : who + 'さんを削除' }, a[1]);
        if (a[0] === 'reset' && me) b.hidden = true;
        b.addEventListener('click', function () { act(a[0], m, b); });
        acts.appendChild(b);
      });
      append(tr, [
        cell('名前', [el('b', { text: nm }), m.dup ? el('span', { class: 'adm-mwarn', text: ' IDが重複しています' }) : null,
          m.pending ? el('span', { class: 'adm-mfirst', text: '参加の手続き待ち' }) : m.mustChange ? el('span', { class: 'adm-mfirst', text: '最初のパスワードのまま' }) : null,
          GH && m.mark ? el('span', { class: 'adm-hint adm-mmark', text: '記録番号 ' + m.mark }) : null], 'adm-mname'),
        cell('ログインID', el('span', { class: 'adm-mid', text: m.login || '—' })),
        cell('所属', m.org || '—'),
        cell('権限', roleWord(m.role)),
        cell('担当する企画', m.role === 'proj' ? projNames(m.projects, 3) : 'すべて'),
        cell('操作', acts, 'adm-mopscell')
      ]);
      var rows = [tr];
      if (open && open.e === m.e && open.kind === 'reset') rows.push(resetRow(m));
      if (open && open.e === m.e && open.kind === 'join') rows.push(joinRow(m));
      return rows;
    }
    function editRows(m, tr, cell) {
      var n = plainField({ label: '名前', max: 40, required: true });
      var o = plainField({ label: '所属', max: 40 });
      var r = roleSelect('権限', m.role);
      var pk = picker(10, function () {}, { label: '担当する企画（1〜10件）', hint: PICK_HINT });
      n.set(m.name); o.set(m.org); pk.set(m.projects);
      var msg = msgBox();
      var save = actBtn('保存', 'primary', function (btn) {
        var rec = { name: n.get(), login: m.login, org: o.get(), role: r.get(), projects: r.get() === 'proj' ? pk.get() : [] };
        var bad = recordProblem(rec, false);
        if (bad) { say(msg, bad, 'err'); focusEl(!rec.name ? n.input : r.input); return; }
        runM(btn, msg, function () { return M.update(m.e, rec); }, { done: rec.name + 'さんを保存しました。' }).then(function (res) {
          if (!res) return;
          // (the 掲示板's marks of what they read go to the place of the new 権限: DESIGN §4.1)
          if (m.role !== rec.role && window.ADMIN_BOARD && window.ADMIN_BOARD.moveSeen && L.board && (!GH || L.board.available())) window.ADMIN_BOARD.moveSeen(String(m.e), m.role, rec.role).then(null, function () { /* the marks stay where they were */ });
          open = null; dirty = false; drawList(); say(listMsg, rec.name + 'さんを保存しました。', 'ok');
          focusEl(tbody.querySelector('[data-key="' + m.e + '"] [data-act="edit"]'));
        });
      });
      save.setAttribute('data-act', 'save');
      var cancel = el('button', { type: 'button', class: 'btn adm-small', 'data-act': 'cancel', text: 'やめる' });
      cancel.addEventListener('click', function () { open = null; drawList(); focusEl(tbody.querySelector('[data-key="' + m.e + '"] [data-act="edit"]')); });
      var pickBox2 = el('div', { class: 'adm-madd-pick', hidden: r.get() !== 'proj' }, [pk.node]);
      // (the column follows the 権限 chosen: the projects are chosen in the row below)
      var projCell = cell('担当する企画', m.role === 'proj' ? projNames(m.projects, 3) : 'すべて');
      r.input.addEventListener('change', function () {
        pickBox2.hidden = r.get() !== 'proj';
        projCell.textContent = r.get() === 'proj' ? (m.role === 'proj' ? projNames(m.projects, 3) + '（下で変更）' : '下で選んでください') : 'すべて';
      });
      tr.classList.add('adm-editing');
      append(tr, [cell('名前', n.node, 'adm-hasfield'), cell('ログインID', el('span', { class: 'adm-mid', text: m.login })), cell('所属', o.node, 'adm-hasfield'), cell('権限', r.node, 'adm-hasfield'),
        projCell, cell('操作', el('div', { class: 'adm-mops' }, [save, cancel]), 'adm-mopscell')]);
      var extra = el('tr', { class: 'adm-mx', 'data-for': m.e }, el('td', { colspan: '6' }, [pickBox2,
        el('p', { class: 'adm-hint', text: 'ログインIDは変えられません。変えるときは、削除してから追加し直してください。' }), msg]));
      [tr, extra].forEach(function (x) {
        enterSends(x, save);
        x.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !e.isComposing && !asking) { e.preventDefault(); cancel.click(); } });
      });
      window.setTimeout(function () { focusEl(n.input); }, 0);
      return [tr, extra];
    }
    function resetRow(m) {
      var who = whoOf(m);
      // (a member who has not joined the GitHub copy yet: their login ID is asked, as the list does not hold it)
      var lid = m.pending ? plainField({ label: who + 'さんのログインID（アーティファクト版と同じもの）', max: 32, id: true }) : null;
      var f = pwField({ label: who + 'さんの新しいパスワード', name: 'member-reset-pw', autocomplete: 'off', gen: true, hint: m.pending ? '8文字以上。再設定すると、参加の手続きは要らなくなり、このパスワードで入るようになります（アーティファクト版のパスワードでは入れなくなります）。本人は次のログインで、自分のパスワードを決め直します。' : '8文字以上。再設定すると、いまのパスワードでは入れなくなります。本人は次のログインで、自分のパスワードを決め直します。' });
      f.input.setAttribute('data-lpignore', 'true');
      var msg = msgBox();
      var go = actBtn('再設定する', 'primary', function (btn) {
        var p = f.get(), login = lid ? lid.get() : m.login;
        if (lid && !MC.normId(login)) { say(msg, 'ログインIDは、半角の英小文字・数字・「.」「_」「-」で3〜32文字にしてください。', 'err'); focusEl(lid.input); return; }
        var bad = MC.pwProblem(p, login, m.name);
        if (bad) { say(msg, bad, 'err'); focusEl(f.input); return; }
        runM(btn, msg, function () { return M.reset(m.e, p, login); }, { busy: '再設定しています…', done: who + 'さんのパスワードを再設定しました。' }).then(function (res) {
          if (!res) return;
          open = null; drawList();
          showGiven(who, p, who + 'さんのパスワードを再設定しました。新しいパスワードを本人に伝えてください。', true);
          focusEl(given.querySelector('input'));
        });
      });
      go.setAttribute('data-act', 'doreset');
      var cancel = el('button', { type: 'button', class: 'btn', text: 'やめる' });
      cancel.addEventListener('click', function () { open = null; drawList(); focusEl(tbody.querySelector('[data-key="' + m.e + '"] [data-act="reset"]')); });
      window.setTimeout(function () { focusEl(f.input); }, 0);
      var row = el('tr', { class: 'adm-mx', 'data-for': m.e }, el('td', { colspan: '6' }, [lid ? lid.node : null, f.node, el('div', { class: 'btn-row' }, [go, cancel]), msg]));
      enterSends(row, go);
      row.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !e.isComposing) { e.preventDefault(); cancel.click(); } });
      return row;
    }
    // the GitHub copy: a member taken over from the platform joins on this device (総務's). They type their own login ID
    // and the password they use on the platform (and a new one, if they must choose one); admin-github.js checks both
    // against the list, makes their keys and lets them in (M.join). The password is used once, in this page, never kept
    function joinRow(m) {
      var who = whoOf(m);
      var lid = plainField({ label: 'ログインID（アーティファクト版と同じもの）', max: 32, id: true });
      var pw = pwField({ label: 'パスワード（アーティファクト版と同じもの）', name: 'member-join-pw', autocomplete: 'off' });
      pw.input.setAttribute('data-lpignore', 'true');
      var a = m.mustChange ? pwField({ label: '新しいパスワード', name: 'member-join-new', autocomplete: 'off', hint: PW_HINT }) : null;
      var b2 = m.mustChange ? pwField({ label: '新しいパスワード（確認）', name: 'member-join-new2', autocomplete: 'off' }) : null;
      [a, b2].forEach(function (x) { if (x) x.input.setAttribute('data-lpignore', 'true'); });
      var n = plainField({ label: '名前', max: 40, required: true }), o = plainField({ label: '所属（任意）', max: 40 });
      n.set(m.name); o.set(m.org);
      var msg = msgBox();
      var go = actBtn('参加させる', 'primary', function (btn) {
        var login = lid.get(), p = pw.get(), np = a ? a.get() : null, name = n.get();
        if (!MC.normId(login)) { say(msg, 'ログインIDは、半角の英小文字・数字・「.」「_」「-」で3〜32文字にしてください。', 'err'); focusEl(lid.input); return; }
        if (!p) { say(msg, 'パスワードを入力してください。', 'err'); focusEl(pw.input); return; }
        if (!name) { say(msg, '名前を入力してください。', 'err'); focusEl(n.input); return; }
        if (name.length > 40 || o.get().length > 40) { say(msg, '名前と所属は40文字までにしてください。', 'err'); focusEl(n.input); return; }
        if (a) {
          var bad = MC.pwProblem(np, login, name);
          if (bad) { say(msg, bad, 'err'); focusEl(a.input); return; }
          if (np !== b2.get()) { say(msg, '新しいパスワードが確認と一致しません。', 'err'); focusEl(b2.input); return; }
        }
        runM(btn, msg, function () { return M.join(m.e, { login: login, pw: p, newPw: np, name: name, org: o.get() }); }, { busy: '確かめています…', done: name + 'さんが参加しました。' }).then(function (res) {
          pw.clear(); if (a) { a.clear(); b2.clear(); }
          if (!res) { focusEl(pw.input); return; }
          open = null; drawList();
          say(listMsg, name + 'さんが参加しました。次からは、ご自身の端末で、このログインIDと' + (a ? '新しいパスワード' : 'アーティファクト版と同じパスワード') + 'でログインできます。', 'ok');
          focusEl(doc.getElementById(cid));
        });
      });
      go.setAttribute('data-act', 'dojoin');
      var cancel = el('button', { type: 'button', class: 'btn', text: 'やめる' });
      cancel.addEventListener('click', function () { open = null; drawList(); focusEl(tbody.querySelector('[data-key="' + m.e + '"] [data-act="join"]')); });
      window.setTimeout(function () { focusEl(lid.input); }, 0);
      var row = el('tr', { class: 'adm-mx adm-mjoin', 'data-for': m.e }, el('td', { colspan: '6' }, [
        el('p', { class: 'adm-hint', text: who + 'さん本人に、この端末で入力してもらってください。パスワードはこの画面で一度だけ使い、どこにも保存しません。' }),
        lid.node, pw.node, a ? a.node : null, b2 ? b2.node : null, n.node, o.node, el('div', { class: 'btn-row' }, [go, cancel]), msg]));
      enterSends(row, go);
      row.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !e.isComposing) { e.preventDefault(); cancel.click(); } });
      return row;
    }
    function act(kind, m, b) {
      fresh();
      if (kind === 'del') {
        var list = M.list(), who = whoOf(m);
        // (only members who have joined count as 総務 here: one still waiting to join the GitHub copy cannot let anyone in)
        if (!m.pending && RL.soumuLike(m.role) && list.filter(function (x) { return !x.pending && RL.soumuLike(x.role); }).length <= 1) { say(listMsg, '総務が1人だけのため、削除できません。先に別の総務を追加してください。', 'err'); return; }
        var self = viewWho && m.e === viewWho.e;
        ask({ title: '「' + who + '」さんを削除しますか？', text: (self ? 'ご自身を削除すると、この画面はロックされ、もう一度ログインすることはできません。' : who + 'さんは管理画面に入れなくなります。') + (m.pending ? 'アーティファクト版のパスワードのハッシュは、この後もリポジトリの git の履歴に残ります。' : GH ? '削除のあと、GitHub のトークンを差し替えてください。' : ''), yes: '削除する', danger: true, back: b }).then(function (yes) {
          if (!yes) return;
          // (on GitHub, the line above the list says what to do about the token)
          runM(b, listMsg, function () { return M.remove(m.e); }, { busy: '削除しています…', done: who + 'さんを削除しました。' });
        });
        return;
      }
      open = { e: m.e, kind: kind };
      drawList();
    }
    function drawList() {
      // 総務, the サブリーダー (by section), 企画責任者; by name within each
      var list = M.list().sort(function (a, b) { return (RL.order(a.role) - RL.order(b.role)) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0) || (a.login < b.login ? -1 : 1); });
      s.count('list', list.length);
      clear(tbody);
      list.forEach(function (m) { append(tbody, rowFor(m)); });
      var r = M.rotate();
      warn.hidden = !r;
      warn.textContent = rotateWords(r);
      var h = r ? null : M.handed();
      soft.hidden = !(h && h.all);
      soft.textContent = h && h.all ? handedWords(h) : '';
      var nb = M.kind === 'platform' ? M.state().bad : 0;
      badLine.hidden = !nb;
      badLine.textContent = nb ? '読み込めないメンバーの記録が' + nb + '件あります（一覧には出ていません。その人はログインできません）。ガイドの所有者に確かめてもらってください。' : '';
      var np = M.pending ? M.pending() : 0;
      pendLine.hidden = !np;
      pendLine.textContent = np ? '参加の手続きを待っているメンバーが' + np + '人います。本人にこの端末で「参加の手続き」をしてもらうと、アーティファクト版と同じパスワードで使えるようになります。参加するまでの間、その人のパスワードのハッシュが公開のリポジトリに置かれています（参加した後も git の履歴に残ります）。' : '';
      if (tok) tok.draw();
      syncActs();
    }
    s.draw = function (ev) {
      if (ev && ev.type !== 'members' && ev.type !== 'health') return;
      // a row being edited stays as it is (what is typed there is not thrown away); the list catches up after
      if (open && ev) { dirty = true; return; }
      drawList();
    };
    return s;
  }

  /* ---------------------------------------------------------------- sections and the view */
  // A section has a heading, its lead and its parts. One section shows at a time (showTab): on a phone the one of the
  // chosen chip at the top, every part of it one under the other; on a PC (PC_Q: a wide and tall enough window) the one
  // of the bar of tabs, and the row of rounded tabs under the breadcrumb one part of it (showSub); the parts lay their
  // contents out side by side.
  function section(key, title, lead) {
    var hid = 'adm-' + key + '-h';
    var h = el('h2', { id: hid, class: 'adm-h', tabindex: '-1', text: title });
    var node = el('section', { class: 'panel adm-sec', id: 'adm-' + key, 'aria-labelledby': hid }, [h, lead ? el('p', { class: 'adm-lead', text: lead }) : null]);
    var s = { key: key, label: title, node: node, head: h, draw: null, chip: null, tab: null, parts: [], sub: null, subRow: null };
    // the number of rows of a list, in the name of its tab: いま表示している状況（3）
    s.count = function (pk, n) {
      var pt = partOf(s, pk);
      if (pt && pt.tab) pt.tab.textContent = pt.label + '（' + n + '）';
      if (pt) pt.n = n;
    };
    s.subHidden = function (pk, on) {
      var pt = partOf(s, pk);
      if (!pt) return;
      pt.off = on;
      if (pt.tab) pt.tab.hidden = on;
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
  // on a PC, the empty place of an editor before a project is chosen says what to do (CSS shows it there only)
  function pickHint(t) { return el('p', { class: 'adm-pickhint', text: t }); }

  var PC_Q = '(min-width: 900px) and (min-height: 540px)';
  var pcQuery = window.matchMedia ? window.matchMedia(PC_Q) : null;
  function isWide() { return !!(pcQuery && pcQuery.matches); }
  var tabs = null, crumbs = null, pchead = null, ghPanel = null, curTab = null, wideNow = null, wantTab = null;
  var TAB_KEY = 'sfcfes35.admTab';
  function setRole(n, role, label) {
    if (role) { n.setAttribute('role', role); if (label) n.setAttribute('aria-labelledby', label); }
    else { n.removeAttribute('role'); n.removeAttribute('aria-labelledby'); }
  }
  // A row of tabs (role tablist): the arrow keys, Home and End move along it and open the tab they reach (the others
  // are out of the Tab order: tabindex -1).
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
  function selectIn(row, btn) {
    $$('[role="tab"]', row).forEach(function (b) {
      var on = b === btn;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
  }
  // the section of a tab of the top bar (focus: the tab keeps the focus when it was used by the keyboard)
  function showTab(key) {
    var s = null;
    sections.forEach(function (x) { if (x.key === key) s = x; });
    // (a tab that is not there yet, 企画の画像 before the images are known, gives way to the first one: the one asked for
    // is kept, and opens when it comes: s.assets)
    if (!s || (s.tab && s.tab.hidden)) { wantTab = key; s = secOf(firstTab()); }
    else {
      wantTab = null;
      try { window.sessionStorage.setItem(TAB_KEY, s.key); } catch (e) { /* this visit only */ }
    }
    if (curTab && curTab !== s.key) sections.forEach(function (x) { if (x.key === curTab && x.forget) x.forget(); });
    curTab = s.key;
    sections.forEach(function (x) { x.node.classList.toggle('adm-off', x !== s); });
    if (tabs) selectIn(tabs, s.tab);
    if (toc) selectIn(toc, s.chip);
    if (!s.sub) showSub(s, firstSub(s)); else syncCrumbs();
    if (isWide() && view.scrollTop > 0) view.scrollTop = 0;
    if (!isWide()) phoneTop(s);
    if (s.shown) { try { s.shown(); } catch (e) { report(e); } }
    poke();
  }
  function secOf(key) { for (var i = 0; i < sections.length; i++) if (sections[i].key === key) return sections[i]; return null; }
  // the section shown first: on a phone the board (the user's choice), on a PC the first tab
  function firstTab() { return !isWide() && boardSec && sections.indexOf(boardSec) >= 0 ? boardSec.key : sections[0].key; }
  // On a phone the chips at the top are tabs too: the chosen section alone shows. When the view was scrolled down into
  // the one before, it goes back to the top of the new one (under the bar and the chips), and its chip comes into the
  // row's sight.
  function phoneTop(s) {
    if (!main || main.hidden || view.hidden) return;
    var vr = view.getBoundingClientRect(), pad = parseFloat(window.getComputedStyle(view).scrollPaddingTop) || 0;
    var dy = s.node.getBoundingClientRect().top - vr.top - pad;
    if (dy < -1) view.scrollBy({ top: dy, behavior: 'auto' });
    chipInSight(s.chip);
  }
  // (the chosen chip back in the row's sight after the row changed: a chip shown or hidden, a badge before it)
  function chipNow() { if (toc && curTab && !isWide() && secOf(curTab)) chipInSight(secOf(curTab).chip); }
  function chipInSight(c) {
    if (!toc || !c || toc.scrollWidth <= toc.clientWidth) return;
    var tr = toc.getBoundingClientRect(), cr = c.getBoundingClientRect();
    if (cr.left < tr.left + 16) toc.scrollLeft += cr.left - tr.left - 16;
    else if (cr.right > tr.right - 16) toc.scrollLeft += cr.right - tr.right + 16;
  }
  // a way to another section (a link, a note): its tab or chip opens it. The focus goes to its tab on a PC, and on a
  // phone to its heading (the start of what was asked for)
  function goSec(key) {
    var s = secOf(key);
    if (!s) return;
    showTab(key);
    focusEl(isWide() ? s.tab : s.head);
  }
  // (a chip chosen on a phone keeps the focus while it is in sight; on a short screen the row scrolls away with the page,
  // and the focus goes to the section's heading)
  function chipGone(c) {
    var r = c.getBoundingClientRect(), v = view.getBoundingClientRect();
    return r.bottom <= v.top + (bar ? bar.offsetHeight : 0) || r.top >= v.bottom;
  }
  function firstSub(s) { for (var i = 0; i < s.parts.length; i++) if (!s.parts[i].off) return s.parts[i].key; return null; }
  function showSub(s, key) {
    var pt = partOf(s, key) || partOf(s, firstSub(s));
    if (!pt) { s.sub = null; syncCrumbs(); return; }
    s.sub = pt.key;
    s.parts.forEach(function (x) { x.node.classList.toggle('adm-off', x !== pt); });
    if (s.subRow) selectIn(s.subRow, pt.tab);
    syncCrumbs();
  }
  // 管理画面 › 企画の状況 › 状況を設定
  function syncCrumbs() {
    if (!crumbs || !curTab) return;
    var s = null;
    sections.forEach(function (x) { if (x.key === curTab) s = x; });
    var pt = s && s.sub && s.parts.length > 1 ? partOf(s, s.sub) : null;
    var ol = crumbs.firstChild;
    clear(ol);
    // (it starts at the admin's own top: the way out to the guide is 「ガイドに戻る」 in the header, not a link here,
    // so the next stop of the Tab key after the bar of tabs is the row of rounded tabs)
    var items = [el('span', { text: '管理画面' }), el('span', { text: s ? s.tabLabel || s.label : '' })];
    if (pt) items.push(el('span', { text: pt.label }));
    items.forEach(function (n, i) {
      if (i === items.length - 1) n.setAttribute('aria-current', 'page');
      ol.appendChild(el('li', null, n));
    });
  }
  // the parts that live in two places: the bar (on a phone at the top of the view, on a PC in the header's right
  // column) and, on the GitHub copy, the box that says where it saves (on a phone at the top of the view, on a PC in
  // the tab 表示される範囲). The roles of the tabs' panels are set only where the tabs show.
  function placeAll() {
    if (!root) return;
    var w = isWide();
    if (w !== wideNow) {
      wideNow = w;
      root.classList.toggle('adm-pc', w);
      if (bar && pchead) {
        if (w) pchead.querySelector('.adm-ph-col').insertBefore(bar, pchead.querySelector('.adm-ph-col').firstChild);
        else root.insertBefore(bar, root.firstChild);
      }
      sections.forEach(function (s) {
        // (on a phone the panel of a chip, named by its heading)
        setRole(s.node, 'tabpanel', w ? 'adm-tab-' + s.key : 'adm-' + s.key + '-h');
        s.parts.forEach(function (pt) { setRole(pt.node, w && s.parts.length > 1 ? 'tabpanel' : null, w && s.parts.length > 1 ? pt.tab.id : null); });
      });
      // the board: first on a phone (the user's choice); on a PC its tab stays in the order of the tabs
      if (boardSec && main && toc) {
        var bi = sections.indexOf(boardSec), next = w ? sections[bi + 1] : sections[0];
        if (next && next !== boardSec) { main.insertBefore(boardSec.node, next.node); toc.insertBefore(boardSec.chip, next.chip); }
      }
      // (the chosen chip in the row's sight, the row in its new order)
      if (!w && toc && curTab) { toc.scrollLeft = 0; chipNow(); }
      if (ghPanel && main) {
        var about = null;
        sections.forEach(function (x) { if (x.key === 'about') about = partOf(x, 'gh'); });
        if (w && about) about.node.appendChild(ghPanel);
        else main.insertBefore(ghPanel, main.firstChild);
      }
    }
    doc.documentElement.classList.toggle('adm-pc-on', w && G.tab() === 'admin');
    syncHead();
    stickH();
  }
  // The bar (and, where the screen is tall enough, the row of sections under it) stays at the top of the view: what is
  // scrolled into view or focused lands below them (scroll-padding of the view, from their height). On a PC the bar of
  // tabs does.
  var toc = null;
  function stickH() {
    // (a hidden view measures nothing: it is measured again when it shows)
    if (view.hidden) return;
    if (isWide()) {
      var th = tabs && main && !main.hidden ? tabs.offsetHeight : 0;
      view.style.setProperty('--adm-bar-h', '0px');
      view.style.setProperty('--adm-stick-h', th + 'px');
      return;
    }
    if (!bar || !bar.offsetHeight) return;
    var h = bar.offsetHeight, t = toc && window.getComputedStyle(toc).position === 'sticky' ? toc.offsetHeight : 0;
    view.style.setProperty('--adm-bar-h', h + 'px');
    view.style.setProperty('--adm-stick-h', h + t + 'px');
  }
  window.addEventListener('resize', function () { if (root) placeAll(); });
  if (pcQuery) {
    var onQ = function () { if (root) placeAll(); };
    if (pcQuery.addEventListener) pcQuery.addEventListener('change', onQ); else if (pcQuery.addListener) pcQuery.addListener(onQ);
  }
  // the PC header: the guide's logo, the title, and at the right the state of the store, where it saves and who is
  // working, and the way back to the guide (and, on the GitHub copy, 「ロック」)
  function headPC() {
    var back = el('button', { type: 'button', class: 'adm-ph-act' }, [ic('exit'), el('span', { text: 'ガイドに戻る' })]);
    back.addEventListener('click', function () { G.go('home'); });
    var lock = null;
    if (GH || M) {
      lock = el('button', { type: 'button', class: 'adm-ph-act adm-ph-lock', hidden: true }, [ic('lock'), el('span', { text: 'ロック' })]);
      // the same as the button 「ロック」 of the box that says where it saves (admin-github.js); a member's session: locked
      lock.addEventListener('click', function () {
        if (M && M.loggedIn()) { lockAsk(); return; }
        var b = ghPanel && ghPanel.querySelector('.agh-lock');
        if (b) b.click();
      });
    }
    return el('header', { class: 'adm-ph' }, [
      el('a', { class: 'adm-ph-logo', href: '#home', 'aria-label': '文化祭ガイド Canvas のホームへ' }, el('img', { src: 'img/canvas-logo.svg', width: '671', height: '451', alt: '' })),
      el('div', { class: 'adm-ph-title' }, [
        el('h1', { class: 'adm-ph-h' }, el('span', { class: 'adm-ph-sub', text: 'SFC文化祭基幹管理システム' }))
      ]),
      el('div', { class: 'adm-ph-col' }, [
        el('p', { class: 'adm-ph-line adm-ph-where' }, [ic('store'), el('span')]),
        el('p', { class: 'adm-ph-line adm-ph-who' }, [ic('user'), el('span')]),
        el('div', { class: 'adm-ph-acts' }, [back, lock])
      ])
    ]);
  }
  function whoText(m) { return m.name + '（' + roleWord(m.role) + '）' + (m.role === 'proj' ? '・担当: ' + projNames(m.projects, 1) : ''); }
  function syncHead() {
    if (!pchead) return;
    var gh = GH && L.github ? L.github : null, open = access === 'admin';
    var where = gh ? 'GitHub に保存' + (gh.repo && gh.repo().name ? '（' + gh.repo().name + '）' : '') : SB ? 'このブラウザにだけ保存（お試し版）' : 'claude.ai のガイドに保存';
    var who = !open ? (gh ? 'パスワードとトークンで入ります' : '確認しています') : gh ? ((gh.login && gh.login()) ? gh.login() + ' のトークン' : 'トークン確認済み') : SB ? 'お試し（ログインなし）・' + sbWhoText() : 'このガイドの編集者';
    if (access !== 'admin' && access !== 'github' && access !== 'checking') who = 'この画面は使えません';
    if (access === 'members' || (!open && GH && membersOn())) who = 'ログインIDとパスワードで入ります';
    var m = open && M && M.loggedIn() ? M.me() : null;
    if (m) who = whoText(m);
    else if (M && M.loggedIn() && M.mustChange() && M.me()) who = M.me().name + '（新しいパスワードを決めています）';
    else if (open && M && M.mode() === 'legacy') who += '（メンバー未登録）';
    pchead.querySelector('.adm-ph-where span').textContent = where;
    pchead.querySelector('.adm-ph-who span').textContent = who;
    var lk = pchead.querySelector('.adm-ph-lock');
    if (lk) lk.hidden = !open || (!GH && !m);
    if (whoRow) whoRow.querySelector('.adm-who-t').textContent = m ? 'ログイン中: ' + whoText(m) : '';
  }
  var whoRow = null, bootNote = null;
  function build() {
    if (main) return;
    // who this view is for: it is built again when that changes (a lock, another member, a new 権限)
    viewWho = M && M.loggedIn() ? M.me() : sbWho();
    perfPid = null;
    L.limitTo(allowedPath);
    // on a short screen the row of sections does not stay at the top: this takes the admin to it
    var jump = el('button', { type: 'button', class: 'adm-jump', 'aria-label': '管理画面の項目へ移動' }, '項目');
    bar = el('div', { class: 'adm-bar' }, [el('span', { class: 'adm-dot', 'aria-hidden': 'true' }), el('span', { class: 'adm-bar-t' }), el('span', { class: 'adm-bar-s' }), jump]);
    root.insertBefore(bar, root.firstChild);
    main = el('div', { class: 'adm-main' });
    var img = imagesSection();
    var stage = stageSection(), st0 = statusSection(), ed0 = editsSection();
    // (the order of the tabs, and of the sections on a phone: the user's choice)
    // 企画責任者: their projects' status, corrections, images and performances (if any); 総務 and the サブリーダー: everything,
    // and 総務 (and 技術セクションサブリーダー) the members too (before the first 総務 is registered, everyone who gets in may register one)
    sections = [st0, ed0, img].concat(stage.empty ? [] : [stage]).concat(full() ? [newsSection(), rainSection()] : []);
    // the board: on the platform, in the trial, and on the GitHub copy once it can save (kept in its repository)
    boardSec = null;
    if ((!GH || (L.board && L.board.available())) && typeof window.ADMIN_BOARD === 'function' && L.board) {
      try { boardSec = window.ADMIN_BOARD(boardKit()); } catch (e) { report(e); boardSec = null; }
      if (boardSec) sections.push(boardSec);
    }
    if (M && (RL.soumuLike(myRole()) || (myRole() === 'legacy' && !membersOn()))) sections.push(membersSection());
    else if (viewWho && M) sections.push(ownSection());
    sections.push(aboutSection());
    var SHORT = { status: '状況', stage: 'ステージ', news: 'お知らせ', rain: '雨天', edits: '修正', images: '画像', board: '掲示板', members: 'メンバー', own: 'パスワード', about: '表示範囲' };
    // the phone's row of chips: one chip per section, the chosen section alone shows (a row of tabs, as on a PC)
    var chips = sections.map(function (s) { return { key: s.key, id: 'adm-chip-' + s.key, controls: 'adm-' + s.key, label: SHORT[s.key], cls: 'chip' }; });
    toc = tabRow('chip-row adm-toc', '管理画面の項目', chips, function (k, c) {
      showTab(k);
      if (chipGone(c)) focusEl(secOf(k).head);
    });
    jump.addEventListener('click', function () {
      toc.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
      var on = $$('.chip', toc).filter(function (c) { return !c.hidden && c.getAttribute('aria-selected') === 'true'; })[0];
      focusEl(on || $$('.chip', toc).filter(function (c) { return !c.hidden; })[0]);
    });
    sections.forEach(function (s, i) {
      s.chip = chips[i].btn;
      main.appendChild(s.node);
    });
    img.chip.hidden = true;
    // the bar of tabs (PC): one tab per section, the same width each
    var TABL = { about: GH ? '保存先と表示範囲' : '表示される範囲' };
    // (a 企画責任者 with one project: its editors are open from the start)
    if (viewWho && viewWho.role === 'proj' && viewWho.projects.length === 1) {
      var only = viewWho.projects[0];
      [st0, ed0, img].forEach(function (x) { try { x.openFor(only, true); } catch (e) { report(e); } });
    }
    var items = sections.map(function (s) { return { key: s.key, id: 'adm-tab-' + s.key, controls: 'adm-' + s.key, label: TABL[s.key] || s.label }; });
    tabs = tabRow('adm-tabs', '管理画面の項目', items, function (k) { showTab(k); });
    items.forEach(function (it, i) { sections[i].tab = it.btn; sections[i].tabLabel = it.label; });
    if (boardSec) boardBadge(boardUnread);
    img.tab.hidden = true;
    crumbs = el('nav', { class: 'adm-crumbs', 'aria-label': '現在の位置' }, el('ol'));
    // the rounded tabs of each section's parts (none where a section has one part)
    sections.forEach(function (s) {
      if (s.parts.length < 2) return;
      var its = s.parts.map(function (pt) { return { key: pt.key, id: 'adm-st-' + s.key + '-' + pt.key, controls: pt.node.id, label: pt.label }; });
      s.subRow = tabRow('adm-subtabs', s.label + 'の項目', its, function (k) { showSub(s, k); });
      its.forEach(function (it) { var pt = partOf(s, it.key); pt.tab = it.btn; it.btn.hidden = pt.off; if (pt.n !== null) s.count(pt.key, pt.n); });
      // (a row has its chosen tab from the start, before its section is first shown)
      selectIn(s.subRow, partOf(s, s.sub || firstSub(s)).tab);
      var first = $$('.adm-part', s.node)[0];
      // (before the first part, or before what stands above the parts: お知らせ's button, 企画の画像's line)
      var before = s.key === 'news' || s.key === 'images' ? first.previousSibling : first;
      s.node.insertBefore(s.subRow, before);
    });
    main.insertBefore(crumbs, main.firstChild);
    main.insertBefore(tabs, main.firstChild);
    main.insertBefore(toc, crumbs.nextSibling);
    // who is logged in, and 「ロック」 (on a PC: the header's right column)
    if (viewWho && M) {
      var lk = null;
      if (!GH) { lk = el('button', { type: 'button', class: 'btn adm-small adm-who-lock', text: 'ロック' }); lk.addEventListener('click', function () { lockAsk(); }); }
      whoRow = el('div', { class: 'adm-who' }, [el('span', { class: 'adm-who-t' }), lk]);
      main.insertBefore(whoRow, toc.nextSibling);
    }
    // before the first 総務: a line that says so, and the way to the registration
    if (M && !viewWho && !membersOn()) {
      var goB = el('button', { type: 'button', class: 'link-btn', text: '最初の総務を登録する' });
      goB.addEventListener('click', function () {
        goSec('members');
      });
      bootNote = el('p', { class: 'adm-bootnote' }, [el('span', { text: 'メンバーがまだ登録されていません。' }), goB]);
      main.insertBefore(bootNote, (whoRow || toc).nextSibling);
    }
    // the GitHub copy: where the view saves, and its lock, above everything (on a PC: in its tab)
    if (GH) { ghPanel = GH.panel(function () { setAccess('github'); }); main.insertBefore(ghPanel, main.firstChild); }
    root.appendChild(main);
    var start = null;
    try { start = window.sessionStorage.getItem(TAB_KEY); } catch (e) { start = null; }
    showTab(start || firstTab());
    // (the bar and the GitHub box are new: they are put in their place for the layout of now)
    wideNow = null;
    placeAll();
    // (the GitHub copy keeps its images as files in the repository: always there)
    (GH || SB ? Promise.resolve(true) : L.use('assets')).then(function (a) { img.assets(a); stickH(); });
    drawAll(null);
  }
  function drawAll(ev) {
    sections.forEach(function (s) {
      try { s.draw(ev); } catch (e) { report(e); }
    });
    syncActs();
    syncBar();
  }
  // the view goes (a lock, another member, a new 権限): nothing of it stays in the page
  function teardown() {
    if (asking) asking.cancel();
    window.clearTimeout(idleTimer);
    sections.forEach(function (x) { if (x.stop) { try { x.stop(); } catch (e) { report(e); } } });
    boardSec = null;
    boardBadge(0);
    [main, bar].forEach(function (n) { if (n && n.parentNode) n.parentNode.removeChild(n); });
    main = bar = tabs = crumbs = toc = ghPanel = whoRow = bootNote = null;
    sections = [];
    curTab = null; wantTab = null; wideNow = null; imgPid = null; viewWho = null;
    if (root) placeAll();
  }
  // the members' list changed (this page or another): the view follows
  if (M) M.on(function (ev) {
    if (!root) return;
    if (ev.type === 'locked' || (access === 'admin' && viewWho && !M.loggedIn())) {
      L.limitTo(denyAll);
      lockReason = ev.reason || '';
      lockedNow = true;
      teardown();
      if (GH) setAccess('github'); else setAccess('admin');
      return;
    }
    if (access === 'members' && !GH && ev.type === 'state') { membersGate(); return; }
    if (access !== 'admin') return;
    var now = M.loggedIn() ? M.me() : null;
    // another member, or this member's 権限 or projects changed, or the first 総務 has just been registered
    if (!viewWho !== !now || (!viewWho && membersOn()) || (now && viewWho && (now.e !== viewWho.e || now.role !== viewWho.role || now.projects.join() !== viewWho.projects.join() || now.name !== viewWho.name))) {
      if (!now && membersOn()) { L.limitTo(denyAll); lockReason = 'メンバーが登録されました。ログインしてください。'; teardown(); setAccess(GH ? 'github' : 'admin'); return; }
      var keep = curTab;
      teardown();
      try { if (keep) window.sessionStorage.setItem(TAB_KEY, keep); } catch (e) { /* this visit */ }
      setAccess('admin');
      return;
    }
    sections.forEach(function (x) { if (x.key === 'members') { try { x.draw({ type: 'members', ids: [] }); } catch (e) { report(e); } } });
    syncHead();
  });
  // the platform: before the view, the members' list (confirmed by the store, never a copy from an earlier visit)
  function membersGate() {
    access = 'members';
    if (main) main.hidden = true;
    if (bar) bar.hidden = true;
    syncHead();
    M.start();
    var st = M.state();
    if (st.status === 'error') { L.limitTo(denyAll); showGateText('メンバーの一覧を読み込めませんでした', ['ページを開き直してからお試しください。']); return; }
    if (!M.ready()) {
      L.limitTo(denyAll);
      if (!gate.querySelector('.adm-mwait')) {
        showGateText('確認しています…', [], 'checking');
        gate.firstChild.classList.add('adm-mwait');
      }
      if (st.status === 'slow' && !gate.querySelector('.adm-slow')) gate.appendChild(el('p', { class: 'adm-hint adm-slow', text: '時間がかかっています。このままお待ちください。' }));
      return;
    }
    if (M.mode() === 'legacy' || M.loggedIn()) {
      if (M.loggedIn() && M.mustChange()) { L.limitTo(denyAll); newPasswordUI(gate); return; }
      access = 'admin';
      setAccess('admin');
      return;
    }
    L.limitTo(denyAll);
    // documents under members/ and not one of them a member's record: nobody can log in, and the view does not open as
    // if there were no members; the owner may remove them
    if (!st.n && st.bad) {
      if (gate.classList.contains('adm-purge')) return;
      L.isOwner().then(function (own) { if (access === 'members' && !gate.classList.contains('adm-purge')) purgeUI(gate, own); });
      return;
    }
    // members, and not one 総務 among them: the owner chooses one
    if (!st.soumu) {
      if (gate.classList.contains('adm-repair') || gate.classList.contains('adm-login')) return;
      L.isOwner().then(function (own) { if (access === 'members' && !gate.classList.contains('adm-repair')) { if (own) repairUI(gate); else loginUI(gate, false); } });
      return;
    }
    if (!gate.classList.contains('adm-login')) { var ag = lockedNow; lockedNow = false; loginUI(gate, ag); }
  }
  function purgeUI(node, own) {
    clear(node);
    node.hidden = false;
    node.className = 'adm-gate adm-purge';
    var h = gateHead('メンバーの一覧を読み込めません');
    var n = M.state().bad;
    var msg = el('p', { class: 'adm-msg', role: 'status' });
    append(node, [h, el('p', { text: 'メンバーの記録が' + n + '件ありますが、どれも読み込めないため、だれもログインできません。' }),
      el('p', { text: own ? '読み込めない記録を削除すると、メンバーが未登録の状態に戻り、最初の総務を登録し直せます。（ガイドの所有者だけに表示しています）' : 'ガイドの所有者に連絡してください。' })]);
    if (own) {
      var go = el('button', { type: 'button', class: 'btn adm-danger', text: '読み込めない記録を削除する' });
      go.addEventListener('click', function () {
        ask({ title: '読み込めない記録を削除しますか？', text: n + '件の記録を削除します。元に戻せません。', yes: '削除する', danger: true, back: go }).then(function (yes) {
          if (!yes) return;
          say(msg, '削除しています…', 'busy');
          L.limitTo(null);
          M.purge().then(function () { L.limitTo(denyAll); say(msg, '削除しました。', 'ok'); }, function (e) { L.limitTo(denyAll); say(msg, e && e.message ? e.message : MSG_FAIL, 'err'); });
        });
      });
      append(node, [el('div', { class: 'btn-row' }, [go]), msg]);
    }
    focusEl(h);
  }
  function showGateText(t, lines, cls) {
    clear(gate);
    gate.hidden = false;
    gate.className = 'adm-gate' + (cls ? ' ' + cls : '');
    gate.setAttribute('aria-busy', cls === 'checking' ? 'true' : 'false');
    gate.appendChild(el('h2', { class: 'adm-gate-t', text: t }));
    lines.forEach(function (x) { gate.appendChild(el('p', { text: x })); });
  }
  function repairUI(node) {
    clear(node);
    node.hidden = false;
    node.className = 'adm-gate adm-repair';
    var h = gateHead('総務がいません');
    var sel = el('select', { id: nid('rp'), class: 'adm-input adm-select' }, M.candidates().map(function (m) { return el('option', { value: m.e, text: m.name + '（' + m.login + '）' }); }));
    var msg = el('p', { class: 'adm-msg', role: 'status' });
    var go = el('button', { type: 'button', class: 'btn primary', text: '総務にする' });
    go.addEventListener('click', function () {
      say(msg, '保存しています…', 'busy');
      L.limitTo(null);
      M.repair(sel.value).then(function () { say(msg, '総務にしました。ログインしてください。', 'ok'); L.limitTo(denyAll); loginUI(node, true); }, function (e) { L.limitTo(denyAll); say(msg, e && e.message ? e.message : MSG_FAIL, 'err'); });
    });
    append(node, [h, el('p', { text: '総務がいません。総務を1人選んでください。（ガイドの所有者だけに表示しています）' }),
      el('div', { class: 'adm-field' }, [el('label', { for: sel.id, class: 'adm-label', text: '総務にするメンバー' }), sel]), el('div', { class: 'btn-row' }, [go]), msg]);
    focusEl(h);
  }

  // the one calm explanation for everyone who cannot use the view
  var GATE = {
    checking: { t: '確認しています…', x: [] },
    noplatform: { t: 'この画面は、ここでは使えません', x: [
      '管理画面は、claude.ai で公開されているこのガイドを、ログインした状態で開いたときに使えます。',
      'いま開いているガイドは claude.ai の外で開かれているため、運営からの最新情報の表示や変更はできません。ガイドの内容はパンフレットのとおりに表示されています。'] },
    absent: { t: 'この画面は、いまは使えません', x: [
      '管理機能に接続できませんでした。管理画面は、claude.ai にログインした状態でこのガイドを開いたときに使えます。',
      'ガイドの内容はパンフレットのとおりに表示されています。'] },
    viewer: { t: 'この画面は運営スタッフ専用です', x: [
      '管理画面を使えるのは、このガイドの所有者と編集者だけです。',
      '運営スタッフとして使う場合は、ガイドの所有者に依頼してください。所有者は、claude.ai の共有メニューで編集者を追加できます。'] },
    nostore: { t: 'この画面は、いまは使えません', x: [
      '管理機能（データの保存）に接続できませんでした。ページを開き直してからお試しください。'] },
    stopped: { t: '管理機能に接続できなくなりました', x: [
      'ページを開き直してからお試しください。ガイドの内容はパンフレットのとおりに表示されています。'] }
  };
  var slowTimer = 0;
  function showGate(kind) {
    var g = GATE[kind];
    clear(gate);
    gate.hidden = false;
    gate.className = 'adm-gate ' + kind;
    gate.setAttribute('aria-busy', kind === 'checking' ? 'true' : 'false');
    gate.appendChild(el('h2', { class: 'adm-gate-t', text: g.t }));
    g.x.forEach(function (t) { gate.appendChild(el('p', { text: t })); });
    if (kind !== 'checking') {
      var home = el('button', { type: 'button', class: 'btn', text: 'ホームへ' });
      home.addEventListener('click', function () { G.go('home'); });
      gate.appendChild(el('div', { class: 'btn-row' }, [home]));
    }
  }
  function setAccess(kind) {
    access = kind;
    window.clearTimeout(slowTimer);
    syncHead();
    if (kind === 'github') {
      // the GitHub copy: the password and this device's token first (or, with members, the login); after 「ロック」 the
      // focus goes to the gate
      // (no write from this page until the view is built for whoever gets in)
      L.limitTo(denyAll);
      var again = !!main || lockedNow;
      lockedNow = false;
      if (main) main.hidden = true;
      if (bar) bar.hidden = true;
      if (M && M.loggedIn()) { setAccess('admin'); return; }
      GH.gate(gate, function () { setAccess('admin'); }, again, function (node, ag) {
        if (M && M.loggedIn() && M.mustChange()) { newPasswordUI(node); return; }
        loginUI(node, ag);
      });
      return;
    }
    if (kind === 'admin') {
      // the platform: the members' list first (no members yet: the view opens as before, for an editor)
      if (!GH && M && !(M.ready() && (M.mode() === 'legacy' || (M.loggedIn() && !M.mustChange())))) { membersGate(); return; }
      if (GH && M && M.loggedIn() && M.mustChange()) { access = 'github'; if (main) main.hidden = true; newPasswordUI(gate); return; }
      // (a members' list and nobody logged in: never the view)
      if (M && membersOn() && !M.loggedIn()) { L.limitTo(denyAll); setAccess(GH ? 'github' : 'admin'); return; }
      gate.hidden = true;
      clear(gate);
      gate.className = 'adm-gate';
      if (bar) bar.hidden = false;
      build();
      main.hidden = false;
      drawAll(null);
      stickH();
      poke();
      if (flash && M && M.loggedIn()) {
        var fl = flash;
        flash = null;
        sections.forEach(function (x) { if (x.key === fl.key && x.flash) { showTab(x.key); x.flash(fl.text); } });
      }
      return;
    }
    if (main) main.hidden = true;
    if (bar) syncBar();
    showGate(kind);
    if (kind === 'checking') {
      slowTimer = window.setTimeout(function () {
        if (access === 'checking') gate.appendChild(el('p', { class: 'adm-hint', text: '時間がかかっています。このままお待ちください。' }));
      }, 10000);
    }
  }
  function checkAccess() {
    if (GH) { setAccess('github'); return; }
    // the trial: open to everyone at once (without sandbox.js, which keeps its changes, it cannot be used)
    if (SB_FLAG) { setAccess(SB ? 'admin' : 'noplatform'); return; }
    if (!hasPlatform) { setAccess('noplatform'); return; }
    setAccess('checking');
    // Both at once. A visitor who is not signed in gets no store at all (db null), whatever the user capability says:
    // the words for that case say to sign in. An editor without the store: it could not be reached.
    Promise.all([L.use('db'), L.isAdmin()]).then(function (a) {
      var d = a[0], yes = a[1] === true;
      if (!d) return yes ? 'nostore' : 'absent';
      if (!yes) return 'viewer';
      return L.health() === 'stopped' ? 'stopped' : 'admin';
    }).then(setAccess, function (e) { report(e); setAccess('absent'); });
  }
  function onShow() {
    if (main && !main.hidden) stickH();
    if (!root) {
      pchead = headPC();
      // (the phone's header first: on a PC it is not shown, and the PC header takes the top)
      root = el('div', { class: 'view-pad adm', lang: 'ja' }, [
        el('header', { class: 'adm-head' }, [el('h1', { class: 'sec-title', text: '管理画面' }), el('p', { class: 'adm-lead', text: '掲示板、お知らせ、企画の状況、ステージの遅れと中止、雨天時プログラム、掲載内容の修正、企画の画像' })]),
        pchead
      ]);
      gate = el('div', { class: 'adm-gate', hidden: true });
      // the trial: one line above everything, that it saves in this browser only, with the way to clear it
      if (SB) { SB.addNoticeTool(roleTool); root.appendChild(SB.notice({ ask: ask })); }
      root.appendChild(gate);
      view.appendChild(root);
      placeAll();
      checkAccess();
    }
  }

  // the trial: 「役割を試す」, the role the view is built for (総務, a section's サブリーダー, or 企画責任者 of one project)
  var roleSels = [];
  function roleValue() { var r = SB.role(); return r.role === '企画責任者' ? 'proj:' + r.projectId : r.role; }
  function roleTool(box) {
    var id = 'sbx-role-' + (roleSels.length + 1);
    // (the サブリーダー of before the sections: offered only while it is the role kept from an earlier visit)
    var sbChoices = RL.choices.filter(function (c) { return c !== 'proj'; });
    if (roleValue() === RL.word('sub')) sbChoices.push('sub');
    var sel = el('select', { id: id, class: 'adm-input adm-select sbx-role' }, sbChoices.map(function (c) { return el('option', { value: RL.word(c), text: RL.word(c) }); }).concat([
      el('optgroup', { label: '企画責任者（担当の企画）' }, F.projects.map(function (p) { return el('option', { value: 'proj:' + p.id, text: pname(p) }); }))
    ]));
    sel.value = roleValue();
    sel.addEventListener('change', function () {
      var v = sel.value, r = v.indexOf('proj:') === 0 ? SB.setRole({ role: '企画責任者', projectId: v.slice(5) }) : SB.setRole({ role: v });
      if (!r.ok) sel.value = roleValue();
    });
    roleSels.push(sel);
    box.appendChild(el('span', { class: 'sbx-role-f' }, [el('label', { for: id, text: '役割を試す' }), sel]));
  }
  // a new role (this tab or another): the view is built again for it, on the same tab
  if (SB) SB.listen(function (ev) {
    if (ev.type !== 'role' || !root) return;
    roleSels.forEach(function (x) {
      // (the サブリーダー of before the sections goes once another role is chosen)
      var o = x.querySelector('option[value="' + RL.word('sub') + '"]');
      if (o && roleValue() !== RL.word('sub')) x.removeChild(o);
      x.value = roleValue();
    });
    syncHead();
    if (access !== 'admin' || !main) return;
    var keep = curTab;
    teardown();
    try { if (keep) window.sessionStorage.setItem(TAB_KEY, keep); } catch (e) { /* this visit */ }
    setAccess('admin');
  });

  // what other admins change, and the state of the store, reach the open view here (drawing only: no write from here)
  L.on(function (ev) {
    if (!root) return;
    if (ev.type === 'health' && L.health() === 'stopped' && access === 'admin') { setAccess('stopped'); return; }
    if (access !== 'admin' || !main) { syncBar(); return; }
    if (ev.type === 'access' || ev.type === 'seen') { syncActs(); syncBar(); return; }
    drawAll(ev);
  });
  /* The admin view keeps the guide's usual look in every mode: while it shows, the painting looks (the starry mode's
     html.starry, the sunflower mode's html.sunflower) are taken off the page, with their theme colour and colour
     scheme, and put back as the modes stand when the visitor leaves it (GUIDE.starry.on(), GUIDE.sunflower.on(): a
     mode switched on the menu meanwhile comes on then). Only the class, the two meta tags, the sunflower mode's
     data-theme="light" (the page's own theme, GUIDE.sunflower.ownTheme(), while the view shows: a phone set to dark
     gets the usual dark admin) and the top bar's logo (the main look's picture, which both modes keep in
     data-main-src) change: the modes themselves, and what this browser keeps of them, stay as they are. The archived copies of the admin in a painted
     look (「管理画面 保管」) set window.ADMIN_LOOK = 'mode' before this file: the view then wears the mode. */
  var LOOKS = ['starry', 'sunflower'], plain = false, lookWatch = null;
  function modeOn(k) { var m = G[k]; return !!(m && typeof m.on === 'function' && m.on()); }
  function lookMetas(fn) {
    LOOKS.forEach(function (k) {
      Array.prototype.forEach.call(doc.querySelectorAll('meta[data-' + k + ']'), fn);
    });
  }
  function tbLogo() { return doc.querySelector('#tb-mark img'); }
  function mainLogo(img) { return img.getAttribute('data-main-src'); }
  function takeLooksOff() {
    var r = doc.documentElement;
    LOOKS.forEach(function (k) { if (r.classList.contains(k)) r.classList.remove(k); });
    lookMetas(function (m) {
      if (!m.hasAttribute('data-adm-content')) m.setAttribute('data-adm-content', m.getAttribute('content') || '');
      if (m.getAttribute('content')) m.setAttribute('content', '');
    });
    // the sunflower mode's light page: the page's own theme while the view shows
    var sf = G.sunflower;
    if (sf && typeof sf.ownTheme === 'function' && modeOn('sunflower') && r.getAttribute('data-theme') === 'light') {
      var own = sf.ownTheme();
      if (own !== 'light') {
        if (!r.hasAttribute('data-adm-theme')) r.setAttribute('data-adm-theme', 'light');
        if (own) r.setAttribute('data-theme', own); else r.removeAttribute('data-theme');
      }
    }
    // the top bar's logo: the main look's picture (the mode's kept in data-adm-src)
    var img = tbLogo(), main = img && mainLogo(img);
    if (main && img.getAttribute('src') !== main) {
      img.setAttribute('data-adm-src', img.getAttribute('src') || '');
      img.setAttribute('src', main);
    }
  }
  function putLooksBack() {
    var r = doc.documentElement, img = tbLogo();
    lookMetas(function (m) {
      if (m.hasAttribute('data-adm-content')) { m.setAttribute('content', m.getAttribute('data-adm-content')); m.removeAttribute('data-adm-content'); }
    });
    LOOKS.forEach(function (k) { r.classList.toggle(k, modeOn(k)); });
    if (r.hasAttribute('data-adm-theme')) {
      r.removeAttribute('data-adm-theme');
      // still on: its light page again (turned off meanwhile: sunflower.js gave the page's own back itself)
      if (modeOn('sunflower')) r.setAttribute('data-theme', 'light');
    }
    if (img && img.hasAttribute('data-adm-src')) {
      // a mode still holding the logo gets its picture back (a mode turned off meanwhile put the main one back itself)
      if (mainLogo(img)) img.setAttribute('src', img.getAttribute('data-adm-src'));
      img.removeAttribute('data-adm-src');
    }
  }
  function plainLook(on) {
    if (window.ADMIN_LOOK === 'mode' || on === plain) return;
    var r = doc.documentElement;
    plain = on;
    r.classList.toggle('adm-plain', on);
    if (on) {
      takeLooksOff();
      // a mode switched on while the view shows (the menu, another tab of the guide) is taken off again at once
      if (!lookWatch && typeof window.MutationObserver === 'function') {
        lookWatch = new window.MutationObserver(function () { if (plain) takeLooksOff(); });
        lookWatch.observe(r, { attributes: true, attributeFilter: ['class', 'data-theme'] });
        lookWatch.observe(doc.head, { childList: true, subtree: true, attributes: true, attributeFilter: ['content'] });
        if (tbLogo()) lookWatch.observe(tbLogo(), { attributes: true, attributeFilter: ['src'] });
      }
    } else {
      if (lookWatch) { lookWatch.disconnect(); lookWatch = null; }
      putLooksBack();
    }
  }
  G.onTab(function (tab) {
    plainLook(tab === 'admin');
    // on a PC the view takes the whole window: the guide's bars step aside while it shows (app.css, html.adm-pc-on)
    doc.documentElement.classList.toggle('adm-pc-on', tab === 'admin' && !!root && isWide());
    if (tab === 'admin') onShow();
    // a dialog left open would keep the whole page out of reach (modal) while its view is hidden: it is cancelled
    else if (asking) asking.cancel();
  });
  if (G.tab() === 'admin') { plainLook(true); onShow(); }

  window.ADMIN = { open: onShow, fmtEdit: fmtEdit, fmtState: fmtState };
})();
