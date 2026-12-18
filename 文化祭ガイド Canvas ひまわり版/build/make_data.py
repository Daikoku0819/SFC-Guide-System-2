#!/usr/bin/env python3
"""Generate data/festival.js (content data of the guide) from literals transcribed from the pamphlet."""
import json, sys, unicodedata, os

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'festival.js')

meta = {
    "school": "慶應義塾湘南藤沢中等部・高等部",
    "title": "第35回文化祭",
    "theme": "Canvas",
    "days": [
        {"id": "sat", "date": "2026-11-14", "label": "11/14", "dow": "土"},
        {"id": "sun", "date": "2026-11-15", "label": "11/15", "dow": "日"},
    ],
    # where the guide comes from, in one phrase. The page itself says it in full sentences (info_page: about, rows);
    # the key stays for the English data, which mirrors it
    "source": "配布パンフレットを撮影した写真をもとに作成",
}

theme = {
    "lead": "まっさらなキャンバスに絵の具を重ねるように、自由に、自分たちだけの作品を創り出す場所。",
    "body": [
        "本校に集う多様な生徒たちの個性が「色」となり、この文化祭というキャンバスの上で複雑に重なり合います。一人ひとりの個性を表現した、唯一無二の最高の作品ができることを願い、今年度のテーマを「Canvas」としました。",
        "生徒たちが織りなす、鮮やかで彩り豊かなキャンバスを、ぜひお楽しみください！",
    ],
    "posterTitle": "ポスター作成者のコメント",
    "poster": "キャンバスから溢れ出している絵具や様々な物は、私たちのチャレンジの自由さや可能性、個性を表しています。中心の少女は、私たち生徒の象徴として描きました。楽しそうに、果敢に可能性に飛び込んで行く姿を表現してみました。絵具や物の鮮やかな色彩がキャンバスから勢いよく溢れてくる様子は、文化祭の活気や賑わいを表しています。来場者の皆様には、文化祭の盛り上がりを表紙からも感じて頂くことができれば幸いです。",
}

groups = [
    {"id": "class", "name": "クラス企画"},
    {"id": "bunren", "name": "文連企画"},
    {"id": "stage", "name": "ステージ企画"},
    {"id": "teacher", "name": "教員企画"},
    {"id": "volunteer", "name": "有志企画"},
    {"id": "food", "name": "飲食販売"},
]

# ---------------------------------------------------------------- places
P = []
def place(id, name, bldg, floor, short=None, area=None, note=None, kind=None):
    d = {"id": id, "name": name, "bldg": bldg, "floor": floor}
    if short: d["short"] = short
    if area: d["area"] = area
    if note: d["note"] = note
    if kind: d["kind"] = kind
    P.append(d)

for n in range(161, 167):
    place(f"r{n}", f"{n}教室", "南校舎", "1F", short=str(n), area="南校舎1階")
for n in range(152, 157):
    place(f"r{n}", f"{n}教室", "南校舎", "B1F", short=str(n), area="南校舎地下1階")
place("r150", "150番教室", "南校舎", "1F", short="150", area="150番教室", kind="venue")
place("foyer150", "150番教室前ホワイエ", "南校舎", "1F", short="ホワイエ", area="南校舎1階")
for n in range(101, 106):
    place(f"r{n}", f"{n}教室", "教室棟（プール側）", "1F", short=str(n), area="教室棟（プール側）1階")
for n in range(201, 207):
    place(f"r{n}", f"{n}教室", "教室棟（プール側）", "2F", short=str(n), area="教室棟（プール側）2階")
for n in range(107, 113):
    place(f"r{n}", f"{n}教室", "教室棟（グラウンド側）", "1F", short=str(n), area="教室棟（グラウンド側）1階")
for n in range(207, 213):
    place(f"r{n}", f"{n}教室", "教室棟（グラウンド側）", "2F", short=str(n), area="教室棟（グラウンド側）2階")
place("kokusai", "国際交流室", "共用棟", "1F", area="共用棟1階")
place("lobby2", "教員室前ロビー", "共用棟", "2F", area="共用棟2階")
place("rikab", "理科室B", "共用棟", "3F", area="共用棟3階")
# The plan on p.9 and the detail map on p.25 do not agree on the south side of this corridor: on which side of the central
# stairs the calligraphy display hangs, what lies between those stairs and 被服室, and how far west AVC-A教室 is. The index
# (p.10-11) gives names only, so the pamphlet cannot settle it. The map follows the plan, like every other floor, and the
# visitor is told. 技術室 is drawn alike on both pages and needs no note.
# Each of the three places has one project, and for such a place the app opens the sheet of the project, which shows
# the note of the project and not the note of the place: the projects b-pc, b-cook and t-sho carry the same text.
OFFICE_2F_NOTE = "この場所は、パンフレット p.9の校舎全体平面図と p.25の詳細マップで位置が異なります。このガイドの地図は p.9の平面図に合わせています。会場の掲示でご確認ください。"
place("avca", "AVC-A教室", "事務室棟", "2F", area="事務室棟2階", note=OFFICE_2F_NOTE)
place("hifuku", "家庭科被服室", "事務室棟", "2F", short="被服室", area="事務室棟2階", note=OFFICE_2F_NOTE)
place("gijutsu", "技術室", "事務室棟", "2F", area="事務室棟2階")
place("jimu2f", "事務室棟2階廊下", "事務室棟", "2F", short="2階廊下", area="事務室棟2階", note=OFFICE_2F_NOTE)
place("bc", "BC会議室（文化祭本部）", "事務室棟", "1F", short="文化祭本部", area="事務室棟1階", kind="hq",
      note="迷子・落とし物・その他お困りの際はこちらへ。")
