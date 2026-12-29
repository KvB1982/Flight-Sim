// Flugsimulator – der Kapitän im rechten Sitz als Figur (was er sagt und tut, steht in js/kollege.js).
// Er atmet, dreht den Kopf zu dir, wenn er redet, und greift nach dem Hebel, wenn du „Fahrwerk ein!“ sagst.
// Geladen wird eine Figur erst, wenn ihr Kapitän das erste Mal Dienst hat.
import { Mensch } from './leute.js';
const THREE = window.THREE;
const BLAU = { brandt: ['elegantsuit'], huber: ['elegantsuit'], petersen: ['casualsuit'], yilmaz: [], okoro: ['casualsuit'], weidner: ['casualsuit'], tan: ['suit_2'] };
const KOPF = new THREE.Vector3(-0.54, 0.645, -0.14);      // hier sitzt das Gelenk zwischen Hals und Kopf (C.kopf aus js/cockpitlinie.js)
const misch = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);

export class Kapitaen {
  constructor(eltern) { this.eltern = eltern; this.alle = {}; this.M = null; this.t = 0; this.rede = 0; this.griff = 0; this.kopf = 0; this.arm = 0; }
  // id = Kennung aus KAPITAENE oder null (niemand da)
  nimm(id) {
    if (this.M) this.M.gruppe.visible = false; this.M = null; if (!id) return;
    if (!this.alle[id]) { const M = this.alle[id] = new Mensch('kapitaen_' + id, { blau: BLAU[id], fertig: () => this.setze(M) }); M.weit = { weidner: 0.05, huber: 0.041, okoro: 0.041 }[id]; M.offizier = ['okoro', 'weidner', 'tan'].includes(id);      // drei Streifen statt vier
      this.eltern.add(M.gruppe); }
    this.M = this.alle[id]; this.rede = this.griff = this.kopf = this.arm = 0;
  }
  // in das Cockpit eines anderen Flugzeugs umziehen
  wohne(C) { this.eltern = C.gruppe; KOPF.set(...C.kopf); for (const id in this.alle) { const M = this.alle[id]; C.gruppe.add(M.gruppe); if (M.da) { M.gruppe.position.set(0, 0, 0); M.gruppe.updateMatrixWorld(true); M.gruppe.position.copy(KOPF).sub(M.ort('kopf')); } } }
  // hinsetzen und Streifen an die Ärmel nähen
  setze(M) {
    M.gruppe.position.set(0, 0, 0); M.sitze(); const k = M.ort('kopf'); M.gruppe.position.copy(KOPF).sub(k);
    const gold = new THREE.MeshLambertMaterial({ color: 0xd9a92e });
    for (const s of ['L', 'R']) {
      const u = M.b['unter' + s], h = M.b['hand' + s]; u.updateWorldMatrix(true, true); const a = new THREE.Vector3().setFromMatrixPosition(u.matrixWorld), b = new THREE.Vector3().setFromMatrixPosition(h.matrixWorld);
      for (let i = 0; i < (M.offizier ? 3 : 4); i++) { const r = new THREE.Mesh(new THREE.TorusGeometry((M.weit || 0.038) + i * 0.0012, 0.0032, 6, 20), gold); r.position.lerpVectors(b, a, 0.16 + i * 0.05); r.lookAt(a); u.attach(r); }
    }
  }
  sagt() { this.rede = 3; } greift() { this.griff = 1.6; }
  schritt(sek, sichtbar) {
    const M = this.M; if (!M) return; M.gruppe.visible = sichtbar && M.da; if (!M.da || !sichtbar) return;
    this.t += sek; this.rede -= sek; this.griff -= sek; const z = (w, soll, v) => w + (soll - w) * Math.min(1, sek * v);
    // Kopf: beim Reden zu dir, sonst nach vorn und ab und zu auf die Uhren
    this.kopf = z(this.kopf, this.rede > 0 ? 0.75 : Math.sin(this.t * 0.31) > 0.72 ? 0.25 : Math.sin(this.t * 0.31) < -0.8 ? -0.45 : 0, 4); this.arm = z(this.arm, this.griff > 0 ? 1 : 0, 6);
    for (const k of ['hals', 'kopf', 'brust', 'armL', 'unterL']) if (M.b[k]) M.b[k].quaternion.copy(M.ruhe.get(M.b[k])); M.gruppe.updateMatrixWorld(true);
    M.drehe('brust', [1, 0, 0], Math.sin(this.t * 1.5) * 0.008); M.drehe('hals', [0, 1, 0], this.kopf * 0.35); M.drehe('kopf', [0, 1, 0], this.kopf * 0.65); M.drehe('kopf', [1, 0, 0], this.rede > 0 ? Math.sin(this.t * 7) * 0.03 : 0.04);
    M.biege('armL', 'unterL', misch([0.16, -1, 0.22], [0.12, -0.62, 0.78], this.arm)); M.biege('unterL', 'handL', misch([-0.18, -0.12, 1], [0.28, 0.12, 1], this.arm));
  }
}
