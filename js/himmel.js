// Flugsimulator – Himmel, Sonne, Wolken und Luft (seit 28.12.2026). Alles rechnet die Grafikkarte mit eigenen Malprogrammen.
//
//  • Luft: Je weiter etwas weg ist, desto mehr Luft liegt dazwischen. Zuerst wird es bläulich, dann so hell wie der Horizont.
//    Oben ist die Luft dünner: Aus großer Höhe sieht man weiter. Das gilt für alles in der Welt (DUNST_GLSL).
//  • Himmel: oben tiefblau, am Horizont hell, rund um die Sonne ein Schein, dazu dünne Schleierwolken ganz oben.
//  • Haufenwolken: Jede Wolke besteht aus 14 bis 40 weichen „Wattebäuschen“. Jeder ist nur ein Viereck, das zur Kamera schaut;
//    ein Rausch-Bild frisst seinen Rand an, deshalb sieht man keine Kugeln mehr.
//  • Wolkenschatten: Aus den Wolken wird ein Bild von oben gemalt. Wo es dunkel ist, liegt am Boden Schatten.
const THREE = window.THREE;
const zufall = saat => () => { saat = (saat * 1664525 + 1013904223) >>> 0; return saat / 4294967296; };

// Licht je Tageszeit. sonne = Richtung ZUR Sonne (+x = Westen, +y = oben, +z = Norden), schein = wie stark die Sonne im Himmel leuchtet
export const LICHT = {
  tag: { sonne: [-0.5, 0.8, -0.4], sonneFarbe: 0xfff1d8, sonneStark: 0.92, himmelFarbe: 0xd6e6fb, bodenFarbe: 0x75705f, himmelStark: 0.62,
    zenit: 0x2f6cbc, horizont: 0xbcd3e6, glut: 0xfff4dc, schein: 1, wolkeHell: 0xfffdf8, wolkeDunkel: 0x98a6ba, schatten: 0.42 },
  abend: { sonne: [0.86, 0.2, -0.46], sonneFarbe: 0xffa868, sonneStark: 1.05, himmelFarbe: 0xa9b6de, bodenFarbe: 0x6a5650, himmelStark: 0.85,
    zenit: 0x3d5a94, horizont: 0xe6b496, glut: 0xffa050, schein: 1.5, wolkeHell: 0xffd0a4, wolkeDunkel: 0x76708e, schatten: 0 },
  nacht: { sonne: [-0.5, 0.8, -0.4], sonneFarbe: 0xe4ecff, sonneStark: 0.6, himmelFarbe: 0xd6e6fb, bodenFarbe: 0x75705f, himmelStark: 0.55,
    zenit: 0x2f5fa8, horizont: 0xa8bfd8, glut: 0x000000, schein: 0, wolkeHell: 0xd8e0ec, wolkeDunkel: 0x98a6ba, schatten: 0 }
};

