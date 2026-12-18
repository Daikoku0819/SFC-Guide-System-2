# 運営システム（ops/）

第35回文化祭「Canvas」の運営システムです。文化祭実行委員会の委員と企画団体が使います。
来場者向けのガイド（`../index.html`）と管理画面（`../admin.js` など）とは別のページで、同じサイトの `ops/` に置きます。

いまあるのは **土台** です。ログイン、役割と日ごとの出し分け、タブ、設定（名簿・パスワードの発行・期間）、CSV の取り込み、QR コード、お試し版の日時の切り替えとサンプルデータが動きます。
4つの機能（作業・貸出・シフト・掲示板）は **枠だけ** で、画面には「この画面は準備中です。」と出ます。

## 開き方

- ガイドのフォルダ（この1つ上）を、そのまま静的なサーバーで配り、`ops/index.html` を開きます。
- 外への通信はしません。必要なファイルは、すべてこのフォルダと、1つ上のフォルダにあります。
- JavaScript は ES5 の書き方だけです（点検: `node <作業フォルダ>/tools/es5check-ops.js <この ops フォルダ>`）。

## 置き場所ごとの設定（ops-config.js）

場所によって違うのは、このファイルだけです。

| 名前 | 値 | 意味 |
| --- | --- | --- |
| `trial` | `true` / `false` | お試し版かどうか。`false` の時は `ops-trial.js` と `ops-sample.js` を読み込みません |
| `backend` | `'auto'` | `window.claude` があれば `'db'`、なければ `'local'` |
| | `'db'` | 保存先つきのページ。使えない時は「接続できません」と出します（端末の保存に切り替えません） |
| | `'local'` | この端末だけ（localStorage）。試用とテスト用 |
| | `'http'` | 学校のサーバー用。形だけで、まだ動きません |
| `guide` | 相対パス / `null` | ガイドのページ。同じ場所にない時は `null` |
| `self` | 相対パス | このフォルダのファイルを後から読む時に、前に付けるパス |
| `site` | 相対パス | ガイドのフォルダのファイルを読む時に、前に付けるパス |

リポジトリの値は `{ trial: true, backend: 'auto', guide: '../index.html', self: '', site: '../' }` です。

## ファイル

読み込む順です（`index.html` に書いてあります。ページの中にスクリプトは書きません）。

| ファイル | 役目 |
| --- | --- |
| `../data/festival.js`、`../members-crypto.js` | ガイドの企画・場所のデータと、パスワードの計算（読むだけ。変えません） |
| `ops-config.js` | 置き場所ごとの設定 |
| `ops-core.js` | `window.OPS`: 設定、時計（日本時間）、日の段階、知らせ、部品の登録、ファイルの後読み |
| `ops-kit.js` | `OPS.kit`: 画面の部品（管理画面と同じ名前）。確認の箱、保存の待ち、ファイルの保存 |
| `ops-store.js` | `OPS.store`: 保存の口（db・local・http）。読み書きは、すべてここを通します |
| `ops-auth.js` | `OPS.auth`、`OPS.can`: ログイン、3つの名簿、役割、だれが何を書けるか |
| `ops-data.js` | `OPS.data`: ガイドの企画・場所、廊下の区画、貸出場所 |
| `ops-map.js` | `OPS.map`: 地図の口。いまは場所を文字で出す代わりの物です |
| `ops-qr.js` | `OPS.qr`: QR コードの文字列、作る、読む（`vendor/` を使う時に読み込みます） |
| `ops-csv.js` | `OPS.csv`: CSV の読み方、確認の表、取り込み、書き出し |
| `ops-mod-work.js` | 部品「作業」（要望 1・2・4）の枠 |
| `ops-mod-lend.js` | 部品「貸出」（要望 3・5）の枠 |
| `ops-mod-shift.js` | 部品「シフト」（要望 7・8）の枠 |
| `ops-mod-board.js` | 部品「掲示板」（要望 6）の枠 |
| `ops-setup.js` | 部品「設定」: 団体・委員の名簿、パスワードの発行、期間、データ |
| `ops-shell.js` | 骨組み: 見出し、タブ、画面の切り替え、ログインの画面、アカウント、メニュー |
| `ops-trial.js` | お試し版だけ: 日時の切り替え、役割を試す、サンプルデータを入れる |
| `ops-sample.js` | お試し版だけ: サンプルデータ（架空の名前。道具 `make-sample.js` が作ります） |
| `ops.css` | 見た目（明るい・暗い、スマートフォン・PC、印刷） |
| `vendor/` | QR コードのライブラリ（下の「借りているもの」） |

