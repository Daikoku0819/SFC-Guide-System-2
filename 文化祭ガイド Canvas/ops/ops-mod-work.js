/* 文化祭ガイド Canvas 運営システム: 部品「作業」（要望 1・2・4: 作業の報告、その日の場所、鍵閉め）。いまは枠だけ。 */
/*
  THE SLOT OF 作業. This file registers the part and its two screens so that the tabs, the roles and the phases of the
  page already work; the screens themselves say 準備中. What is built here next (design §5.2, §5.4, §5.5, §6):
    #work  企画団体: [作業を始める] [作業を終える], after the start the day's room and corridor on the guide's map,
           the tools on loan. 委員・総務: every group's state of the day (not started / working / ended / on the way /
           locked), 代理・訂正 by 本部総務.
    #lock  一般セクション: the rooms to lock after the end reports: reported -> 向かう -> 施錠, per room and per group.
  COLLECTIONS  opasg (the rooms and corridors of a group, by date range), opzone (corridor zones; read through
               OPS.data), opwork (the group's own reports), opwfix (代理・訂正), oplock (one document a day).
  CSV          教室割当 (-> opasg), 廊下・区画 (-> opzone): given through csv: [...] below when they are written.
  WRITES       The table in ops-auth.js already says who may write each of these collections; rules: { col: fn } below
               adds the checks of the fields (a group may only change its own day's s and e, …).
*/
(function () {
  'use strict';
  var O = window.OPS;
  if (!O || O.mod('work')) return;
  var K = O.kit;
  function mountWork(host, ctx) {
    var me = ctx.me;
    host.appendChild(K.soon(me && me.kind === 'group'
      ? ['作業の開始と終了を、このページから報告します。', '開始を報告すると、その日に使う教室と廊下が地図に出ます。', '借りている工具も、ここで確かめられます。']
      : ['企画団体ごとの、今日の作業の状態（まだ・作業中・終了・鍵閉めに向かっている・施錠済み）を一覧にします。', '本部総務は、報告の代理と訂正ができます。']));
    return null;
  }
  function mountLock(host) {
    host.appendChild(K.soon(['終了の報告があった教室を、一般セクションの委員が鍵を閉めに行きます。', '教室ごと・団体ごとに「報告あり・向かっている・施錠済み」を記録します。']));
    return null;
  }
  O.register({
    id: 'work', title: '作業', needs: [1, 2, 4], ready: false,
    collections: ['opasg', 'opzone', 'opwork', 'opwfix', 'oplock'],
    views: [
      { id: 'work', feat: 'work', title: '作業', mount: mountWork },
      { id: 'lock', feat: 'lock', title: '鍵閉め', mount: mountLock }
    ],
    rules: {}, csv: [], setup: [], api: {}
  });
})();
