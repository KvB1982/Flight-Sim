// Flugsimulator – die Abfertigung am Tor (ohne Grafik): Zwischen zwei Linienflügen muss am Boden ganz viel passieren, und die Uhr läuft.
// Du bist der Pilot und gibst die Dienste frei. Mehrere dürfen gleichzeitig arbeiten, aber nicht alles geht durcheinander: Solange Leute an
// Bord sind, wird nicht getankt, und in eine schmutzige Kabine steigt niemand ein. Wer klug anordnet, holt eine Verspätung wieder auf.
// Einmal je Aufenthalt geht etwas schief (ZWISCHENFAELLE). Dann entscheidest du: schnell oder freundlich?
// Gezeigt wird das in js/toransicht.js (Knöpfe) und js/torbild.js (3D).

// Eine Minute auf der Uhr dauert so viele echte Sekunden, und so lange ist ein Aufenthalt im Flugplan
export const SEK_JE_MIN = 2.6, PLAN_MIN = 28;

// Ein Dienst: dauer in Minuten, nach = das muss vorher fertig sein, warum = das sagt der Knopf, solange er noch nicht geht.
// Ein neuer Dienst ist ein Eintrag hier.
export const DIENSTE = [
  { id: 'aus', bild: '🚶', name: 'Aussteigen lassen', laeuft: 'Fluggäste steigen aus', dauer: 5, nach: [] },
  { id: 'ladenAus', bild: '🧳', name: 'Gepäck ausladen', laeuft: 'Koffer kommen heraus', dauer: 5, nach: [] },
  { id: 'putzen', bild: '🧹', name: 'Kabine putzen', laeuft: 'Die Kabine wird geputzt', dauer: 5, nach: ['aus'], warum: 'Erst müssen alle ausgestiegen sein' },
  { id: 'tanken', bild: '⛽', name: 'Tanken', laeuft: 'Der Tankwagen pumpt', dauer: 6, nach: ['aus'], warum: 'Mit Fluggästen an Bord wird nicht getankt' },
  { id: 'ladenEin', bild: '📦', name: 'Gepäck einladen', laeuft: 'Koffer gehen hinein', dauer: 6, nach: ['ladenAus'], warum: 'Erst muss das alte Gepäck heraus' },
  { id: 'ein', bild: '🧑‍🤝‍🧑', name: 'Einsteigen lassen', laeuft: 'Fluggäste steigen ein', dauer: 8, nach: ['putzen', 'tanken'], warum: 'Erst putzen und fertig tanken' },
  { id: 'waage', bild: '⚖️', name: 'Ladeplan prüfen', laeuft: 'Der Ladeplan wird geprüft', dauer: 1, nach: ['ladenEin'], warum: 'Erst muss das Gepäck drin sein' },
  { id: 'weg', bild: '🚜', name: 'Türen zu, zurückschieben', laeuft: 'Der Schlepper schiebt dich zurück', dauer: 3, nach: ['ein', 'ladenEin', 'waage'], warum: 'Erst müssen alle und alles an Bord sein' }
];
export const dienstVon = id => DIENSTE.find(d => d.id === id);

// Zwei Fragen kommen immer: wie viel Sprit, und ob der Ladeplan stimmt.
// folge: min = so viel länger dauert der Dienst, froh = Laune der Fluggäste, dazu = was am Flugzeug anders ist
const FRAGEN = {
  tanken: q => ({ titel: '⛽ Wie viel Sprit?', text: `Für den nächsten Flug braucht ihr mit Reserve ${q.noetig} Liter. Mehr Sprit macht schwerer und dauert, dafür kann unterwegs etwas dazwischenkommen.`,
    knoepfe: [{ text: 'Genau nach Plan', folge: { liter: 0 } }, { text: 'Etwas mehr (+2 min)', folge: { min: 2, liter: 0.2 } }] }),
  waage: q => q.schief ? { titel: '⚖️ Der Ladeplan stimmt nicht', text: q.schief > 0 ? 'Hinten liegen viel mehr Koffer als vorn. So wird das Flugzeug hinten zu schwer, und die Nase will beim Start von allein hoch.' : 'Vorn liegen viel mehr Koffer als hinten. So wird das Flugzeug vorn zu schwer, und die Nase kommt beim Start kaum hoch.',
    knoepfe: [{ text: 'Umladen lassen (+3 min)', folge: { min: 3 } }, { text: 'So fliegen', folge: { schief: q.schief } }] } : null
};

