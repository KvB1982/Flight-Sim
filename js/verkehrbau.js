// Flugsimulator – die anderen Flugzeuge am Himmel und auf den Flughäfen.
// Sechs ausgedachte Muster, gebaut mit demselben Werkzeugkasten wie die Lerche (js/flugzeugteile.js):
//   sperber   kleiner Tiefdecker mit vier Sitzen und Propeller
//   milan     Segelflugzeug mit langen, schmalen Flügeln
//   falke     kleines Geschäftsflugzeug mit zwei Düsen am Heck
//   reiher    Propeller-Verkehrsflugzeug (Flügel oben, zwei Propeller, etwa 70 Sitze)
//   kranich   Verkehrsflugzeug mit zwei Düsen unter den Flügeln (etwa 180 Sitze)
//   albatros  großes Langstrecken-Flugzeug (etwa 300 Sitze)
// Die Maße sind bekannten Flugzeugen dieser Größe nachempfunden. Namen, Fluggesellschaften und Zeichen sind ausgedacht.
// Jedes Flugzeug ist EINE Form mit EINEM Bild (Lackierung); nur Fahrwerk und Propeller sind eigene Formen,
// damit das Fahrwerk im Flug verschwinden kann.
// Achsen: x = zur linken Fläche, y = oben, z = vorn. Der Nullpunkt liegt am Boden unter dem Flugzeug (Räder stehen auf y = 0).
import { Teil, Ansicht, rumpf, flaeche, spitze, dreh, strebe, feld, einfarbig, leinwand, farbFelder, schrift, vieleck, glasMalen, lackMaterial, BILD } from './flugzeugteile.js';
import { MODELLE, NAH, ladeModell, aufMass, geladen } from './verkehrmodelle.js';
const THREE = window.THREE;
const GRAD = Math.PI / 180;
const M4 = () => new THREE.Matrix4();
const schieb = (x, y, z) => M4().makeTranslation(x, y, z);

