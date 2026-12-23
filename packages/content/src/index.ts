/**
 * Start inspirations: the base set and the theme packs (game design document 3.6).
 * Each inspiration has a stable id and one localized (not literally translated)
 * text per language. Add a language by adding a text to every entry; the
 * content test fails if one is missing.
 */
export type ContentLocale = 'de' | 'en' | 'fr';

export interface Inspiration {
  id: string;
  text: Record<ContentLocale, string>;
}

export interface ThemePack {
  id: string;
  name: Record<ContentLocale, string>;
  inspirations: Inspiration[];
}

export const BASE_SET: ThemePack = {
  id: 'base',
  name: { de: 'Grundset', en: 'Base set', fr: 'Jeu de base' },
  inspirations: [
    {
      id: 'base.uncle',
      text: {
        de: 'Mein Onkel sagt, …',
        en: 'My uncle says …',
        fr: 'Mon oncle dit toujours que…',
      },
    },
    {
      id: 'base.back-then',
      text: {
        de: 'Damals geschah unerwartet Folgendes: …',
        en: 'Back then, something unexpected happened: …',
        fr: 'Ce jour-là, contre toute attente, il se produisit ceci : …',
      },
    },
    {
      id: 'base.crime',
      text: {
        de: 'Als die Kommissarin den Tatort betrat, roch es eindeutig nach …',
        en: 'The moment the detective entered the crime scene, it clearly smelled of …',
        fr: 'Quand la commissaire pénétra sur la scène du crime, ça sentait à plein nez…',
      },
    },
    {
      id: 'base.fairy-tale',
      text: {
        de: 'Es war einmal ein Kühlschrank, der nachts heimlich …',
        en: 'Once upon a time there was a fridge that secretly, every night, …',
        fr: 'Il était une fois un frigo qui, chaque nuit, en cachette…',
      },
    },
    {
      id: 'base.office',
      text: {
        de: 'In der Montagsrunde verkündete die Chefin völlig ernst, dass ab sofort …',
        en: 'At the Monday meeting, the boss announced with a straight face that from now on …',
        fr: 'À la réunion du lundi, la cheffe annonça le plus sérieusement du monde qu’à partir de maintenant…',
      },
    },
    {
      id: 'base.sci-fi',
      text: {
        de: 'Im Jahr 2387 landete auf dem Dach des Rathauses ein …',
        en: 'In the year 2387, something landed on the town hall roof: a …',
        fr: 'En l’an 2387, sur le toit de la mairie, se posa un…',
      },
    },
    {
      id: 'base.confession',
      text: {
        de: 'Liebe Herta, ich muss dir endlich etwas gestehen: …',
        en: 'Dear Margaret, I finally have to confess something: …',
        fr: 'Chère Ginette, il faut enfin que je t’avoue quelque chose : …',
      },
    },
    {
      id: 'base.breaking-news',
      text: {
        de: 'Eilmeldung aus Hintertupfingen: Der Bürgermeister hat soeben …',
        en: 'Breaking news from Puddlecombe-on-Sea: the mayor has just …',
        fr: 'Flash spécial en direct de Trifouilly-les-Oies : monsieur le maire vient de…',
      },
    },
    {
      id: 'base.postcard',
      text: {
        de: 'Die Postkarte aus dem Urlaub fing ganz harmlos an: …',
        en: 'The holiday postcard started off perfectly harmless: …',
        fr: 'La carte postale des vacances commençait de façon tout à fait innocente : …',
      },
    },
    {
      id: 'base.recipe',
      text: {
        de: 'Man nehme drei Eier, eine Prise Mut und …',
        en: 'Take three eggs, a pinch of courage and …',
        fr: 'Prenez trois œufs, une pincée de courage et…',
      },
    },
    {
      id: 'base.grandma-phone',
      text: {
        de: 'Oma hat sich ein Smartphone gekauft, und seitdem …',
        en: 'Grandma bought a smartphone, and ever since …',
        fr: 'Mamie s’est acheté un smartphone, et depuis…',
      },
    },
    {
      id: 'base.parrot',
      text: {
        de: 'Der Papagei der Nachbarn kann genau einen Satz: …',
        en: 'The neighbours’ parrot knows exactly one sentence: …',
        fr: 'Le perroquet des voisins ne connaît qu’une seule phrase : …',
      },
    },
    {
      id: 'base.manual',
      text: {
        de: 'In der Bedienungsanleitung stand ganz unten, kleingedruckt: …',
        en: 'At the very bottom of the instruction manual, in tiny print, it said: …',
        fr: 'Tout en bas du mode d’emploi, en tout petits caractères, on pouvait lire : …',
      },
    },
    {
      id: 'base.cat-diary',
      text: {
        de: 'Tagebuch einer Katze, Eintrag 47: Heute haben die Menschen schon wieder …',
        en: 'Diary of a cat, entry 47: today the humans once again …',
        fr: 'Journal d’un chat, jour 47 : aujourd’hui, les humains ont encore…',
      },
    },
    {
      id: 'base.lottery',
      text: {
        de: 'Als ich den Lottoschein endlich prüfte, merkte ich, dass …',
        en: 'When I finally checked my lottery ticket, I realised that …',
        fr: 'Quand j’ai enfin vérifié mon ticket de loto, je me suis aperçu que…',
      },
    },
    {
      id: 'base.lost-property',
      text: {
        de: 'Im Fundbüro von Castrop-Rauxel liegt seit Jahren ein Gegenstand, den niemand abholt: …',
        en: 'At the lost property office in Little Snoring, one item has gone unclaimed for years: …',
        fr: 'Aux objets trouvés de Romorantin, un objet attend son propriétaire depuis des années : …',
      },
    },
    {
      id: 'base.lift',
      text: {
        de: 'Der Aufzug blieb zwischen dem vierten und fünften Stock stecken, und plötzlich sagte der Mann neben mir: …',
        en: 'The lift got stuck between the fourth and fifth floors, and suddenly the man next to me said: …',
        fr: 'L’ascenseur s’est bloqué entre le quatrième et le cinquième étage, et soudain l’homme à côté de moi a dit : …',
      },
    },
    {
      id: 'base.invention',
      text: {
        de: 'Meine größte Erfindung war eigentlich ein Unfall: …',
        en: 'My greatest invention was actually an accident: …',
        fr: 'Ma plus grande invention était en fait un accident : …',
      },
    },
    {
      id: 'base.socks',
      text: {
        de: 'Endlich weiß ich, wohin die verschwundenen Socken gehen: …',
        en: 'I finally know where the missing socks go: …',
        fr: 'Je sais enfin où partent les chaussettes disparues : …',
      },
    },
    {
      id: 'base.time-machine',
      text: {
        de: 'Die Zeitmaschine funktionierte, nur leider landete ich im Jahr …',
        en: 'The time machine worked, but unfortunately I ended up in the year …',
        fr: 'La machine à remonter le temps marchait, sauf que j’ai atterri en l’an…',
      },
    },
    {
      id: 'base.pigeon',
      text: {
        de: 'Die Taube auf dem Marktplatz sah mich an, als wüsste sie, dass …',
        en: 'The pigeon in the market square looked at me as if it knew that …',
        fr: 'Le pigeon de la place du marché me regardait comme s’il savait que…',
      },
    },
    {
      id: 'base.phone-voice',
      text: {
        de: '„Bitte legen Sie nicht auf“, sagte die Stimme am Telefon, „es geht um …',
        en: '“Please don’t hang up,” said the voice on the phone, “this is about …',
        fr: '« Surtout, ne raccrochez pas », dit la voix au téléphone, « c’est au sujet de…',
      },
    },
    {
      id: 'base.museum',
      text: {
        de: 'Im Heimatmuseum gibt es eine Vitrine, vor der niemand stehen bleiben darf, weil …',
        en: 'The local museum has one display case nobody is allowed to stop in front of, because …',
        fr: 'Au musée du village, il y a une vitrine devant laquelle personne n’a le droit de s’arrêter, parce que…',
      },
    },
    {
      id: 'base.dog-speaks',
      text: {
        de: 'Eines Morgens räusperte sich unser Hund und sagte: …',
        en: 'One morning our dog cleared its throat and said: …',
        fr: 'Un matin, notre chien s’est raclé la gorge et a dit : …',
      },
    },
    {
      id: 'base.town-sign',
      text: {
        de: 'Am Ortseingang hing über Nacht ein neues Schild: …',
        en: 'Overnight, a new sign appeared at the edge of town: …',
        fr: 'Pendant la nuit, un nouveau panneau est apparu à l’entrée du village : …',
      },
    },
    {
      id: 'base.bakery',
      text: {
        de: 'Statt meiner Brötchen reichte mir die Bäckerin heute über die Theke …',
        en: 'Instead of my usual loaf, the baker handed me …',
        fr: 'Au lieu de ma baguette, la boulangère m’a tendu…',
      },
    },
    {
      id: 'base.superpower',
      text: {
        de: 'Ich habe eine Superkraft, aber sie ist ziemlich nutzlos: …',
        en: 'I have a superpower, but it’s pretty useless: …',
        fr: 'J’ai un super-pouvoir, mais il ne sert pas à grand-chose : …',
      },
    },
    {
      id: 'base.shopping-list',
      text: {
        de: 'Auf dem Einkaufszettel, den ich im Einkaufswagen fand, stand: …',
        en: 'The shopping list I found in my trolley said: …',
        fr: 'Sur la liste de courses que j’ai trouvée dans mon chariot, il y avait : …',
      },
    },
    {
      id: 'base.snail',
      text: {
        de: 'Die Schnecke war seit drei Wochen unterwegs, und heute endlich …',
        en: 'The snail had been on the road for three weeks, and today at last …',
        fr: 'L’escargot était en route depuis trois semaines, et aujourd’hui enfin…',
      },
    },
    {
      id: 'base.stairwell-note',
      text: {
        de: 'Im Treppenhaus hing ein Zettel: „Wer auch immer …',
        en: 'There was a note in the stairwell: “Whoever keeps …',
        fr: 'Un mot était affiché dans le hall de l’immeuble : « À la personne qui…',
      },
    },
    {
      id: 'base.statue',
      text: {
        de: 'Die Statue im Park hat sich bewegt, ich schwöre es, sie hat …',
        en: 'The statue in the park moved, I swear, it …',
        fr: 'La statue du parc a bougé, je le jure, elle a…',
      },
    },
    {
      id: 'base.postman',
      text: {
        de: 'Niemand im Dorf wusste, dass der Briefträger nachts …',
        en: 'Nobody in the village knew that the postman spent his nights …',
        fr: 'Personne au village ne savait que le facteur passait ses nuits à…',
      },
    },
    {
      id: 'base.balloon',
      text: {
        de: 'Der Heißluftballon landete mitten im Schrebergarten von Herrn Pohl, und …',
        en: 'The hot-air balloon landed right in the middle of Mr Higgins’s allotment, and …',
        fr: 'La montgolfière atterrit en plein milieu du potager de monsieur Lebrun, et…',
      },
    },
    {
      id: 'base.tv-show',
      text: {
        de: 'Plötzlich lief im Fernsehen eine Sendung über mich, und der Moderator sagte: …',
        en: 'Suddenly there was a TV programme about me, and the presenter said: …',
        fr: 'Soudain, à la télé, il y avait une émission sur moi, et le présentateur disait : …',
      },
    },
    {
      id: 'base.reflection',
      text: {
        de: 'Mein Spiegelbild hat heute Morgen nicht mitgemacht, sondern lieber …',
        en: 'This morning my reflection refused to copy me and instead …',
        fr: 'Ce matin, mon reflet a refusé de m’imiter et a préféré…',
      },
    },
    {
      id: 'base.inheritance',
      text: {
        de: 'Mein Großonkel hinterließ mir nur eine Kiste mit der Aufschrift: …',
        en: 'My great-uncle left me nothing but a box labelled: …',
        fr: 'Mon grand-oncle ne m’a laissé qu’une caisse portant l’inscription : …',
      },
    },
    {
      id: 'base.forecast',
      text: {
        de: 'Der Wetterbericht für morgen: sonnig, leicht bewölkt, mit vereinzelten Schauern aus …',
        en: 'Tomorrow’s forecast: sunny, a few clouds, with scattered showers of …',
        fr: 'La météo de demain : ensoleillé, quelques nuages, avec des averses éparses de…',
      },
    },
    {
      id: 'base.tuesday',
      text: {
        de: 'Es war ein Dienstag, und das allein hätte mich warnen sollen: …',
        en: 'It was a Tuesday, and that alone should have warned me: …',
        fr: 'C’était un mardi, et rien que ça aurait dû me mettre la puce à l’oreille : …',
      },
    },
    {
      id: 'base.night-bus',
      text: {
        de: 'Im Nachtbus saß ein Pinguin und fragte, ob …',
        en: 'There was a penguin on the night bus, asking whether …',
        fr: 'Dans le bus de nuit, il y avait un pingouin qui demandait si…',
      },
    },
    {
      id: 'base.library',
      text: {
        de: 'In der Bücherei fiel aus einem alten Buch ein Zettel mit der Nachricht: …',
        en: 'At the library, a note fell out of an old book. It said: …',
        fr: 'À la bibliothèque, un papier est tombé d’un vieux livre. Il disait : …',
      },
    },
    {
      id: 'base.garden-gnome',
      text: {
        de: 'Der Gartenzwerg von Familie Krause ist verschwunden. Zurück blieb nur …',
        en: 'The Robinsons’ garden gnome has vanished. All that’s left is …',
        fr: 'Le nain de jardin des Dupuis a disparu. Il ne reste que…',
      },
    },
    {
      id: 'base.alien',
      text: {
        de: 'Der Außerirdische wollte eigentlich nur nach dem Weg zum Bahnhof fragen, aber …',
        en: 'The alien only wanted to ask the way to the station, but …',
        fr: 'L’extraterrestre voulait juste demander le chemin de la gare, mais…',
      },
    },
    {
      id: 'base.whistle',
      text: {
        de: 'Jedes Mal, wenn ich pfeife, passiert in der Nachbarschaft etwas Seltsames: …',
        en: 'Every time I whistle, something strange happens in the neighbourhood: …',
        fr: 'Chaque fois que je siffle, il se passe quelque chose de bizarre dans le quartier : …',
      },
    },
    {
      id: 'base.cake',
      text: {
        de: 'Die Torte für den Backwettbewerb war fast fertig, als …',
        en: 'The cake for the baking contest was almost finished when …',
        fr: 'Le gâteau du concours de pâtisserie était presque terminé quand…',
      },
    },
    {
      id: 'base.old-map',
      text: {
        de: 'Auf dem alten Stadtplan gab es eine Straße, die heute nicht mehr existiert. Sie hieß …',
        en: 'The old town map showed a street that no longer exists. It was called …',
        fr: 'Sur le vieux plan de la ville, il y avait une rue qui n’existe plus. Elle s’appelait…',
      },
    },
    {
      id: 'base.typo',
      text: {
        de: 'Seit dem Tippfehler im Gemeindeblatt heißt unser Dorffest offiziell …',
        en: 'Ever since the typo in the parish newsletter, our village fête has officially been called …',
        fr: 'Depuis la coquille dans le bulletin municipal, notre fête du village s’appelle officiellement…',
      },
    },
    {
      id: 'base.octopus',
      text: {
        de: 'Der Krake im Aquarium hatte offenbar beschlossen, …',
        en: 'The octopus at the aquarium had clearly decided to …',
        fr: 'La pieuvre de l’aquarium avait visiblement décidé de…',
      },
    },
    {
      id: 'base.umbrella',
      text: {
        de: 'Ich habe mir im Zug den falschen Regenschirm geschnappt, und jetzt …',
        en: 'I grabbed the wrong umbrella on the train, and now …',
        fr: 'Dans le train, j’ai pris le mauvais parapluie, et maintenant…',
      },
    },
    {
      id: 'base.radio',
      text: {
        de: 'Mitten im Wunschkonzert unterbrach der Radiosprecher die Musik: „Liebe Hörerinnen und Hörer, wir …',
        en: 'In the middle of the request show, the DJ stopped the music: “Dear listeners, we …',
        fr: 'En pleine émission, l’animateur coupa la musique : « Chers auditeurs, nous…',
      },
    },
    {
      id: 'base.bet',
      text: {
        de: 'Ich habe eine Wette verloren und muss deshalb eine Woche lang …',
        en: 'I lost a bet, so for a whole week I have to …',
        fr: 'J’ai perdu un pari, alors pendant une semaine entière, je dois…',
      },
    },
  ],
};

