// Flugsimulator – die letzten Meter zum Standplatz (ohne Grafik): Du rollst selbst, und der Einwinker zeigt dir mit zwei Leuchtstäben den Weg.
// Er schaut dich an und zeigt mit dem Arm dorthin, wohin du lenken sollst. Gekreuzte Stäbe heißen: Stopp!
// Wer genau auf der Linie hält, spart eine Minute, wer weit daneben steht, wird vom Schlepper zurechtgerückt, und das kostet Zeit.
import { platzWelt } from './region.js';
import { KN } from './flugzeuge.js';

export const WEG = 92, SCHNELL = 14 * KN;      // Meter bis zum Haltepunkt, so schnell darf man hier rollen
export const ZEICHEN = {
  komm: { bild: '⬆️', text: 'Geradeaus, komm weiter' }, links: { bild: '⬅️', text: 'Nach links' }, rechts: { bild: '➡️', text: 'Nach rechts' },
  langsam: { bild: '🐢', text: 'Langsamer' }, stopp: { bild: '✋', text: 'Stopp!' }, fertig: { bild: '👍', text: 'Parkposition erreicht' }
};
// Der Standplatz auf dem Vorfeld: Nase weg von der Bahn. Tor und Einwinken benutzen dieselbe Stelle.
export const standplatz = P => { const [x, z] = platzWelt(P, P.vorfeld.x, P.vorfeld.z); return { x, z, kurs: P.kurs + Math.PI / 2 }; };
const wickel = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Einwinken {
  constructor(P, w = Math.random) {
    this.S = standplatz(P); this.boden = P.hoehe; this.t = 0; this.steht = 0; this.fertig = false; this.ergebnis = null; this.zeichen = 'komm'; this.weit = WEG; this.quer = 0;
    const seite = (w() < 0.5 ? -1 : 1) * (4 + w() * 4), schief = (w() - 0.5) * 0.2, k = this.S.kurs, vx = -Math.sin(k), vz = Math.cos(k);      // vx, vz = Rollrichtung, links davon ist (vz, −vx)
    this.start = { x: this.S.x - vx * WEG + vz * seite, z: this.S.z - vz * WEG - vx * seite, kurs: k + schief, tempo: 4.5 };
    this.mann = { x: this.S.x + vx * 33 + vz * 1.2, z: this.S.z + vz * 33 - vx * 1.2, kurs: k + Math.PI };
  }
  // jedes Bild: f = Flugzeug. quer = Meter links neben der Linie, weit = Meter bis zum Haltepunkt (negativ = zu weit gerollt)
  schritt(f, dt) {
    if (this.fertig) return; this.t += dt; const k = this.S.kurs, vx = -Math.sin(k), vz = Math.cos(k), dx = f.p[0] - this.S.x, dz = f.p[2] - this.S.z, v = Math.hypot(f.v[0], f.v[2]);
    this.weit = -(dx * vx + dz * vz); this.quer = dx * vz - dz * vx; const rechts = wickel(f.kurs - k), bald = this.quer - Math.sin(rechts) * Math.max(8, Math.min(26, this.weit * 0.6));
    this.zeichen = this.weit < 1.6 + v * 0.7 ? 'stopp' : v > SCHNELL || (this.weit < 18 && v > 3.2) ? 'langsam' : bald > 1.3 ? 'rechts' : bald < -1.3 ? 'links' : 'komm';
    this.steht = v < 0.25 ? this.steht + dt : 0;
    if (this.steht > 1 && this.weit < 14 || this.weit < -9 || Math.abs(this.quer) > 30 || this.t > 150) this.ende();
  }
  ende(uebersprungen) {
    const l = Math.abs(this.weit), q = Math.abs(this.quer); this.fertig = true; if (!uebersprungen) this.zeichen = 'fertig';
    this.ergebnis = uebersprungen ? { min: 2, froh: 0, text: 'Der Schlepper hat euch hereingezogen. Das hat zwei Minuten gedauert.' }
      : l < 2 && q < 1.2 ? { min: -1, froh: 2, text: 'Genau auf dem Strich! Die Treppe passt sofort, das spart eine Minute.' }
        : l < 5 && q < 3 ? { min: 0, froh: 0, text: `Gut geparkt, ${l > q ? Math.round(l) + ' Meter ' + (this.weit > 0 ? 'zu früh' : 'zu spät') : Math.round(q) + ' Meter neben der Linie'}.` }
          : { min: 2, froh: 0, text: 'Ein Stück daneben. Der Schlepper rückt euch zurecht, das kostet zwei Minuten.' };
    return this.ergebnis;
  }
}