place("jimu", "事務室", "事務室棟", "1F", area="事務室棟1階", note="公衆電話は事務室棟1階を入って事務室正面にあります。")
# The reception is a free-standing box outdoors, in front of the office wing at the foot of the courtyard steps
# (p.8, and the sketches on p.15 and p.25), not a room on its ground floor.
place("uketsuke", "受付", "事務室棟前", "1F", area="事務室棟前")
place("r406", "406教室", "西校舎", "1F", short="406", area="西校舎1階")
place("lawn-a", "芝生（教室棟側）", "芝生", "1F", short="芝生", area="芝生",
      note="雨天時は第1体育館内西側に移動します。")
place("lawn-b", "芝生（第一体育館側）", "芝生", "1F", short="芝生", area="芝生",
      note="雨天時は第1体育館内西側に移動します。")
place("gym1", "第1体育館（飲食エリア）", "第1体育館", "1F", short="第1体育館", area="第1体育館", kind="food")
place("gym2", "第2体育館", "第2体育館", "1F", area="第2体育館", kind="venue",
      note="土足禁止です。入口で靴袋を配布します。")
place("gym3", "第3体育館", "第3体育館", "1F", area="第3体育館", kind="venue")
place("deco-1a", "206-207階段前", "教室棟", "2F", area="教室棟2階", kind="deco")
place("deco-1b", "教員室前ガラス", "共用棟", "2F", area="共用棟2階", kind="deco")
place("deco-1c", "150番教室前", "南校舎", "1F", area="南校舎1階", kind="deco")
place("deco-1d", "図書室前ガラス", "共用棟", "1F", area="共用棟1階", kind="deco")
place("deco-1ef", "共用棟ガラス", "共用棟", "2F", area="共用棟", kind="deco")

# ---------------------------------------------------------------- projects
J = []
def proj(id, group, org, title, type_, place_, page, desc=None, **kw):
    d = {"id": id, "group": group, "org": org, "title": title, "type": type_, "place": place_, "page": page}
    if desc: d["desc"] = desc
    d.update(kw)
    J.append(d)

# the stage notes ask for no coming and going while the brass band, the chamber orchestra and the choir play: their
# sheets say it too, as a note like the one of the day tickets (the user's request)
PLAY_NOTE = "演奏中の出入りはお控えください。"

# p.24 could only be photographed blurred. The note names the photograph of the pamphlet, so that it is not taken for a
# picture shown by the project.
BLUR_NOTE = "この紹介文は、パンフレットを撮影した写真がぶれていたため、読み取れた範囲で掲載しています。"

# --- 1年生 校舎装飾
proj("c-1a", "class", "1A", "The colors of SFC", "装飾", "deco-1a", 27,
     "日本の象徴、富士山。その頂上を目指すように私達は個性を輝かせ、成長しています。SFCキャンパスと1Aからの眺望を合わせた作品です。ぜひご覧ください。")
proj("c-1b", "class", "1B", "Growing up together", "装飾", "deco-1b", 27,
     "共にそだつ、どこまでも。ケヤキの成長と仲間の絆を描きました。時間の経過につれて変わっていく景色と、SFCで過ごす6年間の姿を表しました。")
proj("c-1c", "class", "1C", "Vibe 〜活気〜", "装飾", "deco-1c", 27,
     "1Cでは全員の手形を使い、花束や絵の具を再現しました！私たちが1つにまとまって描いた個性溢れる「Canvas」をぜひご覧ください！")
proj("c-1d", "class", "1D", "Rainbow Canvas", "装飾", "deco-1d", 27,
     "世界中の人がキャンバスを彩る正面ガラス、そして私達生徒を表すカラフルな鳥がはばたく側面ガラス。みんなの個性が世界を彩る様子をぜひ見に来てください！")
proj("c-1ef", "class", "1E/F", "Canvasを彩ろう", "装飾", "deco-1ef", 27,
     "共用棟という大きくて真っ白なCanvas。そこに私たちE,F組75人は一人ひとりの個性を輝かせました。さあ、彩られたCanvasをどうぞご覧あれ！")

# --- 2年生 (教室棟グラウンド側 2階)
proj("c-2a", "class", "2A", "2A×脱出ー暴走AIとパスワードの欠片", "体験", "r207", 21,
     "近未来型美術館にて名画盗難事件発生！警備AIはこれを襲撃と誤認し、館内を封鎖した。AIによるシステムを停止し脱出せよ！")
proj("c-2b", "class", "2B", "チャレンジしよう！1年生", "体験", "r208", 21,
     "SFCの中学1年生を体験できる、特別な人生ゲームを楽しみながら、自分にピッタリな色を見つけませんか？あなたはどんな色と出会えるでしょう。")
proj("c-2c", "class", "2C", "back 2 the Color", "体験", "r209", 21,
     "ある日突然、何者かによって学校の色が盗まれてしまった。諸君、ゲームに勝って学校の色を取り戻してくれ！")
proj("c-2d", "class", "2D", "2D美術館", "体験", "r210", 21,
     "ある日、図書室の本を開くと未知の美術館へワープされた。そこは色のない作品だらけだった。色を取り戻してこの世界から脱出せよ！")
proj("c-2e", "class", "2E", "紙飛行機で旅に出よう！！", "体験", "r211", 21,
     "クラス一人ひとりが折った紙飛行機を飛ばして宇宙か世界へ旅に出ます。そこで、旅先でクイズに答えて、オリジナルスタンプをゲット！無事帰国できるのか？")
proj("c-2f", "class", "2F", "BARSt", "体験", "r212", 21,
     "君は画家の光素（ピッカソ）。だが妻の闇暗（グロー）は描画に没頭する君に怒り、絵を破り家を出てしまう。ミニゲームを攻略して絵を直し、闇暗と仲直りしよう。")

