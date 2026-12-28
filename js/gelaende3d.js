// Flugsimulator – das Alpenvorland in 3D: Gelände, Seen, Flüsse, Autobahnen, Städte.
// Das Gelände ist viel zu groß, um es überall fein zu zeichnen. Deshalb wandert es mit dem Flugzeug mit:
// Sieben Tücher liegen ineinander. Das innerste ist fein (ein Punkt alle 40 m) und klein, jedes weitere ist doppelt so grob
// und doppelt so groß. So sieht man nah jeden Hügel und fern noch die Alpen, mit immer gleich vielen Dreiecken.
import { parkBei } from './stadt.js';
import { rauschTextur, mitWolkenSchatten } from './himmel.js';
import { imRasen, bodenHoehe, bodenArt, bodenFlaeche, artVon, seeBei, seeRand, flussUfer, SEEN, FLUESSE, STRASSEN, ORTE, NN } from './region.js';

const THREE = window.THREE;
const M = 96, N = M + 1;                       // ein Tuch hat 96 × 96 Kästchen (mehr Punkte = schärfere Berge in der Ferne)
const FEIN = 40, STUFEN = 7;                   // feinstes Tuch: 40 m, gröbstes: 2,5 km je Kästchen (reicht bis 120 km weit)
const bruch = v => v - Math.floor(v);
const wirr = (a, b) => bruch(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);       // fester „Zufall“ für einen Ort

// Farben je Bodenart (unter einem Fluss: dunkles Ufer-Grün – das Wasser selbst ist ein eigenes Band, siehe baueBaender).
// Farben je Bodenart. Aus der Nähe malt das Malprogramm unten Felder, Wald und Gärten darüber;
// diese Farben sieht man nur von weit weg (dann mischen sie sich wie im echten Blick aus großer Höhe).
const FARBE = { see: 0x4b5a3e, fluss: 0x3a5530, ort: 0x667449, park: 0x3a5a24, dorf: 0x687a4a, wald: 0x284a23, feld: 0x6b7c3d, alm: 0x5f7a45, fels: 0x77746d, schnee: 0xe9edf2, ufer: 0x33502a };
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
const MUSTER = { land: [1, 0, 0, 0], frei: [0, 0, 0, 1], bergwiese: [0, 0, 0, 1], bergwald: [0, 1, 0, 0], ort: [0, 0, 0.7, 0], park: [0, 0, 0, 0], rasen: [0, 0, 0, -1], dorf: [0, 0, 0.25, 0.75] };      // im Dorf meist Felder und Wiesen, dazwischen Gärten
const KEIN = [0, 0, 0, 0];

