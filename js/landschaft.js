// Flugsimulator – was auf dem Boden steht: Dörfer, Bauernhöfe, Städte, Landstraßen und Bäume.
//
// Überall im Alpenvorland gibt es etwas zu sehen. Das wären aber viel zu viele Häuser und Bäume, um alle auf einmal zu zeichnen.
// Deshalb wird nur gebaut, was in der Nähe des Flugzeugs liegt: Die Gegend ist in „Kacheln“ geteilt (Quadrate).
// Fliegt man weiter, werden vorn neue Kacheln gebaut (höchstens ein paar Millisekunden pro Bild) und hinten alte weggeworfen.
// Weiter weg wird gespart: nur ein Teil der Häuser, nur jeder zweite Baum, keine Straßen.
//
// Vorbilder aus den Geschwister-Spielen: Giebelhäuser und Bauernhöfe aus dem Rennspiel (js/stadtbau.js: kiste, giebel, bauernhoefe),
// Bäume als zwei Bild-Tafeln über Kreuz aus dem Rennspiel (js/modelle.js: baumBild, die Bilder sind die Baum-Modelle aus Powershot),
// alles einer Art zu EINER Form verschmolzen wie in Police Quest (js/stadtbau.js: Eimer) – so bleibt es bei wenigen Zeichenaufrufen.
//
// Die Dörfer gibt es so nicht wirklich: Das Spiel verteilt sie selbst (region.js: doerfer). Die Städte stehen dort, wo sie
// auf der Landkarte liegen, ihre Häuser und Straßen sind ausgedacht.
import { bodenHoehe, bodenArt, seeBei, flussNah, amPlatz, doerfer, landstrassen, DORF_RASTER, ORTE } from './region.js';

const THREE = window.THREE;
const bruch = v => v - Math.floor(v);
const wirr = (a, b) => bruch(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
const folge = saat => { let s = (saat * 2654435761) >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

// ---------------------------------------------------------------- Zahlen zum Einstellen
export const HAUS_KACHEL = 2000, HAUS_WEIT = 7500, HAUS_SPAR_AB = 3800;   // Häuser: Kachel 2 km, bis 7,5 km weit, ab 3,8 km gespart
export const BAUM_KACHEL = 1000, BAUM_WEIT = 3600, BAUM_SPAR_AB = 1900;   // Bäume: Kachel 1 km, bis 3,6 km weit
export const BAUM_HOCH_BIS = 2600;          // höher als so viele Meter über dem Boden: keine Bäume mehr (man sieht sie nicht)
export const WALD_ABSTAND = 19;             // so viele Meter liegen zwischen zwei Bäumen im Wald
export const ZEIT_PRO_BILD = 5;             // so viele Millisekunden darf das Bauen in einem Bild höchstens dauern

// Farben (wie im Malkasten)
const WAND = [0xf3f0e8, 0xf0ead9, 0xece2c4, 0xe4dccb, 0xf2e6bd, 0xdcd4c4, 0xe8d7b0];
const DACH = [0x8c3b2a, 0x7a3426, 0x9c4b31, 0x6d2f24, 0x55504c, 0xa35a3c];
const HOLZ = 0x7a5236, HOLZ_DUNKEL = 0x5c3d28;

// ---------------------------------------------------------------- Ein Eimer für viele Formen: am Ende EINE Form mit Eckfarben
class Eimer {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  get leer() { return !this.i.length; }
  // Viereck a b c d (gegen den Uhrzeigersinn von außen gesehen) mit einer Farbe
  viereck(a, b, c, d, farbe) { const v = this.p.length / 3; this.p.push(...a, ...b, ...c, ...d); const nn = normale(a, b, c); for (let k = 0; k < 4; k++) { this.n.push(...nn); this.c.push(farbe.r, farbe.g, farbe.b); } this.i.push(v, v + 1, v + 2, v, v + 2, v + 3); }
  dreieck(a, b, c, farbe) { const v = this.p.length / 3; this.p.push(...a, ...b, ...c); const nn = normale(a, b, c); for (let k = 0; k < 3; k++) { this.n.push(...nn); this.c.push(farbe.r, farbe.g, farbe.b); } this.i.push(v, v + 1, v + 2); }
  form() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.p.length / 3 > 65000 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere(); return g;
  }
}
function normale(a, b, c) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l];
}
const FARBEN = new Map();
const farbe = hex => { let c = FARBEN.get(hex); if (!c) { c = new THREE.Color(hex); FARBEN.set(hex, c); } return c; };
const heller = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return c; };

