// Flugsimulator – der Auftrag des Tages (ohne Grafik): Jeden Tag wartet ein anderer kleiner Flug mit einer Bitte dazu.
// Es ist immer derselbe Auftrag für einen Kalendertag. Wer ihn auslässt, verliert nichts; morgen kommt ein neuer.
// Ein neuer Auftrag ist ein Eintrag in AUFTRAEGE: punkte und hoehe wie bei AUSFLUEGE in navigation.js, bitte = eine Kennung aus BITTEN.
import { GRAD } from './flugzeuge.js';

// Worauf es ankommt. ok(m, r): m = was der Auftrag gemessen hat, r = Ergebnis der Reise
export const BITTEN = {
  sanft: { kurz: 'sanft gelandet', text: 'Setz sanft auf: höchstens 220 Fuß pro Minute.', ok: m => m.sink !== null && m.sink <= 220, sag: m => m.sink === null ? 'keine Landung' : `aufgesetzt mit ${m.sink} Fuß pro Minute` },
  ruhig: { kurz: 'ruhig geflogen', text: 'Flieg ruhig: nie mehr als 32 Grad Schräglage.', ok: m => m.schraeg <= 32, sag: m => `größte Schräglage ${Math.round(m.schraeg)} Grad` },
  eilig: { kurz: 'pünktlich', text: 'Es ist eilig: höchstens drei Minuten länger als im Plan.', ok: m => m.min <= m.plan + 3, sag: m => `${Math.round(m.min)} Minuten, geplant waren ${Math.round(m.plan)}` },
  schoen: { kurz: 'schöne Landung', text: 'Zeig eine schöne Landung mit mindestens 4 Sternen.', ok: m => m.sterne >= 4, sag: m => `Landung mit ${m.sterne} ${m.sterne === 1 ? 'Stern' : 'Sternen'}` }
};

export const AUFTRAEGE = [
  { id: 'eier', bild: '🥚', name: 'Eier für das Fliegerstüberl', text: 'In Königsdorf gibt es heute Pfannkuchen, aber keine Eier mehr. Du hast zwei Kisten an Bord.', punkte: ['lerchenfeld', 's:Starnberger See', 'koenigsdorf'], hoehe: 4000, bitte: 'sanft' },
  { id: 'ersatzteil', bild: '🔩', name: 'Ein Ersatzteil nach Augsburg', text: 'Dort steht ein Flugzeug mit kaputter Pumpe. Die Fluggäste warten schon in der Halle.', punkte: ['lerchenfeld', 'augsburg'], hoehe: 4000, bitte: 'eilig' },
  { id: 'oma', gast: true, bild: '👵', name: 'Oma Resi fliegt zum ersten Mal', text: 'Zum 80. Geburtstag wünscht sie sich einen Flug zu den Bergen nach Ohlstadt. Ein bisschen Angst hat sie schon.', punkte: ['lerchenfeld', 's:Starnberger See', 'ohlstadt'], hoehe: 4500, bitte: 'ruhig' },
  { id: 'geige', bild: '🎻', name: 'Eine Geige zum Konzert', text: 'In Oberschleißheim beginnt gleich ein Konzert, und die Geige liegt noch hier. Sie ist alt und sehr empfindlich.', punkte: ['lerchenfeld', 'o:Dachau', 'schleissheim'], hoehe: 4000, bitte: 'sanft' },
  { id: 'zeitung', bild: '📰', name: 'Die Zeitung schaut zu', text: 'In Vogtareuth ist Flugplatzfest. Eine Reporterin will Landungen fotografieren, am liebsten schöne.', punkte: ['lerchenfeld', 'o:Wolfratshausen', 'o:Holzkirchen', 'vogtareuth'], hoehe: 4500, bitte: 'schoen' },
  { id: 'medizin', bild: '💊', name: 'Medizin nach Memmingen', text: 'Eine Apotheke braucht dringend ein seltenes Mittel. Auf der Straße ist Stau.', punkte: ['lerchenfeld', 'o:Landsberg', 'memmingen'], hoehe: 4500, bitte: 'eilig' },
  { id: 'torte', bild: '🎂', name: 'Die Hochzeitstorte', text: 'Drei Stockwerke Sahne sollen heil in Königsdorf ankommen. Der Konditor schaut dir auf die Finger.', punkte: ['lerchenfeld', 'o:Wolfratshausen', 'koenigsdorf'], hoehe: 4000, bitte: 'ruhig' },
  { id: 'post', bild: '✉️', name: 'Post für den Flughafen München', text: 'Ein Sack Briefe muss auf die große Maschine nach Übersee. Sie wartet nicht lange.', punkte: ['lerchenfeld', 'o:Dachau', 'schleissheim', 'muenchen'], hoehe: 4000, bitte: 'eilig' },
  { id: 'hund', bild: '🐕', name: 'Bruno will nach Hause', text: 'Bruno ist in Lerchenfeld aus dem Auto gesprungen, sein Mensch wohnt bei Ohlstadt. Bruno mag keine steilen Kurven.', punkte: ['lerchenfeld', 'o:Murnau', 'ohlstadt'], hoehe: 4500, bitte: 'ruhig' },
  { id: 'pruefer', gast: true, bild: '📋', name: 'Der Prüfer fliegt mit', text: 'Ein Prüfer will sehen, ob du auch auf fremden Plätzen landen kannst. Er schreibt alles auf.', punkte: ['lerchenfeld', 'augsburg'], hoehe: 4000, bitte: 'schoen' },
  { id: 'bienen', bild: '🐝', name: 'Vier Bienenvölker', text: 'Ein Imker schickt seine Bienen nach Vogtareuth. Bei einer harten Landung werden sie wütend.', punkte: ['lerchenfeld', 'o:Holzkirchen', 'vogtareuth'], hoehe: 4500, bitte: 'sanft' }
].map(a => ({ ...a, sprit: 90 }));

// Der Kalendertag als Zahl (Ortszeit), z. B. 20816
export const tagNr = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
// Welcher Auftrag ist an diesem Tag dran? Der Reihe nach in großen Sprüngen: So kommt jeder einmal vor, bevor sich einer wiederholt
export const auftragFuer = (tag = tagNr()) => AUFTRAEGE[tag * 4 % AUFTRAEGE.length];

// Misst während des Flugs, worauf es ankommt
export class Auftrag {
  constructor(A, reise, tag = tagNr()) { this.A = A; this.B = BITTEN[A.bitte]; this.R = reise; this.tag = tag; this.schraeg = 0; }
  schritt(f) { if (!f.amBoden && f.hoeheGrund > 60) this.schraeg = Math.max(this.schraeg, Math.abs(f.roll) / GRAD); }
  // r = Ergebnis der Reise. Zurück: { ok, text }. Am falschen Platz oder nach einem Bruch gilt er nicht
  ergebnis(r) {
    const n = this.R.note, m = { schraeg: this.schraeg, sink: n ? n.sink : null, sterne: n ? n.sterne : 0, min: r.min - this.R.zugabe, plan: this.R.rechnung.zeit };
    if (!r.amZiel || r.gesprungen) return { ok: false, text: r.gesprungen ? 'Du bist im Flug gesprungen, deshalb zählt der Auftrag nicht.' : 'Die Lieferung ist nicht angekommen.' };
    const ok = this.B.ok(m); return { ok, text: `${this.B.text} ${ok ? 'Geschafft' : 'Diesmal nicht'}: ${this.B.sag(m)}.` };
  }
}
