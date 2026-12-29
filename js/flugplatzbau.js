// Flugsimulator – baut die Häuser, Flugzeuge, Autos und Kleinigkeiten eines Flugplatzes in 3D.
//
// Was wo steht, sagt js/flugplaetze.js (nur Zahlen). Hier wird daraus etwas zum Ansehen:
// - Wände und Dächer mit den gemalten Fassaden der Städte (js/fassaden.js): Wellblech-Hallen, Putz, Glas, Ziegel.
// - Alles Kleine (Turm-Geländer, Tankstelle, Autos, Segler, Hubschrauber, Bäume …) aus einfachen Formen mit Eckfarben
//   (Klasse Formen). Alle Formen eines Platzes werden zu EINER Form verschmolzen – ein Zeichenaufruf.
// - Schilder und Hallentore aus einem kleinen gemalten Bild je Platz (Klasse Schilder).
// - Häuser aus dem Schwester-Spiel Reitturnier (Stall, Hütte, Pavillon, Bank, Traktor, Geländewagen) über js/dorfmodelle.js.
//   Die werden erst gebaut, wenn das Bild geladen ist (modelleNachbauen).
// - Abgestellte Lerchen: die echte Lerche aus js/flugzeugbau.js in den fünf Lackierungen.
//
// Alles liegt in der Gruppe `fein`. Die zeigt welt.js nur, wenn man näher als ein paar Kilometer am Platz ist.
const THREE = window.THREE;
import { FassadenEimer, fassadenMaterial, haus, Z, EG_ART, zelle, BILD_B, BILD_H, normale } from './fassaden.js';
import { DORF, ModellEimer } from './dorfmodelle.js';
import { lercheGeparkt } from './flugzeugbau.js';
import { grundriss, zufall, anlage } from './flugplaetze.js';
import { TYPEN, verkehrGeparkt } from './verkehrbau.js';
import { BaumEimer, TOENE, baumMaterial } from './landschaft.js';
import { mitWolkenSchatten } from './himmel.js';

// ---------------------------------------------------------------- Formen mit Eckfarben
const EINHEIT = {};
function einheit(art) {
  if (!EINHEIT[art]) {
    const g = art === 'kiste' ? new THREE.BoxGeometry(1, 1, 1) : art === 'rolle' ? new THREE.CylinderGeometry(0.5, 0.5, 1, 12, 1) : art === 'rolle6' ? new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1)
      : art === 'kegel' ? new THREE.CylinderGeometry(0, 0.5, 1, 10, 1) : art === 'pyramide' ? new THREE.CylinderGeometry(0, 0.7071, 1, 4, 1) : new THREE.SphereGeometry(0.5, 10, 7);
    EINHEIT[art] = g.toNonIndexed();
  }
  return EINHEIT[art];
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E3 = new THREE.Euler(0, 0, 0, 'YXZ'), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), NM = new THREE.Matrix3(), FB = new THREE.Color();
export class Formen {
  constructor() { this.p = []; this.n = []; this.c = []; this.basis = null; }
  get leer() { return !this.p.length; }
  // Form (Einheitsgröße 1) mit Mitte (x, y, z), Größe (sx, sy, sz), Drehung um y (d), dann x (rx), dann z (rz)
  teil(art, x, y, z, sx, sy, sz, farbe, d = 0, rx = 0, rz = 0) {
    E3.set(rx, d, rz); Q.setFromEuler(E3); M.compose(V1.set(x, y, z), Q, V2.set(sx, sy, sz));
    if (this.basis) M.premultiply(this.basis);
    NM.getNormalMatrix(M); FB.set(farbe);
    const g = einheit(art), P = g.attributes.position.array, N = g.attributes.normal.array;
    for (let i = 0; i < P.length; i += 3) {
      V1.fromArray(P, i).applyMatrix4(M); this.p.push(V1.x, V1.y, V1.z);
      V1.fromArray(N, i).applyMatrix3(NM).normalize(); this.n.push(V1.x, V1.y, V1.z);
      this.c.push(FB.r, FB.g, FB.b);
    }
  }
  // Kiste, die mit der Unterseite auf y steht
  kiste(x, y, z, w, h, l, farbe, d = 0) { this.teil('kiste', x, y + h / 2, z, w, h, l, farbe, d); }
  // flaches Viereck auf dem Boden (für Parkplätze, Wege)
  boden(x, y, z, w, l, farbe, d = 0) {
    const c = Math.cos(d), s = Math.sin(d), P = [[-w / 2, -l / 2], [w / 2, -l / 2], [w / 2, l / 2], [-w / 2, l / 2]].map(([u, v]) => [x + u * c + v * s, y, z - u * s + v * c]);
    FB.set(farbe);
    for (const k of [0, 2, 1, 0, 3, 2]) { this.p.push(...P[k]); this.n.push(0, 1, 0); this.c.push(FB.r, FB.g, FB.b); }
  }
  // Mit einer Grund-Lage zeichnen: alles in f() steht dann gedreht und verschoben (für Flugzeuge und Autos)
  mit(x, y, z, d, rz, f, rx = 0) { const alt = this.basis; E3.set(rx, d, rz); Q.setFromEuler(E3); this.basis = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), Q.clone(), new THREE.Vector3(1, 1, 1)); if (alt) this.basis.premultiply(alt); f(); this.basis = alt; }
  form() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere(); return g;
  }
}
let STOFF = null, BODEN_STOFF = null;
export const formenStoff = () => STOFF || (STOFF = mitWolkenSchatten(new THREE.MeshLambertMaterial({ vertexColors: true }), 'formen'));
const bodenStoff = () => BODEN_STOFF || (BODEN_STOFF = mitWolkenSchatten(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }), 'formenboden'));

// ---------------------------------------------------------------- Schilder und Hallentore (ein gemaltes Bild je Platz)
class Schilder {
  constructor() {
    this.c = document.createElement('canvas'); this.c.width = 1024; this.c.height = 1024; this.k = this.c.getContext('2d');
    this.x = 0; this.y = 512; this.p = []; this.uv = []; this.col = []; this.malTor(); this.malH();
  }
  // Hallentor: Schiebetor aus vier Flügeln mit Fensterband, oben links im Bild (0…512, 0…256)
  malTor() {
    const k = this.k; k.fillStyle = '#e8ecef'; k.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 4; i++) {
      const x = i * 128; k.fillStyle = i % 2 ? '#dde2e6' : '#e9edf0'; k.fillRect(x + 3, 6, 122, 246);
      for (let s = x + 10; s < x + 124; s += 9) { k.fillStyle = 'rgba(0,0,0,0.07)'; k.fillRect(s, 6, 2, 246); }
      const g = k.createLinearGradient(0, 40, 0, 62); g.addColorStop(0, '#3a4c5c'); g.addColorStop(1, '#8aa1b4');
      for (let f = 0; f < 3; f++) { k.fillStyle = '#9aa3aa'; k.fillRect(x + 10 + f * 38, 36, 34, 30); k.fillStyle = g; k.fillRect(x + 13 + f * 38, 39, 28, 24); }
      k.fillStyle = 'rgba(0,0,0,0.35)'; k.fillRect(x, 0, 4, 256);
    }
    k.fillStyle = '#5d646a'; k.fillRect(0, 0, 512, 6); k.fillRect(0, 250, 512, 6);
    this.tor = [0 / 1024, 0 / 1024, 512 / 1024, 256 / 1024];
  }
  // Landeplatz für Hubschrauber: gelber Kreis, weißes H (512…768, 0…256)
  malH() {
    const k = this.k; k.fillStyle = '#4f5256'; k.fillRect(512, 0, 256, 256);
    k.strokeStyle = '#f2c230'; k.lineWidth = 12; k.beginPath(); k.arc(640, 128, 108, 0, 7); k.stroke();
    k.fillStyle = '#f4f4f0'; k.fillRect(590, 58, 26, 140); k.fillRect(664, 58, 26, 140); k.fillRect(590, 115, 100, 26);
    this.h = [512 / 1024, 0, 256 / 1024, 256 / 1024];
  }
  // ein Schild mit Schrift; gibt [u0, v0, du, dv, Seitenverhältnis] zurück
  text(t, grund = '#1f3e6b', schrift = '#ffffff') {
    const k = this.k; k.font = 'bold 44px sans-serif'; const b = Math.ceil(k.measureText(t).width) + 40, h = 64;
    if (this.x + b > 1024) { this.x = 0; this.y += h + 4; }
    if (this.y + h > 1024) return null;
    k.fillStyle = grund; k.fillRect(this.x, this.y, b, h); k.fillStyle = schrift; k.textBaseline = 'middle'; k.textAlign = 'center'; k.fillText(t, this.x + b / 2, this.y + h / 2 + 2);
    const r = [this.x / 1024, this.y / 1024, b / 1024, h / 1024, b / h]; this.x += b + 4; return r;
  }
  // senkrechte Tafel: Mitte (x, y, z), schaut nach (sin d, cos d)
  tafel(r, x, y, z, b, h, d, farbe = 0xffffff) {
    const cx = Math.cos(d), sx = -Math.sin(d), P = [[-b / 2, -h / 2], [b / 2, -h / 2], [b / 2, h / 2], [-b / 2, h / 2]].map(([u, v]) => [x + u * cx, y + v, z + u * sx]);
    const U = [[r[0], r[1] + r[3]], [r[0] + r[2], r[1] + r[3]], [r[0] + r[2], r[1]], [r[0], r[1]]];
    this.vier(P, U, farbe);
  }
  liegend(r, x, y, z, b, d = 0) {
    const c = Math.cos(d), s = Math.sin(d), P = [[-b / 2, b / 2], [b / 2, b / 2], [b / 2, -b / 2], [-b / 2, -b / 2]].map(([u, v]) => [x + u * c + v * s, y, z - u * s + v * c]);
    this.vier(P, [[r[0], r[1] + r[3]], [r[0] + r[2], r[1] + r[3]], [r[0] + r[2], r[1]], [r[0], r[1]]], 0xffffff, true);
  }
  vier(P, U, farbe, hoch) {
    const n = normale(P[0], P[1], P[2]); FB.set(farbe);
    let K = [0, 1, 2, 0, 2, 3]; if (hoch && n[1] < 0) K = [0, 2, 1, 0, 3, 2];
    for (const k of K) { this.p.push(...P[k]); this.uv.push(...U[k]); this.col.push(FB.r, FB.g, FB.b); }
  }
  mesh() {
    if (!this.p.length) return null;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals(); g.computeBoundingSphere();
    const t = new THREE.CanvasTexture(this.c); t.flipY = false; t.anisotropy = 4;
    return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  }
}

