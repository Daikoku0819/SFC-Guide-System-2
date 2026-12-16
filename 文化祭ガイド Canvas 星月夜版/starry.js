/* 文化祭ガイド Canvas 星月夜版: 絵の動きの一時停止、版の名前と注記の言語、管理画面の代わりの案内。 */
/*
  starry.js: 星月夜版 (the Starry Night edition), loaded after opening.js. Three small parts:
    1. the hero's painting moves only while it is seen (its swirls and glints, theme-starry.css): it pauses while the
       home is scrolled, when the hero is scrolled away, when another view is open and when the page is hidden. With
       reduced motion nothing moves at all (the CSS has no animation then).
    2. the edition's own words (the hero's 星月夜版, the note in このガイドについて, the page's title and the #admin
       notice) in Japanese and in English: they follow GUIDE.lang() (topbar.js) when the guide's language changes.
       The rest of the views is Japanese only for now (topbar.js STILL_JA); the edition's words are ready.
    3. #admin: the edition has no admin view (admin.js and admin-github.js are not loaded, and live-github.js never
       writes). The notices and the projects' states are kept by the main version, whose live folder the edition reads
       (live-github.js MAIN_LIVE), so the page says so and links to the main version's admin view in the sibling
       folder the edition is meant to sit beside.
*/
// The main version's folder, beside this one on the same site. It is named only here: live-github.js reads its live
// folder (MAIN_LIVE) and #admin links to its admin view. When the main version's folder is renamed, change this line.
window.STARRY_MAIN = '../文化祭ガイド Canvas/';

(function () {
  'use strict';
  var doc = document, hero = doc.querySelector('#v-home .hero');
  if (!hero || !hero.classList) return;
  var off = false, hidden = false, moving = false, settle = 0;
  function apply() { hero.classList.toggle('sky-still', off || hidden || moving); }
  // while the home is being scrolled the sky holds still: each frame of a scroll is drawn by the page, and the
  // turning swirls would have their styles worked out again in every one of them
  var home = doc.getElementById('v-home');
  if (home) home.addEventListener('scroll', function () {
    if (!moving) { moving = true; apply(); }
    window.clearTimeout(settle);
    settle = window.setTimeout(function () { moving = false; apply(); }, 220);
  }, { passive: true });
  // a hidden view (another tab open) is not intersecting either
  if (typeof window.IntersectionObserver === 'function') {
    new window.IntersectionObserver(function (es) {
      off = !es[es.length - 1].isIntersecting;
      apply();
    }, { threshold: 0 }).observe(hero);
  }
  doc.addEventListener('visibilitychange', function () { hidden = doc.visibilityState === 'hidden'; apply(); });
})();

(function () {
  'use strict';
  var G = window.GUIDE, doc = document;
  if (!G || typeof G.onTab !== 'function') return;
  var MAIN = window.STARRY_MAIN;
  // the main version's folder name, for the #admin note (from STARRY_MAIN, so that it is named in one place only)
  var MAIN_NAME = String(MAIN || '').replace(/^(\.\.\/)+/, '').replace(/\/+$/, '');
  var theme = (G.data && G.data.meta && G.data.meta.theme) || 'Canvas';
  var WORDS = {
    title: { ja: '文化祭ガイド Canvas 星月夜版', en: 'Festival Guide Canvas: Starry Night Edition' },
    edition: { ja: '星月夜版', en: 'Starry Night Edition' },
    note: {
      ja: 'これは「' + theme + '」ガイドの特別版「星月夜版」です。企画や地図などの内容は通常版と同じで、見た目とオープニングが異なります（管理画面はありません）。この特別版のデザインは、フィンセント・ファン・ゴッホ『星月夜』（1889年）に着想を得ています。絵はこの版のために描き起こしたもので、原画の複製ではありません。',
      en: 'This is the Starry Night Edition, a special edition of the "' + theme + '" guide. Its projects, map and other content are the same as the main version; its look and opening are different (it has no admin view). Its design is inspired by Vincent van Gogh\'s "The Starry Night" (1889). The painting was drawn anew for this edition and is not a copy of the original.'
    },
    adminH: { ja: '管理画面', en: 'Admin' },
    admin1: { ja: 'この星月夜版では管理画面を使えません。', en: 'The admin view cannot be used in the Starry Night Edition.' },
    admin2: {
      ja: 'お知らせ・企画の状況・ステージの変更などは、通常版の管理画面で行ってください。GitHub Pages で通常版と同じリポジトリの隣のフォルダに置いたときは、通常版で保存した内容がこの星月夜版にも表示されます。',
      en: 'Notices, the state of projects and changes to the stage are made in the main version\'s admin view. When this edition is on GitHub Pages in the folder beside the main version, in the same repository, what is saved there shows in this edition too.'
    },
    adminGo: { ja: '通常版の管理画面を開く', en: 'Open the main version\'s admin view' },
    adminNote: {
      ja: '通常版が同じサイトの隣のフォルダ（「' + MAIN_NAME + '」）にないときは、このリンクは開けません。',
      en: 'The link opens only when the main version is in the folder beside this one on the same site (「' + MAIN_NAME + '」).'
    }
  };
  function lang() { return typeof G.lang === 'function' ? G.lang() : 'ja'; }
  function w(k) { var e = WORDS[k]; return e[lang()] || e.ja; }
  // a node of the views (Japanese only for now, topbar.js STILL_JA) whose words follow the language: it says which
  function words(n, k) {
    if (!n) return;
    n.textContent = w(k);
    if (lang() === 'ja') n.removeAttribute('lang'); else n.setAttribute('lang', lang());
  }

  var view = doc.getElementById('v-admin'), adminBuilt = null;
  function buildAdmin() {
    if (!view) return;
    if (adminBuilt && adminBuilt.parentNode) adminBuilt.parentNode.removeChild(adminBuilt);
    var el = G.el;
    adminBuilt = el('div', { class: 'view-pad starry-admin', style: 'padding-top:14px' }, [
      el('h1', { class: 'sec-title', text: w('adminH') }),
      el('section', { class: 'panel' }, [
        el('p', { text: w('admin1') }),
        el('p', { text: w('admin2') }),
        el('div', { class: 'btn-row' }, el('a', { class: 'btn primary', href: encodeURI(MAIN) + '#admin', text: w('adminGo') })),
        el('p', { class: 'small muted', text: w('adminNote') })
      ])
    ]);
    if (lang() !== 'ja') adminBuilt.setAttribute('lang', lang());
    view.setAttribute('aria-label', w('adminH'));
    view.appendChild(adminBuilt);
  }
  function redraw() {
    doc.title = w('title');
    words(doc.getElementById('hero-edition'), 'edition');
    words(doc.querySelector('.edition-note'), 'note');
    if (adminBuilt) buildAdmin();
  }
  G.onTab(function (tab) { if (tab === 'admin' && !adminBuilt) buildAdmin(); });
  if (G.tab() === 'admin') buildAdmin();
  // topbar.js (loaded after this file) brings the language: its words, then whenever it changes
  function hook() {
    if (typeof G.onLang === 'function') G.onLang(redraw);
    if (lang() !== 'ja') redraw();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', hook); else window.setTimeout(hook, 0);
})();
