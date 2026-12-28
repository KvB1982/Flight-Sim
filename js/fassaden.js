// Flugsimulator – selbst gemalte Hauswände, Dächer und Glas für die Städte, alle in EINEM großen Bild.
//
// Vorbild: Police Quest (js/bilder.js dort). Eine Fassade ist ein Bild mit 4 Fenstern nebeneinander und 4 Stockwerken
// übereinander (ein Fensterfeld 3 m breit, ein Stockwerk 3,05 m hoch). Auf einer Hauswand wiederholt sich das Bild so oft,
// wie die Wand breit und hoch ist. Dort hatte jede Fassade ihr eigenes Bild – hier liegen alle 16 Bilder in einem großen
// (2048 × 2048 Bildpunkte, 4 × 4 Felder). Dann braucht eine ganze Kachel Stadt nur EINEN Zeichenaufruf.
//
// Damit sich ein Feld wiederholen kann, obwohl daneben andere Felder liegen, rechnet die Grafikkarte selbst:
// Jede Ecke trägt `zelle` (wo das Feld im großen Bild liegt) und `uv` (wie oft das Bild schon wiederholt ist).
// Im Malprogramm wird daraus mit fract() die Stelle im Feld (siehe fassadenMaterial).
import { mitWolkenSchatten } from './himmel.js';
const THREE = window.THREE;

export const FELD = 3, STOCK = 3.05, EG = 3.6;      // Fensterfeld 3 m, Stockwerk 3,05 m, Erdgeschoss 3,6 m hoch
export const BILD_B = 4 * FELD, BILD_H = 4 * STOCK;  // so viele Meter zeigt ein Feld, bevor es sich wiederholt

// Die Felder: Nummer → was darauf gemalt ist
export const Z = {
  putz: 0, sandstein: 1, modern: 2, backstein: 3,
  glas: 4, glasBraun: 5, platte: 6, halle: 7,
  eg: 8, ziegel: 9, kies: 10, weiss: 11,
  kupfer: 12, schiefer: 13, pflaster: 14, gras: 15
};
// Im Feld „eg“ liegen vier Erdgeschosse untereinander (je 512 × 128): wohn, laden, tor, glas
export const EG_ART = { wohn: 0, laden: 1, tor: 2, glas: 3 };

const GROSS = 2048, Z_PX = 512, RAND = 6;
// Lage eines Feldes im großen Bild (u0, v0, Breite, Höhe), ein paar Bildpunkte eingerückt, damit nichts vom Nachbarn hineinblutet
export function zelle(nr, egArt = -1) {
  const sx = (nr % 4) * Z_PX, sy = Math.floor(nr / 4) * Z_PX;
  if (egArt < 0) return [(sx + RAND) / GROSS, (sy + RAND) / GROSS, (Z_PX - 2 * RAND) / GROSS, (Z_PX - 2 * RAND) / GROSS];
  return [(sx + RAND) / GROSS, (sy + egArt * 128 + 3) / GROSS, (Z_PX - 2 * RAND) / GROSS, (128 - 6) / GROSS];
}