// ---------------------------------------------------------------- Häuser
// Haus mit dem Giebel nach vorn (+x): w = Breite entlang z, l = Tiefe entlang x
const giebelVorn = (E, x, y, z, w, l, h, o) => haus(E, x, y, z, w, l, h, Math.PI / 2, o);
// Dreieck mit der Bild-Stelle der Wand, nach außen (Richtung aus) gedreht
function wandDreieck(E, a, b, c, aus, og, farbe) {
  const n = normale(a, b, c), uvs = [[a[2] / BILD_B, -a[1] / BILD_H], [b[2] / BILD_B, -b[1] / BILD_H], [c[2] / BILD_B, -c[1] / BILD_H]];
  if (n[0] * aus < 0) E.dreieck(c, b, a, [uvs[2], uvs[1], uvs[0]], zelle(og), farbe); else E.dreieck(a, b, c, uvs, zelle(og), farbe);
}
// Halle: Wände aus Wellblech, Dach rund (bogen), Sattel oder flach, vorn ein großes Schiebetor
function halle(E, F, T, o) {
  const { x, z, w, l, h } = o, og = o.glas ? Z.glas : o.og === 'backstein' ? Z.backstein : Z.halle, farbe = o.farbe ?? 0xdfe3e6;
  const vorn = x + w / 2;
  if (o.dach === 'bogen') {
    haus(E, x, 0, z, w, l, h, 0, { og, farbe, dach: 'flach', dachFarbe: 0x777777 });
    const hoch = l * 0.22, N = 14, dz = Z.glas, rf = o.glas ? 0xbfd8e8 : 0xb9c0c6, rzl = zelle(o.glas ? dz : Z.halle);
    const pkt = k => { const t = k / N; return [z - l / 2 - 0.4 + (l + 0.8) * t, h + hoch * Math.sin(Math.PI * t)]; };
    for (let k = 0; k < N; k++) {
      const [z0, y0] = pkt(k), [z1, y1] = pkt(k + 1), xa = x - w / 2 - 0.6, xb = x + w / 2 + 0.6;
      E.oben([xa, y0, z0], [xb, y0, z0], [xb, y1, z1], [xa, y1, z1], [[0, z0 / 6], [w / 6, z0 / 6], [w / 6, z1 / 6], [0, z1 / 6]], rzl, rf);
      for (const [xx, aus] of [[x + w / 2, 1], [x - w / 2, -1]]) wandDreieck(E, [xx, h, z], [xx, Math.max(h, y0 - 0.2), z0], [xx, Math.max(h, y1 - 0.2), z1], aus, og, farbe);
    }
    if (o.schild) { const r = T.text(o.schild); if (r) { const b = Math.min(l * 0.5, r[4] * 2.2); T.tafel(r, vorn + 0.12, h + hoch * 0.45, z, b, b / r[4], Math.PI / 2); } }
  } else if (o.dach === 'flach') {
    haus(E, x, 0, z, w, l, h + 1.5, 0, { og, farbe, dach: 'flach' });
    if (o.schild) { const r = T.text(o.schild); if (r) T.tafel(r, vorn + 0.12, h + 0.75, z, r[4] * 1.3, 1.3, Math.PI / 2); }
  } else {
    // lange, schmale Hallen (Segelflieger) haben den First längs und die Tore an der langen Seite, sonst zeigt der Giebel nach vorn
    if (l > w * 1.6) haus(E, x, 0, z, w, l, h, 0, { og, farbe, dach: 'sattel', dachFarbe: o.dachFarbe ?? 0x8d3b2f, first: w * 0.24 });
    else giebelVorn(E, x, 0, z, l, w, h, { og, farbe, dach: 'sattel', dachFarbe: o.dachFarbe ?? 0x8d3b2f, first: l * 0.28 });
    if (o.schild) { const r = T.text(o.schild); if (r) { const b = Math.min(l * 0.4, r[4] * 1.6); T.tafel(r, vorn + 0.12, l > w * 1.6 ? h - 0.9 : h + l * 0.09, z, b, b / r[4], Math.PI / 2); } }
  }
  if (o.glas) return;
  // Schiebetor vorn, darüber eine Laufschiene; neben dem Tor eine kleine Tür und eine Lampe
  const tb = l * 0.86, th = Math.min(h - 0.6, h * 0.86);
  T.tafel(T.tor, vorn + 0.07, th / 2, z, tb, th, Math.PI / 2, o.tor ?? 0xdfe3e6);
  F.kiste(vorn + 0.2, th, z, 0.35, 0.3, tb + 1, 0x60676d);
  F.kiste(vorn + 0.1, th + 0.5, z - tb / 2 - 0.2, 0.3, 0.25, 0.4, 0x2b2f33);
  F.kiste(x + w / 2 - 0.5, 0, z + tb / 2 + 0.3, 1.4, 0.12, 0.25, 0x9aa0a6);
}
// Turm: Schaft, Glaskanzel, Dachkante, Geländer, Antenne mit rotem Licht
function turm(E, F, o) {
  const { x, z, h } = o, k = o.schlank ? 11 : o.gross ? 8 : o.klein ? 4.5 : 6.2, s = o.gross ? 6 : o.klein ? 3.5 : 4.6, unten = h - (o.schlank ? 5 : o.gross ? 4 : 3);
  if (o.gross) haus(E, x - 6, 0, z, 12, 14, 7, 0, { og: Z.modern, farbe: 0xeeeeea, eg: EG_ART.glas, dach: 'flach' });
  if (o.schlank) {
    // hoher Turm eines Verkehrsflughafens: runder Betonschaft, oben ein Kelch, darauf die Kanzel und ein Technik-Geschoss
    F.teil('rolle', x, (unten - 5) / 2, z, 5.6, unten - 5, 5.6, 0xe4e3dc); F.teil('kegel', x, unten - 3.4, z, 12.5, 6, 12.5, 0xd9d8d1, 0, Math.PI);
    for (let y = 12; y < unten - 8; y += 9) F.teil('rolle', x, y, z, 5.75, 0.5, 5.75, 0x9aa5ae);
    F.teil('rolle', x, h + 1.6, z, 6, 2.6, 6, 0xdcdcd6); F.teil('kugel', x + 1.5, h + 4.3, z, 2.6, 2.6, 2.6, 0xf4f4f0);
  } else haus(E, x, 0, z, s, s, unten, 0, { og: o.gross ? Z.modern : Z.putz, farbe: 0xecebe5, dach: 'flach' });
  F.kiste(x, unten - 0.35, z, k + 0.6, 0.35, k + 0.6, 0xd9d9d4);                                     // Boden der Kanzel
  haus(E, x, unten, z, k, k, h - unten, 0, { og: Z.glas, farbe: 0xa9c4d6, dach: 'flach', dachFeld: Z.kies });
  F.kiste(x, h, z, k + 1.4, 0.45, k + 1.4, 0x40464d);                                                // Dach mit Überstand
  for (const [dx, dz, b, l] of [[k / 2 + 0.25, 0, 0.08, k + 0.6], [-k / 2 - 0.25, 0, 0.08, k + 0.6], [0, k / 2 + 0.25, k + 0.6, 0.08], [0, -k / 2 - 0.25, k + 0.6, 0.08]]) F.kiste(x + dx, unten + 0.9, z + dz, b, 0.08, l, 0x9aa0a6);
  F.teil('rolle', x - 1, h + 2.2, z + 1, 0.12, 3.6, 0.12, 0xb8bcc0); F.teil('kugel', x - 1, h + 4.1, z + 1, 0.4, 0.4, 0.4, 0xff2a1a);
  F.teil('rolle', x + 1.2, h + 0.9, z - 1, 0.9, 0.2, 0.9, 0xe4e4e0);                                   // Radar-Schüssel (klein)
  if (!o.klein) { F.kiste(x + s / 2 + 0.6, 0, z, 1.2, 2.3, 1.1, 0x56606a); }                            // Eingang
}
// Vereinsheim oder Flugschule: zwei Stockwerke, Satteldach oder flach, Schild, auf Wunsch eine Terrasse mit Tischen und Schirmen
function heim(E, F, T, o, r) {
  const { x, z, w, l } = o, vorn = x + w / 2;
  haus(E, x, 0, z, w, l, 6.7, 0, { og: Z.putz, eg: o.eg === 'glas' ? EG_ART.glas : EG_ART.wohn, farbe: o.farbe, dach: o.dach || 'sattel', dachFarbe: o.dachFarbe, first: w * 0.42, dachFeld: o.dach === 'flach' ? Z.kies : Z.ziegel });
  if (o.schild) { const t = T.text(o.schild, o.dach === 'flach' ? '#2a5f9e' : '#6b2b1f'); if (t) T.tafel(t, vorn + 0.1, 4.35, z, t[4] * 0.9, 0.9, Math.PI / 2); }
  F.kiste(vorn + 0.9, 3.4, z, 1.8, 0.18, l * 0.6, 0x7a7f84);                                         // Vordach
  if (!o.terrasse) return;
  F.boden(vorn + 5, 0.08, z, 9, l * 0.9, 0x9a7a58);                                                  // Holzboden
  F.kiste(vorn + 9.4, 0, z, 0.08, 0.9, l * 0.9, 0x6b4a32);                                           // Geländer
  for (let i = 0; i < 4; i++) {
    const tz = z - l * 0.33 + i * l * 0.22, tx = vorn + 3 + (i % 2) * 3.4;
    F.teil('rolle', tx, 0.73, tz, 1.1, 0.06, 1.1, 0xf2f2ee); F.teil('rolle', tx, 0.37, tz, 0.1, 0.72, 0.1, 0x555555);
    F.teil('rolle', tx, 1.4, tz, 0.06, 2.6, 0.06, 0xdddddd); F.teil('kegel', tx, 2.75, tz, 3, 0.7, 3, [0xd8352a, 0xf2f2ee, 0x2a6a3a][i % 3]);
    for (const s of [-1, 1]) F.kiste(tx + s * 0.9, 0, tz, 0.45, 0.45, 0.45, 0x4a4a4a);
  }
}
function terminal(E, F, T, o) {
  const { x, z, w, l, h } = o, vorn = x + w / 2;
  haus(E, x, 0, z, w, l, h, 0, { og: Z.glas, eg: EG_ART.glas, farbe: 0xb8cfdd, dach: 'flach' });
  haus(E, x - 3, 0, z - l / 2 - 9, w - 6, 18, h - 2.5, 0, { og: Z.modern, eg: EG_ART.laden, farbe: 0xf2f2ee, dach: 'flach' });
  F.kiste(vorn + 3, h - 3.4, z, 6, 0.35, l * 0.7, 0xe4e6e8);                                       // großes Vordach zum Vorfeld
  for (let i = 0; i < 6; i++) F.teil('rolle', vorn + 5.6, (h - 3.4) / 2, z - l * 0.32 + i * l * 0.128, 0.25, h - 3.4, 0.25, 0xb0b4b8);
  const r = T.text(o.schild, '#ffffff', '#1f3e6b'); if (r) T.tafel(r, vorn + 0.15, h + 0.9, z, r[4] * 1.6, 1.6, Math.PI / 2);
  const hinten = x - w / 2, rb = T.text(o.schild, '#ffffff', '#1f3e6b'); if (rb) T.tafel(rb, hinten - 0.15, h + 0.9, z, rb[4] * 1.6, 1.6, -Math.PI / 2);
  F.kiste(x, h + 0.75, z, w - 6, 1.5, 0.3, 0xdfe3e6);
}
// Alte Flugwerft: langes ockergelbes Haus mit rotem Walmdach und Uhrturm in der Mitte
function werft(E, F, T, o) {
  const { x, z, w, l } = o, gelb = 0xe6bf78, rot = 0x9c3c2b;
  haus(E, x, 0, z, w, l, 8, 0, { og: Z.putz, eg: EG_ART.tor, farbe: gelb, egFarbe: 0xe9d7b0, dach: 'walm', dachFarbe: rot, first: 5 });
  for (const s of [-1, 1]) haus(E, x + 1, 0, z + s * (l / 2 + 7), w + 2, 14, 9.5, 0, { og: Z.putz, farbe: gelb, dach: 'walm', dachFarbe: rot, first: 5 });
  haus(E, x + w / 2 - 1, 0, z, 7, 7, 17, 0, { og: Z.putz, farbe: gelb, dach: 'walm', dachFarbe: 0x5a7a6e, dachFeld: Z.kupfer, first: 4.5 });
  // Uhr am Turm (weißes Zifferblatt, zwei Zeiger)
  const ux = x + w / 2 + 2.55; F.teil('rolle', ux, 14.4, z, 2.6, 0.12, 2.6, 0xf6f4ee, 0, 0, Math.PI / 2); F.kiste(ux + 0.08, 14.4, z, 0.04, 1.0, 0.1, 0x222222); F.teil('kiste', ux + 0.08, 14.4, z + 0.3, 0.04, 0.1, 0.7, 0x222222);
  F.teil('rolle', x + w / 2 - 1, 23, z, 0.1, 3, 0.1, 0x777777);
  const r = T.text('FLUGWERFT', '#7a2f22'); if (r) T.tafel(r, x + w / 2 + 2.6, 10.3, z, r[4] * 0.9, 0.9, Math.PI / 2);
}
function feuerwehr(E, F, T, o) {
  const { x, z, w, l } = o, vorn = x + w / 2;
  haus(E, x, 0, z, w, l, 8, 0, { og: Z.putz, farbe: 0xeeeae2, dach: 'flach' });
  for (let i = 0; i < 3; i++) T.tafel(T.tor, vorn + 0.07, 2.4, z - l / 3 + i * l / 3, l / 3.6, 4.8, Math.PI / 2, 0xd8392c);
  const r = T.text('FEUERWEHR', '#c8261d'); if (r) T.tafel(r, vorn + 0.1, 6.4, z, r[4] * 1.1, 1.1, Math.PI / 2);
}
// Reihe kleiner Hallen mit je einem Tor
function reihe(E, F, T, o) {
  const { x, z, w, l, tore } = o, vorn = x + w / 2;
  haus(E, x, 0, z, w, l, 4.6, 0, { og: Z.halle, farbe: 0xd6dbdf, dach: 'flach' });
  F.kiste(x + 1, 4.6, z, w + 2.5, 0.3, l + 0.6, 0x7b858d);
  for (let i = 0; i < tore; i++) T.tafel(T.tor, vorn + 0.07, 1.9, z - l / 2 + (i + 0.5) * l / tore, l / tore - 1.2, 3.8, Math.PI / 2, [0xe7ebee, 0x7d93a8, 0xe7ebee, 0x9aa6b0][i % 4]);
}
// Tankstelle für Flugzeuge: Dach auf vier Stützen, zwei Zapfsäulen, liegender Tank, Schild
function tanke(F, T, o) {
  const { x, z } = o;
  for (const [dx, dz] of [[-3, -3.5], [3, -3.5], [-3, 3.5], [3, 3.5]]) F.teil('rolle', x + dx, 2.1, z + dz, 0.25, 4.2, 0.25, 0xd8d8d4);
  F.kiste(x, 4.2, z, 8, 0.45, 9, 0xf2f2ee); F.kiste(x, 4.25, z, 8.1, 0.25, 9.1, 0xc8261d);
  for (const dz of [-1.6, 1.6]) { F.kiste(x, 0, z + dz, 0.6, 1.7, 0.9, 0xf2f2ee); F.kiste(x + 0.31, 0.9, z + dz, 0.02, 0.5, 0.6, 0x203040); F.kiste(x, 1.7, z + dz, 0.62, 0.2, 0.92, 0xc8261d); }
  F.kiste(x, 0, z, 1.6, 0.22, 7, 0xb0b4b8);
  F.teil('rolle', x - 9, 1.45, z, 2.2, 7, 2.2, 0xeeeeea, 0, Math.PI / 2); for (const dz of [-2.5, 2.5]) F.kiste(x - 9, 0, z + dz, 2.2, 0.5, 0.5, 0x8a8e92);
  F.teil('rolle', x - 9, 2.75, z + 1.5, 0.5, 0.3, 0.5, 0x777777);
  const r = T.text('AVGAS 100LL', '#c8261d'); if (r) { T.tafel(r, x + 4.07, 4.2, z, 5, 5 / r[4], Math.PI / 2); T.tafel(r, x - 4.07, 4.2, z, 5, 5 / r[4], -Math.PI / 2); }
}

