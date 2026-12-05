// Flugsimulator – der andere Verkehr im Bild: Für jedes Flugzeug aus js/verkehr.js, das nah genug ist, steht hier ein Modell aus js/verkehrbau.js.
// Gebaut wird ein Modell erst, wenn man das Flugzeug sehen kann (höchstens BAU_PRO_BILD je Bild, damit nichts ruckelt), und wiederverwendet,
// wenn ein neuer Flug beginnt.
import { baueVerkehr } from './verkehrbau.js';
import { LEISTUNG } from './verkehr.js';

const SICHT_KLEIN = 14000, SICHT_GROSS = 48000;      // so weit sieht man ein kleines und ein großes Flugzeug (die Lichter wachsen mit dem Abstand)
const BAU_PRO_BILD = 2;

export class VerkehrBild {
  constructor(szene) { this.szene = szene; this.bilder = new Map(); this.lager = {}; this.zahl = 0; }
  // Neuer Flug: alle Modelle zurück ins Lager
  neu() {
    for (const m of this.bilder.values()) { m.gruppe.visible = false; (this.lager[m.art] = this.lager[m.art] || []).push(m); }
    this.bilder.clear();
  }
  hole(a) {
    const art = a.typ + '/' + a.lack, L = this.lager[art];
    if (L && L.length) return L.pop();
    const m = baueVerkehr(a.typ, a.lack); m.art = art; this.szene.add(m.gruppe); return m;
  }
  // Einmal je Bild: verkehr = der Verkehr (oder null), k = Ort der Kamera, dt = vergangene Zeit (0 in der Pause)
  schritt(verkehr, k, dt) {
    if (!verkehr) { if (this.bilder.size) this.neu(); return; }
    let gebaut = 0, zahl = 0;
    for (const a of verkehr.alle) {
      let m = this.bilder.get(a.id);
      const d = a.da ? Math.hypot(a.x - k.x, a.y - k.y, a.z - k.z) : 1e9, zeigen = d < (LEISTUNG[a.typ].klein ? SICHT_KLEIN : SICHT_GROSS);
      if (!zeigen) { if (m) m.gruppe.visible = false; continue; }
      if (!m) { if (gebaut >= BAU_PRO_BILD) continue; m = this.hole(a); this.bilder.set(a.id, m); gebaut++; }
      m.gruppe.visible = true; m.stelle(a, dt, d); zahl++;
    }
    this.zahl = zahl;
  }
}