// ---------------------------------------------------------------- Die Muster
// rohr = Rumpf als Röhre: zN = Nase, L = Länge, r = Halbmesser, nase/heck = Länge von Bug und Heck, heckHoch = wie weit das Heck ansteigt
// fluegel/hl: z = Vorderkante in der Mitte, y = Höhe, pkt = [Abstand von der Mitte, Tiefe, Dicke], pfeil = Pfeilung, v = V-Form
// sl (Seitenflosse): pkt = [Höhe, Vorderkante z, Tiefe, Dicke]
// boden = wie tief der Boden unter der Rumpf-Mitte liegt
export const TYPEN = {
  sperber: {
    name: 'Sperber 28', art: 'klein', klein: true, boden: -1.28,
    schnitte: [[2.25, 0.03, 0.0, -0.05], [2.2, 0.28, 0.22, -0.32], [2.05, 0.42, 0.3, -0.42], [1.6, 0.5, 0.36, -0.48, 2.8, 2.8], [1.1, 0.54, 0.4, -0.5, 3, 3], [0.85, 0.55, 0.55, -0.5, 3, 3],
      [0.55, 0.56, 0.72, -0.5, 3, 3], [-0.2, 0.56, 0.74, -0.5, 3, 3], [-1.0, 0.52, 0.7, -0.46, 3, 2.8], [-1.7, 0.42, 0.5, -0.38, 2.6, 2.6], [-2.6, 0.3, 0.4, -0.24], [-3.6, 0.2, 0.34, -0.1],
      [-4.5, 0.11, 0.3, 0.04], [-4.95, 0.04, 0.28, 0.14]],
    sicht: [-5.2, 2.5, -0.7, 0.95],
    glas: [[[1.08, 0.42], [0.6, 0.78], [0.6, 0.3], [0.95, 0.3]], [[0.56, 0.68], [-0.15, 0.68], [-0.15, 0.2], [0.56, 0.2]], [[-0.22, 0.68], [-0.95, 0.62], [-1.1, 0.4], [-1.0, 0.2], [-0.22, 0.2]]],
    fluegel: { z: 0.95, y: -0.4, pkt: [[0, 1.6, 0.14], [1.9, 1.6, 0.14], [4.5, 1.15, 0.12]], pfeil: 2 * GRAD, v: 6.5 * GRAD, rund: 0.22, farbe: 'grund' },
    hl: { z: -4.05, y: 0.12, pkt: [[0, 0.95, 0.09], [1.6, 0.8, 0.09]], pfeil: 4 * GRAD, v: 0, rund: 0.1, farbe: 'grund' },
    sl: { pkt: [[0.2, -3.3, 1.5, 0.06], [0.75, -3.95, 1.05, 0.09], [1.6, -4.5, 0.62, 0.1]] },
    triebwerke: [{ art: 'nase', z: 2.25, y: -0.03, R: 0.94, blaetter: 2 }],
    fahrwerk: { fest: true, bug: 1.55, haupt: [1.55, -0.55], r: 0.2, rBug: 0.17 },
    licht: { halb: 4.75, hochAus: 0.12, heck: [0.28, -5.0], oben: [1.75, -4.4] }
  },
  milan: {
    name: 'Milan 15', art: 'segler', klein: true, boden: -0.6,
    schnitte: [[2.1, 0.02, -0.1, -0.14], [2.0, 0.12, 0.02, -0.26], [1.7, 0.22, 0.16, -0.36], [1.2, 0.29, 0.32, -0.42], [0.6, 0.31, 0.42, -0.44], [0.0, 0.3, 0.4, -0.43], [-0.6, 0.24, 0.3, -0.36],
      [-1.2, 0.15, 0.2, -0.2], [-2.0, 0.1, 0.14, -0.06], [-3.2, 0.085, 0.13, -0.03], [-4.4, 0.07, 0.13, 0.0], [-4.7, 0.03, 0.12, 0.04]],
    sicht: [-4.9, 2.3, -0.55, 0.6],
    glas: [[[1.78, 0.22], [1.2, 0.39], [0.6, 0.49], [0.05, 0.47], [0.0, 0.2], [0.9, 0.08], [1.6, 0.02]]],
    fluegel: { z: 0.38, y: 0.14, pkt: [[0, 0.9, 0.15], [4, 0.72, 0.14], [7.4, 0.36, 0.12]], pfeil: 1 * GRAD, v: 3 * GRAD, rund: 0.12, farbe: 'grund' },
    hl: { z: -4.18, y: 1.32, pkt: [[0, 0.55, 0.1], [1.3, 0.3, 0.1]], pfeil: 5 * GRAD, v: 0, rund: 0.06, farbe: 'grund' },
    sl: { pkt: [[0.05, -3.75, 1.0, 0.1], [1.32, -4.12, 0.7, 0.11]] },
    triebwerke: [],
    fahrwerk: { fest: true, einrad: true, r: 0.19 },
    licht: { halb: 7.5, hochAus: 0.25, heck: [0.1, -4.7], oben: [1.4, -4.4] }
  },
  falke: {
    name: 'Falke 50', art: 'jet', klein: true, boden: -1.75,
    rohr: { zN: 8.2, L: 16.6, r: 0.92, nase: 3.3, heck: 6.2, heckHoch: 0.55 },
    fenster: { von: 3.6, bis: -2.2, abstand: 1.05, b: 0.36, h: 0.3, y: 0.3 }, tueren: [4.3],
    fluegel: { z: 1.5, y: -0.6, pkt: [[0, 2.9, 0.12], [0.9, 2.7, 0.12], [7.5, 1.0, 0.1]], pfeil: 14 * GRAD, v: 4 * GRAD, rund: 0.1, winglet: 0.95 },
    hl: { z: -7.2, y: 3.35, pkt: [[0, 1.8, 0.09], [3.0, 0.8, 0.09]], pfeil: 25 * GRAD, v: 0, rund: 0.08 },
    sl: { pkt: [[0.55, -4.4, 3.7, 0.1], [3.4, -7.75, 1.95, 0.09]] },
    triebwerke: [{ art: 'heck', x: 1.62, y: 0.52, z: -3.7, r: 0.5, l: 2.7 }],
    fahrwerk: { bug: 6.3, haupt: [1.45, -0.4], r: 0.27, rBug: 0.2, zwilling: false },
    bauch: [0.9, 3.4, 0.45],
    licht: { halb: 7.6, hochAus: 1.45, heck: [0.6, -8.4], oben: [3.5, -8.4] }
  },
  reiher: {
    name: 'Reiher 72', art: 'turboprop', boden: -2.32,
    rohr: { zN: 12.5, L: 27.2, r: 1.4, nase: 3.8, heck: 9.2, heckHoch: 0.78 },
    fenster: { von: 7.4, bis: -6.4, abstand: 0.78, b: 0.3, h: 0.42, y: 0.38 }, tueren: [8.3, -7.4],
    fluegel: { z: 1.9, y: 1.32, pkt: [[0, 2.6, 0.17], [4.5, 2.6, 0.17], [13.4, 1.55, 0.13]], pfeil: 2 * GRAD, v: 1.5 * GRAD, rund: 0.25 },
    hl: { z: -11.75, y: 6.05, pkt: [[0, 2.2, 0.1], [3.6, 1.3, 0.1]], pfeil: 8 * GRAD, v: 0, rund: 0.15 },
    sl: { pkt: [[0.9, -7.6, 5.6, 0.1], [2.4, -9.6, 4.1, 0.11], [6.1, -12.2, 2.9, 0.1]] },
    triebwerke: [{ art: 'prop', x: 4.05, r: 0.56, l: 4.7, R: 1.96, blaetter: 6 }],
    fahrwerk: { bug: 9.8, haupt: [2.05, -0.5], r: 0.42, rBug: 0.3, zwilling: true, gondel: true },
    licht: { halb: 13.6, hochAus: 0.4, heck: [1.2, -14.6], oben: [6.3, -13.2] }
  },
  kranich: {
    name: 'Kranich 320', art: 'jet', boden: -3.95,
    rohr: { zN: 17.6, L: 37.6, r: 1.98, nase: 5.2, heck: 12.5, heckHoch: 0.72 },
    fenster: { von: 11.2, bis: -11.6, abstand: 0.54, b: 0.24, h: 0.34, y: 0.42 }, tueren: [12.6, -12.9, 1.6],
    fluegel: { z: 5.7, y: -1.15, pkt: [[0, 7.0, 0.14], [1.98, 6.1, 0.14], [6.4, 3.8, 0.12], [16.9, 1.5, 0.1]], pfeil: 27 * GRAD, v: 5 * GRAD, rund: 0.15, winglet: 2.3 },
    hl: { z: -13.5, y: 0.8, pkt: [[0, 4.1, 0.1], [6.2, 1.3, 0.09]], pfeil: 32 * GRAD, v: 6 * GRAD, rund: 0.15 },
    sl: { pkt: [[1.0, -10.9, 6.7, 0.1], [7.7, -16.4, 2.2, 0.09]] },
    triebwerke: [{ art: 'jet', x: 5.75, r: 1.08, l: 4.6 }],
    fahrwerk: { bug: 12.7, haupt: [3.8, 0.3], r: 0.57, rBug: 0.38, zwilling: true },
    bauch: [1.75, 9.5, 0.95],
    licht: { halb: 17.1, hochAus: 0.35, heck: [1.6, -20.0], oben: [2.1, 2] }
  },
  albatros: {
    name: 'Albatros 350', art: 'jet', boden: -5.65,
    rohr: { zN: 31, L: 66.8, r: 2.98, nase: 7.8, heck: 21, heckHoch: 0.74 },
    fenster: { von: 21.5, bis: -21.5, abstand: 0.56, b: 0.26, h: 0.38, y: 0.75 }, tueren: [23.4, 9.4, -6.5, -23.5],
    fluegel: { z: 10.6, y: -1.7, pkt: [[0, 12.5, 0.14], [2.98, 11.2, 0.14], [10, 7.2, 0.12], [31, 2.3, 0.1]], pfeil: 32 * GRAD, v: 6 * GRAD, rund: 0.2, winglet: 2.9 },
    hl: { z: -25.3, y: 1.3, pkt: [[0, 6.2, 0.1], [9.4, 2.0, 0.09]], pfeil: 34 * GRAD, v: 6 * GRAD, rund: 0.2 },
    sl: { pkt: [[1.5, -20.2, 10.0, 0.1], [11.9, -28.6, 3.3, 0.09]] },
    triebwerke: [{ art: 'jet', x: 10.3, r: 1.8, l: 6.6 }],
    fahrwerk: { bug: 26, haupt: [5.3, 0.6], r: 0.66, rBug: 0.5, zwilling: true, vier: true },
    bauch: [2.7, 17, 1.4],
    licht: { halb: 31.3, hochAus: 1.7, heck: [2.4, -35.6], oben: [3.2, 4] }
  }
};