# --- 3年生 (教室棟グラウンド側 1階)
proj("c-3a", "class", "3A", "あなた、採用です。", "体験", "r107", 20,
     "真っ白なキャンバスに描かれる、あなたの物語。制作会社に入社したあなたは数々の試練を乗り越える。そこで見つけた自分だけの「人生の色」とは？")
proj("c-3b", "class", "3B", "三ッションイン canBas", "体験", "r108", 20,
     "舞台はCanvas星。いつもと違ったワクワク感満載のテストが実施されていた！点数を取らなければ、この星から追い出されてしまう。さあ君は何問解けるかな？",
     alias=["ミッションイン canBas", "ミッション"])
proj("c-3c", "class", "3C", "19th Century Color Collector", "体験", "r109", 20,
     "ここはある有名な画家のアトリエ。そんな有名な画家の絵画の色が奪われてしまいました。怪しげなコレクターとの勝負に勝ち、色を取り戻して下さい！")
proj("c-3d", "class", "3D", "3Da出", "体験", "r110", 20,
     "君たちは怪しげな図書館に閉じ込められてしまった。自分たちで「1つの作品」を作り上げ、ここから脱出しよう。3Dの運命は君たちにかかっている！")
proj("c-3e", "class", "3E", "We are 絵画救助隊", "体験", "r111", 20,
     "アートヘルパーズとなる君たちは、超厳重警備のSANI財閥から名画を取り戻せるのか！？知力と判断力が問われるスパイ潜入型アトラクションを3Eで開催！")
proj("c-3f", "class", "3F", "地球 ば・く・た・ん♡ 〜3F創世記〜", "体験", "r112", 20,
     "この教室では参加者自身が“神”となり、地球を創造していく体験をしてもらいます。4つのミニゲームを成功させ、個性豊かな地球を爆誕させる神となって下さい！")

# --- 4年生
proj("c-4a", "class", "4A", "変色事件", "体験", "lawn-a", 26,
     "ある学校で起こった変色事件。生徒の個性が奪われて灰色になった学校を、元の彩り溢れる学校に戻すため、色集めを手伝ってくれ！",
     rain="gym1", rainNote="雨天時は第1体育館内西側に移動します。")
proj("c-4b", "class", "4B", "古代生物、出走中", "体験", "lawn-b", 26,
     "広大なSFCで発見された新種生物。残されたのは古代図鑑の断片的な記録のみ…。この記録を基に、生物と競いながら正体を推理する冒険の旅へ出発しよう！",
     rain="gym1", rainNote="雨天時は第1体育館内西側に移動します。")
proj("c-4c", "class", "4C", "The Museum of 4-Canvas", "体験", "r152", 23,
     "美術館の絵画が何者かによって改変されてしまった。異変に気づいて絵に近づくと、絵を歪めた張本人が現れる。戦いに勝ち、絵を元の姿に戻すことはできるのか…。")
proj("c-4d", "class", "4D", "パイレーツ・クエスト", "体験", "r153", 23,
     "訳あって海賊船に乗り込んでしまった参加者。敵の海賊に盗まれた帆を取り返すべく、荒波の中、海賊と戦いを繰り広げる。無事船旅を終えることができるのか。")
proj("c-4e", "class", "4E", "Show南台46〜涙の最終回〜", "体験", "r154", 23,
     "アイドルに興味や憧れを持っているそこのあなた！湘南台46というグループの一員になって、アイドル生活最後のテレビ収録で楽しいゲームを体験してみましょう！")
proj("c-4f", "class", "4F", "4Flags", "体験", "r155", 23,
     "君は校旗募集を呼びかける四府高校のポスターを見た高校生。3つの試験の結果によって、校旗に使える色が決まる。様々な色を使い、自分だけの校旗を描こう。")

# --- 5年生
proj("c-5a", "class", "5A", "おばあちゃんといっしょ", "体験", "r206", 18,
     "＜急募＞70歳以上の高齢者が総人口の8割を超えた日本。政府は高齢化社会の情勢を鑑み、プログラムを考案しました。国民の皆様、奮ってご参加ください。")
proj("c-5be", "class", "5B/E", "今日、社長になりました。BEst Boss編", "体験", "r205", 18,
     "ある日、目覚めるとあなたは社長になっていた！社長として4つの試練を通して会社の好感度ポイントを集めていく。みんなから愛される会社へと成長させよう！")
proj("c-5c", "class", "5C", "気まずすぎる学校生活展", "体験", "r204", 18,
     "この企画は、SFCあるあるの気まずい瞬間を展示×すごろくで楽しみ、在校生は共感、来校者は本校の日常を知ることができる企画です！ぜひご来場ください！")
proj("c-5d", "class", "5D", "天才画家ゴォーディを探せ", "体験", "foyer150", 23,
     "今朝、本校校舎内で何者かが無断でアート作品を残していった痕跡が発覚。目撃者の証言によって、犯人を特定した。彼を捕まえるため、調査に協力して欲しい。")
proj("c-5f", "class", "5F", "MBTIクラスルーム", "体験", "r156", 23,
     "突如赴任した教師の厳正な管理によって、個性が失われてしまった5年F組。君の個性で、この真っ白に変わったクラスの色を取り戻せ！授業開始！")

# --- 6年生 (南校舎1階 劇)
proj("c-6a", "class", "6A", "閉じ込められました。", "劇", "r161", 22,
     "【重要】体育倉庫に閉じ込められた生徒達。そこで繰り広げられるのは空前絶後の狂騒なタイムループ。結末を見届ける覚悟のある方は、私たちの教室へ。")