// ---------------------------------------------------------------- Fahrzeuge
const AUTOFARBEN = [0x2a2f36, 0xe8e8e8, 0x9aa1a8, 0x2c4f8a, 0x8a2020, 0x4a4e52, 0x1d3b2a, 0xd9d2c0, 0x5d6d7e, 0xb33a2a];
function auto(F, x, z, d, farbe) {
  F.mit(x, 0, z, d, 0, () => {
    F.kiste(0, 0.35, 0, 1.75, 0.65, 4.3, farbe); F.kiste(0, 1.0, -0.25, 1.6, 0.5, 2.3, 0x2b3540); F.kiste(0, 1.48, -0.25, 1.55, 0.06, 2.1, farbe);
    for (const [a, b] of [[0.8, 1.35], [-0.8, 1.35], [0.8, -1.35], [-0.8, -1.35]]) F.teil('rolle6', a, 0.33, b, 0.66, 0.22, 0.66, 0x1a1a1a, 0, 0, Math.PI / 2);
    F.kiste(0, 0.55, 2.16, 1.4, 0.15, 0.04, 0xf4f0d8);
  });
}
function feuerauto(F, x, z, d) {
  F.mit(x, 0, z, d, 0, () => {
    F.kiste(0, 0.6, -1, 2.5, 2.7, 6.5, 0xd8261d); F.kiste(0, 0.6, 3.1, 2.5, 2.2, 1.9, 0xd8261d); F.kiste(0, 1.8, 4.06, 2.2, 0.8, 0.04, 0x26323c);
    F.kiste(0, 2.8, 3.2, 1.6, 0.18, 0.4, 0x2c6fd8); F.kiste(0, 0.9, -1, 2.52, 0.18, 6.4, 0xf2f2ee);
    F.teil('rolle', 0, 3.6, -0.5, 0.5, 0.5, 2.6, 0xb8bcc0, 0, Math.PI / 2);
    for (const b of [2.9, -1.2, -3]) for (const a of [1.1, -1.1]) F.teil('rolle6', a, 0.5, b, 1, 0.4, 1, 0x1a1a1a, 0, 0, Math.PI / 2);
  });
}
// Seilwinde für Segelflugzeuge: Lastwagen mit zwei Trommeln, davor ein Schutzgitter
function winde(F, x, z, d) {
  F.mit(x, 0, z, d, 0, () => {
    F.kiste(0, 0.6, 0, 2.4, 0.5, 6.5, 0x3c4a3c); F.kiste(0, 1.1, 2.4, 2.3, 1.9, 1.8, 0xe0b42a); F.kiste(0, 1.9, 3.31, 2.0, 0.7, 0.03, 0x26323c);
    for (const a of [-0.6, 0.6]) F.teil('rolle', a, 2.0, -1.2, 1.3, 1.0, 1.3, 0xb5b8bb, 0, 0, Math.PI / 2);
    F.kiste(0, 1.1, -1.2, 2.4, 1.6, 2.4, 0x6e7378); F.kiste(0, 1.1, -2.45, 2.2, 2.2, 0.06, 0x2f3438);
    for (const b of [2.4, -2.2]) for (const a of [1.1, -1.1]) F.teil('rolle6', a, 0.48, b, 0.96, 0.4, 0.96, 0x1a1a1a, 0, 0, Math.PI / 2);
  });
}
function anhaenger(F, x, z, d, farbe) {
  F.mit(x, 0, z, d, 0, () => {
    F.kiste(0, 0.55, 0, 1.7, 1.45, 8.2, farbe); F.teil('rolle', 0, 2.0, 0, 1.7, 8.2, 0.6, farbe, 0, Math.PI / 2);
    F.kiste(0, 0.3, 4.6, 0.12, 0.12, 1.4, 0x555555); for (const a of [0.9, -0.9]) F.teil('rolle6', a, 0.32, -0.6, 0.64, 0.2, 0.64, 0x1a1a1a, 0, 0, Math.PI / 2);
  });
}
function zelt(F, x, z, d, farbe) { F.teil('pyramide', x, 0.75, z, 2.6, 1.5, 2.6, farbe, d + Math.PI / 4); }
function wohnwagen(F, x, z, d, farbe) {
  F.mit(x, 0, z, d, 0, () => { F.kiste(0, 0.4, 0, 2.2, 2.1, 5, 0xf2f2ee); F.kiste(0, 1.0, 0, 2.22, 0.25, 5.02, farbe); F.kiste(1.11, 1.5, 0.8, 0.02, 0.6, 1.2, 0x2b3540); F.teil('rolle6', 0, 0.35, 0, 0.6, 2.3, 0.6, 0x1a1a1a, 0, 0, Math.PI / 2); });
}

