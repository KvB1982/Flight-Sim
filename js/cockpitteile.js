// Flugsimulator – Werkzeugkasten für die Cockpits (js/cockpit3d.js für die kleinen Flugzeuge, js/cockpitlinie.js für Verkehrsflugzeuge):
// Bilder malen, Formen bauen und zusammenkleben, runde Wülste ziehen, fertige Teile aus Meshy laden und einpassen.
import { GLTFLoader } from '../lib/GLTFLoader.js';
const THREE = window.THREE;

export const TAU = Math.PI * 2, GRAD = Math.PI / 180;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- Bilder (selbst gemalt)
export function leinwand(w, h, male) { const c = document.createElement('canvas'); c.width = w; c.height = h; male(c.getContext('2d'), w, h); return c; }
export function bildVon(c, wdh = 1) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(wdh, wdh); t.anisotropy = 4; return t; }
// Rauschen: viele kleine helle und dunkle Pünktchen auf einer Grundfarbe (Teppich, Strukturlack, Leder)
export function rauschen(g, w, h, farbe, staerke, n) {
  g.fillStyle = farbe; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const hell = Math.random() < 0.5; g.fillStyle = hell ? `rgba(255,255,255,${staerke * Math.random()})` : `rgba(0,0,0,${staerke * Math.random()})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); }
}

// ---------------------------------------------------------------- Formen sammeln
// Alles mit demselben Stoff wird zu EINER Form verschmolzen (ein Zeichenaufruf statt hundert).
export const M4 = () => new THREE.Matrix4();
export const EULER = new THREE.Euler(), QU = new THREE.Quaternion(), EINS = new THREE.Vector3(1, 1, 1);
export function lage(x, y, z, rx = 0, ry = 0, rz = 0) { return M4().compose(new THREE.Vector3(x, y, z), QU.setFromEuler(EULER.set(rx, ry, rz)), EINS); }
export class Eimer {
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
export const kiste = (w, h, t) => new THREE.BoxGeometry(w, h, t);
export const rolle = (r1, r2, h, n = 16) => new THREE.CylinderGeometry(r1, r2, h, n);
// Stab von Punkt a nach Punkt b: Matrix für eine Form, die entlang y gebaut ist (Zylinder) – ihre y-Achse zeigt dann von a nach b
export function stabLage(a, b) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), l = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return { m: M4().compose(A.add(B).multiplyScalar(0.5), q, EINS), l };
}
// Ein Brett aus einer Umriss-Linie (mit Löchern), dick d. Umriss in (u, v); die Dicke geht entlang +w.
export function platte(umriss, loecher, d, rund = 0) {
  const s = new THREE.Shape(umriss.map(([u, v]) => new THREE.Vector2(u, v)));
  for (const l of loecher) s.holes.push(l instanceof THREE.Path ? l : new THREE.Path(l.map(([u, v]) => new THREE.Vector2(u, v))));
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: rund > 0, bevelThickness: rund, bevelSize: rund, bevelSegments: 3, curveSegments: 24 });
}
// Eine gebogene Fläche aus Reihen von Punkten (jede Reihe gleich lang), z. B. Blendschutz und Motorhaube
export function gitter(R) {
  const n = R.length, m = R[0].length, pos = [], uv = [], idx = [];
  R.forEach((reihe, i) => reihe.forEach((q, j) => { pos.push(...q); uv.push(j / (m - 1), i / (n - 1)); }));
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const kreisLoch = (x, y, r) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, TAU, true); return p; };
// Rechteck mit runden Ecken als Punktliste
export function rundRechteck(u1, v1, u2, v2, r, n = 4) {
  const P = [], ecke = (cu, cv, a0) => { for (let i = 0; i <= n; i++) { const a = a0 + i / n * Math.PI / 2; P.push([cu + Math.cos(a) * r, cv + Math.sin(a) * r]); } };
  ecke(u2 - r, v1 + r, -Math.PI / 2); ecke(u2 - r, v2 - r, 0); ecke(u1 + r, v2 - r, Math.PI / 2); ecke(u1 + r, v1 + r, Math.PI);
  return P;
}
// Ein Polster: Seitenansicht (z, y) als rundes Rechteck, quer (entlang x) gezogen, mit runden Kanten
export function polster(z1, y1, z2, y2, breit, rund) {
  const g = platte(rundRechteck(z1 + rund, y1 + rund, z2 - rund, y2 - rund, Math.min(0.03, (y2 - y1) / 2 - rund - 0.001)), [], breit - 2 * rund, rund);
  // Platte liegt in (u = z, v = y), dick entlang w → drehen, damit w entlang x läuft und mittig liegt
  g.rotateY(-Math.PI / 2); g.translate((breit - 2 * rund) / 2, 0, 0);
  return g;
}

export const glatt = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };     // weicher Übergang von 0 nach 1
// Vieleck mit runden Ecken: jede Ecke wird durch einen kleinen Bogen ersetzt (Halbmesser r)
export function rundEck(P, r, n = 6) {
  const out = [], N = P.length;
  for (let i = 0; i < N; i++) {
    const a = P[(i + N - 1) % N], b = P[i], c = P[(i + 1) % N], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.min(r, la / 2, lc / 2);
    const p0 = [b[0] + (a[0] - b[0]) / la * k, b[1] + (a[1] - b[1]) / la * k], p1 = [b[0] + (c[0] - b[0]) / lc * k, b[1] + (c[1] - b[1]) / lc * k];
    for (let j = 0; j <= n; j++) { const t = j / n, u = 1 - t; out.push([u * u * p0[0] + 2 * u * t * b[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * b[1] + t * t * p1[1]]); }
  }
  return out;
}
// Ein Wulst entlang eines Wegs. Jeder Punkt des Wegs: { p: Ort, n: Richtung von der Fläche weg (in den Raum), k: wie dick }.
// Der Querschnitt Q = [[b, h], …] wird an jedem Punkt aufgestellt: b läuft auf der Fläche quer zum Weg, h steht von der Fläche ab.
export function wulstRahmen(pfad) {
  const V3 = THREE.Vector3;
  return pfad.map((q, i) => {
    const a = pfad[Math.max(0, i - 1)].p, c = pfad[Math.min(pfad.length - 1, i + 1)].p;
    const T = new V3(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize(), B = new V3(...q.n).cross(T).normalize(), N = T.clone().cross(B).normalize();
    return { p: q.p, B, N, k: q.k || 1 };
  });
}
export const wulstPunkte = (pfad, b, h) => wulstRahmen(pfad).map(r => [r.p[0] + r.B.x * b + r.N.x * h * r.k, r.p[1] + r.B.y * b + r.N.y * h * r.k, r.p[2] + r.B.z * b + r.N.z * h * r.k]);
export function wulst(pfad, Q, kappen = false) {
  const R = wulstRahmen(pfad).map(r => Q.map(([b, h]) => [r.p[0] + r.B.x * b + r.N.x * h * r.k, r.p[1] + r.B.y * b + r.N.y * h * r.k, r.p[2] + r.B.z * b + r.N.z * h * r.k]));
  if (kappen) for (const e of [0, R.length - 1]) {      // Enden schließen: alle Punkte des Querschnitts laufen in seiner Mitte zusammen
    const m = [0, 1, 2].map(i => R[e].reduce((s, q) => s + q[i], 0) / R[e].length), zu = R[e].map(() => m);
    if (e === 0) R.unshift(zu); else R.push(zu);
  }
  return gitter(R);
}

// ---------------------------------------------------------------- Fertige Teile aus Meshy
// Leichte Fassungen aus Blender (tools/blender/leicht.py): zusammen rund 55.000 statt 320.000 Dreiecke, die Rundungen stecken in der Normal-Map
const TEILE = { sitz: 'cockpit_sitz', tuer: 'cockpit_tuer', horn: 'cockpit_horn', konsole: 'cockpit_konsole', pedal: 'cockpit_pedal' };
const GELADEN = {};
// Lädt ein Teil einmal und macht daraus EINE Form (alle Teile des Modells zusammen, Drehungen schon eingerechnet)
export function ladeTeil(name) {
  if (!GELADEN[name]) GELADEN[name] = new Promise(ok => {
    new GLTFLoader().load(new URL('../modelle/' + TEILE[name] + '_leicht.glb', import.meta.url).href, gltf => {
      let form = null, map = null, rund = null;
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse(o => { if (o.isMesh && !form) { form = o.geometry.clone().applyMatrix4(o.matrixWorld); map = o.material.map; rund = o.material.normalMap; } });
      if (map) { map.encoding = THREE.LinearEncoding; map.anisotropy = 8; map.needsUpdate = true; }
      ok(form ? { form, stoff: new THREE.MeshLambertMaterial({ map, normalMap: rund || null, side: THREE.DoubleSide, color: HELL[name], emissive: GLUT[name] || 0, emissiveMap: GLUT[name] ? map : null }) } : null);
    }, undefined, f => { console.warn('Cockpit-Teil nicht geladen', name, f); ok(null); });
  });
  return GELADEN[name];
}
// Wie hell das Bild eines Teils im Spiel wirkt (Meshy-Bilder sind dunkler als unsere eigenen Bilder)
const HELL = { sitz: 0xffffff, tuer: 0xffffff, horn: 0xffffff, konsole: 0xffffff, pedal: 0xffffff };
const GLUT = { tuer: 0x555555 };      // die Tür leuchtet etwas von selbst, damit sie zur hellen Wand passt
// Dasselbe Bild ohne Farbe (etwas heller), damit man ein Teil in jeder Farbe einfärben kann
export function grau(map) {
  const b = map.image, c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const k = c.getContext('2d'); k.drawImage(b, 0, 0); const D = k.getImageData(0, 0, c.width, c.height), d = D.data;
  for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = Math.min(255, (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) * 0.75 + 55);
  k.putImageData(D, 0, 0); const t = new THREE.CanvasTexture(c); t.flipY = map.flipY; t.wrapS = map.wrapS; t.wrapT = map.wrapT; t.anisotropy = 8; return t;
}
// Schneidet von einer Form alles weg, was über einer Höhe liegt (ganze Dreiecke, nach ihrer Mitte)
export function kappe(geo, bisY) {
  const g = geo.index ? geo.toNonIndexed() : geo, out = {}, namen = ['position', 'normal', 'uv'].filter(n => g.attributes[n]), p = g.attributes.position;
  for (const n of namen) out[n] = [];
  for (let i = 0; i < p.count; i += 3) {
    if ((p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 > bisY) continue;
    for (const n of namen) { const a = g.attributes[n], s = a.itemSize; for (let j = i * s; j < (i + 3) * s; j++) out[n].push(a.array[j]); }
  }
  const f = new THREE.BufferGeometry(); for (const n of namen) f.setAttribute(n, new THREE.Float32BufferAttribute(out[n], g.attributes[n].itemSize));
  return f;
}
// Dreht ein Teil um die Hochachse und legt es an seinen Platz
export function einpassen(T, dreh, ziel) {
  const g = T.form.clone(); g.rotateY(dreh);
  g.computeBoundingBox(); const b = g.boundingBox, gr = b.getSize(new THREE.Vector3());
  if (ziel.kasten) {
    // in einen Kasten ziehen (jede Richtung für sich)
    const [[x1, x2], [y1, y2], [z1, z2]] = ziel.kasten;
    g.translate(-b.min.x, -b.min.y, -b.min.z).scale((x2 - x1) / gr.x, (y2 - y1) / gr.y, (z2 - z1) / gr.z).translate(x1, y1, z1);
    if (ziel.spiegel) g.scale(-1, 1, 1);
    if (ziel.bisY !== undefined) return new THREE.Mesh(kappe(g, ziel.bisY), T.stoff);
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
