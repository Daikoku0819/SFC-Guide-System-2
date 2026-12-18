/* 文化祭ガイド Canvas 運営システム: 地図（ガイドの地図データを使って場所を示す）。 */
/*
  window.OPS.map. A small drawing of the guide's own map data (../data/map.js, read only) that shows where a place of
  a record is: a room, a part of a corridor (opzone), or a place the map has no drawing of (a pin and words).
  The guide's map screen is not loaded (it is one piece with the guide's page); only its data and its colours are used.
  The colours are the guide's values, copied into ops-map.css (a test compares them).

  OPS.map.ready              true (the drawing is here)
  OPS.map.draw(host, opts)   opts: { spots: ['p:r207', 'z:k2f-207'],
                                     mode: 'one' (these places, marked ここ) | 'many' (places with their states),
                                     states: { '<spot>': 'on' | 'warn' | 'go' | 'ok' },
                                     legend: { on: '作業中', warn: '鍵閉め待ち', go: '向かっています', ok: '鍵閉め済み' } (the words of the
                                             states; optional),
                                     onPick: fn(spot) (a place of the picture can be pressed; optional) }
                             -> { node, update(opts), remove() }
                             Always with words beside the picture (the picture alone is never the message): the list of
                             the places, and under the picture a sentence of what the floor on screen shows.
  OPS.map.load()             Promise: the map's data and the map's stylesheet, loaded when first needed
                             (OPS.loadSite('data/map.js'), 179 KB; OPS.loadCss('ops-map.css'))
  OPS.map.where(spot)        after load(): { ok, floor, drawn (the map has a shape or a point for it) }

  WHAT IS DRAWN  The floors of MAPDATA.building (B1F, 1F, 2F, 3F): the ground shapes, floors, rooms, closed rooms,
  stairs, toilets, walls and names. Not drawn: the guide's pins, routes, the campus, the rainy-day layout and the small
  things of a close view. Two views: 全体 (the whole building) and 拡大 (round the places); no pinch and no drag, so the
  page's own scroll is never taken.
*/
(function () {
  'use strict';
  var O = window.OPS, doc = document;
  if (!O || O.map) return;
  var K = O.kit, U = O.util, el = K.el, sv = K.sv, own = U.own;

  // the order of the shapes, bottom to top (the guide's own order)
  var Z = { ground: 0, yard: 0, lawn: 1, walkway: 2, steps: 3, floor: 4, closed: 5, water: 6, room: 6, venue: 6, facility: 6, wc: 7, wc_acc: 7, ev: 7, stairs: 7, zone: 8, stall: 8, bldg: 9, wall: 9, opening: 10 };
  var POINTS = { info: 1, ticket: 1, marker: 1, label: 1 };
  var NO_NAME = { floor: 1, walkway: 1, bldg: 1, yard: 1, steps: 1, stairs: 1 };
  var STATE_WORD = { on: '作業中', warn: '注意・待ち', go: '向かっています', ok: '済み' };
  var STATE_MARK = { on: '●', warn: '！', go: '→', ok: '✓' };
  var STATES = ['warn', 'go', 'on', 'ok'];
  var AR = 0.84, PAD = 150, MIN_W = 600, MARGIN = 24;
  var seq = 0;

  /* ---------------------------------------------------------------- the data */
  var ix = null, loading = null;
  function eat(bb, a) {
    for (var i = 0; i + 1 < a.length; i += 2) {
      if (a[i] < bb[0]) bb[0] = a[i];
      if (a[i] > bb[2]) bb[2] = a[i];
      if (a[i + 1] < bb[1]) bb[1] = a[i + 1];
      if (a[i + 1] > bb[3]) bb[3] = a[i + 1];
    }
  }
  function bboxOf(f) {
    var bb = [Infinity, Infinity, -Infinity, -Infinity];
    if (Array.isArray(f.p)) f.p.forEach(function (r) { if (Array.isArray(r)) eat(bb, r); });
    else if (Array.isArray(f.l)) eat(bb, f.l);
    else if (Array.isArray(f.a)) eat(bb, f.a);
    return bb[0] === Infinity ? null : bb;
  }
  function ringsToD(rings) {
    var d = '';
    for (var r = 0; r < rings.length; r++) {
      var a = rings[r];
      for (var i = 0; i + 1 < a.length; i += 2) d += (i ? 'L' : 'M') + a[i] + ' ' + a[i + 1];
      d += 'Z';
    }
    return d;
  }
  function lineToD(a) {
    var d = '';
    for (var i = 0; i + 1 < a.length; i += 2) d += (i ? 'L' : 'M') + a[i] + ' ' + a[i + 1];
    return d;
  }
  function treadD(tr) {
    var d = '';
    for (var i = 0; i + 3 < tr.length; i += 4) d += 'M' + tr[i] + ' ' + tr[i + 1] + 'L' + tr[i + 2] + ' ' + tr[i + 3];
    return d;
  }
  function build(M) {
    var B = M.building;
    var out = { bbox: B.bbox.slice(0, 4), floors: [], ghost: Array.isArray(B.ghost) ? B.ghost : [], shapes: {}, names: {}, areas: {}, byPlace: {}, byId: {} };
    B.floors.forEach(function (fl) {
      var feats = B.layers && B.layers[fl] && Array.isArray(B.layers[fl].features) ? B.layers[fl].features : null;
      if (!feats) return;
      out.floors.push(fl);
      var shapes = [], names = [], areas = [];
      feats.forEach(function (f, n) {
        // (the rainy-day layout is the guide's own switch: the usual one is drawn here)
        if (!f || typeof f.i !== 'string' || f.wx === 'rain') return;
        out.byId[f.i] = { floor: fl, f: f };
        if (typeof f.pl === 'string') (out.byPlace[f.pl] || (out.byPlace[f.pl] = [])).push({ floor: fl, f: f });
        if (f.lod || f.minS) return;
        if (f.k === 'label') { if (Array.isArray(f.a) && Array.isArray(f.n)) areas.push(f); return; }
        if (POINTS[f.k]) return;
        if (Array.isArray(f.p) || Array.isArray(f.l)) shapes.push({ f: f, z: own(Z, f.k) ? Z[f.k] : 5, n: n });
        if (Array.isArray(f.n) && Array.isArray(f.c) && !NO_NAME[f.k]) names.push(f);
      });
      shapes.sort(function (a, b) { return a.z - b.z || a.n - b.n; });
      out.shapes[fl] = shapes.map(function (s) { return s.f; });
      out.names[fl] = names;
      out.areas[fl] = areas;
    });
    return out;
  }
  function load() {
    if (ix) return Promise.resolve(ix);
    if (!loading) {
      loading = Promise.all([O.loadCss('ops-map.css'), O.loadSite('data/map.js')]).then(function () {
        var M = window.MAPDATA;
        if (!M || !M.building || !Array.isArray(M.building.floors) || !Array.isArray(M.building.bbox)) throw { outcome: 'failed', code: 'mapdata', message: '地図を表示できません。' };
        ix = build(M);
        return ix;
      });
      loading.then(null, function () { loading = null; });
    }
    return loading;
  }

  /* ---------------------------------------------------------------- a place of a record, on the map */
  // { code, ok, name, text, words, floor, polys: [feature], rect: [x, y, w, h], pin: [x, y], nomap, place, drawn, bb }
  function target(code) {
    var s = O.data.spot(code);
    var t = { code: s.code, ok: s.ok, name: s.ok ? s.name : '', text: s.ok ? s.text : '（場所が見つかりません）', words: s.words || '', floor: '',
      polys: [], rect: null, pin: null, nomap: false, place: s.ok && s.kind === 'p' ? s.id : '', drawn: false, bb: null };
    if (!s.ok || !ix) return t;
    var hit;
    if (s.kind === 'p') {
      (ix.byPlace[s.id] || []).forEach(function (x) {
        if (!t.floor) t.floor = x.floor;
        if (x.floor !== t.floor) return;
        if (Array.isArray(x.f.p)) t.polys.push(x.f); else if (Array.isArray(x.f.a) && !t.pin) t.pin = x.f.a.slice(0, 2);
      });
      if (t.polys.length) t.pin = null;
    } else if (s.kind === 'f') {
      hit = own(ix.byId, s.id) ? ix.byId[s.id] : null;
      if (hit) {
        t.floor = hit.floor;
        if (Array.isArray(hit.f.p)) t.polys.push(hit.f); else if (Array.isArray(hit.f.a)) t.pin = hit.f.a.slice(0, 2);
      }
    } else {
      var z = O.data.zone(s.id);
      if (z) {
        t.floor = ix.floors.indexOf(z.floor) >= 0 ? z.floor : '';
        if (z.rect && !z.nomap) t.rect = z.rect.slice(0, 4);
        else { t.pin = z.pin ? z.pin.slice(0, 2) : z.rect ? [z.rect[0] + z.rect[2] / 2, z.rect[1] + z.rect[3] / 2] : null; t.nomap = true; }
      }
    }
    if (!t.floor && s.floor && ix.floors.indexOf(s.floor) >= 0 && (t.polys.length || t.rect || t.pin)) t.floor = s.floor;
    t.drawn = !!t.floor && !!(t.polys.length || t.rect || t.pin);
    if (t.drawn) {
      var bb = [Infinity, Infinity, -Infinity, -Infinity];
      t.polys.forEach(function (f) { var b = bboxOf(f); if (b) { eat(bb, [b[0], b[1], b[2], b[3]]); } });
      if (t.rect) eat(bb, [t.rect[0], t.rect[1], t.rect[0] + t.rect[2], t.rect[1] + t.rect[3]]);
      if (t.pin) eat(bb, t.pin);
      t.bb = bb;
    }
    return t;
  }
  function where(code) { var t = target(code); return { ok: t.ok, floor: t.floor, drawn: t.drawn }; }

  /* ---------------------------------------------------------------- the view box */
  function fullBox() {
    var b = ix.bbox, w = b[2] - b[0] + MARGIN * 2, h = b[3] - b[1] + MARGIN * 2, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
    if (w / h < AR) w = h * AR; else h = w / AR;
    return [cx - w / 2, cy - h / 2, w, h];
  }
  function nearBox(list) {
    var full = fullBox(), bb = [Infinity, Infinity, -Infinity, -Infinity];
    list.forEach(function (t) { if (t.bb) eat(bb, [t.bb[0], t.bb[1], t.bb[2], t.bb[3]]); });
    if (bb[0] === Infinity) return full;
    var w = Math.max(bb[2] - bb[0] + PAD * 2, MIN_W), h = Math.max(bb[3] - bb[1] + PAD * 2, MIN_W / AR), cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2;
    if (w / h < AR) w = h * AR; else h = w / AR;
    if (w >= full[2] * 0.9) return full;
    var x = Math.min(Math.max(cx - w / 2, full[0]), full[0] + full[2] - w), y = Math.min(Math.max(cy - h / 2, full[1]), full[1] + full[3] - h);
    return [x, y, w, h];
  }

  /* ---------------------------------------------------------------- words */
  function clean(opts) {
    opts = U.isObj(opts) ? opts : {};
    var spots = [], seen = {};
    (Array.isArray(opts.spots) ? opts.spots : []).forEach(function (c) { c = String(c || ''); if (c && !own(seen, c)) { seen[c] = 1; spots.push(c); } });
    var states = {};
    if (U.isObj(opts.states)) for (var k in opts.states) if (own(opts.states, k) && own(STATE_MARK, opts.states[k])) states[k] = opts.states[k];
    var legend = {};
    STATES.forEach(function (s) { legend[s] = U.isObj(opts.legend) && typeof opts.legend[s] === 'string' && opts.legend[s] ? opts.legend[s].slice(0, 20) : STATE_WORD[s]; });
    return { spots: spots, mode: opts.mode === 'many' ? 'many' : 'one', states: states, legend: legend, onPick: typeof opts.onPick === 'function' ? opts.onPick : null };
  }
  function joinNames(names) {
    if (!names.length) return '';
    if (names.length === 1) return names[0];
    return names.slice(0, -1).join('、') + 'と、' + names[names.length - 1];
  }
  function floorWord(fl) { return O.data.floorWord(fl) || String(fl || ''); }
  function textWidth(s) {
    var w = 0;
    for (var i = 0; i < s.length; i++) w += s.charCodeAt(i) < 0x2000 ? 0.6 : 1;
    return w || 1;
  }

  /* ---------------------------------------------------------------- one map on the page */
  function draw(host, opts) {
    var st = { opts: clean(opts), floor: '', zoom: '', dead: false, failed: false, px: 0, key: '' };
    var uid = 'ops-map-' + (++seq);
    var listBox = el('div', { class: 'ops-map-words' });
    var floors = el('div', { class: 'ops-map-floors', role: 'group', 'aria-label': '階' });
    var zooms = el('div', { class: 'ops-map-zooms', role: 'group', 'aria-label': '表示の広さ' });
    var bar = el('div', { class: 'ops-map-bar', hidden: true }, [floors, zooms]);
    var box = el('div', { class: 'ops-map-box', hidden: true });
    var cap = el('p', { class: 'ops-map-cap', 'aria-live': 'polite' });
    var leg = el('ul', { class: 'ops-map-leg', hidden: true, 'aria-label': '地図の印' });
    var wait = el('p', { class: 'adm-hint ops-map-wait', role: 'status', text: '地図を読み込んでいます…' });
    var fig = el('div', { class: 'ops-map-fig' }, [bar, box, cap, leg, wait]);
    var node = el('div', { class: 'ops-map', role: 'group', 'aria-label': '場所', 'data-mode': st.opts.mode }, [listBox, fig]);
    var floorBtns = {}, zoomBtns = {}, targets = [], ro = null;

    function wordsNow() {
      var o = st.opts, items;
      K.clear(listBox);
      if (!o.spots.length) { listBox.appendChild(el('p', { class: 'ops-map-w', text: '場所は登録されていません。' })); return; }
      items = o.spots.map(function (c) {
        var s = O.data.spot(c), t = ix ? target(c) : null, state = o.mode === 'many' ? o.states[c] : '';
        var guide = O.config.guide && s.ok && s.kind === 'p' ? el('a', { class: 'ops-map-g', href: O.config.guide + '#at-' + s.id, target: '_blank', rel: 'noopener', text: 'ガイドのマップで開く' }) : null;
        return el('li', { 'data-spot': c }, [
          el('span', { class: 'ops-map-n', text: s.ok ? s.text : '（場所が見つかりません）' }),
          state ? K.state(state, o.legend[state]) : null,
          s.ok && s.words ? el('span', { class: 'ops-map-x', text: s.words }) : null,
          t && t.ok && !t.drawn ? el('span', { class: 'ops-map-x', text: '地図に、この場所の図はありません。' }) : null,
          guide
        ]);
      });
      var ul = el('ul', { class: 'ops-map-l' }, items);
      // many places: the words are kept, folded (the screen that asked has its own list beside the picture)
      if (o.mode === 'many' && o.spots.length > 8) listBox.appendChild(el('details', { class: 'ops-map-d' }, [el('summary', { text: '場所を言葉で見る（' + o.spots.length + 'か所）' }), ul]));
      else listBox.appendChild(ul);
    }
    function onFloor(fl) { return targets.filter(function (t) { return t.drawn && t.floor === fl; }); }
    function pickFloor() {
      var i;
      for (i = 0; i < targets.length; i++) if (targets[i].drawn) return targets[i].floor;
      return ix.floors.indexOf('1F') >= 0 ? '1F' : ix.floors[0];
    }
    function setPressed(b, on) { b.setAttribute('aria-pressed', on ? 'true' : 'false'); }
    function barNow() {
      if (!ix) return;
      ix.floors.forEach(function (fl) {
        var b = floorBtns[fl], n = onFloor(fl).length, word = floorWord(fl);
        if (!b) {
          b = floorBtns[fl] = K.btn('', 'adm-small ops-map-b', function () { st.floor = fl; st.zoom = defaultZoom(); barNow(); picture(); });
          b.setAttribute('data-floor', fl);
          floors.appendChild(b);
        }
        K.clear(b);
        b.appendChild(doc.createTextNode(word));
        if (n) b.appendChild(el('span', { class: 'ops-map-dot', 'aria-hidden': 'true', text: '●' }));
        b.setAttribute('aria-label', word + (n ? '（示す場所があります）' : ''));
        setPressed(b, fl === st.floor);
      });
      [['full', '全体'], ['near', '拡大']].forEach(function (z) {
        var b = zoomBtns[z[0]];
        if (!b) {
          b = zoomBtns[z[0]] = K.btn(z[1], 'adm-small ops-map-b', function () { if (b.getAttribute('aria-disabled') === 'true') return; st.zoom = z[0]; barNow(); picture(); });
          b.setAttribute('data-zoom', z[0]);
          zooms.appendChild(b);
        }
        setPressed(b, st.zoom === z[0]);
        // 拡大 is round the places of the floor: without one there is nothing to go near
        if (z[0] === 'near' && !onFloor(st.floor).length) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
      });
    }
    function defaultZoom() { return st.opts.mode === 'one' && onFloor(st.floor).length ? 'near' : 'full'; }
    function legendNow() {
      var o = st.opts;
      K.clear(leg);
      leg.hidden = o.mode !== 'many';
      if (o.mode !== 'many') return;
      STATES.forEach(function (s) { leg.appendChild(el('li', null, K.state(s, o.legend[s]))); });
    }
    function capNow() {
      var o = st.opts, here = onFloor(st.floor), fw = floorWord(st.floor), text;
      var others = [];
      ix.floors.forEach(function (fl) { if (fl !== st.floor && onFloor(fl).length) others.push(floorWord(fl)); });
      if (o.mode === 'many') {
        var n = { on: 0, warn: 0, go: 0, ok: 0 }, parts = [];
        here.forEach(function (t) { var s = o.states[t.code]; if (s) n[s] += 1; });
        STATES.forEach(function (s) { if (n[s]) parts.push(o.legend[s] + ' ' + n[s]); });
        text = fw + '。' + (here.length ? (parts.length ? parts.join('、') + '。' : '印の付いた場所はありません。') : 'この階には、示す場所がありません。');
      } else if (here.length) {
        text = fw + '。' + joinNames(here.map(function (t) { return t.name; })) + 'です。';
        if (here.some(function (t) { return t.nomap; })) text += '地図に図のない場所は、近くの位置に印を出しています。';
      } else text = fw + '。この階には、示す場所がありません。';
      if (others.length) text += (here.length ? 'ほかに、' : '') + others.join('・') + 'に' + (here.length ? 'も' : '') + '場所があります。';
      cap.textContent = text;
      return here;
    }
    function picture() {
      if (st.dead || !ix) return;
      var o = st.opts, fl = st.floor, here = capNow();
      var vb = st.zoom === 'near' ? nearBox(here) : fullBox();
      var px = box.clientWidth || st.px || 340, sc = px / vb[2], u = 1 / sc;
      st.px = px;
      var keep = doc.activeElement && box.contains(doc.activeElement) ? doc.activeElement.getAttribute('data-spot') : null;
      var names = here.map(function (t) { return t.name; });
      var label = floorWord(fl) + 'の地図。' + (names.length ? (names.length > 6 ? names.length + 'か所' : names.join('、')) + 'を示しています。' : 'この階には、示す場所がありません。');
      var svg = sv('svg', { class: 'ops-map-svg', viewBox: vb.join(' '), role: o.onPick ? 'group' : 'img', 'aria-label': label, focusable: 'false', 'data-floor': fl, 'data-zoom': st.zoom });
      var hatchC = uid + '-c', hatchT = uid + '-t', step = 6 * u;
      svg.appendChild(sv('defs', null, [
        sv('pattern', { id: hatchC, patternUnits: 'userSpaceOnUse', width: step, height: step, patternTransform: 'rotate(45)' }, [
          sv('rect', { class: 'hc-bg', x: 0, y: 0, width: step, height: step }), sv('line', { class: 'hc-ln', x1: 0, y1: 0, x2: 0, y2: step, 'stroke-width': 1.6 * u })]),
        sv('pattern', { id: hatchT, patternUnits: 'userSpaceOnUse', width: 7 * u, height: 7 * u, patternTransform: 'rotate(-45)' }, [
          sv('line', { class: 'ht-ln', x1: 0, y1: 0, x2: 0, y2: 7 * u, 'stroke-width': 2.4 * u })])
      ]));
      var g = sv('g', { class: 'ops-map-base', 'aria-hidden': o.onPick ? 'true' : null });
      // the outline of the ground floor under the other floors
      if (fl !== '1F') ix.ghost.forEach(function (gh) { if (gh && Array.isArray(gh.p)) g.appendChild(sv('path', { class: 'ghost', d: ringsToD(gh.p), 'fill-rule': 'evenodd' })); });
      (ix.shapes[fl] || []).forEach(function (f) {
        var cls = 'f k-' + f.k + (f.g ? ' grey' : '') + (typeof f.sub === 'string' && /^[a-z0-9-]+$/.test(f.sub) ? ' ' + f.sub : '');
        if (Array.isArray(f.p)) {
          var p = sv('path', { class: cls, d: ringsToD(f.p), 'fill-rule': 'evenodd' });
          if (f.k === 'closed') p.setAttribute('fill', 'url(#' + hatchC + ')');
          g.appendChild(p);
        } else g.appendChild(sv('path', { class: cls + ' ln', d: lineToD(f.l) }));
        if (Array.isArray(f.tr)) g.appendChild(sv('path', { class: 'tread' + (f.g ? ' grey' : ''), d: treadD(f.tr) }));
      });
      svg.appendChild(g);
      // the places: an outline, a pattern and a mark (never the colour alone)
      var marked = {}, over = sv('g', { class: 'ops-map-over' }), top = sv('g', { class: 'ops-map-top' });
      here.forEach(function (t) {
        var state = o.mode === 'many' ? (o.states[t.code] || '') : 'here';
        var cls = 'ops-map-t' + (state ? ' s-' + state : ' s-none');
        var grp = sv('g', { class: 'ops-map-tg', 'data-spot': t.code, 'data-state': state || 'none' });
        t.polys.forEach(function (f) {
          marked[f.i] = 1;
          grp.appendChild(sv('path', { class: cls, d: ringsToD(f.p), 'fill-rule': 'evenodd' }));
          if (state === 'here') grp.appendChild(sv('path', { class: 'ops-map-th', d: ringsToD(f.p), 'fill-rule': 'evenodd', fill: 'url(#' + hatchT + ')' }));
        });
        if (t.rect) {
          grp.appendChild(sv('rect', { class: cls + ' zone', x: t.rect[0], y: t.rect[1], width: t.rect[2], height: t.rect[3] }));
          if (state === 'here') grp.appendChild(sv('rect', { class: 'ops-map-th', x: t.rect[0], y: t.rect[1], width: t.rect[2], height: t.rect[3], fill: 'url(#' + hatchT + ')' }));
        }
        if (t.pin) grp.appendChild(sv('circle', { class: 'ops-map-pin' + (state && state !== 'here' ? ' s-' + state : ''), cx: t.pin[0], cy: t.pin[1], r: 7 * u }));
        if (o.onPick) {
          grp.setAttribute('role', 'button');
          grp.setAttribute('tabindex', '0');
          grp.setAttribute('aria-label', t.name + (state && state !== 'here' ? '（' + o.legend[state] + '）' : ''));
          grp.classList.add('pick');
          grp.addEventListener('click', function () { o.onPick(t.code); });
          grp.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); o.onPick(t.code); } });
        }
        over.appendChild(grp);
        // the mark: ここ, or the state's sign
        var cx = t.pin ? t.pin[0] : (t.bb[0] + t.bb[2]) / 2, cy = t.pin ? t.pin[1] - 20 * u : (t.bb[1] + t.bb[3]) / 2;
        if (t.polys.length === 1 && Array.isArray(t.polys[0].c)) { cx = t.polys[0].c[0]; cy = t.polys[0].c[1]; }
        if (state === 'here') {
          var bw = 40 * u, bh = 22 * u;
          top.appendChild(sv('g', { class: 'ops-map-here', 'aria-hidden': 'true' }, [
            sv('rect', { x: cx - bw / 2, y: cy - bh / 2, width: bw, height: bh, rx: 5 * u }),
            sv('text', { x: cx, y: cy, 'font-size': 13.5 * u, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, 'ここ')
          ]));
        } else if (state) {
          var up = t.polys.length === 1 && t.polys[0].lh * sc > 44 ? t.polys[0].lh * 0.2 : 0;
          t.markUp = up;
          top.appendChild(sv('g', { class: 'ops-map-mk s-' + state, 'aria-hidden': 'true' }, [
            sv('circle', { cx: cx, cy: cy - up, r: 9 * u }),
            sv('text', { x: cx, y: cy - up, 'font-size': 12 * u, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, STATE_MARK[state])
          ]));
        }
      });
      // the names of the rooms (a name too small to read is left out; a place marked ここ has its words under the picture)
      var names2 = sv('g', { class: 'ops-map-names', 'aria-hidden': 'true' });
      (ix.names[fl] || []).forEach(function (f) {
        var lines = f.n.filter(function (x) { return typeof x === 'string' && x; });
        if (!lines.length || typeof f.lw !== 'number' || typeof f.lh !== 'number') return;
        if (marked[f.i] && o.mode === 'one') return;
        var lw = f.lw, lh = f.lh, r = typeof f.lr === 'number' ? Math.abs(f.lr) % 180 : 0;
        if (r > 45 && r < 135) { lw = f.lh; lh = f.lw; } else if (r > 5 && r < 175) { lw = lh = Math.min(f.lw, f.lh); }
        var widest = 1;
        lines.forEach(function (x) { widest = Math.max(widest, textWidth(x)); });
        var fs = Math.min(lw * 0.92 / widest, lh * 0.9 / (lines.length * 1.2), 14 * u);
        var shift = 0;
        if (marked[f.i]) {
          // (a state's sign sits above the name where there is room for both, else the sign alone)
          if (lh * sc <= 44) return;
          fs = Math.min(fs, lh * 0.34 / (lines.length * 1.2));
          shift = lh * 0.2;
        }
        if (fs * sc < 6.5) return;
        var y0 = f.c[1] + shift - (lines.length - 1) * fs * 0.6;
        var t = sv('text', { class: 'nm k-' + f.k, x: f.c[0], y: y0, 'font-size': fs, 'text-anchor': 'middle', 'dominant-baseline': 'central' });
        lines.forEach(function (x, i) { t.appendChild(sv('tspan', { x: f.c[0], dy: i ? fs * 1.2 : 0 }, x)); });
        names2.appendChild(t);
      });
      // the names of the buildings (the guide's own places for them)
      (ix.areas[fl] || []).forEach(function (f) {
        var lines = f.n.filter(function (x) { return typeof x === 'string' && x; });
        if (!lines.length) return;
        var fs = 11 * u, t = sv('text', { class: 'ar', x: f.a[0], y: f.a[1], 'font-size': fs, 'text-anchor': 'middle', 'dominant-baseline': 'central',
          transform: typeof f.lr === 'number' && f.lr ? 'rotate(' + f.lr + ' ' + f.a[0] + ' ' + f.a[1] + ')' : null });
        lines.forEach(function (x, i) { t.appendChild(sv('tspan', { x: f.a[0], dy: i ? fs * 1.2 : 0 }, x)); });
        names2.appendChild(t);
      });
      svg.appendChild(over);
      svg.appendChild(names2);
      svg.appendChild(top);
      K.clear(box);
      box.appendChild(svg);
      if (keep) {
        var again = box.querySelector('[data-spot="' + keep.replace(/[^A-Za-z0-9:_-]/g, '') + '"]');
        if (again) K.focusEl(again);
      }
    }
    function all() {
      if (st.dead) return;
      node.setAttribute('data-mode', st.opts.mode);
      if (!ix) { wordsNow(); return; }
      targets = st.opts.spots.map(target);
      wordsNow();
      if (!st.floor || ix.floors.indexOf(st.floor) < 0) { st.floor = pickFloor(); st.zoom = ''; }
      if (!st.zoom || (st.zoom === 'near' && !onFloor(st.floor).length)) st.zoom = defaultZoom();
      bar.hidden = box.hidden = false;
      wait.hidden = true;
      barNow();
      legendNow();
      picture();
    }
    function keyOf(o) { return JSON.stringify([o.spots, o.mode, o.states, o.legend, !!o.onPick]); }
    function update(next) {
      if (st.dead) return;
      var o = clean(next), k = keyOf(o), spotsChanged = JSON.stringify(o.spots) !== JSON.stringify(st.opts.spots) || o.mode !== st.opts.mode;
      st.opts = o;
      if (k === st.key && !st.failed) return;
      st.key = k;
      // other places: the floor and the view start again from them
      if (spotsChanged && o.mode === 'one') { st.floor = ''; st.zoom = ''; }
      all();
    }
    function onZones() { if (!st.dead) all(); }
    function onSize() {
      if (st.dead || !ix || box.hidden) return;
      var px = box.clientWidth;
      if (px && Math.abs(px - st.px) > 1) picture();
    }
    var offZones = O.on('zones', onZones);
    if (window.ResizeObserver) { ro = new window.ResizeObserver(function () { onSize(); }); ro.observe(box); }
    else window.addEventListener('resize', onSize);

    st.key = keyOf(st.opts);
    wordsNow();
    if (host) host.appendChild(node);
    load().then(function () { if (!st.dead) all(); }, function () {
      if (st.dead) return;
      st.failed = true;
      wait.hidden = false;
      wait.textContent = '地図を表示できません。場所は、上の言葉のとおりです。';
    });
    return {
      node: node,
      update: update,
      remove: function () {
        st.dead = true;
        offZones();
        if (ro) { try { ro.disconnect(); } catch (e) { /* gone */ } } else window.removeEventListener('resize', onSize);
        if (node.parentNode) node.parentNode.removeChild(node);
      }
    };
  }

  O.map = { ready: true, draw: draw, load: load, where: where, floorWord: floorWord };
})();