// ---------------------------------------------------------------- Das Malprogramm für den Boden
// Statt eines Bildes rechnet die Grafikkarte für jeden Bildpunkt aus, was dort liegt: Äcker in Streifen mit Fahrspuren,
// Wiesen, Raps, Mais, Feldraine zwischen den Äckern, Baumkronen im Wald, Gärten und Wege in den Dörfern.
// Alles hängt nur vom Ort ab (fester „Zufall“) – derselbe Acker sieht immer gleich aus. Von weit weg wird das Muster
// sanft weggeblendet, sonst flimmert es.
// ton(): Die Farben sind wie im Malkasten geschrieben. Die Grafikkarte rechnet das Licht ohne Umwandlung dazu,
// deshalb werden dunkle Farben hier vorher etwas abgedunkelt, so bleiben sie satt.
export const BODEN_GLSL = `
vec3 ton(vec3 c) { return pow(max(c, 0.0), vec3(1.30)) * 1.06; }
uniform sampler2D rauschB; vec3 bergNeigung = vec3(0.0);
varying vec3 vWelt; varying vec4 vMuster; varying vec3 vNormW;
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float rausch(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
// Wald: Wellen wie früher, aber verbogen und mit Rauschen am Rand – so werden die Waldränder unregelmäßig wie in echt.
// Genau dieselbe Rechnung steht als waldFleck in region.js (dort stehen danach die Bäume).
float waldFleck(vec2 w) {
  vec2 v = w + 900.0 * vec2(rausch(w / 2300.0) - 0.5, rausch(w / 2300.0 + vec2(31.0, 7.0)) - 0.5);
  float f = sin(v.x * 0.0011 + 1.0) * cos(v.y * 0.0009 - 2.0) + 0.5 * sin(v.x * 0.0037 + v.y * 0.0023);
  return 0.55 * f + 1.2 * (rausch(w / 3100.0) - 0.5) + 0.7 * (rausch(w / 950.0 + 5.0) - 0.5) + 0.3 * (rausch(w / 300.0) - 0.5) + 0.12 * (rausch(w / 75.0) - 0.5);
}
// Wie viel vom offenen Land ist Acker? Im Alpenvorland sind die meisten Flächen Wiesen und Weiden (Milchkühe).
// Erst im Norden Richtung Dachau, Freising und Augsburg gibt es mehr Äcker, am Alpenrand fast keine.
float ackerAnteil(vec2 w, float meer) {
  float a = clamp(0.16 + w.y / 65000.0, 0.02, 0.55) * (0.5 + rausch(w / 7000.0));
  return a * (1.0 - smoothstep(750.0, 950.0, meer));
}
const vec3 WIESE_A = vec3(0.33, 0.45, 0.20), WIESE_B = vec3(0.44, 0.53, 0.27), GEMAEHT = vec3(0.54, 0.58, 0.35);
const vec3 ACKER_MITTEL = vec3(0.446, 0.502, 0.266);     // so sieht ein Acker im Schnitt aus (gewogen wie unten)
// Die Frucht eines Ackers (etwas gedämpfte Farben, wie aus der Luft)
vec3 fruchtFarbe(float r) {
  if (r < 0.26) return vec3(0.27, 0.42, 0.17);     // Mais
  if (r < 0.50) return vec3(0.47, 0.55, 0.26);     // Getreide, noch grün
  if (r < 0.66) return vec3(0.64, 0.60, 0.40);     // Getreide, reif
  if (r < 0.82) return vec3(0.47, 0.40, 0.30);     // gepflügt
  if (r < 0.95) return vec3(0.40, 0.53, 0.24);     // Kleegras
  return vec3(0.66, 0.64, 0.32);                   // Raps
}
// Gras aus der Nähe: vier Lagen Rauschen, jede anders gedreht (sonst sähe man ein Karomuster)
float gras(vec2 w) {
  float a = texture2D(rauschB, mat2(0.80, 0.60, -0.60, 0.80) * w / 23.0).r, b = texture2D(rauschB, mat2(0.28, 0.96, -0.96, 0.28) * w / 9.1).r;
  float c = texture2D(rauschB, mat2(0.92, -0.39, 0.39, 0.92) * w / 3.7).g, d = texture2D(rauschB, mat2(0.53, 0.85, -0.85, 0.53) * w / 1.3).r;
  return (a - 0.45) * 0.22 + (b - 0.45) * 0.18 + (c - 0.55) * 0.16 + (d - 0.45) * 0.26;
}
// Flurstücke sind unregelmäßige Zellen von knapp einem halben Kilometer (kein Gitter!).
// Gibt zurück: xy = Kennung der Zelle, zw = wo der Bildpunkt von der Mitte der Zelle aus liegt (Meter); rand = Abstand zum Rand (Meter)
vec4 flurstueck(vec2 w, out float rand) {
  const float S = 470.0;
  vec2 p = (w + 170.0 * vec2(rausch(w / 1100.0) - 0.5, rausch(w / 1100.0 + vec2(13.0, 71.0)) - 0.5) + 45.0 * vec2(rausch(w / 190.0) - 0.5, rausch(w / 190.0 + vec2(3.0, 17.0)) - 0.5)) / S;
  vec2 i = floor(p), f = fract(p), id = vec2(0.0), r1 = vec2(0.0); float d1 = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)), r = g + 0.12 + 0.76 * vec2(h21(i + g), h21(i + g + vec2(5.3, 9.1))) - f; float d = dot(r, r);
    if (d < d1) { d1 = d; id = i + g; r1 = r; }
  }
  rand = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = id - i + vec2(float(x), float(y)), r = g + 0.12 + 0.76 * vec2(h21(i + g), h21(i + g + vec2(5.3, 9.1))) - f;
    if (dot(r - r1, r - r1) > 0.0001) rand = min(rand, dot(0.5 * (r1 + r), normalize(r - r1)));
  }
  rand *= S;
  return vec4(id, -r1 * S);
}
// Eine Linie (Hecke, Rain, Weg) mit weichem Rand; wird sie dünner als ein Bildpunkt, verblasst sie gleichmäßig statt zu flimmern
float linie(float d, float breit, float fw) { return (1.0 - smoothstep(breit - fw, breit + fw, d)) * min(1.0, breit / fw); }
// Offenes Land: Wiesen, Weiden und Äcker in Flurstücken, dazwischen Hecken, Raine und Feldwege.
// Von nah nach fern wird nichts umgeschaltet, sondern nur gemittelt: erst die Streifen zur Farbe ihres Flurstücks,
// dann die Flurstücke zur Farbe der Gegend. Deshalb gibt es keine sichtbaren Grenzen beim Wegfliegen.
vec3 offenesLand(vec2 w, float fw, float a) {
  vec3 wieseMittel = mix(mix(WIESE_A, WIESE_B, 0.5), GEMAEHT, 0.125);
  vec3 gegend = mix(wieseMittel, ACKER_MITTEL, a);
  float zf = smoothstep(110.0, 300.0, fw);
  if (zf > 0.999) return gegend;
  float rand; vec4 st = flurstueck(w, rand); vec2 id = st.xy;
  float ang = h21(id + 3.0) * 3.1416, ca = cos(ang), sa = sin(ang);
  vec2 q = vec2(ca * st.z - sa * st.w, sa * st.z + ca * st.w);
  float detail = clamp(1.0 - fw / 6.0, 0.0, 1.0);
  vec3 c, mittel;
  if (h21(id + 0.5) < a) {
    // Acker: Streifen in zwei Früchten, dazwischen ein schmaler Rain, im Acker Fahrspuren
    vec3 A = fruchtFarbe(h21(id + 1.7)), B = fruchtFarbe(h21(id + 2.9)); mittel = 0.5 * (A + B);
    float bw = mix(30.0, 100.0, h21(id + 4.0)), bl = mix(150.0, 420.0, h21(id + 6.0));
    float sx = floor(q.x / bw), off = h21(id + sx * 1.3) * bl, sy = floor((q.y + off) / bl);
    vec2 inn = vec2(q.x - sx * bw, q.y + off - sy * bl);
    c = h21(vec2(sx, sy) + id * 17.0) < 0.5 ? A : B;
    float per = mix(2.5, 6.0, h21(id + 8.0)), s = abs(fract(inn.x / per) - 0.5) * 2.0;
    c *= 1.0 + 0.16 * (s - 0.5) * clamp(1.0 - fw * 2.5 / per, 0.0, 1.0);
    c = mix(c, vec3(0.36, 0.48, 0.22), 0.6 * linie(min(min(inn.x, bw - inn.x), min(inn.y, bl - inn.y)), 1.2, fw));
    c = mix(c, mittel, smoothstep(0.25 * bw, 0.9 * bw, fw));
  } else {
    // Wiese oder Weide: ein paar breite Streifen in verschiedenen Grüntönen, manche frisch gemäht (heller, mit Mähspuren)
    vec3 grund = mix(WIESE_A, WIESE_B, h21(id + 4.4)); mittel = mix(grund, GEMAEHT, 0.125);
    float bw = mix(70.0, 230.0, h21(id + 5.0)), sx = floor(q.x / bw);
    float rs = h21(vec2(sx, 1.0) + id * 17.0), rs2 = h21(vec2(sx, 2.0) + id * 17.0);
    c = grund * (0.9 + 0.2 * rs);
    if (rs2 < 0.25) { c = mix(c, GEMAEHT, 0.5); c *= 1.0 + 0.06 * (step(0.5, fract(q.x / 3.0)) - 0.5) * detail; }
    c = mix(c, mittel, smoothstep(0.25 * bw, 0.9 * bw, fw));
  }
  c *= 0.93 + 0.14 * mix(rausch(w / 21.0), 0.5, clamp(fw / 8.0, 0.0, 1.0));
  // Am Rand des Flurstücks: Hecke mit Bäumen, Feldweg oder nur ein Rain
  float hecke = step(0.64, rausch(w / 380.0 + 4.0)), weg = step(0.74, rausch(w / 600.0 + 9.0)) * (1.0 - hecke);
  float hb = 1.2 + 3.2 * rausch(w / 35.0);
  vec3 heckeFarbe = vec3(0.22, 0.34, 0.16) * (0.75 + 0.5 * mix(0.5, rausch(w / 5.0), detail));
  c = mix(c, heckeFarbe, 0.85 * hecke * smoothstep(0.25, 0.4, rausch(w / 28.0 + 2.0)) * linie(rand, hb, fw));
  c = mix(c, vec3(0.60, 0.56, 0.47), weg * linie(rand, 1.6, fw));
  c = mix(c, vec3(0.40, 0.50, 0.25), (1.0 - hecke - weg) * 0.45 * linie(rand, 1.5, fw));
  // ganz nah: Grashalme, Klee und Erde (aus dem Rausch-Bild), sonst sähe der Boden beim Rollen wie glattes Papier aus
  if (fw < 1.5) {
    c *= 1.0 + gras(w) * (1.0 - smoothstep(0.3, 1.5, fw));
  }
  c = mix(c, gegend, zf);
  return mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 0.8);       // aus der Luft wirken die Farben etwas blasser
}
vec3 waldKronen(vec2 w) {
  float fw = fwidth(w.x), n = mix(rausch(w / 7.0), 0.5, clamp(fw / 5.0, 0.0, 1.0)), m = rausch(w / 60.0);
  vec3 c = mix(vec3(0.17, 0.28, 0.14), vec3(0.25, 0.37, 0.17), m);     // Fichten dunkel, Laubbäume heller
  return c * (0.62 + 0.7 * n) * (0.88 + 0.24 * rausch(w / 520.0));   /* auch von weit weg: hellere und dunklere Waldstücke */
}
// Flugplatz: gemähter Rasen mit breiten Mähbahnen, da und dort trockene Stellen
vec3 flugRasen(vec2 w, float fw) {
  float bahn = step(0.5, fract(dot(w, vec2(0.8, 0.6)) / 24.0)), nah = 1.0 - smoothstep(2.0, 9.0, fw);
  vec3 c = mix(vec3(0.39, 0.50, 0.25), vec3(0.50, 0.54, 0.32), smoothstep(0.35, 0.85, 0.6 * rausch(w / 190.0) + 0.4 * rausch(w / 47.0)));
  c *= 1.0 + 0.07 * (bahn - 0.5) * nah;
  return c * (1.0 + 0.85 * gras(w) * (1.0 - smoothstep(0.3, 1.5, fw)));
}
vec3 garten(vec2 w) {
  float fw = fwidth(w.x), n = mix(step(0.55, rausch(w / 13.0)), 0.45, clamp(fw / 7.0, 0.0, 1.0));
  return mix(vec3(0.33, 0.43, 0.24), vec3(0.47, 0.47, 0.41), n) * (0.9 + 0.2 * rausch(w / 5.0));
}
`;
export function bodenMaterial() {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = sh => {
    sh.uniforms.rauschB = { value: rauschTextur() };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 muster; varying vec3 vWelt; varying vec4 vMuster; varying vec3 vNormW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWelt = (modelMatrix * vec4(position, 1.0)).xyz; vMuster = muster; vNormW = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + BODEN_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec2 w = vWelt.xz; float fw = length(fwidth(w)), fern = smoothstep(25.0, 110.0, fw);
        float meer = vWelt.y + ${NN.toFixed(1)};
        vec3 grund = ton(diffuseColor.rgb); diffuseColor.rgb = grund; bergNeigung = vec3(0.0);
        float andere = vMuster.x + vMuster.y + vMuster.z, summe = andere + abs(vMuster.w);
        // Wald und Siedlung werden nicht weich überblendet, sondern an einer Grenze entschieden (mit glattem Rand von einem Bildpunkt).
        // Wo das Gelände von Flachland zu „nur Wiese“ oder Bergwald wechselt, wandert die Grenze – sie verschwimmt nicht.
        float inv = 1.0 / max(summe, 0.001), f = waldFleck(w) - 0.3;       // 0.3 = WALD_AB in region.js
        // Die Grenze zwischen den Gebieten (Flachland, Bergwald, nur Wiese, Dorf) bekommt ein Rauschen, sonst sähe man das Dreiecksgitter als gerade Kanten
        float kante = 0.5 + 0.6 * (rausch(w / 150.0) - 0.5) + 0.25 * (rausch(w / 38.0) - 0.5);
        float sw = max(min(f, 1.5 * (vMuster.x * inv - kante)), 1.5 * (vMuster.y * inv - kante));
        float rw = 0.7 * fwidth(sw) + 0.003, wm = smoothstep(-rw, rw, sw);
        float ss = vMuster.z * inv * 1.6 - 0.6 - 0.6 * (rausch(w / 170.0) - 0.5) - 0.2 * (rausch(w / 45.0) - 0.5);
        float rs = 0.7 * fwidth(ss) + 0.003, sm = smoothstep(-rs, rs, ss);
        if (summe > 0.01) {
          vec3 wald = mix(waldKronen(w), vec3(0.20,0.31,0.16), 0.5*fern);    // von weit weg wirkt Wald etwas heller (Luft dazwischen)
          vec3 land = wm < 0.999 && sm < 0.999 ? offenesLand(w, fw, ackerAnteil(w, meer)) : vec3(0.0);
          vec3 mus = ton(mix(land, wald, wm));             // die Farben oben sind wie im Malkasten (sRGB) geschrieben
          mus = mix(mus, mix(ton(garten(w)), grund, 0.55), sm);      // Siedlung: Gärten, Höfe, Wege
          float ra = -vMuster.w - andere + 0.35 * (rausch(w / 60.0) - 0.5), rr = 0.7 * fwidth(ra) + 0.003;
          mus = mix(mus, ton(flugRasen(w, fw)), smoothstep(-rr, rr, ra));
          diffuseColor.rgb = mix(grund, mus, min(summe * 5.0, 1.0));
        }
        // Berge: Das Gelände selbst ist grob. Rinnen, Rippen und Felsstufen kommen aus dem Rausch-Bild (blau und alpha = wie steil),
        // in vier Größen von 5 km bis 180 m. Sie kippen die Fläche ein wenig, dadurch fallen Licht und Schatten darauf.
        float bergig = smoothstep(780.0, 1300.0, meer) * smoothstep(0.015, 0.09, 1.0 - normalize(vNormW).y);
        if (bergig > 0.0) {
          vec2 wb = w + 260.0 * vec2(rausch(w / 900.0) - 0.5, rausch(w / 900.0 + 7.0) - 0.5);
          vec4 t1 = texture2D(rauschB, wb / 5200.0), t2 = texture2D(rauschB, wb.yx / 1700.0 + 0.3), t3 = texture2D(rauschB, wb / 560.0 + 0.6), t4 = texture2D(rauschB, wb.yx / 180.0);
          vec2 kipp = (t1.ba - 0.5) * 1.1 + (t2.ab - 0.5) * 1.2 + (t3.ba - 0.5) * 0.9 + (t4.ab - 0.5) * 0.6;
          float hochK = smoothstep(1000.0, 1900.0, meer), rinne = t1.g * 0.3 + t2.g * 0.35 + t3.g * 0.22 + t4.g * 0.13;      // 0 = Rinne, 1 = Rippe
          bergNeigung = vec3(-kipp.x, 0.0, -kipp.y) * bergig * mix(0.55, 1.25, hochK);
          vec3 nk = normalize(normalize(vNormW) + bergNeigung);
          float steil = 1.0 - nk.y, flach = 1.0 - normalize(vNormW).y;
          float n1 = t4.r * 0.5 + t3.r * 0.5, n2 = rausch(w / 260.0), schicht = 0.5 + 0.5 * sin(meer * 0.075 + n2 * 5.0 + t2.r * 9.0);
          float fw2 = smoothstep(15.0, 60.0, fw);
          vec3 fels = mix(vec3(0.42, 0.41, 0.39), vec3(0.63, 0.61, 0.57), smoothstep(0.3, 0.75, rinne)) * (0.80 + 0.40 * n1) * (0.93 + 0.12 * mix(schicht, 0.5, fw2));
          fels = mix(fels, vec3(0.52, 0.47, 0.39), 0.35 * smoothstep(0.55, 0.8, t2.r));                                      // rostbraune Stellen
          // Höher oben wird die Wiese stumpfer, dazwischen dunkle Flecken aus Latschen (Bergkiefern)
          float hochOben = smoothstep(1300.0, 1800.0, meer + 300.0 * (t2.r - 0.5));
          vec3 c = mix(diffuseColor.rgb, ton(vec3(0.44, 0.47, 0.31) * (0.80 + 0.4 * n1)), 0.85 * hochOben);
          float latschen = smoothstep(0.50, 0.62, t3.r * 0.6 + t2.r * 0.4) * hochOben * (1.0 - smoothstep(1850.0, 2150.0, meer));
          c = mix(c, ton(vec3(0.22, 0.30, 0.18)), 0.75 * latschen);
          // Fels: wo es steil ist; unten nur an echten Wänden, oben fast überall. Schutt sammelt sich hell in den Rinnen
          float ab = mix(0.36, 0.09, smoothstep(1150.0, 2150.0, meer + 260.0 * (t1.r - 0.5)));
          float wieFels = smoothstep(ab, ab + 0.10, 0.55 * steil + 0.45 * flach + 0.10 * (n1 - 0.5));
          float schutt = smoothstep(0.42, 0.30, rinne) * smoothstep(1500.0, 1900.0, meer) * smoothstep(0.05, 0.14, flach);
          c = mix(c, ton(vec3(0.60, 0.58, 0.54) * (0.88 + 0.24 * n1)), 0.7 * schutt);
          c = mix(c, ton(fels), wieFels);
          // Schnee: bleibt in Rinnen und auf flachen Stellen liegen, auf Rippen und steilen Wänden kommt der Fels durch
          float linie = 2150.0 + 350.0 * (t1.r - 0.5) - 260.0 * (0.5 - rinne) - 130.0 * nk.z;                                 // Nordhänge (+z) haben länger Schnee
          float schnee = smoothstep(linie - 40.0, linie + 160.0, meer - 1500.0 * max(0.0, steil - 0.20));
          c = mix(c, vec3(0.76, 0.80, 0.87) * (0.94 + 0.12 * n1), schnee);
          c *= 0.80 + 0.36 * smoothstep(0.2, 0.75, rinne);                                                                    // in den Rinnen ist es schattiger
          diffuseColor.rgb = mix(diffuseColor.rgb, c, smoothstep(0.0, 0.35, bergig));
        }
        diffuseColor.rgb = clamp(diffuseColor.rgb * (0.95 + 0.10 * rausch(w / 1300.0)), 0.0, 1.0);
      }`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(normal + (viewMatrix * vec4(bergNeigung, 0.0)).xyz);');
  };
  return mitWolkenSchatten(mat, 'boden');
}

class Tuch {
  constructor(nr, szene, mat) {
    this.nr = nr; this.s = FEIN * 2 ** nr; this.cx = NaN; this.cz = NaN; this.loch = '';
    const g = this.geo = new THREE.BufferGeometry();
    this.ort = new Float32Array(N * N * 3); this.farbe = new Float32Array(N * N * 3); this.norm = new Float32Array(N * N * 3); this.h = new Float32Array(N * N); this.muster = new Float32Array(N * N * 4);
    g.setAttribute('position', new THREE.BufferAttribute(this.ort, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.farbe, 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.norm, 3)); g.setAttribute('muster', new THREE.BufferAttribute(this.muster, 4));
    // Das feinste Tuch ist ganz, alle anderen haben in der Mitte ein Loch (dort liegt das feinere Tuch)
    this.index = new Uint16Array((M * M - (nr ? (M / 2) * (M / 2) : 0)) * 6); g.setIndex(new THREE.BufferAttribute(this.index, 1));
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.receiveShadow = nr < 3; szene.add(this.mesh);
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
        let fl = bodenFlaeche(wx, wz, h[k]); if (fl === 'ort' && parkBei(wx, wz)) fl = 'park'; else if (fl === 'frei' && imRasen(wx, wz)) fl = 'rasen';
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

// ---------------------------------------------------------------- Wasser: ein Malprogramm für Seen und Flüsse
// Wasser ist nicht einfach blau. Was man sieht, ist eine Mischung aus
//  • der Farbe des Wassers selbst: am Ufer flach und hell (man sieht fast den Grund), in der Mitte tief und dunkel,
//  • dem Himmel, der sich darin spiegelt – je flacher man darüber schaut, desto mehr (das heißt „Fresnel“),
//  • kleinen Wellen, die das Spiegelbild zerknittern, und dem Glitzern der Sonne darauf,
//  • Windflecken: Wo gerade kein Wind ist, liegt das Wasser glatt wie ein Spiegel, daneben ist es aufgeraut und dunkler.
// Am Ufer der Seen wächst Schilf, auf den Flüssen ziehen helle Strömungsstreifen flussabwärts.
// Jede Ecke trägt „wasser“ = (Meter bis zum Ufer, Fließrichtung x, Fließrichtung z, so viele Meter vom Ufer an ist es tief).
const WASSER_ZEIT = { value: 0 }, WASSER_AUGE = { value: new THREE.Vector3() };
// jedes Bild: Uhr für die Wellen und wo die Kamera ist (für Spiegelung und Glitzern)
export function wasserZeit(t, auge) { WASSER_ZEIT.value = t % 100000; if (auge) WASSER_AUGE.value.copy(auge); }
const WASSER_GLSL = `
uniform float zeit; uniform vec3 auge; varying vec3 vWelt; varying vec4 vWasser;
float wH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wR(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wH(i), wH(i + vec2(1.0, 0.0)), f.x), mix(wH(i + vec2(0.0, 1.0)), wH(i + vec2(1.0, 1.0)), f.x), f.y); }
vec3 lin(vec3 c) { return c; }                           // Farben unten sind wie im Malkasten geschrieben (das Spiel rechnet ohne Umwandlung)
vec3 wasserFarbe(vec3 tief) {
  vec2 w = vWelt.xz; float fw = length(fwidth(w));          // Meter je Bildpunkt: weit weg werden die kleinen Wellen weggelassen
  vec3 sonne = normalize(vec3(-0.5, 0.8, -0.4));
  vec3 v = normalize(auge - vWelt);
  float ufer = vWasser.x; vec2 fl = vWasser.yz; float fluss = step(0.5, length(fl));
  // Windflecken: große, langsam wandernde Flecken mit mehr oder weniger Wellen
  float wind = 0.65 * wR(w / 420.0 + vec2(zeit * 0.006, zeit * 0.002)) + 0.35 * wR(w / 110.0 - vec2(zeit * 0.01, 0.0));
  float rau = mix(0.15, 1.25, smoothstep(0.32, 0.72, wind));
  rau = mix(rau, 0.45 + 0.35 * wind, fluss);                 // Flüsse sind immer etwas bewegt
  // Wellen: sechs Wellenzüge aus verschiedenen Richtungen (der Wind kommt meist aus Westen), Länge 2,5 bis 30 m.
  // Die Steigung jeder Welle wird genau ausgerechnet – daraus wird die Richtung der Wasseroberfläche (die „Normale“).
  vec2 gr = vec2(0.0); float weg = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i), lam = 14.0 * pow(0.66, fi), wink = -0.9 + 0.36 * fi + 0.5 * sin(fi * 2.4);
    vec2 d = vec2(cos(wink), sin(wink));
    if (fluss > 0.5) d = normalize(mix(d, fl, 0.6));
    float k = 6.2832 / lam, an = 1.0 - smoothstep(lam * 0.04, lam * 0.15, fw);     // eine Welle braucht viele Bildpunkte, sonst flimmert sie
    float ph = dot(w, d) * k - zeit * sqrt(9.81 * k) + 5.0 * wR(w / (lam * 3.0) + fi * 7.0);
    float a = 0.075 * an;                           // Steilheit (Höhe mal k) ist bei allen Wellen ähnlich
    gr += d * a * cos(ph); weg += 1.0 - an;
  }
  gr *= rau;
  // Strömungsstreifen der Flüsse: langgezogene Flecken, die flussabwärts ziehen
  float streif = 0.0;
  if (fluss > 0.5) {
    vec2 q = vec2(dot(w, fl), dot(w, vec2(-fl.y, fl.x)));
    float an = 1.0 - smoothstep(3.0, 14.0, fw);
    streif = smoothstep(0.62, 0.9, wR(vec2(q.x / 45.0 - zeit * 0.035, q.y / 4.0))) * an;
    streif *= smoothstep(0.0, 6.0, ufer);
    gr += vec2(0.06 * streif);
  }
  vec3 n = normalize(vec3(-gr.x, 1.0, -gr.y));
  float nv = max(dot(n, v), 0.0), fres = 0.02 + 0.98 * pow(1.0 - nv, 5.0);
  // Himmel im Spiegelbild (oben blau, am Horizont hell), am Ufer spiegeln sich dunkel die Bäume
  vec3 r = reflect(-v, n);
  vec3 himmel = mix(lin(vec3(0.74, 0.83, 0.90)), lin(vec3(0.25, 0.50, 0.82)), smoothstep(0.0, 0.55, r.y));
  float baumSpiegel = (1.0 - smoothstep(0.02, 0.16, r.y)) * (1.0 - smoothstep(25.0, 220.0, ufer)) * (1.0 - fluss * 0.5);
  himmel = mix(himmel, lin(vec3(0.20, 0.27, 0.17)), 0.65 * baumSpiegel);
  // Farbe des Wassers: am Ufer flach (heller, grünlicher, man ahnt den Grund), in der Tiefe dunkel
  float t = smoothstep(0.0, vWasser.w, ufer + 40.0 * (wR(w / 90.0) - 0.5));
  vec3 flach = tief * 1.1 + lin(vec3(0.10, 0.12, 0.06));
  // ganz am Ufer schimmert der Grund durch: Sand, Kies und Algen, grünbraun und fleckig
  float grund = (1.0 - smoothstep(4.0, 55.0, ufer + 25.0 * (wR(w / 45.0) - 0.5))) * (1.0 - smoothstep(4.0, 12.0, fw) * 0.4);
  vec3 boden = lin(mix(vec3(0.33, 0.36, 0.24), vec3(0.50, 0.48, 0.34), wR(w / 18.0)));
  flach = mix(flach, boden, 0.75 * grund * (1.0 - 0.75 * fluss));          // Flüsse sind trüb: dort sieht man den Grund kaum
  vec3 koerper = mix(flach, tief * 0.78, t) * (0.9 + 0.1 * sonne.y * n.y);
  koerper *= 0.93 + 0.14 * wR(w / 240.0);                     // ein paar dunklere und hellere Stellen
  vec3 c = mix(koerper, himmel, fres);
  c = mix(c, c * 0.92 + lin(vec3(0.05, 0.06, 0.06)), smoothstep(0.6, 1.2, rau) * 0.5);      // aufgeraute Flecken sind matter
  // Glitzern der Sonne: scharf, wo die Wellen klein sind; weit weg ein breiter, weicher Schein
  vec3 hv = normalize(sonne + v);
  float fern = clamp(weg / 5.0, 0.0, 1.0);
  float glanz = pow(max(dot(n, hv), 0.0), mix(1400.0, 260.0, fern) / (0.6 + 0.6 * rau));
  c += vec3(1.0, 0.95, 0.85) * glanz * mix(4.0, 0.9, fern) * (0.5 + 0.5 * rau);
  // helle Strömungsstreifen (etwas Schaum und Licht)
  c = mix(c, lin(vec3(0.62, 0.70, 0.68)), 0.14 * streif);
  // Ufer: ein schmaler heller Rand (Kies, kleine Wellen am Strand)
  c = mix(c, lin(vec3(0.70, 0.68, 0.60)), (0.55 - 0.3 * fluss) * (1.0 - smoothstep(0.3, 2.2, ufer)) * (1.0 - smoothstep(4.0, 10.0, fw)));
  // Schilf am Ufer der Seen: Gürtel aus olivgrünen und strohgelben Halmen, nicht überall (Badestellen bleiben frei)
  if (fluss < 0.5) {
    float wo = wR(w / 140.0) * 0.7 + wR(w / 35.0) * 0.3, breit = 10.0 + 38.0 * smoothstep(0.45, 0.85, wo);
    float schilf = (1.0 - smoothstep(breit * 0.6, breit, ufer + 3.0 * (wR(w / 6.0) - 0.5))) * smoothstep(0.36, 0.5, wo);
    float halm = mix(wR(w / 1.6), 0.5, smoothstep(0.5, 3.0, fw));
    vec3 gelb = lin(mix(vec3(0.36, 0.40, 0.20), vec3(0.62, 0.58, 0.36), halm * (0.4 + 0.6 * wR(w / 25.0))));
    c = mix(c, gelb, schilf);
  }
  return c;
}`;
function wasserMaterial() {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.zeit = WASSER_ZEIT; sh.uniforms.auge = WASSER_AUGE;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 wasser; varying vec3 vWelt; varying vec4 vWasser;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWelt = (modelMatrix * vec4(position, 1.0)).xyz; vWasser = wasser;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + WASSER_GLSL)
      .replace('#include <output_fragment>', 'outgoingLight = wasserFarbe(diffuseColor.rgb);\n#include <output_fragment>');
  };
  return mat;
}
let WASSER_MAT = null;
const wasserMat = () => WASSER_MAT || (WASSER_MAT = wasserMaterial());

// ---------------------------------------------------------------- Seen: Wasserfläche in Ringen von der Mitte zum Ufer
// Das Ufer folgt seeRand (Buchten und Landzungen), genau wie das Gelände in region.js.
// Farbe je See: Alpenseen sind tief und grün-blau, kleine Moorseen eher dunkel.
const SEE_FARBE = { Walchensee: 0x1f6f80, Kochelsee: 0x2a6870, Tegernsee: 0x255f78, Schliersee: 0x2a5f6c, Riegsee: 0x34594c, Staffelsee: 0x2f5a58, Forggensee: 0x3a7a86, Simssee: 0x33605c };
export function baueSeen(szene) {
  const pos = [], farbe = [], wasser = [], idx = [], c = new THREE.Color();
  const RINGE = [0, 0.3, 0.55, 0.72, 0.84, 0.91, 0.95, 0.975, 0.99, 1];
  for (const S of SEEN) {
    const N = Math.max(64, Math.min(256, Math.round((S.a + S.b) / 60))), cs = Math.cos(S.dreh), sn = Math.sin(S.dreh), kurz = Math.min(S.a, S.b);
    c.set(SEE_FARBE[S.name] ?? 0x2a5f78);
    const tief = Math.min(260, kurz * 0.15);                 // so weit vom Ufer an wird das Wasser dunkel
    const start = pos.length / 3;
    for (let ri = 0; ri < RINGE.length; ri++) {
      const rr = RINGE[ri], n = ri === 0 ? 1 : N;
      for (let k = 0; k < n; k++) {
        const w = k / N * Math.PI * 2, rand = seeRand(S, w), u = Math.cos(w) * rr * rand * S.a, v = Math.sin(w) * rr * rand * S.b;
        // (u, v) im See → Welt (umgekehrt zu seeMass in region.js)
        pos.push(S.x + u * sn + v * cs, S.y, S.z + u * cs - v * sn);
        farbe.push(c.r, c.g, c.b);
        wasser.push((1 - rr) * kurz * rand, 0, 0, tief);
      }
    }
    // Dreiecke: Mitte → erster Ring, dann Ring für Ring
    for (let k = 0; k < N; k++) idx.push(start, start + 1 + (k + 1) % N, start + 1 + k);
    for (let ri = 1; ri < RINGE.length - 1; ri++) {
      const a0 = start + 1 + (ri - 1) * N, b0 = a0 + N;
      for (let k = 0; k < N; k++) { const k1 = (k + 1) % N; idx.push(a0 + k, a0 + k1, b0 + k, a0 + k1, b0 + k1, b0 + k); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(farbe, 3)); g.setAttribute('wasser', new THREE.Float32BufferAttribute(wasser, 4)); g.setIndex(idx);
  const m = new THREE.Mesh(g, wasserMat()); m.frustumCulled = false; szene.add(m); return m;
}

// Flusswasser: grün-blau (Alpenflüsse sind trüb türkis)
const WASSER = { Isar: 0x3f7f86, Loisach: 0x3f7f86, Lech: 0x447b84, Inn: 0x5b7f7b, Amper: 0x48695c, Ammer: 0x48695c, Mangfall: 0x40727a };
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
  const KIES = new THREE.Color(0xb3ab98);
  for (const F of FLUESSE) {
    const P = F.p, h = F.breit / 2;               // das Wasser selbst baut baueFlusswasser
    streifen(P, i => h + Math.max(0, P[i][2] || 0) * F.breit * 0.9, () => 2 - h, KIES, 1.0);       // Kiesbank auf der einen Seite …
    streifen(P, () => 2 - h, i => h + Math.max(0, -(P[i][2] || 0)) * F.breit * 0.9, KIES, 1.0);    // … oder auf der anderen
  }
  for (const s of STRASSEN) {
    const P = []; for (let k = 1; k < s.p.length; k++) { const a = s.p[k - 1], b = s.p[k], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 200)); for (let i = 0; i < n; i++) P.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); }
    P.push(s.p[s.p.length - 1]); streifen(P, () => s.breit / 2, () => s.breit / 2, c.set(0x6c6e70).clone(), 2.0);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ort, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(farbe, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.frustumCulled = false; szene.add(m);
  szene.add(baueFlusswasser());
  return m;
}

// Das Wasser der Flüsse: je Punkt drei Ecken quer (Ufer – Mitte – Ufer), damit das Malprogramm weiß, wie weit es zum Ufer ist.
// Die Punkte laufen flussabwärts (von der Quelle zur Mündung) – daraus kommt die Fließrichtung.
function baueFlusswasser() {
  const pos = [], farbe = [], wasser = [], idx = [], w = new THREE.Color();
  for (const F of FLUESSE) {
    const P = F.p, h = F.breit / 2; w.set(WASSER[F.name] ?? 0x3f7480);
    let vor = -1;
    for (let i = 0; i < P.length; i++) {
      const [x, z] = P[i], a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, qx = -dz, qz = dx;
      if (seeBei(x, z)) { vor = -1; continue; }
      const x1 = x + qx * h, z1 = z + qz * h, x2 = x - qx * h, z2 = z - qz * h;
      const y = Math.max(bodenHoehe(x, z), bodenHoehe(x1, z1), bodenHoehe(x2, z2)) + 1.2, v = pos.length / 3;
      const hell = 0.9 + 0.2 * wirr(x * 0.01, z * 0.01);
      pos.push(x1, y, z1, x, y, z, x2, y, z2);
      for (let k = 0; k < 3; k++) farbe.push(w.r * hell, w.g * hell, w.b * hell);
      wasser.push(0, dx, dz, h * 0.8, h, dx, dz, h * 0.8, 0, dx, dz, h * 0.8);
      if (vor >= 0) idx.push(vor, vor + 1, v, vor + 1, v + 1, v, vor + 1, vor + 2, v + 1, vor + 2, v + 2, v + 1);
      vor = v;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(farbe, 3)); g.setAttribute('wasser', new THREE.Float32BufferAttribute(wasser, 4)); g.setIndex(idx);
  const m = new THREE.Mesh(g, wasserMat()); m.frustumCulled = false; return m;
}

export { NN };