proj("c-6b", "class", "6B", "脳内戦隊ミガクンジャー", "劇", "r162", 22,
     "素直になれない思春期のモヤモヤを吹き飛ばせ！脳内ヒーローが繰り広げる笑いとバトルのエンタメ劇。みんなでヒーロー達を応援しよう！")
proj("c-6c", "class", "6C", "恋人、見失いました 〜探せ愛しのBaby〜", "劇", "r163", 22,
     "記憶喪失の主人公の前に現れた4人の「恋人」たち。次々と突きつけられる証拠と嘘の中で、本当の自分と真実を探す青春ミステリーコメディ。")
proj("c-6d", "class", "6D", "美少年戦士 セーラー学園", "劇", "r164", 22,
     "消えゆく放課後、中止になった文化祭。悪の組織によって失われた青春を取り戻すため、男子高校生5人がセーラー戦士に変身！国数理社英のパワーで悪を討て！")
proj("c-6e", "class", "6E", "俺とプリンセス〜昼休舞踏会〜", "劇", "r165", 22,
     "ハロウィンの日に起こる新しいシンデレラ物語。歌とダンスが彩るミュージカル風劇をお楽しみください！")
proj("c-6f", "class", "6F", "線路は続くよどこまでも？", "劇", "r166", 22,
     "鉄道延伸の噂に沸く湘南台。主導権を握るため、3つの路線派閥による裏切りと謀略のドタバタ劇が幕を開ける！最後に勝つのはどの路線か？")

# --- 文連企画
proj("b-art", "bunren", "美術部", "Palette", "展示", "r101", 17,
     "美術部は教室展示と入口装飾を制作しました。作品に込めた思いや表現の一つひとつを、ぜひご覧ください。")
proj("b-news", "bunren", "SFC新聞部", "SFC新聞部の部屋", "展示＆体験", "r102", 17,
     "SFC新聞部は学校新聞「湘風」と速報紙「Light」を発行しています。今まで発行した紙面の展示や簡単な新聞づくり体験をしているのでぜひお越しください。")
proj("b-sosaku", "bunren", "創作部", "めにめにきゃんばす！", "展示", "r104", 16,
     "部員の個性あふれる作品を展示しています。イラストや小説を掲載した部誌も配布していますので、ぜひ気軽にお立ち寄りください。")
proj("b-karuta", "bunren", "歌留多部", "ちはやふる", "体験", "r105", 16,
     "歌留多部の企画では、競技かるたの模擬試合や、百人一首を用いた遊びの体験を行っています。競技かるたを知らない方でも充分楽しめます！ぜひ見に来てください！")
proj("b-sado", "bunren", "茶道部", "一期一会を感じる秋の茶会", "体験", "kokusai", 24,
     "お菓子とお抹茶を楽しみながらおもてなしの心に触れられるお茶会を開催します。お茶券を配布しているので、普段触れる機会の少ないお茶会にぜひご参加ください！",
     descNote=BLUR_NOTE + "細かい表記が実際と違う場合があります。")
proj("b-rika", "bunren", "理科部", "Step by オ Step！", "実演", "rikab", 24,
     "両日とも11時から「バイオソープ製作」、14時から「ウミホタルの発光」の演示実験を理科室Bで行います。部員の個人研究展示と共にどうぞご覧ください！",
     descNote=BLUR_NOTE + "時刻（11時・14時）を含め、実際と違う場合があります。")
proj("b-pc", "bunren", "コンピュータ部", "COMPASS", "体験", "avca", 25,
     "部員たちが制作したゲーム、音楽、3Dモデルなどの多彩な作品を体験できます。コンピュータを駆使して生み出された力作の数々を、ぜひお楽しみください！",
     note=OFFICE_2F_NOTE)
proj("b-denshi", "bunren", "電子工学研究部", "Circuit Canvas", "展示＆体験", "gijutsu", 25,
     "ロボットを主とした電子作品を展示・発表しています。部員たちの発想を筆に、電子回路を絵の具に、想像と技術が織りなすCanvasをご覧下さい。")
proj("b-cook", "bunren", "クッキング部", "はらぺこ喫茶", "模擬店（内部のみ）", "hifuku", 25,
     "事前販売の食券を持った在校生向けに焼き菓子を販売します。ひとつひとつ心を込めて作りました。ホッと一息どうぞ！なお、外部の方にはレシピを配布しています。",
     note=OFFICE_2F_NOTE)

# --- ステージ企画
def T(sat=None, sun=None):
    t = []
    if sat: t.append({"day": "sat", "start": sat[0], "end": sat[1]})
    if sun: t.append({"day": "sun", "start": sun[0], "end": sun[1]})
    return t

proj("s-jdrama", "stage", "中等部演劇部", "理解不能な名探偵", "発表", "gym2", 14,
     "中等部演劇部では、私学大会、文化祭、高等部と合同で行う三月公演の3つの公演を行っています。部員たちが作り上げる、学生ならではの舞台をぜひご覧ください！",
     times=T(("14:50", "15:40"), ("10:00", "10:50")))
proj("s-hdrama", "stage", "高等部演劇部", "Dear…", "発表", "gym2", 14,
     "研究室では1体のアンドロイドが「人間」について学んでいた。ある雨の日、それぞれの想いがぶつかり合い、人とアンドロイドの境界が揺らぎ始める。",
     times=T(("11:05", "12:05"), ("13:55", "14:55")))
proj("s-ess", "stage", "ESS部", "SING", "発表", "gym2", 14,
     "『SING』の英語劇がSFCに登場！個性豊かな部員が1から作り上げた熱気溢れるステージをお届けします！夢を叶える舞台でお待ちしております！",
     times=T(("13:00", "13:45"), ("11:55", "12:40")))
