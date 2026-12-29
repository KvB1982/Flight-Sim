// Flugsimulator – Ausfälle für die Herausforderungen (Stufe 6). Ohne Grafik, damit die Prüfwerkzeuge sie auch kennen.
// Ein Ausfall macht etwas am Flugzeug kaputt: Er dreht an f.motorKraft (wie viel Kraft der Motor hergibt), f.motorAn,
// f.iasZeigt (was der Fahrtmesser zeigt) oder an der Drehung des Flugzeugs. Die Flugphysik selbst bleibt dieselbe.
// Ausfälle kommen nicht aus heiterem Himmel: Vorher schwankt die Drehzahl, die Öltemperatur steigt oder die Batterie wird leer.
// Jeder Ausfall hat:  schritt(f, dt, m)  – nach jedem Bild (m = Mitschrift der Herausforderung, siehe herausforderungen.js),
// anzeige()  – Zeilen für den Notfall-Kasten,  knoepfe()  – was man dagegen tun kann,  druecke(id)  und  meldungen  (Texte für oben).
import { KN, FT } from './flugzeuge.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// eine unruhige Welle: so „stottert“ ein Motor (immer gleich, damit Prüfwerkzeuge gleich rechnen)
const stotter = t => 0.5 + 0.3 * Math.sin(t * 7.3) + 0.2 * Math.sin(t * 17.1 + 1);

class Ausfall {
  constructor(o = {}) { this.o = o; this.t = 0; this.meldungen = []; this.sag = (text, art = 'warn') => this.meldungen.push({ text, art }); }
  schritt(f, dt) { this.t += dt; }
  anzeige() { return []; }
  knoepfe() { return []; }
  druecke() { }
}

// ---------------------------------------------------------------- Motor: erst stottern, dann aus
// o.ab = nach so vielen Sekunden fängt es an, o.abHoehe = oder sobald man nach dem Start so hoch ist (m über Grund), o.stottern = so lange stottert er
export class Motor extends Ausfall {
  constructor(o) { super(o); this.los = null; this.aus = false; }
  schritt(f, dt, m) {
    this.t += dt;
    if (this.los === null) {
      if ((this.o.ab !== undefined && this.t >= this.o.ab) || (this.o.abHoehe !== undefined && !f.amBoden && f.hoeheGrund > this.o.abHoehe)) {
        this.los = this.t; this.sag(this.o.text || 'Der Motor stottert! Die Drehzahl springt auf und ab.');
      }
      return;
    }
    const seit = this.t - this.los, dauer = this.o.stottern ?? 6;
    if (seit < dauer) f.motorKraft = 0.25 + 0.65 * stotter(this.t);
    else if (!this.aus) { this.aus = true; f.motorAn = false; f.motorKraft = 0; m.motorAus = m.t; this.sag('Der Motor ist aus! Bestes Gleiten: 65 Knoten. Such dir einen Landeplatz.', 'schlimm'); }
  }
  anzeige() { return this.los === null ? [] : this.aus ? ['🔴 Motor aus – Propeller dreht nur im Fahrtwind'] : ['🟠 Drehzahl schwankt – der Motor stottert']; }
}