// ---------------------------------------------------------------- Flugzeuge aus Formen (Lage: x = linke Fläche, y = oben, z = vorn)
// Segelflugzeug: schlanker Rumpf, lange Fläche, T-Leitwerk. Am Boden liegt eine Flächenspitze im Gras (kipp).
function segler(F, x, z, d, farbe, kipp = 1) {
  F.mit(x, 0, z, d, kipp * 0.115, () => {
    F.teil('kugel', 0, 0.62, 1.7, 0.72, 0.82, 2.6, farbe); F.teil('kugel', 0, 0.98, 1.85, 0.56, 0.5, 1.6, 0x34495c);
    F.teil('kegel', 0, 0.72, -1.6, 0.42, 4.6, 0.5, farbe, 0, -Math.PI / 2);
    F.kiste(0, 0.9, 0.95, 15, 0.1, 0.85, farbe); for (const s of [-1, 1]) F.kiste(s * 7.25, 0.9, 0.85, 0.5, 0.11, 0.55, 0xd8352a);
    F.kiste(0, 0.85, -3.45, 0.08, 1.35, 0.8, farbe); F.kiste(0, 2.2, -3.6, 2.7, 0.06, 0.55, farbe);
    F.teil('rolle6', 0, 0.2, 1.1, 0.38, 0.12, 0.38, 0x1a1a1a, 0, 0, Math.PI / 2);
  });
}
// Schleppflugzeug: Tiefdecker mit Spornrad, Nase hoch
function schlepper(F, x, z, d, farbe) {
  F.mit(x, 0, z, d, 0, () => F.mit(0, 0, 0, 0, 0, () => {
    F.teil('kugel', 0, 1.15, 0.3, 1.05, 1.15, 6.2, farbe); F.teil('rolle', 0, 1.25, 2.9, 0.95, 0.7, 0.95, 0xf2f2ee, 0, Math.PI / 2);
    F.teil('kugel', 0, 1.7, 0.6, 0.85, 0.65, 1.7, 0x34495c);
    F.kiste(0, 0.75, 0.6, 10.2, 0.16, 1.5, farbe); for (const s of [-1, 1]) F.kiste(s * 4.9, 0.76, 0.6, 0.5, 0.17, 1.52, 0xf2f2ee);
    F.kiste(0, 1.6, -2.75, 0.08, 1.2, 0.9, farbe); F.kiste(0, 1.15, -2.85, 3.2, 0.07, 0.75, farbe);
    F.kiste(0, 1.25, 3.33, 2.0, 0.16, 0.06, 0x333333, 0); F.teil('kegel', 0, 1.25, 3.45, 0.3, 0.3, 0.3, 0xf2f2ee, 0, Math.PI / 2);
    for (const s of [-1, 1]) { F.kiste(s * 1.1, 0.2, 1.6, 0.1, 0.8, 0.12, 0x444444); F.teil('rolle6', s * 1.1, 0.28, 1.6, 0.56, 0.16, 0.56, 0x1a1a1a, 0, 0, Math.PI / 2); }
    F.teil('rolle6', 0, 0.45, -2.8, 0.2, 0.08, 0.2, 0x1a1a1a, 0, 0, Math.PI / 2);
  }, -0.17));
}
// kleines Geschäftsreise-Flugzeug: Rumpf, gepfeilte Fläche, T-Leitwerk, zwei Triebwerke hinten
function jet(F, x, z, d, farbe, streifen = 0x1f3e6b) {
  F.mit(x, 0, z, d, 0, () => {
    F.teil('rolle', 0, 1.9, 0, 1.75, 10, 1.85, farbe, 0, Math.PI / 2); F.teil('kugel', 0, 1.9, 5, 1.75, 1.85, 3.4, farbe); F.teil('kegel', 0, 2.05, -6.3, 1.4, 3.2, 1.5, farbe, 0, -Math.PI / 2);
    F.teil('kugel', 0, 2.35, 5.3, 1.3, 0.7, 1.5, 0x26323c); F.kiste(0, 1.75, 0, 1.78, 0.18, 10, streifen);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) F.kiste(s * 0.88, 2.25, 2.6 - i * 0.95, 0.04, 0.32, 0.4, 0x26323c);
    for (const s of [-1, 1]) { F.mit(s * 3.4, 1.15, -0.1, s * 0.42, s * 0.05, () => F.kiste(0, 0, 0, 5.8, 0.18, 1.9, farbe)); F.kiste(s * 6.4, 1.6, -1.15, 0.12, 1.0, 0.8, farbe); }
    for (const s of [-1, 1]) { F.teil('rolle', s * 1.45, 2.4, -4.1, 0.95, 2.6, 0.95, 0xd4d7da, 0, Math.PI / 2); F.kiste(s * 1.0, 2.4, -4.0, 0.6, 0.2, 1.2, 0xbfc3c7); }
    F.kiste(0, 3.2, -6.4, 0.18, 2.4, 1.6, farbe, 0); F.kiste(0, 4.4, -7, 4.2, 0.14, 1.0, farbe);
    for (const [a, b] of [[0, 4.2], [1.3, -0.6], [-1.3, -0.6]]) { F.kiste(a, 0, b, 0.12, 1.2, 0.12, 0x888888); F.teil('rolle6', a, 0.32, b, 0.64, 0.24, 0.64, 0x1a1a1a, 0, 0, Math.PI / 2); }
  });
}
// Hubschrauber: Kanzel, Heckausleger, Rotor, Kufen
function heli(F, x, z, d, farbe) {
  F.mit(x, 0, z, d, 0, () => {
    F.teil('kugel', 0, 1.55, 0.6, 1.8, 1.9, 3.8, farbe); F.teil('kugel', 0, 1.75, 1.7, 1.6, 1.4, 1.6, 0x26323c);
    F.teil('kegel', 0, 1.9, -3.2, 0.5, 5.2, 0.7, farbe, 0, -Math.PI / 2); F.kiste(0, 2.4, -5.6, 0.12, 1.4, 0.9, farbe); F.kiste(0, 1.9, -5.0, 1.6, 0.08, 0.5, farbe);
    F.teil('rolle', 0, 2.75, 0.2, 0.25, 0.6, 0.25, 0x555555); F.kiste(0, 3.05, 0.2, 0.18, 0.05, 10.4, 0x2a2a2a, 0.6); F.kiste(0, 3.05, 0.2, 0.18, 0.05, 10.4, 0x2a2a2a, 0.6 + Math.PI / 2);
    for (const s of [-1, 1]) { F.kiste(s * 1.1, 0.06, 0.4, 0.1, 0.1, 3.8, 0x444444); for (const b of [-0.5, 1.4]) F.kiste(s * 0.9, 0.1, b, 0.06, 0.7, 0.08, 0x444444, 0); }
    F.kiste(0, 1.0, 0.6, 1.82, 0.25, 3.0, 0xf2f2ee);
  });
}
// Doppeldecker wie im Museum: zwei Flächen mit Streben, Sternmotor, Spornrad
function doppel(F, x, z, d, farbe) {
  F.mit(x, 0, z, d, 0, () => F.mit(0, 0, 0, 0, 0, () => {
    F.teil('kugel', 0, 1.25, 0.2, 0.95, 1.05, 6, farbe); F.teil('rolle', 0, 1.3, 2.75, 1.0, 0.5, 1.0, 0x5a5e62, 0, Math.PI / 2);
    F.kiste(0, 0.85, 0.9, 8.6, 0.1, 1.35, farbe); F.kiste(0, 2.45, 1.2, 8.8, 0.1, 1.35, farbe);
    for (const s of [-1, 1]) for (const b of [0.5, 1.5]) F.kiste(s * 3.6, 1.65, b, 0.06, 1.55, 0.06, 0x4a3a2a);
    for (const s of [-1, 1]) F.kiste(s * 0.6, 1.95, 1.3, 0.06, 0.9, 0.06, 0x4a3a2a);
    F.kiste(0, 1.5, -2.6, 0.08, 1.0, 0.8, farbe); F.kiste(0, 1.2, -2.7, 2.6, 0.07, 0.7, farbe); F.kiste(0, 1.62, 0.2, 0.7, 0.12, 0.8, 0x2a2a2a);
    F.kiste(0, 1.3, 3.03, 2.2, 0.15, 0.05, 0x6b4a2a);
    for (const s of [-1, 1]) { F.kiste(s * 0.8, 0.3, 1.3, 0.08, 0.7, 0.08, 0x444444); F.teil('rolle6', s * 0.9, 0.36, 1.3, 0.72, 0.14, 0.72, 0x1a1a1a, 0, 0, Math.PI / 2); }
  }, -0.2));
}
// Bäume: dieselben gemalten Bäume wie in der Landschaft (js/baumbild.js). Alle eines Platzes kommen in einen Eimer.
let BAEUME = null;
function baum(F, x, z, h, tanne, r) { BAEUME.baum(tanne ? 'fichte' : r() < 0.2 ? 'birke' : 'laub', x, -0.3, z, h * 1.15, TOENE[Math.floor(r() * 5)], r() * 6.28); }