// Was schiefgehen kann. bei = während welches Dienstes. Eine der beiden Antworten kostet Zeit, die andere Laune – oder es gibt einen Haken.
// Ein neuer Zwischenfall ist ein Eintrag hier.
export const ZWISCHENFAELLE = [
  { id: 'nachzuegler', bei: 'ein', titel: '🏃 Zwei fehlen noch', text: 'Zwei Fluggäste sind noch im Terminal. Sie rennen, brauchen aber noch vier Minuten.',
    knoepfe: [{ text: 'Auf sie warten (+4 min)', folge: { min: 4, froh: 6 }, sagt: 'Völlig außer Atem sind sie da. Die ganze Kabine klatscht.' }, { text: 'Ohne sie fliegen (+1 min)', folge: { min: 1, froh: -12 }, sagt: 'Ihre Koffer müssen wieder heraus. Zwei Plätze bleiben leer.' }] },
  { id: 'teddy', bei: 'putzen', titel: '🧸 Ein Teddy ist übrig', text: 'Auf Platz 14C sitzt ein Teddy, aber kein Kind mehr. Die Familie ist schon am Gepäckband.',
    knoepfe: [{ text: 'Hinterherbringen lassen (+2 min)', folge: { min: 2, froh: 10 }, sagt: 'Das Kind winkt mit beiden Händen aus dem Fenster vom Terminal.' }, { text: 'Zum Fundbüro', folge: { froh: -4 }, sagt: 'Der Teddy wartet jetzt im Fundbüro.' }] },
  { id: 'reifen', bei: 'ladenAus', titel: '🔧 Ein Reifen sieht schlecht aus', text: 'Die Mechanikerin zeigt auf einen Schnitt im Reifen. Einen Flug hält er vielleicht noch.',
    knoepfe: [{ text: 'Reifen wechseln (+6 min)', folge: { min: 6, froh: 0 }, sagt: 'Neuer Reifen drauf. Die Mechanikerin hebt den Daumen.' }, { text: 'Noch einmal damit landen', folge: { reifen: true }, sagt: 'Ihr schreibt es auf. Setz bei der nächsten Landung besonders sanft auf!' }] },
  { id: 'wagen', bei: 'ladenEin', titel: '🧳 Der Gepäckwagen ist liegen geblieben', text: 'Der zweite Wagen mit 20 Koffern steht mit leerer Batterie auf dem Vorfeld.',
    knoepfe: [{ text: 'Ersatzwagen rufen (+4 min)', folge: { min: 4 }, sagt: 'Der Ersatzwagen kommt mit Schwung um die Ecke.' }, { text: 'Koffer später nachschicken', folge: { froh: -15 }, sagt: 'Zwanzig Leute werden heute Abend ohne Zahnbürste sein.' }] },
  { id: 'schlange', bei: 'tanken', titel: '⛽ Der Tankwagen muss warten', text: 'Ein zweiter Tankwagen ist frei, aber er steht am anderen Ende vom Vorfeld. Der erste hat Druckprobleme.',
    knoepfe: [{ text: 'Zweiten Wagen holen (+2 min)', folge: { min: 2 }, sagt: 'Der zweite Wagen pumpt schon.' }, { text: 'Abwarten (0 bis 5 min)', folge: { wuerfel: [0, 5] }, sagt: 'Der Tankwart klopft gegen den Schlauch und horcht.' }] },
  { id: 'rollstuhl', bei: 'ein', titel: '🦽 Der Hublift fehlt', text: 'Frau Obermeier sitzt im Rollstuhl und wartet auf den Hublift. Er ist noch drei Tore weiter beschäftigt.',
    knoepfe: [{ text: 'Auf den Lift warten (+3 min)', folge: { min: 3, froh: 8 }, sagt: 'Frau Obermeier bekommt einen Fensterplatz und strahlt.' }, { text: 'Auf den nächsten Flug umbuchen', folge: { froh: -18 }, sagt: 'Das spricht sich in der Kabine herum. Keiner findet es gut.' }] },
  { id: 'saft', bei: 'putzen', titel: '🧃 Tomatensaft auf Reihe 7', text: 'Drei Sitze sind klebrig und rot. Gründlich sauber machen oder nur schnell drüberwischen?',
    knoepfe: [{ text: 'Gründlich (+3 min)', folge: { min: 3, froh: 3 }, sagt: 'Reihe 7 glänzt wie neu.' }, { text: 'Schnell drüberwischen', folge: { froh: -8 }, sagt: 'Reihe 7 klebt noch ein bisschen.' }] },
  { id: 'vogel', bei: 'aus', titel: '🐦 Eine Taube in der Kabine', text: 'Beim Öffnen der Tür ist eine Taube hereingeflogen. Sie sitzt auf der Gepäckablage und guckt.',
    knoepfe: [{ text: 'In Ruhe hinauslocken (+2 min)', folge: { min: 2, froh: 5 }, sagt: 'Mit einem Stück Brezel geht sie brav zur Tür hinaus.' }, { text: 'Alle zusammen scheuchen', folge: { wuerfel: [0, 4], froh: -3 }, sagt: 'Jetzt fliegt sie erst richtig los.' }] }
];