// ---------------------------------------------------------------- Vergaser vereist: Leistung sinkt langsam. Vorwärmung an = Eis taut (erst ruckelt es)
export class Vergaser extends Ausfall {
  constructor(o) { super(o); this.eis = 0; this.warm = false; this.warmSeit = 0; this.aus = false; this.gesagt = 0; }
  schritt(f, dt, m) {
    this.t += dt;
    if (this.t < (this.o.ab ?? 10)) return;
    if (this.aus) return;
    if (this.warm) { this.warmSeit += dt; this.eis = Math.max(0, this.eis - dt / 22); }
    else this.eis = Math.min(1, this.eis + dt * (this.o.tempo ?? 1 / 90));
    if (this.eis > 0.08 && this.gesagt === 0) { this.gesagt = 1; this.sag('Die Drehzahl sinkt langsam, obwohl der Gashebel gleich steht. Seltsam …'); }
    if (this.eis > 0.4 && this.gesagt === 1) { this.gesagt = 2; this.sag('Der Motor läuft rau und verliert immer mehr Kraft!'); }
    // Taut das Eis, schluckt der Motor das Wasser: kurz läuft er noch schlechter
    const ruckeln = this.warm && this.warmSeit < 5 && this.eis > 0.05 ? 0.25 * stotter(this.t * 2) : 0;
    f.motorKraft = clamp(1 - 0.7 * this.eis - ruckeln - (this.warm ? 0.08 : 0), 0, 1);
    if (this.eis >= 1) { this.aus = true; f.motorAn = false; f.motorKraft = 0; m.motorAus = m.t; this.sag('Der Vergaser ist zugefroren, der Motor ist aus!', 'schlimm'); }
    if (this.warm && this.eis === 0 && !this.frei) { this.frei = true; this.sag('Das Eis ist weg, der Motor läuft wieder rund. Die Vorwärmung kann wieder aus.', 'gut'); }
  }
  anzeige() {
    if (this.t < (this.o.ab ?? 10)) return [];
    const z = [];
    if (this.eis > 0.05) z.push(`🟠 Drehzahl ${this.eis > 0.4 ? 'fällt stark' : 'fällt'} (Kraft ${Math.round((1 - 0.7 * this.eis) * 100)} %)`);
    z.push(this.warm ? '🔥 Vergaser-Vorwärmung an' : 'Vergaser-Vorwärmung aus');
    return z;
  }
  knoepfe() { return [{ id: 'vorwaerm', text: this.warm ? 'Vorwärmung aus' : 'Vergaser-Vorwärmung an', an: this.warm }]; }
  druecke(id, f, m) {
    if (id !== 'vorwaerm' || this.aus) return;
    this.warm = !this.warm; this.warmSeit = 0;
    if (this.warm && m.vorwaerm === undefined) m.vorwaerm = m.t;
    this.sag(this.warm ? 'Vorwärmung an: Warme Luft taut das Eis. Gleich ruckelt es kurz.' : 'Vorwärmung aus.', 'info');
  }
}

// ---------------------------------------------------------------- Fahrtmesser fällt aus (Staurohr vereist): Er zeigt immer weniger, am Ende 0
export class Fahrtmesser extends Ausfall {
  constructor(o) { super(o); this.zeigt = null; }
  schritt(f, dt) {
    this.t += dt;
    if (this.t < (this.o.ab ?? 20)) return;
    if (this.zeigt === null) { this.zeigt = f.ias; }
    this.zeigt = Math.max(0, this.zeigt - dt * 3 * KN);      // fällt langsam – erst fällt es gar nicht auf
    f.iasZeigt = this.zeigt;
    if (this.zeigt <= 0 && !this.gesagt) { this.gesagt = true; this.sag('Der Fahrtmesser zeigt 0! Das Staurohr ist vereist. Fliege nach Nase und Drehzahl: Nase knapp unter dem Horizont, Gas wie vorher.'); }
  }
  anzeige() { return this.zeigt === null ? [] : this.zeigt > 0 ? ['🟠 Fahrtmesser zeigt seltsam wenig'] : ['🔴 Fahrtmesser ausgefallen (Staurohr vereist)']; }
}

// ---------------------------------------------------------------- Lichtmaschine: Die Batterie wird leer. Verbraucher aus = sie hält länger.
// Ist sie leer: kein Funk, kein ILS, die Klappen bleiben, wo sie sind (m.stromWeg)
export class Strom extends Ausfall {
  constructor(o) { super(o); this.batt = 1; this.spar = false; this.leer = false; }
  schritt(f, dt, m) {
    this.t += dt;
    if (this.t < (this.o.ab ?? 5)) return;
    if (!this.gesagt) { this.gesagt = true; this.sag('Das rote Licht „Lichtmaschine“ leuchtet! Die Batterie liefert jetzt allein den Strom.'); }
    this.batt = Math.max(0, this.batt - dt / (this.spar ? (this.o.sparDauer ?? 900) : (this.o.dauer ?? 200)));
    if (this.batt <= 0 && !this.leer) { this.leer = true; m.stromWeg = m.t; this.sag('Die Batterie ist leer: Funk, Lampen und Klappen gehen nicht mehr.', 'schlimm'); }
  }
  anzeige() { return this.t < (this.o.ab ?? 5) ? [] : [`🔴 Lichtmaschine aus · Batterie ${Math.round(this.batt * 100)} %`, this.spar ? 'Verbraucher aus (nur das Nötigste)' : 'Alle Verbraucher an']; }
  knoepfe() { return this.t < (this.o.ab ?? 5) || this.leer ? [] : [{ id: 'strom', text: this.spar ? 'Verbraucher wieder an' : 'Unnötige Verbraucher aus', an: this.spar }]; }
  druecke(id, f, m) {
    if (id !== 'strom') return;
    this.spar = !this.spar; if (this.spar && m.strom === undefined) m.strom = m.t;
    this.sag(this.spar ? 'Verbraucher aus: Nur noch Funk, Instrumente und Landelicht hängen an der Batterie.' : 'Alle Verbraucher wieder an.', 'info');
  }
  get klappenFest() { return this.leer; }
}

