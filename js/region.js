// Flugsimulator – die Gegend für den Überlandflug: das Alpenvorland zwischen Augsburg, München, Rosenheim und den Alpen.
// Ohne Grafik, damit auch die Prüfwerkzeuge das Gelände kennen.
//
// Die Gegend gibt es wirklich. Seen, Flüsse, Städte und Gipfel liegen ungefähr dort, wo sie auf der Landkarte liegen
// (eingetragen aus dem Gedächtnis, nicht aus einer Karte abgemessen). Das Gelände dazwischen ist NICHT vermessen:
// Es wird aus den Höhen der Orte, aus den Gipfeln und aus einer Formel für Hügel und Berge gerechnet.
// Seen sind Ovale, Flüsse und Autobahnen sind Linien mit wenigen Punkten.
//
// Welt-Richtungen wie überall im Spiel: +z = Norden, +x = Westen, y = Höhe. Der Anfang der Bahn 36 von Lerchenfeld ist (0, 0).
// Höhen im Spiel zählen ab Lerchenfeld: y = Höhe über dem Meer − NN.
import { GRAD } from './flugzeuge.js';

export const NN = 700;                                   // so viele Meter liegt Lerchenfeld über dem Meer
const LAT0 = 47.975, LON0 = 11.225;                      // hier liegt Lerchenfeld (ausgedacht: auf dem Höhenrücken zwischen Ammersee und Starnberger See)
const M_LAT = 111190, M_LON = 111320 * Math.cos(LAT0 * GRAD);
// Breite und Länge (wie im Atlas) → Ort in der Spielwelt [x, z]
export const ort = (lat, lon) => [-(lon - LON0) * M_LON, (lat - LAT0) * M_LAT];
export const NM = 1852;                                  // eine Seemeile (nautische Meile) in Metern

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sanft = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Grenzen der Gegend (dahinter geht das Gelände einfach flach weiter)
export const GRENZE = (() => { const a = ort(47.38, 12.65), b = ort(48.60, 10.55); return { x0: a[0], z0: a[1], x1: b[0], z1: b[1] }; })();

// ---------------------------------------------------------------- Flugplätze
// kurs = Richtung der ersten Bahn (im Uhrzeigersinn ab Norden). x, z = Anfang (Schwelle) dieser Bahn, von dort läuft sie `lang` Meter.
// Lerchenfeld ist ausgedacht. Die anderen fünf Plätze gibt es wirklich; Lage, Bahnrichtung und Höhe sind ungefähr,
// die Bahnen sind im Spiel teils länger als in echt, und die Gebäude sind erfunden.
function platz(id, name, lat, lon, meer, grad, lang, breit, belag, text) {
  const k = grad * GRAD, [mx, mz] = ort(lat, lon), nr = Math.round(grad / 10), gegen = nr > 18 ? nr - 18 : nr + 18;
  return { id, name, x: mx + Math.sin(k) * lang / 2, z: mz - Math.cos(k) * lang / 2, mx, mz, kurs: k, lang, breit, belag, hoehe: meer - NN, meer,
    bahnen: [String(nr).padStart(2, '0'), String(gegen).padStart(2, '0')], flach: 1800, rand: 3600, text };
}
export const PLAETZE = [
  { id: 'lerchenfeld', name: 'Lerchenfeld', x: 0, z: 0, mx: 0, mz: 500, kurs: 0, lang: 1000, breit: 23, belag: 'asphalt', hoehe: 0, meer: NN, bahnen: ['36', '18'], flach: 3000, rand: 4600, text: 'Dein Heimatplatz zwischen Ammersee und Starnberger See.' },
  platz('augsburg', 'Augsburg', 48.425, 10.932, 462, 70, 1200, 30, 'asphalt', 'Großer Platz im Nordwesten am Lech, lange Asphaltbahn.'),
  platz('schleissheim', 'Oberschleißheim', 48.239, 11.561, 486, 80, 800, 20, 'asphalt', 'Alter Flugplatz im Norden von München.'),
  platz('vogtareuth', 'Vogtareuth', 47.946, 12.205, 470, 60, 650, 20, 'asphalt', 'Kleiner Platz am Inn bei Rosenheim, kurze Bahn.'),
  platz('koenigsdorf', 'Königsdorf', 47.829, 11.466, 600, 90, 700, 30, 'gras', 'Grasplatz bei Bad Tölz, die Berge sind schon nah.'),
  platz('ohlstadt', 'Ohlstadt', 47.652, 11.233, 650, 40, 650, 30, 'gras', 'Grasplatz bei Murnau direkt am Fuß der Alpen.')
];
// Vorfeld (Parkplatz) und Wartepunkt vor der Bahn liegen bei jedem Platz an derselben Stelle neben der Bahn
for (const P of PLAETZE) { P.vorfeld = { x: -95, z: Math.round(P.lang * 0.42) }; P.rollhalt = { x: -45, z: 30 }; P.zielpunkt = P.lang >= 900 ? 150 : 110; }
export const platzVon = id => PLAETZE.find(p => p.id === id);
// Ort auf dem Platz (lx = Meter links von der Mittellinie, lz = Meter hinter dem Bahnanfang) → Ort in der Welt, und zurück
export const platzWelt = (P, lx, lz) => [P.x + lx * Math.cos(P.kurs) - lz * Math.sin(P.kurs), P.z + lx * Math.sin(P.kurs) + lz * Math.cos(P.kurs)];
export const platzLokal = (P, x, z) => { const dx = x - P.x, dz = z - P.z; return [dx * Math.cos(P.kurs) + dz * Math.sin(P.kurs), -dx * Math.sin(P.kurs) + dz * Math.cos(P.kurs)]; };
// Welcher Platz ist am nächsten? (gemessen zur Bahnmitte)
export function naechsterPlatz(x, z) { let best = PLAETZE[0], d = Infinity; for (const P of PLAETZE) { const e = Math.hypot(x - P.mx, z - P.mz); if (e < d) { d = e; best = P; } } return { platz: best, weit: d }; }
// Auf welcher Bahn landet man bei diesem Wind am besten? ende 0 = erste Bahn (Richtung kurs), 1 = die Gegenrichtung.
// windAus = Richtung, aus der der Wind kommt (Bogenmaß). Man landet GEGEN den Wind.
export const bahnBeiWind = (P, windAus, kn) => kn < 2 ? 0 : (Math.cos(windAus - P.kurs) >= 0 ? 0 : 1);
export const bahnKurs = (P, ende) => ende ? P.kurs + Math.PI : P.kurs;
// Wo liegt ein Ort von der Landebahn aus gesehen? laengs = Meter hinter dem Anfang der Bahn, auf der man landet, quer = Meter rechts der Mitte.
export function bahnLage(P, ende, x, z) { const [lx, lz] = platzLokal(P, x, z); return ende ? { laengs: P.lang - lz, quer: lx } : { laengs: lz, quer: -lx }; }