// ---------------------------------------------------------------- Rausch-Bild: weiche Flecken in vielen Größen, das sich nahtlos wiederholt
// rot = weiche Flecken, grün = spitze Kämme (umgeklappte Wellen), blau und alpha = wie steil die Kämme nach rechts und nach oben ansteigen
let RAUSCH = null;
export function rauschTextur() {
  if (RAUSCH) return RAUSCH;
  const G = 256, weich = new Float32Array(G * G), kamm = new Float32Array(G * G), z = zufall(4242);
  // Gradienten-Rauschen („Perlin“): In jeder Ecke eines Gitters steckt ein Pfeil, dazwischen wird weich gemischt.
  // Sechs Gitter von grob (4 Kästchen) bis fein (128) liegen übereinander, jedes feinere halb so stark.
  let staerke = 1;
  const pfeile = n => { const w = Float32Array.from({ length: n * n }, () => z() * 6.2832); return [w.map(Math.cos), w.map(Math.sin)]; };
  for (let n = 4; n <= 128; n *= 2) {
    const A = pfeile(n), B = pfeile(n), s = G / n;
    for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
      const px = (x + 0.5) / s, py = (y + 0.5) / s, i = Math.floor(px), j = Math.floor(py), a = px - i, b = py - j, i1 = (i + 1) % n, j1 = (j + 1) % n;
      const u = a * a * a * (a * (a * 6 - 15) + 10), v = b * b * b * (b * (b * 6 - 15) + 10);
      const misch = ([X, Y]) => { const e = (q, l, da, db) => X[l * n + q] * da + Y[l * n + q] * db;
        return (e(i, j, a, b) * (1 - u) + e(i1, j, a - 1, b) * u) * (1 - v) + (e(i, j1, a, b - 1) * (1 - u) + e(i1, j1, a - 1, b - 1) * u) * v; };
      weich[y * G + x] += staerke * misch(A); kamm[y * G + x] += staerke * (1 - Math.min(1, 2.2 * Math.abs(misch(B))));
    }
    staerke *= 0.52;
  }
  // auf 0…1 strecken, damit das Rauschen den ganzen Bereich nutzt
  const strecke = f => { let a = Infinity, b = -Infinity; for (const v of f) { a = Math.min(a, v); b = Math.max(b, v); } for (let k = 0; k < f.length; k++) f[k] = (f[k] - a) / (b - a); };
  strecke(weich); strecke(kamm);
  const D = new Uint8Array(G * G * 4), byte = v => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    const k = y * G + x, dx = kamm[y * G + (x + 1) % G] - kamm[y * G + (x + G - 1) % G], dy = kamm[((y + 1) % G) * G + x] - kamm[((y + G - 1) % G) * G + x];
    D[k * 4] = byte(weich[k]); D[k * 4 + 1] = byte(kamm[k]); D[k * 4 + 2] = byte(0.5 + dx * 2.5); D[k * 4 + 3] = byte(0.5 + dy * 2.5);
  }
  const t = new THREE.DataTexture(D, G, G, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return (RAUSCH = t);
}

// ---------------------------------------------------------------- Luft: ersetzt den einfachen Nebel von three.js in allen Malprogrammen
// Bei klarer Sicht (fogFar groß) zählt die Luft unterwegs (unten dicht, oben dünn). Bei schlechtem Wetter gilt die Sicht aus wetterbild.js.
const KLAR_AB = 80000, LUFT_WEIT = 36000, LUFT_HOCH = 1900;
const DUNST_GLSL = `
  float luftAnteil(vec3 weg, float augeY, float tiefe, float nah, float weit) {
    float f = smoothstep(nah, weit, tiefe);
    if (weit > ${KLAR_AB}.0) {
      float lang = length(weg), dy = clamp(weg.y / ${LUFT_HOCH}.0, -6.0, 6.0);
      float mittel = abs(dy) < 0.01 ? 1.0 - 0.5 * dy : (1.0 - exp(-dy)) / dy;
      f = max(f, 1.0 - exp(-lang / ${LUFT_WEIT}.0 * exp(-clamp(augeY / ${LUFT_HOCH}.0, -0.5, 4.0)) * mittel));
    }
    return f;
  }`;
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vLuft;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vFogDepth = -mvPosition.z; vLuft = mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vLuft;\n #ifdef FOG_EXP2\n uniform float fogDensity;\n #else\n uniform float fogNear; uniform float fogFar;\n' + DUNST_GLSL + '\n #endif\n#endif';
// viewMatrix rückwärts: aus „von der Kamera aus gesehen“ wird die Richtung in der Welt, und wie hoch die Kamera ist.
// Dazwischen liegende Luft färbt zuerst bläulich, erst ganz weit weg wird es so hell wie der Horizont.
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
  #ifdef FOG_EXP2
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth));
  #else
    float luftF = luftAnteil(vLuft * mat3(viewMatrix), -dot(viewMatrix[1].xyz, viewMatrix[3].xyz), vFogDepth, fogNear, fogFar);
    vec3 luftFarbe = fogFar > ${KLAR_AB}.0 ? mix(fogColor * vec3(0.76, 0.86, 0.96), fogColor, smoothstep(0.2, 0.95, luftF)) : fogColor;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, luftFarbe, luftF);
  #endif
#endif`;

