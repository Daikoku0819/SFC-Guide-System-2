/* 文化祭ガイド Canvas 運営システム: 部品「貸出」（要望 3・5: 工具と備品の貸出・返却、3拠点の在庫、追加申請）。いまは枠だけ。 */
/*
  THE SLOT OF 貸出. Registered so that the tabs, the roles and the phases already work; the screens say 準備中.
  What is built here next (design §5.6, §5.7, §5.8, §7):
    #scan   委員: QR を読んで貸出・返却（カメラ、写真で読み取る、コードを打つ）。団体 → 品目 → 記録。10分以内の取り消し。
    #stock  3拠点（第一体育館・西校舎地下・保健室前）と本部の在庫を1つの表で。備品の担当は調整と拠点の間の移動。
    #req    企画団体: 追加申請（準備日1日目の午後・2日目）と、申請済みの備品・受け取り場所。
            備品の担当: 申請への答え（承認・一部・お断り、受け取り場所）、用意できた、受け渡し。
  COLLECTIONS  opitem (品目と拠点ごとの初めの数), opalloc (申請済みの備品), opmv (貸出・返却の台帳、団体ごと),
               opadj (調整と移動), opreq (団体の申請), opans (答えと受け渡し).
  CSV          備品マスタ, 拠点在庫, 申請済みの備品.
  QR           OPS.qr (ops-qr.js) has the codes, make and read; the camera screen (OPS.qr.scan) and the sheet of
               labels are added with this part.
*/
(function () {
  'use strict';
  var O = window.OPS;
  if (!O || O.mod('lend')) return;
  var K = O.kit;
  function mountScan(host) {
    host.appendChild(K.soon(['QR コードを読んで、工具と備品の貸出・返却を記録します。', 'カメラが使えない時は、写真を選ぶか、コードを打って記録できます。']));
    return null;
  }
  function mountStock(host) {
    host.appendChild(K.soon(['第一体育館・西校舎地下・保健室前の在庫を、1つの表で見られます。', '備品の担当は、数の調整と、拠点の間の移動を記録できます。']));
    return null;
  }
  function mountReq(host, ctx) {
    var me = ctx.me;
    host.appendChild(K.soon(me && me.kind === 'group'
      ? ['申請済みの備品と、受け取る場所を確かめられます。', '準備日1日目の午後と2日目は、ここから備品の追加を申請できます。']
      : ['企画団体からの追加申請に答えます（承認・一部だけ・お断り、受け取る場所）。', '用意ができたこと、受け渡したことを記録します。']));
    return null;
  }
  O.register({
    id: 'lend', title: '貸出', needs: [3, 5], ready: false,
    collections: ['opitem', 'opalloc', 'opmv', 'opadj', 'opreq', 'opans'],
    views: [
      { id: 'scan', feat: ['tool', 'equip'], title: '貸出・返却', mount: mountScan },
      { id: 'stock', feat: ['tool', 'equip'], title: '在庫', mount: mountStock },
      { id: 'req', feat: ['equip', 'req'], title: '備品の申請', mount: mountReq }
    ],
    rules: {}, csv: [], setup: [], api: {}
  });
})();