// ---------------------------------------------------------------- Malen
const wuerfel = saat => { let s = saat >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
function grund(k, x0, y0, b, h, farbe, saat, art) {
  const w = wuerfel(saat);
  k.fillStyle = farbe; k.fillRect(x0, y0, b, h);
  for (let i = 0; i < b * h / 180; i++) { k.fillStyle = `rgba(${w() < 0.5 ? '0,0,0' : '255,255,255'},${w() * 0.05})`; k.fillRect(x0 + w() * b, y0 + w() * h, 3, 3); }
  if (art === 'quader') { k.strokeStyle = 'rgba(90,70,40,0.2)'; k.lineWidth = 1; for (let y = 0; y < h; y += 16) { k.beginPath(); k.moveTo(x0, y0 + y); k.lineTo(x0 + b, y0 + y); k.stroke(); } }
  if (art === 'ziegel') {
    for (let y = 0; y < h; y += 8) { k.fillStyle = 'rgba(255,235,215,0.22)'; k.fillRect(x0, y0 + y, b, 2);
      for (let x = (y / 8 % 2) * 12; x < b; x += 24) { k.fillStyle = `rgba(${w() < 0.5 ? '0,0,0' : '255,210,180'},${w() * 0.18})`; k.fillRect(x0 + x, y0 + y + 2, 22, 6); } }
  }
}
function fenster(k, x, y, b, h, rahmen, w, sturz, bogen) {
  if (sturz) { k.fillStyle = sturz; k.fillRect(x - 6, y - 8, b + 12, 7); k.fillRect(x - 7, y + h, b + 14, 6); }
  k.fillStyle = rahmen; k.fillRect(x - 4, y - 4, b + 8, h + 8);
  const g = k.createLinearGradient(x, y, x + b, y + h);
  g.addColorStop(0, '#2c4053'); g.addColorStop(0.45, '#5f7d95'); g.addColorStop(0.55, '#3a5368'); g.addColorStop(1, '#203040');
  k.fillStyle = g; k.fillRect(x, y, b, h);
  if (w() < 0.55) { k.fillStyle = 'rgba(245,240,225,0.5)'; k.fillRect(x, y, b, h * (0.18 + w() * 0.3)); }      // Gardine
  k.fillStyle = rahmen; k.fillRect(x + b / 2 - 2, y, 4, h); k.fillRect(x, y + h * 0.36, b, 4);
  if (bogen) { k.fillStyle = sturz || rahmen; k.beginPath(); k.ellipse(x + b / 2, y - 3, b / 2 + 5, 11, 0, Math.PI, 0); k.fill(); }
}
// Obergeschosse: 4 × 4 Fenster
function og(k, nr, farbe, rahmen, sturz, art) {
  const X = (nr % 4) * Z_PX, Y = Math.floor(nr / 4) * Z_PX, w = wuerfel(nr * 31 + 7);
  grund(k, X, Y, Z_PX, Z_PX, farbe, nr * 13 + 1, art);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const x0 = X + i * 128, y0 = Y + j * 128;
    if (art === 'band') { fenster(k, x0 + 6, y0 + 34, 116, 58, rahmen, w); k.fillStyle = 'rgba(0,0,0,0.08)'; k.fillRect(x0, y0 + 122, 128, 6); continue; }
    if (art === 'platte') {
      k.fillStyle = 'rgba(0,0,0,0.13)'; k.fillRect(x0, y0 + 124, 128, 4); k.fillRect(x0 + 124, y0, 4, 128);
      fenster(k, x0 + 20, y0 + 30, 66, 64, rahmen, w); if (i % 2) { k.fillStyle = '#c9c3b6'; k.fillRect(x0 + 6, y0 + 92, 116, 26); }    // Balkon-Brüstung
      continue;
    }
    fenster(k, x0 + 36, y0 + 28, 56, 80, rahmen, w, sturz, art === 'quader' && j === 1);
  }
  if (art !== 'band' && art !== 'platte') { k.fillStyle = 'rgba(0,0,0,0.10)'; for (let j = 0; j < 4; j++) k.fillRect(X, Y + j * 128 + 124, Z_PX, 4); }   // Gesims je Stockwerk
}
// Glas eines Hochhauses: Himmel spiegelt sich, schmale Pfosten, alle 4 Stockwerke ein dunkles Band (wie Powershot, hotelbau.js: glasBild)
function glas(k, nr, oben, unten, pfosten) {
  const X = (nr % 4) * Z_PX, Y = Math.floor(nr / 4) * Z_PX, w = wuerfel(nr * 17 + 3);
  const g = k.createLinearGradient(X, Y, X + Z_PX * 0.3, Y + Z_PX);
  g.addColorStop(0, oben); g.addColorStop(1, unten); k.fillStyle = g; k.fillRect(X, Y, Z_PX, Z_PX);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) { k.fillStyle = `rgba(255,255,255,${w() * 0.12})`; k.fillRect(X + i * 64 + 2, Y + j * 128 + 8, 60, 112); }
  k.fillStyle = pfosten;
  for (let i = 0; i < 8; i++) k.fillRect(X + i * 64, Y, 4, Z_PX);
  for (let j = 0; j < 4; j++) { k.fillRect(X, Y + j * 128 + 120, Z_PX, 8); }
}
// Erdgeschosse
function erdgeschosse(k) {
  const X = (Z.eg % 4) * Z_PX, Y = Math.floor(Z.eg / 4) * Z_PX, w = wuerfel(99);
  for (let r = 0; r < 4; r++) {
    const y0 = Y + r * 128;
    grund(k, X, y0, Z_PX, 128, r === 3 ? '#3c4651' : '#f4f1ea', 40 + r);
    k.fillStyle = 'rgba(0,0,0,0.22)'; k.fillRect(X, y0 + 116, Z_PX, 12);
    for (let i = 0; i < 4; i++) {
      const x0 = X + i * 128;
      if (r === 0) { if (i === 1) { k.fillStyle = '#5b3d2a'; k.fillRect(x0 + 44, y0 + 34, 40, 82); } else fenster(k, x0 + 36, y0 + 30, 56, 64, '#ffffff', w); }
      if (r === 1) {        // Läden mit Schaufenster und Markise
        k.fillStyle = '#2d3136'; k.fillRect(x0 + 8, y0 + 34, 112, 82);
        const g = k.createLinearGradient(x0, y0 + 40, x0 + 128, y0 + 110); g.addColorStop(0, '#4b6578'); g.addColorStop(0.5, '#90aec0'); g.addColorStop(1, '#3a5364');
        k.fillStyle = g; k.fillRect(x0 + 13, y0 + 39, 102, 72);
        k.fillStyle = ['#c0392b', '#2e6f9e', '#2f7a55', '#d08a1e'][i]; k.fillRect(x0, y0 + 4, 128, 26);
        k.fillStyle = 'rgba(255,255,255,0.8)'; for (let x = 0; x < 128; x += 20) k.fillRect(x0 + x, y0 + 4, 10, 26);
      }
      if (r === 2) { if (i % 2) { k.fillStyle = '#6f7b84'; k.fillRect(x0 + 14, y0 + 22, 100, 94); k.strokeStyle = 'rgba(0,0,0,0.25)'; for (let y = 30; y < 116; y += 10) { k.beginPath(); k.moveTo(x0 + 14, y0 + y); k.lineTo(x0 + 114, y0 + y); k.stroke(); } } else fenster(k, x0 + 36, y0 + 34, 56, 50, '#dcdcdc', w); }
      if (r === 3) { const g = k.createLinearGradient(x0, y0, x0, y0 + 116); g.addColorStop(0, '#9fb8cc'); g.addColorStop(1, '#4d6577'); k.fillStyle = g; k.fillRect(x0 + 4, y0 + 10, 120, 104); k.fillStyle = '#2a2f35'; k.fillRect(x0, y0, 5, 128); }
    }
  }
}
function dachZiegel(k, nr, farbe, reihe) {
  const X = (nr % 4) * Z_PX, Y = Math.floor(nr / 4) * Z_PX, w = wuerfel(nr * 7 + 1);
  k.fillStyle = farbe; k.fillRect(X, Y, Z_PX, Z_PX);
  for (let y = 0; y < Z_PX; y += reihe) { k.fillStyle = 'rgba(0,0,0,0.2)'; k.fillRect(X, Y + y, Z_PX, 3);
    for (let x = (y / reihe % 2) * reihe / 2; x < Z_PX; x += reihe) { k.fillStyle = `rgba(${w() < 0.5 ? '0,0,0' : '255,255,255'},${w() * 0.12})`; k.fillRect(X + x, Y + y + 3, reihe - 2, reihe - 3); } }
}
function flaeche(k, nr, farbe, punkte) {
  const X = (nr % 4) * Z_PX, Y = Math.floor(nr / 4) * Z_PX, w = wuerfel(nr * 5 + 9);
  k.fillStyle = farbe; k.fillRect(X, Y, Z_PX, Z_PX);
  for (let i = 0; i < punkte; i++) { k.fillStyle = `rgba(${w() < 0.5 ? '0,0,0' : '255,255,255'},${w() * 0.12})`; k.fillRect(X + w() * Z_PX, Y + w() * Z_PX, 4, 4); }
}
function maleAlles() {
  const c = document.createElement('canvas'); c.width = c.height = GROSS; const k = c.getContext('2d');
  og(k, Z.putz, '#f6f3ec', '#ffffff', null);                    // Putz: weiß, wird je Haus eingefärbt
  og(k, Z.sandstein, '#e3d5b6', '#f4eedd', '#cdbd98', 'quader');
  og(k, Z.modern, '#eef0f0', '#39424a', null, 'band');
  og(k, Z.backstein, '#a9573e', '#f3efe6', '#d8cdbd', 'ziegel');
  glas(k, Z.glas, '#e6f2fc', '#6f93b3', '#4f5f70');
  glas(k, Z.glasBraun, '#c9c2b4', '#4f4a44', '#2d2b29');
  og(k, Z.platte, '#d9d6cf', '#f2f2f2', null, 'platte');
  { const X = (Z.halle % 4) * Z_PX, Y = Math.floor(Z.halle / 4) * Z_PX; grund(k, X, Y, Z_PX, Z_PX, '#dfe3e6', 5); for (let x = 0; x < Z_PX; x += 8) { k.fillStyle = 'rgba(0,0,0,0.08)'; k.fillRect(X + x, Y, 2, Z_PX); k.fillStyle = 'rgba(255,255,255,0.14)'; k.fillRect(X + x + 4, Y, 2, Z_PX); } k.fillStyle = '#7f8b95'; k.fillRect(X, Y + 128, Z_PX, 40); }
  erdgeschosse(k);
  dachZiegel(k, Z.ziegel, '#ffffff', 16);                      // Ziegel: weiß gemalt, die Farbe kommt je Haus dazu
  flaeche(k, Z.kies, '#8a8a86', 4000);
  flaeche(k, Z.weiss, '#ffffff', 0);
  dachZiegel(k, Z.kupfer, '#6fa58c', 32);
  dachZiegel(k, Z.schiefer, '#4c5157', 12);
  flaeche(k, Z.pflaster, '#8b8d90', 6000);
  flaeche(k, Z.gras, '#70855a', 6000);
  return c;
}