// ---------------------------------------------------------------- Klappen klemmen: Sie bleiben, wo sie sind
export class Klappen extends Ausfall {
  schritt(f, dt) { this.t += dt; if (!this.gesagt && this.t > 0.5) { this.gesagt = true; this.sag(this.o.text || 'Die Klappen klemmen und lassen sich nicht ausfahren!'); } }
  anzeige() { return ['🔴 Klappen klemmen']; }
  get klappenFest() { return true; }
}

// ---------------------------------------------------------------- Reifen platzt beim Aufsetzen: Das Flugzeug zieht zur Seite (o.seite: +1 = nach rechts)
export class Reifen extends Ausfall {
  constructor(o) { super(o); this.platt = false; }
  schritt(f, dt, m) {
    this.t += dt;
    if (!this.platt && m.aufgesetzt) { this.platt = true; this.sag('Peng! Ein Reifen ist geplatzt – das Flugzeug zieht zur Seite. Gegensteuern mit dem Seitenruder!', 'schlimm'); }
    if (!this.platt || !f.amBoden) return;
    const v = f.ias / KN;
    if (v < 2) return;
    // Der platte Reifen bremst auf seiner Seite: Die Nase wird dorthin gezogen, je schneller desto stärker. Nase rechts = −w[1].
    f.w[1] -= (this.o.seite ?? 1) * (this.o.zug ?? 0.5) * Math.min(1, v / 30) * dt;
    const brems = Math.min(1, 0.12 * dt); f.v[0] *= 1 - brems; f.v[2] *= 1 - brems;
  }
  anzeige() { return this.platt ? ['🔴 Reifen geplatzt'] : []; }
}

// ---------------------------------------------------------------- Vogelschlag: Ein Riss in der Scheibe, der Propeller ist beschädigt und schüttelt
export class Vogel extends Ausfall {
  constructor(o) { super(o); this.da = false; }
  schritt(f, dt, m) {
    this.t += dt;
    if (!this.da && this.t >= (this.o.ab ?? 3)) { this.da = true; m.vogel = m.t; this.sag('Rumms! Ein Vogel ist in den Propeller und gegen die Scheibe geflogen. Der Motor schüttelt und hat weniger Kraft.', 'schlimm'); }
    if (this.da) f.motorKraft = (this.o.kraft ?? 0.6) + 0.06 * Math.sin(this.t * 23);
  }
  anzeige() { return this.da ? ['🔴 Propeller beschädigt – der Motor schüttelt', 'Riss in der Scheibe'] : []; }
  get riss() { return this.da; }
}

// ---------------------------------------------------------------- Ölverlust: Öldruck fällt, Öltemperatur steigt – nach einiger Zeit frisst sich der Motor fest
export class Oel extends Ausfall {
  constructor(o) { super(o); this.aus = false; }
  get anteil() { return clamp((this.t - (this.o.ab ?? 5)) / (this.o.dauer ?? 300), 0, 1); }
  schritt(f, dt, m) {
    this.t += dt;
    if (this.t < (this.o.ab ?? 5) || this.aus) return;
    const a = this.anteil;
    if (!this.gesagt) { this.gesagt = true; this.sag('Der Öldruck fällt! Auf dem Boden der Kabine riecht es nach heißem Öl.'); }
    if (a > 0.6 && this.gesagt !== 2) { this.gesagt = 2; this.sag('Die Öltemperatur ist im roten Bereich! Lange hält der Motor das nicht mehr aus.', 'schlimm'); }
    f.motorKraft = a < 0.7 ? 1 : 1 - (a - 0.7) * 1.6 + 0.05 * Math.sin(this.t * 9);
    if (a >= 1) { this.aus = true; f.motorAn = false; f.motorKraft = 0; m.motorAus = m.t; this.sag('Der Motor hat sich festgefressen und ist aus!', 'schlimm'); }
  }
  anzeige() {
    if (this.t < (this.o.ab ?? 5)) return [];
    const a = this.anteil, druck = Math.round(60 - 50 * a), temp = Math.round(95 + 60 * a);
    return [`${a > 0.6 ? '🔴' : '🟠'} Öldruck ${druck} psi ▼ · Öltemperatur ${temp} °C ▲`, this.aus ? '🔴 Motor aus' : `Motor hält vielleicht noch ${Math.max(0, Math.round((1 - a) * (this.o.dauer ?? 300) / 60 * 2) / 2)} min`];
  }
}

