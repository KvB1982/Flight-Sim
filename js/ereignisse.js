// Flugsimulator – was unterwegs passieren kann: Auf manchen Überlandflügen kommt eine Überraschung (Review Spielspaß, Schritt 5). Ohne Grafik,
// damit tools/unterwegs.mjs alles durchfliegen kann.
// Alles ist freiwillig: Das Spiel hält an, fragt, und „Nein danke“ kostet nichts. Höchstens eine Überraschung je Flug.
//
// Ein neues Ereignis ist ein Eintrag in EREIGNISSE:
//   wann(R, f, wuerfel) : passt es hier? Gibt einen Merkzettel k zurück (oder null)
//   karte(k)            : { titel, text, knoepfe: [[Kennung, Text], …] } – der letzte Knopf ist immer der ohne Mehrarbeit
//   los(k, wahl, R, f)  : der Spieler hat gewählt. Zurück: true = es läuft jetzt eine Aufgabe, false = schon vorbei
//   schritt(k, R, f, dt): jedes Bild, solange die Aufgabe läuft. Zurück: null oder { gut, text }
//   zeile(k, f)         : der kurze Satz, der so lange oben im Bild steht
// R = die Reise (ueberland.js), f = das Flugzeug
import { FT, GRAD } from './flugzeuge.js';
import { PLAETZE, ORTE, SEEN, bodenHoehe, hoechstesZwischen, NN, NM } from './region.js';

const klemme = (v, a, b) => Math.max(a, Math.min(b, v)), wickel = w => { while (w > Math.PI) w -= 2 * Math.PI; while (w < -Math.PI) w += 2 * Math.PI; return w; };
const weit = (f, k) => Math.hypot(k.x - f.p[0], k.z - f.p[2]);
const km = m => (m / 1000).toFixed(1).replace('.', ',') + ' km';
// „auf 10 Uhr“: So sagen Piloten, wo etwas ist. 12 Uhr ist genau vorn, 3 Uhr rechts, 6 Uhr hinten.
export function uhr(f, k) { const w = wickel(Math.atan2(-(k.x - f.p[0]), k.z - f.p[2]) - f.kurs) / GRAD; return ((Math.round(w / 30) + 11) % 12 + 12) % 12 + 1; }
// ein Ort, von der Nase aus gesehen: so viele Meter voraus und nach rechts
const voraus = (f, vor, rechts) => ({ x: f.p[0] - Math.sin(f.kurs) * vor - Math.cos(f.kurs) * rechts, z: f.p[2] + Math.cos(f.kurs) * vor - Math.sin(f.kurs) * rechts });

// Ein anderer Flugplatz, auf den man ausweichen kann: nah am alten Ziel, gut erreichbar, kein Berg im Weg
export function ausweichPlatz(R, f) {
  const Z = R.ziel, y = R.plan.hoehe * FT - NN;
  return PLAETZE.filter(P => P !== Z && P !== R.start && !P.tal && P.lang >= 600).map(P => ({ P, d: Math.hypot(P.mx - f.p[0], P.mz - f.p[2]), e: Math.hypot(P.mx - Z.mx, P.mz - Z.mz) }))
    .filter(q => q.d > 15000 && q.d < 60000 && hoechstesZwischen(f.p[0], f.p[2], q.P.mx, q.P.mz) + 200 < y).sort((a, b) => a.d + a.e - b.d - b.e).map(q => q.P)[0] || null;
}

