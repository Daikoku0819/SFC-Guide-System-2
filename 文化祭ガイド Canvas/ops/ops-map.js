/* 文化祭ガイド Canvas 運営システム: 地図（ガイドの地図データを使って場所を示す）。いまは言葉だけの仮の表示。 */
/*
  window.OPS.map. THE SLOT OF THE MAP (design §6; built with the 作業 part, used by every part that shows a place).
  What is here now is the contract and a stand-in that says the places in words, so that the other parts can already
  call it. The drawing (an SVG of ../data/map.js: floors, rooms, the corridor zones of opzone, a pin and words for a
  place the map has not) replaces draw() in this file; the callers do not change.

  OPS.map.ready              false while this is the stand-in
  OPS.map.draw(host, opts)   opts: { spots: ['p:r207', 'z:k2f-207'], mode: 'one' | 'many', states: { '<spot>': 'on'|'warn'|'go'|'ok' },
                                     onPick: fn(spot) }
                             -> { node, update(opts), remove() }
                             Always with words beside the picture (the picture alone is never the message).
  The map's data is loaded when it is first needed: OPS.loadSite('data/map.js') (179 KB; not on every screen).
*/
(function () {
  'use strict';
  var O = window.OPS;
  if (!O || O.map) return;
  var K = O.kit, el = K.el;
  function words(opts) {
    var spots = opts && Array.isArray(opts.spots) ? opts.spots : [];
    if (!spots.length) return [el('p', { class: 'ops-map-w', text: '場所は登録されていません。' })];
    return [el('ul', { class: 'ops-map-l' }, spots.map(function (c) {
      var s = O.data.spot(c);
      return el('li', null, [el('span', { class: 'ops-map-n', text: s.ok ? s.text : '（場所が見つかりません）' }), s.ok && s.words ? el('span', { class: 'ops-map-x', text: s.words }) : null]);
    })), el('p', { class: 'adm-hint', text: '地図は準備中です。場所は上の言葉のとおりです。' })];
  }
  function draw(host, opts) {
    var node = el('div', { class: 'ops-map', role: 'group', 'aria-label': '場所' }, words(opts));
    if (host) host.appendChild(node);
    return {
      node: node,
      update: function (next) { K.clear(node); words(next).forEach(function (n) { node.appendChild(n); }); },
      remove: function () { if (node.parentNode) node.parentNode.removeChild(node); }
    };
  }
  O.map = { ready: false, draw: draw };
})();
