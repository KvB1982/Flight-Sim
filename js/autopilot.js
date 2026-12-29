// Flugsimulator – der Autopilot. Ohne Grafik, damit ihn auch das Prüfwerkzeug (tools/autopilot.mjs) fliegen kann.
// Er kann drei Dinge, jedes einzeln an und aus:
//   'hoehe' : hält eine Höhe (mit dem Höhenruder) und steigt oder sinkt dorthin, wenn man eine andere einstellt
//   'kurs'  : hält einen Kurs (mit dem Querruder) und dreht dorthin, wenn man einen anderen einstellt
//   'tempo' : hält ein Tempo (mit dem Gashebel)
//   'anflug': fliegt einen ILS-Anflug (seit Stufe 5): fängt erst den Landekurs ein, dann den Gleitweg, und sinkt mit 3° zur Bahn.
//   'route' : der Flugcomputer (nur im Jet): fliegt Kurs, Höhe und Tempo des Flugplans bis in den Endanflug, dann übernimmt 'anflug'
// Der Jet kann mit dem ILS auch selbst landen (T.landung): abfangen, Gas raus, aufsetzen, auf der Mitte ausrollen, bremsen.
//             Dafür muss ein ILS eingestellt sein (ap.ils, siehe js/ils.js). Unter 200 ft schaltet er sich ab – landen muss man selbst.
// Er fliegt nach den Instrumenten, genau wie ein echter: Zeigt der Höhenmesser oder der Kurskreisel falsch
// (beim ganzen Flug, wenn man sie nicht eingestellt hat), hält er eben die falsche Höhe oder den falschen Kurs.
// Wie die Hilfen bewegt er nur Ruder und Gas – die Physik bleibt dieselbe.
import { KN, FT, GRAD, FLUGZEUGE } from './flugzeuge.js';
import { GLEITWEG, ILS_LISTE } from './ils.js';
import { Flugcomputer } from './flugcomputer.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wickel = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

// ---------------------------------------------------------------- Zahlen zum Einstellen (alle geschätzt)
export const TEILE = ['hoehe', 'kurs', 'tempo', 'anflug', 'route'];
export const NAMEN = { hoehe: 'Höhe', kurs: 'Kurs', tempo: 'Tempo', anflug: 'Anflug (ILS)', route: 'Flugplan' };
// Welche Teile hat dieses Flugzeug? „route“ (der Flugcomputer fliegt den ganzen Plan ab, js/flugcomputer.js) gibt es nur im Verkehrsflugzeug mit einem Flugplan
export const teileFuer = (f, reise) => TEILE.filter(k => k !== 'route' || (f.T.computer && reise));
const LOC_FANG = 1.8;         // so nah (in Punkten) muss die Landekurs-Nadel an der Mitte sein, damit er den Landekurs einfängt
const GS_FANG = 0.4;          // … und die Gleitweg-Nadel, damit er den Gleitweg einfängt (oder man kommt von unten hindurch)
const LOC_SCHRAEG = 20 * GRAD;
const AN_AB = 150;            // erst ab so vielen Metern über dem Boden lässt er sich einschalten (500 ft)
const AUS_UNTER = 60;         // tiefer als so viele Meter über dem Boden schaltet er sich ab (200 ft): Landen muss man selbst
const ABFANGEN = 22;          // so hoch über dem Boden (m) beginnt der Jet mit dem Abfangen
const SCHRAEG = 22 * GRAD;    // so schräg legt er das Flugzeug höchstens in die Kurve
const LANGSAM = f => f.T.autopilot.langsam * KN;      // langsamer lässt der Höhen-Halter das Flugzeug nicht werden: Dann gibt er lieber Höhe auf
const GRIFF = 0.5;            // Knüppel weiter als so (und länger als GRIFF_ZEIT) bewegt = „Ich fliege wieder selbst“
const GRIFF_ZEIT = 0.4;
const TRIMMEN = 0.08;         // so schnell trimmt er nach, was er am Höhenruder hält (damit beim Ausschalten nichts ruckt)
const grenzen = (was, f) => was === 'hoehe' ? [0, (f && f.T.autopilot.hoch || 12000) * FT] : was === 'tempo' ? (f ? f.T : FLUGZEUGE.lerche).autopilot.tempo.map(v => v * KN) : null;
export const STUFE = { hoehe: 100 * FT, kurs: 1 * GRAD, tempo: 5 * KN };       // so viel ändert ein Tipp auf − oder ＋

