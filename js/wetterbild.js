// Flugsimulator – Wetter und Tageszeit in 3D (Stufe 5, seit 07.12.2026): Wolkendecke, Sicht, Nebel in der Wolke, Nacht,
// Lichter an Bahnen und Anflug, Lichter der Städte und Dörfer, Sterne. Die Zahlen dazu stehen in wetter.js.
//
// Wie die Nacht gemacht ist: Über das fertige Bild wird eine Scheibe gelegt, die jeden Bildpunkt mit einer dunklen Farbe
// malnimmt (ZEITEN.dunkel). Danach kommen die Lichter – die werden NICHT dunkler, deshalb leuchten sie.
// Die Lichter sind Punkte (THREE.Points) mit einem eigenen Malprogramm: rund, je Punkt eine Farbe und Größe,
// in der Ferne und im Dunst schwächer. Manche Lichter leuchten nur in eine Richtung (grün zum Anflug, rot zur Bahn).
import { PLAETZE, ORTE, doerfer } from './region.js';
import { bodenHoehe } from './platz.js';
import { ZEITEN, wolkenDecke } from './wetter.js';
import { rauschTextur } from './himmel.js';
import { NachtLicht, rollPunkte } from './nachtlicht.js';

const THREE = window.THREE;
const zufall = saat => () => { saat = (saat * 1664525 + 1013904223) >>> 0; return saat / 4294967296; };

const SCHICHT = 220000, KACHEL = 4000;          // die Wolkenschicht ist 220 km groß und wandert in Schritten von 4 km mit der Kamera mit
const UNTEN_FARBE = 0x9aa3ad, IN_WOLKE = 0xc6ccd3;
const IN_WOLKE_SICHT = 55;                     // so weit sieht man in der Wolke (Meter)
const LICHTER_AB_SICHT = 8000;                 // bei schlechter Sicht brennen die Bahnlichter auch am Tag
const ANFLUG_LANG = 720, ANFLUG_KLEIN = 420;   // so lang ist die Lichterreihe vor der Bahn (große Plätze / Lerchenfeld)

