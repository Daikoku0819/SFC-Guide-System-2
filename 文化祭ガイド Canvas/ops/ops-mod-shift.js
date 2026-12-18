/* 文化祭ガイド Canvas 運営システム: 部品「シフト」（要望 7・8: 全委員のシフト、いまの持ち場、本部の待機とヘルプ）。いまは枠だけ。 */
/*
  THE SLOT OF シフト. Registered so that the tabs, the roles and the phases already work; the screens say 準備中.
  What is built here next (design §5.3, §5.9, §5.10):
    #now    委員: いまの持ち場と次の持ち場（場所は地図で）、今日の自分のシフト。
    #shift  0日目〜片付け日の全委員のシフト（日ごと・人ごと）。本部総務は直せる。
    #hq     本部で待機している人の一覧、ヘルプの申請（どこに・何人・何を）、本部総務の送り出し、到着と戻り。
  COLLECTIONS  opshift (one document a day), opstby (待機の手直し), ophelp (ヘルプの申請と送り出し).
  CSV          シフト (-> opshift/<日付>).
*/
(function () {
  'use strict';
  var O = window.OPS;
  if (!O || O.mod('shift')) return;
  var K = O.kit;
  function mountNow(host) {
    host.appendChild(K.soon(['いまの持ち場と、次の持ち場を出します。場所は地図で確かめられます。', '今日の自分のシフトを、時刻の順に出します。']));
    return null;
  }
  function mountShift(host) {
    host.appendChild(K.soon(['準備日0日目から片付け日までの、全委員のシフトを見られます。', '本部総務は、CSV の取り込みと手直しができます。']));
    return null;
  }
  function mountHq(host) {
    host.appendChild(K.soon(['本部で待機している人を一覧にします。', '人手が要る時は、ここからヘルプを申請します。本部総務が、待機している人を送り出します。']));
    return null;
  }
  O.register({
    id: 'shift', title: 'シフト', needs: [7, 8], ready: false,
    collections: ['opshift', 'opstby', 'ophelp'],
    views: [
      { id: 'now', title: 'いま', mount: mountNow },
      { id: 'shift', feat: 'shift', title: 'シフト', mount: mountShift },
      { id: 'hq', feat: 'hq', title: '本部・ヘルプ', mount: mountHq }
    ],
    rules: {}, csv: [], setup: [], api: {}
  });
})();