proj("s-dance", "stage", "ダンス部", "Muse", "発表", "gym3", 14,
     "本年度の公演テーマはMuseです。みなさんにインスピレーションを与えられるよう、部員一同、心を込めてパフォーマンスをお届けします。ぜひお越しください！",
     times=T(("10:00", "11:00"), ("14:55", "15:55")))
proj("s-brass", "stage", "吹奏楽部", "Autumn Concert '26", "発表", "gym3", 14,
     "吹奏楽オリジナル曲からお馴染みのポップス曲まで、吹奏楽の魅力を凝縮したステージです！私たちが奏でる、こだわりのサウンドをどうぞお聴き逃しなく！",
     times=T(("12:05", "12:55"), ("12:40", "13:30")),
     note=PLAY_NOTE)
proj("s-keion", "stage", "軽音楽部", "軽音LIVE 2026", "発表", "gym3", 14,
     "軽音楽部ライブ2026開催！個性豊かなバンドによる生演奏で文化祭を盛り上げます。日頃の練習の成果が詰まったステージをぜひご覧ください！",
     times=T(("13:45", "14:45"), ("10:50", "11:50")))
proj("s-chamber", "stage", "室内楽部", "室内秋の弦まつり2026", "発表", "r150", 15,
     "4種の弦楽器で、優雅なクラシックから誰もが知るPOPSまで、様々な曲を演奏します♬弦楽合奏の世界をぜひお楽しみください！",
     times=T(("13:30", "14:15"), ("13:30", "14:15")),
     note=PLAY_NOTE)
proj("s-chorus", "stage", "合唱部", "It's 唱 time", "発表", "r150", 15,
     "ジブリメドレーやSEKAI NO OWARIの名曲をはじめ、心に響くさまざまな楽曲をお届けします！皆さんの心のキャンバスを彩るひとときをお楽しみください！",
     times=T(("11:30", "12:30"), ("11:30", "12:30")),
     note=PLAY_NOTE)
proj("s-ouen", "stage", "應援指導委員会", "應援指導アトラクション", "発表＆体験", "r150", 15,
     "私たち應援指導委員会は、在校生や先生方、ご来校してくださった皆様に全力でエールを送ります！野球応援さながらの覇気で150番教室を溢れさせましょう！",
     times=T(("14:45", "15:15"), ("14:45", "15:15")), noTicket=True, alias=["応援指導委員会", "応援指導アトラクション", "応援団"])

# --- 教員企画
proj("t-quiz", "teacher", "英語科", "English Quiz", "体験", "r150", 15,
     "Come and show off your general knowledge as well as your English skills!",
     times=T(sat=("10:00", "11:00")), noTicket=True)
proj("t-speech", "teacher", "英語科", "English Speech Contest", "実演", "r150", 15,
     "We asked our students: “What experience, person, or dream has added the most color to your life?” Come and listen to their responses.",
     times=T(sun=("9:45", "11:00")), noTicket=True)
proj("t-kite", "teacher", "英語科", "Keio Intensive Training in English", "展示", "r102", 17,
     "Come and enjoy the world of English camps run by SFC students!")
proj("t-eroom", "teacher", "英語科", "English Room", "展示", "r201", 19,
     "本校の英語教育に関する展示をしています。Come and see how we study English at SFC!")
proj("t-shakai", "teacher", "社会科", "社会科のへや", "展示", "r202", 19,
     "本校が創立以来続けている中等部1・2年生の統計グラフポスターの他に、各学年の授業で取り組んだ作品を展示しています。生徒の力作をぜひご覧ください。")
proj("t-katei", "teacher", "家庭科", "家庭科のへや", "展示", "r202", 19,
     "家庭科の授業で作った作品や夏休みの宿題レポートなどの力作を展示した楽しい部屋です。おもしろくて、役に立つことが見つかるかも。ぜひ見に来てください。")
proj("t-math", "teacher", "数学科", "数学の部屋", "展示", "r203", 19,
     "数学に関する\n・ポスター\n・各種レポート\n・課題\nの展示をします。")
proj("t-rika", "teacher", "理科", "理科の部屋", "展示", "r203", 18,
     "理科の授業で創意工夫を凝らした生徒の成果物をご覧いただけます。ぜひお立ち寄りください！")
proj("t-joho", "teacher", "情報科", "情報科作品展示", "展示", "lobby2", 24,
     "生徒が授業の課題で作成した映像などを上映、展示します。",
     descNote=BLUR_NOTE + "細かい表記が実際と違う場合があります。")
proj("t-sho", "teacher", "国語科", "書作品展示", "展示", "jimu2f", 25,
     "書道の授業での作品を展示しています。個性豊かな作品をご覧ください。",
     note=OFFICE_2F_NOTE)

# --- 有志企画
proj("v-tosho", "volunteer", "図書委員会", "読んで試して閃いて", "展示＆体験", "r103", 16,
     "本のページをめくると、そこには色とりどりの景色が広がっています。読んだ人の心を豊かに彩る本の世界を展示だけでなく、参加型の企画でお楽しみください！")
proj("v-kanpro", "volunteer", "環境プロジェクト", "環境ひろば", "展示＆体験", "r103", 16,
     "本校唯一の有志団体で、環境のために多様な活動を行っています。射的や模擬裁判などのワークショップを通じて、「明日から使える環境豆知識」をご紹介します。")
proj("v-seitokai", "volunteer", "生徒会", "生徒会相談室", "展示＆相談", "lobby2", 24,
     "SFC中高の学校生活についての疑問や質問に生徒会役員がお答えします！学校生活が一目でわかる紹介ポスターや制服展示も。ぜひお気軽に足をお運びください。")