// ---------------------------------------------------------------- Verkehrsflughäfen
const GELB = 0xe8c63a, ALU = 0xdfe3e6, BLECH = 0xc9ced3, DUNKEL = 0x34495c;
// Abfertigung: lange Glashalle, zum Vorfeld (seite) hin ein Gang mit Fenstern, Dach je Flughafen anders
function abfertigung(E, F, G, T, o) {
  const { x, z, w, l, h, seite: s } = o, vorn = x + s * w / 2;
  if (o.dach === 'sattel') haus(E, x, 0, z, w, l, h * 0.7, 0, { og: Z.glas, eg: EG_ART.glas, farbe: 0xc9d8de, dach: 'sattel', dachFarbe: 0x6a6f75, dachFeld: Z.schiefer, first: w * 0.2 });
  else haus(E, x, 0, z, w, l, h, 0, { og: Z.glas, eg: EG_ART.glas, farbe: 0xb8cfdd, dach: 'flach' });
  // niedriger Gang zum Vorfeld, an dem die Fluggastbrücken hängen
  haus(E, vorn - s * 1, 0, z, 7, l + 20, 8.5, 0, { og: Z.glasBraun, eg: EG_ART.tor, farbe: 0xcfd6da, dach: 'flach' });
  F.kiste(vorn - s * 1, 8.5, z, 8.4, 0.4, l + 21, 0xe9ebed);
  if (o.dach === 'flach') {
    F.kiste(x, h, z, w + 9, 0.9, l + 8, 0xeceeef);                                                    // weit überstehendes Dach
    for (let zz = z - l / 2 + 14; zz < z + l / 2 - 8; zz += 28) { F.kiste(x, h + 0.9, zz, w * 0.6, 1.2, 9, 0x9fc0d2); F.kiste(x - s * w * 0.36, h + 0.9, zz + 12, 6, 2.2, 6, 0xb5babf); }
    for (let zz = z - l / 2; zz <= z + l / 2 + 1; zz += l / Math.max(2, Math.round(l / 36))) F.teil('rolle', vorn + s * 3.4, h / 2, zz, 0.9, h, 0.9, 0xf2f2ee);
  } else if (o.dach === 'bogen') {
    const n = Math.max(2, Math.round(l / 52)), feld = l / n;                                          // runde Dachschalen quer, eine neben der anderen
    for (let i = 0; i < n; i++) F.teil('rolle', x, h - 0.5, z - l / 2 + (i + 0.5) * feld, 13, w + 8, feld - 2.5, i % 2 ? 0xdfe4e8 : 0xeceff1, 0, 0, Math.PI / 2);
  } else if (o.dach === 'schraeg') {
    F.teil('kiste', x, h + 3.6, z, w + 14, 0.9, l + 8, 0xeceeef, 0, 0, s * 0.1);                       // schräges Dach, zum Vorfeld hin hoch
    for (let zz = z - l / 2 + 6; zz <= z + l / 2 - 4; zz += 26) {                                    // Stützen wie Bäume: Stamm und vier Äste
      const bx = vorn + s * 2.5; F.teil('rolle', bx, (h - 4) / 2, zz, 1.0, h - 4, 1.0, 0xf2f2ee);
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) F.teil('rolle6', bx + a * 2.2, h + 0.5, zz + b * 2.2, 0.4, 10, 0.4, 0xf2f2ee, 0, b * 0.42, -a * 0.42);
    }
  } else F.kiste(vorn + s * 3, h * 0.7 - 0.4, z, 7, 0.4, l, 0x8a6a4a);                                  // Innsbruck: Holz-Vordach
  // Name des Flughafens: groß auf dem Dach zum Vorfeld und zur Vorfahrt
  const r = T.text(o.schild, '#ffffff', '#1f3e6b'), hoch = o.dach === 'sattel' ? h * 0.7 - 2.4 : o.dach === 'flach' ? h + 3.1 : h - 3.2, tief = o.dach === 'flach' ? w / 2 - 2 : w / 2 + 0.25;
  if (r) for (const v of [1, -1]) T.tafel(r, x + v * s * tief, hoch, z, r[4] * 3.6, 3.6, v * s * Math.PI / 2);
  // Fahrstraße am Haus entlang für Gepäckwagen und Busse
  G.boden(vorn + s * 8.5, 0.06, z, 7.5, l + 50, 0x43464a); for (const a of [4.9, 12.1]) G.boden(vorn + s * a, 0.07, z, 0.25, l + 50, 0xe9e9e4);
}
// Lage eines Flugzeugs: alles in f() steht in seinem Maß (x = links, z = vorn)
const amFlugzeug = (F, o, f) => F.mit(o.x, 0, o.z, o.d, 0, f);
export function schleppFahrzeug(F, z) {
  F.kiste(0, 0.25, z, 2.6, 0.95, 5.2, 0xf2f2ee); F.kiste(0, 1.2, z + 1.2, 1.9, 0.9, 1.5, 0x2b3540); F.kiste(0, 0.3, z - 3.6, 0.16, 0.16, 2.2, 0x777777);
  for (const a of [1.25, -1.25]) for (const b of [1.6, -1.6]) F.teil('rolle6', a, 0.45, z + b, 0.9, 0.35, 0.9, 0x1a1a1a, 0, 0, Math.PI / 2);
}
export function gepaeckZug(F, x, z, n) {
  F.kiste(x, 0.2, z + 3.4, 1.4, 1.0, 2.6, GELB); F.kiste(x, 1.2, z + 3.0, 1.2, 0.7, 1.0, 0x2b3540);
  for (let i = 0; i < n; i++) { F.kiste(x, 0.45, z - i * 3.2, 1.6, 0.14, 2.8, 0x555a5f); F.kiste(x, 0.6, z - i * 3.2, 1.5, 1.5, 1.55, i % 2 ? ALU : 0xc4ccd3); F.kiste(x, 2.1, z - i * 3.2, 1.7, 0.08, 2.9, [0x2c4f8a, 0xd8352a, 0x2c6a3a][i % 3]); }
}
export function tankwagen(F, x, z) {
  F.kiste(x, 0.5, z, 2.5, 0.5, 10, 0x3f4449); F.teil('rolle', x, 2.1, z - 1.2, 2.4, 7, 2.4, 0xf2f2ee, 0, Math.PI / 2); F.kiste(x, 1.0, z + 3.9, 2.5, 2.3, 2.1, 0x2c6a3a); F.kiste(x, 2.2, z + 4.96, 2.2, 0.9, 0.04, 0x26323c);
  for (const b of [3.8, -1.5, -3.6]) for (const a of [1.15, -1.15]) F.teil('rolle6', x + a, 0.5, z + b, 1, 0.4, 1, 0x1a1a1a, 0, 0, Math.PI / 2);
}
function hubwagen(F, x, z, hoch) {                    // Bordküche: Kasten auf einer Schere, steht quer an der Tür
  F.kiste(x - 1.2, 0.5, z, 7.5, 0.5, 2.5, 0x3f4449); F.kiste(x - 4.1, 1.0, z, 1.9, 2.0, 2.4, 0xf2f2ee); F.kiste(x, hoch - 0.3, z, 5.2, 2.5, 2.5, 0xf4f4f0); F.kiste(x, hoch + 0.9, z, 5.25, 0.5, 2.55, 0xd8352a);
  for (const a of [-1.3, 1.3]) F.teil('kiste', x + a * 0.2, hoch / 2, z, 0.2, hoch * 1.05, 0.25, 0x777777, 0, 0, a * 0.5);
  for (const a of [1.6, -3.6]) for (const b of [1.15, -1.15]) F.teil('rolle6', x + a, 0.5, z + b, 0.4, 1, 1, 0x1a1a1a);
}
export function foerderband(F, x, z, hoch) {
  F.kiste(x, 0.3, z, 6.5, 0.7, 1.9, 0xf0c22e); F.teil('kiste', x + 0.6, hoch / 2 + 0.6, z, 7.6, 0.25, 1.0, 0x2a2a2a, 0, 0, Math.atan2(hoch - 1, 7));
  for (const a of [2.2, -2.2]) for (const b of [0.9, -0.9]) F.teil('rolle6', x + a, 0.4, z + b, 0.35, 0.8, 0.8, 0x1a1a1a);
}
export function bus(F, x, z, d) {
  F.mit(x, 0, z, d, 0, () => { F.kiste(0, 0.35, 0, 2.6, 2.7, 12, 0xf2f2ee); F.kiste(0, 1.5, 0, 2.64, 1.1, 11.4, 0x26323c); F.kiste(0, 0.75, 0, 2.63, 0.3, 12.02, 0x2c4f8a);
    for (const b of [4, -4]) for (const a of [1.2, -1.2]) F.teil('rolle6', a, 0.5, b, 1, 0.4, 1, 0x1a1a1a, 0, 0, Math.PI / 2); });
}
// Ein Standplatz: gelbe Einroll-Linie, Haltebalken, Fluggastbrücke(n), Nummer – und wenn dort ein Flugzeug steht, die Wagen drumherum
function tor(F, G, T, o, flieger) {
  const Ty = TYPEN[o.typ], s = o.seite, R = Ty.rohr.r, nase = Ty.rohr.zN, schwelle = -Ty.boden - R * 0.35, nx = o.x - s * nase;        // nx = wo die Nase steht
  G.boden(o.x + s * 22, 0.07, o.z, nase * 2 + 44, 0.45, GELB); G.boden(o.x - s * nase * 0.7, 0.07, o.z, 0.45, 6, GELB);
  for (const v of [-1, 1]) G.boden(o.x, 0.065, o.z + v * (o.klasse === 'A' ? 41 : o.klasse === 'K' ? 26 : 22), nase * 2 + 26, 0.3, 0xd8352a);     // rote Grenze des Standplatzes
  const nr = T.text((s > 0 ? 'A' : 'B') + o.nr, '#1b232b', '#f2c230'); if (nr) T.tafel(nr, o.tx + s * 3.2, 11.2, o.z, nr[4] * 2.4, 2.4, s * Math.PI / 2);
  if (o.bruecke) {
    // Brücke(n) zur linken Seite des Flugzeugs: Drehkopf am Haus, Tunnel, fahrbare Stütze, Kopf an der Tür
    const tueren = o.klasse === 'A' ? [Ty.tueren[0], Ty.tueren[1]] : [Ty.tueren[0]];
    tueren.forEach((tz, i) => {
      const tx = o.x - s * tz, zb = o.z + s * (R + 5.5 + i * 6), lang = Math.abs(tx - o.tx) - 1.5, mx = (tx + o.tx + s * 1.5) / 2, y = schwelle - 0.35;
      F.teil('rolle', o.tx + s * 2.2, y + 1.35, zb, 4.6, 3.1, 4.6, ALU); F.teil('rolle', o.tx + s * 2.2, y / 2, zb, 1.1, y, 1.1, 0x9aa0a6);
      F.kiste(mx, y, zb, lang, 2.7, 2.5, ALU); F.kiste(mx, y + 1.1, zb, lang * 0.92, 0.75, 2.56, DUNKEL); F.kiste(mx, y + 2.7, zb, lang, 0.12, 2.7, 0xb9c0c6);
      F.kiste(tx, y, (zb + o.z + s * (R + 0.2)) / 2, 3.4, 2.8, Math.abs(zb - o.z - s * (R + 0.2)) + 2.6, BLECH); F.kiste(tx, y + 1.0, o.z + s * (R + 0.55), 2.6, 1.9, 0.5, 0x26292c);
      const fx = tx + s * 4.5; F.kiste(fx, 0.9, zb, 0.5, y - 0.9, 0.5, 0x777c82); F.kiste(fx, 0.5, zb, 1.0, 0.5, 4.2, 0x555a5f);
      for (const b of [-1.8, 1.8]) F.teil('rolle6', fx, 0.45, zb + b, 0.9, 0.5, 0.9, 0x1a1a1a, Math.PI / 2, 0, Math.PI / 2);
    });
  }
  if (o.frei) return;
  flieger.push({ typ: o.typ, lack: o.lack, x: o.x, z: o.z, d: o.d });
  amFlugzeug(F, o, () => {
    schleppFahrzeug(F, nase + 7.2);
    if (o.wagen & 1) gepaeckZug(F, -(R + 7), nase * 0.25, o.klasse === 'A' ? 5 : 3); else foerderband(F, -(R + 4.2), nase * 0.45, -Ty.boden - R * 0.6);
    if (o.wagen & 2 || o.klasse === 'A') tankwagen(F, -Ty.licht.halb * 0.55, -R * 3.2 - 6);
    if (o.klasse !== 'R') hubwagen(F, -(R + 3.4), Ty.tueren[1], schwelle);
    if (o.klasse === 'A') foerderband(F, -(R + 4.2), -nase * 0.45, -Ty.boden - R * 0.6);
    for (const [a, b] of [[Ty.licht.halb + 1.5, -2], [-Ty.licht.halb - 1.5, -2], [0, nase + 3]]) F.teil('kegel', a, 0.35, b, 0.5, 0.7, 0.5, 0xff6a1f);            // Leitkegel
  });
  if (!o.bruecke) { bus(F, nx + s * 6, o.z + s * (R + 9), 0.15); amFlugzeug(F, o, () => { F.teil('kiste', R + 1.6, schwelle / 2, Ty.tueren[0], 3.2, 0.2, 1.1, 0x9aa0a6, 0, 0, -Math.atan2(schwelle, 3)); }); }   // Reiher: Treppe und Vorfeld-Bus
}
function flutlicht(F, o) {
  F.teil('rolle6', o.x, o.h / 2, o.z, 0.7, o.h, 0.7, 0x9aa0a6); F.kiste(o.x, o.h, o.z, 1.2, 1.8, 6, 0x2f3438);
  for (let i = -2; i <= 2; i++) for (const y of [0.3, 1.1]) F.kiste(o.x + 0.65 * Math.sign(-o.x || 1), o.h + y, o.z + i * 1.1, 0.1, 0.5, 0.8, 0xfff6d0);
}
function vordach(F, o) {
  F.kiste(o.x, o.h, o.z, o.w, 0.5, o.l, 0xe4e6e8); F.kiste(o.x, o.h + 0.5, o.z, o.w * 0.5, 0.25, o.l * 0.96, 0x9fc0d2);
  for (let zz = o.z - o.l / 2 + 3; zz <= o.z + o.l / 2 - 2; zz += 18) for (const s of [-1, 1]) F.teil('rolle', o.x + s * (o.w / 2 - 1), o.h / 2, zz, 0.45, o.h, 0.45, 0xb0b4b8);
}
function parkhaus(F, o, r) {
  const { x, z, w, l, h } = o, n = Math.max(2, Math.round(h / 3));
  F.kiste(x, 0, z, w - 1.2, h - 0.4, l - 1.2, 0x33363a);
  for (let i = 0; i <= n; i++) F.kiste(x, i * h / n - (i ? 1.0 : 0), z, w, i ? 1.1 : 0.3, l, i % 2 ? 0xd9dcde : 0xcfd3d6);
  for (const [a, b] of [[1, 1], [-1, -1]]) { F.teil('rolle', x + a * (w / 2 + 5.5), h / 2, z + b * (l / 2 - 7), 12, h, 12, 0xc4c8cc); F.teil('rolle', x + a * (w / 2 + 5.5), h / 2 + 0.2, z + b * (l / 2 - 7), 7, h, 7, 0x8f959b); }   // Auffahrt als Schnecke
  // Autos auf dem obersten Parkdeck
  F.mit(0, h + 0.1, 0, 0, 0, () => { for (let i = 0; i < Math.min(26, w * l / 120); i++) auto(F, x + (r() - 0.5) * (w - 6), z + (r() - 0.5) * (l - 6), 0, AUTOFARBEN[Math.floor(r() * AUTOFARBEN.length)]); });
}
function buero(E, F, T, o) {
  haus(E, o.x, 0, o.z, o.w, o.l, o.h, 0, { og: o.og === 'glas' ? Z.glas : Z.modern, eg: EG_ART.glas, farbe: o.farbe, dach: 'flach', dachFeld: Z.kies });
  F.kiste(o.x, o.h, o.z, o.w * 0.4, 2.4, o.l * 0.3, 0xb5babf);
  if (o.schild) { const r = T.text(o.schild, '#ffffff', '#8a2020'); if (r) for (const v of [1, -1]) T.tafel(r, o.x + v * (o.w / 2 + 0.2), o.h - 2.4, o.z, r[4] * 2.6, 2.6, v * Math.PI / 2); }
}
// München: großes helles Dach auf hohen Stützen über dem Platz zwischen den Abfertigungen
function forum(F, G, o, r) {
  const { x, z, w, l, h } = o;
  G.boden(x, 0.06, z, w + 60, l + 50, 0x9c968a);
  F.kiste(x, h, z, w, 1.4, l, 0xf1f3f4);
  for (let i = 0; i < 7; i++) F.kiste(x - w / 2 + (i + 0.5) * w / 7, h + 1.4, z, w / 7 - 3, 0.5, l - 8, i % 2 ? 0xa9c8da : 0xbcd4e2);       // Glasfelder
  for (const a of [-1, -0.33, 0.33, 1]) for (const b of [-1, 1]) { const sx = x + a * (w / 2 - 8), sz = z + b * (l / 2 - 8); F.teil('rolle', sx, h / 2, sz, 1.8, h, 1.8, 0xe6e8ea); F.teil('kegel', sx, h - 3, sz, 9, 6, 9, 0xe6e8ea, 0, Math.PI); }
  F.teil('rolle', x, 0.4, z, 16, 0.8, 16, 0xb9b3a6); F.teil('rolle', x, 0.6, z, 14, 0.9, 14, 0x6fa3c4);                                    // Brunnen
  for (let i = 0; i < 10; i++) baum(F, x + (r() - 0.5) * (w - 30), z + (i % 2 ? 1 : -1) * (14 + r() * 20), 7 + r() * 3, false, r);
}
function lkw(F, o) {
  F.mit(o.x, 0, o.z, o.d, 0, () => { F.kiste(0, 0.9, -1.4, 2.5, 2.9, 9.5, o.farbe); F.kiste(0, 0.5, 4.6, 2.5, 2.6, 2.2, 0xe9e9e4); F.kiste(0, 1.9, 5.72, 2.2, 0.9, 0.04, 0x26323c);
    for (const b of [4.6, -3.6, -5]) for (const a of [1.15, -1.15]) F.teil('rolle6', a, 0.5, b, 1, 0.4, 1, 0x1a1a1a, 0, 0, Math.PI / 2); });
}
function kisten(F, o, r) { for (let i = 0; i < 3; i++) F.kiste(o.x, 0.25, o.z + i * 2.2, 2.0, 1.6, 1.55, [ALU, 0xc4ccd3, 0xb8c6d0][Math.floor(r() * 3)], 0); F.kiste(o.x, 0.1, o.z + 2.2, 2.2, 0.15, 7, 0x555a5f); }
function tanklager(F, G, o) {
  G.boden(o.x, 0.05, o.z, 46, 46, 0x8a8880);
  for (const [a, b] of [[-11, -11], [11, -11], [-11, 11], [11, 11]]) { F.teil('rolle', o.x + a, 5.5, o.z + b, 17, 11, 17, 0xf0f0ec); F.teil('kegel', o.x + a, 11.6, o.z + b, 17, 1.2, 17, 0xdcdcd6); F.teil('rolle', o.x + a, 9.4, o.z + b, 17.2, 0.5, 17.2, 0x2c6a3a); }
  for (const v of [-1, 1]) { F.kiste(o.x + v * 23, 0, o.z, 0.5, 1.4, 46.5, 0xa8a8a0); F.kiste(o.x, 0, o.z + v * 23, 46.5, 1.4, 0.5, 0xa8a8a0); }
  F.kiste(o.x, 0.5, o.z, 0.4, 0.4, 44, 0xb8bcc0); F.kiste(o.x + 28, 0, o.z, 5, 3, 7, 0xe2e2dc);
}
function radar(F, o) {
  const { x, z, h } = o;
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) F.teil('rolle6', x + a * 1.5, h / 2, z + b * 1.5, 0.35, h + 1, 0.35, 0xd8352a, 0, b * 0.06, -a * 0.06);
  for (let y = 4; y < h; y += 5) F.kiste(x, y, z, 4.6 - y * 0.06, 0.25, 4.6 - y * 0.06, y % 10 < 5 ? 0xf2f2ee : 0xd8352a);
  F.kiste(x, h, z, 6, 0.4, 6, 0x9aa0a6); F.teil('rolle', x, h + 1.4, z, 1.0, 2.4, 1.0, 0xb8bcc0);
  F.teil('kiste', x, h + 4.2, z, 11, 4.2, 0.5, 0xff7a2a, 0.7, 0.18); F.kiste(x, h + 6.6, z, 9, 0.5, 0.4, 0xf2f2ee, 0.7);
  F.kiste(x + 8, 0, z, 6, 3.2, 8, 0xe6e6e0);
}
// Memmingen: alter Flugzeug-Bunker, mit Gras bewachsen, vorn ein Betontor
function bunker(F, G, o) {
  F.mit(o.x, 0, o.z, o.d, 0, () => { F.teil('rolle', 0, 0, 0, 26, 32, 15, 0x5c7242, 0, Math.PI / 2); F.kiste(0, 0, 16, 21, 6.4, 0.8, 0x9a9c94); F.kiste(0, 0, 16.3, 15, 5.2, 0.5, 0x6f736c); F.kiste(0, 0, -16, 10, 3, 6, 0x8a8c84); });
  G.boden(o.x + 30 * Math.sin(o.d), 0.05, o.z + 30 * Math.cos(o.d), 20, 30, 0x55585c, o.d);
}
// Friedrichshafen: ein Luftschiff am Ankermast
function luftschiff(F, G, o) {
  G.boden(o.x, 0.05, o.z, 60, 60, 0x4f7a36);
  F.mit(o.x, 0, o.z, o.d, 0, () => {
    F.teil('kugel', 0, 13, 0, 17, 17, 75, 0xf4f4f0); F.teil('kugel', 0, 13, 0, 17.15, 2.2, 75.3, 0x2c4f8a);
    for (const rz of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) F.teil('kiste', 0, 13, -30, 0.3, 15, 8, 0x2c4f8a, 0, 0, rz + Math.PI / 4);
    F.kiste(0, 3.1, 14, 2.8, 2.3, 11, 0xe9e9e4); F.kiste(0, 4.0, 14, 2.86, 0.9, 10, 0x26323c);
    for (const a of [-7.5, 7.5]) F.teil('rolle', a, 9, -8, 1.4, 2.6, 1.4, 0x8f959b, 0, Math.PI / 2);
    F.teil('rolle6', 0, 6.5, 39.5, 0.8, 13, 0.8, 0xd8352a); F.kiste(0, 0, 39.5, 5, 0.6, 5, 0x777c82); F.teil('rolle6', 0, 0.5, 14, 0.4, 1.0, 1.0, 0x1a1a1a);
  });
}

