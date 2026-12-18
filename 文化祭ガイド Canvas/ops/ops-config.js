/* 文化祭ガイド Canvas 運営システム: 置き場所ごとの設定（場所によって違うのは、このファイルだけ）。 */
/*
  window.OPS_CONFIG
    trial    true  = お試し版。日時の切り替え・役割を試す・サンプルデータの入口を出す（ops-sample.js と ops-trial.js を読み込む）
             false = 本番。上の2つのファイルは読み込まない
    backend  'auto'  window.claude があれば 'db'、なければ 'local'
             'db'    保存先つきのページ（claude.use('db')）。使えない時は「接続できません」を出す（ほかの口に切り替えない）
             'local' この端末だけ（localStorage）。試用とテスト用
             'http'  学校のサーバー用（形だけ。まだ動かない）
    guide    ガイドのページへの相対パス。ガイドが同じ場所にない時は null
    self     このフォルダのファイルを読み込む時に前に付けるパス（このページから見た場所）
    site     ガイドのフォルダ（admin-board.js などがある場所）を読み込む時に前に付けるパス
  公開用の写し（道具 make-publish.js）は、このファイルだけを置き換える。
*/
window.OPS_CONFIG = { trial: true, backend: 'auto', guide: '../index.html', self: '', site: '../' };