// ---------------------------------------------------------------- Wolkenschatten: für alles, was auf dem Boden liegt oder steht
export const FELD = 70000;                         // die Wolken wiederholen sich alle 70 km
const SCHATTEN = { bild: { value: null }, stark: { value: 0 }, weg: { value: new THREE.Vector2() } };
// hängt den Wolkenschatten an ein Material von three.js. name = muss für jedes Malprogramm anders sein (sonst verwechselt three.js sie)
export function mitWolkenSchatten(mat, name) {
  const vorher = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => {
    if (vorher) vorher.call(mat, s, r);
    s.uniforms.wsBild = SCHATTEN.bild; s.uniforms.wsStark = SCHATTEN.stark; s.uniforms.wsWeg = SCHATTEN.weg;
    s.vertexShader = 'varying vec2 vWs; uniform vec2 wsWeg;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\n { vec4 wsP = modelMatrix * vec4(transformed, 1.0); vWs = (wsP.xz + wsWeg * (1600.0 - wsP.y)) / ${FELD}.0; }`);
    s.fragmentShader = 'varying vec2 vWs; uniform sampler2D wsBild; uniform float wsStark;\n' + s.fragmentShader.replace('#include <output_fragment>', 'outgoingLight *= 1.0 - wsStark * texture2D(wsBild, vWs).r * vec3(1.0, 0.94, 0.84);\n#include <output_fragment>');
  };
  mat.customProgramCacheKey = () => 'ws_' + name;
  return mat;
}