// ---------------------------------------------------------------- Das Material: wiederholt jedes Feld für sich
let MAT = null, BODEN = null, BILD = null;
function bild() {
  if (BILD) return BILD;
  const t = new THREE.CanvasTexture(maleAlles());
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return (BILD = t);
}
function baueMaterial(name, mehr = {}) {
  const m = new THREE.MeshLambertMaterial({ map: bild(), vertexColors: true, ...mehr });
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec4 zelle;\nvarying vec4 vZelle;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vZelle = zelle;');
    s.fragmentShader = 'varying vec4 vZelle;\n' + s.fragmentShader.replace('#include <map_fragment>', `
    #ifdef USE_MAP
      vec2 fz = fract(vUv);
      vec4 sampledDiffuseColor = textureGrad(map, vZelle.xy + fz * vZelle.zw, dFdx(vUv) * vZelle.zw, dFdy(vUv) * vZelle.zw);
      diffuseColor *= sampledDiffuseColor;
    #endif`);
  };
  return mitWolkenSchatten(m, name);
}
export function fassadenMaterial() { return MAT || (MAT = baueMaterial('fassade')); }
// Dasselbe Bild für den Boden der Städte (Straßen, Gehwege, Plätze, Parks): wird vor das Gelände geschoben,
// damit es nicht mit dem Boden darunter flackert
export function stadtBodenMaterial() {
  return BODEN || (BODEN = baueMaterial('stadtboden', { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
}

// ---------------------------------------------------------------- Eimer: Wände, Dächer, Flächen
const dreh = (x, z, d) => { const c = Math.cos(d), s = Math.sin(d); return (u, y, v) => [x + u * c + v * s, y, z - u * s + v * c]; };
const FARBE = new Map();
const rgb = hex => { let c = FARBE.get(hex); if (!c) { const t = new THREE.Color(hex); c = [t.r, t.g, t.b]; FARBE.set(hex, c); } return c; };
export class FassadenEimer {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.z = []; this.i = []; }
  get leer() { return !this.i.length; }
  // Viereck a b c d mit Bild-Stellen uv (je [u, v]) und Feld zl
  viereck(a, b, c, d, uvs, zl, farbe) {
    const v = this.p.length / 3, n = normale(a, b, c), f = rgb(farbe);
    this.p.push(...a, ...b, ...c, ...d);
    for (let k = 0; k < 4; k++) { this.n.push(...n); this.c.push(...f); this.uv.push(...uvs[k]); this.z.push(...zl); }
    this.i.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }
  dreieck(a, b, c, uvs, zl, farbe) {
    const v = this.p.length / 3, n = normale(a, b, c), f = rgb(farbe);
    this.p.push(...a, ...b, ...c);
    for (let k = 0; k < 3; k++) { this.n.push(...n); this.c.push(...f); this.uv.push(...uvs[k]); this.z.push(...zl); }
    this.i.push(v, v + 1, v + 2);
  }
  // Eine Hauswand von a nach b (von außen gesehen links nach rechts), Boden y0, oben y1. Unten das Erdgeschoss (egArt), darüber Obergeschosse (og).
  wand(a, b, y0, y1, og, egArt, farbe, egFarbe = 0xffffff) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = Math.max(1, Math.round(l / FELD)) / 4;
    let ym = y0;
    if (egArt >= 0 && y1 - y0 > EG + 1) {
      ym = y0 + EG;
      this.viereck([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], ym, b[1]], [a[0], ym, a[1]], [[0, 0.999], [u, 0.999], [u, 0], [0, 0]], zelle(Z.eg, egArt), egFarbe);
    }
    const v = (y1 - ym) / BILD_H;
    this.viereck([a[0], ym, a[1]], [b[0], ym, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [[0, v], [u, v], [u, 0], [0, 0]], zelle(og), farbe);
  }
  // Viereck oder Dreieck, das nach oben schauen soll (Dach): wenn nötig umgedreht
  oben(a, b, c, d, uvs, zl, farbe) { if (normale(a, b, c)[1] < 0) this.viereck(d, c, b, a, [...uvs].reverse(), zl, farbe); else this.viereck(a, b, c, d, uvs, zl, farbe); }
  obenDrei(a, b, c, uvs, zl, farbe) { if (normale(a, b, c)[1] < 0) this.dreieck(c, b, a, [...uvs].reverse(), zl, farbe); else this.dreieck(a, b, c, uvs, zl, farbe); }
  // Wand von a nach b, die in Richtung aus = [x, z] schauen soll (wenn nötig umgedreht)
  wandAus(a, b, aus, y0, y1, og, egArt, farbe, egFarbe) {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    if (-dz * aus[0] + dx * aus[1] < 0) this.wand(b, a, y0, y1, og, egArt, farbe, egFarbe); else this.wand(a, b, y0, y1, og, egArt, farbe, egFarbe);
  }
  // Fläche (flach, nach oben) aus 4 Punkten [x, z] auf Höhe y (je Ecke eigene Höhe möglich: ys)
  flach(pts, ys, zl, farbe, meter = 30) {
    const P = pts.map((q, k) => [q[0], Array.isArray(ys) ? ys[k] : ys, q[1]]);
    this.oben(P[0], P[1], P[2], P[3], pts.map(q => [q[0] / meter, q[1] / meter]), zelle(zl), farbe);
  }
  form() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('zelle', new THREE.Float32BufferAttribute(this.z, 4));
    g.setIndex(this.p.length / 3 > 65000 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere(); return g;
  }
}
export function normale(a, b, c) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l];
}

