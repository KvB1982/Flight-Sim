// Flugsimulator – Jobs, bei denen man unterwegs etwas tun muss: Fallschirmspringer absetzen und ein Werbebanner ziehen (ohne Grafik).
// Die Angebote stehen in JOBS (js/karriere.js), dort nennt `sonder` eine Kennung aus SONDER. Der Wegpunkt des Jobs ist der Ort, um den es geht.
// Sonderjob hat dieselben Griffe wie Unterwegs (js/ereignisse.js): schritt, zeile, ziel, meldungen, ergebnis – dazu einen Knopf im Bild (knopf, druecke).
// Es gibt keine Falle: Klappt es beim ersten Anlauf nicht, fliegt man einfach noch eine Runde. Erst wer weit wegfliegt, hat aufgegeben.
import { KN, FT, GRAD } from './flugzeuge.js';
import { NN, bodenArt, ORTE } from './region.js';
import { TREFFER } from './navigation.js';
import { uhr } from './ereignisse.js';

const km = m => (m / 1000).toFixed(1).replace('.', ',') + ' km';
const weit = (f, k) => Math.hypot(k.x - f.p[0], k.z - f.p[2]);
export const NAH = 6000, AUFGEBEN = 14000;      // ab hier geht es los, ab hier gilt es als aufgegeben (Meter)
export const SPRUNG = { hoehe: 400, tempo: 90, schraeg: 12, gut: 500, geht: 1200, knopf: 2500 };      // höchstens so viele Fuß unter der Absprunghöhe, Knoten, Grad, Meter
export const BANNER = { zeit: 90, weit: 3200, tief: 180, hoch: 1200, ab: 80, reisst: 86, schlepp: 0.55 };      // Sekunden am Himmel, Meter bis zum Ort, Meter über Grund, Knoten zum Ausrollen und Reißen, bremsende Fläche in m²

// Wo landen die Springer? Auf einer Wiese dicht beim Ort, nie im Wald, in der Stadt oder im Wasser
export function wiese(o) {
  const L = ORTE.find(q => 'o:' + q.name === o.id), los = L && L.r ? L.r : 900;
  for (let r = Math.min(los, 2500); r < 5200; r += 250) for (let i = 0; i < 16; i++) { const w = i / 16 * Math.PI * 2, x = o.x + Math.sin(w) * r, z = o.z + Math.cos(w) * r; if ([[0, 0], [130, 0], [-130, 0], [0, 130], [0, -130]].every(([a, b]) => bodenArt(x + a, z + b) === 'feld')) return { x, z }; }
  return { x: o.x, z: o.z };
}