// w = Würfel (0…1), noetig = Liter für den nächsten Flug, hatte = Zwischenfälle, die heute schon dran waren, mal = so viele heute (später am Tag mehr)
export class Abfertigung {
  constructor({ w = Math.random, noetig = 0, hatte = [], mal = 1 } = {}) {
    this.w = w; this.min = 0; this.q = { noetig: Math.round(noetig), schief: w() < 0.55 ? (w() < 0.5 ? 1 : -1) : 0 };
    this.d = DIENSTE.map(D => ({ D, id: D.id, zustand: 'offen', rest: D.dauer, dauer: D.dauer, gefragt: false }));      // zustand: offen → laeuft → fertig
    this.frage = null; this.froh = 0; this.dazu = { liter: 0, schief: 0, reifen: false }; this.sagt = []; this.faelle = [];
    const da = ZWISCHENFAELLE.filter(z => !hatte.includes(z.id));
    while (this.faelle.length < mal && da.length) { const [z] = da.splice(Math.floor(w() * da.length), 1); if (!this.faelle.some(a => a.bei === z.bei)) this.faelle.push(z); }
    this.offeneFaelle = [...this.faelle];
  }
  von(id) { return this.d.find(d => d.id === id); }
  fertigDienst(id) { return this.von(id).zustand === 'fertig'; }
  get fertig() { return this.fertigDienst('weg'); }
  // Darf dieser Dienst jetzt anfangen? null = ja, sonst der Grund
  nein(id) { const d = this.von(id); return d.zustand !== 'offen' ? 'läuft schon' : d.D.nach.every(n => this.fertigDienst(n)) ? null : d.D.warum; }
  starte(id) {
    if (this.frage || this.nein(id)) return false;
    const d = this.von(id); d.zustand = 'laeuft';
    if (FRAGEN[id]) { const F = FRAGEN[id](this.q); if (F) this.frage = { ...F, id }; }
    return true;
  }
  antworte(i) {
    const F = this.frage, k = F && F.knoepfe[i]; if (!k) return false;
    const d = this.von(F.id), g = k.folge, mehr = (g.min || 0) + (g.wuerfel ? Math.round(g.wuerfel[0] + this.w() * (g.wuerfel[1] - g.wuerfel[0])) : 0);
    d.rest += mehr; d.dauer += mehr; this.froh += g.froh || 0;
    if (g.liter) this.dazu.liter = g.liter; if (g.schief) this.dazu.schief = g.schief; if (g.reifen) this.dazu.reifen = true;
    if (k.sagt) this.sagt.push(k.sagt + (g.wuerfel ? mehr ? ` Das kostet ${mehr} ${mehr === 1 ? 'Minute' : 'Minuten'}.` : ' Glück gehabt, keine Minute verloren.' : ''));
    this.frage = null; return true;
  }
  // Die Uhr läuft (min = Minuten auf der Uhr). Solange eine Frage offen ist, steht sie: Lesen kostet nichts.
  schritt(min) {
    if (this.frage || this.fertig) return;
    this.min += min;
    for (const d of this.d) {
      if (d.zustand !== 'laeuft') continue;
      d.rest -= min;
      const z = this.offeneFaelle.find(z => z.bei === d.id);
      if (z && d.rest < d.dauer * 0.55) { this.offeneFaelle.splice(this.offeneFaelle.indexOf(z), 1); this.frage = { ...z, id: d.id }; d.rest = Math.max(d.rest, 0.01); return; }
      if (d.rest <= 0) { d.zustand = 'fertig'; d.rest = 0; }
    }
  }
  anteil(id) { const d = this.von(id); return d.zustand === 'offen' ? 0 : 1 - d.rest / d.dauer; }
}