// Ort in einem gedrehten Rahmen: Mitte (x, z), Drehung d. u = quer, v = längs → Welt
const dreh = (x, z, d) => { const c = Math.cos(d), s = Math.sin(d); return (u, y, v) => [x + u * c + v * s, y, z - u * s + v * c]; };

// Kiste ohne Boden: w quer, l längs, von y0 bis y0 + h. oben = Farbe des Deckels (sonst wie die Wand)
function kiste(E, x, y0, z, w, h, l, d, wand, oben) {
  const P = dreh(x, z, d), a = w / 2, b = l / 2, y1 = y0 + h, f = farbe(wand);
  const e = [P(-a, y0, -b), P(a, y0, -b), P(a, y0, b), P(-a, y0, b), P(-a, y1, -b), P(a, y1, -b), P(a, y1, b), P(-a, y1, b)];
  E.viereck(e[1], e[0], e[4], e[5], f); E.viereck(e[2], e[1], e[5], e[6], f); E.viereck(e[3], e[2], e[6], e[7], f); E.viereck(e[0], e[3], e[7], e[4], f);
  E.viereck(e[4], e[7], e[6], e[5], oben !== undefined ? farbe(oben) : f);
}
// Satteldach: First längs (v), Breite w quer, Länge l, Firsthöhe h über y0. Giebel-Dreiecke in Wandfarbe.
function giebel(E, x, y0, z, w, l, h, d, dach, wand, ueber = 0.7) {
  const P = dreh(x, z, d), a = w / 2 + ueber, b = l / 2 + ueber * 0.6, f = farbe(dach), g = farbe(wand), dy = -ueber * h / (w / 2);
  const r0 = P(0, y0 + h, -b), r1 = P(0, y0 + h, b);
  E.viereck(P(a, y0 + dy, -b), r0, r1, P(a, y0 + dy, b), f);
  E.viereck(P(-a, y0 + dy, b), r1, r0, P(-a, y0 + dy, -b), f);
  const c = w / 2, bb = l / 2;
  E.dreieck(P(-c, y0, -bb), P(0, y0 + h, -bb), P(c, y0, -bb), g);
  E.dreieck(P(c, y0, bb), P(0, y0 + h, bb), P(-c, y0, bb), g);
}
// Runde Form um eine senkrechte Achse (Zwiebel auf dem Kirchturm, Silo): profil = [[Halbmesser, Höhe], …] von unten nach oben
function rund(E, x, y0, z, profil, n, hex) {
  const f = farbe(hex);
  for (let k = 1; k < profil.length; k++) {
    const [r0, h0] = profil[k - 1], [r1, h1] = profil[k];
    for (let s = 0; s < n; s++) {
      const w0 = s / n * Math.PI * 2, w1 = (s + 1) / n * Math.PI * 2;
      const a = [x + Math.cos(w0) * r0, y0 + h0, z + Math.sin(w0) * r0], b = [x + Math.cos(w1) * r0, y0 + h0, z + Math.sin(w1) * r0];
      const c = [x + Math.cos(w1) * r1, y0 + h1, z + Math.sin(w1) * r1], e = [x + Math.cos(w0) * r1, y0 + h1, z + Math.sin(w0) * r1];
      if (r1 < 0.01) E.dreieck(b, a, e, f); else E.viereck(b, a, e, c, f);
    }
  }
}
// Band über dem Boden (Straße): punkte = [[x, z], …]
function band(E, punkte, breit, hex, hoch = 0.9) {
  const f = farbe(hex);
  let vor = null;
  for (let k = 0; k < punkte.length; k++) {
    const a = punkte[Math.max(0, k - 1)], b = punkte[Math.min(punkte.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const qx = (b[1] - a[1]) / l * breit / 2, qz = -(b[0] - a[0]) / l * breit / 2, [x, z] = punkte[k];
    const y = Math.max(bodenHoehe(x, z), bodenHoehe(x + qx, z + qz), bodenHoehe(x - qx, z - qz)) + hoch;
    const jetzt = [[x + qx, y, z + qz], [x - qx, y, z - qz]];
    if (vor && !seeBei(x, z)) E.viereck(vor[0], vor[1], jetzt[1], jetzt[0], f);
    vor = jetzt;
  }
}

// ---------------------------------------------------------------- Häuser
const wahl = (r, liste) => liste[Math.floor(r() * liste.length) % liste.length];
// Ein Wohnhaus mit Satteldach, manchmal mit Holz-Balkon (wie im Voralpenland)
function wohnhaus(E, r, x, z, d, gross = 1) {
  const w = (9 + r() * 4) * gross, l = (11 + r() * 5) * gross, stock = r() < 0.7 ? 2 : 1, h = stock * 2.9 + 0.6, y = bodenHoehe(x, z) - 1.5;
  const wand = wahl(r, WAND), dach = wahl(r, DACH);
  kiste(E, x, y, z, w, h + 1.5, l, d, wand);
  if (stock === 2 && r() < 0.45) kiste(E, x, y + 1.5 + 3.4, z, w + 1.6, 0.9, l * 0.7, d, HOLZ_DUNKEL);               // Balkon
  giebel(E, x, y + h + 1.5, z, w, l, 2.6 + w * 0.12, d, dach, wand);
}
// Bauernhof (Einfirsthof): vorn das Wohnhaus, hinten unter demselben Dach Stall und Scheune aus Holz. Dazu ein Schuppen, manchmal ein Silo.
function bauernhof(E, r, x, z, d) {
  const w = 12 + r() * 3, l1 = 12 + r() * 4, l2 = 16 + r() * 12, h = 6.6, y = bodenHoehe(x, z) - 1.5, dach = wahl(r, DACH), wand = wahl(r, WAND);
  const P = dreh(x, z, d), [wx, , wz] = P(0, 0, -l2 / 2), [sx, , sz] = P(0, 0, l1 / 2);
  kiste(E, wx, y, wz, w, h + 1.5, l1, d, wand);
  kiste(E, sx, y, sz, w, h + 1.5, l2, d, HOLZ);
  giebel(E, x, y + h + 1.5, z, w, l1 + l2, 3.6, d, dach, HOLZ);
  // Schuppen daneben
  const [qx, , qz] = P(w / 2 + 9, 0, l1 * 0.2), qd = d + (r() - 0.5) * 0.3;
  kiste(E, qx, bodenHoehe(qx, qz) - 1.5, qz, 9, 5.5, 14, qd, HOLZ_DUNKEL); giebel(E, qx, bodenHoehe(qx, qz) + 4, qz, 9, 14, 2.2, qd, 0x6e6a66, HOLZ_DUNKEL);
  if (r() < 0.35) { const [ix, , iz] = P(-w / 2 - 5, 0, l2 * 0.4); rund(E, ix, bodenHoehe(ix, iz) - 1, iz, [[2.4, 0], [2.4, 14], [2.6, 14], [0, 16]], 8, 0xc9cbcc); }
}
// Kirche mit Zwiebelturm, dazu der weiß-blaue Maibaum
function kirche(E, r, x, z, d, gross = 1) {
  const y = bodenHoehe(x, z) - 2, P = dreh(x, z, d), schiffL = 22 * gross, schiffW = 11 * gross, wand = 0xf4f1ea, dach = wahl(r, [0x8c3b2a, 0x6d2f24, 0x55504c]);
  kiste(E, x, y, z, schiffW, 11 * gross, schiffL, d, wand); giebel(E, x, y + 11 * gross, z, schiffW, schiffL, 6 * gross, d, dach, wand);
  const [tx, , tz] = P(0, 0, -schiffL / 2 - 3.5 * gross), th = (24 + r() * 8) * gross, tb = 6.5 * gross;
  kiste(E, tx, y, tz, tb, th, tb, d, wand);
  const zw = r() < 0.6 ? 0x4f7d63 : 0x5b3a2c;          // Zwiebel: grünes Kupfer oder dunkle Schindeln
  if (r() < 0.75) rund(E, tx, y + th, tz, [[tb * 0.55, 0], [tb * 0.62, 1.2], [tb * 0.72, 2.6], [tb * 0.5, 4.4], [tb * 0.16, 5.6], [tb * 0.13, 7], [tb * 0.3, 7.8], [tb * 0.12, 9], [0, 11.5]].map(([a, b]) => [a, b * gross]), 8, zw);
  else rund(E, tx, y + th, tz, [[tb * 0.72, 0], [0, 10 * gross]], 4, dach);                 // Spitzturm
  const [mx, , mz] = P(schiffW / 2 + 14, 0, 4), mh = 26;
  for (let k = 0; k < 7; k++) rund(E, mx, y + 2 + k * mh / 7, mz, [[0.32, 0], [0.32 - k * 0.025, mh / 7]], 5, k % 2 ? 0x2a62b8 : 0xf6f6f6);
}

// ---------------------------------------------------------------- Ein Dorf: zwei bis vier Straßen von der Kirche weg, Häuser an beiden Seiten
function dorfBauen(E, S, D, spar) {
  const r = folge(D.nr * 7 + 3);
  const strassen = D.weiler ? 1 + Math.floor(r() * 2) : 2 + Math.floor(r() * 3), w0 = r() * Math.PI * 2;
  if (!D.weiler) kirche(E, r, D.x, D.z, w0 + 0.4, 0.8 + r() * 0.35);
  for (let k = 0; k < strassen; k++) {
    const w = w0 + k * Math.PI * 2 / strassen + (r() - 0.5) * 0.7, lang = D.r * (0.8 + r() * 0.5), knick = (r() - 0.5) * 0.6, weg = [];
    for (let s = D.weiler ? 0 : 16; s <= lang; s += 22) {
      const ww = w + knick * s / lang, x = D.x + Math.cos(ww) * s, z = D.z + Math.sin(ww) * s; weg.push([x, z]);
      for (const seite of [-1, 1]) {
        if (r() < (D.weiler ? 0.45 : 0.18) || (spar && r() < 0.4)) continue;
        const ab = 14 + r() * 6, hx = x - Math.sin(ww) * ab * seite, hz = z + Math.cos(ww) * ab * seite;
        if (seeBei(hx, hz) || flussNah(hx, hz) < 25) continue;
        const d = Math.PI / 2 - ww + (r() < 0.5 ? 0 : Math.PI / 2) + (r() - 0.5) * 0.15;
        if (r() < (D.weiler ? 0.6 : 0.22)) bauernhof(E, r, hx, hz, d); else wohnhaus(E, r, hx, hz, d);
      }
    }
    if (S && weg.length > 1) band(S, [[D.x, D.z], ...weg], 5.5, 0x77787a, 0.7);
  }
}

// ---------------------------------------------------------------- Städte: Häuser in einem Raster, in der Mitte höher und dichter
function stadtBauen(E, o, x0, z0, x1, z1, spar) {
  const C = o.gross === 3 ? 62 : o.gross === 2 ? 44 : 36;
  for (let i = Math.floor(x0 / C); i * C < x1; i++) for (let j = Math.floor(z0 / C); j * C < z1; j++) {
    const x = (i + 0.5) * C, z = (j + 0.5) * C, ab = Math.hypot(x - o.x, z - o.z);
    if (x < x0 || x >= x1 || z < z0 || z >= z1 || ab > o.r * (0.78 + 0.22 * Math.sin(Math.atan2(z - o.z, x - o.x) * 5 + o.x))) continue;
    const mitte = 1 - ab / o.r, r = folge(i * 7919 + j * 104729);
    if (r() > 0.35 + 0.6 * mitte + (o.gross === 3 ? 0.1 : 0) || (spar && r() < 0.6)) continue;
    if (wirr(Math.floor(x / 320), Math.floor(z / 320)) < 0.08 || seeBei(x, z) || flussNah(x, z) < 45) continue;     // Park, See, Fluss
    if (ab < 60) continue;                                                                                           // Platz vor der Kirche
    const y = bodenHoehe(x, z) - 1.5;
    if (o.gross === 3 && mitte > 0.4) {                    // Großstadt: Häuserblock mit flachem Dach
      const h = 12 + mitte * 16 + r() * 10, w = C * (0.72 + r() * 0.15), l = C * (0.72 + r() * 0.15);
      kiste(E, x, y, z, w, h + 1.5, l, 0, wahl(r, [0xd8d0c0, 0xc9c1b0, 0xe2dbcc, 0xbdb6aa, 0xd5c6a8]), wahl(r, [0x5c5a58, 0x7a3a2c, 0x6a6866]));
    } else if (mitte > 0.55) {                             // Altstadt: drei-, vierstöckige Häuser mit steilem Dach
      const w = C * 0.62, l = C * (0.7 + r() * 0.2), h = 8 + r() * 5 + mitte * 4, d = r() < 0.5 ? 0 : Math.PI / 2, wand = wahl(r, WAND);
      kiste(E, x, y, z, w, h + 1.5, l, d, wand); giebel(E, x, y + h + 1.5, z, w, l, 5 + r() * 2, d, wahl(r, DACH), wand);
    } else {                                               // Wohngebiet: die Straßen eines Viertels laufen schräg, die Häuser stehen nicht genau im Raster
      const vd = wirr(Math.floor(x / 500), Math.floor(z / 500)) * 0.8 - 0.4;
      wohnhaus(E, r, x + (r() - 0.5) * C * 0.4, z + (r() - 0.5) * C * 0.4, vd + (r() - 0.5) * 0.25 + (r() < 0.5 ? 0 : Math.PI / 2), o.gross >= 2 && r() < 0.3 ? 1.3 : 1);
    }
  }
}

// ---------------------------------------------------------------- Einzelne Bauernhöfe draußen auf den Feldern
const HOF_RASTER = 950;
let dorfFach = null;
function dorfNah(x, z, weit) {
  if (!dorfFach) { dorfFach = new Map(); for (const D of doerfer()) { const k = Math.floor(D.x / DORF_RASTER) + ':' + Math.floor(D.z / DORF_RASTER); if (!dorfFach.has(k)) dorfFach.set(k, []); dorfFach.get(k).push(D); } }
  const i = Math.floor(x / DORF_RASTER), j = Math.floor(z / DORF_RASTER);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const D of dorfFach.get((i + a) + ':' + (j + b)) || []) if (Math.hypot(D.x - x, D.z - z) < D.r + weit) return D;
  return null;
}
export function hoefeIn(x0, z0, x1, z1) {
  const raus = [];
  for (let i = Math.floor(x0 / HOF_RASTER); i * HOF_RASTER < x1; i++) for (let j = Math.floor(z0 / HOF_RASTER); j * HOF_RASTER < z1; j++) {
    if (wirr(i + 0.5, j - 0.25) > 0.42) continue;
    const x = (i + 0.15 + 0.7 * wirr(i, j + 9)) * HOF_RASTER, z = (j + 0.15 + 0.7 * wirr(i - 4, j)) * HOF_RASTER;
    if (x < x0 || x >= x1 || z < z0 || z >= z1) continue;
    if (bodenArt(x, z) !== 'feld' || bodenArt(x + 30, z + 30) !== 'feld' || amPlatz(x, z, 150) || dorfNah(x, z, 250) || flussNah(x, z) < 60) continue;
    raus.push({ x, z, d: wirr(i * 3, j * 3) * Math.PI * 2, nr: i * 7333 + j * 9973 });
  }
  return raus;
}

// ---------------------------------------------------------------- Eine Kachel mit Häusern und Straßen
function hausKachel(i, j, spar) {
  const G = HAUS_KACHEL, x0 = i * G, z0 = j * G, x1 = x0 + G, z1 = z0 + G, E = new Eimer(), S = spar ? null : new Eimer();
  for (const D of doerfer()) if (D.x >= x0 && D.x < x1 && D.z >= z0 && D.z < z1) dorfBauen(E, S, D, spar);
  for (const o of ORTE) if (o.x + o.r > x0 && o.x - o.r < x1 && o.z + o.r > z0 && o.z - o.r < z1) stadtBauen(E, o, x0, z0, x1, z1, spar);
  for (const h of hoefeIn(x0, z0, x1, z1)) { if (spar && wirr(h.x, h.z) < 0.4) continue; bauernhof(E, folge(h.nr), h.x, h.z, h.d); }
  // Landstraßen zwischen den Dörfern (nur nah: weit weg wären sie dünner als ein Bildpunkt und würden flimmern)
  if (S) for (const s of landstrassen()) {
    const [ax, az, mx, mz, bx, bz] = s;
    if (Math.max(ax, mx, bx) < x0 - 50 || Math.min(ax, mx, bx) > x1 + 50 || Math.max(az, mz, bz) < z0 - 50 || Math.min(az, mz, bz) > z1 + 50) continue;
    const l = Math.hypot(bx - ax, bz - az), n = Math.max(4, Math.ceil(l / 45)), stueck = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n, u = 1 - t, x = u * u * ax + 2 * u * t * mx + t * t * bx, z = u * u * az + 2 * u * t * mz + t * t * bz;
      const drin = x >= x0 - 45 && x < x1 + 45 && z >= z0 - 45 && z < z1 + 45;
      if (drin) stueck.push([x, z]); else if (stueck.length) { if (stueck.length > 1) band(S, stueck, 6.5, 0x6b6e72, 1.0); stueck.length = 0; }
    }
    if (stueck.length > 1) band(S, stueck, 6.5, 0x6b6e72, 1.0);
  }
  return { haus: E.leer ? null : E.form(), strasse: !S || S.leer ? null : S.form() };
}