// ---------------------------------------------------------------- Seen, Flüsse, Straßen, Orte, Gipfel
// See: Mitte, halbe Länge und halbe Breite in km, Drehung (0 = lang von Nord nach Süd, 90 = von West nach Ost), Höhe über dem Meer
let seeNr = 0;
const see = (name, lat, lon, a, b, dreh, meer) => { const [x, z] = ort(lat, lon); return { name, x, z, a: a * 1000, b: b * 1000, dreh: dreh * GRAD, meer, y: meer - NN, saat: 1.3 + 2.1 * seeNr++ }; };
export const SEEN = [
  see('Ammersee', 48.000, 11.120, 7.8, 2.4, 0, 533), see('Starnberger See', 47.905, 11.310, 9.8, 1.9, -8, 584),
  see('Chiemsee', 47.870, 12.450, 4.2, 6.5, 0, 518), see('Staffelsee', 47.695, 11.160, 1.5, 2.2, 0, 649),
  see('Kochelsee', 47.640, 11.345, 1.4, 1.9, 0, 599), see('Walchensee', 47.592, 11.345, 2.2, 3.3, 0, 800),
  see('Tegernsee', 47.712, 11.745, 3.1, 0.9, 10, 725), see('Schliersee', 47.722, 11.862, 1.2, 0.5, 0, 777),
  see('Simssee', 47.870, 12.235, 2.7, 0.7, 40, 470), see('Wörthsee', 48.062, 11.180, 1.6, 0.8, 30, 560),
  see('Forggensee', 47.615, 10.735, 4.0, 1.2, 0, 781), see('Riegsee', 47.697, 11.228, 0.9, 0.5, 0, 659)
];
const linie = (name, breit, ...pp) => { const p = pp.map(([lat, lon]) => ort(lat, lon)), xs = p.map(q => q[0]), zs = p.map(q => q[1]); return { name, breit, p, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; };
// Flüsse: Die Eckpunkte sind nur grob. maeander() legt eine weiche Kurve hindurch (alle 125 m ein Punkt) und lässt sie
// in Schleifen hin und her pendeln – in Städten weniger (dort ist der Fluss oft begradigt). breit = Wasser in Metern.
// Jeder Punkt hat als dritte Zahl die Kiesbank an der Innenseite der Schleife: + = auf der einen Seite, − = auf der anderen, 0 = keine.
const welle = (s, w) => 0.62 * Math.sin(s / w * 6.283 + 0.7) + 0.28 * Math.sin(s / w * 2.71 + 2.1) + 0.1 * Math.sin(s / w * 13.1);
function maeander(L, schleife, schlinge) {
  const P = L.p, dicht = [], SCHRITT = 125;
  // weiche Kurve durch die Eckpunkte (Catmull-Rom)
  const pt = (i) => P[Math.max(0, Math.min(P.length - 1, i))];
  for (let i = 0; i < P.length - 1; i++) {
    const a = pt(i - 1), b = pt(i), c = pt(i + 1), d = pt(i + 2), n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / SCHRITT));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t, f = (u, v, w, q) => 0.5 * (2 * v + (-u + w) * t + (2 * u - 5 * v + 4 * w - q) * t2 + (-u + 3 * v - 3 * w + q) * t3);
      dicht.push([f(a[0], b[0], c[0], d[0]), f(a[1], b[1], c[1], d[1])]);
    }
  }
  dicht.push([P[P.length - 1][0], P[P.length - 1][1]]);
  let s = 0; const lang = dicht.reduce((l, q, i) => i ? l + Math.hypot(q[0] - dicht[i - 1][0], q[1] - dicht[i - 1][1]) : 0, 0), neu = [];
  for (let i = 0; i < dicht.length; i++) {
    const a = dicht[Math.max(0, i - 1)], b = dicht[Math.min(dicht.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, qx = -(b[1] - a[1]) / l, qz = (b[0] - a[0]) / l;
    if (i) s += Math.hypot(dicht[i][0] - dicht[i - 1][0], dicht[i][1] - dicht[i - 1][1]);
    let ruhig = sanft(s, 0, 1500) * sanft(lang - s, 0, 1500);            // am Anfang und Ende genau auf dem Eckpunkt
    for (const o of ORTE_GROB) { const d = Math.hypot(dicht[i][0] - o.x, dicht[i][1] - o.z); ruhig *= 0.25 + 0.75 * sanft(d, o.r * 0.6, o.r * 1.3); }
    const w = welle(s, schleife) * schlinge * ruhig + 0.35 * schlinge * ruhig * Math.sin(s / (schleife * 4.3) + 1.3);
    const kies = -welle(s, schleife) * ruhig;                                // an der Innenseite der Schleife
    neu.push([dicht[i][0] + qx * w, dicht[i][1] + qz * w, Math.abs(kies) > 0.35 ? Math.sign(kies) * (Math.abs(kies) - 0.35) / 0.65 : 0]);
  }
  L.p = neu;
  rahmen(L); return L;
}
// Kästen um je 16 Stücke einer Linie: So muss abstandLinie nur die Stücke in der Nähe genau ansehen.
function rahmen(L) {
  const p = L.p; L.teile = [];
  L.x0 = Infinity; L.x1 = -Infinity; L.z0 = Infinity; L.z1 = -Infinity;
  for (let i = 0; i < p.length - 1; i += 16) {
    const T = { i0: i, i1: Math.min(p.length - 1, i + 16), x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity };
    for (let k = T.i0; k <= T.i1; k++) { T.x0 = Math.min(T.x0, p[k][0]); T.x1 = Math.max(T.x1, p[k][0]); T.z0 = Math.min(T.z0, p[k][1]); T.z1 = Math.max(T.z1, p[k][1]); }
    L.x0 = Math.min(L.x0, T.x0); L.x1 = Math.max(L.x1, T.x1); L.z0 = Math.min(L.z0, T.z0); L.z1 = Math.max(L.z1, T.z1);
    L.teile.push(T);
  }
}
// grobe Lage der großen Städte (die Liste ORTE steht weiter unten)
const ORTE_GROB = [[48.137, 11.575, 8500], [48.370, 10.900, 2200], [47.856, 12.125, 2200], [48.540, 12.150, 2200], [47.912, 11.420, 1100], [47.760, 11.560, 1100], [48.400, 11.750, 1100], [48.050, 10.875, 1100], [48.060, 12.230, 1100]]
  .map(([lat, lon, r]) => { const [x, z] = ort(lat, lon); return { x, z, r }; });
export const FLUESSE = [
  maeander(linie('Isar', 80, [47.44, 11.26], [47.52, 11.28], [47.565, 11.48], [47.60, 11.58], [47.68, 11.57], [47.76, 11.56], [47.83, 11.50], [47.91, 11.43], [47.97, 11.465], [48.03, 11.52], [48.06, 11.535], [48.08, 11.53], [48.105, 11.548], [48.13, 11.583], [48.15, 11.595], [48.18, 11.61], [48.21, 11.635], [48.25, 11.67], [48.40, 11.76], [48.48, 11.95], [48.54, 12.15], [48.62, 12.40]), 1500, 160),
  maeander(linie('Lech', 80, [47.50, 10.62], [47.57, 10.70], [47.66, 10.76], [47.81, 10.90], [47.93, 10.90], [48.05, 10.88], [48.20, 10.86], [48.37, 10.91], [48.50, 10.88], [48.62, 10.86]), 1700, 150),
  maeander(linie('Inn', 110, [47.38, 11.95], [47.48, 12.06], [47.58, 12.17], [47.72, 12.13], [47.86, 12.13], [47.96, 12.17], [48.06, 12.23], [48.15, 12.33], [48.25, 12.52], [48.27, 12.66]), 2600, 320),
  maeander(linie('Loisach', 50, [47.42, 10.93], [47.49, 11.10], [47.58, 11.16], [47.66, 11.24], [47.655, 11.33], [47.70, 11.39], [47.80, 11.42], [47.91, 11.43]), 900, 110),
  maeander(linie('Amper', 45, [48.08, 11.13], [48.13, 11.20], [48.18, 11.25], [48.26, 11.44], [48.33, 11.60], [48.42, 11.74], [48.48, 11.95]), 800, 120),
  maeander(linie('Ammer', 35, [47.60, 11.07], [47.70, 11.00], [47.80, 11.07], [47.87, 11.13], [47.935, 11.125]), 650, 90),
  maeander(linie('Mangfall', 40, [47.745, 11.745], [47.86, 11.80], [47.87, 11.95], [47.86, 12.13]), 700, 100)
];
// Autobahnen als Landmarken (nur grob)
export const STRASSEN = [
  linie('Autobahn nach Garmisch', 40, [48.10, 11.50], [48.00, 11.42], [47.90, 11.39], [47.78, 11.33], [47.68, 11.25], [47.62, 11.20]),
  linie('Autobahn nach Lindau', 40, [48.13, 11.48], [48.10, 11.30], [48.08, 11.08], [48.06, 10.87], [48.02, 10.60]),
  linie('Autobahn nach Salzburg', 40, [48.08, 11.62], [47.95, 11.72], [47.87, 11.80], [47.85, 12.05], [47.83, 12.30], [47.82, 12.62]),
  linie('Autobahn nach Stuttgart', 40, [48.18, 11.46], [48.27, 11.20], [48.37, 10.95], [48.42, 10.60]),
  linie('Autobahn nach Nürnberg', 40, [48.19, 11.60], [48.33, 11.62], [48.48, 11.60], [48.62, 11.57])
];
// Orte: gross 3 = Großstadt, 2 = Stadt, 1 = kleine Stadt. meer = Höhe über dem Meer (daraus wird das Gelände gerechnet).
const stadt = (name, lat, lon, meer, gross = 1) => { const [x, z] = ort(lat, lon); return { name, x, z, meer, gross, r: [0, 1100, 2200, 8500][gross] }; };
export const ORTE = [
  stadt('München', 48.137, 11.575, 520, 3), stadt('Augsburg', 48.370, 10.900, 490, 2), stadt('Rosenheim', 47.856, 12.125, 447, 2),
  stadt('Landsberg', 48.050, 10.875, 590), stadt('Weilheim', 47.840, 11.140, 563), stadt('Starnberg', 48.000, 11.340, 590),
  stadt('Bad Tölz', 47.760, 11.560, 660), stadt('Garmisch-Partenkirchen', 47.492, 11.095, 708, 2), stadt('Murnau', 47.680, 11.200, 690),
  stadt('Fürstenfeldbruck', 48.180, 11.250, 520), stadt('Dachau', 48.260, 11.435, 480), stadt('Freising', 48.400, 11.750, 448),
  stadt('Erding', 48.305, 11.905, 463), stadt('Wolfratshausen', 47.912, 11.420, 577), stadt('Holzkirchen', 47.880, 11.700, 690),
  stadt('Miesbach', 47.790, 11.830, 700), stadt('Schongau', 47.812, 10.895, 710), stadt('Kaufbeuren', 47.880, 10.620, 680),
  stadt('Füssen', 47.570, 10.700, 808), stadt('Wasserburg', 48.060, 12.230, 430), stadt('Kufstein', 47.583, 12.170, 499),
  stadt('Penzberg', 47.750, 11.375, 600), stadt('Ebersberg', 48.078, 11.970, 560), stadt('Herrsching', 48.000, 11.170, 545),
  stadt('Bad Aibling', 47.865, 12.010, 480), stadt('Peißenberg', 47.800, 11.065, 590), stadt('Mittenwald', 47.440, 11.262, 912),
  stadt('Lenggries', 47.680, 11.575, 680), stadt('Oberammergau', 47.597, 11.065, 837), stadt('Landshut', 48.540, 12.150, 393, 2),
  stadt('Aichach', 48.458, 11.130, 440), stadt('Mühldorf', 48.250, 12.520, 383), stadt('Traunstein', 47.870, 12.645, 590),
  stadt('Tegernsee', 47.708, 11.757, 735), stadt('Dießen', 47.950, 11.105, 540), stadt('Tutzing', 47.908, 11.280, 600)
];
// zusätzliche Höhen-Stützpunkte ohne Stadt (damit das Flachland stimmt)
const STUETZEN = [[47.975, 11.225, 700], [48.02, 10.49, 600], [47.72, 10.33, 680], [48.55, 10.60, 430], [48.55, 12.60, 400], [47.72, 12.00, 800], [47.76, 12.32, 620], [48.20, 12.00, 500],
  [47.95, 11.00, 620], [48.10, 11.75, 530], [47.62, 11.50, 720], [47.50, 11.75, 900], [47.45, 12.10, 520], [47.42, 12.45, 760]].map(([lat, lon, meer]) => { const [x, z] = ort(lat, lon); return { x, z, meer }; });
const gipfel = (name, lat, lon, meer) => { const [x, z] = ort(lat, lon); return { name, x, z, meer }; };
export const GIPFEL = [
  gipfel('Zugspitze', 47.421, 10.985, 2962), gipfel('Alpspitze', 47.430, 11.050, 2628), gipfel('Wendelstein', 47.703, 12.012, 1838),
  gipfel('Benediktenwand', 47.653, 11.465, 1800), gipfel('Herzogstand', 47.612, 11.310, 1731), gipfel('Kampenwand', 47.755, 12.366, 1669),
  gipfel('Säuling', 47.532, 10.752, 2047), gipfel('Karwendelspitze', 47.430, 11.300, 2385), gipfel('Hoher Peißenberg', 47.800, 11.010, 988),
  gipfel('Ettaler Manndl', 47.582, 11.120, 1633), gipfel('Wallberg', 47.668, 11.795, 1722), gipfel('Rotwand', 47.650, 11.930, 1884),
  gipfel('Hochries', 47.748, 12.250, 1569), gipfel('Brauneck', 47.662, 11.520, 1555), gipfel('Wank', 47.510, 11.142, 1780),
  gipfel('Krottenkopf', 47.555, 11.190, 2086), gipfel('Soiernspitze', 47.490, 11.350, 2257), gipfel('Guffert', 47.530, 11.800, 2195),
  gipfel('Hochplatte', 47.550, 10.850, 2082), gipfel('Wilder Kaiser', 47.560, 12.300, 2344), gipfel('Hörnle', 47.640, 11.060, 1548)
];

// ---------------------------------------------------------------- Abstand zu Linien und Seen
function stueck(p, i, x, z) {
  const ax = p[i - 1][0], az = p[i - 1][1], bx = p[i][0] - ax, bz = p[i][1] - az, t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1), 0, 1);
  return Math.hypot(x - ax - bx * t, z - az - bz * t);
}
function abstandLinie(L, x, z, mehrAls = 0) {
  // mehrAls: Ist die Linie sicher weiter weg als das, wird nicht genau gerechnet (spart viel Zeit)
  if (mehrAls && (x < L.x0 - mehrAls || x > L.x1 + mehrAls || z < L.z0 - mehrAls || z > L.z1 + mehrAls)) return mehrAls;
  let best = mehrAls || Infinity; const p = L.p;
  if (L.teile) {                                                           // lange Linie: nur die Kästen in der Nähe ansehen
    for (const T of L.teile) {
      const dx = Math.max(T.x0 - x, 0, x - T.x1), dz = Math.max(T.z0 - z, 0, z - T.z1); if (dx * dx + dz * dz >= best * best) continue;
      for (let i = T.i0 + 1; i <= T.i1; i++) best = Math.min(best, stueck(p, i, x, z));
    }
    return best;
  }
  for (let i = 1; i < p.length; i++) {
    const ax = p[i - 1][0], az = p[i - 1][1], bx = p[i][0] - ax, bz = p[i][1] - az, t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1);
    const d = Math.hypot(x - ax - bx * t, z - az - bz * t); if (d < best) best = d;
  }
  return best;
}
// Wie weit drin im See? 0 = Mitte, 1 = Ufer, mehr = draußen
// Ein See ist kein glattes Oval: Das Ufer hat Buchten und Landzungen. seeRand sagt, wie weit das Ufer in Richtung w
// (Winkel im Oval) gegenüber dem glatten Oval hinaus- oder hereinrückt (0,85 … 1,17). Dieselbe Rechnung baut die Wasserfläche.
export const seeRand = (S, w) => 1 + 0.07 * Math.sin(2 * w + S.saat) + 0.045 * Math.sin(3 * w + 1.7 * S.saat) + 0.03 * Math.sin(7 * w + 2.3 * S.saat) + 0.018 * Math.sin(13 * w + 0.7 * S.saat);
// 0 = Mitte des Sees, 1 = Ufer, größer = an Land
export const seeMass = (S, x, z) => { const dx = x - S.x, dz = z - S.z, c = Math.cos(S.dreh), s = Math.sin(S.dreh), u = (dx * s + dz * c) / S.a, v = (dx * c - dz * s) / S.b; return Math.hypot(u, v) / seeRand(S, Math.atan2(v, u)); };
export function seeBei(x, z) { for (const S of SEEN) if (Math.abs(x - S.x) < S.a + S.b && Math.abs(z - S.z) < S.a + S.b && seeMass(S, x, z) < 1) return S; return null; }

