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
import { DORF, ModellEimer, ladeDorfModelle } from './dorfmodelle.js';
import { fassadenMaterial, stadtBodenMaterial } from './fassaden.js';
import { stadtKachel, hatStadt, parkBei, stadtGruen, stadtBereit, STADT_KACHEL, STADT_WEIT, STADT_SPAR_AB, STADT_NAH_BIS } from './stadt.js';
import { mitWolkenSchatten } from './himmel.js';
import { BAUM_BILD, baumBild } from './baumbild.js';
import { heckeHier, flurRand, bodenHoehe, bodenArt, seeBei, flussNah, flussUfer, amPlatz, doerfer, landstrassen, DORF_RASTER, ORTE, waldFleck } from './region.js';

const THREE = window.THREE;
const bruch = v => v - Math.floor(v);
const wirr = (a, b) => bruch(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
const folge = saat => { let s = (saat * 2654435761) >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };

// ---------------------------------------------------------------- Zahlen zum Einstellen
export const HAUS_KACHEL = 2000, HAUS_WEIT = 7500, HAUS_SPAR_AB = 3800;   // Häuser: Kachel 2 km, bis 7,5 km weit, ab 3,8 km gespart
export const HAUS_NAH_BIS = 700;            // Kacheln, deren Rand näher ist: Häuser aus dem Reitturnier statt Kisten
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
// Jedes Dorf hat seine eigene Art (wie es aussieht, hängt an seiner Nummer und an der Gegend):
//   fachwerk = vor allem Fachwerkhäuser mit rotem oder braunem Dach
//   garten   = Wohnhäuser mit Fensterläden und Blumenkästen
//   bauern   = viele Höfe: Haus und langer Stall, Heuballen davor
//   berg     = am Alpenrand: Blockhütten und Höfe
//   weiler   = nur ein paar Höfe ohne Kirche
// Der Plan (wo was steht) ist immer derselbe – egal, ob man das Dorf von weitem (einfache Kisten) oder von nahem
// (Häuser aus dem Reitturnier) sieht. Jedes Haus hat dafür seine eigene Zufalls-Zahl (saat).
export function dorfArt(D) {
  if (D.weiler) return 'weiler';
  if (bodenHoehe(D.x, D.z) > 260) return 'berg';
  const w = wirr(D.nr * 0.37, D.nr * 0.11);
  return w < 0.36 ? 'fachwerk' : w < 0.68 ? 'garten' : 'bauern';
}
const ANTEIL = {   // wie viele Höfe, Fachwerk-, Wohnhäuser, Hütten (der Rest der Zahl bis 1)
  fachwerk: [0.12, 0.64, 0.2, 0], garten: [0.12, 0.2, 0.64, 0], bauern: [0.45, 0.33, 0.2, 0], berg: [0.25, 0.3, 0.05, 0.4], weiler: [0.6, 0.2, 0.1, 0.1]
};
const PLAENE = new Map();
export function dorfPlan(D) {
  let plan = PLAENE.get(D.nr); if (plan) return plan;
  const r = folge(D.nr * 7 + 3), art = dorfArt(D), anteil = ANTEIL[art], haufen = !D.weiler && art !== 'garten';
  const strassen = D.weiler ? 1 + Math.floor(r() * 2) : 2 + Math.floor(r() * 3), w0 = r() * Math.PI * 2;
  plan = { art, haeuser: [], wege: [], kirche: D.weiler ? null : { x: D.x, z: D.z, d: w0 + 0.4, g: 0.8 + r() * 0.35, saat: r() * 1e9 | 0 } };
  for (let k = 0; k < strassen; k++) {
    const w = w0 + k * Math.PI * 2 / strassen + (r() - 0.5) * 0.7, lang = D.r * (haufen ? 0.6 + r() * 0.4 : 0.8 + r() * 0.5), knick = (r() - 0.5) * 0.6, weg = [[D.x, D.z]];
    for (let s = D.weiler ? 0 : 16; s <= lang; s += 22) {
      const ww = w + knick * s / lang, x = D.x + Math.cos(ww) * s, z = D.z + Math.sin(ww) * s; weg.push([x, z]);
      for (const seite of [-1, 1]) {
        const leer = r(), ab = 14 + r() * 6, quer = r(), wahlArt = r(), saat = r() * 1e9 | 0, schief = r();
        if (leer < (D.weiler ? 0.45 : 0.18)) continue;
        const hx = x - Math.sin(ww) * ab * seite, hz = z + Math.cos(ww) * ab * seite;
        if (seeBei(hx, hz) || flussNah(hx, hz) < 25) continue;
        // Haus schaut mit dem Giebel zur Straße oder steht quer; am Rand des Dorfes eher Höfe
        const d = Math.PI / 2 - ww + (quer < 0.5 ? 0 : Math.PI / 2) + (schief - 0.5) * 0.15, rand = s / lang;
        let t = wahlArt - (rand > 0.6 ? 0.1 : 0), haus = 'wohn';
        if (t < anteil[0]) haus = 'hof'; else if ((t -= anteil[0]) < anteil[1]) haus = 'fachwerk'; else if ((t -= anteil[1]) < anteil[2]) haus = 'wohn'; else haus = 'huette';
        plan.haeuser.push({ x: hx, z: hz, d, haus, saat, spar: wirr(saat * 1e-5, 3.1) < 0.4 });
      }
    }
    if (weg.length > 2) plan.wege.push(weg);
  }
  const frei = (x, z, ab) => !seeBei(x, z) && flussNah(x, z) > 25 && !plan.haeuser.some(h => Math.abs(h.x - x) < ab && Math.abs(h.z - z) < ab && Math.hypot(h.x - x, h.z - z) < ab);
  if (!D.weiler && art !== 'garten') {
    // Haufendorf: rund um die Kirche stehen die Häuser dicht und kreuz und quer (wie in einem alten Dorfkern)
    const n = (art === 'berg' ? 5 : 9) + Math.floor(r() * 8);
    for (let k = 0; k < n; k++) {
      const w = r() * Math.PI * 2, ab = 38 + r() * D.r * 0.38, x = D.x + Math.cos(w) * ab, z = D.z + Math.sin(w) * ab, d = r() * Math.PI, wahlArt = r(), saat = r() * 1e9 | 0;
      if (!frei(x, z, 19)) continue;
      const haus = wahlArt < anteil[0] * 1.3 ? 'hof' : wahlArt < 0.8 ? (art === 'berg' ? 'huette' : 'fachwerk') : 'wohn';
      plan.haeuser.push({ x, z, d, haus, saat, spar: wirr(saat * 1e-5, 3.1) < 0.4 });
    }
  }
  if (art === 'garten' || (art === 'fachwerk' && r() < 0.4)) {
    // Neubaugebiet am Rand: zwei bis vier kurze, gerade Straßen nebeneinander, Häuser in Reihen
    const w = r() * Math.PI * 2, ab = D.r * (0.55 + r() * 0.25), mx = D.x + Math.cos(w) * ab, mz = D.z + Math.sin(w) * ab;
    const reihen = 2 + Math.floor(r() * 3), laenge = 110 + r() * 80, rx = Math.cos(w + Math.PI / 2), rz = Math.sin(w + Math.PI / 2), vx = Math.cos(w), vz = Math.sin(w);
    for (let k = 0; k < reihen; k++) {
      const q = (k - (reihen - 1) / 2) * 46, ax = mx + vx * q - rx * laenge / 2, az = mz + vz * q - rz * laenge / 2;
      plan.wege.push([[ax, az], [ax + rx * laenge, az + rz * laenge]]);
      for (let s = 12; s < laenge; s += 21) for (const seite of [-1, 1]) {
        const x = ax + rx * s + vx * 13 * seite, z = az + rz * s + vz * 13 * seite, saat = r() * 1e9 | 0;
        if (r() < 0.15 || !frei(x, z, 15)) continue;
        plan.haeuser.push({ x, z, d: Math.PI / 2 - w + (seite > 0 ? 0 : Math.PI), haus: r() < 0.85 ? 'wohn' : 'fachwerk', saat, spar: wirr(saat * 1e-5, 3.1) < 0.4 });
      }
    }
  }
  PLAENE.set(D.nr, plan); return plan;
}
// von weitem: einfache Kisten
function dorfBauen(E, S, D, spar) {
  const plan = dorfPlan(D);
  if (plan.kirche) { const K = plan.kirche; kirche(E, folge(K.saat), K.x, K.z, K.d, K.g); }
  for (const h of plan.haeuser) {
    if (spar && h.spar) continue;
    if (h.haus === 'hof') bauernhof(E, folge(h.saat), h.x, h.z, h.d); else wohnhaus(E, folge(h.saat), h.x, h.z, h.d, h.haus === 'huette' ? 0.75 : 1);
  }
  if (S) for (const weg of plan.wege) band(S, weg, 5.5, 0x5f6164, 0.7);
}
// von nahem: die Häuser aus dem Reitturnier, in jedem Dorf etwas anders zusammengesetzt
const sitzt = (x, z, tief = 0.6) => bodenHoehe(x, z) - tief;
function hofModell(M, r, x, z, d, art) {
  // vorn das Wohnhaus, dahinter in einer Linie (oder im Winkel) der lange Stall, daneben ein paar Heuballen
  const P = dreh(x, z, d), hausArt = art === 'berg' && r() < 0.5 ? 'huette' : 'dorfhaus';
  const hb = 1.35 + r() * 0.2, hl = 1.4 + r() * 0.25, hh = 0.95 + r() * 0.12;
  M.setze(hausArt, r() < 0.5 ? 'rot' : 'braun', x, sitzt(x, z), z, d, hb, hl, hh, 0.9 + r() * 0.15);
  // Der Stall im Modell ist 20 m lang (quer) und 9 m breit (längs). sl, sb = strecken
  const winkel = r() < 0.4, sl = 0.9 + r() * 0.5, sb = 1.15 + r() * 0.2, haelfte = 4.2 * hl;
  const [sx, , sz] = winkel ? P(10 * sl - 4 * hb, 0, haelfte + 4.5 * sb + 1) : P(0, 0, haelfte + 10 * sl + 1);
  M.setze('stall', r() < 0.35 ? 'grau' : 'rot', sx, sitzt(sx, sz), sz, winkel ? d : d + Math.PI / 2, sl, sb, 1 + r() * 0.15, 0.88 + r() * 0.15);
  const ballen = Math.floor(r() * 4);
  for (let k = 0; k < ballen; k++) {
    const [bx, , bz] = P(-4 * hb - 4 - r() * 5, 0, haelfte + 2 + k * 2.6 + r());
    M.setze('heurund', 'gelb', bx, sitzt(bx, bz, 0.1), bz, d + r() * 0.4, 1.3, 1.3, 1.3, 0.95 + r() * 0.1);
  }
}
function dorfModelle(M, E, S, D) {
  const plan = dorfPlan(D);
  if (plan.kirche) {
    const K = plan.kirche, g = K.g;
    // die Kirche aus dem Reitturnier ist eine kleine Kapelle: für ein Dorf etwas größer machen
    M.setze('kirche', 'rot', K.x, sitzt(K.x, K.z, 1), K.z, K.d, 1.3 * g, 1.5 * g, 1.35 * g, 0.97);
    const P = dreh(K.x, K.z, K.d), [mx, , mz] = P(18 * g, 0, 4), y = bodenHoehe(mx, mz) - 1, mh = 26;      // Maibaum bleibt aus Formen
    for (let k = 0; k < 7; k++) rund(E, mx, y + k * mh / 7, mz, [[0.32, 0], [0.32 - k * 0.025, mh / 7]], 5, k % 2 ? 0x2a62b8 : 0xf6f6f6);
  }
  for (const h of plan.haeuser) {
    const r = folge(h.saat);
    if (h.haus === 'hof') { hofModell(M, r, h.x, h.z, h.d, plan.art); continue; }
    const name = h.haus === 'fachwerk' ? 'dorfhaus' : h.haus === 'huette' ? 'huette' : 'wohnhaus';
    const farben = name === 'dorfhaus' ? ['rot', 'braun'] : name === 'wohnhaus' ? ['blau', 'rot'] : ['gruen'];
    // Größe: Das Wohnhaus aus dem Reitturnier ist 7,5 × 13 m, das Fachwerkhaus 7,6 × 8,3 m – hier etwas breiter wie die Häuser im Voralpenland
    const b = name === 'wohnhaus' ? 1.2 + r() * 0.25 : 1.3 + r() * 0.25, l = name === 'wohnhaus' ? 0.9 + r() * 0.25 : 1.3 + r() * 0.3, hh = 0.95 + r() * 0.15;
    M.setze(name, farben[Math.floor(r() * farben.length)], h.x, sitzt(h.x, h.z), h.z, h.d, b, l, hh, 0.88 + r() * 0.17);
    // im Gartendorf manchmal ein Heuballen im Garten, im Bergdorf ein Holzstoß (Hütte klein)
    if (plan.art === 'berg' && r() < 0.3) { const [qx, , qz] = dreh(h.x, h.z, h.d)(10, 0, 0); M.setze('huette', 'gruen', qx, sitzt(qx, qz), qz, h.d + 0.1, 0.7, 0.7, 0.7, 0.85); }
  }
  if (S) for (const weg of plan.wege) band(S, weg, 5.5, 0x5f6164, 0.7);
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
function hausKachel(i, j, stufe) {
  const spar = stufe === 's', nah = stufe === 'n' && DORF.bereit;
  const G = HAUS_KACHEL, x0 = i * G, z0 = j * G, x1 = x0 + G, z1 = z0 + G, E = new Eimer(), S = spar ? null : new Eimer(), M = nah ? new ModellEimer() : null;
  for (const D of doerfer()) if (D.x >= x0 && D.x < x1 && D.z >= z0 && D.z < z1) { if (M) dorfModelle(M, E, S, D); else dorfBauen(E, S, D, spar); }
  for (const h of hoefeIn(x0, z0, x1, z1)) {
    if (spar && wirr(h.x, h.z) < 0.4) continue;
    if (M) hofModell(M, folge(h.nr), h.x, h.z, h.d, 'bauern'); else bauernhof(E, folge(h.nr), h.x, h.z, h.d);
  }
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
  return { haus: E.leer ? null : E.form(), strasse: !S || S.leer ? null : S.form(), modell: !M || M.leer ? null : M.form() };
}

// ---------------------------------------------------------------- Bäume: zwei Bild-Tafeln über Kreuz, alle einer Kachel in einer Form
// Das Bild malt baumbild.js (Fichte, Laubbaum, Birke, Busch).
export class BaumEimer {
  constructor() { this.p = []; this.uv = []; this.c = []; this.i = []; }
  baum(art, x, y, z, hoch, hell, d) {
    const [[u0, u1, br1], [u2, u3, br2]] = BAUM_BILD[art], v = this.p.length / 3, c = Math.cos(d) * hoch * br1 / 2, s = Math.sin(d) * hoch * br1 / 2, c2 = Math.cos(d) * hoch * br2 / 2, s2 = Math.sin(d) * hoch * br2 / 2;
    this.p.push(x - c, y, z + s, x + c, y, z - s, x + c, y + hoch, z - s, x - c, y + hoch, z + s, x - s2, y, z - c2, x + s2, y, z + c2, x + s2, y + hoch, z + c2, x - s2, y + hoch, z - c2);
    this.uv.push(u0, 0, u1, 0, u1, 1, u0, 1, u2, 0, u3, 0, u3, 1, u2, 1);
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
export const TOENE = [[1.12, 1.12, 1.06], [0.98, 1.06, 0.95], [1.10, 1.06, 0.92], [0.92, 0.98, 0.92], [1.06, 1.12, 0.92]];
function baumKachel(i, j, spar) {
  const G = BAUM_KACHEL, x0 = i * G, z0 = j * G, B = new BaumEimer(), A = spar ? WALD_ABSTAND * 1.45 : WALD_ABSTAND, gr = spar ? 1.15 : 1;
  // Wald
  for (let a = Math.floor(x0 / A); a * A < x0 + G; a++) for (let b = Math.floor(z0 / A); b * A < z0 + G; b++) {
    const r1 = wirr(a * 1.3, b * 0.7), r2 = wirr(a * 0.31 + 5, b * 1.7), x = (a + 0.1 + 0.8 * r1) * A, z = (b + 0.1 + 0.8 * r2) * A;
    if (x < x0 || x >= x0 + G || z < z0 || z >= z0 + G) continue;
    const h = bodenHoehe(x, z); if (bodenArt(x, z, h) !== 'wald') continue;
    const r3 = wirr(a + 17, b - 3), fichte = r3 < (h > 250 ? 0.85 : 0.62);
    B.baum(fichte ? 'fichte' : r3 > 0.93 ? 'birke' : 'laub', x, h - 2, z, (fichte ? 21 + r1 * 11 : 15 + r2 * 9) * gr, TOENE[Math.floor(r2 * 5)], r3 * 6.28);
  }
  // einzelne Bäume auf Wiesen und an Feldwegen
  const E = 140;
  for (let a = Math.floor(x0 / E); a * E < x0 + G; a++) for (let b = Math.floor(z0 / E); b * E < z0 + G; b++) {
    if (wirr(a + 0.3, b + 0.6) > 0.07) continue;
    const x = (a + wirr(a, b + 2)) * E, z = (b + wirr(a + 2, b)) * E; if (x < x0 || x >= x0 + G || z < z0 || z >= z0 + G) continue;
    const h = bodenHoehe(x, z); if (bodenArt(x, z, h) !== 'feld' || amPlatz(x, z, 60)) continue;
    B.baum('laub', x, h - 1, z, 13 + 7 * wirr(a, b), TOENE[Math.floor(wirr(b, a) * 5)], wirr(a, -b) * 6.28);
  }
  // Hecken an den Grenzen der Flurstücke: Büsche, dazwischen einzelne Bäume (dieselben Stellen wie im Malprogramm des Bodens)
  const K = spar ? 15 : 9;
  for (let a = Math.floor(x0 / K); a * K < x0 + G; a++) for (let b = Math.floor(z0 / K); b * K < z0 + G; b++) {
    const x = (a + wirr(a * 1.1, b)) * K, z = (b + wirr(a, b * 1.1)) * K; if (x < x0 || x >= x0 + G || z < z0 || z >= z0 + G || !heckeHier(x, z) || flurRand(x, z) > 3.4) continue;
    const h = bodenHoehe(x, z); if (bodenArt(x, z, h) !== 'feld' || amPlatz(x, z, 60) || flussNah(x, z) < 20) continue;
    const r = wirr(b, a), gross = r > 0.86;
    B.baum(gross ? (r > 0.95 ? 'birke' : 'laub') : 'busch', x, h - 0.6, z, gross ? 9 + 8 * wirr(a, -b) : (3 + 3.5 * wirr(a, -b)) * gr, TOENE[Math.floor(wirr(b, a + 1) * 5)], r * 60);
  }
  // Auwald: Weiden, Erlen und Pappeln dicht am Ufer der Flüsse (nicht auf den Kiesbänken)
  const U = spar ? 42 : 28;
  for (let a = Math.floor(x0 / U); a * U < x0 + G; a++) for (let b = Math.floor(z0 / U); b * U < z0 + G; b++) {
    const x = (a + 0.1 + 0.8 * wirr(a * 1.7, b - 9)) * U, z = (b + 0.1 + 0.8 * wirr(a + 4, b * 1.3)) * U;
    if (x < x0 || x >= x0 + G || z < z0 || z >= z0 + G || flussNah(x, z) > 160) continue;
    const u = flussUfer(x, z), dicht = u < 12 ? 0 : u < 45 ? 0.8 : u < 80 ? 0.35 : 0; if (wirr(a - 1, b + 7) > dicht) continue;
    const h = bodenHoehe(x, z), art = bodenArt(x, z, h); if (art === 'ort' || art === 'see' || art === 'fels' || art === 'schnee' || amPlatz(x, z, 60)) continue;
    const r = wirr(b, a * 3);
    B.baum('laub', x, h - 1, z, (r < 0.2 ? 22 : 11) + 8 * wirr(a, b * 5), TOENE[Math.floor(wirr(a * 2, b) * 5)], r * 6.28);
  }
  // Bäume in den Parks der Städte: in Gruppen, dazwischen Wiese
  const P = spar ? 34 : 24;
  if (hatStadt(Math.floor(x0 / STADT_KACHEL), Math.floor(z0 / STADT_KACHEL))) for (let a = Math.floor(x0 / P); a * P < x0 + G; a++) for (let b = Math.floor(z0 / P); b * P < z0 + G; b++) {
    const x = (a + 0.15 + 0.7 * wirr(a * 0.7, b + 3)) * P, z = (b + 0.15 + 0.7 * wirr(a - 3, b * 0.9)) * P;
    if (x < x0 || x >= x0 + G || z < z0 || z >= z0 + G || flussNah(x, z) < 15) continue;
    if (parkBei(x, z)) { if (waldFleck(x * 3.1, z * 3.1) < 0.1) continue; }
    else {        // kleine Parks, Sportplätze und Plätze zwischen den Häusern (js/stadt.js): auf Plätzen nur am Rand, in Parks in Gruppen
      const g = stadtGruen(x, z);
      if (g === 'rest') {      // freie Flächen zwischen den Vierteln: Baumgruppen und Gebüsch statt leerer Wiese
        const dicht = waldFleck(x * 1.7, z * 1.7), q = wirr(a - 7, b * 3); if (dicht < 0.05 && q > 0.14) continue;
        if (seeBei(x, z) || amPlatz(x, z, 60)) continue;
        B.baum(q > 0.8 ? 'busch' : q < 0.12 ? 'birke' : 'laub', x, bodenHoehe(x, z) - 0.8, z, q > 0.8 ? 5 : 10 + 9 * wirr(b, a), TOENE[Math.floor(wirr(a, b * 2) * 5)], q * 60); continue;
      }
      if (!g || (g === 'park' && waldFleck(x * 2.3, z * 2.3) < 0.25) || (g === 'garten' && wirr(a * 3, b - 5) > 0.35)) continue;
      B.baum('laub', x, bodenHoehe(x, z) - 1, z, (g === 'platz' ? 9 : 12) + 7 * wirr(b, a), TOENE[Math.floor(wirr(a, b * 2) * 5)], wirr(-a, b) * 6.28); continue;
    }
    B.baum('laub', x, bodenHoehe(x, z) - 1, z, 14 + 9 * wirr(b, a), TOENE[Math.floor(wirr(a, b * 2) * 5)], wirr(-a, b) * 6.28);
  }
  // Obstwiesen rund um die Dörfer und Bäume an den Höfen
  const rund = (x, z, r0, r1, n, saat) => { const r = folge(saat); for (let k = 0; k < n; k++) { const w = r() * 6.28, ab = r0 + r() * (r1 - r0), bx = x + Math.cos(w) * ab, bz = z + Math.sin(w) * ab; if (bx < x0 || bx >= x0 + G || bz < z0 || bz >= z0 + G || seeBei(bx, bz) || amPlatz(bx, bz, 40)) continue; B.baum('laub', bx, bodenHoehe(bx, bz) - 1, bz, 8 + r() * 7, TOENE[Math.floor(r() * 5)], r() * 6.28); } };
  for (const D of doerfer()) if (D.x > x0 - D.r * 1.5 && D.x < x0 + G + D.r * 1.5 && D.z > z0 - D.r * 1.5 && D.z < z0 + G + D.r * 1.5) rund(D.x, D.z, D.r * 0.95, D.r * 1.45, spar ? 14 : 34, D.nr * 13 + 1);
  for (const h of hoefeIn(x0 - 60, z0 - 60, x0 + G + 60, z0 + G + 60)) rund(h.x, h.z, 24, 45, 5, h.nr + 5);
  return B.form();
}

// ---------------------------------------------------------------- Kacheln: bauen, was nah ist, wegwerfen, was weit weg ist
// Drei Stufen je Kachel: 'n' = nah (Häuser aus dem Reitturnier), '' = normal, 's' = gespart (weit weg)
const STUFEN = ['n', '', 's'];
class Kacheln {
  constructor(gruppe, groesse, weit, sparAb, bauen, nahBis = -1, gibt = null) { this.gibt = gibt; this.gruppe = gruppe; this.g = groesse; this.weit = weit; this.sparAb = sparAb; this.nahBis = nahBis; this.bauen = bauen; this.da = new Map(); this.liste = []; this.an = true; }
  // Welche Kacheln braucht es an diesem Ort?
  planen(x, z) {
    const g = this.g, w = this.weit, soll = new Map();
    if (this.an) for (let i = Math.floor((x - w) / g); i <= Math.floor((x + w) / g); i++) for (let j = Math.floor((z - w) / g); j <= Math.floor((z + w) / g); j++) {
      const d = Math.hypot(Math.max(0, Math.abs((i + 0.5) * g - x) - g / 2), Math.max(0, Math.abs((j + 0.5) * g - z) - g / 2));   // Abstand zum nächsten Rand der Kachel
      if (d > w || (this.gibt && !this.gibt(i, j))) continue;
      const stufe = d < this.nahBis ? 'n' : d > this.sparAb ? 's' : '', key = i + ':' + j + stufe;
      soll.set(key, { i, j, stufe, d });
    }
    // was nicht mehr gebraucht wird: weg (aber eine Kachel, die nur die Stufe wechselt, bleibt, bis die neue fertig ist)
    for (const [key, k] of this.da) if (!soll.has(key) && !STUFEN.some(st => soll.has(k.i + ':' + k.j + st))) this.weg(key);
    this.liste = [...soll].filter(([key]) => !this.da.has(key)).sort((a, b) => a[1].d - b[1].d);
  }
  weg(key) { const k = this.da.get(key); if (!k) return; for (const m of k.teile) { this.gruppe.remove(m); m.geometry.dispose(); } this.da.delete(key); }
  // eine Kachel bauen; gibt false zurück, wenn nichts mehr zu tun ist
  eine(materialien) {
    const naechste = this.liste.shift(); if (!naechste) return false;
    const [key, k] = naechste, formen = this.bauen(k.i, k.j, k.stufe), teile = [];
    for (const [name, geo] of Object.entries(formen)) if (geo) { const m = new THREE.Mesh(geo, materialien[name]); m.matrixAutoUpdate = false; m.castShadow = name !== 'strasse' && name !== 'boden' && name !== 'stadtBoden'; m.receiveShadow = name !== 'baum'; this.gruppe.add(m); teile.push(m); }
    this.da.set(key, { i: k.i, j: k.j, stufe: k.stufe, teile });
    for (const st of STUFEN) if (st !== k.stufe) this.weg(k.i + ':' + k.j + st);
    return true;
  }
  // alle Kacheln einer Stufe neu bauen lassen (wenn z. B. die Häuser aus dem Reitturnier fertig geladen sind)
  neu() { this.da.forEach((k, key) => { if (k.stufe === 'n') this.weg(key); }); }
}

let BAUM_MAT = null;
export function baumMaterial() {
  if (BAUM_MAT) return BAUM_MAT;
  const m = new THREE.MeshLambertMaterial({ map: baumBild(), vertexColors: true, alphaTest: 0.4, side: THREE.DoubleSide });
  // three.js dreht bei der Rückseite einer Tafel das Licht um – dann wäre jede zweite Tafel fast schwarz. Hier zählt immer „oben“.
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); };
  return (BAUM_MAT = mitWolkenSchatten(m, 'baum'));
}

export class Landschaft {
  constructor(szene) {
    this.gruppe = new THREE.Group(); szene.add(this.gruppe);
    const haus = new THREE.MeshLambertMaterial({ vertexColors: true });
    const strasse = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const baum = baumMaterial(); mitWolkenSchatten(haus, 'haus'); mitWolkenSchatten(strasse, 'strasse');
    this.mat = { haus, strasse, baum, stadt: fassadenMaterial(), stadtBoden: stadtBodenMaterial() };
    // Städte (js/stadt.js): eigene, größere Kacheln, nur dort, wo eine Stadt liegt
    stadtBereit();
    this.staedte = new Kacheln(this.gruppe, STADT_KACHEL, STADT_WEIT, STADT_SPAR_AB, stadtKachel, STADT_NAH_BIS, hatStadt);
    this.haeuser = new Kacheln(this.gruppe, HAUS_KACHEL, HAUS_WEIT, HAUS_SPAR_AB, hausKachel, HAUS_NAH_BIS);
    // die Häuser aus dem Reitturnier laden; sobald sie da sind, die nahen Kacheln noch einmal bauen
    ladeDorfModelle(() => { this.mat.modell = DORF.material; this.haeuser.neu(); this.ort = null; });
    this.baeume = new Kacheln(this.gruppe, BAUM_KACHEL, BAUM_WEIT, BAUM_SPAR_AB, (i, j, st) => ({ baum: baumKachel(i, j, st === 's') }));
    this.ort = null;
  }
  // jedes Bild: Ort der Kamera. ms = so viele Millisekunden darf gebaut werden
  schritt(x, y, z, ms = ZEIT_PRO_BILD) {
    // neu planen, wenn sich die Kamera 150 m bewegt hat (oder die Höhe die Grenze für Bäume überschreitet)
    const hoch = y - bodenHoehe(x, z), baeumeAn = hoch < BAUM_HOCH_BIS;
    if (!this.ort || Math.hypot(x - this.ort[0], z - this.ort[1]) > 150 || baeumeAn !== this.baeume.an) {
      this.ort = [x, z]; this.baeume.an = baeumeAn; this.haeuser.planen(x, z); this.baeume.planen(x, z); this.staedte.planen(x, z);
    }
    const t0 = performance.now();
    do {
      // abwechselnd, die nähere Kachel zuerst
      const h = this.haeuser.liste[0], b = this.baeume.liste[0], s = this.staedte.liste[0];
      if (!h && !b && !s) break;
      if (s && (!h || s[1].d <= h[1].d) && (!b || s[1].d <= b[1].d * 2)) this.staedte.eine(this.mat);
      else if (h && (!b || h[1].d <= b[1].d * 2)) this.haeuser.eine(this.mat); else this.baeume.eine(this.mat);
    } while (performance.now() - t0 < ms);
  }
  offen() { return this.haeuser.liste.length + this.baeume.liste.length + this.staedte.liste.length; }
}
