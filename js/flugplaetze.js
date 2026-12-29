// Flugsimulator – was auf jedem der sechs Flugplätze steht (nur Zahlen, ohne three.js).
//
// Jeder Platz wird in seinem eigenen Maß beschrieben: x = Meter links (+) oder rechts (−) von der Mittellinie der Bahn,
// z = Meter hinter dem Bahnanfang. Die Häuser stehen alle rechts der Bahn (x kleiner als −145), mit der Vorderseite zur
// Bahn hin (nach +x). w = Größe in x (Tiefe), l = Größe in z (Breite), h = Wandhöhe.
// Davor bleibt frei, was das Spiel zum Rollen braucht: Rollweg (x −45), Vorfeld (x −140 bis −70) und dein Parkplatz.
//
// Die Plätze gibt es wirklich (Lage und Bahn ungefähr). Was dort steht, ist den echten Plätzen nur NACHEMPFUNDEN:
// Augsburg mit Abfertigung, Turm, großen Hallen und Feuerwehr; Oberschleißheim mit der alten Flugwerft und einer
// Glashalle fürs Museum; Vogtareuth mit einer Reihe kleiner Hallen und Gaststätte; Königsdorf und Ohlstadt als
// Segelflugplätze mit Winde, Anhängern und Zelten. Namen auf Schildern sind die Ortsnamen, alles andere ist ausgedacht.
//
// Arten: halle, turm, heim, terminal, werft, feuerwehr, reihe (Reihe kleiner Hallen), tanke, parkplatz, boden,
// flugzeug (typ: lerche, segler, schlepper, jet, heli, doppel), auto, feuerauto, winde, anhaenger, zelt, wohnwagen,
// schirm, baum, tanne, hpad, modell (Häuser und Sachen aus dem Reitturnier), lichter (Anflug-Lichter vor der Bahn).
// name = steht auf der Flugplatzkarte. haus = wird auf der Flugplatzkarte als Haus gemalt.

// fester Zufall, damit jeder Platz jedes Mal gleich aussieht
export const zufall = saat => { let s = saat >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

// eine Reihe Bäume zwischen zwei Punkten (etwas durcheinander)
function baumreihe(L, x0, z0, x1, z1, n, r, tannen = 0.4) {
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0.5;
    L.push({ art: r() < tannen ? 'tanne' : 'baum', x: x0 + (x1 - x0) * t + (r() - 0.5) * 6, z: z0 + (z1 - z0) * t + (r() - 0.5) * 6, h: 9 + r() * 8 });
  }
}
// Lerchen auf dem Vorfeld: Nase zur Bahn, mindestens 20 m neben deinem eigenen Parkplatz
function lerchen(L, Vz, xs, zs, lacke) { zs.forEach((dz, i) => L.push({ art: 'flugzeug', typ: 'lerche', x: xs, z: Vz + dz, d: Math.PI / 2 + (i % 2 ? 0.08 : -0.06), lack: lacke[i % lacke.length] })); }

