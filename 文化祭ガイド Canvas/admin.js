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
*/
(function () {
  'use strict';

  var G = window.GUIDE, L = window.LIVE, F = window.FESTIVAL, doc = document;
  var view = doc.getElementById('v-admin');
  if (!G || !L || !F || !view || window.ADMIN) return;
  var el = G.el, icon = G.icon, clear = G.clear, LIM = L.LIMITS;
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var hasPlatform = !!(window.claude && typeof window.claude.use === 'function');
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
    var cs = window.getComputedStyle(view), v = view.getBoundingClientRect(), b = box.getBoundingClientRect();
    var top = v.top + (parseFloat(cs.scrollPaddingTop) || 0), bottom = v.bottom - (parseFloat(cs.scrollPaddingBottom) || 0);
    var dy = b.top < top ? b.top - top : b.bottom > bottom ? Math.min(b.top - top, b.bottom - bottom) : 0;
    if (target) { var t = target.getBoundingClientRect(); if (t.bottom - dy > bottom) dy = t.bottom - bottom; }
    if (Math.abs(dy) >= 1) view.scrollBy({ top: dy, behavior: reduceMotion ? 'auto' : 'smooth' });
  }
  // a few marks of this view only (the guide's own are GUIDE.icon)
  var SVGNS = 'http://www.w3.org/2000/svg';
  var MARKS = {
    search: [['circle', { cx: 11, cy: 11, r: 7 }], 'M20 20l-3.5-3.5'],
    plus: ['M12 5v14M5 12h14'],
    image: [['rect', { x: 3.5, y: 4.5, width: 17, height: 15, rx: 2 }], ['circle', { cx: 9, cy: 9.8, r: 1.7 }], 'M4 17l5-4.5 4 3.5 3-2.5 4.5 3.5']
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
  function placeText(p) { return G.where(G.placeById[L.placeOf(p) || p.place]); }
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
  function shown(t) { return GH ? '' : t; }

  /* ---------------------------------------------------------------- finding a project by typing */
  // The guide's own search texts (p._hay: title, organisation, place, description, corrections included; p._head: title
  // and organisation) and the list's own rule for the words typed (GUIDE.tokensOf, GUIDE.hasAll), so that a project is
  // found here exactly as in the list of projects, whatever that rule becomes.
  function tokens(q) { return G.tokensOf(String(q || '')); }
  function hasAll(h, toks) { return !!h && G.hasAll(h, toks); }
  function findProjects(q) {
    var toks = tokens(q);
    if (!toks.length) return [];
    var out = F.projects.filter(function (p) { return hasAll(p._hay, toks); });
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
      if (GH && !(res && res.unchanged)) t += GH.SOON;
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

  // a labelled text field with its limit; past the limit the counter warns (nothing typed is cut off)
  function textField(o) {
    var id = nid('f'), hid = nid('h');
    var input = o.rows
      ? el('textarea', { id: id, class: 'adm-input adm-area', rows: o.rows, 'aria-describedby': hid, lang: o.lang || null })
      : el('input', { id: id, class: 'adm-input', type: 'text', autocomplete: 'off', 'aria-describedby': hid, lang: o.lang || null });
    if (o.required) input.setAttribute('aria-required', 'true');
    var count = el('span', { class: 'adm-count', 'aria-hidden': 'true' });
    var node = el('div', { class: 'adm-field' }, [
      el('div', { class: 'adm-lrow' }, [el('label', { for: id, class: 'adm-label', text: o.label }), count]),
      input,
      el('p', { id: hid, class: 'adm-hint', text: (o.hint ? o.hint + ' ' : '') + o.max + '文字まで' + (o.required ? '（必須）' : '') })
    ]);
    function sync() {
      var n = input.value.length;
      count.textContent = n + ' / ' + o.max;
      count.classList.toggle('over', n > o.max);
      if (n > o.max) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    }
    input.addEventListener('input', function () { sync(); if (o.onInput) o.onInput(); });
    sync();
    return {
      node: node, input: input, label: o.label, max: o.max,
      get: function () { return o.rows ? input.value.replace(/\r\n?/g, '\n').replace(/^\s+|\s+$/g, '') : input.value.trim(); },
      set: function (v) { input.value = v || ''; sync(); },
      // the words for what is wrong, or ''
      problem: function () {
        var v = this.get();
        if (o.required && !v) return o.label + 'を入力してください。';
        if (v.length > o.max) return o.label + 'が' + o.max + '文字を超えています（' + v.length + '文字）。';
        return '';
      }
    };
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
      count.textContent = hits.length ? hits.length + '件見つかりました' + (hits.length > 8 ? '（上位8件）' : '') : '見つかりませんでした';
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
    // its words can take a second line
    if (main && !main.hidden) stickH();
  }

  /* ================================================================ 企画の状況 */
  function statusSection() {
    var s = section('status', '企画の状況', '混雑、待ち時間、整理券や売り切れ、休止や中止を企画ごとに表示します。訪問者には、企画の一覧と詳細に更新時刻とともに表示されます。');
    var nowBox = el('ul', { class: 'adm-rows' });
    var edBox = el('div', { class: 'adm-editor', hidden: true });
    var fd = finder({ label: '企画をさがして状況を設定', pick: function (p) { open(p.id); }, mark: function (p) { var st = L.status(p.id); return st ? '・いま「' + st.short + '」' : ''; } });
    append(s.node, [el('h3', { class: 'adm-sub', text: 'いま表示している状況' }), nowBox, fd.node, edBox]);
    var cur = null;

    function drawNow(box) {
      var ps = F.projects.filter(function (p) { return !!L.status(p.id); });
      if (!ps.length) { box.appendChild(el('li', { class: 'adm-empty', text: 'いまはありません。すべての企画が通常の表示です。' })); return; }
      ps.sort(function (a, b) { return Date.parse(L.status(b.id).at) - Date.parse(L.status(a.id).at); });
      ps.forEach(function (p) {
        var st = L.status(p.id);
        var b = el('button', { type: 'button', class: 'btn adm-small', 'data-act': 'edit', 'aria-label': '「' + pname(p) + '」の状況を変更' }, '変更');
        b.addEventListener('click', function () { open(p.id); });
        box.appendChild(el('li', { class: 'adm-row', 'data-key': p.id }, [
          el('div', { class: 'adm-row-main' }, [
            el('span', { class: 'tag lv-st lv-' + st.state, text: st.short }),
            el('b', { class: 'adm-row-t', text: pname(p) }),
            st.note ? el('span', { class: 'adm-row-x', text: st.note }) : null,
            el('span', { class: 'lv-when', text: L.timeText(st.at) + ' 更新' })
          ]),
          b
        ]));
      });
    }

    function open(pid) {
      var p = G.projById[pid];
      if (!p) return;
      clear(edBox);
      edBox.hidden = false;
      var msg = msgBox(), note = noteBox();
      var current = el('p', { class: 'adm-current' });
      var prev = el('div', { class: 'adm-prev', 'aria-hidden': 'true' });
      var rg = radios('状況', L.STATES.map(function (x) { return { value: x.id, label: x.id === 'wait' ? '待ち時間（分を入力）' : x.label }; }), sync);
      var wait = minutesField('待ち時間', 1, LIM.waitMax, [10, 20, 30, 45, 60]);
      var memo = textField({ label: '補足（任意）', max: LIM.statusNote, hint: '例: 最後尾は廊下の端です。', onInput: sync });
      wait.input.addEventListener('input', sync);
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
      cur = { pid: pid, tr: tr, show: showCurrent };
      function showCurrent() {
        var st = L.status(pid);
        current.textContent = st ? 'いまの表示: ' + st.label + (st.note ? '（' + st.note + '）' : '') + '　' + L.timeText(st.at) + ' 更新' : 'いまの表示: 通常（何も表示していません）';
        reset.hidden = !st;
      }
      function sync() {
        var v = rg.get();
        wait.node.hidden = v !== 'wait';
        clear(prev);
        if (!v) { prev.appendChild(el('span', { class: 'adm-hint', text: '状況を選ぶと、ここに表示されます。' })); return; }
        var n = wait.get();
        var shortW = stateWord(v, n > 0 ? n : '–', true), longW = stateWord(v, n > 0 ? n : '–', false);
        append(prev, [el('span', { class: 'tag lv-st lv-' + v, text: shortW }), el('span', { class: 'adm-prev-l', text: longW + (memo.get() ? '　' + memo.get() : '') })]);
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
      function close() { edBox.hidden = true; clear(edBox); cur = null; fd.input.focus(); }
      tr.load(L.status(pid));
      showCurrent();
      syncActs();
      rg.focus();
      reveal(edBox, doc.activeElement);
    }

    s.draw = function (ev) {
      if (ev && ev.type !== 'status' && ev.type !== 'health' && ev.type !== 'edits') return;
      redraw(nowBox, drawNow, s.head);
      if (cur) {
        cur.show();
        if (ev && ev.type === 'status' && ev.ids.indexOf(cur.pid) >= 0) { var st = L.status(cur.pid); cur.tr.changed(st, st ? st.at : null); }
      }
    };
    s.openFor = open;
    return s;
  }

  /* ================================================================ ステージ */
  function stageSection() {
    var s = section('stage', 'ステージ', '公演ごとに、遅れや中止を表示します。訪問者には、タイムテーブル、企画の詳細、ホームの「いまのステージ」に、変更後の時刻とともに表示されます。');
    var dayOrder = F.meta.days.map(function (d) { return d.id; });
    var perfs = L.performances().sort(function (a, b) {
      return dayOrder.indexOf(a.day) - dayOrder.indexOf(b.day) || G.toMin(a.start) - G.toMin(b.start) || (a.place < b.place ? -1 : 1);
    });
    var rows = {};
    dayOrder.forEach(function (day) {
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
            el('span', { class: 'adm-row-x', text: G.where(G.placeById[pf.place]) }),
            badge
          ]),
          b, ed
        ]);
        rows[pf.key] = { pf: pf, p: p, li: li, badge: badge, btn: b, ed: ed, form: null };
        nameBtn(rows[pf.key]);
        b.addEventListener('click', function () { toggle(pf.key); });
        list.appendChild(li);
      });
      append(s.node, [el('h3', { class: 'adm-sub', text: dayText(day) }), list]);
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
      var memo = textField({ label: '補足（任意）', max: LIM.stageNote, hint: '例: 機材の調整のため。', onInput: sync });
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
        prev.textContent = stageWords(r.pf, v, n > 0 ? n : 0) + (v !== 'ontime' && memo.get() ? '　' + memo.get() : '');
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
    var s = section('news', 'お知らせ', '訪問者の「お知らせ」（画面右上のベル）に表示します。まだ見ていないお知らせがあると、ベルに印がつきます。重要なお知らせは、新しいもの2件までホームにも表示されます。');
    var listMsg = msgBox();
    var add = el('button', { type: 'button', class: 'btn primary adm-new', 'data-act': 'new' }, [ic('plus'), '新しいお知らせを作る']);
    var formBox = el('div', { class: 'adm-editor adm-newsform', hidden: true });
    var list = el('ul', { class: 'adm-rows adm-news' });
    append(s.node, [add, formBox, el('h3', { class: 'adm-sub', text: 'お知らせの一覧' }), listMsg, list]);
    add.addEventListener('click', function () { leaveForm().then(function (ok) { if (ok) openForm(null); }); });
    var form = null, removing = null;

    function drawList(box) {
      var ns = L.news({ all: true });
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
      if (!quiet) focusEl(add);
    }

    function openForm(id) {
      if (form && form.stop) form.stop();
      clear(formBox);
      formBox.hidden = false;
      var editing = id ? L.notice(id) : null;
      // a new notice gets its id now: a save tried again writes the same document, never a second notice
      var nid0 = id || L.newId();
      var msg = msgBox(), note = noteBox(), tmsg = msgBox();
      var title = el('h3', { class: 'adm-form-t', tabindex: '-1', text: editing ? 'お知らせを編集' : '新しいお知らせ' });
      var cat = radios('種類', [{ value: 'important', label: '重要（ホームにも表示）' }, { value: 'project', label: '企画情報' }], update);
      var ti = textField({ label: 'タイトル', max: LIM.newsTitle, required: true, onInput: update });
      var bo = textField({ label: '本文', max: LIM.newsBody, rows: 6, hint: '改行はそのまま表示されます。', onInput: update });
      var pk = picker(LIM.newsProjects, update);
      var te = textField({ label: 'タイトル（英語）', max: LIM.newsTitleEn, lang: 'en', onInput: update });
      var be = textField({ label: '本文（英語）', max: LIM.newsBodyEn, rows: 6, lang: 'en', onInput: update });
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
      var pvJa = el('div', { class: 'adm-pv' }), pvEn = el('div', { class: 'adm-pv', lang: 'en' });
      append(formBox, [
        el('div', { class: 'adm-form-head' }, [title, closeBtn('お知らせの編集を閉じる', function () { leaveForm().then(function (ok) { if (ok) closeForm(); }); })]),
        note, cat.node, ti.node, bo.node, pk.node,
        el('fieldset', { class: 'adm-en' }, [
          el('legend', { class: 'adm-label', text: '英語（任意）' }),
          el('p', { class: 'adm-hint', text: langOffered()
            ? '英語を選んだ訪問者には、英語の欄が空のあいだ、日本語のお知らせが表示されます。'
            : '英語版を公開するまで、訪問者には日本語のお知らせが表示されます。' }),
          el('div', { class: 'btn-row adm-trrow' }, [tbtn, tstop]), tnote, tmsg,
          te.node, be.node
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
      formBox.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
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
    var first = (body || '').split('\n')[0];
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
        body ? el('p', { class: 'adm-pv-body', lang: useEn && v.body_en ? 'en' : 'ja', text: body }) : null,
        v.projects.length ? el('p', { class: 'adm-pv-links' }, v.projects.map(function (pid) {
          var p = G.projById[pid];
          return p ? el('span', { class: 'adm-pv-link', lang: 'ja', text: pname(p) }) : null;
        })) : null
      ])
    ]);
  }
  // the projects a notice names: picked by typing, at most `max`
  function picker(max, onChange) {
    var chosen = [];
    var lid = nid('pk');
    var chips = el('ul', { class: 'adm-chosen', id: lid, 'aria-label': '選んだ企画' });
    var pmsg = el('p', { class: 'adm-hint', 'aria-live': 'polite' });
    var fd = finder({ label: '関係する企画（任意・' + max + '件まで）', pick: add,
      hint: '選んだ企画は、お知らせの中に表示されます。その企画をお気に入りにしている訪問者には「あなたへ」にも表示されます。' });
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
    append(s.node, [
      stateLine,
      el('div', { id: did, class: 'adm-rain-x' }, [
        el('p', { text: '雨天時プログラムにすると、雨天時の会場が決まっている次の企画が、企画の一覧と詳細、地図、行き方で雨天時の会場に表示され、ホームに「雨天時プログラムで開催しています」と表示されます。' }),
        el('ul', { class: 'adm-moves' }, moved.map(function (p) {
          return el('li', null, [el('b', { text: pname(p) }), el('span', { text: '：' + G.where(G.placeById[p.place]) + ' → ' + G.where(G.placeById[p.rain]) + (p.rainNote ? '（' + p.rainNote + '）' : '') })]);
        }))
      ]),
      sw, msg
    ]);
    function on() { return L.rain(); }
    function flip(b) {
      var to = !on();
      ask(to
        ? { title: '雨天時プログラムに切り替えますか？', text: nameList(moved) + 'が雨天時の会場に表示されます。' + (GH ? GH.SOON : '訪問者の画面にすぐに反映されます。'), yes: '雨天時プログラムにする' }
        : { title: '通常のプログラムに戻しますか？', text: nameList(moved) + 'が、パンフレットの会場の表示に戻ります。', yes: '通常に戻す' }
      ).then(function (yes) {
        if (!yes) return;
        run(b, msg, function () { return L.write.rain(to); }, {
          busy: '切り替えています…',
          done: to ? '雨天時プログラムに切り替えました。' : '通常のプログラムに戻しました。'
        });
      });
    }
    s.draw = function (ev) {
      if (ev && ev.type !== 'settings' && ev.type !== 'health') return;
      var r = on();
      sw.setAttribute('aria-checked', r ? 'true' : 'false');
      sw.querySelector('.adm-sw-v').textContent = r ? 'オン' : 'オフ';
      stateLine.textContent = r ? 'いまは雨天時プログラムです。' : 'いまは通常のプログラムです。';
    };
    return s;
  }

  /* ================================================================ 掲載内容の修正 */
  function editsSection() {
    var s = section('edits', '掲載内容の修正', 'タイトルや紹介文の誤りを直したり、企画の詳細に注意書きを足したりします。直した内容は、ガイドのすべての画面と検索に使われ、企画の詳細に「運営による修正」と表示されます。');
    var nowBox = el('ul', { class: 'adm-rows' });
    var edBox = el('div', { class: 'adm-editor', hidden: true });
    var fd = finder({ label: '企画をさがして修正', pick: function (p) { leave().then(function (ok) { if (ok) open(p.id); }); } });
    append(s.node, [el('h3', { class: 'adm-sub', text: '修正している企画' }), nowBox, fd.node, edBox]);
    var cur = null;
    var FIELDS = [
      { key: 'title', label: 'タイトル', max: LIM.editTitle },
      { key: 'desc', label: '紹介文', max: LIM.editDesc, rows: 5 },
      { key: 'note', label: '注意書き', max: LIM.editNote, rows: 3 }
    ];
    function what(e) { return FIELDS.filter(function (f) { return !!e[f.key]; }).map(function (f) { return f.label; }).join('・'); }
    function drawNow(box) {
      var ps = F.projects.filter(function (p) { var e = L.edit(p.id); return !!(e && (e.title || e.desc || e.note)); });
      if (!ps.length) { box.appendChild(el('li', { class: 'adm-empty', text: 'いまはありません。すべてもとの掲載内容のとおりです。' })); return; }
      ps.forEach(function (p) {
        var e = L.edit(p.id), pr = L.printed(p.id);
        var b = el('button', { type: 'button', class: 'btn adm-small', 'data-act': 'edit', 'aria-label': '「' + pr.title + '」の修正を変更' }, '変更');
        b.addEventListener('click', function () { leave().then(function (ok) { if (ok) open(p.id); }); });
        box.appendChild(el('li', { class: 'adm-row', 'data-key': p.id }, [
          el('div', { class: 'adm-row-main' }, [
            el('b', { class: 'adm-row-t', text: (p.org !== pr.title ? p.org + ' ' : '') + pr.title }),
            el('span', { class: 'adm-row-x', text: what(e) + 'を修正' + (e.title ? '（いまのタイトル: ' + e.title + '）' : '') }),
            el('span', { class: 'lv-when adm-at', text: L.timeText(e.at) + ' 更新' })
          ]),
          b
        ]));
      });
    }
    // a correction typed and not saved (a description can be long) is not dropped without asking
    function leave() {
      if (!cur || !cur.tr.dirty()) return Promise.resolve(true);
      return ask({ title: '入力中の修正を破棄しますか？', text: '保存していない修正は失われます。', yes: '破棄する', danger: true });
    }
    function open(pid) {
      var p = G.projById[pid];
      if (!p) return;
      clear(edBox);
      edBox.hidden = false;
      var pr = L.printed(pid), msg = msgBox(), note = noteBox();
      var fields = FIELDS.map(function (f) {
        var tf = textField({ label: f.label + '（修正後）', max: f.max, rows: f.rows, hint: '空欄のときは、もとの文のとおりに表示します。' });
        var copy = el('button', { type: 'button', class: 'link-btn', text: 'もとの文を入れて直す' });
        copy.addEventListener('click', function () { tf.set(pr[f.key]); focusEl(tf.input); });
        copy.hidden = !pr[f.key];
        tf.key = f.key;
        tf.box = el('div', { class: 'adm-fix' }, [
          el('p', { class: 'adm-printed' }, [el('span', { class: 'adm-printed-l', text: 'もとの' + f.label }), el('span', { class: 'adm-printed-t', text: pr[f.key] || '（なし）' })]),
          tf.node, copy
        ]);
        return tf;
      });
      var save = actBtn('保存', 'primary', doSave);
      var reset = actBtn('もとの掲載内容に戻す', '', doReset);
      save.setAttribute('data-act', 'save');
      append(edBox, [projectHead(p, function () { leave().then(function (ok) { if (ok) close(); }); }), note].concat(fields.map(function (f) { return f.box; })).concat([el('div', { class: 'btn-row' }, [save, reset]), msg]));
      // the printed words written again are no correction (they are saved as an empty field): so they count here too
      function fixOf(f, v) { return v === (pr[f.key] || '') ? '' : v; }
      var tr = tracker(function (e) {
        fields.forEach(function (f) { f.set(e ? e[f.key] : ''); });
      }, function () { return JSON.stringify(fields.map(function (f) { return fixOf(f, f.get()); })); }, note, function (e) {
        return JSON.stringify(fields.map(function (f) { var v = e ? e[f.key] : ''; return fixOf(f, f.key === 'title' ? normLine(v) : normArea(v)); }));
      });
      cur = { pid: pid, tr: tr, show: function () { reset.hidden = !L.edit(pid); } };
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
      function close() { edBox.hidden = true; clear(edBox); cur = null; focusEl(fd.input); }
      tr.load(L.edit(pid));
      cur.show();
      syncActs();
      focusEl(fields[0].input);
      reveal(edBox, fields[0].input);
    }
    s.draw = function (ev) {
      if (ev && ev.type !== 'edits' && ev.type !== 'health') return;
      redraw(nowBox, drawNow, s.head);
      if (cur) {
        cur.show();
        if (ev && ev.type === 'edits' && ev.ids.indexOf(cur.pid) >= 0) { var e = L.edit(cur.pid); cur.tr.changed(e, e ? e.at : null); }
      }
    };
    return s;
  }

  /* ================================================================ 企画の画像 */
  var OUT = 600, MAX_BYTES = 150 * 1024;
  function imagesSection() {
    var s = section('images', '企画の画像', '企画一覧のカードの左と、企画の詳細に表示する正方形の画像です。画像がない企画には、色付きの四角にクラス名かマークが表示されます。');
    s.node.hidden = true;
    var nowBox = el('ul', { class: 'adm-rows adm-imgs' });
    var edBox = el('div', { class: 'adm-editor', hidden: true });
    var fd = finder({ label: '企画をさがして画像を設定', pick: function (p) { leave().then(function (ok) { if (ok) open(p.id); }); }, mark: function (p) { return L.image(p.id) ? '・画像あり' : ''; } });
    var off = el('p', { class: 'adm-current', role: 'status', hidden: true });
    append(s.node, [off, el('h3', { class: 'adm-sub', text: '画像を設定している企画' }), nowBox, fd.node, edBox]);
    var cur = null;

    function drawNow(box) {
      var ps = F.projects.filter(function (p) { return !!L.image(p.id); });
      if (!ps.length) { box.appendChild(el('li', { class: 'adm-empty', text: 'まだありません。' })); return; }
      ps.forEach(function (p) {
        var im = L.image(p.id);
        var b = el('button', { type: 'button', class: 'btn adm-small', 'data-act': 'edit', 'aria-label': '「' + pname(p) + '」の画像を変更' }, '変更');
        b.addEventListener('click', function () { leave().then(function (ok) { if (ok) open(p.id); }); });
        box.appendChild(el('li', { class: 'adm-row', 'data-key': p.id }, [
          thumb(im, 'adm-thumb'),
          el('div', { class: 'adm-row-main' }, [
            el('b', { class: 'adm-row-t', text: pname(p) }),
            el('span', { class: 'adm-row-x', text: im.alt ? '説明: ' + im.alt : '説明なし' }),
            el('span', { class: 'lv-when adm-at', text: L.timeText(im.at) + ' 保存' })
          ]),
          b
        ]));
      });
    }
    // an image of the store; one that fails to load shows an empty square (the asset is gone or refused)
    function thumb(im, cls) {
      var box = el('span', { class: cls });
      var img = el('img', { alt: im.alt || '', src: im.url, width: '600', height: '600', decoding: 'async', loading: 'lazy' });
      img.addEventListener('error', function () { if (img.parentNode) img.parentNode.removeChild(img); box.classList.add('gone'); });
      box.appendChild(img);
      return box;
    }
    function leave() {
      if (!cur || !cur.pendingImage()) return Promise.resolve(true);
      return ask({ title: '選んだ画像を破棄しますか？', text: 'まだ保存していない画像は失われます。', yes: '破棄する', danger: true });
    }

    function open(pid) {
      var p = G.projById[pid];
      if (!p) return;
      if (cur) cur.drop();
      clear(edBox);
      edBox.hidden = false;
      var msg = msgBox(), note = noteBox();
      var nowFig = el('div', { class: 'adm-nowimg' });
      var fileId = nid('file');
      var file = el('input', { type: 'file', id: fileId, accept: 'image/*', class: 'vh' });
      var pickLabel = el('span', { text: '画像を選ぶ' });
      var pickBtn = el('label', { for: fileId, class: 'btn adm-file' }, [ic('image'), pickLabel]);
      var cropBox = el('div', { class: 'adm-cropbox', hidden: true });
      var alt = textField({ label: '画像の説明（代替テキスト）', max: LIM.imageAlt, required: true, hint: '何が写っているかを短く書いてください。画面の読み上げに使われます。' });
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
        show: function () { showNow(); }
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
            // a pointer that can never be saved from here: its upload goes (another try would upload anew anyway)
            if (e.outcome === 'denied' || e.outcome === 'stopped') discardUpload();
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
      function close() { dropImage(); edBox.hidden = true; clear(edBox); cur = null; focusEl(fd.input); }
      tr.load(L.image(pid));
      showNow();
      syncActs();
      focusEl(pickBtn);
      reveal(edBox, pickBtn);
    }
    // the platform has taken the files away for this view: the controls go, a line says so
    function hideAssets(done) {
      // the focus was in the editor (or nowhere: a control it held went away meanwhile)
      var a = doc.activeElement, had = !a || a === doc.body || edBox.contains(a);
      if (cur) cur.drop();
      cur = null;
      edBox.hidden = true;
      clear(edBox);
      fd.node.hidden = true;
      off.hidden = false;
      off.textContent = (done ? done + ' ' : '') + '画像の保存は、この画面では使えません。';
      if (had) focusEl(s.head);
    }
    s.draw = function (ev) {
      if (ev && ev.type !== 'images' && ev.type !== 'health' && ev.type !== 'edits') return;
      redraw(nowBox, drawNow, s.head);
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
    s.assets = function (a) { s.node.hidden = !a; if (s.chip) s.chip.hidden = !a; };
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
    var card = G.projectCard(p);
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
  function aboutSection() {
    var s = section('about', '表示される範囲', null);
    s.node.appendChild(el('ul', { class: 'note-list adm-about' }, (GH ? GH.about() : [
      'ここで保存した内容は、claude.ai にログインしてこのガイドを開いている方に、すぐに表示されます。',
      'ログインしていない方や、claude.ai の外で開いたガイド（1つのファイルにまとめたものなど）には、パンフレットの内容だけが表示されます。',
      '企画の画像は、ガイドの所有者と別の組織の方には表示されないことがあります。そのときは、画像がないときと同じ表示になります。',
      '非表示にしたお知らせも、ガイドを開ける方ならデータとして読み取れます。公開できない内容は、ここに保存しないでください。',
      langOffered() ? '訪問者についての情報は保存しません。お気に入り、既読のお知らせ、選んだ言語は、それぞれの端末の中にだけ記録されます。'
        : '訪問者についての情報は保存しません。お気に入りと既読のお知らせは、それぞれの端末の中にだけ記録されます。',
      'この管理画面を使えるのは、このガイドの所有者と編集者です。所有者は、claude.ai の共有メニューで編集者を追加できます。'
    ]).map(function (t) { return el('li', { text: t }); })));
    s.draw = function () {};
    return s;
  }

  /* ---------------------------------------------------------------- sections and the view */
  function section(key, title, lead) {
    var hid = 'adm-' + key + '-h';
    var h = el('h2', { id: hid, class: 'adm-h', tabindex: '-1', text: title });
    var node = el('section', { class: 'panel adm-sec', id: 'adm-' + key, 'aria-labelledby': hid }, [h, lead ? el('p', { class: 'adm-lead', text: lead }) : null]);
    return { key: key, label: title, node: node, head: h, draw: null, chip: null };
  }
  // The bar (and, where the screen is tall enough, the row of sections under it) stays at the top of the view: what is
  // scrolled into view or focused lands below them (scroll-padding of the view, from their height).
  var toc = null;
  function stickH() {
    // (a hidden view measures nothing: it is measured again when it shows)
    if (!bar || view.hidden || !bar.offsetHeight) return;
    var h = bar.offsetHeight, t = toc && window.getComputedStyle(toc).position === 'sticky' ? toc.offsetHeight : 0;
    view.style.setProperty('--adm-bar-h', h + 'px');
    view.style.setProperty('--adm-stick-h', h + t + 'px');
  }
  window.addEventListener('resize', function () { if (main && !main.hidden) stickH(); });
  function build() {
    if (main) return;
    // on a short screen the row of sections does not stay at the top: this takes the admin to it
    var jump = el('button', { type: 'button', class: 'adm-jump', 'aria-label': '管理画面の項目へ移動' }, '項目');
    bar = el('div', { class: 'adm-bar' }, [el('span', { class: 'adm-dot', 'aria-hidden': 'true' }), el('span', { class: 'adm-bar-t' }), el('span', { class: 'adm-bar-s' }), jump]);
    root.insertBefore(bar, root.firstChild);
    main = el('div', { class: 'adm-main' });
    var img = imagesSection();
    sections = [statusSection(), stageSection(), newsSection(), rainSection(), editsSection(), img, aboutSection()];
    var SHORT = { status: '状況', stage: 'ステージ', news: 'お知らせ', rain: '雨天', edits: '修正', images: '画像', about: '表示範囲' };
    toc = el('div', { class: 'chip-row adm-toc', role: 'group', 'aria-label': '管理画面の項目へ移動' });
    jump.addEventListener('click', function () {
      toc.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
      focusEl($$('.chip', toc).filter(function (c) { return !c.hidden; })[0]);
    });
    sections.forEach(function (s) {
      var c = el('button', { type: 'button', class: 'chip', text: SHORT[s.key] });
      c.addEventListener('click', function () {
        s.node.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
        focusEl(s.head);
      });
      s.chip = c;
      toc.appendChild(c);
      main.appendChild(s.node);
    });
    img.chip.hidden = true;
    main.insertBefore(toc, main.firstChild);
    // the GitHub copy: where the view saves, and its lock, above everything
    if (GH) main.insertBefore(GH.panel(function () { setAccess('github'); }), main.firstChild);
    root.appendChild(main);
    // (the GitHub copy keeps its images as files in the repository: always there)
    (GH ? Promise.resolve(true) : L.use('assets')).then(function (a) { img.assets(a); stickH(); });
    drawAll(null);
  }
  function drawAll(ev) {
    sections.forEach(function (s) {
      try { s.draw(ev); } catch (e) { report(e); }
    });
    syncActs();
    syncBar();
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
    if (kind === 'github') {
      // the GitHub copy: the password and this device's token first; after 「ロック」 the focus goes to the gate
      if (main) main.hidden = true;
      if (bar) bar.hidden = true;
      GH.gate(gate, function () { setAccess('admin'); }, !!main);
      return;
    }
    if (kind === 'admin') {
      gate.hidden = true;
      clear(gate);
      if (bar) bar.hidden = false;
      build();
      main.hidden = false;
      drawAll(null);
      stickH();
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
      root = el('div', { class: 'view-pad adm', lang: 'ja' }, [
        el('header', { class: 'adm-head' }, [el('h1', { class: 'sec-title', text: '管理画面' }), el('p', { class: 'adm-lead', text: '運営スタッフ用：お知らせ、企画の状況、ステージの遅れと中止、雨天時プログラム、掲載内容の修正、企画の画像' })])
      ]);
      gate = el('div', { class: 'adm-gate', hidden: true });
      root.appendChild(gate);
      view.appendChild(root);
      checkAccess();
    }
  }

  // what other admins change, and the state of the store, reach the open view here (drawing only: no write from here)
  L.on(function (ev) {
    if (!root) return;
    if (ev.type === 'health' && L.health() === 'stopped' && access === 'admin') { setAccess('stopped'); return; }
    if (access !== 'admin' || !main) { syncBar(); return; }
    if (ev.type === 'access' || ev.type === 'seen') { syncActs(); syncBar(); return; }
    drawAll(ev);
  });
  G.onTab(function (tab) {
    if (tab === 'admin') onShow();
    // a dialog left open would keep the whole page out of reach (modal) while its view is hidden: it is cancelled
    else if (asking) asking.cancel();
  });
  if (G.tab() === 'admin') onShow();

  window.ADMIN = { open: onShow };
})();