// Notruf: Jede Herausforderung mit Schaden hat den Knopf „Mayday“. Er tut nichts am Flugzeug, gehört aber dazu.
export class Notruf extends Ausfall {
  constructor(o) { super(o); this.gefunkt = false; }
  knoepfe() { return [{ id: 'mayday', text: this.gefunkt ? 'Notruf abgesetzt ✔' : 'Notruf: „Mayday“', an: this.gefunkt }]; }
  druecke(id, f, m) {
    if (id !== 'mayday' || this.gefunkt) return;
    this.gefunkt = true; m.mayday = m.t;
    this.sag(`„Mayday, Mayday, Mayday, Delta Ecko Lima Romeo Tscharli, ${this.o.was || 'Motorausfall'}, ${Math.round((f.p[1] + (f.nn || 0)) / FT / 100) * 100} Fuß, wir landen.“ – Notruf ist raus, alle hören mit.`, 'info');
  }
}

// ---------------------------------------------------------------- Zweimotorig: ein Motor fällt aus (Habicht 58)
// o.ab = nach so vielen Sekunden. Welcher es ist (o.seite: 0 = links, 1 = rechts, sonst gewürfelt), muss man selbst merken: Die Nase zieht zur toten Seite,
// und der Fuß, der nichts zu tun hat, zeigt den toten Motor. Dann den Propeller in Segelstellung bringen. Wer den falschen nimmt, hat gar keinen Motor mehr.
export class Triebwerk extends Ausfall {
  constructor(o) { super(o); this.los = null; this.i = o.seite ?? (Math.random() < 0.5 ? 0 : 1); this.zu = [false, false]; }
  schritt(f, dt, m) {
    this.t += dt; if (this.los === null) { if (this.t < (this.o.ab ?? 8)) return; this.los = this.t; this.sag('Ein Motor stottert! Halte die Richtung und schau, wohin die Nase zieht.'); }
    const seit = this.t - this.los; this.tot = seit >= (this.o.stottern ?? 4);
    if (this.tot && !this.gesagt) { this.gesagt = true; m.triebwerkAus = m.t; this.sag('Ein Motor ist ausgefallen! Vollgas. Die Nase zieht zur Seite des toten Motors: Seitenruder dagegen und seinen Propeller in Segelstellung.', 'schlimm'); }
    for (const k of [0, 1]) { f.segel[k] = this.zu[k]; f.triebwerk[k] = this.zu[k] ? 0 : k === this.i ? this.tot ? 0 : 0.25 + 0.6 * stotter(this.t) : 1; }
  }
  anzeige() { return this.los === null ? [] : [this.zu[this.i] ? '🟠 Du fliegst mit einem Motor' : this.tot ? '🔴 Ein Motor steht, sein Propeller bremst' : '🟠 Ein Motor stottert', ...(this.zu[1 - this.i] ? ['🔴 Der gesunde Motor ist abgestellt!'] : [])]; }
  knoepfe() { return this.los === null ? [] : ['Linker', 'Rechter'].map((n, k) => ({ id: 'segel' + k, text: `${n} Propeller: ${this.zu[k] ? 'Segelstellung ✔' : 'Segelstellung'}`, an: this.zu[k] })); }
  druecke(id, f, m) {
    const k = { segel0: 0, segel1: 1 }[id]; if (k === undefined || this.los === null) return; this.zu[k] = !this.zu[k];
    if (k === this.i) { if (this.zu[k]) { m.segel ??= m.t; this.sag('Richtig: Die Blätter stehen im Wind, der tote Propeller bremst nicht mehr. Jetzt in Ruhe zur Bahn.', 'gut'); } }
    else if (this.zu[k]) { m.falscherMotor = true; this.sag('Das war der gesunde Motor! Knopf noch einmal drücken, dann läuft er wieder an.', 'schlimm'); } else this.sag('Der gesunde Motor läuft wieder.', 'gut');
  }
}

export const AUSFAELLE = { triebwerk: Triebwerk, motor: Motor, vergaser: Vergaser, fahrtmesser: Fahrtmesser, strom: Strom, klappen: Klappen, reifen: Reifen, vogel: Vogel, oel: Oel, notruf: Notruf };
export const baueAusfall = ([art, o]) => new AUSFAELLE[art](o || {});
