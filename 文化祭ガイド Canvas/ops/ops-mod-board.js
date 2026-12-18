/* 文化祭ガイド Canvas 運営システム: 部品「掲示板」（要望 6: 掲示板をこのページでも使う）。いまは枠だけ。 */
/*
  THE SLOT OF 掲示板. Registered so that the tab, the roles and the phases already work; the screen says 準備中.
  What is built here next (design §5.11): the admin view's board, the same records, shown in this page.
    - The board's code is not copied: ../admin-board.js and ../admin-board.css are loaded when the screen is first
      opened (OPS.loadSite('admin-board.js'), OPS.loadCss('admin-board.css', true)).
    - admin-board.js reads window.GUIDE, window.LIVE and window.FESTIVAL when it is loaded, so this part first puts
      small stand-ins there (LIVE.board over OPS.store, the member from OPS.me()), then loads it, then calls
      window.ADMIN_BOARD(kit) with OPS.kit (the same names and arguments as the admin view's helpers).
    - A 企画団体 uses the board's 企画団体の欄 with its bid (opgroup.bid); a committee member who is in members uses
      all three columns with the member's id.
  COLLECTIONS  bdmsg, bdhelp, bdseen (委員の2つの欄と既読), bdqa, bdqseen (企画団体の欄と既読), bdqok.
               In the 'local' way in, the store keeps these where the admin view's trial keeps them, so one browser
               shows one board in both pages.
  WRITES       No rule yet: until rules: { bdmsg: fn, … } is given here, the store refuses every write to them.
*/
(function () {
  'use strict';
  var O = window.OPS;
  if (!O || O.mod('board')) return;
  var K = O.kit;
  function mountBoard(host) {
    host.appendChild(K.soon(['管理画面の掲示板と同じ記録を、このページでも読み書きできるようにします。', '管理画面の掲示板は、これまでどおり使えます。']));
    return null;
  }
  O.register({
    id: 'board', title: '掲示板', needs: [6], ready: false,
    collections: ['bdmsg', 'bdhelp', 'bdseen', 'bdqa', 'bdqseen', 'bdqok'],
    views: [{ id: 'board', feat: 'board', title: '掲示板', mount: mountBoard }],
    rules: {}, csv: [], setup: [], api: {}
  });
})();
