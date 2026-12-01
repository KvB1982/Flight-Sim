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

// Alles, was auf einem Platz steht (immer gleich, weil der Zufall fest ist)
export function grundriss(B) { const f = PLAN[B.id]; return f ? f(B.vorfeld.z, zufall(B.id.length * 977 + B.lang), B) : []; }