export const THEME_PACKS: ThemePack[] = [
  {
    id: 'winter',
    name: { de: 'Winter & Weihnachten', en: 'Winter & Christmas', fr: 'Hiver & Noël' },
    inspirations: [
      {
        id: 'winter.doorbell',
        text: {
          de: 'Am Heiligabend klingelte es, und vor der Tür stand …',
          en: 'On Christmas Eve the doorbell rang, and on the doorstep stood …',
          fr: 'Le soir du réveillon, on sonna, et sur le pas de la porte se tenait…',
        },
      },
      {
        id: 'winter.tree',
        text: {
          de: 'Der Weihnachtsbaum hatte dieses Jahr eine eigene Meinung zu …',
          en: 'This year, the Christmas tree had strong opinions about …',
          fr: 'Cette année, le sapin avait un avis bien tranché sur…',
        },
      },
      {
        id: 'winter.mistletoe',
        text: {
          de: 'Unter dem Mistelzweig wartete nicht etwa der Weihnachtsmann, sondern …',
          en: 'Waiting under the mistletoe was not Santa, but …',
          fr: 'Sous le gui, ce n’était pas le père Noël qui attendait, mais…',
        },
      },
      {
        id: 'winter.snowman',
        text: {
          de: 'Am Morgen war der Schneemann im Vorgarten verschwunden. Nur seine Karotte lag noch da, und daneben …',
          en: 'By morning the snowman in the front garden was gone. Only his carrot was left, and next to it …',
          fr: 'Au matin, le bonhomme de neige du jardin avait disparu. Il ne restait que sa carotte, et à côté…',
        },
      },
      {
        id: 'winter.wish-list',
        text: {
          de: 'Auf meinem Wunschzettel stand dieses Jahr nur ein einziger Punkt: …',
          en: 'This year my letter to Father Christmas had only one thing on it: …',
          fr: 'Cette année, ma lettre au père Noël ne contenait qu’une seule chose : …',
        },
      },
      {
        id: 'winter.reindeer',
        text: {
          de: 'Rentier Nummer neun hatte keine Lust mehr und kündigte mit den Worten: …',
          en: 'Reindeer number nine had had enough and handed in its notice with the words: …',
          fr: 'Le neuvième renne en avait assez et démissionna en déclarant : …',
        },
      },
      {
        id: 'winter.biscuits',
        text: {
          de: 'Die Plätzchen von Oma Hildegard schmeckten dieses Jahr irgendwie nach …',
          en: 'This year, Granny Doris’s Christmas biscuits tasted somehow of …',
          fr: 'Cette année, les sablés de Mamie Paulette avaient un drôle de goût de…',
        },
      },
      {
        id: 'winter.sledge',
        text: {
          de: 'Der Schlitten raste den Hügel hinunter, und unten wartete schon …',
          en: 'The sledge hurtled down the hill, and waiting at the bottom was …',
          fr: 'La luge dévalait la pente, et en bas attendait déjà…',
        },
      },
      {
        id: 'winter.resolution',
        text: {
          de: 'Mein Neujahrsvorsatz hielt genau bis zum 2. Januar, 9:14 Uhr, dann …',
          en: 'My New Year’s resolution lasted until exactly 9:14 a.m. on 2 January, when …',
          fr: 'Ma bonne résolution a tenu jusqu’au 2 janvier, 9 h 14 précises, quand…',
        },
      },
      {
        id: 'winter.advent-calendar',
        text: {
          de: 'Hinter dem 24. Türchen des Adventskalenders war keine Schokolade, sondern …',
          en: 'Behind the last door of the Advent calendar there was no chocolate, but …',
          fr: 'Derrière la dernière case du calendrier de l’Avent, pas de chocolat, mais…',
        },
      },
      {
        id: 'winter.jumper',
        text: {
          de: 'Der Weihnachtspulli, den Tante Ilse mir gestrickt hat, kann …',
          en: 'The Christmas jumper Aunt Brenda knitted for me can …',
          fr: 'Le pull de Noël que tata Huguette m’a tricoté sait…',
        },
      },
      {
        id: 'winter.snowed-in',
        text: {
          de: 'Wir waren seit drei Tagen eingeschneit, und langsam fing Onkel Bernd an, …',
          en: 'We’d been snowed in for three days, and Uncle Clive was slowly starting to …',
          fr: 'Nous étions bloqués par la neige depuis trois jours, et tonton Gérard commençait à…',
        },
      },
      {
        id: 'winter.secret-santa',
        text: {
          de: 'Beim Wichteln zog ich ein Geschenk, das sich bewegte. Darin war …',
          en: 'At the Secret Santa, I picked a present that was moving. Inside was …',
          fr: 'Au Secret Santa, j’ai pioché un cadeau qui bougeait. Dedans, il y avait…',
        },
      },
    ],
  },
  {
    id: 'work',
    name: { de: 'Team & Arbeit', en: 'Team & Work', fr: 'Équipe & Boulot' },
    inspirations: [
      {
        id: 'work.ticket',
        text: {
          de: 'Das neue Ticket im System trug den Titel: …',
          en: 'The new ticket in the system was titled: …',
          fr: 'Le nouveau ticket dans le système avait pour titre : …',
        },
      },
      {
        id: 'work.outing',
        text: {
          de: 'Beim Betriebsausflug stellte sich heraus, dass der Bus …',
          en: 'On the company outing, it turned out that the bus …',
          fr: 'Au séminaire d’entreprise, on découvrit que le car…',
        },
      },
      {
        id: 'work.coffee',
        text: {
          de: 'Die Kaffeemaschine im dritten Stock hatte einen Plan: …',
          en: 'The coffee machine on the third floor had a plan: …',
          fr: 'La machine à café du troisième étage avait un plan : …',
        },
      },
      {
        id: 'work.out-of-office',
        text: {
          de: 'Die Abwesenheitsnotiz meiner Kollegin lautete: „Ich bin bis auf Weiteres nicht erreichbar, weil …',
          en: 'My colleague’s out-of-office reply read: “I am away until further notice because …',
          fr: 'La réponse automatique de ma collègue disait : « Je suis absente jusqu’à nouvel ordre, car…',
        },
      },
      {
        id: 'work.printer',
        text: {
          de: 'Der Drucker im Flur druckte plötzlich Seite um Seite mit nur einem Wort: …',
          en: 'The printer in the corridor suddenly started printing page after page with just one word: …',
          fr: 'L’imprimante du couloir s’est mise à imprimer page après page un seul mot : …',
        },
      },
      {
        id: 'work.video-call',
        text: {
          de: 'In der Videokonferenz vergaß der Abteilungsleiter, die Kamera auszuschalten, und alle sahen, wie er …',
          en: 'In the video call, the head of department forgot to turn off his camera, and everyone saw him …',
          fr: 'En visio, le chef de service a oublié de couper sa caméra, et tout le monde l’a vu…',
        },
      },
      {
        id: 'work.office-plant',
        text: {
          de: 'Die Büropflanze, die seit 2009 niemand mehr gießt, hat plötzlich …',
          en: 'The office plant nobody has watered since 2009 has suddenly …',
          fr: 'La plante verte du bureau, que personne n’arrose depuis 2009, a soudain…',
        },
      },
      {
        id: 'work.fridge-note',
        text: {
          de: 'Am Kühlschrank in der Teeküche klebte ein Zettel: …',
          en: 'Stuck to the office fridge was a note: …',
          fr: 'Sur le frigo de la salle de pause, un petit mot disait : …',
        },
      },
      {
        id: 'work.restructuring',
        text: {
          de: 'Nach der Umstrukturierung bestand unsere Abteilung nur noch aus mir und …',
          en: 'After the restructuring, our department consisted of just me and …',
          fr: 'Après la réorganisation, notre service se résumait à moi et…',
        },
      },
      {
        id: 'work.first-day',
        text: {
          de: 'An meinem ersten Arbeitstag zeigte mir der Kollege nicht zuerst den Schreibtisch, sondern …',
          en: 'On my first day, my new colleague didn’t show me my desk first, but …',
          fr: 'Mon premier jour, le collègue ne m’a pas montré mon bureau en premier, mais…',
        },
      },
      {
        id: 'work.password',
        text: {
          de: 'Das neue Passwort musste mindestens zwölf Zeichen, eine Zahl und …',
          en: 'The new password had to contain at least twelve characters, a number and …',
          fr: 'Le nouveau mot de passe devait contenir au moins douze caractères, un chiffre et…',
        },
      },
      {
        id: 'work.flip-chart',
        text: {
          de: 'Am Ende des Workshops stand auf dem Flipchart nur noch: …',
          en: 'At the end of the workshop, all that was left on the flip chart was: …',
          fr: 'À la fin de l’atelier, sur le paperboard, il ne restait que : …',
        },
      },
      {
        id: 'work.night-email',
        text: {
          de: 'Um 3:12 Uhr nachts schickte jemand eine Mail an alle mit dem Betreff: …',
          en: 'At 3:12 a.m., someone sent an email to the whole company with the subject line: …',
          fr: 'À 3 h 12 du matin, quelqu’un a envoyé un mail à toute la boîte avec pour objet : …',
        },
      },
    ],
  },
  {
    id: 'spooky',
    name: { de: 'Grusel & Halloween', en: 'Spooky & Halloween', fr: 'Frissons & Halloween' },
    inspirations: [
      {
        id: 'spooky.basement',
        text: {
          de: 'Im Keller brannte Licht, obwohl seit Jahren niemand …',
          en: 'The light was on in the basement, even though for years nobody had …',
          fr: 'La lumière était allumée à la cave, alors que depuis des années personne n’avait…',
        },
      },
      {
        id: 'spooky.doll',
        text: {
          de: 'Die alte Puppe auf dem Dachboden flüsterte: …',
          en: 'The old doll in the attic whispered: …',
          fr: 'La vieille poupée du grenier chuchota : …',
        },
      },
      {
        id: 'spooky.vacuum',
        text: {
          de: 'Um Mitternacht sprang der Staubsauger von selbst an und …',
          en: 'At midnight, the vacuum cleaner switched itself on and …',
          fr: 'À minuit, l’aspirateur se mit en marche tout seul et…',
        },
      },
      {
        id: 'spooky.pumpkin',
        text: {
          de: 'Der Kürbis auf der Treppe grinste heute breiter als gestern, und …',
          en: 'The pumpkin on the steps was grinning wider than yesterday, and …',
          fr: 'La citrouille sur les marches souriait plus largement qu’hier, et…',
        },
      },
      {
        id: 'spooky.footsteps',
        text: {
          de: 'Über mir waren Schritte zu hören, dabei wohne ich im obersten Stock und …',
          en: 'I heard footsteps above me, even though I live on the top floor and …',
          fr: 'J’entendais des pas au-dessus de moi, alors que j’habite au dernier étage et…',
        },
      },
      {
        id: 'spooky.shy-ghost',
        text: {
          de: 'Das Gespenst von Schloss Wackelstein war leider furchtbar schüchtern und …',
          en: 'The ghost of Wobblestone Castle was, sadly, terribly shy and …',
          fr: 'Le fantôme du château de Tremblemont était malheureusement d’une timidité maladive et…',
        },
      },
      {
        id: 'spooky.fog',
        text: {
          de: 'Als sich der Nebel lichtete, war das Dorf noch da, aber …',
          en: 'When the fog lifted, the village was still there, but …',
          fr: 'Quand le brouillard se leva, le village était toujours là, mais…',
        },
      },
      {
        id: 'spooky.portrait',
        text: {
          de: 'Das alte Porträt im Flur folgte mir nicht mit den Augen, es verdrehte sie, jedes Mal wenn ich …',
          en: 'The old portrait in the hallway didn’t follow me with its eyes; it rolled them every time I …',
          fr: 'Le vieux portrait du couloir ne me suivait pas du regard : il levait les yeux au ciel chaque fois que je…',
        },
      },
      {
        id: 'spooky.witch-recipe',
        text: {
          de: 'Im Rezeptbuch der Hexe stand auf Seite 13 nur: „Vorsicht, niemals …',
          en: 'On page 13 of the witch’s recipe book, it just said: “Careful, never …',
          fr: 'À la page 13 du livre de recettes de la sorcière, il était seulement écrit : « Attention, ne jamais…',
        },
      },
      {
        id: 'spooky.black-cat',
        text: {
          de: 'Die schwarze Katze vom Friedhof saß wieder auf unserem Fensterbrett und hatte im Maul …',
          en: 'The black cat from the churchyard was back on our windowsill, holding in its mouth …',
          fr: 'Le chat noir du cimetière était de nouveau sur le rebord de notre fenêtre, et il tenait dans sa gueule…',
        },
      },
      {
        id: 'spooky.music-box',
        text: {
          de: 'Die Spieluhr vom Flohmarkt spielte eine Melodie, die nur meine Oma kannte, und …',
          en: 'The music box from the car boot sale played a tune only my grandmother knew, and …',
          fr: 'La boîte à musique du vide-grenier jouait un air que seule ma grand-mère connaissait, et…',
        },
      },
      {
        id: 'spooky.steamed-mirror',
        text: {
          de: 'Auf dem beschlagenen Badezimmerspiegel stand eine Nachricht: …',
          en: 'On the steamed-up bathroom mirror, there was a message: …',
          fr: 'Sur le miroir embué de la salle de bains, un message était écrit : …',
        },
      },
      {
        id: 'spooky.bedsheet',
        text: {
          de: 'An Halloween klingelte ein Kind im Bettlakenkostüm, nur dass unter dem Laken …',
          en: 'On Halloween a child in a bedsheet costume rang the bell, except that under the sheet …',
          fr: 'Le soir d’Halloween, un enfant déguisé en fantôme avec un drap a sonné, sauf que sous le drap…',
        },
      },
    ],
  },
  {
    id: 'summer',
    name: { de: 'Sommer & Reisen', en: 'Summer & Travel', fr: 'Été & Voyages' },
    inspirations: [
      {
        id: 'summer.bottle',
        text: {
          de: 'Am Strand fand ich eine Flaschenpost mit nur einem Satz: …',
          en: 'On the beach I found a message in a bottle with just one sentence: …',
          fr: 'Sur la plage, j’ai trouvé une bouteille à la mer avec une seule phrase : …',
        },
      },
      {
        id: 'summer.campsite',
        text: {
          de: 'Der Campingplatzwart hatte ein Geheimnis: …',
          en: 'The campsite warden had a secret: …',
          fr: 'Le gérant du camping cachait un secret : …',
        },
      },
      {
        id: 'summer.suitcase',
        text: {
          de: 'Kurz vor dem Abflug fiel mir auf, dass mein Koffer …',
          en: 'Just before take-off, I noticed that my suitcase …',
          fr: 'Juste avant le décollage, je me suis rendu compte que ma valise…',
        },
      },
      {
        id: 'summer.ice-cream',
        text: {
          de: 'Die Eisdiele am Hafen hatte eine neue Sorte im Angebot: …',
          en: 'The ice-cream parlour by the harbour had a new flavour: …',
          fr: 'Le glacier du port proposait un nouveau parfum : …',
        },
      },
      {
        id: 'summer.sunburn',
        text: {
          de: 'Nach dem ersten Tag am Strand hatte mein Sonnenbrand die Form von …',
          en: 'After the first day at the beach, my sunburn was shaped like …',
          fr: 'Après le premier jour à la plage, mon coup de soleil avait la forme de…',
        },
      },
      {
        id: 'summer.sat-nav',
        text: {
          de: 'Das Navi sagte „Bitte wenden“, und als wir wendeten, standen wir plötzlich …',
          en: 'The sat nav said “Turn around when possible”, and when we did, we suddenly found ourselves …',
          fr: 'Le GPS a dit « Faites demi-tour dès que possible », et quand on l’a fait, on s’est retrouvés…',
        },
      },
      {
        id: 'summer.sandcastle',
        text: {
          de: 'In unsere Sandburg ist über Nacht jemand eingezogen, und zwar …',
          en: 'Overnight, someone moved into our sandcastle, and it was …',
          fr: 'Pendant la nuit, quelqu’un s’est installé dans notre château de sable, et c’était…',
        },
      },
      {
        id: 'summer.towels',
        text: {
          de: 'Um sechs Uhr morgens lag am Pool schon auf jeder Liege ein Handtuch, und auf jedem stand: …',
          en: 'At six in the morning, there was already a towel on every sun lounger by the pool, and each one said: …',
          fr: 'À six heures du matin, il y avait déjà une serviette sur chaque transat de la piscine, et sur chacune était écrit : …',
        },
      },
      {
        id: 'summer.phrasebook',
        text: {
          de: 'Mit meinem Sprachführer wollte ich nur ein Brot bestellen, stattdessen sagte ich wohl: …',
          en: 'I only wanted to order some bread with my phrasebook, but apparently I said: …',
          fr: 'Avec mon guide de conversation, je voulais juste commander du pain, mais apparemment j’ai dit : …',
        },
      },
      {
        id: 'summer.thunderstorm',
        text: {
          de: 'Beim Sommergewitter flüchteten wir in die einzige Hütte weit und breit, und drinnen saß schon …',
          en: 'When the summer storm broke, we ran into the only hut for miles, and already sitting inside was …',
          fr: 'Quand l’orage d’été éclata, on se réfugia dans la seule cabane à des kilomètres, et à l’intérieur était déjà assis…',
        },
      },
      {
        id: 'summer.back-seat',
        text: {
          de: 'Nach sechs Stunden Fahrt kam von der Rückbank zum hundertsten Mal „Sind wir bald da?“, und diesmal antwortete Papa: …',
          en: 'After six hours in the car, the back seat asked “Are we nearly there yet?” for the hundredth time, and this time Dad replied: …',
          fr: 'Après six heures de route, la banquette arrière demanda pour la centième fois « On arrive bientôt ? », et cette fois Papa répondit : …',
        },
      },
      {
        id: 'summer.seagull',
        text: {
          de: 'Eine Möwe klaute mir das Fischbrötchen aus der Hand und kam zehn Minuten später zurück mit …',
          en: 'A seagull snatched my chips right out of my hand and came back ten minutes later with …',
          fr: 'Une mouette m’a volé ma crêpe des mains et elle est revenue dix minutes plus tard avec…',
        },
      },
      {
        id: 'summer.sea-view',
        text: {
          de: 'Unser Hotelzimmer hatte Meerblick, nur leider war das Meer …',
          en: 'Our hotel room had a sea view, but unfortunately the sea …',
          fr: 'Notre chambre d’hôtel avait vue sur la mer, sauf que la mer…',
        },
      },
    ],
  },
  {
    id: 'family',
    name: { de: 'Familie & Freundeskreis', en: 'Family & Friends', fr: 'Famille & Amis' },
    inspirations: [
      {
        id: 'family.aunt',
        text: {
          de: 'Bei jedem Familienfest erzählt Tante Gisela dieselbe Geschichte: …',
          en: 'At every family party, Aunt Maureen tells the same story: …',
          fr: 'À chaque repas de famille, tata Josiane raconte la même histoire : …',
        },
      },
      {
        id: 'family.first-met',
        text: {
          de: 'Als wir uns zum ersten Mal trafen, dachte ich …',
          en: 'When we first met, I thought …',
          fr: 'La première fois qu’on s’est vus, je me suis dit…',
        },
      },
      {
        id: 'family.group-chat',
        text: {
          de: 'Der Familienchat explodierte, als Opa schrieb: …',
          en: 'The family group chat exploded when Grandpa wrote: …',
          fr: 'Le groupe WhatsApp de la famille a explosé quand Papy a écrit : …',
        },
      },
      {
        id: 'family.secret-recipe',
        text: {
          de: 'Omas Geheimrezept für Kartoffelsalat enthält eine Zutat, die niemand errät: …',
          en: 'Nana Pat’s secret trifle recipe has one ingredient nobody ever guesses: …',
          fr: 'La recette secrète du gratin de Mémé Lucienne contient un ingrédient que personne ne devine : …',
        },
      },
      {
        id: 'family.photo-album',
        text: {
          de: 'Im alten Fotoalbum fand ich ein Bild von Opa, auf dem er …',
          en: 'In the old photo album I found a picture of Grandad in which he …',
          fr: 'Dans le vieil album photo, j’ai trouvé une photo de Papy où il…',
        },
      },
      {
        id: 'family.house-rule',
        text: {
          de: 'Regel Nummer eins in unserer Familie lautet: …',
          en: 'Rule number one in our family is: …',
          fr: 'Dans notre famille, la règle numéro un, c’est : …',
        },
      },
      {
        id: 'family.little-brother',
        text: {
          de: 'Mein kleiner Bruder behauptet steif und fest, dass er als Baby …',
          en: 'My little brother swears blind that as a baby he …',
          fr: 'Mon petit frère jure ses grands dieux que, bébé, il…',
        },
      },
      {
        id: 'family.reunion',
        text: {
          de: 'Beim Klassentreffen nach zwanzig Jahren erkannte mich niemand, bis ich …',
          en: 'At the twenty-year school reunion, nobody recognised me until I …',
          fr: 'Aux retrouvailles de la promo, vingt ans après, personne ne m’a reconnu jusqu’à ce que je…',
        },
      },
      {
        id: 'family.birthday-wish',
        text: {
          de: 'Als Papa die Kerzen auf seiner Geburtstagstorte auspustete, wünschte er sich laut …',
          en: 'When Dad blew out the candles on his birthday cake, he wished out loud for …',
          fr: 'Quand Papa a soufflé les bougies de son gâteau d’anniversaire, il a fait un vœu à voix haute : …',
        },
      },
      {
        id: 'family.flatmate',
        text: {
          de: 'Meine Mitbewohnerin hinterlässt mir jeden Morgen einen Zettel. Heute stand drauf: …',
          en: 'My flatmate leaves me a note every morning. Today’s said: …',
          fr: 'Ma coloc me laisse un mot tous les matins. Celui d’aujourd’hui disait : …',
        },
      },
      {
        id: 'family.games-night',
        text: {
          de: 'Der Spieleabend eskalierte, als Tante Uschi behauptete, …',
          en: 'Games night got out of hand when Aunt Linda claimed that …',
          fr: 'La soirée jeux de société a dégénéré quand tata Monique a affirmé que…',
        },
      },
      {
        id: 'family.moving-box',
        text: {
          de: 'Beim Umzug tauchte ein Karton auf, den niemand gepackt haben wollte. Darin …',
          en: 'During the move, a box turned up that nobody remembered packing. Inside …',
          fr: 'Pendant le déménagement, est apparu un carton que personne ne se souvenait d’avoir fait. Dedans…',
        },
      },
      {
        id: 'family.pinky-promise',
        text: {
          de: 'Mit zwölf haben meine beste Freundin und ich uns geschworen, …',
          en: 'When we were twelve, my best friend and I swore that we would …',
          fr: 'À douze ans, ma meilleure amie et moi, on s’est juré de…',
        },
      },
    ],
  },
  {
    id: 'fantasy',
    name: { de: 'Fantasy & Abenteuer', en: 'Fantasy & Adventure', fr: 'Fantasy & Aventure' },
    inspirations: [
      {
        id: 'fantasy.dragon',
        text: {
          de: 'Der Drache war eigentlich ganz nett, nur …',
          en: 'The dragon was actually quite nice, except …',
          fr: 'Le dragon était plutôt gentil, à part…',
        },
      },
      {
        id: 'fantasy.third-door',
        text: {
          de: 'Hinter der dritten Tür des Schlosses lag …',
          en: 'Behind the third door of the castle lay …',
          fr: 'Derrière la troisième porte du château se trouvait…',
        },
      },
      {
        id: 'fantasy.sorceress',
        text: {
          de: 'Die Zauberin hatte nur einen einzigen Fehler gemacht: …',
          en: 'The sorceress had made only one mistake: …',
          fr: 'La magicienne n’avait commis qu’une seule erreur : …',
        },
      },
      {
        id: 'fantasy.map-edge',
        text: {
          de: 'Am Rand der alten Landkarte stand: „Hier wohnen …',
          en: 'At the edge of the old map, someone had written: “Here live …',
          fr: 'Au bord de la vieille carte, quelqu’un avait écrit : « Ici vivent…',
        },
      },
      {
        id: 'fantasy.wand',
        text: {
          de: 'Mein Zauberstab war gebraucht gekauft und hatte deshalb eine Macke: …',
          en: 'My wand was second-hand, so it had a quirk: …',
          fr: 'J’avais acheté ma baguette magique d’occasion, alors elle avait un petit défaut : …',
        },
      },
      {
        id: 'fantasy.troll-bridge',
        text: {
          de: 'Der Troll unter der Brücke verlangte keinen Zoll, sondern …',
          en: 'The troll under the bridge didn’t want a toll, he wanted …',
          fr: 'Le troll sous le pont ne réclamait pas de péage, mais…',
        },
      },
      {
        id: 'fantasy.quest',
        text: {
          de: 'Der König schickte uns auf eine gefährliche Mission: Wir sollten …',
          en: 'The king sent us on a perilous quest: we were to …',
          fr: 'Le roi nous confia une quête périlleuse : nous devions…',
        },
      },
      {
        id: 'fantasy.unicorn',
        text: {
          de: 'Das Einhorn war beleidigt, weil …',
          en: 'The unicorn was sulking because …',
          fr: 'La licorne boudait parce que…',
        },
      },
      {
        id: 'fantasy.talking-sword',
        text: {
          de: 'Das sprechende Schwert hatte schreckliche Angst vor …',
          en: 'The talking sword was terribly afraid of …',
          fr: 'L’épée parlante avait une peur bleue de…',
        },
      },
      {
        id: 'fantasy.potion',
        text: {
          de: 'Der Zaubertrank sollte unsichtbar machen, stattdessen …',
          en: 'The potion was supposed to make me invisible; instead …',
          fr: 'La potion devait me rendre invisible, mais à la place…',
        },
      },
      {
        id: 'fantasy.goblin-market',
        text: {
          de: 'Auf dem Koboldmarkt bezahlt man nicht mit Gold, sondern mit …',
          en: 'At the goblin market you don’t pay with gold, you pay with …',
          fr: 'Au marché des lutins, on ne paie pas en or, mais en…',
        },
      },
      {
        id: 'fantasy.prophecy',
        text: {
          de: 'Die Prophezeiung war eindeutig: Wer den Pfannkuchen wendet, wird …',
          en: 'The prophecy was clear: whoever flips the pancake shall …',
          fr: 'La prophétie était formelle : celui qui fera sauter la crêpe…',
        },
      },
      {
        id: 'fantasy.apprentice',
        text: {
          de: 'An meinem ersten Tag als Zauberlehrling sollte ich nur den Turm fegen, aber der Besen …',
          en: 'On my first day as a wizard’s apprentice I was only meant to sweep the tower, but the broom …',
          fr: 'Pour mon premier jour d’apprenti sorcier, je devais juste balayer la tour, mais le balai…',
        },
      },
    ],
  },
];

export function findThemePack(id: string | null | undefined): ThemePack | undefined {
  if (!id) return undefined;
  return THEME_PACKS.find((p) => p.id === id);
}

/** Inspirations to draw from: the chosen theme pack, otherwise the base set. */
export function inspirationPool(themePackId: string | null | undefined): Inspiration[] {
  return (findThemePack(themePackId) ?? BASE_SET).inspirations;
}

export function findInspiration(id: string): Inspiration | undefined {
  for (const pack of [BASE_SET, ...THEME_PACKS]) {
    const hit = pack.inspirations.find((i) => i.id === id);
    if (hit) return hit;
  }
  return undefined;
}