export const EREIGNISSE = [
  { id: 'ballon', name: 'Der Heißluftballon',
    wann: (R, f, w) => { const k = voraus(f, 4200, w() < 0.5 ? 900 : -900); k.y = Math.max(bodenHoehe(k.x, k.z) + 220, f.p[1] - 40); return k; },
    karte: k => ({ titel: '🎈 Ein Heißluftballon!', text: `Etwas neben deinem Weg schwebt ein Ballon. Die Leute im Korb winken. Fliegst du vorbei und machst ein Foto? Dafür musst du näher als 700 Meter heran, aber nie näher als 150.`, knoepfe: [['ja', 'Foto machen'], ['nein', 'Weiterfliegen']] }),
    los: (k, wahl) => wahl === 'ja',
    schritt: (k, R, f) => {
      const d = Math.hypot(weit(f, k), k.y - f.p[1]); k.nah = Math.min(k.nah ?? Infinity, d);
      if (d < 150) return { gut: false, text: 'Zu nah am Ballon! Der Wirbel hinter dem Flugzeug schaukelt den Korb. Nächstes Mal mehr Abstand halten.' };
      if (k.nah < 700 && d > k.nah + 60) return { gut: true, text: `Foto gemacht, aus ${Math.round(k.nah / 10) * 10} Metern. Der Ballonfahrer funkt: Danke fürs Winken!` };
      return d > 9000 ? { gut: false, text: 'Der Ballon ist zu weit weg. Vielleicht beim nächsten Mal.' } : null;
    },
    zeile: (k, f) => `🎈 Ballon: ${km(weit(f, k))}, auf ${uhr(f, k)} Uhr. Näher als 700 m, nicht näher als 150 m` },
  { id: 'luftbild', name: 'Das Luftbild',
    wann: (R, f, w) => {
      const da = [...ORTE.map(o => ({ x: o.x, z: o.z, name: o.name, see: false })), ...SEEN.map(s => ({ x: s.x, z: s.z, name: s.name, see: true }))]
        .filter(k => { const d = weit(f, k), u = Math.abs(wickel(Math.atan2(-(k.x - f.p[0]), k.z - f.p[2]) - f.kurs)); return d > 3000 && d < 11000 && u < 60 * GRAD && f.p[1] - bodenHoehe(k.x, k.z) > 250; });
      return da.length ? { ...da[Math.floor(w() * da.length)] } : null;
    },
    karte: k => ({ titel: '📷 Ein Luftbild, bitte', text: `Am Funk meldet sich die Zeitung: Sie braucht für morgen ein Luftbild. Motiv: ${k.name}. Flieg genau darüber, höchstens einen Kilometer daneben, und danach wieder auf deinen Kurs.`, knoepfe: [['ja', 'Mach ich'], ['nein', 'Heute nicht']] }),
    los: (k, wahl) => wahl === 'ja',
    schritt: (k, R, f) => { const d = weit(f, k); return d < 1000 ? { gut: true, text: `Klick! ${k.name} ist im Kasten. Jetzt zurück auf deinen Kurs.` } : d > 22000 ? { gut: false, text: `${k.name} liegt schon weit hinter uns. Die Zeitung nimmt ein anderes Bild.` } : null; },
    zeile: (k, f) => `📷 ${k.name}: ${km(weit(f, k))}, auf ${uhr(f, k)} Uhr. Genau darüberfliegen` },
  { id: 'blass', name: 'Der blasse Fluggast', gast: true,
    wann: () => ({ ruhig: 0, wild: 0, mal: 0, zeit: 0 }),
    karte: () => ({ titel: '🤢 Dein Fluggast ist blass', text: 'Der Mann neben dir sagt nichts mehr und schaut starr geradeaus. Ihm ist schlecht. Flieg anderthalb Minuten lang ganz ruhig: höchstens 15 Grad Schräglage, sanft steigen und sinken.', knoepfe: [['ja', 'Ganz ruhig fliegen'], ['nein', 'Er schafft das schon']] }),
    los: (k, wahl) => wahl === 'ja',
    schritt: (k, R, f, dt) => {
      const wild = Math.abs(f.roll) > 15 * GRAD || Math.abs(f.steig) > 700 * FT / 60; k.zeit += dt;
      if (wild) { k.wild += dt; if (!k.gemeldet && k.wild > 1.5) { k.gemeldet = true; k.mal++; } } else { k.ruhig += dt; k.wild = 0; k.gemeldet = false; }
      if (k.mal > 3) return { gut: false, text: 'Zu wackelig. Zum Glück lag eine Tüte in der Türtasche.' };
      return k.ruhig >= 90 ? { gut: true, text: 'Er lächelt wieder und schaut sogar aus dem Fenster. Das war gutes Fliegen!' } : null;
    },
    zeile: k => `🤢 Ruhig fliegen: noch ${Math.ceil(90 - k.ruhig)} Sekunden, höchstens 15° schräg` },
  { id: 'traktor', name: 'Der Traktor auf der Bahn', umleiten: true,
    wann: (R, f) => { const P = ausweichPlatz(R, f); return P && !R.ziel.gross ? { P, ziel: R.ziel.name, dreh: 0, alt: f.kurs } : null; },
    karte: k => ({ titel: '🚜 Die Bahn ist gesperrt', text: `Der Flugleiter von ${k.ziel} meldet: Auf der Bahn steht ein Traktor mit einem Platten. Du kannst einen vollen Kreis fliegen und warten, bis er weg ist, oder nach ${k.P.name} ausweichen.`, knoepfe: [['um', `Nach ${k.P.name} ausweichen`], ['kreis', 'Einen Kreis fliegen und warten']] }),
    los: (k, wahl, R, f) => { if (wahl === 'um') { R.leiteUm(f, k.P); k.text = `Neues Ziel: ${k.P.name}. Der Pfeil und der Planzettel zeigen schon dorthin.`; return false; } k.alt = f.kurs; return true; },
    schritt: (k, R, f) => { k.dreh += wickel(f.kurs - k.alt); k.alt = f.kurs; return Math.abs(k.dreh) > 330 * GRAD ? { gut: true, text: `Der Traktor ist weg, die Bahn in ${k.ziel} ist frei. Weiter auf deinem Kurs.` } : null; },
    zeile: k => `🚜 Warten: einen vollen Kreis fliegen, ${Math.round(klemme(Math.abs(k.dreh) / GRAD, 0, 360) / 10) * 10}° von 360°` },
  { id: 'dunst', name: 'Der Dunst', umleiten: true,
    wann: (R, f) => { const P = ausweichPlatz(R, f); return P && !R.wetter.sicht ? { P, ziel: R.ziel.name } : null; },
    karte: k => ({ titel: '🌫️ Es wird diesig', text: `Vor dir verschwimmt der Horizont. Die Sicht geht auf 7 Kilometer zurück. Das reicht noch zum Fliegen, aber du siehst den Platz erst spät. Weiter nach ${k.ziel} oder lieber nach ${k.P.name}?`, knoepfe: [['um', `Nach ${k.P.name} ausweichen`], ['weiter', `Weiter nach ${k.ziel}`]] }),
    sicht: 7000,
    los: (k, wahl, R, f) => { if (wahl === 'um') { R.leiteUm(f, k.P); k.text = `Vorsichtig entschieden. Neues Ziel: ${k.P.name}, der Pfeil zeigt schon dorthin.`; } else k.text = 'Halte dich an Kurs und Karte, dann findest du den Platz auch bei diesiger Luft.'; return false; },
    schritt: () => null, zeile: () => '' }
];

