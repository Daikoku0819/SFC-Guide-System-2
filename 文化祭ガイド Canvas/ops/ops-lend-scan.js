/* 文化祭ガイド Canvas 運営システム: 貸出・返却の画面（#scan）と、QR の読み取り（カメラ・写真・コードを打つ）。 */
/*
  Loaded by ops-mod-lend.js when #scan is first opened. Two things are here.

  OPS.qr.scan(host, { onCode(text, how), onState(state) }) -> { node, start(), stop(), state(), feedback(ok), remove() }
    how: 'qr' (the camera) | 'ph' (a photograph) | 'man' (typed).
    state: 'off' -> 'starting' -> 'live', or 'photo' when the camera cannot be used here (a page in a frame is not given
    the camera: a photograph taken with the device's own camera, or the typed code, does the same work). The camera is
    asked for only when its button is pressed, is stopped when the screen goes or the page is hidden, and the same code
    is taken once in 5 seconds.

  THE SCREEN  場所（この端末が覚える）→ 団体 → 物。
    a numbered thing (SFC35:U:…): one read is one record. 貸す: to the chosen group (already out: 返却にする / 付け替える).
                                  返してもらう: from whoever has it (no group needed).
    a thing counted by number (SFC35:I:…): the item is chosen, the count is typed, one button records.
    a group's code chooses the group, a place's code the place. A code of anything else: 「この運営システムの QR ではありません。」
    申請済みの備品 of the group at this place, 追加申請 waiting to be handed over here, what this visit recorded
    (取り消す within 10 minutes, 未送信 and 再送).
*/
(function () {
  'use strict';
  var O = window.OPS, L = O && O.lend;
  if (!O || !L || L.screens.scan) return;
  var K = O.kit, U = O.util, el = K.el, own = U.own, doc = document;
  var LOC_KEY = 'canvas-ops:v1:x:lend-loc';
  var MSG = {
    nocam: 'この画面ではカメラの連続読み取りが使えません。「写真で読み取る」か、コードを手で入れてください。',
    denied: 'カメラの許可がありません。ブラウザの設定で許可すると、連続で読み取れます。',
    wait: 'カメラの許可を待っています。使えない時は「写真で読み取る」か、コードを手で入れてください。',
    noread: '読み取れませんでした。QR を大きく写して、もう一度撮るか、コードを手で入れてください。',
    live: 'カメラで読み取っています。QR を枠いっぱいに写してください。',
    foreign: 'この運営システムの QR ではありません。'
  };

  /* ---------------------------------------------------------------- reading a code: the camera, a photograph, typing */
  function inFrame() { try { return window.top !== window.self; } catch (e) { return true; } }
  var audio = null;
  function scanner(host, o) {
    o = o || {};
    var state = 'off', stream = null, timer = 0, busy = false, last = { text: '', at: 0 }, gone = false, waitT = 0, turn = 0;
    var video = el('video', { class: 'ops-lend-video', playsinline: true, 'aria-label': 'カメラの映像', hidden: true });
    video.muted = true;
    var frame = doc.createElement('canvas');
    var msg = el('p', { class: 'adm-hint ops-lend-cam-msg', role: 'status' });
    var camBtn = K.btn('カメラで読み取る', '', function () { if (state === 'live' || state === 'starting') stop(); else start(); });
    var fid = K.nid('ph');
    var file = el('input', { type: 'file', id: fid, accept: 'image/*', capture: 'environment' });
    var code = K.textField({ label: 'コードを手で入れる', plain: true });
    var codeBtn = K.btn('読む', '', function () { typed(); });
    var node = el('div', { class: 'ops-lend-scanner', 'data-state': 'off' }, [
      el('div', { class: 'ops-btns' }, [camBtn]),
      video, msg,
      el('div', { class: 'ops-file' }, [el('label', { class: 'adm-label', for: fid, text: '写真で読み取る' }), file]),
      el('div', { class: 'ops-inline ops-lend-typed' }, [code.node, codeBtn]),
      el('p', { class: 'adm-hint', text: 'コードは、ラベルの QR の下の文字です（例: NOKO-03、TSUKUE、C-2A）。' })
    ]);
    if (host) host.appendChild(node);

    function set(next, words) {
      state = next;
      node.setAttribute('data-state', next);
      video.hidden = next !== 'live';
      camBtn.textContent = next === 'live' || next === 'starting' ? 'カメラを止める' : 'カメラで読み取る';
      msg.textContent = words || '';
      if (o.onState) { try { o.onState(next); } catch (e) { K.report(e); } }
    }
    function release() {
      if (timer) { window.clearInterval(timer); timer = 0; }
      if (waitT) { window.clearTimeout(waitT); waitT = 0; }
      if (stream) { try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* stopped already */ } stream = null; }
      try { video.pause(); video.srcObject = null; } catch (e2) { /* no stream */ }
    }
    function stop(next, words) { turn += 1; release(); set(next || 'off', words || ''); }
    function start() {
      if (gone || state === 'live' || state === 'starting') return;
      var md = window.navigator.mediaDevices, mine = ++turn;
      if (!md || typeof md.getUserMedia !== 'function') { set('photo', MSG.nocam); return; }
      set('starting', 'カメラを準備しています…');
      // (no answer after 3 seconds: say what else can be done; the camera still comes when it is allowed)
      waitT = window.setTimeout(function () { waitT = 0; if (mine === turn && state === 'starting') msg.textContent = MSG.wait; }, 3000);
      var p;
      try { p = md.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' } } }); } catch (e) { p = Promise.reject(e); }
      Promise.resolve(p).then(function (s) {
        if (mine !== turn || gone) { try { s.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* nothing */ } return;
        }
        if (waitT) { window.clearTimeout(waitT); waitT = 0; }
        stream = s;
        video.srcObject = s;
        var pl = null;
        try { pl = video.play(); } catch (e2) { pl = null; }
        if (pl && typeof pl.then === 'function') pl.then(null, U.noop);
        set('live', MSG.live);
        timer = window.setInterval(look, 220);
      }, function (e) {
        if (mine !== turn || gone) return;
        var name = e && e.name ? String(e.name) : '';
        stop('photo', (name === 'NotAllowedError' || name === 'SecurityError') && !inFrame() ? MSG.denied : MSG.nocam);
      });
    }
    function look() {
      if (busy || state !== 'live' || video.readyState < 2 || !video.videoWidth) return;
      var w = video.videoWidth, h = video.videoHeight, k = Math.min(1, 800 / Math.max(w, h)), img = null;
      frame.width = Math.max(1, Math.round(w * k));
      frame.height = Math.max(1, Math.round(h * k));
      try {
        var g = frame.getContext('2d', { willReadFrequently: true });
        g.drawImage(video, 0, 0, frame.width, frame.height);
        img = g.getImageData(0, 0, frame.width, frame.height);
      } catch (e) { return; }
      busy = true;
      O.qr.read(img).then(function (text) { busy = false; if (text && state === 'live') got(text, 'qr'); }, function () { busy = false; });
    }
    function got(text, how) {
      var t = O.clock.real();
      if (how === 'qr' && text === last.text && t - last.at < 5000) return;
      last = { text: text, at: t };
      if (o.onCode) { try { o.onCode(text, how); } catch (e) { K.report(e); } }
    }
    // a photograph: read at three sizes (a QR that fills a large picture reads better when it is smaller)
    function readPhoto(f) {
      return new Promise(function (resolve, reject) {
        var url = URL.createObjectURL(f), img = new Image(), sizes = [1600, 1000, 560], i = 0, lastK = 0;
        function end(v, bad) { try { URL.revokeObjectURL(url); } catch (e) { /* gone */ } if (bad) reject(bad); else resolve(v); }
        function next() {
          if (i >= sizes.length) { end(null); return; }
          var k = Math.min(1, sizes[i] / Math.max(img.naturalWidth, img.naturalHeight));
          i += 1;
          if (k === lastK) { next(); return; }
          lastK = k;
          var c = doc.createElement('canvas'), data = null;
          c.width = Math.max(1, Math.round(img.naturalWidth * k));
          c.height = Math.max(1, Math.round(img.naturalHeight * k));
          try {
            var g = c.getContext('2d');
            g.fillStyle = '#ffffff';
            g.fillRect(0, 0, c.width, c.height);
            g.drawImage(img, 0, 0, c.width, c.height);
            data = g.getImageData(0, 0, c.width, c.height);
          } catch (e) { end(null, e); return; }
          O.qr.read(data).then(function (text) { if (text) end(text); else next(); }, function (e) { end(null, e); });
        }
        img.onload = function () { if (!img.naturalWidth || !img.naturalHeight) end(null); else next(); };
        img.onerror = function () { end(null); };
        img.src = url;
      });
    }
    file.addEventListener('change', function () {
      var f = file.files && file.files[0];
      if (!f) return;
      msg.textContent = '写真を読んでいます…';
      readPhoto(f).then(function (text) {
        file.value = '';
        if (gone) return;
        if (!text) { msg.textContent = MSG.noread; feedback(false); return; }
        msg.textContent = state === 'live' ? MSG.live : '';
        got(text, 'ph');
      }, function () { file.value = ''; if (!gone) { msg.textContent = MSG.noread; feedback(false); } });
    });
    function typed() {
      var v = code.get();
      if (!v) { msg.textContent = 'コードを入れてください。'; K.focusEl(code.input); return; }
      msg.textContent = state === 'live' ? MSG.live : '';
      code.set('');
      got(v, 'man');
    }
    code.input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); typed(); } });
    // a sound and a shake of the device, beside the words (never instead of them)
    function feedback(ok) {
      try { if (window.navigator.vibrate) window.navigator.vibrate(ok ? 60 : [80, 60, 80]); } catch (e) { /* no motor */ }
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        audio = audio || new AC();
        if (audio.state !== 'running') return;
        var osc = audio.createOscillator(), gain = audio.createGain();
        osc.frequency.value = ok ? 880 : 240;
        gain.gain.value = 0.06;
        osc.connect(gain);
        gain.connect(audio.destination);
        osc.start();
        osc.stop(audio.currentTime + (ok ? 0.1 : 0.25));
      } catch (e2) { /* no sound */ }
    }
    function hidden() { if (doc.hidden && (state === 'live' || state === 'starting')) stop('off', 'カメラを止めました。'); }
    doc.addEventListener('visibilitychange', hidden);
    return {
      node: node, start: start, stop: function () { stop(); }, state: function () { return state; }, feedback: feedback,
      remove: function () { gone = true; turn += 1; release(); doc.removeEventListener('visibilitychange', hidden); if (node.parentNode) node.parentNode.removeChild(node); }
    };
  }
  O.qr.scan = scanner;

  /* ---------------------------------------------------------------- the screen */
  // what a person typed from a label: NOKO-03, TSUKUE, C-2A, GYM1 (or the whole code)
  function byHand(text) {
    var t = U.nfkc(text).replace(/\s+/g, '').toUpperCase(), c = L.calc(), m = /^([A-Z0-9-]{2,12})-([0-9]{2,3})$/.exec(t);
    if (m && own(c.itemBy, m[1]) && c.itemBy[m[1]].track === 'unit') return O.qr.parse(O.qr.code('U', m[1], m[2]) || '');
    if (/^[A-Z0-9-]{2,12}$/.test(t)) {
      if (own(c.itemBy, t)) return O.qr.parse(O.qr.code('I', t) || '');
      if (O.auth.group(t.toLowerCase())) return O.qr.parse(O.qr.code('G', t) || '');
      if (O.data.loc(t.toLowerCase())) return O.qr.parse(O.qr.code('L', t) || '');
    }
    return { ok: false, why: 'bad' };
  }

  L.screens.scan = function (host, ctx) {
    var st = { loc: '', gid: '', mode: 'o' }, gone = false, chain = Promise.resolve(), sig = {}, scan = null, P = L.ui.parts();
    if (ctx.readOnly) { host.appendChild(K.note('期間の外のため、貸出・返却は記録できません。これまでの記録は「在庫」で見られます。')); return null; }
    try { st.loc = window.localStorage.getItem(LOC_KEY) || ''; } catch (e) { st.loc = ''; }
    if (st.loc && !O.data.loc(st.loc)) st.loc = '';

    var lead = el('div', { class: 'ops-panel' });
    var locF = K.selectField({ label: 'この端末の場所', options: L.ui.locOptions('選んでください'), value: st.loc, hint: '貸す・返してもらう場所です。この端末が覚えます。', onChange: function (v) { setLoc(v); } });
    var grpF = K.selectField({ label: '団体', options: L.ui.groupOptions('選んでください'), value: '', hint: '団体の QR を読んでも選べます。', onChange: function (v) { setGroup(v); } });
    var modeR = K.radios('すること', [{ value: 'o', label: '貸す' }, { value: 'i', label: '返してもらう' }], function (v) { st.mode = v; modeNow(); });
    modeR.set('o');
    var res = el('p', { class: 'ops-lend-res', role: 'status', 'aria-live': 'polite' });
    var offer = el('div', { class: 'ops-btns ops-lend-offer' });
    var scanHost = el('div', { class: 'ops-panel' });
    var itemF = K.selectField({ label: '品目', options: [{ value: '', label: '選んでください' }], onChange: function () { pickNow(); } });
    var unitF = K.selectField({ label: '番号', options: [] });
    var qty = L.ui.stepper({ label: '数', value: 1, min: 1, max: 999 });
    var pickBtn = K.btn('貸出を記録', 'primary', function () { pickGo(); });
    var boxes = { hold: el('div', { class: 'ops-panel' }), alloc: el('div', { class: 'ops-panel' }), hand: el('div', { class: 'ops-panel' }), log: el('div', { class: 'ops-panel' }) };
    var wait = el('p', { class: 'ops-lend-wait', text: '記録を読み込んでいます…' });

    host.appendChild(el('div', { class: 'ops-lend-scan' }, [
      lead,
      el('div', { class: 'ops-inline' }, [locF.node, grpF.node]),
      modeR.node,
      res, offer, wait,
      K.sub('読み取る'), scanHost,
      K.sub('品目から選ぶ'),
      el('div', { class: 'ops-inline' }, [itemF.node, unitF.node, qty.node]),
      el('div', { class: 'ops-btns' }, [pickBtn]),
      boxes.hold, boxes.alloc, boxes.hand, boxes.log
    ]));
    scan = scanner(scanHost, { onCode: onCode });

    /* -- words on the screen */
    function tell(text, kind) {
      var mark = kind === 'ok' ? '✓ ' : kind === 'err' ? '✕ ' : kind === 'warn' ? '！ ' : '';
      res.className = 'ops-lend-res' + (kind ? ' ' + kind : '');
      res.textContent = text ? mark + text : '';
      if (text && kind && kind !== 'busy') { try { res.scrollIntoView({ block: 'nearest' }); } catch (e) { /* an old browser */ } }
    }
    function offerNow(items) {
      K.clear(offer);
      (items || []).forEach(function (x) {
        offer.appendChild(K.btn(x.label, x.cls || '', function () { K.clear(offer); if (x.run) act(x.run); else tell('', ''); }));
      });
    }
    // one record after another, in the order they were read
    function act(task) {
      chain = chain.then(function () {
        if (gone) return null;
        tell('記録しています…', 'busy');
        var p;
        try { p = Promise.resolve(task()); } catch (e) { p = Promise.reject(e); }
        return p.then(function (r) {
          if (gone) return;
          tell(r.words, r.sent === false || r.short ? 'warn' : 'ok');
          scan.feedback(true);
        }, function (e) {
          if (gone) return;
          if (!(e && e.outcome)) K.report(e);
          tell(e && e.outcome && e.message ? e.message : K.MSG_FAIL, 'err');
          scan.feedback(false);
        });
      });
      return chain;
    }
    function setLoc(v) {
      st.loc = O.data.loc(v) ? v : '';
      locF.set(st.loc);
      try { if (st.loc) window.localStorage.setItem(LOC_KEY, st.loc); else window.localStorage.removeItem(LOC_KEY); } catch (e) { /* this visit only */ }
      data();
    }
    function setGroup(v) { st.gid = O.auth.group(v) ? v : ''; grpF.set(st.gid); data(); }
    function needLoc() { if (st.loc) return true; tell('先に、この端末の場所を選んでください。', 'err'); K.focusEl(locF.input); return false; }
    function needGroup() { if (st.gid) return true; tell('先に、団体を選んでください（団体の QR でも選べます）。', 'err'); K.focusEl(grpF.input); return false; }
    function modeNow() { pickBtn.textContent = st.mode === 'o' ? '貸出を記録' : '返却を記録'; pickNow(); }

    /* -- a code was read */
    function onCode(text, how) {
      offerNow(null);
      if (!L.ready()) { tell('記録を読み込んでいます。少し待って、もう一度読んでください。', 'warn'); return; }
      var p = O.qr.parse(text);
      if (!p.ok && how === 'man') p = byHand(text);
      if (!p.ok) { tell(p.why === 'foreign' ? MSG.foreign : 'このコードは読めませんでした。ラベルの文字を確かめてください。', 'err'); scan.feedback(false); return; }
      if (p.kind === 'L') {
        if (!O.data.loc(p.loc)) { tell('この場所は登録されていません。', 'err'); scan.feedback(false); return; }
        setLoc(p.loc); tell('場所を ' + L.locName(p.loc) + ' にしました。', 'ok'); scan.feedback(true); return;
      }
      if (p.kind === 'G') {
        if (!O.auth.group(p.gid)) { tell('この団体は登録されていません。', 'err'); scan.feedback(false); return; }
        setGroup(p.gid); tell('団体を ' + L.groupName(p.gid) + ' にしました。', 'ok'); scan.feedback(true); return;
      }
      var c = L.calc(), it = own(c.itemBy, p.item) ? c.itemBy[p.item] : null;
      if (!it) { tell('この品目は登録されていません（' + p.item + '）。', 'err'); scan.feedback(false); return; }
      var prob = it.off ? it.name + ' は、使用停止の品目です。' : L.featProblem(it);
      if (prob) { tell(prob, 'err'); scan.feedback(false); return; }
      if (it.track === 'count' || p.kind === 'I') {
        // counted by number (or a numbered thing's item code): the item is chosen, the person gives the count or the number
        itemF.set(it.code); pickNow();
        tell(it.name + ' を選びました。' + (it.track === 'count' ? '数' : '番号') + 'を確かめて、「' + pickBtn.textContent + '」を押してください。', '');
        scan.feedback(true);
        K.focusEl(it.track === 'count' ? qty.input : unitF.input);
        return;
      }
      unitGo(it, p.unit, how);
    }
    function unitGo(it, unit, how) {
      var c = L.calc(), at = own(c.unitAt, it.code) && own(c.unitAt[it.code], unit) ? c.unitAt[it.code][unit] : null, name = L.thing(it.code, unit);
      if (!at) { tell(it.name + ' の番号は 01〜' + L.unitNo(it, it.units) + ' です。', 'err'); scan.feedback(false); return; }
      if (!needLoc()) return;
      if (st.mode === 'i') {
        if (!at.gid) { tell(name + ' は、貸出の記録がありません（' + L.locName(at.loc) + ' にあるはずです）。', 'warn'); scan.feedback(false); return; }
        act(function () { return L.takeBack({ code: it.code, unit: unit, loc: st.loc, how: how }); });
        return;
      }
      if (!needGroup()) return;
      var to = st.gid, loc = st.loc;
      if (at.gid === to) {
        tell(name + ' は、もう ' + L.groupName(to) + ' に貸出中です。', 'warn');
        offerNow([{ label: '返却にする', run: function () { return L.takeBack({ code: it.code, unit: unit, loc: loc, how: how }); } }, { label: 'そのままにする' }]);
        return;
      }
      if (at.gid) {
        tell(name + ' は、' + L.groupName(at.gid) + ' に貸出中です。どちらにしますか。', 'warn');
        scan.feedback(false);
        offerNow([
          { label: L.groupName(at.gid) + ' の返却にする', run: function () { return L.takeBack({ code: it.code, unit: unit, loc: loc, how: how }); } },
          { label: L.groupName(to) + ' へ付け替える', run: function () { return L.moveUnit({ gid: to, code: it.code, unit: unit, loc: loc, how: how }); } },
          { label: 'やめる' }
        ]);
        return;
      }
      act(function () { return L.lendOut({ gid: to, code: it.code, unit: unit, loc: loc, how: how }); });
    }

    /* -- 品目から選ぶ */
    function pickNow() {
      var c = L.calc(), it = own(c.itemBy, itemF.get()) ? c.itemBy[itemF.get()] : null, isUnit = !!it && it.track === 'unit';
      unitF.node.hidden = !isUnit;
      qty.node.hidden = !it || isUnit;
      if (isUnit) {
        var was = unitF.get(), opts = [], n, u, at;
        for (n = 1; n <= it.units; n++) {
          u = L.unitNo(it, n); at = c.unitAt[it.code][u];
          if (st.mode === 'i' && !at.gid) continue;
          opts.push({ value: u, label: u + '（' + (at.gid ? '貸出中: ' + L.groupName(at.gid) : L.locName(at.loc)) + '）' });
        }
        if (!opts.length) opts.push({ value: '', label: '貸出中の番号はありません' });
        unitF.fill(opts);
        if (was) unitF.set(was);
        if (!unitF.get() && opts.length) unitF.set(opts[0].value);
      } else if (it) {
        var has = st.gid && own(c.hold, st.gid) && own(c.hold[st.gid], it.code) ? c.hold[st.gid][it.code].q : 0;
        qty.limit(1, st.mode === 'i' ? Math.max(1, has) : 999);
      }
    }
    function pickGo() {
      offerNow(null);
      var c = L.calc(), it = own(c.itemBy, itemF.get()) ? c.itemBy[itemF.get()] : null;
      if (!it) { tell('品目を選んでください。', 'err'); K.focusEl(itemF.input); return; }
      if (it.track === 'unit') {
        if (!unitF.get()) { tell('番号を選んでください。', 'err'); K.focusEl(unitF.input); return; }
        unitGo(it, unitF.get(), 'man');
        return;
      }
      if (!needLoc() || !needGroup()) return;
      var o = { gid: st.gid, code: it.code, q: qty.get(), loc: st.loc, how: 'man' };
      act(function () { return st.mode === 'o' ? L.lendOut(o) : L.takeBack(o); }).then(function () { qty.set(1); });
    }

    /* -- the parts that follow the records */
    function part(name, signature, build) { return P.draw(boxes[name], name, signature, build); }
    function itemsNow() {
      var c = L.calc(), opts = L.ui.itemOptions('選んでください', function (it) { return !L.featProblem(it); }), s = JSON.stringify(opts);
      if (sig.items !== s) { sig.items = s; var was = itemF.get(); itemF.fill(opts); itemF.set(own(c.itemBy, was) ? was : ''); }
      pickNow();
    }
    function holdNow() {
      var h = st.gid ? L.holding(st.gid) : null;
      part('hold', [st.gid, h], function (box) {
        if (!st.gid) return;
        box.appendChild(K.sub(L.groupName(st.gid) + ' が借りている物'));
        if (!h.list.length) { box.appendChild(K.note('いま借りている物はありません。')); return; }
        box.appendChild(K.rows(h.list.map(function (x) {
          var btns = [];
          if (x.units.length) x.units.forEach(function (u) {
            btns.push(K.btn(u + ' を返却', 'adm-small', function () { if (!needLoc()) return; var loc = st.loc; act(function () { return L.takeBack({ code: x.code, unit: u, loc: loc, how: 'man' }); }); }));
          });
          else if (x.q > 0) btns.push(K.btn('返却の数を入れる', 'adm-small', function () {
            modeR.set('i'); st.mode = 'i'; modeNow();
            itemF.set(x.code); pickNow(); qty.set(x.q);
            tell(L.itemName(x.code) + ' の返却の数を確かめて、「返却を記録」を押してください。', '');
            K.focusEl(qty.input);
          }));
          return [el('div', { class: 'ops-row-main' }, [
            el('span', { class: 'ops-row-t', text: x.words }),
            el('span', { class: 'ops-row-x', text: L.KIND_WORD[x.kind] + (x.since ? '・' + O.clock.stampText(x.since) + ' から' : '') + (x.odd ? '・返却の数が貸出より多くなっています' : '') })
          ]), el('div', { class: 'ops-row-btns' }, btns)];
        })));
      });
    }
    function allocNow() {
      var c = L.calc(), mine = st.gid && own(c.alloc, st.gid) ? c.alloc[st.gid] : null, equip = O.phase.feat('equip') || (ctx.me && ctx.me.soumu);
      part('alloc', [st.gid, st.loc, mine, !!equip], function (box, msg) {
        if (!mine) return;
        var here = [], other = {}, k, done = 0;
        Object.keys(mine).sort().forEach(function (code) {
          var a = mine[code];
          if (!a.left) { done += 1; return; }
          if (a.loc === st.loc) here.push(code); else (other[a.loc] || (other[a.loc] = [])).push(L.itemName(code) + ' ' + a.left);
        });
        box.appendChild(K.sub('申請済みの備品（この場所で渡す分）'));
        if (!equip) { box.appendChild(K.note('備品の貸出は、準備日1日目からです。')); return; }
        if (!st.loc) box.appendChild(K.note('この端末の場所を選ぶと、ここで渡す分が出ます。'));
        var steps = {};
        if (here.length) {
          box.appendChild(K.rows(here.map(function (code) {
            var a = mine[code], it = c.itemBy[code];
            if (it && it.track === 'unit') return [el('div', { class: 'ops-row-main' }, [el('span', { class: 'ops-row-t', text: L.itemName(code) + ' 残り ' + a.left }), el('span', { class: 'ops-row-x', text: '番号つきです。QR を読むか、番号を選んで記録してください。' })])];
            steps[code] = L.ui.stepper({ label: L.itemName(code) + ' を渡す数', quiet: true, value: a.left, min: 0, max: a.left });
            return [el('div', { class: 'ops-row-main' }, [
              el('span', { class: 'ops-row-t', text: L.itemName(code) + ' 残り ' + a.left }),
              el('span', { class: 'ops-row-x', text: '申請 ' + a.q + (a.given ? '・渡した数 ' + a.given : '') })
            ]), el('div', { class: 'ops-row-btns' }, [steps[code].node, K.btn('渡した', 'adm-small', function (b) {
              var map = {}; map[code] = steps[code].get();
              give(b, msg, map);
            })])];
          })));
          if (Object.keys(steps).length > 1) box.appendChild(el('div', { class: 'ops-btns' }, [K.btn('すべて渡した', 'primary', function (b) {
            var map = {};
            for (k in steps) if (own(steps, k)) map[k] = mine[k].left;
            give(b, msg, map);
          })]));
        } else if (st.loc) box.appendChild(K.note(done && !Object.keys(other).length ? '申請済みの備品は、すべて渡しました。' : 'この場所で渡す分はありません。'));
        for (k in other) if (own(other, k)) box.appendChild(el('p', { class: 'adm-hint', text: 'ほかの場所で渡す分: ' + L.locName(k) + '（' + other[k].join('、') + '）' }));
      });
      function give(b, msg, map) {
        var gid = st.gid, loc = st.loc;
        K.run(b, msg, function () { return L.giveAlloc(gid, loc, map); }, { busy: '記録しています…', done: function (r) { return r.words; } }).then(function (r) { if (r) { tell(r.words, r.sent === false ? 'warn' : 'ok'); scan.feedback(true); } });
      }
    }
    function handNow() {
      var c = L.calc(), list = c.reqs.filter(function (r) { return /^(?:ok|rdy|half)$/.test(r.state) && (!st.loc || r.ans.loc === st.loc); });
      part('hand', [st.loc, list.map(function (r) { return [r.rid, r.gid, r.state, r.ans.items, r.ans.loc]; })], function (box, msg) {
        box.appendChild(K.sub('追加申請の受け渡し' + (st.loc ? '（' + L.locName(st.loc) + '）' : '')));
        if (!list.length) { box.appendChild(K.note('受け渡しを待っている追加申請はありません。')); return; }
        box.appendChild(K.rows(list.map(function (r) {
          var half = r.state === 'half';
          return [el('div', { class: 'ops-row-main' }, [
            el('span', { class: 'ops-row-t', text: L.groupName(r.gid) + ': ' + L.itemsText(r.ans.items) }),
            el('span', { class: 'ops-row-x' }, [half ? K.state('warn', '受け渡しの記録が途中です') : r.state === 'rdy' ? K.state('ok', '用意できました') : K.state('go', '用意しています'),
              el('span', { text: '　受け取り: ' + L.locName(r.ans.loc) + '・申請 ' + O.clock.stampText(r.at) })])
          ]), el('div', { class: 'ops-row-btns' }, [K.btn(half ? '続きを記録する' : '渡した', 'adm-small primary', function (b) {
            K.ask({ title: L.groupName(r.gid) + ' に渡しましたか', text: L.itemsText(r.ans.items) + '（' + L.locName(r.ans.loc) + '）', yes: half ? '続きを記録する' : '渡した' }).then(function (yes) {
              if (!yes) return;
              K.run(b, msg, function () { return L.handOver(r); }, { busy: '記録しています…', done: function (x) { return (x && x.words) || '受け渡しを記録しました。'; } }).then(function (x) { if (x) scan.feedback(true); });
            });
          })])];
        })));
      });
    }
    function logNow() {
      var c = L.calc(), q = L.queue(), log = L.log().map(function (x) {
        var evs = x.eids.map(function (id) { return own(c.evBy, id) ? c.evBy[id] : null; }).filter(function (e) { return !!e; });
        var voided = evs.length > 0 && evs.every(function (e) { return !!e.x; });
        var can = x.state === 'ok' && evs.length === x.eids.length && !voided && evs.every(function (e) { return O.can('mv:void', undefined, { by: e.b, at: e.a }); });
        return { x: x, evs: evs, voided: voided, can: can };
      });
      part('log', [q.length, log.map(function (l) { return [l.x.id, l.x.state, l.voided, l.can]; })], function (box, msg) {
        box.appendChild(K.sub('今回の記録'));
        if (q.length) {
          box.appendChild(K.note('未送信の記録が ' + q.length + '件あります。電波のよい所で「再送」を押してください。このページを閉じると消えます。', 'warn'));
          box.appendChild(el('div', { class: 'ops-btns' }, [K.btn('再送', 'primary', function (b) {
            K.run(b, msg, function () { return L.resend(); }, { busy: '送っています…', done: function (r) {
              return r.sent + '件を送りました。' + (r.left ? '未送信が ' + r.left + '件残っています。' : '') + (r.lost.length ? '送れなかった記録: ' + r.lost.join('、') : '');
            } });
          })]));
        }
        if (!log.length) box.appendChild(K.note('この画面を開いてからの記録が、ここに出ます。'));
        else box.appendChild(K.rows(log.map(function (l) {
          var x = l.x, stateNode = l.voided ? K.state('none', '取り消し済み') : x.state === 'queued' ? K.state('warn', '未送信') : x.state === 'err' ? K.state('err', '送れませんでした' + (x.why ? '（' + x.why + '）' : '')) : K.state('ok', '記録済み');
          return [el('div', { class: 'ops-row-main' }, [
            el('span', { class: 'ops-row-t', text: x.words }),
            el('span', { class: 'ops-row-x' }, [el('span', { text: L.groupName(x.gid) + '・' + O.clock.timeText(x.a) + '　' }), stateNode])
          ]), el('div', { class: 'ops-row-btns' }, [l.can ? K.btn('取り消す', 'adm-small', function (b) {
            K.ask({ title: 'この記録を取り消しますか', text: x.words + '（' + L.groupName(x.gid) + '）', yes: '取り消す', danger: true }).then(function (yes) {
              if (!yes) return;
              K.run(b, msg, function () {
                var p = Promise.resolve();
                l.evs.forEach(function (e) { p = p.then(function () { return L.voidEvent(e, '打ち間違い'); }); });
                return p;
              }, { busy: '取り消しています…', done: '記録を取り消しました。' });
            });
          }) : null])];
        })));
      });
    }
    function leadNow() {
      var words = [];
      if (!O.phase.feat('equip') && O.phase.feat('tool')) words.push('今日は工具だけです（備品の貸出・返却は準備日1日目から）。');
      if (L.error()) words.push(L.error());
      var s = JSON.stringify(words);
      if (sig.lead === s) return;
      sig.lead = s;
      K.clear(lead);
      words.forEach(function (w, i) { lead.appendChild(K.note(w, i === words.length - 1 && L.error() ? 'err' : '')); });
    }
    function data() {
      if (gone) return;
      leadNow();
      wait.hidden = L.ready();
      if (!L.ready()) return;
      itemsNow(); holdNow(); allocNow(); handNow(); logNow();
    }
    modeNow();
    data();
    return {
      data: data,
      refresh: function (why) {
        if (why === 'roster') { var g = grpF.get(); grpF.fill(L.ui.groupOptions('選んでください')); grpF.set(O.auth.group(g) ? g : ''); st.gid = grpF.get(); }
        if (why === 'cfg') { var l = locF.get(); locF.fill(L.ui.locOptions('選んでください')); locF.set(O.data.loc(l) ? l : ''); st.loc = locF.get(); }
        data();
      },
      unmount: function () { gone = true; if (scan) scan.remove(); }
    };
  };
})();
