/* English overlay of the festival guide data. Written by apply_en.py from festival_en.json; do not edit by hand
   (change festival_en.json and run: python3 apply_en.py [festival.js] [festival_en.json] [out.js]).

   window.FESTIVAL_EN holds ONLY the English texts, at the same place as the Japanese in window.FESTIVAL:
     - objects of groups, places and projects are keyed by their id:
         FESTIVAL_EN.places[id].name   = English of the place's name   (also short, bldg, area, note)
         FESTIVAL_EN.projects[id].desc = English of the project's desc  (also title, org, type, descNote, note, rainNote)
         FESTIVAL_EN.groups[id].name
     - every other array is kept by index, every object by its keys:
         FESTIVAL_EN.venues[i].ticket, .stageNotes[i], .admission[i].title, .timetableNotes.sat, .food.seats[i],
         .campusShops[i].hours, .theme.body[i], .meta.days[i].dow, .missing[i], .informationClosingEn ...
     - information[i].ja holds the English of the item: the pamphlet's own English, the same text as
       FESTIVAL.information[i].en (unchanged); information[i].tag is the English of the tag.
     - projects[id].alias is a list of English search words (not a translation item by item).
     - English-only fields (festival.js has no such field; optional, fall back to the ordinary field):
         FESTIVAL_EN.projects[id].orgShort   = the short form of the org for tight places (map room labels,
                                               timetable cells): '6A' for org 'Class 6A', 'ESS', 'Wind Orch.' ...
         FESTIVAL_EN.information[i].supplement = what the pamphlet's English of item i leaves out, translated from
                                               the Japanese: show it under information[i].ja in English.
   A text that is missing here (no English yet, or the Japanese changed after translation) should be shown in
   Japanese: look up FESTIVAL_EN first and fall back to FESTIVAL.
   Not here (the same in both languages): ids, codes, floor codes, times, dates, page numbers, flags.
   Source data: data/festival.js; translations: festival_en.json (762 entries). In the guide's folder both and the scripts are in
   build/i18n/ (README.md says how to rebuild this file). */
