// Flugsimulator – Licht am Boden bei Nacht (seit 29.12.2026, Kristian: „nachts braucht man auch Landescheinwerfer und Licht für das Rollen
// am Boden. In Memmingen ist nur die Landebahn beleuchtet, sonst nichts“).
//
// So geht es: Nachts liegt ein dunkler Schleier über dem ganzen Bild (wetterbild.js). Wo Licht auf den Boden fällt, darf der Schleier
// nicht so dunkel sein. Das Malprogramm rechnet deshalb für jeden Bildpunkt aus, welche Stelle am Boden man dort sieht, und wie hell sie
// von den Scheinwerfern des Flugzeugs und den Masten am Vorfeld beschienen wird.
// Der Schleier wird in zwei Schritten gemalt: erst alles, wo man wirklich den Boden sieht (und nicht etwa das Cockpit davor), dann der Rest.
// Damit der zweite Schritt weiß, was schon fertig ist, setzt der erste eine Marke (Stencil).
//
// Die Häuser, Hallen und geparkten Flugzeuge der Flugplätze werden nachts erst NACH dem Schleier gemalt, dafür selbst gedämpft:
// So sehen sie angestrahlt aus (hausLicht).
import { PLAETZE, naechsterPlatz, platzWelt } from './region.js';
import { grundriss, flaechen } from './flugplaetze.js';
import { bodenHoehe } from './platz.js';

const THREE = window.THREE;
const POOLS = 14;                              // so viele Masten rechnet das Malprogramm höchstens (die nächsten am Auge)
const HAUS_HELL = 0.5;                         // so hell sind Häuser und geparkte Flugzeuge am Flugplatz nachts (1 = wie am Tag)
const ROLL_ABSTAND = 40;                       // blaue Lampen am Rollweg alle 40 m, grüne in der Mitte alle 20 m
const AM_PLATZ = 5000;                         // so nah muss ein Flugplatz sein, damit seine Masten leuchten

// Wo stehen die Masten, und wohin leuchten sie? (Welt-Orte)
const MASTEN = new Map();
function masten(P) {
  if (!MASTEN.has(P.id)) MASTEN.set(P.id, grundriss(P).filter(o => o.art === 'flutlicht').map(o => {
    const s = Math.sign(-o.x || 1) , gross = o.h > 15, weit = gross ? 48 : 12, [x, z] = platzWelt(P, o.x + s * weit, o.z), [kx, kz] = platzWelt(P, o.x, o.z);
    return { x, z, r: gross ? 105 : 48, kx, kz, h: o.h };
  }));
  return MASTEN.get(P.id);
}

// Punkte für die Lampen (lichterForm in wetterbild.js): blau am Rand der Rollwege, grün auf der gelben Linie, Köpfe der Masten, rot auf dem Turm
export function rollPunkte() {
  const pkt = [];
  for (const P of PLAETZE) {
    const setze = (lx, lz, hoch, farbe, groesse) => { const [x, z] = platzWelt(P, lx, lz); pkt.push({ x, z, y: P.hoehe + hoch, farbe, groesse }); };
    if (P.belag !== 'gras') {
      const F = flaechen(P), grau = F.filter(o => o.art !== 'linie'), bahnen = [{ x: 0, z: P.lang / 2, w: P.breit, l: P.lang }];
      if (P.bahn2) bahnen.push({ x: P.bahn2.x, z: P.bahn2.z + P.bahn2.lang / 2, w: P.bahn2.breit, l: P.bahn2.lang });
      const innen = (x, z, selbst) => [...grau, ...bahnen].some(o => o !== selbst && Math.abs(x - o.x) < o.w / 2 + 1 && Math.abs(z - o.z) < o.l / 2 + 1);
      for (const o of grau) for (const s of [-1, 1]) {
        // entlang der langen Seiten, beim Vorfeld auch entlang der kurzen
        const laengs = (halb, tu) => { const n = Math.max(1, Math.round(2 * halb / ROLL_ABSTAND)); for (let i = 0; i <= n; i++) tu(-halb + 2 * halb * i / n); };
        const probe = (x, z) => { if (!innen(x, z, o)) setze(x, z, 0.4, 0x3b6cff, 0.9); };
        if (o.l >= o.w || o.art === 'vorfeld') laengs(o.l / 2, d => probe(o.x + s * (o.w / 2 + 1), o.z + d));
        if (o.w > o.l || o.art === 'vorfeld') laengs(o.w / 2, d => probe(o.x + d, o.z + s * (o.l / 2 + 1)));
      }
      for (const o of F) if (o.art === 'linie') { const lang = Math.max(o.w, o.l), n = Math.round(lang / 20); for (let i = 1; i < n; i++) { const d = -lang / 2 + lang * i / n; setze(o.x + (o.w > o.l ? d : 0), o.z + (o.w > o.l ? 0 : d), 0.15, 0x35e07a, 0.55); } }
    }
    for (const o of grundriss(P)) {
      if (o.art === 'flutlicht') for (const d of [-1.6, 1.6]) setze(o.x + 1.4 * Math.sign(-o.x || 1), o.z + d, o.h + 0.8, 0xfff0cc, o.h > 15 ? 3 : 1.6);
      if (o.art === 'turm') { setze(o.x, o.z, (o.h || 12) + (o.gross ? 6 : 4), 0xff3020, 1.6); setze(o.x + 3, o.z, (o.h || 12) + 1, 0xbfe8ff, 1.4); }
    }
  }
  return pkt;
}

