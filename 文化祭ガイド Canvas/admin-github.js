/* 文化祭ガイド Canvas: GitHub Pages に置いたコピーの管理画面の入口（パスワードとトークン）と、保存先の表示。 */
/*
  On the copy of the guide on GitHub Pages (LIVE.github, live-github.js) the admin view (#admin, admin.js) is reached
  only by its address. Before it shows:
    1. the password. It keeps visitors out of the staff's page, nothing more: its hash is in this public file, so it can
       be found by trying. What lets anyone save is step 2. Only a salted slow hash is here (PASS: PBKDF2-SHA-256
       through crypto.subtle); a new one is made with set_password.py, kept with the build notes outside the app files.
       Wrong tries are slowed down (from the third, 5 s, then twice as long each time, at most 60 s; counted on this
       device). Once right, this visit stays open (sessionStorage) until the tab is closed or 「ロック」 is pressed.
       Without crypto.subtle (an http:// address) the page says to open it at its https:// address.
    2. the GitHub token of this device: a fine-grained personal access token for this one repository with Contents: Read
       and write. Checked at once (LIVE.github.setToken); kept on this device or for this visit only, as chosen.
  Then admin.js builds its view; panel() is the box at its top: where it saves, whose token, 「ロック」 and
  「トークンを削除」, and when visitors will see the last save.

  MEMBERS (data/members.json, members-crypto.js; the design: S/work/members/DESIGN.md, and S/work/ghadmin/DESIGN.md for the
  members taken over from the platform: pending items, setup, join). Once the first 総務 is registered
  the two steps above are gone: the gate reads the members' list from GitHub Pages and asks for a login ID and a password
  (admin.js draws that form for both copies of the guide); the password opens this member's key, the key opens the list
  and the GitHub token kept in it, and the token is used from memory only (LIVE.github.useToken). The shared password
  then opens nothing, and a token kept on this device by the older way in is erased. Reload, 「ロック」 or 30 minutes
  without use: everything that was opened is dropped, and the member logs in again.
  window.ADMIN_MEMBERS (the same shape as admin.js's own for the platform): see the end of this file.
  Loaded before admin.js. Nothing here runs on the platform, or for visitors who never open #admin.

  window.ADMIN_GH (only while LIVE.github is there)
    gate(node, onOpen, again, loginUI)   draws the steps above into node (admin.js's gate box); onOpen() once both are
                              passed; with a members' list: loginUI(node, again) (admin.js) asks for the ID and password
    panel(onLock) -> node     the box at the top of the view; onLock() after 「ロック」 or 「トークンを削除」 (admin.js
                              then hides the view and calls gate again)
    about()                   the lines of 表示される範囲 for this copy
    SOON                      the words for when visitors see a save
*/
(function () {
  'use strict';

  var G = window.GUIDE, L = window.LIVE, doc = document;
  if (!G || !L || !L.github || window.ADMIN_GH) return;
  var GH = L.github, el = G.el, clear = G.clear, MC = window.MEMBERS_CRYPTO || null;
  // the members: the list read last (a parsed data/members.json), and this page's session once a member has logged in
  // (sess: { e, privKey (a CryptoKey that cannot be exported), pub, meta (the opened list), token, fresh }): memory only
  // text: the text of that file; seen: the newest version this page has taken from the repository ({ s, r, h }, below)
  var mb = { phase: 'unknown', file: null, text: null, seen: null, sess: null, pend: null, fns: [], timer: 0, idle: 0 };

  // the password's hash (not the password): python3 set_password.py prints a new line
  var PASS = 'pbkdf2-sha256$300000$S1wdvR7kbBzHaIsumkSJeg==$WjH0KKYzS1j9DabuSMMvmQDFvQ0GOxp8Q3HyZ9ErGSA=';
  var OPEN_KEY = 'sfcfes35.ghOpen', TRIES_KEY = 'sfcfes35.ghTries';
  var NEW_TOKEN = 'https://github.com/settings/personal-access-tokens/new';
  var SOON = '訪問者の画面には、GitHub での公開が終わると反映されます（1〜2分、ときにはもう少しかかります）。';
  var seq = 0;
  function nid(p) { seq += 1; return 'agh-' + p + '-' + seq; }
  function focusEl(n) { if (!n) return; try { n.focus({ preventScroll: false }); } catch (e) { n.focus(); } }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hm(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function store(kind) { try { return kind === 'local' ? window.localStorage : window.sessionStorage; } catch (e) { return null; } }
  function getItem(kind, k) { var s = store(kind); try { return s ? s.getItem(k) : null; } catch (e) { return null; } }
  function setItem(kind, k, v) { var s = store(kind); try { if (s) { if (v === null) s.removeItem(k); else s.setItem(k, v); } } catch (e) { /* this page only */ } }

  /* ---------------------------------------------------------------- the password */
  // the mark of an open visit: the end of the hash (a new password closes every open visit)
  var MARK = PASS.slice(-16);
  var openHere = false;
  function isOpen() { return openHere || getItem('session', OPEN_KEY) === MARK; }
  function setOpen(on) { openHere = on; setItem('session', OPEN_KEY, on ? MARK : null); }
  function subtle() { try { return window.crypto && window.crypto.subtle && typeof window.crypto.subtle.deriveBits === 'function' ? window.crypto.subtle : null; } catch (e) { return null; } }
  function b64bytes(s) { var bin = window.atob(s), out = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
  // Promise<boolean>
  function verify(pw) {
    var p = PASS.split('$'), cs = subtle();
    if (p.length !== 4 || p[0] !== 'pbkdf2-sha256' || !cs) return Promise.resolve(false);
    var salt = b64bytes(p[2]), want = b64bytes(p[3]), iter = parseInt(p[1], 10);
    return Promise.resolve().then(function () {
      return cs.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
    }).then(function (k) {
      return cs.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: iter }, k, want.length * 8);
    }).then(function (bits) {
      var got = new Uint8Array(bits), diff = got.length ^ want.length;
      for (var i = 0; i < want.length; i++) diff |= got[i] ^ want[i];
      return diff === 0;
    }, function () { return false; });
  }
  // wrong tries on this device: { n, t }; from the third, a wait before the next
  function tries() {
    var v = null;
    try { v = JSON.parse(getItem('local', TRIES_KEY) || 'null'); } catch (e) { v = null; }
    return v && typeof v.n === 'number' && typeof v.t === 'number' ? v : { n: 0, t: 0 };
  }
  function waitLeft() {
    var t = tries();
    if (t.n < 3) return 0;
    var ms = Math.min(60000, 5000 * Math.pow(2, t.n - 3));
    return Math.max(0, t.t + ms - Date.now());
  }
  function wrong() { var t = tries(); setItem('local', TRIES_KEY, JSON.stringify({ n: t.n + 1, t: Date.now() })); }

  /* ---------------------------------------------------------------- pieces */
  function say(box, text, kind) {
    box.className = 'adm-msg' + (kind ? ' ' + kind : '');
    if (text && box.textContent === text) {
      // the same words again are read out again
      box.textContent = '';
      window.setTimeout(function () { box.textContent = text; }, 60);
    } else box.textContent = text || '';
  }
  function heading(text) { return el('h2', { class: 'adm-gate-t', tabindex: '-1', text: text }); }
  // a secret field with its label, a show/hide toggle and a line for what went wrong (tied to the field)
  function secretField(o) {
    var id = nid('f'), hid = nid('h'), mid = nid('m');
    var input = el('input', { id: id, class: 'adm-input agh-secret', type: 'password', name: o.name, autocomplete: o.autocomplete,
      spellcheck: 'false', autocapitalize: 'off', 'aria-describedby': (o.hint ? hid + ' ' : '') + mid });
    if (o.autocomplete === 'off') input.setAttribute('data-lpignore', 'true');
    // its name says what it does now (表示 / 隠す), the visible word inside it
    var show = el('button', { type: 'button', class: 'btn agh-show', 'aria-controls': id, 'aria-label': o.label + 'を表示', text: '表示' });
    show.addEventListener('click', function () {
      var on = input.type === 'password';
      input.type = on ? 'text' : 'password';
      show.textContent = on ? '隠す' : '表示';
      show.setAttribute('aria-label', o.label + (on ? 'を隠す' : 'を表示'));
    });
    var msg = el('p', { id: mid, class: 'adm-msg', role: 'status' });
    var node = el('div', { class: 'adm-field' }, [
      el('label', { for: id, class: 'adm-label', text: o.label }),
      el('div', { class: 'agh-row' }, [input, show]),
      o.hint ? el('p', { id: hid, class: 'adm-hint', text: o.hint }) : null,
      msg
    ]);
    return { node: node, input: input, msg: msg,
      bad: function (text) { input.setAttribute('aria-invalid', 'true'); say(msg, text, 'err'); },
      ok: function (text, kind) { input.removeAttribute('aria-invalid'); say(msg, text, kind); } };
  }
  function homeBtn() {
    var b = el('button', { type: 'button', class: 'btn', text: 'ホームへ' });
    b.addEventListener('click', function () { G.go('home'); });
    return b;
  }
  function busy(btn, on) { if (on) btn.setAttribute('aria-disabled', 'true'); else btn.removeAttribute('aria-disabled'); }
  function isBusy(btn) { return btn.getAttribute('aria-disabled') === 'true'; }

  /* ---------------------------------------------------------------- the gate */
  var waitTimer = 0;
  // the view is open. After a step taken here (a token entered, a check asked again) the view starts at its top and the
  // focus goes to the box that says where it saves (the form that had it is gone)
  function opened(onOpen, stepped) {
    onOpen();
    var hd = doc.getElementById('agh-panel-h'), v = doc.getElementById('v-admin');
    if (!stepped || !hd) return;
    if (v) v.scrollTop = 0;
    hd.setAttribute('tabindex', '-1');
    try { hd.focus({ preventScroll: true }); } catch (e) { hd.focus(); }
  }
  function gate(node, onOpen, again, loginUI) {
    window.clearTimeout(waitTimer);
    clear(node);
    node.hidden = false;
    node.className = 'adm-gate agh-gate';
    node.setAttribute('aria-busy', 'false');
    if (!subtle() || !MC || !MC.ok()) { insecure(node); return; }
    if (mb.sess) { opened(onOpen, again); return; }
    // which way in: the members' list on GitHub Pages, or (before the first 総務) the password and this device's token
    node.setAttribute('aria-busy', 'true');
    var h = heading('確認しています…');
    node.appendChild(h);
    GH.members.pages().then(function (r) {
      node.setAttribute('aria-busy', 'false');
      if (!node.contains(h)) return;
      clear(node);
      if (r.status === 'none') { mb.phase = 'none'; legacy(node, onOpen, again, loginUI); return; }
      if (r.status === 'ok') {
        var f = MC.parse(r.text);
        if (f.ok) { useFile(f.file, r.text); loginUI(node, again); return; }
        problem(node, f.code, onOpen, again, loginUI);
        return;
      }
      problem(node, 'error', onOpen, again, loginUI);
    });
  }
  // the members' list is there: the older way in is closed on this device
  function useFile(f, text) {
    mb.file = f;
    mb.text = text;
    mb.phase = 'file';
    GH.setMode('members');
    GH.eraseKept();
    setOpen(false);
  }
  var PROBLEM = {
    error: ['メンバーの一覧を読み込めませんでした', '接続を確かめて、もう一度お試しください。'],
    broken: ['メンバーの一覧が壊れているため、ログインできません', '総務に連絡してください。'],
    newer: ['このガイドの管理画面が古いため、ログインできません', 'ページを再読み込みしてください。']
  };
  function problem(node, code, onOpen, again, loginUI) {
    var w = PROBLEM[code] || PROBLEM.error;
    var h = heading(w[0]);
    var re = el('button', { type: 'button', class: 'btn primary', text: 'もう一度読み込む' });
    re.addEventListener('click', function () { gate(node, onOpen, true, loginUI); });
    append(node, [h, el('p', { text: w[1] }), el('div', { class: 'btn-row' }, [re, homeBtn()])]);
    if (again) focusEl(h);
  }
  function legacy(node, onOpen, again, loginUI) {
    if (!isOpen()) { password(node, onOpen, again, loginUI); return; }
    if (GH.tokenReady()) { noMembersYet(node, onOpen, again, loginUI); return; }
    if (GH.hasToken()) { checking(node, onOpen, again, loginUI); return; }
    tokenForm(node, onOpen, again, '', false, loginUI);
  }
  // the token works: one more look, through the API, that no members' list has been made meanwhile (GitHub Pages can be
  // a few minutes behind the repository)
  function noMembersYet(node, onOpen, again, loginUI) {
    clear(node);
    node.setAttribute('aria-busy', 'true');
    var h = heading('確認しています…');
    node.appendChild(h);
    GH.members.api().then(function (r) {
      node.setAttribute('aria-busy', 'false');
      if (!node.contains(h)) return;
      var f = r.status === 'ok' ? MC.parse(r.text) : null;
      if (f && f.ok) { GH.forget(); clear(node); useFile(f.file, r.text); loginUI(node, true); return; }
      if (f) { clear(node); problem(node, f.code, onOpen, again, loginUI); return; }
      opened(onOpen, again);
    }, function () { node.setAttribute('aria-busy', 'false'); if (node.contains(h)) opened(onOpen, again); });
  }
  function insecure(node) {
    node.className = 'adm-gate agh-gate';
    node.appendChild(heading('この画面は https で開いてください'));
    node.appendChild(el('p', { text: '管理画面は、安全な接続（https:// で始まるアドレス）で開いたときだけ使えます。アドレスを確かめて、開き直してください。' }));
    node.appendChild(el('div', { class: 'btn-row' }, [homeBtn()]));
  }
  // focus: on the first drawing the router leaves it where it is; after a step (again) it goes to the new step
  function password(node, onOpen, again, loginUI) {
    var h = heading('管理画面のパスワード');
    // a user name for password managers, which keep a password with one (hidden: there is only one account)
    var user = el('input', { type: 'text', name: 'username', autocomplete: 'username', value: '文化祭ガイド 運営', hidden: true, tabindex: '-1', 'aria-hidden': 'true' });
    var f = secretField({ label: 'パスワード', name: 'password', autocomplete: 'current-password' });
    var go = el('button', { type: 'submit', class: 'btn primary', text: '開く' });
    var form = el('form', { class: 'agh-form', method: 'post', action: '#admin', novalidate: true }, [user, f.node,
      el('div', { class: 'btn-row' }, [go, homeBtn()])]);
    append(node, [h, el('p', { text: '運営スタッフ用の画面です。パスワードを入力してください。' }), form,
      el('p', { class: 'adm-hint agh-note', text: 'このパスワードは、訪問者がこの画面に入らないようにするためのものです。GitHub への保存には、端末ごとに入力するトークンが必要です。' })]);
    var checkingNow = false;
    // after repeated wrong tries: the button waits, and the line says how long
    function holdOff() {
      var left = waitLeft();
      window.clearTimeout(waitTimer);
      if (!left) { busy(go, false); return false; }
      busy(go, true);
      f.bad('パスワードが続けて違ったため、' + Math.ceil(left / 1000) + '秒後にもう一度お試しください。');
      waitTimer = window.setTimeout(function () { if (!checkingNow) { busy(go, false); f.ok('もう一度お試しいただけます。', 'busy'); } }, left);
      return true;
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (checkingNow || holdOff()) return;
      var pw = f.input.value;
      if (!pw) { f.bad('パスワードを入力してください。'); focusEl(f.input); return; }
      checkingNow = true;
      busy(go, true);
      node.setAttribute('aria-busy', 'true');
      f.ok('確かめています…', 'busy');
      verify(pw).then(function (yes) {
        checkingNow = false;
        node.setAttribute('aria-busy', 'false');
        if (!node.contains(form)) return;
        if (!yes) {
          wrong();
          busy(go, false);
          if (!holdOff()) f.bad('パスワードが違います。');
          f.input.select();
          focusEl(f.input);
          return;
        }
        setItem('local', TRIES_KEY, null);
        setOpen(true);
        f.input.value = '';
        clear(node);
        legacy(node, onOpen, true, loginUI);
      });
    });
    holdOff();
    if (again) focusEl(h);
  }
  function checking(node, onOpen, again, loginUI) {
    node.setAttribute('aria-busy', 'true');
    var h = heading('GitHub のトークンを確かめています…');
    node.appendChild(h);
    if (again) focusEl(h);
    GH.check().then(function (r) {
      node.setAttribute('aria-busy', 'false');
      if (!node.contains(h)) return;
      if (r.ok) { noMembersYet(node, onOpen, again, loginUI); return; }
      // a token that GitHub no longer takes goes; one that could not be checked (the network) stays for another try
      if (r.code === 'wrong') GH.forget();
      tokenForm(node, onOpen, true, r.message, GH.hasToken(), loginUI);
    });
  }
  function tokenForm(node, onOpen, again, problem, retry, loginUI) {
    clear(node);
    node.setAttribute('aria-busy', 'false');
    var repo = GH.repo();
    var h = heading('GitHub のトークンを入力');
    var link = el('a', { href: NEW_TOKEN, target: '_blank', rel: 'noopener noreferrer', class: 'agh-link', text: 'トークンを作る画面を開く（GitHub）' });
    var steps = el('ol', { class: 'agh-steps' }, [
      'GitHub にログインし、右上のアイコンから 設定（Settings）→ Developer settings → Personal access tokens → Fine-grained tokens を開いて、Generate new token を押します。',
      'Repository access で Only select repositories を選び、このガイドのリポジトリ（' + repo.name + '）だけを選びます。',
      'Permissions の Contents を Read and write にします。',
      'Expiration（有効期限）は、文化祭が終わった少しあとの日にします。',
      '作ったトークン（github_pat_ で始まる文字列）をコピーして、下に貼り付けます。'
    ].map(function (t) { return el('li', { text: t }); }));
    // the token is sent with every read through the API too (every few minutes while the guide is open on this device),
    // not only when it is checked or a save is made: the hint says so
    var f = secretField({ label: 'トークン', name: 'gh-token', autocomplete: 'off', hint: 'トークンは GitHub（api.github.com）にだけ送られます。確かめるとき、保存するとき、そしてこの端末でガイドを開いている間は数分ごとに最新の内容を読み込むときに使います。' });
    var rid = nid('keep');
    var opts = [{ v: 'session', t: 'このページを閉じるまで' }, { v: 'local', t: 'この端末に記憶する（共用の端末では選ばないでください）' }];
    var fs = el('fieldset', { class: 'adm-radios' }, [el('legend', { class: 'adm-label', text: 'トークンを覚えておく期間' })]);
    opts.forEach(function (o, i) {
      var id = rid + '-' + i;
      var r = el('input', { type: 'radio', name: rid, id: id, value: o.v });
      if (i === 0) r.checked = true;
      fs.appendChild(el('label', { class: 'adm-radio', for: id }, [r, el('span', { text: o.t })]));
    });
    var go = el('button', { type: 'submit', class: 'btn primary', text: '確かめて使う' });
    var lock = el('button', { type: 'button', class: 'btn', text: 'ロック' });
    lock.addEventListener('click', function () { setOpen(false); gate(node, onOpen, true, loginUI); });
    var form = el('form', { class: 'agh-form', method: 'post', action: '#admin', novalidate: true }, [f.node, fs, el('div', { class: 'btn-row' }, [go, lock])]);
    append(node, [h,
      el('p', { text: 'この端末から保存するには、このガイドのリポジトリに書き込めるトークンが必要です。端末ごとに一度だけ入力します。' }),
      // GitHub shows a token once, when it is made; with 「このページを閉じるまで」 (the default) or after 「トークンを削除」 it
      // has to be entered again, so the staff member is told to keep it before anything here can lose it
      el('p', { class: 'adm-hint agh-keep', text: 'GitHub はトークンを作ったときに一度だけ表示します。あとで入力し直せるよう、パスワード管理アプリなど安全な場所に控えておいてください（他の人に見せたり、メッセージで送ったりしないでください）。' }),
      el('details', { class: 'more agh-how' }, [el('summary', { text: 'トークンの作り方' }), steps, el('p', null, [link])]),
      form]);
    if (retry) {
      var re = el('button', { type: 'button', class: 'btn', text: '記憶しているトークンでもう一度確かめる' });
      re.addEventListener('click', function () { clear(node); checking(node, onOpen, true, loginUI); });
      node.appendChild(el('div', { class: 'btn-row' }, [re]));
    }
    if (problem) f.bad(problem);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (isBusy(go)) return;
      var t = f.input.value.trim();
      if (!t) { f.bad('トークンを入力してください。'); focusEl(f.input); return; }
      var remember = form.querySelector('input[type=radio]:checked');
      busy(go, true);
      node.setAttribute('aria-busy', 'true');
      f.ok('GitHub に確かめています…', 'busy');
      GH.setToken(t, !!remember && remember.value === 'local').then(function (r) {
        node.setAttribute('aria-busy', 'false');
        busy(go, false);
        if (!node.contains(form)) return;
        if (r.ok) { f.input.value = ''; noMembersYet(node, onOpen, true, loginUI); return; }
        f.bad(r.message);
        focusEl(f.input);
      });
    });
    if (again) focusEl(problem ? f.input : h);
  }
  function append(node, kids) { kids.forEach(function (k) { if (k) node.appendChild(k); }); return node; }

  /* ---------------------------------------------------------------- the box at the top of the view */
  function panel(onLock) {
    var dl = el('dl', { class: 'agh-dl' });
    var line = el('p', { class: 'adm-hint agh-saved', role: 'status' });
    var lock = el('button', { type: 'button', class: 'btn adm-small agh-lock', text: 'ロック' });
    var drop = el('button', { type: 'button', class: 'btn adm-small adm-danger-t', text: 'トークンを削除', 'aria-expanded': 'false' });
    lock.addEventListener('click', function () { setOpen(false); onLock(); });
    // 「トークンを削除」 asks first: the token cannot be shown again by GitHub, so a staff member without a copy of it would
    // have to make a new one. The question stands under the buttons; やめる puts the focus back on the button.
    var askId = nid('drop');
    var yes = el('button', { type: 'button', class: 'btn adm-small adm-danger-t', text: '削除する' });
    var no = el('button', { type: 'button', class: 'btn adm-small', text: 'やめる' });
    var ask = el('div', { class: 'agh-ask', id: askId, role: 'group', 'aria-labelledby': askId + '-t', hidden: true }, [
      el('p', { id: askId + '-t', class: 'agh-ask-t', text: 'この端末からトークンを削除しますか？' }),
      el('p', { class: 'adm-hint', text: 'もう一度保存するには、トークンを入力し直す必要があります。GitHub はトークンを作ったときにしか表示しないため、控えていない場合は新しく作り直すことになります。' }),
      el('div', { class: 'btn-row' }, [yes, no])
    ]);
    drop.setAttribute('aria-controls', askId);
    function showAsk(on) {
      ask.hidden = !on;
      drop.setAttribute('aria-expanded', on ? 'true' : 'false');
      focusEl(on ? no : drop);
    }
    drop.addEventListener('click', function () { showAsk(ask.hidden); });
    no.addEventListener('click', function () { showAsk(false); });
    yes.addEventListener('click', function () { GH.forget(); onLock(); });
    var node = el('section', { class: 'panel agh-panel', 'aria-labelledby': 'agh-panel-h' }, [
      el('h2', { id: 'agh-panel-h', class: 'agh-panel-t', text: 'GitHub に直接保存しています' }),
      dl, line,
      el('div', { class: 'btn-row agh-acts' }, [lock, drop]),
      ask
    ]);
    function row(k, v) { dl.appendChild(el('div', null, [el('dt', { text: k }), el('dd', { text: v })])); }
    function draw() {
      var r = GH.repo(), who = GH.login(), kept = GH.remembered();
      clear(dl);
      row('リポジトリ', r.name);
      row('ブランチ', r.branch || '—');
      row('フォルダ', r.folder || '（いちばん上）');
      if (mb.sess) {
        drop.hidden = true;
        row('トークン', GH.tokenReady() ? 'メンバーの一覧に登録済みのトークン' + (who ? '（' + who + '）' : '') : '登録されているトークンが使えません');
      } else row('トークン', (who ? who + ' のトークン' : '確認済み') + (kept === 'local' ? '（この端末に記憶）' : '（このページを閉じるまで）'));
      var s = GH.lastSave();
      line.textContent = !s ? 'ここで保存すると、GitHub のリポジトリに記録されます。' + SOON
        : s.published ? hm(s.at) + ' に保存した内容が、訪問者の画面に表示されるようになりました。'
        : hm(s.at) + ' に保存しました。' + SOON;
    }
    GH.on(draw);
    draw();
    return node;
  }

  function about() {
    var members = mb.phase === 'file' || !!mb.sess;
    return [
      'ここで保存した内容は、GitHub のリポジトリのこのガイドのフォルダの data/live-data.js（ガイドのコードの一部。画像は img/uploads/）に書き込まれ、GitHub Pages での公開が終わると（1〜2分、ときにはもう少しかかります）、このガイドを開いているすべての方に表示されます。',
      '保存するたびに、同じコミットで data/restore-log.md（復元用のメモ）に、変更の前と後の値、権限と記録番号、変更の前のコミットを書き足します。元に戻す方法は README の「変更を元に戻す」にあります。',
      '掲示板は、お試しのため data/board-data.js に暗号化せずに保存しています。リポジトリは公開されているため、だれでも読めます。本番の運用では使わないでください。',
      'リポジトリは公開されているため、保存した内容（非表示にしたお知らせも）と保存の記録は、だれでも読み取れます。公開できない内容は、ここに保存しないでください。',
      'このフォルダをそのまま別の場所（学校のサーバーなど）に写すと、最後に保存した内容が表示されます（そこからは保存できません）。スマートフォンに送った1つのファイルには、パンフレットの内容だけが表示されます。',
      typeof G.langChooser === 'function' && G.langChooser() === true
        ? '訪問者についての情報は保存しません。お気に入り、既読のお知らせ、選んだ言語は、それぞれの端末の中にだけ記録されます。'
        : '訪問者についての情報は保存しません。お気に入りと既読のお知らせは、それぞれの端末の中にだけ記録されます。'
    ].concat(members ? [
      '管理画面に入れるのは、メンバーに登録された人だけです。メンバーは総務が追加します。',
      'メンバーの一覧と GitHub のトークンは、メンバーのパスワードで開ける形に暗号化して、リポジトリ（data/members.json）に保存しています。リポジトリは公開されているため、パスワードは8文字以上の推測されにくいものにしてください。',
      'アーティファクト版から引き継いだメンバーは、アーティファクト版と同じログインIDとパスワードで入れます。最初に入った総務が準備をし、ほかの人は総務の端末で「参加の手続き」をします。参加するまでの間、その人のパスワードのハッシュ（アーティファクト版と同じもの）が公開のリポジトリに置かれ、参加した後も git の履歴に残ります。',
      '権限（総務・各セクションのサブリーダー・企画責任者。技術セクションサブリーダーは総務と同じ権限）による制限は、この管理画面が守るものです。メンバー全員が同じ GitHub のトークンで保存するため、技術的には、どのメンバーもすべての内容（メンバーの一覧も）を書き換えられます。',
      'git の履歴には、メンバーの一覧の古い版が残ります。最初のパスワードや再設定の前のパスワードは、本人が変えた後も、古い版を開いて、その時のトークンを読み取れます。メンバーを削除したとき、パスワードを再設定したとき、全員が最初のパスワードを変えたときは、トークンを差し替えてください。',
      'トークンを差し替えるときは、先に GitHub で古いトークンを削除し、そのあと新しいトークンを登録します（古いトークンがまだ使える間は、登録できません）。',
      'メンバーを削除したり、パスワードを再設定したりしても、その人がすでに開いている画面からは、最大3分ほど保存できることがあります。',
      '全員がパスワードを忘れた場合は、リポジトリの data/members.json を GitHub で削除すると、最初の登録からやり直せます。'
    ] : [
      'この画面のパスワードは、訪問者がこの画面に入らないようにするためのものです。保存できるのは、このリポジトリに書き込めるトークンを入力した端末だけです。',
      'メンバーがまだ登録されていません。「メンバー」で最初の総務を登録すると、この後はログインIDとパスワードで入るようになり、共通のパスワードでは入れなくなります。'
    ]).concat([
      'claude.ai で公開しているガイドは、これまでどおり claude.ai の管理画面で変更します。2つのガイドの最新情報と掲示板は別々です。パスワードも、GitHub 版に参加した後は別々に変わります（片方で変えても、もう一方は変わりません）。',
      '英訳の作成は、claude.ai で公開しているガイドの管理画面で使えます。ここでは英語の欄に直接入力してください。'
    ]);
  }

  /* ================================================================ the members (data/members.json) */
  var RL = L.roles, WHY_OK = { del: 1, reset: 1 };
  var MSG_WRONG = 'ログインIDかパスワードが違います。';
  var MSG_BACK = 'メンバーの一覧が古い版に戻されています。総務に連絡してください。';
  var CHECK_MS = (window.__LIVE_TEST && window.__LIVE_TEST.mbCheckMs > 0) ? window.__LIVE_TEST.mbCheckMs : 180000;
  var SEEN_KEY = 'sfcfes35.mbSeen';
  function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function noop() {}
  function str(v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; }
  function nowIso() { return new Date().toISOString(); }
  // (a member who has not logged in yet, pending: true, may have no login ID and no name in the list: they come with
  // the procedure of joining)
  function cleanMember(m) {
    if (!isObj(m) || typeof m.e !== 'string' || !RL.ok(m.role)) return null;
    var pend = m.pending === true;
    var login = pend && !m.login ? '' : MC.normId(m.login);
    if (!login && !pend) return null;
    var ps = m.role === 'proj' && Array.isArray(m.projects) ? m.projects.filter(function (pid) { return typeof pid === 'string' && !!G.projById[pid]; }).slice(0, 10) : [];
    return { e: m.e, name: str(m.name, 40), login: login, org: str(m.org, 40), role: m.role, projects: ps, mustChange: m.mustChange === true, pwAt: str(m.pwAt, 40), at: str(m.at, 40), pending: pend };
  }
  // the 記録番号 of a member: the start of their entry's id (not a secret: the restore memo says who saved by it)
  function markOf(e) { return String(e || '').slice(0, 6); }
  // meta: the members; rotate (when the token became one to replace, or null) and why ('del': a member was removed,
  // 'reset': a password was set again); handedAt (the last password 総務 handed to a member) and tokenAt (the last token
  // registered): a handed password keeps opening the versions of the list in git history, the token in them included
  function cleanMeta(meta, file) {
    var out = [];
    (isObj(meta) && Array.isArray(meta.members) ? meta.members : []).forEach(function (m) {
      var c = cleanMember(m);
      // a record without its entry (or the other way round) is left out, not the whole file; a member waiting for their
      // first login has a pending item instead of an entry
      if (!c) return;
      if (file) {
        if (MC.entryOf(file, c.e)) c.pending = false;
        else if (MC.pendingOf(file, c.e)) c.pending = true;
        else return;
      }
      if (!c.login && !c.pending) return;
      out.push(c);
    });
    var o = isObj(meta) ? meta : {};
    var rot = typeof o.rotate === 'string' ? o.rotate : null;
    var why = rot && Array.isArray(o.rotateWhy) ? o.rotateWhy.filter(function (w, i, a) { return WHY_OK[w] && a.indexOf(w) === i; }) : [];
    if (rot && !why.length) why = ['del'];
    return { members: out, rotate: rot, rotateWhy: why, handedAt: str(o.handedAt, 40), tokenAt: str(o.tokenAt, 40), at: str(o.at, 40) };
  }
  function metaOut(st) { return { members: st.members, rotate: st.rotate, rotateWhy: st.rotate ? st.rotateWhy : [], handedAt: st.handedAt, tokenAt: st.tokenAt, at: nowIso() }; }
  function copyM(m) { var c = {}; for (var k in m) c[k] = Array.isArray(m[k]) ? m[k].slice() : m[k]; return c; }
  function find(list, e) { for (var i = 0; i < list.length; i++) if (list[i].e === e) return list[i]; return null; }
  // (総務 and 技術セクションサブリーダー: both may manage the members)
  // (only members who have joined count: a 総務 still waiting for the first login could not let anyone else join)
  function soumuCount(list) { return list.filter(function (m) { return !m.pending && RL.soumuLike(m.role); }).length; }
  // what the restore memo says of a member: nothing secret (no name, login ID, 所属 or password)
  function memoOf(m) { return m ? { mark: markOf(m.e), role: m.role, projects: (m.projects || []).slice(), mustChange: !!m.mustChange, pending: !!m.pending } : null; }
  function tellM(ev) { mb.fns.slice().forEach(function (fn) { try { fn(ev); } catch (e) { window.setTimeout(function () { throw e; }, 0); } }); }
  function fail(code, message, outcome) { return { ok: false, outcome: outcome || 'failed', code: code, message: message }; }

  function me() { return mb.sess ? pubM(find(mb.sess.meta.members, mb.sess.e) || {}) : null; }
  function pubM(m) { var c = copyM(m); c.mark = markOf(m.e); return c; }
  // who saves from this page, for the restore memo (live-github.js): 権限 and 記録番号, never the name
  function actor() { var m = mb.sess ? find(mb.sess.meta.members, mb.sess.e) : null; GH.actor(m ? { role: m.role, mark: markOf(m.e) } : null); }
  function role() { var m = me(); return m ? m.role : null; }

  // The newest version of the list taken from the repository, on this device (localStorage: not a secret) and in this
  // page: { s: the file's idSalt, r: its rev, h: SHA-256 of its text }. A version with a lower rev, or the same rev and
  // other words, is an older one put back (anyone who holds the token can write the file): refused, never opened. A
  // file with another idSalt is a list made again from the start (data/members.json deleted, a first 総務 again).
  function seenHere() {
    var v = null;
    try { v = JSON.parse(getItem('local', SEEN_KEY) || 'null'); } catch (e) { v = null; }
    return isObj(v) && typeof v.s === 'string' && typeof v.r === 'number' && typeof v.h === 'string' ? v : null;
  }
  function olderThan(f, h, mk) { return !!mk && mk.s === f.idSalt && (f.rev < mk.r || (f.rev === mk.r && h !== mk.h)); }
  function putBack(f, h) { return olderThan(f, h, seenHere()) || olderThan(f, h, mb.seen); }
  function noteSeen(f, h) {
    var v = { s: f.idSalt, r: f.rev, h: h }, cur = seenHere();
    if (!cur || cur.s !== f.idSalt || f.rev >= cur.r) setItem('local', SEEN_KEY, JSON.stringify(v));
    if (!mb.seen || mb.seen.s !== f.idSalt || f.rev >= mb.seen.r) mb.seen = v;
  }

  // the repository's copy (or, when the API cannot be asked, GitHub Pages' copy if it is newer than this page's): a newer
  // list is opened with this session's key; this member gone or with a new key: locked; an older version put back: locked
  function refresh(sess, viaPages) {
    var read = viaPages ? GH.members.pages() : GH.members.api();
    return read.then(function (c) {
      if (viaPages && c.status !== 'ok') return { ok: true, changed: false };
      if (c.status === 'none') return fail('gone', 'メンバーの一覧がリポジトリにありません。ページを開き直してください。');
      var p = MC.parse(c.text);
      if (!p.ok) return viaPages ? { ok: true, changed: false } : fail(p.code, p.code === 'newer' ? PROBLEM.newer.join('。') : PROBLEM.broken.join('。'));
      // (GitHub Pages can be some minutes behind the repository: a copy not newer than this page's says nothing)
      if (viaPages && mb.file && p.file.idSalt === mb.file.idSalt && p.file.rev <= mb.file.rev) return { ok: true, changed: false };
      return MC.digest(c.text).then(function (h) {
        if (putBack(p.file, h)) return fail('putback', MSG_BACK);
        var en = MC.entryOf(p.file, sess.e);
        if (!en) return fail('deleted', 'このアカウントは削除されています。');
        if (en.pub !== sess.pub) return fail('changed', 'パスワードが変更されています。もう一度ログインしてください。');
        if (c.text === mb.text) { noteSeen(p.file, h); return { ok: true, changed: false }; }
        return MC.openWith(p.file, sess.e, sess.privKey).then(function (o) {
          var before = JSON.stringify(sess.meta), tokenBefore = sess.token;
          sess.meta = cleanMeta(o.meta, p.file);
          sess.token = o.token;
          mb.file = p.file;
          mb.text = c.text;
          noteSeen(p.file, h);
          var next = o.token !== tokenBefore && o.token ? GH.useToken(o.token) : Promise.resolve({ ok: true });
          return next.then(function () { return { ok: true, changed: JSON.stringify(sess.meta) !== before || o.token !== tokenBefore }; });
        }, function () { return fail('broken', PROBLEM.broken.join('。')); });
      });
    }, function () {
      // the API could not be asked (the network, or a token GitHub no longer takes): GitHub Pages' copy, if newer
      return viaPages ? { ok: true, changed: false } : refresh(sess, true);
    });
  }
  function watchList() {
    window.clearTimeout(mb.timer);
    mb.timer = window.setTimeout(function () {
      var sess = mb.sess;
      if (!sess) return;
      refresh(sess, !GH.tokenReady()).then(function (r) {
        if (mb.sess !== sess) return;
        if (!r.ok) { lock(r.message); return; }
        if (r.changed) { if (GH.tokenReady()) sess.tokenBad = false; actor(); tellM({ type: 'me' }); }
        watchList();
      });
    }, CHECK_MS);
  }
  function start(sess) {
    GH.setMode('members');
    GH.eraseKept();
    setOpen(false);
    var m = find(sess.meta.members, sess.e);
    var useT = sess.token ? GH.useToken(sess.token) : Promise.resolve({ ok: false, outcome: 'denied', code: 'wrong' });
    return useT.then(function (r) {
      if (!r.ok) {
        if (r.code !== 'wrong' && r.outcome !== 'denied') { GH.forget(); return fail('offline', r.message); }
        // a token GitHub no longer takes: 総務 gets in, to register a new one; anyone else is told to ask 総務
        if (!RL.soumuLike(m.role)) { GH.forget(); return fail('token', '登録されている GitHub のトークンが使えないため、いまは保存できません。総務に連絡してください。'); }
        GH.forget();
        sess.tokenBad = true;
        // (the newest list this page can read without a token: GitHub Pages' copy, which is checked for an older version)
        return MC.digest(mb.text).then(function (h) {
          if (putBack(mb.file, h)) return fail('putback', MSG_BACK);
          mb.sess = sess;
          actor();
          watchList();
          return { ok: true, me: copyM(m) };
        });
      }
      return refresh(sess).then(function (res) {
        if (!res.ok) { GH.forget(); return res; }
        mb.sess = sess;
        actor();
        watchList();
        return { ok: true, me: me() };
      });
    });
  }
  var MSG_NOT_READY = '総務が最初にログインして準備を済ませるまで、ログインできません。総務に連絡してください。';
  var MSG_NOT_JOINED = 'まだ参加の手続きが済んでいません。総務がログインしている端末で、メンバーの一覧の「参加の手続き」を開いてもらい、ご自身でログインIDとパスワードを入力してください（手続きの直後は、反映まで数分かかることがあります）。';
  function login(id, pw) {
    if (!mb.file) return Promise.resolve(fail('nofile', PROBLEM.error.join('。')));
    mb.pend = null;
    // (the list as GitHub Pages has it now: a member who has just joined on a 総務's device logs in on their own; a copy
    // older than the one this page has is not taken)
    return GH.members.pages().then(function (r) {
      var p = r.status === 'ok' ? MC.parse(r.text) : null;
      if (p && p.ok && !mb.sess && (p.file.idSalt !== mb.file.idSalt || p.file.rev > mb.file.rev)) { mb.file = p.file; mb.text = r.text; }
    }, noop).then(function () {
      var f = mb.file;
      return MC.unlock2(f, id, pw).then(function (u) {
      if (u.kind === 'pending') return pendingLogin(f, u.p, id, pw);
      return MC.openWith(f, u.e, u.privKey).then(function (o) {
        var meta = cleanMeta(o.meta, f);
        if (!find(meta.members, u.e)) throw { code: 'wrong' };
        return start({ e: u.e, privKey: u.privKey, pub: u.pub, meta: meta, token: o.token, fresh: true });
      });
      });
    }).then(null, function (e) {
      if (e && e.code === 'wrong') return fail('wrong', MSG_WRONG, 'wrong');
      if (e && e.code === 'broken') return fail('broken', PROBLEM.broken.join('。'));
      return fail('failed', 'ログインできませんでした。もう一度お試しください。');
    });
  }
  function lock(reason) {
    window.clearTimeout(mb.timer);
    var had = !!mb.sess || !!mb.pend;
    mb.sess = null;
    mb.pend = null;
    GH.actor(null);
    GH.forget();
    if (had || reason) tellM({ type: 'locked', reason: reason || '' });
  }

  // one change of the list: read the repository's copy, open it with this session's key, apply op, check the rules,
  // write it again with a new data key for everyone (a conflict starts over from the newest copy)
  function mutate(op, message, after) {
    var sess = mb.sess;
    if (!sess) return Promise.reject(fail('locked', 'ロックされています。もう一度ログインしてください。', 'denied'));
    var result = null, memoOut = null;
    return GH.members.write(function (cur) {
      if (cur.status !== 'ok') throw fail('gone', 'メンバーの一覧がリポジトリにありません。ページを開き直してください。');
      var p = MC.parse(cur.text);
      if (!p.ok) throw fail(p.code, PROBLEM.broken.join('。'));
      var f = p.file, en = MC.entryOf(f, sess.e);
      if (!en) throw fail('deleted', 'このアカウントは削除されています。', 'denied');
      if (en.pub !== sess.pub) throw fail('changed', 'パスワードが変更されています。もう一度ログインしてください。', 'denied');
      return MC.digest(cur.text).then(function (h0) {
        if (putBack(f, h0)) throw fail('putback', MSG_BACK, 'denied');
        return MC.openWith(f, sess.e, sess.privKey);
      }).then(function (o) {
        var meta = cleanMeta(o.meta, f);
        var st = { entries: f.entries.map(function (x) { return { e: x.e, x: x.x, pub: x.pub, priv: x.priv }; }), members: meta.members,
          pending: (f.pending || []).map(function (x) { return { e: x.e, x: x.x, pw: x.pw, mustChange: x.mustChange }; }),
          rotate: meta.rotate, rotateWhy: meta.rotateWhy, handedAt: meta.handedAt, tokenAt: meta.tokenAt, token: o.token, file: f, memo: null };
        return Promise.resolve(op(st)).then(function () {
          var bad = rules(st);
          if (bad) throw fail('rule', bad, 'invalid');
          memoOut = st.memo;
          var nm = metaOut(st);
          return MC.build({ rev: f.rev + 1, idSalt: f.idSalt, idIter: f.idIter, entries: st.entries, pending: st.pending }, nm, st.token).then(function (nf) {
            result = { file: nf, meta: nm, token: st.token, text: MC.text(nf) };
            return result.text;
          });
        });
      });
    }, message, function () { return memoOut; }).then(function () {
      mb.file = result.file;
      mb.text = result.text;
      if (after) after(result);
      if (mb.sess === sess) {
        sess.meta = cleanMeta(result.meta, result.file);
        sess.token = result.token;
        sess.fresh = false;
        actor();
      }
      return MC.digest(result.text).then(function (h) { noteSeen(result.file, h); }, function () { /* the next read notes it */ });
    }).then(function () {
      tellM({ type: 'list' });
      return { ok: true };
    }, function (e) {
      if (e && (e.code === 'deleted' || e.code === 'changed' || e.code === 'putback')) lock(e.message);
      throw e && e.message ? e : fail('failed', '保存できませんでした。もう一度お試しください。');
    });
  }
  function rules(st) {
    if (st.members.length > MC.MAX_ENTRIES) return '登録できるのは' + MC.MAX_ENTRIES + '人までです。';
    // (each record has its entry, or its pending item if the member has not joined yet)
    if (st.members.length !== st.entries.length + st.pending.length || !st.members.every(function (m) {
      return m.pending ? st.pending.some(function (x) { return x.e === m.e; }) : !!m.login && st.entries.some(function (x) { return x.e === m.e; });
    })) return 'メンバーの一覧が壊れています。';
    if (!soumuCount(st.members)) return '参加済みの総務を1人以上残してください。';
    var seen = {};
    for (var i = 0; i < st.members.length; i++) {
      var m = st.members[i];
      if (m.login && seen[m.login]) return 'このログインIDはもう使われています。';
      if (m.login) seen[m.login] = 1;
      // (a member taken over from the platform may still wait for 総務 to choose their projects)
      if (m.role === 'proj' && !m.projects.length && !m.pending) return '企画責任者には、担当する企画を1つ以上選んでください。';
    }
    return '';
  }
  // the token is to be replaced (for a reason added to the others)
  function toRotate(st, why) {
    st.rotate = nowIso();
    if (st.rotateWhy.indexOf(why) < 0) st.rotateWhy = st.rotateWhy.concat([why]);
  }
  function needSoumu() { return RL.soumuLike(role()) ? null : Promise.reject(fail('role', 'メンバーを管理する権限がありません。', 'denied')); }
  function record(rec) {
    return { name: str(rec.name, 40), org: str(rec.org, 40), role: RL.ok(rec.role) ? rec.role : 'sub', projects: rec.role === 'proj' ? (rec.projects || []).slice(0, 10) : [] };
  }
  function add(rec, pw) {
    var no = needSoumu();
    if (no) return no;
    var login = MC.normId(rec.login), e = MC.newE(), made = null;
    if (!login) return Promise.reject(fail('id', 'ログインIDは、半角の英小文字・数字・「.」「_」「-」で3〜32文字にしてください。', 'invalid'));
    if (mb.sess.meta.members.some(function (m) { return m.login === login; })) return Promise.reject(fail('dup', 'このログインIDはもう使われています。', 'invalid'));
    return MC.newEntry(e, login, pw, mb.file).then(function (r) {
      made = r;
      var t = nowIso(), r0 = record(rec);
      return mutate(function (st) {
        if (st.members.some(function (m) { return m.login === login; })) throw fail('dup', 'このログインIDはもう使われています。', 'invalid');
        st.entries.push(made.entry);
        st.members.push({ e: e, name: r0.name, login: login, org: r0.org, role: r0.role, projects: r0.projects, mustChange: true, pwAt: t, at: t, pending: false });
        st.handedAt = t;
        st.memo = { title: 'メンバーを追加（記録番号 ' + markOf(e) + '）', prev: null, next: memoOf(st.members[st.members.length - 1]) };
      }, '管理画面: メンバーの一覧を更新');
    });
  }
  function update(e, rec) {
    var no = needSoumu();
    if (no) return no;
    var r0 = record(rec);
    return mutate(function (st) {
      var m = find(st.members, e);
      if (!m) throw fail('gone', 'このメンバーは、ほかの端末で削除されています。', 'failed');
      if (!m.pending && RL.soumuLike(m.role) && !RL.soumuLike(r0.role) && soumuCount(st.members) <= 1) throw fail('last', '総務が1人だけのため、権限を変えられません。', 'invalid');
      var before = memoOf(m);
      m.name = r0.name; m.org = r0.org; m.role = r0.role; m.projects = r0.projects; m.at = nowIso();
      st.memo = { title: 'メンバーの権限・担当を保存（記録番号 ' + markOf(e) + '）', prev: before, next: memoOf(m) };
    }, '管理画面: メンバーの一覧を更新');
  }
  // (a member who has not joined yet: their login ID is not in the list, so 総務 gives it (it must be theirs: the
  // file's index of it is checked); they join with the new password, and the platform's one no longer opens anything here)
  function reset(e, pw, loginId) {
    var no = needSoumu();
    if (no) return no;
    if (e === mb.sess.e) return Promise.reject(fail('self', 'ご自身のパスワードは「自分のパスワード」で変更してください。', 'invalid'));
    var m0 = find(mb.sess.meta.members, e);
    if (!m0) return Promise.reject(fail('gone', 'このメンバーは、ほかの端末で削除されています。'));
    var p0 = m0.pending ? MC.pendingOf(mb.file, e) : null;
    var login = m0.pending ? MC.normId(loginId) : m0.login;
    if (m0.pending && !p0) return Promise.reject(fail('gone', 'このメンバーは、ほかの端末で参加の手続きが済んだか、削除されています。'));
    if (!login) return Promise.reject(fail('id', 'ログインIDは、半角の英小文字・数字・「.」「_」「-」で3〜32文字にしてください。', 'invalid'));
    var check = p0 ? MC.index(login, mb.file).then(function (x) { if (x !== p0.x) throw fail('id', 'このメンバーのログインIDではありません。アーティファクト版で使っているログインIDを入力してください。', 'invalid'); }) : Promise.resolve();
    return check.then(function () { return MC.newEntry(e, login, pw, mb.file); }).then(function (made) {
      return mutate(function (st) {
        var m = find(st.members, e);
        if (!m || (!m0.pending && m.login !== m0.login) || m.pending !== m0.pending) throw fail('gone', 'このメンバーは、ほかの端末で変更されています。もう一度お試しください。');
        if (st.members.some(function (x) { return x.login === login && x.e !== e; })) throw fail('dup', 'このログインIDはもう使われています。', 'invalid');
        var before = memoOf(m);
        if (m.pending) {
          st.pending = st.pending.filter(function (x) { return x.e !== e; });
          st.entries.push(made.entry);
          m.login = login; m.pending = false;
        } else {
          st.entries = st.entries.map(function (x) { return x.e === e ? made.entry : x; });
          // the password before the reset (perhaps known to someone else) still opens the older versions in git
          // history, the token now in use included
          toRotate(st, 'reset');
        }
        m.mustChange = true; m.pwAt = nowIso(); m.at = m.pwAt;
        st.handedAt = m.pwAt;
        st.memo = { title: 'パスワードを再設定（記録番号 ' + markOf(e) + '）', prev: before, next: memoOf(m) };
      }, '管理画面: メンバーの一覧を更新');
    });
  }
  function remove(e) {
    var no = needSoumu();
    if (no) return no;
    var self = e === mb.sess.e;
    return mutate(function (st) {
      var m = find(st.members, e);
      if (!m) return;
      if (!m.pending && RL.soumuLike(m.role) && soumuCount(st.members) <= 1) throw fail('last', '総務が1人だけのため、削除できません。先に別の総務を追加してください。', 'invalid');
      st.members = st.members.filter(function (x) { return x.e !== e; });
      st.entries = st.entries.filter(function (x) { return x.e !== e; });
      st.pending = st.pending.filter(function (x) { return x.e !== e; });
      st.memo = { title: 'メンバーを削除（記録番号 ' + markOf(e) + '）', prev: memoOf(m), next: null };
      // the member who goes has seen the token: it stays marked until 総務 registers a new one (one who never joined
      // has not)
      if (!m.pending) toRotate(st, 'del');
    }, '管理画面: メンバーの一覧を更新').then(function (r) {
      if (self) lock('ご自身をメンバーから削除しました。');
      return r;
    });
  }
  var SAME_PW = 'いまのパスワードと同じです。別のパスワードを決めてください。';
  function changeOwn(oldPw, newPw) {
    var sess = mb.sess;
    if (!sess) return Promise.reject(fail('locked', 'ロックされています。もう一度ログインしてください。', 'denied'));
    var m0 = me(), made = null, own = MC.entryOf(mb.file, sess.e);
    if (oldPw !== null && oldPw === newPw) return Promise.reject(fail('samepw', SAME_PW, 'invalid'));
    // the password now first (a device left open must not let someone else set a new one); right after a login that
    // must choose a new one, that login was the proof (and the new one must not be the one 総務 handed over)
    var proof = oldPw === null ? Promise.resolve(!!(sess.fresh && m0.mustChange))
      : own ? MC.checkPw(own, oldPw).then(function (k) { return !!k; }) : Promise.resolve(false);
    return proof.then(function (yes) {
      if (!yes) throw fail('wrongpw', 'いまのパスワードが違います。', 'invalid');
      return oldPw === null && own ? MC.checkPw(own, newPw) : null;
    }).then(function (same) {
      if (same) throw fail('samepw', SAME_PW, 'invalid');
      return MC.newEntry(sess.e, m0.login, newPw, mb.file);
    }).then(function (r) {
      made = r;
      return mutate(function (st) {
        var m = find(st.members, sess.e);
        st.entries = st.entries.map(function (x) { return x.e === sess.e ? made.entry : x; });
        var before = memoOf(m);
        m.mustChange = false; m.pwAt = nowIso(); m.at = m.pwAt;
        st.memo = { title: '自分のパスワードを変更（記録番号 ' + markOf(sess.e) + '）', prev: before, next: memoOf(m) };
      }, '管理画面: メンバーの一覧を更新', function () { sess.privKey = made.privKey; sess.pub = made.entry.pub; });
    });
  }

  // A new token (総務). In this order, as the screen says: the old token deleted on GitHub first (a removed member, or
  // someone who knew a password before a reset, may have seen it, and with it can write anything, this file included),
  // then the new one checked and registered. check(t): the old token must be dead, the new one must work; the page goes
  // on with the new one, and the newest list says who will be able to open it (総務 sees the names before it is
  // written). set(t, es): written only if the list still holds exactly those members. cancel(): back to the token as
  // registered.
  var TOKEN_WORDS = {
    dead: 'このトークンは使えません。間違っているか、有効期限が切れているか、削除されています。',
    read: 'このトークンには、このリポジトリに書き込む権限がありません。Contents を Read and write にしたトークンを作ってください。',
    unknown: 'GitHub に確かめられませんでした。接続を確かめて、もう一度お試しください。'
  };
  function tokenCheck(t) {
    var no = needSoumu();
    if (no) return no;
    var sess = mb.sess;
    t = typeof t === 'string' ? t.trim() : '';
    if (sess.token && t === sess.token) return Promise.reject(fail('same', 'いま登録されているトークンと同じです。GitHub で古いトークンを削除し、新しく作ったトークンを入力してください。', 'invalid'));
    var old = sess.token && !sess.tokenBad ? sess.token : null;
    return (old ? GH.probe(old) : Promise.resolve({ status: 'dead' })).then(function (r) {
      if (r.status === 'push') throw fail('alive', '古いトークンがまだ使えます。先に GitHub で古いトークンを削除（Delete）してから、新しいトークンを登録してください。', 'invalid');
      if (r.status === 'unknown') throw fail('unknown', '古いトークンが削除されたか、GitHub に確かめられませんでした。接続を確かめて、もう一度お試しください。', 'failed');
      return GH.probe(t);
    }).then(function (r) {
      if (r.status !== 'push') throw fail('token', TOKEN_WORDS[r.status] || TOKEN_WORDS.unknown, r.status === 'unknown' ? 'failed' : 'invalid');
      return GH.useToken(t);
    }).then(function (r) {
      if (!r.ok) throw fail(r.code || 'token', r.message, r.outcome || 'denied');
      return refresh(sess);
    }).then(function (res) {
      if (!res.ok) { lock(res.message); throw res; }
      if (res.changed) tellM({ type: 'list' });
      // (a member who has not joined yet cannot open it: not named)
      return { ok: true, recipients: sess.meta.members.filter(function (m) { return !m.pending; }).map(function (m) { return { e: m.e, name: m.name, login: m.login, role: m.role }; }) };
    });
  }
  function tokenCancel() {
    var sess = mb.sess;
    if (!sess) return Promise.resolve({ ok: true });
    if (sess.token) return GH.useToken(sess.token).then(function (r) { if (!r.ok) sess.tokenBad = true; return r; });
    GH.forget();
    return Promise.resolve({ ok: true });
  }
  function setToken(t, es) {
    var no = needSoumu();
    if (no) return no;
    var sess = mb.sess;
    t = typeof t === 'string' ? t.trim() : '';
    var want = (es || []).slice().sort().join(',');
    return mutate(function (st) {
      if (st.members.filter(function (m) { return !m.pending; }).map(function (m) { return m.e; }).sort().join(',') !== want) throw fail('list', 'メンバーの一覧が変わりました。もう一度「確かめて登録」から登録してください。', 'failed');
      st.token = t;
      st.memo = { title: 'GitHub のトークンを差し替え', prev: { token: '（記録しません）' }, next: { token: '（記録しません）', at: nowIso() } };
      st.rotate = null;
      st.rotateWhy = [];
      st.tokenAt = nowIso();
    }, '管理画面: GitHub のトークンを差し替え').then(function (res) {
      sess.tokenBad = false;
      watchList();
      return res;
    });
  }
  // the first 総務 (no members' list yet): made with the token this device has just checked (the older way in)
  function bootstrap(rec, pw) {
    if (mb.sess || !GH.tokenReady()) return Promise.reject(fail('state', 'いまは登録できません。ページを開き直してください。', 'denied'));
    var login = MC.normId(rec.login), base = MC.newBase(), e = MC.newE(), made = null, built = null, used = null, text = null;
    if (!login) return Promise.reject(fail('id', 'ログインIDは、半角の英小文字・数字・「.」「_」「-」で3〜32文字にしてください。', 'invalid'));
    var t = nowIso(), r0 = record(rec);
    var meta = { members: [{ e: e, name: r0.name, login: login, org: r0.org, role: 'soumu', projects: [], mustChange: false, pwAt: t, at: t }], rotate: null, rotateWhy: [], handedAt: '', tokenAt: t, at: t };
    return MC.newEntry(e, login, pw, base).then(function (r) {
      made = r;
      return GH.members.write(function (cur, token) {
        if (cur.status !== 'none') throw fail('exists', 'ほかの端末で先に登録されました。ページを開き直して、ログインしてください。');
        used = token;
        return MC.build({ rev: 1, idSalt: base.idSalt, idIter: base.idIter, entries: [made.entry] }, meta, token).then(function (nf) { built = nf; text = MC.text(nf); return text; });
      }, '管理画面: 最初の総務を登録', function () { return { title: '最初の総務を登録（記録番号 ' + markOf(e) + '）', prev: null, next: memoOf(meta.members[0]) }; });
    }).then(function () {
      mb.file = built;
      mb.text = text;
      mb.phase = 'file';
      mb.sess = { e: e, privKey: made.privKey, pub: made.entry.pub, meta: cleanMeta(meta, built), token: used, fresh: false };
      actor();
      GH.setMode('members');
      GH.eraseKept();
      setOpen(false);
      return MC.digest(text).then(function (h) { noteSeen(built, h); }, function () { /* the next read notes it */ });
    }).then(function () {
      watchList();
      tellM({ type: 'me' });
      return { ok: true };
    }, function (er) {
      throw er && er.message ? er : fail('failed', '登録できませんでした。もう一度お試しください。');
    });
  }

  /* ---------------------------------------------------------------- the members taken over from the platform */
  // data/members.json format 2: pending items (the platform's hash of the password, no keys yet). A pending member logs
  // in with the platform's ID and password; the hash is checked (MC.unlock2). Before anyone has joined (no entries: the
  // list as made from the platform's members), a 総務 sets the list up here (setup below: their keys, their name, the
  // GitHub token, one commit); after that a pending member joins on the device of a 総務 who is logged in (join below),
  // since nothing but a 総務's session can open the data key and write to the repository.
  function pendingLogin(f, p, id, pw) {
    // (the hash was right: from here the words say what is missing, never 'wrong')
    if (f.entries.length) return fail('notjoined', MSG_NOT_JOINED, 'denied');
    if (!RL.soumuLike(p.role)) return fail('notready', MSG_NOT_READY, 'denied');
    var login = MC.normId(id);
    // the same password as on the platform: the keys are made now, and the password is not kept. One that must be
    // chosen again (mustChange): made with the new one, in setup
    return (p.mustChange ? Promise.resolve(null) : MC.newEntry(p.e, login, pw, f)).then(function (made) {
      mb.pend = { p: p, login: login, made: made, file: f };
      return { ok: true, setup: true };
    });
  }
  // o: { name, org, token, newPw (mustChange only) }
  function setup(o) {
    var pd = mb.pend;
    if (!pd || mb.sess) return Promise.reject(fail('state', 'いまは準備できません。もう一度ログインしてください。', 'denied'));
    var name = str(o.name, 40), org = str(o.org, 40), made = null, built = null, text = null, used = null, meta = null, memoOut = null;
    // (the restore memo says who: this 総務's 権限 and 記録番号)
    GH.actor({ role: pd.p.role, mark: markOf(pd.p.e) });
    var keys = pd.made ? Promise.resolve(pd.made) : MC.verifyPw(o.newPw || '', pd.p.pw).then(function (same) {
      if (same) throw fail('samepw', SAME_PW, 'invalid');
      return MC.newEntry(pd.p.e, pd.login, o.newPw, pd.file);
    });
    return keys.then(function (m) {
      made = m;
      return GH.useToken(o.token);
    }).then(function (r) {
      if (!r.ok) throw fail(r.code || 'token', r.message, r.outcome || 'denied');
      return GH.members.write(function (cur, token) {
        if (cur.status !== 'ok') throw fail('gone', 'メンバーの一覧がリポジトリにありません。ページを開き直してください。');
        var pp = MC.parse(cur.text);
        if (!pp.ok) throw fail(pp.code, PROBLEM.broken.join('。'));
        var f = pp.file, mine = MC.pendingOf(f, pd.p.e);
        if (f.entries.length) throw fail('taken', 'ほかの総務が先に準備しました。ページを開き直して、もう一度ログインしてください。', 'failed');
        if (!mine || mine.pw !== pd.p.pw || mine.x !== pd.p.x) throw fail('gone', 'メンバーの一覧が変わりました。ページを開き直して、もう一度ログインしてください。', 'failed');
        used = token;
        var t = nowIso(), rest = f.pending.filter(function (q) { return q.e !== mine.e; });
        var members = [{ e: mine.e, name: name, login: pd.login, org: org, role: mine.role, projects: [], mustChange: false, pwAt: t, at: t, pending: false }].concat(rest.map(function (q) {
          return { e: q.e, name: '', login: '', org: '', role: q.role, projects: [], mustChange: q.mustChange, pwAt: '', at: t, pending: true };
        }));
        meta = { members: members, rotate: null, rotateWhy: [], handedAt: '', tokenAt: t, at: t };
        memoOut = { title: 'メンバーの一覧の準備（記録番号 ' + markOf(mine.e) + ' が参加し、トークンを登録）',
          prev: { members: f.pending.map(function (q) { return { mark: markOf(q.e), role: q.role, mustChange: q.mustChange, pending: true }; }) },
          next: { members: members.map(memoOf) } };
        return MC.build({ rev: f.rev + 1, idSalt: f.idSalt, idIter: f.idIter, entries: [made.entry], pending: rest }, meta, token).then(function (nf) { built = nf; text = MC.text(nf); return text; });
      }, '管理画面: メンバーの一覧の準備', function () { return memoOut; });
    }).then(function () {
      mb.file = built;
      mb.text = text;
      mb.phase = 'file';
      mb.pend = null;
      mb.sess = { e: made.entry.e, privKey: made.privKey, pub: made.entry.pub, meta: cleanMeta(meta, built), token: used, fresh: false };
      actor();
      GH.setMode('members');
      GH.eraseKept();
      setOpen(false);
      return MC.digest(text).then(function (h) { noteSeen(built, h); }, function () { /* the next read notes it */ });
    }).then(function () {
      watchList();
      tellM({ type: 'me' });
      return { ok: true };
    }, function (er) {
      // (a token that did not pass stays out of this page; the keys made stay for another try)
      if (!mb.sess) { GH.forget(); GH.actor(null); }
      throw er && er.message ? er : fail('failed', '準備できませんでした。もう一度お試しください。');
    });
  }
  // a pending member joins on this device (総務): o: { login, pw (the platform's), newPw (mustChange), name, org }. The
  // member types their own password here; it is used once, in this page's memory, and not kept
  function join(e, o) {
    var no = needSoumu();
    if (no) return no;
    var p = MC.pendingOf(mb.file, e), m0 = find(mb.sess.meta.members, e), login = MC.normId(o.login);
    if (!p || !m0 || !m0.pending) return Promise.reject(fail('gone', 'このメンバーは、ほかの端末で参加の手続きが済んだか、削除されています。'));
    if (!login) return Promise.reject(fail('id', 'ログインIDは、半角の英小文字・数字・「.」「_」「-」で3〜32文字にしてください。', 'invalid'));
    if (mb.sess.meta.members.some(function (m) { return m.login === login && m.e !== e; })) return Promise.reject(fail('dup', 'このログインIDはもう使われています。', 'invalid'));
    var r0 = record({ name: o.name, org: o.org, role: m0.role, projects: m0.projects });
    // (the ID and the password are checked together: either wrong says the same)
    return MC.index(login, mb.file).then(function (x) {
      return MC.verifyPw(o.pw || '', p.pw).then(function (yes) { if (x !== p.x || !yes) throw fail('wrong', MSG_WRONG, 'invalid'); });
    }).then(function () {
      if (!p.mustChange) return o.pw;
      if (!o.newPw) throw fail('newpw', '新しいパスワードを決めてください。', 'invalid');
      return MC.verifyPw(o.newPw, p.pw).then(function (same) { if (same) throw fail('samepw', SAME_PW, 'invalid'); return o.newPw; });
    }).then(function (use) {
      return MC.newEntry(e, login, use, mb.file);
    }).then(function (made) {
      return mutate(function (st) {
        var m = find(st.members, e), q = null;
        for (var i = 0; i < st.pending.length; i++) if (st.pending[i].e === e) q = st.pending[i];
        if (!m || !q || !m.pending) throw fail('gone', 'このメンバーは、ほかの端末で参加の手続きが済んだか、削除されています。');
        if (q.pw !== p.pw || q.x !== p.x) throw fail('changed', 'このメンバーの記録が変わりました。もう一度お試しください。');
        if (st.members.some(function (x) { return x.login === login && x.e !== e; })) throw fail('dup', 'このログインIDはもう使われています。', 'invalid');
        var before = memoOf(m), t = nowIso();
        st.pending = st.pending.filter(function (x) { return x.e !== e; });
        st.entries.push(made.entry);
        m.login = login; m.name = r0.name; m.org = r0.org; m.pending = false; m.mustChange = false; m.pwAt = t; m.at = t;
        st.memo = { title: '参加の手続き（記録番号 ' + markOf(e) + '）', prev: before, next: memoOf(m) };
      }, '管理画面: メンバーの一覧を更新');
    });
  }

  window.ADMIN_MEMBERS = {
    kind: 'github',
    mode: function () { return mb.phase === 'file' || mb.sess ? 'members' : 'legacy'; },
    me: me,
    list: function () {
      if (!mb.sess) return [];
      return RL.soumuLike(role()) ? mb.sess.meta.members.map(pubM) : [me()];
    },
    loggedIn: function () { return !!mb.sess; },
    mustChange: function () { var m = me(); return !!(m && m.mustChange); },
    login: login, lock: lock, bootstrap: bootstrap, add: add, update: update, reset: reset, remove: remove, changeOwn: changeOwn,
    // (the members taken over from the platform) setupNeeded(): a 総務 logged in with the platform's password, before the
    // list is set up (setupUI draws the step); setup(o); join(e, o) on 総務's device; pending(): how many still wait
    setupNeeded: function () { return !!mb.pend && !mb.sess; },
    setupInfo: function () { return mb.pend ? { mustChange: !!mb.pend.p.mustChange, login: mb.pend.login, role: mb.pend.p.role } : null; },
    setup: setup, join: join,
    pending: function () { return mb.sess ? mb.sess.meta.members.filter(function (m) { return m.pending; }).length : 0; },
    // (総務) the token to replace: { at, why: ['del' | 'reset'] } or null
    rotate: function () { return mb.sess && RL.soumuLike(role()) && mb.sess.meta.rotate ? { at: mb.sess.meta.rotate, why: mb.sess.meta.rotateWhy.slice() } : null; },
    // (総務) a password handed to a member since the token was registered: { all: everyone has chosen their own now } or null
    handed: function () {
      var mt = mb.sess && RL.soumuLike(role()) ? mb.sess.meta : null;
      if (!mt || !mt.handedAt || (mt.tokenAt && mt.tokenAt >= mt.handedAt)) return null;
      return { all: mt.members.every(function (m) { return m.pending || !m.mustChange; }) };
    },
    token: {
      status: function () { return mb.sess ? { set: !!mb.sess.token, ok: GH.tokenReady(), bad: !!mb.sess.tokenBad, who: GH.login() } : null; },
      check: tokenCheck, cancel: tokenCancel, set: setToken
    },
    on: function (fn) { mb.fns.push(fn); return function () { var i = mb.fns.indexOf(fn); if (i >= 0) mb.fns.splice(i, 1); }; }
  };

  // how to make a token (the members' section of 総務 uses it too)
  function howTo() {
    var repo = GH.repo();
    return el('details', { class: 'more agh-how' }, [el('summary', { text: 'トークンの作り方' }), el('ol', { class: 'agh-steps' }, [
      'GitHub にログインし、右上のアイコンから 設定（Settings）→ Developer settings → Personal access tokens → Fine-grained tokens を開いて、Generate new token を押します。',
      'Repository access で Only select repositories を選び、このガイドのリポジトリ（' + repo.name + '）だけを選びます。',
      'Permissions の Contents を Read and write にします。',
      'Expiration（有効期限）は、文化祭が終わった少しあとの日にします。文化祭が終わったら、このトークンを GitHub で削除してください。',
      '作ったトークン（github_pat_ で始まる文字列）をコピーして、下に貼り付けます。'
    ].map(function (t) { return el('li', { text: t }); })), el('p', null, [el('a', { href: NEW_TOKEN, target: '_blank', rel: 'noopener noreferrer', class: 'agh-link', text: 'トークンを作る画面を開く（GitHub）' })])]);
  }

  // the step after a 総務's first login with the platform's password, before anyone has joined (ADMIN_MEMBERS.setup):
  // a new password if one must be chosen, the name, 所属 and the GitHub token. onDone() once the list is set up
  function plainInput(label, name, hint, autocomplete) {
    var id = nid('f'), hid = nid('h');
    var input = el('input', { id: id, class: 'adm-input', type: 'text', name: name, autocomplete: autocomplete || 'off', maxlength: '40', 'aria-describedby': hint ? hid : null });
    return { input: input, node: el('div', { class: 'adm-field' }, [el('label', { for: id, class: 'adm-label', text: label }), input, hint ? el('p', { id: hid, class: 'adm-hint', text: hint }) : null]),
      get: function () { return input.value.replace(/^\s+|\s+$/g, ''); } };
  }
  function setupUI(node, onDone) {
    var M = window.ADMIN_MEMBERS, info = M && M.setupInfo ? M.setupInfo() : null;
    if (!info) { onDone(); return; }
    clear(node);
    node.hidden = false;
    node.className = 'adm-gate agh-gate adm-login';
    node.setAttribute('aria-busy', 'false');
    var h = heading('GitHub 版を使い始める準備');
    var user = el('input', { type: 'text', name: 'username', autocomplete: 'username', value: info.login, hidden: true, tabindex: '-1', 'aria-hidden': 'true' });
    var a = null, b = null;
    if (info.mustChange) {
      a = secretField({ label: '新しいパスワード', name: 'new-password', autocomplete: 'new-password', hint: '8文字以上。名前やログインIDを含めず、ほかで使っているパスワードとは別のものにしてください。' });
      b = secretField({ label: '新しいパスワード（確認）', name: 'new-password-2', autocomplete: 'new-password' });
    }
    var nm = plainInput('名前', 'name', '', 'name'), og = plainInput('所属（任意）', 'organization', '例: 文化祭実行委員会 総務');
    nm.input.setAttribute('aria-required', 'true');
    var tk = secretField({ label: 'GitHub のトークン', name: 'gh-token', autocomplete: 'off', hint: 'このガイドのリポジトリだけを選び、Contents を Read and write にした fine-grained token（github_pat_ で始まる文字列）。メンバーのパスワードで開ける形に暗号化してリポジトリに保存し、この端末には保存しません。GitHub（api.github.com）にだけ送られます。' });
    var msg = el('p', { id: 'agh-setup-msg', class: 'adm-msg', role: 'status' });
    var go = el('button', { type: 'submit', class: 'btn primary', text: '準備する' });
    var out = el('button', { type: 'button', class: 'btn', text: 'ロック' });
    out.addEventListener('click', function () { M.lock(''); });
    var form = el('form', { class: 'agh-form', method: 'post', action: '#admin', novalidate: true }, [user, a ? a.node : null, b ? b.node : null, nm.node, og.node, tk.node, howTo(), msg,
      el('div', { class: 'btn-row' }, [go, out])].filter(Boolean));
    append(node, [h,
      el('p', { text: (info.mustChange ? 'ログインIDとパスワードを確かめました。最初のパスワードのままのため、新しいパスワードを決めてください。' : 'アーティファクト版と同じログインIDとパスワードを確かめました。これからも同じパスワードでログインできます。') +
        'GitHub 版を使い始めるために、名前と GitHub のトークンを入力してください。ほかのメンバーは、この後、総務がログインしている端末で「参加の手続き」をすると使えるようになります。' }),
      form]);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (isBusy(go)) return;
      var name = nm.get(), org = og.get(), t = tk.input.value.trim(), np = a ? a.input.value : null;
      if (!name) { say(msg, '名前を入力してください。', 'err'); focusEl(nm.input); return; }
      if (a) {
        var bad = MC.pwProblem(np, info.login, name);
        if (bad) { say(msg, bad, 'err'); focusEl(a.input); return; }
        if (np !== b.input.value) { say(msg, '新しいパスワードが確認と一致しません。', 'err'); focusEl(b.input); return; }
      }
      if (!t) { say(msg, 'GitHub のトークンを入力してください。', 'err'); focusEl(tk.input); return; }
      busy(go, true);
      node.setAttribute('aria-busy', 'true');
      say(msg, '準備しています…', 'busy');
      M.setup({ name: name, org: org, token: t, newPw: np }).then(function () {
        node.setAttribute('aria-busy', 'false');
        tk.input.value = '';
        if (a) { a.input.value = ''; b.input.value = ''; }
        onDone();
      }, function (er) {
        node.setAttribute('aria-busy', 'false');
        busy(go, false);
        if (!node.contains(form)) return;
        say(msg, er && er.message ? er.message : '準備できませんでした。もう一度お試しください。', 'err');
        focusEl(er && er.code === 'samepw' && a ? a.input : /token|wrong/.test(er && er.code || '') ? tk.input : h);
      });
    });
    focusEl(h);
  }

  window.ADMIN_GH = { gate: gate, panel: panel, about: about, howTo: howTo, setupUI: setupUI, SOON: SOON };
})();