// ---------------------------------------------------------------- Bäume: zwei Bild-Tafeln über Kreuz, alle einer Kachel in einer Form
// Das Bild bilder/baeume.webp: Fichte von zwei Seiten (je 288 Punkte breit), Laubbaum von zwei Seiten (je 512), 512 hoch.
const BAUM_BILD = { fichte: [0, 288 / 1600, 576 / 1600, 288 / 512], laub: [576 / 1600, 1088 / 1600, 1, 1] };
class BaumEimer {
  constructor() { this.p = []; this.uv = []; this.c = []; this.i = []; }
  baum(art, x, y, z, hoch, hell, d) {
    const [u0, um, u1, breit] = BAUM_BILD[art], b = hoch * breit / 2, v = this.p.length / 3, c = Math.cos(d) * b, s = Math.sin(d) * b;
    this.p.push(x - c, y, z + s, x + c, y, z - s, x + c, y + hoch, z - s, x - c, y + hoch, z + s, x - s, y, z - c, x + s, y, z + c, x + s, y + hoch, z + c, x - s, y + hoch, z - c);
    this.uv.push(u0, 0, um, 0, um, 1, u0, 1, um, 0, u1, 0, u1, 1, um, 1);
    for (let k = 0; k < 8; k++) this.c.push(hell[0], hell[1], hell[2]);
    this.i.push(v, v + 1, v + 2, v, v + 2, v + 3, v + 4, v + 5, v + 6, v + 4, v + 6, v + 7);
  }
  form() {
    if (!this.i.length) return null;
    const g = new THREE.BufferGeometry(), n = this.p.length / 3, nor = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) nor[k * 3 + 1] = 1;                       // alle Normalen nach oben: beide Tafeln gleich hell
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(n > 65000 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); return g;
  }
}
const TOENE = [[0.82, 0.84, 0.8], [0.7, 0.78, 0.68], [0.86, 0.85, 0.74], [0.64, 0.7, 0.64], [0.78, 0.82, 0.7]];
function baumKachel(i, j, spar) {
  const G = BAUM_KACHEL, x0 = i * G, z0 = j * G, B = new BaumEimer(), A = spar ? WALD_ABSTAND * 1.45 : WALD_ABSTAND, gr = spar ? 1.15 : 1;
  // Wald
  for (let a = Math.floor(x0 / A); a * A < x0 + G; a++) for (let b = Math.floor(z0 / A); b * A < z0 + G; b++) {
    const r1 = wirr(a * 1.3, b * 0.7), r2 = wirr(a * 0.31 + 5, b * 1.7), x = (a + 0.1 + 0.8 * r1) * A, z = (b + 0.1 + 0.8 * r2) * A;
    if (x < x0 || x >= x0 + G || z < z0 || z >= z0 + G) continue;
    const h = bodenHoehe(x, z); if (bodenArt(x, z, h) !== 'wald') continue;
    const r3 = wirr(a + 17, b - 3), fichte = r3 < (h > 250 ? 0.85 : 0.62);
    B.baum(fichte ? 'fichte' : 'laub', x, h - 2, z, (fichte ? 21 + r1 * 11 : 15 + r2 * 9) * gr, TOENE[Math.floor(r2 * 5)], r3 * 6.28);
  }
  // einzelne Bäume auf Wiesen und an Feldwegen
  const E = 140;
  for (let a = Math.floor(x0 / E); a * E < x0 + G; a++) for (let b = Math.floor(z0 / E); b * E < z0 + G; b++) {
    if (wirr(a + 0.3, b + 0.6) > 0.07) continue;
    const x = (a + wirr(a, b + 2)) * E, z = (b + wirr(a + 2, b)) * E; if (x < x0 || x >= x0 + G || z < z0 || z >= z0 + G) continue;
    const h = bodenHoehe(x, z); if (bodenArt(x, z, h) !== 'feld' || amPlatz(x, z, 60)) continue;
    B.baum('laub', x, h - 1, z, 13 + 7 * wirr(a, b), TOENE[Math.floor(wirr(b, a) * 5)], wirr(a, -b) * 6.28);
  }
  // Obstwiesen rund um die Dörfer und Bäume an den Höfen
  const rund = (x, z, r0, r1, n, saat) => { const r = folge(saat); for (let k = 0; k < n; k++) { const w = r() * 6.28, ab = r0 + r() * (r1 - r0), bx = x + Math.cos(w) * ab, bz = z + Math.sin(w) * ab; if (bx < x0 || bx >= x0 + G || bz < z0 || bz >= z0 + G || seeBei(bx, bz) || amPlatz(bx, bz, 40)) continue; B.baum('laub', bx, bodenHoehe(bx, bz) - 1, bz, 8 + r() * 7, TOENE[Math.floor(r() * 5)], r() * 6.28); } };
  for (const D of doerfer()) if (D.x > x0 - D.r * 1.5 && D.x < x0 + G + D.r * 1.5 && D.z > z0 - D.r * 1.5 && D.z < z0 + G + D.r * 1.5) rund(D.x, D.z, D.r * 0.95, D.r * 1.45, spar ? 14 : 34, D.nr * 13 + 1);
  for (const h of hoefeIn(x0 - 60, z0 - 60, x0 + G + 60, z0 + G + 60)) rund(h.x, h.z, 24, 45, 5, h.nr + 5);
  return B.form();
}