// ---------------------------------------------------------------- Lackierungen (alle ausgedacht)
// stil: 'band' = Zierstreifen an den Fenstern, 'bauch' = farbiger Bauch mit Schwung zum Heck, 'heck' = farbiges Heck, 'frei' = nur Schrift
// zeichen auf der Flosse: berg, sonne, stern, welle, vogel, punkt
const GES = {
  alpenflug: { name: 'ALPENFLUG', grund: '#f5f6f4', zweit: '#1f5a3c', dritt: '#8cc152', stil: 'band', zeichen: 'berg', flosse: '#1f5a3c', kenn: 'D-AALP' },
  sonnenwind: { name: 'Sonnenwind', grund: '#fbfaf5', zweit: '#e2731a', dritt: '#f6c21c', stil: 'bauch', zeichen: 'sonne', flosse: '#e2731a', kenn: 'D-ASOW', kursiv: true },
  nordstern: { name: 'NORDSTERN', grund: '#f4f6f9', zweit: '#17284f', dritt: '#c9a437', stil: 'heck', zeichen: 'stern', flosse: '#17284f', kenn: 'D-ANOS' },
  isarjet: { name: 'isarjet', grund: '#f6f8f8', zweit: '#0f8a94', dritt: '#7fd1c8', stil: 'bauch', zeichen: 'welle', flosse: '#0f8a94', kenn: 'D-AISJ' },
  bergfracht: { name: 'BERGFRACHT', grund: '#e9e7df', zweit: '#3b3f46', dritt: '#e8b923', stil: 'heck', zeichen: 'punkt', flosse: '#e8b923', kenn: 'D-ABFR', fracht: true },
  seeadler: { name: 'Seeadler Regional', grund: '#f7f7f4', zweit: '#8a1c2b', dritt: '#d9a441', stil: 'band', zeichen: 'vogel', flosse: '#8a1c2b', kenn: 'D-ASEE' }
};
const PRIVAT = {
  weiss: { name: '', grund: '#f6f6f3', zweit: '#27374f', dritt: '#b23a2e', stil: 'band', zeichen: '', flosse: '#f6f6f3', kenn: 'D-CFLK' },
  schwarz: { name: '', grund: '#ecebe6', zweit: '#1f2226', dritt: '#c9a437', stil: 'bauch', zeichen: '', flosse: '#1f2226', kenn: 'D-CNOX' },
  rot: { name: '', grund: '#f5f2ea', zweit: '#b3261c', dritt: '#2b2b2b', stil: 'band', zeichen: '', flosse: '#f5f2ea', kenn: 'D-EHSP' },
  blau: { name: '', grund: '#f2f5f8', zweit: '#1f4f8f', dritt: '#e2b42c', stil: 'band', zeichen: '', flosse: '#1f4f8f', kenn: 'D-EMBL' },
  orange: { name: '', grund: '#f7f4ea', zweit: '#d9661c', dritt: '#3a3a3a', stil: 'band', zeichen: '', flosse: '#f7f4ea', kenn: 'D-ERTO' },
  segelweiss: { name: '', grund: '#f8f8f6', zweit: '#c8261e', dritt: '#c8261e', stil: 'frei', zeichen: '', flosse: '#f8f8f6', kenn: 'D-4711' },
  segelblau: { name: '', grund: '#f8f8f6', zweit: '#1f5fa8', dritt: '#1f5fa8', stil: 'frei', zeichen: '', flosse: '#f8f8f6', kenn: 'D-2208' }
};
// Welche Lackierungen es für welches Muster gibt
export const LACKE_VON = {
  sperber: ['rot', 'blau', 'orange'], milan: ['segelweiss', 'segelblau'], falke: ['weiss', 'schwarz'],
  reiher: ['seeadler', 'alpenflug', 'isarjet'], kranich: ['alpenflug', 'sonnenwind', 'nordstern', 'isarjet'], albatros: ['nordstern', 'sonnenwind', 'bergfracht']
};
const lackDaten = n => GES[n] || PRIVAT[n] || PRIVAT.weiss;

// ---------------------------------------------------------------- Rumpf als Röhre: Querschnitte aus wenigen Maßen
const BUG = [0, 0.02, 0.06, 0.13, 0.24, 0.38, 0.55, 0.75, 1], HECK = [0, 0.15, 0.32, 0.5, 0.68, 0.84, 0.95, 1];
function bugBei(R, t) { const rr = R.r * Math.max(0.012, Math.sqrt(1 - (1 - t) * (1 - t))), yc = -0.3 * R.r * Math.pow(1 - t, 1.7); return { z: R.zN - R.nase * t, rr, yc }; }
function heckBei(R, t) { const rr = R.r * (1 - 0.9 * Math.pow(t, 1.6)), yc = R.heckHoch * R.r * Math.pow(t, 1.35); return { z: R.zN - R.L + R.heck * (1 - t), rr, yc }; }
function rohrSchnitte(R) {
  const S = [];
  for (const t of BUG) { const b = bugBei(R, t); S.push([b.z, b.rr, b.yc + b.rr, b.yc - b.rr, 2, 2]); }
  const a = R.zN - R.nase, e = R.zN - R.L + R.heck;
  for (const t of [0.33, 0.66]) S.push([a + (e - a) * t, R.r, R.r, -R.r, 2, 2]);
  for (const t of HECK) { const h = heckBei(R, t); S.push([h.z, h.rr * (1 - 0.25 * t), h.yc + h.rr, h.yc - h.rr, 2, 2]); }
  return S;
}