// Malprogramm der Wolkendecke: Flecken in vier Größen (0,9 bis 40 km), damit sich kein Muster wiederholt und nichts flimmert.
// Von unten: graue Bäuche und hellere Lücken. Von oben: ein Wolkenmeer mit Hügeln, die Sonnenseite weiß, die andere bläulich.
function deckenMaterial(oben, luft) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { rausch: { value: rauschTextur() }, dunst: { value: new THREE.Color() }, weit: { value: 95000 }, sonne: luft.uni.sonne, hell: luft.uni.wolkeHell, dunkel: luft.uni.wolkeDunkel },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D rausch; uniform vec3 dunst, sonne, hell, dunkel; uniform float weit; varying vec3 vW;
      float hoehe(vec2 p) { return 0.45 * texture2D(rausch, p / 41000.0).r + 0.32 * texture2D(rausch, p / 11300.0 + 0.37).r + 0.16 * texture2D(rausch, p / 3700.0 + 0.11).g + 0.09 * texture2D(rausch, p / 900.0).r; }
      void main() {
        vec2 p = vW.xz; float d = length(cameraPosition - vW), h = hoehe(p);
        ${oben ? `float h2 = hoehe(p + sonne.xz * 260.0);
        float licht = clamp(0.72 + (h - h2) * 5.0 + (h - 0.5) * 0.9, 0.0, 1.0);
        vec3 c = mix(dunkel * 1.12, hell, licht);` : `vec3 c = mix(vec3(0.43, 0.46, 0.51), vec3(0.70, 0.73, 0.77), smoothstep(0.30, 0.68, h));`}
        c = mix(c, dunst, 1.0 - exp(-pow(d / (weit * ${oben ? '0.42' : '0.5'}), 1.5)));
        gl_FragColor = vec4(c, 1.0);
      }` });
}

// Malprogramm der Lichter
const LICHT_VS = `
  attribute vec3 farbe; attribute float groesse; attribute vec3 richtung;
  uniform float verhaeltnis, weit, nah; uniform vec3 auge;
  varying vec3 vFarbe; varying float vStark;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec3 zuMir = auge - wp.xyz; float d = length(zuMir);
    float stark = 1.0 - smoothstep(nah, weit, d);                 // im Dunst und in der Ferne schwächer
    if (dot(richtung, richtung) > 0.0) stark *= smoothstep(-0.15, 0.35, dot(normalize(zuMir), normalize((modelMatrix * vec4(richtung, 0.0)).xyz)));
    vFarbe = farbe; vStark = stark;
    vec4 mv = viewMatrix * wp; gl_Position = projectionMatrix * mv;
    gl_PointSize = stark <= 0.001 ? 0.0 : clamp(groesse * 1400.0 / d, 2.6, 22.0) * verhaeltnis;
  }`;
const LICHT_FS = `
  varying vec3 vFarbe; varying float vStark;
  void main() {
    vec2 p = gl_PointCoord - 0.5; float r = length(p) * 2.0;
    float a = (1.0 - smoothstep(0.35, 1.0, r)) * vStark;
    if (a < 0.01) discard;
    gl_FragColor = vec4(vFarbe * (1.3 - r * 0.5), a);
  }`;

function lichterForm(punkte, uniforms) {
  const n = punkte.length, pos = new Float32Array(n * 3), farbe = new Float32Array(n * 3), gr = new Float32Array(n), ri = new Float32Array(n * 3), c = new THREE.Color();
  punkte.forEach((p, i) => {
    pos.set([p.x, p.y, p.z], i * 3); c.set(p.farbe); farbe.set([c.r, c.g, c.b], i * 3); gr[i] = p.groesse; if (p.richtung) ri.set(p.richtung, i * 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('farbe', new THREE.BufferAttribute(farbe, 3));
  g.setAttribute('groesse', new THREE.BufferAttribute(gr, 1)); g.setAttribute('richtung', new THREE.BufferAttribute(ri, 3));
  const m = new THREE.ShaderMaterial({ vertexShader: LICHT_VS, fragmentShader: LICHT_FS, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 60; return p;
}

export class WetterBild {
  constructor(welt) {
    this.welt = welt; const sz = welt.szene;
    this.uni = { verhaeltnis: { value: 1 }, weit: { value: 60000 }, nah: { value: 20000 }, auge: { value: new THREE.Vector3() } };
    this.sternUni = { verhaeltnis: { value: 1 }, weit: { value: 1e9 }, nah: { value: 1e9 }, auge: { value: new THREE.Vector3() } };
    // die Wolkenschicht: unten grau (man sieht sie von unten), oben weiß (man sieht sie von oben)
    const flach = oben => {
      const geo = new THREE.PlaneGeometry(SCHICHT, SCHICHT); geo.rotateX(oben ? -Math.PI / 2 : Math.PI / 2);
      const m = new THREE.Mesh(geo, deckenMaterial(oben, welt.luft));
      m.frustumCulled = false; m.visible = false; sz.add(m); return m;
    };
    this.unten = flach(false);
    this.oben = flach(true);
    // die dunkle Scheibe über dem ganzen Bild
    this.dunkel = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { farbe: { value: new THREE.Color(1, 1, 1) } },
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform vec3 farbe; void main() { gl_FragColor = vec4(farbe, 1.0); }',
      transparent: true, depthTest: false, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor
    }));
    this.dunkel.frustumCulled = false; this.dunkel.renderOrder = 50; this.dunkel.visible = false; sz.add(this.dunkel);
    this.boden = new NachtLicht(welt, this.dunkel);      // Scheinwerfer und Masten: wo Licht auf den Boden fällt
    // Lampen an Rollwegen und Vorfeldern (nur aus der Nähe zu sehen)
    this.rollUni = { verhaeltnis: { value: 1 }, weit: { value: 6000 }, nah: { value: 2500 }, auge: { value: new THREE.Vector3() } };
    this.rollLichter = lichterForm(rollPunkte(), this.rollUni); this.rollLichter.visible = false; sz.add(this.rollLichter);
    // Lichter
    this.bahnLichter = lichterForm(this.bahnPunkte(), this.uni); this.bahnLichter.visible = false; sz.add(this.bahnLichter);
    this.ortLichter = lichterForm(this.ortPunkte(), this.uni); this.ortLichter.visible = false; sz.add(this.ortLichter);
    this.sterne = lichterForm(this.sternPunkte(), this.sternUni); this.sterne.visible = false; welt.himmel.add(this.sterne);
    this.setze(null, 0, 'tag');
  }

  // Bahnlichter aller Plätze mit fester Bahn: Rand weiß alle 60 m, Schwelle grün (zum Anflug hin), Ende rot (zur Bahn hin),
  // vor der Bahn eine Lichterreihe mit Querbalken (Anflug-Befeuerung) – an den großen Plätzen und in Lerchenfeld an beiden Enden.
  bahnPunkte() {
    const pkt = [];
    for (const B of PLAETZE) {
      if (B.belag === 'gras') continue;
      const c = Math.cos(B.kurs), s = Math.sin(B.kurs);
      // Platz-Maß (x links der Mittellinie, z entlang der Bahn) → Welt. Vorwärts entlang der Bahn ist (−sin k, cos k), links ist (cos k, sin k).
      const welt = (lx, lz) => [B.x + lx * c - lz * s, B.z + lx * s + lz * c];
      const vor = [-s, 0, c], zurueck = [s, 0, -c];
      const bahnen = [{ x: 0, z: 0, lang: B.lang, breit: B.breit }]; if (B.bahn2) bahnen.push(B.bahn2);
      const setze = (lx, lz, farbe, groesse, richtung, ausBoden) => {
        const [x, z] = welt(lx, lz); pkt.push({ x, z, y: (ausBoden ? bodenHoehe(x, z) : B.hoehe) + 0.8, farbe, groesse, richtung });
      };
      const anflugLichter = B.gross || B.id === 'lerchenfeld';
      for (const b of bahnen) {
        for (let zz = 0; zz <= b.lang + 0.1; zz += 60) for (const sx of [-1, 1]) setze(b.x + sx * (b.breit / 2 + 1.5), b.z + zz, 0xfff3d6, 1.6);
        for (let i = 0; i < 9; i++) {
          const lx = b.x - b.breit / 2 + 1 + i * (b.breit - 2) / 8;
          setze(lx, b.z - 2, 0x3dff7a, 2, zurueck); setze(lx, b.z - 2, 0xff3020, 2, vor);                     // Anfang
          setze(lx, b.z + b.lang + 2, 0x3dff7a, 2, vor); setze(lx, b.z + b.lang + 2, 0xff3020, 2, zurueck);   // Ende
        }
        if (!anflugLichter) continue;
        const lang = B.gross ? ANFLUG_LANG : ANFLUG_KLEIN;
        for (const ende of [0, 1]) {
          const z0 = ende ? b.z + b.lang : b.z, weg = ende ? 1 : -1, richtung = ende ? vor : zurueck;
          for (let d = 30; d <= lang; d += 30) for (let i = -2; i <= 2; i++) setze(b.x + i * 1.2, z0 + weg * d, 0xfff8e8, 2.4, richtung, true);
          for (let i = -7; i <= 7; i++) if (Math.abs(i) > 2) setze(b.x + i * 2, z0 + weg * 300, 0xfff8e8, 2.4, richtung, true);   // Querbalken bei 300 m
        }
      }
    }
    return pkt;
  }

  // Lichter der Städte und Dörfer: viele gelbliche Punkte, in der Mitte dichter
  ortPunkte() {
    const pkt = [], z = zufall(77), farben = [0xffd28a, 0xffc070, 0xffe7b8, 0xfff2d8];
    const streue = (x0, z0, r, n, gr) => {
      for (let i = 0; i < n; i++) {
        const w = z() * 2 * Math.PI, d = r * Math.pow(z(), 0.75), x = x0 + Math.cos(w) * d, zz = z0 + Math.sin(w) * d;
        pkt.push({ x, z: zz, y: bodenHoehe(x, zz) + 6, farbe: farben[Math.floor(z() * farben.length)], groesse: gr * (0.7 + z() * 0.6) });
      }
    };
    for (const o of ORTE) streue(o.x, o.z, o.r, Math.min(8000, Math.round(o.r * o.r / 9000)), 1.3);
    for (const d of doerfer()) streue(d.x, d.z, d.r || 150, d.weiler ? 3 : Math.max(4, Math.min(20, Math.round((d.r || 200) / 18))), 1.1);
    return pkt;
  }

  sternPunkte() {
    const pkt = [], z = zufall(3);
    for (let i = 0; i < 1500; i++) {
      const w = z() * 2 * Math.PI, hoch = Math.asin(0.04 + z() * 0.96), R = 100000;
      const hell = 0.35 + z() * z() * 0.65, f = new THREE.Color(hell, hell, Math.min(1, hell * 1.08));
      pkt.push({ x: Math.cos(w) * Math.cos(hoch) * R, y: Math.sin(hoch) * R, z: Math.sin(w) * Math.cos(hoch) * R, farbe: f.getHex(), groesse: 1e-9 });
    }
    return pkt;
  }

  // Wetter und Tageszeit für einen Flug festlegen. w = Wetter (atmosphaere.js), basis = Höhe des Startplatzes, zeit = 'tag' | 'abend' | 'nacht'
  setze(w, basis = 0, zeit = 'tag') {
    this.w = w; this.decke = wolkenDecke(w, basis); this.sicht = w && w.sicht ? w.sicht : null; this.zeit = ZEITEN[zeit] ? zeit : 'tag';
    const Z = ZEITEN[this.zeit];
    this.dunkel.material.uniforms.farbe.value.setRGB(...Z.dunkel); this.dunkel.visible = this.zeit !== 'tag';
    this.lichterAn = Z.lichter || (this.sicht !== null && this.sicht < LICHTER_AB_SICHT) || !!this.decke;
    this.orteAn = Z.orte > 0;
    if (this.decke) { this.unten.position.y = this.decke.unten; this.oben.position.y = this.decke.oben; }
    this.welt.wolken.visible = !this.decke;
    this.welt.luft.setze(this.zeit, this.welt.licht, !!this.decke);      // Farben von Himmel, Sonne und Wolken
    this.schritt();
  }

  // jedes Bild: Wolkenschicht mit der Kamera mitnehmen, Dunst einstellen, Lichter an oder aus
  schritt() {
    const W = this.welt, k = W.kamera.position, D = this.decke, fog = W.szene.fog;
    const sicht = this.sicht || 95000, L = W.luft.L;
    let lage = 'klar';                    // klar, unter, drin, ueber
    if (D) lage = k.y < D.unten ? 'unter' : k.y < D.oben ? 'drin' : 'ueber';
    this.lage = lage;
    const sx = Math.round(k.x / KACHEL) * KACHEL, sz = Math.round(k.z / KACHEL) * KACHEL;
    this.unten.visible = lage === 'unter'; this.oben.visible = lage === 'ueber';
    this.unten.position.x = this.oben.position.x = sx; this.unten.position.z = this.oben.position.z = sz;
    if (lage === 'drin') { fog.color.setHex(IN_WOLKE); fog.near = 0; fog.far = IN_WOLKE_SICHT; }
    else if (lage === 'unter') { fog.color.setHex(UNTEN_FARBE); fog.near = Math.min(1500, sicht * 0.08); fog.far = Math.min(95000, sicht * 1.15); }
    else if (lage === 'ueber') { fog.color.setHex(L.horizont); fog.near = 4000; fog.far = 95000; }
    else { fog.color.setHex(L.horizont); fog.near = Math.min(4000, sicht * 0.1); fog.far = Math.min(95000, sicht * 1.15); }
    // Himmel nur, wenn keine Wolken darüber hängen
    W.himmel.visible = lage === 'klar' || lage === 'ueber';
    W.renderer.setClearColor(fog.color);
    // Licht: unter einer dicken Decke ist es trüb
    if (W.licht) { const trueb = lage === 'unter' || lage === 'drin'; W.licht.himmel.intensity = trueb ? 0.95 : L.himmelStark; W.licht.sonne.intensity = trueb ? 0.18 : L.sonneStark; }
    for (const m of [this.unten, this.oben]) { m.material.uniforms.dunst.value.copy(fog.color); m.material.uniforms.weit.value = fog.far; }
    // Lichter: so weit zu sehen wie der Dunst reicht (in der Wolke fast gar nicht), über den Wolken gar nicht
    const r = W.renderer.getPixelRatio();
    this.uni.verhaeltnis.value = r; this.uni.auge.value.copy(k);
    this.uni.weit.value = lage === 'drin' ? IN_WOLKE_SICHT * 1.5 : Math.min(60000, fog.far * 1.1); this.uni.nah.value = Math.min(this.uni.weit.value * 0.35, 20000);
    this.bahnLichter.visible = this.lichterAn && lage !== 'ueber';
    this.ortLichter.visible = this.orteAn && lage !== 'ueber';
    this.rollUni.verhaeltnis.value = r; this.rollUni.auge.value.copy(k); this.rollUni.weit.value = Math.min(6000, this.uni.weit.value); this.rollUni.nah.value = this.rollUni.weit.value * 0.4;
    this.rollLichter.visible = this.bahnLichter.visible;
    this.sternUni.verhaeltnis.value = r;
    this.sterne.visible = ZEITEN[this.zeit].sterne > 0 && (lage === 'klar' || lage === 'ueber');
  }
}
