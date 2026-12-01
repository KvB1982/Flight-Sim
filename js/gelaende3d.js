// Flugsimulator – das Alpenvorland in 3D: Gelände, Seen, Flüsse, Autobahnen, Städte.
// Das Gelände ist viel zu groß, um es überall fein zu zeichnen. Deshalb wandert es mit dem Flugzeug mit:
// Sieben Tücher liegen ineinander. Das innerste ist fein (ein Punkt alle 40 m) und klein, jedes weitere ist doppelt so grob
// und doppelt so groß. So sieht man nah jeden Hügel und fern noch die Alpen, mit immer gleich vielen Dreiecken.
import { parkBei } from './stadt.js';
import { bodenHoehe, bodenArt, bodenFlaeche, artVon, seeBei, flussUfer, SEEN, FLUESSE, STRASSEN, ORTE, NN } from './region.js';

const THREE = window.THREE;
const M = 96, N = M + 1;                       // ein Tuch hat 96 × 96 Kästchen (mehr Punkte = schärfere Berge in der Ferne)
const FEIN = 40, STUFEN = 7;                   // feinstes Tuch: 40 m, gröbstes: 2,5 km je Kästchen (reicht bis 120 km weit)
const bruch = v => v - Math.floor(v);
const wirr = (a, b) => bruch(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);       // fester „Zufall“ für einen Ort

// Farben je Bodenart (unter einem Fluss: dunkles Ufer-Grün – das Wasser selbst ist ein eigenes Band, siehe baueBaender).
// Farben je Bodenart. Aus der Nähe malt das Malprogramm unten Felder, Wald und Gärten darüber;
// diese Farben sieht man nur von weit weg (dann mischen sie sich wie im echten Blick aus großer Höhe).
const FARBE = { see: 0x34689c, fluss: 0x3a5530, ort: 0x77746f, park: 0x3a5a24, dorf: 0x6f7a58, wald: 0x284a23, feld: 0x6b7c3d, alm: 0x5f7a45, fels: 0x77746d, schnee: 0xe9edf2, ufer: 0x33502a };
for (const k in FARBE) FARBE[k] = new THREE.Color(FARBE[k]);
function naechsteStadt(x, z) { let b = null, bd = Infinity; for (const o of ORTE) { const d = Math.hypot(x - o.x, z - o.z) - o.r; if (d < bd) { bd = d; b = o; } } return b; }
export function bodenFarbe(x, z, h, c, art = bodenArt(x, z, h)) {
  c.copy(FARBE[art]);
  // in der Stadt: in der Mitte grau (Straßen, Plätze), nach außen immer mehr Gärten; kleine Städte haben mehr Grün
  if (art === 'ort') { const o = naechsteStadt(x, z); if (o) { const ab = Math.hypot(x - o.x, z - o.z) / o.r; c.lerp(FARBE.dorf, Math.min(0.9, 0.25 + Math.max(0, (ab - 0.3) * 1.5) + (o.gross === 1 ? 0.3 : o.gross === 2 ? 0.15 : 0))); } }
  // am Ufer wächst dichtes Grün (Auwald, Gebüsch)
  if (art !== 'see' && art !== 'fluss' && art !== 'ort') { const fl = flussUfer(x, z); if (fl < 70) c.lerp(FARBE.ufer, 0.55 * (1 - Math.max(0, fl) / 70)); }
  const hell = 0.92 + 0.16 * wirr(x * 0.37, z * 0.53);
  c.r *= hell; c.g *= hell; c.b *= hell;
  return c;
}
// Welche Muster malt das Malprogramm hier? [Flachland (Felder oder Wald je nach Wellen-Muster), Wald, Siedlung, nur Felder]
const MUSTER = { land: [1, 0, 0, 0], frei: [0, 0, 0, 1], bergwiese: [0, 0, 0, 1], bergwald: [0, 1, 0, 0], ort: [0, 0, 0.55, 0], park: [0, 0, 0, 0], dorf: [0, 0, 0.25, 0.75] };      // im Dorf meist Felder und Wiesen, dazwischen Gärten
const KEIN = [0, 0, 0, 0];

