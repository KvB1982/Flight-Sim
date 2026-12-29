// Flugsimulator – Menschen mit Knochen, die wir selbst in eine Haltung biegen: die Kapitäne im rechten Sitz und der Einwinker auf dem Vorfeld.
// Die Figuren kommen aus dem Schwester-Spiel Police Quest (gebaut mit MakeHuman, CC0). Sie stehen in der Datei mit ausgebreiteten Armen da.
// biege() dreht einen Knochen so, dass er in eine bestimmte Richtung zeigt. Damit braucht man keine Bewegungs-Aufnahmen.
// Achsen der Figur: x = ihre linke Seite, y = oben, z = vorn.
import { GLTFLoader } from '../lib/GLTFLoader.js';
const THREE = window.THREE;
const NAMEN = { huefte: 'Hips', bauch: 'Spine', brust: 'Spine2', hals: 'Neck', kopf: 'Head', armL: 'LeftArm', unterL: 'LeftForeArm', handL: 'LeftHand', armR: 'RightArm', unterR: 'RightForeArm', handR: 'RightHand', beinL: 'LeftUpLeg', knieL: 'LeftLeg', fussL: 'LeftFoot', zehL: 'LeftToeBase', beinR: 'RightUpLeg', knieR: 'RightLeg', fussR: 'RightFoot', zehR: 'RightToeBase' };
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), Q = new THREE.Quaternion(), P = new THREE.Quaternion(), W = new THREE.Quaternion();

// Aus einem bunten Anzug wird eine dunkelblaue Uniform: Helles ohne Farbe (Hemd) bleibt, der Rest wird dunkelblau
function uniform(map) {
  const b = map.image, c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const k = c.getContext('2d'); k.drawImage(b, 0, 0); const D = k.getImageData(0, 0, c.width, c.height), d = D.data;
  for (let i = 0; i < d.length; i += 4) { const h = Math.max(d[i], d[i + 1], d[i + 2]), t = Math.min(d[i], d[i + 1], d[i + 2]), l = (h + t) / 510; if (l > 0.62 && h - t < 45) continue; const s = Math.min(1.5, 0.35 + l * 1.9); d[i] = 26 * s; d[i + 1] = 34 * s; d[i + 2] = 62 * s; }
  k.putImageData(D, 0, 0); const t = new THREE.CanvasTexture(c); t.flipY = map.flipY; t.wrapS = map.wrapS; t.wrapT = map.wrapT; t.anisotropy = 4; return t;
}

export class Mensch {
  // name = Datei in modelle/leute/, blau = Kleidung umfärben (Name des Netzes enthält eins dieser Wörter)
  constructor(name, { blau = [], fertig } = {}) {
    this.gruppe = new THREE.Group(); this.da = false; this.b = {}; this.finger = { L: [], R: [] }; this.ruhe = new Map();
    new GLTFLoader().load(new URL(`../modelle/leute/${name}.glb`, import.meta.url).href, g => {
      const m = g.scene; this.gruppe.add(m); m.updateMatrixWorld(true);
      m.traverse(o => {
        if (o.isBone) { for (const k in NAMEN) if (o.name.endsWith(NAMEN[k]) && !this.b[k]) this.b[k] = o; this.ruhe.set(o, o.quaternion.clone()); const F = /(Left|Right)Hand(Index|Middle|Ring|Pinky)[123]$/.exec(o.name); if (F) this.finger[F[1][0]].push(o); }
        if (!o.isMesh) return; o.frustumCulled = false; o.castShadow = true; const alt = o.material, map = alt.map; if (map) map.encoding = THREE.LinearEncoding;
        const stoff = blau.some(w => o.name.includes(w)) && map ? uniform(map) : map;
        o.material = new THREE.MeshPhongMaterial({ map: stoff, color: 0xe6e6e6, specular: 0x101010, shininess: 12, alphaTest: alt.alphaTest || (alt.transparent ? 0.4 : 0), side: alt.side });
        // Die Haut liegt dicht unter Kleidung und Haaren: ein bisschen nach hinten schieben, damit sie nicht durchscheint (nur Vorderseiten malen, sonst schaut an Fingern und Nase die helle Rückseite durch)
        if (o.name === 'Human') { o.material.polygonOffset = true; o.material.side = THREE.FrontSide; o.material.polygonOffsetFactor = 2; o.material.polygonOffsetUnits = 60; }
      });
      this.da = true; if (fertig) fertig(this);
    }, undefined, e => console.warn('Mensch nicht geladen', name, e));
  }
  // zurück in die Haltung aus der Datei
  neu() { for (const [o, q] of this.ruhe) o.quaternion.copy(q); this.gruppe.updateMatrixWorld(true); }
  // Knochen a so drehen, dass er zum Gelenk b in die Richtung [x, y, z] zeigt (im Maß der Figur)
  biege(a, b, [x, y, z]) {
    const o = this.b[a], u = this.b[b]; if (!o || !u) return; o.updateWorldMatrix(true, false); u.updateWorldMatrix(true, false);
    this.gruppe.getWorldQuaternion(W); A.setFromMatrixPosition(o.matrixWorld); B.setFromMatrixPosition(u.matrixWorld).sub(A).normalize(); C.set(x, y, z).normalize().applyQuaternion(W);
    this.dreheWelt(o, Q.setFromUnitVectors(B, C));
  }
  // Knochen um eine Achse der Figur drehen (Winkel im Bogenmaß)
  drehe(a, [x, y, z], w) { const o = this.b[a]; if (!o) return; o.updateWorldMatrix(true, false); this.gruppe.getWorldQuaternion(W); this.dreheWelt(o, Q.setFromAxisAngle(C.set(x, y, z).normalize().applyQuaternion(W), w)); }
  dreheWelt(o, q) { o.parent.getWorldQuaternion(P); const l = P.clone().invert().multiply(q).multiply(P); o.quaternion.premultiply(l); o.updateMatrixWorld(true); }
  // Finger locker krümmen (w = Bogenmaß je Glied); Achse = quer zur Hand, die nach vorn zeigt
  greife(w) { this.gruppe.getWorldQuaternion(W); for (const s of ['L', 'R']) for (const o of [...this.finger[s]].sort((a, b) => a.name.slice(-1) - b.name.slice(-1))) { o.parent.updateWorldMatrix(true, false); this.dreheWelt(o, Q.setFromAxisAngle(C.set(0, 1, 0).applyQuaternion(W), s === 'L' ? -w : w)); } }
  ort(a, ziel = new THREE.Vector3()) { const o = this.b[a]; o.updateWorldMatrix(true, false); return this.gruppe.worldToLocal(ziel.setFromMatrixPosition(o.matrixWorld)); }
  // Im Pilotensitz: Oberschenkel nach vorn, Hände auf den Beinen
  sitze() {
    this.neu();
    this.biege('beinL', 'knieL', [0.10, 0.06, 1]); this.biege('beinR', 'knieR', [-0.10, 0.06, 1]); this.biege('knieL', 'fussL', [0.02, -1, 0.35]); this.biege('knieR', 'fussR', [-0.02, -1, 0.35]);
    this.biege('armL', 'unterL', [0.16, -1, 0.22]); this.biege('armR', 'unterR', [-0.16, -1, 0.22]); this.biege('unterL', 'handL', [-0.18, -0.12, 1]); this.biege('unterR', 'handR', [0.18, -0.12, 1]); this.greife(0.42);
  }
}