const VS = 'varying vec2 vN; void main() { vN = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const FS = `
  uniform vec3 farbe, auge; uniform mat4 projektion, projektionZurueck; uniform mat3 dreh; uniform float ebene;
  uniform vec4 pools[${POOLS}]; uniform int zahl; uniform vec3 lampe, strahl, tief; uniform float lande, roll; varying vec2 vN;
  void main() {
    vec4 v4 = projektionZurueck * vec4(vN, 1.0, 1.0); vec3 vr = v4.xyz / v4.w, r = dreh * vr; float randY = fwidth(r.y);
    if (r.y > -1e-5 * length(r)) discard;                                   // Himmel
    float t = (ebene - auge.y) / r.y; if (t <= 0.0) discard;
    vec3 p = r * t;                                                         // Stelle am Boden, vom Auge aus gemessen
    float hell = 0.0;
    for (int i = 0; i < ${POOLS}; i++) { if (i >= zahl) break; float d = length(p.xz - pools[i].xy) / pools[i].z; float k = clamp(1.0 - d * d, 0.0, 1.0); hell += k * k * 0.75 * pools[i].w; }
    vec3 zu = p - lampe; float d = length(zu); vec3 n = zu / max(d, 0.01);
    hell += lande * smoothstep(0.965, 0.996, dot(n, strahl)) * (1.0 - smoothstep(60.0, 380.0, d));        // Landelicht: schmal und weit
    hell += roll * smoothstep(0.62, 0.93, dot(n, tief)) * (1.0 - smoothstep(14.0, 75.0, d));               // Rolllicht: breit und kurz
    if (hell < 0.01) discard;
    hell = 1.0 - exp(-1.5 * hell);
    // Tiefe etwas näher als der Boden: Kleine Buckel und Füße von Häusern leuchten mit. Rollwege und Vorfelder sind beim Malen ein paar
    // Bildpunkte nach vorn geschoben (polygonOffset in welt.js), das macht flach und weit weg viel aus – deshalb hier vier Bildpunkte dazu.
    float tNah = (ebene - auge.y) / (r.y - 4.0 * randY) * 0.85;
    vec4 c = projektion * vec4(vr * tNah, 1.0);
    gl_FragDepth = clamp(c.z / c.w * 0.5 + 0.5, 0.0, 1.0);
    gl_FragColor = vec4(mix(farbe, vec3(1.0, 0.95, 0.85), hell), 1.0);
  }`;

const V = new THREE.Vector3(), Q = new THREE.Quaternion();
export class NachtLicht {
  // rest = das Netz mit dem gewöhnlichen Schleier (wetterbild.js): Es malt nur noch, wo dieses hier nichts gemalt hat
  constructor(welt, rest) {
    this.welt = welt; this.f = null; this.platz = null; this.an = false;
    this.uni = { farbe: rest.material.uniforms.farbe, auge: { value: new THREE.Vector3() }, projektion: { value: new THREE.Matrix4() }, projektionZurueck: { value: new THREE.Matrix4() }, dreh: { value: new THREE.Matrix3() },
      ebene: { value: 0 }, pools: { value: Array.from({ length: POOLS }, () => new THREE.Vector4()) }, zahl: { value: 0 },
      lampe: { value: new THREE.Vector3() }, strahl: { value: new THREE.Vector3(0, 0, 1) }, tief: { value: new THREE.Vector3(0, 0, 1) }, lande: { value: 0 }, roll: { value: 0 } };
    const mal = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor };
    const m = this.netz = new THREE.Mesh(rest.geometry, new THREE.ShaderMaterial({ ...mal, uniforms: this.uni, vertexShader: VS, fragmentShader: FS, depthTest: true,
      stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp }));
    m.frustumCulled = false; m.renderOrder = 49; m.visible = false; welt.szene.add(m);
    Object.assign(rest.material, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc });
    // Erst beim Malen steht fest, wo die Kamera ist
    m.onBeforeRender = (r, s, kam) => this.stelle(kam);
  }
  stelle(kam) {
    const U = this.uni, f = this.f; kam.getWorldPosition(U.auge.value); const e = U.auge.value;
    U.projektion.value.copy(kam.projectionMatrix); U.projektionZurueck.value.copy(kam.projectionMatrixInverse); U.dreh.value.setFromMatrix4(kam.matrixWorld);
    let n = 0;
    if (this.platz) for (const M of masten(this.platz).map(M => [Math.hypot(M.x - e.x, M.z - e.z), M]).sort((a, b) => a[0] - b[0]).slice(0, POOLS)) U.pools.value[n++].set(M[1].x - e.x, M[1].z - e.z, M[1].r, 1);
    U.zahl.value = n;
    const L = f && f.licht; U.lande.value = L && L.lande ? 1 : 0; U.roll.value = L && L.roll ? 0.8 : 0;
    if (f) {
      Q.set(...f.q); U.lampe.value.set(0, 0.2, 2).applyQuaternion(Q); U.lampe.value.x += f.p[0] - e.x; U.lampe.value.y += f.p[1] - e.y; U.lampe.value.z += f.p[2] - e.z;
      U.strahl.value.set(0, -0.09, 1).normalize().applyQuaternion(Q); U.tief.value.set(0, -0.12, 1).normalize().applyQuaternion(Q);
    }
  }
  // jedes Bild: f = Flugzeug, nacht = ist der Schleier überhaupt da?
  schritt(f, nacht) {
    this.f = f; this.an = nacht; this.netz.visible = nacht;
    if (nacht) {
      const N = naechsterPlatz(f.p[0], f.p[2]); this.platz = N.weit < AM_PLATZ ? N.platz : null;
      // Wie hoch liegt der Boden, auf den das Licht fällt? Am Flugplatz überall gleich, sonst ein Stück vor dem Flugzeug.
      V.set(0, 0, 60).applyQuaternion(Q.set(...f.q)); this.uni.ebene.value = this.platz ? this.platz.hoehe : bodenHoehe(f.p[0] + V.x, f.p[2] + V.z);
    }
    for (const P of this.welt.plaetzeFein) if (P.fein.visible || !nacht) this.hausLicht(P.fein, nacht);
  }
  // Häuser und Parkendes eines Flugplatzes nachts nach dem Schleier malen (gedämpfte Kopie jedes Materials, damit Dörfer mit demselben Material dunkel bleiben)
  hausLicht(gruppe, nacht) {
    if (gruppe.userData.nacht === nacht && gruppe.userData.zahl === gruppe.children.length) return;
    gruppe.userData.nacht = nacht; gruppe.userData.zahl = gruppe.children.length;
    gruppe.traverse(o => {
      if (!o.isMesh || Array.isArray(o.material)) return;
      const U = o.userData;
      if (nacht && !U.tagMat) { U.tagMat = o.material; U.tagOrdnung = o.renderOrder; if (!U.nachtMat) U.nachtMat = gedaempft(o.material); o.material = U.nachtMat; o.renderOrder = 52; }
      else if (!nacht && U.tagMat) { o.material = U.tagMat; o.renderOrder = U.tagOrdnung; U.tagMat = null; }
    });
  }
}
const KOPIEN = new Map();
function gedaempft(mat) {
  if (KOPIEN.has(mat)) return KOPIEN.get(mat);
  const k = mat.clone(); k.transparent = true; k.onBeforeCompile = mat.onBeforeCompile; k.customProgramCacheKey = mat.customProgramCacheKey;      // clone() nimmt die eigenen Malprogramm-Teile nicht mit
  if (k.color) k.color.multiplyScalar(HAUS_HELL); if (k.emissive) k.emissive.multiplyScalar(HAUS_HELL);
  KOPIEN.set(mat, k); return k;
}
// Welche Scheinwerfer sind an? Beim ganzen Flug entscheidet der Schalter „Landelicht“ (das Rolllicht geht am Boden mit dem Hauptschalter an).
// Sonst macht das Spiel es selbst: bei Dunkelheit am Boden und bis 1000 Fuß Höhe, am Tag nur mit ausgefahrenen Klappen.
export function scheinwerfer(f, dunkel) {
  const s = f.sys, strom = s ? !!s.haupt : f.drehzahl > 300, raeder = !f.T.fahrwerkEin || f.fahrwerk > 0.9;
  const lande = strom && raeder && (s ? !!s.lande : f.klappen > 0.2 || dunkel && f.hoeheGrund < 305);
  return { lande, roll: strom && raeder && dunkel && (f.amBoden || f.hoeheGrund < 15) };
}
