// Flugsimulator – der Heißluftballon für die Überraschungen unterwegs (js/ereignisse.js): bunte Hülle, Korb und Seile aus einfachen Formen.
// Er ist mit Absicht etwas größer als echt, damit man ihn aus vier Kilometern Entfernung überhaupt sieht.

const THREE = window.THREE, FARBEN = [0xd8352a, 0xf2b81f, 0xe8e6da, 0x1f6fc0];
export function baueBallon() {
  const G = new THREE.Group(), BAHNEN = 16, RINGE = 18, ort = [], farbe = [], idx = [], c = new THREE.Color();
  // Umriss der Hülle von unten (Öffnung) nach oben: unten ein Kegel, oben fast eine Kugel
  const umriss = t => t < 0.35 ? [2 + t / 0.35 * 7.6, 4 + t / 0.35 * 9] : [12.6 * Math.sin((1 - (t - 0.35) / 0.65) * 2.28) , 21.2 - 12.6 * Math.cos((1 - (t - 0.35) / 0.65) * 2.28) - 0.2];
  for (let b = 0; b < BAHNEN; b++) for (let r = 0; r <= RINGE; r++) for (const s of [0, 1]) {
    const [rad, h] = umriss(r / RINGE), w = (b + s) / BAHNEN * Math.PI * 2; ort.push(Math.cos(w) * Math.max(0.05, rad), h, Math.sin(w) * Math.max(0.05, rad));
    c.setHex(r === 9 || r === 10 ? 0xe8e6da : FARBEN[b % 4]); farbe.push(c.r, c.g, c.b);
    if (r < RINGE && !s) { const k = (b * (RINGE + 1) + r) * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ort, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(farbe, 3)); g.setIndex(idx); g.computeVertexNormals();
  G.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  const korb = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.8, 2.4), new THREE.MeshLambertMaterial({ color: 0x8a5a2b })); korb.position.y = -1.4; G.add(korb);
  const seile = []; for (const x of [-1.1, 1.1]) for (const z of [-1.1, 1.1]) seile.push(x, -0.5, z, x * 1.3, 4, z * 1.3);
  const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(seile, 3)); G.add(new THREE.LineSegments(s, new THREE.LineBasicMaterial({ color: 0x333333 })));
  // zwei Leute im Korb
  for (const [x, f] of [[-0.6, 0x2f6fb0], [0.6, 0xc04040]]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 1.3, 8), new THREE.MeshLambertMaterial({ color: f })); k.position.set(x, 0, 0); G.add(k); const q = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshLambertMaterial({ color: 0xe0b090 })); q.position.set(x, 0.9, 0); G.add(q); }
  G.scale.setScalar(1.5); G.visible = false; return G;
}