export const CHANCE = 0.8;                 // so oft passiert auf einem Überlandflug überhaupt etwas
const NACHHER = 1;                         // so viele Minuten bekommt man zusätzlich, um wieder auf den Weg zu kommen

// Ein Flug lang: wartet auf eine ruhige Stelle, zeigt die Karte, begleitet die Aufgabe
// zustand: 'wartet' → 'karte' (das Spiel steht) → 'laeuft' → 'fertig'
export class Unterwegs {
  constructor(reise, { zufall = Math.random, nur = null, an = true, ohneUmleiten = false, gast = true } = {}) {
    this.gast = gast;                      // sitzt jemand mit im Flugzeug? (bei Paketen und Fotoflügen nicht)
    this.ohneUmleiten = ohneUmleiten;      // mit einem Auftrag an Bord wird nicht umgeleitet: Die Lieferung muss ans Ziel
    this.R = reise; this.w = zufall; this.zustand = an && (nur || zufall() < CHANCE) ? 'wartet' : 'fertig'; this.ab = 0.2 + zufall() * 0.35; this.nur = nur;
    this.E = null; this.k = null; this.ergebnis = null; this.meldungen = []; this.sicht = null; this.ruhe = 0;
  }
  // Wie viel vom Weg ist geschafft (0 bis 1)?
  anteil(f) { const N = this.R.navi, L = N.lage(f); return (N.nr - 1 + klemme(L.entlang / L.lang, 0, 1)) / (this.R.plan.punkte.length - 1); }
  passt(f) {
    const R = this.R, L = R.navi.lage(f), l = Math.hypot(f.p[0] - R.ziel.mx, f.p[2] - R.ziel.mz), s = Math.hypot(f.p[0] - R.start.mx, f.p[2] - R.start.mz);
    return !f.amBoden && !f.bruch && f.hoeheGrund > 280 && !R.funk.frage && Math.abs(f.roll) < 12 * GRAD && L.weit > 2500 && l > 13000 && s > 6000 && this.anteil(f) > this.ab;
  }
  schritt(f, dt) {
    const R = this.R;
    if (this.zustand === 'wartet') {
      this.ruhe = this.passt(f) ? this.ruhe + dt : 0; if (this.ruhe < 3) return;
      const topf = EREIGNISSE.filter(e => (!this.nur || e.id === this.nur) && !(this.ohneUmleiten && e.umleiten) && (this.gast || !e.gast)).map(e => [this.w(), e]).sort((a, b) => a[0] - b[0]);
      for (const [, e] of topf) { const k = e.wann(R, f, this.w); if (k) { this.E = e; this.k = k; this.zustand = 'karte'; R.rafferAus(); return; } }
      this.ruhe = -20; return;            // hier passt gerade nichts, in ein paar Sekunden noch einmal schauen
    }
    if (this.zustand === 'laeuft') {
      R.zugabe += dt / 60; const e = this.E.schritt(this.k, R, f, dt);
      if (e) { this.ergebnis = { name: this.E.name, ...e }; this.zustand = 'fertig'; this.zurueck = true; R.zugabe += NACHHER; this.meldungen.push({ text: e.text, art: e.gut ? 'gut' : 'warn' }); }
    }
    // Nach dem Umweg zählt die Abweichung von der Linie erst wieder, wenn man zurück auf dem Weg ist
    if (this.zurueck && Math.abs(R.navi.lage(f).ablage) < 1200) { this.zurueck = false; R.navi.frei = false; }
  }
  // Der Spieler hat auf der Karte gewählt
  waehle(i, f) {
    if (this.zustand !== 'karte') return; const kn = this.E.karte(this.k).knoepfe[i]; if (!kn) return;
    const laeuft = this.E.los(this.k, kn[0], this.R, f); this.sicht = this.E.sicht || null;
    if (laeuft) { this.zustand = 'laeuft'; this.R.navi.frei = true; return; }
    this.zustand = 'fertig'; if (this.k.text) { this.ergebnis = { name: this.E.name, gut: true, text: this.k.text }; this.meldungen.push({ text: this.k.text, art: 'info' }); }
  }
  get zeile() { return this.zustand === 'laeuft' ? f => this.E.zeile(this.k, f) : null; }
  // Wohin der rosa Pfeil zeigt, solange eine Aufgabe an einem Ort läuft
  get ziel() { const k = this.k; return this.zustand === 'laeuft' && k.x !== undefined ? { x: k.x, z: k.z, name: k.name || 'Ballon' } : null; }
  get ballon() { return this.E && this.E.id === 'ballon' ? this.k : null; }
}