proj("v-tairen", "volunteer", "体連委員会", "体連部活紹介！", "展示", "lobby2", 24,
     "文化祭では普段あまり見ることのできない体連の部活動を、紹介動画を通して楽しくお届けします。各部の魅力や熱い姿を気軽に楽しんでもらえる企画です！")
proj("v-dosokai", "volunteer", "同窓会", "同窓会の部屋", "展示＆その他", "r406", 26,
     "本校同窓会の部屋です。同窓会長・副会長が常駐し、卒業生紹介展示などもあります。卒業生はもちろん、保護者や入学をご検討なさっている方もお越し下さい。")

# --- 飲食販売 (第1体育館)
FOOD_HOURS = [
    {"day": "sat", "start": "11:00", "end": "15:30", "lo": "15:00"},
    {"day": "sun", "start": "11:00", "end": "15:30", "lo": "15:00"},
]
proj("f-coop", "food", "生協", "生協", "飲食", "gym1", 28, "おにぎり・菓子パン・お弁当・ホット飲料 他", hours=FOOD_HOURS)
proj("f-subway", "food", "SUBWAY", "SUBWAY", "飲食", "gym1", 28, "サンドイッチ・デザート 他", hours=FOOD_HOURS,
     note="SUBWAYは大学構内でも営業しております。")
proj("f-tablier", "food", "タブリエ", "タブリエ", "飲食", "gym1", 28, "パスタ", hours=FOOD_HOURS)

# ---------------------------------------------------------------- stage venues / tickets
venues = [
    {"place": "gym2", "name": "第2体育館", "ticket": "第1体育館前", "note": "土足禁止です。入口で靴袋を配布します。"},
    {"place": "gym3", "name": "第3体育館", "ticket": "第3体育館前"},
    {"place": "r150", "name": "150番教室", "ticket": "150番教室前"},
]

# the stage notes as printed; {…} marks the words set in bold (the user's choice; app.js rich)
stage_notes = [
    "{開演15分前}に開場いたしますが、5分前の時点での団体保護者席を除く空席は、{自由席}としてご案内いたします。チケットをお持ちの方は{5分前まで}にご入場ください。",
    "途中入退場は原則可能ですが、{吹奏楽部/室内楽部/合唱部}での{演奏中の出入りはお控えください}。",
    "公演は{完全入れ替え制}となります。終演後は次の公演の準備を行いますので、{速やかな退場}にご協力ください。",
    "{写真および動画の撮影}は公演団体の保護者の方以外は{ご遠慮ください}。",
    "第2体育館公演は{土足禁止}となっております。入口で靴袋を配布いたしますので、{お履き物を脱いで}ご入場ください。",
]

admission = [
    {"title": "事前抽選チケット（指定席）",
     "text": "生徒及び保護者の方で事前に配布したチケットをお持ちの方は、チケットをご持参の上、会場にお越しください。チケットの再発行はできません。紛失・お忘れの場合は、当日券または自由席をご利用ください。"},
    {"title": "当日券（指定席）",
     "text": "全ての来場者の方を対象に、校内3カ所の当日券配布ブースにて当日券を配布します。第1体育館前では第2体育館公演、第3体育館前では第3体育館公演、150番教室前では150番教室公演のチケットを配布いたします。開演15分前に配布は終了いたします。"},
    {"title": "自由席入場",
     "text": "開演5分前より全ての空席を自由席としてご案内いたしますので、チケットをお持ちでない方もご入場いただけます。"},
]

timetable_notes = {
    "sat": "English Quiz・應援指導委員会のチケット配布はございません。",
    "sun": "English Speech Contest・應援指導委員会のチケット配布はございません。",
}

food = {
    "place": "gym1",
    "hoursNote": "第1体育館内の全ての飲食販売で共通です。",
    "hours": FOOD_HOURS,
    "seats": ["座席（288席）※晴天時", "座席（210席）※雨天時"],   # the festival's correction of the printed note (the user)
    "notes": [
        "入場の際は、第1体育館中央にある飲食出入口にお並びください。出口は、飲食出入口・芝生側出口・第2体育館側出口の3箇所となっております。一方通行へのご協力をお願いいたします。",
        "ゴミ箱は2箇所、出口近くにございます。分別へのご協力をお願いいたします。",
        "その他何かございましたら、胸章または腕章を付けている文化祭実行委員までお尋ねください。",
    ],
}

campus_shops = [
    {"area": "厚生棟1階", "name": "タブリエ", "status": "休業"},
    {"area": "厚生棟1階", "name": "レディーバード", "what": "カフェ・パスタ", "hours": "11:30〜14:30",
     "note": "14日（土）ラストオーダー14:00、15日（日）休業"},
    {"area": "厚生棟1階", "name": "生協購買部", "what": "慶應グッズ・制服", "hours": "11:00〜16:00",
     "note": "慶應湘南藤沢中高等部オリジナルマーク入りペン販売いたします！"},
    {"area": "厚生棟地下1階", "name": "生協食堂", "status": "休業"},
    {"area": "厚生棟地下1階", "name": "ローソン", "hours": "10:00〜16:00"},
    {"area": "大学構内", "name": "SUBWAY", "what": "サンドイッチ、ポテト等", "hours": "10:00〜15:30"},
]