const PLAN = {
  // Heimatplatz: Flugschule, Halle mit rundem Dach, kleiner Turm, Vereinsheim mit Terrasse, Tankstelle
  lerchenfeld(Vz, r) {
    const L = [];
    L.push({ art: 'boden', x: -152, z: Vz + 25, w: 14, l: 44, farbe: 0x8a8c8e });
    L.push({ art: 'halle', x: -176, z: Vz + 25, w: 34, l: 42, h: 8, dach: 'bogen', farbe: 0xdfe3e6, tor: 0xc9d2da, schild: 'LERCHENFELD', haus: true, name: 'Halle 1' });
    L.push({ art: 'halle', x: -170, z: Vz - 30, w: 26, l: 28, h: 6.5, dach: 'sattel', farbe: 0xe8e4da, dachFarbe: 0x8d3b2f, tor: 0x7d93a8, haus: true, name: 'Halle 2' });
    L.push({ art: 'heim', x: -166, z: Vz - 78, w: 14, l: 26, farbe: 0xf4f1e8, dachFarbe: 0x3f4f63, dach: 'flach', eg: 'glas', schild: 'FLUGSCHULE', haus: true, name: 'Flugschule' });
    L.push({ art: 'turm', x: -125, z: Vz - 64, h: 13, haus: true, name: 'Turm' });
    L.push({ art: 'heim', x: -166, z: Vz + 82, w: 13, l: 20, farbe: 0xf2e6cf, dachFarbe: 0xa8432f, schild: 'ZUR LERCHE', terrasse: true, haus: true, name: 'Vereinsheim' });
    L.push({ art: 'tanke', x: -112, z: Vz + 76, name: 'Tankstelle' });
    L.push({ art: 'boden', x: -112, z: Vz + 76, w: 26, l: 22, farbe: 0x55585c });
    L.push({ art: 'parkplatz', x: -222, z: Vz - 30, w: 28, l: 66, autos: 12 });
    L.push({ art: 'boden', x: -500, z: Vz - 30, w: 530, l: 7, farbe: 0x56595d });
    lerchen(L, Vz, -120, [24, 37, 50, -24, -37], ['rot', 'gelb', 'blau', 'gruen', 'schule']);
    L.push({ art: 'flugzeug', typ: 'schlepper', x: -150, z: Vz + 58, d: Math.PI / 2 + 0.3, farbe: 0xd8352a });
    L.push({ art: 'modell', modell: 'pavillon', farbe: 'weiss', x: -150, z: Vz + 98, d: 0, mal: 1.4 });
    baumreihe(L, -200, Vz - 120, -200, Vz + 130, 14, r);
    baumreihe(L, -250, Vz + 10, -250, Vz + 120, 6, r, 0.7);
    return L;
  },
  // Augsburg: Verkehrsflughafen im Kleinen – Abfertigung, hoher Turm, drei große Hallen, Feuerwehr, Hubschrauber, Geschäftsflugzeug
  augsburg(Vz, r) {
    const L = [];
    L.push({ art: 'terminal', x: -176, z: Vz - 18, w: 24, l: 62, h: 9, schild: 'AUGSBURG', haus: true, name: 'Abfertigung' });
    L.push({ art: 'turm', x: -125, z: Vz - 72, h: 24, gross: true, haus: true, name: 'Turm' });
    L.push({ art: 'boden', x: -105, z: Vz + 130, w: 70, l: 140, farbe: 0x505357 });
    for (const [i, dz] of [[0, 72], [1, 124], [2, 176]]) L.push({ art: 'halle', x: -168, z: Vz + dz, w: 42, l: 48, h: 11, dach: i === 1 ? 'flach' : 'bogen',
      farbe: i === 1 ? 0xc5ccd2 : 0xdfe3e6, tor: i === 2 ? 0x3c6f9c : 0xd4dadf, schild: i === 0 ? 'HANGAR 1' : null, haus: true, name: i ? null : 'Hallen' });
    L.push({ art: 'feuerwehr', x: -165, z: Vz - 115, w: 18, l: 28, haus: true, name: 'Feuerwehr' });
    L.push({ art: 'feuerauto', x: -148, z: Vz - 108, d: Math.PI / 2 });
    L.push({ art: 'boden', x: -110, z: Vz - 118, w: 34, l: 34, farbe: 0x55585c });
    L.push({ art: 'hpad', x: -110, z: Vz - 118, name: 'Hubschrauber' });
    L.push({ art: 'flugzeug', typ: 'heli', x: -110, z: Vz - 118, d: Math.PI / 2 + 0.4, farbe: 0xd2342b });
    L.push({ art: 'flugzeug', typ: 'jet', x: -104, z: Vz + 150, d: Math.PI / 2 + 0.25, farbe: 0xf2f3f5 });
    L.push({ art: 'flugzeug', typ: 'jet', x: -108, z: Vz + 190, d: Math.PI / 2 + 0.25, farbe: 0xf2f3f5, streifen: 0x8a1f2a });
    L.push({ art: 'tanke', x: -100, z: Vz + 82 });
    lerchen(L, Vz, -120, [24, 37, -24, -37], ['blau', 'schule', 'rot', 'gelb']);
    L.push({ art: 'parkplatz', x: -232, z: Vz - 30, w: 40, l: 96, autos: 26 });
    L.push({ art: 'boden', x: -560, z: Vz - 30, w: 620, l: 9, farbe: 0x56595d });
    L.push({ art: 'lichter' });
    baumreihe(L, -262, Vz - 90, -262, Vz + 40, 10, r, 0.2);
    return L;
  },
  // Oberschleißheim: die alte Flugwerft (gelb, rote Dächer, Uhrturm), daneben eine Glashalle wie fürs Museum und alte Ziegelhallen
  schleissheim(Vz, r) {
    const L = [];
    L.push({ art: 'werft', x: -180, z: Vz - 12, w: 16, l: 84, haus: true, name: 'Alte Flugwerft' });
    L.push({ art: 'halle', x: -186, z: Vz + 78, w: 40, l: 46, h: 9, dach: 'bogen', glas: true, farbe: 0xffffff, schild: 'MUSEUM', haus: true, name: 'Museum' });
    L.push({ art: 'halle', x: -168, z: Vz - 88, w: 24, l: 28, h: 6, dach: 'sattel', og: 'backstein', farbe: 0xffffff, dachFarbe: 0x6b6f73, tor: 0x58705a, haus: true, name: 'Halle' });
    L.push({ art: 'turm', x: -125, z: Vz - 64, h: 11, haus: true, name: 'Turm' });
    L.push({ art: 'flugzeug', typ: 'doppel', x: -124, z: Vz - 26, d: Math.PI / 2 - 0.2, farbe: 0xe6c24a });
    L.push({ art: 'flugzeug', typ: 'doppel', x: -150, z: Vz + 50, d: Math.PI / 2 + 0.1, farbe: 0x9aa3a8 });
    L.push({ art: 'flugzeug', typ: 'heli', x: -118, z: Vz + 34, d: Math.PI / 2, farbe: 0x2f5aa8 });
    lerchen(L, Vz, -120, [52, -40], ['rot', 'schule']);
    L.push({ art: 'parkplatz', x: -232, z: Vz + 10, w: 30, l: 70, autos: 16 });
    L.push({ art: 'boden', x: -520, z: Vz + 10, w: 540, l: 7, farbe: 0x56595d });
    baumreihe(L, -215, Vz - 130, -215, Vz + 120, 18, r, 0.1);
    return L;
  },
  // Vogtareuth: kleiner Platz mit einer Reihe kleiner Hallen, Gaststätte mit Pavillon, Tankstelle, kein großer Turm
  vogtareuth(Vz, r) {
    const L = [];
    L.push({ art: 'boden', x: -152, z: Vz + 18, w: 14, l: 76, farbe: 0x8a8c8e });
    L.push({ art: 'reihe', x: -166, z: Vz + 18, w: 14, l: 76, tore: 7, haus: true, name: 'Hallen' });
    L.push({ art: 'heim', x: -166, z: Vz - 52, w: 14, l: 22, farbe: 0xf6efd9, dachFarbe: 0x7a3328, schild: 'FLIEGERSTÜBERL', terrasse: true, haus: true, name: 'Gaststätte' });
    L.push({ art: 'modell', modell: 'pavillon', farbe: 'weiss', x: -150, z: Vz - 72, d: 0, mal: 1.5 });
    L.push({ art: 'tanke', x: -112, z: Vz - 76, name: 'Tankstelle' });
    L.push({ art: 'turm', x: -128, z: Vz + 72, h: 7, klein: true });
    lerchen(L, Vz, -120, [26, 40, -26], ['gelb', 'gruen', 'blau']);
    L.push({ art: 'parkplatz', x: -214, z: Vz - 40, w: 24, l: 40, autos: 8 });
    L.push({ art: 'boden', x: -480, z: Vz - 40, w: 510, l: 6, farbe: 0x56595d });
    baumreihe(L, -195, Vz - 100, -195, Vz + 90, 12, r, 0.5);
    return L;
  },
  // Königsdorf: Segelflugplatz – Hallen für Segler, Winde am anderen Ende, Segler in der Reihe, Anhänger, Zeltplatz
  koenigsdorf(Vz, r, B) {
    const L = [];
    L.push({ art: 'halle', x: -170, z: Vz + 8, w: 22, l: 52, h: 5.5, dach: 'sattel', farbe: 0xe3ddd0, dachFarbe: 0x4f6b4a, tor: 0x8a6a46, schild: 'SEGELFLUG', haus: true, name: 'Seglerhallen' });
    L.push({ art: 'halle', x: -170, z: Vz + 68, w: 22, l: 52, h: 5.5, dach: 'sattel', farbe: 0xe3ddd0, dachFarbe: 0x4f6b4a, tor: 0x8a6a46, haus: true });
    L.push({ art: 'heim', x: -166, z: Vz - 54, w: 13, l: 22, farbe: 0xf2ead6, dachFarbe: 0x8d3b2f, schild: 'KÖNIGSDORF', terrasse: true, haus: true, name: 'Vereinsheim' });
    L.push({ art: 'winde', x: -24, z: B.lang + 25, d: Math.PI, name: 'Winde' });
    for (let i = 0; i < 5; i++) L.push({ art: 'flugzeug', typ: 'segler', x: -30 - (i % 2) * 2, z: 70 + i * 18, d: 0.2 + r() * 0.2, farbe: i === 3 ? 0xf2e58a : 0xf6f6f2, kipp: i % 2 ? -1 : 1 });
    for (let i = 0; i < 4; i++) L.push({ art: 'flugzeug', typ: 'segler', x: -122, z: Vz + 22 + i * 16, d: Math.PI / 2, farbe: 0xf6f6f2, kipp: 1 });
    L.push({ art: 'flugzeug', typ: 'schlepper', x: -118, z: Vz - 26, d: Math.PI / 2 + 0.2, farbe: 0xf0c22e });
    for (let i = 0; i < 8; i++) L.push({ art: 'anhaenger', x: -206, z: Vz - 20 + i * 4.2, d: Math.PI / 2, farbe: i % 3 ? 0xf2f2ee : 0xd9dde0 });
    for (let i = 0; i < 6; i++) L.push({ art: r() < 0.5 ? 'zelt' : 'wohnwagen', x: -214 - r() * 30, z: Vz + 115 + i * 11, d: r() * 6, farbe: [0x3d7a4a, 0xd8762f, 0x3a5fa8, 0xd23b3b][i % 4] });
    L.push({ art: 'modell', modell: 'traktor', farbe: 'gruen', x: -150, z: Vz + 120, d: 0.4, mal: 1.0 });
    L.push({ art: 'parkplatz', x: -214, z: Vz - 70, w: 24, l: 40, autos: 10, kies: true });
    L.push({ art: 'boden', x: -480, z: Vz - 70, w: 510, l: 5, farbe: 0x8e8572 });
    baumreihe(L, -250, Vz - 120, -250, Vz + 200, 16, r, 0.6);
    return L;
  },
  // Ohlstadt: kleiner Segelflugplatz am Fuß der Berge – Holzhalle, Hütte als Vereinsheim, Bänke, Winde
  ohlstadt(Vz, r, B) {
    const L = [];
    L.push({ art: 'modell', modell: 'stall', farbe: 'grau', x: -168, z: Vz + 12, d: Math.PI / 2, mal: 1.7, haus: true, w: 15, l: 34, name: 'Halle' });
    L.push({ art: 'modell', modell: 'huette', farbe: 'gruen', x: -160, z: Vz - 42, d: Math.PI / 2, mal: 1.5, haus: true, w: 11, l: 11, name: 'Vereinsheim' });
    for (let i = 0; i < 4; i++) L.push({ art: 'modell', modell: 'bank', farbe: 'holz', x: -148, z: Vz - 54 + i * 4, d: Math.PI / 2, mal: 1 });
    L.push({ art: 'schirm', x: -146, z: Vz - 34, farbe: 0xd8352a }); L.push({ art: 'schirm', x: -146, z: Vz - 46, farbe: 0xf0c22e });
    L.push({ art: 'winde', x: -24, z: B.lang + 25, d: Math.PI, name: 'Winde' });
    for (let i = 0; i < 3; i++) L.push({ art: 'flugzeug', typ: 'segler', x: -30, z: 70 + i * 18, d: 0.3, farbe: 0xf6f6f2, kipp: i % 2 ? -1 : 1 });
    L.push({ art: 'flugzeug', typ: 'segler', x: -122, z: Vz + 30, d: Math.PI / 2, farbe: 0xf6f6f2, kipp: 1 });
    L.push({ art: 'flugzeug', typ: 'schlepper', x: -118, z: Vz - 28, d: Math.PI / 2 + 0.15, farbe: 0xe8e8e4 });
    for (let i = 0; i < 5; i++) L.push({ art: 'anhaenger', x: -196, z: Vz + 50 + i * 4.2, d: Math.PI / 2, farbe: 0xf2f2ee });
    L.push({ art: 'modell', modell: 'traktor', farbe: 'gruen', x: -140, z: Vz + 70, d: 1.2, mal: 1.0 });
    L.push({ art: 'modell', modell: 'heurund', farbe: 'gelb', x: -186, z: Vz - 70, d: 0, mal: 1 }, { art: 'modell', modell: 'heurund', farbe: 'gelb', x: -183, z: Vz - 74, d: 1, mal: 1 });
    L.push({ art: 'parkplatz', x: -206, z: Vz - 30, w: 20, l: 30, autos: 6, kies: true });
    L.push({ art: 'boden', x: -470, z: Vz - 30, w: 510, l: 5, farbe: 0x8e8572 });
    baumreihe(L, -230, Vz - 140, -230, Vz + 140, 20, r, 0.8);
    baumreihe(L, -150, Vz + 140, -60, Vz + 160, 7, r, 0.8);
    return L;
  }
};