// ---------------------------------------------------------------- Ein Haus: vier Wände und ein Dach
// (x, z) Mitte, w quer, l längs, h Wandhöhe, d Drehung, y = Boden.
// o = { og: Feld der Obergeschosse, eg: Erdgeschoss-Art (oder -1), farbe, dach: 'flach' | 'sattel' | 'walm', dachFarbe, dachFeld, first = Höhe des Dachs }
export function haus(E, x, y, z, w, l, h, d, o) {
  const P = dreh(x, z, d), a = w / 2, b = l / 2;
  // die vier Ecken am Boden, so herum, dass jede Wand nach außen schaut (geprüft: Normale der ersten Wand gegen die Mitte)
  let R = [P(-a, 0, -b), P(a, 0, -b), P(a, 0, b), P(-a, 0, b)].map(q => [q[0], q[2]]);
  const dx = R[1][0] - R[0][0], dz = R[1][1] - R[0][1], mx = (R[0][0] + R[1][0]) / 2 - x, mz = (R[0][1] + R[1][1]) / 2 - z;
  if (-dz * mx + dx * mz < 0) R = R.reverse();
  const y1 = y + h;
  for (let k = 0; k < 4; k++) E.wand(R[k], R[(k + 1) % 4], y, y1, o.og, o.eg ?? -1, o.farbe ?? 0xffffff, o.egFarbe ?? 0xffffff);
  const dach = o.dach || 'flach', df = o.dachFarbe ?? 0xffffff, dz2 = o.dachFeld ?? (dach === 'flach' ? Z.kies : Z.ziegel);
  if (dach === 'flach') { E.flach(R, y1 + 0.3, dz2, df, 12); return; }
  // Satteldach: First längs (v), über die Breite w. Giebel-Dreiecke tragen das Bild der Wand
  const fh = o.first ?? Math.min(w * 0.55, 9), ue = 0.6;
  const A = P(-a - ue, y1 - 0.4, -b - ue), B = P(a + ue, y1 - 0.4, -b - ue), C = P(a + ue, y1 - 0.4, b + ue), D = P(-a - ue, y1 - 0.4, b + ue);
  const walm = dach === 'walm' ? Math.min(b * 0.6, w * 0.5) : 0;
  const F1 = P(0, y1 + fh, -b - ue + walm), F2 = P(0, y1 + fh, b + ue - walm);
  const s = Math.hypot(a + ue, fh) / 6, t = (l + 2 * ue) / 6, zl = zelle(dz2);
  E.oben(A, D, F2, F1, [[0, s], [t, s], [t - walm / 6, 0], [walm / 6, 0]], zl, df);
  E.oben(C, B, F1, F2, [[0, s], [t, s], [t - walm / 6, 0], [walm / 6, 0]], zl, df);
  if (walm) { E.obenDrei(B, A, F1, [[0, s], [w / 6, s], [w / 12, 0]], zl, df); E.obenDrei(D, C, F2, [[0, s], [w / 6, s], [w / 12, 0]], zl, df); return; }
  // Giebel (senkrechte Dreiecke über den kurzen Wänden), nach außen gedreht
  const uv = [[0, fh / BILD_H], [w / BILD_B, fh / BILD_H], [w / BILD_B / 2, 0]];
  for (const [p1, p2, p3] of [[P(-a, y1, -b), P(a, y1, -b), P(0, y1 + fh - 0.3, -b)], [P(a, y1, b), P(-a, y1, b), P(0, y1 + fh - 0.3, b)]]) {
    const n = normale(p1, p2, p3), out = (p1[0] + p2[0]) / 2 - x, outz = (p1[2] + p2[2]) / 2 - z;
    if (n[0] * out + n[2] * outz < 0) E.dreieck(p2, p1, p3, [uv[1], uv[0], uv[2]], zelle(o.og), o.farbe ?? 0xffffff); else E.dreieck(p1, p2, p3, uv, zelle(o.og), o.farbe ?? 0xffffff);
  }
}
