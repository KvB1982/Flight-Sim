// Flugsimulator – die Zahlen der Flugzeuge.
// Alles in Metern, Kilogramm, Sekunden und Bogenmaß. Die Namen sind ausgedacht.
// Die Werte der Lerche 172 sind einem kleinen viersitzigen Schulflugzeug nachempfunden und geschätzt:
// Abgestimmt wurde so lange, bis im Rechen-Test (tools/flugtest.mjs) die bekannten Zahlen herauskamen.

export const KN = 0.514444;        // 1 Knoten in Metern pro Sekunde
export const FT = 0.3048;          // 1 Fuß in Metern
export const GRAD = Math.PI / 180;

export const FLUGZEUGE = {
  lerche: {
    name: 'Lerche 172',
    // ---- Gewicht
    leer: 800,            // Flugzeug ohne Sprit, mit Pilot (kg)
    zuladung: 150,        // Mitflieger und Gepäck (kg)
    tank: 150,            // voller Tank (kg)
    traeg: [1825, 2667, 1285],   // Trägheit beim Nicken, Gieren, Rollen: je größer, desto träger dreht es sich
    // ---- Flügel
    flaeche: 16.2,        // Flügelfläche (m²)
    spann: 11.0,          // Spannweite (m)
    tiefe: 1.49,          // Flügeltiefe (m)
    // ---- Auftrieb: steigt mit dem Anstellwinkel, bis die Strömung abreißt
    ca0: 0.31, caAnstieg: 5.14, caMax: 1.75,
    caKlappe: 0.55, caMaxKlappe: 0.62,       // so viel bringen voll ausgefahrene Klappen
    // ---- Widerstand
    cw0: 0.028, cwK: 0.062, cwKlappe: 0.04,
    // ---- Stabilität und Ruder (wie stark das Flugzeug auf Schräganströmung, Drehen und Ruder antwortet)
    cm0: -0.015, cmAnstell: -0.89, cmDreh: -12.4, cmAnstellTempo: -5.2, cmRuder: 1.28, cmKlappe: -0.04,
    clSchiebe: -0.089, clRoll: -0.47, clGier: 0.096, clQuer: 0.178, clSeite: 0.0147,
    cnSchiebe: 0.065, cnRoll: -0.03, cnGier: -0.099, cnQuer: -0.053, cnSeite: 0.0657,
    cySchiebe: -0.31, cySeite: 0.187,
    ruderMax: { hoehe: 0.44, quer: 0.30, seite: 0.282 },   // größter Ausschlag der Ruder (Seitenruder 16° wie im Typenblatt des Vorbilds)
    // Trimmung: f.trimm −1 … +1 verstellt das Höhenruder um trimmMitte ± trimmWeg. Ganz kopflastig (−1) fliegt die Lerche
    // losgelassen etwa 135 kn, ganz schwanzlastig (+1) etwa 55 kn – langsamer als bis kurz vor den Abriss lässt sie sich nicht trimmen.
    trimmMitte: 0.0739, trimmWeg: 0.0701,
    // Bei viel Fahrt drückt die Luft so fest aufs Höhenruder, dass die Hand es nicht mehr ganz ausschlagen kann:
    // über ruderWeichAb (m/s angezeigte Fahrt) schrumpft der Ausschlag mit dem Quadrat des Tempos
    ruderWeichAb: 36,
    // Auch das Seitenruder wird bei Fahrt schwer: über seiteWeichAb (m/s, etwa 70 Knoten) schafft der Fuß nicht mehr den ganzen Weg,
    // bei 100 Knoten noch ein Drittel, bei 120 ein Fünftel. Langsam (Start, Anflug, Seitenwind-Landung, Trudeln) bleibt der volle Ausschlag.
    // Das ist stärker als beim Vorbild und mit Absicht so: Ohne Kraft im Pedal tritt man im Spiel sonst viel zu weit.
    seiteWeichAb: 36, seiteWeichHoch: 3,
    // ---- Motor und Propeller
    leistung: 120000,     // Watt bei Vollgas am Boden (etwa 160 PS)
    propGut: 0.83, propV0: 28,     // Der Propeller zieht im Stand am stärksten und bei Tempo schwächer
    propDreh: 0.13,       // Bei Vollgas und wenig Tempo zieht die Nase nach links (Hebelarm in m)
    leerlauf: 600, vollDreh: 2700,
    verbrauch: 0.011,     // kg Sprit pro Sekunde bei Vollgas
    // ---- Klappen: vier Stufen
    klappen: [0, 10, 20, 30], klappenTempo: 0.2,     // 0.2 = fünf Sekunden für den ganzen Weg
    // ---- Fahrwerk: wo die Räder sitzen [links, oben, vorn] vom Schwerpunkt aus
    raeder: [
      { ort: [0, -1.1, 1.45], feder: 38000, daempf: 3200, lenkt: true },
      { ort: [1.3, -1.1, -0.35], feder: 52000, daempf: 4600, bremst: true },
      { ort: [-1.3, -1.1, -0.35], feder: 52000, daempf: 4600, bremst: true }
    ],
    // Reifen: Sie halten seitlich wie eine Bürste. reifenHart = wie steif (pro Newton Last und Meter), reifenLang = nach so vielen
    // Metern Rollen hat sich der Reifen neu ausgerichtet, reifenHalt = so viel seiner Last kann er höchstens seitlich halten.
    // Zusammen heißt das: Bei etwa 7° schräg zur Fahrtrichtung fängt der Reifen an zu rutschen, und im Stand hält er wirklich fest.
    reifenHart: 40, reifenLang: 0.3, reifenHalt: 0.85, reifenDaempf: 1.5,
    // Der Sporn unter dem Heck: Setzt er leicht auf, kratzt er nur über die Bahn. Erst ein harter Schlag ist ein Bruch.
    sporn: { ort: [0, 0.1, -5.0], feder: 60000, daempf: 5000, bruchAb: 2.0 },
    // Stellen, die den Boden nicht berühren dürfen
    huelle: [['Flügel', 5.5, 0.75, 0], ['Flügel', -5.5, 0.75, 0], ['Propeller', 0, -0.75, 1.95], ['Rumpf', 0, -0.6, 0]],
    // ---- Festigkeit: So viel hält das Flugzeug aus (das 1,5-Fache dessen, was das Handbuch des Vorbilds erlaubt: +3,8 g, −1,52 g, mit Klappen +3,0 g)
    trudel: 1,            // wie stark die abgerissenen Flügel das Flugzeug ins Trudeln drehen (0 = gar nicht)
    lastMax: 5.7, lastMin: -2.3, lastMaxKlappen: 4.5,
    // ---- Zahlen für den Piloten (in Knoten), stehen auch auf dem Fahrtmesser
    v: { abriss0: 37, abriss: 48, abheben: 55, steigen: 74, gleiten: 68, anflug: 65, klappenMax: 85, normalMax: 129, nie: 163 },
    auge: [0.25, 0.42, 0.05],    // wo der Kopf des Piloten ist
    // ---- Für den Flugplan: Reisetempo auf dem Fahrtmesser (kn), Verbrauch (Liter je Stunde), Steigen (ft/min) mit steigTempo.
    // An der Lerche nachgemessen (künstlicher Pilot, tools/ueberland.mjs)
    reise: { tempo: 100, verbrauch: 35, rollen: 3, reserve: 30, steigen: 700, steigTempo: 78, steigVerbrauch: 50, anflugVerbrauch: 22 },
    // Trimmung und Gas für jedes Stück eines Flugplans (tools/trimm.mjs), zum Springen im Flug und für Starts in der Luft; nick in Grad
    lagen: { steig: { gas: 1, trimm: -0.18, nick: 9 }, reise: { gas: 0.81, trimm: -0.72, nick: 0.8 }, sink: { gas: 0.5, trimm: -0.72, nick: -2.5 }, k30: { gas: 0.64, trimm: -0.33, nick: -2.3 },
      k20: { gas: 0.62, trimm: -0.37, nick: 1 }, k20sink: { gas: 0.5, trimm: -0.37, nick: -1.7 }, k10: { gas: 0.66, trimm: -0.42, nick: 2 }, k10sink: { gas: 0.45, trimm: -0.42, nick: -1.5 },
      runde: { gas: 0.73, trimm: -0.45, nick: 2.5 }, rundeSink: { gas: 0.5, trimm: -0.45, nick: -1 } },
    trimmStart: -0.35,           // so steht die Trimmung beim Start auf der Bahn
    autopilot: { langsam: 58, tempo: [60, 120] },      // Knoten: langsamer lässt er das Flugzeug nicht werden; diese Tempi kann man einstellen
    wahl: 'Lerche 172', kurz: 'Langsam, gutmütig, die Räder sind immer unten.',      // Name und Satz im Menü
    tempoMal: 1                  // so viel schneller als die Lerche fliegt man den Anflug (Tempo-Zahlen in anflug.js, Landenote, Autopilot)
  }
};
// Der Bussard 36: ein schnelles Reiseflugzeug für vier Leute, Tiefdecker mit Einziehfahrwerk (Karriere, Station 3). Name und Form sind ausgedacht,
// die Größenordnung passt zu bekannten Reiseflugzeugen mit 285 PS. Was hier nicht steht, ist wie bei der Lerche: Er antwortet auf die Ruder also
// ganz ähnlich, nur schwerer, schneller und mit langem Atem. Abgestimmt mit tools/bussard.mjs.
FLUGZEUGE.bussard = { ...FLUGZEUGE.lerche,
  name: 'Bussard 36', leer: 1130, zuladung: 180, tank: 200, traeg: [2650, 4300, 2500],
  flaeche: 16.8, spann: 10.4, tiefe: 1.66, ca0: 0.26, caMax: 1.52, caMaxKlappe: 0.58, cw0: 0.0205, cwK: 0.058, cwKlappe: 0.042,
  leistung: 212000, propGut: 0.85, propV0: 38, propDreh: 0.11, verbrauch: 0.0185, leerlauf: 600, vollDreh: 2700,
  ruderWeichAb: 45, seiteWeichAb: 43, clRoll: -0.5,
  // Einziehfahrwerk: cwFahrwerk = so viel mehr Widerstand, solange es draußen ist; ganz ein- oder ausgefahren in 1/fahrwerkTempo Sekunden;
  // schneller als v.fahrwerkMax soll man es nicht bewegen (das Spiel warnt nur)
  fahrwerkEin: true, cwFahrwerk: 0.012, fahrwerkTempo: 0.2,
  raeder: [
    { ort: [0, -1.15, 1.75], feder: 52000, daempf: 5000, lenkt: true },
    { ort: [1.6, -1.15, -0.42], feder: 78000, daempf: 7600, bremst: true },
    { ort: [-1.6, -1.15, -0.42], feder: 78000, daempf: 7600, bremst: true }
  ],
  sporn: { ort: [0, 0.05, -5.1], feder: 80000, daempf: 7000, bruchAb: 2.0 },
  huelle: [['Flügel', 5.2, -0.05, 0], ['Flügel', -5.2, -0.05, 0], ['Propeller', 0, -0.86, 2.35], ['Bauch', 0, -0.55, 0]],
  v: { abriss0: 45, abriss: 55, abheben: 68, steigen: 92, gleiten: 90, anflug: 78, klappenMax: 120, normalMax: 165, nie: 196, fahrwerkMax: 140 },
  reise: { tempo: 140, verbrauch: 58, rollen: 4, reserve: 30, steigen: 1000, steigTempo: 95, steigVerbrauch: 84, anflugVerbrauch: 36 },
  lagen: { steig: { gas: 1, trimm: -0.31, nick: 8.4 }, reise: { gas: 0.84, trimm: -0.89, nick: 0 }, sink: { gas: 0.66, trimm: -0.88, nick: -2.1 }, k30: { gas: 0.69, trimm: -0.45, nick: -2.9 },
    k20: { gas: 0.78, trimm: -0.42, nick: 0.8 }, k20sink: { gas: 0.62, trimm: -0.43, nick: -1.9 }, k10: { gas: 0.8, trimm: -0.38, nick: 2 }, k10sink: { gas: 0.59, trimm: -0.37, nick: -0.3 },
    runde: { gas: 0.77, trimm: -0.4, nick: 2.8 }, rundeSink: { gas: 0.62, trimm: -0.4, nick: 0 } },
  trimmStart: -0.35, autopilot: { langsam: 70, tempo: [70, 165] },
  tempoMal: 1.2, wahl: 'Bussard 36', lizenz: 'bussard',
  kurz: 'Schnell und mit Einziehfahrwerk: Räder rein und raus mit Umschalt + F oder dem Knopf „Räder“. Abheben mit 68 kn, Endanflug 78 bis 84 kn.',
  schild: ['BUSSARD 36', 'Lerchenwerke · Reiseflugzeug', 'RÄDER AUS- UND EINFAHREN: HÖCHSTENS 140 KN', 'KLAPPEN: HÖCHSTENS 120 KN', 'KEIN KUNSTFLUG – KEIN TRUDELN']
};
// Der Habicht 58: zweimotorig, sechs Plätze (Karriere, Berufspilot). Wie der Bussard, nur schwerer; motoren = Abstand der beiden Motoren von der Mitte (m, + = links).
// vEin = langsamer reicht das Seitenruder bei einem ausgefallenen Motor nicht mehr (rote Marke im Fahrtmesser), vEinSteig = so steigt er mit einem Motor am besten.
FLUGZEUGE.habicht = { ...FLUGZEUGE.bussard,
  name: 'Habicht 58', leer: 1750, zuladung: 280, tank: 380, traeg: [5200, 9000, 6200],
  flaeche: 18.5, spann: 11.5, tiefe: 1.7, cw0: 0.0245, cwK: 0.052, cwKlappe: 0.045,
  motoren: [1.78, -1.78], leistung: 404000, trimmMitte: 0.058, propDreh: 0.03, verbrauch: 0.036,
  ruderWeichAb: 50, seiteWeichAb: 52, cwFahrwerk: 0.014,
  raeder: [
    { ort: [0, -1.2, 2.05], feder: 90000, daempf: 9000, lenkt: true },
    { ort: [1.75, -1.2, -0.45], feder: 130000, daempf: 13000, bremst: true },
    { ort: [-1.75, -1.2, -0.45], feder: 130000, daempf: 13000, bremst: true }
  ],
  huelle: [['Flügel', 5.75, 0, 0], ['Flügel', -5.75, 0, 0], ['Propeller', 1.78, -0.9, 1.3], ['Propeller', -1.78, -0.9, 1.3], ['Bauch', 0, -0.6, 0]],
  v: { abriss0: 58, abriss: 67, abheben: 82, steigen: 105, gleiten: 105, anflug: 92, klappenMax: 130, normalMax: 185, nie: 215, fahrwerkMax: 150, vEin: 75, vEinSteig: 100 },
  reise: { tempo: 160, verbrauch: 105, rollen: 7, reserve: 30, steigen: 1200, steigTempo: 110, steigVerbrauch: 165, anflugVerbrauch: 65 },
  lagen: { steig: { gas: 1, trimm: -0.06, nick: 9 }, reise: { gas: 0.84, trimm: -0.6, nick: 0.3 }, sink: { gas: 0.68, trimm: -0.6, nick: -1.5 }, k30: { gas: 0.65, trimm: -0.18, nick: -2.7 },
    k20: { gas: 0.81, trimm: -0.14, nick: 1.3 }, k20sink: { gas: 0.62, trimm: -0.19, nick: -2.1 }, k10: { gas: 0.78, trimm: -0.14, nick: 2.1 }, k10sink: { gas: 0.62, trimm: -0.17, nick: -0.8 },
    runde: { gas: 0.8, trimm: -0.21, nick: 2.6 }, rundeSink: { gas: 0.63, trimm: -0.21, nick: 0.4 } },
  trimmStart: -0.1, autopilot: { langsam: 85, tempo: [85, 190] }, tempoMal: 1.42, wahl: 'Habicht 58', lizenz: 'habicht',
  kurz: 'Zwei Motoren, sechs Plätze, noch schneller. Räder: Umschalt + F oder Knopf „Räder“. Abheben mit 82 kn, Endanflug 92 bis 99 kn. Fällt ein Motor aus, nie langsamer als 75 kn.',
  schild: ['HABICHT 58', 'Lerchenwerke · zweimotorig', 'RÄDER HÖCHSTENS 150 KN · KLAPPEN 130 KN', 'EIN MOTOR: NIE LANGSAMER ALS 75 KN', 'EIN MOTOR: BESTES STEIGEN MIT 100 KN']
};
// Der Reiher 72: Verkehrsflugzeug mit zwei Propeller-Turbinen und 72 Sitzen (Stufe 8, Linie). Dasselbe Muster, das als anderer Verkehr herumfliegt.
// Gut 20 Tonnen: Er reagiert träge und braucht lange, bis er schneller oder langsamer wird. Landen kann er nur auf langen Bahnen (bahnMin, Meter).
// cockpit = so weit vor und über dem Schwerpunkt sitzt die Kabine der Piloten; linie = Verkehrs-Cockpit (js/cockpitlinie.js); heimat = von diesem Platz aus startet der freie Flug; turbine = kein Kolbenmotor, das Gas kommt mit Verzögerung.
FLUGZEUGE.reiher = { ...FLUGZEUGE.habicht,
  name: 'Reiher 72', leer: 13500, zuladung: 5800, tank: 5000, traeg: [340000, 520000, 230000],
  flaeche: 61, spann: 27, tiefe: 2.3, ca0: 0.42, caMax: 1.72, caKlappe: 1.0, caMaxKlappe: 1.0, cw0: 0.031, cwK: 0.034, cwKlappe: 0.055, cwFahrwerk: 0.018,
  motoren: [3.95, -3.95], leistung: 4200000, propGut: 0.86, propV0: 60, propDreh: 0.02, verbrauch: 0.32, leerlauf: 420, vollDreh: 1200, turbine: true, linie: true,
  cmRuder: 1.9, cmDreh: -24, cnGier: -0.16, cnSeite: 0.1, trimmMitte: 0.07, trimmWeg: 0.062, propBremse: 4.8, ruderWeichAb: 75, seiteWeichAb: 75, fahrwerkTempo: 0.14, klappenTempo: 0.1,
  raeder: [
    { ort: [0, -2.35, 10.2], feder: 110000, daempf: 20000, lenkt: true },
    { ort: [2.05, -2.35, -0.35], feder: 620000, daempf: 82000, bremst: true },
    { ort: [-2.05, -2.35, -0.35], feder: 620000, daempf: 82000, bremst: true }
  ],
  sporn: { ort: [0, -0.35, -9.6], feder: 900000, daempf: 90000, bruchAb: 2.0 },
  huelle: [['Flügel', 13.4, 1.5, 0.5], ['Flügel', -13.4, 1.5, 0.5], ['Propeller', 3.95, -0.7, 3], ['Propeller', -3.95, -0.7, 3], ['Bauch', 0, -1.35, 0]],
  lastMax: 4.2, lastMin: -1.6, lastMaxKlappen: 3.2,
  v: { abriss0: 86, abriss: 107, abheben: 110, steigen: 150, gleiten: 140, anflug: 110, klappenMax: 160, normalMax: 215, nie: 250, fahrwerkMax: 170, vEin: 100, vEinSteig: 130 },
  reise: { tempo: 200, verbrauch: 860, rollen: 40, reserve: 30, steigen: 1300, steigTempo: 155, steigVerbrauch: 1500, anflugVerbrauch: 640 },
  lagen: { steig: { gas: 1, trimm: -0.35, nick: 7.6 }, reise: { gas: 0.78, trimm: -0.85, nick: 1.2 }, sink: { gas: 0.52, trimm: -0.83, nick: -1.1 }, k30: { gas: 0.53, trimm: -0.25, nick: 0.2 },
    k20: { gas: 0.68, trimm: -0.21, nick: 3.6 }, k20sink: { gas: 0.48, trimm: -0.21, nick: 1.4 }, k10: { gas: 0.7, trimm: -0.13, nick: 5.2 }, k10sink: { gas: 0.47, trimm: -0.13, nick: 3.3 },
    runde: { gas: 0.72, trimm: -0.18, nick: 6.3 }, rundeSink: { gas: 0.5, trimm: -0.18, nick: 4 } },
  trimmStart: 0, klappenStart: 1, autopilot: { langsam: 112, tempo: [110, 220] }, tempoMal: 1.7, wahl: 'Reiher 72', lizenz: 'reiher', bahnMin: 1700, cockpit: [0, 0.03, 10.1], auge: [0.25, 0.75, 9.95], heimat: 'muenchen',
  kurz: 'Verkehrsflugzeug mit 72 Sitzen und zwei Turbinen. Schwer und träge: alles früh machen. Abheben mit 110 kn, Endanflug 110 bis 118 kn, nur auf den großen Flughäfen.',
  schild: ['REIHER 72', 'Lerchenwerke · Verkehrsflugzeug', 'RÄDER HÖCHSTENS 170 KN · KLAPPEN 160 KN', 'EIN MOTOR: NIE LANGSAMER ALS 100 KN', 'EIN MOTOR: BESTES STEIGEN MIT 130 KN']
};
// Der Kranich 320: Mittelstrecken-Jet mit zwei Düsen und 174 Sitzen (Stufe 9). 60 Tonnen, 250 Knoten im Reiseflug, 135 im Endanflug.
// duese = Düsentriebwerke statt Propeller: Der Schub bleibt auch bei Tempo fast gleich (großes propV0), eine tote Düse bremst nur wenig.
// stoerklappen = nach dem Aufsetzen klappen Bremsklappen auf den Flügeln hoch, und beim Bremsen hilft der Umkehrschub (Newton).
// computer = Flugcomputer: Der Autopilot kann den ganzen Flugplan abfliegen; landung = er kann mit dem ILS auch selbst landen.
FLUGZEUGE.kranich = { ...FLUGZEUGE.reiher,
  name: 'Kranich 320', leer: 42500, zuladung: 13000, tank: 15000, traeg: [3200000, 4300000, 1400000],
  flaeche: 122.6, spann: 34, tiefe: 4.2, ca0: 0.28, caMax: 1.20, caKlappe: 0.75, caMaxKlappe: 0.98, cw0: 0.0215, cwK: 0.043, cwKlappe: 0.062, cwFahrwerk: 0.019,
  motoren: [5.95, -5.95], leistung: 32500000, propGut: 0.86, propV0: 130, propDreh: 0, propBremse: 0.25, duese: true, verbrauch: 2.2, stoerklappen: 70000, bremsMal: 0.26,
  cmRuder: 1.7, cmDreh: -26, cnGier: -0.18, cnSeite: 0.1, cnSchiebe: 0.10, cySeite: 0.12, trimmMitte: 0.07, trimmWeg: 0.07, ruderWeichAb: 95, seiteWeichAb: 92, fahrwerkTempo: 0.12, klappenTempo: 0.08,
  raeder: [
    { ort: [0, -3.97, 12.25], feder: 300000, daempf: 60000, lenkt: true },
    { ort: [3.8, -3.97, -0.75], feder: 1900000, daempf: 260000, bremst: true },
    { ort: [-3.8, -3.97, -0.75], feder: 1900000, daempf: 260000, bremst: true }
  ],
  sporn: { ort: [0, -1.45, -12.6], feder: 2500000, daempf: 260000, bruchAb: 2.0 },
  huelle: [['Flügel', 16.6, 0.7, -4], ['Flügel', -16.6, 0.7, -4], ['Triebwerk', 5.95, -3.25, 4.5], ['Triebwerk', -5.95, -3.25, 4.5], ['Bauch', 0, -2.2, 0]],
  lastMax: 3.75, lastMin: -1.5, lastMaxKlappen: 3.0,
  v: { abriss0: 114, abriss: 130, abheben: 142, steigen: 210, gleiten: 210, anflug: 136, klappenMax: 200, normalMax: 320, nie: 350, fahrwerkMax: 240, vEin: 110, vEinSteig: 170 },
  reise: { tempo: 250, verbrauch: 3300, rollen: 250, reserve: 30, steigen: 2200, steigTempo: 210, steigVerbrauch: 9000, anflugVerbrauch: 3000, sinken: 1500 },
  lagen: { steig: { gas: 1, trimm: -0.31, nick: 7.7 }, reise: { gas: 0.55, trimm: -0.6, nick: 1.9 }, sink: { gas: 0.18, trimm: -0.57, nick: 0.2 }, k30: { gas: 0.42, trimm: 0.24, nick: 2.6 },
    k20: { gas: 0.55, trimm: 0.2, nick: 6 }, k20sink: { gas: 0.36, trimm: 0.22, nick: 3.9 }, k10: { gas: 0.52, trimm: 0.12, nick: 7 }, k10sink: { gas: 0.32, trimm: 0.19, nick: 4.8 },
    runde: { gas: 0.5, trimm: 0.05, nick: 7.2 }, rundeSink: { gas: 0.3, trimm: 0.08, nick: 5 } },
  trimmStart: 0, klappenStart: 1, autopilot: { langsam: 132, tempo: [135, 300], steigen: 2000, hoch: 25000 }, tempoMal: 2.1, landeMal: 2.3,
  // die große Runde um den Flughafen (Bedeutung: rundeFuer in anflug.js) und das kleinste Tempo je Klappenstufe für den Flugcomputer
  runde: { hoch: 2000, ab: 5000, vor: 11000, nach: 3500, eben: 13, einflug: 3500, quer: 3000, lauf: 1200, steigen: 2200, raus: 5 }, minTempo: [190, 165, 148, 137], wahl: 'Kranich 320', lizenz: 'kranich', bahnMin: 2200, cockpit: [0, 0.30, 14.6], auge: [0.53, 1.08, 14.55], heimat: 'muenchen', computer: true, landung: true,
  kurz: 'Mittelstrecken-Jet mit 174 Sitzen. Schnell und schwer: Er braucht viele Kilometer zum Langsamwerden. Abheben mit 142 kn, Endanflug 136 bis 142 kn, Bahnen ab 2200 m.',
  schild: ['KRANICH 320', 'Lerchenwerke · Mittelstrecke', 'RÄDER HÖCHSTENS 240 KN · KLAPPEN 200 KN', 'EIN TRIEBWERK: NIE LANGSAMER ALS 110 KN', 'EIN TRIEBWERK: BESTES STEIGEN MIT 170 KN']
};
// Welches Muster gehört zu einem Flugplan? (ohne Angabe die Lerche)
export const musterVon = plan => FLUGZEUGE[plan && plan.flugzeug] || FLUGZEUGE.lerche;
// So viele Liter passen in den Tank (ein Liter Flugbenzin wiegt 0,72 kg)
export const literVoll = art => Math.floor((FLUGZEUGE[art] || FLUGZEUGE.lerche).tank / 0.72);