// ---------------------------------------------------------------- Das Malprogramm für den Boden
// Statt eines Bildes rechnet die Grafikkarte für jeden Bildpunkt aus, was dort liegt: Äcker in Streifen mit Fahrspuren,
// Wiesen, Raps, Mais, Feldraine zwischen den Äckern, Baumkronen im Wald, Gärten und Wege in den Dörfern.
// Alles hängt nur vom Ort ab (fester „Zufall“) – derselbe Acker sieht immer gleich aus. Von weit weg wird das Muster
// sanft weggeblendet, sonst flimmert es.
export const BODEN_GLSL = `
varying vec3 vWelt; varying vec4 vMuster; varying vec3 vNormW;
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float rausch(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
// genau wie waldFleck in region.js
float waldFleck(vec2 w) { return sin(w.x * 0.0011 + 1.0) * cos(w.y * 0.0009 - 2.0) + 0.7 * sin(w.x * 0.0037 + w.y * 0.0023) + 0.4 * sin(w.y * 0.0071 - w.x * 0.0043) + 0.07 * sin(w.x * 0.021 + 1.3) * cos(w.y * 0.019); }
// Ein Acker: Farbe je nach Frucht, Fahrspuren, Feldrain am Rand. fern = 0 (nah) … 1 (weit weg: nur noch die Grundfarbe)
vec3 acker(vec2 w, float fern) {
  vec2 blk = floor(w / 850.0);
  float ang = (h21(blk) - 0.5) * 1.3, ca = cos(ang), sa = sin(ang);
  vec2 l = w - blk * 850.0, q = vec2(ca * l.x - sa * l.y, sa * l.x + ca * l.y);
  float bw = mix(45.0, 150.0, h21(blk + 7.0)), bl = mix(180.0, 430.0, h21(blk + 3.0));
  float sx = floor(q.x / bw), off = h21(blk + vec2(sx * 1.7, 3.1)) * bl, sy = floor((q.y + off) / bl);
  vec2 id = vec2(sx, sy) + blk * 37.0; float r = h21(id), r2 = h21(id + 11.0);
  vec2 inn = vec2(q.x - sx * bw, q.y + off - sy * bl);
  vec3 c; float streif = 0.0, per = 5.0;
  if (r < 0.30) { c = mix(vec3(0.33, 0.52, 0.20), vec3(0.45, 0.60, 0.25), r2); streif = 0.06; per = 9.0; }          // Wiese, gemäht
  else if (r < 0.44) { c = vec3(0.24, 0.40, 0.14); streif = 0.12; per = 2.2; }                                     // Mais
  else if (r < 0.60) { c = mix(vec3(0.74, 0.66, 0.36), vec3(0.60, 0.64, 0.30), r2); streif = 0.07; per = 3.0; }      // Weizen, Gerste
  else if (r < 0.645) { c = vec3(0.78, 0.72, 0.20); streif = 0.05; per = 3.0; }                                    // Raps
  else if (r < 0.81) { c = mix(vec3(0.44, 0.33, 0.22), vec3(0.52, 0.41, 0.28), r2); streif = 0.16; per = 4.0; }      // gepflügter Acker
  else if (r < 0.90) { c = vec3(0.40, 0.55, 0.22); streif = 0.10; per = 6.0; }                                     // Grünland
  else { c = mix(vec3(0.52, 0.56, 0.27), vec3(0.62, 0.55, 0.32), r2); streif = 0.08; per = 3.5; }                    // Stoppelfeld
  // Fahrspuren längs des Ackers (verschwinden, sobald sie kleiner als ein Bildpunkt würden)
  float fw = fwidth(inn.x), s = abs(fract(inn.x / per) - 0.5) * 2.0;
  c *= 1.0 + streif * (s - 0.5) * 2.0 * clamp(1.0 - fw * 2.5 / per, 0.0, 1.0);
  // Flecken im Acker
  c *= 0.9 + 0.2 * mix(rausch(w / 23.0), 0.5, clamp(fw / 8.0, 0.0, 1.0));
  // Feldrain: ein schmaler Grasstreifen zwischen zwei Äckern, manchmal ein Feldweg
  float rand = min(min(inn.x, bw - inn.x), min(inn.y, bl - inn.y)), rw = fwidth(rand) + 0.001, breit = h21(id + 5.0) < 0.2 ? 4.0 : 2.2;
  float rm = (1.0 - smoothstep(breit - rw, breit + rw, rand)) * clamp(1.6 - rw / 2.0, 0.0, 1.0);
  c = mix(c, breit > 3.0 ? vec3(0.55, 0.50, 0.40) : vec3(0.28, 0.42, 0.18), rm);
  // Feldweg an der Grenze zweier Fluren (dort ändert sich die Richtung der Äcker)
  vec2 lb = abs(l - 425.0); float wr = 425.0 - max(lb.x, lb.y), ww = fwidth(wr) + 0.001;
  c = mix(c, vec3(0.58, 0.54, 0.45), (1.0 - smoothstep(3.0 - ww, 3.0 + ww, wr)) * clamp(1.6 - ww / 2.0, 0.0, 1.0));
  return mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 0.82);
}
// Die Frucht eines Ackers als Farbe (ohne Fahrspuren) – dieselben Farben wie in acker()
vec3 frucht(float r, float r2) {
  if (r < 0.30) return mix(vec3(0.33, 0.52, 0.20), vec3(0.45, 0.60, 0.25), r2);
  if (r < 0.44) return vec3(0.24, 0.40, 0.14);
  if (r < 0.60) return mix(vec3(0.74, 0.66, 0.36), vec3(0.60, 0.64, 0.30), r2);
  if (r < 0.645) return vec3(0.78, 0.72, 0.20);
  if (r < 0.81) return mix(vec3(0.44, 0.33, 0.22), vec3(0.52, 0.41, 0.28), r2);
  if (r < 0.90) return vec3(0.40, 0.55, 0.22);
  return mix(vec3(0.52, 0.56, 0.27), vec3(0.62, 0.55, 0.32), r2);
}
// Felder aus der Ferne: Die einzelnen Streifen sind dann kleiner als ein Bildpunkt und würden flimmern.
// Deshalb malen wir größere Flicken (gut 200 m, ganz weit weg die ganze Flur von 850 m) in der Farbe einer Frucht –
// so sieht man auch in 20 km noch den bunten Flickenteppich statt eines grünen Breis. fw = Meter je Bildpunkt
vec3 flur(vec2 w, float fw) {
  vec2 blk = floor(w / 850.0);
  float ang = (h21(blk) - 0.5) * 1.3, ca = cos(ang), sa = sin(ang);
  vec2 l = w - blk * 850.0, q = vec2(ca * l.x - sa * l.y, sa * l.x + ca * l.y);
  vec2 id = floor(q / vec2(140.0, 300.0)) + blk * 37.0;
  vec3 klein = frucht(h21(id + 0.37), h21(id + 11.0));
  vec3 gross = mix(frucht(h21(blk + 0.61), h21(blk + 5.0)), vec3(0.42, 0.50, 0.24), 0.35);
  vec3 c = mix(klein, gross, smoothstep(160.0, 420.0, fw));
  return mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 0.82);
}
vec3 waldKronen(vec2 w) {
  float fw = fwidth(w.x), n = mix(rausch(w / 7.0), 0.5, clamp(fw / 5.0, 0.0, 1.0)), m = rausch(w / 60.0);
  vec3 c = mix(vec3(0.12, 0.25, 0.11), vec3(0.20, 0.34, 0.14), m);     // Fichten dunkel, Laubbäume heller
  return c * (0.62 + 0.7 * n);
}
vec3 garten(vec2 w) {
  float fw = fwidth(w.x), n = mix(step(0.55, rausch(w / 13.0)), 0.45, clamp(fw / 7.0, 0.0, 1.0));
  return mix(vec3(0.30, 0.44, 0.20), vec3(0.50, 0.48, 0.44), n) * (0.9 + 0.2 * rausch(w / 5.0));
}
`;
export function bodenMaterial() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 muster; varying vec3 vWelt; varying vec4 vMuster; varying vec3 vNormW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWelt = (modelMatrix * vec4(position, 1.0)).xyz; vMuster = muster; vNormW = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + BODEN_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec2 w = vWelt.xz; float fw = length(fwidth(w)), fern = smoothstep(25.0, 110.0, fw);
        float weit = smoothstep(700.0, 2200.0, fw);        // erst ganz weit weg nur noch die Grundfarbe
        vec3 grund = diffuseColor.rgb, mus = vec3(0.0); vec4 muster = vMuster;
        muster.w *= 1.0 - smoothstep(950.0, 1150.0, vWelt.y + ${NN.toFixed(1)});   // hoch in den Bergen keine Äcker mehr, nur Bergwiese
        float summe = muster.x + muster.y + muster.z + muster.w;
        if (summe > 0.01 && weit < 0.999) {
          vec3 wald = waldKronen(w) * (1.0 + 0.25 * fern);      // von weit weg wirkt Wald etwas heller (Luft dazwischen)
          // nah die Äcker mit allen Streifen, weiter weg die Flicken aus flur()
          vec3 feld = fern < 0.01 ? acker(w, 0.0) : fern > 0.99 ? flur(w, fw) : mix(acker(w, fern), flur(w, fw), fern);
          if (vMuster.x > 0.01) { float f = waldFleck(w), rw = 0.5 * fwidth(f) + 0.002; /* schmaler Übergang: der Waldrand bleibt auch fern scharf */ mus += vMuster.x * mix(feld, wald, smoothstep(0.42 - rw, 0.42 + rw, f)); }
          if (vMuster.y > 0.01) mus += vMuster.y * wald;
          if (muster.w > 0.01) mus += muster.w * feld;
          mus = pow(mus, vec3(2.2));                       // die Farben oben sind wie im Malkasten (sRGB) geschrieben
          if (vMuster.z > 0.01) mus += vMuster.z * mix(pow(garten(w), vec3(2.2)), grund, 0.55);     // Siedlung: Gärten, Höfe, Wege
          diffuseColor.rgb = mix(grund, mus + grund * (1.0 - min(summe, 1.0)), (1.0 - weit) * min(summe, 1.0));
        }
        // Berge: Fels an steilen Hängen (mit Bändern wie Gesteinsschichten), darüber Schnee, wo es flach genug ist, dass er liegen bleibt
        float meer = vWelt.y + ${NN.toFixed(1)};
        if (meer > 850.0) {
          float steil = 1.0 - normalize(vNormW).y, fw2 = clamp(length(fwidth(w)) / 60.0, 0.0, 1.0);
          float n1 = mix(rausch(w / 35.0), 0.5, fw2), n2 = rausch(w / 260.0), schicht = 0.5 + 0.5 * sin(meer * 0.09 + n2 * 6.0);
          vec3 fels = pow(mix(vec3(0.46, 0.45, 0.42), vec3(0.62, 0.60, 0.56), n2) * (0.72 + 0.32 * n1) * (0.88 + 0.16 * schicht), vec3(2.2));
          // Höher oben wird die Wiese stumpfer, dazwischen dunkle Flecken aus Latschen (Bergkiefern)
          float hochOben = smoothstep(1250.0, 1750.0, meer + 150.0 * n2);
          diffuseColor.rgb = mix(diffuseColor.rgb, pow(vec3(0.45, 0.49, 0.35) * (0.85 + 0.3 * n1), vec3(2.2)), 0.7 * hochOben);
          float latschen = smoothstep(0.5, 0.75, mix(rausch(w / 14.0), 0.5, fw2) * 0.6 + n2 * 0.4) * hochOben * (1.0 - smoothstep(1900.0, 2150.0, meer));
          diffuseColor.rgb = mix(diffuseColor.rgb, pow(vec3(0.17, 0.25, 0.15), vec3(2.2)), 0.45 * latschen);
          float wieFels = smoothstep(0.16 + 0.10 * n2, 0.32 + 0.10 * n2, steil) * smoothstep(900.0, 1250.0, meer);
          wieFels = max(wieFels, smoothstep(1750.0, 2000.0, meer + 120.0 * n2) * smoothstep(0.05, 0.18, steil));
          diffuseColor.rgb = mix(diffuseColor.rgb, fels, wieFels);
          float linie = 2000.0 + 260.0 * rausch(w / 700.0) + 120.0 * n1;
          float schnee = smoothstep(linie - 60.0, linie + 90.0, meer) * (1.0 - smoothstep(0.28 + 0.15 * n1, 0.5 + 0.15 * n1, steil));
          schnee *= smoothstep(0.3, 0.55, rausch(w / 240.0) + (meer - 2350.0) / 700.0);    // Schneefelder mit Lücken, ganz oben überall
          schnee = max(schnee, smoothstep(2600.0, 2800.0, meer) * (1.0 - smoothstep(0.62, 0.8, steil)));
          diffuseColor.rgb = mix(diffuseColor.rgb, pow(vec3(0.93, 0.95, 0.98), vec3(2.2)) * (0.92 + 0.08 * n1), schnee);
        }
        diffuseColor.rgb *= 0.92 + 0.16 * rausch(w / 900.0);
      }`);
  };
  return mat;
}

class Tuch {
  constructor(nr, szene, mat) {
    this.nr = nr; this.s = FEIN * 2 ** nr; this.cx = NaN; this.cz = NaN; this.loch = '';
    const g = this.geo = new THREE.BufferGeometry();
    this.ort = new Float32Array(N * N * 3); this.farbe = new Float32Array(N * N * 3); this.norm = new Float32Array(N * N * 3); this.h = new Float32Array(N * N); this.muster = new Float32Array(N * N * 4);
    g.setAttribute('position', new THREE.BufferAttribute(this.ort, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.farbe, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.norm, 3)); g.setAttribute('muster', new THREE.BufferAttribute(this.muster, 4));
    // Das feinste Tuch ist ganz, alle anderen haben in der Mitte ein Loch (dort liegt das feinere Tuch)
    this.index = new Uint16Array((M * M - (nr ? (M / 2) * (M / 2) : 0)) * 6); g.setIndex(new THREE.BufferAttribute(this.index, 1));
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; szene.add(this.mesh);
  }
  // Mitte des Tuchs für diesen Ort: springt in ganzen Kästchen des nächstgröberen Tuchs, damit die Ränder genau aufeinander passen
  mitte(v) { return Math.round(v / (2 * this.s)) * 2 * this.s; }
  // neu ausrechnen (nur wenn sich die Mitte verschoben hat). fein = das nächstfeinere Tuch (für das Loch)
  stelle(x, z, fein, grob) {
    const cx = this.mitte(x), cz = this.mitte(z), s = this.s, c = new THREE.Color();
    let neu = false;
    if (cx !== this.cx || cz !== this.cz) {
      this.cx = cx; this.cz = cz; neu = true;
      const { ort, farbe, norm, h } = this;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] = bodenHoehe(cx + (i - M / 2) * s, cz + (j - M / 2) * s);
      // Am Rand hat das gröbere Tuch nur jeden zweiten Punkt. Damit kein Spalt klafft, liegen die Zwischenpunkte genau auf seiner Kante.
      if (grob) for (let k = 1; k < M; k += 2) {
        h[k] = (h[k - 1] + h[k + 1]) / 2; h[M * N + k] = (h[M * N + k - 1] + h[M * N + k + 1]) / 2;
        h[k * N] = (h[(k - 1) * N] + h[(k + 1) * N]) / 2; h[k * N + M] = (h[(k - 1) * N + M] + h[(k + 1) * N + M]) / 2;
      }
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const k = j * N + i, k3 = k * 3, wx = cx + (i - M / 2) * s, wz = cz + (j - M / 2) * s;
        ort[k3] = wx; ort[k3 + 1] = h[k] - 0.15; ort[k3 + 2] = wz;
        // Neigung aus den Nachbarn: daraus weiß das Licht, welche Hänge zur Sonne schauen
        const hx = (h[j * N + Math.min(M, i + 1)] - h[j * N + Math.max(0, i - 1)]) / ((Math.min(M, i + 1) - Math.max(0, i - 1)) * s);
        const hz = (h[Math.min(M, j + 1) * N + i] - h[Math.max(0, j - 1) * N + i]) / ((Math.min(M, j + 1) - Math.max(0, j - 1)) * s);
        const l = 1 / Math.hypot(hx, 1, hz); norm[k3] = -hx * l; norm[k3 + 1] = l; norm[k3 + 2] = -hz * l;
        let fl = bodenFlaeche(wx, wz, h[k]); if (fl === 'ort' && parkBei(wx, wz)) fl = 'park';
        bodenFarbe(wx, wz, h[k], c, artVon(fl, wx, wz)); farbe[k3] = c.r; farbe[k3 + 1] = c.g; farbe[k3 + 2] = c.b;
        this.muster.set(MUSTER[fl] || KEIN, k * 4);       // auch die groben Tücher: Felder und Wald sieht man bis zum Horizont
      }
      const g = this.geo; g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.attributes.normal.needsUpdate = true; g.attributes.muster.needsUpdate = true;
    }
    // das Loch: Wo liegt das feinere Tuch in meinen Kästchen?
    const li = fein ? M / 4 + (fein.cx - cx) / s : -1, lj = fein ? M / 4 + (fein.cz - cz) / s : -1, loch = li + ':' + lj;
    if (loch !== this.loch) {
      this.loch = loch; let n = 0; const ix = this.index;
      for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
        if (fein && i >= li && i < li + M / 2 && j >= lj && j < lj + M / 2) continue;
        const a = j * N + i, b = a + 1, d = a + N, e = d + 1;
        ix[n++] = a; ix[n++] = d; ix[n++] = b; ix[n++] = b; ix[n++] = d; ix[n++] = e;
      }
      this.geo.index.needsUpdate = true; this.geo.setDrawRange(0, n);
    }
    return neu;
  }
}

export class Gelaende {
  constructor(szene) {
    const mat = bodenMaterial();
    this.tuecher = []; for (let i = 0; i < STUFEN; i++) this.tuecher.push(new Tuch(i, szene, mat));
    this.dreiecke = this.tuecher.reduce((s, t) => s + t.index.length / 3, 0);
  }
  // jedes Bild: Tücher um diesen Ort legen. Vom feinen zum groben, damit jedes Loch zum feineren Tuch passt.
  schritt(x, z) {
    const T = this.tuecher;
    for (let i = 0; i < T.length; i++) T[i].stelle(x, z, i ? T[i - 1] : null, i < T.length - 1);
  }
}

// ---------------------------------------------------------------- Seen: flache blaue Scheiben in Form eines Ovals
export function baueSeen(szene) {
  const mat = new THREE.MeshLambertMaterial({ color: 0x34689c }), gr = new THREE.Group();
  for (const S of SEEN) {
    const g = new THREE.CircleGeometry(1, 56); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, mat); m.scale.set(S.b * 1.03, 1, S.a * 1.03); m.rotation.y = S.dreh; m.position.set(S.x, S.y, S.z); gr.add(m);
  }
  szene.add(gr); return gr;
}

// ---------------------------------------------------------------- Flüsse und Autobahnen: Bänder, die sich über das Gelände legen
export function baueBaender(szene) {
  const ort = [], idx = [], farbe = [], c = new THREE.Color();
  // ein Streifen von Punkt zu Punkt; links/rechts = Abstand der beiden Kanten von der Mittellinie (quer zur Fließrichtung)
  const streifen = (P, links, rechts, col, hoch) => {
    let vor = -1;
    for (let i = 0; i < P.length; i++) {
      const [x, z] = P[i], a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, qx = -(b[1] - a[1]) / l, qz = (b[0] - a[0]) / l;
      const lw = links(i), rw = rechts(i);
      if (seeBei(x, z) || lw + rw < 3) { vor = -1; continue; }                // im See braucht es kein Band
      const x1 = x + qx * lw, z1 = z + qz * lw, x2 = x - qx * rw, z2 = z - qz * rw;
      const y = Math.max(bodenHoehe(x, z), bodenHoehe(x1, z1), bodenHoehe(x2, z2)) + hoch, v = ort.length / 3, f = typeof col === 'function' ? col(i) : col;
      ort.push(x1, y, z1, x2, y, z2); farbe.push(f.r, f.g, f.b, f.r, f.g, f.b);
      if (vor >= 0) idx.push(vor, vor + 1, v, vor + 1, v + 1, v);
      vor = v;
    }
  };
  // Flüsse: Wasser grün-blau (Alpenflüsse sind trüb türkis), an den Innenseiten der Schleifen helle Kiesbänke
  const WASSER = { Isar: 0x3f7f86, Loisach: 0x3f7f86, Lech: 0x447b84, Inn: 0x5b7f7b, Amper: 0x48695c, Ammer: 0x48695c, Mangfall: 0x40727a };
  const KIES = new THREE.Color(0xb3ab98), w = new THREE.Color(), wh = new THREE.Color();
  for (const F of FLUESSE) {
    const P = F.p, h = F.breit / 2; w.set(WASSER[F.name] ?? 0x3f7480);
    // das Wasser ist an manchen Stellen heller (flach, schnell) – Farbe je Punkt leicht verschieden
    const farbeI = i => wh.copy(w).multiplyScalar(0.9 + 0.2 * wirr(P[i][0] * 0.01, P[i][1] * 0.01));
    streifen(P, () => h, () => h, farbeI, 1.2);
    streifen(P, i => h + Math.max(0, P[i][2] || 0) * F.breit * 0.9, () => 2 - h, KIES, 1.0);       // Kiesbank auf der einen Seite …
    streifen(P, () => 2 - h, i => h + Math.max(0, -(P[i][2] || 0)) * F.breit * 0.9, KIES, 1.0);    // … oder auf der anderen
  }
  for (const s of STRASSEN) {
    const P = []; for (let k = 1; k < s.p.length; k++) { const a = s.p[k - 1], b = s.p[k], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 200)); for (let i = 0; i < n; i++) P.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); }
    P.push(s.p[s.p.length - 1]); streifen(P, () => s.breit / 2, () => s.breit / 2, c.set(0x62666b).clone(), 2.0);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ort, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(farbe, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.frustumCulled = false; szene.add(m); return m;
}

export { NN };
