// Flugsimulator – die Häuser aus dem Reitturnier für die Dörfer in der Nähe.
//
// Im Schwester-Spiel Reitturnier gibt es fertige Häuser aus 3D AI Studio: ein Fachwerkhaus, ein Wohnhaus mit Fensterläden,
// eine Dorfkirche, einen langen Stall, eine Blockhütte und einen runden Heuballen. tools/dorfmodelle.mjs hat sie verkleinert
// (je etwa 700 bis 1700 Dreiecke) und alle Bilder in EIN großes Bild gelegt (modelle/dorf.webp), in mehreren Farben.
//
// Hier werden sie geladen. Danach kann man mit `ModellEimer` beliebig viele Häuser in eine Form schütten:
// jedes gedreht, gestreckt, ein bisschen heller oder dunkler – und am Ende ist es trotzdem nur EIN Zeichenaufruf.
import { mitWolkenSchatten } from './himmel.js';
const THREE = window.THREE;

export const DORF = { bereit: false, modelle: null, material: null };

// Laden (einmal). wenn = wird gerufen, sobald alles da ist.
export function ladeDorfModelle(wenn) {
  const basis = new URL('../modelle/', import.meta.url).href;
  Promise.all([fetch(basis + 'dorf.json').then(r => r.json()), fetch(basis + 'dorf.bin').then(r => r.arrayBuffer())]).then(([json, bin]) => {
    const M = {};
    for (const [name, m] of Object.entries(json.modelle)) {
      const n = m.ecken, P = new Float32Array(bin, m.ab, n * 3), N = new Float32Array(bin, m.ab + n * 12, n * 3);
      const U = new Float32Array(bin, m.ab + n * 24, n * 2), I = new Uint16Array(bin, m.ab + n * 32, m.dreiecke * 3);
      // Wo liegt jede Farbe im großen Bild? (Feld-Nummer → linke obere Ecke, Breite, Höhe)
      const felder = {};
      for (const [farbe, f] of Object.entries(m.zellen)) felder[farbe] = [(f % json.spalten) / json.spalten, Math.floor(f / json.spalten) / json.reihen, 1 / json.spalten, 1 / json.reihen];
      M[name] = { P, N, U, I, masse: m.masse, felder, farben: Object.keys(m.zellen) };
    }
    const bild = new THREE.TextureLoader().load(basis + json.bild, () => { DORF.bereit = true; wenn && wenn(); });
    bild.flipY = false; bild.colorSpace = THREE.SRGBColorSpace; bild.anisotropy = 4;
    DORF.modelle = M;
    DORF.material = mitWolkenSchatten(new THREE.MeshLambertMaterial({ map: bild, vertexColors: true }), 'dorf');
  }).catch(e => console.warn('Dorf-Häuser fehlen, es bleibt bei den einfachen Häusern', e));
}

// Ein Eimer für Modell-Häuser
export class ModellEimer {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; }
  get leer() { return !this.i.length; }
  // name = welches Haus, farbe = welche Farbe (sonst die erste), (x, y, z) = Mitte unten, d = Drehung,
  // breit / lang / hoch = strecken (quer, längs, nach oben), hell = heller (>1) oder dunkler (<1)
  setze(name, farbe, x, y, z, d, breit = 1, lang = 1, hoch = 1, hell = 1) {
    const m = DORF.modelle && DORF.modelle[name]; if (!m) return;
    const F = m.felder[farbe] || m.felder[m.farben[0]], c = Math.cos(d), s = Math.sin(d), v0 = this.p.length / 3;
    const { P, N, U, I } = m;
    for (let k = 0; k < P.length; k += 3) {
      // Modell: x = quer, z = längs. Gedreht wie dreh() in landschaft.js: u quer, v längs
      const u = P[k] * breit, h = P[k + 1] * hoch, v = P[k + 2] * lang;
      this.p.push(x + u * c + v * s, y + h, z - u * s + v * c);
      const nu = N[k] / breit, nh = N[k + 1] / hoch, nv = N[k + 2] / lang, l = Math.hypot(nu, nh, nv) || 1;
      this.n.push((nu * c + nv * s) / l, nh / l, (-nu * s + nv * c) / l);
      this.c.push(hell, hell, hell);
    }
    for (let k = 0; k < U.length; k += 2) this.uv.push(F[0] + U[k] * F[2], F[1] + U[k + 1] * F[3]);
    for (let k = 0; k < I.length; k++) this.i.push(v0 + I[k]);
  }
  form() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.p.length / 3 > 65000 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere(); return g;
  }
}
