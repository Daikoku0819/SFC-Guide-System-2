/* 文化祭ガイド Canvas: 画面の言葉（日本語と英語）と、言語の選択。 */
/*
  words.js: the words of the guide's own screens in Japanese and in English (one dictionary for app.js, live.js, topbar.js
  and the visitors' side of live-github.js), and the language chosen. Loaded after the data (data/*.js) and before
  app.js, which needs the language for its first drawing. The festival's own texts are not here: they are in
  data/festival.js and data/map.js, and their English in data/festival.en.js and data/map.en.js (app.js looks them up).
  The admin views (admin.js, admin-github.js) stay in Japanese and keep lang="ja" while the guide is in English.

  window.GUIDE_WORDS (app.js puts lang, setLang, onLang, say and langChooser on window.GUIDE as well)
    chooser                     true when the choice of language is offered (LANG_CHOOSER below): the globe in the top
                                bar and the menu's item. While it is off the guide is Japanese, whatever is kept.
    lang()                      'ja' | 'en'. Kept on this device only (localStorage 'sfcfes35.lang'); 'ja' until chosen.
    setLang(code)               switches: <html lang> and the document's title follow, then every listener (onLang) draws
                                its part again in place, then the event 'guide-lang' (event.detail = { lang, previous })
                                goes to window. Returns false when nothing changed, and always while the chooser is
                                off (LANG_CHOOSER false: the guide is then Japanese only, for code as for visitors).
    onLang(fn) -> off()         fn(code, previous) after each change, in the order they were added
    onBeforeLang(fn) -> off()   fn(code, previous) before a change, while the page is still in the old language (the
                                lang of the page changes the layout at once: app.js measures what is being read first)
    say(key, vars, code)        the word of WORDS in the language chosen (or in code); {name} in it is replaced by
                                vars.name. A key that is not here is given back as it is.
    as(code, fn)                fn() drawn as if code were chosen (GUIDE.inJa: the admin view stays in Japanese)
    apply(root)                 the words of the markup: data-w names an element's text, data-wl its aria-label,
                                data-wp its placeholder, data-wt its title (index.html, and controls made in code);
                                data-w2 its text in both languages (both)
    both(node, key)             node's text: the word in both languages, the chosen one first, each part in a span
                                marked with its language (Language / 言語)
*/
(function () {
  'use strict';
  if (window.GUIDE_WORDS) return;
  var doc = document;

  // The one switch that offers the choice of language to visitors (the globe in the top bar and the menu's item).
  // While it is off, a language kept on the device from an earlier visit is not used, and the page is Japanese.
  var LANG_CHOOSER = true;
  var LANG_KEY = 'sfcfes35.lang', LANGS = ['ja', 'en'];

  /* ---------------------------------------------------------------- words */
  // English in the terms of the translation's glossary (American spelling; sentence case for labels; Title Case for
  // names), short enough for where each word stands. {x} is filled in by say(key, { x: ... }).
  var WORDS = {
    /* the page */
    docTitle: { ja: '文化祭ガイド Canvas', en: 'School Festival Guide: Canvas' },
    loadFail: { ja: 'データを読み込めませんでした。通信状況を確認して、ページを再読み込みしてください。',
      en: 'The data could not be loaded. Please check your connection and load the page again.' },
    reload: { ja: '再読み込み', en: 'Reload' },
    linkLost: { ja: 'リンク先の企画や場所が見つかりませんでした。', en: 'The project or place in this link could not be found.' },
    mainMenu: { ja: 'メインメニュー', en: 'Main menu' },

    /* the top bar, the menu, the language chooser and the notifications page (topbar.js) */
    menu: { ja: 'メニュー', en: 'Menu' },
    close: { ja: '閉じる', en: 'Close' },
    lang: { ja: '言語 / Language', en: 'Language / 言語' },
    // the same word in both languages, each part marked with its own (data-w2: the globe, the chooser, the menu's item)
    langWord: { ja: '言語', en: 'Language' },
    news: { ja: 'お知らせ', en: 'Notifications' },
    newsUnread: { ja: 'お知らせ（未読あり）', en: 'Notifications (unread)' },
    unread: { ja: '未読あり', en: 'unread' },
    home: { ja: 'ホーム', en: 'Home' },
    map: { ja: 'マップ', en: 'Map' },
    list: { ja: '企画', en: 'Projects' },
    stage: { ja: 'ステージ', en: 'Stage' },
    info: { ja: 'ご案内', en: 'Information' },
    // the tab bar's word: five must fit side by side from 320 px
    tabInfo: { ja: 'ご案内', en: 'Info' },
    infoParts: { ja: 'ご案内の項目', en: 'Information sections' },
    favs: { ja: 'お気に入り', en: 'Favorites' },
    about: { ja: 'このガイドについて', en: 'About this guide' },
    admin: { ja: '管理画面', en: 'Admin' },
    // the trial copy (sandbox.js) only: one line at the end of the menu
    sandbox: { ja: 'お試し版: このブラウザで加えた変更を表示しています。', en: 'Trial copy: it shows the changes made in this browser.' },
    // the starry mode's switch (starry.js, topbar.js); in the 星月夜版, which is always starry, the way to the main version
    starry: { ja: '星月夜モード', en: 'Starry Night mode' },
    starryMain: { ja: '通常版で見る', en: 'View the main version' },
    // the starry mode's own words (starry.js): the painting's name over the hero's plaque (the mode's, the edition's),
    // the 星月夜版's page title, the note in このガイドについて ({theme}: the festival's theme), and the edition's #admin
    // notice ({folder}: the main version's folder, named in Japanese only)
    starryName: { ja: '星月夜', en: 'Starry Night' },
    starryEdition: { ja: '星月夜版', en: 'Starry Night Edition' },
    starryTitle: { ja: '文化祭ガイド Canvas 星月夜版', en: 'School Festival Guide: Canvas (Starry Night Edition)' },
    starryNote: {
      ja: '星月夜モードでは、フィンセント・ファン・ゴッホ『星月夜』（1889年）に着想を得た夜空の見た目で表示しています。絵はこのガイドのために描き起こしたもので、原画の複製ではありません。企画や地図などの内容は通常の見た目と同じで、メニューの「星月夜モード」でいつでも切り替えられます。',
      en: 'The Starry Night mode shows the guide under a night sky inspired by Vincent van Gogh\'s "The Starry Night" (1889). The painting was drawn anew for this guide and is not a copy of the original. The projects, map and other content are the same as in the usual look; switch it on or off at any time with "Starry Night mode" in the menu.'
    },
    starryEditionNote: {
      ja: 'これは「{theme}」ガイドの特別版「星月夜版」です。企画や地図などの内容は通常版と同じで、見た目とオープニングが異なります（管理画面はありません）。この特別版のデザインは、フィンセント・ファン・ゴッホ『星月夜』（1889年）に着想を得ています。絵はこの版のために描き起こしたもので、原画の複製ではありません。',
      en: 'This is the Starry Night Edition, a special edition of the "{theme}" guide. Its projects, map and other content are the same as in the main version; its look and opening are different (it has no admin view). Its design is inspired by Vincent van Gogh\'s "The Starry Night" (1889). The painting was drawn anew for this edition and is not a copy of the original.'
    },
    starryAdmin1: { ja: 'この星月夜版では管理画面を使えません。', en: 'The admin view cannot be used in the Starry Night Edition.' },
    starryAdmin2: {
      ja: 'お知らせ・企画の状況・ステージの変更などは、通常版の管理画面で行ってください。GitHub Pages で通常版と同じリポジトリの隣のフォルダに置いたときは、通常版で保存した内容がこの星月夜版にも表示されます。',
      en: 'Notifications, the status of projects, changes to the stage and the like are made in the main version\'s admin view. When this edition is on GitHub Pages in the folder next to the main version, in the same repository, what is saved there shows in this edition too.'
    },
    starryAdminGo: { ja: '通常版の管理画面を開く', en: 'Open the main version\'s admin view' },
    // (the English leaves out the folder's Japanese name: a visitor reading English could not use it)
    starryAdminNote: {
      ja: '通常版が同じサイトの隣のフォルダ（「{folder}」）にないときは、このリンクは開けません。',
      en: 'The link opens only when the main version is in the folder next to this one on the same site.'
    },
    // the sunflower mode's switch (sunflower.js, topbar.js); in the ひまわり版, which is always the sunflowers, the way to
    // the main version is starryMain's. The two painting modes exclude each other: the menu says so over their switches.
    sunflower: { ja: 'ひまわりモード', en: 'Sunflowers mode' },
    looks: { ja: '絵の見た目（どちらか1つ）', en: 'Painting looks (one at a time)' },
    looksNote: { ja: '片方を入れると、もう片方は切れます。', en: 'Turning one on turns the other off.' },
    // the sunflower mode's own words (sunflower.js), as the starry mode's above
    sunflowerName: { ja: 'ひまわり', en: 'Sunflowers' },
    sunflowerEdition: { ja: 'ひまわり版', en: 'Sunflowers Edition' },
    sunflowerTitle: { ja: '文化祭ガイド Canvas ひまわり版', en: 'School Festival Guide: Canvas (Sunflowers Edition)' },
    sunflowerNote: {
      ja: 'ひまわりモードでは、フィンセント・ファン・ゴッホ『ひまわり』（1888年）に着想を得た明るい昼の見た目で表示しています。絵はこのガイドのために描き起こしたもので、原画の複製ではありません。企画や地図などの内容は通常の見た目と同じで、メニューの「ひまわりモード」でいつでも切り替えられます。',
      en: 'The Sunflowers mode shows the guide in a bright daylight look inspired by Vincent van Gogh\'s "Sunflowers" (1888). The painting was drawn anew for this guide and is not a copy of the original. The projects, map and other content are the same as in the usual look; switch it on or off at any time with "Sunflowers mode" in the menu.'
    },
    sunflowerEditionNote: {
      ja: 'これは「{theme}」ガイドの特別版「ひまわり版」です。企画や地図などの内容は通常版と同じで、見た目とオープニングが異なります（管理画面はありません）。この特別版のデザインは、フィンセント・ファン・ゴッホ『ひまわり』（1888年）に着想を得ています。絵はこの版のために描き起こしたもので、原画の複製ではありません。',
      en: 'This is the Sunflowers Edition, a special edition of the "{theme}" guide. Its projects, map and other content are the same as in the main version; its look and opening are different (it has no admin view). Its design is inspired by Vincent van Gogh\'s "Sunflowers" (1888). The painting was drawn anew for this edition and is not a copy of the original.'
    },
    sunflowerAdmin1: { ja: 'このひまわり版では管理画面を使えません。', en: 'The admin view cannot be used in the Sunflowers Edition.' },
    sunflowerAdmin2: {
      ja: 'お知らせ・企画の状況・ステージの変更などは、通常版の管理画面で行ってください。GitHub Pages で通常版と同じリポジトリの隣のフォルダに置いたときは、通常版で保存した内容がこのひまわり版にも表示されます。',
      en: 'Notifications, the status of projects, changes to the stage and the like are made in the main version\'s admin view. When this edition is on GitHub Pages in the folder next to the main version, in the same repository, what is saved there shows in this edition too.'
    },
    sunflowerAdminGo: { ja: '通常版の管理画面を開く', en: 'Open the main version\'s admin view' },
    sunflowerAdminNote: {
      ja: '通常版が同じサイトの隣のフォルダ（「{folder}」）にないときは、このリンクは開けません。',
      en: 'The link opens only when the main version is in the folder next to this one on the same site.'
    },
    back: { ja: '戻る', en: 'Back' },
    toList: { ja: 'お知らせ一覧に戻る', en: 'Back to notifications' },
    kinds: { ja: 'お知らせの種類', en: 'Kinds of notifications' },
    important: { ja: '重要', en: 'Important' },
    // a notice's kind on its badge (news about a project, not the Projects tab) ...
    project: { ja: '企画情報', en: 'Project news' },
    // ... and on the notifications page's three-part switch, where 'Project news' would wrap at 320 px
    projectSeg: { ja: '企画情報', en: 'Projects' },
    forYou: { ja: 'あなたへ', en: 'For you' },
    hasNew: { ja: '新着あり', en: 'new' },
    isNew: { ja: '新着', en: 'New' },
    status: { ja: '企画の状況', en: 'Project status' },
    stageKind: { ja: 'ステージ', en: 'Stage' },
    updated: { ja: '{t} 更新', en: 'Updated {t}' },
    noneImportant: { ja: '重要なお知らせはありません。', en: 'There are no important notifications.' },
    noneProject: { ja: '企画情報のお知らせはありません。', en: 'There are no notifications about projects.' },
    // without live data nothing can be known about the notices: the page says so, never that there are none.
    // unavailable: outside the claude.ai viewer (a local server, a file, the single file)
    unavailable: { ja: '運営からのお知らせは、ここでは表示できません。claude.ai で公開されているこのガイドを、ログインした状態で開くと表示されます。',
      en: 'Notifications from the organizers cannot be shown here. They appear when this guide is opened on claude.ai while signed in.' },
    // inside the claude.ai viewer the platform can still give no store: the visitor is signed out, or it was not granted
    // or failed to load, which the platform does not tell apart; so the sign-in is named only as a possible cause
    noStore: { ja: '運営からのお知らせを読み込めませんでした。claude.ai にログインしていない場合は、ログインすると表示されます。',
      en: 'Notifications from the organizers could not be loaded. If you are not signed in to claude.ai, they appear once you sign in.' },
    stopped: { ja: '運営からのお知らせを、いまは表示できません。', en: 'Notifications from the organizers cannot be shown right now.' },
    noFavs: { ja: '企画の星印をタップしてお気に入りに追加すると、その企画のお知らせと最新の状況がここに表示されます。',
      en: 'Tap the star of a project to add it to your favorites. Its notifications and latest status will appear here.' },
    noneForYou: { ja: 'お気に入りの企画に関するお知らせはありません。', en: 'There are no notifications about your favorite projects.' },
    forYouNote: { ja: 'お気に入りはこの端末にだけ保存されています。どこにも送られません。',
      en: 'Your favorites are kept on this device only. They are not sent anywhere.' },
    findProjects: { ja: '企画をさがす', en: 'Find projects' },
    loading: { ja: 'お知らせを確認しています…', en: 'Checking for notifications...' },
    slow: { ja: '運営からのお知らせを読み込めていません。', en: 'Notifications from the organizers cannot be loaded yet.' },
    stale: { ja: '最新のお知らせを確認できていません。表示が古い場合があります。',
      en: 'The latest notifications could not be checked. What is shown may be out of date.' },
    arrived: { ja: '新しいお知らせがあります。', en: 'There is a new notification.' },
    jaOnly: { ja: '日本語のみ', en: 'Japanese only' },
    jaOnlyNote: { ja: 'このお知らせは日本語のみです。', en: 'This notification is only available in Japanese.' },
    notFound: { ja: 'このお知らせは見つかりませんでした。', en: 'This notification could not be found.' },
    related: { ja: '関連する企画', en: 'Related projects' },
    langChanged: { ja: '日本語で表示しています。', en: 'The guide is now in English.' },

    /* the states of a project and of a performance (live.js; the admin view keeps live.js's Japanese) */
    'st-busy': { ja: '混雑', en: 'Crowded' },
    'st-busy-s': { ja: '混雑', en: 'Crowded' },
    'st-wait': { ja: '待ち時間 約{n}分', en: 'Wait: about {n} min' },
    'st-wait-s': { ja: '待ち 約{n}分', en: 'Wait about {n} min' },
    'st-ticket-out': { ja: '整理券の配布を終了しました', en: 'All numbered tickets have been handed out' },
    'st-ticket-out-s': { ja: '整理券終了', en: 'No more tickets' },
    'st-paused': { ja: '一時休止中', en: 'Paused for now' },
    'st-paused-s': { ja: '一時休止中', en: 'Paused' },
    'st-closed': { ja: '本日の受付は終了しました', en: 'No more entries today' },
    'st-closed-s': { ja: '受付終了', en: 'Entry closed' },
    'st-cancelled': { ja: '中止', en: 'Canceled' },
    'st-cancelled-s': { ja: '中止', en: 'Canceled' },
    // a performance late or called off
    stCancelledAt: { ja: '{t} の公演は中止になりました', en: 'The {t} performance is canceled' },
    stLate: { ja: '{t} 開始予定 → {u} 頃（{n}分遅れ）', en: 'Planned {t}, now about {u} ({n} min late)' },
    stLateTag: { ja: '→ {u} 頃', en: '→ about {u}' },
    stLateCell: { ja: '→{u}頃', en: '→\u00a0about {u}' },
    stOff: { ja: '中止', en: 'Canceled' },
    // the same live changes as lines of あなたへ (topbar.js)
    updCancelled: { ja: '{d}: {t} の公演は中止になりました', en: '{d}: the {t} performance is canceled' },
    updLate: { ja: '{d}: {t} 開始予定 → {u} 頃（{n}分遅れ）', en: '{d}: starts about {u} instead of {t} ({n} min late)' },
    lvUpdated: { ja: '{t} 更新', en: 'Updated {t}' },
    lvStale: { ja: '（最新の情報を確認できていません）', en: ' (the latest information could not be checked)' },
    rainVenue: { ja: '雨天会場', en: 'Rain venue' },
    rainProgram: { ja: '雨天時プログラム', en: 'Rain program' },
    rainHeldAt: { ja: '{w}で開催しています。', en: 'Now held at {w}.' },
    fixedBy: { ja: '運営による修正', en: 'Corrected by the organizers' },
    fixTitle: { ja: 'タイトル', en: 'title' },
    fixDesc: { ja: '紹介文', en: 'description' },
    fixNote: { ja: '注意書き', en: 'note' },
    projectNews: { ja: 'この企画のお知らせ', en: 'Notifications about this project' },
    movedHere: { ja: '雨天時プログラムでこの場所に移動している企画', en: 'Projects moved here for the rain program' },
    // the home's rain banner: its title, {w} the programme's name drawn in blue (rainOnWord)
    rainOnTitle: { ja: '{w}で開催しています', en: 'The {w} is on' },
    rainOnWord: { ja: '雨天時プログラム', en: 'rain program' },
    importantNews: { ja: '重要なお知らせ', en: 'Important notifications' },
    liveSlow: { ja: '運営からの最新情報を読み込めていません。', en: 'The latest information from the organizers cannot be loaded yet.' },
    liveStale: { ja: '運営からの最新情報を確認できていません。表示が古い場合があります。',
      en: 'The latest information from the organizers could not be checked. What is shown may be out of date.' },
    // a box of a class project in its rain venue (4A, 4B in 第1体育館), read out after its projects
    rainVenueAt: { ja: '雨天時の会場：{w}', en: 'rain venue: {w}' },
    movedForRain: { ja: '雨天のため{w}に移動しています', en: 'Moved to {w} because of rain' },

    /* times, days, floors */
    now: { ja: '公演中', en: 'On now' },
    soon: { ja: 'まもなく', en: 'Soon' },
    'floor-B1F': { ja: '地下1階', en: 'Basement level 1' },
    'floor-1F': { ja: '1階', en: '1st floor' },
    'floor-2F': { ja: '2階', en: '2nd floor' },
    'floor-3F': { ja: '3階', en: '3rd floor' },
    page: { ja: 'パンフレット p.{n}', en: 'Pamphlet p. {n}' },
    count: { ja: '{n}件', en: '{n}' },
    projectsN: { ja: '{n}件', en: '{n} projects' },
    projectsOne: { ja: '{n}件', en: '1 project' },
    ofAll: { ja: '{n}件（全{m}件）', en: '{n} of {m} projects' },
    noteMark: { ja: '※', en: 'Note: ' },
    lastOrder: { ja: 'ラストオーダーは{t}です。', en: 'Last order: {t}.' },
    lo: { ja: '（LO {t}）', en: ' (last order {t})' },

    /* favourites */
    favStored: { ja: 'お気に入りはこの端末のブラウザにだけ保存されます。', en: 'Your favorites are kept in this browser on this device only.' },
    favLost: { ja: 'この環境ではお気に入りを保存できません。ページを閉じると消えます。',
      en: 'Favorites cannot be kept here. They are lost when the page is closed.' },
    favAdd: { ja: '{t}をお気に入りに追加', en: 'Add {t} to favorites' },
    favRemove: { ja: '{t}をお気に入りから外す', en: 'Remove {t} from favorites' },
    // a project named by its group, where its title cannot be said in the language chosen (titleSaid in app.js)
    projectOf: { ja: '{o}の企画', en: 'the project of {o}' },
    // (the English name starts with the button's visible words, as the Japanese name ends with them: one who says
    // what they see finds it by voice)
    favMapName: { ja: 'お気に入りの場所を地図で見る', en: 'Show on map: where your favorites are' },
    favEmpty: { ja: '企画の星印をタップ', en: 'Tap the star of a project' },
    favNone: { ja: 'お気に入りはまだありません。企画の星印をタップして追加できます。',
      en: 'You have no favorites yet. Tap the star of a project to add it.' },

    // the sheet's handle is a button too (its aria-label): up to the top of the page, and back to its first height
    gripFull: { ja: '上まで広げる', en: 'Expand to the top' },
    gripBack: { ja: '元の高さに戻す', en: 'Back to the original height' },

    /* the project and place sheets */
    descMissing: { ja: '紹介文は元の写真が不鮮明で読み取れなかったため、収録していません。',
      en: 'The description is not included: the photo of the pamphlet was too blurred to read.' },
    noTicket: { ja: 'チケットの配布はありません。', en: 'No tickets are handed out.' },
    ticketA: { ja: '当日券は', en: 'Same-day tickets are handed out at the booth ' },
    ticketB: { ja: 'の配布ブースで、開演15分前まで配布します。', en: ' until 15 minutes before showtime.' },
    showOnMap: { ja: '地図で見る', en: 'Show on map' },
    rainPlace: { ja: '雨天時の場所', en: 'Location if it rains' },
    samePlace: { ja: '同じ場所の企画', en: 'Other projects at the same place' },
    showsOn: { ja: '{d}の公演', en: 'Performances, {d}' },
    rainFood: { ja: '4A・4Bのクラス企画は、雨天時のみ芝生から第1体育館内西側に移動します。',
      en: 'Only if it rains, the class projects of 4A and 4B move from the Lawn to the west side of Gym 1.' },
    foodNotesBtn: { ja: '飲食の注意事項を見る', en: 'Read the notes on food and drink' },
    campus: { ja: 'キャンパス', en: 'Campus' },
    openSchoolMap: { ja: '校舎マップを開く', en: 'Open the school map' },
    onSchoolMap: { ja: '校舎マップで見る', en: 'Show on the school map' },
    noEntry: { ja: '{n}（立入禁止）', en: '{n} (no entry)' },
    infoDesk: { ja: '腕章をつけた文化祭実行委員がご案内します。迷子・落とし物は事務室棟1階BC会議室の文化祭本部へ。',
      en: 'Festival committee members wearing armbands will help you. For lost children and lost items, go to the School Festival Headquarters in Room BC (Office Building, 1st floor).' },

    /* facilities */
    'fac-wc': { ja: 'トイレ', en: 'Restroom' },
    'fac-wc_acc': { ja: 'バリアフリートイレ', en: 'Restroom with wheelchair access' },
    'fac-ev': { ja: 'エレベーター', en: 'Elevator' },
    'fac-info': { ja: '文化祭案内所', en: 'Festival information desk' },
    'fac-ticket': { ja: '当日券配布ブース', en: 'Same-day ticket booth' },
    'fac-closed': { ja: '立入禁止エリア', en: 'No-entry area' },
    'fac-stairs': { ja: '階段', en: 'Stairs' },
    'fac-food': { ja: '飲食エリア', en: 'Food Area' },
    'fac-any': { ja: '施設', en: 'Facility' },
    'wc-women': { ja: '女子トイレ', en: 'Women\'s restroom' },
    'wc-men': { ja: '男子トイレ', en: 'Men\'s restroom' },
    'tag-women': { ja: '女子', en: 'Women' },
    'tag-men': { ja: '男子', en: 'Men' },
    'tag-hq': { ja: '本部', en: 'HQ' },
    // the chips of the map and the list's places of a facility (plural, short)
    'chip-wc': { ja: 'トイレ', en: 'Restrooms' },
    'chip-wc_acc': { ja: 'バリアフリートイレ', en: 'Accessible WC' },
    'chip-ev': { ja: 'エレベーター', en: 'Elevators' },
    'chip-info': { ja: '案内所・本部', en: 'Info desks & HQ' },
    'chip-ticket': { ja: '当日券', en: 'Ticket booths' },
    'chip-food': { ja: '飲食', en: 'Food' },
    'hit-wc': { ja: 'トイレ', en: 'Restrooms' },
    'hit-wc_acc': { ja: 'バリアフリートイレ', en: 'Restrooms with wheelchair access' },
    'hit-ev': { ja: 'エレベーター', en: 'Elevators' },
    'hit-info': { ja: '文化祭案内所', en: 'Festival information desks' },
    'hit-ticket': { ja: '当日券配布ブース', en: 'Same-day ticket booths' },
    'hit-food': { ja: '飲食エリア', en: 'Food Area' },
    hitWhere: { ja: 'の場所', en: '' },

    /* the route */
    routeHere: { ja: 'ここへの行き方', en: 'How to get here' },
    routeTitle: { ja: '{n}への行き方', en: 'How to get to {n}' },
    routeTag: { ja: '目安の経路', en: 'Suggested route' },
    destination: { ja: '目的地', en: 'Destination' },
    start: { ja: '出発地', en: 'Start' },
    here: { ja: '現在地', en: 'Your location' },
    hereOn: { ja: '現在地（{f}）', en: 'Your location ({f})' },
    other: { ja: 'その他', en: 'Other' },
    pickHere: { ja: '現在地を地図で選ぶ', en: 'Pick your location on the map' },
    pickStop: { ja: '選ぶのをやめる', en: 'Stop picking' },
    pickTap: { ja: '現在地をタップしてください', en: 'Tap where you are' },
    pickWalk: { ja: '廊下や教室など、通れる場所をタップしてください', en: 'Tap a place you can walk through, such as a hallway or a classroom' },
    evFirst: { ja: 'エレベーターを優先', en: 'Elevator first' },
    sameStart: { ja: '出発地と目的地が同じ場所です。', en: 'The start and the destination are the same place.' },
    noRoute: { ja: '経路を求められませんでした。出発地を変えてお試しください。', en: 'No route could be found. Please try another start.' },
    stepFromTo: { ja: '{a}から{b}へ', en: 'From {a} to {b}' },
    stepFrom: { ja: '{a}を出発', en: 'Start at {a}' },
    stepTo: { ja: '{b}に到着', en: 'Arrive at {b}' },
    walkToEv: { ja: '次のエレベーターまで歩く', en: 'Walk to the next elevator' },
    walkToStairs: { ja: '次の階段まで歩く', en: 'Walk to the next stairs' },
    evUp: { ja: 'エレベーターで{f}へ上がる', en: 'Take the elevator up to {f}' },
    evDown: { ja: 'エレベーターで{f}へ下りる', en: 'Take the elevator down to {f}' },
    stairsUp: { ja: '階段で{f}へ上がる', en: 'Take the stairs up to {f}' },
    stairsDown: { ja: '階段で{f}へ下りる', en: 'Take the stairs down to {f}' },
    passing: { ja: '（{f}は通過）', en: ' (passing {f})' },
    needStairs: { ja: 'エレベーターだけでは行けないため、階段を含む経路を表示しています。',
      en: 'This route includes stairs: the destination cannot be reached by elevator alone.' },
    passSteps: { ja: '{f}で、平面図に段差（階段）が描かれた場所を通ります。段差を通らない経路は見つかりませんでした。',
      en: 'On {f}, this route passes places where the floor plan shows steps (stairs). No route without steps was found.' },
    routeNote: { ja: '出入口や階段の位置、通れる場所が実際と異なる可能性があります。ご案内が必要な方は、お近くの胸章または腕章をつけた文化祭実行委員までお尋ねください。',
      en: 'Doors, stairs and the places you can walk through may differ from the real building. If you need help finding your way, please ask a nearby festival committee member wearing a badge or an armband.' },
    routeBadge: { ja: '{how}で{f}へ。この先の経路を表示', en: '{how} to {f}. Show the rest of the route' },
    byEv: { ja: 'エレベーター', en: 'By elevator' },
    byStairs: { ja: '階段', en: 'By stairs' },

    /* home */
    quick: { ja: 'よく使う機能', en: 'Shortcuts' },
    qMap: { ja: 'マップ', en: 'Map' },
    qFind: { ja: '企画をさがす', en: 'Find projects' },
    qStage: { ja: 'ステージ', en: 'Stage' },
    qFood: { ja: '飲食エリア', en: 'Food Area' },
    qWc: { ja: 'トイレ', en: 'Restrooms' },
    // the home tile holds one line of about 100 px from 352 px up: the glossary's short forms (Info desk, HQ)
    qInfo: { ja: '案内所・本部', en: 'Info & HQ' },
    stageNow: { ja: 'いまのステージ', en: 'On stage now' },
    stageOver: { ja: '本日のステージ企画はすべて終了しました。', en: 'All of today\'s stage performances have ended.' },
    search: { ja: '企画・団体・教室をさがす', en: 'Search projects, groups, rooms' },
    // the same in the field itself, short enough to be seen whole from 320 px
    searchHint: { ja: '企画・団体・教室をさがす', en: 'Search projects' },

    /* the list */
    listTitle: { ja: '企画一覧', en: 'Projects' },
    clearQ: { ja: '検索語を消す', en: 'Clear the search' },
    reset: { ja: '条件をクリア', en: 'Clear all' },
    favOnly: { ja: 'お気に入りだけ表示', en: 'Show favorites only' },
    filter: { ja: '絞り込み', en: 'Filter' },
    filterOn: { ja: '（{n}件選択中）', en: ' ({n} selected)' },
    filterTitle: { ja: '企画を絞り込む', en: 'Filter projects' },
    kind: { ja: '種類', en: 'Kind' },
    place: { ja: '場所', en: 'Place' },
    showN: { ja: '{n}件を表示', en: 'Show {n} projects' },
    showOne: { ja: '{n}件を表示', en: 'Show 1 project' },
    noWordHit: { ja: 'この言葉に合う企画はありません。', en: 'No project matches these words.' },
    noHit: { ja: '条件に合う企画が見つかりません。別の言葉や教室番号でさがしてみてください。',
      en: 'No projects found. Try other words or a room number.' },
    // projects marked as visited (回った): the sheet's button (its word in both states, and the card's mark), its name
    // with the project's title, the filter sheet's section and chips, the list when it is empty, the note in
    // このガイドについて. "Visited" is in each name of the button, as 回った is (the name holds the word one sees)
    'visit-btn': { ja: '回った', en: 'Visited' },
    'visit-add': { ja: '{t}を回った企画にする', en: 'Mark {t} as visited' },
    'visit-del': { ja: '{t}を回った企画から外す', en: 'Remove {t} from visited projects' },
    'visit-sec': { ja: '回ったかどうか', en: 'Visited or not' },
    'visit-not': { ja: 'まだ回っていない企画', en: 'Not visited yet' },
    'visit-yes': { ja: '回った企画', en: 'Visited' },
    'visit-noneYet': { ja: '回った企画はまだありません。企画を開いて靴マークをタップすると記録できます。',
      en: 'No projects are marked as visited yet. Open a project and tap the shoe mark to record it.' },
    // the home's section of the visited projects (r5 26ff8ce): its heading, what it shows with none yet (the button
    // is the shoe mark alone, so both languages name the mark) and its button that shows or hides the cards
    'visit-head': { ja: '回った企画', en: 'Visited projects' },
    'visit-homeNone': { ja: '企画の靴マークをタップ', en: 'Tap the shoe mark of a project' },
    'visit-show': { ja: '一覧を表示', en: 'Show list' },
    'visit-hide': { ja: '一覧を閉じる', en: 'Close list' },
    'visit-allDone': { ja: 'すべての企画を回りました。', en: 'You have visited every project.' },
    'visit-noMatch': { ja: '条件に合う企画はありません。条件を減らしてみてください。',
      en: 'No project matches these filters. Try fewer filters.' },
    'visit-stored': { ja: '回った企画の記録も、この端末のブラウザにだけ保存されます。',
      en: 'Your visited projects are also kept only in this browser on this device.' },
    'visit-notStored': { ja: 'この環境では回った企画を保存できません。ページを閉じると消えます。',
      en: 'Visited projects cannot be kept here. They are lost when the page is closed.' },
    'area-south': { ja: '南校舎', en: 'South Building' },
    'area-class': { ja: '教室棟', en: 'Classroom Building' },
    'area-kyoyo': { ja: '共用棟', en: 'Main Building' },
    'area-jimu': { ja: '事務室棟', en: 'Office Building' },
    'area-west': { ja: '西校舎', en: 'West Building' },
    'area-lawn': { ja: '芝生', en: 'Lawn' },
    'area-gym': { ja: '体育館', en: 'Gyms' },
    // the kinds of projects in short (the filter chips, the summary line)
    'kind-class': { ja: 'クラス', en: 'Classes' },
    'kind-bunren': { ja: '文連', en: 'Cultural Clubs' },
    'kind-stage': { ja: 'ステージ', en: 'Stage' },
    'kind-teacher': { ja: '教員', en: 'Teachers' },
    'kind-volunteer': { ja: '有志', en: 'Volunteers' },
    'kind-food': { ja: '飲食', en: 'Food' },

    /* the stage */
    stageTitle: { ja: 'ステージ企画', en: 'Stage Performances' },
    timetable: { ja: 'タイムテーブル', en: 'Schedule' },
    days: { ja: '開催日', en: 'Festival days' },
    ntA: { ja: 'チケット', en: 'No' },
    ntB: { ja: '配布なし', en: 'tickets' },
    admission: { ja: '入場方法について', en: 'Admission' },
    // the panel under the timetable that leads to ご案内: | marks where the Japanese may break (ご案内ページを stays whole)
    admLead: { ja: '入場方法とチケット配布については、|ご案内ページを|ご確認ください。',
      en: 'For admission and ticket distribution, please see the Information page.' },
    admToInfo: { ja: 'ご案内で入場方法を見る', en: 'Read about admission in Information' },
    stageNotes: { ja: 'ステージ企画注意事項', en: 'Stage performance notes' },

    /* the information tab */
    'acc-notes': { ja: '注意事項', en: 'Notes' },
    'acc-food': { ja: '飲食販売（第1体育館）', en: 'Food and Drink (Gym 1)' },
    'acc-shops': { ja: 'キャンパス内の店舗', en: 'Shops on campus' },
    'acc-access': { ja: 'バリアフリー', en: 'Accessibility' },
    // | marks where the Japanese heading may break (each phrase stays whole); the English wraps as it must
    'acc-tickets': { ja: 'ステージ公演の|入場方法と|チケット配布', en: 'Stage performances: admission and ticket distribution' },
    // the theme's words, on the home until round 8 (the theme's name stays as printed: Canvas)
    'acc-theme': { ja: 'テーマ「{t}」について', en: 'About the theme \u201c{t}\u201d' },
    'acc-about': { ja: 'このガイドについて', en: 'About this guide' },
    hours: { ja: '営業時間', en: 'Hours' },
    hoursSame: { ja: '（{w}で共通）', en: '' },
    hoursIs: { ja: '営業時間は', en: '' },
    foodNotes: { ja: '飲食に関する注意事項', en: 'Notes on food and drink' },
    foodOnMap: { ja: '飲食エリアを地図で見る', en: 'Show the Food Area on the map' },
    openCampus: { ja: 'キャンパスマップを開く', en: 'Open the campus map' },
    accWc: { ja: 'バリアフリートイレ', en: 'Restrooms with wheelchair access' },
    accEv: { ja: 'エレベーター', en: 'Elevators' },
    threeWays: { ja: '事前抽選チケット、当日券、自由席の3つの入場方法があります。',
      en: 'There are three ways in: advance lottery tickets, same-day tickets and open seating.' },
    howIn: { ja: '入場方法を見る', en: 'See how to get in' },
    aboutText: { ja: '{s} {t}「{m}」の{src}したガイドです。学校の公式サイトではありません。地図はパンフレットの平面図をもとに線を引き直したもので、寸法や位置は目安です。会場の掲示と係の案内を優先してください。',
      en: 'This guide to the {t} \u201c{m}\u201d of {s} was made from photos of the pamphlet handed out at the festival. It is not the school\'s official website. The maps are redrawn from the floor plans in the pamphlet: sizes and positions are approximate. Please follow the signs at the venue and the directions from the staff.' },
    aboutMissing: { ja: '収録内容についての注意', en: 'Notes on what this guide includes' },
    // このガイドについて: the home's opening (opening.js) once more
    replayOpening: { ja: 'オープニングをもう一度見る', en: 'Play the opening again' },

    /* the map */
    mapName: { ja: '校内マップ', en: 'School map' },
    mapAria: { ja: '校内マップ。ドラッグで移動、ピンチやボタンで拡大縮小できます。', en: 'School map. Drag to move; pinch or use the buttons to zoom.' },
    mapMode: { ja: '地図の切り替え', en: 'Map' },
    modeBuilding: { ja: '校舎', en: 'School' },
    modeCampus: { ja: 'キャンパス', en: 'Campus' },
    legend: { ja: '凡例', en: 'Legend' },
    findFac: { ja: '施設をさがす', en: 'Find facilities' },
    zoomGroup: { ja: '拡大縮小と元の位置', en: 'Zoom and start view' },
    zoomIn: { ja: '拡大', en: 'Zoom in' },
    zoomOut: { ja: '縮小', en: 'Zoom out' },
    fit: { ja: '元の位置に戻す', en: 'Back to the start view' },
    floors: { ja: '階の切り替え', en: 'Floors' },
    'lg-class': { ja: 'クラス企画', en: 'Class Projects' },
    'lg-stage': { ja: 'ステージ会場', en: 'Stage venues' },
    'lg-food': { ja: '飲食エリア', en: 'Food Area' },
    'lg-other': { ja: '文連・教員・有志の企画', en: 'Projects of clubs, teachers and volunteers' },
    'lg-walk': { ja: '廊下・通路・中庭', en: 'Hallways, walkways, courtyard' },
    'lg-stairs': { ja: '階段', en: 'Stairs' },
    'lg-closed': { ja: '立入禁止エリア', en: 'No-entry area' },
    'lg-info': { ja: '文化祭案内所', en: 'Festival information desk' },
    'lg-wc': { ja: 'トイレ', en: 'Restroom' },
    'lg-acc': { ja: 'バリアフリートイレ', en: 'Restroom with wheelchair access' },
    'lg-ticket': { ja: '当日券配布ブース', en: 'Same-day ticket booth' },
    'lg-pin': { ja: 'ピン：教室の外の企画・装飾', en: 'Pin: a project or decoration outside a classroom' },
    'lg-floors': { ja: '行き方の階の色', en: 'Floor colors of a route' },
    'lg-school': { ja: '湘南藤沢中・高等部', en: 'Keio Shonan Fujisawa Junior & Senior High School' },
    'lg-univ': { ja: '大学の建物', en: 'University buildings' },
    'lg-green': { ja: '緑地', en: 'Green space' },
    'lg-trees': { ja: '樹木', en: 'Trees' },
    'lg-water': { ja: '池・プール', en: 'Pond, pool' },
    'lg-steps': { ja: '屋外の階段', en: 'Outdoor stairs' },
    'lg-way': { ja: '学校から厚生棟・SUBWAYへの道順', en: 'Way from the school to the Sigma Building and SUBWAY' },
    'lg-fav': { ja: 'お気に入りの企画がある場所', en: 'Places with your favorite projects' },
    'lg-note': { ja: '地図の位置や大きさは目安です。', en: 'Positions and sizes on the map are approximate.' },
    // what the map says to a screen reader
    hasFav: { ja: 'お気に入りの企画があります', en: 'A favorite project is here' },
    showingFac: { ja: '{n}の場所を表示しています。{c}', en: 'Showing {n}. {c}' },
    nOnFloor: { ja: '{f}{n}か所', en: '{f}: {n}' },
    favsN: { ja: 'お気に入り{n}か所', en: 'Favorites: {n}' },
    facN: { ja: '{w}{n}か所', en: '{w}: {n}' },
    showingFavs: { ja: 'お気に入りの場所を表示しています。{c}', en: 'Showing the places of your favorites. {c}' },
    showingRoute: { ja: '{f}の経路を表示しています', en: 'Showing the route: {f}' },
    showingFloor: { ja: '{f}を表示しています', en: 'Showing: {f}' },
    showingFloorFav: { ja: '{f}を表示しています。お気に入り{n}か所', en: 'Showing: {f}. Favorites: {n}' },
    hintDrag: { ja: 'ドラッグで移動、ピンチで拡大', en: 'Drag to move, pinch to zoom' },
    hintDragMouse: { ja: 'ドラッグで移動、ホイールで拡大', en: 'Drag to move, scroll to zoom' },
    hintTap: { ja: '部屋をタップすると企画が出ます', en: 'Tap a room to see its projects' },
    hintClick: { ja: '部屋をクリックすると企画が出ます', en: 'Click a room to see its projects' },
    hintSaid: { ja: '地図は{a}できます。{b}。', en: 'On the map: {a}. {b}.' }
  };

  /* ---------------------------------------------------------------- the language */
  var lang = 'ja';
  if (LANG_CHOOSER) {
    try { var kept = window.localStorage.getItem(LANG_KEY); if (LANGS.indexOf(kept) >= 0) lang = kept; } catch (e) { /* no storage: Japanese */ }
  }
  var listeners = [], before = [];
  function say(key, vars, code) {
    var e = WORDS[key], s = e ? (e[code || lang] != null ? e[code || lang] : e.ja) : key;
    if (vars) for (var k in vars) s = s.split('{' + k + '}').join(String(vars[k]));
    return s;
  }
  function apply(root) {
    var r = root || doc, q = function (s) { return Array.prototype.slice.call(r.querySelectorAll(s)); };
    q('[data-w]').forEach(function (n) { n.textContent = say(n.getAttribute('data-w')); });
    q('[data-wl]').forEach(function (n) { n.setAttribute('aria-label', say(n.getAttribute('data-wl'))); });
    q('[data-wp]').forEach(function (n) { n.setAttribute('placeholder', say(n.getAttribute('data-wp'))); });
    q('[data-wt]').forEach(function (n) { n.setAttribute('title', say(n.getAttribute('data-wt'))); });
    q('[data-w2]').forEach(function (n) { both(n, n.getAttribute('data-w2')); });
  }
  // A word in both languages, the language chosen first, each part in a span of its own language ('Language / 言語'),
  // so that a screen reader reads either part in its own voice.
  function both(node, key) {
    var e = WORDS[key] || {};
    while (node.firstChild) node.removeChild(node.firstChild);
    (lang === 'en' ? ['en', 'ja'] : ['ja', 'en']).forEach(function (c, i) {
      if (i) node.appendChild(doc.createTextNode(' / '));
      var s = doc.createElement('span');
      s.setAttribute('lang', c);
      s.textContent = e[c] || key;
      node.appendChild(s);
    });
  }
  function setPage() {
    doc.documentElement.setAttribute('lang', lang);
    // the Japanese title of the page stays as index.html has it (the claude.ai viewer and the tests read it)
    if (lang === 'en' || doc.title === WORDS.docTitle.en) doc.title = say('docTitle');
  }
  function setLang(code) {
    if (LANGS.indexOf(code) < 0 || code === lang || !LANG_CHOOSER) return false;
    var prev = lang;
    lang = code;
    try { window.localStorage.setItem(LANG_KEY, code); } catch (e) { /* kept for this visit only */ }
    before.slice().forEach(function (fn) {
      try { fn(code, prev); } catch (e) { window.setTimeout(function () { throw e; }, 0); }
    });
    setPage();
    listeners.slice().forEach(function (fn) {
      try { fn(code, prev); } catch (e) { window.setTimeout(function () { throw e; }, 0); }
    });
    var ev = null;
    try { ev = new window.CustomEvent('guide-lang', { detail: { lang: code, previous: prev } }); } catch (e) {
      try { ev = doc.createEvent('CustomEvent'); ev.initCustomEvent('guide-lang', false, false, { lang: code, previous: prev }); } catch (e2) { ev = null; }
    }
    if (ev) window.dispatchEvent(ev);
    return true;
  }
  setPage();

  window.GUIDE_WORDS = {
    chooser: LANG_CHOOSER,
    langs: LANGS.slice(),
    lang: function () { return lang; },
    setLang: setLang,
    onLang: function (fn) {
      listeners.push(fn);
      return function () { var i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); };
    },
    onBeforeLang: function (fn) {
      before.push(fn);
      return function () { var i = before.indexOf(fn); if (i >= 0) before.splice(i, 1); };
    },
    say: say,
    // fn run as if code were the language chosen, nothing else changed: the admin view draws its parts in Japanese
    as: function (code, fn) {
      var keep = lang;
      lang = LANGS.indexOf(code) >= 0 ? code : lang;
      try { return fn(); } finally { lang = keep; }
    },
    has: function (key) { return !!WORDS[key]; },
    both: both,
    apply: apply
  };
})();