// ---------------------------------------------------------------- Die Höhen-Formel
// Wo fangen die Alpen an? Je nach Länge auf einer anderen Breite (im Westen weiter südlich).
const RAND = [[10.5, 47.60], [10.75, 47.585], [11.0, 47.625], [11.3, 47.635], [11.6, 47.705], [12.0, 47.735], [12.4, 47.775], [12.7, 47.78]].map(([lon, lat]) => ort(lat, lon));
function alpenRand(x) { for (let i = 1; i < RAND.length; i++) if (x >= RAND[i][0] || i === RAND.length - 1) { const a = RAND[i - 1], b = RAND[i], t = clamp((x - a[0]) / (b[0] - a[0]), 0, 1); return a[1] + (b[1] - a[1]) * t; } return RAND[0][1]; }
// Wellen-Muster für Bergkämme (0 = Tal, 1 = Kamm) und für kleine Buckel (−1 … 1). Immer gleich, kein Zufall.
const kamm = (x, z) => {
  const a = 1 - Math.abs(Math.sin(x * 0.00042 + 1.1 + 0.6 * Math.sin(z * 0.00031)) * Math.cos(z * 0.00055 - 0.7 + 0.5 * Math.sin(x * 0.00027)));
  const b = 1 - Math.abs(Math.sin(x * 0.00097 - z * 0.00061 + 2.3) * Math.cos(z * 0.0011 + x * 0.00043));
  return 0.68 * a * a + 0.32 * b;
};
const buckel = (x, z) => 0.5 * Math.sin(x * 0.0031 + 1.3 + 1.2 * Math.sin(z * 0.0017)) * Math.cos(z * 0.0027 - 0.4) + 0.3 * Math.sin(x * 0.0079 - z * 0.0053) + 0.2 * Math.sin(z * 0.0131 + x * 0.0097);
// Grate: „umgeklappte“ Wellen (1 − |sin|) geben spitze Kämme und runde Täler, drei Größen übereinander (0 … 1)
const grat = (x, z) => {
  const a = 1 - Math.abs(Math.sin(x * 0.0021 + 0.8 * Math.sin(z * 0.0013) + 0.3)), b = 1 - Math.abs(Math.sin(z * 0.0029 - x * 0.0011 + 1.7 + 0.6 * Math.sin(x * 0.0019)));
  const c = 1 - Math.abs(Math.sin(x * 0.0061 + z * 0.0047 + 2.9)), d = 1 - Math.abs(Math.sin(z * 0.0083 - x * 0.0057));
  return 0.42 * a * a + 0.33 * b * b + 0.15 * c * c + 0.1 * d;
};
const ALLE_STUETZEN = [...ORTE, ...STUETZEN];
const TAL = FLUESSE.filter(f => ['Isar', 'Inn', 'Loisach', 'Lech', 'Ammer'].includes(f.name));
// Höhe über dem Meer ohne Seen und ohne Flugplätze, dazu „berg“ (0 = Flachland oder Talboden, 1 = Berghang mitten in den Alpen). Nur für die Tabelle unten.
function grundHoehe(x, z, ohneGipfel) {
  // 1. Das „Stockwerk“: aus den Höhen der Orte ringsum, nahe Orte zählen viel mehr
  let sum = 0, gew = 0;
  for (const o of ALLE_STUETZEN) { const d2 = (x - o.x) * (x - o.x) + (z - o.z) * (z - o.z) + 4e6, g = 1 / (d2 * d2); sum += g * o.meer; gew += g; }
  let h = sum / gew;
  // 2. Berge: südlich vom Alpenrand, in den Flusstälern bleibt der Talboden
  const sued = (alpenRand(x) - z) / 1000, berg = sanft(sued, -1.5, 8); let rau = 0;
  if (berg > 0) {
    let tal = Infinity; for (const f of TAL) tal = Math.min(tal, abstandLinie(f, x, z, 4000));
    let amSee = 1; for (const S of SEEN) amSee = Math.min(amSee, sanft(seeMass(S, x, z), 1.0, 2.2));
    const frei = sanft(tal, 500, 3800) * amSee;                            // 0 = Talboden oder Seeufer, 1 = freier Berghang
    h += berg * (300 + 800 * sanft(sued, 2, 26)) * kamm(x, z) * frei + berg * 120 * sanft(tal, 300, 2500) * amSee;
    rau = berg * frei;
  }
  // 3. Gipfel: Jeder echte Gipfel bekommt einen Buckel, der genau bis zu seiner Höhe reicht
  if (!ohneGipfel) for (const g of GIPFEL) { const d2 = (x - g.x) * (x - g.x) + (z - g.z) * (z - g.z); if (d2 < 1.2e8 && g.plus > 0) h += g.plus * Math.exp(-d2 / 6.5e6); }
  return [h, rau];
}

