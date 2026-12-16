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
  Loaded before admin.js. Nothing here runs on the platform, or for visitors who never open #admin.

  window.ADMIN_GH (only while LIVE.github is there)
    gate(node, onOpen)        draws the steps above into node (admin.js's gate box); onOpen() once both are passed
    panel(onLock) -> node     the box at the top of the view; onLock() after 「ロック」 or 「トークンを削除」 (admin.js
                              then hides the view and calls gate again)
    about()                   the lines of 表示される範囲 for this copy
    SOON                      the words for when visitors see a save
*/
(function () {
  'use strict';

  var G = window.GUIDE, L = window.LIVE, doc = document;
  if (!G || !L || !L.github || window.ADMIN_GH) return;
  var GH = L.github, el = G.el, clear = G.clear;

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
  function gate(node, onOpen, again) {
    window.clearTimeout(waitTimer);
    clear(node);
    node.hidden = false;
    node.className = 'adm-gate agh-gate';
    node.setAttribute('aria-busy', 'false');
    if (!subtle()) { insecure(node); return; }
    if (!isOpen()) { password(node, onOpen, again); return; }
    if (GH.tokenReady()) { opened(onOpen, again); return; }
    if (GH.hasToken()) { checking(node, onOpen, again); return; }
    tokenForm(node, onOpen, again, '');
  }
  function insecure(node) {
    node.className = 'adm-gate agh-gate';
    node.appendChild(heading('この画面は https で開いてください'));
    node.appendChild(el('p', { text: '管理画面は、安全な接続（https:// で始まるアドレス）で開いたときだけ使えます。アドレスを確かめて、開き直してください。' }));
    node.appendChild(el('div', { class: 'btn-row' }, [homeBtn()]));
  }
  // focus: on the first drawing the router leaves it where it is; after a step (again) it goes to the new step
  function password(node, onOpen, again) {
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
        gate(node, onOpen, true);
      });
    });
    holdOff();
    if (again) focusEl(h);
  }
  function checking(node, onOpen, again) {
    node.setAttribute('aria-busy', 'true');
    var h = heading('GitHub のトークンを確かめています…');
    node.appendChild(h);
    if (again) focusEl(h);
    GH.check().then(function (r) {
      node.setAttribute('aria-busy', 'false');
      if (!node.contains(h)) return;
      if (r.ok) { opened(onOpen, again); return; }
      // a token that GitHub no longer takes goes; one that could not be checked (the network) stays for another try
      if (r.code === 'wrong') GH.forget();
      tokenForm(node, onOpen, true, r.message, GH.hasToken());
    });
  }
  function tokenForm(node, onOpen, again, problem, retry) {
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
    lock.addEventListener('click', function () { setOpen(false); gate(node, onOpen, true); });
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
      re.addEventListener('click', function () { clear(node); checking(node, onOpen, true); });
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
        if (r.ok) { f.input.value = ''; opened(onOpen, true); return; }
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
    var lock = el('button', { type: 'button', class: 'btn adm-small', text: 'ロック' });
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
      row('トークン', (who ? who + ' のトークン' : '確認済み') + (kept === 'local' ? '（この端末に記憶）' : '（このページを閉じるまで）'));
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
    return [
      'ここで保存した内容は、GitHub のリポジトリ（live/data.json、画像は live/img/）に記録され、GitHub Pages での公開が終わると（1〜2分、ときにはもう少しかかります）、このガイドを開いているすべての方に表示されます。',
      'リポジトリは公開されているため、保存した内容（非表示にしたお知らせも）と保存の記録は、だれでも読み取れます。公開できない内容は、ここに保存しないでください。',
      'スマートフォンに送った1つのファイルなど、GitHub Pages の外で開いたガイドには、パンフレットの内容だけが表示されます。',
      typeof G.langChooser === 'function' && G.langChooser() === true
        ? '訪問者についての情報は保存しません。お気に入り、既読のお知らせ、選んだ言語は、それぞれの端末の中にだけ記録されます。'
        : '訪問者についての情報は保存しません。お気に入りと既読のお知らせは、それぞれの端末の中にだけ記録されます。',
      'この画面のパスワードは、訪問者がこの画面に入らないようにするためのものです。保存できるのは、このリポジトリに書き込めるトークンを入力した端末だけです。',
      'claude.ai で公開しているガイドは、これまでどおり claude.ai の管理画面で変更します。2つのガイドの最新情報は別々です。',
      '英訳の作成は、claude.ai で公開しているガイドの管理画面で使えます。ここでは英語の欄に直接入力してください。'
    ];
  }

  window.ADMIN_GH = { gate: gate, panel: panel, about: about, SOON: SOON };
})();
