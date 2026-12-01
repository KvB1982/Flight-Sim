// Holt die Häuser aus dem Schwester-Spiel Reitturnier (modelle/umwelt/*.js, dort als Text verpackte 3D-Modelle aus 3D AI Studio)
// und macht daraus eine kleine Datei für den Flugsimulator:
//   modelle/dorf.bin  – alle Formen hintereinander (Orte, Richtungen, Bild-Stellen, Dreiecke)
//   modelle/dorf.json – was wo in dorf.bin steht, wie groß jedes Haus in Metern ist, welches Feld im Bild es benutzt
//   modelle/dorf.webp – EIN Bild für alle Häuser (jedes Haus hat sein Feld, manche in zwei Farben)
// Jedes Haus wird dabei vereinfacht (weniger Dreiecke), weil man es im Flugzeug aus 100 m Höhe und mehr sieht.
//
// Aufruf: PAKETE=<Ordner mit node_modules> node tools/dorfmodelle.mjs [Ordner von Reitturnier]
// Braucht @gltf-transform/core, @gltf-transform/extensions, @gltf-transform/functions, meshoptimizer, sharp (nicht im Repository).
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
const PAKETE = process.env.PAKETE || '.';
const req = createRequire(path.resolve(PAKETE, 'node_modules') + '/');
const { NodeIO } = req('@gltf-transform/core');
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions');
const { dequantize, weld, simplify, flatten, join } = req('@gltf-transform/functions');
const { MeshoptSimplifier } = req('meshoptimizer');
const sharp = req('sharp');

const QUELLE = process.argv[2] || '../Reitturnier';
const ZIEL = new URL('../modelle/', import.meta.url).pathname;

// name, Dreiecke nachher, Maße in Metern [quer, hoch, längs] (längs = vorn/hinten), Farb-Varianten (Feld im Bild)
// Die Maße folgen dem Reitturnier (stall 21,8 × 6,8 × 16,4, wohnhaus 9,9 × 6,6 × 10,2), Häuser sind für ein Dorf etwas größer gemacht.
const LISTE = [
  { name: 'dorfhaus', dreiecke: 600, hoch: 10.5, farben: { rot: null, braun: [[0, 12], 0.75, 0.85] } },
  { name: 'wohnhaus', dreiecke: 750, hoch: 8.5, farben: { blau: null, rot: [[205, 360], 0.95, 0.9] } },
  { name: 'kirche', dreiecke: 1100, hoch: 30, farben: { rot: null } },
  { name: 'stall', dreiecke: 650, hoch: 8.0, farben: { rot: null, grau: [[0, 22], 0.15, 0.62] } },
  { name: 'huette', dreiecke: 600, hoch: 6.5, farben: { gruen: null } },
  { name: 'heurund', dreiecke: 60, hoch: 1.5, farben: { gelb: null } },
  // für die Flugplätze: Autos auf dem Parkplatz, Zelt und Bänke vor dem Vereinsheim, Traktor zum Mähen am Grasplatz
  { name: 'gelaendewagen', dreiecke: 500, hoch: 1.85, farben: { blau: null } },
  { name: 'pavillon', dreiecke: 300, hoch: 3.2, farben: { weiss: null } },
  { name: 'bank', dreiecke: 120, hoch: 0.9, farben: { holz: null } },
  { name: 'traktor', dreiecke: 500, hoch: 2.7, farben: { gruen: null } }
];
const ZELLE = 512, SPALTEN = 4;

