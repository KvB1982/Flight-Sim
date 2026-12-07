// Das 3D-Cockpit der Lerche (seit 07.12.2026).
// Kristian zum ersten Versuch aus Meshy: „das Cockpit auf den Bildern sieht ja fürchterlich aus“ – Meshy macht aus einem ganzen Innenraum
// eine weiche, verwaschene Form. Deshalb ist der Raum aus scharfen Formen gebaut, wie bei einem kleinen Schulflugzeug dieser Art.
// Einzelne Teile kann Meshy aber gut (so wie die Flugzeuge von außen): Sitze, Türverkleidungen, Steuerhörner, Mittelkonsole und Pedale sind fertige Modelle
// (modelle/cockpit_*_meshy.glb, „Fertige Teile aus Meshy“ unten); bis sie geladen sind, stehen die selbst gebauten Formen da.
// Selbst gebaut:
// Instrumentenbrett mit echten Löchern für die Uhren, Blendschutz, Funkgeräte, Steuerhörner, Pedale, Gas, Gemisch, Klappenhebel,
// Trimmrad, Sitze, Türverkleidung mit Armlehne, Fensterrahmen, Himmel mit Sonnenblenden und Kompass.
// Was sich bewegt: Steuerhörner (ziehen, drücken, drehen), Pedale, Gas, Gemisch, Vergaservorwärmung, Klappenhebel, Trimmrad,
// Schalter, Zündschlüssel, Parkbremse, Tankwahlschalter. Die Uhren und Funkgeräte laufen (eine gemeinsame Malfläche, 30-mal pro Sekunde).
// Maße wie die Lerche: x = links, y = oben, z = vorn (Meter). Der Kopf des Piloten sitzt im 3D-Cockpit bei K.auge = [0,25 | 0,70 | −0,16] (das gemalte Brett behält f.T.auge).
import { UHREN, kursZeigt } from './instrumente.js';
import { FREQUENZ } from './flugplan.js';
import { naechsterPlatz } from './region.js';
import { GLTFLoader } from '../lib/GLTFLoader.js';

const TAU = Math.PI * 2, GRAD = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAKT = 1 / 30;                  // so oft werden Uhren und Funkgeräte neu gemalt (Sekunden)

// ---------------------------------------------------------------- Bauplan: Maße der Kabine
// Seit 07.12.2026 abends nach Kristians Vorbild-Fotos neu vermessen (Bauplan: docs/cockpit_bauplan.md). Die Kabine passt jetzt genau
// in das fertige Modell von außen (modelle/lerche_meshy.glb): Außen liegt der Fuß der Frontscheibe bei y 0,58, das Dach bei 0,95,
// der Flügel ab 0,73, der Bauch bei −0,48, die Seitenwand bei ±0,57. Vorher saß das Cockpit 25–30 cm zu tief und war zu schmal.
const K = {
  wand: 0.55,            // Innenseite der Seitenwand (außen ist der Rumpf 0,57–0,60 breit)
  boden: -0.40,          // Kabinenboden (Bauch außen −0,48)
  himmel: 0.86,          // Dach innen in der Mitte; an der Wand (himmelRand) tiefer, weil es gewölbt ist
  himmelRand: 0.76,
  hinten: -1.15,         // Rückwand hinter der Rückbank
  brett: 0.68,           // Vorderseite des Instrumentenbretts (z)
  scheibe: 0.86,         // Fuß der Frontscheibe in der Mitte (z) …
  scheibeY: 0.555,       // … und seine Höhe (y); an den Seiten liegt er weiter hinten und tiefer (scheibeUnten)
  saeuleOben: [0.53, 0.78, 0.40],     // oberes Ende der Säule (innen) am Rand der Frontscheibe [x, y, z]
  scheibeOben: 0.85,     // Oberkante der Frontscheibe in der Mitte (y), bei z 0,36
  fenster: [0.33, 0.72], // Unterkante und Oberkante der Seitenfenster (y); darüber kommt außen gleich der Flügel
  auge: [0.25, 0.70, -0.16]          // der Kopf des Piloten im 3D-Cockpit (das gemalte Brett behält f.T.auge)
};
// Das Instrumentenbrett ist in eigenen „Brett-Maßen“ gebaut: Oberkante in der Mitte bei y 0,265, Vorderseite bei z 0,80.
// Als Ganzes wird es dann an seinen Platz in der Kabine geschoben (BRETT_LAGE). So bleiben alle Zahlen der Uhren übersichtlich.
const BR = { oben: 0.265, unten: -0.18, breit: 0.54, ecke: 0.12, vorn: 0.80 };
const BRETT_LAGE = [0, 0.465 - BR.oben, K.brett - BR.vorn];       // Oberkante in der Kabine bei y 0,465
// Die Uhren: [Name, x, y, Halbmesser] in Brett-Maßen; Name = welche Zeichnung (UHREN aus instrumente.js oder kleine Uhren unten).
// Sechserblock vor dem Piloten (Abstand 0,096 wie bei echten 3⅛-Zoll-Uhren), links eine Spalte kleiner Uhren,
// unten Drehzahl und Tank links und rechts der Säule des Steuerhorns (die kommt bei y 0 aus dem Brett).
const UHR_LISTE = [
  ['fahrt', 0.348, 0.185, 0.040], ['horizont', 0.252, 0.185, 0.040], ['hoehe', 0.156, 0.185, 0.040],
  ['wende', 0.348, 0.091, 0.040], ['kurs', 0.252, 0.091, 0.040], ['vario', 0.156, 0.091, 0.040],
  ['drehzahl', 0.352, -0.008, 0.034], ['tank', 0.152, -0.008, 0.029],
  ['ils', 0.058, 0.15, 0.036], ['strom', 0.058, 0.062, 0.026],
  ['uhr', 0.437, 0.168, 0.025], ['unterdruck', 0.437, 0.104, 0.025], ['oel', 0.437, 0.040, 0.025]
];
const SAEULE = { y: -0.065, x: 0.25 };
const SCHALTER_X = 0.445, ZUENDUNG = [0.468, -0.058];   // Wippschalter (ganz links, dann je 3,4 cm nach rechts) und Zündschloss (Brett-Maße)   // wo die Säulen der Steuerhörner aus dem Brett kommen (Brett-Maße, je links und rechts)
// Funkgeräte in der Mitte: [Name, Unterkante, Oberkante]; alle von x = −0,02 bis −0,20
const FUNK_X = [-0.02, -0.20];
const FUNK = [['audio', 0.208, 0.243], ['com1', 0.149, 0.202], ['com2', 0.092, 0.143], ['xpdr', 0.049, 0.086], ['ap', 0.006, 0.043]];

