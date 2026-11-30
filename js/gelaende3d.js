// Flugsimulator – das Alpenvorland in 3D: Gelände, Seen, Flüsse, Autobahnen, Städte.
// Das Gelände ist viel zu groß, um es überall fein zu zeichnen. Deshalb wandert es mit dem Flugzeug mit:
// Acht Tücher liegen ineinander. Das innerste ist fein (ein Punkt alle 40 m) und klein, jedes weitere ist doppelt so grob
// und doppelt so groß. So sieht man nah jeden Hügel und fern noch die Alpen, mit immer gleich vielen Dreiecken.
import { bodenHoehe, bodenArt, bodenFlaeche, artVon, seeBei, flussNah, SEEN, FLUESSE, STRASSEN, ORTE, NN } from './region.js';

const THREE = window.THREE;
const M = 64, N = M + 1;                       // ein Tuch hat 64 × 64 Kästchen
const FEIN = 40, STUFEN = 8;                   // feinstes Tuch: 40 m, gröbstes: 5 km je Kästchen
const bruch = v => v - Math.floor(v);
const wirr = (a, b) => bruch(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);       // fester „Zufall“ für einen Ort

// Farben je Bodenart. Aus der Nähe malt das Malprogramm unten Felder, Wald und Gärten darüber;
// diese Farben sieht man nur von weit weg (dann mischen sie sich wie im echten Blick aus großer Höhe).
const FARBE = { see: 0x34689c, fluss: 0x4a80b4, ort: 0x8a837a, dorf: 0x6f7a58, wald: 0x284a23, feld: 0x6b7c3d, alm: 0x748f52, fels: 0x77746d, schnee: 0xe9edf2 };
for (const k in FARBE) FARBE[k] = new THREE.Color(FARBE[k]);
export function bodenFarbe(x, z, h, c, art = bodenArt(x, z, h)) {
  c.copy(FARBE[art]);
  // ein Fluss ist schmal: Nah dran färbt er das Ufer nur ein wenig
  if (art !== 'see' && art !== 'fluss') { const fl = flussNah(x, z); if (fl < 120) c.lerp(FARBE.fluss, 0.5 * (1 - fl / 120)); }
  const hell = 0.92 + 0.16 * wirr(x * 0.37, z * 0.53);
  c.r *= hell; c.g *= hell; c.b *= hell;
  return c;
}
// Welche Muster malt das Malprogramm hier? [Flachland (Felder oder Wald je nach Wellen-Muster), Wald, Siedlung, nur Felder]
const MUSTER = { land: [1, 0, 0, 0], frei: [0, 0, 0, 1], bergwiese: [0, 0, 0, 1], bergwald: [0, 1, 0, 0], ort: [0, 0, 1, 0], dorf: [0, 0, 0.25, 0.75] };      // im Dorf meist Felder und Wiesen, dazwischen Gärten
const KEIN = [0, 0, 0, 0];