information = [
    {"ja": "学校内でのカメラ、ビデオ、携帯電話などによる撮影は、許可された方以外は禁止としています。ご理解ください。",
     "en": "Please do not take photos or videos on the school grounds unless authorized.", "tag": "撮影"},
    {"ja": "迷子、落とし物、その他お困りの際は、事務室棟1階BC会議室にある文化祭本部か、お近くの腕章をつけた文化祭実行委員、または教員にお尋ねください。",
     "en": "Please go to the School Festival Headquarters (Room BC) to recover lost items or for any other assistance that you may require.",
     "tag": "迷子・落とし物", "place": "bc"},
    {"ja": "ケガをされた方は、腕章をつけた文化祭実行委員や教員までお申しつけください。",
     "en": "In case of injury, please seek assistance from a staff member. Staff members will be wearing Keio armbands.", "tag": "ケガ"},
    {"ja": "中高等部敷地内での喫煙はご遠慮ください。",
     "en": "Please refrain from smoking on the junior and senior high school grounds.", "tag": "禁煙"},
    {"ja": "バリアフリートイレは、共用棟2階教員室横、南校舎地下1階と1階の計3か所にございます。また、お身体の不自由な方は共用棟階段手前エレベーター、及び南校舎のエレベーターをご利用ください。",
     "en": "Restrooms with wheelchair access are available on the second floor of the Main Building and on the first floor of the South Building. The Main Building has an elevator.",
     "tag": "バリアフリー", "facility": "wc_acc"},
    {"ja": "公衆電話は、事務室棟1階を入って事務室正面にございます。",
     "en": "There is a public phone in front of the Main Office.", "tag": "公衆電話", "place": "jimu"},
    {"ja": "乳児のケアのためベビールームのご利用が必要な方は、お近くの腕章をつけた文化祭実行委員にお声がけください。",
     "en": "Mothers or fathers with babies who would like to use a private space may ask a festival committee member wearing an armband.",
     "tag": "ベビールーム"},
]
information_closing_en = "We hope you have a good time at our school festival."

# Notes on what the guide holds, shown as a list in the last panel of ご案内. The visitor knows the pamphlet and, from the
# sentence above the list, that the guide was made from photographs of it; nothing else about how it was made is named.
missing = [
    "p.24（共用棟）は撮影した写真がぶれていたため、茶道部・理科部・情報科の紹介文は読み取れた範囲で掲載しています。時刻や細かい表記が実際と違う場合があります。",
    "御挨拶（p.4〜5）は収録していません。",
    "パンフレット p.30以降（生徒へのアンケート・ポスター応募作品集、バス時刻表、SNS・来場者アンケートQRコード）は収録していません。",
    "文化祭全体の開場・閉場時刻は、収録したページに記載がないため掲載していません。",
]

