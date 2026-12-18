/* 文化祭ガイド Canvas 運営システム: 部品「掲示板」（要望 6: 管理画面の掲示板を、このページでも使う）。 */
/*
  THE PART 掲示板. The board is the admin view's own board (../admin-board.js and ../admin-board.css, loaded as they
  are, never copied and never changed): the same records, shown in this page. This file is the part's registration and
  the checks of its writes; what stands between the board and this page is in ops-board.js (loaded when the screen is
  first opened): stand-ins for the guide (window.GUIDE) and the admin view's store (window.LIVE.board over OPS.store),
  the member from OPS.me(), the kit.

  WHO          総務・サブリーダー (a member of members): 委員の連絡, ヘルプ依頼, 企画団体の欄 (the same three boards, the same
               member id, the same marks of what was read as in the admin view).
               企画団体: 企画団体の欄 only (文実への質問), as the 企画責任者 of the group (id opgroup.bid, projects
               opgroup.projects).
               A committee member with no role in members: no board (the tab is not shown; ops-auth.js).
  COLLECTIONS  bdmsg, bdhelp, bdseen (委員の2つの欄と既読), bdqa, bdqseen (企画団体の欄と既読), bdqok.
               In the 'local' way in, the store keeps these where the admin view's trial keeps them, so one browser
               shows one board in both pages. In the trial artifact they are the admin view's own records.
  WRITES       Every write to a bd… collection is asked of OPS.board.rule (ops-board.js): the admin view's own check
               (the same text; a test compares it), a deleted thread is never written again, and a thread stops at
               200 KiB. Until the board's files are loaded the rule is not there, and every write is refused (only
               the board writes to these collections).
  UNREAD       The tab shows the number of unread threads. For that the board is started a moment after the login,
               behind the screens (OPS.board.warm), for those who use it.
  PHASES       準備期間 から 片付け日 まで (OPS.phase feat 'board').
*/
(function () {
  'use strict';
  var O = window.OPS;
  if (!O || O.mod('board')) return;
  var K = O.kit, el = K.el;
  var COLS = ['bdmsg', 'bdhelp', 'bdseen', 'bdqa', 'bdqseen', 'bdqok'], rules = {};
  function rule(w, me) { return O.board && typeof O.board.rule === 'function' ? O.board.rule(w, me) : false; }
  COLS.forEach(function (c) { rules[c] = rule; });

  function mountBoard(host, ctx) {
    var handle = null, gone = false;
    var wait = el('p', { class: 'ops-wait', text: '読み込み中…' });
    host.appendChild(wait);
    O.load('ops-board.js').then(function () { return O.board.load(); }).then(function () {
      if (gone) return;
      if (wait.parentNode) wait.parentNode.removeChild(wait);
      handle = O.board.mount(host, ctx) || null;
    }, function (e) {
      if (gone) return;
      K.report(e);
      K.clear(host);
      host.appendChild(K.note((e && e.message) || '掲示板を読み込めませんでした。ページを開き直してください。', 'err'));
    });
    return {
      refresh: function (why) { if (handle && handle.refresh) handle.refresh(why); },
      unmount: function () { gone = true; if (handle && handle.unmount) { try { handle.unmount(); } catch (e) { K.report(e); } } }
    };
  }
  // A little after the login, the board is started behind the screens for those who use it, so that the tab can show
  // the number of unread threads before the board is opened (the admin view does the same). When this fails nothing is
  // said here: opening the screen tries again, and says so there.
  var WARM_MS = 1500, warmT = 0;
  function warm() {
    warmT = 0;
    if (!O.me() || !O.can('board:use') || !O.phase.feat('board')) return;
    O.load('ops-board.js').then(function () { return O.board.load(); }).then(function () {
      if (O.me() && O.can('board:use')) O.board.warm();
    }).then(null, O.util.noop);
  }
  O.register({
    id: 'board', title: '掲示板', needs: [6],
    collections: COLS,
    views: [{ id: 'board', feat: 'board', title: '掲示板', mount: mountBoard }],
    rules: rules, csv: [], setup: [], api: {},
    start: function () { if (warmT) window.clearTimeout(warmT); warmT = window.setTimeout(warm, WARM_MS); },
    stop: function () { if (warmT) { window.clearTimeout(warmT); warmT = 0; } if (O.board) O.board.stop(); }
  });
})();