// ---------------------------------------------------------------- Flächen
// Tiefe und Dicke an der Stelle s (zwischen den Punkten gerade verbunden)
function flBei(F, s) {
  const a = Math.abs(s), P = F.pkt; let i = 0; while (i < P.length - 2 && a > P[i + 1][0]) i++;
  const t = Math.max(0, Math.min(1, (a - P[i][0]) / (P[i + 1][0] - P[i][0]))), m = k => P[i][k] + (P[i + 1][k] - P[i][k]) * t;
  return { s, nase: F.z - Math.tan(F.pfeil) * a, tiefe: m(1), hoch: F.y + Math.tan(F.v) * a, dicke: m(2) ?? 0.1, woelb: F.woelb ?? 0.015, farbe: F.farbe || 'innen' };
}
function tragflaeche(F, N = 8) {
  const halb = F.pkt.map(p => p[0]), aus = halb[halb.length - 1], mehr = [];
  // dazwischen ein paar Stationen mehr, damit die Fläche rund aussieht
  for (let i = 0; i < halb.length - 1; i++) { mehr.push(halb[i]); if (halb[i + 1] - halb[i] > aus * 0.3) mehr.push((halb[i] + halb[i + 1]) / 2); }
  mehr.push(aus);
  const pos = mehr.filter(s => s > 0), alle = [...pos.map(s => -s).reverse(), 0, ...pos].map(s => flBei(F, s));
  return flaeche([...spitze(alle[0], F.rund || 0.1, 3, -1).reverse(), ...alle, ...spitze(alle[alle.length - 1], F.rund || 0.1, 3, 1)], { N });
}
// Hochgebogene Flügelspitze (Winglet): eine kleine senkrechte Fläche am Flügelende
function winglet(F, sg) {
  const aus = F.pkt[F.pkt.length - 1][0], e = flBei(F, aus), h = F.winglet, st = [];
  for (const t of [0, 0.5, 1]) st.push({ s: e.hoch - 0.05 + h * t, nase: e.nase - h * t * 0.75, tiefe: e.tiefe * (1 - 0.6 * t), hoch: sg * (aus + (F.rund || 0.1) * 0.6 + h * t * 0.12), dicke: 0.09, farbe: 'zweit' });
  return flaeche([...st, ...spitze(st[2], 0.12, 2)], { achse: 'y', N: 6, kappen: false });
}
function flosse(S, AL, AR) {
  const st = S.pkt.map(([s, nase, tiefe, dicke]) => ({ s, nase, tiefe, hoch: 0, dicke, woelb: 0 }));
  return flaeche([...st, ...spitze(st[st.length - 1], 0.15, 3)], { achse: 'y', ansichtL: AL, ansichtR: AR, N: 8 });
}
// Eiförmige Beule (Verkleidung am Bauch, Fahrwerks-Gondel, Radschuh)
function ei(cx, cy, z0, z1, hw, hh, farbe = 'grund', S = 9, M = 12) {
  const R = [];
  for (let i = 0; i <= S; i++) {
    const t = i / S, r = Math.max(0.04, Math.sin(Math.PI * Math.pow(t, 0.75))), reihe = [];
    for (let k = 0; k < M; k++) { const a = k / M * Math.PI * 2; reihe.push([cx + Math.cos(a) * hw * r, cy + Math.sin(a) * hh * r, z0 + (z1 - z0) * t]); }
    R.push(reihe);
  }
  return new Teil().netz(R, einfarbig(farbe), true);
}
// Ring aus Punkten um die z-Achse (für Deckel)
const ring = (cx, cy, z, r, M = 16) => { const R = []; for (let k = 0; k < M; k++) { const a = k / M * Math.PI * 2; R.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, z]); } return R; };
// Ein Rad mit Felge, Achse quer
function rad(r, breit) {
  const T = dreh([[r * 0.55, -breit], [r * 0.88, -breit * 1.05], [r, -breit * 0.5], [r, breit * 0.5], [r * 0.88, breit * 1.05], [r * 0.55, breit]], 'reifen', 14);
  T.dazu(dreh([[0.02, -breit * 1.02], [r * 0.56, -breit], [r * 0.56, breit], [0.02, breit * 1.02]], 'metall', 10));
  return new Teil().dazu(T, M4().makeRotationY(Math.PI / 2));
}
// Propellerblatt von der Nabe nach außen (+y), verdreht
function blatt(R, breit) {
  const N = [], M = 8;
  for (const r of [0.12, 0.25, 0.45, 0.65, 0.82, 0.93, 0.99]) {
    const tief = breit * (r < 0.2 ? 0.55 : 1 - Math.abs(r - 0.55) * 0.9), dick = breit * (0.3 - r * 0.2), b = Math.atan(0.42 / Math.max(r, 0.2)), reihe = [];
    for (let k = 0; k < M; k++) { const a = k / M * Math.PI * 2, u = Math.cos(a) * tief / 2, v = Math.sin(a) * dick / 2; reihe.push([u * Math.cos(b) + v * Math.sin(b), r * R, -u * Math.sin(b) + v * Math.cos(b)]); }
    N.push(reihe);
  }
  return new Teil().netz(N, (q, n, i) => feld(i > 4 ? 'spitze' : 'schwarz'), true);
}
function propeller(R, blaetter) {
  const T = new Teil(), b = blatt(R, R * 0.16);
  for (let i = 0; i < blaetter; i++) T.dazu(b, M4().makeRotationZ(i / blaetter * Math.PI * 2 + 0.4));
  return T;
}
// Düsentriebwerk: Gondel mit hellem Einlauf-Ring, dunklem Einlauf, Nabe und Schubdüse. Mitte bei (0, 0, 0), vorn = +z
function duese(r, l, farbe = 'sitz') {
  const T = dreh([[r * 0.84, l / 2], [r * 0.93, l / 2 - 0.06 * l], [r, l * 0.22], [r, 0], [r * 0.9, -l * 0.25], [r * 0.7, -l * 0.42]], i => i < 1 ? 'metall' : farbe, 18);
  T.kappe(ring(0, 0, l / 2 - 0.05 * l, r * 0.86, 18), 'schwarz');
  T.dazu(dreh([[r * 0.32, l / 2 - 0.05 * l], [r * 0.2, l / 2 + 0.02 * l], [0.01, l / 2 + 0.06 * l]], 'metall', 10));
  T.dazu(dreh([[r * 0.7, -l * 0.42], [r * 0.55, -l * 0.5], [r * 0.5, -l * 0.56]], 'metall', 16));
  T.kappe(ring(0, 0, -l * 0.555, r * 0.5, 14), 'dunkelgrau');
  T.dazu(dreh([[r * 0.3, -l * 0.55], [r * 0.16, -l * 0.66], [0.01, -l * 0.74]], 'grau', 10));
  return T;
}