// ---------------------------------------------------------------- Der Himmel
export class Himmel {
  constructor(szene) {
    const U = this.uni = { sonne: { value: new THREE.Vector3() }, zenit: { value: new THREE.Color() }, horizont: { value: new THREE.Color() }, glut: { value: new THREE.Color() }, schein: { value: 1 },
      rausch: { value: rauschTextur() }, wolkeHell: { value: new THREE.Color() }, wolkeDunkel: { value: new THREE.Color() } };
    this.kugel = new THREE.Mesh(new THREE.SphereGeometry(120000, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: U,
      vertexShader: 'varying vec3 vR; void main() { vR = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 sonne, zenit, horizont, glut; uniform float schein; uniform sampler2D rausch; varying vec3 vR;
        void main() {
          vec3 r = normalize(vR); float y = max(r.y, 0.0), s = max(dot(r, sonne), 0.0);
          vec3 c = mix(horizont, zenit, 1.0 - exp(-3.2 * y - 1.5 * y * y));
          // Schleierwolken (Zirren): lang gezogene, dünne Streifen in 9 km Höhe
          vec2 p = r.xz / (r.y + 0.12);
          float zug = texture2D(rausch, p * vec2(0.05, 0.17) + 0.3).r, fein = texture2D(rausch, p * vec2(0.16, 0.7) + zug * 0.25).r, wo = texture2D(rausch, p * 0.035 + 0.71).r;
          float zirren = smoothstep(0.42, 0.95, zug * 0.55 + fein * 0.55) * smoothstep(0.35, 0.7, wo) * smoothstep(0.03, 0.3, r.y);
          c = mix(c, mix(vec3(1.0), glut, 0.35), 0.42 * zirren * step(0.01, schein));
          // Schein um die Sonne: weit und schwach, nah und hell, dazu die Scheibe selbst; tief am Horizont glüht er breiter
          c += glut * schein * (0.10 * pow(s, 6.0) + 0.16 * pow(s, 40.0) + 0.45 * pow(s, 600.0)) * (1.0 - 0.4 * y);
          c = mix(c, vec3(1.0, 0.98, 0.92), min(1.0, schein) * smoothstep(0.99988, 0.99994, s));
          // ein Hauch Korn, damit der weiche Verlauf keine Streifen zeigt
          c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
          gl_FragColor = vec4(c, 1.0);
        }` }));
    this.kugel.frustumCulled = false; this.kugel.renderOrder = -10; szene.add(this.kugel);
    this.wolken = new Wolken(szene, U);
  }
  // zeit = 'tag' | 'abend' | 'nacht'; licht = { himmel, sonne } aus welt.js; decke = true unter einer geschlossenen Wolkendecke (dann keine Schatten)
  setze(zeit, licht, decke) {
    const L = this.L = LICHT[zeit] || LICHT.tag, U = this.uni;
    U.sonne.value.set(...L.sonne).normalize(); U.zenit.value.set(L.zenit); U.horizont.value.set(L.horizont); U.glut.value.set(L.glut); U.schein.value = L.schein;
    U.wolkeHell.value.set(L.wolkeHell); U.wolkeDunkel.value.set(L.wolkeDunkel);
    SCHATTEN.stark.value = decke ? 0 : L.schatten; SCHATTEN.weg.value.set(L.sonne[0] / L.sonne[1], L.sonne[2] / L.sonne[1]);
    if (licht) { licht.sonne.position.set(...L.sonne); licht.sonne.color.set(L.sonneFarbe); licht.himmel.color.set(L.himmelFarbe); licht.himmel.groundColor.set(L.bodenFarbe); }
  }
}

// ---------------------------------------------------------------- Haufenwolken
const WOLKEN = 80;
class Wolken {
  constructor(szene, U) {
    const z = zufall(31), B = this.baelle = [];
    for (let i = 0; i < WOLKEN; i++) {
      const cx = (z() - 0.5) * FELD, cz = (z() - 0.5) * FELD, unten = 1300 + z() * 500, breit = 500 + Math.pow(z(), 1.8) * 2300, tief = breit * (0.55 + 0.35 * z());
      const w = z() * Math.PI, ca = Math.cos(w), sa = Math.sin(w), n = Math.min(40, 12 + Math.floor(breit / 85)), hoch = breit * (0.24 + 0.22 * z()), hell = 0.95 + 0.05 * z();
      // zwei bis vier Türme: dort quillt die Wolke höher
      const tuerme = Array.from({ length: 2 + Math.floor(z() * 3) }, () => [(z() - 0.5) * 0.7, (z() - 0.5) * 0.6, 0.55 + 0.45 * z()]);
      for (let k = 0; k < n; k++) {
        const a = z() * Math.PI * 2, ab = Math.sqrt(z()), u = Math.cos(a) * ab * 0.5, v = Math.sin(a) * ab * 0.5;
        let h = 0; for (const [tu, tv, th] of tuerme) h = Math.max(h, th * Math.exp(-((u - tu) ** 2 + (v - tv) ** 2) * 11));
        h = Math.max(0.12, h * (1 - ab * 0.35));
        const r = breit * (0.13 + 0.09 * z()) * (0.75 + 0.5 * h), y = unten + r * 0.35 + hoch * h * Math.pow(z(), 0.7);
        const ox = u * breit, oz = v * tief;
        B.push({ x: cx + ox * ca - oz * sa, z: cz + ox * sa + oz * ca, y, r, unten, hoch: hoch + r * 0.8, hell, saat: z(), cx, cz, breit });
      }
    }
    const geo = new THREE.InstancedBufferGeometry(), n = B.length; this.n = n;
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.ort = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.daten = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.mitte = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    geo.setAttribute('ort', this.ort); geo.setAttribute('daten', this.daten); geo.setAttribute('mitte', this.mitte); geo.instanceCount = n;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: U,
      // ort = Mitte und Halbmesser des Wattebauschs; daten = Unterseite, Dicke, Helligkeit, Zufall; mitte = [x, z, Breite] der ganzen Wolke
      vertexShader: `attribute vec4 ort, daten; attribute vec3 mitte; varying vec2 vP; varying vec3 vWelt, vR, vO, vV, vLage; varying vec4 vD; varying float vWeit;
        void main() {
          vec3 zu = cameraPosition - ort.xyz; float d = length(zu); vec3 v = zu / max(d, 1.0);
          vec3 re = normalize(cross(vec3(0.0, 1.0, 0.0), v)), ob = cross(v, re);         // Viereck schaut zur Kamera, „oben“ bleibt oben (auch in der Kurve)
          vWeit = smoothstep(ort.w * 0.4, ort.w * 1.3, d) * (1.0 - smoothstep(29000.0, 34500.0, d));
          vec3 p = ort.xyz + (re * position.x + ob * position.y) * ort.w * 1.25;
          vP = position.xy * 1.25; vWelt = p; vR = re; vO = ob; vV = v; vD = daten;
          vLage = vec3((ort.x - mitte.x) / mitte.z, (ort.y - daten.x) / daten.y, (ort.z - mitte.y) / mitte.z) * 1.6;
          gl_Position = vWeit < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `uniform sampler2D rausch; uniform vec3 sonne, wolkeHell, wolkeDunkel, horizont, glut; uniform float schein;
        varying vec2 vP; varying vec3 vWelt, vR, vO, vV, vLage; varying vec4 vD; varying float vWeit;
        void main() {
          float r = length(vP); if (r > 1.25) discard;
          float dr = vD.w * 6.28, cd = cos(dr), sd = sin(dr);                              // jeder Bausch dreht das Rauschen anders, sonst sähe man Streifen
          vec2 q = mat2(cd, sd, -sd, cd) * vP * 0.2 + vec2(vD.w * 7.3, vD.w * 3.1);
          vec4 g = texture2D(rausch, q); float fein = texture2D(rausch, q * 3.7 + 0.4).g;
          float dicht = 1.0 - r + (g.r - 0.5) * 0.95 + (fein - 0.55) * 0.32;
          float a = smoothstep(0.06, 0.5, dicht);
          float hoch = (vWelt.y - vD.x) / vD.y;
          a *= smoothstep(-0.05, 0.10, hoch + (g.r - 0.5) * 0.10);                       // flache Unterseite, etwas ausgefranst
          a *= vWeit; if (a < 0.01) discard;
          // Richtung der Oberfläche: Kugel, vom Rauschen verbeult; dazu, auf welcher Seite der ganzen Wolke man ist
          vec2 b = vP * 0.75 + mat2(cd, -sd, sd, cd) * (g.ba - 0.5) * 1.15;
          vec3 n = normalize(vR * b.x + vO * b.y + vV * sqrt(max(0.05, 1.0 - dot(b, b))));
          float licht = 0.5 + 0.34 * dot(n, sonne) + 0.30 * dot(vLage - vec3(0.0, 0.45, 0.0), sonne) + (fein - 0.5) * 0.22;
          licht *= mix(0.62, 1.0, smoothstep(0.0, 0.42, hoch));                           // unten kommt weniger Licht an
          vec3 c = mix(wolkeDunkel, wolkeHell, smoothstep(0.22, 0.72, licht)) * vD.z;
          c += glut * schein * 0.35 * pow(max(dot(-vV, sonne), 0.0), 8.0) * (1.0 - a);    // Silberrand gegen die Sonne
          float d = length(cameraPosition - vWelt); c = mix(c, horizont, 0.85 * (1.0 - exp(-d / 26000.0)));
          gl_FragColor = vec4(c, a);
        }` });
    const m = this.mesh = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 2; szene.add(m);
    this.bei = null; this.stelle(0, 0); this.maleSchatten();
  }
  // Wolken an die Kamera heranholen und von hinten nach vorn sortieren (durchsichtige Dinge müssen hinten zuerst gemalt werden).
  // Eine Wolke bleibt dabei immer ganz: Nur ihre Mitte entscheidet, auf welcher Seite sie steht.
  stelle(x, z, y = 1000) {
    if (this.bei && Math.hypot(x - this.bei[0], z - this.bei[1], y - this.bei[2]) < 200) return;
    this.bei = [x, z, y];
    const liste = this.baelle.map(b => { const wx = FELD * Math.round((x - b.cx) / FELD), wz = FELD * Math.round((z - b.cz) / FELD); return { b, wx, wz, d: (b.x + wx - x) ** 2 + (b.z + wz - z) ** 2 + (b.y - y) ** 2 }; }).sort((p, q) => q.d - p.d);
    const O = this.ort.array, D = this.daten.array, C = this.mitte.array;
    liste.forEach(({ b, wx, wz }, i) => { O.set([b.x + wx, b.y, b.z + wz, b.r], i * 4); D.set([b.unten, b.hoch, b.hell, b.saat], i * 4); C.set([b.cx + wx, b.cz + wz, b.breit], i * 3); });
    this.ort.needsUpdate = this.daten.needsUpdate = this.mitte.needsUpdate = true;
  }
  // Schattenbild: die Wolken von oben, 1024 Bildpunkte für 70 km (weiche Ränder, wie Schatten aus großer Höhe)
  maleSchatten() {
    const G = 1024, c = document.createElement('canvas'); c.width = c.height = G; const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, G, G);
    for (const b of this.baelle) {
      const x = b.x / FELD * G, y = b.z / FELD * G, r = b.r / FELD * G * 1.25;
      for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
        const px = ((x % G) + G) % G + dx * G, py = ((y % G) + G) % G + dy * G; if (px < -r || py < -r || px > G + r || py > G + r) continue;
        const v = g.createRadialGradient(px, py, 0, px, py, r); v.addColorStop(0, 'rgba(255,255,255,0.7)'); v.addColorStop(0.55, 'rgba(255,255,255,0.45)'); v.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = v; g.fillRect(px - r, py - r, 2 * r, 2 * r);
      }
    }
    const t = new THREE.CanvasTexture(c); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; SCHATTEN.bild.value = t;
  }
}

