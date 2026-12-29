// Flugsimulator – Funk am kleinen Flugplatz. Ohne Grafik.
//
// An kleinen Plätzen gibt es keinen Lotsen, sondern einen Flugleiter („Info“). Er gibt keine Befehle, er gibt Auskunft:
// welche Bahn in Betrieb ist, woher der Wind kommt, ob jemand in der Platzrunde ist. Der Pilot sagt, wer er ist,
// wo er ist und was er vorhat – und wiederholt das Wichtige („zurücklesen“), damit beide sicher dasselbe meinen.
// Im Spiel wählt man seinen Funkspruch aus drei Antworten. Die falschen sind typische Fehler.
// Das Kennzeichen D-ELRC ist ausgedacht.
import { FT, GRAD } from './flugzeuge.js';
import { NM, NN } from './region.js';
import { grad3 } from './navigation.js';

export const RUF = 'D-ELRC', RUF_LAUT = 'Delta Ecko Lima Romeo Tscharli';   // deutsch geschrieben (sonst spricht die Stimme es englisch) und ohne Kommas: am Funk sagt man es flüssig in einem Zug
// So spricht die Stimme einen Spruch: Kennzeichen am Stück, Bahn-Zahlen einzeln („zwo fünf“), Höhe als Wort
const ZIFFER = ['null', 'eins', 'zwo', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun'];
const ZAHL = ['null', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf', 'dreizehn', 'vierzehn', 'fünfzehn', 'sechzehn', 'siebzehn', 'achtzehn', 'neunzehn', 'zwanzig'];
const ziffern = t => t.replace(/\d/g, d => ZIFFER[d] + ' ').trim();
const fussWort = f => (f >= 1000 ? ZAHL[Math.floor(f / 1000)] + 'tausend' : '') + (f % 1000 ? ZAHL[f % 1000 / 100] + 'hundert' : '');
export const laut = text => text.replaceAll(RUF, RUF_LAUT).replace(/Lerche 172/g, 'Lerche eins sieben zwo').replace(/Piste (\d\d)/g, (m, b) => `Piste ${ziffern(b)}`)
  .replace(/QNH (\d{4})/g, (m, q) => `Q N H ${ziffern(q)}`).replace(/(\d+) Grad/g, (m, g) => ziffern(g) + ' Grad').replace(/(\d+) Knoten/g, (m, k) => (ZAHL[k] || k) + ' Knoten')
  .replace(/(\d+) Fuß/g, (m, f) => fussWort(+f) + ' Fuß').replace(/\b1 Meilen/g, 'eine Meile').replace(/(\d) Meilen/g, (m, n) => ZIFFER[n] + ' Meilen');
const kurz = n => n.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const HIMMEL = ['nördlich', 'nordöstlich', 'östlich', 'südöstlich', 'südlich', 'südwestlich', 'westlich', 'nordwestlich'];

// Die Aufnahmen für den Funk. Früher waren es kleine Wortstücke („Piste zwo fünf“), aneinandergeklebt – das klang wie ein Roboter
// (Kristian am 02.12.2026: „abgehackt … wie Robotersprache“). Jetzt ist jede Aufnahme ein ganzer Satz oder ein großer Teil davon,
// der an einem Komma endet, wo man am Funk ohnehin kurz absetzt. So hat jeder Satz seine natürliche Melodie.
// Jede Aufnahme: name = Datei sprache/<wer>/<name>.mp3, text = so steht es im Spiel, laut = so wird es gesprochen.
const satz = (name, text) => ({ name, text, laut: laut(text) });

// Der Flugleiter sagt nur wenige verschiedene Sätze: Jeder ist eine ganze Aufnahme.
// plaetze = die Flugplätze aus region.js, wetter = alle Wetter (aus atmosphaere.js) mit { aus, kn }, bahnBei(P, w) = welche Bahn bei diesem Wetter in Betrieb ist
export function funkSaetze(plaetze, wetter, bahnBei) {
  const s = [satz('wiederholen', `${RUF}, bitte wiederholen Sie.`), satz('negativ', `${RUF}, negativ, ich wiederhole.`)], schon = new Set();
  const dazu = (name, text) => { if (!schon.has(text)) { schon.add(text); s.push(satz(name, text)); } };
  for (const [wk, w] of Object.entries(wetter)) {
    const wind = windText(w.aus, w.kn);
    for (const P of plaetze) {
      const b = P.bahnen[bahnBei(P, w)], l = { start: P, ziel: P, bahnStart: b, bahnZiel: b, wind };
      for (const S of SPRUECHE) dazu({ abflug: 'abflug', gelandet: 'gelandet_' + P.id, endanflug: 'endanflug_' + wk }[S.id] || `${S.id}_${P.id}_${wk}`, S.info(l));
    }
  }
  return s;
}
// Was du selbst funkst, hat viel mehr Möglichkeiten (jedes Ziel, jede Entfernung, jede Höhe). Deshalb besteht ein Spruch aus
// höchstens drei großen Teilen; das Kennzeichen steht nie allein, sondern immer mitten in einem Teil.
// plaetze = die Flugplätze, namen = alle Namen, die als Wegpunkt vorkommen können (aus PUNKTE in navigation.js)
export function pilotSaetze(plaetze, namen) {
  const s = [satz('verstanden', 'Verstanden, danke.'), satz('rollen', `${RUF}, erbitte Rollen zum Vorfeld.`), satz('ich_komme', `Alles klar, ich komme, ${RUF}.`),
    satz('gelandet', `${RUF}, gelandet, rolle zum Vorfeld. Danke!`), satz('startinfo', `${RUF}, erbitte Startinformation.`)];
  const bahnen = [...new Set(plaetze.flatMap(P => P.bahnen))].sort();
  for (const P of plaetze) {
    const p = P.id, n = P.name;
    for (const b of P.bahnen) s.push(satz(`start_${p}_${b}`, `${n} Info, ${RUF}, Lerche 172 an der Piste ${b},`), satz(`endanflug_${p}_${b}`, `${n} Info, ${RUF}, Endanflug Piste ${b}.`));
    s.push(satz('sicht_' + p, `Sichtflug nach ${n}, abflugbereit.`), satz('hallo_' + p, `Hallo ${n}, ich fliege jetzt los.`), satz('landung_' + p, `${n} Info, ${RUF}, erbitte Landung.`),
      satz('anruf_' + p, `${n} Info, ${RUF}, Lerche 172,`), satz('abflugbereit_' + p, `${n} Info, ${RUF}, abflugbereit.`));
  }
  for (const b of bahnen) s.push(satz('starte_' + b, `Piste ${b}, QNH 1013, ich starte, ${RUF}.`), satz('zurueck_' + b, `Piste ${b}, QNH 1013, ${RUF}.`),
    satz('ende_' + b, `${RUF}, Endanflug Piste ${b}.`), satz('gegen_' + b, `${RUF}, Gegenanflug Piste ${b}.`), satz('bereit_' + b, `${RUF}, abflugbereit Piste ${b}.`));
  for (let m = 1; m <= 9; m++) for (const h of HIMMEL) s.push(satz(`meilen_${m}_${kurz(h)}`, `${m} Meilen ${h} des Platzes,`));
  for (let f = FUSS_VON; f <= FUSS_BIS; f += FUSS_SCHRITT) s.push(satz('fuss_' + f, `${f} Fuß, zur Landung.`));
  for (const o of new Set(namen)) s.push(satz('rund_' + kurz(o), `Rundflug über ${o}, abflugbereit.`), satz('richtung_' + kurz(o), `${RUF} verlässt die Platzrunde Richtung ${o}, auf Wiederhören.`));
  return s;
}
// In welcher Himmelsrichtung vom Platz ist das Flugzeug? (+x ist Westen)
export const richtungVon = (P, x, z) => HIMMEL[Math.round(((Math.atan2(-(x - P.mx), z - P.mz) / GRAD) % 360 + 360) % 360 / 45) % 8];

// Die Funksprüche eines Überlandflugs, der Reihe nach. Jeder hat: wann = wann er dran ist, frage = was man selbst sagt
// (die erste Antwort ist richtig, gemischt wird beim Anzeigen), info = was der Flugleiter antwortet,
// zurueck = was man danach wiederholen muss (oder nichts).
// ruf = wie der Platz am Funk heißt: an kleinen Plätzen „… Info“ (Flugleiter), an den großen Flughäfen „… Turm“ (dort gibt es noch keine Aufnahmen, es spricht die Stimme des Geräts).
// l = Lage: { start, ziel (Plätze), bahnStart, bahnZiel (Zahlen als Text), andereZiel, wind: 'Wind 270 Grad, 8 Knoten', naechster (Name des ersten Wegpunkts), vorhaben: 'Sichtflug nach …' oder 'Rundflug über …' }
export const SPRUECHE = [
  { id: 'start', name: 'Vor dem Start', wann: (f, l) => f.amBoden && !l.warOben && l.bereit !== false, vorbei: (f, l) => l.warOben,
    frage: l => [`${l.start.ruf}, ${RUF}, Lerche 172 an der Piste ${l.bahnStart}, ${l.vorhaben}, abflugbereit.`, `Hallo ${l.start.name}, ich fliege jetzt los.`, `${l.start.ruf}, ${RUF}, erbitte Landung.`],
    info: l => `${RUF}, ${l.start.ruf}, Piste ${l.bahnStart}, ${l.wind}, QNH 1013. Kein Verkehr gemeldet.`,
    zurueck: l => [`Piste ${l.bahnStart}, QNH 1013, ich starte, ${RUF}.`, `Piste ${l.bahnStartFalsch}, QNH 1013, ich starte, ${RUF}.`, 'Verstanden, danke.'],
    falsch: ['Man nennt zuerst die Station, dann das eigene Kennzeichen, dann wo man ist und was man vorhat.', 'Die Bahn und das QNH liest man genau zurück – „verstanden“ reicht nicht.'] },
  { id: 'abflug', name: 'Platz verlassen', wann: (f, l) => l.warOben && l.vomStart > 4000 && l.vomStart < 15000, vorbei: (f, l) => l.vomStart > 15000,
    frage: l => [`${RUF} verlässt die Platzrunde Richtung ${l.naechster}, auf Wiederhören.`, `${RUF}, erbitte Rollen zum Vorfeld.`, `${l.start.ruf}, ${RUF}, Endanflug Piste ${l.bahnStart}.`],
    info: l => `${RUF}, auf Wiederhören und guten Flug.`,
    falsch: ['Du bist gerade abgeflogen: Jetzt sagt man nur, wohin man den Platz verlässt.'] },
  { id: 'anflug', name: 'Vor dem Zielplatz', wann: (f, l) => l.letztes && l.zumZiel < 16000 && !f.amBoden, vorbei: (f, l) => l.zumZiel < 3500 || f.amBoden && l.amZiel,
    frage: l => [`${l.ziel.ruf}, ${RUF}, Lerche 172, ${l.meilen} Meilen ${l.richtung} des Platzes, ${l.fuss} Fuß, zur Landung.`, `${l.start.ruf}, ${RUF}, Lerche 172, ${l.meilen} Meilen ${l.richtung} des Platzes, ${l.fuss} Fuß, zur Landung.`, `${l.ziel.ruf}, ${RUF}, abflugbereit.`],
    info: l => `${RUF}, ${l.ziel.ruf}, Piste ${l.bahnZiel} in Betrieb, ${l.wind}, QNH 1013, Platzrunde links herum.`,
    zurueck: l => [`Piste ${l.bahnZiel}, QNH 1013, ${RUF}.`, `Piste ${l.andereZiel}, QNH 1013, ${RUF}.`, `Alles klar, ich komme, ${RUF}.`],
    falsch: ['Am Zielplatz ruft man dessen Flugleiter, sagt wo und wie hoch man ist und dass man landen will.', 'Die Bahn in Betrieb liest man genau zurück. Sie richtet sich nach dem Wind: Gelandet wird gegen den Wind.'] },
  { id: 'endanflug', name: 'Im Endanflug', wann: (f, l) => l.aufLinie && !f.amBoden, vorbei: (f, l) => f.amBoden && l.amZiel,
    frage: l => [`${RUF}, Endanflug Piste ${l.bahnJetzt}.`, `${RUF}, Gegenanflug Piste ${l.bahnJetzt}.`, `${RUF}, abflugbereit Piste ${l.bahnJetzt}.`],
    info: l => `${RUF}, Piste frei, ${l.wind}.`,
    falsch: ['Du fliegst gerade auf die Bahn zu: Das ist der Endanflug.'] },
  { id: 'gelandet', name: 'Nach der Landung', wann: (f, l) => f.amBoden && l.amZiel && l.warOben && l.tempo < 12, vorbei: () => false,
    frage: l => [`${RUF}, gelandet, rolle zum Vorfeld. Danke!`, `${RUF}, Endanflug Piste ${l.bahnZiel}.`, `${RUF}, erbitte Startinformation.`],
    info: l => `${RUF}, willkommen in ${l.ziel.name}!`,
    falsch: ['Du bist gelandet: Jetzt meldet man nur noch, dass man die Bahn verlässt.'] }
];

export class Funk {
  // zufall = Würfel für das Mischen der Antworten (das Prüfwerkzeug gibt einen festen mit, damit es immer dasselbe sieht)
  constructor(zufall = Math.random) { this.zufall = zufall; this.nr = 0; this.stufe = 0; this.frage = null; this.sagen = []; this.richtig = 0; this.falsch = 0; this.verpasst = []; this.verlauf = []; this.wart = 0; }
  get fertig() { return this.nr >= SPRUECHE.length; }
  // Antworten mischen: Die richtige steht jedes Mal an einem anderen Platz (sonst lernt man nur die Plätze auswendig)
  stelle(texte, was, l) {
    const reihe = [0, 1, 2]; for (let i = 2; i > 0; i--) { const j = Math.floor(this.zufall() * (i + 1)); [reihe[i], reihe[j]] = [reihe[j], reihe[i]]; }
    this.frage = { name: SPRUECHE[this.nr].name, was, antworten: reihe.map(i => ({ text: texte[i], richtig: i === 0 })) }; this.l = { ...l };
  }
  // Nach einem Sprung im Flug (sprung.js): Welcher Funkspruch ist an der neuen Stelle dran? Was davor läge, gilt nicht als verpasst.
  // ab = mit diesem Funkspruch geht es frühestens weiter (bei einem Rundflug ist man am Ende wieder nah am Startplatz –
  // dann darf nicht noch einmal „Platz verlassen“ kommen)
  springe(f, l, ab = 0) { this.frage = null; this.stufe = 0; this.wart = 3; this.nr = ab;
    while (!this.fertig && SPRUECHE[this.nr].vorbei(f, l)) this.nr++; }
  // jedes Bild: Ist ein Funkspruch dran? Ist einer verpasst?
  schritt(f, l, dt) {
    if (this.fertig || (this.gesperrt && !this.frage)) return;      // gesperrt: Jule sagt, wann gefunkt wird
    const S = SPRUECHE[this.nr];
    if (this.ohne && this.ohne.includes(S.id)) { this.nr++; return; }      // im geführten Flug übernimmt Jule manche Meldung
    this.wart -= dt;
    if (!this.frage) {
      if (S.vorbei(f, l)) { this.verpasst.push(S.name); this.nr++; this.stufe = 0; return; }
      if (this.wart <= 0 && S.wann(f, l)) this.stelle(S.frage(l), 'Dein Funkspruch', l);
    } else if (this.stufe === 0 && S.vorbei(f, l)) { this.frage = null; this.verpasst.push(S.name); this.nr++; }
  }
  // Der Pilot hat Antwort i gewählt
  waehle(i) {
    if (!this.frage) return;
    const S = SPRUECHE[this.nr], a = this.frage.antworten[i], l = this.l; if (!a) return;
    this.sagen.push({ wer: 'Du', text: a.text });
    if (!a.richtig) {
      this.falsch++; this.verlauf.push({ spruch: S.name, falsch: a.text });
      this.sagen.push({ wer: 'Info', text: this.stufe === 0 ? `${RUF}, bitte wiederholen Sie.` : `${RUF}, negativ, ich wiederhole.`, tipp: S.falsch[Math.min(this.stufe, S.falsch.length - 1)] });
      return;                                              // die Frage bleibt stehen: noch einmal
    }
    this.richtig++;
    if (this.stufe === 0) {
      this.sagen.push({ wer: 'Info', text: S.info(l) });
      if (S.zurueck) { this.stufe = 1; this.stelle(S.zurueck(l), 'Lies zurück', l); return; }
    }
    this.frage = null; this.stufe = 0; this.nr++; this.wart = 2;
  }
}
// Für die Lage: Entfernung in Meilen und Höhe in Fuß schön gerundet
export const meilen = m => Math.max(1, Math.round(m / NM));
// Am Funk sagt man die Höhe auf 500 Fuß gerundet („dreitausendfünfhundert Fuß“)
export const FUSS_VON = 500, FUSS_BIS = 14500, FUSS_SCHRITT = 500;
export const fussMeer = y => Math.round((y + NN) / FT / 100) * 100;
export const funkFuss = y => Math.min(FUSS_BIS, Math.max(FUSS_VON, Math.round((y + NN) / FT / FUSS_SCHRITT) * FUSS_SCHRITT));
export const windText = (aus, kn) => kn < 1 ? 'Wind still' : `Wind ${grad3(Math.round(aus / 10) * 10 * GRAD)} Grad, ${Math.round(kn)} Knoten`;
