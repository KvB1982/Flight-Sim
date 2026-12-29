// Flugsimulator – der Einwinker in 3D (js/einwinken.js sagt, welches Zeichen er gibt): eine Figur mit Warnweste, Gehörschutz und zwei Leuchtstäben,
// dazu die gelbe Rolllinie mit dem Haltebalken.
import { Mensch } from './leute.js';
import { WEG } from './einwinken.js';
const THREE = window.THREE;
const misch = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);

export class EinwinkBild {
  constructor(szene) { this.g = new THREE.Group(); this.linie = new THREE.Group(); this.g.visible = this.linie.visible = false; szene.add(this.g, this.linie); this.M = null; this.t = 0; }
  baue() {
    this.M = new Mensch('einwinker', { fertig: M => {
      M.neu(); const gelb = new THREE.MeshBasicMaterial({ color: 0xc8e020 }), vor = { polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -200, side: THREE.FrontSide }, stoff = new THREE.MeshLambertMaterial({ color: 0xc4dc1c, emissive: 0x2c3206, ...vor }), grau = new THREE.MeshBasicMaterial({ color: 0xe8e8e0, ...vor, polygonOffsetUnits: -300 }), orange = new THREE.MeshBasicMaterial({ color: 0xff7a1e }), V = new THREE.Vector3();
      // Weste: ein Schlauch um die Brust, dazu zwei Streifen; sie hängt am Brust-Knochen
      const b = M.b.brust; b.updateWorldMatrix(true, true); V.setFromMatrixPosition(b.matrixWorld);
      const teil = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.updateMatrixWorld(true); return m; };
      for (const m of [teil(new THREE.CylinderGeometry(0.235, 0.21, 0.46, 20, 1, true).scale(1, 1, 0.8), stoff, V.x, V.y - 0.06, V.z + 0.01), teil(new THREE.CylinderGeometry(0.236, 0.232, 0.05, 20, 1, true).scale(1, 1, 0.81), grau, V.x, V.y - 0.02, V.z + 0.01), teil(new THREE.CylinderGeometry(0.227, 0.222, 0.05, 20, 1, true).scale(1, 1, 0.81), grau, V.x, V.y - 0.16, V.z + 0.01)]) b.attach(m);
      const k = M.b.kopf; k.updateWorldMatrix(true, true); V.setFromMatrixPosition(k.matrixWorld); for (const s of [-1, 1]) k.attach(teil(new THREE.SphereGeometry(0.045, 12, 8).scale(0.6, 1, 0.9), gelb, V.x + s * 0.085, V.y + 0.07, V.z + 0.02));
      // Leuchtstäbe in beiden Händen: Verlängerung des Unterarms
      for (const s of ['L', 'R']) { const u = M.b['unter' + s], h = M.b['hand' + s]; const a = new THREE.Vector3().setFromMatrixPosition(u.matrixWorld), e = new THREE.Vector3().setFromMatrixPosition(h.matrixWorld), d = e.clone().sub(a).normalize();
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.62, 10), orange); st.position.copy(e).addScaledVector(d, 0.40); st.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); st.updateMatrixWorld(true); u.attach(st); }
    } }); this.g.add(this.M.gruppe);
    const gelb = new THREE.MeshLambertMaterial({ color: 0xc89018, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), flach = (w, l, x, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), gelb); m.position.set(x, 0.09, z); m.receiveShadow = true; this.linie.add(m); };
    flach(0.4, WEG + 10, 0, -WEG / 2 + 15.2); flach(7, 0.5, 0, 10.2);      // der Balken liegt da, wo das Bugrad halten soll
  }
  zeige(E) { if (!this.M) this.baue(); this.g.visible = this.linie.visible = true; this.g.position.set(E.mann.x, E.boden, E.mann.z); this.g.rotation.y = -E.mann.kurs; this.linie.position.set(E.S.x, E.boden, E.S.z); this.linie.rotation.y = -E.S.kurs; this.arme = null; }
  weg() { this.g.visible = this.linie.visible = false; }
  schritt(sek, zeichen) {
    const M = this.M; if (!M || !M.da) return; this.t += sek; const w = Math.sin(this.t * 5) * 0.5 + 0.5;
    // Richtung von Oberarm und Unterarm, links und rechts (Maß der Figur: x = ihre linke Seite). Sie steht dir gegenüber: Ihre rechte Seite ist deine linke.
    const winkt = [[0.9, -0.1, 0.35], [0.25, 0.25 + w * 0.95, 0.5 - w * 0.35]], aus = [[1, -0.05, 0.05], [1, 0.02, 0.05]], sp = p => p.map(([x, y, z]) => [-x, y, z]);
    const soll = { komm: [winkt, sp(winkt)], rechts: [aus, sp(winkt)], links: [winkt, sp(aus)], langsam: [[[0.75, -0.6 + w * 0.35, 0.3], [0.7, -0.75 + w * 0.6, 0.35]], sp([[0.75, -0.6 + w * 0.35, 0.3], [0.7, -0.75 + w * 0.6, 0.35]])],
      stopp: [[[0.55, 0.8, 0.25], [-0.75, 0.75, 0.15]], [[-0.55, 0.8, 0.3], [0.75, 0.75, 0.2]]], fertig: [[[0.2, -1, 0.1], [0.1, -1, 0.2]], [[-0.5, 0.2, 0.6], [-0.1, 1, 0.3]]] }[zeichen];
    if (!this.arme) this.arme = soll; const k = Math.min(1, sek * 9); this.arme = this.arme.map((a, i) => a.map((v, j) => misch(v, soll[i][j], k)));
    for (const s of ['armL', 'unterL', 'armR', 'unterR']) M.b[s].quaternion.copy(M.ruhe.get(M.b[s])); M.gruppe.updateMatrixWorld(true);
    M.biege('armL', 'unterL', this.arme[0][0]); M.biege('unterL', 'handL', this.arme[0][1]); M.biege('armR', 'unterR', this.arme[1][0]); M.biege('unterR', 'handR', this.arme[1][1]);
  }
}