// ---------------------------------------------------------------- Die Tabelle (einmal ausrechnen, dann nur noch nachschlagen)
// Die Formel oben ist langsam. Deshalb wird sie einmal für ein Gitter alle 250 m ausgerechnet (dauert etwa eine Sekunde).
const ZELLE = 250;
let TAB = null;
function tabelle() {
  if (TAB) return TAB;
  for (const g of GIPFEL) g.plus = 0;
  for (const g of GIPFEL) g.plus = g.meer - grundHoehe(g.x, g.z, true)[0];
  const nx = Math.ceil((GRENZE.x1 - GRENZE.x0) / ZELLE) + 1, nz = Math.ceil((GRENZE.z1 - GRENZE.z0) / ZELLE) + 1;
  const H = new Float32Array(nx * nz), B = new Float32Array(nx * nz), F = new Float32Array(nx * nz), O = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = GRENZE.x0 + i * ZELLE, z = GRENZE.z0 + j * ZELLE, k = j * nx + i, [h, b] = grundHoehe(x, z);
    H[k] = h; B[k] = b;
    let fl = 3000; for (const f of FLUESSE) { if (fl < 1) break; const d = abstandLinie(f, x, z, 3200) - f.breit; if (d < fl) fl = d; } F[k] = fl;
    for (const o of ORTE) { const dx = x - o.x, dz = z - o.z; if (Math.abs(dx) > o.r || Math.abs(dz) > o.r) continue; if (Math.hypot(dx, dz) < o.r * (0.75 + 0.25 * Math.sin(Math.atan2(dz, dx) * 5 + o.x))) { O[k] = o.gross; break; } }
  }
  TAB = { nx, nz, H, B, F, O };
  dorfPlan();
  return TAB;
}
function lies(feld, x, z) {
  const T = TAB, u = clamp((x - GRENZE.x0) / ZELLE, 0, T.nx - 1.001), v = clamp((z - GRENZE.z0) / ZELLE, 0, T.nz - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * T.nx + i;
  return (feld[k] * (1 - a) + feld[k + 1] * a) * (1 - b) + (feld[k + T.nx] * (1 - a) + feld[k + T.nx + 1] * a) * b;
}

// ---------------------------------------------------------------- Das Gelände, wie das Spiel es benutzt
// Höhe des Bodens im Spiel (Meter über Lerchenfeld). Rund um jeden Flugplatz ist es flach.
export function bodenHoehe(x, z) {
  if (x * x + (z - 500) * (z - 500) < 9e6) return 0;                       // um Lerchenfeld: sofort fertig (das Meiste spielt hier)
  tabelle();
  const berg = lies(TAB.B, x, z);
  // Direkt an einem echten Gipfel werden Buckel und Grate nach oben leiser, damit er seine echte Höhe behält
  let still = 1;
  if (berg > 0.05) for (const g of GIPFEL) { const d2 = (x - g.x) * (x - g.x) + (z - g.z) * (z - g.z); if (d2 < 2.5e7) still = Math.min(still, 1 - Math.exp(-d2 / 3e6)); }
  let h = lies(TAB.H, x, z) + (9 + 120 * berg * still) * buckel(x, z) - NN;
  // scharfe Grate und Rinnen in den Bergen, je höher, desto wilder (oben im Hochgebirge bis 900 m Unterschied).
  // Am Gipfel heben die Grate nichts an (sonst wäre er zu hoch), sie graben nur Rinnen hinein.
  if (berg > 0.05) { const g = grat(x, z) - 0.25; h += berg * berg * (220 + 680 * sanft(h + NN, 1200, 2300)) * (g > 0 ? g * still : g); }
  for (const P of PLAETZE) { const d = Math.hypot(x - P.mx, z - P.mz); if (d < P.rand) h = P.hoehe + (h - P.hoehe) * sanft(d, P.flach, P.rand); }
  for (const S of SEEN) {
    if (Math.abs(x - S.x) > 1.5 * (S.a + S.b) || Math.abs(z - S.z) > 1.5 * (S.a + S.b)) continue;
    const r = seeMass(S, x, z);
    if (r < 1) return S.y - 0.35 - 14 * (1 - r);                           // Seegrund (am Rand flach, damit das Wasser bis ans Ufer reicht)
    if (r < 1.4) h = S.y + 0.15 + (h - S.y - 0.15) * sanft(r, 1, 1.4);      // Ufer: steigt erst knapp über dem Wasser an
  }
  return h;
}
// ---------------------------------------------------------------- Dörfer und Landstraßen
// Im Alpenvorland liegt alle zwei bis drei Kilometer ein Dorf oder ein Weiler. Die echten Dörfer sind nicht eingetragen
// (das wären Tausende): Das Spiel verteilt sie selbst, immer an dieselben Stellen (fester „Zufall“ aus dem Ort).
// Ein Dorf: x, z, r (Halbmesser in Metern), nr (für den Zufall beim Bauen der Häuser), weiler (true = nur ein paar Höfe).
// Landstraßen verbinden jedes Dorf mit seinen zwei nächsten Nachbarn (Dorf oder Stadt): [ax, az, mx, mz, bx, bz] mit Knick in der Mitte.
export const DORF_RASTER = 2400;
const DOERFER_LISTE = [], STRASSEN_LISTE = [];
const wirr2 = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
// Liegt hier ein Flugplatz oder seine Anflug-Schneise? Dort wächst kein Wald und steht kein Haus.
export function amPlatz(x, z, mehr = 0) {
  for (const P of PLAETZE) {
    const dx = x - P.mx, dz = z - P.mz; if (dx * dx + dz * dz > (P.lang + 5600) ** 2) continue;
    if (dx * dx + dz * dz < (P.flach * 0.55 + mehr) ** 2) return true;
    const [lx, lz] = platzLokal(P, x, z); if (Math.abs(lx) < 320 + mehr && lz > -5000 && lz < P.lang + 5000) return true;
  }
  return false;
}
function dorfPlan() {
  const T = TAB;
  for (let j = 0; ; j++) {
    const zc = GRENZE.z0 + j * DORF_RASTER; if (zc > GRENZE.z1) break;
    for (let i = 0; ; i++) {
      const xc = GRENZE.x0 + i * DORF_RASTER; if (xc > GRENZE.x1) break;
      const a = wirr2(i, j), b = wirr2(i + 31, j - 17), c = wirr2(i - 7, j + 53), d = wirr2(i + 91, j + 13);
      if (c > 0.8) continue;
      const x = xc + (0.15 + 0.7 * a) * DORF_RASTER, z = zc + (0.15 + 0.7 * b) * DORF_RASTER, weiler = d < 0.3, r = weiler ? 170 : 280 + 260 * wirr2(i * 3, j * 5);
      const meer = lies(T.H, x, z), berg = lies(T.B, x, z);
      if (meer > 1250 || berg > 0.55 || lies(T.F, x, z) < 120 + r * 0.4) continue;                 // nicht auf Berghänge, nicht in den Fluss
      let frei = true;
      for (const [u, v] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (seeBei(x + u * r * 1.3, z + v * r * 1.3)) frei = false;
      for (const o of ORTE) if (Math.hypot(x - o.x, z - o.z) < o.r + r + 500) frei = false;
      if (!frei || amPlatz(x, z, r + 250)) continue;
      DOERFER_LISTE.push({ x, z, r, weiler, nr: DOERFER_LISTE.length });
    }
  }
  // in die Tabelle eintragen: 4 = Dorf
  for (const D of DOERFER_LISTE) {
    const i0 = Math.floor((D.x - D.r - GRENZE.x0) / ZELLE), i1 = Math.ceil((D.x + D.r - GRENZE.x0) / ZELLE), j0 = Math.floor((D.z - D.r - GRENZE.z0) / ZELLE), j1 = Math.ceil((D.z + D.r - GRENZE.z0) / ZELLE);
    for (let j = Math.max(0, j0); j <= Math.min(T.nz - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(T.nx - 1, i1); i++) {
      const x = GRENZE.x0 + i * ZELLE, z = GRENZE.z0 + j * ZELLE; if (!T.O[j * T.nx + i] && Math.hypot(x - D.x, z - D.z) < D.r * 0.85) T.O[j * T.nx + i] = 4;
    }
  }
  // Landstraßen: jedes Dorf zu seinen zwei nächsten Nachbarn, nicht über einen See
  const alle = [...DOERFER_LISTE, ...ORTE], schon = new Set();
  alle.forEach((A, ia) => {
    if (ia >= DOERFER_LISTE.length) return;
    const nah = alle.map((B, ib) => [Math.hypot(A.x - B.x, A.z - B.z), ib]).filter(([d, ib]) => ib !== ia && d < 6500).sort((p, q) => p[0] - q[0]).slice(0, 2);
    for (const [d, ib] of nah) {
      const key = Math.min(ia, ib) + ':' + Math.max(ia, ib); if (schon.has(key)) continue; schon.add(key);
      const B = alle[ib], knick = (wirr2(ia, ib) - 0.5) * 0.25 * d, mx = (A.x + B.x) / 2 + (B.z - A.z) / d * knick, mz = (A.z + B.z) / 2 - (B.x - A.x) / d * knick;
      let ueberSee = false; for (let t = 0.1; t < 1; t += 0.1) { const u = 1 - t, x = u * u * A.x + 2 * u * t * mx + t * t * B.x, z = u * u * A.z + 2 * u * t * mz + t * t * B.z; if (seeBei(x, z)) ueberSee = true; }
      if (!ueberSee) STRASSEN_LISTE.push([A.x, A.z, mx, mz, B.x, B.z]);
    }
  });
}
export const doerfer = () => (tabelle(), DOERFER_LISTE);
export const landstrassen = () => (tabelle(), STRASSEN_LISTE);

// Wald oder Feld im Flachland: ein Muster aus Wellen, verbogen und mit Rauschen am Rand, damit die Waldränder unregelmäßig sind
// (genau dieselbe Rechnung steht im Malprogramm in gelaende3d.js, damit der Waldrand im Bild scharf ist und die Bäume dort stehen, wo das Bild Wald zeigt)
const fr = v => v - Math.floor(v);
function h21(px, py) {        // fester „Zufall“ wie h21 im Malprogramm
  let a = fr(px * 0.1031), b = fr(py * 0.1031), c = fr(px * 0.1031);
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d;
  return fr((a + b) * c);
}
export function rausch(x, z) {   // weiches Rauschen wie rausch im Malprogramm
  const i = Math.floor(x), j = Math.floor(z); let u = x - i, v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = h21(i, j), b = h21(i + 1, j), c = h21(i, j + 1), d = h21(i + 1, j + 1);
  return (a + (b - a) * u) + ((c + (d - c) * u) - (a + (b - a) * u)) * v;
}
export function waldFleck(x, z) {
  const vx = x + 900 * (rausch(x / 2300, z / 2300) - 0.5), vz = z + 900 * (rausch(x / 2300 + 31, z / 2300 + 7) - 0.5);
  const f = Math.sin(vx * 0.0011 + 1) * Math.cos(vz * 0.0009 - 2) + 0.5 * Math.sin(vx * 0.0037 + vz * 0.0023);
  return 0.55 * f + 1.2 * (rausch(x / 3100, z / 3100) - 0.5) + 0.7 * (rausch(x / 950 + 5, z / 950 + 5) - 0.5) + 0.3 * (rausch(x / 300, z / 300) - 0.5) + 0.12 * (rausch(x / 75, z / 75) - 0.5);
}
export const WALD_AB = 0.3;

// Was liegt hier genau? Für das Bild des Bodens:
// 'see', 'fluss', 'ort' (Stadt), 'dorf', 'schnee', 'fels', 'alm', 'bergwald', 'bergwiese',
// 'land' (Flachland: Wald oder Felder je nach waldFleck), 'frei' (Felder, aber nie Wald: Flugplätze und Anflug-Schneisen)
export function bodenFlaeche(x, z, h = bodenHoehe(x, z)) {
  if (seeBei(x, z)) return 'see';
  tabelle();
  const meer = h + NN, berg = lies(TAB.B, x, z);
  if (lies(TAB.F, x, z) < 0) return 'fluss';
  const u = clamp(Math.round((x - GRENZE.x0) / ZELLE), 0, TAB.nx - 1), v = clamp(Math.round((z - GRENZE.z0) / ZELLE), 0, TAB.nz - 1), o = TAB.O[v * TAB.nx + u];
  if (o) return o === 4 ? 'dorf' : 'ort';
  if (meer > 2450) return 'schnee';
  if (meer > 1900) return 'fels';
  if (meer > 1550) return 'alm';
  if (amPlatz(x, z)) return 'frei';
  if (berg > 0.35) return meer > 1000 || buckel(x * 0.7, z * 0.7) > -0.25 ? 'bergwald' : 'bergwiese';
  return 'land';
}
// Was liegt hier? 'see', 'fluss', 'ort', 'dorf', 'wald', 'feld', 'alm', 'fels', 'schnee' – für die Farben in 3D, auf der Karte und für die Bäume
export function bodenArt(x, z, h = bodenHoehe(x, z)) {
  return artVon(bodenFlaeche(x, z, h), x, z);
}
export function artVon(a, x, z) {
  if (a === 'land') return waldFleck(x, z) > WALD_AB ? 'wald' : 'feld';
  return a === 'bergwald' ? 'wald' : a === 'bergwiese' || a === 'frei' ? 'feld' : a;
}
// Wie nah ist der nächste Fluss? (Meter, höchstens 3000; kleiner als 0 = im Fluss)
export const flussNah = (x, z) => (tabelle(), lies(TAB.F, x, z));
// Genauer Abstand zum Ufer des nächsten Flusses (Meter vom Wasserrand, kleiner als 0 = im Wasser, höchstens 300).
// Die Tabelle oben ist dafür zu grob (alle 250 m), die Schleifen der Flüsse sind enger.
export function flussUfer(x, z) {
  if (flussNah(x, z) > 300) return 300;
  let best = 300; for (const F of FLUESSE) best = Math.min(best, abstandLinie(F, x, z, best + F.breit / 2) - F.breit / 2);
  return best;
}
// Die höchste Stelle zwischen zwei Orten (für den Flugplaner: Wie hoch muss ich mindestens fliegen?)
export function hoechstesZwischen(ax, az, bx, bz, breit = 1500) {
  const l = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.ceil(l / 400)), qx = -(bz - az) / (l || 1), qz = (bx - ax) / (l || 1);
  let hoch = -Infinity;
  for (let i = 0; i <= n; i++) for (const s of [-1, 0, 1]) { const x = ax + (bx - ax) * i / n + qx * s * breit, z = az + (bz - az) * i / n + qz * s * breit; hoch = Math.max(hoch, bodenHoehe(x, z)); }
  return hoch;
}
// Für die Prüfwerkzeuge und die Karte
export const tabelleBauen = () => tabelle();