// ---------------------------------------------------------------- Bilder (selbst gemalt)
function leinwand(w, h, male) { const c = document.createElement('canvas'); c.width = w; c.height = h; male(c.getContext('2d'), w, h); return c; }
function bildVon(c, wdh = 1) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(wdh, wdh); t.anisotropy = 4; return t; }
// Rauschen: viele kleine helle und dunkle Pünktchen auf einer Grundfarbe (Teppich, Strukturlack, Leder)
function rauschen(g, w, h, farbe, staerke, n) {
  g.fillStyle = farbe; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const hell = Math.random() < 0.5; g.fillStyle = hell ? `rgba(255,255,255,${staerke * Math.random()})` : `rgba(0,0,0,${staerke * Math.random()})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); }
}
const BILDER = {};
function bilder() {
  if (BILDER.teppich) return BILDER;
  BILDER.teppich = bildVon(leinwand(256, 256, (g, w, h) => rauschen(g, w, h, '#3b3e45', 0.35, 9000)), 6);
  BILDER.lack = bildVon(leinwand(256, 256, (g, w, h) => rauschen(g, w, h, '#2f3237', 0.18, 6000)), 8);
  BILDER.blende = bildVon(leinwand(256, 256, (g, w, h) => rauschen(g, w, h, '#17181a', 0.1, 5000)), 6);
  // Kunststoff der Verkleidung: dieselbe Farbe und dasselbe feine Korn wie die Tür (aus dem Bild des Meshy-Modells abgelesen),
  // damit Wände, Säulen, Himmel und Sonnenblenden zur Tür passen
  BILDER.verkleidung = bildVon(leinwand(256, 256, (g, w, h) => { rauschen(g, w, h, '#7b7670', 0.05, 6000); }), 4);
  // Stoff der Türen: fein gewebt mit waagrechten Nähten
  BILDER.stoff = bildVon(leinwand(256, 256, (g, w, h) => { rauschen(g, w, h, '#7d766c', 0.15, 8000);
    g.strokeStyle = 'rgba(40,34,28,0.55)'; g.lineWidth = 2; for (let y = 32; y < h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }), 3);
  // Leder der Sitze: braun mit senkrechten Steppnähten
  BILDER.leder = bildVon(leinwand(256, 256, (g, w, h) => { rauschen(g, w, h, '#5b4535', 0.16, 6000);
    for (let x = 0; x < w; x += 42) { const v = g.createLinearGradient(x, 0, x + 42, 0); v.addColorStop(0, 'rgba(0,0,0,0.28)'); v.addColorStop(0.25, 'rgba(255,255,255,0.06)'); v.addColorStop(0.8, 'rgba(0,0,0,0.0)'); v.addColorStop(1, 'rgba(0,0,0,0.3)'); g.fillStyle = v; g.fillRect(x, 0, 42, h);
      g.strokeStyle = 'rgba(220,200,170,0.35)'; g.setLineDash([3, 3]); g.lineWidth = 1; g.beginPath(); g.moveTo(x + 2, 0); g.lineTo(x + 2, h); g.stroke(); g.setLineDash([]); } }), 3);
  // Glanz auf dem Glas der Uhren: heller Fleck oben links
  BILDER.glanz = new THREE.CanvasTexture(leinwand(128, 128, (g, w, h) => {
    const v = g.createRadialGradient(w * 0.32, h * 0.28, 2, w * 0.38, h * 0.35, w * 0.6); v.addColorStop(0, 'rgba(255,255,255,0.55)'); v.addColorStop(0.35, 'rgba(255,255,255,0.12)'); v.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = v; g.beginPath(); g.arc(w / 2, h / 2, w / 2, 0, TAU); g.fill(); }));
  return BILDER;
}

// ---------------------------------------------------------------- Formen sammeln
// Alles mit demselben Stoff wird zu EINER Form verschmolzen (ein Zeichenaufruf statt hundert).
const M4 = () => new THREE.Matrix4();
const EULER = new THREE.Euler(), QU = new THREE.Quaternion(), EINS = new THREE.Vector3(1, 1, 1);
function lage(x, y, z, rx = 0, ry = 0, rz = 0) { return M4().compose(new THREE.Vector3(x, y, z), QU.setFromEuler(EULER.set(rx, ry, rz)), EINS); }
class Eimer {
  constructor() { this.teile = []; }
  dazu(geo, m) { const g = geo.index ? geo.toNonIndexed() : geo.clone(); if (m) g.applyMatrix4(m); this.teile.push(g); return this; }
  form() {
    let n = 0; for (const g of this.teile) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let i = 0;
    for (const g of this.teile) {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, i * 3); nor.set(g.attributes.normal.array, i * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, i * 2);
      i += c;
    }
    const f = new THREE.BufferGeometry();
    f.setAttribute('position', new THREE.BufferAttribute(pos, 3)); f.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); f.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return f;
  }
}
const kiste = (w, h, t) => new THREE.BoxGeometry(w, h, t);
const rolle = (r1, r2, h, n = 16) => new THREE.CylinderGeometry(r1, r2, h, n);
// Stab von Punkt a nach Punkt b: Matrix für eine Form, die entlang y gebaut ist (Zylinder) – ihre y-Achse zeigt dann von a nach b
function stabLage(a, b) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return { m: M4().compose(A.add(B).multiplyScalar(0.5), q, EINS), l };
}
// Ein Brett aus einer Umriss-Linie (mit Löchern), dick d. Umriss in (u, v); die Dicke geht entlang +w.
function platte(umriss, loecher, d, rund = 0) {
  const s = new THREE.Shape(umriss.map(([u, v]) => new THREE.Vector2(u, v)));
  for (const l of loecher) s.holes.push(l instanceof THREE.Path ? l : new THREE.Path(l.map(([u, v]) => new THREE.Vector2(u, v))));
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: rund > 0, bevelThickness: rund, bevelSize: rund, bevelSegments: 3, curveSegments: 24 });
}
// Eine gebogene Fläche aus Reihen von Punkten (jede Reihe gleich lang), z. B. Blendschutz und Motorhaube
function gitter(R) {
  const n = R.length, m = R[0].length, pos = [], uv = [], idx = [];
  R.forEach((reihe, i) => reihe.forEach((q, j) => { pos.push(...q); uv.push(j / (m - 1), i / (n - 1)); }));
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
const kreisLoch = (x, y, r) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, TAU, true); return p; };
// Rechteck mit runden Ecken als Punktliste
function rundRechteck(u1, v1, u2, v2, r, n = 4) {
  const P = [], ecke = (cu, cv, a0) => { for (let i = 0; i <= n; i++) { const a = a0 + i / n * Math.PI / 2; P.push([cu + Math.cos(a) * r, cv + Math.sin(a) * r]); } };
  ecke(u2 - r, v1 + r, -Math.PI / 2); ecke(u2 - r, v2 - r, 0); ecke(u1 + r, v2 - r, Math.PI / 2); ecke(u1 + r, v1 + r, Math.PI);
  return P;
}
// Ein Polster: Seitenansicht (z, y) als rundes Rechteck, quer (entlang x) gezogen, mit runden Kanten
function polster(z1, y1, z2, y2, breit, rund) {
  const g = platte(rundRechteck(z1 + rund, y1 + rund, z2 - rund, y2 - rund, Math.min(0.03, (y2 - y1) / 2 - rund - 0.001)), [], breit - 2 * rund, rund);
  // Platte liegt in (u = z, v = y), dick entlang w → drehen, damit w entlang x läuft und mittig liegt
  g.rotateY(-Math.PI / 2); g.translate((breit - 2 * rund) / 2, 0, 0);
  return g;
}

// ---------------------------------------------------------------- Das Instrumentenbrett (Bild mit Schrift, Schrauben, Schildern)
const BW = 2048, BH = Math.round(BW * (BR.oben + 0.02 - BR.unten) / (2 * BR.breit));
const bx = x => (BR.breit - x) / (2 * BR.breit) * BW, by = y => (BR.oben + 0.02 - y) / (BR.oben + 0.02 - BR.unten) * BH, bm = m => m / (2 * BR.breit) * BW;
function brettBild() {
  return leinwand(BW, BH, (g, w, h) => {
    rauschen(g, w, h, '#62666b', 0.12, 60000);
    // Feld hinter den Uhren des Piloten etwas dunkler abgesetzt, mit Fuge
    g.fillStyle = 'rgba(0,0,0,0.22)'; g.beginPath(); g.roundRect(bx(0.485), by(0.235), bm(0.475), bm(0.29), 14); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 3; g.stroke();
    // Schrauben an jeder Uhr (vier Stück, schräg)
    for (const [, x, y, r] of UHR_LISTE) for (const a of [45, 135, 225, 315]) {
      const sx = bx(x + Math.cos(a * GRAD) * r * 1.28), sy = by(y + Math.sin(a * GRAD) * r * 1.28);
      g.fillStyle = '#16171a'; g.beginPath(); g.arc(sx, sy, 5, 0, TAU); g.fill(); g.fillStyle = '#5b5f66'; g.beginPath(); g.arc(sx - 1, sy - 1, 3.2, 0, TAU); g.fill();
      g.strokeStyle = '#1d1e21'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(sx - 3, sy - 1); g.lineTo(sx + 2, sy - 1); g.stroke();
    }
    const schrift = (t, x, y, gr = 22, farbe = '#d9dde2', art = '') => { g.fillStyle = farbe; g.font = `${art} ${gr}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, bx(x), by(y)); };
    // Schalterreihe links unten
    const SCH = ['HAUPT', 'WARN', 'LANDE', 'NAV', 'BLITZ', 'STAU-HZG'];
    SCH.forEach((t, i) => schrift(t, SCHALTER_X - i * 0.034, -0.095, 14));
    schrift('ZÜNDUNG', ZUENDUNG[0], ZUENDUNG[1] + 0.03, 13); schrift('AUS R L BEIDE START', ZUENDUNG[0], ZUENDUNG[1] - 0.025, 9, '#d0d4d9');
    schrift('VERGASER-', 0.08, -0.058, 13); schrift('VORWÄRMUNG', 0.08, -0.068, 13);
    schrift('GAS', 0.03, -0.058, 16, '#ffffff', 'bold'); schrift('GEMISCH', -0.03, -0.058, 14, '#ff6a5a', 'bold');
    schrift('PARKBREMSE', 0.405, -0.143, 12);
    // Klappenhebel: Schlitz mit Marken
    g.fillStyle = '#0c0d0f'; g.beginPath(); g.roundRect(bx(-0.255), by(-0.03), bm(0.012), bm(0.115), 6); g.fill();
    schrift('KLAPPEN', -0.262, -0.02, 14);
    [0, 10, 20, 30].forEach((k, i) => { const y = -0.04 - i * 0.03; schrift(String(k) + '°', -0.285, y, 16); g.fillStyle = '#d9dde2'; g.fillRect(bx(-0.271), by(y) - 1.5, bm(0.008), 3); });
    // Sicherungen unten rechts: eine Reihe kleiner schwarzer Knöpfe mit Zahlen
    for (let i = 0; i < 10; i++) { const x = -0.31 - i * 0.018, y = -0.155; g.fillStyle = '#121315'; g.beginPath(); g.arc(bx(x), by(y), 9, 0, TAU); g.fill(); g.fillStyle = '#4b4f56'; g.beginPath(); g.arc(bx(x) - 2, by(y) - 2, 4, 0, TAU); g.fill(); schrift(String([5, 5, 10, 15, 5, 10, 2, 5, 15, 20][i]), x, y - 0.015, 10, '#d0d4d9'); }
    // Schilder (ausgedacht)
    g.fillStyle = '#c9ccd0'; g.fillRect(bx(-0.30), by(0.215), bm(0.18), bm(0.045));
    schrift('LERCHE 172', -0.39, 0.200, 24, '#24303e', 'bold italic'); schrift('Lerchenwerke · Schulflugzeug', -0.39, 0.180, 12, '#24303e');
    schrift('MANÖVRIERGESCHWINDIGKEIT 99 KN', -0.39, 0.145, 12, '#f0f1f2');
    schrift('KEIN KUNSTFLUG – KEIN TRUDELN', -0.39, 0.127, 12, '#f0f1f2');
    schrift('SICHT- UND NACHTFLUG ERLAUBT', -0.39, 0.109, 12, '#f0f1f2');
    // Betriebsstundenzähler
    g.fillStyle = '#0d0e10'; g.fillRect(bx(-0.355), by(0.085), bm(0.10), bm(0.03)); g.fillStyle = '#e8e2d2'; g.font = 'bold 30px monospace'; g.textAlign = 'center'; g.fillText('0 4 1 7 3', bx(-0.405), by(0.07));
    schrift('BETRIEBSSTUNDEN', -0.405, 0.042, 12);
    // Notsender-Schalter und Steckdose
    g.fillStyle = '#c33'; g.fillRect(bx(-0.47), by(0.03), bm(0.025), bm(0.02)); schrift('ELT', -0.457, -0.002, 12);
    schrift('HANDSCHUHFACH', -0.41, -0.04, 11, '#c0c5ca');
  });
}

