/* 文化祭ガイド Canvas: 管理画面のメンバー（ログインIDとパスワード）の暗号（WebCrypto だけ）。 */
/*
  window.MEMBERS_CRYPTO: what the admin view's members need of WebCrypto, on both copies of the guide. Nothing here keeps
  a secret: a password is used once and dropped; a private key comes back as a CryptoKey that cannot be exported; the
  data key K is made, used and its bytes overwritten within one call. Loaded before admin-github.js and admin.js. ES5
  syntax, Promises only (no async/await).

  BOTH COPIES
    ok()                       crypto.subtle is there (an https:// page or a loopback address)
    normId(s)                  a login ID as kept: NFKC, trimmed, lower case; 3-32 of a-z 0-9 . _ -  -> string, or null
    pwProblem(pw, login, name) '' or the Japanese words for what is wrong (12-128 characters, not the ID or the name)
    genPassword()              16 characters from a set without look-alikes (crypto.getRandomValues)

  THE PLATFORM (claude.ai: members/<id> keeps a hash, readable by editors only, see live.js LIVE.roster)
    hashPw(pw)                 Promise<'pbkdf2-sha256$600000$<salt b64>$<hash b64>'>
    verifyPw(pw, stored)       Promise<boolean> (the hash compared in constant time)

  THE COPY ON GITHUB PAGES (live/members.json, a public file: everything in it is either public by design or encrypted)
    file format 1:
      { format: 1, kind: 'sfcfes35-members', rev, idSalt, idIter, entries: [ { e, x, pub, priv, key } ], meta, token }
      e     the entry's id (12 random bytes, b64url); x  PBKDF2(login ID, idSalt, idIter) - finds an entry without the ID
      pub   the member's ECDH P-256 public key (raw); priv  the private key (pkcs8), AES-GCM under PBKDF2(password, 600000)
      key   the data key K wrapped for pub (a one-time ECDH key, HKDF-SHA-256, AES-GCM); K is new on every write
      meta  the list of members (names, IDs, 所属, 権限, projects) under K; token  the GitHub token under K (or null)
      Every piece is bound to where it belongs (AES-GCM additional data: the entry id, the file's rev).
    parse(text)                { ok: true, file } | { ok: false, code: 'broken' | 'newer' }
    newBase()                  { idSalt, idIter } for a new file
    newE()                     a new entry id
    index(login, file)         Promise<x>
    newEntry(e, login, pw, file)   Promise<{ entry: { e, x, pub, priv }, privKey }>  (a new key pair, its private half
                               under the password; privKey: the same key, not exportable, for this page's session)
    unlock(file, login, pw)    Promise<{ e, privKey, pub }>; rejects { code: 'wrong' } for an unknown ID or a wrong password
    checkPw(entry, pw)         Promise<privKey | null>
    openWith(file, e, privKey) Promise<{ meta, token }>; rejects { code: 'broken' } (no entry e, or a piece that fails)
    build(base, meta, token)   Promise<file object>; base: { rev, idSalt, idIter, entries: [{ e, x, pub, priv }] }
    digest(text)               Promise<SHA-256 of the text, b64>: the version of the list a device has seen
*/
(function () {
  'use strict';
  if (window.MEMBERS_CRYPTO) return;

  var ITER = 600000, ID_ITER = 100000, MAX_TEXT = 256 * 1024, MAX_ENTRIES = 100;
  var AAD = 'sfcfes35/members/1/';
  var EC = { name: 'ECDH', namedCurve: 'P-256' };

  function subtle() { try { return window.crypto && window.crypto.subtle && typeof window.crypto.subtle.deriveBits === 'function' ? window.crypto.subtle : null; } catch (e) { return null; } }
  function rand(n) { var a = new Uint8Array(n); window.crypto.getRandomValues(a); return a; }
  function utf8(s) { return new TextEncoder().encode(s); }
  function nfkc(s) { s = String(s == null ? '' : s); return typeof s.normalize === 'function' ? s.normalize('NFKC') : s; }
  function wipe(a) { if (a && a.fill) a.fill(0); }
  function b64(buf) {
    var bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf), bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return window.btoa(bin);
  }
  function unb64(s) {
    if (typeof s !== 'string' || !/^[A-Za-z0-9+\/]*={0,2}$/.test(s) || s.length % 4) return null;
    var bin;
    try { bin = window.atob(s); } catch (e) { return null; }
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function b64url(bytes) { return b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
  function whole(n, lo, hi) { return typeof n === 'number' && Math.floor(n) === n && n >= lo && n <= hi; }
  function len(s, n) { var b = unb64(s); return !!b && b.length === n; }
  function lenIn(s, lo, hi) { var b = unb64(s); return !!b && b.length >= lo && b.length <= hi; }
  function broken() { return { code: 'broken' }; }

  /* ---------------------------------------------------------------- words */
  function normId(s) {
    var v = nfkc(s).replace(/^\s+|\s+$/g, '').toLowerCase();
    return /^[a-z0-9._-]{3,32}$/.test(v) ? v : null;
  }
  function pwProblem(pw, login, name) {
    var p = nfkc(pw);
    if (p.length < 8) return 'パスワードは8文字以上にしてください。';
    if (p.length > 128) return 'パスワードは128文字までにしてください。';
    var low = p.toLowerCase(), id = normId(login), nm = nfkc(name).replace(/\s+/g, '').toLowerCase();
    if ((id && low.indexOf(id) >= 0) || (nm.length >= 2 && low.replace(/\s+/g, '').indexOf(nm) >= 0)) return 'パスワードにログインIDや名前を含めないでください。';
    return '';
  }
  var ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  function genPassword() {
    var out = '', limit = 256 - (256 % ALPHA.length);
    while (out.length < 16) {
      var a = rand(32);
      for (var i = 0; i < a.length && out.length < 16; i++) if (a[i] < limit) out += ALPHA.charAt(a[i] % ALPHA.length);
      wipe(a);
    }
    return out;
  }

  /* ---------------------------------------------------------------- keys from a password */
  function pbkdf2Bits(text, salt, iter, bits) {
    var cs = subtle(), raw = utf8(text);
    return cs.importKey('raw', raw, 'PBKDF2', false, ['deriveBits']).then(function (k) {
      wipe(raw);
      return cs.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: iter }, k, bits);
    });
  }
  function pwKey(pw, salt, iter, usage) {
    var cs = subtle(), raw = utf8(nfkc(pw));
    return cs.importKey('raw', raw, 'PBKDF2', false, ['deriveKey']).then(function (k) {
      wipe(raw);
      return cs.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: iter }, k, { name: 'AES-GCM', length: 256 }, false, usage);
    });
  }
  function sameBytes(a, b) {
    var d = a.length ^ b.length;
    for (var i = 0; i < b.length; i++) d |= (a[i] || 0) ^ b[i];
    return d === 0;
  }

  /* ---------------------------------------------------------------- the platform: a hash per member */
  function hashPw(pw) {
    var salt = rand(16);
    return pbkdf2Bits(nfkc(pw), salt, ITER, 256).then(function (bits) {
      return 'pbkdf2-sha256$' + ITER + '$' + b64(salt) + '$' + b64(bits);
    });
  }
  function verifyPw(pw, stored) {
    var p = typeof stored === 'string' ? stored.split('$') : [];
    if (p.length !== 4 || p[0] !== 'pbkdf2-sha256' || !subtle()) return Promise.resolve(false);
    var iter = parseInt(p[1], 10), salt = unb64(p[2]), want = unb64(p[3]);
    if (!whole(iter, 100000, 5000000) || !salt || salt.length !== 16 || !want || want.length !== 32) return Promise.resolve(false);
    return pbkdf2Bits(nfkc(pw), salt, iter, 256).then(function (bits) { return sameBytes(new Uint8Array(bits), want); }, function () { return false; });
  }

  /* ---------------------------------------------------------------- the GitHub file */
  function aes(key, iv, aad, data, enc) {
    var o = { name: 'AES-GCM', iv: iv, additionalData: utf8(aad) };
    return enc ? subtle().encrypt(o, key, data) : subtle().decrypt(o, key, data);
  }
  function hkdfKey(bits, info, usage) {
    var cs = subtle();
    return cs.importKey('raw', bits, 'HKDF', false, ['deriveKey']).then(function (k) {
      return cs.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: utf8(info) }, k, { name: 'AES-GCM', length: 256 }, false, usage);
    });
  }
  function keyInfo(e, rev) { return AAD + 'key/' + e + '/' + rev; }
  // K (32 bytes) for one member's public key
  function wrapK(raw, pubB64, info) {
    var cs = subtle(), eph = null, iv = rand(12);
    return cs.generateKey(EC, true, ['deriveBits']).then(function (k) {
      eph = k;
      return cs.importKey('raw', unb64(pubB64), EC, false, []);
    }).then(function (pub) {
      return cs.deriveBits({ name: 'ECDH', public: pub }, eph.privateKey, 256);
    }).then(function (bits) { return hkdfKey(bits, info, ['encrypt']); }).then(function (wk) {
      return aes(wk, iv, info, raw, true);
    }).then(function (ct) {
      return cs.exportKey('raw', eph.publicKey).then(function (epk) { return { epk: b64(epk), iv: b64(iv), ct: b64(ct) }; });
    });
  }
  // K as a key that cannot be exported
  function unwrapK(wrapped, privKey, info) {
    var cs = subtle();
    return cs.importKey('raw', unb64(wrapped.epk), EC, false, []).then(function (epk) {
      return cs.deriveBits({ name: 'ECDH', public: epk }, privKey, 256);
    }).then(function (bits) { return hkdfKey(bits, info, ['decrypt']); }).then(function (wk) {
      return aes(wk, unb64(wrapped.iv), info, unb64(wrapped.ct), false);
    }).then(function (rawBuf) {
      var raw = new Uint8Array(rawBuf);
      return cs.importKey('raw', raw, { name: 'AES-GCM' }, false, ['decrypt']).then(function (k) { wipe(raw); return k; });
    });
  }

  function checkEntry(x) {
    if (!isObj(x) || typeof x.e !== 'string' || !/^[A-Za-z0-9_-]{16}$/.test(x.e)) return false;
    if (!len(x.x, 16) || !len(x.pub, 65)) return false;
    var p = x.priv, k = x.key;
    if (!isObj(p) || !len(p.salt, 16) || !whole(p.iter, ITER, 5000000) || !len(p.iv, 12) || !lenIn(p.ct, 100, 400)) return false;
    if (!isObj(k) || !len(k.epk, 65) || !len(k.iv, 12) || !len(k.ct, 48)) return false;
    return true;
  }
  function checkBox(b) { return isObj(b) && len(b.iv, 12) && lenIn(b.ct, 16, 200000); }
  function parse(text) {
    var o = null;
    if (typeof text === 'string' && text.length <= MAX_TEXT) { try { o = JSON.parse(text); } catch (e) { o = null; } }
    if (!isObj(o)) return { ok: false, code: 'broken' };
    if (typeof o.format === 'number' && o.format > 1) return { ok: false, code: 'newer' };
    if (o.format !== 1 || o.kind !== 'sfcfes35-members' || !whole(o.rev, 1, 1e9)) return { ok: false, code: 'broken' };
    if (!len(o.idSalt, 16) || !whole(o.idIter, ID_ITER, 1000000)) return { ok: false, code: 'broken' };
    if (!Array.isArray(o.entries) || !o.entries.length || o.entries.length > MAX_ENTRIES || !o.entries.every(checkEntry)) return { ok: false, code: 'broken' };
    var es = {};
    for (var i = 0; i < o.entries.length; i++) { if (es[o.entries[i].e]) return { ok: false, code: 'broken' }; es[o.entries[i].e] = 1; }
    if (!checkBox(o.meta) || !(o.token === null || checkBox(o.token))) return { ok: false, code: 'broken' };
    return { ok: true, file: o };
  }
  function newBase() { return { idSalt: b64(rand(16)), idIter: ID_ITER }; }
  function newE() { return b64url(rand(12)); }
  function index(login, file) {
    var id = normId(login);
    if (!id) return Promise.resolve(null);
    return pbkdf2Bits(id, unb64(file.idSalt), file.idIter, 128).then(b64);
  }
  function entryOf(file, e) { for (var i = 0; i < file.entries.length; i++) if (file.entries[i].e === e) return file.entries[i]; return null; }

  function newEntry(e, login, pw, file) {
    var cs = subtle(), pair = null, salt = rand(16), iv = rand(12), out = { e: e };
    return index(login, file).then(function (x) {
      if (!x) throw { code: 'id' };
      out.x = x;
      return cs.generateKey(EC, true, ['deriveBits']);
    }).then(function (k) {
      pair = k;
      return cs.exportKey('raw', k.publicKey);
    }).then(function (pub) {
      out.pub = b64(pub);
      return Promise.all([cs.exportKey('pkcs8', pair.privateKey), pwKey(pw, salt, ITER, ['encrypt'])]);
    }).then(function (a) {
      var pk = new Uint8Array(a[0]);
      return aes(a[1], iv, AAD + 'priv/' + e, pk, true).then(function (ct) {
        out.priv = { salt: b64(salt), iter: ITER, iv: b64(iv), ct: b64(ct) };
        // this page's own copy of the key: one that cannot be exported
        return cs.importKey('pkcs8', pk, EC, false, ['deriveBits']);
      }).then(function (privKey) { wipe(pk); pair = null; return { entry: out, privKey: privKey }; });
    });
  }
  function checkPw(entry, pw) {
    var cs = subtle(), p = entry.priv;
    return pwKey(pw, unb64(p.salt), p.iter, ['decrypt']).then(function (k) {
      return aes(k, unb64(p.iv), AAD + 'priv/' + entry.e, unb64(p.ct), false);
    }).then(function (buf) {
      var pk = new Uint8Array(buf);
      return cs.importKey('pkcs8', pk, EC, false, ['deriveBits']).then(function (key) { wipe(pk); return key; });
    }).then(null, function () { return null; });
  }
  function unlock(file, login, pw) {
    return index(login, file).then(function (x) {
      var en = null;
      if (x) for (var i = 0; i < file.entries.length; i++) if (file.entries[i].x === x) { en = file.entries[i]; break; }
      // (an unknown ID costs the same time as a wrong password: the password's key is made either way)
      return checkPw(en || file.entries[0], pw).then(function (key) {
        if (!en || !key) throw { code: 'wrong' };
        return { e: en.e, privKey: key, pub: en.pub };
      });
    });
  }
  function openWith(file, e, privKey) {
    var en = entryOf(file, e);
    if (!en) return Promise.reject({ code: 'gone' });
    var k = null;
    return unwrapK(en.key, privKey, keyInfo(e, file.rev)).then(function (key) {
      k = key;
      return aes(k, unb64(file.meta.iv), AAD + 'meta/' + file.rev, unb64(file.meta.ct), false);
    }).then(function (mbuf) {
      var meta = JSON.parse(new TextDecoder('utf-8').decode(mbuf));
      if (!isObj(meta) || !Array.isArray(meta.members)) throw broken();
      if (!file.token) return { meta: meta, token: null };
      return aes(k, unb64(file.token.iv), AAD + 'token/' + file.rev, unb64(file.token.ct), false).then(function (tbuf) {
        return { meta: meta, token: new TextDecoder('utf-8').decode(tbuf) };
      });
    }).then(null, function (err) { throw err && err.code ? err : broken(); });
  }
  function build(base, meta, token) {
    var cs = subtle(), raw = rand(32), k = null, rev = base.rev;
    var file = { format: 1, kind: 'sfcfes35-members', rev: rev, idSalt: base.idSalt, idIter: base.idIter, entries: [], meta: null, token: null };
    return cs.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt']).then(function (key) {
      k = key;
      return Promise.all(base.entries.map(function (en) {
        return wrapK(raw, en.pub, keyInfo(en.e, rev)).then(function (w) {
          return { e: en.e, x: en.x, pub: en.pub, priv: { salt: en.priv.salt, iter: en.priv.iter, iv: en.priv.iv, ct: en.priv.ct }, key: w };
        });
      }));
    }).then(function (entries) {
      wipe(raw);
      file.entries = entries;
      var iv = rand(12);
      return aes(k, iv, AAD + 'meta/' + rev, utf8(JSON.stringify(meta)), true).then(function (ct) { file.meta = { iv: b64(iv), ct: b64(ct) }; });
    }).then(function () {
      if (typeof token !== 'string' || !token) return file;
      var iv = rand(12);
      return aes(k, iv, AAD + 'token/' + rev, utf8(token), true).then(function (ct) { file.token = { iv: b64(iv), ct: b64(ct) }; return file; });
    }, function (e) { wipe(raw); throw e; });
  }

  window.MEMBERS_CRYPTO = {
    ITER: ITER, ID_ITER: ID_ITER, MAX_ENTRIES: MAX_ENTRIES,
    ok: function () { return !!subtle() && typeof TextEncoder === 'function'; },
    normId: normId, pwProblem: pwProblem, genPassword: genPassword,
    hashPw: hashPw, verifyPw: verifyPw,
    parse: parse, newBase: newBase, newE: newE, index: index, newEntry: newEntry, unlock: unlock, checkPw: checkPw,
    openWith: openWith, build: build, entryOf: entryOf,
    // SHA-256 of a file's text (b64): which version of the list a device has seen (not a secret)
    digest: function (t) { return subtle().digest('SHA-256', utf8(String(t))).then(b64); },
    // the text of a file: one entry a line, so that a commit's diff shows which entries changed
    text: function (f) {
      var head = {}, k;
      for (k in f) if (k !== 'entries') head[k] = f[k];
      var s = JSON.stringify(head);
      return s.slice(0, -1) + ',"entries":[' + f.entries.map(function (en) { return '\n' + JSON.stringify(en); }).join(',') + '\n]}\n';
    }
  };
})();