// ---------------------------------------------------------------- Ein ganzer Platz
// Gibt { fein, modelle } zurück: fein = Gruppe mit allem; modelle = Liste der Reitturnier-Häuser, die später dazukommen
export function baueFlugplatz(B) {
  const fein = new THREE.Group(), E = new FassadenEimer(), F = new Formen(), G = new Formen(), T = new Schilder(), r = zufall(B.lang * 31 + 7), modelle = [], lerchen = [], flieger = [];
  BAEUME = new BaumEimer();
  for (const o of grundriss(B)) {
    const a = o.art;
    if (a === 'halle') halle(E, F, T, o);
    else if (a === 'turm') turm(E, F, o);
    else if (a === 'heim') heim(E, F, T, o, r);
    else if (a === 'terminal') terminal(E, F, T, o);
    else if (a === 'werft') werft(E, F, T, o);
    else if (a === 'feuerwehr') feuerwehr(E, F, T, o);
    else if (a === 'reihe') reihe(E, F, T, o);
    else if (a === 'tanke') tanke(F, T, o);
    else if (a === 'boden') G.boden(o.x, 0.05, o.z, o.w, o.l, o.farbe);
    else if (a === 'hpad') T.liegend(T.h, o.x, 0.09, o.z, 20);
    else if (a === 'feuerauto') feuerauto(F, o.x, o.z, o.d);
    else if (a === 'winde') winde(F, o.x, o.z, o.d);
    else if (a === 'anhaenger') anhaenger(F, o.x, o.z, o.d, o.farbe);
    else if (a === 'zelt') zelt(F, o.x, o.z, o.d, o.farbe);
    else if (a === 'wohnwagen') wohnwagen(F, o.x, o.z, o.d, o.farbe);
    else if (a === 'schirm') { F.teil('rolle', o.x, 1.3, o.z, 0.06, 2.6, 0.06, 0xdddddd); F.teil('kegel', o.x, 2.65, o.z, 3, 0.7, 3, o.farbe); }
    else if (a === 'baum' || a === 'tanne') baum(F, o.x, o.z, o.h, a === 'tanne', r);
    else if (a === 'modell') modelle.push(o);
    else if (a === 'parkplatz') {
      G.boden(o.x, 0.05, o.z, o.w, o.l, o.kies ? 0x9a9180 : 0x55585c);
      const reihen = o.w > 30 ? [-o.w / 2 + 3.5, -o.w / 2 + 10, o.w / 2 - 10, o.w / 2 - 3.5] : [-o.w / 2 + 3.5, o.w / 2 - 3.5];
      if (!o.kies) for (const rx of reihen) for (let zz = -o.l / 2 + 2; zz < o.l / 2 - 1; zz += 2.7) G.boden(o.x + rx, 0.07, o.z + zz - 1.35, 5, 0.12, 0xe8e8e2);
      for (let i = 0; i < o.autos; i++) {
        const rx = reihen[i % reihen.length], zz = -o.l / 2 + 3 + (Math.floor(i / reihen.length) * 2.7 * 1.37) % (o.l - 5), dd = rx < 0 ? Math.PI / 2 : -Math.PI / 2;
        if (r() < 0.25) modelle.push({ art: 'modell', modell: 'gelaendewagen', farbe: 'blau', x: o.x + rx, z: o.z + zz, d: dd + Math.PI / 2, mal: 1.7 });
        else auto(F, o.x + rx, o.z + zz, dd, AUTOFARBEN[Math.floor(r() * AUTOFARBEN.length)]);
      }
      // Hecke außen herum
      for (const s of [-1, 1]) F.kiste(o.x + s * (o.w / 2 + 1), 0, o.z, 1.2, 1.3, o.l, 0x3f5e34);
    }
    else if (a === 'flugzeug') {
      if (o.typ === 'lerche') lerchen.push(o);
      else if (o.typ === 'segler') segler(F, o.x, o.z, o.d, o.farbe, o.kipp);
      else if (o.typ === 'schlepper') schlepper(F, o.x, o.z, o.d, o.farbe);
      else if (o.typ === 'jet') jet(F, o.x, o.z, o.d, o.farbe, o.streifen);
      else if (o.typ === 'heli') heli(F, o.x, o.z, o.d, o.farbe);
      else if (o.typ === 'doppel') doppel(F, o.x, o.z, o.d, o.farbe);
      else if (TYPEN[o.typ]) flieger.push(o);
    }
    else if (a === 'abfertigung') abfertigung(E, F, G, T, o);
    else if (a === 'tor') tor(F, G, T, o, flieger);
    else if (a === 'flutlicht') flutlicht(F, o);
    else if (a === 'vordach') vordach(F, o);
    else if (a === 'parkhaus') parkhaus(F, o, r);
    else if (a === 'haus') buero(E, F, T, o);
    else if (a === 'forum') forum(F, G, o, r);
    else if (a === 'lkw') lkw(F, o);
    else if (a === 'kisten') kisten(F, o, r);
    else if (a === 'tanklager') tanklager(F, G, o);
    else if (a === 'radar') radar(F, o);
    else if (a === 'bunker') bunker(F, G, o);
    else if (a === 'luftschiff') luftschiff(F, G, o);
    else if (a === 'lichter') { const A = o.beide && anlage(B); if (A) for (const b of A.bahnen) for (const ende of [0, 1]) anflugLichter(fein, b, ende, B.zielpunkt); else anflugLichter(fein, { x: 0, z: 0, lang: B.lang, breit: B.breit }, 0); }
  }
  // gelbe Parkmarken auf dem Vorfeld (ein T je abgestelltem Flugzeug), nur auf Asphalt
  if (B.belag !== 'gras') for (const o of lerchen) { G.boden(o.x + 6, 0.07, o.z, 0.25, 6, 0xe8c63a); G.boden(o.x + 9, 0.07, o.z, 6, 0.25, 0xe8c63a); }
  if (!E.leer) { const m = new THREE.Mesh(E.form(), fassadenMaterial()); fein.add(m); }
  if (!F.leer) fein.add(new THREE.Mesh(F.form(), formenStoff()));
  if (!G.leer) fein.add(new THREE.Mesh(G.form(), bodenStoff()));
  const s = T.mesh(); if (s) fein.add(s);
  for (const o of lerchen) { const { form, stoff } = lercheGeparkt(o.lack); const m = new THREE.Mesh(form, stoff); m.position.set(o.x, 0, o.z); m.rotation.y = o.d; fein.add(m); }
  // die anderen Flugzeuge (js/verkehrbau.js): an den Fluggastbrücken, vor den Hallen, bei den Kleinen
  for (const o of flieger) { const { form, stoff } = verkehrGeparkt(o.typ, o.lack); const m = new THREE.Mesh(form, stoff); m.position.set(o.x, 0, o.z); m.rotation.y = o.d; fein.add(m); }
  const bg = BAEUME.form(); if (bg) fein.add(new THREE.Mesh(bg, baumMaterial()));
  fein.traverse(m => { if (m.isMesh && !m.isInstancedMesh) { m.castShadow = m.material !== BODEN_STOFF; m.receiveShadow = m.material !== baumMaterial(); } });
  return { fein, modelle };
}
// Häuser aus dem Reitturnier dazu, sobald ihr Bild geladen ist. Gibt true zurück, wenn es geklappt hat.
export function modelleNachbauen(fein, modelle) {
  if (!DORF.bereit) return false;
  if (!modelle.length) return true;
  const M = new ModellEimer();
  for (const o of modelle) M.setze(o.modell, o.farbe, o.x, 0, o.z, o.d, o.mal ?? 1, o.mal ?? 1, o.mal ?? 1, 1);
  if (!M.leer) fein.add(new THREE.Mesh(M.form(), DORF.material));
  return true;
}
// Anflug-Lichter vor einem Bahnende (b = Bahn mit x, z, lang, breit; ende 0 = Anfang, 1 = fernes Ende): eine Reihe weißer Lampen
// und zwei Querbalken. Mit zielpunkt dazu vier Lampen neben der Bahn (zwei weiß, zwei rot) wie die Gleitweg-Anzeige.
function anflugLichter(fein, b, ende, zielpunkt) {
  const P = [], ort = (x, z) => ende ? [b.x - x, b.z + b.lang - z] : [b.x + x, b.z + z];
  for (let z = -30; z >= -420; z -= 30) P.push(ort(0, z));
  for (let i = -6; i <= 6; i++) if (i) P.push(ort(i * 2.2, -150));
  for (let i = -3; i <= 3; i++) if (i) P.push(ort(i * 2.2, -300));
  const kugeln = (liste, farbe, r, y) => { const l = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 6, 4), new THREE.MeshBasicMaterial({ color: farbe, fog: false }), liste.length), m = new THREE.Matrix4();
    liste.forEach(([x, z], i) => l.setMatrixAt(i, m.makeTranslation(x, y, z))); l.frustumCulled = false; fein.add(l); };
  kugeln(P, 0xfff2c8, 0.45, 0.8);
  if (zielpunkt) { const p = i => ort(b.breit / 2 + 10 + i * 5, zielpunkt); kugeln([p(0), p(1)], 0xff2a1a, 1.2, 1.1); kugeln([p(2), p(3)], 0xffffff, 1.2, 1.1); }
  const masten = new Formen(); for (const [x, z] of P) masten.teil('rolle6', x, 0.4, z, 0.12, 0.8, 0.12, 0x8a8e92);
  fein.add(new THREE.Mesh(masten.form(), formenStoff()));
}