// ---------------------------------------------------------------- Kleine Uhren (Motor, Strom, Uhrzeit, ILS)
function kleineUhr(g, r, titel, wert, marken, gruen) {
  g.fillStyle = '#0a0b0c'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.strokeStyle = '#3a3e44'; g.lineWidth = r * 0.05; g.stroke();
  const a = t => (-225 + 270 * t) * GRAD;
  if (gruen) { g.strokeStyle = '#2fbf4f'; g.lineWidth = r * 0.1; g.beginPath(); g.arc(0, 0, r * 0.8, a(gruen[0]), a(gruen[1])); g.stroke(); }
  g.strokeStyle = '#fff'; g.lineWidth = r * 0.04;
  for (let i = 0; i <= marken; i++) { const w = a(i / marken); g.beginPath(); g.moveTo(Math.cos(w) * r * 0.7, Math.sin(w) * r * 0.7); g.lineTo(Math.cos(w) * r * 0.92, Math.sin(w) * r * 0.92); g.stroke(); }
  g.fillStyle = '#c9d0d8'; g.font = `bold ${r * 0.2}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(titel, 0, r * 0.45);
  const w = a(clamp(wert, -0.03, 1.03));
  g.strokeStyle = '#fff'; g.lineWidth = r * 0.07; g.beginPath(); g.moveTo(-Math.cos(w) * r * 0.12, -Math.sin(w) * r * 0.12); g.lineTo(Math.cos(w) * r * 0.82, Math.sin(w) * r * 0.82); g.stroke();
  g.fillStyle = '#2a2d31'; g.beginPath(); g.arc(0, 0, r * 0.1, 0, TAU); g.fill();
}
const KLEIN = {
  tank(g, r, f) { kleineUhr(g, r, 'TANK', f.sprit / f.T.tank, 4); g.fillStyle = '#8f98a3'; g.font = `${r * 0.16}px sans-serif`; g.fillText('LEER', -r * 0.5, -r * 0.55); g.fillText('VOLL', r * 0.5, -r * 0.55); },
  oel(g, r, f) { const laeuft = f.drehzahl > 300; kleineUhr(g, r, 'ÖL °C', laeuft ? 0.3 + 0.35 * Math.min(1, (f.t || 0) / 120) + (f.sys && f.sys.oelWenig ? 0.25 : 0) : 0.05, 6, [0.3, 0.75]); },
  strom(g, r, f) { const an = f.sys ? f.sys.haupt : f.drehzahl > 300; kleineUhr(g, r, 'AMP', an ? (f.drehzahl > 900 ? 0.6 : 0.35) : 0.5, 4); },
  unterdruck(g, r, f) { kleineUhr(g, r, 'UNTERDRUCK', f.drehzahl > 300 ? 0.55 : 0, 5, [0.35, 0.75]); },
  uhr(g, r) {
    g.fillStyle = '#0a0b0c'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.strokeStyle = '#3a3e44'; g.lineWidth = r * 0.05; g.stroke();
    g.strokeStyle = '#fff'; for (let i = 0; i < 12; i++) { const w = i / 12 * TAU; g.lineWidth = r * (i % 3 ? 0.03 : 0.06); g.beginPath(); g.moveTo(Math.cos(w) * r * 0.75, Math.sin(w) * r * 0.75); g.lineTo(Math.cos(w) * r * 0.92, Math.sin(w) * r * 0.92); g.stroke(); }
    const d = new Date(), s = d.getSeconds(), m = d.getMinutes() + s / 60, h = d.getHours() % 12 + m / 60;
    const zeig = (w, l, b, farbe = '#fff') => { const a = w * TAU - Math.PI / 2; g.strokeStyle = farbe; g.lineWidth = b; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r * l, Math.sin(a) * r * l); g.stroke(); };
    zeig(h / 12, 0.5, r * 0.08); zeig(m / 60, 0.8, r * 0.05); zeig(s / 60, 0.85, r * 0.02, '#ff6a4a');
  },
  // ILS-Anzeige: senkrechte Nadel = Landekurs, waagrechte = Gleitweg; rote Fahnen, wenn kein Signal ankommt
  ils(g, r, f, mehr) {
    const I = mehr && mehr.ils && mehr.ils.I, m = mehr && mehr.ils && mehr.ils.m;
    g.fillStyle = '#0a0b0c'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.strokeStyle = '#3a3e44'; g.lineWidth = r * 0.04; g.stroke();
    // Kursrose außen (steht auf dem Landekurs)
    g.save(); g.rotate(-(I ? I.kurs : 0)); g.strokeStyle = '#fff';
    for (let i = 0; i < 36; i++) { const w = i / 36 * TAU; g.lineWidth = r * (i % 3 ? 0.02 : 0.04); g.beginPath(); g.moveTo(Math.sin(w) * r * (i % 3 ? 0.84 : 0.78), -Math.cos(w) * r * (i % 3 ? 0.84 : 0.78)); g.lineTo(Math.sin(w) * r * 0.93, -Math.cos(w) * r * 0.93); g.stroke(); }
    g.restore();
    const p = r * 0.22; g.fillStyle = '#dfe6ec';
    for (const k of [-2, -1, 1, 2]) { g.beginPath(); g.arc(k * p, 0, r * 0.035, 0, TAU); g.fill(); g.beginPath(); g.arc(0, k * p, r * 0.035, 0, TAU); g.fill(); }
    const nadel = v => clamp(v, -2.5, 2.5) * p;
    if (I && m && m.locDa) { g.strokeStyle = '#f2f2f2'; g.lineWidth = r * 0.06; const x = -nadel(m.loc); g.beginPath(); g.moveTo(x, -r * 0.62); g.lineTo(x, r * 0.62); g.stroke(); }
    else { g.fillStyle = '#d33'; g.fillRect(-r * 0.55, -r * 0.5, r * 0.36, r * 0.18); g.fillStyle = '#fff'; g.font = `bold ${r * 0.13}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('NAV', -r * 0.37, -r * 0.41); }
    if (I && m && m.gsDa) { g.strokeStyle = '#f2f2f2'; g.lineWidth = r * 0.06; const y = nadel(m.gs); g.beginPath(); g.moveTo(-r * 0.62, y); g.lineTo(r * 0.62, y); g.stroke(); }
    else { g.fillStyle = '#d33'; g.fillRect(r * 0.22, r * 0.3, r * 0.3, r * 0.18); g.fillStyle = '#fff'; g.font = `bold ${r * 0.13}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GS', r * 0.37, r * 0.39); }
    g.fillStyle = '#8f98a3'; g.font = `${r * 0.13}px sans-serif`; g.textAlign = 'center'; g.fillText('ILS', 0, r * 0.75);
  }
};

// ---------------------------------------------------------------- Die gemeinsame Malfläche für alles, was sich bewegt
// Uhren in Kästchen, Funkgeräte in Streifen, Kompass – jedes Teil weiß, wo im Bild es steht (zelle).
const AW = 1024, AH = 512;
const ZELLE = {
  fahrt: [0, 0, 180], horizont: [180, 0, 180], hoehe: [360, 0, 180], wende: [0, 180, 180], kurs: [180, 180, 180], vario: [360, 180, 180], drehzahl: [540, 0, 180],
  uhr: [720, 0, 128], unterdruck: [848, 0, 128], tank: [720, 128, 128], oel: [848, 128, 128], ils: [540, 250, 110], strom: [650, 250, 110],
  com1: [0, 360, 512, 76], com2: [512, 360, 512, 76], xpdr: [0, 436, 512, 76], ap: [512, 436, 512, 76], audio: [796, 256, 228, 64], kompass: [760, 320, 264, 40]
};
function zelleUV(geo, z, rund) {
  const [cx, cy, w, h = w] = z, uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); uv.setXY(i, (cx + u * w) / AW, 1 - (cy + (1 - v) * h) / AH); }
  return geo;
}
function lcd(g, x, y, w, h, an, zeilen) {
  // Ein Funkgerät: schwarze Front, grüne Zahlen (ohne Strom dunkel)
  g.fillStyle = '#131416'; g.fillRect(x, y, w, h);
  g.fillStyle = '#26282c'; g.fillRect(x + 2, y + 2, w - 4, 3);
  for (const [lx, lw, text, gr, farbe] of zeilen) {
    g.fillStyle = an ? '#05140b' : '#0a0c0b'; g.fillRect(x + lx * w, y + h * 0.18, lw * w, h * 0.64);
    if (!an) continue;
    g.fillStyle = farbe || '#6dff9a'; g.font = `bold ${gr || h * 0.42}px monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, x + (lx + lw / 2) * w, y + h * 0.52);
  }
}
function maleAtlas(g, f, mehr) {
  g.clearRect(0, 0, AW, AH);
  for (const [name] of UHR_LISTE) {
    const [cx, cy, s] = ZELLE[name], r = s / 2;
    g.fillStyle = '#0a0b0c'; g.fillRect(cx, cy, s, s);
    if (UHREN[name]) UHREN[name](g, cx + r, cy + r, r * 0.92, f);
    else { g.save(); g.translate(cx + r, cy + r); KLEIN[name](g, r * 0.97, f, mehr); g.restore(); }
  }
  const strom = f.sys ? !!f.sys.haupt : f.drehzahl > 300;
  const P = naechsterPlatz(f.p[0], f.p[2]).platz, com = (FREQUENZ[P.id] || '123,450').replace(',', '.');
  const ils = mehr && mehr.ils && mehr.ils.I, ap = mehr && mehr.ap;
  const Z = (n) => ZELLE[n];
  let [x, y, w, h] = Z('com1'); lcd(g, x, y, w, h, strom, [[0.08, 0.38, com, h * 0.4], [0.54, 0.38, ils ? ils.freq : '110.30', h * 0.4, '#ffd36a']]);
  [x, y, w, h] = Z('com2'); lcd(g, x, y, w, h, strom, [[0.08, 0.38, '121.500', h * 0.4], [0.54, 0.38, '113.60', h * 0.4, '#ffd36a']]);
  [x, y, w, h] = Z('xpdr'); lcd(g, x, y, w, h, strom, [[0.25, 0.5, f.amBoden ? '7000  SBY' : '7000  ALT', h * 0.38]]);
  const apText = !ap || !ap.aktiv ? 'AP  AUS' : ['HDG', 'ALT', 'SPD', 'APR'].filter((t, i) => ap.an[['kurs', 'hoehe', 'tempo', 'anflug'][i]]).join(' ');
  [x, y, w, h] = Z('ap'); lcd(g, x, y, w, h, strom, [[0.2, 0.6, apText, h * 0.36, ap && ap.aktiv ? '#6dff9a' : '#7fa58c']]);
  // Audio: eine Reihe kleiner Tasten, die gedrückte leuchtet
  [x, y, w, h] = Z('audio'); g.fillStyle = '#131416'; g.fillRect(x, y, w, h);
  ['COM1', 'COM2', 'NAV1', 'NAV2', 'MKR', 'SPR'].forEach((t, i) => { const bx = x + 6 + i * (w - 12) / 6; g.fillStyle = strom && i === 0 ? '#2f4b39' : '#24262a'; g.fillRect(bx + 2, y + h * 0.25, (w - 12) / 6 - 4, h * 0.5);
    g.fillStyle = strom && i === 0 ? '#9dffbe' : '#9aa0a6'; g.font = `${h * 0.2}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, bx + (w - 12) / 12, y + h * 0.5); });
  // Kompass: ein Band mit Zahlen, das sich mit dem Kurs dreht (der echte Kompass zeigt immer richtig, der Kurskreisel nicht unbedingt)
  [x, y, w, h] = Z('kompass'); g.fillStyle = '#e9e4d6'; g.fillRect(x, y, w, h);
  const kurs = ((f.kurs / GRAD) % 360 + 360) % 360, px = w / 60;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#111'; g.strokeStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let d = Math.floor((kurs - 40) / 5) * 5; d <= kurs + 40; d += 5) {
    const sx = x + w / 2 + (d - kurs) * px, n = ((d % 360) + 360) % 360; g.lineWidth = n % 30 ? 1 : 2; g.beginPath(); g.moveTo(sx, y + h); g.lineTo(sx, y + h * (n % 10 ? 0.82 : 0.68)); g.stroke();
    if (n % 30 === 0) { g.font = `bold ${h * 0.42}px sans-serif`; g.fillText(n % 90 ? String(n / 10) : 'NOSW'[n / 90], sx, y + h * 0.35); }
  }
  g.restore(); g.fillStyle = '#d22'; g.fillRect(x + w / 2 - 1.5, y, 3, h);
}

// ---------------------------------------------------------------- Fertige Teile aus Meshy
// Wo die Teile sitzen sollen (in Metern, Achsen wie im Cockpit: x links, y oben, z vorn)
const SITZ = { breit: 0.49, hinten: -0.44 };                                      // Sitz so breit, Lehne hinten bei z
const TUER = { kasten: [[K.wand - 0.05, K.wand - 0.003], [-0.33, 0.75], [-0.26, 0.38]] };  // Türverkleidung: von–bis in x, y, z
const HORN = { breit: 0.27, hinten: 0.21 };                                       // Horn so breit, Gummimanschette endet bei z (an der Säule gemessen)
const KONSOLE = { dreh: Math.PI, kasten: [[-0.075, 0.075], [K.boden, BRETT_LAGE[1] + BR.unten + 0.01], [K.brett - 0.23, K.brett + 0.02]] };   // Konsole zwischen den Füßen
const PEDAL = { dreh: Math.PI / 2, hoch: 0.2, unten: -0.04, hinten: -0.08, y: K.boden + 0.01, z: 0.74 };               // Pedal so hoch; Gelenk unten (an der Gruppe des Pedals gemessen)
const TEILE = { sitz: 'cockpit_sitz_meshy.glb', tuer: 'cockpit_tuer_meshy.glb', horn: 'cockpit_horn_meshy.glb', konsole: 'cockpit_konsole_meshy.glb', pedal: 'cockpit_pedal_meshy.glb' };
const GELADEN = {};
// Lädt ein Teil einmal und macht daraus EINE Form (alle Teile des Modells zusammen, Drehungen schon eingerechnet)
function ladeTeil(name) {
  if (!GELADEN[name]) GELADEN[name] = new Promise(ok => {
    new GLTFLoader().load(new URL('../modelle/' + TEILE[name], import.meta.url).href, gltf => {
      let form = null, map = null;
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse(o => { if (o.isMesh && !form) { form = o.geometry.clone().applyMatrix4(o.matrixWorld); map = o.material.map; } });
      if (map) { map.encoding = THREE.LinearEncoding; map.anisotropy = 8; map.needsUpdate = true; }
      ok(form ? { form, stoff: new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, color: HELL[name] }) } : null);
    }, undefined, f => { console.warn('Cockpit-Teil nicht geladen', name, f); ok(null); });
  });
  return GELADEN[name];
}
// Wie hell das Bild eines Teils im Spiel wirkt (Meshy-Bilder sind dunkler als unsere eigenen Bilder)
const HELL = { sitz: 0xffffff, tuer: 0xffffff, horn: 0xffffff, konsole: 0xffffff, pedal: 0xffffff };
// Dreht ein Teil um die Hochachse und legt es an seinen Platz
function einpassen(T, dreh, ziel) {
  const g = T.form.clone(); g.rotateY(dreh);
  g.computeBoundingBox(); const b = g.boundingBox, gr = b.getSize(new THREE.Vector3());
  if (ziel.kasten) {
    // in einen Kasten ziehen (jede Richtung für sich)
    const [[x1, x2], [y1, y2], [z1, z2]] = ziel.kasten;
    g.translate(-b.min.x, -b.min.y, -b.min.z).scale((x2 - x1) / gr.x, (y2 - y1) / gr.y, (z2 - z1) / gr.z).translate(x1, y1, z1);
    if (ziel.spiegel) g.scale(-1, 1, 1);
  } else {
    const s = ziel.hoch ? ziel.hoch / gr.y : ziel.breit / gr.x; g.scale(s, s, s); g.computeBoundingBox();
    const c = g.boundingBox;
    if (ziel.achse) {
      // Steuerhorn: das Rohr soll genau auf der Säule liegen. Das Rohr sind die Punkte im hinteren Viertel.
      const p = g.attributes.position, gr2 = c.max.z - c.min.z; let sx = 0, sy = 0, n = 0;
      for (let i = 0; i < p.count; i++) if (p.getZ(i) > c.max.z - 0.25 * gr2) { sx += p.getX(i); sy += p.getY(i); n++; }
      g.translate(-sx / n, -sy / n, ziel.hinten - c.max.z);
    } else g.translate(ziel.x - (c.min.x + c.max.x) / 2, ziel.unten - c.min.y, ziel.hinten - c.min.z);
  }
  return new THREE.Mesh(g, T.stoff);
}

// ---------------------------------------------------------------- Das Cockpit bauen
// Wie im Bauplan (docs/cockpit_bauplan.md): erst die Hülle der Kabine (Boden, Wände mit Fenstern, Himmel, Säulen der Frontscheibe),
// dann das Instrumentenbrett mit dem gepolsterten Blendschutz, dann Sitze, Pedale, Steuerhörner und was sich bewegt.
// Die Frontscheibe selbst baut das Cockpit nicht: Durch sie sieht man das fertige Modell von außen (Motorhaube, Flügel, Streben),
// das in der Kabine abgeschnitten wird (js/flugzeugbau.js, KABINE). Deshalb passen innen und außen genau zusammen.
const OBEN = x => BR.oben - 0.02 * (x / 0.40) ** 2;                 // Oberkante des Bretts (Brett-Maße), in der Mitte am höchsten
// Höhe der Motorhaube des Modells von außen kurz vor seiner Schnittkante (z 0,95), mit Strahlen gemessen (x = 0, 0,1 … 0,5).
const HAUBE = [0.575, 0.575, 0.570, 0.562, 0.546, 0.519, 0.443];
const haubeY = x => { const a = Math.min(Math.abs(x), 0.55) / 0.1, i = Math.min(Math.floor(a), 5), f = a - i; const y0 = HAUBE[i], y1 = i + 1 < HAUBE.length ? HAUBE[i + 1] : HAUBE[6] - 0.11; return i >= 6 ? HAUBE[6] - 0.11 * (a - 5) : y0 + (y1 - y0) * f; };
// Die Abdeckung über dem Brett: hinten (t 0) an der Oberkante der Wand hinter dem Brett, vorn (t 1) 3 mm über der Haube
const ABDECK = { z0: 0.70, z1: 0.95, y0: 0.495 };
const abdeckY = (x, t) => ABDECK.y0 + (haubeY(x) + 0.003 - ABDECK.y0) * t + 0.012 * Math.sin(Math.PI * t);
const himmelY = x => K.himmel - (K.himmel - K.himmelRand) * (x / K.wand) ** 2;                         // Höhe des gewölbten Himmels

// Der Rand des Bretts als Linie: rechte Seite hinauf, runde Ecke, Oberkante, runde Ecke, linke Seite hinunter.
// Jeder Punkt: [x, y, nx, ny, t] – Lage, Richtung nach außen, t = 1 oben, nach unten an den Seiten kleiner (dort wird der Blendschutz schmaler).
function brettRand(n = 18) {
  const P = [], E = BR.ecke, X = BR.breit - E, YE = OBEN(X) - E, unten = -0.02;
  const seite = (s, auf) => { for (let i = 0; i <= 6; i++) { const k = auf ? i / 6 : 1 - i / 6, y = unten + k * (YE - unten); P.push([s * BR.breit, y, s, 0, 0.35 + 0.65 * k]); } };
  const ecke = (s, auf) => { for (let i = 1; i < 8; i++) { const a = (auf ? i / 8 : 1 - i / 8) * Math.PI / 2; P.push([s * (X + Math.cos(a) * E), YE + Math.sin(a) * E, s * Math.cos(a), Math.sin(a), 1]); } };
  seite(-1, true); ecke(-1, true);
  for (let i = 0; i <= n; i++) { const x = -X + i / n * 2 * X, d = 2 * 0.02 * x / 0.16, l = Math.hypot(d, 1); P.push([x, OBEN(x), d / l, 1 / l, 1]); }
  ecke(1, false); seite(1, false);
  return P;
}

export function baueCockpit3d(eltern) {
  const B = bilder(), gruppe = new THREE.Group(); gruppe.visible = false; eltern.add(gruppe);
  const lam = (o) => new THREE.MeshLambertMaterial(o);
  const STOFF = {
    lack: lam({ map: B.lack }), brett: null, blende: lam({ map: B.blende, side: THREE.DoubleSide }), verkleidung: lam({ map: B.verkleidung, side: THREE.DoubleSide }), himmel: lam({ map: B.verkleidung, emissive: 0x67635c, side: THREE.DoubleSide }),
    stoff: lam({ map: B.stoff }), leder: lam({ map: B.leder }), teppich: lam({ map: B.teppich, side: THREE.DoubleSide }), schwarz: lam({ color: 0x1b1c1f, side: THREE.DoubleSide }), gummi: lam({ color: 0x232427 }),
    metall: lam({ color: 0xa9afb6 }), chrom: lam({ color: 0xd3d7dc }), rot: lam({ color: 0xb3241c }), weiss: lam({ color: 0xe9e7e2 }), funk: lam({ color: 0x1e1f22 })
  };
  const brettTex = new THREE.CanvasTexture(brettBild()); brettTex.anisotropy = 8;
  STOFF.brett = lam({ map: brettTex });
  const E = {}; for (const k in STOFF) E[k] = new Eimer();
  // Sitze, Türverkleidungen und Konsole kommen in eigene Eimer: Sobald die fertigen Modelle (Meshy) geladen sind, werden sie ausgeblendet
  const ES = {}, ET = {}, EK = {}; for (const k in STOFF) { ES[k] = new Eimer(); ET[k] = new Eimer(); EK[k] = new Eimer(); }
  // Lage in Brett-Maßen (alles am Brett) → Lage in der Kabine
  const [BX, BY, BZ] = BRETT_LAGE;
  const bl = (x, y, z, rx, ry, rz) => lage(x + BX, y + BY, z + BZ, rx, ry, rz);
  const V = BR.vorn;

  // ================================================================ 1. Hülle der Kabine
  // ---- Boden mit Teppich, Spritzwand (schräg, wo die Füße stehen), Abdeckung unter dem Brett
  E.teppich.dazu(new THREE.PlaneGeometry(2 * K.wand, 0.82 - K.hinten).rotateX(-Math.PI / 2), lage(0, K.boden, (0.82 + K.hinten) / 2));
  E.teppich.dazu(gitter([[-K.wand, K.wand].map(x => [x, K.boden, 0.82]), [-K.wand, K.wand].map(x => [x, BY - 0.18 - 0.01, 0.86])]));
  E.schwarz.dazu(gitter([[-K.wand, K.wand].map(x => [x, BY - 0.18 - 0.005, K.brett + 0.015]), [-K.wand, K.wand].map(x => [x, BY - 0.18 - 0.01, 0.86])]));
  // ---- Rückwand hinter der Bank
  E.verkleidung.dazu(gitter([-K.wand, -0.3, 0, 0.3, K.wand].map(x => [[x, K.boden, K.hinten], [x, himmelY(x), K.hinten]])));
  // ---- Himmel: gewölbt (in der Mitte 10 cm höher als an den Wänden), von der Oberkante der Frontscheibe bis zur Rückwand
  {
    const R = [];
    // vorn fängt er genau dort an, wo das Band über der Frontscheibe aufhört (sonst liegen zwei Flächen übereinander und flimmern)
    const start = x => 0.36 + (K.saeuleOben[2] - 0.36) * Math.min(1, (x / K.saeuleOben[0]) ** 2) + 0.083;
    for (let i = 0; i <= 8; i++) { const reihe = []; for (let j = 0; j <= 20; j++) { const x = -K.wand + j / 20 * 2 * K.wand, z = start(x) - i / 8 * (start(x) - K.hinten); reihe.push([x, himmelY(x), z]); } R.push(reihe); }
    E.himmel.dazu(gitter(R));
    // Innenlicht in der Mitte, Lüftungsdüsen oben in den Ecken der Frontscheibe (rund, mit Kugel zum Drehen)
    E.weiss.dazu(rolle(0.04, 0.04, 0.008, 24), lage(0, K.himmel - 0.003, -0.25));
    // Mittelleiste am Himmel (gepolstert wie die Tür) mit rundem Lautsprecher-Gitter
    E.himmel.dazu(polster(-0.05, -0.012, 0.36, 0.006, 0.20, 0.006), lage(0, K.himmel - 0.006, 0));
    E.schwarz.dazu(rolle(0.038, 0.038, 0.004, 28), lage(0, K.himmel - 0.019, 0.17));
    E.himmel.dazu(new THREE.TorusGeometry(0.04, 0.003, 4, 32).rotateX(Math.PI / 2), lage(0, K.himmel - 0.02, 0.17));   // schmaler Rand
    E.schwarz.dazu(rolle(0.046, 0.046, 0.004, 24), lage(0, K.himmel - 0.001, -0.25));
    for (const s of [1, -1]) {
      const x = s * 0.40, y = himmelY(x);
      E.himmel.dazu(rolle(0.036, 0.046, 0.03, 20), lage(x, y - 0.012, 0.47, 0, 0, s * 0.25));
      E.schwarz.dazu(rolle(0.027, 0.027, 0.032, 20), lage(x, y - 0.013, 0.47, 0, 0, s * 0.25));
      E.metall.dazu(new THREE.SphereGeometry(0.022, 14, 10), lage(x - s * 0.005, y - 0.03, 0.47));
      E.schwarz.dazu(rolle(0.008, 0.008, 0.02, 10).rotateX(Math.PI / 2), lage(x - s * 0.005, y - 0.04, 0.455));
    }
  }
  // ---- Seitenwände mit Fensterlöchern. Unterkante der Fenster 0,33, Oberkante 0,72 – darüber kommt außen gleich der Flügel.
  //      Wie im Vorbild steht die Säule der Frontscheibe (A-Säule) HINTER dem Brett, fast senkrecht, als Vorderkante der Tür.
  //      Vor der Säule geht die Scheibe ums Eck: Das Brett mit dem Blendschutz steht dort frei im Fenster, unten liegt ein grauer Polster-Steg.
  const [fu, fo] = K.fenster;
  const SIMS = 0.37;                                                                 // Unterkante des Glases vor der Säule
  const PF = y => 0.44 - (y - SIMS) * (0.04 / (0.78 - SIMS));                       // Vorderkante der Säule (z bei Höhe y): unten 0,44, oben 0,40
  const PB = y => PF(y) - 0.065;                                                     // Hinterkante der Säule = Vorderkante des Türfensters
  const seitAbdeck = []; for (let k = 8; k >= 0; k--) { const t = k / 8; seitAbdeck.push([ABDECK.z0 + (ABDECK.z1 - ABDECK.z0) * t + (k === 8 ? 0.01 : 0), abdeckY(K.wand, t) - 0.004]); }
  const wandUmriss = [[K.hinten, K.boden], [0.96, K.boden], ...seitAbdeck, [ABDECK.z0, SIMS + 0.02], [PF(SIMS), SIMS], [PF(0.78), 0.78], [K.hinten, himmelY(K.wand) + 0.01]];
  const TUERFENSTER = [[-0.22, fu], [PB(fu) - 0.03, fu], [PB(fu), fu + 0.03], [PB(fo - 0.03), fo - 0.03], [PB(fo) - 0.03, fo], [-0.22, fo]];
  const FENSTER = [TUERFENSTER, [[-0.30, fo], [-0.80, fo - 0.03], [-0.98, fo - 0.2], [-0.93, fu], [-0.30, fu]]];
  for (const s of [1, -1]) {
    const w = platte(wandUmriss, FENSTER, 0.02); w.rotateY(-Math.PI / 2);
    E.verkleidung.dazu(w, lage(s > 0 ? K.wand + 0.02 : -K.wand, 0, 0));
    // Gummi um jedes Fenster
    for (const F of FENSTER) {
      const kurve = new THREE.CatmullRomCurve3(F.map(([z, y]) => new THREE.Vector3(s * (K.wand - 0.004), y, z)), true, 'centripetal', 0.2);
      (F === TUERFENSTER ? ET : E).gummi.dazu(new THREE.TubeGeometry(kurve, 64, 0.005, 6, true));
    }
    // Türverkleidung aus Stoff unter dem Fenster, Armlehne, Türgriff, Fensterkurbel (werden vom fertigen Modell ersetzt)
    ET.stoff.dazu(kiste(0.02, fu - 0.02 - K.boden, 0.60), lage(s * (K.wand - 0.008), (fu - 0.02 + K.boden) / 2, 0.06));
    ET.verkleidung.dazu(polster(-0.14, 0.10, 0.30, 0.165, 0.07, 0.012), lage(s * (K.wand - 0.04), 0, 0));
    ET.chrom.dazu(kiste(0.02, 0.018, 0.09), lage(s * (K.wand - 0.025), 0.25, 0.30));
    ET.schwarz.dazu(rolle(0.022, 0.022, 0.01, 18).rotateZ(Math.PI / 2), lage(s * (K.wand - 0.012), -0.02, -0.06));
    const sx = ([x, y, z]) => [s * x, y, z];
    // A-Säule: ein gepolsterter Pfosten aus Kunststoff wie die Tür (Querschnitt rund, vorn am Glas ein Gummi), oben biegt er in den Rahmen der Frontscheibe
    {
      const Q = [[0.548, 0], [0.532, -0.006], [0.516, -0.026], [0.514, -0.042], [0.530, -0.060], [0.548, -0.068]];   // [x, z hinter der Vorderkante]
      const R = [];
      for (let i = 0; i <= 10; i++) { const y = SIMS - 0.02 + i / 10 * (0.78 - SIMS + 0.02); R.push(Q.map(([x, dz]) => sx([x, y, PF(y) + dz]))); }
      E.verkleidung.dazu(gitter(R));
      E.gummi.dazu(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(...sx([K.wand - 0.004, SIMS, PF(SIMS) + 0.002])), new THREE.Vector3(...sx([K.wand - 0.004, 0.78, PF(0.78) + 0.002]))), 4, 0.006, 6, false));
    }
    // Grauer Polster-Steg unten am Glas vor der Säule bis zum Brett (wie im Vorbild)
    E.verkleidung.dazu(polster(PF(SIMS) - 0.06, SIMS - 0.035, K.brett - 0.01, SIMS + 0.01, 0.03, 0.01), lage(s * (K.wand - 0.014), 0, 0));
  }
  // ---- Oberer Rahmen der Frontscheibe: ein gebogenes, gepolstertes Band zwischen den Säulen, in der Mitte am höchsten (Kunststoff wie die Tür)
  {
    const SAEULE_O = K.saeuleOben, R = [[], [], [], []];
    for (let j = 0; j <= 20; j++) {
      const x = -K.wand + j / 20 * 2 * K.wand, k = Math.min(1, (x / SAEULE_O[0]) ** 2), y = K.scheibeOben - (K.scheibeOben - SAEULE_O[1]) * k, z = 0.36 + (SAEULE_O[2] - 0.36) * k;
      R[0].push([x, y + 0.004, z - 0.004]); R[1].push([x, y - 0.018, z + 0.02]); R[2].push([x, y - 0.02, z + 0.055]); R[3].push([x, himmelY(x), z + 0.085]);
    }
    E.himmel.dazu(gitter(R));
    E.gummi.dazu(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(R[0].map(p => new THREE.Vector3(...p))), 24, 0.006, 6, false));
  }
  // ---- Sonnenblenden: zwei große Platten aus demselben Kunststoff, an den Himmel geklappt, mit Gelenk-Stange und Halter
  for (const s of [1, -1]) {
    // Platte 34 × 16 cm, 1,8 cm dick mit runden Kanten; vorn am Gelenk, nach hinten etwas herabgeklappt
    const platteS = platte(rundRechteck(-0.17, -0.16, 0.17, 0, 0.035), [], 0.008, 0.005).rotateX(Math.PI / 2).translate(0, 0.004, 0);
    E.verkleidung.dazu(platteS, lage(s * 0.25, himmelY(0.25) - 0.03, 0.42, -0.45, 0, 0));
    E.schwarz.dazu(rolle(0.006, 0.006, 0.36, 8).rotateZ(Math.PI / 2), lage(s * 0.25, himmelY(0.25) - 0.03, 0.42));          // Gelenk-Stange
    E.schwarz.dazu(kiste(0.02, 0.04, 0.02), lage(s * 0.07, himmelY(0.07) - 0.012, 0.42));                                     // Halter: reicht bis in den Himmel
  }
  // ================================================================ 2. Instrumentenbrett und Blendschutz
  // ---- Das Brett: Umriss mit runden oberen Ecken, Löcher für Uhren und Funkgeräte (Brett-Maße)
  const rand = brettRand(), unten = BR.unten;
  const umriss = [[BR.breit - 0.02, unten], [-BR.breit + 0.02, unten], ...rand.map(([x, y]) => [x, y]).filter(([, y]) => y > unten + 0.03)];
  umriss.splice(2, 0, [-BR.breit, unten + 0.02]); umriss.push([BR.breit, unten + 0.02]);
  const loecher = UHR_LISTE.map(([, x, y, r]) => kreisLoch(x, y, r * 1.02));
  loecher.push([[FUNK_X[0], FUNK[4][1] - 0.004], [FUNK_X[0], FUNK[0][2] + 0.004], [FUNK_X[1], FUNK[0][2] + 0.004], [FUNK_X[1], FUNK[4][1] - 0.004]].reverse());
  const brett = platte(umriss, loecher, 0.02);
  { const p = brett.attributes.position, uv = brett.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 1 - bx(p.getX(i)) / BW, 1 - by(p.getY(i)) / BH); }
  brettTex.wrapS = THREE.RepeatWrapping; brettTex.repeat.x = -1;      // x zeigt nach links, das Bild liest man von links nach rechts
  E.brett.dazu(brett, bl(0, 0, V));
  // Schwarze Wand hinter dem Brett (bis an die Seitenwände): Wo kein Brett ist, sieht man nicht ins Leere
  E.schwarz.dazu(new THREE.PlaneGeometry(2 * K.wand, OBEN(0.4) + 0.05 - unten), bl(0, (OBEN(0.4) + 0.05 + unten) / 2, V + 0.025));
  // Uhren: dunkle Röhren hinter den Löchern und Ringe vorn
  for (const [, x, y, r] of UHR_LISTE) {
    E.schwarz.dazu(new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.03, 32, 1, true).rotateX(Math.PI / 2), bl(x, y, V + 0.025));
    E.schwarz.dazu(new THREE.TorusGeometry(r * 1.06, r * 0.075, 8, 40), bl(x, y, V - 0.001));
  }
  // Funkgeräte: Kästen mit Drehknöpfen
  for (const [name, u, o] of FUNK) {
    const w = FUNK_X[0] - FUNK_X[1], xm = (FUNK_X[0] + FUNK_X[1]) / 2, ym = (u + o) / 2;
    E.funk.dazu(kiste(w, o - u - 0.003, 0.08), bl(xm, ym, V + 0.035));
    if (name !== 'audio') for (const s of [1, -1]) {
      E.schwarz.dazu(rolle(0.008, 0.009, 0.012, 14).rotateX(Math.PI / 2), bl(xm + s * (w / 2 - 0.012), ym, V - 0.011));
      E.metall.dazu(rolle(0.0045, 0.0045, 0.006, 10).rotateX(Math.PI / 2), bl(xm + s * (w / 2 - 0.012), ym, V - 0.019));
    }
  }
  // Manschetten, wo die Säulen der Steuerhörner aus dem Brett kommen
  for (const s of [1, -1]) {
    E.schwarz.dazu(new THREE.TorusGeometry(0.024, 0.007, 8, 28), bl(s * SAEULE.x, SAEULE.y, V - 0.004));
    E.schwarz.dazu(new THREE.CircleGeometry(0.024, 24).rotateY(Math.PI), bl(s * SAEULE.x, SAEULE.y, V - 0.001));
  }
  // Handschuhfach rechts
  E.lack.dazu(kiste(0.17, 0.085, 0.012), bl(-0.41, -0.095, V - 0.006));
  E.chrom.dazu(kiste(0.05, 0.008, 0.012), bl(-0.41, -0.062, V - 0.016));
  // ---- Blendschutz: ein gepolsterter Wulst, der dem Rand des Bretts folgt – oben quer, an den Ecken rund und an den Seiten hinunter
  //      bis fast an die Wände (wie im Vorbild). Querschnitt: [nach vorn, nach außen], vorn negativ = zum Piloten hin.
  const WULST = [[0.02, -0.012], [-0.025, -0.012], [-0.05, -0.004], [-0.062, 0.012], [-0.058, 0.03], [-0.04, 0.043], [-0.01, 0.05], [0.06, 0.052]];
  E.blende.dazu(gitter(rand.map(([x, y, nx, ny, t]) => WULST.map(([dz, dn]) => { const k = (0.25 + 0.75 * t) * 0.85; return [x + nx * dn * k + BX, y + ny * dn * k + BY, V + dz * (0.3 + 0.7 * t) + BZ]; }))));
  // Abdeckung oben vom Wulst bis nach vorn über die Motorhaube des Modells von außen. Sie fängt hinten genau an der Oberkante
  //      der schwarzen Wand hinter dem Brett an (sonst bleibt ein Schlitz) und endet ein Stück VOR der Schnittkante des Modells
  //      (KABINE in flugzeugbau.js schneidet bis z 0,93) knapp über der Haube – so sieht man nie in die hohle, abgeschnittene Haube.
  {
    const R = [], N = 24;
    for (let i = 0; i <= N; i++) {
      const x = -K.wand + i / N * 2 * K.wand;
      const reihe = []; for (let k = 0; k <= 8; k++) { const t = k / 8; reihe.push([x, abdeckY(x, t), ABDECK.z0 + (ABDECK.z1 - ABDECK.z0) * t]); }
      R.push(reihe);
    }
    E.blende.dazu(gitter(R));
    // Gummi dort, wo die Abdeckung auf der Haube aufliegt
    const fuss = []; for (let i = 0; i <= 16; i++) { const x = -K.wand + i / 16 * 2 * K.wand; fuss.push(new THREE.Vector3(x, abdeckY(x, 1) + 0.002, ABDECK.z1 - 0.004)); }
    E.gummi.dazu(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fuss), 32, 0.006, 6, false));
  }
  // Kompass oben auf dem Blendschutz (in der Mitte, eine Strebe gibt es nicht)
  const KOMPASS = [0, 0.545, 0.765];
  E.schwarz.dazu(polster(-0.03, -0.025, 0.03, 0.025, 0.075, 0.008), lage(KOMPASS[0], KOMPASS[1], KOMPASS[2]));
  E.schwarz.dazu(kiste(0.03, 0.02, 0.03), lage(0, KOMPASS[1] - 0.03, KOMPASS[2] + 0.01));

  // ---- Unter dem Brett: Mittelkonsole zwischen den Füßen mit Trimmrad
  EK.lack.dazu(kiste(0.15, BY + unten - K.boden, 0.25), lage(0, (BY + unten + K.boden) / 2, K.brett - 0.11));
  EK.schwarz.dazu(kiste(0.03, 0.16, 0.11), lage(0.072, -0.22, 0.55));
  // Tankwahlschalter auf dem Boden zwischen den Sitzen (Sockel)
  E.schwarz.dazu(rolle(0.045, 0.05, 0.02, 20), lage(0, K.boden + 0.01, 0.30));

  // ================================================================ 3. Sitze
  for (const s of [1, -1]) {
    const x = s * 0.25;
    ES.leder.dazu(polster(-0.38, -0.24, 0.12, -0.11, 0.44, 0.03), lage(x, 0, 0.0));                                      // Sitzkissen
    ES.leder.dazu(polster(-0.07, -0.05, 0.05, 0.62, 0.44, 0.03), lage(x, -0.17, -0.36).multiply(lage(0, 0, 0, -0.2)));    // Lehne
    ES.leder.dazu(polster(-0.06, 0.63, 0.05, 0.82, 0.26, 0.03), lage(x, -0.17, -0.36).multiply(lage(0, 0, 0, -0.2)));     // Kopfstütze
    ES.schwarz.dazu(kiste(0.4, K.boden - -0.24 + 0.0, 0.4).translate(0, 0, 0), lage(x, (K.boden - 0.24) / 2, -0.12));       // Gestell
    for (const d of [-0.12, 0.12]) ES.metall.dazu(kiste(0.025, 0.015, 0.9), lage(x + d, K.boden + 0.008, -0.05));          // Schienen
  }
  E.leder.dazu(polster(-1.04, -0.24, -0.62, -0.12, 1.0, 0.03), lage(0, 0, 0));
  E.leder.dazu(polster(-0.06, -0.05, 0.05, 0.62, 1.0, 0.03), lage(0, -0.15, -1.07).multiply(lage(0, 0, 0, -0.15)));
  E.schwarz.dazu(kiste(0.92, K.boden - -0.24, 0.38), lage(0, (K.boden - 0.24) / 2, -0.83));

  for (const k in E) if (E[k].teile.length) gruppe.add(new THREE.Mesh(E[k].form(), STOFF[k]));
  const sitzeSelbst = new THREE.Group(), tuerenSelbst = new THREE.Group(), konsoleSelbst = new THREE.Group(); gruppe.add(sitzeSelbst, tuerenSelbst, konsoleSelbst);
  for (const k in EK) if (EK[k].teile.length) konsoleSelbst.add(new THREE.Mesh(EK[k].form(), STOFF[k]));
  for (const k in ES) if (ES[k].teile.length) sitzeSelbst.add(new THREE.Mesh(ES[k].form(), STOFF[k]));
  for (const k in ET) if (ET[k].teile.length) tuerenSelbst.add(new THREE.Mesh(ET[k].form(), STOFF[k]));

  // ================================================================ 4. Uhren und Funkgeräte: alles auf EINER Malfläche
  const atlas = document.createElement('canvas'); atlas.width = AW; atlas.height = AH;
  const ag = atlas.getContext('2d'), atex = new THREE.CanvasTexture(atlas); atex.anisotropy = 8;
  // Die Uhren leuchten (MeshBasic) und werden nach dem Nacht-Schleier gemalt (js/wetterbild.js, renderOrder 50)
  const anzeigen = new Eimer(), glas = new Eimer();
  for (const [name, x, y, r] of UHR_LISTE) {
    const c = zelleUV(new THREE.CircleGeometry(r * 1.02, 40), [ZELLE[name][0] + ZELLE[name][2] * 0.005, ZELLE[name][1] + ZELLE[name][2] * 0.005, ZELLE[name][2] * 0.99]);
    anzeigen.dazu(c.rotateY(Math.PI), bl(x, y, V + 0.012));
    glas.dazu(new THREE.CircleGeometry(r * 1.02, 32).rotateY(Math.PI), bl(x, y, V + 0.004));
  }
  for (const [name, u, o] of FUNK) {
    const w = FUNK_X[0] - FUNK_X[1] - 0.05;
    anzeigen.dazu(zelleUV(new THREE.PlaneGeometry(w, (o - u) * 0.82), ZELLE[name]).rotateY(Math.PI), bl((FUNK_X[0] + FUNK_X[1]) / 2, (u + o) / 2, V - 0.0055));
  }
  anzeigen.dazu(zelleUV(new THREE.PlaneGeometry(0.05, 0.019), ZELLE.kompass).rotateY(Math.PI), lage(KOMPASS[0], KOMPASS[1] + 0.002, KOMPASS[2] - 0.031));
  const anz = new THREE.Mesh(anzeigen.form(), new THREE.MeshBasicMaterial({ map: atex, color: 0xdedede, transparent: true }));
  anz.renderOrder = 55; gruppe.add(anz);
  const gl = new THREE.Mesh(glas.form(), new THREE.MeshBasicMaterial({ map: B.glanz, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  gl.renderOrder = 56; gruppe.add(gl);

  // ================================================================ 5. Was sich bewegt
  const brettG = new THREE.Group(); brettG.position.set(BX, BY, BZ); gruppe.add(brettG);
  const teil = (geo, stoff, eltern = gruppe) => { const m = new THREE.Mesh(geo, STOFF[stoff]); eltern.add(m); return m; };
  // Steuerhörner: Rohr kommt aus dem Brett, vorn ein Horn wie bei einem Widder (Brett-Maße)
  const hoerner = [SAEULE.x, -SAEULE.x].map(x => {
    const saeule = new THREE.Group(); saeule.position.set(x, SAEULE.y, V - 0.20); brettG.add(saeule);
    teil(rolle(0.011, 0.011, 0.3, 14).rotateX(Math.PI / 2).translate(0, 0, 0.15), 'chrom', saeule);
    teil(rolle(0.02, 0.02, 0.02, 16).rotateX(Math.PI / 2).translate(0, 0, 0.18), 'schwarz', saeule);
    const rad = new THREE.Group(); saeule.add(rad);
    teil(polster(-0.02, -0.03, 0.02, 0.025, 0.09, 0.008), 'schwarz', rad);
    teil(kiste(0.05, 0.028, 0.004).translate(0, 0, -0.021), 'metall', rad);
    for (const s of [1, -1]) {
      const kurve = new THREE.CatmullRomCurve3([[0.035, 0, 0], [0.09, -0.01, 0], [0.125, 0.02, 0], [0.13, 0.065, -0.005], [0.12, 0.095, -0.01]].map(([a, b, c]) => new THREE.Vector3(s * a, b, c)));
      teil(new THREE.TubeGeometry(kurve, 20, 0.014, 10, false), 'schwarz', rad);
      teil(new THREE.SphereGeometry(0.014, 10, 8).translate(s * 0.12, 0.095, -0.01), 'schwarz', rad);
    }
    teil(rolle(0.005, 0.005, 0.008, 8).translate(0.11, 0.08, -0.012), 'rot', rad);
    const selbst = [...saeule.children, ...rad.children].filter(o => o !== rad);
    return { saeule, rad, selbst };
  });
  // Pedale: je Sitz zwei, sie kippen mit dem Seitenruder vor und zurück (Kabinen-Maße)
  const pedale = [];
  for (const x of [0.25, -0.25]) for (const s of [1, -1]) {
    const p = new THREE.Group(); p.position.set(x + s * 0.085, PEDAL.y, PEDAL.z); gruppe.add(p);
    teil(kiste(0.016, 0.16, 0.016).translate(0, 0.08, 0.02).rotateX(0.35), 'schwarz', p);
    teil(kiste(0.075, 0.13, 0.01).translate(0, 0.075, -0.012).rotateX(-0.5), 'metall', p);
    for (const h of [0.04, 0.075, 0.11]) teil(kiste(0.07, 0.008, 0.006).translate(0, h, -0.02).rotateX(-0.5), 'gummi', p);
    teil(rolle(0.01, 0.01, 0.12, 10).rotateX(Math.PI / 2 - 0.6).translate(0, 0.13, 0.06), 'metall', p);
    pedale.push({ p, seite: s, selbst: [...p.children] });     // seite +1 = linkes Pedal
  }
  // Knöpfe am Brett: Stange + Knopf; raus = Abstand vom Brett (Brett-Maße)
  const zug = (x, y, stoff, knopf) => {
    const g = new THREE.Group(); g.position.set(x, y, V); brettG.add(g);
    teil(rolle(0.004, 0.004, 0.12, 8).rotateX(Math.PI / 2).translate(0, 0, 0.06), 'chrom', g);
    teil(knopf, stoff, g); return g;
  };
  const gas = zug(0.03, -0.09, 'schwarz', rolle(0.018, 0.018, 0.022, 18).rotateX(Math.PI / 2));
  const vorwaerm = zug(0.08, -0.09, 'schwarz', kiste(0.028, 0.02, 0.012));
  const gemisch = zug(-0.03, -0.09, 'rot', new THREE.SphereGeometry(0.014, 14, 10).scale(1, 1, 0.8));
  const primer = zug(0.06, -0.025, 'schwarz', rolle(0.009, 0.009, 0.014, 12).rotateX(Math.PI / 2));
  const park = zug(0.405, -0.155, 'schwarz', kiste(0.05, 0.012, 0.012));
  // Klappenhebel: kleiner weißer Griff im Schlitz
  const klappe = teil(kiste(0.022, 0.012, 0.03), 'weiss', brettG); klappe.position.set(-0.262, -0.04, V - 0.015);
  // Trimmrad an der Konsole (dreht sich), Zeiger daneben
  const trimm = teil(rolle(0.06, 0.06, 0.014, 28).rotateZ(Math.PI / 2), 'schwarz'); trimm.position.set(0.09, -0.22, 0.55);
  const trimmZ = teil(kiste(0.006, 0.006, 0.02), 'weiss'); trimmZ.position.set(0.088, -0.22, 0.485);
  // Tankwahlschalter
  const hahn = teil(kiste(0.016, 0.02, 0.09), 'rot'); hahn.position.set(0, K.boden + 0.03, 0.30);
  // Schalter (Wippen) und Zündschlüssel
  const SCH = ['haupt', 'warn', 'lande', 'nav', 'blitz', 'stau'];
  const wippen = SCH.map((id, i) => { const w = teil(kiste(0.014, 0.024, 0.012), id === 'haupt' ? 'rot' : 'schwarz', brettG); w.position.set(SCHALTER_X - i * 0.034, -0.125, V - 0.006); return { id, w }; });
  const schluessel = new THREE.Group(); schluessel.position.set(ZUENDUNG[0], ZUENDUNG[1], V - 0.004); brettG.add(schluessel);
  teil(rolle(0.016, 0.016, 0.008, 18).rotateX(Math.PI / 2), 'chrom', schluessel);
  teil(kiste(0.012, 0.03, 0.003).translate(0, 0, -0.01), 'metall', schluessel);

  // ================================================================ 6. Fertige 3D-Modelle (Meshy): ersetzen die selbst gebauten Formen, sobald sie geladen sind
  ladeTeil('sitz').then(m => {
    if (!m) return;
    for (const x of [0.25, -0.25]) gruppe.add(einpassen(m, 0, { breit: SITZ.breit, x, unten: K.boden, hinten: SITZ.hinten }));
    sitzeSelbst.visible = false;
  });
  ladeTeil('tuer').then(m => {
    if (!m) return;
    for (const s of [1, -1]) gruppe.add(einpassen(m, -Math.PI / 2, { kasten: TUER.kasten, spiegel: s < 0 }));
    tuerenSelbst.visible = false;
  });
  ladeTeil('horn').then(m => {
    if (!m) return;
    for (const h of hoerner) { h.rad.add(einpassen(m, Math.PI / 2, { breit: HORN.breit, achse: true, hinten: HORN.hinten })); for (const o of h.selbst) o.visible = false; }
  });
  ladeTeil('konsole').then(m => {
    if (!m) return;
    gruppe.add(einpassen(m, KONSOLE.dreh, { kasten: KONSOLE.kasten })); konsoleSelbst.visible = false;
  });
  ladeTeil('pedal').then(m => {
    if (!m) return;
    for (const P of pedale) { P.p.add(einpassen(m, PEDAL.dreh, { hoch: PEDAL.hoch, x: 0, unten: PEDAL.unten, hinten: PEDAL.hinten })); for (const o of P.selbst) o.visible = false; }
  });

  const C = { gruppe, da: true, zeit: 0, auge: K.auge };
  C.zeige = an => { gruppe.visible = an; };
  // jedes Bild: Teile bewegen, Uhren und Funk neu malen. mehr = { ils, ap } aus main.js
  C.male = (f, dt, mehr) => {
    if (!gruppe.visible) return;
    const R = f.ruder || { hoehe: 0, quer: 0, seite: 0 }, sys = f.sys;
    for (const h of hoerner) { h.saeule.position.z = V - 0.20 - 0.075 * clamp(R.hoehe, -1, 1); h.rad.rotation.z = clamp(R.quer, -1, 1) * 0.75; }
    for (const { p, seite } of pedale) { p.rotation.x = -seite * clamp(R.seite, -1, 1) * 0.28 + (f.bremse || 0) * 0.18; }
    gas.position.z = V - 0.012 - 0.075 * (1 - clamp(f.gas, 0, 1));
    gemisch.position.z = V - 0.012 - (sys && !sys.gemisch ? 0.07 : 0);
    vorwaerm.position.z = V - 0.008 - (sys && sys.vorwaerm ? 0.06 : 0);
    park.position.z = V - 0.006 - (sys && sys.park ? 0.05 : 0);
    primer.position.z = V - 0.008;
    klappe.position.y = -0.04 - clamp(f.klappen || 0, 0, 1) * 0.09;
    trimm.rotation.x = (f.trimm || 0) * 6; trimmZ.position.y = -0.22 + (f.trimm || 0) * 0.05;
    hahn.rotation.y = sys && !sys.hahn ? Math.PI / 2 : 0;
    const strom = sys ? !!sys.haupt : f.drehzahl > 300;
    const an = { haupt: strom, warn: sys ? !!sys.warn : strom, lande: sys ? !!sys.lande : strom && f.klappen > 0.2, nav: strom, blitz: sys ? !!sys.warn : strom, stau: false };
    for (const { id, w } of wippen) w.rotation.x = an[id] ? -0.35 : 0.35;
    schluessel.rotation.z = sys ? (sys.zuend ? -1.2 : 0) : (f.drehzahl > 300 ? -1.2 : 0);
    C.zeit -= dt; if (C.zeit > 0) return; C.zeit = TAKT;
    maleAtlas(ag, f, mehr); atex.needsUpdate = true;
  };
  return C;
}