// Was die Instrumente zeigen (danach fliegt der Autopilot)
const zeigt = {
  hoehe: f => f.p[1] + (f.nn || 0) + (f.hoeheFehler || 0),
  kurs: f => f.kurs + (f.kursFehler || 0),
  tempo: f => f.iasZeigt ?? f.ias
};
// … und als Text für die Anzeige
export const sollText = {
  hoehe: v => Math.round(v / FT / 100) * 100 + ' ft',
  kurs: v => String(Math.round(((v / GRAD) % 360 + 360) % 360) || 360).padStart(3, '0') + '°',
  tempo: v => Math.round(v / KN) + ' kn',
  anflug: v => ['wartet auf Landekurs', 'Landekurs', 'Landekurs + Gleitweg', 'fängt ab', 'rollt aus'][v] || '',
  route: v => v || ''
};

export class Autopilot {
  constructor() { this.neu(); }
  neu() {
    this.an = { hoehe: false, kurs: false, tempo: false, anflug: false, route: false }; this.soll = { hoehe: 0, kurs: 0, tempo: 0, anflug: 0, route: '' }; this.steigVor = 0;
    this.meldungen = []; this.gas = null; this.gasAlt = null; this.iH = 0; this.iG = 0; this.iK = 0; this.griffH = 0; this.griffQ = 0; this.warnZeit = 0; this.gewaehlt = 'hoehe';
  }
  get aktiv() { return this.an.hoehe || this.an.kurs || this.an.tempo || this.an.anflug; }
  // Was das ILS gerade misst (js/ils.js). Ohne ILS geht der Teil „Anflug“ nicht.
  get ilsJetzt() { return this.ils && this.ils.I && this.ils.m ? this.ils.m : null; }
  sag(text, art = 'info') { this.meldungen.push({ text, art }); }
  // Darf er gerade an sein? Gibt den Grund zurück, warum nicht (oder null = ja). ein = true: Er soll gerade eingeschaltet werden.
  nein(f, ein) {
    if (f.bruch) return 'Das Flugzeug ist kaputt.';
    if (f.sys && !f.sys.haupt) return 'Der Autopilot braucht Strom: Der Hauptschalter ist aus.';
    if (!ein && f.T.landung && this.an.anflug && this.soll.anflug >= 2) return null;      // der Jet landet selbst
    if (f.amBoden) return 'Der Autopilot geht nur in der Luft.';
    if (f.hoeheGrund < (ein ? AN_AB : AUS_UNTER)) return ein ? 'Zu tief für den Autopiloten (mindestens 500 ft über dem Boden).' : 'Unter 200 ft fliegst du selbst – landen kann der Autopilot nicht.';
    if (f.abriss > 0.3 || f.trudelt > 0.3 || Math.abs(f.roll) > 45 * GRAD || Math.abs(f.nick) > 25 * GRAD) return ein ? 'Erst ruhig fliegen, dann den Autopiloten einschalten.' : 'Das Flugzeug fliegt zu wild – du musst es selbst abfangen!';
    return null;
  }
  // Ein Teil an- oder ausschalten. Beim Einschalten merkt er sich, was das Instrument gerade zeigt (Höhe auf 100 ft, Kurs auf 1°, Tempo auf 5 kn genau).
  schalte(was, f) {
    this.gewaehlt = was;
    if (this.an[was]) { this.aus(was, `Autopilot ${NAMEN[was]}: aus.`); return false; }
    const nein = this.nein(f, true);
    if (nein) { this.sag(nein, 'warn'); return false; }
    if (was === 'route') return this.ladePlan(f);
    if (was === 'anflug') {
      const m = this.ilsJetzt;
      if (!m) { this.sag('Für den Anflug erst ein ILS einstellen (Taste F4 oder Knopf „ILS“).', 'warn'); return false; }
      if (!m.locDa) { this.sag(`Das ILS ${this.ils.I.name} kommt hier nicht an. Flieg näher heran (Fahne „LOC“ muss weg sein).`, 'warn'); return false; }
      this.an.anflug = true; this.soll.anflug = 0; this.iK = 0; this.griffH = this.griffQ = 0;
      this.sag(`Autopilot Anflug bereit für ${this.ils.I.name}: Er fängt den Landekurs ein, sobald die Nadel in die Mitte wandert. Bis dahin Kurs und Höhe selbst oder mit dem Autopiloten halten.`, 'gut');
      return true;
    }
    const s = STUFE[was], g = grenzen(was, f), v = Math.round(zeigt[was](f) / s) * s;
    this.soll[was] = g ? clamp(v, g[0], g[1]) : v; this.an[was] = true;
    if (was === 'hoehe') { this.iH = clamp(f.nick, -0.2, 0.25); this.steigAlt = null; }          // dort weitermachen, wo die Nase gerade steht – dann ruckt nichts
    if (was === 'tempo') { this.iG = f.gas; this.gas = this.gasAlt = null; }
    if (was === 'kurs') this.iK = 0;
    this.griffH = this.griffQ = 0;
    this.sag(`Autopilot hält ${NAMEN[was]} ${sollText[was](this.soll[was])}.` + (was === 'tempo' ? ' Gashebel bewegen = aus.' : ' Knüppel kräftig bewegen = aus.'), 'gut');
    return true;
  }
  // Ziel verstellen: r = −1 oder +1 (eine Stufe). Geht auch, wenn der Teil aus ist – dann ist es schon einmal eingestellt.
  stelle(was, r, f) {
    if (was === 'anflug' || was === 'route') return;    // beim Anflug gibt es nichts einzustellen
    this.gewaehlt = was; if (this.an.route && was !== 'route') this.aus('route', 'Flugcomputer aus: Du stellst die Ziele wieder selbst ein.');
    if (!this.an[was] && f) { const s = STUFE[was]; this.soll[was] = Math.round(zeigt[was](f) / s) * s; }
    const g = grenzen(was, f);
    this.soll[was] += r * STUFE[was];
    if (g) this.soll[was] = clamp(this.soll[was], g[0], g[1]); else this.soll[was] = wickel(this.soll[was]);
  }
  aus(was, grund, art = 'info') {
    if (!this.an[was]) return;
    this.an[was] = false; if (was === 'tempo') this.gas = this.gasAlt = null; if (was === 'anflug') this.soll.anflug = 0;
    if (this.an.route && (was === 'hoehe' || was === 'kurs' || was === 'tempo') && !this.still) { this.an.route = false; this.soll.route = ''; }
    if (was === 'route') this.soll.route = '';
    if (grund) this.sag(grund, art);
  }
  // Den Flugplan in den Flugcomputer laden und losfliegen: Kurs, Höhe und Tempo gehen mit an
  ladePlan(f) {
    if (!this.plan) { this.sag('Der Flugcomputer braucht einen Flugplan.', 'warn'); return false; }
    this.fc = new Flugcomputer(this.plan, f.T); if (!this.fc.suche(f)) { this.sag('Der Flugcomputer findet dich nicht auf dem Plan. Flieg näher an die Linie heran.', 'warn'); return false; }
    if (!this.an.hoehe) { this.iH = clamp(f.nick, -0.2, 0.25); this.steigAlt = f.steig; } if (!this.an.tempo) { this.iG = f.gas; this.gas = this.gasAlt = null; } this.iK = 0; this.an.hoehe = this.an.kurs = this.an.tempo = this.an.route = true; this.griffH = this.griffQ = 0;
    this.sag('Flugcomputer fliegt den Plan ab: Kurs, Höhe und Tempo. Klappen und Räder bewegst du.', 'gut'); return true;
  }
  alleAus(grund, art = 'warn') { if (!this.aktiv) return; for (const k of TEILE) this.aus(k); if (grund) this.sag(grund, art); }
  // Einmal je Bild: Fliegt der Pilot wieder selbst? Geht es überhaupt noch? pilot = was der Mensch gerade steuert.
  pruefe(f, pilot, dt) {
    if (!this.aktiv) return;
    const nein = this.nein(f, false);
    if (nein) { this.alleAus('Autopilot aus: ' + nein); return; }
    // Wer kräftig am Knüppel zieht oder ihn zur Seite legt, übernimmt wieder selbst. Kleine Bewegungen (eine unruhige Hand) zählen nicht.
    const anH = this.an.anflug && this.soll.anflug >= 2, anQ = this.an.anflug && this.soll.anflug >= 1;
    this.griffH = (this.an.hoehe || anH) && Math.abs(pilot.hoehe) > GRIFF ? this.griffH + dt : 0;
    this.griffQ = (this.an.kurs || anQ) && Math.abs(pilot.quer) > GRIFF ? this.griffQ + dt : 0;
    if (this.griffH > GRIFF_ZEIT) { this.aus('hoehe', 'Autopilot Höhe aus: Du steuerst die Höhe wieder selbst.', 'warn'); if (anH) this.aus('anflug', 'Autopilot Anflug aus: Du fliegst den Gleitweg wieder selbst.', 'warn'); }
    if (this.griffQ > GRIFF_ZEIT) { this.aus('kurs', 'Autopilot Kurs aus: Du steuerst den Kurs wieder selbst.', 'warn'); if (anQ) this.aus('anflug', 'Autopilot Anflug aus: Du fliegst den Landekurs wieder selbst.', 'warn'); }
    // Flugcomputer: Ziele aus dem Plan holen. Vor dem Endanflug stellt er das ILS der Landebahn ein und macht den Teil „Anflug“ scharf.
    if (this.an.route) {
      const S = this.fc.schritt(f, dt); this.soll.tempo = S.tempo * KN; this.soll.route = S.text; this.steigVor = 0;
      if (this.an.kurs) this.soll.kurs = wickel(S.kurs - f.spur + zeigt.kurs(f)); if (this.an.hoehe) { this.soll.hoehe = S.hoehe * FT; this.steigVor = S.steig; }
      if (S.anflug && !this.an.anflug && this.ils) {
        const I = ILS_LISTE.find(x => x.P === this.plan.ziel && x.ende === this.plan.anflug.ende);
        if (I) { if (this.ils.I !== I) { this.ils.I = I; this.ils.anflugNeu(); this.sag(`Flugcomputer: ILS ${I.name} eingestellt, Anflug bereit.`, 'gut'); } this.an.anflug = true; this.soll.anflug = 0; this.ilsWarte = true; }
        else if (S.ende) { this.alleAus('Flugcomputer: Diese Bahn hat kein ILS. Ab hier fliegst du von Hand.'); return; }
      }
    }
    // Anflug: Ist das ILS weg, geht er aus. Sonst schaut er, ob er Landekurs und Gleitweg einfangen kann.
    if (this.an.anflug) {
      const m = this.ilsJetzt;
      if (this.soll.anflug >= 3) { /* schon beim Aufsetzen */ }
      else if (this.ilsWarte && (!m || !m.locDa)) { /* vom Flugcomputer scharf gemacht, der Sender kommt noch */ }
      else if (!m || !m.locDa) this.aus('anflug', 'Autopilot Anflug aus: kein ILS-Signal mehr.', 'warn');
      else if (this.soll.anflug === 0 && Math.abs(m.loc) < LOC_FANG) {
        this.soll.anflug = 1; this.iK = 0; this.ilsWarte = false; this.still = true; this.aus('kurs'); this.still = false;
        this.sag('Autopilot: Landekurs eingefangen. Er folgt jetzt der senkrechten Nadel.', 'gut');
      } else if (this.soll.anflug === 1 && m.gsDa && (Math.abs(m.gs) < GS_FANG || (m.gs > 0 && this.gsVorher < 0))) {
        this.soll.anflug = 2; this.iH = clamp(f.nick, -0.2, 0.25); this.still = true; this.aus('hoehe'); this.still = false; this.steigVor = 0;
        this.sag(`Autopilot: Gleitweg eingefangen. Er sinkt mit 3° zur Bahn. Klappen und Tempo machst du (${Math.round(65 * f.T.tempoMal)} bis ${Math.round(70 * f.T.tempoMal)} kn). ` + (f.T.landung ? 'Er landet auch selbst: Räder und Klappen nicht vergessen!' : 'Unter 200 ft landest du selbst.'), 'gut');
      }
      // Der Jet landet selbst: dicht über der Bahn abfangen, nach dem Aufsetzen auf der Mitte ausrollen
      if (f.T.landung && this.soll.anflug === 2 && f.hoeheGrund < ABFANGEN) { this.soll.anflug = 3; this.sinkAb = Math.max(1.2, -f.steig); this.still = true; this.aus('tempo'); this.still = false; this.an.route = false; }
      if (this.soll.anflug === 3 && f.amBoden) { this.soll.anflug = 4; this.sag('Gelandet. Der Autopilot bremst und hält die Mitte.', 'gut'); }
      if (this.soll.anflug === 4 && f.grund < 14) { this.alleAus(); this.sag('Autopilot aus: Ab jetzt rollst du selbst.', 'gut'); return; }
      this.gsVorher = m && m.gsDa ? m.gs : -9;
    }
    // Der Autopilot bewegt den Gashebel selbst. Steht er anders, als der Autopilot ihn hingestellt hat, war es der Pilot.
    if (this.an.tempo && this.gasAlt !== null && Math.abs(pilot.gas - this.gasAlt) > 0.002) this.aus('tempo', 'Autopilot Tempo aus: Du gibst wieder selbst Gas.', 'warn');
    // Hält er die Höhe, aber das Gas reicht nicht, wird das Flugzeug langsam: Dann warnt er (und gibt Höhe auf, siehe steuer)
    this.warnZeit -= dt;
    if (this.an.hoehe && !this.an.tempo && zeigt.tempo(f) < LANGSAM(f) + 1 && this.warnZeit <= 0) { this.warnZeit = 12; this.sag('Autopilot: zu langsam, um die Höhe zu halten – mehr Gas!', 'warn'); }
  }
  // In jedem Rechenschritt: vor = was ohne Autopilot ans Flugzeug ginge (Pilot oder Zeitraffer). Zurück kommt dasselbe,
  // nur dass der Autopilot seine Teile übernommen hat. hilfe = 'leicht' | 'mittel' | 'echt' (bei „leicht“ trimmt schon die Hilfe).
  steuer(f, vor, dt, hilfe) {
    if (!this.aktiv) return vor;
    const a = { ...vor };
    if (this.an.anflug && this.soll.anflug === 4) return this.rolleAus(f, a);
    if (this.an.kurs && !(this.an.anflug && this.soll.anflug >= 1)) {
      // Was am Ende noch fehlt (ein, zwei Grad – der Propeller zieht, die Hilfe „leicht“ richtet die Flügel auf), merkt er sich und hält dagegen
      const fehl = wickel(this.soll.kurs - zeigt.kurs(f));
      this.iK = Math.abs(fehl) < 5 * GRAD ? clamp(this.iK + fehl * 0.3 * dt, -4 * GRAD, 4 * GRAD) : this.iK;
      const roll = clamp(1.4 * fehl + this.iK, -SCHRAEG, SCHRAEG);
      a.quer = clamp(2.5 * (roll - f.roll) - 0.6 * f.w[2], -1, 1);
    }
    const m = this.an.anflug ? this.ilsJetzt : null, aQ = m && this.soll.anflug >= 1, aH = m && this.soll.anflug >= 2;
    if (aQ) {
      // Landekurs: Er fliegt nach der Spur über Grund (so gleicht er den Wind von allein aus) und dreht umso mehr zur Mitte, je weiter er daneben ist
      const spur = Math.atan2(-f.v[0], f.v[2]), zurMitte = clamp(-m.quer / 900, -0.5, 0.5);
      // Bleibt er dauernd ein paar Meter daneben, merkt er sich das und hält dagegen
      if (Math.abs(m.quer) < 120) this.iK = clamp(this.iK - m.quer * 0.00012 * dt, -0.06, 0.06);
      const fehl = wickel(this.ils.I.kurs + zurMitte + this.iK - spur);
      const roll = clamp(2.2 * fehl, -LOC_SCHRAEG, LOC_SCHRAEG);
      a.quer = clamp(2.5 * (roll - f.roll) - 0.6 * f.w[2], -1, 1);
    }
    if (this.an.hoehe || aH) {
      // Höhe halten oder (beim Anflug) auf dem Gleitweg sinken: So schnell sinken, wie es 3° bei diesem Tempo über Grund verlangen, und den Rest nachregeln
      const ueberGrund = Math.hypot(f.v[0], f.v[2]);
      let steigSoll = aH ? clamp(-ueberGrund * Math.tan(GLEITWEG) + (m.sollHoch - m.hoch) * 0.15, -6, 1) : clamp((this.soll.hoehe - zeigt.hoehe(f)) * (f.T.linie ? 0.12 : 0.25) + this.steigVor, -(f.T.autopilot.steigen || 500) * FT / 60 * 1.2, (f.T.autopilot.steigen || 500) * FT / 60);
      // Nie in den Abriss ziehen: Wird es zu langsam, lässt er die Nase sinken, bis das Tempo wieder reicht
      if (this.soll.anflug === 3) { steigSoll = -Math.min(this.sinkAb, 0.35 + f.hoeheGrund * 0.16); a.gas = clamp((f.hoeheGrund - 4) / 30, 0, f.gas); }      // abfangen: je tiefer, desto langsamer sinken
      else steigSoll = Math.min(steigSoll, (zeigt.tempo(f) - LANGSAM(f)) * 1.2);
      // Je schneller, desto mehr Steigen macht schon ein Grad Nase: Der Jet bekommt deshalb kleinere, weichere Befehle
      const jet = !!f.T.duese, v = jet ? 55 / Math.max(55, f.tas || ueberGrund) * (this.soll.anflug === 3 ? 3 : 1) : 1;
      if (jet && this.soll.anflug !== 3) steigSoll = this.steigAlt = clamp(steigSoll, (this.steigAlt ?? f.steig) - 1.5 * dt, (this.steigAlt ?? f.steig) + 1.5 * dt); else this.steigAlt = null;
      const fehl = steigSoll - f.steig;
      this.iH = clamp(this.iH + fehl * 0.006 * v * dt, -0.25, 0.3);
      const nick = clamp(0.03 * v * fehl + this.iH, -0.2, 0.25);
      a.hoehe = clamp(3.5 * (nick - f.nick) + (jet ? 2.4 : 0.9) * f.w[0], -1, 1);
      // Was er dauernd halten muss, trimmt er langsam weg – wie der Trimm-Motor eines echten Autopiloten
      if (hilfe !== 'leicht') f.trimm = clamp(f.trimm + a.hoehe * TRIMMEN * dt, -1, 1);
    }
    if (this.an.tempo) {
      const fehl = this.soll.tempo - zeigt.tempo(f);                       // m/s zu langsam
      this.iG = clamp(this.iG + fehl * 0.02 * dt, 0, 1);
      a.gas = this.gas = clamp(0.1 * fehl + this.iG, 0, 1);
    }
    return a;
  }
  // Nach der automatischen Landung: Gas raus, Nase auf die Bahn, bremsen, mit dem Bugrad auf der Mitte bleiben
  rolleAus(f, a) {
    const m = this.ilsJetzt, fehl = m ? wickel(this.ils.I.kurs - f.kurs) : 0, q = m ? m.quer : 0;
    a.gas = this.gas = 0; a.hoehe = 0; a.quer = clamp(-2 * f.roll, -1, 1); a.bremse = f.grund > 14 ? 0.6 : 0; a.seite = clamp(1.8 * fehl - 0.05 * clamp(q, -6, 6) - 0.6 * f.wende, -1, 1); a.roh = true; return a;
  }
  // Nach den Rechenschritten: Der Gashebel des Piloten steht jetzt dort, wo der Autopilot ihn hingeschoben hat
  fertig(pilot) { if (this.an.anflug && this.soll.anflug >= 3) pilot.gas = 0; if (this.an.tempo && this.gas !== null) pilot.gas = this.gasAlt = this.gas; }
  // Für Anzeige und Handy: je Teil an/aus und das Ziel als Text
  stand(f, reise) { return (f ? teileFuer(f, reise) : TEILE).map(k => ({ id: k, name: NAMEN[k], an: this.an[k], text: sollText[k](this.soll[k]) })); }
}
