/* 文化祭ガイド Canvas 運営システム: 骨組み（見出し・タブ・画面の切り替え・ログインの画面・アカウント・メニュー）。 */
/*
  window.OPS.shell. Loaded last of the ops files: by then every part has registered its screens (OPS.register).

  THE PAGE
    A header (運営システム, today's phase, who is in), a status line, the screen, and the tabs: at the foot on a phone
    (four of them and メニュー), in a row under the header on a PC (900 px wide and 540 px tall or more: every screen).
    The screen is chosen by the address's #name (plain lower-case letters: #now #work #lock #scan #stock #req #hq #shift
    #board #setup #me #menu, and #trial in the trial). Not logged in: the login screen, whatever the name; after the
    login, the screen that was asked for.

  WHICH TABS (design §5.0): by the person's kind (OPS.me().persona). A screen shows when the person may see it
  (OPS.can('view:<id>')), its part says so (view.show(me)), and the day's phase has its feature (view.feat; 本部総務
  keeps it outside the phase, marked 期間外の操作). Outside the whole period every screen shows, read only.

  A SCREEN (what a part registers): { id, feat, title, show(me), mount(host, ctx) }
    mount(host, ctx) builds the screen into host and may return { refresh(why), unmount() } (or a function: unmount).
    ctx: { view, me, phase, day, readOnly, offPhase, setTitle(text) }
    refresh(why): 'tick' (the minute), 'phase', 'cfg', 'clock' (the trial's clock), 'me', 'roster', 'status'

  A PART'S start(me) AND stop(): start when a person is in (after the login, or when the page opens already logged in;
  not while a new password is still to be chosen), stop when that person leaves. Watches that live longer than one
  screen are opened and closed there.

  OPS.shell.go(id), current(), visible(id), ids() (the person's screens, in order), say(text, kind), slot(name) ('top':
  under the header, 'login': under the login form, 'menu': the foot of メニュー), theme(v) ('' | 'light' | 'dark')
*/
(function () {
  'use strict';
  var O = window.OPS, doc = document;
  if (!O || O.shell) return;
  var K = O.kit, S = O.store, A = O.auth, el = K.el, clear = K.clear;

  var NAV = {
    group: { bar: ['work', 'req', 'board'], menu: [] },
    staff: { bar: ['now', 'scan', 'hq', 'shift'], menu: ['work', 'lock', 'stock', 'board'] },
    gen: { bar: ['now', 'lock', 'scan', 'hq'], menu: ['shift', 'work', 'stock', 'board'] },
    fac: { bar: ['now', 'scan', 'stock', 'req'], menu: ['hq', 'shift', 'work', 'lock', 'board'] },
    soumu: { bar: ['work', 'hq', 'lock', 'scan'], menu: ['now', 'stock', 'req', 'shift', 'board', 'setup'] }
  };
  var LABEL = { now: 'いま', work: '作業', lock: '鍵閉め', scan: '貸出', stock: '在庫', req: '申請', hq: '本部', shift: 'シフト', board: '掲示板', setup: '設定', me: 'アカウント', menu: 'メニュー', trial: 'お試し' };
  var LABEL_BY = { soumu: { work: '総務' }, group: { req: '備品' } };
  var CORE = { me: 1, menu: 1 };

  var root = null, main = null, phaseLine = null, whoLink = null, band = null, noticeLine = null, sayLine = null, tabsPc = null, tabbar = null, slots = {};
  var cur = { id: '', handle: null, node: null }, started = false, wanted = '', lastMinute = -1, lastDay = '', lastPhase = '', saidOnce = '', loginHint = null;

  /* ---------------------------------------------------------------- the frame */
  function build() {
    root = doc.getElementById('ops');
    if (!root) { root = el('div', { id: 'ops', class: 'ops' }); doc.body.appendChild(root); }
    clear(root);
    root.className = 'ops';
    phaseLine = el('p', { class: 'ops-phase', id: 'ops-phase' });
    whoLink = el('a', { class: 'ops-who', href: '#me', hidden: true });
    slots.top = el('div', { class: 'ops-slot-top' });
    band = el('p', { class: 'ops-band', role: 'status', hidden: true });
    noticeLine = el('p', { class: 'ops-notice', hidden: true });
    sayLine = el('p', { class: 'ops-say', role: 'status', hidden: true });
    tabsPc = el('nav', { class: 'ops-tabs', 'aria-label': '画面', hidden: true });
    tabbar = el('nav', { class: 'ops-tabbar', 'aria-label': '画面', hidden: true });
    main = el('main', { class: 'ops-main', id: 'ops-main', tabindex: '-1' });
    root.appendChild(el('a', { class: 'ops-skip', href: '#ops-main', text: '本文へ進む', on: { click: function (e) { e.preventDefault(); K.focusEl(main); } } }));
    root.appendChild(el('header', { class: 'ops-head' }, el('div', { class: 'ops-head-in' }, [
      el('h1', { class: 'ops-title', text: '運営システム' }), phaseLine, whoLink
    ])));
    root.appendChild(tabsPc);
    root.appendChild(el('div', { class: 'ops-lines' }, [slots.top, band, noticeLine, sayLine]));
    root.appendChild(main);
    root.appendChild(tabbar);
    main.appendChild(el('p', { class: 'ops-loading', text: '読み込み中…' }));
  }
  function slot(name) { return slots[name] || null; }

  /* ---------------------------------------------------------------- light and dark */
  var THEME_KEY = 'canvas-ops:v1:x:theme', hostTheme = null;
  function themeNow() { try { var v = window.localStorage.getItem(THEME_KEY); return v === 'light' || v === 'dark' ? v : ''; } catch (e) { return ''; } }
  function theme(v) {
    var h = doc.documentElement;
    if (hostTheme === null) hostTheme = h.getAttribute('data-theme') || '';
    if (v === undefined) v = themeNow();
    else { try { if (v) window.localStorage.setItem(THEME_KEY, v); else window.localStorage.removeItem(THEME_KEY); } catch (e) { /* this visit only */ } }
    if (v === 'light' || v === 'dark') h.setAttribute('data-theme', v);
    else if (hostTheme) h.setAttribute('data-theme', hostTheme);
    else h.removeAttribute('data-theme');
    return v;
  }

  /* ---------------------------------------------------------------- the lines under the header */
  function headNow() {
    var day = O.phase.today(), ph = O.phase.now();
    clear(phaseLine);
    phaseLine.appendChild(el('span', { class: 'ops-phase-w', text: O.phase.word(ph) }));
    phaseLine.appendChild(el('span', { class: 'ops-phase-d', text: O.clock.dayText(day) + ' ' + O.clock.timeText(O.clock.now()) }));
    var me = A.me();
    whoLink.hidden = !me;
    if (me) { whoLink.textContent = me.name; whoLink.setAttribute('aria-label', 'アカウント: ' + me.name + '（' + me.roleWord + '）'); }
  }
  var BAND = {
    loading: '読み込み中…',
    stale: '最新ではない可能性があります。',
    slow: '読み込めません。電波を確認して、もう一度開いてください。',
    none: '接続できません。',
    error: '接続できません。ページを開き直してください。'
  };
  function bandNow() {
    var h = started || S.health() !== 'live' ? S.health() : 'loading';
    var t = BAND[h] || '';
    if (!t && S.backend() === 'local' && !S.persistent()) t = 'このブラウザは保存ができないため、ページを閉じると記録が消えます。';
    band.hidden = !t;
    if (band.textContent !== t) band.textContent = t;
    band.className = 'ops-band' + (h === 'none' || h === 'error' || h === 'slow' ? ' err' : '');
    root.classList.toggle('ops-unsure', h !== 'live');
    var c = O.cfg(), ph = O.phase.now(), lines = [];
    if (ph === 'out') lines.push('運営システムの期間（' + md(c.days.prepFrom) + '〜' + md(c.days.cl) + '）ではありません。見るだけです。');
    if (c.notice && A.me()) lines.push(c.notice);
    noticeLine.hidden = !lines.length;
    var nt = lines.join(' ／ ');
    if (noticeLine.textContent !== nt) noticeLine.textContent = nt;
  }
  function md(day) { return +day.slice(5, 7) + '月' + +day.slice(8, 10) + '日'; }
  function say(text, kind) {
    sayLine.hidden = !text;
    sayLine.className = 'ops-say' + (kind ? ' ' + kind : '');
    sayLine.textContent = text || '';
  }

  /* ---------------------------------------------------------------- which screens, for whom */
  function featOn(v) {
    if (!v.feat) return true;
    var list = Array.isArray(v.feat) ? v.feat : [v.feat];
    for (var i = 0; i < list.length; i++) if (O.phase.feat(list[i])) return true;
    return false;
  }
  function viewInfo(id) { var x = O.viewOf(id); return x ? x.view : null; }
  // '' (not shown), 'on', 'off' (outside the day's phase: 本部総務 only), 'ro' (outside the whole period: read only)
  function mode(id, me) {
    me = me === undefined ? A.me() : me;
    var v = viewInfo(id);
    if (!v || !O.can('view:' + id, me)) return '';
    if (v.show && !v.show(me)) return '';
    if (CORE[id] || !me) return 'on';
    if (featOn(v)) return 'on';
    if (O.phase.now() === 'out') return me.soumu ? 'on' : 'ro';
    return me.soumu ? 'off' : '';
  }
  function visible(id) { return mode(id) !== ''; }
  function navOf(me) {
    var n = me ? NAV[me.persona] || NAV.staff : { bar: [], menu: [] };
    var bar = n.bar.filter(function (id) { return mode(id, me) !== ''; });
    var rest = n.menu.filter(function (id) { return mode(id, me) !== ''; });
    // a screen a part registered that the table does not name: at the end of メニュー
    O.views().forEach(function (v) { if (!CORE[v.id] && v.id !== 'trial' && n.bar.indexOf(v.id) < 0 && n.menu.indexOf(v.id) < 0 && mode(v.id, me) !== '') rest.push(v.id); });
    return { bar: bar, menu: rest };
  }
  function ids() { var n = navOf(A.me()); return n.bar.concat(n.menu); }
  function label(id, me) {
    me = me || A.me();
    var by = me && LABEL_BY[me.persona];
    return (by && by[id]) || LABEL[id] || (viewInfo(id) && viewInfo(id).title) || id;
  }
  function tabLink(id, me, withIcon) {
    var a = el('a', { class: 'ops-tab', href: '#' + id, 'data-view': id }, [withIcon ? K.ic(id) : null, el('span', { class: 'ops-tab-l', text: label(id, me) })]);
    if (id === cur.id) a.setAttribute('aria-current', 'page');
    return a;
  }
  function navNow() {
    var me = A.me(), inside = !!me && A.state() === 'in', n = navOf(inside ? me : null);
    clear(tabsPc);
    clear(tabbar);
    tabsPc.hidden = tabbar.hidden = !inside;
    root.classList.toggle('ops-in', inside);
    if (!inside) return;
    n.bar.concat(n.menu).forEach(function (id) { tabsPc.appendChild(tabLink(id, me, false)); });
    tabsPc.appendChild(el('span', { class: 'ops-tabs-gap' }));
    tabsPc.appendChild(tabLink('me', me, false));
    n.bar.forEach(function (id) { tabbar.appendChild(tabLink(id, me, true)); });
    var m = tabLink('menu', me, true);
    // (メニュー stands for the screens it lists)
    if (cur.id !== 'menu' && n.bar.indexOf(cur.id) < 0 && cur.id) m.setAttribute('aria-current', 'true');
    tabbar.appendChild(m);
  }

  /* ---------------------------------------------------------------- showing a screen */
  function hashName() { var h = String(window.location.hash || '').replace(/^#/, ''); return /^[a-z]{2,10}$/.test(h) ? h : ''; }
  function leave() {
    var h = cur.handle;
    cur.handle = null;
    if (h) { try { if (typeof h === 'function') h(); else if (typeof h.unmount === 'function') h.unmount(); } catch (e) { K.report(e); } }
    if (K.cancelAsk) K.cancelAsk();
  }
  function refresh(why) {
    var h = cur.handle;
    if (h && typeof h.refresh === 'function') { try { h.refresh(why); } catch (e) { K.report(e); } }
  }
  function frame(id, title) {
    var hid = 'ops-v-' + id + '-h';
    var h = el('h2', { class: 'ops-h', id: hid, tabindex: '-1', text: title });
    var body = el('div', { class: 'ops-view-body' });
    var node = el('section', { class: 'ops-view', id: 'ops-v-' + id, 'aria-labelledby': hid, 'data-view': id }, [h, body]);
    return { node: node, head: h, body: body };
  }
  function show(id, focus) {
    var me = A.me(), v = viewInfo(id), md0 = mode(id, me);
    leave();
    clear(main);
    cur.id = id;
    var f = frame(id, (v && v.title) || label(id, me));
    cur.node = f.node;
    main.appendChild(f.node);
    if (md0 === 'off') f.body.appendChild(K.note('期間外の操作です（この機能は、今日の段階では使いません）。訂正のために開いています。', 'warn'));
    if (md0 === 'ro') f.body.appendChild(K.note('運営システムの期間ではないため、見るだけです。', 'warn'));
    var host = el('div', { class: 'ops-view-in' });
    f.body.appendChild(host);
    var ctx = { view: id, me: me, phase: O.phase.now(), day: O.phase.today(), readOnly: md0 === 'ro', offPhase: md0 === 'off', setTitle: function (t) { f.head.textContent = t; } };
    try { cur.handle = v.mount(host, ctx) || null; } catch (e) { K.report(e); host.appendChild(K.note('この画面を表示できませんでした。ページを開き直してください。', 'err')); }
    navNow();
    O.emit('route', id);
    if (focus) K.focusEl(f.head);
    try { window.scrollTo(0, 0); } catch (e) { /* no window to scroll */ }
  }
  function firstView() { var n = navOf(A.me()); return n.bar[0] || n.menu[0] || 'me'; }
  function route(focus) {
    if (!started) return;
    var st = A.state(), name = hashName();
    headNow();
    bandNow();
    if (S.health() === 'none') { leave(); cur.id = ''; clear(main); navNow(); main.appendChild(noStore()); return; }
    if (st !== 'in') {
      if (name && name !== 'me' && name !== 'menu') wanted = name;
      leave();
      cur.id = '';
      navNow();
      clear(main);
      if (O.config.trial && name === 'trial' && viewInfo('trial')) { cur.id = 'trial'; show('trial', focus); return; }
      main.appendChild(st === 'must' ? mustScreen() : loginScreen());
      return;
    }
    // (the screen that was asked for before the login)
    if (!name && wanted && visible(wanted)) { name = wanted; setHash(name); }
    wanted = '';
    if (!name || !visible(name)) {
      var first = firstView();
      if (hashName() !== first) { setHash(first); }
      name = first;
    }
    if (name === cur.id && cur.handle !== null && !focus) { navNow(); return; }
    show(name, focus);
  }
  function setHash(id) {
    try { window.history.replaceState(null, '', id ? '#' + id : window.location.pathname + window.location.search); } catch (e) { window.location.hash = id; }
  }
  function go(id) {
    if (hashName() === id) { route(true); return; }
    window.location.hash = id;
  }
  function noStore() {
    return el('section', { class: 'ops-view ops-gate' }, [
      el('h2', { class: 'ops-h', text: '接続できません' }),
      K.note(S.backend() === 'http' ? 'この置き場所の保存先は、まだ使えません。' : '保存先に接続できません。ログインの状態を確かめて、ページを開き直してください。', 'err')
    ]);
  }

  /* ---------------------------------------------------------------- the login screen */
  function loginScreen() {
    var idF = K.textField({ label: 'ID', name: 'username', autocomplete: 'username', plain: true, required: true, id: 'ops-login-id' });
    var pwF = K.textField({ label: 'パスワード', type: 'password', name: 'password', autocomplete: 'current-password', required: true, id: 'ops-login-pw' });
    var showPw = K.checkbox('パスワードを表示する');
    var keep = K.checkbox('この端末でログインしたままにする（自分の端末だけ）');
    var msg = K.msgBox();
    var go1 = el('button', { type: 'submit', class: 'btn primary', text: 'ログイン' });
    showPw.input.addEventListener('change', function () { pwF.input.type = showPw.input.checked ? 'text' : 'password'; });
    var form = el('form', { class: 'ops-form', novalidate: true, 'aria-labelledby': 'ops-login-h' }, [idF.node, pwF.node, showPw.node, keep.node, msg, el('div', { class: 'ops-btns' }, go1)]);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (K.firstProblem([idF, pwF], msg)) return;
      var pw = pwF.input.value;
      K.run(go1, msg, function () { return A.login(idF.get(), pw, keep.input.checked); }, { busy: '確かめています…', done: '', fail: 'ログインできませんでした。もう一度お試しください。' }).then(function (res) {
        pw = '';
        if (res) { pwF.set(''); return; }
        pwF.set('');
        K.focusEl(pwF.input);
      });
    });
    slots.login = el('div', { class: 'ops-login-extra' });
    // (who the platform says is looking comes a moment after the page: the line is filled when it is known)
    var hint = el('div');
    loginHint = function () {
      var v = S.viewer();
      if (!hint.firstChild && v && v.edit === false) hint.appendChild(K.note('この画面では、企画団体の ID だけが使えます（委員の名簿を読む権限がありません）。'));
    };
    loginHint();
    var node = el('section', { class: 'ops-view ops-gate', 'aria-labelledby': 'ops-login-h' }, [
      el('h2', { class: 'ops-h', id: 'ops-login-h', tabindex: '-1', text: 'ログイン' }),
      el('p', { class: 'adm-lead', text: '第35回文化祭「Canvas」の文化祭実行委員会と企画団体の専用です。' }),
      saidOnce ? K.note(saidOnce, 'warn') : null,
      form,
      el('p', { class: 'adm-hint', text: '企画団体の方: 総務から受け取った団体の ID とパスワードを入れてください。' }),
      hint, slots.login
    ]);
    saidOnce = '';
    O.emit('loginscreen', { node: slots.login });
    return node;
  }
  function newPwFields() {
    var a = K.textField({ label: '新しいパスワード', type: 'password', name: 'new-password', autocomplete: 'new-password', required: true, hint: '8文字以上。ID や名前を含めないでください。' });
    var b = K.textField({ label: '新しいパスワード（もう一度）', type: 'password', name: 'new-password-2', autocomplete: 'new-password', required: true });
    var showPw = K.checkbox('パスワードを表示する');
    showPw.input.addEventListener('change', function () { a.input.type = b.input.type = showPw.input.checked ? 'text' : 'password'; });
    return { a: a, b: b, show: showPw, same: function (msg) { if (a.input.value !== b.input.value) { K.say(msg, '2つのパスワードが同じではありません。', 'err'); K.focusEl(b.input); return false; } return true; } };
  }
  // after the first login with an issued password: a new one, before anything else
  function mustScreen() {
    var f = newPwFields(), msg = K.msgBox();
    // (the page was opened again since the login: the issued password is asked for once more)
    var curF = A.fresh() ? null : K.textField({ label: '総務から受け取ったパスワード', type: 'password', name: 'password', autocomplete: 'current-password', required: true });
    var ok = el('button', { type: 'submit', class: 'btn primary', text: 'パスワードを変える' });
    var out = K.btn('ログアウト', '', function () { A.logout(); });
    var form = el('form', { class: 'ops-form', novalidate: true }, [curF ? curF.node : null, f.a.node, f.b.node, f.show.node, msg, el('div', { class: 'ops-btns' }, [ok, out])]);
    if (curF) f.show.input.addEventListener('change', function () { curF.input.type = f.show.input.checked ? 'text' : 'password'; });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (K.firstProblem((curF ? [curF] : []).concat([f.a, f.b]), msg) || !f.same(msg)) return;
      var pw = f.a.input.value, cur = curF ? curF.input.value : null;
      K.run(ok, msg, function () { return A.changeOwn(cur, pw); }, { busy: '保存しています…', done: 'パスワードを変えました。', fail: 'パスワードを変えられませんでした。もう一度お試しください。' }).then(function () { pw = ''; cur = ''; f.a.set(''); f.b.set(''); if (curF) curF.set(''); });
    });
    var me = A.me();
    return el('section', { class: 'ops-view ops-gate', 'aria-labelledby': 'ops-must-h' }, [
      el('h2', { class: 'ops-h', id: 'ops-must-h', tabindex: '-1', text: '新しいパスワードを決めてください' }),
      el('p', { class: 'adm-lead', text: (me ? me.name + ' さん。' : '') + '総務から受け取ったパスワードは、最初の1回だけ使えます。これから使うパスワードを決めてください。' }),
      form
    ]);
  }

  /* ---------------------------------------------------------------- アカウント and メニュー (the shell's own screens) */
  function mountMe(host) {
    var me = A.me();
    if (!me) return null;
    host.appendChild(K.dl([['名前', me.name], ['役割', me.roleWord + (me.trial ? '（お試し: パスワードなしで入っています）' : '')], ['ID', me.login || '－']]));
    host.appendChild(K.sub('パスワード'));
    if (O.can('pw:own', me)) {
      var curF = K.textField({ label: '今のパスワード', type: 'password', name: 'password', autocomplete: 'current-password', required: true });
      var f = newPwFields(), msg = K.msgBox();
      var ok = el('button', { type: 'submit', class: 'btn primary', text: 'パスワードを変える' });
      var form = el('form', { class: 'ops-form', novalidate: true }, [curF.node, f.a.node, f.b.node, f.show.node, msg, el('div', { class: 'ops-btns' }, ok)]);
      f.show.input.addEventListener('change', function () { curF.input.type = f.show.input.checked ? 'text' : 'password'; });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (K.firstProblem([curF, f.a, f.b], msg) || !f.same(msg)) return;
        var c = curF.input.value, n = f.a.input.value;
        K.run(ok, msg, function () { return A.changeOwn(c, n); }, { busy: '保存しています…', done: 'パスワードを変えました。', fail: 'パスワードを変えられませんでした。もう一度お試しください。' }).then(function (res) {
          c = n = '';
          if (res) { curF.set(''); f.a.set(''); f.b.set(''); }
        });
      });
      host.appendChild(form);
    } else host.appendChild(K.note(me.trial ? '「役割を試す」で入っている間は、パスワードを変えられません。' : 'この ID のパスワードは、管理画面で変えてください。'));
    host.appendChild(K.sub('表示'));
    var th = K.radios('明るさ', [{ value: '', label: '端末の設定に合わせる' }, { value: 'light', label: '明るい' }, { value: 'dark', label: '暗い' }], function (v) { theme(v); });
    th.set(themeNow());
    host.appendChild(th.node);
    host.appendChild(K.sub('ログアウト'));
    host.appendChild(el('div', { class: 'ops-btns' }, K.btn('ログアウト', '', function () { A.logout(); })));
    return null;
  }
  function mountMenu(host) {
    var me = A.me(), n = navOf(me);
    var items = n.menu.concat(['me']).map(function (id) {
      return el('a', { class: 'ops-menu-a', href: '#' + id }, [K.ic(id), el('span', { text: label(id, me) }), mode(id, me) === 'off' ? el('span', { class: 'ops-menu-n', text: '期間外' }) : null]);
    });
    host.appendChild(el('nav', { 'aria-label': 'メニュー' }, K.rows(items)));
    if (n.bar.length) {
      host.appendChild(K.sub('下のタブにある画面'));
      host.appendChild(el('nav', { 'aria-label': '下のタブにある画面' }, K.rows(n.bar.map(function (id) { return el('a', { class: 'ops-menu-a', href: '#' + id }, [K.ic(id), el('span', { text: label(id, me) })]); }))));
    }
    slots.menu = el('div', { class: 'ops-menu-extra' });
    host.appendChild(slots.menu);
    O.emit('menuscreen', { node: slots.menu });
    host.appendChild(el('div', { class: 'ops-btns' }, K.btn('ログアウト', '', function () { A.logout(); })));
    return null;
  }
  O.register({ id: 'shell', title: '骨組み', views: [
    { id: 'me', title: 'アカウント', mount: mountMe },
    { id: 'menu', title: 'メニュー', mount: mountMenu }
  ] });

  /* ---------------------------------------------------------------- the clock, the store, the person: what follows */
  function tick() {
    var t = O.clock.now(), m = Math.floor(t / 60000);
    if (m === lastMinute) return;
    lastMinute = m;
    var day = O.phase.today(), ph = O.phase.now(), moved = day !== lastDay || ph !== lastPhase;
    lastDay = day; lastPhase = ph;
    headNow();
    if (moved) { O.emit('phase', { phase: ph, day: day }); return; }
    O.emit('tick', t);
    refresh('tick');
  }
  function start() {
    build();
    theme();
    headNow();
    bandNow();
    O.on('status', function () { bandNow(); if (loginHint) loginHint(); if (started && S.health() === 'none') route(); else refresh('status'); });
    O.on('cfg', function () { headNow(); bandNow(); if (started) { navNow(); if (cur.id && A.state() === 'in' && !visible(cur.id)) route(); else refresh('cfg'); } });
    // the day or its phase changed: the open screen is built again for the new day (the shell's own screens stay)
    O.on('phase', function () {
      headNow();
      bandNow();
      if (!started) return;
      if (A.state() !== 'in' || !cur.id || CORE[cur.id]) { navNow(); refresh('phase'); return; }
      show(visible(cur.id) ? cur.id : firstView(), false);
      if (hashName() !== cur.id) setHash(cur.id);
    });
    O.on('clock', function () { lastMinute = -1; tick(); refresh('clock'); });
    O.on('roster', function () { refresh('roster'); });
    O.on('say', function (t) { saidOnce = String(t || ''); });
    var lastWho = '';
    O.on('me', function (me) {
      var who = me ? me.k + '/' + me.id + '/' + me.persona + '/' + (me.must ? 1 : 0) : '';
      headNow();
      bandNow();
      if (!started) return;
      partsNow();
      if (who !== lastWho) {
        // just logged in from アカウント or メニュー (the login screen was shown there): on to the person's first screen
        if (who && !lastWho && A.state() === 'in' && CORE[hashName()]) setHash(firstView());
        // logged out: the next person does not start on the screen this one left
        if (!who) { wanted = ''; if (hashName() && hashName() !== 'trial') setHash(''); }
        lastWho = who; say(''); leave(); cur.id = ''; route(true); return;
      }
      navNow();
      refresh('me');
    });
    window.addEventListener('hashchange', function () { route(true); });
    K.onWide(function () { navNow(); });
    window.setInterval(tick, 5000);
    doc.addEventListener('visibilitychange', function () { if (!doc.hidden) tick(); });
    var slow = window.setTimeout(function () { if (!started) { band.hidden = false; band.textContent = BAND.slow; band.className = 'ops-band err'; } }, S.TIMEOUT);
    var extra = O.config.trial ? O.load('ops-trial.js').then(null, function () { return null; }) : Promise.resolve();
    S.init().then(function (info) {
      if (info.ok) {
        S.watch({ doc: 'opcfg/main' }, function (snap) { if (snap.exists) O.setCfg(snap.data); else if (snap.live) O.setCfg(null); }, U_noop);
      }
      return extra;
    }).then(function () {
      return S.health() === 'none' ? false : A.restore();
    }).then(null, function () { return false; }).then(function () {
      window.clearTimeout(slow);
      started = true;
      var me = A.me();
      lastWho = me ? me.k + '/' + me.id + '/' + me.persona + '/' + (me.must ? 1 : 0) : '';
      lastMinute = Math.floor(O.clock.now() / 60000); lastDay = O.phase.today(); lastPhase = O.phase.now();
      partsNow();
      route(false);
      O.emit('started', null);
    });
  }
  function U_noop() { /* nothing */ }
  // the parts' own start and stop: start(me) when a person is in (not while a new password is still to be chosen),
  // stop() when that person leaves or becomes someone else. A part that throws does not stop the others.
  var running = '';
  function partsNow() {
    var me = A.state() === 'in' ? A.me() : null;
    var key = me ? me.k + '/' + me.id + '/' + me.persona : '';
    if (key === running) return;
    if (running) O.mods.forEach(function (m) { if (m.stop) { try { m.stop(); } catch (e) { K.report(e); } } });
    running = key;
    if (key) O.mods.forEach(function (m) { if (m.start) { try { m.start(me); } catch (e) { K.report(e); } } });
  }

  O.shell = { go: go, current: function () { return cur.id; }, visible: visible, mode: mode, ids: ids, label: label, say: say, slot: slot, theme: theme, themeNow: themeNow, refresh: refresh, route: route, NAV: NAV };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})();
