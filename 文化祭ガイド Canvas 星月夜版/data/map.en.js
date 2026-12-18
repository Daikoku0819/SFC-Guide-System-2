/* English for the map (data/map.js), made from map_en.json by write_map_en_js.py. Do not edit by hand (in the guide's
   folder the source and the scripts are in build/i18n/; README.md says how to rebuild this file).
   window.MAP_EN = { <Japanese string exactly as in map.js>: { en, short, short_lines? } }
   Keys: every label of map.js (fields n, t and lb of the features of all floors and of the campus map; 142 strings)
         and every d text (the sentences in the sheets of the ticket pins and campus pins; 6 strings).
     en          the name in sheets, lists, titles and accessible names; for a d text: the English sentence(s)
     short       the form drawn on the plan (equal to en where en is short already; for a d text the same as en)
     short_lines only for labels that name several things on one line (2): draw these lines, one per line,
                 instead of short; never turn spaces into a joiner such as the Japanese middle dot.
   Look up a string with MAP_EN[ja]; if there is no entry (map.js changed after the translation), show the Japanese.
   Keep tests on the Japanese text in the code (for example facilityTag() looks for 女子 in the Japanese label). */
window.MAP_EN = {
 "152": {
  "en": "Room 152",
  "short": "152"
 },
 "153": {
  "en": "Room 153",
  "short": "153"
 },
 "154": {
  "en": "Room 154",
  "short": "154"
 },
 "155": {
  "en": "Room 155",
  "short": "155"
 },
 "156": {
  "en": "Room 156",
  "short": "156"
 },
 "4C": {
  "en": "Class 4C",
  "short": "4C"
 },
 "4D": {
  "en": "Class 4D",
  "short": "4D"
 },
 "4E": {
  "en": "Class 4E",
  "short": "4E"
 },
 "4F": {
  "en": "Class 4F",
  "short": "4F"
 },
 "5F": {
  "en": "Class 5F",
  "short": "5F"
 },
 "EV": {
  "en": "Elevator",
  "short": "EV"
 },
 "WC": {
  "en": "Restroom",
  "short": "WC"
 },
 "南校舎": {
  "en": "South Building",
  "short": "South Bldg"
 },
 "101": {
  "en": "Room 101",
  "short": "101"
 },
 "102": {
  "en": "Room 102",
  "short": "102"
 },
 "103": {
  "en": "Room 103",
  "short": "103"
 },
 "104": {
  "en": "Room 104",
  "short": "104"
 },
 "105": {
  "en": "Room 105",
  "short": "105"
 },
 "107": {
  "en": "Room 107",
  "short": "107"
 },
 "108": {
  "en": "Room 108",
  "short": "108"
 },
 "109": {
  "en": "Room 109",
  "short": "109"
 },
 "110": {
  "en": "Room 110",
  "short": "110"
 },
 "111": {
  "en": "Room 111",
  "short": "111"
 },
 "112": {
  "en": "Room 112",
  "short": "112"
 },
 "150番教室": {
  "en": "Room 150",
  "short": "Room 150"
 },
 "161": {
  "en": "Room 161",
  "short": "161"
 },
 "162": {
  "en": "Room 162",
  "short": "162"
 },
 "163": {
  "en": "Room 163",
  "short": "163"
 },
 "164": {
  "en": "Room 164",
  "short": "164"
 },
 "165": {
  "en": "Room 165",
  "short": "165"
 },
 "166": {
  "en": "Room 166",
  "short": "166"
 },
 "1C": {
  "en": "Class 1C",
  "short": "1C"
 },
 "1D": {
  "en": "Class 1D",
  "short": "1D"
 },
 "210席": {
  "en": "210 seats",
  "short": "210 seats"
 },
 "3A": {
  "en": "Class 3A",
  "short": "3A"
 },
 "3B": {
  "en": "Class 3B",
  "short": "3B"
 },
 "3C": {
  "en": "Class 3C",
  "short": "3C"
 },
 "3D": {
  "en": "Class 3D",
  "short": "3D"
 },
 "3E": {
  "en": "Class 3E",
  "short": "3E"
 },
 "3F": {
  "en": "Class 3F",
  "short": "3F"
 },
 "406": {
  "en": "Room 406",
  "short": "406"
 },
 "4A": {
  "en": "Class 4A",
  "short": "4A"
 },
 "4B": {
  "en": "Class 4B",
  "short": "4B"
 },
 "5D": {
  "en": "Class 5D",
  "short": "5D"
 },
 "6A": {
  "en": "Class 6A",
  "short": "6A"
 },
 "6B": {
  "en": "Class 6B",
  "short": "6B"
 },
 "6C": {
  "en": "Class 6C",
  "short": "6C"
 },
 "6D": {
  "en": "Class 6D",
  "short": "6D"
 },
 "6E": {
  "en": "Class 6E",
  "short": "6E"
 },
 "6F": {
  "en": "Class 6F",
  "short": "6F"
 },
 "BC会議室": {
  "en": "Room BC",
  "short": "Room BC"
 },
 "KITE": {
  "en": "KITE",
  "short": "KITE"
 },
 "SUBWAY": {
  "en": "SUBWAY",
  "short": "SUBWAY"
 },
 "ゴミ箱": {
  "en": "Trash cans",
  "short": "Trash"
 },
 "ステージ公演": {
  "en": "Stage performances",
  "short": "Stage shows"
 },
 "ステージ公演 英語科": {
  "en": "Stage performances, English Department",
  "short": "Stage, English",
  "short_lines": [
   "Stage shows",
   "English Dept."
  ]
 },
 "タブリエ": {
  "en": "Tablier",
  "short": "Tablier"
 },
 "プール": {
  "en": "Pool",
  "short": "Pool"
 },
 "中庭": {
  "en": "Courtyard",
  "short": "Courtyard"
 },
 "事務室": {
  "en": "Main Office",
  "short": "Main Office"
 },
 "事務室棟": {
  "en": "Office Building",
  "short": "Office Bldg"
 },
 "保健室": {
  "en": "Nurse's Office",
  "short": "Nurse"
 },
 "共用棟": {
  "en": "Main Building",
  "short": "Main Bldg"
 },
 "創作部": {
  "en": "Creative Club",
  "short": "Creative Club"
 },
 "受付": {
  "en": "Reception",
  "short": "Reception"
 },
 "同窓会": {
  "en": "Alumni Association",
  "short": "Alumni Assn."
 },
 "図書委員会": {
  "en": "Library Committee",
  "short": "Library Cmte."
 },
 "図書室": {
  "en": "Library",
  "short": "Library"
 },
 "国際交流室": {
  "en": "International Exchange Room",
  "short": "Intl. Exchange"
 },
 "女子WC": {
  "en": "Women's restroom",
  "short": "Women"
 },
 "座席": {
  "en": "Seating",
  "short": "Seating"
 },
 "当日券配布ブース（150番教室前）": {
  "en": "Same-day ticket booth (in front of Room 150)",
  "short": "Ticket booth (outside Room 150)"
 },
 "当日券配布ブース（第1体育館前）": {
  "en": "Same-day ticket booth (in front of Gym 1)",
  "short": "Ticket booth (outside Gym 1)"
 },
 "当日券配布ブース（第3体育館前）": {
  "en": "Same-day ticket booth (in front of Gym 3)",
  "short": "Ticket booth (outside Gym 3)"
 },
 "教室棟（グラウンド側）": {
  "en": "Classroom Building (Field Side)",
  "short": "Classrooms (Field)"
 },
 "教室棟（プール側）": {
  "en": "Classroom Building (Pool Side)",
  "short": "Classrooms (Pool)"
 },
 "文化祭本部": {
  "en": "School Festival Headquarters",
  "short": "Festival HQ"
 },
 "新聞部": {
  "en": "Newspaper Club",
  "short": "Newspaper Club"
 },
 "歌留多部": {
  "en": "Karuta Club",
  "short": "Karuta Club"
 },
 "環プロ": {
  "en": "Environment Project",
  "short": "Env. Project"
 },
 "生協": {
  "en": "Co-op",
  "short": "Co-op"
 },
 "第1体育館": {
  "en": "Gym 1",
  "short": "Gym 1"
 },
 "第2体育館": {
  "en": "Gym 2",
  "short": "Gym 2"
 },
 "第2体育館側出口": {
  "en": "Gym 2-side exit",
  "short": "Exit (Gym 2)"
 },
 "第3体育館": {
  "en": "Gym 3",
  "short": "Gym 3"
 },
 "美術部": {
  "en": "Art Club",
  "short": "Art Club"
 },
 "芝生": {
  "en": "Lawn",
  "short": "Lawn"
 },
 "芝生側出口": {
  "en": "Lawn-side exit",
  "short": "Exit (Lawn)"
 },
 "茶道部": {
  "en": "Tea Ceremony Club",
  "short": "Tea Ceremony"
 },
 "西校舎": {
  "en": "West Building",
  "short": "West Bldg"
 },
 "飲食エリア": {
  "en": "Food Area",
  "short": "Food Area"
 },
 "飲食出入口": {
  "en": "Food Area entrance/exit",
  "short": "Entry/Exit"
 },
 "1A": {
  "en": "Class 1A",
  "short": "1A"
 },
 "1B": {
  "en": "Class 1B",
  "short": "1B"
 },
 "1EF": {
  "en": "Classes 1E/F",
  "short": "1EF"
 },
 "201": {
  "en": "Room 201",
  "short": "201"
 },
 "202": {
  "en": "Room 202",
  "short": "202"
 },
 "203": {
  "en": "Room 203",
  "short": "203"
 },
 "204": {
  "en": "Room 204",
  "short": "204"
 },
 "205": {
  "en": "Room 205",
  "short": "205"
 },
 "206": {
  "en": "Room 206",
  "short": "206"
 },
 "207": {
  "en": "Room 207",
  "short": "207"
 },
 "208": {
  "en": "Room 208",
  "short": "208"
 },
 "209": {
  "en": "Room 209",
  "short": "209"
 },
 "210": {
  "en": "Room 210",
  "short": "210"
 },
 "211": {
  "en": "Room 211",
  "short": "211"
 },
 "212": {
  "en": "Room 212",
  "short": "212"
 },
 "2A": {
  "en": "Class 2A",
  "short": "2A"
 },
 "2B": {
  "en": "Class 2B",
  "short": "2B"
 },
 "2C": {
  "en": "Class 2C",
  "short": "2C"
 },
 "2D": {
  "en": "Class 2D",
  "short": "2D"
 },
 "2E": {
  "en": "Class 2E",
  "short": "2E"
 },
 "2F": {
  "en": "Class 2F",
  "short": "2F"
 },
 "5A": {
  "en": "Class 5A",
  "short": "5A"
 },
 "5BE": {
  "en": "Classes 5B/E",
  "short": "5BE"
 },
 "5C": {
  "en": "Class 5C",
  "short": "5C"
 },
 "AVC-A": {
  "en": "Room AVC-A",
  "short": "AVC-A"
 },
 "クッキング部": {
  "en": "Cooking Club",
  "short": "Cooking Club"
 },
 "コンピューター部": {
  "en": "Computer Club",
  "short": "Computer Club"
 },
 "家庭科": {
  "en": "Home Economics Department",
  "short": "Home Ec"
 },
 "情報科": {
  "en": "Information Studies Department",
  "short": "Info Studies"
 },
 "技術室": {
  "en": "Technology Room",
  "short": "Tech Room"
 },
 "教員室": {
  "en": "Teachers' Room",
  "short": "Teachers' Room"
 },
 "数学科": {
  "en": "Math Department",
  "short": "Math"
 },
 "書道展示": {
  "en": "Calligraphy Exhibit",
  "short": "Calligraphy"
 },
 "理科": {
  "en": "Science Department",
  "short": "Science"
 },
 "生徒会・体連": {
  "en": "Student Council, Athletic Clubs Committee",
  "short": "Student Council / Athletic Clubs",
  "short_lines": [
   "Student Council",
   "Athletic Clubs"
  ]
 },
 "社会科": {
  "en": "Social Studies Department",
  "short": "Social Studies"
 },
 "英語科": {
  "en": "English Department",
  "short": "English"
 },
 "被服室": {
  "en": "Sewing Room",
  "short": "Sewing Room"
 },
 "電子工学研究部": {
  "en": "Electronics & Robotics Club",
  "short": "Electronics"
 },
 "理科室B": {
  "en": "Science Lab B",
  "short": "Science Lab B"
 },
 "理科部": {
  "en": "Science Club",
  "short": "Science Club"
 },
 "バス停": {
  "en": "Bus stop",
  "short": "Bus stop"
 },
 "バス停（慶應大学本館前）": {
  "en": "Bus stop (Keio Daigaku Honkanmae)",
  "short": "Bus stop (Keio Daigaku Honkanmae)"
 },
 "厚生棟": {
  "en": "Sigma Building",
  "short": "Sigma Bldg"
 },
 "湘南藤沢中・高等部": {
  "en": "Keio Shonan Fujisawa Junior & Senior High School",
  "short": "SFC Jr/Sr High"
 },
 "第1体育館（飲食エリア）": {
  "en": "Gym 1 (Food Area)",
  "short": "Gym 1 (Food Area)"
 },
 "座席 288席": {
  "en": "Seating, 288 seats",
  "short": "288 seats"
 },
 "（右側を含む）": {
  "en": "(including the right-hand block)",
  "short": "(incl. right)"
 },
 "クラス企画用": {
  "en": "For the class projects",
  "short": "Class projects"
 },
 "出入口": {
  "en": "Entrance/exit",
  "short": "Entry/Exit"
 },
 "150番教室公演の当日券を配布します。開演15分前に配布は終了します。": {
  "en": "This booth hands out same-day tickets for the Room 150 performances. Tickets are handed out until 15 minutes before showtime.",
  "short": "This booth hands out same-day tickets for the Room 150 performances. Tickets are handed out until 15 minutes before showtime."
 },
 "位置はパンフレット p.15の略図から読み取った目安です。": {
  "en": "The location is approximate, based on the sketch map on pamphlet p. 15.",
  "short": "The location is approximate, based on the sketch map on pamphlet p. 15."
 },
 "第2体育館公演の当日券を配布します。開演15分前に配布は終了します。": {
  "en": "This booth hands out same-day tickets for the Gym 2 performances. Tickets are handed out until 15 minutes before showtime.",
  "short": "This booth hands out same-day tickets for the Gym 2 performances. Tickets are handed out until 15 minutes before showtime."
 },
 "第3体育館公演の当日券を配布します。開演15分前に配布は終了します。": {
  "en": "This booth hands out same-day tickets for the Gym 3 performances. Tickets are handed out until 15 minutes before showtime.",
  "short": "This booth hands out same-day tickets for the Gym 3 performances. Tickets are handed out until 15 minutes before showtime."
 },
 "文化祭の会場、湘南藤沢中・高等部の校内にあります。": {
  "en": "It is on the grounds of Keio Shonan Fujisawa Junior & Senior High School, the school festival venue.",
  "short": "It is on the grounds of Keio Shonan Fujisawa Junior & Senior High School, the school festival venue."
 },
 "バス時刻表はパンフレット p.32以降にありますが、このガイドには収録していません。": {
  "en": "The bus timetable is in the pamphlet from p. 32 onward, but it is not included in this guide.",
  "short": "The bus timetable is in the pamphlet from p. 32 onward, but it is not included in this guide."
 }
};