// ---------------------------------------------------------------- Kacheln: bauen, was nah ist, wegwerfen, was weit weg ist
class Kacheln {
  constructor(gruppe, groesse, weit, sparAb, bauen) { this.gruppe = gruppe; this.g = groesse; this.weit = weit; this.sparAb = sparAb; this.bauen = bauen; this.da = new Map(); this.liste = []; this.an = true; }
  // Welche Kacheln braucht es an diesem Ort?
  planen(x, z) {
    const g = this.g, w = this.weit, soll = new Map();
    if (this.an) for (let i = Math.floor((x - w) / g); i <= Math.floor((x + w) / g); i++) for (let j = Math.floor((z - w) / g); j <= Math.floor((z + w) / g); j++) {
      const d = Math.hypot(Math.max(0, Math.abs((i + 0.5) * g - x) - g / 2), Math.max(0, Math.abs((j + 0.5) * g - z) - g / 2));   // Abstand zum nächsten Rand der Kachel
      if (d > w) continue;
      const spar = d > this.sparAb, key = i + ':' + j + (spar ? 's' : '');
      soll.set(key, { i, j, spar, d });
    }
    // was nicht mehr gebraucht wird: weg (aber eine Kachel, die nur die Spar-Stufe wechselt, bleibt, bis die neue fertig ist)
    for (const [key, k] of this.da) if (!soll.has(key) && !soll.has(k.i + ':' + k.j + (k.spar ? '' : 's'))) this.weg(key);
    this.liste = [...soll].filter(([key]) => !this.da.has(key)).sort((a, b) => a[1].d - b[1].d);
  }
  weg(key) { const k = this.da.get(key); if (!k) return; for (const m of k.teile) { this.gruppe.remove(m); m.geometry.dispose(); } this.da.delete(key); }
  // eine Kachel bauen; gibt false zurück, wenn nichts mehr zu tun ist
  eine(materialien) {
    const naechste = this.liste.shift(); if (!naechste) return false;
    const [key, k] = naechste, formen = this.bauen(k.i, k.j, k.spar), teile = [];
    for (const [name, geo] of Object.entries(formen)) if (geo) { const m = new THREE.Mesh(geo, materialien[name]); m.matrixAutoUpdate = false; this.gruppe.add(m); teile.push(m); }
    this.da.set(key, { i: k.i, j: k.j, spar: k.spar, teile });
    this.weg(k.i + ':' + k.j + (k.spar ? '' : 's'));
    return true;
  }
}