// ---------------------------------------------------------------- Das Malprogramm für den Boden
// Statt eines Bildes rechnet die Grafikkarte für jeden Bildpunkt aus, was dort liegt: Äcker in Streifen mit Fahrspuren,
// Wiesen, Raps, Mais, Feldraine zwischen den Äckern, Baumkronen im Wald, Gärten und Wege in den Dörfern.
// Alles hängt nur vom Ort ab (fester „Zufall“) – derselbe Acker sieht immer gleich aus. Von weit weg wird das Muster
// sanft weggeblendet, sonst flimmert es.
export const BODEN_GLSL = `
varying vec3 vWelt; varying vec4 vMuster;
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
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 muster; varying vec3 vWelt; varying vec4 vMuster;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWelt = (modelMatrix * vec4(position, 1.0)).xyz; vMuster = muster;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + BODEN_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec2 w = vWelt.xz; float fern = smoothstep(25.0, 110.0, length(fwidth(w)));
        vec3 grund = diffuseColor.rgb, mus = vec3(0.0); float summe = vMuster.x + vMuster.y + vMuster.z + vMuster.w;
        if (summe > 0.01 && fern < 0.999) {
          vec3 wald = waldKronen(w);
          if (vMuster.x > 0.01) { float f = waldFleck(w), rw = fwidth(f) + 0.004; mus += vMuster.x * mix(acker(w, fern), wald, smoothstep(0.42 - rw, 0.42 + rw, f)); }
          if (vMuster.y > 0.01) mus += vMuster.y * wald;
          if (vMuster.w > 0.01) mus += vMuster.w * acker(w, fern);
          mus = pow(mus, vec3(2.2));                       // die Farben oben sind wie im Malkasten (sRGB) geschrieben
          if (vMuster.z > 0.01) mus += vMuster.z * mix(pow(garten(w), vec3(2.2)), grund, 0.55);     // Siedlung: Gärten, Höfe, Wege
          diffuseColor.rgb = mix(grund, mus + grund * (1.0 - min(summe, 1.0)), (1.0 - fern) * min(summe, 1.0));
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
        const fl = bodenFlaeche(wx, wz, h[k]);
        bodenFarbe(wx, wz, h[k], c, artVon(fl, wx, wz)); farbe[k3] = c.r; farbe[k3 + 1] = c.g; farbe[k3 + 2] = c.b;
        if (this.nr < 5) this.muster.set(MUSTER[fl] || KEIN, k * 4);       // die groben Tücher sind so weit weg, dass man kein Muster mehr sieht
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
  const band = (L, col, hoch, schritt) => {
    c.set(col);
    for (let k = 1; k < L.p.length; k++) {
      const a = L.p[k - 1], b = L.p[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / schritt)), qx = (b[1] - a[1]) / l * L.breit / 2, qz = -(b[0] - a[0]) / l * L.breit / 2;
      for (let i = 0; i <= n; i++) {
        const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n;
        if (seeBei(x, z)) { if (i < n) continue; }                              // im See braucht es kein Band
        const y = Math.max(bodenHoehe(x, z), bodenHoehe(x + qx, z + qz), bodenHoehe(x - qx, z - qz)) + hoch, v = ort.length / 3;
        ort.push(x + qx, y, z + qz, x - qx, y, z - qz); farbe.push(c.r, c.g, c.b, c.r, c.g, c.b);
        if (i < n && !seeBei(a[0] + (b[0] - a[0]) * (i + 1) / n, a[1] + (b[1] - a[1]) * (i + 1) / n)) idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      }
    }
  };
  for (const f of FLUESSE) band(f, 0x4f86b8, 1.2, 160);
  for (const s of STRASSEN) band(s, 0x62666b, 2.0, 200);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ort, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(farbe, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.frustumCulled = false; szene.add(m); return m;
}

// ---------------------------------------------------------------- Städte: Kirchturm je Stadt und die Wahrzeichen von München
// Die Häuser selbst baut js/landschaft.js (nur in der Nähe). Die Türme hier stehen immer – daran erkennt man eine Stadt schon von weitem.
export function baueOrte(szene) {
  const haus = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), ORTE.length + 3), Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), c = new THREE.Color();
  let n = 0;
  const kiste = (x, zz, w, h, l, farbe) => { Mx.compose(new THREE.Vector3(x, bodenHoehe(x, zz) + h / 2 - 0.5, zz), Q, new THREE.Vector3(w, h, l)); haus.setMatrixAt(n, Mx); c.set(farbe); haus.setColorAt(n, c); n++; };
  for (const o of ORTE) kiste(o.x, o.z, 9, 38 + o.gross * 10, 9, 0xe6e0d4);                     // Kirchturm
  // München: zwei Türme mit Hauben (Frauenkirche) und der Fernsehturm im Norden
  const mu = ORTE[0]; kiste(mu.x + 60, mu.z, 14, 98, 14, 0xa5563c); kiste(mu.x + 85, mu.z, 14, 98, 14, 0xa5563c); kiste(mu.x + 2600, mu.z + 4000, 9, 290, 9, 0xc9cdd2);
  haus.count = n; szene.add(haus); return haus;
}
export { NN };