# ---------------------------------------------------------------- ご案内 (the wording of the info page)
# The ご案内 page tells the notes, the food area, the shops, the barrier-free places and the ways of admission in a
# wording written anew for reading on a phone: short sentences, the important thing first, one word for one thing
# (か所, ラストオーダー, 〜ページ, 載せていません). No fact differs from the transcribed texts above (information, food,
# campus_shops, admission, missing); those stay as printed, because the stage tab, the map's sheets and the English
# version read them. Whoever corrects a fact corrects it in both places.
# In a sentence, {…} marks the words the page sets in bold: few, so that they stand out (under a bold headline at
# most one thing the headline does not say). In a headline (say), | stands between two phrases: the line may break
# there and nowhere else inside the words, in every browser. kind: ban (禁止), must (注意), ask (お願い); a line without
# a kind is plain information. sign names a pictogram of the page, place a place of the building map, part a section.
# Left as printed and read from the data above: the theme's texts, the sellers' and shops' names and goods, hours,
# the three titles of admission.
info_page = {
    "index": {
        "label": "目次",                     # the list of sections under the title (its name for a screen reader)
        "jump": "ご案内の項目へ移動",          # the same list as a strip that stays at the top while one reads
        "top": "ページの先頭へ",
        # one short name per section, in the index and in the strip
        "names": {"notes": "注意事項", "food": "飲食販売", "shops": "店舗", "access": "バリアフリー",
                  "tickets": "入場とチケット", "theme": "テーマ", "about": "このガイドについて"},
    },
    "kinds": {"ban": "禁止", "must": "注意", "ask": "お願い"},
    "notes": {
        # information[0] and [3]: the two rules that bind everyone
        "rules": [
            {"kind": "ban", "sign": "camera", "say": "学校内での|{撮影は禁止}です",
             "more": "{許可された方}を除き、写真、動画撮影は禁止されています。ご理解ください。"},
            {"kind": "ban", "sign": "smoke", "say": "中高等部の|敷地内では、|喫煙できません"},
        ],
        # information[1], [2], [6], [5], and a pointer to the section that tells [4]
        "helpTitle": "こんなときは",
        "help": [
            {"sign": "help", "say": "迷子・落とし物・|その他|お困りの際",
             "more": "文化祭本部（{事務室棟1階}のBC会議室）か、近くの腕章をつけた文化祭実行委員、または教員にお尋ねください。",
             "place": "bc", "link": "文化祭本部を地図で見る"},
            {"sign": "aid", "say": "お怪我をしたとき",
             "more": "お怪我がありましたら、{腕章}をつけた文化祭実行委員または教員にお伝えください。"},
            {"sign": "baby", "say": "ベビールームの|ご利用",
             "more": "赤ちゃんのお世話でベビールームをご利用の方は、お近くの{腕章}をつけた文化祭実行委員にお声がけください。"},
            {"sign": "phone", "say": "公衆電話",
             "more": "公衆電話は事務室棟1階、{事務室正面}にあります。",
             "place": "jimu", "link": "事務室を地図で見る"},
            {"sign": "acc", "say": "バリアフリートイレと|エレベーター",
             "more": "詳しくは「バリアフリー」ページをご確認ください。",
             "part": "access", "link": "「バリアフリー」へ進む"},
        ],
    },
    "food": {
        "hoursTitle": "営業時間",
        "bothDays": "",                       # after the two dates, when both days have the same hours (none: the user's choice)
        "timeLabel": "営業時間の流れ",          # the line of time's name for a screen reader
        "open": "開始", "lo": "ラストオーダー", "close": "終了",
        "hoursNote": "",
        "sellersTitle": "出店店舗", "colShop": "お店", "colWhat": "販売するもの",
        "sellerNotes": {"f-subway": "SUBWAYは、大学構内でも営業しています。"},
        "seatsTitle": "座席",
        "seats": ["{288}席（晴天時）", "{210}席（雨天時）"],
        # food["notes"] as the way through the food area: in, through, out, the bins; then whom to ask
        "notesTitle": "飲食の注意事項",
        "route": [
            {"sign": "in", "label": "ご入場時", "say": "第1体育館の{中央にある飲食出入口}にお並びください。"},
            {"sign": "oneway", "kind": "ask", "say": "{一方通行}へのご協力をお願いします。"},
            {"sign": "out", "label": "ご退場時", "say": "お出口は{3か所}です。",
             "list": ["飲食出入口", "芝生側出口", "第2体育館側出口"]},
            {"sign": "bin", "label": "ゴミ箱", "say": "お出口の近くに、{2か所}あります。",
             "ask": "ゴミの{分別}へのご協力をお願いします。"},
        ],
        "other": "御用がありましたら、遠慮なくお近くの{胸章}または{腕章}をつけた文化祭実行委員にお尋ねください。",
        "map": "飲食エリアを地図で見る",
    },
    "shops": {
        "lead": "",                      # no lead line (the user's choice)
        # a shop's note in the page's wording, by the shop's name; the other notes are shown as printed
        "notes": {"レディーバード": "11/14（土）のラストオーダーは14:00です。11/15（日）は{休業}です。"},
        "map": "キャンパスマップを開く",
    },
    # information[4]
    "access": {
        "lead": "バリアフリートイレが{3か所}と、エレベーターがあります。",
        "wc": {"title": "バリアフリートイレ", "count": "計{3}か所",
               "where": [["共用棟", "2階　教員室の横"], ["南校舎", "地下1階"], ["南校舎", "1階"]],
               "link": "バリアフリートイレを地図で見る"},
        "ev": {"title": "エレベーター", "say": "",
               "where": [["共用棟", ""], ["南校舎", ""]],
               "link": "エレベーターを地図で見る"},
    },
    # admission, in its order; the titles are admission[i]["title"]
    "tickets": {
        "lead": "入場の方法は{3つ}あります。",
        "ways": [
            {"when": "事前予約",
             "say": "生徒と保護者の方で、事前に配布したチケットをお持ちの方は、チケットを持って会場にお越しください。",
             "must": "チケットの{再発行はできません}。紛失された際、お忘れになった際は、当日券または自由席をご利用ください。"},
            {"when": "開演15分前まで",
             "say": "すべての来場者の方に、当日券を校内3か所の{当日券配布ブース}で配布しています。",
             "booths": True, "must": "当日券配布は、{開演15分前}に終了します。"},
            {"when": "開演5分前",
             "say": "{開演5分前}から、すべての空席を自由席としてご案内します。チケットをお持ちでない方もご入場が可能です。"},
        ],
        "colBooth": "配布する場所", "colShows": "配布するチケット",
        # where which show's tickets are handed out: the venues' booths
        "booths": [[v["ticket"], v["name"] + "の公演"] for v in venues],
        "boothsMap": "当日券配布ブースを地図で見る",
        # to the stage tab: its timetable (a button), and its notes further down that tab (a link in the text)
        "stage": "タイムテーブルを見る",
        "stageNotes": "ステージ企画注意事項を見る",
    },
    "about": {
        "first": ["このガイドは、慶應義塾湘南藤沢中等部・高等部 第35回文化祭「Canvas」の公式ガイドです。"],
        "rows": [
            ["資料", meta["school"] + " " + meta["title"] + "「" + meta["theme"] + "」の配布パンフレットです。パンフレットから必要な情報のみを抜粋しています。"],
            ["内容について", "配布されたパンフレットに掲載されている企画情報と同様のものを使用しています。企画ごとにパンフレットの掲載ページを併記しています。ご活用ください。"],
            ["マップについて", "マップはパンフレットと同様のものを使用していますが、一部寸法などが異なる場合があります。ご了承ください。"],
        ],
    },
}

data = {
    "meta": meta, "theme": theme, "groups": groups, "places": P, "projects": J,
    "venues": venues, "stageNotes": stage_notes, "admission": admission,
    "timetableNotes": timetable_notes, "food": food, "campusShops": campus_shops,
    "information": information, "informationClosingEn": information_closing_en,
    "missing": missing, "info": info_page,
}

# sanity checks
ids = [p["id"] for p in P]
assert len(ids) == len(set(ids)), "duplicate place ids"
jids = [j["id"] for j in J]
assert len(jids) == len(set(jids)), "duplicate project ids"
for j in J:
    assert j["place"] in ids, j
    if "rain" in j: assert j["rain"] in ids
for v in venues: assert v["place"] in ids
for h in info_page["notes"]["help"]:
    if "place" in h: assert h["place"] in ids, h
assert len(info_page["tickets"]["ways"]) == len(admission)
for k in info_page["food"]["sellerNotes"]: assert k in jids, k
for k in info_page["shops"]["notes"]: assert k in [c["name"] for c in campus_shops], k

# The header names the place to edit: this file is written out again at every run, a change made in it by hand is lost.
js = "/* 第35回文化祭ガイド: 掲載データ。パンフレットから転記。build/make_data.py が書き出すファイル。直すときは build/make_data.py を編集して実行する。 */\nwindow.FESTIVAL = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n"
open(OUT, "w", encoding="utf-8").write(js)
print("places", len(P), "projects", len(J), "bytes", len(js.encode()))