export class Landschaft {
  constructor(szene) {
    this.gruppe = new THREE.Group(); szene.add(this.gruppe);
    const haus = new THREE.MeshLambertMaterial({ vertexColors: true });
    const strasse = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const bild = new THREE.TextureLoader().load(new URL('../bilder/baeume.webp', import.meta.url).href); bild.colorSpace = THREE.SRGBColorSpace; bild.anisotropy = 4;
    const baum = new THREE.MeshLambertMaterial({ map: bild, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide });
    this.mat = { haus, strasse, baum };
    this.haeuser = new Kacheln(this.gruppe, HAUS_KACHEL, HAUS_WEIT, HAUS_SPAR_AB, hausKachel);
    this.baeume = new Kacheln(this.gruppe, BAUM_KACHEL, BAUM_WEIT, BAUM_SPAR_AB, (i, j, s) => ({ baum: baumKachel(i, j, s) }));
    this.ort = null;
  }
  // jedes Bild: Ort der Kamera. ms = so viele Millisekunden darf gebaut werden
  schritt(x, y, z, ms = ZEIT_PRO_BILD) {
    // neu planen, wenn sich die Kamera 150 m bewegt hat (oder die Höhe die Grenze für Bäume überschreitet)
    const hoch = y - bodenHoehe(x, z), baeumeAn = hoch < BAUM_HOCH_BIS;
    if (!this.ort || Math.hypot(x - this.ort[0], z - this.ort[1]) > 150 || baeumeAn !== this.baeume.an) {
      this.ort = [x, z]; this.baeume.an = baeumeAn; this.haeuser.planen(x, z); this.baeume.planen(x, z);
    }
    const t0 = performance.now();
    do {
      // abwechselnd, die nähere Kachel zuerst
      const h = this.haeuser.liste[0], b = this.baeume.liste[0];
      if (!h && !b) break;
      if (h && (!b || h[1].d <= b[1].d * 2)) this.haeuser.eine(this.mat); else this.baeume.eine(this.mat);
    } while (performance.now() - t0 < ms);
  }
  offen() { return this.haeuser.liste.length + this.baeume.liste.length; }
}