## 部品の登録（OPS.register）

機能は「部品」として足します。部品のファイルは `ops-shell.js` より前に読み込み、1回だけ `OPS.register` を呼びます。
骨組みは、登録された画面を、役割・日の段階に合わせてタブに出します。

```js
OPS.register({
  id: 'work',                    // 英小文字 2〜12 文字。同じ id は2回登録できません
  title: '作業',
  needs: [1, 2, 4],              // 受け持つ要望の番号（記録のため）
  ready: false,                  // 枠だけの間は false
  collections: ['opwork'],       // この部品が使うコレクション（設定の「データ」に出ます）
  views: [{
    id: 'work',                  // 画面の名前 = アドレスの #work。英小文字 2〜10 文字
    feat: 'work',                // その日に使う機能の名前（配列も可）。段階にない日は、タブに出ません
    title: '作業の状況',
    show: function (me) { return true; },          // 省略可。false を返した人には出ません
    mount: function (host, ctx) {                   // host に画面を作ります
      return { refresh: function (why) {}, unmount: function () {} };   // 省略可。関数だけを返すと unmount
    }
  }],
  rules: { opwork: function (w, me) { return true; } },   // 書き込みの決まり。true か、断る言葉
  csv: [],                       // CSV の形（下の「CSV」）
  setup: [],                     // 設定の副タブ [{ id, title, mount(host, ctx) }]。委員と期間の間に入ります
  start: function (me) {},       // ログインした時（画面をまたぐ見張りを始める所）
  stop: function () {},          // ログアウトした時
  api: {}                        // ほかの部品に見せる関数。OPS.mod('work').api
});
```

- `mount` の `ctx`: `{ view, me, phase, day, readOnly, offPhase, setTitle(text) }`。`readOnly` は期間外（見るだけ）、`offPhase` は本部総務が段階の外で開いている時です。
- `refresh(why)` の `why`: `'tick'`（分が変わった）、`'phase'`、`'cfg'`、`'clock'`（お試し版の日時）、`'me'`、`'roster'`、`'status'`。
- `rules` の `w`: `{ path, col, id, kind: 'set'|'update'|'remove', patch, before, after, stage: 'pre'|'commit' }`。システムの表（`ops-auth.js` の `TABLE`）の後に聞かれます。どの決まりもないコレクションには書けません。
- 画面の名前とタブの並びは `ops-shell.js` の `NAV` が決めます。いまの名前: `now` `work` `lock` `scan` `stock` `req` `hq` `shift` `board` `setup`。
- 登録を断るもの: 同じ id、形の違う id、ほかの部品と同じ画面の名前、`mount` のない画面、ページの置き場所が使う名前（`settings` `sidebar` `customize` `upgrade` `downloads` `comment`）。
- 登録された部品は `OPS.mods`、`OPS.mod(id)`、`OPS.views()` で分かります。登録のたびに `'register'` の知らせが出ます。

### 画面を書く時の約束