// ---------------------------------------------------------------- Ein Muster als Teile
// Gibt { fest, fahrwerk, prop, scheiben: [[x, y, z, R]], hoch } – alles schon so hoch geschoben, dass die Räder auf y = 0 stehen
const TEILE = {};
function teileVon(typ) {
  if (TEILE[typ]) return TEILE[typ];
  const T = TYPEN[typ], A = ansichten(T), fest = new Teil(), fw = new Teil(), prop = new Teil(), scheiben = [], hoch = -T.boden, R = T.rohr;
  fest.dazu(rumpf(T.schnitte || rohrSchnitte(R), A.L, A.R, T.klein ? 20 : 26));
  fest.dazu(tragflaeche(T.fluegel, T.klein ? 8 : 9));
  if (T.fluegel.winglet) for (const sg of [1, -1]) fest.dazu(winglet(T.fluegel, sg));
  fest.dazu(tragflaeche(T.hl, 6));
  fest.dazu(flosse(T.sl, A.FL, A.FR));
  if (T.bauch) fest.dazu(ei(0, T.fluegel.y - T.bauch[2] * 0.25, T.fluegel.z + T.bauch[1] * 0.25, T.fluegel.z - T.bauch[1] * 0.9, T.bauch[0], T.bauch[2], 'grund'));
  // Triebwerke
  for (const W of T.triebwerke) {
    if (W.art === 'nase') {
      fest.dazu(dreh([[0.2, 0], [0.19, 0.1], [0.14, 0.22], [0.06, 0.3], [0.005, 0.33]], 'zweit', 14), schieb(0, W.y, W.z - 0.05));
      prop.dazu(propeller(W.R, W.blaetter), schieb(0, W.y, W.z + 0.05)); scheiben.push([0, W.y, W.z + 0.06, W.R]);
    }
    for (const sg of W.art === 'nase' ? [] : [1, -1]) {
      if (W.art === 'jet') {
        const f = flBei(T.fluegel, W.x), y = f.hoch - 0.28 * W.r - W.r, z = f.nase + W.l * 0.12;
        fest.dazu(duese(W.r, W.l), schieb(sg * W.x, y, z));
        // Aufhängung zwischen Triebwerk und Flügel
        fest.dazu(pylon(sg * W.x, y + W.r * 0.8, f.hoch, z + W.l * 0.3, f.nase + 0.2, W.l));
      } else if (W.art === 'heck') {
        fest.dazu(duese(W.r, W.l), schieb(sg * W.x, W.y, W.z));
        fest.dazu(pylonQuer(sg, R.r * 0.7, W.x - W.r * 0.8, W.y, W.z + W.l * 0.2, W.l * 0.55));
      } else if (W.art === 'prop') {
        const f = flBei(T.fluegel, W.x), y = f.hoch - 0.32, z0 = f.nase + W.l * 0.45;
        // lange Motorgondel unter dem Flügel, vorn Lufteinlauf und Nabe
        fest.dazu(ei(sg * W.x, y, z0 + 0.5, z0 - W.l, W.r * 1.05, W.r * 1.15, 'sitz', 10, 12));
        fest.kiste(sg * W.x, y - W.r * 0.75, z0 - 0.25, W.r * 0.4, W.r * 0.22, 0.35, 'schwarz');
        fest.dazu(dreh([[0.34, 0], [0.31, 0.2], [0.2, 0.42], [0.06, 0.56], [0.005, 0.6]], 'metall', 12), schieb(sg * W.x, y, z0));
        fest.dazu(dreh([[0.16, -W.l * 0.82], [0.13, -W.l * 0.95]], 'dunkelgrau', 8), schieb(sg * W.x + sg * 0.25, y - 0.1, z0));
        prop.dazu(propeller(W.R, W.blaetter), schieb(sg * W.x, y, z0 + 0.22)); scheiben.push([sg * W.x, y, z0 + 0.23, W.R]);
      }
    }
  }
  // Fahrwerk
  const G = T.fahrwerk, bo = T.boden;
  if (G.einrad) {
    fw.dazu(rad(G.r, 0.06), schieb(0, bo + G.r, 0.15)); fw.dazu(rad(0.07, 0.03), schieb(0, -0.05, -4.3));
  } else {
    const bein = (x, z, r, yOben, zwei, dick) => {
      fw.dazu(strebe([x, yOben, z], [x, bo + r, z], dick, dick, 'metall', 8));
      if (zwei) { for (const s of [1, -1]) fw.dazu(rad(r, r * 0.3), schieb(x + s * r * 0.55, bo + r, z)); } else fw.dazu(rad(r, r * 0.36), schieb(x + (x ? Math.sign(x) * r * 0.2 : 0), bo + r, z));
      if (G.fest) fw.dazu(ei(x, bo + r * 1.25, z + r * 1.7, z - r * 2.6, r * 0.6, r * 0.95, 'grund'));
    };
    const rumpfUnten = R ? -R.r * 0.6 : -0.4;
    bein(0, G.bug, G.rBug, rumpfUnten, G.zwilling, G.rBug * 0.22);
    for (const sg of [1, -1]) {
      const [x, z] = G.haupt, oben = G.gondel ? T.boden + 1.2 : flBei(T.fluegel, x).hoch - 0.1;
      if (G.vier) { for (const dz of [0.85, -0.85]) for (const s of [1, -1]) fw.dazu(rad(G.r, G.r * 0.34), schieb(sg * x + s * G.r * 0.62, bo + G.r, z + dz));
        fw.dazu(strebe([sg * x, oben, z], [sg * x, bo + G.r, z], 0.16, 0.16, 'metall', 8)); fw.kiste(sg * x, bo + G.r, z, 0.08, 0.08, 0.95, 'metall');
      } else bein(sg * x, z, G.r, oben, G.zwilling, G.r * 0.2);
      // schräge Stütze und Klappe am Bein
      if (!G.fest && !G.gondel) fw.dazu(strebe([sg * x, oben, z], [sg * (x - G.r * 2.2), oben + 0.05, z + 0.05], 0.05, 0.05, 'metall', 6));
      if (G.gondel) fest.dazu(ei(sg * (R.r * 0.92), -R.r * 0.72, z + 2.6, z - 3.2, 0.55, 0.6, 'grund'));
    }
  }
  // Antennen und Kleinigkeiten
  if (R) { fest.kiste(0, R.r + 0.12, R.zN - R.nase - R.L * 0.12, 0.02, 0.14, 0.22, 'grund'); fest.kiste(0, -R.r - 0.1, R.zN - R.L * 0.45, 0.02, 0.12, 0.2, 'grund'); }
  const hochM = schieb(0, hoch, 0), aus = { typ, fest: new Teil().dazu(fest, hochM), fahrwerk: new Teil().dazu(fw, hochM), prop: new Teil().dazu(prop, hochM), scheiben: scheiben.map(s => [s[0], s[1] + hoch, s[2], s[3]]), hoch, A };
  TEILE[typ] = aus; return aus;
}
// Aufhängung eines Triebwerks unter dem Flügel: schmale Platte von y0 bis y1
function pylon(x, y0, y1, zVorn0, zVorn1, l) {
  const st = [{ s: y0, nase: zVorn0, tiefe: l * 0.8, hoch: x, dicke: 0.07, farbe: 'sitz' }, { s: y1 + 0.05, nase: zVorn1 + 0.3, tiefe: l * 0.7, hoch: x, dicke: 0.07, farbe: 'sitz' }];
  return flaeche(st, { achse: 'y', N: 5 });
}
// Stummel zwischen Rumpf und Heck-Triebwerk
function pylonQuer(sg, x0, x1, y, z, tiefe) {
  const st = [x0, x1].map(x => ({ s: sg * x, nase: z + tiefe / 2, tiefe, hoch: y - (x === x0 ? 0.12 : 0), dicke: 0.14, farbe: 'grund' }));
  return flaeche(sg > 0 ? st : st.reverse(), { N: 5 });
}