// ---------------------------------------------------------------- Die großen Verkehrsflughäfen
// Ein Standplatz je Buchstabe: A = Albatros (Großraum), K = Kranich (Mittelstrecke), R = Reiher (Propeller, ohne Fluggastbrücke)
export const STAND = { A: { typ: 'albatros', breit: 84, nase: 31 }, K: { typ: 'kranich', breit: 54, nase: 17.6 }, R: { typ: 'reiher', breit: 46, nase: 12.5 } };
// Lackierungen der abgestellten Flugzeuge (dieselben Namen wie LACKE_VON in js/verkehrbau.js, alle Fluglinien sind ausgedacht)
const LACK = { albatros: ['nordstern', 'sonnenwind', 'bergfracht'], kranich: ['alpenflug', 'sonnenwind', 'nordstern', 'isarjet'], reiher: ['seeadler', 'alpenflug', 'isarjet'], falke: ['weiss', 'schwarz'], sperber: ['rot', 'blau', 'orange'] };
// t1 = Standplätze vor der Abfertigung, t2 = zweite Abfertigung an der zweiten Bahn (nur München), turm = Höhe des Turms,
// dach = Form des Dachs der Abfertigung, hallen = Zahl der Wartungshallen, fracht = Frachthalle mit eigenem Standplatz
const GROSS = {
  muenchen: { t1: 'KKAKKAKKRR', t2: 'AKKAKKAK', turm: 78, schild: 'MÜNCHEN', dach: 'flach', hallen: 3, fracht: true, haeuser: 3 },
  stuttgart: { t1: 'KKAKKKKRR', turm: 52, schild: 'STUTTGART', dach: 'schraeg', hallen: 2, fracht: true, haeuser: 2 },
  nuernberg: { t1: 'KKKKRRK', turm: 46, schild: 'NÜRNBERG', dach: 'bogen', hallen: 2, fracht: true, haeuser: 1 },
  salzburg: { t1: 'KKRKRK', turm: 40, schild: 'SALZBURG', dach: 'flach', hallen: 1, haeuser: 1 },
  innsbruck: { t1: 'KRRK', turm: 30, schild: 'INNSBRUCK', dach: 'sattel', hallen: 1, haeuser: 0 },
  memmingen: { t1: 'KKKK', turm: 28, schild: 'MEMMINGEN', dach: 'flach', hallen: 1, bunker: true, haeuser: 0 },
  friedrichshafen: { t1: 'RKRK', turm: 30, schild: 'FRIEDRICHSHAFEN', dach: 'bogen', hallen: 1, luftschiff: true, haeuser: 0 }
};
const ANLAGE = {};
// Der Grundplan eines großen Flughafens: Bahnen mit Rollweg und Abzweigen, Vorfelder (Rechtecke), Standplätze.
// Das benutzen der Bau (welt.js), die Flugplatzkarte (unterlagen.js) und der andere Verkehr (verkehr.js).
export function anlage(B) {
  if (!B.gross) return null;
  if (ANLAGE[B.id]) return ANLAGE[B.id];
  const G = GROSS[B.id], L = B.lang, TX = -470, V = B.vorfeld;
  const reihe = (kette, seite, tx, z0, nr0) => {
    let z = z0 + 30;
    return [...kette].map((c, i) => { const S = STAND[c]; z += S.breit; return { nr: nr0 + i, art: c, typ: S.typ, x: tx + seite * (14 + S.nase), z: z - S.breit / 2, d: -seite * Math.PI / 2, seite, tx, frei: (i + kette.length) % 2 === 1, bruecke: c !== 'R' }; });
  };
  const lang = kette => [...kette].reduce((s, c) => s + STAND[c].breit, 0) + 60;
  const z0 = Math.round(L / 2) - 180, z1 = z0 + lang(G.t1);
  const A = { G, tx: TX, z0, z1, tore: reihe(G.t1, 1, TX, z0, 1), vor: [], bahnen: [{ nr: 0, x: 0, z: 0, lang: L, breit: B.breit, roll: B.rollweg, quer: B.quer }] };
  A.vor.push({ x0: TX, x1: B.rollweg - 12, z0, z1, name: 'Vorfeld' });                                             // vor der Abfertigung
  A.vor.push({ x0: V.x - 90, x1: B.rollweg - 12, z0: V.z - 75, z1: V.z + 75, name: 'Vorfeld Allgemeine Luftfahrt', klein: true });   // für die Kleinen (dort parkst du)
  A.hz0 = z1 + 110; A.hz1 = A.hz0 + G.hallen * 96 + (G.fracht ? 170 : 0);
  A.vor.push({ x0: -340, x1: B.rollweg - 12, z0: A.hz0 - 50, z1: Math.min(L - 40, A.hz1), name: 'Technik' });      // vor den Hallen
  if (B.bahn2 && G.t2) {
    const Z = B.bahn2, roll = Z.x + 190, tx2 = roll + 280, zb = 2650;
    A.bahnen.push({ nr: 1, x: Z.x, z: Z.z, lang: Z.lang, breit: Z.breit, roll, quer: [30, 1000, 2000, 3000, Z.lang - 30].map(q => Z.z + q) });
    A.tx2 = tx2; A.zb0 = zb; A.zb1 = zb + lang(G.t2);
    A.tore.push(...reihe(G.t2, -1, tx2, zb, 31));
    A.vor.push({ x0: roll + 12, x1: tx2, z0: zb, z1: A.zb1, name: 'Vorfeld 2' });
  }
  return ANLAGE[B.id] = A;
}
// Alle befestigten Flächen eines Platzes (Rollwege, Vorfelder, gelbe Rolllinien) als Rechtecke: Mitte x/z, w quer, l längs.
// So malen der Bau und die Flugplatzkarte genau dasselbe.
export function flaechen(B) {
  const L = B.lang, V = B.vorfeld, R = [], A = anlage(B);
  const f = (art, w, l, x, z) => R.push({ art, w, l, x, z });
  if (!A) {
    f('rollweg', 12, L - 60, -45, L / 2); for (const z of [30, L / 2, L - 30]) f('rollweg', 40, 12, -28, z);
    f('vorfeld', 70, 110, V.x - 10, V.z); f('rollweg', 32, 12, -58, V.z);
    f('linie', 40, 0.3, -65, V.z); f('linie', 0.3, L - 60, -45, L / 2); for (const z of [30, L / 2, L - 30]) f('linie', 34, 0.3, -28, z);
    return R;
  }
  for (const b of A.bahnen) {
    const s = Math.sign(b.roll - b.x), ab = Math.abs(b.roll - b.x), mitte = b.x + s * (b.breit / 2 + ab + 11.5) / 2, weit = ab + 11.5 - b.breit / 2;
    f('rollweg', 23, b.lang - 60, b.roll, b.z + b.lang / 2);
    for (const z of b.quer) { f('rollweg', weit, 23, mitte, z); f('linie', weit, 0.4, mitte, z); }
    f('linie', 0.4, b.lang - 60, b.roll, b.z + b.lang / 2);
  }
  for (const v of A.vor) {
    f('vorfeld', v.x1 - v.x0, v.z1 - v.z0, (v.x0 + v.x1) / 2, (v.z0 + v.z1) / 2);
    if (v.klein || v.name === 'Technik') continue;
    const s = v.name === 'Vorfeld 2' ? -1 : 1, spur = s > 0 ? v.x1 - 28 : v.x0 + 28;                     // Rollgasse am Rand des Vorfelds, gelb
    f('linie', 0.4, v.z1 - v.z0 - 20, spur, (v.z0 + v.z1) / 2);
  }
  // München: zwei Rollbrücken quer zwischen den beiden Bahnen (vor und hinter den Abfertigungen)
  if (A.bahnen[1]) for (const z of [A.z0 - 260, A.zb1 + 220]) { const x0 = A.bahnen[1].roll, x1 = A.bahnen[0].roll; f('rollweg', x1 - x0, 23, (x0 + x1) / 2, z); f('linie', x1 - x0, 0.4, (x0 + x1) / 2, z); }
  return R;
}
// Was auf einem großen Flughafen steht: Abfertigung mit Fluggastbrücken, Turm, Wartungshallen, Fracht, Feuerwehr,
// Tanklager, Radar, Parkhäuser, Hotel – und an jedem zweiten Standplatz ein Flugzeug. Die freien Plätze benutzt der andere Verkehr.
function grossPlan(Vz, r, B) {
  const A = anlage(B), G = A.G, L = [], lang = B.lang, wahl = l => l[Math.floor(r() * l.length)];
  const abfertigung = (nr, seite, tx, z0, z1, name) => {
    const tief = G.t2 ? 80 : G.t1.length > 6 ? 70 : 52, h = G.t2 ? 24 : G.t1.length > 6 ? 20 : 14;
    L.push({ art: 'abfertigung', x: tx - seite * (tief / 2 + 1), z: (z0 + z1) / 2, w: tief, l: z1 - z0 - 24, h, seite, schild: G.schild, dach: G.dach, haus: true, name });
    for (let z = z0 + 8; z < z1; z += 96) L.push({ art: 'flutlicht', x: tx + seite * 3, z, h: 26 });
    // Vorfahrt, Straße und Parken auf der Landseite
    const hin = tx - seite * (tief + 16);
    L.push({ art: 'boden', x: hin, z: (z0 + z1) / 2, w: 18, l: z1 - z0 + 160, farbe: 0x56595d });
    L.push({ art: 'vordach', x: tx - seite * (tief + 8), z: (z0 + z1) / 2, w: 14, l: (z1 - z0) * 0.7, h: 7 });
    const n = Math.max(1, Math.round((z1 - z0) / 220));
    for (let i = 0; i < n; i++) {
      const pz = z0 + (i + 0.5) * (z1 - z0) / n;
      if (G.haeuser > 0) L.push({ art: 'parkhaus', x: hin - seite * 52, z: pz, w: 58, l: Math.min(120, (z1 - z0) / n - 26), h: 15 + (i % 2) * 3, haus: true, name: i ? null : 'Parkhaus' });
      else L.push({ art: 'parkplatz', x: hin - seite * 36, z: pz, w: 44, l: Math.min(110, (z1 - z0) / n - 16), autos: 46 });
    }
    return hin;
  };
  const hin = abfertigung(1, 1, A.tx, A.z0, A.z1, G.t2 ? 'Terminal 1' : 'Abfertigung');
  if (G.t2) abfertigung(2, -1, A.tx2, A.zb0, A.zb1, 'Terminal 2');
  for (const t of A.tore) L.push({ ...t, klasse: t.art, art: 'tor', lack: wahl(LACK[t.typ]), wagen: Math.floor(r() * 4) });
  // Turm zwischen dem Vorfeld der Kleinen und der Abfertigung (in München in der Mitte zwischen den Abfertigungen)
  if (G.t2) L.push({ art: 'turm', x: (A.tx + A.tx2) / 2 + 60, z: A.z1 + 90, h: G.turm, gross: true, schlank: true, haus: true, name: 'Turm' });
  else L.push({ art: 'turm', x: A.tx - 26, z: A.z0 - 50, h: G.turm, gross: true, schlank: G.turm > 40, haus: true, name: 'Turm' });
  // Allgemeine Luftfahrt: kleines Haus, Lerchen, Sperber, Geschäftsflugzeuge, Hubschrauber
  L.push({ art: 'heim', x: -410, z: Vz - 20, w: 16, l: 34, farbe: 0xeef0f2, dachFarbe: 0x3f4f63, dach: 'flach', eg: 'glas', schild: 'ALLGEMEINE LUFTFAHRT', haus: true, name: 'Allg. Luftfahrt' });
  L.push({ art: 'halle', x: -416, z: Vz + 42, w: 30, l: 40, h: 8, dach: 'bogen', farbe: 0xdfe3e6, tor: 0xc9d2da, haus: true });
  lerchen(L, Vz, -352, [26, 42], ['blau', 'rot']);
  L.push({ art: 'flugzeug', typ: 'sperber', x: -352, z: Vz - 26, d: Math.PI / 2 - 0.06, lack: wahl(LACK.sperber) });
  L.push({ art: 'flugzeug', typ: 'falke', x: -260, z: Vz - 48, d: Math.PI / 2 + 0.5, lack: 'weiss' });
  if (G.haeuser) L.push({ art: 'flugzeug', typ: 'falke', x: -262, z: Vz + 52, d: Math.PI / 2 - 0.4, lack: 'schwarz' });
  L.push({ art: 'hpad', x: -330, z: Vz - 118 }, { art: 'flugzeug', typ: 'heli', x: -330, z: Vz - 118, d: 0.6, farbe: wahl([0xd8352a, 0xf0c22e, 0x2c4f8a]) });
  L.push({ art: 'tanke', x: -392, z: Vz - 62 });
  // Feuerwehr, Wartungshallen, Fracht
  L.push({ art: 'feuerwehr', x: -372, z: A.z1 + 34, w: 20, l: 34, haus: true, name: 'Feuerwehr' }, { art: 'feuerauto', x: -346, z: A.z1 + 28, d: Math.PI / 2 }, { art: 'feuerauto', x: -346, z: A.z1 + 40, d: Math.PI / 2 });
  for (let i = 0; i < G.hallen; i++) {
    const z = A.hz0 + 20 + i * 96;
    L.push({ art: 'halle', x: -382, z, w: 78, l: 84, h: 21, dach: i % 2 ? 'flach' : 'bogen', farbe: i % 2 ? 0xc9d0d6 : 0xe3e6e9, tor: i % 2 ? 0x3c6f9c : 0xd4dadf, schild: i ? 'HALLE ' + (i + 1) : 'TECHNIK', haus: true, name: i ? null : 'Wartungshallen' });
    if (i === 0) L.push({ art: 'flugzeug', typ: 'kranich', x: -295, z, d: -Math.PI / 2, lack: wahl(LACK.kranich) });
    if (i === 2) L.push({ art: 'flugzeug', typ: 'reiher', x: -300, z: z + 6, d: -Math.PI / 2 + 0.3, lack: wahl(LACK.reiher) });
  }
  if (G.fracht) {
    const z = A.hz0 + G.hallen * 96 + 70;
    L.push({ art: 'halle', x: -378, z, w: 56, l: 130, h: 12, dach: 'flach', farbe: 0xd9dde0, tor: 0x7d93a8, schild: 'FRACHT', haus: true, name: 'Fracht' });
    if (B.id !== 'nuernberg') L.push({ art: 'flugzeug', typ: 'albatros', x: -282, z: z + 12, d: 0, lack: 'bergfracht' });
    for (let i = 0; i < 5; i++) L.push({ art: 'lkw', x: -418, z: z - 50 + i * 22, d: -Math.PI / 2, farbe: wahl([0xf2f2ee, 0x2c4f8a, 0xd8352a, 0xe0b42a]) });
    for (let i = 0; i < 8; i++) L.push({ art: 'kisten', x: -338 - (i % 2) * 5, z: z - 40 + i * 9 });
  }
  // Tanklager und Radar am Anfang der Bahn, Wetterstation
  L.push({ art: 'tanklager', x: -330, z: Math.round(lang * 0.09), haus: true, w: 44, l: 44, name: 'Tanklager' });
  L.push({ art: 'radar', x: -300, z: Math.round(lang * 0.93), h: 24, haus: true, w: 10, l: 10, name: 'Radar' });
  L.push({ art: 'lichter', beide: true });
  // Büros, Hotel und Küche auf der Landseite
  for (let i = 0; i < G.haeuser; i++) L.push({ art: 'haus', x: hin - 130 - (i % 2) * 40, z: A.z0 - 40 + i * 150, w: 26, l: 60 + i * 12, h: 22 + i * 9, og: i % 2 ? 'glas' : 'modern', farbe: i % 2 ? 0xa9c4d6 : 0xf0f0ec,
    schild: i === 0 ? 'HOTEL' : null, haus: true, name: i === 0 ? 'Hotel' : null });
  L.push({ art: 'haus', x: -400, z: A.z0 - 120 > Vz + 110 ? A.z0 - 110 : A.z1 + 76, w: 30, l: 44, h: 9, og: 'modern', farbe: 0xe9e9e4, schild: 'BORDKÜCHE' });
  if (G.t2) {
    // München: in der Mitte zwischen den Abfertigungen ein großes Glasdach über dem Platz, Bürohäuser, Parkhäuser, eine Allee
    const mx = (A.tx + A.tx2) / 2, mz = (A.z1 + A.zb0) / 2;
    L.push({ art: 'forum', x: mx + 40, z: mz, w: 150, l: 90, h: 34, haus: true, name: 'Forum' });
    for (let i = 0; i < 4; i++) L.push({ art: 'haus', x: mx - 150 + i * 120, z: mz - 150, w: 60, l: 44, h: 26 + (i % 2) * 8, og: i % 2 ? 'glas' : 'modern', farbe: i % 2 ? 0xa9c4d6 : 0xf0f0ec, haus: true });
    for (let i = 0; i < 3; i++) L.push({ art: 'parkhaus', x: mx - 220 + i * 150, z: mz + 150, w: 110, l: 62, h: 17, haus: true });
    L.push({ art: 'boden', x: mx, z: mz - 90, w: A.tx - A.tx2 - 200, l: 16, farbe: 0x56595d }, { art: 'boden', x: mx, z: mz + 95, w: A.tx - A.tx2 - 200, l: 16, farbe: 0x56595d });
    baumreihe(L, A.tx2 + 130, mz - 105, A.tx - 130, mz - 105, 40, r, 0.1); baumreihe(L, A.tx2 + 130, mz + 110, A.tx - 130, mz + 110, 40, r, 0.1);
    L.push({ art: 'parkplatz', x: mx + 300, z: mz + 260, w: 44, l: 150, autos: 70 }, { art: 'parkplatz', x: mx - 300, z: mz - 290, w: 44, l: 150, autos: 70 });
  }
  if (G.bunker) {
    // Memmingen: alte runde Flugzeug-Bunker vom Militär, im Wald verstreut
    for (let i = 0; i < 7; i++) { const z = 180 + i * 150 + r() * 40, x = -300 - r() * 130; if (z > Vz - 160 && z < A.hz1 + 60) continue; L.push({ art: 'bunker', x, z, d: r() * 0.8 - 0.4 }); baumreihe(L, x - 40, z - 30, x - 40, z + 30, 7, r, 0.8); }
  }
  if (G.luftschiff) {
    // Friedrichshafen: die große runde Luftschiffhalle und ein Luftschiff am Ankermast
    L.push({ art: 'halle', x: -620, z: Vz - 40, w: 60, l: 124, h: 16, dach: 'bogen', farbe: 0xe6e8ea, tor: 0xd4dadf, schild: 'LUFTSCHIFFE', haus: true, name: 'Luftschiffhalle' });
    L.push({ art: 'luftschiff', x: -520, z: Vz - 190, d: 0.9 });
  }
  // Bäume am Zaun
  baumreihe(L, -700, A.z0 - 200, -700, A.z1 + 200, 26, r, 0.3);
  if (B.tal) baumreihe(L, -560, 100, -560, Vz - 200, 18, r, 0.8);
  return L;
}

// Alles, was auf einem Platz steht (immer gleich, weil der Zufall fest ist)
const RISS = {};
export function grundriss(B) {
  if (RISS[B.id]) return RISS[B.id];
  const f = PLAN[B.id] || (B.gross ? grossPlan : null);
  const L = f ? f(B.vorfeld.z, zufall(B.id.length * 977 + B.lang), B) : [], V = B.vorfeld;
  // Lichtmasten rund um das Vorfeld, auf dem du parkst: nachts sieht man dort sonst nichts (große Plätze: dazu die Masten vor der Abfertigung)
  if (B.gross) { for (const dz of [-68, 0, 68]) L.push({ art: 'flutlicht', x: V.x - 88, z: V.z + dz, h: 18 }); const A = anlage(B); for (let z = A.hz0; z < A.hz1; z += 96) L.push({ art: 'flutlicht', x: -338, z: z + 68, h: 18 }); }
  else for (const dz of B.belag === 'gras' ? [0] : [-46, 14, 48]) L.push({ art: 'flutlicht', x: V.x - 46, z: V.z + dz, h: 9 });
  return RISS[B.id] = L;
}
