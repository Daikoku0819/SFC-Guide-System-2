/* 文化祭ガイド Canvas 運営システム: QR（コードの形・作る・読む）。カメラの読み取り画面とラベルの紙は 貸出 の部品が足す。 */
/*
  window.OPS.qr. The codes of the system and the two vendored libraries behind one small surface. The libraries are
  loaded when first used (vendor/qrcode-generator.js 57 KB, MIT; vendor/jsQR.js 257 KB, Apache-2.0): never from
  another server.

  THE CODES (capital letters, digits, '-' and ':' only: QR's alphanumeric mode; error correction Q)
    SFC35:U:<ITEM>-<NN>   one numbered thing, e.g. SFC35:U:NOKO-03
    SFC35:I:<ITEM>        a thing counted by number, e.g. SFC35:I:TSUKUE
    SFC35:G:<GROUP>       a 企画団体, e.g. SFC35:G:C-2A
    SFC35:L:<PLACE>       a 貸出場所, e.g. SFC35:L:GYM1
  No name of a person and no password is ever put in a code.

  OPS.qr.code(kind, id, unit)  the text of a code ('U' needs unit); null when the id is not of the form
  OPS.qr.parse(text)           { ok: true, kind, item, unit, gid, loc, text } or { ok: false, why: 'foreign' | 'bad' }
  OPS.qr.make(text)            Promise<{ size, dark(row, col), svg(opts) }>; svg({ px, label }) -> an <svg> element
  OPS.qr.svgText(text, px)     Promise<string>: the same picture as markup (for a sheet of labels kept as a file)
  OPS.qr.read(imageData)       Promise<string | null>: the text of the QR code in an ImageData ({ data, width, height })
  THE SLOT (貸出): OPS.qr.scan(host, { onCode, onState }) (the camera, 写真で読み取る, typing a code: design §7.3, §7.4)
  and the sheet of labels (§7.2) are added to this file by the 貸出 part.
*/
(function () {
  'use strict';
  var O = window.OPS;
  if (!O || O.qr) return;
  var K = O.kit;
  var PREFIX = 'SFC35:', ID = /^[A-Z0-9-]{2,12}$/, UNIT = /^[0-9]{2,3}$/, LOC = /^[A-Z0-9]{2,12}$/;

  function code(kind, id, unit) {
    id = String(id == null ? '' : id).toUpperCase();
    if (kind === 'U') return ID.test(id) && UNIT.test(String(unit)) ? PREFIX + 'U:' + id + '-' + unit : null;
    if (kind === 'I' || kind === 'G') return ID.test(id) ? PREFIX + kind + ':' + id : null;
    if (kind === 'L') return LOC.test(id) ? PREFIX + 'L:' + id : null;
    return null;
  }
  function parse(text) {
    var t = O.util.nfkc(text).replace(/^\s+|\s+$/g, '').toUpperCase();
    if (t.indexOf(PREFIX) !== 0) return { ok: false, why: 'foreign' };
    var m = /^SFC35:([UIGL]):([A-Z0-9-]{2,16})$/.exec(t);
    if (!m) return { ok: false, why: 'bad' };
    var out = { ok: true, kind: m[1], item: '', unit: '', gid: '', loc: '', text: t };
    if (m[1] === 'U') {
      var cut = m[2].lastIndexOf('-');
      if (cut < 2 || !ID.test(m[2].slice(0, cut)) || !UNIT.test(m[2].slice(cut + 1))) return { ok: false, why: 'bad' };
      out.item = m[2].slice(0, cut); out.unit = m[2].slice(cut + 1);
    } else if (m[1] === 'I') { if (!ID.test(m[2])) return { ok: false, why: 'bad' }; out.item = m[2]; }
    else if (m[1] === 'G') { if (!ID.test(m[2])) return { ok: false, why: 'bad' }; out.gid = m[2].toLowerCase(); }
    else { if (!LOC.test(m[2])) return { ok: false, why: 'bad' }; out.loc = m[2].toLowerCase(); }
    return out;
  }
  function maker() { return O.load('vendor/qrcode-generator.js').then(function () { if (typeof window.qrcode !== 'function') throw { outcome: 'failed', code: 'load', message: 'QR を作れませんでした。' }; return window.qrcode; }); }
  function reader() { return O.load('vendor/jsQR.js').then(function () { if (typeof window.jsQR !== 'function') throw { outcome: 'failed', code: 'load', message: 'QR を読めませんでした。' }; return window.jsQR; }); }
  function make(text) {
    return maker().then(function (qrcode) {
      var q = qrcode(0, 'Q'), plain = /^[0-9A-Z $%*+\-.\/:]*$/.test(String(text));
      // (the system's own codes are capitals and digits; any other words go in as UTF-8)
      if (!plain && qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8']) qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
      q.addData(String(text), plain ? 'Alphanumeric' : 'Byte');
      q.make();
      var n = q.getModuleCount();
      function path() {
        var d = '';
        for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + 4) + ' ' + (r + 4) + 'h1v1h-1z';
        return d;
      }
      return {
        size: n,
        dark: function (r, c) { return q.isDark(r, c); },
        path: path,
        // a quiet zone of 4 modules; black on white in both themes (a reader needs the contrast)
        svg: function (opts) {
          opts = opts || {};
          var side = n + 8;
          var s = K.sv('svg', { viewBox: '0 0 ' + side + ' ' + side, width: opts.px || 176, height: opts.px || 176, class: 'ops-qr', role: 'img', 'aria-label': opts.label || 'QR コード', 'shape-rendering': 'crispEdges' });
          s.appendChild(K.sv('rect', { x: 0, y: 0, width: side, height: side, fill: '#ffffff' }));
          s.appendChild(K.sv('path', { d: path(), fill: '#000000' }));
          return s;
        }
      };
    });
  }
  function svgText(text, px) {
    return make(text).then(function (q) {
      var side = q.size + 8;
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + side + ' ' + side + '" width="' + (px || 176) + '" height="' + (px || 176) + '" shape-rendering="crispEdges"><rect width="' + side + '" height="' + side + '" fill="#ffffff"/><path d="' + q.path() + '" fill="#000000"/></svg>';
    });
  }
  function read(img) {
    if (!img || !img.data || !img.width || !img.height) return Promise.resolve(null);
    return reader().then(function (jsQR) {
      var r = null;
      try { r = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' }); } catch (e) { r = null; }
      return r && typeof r.data === 'string' && r.data ? r.data : null;
    });
  }
  O.qr = { PREFIX: PREFIX, code: code, parse: parse, make: make, svgText: svgText, read: read };
})();