// ---------------------------------------------------------------- Das Bild der Lackierung
function ansichten(T) {
  if (T.A) return T.A;
  let z0, z1, y0, y1;
  if (T.sicht) [z0, z1, y0, y1] = T.sicht;
  else { const R = T.rohr; z0 = R.zN - R.L - 0.3; z1 = R.zN + 0.3; y0 = -R.r * 1.08; y1 = Math.max(R.r, R.heckHoch * R.r + R.r * 0.3) * 1.08; }
  const P = T.sl.pkt, fz1 = Math.max(...P.map(p => p[1])) + 0.3, fz0 = Math.min(...P.map(p => p[1] - p[2])) - 0.3, fy0 = P[0][0] - 0.1, fy1 = P[P.length - 1][0] + 0.4;
  T.A = { L: new Ansicht(0, 0, 1024, 256, z0, z1, y0, y1), R: new Ansicht(0, 256, 1024, 256, z0, z1, y0, y1),
    FL: new Ansicht(0, 512, 512, 256, fz0, fz1, fy0, fy1), FR: new Ansicht(512, 512, 512, 256, fz0, fz1, fy0, fy1) };
  return T.A;
}
// Das Zeichen der Gesellschaft auf der Flosse (zm, ym = Mitte, g = Größe in Metern). vor = +1: Nase liegt bei größerem z
function zeichen(k, A, art, zm, ym, g, hell, akzent) {
  const P = pts => pts.map(([a, b]) => [zm + a * g, ym + b * g]);
  if (art === 'berg') {
    vieleck(k, A, P([[-0.5, -0.3], [-0.12, 0.38], [0.02, 0.12], [0.2, 0.5], [0.55, -0.3]]), hell);
    vieleck(k, A, P([[0.2, 0.5], [0.3, 0.27], [0.2, 0.3], [0.12, 0.2], [0.1, 0.3]]), akzent);
  } else if (art === 'sonne') {
    k.fillStyle = hell; k.beginPath(); k.ellipse(A.X(zm), A.Y(ym), g * 0.26 * A.mx, g * 0.26 * (A.ph / (A.y1 - A.y0)), 0, 0, 7); k.fill();
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = 0.07; vieleck(k, A, P([[c * 0.33 - s * q, s * 0.33 + c * q], [c * 0.55, s * 0.55], [c * 0.33 + s * q, s * 0.33 - c * q]]), akzent); }
  } else if (art === 'stern') {
    const pts = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.14 : 0.55; pts.push([Math.cos(a) * r * 0.8, Math.sin(a) * r]); }
    vieleck(k, A, P(pts), hell); vieleck(k, A, P([[-0.5, -0.5], [0.5, -0.5], [0.5, -0.44], [-0.5, -0.44]]), akzent);
  } else if (art === 'welle') {
    for (const [dy, f] of [[0.22, hell], [0, akzent], [-0.22, hell]]) {
      const pts = []; for (let i = 0; i <= 12; i++) pts.push([-0.55 + i / 12 * 1.1, dy + Math.sin(i / 12 * Math.PI * 2) * 0.09 + 0.05]);
      for (let i = 12; i >= 0; i--) pts.push([-0.55 + i / 12 * 1.1, dy + Math.sin(i / 12 * Math.PI * 2) * 0.09 - 0.05]);
      vieleck(k, A, P(pts), f);
    }
  } else if (art === 'vogel') {
    vieleck(k, A, P([[0.5, 0.05], [0.2, 0.12], [-0.6, -0.02], [-0.95, 0.12], [-0.8, -0.1], [0.1, -0.12]]), hell);
    vieleck(k, A, P([[0.05, 0.08], [-0.35, 0.75], [-0.3, 0.05]]), hell); vieleck(k, A, P([[0.5, 0.05], [0.7, 0.02], [0.48, -0.01]]), akzent);
  } else if (art === 'punkt') {
    k.fillStyle = hell === '#ffffff' ? '#3b3f46' : hell; k.beginPath(); k.ellipse(A.X(zm), A.Y(ym), g * 0.3 * A.mx, g * 0.3 * (A.ph / (A.y1 - A.y0)), 0, 0, 7); k.fill();
  }
}
function lackBild(T, L) {
  const c = leinwand(), k = c.getContext('2d'), A = ansichten(T), R = T.rohr;
  const dunkler = '#d9dcdf';
  farbFelder(k, { grund: L.grund, zweit: L.zweit, dritt: L.dritt, schwarz: '#1d2024', grau: '#8d949b', metall: '#c3c8cd', reifen: '#1c1d1f', glas: '#2b4255',
    innen: T.klein ? L.grund : '#c9cdd1', sitz: L.stil === 'bauch' || L.fracht ? L.zweit : (T.klein ? L.grund : '#eef0f1'), rot: '#d8281e', gruen: '#2fae4a', weissLicht: '#ffffff', gelb: '#f2b21c', dunkelgrau: '#3d4248', spitze: '#e9e9e4' });
  for (const [S, links] of [[A.L, true], [A.R, false]]) {
    k.save(); k.beginPath(); k.rect(S.px, S.py, S.pb, S.ph); k.clip();
    k.fillStyle = L.grund; k.fillRect(S.px, S.py, S.pb, S.ph);
    const yU = S.y0, yO = S.y1, h = yO - yU, zV = S.z1, zH = S.z0, ruf = R ? R.r : 0.55, mitteY = R ? 0 : 0.0;
    // Bauch etwas dunkler
    const g = k.createLinearGradient(0, S.Y(mitteY - ruf * 0.45), 0, S.Y(yU)); g.addColorStop(0, L.grund); g.addColorStop(1, dunkler); k.fillStyle = g; k.fillRect(S.px, S.Y(mitteY - ruf * 0.45), S.pb, S.Y(yU) - S.Y(mitteY - ruf * 0.45));
    const fy = T.fenster ? T.fenster.y : 0.1;
    if (L.stil === 'band') {
      const o = R ? fy - (T.fenster.h * 0.5 + 0.28) : -0.02, d = R ? ruf * 0.16 : 0.1;
      vieleck(k, S, [[zV, o], [zH, o + (R ? ruf * R.heckHoch * 0.9 : 0.3)], [zH, o + (R ? ruf * R.heckHoch * 0.9 : 0.3) - d], [zV, o - d]], L.zweit);
      vieleck(k, S, [[zV, o - d * 1.25], [zH, o + (R ? ruf * R.heckHoch * 0.9 : 0.3) - d * 1.25], [zH, o + (R ? ruf * R.heckHoch * 0.9 : 0.3) - d * 1.7], [zV, o - d * 1.7]], L.dritt);
    } else if (L.stil === 'bauch') {
      // Bauch farbig, die Kante schwingt hinten nach oben bis zur Flosse
      const pts = [[zV, yU]], n = 24, l = zV - zH;
      for (let i = 0; i <= n; i++) { const t = i / n; pts.push([zV - l * t, mitteY - ruf * 0.42 + Math.pow(Math.max(0, t - 0.45) / 0.55, 2.2) * (yO - mitteY + ruf * 0.5)]); }
      pts.push([zH, yU]); vieleck(k, S, pts, L.zweit);
      const p2 = []; for (let i = 0; i <= n; i++) { const t = i / n; p2.push([zV - l * t, mitteY - ruf * 0.42 + Math.pow(Math.max(0, t - 0.45) / 0.55, 2.2) * (yO - mitteY + ruf * 0.5)]); }
      const p3 = p2.map(([z, y]) => [z, y + ruf * 0.11]).reverse(); vieleck(k, S, [...p2, ...p3], L.dritt);
    } else if (L.stil === 'heck') {
      const zA = R ? R.zN - R.L + R.heck * 1.15 : zH + 1.6;
      vieleck(k, S, [[zA, yU], [zA - h * 1.1, yO], [zH, yO], [zH, yU]], L.zweit);
      vieleck(k, S, [[zA + h * 0.22, yU], [zA + h * 0.22 - h * 1.1, yO], [zA + h * 0.1 - h * 1.1, yO], [zA + h * 0.1, yU]], L.dritt);
    }
    if (R) {
      // Fenster des Cockpits: Frontscheibe um die Nase herum und zwei Seitenfenster
      const b = t => bugBei(R, t), ob = t => b(t).yc + b(t).rr, f = R.r;
      glasMalen(k, S, [[b(0.4).z, ob(0.4) + 0.1 * f], [b(0.66).z, ob(0.66) + 0.1 * f], [b(0.7).z, ob(0.66) - 0.42 * f], [b(0.42).z, ob(0.4) - 0.3 * f]]);
      glasMalen(k, S, [[b(0.72).z, ob(0.68) - 0.02 * f], [b(0.9).z, ob(0.8) - 0.02 * f], [b(0.92).z, ob(0.8) - 0.3 * f], [b(0.74).z, ob(0.66) - 0.42 * f]]);
      // schwarze Nasenkappe (Radar) nur als feiner Ring
      k.strokeStyle = 'rgba(70,76,84,0.55)'; k.lineWidth = 2; k.beginPath(); k.moveTo(S.X(b(0.2).z), S.Y(yO)); k.lineTo(S.X(b(0.2).z), S.Y(yU)); k.stroke();
      // Fensterreihe und Türen
      const F = T.fenster, tueren = T.tueren || [];
      if (!L.fracht) for (let z = F.von; z >= F.bis; z -= F.abstand) {
        if (tueren.some(t => Math.abs(t - z) < F.abstand * 0.9)) continue;
        const heckT = Math.max(0, (R.zN - R.L + R.heck - z) / R.heck), y = F.y + R.heckHoch * R.r * Math.pow(heckT, 1.35) * 0.6;
        k.fillStyle = '#1e2a36'; const x = S.X(z), yy = S.Y(y), w = Math.max(3, F.b * S.mx), hh = F.h * (S.ph / h);
        k.beginPath(); if (k.roundRect) k.roundRect(x - w / 2, yy - hh / 2, w, hh, Math.min(w, hh) * 0.4); else k.rect(x - w / 2, yy - hh / 2, w, hh); k.fill();
      }
      k.strokeStyle = 'rgba(60,66,74,0.75)'; k.lineWidth = 2;
      for (const z of tueren) { const w = (T.klein ? 0.75 : 0.95) * S.mx; k.strokeRect(S.X(z) - w / 2, S.Y(F.y + F.h * 1.4), w, S.Y(F.y - R.r * 0.75) - S.Y(F.y + F.h * 1.4));
        if (!T.klein && !L.fracht) { k.fillStyle = '#1e2a36'; k.fillRect(S.X(z) - 3, S.Y(F.y + F.h * 0.5), 6, F.h * (S.ph / h) * 0.9); } }
      if (L.fracht) { k.lineWidth = 3; const z = R.zN - R.nase - 4, w = 3.6 * S.mx; k.strokeRect(S.X(z) - w / 2, S.Y(R.r * 0.75), w, S.Y(-R.r * 0.3) - S.Y(R.r * 0.75)); }
      // Name der Gesellschaft vorn über den Fenstern, Kennzeichen hinten
      if (L.name) schrift(k, S, links, L.name, R.zN - R.nase - R.L * 0.13, L.fracht ? F.y : F.y + F.h * 0.5 + R.r * 0.33, R.r * (L.fracht ? 0.7 : 0.52), L.zweit, (L.kursiv ? 'italic ' : '') + 'bold', 1);
      schrift(k, S, links, L.kenn, R.zN - R.L + R.heck * 0.95, F.y - F.h - R.r * 0.22, R.r * 0.17, L.stil === 'heck' ? '#ffffff' : '#30353b', 'bold', 1);
    } else {
      for (const G of T.glas) glasMalen(k, S, G);
      // Motorhaube und Kennzeichen bei den Kleinen
      if (T.art === 'klein') { vieleck(k, S, [[2.16, yO], [zV, yO], [zV, yU], [2.16, yU]], '#2a2d31'); k.strokeStyle = 'rgba(60,66,74,0.65)'; k.lineWidth = 2; k.beginPath(); k.moveTo(S.X(1.15), S.Y(0.42)); k.lineTo(S.X(1.15), S.Y(-0.5)); k.stroke();
        schrift(k, S, links, L.kenn, -2.4, 0.28, 0.22, L.zweit, 'bold', 0.95); schrift(k, S, links, T.name, 1.6, 0.2, 0.09, L.zweit, 'italic bold', 1);
      } else { vieleck(k, S, [[zV, -0.02], [1.2, -0.06], [1.2, -0.11], [zV, -0.07]], L.zweit); schrift(k, S, links, L.kenn, -2.6, 0.02, 0.1, L.zweit, 'bold', 1); }
    }
    k.restore();
  }
  // Seitenflosse
  for (const [S, links] of [[A.FL, true], [A.FR, false]]) {
    k.save(); k.beginPath(); k.rect(S.px, S.py, S.pb, S.ph); k.clip();
    k.fillStyle = L.flosse; k.fillRect(S.px, S.py, S.pb, S.ph);
    const P = T.sl.pkt, o = P[P.length - 1], u = P[0], gr = (o[0] - u[0]), ym = u[0] + gr * 0.55, t = 0.55, zm = (u[1] + (o[1] - u[1]) * t) - (u[2] + (o[2] - u[2]) * t) * 0.5;
    const hell = L.flosse === L.grund ? L.zweit : '#ffffff';
    if (L.zeichen) zeichen(k, S, L.zeichen, zm, ym, gr * (T.klein ? 0.5 : 0.62), hell, L.dritt);
    else { vieleck(k, S, [[S.z1, u[0] + gr * 0.5], [S.z0, u[0] + gr * 0.95], [S.z0, u[0] + gr * 0.8], [S.z1, u[0] + gr * 0.35]], L.zweit); vieleck(k, S, [[S.z1, u[0] + gr * 0.3], [S.z0, u[0] + gr * 0.75], [S.z0, u[0] + gr * 0.68], [S.z1, u[0] + gr * 0.23]], L.dritt); }
    if (L.flosse !== L.grund && L.stil !== 'heck') vieleck(k, S, [[S.z1, u[0] - 0.2], [S.z0, u[0] - 0.2], [S.z0, u[0] + gr * 0.06], [S.z1, u[0] + gr * 0.06]], L.dritt);
    k.restore();
  }
  if (!T.klein) return c;
  // Kleine Flugzeuge brauchen kein so großes Bild
  const kl = document.createElement('canvas'); kl.width = kl.height = BILD / 2; kl.getContext('2d').drawImage(c, 0, 0, BILD / 2, BILD / 2); return kl;
}
const STOFF = {};
function stoffVon(typ, lack) {
  const n = typ + '|' + lack;
  if (!STOFF[n]) STOFF[n] = lackMaterial(lackBild(TYPEN[typ], lackDaten(lack)));
  return STOFF[n];
}