- 「いま」は `OPS.clock.now()` だけから取ります（`Date.now()` を画面で使いません）。お試し版の日時の切り替えとテストが、ここを動かします。
- 読み書きは `OPS.store` だけを通します（`get` `list` `watch` `set` `update` `remove`）。見張り（watch）の中から書きません。
- 「できるか」は `OPS.can(op, me, arg)` に聞きます。画面で役割を直接比べません。
- 確認は `OPS.kit.ask`、ファイルの保存は `OPS.kit.saveFile` を使います（alert・confirm・prompt・印刷・`<a download>` は、ページの枠の中では動きません）。
- 状態は、色だけでなく言葉と記号で出します（`OPS.kit.state`）。押す所は 44px 以上にします。

### 知らせ（OPS.on）

`tick` `phase` `cfg` `clock` `me` `status` `route` `roster` `register` `started` `imported`（CSV を取り込んだ）
`zones` `loginscreen` `menuscreen` `setupdata`（設定の「データ」に物を足す所）`seeded` `say`。

## 人と役割

名簿は3つです。パスワードは、計算した値（PBKDF2-SHA256、60万回。`../members-crypto.js` と同じ）だけを保存します。

| 名簿 | だれ | パスワードの記録 |
| --- | --- | --- |
| `members` | 管理画面のメンバー（総務・サブリーダーなど）。運営システムは読むだけです | `members` の中 |
| `opstaff` | 委員の全員（氏名・セクション）。管理画面にいる人は、その ID でログインします | `opspw`（管理画面にいない人だけ） |
| `opgroup` | 企画団体（団体ごとに1つの ID） | `opgpw` |

- 団体と、管理画面にいない委員のパスワードは、本部総務が設定の画面で発行します。画面に1回だけ出ます。初めてのログインで、本人が変えます。
- ログインIDは、3つの名簿を通して1つだけです。
- 役割（`OPS.me().persona`）: `group`（企画団体）、`staff`（委員）、`gen`（一般セクション）、`fac`（備品の担当）、`soumu`（本部総務）。

## 日の段階

`OPS.phase.now()`: `prep`（準備期間）、`d0` `d1` `d2`（準備日0・1・2日目）、`f1` `f2`（文化祭1・2日目）、`cl`（片付け日）、`out`（期間外）。
日付は設定の「期間」（`opcfg/main`）で変えられます。初めの値は 9/1 から準備期間、11/11・12・13 が準備日、11/14・15 が文化祭、11/16 が片付け日です。
期間外は、すべての画面が見るだけになります（本部総務の訂正と、パスワード・設定を除きます）。

## コレクション

| 名前 | 中身 | 読む / 書く（保存先の段階） |
| --- | --- | --- |
| `opcfg` | 設定（`main`）、お試し版の日時（`trial`） | 投稿者 / 管理者 |
| `opgroup` `opasg` `opzone` `opitem` `opalloc` `opwfix` `oplock` `opmv` `opadj` `opans` | 団体の名簿、割り当て、区画、備品、台帳など | 投稿者 / 管理者 |
| `opgpw` `opwork` `opreq` | 団体のパスワード（計算した値）、作業の報告、追加申請 | 投稿者 / 投稿者 |
| `opstaff` `opspw` `opshift` `opstby` `ophelp` `members` | 委員の名簿、シフト、本部の待機、ヘルプ | 管理者 / 管理者 |
| `bdmsg` `bdhelp` `bdseen` `bdqa` `bdqseen` `bdqok` | 掲示板（管理画面と同じ記録） | 管理画面と同じ |

保存先の段階は場所の広さを決めるだけです。だれが何を書けるかは、ページの側（`OPS.can` と `rules`）が決めます。
企画団体は、自分の団体の記録（`opgpw` `opwork` `opreq`）に足すことしかできないので、新しい団体を足す時に、空の記録を先に作ります（`OPS.setup.ensureGroupDocs`）。

## CSV

`OPS.csv.define(kind)`、または部品の `csv: [kind]` で、表の形を足します。画面は `OPS.csv.panel(id)` が作ります
（ファイルか貼り付け → 確認の表 → 取り込む。見本の CSV と、今のデータの CSV を保存できます）。