export const SONDER = {
  springer: {
    name: 'Fallschirmspringer',
    neu: (P, R) => ({ ...wiese(P), name: 'Landewiese', y: R.plan.hoehe * FT - NN }),
    warum: (k, f) => f.p[1] < k.y - SPRUNG.hoehe * FT ? `Zu tief! Die Springer wollen aus ${R100(k.y)} Fuß springen.` : f.ias > SPRUNG.tempo * KN * f.T.tempoMal ? `Zu schnell! Erst langsamer als ${Math.round(SPRUNG.tempo * f.T.tempoMal)} Knoten.` : Math.abs(f.roll) > SPRUNG.schraeg * GRAD ? 'Erst gerade fliegen.' : null,
    knopf: (k, f) => weit(f, k) < SPRUNG.knopf ? '🪂 Springt!' : null,
    druecke: (k, f, S) => {
      const nein = SONDER.springer.warum(k, f); if (nein) { S.meldungen.push({ text: nein, art: 'warn' }); return; }
      const d = weit(f, k), gut = d < SPRUNG.geht; S.gesprungen = { x: f.p[0], y: f.p[1], z: f.p[2], vx: f.v[0], vz: f.v[2], ziel: { x: k.x, z: k.z }, daneben: d };
      return { gut, text: d < SPRUNG.gut ? `Alle vier sind draußen, ${Math.round(d / 10) * 10} Meter neben der Mitte. Sie landen genau im Kreis!` : gut ? `Alle vier sind draußen, ${Math.round(d / 10) * 10} Meter daneben. Sie müssen ein Stück zurücklaufen.` : `Zu weit weg: ${km(d)}. Die vier landen im Maisfeld und schimpfen.` };
    },
    zeile: (k, f) => { const n = SONDER.springer.warum(k, f), d = weit(f, k); return `🪂 Landewiese: ${km(d)}, auf ${uhr(f, k)} Uhr. ` + (n || (d < SPRUNG.gut ? 'Jetzt!' : 'Alles bereit, genau darüber abspringen lassen')); }
  },
  banner: {
    name: 'Werbebanner',
    neu: P => ({ x: P.x, z: P.z, name: P.name, sek: 0 }),
    warum: (k, f) => f.ias > BANNER.ab * KN * f.T.tempoMal ? `Zu schnell! Das Banner hält nur bis ${Math.round(BANNER.ab * f.T.tempoMal)} Knoten.` : null,
    knopf: (k, f) => !k.draussen && weit(f, k) < BANNER.weit ? '🚩 Banner ausrollen' : null,
    druecke: (k, f, S) => { const nein = SONDER.banner.warum(k, f); if (nein) { S.meldungen.push({ text: nein, art: 'warn' }); return; } k.draussen = true; f.schlepp = BANNER.schlepp; S.meldungen.push({ text: `Das Banner hängt. Es bremst, also gib mehr Gas. Bleib ${BANNER.zeit} Sekunden in der Nähe von ${k.name}.`, art: 'gut' }); },
    schritt: (k, f, dt, S) => {
      if (!k.draussen) return null;
      k.zerrt = f.ias > BANNER.reisst * KN * f.T.tempoMal ? (k.zerrt || 0) + dt : 0;      // ein kurzer Ruck reißt es noch nicht
      if (k.zerrt > 2) return { gut: false, text: 'Das war zu schnell: Das Banner ist gerissen und segelt davon.' };
      const h = f.hoeheGrund; k.da = weit(f, k) < BANNER.weit && h > BANNER.tief && h < BANNER.hoch; if (k.da) k.sek += dt;
      return k.sek >= BANNER.zeit ? { gut: true, text: `Ganz ${k.name} hat es gelesen. Die Winde holt das Banner wieder ein.` } : null;
    },
    zeile: (k, f) => {
      if (!k.draussen) return `🚩 ${k.name}: ${km(weit(f, k))}, auf ${uhr(f, k)} Uhr. ` + (SONDER.banner.warum(k, f) || 'Dort das Banner ausrollen');
      const noch = `noch ${Math.ceil(BANNER.zeit - k.sek)} Sekunden`, v = f.ias / KN / f.T.tempoMal;
      return `🚩 Banner: ${noch}. ` + (v > BANNER.ab ? 'Langsamer, sonst reißt es!' : weit(f, k) > BANNER.weit ? `Zurück zu ${k.name}, auf ${uhr(f, k)} Uhr` : f.hoeheGrund <= BANNER.tief ? 'Zu tief, steig etwas' : f.hoeheGrund >= BANNER.hoch ? 'Zu hoch, unten kann es keiner lesen' : 'Kreise ruhig weiter');
    }
  }
};
const R100 = y => Math.round((y + NN) / FT / 100) * 100;

// zustand: 'wartet' (auf dem Weg dorthin) → 'laeuft' (nah dran) → 'fertig'
export class Sonderjob {
  constructor(reise, job) {
    this.sonder = job.sonder; this.job = job; this.R = reise; this.E = SONDER[job.sonder]; this.k = this.E.neu(reise.plan.punkte[1], reise);
    this.zustand = 'wartet'; this.ergebnis = null; this.meldungen = []; this.gesprungen = null; this.zurueck = false; this.warDa = false;
  }
  schritt(f, dt) {
    const N = this.R.navi, d = weit(f, this.k);
    // Beim Kreisen zählt die Abweichung von der Linie nicht; danach erst wieder, wenn man zurück auf dem Weg ist
    if (this.zurueck && Math.abs(N.lage(f).ablage) < 1200) { this.zurueck = false; N.frei = false; }
    if (this.zustand === 'fertig') return;
    if (this.zustand === 'wartet') { if (f.amBoden || d > NAH) return; this.zustand = 'laeuft'; N.frei = true; }
    if (d < TREFFER) this.warDa = true; if (this.warDa) this.R.zugabe += dt / 60;
    const e = this.E.schritt && this.E.schritt(this.k, f, dt, this) || (d > AUFGEBEN ? { gut: false, text: 'Zu weit weg. Diesmal hat es nicht geklappt.' } : null); if (e) this.fertig(e, f);
  }
  fertig(e, f) { this.ergebnis = { name: this.E.name, ...e }; this.zustand = 'fertig'; this.zurueck = true; this.R.zugabe += 1; f.schlepp = 0; this.meldungen.push({ text: e.text, art: e.gut ? 'gut' : 'warn' }); }
  knopf(f) { return this.zustand === 'laeuft' ? this.E.knopf(this.k, f) : null; }
  druecke(f) { if (!this.knopf(f)) return; const e = this.E.druecke(this.k, f, this); if (e) this.fertig(e, f); }
  get zeile() { return this.zustand === 'laeuft' ? f => this.E.zeile(this.k, f) : null; }
  get ziel() { return this.zustand === 'laeuft' ? { x: this.k.x, z: this.k.z, name: this.k.name } : null; }
}