// ---------------------------------------------------------------- Formen
const FORM = {};
function formen(typ) {
  if (!FORM[typ]) { const T = teileVon(typ); FORM[typ] = { fest: T.fest.form(), fahrwerk: T.fahrwerk.form(), prop: T.prop.ecken ? T.prop.form() : null, alles: null }; }
  return FORM[typ];
}
// Abgestellt: alles in einer Form (ein Zeichenaufruf). Steht mit den Rädern auf y = 0 und schaut nach +z.
export function verkehrGeparkt(typ, lack) {
  const F = formen(typ), T = teileVon(typ);
  if (!F.alles) {
    const alles = new Teil().dazu(T.fest).dazu(T.fahrwerk).dazu(T.prop);
    // Ein Segelflugzeug liegt am Boden auf Rad, Sporn und einer Flügelspitze
    const lage = TYPEN[typ].fahrwerk.einrad ? schieb(0, 0, 0.15).multiply(M4().makeRotationZ(0.135)).multiply(M4().makeRotationX(-0.115)).multiply(schieb(0, 0, -0.15)) : null;
    F.alles = (lage ? new Teil().dazu(alles, lage) : alles).form();
  }
  return { form: F.alles, stoff: stoffVon(typ, lack || LACKE_VON[typ][0]) };
}