// ---------------------------------------------------------------- Schlagschatten: Flugzeug, Häuser und Bäume werfen Schatten auf den Boden
// Die Grafikkarte malt dafür die Gegend einmal aus Sicht der Sonne. Das geht nur für ein begrenztes Quadrat, deshalb wandert es mit
// der Kamera mit: am Boden klein und scharf, in der Luft größer und gröber. Hoch oben, nachts und unter Wolken gibt es keine.
export class Schlagschatten {
  constructor(renderer, szene, sonne) {
    this.schwach = navigator.maxTouchPoints > 1; this.bild = 0; this.ort = ''; renderer.shadowMap.autoUpdate = false;
    this.r = renderer; this.sonne = sonne; this.an = false; this.stufe = 0; this.v = new THREE.Vector3();
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // iPad und iPhone haben schwächere Grafik: dort ein Viertel so viele Schattenpunkte
    const S = sonne.shadow, fein = this.schwach ? 1024 : 2048; S.mapSize.set(fein, fein); S.camera.near = 10; S.camera.far = 3000;
    szene.add(sonne.target);
  }
  // y = Höhe der Kamera über dem Boden, bodenY = Höhe des Bodens; erlaubt = Tag und klare Sicht
  schritt(kamera, y, bodenY, richtung, erlaubt) {
    const an = erlaubt && y < (this.schwach ? 350 : 900), L = this.sonne; if (an !== this.an) { this.an = an; L.castShadow = an; }
    if (!an) { L.position.copy(richtung); L.target.position.set(0, 0, 0); return; }
    const halb = [90, 180, 360, 720, 1100][y < 12 ? 0 : y < 60 ? 1 : y < 200 ? 2 : y < 500 ? 3 : 4], C = L.shadow.camera;
    if (this.stufe !== halb) { this.stufe = halb; C.left = C.bottom = -halb; C.right = C.top = halb; C.updateProjectionMatrix(); L.shadow.bias = -halb / 900 / 3000; L.shadow.normalBias = halb / 2000; }
    // Das Quadrat liegt vor der Kamera und springt in ganzen Kästchen weiter, sonst würden die Schattenränder flimmern
    kamera.getWorldDirection(this.v); const l = Math.hypot(this.v.x, this.v.z) || 1, k = halb / 16;
    const x = Math.round((kamera.position.x + this.v.x / l * halb * 0.7) / k) * k, z = Math.round((kamera.position.z + this.v.z / l * halb * 0.7) / k) * k;
    L.target.position.set(x, Math.round(bodenY), z); L.position.copy(richtung).multiplyScalar(1500).add(L.target.position);
    // In der Luft stehen Bäume und Häuser still: Das Schattenbild wird nur neu gemalt, wenn das Quadrat weiterspringt, sonst jedes sechste Bild.
    // Am Boden bewegt sich der eigene Schatten dicht vor den Augen, deshalb dort jedes Bild.
    const ort = x + ':' + z + ':' + halb; this.bild++;
    if (y < 60 || ort !== this.ort || this.bild % 6 === 0) { this.ort = ort; this.r.shadowMap.needsUpdate = true; }
  }
}
