// Flugsimulator – der Pilot zu Fuß beim Außencheck: eine echte 3D-Figur mit Knochen und Bewegungen.
//
// Die Figur kommt aus dem Schwester-Spiel Police Quest (dort heißt sie Kim) – nicht in Uniform, sondern privat in Jeans und
// rotem Pulli, wie ein Hobby-Pilot (dort kim_zivil2.glb, mit Meshy gemacht), auf Kims Gerüst aus 30 Knochen (modelle/pilot.glb). Die Bewegungen liegen in einer eigenen Datei (modelle/pilot_bewegungen.glb):
// Aufnahmen echter Menschen von Mixamo, auf Kims Gerüst umgerechnet. Wir brauchen davon nur vier:
//   stehen · umsehen · gehen · laufen
// Je nach Tempo blendet das Spiel weich zwischen ihnen um, so wie in Police Quest (js/polizist.js dort).
import { GLTFLoader } from '../lib/GLTFLoader.js';

const THREE = window.THREE;
const GROSS = 1.8;                  // so groß ist die Figur im Spiel (Meter)
const TEMPO_GEHEN = 0.89, TEMPO_LAUFEN = 4.56;     // so schnell (Meter pro Sekunde) sind die Aufnahmen – danach richtet sich, wie schnell die Beine laufen
const AB_LAUFEN = 2.0;              // ab diesem Tempo wird gelaufen statt gegangen
const WECHSEL = 7;                  // so schnell wird zwischen zwei Bewegungen umgeblendet (größer = schneller)
const HELLER = 1.12;                // etwas heller, sonst wirken Pulli und Jeans zu dunkel (wie in Police Quest)
const UMSEHEN = [9, 24];            // wer herumsteht, sieht sich alle 9 bis 24 Sekunden einmal um
const BRAUCHE = ['stehen', 'umsehen', 'gehen', 'laufen'];

export class Pilot {
  constructor(szene) {
    this.gruppe = new THREE.Group(); this.gruppe.visible = false; szene.add(this.gruppe);
    this.bereit = false; this.teile = null; this.mixer = null; this.warten = 5; this.einmal = false;
    this.x = null; this.z = null; this.tempo = 0;
    const lader = new GLTFLoader(), basis = new URL('../modelle/', import.meta.url).href;
    const hole = name => new Promise((ok, nein) => lader.load(basis + name, ok, undefined, nein));
    Promise.all([hole('pilot.glb'), hole('pilot_bewegungen.glb')]).then(([gltf, bew]) => this.baue(gltf.scene, bew.animations))
      .catch(f => console.warn('Pilot nicht geladen', f));
  }
  baue(modell, clips) {
    // Wie groß ist sie in der Datei? Einmal messen und auf GROSS bringen
    modell.updateMatrixWorld(true);
    const kasten = new THREE.Box3().setFromObject(modell), hoch = kasten.max.y - kasten.min.y;
    if (hoch > 0.1) modell.scale.multiplyScalar(GROSS / hoch);
    modell.traverse(o => {
      if (!o.isMesh) return; o.frustumCulled = false;            // die Figur ist zu Fuß immer im Bild
      const m = o.material;
      // Das Spiel rechnet ohne sRGB-Umwandlung: Bilder so nehmen, wie sie sind (sonst wird alles zu dunkel)
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) if (m[k]) { m[k].encoding = THREE.LinearEncoding; m[k].needsUpdate = true; }
      m.color.multiplyScalar(HELLER); m.needsUpdate = true;
    });
    this.gruppe.add(modell);
    this.mixer = new THREE.AnimationMixer(modell); this.teile = {};
    for (const clip of clips) {
      if (!BRAUCHE.includes(clip.name)) continue;
      const a = this.mixer.clipAction(clip), kreis = clip.name !== 'umsehen';
      if (!kreis) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.paused = true; }
      a.play(); a.setEffectiveWeight(0);
      this.teile[clip.name] = { a, stark: clip.name === 'stehen' ? 1 : 0, lang: clip.duration };
    }
    this.bereit = !!(this.teile.stehen && this.teile.gehen && this.teile.laufen);
  }
  // Jedes Bild: geher = der Mensch zu Fuß (oder null = Figur weg), y = Höhe des Bodens dort
  stelle(geher, y, dt) {
    const g = this.gruppe;
    if (!geher || !this.bereit) { g.visible = false; this.x = null; return; }
    g.visible = true;
    // Wie schnell ist sie gerade unterwegs? Aus dem Weg seit dem letzten Bild, weich gemittelt
    const weg = this.x === null || dt <= 0 ? 0 : Math.hypot(geher.x - this.x, geher.z - this.z) / dt;
    this.tempo += (Math.min(weg, 8) - this.tempo) * Math.min(1, dt * 10); this.x = geher.x; this.z = geher.z;
    g.position.set(geher.x, y, geher.z);
    g.rotation.y = -geher.kurs;          // die Figur schaut in der Datei nach +z, also nach Norden (Kurs 0); Westen ist +x
    this.bewege(dt);
  }
  bewege(dt) {
    const T = this.teile, tempo = this.tempo;
    if (tempo > 0.15) this.einmal = false;
    if (this.einmal && T.umsehen.a.time >= T.umsehen.lang - 0.3) this.einmal = false;
    // Wer nur herumsteht, sieht sich ab und zu um
    if (!this.einmal && tempo <= 0.15 && T.umsehen && (this.warten -= dt) < 0) {
      this.warten = UMSEHEN[0] + Math.random() * (UMSEHEN[1] - UMSEHEN[0]); this.einmal = true; T.umsehen.a.reset(); T.umsehen.a.paused = false;
    }
    const soll = tempo > AB_LAUFEN ? 'laufen' : tempo > 0.15 ? 'gehen' : this.einmal ? 'umsehen' : 'stehen';
    let summe = 0;
    for (const [name, t] of Object.entries(T)) { t.stark += ((name === soll ? 1 : 0) - t.stark) * Math.min(1, dt * WECHSEL); if (t.stark < 0.001) t.stark = 0; summe += t.stark; }
    for (const t of Object.values(T)) t.a.setEffectiveWeight(summe ? t.stark / summe : 0);
    T.gehen.a.timeScale = Math.max(0.6, Math.min(2.4, tempo / TEMPO_GEHEN));
    T.laufen.a.timeScale = Math.max(0.6, Math.min(1.3, tempo / TEMPO_LAUFEN));
    this.mixer.update(dt);
  }
}