window.FESTIVAL_EN = {
 "meta": {
  "school": "Keio Shonan Fujisawa Junior & Senior High School",
  "title": "35th School Festival",
  "theme": "Canvas",
  "days": [
   {
    "dow": "Sat"
   },
   {
    "dow": "Sun"
   }
  ],
  "source": "Made from photos of the pamphlet handed out at the festival"
 },
 "theme": {
  "lead": "A place where we freely create works all our own, like layering paint on a blank canvas.",
  "body": [
   "The individuality of the many different students who gather at our school becomes \"color\" that overlaps in complex layers on the canvas of this school festival. Hoping to create a one-of-a-kind, truly great work that expresses the individuality of each and every person, we chose \"Canvas\" as this year's theme.",
   "Please enjoy the vivid, colorful canvas that the students weave together!"
  ],
  "posterTitle": "Comment from the poster artist",
  "poster": "The paint and all kinds of things spilling out of the canvas stand for the freedom and the possibilities of the challenges we take on, and for our individuality. The girl in the center was drawn as a symbol of us students, and she is shown diving happily and boldly into possibility. The vivid colors of the paint and the objects bursting out of the canvas show the energy and buzz of the school festival. It would be wonderful if visitors could feel the excitement of the festival from the cover, too."
 },
 "groups": {
  "class": {
   "name": "Class Projects"
  },
  "bunren": {
   "name": "Cultural Club Projects"
  },
  "stage": {
   "name": "Stage Performances"
  },
  "teacher": {
   "name": "Teacher Projects"
  },
  "volunteer": {
   "name": "Volunteer Projects"
  },
  "food": {
   "name": "Food and Drink"
  }
 },
 "places": {
  "r161": {
   "name": "Room 161",
   "bldg": "South Building",
   "short": "161",
   "area": "South Building, 1st floor"
  },
  "r162": {
   "name": "Room 162",
   "bldg": "South Building",
   "short": "162",
   "area": "South Building, 1st floor"
  },
  "r163": {
   "name": "Room 163",
   "bldg": "South Building",
   "short": "163",
   "area": "South Building, 1st floor"
  },
  "r164": {
   "name": "Room 164",
   "bldg": "South Building",
   "short": "164",
   "area": "South Building, 1st floor"
  },
  "r165": {
   "name": "Room 165",
   "bldg": "South Building",
   "short": "165",
   "area": "South Building, 1st floor"
  },
  "r166": {
   "name": "Room 166",
   "bldg": "South Building",
   "short": "166",
   "area": "South Building, 1st floor"
  },
  "r152": {
   "name": "Room 152",
   "bldg": "South Building",
   "short": "152",
   "area": "South Building, B1F"
  },
  "r153": {
   "name": "Room 153",
   "bldg": "South Building",
   "short": "153",
   "area": "South Building, B1F"
  },
  "r154": {
   "name": "Room 154",
   "bldg": "South Building",
   "short": "154",
   "area": "South Building, B1F"
  },
  "r155": {
   "name": "Room 155",
   "bldg": "South Building",
   "short": "155",
   "area": "South Building, B1F"
  },
  "r156": {
   "name": "Room 156",
   "bldg": "South Building",
   "short": "156",
   "area": "South Building, B1F"
  },
  "r150": {
   "name": "Room 150",
   "bldg": "South Building",
   "short": "150",
   "area": "Room 150"
  },
  "foyer150": {
   "name": "Foyer in front of Room 150",
   "bldg": "South Building",
   "short": "Foyer",
   "area": "South Building, 1st floor"
  },
  "r101": {
   "name": "Room 101",
   "bldg": "Classroom Building (Pool Side)",
   "short": "101",
   "area": "Classroom Building (Pool Side), 1st floor"
  },
  "r102": {
   "name": "Room 102",
   "bldg": "Classroom Building (Pool Side)",
   "short": "102",
   "area": "Classroom Building (Pool Side), 1st floor"
  },
  "r103": {
   "name": "Room 103",
   "bldg": "Classroom Building (Pool Side)",
   "short": "103",
   "area": "Classroom Building (Pool Side), 1st floor"
  },
  "r104": {
   "name": "Room 104",
   "bldg": "Classroom Building (Pool Side)",
   "short": "104",
   "area": "Classroom Building (Pool Side), 1st floor"
  },
  "r105": {
   "name": "Room 105",
   "bldg": "Classroom Building (Pool Side)",
   "short": "105",
   "area": "Classroom Building (Pool Side), 1st floor"
  },
  "r201": {
   "name": "Room 201",
   "bldg": "Classroom Building (Pool Side)",
   "short": "201",
   "area": "Classroom Building (Pool Side), 2nd floor"
  },
  "r202": {
   "name": "Room 202",
   "bldg": "Classroom Building (Pool Side)",
   "short": "202",
   "area": "Classroom Building (Pool Side), 2nd floor"
  },
  "r203": {
   "name": "Room 203",
   "bldg": "Classroom Building (Pool Side)",
   "short": "203",
   "area": "Classroom Building (Pool Side), 2nd floor"
  },
  "r204": {
   "name": "Room 204",
   "bldg": "Classroom Building (Pool Side)",
   "short": "204",
   "area": "Classroom Building (Pool Side), 2nd floor"
  },
  "r205": {
   "name": "Room 205",
   "bldg": "Classroom Building (Pool Side)",
   "short": "205",
   "area": "Classroom Building (Pool Side), 2nd floor"
  },
  "r206": {
   "name": "Room 206",
   "bldg": "Classroom Building (Pool Side)",
   "short": "206",
   "area": "Classroom Building (Pool Side), 2nd floor"
  },
  "r107": {
   "name": "Room 107",
   "bldg": "Classroom Building (Field Side)",
   "short": "107",
   "area": "Classroom Building (Field Side), 1st floor"
  },
  "r108": {
   "name": "Room 108",
   "bldg": "Classroom Building (Field Side)",
   "short": "108",
   "area": "Classroom Building (Field Side), 1st floor"
  },
  "r109": {
   "name": "Room 109",
   "bldg": "Classroom Building (Field Side)",
   "short": "109",
   "area": "Classroom Building (Field Side), 1st floor"
  },
  "r110": {
   "name": "Room 110",
   "bldg": "Classroom Building (Field Side)",
   "short": "110",
   "area": "Classroom Building (Field Side), 1st floor"
  },
  "r111": {
   "name": "Room 111",
   "bldg": "Classroom Building (Field Side)",
   "short": "111",
   "area": "Classroom Building (Field Side), 1st floor"
  },
  "r112": {
   "name": "Room 112",
   "bldg": "Classroom Building (Field Side)",
   "short": "112",
   "area": "Classroom Building (Field Side), 1st floor"
  },
  "r207": {
   "name": "Room 207",
   "bldg": "Classroom Building (Field Side)",
   "short": "207",
   "area": "Classroom Building (Field Side), 2nd floor"
  },
  "r208": {
   "name": "Room 208",
   "bldg": "Classroom Building (Field Side)",
   "short": "208",
   "area": "Classroom Building (Field Side), 2nd floor"
  },
  "r209": {
   "name": "Room 209",
   "bldg": "Classroom Building (Field Side)",
   "short": "209",
   "area": "Classroom Building (Field Side), 2nd floor"
  },
  "r210": {
   "name": "Room 210",
   "bldg": "Classroom Building (Field Side)",
   "short": "210",
   "area": "Classroom Building (Field Side), 2nd floor"
  },
  "r211": {
   "name": "Room 211",
   "bldg": "Classroom Building (Field Side)",
   "short": "211",
   "area": "Classroom Building (Field Side), 2nd floor"
  },
  "r212": {
   "name": "Room 212",
   "bldg": "Classroom Building (Field Side)",
   "short": "212",
   "area": "Classroom Building (Field Side), 2nd floor"
  },
  "kokusai": {
   "name": "International Exchange Room",
   "bldg": "Main Building",
   "area": "Main Building, 1st floor"
  },
  "lobby2": {
   "name": "Lobby in front of the Teachers' Room",
   "bldg": "Main Building",
   "area": "Main Building, 2nd floor"
  },
  "rikab": {
   "name": "Science Lab B",
   "bldg": "Main Building",
   "area": "Main Building, 3rd floor"
  },
  "avca": {
   "name": "Room AVC-A",
   "bldg": "Office Building",
   "area": "Office Building, 2nd floor",
   "note": "The location of this place differs between the school floor plan (pamphlet p. 9) and the detail map (p. 25). The map in this guide follows the floor plan on p. 9. Please check the signs at the venue."
  },
  "hifuku": {
   "name": "Home Economics Sewing Room",
   "bldg": "Office Building",
   "short": "Sewing Room",
   "area": "Office Building, 2nd floor",
   "note": "The location of this place differs between the school floor plan (pamphlet p. 9) and the detail map (p. 25). The map in this guide follows the floor plan on p. 9. Please check the signs at the venue."
  },
  "gijutsu": {
   "name": "Technology Room",
   "bldg": "Office Building",
   "area": "Office Building, 2nd floor"
  },
  "jimu2f": {
   "name": "Office Building, 2nd floor hallway",
   "bldg": "Office Building",
   "short": "2F hallway",
   "area": "Office Building, 2nd floor",
   "note": "The location of this place differs between the school floor plan (pamphlet p. 9) and the detail map (p. 25). The map in this guide follows the floor plan on p. 9. Please check the signs at the venue."
  },
  "bc": {
   "name": "School Festival Headquarters (Room BC)",
   "bldg": "Office Building",
   "short": "Festival HQ",
   "area": "Office Building, 1st floor",
   "note": "Come here for lost children, lost items or any other help."
  },
  "jimu": {
   "name": "Main Office",
   "bldg": "Office Building",
   "area": "Office Building, 1st floor",
   "note": "The public phone is inside the Office Building on the 1st floor, in front of the Main Office."
  },
  "uketsuke": {
   "name": "Reception",
   "bldg": "In front of the Office Building",
   "area": "In front of the Office Building"
  },
  "r406": {
   "name": "Room 406",
   "bldg": "West Building",
   "short": "406",
   "area": "West Building, 1st floor"
  },
  "lawn-a": {
   "name": "Lawn (Classroom Building side)",
   "bldg": "Lawn",
   "short": "Lawn",
   "area": "Lawn",
   "note": "If it rains, this moves indoors to the west side of Gym 1."
  },
  "lawn-b": {
   "name": "Lawn (Gym 1 side)",
   "bldg": "Lawn",
   "short": "Lawn",
   "area": "Lawn",
   "note": "If it rains, this moves indoors to the west side of Gym 1."
  },
  "gym1": {
   "name": "Gym 1 (Food Area)",
   "bldg": "Gym 1",
   "short": "Gym 1",
   "area": "Gym 1"
  },
  "gym2": {
   "name": "Gym 2",
   "bldg": "Gym 2",
   "area": "Gym 2",
   "note": "No outdoor shoes: please take off your shoes. Shoe bags are handed out at the entrance."
  },
  "gym3": {
   "name": "Gym 3",
   "bldg": "Gym 3",
   "area": "Gym 3"
  },
  "deco-1a": {
   "name": "In front of the stairs between Rooms 206 and 207",
   "bldg": "Classroom Building",
   "area": "Classroom Building, 2nd floor"
  },
  "deco-1b": {
   "name": "Glass wall in front of the Teachers' Room",
   "bldg": "Main Building",
   "area": "Main Building, 2nd floor"
  },
  "deco-1c": {
   "name": "In front of Room 150",
   "bldg": "South Building",
   "area": "South Building, 1st floor"
  },
  "deco-1d": {
   "name": "Glass wall in front of the Library",
   "bldg": "Main Building",
   "area": "Main Building, 1st floor"
  },
  "deco-1ef": {
   "name": "Main Building glass walls",
   "bldg": "Main Building",
   "area": "Main Building"
  }
 },
 "projects": {
  "c-1a": {
   "org": "Class 1A",
   "title": "The colors of SFC",
   "type": "Decoration",
   "desc": "Mount Fuji, the symbol of Japan. As if aiming for its summit, we let our individuality shine as we grow. This work combines the SFC campus with the view from 1A. Please take a look.",
   "orgShort": "1A"
  },
  "c-1b": {
   "org": "Class 1B",
   "title": "Growing up together",
   "type": "Decoration",
   "desc": "Growing together, on and on. We drew a zelkova tree growing and the bonds between friends. We showed the scenery that changes as time goes by, and what our six years at SFC look like.",
   "orgShort": "1B"
  },
  "c-1c": {
   "org": "Class 1C",
   "title": "Vibe: Full of Life",
   "type": "Decoration",
   "desc": "In 1C, we used everyone's handprints to recreate bouquets of flowers and paint! Come and see the \"Canvas\" full of individuality that we painted together as one!",
   "orgShort": "1C"
  },
  "c-1d": {
   "org": "Class 1D",
   "title": "Rainbow Canvas",
   "type": "Decoration",
   "desc": "On the front glass, people from all over the world color the canvas; on the side glass, colorful birds that stand for us students spread their wings. Come and see everyone's individuality coloring the world!",
   "orgShort": "1D"
  },
  "c-1ef": {
   "org": "Classes 1E/F",
   "title": "Let's Color the Canvas",
   "type": "Decoration",
   "desc": "The Main Building is a big, pure white Canvas. On it, the 75 of us in classes E and F each let our individuality shine. Now, behold our colorful Canvas!",
   "orgShort": "1E/F"
  },
  "c-2a": {
   "org": "Class 2A",
   "title": "2A × Escape: The Runaway AI and the Password Fragments",
   "type": "Activity",
   "desc": "A famous painting has been stolen from a near-future art museum! The security AI mistook this for an attack and locked down the building. Shut down the AI-run system and escape!",
   "orgShort": "2A"
  },
  "c-2b": {
   "org": "Class 2B",
   "title": "Take the Challenge: Be a 1st-Year Student!",
   "type": "Activity",
   "desc": "Why not play a special Game of Life where you can experience life as a 1st-year junior high student at SFC, and find the color that is just right for you? What color will you come across?",
   "orgShort": "2B"
  },
  "c-2c": {
   "org": "Class 2C",
   "title": "back 2 the Color",
   "type": "Activity",
   "desc": "One day, out of the blue, someone stole the school's colors. Everyone, win the games and take back the school's colors!",
   "orgShort": "2C"
  },
  "c-2d": {
   "org": "Class 2D",
   "title": "2D Art Museum",
   "type": "Activity",
   "desc": "One day, when you opened a book in the library, you were warped into an unknown art museum. It was full of works without color. Take back the colors and escape from this world!",
   "orgShort": "2D"
  },
  "c-2e": {
   "org": "Class 2E",
   "title": "Let's Travel by Paper Airplane!!",
   "type": "Activity",
   "desc": "Fly the paper airplanes that each of our classmates folded and set off on a trip to space or around the world. Answer quizzes at your destinations and get original stamps! Can you make it home safely?",
   "orgShort": "2E"
  },
  "c-2f": {
   "org": "Class 2F",
   "title": "BARSt",
   "type": "Activity",
   "desc": "You are the painter Pikkaso (\"Light\"). But your wife Guro (\"Dark\") gets angry that you are lost in your painting, tears up the picture and leaves home. Beat the mini-games to fix the picture and make up with Guro.",
   "orgShort": "2F"
  },
  "c-3a": {
   "org": "Class 3A",
   "title": "You're Hired.",
   "type": "Activity",
   "desc": "Your story, painted on a pure white canvas. You join a production company and overcome one trial after another. What is the \"color of your life\" that you find there, the one that is yours alone?",
   "orgShort": "3A"
  },
  "c-3b": {
   "org": "Class 3B",
   "title": "Mission in canBas",
   "type": "Activity",
   "desc": "The setting is Planet Canvas, where an exciting test unlike the usual ones is being held! If you don't score points, you'll be thrown off this planet. So, how many questions can you answer?",
   "alias": [
    "Mission in canBas",
    "mission"
   ],
   "orgShort": "3B"
  },
  "c-3c": {
   "org": "Class 3C",
   "title": "19th Century Color Collector",
   "type": "Activity",
   "desc": "This is the studio of a famous painter. The colors of this famous painter's paintings have been stolen. Win your match against the shady collector and take back the colors!",
   "orgShort": "3C"
  },
  "c-3d": {
   "org": "Class 3D",
   "title": "3D Escape",
   "type": "Activity",
   "desc": "You have been locked in a mysterious library. Work together to create \"one work of art\" and escape from here. The fate of Class 3D is in your hands!",
   "orgShort": "3D"
  },
  "c-3e": {
   "org": "Class 3E",
   "title": "We are the Painting Rescue Squad",
   "type": "Activity",
   "desc": "As the Art Helpers, can you take back the masterpieces from the SANI conglomerate and its ultra-tight security?! 3E is holding a spy infiltration attraction that tests your wits and judgment!",
   "orgShort": "3E"
  },
  "c-3f": {
   "org": "Class 3F",
   "title": "Earth's B-I-G B-A-N-G ♡: The Genesis of 3F",
   "type": "Activity",
   "desc": "In this classroom, you yourself become a \"god\" and create the Earth. Clear the four mini-games and become the god who brings an Earth full of character bursting into being!",
   "orgShort": "3F"
  },
  "c-4a": {
   "org": "Class 4A",
   "title": "The Color-Change Incident",
   "type": "Activity",
   "desc": "A color-change incident at a certain school: the students' individuality has been stolen, and the school has turned gray. Help collect colors to bring the school back to its colorful old self!",
   "rainNote": "If it rains, this moves indoors to the west side of Gym 1.",
   "orgShort": "4A"
  },
  "c-4b": {
   "org": "Class 4B",
   "title": "Ancient Creatures on the Run",
   "type": "Activity",
   "desc": "A new species has been discovered on the vast SFC campus. All that is left are fragments of records from an ancient field guide... Set off on an adventure: use these records to race against the creatures and work out what they really are!",
   "rainNote": "If it rains, this moves indoors to the west side of Gym 1.",
   "orgShort": "4B"
  },
  "c-4c": {
   "org": "Class 4C",
   "title": "The Museum of 4-Canvas",
   "type": "Activity",
   "desc": "Someone has altered the paintings in the art museum. When you notice something is wrong and step closer to a painting, the one who distorted it appears. Can you win the battle and return the paintings to how they were...?",
   "orgShort": "4C"
  },
  "c-4d": {
   "org": "Class 4D",
   "title": "Pirate Quest",
   "type": "Activity",
   "desc": "For some reason, you have ended up aboard a pirate ship. To win back the sail stolen by enemy pirates, you battle the pirates on stormy seas. Can you finish the voyage safely?",
   "orgShort": "4D"
  },
  "c-4e": {
   "org": "Class 4E",
   "title": "Shownandai46: The Tearful Final Episode",
   "type": "Activity",
   "desc": "Hey, you there! Are you into idols, or do you dream of being one? Become a member of the group Shonandai46 and enjoy fun games at the last TV taping of your idol career!",
   "orgShort": "4E"
  },
  "c-4f": {
   "org": "Class 4F",
   "title": "4Flags",
   "type": "Activity",
   "desc": "You are a high school student who saw a poster from Yonfu High School asking for school flag designs. The results of three tests decide which colors you can use for the flag. Use all kinds of colors and draw a school flag that is yours alone.",
   "orgShort": "4F"
  },
  "c-5a": {
   "org": "Class 5A",
   "title": "Together with Grandma",
   "type": "Activity",
   "desc": "[URGENT: HELP WANTED] Japan, where people aged 70 and over now make up more than 80% of the total population. In view of the aging society, the government has devised a program. All citizens are warmly encouraged to take part.",
   "orgShort": "5A"
  },
  "c-5be": {
   "org": "Classes 5B/E",
   "title": "Today, I Became the Boss: BEst Boss Edition",
   "type": "Activity",
   "desc": "One day, you wake up to find you've become a company president! As president, you take on four trials and collect likability points for your company. Grow it into a company everyone loves!",
   "orgShort": "5B/E"
  },
  "c-5c": {
   "org": "Class 5C",
   "title": "The Way Too Awkward School Life Exhibit",
   "type": "Activity",
   "desc": "In this project, you enjoy the awkward moments every SFC student knows through exhibits and a sugoroku board game: current students will relate, and visitors can get to know everyday life at our school! Please come and visit!",
   "orgShort": "5C"
  },
  "c-5d": {
   "org": "Class 5D",
   "title": "Where's Godi, the Genius Painter?",
   "type": "Activity",
   "desc": "This morning, traces were found showing that someone had left artwork inside our school building without permission. Thanks to eyewitness accounts, we have identified the culprit. Please help us with the investigation so we can catch him.",
   "orgShort": "5D"
  },
  "c-5f": {
   "org": "Class 5F",
   "title": "MBTI Classroom",
   "type": "Activity",
   "desc": "Under the strict control of a teacher who suddenly took over, class 5F has lost its individuality. Use your own personality to bring color back to this class that has turned pure white! Class begins!",
   "orgShort": "5F"
  },
  "c-6a": {
   "org": "Class 6A",
   "title": "We Got Locked In.",
   "type": "Play",
   "desc": "[IMPORTANT] Students locked in the gym storeroom. What unfolds there is a wild time loop like nothing ever seen before. If you are ready to see how it ends, come to our classroom.",
   "orgShort": "6A"
  },
  "c-6b": {
   "org": "Class 6B",
   "title": "Brain Rangers Migakunger",
   "type": "Play",
   "desc": "Blow away the murky, mixed-up feelings of adolescence when you just can't be honest! An entertaining play full of laughs and battles, fought by the heroes inside your head. Let's all cheer for the heroes!",
   "orgShort": "6B"
  },
  "c-6c": {
   "org": "Class 6C",
   "title": "I Lost Track of My Sweetheart: Find My Beloved Baby",
   "type": "Play",
   "desc": "Four \"sweethearts\" appear before a main character who has lost their memory. Amid a flood of evidence and lies, the main character searches for their true self and the truth: a coming-of-age mystery comedy.",
   "orgShort": "6C"
  },
  "c-6d": {
   "org": "Class 6D",
   "title": "Pretty Boy Guardians: Sailor Academy",
   "type": "Play",
   "desc": "After-school time is fading away, and the school festival has been canceled. To take back the youth stolen by an evil organization, five high school boys transform into Sailor Guardians! Defeat evil with the power of Japanese, math, science, social studies and English!",
   "orgShort": "6D"
  },
  "c-6e": {
   "org": "Class 6E",
   "title": "Me and the Princess: The Lunch Break Ball",
   "type": "Play",
   "desc": "A new Cinderella story that takes place on Halloween. Enjoy this musical-style play full of songs and dance!",
   "orgShort": "6E"
  },
  "c-6f": {
   "org": "Class 6F",
   "title": "The Tracks Go On Forever?",
   "type": "Play",
   "desc": "Shonandai is buzzing with rumors of a railway extension. The curtain rises on a slapstick drama of betrayal and scheming among three railway-line factions fighting for control! Which line will win in the end?",
   "orgShort": "6F"
  },
  "b-art": {
   "org": "Art Club",
   "title": "Palette",
   "type": "Exhibit",
   "desc": "The Art Club made a classroom exhibit and the entrance decorations. Please take a look at each of the feelings and expressions we put into our works."
  },
  "b-news": {
   "org": "SFC Newspaper Club",
   "title": "SFC Newspaper Club Room",
   "type": "Exhibit & Activity",
   "desc": "The SFC Newspaper Club publishes the school newspaper \"Shofu\" and the news bulletin \"Light.\" We have an exhibit of the issues we have published so far and a simple newspaper-making activity, so please come by.",
   "orgShort": "Newspaper Club"
  },
  "b-sosaku": {
   "org": "Creative Club",
   "title": "Many Many Canvases!",
   "type": "Exhibit",
   "desc": "We are showing works full of our club members' personalities. We are also handing out our club magazine with illustrations and stories, so please feel free to drop by."
  },
  "b-karuta": {
   "org": "Karuta Club",
   "title": "Chihayafuru",
   "type": "Activity",
   "desc": "In the Karuta Club's project, you can try practice matches of competitive karuta (a Japanese card game) and games using the Hyakunin Isshu (a classic collection of 100 poems). Even if you don't know competitive karuta, you can have plenty of fun! Please come and see!"
  },
  "b-sado": {
   "org": "Tea Ceremony Club",
   "title": "Autumn Tea Ceremony: A Once-in-a-Lifetime Encounter",
   "type": "Activity",
   "desc": "We are holding a tea ceremony where you can enjoy sweets and matcha (powdered green tea) and experience the spirit of hospitality. We are handing out tea tickets, so please join us for a tea ceremony, something you rarely get the chance to experience!",
   "descNote": "The photo of the pamphlet was blurred, so this description shows only what could be read. Small details may not be accurate.",
   "orgShort": "Tea Ceremony"
  },
  "b-rika": {
   "org": "Science Club",
   "title": "Step by-O Step!",
   "type": "Live presentation",
   "desc": "On both days, we give science demonstrations in Science Lab B: \"Making Bio Soap\" from 11:00 and \"Glowing Sea Fireflies\" from 14:00. Please come and see them, along with exhibits of our club members' own research!",
   "descNote": "The photo of the pamphlet was blurred, so this description shows only what could be read. Parts of it may not be accurate, including the times (11:00, 14:00)."
  },
  "b-pc": {
   "org": "Computer Club",
   "title": "COMPASS",
   "type": "Activity",
   "desc": "Try out a wide range of works our club members made: games, music, 3D models and more. Please enjoy the many pieces we put our all into, created with the full power of computers!",
   "note": "The location of this place differs between the school floor plan (pamphlet p. 9) and the detail map (p. 25). The map in this guide follows the floor plan on p. 9. Please check the signs at the venue."
  },
  "b-denshi": {
   "org": "Electronics & Robotics Club",
   "title": "Circuit Canvas",
   "type": "Exhibit & Activity",
   "desc": "We exhibit and present electronic works, mainly robots. With our club members' ideas as the brush and electronic circuits as the paint, come and see the Canvas woven from imagination and technology.",
   "orgShort": "Electronics"
  },
  "b-cook": {
   "org": "Cooking Club",
   "title": "The Very Hungry Cafe",
   "type": "Stall (students only)",
   "desc": "We sell baked goods to current students who have meal tickets that were sold in advance. We made each one with care. Take a relaxing break! For visitors from outside the school, we are handing out recipes.",
   "note": "The location of this place differs between the school floor plan (pamphlet p. 9) and the detail map (p. 25). The map in this guide follows the floor plan on p. 9. Please check the signs at the venue."
  },
  "s-jdrama": {
   "org": "Junior High Drama Club",
   "title": "The Incomprehensible Master Detective",
   "type": "Performance",
   "desc": "The Junior High Drama Club puts on three performances: at the private schools' competition, at the school festival, and the March performance held together with the senior high school. Please come and see the stage our club members create, one that only students could make!",
   "orgShort": "Jr Drama"
  },
  "s-hdrama": {
   "org": "Senior High Drama Club",
   "title": "Dear...",
   "type": "Performance",
   "desc": "In a laboratory, one android is learning about \"humans.\" One rainy day, everyone's feelings clash, and the line between people and androids begins to waver.",
   "orgShort": "Sr Drama"
  },
  "s-ess": {
   "org": "ESS (English Speaking Society)",
   "title": "SING",
   "type": "Performance",
   "desc": "An English-language play of \"SING\" comes to SFC! We present a passionate stage that our club members, each full of personality, built from scratch. We'll be waiting for you on the stage where dreams come true!",
   "orgShort": "ESS"
  },
  "s-dance": {
   "org": "Dance Club",
   "title": "Muse",
   "type": "Performance",
   "desc": "The theme of this year's show is Muse. All our club members will put their hearts into the performance, hoping to give you inspiration. Please come and see us!"
  },
  "s-brass": {
   "org": "Wind Orchestra",
   "title": "Autumn Concert '26",
   "type": "Performance",
   "desc": "From original works for wind band to familiar pop songs, this stage is packed with all the charm of wind band music! Don't miss the carefully crafted sound we play!",
   "note": "Please do not enter or leave during the performance.",
   "orgShort": "Wind Orch."
  },
  "s-keion": {
   "org": "Light Music Club",
   "title": "Light Music LIVE 2026",
   "type": "Performance",
   "desc": "We are holding Light Music Club Live 2026! Bands full of personality will liven up the school festival with live music. Please come and see a stage packed with the results of our everyday practice!",
   "orgShort": "Light Music"
  },
  "s-chamber": {
   "org": "String Orchestra",
   "title": "Autumn Chamber Strings Festival 2026",
   "type": "Performance",
   "desc": "With four kinds of string instruments, we play all sorts of music, from elegant classical pieces to pop songs everyone knows ♬ Please enjoy the world of string ensemble music!",
   "note": "Please do not enter or leave during the performance.",
   "orgShort": "String Orch."
  },
  "s-chorus": {
   "org": "Chorus Club",
   "title": "It's show time",
   "type": "Performance",
   "desc": "We will bring you a Ghibli medley, great songs by SEKAI NO OWARI and many other songs that touch the heart! Enjoy a moment that adds color to the canvas of your heart!",
   "note": "Please do not enter or leave during the performance."
  },
  "s-ouen": {
   "org": "Cheering Committee",
   "title": "Cheering Show",
   "type": "Performance & Activity",
   "desc": "We, the Cheering Committee, will cheer with all our might for current students, teachers and all the visitors who have come to our school! Let's fill Room 150 to overflowing with spirit, just like cheering at a baseball game!",
   "alias": [
    "Cheering Committee",
    "Cheering Show",
    "cheer squad",
    "ouendan"
   ],
   "orgShort": "Cheering"
  },
  "t-quiz": {
   "org": "English Department",
   "title": "English Quiz",
   "type": "Activity",
   "desc": "Come and show off your general knowledge as well as your English skills!",
   "orgShort": "English"
  },
  "t-speech": {
   "org": "English Department",
   "title": "English Speech Contest",
   "type": "Live presentation",
   "desc": "We asked our students: \"What experience, person, or dream has added the most color to your life?\" Come and listen to their responses.",
   "orgShort": "English"
  },
  "t-kite": {
   "org": "English Department",
   "title": "Keio Intensive Training in English",
   "type": "Exhibit",
   "desc": "Come and enjoy the world of English camps run by SFC students!",
   "orgShort": "English"
  },
  "t-eroom": {
   "org": "English Department",
   "title": "English Room",
   "type": "Exhibit",
   "desc": "We have an exhibit about English education at our school. Come and see how we study English at SFC!",
   "orgShort": "English"
  },
  "t-shakai": {
   "org": "Social Studies Department",
   "title": "Social Studies Room",
   "type": "Exhibit",
   "desc": "Along with the statistics graph posters that our 1st- and 2nd-year junior high students have made ever since our school was founded, we are showing works that students in each year made in class. Please come and see what our students have worked so hard on.",
   "orgShort": "Social Studies"
  },
  "t-katei": {
   "org": "Home Economics Department",
   "title": "Home Economics Room",
   "type": "Exhibit",
   "desc": "This is a fun room showing works made in home economics classes, summer homework reports and other pieces students worked hard on. You may find something interesting and useful. Please come and see.",
   "orgShort": "Home Ec"
  },
  "t-math": {
   "org": "Math Department",
   "title": "Math Room",
   "type": "Exhibit",
   "desc": "On display: math-related\n- posters\n- reports of all kinds\n- assignments",
   "orgShort": "Math"
  },
  "t-rika": {
   "org": "Science Department",
   "title": "Science Room",
   "type": "Exhibit",
   "desc": "You can see work that students created with originality and ingenuity in science classes. Please drop by!",
   "orgShort": "Science"
  },
  "t-joho": {
   "org": "Information Studies Department",
   "title": "Information Studies Exhibit",
   "type": "Exhibit",
   "desc": "We screen and display videos and other works that students made for class assignments.",
   "descNote": "The photo of the pamphlet was blurred, so this description shows only what could be read. Small details may not be accurate.",
   "orgShort": "Info Studies"
  },
  "t-sho": {
   "org": "Japanese Department",
   "title": "Calligraphy Exhibit",
   "type": "Exhibit",
   "desc": "We are showing works from calligraphy classes. Please take a look at these works, each full of personality.",
   "note": "The location of this place differs between the school floor plan (pamphlet p. 9) and the detail map (p. 25). The map in this guide follows the floor plan on p. 9. Please check the signs at the venue.",
   "orgShort": "Japanese"
  },
  "v-tosho": {
   "org": "Library Committee",
   "title": "Read, Try, Get Inspired",
   "type": "Exhibit & Activity",
   "desc": "Turn the pages of a book, and a colorful world opens up before you. Enjoy the world of books, which adds rich color to readers' hearts, not only through exhibits but also through hands-on activities!",
   "orgShort": "Library Cmte."
  },
  "v-kanpro": {
   "org": "Environment Project",
   "title": "Environment Plaza",
   "type": "Exhibit & Activity",
   "desc": "We are our school's only volunteer group, and we do all kinds of activities for the environment. Through workshops such as a target-shooting game and a mock trial, we share \"environmental tips you can use starting tomorrow.\"",
   "orgShort": "Env. Project"
  },
  "v-seitokai": {
   "org": "Student Council",
   "title": "Student Council Q&A Room",
   "type": "Exhibit & Q&A",
   "desc": "Student Council officers will answer your questions about school life at SFC! There are also posters that show school life at a glance and a display of our school uniforms. Please feel free to stop by."
  },
  "v-tairen": {
   "org": "Athletic Clubs Committee",
   "title": "Meet the Athletic Clubs!",
   "type": "Exhibit",
   "desc": "At the school festival, we bring you the activities of the athletic clubs, which you don't often get to see, through fun introduction videos. Sit back and enjoy the appeal of each club and the passion of its members!",
   "orgShort": "Athletic Clubs"
  },
  "v-dosokai": {
   "org": "Alumni Association",
   "title": "Alumni Association Room",
   "type": "Exhibit & More",
   "desc": "This is the room of our school's Alumni Association. The President and Vice President of the Alumni Association are here throughout, and there are exhibits introducing graduates and more. Graduates, of course, and also parents and anyone thinking about enrolling: please come by.",
   "orgShort": "Alumni Assn."
  },
  "f-coop": {
   "org": "Co-op",
   "title": "Co-op",
   "type": "Food",
   "desc": "Rice balls, sweet buns, bento boxes, hot drinks and more"
  },
  "f-subway": {
   "org": "SUBWAY",
   "title": "SUBWAY",
   "type": "Food",
   "desc": "Sandwiches, desserts and more",
   "note": "SUBWAY is also open on the university campus."
  },
  "f-tablier": {
   "org": "Tablier",
   "title": "Tablier",
   "type": "Food",
   "desc": "Pasta"
  }
 },
 "venues": [
  {
   "name": "Gym 2",
   "ticket": "in front of Gym 1",
   "note": "No outdoor shoes: please take off your shoes. Shoe bags are handed out at the entrance."
  },
  {
   "name": "Gym 3",
   "ticket": "in front of Gym 3"
  },
  {
   "name": "Room 150",
   "ticket": "in front of Room 150"
  }
 ],
 "stageNotes": [
  "Doors open {15 minutes before showtime}. At 5 minutes before showtime, any empty seats other than the seats for the performers' parents become {open seating}. If you have a ticket, please enter {at least 5 minutes before showtime}.",
  "As a rule, you may come in or leave during a performance, but at the performances of the {Wind Orchestra, the String Orchestra or the Chorus Club}, {please do not enter or leave while they are playing}.",
  "{Everyone leaves after each performance}. After a performance ends, we prepare for the next one, so please {leave promptly}.",
  "Except for the performers' parents, {taking photos or videos} is {not allowed}.",
  "{No outdoor shoes} at the Gym 2 performances. Shoe bags are handed out at the entrance, so please {take off your shoes} before entering."
 ],
 "admission": [
  {
   "title": "Advance lottery ticket (reserved seat)",
   "text": "Students, parents and guardians who have tickets handed out in advance: please bring your ticket with you to the venue. Tickets cannot be reissued. If you have lost or forgotten your ticket, please use a same-day ticket or open seating."
  },
  {
   "title": "Same-day ticket (reserved seat)",
   "text": "Same-day tickets are open to all visitors and are handed out at the three same-day ticket booths on the school grounds. The booth in front of Gym 1 hands out tickets for the Gym 2 performances, the booth in front of Gym 3 for the Gym 3 performances, and the booth in front of Room 150 for the Room 150 performances. Tickets are handed out until 15 minutes before showtime."
  },
  {
   "title": "Open seating entry",
   "text": "From 5 minutes before showtime, all empty seats become open seating, so you can enter even without a ticket."
  }
 ],
 "timetableNotes": {
  "sat": "No tickets are handed out for the English Quiz or the Cheering Committee.",
  "sun": "No tickets are handed out for the English Speech Contest or the Cheering Committee."
 },
 "food": {
  "hoursNote": "All food and drink stalls in Gym 1 keep the same hours.",
  "seats": [
   "Seating (288 seats), in fair weather",
   "Seating (210 seats), if it rains"
  ],
  "notes": [
   "To enter, please line up at the Food Area entrance/exit in the middle of Gym 1. There are three exits: the Food Area entrance/exit, the Lawn-side exit and the Gym 2-side exit. Please follow the one-way flow.",
   "There are trash cans in two places, near the exits. Please sort your trash.",
   "If you need anything else, please ask a festival committee member wearing a badge or an armband."
  ]
 },
 "campusShops": [
  {
   "area": "Sigma Building, 1st floor",
   "name": "Tablier",
   "status": "Closed"
  },
  {
   "area": "Sigma Building, 1st floor",
   "name": "Ladybird",
   "what": "Cafe, pasta",
   "hours": "11:30-14:30",
   "note": "Sat 11/14: last order 14:00. Sun 11/15: closed."
  },
  {
   "area": "Sigma Building, 1st floor",
   "name": "Co-op Store",
   "what": "Keio goods, school uniforms",
   "hours": "11:00-16:00",
   "note": "On sale: pens with the original Keio Shonan Fujisawa Junior & Senior High School logo!"
  },
  {
   "area": "Sigma Building, B1F",
   "name": "Co-op Cafeteria",
   "status": "Closed"
  },
  {
   "area": "Sigma Building, B1F",
   "name": "LAWSON",
   "hours": "10:00-16:00"
  },
  {
   "area": "University campus",
   "name": "SUBWAY",
   "what": "Sandwiches, fries and more",
   "hours": "10:00-15:30"
  }
 ],
 "information": [
  {
   "ja": "Please do not take photos or videos on the school grounds unless authorized.",
   "tag": "Photos and videos"
  },
  {
   "ja": "Please go to the School Festival Headquarters (Room BC) to recover lost items or for any other assistance that you may require.",
   "tag": "Lost children and lost items",
   "supplement": "For lost children, lost items or any other problem, ask at the School Festival Headquarters (Room BC, Office Building, 1st floor), or ask a teacher or a nearby festival committee member wearing an armband."
  },
  {
   "ja": "In case of injury, please seek assistance from a staff member. Staff members will be wearing Keio armbands.",
   "tag": "Injuries",
   "supplement": "You can also ask a teacher."
  },
  {
   "ja": "Please refrain from smoking on the junior and senior high school grounds.",
   "tag": "No smoking"
  },
  {
   "ja": "Restrooms with wheelchair access are available on the second floor of the Main Building and on the first floor of the South Building. The Main Building has an elevator.",
   "tag": "Accessibility",
   "supplement": "There are three restrooms with wheelchair access in all: Main Building, 2nd floor (next to the Teachers' Room); South Building, B1F; and South Building, 1st floor. Visitors with limited mobility, please use the elevator in front of the stairs in the Main Building or the elevator in the South Building."
  },
  {
   "ja": "There is a public phone in front of the Main Office.",
   "tag": "Public phone",
   "supplement": "It is inside the Office Building, on the 1st floor."
  },
  {
   "ja": "Mothers or fathers with babies who would like to use a private space may ask a festival committee member wearing an armband.",
   "tag": "Baby care"
  }
 ],
 "informationClosingEn": "We hope you have a good time at our school festival.",
 "missing": [
  "The photo of p. 24 (Main Building) was blurred, so the descriptions of the Tea Ceremony Club, the Science Club and the Information Studies Department show only what could be read. Times and small details may not be accurate.",
  "The welcome messages (pp. 4-5) are not included in this guide.",
  "Pamphlet p. 30 onward (the student survey and the collection of poster entries, the bus timetable, and the QR codes for social media and the visitor survey) is not included in this guide.",
  "The opening and closing times of the whole festival are not given here, because the pages included in this guide do not state them."
 ],
 "info": {
  "index": {
   "label": "Contents",
   "jump": "Go to a section of Information",
   "top": "Back to the top of the page",
   "names": {
    "notes": "Notes",
    "food": "Food and Drink",
    "shops": "Shops",
    "access": "Accessibility",
    "tickets": "Admission and tickets",
    "theme": "Theme",
    "about": "About this guide"
   }
  },
  "kinds": {
   "ban": "Not allowed",
   "must": "Caution",
   "ask": "Request"
  },
  "notes": {
   "rules": [
    {
     "say": "{Taking photos or videos is not allowed} on the school grounds",
     "more": "Except for {those who have permission}, taking photos or videos is not allowed. Thank you for your understanding."
    },
    {
     "say": "Smoking is not allowed on the junior and senior high school grounds"
    }
   ],
   "helpTitle": "When you need help",
   "help": [
    {
     "say": "Lost children, lost items or any other trouble",
     "more": "Please ask at the School Festival Headquarters (Room BC, {Office Building, 1st floor}), or ask a teacher or a nearby festival committee member wearing an armband.",
     "link": "Show the School Festival Headquarters on the map"
    },
    {
     "say": "In case of injury",
     "more": "If you are injured, please tell a teacher or a festival committee member wearing an {armband}."
    },
    {
     "say": "Using the private space for baby care",
     "more": "If you would like to use the private space for baby care, please speak to a nearby festival committee member wearing an {armband}."
    },
    {
     "say": "Public phone",
     "more": "The public phone is in the Office Building, 1st floor, {in front of the Main Office}.",
     "link": "Show the Main Office on the map"
    },
    {
     "say": "Restrooms with wheelchair access and elevators",
     "more": "For details, please see \"Accessibility\".",
     "link": "Go to \"Accessibility\""
    }
   ]
  },
  "food": {
   "hoursTitle": "Hours",
   "timeLabel": "Hours: start, last order, end",
   "open": "Start",
   "lo": "Last order",
   "close": "End",
   "sellersTitle": "Food and drink stalls",
   "colShop": "Stall",
   "colWhat": "What it sells",
   "sellerNotes": {
    "f-subway": "SUBWAY is also open on the university campus."
   },
   "seatsTitle": "Seating",
   "seats": [
    "{288} seats (in fair weather)",
    "{210} seats (if it rains)"
   ],
   "notesTitle": "Notes on food and drink",
   "route": [
    {
     "label": "Going in",
     "say": "Please line up at the {Food Area entrance/exit in the middle} of Gym 1."
    },
    {
     "say": "Please follow the {one-way} flow."
    },
    {
     "label": "Going out",
     "say": "There are {three exits}.",
     "list": [
      "Food Area entrance/exit",
      "Lawn-side exit",
      "Gym 2-side exit"
     ]
    },
    {
     "label": "Trash cans",
     "say": "There are trash cans {in two places}, near the exits.",
     "ask": "Please {sort your trash}."
    }
   ],
   "other": "If you need anything, please feel free to ask a nearby festival committee member wearing a {badge} or an {armband}.",
   "map": "Show the Food Area on the map"
  },
  "shops": {
   "notes": {
    "レディーバード": "Sat 11/14: last order 14:00. Sun 11/15: {closed}."
   },
   "map": "Open the campus map"
  },
  "access": {
   "lead": "There are restrooms with wheelchair access {in three places}, and there are elevators.",
   "wc": {
    "title": "Restrooms with wheelchair access",
    "count": "{3} in all",
    "where": [
     [
      "Main Building",
      "2nd floor, next to the Teachers' Room"
     ],
     [
      "South Building",
      "B1F"
     ],
     [
      "South Building",
      "1st floor"
     ]
    ],
    "link": "Show the restrooms with wheelchair access on the map"
   },
   "ev": {
    "title": "Elevators",
    "where": [
     [
      "Main Building"
     ],
     [
      "South Building"
     ]
    ],
    "link": "Show the elevators on the map"
   }
  },
  "tickets": {
   "lead": "There are {three} ways in.",
   "ways": [
    {
     "when": "Booked in advance",
     "say": "Students, parents and guardians who have tickets handed out in advance: please bring your ticket with you to the venue.",
     "must": "Tickets {cannot be reissued}. If you have lost or forgotten your ticket, please use a same-day ticket or open seating."
    },
    {
     "when": "Until 15 minutes before showtime",
     "say": "Same-day tickets are handed out to all visitors at the three {same-day ticket booths} on the school grounds.",
     "must": "Same-day tickets are handed out until {15 minutes before showtime}."
    },
    {
     "when": "5 minutes before showtime",
     "say": "From {5 minutes before showtime}, all empty seats become open seating. You can enter even without a ticket."
    }
   ],
   "colBooth": "Booth",
   "colShows": "Tickets handed out",
   "booths": [
    [
     "In front of Gym 1",
     "Gym 2 performances"
    ],
    [
     "In front of Gym 3",
     "Gym 3 performances"
    ],
    [
     "In front of Room 150",
     "Room 150 performances"
    ]
   ],
   "boothsMap": "Show the same-day ticket booths on the map",
   "stage": "See the schedule",
   "stageNotes": "Read the stage performance notes"
  },
  "about": {
   "first": [
    "This is the official guide to the 35th School Festival \"Canvas\" of Keio Shonan Fujisawa Junior & Senior High School."
   ],
   "rows": [
    [
     "Source",
     "The pamphlet handed out at the 35th School Festival \"Canvas\" of Keio Shonan Fujisawa Junior & Senior High School. This guide takes from it only the information needed."
    ],
    [
     "Content",
     "The information on the projects is the same as in the pamphlet handed out. Each project also gives the page of the pamphlet where it appears. Please make good use of it."
    ],
    [
     "Maps",
     "The maps are the same as those in the pamphlet, but some sizes and other details may differ. Thank you for your understanding."
    ]
   ]
  }
 }
};