// Weicher Lichtschein um eine Lampe
let SCHEIN = null;
function scheinBild() {
  if (SCHEIN) return SCHEIN;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), v = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  v.addColorStop(0, 'rgba(255,255,255,1)'); v.addColorStop(0.25, 'rgba(255,255,255,0.45)'); v.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = v; x.fillRect(0, 0, 64, 64); SCHEIN = new THREE.CanvasTexture(c); return SCHEIN;
}
const SCHEIBE = new THREE.MeshBasicMaterial({ color: 0x555555, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });

// Ein Flugzeug, das sich bewegt. stelle(a, dt, abstand): a = { x, y, z, kurs, nick, roll, raeder (0 = eingefahren … 1), motor, licht }
export function baueVerkehr(typ, lack) {
  const T = TYPEN[typ], F = formen(typ), Te = teileVon(typ), mat = stoffVon(typ, lack || LACKE_VON[typ][0]), g = new THREE.Group();
  g.rotation.order = 'YXZ';
  const koerper = new THREE.Mesh(F.fest, mat); g.add(koerper);
  const fw = new THREE.Mesh(F.fahrwerk, mat); g.add(fw);
  const prop = F.prop ? new THREE.Mesh(F.prop, mat) : null; if (prop) g.add(prop);
  // Fertiges 3D-Modell aus Meshy (js/verkehrmodelle.js): nur für die Lackierung, die das Modell trägt, und nur in der Nähe
  let echt = null;
  const M = MODELLE[typ];
  if (M && (lack || LACKE_VON[typ][0]) === M.lack) ladeModell(typ).then(fertig => {
    if (!fertig) return;
    const soll = new THREE.Box3(), b = new THREE.Box3();
    for (const f of [F.fest, F.fahrwerk]) { f.computeBoundingBox(); b.copy(f.boundingBox); soll.union(b); }
    const teile = aufMass(typ, soll, T.fahrwerk.fest, T.triebwerke);
    if (!teile) return;
    echt = { fest: new THREE.Mesh(teile.fest, fertig.stoff), fw: teile.fahrwerk ? new THREE.Mesh(teile.fahrwerk, fertig.stoff) : null,
      blaetter: teile.blaetter.map(t => { const m = new THREE.Mesh(t.geo, fertig.stoff); m.position.copy(t.nabe); m.visible = false; g.add(m); return m; }) };
    // Bei laufendem Motor sieht man die Blätter nur verwischt: dasselbe Material, aber durchscheinend
    if (echt.blaetter.length) { echt.schnell = fertig.stoff.clone(); echt.schnell.transparent = true; echt.schnell.opacity = 0.35; echt.schnell.depthWrite = false; }
    echt.fest.visible = false; g.add(echt.fest);
    if (echt.fw) { echt.fw.visible = false; g.add(echt.fw); }
  });
  const scheiben = Te.scheiben.map(([x, y, z, R]) => { const m = new THREE.Mesh(new THREE.CircleGeometry(R, 24), SCHEIBE); m.position.set(x, y, z); m.userData.ort = m.position.clone(); g.add(m); return m; });
  const lampe = (farbe, x, y, z, gross) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: scheinBild(), color: farbe, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.set(x, y, z); s.scale.set(gross, gross, 1); s.userData.gross = gross; g.add(s); return s;
  };
  const Li = T.licht, fl = flBei(T.fluegel, Li.halb), yAus = fl.hoch + Te.hoch, gr = T.klein ? 0.5 : 1.4;
  const L = { rot: lampe(0xff2a1a, Li.halb, yAus, fl.nase - 0.2, gr), gruen: lampe(0x1aff4a, -Li.halb, yAus, fl.nase - 0.2, gr),
    blitzL: lampe(0xffffff, Li.halb, yAus, fl.nase - 0.5, gr * 2.4), blitzR: lampe(0xffffff, -Li.halb, yAus, fl.nase - 0.5, gr * 2.4),
    heck: lampe(0xffffff, 0, Li.heck[0] + Te.hoch, Li.heck[1], gr * 0.8), dreh: lampe(0xff1a10, 0, Li.oben[0] + Te.hoch + 0.1, Li.oben[1], gr * 1.4),
    lande: lampe(0xfffbe0, 0, Te.hoch - (T.rohr ? T.rohr.r * 0.5 : 0.3), T.fahrwerk.bug || 1, gr * 2.6) };
  let uhr = Math.random() * 3;
  return {
    gruppe: g, typ,
    stelle(a, dt, abstand = 100) {
      g.position.set(a.x, a.y, a.z); g.rotation.set(-(a.nick || 0), -a.kurs, a.roll || 0);
      const raeder = T.fahrwerk.fest || a.raeder > 0.5;
      const nah = !!echt && abstand < NAH[T.klein ? 'klein' : 'gross'];
      koerper.visible = !nah; fw.visible = !nah && raeder;
      if (echt) { echt.fest.visible = nah; if (echt.fw) echt.fw.visible = nah && raeder; }
      const laeuft = a.motor !== false && T.triebwerke.length > 0;
      if (prop) prop.visible = !laeuft && !nah; for (const s of scheiben) s.visible = laeuft;
      uhr += dt;
      if (echt) for (const m of echt.blaetter) { m.visible = nah; m.material = laeuft ? echt.schnell : geladen(typ).stoff; if (laeuft) m.rotation.z += 19 * dt; }
      // Die verwischte Scheibe sitzt an der Nabe des Modells, das man gerade sieht (die Triebwerke liegen dort etwas anders)
      for (const s of scheiben) { const m = nah && echt.blaetter.find(b => Math.sign(Math.round(b.position.x)) === Math.sign(Math.round(s.userData.ort.x))); s.position.copy(m ? m.position : s.userData.ort); }
      // Lichter wachsen mit dem Abstand ein wenig mit, damit man andere Flugzeuge von weitem blinken sieht
      const mal = Math.max(1, abstand / 350), an = a.licht !== false && T.art !== 'segler';
      for (const n in L) { const s = L[n]; s.scale.setScalar(s.userData.gross * (n.startsWith('blitz') || n === 'dreh' || n === 'lande' ? mal : Math.sqrt(mal))); }
      L.rot.visible = L.gruen.visible = L.heck.visible = an;
      L.dreh.visible = an && (uhr % 1.1) < 0.3;
      const b = uhr % 1.4; L.blitzL.visible = L.blitzR.visible = an && a.blitz !== false && (b < 0.07 || (b > 0.18 && b < 0.25));
      L.lande.visible = an && !!a.lande;
    }
  };
}
