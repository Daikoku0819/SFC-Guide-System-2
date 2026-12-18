/* 文化祭ガイド Canvas: 画面とマップの制御。データは data/festival.js と data/map.js にある。 */
(function () {
  'use strict';

  var F = window.FESTIVAL;
  var M = window.MAPDATA;
  // the words of the screens and the language chosen (words.js)
  var W = window.GUIDE_WORDS;
  var doc = document;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var SVGNS = 'http://www.w3.org/2000/svg';
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!F || !M || !W) {
    // A data file did not arrive (a weak connection, most likely): say so within the page's usual margins and offer
    // to load the page again. Only the DOM helpers further down are used here; they need nothing that is set up later.
    clear(doc.body);
    doc.body.appendChild(el('div', { class: 'load-fail', role: 'alert' }, [
      el('p', { text: W ? W.say('loadFail') : 'データを読み込めませんでした。通信状況を確認して、ページを再読み込みしてください。' }),
      el('button', { type: 'button', class: 'btn primary', on: { click: function () { try { window.location.reload(); } catch (e) { /* nothing else to try */ } } } }, W ? W.say('reload') : '再読み込み')
    ]));
    return;
  }

  /* ---------------------------------------------------------------- DOM helpers */
  function setAttrs(node, attrs) {
    for (var k in attrs) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') node.setAttribute('class', v);
      else if (k === 'text') node.textContent = v;
      else if (k === 'on') { for (var ev in v) node.addEventListener(ev, v[ev]); }
      else if (k === 'data') { for (var d in v) if (v[d] != null) node.setAttribute('data-' + d, v[d]); }
      else node.setAttribute(k, v === true ? '' : v);
    }
    // In English, a text that is still Japanese (a name without English, a correction made during the festival) is
    // marked as Japanese, so that a screen reader reads it as Japanese
    if (attrs.text != null && attrs.lang === undefined && W && W.lang() === 'en' && JA_TEXT.test(attrs.text)) node.setAttribute('lang', 'ja');
    return node;
  }
  var JA_TEXT = /[\u3040-\u30ff\u3400-\u9fff\uff01-\uff60]/;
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
  // The toilet pictograms are drawn in filled shapes, not in lines: their <svg> has the class pict (see app.css).
  var FILLED_ICONS = { wc: 1, wcs: 1, wcw: 1 };
  function icon(name, cls) {
    var s = sv('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', class: (FILLED_ICONS[name] ? 'pict' + (cls ? ' ' + cls : '') : cls) || null });
    var paths = ICONS[name] || [];
    for (var i = 0; i < paths.length; i++) {
      var p = paths[i];
      s.appendChild(typeof p === 'string' ? sv('path', { d: p }) : sv(p[0], p[1]));
    }
    return s;
  }
  var ICONS = {
    pin: ['M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z', ['circle', { cx: 12, cy: 10.5, r: 2.3 }]],
    star: ['M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z'],
    // the mark of a project one has been to (回った): a bare foot from the side, stepping in. The leg leans a little
    // forward from the top; the heel is raised; the ball and the toes are down on a short ground line, which starts
    // under the arch, so that no line runs under the raised heel (one there read as a skate's blade). Three toes stand
    // up as round bumps along the front, the big one rounding down to the ground. The toes are what tell a foot from a
    // boot or a sock, so every place the mark is used shows it at 20 px (the sheet's button, the filter chips and
    // their heading, a card's mark); smaller, they merge. step is the line drawing (not yet). stepOn (回った) is the same
    // line drawing over the foot filled at half the line's colour: the line keeps the toes, the heel and the open leg
    // on show (a solid fill hid them and read as a boot), and the tint tells the state at a glance; at half, the tint
    // stands 3:1 from the paper and the line 3:1 from the tint, light and dark, on the plain pill and the ink one. The
    // fill is a path of its own, closed across the top of the leg, filled by its own attributes (fill, fill-opacity,
    // no stroke); the line over it stays open there. Neither is in FILLED_ICONS, and no rule may set a fill on
    // `svg path`: the attributes fill it.
    step: ['M6.8 4.4C6.4 7.2 5.4 9.4 4.6 11.2C3.8 13 3.4 14.8 4.4 16C5.2 17 6.6 17.1 8 17.5C9.8 18.1 10.6 19.8 12.4 19.8H20.1A2.5 2.5 0 0 0 20.3 14.8A1.7 1.7 0 0 0 17 14.4A1.6 1.6 0 0 0 13.8 14.1C12.4 13.2 11.6 12 11.6 10.4C11.6 8.4 12 6.4 12.3 4.4', 'M9 21.5H23'],
    stepOn: [['path', { d: 'M6.8 4.4C6.4 7.2 5.4 9.4 4.6 11.2C3.8 13 3.4 14.8 4.4 16C5.2 17 6.6 17.1 8 17.5C9.8 18.1 10.6 19.8 12.4 19.8H20.1A2.5 2.5 0 0 0 20.3 14.8A1.7 1.7 0 0 0 17 14.4A1.6 1.6 0 0 0 13.8 14.1C12.4 13.2 11.6 12 11.6 10.4C11.6 8.4 12 6.4 12.3 4.4Z', fill: 'currentColor', 'fill-opacity': '.5', stroke: 'none' }], 'M6.8 4.4C6.4 7.2 5.4 9.4 4.6 11.2C3.8 13 3.4 14.8 4.4 16C5.2 17 6.6 17.1 8 17.5C9.8 18.1 10.6 19.8 12.4 19.8H20.1A2.5 2.5 0 0 0 20.3 14.8A1.7 1.7 0 0 0 17 14.4A1.6 1.6 0 0 0 13.8 14.1C12.4 13.2 11.6 12 11.6 10.4C11.6 8.4 12 6.4 12.3 4.4', 'M9 21.5H23'],
    map: ['M9 4L3 6.5v13.5L9 17.5l6 2.5 6-2.5V4L15 6.5z', 'M9 4v13.5M15 6.5V20'],
    grid: [['rect', { x: 4, y: 4, width: 7, height: 7, rx: 1.5 }], ['rect', { x: 13, y: 4, width: 7, height: 7, rx: 1.5 }], ['rect', { x: 4, y: 13, width: 7, height: 7, rx: 1.5 }], ['rect', { x: 13, y: 13, width: 7, height: 7, rx: 1.5 }]],
    clock: [['circle', { cx: 12, cy: 12, r: 8.5 }], 'M12 7v5l3.5 2'],
    food: ['M7 3v7a2.5 2.5 0 0 0 5 0V3M9.5 3v18M17 3c-1.7 1.2-2.5 3.4-2.5 6 0 2 .9 3 2.5 3.4V21'],
    // the toilet pictogram, drawn for this guide: a man (head, a torso with round shoulders, two legs) and a woman
    // (head, a dress that widens, two legs) side by side; wcs is the same in plain shapes for small sizes; wcw is
    // the woman alone, for a toilet for women
    wc: [['circle', { cx: 6.8, cy: 4, r: 2.25 }], 'M4.4 8.6a1.6 1.6 0 0 1 1.6-1.6h1.6a1.6 1.6 0 0 1 1.6 1.6v5.8h-.6v7.2H7v-6.4h-.4v6.4H5v-7.2h-.6z',
      ['circle', { cx: 17.2, cy: 4, r: 2.25 }], 'M16.5 7h1.4a1.3 1.3 0 0 1 1.25.95l1.65 7.25h-7.2l1.65-7.25A1.3 1.3 0 0 1 16.5 7z', 'M15.6 15.2H17v6.4h-1.4zM17.4 15.2h1.4v6.4h-1.4z'],
    wcs: [['circle', { cx: 6.6, cy: 4.6, r: 2.9 }], ['rect', { x: 3.9, y: 8.8, width: 5.4, height: 12.6, rx: 1.4 }], ['circle', { cx: 17.4, cy: 4.6, r: 2.9 }], 'M17.4 8.8l4.2 12.6h-8.4z'],
    wcw: [['circle', { cx: 12, cy: 4, r: 2.25 }], 'M11.3 7h1.4a1.3 1.3 0 0 1 1.25.95l1.65 7.25h-7.2l1.65-7.25A1.3 1.3 0 0 1 11.3 7z', 'M10.4 15.2h1.4v6.4h-1.4zM12.2 15.2h1.4v6.4h-1.4z'],
    info: [['circle', { cx: 12, cy: 12, r: 8.5 }], 'M12 11v5.5M12 7.6v.4'],
    ticket: ['M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z', 'M14 6v12'],
    ev: [['rect', { x: 5, y: 3.5, width: 14, height: 17, rx: 1.5 }], 'M9.5 10.5L12 8l2.5 2.5M9.5 13.5L12 16l2.5-2.5'],
    acc: [['circle', { cx: 11, cy: 4.6, r: 1.7 }], 'M11 8v5.5h4.2l2.3 4.5M11 10.5h4', 'M8.6 11.2a5 5 0 1 0 6.6 6.4'],
    arrow: ['M5 12h14M13 6l6 6-6 6'],
    route: [['circle', { cx: 6, cy: 18, r: 2.2 }], ['circle', { cx: 18, cy: 6, r: 2.2 }], 'M8 17c6 0 2-10 8-10'],
    stairs: ['M4 19h4v-4h4v-4h4V7h4'],
    target: [['circle', { cx: 12, cy: 12, r: 6.5 }], 'M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4'],
    x: ['M6 6l12 12M18 6L6 18'],
    // the list's filter button (two sliders), the mark of a chosen filter chip
    filter: ['M4 7h8.5M16.5 7H20M4 17h2.5M10.5 17H20', ['circle', { cx: 14.5, cy: 7, r: 2 }], ['circle', { cx: 8.5, cy: 17, r: 2 }]],
    check: ['M5.5 12.5l4 4 9-9.5'],
    /* the ご案内 page: the signs of its sections (a megaphone for the notes, a shop, a sheet of paper), the arrows of
       its strip and pointers, the stops of the way through the food area (in, on in one direction, out, a bin), and
       the marks of the kinds of a note: a ring with a stroke (禁止), a triangle (注意), a raised hand (お願い) */
    notes: ['M4 10v4h3l7 4V6l-7 4z', 'M17.5 9.3a3.6 3.6 0 0 1 0 5.4'],
    shop: ['M5.2 4.5h13.6L20.5 9a2.75 2.75 0 0 1-5.5.4 3 3 0 0 1-6 0A2.75 2.75 0 0 1 3.5 9z', 'M5.5 12.4V20h13v-7.6', 'M10 20v-4.4h4V20'],
    doc: ['M6.5 3.5h7.5l3.5 3.5v13.5h-11z', 'M14 3.5V7h3.5M9.5 11.5h5M9.5 15h5'],
    up: ['M12 19V5M6 11l6-6 6 6'],
    down: ['M12 5v14M6 13l6 6 6-6'],
    // the button that opens or closes the home's list of the visited projects (turned over while open, app.css)
    chev: ['M6.5 9.5l5.5 5.5 5.5-5.5'],
    'in': ['M13.5 4.5H19v15h-5.5M4 12h10M10.5 8.5L14 12l-3.5 3.5'],
    oneway: ['M7 5.5l5 5 5-5M7 13l5 5 5-5'],
    out: ['M10.5 4.5H5v15h5.5M10 12h10M16.5 8.5L20 12l-3.5 3.5'],
    bin: ['M5 7h14M10 7V5h4v2M7 7l.9 13h8.2L17 7M10 11v5.5M14 11v5.5'],
    ban: [['circle', { cx: 12, cy: 12, r: 9 }], 'M5.7 5.7l12.6 12.6'],
    must: ['M12 3.4l9.2 16.2H2.8z', 'M12 9.8v4.4', ['circle', { cx: 12, cy: 16.9, r: 1.2, fill: 'currentColor', stroke: 'none' }]],
    ask: [['path', { 'stroke-width': 1.9, d: 'M7.6 12.6V7.3a1.35 1.35 0 0 1 2.7 0v3.9M10.3 11.2V4.9a1.35 1.35 0 0 1 2.7 0v6.1M13 11V5.7a1.35 1.35 0 0 1 2.7 0v5.7M15.7 11.4V8.3a1.35 1.35 0 0 1 2.7 0V15c0 3.6-2.3 6-5.7 6-2.5 0-4.1-1.2-5.5-3.3L4.6 14.2a1.45 1.45 0 0 1 2.4-1.6l.6.8' }]],
    // the marks of the groups on a card that has no image (see cardMedia)
    palette: ['M12 3.5a8.5 8.5 0 1 0 0 17c1.3 0 1.9-1 1.4-2.1-.6-1.3.3-2.6 1.7-2.6h1.9a3.6 3.6 0 0 0 3.5-3.7C20.5 7.3 16.7 3.5 12 3.5z', ['circle', { cx: 7.8, cy: 11, r: 1.3 }], ['circle', { cx: 10.4, cy: 7.4, r: 1.3 }], ['circle', { cx: 14.8, cy: 7.6, r: 1.3 }]],
    mic: ['M12 3.5a3 3 0 0 0-3 3V12a3 3 0 0 0 6 0V6.5a3 3 0 0 0-3-3z', 'M6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v3.5M9 20.5h6'],
    book: ['M4 5.6c2.6-1.3 5.3-1.2 8 .6 2.7-1.8 5.4-1.9 8-.6v13.3c-2.6-1.2-5.3-1.1-8 .7-2.7-1.8-5.4-1.9-8-.7z', 'M12 6.2v13.4'],
    people: [['circle', { cx: 9, cy: 8.3, r: 3 }], ['circle', { cx: 16.6, cy: 9.4, r: 2.4 }], 'M3.5 19.5c.6-3.4 2.7-5.3 5.5-5.3s4.9 1.9 5.5 5.3', 'M15.3 14.3c2.6-.3 4.6 1.3 5.2 4.3'],
    // the rain programme (live.js)
    umbrella: ['M3.5 12a8.5 8.5 0 0 1 17 0c-1.4-1.2-2.8-1.2-4.2 0-1.4-1.2-2.9-1.2-4.3 0-1.4-1.2-2.8-1.2-4.2 0-1.4-1.2-2.9-1.2-4.3 0z', 'M12 3.5V2.5M12 12v6.3a2 2 0 0 1-4 0']
  };

  /* ---------------------------------------------------------------- data indexes */
  // ids from the address are looked up here, so the tables inherit nothing (no `constructor`, no `toString`)
  var placeById = Object.create(null), projById = Object.create(null), projsByPlace = Object.create(null), groupById = Object.create(null);
  function own(o, k) { return o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined; }
  F.places.forEach(function (p) { placeById[p.id] = p; });
  F.groups.forEach(function (g) { groupById[g.id] = g; });
  F.projects.forEach(function (p, i) {
    p._i = i;
    projById[p.id] = p;
    (projsByPlace[p.place] = projsByPlace[p.place] || []).push(p);
    // the printed Japanese, kept before live.js puts a correction made during the festival into the project itself
    p._ja = { title: p.title, desc: p.desc, note: p.note, descNote: p.descNote };
  });

  /* ---------------------------------------------------------------- the language */
  /* The words of the screens are in words.js (say). The festival's own texts in English are overlays of the data:
     data/festival.en.js (FESTIVAL_EN, the same shape as FESTIVAL, English only) and data/map.en.js (MAP_EN, keyed by
     the Japanese of map.js). Everything the guide decides stays on the Japanese data; these only give what is shown.
     A text without English is shown in Japanese (and marked so: setAttrs). */
  var say = W.say;
  var FE = window.FESTIVAL_EN || null, ME = window.MAP_EN || null;
  function inEn() { return W.lang() === 'en'; }
  // The overlay keeps the glossary's ASCII quotes; shown, a pair of them becomes “ ”, as the body font draws a straight
  // quote slanted like a closing one at both ends (”Canvas”).
  function curly(s) { return s.indexOf('"') < 0 ? s : s.replace(/"([^"\n]+)"/g, '\u201c$1\u201d'); }
  function enAt(path) {
    var o = FE;
    for (var i = 0; o != null && i < path.length; i++) o = typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, path[i]) ? o[path[i]] : null;
    return typeof o === 'string' && o ? curly(o) : null;
  }
  // a text of the data at path (['venues', 0, 'ticket']) in the language chosen; ja: the Japanese at that place
  function ft(path, ja) { return inEn() ? enAt(path) || ja : ja; }
  // a text of a project. A field the festival staff corrected during the event is shown as corrected (in Japanese)
  function pjt(p, k) {
    var v = p ? p[k] : null;
    if (v == null || !inEn() || (p._ja && Object.prototype.hasOwnProperty.call(p._ja, k) && p._ja[k] !== v)) return v;
    return enAt(['projects', p.id, k]) || v;
  }
  // A project's title for a name said by a screen reader. In English a title the staff corrected in Japanese is not
  // put into an English name (aria-label cannot mark a part of it as Japanese, and an English voice would garble it):
  // the project's group stands for it, and the sheet shows the title, marked Japanese.
  function titleSaid(p) { var t = pjt(p, 'title'); return inEn() && JA_TEXT.test(t || '') ? null : t; }
  // the short form of a project's org for tight places (timetable cells, room names on the map)
  function orgShort(p) { return inEn() ? enAt(['projects', p.id, 'orgShort']) || pjt(p, 'org') : p.org; }
  function plt(pl, k) { return pl ? ft(['places', pl.id, k], pl[k]) : ''; }
  function grName(gr) { return gr ? ft(['groups', gr.id, 'name'], gr.name) : ''; }
  // a day: 11/14（土） or Sat 11/14; its day of the week alone: 土 or Sat
  function dowOf(d) { return d ? ft(['meta', 'days', F.meta.days.indexOf(d), 'dow'], d.dow) : ''; }
  function dayText(d) { return !d ? '' : inEn() ? dowOf(d) + ' ' + d.label : d.label + '（' + d.dow + '）'; }
  // a label of map.js: en is its name in sheets and titles, short the form drawn on the plan
  function mapName(ja, field) {
    var e = inEn() && ME && ja && Object.prototype.hasOwnProperty.call(ME, ja) ? ME[ja] : null;
    return e && e[field || 'en'] ? e[field || 'en'] : ja;
  }
  // the lines a label of map.js is drawn in: one per item where it names several things (short_lines)
  function mapLines(ja) {
    var e = inEn() && ME && ja && Object.prototype.hasOwnProperty.call(ME, ja) ? ME[ja] : null;
    return e ? (e.short_lines && e.short_lines.length ? e.short_lines.slice() : [e.short || e.en || ja]) : [ja];
  }
  // the joiners of the Japanese in English: ・ between items, （） round a remark, 他 after a list cut short
  function joinItems(list) { return list.join(inEn() ? ', ' : '・'); }
  function paren(s) { return inEn() ? ' (' + s + ')' : '（' + s + '）'; }
  function andMore() { return inEn() ? ' and more' : ' 他'; }
  // a sentence of words.js with nodes in its gaps: wordsWith('stepTo', { b: <b> }) -> [<b>, 'に到着']
  function wordsWith(key, nodes) {
    var out = [], s = say(key), re = /\{(\w+)\}/g, m, at = 0;
    while ((m = re.exec(s))) {
      if (m.index > at) out.push(s.slice(at, m.index));
      out.push(nodes[m[1]] != null ? nodes[m[1]] : m[0]);
      at = m.index + m[0].length;
    }
    if (at < s.length) out.push(s.slice(at));
    return out;
  }

  /* ---------------------------------------------------------------- live data (live.js) */
  // live.js, loaded after this file, shows what the festival staff change during the event (window.LIVE). These calls
  // are all optional: without it, or before it has data, the guide shows the printed contents.
  function liveHook(name, node, a, b) {
    var L = window.LIVE;
    if (L && typeof L[name] === 'function') {
      // a fault in the live layer must not cost the visitor the printed page: report it and go on
      try { L[name](node, a, b); } catch (e) { window.setTimeout(function () { throw e; }, 0); }
    }
    return node;
  }
  // where a project takes place now: its rain venue while the rain programme is on
  function placeIdOf(p) {
    var L = window.LIVE, id = L && typeof L.placeOf === 'function' ? L.placeOf(p) : null;
    return id && placeById[id] ? id : p.place;
  }
  // a performance that is running late or called off: { delay } or { cancelled: true }
  function liveSlot(t) { var L = window.LIVE; return L && typeof L.slot === 'function' ? L.slot(t) : null; }

  function gclass(p) {
    if (p.group === 'class') {
      if (p.type === '劇') return 'g-drama';
      if (p.type === '装飾') return 'g-deco';
    }
    return 'g-' + p.group;
  }
  /* The map paints a room in one of a few kinds a visitor tells apart at a glance (app.css, "Map colours"): every
     class project (play and decoration too) one colour, the stage venues one, the food hall one, and the projects of
     the clubs (文連), the teachers and the volunteers one more. The lists keep the six groups (gclass). */
  var MAP_KIND = { 'class': 'mk-class', stage: 'mk-stage', food: 'mk-food', bunren: 'mk-other', teacher: 'mk-other', volunteer: 'mk-other' };
  var VENUE_KIND = { venue: 'mk-stage', food: 'mk-food', deco: 'mk-class' };
  function mapKinds(place) {
    if (!place) return null;
    if (VENUE_KIND[place.kind]) return [VENUE_KIND[place.kind]];
    var seen = [];
    (projsByPlace[place.id] || []).forEach(function (p) { var c = MAP_KIND[p.group] || 'mk-other'; if (seen.indexOf(c) < 0) seen.push(c); });
    return seen.length ? seen : null;
  }
  // where a place is, in words: 南校舎 150番教室; in English the name first: Room 161, South Building
  function where(place) {
    if (!place) return '';
    var name = plt(place, 'name'), area = plt(place, 'area');
    // (in English an area that is a phrase reads on after the comma: Reception, in front of the Office Building)
    if (area && area !== name && name.indexOf(area) !== 0) return inEn() ? name + ', ' + area.replace(/^In front of /, 'in front of ') : area + ' ' + name;
    return name;
  }
  // A card's one line of place in English, where the words are about twice as long as the Japanese: the building in
  // the glossary's short form and the floor as its code (South Bldg 1F), after a short name (Room 161, South Bldg 1F),
  // before a long one (Main Bldg 2F: Glass wall in front of the Teachers' Room), so the line never loses the building.
  // The sheet keeps the place written out (where).
  var BLDG_SHORT = { 'South Building': 'South Bldg', 'Main Building': 'Main Bldg', 'Office Building': 'Office Bldg',
    'West Building': 'West Bldg', 'Classroom Building': 'Classrooms',
    // the side of the classroom building only in the sheet: on the card the room's number tells it (101-105 and
    // 201-206 Pool Side, 107-112 and 207-212 Field Side), and Room 207, Classrooms (Field) 2F did not fit
    'Classroom Building (Pool Side)': 'Classrooms', 'Classroom Building (Field Side)': 'Classrooms' };
  // A short name comes in three parts (Room 207, | Classrooms | 2F): on a narrow phone only the building is cut
  // (Room 207, Classr… 2F), as the room and its floor say the most (app.css .cw).
  function cardWhereParts(place) {
    if (!inEn() || !place) return null;
    var name = plt(place, 'name'), area = plt(place, 'area'), b = BLDG_SHORT[plt(place, 'bldg')];
    if (!b || !place.floor || !/(floor|B1F)$/.test(area) || name.length > 16 || name.indexOf(area) === 0) return null;
    return [name + ',', b, place.floor];
  }
  function cardWhere(place) {
    var parts = cardWhereParts(place);
    if (parts) return parts.join(' ');
    if (!inEn() || !place) return where(place);
    var name = plt(place, 'name'), area = plt(place, 'area'), b = BLDG_SHORT[plt(place, 'bldg')];
    if (!b || !place.floor || !/(floor|B1F)$/.test(area)) return where(place);
    var at = b + ' ' + place.floor;
    // (Office Building, 2nd floor hallway: Office Bldg 2F hallway)
    return name.indexOf(area) === 0 ? at + name.slice(area.length) : at + ': ' + name;
  }
  // the card's place line (also for live.js, when a rain venue takes the place's place); its text is cardWhere's
  function fillCardWhere(span, place) {
    var parts = cardWhereParts(place);
    clear(span);
    if (!parts) { span.removeAttribute('class'); span.textContent = cardWhere(place); return span; }
    span.className = 'cw';
    span.appendChild(el('span', { class: 'cw-n', text: parts[0] }));
    span.appendChild(el('span', { class: 'cw-b', text: ' ' + parts[1] }));
    span.appendChild(el('span', { class: 'cw-f', text: ' ' + parts[2] }));
    return span;
  }
  // the name of a floor (地下1階, 1階 or Basement level 1, 1st floor) and its short form (in English the code: B1F, 1F)
  var FLOOR_JA = { B1F: '地下1階', '1F': '1階', '2F': '2階', '3F': '3階' };
  function floorName(k) { return W.has('floor-' + k) ? say('floor-' + k) : k || ''; }
  function floorShort(k) { return inEn() ? k || '' : floorName(k); }
  function dayById(id) { for (var i = 0; i < F.meta.days.length; i++) if (F.meta.days[i].id === id) return F.meta.days[i]; return null; }
  function toMin(t) { var a = String(t).split(':'); return (+a[0]) * 60 + (+a[1]); }
  function span(t) { return t.start + (inEn() ? '-' : '〜') + t.end; }
  function nowJST() {
    var d = new Date(Date.now() + 9 * 3600 * 1000);
    return { date: d.toISOString().slice(0, 10), min: d.getUTCHours() * 60 + d.getUTCMinutes() };
  }
  function festivalToday() {
    var n = nowJST();
    for (var i = 0; i < F.meta.days.length; i++) if (F.meta.days[i].date === n.date) return { day: F.meta.days[i], min: n.min };
    return null;
  }
  function slotStatus(t, nowMin) {
    var s = toMin(t.start), e = toMin(t.end), sh = liveSlot(t);
    // a performance called off is over; one running late keeps its length
    if (sh && sh.cancelled) return 'done';
    if (sh && sh.delay > 0) { s += sh.delay; e += sh.delay; }
    if (nowMin >= e) return 'done';
    if (nowMin >= s) return 'live';
    if (s - nowMin <= 30) return 'soon';
    return 'later';
  }
  // 公演中 / まもなく beside a show's time. The element that holds the tag keeps the slot it stands for
  // (data-slot "day start end") and the status shown (data-st), so that a sheet left open follows the clock.
  function slotTag(st, style) {
    if (st === 'live') return el('span', { class: 'tag live', style: style || null, text: say('now') });
    if (st === 'soon') return el('span', { class: 'tag soon', style: style || null, text: say('soon') });
    return null;
  }
  function slotData(t, st) { return { slot: t.day + ' ' + t.start + ' ' + t.end, st: st === 'live' || st === 'soon' ? st : '' }; }
  // Only the tags whose status has changed are touched: what the visitor has scrolled to or focused stays.
  function refreshTags(root) {
    var today = festivalToday();
    $$('[data-slot]', root).forEach(function (n) {
      var a = n.getAttribute('data-slot').split(' ');
      var st = today && today.day.id === a[0] ? slotStatus({ start: a[1], end: a[2] }, today.min) : null;
      st = st === 'live' || st === 'soon' ? st : '';
      if (n.getAttribute('data-st') === st) return;
      n.setAttribute('data-st', st);
      $$('.tag.live, .tag.soon', n).forEach(function (old) { n.removeChild(old); });
      var tag = slotTag(st, n.tagName === 'DD' ? 'margin-left:8px' : null);
      if (tag) n.appendChild(tag);
    });
  }

  /* ---------------------------------------------------------------- search text */
  // Text is compared in a plain form: half width, lower case, hiragana, 應 as 応.
  function fold(s) {
    return String(s || '').normalize('NFKC').toLowerCase()
      .replace(/應/g, '応')
      .replace(/第([一二三])(?=体育館)/g, function (m, d) { return '第' + ('一二三'.indexOf(d) + 1); })
      .replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0x60); });
  }
  var SIGNS = /[・･,.、。!?！？〜~\-‐－―「」『』()（）\/／'’"”“:：;；]/g;
  // as separate words (signs become spaces), and run together (signs and spaces dropped: パイレーツクエスト finds パイレーツ・クエスト)
  function asWords(s) { return fold(s).replace(SIGNS, ' ').replace(/\s+/g, ' ').trim(); }
  function asRun(s) { return fold(s).replace(SIGNS, '').replace(/\s+/g, ''); }
  function noBar(s) { return s.replace(/ー/g, ''); }
  function tokensOf(q) { var w = asWords(q); return w ? w.split(' ') : []; }
  // every field is kept apart, so a word can never match across two fields
  function hayOf(fields) {
    var w = [], r = [];
    fields.forEach(function (f) { if (f) { w.push(asWords(f)); r.push(asRun(f)); } });
    var run = r.join('\n');
    return { w: w.join('\n'), r: run, n: noBar(run) };
  }
  // A word of the query is found as written; a longer one also across signs, and without its long-vowel
  // marks (コンピューター finds コンピュータ). Short words get no such help: かれ must not find 描かれる.
  // In English a word of Latin letters and digits is found only where a word starts: 'tea' finds Tea Ceremony, not
  // Teachers' Room or Tearful; room numbers and class codes (161, 6a) start a word too. So it is in the Japanese text
  // as well, which holds printed English (Canvas, Color): 'anvas' finds nothing. A word there starts after anything
  // that is not a Latin letter or digit (a space, a sign, a kana: 文化祭Canvas).
  var ASCII = /^[\x00-\x7f]+$/;
  var LATIN = /[a-z0-9\u00c0-\u024f]/;
  function atWordStart(w, t) {
    for (var i = w.indexOf(t); i >= 0; i = w.indexOf(t, i + 1)) if (i === 0 || !LATIN.test(w.charAt(i - 1))) return true;
    return false;
  }
  function wholeWord(w, t) {
    for (var i = w.indexOf(t); i >= 0; i = w.indexOf(t, i + 1)) {
      if ((i === 0 || /\s/.test(w.charAt(i - 1))) && (i + t.length === w.length || /\s/.test(w.charAt(i + t.length)))) return true;
    }
    return false;
  }
  function hasToken(h, t) {
    if (h.e && ASCII.test(t)) return atWordStart(h.w, t) || atWordStart(h.e.w, t);
    if (h.w.indexOf(t) >= 0) return true;
    if (t.length >= 3 && h.r.indexOf(t) >= 0) return true;
    var n = noBar(t);
    if (t.length >= 4 && n.length >= 4 && h.n.indexOf(n) >= 0) return true;
    return h.e ? hasToken(h.e, t) : false;
  }
  function hasAll(h, toks) {
    for (var i = 0; i < toks.length; i++) if (!hasToken(h, toks[i])) return false;
    return true;
  }
  // more fields for a search text: a correction made during the festival (live.js) is found too, the printed words still are
  function hayPlus(h, fields) {
    var x = hayOf(fields);
    return x.r ? { w: h.w + '\n' + x.w, r: h.r + '\n' + x.r, n: h.n + '\n' + x.n } : h;
  }
  F.projects.forEach(function (p) {
    var pl = placeById[p.place] || {};
    var extra = [];
    var m = /^([1-6])([A-F])(?:\/([A-F]))?$/.exec(p.org);
    if (m) { extra.push(m[1] + '年' + m[2] + '組', m[1] + '年生', m[1] + '年'); if (m[3]) extra.push(m[1] + '年' + m[3] + '組', m[1] + m[3]); }
    if (p.alias) extra = extra.concat(p.alias);
    p._head = hayOf([p.title, p.org].concat(extra));
    p._hay = hayOf([p.title, p.org, p.type, pl.name, pl.short, pl.area, pl.bldg, FLOOR_JA[pl.floor], p.desc, (groupById[p.group] || {}).name].concat(extra));
    // in English the English words are found too: the title, the group, its short form, the search words, the place
    var e = FE && FE.projects && FE.projects[p.id], pe = FE && FE.places && FE.places[pl.id] || {}, ge = FE && FE.groups && FE.groups[p.group] || {};
    if (e) {
      var enWords = [e.title, e.org, e.orgShort].concat(e.alias || []);
      p._headEn = hayOf(enWords);
      p._hayEn = hayOf(enWords.concat([e.type, pe.name, pe.short, pe.area, pe.bldg, e.desc, ge.name]));
    }
  });
  // what the list searches in a project: in English the English words as well as the Japanese ones (corrections too)
  function hayIn(p, head) {
    var h = head ? p._head : p._hay, x = head ? p._headEn : p._hayEn;
    return inEn() && x ? { w: h.w, r: h.r, n: h.n, e: x } : h;
  }
  var FACILITY_WORDS = [
    { key: 'wc', label: 'トイレ', words: ['トイレ', 'wc', 'お手洗い', 'おてあらい', '化粧室', 'restroom', 'toilet'] },
    { key: 'wc_acc', label: 'バリアフリートイレ', words: ['バリアフリー', '車椅子', '車いす', 'くるまいす', '多目的', 'たもくてき'] },
    { key: 'ev', label: 'エレベーター', words: ['エレベーター', 'エレベータ', 'ev', 'elevator', '昇降'] },
    { key: 'info', label: '文化祭案内所', words: ['案内所', 'あんない', 'インフォ', 'info'] },
    { key: 'ticket', label: '当日券配布ブース', words: ['当日券', 'チケット', 'ticket', '整理券'] },
    { key: 'food', label: '飲食エリア', words: ['飲食', '食事', 'ごはん', 'ご飯', 'ランチ', '昼', 'food'] }
  ];
  // places that host no project are found by name as well: the HQ, the reception, the office
  var PLACE_WORDS = [
    { place: 'bc', words: ['本部', '文化祭本部', 'bc会議室', '迷子', 'まいご', '落とし物', '落し物', 'おとしもの', '忘れ物', 'わすれもの'] },
    { place: 'uketsuke', words: ['受付', 'うけつけ'] },
    { place: 'jimu', words: ['事務室', 'じむしつ', '公衆電話', '電話', 'でんわ'] }
  ].filter(function (pw) { return placeById[pw.place] && !(projsByPlace[pw.place] || []).length; });
  // In English the English names of the facilities and places are search words too, and the English words a visitor
  // may type for them. They are kept apart (fw.en): the Japanese guide finds what it found before.
  var EN_WORDS = { wc: ['bathroom', 'washroom', 'lavatory'], ev: ['lift'],
    info: ['information', 'help desk'], ticket: ['same-day ticket'], food: ['lunch', 'drink', 'meal'],
    // (for the words a visitor puts together: accessible toilet, wheelchair bathroom)
    wc_acc: ['wheelchair', 'accessible', 'barrier-free', 'accessible toilet', 'accessible bathroom'],
    bc: ['headquarters', 'hq', 'lost', 'lost child', 'lost item', 'lost and found'], uketsuke: ['reception'], jimu: ['office', 'phone'] };
  FACILITY_WORDS.forEach(function (fw) { fw.en = [say('hit-' + fw.key, null, 'en'), say('chip-' + fw.key, null, 'en'), say('fac-' + fw.key, null, 'en')]; });
  PLACE_WORDS.forEach(function (pw) { var pe = FE && FE.places && FE.places[pw.place]; pw.en = pe ? [pe.name, pe.short].filter(Boolean) : []; });
  FACILITY_WORDS.concat(PLACE_WORDS).forEach(function (fw) {
    fw._w = fw.words.concat(fw.label ? [fw.label] : []).map(asRun);
    fw._en = [];
    fw.words.concat(fw.en, EN_WORDS[fw.key || fw.place] || []).forEach(function (w) { if (w && ASCII.test(w) && fw._en.indexOf(asWords(w)) < 0) fw._en.push(asWords(w)); });
    // the words of its names for enWordsHit; not of the chip's, which may name two things (Info desks & HQ)
    fw._enSet = Object.create(null);
    var chip = fw.key ? asWords(say('chip-' + fw.key, null, 'en')) : '';
    fw._en.forEach(function (n) { if (n !== chip) n.split(' ').forEach(function (w) { fw._enSet[sing(w)] = true; }); });
  });
  // A word of the query names a facility when it is that word, starts it (とい…) or contains it (多目的トイレ).
  function facilityHit(fw, toks) {
    var en = inEn();
    if (toks.some(function (t) {
      return fw._w.some(function (n) { return (!en || !ASCII.test(n)) && (n === t || (t.length >= 2 && n.indexOf(t) === 0) || (n.length >= 2 && t.indexOf(n) >= 0)); });
    })) return true;
    return en && (fw._en.some(function (n) { return enNameHit(n, toks); }) || enWordsHit(fw, toks));
  }
  // a final s not counted (restroom, Restrooms), except in short words (bus, gas)
  function sing(w) { return w.length > 3 ? w.replace(/s$/, '') : w; }
  // An English name (in words: 'festival information desks') against the query as a whole, so that 'of', 'in',
  // 'Creatures' or a project's own title (Information Studies Exhibit, The Lunch Break Ball) name no facility: the
  // query is the name (a final s not counted: restroom, Restrooms), or, of 3 letters or more, how the name begins,
  // short of a whole first word of a longer name ('rest', 'elev'; not 'school' for School Festival Headquarters,
  // nor 'restroom' for Restrooms with wheelchair access).
  function enNameHit(n, toks) {
    var q = toks.join(' '), rest = n.slice(q.length);
    if (sing(q) === sing(n)) return true;
    return q.length >= 3 && n.indexOf(q) === 0 && (rest === '' || rest === 's' || q.indexOf(' ') >= 0 || !/^s? /.test(rest));
  }
  // A query of two words or more also names a facility when each of its words is one of the words of the facility's
  // English names and search words, in any order: information desk, accessible restroom, wheelchair toilet, room BC.
  // One of them must say more than school, festival or room, so that a project's own title (School Festival …) names
  // no facility.
  var EN_PLAIN = { school: 1, festival: 1, room: 1, main: 1, building: 1, area: 1, same: 1, day: 1, 'with': 1, and: 1, of: 1, the: 1 };
  function enWordsHit(fw, toks) {
    if (toks.length < 2) return false;
    var said = false;
    for (var i = 0; i < toks.length; i++) {
      var w = sing(toks[i]);
      if (!fw._enSet[w]) return false;
      if (!EN_PLAIN[w]) said = true;
    }
    return said;
  }

  /* ---------------------------------------------------------------- favourites */
  var FAV_KEY = 'sfcfes35.fav';
  var favSet = Object.create(null);
  // false when the browser keeps nothing for this page (a sandboxed frame, a private mode, a full store):
  // the favourites then last for this visit only, and the info tab says so (favNote)
  var favStored = true, favRaw = null;
  try {
    favRaw = window.localStorage.getItem(FAV_KEY);
    // some browsers read but refuse to write: find out now, not at the first star
    window.localStorage.setItem(FAV_KEY + '.probe', '1');
    window.localStorage.removeItem(FAV_KEY + '.probe');
  } catch (e) { favStored = false; }
  try {
    var saved = JSON.parse(favRaw || '[]');
    if (Array.isArray(saved)) saved.forEach(function (id) { if (projById[id]) favSet[id] = true; });
  } catch (e) { /* not a list: start with none */ }
  var favListeners = [];
  function isFav(id) { return !!favSet[id]; }
  function favIds() { return F.projects.filter(function (p) { return favSet[p.id]; }).map(function (p) { return p.id; }); }
  function favNote() { return say(favStored ? 'favStored' : 'favLost'); }
  function toggleFav(id) {
    if (favSet[id]) delete favSet[id]; else favSet[id] = true;
    try { window.localStorage.setItem(FAV_KEY, JSON.stringify(favIds())); } catch (e) {
      if (favStored) { favStored = false; var note = doc.getElementById('fav-note'); if (note) note.textContent = favNote(); }
    }
    $$('.star[data-id="' + id + '"]').forEach(syncStar);
    favListeners.forEach(function (fn) { fn(id); });
  }
  // The button is named for what a press does, with the project in the name; a pressed state would contradict
  // the name 「…をお気に入りから外す」, so the filled star is a class only.
  function syncStar(btn) {
    var id = btn.getAttribute('data-id'), on = isFav(id), p = projById[id];
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-label', say(on ? 'favRemove' : 'favAdd', { t: !p ? '' : titleSaid(p) || say('projectOf', { o: pjt(p, 'org') }) }));
  }
  function starButton(p) {
    var b = el('button', { type: 'button', class: 'star', data: { id: p.id } }, icon('star'));
    syncStar(b);
    b.addEventListener('click', function (e) { e.stopPropagation(); toggleFav(p.id); });
    return b;
  }

  /* ---------------------------------------------------------------- visited (回った) */
  /* The projects the visitor has been to, marked by hand with the foot: in a project's sheet (beside the star) or on
     a card (under its star), kept as the favourites are: in this browser only, under a key of their own, apart from
     the favourites. A card shows the mark of a visited project on its square, and so does each of its slots in the
     stage timetable (a small filled-in foot under the slot's star); the home lists the visited projects under the
     favourites, and the list's filter sheet can show only the ones not yet visited, or only the visited. The map is
     not marked. Every word of the feature is in words.js, under visit-… (btn: the card's mark and the name of a slot's
     mark (the sheet's and the card's button is the foot alone); add / del: the button's name, with the project's
     title; sec, not, yes: the filter sheet's section and its two chips; noneYet, allDone, noMatch: the list when it is
     empty; head, homeNone, show, hide: the home's section, its words with none yet and its button; stored /
     notStored: the note in このガイドについて), so that it follows the language chosen. */
  function visitWord(k, vars) { return say('visit-' + k, vars); }
  var VISIT_KEY = 'sfcfes35.visited';
  var visitSet = Object.create(null);
  // as for the favourites: false when the browser keeps nothing for this page, or reads but refuses to write
  var visitStored = true, visitRaw = null;
  try {
    visitRaw = window.localStorage.getItem(VISIT_KEY);
    window.localStorage.setItem(VISIT_KEY + '.probe', '1');
    window.localStorage.removeItem(VISIT_KEY + '.probe');
  } catch (e) { visitStored = false; }
  try {
    var savedV = JSON.parse(visitRaw || '[]');
    // ids of projects this guide does not have (an older edition, a typing in the store) are left out
    if (Array.isArray(savedV)) savedV.forEach(function (id) { if (typeof id === 'string' && projById[id]) visitSet[id] = true; });
  } catch (e) { /* not a list: start with none */ }
  var visitListeners = [];
  function isVisited(id) { return !!visitSet[id]; }
  function visitedIds() { return F.projects.filter(function (p) { return visitSet[p.id]; }).map(function (p) { return p.id; }); }
  function visitNote() { return visitWord(visitStored ? 'stored' : 'notStored'); }
  // the record as another tab of this browser may have left it: read again before a change is written, so that two
  // open tabs add to one record instead of each writing its own over the other's
  function readVisits() {
    if (!visitStored) return;
    var got = null;
    try { got = JSON.parse(window.localStorage.getItem(VISIT_KEY) || '[]'); } catch (e) { return; }
    if (!Array.isArray(got)) return;
    visitSet = Object.create(null);
    got.forEach(function (id) { if (typeof id === 'string' && projById[id]) visitSet[id] = true; });
  }
  function syncVisitsShown(id) {
    $$(id ? '.visit[data-id="' + id + '"]' : '.visit').forEach(syncVisit);
    $$(id ? '.card[data-pid="' + id + '"]' : '.card[data-pid]').forEach(syncVisitMark);
    var moved = 0;
    $$(id ? '.tt-ev[data-key^="' + id + '@"]' : '.tt-ev[data-key]').forEach(function (b) { moved += syncSlotVisit(b); });
    // the foot takes room from the first line of a slot: measure again what fits
    if (moved && currentTab === 'stage') fitSlots();
  }
  function toggleVisit(id) {
    readVisits();
    if (visitSet[id]) delete visitSet[id]; else visitSet[id] = true;
    try { window.localStorage.setItem(VISIT_KEY, JSON.stringify(visitedIds())); } catch (e) {
      if (visitStored) { visitStored = false; var note = doc.getElementById('visit-note'); if (note) note.textContent = visitNote(); }
    }
    // all the marks, not only this project's: what another tab changed shows here too
    syncVisitsShown(null);
    visitListeners.forEach(function (fn) { fn(id); });
  }
  // a change made in another tab shows here at once (the event comes only from the other tabs)
  window.addEventListener('storage', function (e) {
    if (e.key !== VISIT_KEY && e.key !== null) return;
    var was = visitedIds().join(' ');
    readVisits();
    if (visitedIds().join(' ') === was) return;
    syncVisitsShown(null);
    visitListeners.forEach(function (fn) { fn(null); });
  });
  /* The button is the foot alone, a round button of the star's size beside the star and its equal (the user's
     choice); its name says what a press does, with the project's title, as the star's does (so no aria-pressed, which
     would contradict 「…から外す」). The state shows three ways: the foot drawn as a line or filled in, its colour
     (faint or ink, as the star is faint or yellow), and the name. The svg is swapped, not filled by CSS. */
  function syncVisit(btn) {
    var id = btn.getAttribute('data-id'), on = isVisited(id), p = projById[id];
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-label', visitWord(on ? 'del' : 'add', { t: !p ? '' : titleSaid(p) || say('projectOf', { o: pjt(p, 'org') }) }));
    var old = $('svg[data-on]', btn);
    if (!old || old.getAttribute('data-on') !== String(on)) {
      var s = icon(on ? 'stepOn' : 'step');
      s.setAttribute('data-on', String(on));
      if (old) btn.replaceChild(s, old); else btn.insertBefore(s, btn.firstChild);
    }
  }
  function visitButton(p) {
    var b = el('button', { type: 'button', class: 'visit', data: { id: p.id } });
    syncVisit(b);
    b.addEventListener('click', function (e) { e.stopPropagation(); toggleVisit(p.id); });
    return b;
  }
  /* A card's foot: the sheet's own foot button (visitButton: the foot alone, its name, a line or filled in), under the
     card's star and of the star's size (app.css .card > .cvisit), as the foot is beside the star in the sheet. It
     marks the project without opening its sheet. */
  function cardVisitButton(p) {
    var b = visitButton(p);
    b.classList.add('cvisit');
    return b;
  }
  // the foot and the star of a project in a sheet, side by side at the end of its first line, the star last (app.css)
  function markPair(p) { return el('span', { class: 'marks' }, [visitButton(p), starButton(p)]); }
  /* A card's mark: the filled-in foot and 回った on the corner of its square. It is the last part of the card's button,
     laid over the square by app.css. It is a picture only (aria-hidden): the card's own foot under its star tells a
     screen reader the state, in its name (cardVisitButton), so the state is not said twice. */
  function visitMark() { return el('span', { class: 'vmark', 'aria-hidden': 'true' }, [icon('stepOn', 'foot'), el('span', { text: visitWord('btn') })]); }
  // a timetable slot's mark: the foot alone at its right, under the slot's star (app.css), with 回った (Visited) for a screen reader
  // at the end of the slot's name; it gives 1 when it changed the slot
  function slotVisitMark() { return el('span', { class: 'tt-vm' }, [icon('stepOn', 'foot'), el('span', { class: 'vh', text: ' ' + visitWord('btn') })]); }
  function syncSlotVisit(b) {
    var on = isVisited(b.getAttribute('data-key').split('@')[0]), m = $('.tt-vm', b);
    if (!!m === on) return 0;
    b.classList.toggle('visited', on);
    if (on) b.appendChild(slotVisitMark()); else b.removeChild(m);
    return 1;
  }
  function syncVisitMark(card) {
    var main = $('.card-main', card), m = main && $('.vmark', main), on = isVisited(card.getAttribute('data-pid'));
    if (!main || !!m === on) return;
    if (on) main.appendChild(visitMark()); else main.removeChild(m);
  }

  /* ---------------------------------------------------------------- project card */
  /* A card's times: one line, each performance a run of its own. The end time is a span of its own, so that live.js
     can put a shifted or cancelled time in its place on the card (the sheet keeps both); data-slot ties the run to its
     slot whatever order live.js puts the runs in, data-i keeps the printed order. */
  function slotRun(t, i) {
    return el('span', { data: { slot: t.day + '_' + t.start, i: String(i) } },
      [el('b', { text: dowOf(dayById(t.day)) }), t.start + (inEn() ? '-' : '〜'), el('span', { class: 't-end', text: t.end })]);
  }
  function timesInline(p) {
    if (!p.times || !p.times.length) return null;
    return el('span', { class: 'card-times' }, p.times.map(slotRun));
  }
  function projectCard(p, opts) {
    opts = opts || {};
    var pl = placeById[placeIdOf(p)];
    var meta = [];
    // (in English the short form, as the card's line is one line high: Class 1A is 1A as in Japanese; the sheet has it whole)
    if (p.org !== p.title) meta.push(el('span', { class: 'org', text: orgShort(p) }));
    meta.push(el('span', { class: 'tag g', text: pjt(p, 'type') }));
    meta.push(slotTag(opts.status));
    var main = el('button', { type: 'button', class: 'card-main', 'aria-haspopup': 'dialog' }, [
      el('span', { class: 'card-title', text: pjt(p, 'title') }),
      el('span', { class: 'card-meta', data: opts.slot ? slotData(opts.slot, opts.status) : null }, meta),
      el('span', { class: 'card-where' }, [icon('pin'), fillCardWhere(el('span'), pl)]),
      opts.slot ? el('span', { class: 'card-times' }, slotRun(opts.slot, 0)) : timesInline(p),
      p.group === 'food' && p.desc ? el('span', { class: 'card-where', text: pjt(p, 'desc') }) : null,
      // last, so that it never counts as a line of the card (app.css lays it on the square)
      isVisited(p.id) ? visitMark() : null
    ]);
    // (opts.onOpen: the admin view's preview of the list opens its own editor instead of the project's sheet)
    main.addEventListener('click', function () { if (opts.onOpen) opts.onOpen(p.id, main); else openProject(p.id, main); });
    var media = cardMedia(p);
    media.addEventListener('click', function () { main.click(); });
    // a fourth line (a show's times, a stall's menu) leaves the title one line, so every card keeps its height (app.css)
    var four = main.children.length - (isVisited(p.id) ? 1 : 0) > 3 ? ' four' : '';
    return liveHook('card', el('div', { class: 'card ' + gclass(p) + four + (isVisited(p.id) ? ' visited' : ''), data: { pid: p.id } }, [main, starButton(p), cardVisitButton(p), media]), p, opts);
  }
  /* The square at the left of a card (it comes last in the card, so a screen reader hears the title first). It holds the
     image the festival staff add during the event (live.js puts it in); until then a placeholder in the group's colour
     shows the class, or the mark of the group. */
  var GROUP_MARK = { bunren: 'palette', stage: 'mic', teacher: 'book', volunteer: 'people', food: 'food' };
  function cardMedia(p) {
    var code = p.group === 'class' ? p.org : '';
    return el('span', { class: 'card-media' }, el('span', { class: 'ph', 'aria-hidden': 'true' },
      code ? el('span', { class: 'ph-code' + (code.length > 2 ? ' long' : ''), text: code }) : icon(GROUP_MARK[p.group] || 'grid')));
  }

  /* ---------------------------------------------------------------- sheet */
  var sheet = $('#sheet'), scrim = $('#scrim'), sheetBody = $('#sheet-body');
  var sheetOpener = null, sheetState = null;
  // on a phone held sideways the map sheet is a panel on the right (see the landscape rule in app.css)
  function sheetIsSide() { return !sheet.hidden && sheet.classList.contains('peek') && sheet.offsetTop <= 0 && sheet.offsetWidth < sheet.parentNode.clientWidth - 40; }
  function syncSheetInset() {
    var peek = !sheet.hidden && sheet.classList.contains('peek');
    // pulled up to the top it covers the map: the map keeps the view it had under the sheet at its first height
    if (peek && sheet.classList.contains('full')) return;
    if (peek && sheetIsSide()) map.setSheetInset(0, sheet.offsetWidth);
    else map.setSheetInset(peek ? sheet.offsetHeight : 0, 0);
  }
  window.addEventListener('resize', function () {
    // the map measures itself first: what the sheet leaves free depends on the new size
    if (currentTab === 'map') map.activate();
    // turned sideways the map's sheet is a panel at the side: it has one height only
    if (!sheet.hidden && sheet.classList.contains('full') && sheetIsSide()) setSheetFull(false, true);
    if (!sheet.hidden) syncSheetInset();
  });
  // While a sheet covers the page, what lies behind it is out of reach for the keyboard and for screen readers too.
  function setModal(on) {
    TABS.forEach(function (t) {
      var v = $('#v-' + t);
      if (on && t === currentTab) v.setAttribute('inert', ''); else v.removeAttribute('inert');
    });
  }
  doc.addEventListener('focusin', function (e) {
    // for browsers without `inert`
    if (scrim.hidden || sheet.hidden || sheet.contains(e.target)) return;
    var v = currentTab ? $('#v-' + currentTab) : null;
    if (v && v.contains(e.target)) { try { sheet.focus({ preventScroll: true }); } catch (err) { sheet.focus(); } }
  });
  function openSheet(cfg, opener) {
    if (sheetState && sheetState.onClose) { var prevClose = sheetState.onClose; sheetState.onClose = null; prevClose(); }
    // a sheet opened from inside the sheet keeps the control that opened the first one: focus returns there
    var from = opener || doc.activeElement;
    if (sheet.hidden || !sheetOpener || !(from && sheet.contains(from))) sheetOpener = from;
    sheetState = cfg;
    // the map's 凡例 panel would lie over what the sheet is about
    map.closeLegend();
    var st = $('#sheet-title');
    st.textContent = cfg.title;
    // a title left in Japanese in English (a correction of the festival staff) is marked so, as el() marks text
    if (W.lang() === 'en' && JA_TEXT.test(cfg.title || '')) st.setAttribute('lang', 'ja'); else st.removeAttribute('lang');
    var w = clear($('#sheet-where'));
    append(w, cfg.where || []);
    w.classList.toggle('has-star', !!$('.star', w));
    clear(sheetBody);
    append(sheetBody, cfg.body || []);
    liveHook('sheet', sheetBody, cfg);
    var peek = currentTab === 'map';
    sheet.classList.toggle('peek', peek);
    placeActs(true);
    sheet.classList.toggle('route', cfg.kind === 'route');
    sheet.style.transform = '';
    if (sheet.hidden) setSheetFull(false, true);
    sheet.hidden = false;
    scrim.hidden = peek;
    setModal(!peek || sheet.classList.contains('full'));
    sheetBody.scrollTop = 0;
    syncSheetInset();
    // the pin of the sheet's place stays on the map, however far out it is zoomed
    if (peek) map.sheetOpened();
    if (!cfg.keepFocus) { try { sheet.focus({ preventScroll: true }); } catch (e) { sheet.focus(); } }
    whenSettled(function () { if (sheetState === cfg && !sheet.hidden) nameSheet(cfg); });
  }
  // The actions of a sheet (.acts: 地図で見る, 雨天時の場所, ここへの行き方, 校舎マップで見る) stand right under its head
  // where the sheet is short: on the map, whose sheet is only as high as the map leaves under the top bar, and on a low
  // screen (a phone held sideways), where every sheet is short. There a description, a project's picture or a venue's
  // list of shows pushed them out of sight at the end; kept in sight at the sheet's foot instead, they covered most of
  // what was left to read (30 px of a place sheet at 320 x 568). Under the head they show when the sheet opens and then
  // scroll away with the rest, so the whole body can be read. Elsewhere they close the sheet, as before. They move in
  // the document, not only on screen, so that the keyboard and a screen reader meet them in the order they are seen.
  var lowScreen = window.matchMedia ? window.matchMedia('(max-height: 520px)') : null, sheetActs = null;
  function placeActs(fresh) {
    if (fresh) {
      sheetActs = null;
      for (var n = sheetBody.firstChild; n; n = n.nextSibling) {
        if (n.classList && n.classList.contains('acts')) { sheetActs = { row: n, next: n.nextSibling }; break; }
      }
    }
    if (!sheetActs || sheetActs.row.parentNode !== sheetBody) return;
    var row = sheetActs.row, first = sheet.classList.contains('peek') || !!(lowScreen && lowScreen.matches);
    var at = first ? sheetBody.firstChild : (sheetActs.next && sheetActs.next.parentNode === sheetBody ? sheetActs.next : null);
    if (at === row || (!first && !at && row === sheetBody.lastChild)) return;
    var had = row.contains(doc.activeElement) ? doc.activeElement : null;
    sheetBody.insertBefore(row, at);
    if (had) { try { had.focus({ preventScroll: true }); } catch (e) { had.focus(); } }
  }
  // a phone turned while a sheet is open: its actions move to where they belong on the new screen
  if (lowScreen) {
    var onLow = function () { if (!sheet.hidden) placeActs(false); };
    if (lowScreen.addEventListener) lowScreen.addEventListener('change', onLow); else if (lowScreen.addListener) lowScreen.addListener(onLow);
  }
  // A sheet gets a #name of its own, so the back button closes it and a link can open it again.
  // Its entry in the history also notes which entries of this page lie under it (see leaveSheetHash).
  function nameSheet(cfg) {
    var onSheet = SHEET_HASH.test(location.hash);
    if (!cfg.hash) { if (onSheet) setHash(currentTab, true); return; }
    var st = entryState(), under = st && Array.isArray(st.chain) ? st.chain.slice() : [];
    if (location.hash !== '#' + cfg.hash) {
      var replace = onSheet && !cfg.pushHash;
      if (!replace) under.push(location.hash || '#home');
      setHash(cfg.hash, replace);
      if (location.hash !== '#' + cfg.hash) return;
    }
    try { window.history.replaceState({ sheet: 1, tab: currentTab, chain: under.slice(-8) }, ''); } catch (e) { /* closing on screen then rewrites the address instead of stepping back */ }
  }
  // Hides the sheet. The address is the caller's business: see dismissSheet and leaveTo.
  function closeSheet(restoreFocus) {
    if (sheet.hidden) return;
    var closing = sheetState;
    sheet.hidden = true;
    setSheetFull(false, true);
    scrim.hidden = true;
    setModal(false);
    sheetState = null;
    map.setSheetInset(0, 0);
    // The focus goes back before the map lets go of the selection: a pin shown from afar only for this sheet (nearPins)
    // then stays for the focus instead of being hidden first, which would refuse the focus at once without a fade.
    if (restoreFocus !== false && sheetOpener && sheetOpener.focus) {
      if (doc.contains(sheetOpener)) { try { sheetOpener.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
      // a place on a floor that is not on screen any more is not in the document: the map takes the focus for it
      else if (map.owns(sheetOpener)) map.focus();
    }
    sheetOpener = null;
    map.clearSelection();
    map.sheetClosed();
    if (closing && closing.onClose) closing.onClose();
  }
  // Closing on screen: the X, the dimmed background, Escape, a drag downwards, a tap on the map.
  function dismissSheet(restoreFocus) {
    if (sheet.hidden) return;
    var back = restoreFocus !== false && sheetOpener && map.owns(sheetOpener) ? sheetOpener : null;
    closeSheet(restoreFocus);
    leaveSheetHash(currentTab);
    // #map is also the id of the map's svg: arriving at that address, the browser moves the focus to it (scroll to
    // the fragment). A room or pin that had the focus back gets it again once the address has settled.
    if (back) {
      var refocus = function () {
        if (doc.activeElement === $('#map') && doc.contains(back)) map.focusBack(back);
      };
      // (a rewritten address may be scrolled to a moment later)
      whenSettled(function () { refocus(); window.setTimeout(refocus, 60); });
    }
  }
  // The address still names a sheet that is no longer shown. When this page made the entries between it and the
  // entry of `tab`, step back to that entry, so the back button has nothing left over; otherwise rewrite the address.
  function leaveSheetHash(tab) {
    if (backWait || !SHEET_HASH.test(location.hash)) return;
    var st = entryState(), chain = st && Array.isArray(st.chain) ? st.chain : [], i = tabEntry(chain, tab);
    if (i >= 0) stepBack(chain.length - i); else setHash(tab, true);
  }
  // the last entry of `tab` in a chain; a notice in full (#news-<id>) is an entry of #news, a section of ご案内
  // (#info-<part>, which the address shows while one reads there) an entry of #info
  function tabEntry(chain, tab) {
    for (var i = chain.length - 1; i >= 0; i--) if (chain[i] === '#' + tab || ((tab === 'news' || tab === 'info') && chain[i].indexOf('#' + tab + '-') === 0)) return i;
    return -1;
  }
  // Leave whatever sheet is open and show a tab.
  function leaveTo(tab) {
    var st = SHEET_HASH.test(location.hash) ? entryState() : null;
    var chain = st && Array.isArray(st.chain) ? st.chain : [], i = tabEntry(chain, tab);
    if (!sheet.hidden) closeSheet(false);
    if (i >= 0 && !backWait) { showTab(tab); stepBack(chain.length - i); } else go(tab, true);
  }
  // A step back through the history arrives a moment later. Until then nothing else may write the address.
  var backWait = null;
  function whenSettled(fn) { if (backWait) backWait.queue.push(fn); else fn(); }
  function stepBack(n) {
    var w = { queue: [], timer: 0 };
    backWait = w;
    w.timer = window.setTimeout(function () {
      if (backWait !== w) return;
      // the step did not arrive (a frame can refuse it): put the address right by hand
      backWait = null;
      if (sheet.hidden && SHEET_HASH.test(location.hash)) setHash(currentTab, true);
      w.queue.forEach(function (fn) { fn(); });
    }, 500);
    try { window.history.go(-n); } catch (e) { /* the timer above takes over */ }
  }
  /* The X, Escape, a drag downwards, the back button and the map's tab pressed again close a sheet over the map and
     bring back the overview of 元の位置に戻す: the visitor is done with what the sheet showed. A tap on the map closes
     it too but leaves the view, which the visitor is using at that scale; so do the floor, map and filter buttons,
     which set a view of their own, and a sheet that gives way to another one or to another tab. */
  function closeToOverview(restoreFocus) {
    if (sheet.hidden) return;
    var onMap = currentTab === 'map';
    dismissSheet(restoreFocus);
    if (onMap) map.overview();
  }
  $('#sheet-close').addEventListener('click', function () { closeToOverview(); });
  scrim.addEventListener('click', function () { dismissSheet(); });
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !sheet.hidden) { e.preventDefault(); closeToOverview(); } });
  /* A sheet can be pulled up to the top of the page (under the top bar), also when what it holds is short: the rest of
     it is then empty. Pulled down from the top it goes where the hand leaves it: a quick flick downwards closes it in one
     go, a slow pull that stops near the first height settles there, one that stops further down closes it, and one that
     stops near the top springs back. What counts is the speed when the finger leaves, not the average of the pull. A tap on
     the handle brings it back from the top to its first height. For those who cannot drag, the handle is a button that does the same (a tap, Enter or the space bar).
     The project sheet (#sheet) and the filter sheet (企画を絞り込む) both work this way: pullSheet below is shared.
     Over the map a sheet at the top covers the plan, so the plan behind it is out of reach until the sheet is lower
     again. Not on a phone held sideways, where the map's sheet is a panel at the side. */
  // o.el the sheet (the class .full puts it at the top; .sizing and .sliding are its moves), o.grip its handle,
  // o.head its title row (both can be dragged), o.fullHeight() its height at the top, o.canDrag(e) false where it may
  // not be pulled (e is missing for the keyboard), o.isHidden() true while it is not shown, o.onFull(on, was) after it
  // went up or down, o.close() closes it, o.closeAt how far down from its first height a slow pull closes it, and
  // o.springBack: let go short of that, it slides back instead of jumping, and o.keepOnCancel: a pull the system takes
  // over (pointercancel: a system gesture, a call) never closes it, it settles instead.
  function pullSheet(o) {
    var pane = o.el, grip = o.grip, fullTimer = 0;
    function gripState() {
      var full = pane.classList.contains('full');
      grip.setAttribute('aria-expanded', full ? 'true' : 'false');
      grip.setAttribute('aria-label', say(full ? 'gripBack' : 'gripFull'));
    }
    function setFull(on, instant) {
      var was = pane.classList.contains('full'), from = pane.offsetHeight;
      startY = null; // whatever sets the height ends a drag (also one whose finger was never seen leaving)
      window.clearTimeout(fullTimer);
      pane.classList.remove('sizing');
      pane.style.height = ''; pane.style.maxHeight = '';
      pane.classList.toggle('full', !!on);
      gripState();
      if (o.isHidden()) return;
      if (o.onFull) o.onFull(!!on, was);
      if (instant || reduceMotion) return;
      // from the height it had to the new one, then the style sheet's own rule again
      var to = pane.offsetHeight;
      if (Math.abs(to - from) < 2) return;
      pane.style.maxHeight = 'none'; pane.style.height = from + 'px';
      void pane.offsetHeight;
      pane.classList.add('sizing');
      pane.style.height = to + 'px';
      fullTimer = window.setTimeout(function () { pane.classList.remove('sizing'); pane.style.height = ''; pane.style.maxHeight = ''; }, 260);
    }
    var startY = null, pid = null, d = 0, t0 = 0, startH = 0, baseH = 0, wasFull = false, onGrip = false, trail = [], slideTimer = 0;
    // the first height, measured while the sheet is at the top (the class off and on again before anything is drawn)
    function firstHeight() {
      var h = pane.style.height, m = pane.style.maxHeight;
      pane.style.height = ''; pane.style.maxHeight = '';
      pane.classList.remove('full');
      var b = pane.offsetHeight;
      pane.classList.add('full');
      pane.style.height = h; pane.style.maxHeight = m;
      return b;
    }
    // the speed downwards (px per ms) over the last tenth of a second before the finger left: about 0 when it stopped
    function releaseSpeed(e) {
      var now = e.timeStamp, y = e.clientY, i = trail.length - 1;
      while (i > 0 && now - trail[i - 1].t <= 100) i--;
      if (i < 0 || now - trail[i].t < 8) return 0;
      if (now - trail[trail.length - 1].t > 100) return 0;
      return (y - trail[i].y) / (now - trail[i].t);
    }
    // a tap with a finger or a pen is followed by a click where the finger was; with reduced motion the sheet has
    // already changed height by then, so the click would land on whatever is there now (a chip, the scrim): it is
    // dropped. Only that one click: it is gone after it came, at the next press, or after 0.4 s.
    function eatClick() {
      var t = 0;
      function done() { window.removeEventListener('click', eat, true); window.removeEventListener('pointerdown', done, true); window.clearTimeout(t); }
      function eat(ev) { ev.preventDefault(); ev.stopPropagation(); done(); }
      window.addEventListener('click', eat, true);
      window.addEventListener('pointerdown', done, true);
      t = window.setTimeout(done, 400);
    }
    function down(e) {
      // one finger at a time: a second one landing on the handle or the title row does not take the drag over
      if (startY != null && e.pointerId !== pid) return;
      if ((e.target.closest('button') && e.currentTarget !== grip) || !o.canDrag(e)) return;
      startY = e.clientY; pid = e.pointerId; d = 0; t0 = e.timeStamp; onGrip = e.currentTarget === grip;
      trail = [{ t: e.timeStamp, y: e.clientY }];
      window.clearTimeout(fullTimer); window.clearTimeout(slideTimer); pane.classList.remove('sizing', 'sliding');
      startH = pane.offsetHeight; wasFull = pane.classList.contains('full');
      baseH = wasFull ? firstHeight() : startH;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    }
    function move(e) {
      if (startY == null || e.pointerId !== pid) return;
      d = e.clientY - startY;
      trail.push({ t: e.timeStamp, y: e.clientY });
      if (trail.length > 24) trail.shift();
      var full = o.fullHeight();
      if (d < 0 || wasFull) {
        // upwards the sheet grows with the finger; from the top it shrinks with it, and below its smallest height it slides
        var h = Math.min(full, startH - d), low = Math.min(120, baseH);
        pane.style.maxHeight = 'none';
        pane.style.height = Math.max(low, h) + 'px';
        pane.style.transform = h < low ? 'translateY(' + (low - h) + 'px)' : '';
      } else {
        pane.style.height = ''; pane.style.maxHeight = '';
        pane.style.transform = 'translateY(' + d + 'px)';
      }
    }
    // let go while it slid below its smallest height and settling higher: it slides back up as it grows, not in one jump
    function slideBack(t) {
      pane.style.transform = t;
      void pane.offsetHeight;
      pane.classList.add('sliding');
      pane.style.transform = '';
      slideTimer = window.setTimeout(function () { pane.classList.remove('sliding'); }, 260);
    }
    function up(e) {
      if (startY == null || e.pointerId !== pid) return;
      var dt = Math.max(1, e.timeStamp - t0), speed = Math.abs(d) / dt, fast = Math.abs(d) > 24 && speed > 0.6;
      var tap = onGrip && Math.abs(d) < 6 && e.type === 'pointerup';
      var vEnd = e.type === 'pointerup' ? releaseSpeed(e) : 0, slid = pane.style.transform;
      var mayClose = !(o.keepOnCancel && e.type === 'pointercancel');
      startY = null;
      pane.style.transform = '';
      if (tap) { if (e.pointerType !== 'mouse') eatClick(); setFull(!wasFull); return; }
      if (wasFull) {
        // from the top: a flick downwards closes it; otherwise the nearest of the top, the first height and closed,
        // nudged a little the way the finger was still going
        if (d > 24 && vEnd > 0.45) { o.close(); return; }
        var top = o.fullHeight(), at = startH - d - vEnd * 120;
        if (at < baseH / 2 && mayClose) { o.close(); return; }
        var toTop = top - at < at - baseH;
        setFull(toTop);
        if (slid && !toTop && !reduceMotion) slideBack(slid);
        return;
      }
      if (d < -48 || (d < 0 && fast)) { setFull(true); return; }
      pane.style.height = ''; pane.style.maxHeight = '';
      if (mayClose && (d > o.closeAt || (d > 0 && fast))) { o.close(); return; }
      if (o.springBack && slid && !reduceMotion) slideBack(slid);
    }
    [grip, o.head].forEach(function (h) {
      h.style.touchAction = 'none';
      h.addEventListener('pointerdown', down);
      h.addEventListener('pointermove', move);
      h.addEventListener('pointerup', up);
      h.addEventListener('pointercancel', up);
    });
    // the handle as a button: the same without a drag
    grip.removeAttribute('aria-hidden');
    grip.setAttribute('role', 'button');
    grip.setAttribute('tabindex', '0');
    gripState();
    grip.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
      e.preventDefault();
      if (o.canDrag()) setFull(!pane.classList.contains('full'));
    });
    return { setFull: setFull, gripState: gripState };
  }
  var sheetPull = pullSheet({
    el: sheet, grip: $('#sheet-grip'), head: $('.sheet-head', sheet), closeAt: 90,
    fullHeight: function () { return Math.max(0, sheet.parentNode.clientHeight - (parseFloat(window.getComputedStyle(sheet).bottom) || 0) - 6); },
    canDrag: function () { return !sheetIsSide(); },
    isHidden: function () { return sheet.hidden; },
    onFull: function (on, was) { if (sheet.classList.contains('peek')) { setModal(on); if (!on && was) syncSheetInset(); } },
    close: function () { closeToOverview(); }
  });
  function setSheetFull(on, instant) { sheetPull.setFull(on, instant); }

  function timesBlock(p) {
    if (!p.times || !p.times.length) return null;
    var today = festivalToday();
    var dl = el('dl', { class: 'pj-times' });
    p.times.forEach(function (t) {
      var d = dayById(t.day);
      var st = today && today.day.id === t.day ? slotStatus(t, today.min) : null;
      dl.appendChild(el('dt', { text: dayText(d) }));
      dl.appendChild(el('dd', { data: slotData(t, st) }, [span(t), slotTag(st, 'margin-left:8px')]));
    });
    return dl;
  }
  function hoursBlock(p) {
    if (!p.hours) return null;
    var dl = el('dl', { class: 'pj-times' });
    p.hours.forEach(function (t) {
      var d = dayById(t.day);
      dl.appendChild(el('dt', { text: dayText(d) }));
      dl.appendChild(el('dd', { text: span(t) + (t.lo ? say('lo', { t: t.lo }) : '') }));
    });
    return dl;
  }
  function projectBlock(p, opts) {
    opts = opts || {};
    var kids = [];
    if (opts.heading) {
      kids.push(el('div', { class: 'pj-head' }, [
        el('div', null, [
          el('h3', { class: 'pj-title', text: pjt(p, 'title') }),
          el('div', { class: 'pj-org' }, [p.org !== p.title ? el('b', { text: pjt(p, 'org') }) : null, el('span', { class: 'tag g ' + gclass(p), text: pjt(p, 'type') })])
        ]),
        markPair(p)
      ]));
    }
    // a description or note the festival staff corrected keeps their formatting (live.js: applyEdit; p.desc and p.note
    // hold the same words without it, for the search, the lists and the cards)
    var fx = p._fmt || {};
    if (p.desc) kids.push(el('p', { class: 'pj-desc' }, fx.desc ? fmt.nodes(fx.desc) : pjt(p, 'desc')));
    else if (p.descMissing) kids.push(el('p', { class: 'pj-desc none', text: say('descMissing') }));
    if (p.desc && p.descNote) kids.push(el('p', { class: 'pj-desc none', text: pjt(p, 'descNote') }));
    var tb = timesBlock(p) || hoursBlock(p);
    if (tb) kids.push(tb);
    if (p.noTicket) kids.push(el('p', { class: 'callout', text: say('noTicket') }));
    // (data-ja: the printed note, which live.js finds again to hide it while the rain programme is on)
    if (p.rainNote) kids.push(el('p', { class: 'callout', 'data-rain': '1', text: pjt(p, 'rainNote') }));
    if (p.note) kids.push(el('p', { class: 'callout' }, fx.note ? fmt.nodes(fx.note) : pjt(p, 'note')));
    var venue = venueOf(p), vi = F.venues.indexOf(venue);
    if (venue && !p.noTicket && p.times) kids.push(el('p', { class: 'callout' }, [say('ticketA'), el('b', { text: ft(['venues', vi, 'ticket'], venue.ticket) }), say('ticketB')]));
    if (venue && venue.note) kids.push(el('p', { class: 'callout', text: ft(['venues', vi, 'note'], venue.note) }));
    return liveHook('block', el('div', { class: 'pj ' + gclass(p), data: { pid: p.id } }, kids), p, opts);
  }
  function venueOf(p) {
    if (!p.times) return null;
    for (var i = 0; i < F.venues.length; i++) if (F.venues[i].place === p.place) return F.venues[i];
    return null;
  }
  function venueName(v) { return ft(['venues', F.venues.indexOf(v), 'name'], v.name); }
  // mapId: the place to show on the map, where that is not placeId (a class project in its box in its rain venue:
  // map.placeOf); the route goes to placeId
  function actionRow(placeId, extra, mapId) {
    var kids = [], at = mapId || placeId;
    // (not where the selected shape already shows it: the faded square of 4A on the lawn, tapped while it rains, does
    // not, and the button then goes to its box in 第1体育館)
    if (map.hasPlace(at) && !(currentTab === 'map' && map.selectedPlace() === at && map.selectedHolds())) {
      kids.push(el('button', { type: 'button', class: 'btn primary', on: { click: function () { showOnMap(at); } } }, [icon('map'), say('showOnMap')]));
    }
    if (extra) kids = kids.concat(extra);
    var rb = routeButton({ place: placeId });
    if (rb) kids.push(rb);
    // .acts: on the map and on a low screen these stand right under the sheet's head (placeActs)
    return kids.length ? el('div', { class: 'btn-row acts' }, kids) : null;
  }
  function openProject(id, opener, opts) {
    var p = projById[id]; if (!p) return;
    opts = opts || {};
    var here = placeIdOf(p), pl = placeById[here];
    var extra = [];
    if (p.rain && p.rain !== here && map.hasPlace(p.rain)) {
      extra.push(el('button', { type: 'button', class: 'btn', on: { click: function () { showOnMap(p.rain); } } }, [icon('map'), say('rainPlace')]));
    }
    var others = (projsByPlace[p.place] || []).filter(function (o) { return o.id !== p.id && o.group !== 'food' && p.group !== 'food' && !(o.times && p.times); });
    var body = [projectBlock(p), actionRow(here, extra, map.placeOf(p))];
    if (others.length) {
      body.push(el('div', { class: 'sec' }, [
        el('h3', { class: 'small muted', text: say('samePlace') }),
        el('div', { class: 'cards' }, others.map(function (o) { return projectCard(o); }))
      ]));
    }
    body.push(el('p', { class: 'footnote', text: say('page', { n: p.page }) }));
    openSheet({
      kind: 'project', id: id, title: pjt(p, 'title'), keepFocus: opts.keepFocus,
      reopen: function () { openProject(id, null, { placeHash: opts.placeHash, keepFocus: true }); },
      hash: currentTab === 'map' && opts.placeHash ? 'at-' + opts.placeHash : 'p-' + id,
      where: [p.org !== p.title ? el('b', { style: 'color:var(--ink)', text: pjt(p, 'org') }) : null, el('span', { class: 'tag g ' + gclass(p), text: pjt(p, 'type') }),
        el('span', { text: where(pl) }), markPair(p)],
      body: body
    }, opener);
  }
  function openPlace(placeId, opener, opts) {
    var pl = placeById[placeId]; if (!pl) return;
    var list = projsByPlace[placeId] || [];
    if (list.length === 1 && (!pl.kind || pl.kind === 'deco')) { openProject(list[0].id, opener, { placeHash: placeId, keepFocus: opts && opts.keepFocus }); return; }
    var body = [];
    if (pl.note) body.push(el('p', { class: 'callout', text: plt(pl, 'note') }));
    if (pl.kind === 'venue') {
      var today = festivalToday();
      F.meta.days.forEach(function (d) {
        var slots = [];
        list.forEach(function (p) { (p.times || []).forEach(function (t) { if (t.day === d.id) slots.push({ p: p, t: t }); }); });
        slots.sort(function (a, b) { return toMin(a.t.start) - toMin(b.t.start); });
        if (!slots.length) return;
        body.push(el('div', { class: 'sec' }, [
          el('h3', { class: 'small muted', text: say('showsOn', { d: dayText(d) }) }),
          el('div', { class: 'cards' }, slots.map(function (s) {
            var st = today && today.day.id === d.id ? slotStatus(s.t, today.min) : null;
            return projectCard(s.p, { slot: s.t, status: st });
          }))
        ]));
      });
    } else if (pl.kind === 'food') {
      body.push(el('div', { class: 'cards' }, list.filter(function (p) { return p.group === 'food'; }).map(function (p) { return projectCard(p); })));
      var fh = el('dl', { class: 'pj-times' });
      F.food.hours.forEach(function (t) {
        var d = dayById(t.day);
        fh.appendChild(el('dt', { text: dayText(d) }));
        fh.appendChild(el('dd', { text: span(t) + say('lo', { t: t.lo }) }));
      });
      body.push(fh);
      body.push(el('p', { class: 'callout', text: say('rainFood') }));
      body.push(el('div', { class: 'btn-row' }, el('button', { type: 'button', class: 'btn', on: { click: function () { leaveTo('info'); scrollToPanel('food-notes'); } } }, [say('foodNotesBtn'), icon('arrow')])));
    } else if (list.length) {
      list.forEach(function (p) { body.push(projectBlock(p, { heading: true })); });
    }
    body.push(actionRow(placeId));
    openSheet({
      kind: 'place', id: placeId, title: plt(pl, 'name'), hash: (currentTab === 'map' && map.hasPlace(placeId) ? 'at-' : 'pl-') + placeId,
      reopen: function () { openPlace(placeId, null, { keepFocus: true }); },
      where: [el('span', { class: 'tag', text: floorName(pl.floor) }), pl.bldg && pl.name.indexOf(pl.bldg) !== 0 ? el('span', { text: plt(pl, 'bldg') }) : null],
      body: body, keepFocus: opts && opts.keepFocus
    }, opener);
  }
  // keep: false moves the focus into the sheet (the feature was opened from the keyboard)
  function openFacility(f, opener, keep) {
    var title = facilityTitle(f) || (f.k === 'facility' ? '' : facilityWord(f.k)) || (f.n ? f.n.map(function (s) { return mapName(s); }).join(' ') : say('fac-any'));
    if (f.k === 'closed' && f.n) title = say('noEntry', { n: f.n.map(function (s) { return mapName(s); }).join(' ') });
    var body = [];
    [].concat(f.d || []).forEach(function (t) { body.push(el('p', { class: 'pj-desc', text: mapName(t) })); });
    if (f.k === 'info') body.push(el('p', { class: 'pj-desc', text: say('infoDesk') }));
    // a closed area says no more than its title (〜（立入禁止）): the commissioner asked for the explanation to go
    var frb = routeButton({ feat: f.i });
    if (frb) body.push(el('div', { class: 'btn-row acts' }, frb));
    openSheet({ kind: 'facility', id: f.i, title: title, hash: hashId(f.i) ? 'f-' + f.i : null, reopen: function () { openFacility(f, null); }, where: [el('span', { class: 'tag', text: floorName(f._floor) })], body: body, keepFocus: keep !== false }, opener);
  }
  // the map first: home and the list ask it whether any favourite has a place on it
  favListeners.push(function () {
    map.syncFavs();
    renderFavs();
    if (!listState.fav) return;
    // In the お気に入り filter a star pressed off takes its own card away, and the focus with it (to the top of the page):
    // it goes on to the star of the card after it, else of the card before, else to the count of results
    var body = $('#list-body'), a = doc.activeElement, ids = null, at = -1;
    if (a && a.classList && a.classList.contains('star') && body.contains(a)) {
      ids = $$('.star', body).map(function (s) { return s.getAttribute('data-id'); });
      at = ids.indexOf(a.getAttribute('data-id'));
    }
    renderList();
    if (at < 0 || doc.contains(a)) return;
    var next = null;
    ids.slice(at + 1).concat(ids.slice(0, at).reverse()).some(function (id) { next = $('.star[data-id="' + id + '"]', body); return !!next; });
    if (!next) { next = $('#list-count'); next.setAttribute('tabindex', '-1'); }
    next.focus();
  });

  /* A project marked or unmarked while the list shows only the visited (or the not visited) ones: the list follows at
     once, behind the sheet. If the card that opened the sheet goes with it, the focus goes back, when the sheet
     closes, to the card after it (else the one before, else the count of results), not to the top of the page. */
  /* The card that opened the sheet is kept by its project (openerPid), not by its node: every render makes new cards,
     so a second press (the project back in the list) finds that card again, not one further on each time. */
  var openerPid = null, openerIds = null, openerSet = null, openerCfg = null;
  visitListeners.push(function () {
    if (!listState.seen) return;
    var body = $('#list-body'), from = sheetOpener;
    // a card's own foot pressed, or a change from another tab (no sheet open): the list is drawn again and the control
    // of a card that had the focus (its foot, star or card) keeps it; if its card went, the focus goes on to the same
    // control of the card after it, else of the card before, else to the count of results, as a star pressed in the
    // お気に入り filter does
    if (sheet.hidden) {
      var a = doc.activeElement, aCard = a && body.contains(a) && a.closest ? a.closest('.card') : null;
      var cv = aCard ? aCard.getAttribute('data-pid') : null;
      var part = !cv ? null : a.classList.contains('cvisit') ? '.cvisit' : a.classList.contains('star') ? '.star' : '.card-main';
      var cvIds = cv ? $$('.card', body).map(function (c) { return c.getAttribute('data-pid'); }) : null;
      renderList();
      if (!cv || doc.contains(a)) return;
      var at0 = cvIds.indexOf(cv), next0 = null;
      cvIds.slice(at0).concat(cvIds.slice(0, at0).reverse()).some(function (id) { next0 = $('.card[data-pid="' + id + '"] > ' + part, body); return !!next0; });
      if (!next0) { next0 = $('#list-count'); next0.setAttribute('tabindex', '-1'); }
      try { next0.focus({ preventScroll: true }); } catch (e) { next0.focus(); }
      return;
    }
    // what opened the sheet, unless it is the stand-in put there by an earlier press in this same sheet (openerSet)
    if (from !== openerSet || sheetState !== openerCfg) {
      var card = from && from.closest ? from.closest('.card') : null;
      // a card of this list: its project and the order of the list as it was then; else (the map, a place, the
      // count) the list's focus is not touched
      openerPid = card && body.contains(card) ? card.getAttribute('data-pid') : null;
      openerIds = openerPid ? $$('.card', body).map(function (c) { return c.getAttribute('data-pid'); }) : null;
    }
    renderList();
    if (!openerPid) return;
    var at = openerIds.indexOf(openerPid), next = null;
    // the opener's own card first, then the one after it, then the ones before it
    openerIds.slice(at).concat(openerIds.slice(0, at).reverse()).some(function (id) { next = $('.card[data-pid="' + id + '"] > .card-main', body); return !!next; });
    if (!next) { next = $('#list-count'); next.setAttribute('tabindex', '-1'); }
    sheetOpener = openerSet = next;
    openerCfg = sheetState;
  });

  // Is the focus on a button of the tab that is about to be hidden for the map (ホーム, 企画, ご案内)? It would be left
  // on the page itself once that tab is gone.
  function focusLeavesView() {
    var v = currentTab && currentTab !== 'map' ? $('#v-' + currentTab) : null, a = doc.activeElement;
    return !!(v && a && a !== doc.body && v.contains(a));
  }
  // ... and then it goes to the map, as after the Enter key on a place of the map. A tap leaves no ring there.
  function focusMap() {
    var m = $('#map');
    if (!m || doc.activeElement === m) return;
    try { m.focus({ preventScroll: true }); } catch (e) { m.focus(); }
  }
  // ... or, for 企画 and ステージ, to the heading of that tab, from where a keyboard or a screen reader goes on.
  function focusViewHead(tab) {
    var h = $('#' + tab + '-title'), v = $('#v-' + tab);
    if (!h || !v || v.hidden) return;
    if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
    try { h.focus({ preventScroll: true }); } catch (e) { h.focus(); }
  }
  function showOnMap(placeId) {
    // A button inside the open sheet (地図で見る, 雨天時の場所, 校舎マップで見る) goes away with the sheet it is in: the new sheet then
    // takes the focus, as the one of ここへの行き方 does, so that a keyboard user is not left on the page itself.
    // So does a button on a tab that the map replaces (ご案内's を地図で見る, ホーム's 飲食エリア). From anywhere else the
    // focus stays where it is.
    var fromSheet = !sheet.hidden && sheet.contains(doc.activeElement), fromView = focusLeavesView();
    // from another tab the sheet's entry in the history becomes the map's; on the map the new sheet takes its place
    if (currentTab !== 'map') go('map', true);
    map.whenReady(function () {
      var ok = map.showPlace(placeId);
      if (!ok) { if (fromView) focusMap(); return; }
      openPlace(placeId, null, { keepFocus: !(fromSheet || fromView) });
      map.refocusSelection();
    });
  }
  // No sheet opens for a kind of facility: the focus goes to the map, whose floor buttons say where they are.
  function showFacilityOnMap(key) {
    var fromView = focusLeavesView();
    leaveTo('map');
    map.whenReady(function () { map.setFacility(key, true); if (fromView) focusMap(); });
  }

  /* ---------------------------------------------------------------- route sheet */
  var routeStart = null;      // { place } or { floor, x, y }; kept while the page stays open
  var routeEvFirst = false;   // the lift comes first
  var routeEvChosen = false;  // the visitor has set that by hand: it stays as set
  var STEP_FREE_KINDS = { wc_acc: 1, accp: 1, ev: 1, evp: 1 };
  // the word for a kind of feature of the map (トイレ, エレベーター …), in the language chosen
  var FACILITY_KEY = { wc: 'wc', wc_acc: 'wc_acc', ev: 'ev', info: 'info', ticket: 'ticket', wcp: 'wc', accp: 'wc_acc', evp: 'ev', closed: 'closed', stairs: 'stairs' };
  function facilityWord(k) { return FACILITY_KEY[k] ? say('fac-' + FACILITY_KEY[k]) : ''; }
  // What a toilet, a lift or a desk on the map is called. A toilet that the plan marks for women or for men says so.
  function facilityTag(f) {
    var label = f && f.n ? f.n.join('') : '';
    if (!f || (f.k !== 'wc' && f.k !== 'wcp')) return '';
    return /女子|女性/.test(label) ? '女子' : /男子|男性/.test(label) ? '男子' : '';
  }
  function facilityTitle(f) {
    if (!f) return '';
    if (f.t) return mapName(f.t);
    var tag = facilityTag(f);
    return tag ? say(tag === '女子' ? 'wc-women' : 'wc-men') : facilityWord(f.k === 'closed' || f.k === 'stairs' ? '' : f.k);
  }
  function placeOption(pl) {
    var orgs = [];
    (projsByPlace[pl.id] || []).forEach(function (p) { var o = pjt(p, 'org'); if (!pl.kind && orgs.indexOf(o) < 0) orgs.push(o); });
    var nm = plt(pl, 'name'), who = orgs.length ? joinItems(orgs.slice(0, 2)) + (orgs.length > 2 ? andMore() : '') : '';
    // a name that ends in its own bracket (Lawn (Classroom Building side)) takes the groups after a comma in English,
    // not a second bracket
    if (who && inEn() && /\)$/.test(nm)) return nm + ', ' + who;
    return nm + (who ? paren(who) : '');
  }
  function defaultStart() {
    var pref = ['uketsuke', 'jimu', 'bc'];
    for (var i = 0; i < pref.length; i++) if (nav.hasPlace(pref[i])) return { place: pref[i] };
    for (var j = 0; j < F.places.length; j++) if (nav.hasPlace(F.places[j].id)) return { place: F.places[j].id };
    return null;
  }
  function canRouteTo(dest) {
    if (!nav || !dest) return false;
    return dest.place ? nav.hasPlace(dest.place) : !!(dest.feat && nav.hasFeat(dest.feat));
  }
  function routeButton(dest) {
    if (!canRouteTo(dest)) return null;
    return el('button', { type: 'button', class: 'btn', on: { click: function () { openRoute(dest); } } }, [icon('route'), say('routeHere')]);
  }
  function openRoute(dest, opts) {
    if (!canRouteTo(dest)) return;
    opts = opts || {};
    var destPlace = dest.place ? placeById[dest.place] : null;
    var destFeat = dest.feat ? map.feature(dest.feat) : null;
    var destName = destPlace ? plt(destPlace, 'name') : (facilityTitle(destFeat) || say('destination'));
    var destFloor = destPlace ? nav.placeFloor(dest.place) : (destFeat ? destFeat._floor : null);
    // the way to an accessible toilet or to a lift starts with the lift first, until the visitor says otherwise
    if (!routeEvChosen) routeEvFirst = !!(destFeat && STEP_FREE_KINDS[destFeat.k]);
    if (currentTab !== 'map') go('map', true);
    map.whenReady(function () {
      map.setMode('building');
      map.setFacility(null);
      var stepsBox = el('div', { class: 'route-out' });
      var sel = el('select', { class: 'route-from', id: 'route-from' });
      var pickBtn = el('button', { type: 'button', class: 'chip pick', 'aria-pressed': 'false' }, [icon('target'), el('span', { text: say('pickHere') })]);
      var evBtn = el('button', { type: 'button', class: 'chip evfirst', 'aria-pressed': routeEvFirst ? 'true' : 'false' }, [icon('ev'), say('evFirst')]);
      var hint = el('p', { class: 'map-hint top', role: 'status', hidden: true, text: say('pickTap') });

      function fillSelect() {
        clear(sel);
        var cur = routeStart || defaultStart();
        if (cur && !cur.place) sel.appendChild(el('option', { value: '@point', selected: true, text: say('hereOn', { f: floorName(cur.floor) }) }));
        var groups = [], byName = {};
        F.places.forEach(function (pl) {
          if (!nav.hasPlace(pl.id)) return;
          // the building and the floor: 南校舎 1階, South Building, 1F (pl.bldg decides the groups, in either language)
          var fl = nav.placeFloor(pl.id), name = inEn() ? (pl.bldg ? plt(pl, 'bldg') : say('other')) + (fl ? ', ' + fl : '') : (pl.bldg || 'その他') + ' ' + (FLOOR_JA[fl] || '');
          if (!byName[name]) { byName[name] = el('optgroup', { label: name }); groups.push(byName[name]); }
          byName[name].appendChild(el('option', { value: pl.id, selected: !!(cur && cur.place === pl.id), text: placeOption(pl) }));
        });
        append(sel, groups);
      }
      function startName(st) {
        if (!st) return say('start');
        return st.place ? plt(placeById[st.place], 'name') : say('here');
      }
      function compute(show) {
        var from = routeStart || defaultStart();
        var rt = from ? nav.route(from, dest, routeEvFirst) : null;
        clear(stepsBox);
        // with no line to show, the sheet may be taller (.noline in app.css): its message is seen at once
        sheet.classList.toggle('noline', !rt || !!rt.same);
        // the places at its two ends: their pins stay on the map at any scale (nearPins)
        map.drawRoute(rt && !rt.same ? rt : null, [from && from.place, dest.place]);
        if (destPlace) map.showPlace(dest.place, true); else if (destFeat) map.selectFeature(destFeat);
        if (!rt || rt.same) {
          stepsBox.appendChild(el('p', { class: 'callout', text: say(rt ? 'sameStart' : 'noRoute') }));
          syncSheetInset();
          // no line to show: the destination itself stays in view, on its own floor
          if (show !== false) map.showSelection();
          return;
        }
        var ol = el('ol', { class: 'route-steps' });
        rt.segs.forEach(function (sg, i) {
          var first = i === 0, last = i === rt.segs.length - 1;
          var txt = first && last ? wordsWith('stepFromTo', { a: el('b', { text: startName(from) }), b: el('b', { text: destName }) })
            : first ? wordsWith('stepFrom', { a: el('b', { text: startName(from) }) })
              : last ? wordsWith('stepTo', { b: el('b', { text: destName }) }) : [say(rt.links[i].t === 'ev' ? 'walkToEv' : 'walkToStairs')];
          var b = el('button', { type: 'button', class: 'route-step' }, [
            el('span', { class: 'fl fl-' + sg.floor, text: floorShort(sg.floor) }), el('span', { class: 'tx' }, txt), icon('arrow')
          ]);
          b.addEventListener('click', function () { map.showRouteSeg(i); });
          ol.appendChild(el('li', null, b));
          if (!last) {
            // a floor that is only passed on the same stairs or lift is named here and has no step of its own
            var lk = rt.links[i];
            // the floor it goes to has the colour of that floor, as in the steps and on the map (see app.css)
            ol.appendChild(el('li', { class: 'route-link' }, [icon(lk.t === 'ev' ? 'ev' : 'stairs'), el('span', null,
              wordsWith((lk.t === 'ev' ? 'ev' : 'stairs') + (lk.up ? 'Up' : 'Down'), { f: el('span', { class: 'fl-tag fl-' + lk.to, text: floorShort(lk.to) }) }).concat(
                lk.via && lk.via.length ? [say('passing', { f: joinItems(lk.via.map(floorShort)) })] : []))]));
          }
        });
        stepsBox.appendChild(ol);
        if (routeEvFirst && rt.stairs) stepsBox.appendChild(el('p', { class: 'callout', text: say('needStairs') }));
        else if (routeEvFirst && rt.stepCells) {
          stepsBox.appendChild(el('p', { class: 'callout', text: say('passSteps', { f: joinItems(rt.stepFloors.map(floorShort)) }) }));
        }
        syncSheetInset();
        if (show !== false) map.showRouteSeg(0);
      }
      function setPicking(on) {
        pickBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
        $('span', pickBtn).textContent = say(on ? 'pickStop' : 'pickHere');
        hint.hidden = !on;
        if (!on) { map.pick(null); return; }
        hint.textContent = say('pickTap');
        map.pick(function (hit) {
          if (hit.feat && hit.feat.pl && nav.hasPlace(hit.feat.pl)) routeStart = { place: hit.feat.pl };
          else if (nav.walkableNear(hit.floor, hit.x, hit.y)) routeStart = { floor: hit.floor, x: Math.round(hit.x), y: Math.round(hit.y) };
          else { hint.textContent = say('pickWalk'); return; }
          setPicking(false);
          fillSelect();
          compute();
        });
      }
      sel.addEventListener('change', function () {
        if (sel.value !== '@point') routeStart = { place: sel.value };
        setPicking(false);
        fillSelect();
        compute();
      });
      pickBtn.addEventListener('click', function () { setPicking(pickBtn.getAttribute('aria-pressed') !== 'true'); });
      evBtn.addEventListener('click', function () {
        routeEvFirst = !routeEvFirst;
        routeEvChosen = true;
        evBtn.setAttribute('aria-pressed', routeEvFirst ? 'true' : 'false');
        compute();
      });
      fillSelect();
      $('#map-wrap').appendChild(hint);
      openSheet({
        kind: 'route', id: dest.place || dest.feat, title: say('routeTitle', { n: destName }), keepFocus: opts.keepFocus,
        hash: dest.place ? 'to-' + dest.place : (hashId(dest.feat) ? 'tf-' + dest.feat : null), pushHash: !opts.still,
        reopen: function () { openRoute(dest, { keepFocus: true, still: true }); },
        where: [el('span', { class: 'tag', text: say('routeTag') }), destPlace && destPlace.bldg && destPlace.name.indexOf(destPlace.bldg) !== 0 ? el('span', { text: plt(destPlace, 'bldg') }) : null,
          destFloor ? el('span', { text: floorName(destFloor) }) : null],
        body: [
          el('div', { class: 'route-from-row' }, [el('label', { for: 'route-from', text: say('start') }), sel]),
          el('div', { class: 'route-opts' }, [pickBtn, evBtn]),
          stepsBox,
          el('p', { class: 'footnote', text: say('routeNote') })
        ],
        onClose: function () { map.pick(null); map.drawRoute(null); map.setRouting(false); sheet.classList.remove('noline'); if (hint.parentNode) hint.parentNode.removeChild(hint); }
      }, opts.opener);
      // from here until the sheet closes the facility buttons are away, with or without a line on the map
      map.setRouting(true);
      compute(!opts.still);
    });
  }

  /* ---------------------------------------------------------------- router */
  // #home #map #list #stage #info are the tabs. A sheet has a name of its own: #p-<project>, #pl-<place> (a place
  // over one of the lists), #at-<place> (a place on the map), #f-<map feature>, #to-<place> and #tf-<map feature>
  // (the way there). #news (the notices) and #admin (the staff's page) are views without a tab of their own.
  var TABS = ['home', 'map', 'list', 'stage', 'info', 'news', 'admin'];
  var tabListeners = [];
  // the ご案内 tab's strip of names is measured when the tab shows (see infoSpy)
  tabListeners.push(function (tab) { if (tab === 'info') infoSpy(); });
  var SHEET_HASH = /^#(p|pl|at|f|to|tf)-/;
  var currentTab = null;
  function hashId(id) { return /^[a-z0-9-]+$/.test(String(id == null ? '' : id)); }
  // what this page noted on the current entry of the history when it named a sheet
  function entryState() {
    var st = null;
    try { st = window.history.state; } catch (e) { /* ignore */ }
    return st && st.sheet === 1 ? st : null;
  }
  // the tab a sheet lies over is kept with its entry; a link from outside has none
  function sheetTab(def) {
    var st = entryState();
    return st && TABS.indexOf(st.tab) >= 0 ? st.tab : def;
  }
  function parseHash() {
    var h = (location.hash || '').replace(/^#/, ''), m;
    if (!h) return { tab: 'home' };
    if (TABS.indexOf(h) >= 0) return { tab: h };
    // one notice in full (topbar.js draws it)
    if (/^news-[a-z0-9-]+$/.test(h)) return { tab: 'news' };
    // a section of the admin view: #admin-board, … (admin.js opens it, and puts #admin back in the address)
    if (/^admin-[a-z]+$/.test(h)) return { tab: 'admin' };
    // a section of the ご案内 tab: #info-notes, #info-food, … (#panel-<part>, the section's own id, is what a link of
    // the page's index holds, should one be copied and opened)
    if ((m = /^(?:info|panel)-([a-z]+)$/.exec(h)) && INFO_PARTS.indexOf(m[1]) >= 0) return { tab: 'info', part: m[1] };
    if ((m = /^p-([a-z0-9-]+)$/.exec(h)) && projById[m[1]]) return { tab: sheetTab('list'), proj: m[1] };
    if ((m = /^pl-([a-z0-9-]+)$/.exec(h)) && placeById[m[1]]) return { tab: sheetTab(placeById[m[1]].kind === 'venue' ? 'stage' : 'list'), venue: m[1] };
    if ((m = /^at-([a-z0-9-]+)$/.exec(h)) && placeById[m[1]] && map.hasPlace(m[1])) return { tab: 'map', place: m[1] };
    if ((m = /^to-([a-z0-9-]+)$/.exec(h)) && placeById[m[1]] && canRouteTo({ place: m[1] })) return { tab: 'map', to: { place: m[1] } };
    if ((m = /^tf-([a-z0-9-]+)$/.exec(h)) && canRouteTo({ feat: m[1] })) return { tab: 'map', to: { feat: m[1] } };
    if ((m = /^f-([a-z0-9-]+)$/.exec(h)) && map.canOpen(m[1])) return { tab: 'map', feat: m[1] };
    // one of this page's own names with an id it does not have (an old or mistyped link): say so
    if (SHEET_HASH.test('#' + h)) return { tab: currentTab || 'home', unknown: true };
    // a name this page does not know (the viewer around it may use some): stay where we are
    return { tab: currentTab || 'home' };
  }
  // The page sets the hash itself when a tab or a sheet opens. Those changes are already on screen,
  // so the hashchange they cause is skipped; only the back button, links and typed addresses are routed.
  var selfHash = { n: 0, at: 0, value: '' };
  function setHash(h, replace) {
    if (location.hash === '#' + h) return;
    try {
      if (replace) location.replace('#' + h); else location.hash = '#' + h;
      if (location.hash === '#' + h) { selfHash.n++; selfHash.at = Date.now(); selfHash.value = '#' + h; }
    } catch (e) { /* the page still works without the hash */ }
  }
  // replace: a sheet has just closed and its entry in the history becomes the tab's
  function go(tab, replace) {
    whenSettled(function () { setHash(tab, !!replace && SHEET_HASH.test(location.hash)); });
    showTab(tab);
  }
  function showTab(tab) {
    if (currentTab === tab) return;
    if (!sheet.hidden) closeSheet(false);
    if (currentTab === 'stage') stageLeaving();
    currentTab = tab;
    TABS.forEach(function (t) { $('#v-' + t).hidden = t !== tab; });
    $$('.tab').forEach(function (a) {
      if (a.getAttribute('data-tab') === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (tab === 'map') map.activate();
    if (tab === 'stage') { renderStage(); if (!stageKept()) stageToNow(); }
    if (tab === 'home') renderNow();
    if (tab === 'list') syncListPad();
    tabListeners.forEach(function (fn) { fn(tab); });
  }
  $$('.tab').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (a.getAttribute('data-tab') !== currentTab) {
        // Following the link to #map, a browser drops the focus (the SVG of that name is still hidden at that moment):
        // a tab pressed from the keyboard keeps it, as the other tabs do.
        if (doc.activeElement === a) {
          window.setTimeout(function () {
            var f = doc.activeElement;
            if ((!f || f === doc.body) && !a.hidden) { try { a.focus({ preventScroll: true }); } catch (err) { a.focus(); } }
          }, 0);
        }
        return;
      }
      // the tab that is open already: no second entry for it in the history. Close the sheet, or go to the top.
      e.preventDefault();
      if (!sheet.hidden) closeToOverview(false);
      else if (currentTab !== 'map') { panelLeave(); try { $('#v-' + currentTab).scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); } catch (err) { $('#v-' + currentTab).scrollTop = 0; } }
    });
  });
  // the address as the page knows it: as the last hashchange found it, or as the page rewrote it itself (infoAddress)
  var seenHash = location.hash;
  function onHashChange() {
    seenHash = location.hash;
    if (backWait) {
      // the step back that closed a sheet has arrived; what was opened in the meantime gets its name now
      var w = backWait;
      backWait = null;
      window.clearTimeout(w.timer);
      w.queue.forEach(function (fn) { fn(); });
      if (w.queue.length) return;
    }
    if (selfHash.n > 0 && Date.now() - selfHash.at < 1500) {
      selfHash.n--;
      if (location.hash === selfHash.value) return;
    }
    selfHash.n = 0;
    route();
  }
  function route() {
    var r = parseHash();
    if (r.proj) {
      var rp = projById[r.proj], rpl = placeIdOf(rp);
      if (r.tab === 'map' && !map.hasPlace(rpl)) r.tab = 'list';
      showTab(r.tab);
      if (sheetState && sheetState.kind === 'project' && sheetState.id === r.proj && !sheet.hidden) return;
      if (r.tab === 'map') {
        map.whenReady(function () {
          map.showPlace(map.placeOf(rp));
          openProject(r.proj, null, { keepFocus: true });
          map.refocusSelection();
        });
      } else openProject(r.proj, null);
      return;
    }
    if (r.venue) {
      showTab(r.tab);
      if (!(sheetState && sheetState.kind === 'place' && sheetState.id === r.venue && !sheet.hidden)) openPlace(r.venue, null);
      return;
    }
    if (r.place) {
      showTab('map');
      if (!sheet.hidden && sheetState && sheetState.kind !== 'route' && map.selectedPlace() === r.place) return;
      map.whenReady(function () {
        if (!map.showPlace(r.place)) return;
        openPlace(r.place, null, { keepFocus: true });
        map.refocusSelection();
      });
      return;
    }
    if (r.to) {
      showTab('map');
      if (!(sheetState && sheetState.kind === 'route' && sheetState.id === (r.to.place || r.to.feat) && !sheet.hidden)) openRoute(r.to, { keepFocus: true });
      return;
    }
    if (r.feat) {
      showTab('map');
      if (!sheet.hidden && sheetState && (sheetState.kind === 'facility' || sheetState.kind === 'poi') && sheetState.id === r.feat) return;
      map.whenReady(function () { map.openFeature(r.feat); });
      return;
    }
    if (r.part) {
      if (!sheet.hidden) closeSheet(false);
      showTab('info');
      // an entry the visitor has been on already (back from the map, forward again): the page is where they left
      // it, and they are not sent to the section's heading a second time (see infoAddress)
      if (infoShown()) return;
      scrollToPanel('panel-' + r.part);
      infoMark();
      return;
    }
    // back from a sheet over the map to the map itself: as the X (see closeToOverview)
    var toOverview = !sheet.hidden && currentTab === 'map' && r.tab === 'map';
    if (!sheet.hidden) closeSheet(false);
    showTab(r.tab);
    if (toOverview) map.overview();
    if (r.unknown) { setHash(r.tab, true); notice(say('linkLost'), 'linkLost'); }
  }
  window.addEventListener('hashchange', onHashChange);
  // a short message at the foot of the page that goes away by itself
  var noticeBox = null, noticeTimer = 0;
  // key: the word of words.js it says, so that a change of language while it shows says it again in the new one
  var noticeKey = null;
  function notice(text, key) {
    if (!noticeBox) { noticeBox = el('p', { class: 'notice', role: 'status', hidden: true }); $('#views').appendChild(noticeBox); }
    noticeKey = key || null;
    noticeBox.textContent = text;
    noticeBox.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(function () { noticeBox.hidden = true; }, 5000);
  }
  // A tab can still grow a moment after the scroll has begun: web fonts for the characters it shows for the first
  // time, or the fonts themselves, arrive later, and text set in them takes more room. For a few seconds the panel
  // is put in its place again whenever fonts have come in, until the visitor scrolls or taps there.
  // Only one thing moves the page at a time. While the page loads, the fonts change the page's length (and a browser
  // follows the address itself where an element has its name: none has in ご案内, see infoSection); a glide begun
  // then was cut short and begun again, and ended a screen or more past the heading. So the landing of the address
  // the page was opened with is a jump, and so is every putting right after fonts: a correction is not a movement. It also waits until the page
  // stands still: a jump made in the middle of a glide and the rest of the glide add up, and the page ends too far.
  // The putting right belongs to the last landing only: when the app moves the page elsewhere (the next landing, the
  // open tab tapped again, the arrow to the top, a section asked for by the menu), it ends, or a font that came in
  // just before would bring the old target back a moment later. It also ends at the visitor's first tap or key
  // anywhere on the page: the menu and the tab bar are outside the view, and what they do must stay done.
  var booted = false, panelSettled = null;
  function panelLeave() { if (panelSettled) panelSettled(); }
  function scrollToPanel(id) {
    panelLeave();
    var n = openPanel(id);
    if (!n || !n.scrollIntoView) return;
    n.scrollIntoView({ block: 'start', behavior: reduceMotion || !booted ? 'auto' : 'smooth' });
    // its heading takes the focus (without a scroll of its own), so that a keyboard or a screen reader goes on from there
    var h = /^H[1-6]$/.test(n.tagName) ? n : $('h2', n);
    if (h) { if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1'); try { h.focus({ preventScroll: true }); } catch (e) { /* the focus stays where it was */ } }
    var v = n.closest ? n.closest('.view') : null, evs = ['touchstart', 'wheel', 'pointerdown', 'keydown'];
    if (!v || !doc.fonts || !doc.fonts.addEventListener) return;
    var quiet = 0;
    function put() { quiet = 0; if (v.hidden) stop(); else n.scrollIntoView({ block: 'start', behavior: 'auto' }); }
    function wait() { window.clearTimeout(quiet); quiet = window.setTimeout(put, 160); }
    function again() { if (v.hidden) stop(); else wait(); }
    function moving() { if (quiet) wait(); }
    function stop() {
      window.clearTimeout(quiet);
      quiet = 0;
      if (panelSettled === stop) panelSettled = null;
      doc.fonts.removeEventListener('loadingdone', again);
      v.removeEventListener('scroll', moving, { passive: true });
      evs.forEach(function (t) { doc.removeEventListener(t, stop, { passive: true, capture: true }); });
    }
    doc.fonts.addEventListener('loadingdone', again);
    v.addEventListener('scroll', moving, { passive: true });
    evs.forEach(function (t) { doc.addEventListener(t, stop, { passive: true, capture: true }); });
    panelSettled = stop;
    window.setTimeout(stop, 4000);
  }
  // A search box acts on its own Enter key: in a frame that may not submit forms (a sandbox without allow-forms)
  // the browser drops the submission before any submit event, so the form's submit is only a second way in.
  // The Enter that confirms a kana-kanji conversion is not a search (isComposing; 229 in Safari and older browsers).
  function onSearchKey(input, form, fn) {
    input.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229 || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();      // no submission is tried, so a sandboxed frame has nothing to refuse
      fn();
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); fn(); });
  }
  // The Back button of Android puts the keyboard away but leaves the field focused, and on a short touch screen the tab
  // bar stays hidden for as long as a field of a tab has the focus (app.css, "Typing on a short touch screen"). When the
  // visible part of the page grows back by a keyboard's height at the same width, the keyboard has gone: so does the
  // focus. A pinch (scale) and the address bar (well under 150 px) are not a keyboard. Only on a touch screen: with a
  // mouse the window itself grows (maximised, DevTools put away), and the field keeps the focus. Only the search fields.
  (function () {
    var vv = window.visualViewport;
    if (!vv || !vv.addEventListener || !window.matchMedia) return;
    var touch = window.matchMedia('(hover: none) and (pointer: coarse)');
    var w = vv.width, low = vv.height;
    vv.addEventListener('resize', function () {
      var h = vv.height, a = doc.activeElement;
      if (vv.scale && Math.abs(vv.scale - 1) > 0.01) return;
      if (Math.abs(vv.width - w) > 1) { w = vv.width; low = h; return; }
      if (h < low) { low = h; return; }
      if (h - low < 150) return;
      low = h;
      if (!touch.matches) return;
      if (a && a.tagName === 'INPUT' && (a.type === 'search' || a.type === 'text') && a.closest && a.closest('.view')) a.blur();
    });
  })();

  /* ---------------------------------------------------------------- home */
  // The theme is shown as the festival's own logo (img/canvas-logo.svg; it is in index.html so that it loads with the page).
  // The picture is hidden from screen readers and the theme's name is in a visually hidden span beside it, so the
  // heading stays plain text as it was with the text wordmark (with an alt, the heading would hold an image node of
  // its own). When the file cannot be loaded, the name is written out instead, in the text wordmark style.
  function showThemeLogo() {
    var box = $('#hero-theme'), img = $('#hero-logo'), name = $('#hero-theme-name');
    function asText() { box.classList.remove('logo-box'); box.textContent = F.meta.theme; }
    if (!img) { asText(); return; }
    if (name) name.textContent = F.meta.theme; else img.alt = F.meta.theme;
    if (img.complete && !img.naturalWidth) { asText(); return; }
    img.addEventListener('error', asText);
  }
  // drawn again in place when the language changes (relang): the parts above, not the listeners below
  var homeReady = false;
  function renderHome() {
    $('#hero-school').textContent = ft(['meta', 'school'], F.meta.school);
    $('#hero-title').textContent = ft(['meta', 'title'], F.meta.title);
    if (!homeReady) showThemeLogo();
    // On a switch of language the dates and the six buttons keep their nodes and only their words change: the
    // opening (opening.css) moves these very nodes, and new ones would start its motion again or stand out of it
    var dates = $('#hero-dates'), quick = $('#quick');
    if (homeReady) $$('i', dates).forEach(function (n, i) { n.textContent = dowOf(F.meta.days[i]); });
    else F.meta.days.forEach(function (d) {
      var parts = d.date.split('-');
      dates.appendChild(el('span', null, [parts[0] + '.' + parts[1] + '.' + parts[2], el('i', { text: dowOf(d) })]));
    });
    [
      { label: say('qMap'), ic: 'map', c: 'var(--p-cobalt)', fn: function () { var fromView = focusLeavesView(); go('map'); if (fromView) map.whenReady(focusMap); } },
      { label: say('qFind'), ic: 'grid', c: 'var(--p-viridian)', fn: function () { var fromView = focusLeavesView(); go('list'); if (fromView) focusViewHead('list'); } },
      { label: say('qStage'), ic: 'clock', c: 'var(--p-vermilion)', fn: function () { var fromView = focusLeavesView(); go('stage'); if (fromView) focusViewHead('stage'); } },
      { label: say('qFood'), ic: 'food', c: 'var(--p-orange)', fn: function () { showOnMap('gym1'); } },
      // the toilets' sign as on the map: a blue man and a red woman (mw, app.css)
      { label: say('qWc'), ic: 'wc', cls: 'mw', c: 'var(--wc)', fn: function () { showFacilityOnMap('wc'); } },
      { label: say('qInfo'), ic: 'info', c: 'var(--p-violet)', fn: function () { showFacilityOnMap('info'); } }
    ].forEach(function (q, i) {
      var b = homeReady ? quick.children[i] : null;
      if (b) { $('span', b).textContent = q.label; return; }
      b = el('button', { type: 'button', style: '--c:' + q.c }, [icon(q.ic, q.cls), el('span', { text: q.label })]);
      b.addEventListener('click', q.fn);
      quick.appendChild(b);
    });
    if (homeReady) { renderFavs(); renderSeen(); nowShown = null; renderNow(); return; }
    homeReady = true;
    onSearchKey($('#home-q'), $('#home-search'), function () {
      var q = $('#home-q').value;
      listState = { q: q, group: null, fav: false, area: null, seen: null }; $('#list-q').value = q;
      go('list'); renderList(true);
      $('#home-q').blur();
    });
    // 地図で見る beside the heading of the favourites: the map at the places that hold them (map.showFavPlaces). Shown
    // while one of them has a place on the building map (renderFavs)
    var favH = $('#home-fav .sec-title'), favRow = el('div', { class: 'sec-row' });
    favH.parentNode.insertBefore(favRow, favH);
    append(favRow, [favH, favMapButton('home-fav-map')]);
    renderFavs();
    // 回った企画 under the favourites: its heading with the count, and beside it the button that shows or hides the cards
    var seenH = $('#home-seen .sec-title'), seenRow = el('div', { class: 'sec-row' });
    seenH.parentNode.insertBefore(seenRow, seenH);
    var seenBtn = el('button', { type: 'button', class: 'link-btn seen-toggle', id: 'home-seen-toggle', 'aria-expanded': 'false', 'aria-controls': 'home-seen-list' },
      [el('span', { text: visitWord('show') }), icon('chev')]);
    seenBtn.addEventListener('click', function () { seenOpen = !seenOpen; renderSeen(); });
    append(seenRow, [seenH, seenBtn]);
    renderSeen();
    visitListeners.push(renderSeen);
    renderNow();
  }
  // The same button on home and in the list. Its name says whose places it shows; the words seen are part of it.
  function favMapButton(id) {
    return el('button', { type: 'button', class: 'link-btn', id: id, 'aria-label': say('favMapName'), 'data-wl': 'favMapName', on: { click: showFavsOnMap } }, [el('span', { 'data-w': 'showOnMap', text: say('showOnMap') }), icon('arrow')]);
  }
  function showFavsOnMap() {
    var fromView = focusLeavesView();
    leaveTo('map');
    map.whenReady(function () { map.showFavPlaces(); if (fromView) focusMap(); });
  }
  function renderFavs() {
    var ids = favIds();
    $('#home-fav-count').textContent = ids.length ? say('count', { n: ids.length }) : '';
    $('#home-fav-map').hidden = !map.hasFavs();
    var box = clear($('#home-fav-list'));
    if (!ids.length) { box.appendChild(el('p', { class: 'empty', text: say('favEmpty') })); return; }
    ids.forEach(function (id) { box.appendChild(projectCard(projById[id])); });
  }
  /* The home's 回った企画: the cards of the visited projects, the same as the favourites', shown or hidden by the button
     beside the heading (closed when the page loads; the cards are made only while it is open). It is drawn again on every change of the record (visitListeners:
     a card's or a sheet's foot, another tab). A control in it that had the focus, or the card that opened the sheet,
     is found again in the new cards by its project; if its card went, the same control of the card after it (else
     before it), else the button, else the heading. */
  var seenOpen = false;
  function renderSeen() {
    var box = $('#home-seen-list'), btn = $('#home-seen-toggle'), head = $('#home-seen-title');
    if (!box || !btn) return;
    var ids = visitedIds();
    if (!ids.length) seenOpen = false;
    var was = $$('.card', box).map(function (c) { return c.getAttribute('data-pid'); });
    var a = doc.activeElement, aCard = a && box.contains(a) && a.closest ? a.closest('.card') : null;
    var aPart = !aCard ? null : a.classList.contains('cvisit') ? '.cvisit' : a.classList.contains('star') ? '.star' : '.card-main';
    var aPid = aCard ? aCard.getAttribute('data-pid') : null, btnHad = a === btn;
    var oCard = !sheet.hidden && sheetOpener && box.contains(sheetOpener) && sheetOpener.closest ? sheetOpener.closest('.card') : null;
    var oPid = oCard ? oCard.getAttribute('data-pid') : null;
    $('#home-seen-count').textContent = ids.length ? say('count', { n: ids.length }) : '';
    clear(box);
    btn.hidden = !ids.length;
    btn.setAttribute('aria-expanded', seenOpen ? 'true' : 'false');
    btn.firstChild.textContent = visitWord(seenOpen ? 'hide' : 'show');
    if (!ids.length) { box.hidden = false; box.appendChild(el('p', { class: 'empty', text: visitWord('homeNone') })); }
    // closed, the box holds no cards at all (none hidden that a search of the page would find twice)
    else { box.hidden = !seenOpen; if (seenOpen) ids.forEach(function (id) { box.appendChild(projectCard(projById[id])); }); }
    // the control that takes the place of one that went: the same part of the card after it (else before it), else
    // the button, else the heading
    function stand(pid, part) {
      var at = pid ? was.indexOf(pid) : 0, hit = null;
      if (at < 0) at = 0;
      was.slice(at).concat(was.slice(0, at).reverse()).some(function (id) { hit = $('.card[data-pid="' + id + '"] > ' + part, box); return !!hit; });
      if (hit && !box.hidden) return hit;
      if (!btn.hidden) return btn;
      head.setAttribute('tabindex', '-1');
      return head;
    }
    if (aPid || (btnHad && btn.hidden)) {
      var to = aPid ? stand(aPid, aPart) : stand(null, '.card-main');
      try { to.focus({ preventScroll: true }); } catch (e) { to.focus(); }
    }
    if (oPid) sheetOpener = stand(oPid, '.card-main');
  }
  var nowShown = null;
  function renderNow() {
    var sec = $('#home-now'), today = festivalToday();
    if (!today) { sec.hidden = true; nowShown = null; return; }
    var rows = [];
    F.venues.forEach(function (v) {
      var slots = [];
      (projsByPlace[v.place] || []).forEach(function (p) { (p.times || []).forEach(function (t) { if (t.day === today.day.id) slots.push({ p: p, t: t }); }); });
      slots.sort(function (a, b) { return toMin(a.t.start) - toMin(b.t.start); });
      for (var i = 0; i < slots.length; i++) {
        var st = slotStatus(slots[i].t, today.min);
        if (st !== 'done') { rows.push({ s: slots[i], st: st }); break; }
      }
    });
    rows.sort(function (a, b) { return toMin(a.s.t.start) - toMin(b.s.t.start); });
    // every 30 seconds the clock asks for this panel again: rebuild it only when something in it has changed
    var sig = today.day.id + '|' + rows.map(function (r) { return r.s.p.id + '@' + r.s.t.start + r.st; }).join(',');
    if (sig === nowShown && !sec.hidden) return;
    nowShown = sig;
    $('#home-now-sub').textContent = dayText(today.day);
    var box = clear($('#home-now-list'));
    if (!rows.length) box.appendChild(el('p', { class: 'empty', text: say('stageOver') }));
    rows.forEach(function (r) { box.appendChild(projectCard(r.s.p, { slot: r.s.t, status: r.st })); });
    sec.hidden = false;
  }

  /* ---------------------------------------------------------------- list */
  var AREAS = [
    { id: 'south', label: '南校舎', test: function (b) { return b === '南校舎'; } },
    { id: 'class', label: '教室棟', test: function (b) { return b.indexOf('教室棟') === 0; } },
    { id: 'kyoyo', label: '共用棟', test: function (b) { return b === '共用棟'; } },
    { id: 'jimu', label: '事務室棟', test: function (b) { return b === '事務室棟'; } },
    { id: 'west', label: '西校舎', test: function (b) { return b === '西校舎'; } },
    { id: 'lawn', label: '芝生', test: function (b) { return b === '芝生'; } },
    { id: 'gym', label: '体育館', test: function (b) { return b.indexOf('体育館') >= 0; } }
  ];
  // seen: null, 'not' (only the projects not yet visited) or 'yes' (only the visited ones)
  var listState = { q: '', group: null, fav: false, area: null, seen: null };
  function chip(label, pressed, onClick, cls, dot) {
    var b = el('button', { type: 'button', class: 'chip ' + (cls || ''), 'aria-pressed': pressed ? 'true' : 'false' }, [dot ? el('span', { class: 'dot' }) : null, label]);
    b.addEventListener('click', onClick);
    return b;
  }
  /* The search field holds the favourites toggle (the guide's star) and the filter button; the kinds and the places are
     chips in a bottom sheet of their own (企画を絞り込む), one choice in each section, tapped again to let go. The list
     follows every tap at once. The line under the field says in short what is chosen, with the count and 条件をクリア. */
  var listChips = [];
  function kindName(gr) { return inEn() ? say('kind-' + gr.id) : gr.name.replace(/企画$|販売$/, ''); }
  function areaName(ar) { return say('area-' + ar.id); }
  function areaById(id) { for (var i = 0; i < AREAS.length; i++) if (AREAS[i].id === id) return AREAS[i]; return null; }
  function buildListChips() {
    function add(box, label, isOn, onClick, cls, dot) {
      var b = chip(label, false, function () { onClick(); renderList(true); }, cls, dot);
      // the mark of a chosen chip (app.css shows it while it is pressed); its state is aria-pressed
      b.appendChild(icon('check', 'ck'));
      listChips.push({ b: b, on: isOn });
      box.appendChild(b);
      return b;
    }
    var g = clear($('#list-groups')), a = clear($('#list-areas')), v = clear($('#list-seen'));
    listChips = [];
    F.groups.forEach(function (gr) {
      add(g, kindName(gr), function () { return listState.group === gr.id; }, function () { listState.group = listState.group === gr.id ? null : gr.id; }, 'g-' + gr.id, true);
    });
    AREAS.forEach(function (ar) {
      add(a, areaName(ar), function () { return listState.area === ar.id; }, function () { listState.area = listState.area === ar.id ? null : ar.id; });
    });
    // visited or not: one of the two, as in the other sections (tapped again to let go); the foot as a line or filled
    [['not', 'step'], ['yes', 'stepOn']].forEach(function (c) {
      var b = add(v, visitWord(c[0]), function () { return listState.seen === c[0]; }, function () { listState.seen = listState.seen === c[0] ? null : c[0]; });
      b.insertBefore(icon(c[1], 'foot'), b.firstChild);
    });
  }
  function syncListChips(n) {
    listChips.forEach(function (c) { c.b.setAttribute('aria-pressed', c.on() ? 'true' : 'false'); });
    var fav = $('#list-fav'), fb = $('#list-filter'), k = (listState.group ? 1 : 0) + (listState.area ? 1 : 0) + (listState.seen ? 1 : 0);
    if (fav) { fav.setAttribute('aria-pressed', listState.fav ? 'true' : 'false'); fav.classList.toggle('on', listState.fav); }
    if (fb) {
      // its name: 絞り込み, and how many are on (in words; the badge shows the number)
      $('.fb-n', fb).textContent = k ? say('filterOn', { n: k }) : '';
      var badge = $('.badge', fb);
      badge.textContent = k ? String(k) : '';
      badge.hidden = !k;
      fb.classList.toggle('on', !!k);
    }
    // what is chosen, in short, before the count: お気に入り・クラス・教室棟
    var said = [];
    if (listState.fav) said.push(say('favs'));
    if (listState.group && groupById[listState.group]) said.push(kindName(groupById[listState.group]));
    if (listState.area && areaById(listState.area)) said.push(areaName(areaById(listState.area)));
    if (listState.seen) said.push(visitWord(listState.seen));
    var sum = $('#list-filters');
    sum.textContent = inEn() ? said.join(' · ') : said.join('・');
    sum.hidden = !said.length;
    var show = $('#list-fshow');
    if (show && n != null) show.textContent = say(n === 1 ? 'showOne' : 'showN', { n: n });
    // the sheet's 条件をクリア has something to clear only while a kind, a place or 回ったかどうか is chosen
    var fc = $('.fs-clear');
    if (fc) fc.setAttribute('aria-disabled', k ? 'false' : 'true');
    // the list's count (#list-count) is behind the inert page while the sheet is open: the sheet says it itself
    var said2 = $('#list-fs-count');
    if (said2 && n != null) said2.textContent = fs.open ? (said.length ? joinItems(said) + (inEn() ? ': ' : ' ') : '') + say(n === 1 ? 'projectsOne' : 'projectsN', { n: n }) : '';
  }

  /* ---------------------------------------------------------------- the filter sheet */
  // A dialog at the foot of the screen over the list, in a layer of its own on the page (as the menu is): what lies
  // behind it is inert while it is open. It has an entry of its own in the history (same address), so the back button
  // closes it; closed on screen, the entry is taken back. The focus stays inside, and goes back to the filter button.
  // Like the project sheet it can be pulled up to the top (under the top bar) by its handle or its title row and down
  // again, or closed with a pull down (pullSheet); the chips then scroll inside it and 「N件を表示」 stays at its foot.
  var fs = { layer: null, sheet: null, open: false, pushed: false, expectPop: 0, timer: 0, pull: null };
  function buildFilterSheet() {
    // data-w…: words.js puts these words in again when the language changes (W.apply)
    var close = el('button', { type: 'button', class: 'fs-close', 'aria-label': say('close'), 'data-wl': 'close' }, icon('x'));
    var clr = el('button', { type: 'button', class: 'link-btn fs-clear', 'data-w': 'reset', text: say('reset') });
    var show = el('button', { type: 'button', class: 'btn primary fs-show', id: 'list-fshow' });
    close.addEventListener('click', function () { closeFilters(); });
    show.addEventListener('click', function () { closeFilters(); });
    clr.addEventListener('click', function () {
      if (clr.getAttribute('aria-disabled') === 'true') return;
      listState.group = null; listState.area = null; listState.seen = null; renderList(true);
    });
    function section(id, ic, key, boxId) {
      return el('section', { class: 'fs-sec', 'aria-labelledby': id }, [
        el('h3', { id: id }, [icon(ic), el('span', { 'data-w': key, text: say(key) })]),
        el('div', { class: 'fs-chips', id: boxId, role: 'group', 'aria-labelledby': id })
      ]);
    }
    fs.sheet = el('div', { class: 'fsheet', id: 'list-fsheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'list-fs-title', tabindex: '-1' }, [
      el('div', { class: 'fs-grip', id: 'list-fs-grip', 'aria-hidden': 'true' }),
      el('div', { class: 'fs-head' }, [el('h2', { id: 'list-fs-title', 'data-w': 'filterTitle', text: say('filterTitle') }), clr, close]),
      el('div', { class: 'fs-body' }, [
        section('list-fs-kinds', 'grid', 'kind', 'list-groups'),
        section('list-fs-areas', 'pin', 'place', 'list-areas'),
        section('list-fs-seen', 'step', 'visit-sec', 'list-seen')
      ]),
      el('div', { class: 'fs-foot' }, [show, el('span', { class: 'vh', role: 'status', id: 'list-fs-count' })])
    ]);
    var scr = el('div', { class: 'fs-scrim' });
    scr.addEventListener('click', function () { closeFilters(); });
    fs.layer = el('div', { class: 'fs-layer', hidden: true }, [scr, fs.sheet]);
    doc.body.appendChild(fs.layer);
    if (window.PointerEvent) {
      fs.pull = pullSheet({
        el: fs.sheet, grip: $('.fs-grip', fs.sheet), head: $('.fs-head', fs.sheet), closeAt: 80, springBack: true, keepOnCancel: true,
        // as high as the page under the top bar but 6 px, as the project sheet
        fullHeight: function () { var bar = $('#topbar'); return Math.max(0, fs.layer.clientHeight - (bar ? bar.offsetHeight : 0) - 6); },
        canDrag: function (e) { return fs.open && !(e && e.button != null && e.button !== 0); },
        isHidden: function () { return !fs.open; },
        close: function () { closeFilters(); }
      });
    }
    fs.sheet.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeFilters(); return; }
      if (e.key !== 'Tab') return;
      var f = $$('button:not([disabled]), [role="button"][tabindex="0"]', fs.sheet).filter(function (n) { return n.getClientRects().length > 0; });
      if (!f.length) return;
      var i = f.indexOf(doc.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    });
  }
  function openFilters() {
    if (fs.open) return;
    fs.open = true;
    fs.layer.hidden = false;
    $('#app').setAttribute('inert', '');
    $('#list-filter').setAttribute('aria-expanded', 'true');
    try { window.history.pushState({ listFilter: 1 }, ''); fs.pushed = true; } catch (e) { fs.pushed = false; }
    // it opens at its first height, whatever height it was left at
    if (fs.pull) fs.pull.setFull(false, true);
    $('.fs-body', fs.sheet).scrollTop = 0;
    try { fs.sheet.focus({ preventScroll: true }); } catch (e) { fs.sheet.focus(); }
  }
  // fromHistory: the back button (or another move through the history) closed it, so there is no entry to take back
  function closeFilters(fromHistory) {
    if (!fs.open) return;
    fs.open = false;
    fs.layer.hidden = true;
    if (fs.pull) fs.pull.setFull(false, true);
    fs.sheet.classList.remove('sliding');
    fs.sheet.style.transform = '';
    $('#list-fs-count').textContent = '';
    $('#app').removeAttribute('inert');
    var fb = $('#list-filter');
    fb.setAttribute('aria-expanded', 'false');
    if (currentTab === 'list') { try { fb.focus({ preventScroll: true }); } catch (e) { fb.focus(); } }
    if (fromHistory || !fs.pushed) { fs.pushed = false; return; }
    fs.pushed = false;
    fs.expectPop++;
    window.clearTimeout(fs.timer);
    // a frame may refuse the step back: then nothing is waited for after a moment
    fs.timer = window.setTimeout(function () { fs.expectPop = 0; }, 600);
    try { window.history.back(); } catch (e) { fs.expectPop = 0; }
  }
  window.addEventListener('popstate', function (e) {
    if (fs.expectPop > 0) { fs.expectPop--; return; }
    if (fs.open) { closeFilters(true); return; }
    // the sheet's own entry, left behind when a typed address or a link closed the sheet: step over it, so the
    // back button does not seem to do nothing
    if (e.state && e.state.listFilter) { try { window.history.back(); } catch (err) { /* refused: it stays */ } }
  });
  // a link or a typed address closes it too
  window.addEventListener('hashchange', function () { if (fs.open) closeFilters(true); });
  // for browsers without inert: the focus may not leave the open sheet
  doc.addEventListener('focusin', function (e) {
    if (fs.open && !fs.sheet.contains(e.target)) { try { fs.sheet.focus({ preventScroll: true }); } catch (err) { fs.sheet.focus(); } }
  });
  function filterProjects(toks) {
    var area = null;
    AREAS.forEach(function (a) { if (a.id === listState.area) area = a; });
    var out = F.projects.filter(function (p) {
      if (listState.group && p.group !== listState.group) return false;
      if (listState.fav && !isFav(p.id)) return false;
      if (listState.seen && isVisited(p.id) !== (listState.seen === 'yes')) return false;
      if (area && !area.test((placeById[p.place] || {}).bldg || '')) return false;
      if (toks.length && !hasAll(hayIn(p), toks)) return false;
      return true;
    });
    if (toks.length) {
      // a hit in the title, the group name or the class comes before a hit in the description; in English a title
      // that has the words whole (Tea Ceremony for 'tea') before one where they only begin a word (Tearful)
      var rank = function (p) {
        var h = hayIn(p, true);
        if (!hasAll(h, toks)) return 2;
        return h.e && !toks.every(function (t) { return !ASCII.test(t) || wholeWord(h.e.w, t); }) ? 1 : 0;
      };
      out.forEach(function (p) { p._rank = rank(p); });
      out.sort(function (a, b) { return a._rank - b._rank || a._i - b._i; });
    }
    return out;
  }
  // toTop: the set of results changed because of what the visitor typed or chose, so show it from its start
  function renderList(toTop) {
    var toks = tokensOf(listState.q);
    $('#list-clear').hidden = !listState.q;
    var res = filterProjects(toks);
    syncListChips(res.length);
    var active = !!(listState.q || listState.group || listState.fav || listState.area || listState.seen);
    $('#list-count').textContent = active ? say('ofAll', { n: res.length, m: F.projects.length }) : say(res.length === 1 ? 'projectsOne' : 'projectsN', { n: res.length });
    var reset = $('#list-reset');
    if (!active && doc.activeElement === reset) {
      // the button is about to go: with a keyboard, focus moves on to the filter button; after a tap it is just dropped
      // (never into the text field, which would bring up the on-screen keyboard)
      var byKey = false;
      try { byKey = reset.matches(':focus-visible'); } catch (e) { /* older browsers */ }
      if (byKey) $('#list-filter').focus(); else reset.blur();
    }
    reset.hidden = !active;
    var fbox = clear($('#list-facility'));
    if (toks.length) {
      FACILITY_WORDS.forEach(function (fw) {
        if (facilityHit(fw, toks) && map.hasFacility(fw.key)) {
          fbox.appendChild(el('div', { class: 'facility-hit', style: 'margin-bottom:8px' }, [
            el('span', null, [el('b', { text: say('hit-' + fw.key) }), say('hitWhere')]),
            el('button', { type: 'button', class: 'link-btn', on: { click: function () { showFacilityOnMap(fw.key); } } }, [say('showOnMap'), icon('arrow')])
          ]));
        }
      });
      PLACE_WORDS.forEach(function (pw) {
        if (!facilityHit(pw, toks) || !map.hasPlace(pw.place)) return;
        var pl = placeById[pw.place], name = plt(pl, 'short') || plt(pl, 'name');
        var room = pl.name.replace(/[（(][^（()）]*[)）]$/, '');      // BC会議室（文化祭本部） is the room BC会議室
        var said = inEn() ? paren(plt(pl, 'name') !== name ? plt(pl, 'name') : plt(pl, 'area')) : '（' + (pl.area || '') + (room && room !== name ? ' ' + room : '') + '）の場所';
        fbox.appendChild(el('div', { class: 'facility-hit', style: 'margin-bottom:8px' }, [
          el('span', null, [el('b', { text: name }), said]),
          el('button', { type: 'button', class: 'link-btn', on: { click: function () { showOnMap(pw.place); } } }, [say('showOnMap'), icon('arrow')])
        ]));
      });
    }
    // the places of the favourites on the map, as for a facility searched for (only the favourites are listed)
    if (listState.fav && res.length && map.hasFavs()) {
      fbox.appendChild(el('div', { class: 'facility-hit', style: 'margin-bottom:8px' }, [
        el('span', null, [el('b', { text: say('favs') }), say('hitWhere')]),
        favMapButton('list-fav-map')
      ]));
    }
    syncListPad();
    var body = clear($('#list-body'));
    if (toTop) $('#v-list').scrollTop = 0;
    if (!res.length) {
      if (fbox.firstChild) body.appendChild(el('p', { class: 'footnote', style: 'padding-top:4px', text: say('noWordHit') }));
      else body.appendChild(el('p', { class: 'empty', text: listState.fav && !favIds().length ? say('favNone')
        : listState.seen === 'yes' && !visitedIds().length ? visitWord('noneYet')
        : listState.seen === 'not' && !listState.q && !listState.group && !listState.area && !listState.fav ? visitWord('allDone')
        : !listState.q ? visitWord('noMatch')
        : say('noHit') }));
      return;
    }
    if (toks.length) {
      body.appendChild(el('div', { class: 'cards', style: 'padding-top:12px' }, res.map(function (p) { return projectCard(p); })));
      return;
    }
    F.groups.forEach(function (gr) {
      var items = res.filter(function (p) { return p.group === gr.id; });
      if (!items.length) return;
      body.appendChild(el('h2', { class: 'group-h g-' + gr.id }, [el('span', { class: 'sw' }), grName(gr), el('small', { text: say('count', { n: items.length }) })]));
      body.appendChild(el('div', { class: 'cards', style: 'padding-top:8px' }, items.map(function (p) { return projectCard(p); })));
    });
  }
  // a card reached with the keyboard must not stop under the head that stays at the top of the list
  function syncListPad() {
    var head = $('.list-head'), v = $('#v-list');
    if (!head || !v) return;
    var stuck = window.getComputedStyle(head).position === 'sticky';
    v.style.scrollPaddingTop = stuck && head.offsetHeight ? (head.offsetHeight + 10) + 'px' : '';
  }
  window.addEventListener('resize', syncListPad);
  function initList() {
    var input = $('#list-q');
    input.addEventListener('input', function () { listState.q = input.value; renderList(true); });
    // the list follows the typing; Enter only puts the on-screen keyboard away
    onSearchKey(input, $('#list-search'), function () { input.blur(); });
    $('#list-clear').addEventListener('click', function () { listState.q = ''; input.value = ''; renderList(true); input.focus(); });
    $('#list-reset').addEventListener('click', function () { listState = { q: '', group: null, fav: false, area: null, seen: null }; input.value = ''; renderList(true); });
    // inside the field, after the clear button: only the favourites (the guide's star), and the filters
    var fav = el('button', { type: 'button', class: 'in-btn fav', id: 'list-fav', 'aria-pressed': 'false', 'aria-label': say('favOnly'), 'data-wl': 'favOnly' }, icon('star'));
    fav.addEventListener('click', function () { listState.fav = !listState.fav; renderList(true); });
    var fb = el('button', { type: 'button', class: 'in-btn', id: 'list-filter', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-controls': 'list-fsheet' },
      [icon('filter'), el('span', { class: 'vh', 'data-w': 'filter', text: say('filter') }), el('span', { class: 'vh fb-n' }), el('span', { class: 'badge', 'aria-hidden': 'true', hidden: true })]);
    fb.addEventListener('click', openFilters);
    append($('#list-search'), [fav, fb]);
    buildFilterSheet();
    buildListChips();
    renderList();
  }

  /* ---------------------------------------------------------------- stage */
  var stagePick = null;       // { id, date }: a day chosen by hand; it lasts until the date changes
  var stageShown = null;      // what the timetable on screen was built for: { day, lo, hi }
  var PX_PER_MIN = 2.2;
  // The day to show: the visitor's choice, else today if it is a festival day, else the first day.
  function stageDayNow() {
    var today = festivalToday();
    if (stagePick && stagePick.date !== nowJST().date) stagePick = null;
    return stagePick ? stagePick.id : today ? today.day.id : F.meta.days[0].id;
  }
  function renderStage() {
    var day = stageDayNow();
    var seg = $('#stage-days');
    if (!seg.firstChild) {
      F.meta.days.forEach(function (d) {
        var b = el('button', { type: 'button', data: { day: d.id }, text: dayText(d) });
        b.addEventListener('click', function () {
          var was = stageShown && stageShown.day, today = festivalToday();
          stagePick = { id: d.id, date: nowJST().date };
          renderStage();
          if (today && today.day.id === d.id && was !== d.id) stageToNow();
        });
        seg.appendChild(b);
      });
    }
    $$('button', seg).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-day') === day ? 'true' : 'false'); });
    var cols = F.venues.map(function (v) {
      var slots = [];
      (projsByPlace[v.place] || []).forEach(function (p) { (p.times || []).forEach(function (t) { if (t.day === day) slots.push({ p: p, t: t }); }); });
      slots.sort(function (a, b) { return toMin(a.t.start) - toMin(b.t.start); });
      return { v: v, slots: slots };
    });
    var lo = 24 * 60, hi = 0;
    cols.forEach(function (c) { c.slots.forEach(function (s) { lo = Math.min(lo, toMin(s.t.start)); hi = Math.max(hi, toMin(s.t.end)); }); });
    lo = Math.floor((lo - 15) / 30) * 30; hi = Math.ceil((hi + 5) / 30) * 30;
    var H = (hi - lo) * PX_PER_MIN;
    var tt = $('#tt');
    // the table is built anew: remember which slot (or which slot's star) had keyboard focus
    var act = doc.activeElement, inTt = act && tt.contains(act), onStar = inTt && act.classList.contains('star');
    var keep = !inTt ? null : onStar ? $('.tt-ev', act.parentNode).getAttribute('data-key') : act.getAttribute('data-key');
    clear(tt);
    // the names of the venues stay at the top while the table scrolls: one band from edge to edge (.tt-heads)
    var heads = el('div', { class: 'tt-heads' }, el('div', { class: 'tt-head axis', 'aria-hidden': 'true' }));
    cols.forEach(function (c) {
      var hb = el('button', { type: 'button', class: 'tt-head', data: { key: 'head@' + c.v.place }, text: venueName(c.v) });
      hb.addEventListener('click', function () { openPlace(c.v.place, hb); });
      heads.appendChild(hb);
    });
    tt.appendChild(heads);
    var axis = el('div', { class: 'tt-axis', style: 'height:' + H + 'px', 'aria-hidden': 'true' });
    for (var m = lo; m <= hi; m += 30) {
      if (m % 60 === 0) axis.appendChild(el('span', { style: 'top:' + ((m - lo) * PX_PER_MIN) + 'px', text: (m / 60) + ':00' }));
    }
    tt.appendChild(axis);
    cols.forEach(function (c) {
      var col = el('div', { class: 'tt-col', style: 'height:' + H + 'px', role: 'group', 'aria-label': venueName(c.v) });
      for (var m = lo; m <= hi; m += 30) col.appendChild(el('div', { class: 'tt-line' + (m % 60 ? ' half' : ''), style: 'top:' + ((m - lo) * PX_PER_MIN) + 'px' }));
      c.slots.forEach(function (s) {
        var s0 = toMin(s.t.start), s1 = toMin(s.t.end);
        var b = el('button', {
          type: 'button', class: 'tt-ev ' + gclass(s.p) + (isVisited(s.p.id) ? ' visited' : ''), data: { key: s.p.id + '@' + s.t.start, s: s0, e: s1 }
        }, [
          // the spaces between the parts are not drawn (flex layout); they keep the spoken name from running together
          // (in English the short form of the group: the cells are narrow)
          el('b', { text: orgShort(s.p) }), ' ',
          el('span', { class: 'ti', text: pjt(s.p, 'title') }), ' ',
          // start and end may stand on two lines in a narrow column, and so may チケット and 配布なし; each part stays whole
          el('span', { class: 't' }, [el('span', { text: s.t.start + (inEn() ? '-' : '〜') }), el('span', { text: s.t.end })]), ' ',
          s.p.noTicket ? el('span', { class: 'nt' }, [el('span', { text: say('ntA') }), inEn() ? ' ' : null, el('span', { text: say('ntB') })]) : null,
          el('span', { class: 'vh', text: ' ' + venueName(c.v) }),
          isVisited(s.p.id) ? slotVisitMark() : null
        ]);
        b.addEventListener('click', function () { openProject(s.p.id, b); });
        /* The slot and its star side by side in a box of their own that holds the place in the column (a button cannot
           hold another): the slot fills the box, the star (the cards' and the sheet's own, starButton) lies on its upper
           right corner, after it for the keyboard. Every star of the project changes with it (toggleFav). */
        col.appendChild(el('div', { class: 'tt-slot', style: 'top:' + ((s0 - lo) * PX_PER_MIN + 1) + 'px;height:' + ((s1 - s0) * PX_PER_MIN - 2) + 'px' }, [b, starButton(s.p)]));
      });
      tt.appendChild(col);
    });
    stageShown = { day: day, lo: lo, hi: hi };
    liveHook('timetable', tt, day);
    fitSlots();
    tickStage();
    if (keep) {
      var again = $$('[data-key]', tt).filter(function (n) { return n.getAttribute('data-key') === keep; })[0];
      if (again && onStar) again = $('.star', again.parentNode) || again;
      if (again) { try { again.focus({ preventScroll: true }); } catch (e) { again.focus(); } }
    }
    $('#tt-note').textContent = say('noteMark') + ft(['timetableNotes', day], F.timetableNotes[day]);
    var adm = $('#stage-admission');
    if (!adm.firstChild) {
      // the notes come first (the user's order, in index.html); the ways in are told once, in the ご案内 tab, and
      // this panel leads there. admLead holds | where the published Japanese may break (before ご案内ページを, which
      // stays whole); the English has none and wraps as it must
      adm.appendChild(el('h2', { text: say('admission') }));
      var lead = say('admLead').split('|');
      adm.appendChild(el('p', null, lead.length === 3 ? [lead[0], el('wbr'), el('span', { style: 'white-space: nowrap', text: lead[1] }), lead[2]] : lead.join('')));
      adm.appendChild(el('div', { class: 'btn-row' }, el('button', { type: 'button', class: 'btn', on: { click: function () { go('info'); scrollToPanel('panel-tickets'); } } }, [icon('ticket'), say('admToInfo'), icon('arrow')])));
      var notes = clear($('#stage-notes'));
      notes.appendChild(el('h2', { text: say('stageNotes') }));
      notes.appendChild(el('ul', { class: 'note-list' }, F.stageNotes.map(function (t, i) { return el('li', null, rich(ft(['stageNotes', i], t))); })));
    }
  }
  // A slot too short for all its lines leaves out the title, which repeats the group and is in the sheet
  // (.tt-ev.tight in app.css); if that is not enough, the line チケット配布なし too, which the note under the
  // table also gives (.tighter). Both stay in the name a screen reader gives the slot. How the lines break
  // depends on the width of the columns and on the font, so this is measured again when they change.
  // In English a title takes more lines than in Japanese: before a slot leaves its title out (tight), the title is
  // cut to the lines that fit (clamp), so a 45-minute slot keeps the start of its title and a delayed one its time.
  // (Japanese keeps the steps it had.)
  function fitSlots() {
    var en = inEn();
    $$('.tt-ev', $('#tt')).forEach(function (b) {
      b.classList.remove('tight', 'tighter', 'clamp');
      b.style.removeProperty('--clamp');
      if (b.scrollHeight <= b.clientHeight + 1) return;
      var ti = en ? $('.ti', b) : null;
      if (ti) {
        var lh = parseFloat(window.getComputedStyle(ti).lineHeight) || 14;
        var n = Math.floor((ti.offsetHeight - (b.scrollHeight - b.clientHeight)) / lh);
        if (n >= 1) {
          b.style.setProperty('--clamp', String(n));
          b.classList.add('clamp');
          if (b.scrollHeight <= b.clientHeight + 1) return;
          b.classList.remove('clamp');
          b.style.removeProperty('--clamp');
        }
      }
      b.classList.add('tight');
      if (b.scrollHeight > b.clientHeight + 1) b.classList.add('tighter');
    });
  }
  window.addEventListener('resize', function () { if (currentTab === 'stage') fitSlots(); });
  // the web fonts come in after the first screen (see the end of this file): measure again whenever some arrive
  function fontsArrived() { if (currentTab === 'stage') fitSlots(); syncListPad(); }
  if (doc.fonts && doc.fonts.ready && doc.fonts.ready.then) doc.fonts.ready.then(fontsArrived);
  try { if (doc.fonts && doc.fonts.addEventListener) doc.fonts.addEventListener('loadingdone', fontsArrived); } catch (e) { /* the first measure stays */ }
  // What depends on the clock: finished and running slots, and the line for the present time.
  // The buttons stay as they are, so this can run while one of them has focus.
  function tickStage() {
    var sh = stageShown, tt = $('#tt');
    if (!sh) return;
    var today = festivalToday(), on = !!(today && today.day.id === sh.day);
    $$('.tt-ev', tt).forEach(function (b) {
      var st = !on ? null : today.min >= +b.getAttribute('data-e') ? 'done' : today.min >= +b.getAttribute('data-s') ? 'live' : null;
      b.classList.toggle('done', st === 'done');
      b.classList.toggle('live', st === 'live');
    });
    var line = $('.tt-now', tt);
    if (on && today.min >= sh.lo && today.min <= sh.hi) {
      if (!line) { line = el('div', { class: 'tt-now', 'aria-hidden': 'true' }); tt.appendChild(line); }
      var col = $('.tt-col', tt);
      line.style.top = ((col ? col.offsetTop : 0) + (today.min - sh.lo) * PX_PER_MIN) + 'px';
    } else if (line) line.parentNode.removeChild(line);
  }
  // On a festival day the table opens at the present: the line for now about a third down the view. This runs when
  // the tab is shown and when today's day is chosen, never on the clock's tick; a line already well in sight stays.
  var stagePlaced = 0;        // where this put the table last
  function stageToNow() {
    var v = $('#v-stage'), line = $('.tt-now', $('#tt'));
    if (v.hidden) return;
    if (line) {
      var y = line.getBoundingClientRect().top - v.getBoundingClientRect().top, h = v.clientHeight;
      if (y <= h * 0.18 || y >= h * 0.6) v.scrollTop = Math.max(0, v.scrollTop + y - h / 3);
    }
    stagePlaced = v.scrollTop;
  }
  // A place in the table the visitor scrolled to by hand is still there when they come back soon, by the tab bar or
  // by the back button (after 地図で見る, say). A place the page chose, or one left long ago, gives way to the present.
  var stageLeft = null;
  function stageLeaving() {
    stageLeft = { moved: Math.abs($('#v-stage').scrollTop - stagePlaced) > 2, day: stageShown && stageShown.day, at: Date.now() };
  }
  function stageKept() {
    var l = stageLeft;
    stageLeft = null;
    return !!(l && l.moved && stageShown && l.day === stageShown.day && Date.now() - l.at < 10 * 60000);
  }

  /* ---------------------------------------------------------------- info */
  // Two texts of one row (what a shop sells, then its note) as two sentences. In English a phrase like 'Cafe, pasta'
  // has no full stop of its own, and a bare space would run it into the note; in Japanese a wide space parts them.
  function sentences(a, b) {
    if (!a || !b) return a || b || '';
    if (!inEn()) return a + '　' + b;
    return (/[.!?]["'”’)]?$/.test(a) ? a : a + '.') + ' ' + b;
  }
  // a shop of the campus (F.campusShops) in the language chosen, or a row made here (foodRows) as it is
  // (the hours too: the English overlay writes 11:30-14:30 where the pamphlet has 11:30〜14:30)
  function shopRow(s) {
    var i = F.campusShops.indexOf(s), e = function (k) { return i >= 0 && s[k] ? ft(['campusShops', i, k], s[k]) : s[k]; };
    return el('div', { class: 'shop' }, [
      el('span', { class: 'nm', text: s.area ? e('name') + paren(e('area')) : e('name') }),
      el('span', { class: 'hrs' + (s.status ? ' closed' : ''), text: e('status') || e('hours') }),
      (s.what || s.note) ? el('span', { class: 'what', text: sentences(e('what'), e('note')) }) : null
    ]);
  }
  // hours of several days: one span when every day has the same, else the span of each day
  function hoursText(list) {
    var same = list.every(function (t) { return t.start === list[0].start && t.end === list[0].end; });
    if (same) return span(list[0]);
    return list.map(function (t) { return dayText(dayById(t.day)) + (inEn() ? ' ' : '') + span(t); }).join(inEn() ? '; ' : '、');
  }
  /* The sellers of the food area in 第1体育館 as rows of the kind the 厚生棟 sheet shows: the food projects with what
     they sell and their hours (their own, else those of the food area), and the last order of the food area. All of it
     comes from the festival data that the ご案内 tab shows, so nothing is written twice. */
  function foodRows() {
    var rows = F.projects.filter(function (p) { return p.group === 'food'; }).map(function (p) {
      return shopRow({ name: pjt(p, 'title'), hours: hoursText(p.hours || F.food.hours), what: pjt(p, 'desc'), note: p.note ? say('noteMark') + pjt(p, 'note') : '' });
    });
    var hs = F.food.hours, sameLo = hs.every(function (t) { return t.lo === hs[0].lo; });
    var last = sameLo ? hs[0].lo
      : hs.map(function (t) { return dayText(dayById(t.day)) + (inEn() ? ' ' : '') + t.lo; }).join(inEn() ? '; ' : '、');
    return [el('div', { class: 'shop-list' }, rows), el('p', { class: 'small muted', text: say('lastOrder', { t: last }) })];
  }
  function openPoi(f, opener, keep) {
    var body = [].concat(f.d || []).map(function (t) { return el('p', { class: 'pj-desc', text: mapName(t) }); });
    if (f.shop === 'food') body = body.concat(foodRows());
    else if (f.shop) {
      var shops = F.campusShops.filter(function (s) { return f.shop === 'kosei' ? s.area.indexOf('厚生棟') === 0 : s.name === 'SUBWAY' });
      if (shops.length) body.push(el('div', { class: 'shop-list' }, shops.map(shopRow)));
    }
    if (f.go && map.hasPlace(f.go)) {
      // a place of the building map (the food area: gym1), shown there with its own sheet, as the ご案内 tab does
      body.push(el('div', { class: 'btn-row acts' }, el('button', { type: 'button', class: 'btn primary', on: { click: function () { showOnMap(f.go); } } }, [icon('map'), say('onSchoolMap')])));
    }
    openSheet({ kind: 'poi', id: f.i, title: mapName(f.t || ''), hash: hashId(f.i) ? 'f-' + f.i : null, reopen: function () { openPoi(f, null); }, where: [el('span', { class: 'tag', text: say('campus') })], body: body, keepFocus: keep !== false }, opener);
  }
  /* The ご案内 tab is one open page to read (round 9; before, a column of sections of one shape that opened on a tap):
     the title, an index of its sections, and the sections one under the other, each in a form made for what it tells
     and none in a box. Its words are the page's own wording (F.info; build/make_data.py: info_page), written for
     reading on a phone; hours, names and goods are read from the data the map's sheets show too, so nothing is written
     twice. A link into a section brings it into view and gives its heading the focus: the index (#info-index), the
     strip of names that stays at the top while one reads (#info-jump), the menu's ご案内 items (topbar.js),
     scrollToPanel (a sheet's 飲食の注意事項を見る), an address #info-<part>. */
  var INFO_PARTS = ['notes', 'food', 'shops', 'access', 'tickets', 'theme', 'about'];
  /* The page's wording in the language chosen: F.info in Japanese; in English the same object with each text in its
     English (FESTIVAL_EN.info, written by build/i18n from the translations like every other text of the data), so
     that the page is drawn by one code in both languages. A text without English stays in Japanese; the codes (kind,
     sign, place, part) are the Japanese object's. {…} and | keep their meaning in the English (see rich). */
  var infoWords = F.info;
  function infoIn() {
    var en = inEn() && FE ? own(FE, 'info') : null;
    if (!en) return F.info;
    function over(ja, e) {
      if (typeof ja === 'string') return typeof e === 'string' && e ? curly(e) : ja;
      if (Array.isArray(ja)) return ja.map(function (x, i) { return over(x, Array.isArray(e) ? e[i] : null); });
      if (!ja || typeof ja !== 'object') return ja;
      var o = {};
      Object.keys(ja).forEach(function (k) { o[k] = over(ja[k], e && typeof e === 'object' ? own(e, k) : null); });
      return o;
    }
    return over(F.info, en);
  }
  // a note of two sentences set a sentence a line (a shop's note): Japanese ends a sentence with 。, English with . ! ?
  function sentenceLines(text) {
    return inEn() ? (text.match(/[^.!?]+(?:[.!?]+|$)/g) || []).map(function (t) { return t.trim(); }) : text.match(/[^。]+。?/g);
  }
  // a section of the ご案内 tab, or a heading in it, by its id; gives the element, or null. Nothing has to be opened
  // any more: the name stays because the menu (topbar.js: GUIDE.openPanel) and scrollToPanel ask through it
  function openPanel(id) { return doc.getElementById(id); }
  // a sentence of the page's wording: {…} marks the words set in bold (a few characters of them stay on one line:
  // 休業 is not cut in two; in English a bold word of one piece stays whole too, whatever its length, so that a
  // narrow phone does not break one-way at its hyphen), | a place between two phrases where a headline may break
  // (app.css: .gd-say)
  function rich(text) {
    var out = [], re = /\{([^}]*)\}|\|/g, at = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > at) out.push(text.slice(at, m.index));
      out.push(m[0] === '|' ? el('wbr') : el('strong', { class: m[1].length <= 6 || inEn() && !/\s/.test(m[1]) ? 'nb' : null, text: m[1] }));
      at = re.lastIndex;
    }
    if (at < text.length) out.push(text.slice(at));
    return out;
  }
  /* The formatting of the words the festival staff write in the admin view (a notice's body, a corrected description or
     note, the note of a state or of a performance): a small markup of the saved text, never HTML. [[太字:…]] bold,
     [[斜体:…]] italic, [[赤:…]] [[オレンジ:…]] [[緑:…]] [[青:…]] a colour of the palette (app.css: .fmt-c, a value for
     each theme). Up to 3 levels inside one another; deeper, unclosed, unknown or stray marks stay as the characters
     they are, so a text without the marks reads exactly as before. \[[ and \]] write the brackets themselves.
     (rich() above is the guide's own wording, F.info, and never sees these texts.) Shared by live.js (its checks),
     topbar.js (the notices) and admin.js (the editor): GUIDE.fmt. */
  var FMT_KINDS = { '太字': ['b'], '斜体': ['i'], '赤': ['c', 'red'], 'オレンジ': ['c', 'orange'], '緑': ['c', 'green'], '青': ['c', 'blue'] };
  var FMT_COLORS = [{ id: 'red', name: '赤' }, { id: 'orange', name: 'オレンジ' }, { id: 'green', name: '緑' }, { id: 'blue', name: '青' }];
  var FMT_DEPTH = 3, FMT_RAW = 3, FMT_OPEN = /^\[\[(太字|斜体|赤|オレンジ|緑|青):/;
  // the marks of a text in order: text runs, opening and closing marks, each with where it stands in the raw string
  function fmtTokens(s) {
    var toks = [], i = 0, run = '', runAt = 0, m;
    function flush(at) { if (run) toks.push({ t: 'x', v: run, a: runAt, b: at }); run = ''; }
    while (i < s.length) {
      var c = s.charAt(i);
      if (c === '\\' && (s.substr(i + 1, 2) === '[[' || s.substr(i + 1, 2) === ']]')) {
        if (!run) runAt = i;
        run += s.substr(i + 1, 2); i += 3; continue;
      }
      if (c === '[' && s.charAt(i + 1) === '[' && (m = FMT_OPEN.exec(s.slice(i, i + 8)))) {
        flush(i); toks.push({ t: 'o', name: m[1], a: i, b: i + m[0].length }); i += m[0].length; continue;
      }
      if (c === ']' && s.charAt(i + 1) === ']') { flush(i); toks.push({ t: 'c', a: i, b: i + 2 }); i += 2; continue; }
      if (!run) runAt = i;
      run += c; i += 1;
    }
    flush(i);
    // pair the marks; what has no partner, or stands too deep, is text again
    var stack = [];
    toks.forEach(function (k) {
      if (k.t === 'o') stack.push(k);
      else if (k.t === 'c') {
        if (!stack.length) { k.t = 'x'; k.v = ']]'; k.stray = true; return; }
        var o = stack.pop();
        o.pair = k; k.pair = o;
      }
    });
    stack.forEach(function (o) { o.t = 'x'; o.v = s.slice(o.a, o.b); o.stray = true; });
    // the depth of each pair among the pairs (an unclosed mark round it does not count)
    var d = 0;
    toks.forEach(function (k) { if (k.t === 'o') k.depth = ++d; else if (k.t === 'c') d--; });
    toks.forEach(function (k) {
      if (k.t === 'o' && k.depth > FMT_DEPTH) { k.t = 'x'; k.v = s.slice(k.a, k.b); k.pair.t = 'x'; k.pair.v = ']]'; k.stray = k.pair.stray = true; }
    });
    return toks;
  }
  // the tree: strings and { k: 'b'|'i'|'c', c: colour, kids, a, b (the opening mark), d, e (the closing one), depth }
  function fmtParse(s) {
    s = typeof s === 'string' ? s : '';
    var root = { kids: [] }, cur = root, up = [];
    fmtTokens(s).forEach(function (k) {
      if (k.t === 'x') {
        var last = cur.kids[cur.kids.length - 1];
        if (typeof last === 'string') cur.kids[cur.kids.length - 1] = last + k.v; else cur.kids.push(k.v);
      } else if (k.t === 'o') {
        var kind = FMT_KINDS[k.name], n = { k: kind[0], c: kind[1] || null, name: k.name, kids: [], a: k.a, b: k.b, d: k.pair.a, e: k.pair.b, depth: k.depth };
        cur.kids.push(n); up.push(cur); cur = n;
      } else cur = up.pop();
    });
    return root.kids;
  }
  function fmtPlain(s) {
    var out = '';
    (function walk(list) { list.forEach(function (n) { if (typeof n === 'string') out += n; else walk(n.kids); }); })(fmtParse(s));
    return out;
  }
  // the spans of a text, flat, outer ones first (for the editor: where each one's marks stand)
  function fmtSpans(s) {
    var out = [];
    (function walk(list) { list.forEach(function (n) { if (typeof n !== 'string') { out.push(n); walk(n.kids); } }); })(fmtParse(s));
    return out;
  }
  // each character shown, with where it stands in the raw string (a..b) and how it looks: bo (bold), it (italics), c (the
  // colour of the innermost colour span, or null). For the editor, which changes how characters look (admin.js fmtEdit)
  function fmtChars(s) {
    s = typeof s === 'string' ? s : '';
    var out = [], stack = [];
    function look() {
      var o = { bo: false, it: false, c: null };
      stack.forEach(function (name) { var k = FMT_KINDS[name]; if (k[0] === 'b') o.bo = true; else if (k[0] === 'i') o.it = true; else o.c = k[1]; });
      return o;
    }
    function add(ch, a, b, lk) { out.push({ ch: ch, a: a, b: b, bo: lk.bo, it: lk.it, c: lk.c }); }
    fmtTokens(s).forEach(function (k) {
      if (k.t === 'o') { stack.push(k.name); return; }
      if (k.t === 'c') { stack.pop(); return; }
      var lk = look(), i = k.a;
      if (k.stray) { for (; i < k.b; i++) add(s.charAt(i), i, i + 1, lk); return; }
      while (i < k.b) {
        if (s.charAt(i) === '\\' && (s.substr(i + 1, 2) === '[[' || s.substr(i + 1, 2) === ']]')) {
          add(s.charAt(i + 1), i, i + 2, lk); add(s.charAt(i + 2), i + 2, i + 3, lk); i += 3;
        } else { add(s.charAt(i), i, i + 1, lk); i += 1; }
      }
    });
    return out;
  }
  // the raw text of characters that look as given ({ ch, bo, it, c }): the colour outermost, then bold, then italics; the
  // characters that would be read as marks are written as characters (\[[, \]]). A backslash just before a mark, or a ]
  // just before a closing one, cannot be written: a caller compares fmtChars of the result (admin.js fmtEdit)
  function fmtEsc(t) {
    var o = '', i = 0;
    while (i < t.length) {
      var c = t.charAt(i);
      // (a row of ] is written in pairs from its end, an odd one first: a mark after it, ]] or [[, stays a mark)
      if (c === ']' && t.charAt(i + 1) === ']') {
        var k = 0;
        while (t.charAt(i + k) === ']') k++;
        if (k % 2) { o += ']'; i += 1; k -= 1; }
        for (; k > 0; k -= 2) { o += '\\]]'; i += 2; }
        continue;
      }
      if (c === '[' && t.charAt(i + 1) === '[' && (FMT_OPEN.test(t.slice(i, i + 8)) || (i > 0 && t.charAt(i - 1) === '\\'))) { o += '\\[['; i += 2; continue; }
      o += c; i += 1;
    }
    return o;
  }
  function fmtBuild(chars) {
    var out = '', open = [], run = '', names = {};
    FMT_COLORS.forEach(function (c) { names[c.id] = c.name; });
    function flush() { out += fmtEsc(run); run = ''; }
    chars.forEach(function (x) {
      var want = [];
      if (x.c && names[x.c]) want.push(names[x.c]);
      if (x.bo) want.push('太字');
      if (x.it) want.push('斜体');
      var k = 0;
      while (k < open.length && k < want.length && open[k] === want[k]) k++;
      if (k < open.length || k < want.length) {
        flush();
        while (open.length > k) { out += ']]'; open.pop(); }
        while (open.length < want.length) { open.push(want[open.length]); out += '[[' + open[open.length - 1] + ':'; }
      }
      run += x.ch;
    });
    flush();
    while (open.length) { out += ']]'; open.pop(); }
    return out;
  }
  // the characters and their looks as one string, to compare two texts as visitors see them
  function fmtLook(s) { return fmtChars(s).map(function (x) { return x.ch + (x.bo ? 'b' : '-') + (x.it ? 'i' : '-') + (x.c || '-'); }).join('|'); }
  // a text cut to max characters shown (its marks with them at most RAW times max), its formatting kept where it can be
  function fmtCut(s, max) {
    var ch = fmtChars(s), n = Math.min(max, ch.length), out;
    for (;;) {
      out = fmtBuild(ch.slice(0, n));
      if (out.length <= max * FMT_RAW || n === 0) break;
      n = Math.floor(n * 0.9);
    }
    var want = ch.slice(0, n).map(function (x) { return x.ch; }).join('');
    // (formatting that cannot be written: the words without it)
    if (fmtPlain(out) !== want) out = fmtEsc(want);
    return out;
  }
  function fmtTree(list) {
    var out = [];
    list.forEach(function (n) {
      if (typeof n === 'string') { out.push(n); return; }
      var kids = fmtTree(n.kids);
      if (!kids.length) return;
      out.push(n.k === 'b' ? el('strong', { class: 'fmt-b' }, kids) : n.k === 'i' ? el('em', { class: 'fmt-i' }, kids)
        : el('span', { class: 'fmt-c fmt-' + n.c }, kids));
    });
    return out;
  }
  var fmt = {
    COLORS: FMT_COLORS, DEPTH: FMT_DEPTH, RAW: FMT_RAW, KINDS: FMT_KINDS,
    parse: fmtParse, plain: fmtPlain, spans: fmtSpans,
    // the marks that are shown as characters (unclosed, without a partner, too deep): { a, b } in the raw string
    strays: function (s) { return fmtTokens(typeof s === 'string' ? s : '').filter(function (k) { return k.stray; }).map(function (k) { return { a: k.a, b: k.b }; }); },
    // the text as nodes for el(): text nodes, <strong>, <em> and the colour spans, never HTML
    nodes: function (s) { return fmtTree(fmtParse(s)); },
    len: function (s) { return fmtPlain(s).length; },
    has: function (s) { return fmtSpans(s).length > 0; },
    // a formatted text within its limit: the characters shown at most max, the marks with them at most RAW times max
    fits: function (s, max) { return typeof s === 'string' && s.length <= max * FMT_RAW && fmtPlain(s).length <= max; },
    // (for the editor and the checks: see fmtChars, fmtBuild, fmtCut) escape: words that show as they are, marks and all
    chars: fmtChars, build: fmtBuild, look: fmtLook, cut: fmtCut,
    escape: function (t) { return fmtEsc(typeof t === 'string' ? t : ''); }
  };
  // a sentence in which a few words stay on one line (the festival's name: 第35回文化祭 is not cut after 第)
  function keepWhole(text, words) {
    var out = [], at = 0, i = text.indexOf(words);
    for (; words && i >= 0; i = text.indexOf(words, at)) {
      if (i > at) out.push(text.slice(at, i));
      out.push(el('span', { class: 'nb', text: words }));
      at = i + words.length;
    }
    if (at < text.length) out.push(text.slice(at));
    return out;
  }
  /* The pictograms of the page, drawn for this guide on a grid of 32 (the icons above are on 24): what a rule is
     about (a camera, a cigarette) and whom or what a line of help is about. */
  var INFO_PICTS = {
    camera: ['M5 12a2 2 0 0 1 2-2h3.4l1.7-2.6h7.8l1.7 2.6H25a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z', ['circle', { cx: 16, cy: 16.6, r: 4.3 }]],
    smoke: [['rect', { x: 2.5, y: 17.5, width: 21.5, height: 6, rx: 1 }], 'M17.5 17.5v6M27.6 17.5v6M24.5 13.2c2.4-1.9-2.2-3.6.2-6'],
    // a person with an armband: the committee members and the headquarters
    help: [['circle', { cx: 16, cy: 8.2, r: 3.9 }], 'M6.5 27.5v-8.9a3.6 3.6 0 0 1 3.6-3.6h11.8a3.6 3.6 0 0 1 3.6 3.6v8.9', 'M11.6 27.5V21M20.4 27.5v-4', ['path', { d: 'M20.4 18.2h5.1v4h-5.1z', fill: 'currentColor', 'stroke-width': 1 }]],
    // a plaster
    aid: [['rect', { x: 3, y: 11.5, width: 26, height: 9, rx: 4.5, transform: 'rotate(-38 16 16)' }], ['rect', { x: 12.2, y: 11.5, width: 7.6, height: 9, transform: 'rotate(-38 16 16)' }]],
    phone: ['M10.4 5.6l3.2-.6 2 5.2-2.6 1.9c1.2 2.9 3.2 5.2 6.3 6.9l2.2-2.4 5 2.4-.9 3.4c-.4 1.5-1.8 2.4-3.3 2.1C13.5 22.8 7.7 16 7.3 8.8c-.1-1.5 1.5-2.9 3.1-3.2z'],
    baby: [['circle', { cx: 16, cy: 17.4, r: 9 }], 'M15.4 8.4c-.5-2.7 2.5-4.2 4.1-2.2', 'M12.8 20.2c1.9 1.9 4.5 1.9 6.4 0', ['circle', { cx: 12.5, cy: 15.8, r: 1.15, fill: 'currentColor', stroke: 'none' }], ['circle', { cx: 19.5, cy: 15.8, r: 1.15, fill: 'currentColor', stroke: 'none' }]]
  };
  function shapesOf(list) { return list.map(function (p) { return typeof p === 'string' ? sv('path', { d: p }) : sv(p[0], p[1]); }); }
  // one of them, or (a name they do not have: the wheelchair) an icon of the set above, on its own grid of 24
  function pict(name) {
    var p = own(INFO_PICTS, name);
    return sv('svg', { viewBox: p ? '0 0 32 32' : '0 0 24 24', 'aria-hidden': 'true', class: 'gd-pict' + (p ? '' : ' s24') }, shapesOf(p || ICONS[name] || []));
  }
  /* The sign of a rule: its pictogram in a ring with a stroke through it. The ring says the kind (a ban's is full and
     heavy, a request's thin and dashed; app.css), the kind's word stands beside it. The pale stroke under the coloured
     one keeps the pictogram's lines from running into it. */
  function ruleSign(name) {
    return sv('svg', { viewBox: '0 0 64 64', 'aria-hidden': 'true', class: 'gd-sign' }, [
      sv('circle', { class: 'sg-ring', cx: 32, cy: 32, r: 28.5 }),
      sv('g', { class: 'sg-i', transform: 'translate(8.8 8.4) scale(1.45)' }, shapesOf(INFO_PICTS[name] || [])),
      sv('path', { class: 'sg-cut', d: 'M13 13l38 38' }),
      sv('path', { class: 'sg-slash', d: 'M12 12l40 40' })
    ]);
  }
  // the word of a note's kind (禁止, 注意, お願い) with the kind's mark before it: colour never says it alone
  function kindWord(kind) { return el('span', { class: 'gd-kind' }, [icon(kind), infoWords.kinds[kind]]); }
  // a link in the text of the page: to a place on the map, or (part) down to another section
  // a link's words and its arrow: the arrow stays on the line of the last two characters when the words wrap
  // (in English, which breaks only between words, the last word stays with the arrow)
  function linkKids(text, arrow) {
    var at = inEn() ? text.lastIndexOf(' ') + 1 : text.length - 2;
    return [text.slice(0, at), el('span', { class: 'nb' }, [text.slice(at), icon(arrow)])];
  }
  function infoLink(text, run) { return el('button', { type: 'button', class: 'gd-link', on: { click: run } }, linkKids(text, 'arrow')); }
  // a heading split at | into phrases that each stay whole on a line (a long heading then breaks only between them)
  function phrases(title) {
    if (title.indexOf('|') < 0) return title;
    var out = [];
    title.split('|').forEach(function (t, i) { if (i) out.push(el('wbr')); out.push(el('span', { class: 'nb', text: t })); });
    return out;
  }
  function infoSection(part, sign, title, kids) {
    var id = 'panel-' + part;
    // No element has the name a section's address carries (#info-<part>): a browser that follows an address itself
    // (while the page loads, on a step back through the history) then finds nothing to scroll to, and the router
    // alone moves the page. The links of the index and of the strip point at the section's own id, which exists.
    return el('section', { class: 'gd-sec', id: id, 'aria-labelledby': id + '-h' }, [
      el('div', { class: 'gd-h' }, [el('span', { class: 'gd-blot', 'aria-hidden': 'true' }, icon(sign)), el('h2', { id: id + '-h', tabindex: '-1' }, phrases(title))]),
      kids
    ]);
  }
  /* The address of the ご案内 tab follows what is read: #info at the top, #info-<part> once the index has left the
     screen (a reload, or the address passed on, then opens the section one was reading). It is rewritten in place:
     no new entry in the history and no hashchange. The entry is marked as one this page has shown, so that coming back to
     it (back from the map) finds the page where it was left: the router sends only a new arrival to the section's
     heading. The mark holds for this load of the page; after a reload the address lands on its section again. */
  var infoLoad = String(Date.now()) + Math.random(), infoFollowTimer = 0;
  function infoEntry() { try { return window.history.state; } catch (e) { return null; } }
  function infoShown() { var st = infoEntry(); return !!st && st.info === infoLoad; }
  // an entry that carries the note of another part of the page (a sheet, the menu, the list's filter) is left alone
  function infoOwn() { var st = infoEntry(); return !st || st.info !== undefined; }
  function infoMark() {
    if (!infoOwn()) return;
    try { window.history.replaceState({ info: infoLoad }, ''); } catch (e) { /* coming back then lands on the heading */ }
  }
  // h: 'info' or 'info-<part>'. Says whether the address is h now.
  function infoAddress(h) {
    if (!infoOwn()) return false;
    try { window.history.replaceState({ info: infoLoad }, '', '#' + h); } catch (e) { /* a frame may refuse an address */ }
    seenHash = location.hash;
    return location.hash === '#' + h;
  }
  // a moment after the page has come to rest (see infoSpy): the address says what is on screen
  var infoUnseen = false;
  function infoFollow() {
    infoFollowTimer = 0;
    if (currentTab !== 'info' || backWait || !/^#(info(-[a-z]+)?|panel-[a-z]+)$/.test(location.hash)) return;
    // An address set a moment ago from outside (a link, the menu, a typed address) is the router's: its hashchange
    // has not come yet (a timer that is due runs before it), and rewriting the address now, or marking its entry as
    // shown, would lose the visit. Look again in a moment; an address that then still was not announced (nothing in
    // the app changes one that way) is taken as it is.
    if (location.hash !== seenHash) {
      if (!infoUnseen) { infoUnseen = true; infoFollowTimer = window.setTimeout(infoFollow, 300); return; }
      seenHash = location.hash;
    }
    infoUnseen = false;
    var want = infoAtTop ? 'info' : 'info-' + infoNow;
    if (location.hash === '#' + want) { infoMark(); return; }
    // where the address cannot be rewritten in place, the top is still named (no element has that name, so nothing jumps)
    if (!infoAddress(want) && infoAtTop) { setHash('info', true); infoMark(); }
  }
  // go to a section from the page itself (the index, the strip, a pointer in the text): the address names it, too
  function goInfoPart(part) {
    if (INFO_PARTS.indexOf(part) < 0) return;
    if (!infoAddress('info-' + part)) { setHash('info-' + part, true); infoMark(); }
    scrollToPanel('panel-' + part);
  }
  // what is drawn into ご案内 by the files loaded after this one (starry.js: its note in このガイドについて) goes in each
  // time the page is drawn, at once: a language switch keeps the line being read by the blocks of the page as drawn
  var infoListeners = [];
  function renderInfo() {
    // the page's wording in the language chosen (infoIn); the texts it reads from the data (hours, names, goods, the
    // theme, the titles of admission) through ft and pjt, as everywhere else
    var I = infoWords = infoIn(), box = clear($('#info-body'));
    var days = F.meta.days.map(dayText);
    // (a new page: the strip marks its section again, see infoSpy)
    infoNow = null;

    /* ---- 注意事項: the two rules that bind everyone, large, each with its sign and the word of its kind; then what
       to do in which case, each line led by its answer */
    var rules = el('ul', { class: 'gd-key' }, I.notes.rules.map(function (r) {
      return el('li', { class: 'k-' + r.kind }, [
        ruleSign(r.sign),
        // a 禁止 rule shows no word of its kind above it (the user's choice): its red sign and its sentence say it
        el('div', { class: 'gd-key-t' }, [r.kind === 'ban' ? null : kindWord(r.kind), el('p', { class: 'gd-say' }, rich(r.say))]),
        r.more ? el('p', { class: 'gd-more' }, rich(r.more)) : null
      ]);
    }));
    var help = el('ul', { class: 'gd-help' }, I.notes.help.map(function (h) {
      var lnk = null;
      if (h.place && map.hasPlace(h.place)) lnk = infoLink(h.link, function () { showOnMap(h.place); });
      if (h.part) lnk = el('a', { class: 'gd-link', href: '#panel-' + h.part, 'data-part': h.part }, linkKids(h.link, 'down'));
      return el('li', null, [pict(h.sign), el('div', null, [el('p', { class: 'gd-say' }, rich(h.say)), el('p', null, rich(h.more)), lnk])]);
    }));
    box.appendChild(infoSection('notes', 'notes', say('acc-notes'), [rules, el('h3', { text: I.notes.helpTitle }), help]));

    /* ---- 飲食販売: the hours as a line of time (the last order has a stop of its own), the sellers as a table without
       a frame, the seats as two numbers, the notes as the way through the food area */
    var fo = I.food, hs = F.food.hours;
    var sameHours = hs.every(function (t) { return t.start === hs[0].start && t.end === hs[0].end && t.lo === hs[0].lo; });
    function timeLine(t) {
      return el('ol', { class: 'gd-time', 'aria-label': fo.timeLabel }, [
        el('li', null, [el('span', { class: 'tm', text: t.start }), el('span', { class: 'wd', text: fo.open })]),
        el('li', { class: 'lo' }, [el('span', { class: 'tm', text: t.lo }), el('span', { class: 'wd', text: fo.lo })]),
        el('li', { class: 'end' }, [el('span', { class: 'tm', text: t.end }), el('span', { class: 'wd', text: fo.close })])
      ]);
    }
    // one line for both days when they have the same hours, else a line a day under its date
    var hours = sameHours
      ? [el('p', { class: 'gd-days' }, [joinItems(days), hs.length > 1 && fo.bothDays ? el('span', { text: fo.bothDays }) : null]), timeLine(hs[0])]
      : hs.map(function (t) { return [el('p', { class: 'gd-days', text: dayText(dayById(t.day)) }), timeLine(t)]; });
    var sellers = el('table', { class: 'gd-table' }, [
      el('thead', { class: 'vh' }, el('tr', null, [el('th', { scope: 'col', text: fo.colShop }), el('th', { scope: 'col', text: fo.colWhat })])),
      el('tbody', null, F.projects.filter(function (p) { return p.group === 'food'; }).map(function (p) {
        var note = own(fo.sellerNotes, p.id) || pjt(p, 'note');
        return el('tr', null, [el('th', { scope: 'row', text: pjt(p, 'title') }), el('td', null, [pjt(p, 'desc'), note ? el('small', { text: note }) : null])]);
      }))
    ]);
    var route = el('ol', { class: 'gd-route' }, fo.route.map(function (s) {
      return el('li', { class: s.kind ? 'k-' + s.kind : null }, [
        el('span', { class: 'stop', 'aria-hidden': 'true' }, icon(s.sign)),
        el('div', null, [
          s.kind ? kindWord(s.kind) : el('span', { class: 'gd-label', text: s.label }),
          el('p', null, rich(s.say)),
          s.list ? el('ul', { class: 'gd-inline' }, s.list.map(function (t) { return el('li', { text: t }); })) : null,
          s.ask ? el('div', { class: 'k-ask' }, [kindWord('ask'), el('p', null, rich(s.ask))]) : null
        ])
      ]);
    }));
    box.appendChild(infoSection('food', 'food', say('acc-food'), [
      el('h3', { text: fo.hoursTitle }), hours, fo.hoursNote ? el('p', { text: fo.hoursNote }) : null,
      el('h3', { text: fo.sellersTitle }), sellers,
      el('h3', { text: fo.seatsTitle }), el('ul', { class: 'gd-seats' }, fo.seats.map(function (t) { return el('li', null, rich(t)); })),
      el('h3', { id: 'food-notes', tabindex: '-1', text: fo.notesTitle }), route, el('p', { class: 'gd-after' }, rich(fo.other)),
      el('div', { class: 'btn-row' }, el('button', { type: 'button', class: 'btn', on: { click: function () { showOnMap('gym1'); } } }, [icon('map'), fo.map]))
    ]));

    /* ---- キャンパス内の店舗: by place; a shop is one line (name, hours), what it sells under it. The open shops
       first, a closed one with the word 休業. A shop's texts are those of the data (F.campusShops, by its index) */
    var areas = [], byArea = {};
    F.campusShops.forEach(function (s) {
      if (!byArea[s.area]) { byArea[s.area] = []; areas.push(s.area); }
      byArea[s.area].push(s);
    });
    function shopText(s, k) { return s[k] ? ft(['campusShops', F.campusShops.indexOf(s), k], s[k]) : s[k]; }
    var shops = I.shops.lead ? [el('p', { class: 'gd-lead' }, rich(I.shops.lead))] : [];
    areas.forEach(function (a, i) {
      var list = byArea[a].filter(function (s) { return !s.status; }).concat(byArea[a].filter(function (s) { return !!s.status; }));
      shops.push(el('h3', { class: 'place', id: 'shops-at-' + i, text: shopText(byArea[a][0], 'area') }));
      shops.push(el('ul', { 'aria-labelledby': 'shops-at-' + i }, list.map(function (s) {
        // a note of two sentences (what holds on which day) is set a sentence a line: a date is not cut off its day
        var note = own(I.shops.notes, s.name) || shopText(s, 'note'), lines = note ? sentenceLines(note) : null;
        return el('li', { class: s.status ? 'shut' : null }, [
          el('span', { class: 'nm', text: shopText(s, 'name') }),
          s.status ? el('strong', { class: 'hrs', text: shopText(s, 'status') }) : el('span', { class: 'hrs', text: shopText(s, 'hours') }),
          s.what ? el('span', { class: 'what', text: shopText(s, 'what') }) : null,
          note ? el('span', { class: 'nt' }, lines && lines.length > 1 ? lines.map(function (t) { return el('span', null, rich(t)); }) : rich(note)) : null
        ]);
      })));
    });
    box.appendChild(infoSection('shops', 'shop', say('acc-shops'), [
      el('div', { class: 'gd-shops' }, shops),
      map.hasCampus() ? el('div', { class: 'btn-row' }, el('button', { type: 'button', class: 'btn', on: { click: function () { var fromView = focusLeavesView(); go('map'); map.whenReady(function () { map.setMode('campus'); if (fromView) focusMap(); }); } } }, [icon('map'), I.shops.map])) : null
    ]));

    /* ---- バリアフリー: two facts, each with its pictogram, the places as building and floor */
    function accFact(a, sign, fac) {
      return el('div', null, [
        el('span', { class: 'gd-fig', 'aria-hidden': 'true' }, icon(sign)),
        el('div', null, [
          el('h3', null, [a.title, a.count ? el('span', { class: 'count' }, rich(a.count)) : null]),
          a.say ? el('p', { text: a.say }) : null,
          el('ul', { class: 'gd-where' }, a.where.map(function (w) { return el('li', null, [el('b', { text: w[0] }), el('span', { text: w[1] })]); })),
          map.hasFacility(fac) ? infoLink(a.link, function () { showFacilityOnMap(fac); }) : null
        ])
      ]);
    }
    box.appendChild(infoSection('access', 'acc', say('acc-access'), [
      el('p', { class: 'gd-lead' }, rich(I.access.lead)),
      el('div', { class: 'gd-acc' }, [accFact(I.access.wc, 'acc', 'wc_acc'), accFact(I.access.ev, 'ev', 'ev')])
    ]));

    /* ---- 入場とチケット: the three ways as stops on a line down the page, each under the time one has to act by */
    var tk = I.tickets;
    var booths = el('table', { class: 'gd-table' }, [
      el('thead', { class: 'vh' }, el('tr', null, [el('th', { scope: 'col', text: tk.colBooth }), el('th', { scope: 'col', text: tk.colShows })])),
      el('tbody', null, tk.booths.map(function (b) { return el('tr', null, [el('th', { scope: 'row', text: b[0] }), el('td', null, [icon('arrow', 'to'), b[1]])]); }))
    ]);
    box.appendChild(infoSection('tickets', 'ticket', say('acc-tickets'), [
      el('p', { class: 'gd-lead' }, rich(tk.lead)),
      el('ol', { class: 'gd-ways' }, tk.ways.map(function (w, i) {
        return el('li', null, [
          el('p', { class: 'gd-when', text: w.when }),
          el('h3', { text: ft(['admission', i, 'title'], F.admission[i].title) }),
          el('p', null, rich(w.say)),
          w.booths ? booths : null,
          w.booths && map.hasFacility('ticket') ? infoLink(tk.boothsMap, function () { showFacilityOnMap('ticket'); }) : null,
          w.must ? el('div', { class: 'gd-must k-must' }, [kindWord('must'), el('p', null, rich(w.must))]) : null
        ]);
      })),
      // the stage tab: the button names what one sees there first, the link goes down that tab to its notes
      el('div', { class: 'btn-row' }, el('button', { type: 'button', class: 'btn', on: { click: function () { go('stage'); } } }, [icon('clock'), tk.stage])),
      infoLink(tk.stageNotes, function () { go('stage'); scrollToPanel('stage-notes'); })
    ]));

    /* ---- テーマ: the festival's own words as printed, set as a text to read, the logo above them (its picture is the
       home's: the single file then holds it once). In English the overlay's translation; the name stays "Canvas" */
    var logo = $('#hero-logo');
    box.appendChild(infoSection('theme', 'palette', say('acc-theme', { t: ft(['meta', 'theme'], F.meta.theme) }), el('div', { class: 'gd-theme' }, [
      logo ? el('img', { class: 'gd-logo', src: logo.getAttribute('src'), width: logo.getAttribute('width'), height: logo.getAttribute('height'), alt: '' }) : null,
      el('p', { class: 'gd-theme-lead', text: ft(['theme', 'lead'], F.theme.lead) }),
      F.theme.body.map(function (t, i) { return el('p', { text: ft(['theme', 'body', i], t) }); }),
      el('div', { class: 'gd-poster' }, [el('h3', { text: ft(['theme', 'posterTitle'], F.theme.posterTitle) }), el('p', { text: ft(['theme', 'poster'], F.theme.poster) })])
    ])));

    /* ---- このガイドについて: a colophon. Where the guide comes from (the home no longer says it), what it leaves out,
       where the favourites are kept */
    var ab = I.about;
    box.appendChild(infoSection('about', 'doc', say('acc-about'), el('div', { class: 'gd-colophon' }, [
      el('p', { class: 'gd-first' }, ab.first.map(function (t) { return el('span', { text: t }); })),
      el('dl', null, ab.rows.map(function (r) { return el('div', null, [el('dt', { text: r[0] }), el('dd', null, keepWhole(r[1], ft(['meta', 'title'], F.meta.title)))]); })),
      // what the guide leaves out, only when the data lists it (the official guide's data lists nothing)
      ab.missing && ab.missing.length ? el('h3', { text: ab.missingTitle }) : null,
      ab.missing && ab.missing.length ? el('ul', { class: 'gd-list' }, ab.missing.map(function (t) { return el('li', { text: t }); })) : null,
      el('p', { class: 'gd-fav', id: 'fav-note', text: favNote() }),
      el('p', { id: 'visit-note', text: visitNote() }),
      // the home's opening once more (opening.js shows the button and plays it; without that file it stays hidden)
      el('div', { class: 'btn-row' }, el('button', { type: 'button', class: 'btn', id: 'replay-opening', hidden: true }, [icon('palette'), say('replayOpening')]))
    ])));

    /* ---- the index under the title and the strip that stays at the top: the same short names, in the same order */
    function partLinks() {
      return el('ol', null, INFO_PARTS.map(function (p) {
        return el('li', null, el('a', { href: '#panel-' + p, 'data-part': p }, el('span', { text: I.index.names[p] })));
      }));
    }
    var index = clear($('#info-index')), jump = clear($('#info-jump'));
    index.setAttribute('aria-label', I.index.label);
    index.appendChild(partLinks());
    jump.setAttribute('aria-label', I.index.jump);
    jump.appendChild(el('div', { class: 'gd-jump-in' }, [
      el('button', { type: 'button', class: 'gd-top', 'aria-label': I.index.top, on: { click: infoToTop } }, icon('up')),
      partLinks()
    ]));
    infoListeners.forEach(function (fn) { try { fn(); } catch (e) { /* not the page's own part */ } });
    infoSpy();
  }
  // back to the top of the page from the strip: the title takes the focus, so reading goes on from there
  function infoToTop() {
    var v = $('#v-info'), t = $('#info-title');
    panelLeave();
    try { v.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); } catch (e) { v.scrollTop = 0; }
    t.setAttribute('tabindex', '-1');
    try { t.focus({ preventScroll: true }); } catch (e2) { t.focus(); }
  }
  /* The strip shows once the index has left the screen, and marks the section one is reading (the last whose top has
     passed a line a little under the strip; at the page's foot the last section, which may never reach that line). */
  var infoNow = null, infoAtTop = true;
  function infoSpy() {
    var v = $('#v-info'), jump = $('#info-jump'), index = $('#info-index');
    if (v.hidden || !jump.firstChild) return;
    var top = v.getBoundingClientRect().top;
    infoAtTop = index.getBoundingClientRect().bottom - top >= 8;
    jump.classList.toggle('on', !infoAtTop);
    var now = INFO_PARTS[0];
    INFO_PARTS.forEach(function (p) { var s = doc.getElementById('panel-' + p); if (s && s.getBoundingClientRect().top - top < 120) now = p; });
    if (v.scrollTop + v.clientHeight >= v.scrollHeight - 4) now = INFO_PARTS[INFO_PARTS.length - 1];
    // the address follows once the page has stood still for a moment (a glide passes other sections on its way)
    if (location.hash !== '#' + (infoAtTop ? 'info' : 'info-' + now) || !infoShown()) {
      window.clearTimeout(infoFollowTimer);
      infoFollowTimer = window.setTimeout(infoFollow, 300);
    }
    if (now === infoNow) return;
    infoNow = now;
    $$('a', jump).forEach(function (a) {
      if (a.getAttribute('data-part') !== now) { a.removeAttribute('aria-current'); return; }
      a.setAttribute('aria-current', 'location');
      // the strip scrolls sideways by itself, so that the marked name stands clear of the fade at the list's left
      // edge and the end of the name before it shows (both are measured from the bar, which holds the arrow too)
      var ol = a.parentNode.parentNode;
      ol.scrollLeft = a.parentNode.offsetLeft - ol.offsetLeft - 40;
    });
  }
  (function () {
    var v = $('#v-info'), waiting = false;
    function later() { if (waiting) return; waiting = true; window.requestAnimationFrame(function () { waiting = false; infoSpy(); }); }
    v.addEventListener('scroll', later, { passive: true });
    window.addEventListener('resize', later);
    // a tap on a name in the index or the strip, or on a pointer in the text: a second tap on the same name has to
    // work as well, and the address does not change then
    v.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a[data-part]') : null;
      if (!a) return;
      e.preventDefault();
      goInfoPart(a.getAttribute('data-part'));
    });
    // a name that takes the focus is brought into its row, clear of the row's faded ends: the strip, and on a low
    // screen the index, are one row that moves sideways (the browser does not always move it for the keyboard)
    v.addEventListener('focusin', function (e) {
      var a = e.target.closest ? e.target.closest('#info-index a, #info-jump a') : null;
      if (!a) return;
      var ol = a.parentNode.parentNode, r = a.getBoundingClientRect(), o = ol.getBoundingClientRect();
      if (r.left < o.left + 12) ol.scrollLeft -= o.left + 12 - r.left;
      else if (r.right > o.right - 30) ol.scrollLeft += r.right - o.right + 30;
    });
  })();

  /* ---------------------------------------------------------------- route guidance */
  // An approximate walking route found on a coarse grid of the redrawn plans.
  // Stairs and lifts that sit above each other in the plans join the floors.
  var nav = (function () {
    var N = M.nav;
    if (!N || !N.floors || !N.entrances || !window.atob || !window.Float64Array) return null;
    var keys = M.building.floors.filter(function (k) { return !!N.floors[k]; });
    var CS = N.cell, G = {}, total = 0, linkMap = {}, inited = false;
    var PEN = [0, 1.5, 0.45, 0];
    var DC = [1, -1, 0, 0, 1, 1, -1, -1], DR = [0, 0, 1, -1, 1, -1, 1, -1];
    var LINK_COST = { stairs: 50, ev: 110 }, LINK_COST_EV = { stairs: 1500, ev: 30 };
    // what one cell on drawn steps, or on the flights of a staircase, costs more when the lift comes first
    var STEP_PEN = 40;

    function init() {
      if (inited) return;
      inited = true;
      keys.forEach(function (k) {
        var f = N.floors[k], nx = f.nx, ny = f.ny, n = nx * ny, bin = window.atob(f.bits);
        var walk = new Uint8Array(n), clr = new Uint8Array(n), step = new Uint8Array(n), i, c, r, dc, dr, hit;
        for (i = 0; i < n; i++) walk[i] = (bin.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1;
        if (f.steps) {
          var sbin = window.atob(f.steps);
          for (i = 0; i < n; i++) step[i] = (sbin.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1;
        }
        // clearance: 1 = touches a wall, 2 = one cell away from one, 3 = further
        for (r = 0; r < ny; r++) for (c = 0; c < nx; c++) {
          if (!walk[r * nx + c]) continue;
          hit = false;
          for (dr = -1; dr <= 1 && !hit; dr++) for (dc = -1; dc <= 1; dc++) {
            var cc = c + dc, rr = r + dr;
            if (cc < 0 || rr < 0 || cc >= nx || rr >= ny || !walk[rr * nx + cc]) { hit = true; break; }
          }
          clr[r * nx + c] = hit ? 1 : 3;
        }
        for (r = 1; r < ny - 1; r++) for (c = 1; c < nx - 1; c++) {
          if (clr[r * nx + c] !== 3) continue;
          hit = false;
          for (dr = -1; dr <= 1 && !hit; dr++) for (dc = -1; dc <= 1; dc++) if (clr[(r + dr) * nx + c + dc] === 1) { hit = true; break; }
          if (hit) clr[r * nx + c] = 2;
        }
        G[k] = { key: k, x0: f.x0, y0: f.y0, nx: nx, ny: ny, walk: walk, clr: clr, step: step, base: total };
        total += n;
      });
      (N.links || []).forEach(function (l) {
        var a = nodeNear(l.a[0], l.a[1], l.a[2], 2), b = nodeNear(l.b[0], l.b[1], l.b[2], 2);
        if (a < 0 || b < 0) return;
        (linkMap[a] = linkMap[a] || []).push({ to: b, t: l.t });
        (linkMap[b] = linkMap[b] || []).push({ to: a, t: l.t });
      });
    }
    function gridOf(node) {
      for (var i = keys.length - 1; i >= 0; i--) if (node >= G[keys[i]].base) return G[keys[i]];
      return null;
    }
    function nodeNear(k, x, y, maxR) {
      var g = G[k]; if (!g) return -1;
      var c0 = Math.floor((x - g.x0) / CS), r0 = Math.floor((y - g.y0) / CS), best = -1, bd = Infinity;
      for (var rad = 0; rad <= maxR; rad++) {
        for (var r = r0 - rad; r <= r0 + rad; r++) {
          if (r < 0 || r >= g.ny) continue;
          for (var c = c0 - rad; c <= c0 + rad; c++) {
            if (c < 0 || c >= g.nx || Math.max(Math.abs(r - r0), Math.abs(c - c0)) !== rad || !g.walk[r * g.nx + c]) continue;
            var dx = g.x0 + (c + 0.5) * CS - x, dy = g.y0 + (r + 0.5) * CS - y, d = dx * dx + dy * dy;
            if (d < bd) { bd = d; best = g.base + r * g.nx + c; }
          }
        }
        if (best >= 0 && rad >= 1) break;
      }
      return best;
    }
    function endNodes(spec) {
      var out = [];
      if (!spec) return out;
      if (spec.place) {
        (own(N.entrances, spec.place) || []).forEach(function (e) {
          e.pts.forEach(function (p) { var n = nodeNear(e.f, p[0], p[1], 3); if (n >= 0 && out.indexOf(n) < 0) out.push(n); });
        });
      } else if (spec.feat && own(N.feats, spec.feat)) {
        var fp = own(N.feats, spec.feat), nf = nodeNear(fp[0], fp[1], fp[2], 3);
        if (nf >= 0) out.push(nf);
      } else if (spec.floor) {
        var np = nodeNear(spec.floor, spec.x, spec.y, spec.r || 12);
        if (np >= 0) out.push(np);
      }
      return out;
    }
    function search(sources, targets, evFirst) {
      var dist = new Float64Array(total), prev = new Int32Array(total), done = new Uint8Array(total), isT = new Uint8Array(total), i;
      for (i = 0; i < total; i++) { dist[i] = Infinity; prev[i] = -1; }
      var hN = new Int32Array(2048), hD = new Float64Array(2048), hs = 0;
      function push(n, d) {
        if (hs === hN.length) { var a = new Int32Array(hs * 2); a.set(hN); hN = a; var b = new Float64Array(hs * 2); b.set(hD); hD = b; }
        var j = hs++;
        while (j > 0) { var p = (j - 1) >> 1; if (hD[p] <= d) break; hN[j] = hN[p]; hD[j] = hD[p]; j = p; }
        hN[j] = n; hD[j] = d;
      }
      function pop() {
        var top = hN[0]; hs--;
        if (hs > 0) {
          var n = hN[hs], d = hD[hs], j = 0;
          for (;;) {
            var l = 2 * j + 1; if (l >= hs) break;
            var m = l + 1 < hs && hD[l + 1] < hD[l] ? l + 1 : l;
            if (hD[m] >= d) break;
            hN[j] = hN[m]; hD[j] = hD[m]; j = m;
          }
          hN[j] = n; hD[j] = d;
        }
        return top;
      }
      for (i = 0; i < targets.length; i++) isT[targets[i]] = 1;
      for (i = 0; i < sources.length; i++) if (dist[sources[i]] > 0) { dist[sources[i]] = 0; push(sources[i], 0); }
      var cost = evFirst ? LINK_COST_EV : LINK_COST, stepPen = evFirst ? STEP_PEN : 0, goal = -1;
      while (hs > 0) {
        var u = pop();
        if (done[u]) continue;
        done[u] = 1;
        if (isT[u]) { goal = u; break; }
        var g = gridOf(u), nx = g.nx, ny = g.ny, idx = u - g.base, c = idx % nx, r = (idx - c) / nx, du = dist[u], w = g.walk, cl = g.clr, st = g.step;
        for (var k = 0; k < 8; k++) {
          var dc = DC[k], dr = DR[k], cc = c + dc, rr = r + dr;
          if (cc < 0 || rr < 0 || cc >= nx || rr >= ny) continue;
          var vi = rr * nx + cc;
          if (!w[vi]) continue;
          if (dc && dr && !(w[r * nx + cc] && w[rr * nx + c])) continue;
          var v = g.base + vi;
          if (done[v]) continue;
          var nd = du + (dc && dr ? 1.4142 : 1) * (1 + PEN[cl[vi]]) + (st[vi] ? stepPen : 0);
          if (nd < dist[v]) { dist[v] = nd; prev[v] = u; push(v, nd); }
        }
        var ls = linkMap[u];
        if (ls) for (var j = 0; j < ls.length; j++) {
          var v2 = ls[j].to, nd2 = du + cost[ls[j].t];
          if (!done[v2] && nd2 < dist[v2]) { dist[v2] = nd2; prev[v2] = u; push(v2, nd2); }
        }
      }
      if (goal < 0) return null;
      var path = [];
      for (var n = goal; n >= 0; n = prev[n]) path.push(n);
      path.reverse();
      return path;
    }
    // Can a straight line run between two cells while it keeps clear of everything closer to a wall than `need`?
    // The line is tested with a margin of a third of a cell, so that it cannot clip the corner of a room
    // or the jamb of a door between two samples.
    // sm (lift-first only): cells of drawn steps that a straightened line keeps off, as the search itself does
    function lineClear(g, a, b, need, sm) {
      var nx = g.nx, ax = a % nx + 0.5, ay = (a - a % nx) / nx + 0.5, bx = b % nx + 0.5, by = (b - b % nx) / nx + 0.5;
      var dx = bx - ax, dy = by - ay, n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) * 2.5), M = 0.3, clr = g.clr;
      for (var i = 1; i < n; i++) {
        var x = ax + dx * i / n, y = ay + dy * i / n;
        var c0 = Math.floor(x - M), c1 = Math.floor(x + M), r0 = Math.floor(y - M) * nx, r1 = Math.floor(y + M) * nx;
        if (clr[r0 + c0] < need || clr[r0 + c1] < need || clr[r1 + c0] < need || clr[r1 + c1] < need) return false;
        if (sm && (sm[r0 + c0] || sm[r0 + c1] || sm[r1 + c0] || sm[r1 + c1])) return false;
      }
      return true;
    }
    function smooth(g, cells, sm) {
      if (cells.length < 3) return cells.slice();
      var out = [cells[0]], i = 0;
      while (i < cells.length - 1) {
        var j = i + 1, need = Math.min(2, g.clr[cells[i]], g.clr[cells[i + 1]]), miss = 0;
        for (var k = i + 2; k < cells.length; k++) {
          need = Math.min(need, g.clr[cells[k]]);
          if (lineClear(g, cells[i], cells[k], need, sm)) { j = k; miss = 0; } else if (++miss > 14) break;
        }
        out.push(cells[j]);
        i = j;
      }
      return out;
    }
    function linkType(a, b) {
      var ls = linkMap[a] || [];
      for (var i = 0; i < ls.length; i++) if (ls[i].to === b) return ls[i].t;
      return 'stairs';
    }
    function route(from, to, evFirst) {
      init();
      var s = endNodes(from), t = endNodes(to);
      if (!s.length || !t.length) return null;
      var path = search(s, t, !!evFirst);
      if (!path) return null;
      var segs = [], links = [], cur = null;
      for (var i = 0; i < path.length; i++) {
        var g = gridOf(path[i]);
        if (!cur || cur.g !== g) {
          if (cur) links.push({ t: linkType(path[i - 1], path[i]), from: cur.g.key, to: g.key, up: keys.indexOf(g.key) > keys.indexOf(cur.g.key) });
          cur = { g: g, cells: [] };
          segs.push(cur);
        }
        cur.cells.push(path[i] - g.base);
      }
      // Drawn steps that the way crosses on a floor. The flights of the stairs that it takes to the next floor
      // are no part of that: they are named as a step of their own.
      var stepFloors = [], stepCells = 0;
      segs.forEach(function (sg, si) {
        var sm = sg.g.step, cs = sg.cells, a = 0, b = cs.length, cnt = 0;
        if (si > 0 && links[si - 1].t === 'stairs') while (a < b && sm[cs[a]]) a++;
        if (si < links.length && links[si].t === 'stairs') while (b > a && sm[cs[b - 1]]) b--;
        for (var ci = a; ci < b; ci++) if (sm[cs[ci]]) cnt++;
        if (cnt >= 2) { stepCells += cnt; if (stepFloors.indexOf(sg.g.key) < 0) stepFloors.push(sg.g.key); }
      });
      // A floor that is only passed on the way up or down the same stairs or lift is no part of its own:
      // the two links around it become one, which remembers the floor in `via`.
      for (var q = 1; q < segs.length - 1;) {
        if (segs[q].cells.length <= 16 && links[q - 1].t === links[q].t && links[q - 1].up === links[q].up) {
          links[q - 1] = { t: links[q].t, from: links[q - 1].from, to: links[q].to, up: links[q].up, via: (links[q - 1].via || []).concat([segs[q].g.key]) };
          links.splice(q, 1);
          segs.splice(q, 1);
        } else q++;
      }
      var out = segs.map(function (sg) {
        // with the lift first, a line drawn straight over drawn steps would show a way the search kept off
        var g = sg.g, cells = smooth(g, sg.cells, evFirst ? g.step : null), pts = [], bb = [Infinity, Infinity, -Infinity, -Infinity];
        cells.forEach(function (ci) {
          var c = ci % g.nx, x = g.x0 + (c + 0.5) * CS, y = g.y0 + ((ci - c) / g.nx + 0.5) * CS;
          pts.push(x, y);
          if (x < bb[0]) bb[0] = x; if (x > bb[2]) bb[2] = x; if (y < bb[1]) bb[1] = y; if (y > bb[3]) bb[3] = y;
        });
        return { floor: g.key, pts: pts, bb: bb, cells: sg.cells.length };
      });
      return {
        segs: out, links: links, same: path.length === 1, stepCells: stepCells, stepFloors: stepFloors,
        stairs: links.filter(function (l) { return l.t === 'stairs'; }).length,
        ev: links.filter(function (l) { return l.t === 'ev'; }).length
      };
    }
    return {
      route: route,
      hasPlace: function (id) { var e = own(N.entrances, id); return !!(e && e.length); },
      hasFeat: function (id) { return !!own(N.feats, id); },
      placeFloor: function (id) { var e = own(N.entrances, id); return e && e.length ? e[0].f : null; },
      walkableNear: function (k, x, y) { init(); return nodeNear(k, x, y, 8) >= 0; }
    };
  })();

  /* ---------------------------------------------------------------- map engine */
  var map = (function () {
    var svg = $('#map'), vp = $('#vp'), wrap = $('#map-wrap');
    var B = M.building, C = M.campus || null;
    var mode = 'building', floor = B.defaultFloor || '1F';
    var size = { w: 0, h: 0 };
    var view = { s: 1, x: 0, y: 0 };
    var layers = {};
    var built = false, ready = false, readyQueue = [];
    var featIndex = Object.create(null);
    var placeFeat = Object.create(null);
    // the places whose projects stand in a box of their own while it rains (a shape with wx 'rain' and the place:
    // 4A and 4B in 第1体育館, build/extras.py)
    var rainBox = Object.create(null);
    var facilityIndex = Object.create(null);
    var selected = null, facility = null, sheetInset = 0, sheetInsetR = 0;
    var legendBox = null, legendBtn = null;     // the 凡例 panel and its button (buildLegend)
    var anim = null, lodScale = 0, raf = 0, dirty = false, RANK_TOP = 9;
    /* What the controls take of the map when the whole plan is fitted into it. Upright: the two rows of the bar at
       the top and the buttons at the bottom. Low and wide (a phone held sideways, see measure()): only the first
       row is kept clear above the plan, which stands between the zoom buttons on the left and the column of floor
       buttons on the right. */
    var wide = false, routing = false;
    var FIT_PAD = { t: 108, r: 14, b: 72, l: 14 }, FIT_PAD_WIDE = { t: 60, r: 78, b: 12, l: 66 };
    function basePad() {
      if (!wide) return FIT_PAD;
      // the campus map has no floor buttons
      return mode === 'campus' ? { t: FIT_PAD_WIDE.t, r: FIT_PAD.r, b: FIT_PAD_WIDE.b, l: FIT_PAD_WIDE.l } : FIT_PAD_WIDE;
    }
    // the same with an open sheet taken off: it lies below, or stands as a panel on the right
    function fitPad() {
      var p = basePad();
      return { t: p.t, r: p.r + sheetInsetR, b: p.b + sheetInset, l: p.l };
    }
    /* The bands in which the controls stand, for what is brought into view for the visitor (a place, a part of a
       route): it keeps out of them altogether. Upright these are the bar at the top (one row while the route sheet
       is open), the zoom buttons on the left and the floor buttons at the bottom. */
    function clearPad() {
      var p = wide ? basePad() : { t: routing ? 60 : 106, r: 8, b: 68, l: 66 };
      return { t: p.t, r: p.r + sheetInsetR, b: p.b + sheetInset, l: p.l };
    }

    var Z = { ground: 0, yard: 0, lawn: 1, walkway: 2, steps: 3, floor: 4, closed: 5, water: 6, room: 6, venue: 6, facility: 6, wc: 7, wc_acc: 7, ev: 7, stairs: 7, zone: 8, stall: 8, bldg: 9, wall: 9, opening: 10 };
    // The campus is painted kind by kind from the ground up (czOf). Trees lie above the lawns, the field and the courts,
    // as the woods stand on them in the print, and below paving, roads, steps and buildings, which cut through the edges
    // of the woods. A shape whose data names a kind in 'over' (a row of trees that the print draws in front of a road or
    // of a wall) is painted just above that kind.
    var CZ = { ground: 0, grass: 1, water: 2, field: 2, court: 3, trees: 4, pave: 5, road: 5, steps: 6, bwall: 7, building: 8, area: 9, route: 10 };
    var TAPPABLE = { room: 1, venue: 1, facility: 1, closed: 1, wc: 1, wc_acc: 1, ev: 1, lawn: 1 };
    // areas without walls: the name of one may stand anywhere on it (see nudge)
    var OPEN_AREA = { lawn: 1 };
    var FACILITY_KINDS = { wc: ['wc', 'wc_acc'], wc_acc: ['wc_acc'], ev: ['ev'], info: ['info'], ticket: ['ticket'] };

    function ringsToD(rings) {
      var d = '';
      for (var r = 0; r < rings.length; r++) {
        var a = rings[r];
        for (var i = 0; i < a.length; i += 2) d += (i ? 'L' : 'M') + a[i] + ' ' + a[i + 1];
        d += 'Z';
      }
      return d;
    }
    // does the edge of the shape f (or the line f) run through the middle of the line a?
    function liesOn(a, f) {
      var n = a.length, mx = (a[0] + a[n - 2]) / 2, my = (a[1] + a[n - 1]) / 2;
      function near(q, closed) {
        for (var i = 0; i + 3 < q.length + (closed ? 2 : 0); i += 2) {
          var x1 = q[i], y1 = q[i + 1], x2 = q[(i + 2) % q.length], y2 = q[(i + 3) % q.length];
          var dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy;
          var t = L ? Math.max(0, Math.min(1, ((mx - x1) * dx + (my - y1) * dy) / L)) : 0;
          if (Math.hypot(mx - x1 - t * dx, my - y1 - t * dy) < 2.5) return true;
        }
        return false;
      }
      return f.p ? f.p.some(function (r) { return near(r, true); }) : near(f.l, false);
    }
    function lineToD(a) {
      var d = '';
      for (var i = 0; i < a.length; i += 2) d += (i ? 'L' : 'M') + a[i] + ' ' + a[i + 1];
      return d;
    }
    function bboxOf(f) {
      if (f._bb) return f._bb;
      var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      function eat(a) { for (var i = 0; i < a.length; i += 2) { if (a[i] < x0) x0 = a[i]; if (a[i] > x1) x1 = a[i]; if (a[i + 1] < y0) y0 = a[i + 1]; if (a[i + 1] > y1) y1 = a[i + 1]; } }
      if (f.p) f.p.forEach(eat); else if (f.l) eat(f.l); else if (f.a) { x0 = f.a[0] - 14; x1 = f.a[0] + 14; y0 = f.a[1] - 14; y1 = f.a[1] + 14; }
      return (f._bb = [x0, y0, x1, y1]);
    }
    // the box of a pin's symbol as drawn, in the units of the map (its extent is in pixels on screen)
    function pinBox(p) {
      var e = p.ext, s = view.s, ox = p.ox || 0, oy = p.oy || 0;
      return [p.x + (e[0] + ox) / s, p.y + (e[1] + oy) / s, p.x + (e[2] + ox) / s, p.y + (e[3] + oy) / s];
    }
    function centerOf(f) {
      if (f.c) return f.c;
      if (f.a) return f.a;
      var b = bboxOf(f);
      return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
    }
    /* The width of a line of label text, in em. A Japanese character takes one em. Latin letters and digits differ
       a lot (a W is three times as wide as an l): each is measured once in the bold face of the page, and where the
       browser cannot measure, it is estimated by kind of letter. */
    var latinEm = Object.create(null), measureCtx;
    function latinWidth(ch) {
      if (latinEm[ch] != null) return latinEm[ch];
      var w = 0;
      if (measureCtx === undefined) {
        try { measureCtx = doc.createElement('canvas').getContext('2d') || null; } catch (e) { measureCtx = null; }
      }
      if (measureCtx) {
        try {
          measureCtx.font = '700 100px ' + (window.getComputedStyle(doc.body).fontFamily || 'sans-serif');
          w = measureCtx.measureText(ch).width / 100;
        } catch (e2) { w = 0; }
      }
      if (!(w > 0.05 && w < 2)) {
        w = ch === ' ' ? 0.32 : 'WM@%'.indexOf(ch) >= 0 ? 0.95 : 'mw'.indexOf(ch) >= 0 ? 0.85 : /[A-Z&]/.test(ch) ? 0.74
          : /[0-9]/.test(ch) ? 0.6 : /[ijlI.,:;!|'()\[\]\/-]/.test(ch) ? 0.36 : 0.6;
      }
      return (latinEm[ch] = w);
    }
    function emWidth(s) {
      var w = 0;
      for (var i = 0; i < s.length; i++) {
        var c = s.charCodeAt(i);
        w += c < 0x80 ? latinWidth(s.charAt(i)) * 1.04 : (c >= 0xff61 && c <= 0xff9f ? 0.55 : 1.02);
      }
      return w;
    }
    function widest(lines) { var em = 0; lines.forEach(function (ln) { em = Math.max(em, emWidth(ln)); }); return em; }
    // The web font has arrived (or another face took its place): the widths are measured again.
    function remeasure() {
      latinEm = Object.create(null);
      var any = false;
      var all = [];
      for (var k in layers) all.push(layers[k]);
      all.concat(copyLayers).forEach(function (Lr) {
        (Lr.labels || []).forEach(function (lb) {
          if (!Lr.copy) any = true;
          // a room's candidates anew: in English which lines are split (splitLong) depends on the widths too, so a
          // fresh page and one switched to English after the fonts came in lay out the same (Gym 3 / Stage shows)
          if (lb.cands && lb.f) { lb.cands = Lr.copy ? W.as('ja', function () { return labelCandidates(lb.f); }) : labelCandidates(lb.f); lb.cur = -1; }
          else if (lb.cands) lb.cands.forEach(function (c) { c.em = candEm(c); });
          else if (lb.lines) lb.em = widest(lb.lines);
        });
      });
      if (any && ready) relayout();
      // a copy of the map is drawn again by its owner (mapCopy)
      copies.forEach(function (c) { if (c.onStale) c.onStale(); });
    }
    try {
      if (doc.fonts && doc.fonts.addEventListener) doc.fonts.addEventListener('loadingdone', remeasure);
    } catch (e) { /* the estimate made at the start stays */ }

    /* ---- build */
    // the lines of a name of map.js as drawn: in English the short form of each line, an item a line (short_lines)
    function drawnLines(list) {
      if (!inEn()) return list.slice();
      var out = [];
      list.forEach(function (s) { out = out.concat(mapLines(s)); });
      return out;
    }
    /* In English a long line of words may also stand as two lines, broken at the space nearest its middle: a choice
       given after the one-line form of the same candidate (layoutLabel takes the first that fits). */
    /* A long English line in two: after the colon of a title first (Autumn Tea Ceremony: / A Once-in-a-Lifetime
       Encounter), else at the space nearest its middle where a line can end: not after a one-letter word or an
       article (Take the Challenge: Be / a 1st-Year …), not before ♡ (it belongs to the word before it). */
    function canBreak(ln, k) {
      var before = ln.slice(0, k).split(' ').pop();
      return ln.charAt(k + 1) !== '\u2661' && before.length > 1 && !/^(an|the)$/i.test(before);
    }
    function splitLong(c) {
      var out = [];
      for (var j = 0; j < c.lines.length; j++) {
        var ln = c.lines[j], mid = ln.length / 2, at = -1, colon = ln.indexOf(': ');
        if (emWidth(ln) < 7) continue;
        for (var k = 0; k < ln.length; k++) if (ln.charAt(k) === ' ' && canBreak(ln, k) && (at < 0 || Math.abs(k - mid) < Math.abs(at - mid))) at = k;
        var ats = colon > 0 ? [colon + 1] : [];
        if (at > 0 && at !== colon + 1) ats.push(at);
        ats.forEach(function (a) {
          var lines = c.lines.slice(0, j).concat([ln.slice(0, a), ln.slice(a + 1)], c.lines.slice(j + 1));
          var sub = [];
          c.sub.forEach(function (x) { if (x < j) sub.push(x); else if (x === j) sub.push(j, j + 1); else sub.push(x + 1); });
          out.push({ lines: lines, sub: sub, minW: c.minW });
        });
      }
      return out;
    }
    /* The names of a box that stands in another place in the rain (4A, 4B in 第1体育館): its projects, without the name
       of the place they have left. The boxes stand side by side and are the same size: each name is measured as wide as
       the widest of all of them (peers), so that the boxes show their names at one size (a longer title would make its
       own smaller). */
    function boxNames(id) {
      var projs = projsByPlace[id] || [], orgs = [];
      // (in English the short form of a group and the English title; a long line may stand as two, as in a room)
      projs.forEach(function (p) { var o = orgShort(p); if (orgs.indexOf(o) < 0) orgs.push(o); });
      if (!projs.length) return [];
      var cands = [];
      if (projs.length === 1) cands.push({ lines: [orgs[0], pjt(projs[0], 'title')], sub: [1], minW: 80 });
      cands.push({ lines: [joinItems(orgs)], sub: [] });
      if (inEn()) {
        var all = [];
        cands.forEach(function (c) { all.push(c); all = all.concat(splitLong(c)); });
        cands = all;
      }
      return cands;
    }
    function boxCands(id) {
      var cands = boxNames(id), others = [];
      for (var b in rainBox) if (b !== id) others.push(boxNames(b));
      cands.forEach(function (c, i) {
        c.peers = [c.lines];
        others.forEach(function (o) { if (o[i] && o[i].lines.length === c.lines.length) c.peers.push(o[i].lines); });
        c.em = candEm(c);
      });
      return cands;
    }
    function candEm(c) {
      if (!c.peers) return widest(c.lines);
      var em = 0;
      c.peers.forEach(function (ls) { em = Math.max(em, widest(ls)); });
      return em;
    }
    function labelCandidates(f) {
      var cands = [];
      var pl = f.pl ? placeById[f.pl] : null;
      var projs = pl ? (projsByPlace[pl.id] || []) : [];
      var lines = f.n ? drawnLines(f.n) : null;
      // (a shape named with nf for the groups of its place says nothing once no project is left there: the place's name)
      if (f.nf && !projs.length) lines = null;
      if (pl && projs.length && !pl.kind) {
        var orgs = [], jaOrgs = [];
        // (in English the short form of a group: orgShort)
        projs.forEach(function (p) {
          var o = orgShort(p);
          if (orgs.indexOf(o) < 0) orgs.push(o);
          if (jaOrgs.indexOf(p.org) < 0) jaOrgs.push(p.org);
        });
        var num = plt(pl, 'short') || plt(pl, 'name');
        if (f.wx) return boxCands(pl.id);
        // nf: the shape's own name lines come first, as one name (教員室前ロビー: 情報科 / 生徒会・体連, the words of the
        // pamphlet's mark there, which build/lobby.py writes); the names of its projects follow where they do not fit.
        // Only while those words still name the groups of its projects (each word the start of one group's name, every
        // group named): otherwise the place is named from its projects, as a room is. The test is made on the Japanese
        // words of both, in either language; in English the lines drawn are their English (drawnLines).
        if (lines && f.nf) {
          var words = f.n.join('・').split('・'), starts = function (o, w) { return o.indexOf(w) === 0; };
          if (jaOrgs.every(function (o) { return words.some(function (w) { return starts(o, w); }); }) &&
              words.every(function (w) { return jaOrgs.some(function (o) { return starts(o, w); }); })) cands.push({ lines: lines, sub: [], whole: true });
          else lines = null;
        }
        if (projs.length === 1) cands.push({ lines: [orgs[0], pjt(projs[0], 'title'), num], sub: [1, 2], minW: 150 });
        cands.push({ lines: orgs.concat([num]), sub: [orgs.length] });
        if (orgs.length > 1) cands.push({ lines: [joinItems(orgs), num], sub: [1] });
        if (lines) cands.push({ lines: lines, sub: lines.length > 1 ? [lines.length - 1] : [], whole: f.nf ? true : undefined });
        var others = orgs.length > 1 ? (inEn() ? ' & more' : ' 他') : '';
        cands.push({ lines: [orgs[0] + others, num], sub: [1] });
        // one name alone for several groups says that there are others (教員室前ロビー: 情報科 他; Info Studies & more)
        cands.push({ lines: [/^\d+$/.test(num) ? num : orgs[0] + others], sub: [] });
      } else if (lines) {
        cands.push({ lines: lines, sub: [] });
        if (lines.length > 1) cands.push({ lines: [lines[0]], sub: [] });
        if (f.s) cands.push({ lines: [mapName(f.s, 'short')], sub: [] });
      } else if (pl) {
        cands.push({ lines: [plt(pl, 'short') || plt(pl, 'name')], sub: [] });
      }
      if (inEn()) {
        var all = [];
        // (a shape's own name lines (nf) are one glossary name each, already a line apiece: such a name is not broken
        // in two (Student / Council); where they do not fit, the shorter forms after them are tried)
        cands.forEach(function (c) { all.push(c); if (!c.whole) all = all.concat(splitLong(c)); });
        cands = all;
      }
      cands.forEach(function (c) { c.em = widest(c.lines); });
      return cands;
    }
    function iconShapes(name) { return ICONS[name].map(function (p) { return typeof p === 'string' ? sv('path', { d: p }) : sv(p[0], p[1]); }); }
    function makeLabel(f, cls) {
      var cands = labelCandidates(f);
      /* A toilet shows the toilet pictogram where the plan writes WC: a man and a woman, or a woman alone where it
         says 女子. Below 13 px the same in plain shapes (layoutLabel picks one); the room's colour says the rest. */
      if (f.k === 'wc') {
        var cw = f.c || centerOf(f), bw = bboxOf(f), women = facilityTag(f) === '女子';
        // in white, the man on the blue half of the room and the woman on the red (app.css)
        var full = sv('g', null, iconShapes(women ? 'wcw' : 'wc')), plain = sv('g', null, iconShapes(women ? 'wcw' : 'wcs'));
        var pg = sv('g', { class: 'lbl-ico pict' }, [full, plain]);
        // data-lbl names the room, as on a text label, so that the checks of labels inside rooms still find the toilets
        return { g: sv('g', { 'data-lbl': f.i }, pg), text: pg, icon: true, pict: [full, plain], cands: [], x: cw[0], y: cw[1], w: f.lw || (bw[2] - bw[0]), h: f.lh || (bw[3] - bw[1]), rot: 0, rank: 7 };
      }
      if (f.ic && ICONS[f.ic]) {
        var c0 = f.c || centerOf(f), b0 = bboxOf(f);
        // the wheelchair of an accessible toilet stands on the toilet colour
        var ig = sv('g', { class: 'lbl-ico' + (f.k === 'wc_acc' ? ' on-wc' : '') }, iconShapes(f.ic));
        return { g: sv('g', null, ig), text: ig, icon: true, cands: [], x: c0[0], y: c0[1], w: f.lw || (b0[2] - b0[0]), h: f.lh || (b0[3] - b0[1]), rot: 0, rank: 7 };
      }
      if (!cands.length) return null;
      var c = f.c || centerOf(f), bb = bboxOf(f);
      /* over: the name's box is larger than the shape (5D, a small area, build/areas.py): its name may stand on the hall
         around it, where the ink of the room's colour alone would be lost, so it gets an edge in that colour (app.css) */
      var over = !f.lr && ((f.lw || 0) > (bb[2] - bb[0]) * 1.1 || (f.lh || 0) > (bb[3] - bb[1]) * 1.1);
      var text = sv('text', { class: 'lbl ' + (cls || '') + (over ? ' over' : '') });
      var g = sv('g', { 'data-lbl': f.i }, text);
      // open: the outline of an open area without walls (a lawn), anywhere inside which its name may stand
      // alt, home: a second place for the name and the first (layoutLabel)
      return { g: g, text: text, cands: cands, f: f, cur: -1, x: c[0], y: c[1], w: f.lw || (bb[2] - bb[0]), h: f.lh || (bb[3] - bb[1]), rot: f.lr || 0, fs: 0, fixed: 0, minS: f.lmin || 0, maxS: f.lmax || 0, rank: 6, open: OPEN_AREA[f.k] && !f.pl ? f.p : null, over: over, alt: f.alt || null, home: [c[0], c[1]] };
    }
    // The longest line in characters: the spacing between letters (.lbl.area in app.css) widens a caption by that much.
    function longest(lines) { var n = 0; lines.forEach(function (ln) { n = Math.max(n, ln.length); }); return n; }
    /* The lines of a caption of fixed size (a building, an area, a pin's name), centred on its anchor; set again when
       the language changes (setLines). Spaced letters suit Japanese; English words keep their own spacing. */
    function setLines(lb, lines) {
      var text = clear(lb.text);
      lines.forEach(function (ln, i) { text.appendChild(sv('tspan', { x: 0, dy: i ? '1.25em' : (-(lines.length - 1) * 0.625 + 0.35) + 'em', text: ln })); });
      lb.lines = lines;
      lb.em = widest(lines);
      lb.nl = lines.length || 1;
      lb.nch = longest(lines);
      lb.ls = lb.spaced && !inEn() ? 0.08 : 0;
      return lb;
    }
    function makeAreaLabel(f) {
      var text = sv('text', { class: 'lbl area' + (f.sub ? ' ' + f.sub : '') });
      var g = sv('g', null, text);
      // note: the name of one small thing beside it (a bin, an exit), which must not move away from it
      var note = f.sub === 'note';
      var lb = { g: g, text: text, cands: null, x: f.a[0], y: f.a[1], rot: f.lr || 0, fixed: f.fs || 11, minS: f.minS || 0, maxS: f.maxS || 0, spaced: !(note || f.sub === 'venue'), note: note, rank: note ? 1 : 5 };
      lb.relang = function () { setLines(lb, drawnLines(f.n || [])); };
      lb.relang();
      return lb;
    }
    /* The caption of a pin (the long name of a marker, a place on the campus map). It stands on one side of the pin:
       sides[0] where it belongs, the others in turn where that is taken. The text is centred on the point that
       captionAt() gives for the side. lines(): its lines in the language chosen. */
    function makePinCaption(lines, x, y, pinObj, fixed, minS, sides) {
      var t = sv('text', { class: 'lbl area ' + (pinObj.f.k === 'poi' ? 'poi' : 'pinlbl') });
      var lb = { g: sv('g', null, t), text: t, cands: null, x: x, y: y, rot: 0, fixed: fixed, minS: minS || 0, spaced: true, rank: pinObj.f.k === 'poi' ? 8 : 2, pin: pinObj, sides: sides };
      lb.relang = function () { setLines(lb, lines()); };
      lb.relang();
      return lb;
    }
    // the star of a ticket booth, and the balloon of a marker with its tip at 0,0 (the legend draws them too)
    var STAR_D = 'M0 -12.5l3.3 7.1 7.8 .9-5.8 5.3 1.6 7.7L0 4.6l-6.9 3.9 1.6-7.7-5.8-5.3 7.8-.9z';
    var DROP_D = 'M0 0C-7 -9-12 -14-12 -20a12 12 0 0 1 24 0C12 -14 7 -9 0 0z';
    function pinGlyph(f, cls) {
      var g = sv('g', { class: 'pin k-' + f.k + ' ' + (cls || '') });
      g.appendChild(sv('circle', { class: 'hit', r: 20 }));
      if (f.k === 'info') {
        g.appendChild(sv('circle', { class: 'bg', r: 10 }));
        g.appendChild(sv('text', { y: 4.5, text: 'i' }));
      } else if (f.k === 'ticket') {
        g.appendChild(sv('path', { d: STAR_D }));
      } else if (f.k === 'marker') {
        // the balloon keeps the side it has in the pamphlet: f.dv is the unit vector from the spot to the balloon
        var code = (f.n || [''])[0], shortCode = code.length <= 3;
        var dx = f.dv ? f.dv[0] : 0, dy = f.dv ? f.dv[1] : -1;
        var ang = Math.atan2(dx, -dy) * 180 / Math.PI, bx = 20 * dx, by = 20 * dy;
        g.appendChild(sv('path', { class: 'drop', transform: 'rotate(' + ang.toFixed(1) + ')', d: DROP_D }));
        if (shortCode) g.appendChild(sv('text', { x: bx.toFixed(1), y: (by + 3.5).toFixed(1), text: code }));
        else g.appendChild(sv('circle', { cx: bx.toFixed(1), cy: by.toFixed(1), r: 4, class: 'dot' }));
        var hc = $('.hit', g); hc.setAttribute('cx', (bx * 0.7).toFixed(1)); hc.setAttribute('cy', (by * 0.7).toFixed(1));
      } else if (f.k === 'wcp' || f.k === 'evp' || f.k === 'accp') {
        g.appendChild(sv('circle', { class: 'bg', r: 9.5 }));
        // a toilet: the pictogram on a disc painted blue and red as the toilet rooms are; an accessible toilet: the
        // wheelchair on the toilet colour (app.css). 15 px across
        if (f.k === 'accp') g.appendChild(sv('g', { class: 'ico', transform: 'translate(-7.2 -7.4) scale(.6)' }, iconShapes('acc')));
        else if (f.k === 'wcp') {
          var womenP = facilityTag(f) === '女子';
          if (womenP) g.setAttribute('class', g.getAttribute('class') + ' wc-w');
          g.appendChild(sv('g', { class: 'ico pict', transform: 'translate(-7.5 -7.6) scale(.625)' }, iconShapes(womenP ? 'wcw' : 'wc')));
        } else g.appendChild(sv('text', { y: 3.4, text: 'EV', style: 'font-size:8.5px' }));
      } else {
        g.appendChild(sv('circle', { class: 'bg', r: 5 }));
      }
      return g;
    }
    function treadLines(f) {
      if (!f.tr) return null;
      var d = '';
      for (var i = 0; i < f.tr.length; i += 4) d += 'M' + f.tr[i] + ' ' + f.tr[i + 1] + 'L' + f.tr[i + 2] + ' ' + f.tr[i + 3];
      return sv('path', { class: 'tread', d: d });
    }
    function register(f, key) {
      f._floor = key;
      featIndex[f.i] = f;
      if (f.pl) (placeFeat[f.pl] = placeFeat[f.pl] || []).push(f);
      if (f.pl && f.wx === 'rain') rainBox[f.pl] = true;
      var fk = f.k === 'wcp' ? 'wc' : f.k === 'accp' ? 'wc_acc' : f.k === 'evp' ? 'ev' : f.k;
      for (var name in FACILITY_KINDS) if (FACILITY_KINDS[name].indexOf(fk) >= 0) (facilityIndex[name] = facilityIndex[name] || []).push(f);
      if (f.pl === 'gym1' && f.k !== 'marker') (facilityIndex.food = facilityIndex.food || []).push(f);
      if (f.pl === 'bc' && f.k !== 'marker') (facilityIndex.info = facilityIndex.info || []).push(f);      // the festival HQ
    }
    function ariaFor(f) {
      var pl = f.pl ? placeById[f.pl] : null;
      if (pl) {
        // the projects are named, except at a stage or the food hall (they have many: their sheet lists them)
        var projs = !pl.kind || pl.kind === 'deco' ? projsByPlace[pl.id] || [] : [];
        var code = f.k === 'marker' && f.n && f.n[0].length <= 3 ? f.n[0] : '';
        // The code of a marker is said once: it is left out where it is the name of the group as well (5D, 1E/F),
        // which is read out with the project.
        if (code && projs.some(function (p) { return String(p.org).replace(/[\/・\s]/g, '') === code; })) code = '';
        var en = inEn();
        var said = projs.map(function (p) { var t = titleSaid(p); return en ? pjt(p, 'org') + (t ? ': ' + t : '') : pjt(p, 'org') + ' ' + pjt(p, 'title'); }).join(en ? '; ' : '、');
        // the box of a class project in its rain venue says where it stands, not the lawn it has left
        var rv = f.wx === 'rain' && projs.length ? placeById[projs[0].rain] : null;
        if (rv) return favSaid(said + paren(say('rainVenueAt', { w: where(rv) })), favAt[pl.id] && holds(f));
        return favSaid((code ? code + (en ? ': ' : '：') : '') + where(pl) + (projs.length ? (en ? '. ' : '。') + said : ''), favAt[pl.id] && holds(f));
      }
      return (facilityTitle(f) || (f.k === 'stairs' ? '' : facilityWord(f.k))) + (f.n && f.k === 'closed' ? ' ' + (inEn() ? f.n.map(function (s) { return mapName(s); }).join(' ') : f.n.join('')) : '');
    }
    // The name of a place that holds a favourite says so at its end, as a sentence of its own.
    function favSaid(name, on) { return on ? name + (/[。！？!?.]$/.test(name) ? (inEn() ? ' ' : '') : inEn() ? '. ' : '。') + say('hasFav') : name; }
    /* copy: a second, separate drawing of the floor for a copy of the map (mapCopy): nothing of it is kept on the
       features or in layers, it takes no focus and no tap; the places' nodes are kept on it (L.tap) for the places the
       rain programme empties, and the shapes of one weather only with their names (L.wx) for the weather it is drawn in */
    function buildFloor(key, feats, copy) {
      var g = sv('g', { class: 'layer', 'data-layer': key });
      var gGhost = sv('g'), gShape = sv('g'), gFav = sv('g', { class: 'favs' }), gSel = sv('g'), gRoute = sv('g'), gPins = sv('g'), gLabels = sv('g'), gRouteTop = sv('g');
      var L = { key: key, g: g, gFav: gFav, gSel: gSel, gRoute: gRoute, gRouteTop: gRouteTop, routePins: [], labels: [], pins: [], lods: [], feats: feats, bbox: null, favs: [], copy: !!copy, tap: copy ? Object.create(null) : null, wx: copy ? [] : null };
      // (a box of the rain venue, with the place of its projects, is not faded with the place's own square: drawAway)
      function tapNode(f, n) { if (f.pl && !f.wx) (L.tap[f.pl] = L.tap[f.pl] || []).push(n); }
      // the shape of one weather only on a copy, its node and its name (mapCopy draw: syncWeather on the visitor's map)
      function wxOf(f) {
        for (var i = 0; i < L.wx.length; i++) if (L.wx[i].f === f) return L.wx[i];
        var w = { f: f, rain: f.wx === 'rain', node: null, lb: null };
        L.wx.push(w);
        return w;
      }
      // the areas that pins keep clear of (spreadTops): the places drawn where the print has a balloon, 5D, 4A and 4B
      // (f.clr, build/areas.py)
      L.clears = feats.filter(function (f) { return f.clr && f.p; }).map(function (f) { return { b: bboxOf(f), f: f }; });
      if (key !== '1F' && B.ghost) {
        B.ghost.forEach(function (gh) { gGhost.appendChild(sv('path', { class: gh.fill ? 'ghost-fill' : 'ghost', d: ringsToD(gh.p), 'fill-rule': 'evenodd' })); });
      }
      var shapes = feats.filter(function (f) { return f.p || f.l; });
      // An opening takes away the line it lies on: it is drawn just above the shapes whose edge runs through
      // its middle and below everything else, so that its ends do not nick a wall or a room they only touch.
      function zOf(f) {
        if (f.k !== 'opening') return Z[f.k] || 0;
        if (f._z == null) {
          var top = -1;
          shapes.forEach(function (o) { if (o.k !== 'opening' && (Z[o.k] || 0) > top && liesOn(f.l, o)) top = Z[o.k] || 0; });
          f._z = (top < 0 ? Z.floor : top) + 0.5;      // on no line at all: nothing to take away, it stays under everything
        }
        return f._z;
      }
      shapes.forEach(zOf);
      shapes.sort(function (a, b) { return zOf(a) - zOf(b); });
      // A closed area whose name stands on water drawn over it (the pool) takes the water's ink, not the closed grey's:
      // at night the closed ink is dark for the light grey and would be lost on the dark water (app.css --m-water-ink).
      var waters = shapes.filter(function (o) { return o.k === 'water' && o.p; });
      function onWater(f) {
        var c = f.c || centerOf(f);
        return waters.some(function (w) { return insideRings(w.p, c[0], c[1]); });
      }
      shapes.forEach(function (f) {
        var pl = f.pl ? placeById[f.pl] : null;
        var pc = mapKinds(pl);
        // a toilet is painted blue and red, a man's and a woman's half; red alone where the plan says 女子 (app.css)
        var cls = 'f k-' + f.k + (pc ? ' ' + pc[0] : '') + (f.g ? ' grey' : '') + (f.sub ? ' ' + f.sub : '') + (f.k === 'wc' && facilityTag(f) === '女子' ? ' wc-w' : '');
        var node = f.p ? sv('path', { class: cls, d: ringsToD(f.p), 'fill-rule': 'evenodd' }) : sv('path', { class: cls, d: lineToD(f.l) });
        if (pc && pc.length > 1 && f.p) node.style.fill = 'url(#' + (copy ? COPY_ID : '') + mixGradient(pc[0], pc[1]) + ')';
        if (copy) { if (f.p && TAPPABLE[f.k] && pl) tapNode(f, node); }
        else if (f.p && (TAPPABLE[f.k] && (pl || f.k !== 'lawn'))) {
          node.setAttribute('data-fid', f.i);
          if (pl || f.k === 'wc' || f.k === 'wc_acc' || f.k === 'ev') {
            node.setAttribute('tabindex', '0'); node.setAttribute('role', 'button'); node.setAttribute('aria-label', ariaFor(f));
          }
        }
        if (!copy) f._node = node;
        else if (f.wx) wxOf(f).node = node;
        gShape.appendChild(node);
        if (f.lod) L.lods.push({ node: node, min: f.lod });
        var tr = treadLines(f); if (tr) gShape.appendChild(tr);
        if (f.p && (f.n || pl || f.ic) && f.k !== 'floor' && f.k !== 'walkway' && f.k !== 'bldg') {
          // the ink of a name follows the colour of its room (light or dark, app.css)
          // (a zone's name stands on the white wash of the zone in the food hall, a stall's (SUBWAY) on the food colour:
          // both in the food ink, .lbl.zone in app.css)
          var lb = makeLabel(f, f.k === 'closed' ? 'closed' + (onWater(f) ? ' on-water' : '') : f.k === 'zone' || f.k === 'stall' ? 'zone' : pc && pc.length === 1 ? pc[0] : '');
          if (lb) { L.labels.push(lb); gLabels.appendChild(lb.g); if (!copy) { f._lb = lb; if (f.wx) f._wxl = lb; } else if (f.wx) wxOf(f).lb = lb; }
        }
      });
      feats.filter(function (f) { return f.a; }).forEach(function (f) {
        if (f.k === 'label') {
          var al = makeAreaLabel(f); L.labels.push(al); gLabels.appendChild(al.g);
          if (f.wx) { if (copy) wxOf(f).lb = al; else f._wxl = al; }
          return;
        }
        var pl = f.pl ? placeById[f.pl] : null, pc = mapKinds(pl);
        // a marker has the colour of the kind of its project, as a room has; the ink of its code follows in app.css
        var pg = pinGlyph(f, pc ? pc[0] : (f.k === 'marker' ? 'mk-class' : ''));
        if (copy) { tapNode(f, pg); if (f.wx) wxOf(f).node = pg; }
        else {
          pg.setAttribute('data-fid', f.i);
          pg.setAttribute('tabindex', '0'); pg.setAttribute('role', 'button'); pg.setAttribute('aria-label', ariaFor(f));
          f._node = pg;
        }
        var pinObj = { g: pg, x: f.a[0], y: f.a[1], f: f, rank: pinRank(f), ext: pinExtent(f), body: pinBody(f), ox: 0, oy: 0, near: nearOnly(f, feats) };
        // (it starts away: the map opens at its overview, and it is not to fade out there on the first view)
        if (pinObj.near) { pinObj.far = true; pg.setAttribute('class', pg.getAttribute('class') + ' nearonly far'); }
        if (!copy) f._pin = pinObj;
        L.pins.push(pinObj);
        gPins.appendChild(pg);
        if (f.k === 'marker' && f.n && f.n[0].length > 3) {
          /* The long name of a marker stands beyond the round end of the balloon, on the side of the space the
             balloon stands in (the tip touches a wall or a room: the name would read as that room's). Where that
             place is taken it stands beside the balloon. */
          var dvx = f.dv ? f.dv[0] : 0, dvy = f.dv ? f.dv[1] : -1;
          var ends = Math.abs(dvy) >= Math.abs(dvx) ? [dvy > 0 ? 'down' : 'up', 'right', 'left'] : [dvx > 0 ? 'right' : 'left', 'up', 'down'];
          // (in Japanese the items of the name are joined by ・; in English each stands on a line of its own)
          var cap = makePinCaption(function () { return inEn() ? mapLines(f.n[0]) : [f.n[0].replace(/ /g, '・')]; }, f.a[0], f.a[1], pinObj, 10.5, 0.45, ends);
          L.labels.push(cap);
          gLabels.appendChild(cap.g);
        }
      });
      // the marks of favourites (favband, favbadge) lie on the rooms and under everything else
      append(g, [gGhost, gShape, gFav, gSel, gRoute, gPins, gLabels, gRouteTop]);
      // the layer comes into the document when it is shown (showLayers)
      if (!copy) layers[key] = L;
      return L;
    }
    var mixes = {};
    function mixGradient(a, b) {
      var id = 'mix-' + a + '-' + b;
      if (mixes[id]) return id;
      mixes[id] = true;
      var gr = sv('linearGradient', { id: id, x1: 0, y1: 0, x2: 1, y2: 1 }, [
        sv('stop', { offset: '50%', class: a, style: 'stop-color: var(--ct)' }),
        sv('stop', { offset: '50%', class: b, style: 'stop-color: var(--ct)' })
      ]);
      $('defs', svg).appendChild(gr);
      return id;
    }
    function buildCampus() {
      if (!C) return;
      var g = sv('g', { class: 'layer', 'data-layer': 'campus' });
      var gShape = sv('g'), gSel = sv('g'), gPins = sv('g'), gLabels = sv('g');
      var L = { key: 'campus', g: g, gSel: gSel, labels: [], pins: [], feats: C.features, favs: [] };
      var shapes = C.features.filter(function (f) { return f.p || f.l; });
      function czOf(f) { return f.over ? (CZ[f.over] || 0) + 0.5 : CZ[f.k] || 0; }
      shapes.sort(function (a, b) { return czOf(a) - czOf(b); });
      shapes.forEach(function (f) {
        if (f.k === 'road') {
          var w = f.w || 8;
          gShape.appendChild(sv('path', { class: 'c-road-o', d: lineToD(f.l), 'stroke-width': w + 2 }));
          f._node = sv('path', { class: 'c-road', d: lineToD(f.l), 'stroke-width': w });
          gShape.appendChild(f._node);
          return;
        }
        var node = f.p ? sv('path', { class: 'f c-' + f.k + (f.sub ? ' ' + f.sub : ''), d: ringsToD(f.p), 'fill-rule': 'evenodd' }) : sv('path', { class: 'f c-' + f.k, d: lineToD(f.l) });
        if (f.t) { node.setAttribute('data-fid', f.i); node.setAttribute('tabindex', '0'); node.setAttribute('role', 'button'); node.setAttribute('aria-label', mapName(f.t)); }
        f._node = node;
        gShape.appendChild(node);
        // outdoor steps: the tread lines, as the stairs of the floors have them
        var tr = treadLines(f); if (tr) gShape.appendChild(tr);
      });
      C.features.filter(function (f) { return f.a; }).forEach(function (f) {
        if (f.k === 'label') { var al = makeAreaLabel(f); L.labels.push(al); gLabels.appendChild(al.g); if (f.wx) f._wxl = al; return; }
        var pg = sv('g', { class: 'pin k-poi' });
        pg.appendChild(sv('circle', { class: 'hit', r: 20 }));
        pg.appendChild(sv('path', { class: 'drop', d: 'M0 0C-6 -8-9 -12-9 -16a9 9 0 0 1 18 0C9 -12 6 -8 0 0z', style: 'fill: var(--accent); stroke: var(--surface); stroke-width: 1.5' }));
        pg.appendChild(sv('circle', { cy: -16, r: 3, style: 'fill: var(--surface)' }));
        pg.setAttribute('data-fid', f.i); pg.setAttribute('tabindex', '0'); pg.setAttribute('role', 'button'); pg.setAttribute('aria-label', mapName(f.t || ''));
        f._node = pg;
        var poiObj = { g: pg, x: f.a[0], y: f.a[1], f: f, rank: RANK_TOP, ext: [-9, -25, 9, 0], body: [0, -16], ox: 0, oy: 0 };
        f._pin = poiObj;
        L.pins.push(poiObj);
        gPins.appendChild(pg);
        if (f.t) {
          // the name stands under the pin; where another pin or name is there, above it, then beside it
          var cap = makePinCaption(function () { return mapLines(f.lb || f.t); }, f.a[0], f.a[1], poiObj, 11.5, 0, ['down', 'up', 'right', 'left']);
          L.labels.push(cap);
          gLabels.appendChild(cap.g);
        }
      });
      append(g, [gShape, gSel, gPins, gLabels]);
      layers.campus = L;
    }
    function build() {
      if (built) return;
      built = true;
      B.floors.forEach(function (k) { buildFloor(k, B.layers[k].features); });
      buildCampus();
      buildFloorButtons();
      buildChips();
      buildLegend();
      syncFavs();
    }
    // index features before the map is first shown, so other views can ask what exists
    (function preindex() {
      B.floors.forEach(function (k) { B.layers[k].features.forEach(function (f) { register(f, k); }); });
      if (C) C.features.forEach(function (f) { register(f, 'campus'); });
    })();

    /* ---- view transform */
    function curLayer() { return layers[mode === 'campus' ? 'campus' : floor]; }
    function modeBBox() { return mode === 'campus' ? C.bbox : B.bbox; }
    function fitView(bb, pad, maxS) {
      pad = pad || basePad();
      var aw = Math.max(40, size.w - pad.l - pad.r), ah = Math.max(40, size.h - pad.t - pad.b);
      var s = Math.min(aw / (bb[2] - bb[0]), ah / (bb[3] - bb[1]));
      if (maxS) s = Math.min(s, maxS);
      return { s: s, x: pad.l + (aw - (bb[2] - bb[0]) * s) / 2 - bb[0] * s, y: pad.t + (ah - (bb[3] - bb[1]) * s) / 2 - bb[1] * s };
    }
    /* The same for a line with marks on it that keep their size on screen. Every item is a point of the map with the
       room it needs around it in px, e = [left, up, right, down]. The scale is the largest at which all of them lie
       inside the padding (each pair of items sets a limit along each axis), and they are centred in what is left. */
    function fitItems(items, pad, maxS) {
      var lo = [pad.l, pad.t], hi = [size.w - pad.r, size.h - pad.b], s = maxS || Infinity, ax, i, j;
      for (ax = 0; ax < 2; ax++) for (i = 0; i < items.length; i++) for (j = 0; j < items.length; j++) {
        var d = items[i].p[ax] - items[j].p[ax];
        if (d > 0) s = Math.min(s, (hi[ax] - lo[ax] - items[i].e[ax + 2] - items[j].e[ax]) / d);
      }
      s = isFinite(s) ? Math.max(s, 0.01) : 1;
      var r = itemsRoom(items, pad, s);
      return { s: s, x: (r[0][0] + r[0][1]) / 2, y: (r[1][0] + r[1][1]) / 2 };
    }
    // How far a view of scale s can be moved with every item still inside the padding: [least, most] of its offset
    // along x and along y. Least is above most where the items do not fit.
    function itemsRoom(items, pad, s) {
      var lo = [pad.l, pad.t], hi = [size.w - pad.r, size.h - pad.b], out = [], ax, i;
      for (ax = 0; ax < 2; ax++) {
        var min = -Infinity, max = Infinity;
        for (i = 0; i < items.length; i++) {
          min = Math.max(min, lo[ax] + items[i].e[ax] - items[i].p[ax] * s);
          max = Math.min(max, hi[ax] - items[i].e[ax + 2] - items[i].p[ax] * s);
        }
        out.push([min, max]);
      }
      return out;
    }
    // what the bar at the top and an open sheet leave free of the map
    function freeRect() {
      var top = Math.min(basePad().t - 12, size.h * 0.3);
      return { l: 0, t: top, w: Math.max(80, size.w - sheetInsetR), h: Math.max(60, size.h - sheetInset - top) };
    }
    function limits() {
      var f = fitView(modeBBox()), g = f;
      // with a sheet up there is less room: zooming out goes on until the whole map fits beside it
      if (sheetInset || sheetInsetR) g = fitView(modeBBox(), fitPad());
      return { min: Math.min(f.s, g.s) * 0.75, max: Math.max(f.s * 16, 6) };
    }
    function clampView(v) {
      var lim = limits(), fr = freeRect();
      var s = Math.min(lim.max, Math.max(lim.min, v.s));
      if (s !== v.s) {
        // the scale had to give way: what was in the middle of the free area stays there
        var cx = fr.l + fr.w / 2, cy = fr.t + fr.h / 2, k = s / v.s;
        v.x = cx - (cx - v.x) * k; v.y = cy - (cy - v.y) * k; v.s = s;
      }
      // the map always reaches into the middle of the free area: no edge of it comes further in than 30 %
      var bb = modeBBox(), m = 0.3;
      var minX = fr.l + fr.w * m - bb[2] * v.s, maxX = fr.l + fr.w * (1 - m) - bb[0] * v.s;
      var minY = fr.t + fr.h * m - bb[3] * v.s, maxY = fr.t + fr.h * (1 - m) - bb[1] * v.s;
      v.x = Math.min(maxX, Math.max(minX, v.x));
      v.y = Math.min(maxY, Math.max(minY, v.y));
      return v;
    }
    // The free area has changed (a sheet came or went, the screen was turned): bring the view back inside its limits.
    function settle() {
      var base = anim ? anim.to : view, v = clampView({ s: base.s, x: base.x, y: base.y });
      if (Math.abs(v.s - base.s) > base.s * 1e-4 || Math.abs(v.x - base.x) > 0.5 || Math.abs(v.y - base.y) > 0.5) setView(v, true);
    }
    function apply() {
      dirty = true;
      if (!raf) raf = requestAnimationFrame(flush);
    }
    function flush() {
      raf = 0;
      if (!dirty) return;
      dirty = false;
      vp.setAttribute('transform', 'matrix(' + view.s + ' 0 0 ' + view.s + ' ' + view.x + ' ' + view.y + ')');
      // (also where the pins shown only from near by come or go: the last step of a zoom that ends just past their
      // threshold may be smaller than 1.5 %, as the + key's zoom by 1.5 ends right on it)
      if (Math.abs(view.s - lodScale) > lodScale * 0.015 || nearFlips(view.s)) relayout();
    }
    function relayout() {
      var L = curLayer(); if (!L) return;
      lodScale = view.s;
      nearPins(L, view.s);
      layLayer(L, view.s);
    }
    // the pins, names and marks of the layer L laid out for the scale s (the visitor's map, and a copy of it: mapCopy)
    function layLayer(L, s) {
      var inv = 1 / s, i;
      spreadTops(L, s);
      for (i = 0; i < L.labels.length; i++) layoutLabel(L.labels[i], s, inv);
      for (i = 0; i < L.pins.length; i++) {
        var p = L.pins[i];
        var k = p.f.k, show = !(k === 'door') || s > 0.9;
        p.g.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ') scale(' + inv + ')' + (p.ox || p.oy ? ' translate(' + p.ox + ' ' + p.oy + ')' : ''));
        p.g.style.display = show ? '' : 'none';
      }
      var lods = L.lods || [];
      for (i = 0; i < lods.length; i++) lods[i].node.style.display = s >= lods[i].min ? '' : 'none';
      var rp = L.routePins || [];
      for (i = 0; i < rp.length; i++) rp[i].g.setAttribute('transform', 'translate(' + rp[i].x + ' ' + rp[i].y + ') scale(' + inv + ')');
      var rings = $$('.ringg', L.gSel);
      for (i = 0; i < rings.length; i++) {
        // the ring around a pin moves with the pin
        var rf = rings[i].getAttribute('data-pin'), rpin = rf && featIndex[rf] ? featIndex[rf]._pin : null;
        rings[i].setAttribute('transform', 'translate(' + rings[i].getAttribute('data-x') + ' ' + rings[i].getAttribute('data-y') + ') scale(' + inv + ')' +
          (rpin && (rpin.ox || rpin.oy) ? ' translate(' + rpin.ox + ' ' + rpin.oy + ')' : ''));
      }
      declutter(L, s);
    }
    /* The pins that are shown only from near by (nearOnly). They come in once the map is zoomed in to NEAR_IN times the
       scale of the floor's overview (元の位置に戻す, the start view: one press of + zooms by 1.6, a double tap by 2), and
       go again below NEAR_OUT times: the gap keeps a pinch that stops right at the threshold from making them blink.
       Relative to the overview, so that it takes the same step on every screen; but never below NEAR_MIN (and NEAR_MIN
       times NEAR_OUT / NEAR_IN going out): where the overview is very small (a phone held sideways, 0.087 at 760 x 360),
       1.5 times it still crowds them (1E/F touched the marker the 2F lobby then had; 4A and 4B, pins then, touched
       on the lawn and pushed its name off), and there they wait for about a double tap. Away, they fade out (.pin.far
       in app.css), take no tap and no focus, and the layout of the others does not count them (spreadTops,
       declutter). A pin stays whatever the scale while the visitor is on it: selected, its sheet open, an
       end of the route, a favourite (its badge says where the favourite is), or holding the focus. */
    var NEAR_IN = 1.5, NEAR_OUT = 1.3, NEAR_MIN = 0.17, nearNow = false, routeEnds = null, nearRef = { key: '', s: 0 }, nearHeld = null;
    /* The overview's scale without a sheet (a sheet makes the overview smaller, and opening one must not bring the pins
       in), kept for this screen, floor and mode. Where a sheet is up when it is worked out (the screen turned or resized
       under one), it is worked out as if there were none, so the threshold is the same either way. */
    function overviewScale() {
      var key = size.w + 'x' + size.h + mode + floor, h = sheetInset, w = sheetInsetR;
      if (nearRef.key !== key) {
        sheetInset = 0; sheetInsetR = 0;
        nearRef = { key: key, s: overviewView().s };
        sheetInset = h; sheetInsetR = w;
      }
      return nearRef.s;
    }
    // are those pins near at scale s? (with a hair of slack, so that a zoom by exactly 1.5 from the overview, the + key,
    // is not kept below it by a rounding of the last digit)
    function nearAt(s) { var k = nearNow ? NEAR_OUT : NEAR_IN; return s * (1 + 1e-6) >= Math.max(overviewScale(), NEAR_MIN / NEAR_IN) * k; }
    // would they come or go at scale s?
    function nearFlips(s) { return ready && mode === 'building' && !!curLayer() && nearAt(s) !== nearNow; }
    function nearPins(L, s) {
      nearNow = nearAt(s);
      var open = sheetPlace(), act = doc.activeElement;
      for (var i = 0; i < L.pins.length; i++) {
        var p = L.pins[i], pl = p.f.pl;
        if (!p.near) continue;
        var far = !nearNow && !(selected && selected.pl === pl) && pl !== open && !(routeEnds && routeEnds.indexOf(pl) >= 0) && !favAt[pl] && act !== p.g && nearHeld !== p.g;
        if (far !== !!p.far) { p.far = far; p.g.classList.toggle('far', far); }
      }
    }
    // the place whose sheet is open on the map (a place, a project, the way to a place), or null
    function sheetPlace() {
      var st = sheet.hidden ? null : sheetState;
      if (!st) return null;
      if (st.kind === 'project') return projById[st.id] ? placeIdOf(projById[st.id]) : null;
      return (st.kind === 'place' || st.kind === 'route') && placeById[st.id] ? st.id : null;
    }
    /* The pins that always stay (markers of projects, information desks, ticket booths, the places on the campus
       map) can sit so close that their symbols touch when the map is zoomed out. They are then drawn a little apart
       (p.ox, p.oy, in px): each pair that overlaps is pushed apart along the axis on which that takes less, over a few
       rounds, so that a group of three settles too. A pin also gives way to the marks of a route, which keep their
       place. No pin moves more than 12 px from its spot. A pin gives way in the same way to a small area that stands
       for a project the print marks with a balloon (f.clr, build/areas.py: 5D in the hall of 1F, 4A and 4B on the
       lawn): seen from afar such an area is smaller than a pin, and a pin standing on it would hide it and take its
       taps (only 5D has pins near it: 1C and the ticket booth). To leave such an area a pin may go as far as 24 px
       (CLEAR_MAX, offClear). */
    var SPREAD_MAX = 12, CLEAR_MAX = 24;
    /* How far, at least, the pins keep from the middle of such an area (px, each way): as far as a favourite's badge
       reaches where the area holds a favourite, whose badge then has room to stand on it (placeFavBadges); else nothing
       more than the area itself. (Always the badge's reach: from afar the ticket booth by 5D, pushed off that reach, was
       drawn 14 to 18 px from its spot where 5D was no favourite.) */
    function clearMin(c) { return c.f && favAt[c.f.pl] && holds(c.f) ? FAV_R : 0; }
    function spreadTops(L, s) {
      var tops = [], rp = (L.routePins || []).slice(), cr = [], i, j;
      (L.clears || []).forEach(function (c) {
        // (never less than a favourite's badge, which then has room to stand on it: placeFavBadges, clearMin)
        var b = c.b, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, r = clearMin(c), hw = Math.max((b[2] - b[0]) * s / 2, r), hh = Math.max((b[3] - b[1]) * s / 2, r);
        cr.push({ x: cx, y: cy, ext: [-hw, -hh, hw, hh] });
      });
      rp = rp.concat(cr);
      for (i = 0; i < L.pins.length; i++) { L.pins[i].ox = 0; L.pins[i].oy = 0; L.pins[i].byClear = false; if (L.pins[i].rank === RANK_TOP && !L.pins[i].far) tops.push(L.pins[i]); }
      spreadRounds(tops, rp, cr.length, s);
      /* Such an area is never left under a pin: where pins crowd round it (1C and the ticket booth beside 5D, on a narrow
         phone or one held sideways), the rounds can end with a pin still on it, held back by SPREAD_MAX or pushed back
         by its neighbour, or pushed off it onto its neighbour. That pin is then put off the areas, as near its spot as
         leaves the other pins room to make way (offClear), and held there while they do (the rounds once more). */
      // (the spots of the favourite rooms' badges are worked out only once a pin is to be looked at)
      var held = 0, frc = null, fr = function () { return frc || (frc = favRoomSpots(L, s)); };
      for (i = 0; i < tops.length && cr.length; i++) if (offClear(tops[i], cr, s, tops, fr)) held++;
      if (held) spreadRounds(tops, rp, cr.length, s);
      for (i = 0; i < tops.length; i++) tops[i].held = false;
      /* A pin's touch circle (20 px) reaches past its drawn balloon: where it would still lie on such an area once the
         pin has moved, it shrinks to the balloon (12 px round its middle), so that a tap on the area reaches the area. */
      var cl = L.clears || [];
      for (i = 0; i < tops.length && cl.length; i++) {
        var p = tops[i], hc = p.hitC || (p.hitC = p.g && p.g.querySelector('.hit'));
        if (!hc) continue;
        var bd = p.body || [0, 0], hx = p.x * s + p.ox + bd[0] * 0.7, hy = p.y * s + p.oy + bd[1] * 0.7, slim = false;
        for (j = 0; j < cl.length && !slim; j++) {
          var cb = cl[j].b, nx = Math.max(cb[0] * s, Math.min(hx, cb[2] * s)), ny = Math.max(cb[1] * s, Math.min(hy, cb[3] * s));
          slim = (nx - hx) * (nx - hx) + (ny - hy) * (ny - hy) < 400;
        }
        if (slim === !!p.slim) continue;
        p.slim = slim;
        hc.setAttribute('r', slim ? 12 : 20);
        hc.setAttribute('cx', (bd[0] * (slim ? 1 : 0.7)).toFixed(1)); hc.setAttribute('cy', (bd[1] * (slim ? 1 : 0.7)).toFixed(1));
      }
    }
    // the rounds of spreadTops: tops, the pins to spread; rp, the marks they give way to, of which the last nc are the
    // areas they keep clear of; a pin held (offClear) does not move, the other of a pair takes the whole push
    function spreadRounds(tops, rp, nc, s) {
      for (var round = 0, i, j, d; round < 6; round++) {
        var moved = false;
        for (i = 0; i < tops.length; i++) {
          for (j = i + 1; j < tops.length; j++) {
            var a = tops[i], b = tops[j];
            d = (a.held && b.held) ? null : apart(a, b, s);
            if (!d) continue;
            moved = true;
            // the first moves by half, the second by what the first could not take
            var k = d[0], was = a[k];
            if (!a.held) a[k] = spreadClamp(a[k] - d[2] * d[1] / (b.held ? 1 : 2));
            if (!b.held) b[k] = spreadClamp(b[k] + d[2] * (d[1] - Math.abs(a[k] - was)));
          }
          for (j = 0; j < rp.length && !tops[i].held; j++) {
            d = apart(tops[i], rp[j], s);
            if (!d) continue;
            moved = true;
            if (j >= rp.length - nc) tops[i].byClear = true;
            tops[i][d[0]] = spreadClamp(tops[i][d[0]] - d[2] * d[1]);
          }
        }
        if (!moved) break;
      }
    }
    function spreadClamp(v) { return Math.max(-SPREAD_MAX, Math.min(SPREAD_MAX, v)); }
    /* The pin p, where it lies on one of the areas cr, or was pushed off one onto another pin (tops): the spot, in steps
       of 2 px within CLEAR_MAX px of its own spot, that is off every area (with apart's 2 px to spare), off every pin
       already held (which no longer makes way), and from which every other pin can make way within SPREAD_MAX of its
       own spot (roomFor), the nearest to its own spot; failing that, the nearest that is off the areas. p is then held
       there (true); where no spot is off the areas, it stays. (Without the held ones, the ticket booth, pushed off 5D
       onto 1C, could be held on the spot 1C had just been held at: both then stayed on each other.) A spot that takes
       the last free spot of a favourite room's badge (fr(), favRoomSpots) costs more than any spot within CLEAR_MAX: 1C,
       put off 5D at the overview of a phone held sideways, stood on every spot of 6F's badge (room 166), which was then
       left out. The others' moves count too (waySpots, wayFor): each pin near enough must be able to make way within
       SPREAD_MAX of its own spot and off the areas, and its move is added to the cost; the ticket booth by 5D was
       otherwise left on 1C, or pushed off it as far as 18 px. */
    function offClear(p, cr, s, tops, fr) {
      var n, on = false, hit = false;
      for (n = 0; n < cr.length; n++) if (apart(p, cr[n], s)) on = true;
      for (n = 0; n < tops.length; n++) if (tops[n] !== p && apart(p, tops[n], s)) hit = true;
      if (!on && !p.byClear) return false;
      var x0 = p.ox, y0 = p.oy, best = null, ox, oy, e = p.ext, m, k;
      // the favourite rooms near the pin, each with its spots that the other pins leave free (as they stand now)
      var near = [], reach = CLEAR_MAX + Math.max(-e[0], e[2], -e[1], e[3]) + FAV_R;
      var rooms = fr ? fr() : [];
      for (m = 0; m < rooms.length; m++) {
        var free = rooms[m].filter(function (c) {
          if (Math.abs(c[0] - p.x * s) > reach + FAV_R || Math.abs(c[1] - p.y * s) > reach + FAV_R) return false;
          for (var t = 0; t < tops.length; t++) if (tops[t] !== p && discOnPin(c, tops[t], s)) return false;
          return true;
        });
        if (free.length) near.push(free);
      }
      // how many of those rooms the pin at (ox, oy), with its own badge, leaves without a spot
      function starves(ox, oy) {
        var pb = p.favG ? favSpot(p, false, false) : null, bc = pb ? [p.x * s + ox + pb[0], p.y * s + oy + pb[1]] : null, n = 0, k;
        for (var m = 0; m < near.length; m++) {
          for (k = 0; k < near[m].length && (discOnPin(near[m][k], p, s) || (bc && Math.abs(near[m][k][0] - bc[0]) < 2 * FAV_R - 2 && Math.abs(near[m][k][1] - bc[1]) < 2 * FAV_R - 2)); k++) {}
          if (k === near[m].length) n++;
        }
        return n;
      }
      // a pin pushed by such an area and left off it is moved again only where it is on another pin, or takes the last
      // spot of a favourite room's badge
      if (!on && !hit && !starves(x0, y0)) return false;
      // the other pins near enough to have to make way, each with the spots it may make way to (wayFor)
      var ways = [];
      for (n = 0; n < tops.length; n++) if (tops[n] !== p && !tops[n].held && pinsMeet(p, tops[n], s, CLEAR_MAX + SPREAD_MAX)) ways.push({ q: tops[n], spots: waySpots(tops[n], cr, s, tops) });
      // the spots nearest first: once the move alone costs more than the best found, no later spot can do better
      var offs = clearOffsets();
      for (var o = 0; o < offs.length; o++) {
        ox = offs[o][0]; oy = offs[o][1];
        if (best && offs[o][2] > best.cost) break;
        p.ox = ox; p.oy = oy;
        for (n = 0, on = false; n < cr.length && !on; n++) on = !!apart(p, cr[n], s);
        if (on) continue;
        for (n = 0, hit = false; n < tops.length && !hit; n++) { var q = tops[n]; hit = q !== p && (q.held ? !!apart(p, q, s) : !roomFor(p, q, s)); }
        // what the others' moves cost: a pin that has nowhere to go within SPREAD_MAX, off the areas, counts as a hit
        var way = 0, to = [];
        for (n = 0; n < ways.length && !hit; n++) { var w = wayFor(p, ways[n], s); if (!w) hit = true; else { way += w[2]; to.push([ways[n].q, w]); } }
        var cost = ox * ox + oy * oy + way + (hit ? 1e6 : 0);
        // (the badges below can only add to it: a spot that costs more than the best already is not counted further)
        if (best && cost > best.cost) continue;
        // (with the pin, its own badge, which is put first: on the upper right of its head where that is free)
        cost += starves(ox, oy) * 4 * CLEAR_MAX * CLEAR_MAX;
        // (on a tie, the spot first in the old row-by-row order wins, as before the spots were sorted)
        if (!best || cost < best.cost || (cost === best.cost && offs[o][3] < best.at)) best = { ox: ox, oy: oy, cost: cost, at: offs[o][3], to: hit ? [] : to };
      }
      p.ox = best ? best.ox : x0; p.oy = best ? best.oy : y0;
      p.held = !!best;
      // the others go to the spots they make way to (the rounds push along one axis only and could not find them)
      if (best) for (k = 0; k < best.to.length; k++) { best.to[k][0].ox = best.to[k][1][0]; best.to[k][0].oy = best.to[k][1][1]; }
      return p.held;
    }
    // the spots within CLEAR_MAX px of a pin's own, in steps of 2 px, [ox, oy, the square of the move], nearest first
    var clearOffs = null;
    function clearOffsets() {
      if (clearOffs) return clearOffs;
      clearOffs = [];
      for (var ox = -CLEAR_MAX; ox <= CLEAR_MAX; ox += 2) for (var oy = -CLEAR_MAX; oy <= CLEAR_MAX; oy += 2) clearOffs.push([ox, oy, ox * ox + oy * oy, clearOffs.length]);
      clearOffs.sort(function (a, b) { return a[2] - b[2] || a[3] - b[3]; });
      return clearOffs;
    }
    // could the pins p and q come within d px of touching (from their own spots)?
    function pinsMeet(p, q, s, d) {
      var e = p.ext, f = q.ext;
      return Math.abs(q.x * s + (f[0] + f[2]) / 2 - p.x * s - (e[0] + e[2]) / 2) < (e[2] - e[0] + f[2] - f[0]) / 2 + d &&
        Math.abs(q.y * s + (f[1] + f[3]) / 2 - p.y * s - (e[1] + e[3]) / 2) < (e[3] - e[1] + f[3] - f[1]) / 2 + d;
    }
    /* The spots the pin q may make way to: within SPREAD_MAX px of its own spot, in steps of 2 px, off the areas cr and
       off the pins already held, nearest first ([ox, oy, the square of the move]). Where none is off the areas (q too far
       from free ground), every spot within SPREAD_MAX counts, as roomFor sees it. */
    function waySpots(q, cr, s, tops) {
      var out = [], all = [], ox, oy, n, t = { x: q.x, y: q.y, ext: q.ext, ox: 0, oy: 0 };
      for (ox = -SPREAD_MAX; ox <= SPREAD_MAX; ox += 2) for (oy = -SPREAD_MAX; oy <= SPREAD_MAX; oy += 2) {
        t.ox = ox; t.oy = oy;
        // the index breaks ties, so that an engine whose sort is not stable picks the same spot
        var c = [ox, oy, ox * ox + oy * oy, all.length], ok = true;
        all.push(c);
        for (n = 0; n < cr.length && ok; n++) ok = !apart(t, cr[n], s);
        for (n = 0; n < tops.length && ok; n++) ok = !(tops[n].held && tops[n] !== q && apart(t, tops[n], s));
        if (ok) out.push(c);
      }
      (out.length ? out : all).sort(function (a, b) { return a[2] - b[2] || a[3] - b[3]; });
      return out.length ? out : all;
    }
    // the nearest spot ([ox, oy, the square of the move]) that lets the pin w.q stand clear of the pin p where p stands;
    // null where none does
    function wayFor(p, w, s) {
      var q = w.q, t = { x: q.x, y: q.y, ext: q.ext, ox: 0, oy: 0 };
      for (var i = 0; i < w.spots.length; i++) {
        t.ox = w.spots[i][0]; t.oy = w.spots[i][1];
        if (!apart(p, t, s)) return w.spots[i];
      }
      return null;
    }
    // does a badge at c (px) lie on the pin q as it stands (as blockerOf sees it, 2 px of overlap allowed)?
    function discOnPin(c, q, s) {
      var e = q.ext, x = q.x * s + (q.ox || 0), y = q.y * s + (q.oy || 0);
      return c[0] - FAV_R < x + e[2] - 2 && c[0] + FAV_R > x + e[0] + 2 && c[1] - FAV_R < y + e[3] - 2 && c[1] + FAV_R > y + e[1] + 2;
    }
    /* The spots where the badge of each favourite room of the layer may stand, as placeFavBadges finds them, less what
       the names and the other badges will take (not known before the pins have moved): its middle, the corners inside
       it that hold a badge, and the spots on and outside its outline that keep off the other places (px). */
    function favRoomSpots(L, s) {
      var out = [], R = FAV_R;
      (L.favs || []).forEach(function (fb) {
        var f = fb.f, b = bboxOf(f), cs = [], j;
        var x0 = b[0] * s + FAV_IN, y0 = b[1] * s + FAV_IN, x1 = b[2] * s - FAV_IN, y1 = b[3] * s - FAV_IN;
        var os = fb.spots || (fb.spots = outlineSpots(f));
        if (!fb.nb || s < fb.nbS) { fb.nbS = s / 2; fb.nb = nearPlaces(L, f, 2 * (2 * R + 3) / s); }
        var mid = [(x0 + x1) / 2, (y0 + y1) / 2];
        if (roomHolds(f, mid, R + FAV_IN, s) || offOthers(fb.nb, f, mid, s, false)) cs.push(mid);
        [[x1 - R, y0 + R], [x0 + R, y0 + R], [x1 - R, y1 - R], [x0 + R, y1 - R]].forEach(function (c) { if (roomHolds(f, c, R + FAV_IN, s)) cs.push(c); });
        for (j = 0; j < os.corners.length; j++) { var oc = os.corners[j], cc = [oc[0] * s + oc[2] * 0.75, oc[1] * s + oc[3] * 0.75]; if (roomHolds(f, cc, R + FAV_IN, s) || offOthers(fb.nb, f, cc, s, false)) cs.push(cc); }
        [os.sides, os.ends].forEach(function (es) {
          for (j = 0; j < es.length; j++) { var q = es[j], c = [q[0] * s + q[2] * (R + 1), q[1] * s + q[3] * (R + 1)]; if (offOthers(fb.nb, f, c, s, true)) cs.push(c); }
        });
        if (cs.length) out.push(cs);
      });
      return out;
    }
    // can the pin q stand clear of the pin p (as apart sees them) somewhere within SPREAD_MAX px of its own spot?
    function roomFor(p, q, s) {
      var e = p.ext, f = q.ext;
      var dx = Math.abs(q.x * s + (f[0] + f[2]) / 2 - (p.x * s + p.ox + (e[0] + e[2]) / 2)), dy = Math.abs(q.y * s + (f[1] + f[3]) / 2 - (p.y * s + p.oy + (e[1] + e[3]) / 2));
      return dx + SPREAD_MAX >= (e[2] - e[0] + f[2] - f[0]) / 2 + 2.5 || dy + SPREAD_MAX >= (e[3] - e[1] + f[3] - f[1]) / 2 + 2.5;
    }
    /* How far two marks overlap, with 2 px to spare: null where they do not, else [the axis to move along ('ox' or 'oy'),
       the amount, the direction in which b lies from a]. A mark of a route has no offset of its own. */
    function apart(a, b, s) {
      var ea = a.ext, eb = b.ext;
      var dx = (b.x * s + (b.ox || 0) + (eb[0] + eb[2]) / 2) - (a.x * s + (a.ox || 0) + (ea[0] + ea[2]) / 2);
      var dy = (b.y * s + (b.oy || 0) + (eb[1] + eb[3]) / 2) - (a.y * s + (a.oy || 0) + (ea[1] + ea[3]) / 2);
      var overX = (ea[2] - ea[0] + eb[2] - eb[0]) / 2 + 2 - Math.abs(dx), overY = (ea[3] - ea[1] + eb[3] - eb[1]) / 2 + 2 - Math.abs(dy);
      if (overX <= 0.5 || overY <= 0.5) return null;
      if (overX <= overY) return ['ox', overX, dx < 0 || (dx === 0 && a.x > b.x) ? -1 : 1];
      return ['oy', overY, dy < 0 || (dy === 0 && a.y > b.y) ? -1 : 1];
    }
    /* Pins and captions keep their size on screen, so they crowd when the map is zoomed out.
       The more important one stays; a lesser one that would sit on top of it slides aside or is hidden until there is
       room. The marks of projects outside the rooms (markers) are never hidden: they are what the visitor looks for. */
    function pinRank(f) { return f.k === 'ticket' || f.k === 'info' || f.k === 'marker' ? RANK_TOP : (f.k === 'wcp' || f.k === 'evp' || f.k === 'accp') ? 7 : 2; }
    function pinExtent(f) {
      if (f.k === 'marker') {
        var b = pinBody(f);
        return [Math.min(0, b[0] - 12), Math.min(0, b[1] - 12), Math.max(0, b[0] + 12), Math.max(0, b[1] + 12)];
      }
      if (f.k === 'ticket') return [-11, -12.5, 11, 9];
      if (f.k === 'info') return [-10, -10, 10, 10];
      if (f.k === 'wcp' || f.k === 'evp' || f.k === 'accp') return [-9.5, -9.5, 9.5, 9.5];
      return [-5, -5, 5, 5];
    }
    // the middle of the round part of a pin, in px from its point (the balloon of a marker keeps its printed side)
    function pinBody(f) { return f.k === 'marker' ? [20 * (f.dv ? f.dv[0] : 0), 20 * (f.dv ? f.dv[1] : -1)] : [0, 0]; }
    /* The markers that are only shown once the map is zoomed in (nearPins): the projects out of doors and the
       decorations. At the overview they crowd the plan (decorations in corridors and on glass walls next to rooms)
       with things a visitor does not look for from afar; the other markers (projects in a corridor, 書道展示) stay, and
       a project drawn as a room is no marker: the 2F lobby (build/lobby.py), 5D in the hall and 4A and 4B on the lawn
       (build/areas.py) show like rooms at every scale. Told from the data, not by their codes: a decoration is a place
       of kind 'deco', or one whose projects are all of type 装飾; a place out of doors is one whose marker stands on an
       open area without walls (a lawn, OPEN_AREA) of its floor (none today: the lawn's two projects are areas). */
    function nearOnly(f, feats) {
      var pl = f.k === 'marker' && f.pl ? placeById[f.pl] : null;
      if (!pl) return false;
      var projs = projsByPlace[pl.id] || [];
      if (pl.kind === 'deco' || (projs.length && projs.every(function (p) { return p.type === '装飾'; }))) return true;
      return feats.some(function (o) { return OPEN_AREA[o.k] && o.p && insideRings(o.p, f.a[0], f.a[1]); });
    }
    // Where the caption of a pin stands on one side of it: the middle of its box, w x h, in px from the pin's point.
    function captionAt(lb, side, w, h) {
      var e = lb.pin.ext, b = lb.pin.body || [0, 0];
      if (side === 'down') return [b[0], e[3] + 3 + h / 2];
      if (side === 'up') return [b[0], e[1] - 3 - h / 2];
      if (side === 'right') return [e[2] + 4 + w / 2, b[1]];
      return [e[0] - 4 - w / 2, b[1]];
    }
    function placeCaption(lb, inv, cx, cy) {
      lb.g.setAttribute('transform', 'translate(' + (lb.x + cx * inv) + ' ' + (lb.y + cy * inv) + ') scale(' + inv + ')');
    }
    // the first of the kept items that the box b overlaps (2 px of it may touch), or -1
    function blockerOf(b, kept, own) {
      for (var j = 0; j < kept.length; j++) {
        var k = kept[j];
        if (own && k.pin === own) continue;    // a pin and its own caption belong together
        if (b.x0 < k.x1 - 2 && b.x1 > k.x0 + 2 && b.y0 < k.y1 - 2 && b.y1 > k.y0 + 2) return j;
      }
      return -1;
    }
    function declutter(L, s) {
      var items = [], i, j, w, h, rp = L.routePins || [];
      // the marks of a route come first: they are kept where they are, and whatever lies under them gives way
      for (i = 0; i < rp.length; i++) {
        var re = rp[i].ext;
        items.push({ rank: RANK_TOP + 1, node: null, x0: rp[i].x * s + re[0], y0: rp[i].y * s + re[1], x1: rp[i].x * s + re[2], y1: rp[i].y * s + re[3] });
      }
      for (i = 0; i < L.pins.length; i++) {
        var p = L.pins[i];
        p.hidden = p.g.style.display === 'none' || !!p.far;
        if (p.hidden) continue;
        var e = p.ext || (p.ext = pinExtent(p.f));
        var qx = p.x * s + (p.ox || 0), qy = p.y * s + (p.oy || 0);
        items.push({ rank: !L.copy && selected && selected.i === p.f.i ? RANK_TOP : (p.rank || 2), node: p.g, pin: p, x0: qx + e[0], y0: qy + e[1], x1: qx + e[2], y1: qy + e[3] });
      }
      for (i = 0; i < L.labels.length; i++) {
        var lb = L.labels[i];
        lb.box = null;
        if (lb.g.style.display === 'none') continue;
        var cx = lb.x * s, cy = lb.y * s;
        if (lb.icon) { w = h = lb.side || 12; }
        else if (lb.cands) {
          var c = lb.cands[lb.cur]; if (!c) continue;
          w = c.em * lb.fs; h = c.lines.length * 1.24 * lb.fs;
        } else {
          if (!lb.em) continue;
          w = (lb.em + (lb.ls || 0) * (lb.nch || 0)) * lb.fixed; h = lb.nl * 1.25 * lb.fixed;
          if (lb.sides) {
            // a caption starts on its own side of its pin, wherever the pin was moved to
            var at = captionAt(lb, lb.sides[0], w, h);
            cx += (lb.pin.ox || 0) + at[0]; cy += (lb.pin.oy || 0) + at[1];
          }
        }
        var rr = lb.rot || lb.turn || 0;
        if (rr) {
          var a = rr * Math.PI / 180, ca = Math.abs(Math.cos(a)), sa = Math.abs(Math.sin(a)), w2 = w * ca + h * sa;
          h = w * sa + h * ca; w = w2;
        }
        items.push({ rank: lb.rank || 5, node: lb.g, lb: lb, x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 });
      }
      items.sort(function (a, b) { return b.rank - a.rank; });
      var kept = [], inv = 1 / s;
      for (i = 0; i < items.length; i++) {
        var it = items[i], hit = false, own = it.lb && it.lb.pin;
        if (own && own.hidden) hit = true;
        else if (it.rank < RANK_TOP && blockerOf(it, kept, own) >= 0) {
          hit = true;
          if (it.lb && it.lb.sides) {
            /* The caption of a pin: another side of the pin, in turn. A side is passed over where the caption would
               go off the screen or under the bar at the top, which the visitor could not read (the view decides
               this once, as the scale changes; a pan keeps the side). */
            // (the campus map has no row of facility buttons: its bar is one row high, as on a phone held sideways)
            // (a copy of the map, mapCopy: the edges of its own picture, L.frame)
            var fr = L.frame, top = fr ? fr.t : (mode === 'campus' ? FIT_PAD_WIDE.t : clearPad().t) - view.y, left = fr ? fr.l : -view.x, right = fr ? fr.r : size.w - view.x;
            for (j = 1; j < it.lb.sides.length && hit; j++) {
              var bw = it.x1 - it.x0, bh = it.y1 - it.y0, q = captionAt(it.lb, it.lb.sides[j], bw, bh);
              var nx = it.lb.x * s + (own.ox || 0) + q[0], ny = it.lb.y * s + (own.oy || 0) + q[1];
              var box = { x0: nx - bw / 2, y0: ny - bh / 2, x1: nx + bw / 2, y1: ny + bh / 2 };
              if (box.y0 < top || box.x0 < left || box.x1 > right) continue;
              if (blockerOf(box, kept, own) < 0) { it.x0 = box.x0; it.y0 = box.y0; it.x1 = box.x1; it.y1 = box.y1; hit = false; }
            }
          } else {
            var mv = nudge(it, kept, s);
            if (mv) {
              hit = false;
              it.x0 += mv[0]; it.x1 += mv[0]; it.y0 += mv[1]; it.y1 += mv[1];
              placeLabel(it.lb, inv, mv[0], mv[1]);
            }
          }
        }
        // (a copy of the map, mapCopy: a name that would be cut at the edge of its picture is left out, as the copy
        // cannot be moved to show the rest of it; the shapes are cut there, as a crop of the map)
        if (!hit && it.lb && L.copy && L.frame && (it.x0 < L.frame.l || it.y0 < L.frame.t || it.x1 > L.frame.r || it.y1 > L.frame.b)) hit = true;
        if (it.pin) it.pin.hidden = hit;
        if (it.lb && it.lb.sides && !hit) placeCaption(it.lb, inv, (it.x0 + it.x1) / 2 - it.lb.x * s, (it.y0 + it.y1) / 2 - it.lb.y * s);
        // where a name stands now: the badge of a favourite room is put beside it (placeFavBadges)
        if (it.lb) it.lb.box = hit ? null : it;
        if (hit) it.node.style.display = 'none'; else kept.push(it);
      }
      placeFavBadges(L, s, kept);
    }
    /* The badges of favourites (the star in a disc) are put after the names and pins have been laid out (declutter),
       and give way to every one kept, so they never cover one and never move one. A pin's badge sits on the upper
       right of its head, else on the upper left. A room's badge stands beside the room's name: right of its first
       line, else left of it, above or below it, else in a corner inside the room. Where the name is not shown (the
       room is small on screen) the badge stands for it in the middle of the room, as a toilet's pictogram does. Then it
       may sit on a corner of the room's outline, then just outside the middle of one of its sides, last just outside
       one of the ends of those sides, on a corridor or the ground; all are taken from the outline itself
       (outlineSpots), not from the room's box, which for an L-shaped or a turned room has corners on a neighbour or on
       open ground. A badge that is not wholly inside its room keeps off the other places (offOthers): it would be read
       as theirs. Where a badge finds no free place it is left out: the room keeps its band, a marker its outline.
       FAV_R: a badge's radius with its edge, in px; FAV_IN: how far the band and its rim reach into the room (app.css,
       .favband and .favedge). */
    var FAV_R = 8.5, FAV_IN = 5;
    function placeFavBadges(L, s, kept) {
      var inv = 1 / s, R = FAV_R, i, j;
      // the small areas that pins keep clear of (L.clears, 5D, 4A and 4B: spreadTops), as large as a badge at least
      // (their own badge may stand on them), are kept clear of pins' badges too, by 1 px (blockerOf allows 2 px of overlap)
      var clr = (L.clears || []).map(function (c) {
        var b = c.b, cx = (b[0] + b[2]) * s / 2, cy = (b[1] + b[3]) * s / 2, hw = Math.max((b[2] - b[0]) * s / 2, R) + 3, hh = Math.max((b[3] - b[1]) * s / 2, R) + 3;
        return { x0: cx - hw, y0: cy - hh, x1: cx + hw, y1: cy + hh };
      });
      // the badges of pins first, beside the head of their pin
      for (i = 0; i < L.pins.length; i++) {
        var p = L.pins[i], spot = null, low = false;
        if (!p.favG) continue;
        // (the spots below the head only where such an area took one above it)
        for (j = 0; j < (low ? 4 : 2) && !spot && !p.hidden; j++) {
          var ps = favSpot(p, j % 2 === 1, j > 1), px = p.x * s + (p.ox || 0) + ps[0], py = p.y * s + (p.oy || 0) + ps[1];
          var pb = { x0: px - R, y0: py - R, x1: px + R, y1: py + R };
          if (blockerOf(pb, clr, null) >= 0) low = true;
          else if (blockerOf(pb, kept, p) < 0) { spot = ps; kept.push(pb); }
        }
        p.favG.style.display = spot ? '' : 'none';
        if (spot) p.favG.setAttribute('transform', 'translate(' + p.x + ' ' + p.y + ') scale(' + inv + ') translate(' + ((p.ox || 0) + spot[0]) + ' ' + ((p.oy || 0) + spot[1]) + ')');
      }
      /* Two rounds: each room first tries every spot but the ends of its sides; then those still without a badge try
         those ends, so that a room does not take, with the end of one of its sides, the spot that a neighbour needs by
         the middle of its own (room 163's badge from 162's top side). */
      for (var round = 0; round < 2; round++) for (i = 0; i < L.favs.length; i++) {
        var fb = L.favs[i], f = fb.f, b = bboxOf(f), lb = f._lb, box = lb && lb.box, cands = [];
        if (round && fb.on) continue;
        var x0 = b[0] * s + FAV_IN, y0 = b[1] * s + FAV_IN, x1 = b[2] * s - FAV_IN, y1 = b[3] * s - FAV_IN;
        if (box) {
          var cx = (box.x0 + box.x1) / 2, cy = box.y0 + Math.min(R, (box.y1 - box.y0) / 2);
          cands.push([box.x1 + 2 + R, cy], [box.x0 - 2 - R, cy], [cx, box.y0 - 2 - R], [cx, box.y1 + 2 + R]);
        } else cands.push(lb && !lb.icon ? [lb.x * s, lb.y * s] : [(x0 + x1) / 2, (y0 + y1) / 2]);
        cands.push([x1 - R, y0 + R], [x0 + R, y0 + R], [x1 - R, y1 - R], [x0 + R, y1 - R]);
        var inner = cands.length, os = fb.spots || (fb.spots = outlineSpots(f));
        // a corner's spot is 0.75 px out of the corner: not on the walls that meet there, where a point is as much on the
        // room as on its neighbour (and offOthers could count it either way)
        for (j = 0; j < os.corners.length; j++) { var oc = os.corners[j]; cands.push([oc[0] * s + oc[2] * 0.75, oc[1] * s + oc[3] * 0.75]); }
        var corners = cands.length;
        for (j = 0; j < os.sides.length; j++) { var e = os.sides[j]; cands.push([e[0] * s + e[2] * (R + 1), e[1] * s + e[3] * (R + 1)]); }
        // last, in the second round, just outside the ends of those sides: where a pin stands by the middle of a side
        // and on the corners (6F, room 166, at the overview of a narrow phone: 1C's pin and its badge, put off 5D, take
        // all of those)
        var ends = cands.length;
        for (j = 0; j < os.ends.length; j++) { var en = os.ends[j]; cands.push([en[0] * s + en[2] * (R + 1), en[1] * s + en[3] * (R + 1)]); }
        /* The places near the room, worked out again only when the map is zoomed out past half the scale they were
           found at: offOthers looks at these, not at every place of the floor, on every relayout (a zoom step). Its
           spots lie at most R + 1 px outside the outline, and its points at most R + 1 px round them. */
        if (!fb.nb || s < fb.nbS) { fb.nbS = s / 2; fb.nb = nearPlaces(L, f, 2 * (2 * R + 3) / s); }
        /* The name of a small area larger than the area (5D, lb.over) covers it and every spot round it with the box of
           all its lines ('5D' over 'ホワイエ', the title as wide as the rooms above): its badge keeps off each line as
           drawn instead, so that it may stand on a corner of the area beside a short line. */
        var kk = box && lb.over && !lb.turn ? kept.filter(function (k) { return k !== box; }).concat(lineBoxes(lb, box)) : kept;
        var at = null;
        for (j = round ? ends : 0; j < (round ? cands.length : ends) && !at; j++) {
          var c = cands[j], bx = { x0: c[0] - R, y0: c[1] - R, x1: c[0] + R, y1: c[1] + R };
          // the middle of a room too small for its name, and the corners of its outline, need not hold the whole badge
          var held = j < inner && (box || j > 0);
          if (held && !roomHolds(f, c, R + FAV_IN, s)) continue;
          if (blockerOf(bx, kk, null) >= 0) continue;
          // the middle of an area that pins keep clear of (f.clr) and narrower than half a badge need not keep off the
          // other places either: 5D from afar, 5 x 2 px on a phone held sideways and pinched out, which any badge
          // overhangs; there the badge is the area's only mark
          if (!held && !(j === 0 && !box && f.clr && (b[2] - b[0]) * s < R && (b[3] - b[1]) * s < R) && !offOthers(fb.nb, f, c, s, j >= corners)) continue;
          at = bx;
        }
        if (!at && round && kk !== kept) {
          /* Nothing free round such a name (5D just as its code shows, about 0.25, where 1C's pin, the name of room 165
             and the stairs take the spots round it): the name gives way, and the badge stands on the area's middle, as
             it does from afar before the name shows. */
          var mc = [lb.x * s, lb.y * s], mb = { x0: mc[0] - R, y0: mc[1] - R, x1: mc[0] + R, y1: mc[1] + R }, rest = kk.slice(0, kk.length - lb.cands[lb.cur].lines.length);
          if (blockerOf(mb, rest, null) < 0 && offOthers(fb.nb, f, mc, s, false)) {
            at = mb;
            lb.g.style.display = 'none'; lb.box = null;
            kept.splice(kept.indexOf(box), 1);
          }
        }
        fb.g.style.display = at ? '' : 'none';
        fb.on = !!at;
        if (!at) continue;
        fb.g.setAttribute('transform', 'translate(' + (at.x0 + R) * inv + ' ' + (at.y0 + R) * inv + ') scale(' + inv + ')');
        kept.push(at);
      }
    }
    // the boxes of the lines of a name as layoutLabel draws them, centred in its box (px): each as wide as its line
    function lineBoxes(lb, box) {
      var lines = lb.cands[lb.cur].lines, n = lines.length, fs = lb.fs, cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2;
      return lines.map(function (ln, j) {
        var hw = emWidth(ln) * fs / 2, y = cy + (j - (n - 1) / 2) * 1.24 * fs;
        return { x0: cx - hw, y0: y - 0.62 * fs, x1: cx + hw, y1: y + 0.62 * fs };
      });
    }
    /* The spots on a room's outline where its badge may stand when there is no room for it inside, in the units of the
       map: its corners that point outwards (convex), the one nearest each corner of its box first (top right, top
       left, bottom right, bottom left, as inside), then the others, each with the way out of the room [x, y, ox, oy];
       and, for the sides, the middle of the longest side that faces right, left, up and down, each with its outward
       normal [x, y, nx, ny], and the two ends of each of those sides with the same normal (ends). Of a room with holes
       the ring with the largest area is its outline. For a plain rectangle these are its box's corners and sides. */
    function outlineSpots(f) {
      var rg = null, area = 0, i, j, n;
      f.p.forEach(function (r) {
        for (var a = 0, k = 0, m = r.length, q = m - 2; k < m; q = k, k += 2) a += r[q] * r[k + 1] - r[k] * r[q + 1];
        if (!rg || Math.abs(a) > Math.abs(area)) { rg = r; area = a; }
      });
      var pts = [];
      for (i = 0; i < rg.length; i += 2) {
        var lp = pts[pts.length - 1];
        if (!lp || lp[0] !== rg[i] || lp[1] !== rg[i + 1]) pts.push([rg[i], rg[i + 1]]);
      }
      if (pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop();
      n = pts.length;
      var dir = area > 0 ? 1 : -1, convex = [], edges = [];
      for (i = 0; i < n; i++) {
        var a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n];
        var dx = c[0] - b[0], dy = c[1] - b[1], len = Math.sqrt(dx * dx + dy * dy);
        if (((b[0] - a[0]) * dy - (b[1] - a[1]) * dx) * dir > 0) {
          // a convex corner, with the way out of the room halfway between its two sides
          var ex = a[0] - b[0], ey = a[1] - b[1], el = Math.sqrt(ex * ex + ey * ey), ox = -(ex / el + dx / len), oy = -(ey / el + dy / len), ol = Math.sqrt(ox * ox + oy * oy);
          convex.push([b[0], b[1], ox / ol, oy / ol]);
        }
        // the outward normal: the side turned away from the inside, whose side depends on the way the ring runs round
        if (len) edges.push({ x: (b[0] + c[0]) / 2, y: (b[1] + c[1]) / 2, nx: dir * dy / len, ny: -dir * dx / len, len: len, a: b, b: c });
      }
      var bb = bboxOf(f), corners = [], sides = [];
      [[bb[2], bb[1]], [bb[0], bb[1]], [bb[2], bb[3]], [bb[0], bb[3]]].forEach(function (q) {
        var best = -1, bd = Infinity;
        for (j = 0; j < convex.length; j++) {
          var d = (convex[j][0] - q[0]) * (convex[j][0] - q[0]) + (convex[j][1] - q[1]) * (convex[j][1] - q[1]);
          if (corners.indexOf(convex[j]) < 0 && d < bd) { bd = d; best = j; }
        }
        if (best >= 0) corners.push(convex[best]);
      });
      convex.forEach(function (v) { if (corners.indexOf(v) < 0) corners.push(v); });
      [[1, 0], [-1, 0], [0, -1], [0, 1]].forEach(function (u) {
        var best = null, bs = 0;
        edges.forEach(function (e) {
          var dot = e.nx * u[0] + e.ny * u[1];
          if (dot > 0.5 && sides.indexOf(e) < 0 && e.len * dot > bs) { bs = e.len * dot; best = e; }
        });
        if (best) sides.push(best);
      });
      var ends = [];
      sides.forEach(function (e) { ends.push([e.a[0], e.a[1], e.nx, e.ny], [e.b[0], e.b[1], e.nx, e.ny]); });
      return { corners: corners, sides: sides.map(function (e) { return [e.x, e.y, e.nx, e.ny]; }), ends: ends };
    }
    // the places a badge must keep off: rooms, halls, stairs and the like. Corridors, walkways and the ground are not,
    // nor the stalls and zones drawn inside the food hall (they are parts of it), nor a lawn that is no place of its own:
    // it is open ground, on which the areas of 4A and 4B stand (build/areas.py)
    var NO_PLACE = { floor: 1, bldg: 1, walkway: 1, yard: 1, zone: 1, stall: 1 };
    // the places of the floor other than f whose box comes within m (units of the map) of f's
    function nearPlaces(L, f, m) {
      var fb = bboxOf(f), out = [];
      for (var i = 0; i < L.feats.length; i++) {
        var g = L.feats[i];
        if (g === f || !g.p || NO_PLACE[g.k] || (g.k === 'lawn' && !g.pl)) continue;
        var b = bboxOf(g);
        if (b[0] <= fb[2] + m && b[2] >= fb[0] - m && b[1] <= fb[3] + m && b[3] >= fb[1] - m) out.push(g);
      }
      return out;
    }
    // is c (px at scale s) on one of the places nb?
    function onOtherRoom(nb, c, s) {
      var x = c[0] / s, y = c[1] / s;
      for (var i = 0; i < nb.length; i++) {
        var b = bboxOf(nb[i]);
        if (x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] && insideRings(nb[i].p, x, y)) return true;
      }
      return false;
    }
    /* A badge that is not wholly inside its room: its middle is on no other place, and of eight points 7 px round it
       three at most are, and no more than are on its own room. On a corner of its room's outline it may reach a little
       over a neighbour's wall, but it never stands more on a neighbour than on its own room (it would be read as the
       neighbour's). Just outside a side (side), R + 1 px from its room, no other place is as near: none of eight
       points that far round it is on one. */
    function offOthers(nb, f, c, s, side) {
      if (onOtherRoom(nb, c, s)) return false;
      // just outside a side (R + 1 px from its room), no other place comes under the badge (nearer than R px):
      // measured, so that a small one (a flight of stairs) cannot slip between the eight points below. (R + 1 kept
      // room 110's badge off the corner of the stairs w-st1 that lay 9.2 px from it, nearer than its room by 0.3 px.)
      if (side) for (var t = 0; t < nb.length; t++) if (placeNear(nb[t], c[0] / s, c[1] / s, FAV_R / s)) return false;
      var r = side ? FAV_R + 1 : 7;
      for (var k = 0, n = 0, own = 0; k < 8; k++) {
        var q = [c[0] + r * Math.cos(k * Math.PI / 4), c[1] + r * Math.sin(k * Math.PI / 4)];
        if (insideRings(f.p, q[0] / s, q[1] / s)) own++;
        else if (onOtherRoom(nb, q, s) && (++n > 3 || side)) return false;
      }
      return n <= own;
    }
    // does an edge of the place g come within d of the point x, y (units of the map)?
    function placeNear(g, x, y, d) {
      var b = bboxOf(g);
      if (x < b[0] - d || x > b[2] + d || y < b[1] - d || y > b[3] + d) return false;
      for (var k = 0; k < g.p.length; k++) {
        var q = g.p[k];
        for (var i = 0, n = q.length, j = n - 2; i < n; j = i, i += 2) {
          var x1 = q[j], y1 = q[j + 1], dx = q[i] - x1, dy = q[i + 1] - y1, L = dx * dx + dy * dy;
          var u = L ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / L)) : 0;
          if (Math.hypot(x - x1 - u * dx, y - y1 - u * dy) < d) return true;
        }
      }
      return false;
    }
    // does the room hold a disc of radius r (px) around c (px at scale s)? Its middle and four points of its rim are tried.
    function roomHolds(f, c, r, s) {
      var pts = [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]];
      for (var i = 0; i < pts.length; i++) if (!insideRings(f.p, (c[0] + pts[i][0]) / s, (c[1] + pts[i][1]) / s)) return false;
      return true;
    }
    function layoutLabel(lb, s, inv) {
      // a name of the other weather (syncWeather)
      if (lb.off) { lb.g.style.display = 'none'; lb.cur = -1; return; }
      if (!lb.cands) {
        var vis = (!lb.minS || s >= lb.minS) && (!lb.maxS || s <= lb.maxS);
        lb.g.style.display = vis ? '' : 'none';
        if (vis) {
          // the caption of a pin is put on its side of the pin in declutter(), which knows what else is there
          if (!lb.sides) lb.g.setAttribute('transform', 'translate(' + lb.x + ' ' + lb.y + ')' + (lb.rot ? ' rotate(' + lb.rot + ')' : '') + ' scale(' + inv + ')');
          lb.text.setAttribute('font-size', lb.fixed);
        }
        return;
      }
      if (lb.icon) {
        var side = Math.min(18, lb.w * s - 3, lb.h * s - 3);
        // the toilet pictogram in plain shapes still reads at 8 px, which shows it on the whole plan of a phone
        if (side < (lb.pict ? 8 : 9)) { lb.g.style.display = 'none'; return; }
        lb.g.style.display = '';
        lb.side = side;
        if (lb.pict) { lb.pict[0].style.display = side >= 13 ? '' : 'none'; lb.pict[1].style.display = side >= 13 ? 'none' : ''; }
        lb.g.setAttribute('transform', 'translate(' + lb.x + ' ' + lb.y + ') scale(' + (inv * side / 24) + ') translate(-12 -12)');
        return;
      }
      if ((lb.minS && s < lb.minS) || (lb.maxS && s >= lb.maxS)) { lb.g.style.display = 'none'; lb.cur = -1; return; }
      var W = lb.w * s - 6, H = lb.h * s - 4, pick = -1, fs = 0, turn = 0, i, c, f, alt = null;
      for (var at = 0; at < 2 && pick < 0; at++) {
        /* then a second place for the name (f.alt: its anchor and box), where the first holds none of its names: the
           lawn's name stands between 4A and 4B as in the print, and seen from afar, where that gap is too narrow for
           it, beside them on the free part of the lawn (build/areas.py) */
        if (at) { alt = lb.alt; if (!alt) break; W = alt[2] * s - 6; H = alt[3] * s - 4; }
        for (i = 0; i < lb.cands.length; i++) {
          c = lb.cands[i];
          if (c.minW && W < c.minW) continue;
          f = Math.min(13, W / c.em, H / (c.lines.length * 1.24));
          if (f >= 8.2) { pick = i; fs = f; break; }
        }
      }
      /* English only: an open area's name ("Lawn") is wider than 芝生 and, seen from afar, fits neither place at
         8.2 px, which would leave the lawn with no name at all; at its second place it may then use the whole width
         of that box (the lawn has no walls to keep clear of) and go down to 7 px */
      if (pick < 0 && lb.open && lb.alt && inEn()) {
        alt = lb.alt; W = alt[2] * s - 2; H = alt[3] * s - 4;
        for (i = 0; i < lb.cands.length; i++) {
          c = lb.cands[i];
          if (c.minW && W < c.minW) continue;
          f = Math.min(13, W / c.em, H / (c.lines.length * 1.24));
          if (f >= 7) { pick = i; fs = f; break; }
        }
      }
      if (lb.alt) { lb.x = pick >= 0 && alt ? alt[0] : lb.home[0]; lb.y = pick >= 0 && alt ? alt[1] : lb.home[1]; }
      if (pick < 0 && !lb.rot && lb.h >= lb.w * 1.5) {
        // a tall, narrow shape: the name may run down it instead
        var W2 = lb.h * s - 6, H2 = lb.w * s - 4;
        for (i = 0; i < lb.cands.length; i++) {
          c = lb.cands[i];
          if (c.minW) continue;
          f = Math.min(13, W2 / c.em, H2 / (c.lines.length * 1.24));
          if (f >= 8.2) { pick = i; fs = f; turn = 90; break; }
        }
      }
      lb.turn = turn;
      if (pick < 0) { lb.g.style.display = 'none'; lb.cur = -1; return; }
      lb.g.style.display = '';
      if (pick !== lb.cur) {
        lb.cur = pick;
        var cand = lb.cands[pick], t = clear(lb.text), n = cand.lines.length;
        cand.lines.forEach(function (ln, j) {
          t.appendChild(sv('tspan', { x: 0, dy: j ? '1.24em' : (-(n - 1) * 0.62 + 0.36) + 'em', class: cand.sub.indexOf(j) >= 0 ? 'sub' : null, text: ln }));
        });
      }
      lb.fs = fs;
      lb.text.setAttribute('font-size', Math.round(fs * 10) / 10);
      placeLabel(lb, inv, 0, 0);
    }
    function placeLabel(lb, inv, dx, dy) {
      var r = lb.rot || lb.turn || 0;
      lb.g.setAttribute('transform', 'translate(' + (lb.x + dx * inv) + ' ' + (lb.y + dy * inv) + ')' + (r ? ' rotate(' + r + ')' : '') + ' scale(' + inv + ')');
    }
    /* Before a caption is hidden because something more important sits on it, see whether it can slide clear of
       everything kept so far. A room name stays inside its room (the box lw x lh around its anchor); the name of an
       open area (a lawn) stays inside the outline of the area, wherever that is; a plain area caption (a building, the
       courtyard) moves by 18 px at most. The moves tried are those that clear one of the kept items near by, across,
       down or both; the shortest that is free is taken. Returns the shift in screen px, or null. */
    var SLIDE_MAX = 18;
    function nudge(it, kept, s) {
      var lb = it.lb;
      if (!lb || lb.icon || lb.rot || lb.pin || lb.note) return null;
      var bw = it.x1 - it.x0, bh = it.y1 - it.y0, limX = SLIDE_MAX, limY = SLIDE_MAX, reach = null, j, k;
      if (lb.open) {
        var ob = openBox(lb, s);
        limX = limY = Infinity;
        reach = { x0: ob[0], y0: ob[1], x1: ob[2], y1: ob[3] };
      } else if (lb.cands) {
        limX = (lb.w * s - 4 - bw) / 2; limY = (lb.h * s - 4 - bh) / 2;
      }
      if (limX < 1 && limY < 1) return null;
      if (!reach) reach = { x0: it.x0 - Math.max(0, limX), y0: it.y0 - Math.max(0, limY), x1: it.x1 + Math.max(0, limX), y1: it.y1 + Math.max(0, limY) };
      var xs = [0], ys = [0];
      for (j = 0; j < kept.length; j++) {
        k = kept[j];
        if (k.x1 < reach.x0 || k.x0 > reach.x1 || k.y1 < reach.y0 || k.y0 > reach.y1) continue;
        xs.push(k.x1 + 1 - it.x0, k.x0 - 1 - it.x1);
        ys.push(k.y1 + 1 - it.y0, k.y0 - 1 - it.y1);
      }
      var moves = [], a, b;
      for (a = 0; a < xs.length; a++) for (b = 0; b < ys.length; b++) {
        var mx = xs[a], my = ys[b], d = Math.sqrt(mx * mx + my * my);
        if (!d || Math.abs(mx) > limX || Math.abs(my) > limY || (!lb.cands && d > SLIDE_MAX)) continue;
        moves.push([mx, my, d]);
      }
      moves.sort(function (p, q) { return p[2] - q[2]; });
      for (a = 0; a < moves.length && a < 80; a++) {
        var m = moves[a], box = { x0: it.x0 + m[0], y0: it.y0 + m[1], x1: it.x1 + m[0], y1: it.y1 + m[1] };
        if (blockerOf(box, kept, null) >= 0) continue;
        if (lb.open && !boxInside(lb.open, box, s)) continue;
        return m;
      }
      return null;
    }
    // the box around the outline of an open area, on screen at scale s (px, without the view's offset)
    function openBox(lb, s) {
      if (!lb.obox) {
        var b = [Infinity, Infinity, -Infinity, -Infinity];
        lb.open.forEach(function (r) { for (var i = 0; i < r.length; i += 2) { b[0] = Math.min(b[0], r[i]); b[1] = Math.min(b[1], r[i + 1]); b[2] = Math.max(b[2], r[i]); b[3] = Math.max(b[3], r[i + 1]); } });
        lb.obox = b;
      }
      return [lb.obox[0] * s, lb.obox[1] * s, lb.obox[2] * s, lb.obox[3] * s];
    }
    // Does a box on screen lie inside the outline? Its corners and the middles of its sides, 1 px in, are tried.
    function boxInside(rings, b, s) {
      var xs = [b.x0 + 1, (b.x0 + b.x1) / 2, b.x1 - 1], ys = [b.y0 + 1, (b.y0 + b.y1) / 2, b.y1 - 1];
      for (var i = 0; i < 3; i++) for (var j = 0; j < 3; j++) {
        if (i === 1 && j === 1) continue;
        if (!insideRings(rings, xs[i] / s, ys[j] / s)) return false;
      }
      return true;
    }
    function insideRings(rings, x, y) {
      var inside = false;
      rings.forEach(function (r) {
        for (var i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) {
          if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) inside = !inside;
        }
      });
      return inside;
    }
    function setView(v, animate) {
      v = clampView({ s: v.s, x: v.x, y: v.y });
      // a view the page sets wins over a glide left from a quick pan (it went on adding its speed after the switch)
      stopAnim(); stopInertia();
      if (!animate || reduceMotion) { view = v; apply(); return; }
      var from = { s: view.s, x: view.x, y: view.y }, t0 = performance.now(), dur = 380;
      // interpolate around the screen centre so the motion reads as a zoom, not a slide
      var cx = size.w / 2, cy = size.h / 2;
      var fm = { x: (cx - from.x) / from.s, y: (cy - from.y) / from.s }, tm = { x: (cx - v.x) / v.s, y: (cy - v.y) / v.s };
      anim = { cancel: false, to: v };
      var me = anim;
      (function step(now) {
        if (me.cancel) return;
        var t = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - t, 3);
        var s = from.s * Math.pow(v.s / from.s, e);
        var mx = fm.x + (tm.x - fm.x) * e, my = fm.y + (tm.y - fm.y) * e;
        view = { s: s, x: cx - mx * s, y: cy - my * s };
        apply();
        // the end of the zoom is always laid out (lodScale = 0): the last relayout on the way may have been up to 1.5 %
        // short of it, by the timing of the frames, and a room's name chosen there could differ from run to run
        if (t < 1) requestAnimationFrame(step); else { view = v; lodScale = 0; apply(); anim = null; }
      })(t0);
    }
    function stopAnim() { if (anim) { anim.cancel = true; anim = null; } }
    function zoomAt(px, py, factor, animate) {
      var lim = limits();
      var s = Math.min(lim.max, Math.max(lim.min, view.s * factor));
      var k = s / view.s;
      setView({ s: s, x: px - (px - view.x) * k, y: py - (py - view.y) * k }, animate);
    }
    /* The overview that 元の位置に戻す and the floor buttons show: the whole plan. On a floor whose own drawing would be small
       in it (3F is one wing, B1F one building) it is that drawing, no closer than the whole plan's scale or 1.6. */
    function overviewView() {
      var all = fitView(modeBBox(), fitPad());
      // the campus starts at the school (C.focus, as setMode first shows it): 元の位置に戻す goes back there
      if (mode === 'campus') return C && C.focus ? fitView(C.focus, fitPad()) : all;
      var b = ownBox(curLayer()), fr = freeRect();
      if (Math.max(b[2] - b[0], b[3] - b[1]) * all.s >= 0.45 * Math.min(fr.w, fr.h)) return clearOfZoom(all, modeBBox(), wholeFloors());
      return clearOfZoom(fitView(b, fitPad(), Math.max(1.6, all.s)), b, [curLayer()]);
    }
    /* Upright, the zoom buttons (+, − and 元の位置に戻す: 136 px high) stand over the lower left corner of the plan, where
       on some floors a pin or a room's name lies at the overview (the 案内所 of 2F, 保健室 on 1F at 390 x 760). If one
       does, the overview is made a little smaller and higher, or narrower beside the buttons, in steps, until none is
       under them: the step that keeps the plan largest. The plan as a whole may still reach under them. */
    // the floors whose overview is the whole plan (1F and 2F): they share one overview, so that the plan keeps its size
    // and place from one of them to the other
    function wholeFloors() {
      var out = [], fr = freeRect(), all = fitView(modeBBox(), fitPad());
      B.floors.forEach(function (k) {
        var Lk = layers[k], b; if (!Lk) return;
        b = ownBox(Lk);
        if (Math.max(b[2] - b[0], b[3] - b[1]) * all.s >= 0.45 * Math.min(fr.w, fr.h)) out.push(Lk);
      });
      return out;
    }
    function clearOfZoom(v, bb, Ls) {
      var zb = $('#zoom');
      if (wide || mode !== 'building' || !zb || !zb.offsetHeight) return v;
      var zr = zb.offsetLeft + zb.offsetWidth + 8, zt = zb.offsetTop - 6, pad = fitPad();
      if (zt >= size.h - pad.b) return v;
      function covered(w) {
        for (var j = 0; j < Ls.length; j++) if (Ls[j] && coveredOn(Ls[j], w)) return true;
        return false;
      }
      function coveredOn(L, w) {
        var i, p, e, lb;
        for (i = 0; i < L.pins.length; i++) {
          p = L.pins[i];
          if (p.f.k === 'door') continue;
          e = p.ext || [-10, -10, 10, 10];
          if (p.x * w.s + w.x + e[0] < zr && p.y * w.s + w.y + e[3] > zt) return true;
        }
        // a room's name: it stands in its room, so the room's box round its middle (no more than 30 px each way)
        for (i = 0; i < L.labels.length; i++) {
          lb = L.labels[i];
          if (!lb.cands || lb.sides || lb.icon) continue;
          if (lb.x * w.s + w.x - Math.min(lb.w * w.s / 2, 30) < zr && lb.y * w.s + w.y + Math.min(lb.h * w.s / 2, 30) > zt) return true;
        }
        return false;
      }
      if (!covered(v)) return v;
      var best = null, n = 8, k, q, w;
      for (k = 1; k <= n; k++) {
        // above the buttons, and beside them
        q = { t: pad.t, r: pad.r, b: pad.b + (size.h - pad.b - zt) * k / n, l: pad.l };
        w = fitView(bb, q, v.s);
        if (!covered(w)) { best = w; break; }
      }
      for (k = 1; k <= n; k++) {
        q = { t: pad.t, r: pad.r, b: pad.b, l: pad.l + (zr - pad.l) * k / n };
        w = fitView(bb, q, v.s);
        if (!covered(w)) { if (!best || w.s > best.s) best = w; break; }
      }
      return best || v;
    }
    function fitAll(animate) {
      setView(overviewView(), animate);
    }
    // is the overview on screen, as fitAll() leaves it?
    function atOverview() {
      var f = clampView(overviewView()), v = anim ? anim.to : view;
      return Math.abs(v.s - f.s) < f.s * 0.01 && Math.abs(v.x - f.x) < 2 && Math.abs(v.y - f.y) < 2;
    }

    /* ---- gestures */
    var pointers = {}, npointers = 0, gesture = null, lastTap = null, inertia = null;
    function pt(e) { var r = svg.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function startGesture() {
      var ids = Object.keys(pointers);
      if (ids.length === 1) {
        var p = pointers[ids[0]];
        gesture = { type: 'pan', x0: p.x, y0: p.y, vx: view.x, vy: view.y, moved: gesture ? gesture.moved : false, multi: gesture ? gesture.multi : false, t0: gesture ? gesture.t0 : performance.now(), trail: [] };
      } else if (ids.length >= 2) {
        var a = pointers[ids[0]], b = pointers[ids[1]];
        gesture = { type: 'pinch', d0: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, s0: view.s, vx: view.x, vy: view.y, moved: true, multi: true, t0: 0, trail: [] };
      }
    }
    svg.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      stopAnim(); stopInertia();
      try { svg.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      pointers[e.pointerId] = pt(e); npointers = Object.keys(pointers).length;
      if (npointers === 1) gesture = null;
      startGesture();
    });
    svg.addEventListener('pointermove', function (e) {
      if (!pointers[e.pointerId] || !gesture) return;
      pointers[e.pointerId] = pt(e);
      var ids = Object.keys(pointers);
      if (gesture.type === 'pan') {
        var p = pointers[ids[0]];
        var dx = p.x - gesture.x0, dy = p.y - gesture.y0;
        if (!gesture.moved && Math.hypot(dx, dy) < 7) return;
        gesture.moved = true;
        view = clampView({ s: view.s, x: gesture.vx + dx, y: gesture.vy + dy });
        gesture.trail.push({ t: performance.now(), x: p.x, y: p.y });
        if (gesture.trail.length > 6) gesture.trail.shift();
        apply();
      } else if (ids.length >= 2) {
        var a = pointers[ids[0]], b = pointers[ids[1]];
        var d = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        var lim = limits();
        var s = Math.min(lim.max, Math.max(lim.min, gesture.s0 * d / gesture.d0)), k = s / gesture.s0;
        view = clampView({ s: s, x: mx - (gesture.mx - gesture.vx) * k, y: my - (gesture.my - gesture.vy) * k });
        apply();
      }
    });
    function endPointer(e) {
      if (!pointers[e.pointerId]) return;
      var p = pointers[e.pointerId];
      delete pointers[e.pointerId]; npointers = Object.keys(pointers).length;
      if (npointers > 0) { startGesture(); return; }
      var g = gesture; gesture = null;
      if (!g || e.type === 'pointercancel') return;
      if (!g.moved && !g.multi && performance.now() - g.t0 < 600) {
        try { handleTap(e, p); } finally { tapEnd = performance.now(); }
        return;
      }
      if (g.type === 'pan' && g.trail.length >= 2 && !reduceMotion) {
        var a = g.trail[0], b = g.trail[g.trail.length - 1], dt = b.t - a.t;
        if (dt > 0 && performance.now() - b.t < 60) startInertia((b.x - a.x) / dt, (b.y - a.y) / dt);
      }
    }
    svg.addEventListener('pointerup', endPointer);
    svg.addEventListener('pointercancel', endPointer);
    svg.addEventListener('lostpointercapture', function (e) { if (pointers[e.pointerId]) endPointer(e); });
    function startInertia(vx, vy) {
      if (Math.hypot(vx, vy) < 0.25) return;
      var last = performance.now();
      inertia = { cancel: false };
      var me = inertia;
      function step(now) {
        if (me.cancel) return;
        var dt = Math.max(0, Math.min(40, now - last)); last = Math.max(last, now);
        var before = { x: view.x, y: view.y };
        view = clampView({ s: view.s, x: view.x + vx * dt, y: view.y + vy * dt });
        var decay = Math.pow(0.994, dt); vx *= decay; vy *= decay;
        apply();
        // go on until the glide has faded or has run into the edge
        if (Math.hypot(vx, vy) > 0.03 && (dt === 0 || view.x !== before.x || view.y !== before.y)) requestAnimationFrame(step); else inertia = null;
      }
      requestAnimationFrame(step);
    }
    function stopInertia() { if (inertia) { inertia.cancel = true; inertia = null; } }
    var TAP_AGAIN = 450;    // ms: a second tap this soon on the same spot makes a double tap
    /* What a tap at a point of the screen means. A pin answers on the symbol that is drawn. The wider ring around it,
       which makes it easier to hit, counts only where nothing else could be meant: a small room under it or a nearer
       pin comes first. */
    function targetAt(cx, cy) {
      var els = doc.elementsFromPoint ? doc.elementsFromPoint(cx, cy) : [doc.elementFromPoint(cx, cy)];
      var r = svg.getBoundingClientRect(), px = cx - r.left, py = cy - r.top, s = view.s;
      var pins = [], shape = null, i;
      for (i = 0; i < els.length && !shape; i++) {
        var n = els[i];
        if (!n || !n.closest || !svg.contains(n)) continue;
        var sg = n.closest('[data-seg]');
        if (sg && svg.contains(sg)) { if (!pins.length) return { seg: +sg.getAttribute('data-seg') }; continue; }
        var h = n.closest('[data-fid]'), f = h && svg.contains(h) ? featIndex[h.getAttribute('data-fid')] : null;
        if (!f) continue;
        if (f._pin) { if (pins.indexOf(f) < 0) pins.push(f); } else shape = f;
      }
      // a room large enough to be tapped elsewhere leaves a pin its whole ring; a small one only the symbol
      var room = shape ? bboxOf(shape) : null;
      var slop = room && Math.min(room[2] - room[0], room[3] - room[1]) * s < 90 ? 2 : 10;
      var inside = null, di = Infinity, near = null, dn = Infinity;
      for (i = 0; i < pins.length; i++) {
        var p = pins[i]._pin, e = p.ext;
        var ax = p.x * s + view.x + (p.ox || 0), ay = p.y * s + view.y + (p.oy || 0);
        var d = Math.hypot(px - ax - (e[0] + e[2]) / 2, py - ay - (e[1] + e[3]) / 2);
        if (d < dn) { dn = d; near = pins[i]; }
        if (d < di && px >= ax + e[0] - slop && px <= ax + e[2] + slop && py >= ay + e[1] - slop && py <= ay + e[3] + slop) { di = d; inside = pins[i]; }
      }
      // nothing there: on an open area (the lawn) whose pins are away from afar (nearPins), the nearest of them, so that
      // what stands there opens from the overview too (none stands on the lawn today: 4A and 4B are areas, tapped as
      // rooms are, and a tap on the lawn beside them opens nothing)
      return { feat: inside || shape || near || awayPinAt(px, py) };
    }
    /* The pin of the open area under the tap that stands nearest to it, if that pin is away (nearPins). The nearest is
       sought among all of the area's pins, shown or not: where one of them is shown (a favourite, the selection) and the
       tap just missed it, the tap means that one and opens nothing (as before), not the other one, hidden further off. */
    function awayPinAt(px, py) {
      var L = curLayer(), x = (px - view.x) / view.s, y = (py - view.y) / view.s, best = null, bd = Infinity;
      (L && L.feats || []).forEach(function (o) {
        if (!OPEN_AREA[o.k] || !o.p || !insideRings(o.p, x, y)) return;
        L.pins.forEach(function (p) {
          var d = Math.hypot(p.x - x, p.y - y);
          if (p.near && d < bd && insideRings(o.p, p.x, p.y)) { bd = d; best = p; }
        });
      });
      return best && best.far ? best.f : null;
    }
    function handleTap(e, p) {
      var now = performance.now();
      closeLegend();
      if (picker) {
        lastTap = null;
        picker({ floor: floor, x: (p.x - view.x) / view.s, y: (p.y - view.y) / view.s, feat: targetAt(e.clientX, e.clientY).feat || null });
        return;
      }
      if (tapAgain(p, now)) return;
      // a single tap acts at once; what a double tap would have to take back is kept for a moment
      var hadSheet = !sheet.hidden;
      var first = { t: now, x: p.x, y: p.y, view: { s: view.s, x: view.x, y: view.y }, opened: null, before: hadSheet ? sheetState : null, sel: selected };
      lastTap = first;
      var hit = targetAt(e.clientX, e.clientY);
      if (hit.seg != null) { showRouteSeg(hit.seg); return; }
      if (hit.feat) activate(hit.feat, hit.feat._node);
      else if (hadSheet && !(sheetState && sheetState.kind === 'route')) dismissSheet(false);
      if (!hadSheet && !sheet.hidden) first.opened = sheetState;
    }
    // The second tap of a double tap. The first one has been acted on already: take that back, then zoom in.
    function tapAgain(p, now) {
      var first = lastTap;
      if (!first || now - first.t >= TAP_AGAIN || Math.hypot(p.x - first.x, p.y - first.y) >= 32) return false;
      lastTap = null;
      stopAnim(); stopInertia();
      if (first.before) {
        // a sheet was open before: the first tap put another in its place or closed it
        if (sheetState !== first.before && first.before.reopen) {
          if (first.sel) select(first.sel);
          first.before.reopen();
          stopAnim();
        }
      } else if (first.opened && !sheet.hidden && sheetState === first.opened) dismissSheet(false);
      view = clampView(first.view);
      apply();
      zoomAt(p.x, p.y, 2, true);
      return true;
    }
    /* A tap on the map ends with a click, and by then the sheet it opened, or buttons that moved, can lie under
       the finger. That click belongs to the map: nothing else may take it. A second tap that lands there within
       the double-tap time belongs to the map as well. A press that began on the sheet or on a button is told
       apart by where the finger went down. */
    var overlays = [sheet, $('#zoom'), $('#floors'), $('#map-top')], pressedOver = null, tapEnd = 0;
    function overlayOf(n) {
      if (!n || !n.nodeType) return null;   // an event sent to the window itself (a script's, never a finger's)
      for (var i = 0; i < overlays.length; i++) if (overlays[i] && overlays[i].contains(n)) return overlays[i];
      return null;
    }
    window.addEventListener('pointerdown', function (e) { pressedOver = overlayOf(e.target); }, true);
    window.addEventListener('click', function (e) {
      var began = pressedOver, now = performance.now(), mine = tapEnd && now - tapEnd < 500;
      pressedOver = null; tapEnd = 0;
      if (currentTab !== 'map') return;
      if (!overlayOf(e.target)) {
        /* The other way round: the finger came down on a button that was still rising with the sheet, and the
           click has landed on the map under it. The map has not seen that tap, and the button does not get it.
           Within the double-tap time it is the second tap. */
        if (began && e.detail !== 0 && svg.contains(e.target) && !picker && lastTap && tapAgain(pt(e), now)) { e.preventDefault(); e.stopPropagation(); }
        return;
      }
      if (!began) {
        // no press began here: this click ends a tap on the map (a click from the keyboard has detail 0)
        if (mine && e.detail !== 0) { e.preventDefault(); e.stopPropagation(); }
        return;
      }
      if (!picker && lastTap && tapAgain(pt(e), now)) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    svg.addEventListener('wheel', function (e) {
      e.preventDefault();
      stopAnim(); stopInertia();
      var p = pt(e);
      var dy = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
      zoomAt(p.x, p.y, Math.exp(-dy * (e.ctrlKey ? 0.012 : 0.0022)), false);
    }, { passive: false });
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (t) { wrap.addEventListener(t, function (e) { e.preventDefault(); }); });
    /* A page opened or reloaded at #map: the browser gives the focus to the element of that id, which is the map, and
       would draw the keyboard ring around all of it for a visitor who has not touched a key. The focus stays where the
       browser put it; the ring waits for the first key (.quiet-focus in app.css). */
    if (location.hash === '#map') {
      wrap.classList.add('quiet-focus');
      doc.addEventListener('keydown', function keyUsed() {
        wrap.classList.remove('quiet-focus');
        doc.removeEventListener('keydown', keyUsed, true);
      }, true);
    }
    svg.addEventListener('keydown', function (e) {
      var t = e.target;
      if (t !== svg && (e.key === 'Enter' || e.key === ' ')) {
        var fid = t.getAttribute && t.getAttribute('data-fid'), sg = t.getAttribute && t.getAttribute('data-seg');
        if (sg != null) { e.preventDefault(); showRouteSeg(+sg); }
        else if (fid) { e.preventDefault(); activate(featIndex[fid], t, true); }
        return;
      }
      var step = 70, handled = true;
      if (e.key === 'ArrowLeft') setView({ s: view.s, x: view.x + step, y: view.y });
      else if (e.key === 'ArrowRight') setView({ s: view.s, x: view.x - step, y: view.y });
      else if (e.key === 'ArrowUp') setView({ s: view.s, x: view.x, y: view.y + step });
      else if (e.key === 'ArrowDown') setView({ s: view.s, x: view.x, y: view.y - step });
      else if (e.key === '+' || e.key === '=' || e.key === ';') zoomAt(size.w / 2, size.h / 2, 1.5, true);
      else if (e.key === '-' || e.key === '_') zoomAt(size.w / 2, size.h / 2, 1 / 1.5, true);
      else if (e.key === '0') fitAll(true);
      else handled = false;
      if (handled) e.preventDefault();
    });
    $('#zoom').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var z = b.getAttribute('data-zoom');
      var cy = (size.h - sheetInset) / 2, cx = (size.w - sheetInsetR) / 2;
      if (z === 'in') zoomAt(cx, cy, 1.6, true);
      else if (z === 'out') zoomAt(cx, cy, 1 / 1.6, true);
      // 元の位置に戻す, under the zoom buttons where the hand that zooms finds it: the start of the floor, as its button gives it
      else if (z === 'fit') fitAll(true);
    });

    /* ---- selection, facilities */
    // can a tap open this feature? (the same rule as when the layers are built)
    function canOpen(f) {
      if (!f || f.k === 'label') return false;
      if (f._floor === 'campus') return !!f.t && f.k !== 'road';
      if (f.a) return true;
      var pl = f.pl ? placeById[f.pl] : null;
      return !!(f.p && TAPPABLE[f.k] && (pl || f.k !== 'lawn'));
    }
    /* byKey: opened with Enter or Space. The focus then goes into the sheet, as on the other tabs, and comes back to
       the feature when the sheet closes. After a tap it stays where it is, so that the map can be used on. */
    function activate(f, node, byKey) {
      if (!f) return;
      var keep = !byKey;
      if (f.pl && placeById[f.pl]) {
        select(f);
        openPlace(f.pl, node && node.focus ? node : null, { keepFocus: keep });
        ensureVisible(f);
      } else if (mode === 'campus') {
        if (!f.t) return;
        select(f);
        openPoi(f, node, keep);
        ensureVisible(f);
      } else {
        select(f);
        openFacility(f, node, keep);
        ensureVisible(f);
      }
    }
    function select(f) {
      clearSel();
      selected = f;
      var L = layers[f._floor]; if (!L) return;
      if (f.p) {
        var d = ringsToD(f.p);
        L.gSel.appendChild(sv('path', { class: 'sel-halo selmark', d: d }));
        L.gSel.appendChild(sv('path', { class: 'sel-outline selmark', d: d }));
      } else if (f.a) {
        addRing(L, f.a[0], f.a[1], 'selmark', 17, f);
        if (L === curLayer()) relayout();
      }
    }
    function addRing(L, x, y, cls, r, f) {
      // the rings of the toilet filter are in ink (a toilet is blue and red itself); an accessible toilet's ring keeps
      // its own teal, which marks nothing else
      var wc = cls === 'facmark' && f && /^(wc|wcp)$/.test(f.k) ? ' wc' : cls === 'facmark' && f && /^(wc_acc|accp)$/.test(f.k) ? ' wc acc' : '';
      var g = sv('g', { class: 'ringg ' + cls + wc, 'data-x': x, 'data-y': y, 'data-pin': f && f._pin ? f.i : null, transform: 'translate(' + x + ' ' + y + ') scale(' + (1 / view.s) + ')' }, [
        sv('circle', { class: 'ring-fill', r: r || 20 }), sv('circle', { class: 'ring', r: r || 20 })
      ]);
      // the HQ room's caption goes above its ring: below it lies the name of the office wing
      var hq = cls === 'facmark' && f && f.pl === 'bc';
      var tag = cls !== 'facmark' ? '' : hq ? say('tag-hq') : facilityTag(f) ? say(facilityTag(f) === '女子' ? 'tag-women' : 'tag-men') : '';
      if (tag) g.appendChild(sv('text', { class: 'ring-tag', y: hq ? -(r || 20) - 5 : (r || 20) + 12, text: tag }));
      L.gSel.appendChild(g);
    }
    /* Keyboard focus on a room or another shape is drawn like the selection, in the focus colour and with a width
       that does not change with the scale (an outline would be scaled with the map, down to a hairline). A pin has
       the outline of the style sheet: pins are not scaled. Either is brought into view; the scale stays. */
    function clearFocusMark() {
      for (var k in layers) $$('.focusmark', layers[k].gSel).forEach(function (n) { n.parentNode.removeChild(n); });
    }
    function markFocus(e) {
      clearFocusMark();
      var t = e.target, fid = t !== svg && t.getAttribute ? t.getAttribute('data-fid') : null, f = fid ? featIndex[fid] : null;
      if (!f) return;
      var byKey = true;
      try { byKey = t.matches(':focus-visible'); } catch (err) { /* a browser without :focus-visible: drawn as for the keyboard */ }
      if (!byKey) return;
      var L = layers[f._floor];
      if (L && !f._pin && (f.p || f.l)) {
        var d = f.p ? ringsToD(f.p) : lineToD(f.l);
        L.gSel.appendChild(sv('path', { class: 'focus-halo focusmark', d: d }));
        L.gSel.appendChild(sv('path', { class: 'focus-ring focusmark', d: d }));
      }
      keepFocusSeen(t, f);
    }
    /* A move under way (the overview after a sheet is closed) is waited for, and so are the zoom and floor buttons
       that slide back down with it: judged in the middle of it, a room at the edge of the plan lay under a button
       still on its way and the overview was moved aside. The move is never stopped halfway. */
    function keepFocusSeen(t, f) {
      if (doc.activeElement !== t) return;
      if (anim) { window.setTimeout(function () { keepFocusSeen(t, f); }, 60); return; }
      var bb = f._pin ? pinBox(f._pin) : bboxOf(f);
      if (!boxClear(bb[0] * view.s + view.x, bb[1] * view.s + view.y, bb[2] * view.s + view.x, bb[3] * view.s + view.y)) ensureVisible(f, false, true, true);
    }
    /* Is this box (pixels, from the map's corner) whole on the map and clear of the controls and the sheet? The
       bands of clearPad() are wider than the controls themselves, to keep a place well away from them; a feature
       that is in plain sight is not moved for the keyboard. What lies on top at the middle and the corners decides. */
    function boxClear(x0, y0, x1, y1) {
      if (x0 < 0 || y0 < 0 || x1 > size.w - sheetInsetR || y1 > size.h - sheetInset) return false;
      var r = svg.getBoundingClientRect(), pts = [[(x0 + x1) / 2, (y0 + y1) / 2], [x0 + 1, y0 + 1], [x1 - 1, y0 + 1], [x0 + 1, y1 - 1], [x1 - 1, y1 - 1]];
      for (var i = 0; i < pts.length; i++) {
        var top = doc.elementFromPoint(r.left + pts[i][0], r.top + pts[i][1]);
        if (!top || !svg.contains(top)) return false;
      }
      return true;
    }
    svg.addEventListener('focusin', markFocus);
    svg.addEventListener('focusout', clearFocusMark);
    // a pin shown from afar only while it had the focus (nearPins) goes once the focus has moved on
    svg.addEventListener('focusout', function (e) {
      var p = e.target && e.target.getAttribute && featIndex[e.target.getAttribute('data-fid')];
      if (p && p._pin && p._pin.near && !p._pin.far) window.setTimeout(function () { if (ready) relayout(); }, 0);
    });
    function clearSel() {
      selected = null;
      for (var k in layers) $$('.selmark', layers[k].gSel).forEach(function (n) { n.parentNode.removeChild(n); });
    }
    /* Bring a feature into the part of the map that the controls and the sheet leave free. zoomIn: come closer
       as well, as for a place that was asked for. panOnly: the scale stays as the visitor left it (the screen was
       turned or changed its size). */
    function ensureVisible(f, zoomIn, panOnly, glyph) {
      // what lies on another floor, or on the other map, has no place in this view
      if (layers[f._floor] !== curLayer()) return;
      var bb = glyph && f._pin ? pinBox(f._pin) : bboxOf(f), want, cp = clearPad();
      var pad = { t: cp.t + 4, r: cp.r + (wide ? 6 : 16), b: cp.b + 4, l: cp.l + 4 };
      // for the keyboard's focus a move under way counts as made: it is kept, and moved on from where it ends if need be
      var v = panOnly && anim ? anim.to : view;
      var x0 = bb[0] * v.s + v.x, x1 = bb[2] * v.s + v.x, y0 = bb[1] * v.s + v.y, y1 = bb[3] * v.s + v.y;
      var wpx = x1 - x0, hpx = y1 - y0;
      var inside = x0 >= pad.l && x1 <= size.w - pad.r && y0 >= pad.t && y1 <= size.h - pad.b;
      if (panOnly) {
        /* Across and down are settled apart. The feature is left where it is when it is in view that way, or when
           it is longer than the free part and reaches over its middle (the visitor has come that close); else it
           is brought to the middle. */
        var ax = (pad.l + size.w - pad.r) / 2, ay = (pad.t + size.h - pad.b) / 2;
        var okx = (x0 >= pad.l && x1 <= size.w - pad.r) || (wpx > size.w - pad.l - pad.r && x0 <= ax && x1 >= ax);
        var oky = (y0 >= pad.t && y1 <= size.h - pad.b) || (hpx > size.h - pad.t - pad.b && y0 <= ay && y1 >= ay);
        if (!okx || !oky) setView({ s: v.s, x: okx ? v.x : ax - (bb[0] + bb[2]) / 2 * v.s, y: oky ? v.y : ay - (bb[1] + bb[3]) / 2 * v.s }, true);
        return;
      } else if (!f.p && !f.l) {
        // a pin: come close enough to see what is around it, never closer
        want = Math.max(view.s, Math.min(limits().max, mode === 'campus' ? fitView(modeBBox()).s * 2.4 : 1.1));
        if (inside && want === view.s) return;
      } else {
        var small = Math.max(wpx, hpx) < 46;
        if (inside && !small && !zoomIn) return;
        var target = fitView(bb, { t: pad.t + 20, r: pad.r + 30, b: pad.b + 20, l: pad.l + 30 });
        want = Math.min(target.s, Math.max(view.s, 130 / Math.max(1, Math.max(bb[2] - bb[0], bb[3] - bb[1]))));
        if (!zoomIn && !small) want = Math.min(want, view.s);
      }
      var aw = size.w - pad.l - pad.r, ah = size.h - pad.t - pad.b;
      setView({ s: want, x: pad.l + aw / 2 - (bb[0] + bb[2]) / 2 * want, y: pad.t + ah / 2 - (bb[1] + bb[3]) / 2 * want }, true);
    }
    // the facility's rings drawn again in the language chosen (their tags), with nothing said and the view kept
    function setFacilityQuiet(key) { quietFac = true; try { setFacility(key, false); } finally { quietFac = false; } }
    var quietFac = false;
    function setFacility(key, reveal) {
      facility = key || null;
      for (var k in layers) $$('.facmark', layers[k].gSel).forEach(function (n) { n.parentNode.removeChild(n); });
      var pressed = null;
      $$('#map-chips .chip').forEach(function (c) {
        var on = c.getAttribute('data-key') === facility;
        c.setAttribute('aria-pressed', on ? 'true' : 'false');
        if (on) pressed = c;
      });
      // The HQ is shown and counted with the desks (see register), so the words for them are those of the chip.
      var counts = {}, said = [];
      if (facility) {
        (facilityIndex[facility] || []).forEach(function (f) {
          counts[f._floor] = (counts[f._floor] || 0) + 1;
          var L = layers[f._floor]; if (!L) return;
          var c = centerOf(f);
          addRing(L, c[0], c[1], 'facmark', 18, f);
        });
      }
      // The counter on a floor button is for the eye. The name of the button says it in words, and so does the
      // message below. While counters are shown, the names of the floors stand lower (.counted in app.css).
      $('#floors').classList.toggle('counted', !!facility);
      $('#floors').classList.toggle('wc', facility === 'wc');
      $('#floors').classList.toggle('acc', facility === 'wc_acc');
      facWords = { key: facility, counts: counts };
      $$('#floors button').forEach(function (b) {
        var k = b.getAttribute('data-floor'), n = counts[k] || 0;
        var badge = $('.badge', b);
        if (badge) badge.parentNode.removeChild(badge);
        if (!n) return;
        b.appendChild(el('span', { class: 'badge', 'aria-hidden': 'true', text: String(n) }));
        said.push(say('nOnFloor', { f: floorShort(k), n: n }));
      });
      floorWords();
      if (facility && reveal) {
        if (mode !== 'building') setMode('building');
        if (!counts[floor]) { var pref = ['1F', '2F', 'B1F', '3F']; for (var i = 0; i < pref.length; i++) if (counts[pref[i]]) { setFloor(pref[i]); break; } }
        fitAll(true);
      }
      relayout();
      if (!quietFac) announce(facility ? say('showingFac', { n: facilityName(facility), c: said.join(inEn() ? '; ' : '、') }) : '');
      if (pressed) showChip(pressed);
    }
    // A chip that was switched on from elsewhere (a button on another tab) may lie outside its row: the row is
    // scrolled, never the page.
    function showChip(chip) {
      var row = chip.parentNode, r = row.getBoundingClientRect(), c = chip.getBoundingClientRect(), m = 12;
      if (!c.width || !r.width) return;
      if (c.left < r.left + m) row.scrollLeft += c.left - r.left - m;
      else if (c.right > r.right - m) row.scrollLeft += c.right - r.right + m;
    }
    // the words for a facility shown on the map, as its chip has them (the HQ is shown and counted with the desks)
    function facilityName(key) { return key === 'info' ? say('chip-info') : key ? say('hit-' + key) : ''; }
    // The name of a floor button, with what its marks show: 「1階、トイレ16か所、お気に入り2か所」. Without marks it is
    // the floor's name alone, the button's own text.
    // In English the button shows the floor's code (B1F, 1F …) and its name starts with that code, so that a visitor
    // who speaks what they see can still name it, and then says the floor in words: 「1F, 1st floor」.
    var facWords = { key: null, counts: {} };
    function floorWords() {
      $$('#floors button').forEach(function (b) {
        var k = b.getAttribute('data-floor'), n = facWords.counts[k] || 0, m = favFloors[k] || 0;
        var w = [inEn() ? floorShort(k) + ', ' + floorName(k) : floorName(k)];
        if (b.firstChild && b.firstChild.nodeType === 3) b.firstChild.nodeValue = floorShort(k);
        if (n) w.push(say('facN', { w: facilityName(facWords.key), n: n }));
        if (m) w.push(say('favsN', { n: m }));
        if (w.length > 1 || inEn()) b.setAttribute('aria-label', w.join(inEn() ? '; ' : '、')); else b.removeAttribute('aria-label');
      });
    }

    /* ---- favourites: every place that holds a project the visitor has starred is marked, on every floor, whether it
       is on screen or not. A room or a hall gets a band of the favourites' colour inside its outline (it lies under the
       names, pins, routes and rings, and leaves the walls and the rooms beside it as they are) and a badge, the guide's
       star in a disc (placeFavBadges); a pin gets the same badge on the shoulder of its balloon and an outline of that
       colour. The campus map has the school as one shape: its 飲食エリア pin stands for 第1体育館 and is marked when
       that holds a favourite. The button of a floor that holds any shows the badge too, and its name says how many.
       With no favourites nothing is drawn. */
    // favAt: the places marked on the plans of the floors, by mapPlace (while it rains the place of 4A on the lawn: its box
    // in 第1体育館 is marked); favGo: by where the project takes place (placeIdOf: 第1体育館 then), for the campus map
    var favAt = Object.create(null), favGo = Object.create(null), favFloors = {}, favOnCampus = false, favKey = null;
    // the star of the icons (ICONS.star), 11 px across, round its middle
    var BADGE_STAR = 'M0 -5.6L1.65 -2.24 5.32 -1.74 2.66 .86 3.29 4.53 0 2.82-3.29 4.53-2.66 .86-5.32-1.74-1.65-2.24z';
    function badgeShapes() { return [sv('circle', { class: 'fb-disc', r: 7.5 }), sv('path', { class: 'fb-star', d: BADGE_STAR })]; }
    // the badge of a pin: on the upper right of the round part of its balloon (pinBody), half outside it, clear of
    // the code or the dot in the middle; on the upper left where a name or a pin is in the way (placeFavBadges), then
    // on the lower right and the lower left (low: where a small area that pins keep clear of, L.clears, is above: 5D)
    function favSpot(pin, left, low) {
      var b = pin.body || [0, 0], d = pin.f.k === 'marker' ? 12 : 10;
      return [b[0] + (left ? -d : d), b[1] + (low ? d : -d)];
    }
    /* pid: the place of a favourite the pin stands for, or none. The badge is drawn right after the pin, not in it, so
       that the pin's focus ring keeps to the pin; placeFavBadges moves it with the pin. It is no part of what the pin
       covers (pin.ext), so every name and pin keeps its place; it goes where it is free. A marker's outline of the
       favourites' colour is a copy of its balloon drawn under it, wider, so the balloon keeps its own rim (at night a
       1年生 balloon is of the favourites' yellow itself). */
    function setPinFav(pin, pid) {
      if (pin.favG) { pin.favG.parentNode.removeChild(pin.favG); pin.favG = null; }
      if (pin.favRing) { pin.g.removeChild(pin.favRing); pin.favRing = null; }
      pin.g.classList.toggle('fav', !!pid);
      if (!pid) return;
      pin.favG = sv('g', { class: 'favbadge', 'data-place': pid, 'data-pin': pin.f.i, 'aria-hidden': 'true', style: 'display:none' }, badgeShapes());
      pin.g.parentNode.insertBefore(pin.favG, pin.g.nextSibling);
      var drop = pin.f.k === 'marker' && $('path.drop', pin.g);
      if (drop) { pin.favRing = sv('path', { class: 'favring', d: drop.getAttribute('d'), transform: drop.getAttribute('transform') || '' }); pin.g.insertBefore(pin.favRing, drop); }
    }
    function syncFavs() {
      favAt = Object.create(null); favGo = Object.create(null);
      F.projects.forEach(function (p) { if (isFav(p.id)) { favAt[mapPlace(p)] = true; favGo[placeIdOf(p)] = true; } });
      if (!built) return;
      syncWeather();
      favFloors = {}; favOnCampus = false;
      for (var k in layers) {
        var L = layers[k], seen = {};
        if (L.gFav) clear(L.gFav);
        L.favs = [];
        L.feats.forEach(function (f) {
          var pid = k === 'campus' ? f.go : f.pl, on = !!(pid && (k === 'campus' ? favGo : favAt)[pid] && placeById[pid] && (k === 'campus' || holds(f)));
          if (!f._node) return;
          if (f._node.getAttribute('aria-label') != null) f._node.setAttribute('aria-label', k === 'campus' ? favSaid(mapName(f.t || ''), on) : ariaFor(f));
          if (f._pin) setPinFav(f._pin, on ? pid : null);
          // the name of a favourite room stands on a rim of the room's own colour (.favname in app.css), which cuts the
          // band where a letter comes near the wall and is unseen elsewhere; a room of two colours has none
          if (f._lb && !f._lb.icon) {
            var pc = on && f.p ? mapKinds(placeById[f.pl]) : null;
            if (pc && pc.length === 1) f._lb.g.setAttribute('class', 'favname ' + pc[0]); else f._lb.g.removeAttribute('class');
          }
          if (!on) return;
          if (f.p && L.gFav) {
            // the band: a stroke on the outline, twice as wide as it is to be seen, cut to the inside of the room
            var d = ringsToD(f.p), cid = 'favclip-' + String(f.i).replace(/[^A-Za-z0-9_-]/g, '_');
            L.gFav.appendChild(sv('clipPath', { id: cid }, sv('path', { d: d, 'clip-rule': 'evenodd' })));
            // under it a wider stroke of --fav-edge, seen as a thin rim along its inner side: it keeps the band apart
            // from the strong colours of the rooms (the gold of the band is close to the yellow of the food hall)
            L.gFav.appendChild(sv('path', { class: 'favedge', d: d, 'clip-path': 'url(#' + cid + ')' }));
            L.gFav.appendChild(sv('path', { class: 'favband', 'data-place': pid, d: d, 'clip-path': 'url(#' + cid + ')' }));
            var bg = sv('g', { class: 'favbadge', 'data-place': pid, style: 'display:none' }, badgeShapes());
            L.gFav.appendChild(bg);
            L.favs.push({ g: bg, f: f });
          }
          if (!seen[pid]) { seen[pid] = true; if (k === 'campus') favOnCampus = true; else favFloors[k] = (favFloors[k] || 0) + 1; }
        });
      }
      $$('#floors button').forEach(function (b) {
        var mk = $('.favmark', b), on = !!favFloors[b.getAttribute('data-floor')];
        if (mk && !on) b.removeChild(mk);
        if (!mk && on) b.appendChild(el('span', { class: 'favmark', 'aria-hidden': 'true' }, sv('svg', { viewBox: '-8 -8 16 16' }, badgeShapes())));
      });
      floorWords();
      syncFavKey();
      // drawAway: the names were set again above; it gives the places the rain programme has emptied their note again
      // (「（雨天のため…に移動しています）」) and lays the map out
      if (ready) drawAway();
    }
    // the legend's row for the favourites, on the map that shows any
    function syncFavKey() { if (favKey) favKey.hidden = !(mode === 'campus' ? favOnCampus : Object.keys(favFloors).length); }
    /* Opens the map at the favourites (from the home tab and the list): on the floor that is on screen if it holds any,
       else on the floor that holds the most (of floors with as many, the first of 1階, 2階, 地下1階, 3階, the order of
       the facility chips), fitted to them there but never closer than 0.6, where the rooms' names can be read, so that
       a single place is seen among its neighbours. It never goes through the floors: their buttons show where the rest
       are, and the message says it. */
    function showFavPlaces() {
      if (mode !== 'building') setMode('building');
      if (!favFloors[floor]) {
        var pref = ['1F', '2F', 'B1F', '3F'], most = null;
        for (var i = 0; i < pref.length; i++) if ((favFloors[pref[i]] || 0) > (most ? favFloors[most] : 0)) most = pref[i];
        if (most) setFloor(most);
      }
      var L = curLayer(), items = [];
      L.feats.forEach(function (f) {
        if (!f.pl || !favAt[f.pl] || !f._node || !holds(f)) return;
        // a pin with room for its badge above and to the right
        var pe = f._pin && (f._pin.ext || (f._pin.ext = pinExtent(f)));
        if (pe) items.push({ p: [f._pin.x, f._pin.y], e: [-pe[0] + 6, -pe[1] + 16, pe[2] + 16, pe[3] + 6] });
        else if (f.p) { var b = bboxOf(f); items.push({ p: [b[0], b[1]], e: [6, 6, 6, 6] }, { p: [b[2], b[3]], e: [6, 6, 6, 6] }); }
      });
      if (items.length) setView(fitItems(items, clearPad(), Math.max(0.6, overviewView().s)), true);
      var said = [];
      ['B1F', '1F', '2F', '3F'].forEach(function (k) { if (favFloors[k]) said.push(say('nOnFloor', { f: floorShort(k), n: favFloors[k] })); });
      announce(said.length ? say('showingFavs', { c: said.join(inEn() ? '; ' : '、') }) : '');
    }
    var live = el('div', { class: 'vh', role: 'status', 'aria-live': 'polite' });
    wrap.appendChild(live);
    function announce(t) { live.textContent = t; }

    /* ---- route overlay */
    // routeSeg: the part of the route that was shown last; routeFit: the size of the map when it was fitted
    var routeNow = null, routeSeg = 0, routeFit = null, picker = null;
    // ext: what the mark covers around its point, in px [left, top, right, bottom] (declutter() keeps it clear)
    function routePin(L, x, y, node, ext) {
      node.setAttribute('transform', 'translate(' + x + ' ' + y + ') scale(' + (1 / view.s) + ')');
      L.routePins.push({ g: node, x: x, y: y, ext: ext });
      L.gRouteTop.appendChild(node);
    }
    /* The badge where the route leaves a floor: an arrow up or down and the name of the next floor (2階, 地下1階:
       not 2F, which on this map is also the name of a class), in a pill as wide as its text. */
    function badgeWidth(toFloor) { return Math.round(emWidth(floorName(toFloor)) * 11.5) + 30; }
    function floorBadge(toFloor, up, segIndex, type) {
      var name = floorName(toFloor), w = badgeWidth(toFloor), h = w / 2, ax = 13 - h;
      // it has the colour of the floor it names (app.css)
      var g = sv('g', { class: 'rpin link fl-' + toFloor, 'data-seg': segIndex, tabindex: '0', role: 'button', 'aria-label': say('routeBadge', { how: say(type === 'ev' ? 'byEv' : 'byStairs'), f: name }) });
      g.appendChild(sv('rect', { class: 'hit', x: -Math.max(30, h + 6), y: -40, width: 2 * Math.max(30, h + 6), height: 46 }));
      g.appendChild(sv('path', { class: 'pill', d: 'M' + (11 - h) + ' -34h' + (w - 22) + 'a11 11 0 0 1 0 22h' + (17 - h) + 'l-6 8-6-8h' + (17 - h) + 'a11 11 0 0 1 0-22z' }));
      g.appendChild(sv('path', { class: 'arw', d: up ? 'M' + (ax - 4) + ' -20.5l4-4.5 4 4.5' : 'M' + (ax - 4) + ' -25l4 4.5 4-4.5' }));
      g.appendChild(sv('text', { x: 6, y: -19, text: name }));
      return g;
    }
    function drawRoute(rt, ends) {
      routeNow = null; routeSeg = 0; routeFit = null;
      routeEnds = rt && ends ? ends : null;
      for (var k in layers) {
        var Lk = layers[k];
        if (!Lk.gRoute) continue;
        clear(Lk.gRoute); clear(Lk.gRouteTop); Lk.routePins = [];
      }
      var on = {};
      if (rt && rt.segs && rt.segs.length) {
        routeNow = rt;
        rt.segs.forEach(function (sg, i) {
          var L = layers[sg.floor]; if (!L || !L.gRoute) return;
          on[sg.floor] = true;
          var p = sg.pts, n = p.length;
          if (n >= 4) {
            var d = lineToD(p);
            L.gRoute.appendChild(sv('path', { class: 'route-bg', d: d }));
            L.gRoute.appendChild(sv('path', { class: 'route', d: d }));
          }
          if (i === 0) routePin(L, p[0], p[1], sv('g', { class: 'rpin start' }, [sv('circle', { r: 8 }), sv('circle', { class: 'in', r: 3 })]), [-10, -10, 10, 10]);
          else if (rt.links[i - 1].t === 'ev') {
            /* Out of the lift: the mark there is the lift's own sign in the colour of the route. It lies where the
               name EV of the lift is written, which gives way to it (declutter), so the letters are not covered
               by a ring: they are on the mark. */
            routePin(L, p[0], p[1], sv('g', { class: 'rpin lift', 'aria-hidden': 'true' }, [sv('circle', { r: 10 }), sv('text', { y: 3.2, text: 'EV' })]), [-11, -11, 11, 11]);
          } else routePin(L, p[0], p[1], sv('g', { class: 'rpin via' }, sv('circle', { r: 5.5 })), [-7, -7, 7, 7]);
          if (i === rt.segs.length - 1) {
            routePin(L, p[n - 2], p[n - 1], sv('g', { class: 'rpin end' }, [
              sv('path', { d: 'M0 0C-7 -9-11 -13-11 -19a11 11 0 0 1 22 0C11 -13 7 -9 0 0z' }), sv('circle', { class: 'in', cy: -19, r: 4 })
            ]), [-12, -31, 12, 1]);
          } else {
            var lk = rt.links[i], half = badgeWidth(lk.to) / 2;
            routePin(L, p[n - 2], p[n - 1], floorBadge(lk.to, lk.up, i + 1, lk.t), [-half - 1, -35, half + 1, -3]);
          }
        });
      }
      $$('#floors button').forEach(function (b) { b.classList.toggle('on-route', !!on[b.getAttribute('data-floor')]); });
      // the names under the new marks give way to them, and those under the old ones come back
      if (ready) relayout();
    }
    // The route sheet is open: the row of facility buttons is put away (.routing in app.css), whether a line is
    // drawn or not (start and destination can be the same place), and the bar at the top is one row high.
    function setRouting(on) {
      routing = !!on;
      wrap.classList.toggle('routing', routing);
    }
    /* A part of the route as items for fitItems(). The line keeps 10 px clear of the bands in which the controls
       stand. Its marks keep their size on screen and reach beyond the line: the pin at its end stands 31 px above
       its point, a floor badge 35 px above and half its width to each side. */
    function routeItems(i) {
      var sg = routeNow.segs[i], bb = sg.bb, p = sg.pts, n = p.length;
      var last = i === routeNow.segs.length - 1, half = last ? 12 : badgeWidth(routeNow.links[i].to) / 2 + 1;
      var items = [
        { p: [bb[0], bb[1]], e: [10, 10, 10, 10] }, { p: [bb[2], bb[3]], e: [10, 10, 10, 10] },
        { p: [p[0], p[1]], e: [13, 13, 13, 13] },
        { p: [p[n - 2], p[n - 1]], e: [half + 3, last ? 35 : 39, half + 3, 6] }
      ];
      // The last part shows the destination too (the route sheet selects it): the line ends at a door or in the
      // corridor, and the room or the pin it leads to can lie beyond that end, under the bar or the floor buttons.
      if (last && selected && selected._floor === sg.floor) items = items.concat(destItems(selected));
      return items;
    }
    // a room whole with its outline; a pin with its symbol and the ring of the selection around its point (both
    // drawn ox, oy px off where pins were moved apart)
    function destItems(f) {
      if (f._pin) {
        var q = f._pin, e = q.ext, ox = q.ox || 0, oy = q.oy || 0, r = 21;
        return [{ p: [q.x, q.y], e: [Math.max(r, -e[0]) - ox, Math.max(r, -e[1]) - oy, Math.max(r, e[2]) + ox, Math.max(r, e[3]) + oy] }];
      }
      var b = bboxOf(f);
      return [{ p: [b[0], b[1]], e: [6, 6, 6, 6] }, { p: [b[2], b[3]], e: [6, 6, 6, 6] }];
    }
    // quick: the screen was turned or changed its size, and the part is fitted again without a word
    function showRouteSeg(i, quick) {
      if (!routeNow || !routeNow.segs[i]) return;
      var sg = routeNow.segs[i], p = sg.pts, items = routeItems(i);
      if (mode !== 'building') setMode('building');
      if (floor !== sg.floor) setFloor(sg.floor);
      routeSeg = i;
      routeFit = { w: size.w, h: size.h };
      var pad = clearPad();
      var v = clampView(fitItems(items, pad, 1.5));
      // where this part begins has to be on screen, whatever else must give way
      var sx = p[0] * v.s + v.x, sy = p[1] * v.s + v.y, mg = 14;
      var x0 = pad.l + mg, x1 = size.w - pad.r - mg, y0 = pad.t + mg, y1 = size.h - pad.b - mg;
      if (x1 > x0) v.x += sx < x0 ? x0 - sx : sx > x1 ? x1 - sx : 0;
      if (y1 > y0) v.y += sy < y0 ? y0 - sy : sy > y1 ? y1 - sy : 0;
      setView(v, !quick);
      if (!quick) { announce(say('showingRoute', { f: floorName(sg.floor) })); restartMarch(); }
    }
    /* The dashes of a route move for a few seconds only (app.css, march): endless motion would keep the browser
       drawing every frame. They move again when another part of the route is shown. A new route, and a floor that
       comes back on screen, start them anyway: the lines are put into the page anew. */
    function restartMarch() {
      if (reduceMotion) return;
      var L = curLayer();
      if (!L || !L.gRoute) return;
      $$('.route', L.gRoute).forEach(function (n) {
        n.style.animation = 'none';
        // the style has to be worked out once without the animation, or the old one would simply go on
        n.getBoundingClientRect();
        n.style.animation = '';
      });
    }
    // Is this part of the route in view, marks and all? (6 px of give: a fitted view touches the limits)
    function routePartSeen(i) {
      var v = anim ? anim.to : view, r = itemsRoom(routeItems(i), clearPad(), v.s), t = 6;
      return v.x >= r[0][0] - t && v.x <= r[0][1] + t && v.y >= r[1][0] - t && v.y <= r[1][1] + t;
    }
    /* The free part of the map has changed a little (a bar of the browser came or went) while a whole part of the
       route was in view: the map is moved, not scaled, by the least that brings the part back between the controls.
       Only where it has no room there at this scale any more is the part fitted again, which makes it smaller:
       its ends would lie under the buttons otherwise, and on a phone held sideways such a bar takes a fifth of
       the height. */
    function keepRoutePart(i) {
      var r = itemsRoom(routeItems(i), clearPad(), view.s);
      if (r[0][0] - r[0][1] > 12 || r[1][0] - r[1][1] > 12) { showRouteSeg(i, true); return; }
      var x = r[0][0] > r[0][1] ? (r[0][0] + r[0][1]) / 2 : Math.min(r[0][1], Math.max(r[0][0], view.x));
      var y = r[1][0] > r[1][1] ? (r[1][0] + r[1][1]) / 2 : Math.min(r[1][1], Math.max(r[1][0], view.y));
      view = clampView({ s: view.s, x: x, y: y });
      apply();
    }
    // the part of the route on the floor that is on screen: the one shown last, else the first one there
    function routeSegOnScreen() { return routeSegOn(floor); }
    // the part of the route on a floor: the one shown last if it is there, else the first one there; -1 for none
    function routeSegOn(fl) {
      if (!routeNow || mode !== 'building') return -1;
      if (routeNow.segs[routeSeg] && routeNow.segs[routeSeg].floor === fl) return routeSeg;
      for (var i = 0; i < routeNow.segs.length; i++) if (routeNow.segs[i].floor === fl) return i;
      return -1;
    }
    function pick(cb) {
      picker = cb || null;
      wrap.classList.toggle('picking', !!picker);
    }

    /* ---- floors and modes */
    function showLayers() {
      var key = mode === 'campus' ? 'campus' : floor, act = doc.activeElement, lost = false;
      /* Only the layer on screen is in the document. A layer that is merely hidden would still be laid out by the
         browser, with all its labels, on every change of scale, and its rings would go on pulsing unseen.
         Marks, rings and routes are put into the layers whether they are in the document or not. */
      for (var k in layers) {
        var g = layers[k].g;
        if (k === key) { if (g.parentNode !== vp) vp.appendChild(g); }
        else if (g.parentNode) {
          if (act && g.contains(act)) lost = true;
          g.parentNode.removeChild(g);
        }
      }
      // what had the focus has left with its layer: the map takes it, and the keyboard goes on from there
      if (lost) { try { svg.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
      $$('#floors button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-floor') === floor ? 'true' : 'false'); });
      $('#floors').hidden = mode === 'campus';
      $('#map-chips').hidden = mode === 'campus';
      $$('#legend [data-for]').forEach(function (d) { d.hidden = d.getAttribute('data-for') !== mode; });
      syncFavKey();
      $$('#map-mode button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-mode') === mode ? 'true' : 'false'); });
      lodScale = 0;
      relayout();
    }
    function setFloor(f) {
      if (!layers[f]) return;
      floor = f;
      showLayers();
      announce(favFloors[f] ? say('showingFloorFav', { f: floorName(f), n: favFloors[f] }) : say('showingFloor', { f: floorName(f) }));
    }
    function setMode(m) {
      if (m === mode || (m === 'campus' && !C)) return;
      if (!sheet.hidden) closeSheet(false);
      mode = m;
      showLayers();
      stopAnim(); stopInertia();
      /* Each map opens at its start, the view 元の位置に戻す gives it: the campus at the school, the building at the
         floor's overview. Coming back to where the visitor left the other map (a view kept per mode) put the campus
         wherever it was last panned or zoomed, and its very first view used other margins than 元の位置に戻す. Where
         the page means a particular spot (a place, a route, a facility), it sets its own view right after. */
      view = clampView(overviewView());
      apply();
    }
    // What a floor itself draws: everything on it except the outlines of the buildings. [x0, y0, x1, y1], worked out once.
    function ownBox(L) {
      if (L.own) return L.own;
      var b = [Infinity, Infinity, -Infinity, -Infinity];
      L.feats.forEach(function (f) {
        if (f.k === 'bldg') return;
        var q = bboxOf(f);
        if (q[0] < b[0]) b[0] = q[0]; if (q[1] < b[1]) b[1] = q[1]; if (q[2] > b[2]) b[2] = q[2]; if (q[3] > b[3]) b[3] = q[3];
      });
      return (L.own = b[0] < b[2] ? b : modeBBox());
    }
    function buildFloorButtons() {
      var box = clear($('#floors'));
      B.floors.forEach(function (k) {
        // the name is 地下1階, 1階 …: on this map 3F and 5F are names of classes
        // (in English the code, B1F, 1F …, with the name in words: floorWords)
        var b = el('button', { type: 'button', data: { floor: k }, text: floorShort(k) });
        b.addEventListener('click', function () {
          if (!sheet.hidden && !(sheetState && sheetState.kind === 'route')) dismissSheet(false);
          // While a route is shown, a floor it passes is shown at its part of the route, as the route sheet's own
          // steps show it (the whole plan left that part a few dots beside the sheet); pressed again, it fits that
          // part anew. Picking a start on the map, the visitor looks for a place, so the floor's start serves better.
          var ri = picker ? -1 : routeSegOn(k);
          if (ri >= 0) { showRouteSeg(ri); return; }
          setFloor(k);
          // Otherwise a floor button always shows that floor from its start: the overview of 元の位置に戻す for it (the
          // whole plan, or the floor's own drawing where that is small: 3F, B1F). Pressed on the floor that is shown, it
          // brings it back the same way. Keeping the view between floors that lie over each other left 2F off centre
          // after 3F, at 3F's close view of its one wing. The page's own changes of floor (a place, the favourites)
          // set theirs.
          fitAll(true);
        });
        box.appendChild(b);
      });
      $$('#map-mode button').forEach(function (b) {
        if (b.getAttribute('data-mode') === 'campus' && !C) b.hidden = true;
        b.addEventListener('click', function () {
          var m = b.getAttribute('data-mode');
          // Pressed on the map that is shown, it brings that map back to its start, as a floor button does on its floor
          if (m === mode) {
            if (!sheet.hidden && !(sheetState && sheetState.kind === 'route')) dismissSheet(false);
            fitAll(true);
            return;
          }
          if (!sheet.hidden) dismissSheet(false);
          setMode(m);
        });
      });
      if (!C) $('#map-mode').hidden = true;
    }
    function buildChips() {
      var box = clear($('#map-chips'));
      var defs = [['wc', 'wc'], ['wc_acc', 'acc'], ['ev', 'ev'], ['info', 'info'], ['ticket', 'ticket'], ['food', 'food']];
      defs.forEach(function (d) {
        if (!facilityIndex[d[0]] || !facilityIndex[d[0]].length) return;
        var b = el('button', { type: 'button', class: 'chip', 'aria-pressed': d[0] === facility ? 'true' : 'false', data: { key: d[0] } }, [icon(d[1]), say('chip-' + d[0])]);
        b.addEventListener('click', function () { if (!sheet.hidden) dismissSheet(false); setFacility(facility === d[0] ? null : d[0], true); });
        box.appendChild(b);
      });
      chipBar();
    }
    /* The row of facility chips is wider than a phone: a thin bar under it shows that there is more and where the row
       stands, all the time (a phone's own scroll bar shows only while the row is being moved). It is only a sign: the
       row is moved by the finger, the wheel or the keys, as before. Not shown when the whole row is in view. */
    var chipTrack = null, chipThumb = null;
    function chipBar() {
      var row = $('#map-chips');
      if (!chipTrack) {
        chipThumb = el('i');
        chipTrack = el('div', { class: 'chip-bar', 'aria-hidden': 'true', hidden: true }, [chipThumb]);
        row.parentNode.insertBefore(chipTrack, row.nextSibling);
        row.addEventListener('scroll', chipBar, { passive: true });
        window.addEventListener('resize', chipBar);
        if (window.ResizeObserver) new ResizeObserver(chipBar).observe(row);
        // the web font makes the chips a little wider or narrower when it arrives
        try { if (doc.fonts && doc.fonts.ready && doc.fonts.ready.then) doc.fonts.ready.then(function () { chipBar(); }); } catch (e) { /* measured again on the next resize or scroll */ }
        window.addEventListener('load', function () { chipBar(); });
      }
      var w = row.clientWidth, all = row.scrollWidth;
      if (!w || all <= w + 1) { chipTrack.hidden = true; return; }
      var st = window.getComputedStyle(row), pl = parseFloat(st.paddingLeft) || 0, pr = parseFloat(st.paddingRight) || 0;
      var tw = Math.max(40, w - pl - pr), th = Math.max(24, Math.round(tw * w / all)), max = all - w;
      chipTrack.hidden = false;
      chipTrack.style.left = (row.offsetLeft + pl) + 'px';
      chipTrack.style.top = (row.offsetTop + row.offsetHeight - 4) + 'px';
      chipTrack.style.width = tw + 'px';
      chipThumb.style.width = th + 'px';
      chipThumb.style.transform = 'translateX(' + Math.round((tw - th) * Math.max(0, Math.min(1, row.scrollLeft / max))) + 'px)';
    }
    // built again when the language changes: its words, not its listeners (first)
    function buildLegend() {
      var first = !legendBox, lg = clear($('#legend'));
      // the kinds of rooms as the map paints them (mapKinds); a balloon has the colour of its kind too
      [['mk-class', 'lg-class'], ['mk-stage', 'lg-stage'], ['mk-food', 'lg-food'], ['mk-other', 'lg-other']].forEach(function (r) {
        lg.appendChild(el('div', { class: r[0] === 'mk-other' ? 'wide' : null }, [el('i', { class: r[0] }), say(r[1])]));
      });
      lg.appendChild(el('div', null, [el('i', { class: 'walk' }), say('lg-walk')]));
      lg.appendChild(el('div', null, [el('i', { class: 'stairs' }), say('lg-stairs')]));
      lg.appendChild(el('div', null, [el('i', { class: 'hatch' }), say('lg-closed')]));
      lg.appendChild(el('div', null, [el('i', { class: 'info' }), say('lg-info')]));
      // the toilets as the map draws them: blue and red with the pictogram, or the toilet colour with the wheelchair
      lg.appendChild(el('div', null, [sv('svg', { class: 'sym wc', viewBox: '0 0 24 24', 'aria-hidden': 'true' }, [sv('rect', { class: 'mw', width: 24, height: 24, rx: 4 }), sv('g', { class: 'pict', transform: 'translate(3 3) scale(.75)' }, iconShapes('wc'))]), say('lg-wc')]));
      lg.appendChild(el('div', null, [sv('svg', { class: 'sym wc', viewBox: '0 0 24 24', 'aria-hidden': 'true' }, [sv('rect', { width: 24, height: 24, rx: 4 }), sv('g', { class: 'acc', transform: 'translate(3 3) scale(.75)' }, iconShapes('acc'))]), say('lg-acc')]));
      // the star and the balloon as the map draws them (pinGlyph); a balloon has the colour of its kind, given above
      lg.appendChild(el('div', null, [sv('svg', { class: 'sym star', viewBox: '-12 -13.5 24 23', 'aria-hidden': 'true' }, [sv('path', { d: STAR_D })]), say('lg-ticket')]));
      lg.appendChild(el('div', { class: 'wide' }, [sv('svg', { class: 'sym drop', viewBox: '-13 -33 26 34', 'aria-hidden': 'true' }, [sv('path', { d: DROP_D }), sv('circle', { cy: -20, r: 4 })]),
        say('lg-pin')]));
      // the colours of the floors on a route (the line's change-of-floor pins and the steps of the route sheet)
      lg.appendChild(el('div', { class: 'wide' }, [say('lg-floors'), el('span', { class: 'fl-key' }, ['B1F', '1F', '2F', '3F'].map(function (k) {
        return el('span', { class: 'fl-' + k, text: floorShort(k) });
      }))]));
      $$('div', lg).forEach(function (d) { d.setAttribute('data-for', 'building'); });
      if (C) {
        [['background:var(--m-school);border-color:var(--accent)', 'lg-school'], ['background:var(--m-bldg);border-color:var(--m-bldg-line)', 'lg-univ'],
          ['background:var(--m-lawn);border-color:var(--m-lawn-line)', 'lg-green'], ['background:var(--m-tree);border-color:var(--m-tree-line)', 'lg-trees'],
          ['background:var(--m-water);border-color:var(--m-water-line)', 'lg-water']].forEach(function (r) {
          lg.appendChild(el('div', { 'data-for': 'campus', class: r[1] === 'lg-school' && inEn() ? 'wide' : null }, [el('i', { style: r[0] }), say(r[1])]));
        });
        lg.appendChild(el('div', { 'data-for': 'campus' }, [el('i', { class: 'steps' }), say('lg-steps')]));
        lg.appendChild(el('div', { 'data-for': 'campus', class: 'wide' }, [el('i', { class: 'dots' }), say('lg-way')]));
      }
      // the favourites: a room with its band and badge, for whichever map shows any (syncFavKey)
      favKey = el('div', { class: 'wide fav-key', hidden: true }, [sv('svg', { class: 'sym fav', viewBox: '0 0 32 18', 'aria-hidden': 'true' }, [
        sv('rect', { class: 'fk-room', x: .5, y: .5, width: 23, height: 17 }), sv('rect', { class: 'fk-band', x: 2, y: 2, width: 20, height: 14 }),
        sv('g', { transform: 'translate(24 9)' }, badgeShapes())]),
        say('lg-fav')]);
      lg.appendChild(favKey);
      // for both maps, across the panel
      lg.appendChild(el('p', { class: 'note', text: say('lg-note') }));
      var btn = $('#legend-btn');
      legendBox = lg; legendBtn = btn;
      if (!first) return;
      btn.addEventListener('click', function () {
        var open = lg.hidden;
        lg.hidden = !open;
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      // Escape closes the panel before anything else (a sheet beside it stays): this listener runs first
      doc.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape' || lg.hidden || currentTab !== 'map') return;
        e.preventDefault();
        e.stopPropagation();
        var inside = lg.contains(doc.activeElement);
        closeLegend();
        if (inside) { try { btn.focus({ preventScroll: true }); } catch (err) { btn.focus(); } }
      }, true);
    }
    // The panel goes away when the map is tapped and when a sheet opens. Says whether it was open.
    function closeLegend() {
      if (!legendBox || legendBox.hidden) return false;
      legendBox.hidden = true;
      legendBtn.setAttribute('aria-expanded', 'false');
      return true;
    }

    /* ---- the rain programme (live.js). Some shapes hold in one weather only (f.wx 'dry' or 'rain', build/extras.py):
       the seats of 第1体育館 (288 in fair weather, 210 in the rain) and, in the rain, the boxes of 4A and 4B where the
       78 seats of fair weather stand, with the class projects' own door and its name. A box of that kind has the place
       of its projects (pl lawn-a, lawn-b): while it rains it is where the map shows that place (holds, mapPlace:
       favourites, 地図で見る, a link to the place), and the place's own square on the lawn is drawn faded, saying why
       (setAway: the places that live.js names). Shapes of the other weather are not drawn (.wx-off in app.css), take no
       tap and no focus, and their names are not laid out (lb.off). */
    var wxRain = false, awayPlaces = [];
    function rainNow() { var LV = window.LIVE; return !!(LV && typeof LV.rain === 'function' && LV.rain()); }
    // does the shape stand for its place as the map is now? Not in the other weather, and not a place's own shape
    // while the rain moves its projects into a box of their own
    function holds(f) {
      if (f.wx) return (f.wx === 'rain') === rainNow();
      return !(f.pl && rainBox[f.pl] && rainNow());
    }
    // the place whose shape the map marks for a project: its rain box's place while it rains (4A, 4B: lawn-a, lawn-b,
    // drawn in 第1体育館), else where it takes place (placeIdOf)
    function mapPlace(p) {
      var at = placeIdOf(p);
      return at !== p.place && rainBox[p.place] ? p.place : at;
    }
    function syncWeather() {
      var was = wxRain;
      wxRain = rainNow();
      for (var k in layers) layers[k].feats.forEach(function (f) {
        if (!f.wx) return;
        var off = (f.wx === 'rain') !== wxRain;
        if (f._node) f._node.classList.toggle('wx-off', off);
        if (f._wxl) f._wxl.off = off;
      });
      // when the weather changes, what is selected follows its place to the shape that stands for it now (a link to 4B
      // opened before the store said that it rains: the box in 第1体育館, not the faded square on the lawn); a shape of
      // the other weather is let go. (The faded square tapped while it rains stays selected.)
      if (selected && !holds(selected) && (was !== wxRain || selected.wx)) {
        var alt = selected.pl ? (placeFeat[selected.pl] || []).filter(holds)[0] : null;
        if (alt) { select(alt); if (ready && built) ensureVisible(alt, false, true); } else if (selected.wx) clearSel();
      }
    }
    function drawAway() {
      syncWeather();
      $$('#map .away').forEach(function (n) {
        n.classList.remove('away');
        var f0 = featIndex[n.getAttribute('data-fid')];
        if (f0) n.setAttribute('aria-label', ariaFor(f0));
      });
      awayPlaces.forEach(function (a) {
        (placeFeat[a.place] || []).forEach(function (f) {
          // (the place's box in its rain venue is where it is now)
          if (f.wx || !f._node || f._node.getAttribute('aria-label') == null) return;
          f._node.classList.add('away');
          f._node.setAttribute('aria-label', ariaFor(f) + paren(a.note));
        });
      });
      relayout();
    }
    // away: [{ place, note }], the places the rain programme has emptied (live.js)
    function setAway(away) {
      awayPlaces = away || [];
      if (ready) drawAway(); else if (readyQueue.indexOf(drawAway) < 0) readyQueue.push(drawAway);
    }
    /* The language has changed: the names on the plans, the names said of every mark, the chips, the legend, the
       floor buttons and a route's floor badges follow. The view, the floor, the selection, the route (and its part
       shown) and the facility shown stay as they are. */
    function relang() {
      if (!built) return;
      // what the map said last (地下1階を表示しています) is not left in the old language in its live region
      announce('');
      for (var k in layers) (layers[k].labels || []).forEach(function (lb) {
        if (lb.relang) lb.relang();
        else if (lb.cands && lb.f) { lb.cands = labelCandidates(lb.f); lb.cur = -1; }
      });
      buildChips();
      buildLegend();
      $$('#legend [data-for]').forEach(function (d) { d.hidden = d.getAttribute('data-for') !== mode; });
      syncFavKey();
      // syncFavs names every mark again (ariaFor); the faded places of the live data (drawAway) add their notes after it
      syncFavs();
      if (facility) { var fk = facility, pressed = $('#map-chips .chip[aria-pressed="true"]'); setFacilityQuiet(fk); if (pressed) showChip(pressed); }
      floorWords();
      if (routeNow) { var rt = routeNow, seg = routeSeg, fit = routeFit; drawRoute(rt); routeSeg = seg; routeFit = fit; }
      if (ready) { drawAway(); relayout(); }
      // a hint on screen shows its lines in the new language (not said again: the switch itself is announced)
      if (hintBox) { var hw = hintWords(); $$('p span', hintBox).forEach(function (n, i) { n.textContent = hw[i]; }); }
    }
    // the names on a place have changed (a correction made during the festival): its caption is laid out again
    function relabel(placeId) {
      for (var k in layers) (layers[k].labels || []).forEach(function (lb) {
        var f = lb.cands && lb.g ? featIndex[lb.g.getAttribute('data-lbl')] : null;
        if (f && f.pl === placeId) { lb.cands = labelCandidates(f); lb.cur = -1; }
      });
      (placeFeat[placeId] || []).forEach(function (f) {
        if (f._node && f._node.getAttribute('aria-label') != null && !f._node.classList.contains('away')) f._node.setAttribute('aria-label', ariaFor(f));
      });
      if (ready) { drawAway(); }
    }

    /* ---- a copy of the map
       The admin view (admin.js, 雨天時プログラム) shows the staff the map as visitors see it, with the rain programme on
       or off. It is drawn by the code above, as a second drawing of a floor (buildFloor with copy) in an <svg> of its own:
       the visitor's map (its view, selection, focus, favourites, address) is not touched, and nothing of it is built for
       this. The copy shows no favourite, selection or route (a visitor who has none), takes no tap and no focus
       (aria-hidden: the page says in words what it shows), and is laid out once for its size, as a still view of the map.
       Its look is that of #map: the rules of the page's style sheets for #map are copied once for svg.mapcopy
       (copyStyles), and the patterns and gradients of #map's <defs> are copied into it under ids of their own (COPY_ID),
       as those of a hidden <svg> are not painted. */
    var COPY_ID = 'mc-', copyCss = false, copyLayers = [], copies = [];
    // a list of selectors, split at its top-level commas (not those inside :is(...) or [...])
    function selParts(t) {
      var out = [], depth = 0, start = 0, ch;
      for (var i = 0; i < t.length; i++) {
        ch = t.charAt(i);
        if (ch === '(' || ch === '[') depth++;
        else if (ch === ')' || ch === ']') depth--;
        else if (ch === ',' && !depth) { out.push(t.slice(start, i)); start = i + 1; }
      }
      out.push(t.slice(start));
      return out;
    }
    /* (to the authors of app.css: a rule for the map is copied only where its selector names #map; the copy's
       selector, svg.mapcopy, is less specific than #map, so a rule for the map's elements without #map, as .lbl or .pin
       alone, could win over a #map rule in the copy and not on the visitor's map: write the map's rules with #map. The
       rules are read once, at the first copy: a style sheet for #map added later is not followed. The rules under the
       state classes of .map-wrap (.quiet-focus, .picking) do not apply to the copy, which has neither.) */
    function copyStyles() {
      if (copyCss) return;
      copyCss = true;
      var MAP_SEL = /#map(?![\w-])/;
      function walk(rules) {
        var o = [];
        for (var i = 0; i < rules.length; i++) {
          var r = rules[i], inner;
          if (r.selectorText != null && r.style) {
            var parts = selParts(r.selectorText).filter(function (x) { return MAP_SEL.test(x); });
            if (parts.length) {
              o.push(parts.map(function (x) { return x.replace(/#map(?![\w-])/g, 'svg.mapcopy'); }).join(',') +
                '{' + r.style.cssText.replace(/url\(\s*(["']?)#/g, 'url($1#' + COPY_ID) + '}');
            }
          } else if (r.cssRules && (r.media || r.conditionText != null)) {
            try { inner = walk(r.cssRules); } catch (e) { inner = []; }
            if (inner.length) o.push((r.media ? '@media ' + r.media.mediaText : '@supports ' + r.conditionText) + '{' + inner.join('') + '}');
          }
        }
        return o;
      }
      var out = [];
      Array.prototype.forEach.call(doc.styleSheets, function (sh) {
        // (a sheet of another origin cannot be read: none of the map's rules are there)
        try { out = out.concat(walk(sh.cssRules || [])); } catch (e) { /* skipped */ }
      });
      doc.head.appendChild(el('style', { id: 'mapcopy-css', text: out.join('\n') }));
    }
    function mapCopy(onStale) {
      copyStyles();
      var defsC = sv('defs'), vpC = sv('g');
      var node = sv('svg', { class: 'mapcopy', 'aria-hidden': 'true', focusable: 'false' }, [defsC, vpC]);
      var built = Object.create(null);
      function syncDefs() {
        $$('defs > [id]', svg).forEach(function (d) {
          if (defsC.querySelector('[id="' + COPY_ID + d.id + '"]')) return;
          var c = d.cloneNode(true);
          c.setAttribute('id', COPY_ID + d.id);
          defsC.appendChild(c);
        });
      }
      function layer(key) {
        if (!built[key] && B.layers[key]) {
          // (in Japanese whatever the visitors' language: the copies are the admin view's, which is Japanese only)
          built[key] = W.as('ja', function () { return buildFloor(key, B.layers[key].features, true); });
          copyLayers.push(built[key]);
        }
        return built[key] || null;
      }
      var api = {
        node: node,
        onStale: onStale || null,
        // the floor and the box (in the map's units) of the places ids (those on the floor of the first one)
        area: function (ids) {
          var fl = null, b = [Infinity, Infinity, -Infinity, -Infinity];
          ids.forEach(function (id) {
            (placeFeat[id] || []).forEach(function (f) {
              if (f._floor === 'campus' || (fl && f._floor !== fl)) return;
              fl = f._floor;
              var q = bboxOf(f);
              b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])];
            });
          });
          return fl ? { floor: fl, box: b } : null;
        },
        /* o: { floor, box (null: the whole plan), w, h (px), pad (px), rain (true: the map in the rain programme, its
           shapes of one weather as syncWeather draws them), away (as setAway takes them) }.
           Returns the scale it is drawn at, or 0 where there is nothing to draw. */
        draw: function (o) {
          var L = layer(o.floor);
          if (!L || !(o.w > 0) || !(o.h > 0)) return 0;
          syncDefs();
          $$('.away', L.g).forEach(function (n) { n.classList.remove('away'); });
          L.wx.forEach(function (w) {
            var off = w.rain !== !!o.rain;
            if (w.node) w.node.classList.toggle('wx-off', off);
            if (w.lb) w.lb.off = off;
          });
          (o.away || []).forEach(function (a) { (L.tap[a.place] || []).forEach(function (n) { n.classList.add('away'); }); });
          var bb = o.box || B.bbox, pad = o.pad == null ? 12 : o.pad, W = o.w, H = o.h;
          var s = Math.max(0.01, Math.min((W - 2 * pad) / (bb[2] - bb[0]), (H - 2 * pad) / (bb[3] - bb[1])));
          var x = (W - (bb[2] - bb[0]) * s) / 2 - bb[0] * s, y = (H - (bb[3] - bb[1]) * s) / 2 - bb[1] * s;
          node.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
          vpC.setAttribute('transform', 'matrix(' + s + ' 0 0 ' + s + ' ' + x + ' ' + y + ')');
          if (vpC.firstChild !== L.g) { clear(vpC); vpC.appendChild(L.g); }
          // the pins shown only from near by come in as on the visitor's map: at 1.5 times the scale of the whole plan
          // (the overview is the whole plan in the same picture with the same margin: drawn so, they stay away, as on
          // the visitor's map at its overview, overviewScale)
          var ov = Math.max(0.01, Math.min((W - 2 * pad) / (B.bbox[2] - B.bbox[0]), (H - 2 * pad) / (B.bbox[3] - B.bbox[1])));
          var near = s * (1 + 1e-6) >= Math.max(ov, NEAR_MIN / NEAR_IN) * NEAR_IN;
          L.pins.forEach(function (p) { if (p.near && !near !== !!p.far) { p.far = !near; p.g.classList.toggle('far', p.far); } });
          // (the captions of pins keep inside the picture: declutter)
          L.frame = { t: -y, l: -x, r: W - x, b: H - y };
          layLayer(L, s);
          return s;
        },
        // the place whose drawing on the copy holds the node n, or null (an owner that lets its copy be tapped: the
        // 掲示板's 地図で選ぶ; the copy itself takes no tap)
        placeAt: function (n) {
          for (var k in built) {
            var T = built[k].tap;
            for (var id in T) for (var i = 0; i < T[id].length; i++) if (T[id][i] === n || T[id][i].contains(n)) return id;
          }
          return null;
        },
        // the names of places have changed (a correction): the copy is built again at its next draw
        reset: function () {
          for (var k in built) { var i = copyLayers.indexOf(built[k]); if (i >= 0) copyLayers.splice(i, 1); }
          built = Object.create(null);
          clear(vpC);
        },
        // the copy is no longer used: what it keeps is let go (its owner disconnects its own observers)
        dispose: function () {
          api.reset();
          var i = copies.indexOf(api); if (i >= 0) copies.splice(i, 1);
          if (node.parentNode) node.parentNode.removeChild(node);
        }
      };
      copies.push(api);
      return api;
    }

    /* ---- lifecycle */
    function measure() {
      var r = wrap.getBoundingClientRect();
      var changed = Math.abs(r.width - size.w) > 0.5 || Math.abs(r.height - size.h) > 0.5;
      var old = { w: size.w, h: size.h };
      size = { w: r.width, h: r.height };
      // low and wide, as on a phone held sideways: the controls stand at the sides (basePad(), .map-wrap.wide in app.css)
      wide = size.h > 0 && size.h < 520 && size.w > size.h * 1.2;
      syncWrap();
      return changed ? old : null;
    }
    // what the style sheet has to know of the map's size and of the sheet
    function syncWrap() {
      wrap.classList.toggle('wide', wide);
      wrap.classList.toggle('side', sheetInsetR > 0);
      // the top row (校舎・キャンパス and 凡例, since 全体を表示 moved to the zoom buttons) needs about 275 px; with less
      // beside a sheet, or on a very narrow screen, its buttons move together
      wrap.classList.toggle('tight', size.w > 0 && size.w - sheetInsetR < 290);
      // on a short screen (a phone held sideways) the lifted controls would land on the top bar: tuck them away while the sheet is up.
      // The height is read from the page, because this can run before the map has measured itself after a turn.
      wrap.classList.toggle('cramped', sheetInset > 0 && (wrap.clientHeight || size.h) - sheetInset < (wide ? 262 : 250));
      // low and wide, the column of the floors (four buttons of 46 px, 14 px above the map's foot) reaches up into the
      // first row (55 px) and the row covers its top floor where the map is less than 261 px high: a phone held
      // sideways under the top bar (568 x 320, 600 x 340), or behind the browser's own bars. The floors then stand two by two.
      wrap.classList.toggle('short', wide && size.h < 261);
      wrap.style.setProperty('--sheet-r', sheetInsetR + 'px');
      // the height left above a sheet at the bottom: the 凡例 panel scrolls within it
      wrap.style.setProperty('--map-free-h', Math.max(0, size.h - sheetInset) + 'px');
    }
    function activateMap() {
      build();
      // how the map was looked at before the size changed (a move under way counts as made)
      var over = ready && size.w > 0 && atOverview();
      var part = ready && size.w > 0 ? routeSegOnScreen() : -1, whole = part >= 0 && routePartSeen(part);
      var old = measure();
      if (!size.w || !size.h) return;
      if (!ready) {
        ready = true;
        showLayers();
        view = clampView(overviewView());
        apply();
        var q = readyQueue; readyQueue = [];
        q.forEach(function (fn) { fn(); });
      } else if (old && old.w) {
        var to = anim ? anim.to : view;
        stopAnim();
        // The sheet may have changed sides, and its height follows the screen: the view is kept within the limits of
        // the sheet as it is now. With those of its old height the scale could be raised, and nothing brought it back.
        // A move that syncing starts gives way at once to the view set here from the one before.
        syncSheetInset(); stopAnim();
        view = clampView({ s: to.s, x: to.x + (size.w - old.w) / 2, y: to.y + (size.h - old.h) / 2 });
        apply();
        // the whole plan was on screen: it is again
        if (over) fitAll(false);
        if (routeNow) {
          /* A route stays as the visitor left it, around the same middle. Only when the screen was turned, or its
             width has changed since the route was fitted, the part on screen is fitted again; a part that was
             whole in view is kept whole (keepRoutePart). Never the destination: it may lie on another floor. */
          var seg = routeSegOnScreen(), was = routeFit || old;
          if (seg >= 0 && ((was.w > was.h) !== (size.w > size.h) || Math.abs(size.w - was.w) > 40)) showRouteSeg(seg, true);
          else if (seg >= 0 && seg === part && whole) keepRoutePart(seg);
        } else if (selected && !sheet.hidden) ensureVisible(selected, false, true);   // what is selected stays in view: the map is moved, not scaled
        // the row of chips has another width now, or stands elsewhere: the chip that is on stays in view in it
        var chip = facility ? $('#map-chips .chip[aria-pressed="true"]') : null;
        if (chip) showChip(chip);
        placeHint();
      }
      if (currentTab === 'map') { scheduleHint(); if (chipTrack) chipBar(); }
    }
    if (window.ResizeObserver) new ResizeObserver(function () { if (currentTab === 'map') activateMap(); }).observe(wrap);
    else window.addEventListener('resize', function () { if (currentTab === 'map') activateMap(); });

    /* ---- the first-time hint: the map can be touched
       The first time the map is opened on a device, a hand drags and two fingertips spread over the plan, with two short
       lines. It is only a picture: no tap is taken from the map (pointer-events: none), it stands below every control
       and in the middle of what they leave free, and it goes at the first touch, key or wheel, or after a few seconds.
       It waits for the plain map: not over a sheet, a facility's rings, a route, the pick of a start or the favourites'
       view (all of which open the map elsewhere than at its start); then it waits for the next time the map tab opens.
       Once shown it is not shown again on opening: kept in the browser where it may keep things, else for this visit only.
       After that it comes back when the map is left alone: 2 seconds on the map without a touch, a key or the wheel
       (and nothing over the plan: no sheet, legend, route, menu). It comes at most once each time the map tab is opened
       (the first-time picture counts): once it has been shown, only leaving the map tab and coming back lets it come
       again, so it does not keep coming back while the map is being used. */
    var HINT_KEY = 'sfcfes35.maphint', hintDone = false, hintWait = 0, hintBox = null, hintEnd = 0;
    var IDLE_MS = 2000, idleWait = 0, idleArmed = true, visitShown = false;
    function hintSeen() {
      if (hintDone) return true;
      try { return window.localStorage.getItem(HINT_KEY) === '1'; } catch (e) { return false; }
    }
    function scheduleHint() {
      if (hintSeen()) { idleArmed = !visitShown; restartIdle(); return; }
      if (hintWait || hintBox) return;
      // a moment after the tab opens: a link to a place, a route or the favourites has set the view by then
      hintWait = window.setTimeout(function () { hintWait = 0; showHint(); }, 600);
    }
    // the plan alone is on screen, with nothing over it or going on in it
    function mapFree() {
      var leg = $('#legend'), app = $('#app');
      return currentTab === 'map' && ready && sheet.hidden && !selected && !facility && !routeNow && !picker && !gesture &&
        !doc.hidden && (!leg || leg.hidden) && !(app && app.hasAttribute('inert'));
    }
    // a touch, a key or the wheel on the map tab: the pause starts again, and the hint may come once more after it
    function restartIdle() {
      window.clearTimeout(idleWait); idleWait = 0;
      if (currentTab !== 'map' || !hintSeen()) return;
      idleWait = window.setTimeout(function () { idleWait = 0; if (idleArmed && !hintBox && mapFree()) showHint(true); }, IDLE_MS);
    }
    function onUse() { if (currentTab !== 'map') return; idleArmed = !visitShown; restartIdle(); }
    window.addEventListener('pointerdown', onUse, true);
    window.addEventListener('pointerup', onUse, true);
    window.addEventListener('keydown', onUse, true);
    window.addEventListener('wheel', onUse, { capture: true, passive: true });
    // leaving the map tab: the next visit may show the hint once again
    window.addEventListener('hashchange', function () {
      if (currentTab !== 'map') { window.clearTimeout(idleWait); idleWait = 0; }
      // after the tab has been switched (the router may hear the change after this)
      window.setTimeout(function () { if (currentTab !== 'map') { visitShown = false; idleArmed = true; } }, 0);
    });
    // the hint's two lines: with a mouse alone the plan is zoomed with the wheel and a room is clicked
    function hintWords() {
      var mouse = window.matchMedia && window.matchMedia('(pointer: fine)').matches && !window.matchMedia('(any-pointer: coarse)').matches;
      return [say(mouse ? 'hintDragMouse' : 'hintDrag'), say(mouse ? 'hintClick' : 'hintTap')];
    }
    function showHint(idle) {
      if (idle) {
        // after a pause: wherever the plan stands, and without saying it again to a screen reader
        if (hintBox || visitShown || !mapFree()) return;
        idleArmed = false;
      } else {
        if (hintSeen() || !mapFree() || !atOverview()) return;
        hintDone = true; idleArmed = false;
        try { window.localStorage.setItem(HINT_KEY, '1'); } catch (e) { /* refused: once for this visit */ }
      }
      var hw = hintWords(), l1 = hw[0], l2 = hw[1];
      var ns = 'http://www.w3.org/2000/svg', pic = doc.createElementNS(ns, 'svg');
      pic.setAttribute('viewBox', '0 0 96 56'); pic.setAttribute('class', 'mt-pic'); pic.setAttribute('aria-hidden', 'true');
      // a: the hand that drags, b: two fingertips that spread (a pinch), with the arrows of their way
      pic.innerHTML = '<g class="mt-pinch"><path class="mt-way" d="M18 20l-7 0m3-3l-3 3 3 3M78 20l7 0m-3-3l3 3-3 3"/>' +
        '<circle class="mt-tip mt-l" cx="40" cy="20" r="6"/><circle class="mt-tip mt-r" cx="56" cy="20" r="6"/></g>' +
        '<g class="mt-drag"><circle class="mt-tip" cx="48" cy="20" r="6"/>' +
        '<path class="mt-hand" d="M45 33V18.5a3 3 0 0 1 6 0V29h5.5a5 5 0 0 1 5 5v5.5c0 6-4.5 10.5-10.5 10.5h-3c-3 0-5.4-1.3-7.2-3.6l-6.2-8a2.9 2.9 0 0 1 4.4-3.8z"/></g>';
      visitShown = true;
      hintBox = el('div', { class: 'map-touch', 'aria-hidden': 'true' }, [pic, el('p', {}, [el('span', { text: l1 }), el('span', { text: l2 })])]);
      wrap.appendChild(hintBox);
      placeHint();
      if (!idle) announce(say('hintSaid', { a: inEn() ? l1.toLowerCase() : l1, b: l2 }));
      window.addEventListener('pointerdown', endHint, true);
      window.addEventListener('keydown', endHint, true);
      window.addEventListener('wheel', endHint, { capture: true, passive: true });
      window.addEventListener('hashchange', endHint);
      hintEnd = window.setTimeout(endHint, 7000);
    }
    /* In the middle of the part of the map that the controls leave free: below the rows at the top and, upright, above
       the zoom and floor buttons; held sideways, between the column of the zoom buttons and that of the floors. */
    function placeHint() {
      if (!hintBox) return;
      var r = wrap.getBoundingClientRect(), z = $('#zoom').getBoundingClientRect(), f = $('#floors').getBoundingClientRect();
      var l = 0, rt = size.w - sheetInsetR, t = $('#map-top').getBoundingClientRect().bottom - r.top, b = size.h - sheetInset;
      if (wide) { l = z.right - r.left; if (f.width) rt = Math.min(rt, f.left - r.left); }
      else b = Math.min(b, z.top - r.top, f.width ? f.top - r.top : b);
      hintBox.style.left = Math.round((l + rt) / 2) + 'px';
      hintBox.style.top = Math.round((t + b) / 2) + 'px';
      hintBox.style.maxWidth = Math.max(160, Math.min(320, rt - l - 16)) + 'px';
    }
    function endHint() {
      window.clearTimeout(hintEnd);
      window.removeEventListener('pointerdown', endHint, true);
      window.removeEventListener('keydown', endHint, true);
      window.removeEventListener('wheel', endHint, { capture: true, passive: true });
      window.removeEventListener('hashchange', endHint);
      var box = hintBox; hintBox = null;
      if (!box) return;
      // the first time it went by itself: the next pause may bring it back
      restartIdle();
      box.classList.add('gone');
      window.setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, reduceMotion ? 0 : 320);
    }

    // which places hold favourites is known before the map is first shown: home and the list ask it (hasFavs)
    syncFavs();
    return {
      activate: activateMap,
      whenReady: function (fn) { if (ready) fn(); else { readyQueue.push(fn); activateMap(); } },
      hasPlace: function (id) { return !!(placeFeat[id] && placeFeat[id].length); },
      hasFacility: function (key) { return !!(facilityIndex[key] && facilityIndex[key].length); },
      hasCampus: function () { return !!C; },
      selectedPlace: function () { return selected ? selected.pl : null; },
      // does the selected shape stand for its place as the map is now (holds)?
      selectedHolds: function () { return !!selected && holds(selected); },
      showPlace: function (id, quiet) {
        var fs = placeFeat[id]; if (!fs || !fs.length) return false;
        var f = fs.filter(holds)[0] || fs[0];
        if (!quiet) { if (f._floor === 'campus') setMode('campus'); else { setMode('building'); if (floor !== f._floor) setFloor(f._floor); } }
        select(f);
        return true;
      },
      feature: function (id) { return featIndex[id] || null; },
      canOpen: function (id) { return canOpen(featIndex[id]); },
      openFeature: function (id) {
        var f = featIndex[id];
        if (!canOpen(f)) return false;
        if (f._floor === 'campus') setMode('campus'); else { setMode('building'); if (floor !== f._floor) setFloor(f._floor); }
        activate(f, null);
        return true;
      },
      selectFeature: function (f) { if (f) select(f); },
      closeLegend: closeLegend,
      // is this node part of the map, on screen or on a floor that is not shown at the moment?
      owns: function (n) { for (var k in layers) if (layers[k].g.contains(n)) return true; return false; },
      focus: function () { try { svg.focus({ preventScroll: true }); } catch (e) { /* ignore */ } },
      drawRoute: drawRoute,
      setRouting: setRouting,
      showRouteSeg: showRouteSeg,
      pick: pick,
      refocusSelection: function () { if (selected) ensureVisible(selected, true); },
      // the focus given back to a room or pin once a closed sheet's address has settled: the address moved it to the
      // map for a moment, and a pin shown from afar only while it had it may have gone meanwhile (nearPins): it comes
      // back first, as a hidden pin takes no focus
      focusBack: function (n) {
        if (ready && n.classList && n.classList.contains('far')) { nearHeld = n; relayout(); nearHeld = null; }
        try { n.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
      },
      // what is selected is shown where it is, on its own floor, without coming closer than needed
      showSelection: function () {
        if (!selected || selected._floor === 'campus' || mode !== 'building') return;
        if (floor !== selected._floor) setFloor(selected._floor);
        ensureVisible(selected);
      },
      // (a pin shown only for the selection goes again: nearPins)
      clearSelection: function () { var had = selected; clearSel(); if (had && had._pin && had._pin.near && ready) relayout(); },
      // a sheet has opened: the pin of its place stays on the map (nearPins); it has closed: that pin may go again (a
      // sheet opened from the list or the home tab selects nothing on the map, so clearSelection does not see it)
      sheetOpened: function () { if (ready && mode === 'building') relayout(); },
      sheetClosed: function () { if (ready && mode === 'building') relayout(); },
      setFacility: setFacility,
      syncFavs: syncFavs,
      showFavPlaces: function () { if (Object.keys(favFloors).length) showFavPlaces(); },
      // does any favourite lie on the building map? (also before the map is first shown)
      hasFavs: function () { for (var id in favAt) if ((placeFeat[id] || []).some(function (f) { return f._floor !== 'campus'; })) return true; return false; },
      setFloor: setFloor,
      setMode: setMode,
      setSheetInset: function (h, w) {
        var changed = (h || 0) !== sheetInset || (w || 0) !== sheetInsetR;
        sheetInset = h || 0;
        sheetInsetR = w || 0;
        syncWrap();
        var ty = sheetInset ? 'translateY(' + (-sheetInset) + 'px)' : '';
        $('#zoom').style.transform = ty; $('#floors').style.transform = sheetInsetR ? 'translateX(' + (-sheetInsetR) + 'px)' : ty;
        if (changed && ready) settle();
      },
      setAway: setAway,
      placeOf: mapPlace,
      relabel: relabel,
      relang: relang,
      copy: mapCopy,
      state: function () { return { mode: mode, floor: floor, view: view, size: size, wide: wide, facility: facility, selected: selected ? selected.i : null, route: routeNow, routeSeg: routeSeg, picking: !!picker, limits: limits(), free: freeRect() }; },
      _targetAt: function (x, y) { var t = targetAt(x, y); return t.seg != null ? 'seg:' + t.seg : t.feat ? t.feat.i : null; },
      // the overview of 元の位置に戻す, with its motion (none where the visitor asks for less motion)
      overview: function () { fitAll(true); },
      _zoomAt: zoomAt, _fitAll: fitAll
    };
  })();

  /* ---------------------------------------------------------------- the language chosen */
  /* A change of language draws every part again in place: the tab shown, the open sheet and its scroll, the map's
     view, floor, selection and route, the list's words and filters, the line of ご案内 being read, the favourites. The
     focus stays where it is (on the language chooser; when it was in a part that is drawn again, on the same control
     there). live.js and topbar.js follow with listeners of their own. */
  // the focused control inside a part that is drawn again (the filter sheet's chips, a sheet's buttons): its place
  // among the focusable controls of that part, so that the focus can go back to the same control once it is redrawn
  var FOCUS_KEEP = ['#list-fsheet', '#sheet', '#v-info', '#v-list', '#v-home', '#v-stage'];
  var FOCUSABLE = 'button, a[href], input, select, [tabindex]';
  function focusSpot() {
    var a = doc.activeElement;
    if (!a || a === doc.body) return null;
    for (var i = 0; i < FOCUS_KEEP.length; i++) {
      var box = $(FOCUS_KEEP[i]);
      if (box && box.contains(a)) return { box: FOCUS_KEEP[i], i: $$(FOCUSABLE, box).indexOf(a) };
    }
    return null;
  }
  // only when the focus was lost by the redrawing (it fell to the page itself): a focus still in place stays
  function focusBack(spot) {
    if (!spot || (doc.activeElement && doc.activeElement !== doc.body)) return;
    var box = $(spot.box), n = box && spot.i >= 0 ? $$(FOCUSABLE, box)[spot.i] : null;
    if (n) { try { n.focus({ preventScroll: true }); } catch (e) { n.focus(); } }
  }
  /* ご案内 is one page whose parts change length with the language: the line being read stays where it was. The
     blocks of the page (the index's names, sections, headings, paragraphs, list items, rows) are the same in both
     languages, as the page is drawn from the same data. The block under the reading edge (the top of the view, or the
     bottom of the strip of section names while that strip shows) is kept by its place among them, with how far into
     it the edge stood, as a part of its height: a paragraph that grows keeps the line being read under the edge.
     Where the edge falls between two blocks, or a block starts within a line under it, the next block keeps its
     distance from the edge: a section reached by its address stands just under the strip and stays there, so the
     address stays, and a heading a little under the edge is kept by itself, not by the section above it, whose other
     parts change length (the review found 30 px of drift). */
  var INFO_BLOCKS = '#info-index li, #info-body .gd-sec, #info-body .gd-sec h2, #info-body .gd-sec h3, #info-body .gd-sec p, ' +
    '#info-body .gd-sec li, #info-body .gd-sec tr, #info-body .gd-sec dt, #info-body .gd-sec dd, #info-body .gd-poster';
  // the strip's band: the scroll margin a section keeps from the view's top (app.css: --gd-clear, read as resolved)
  function infoEdgeOff() {
    var jump = $('#info-jump'), sec = $('#info-body .gd-sec');
    return jump && sec && jump.classList.contains('on') ? parseFloat(getComputedStyle(sec).scrollMarginTop) || 0 : 0;
  }
  function infoViewTop(iv) { return iv.getBoundingClientRect().top + iv.clientTop; }
  function infoReadAt(iv) {
    if (!iv || iv.hidden || iv.scrollTop <= 0) return null;
    var off = infoEdgeOff(), edge = infoViewTop(iv) + off, bl = $$(INFO_BLOCKS), at = null, next = null;
    bl.forEach(function (n, i) {
      var r = n.getBoundingClientRect();
      if (!r.height) return;
      // the blocks come in the order of the page, an inner one after the one that holds it: the last block that
      // holds the edge is the innermost
      if (r.top <= edge && r.bottom > edge) at = { i: i, f: (edge - r.top) / r.height, d: r.top - edge };
      else if (next === null && r.top > edge) next = { i: i, d: r.top - edge };
    });
    // a block whose top stands at the edge (a section reached by its address lands there, give or take a fraction of
    // a pixel) is kept by its top: its heading, the next block, sits lower or higher in the other language (a heading
    // of two lines in English has less space above it), and keeping the heading moved the section by 7 px
    if (at && at.d > -2) { next = { i: at.i, d: at.d }; at = null; }
    // a block that starts just under the edge (within a line) is the one being read, and so is the next block when the
    // edge falls in a gap between the blocks inside the one that holds it (a section's or a list item's own space)
    if (next && at && (next.d <= 24 || bl[at.i].contains(bl[next.i]))) at = null;
    // the distance is kept in whole pixels: the view scrolls by whole pixels and a section's top falls on a different
    // fraction of a pixel in each language, so a kept fraction showed as 1 px of drift (a section at the edge, 8 px
    // under the strip in Japanese, stood at 7 or 9 in English on a phone held sideways)
    if (next) next.d = Math.round(next.d);
    return at || next ? { n: bl.length, at: at, next: next, off: off } : null;
  }
  function infoReadBack(iv, was) {
    if (!was) return;
    var bl = $$(INFO_BLOCKS);
    if (bl.length !== was.n) return;                 // not the same blocks (the same data gives the same): leave it
    var edge = infoViewTop(iv) + was.off, r;
    if (was.at) {
      r = bl[was.at.i].getBoundingClientRect();
      iv.scrollTop += r.top + was.at.f * r.height - edge;
    } else {
      iv.scrollTop += bl[was.next.i].getBoundingClientRect().top - edge - was.next.d;
    }
  }
  // what is being read and the focus are taken before the language changes: the lang of the page alone already moves
  // what is under the reading edge (app.css has rules for :lang(en) in ご案内), and so do the words of the page itself
  var langWas = null;
  if (W.onBeforeLang) W.onBeforeLang(function () { langWas = { spot: focusSpot(), ivAt: infoReadAt($('#v-info')) }; });
  function relang() {
    var iv = $('#v-info'), was = langWas || { spot: focusSpot(), ivAt: infoReadAt(iv) }, spot = was.spot, ivAt = was.ivAt;
    langWas = null;
    W.apply(doc);
    var kept = {};
    ['#v-home', '#v-list', '#v-stage', '#v-info', '#tt'].forEach(function (s) { var n = $(s); if (n) kept[s] = [n.scrollTop, n.scrollLeft]; });
    renderHome();
    buildListChips();
    renderList();
    clear($('#stage-days')); clear($('#stage-admission'));
    renderStage();
    var replay = $('#replay-opening');
    renderInfo();
    // opening.js showed the replay button and listens to it once: that node is kept, with the new words in it
    var fresh = $('#replay-opening');
    if (replay && fresh && fresh !== replay) {
      clear(replay);
      while (fresh.firstChild) replay.appendChild(fresh.firstChild);
      fresh.parentNode.replaceChild(replay, fresh);
    }
    map.relang();
    // the names of the two handles (the project sheet's and the filter sheet's)
    sheetPull.gripState();
    if (fs.pull) fs.pull.gripState();
    if (noticeBox && !noticeBox.hidden && noticeKey) noticeBox.textContent = say(noticeKey);
    for (var s in kept) { var n = $(s); if (n) { n.scrollTop = kept[s][0]; n.scrollLeft = kept[s][1]; } }
    infoReadBack(iv, ivAt);
    // the strip and its marked name, for the page as it now stands
    infoSpy();
    if (!sheet.hidden && sheetState && typeof sheetState.reopen === 'function') {
      var top = sheetBody.scrollTop;
      sheetState.reopen();
      if (!sheet.hidden) sheetBody.scrollTop = top;
    }
    focusBack(spot);
  }
  W.onLang(relang);

  /* ---------------------------------------------------------------- boot */
  // the words of the page itself (index.html) in the language kept on this device; index.html's head kept its
  // Japanese words unseen while English was on its way (lang-wait): they are in now
  if (inEn()) W.apply(doc);
  doc.documentElement.className = doc.documentElement.className.replace(/(^|\s)lang-wait(?=\s|$)/g, '');
  renderHome();
  initList();
  renderInfo();
  try { route(); } catch (e) {
    // an address this page cannot show: start from the home tab
    try { closeSheet(false); } catch (e2) { /* ignore */ }
    currentTab = null;
    showTab('home');
    setHash('home', true);
  }
  booted = true;
  // What follows the clock: every 30 seconds, and at once when the page is seen again (a phone woken up,
  // a tab brought back), because timers are held back while it is hidden. A sheet that is open keeps its place.
  var clockDate = nowJST().date;
  function onClock() {
    var date = nowJST().date;
    if (date !== clockDate) {
      // midnight has passed: a festival day may have begun or ended
      clockDate = date;
      renderNow();
      if (currentTab === 'stage') renderStage();
    } else {
      if (!festivalToday()) return;
      if (currentTab === 'home') renderNow();
      if (currentTab === 'stage') tickStage();
    }
    if (!sheet.hidden) refreshTags(sheetBody);
  }
  window.setInterval(onClock, 30000);
  doc.addEventListener('visibilitychange', function () { if (doc.visibilityState === 'visible') onClock(); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) onClock(); });
  window.__guide = { map: map, nav: nav, go: go, openProject: openProject, openPlace: openPlace, openRoute: openRoute };
  // What the files loaded after this one (live.js, topbar.js, admin.js) use of the guide
  window.GUIDE = {
    data: F, projById: projById, placeById: placeById, groupById: groupById, projsByPlace: projsByPlace,
    el: el, icon: icon, clear: clear, where: where, cardWhere: cardWhere, fillCardWhere: fillCardWhere, gclass: gclass, dayById: dayById, toMin: toMin, span: span,
    festivalToday: festivalToday, floorName: floorName,
    // the language (words.js) and the festival's texts in it, for live.js and topbar.js
    langChooser: function () { return W.chooser; }, lang: W.lang, setLang: W.setLang, onLang: W.onLang, say: say, inEn: inEn,
    inJa: function (fn) { return W.as('ja', fn); },
    ptext: pjt, orgShort: orgShort, placeText: plt, dayText: dayText, dowOf: dowOf, mapName: mapName, joinItems: joinItems, paren: paren,
    hayOf: hayOf, hayPlus: hayPlus,
    // the list's rule for the words typed: the admin view finds projects with it (admin.js)
    tokensOf: tokensOf, hasAll: hasAll,
    // the list's filters (the places, the short names of the kinds): the admin view's lists of projects use them too
    listAreas: AREAS, kindName: kindName,
    projectCard: projectCard, openProject: openProject, openPlace: openPlace, openRoute: openRoute, canRouteTo: canRouteTo, showOnMap: showOnMap,
    go: go, tab: function () { return currentTab; }, onTab: function (fn) { tabListeners.push(fn); }, notice: notice,
    onInfo: function (fn) { infoListeners.push(fn); },
    sheet: function () { return sheet.hidden ? null : { cfg: sheetState, node: sheet, body: sheetBody }; },
    // the menu's item for the open view closes its sheet as the tab bar's own tab does: over the map, back to the whole plan
    closeSheet: function () { closeToOverview(); },
    favIds: favIds, isFav: isFav, onFav: function (fn) { favListeners.push(fn); },
    visitedIds: visitedIds, isVisited: isVisited, onVisit: function (fn) { visitListeners.push(fn); },
    showFavs: function () { listState = { q: '', group: null, fav: true, area: null, seen: null }; $('#list-q').value = ''; go('list'); renderList(true); },
    // a section of the ご案内 tab by its id (the menu's ご案内 items)
    // the menu asks for a section and scrolls to it itself: an earlier landing's putting right ends here
    openPanel: function (id) { panelLeave(); return openPanel(id); },
    renderFavs: renderFavs, refreshNow: function () { nowShown = null; renderNow(); },
    renderStage: renderStage, stageDay: function () { return stageShown ? stageShown.day : null; },
    // the staff's formatting of the texts they write (see fmtTokens)
    fmt: fmt,
    map: map, nav: nav
  };

  // The web fonts live on another host. Their stylesheet comes in for print and is switched on once it is there,
  // so a slow answer cannot keep the page blank: a style sheet that is still loading can keep the page, or new
  // content, from being drawn in some browsers (WebKit), one that does not apply to the screen cannot. Until the
  // fonts arrive the fallback fonts of app.css are used (display=swap), and the map, the timetable and the list
  // measure their text again when they come. The sheet is asked for at once and the page is laid out with it as
  // soon as it is there, so that the fonts are asked for straight away and the work they bring is mostly over by
  // the time the page has loaded, as with the sheet in the head: when that work came a second after loading, it
  // held up a flick or a double tap on the map made in that second.
  var FONT_CSS = 'https://fonts.googleapis.com/css2?family=BIZ+UDPGothic:wght@400;700&display=swap';
  // Once the sheet is in, or could not come, whoever waits for it is told (opening.js: the English hero's words are
  // measured in the font they will be shown in); until the sheet is in, the page has no web font to wait for.
  var fontSheetIn = false, fontSheetWaits = [];
  function fontSheetDone() {
    if (fontSheetIn) return;
    fontSheetIn = true;
    fontSheetWaits.splice(0).forEach(function (fn) { try { fn(); } catch (e) { /* the others still hear it */ } });
  }
  window.GUIDE.afterFontSheet = function (fn) { if (fontSheetIn) fn(); else fontSheetWaits.push(fn); };
  try {
    var fontLink = el('link', { rel: 'stylesheet', href: FONT_CSS, media: 'print' });
    fontLink.addEventListener('load', function () { fontLink.media = 'all'; void doc.documentElement.offsetHeight; fontSheetDone(); });
    fontLink.addEventListener('error', fontSheetDone);
    doc.head.appendChild(fontLink);
  } catch (e) { /* the fallback fonts stay */ fontSheetDone(); }
})();
