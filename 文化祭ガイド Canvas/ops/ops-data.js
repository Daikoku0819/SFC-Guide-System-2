/* 文化祭ガイド Canvas 運営システム: 共通のデータの読み方（場所・区画・ガイドの企画と場所）。 */
/*
  window.OPS.data. What more than one part needs to read the same way. The records of one part (作業・貸出・シフト …)
  are read and worked out in that part's own file; here is only what they share.

  A PLACE IN A RECORD (spots, sp, spot):  'p:<a place id of the guide>'  e.g. p:r207
                                          'f:<a shape id of the guide's map>'  e.g. f:w-c-hoken
                                          'z:<an opzone id>'  e.g. z:k2f-207  (a part of a corridor, or a place the map has not)
  OPS.data.place(id), project(id), places(), projects()      the guide's data (../data/festival.js), read only
  OPS.data.floorWord('2F') -> '2階' ('B1F' -> '地下1階')
  OPS.data.spot(code)        { code, kind: 'p'|'f'|'z', id, ok, name, floor, floorWord, area, text, nomap, words }
                             text: the words for a screen, e.g. '207教室（教室棟（グラウンド側）2階）'
  OPS.data.spotText(code), spotsText([codes])
  OPS.data.findSpot(words)   what a CSV or a form calls a place -> { ok, code } or { ok: false, near: [names] }
                             (a room's number '207', a place's name or id, a zone's name or id, a 貸出場所's name)
  OPS.data.zones(), zone(id) the corridor zones and places off the map (opzone), followed while someone is logged in;
                             OPS.on('zones', fn) when they change
  OPS.data.readZone(id, body)  a stored zone as a reader must read it, or null
  OPS.data.loc(id), locs()   the 貸出場所 of the settings: { id, name, kinds, spot }
*/
(function () {
  'use strict';
  var O = window.OPS;
  if (!O || O.data) return;
  var U = O.util, S = O.store, isObj = U.isObj, own = U.own;
  var F = window.FESTIVAL || { places: [], projects: [] };

  var placeBy = {}, projBy = {};
  (F.places || []).forEach(function (p) { if (p && typeof p.id === 'string') placeBy[p.id] = p; });
  (F.projects || []).forEach(function (p) { if (p && typeof p.id === 'string') projBy[p.id] = p; });
  function place(id) { return own(placeBy, id) ? placeBy[id] : null; }
  function project(id) { return own(projBy, id) ? projBy[id] : null; }
  function floorWord(f) {
    var m = /^(B?)(\d)F$/.exec(String(f || ''));
    return m ? (m[1] ? '地下' : '') + m[2] + '階' : '';
  }

  /* ---------------------------------------------------------------- the zones (opzone) */
  var ZID = /^[a-z0-9-]{2,20}$/;
  var zoneBy = {}, zonesLive = false, zoneOff = null;
  function num(v) { return typeof v === 'number' && isFinite(v); }
  function readZone(id, b) {
    if (!ZID.test(String(id)) || !isObj(b) || typeof b.name !== 'string' || !b.name) return null;
    var rect = Array.isArray(b.rect) && b.rect.length === 4 && b.rect.every(num) && b.rect[2] > 0 && b.rect[3] > 0 ? b.rect.slice() : null;
    var pin = Array.isArray(b.pin) && b.pin.length === 2 && b.pin.every(num) ? b.pin.slice() : null;
    if (!rect && !pin) return null;
    return { id: id, name: b.name.slice(0, 60), floor: floorWord(b.floor) ? b.floor : '1F', rect: rect, pin: pin, nomap: b.nomap === true || !rect,
      near: Array.isArray(b.near) ? b.near.filter(function (x) { return typeof x === 'string' && own(placeBy, x); }).slice(0, 12) : [],
      words: typeof b.words === 'string' ? b.words.slice(0, 200) : '' };
  }
  function watchZones(me) {
    if (zoneOff) { zoneOff(); zoneOff = null; }
    if (!me) { zoneBy = {}; zonesLive = false; return; }
    zoneOff = S.watch({ col: 'opzone' }, function (snap) {
      var next = {};
      snap.docs.forEach(function (x) { var z = readZone(x.id, x.data); if (z) next[z.id] = z; });
      var changed = !U.sameJson(next, zoneBy);
      zoneBy = next;
      zonesLive = zonesLive || snap.live;
      if (changed) O.emit('zones', null);
    }, U.noop);
  }
  var lastWho = '';
  O.on('me', function (me) {
    var who = me ? me.k + '/' + me.id : '';
    if (who === lastWho) return;
    lastWho = who;
    watchZones(me);
  });
  function zones() { return Object.keys(zoneBy).sort().map(function (k) { return U.clone(zoneBy[k]); }); }

  /* ---------------------------------------------------------------- a place of a record */
  function locList() {
    var c = O.cfg().locs, out = [];
    for (var k in c) if (own(c, k)) out.push({ id: k, name: c[k].name, kinds: c[k].kinds.slice(), spot: c[k].spot });
    return out;
  }
  function loc(id) { var l = locList(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function spot(code) {
    var m = /^([pfz]):([A-Za-z0-9_-]{1,40})$/.exec(String(code || ''));
    var out = { code: String(code || ''), kind: '', id: '', ok: false, name: '', floor: '', floorWord: '', area: '', text: '', nomap: false, words: '' };
    if (!m) return out;
    out.kind = m[1]; out.id = m[2];
    if (m[1] === 'p') {
      var p = place(m[2]);
      if (!p) return out;
      out.ok = true; out.name = p.name; out.floor = p.floor || ''; out.floorWord = floorWord(p.floor);
      out.area = p.area || ((p.bldg || '') + out.floorWord);
      out.text = p.name + (out.area ? '（' + out.area + '）' : '');
    } else if (m[1] === 'z') {
      var z = own(zoneBy, m[2]) ? zoneBy[m[2]] : null;
      if (!z) return out;
      out.ok = true; out.name = z.name; out.floor = z.floor; out.floorWord = floorWord(z.floor); out.nomap = z.nomap; out.words = z.words;
      out.text = z.name;
    } else {
      // a shape of the map with no place of its own: named by the 貸出場所 that points at it
      var ls = locList(), name = '';
      for (var i = 0; i < ls.length; i++) if (ls[i].spot === out.code) name = ls[i].name;
      out.ok = true; out.name = name || m[2]; out.text = out.name;
    }
    return out;
  }
  function spotText(code) { var s = spot(code); return s.ok ? s.text : '（場所が見つかりません）'; }
  function spotsText(codes) { return (Array.isArray(codes) ? codes : []).map(spotText).join('、'); }
  function key(s) { return U.nfkc(s).replace(/\s+/g, '').toLowerCase(); }
  function findSpot(words) {
    var w = key(words);
    if (!w) return { ok: false, near: [] };
    var direct = /^([pfz]):(.+)$/.exec(w);
    if (direct && spot(w).ok) return { ok: true, code: w };
    var i, id, hits = [], near = [];
    // a room's number (207 -> r207), a place's id
    if (/^[0-9]{3}$/.test(w) && own(placeBy, 'r' + w)) return { ok: true, code: 'p:r' + w };
    if (own(placeBy, w)) return { ok: true, code: 'p:' + w };
    if (own(zoneBy, w)) return { ok: true, code: 'z:' + w };
    for (id in placeBy) if (own(placeBy, id)) {
      var p = placeBy[id], names = [p.name, p.short || '', (p.name || '').replace(/（.*）$/, '')];
      for (i = 0; i < names.length; i++) if (names[i] && key(names[i]) === w) hits.push('p:' + id);
      if (key(p.name).indexOf(w) >= 0 || w.indexOf(key(p.short || p.name)) >= 0) near.push(p.name);
    }
    for (id in zoneBy) if (own(zoneBy, id)) {
      if (key(zoneBy[id].name) === w) hits.push('z:' + id);
      else if (key(zoneBy[id].name).indexOf(w) >= 0) near.push(zoneBy[id].name);
    }
    var ls = locList();
    for (i = 0; i < ls.length; i++) if (key(ls[i].name) === w && ls[i].spot) hits.push(ls[i].spot);
    if (hits.length) return { ok: true, code: hits[0] };
    return { ok: false, near: near.slice(0, 5) };
  }

  O.data = {
    festival: function () { return F; }, place: place, project: project,
    places: function () { return (F.places || []).slice(); }, projects: function () { return (F.projects || []).slice(); },
    floorWord: floorWord, spot: spot, spotText: spotText, spotsText: spotsText, findSpot: findSpot,
    zones: zones, zone: function (id) { return own(zoneBy, id) ? U.clone(zoneBy[id]) : null; }, zonesLive: function () { return zonesLive; }, readZone: readZone, ZID: ZID,
    loc: loc, locs: locList
  };
})();