// Farbe umstellen: Bildpunkte mit Farbton im Bereich [von, bis] (Grad) bekommen einen neuen Farbton/Sättigung/Helligkeit
function umfaerben(raw, info, [bereich, satMal, hellMal]) {
  const [von, bis] = bereich, out = Buffer.from(raw);
  for (let i = 0; i < out.length; i += info.channels) {
    const r = out[i] / 255, g = out[i + 1] / 255, b = out[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (d < 0.12) continue;
    let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360;
    const blau = von > bis ? (h >= von || h <= bis) : (h >= von && h <= bis);
    const rot = (h >= 345 || h <= 22);
    const treffer = von === 205 ? (h >= 190 && h <= 250) : rot;           // wohnhaus: Blau → Rot, sonst: Rot → neue Farbe
    if (!treffer && !blau) continue;
    // neue Farbe: dachrot (wohnhaus), braun (dorfhaus), grau (stall)
    let nh = von === 205 ? 6 : von === 0 && bis === 12 ? 22 : 20, s = (d / (1 - Math.abs(mx + mn - 1) || 1)) * satMal, l = (mx + mn) / 2 * hellMal;
    s = Math.min(1, s); const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((nh / 60) % 2 - 1)), m = l - c / 2;
    const [rr, gg, bb] = nh < 60 ? [c, x, 0] : [x, c, 0];
    out[i] = Math.round((rr + m) * 255); out[i + 1] = Math.round((gg + m) * 255); out[i + 2] = Math.round((bb + m) * 255);
  }
  return out;
}

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const felder = [], json = { bild: 'dorf.webp', modelle: {} }, teile = [];
let byte = 0;
for (const M of LISTE) {
  const text = fs.readFileSync(path.join(QUELLE, 'modelle/umwelt', M.name + '.js'), 'utf8');
  const glb = Buffer.from(text.match(/="([^"]+)"/)[1], 'base64');
  // Verkleinern: die erlaubte Abweichung wächst, bis höchstens M.dreiecke übrig sind
  await MeshoptSimplifier.ready;
  let doc;
  for (const fehler of [0.004, 0.008, 0.015, 0.025, 0.04, 0.06, 0.09, 0.13, 0.2, 0.3]) {
    doc = await io.readBinary(new Uint8Array(glb));
    await doc.transform(dequantize(), flatten(), join(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.001, error: fehler }));
    let n = 0;
    for (const m of doc.getRoot().listMeshes()) for (const pr of m.listPrimitives()) n += pr.getIndices().getCount() / 3;
    if (n <= M.dreiecke * 1.15) break;
  }
  // alle Formen zusammen in Welt-Lage
  const P = [], N = [], U = [], I = [];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    const W = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION'), nor = prim.getAttribute('NORMAL'), uv = prim.getAttribute('TEXCOORD_0'), idx = prim.getIndices(), v0 = P.length / 3;
      for (let k = 0; k < pos.getCount(); k++) {
        const [x, y, z] = pos.getElement(k, []);
        P.push(W[0] * x + W[4] * y + W[8] * z + W[12], W[1] * x + W[5] * y + W[9] * z + W[13], W[2] * x + W[6] * y + W[10] * z + W[14]);
        const [a, b, c] = nor ? nor.getElement(k, []) : [0, 1, 0];
        const nx = W[0] * a + W[4] * b + W[8] * c, ny = W[1] * a + W[5] * b + W[9] * c, nz = W[2] * a + W[6] * b + W[10] * c, l = Math.hypot(nx, ny, nz) || 1;
        N.push(nx / l, ny / l, nz / l);
        const [u, v] = uv ? uv.getElement(k, []) : [0, 0]; U.push(u, v);
      }
      for (let k = 0; k < idx.getCount(); k++) I.push(v0 + idx.getScalar(k));
    }
  }
  // auf den Boden stellen, in die Mitte rücken, auf die gewünschte Höhe bringen
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let k = 0; k < P.length; k += 3) { x0 = Math.min(x0, P[k]); x1 = Math.max(x1, P[k]); y0 = Math.min(y0, P[k + 1]); y1 = Math.max(y1, P[k + 1]); z0 = Math.min(z0, P[k + 2]); z1 = Math.max(z1, P[k + 2]); }
  const mal = M.hoch / (y1 - y0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
  for (let k = 0; k < P.length; k += 3) { P[k] = (P[k] - mx) * mal; P[k + 1] = (P[k + 1] - y0) * mal; P[k + 2] = (P[k + 2] - mz) * mal; }
  // Bild-Stellen müssen zwischen 0 und 1 liegen (ein Feld im großen Bild)
  for (let k = 0; k < U.length; k++) U[k] = Math.min(0.999, Math.max(0.001, U[k] - Math.floor(U[k] + 1e-6) + (U[k] >= 1 ? 0 : 0)));
  // Bild holen
  const tex = doc.getRoot().listTextures()[0], bild = await sharp(Buffer.from(tex.getImage())).resize(ZELLE, ZELLE).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const zellen = {};
  for (const [farbe, um] of Object.entries(M.farben)) {
    const nr = felder.length; felder.push(um ? umfaerben(bild.data, bild.info, um) : bild.data);
    zellen[farbe] = nr;
  }
  const buf = Buffer.concat([Buffer.from(new Float32Array(P).buffer), Buffer.from(new Float32Array(N).buffer), Buffer.from(new Float32Array(U).buffer), Buffer.from(new Uint16Array(I).buffer)]);
  json.modelle[M.name] = { ab: byte, ecken: P.length / 3, dreiecke: I.length / 3, masse: [+((x1 - x0) * mal).toFixed(2), M.hoch, +((z1 - z0) * mal).toFixed(2)], zellen };
  teile.push(buf); byte += buf.length; while (byte % 4) { teile.push(Buffer.alloc(1)); byte++; }
  console.log(M.name.padEnd(10), 'Dreiecke', I.length / 3, 'Maße', json.modelle[M.name].masse.join(' × '));
}
// großes Bild zusammensetzen
const reihen = Math.ceil(felder.length / SPALTEN);
json.spalten = SPALTEN; json.reihen = reihen;
const atlas = await sharp({ create: { width: SPALTEN * ZELLE, height: reihen * ZELLE, channels: 3, background: '#808080' } })
  .composite(felder.map((d, k) => ({ input: d, raw: { width: ZELLE, height: ZELLE, channels: 3 }, left: (k % SPALTEN) * ZELLE, top: Math.floor(k / SPALTEN) * ZELLE })))
  .webp({ quality: 80 }).toBuffer();
fs.writeFileSync(ZIEL + 'dorf.webp', atlas);
fs.writeFileSync(ZIEL + 'dorf.bin', Buffer.concat(teile));
fs.writeFileSync(ZIEL + 'dorf.json', JSON.stringify(json, null, 1));
console.log('dorf.bin', (byte / 1024).toFixed(0), 'KB, dorf.webp', (atlas.length / 1024).toFixed(0), 'KB,', felder.length, 'Felder');