- 文字コードは UTF-8（BOM あり・なし）と Shift_JIS。区切りはカンマかタブ。1行目が見出しで、列は名前で探します。
- 5,000 行、1 MB まで。エラーの行がある時は、その行を除くことを選ばないと取り込めません。
- 書き出す時、`=` `+` `-` `@` で始まる欄の前に `'` を付けます。

いまある形:

| 形 | 列（＊は必須） |
| --- | --- |
| 団体名簿 `group` | 団体コード＊、団体名＊、区分＊（クラス / クラス以外）、学年、ログインID、企画ID、メモ |
| 委員名簿 `staff` | 委員番号＊、氏名＊、よみ、セクション＊、役職、ログインID、管理画面ID、メモ |

パスワードの列はありません。ほかの形（割り当て、備品、在庫、申請済みの備品、シフトなど）は、それぞれの部品が足します。

## QR コード

`OPS.qr.code(kind, id, unit)` が `SFC35:` で始まる文字列を作り、`parse` が読みます。`make(text)` は SVG、`read(imageData)` は画像からの読み取りです。
カメラの画面と、貼るラベルの紙は、部品「貸出」と一緒に作ります。

## お試し版（trial: true）

- 画面の上に「お試し版」の帯が出ます。「日時を変える」で、準備日や文化祭の日を選べます（`opcfg/trial` に入り、開いている全員に効きます）。
- 文化祭の期間の外に開くと、最初に日時を選ぶ画面が出ます。
- 「サンプルデータを入れる」で、架空の団体 57・委員 45 などを入れます。人の名前は「委員01」の形だけです。
- 「役割を試す」で、パスワードなしで、選んだ人として入れます。この入り方では、自分のパスワードは変えられません。
- 本番では `trial: false` にします。上の入口は出ず、2つのファイルも読み込みません。

## 道具とテスト（リポジトリの外の作業フォルダ）

| 道具 | すること |
| --- | --- |
| `tools/es5check-ops.js <ops>` | ES5 の点検（`vendor/` を含む）と、`index.html` が挙げるファイルの点検 |
| `tools/make-sample.js --keep-pw` | `ops-sample.js` を作り直します（`--keep-pw` を付けないと、メンバー8人のパスワードの値が変わります） |
| `tools/make-publish.js` | 公開用の写し（`publish/`）を作ります。`ops/` を変えたら、作り直します |
| `tools/make-seed.js` | サンプルデータを、保存先に直接入れるための JSON にします（`seed/`） |
| `tests/run-all.sh` | テストのサーバー（6410・6411）を起こし、すべてのテストを流し、自分が起こしたサーバーだけを止めます |

## 本番にする前に

1. `ops-config.js` を `trial: false` にし、保存先を決めます（`'db'` か、学校のサーバーなら `'http'` を作る）。
2. 4つの部品（作業・貸出・シフト・掲示板）を作り、`ready: false` を外します。
3. サンプルデータを消し、実際の名簿を CSV で入れます。お試し版で入れた `members` のサンプル8人も消します。
4. 掲示板は、管理画面と同じ記録を使います。部品を作るまで、運営システムからは書けません。
5. 氏名の入る `opstaff` と `opshift` は、文化祭の後に控えを取ってから消します（設定の「データ」）。
6. 実際のスマートフォン、実際のカメラ、実際の保存先での動きを確かめます（テストは、代わりの保存先とブラウザーで行っています）。

## 借りているもの（vendor/）

| ファイル | 元 | ライセンス |
| --- | --- | --- |
| `vendor/qrcode-generator.js` | qrcode-generator 1.4.4（Kazuhiko Arase） | MIT（`vendor/LICENSE-qrcode-generator.txt`） |
| `vendor/jsQR.js` | jsQR 1.4.0 | Apache-2.0（`vendor/LICENSE-jsQR.txt`） |

どちらも中身は変えていません。先頭に、出典とライセンスの注記を足しています。
「QR コード」は株式会社デンソーウェーブの登録商標です。
