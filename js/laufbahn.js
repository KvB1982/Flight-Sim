// Flugsimulator – die Pilotenakte: der rote Faden durch das Spiel. Ohne Grafik, damit das Prüfwerkzeug (tools/laufbahn.mjs) sie kennt.
// Jeder Flug zählt, egal aus welchem Teil des Spiels: Lektion, Herausforderung, freier, ganzer oder geplanter Flug.
//   buche(speicher, flug)  : trägt einen Flug ein (Flugzeit, Landungen, besuchte Plätze)
//   lies(speicher)         : alles, was die Ränge und Abzeichen wissen müssen, in einem Zettel D
//   RAENGE                 : vom Flugschüler über den Berufspiloten zum Könner. Jeder Rang hat Bedingungen – ein neuer Rang ist ein Eintrag in der Liste.
//   ABZEICHEN              : kleine Auszeichnungen – ein neues Abzeichen ist ein Eintrag in der Liste.
//   pruefe(speicher)       : schaut nach, was neu dazugekommen ist, und merkt es sich
//   naechster(D)           : was als Nächstes dran ist (für den großen Knopf auf der Startseite)
// Eine Leiter für alles (seit 29.12.2026): Ab „Alleinflieger“ gehören auch die Jobs und Lizenzen der Karriere (js/karriere.js) zum Weg.
import { LEKTIONEN, ladeStand } from './schule.js';
import { HERAUSFORDERUNGEN, ladeBeste } from './herausforderungen.js';
import { ladeGefuehrt } from './gefuehrt.js';
import { ladeBuch } from './checklisten.js';
import { AUSFLUEGE } from './navigation.js';
import { PLAETZE, platzVon } from './region.js';
import { lade as ladeKarriere, hat, kannAnmelden, lizenzVon } from './karriere.js';

export const SPEICHER = 'flugsim.laufbahn.v1';
const LEER = { v: 2, zeit: 0, fluege: 0, nm: 0, landungen: 0, gut: 0, fuenf: 0, weich: null, serie: 0, serieBest: 0, nacht: 0, ils: 0, geplant: 0, sauber: 0, auftraege: 0, auftragTag: 0, ueberraschungen: 0, plaetze: {}, rang: 0, abzeichen: {} };

const merke = (speicher, a) => { try { speicher.setItem(SPEICHER, JSON.stringify(a)); } catch (e) { /* kein Speicher: dann zählt es nur bis zum Schließen */ } };
// Die Akte laden. Beim allerersten Mal wird das alte Flugbuch übernommen, damit frühere Flüge nicht verloren sind.
export function ladeAkte(speicher) {
  // Fassung 1 kannte den Berufspiloten noch nicht: Wer dort Könner (4) war, bleibt es (5)
  try { const a = JSON.parse(speicher.getItem(SPEICHER)); if (a && a.v) return { ...LEER, ...a, v: 2, rang: a.v < 2 && a.rang === 4 ? 5 : a.rang || 0, plaetze: { ...a.plaetze }, abzeichen: { ...a.abzeichen } }; } catch (e) { /* dann eben neu */ }
  const a = { ...LEER, plaetze: {}, abzeichen: {} };
  for (const b of ladeBuch(speicher)) {
    a.fluege++; a.zeit += b.flugZeit || 0; a.nm += b.bruch ? 0 : b.nm || 0;
    if (!b.landung) continue;
    a.landungen++; if (b.landung >= 3) a.gut++; if (b.landung >= 5) a.fuenf++;
    const ziel = b.strecke ? PLAETZE.find(P => P.name === b.strecke.split(' → ')[1]) : platzVon('lerchenfeld');
    if (ziel && !b.bruch) a.plaetze[ziel.id] = (a.plaetze[ziel.id] || 0) + 1;
    if (b.strecke && (b.ueberland ?? b.regeln) >= 3) a.geplant++;
  }
  merke(speicher, a);      // gleich festhalten (das Menü ruft das beim Start auf): Sonst zählte der erste neue Flug doppelt, einmal aus dem Flugbuch und einmal hier
  return a;
}

// Einen Flug eintragen (oder das Stück seit dem letzten Eintragen – neu: false zählt dann nicht als weiterer Flug).
// flug = { neu, zeit (Sekunden in der Luft), landungen: [Noten aus flug.js], bruch, nacht, ils, nm, geplant, sauber }
export function buche(speicher, flug) {
  const a = ladeAkte(speicher);
  if (flug.neu !== false) a.fluege++;
  a.zeit += Math.max(0, flug.zeit || 0); a.nm += flug.nm || 0;
  const landungen = flug.landungen || [];
  landungen.forEach((n, i) => {
    // Eine Landung, bei der etwas zu Bruch geht oder die neben der Bahn endet, zählt nicht als Landung an einem Platz
    const heil = n.aufBahn && !(flug.bruch && i === landungen.length - 1);
    a.serie = heil && n.sterne >= 4 ? a.serie + 1 : 0; a.serieBest = Math.max(a.serieBest, a.serie);
    if (!heil) return;
    a.landungen++; if (n.sterne >= 3) a.gut++; if (n.sterne >= 5) a.fuenf++;
    a.weich = a.weich === null ? n.sink : Math.min(a.weich, n.sink);
    a.plaetze[n.platz] = (a.plaetze[n.platz] || 0) + 1;
    if (flug.nacht) a.nacht++;
  });
  if (flug.bruch) a.serie = 0;
  if (flug.ils) a.ils++;
  if (flug.geplant) a.geplant++;
  if (flug.sauber) a.sauber++;
  if (flug.auftrag && a.auftragTag !== flug.auftrag) { a.auftraege++; a.auftragTag = flug.auftrag; }      // auftrag = Nummer des Tages: Jeder Auftrag zählt nur einmal
  if (flug.ueberraschung) a.ueberraschungen++;
  merke(speicher, a); return a;
}

// Alles auf einem Zettel: die Akte und dazu die Sterne aus Flugschule und Herausforderungen
export function lies(speicher) {
  const a = ladeAkte(speicher), schule = ladeStand(speicher), beste = ladeBeste(speicher);
  const st = id => beste[id] || 0;
  const gef = ladeGefuehrt(speicher).runde, gefFlug = ladeGefuehrt(speicher).koenigsdorf;
  return { a, schule, st, K: ladeKarriere(speicher), gefuehrt: !!(gef && gef.ganz), gefuehrtFlug: !!(gefFlug && gefFlug.ganz), lektionen: LEKTIONEN.filter(l => schule[l.id]).length, sterne: HERAUSFORDERUNGEN.reduce((s, H) => s + st(H.id), 0), plaetze: Object.keys(a.plaetze).length };
}

// ---------------------------------------------------------------- Ränge
// Eine Bedingung: { text, ist(D), soll, tu(D) } – tu sagt, womit man ihr näher kommt: { art, id, titel, text } (art: gefuehrt, lektion, frei, ausflug, herausforderung, karriere)
const alsLektion = D => { const l = LEKTIONEN.find(x => !D.schule[x.id]) || LEKTIONEN[LEKTIONEN.length - 1]; return { art: 'lektion', id: l.id, titel: 'Lektion ' + l.name.replace(' · ', ': '), text: l.kurz }; };
const alsHerausforderung = id => () => { const H = HERAUSFORDERUNGEN.find(x => x.id === id); return { art: 'herausforderung', id, titel: H.name, text: H.kurz }; };
// Der erste Ausflug, der zu einem Platz führt, an dem man noch nie gelandet ist – die kurzen und leichten zuerst
const LEICHT = [3, 0, 2, 1, 7, 4, 6, 8, 5, 9, 10, 11];
function alsAusflug(D) {
  const ziel = A => A.punkte[A.punkte.length - 1], neu = LEICHT.find(i => platzVon(ziel(AUSFLUEGE[i])) && !D.a.plaetze[ziel(AUSFLUEGE[i])]), nr = neu ?? LEICHT[0];
  return { art: 'ausflug', id: nr, titel: AUSFLUEGE[nr].name, text: AUSFLUEGE[nr].text };
}
// Ein Job am Schwarzen Brett: Welchen man nimmt, sucht man sich auf der Seite „Karriere“ selbst aus
const alsJob = text => ({ art: 'karriere', id: 'job', titel: 'Job vom Schwarzen Brett', text });
const jobs = () => alsJob('Such dir einen Flug aus. Du wirst dafür bezahlt.');
// Der Weg zu einer Lizenz: Prüfung fliegen, sonst anmelden, sonst die Lizenz davor, sonst Jobs für Geld und Ruf
function alsLizenz(id, D) {
  const L = lizenzVon(id), K = D.K;
  if (K.lizenzen[id]) return { art: 'karriere', id, titel: L.pruefung.name, text: 'Du bist angemeldet. Wiederholen kostet nichts.' };
  if (kannAnmelden(K, L)) return { art: 'karriere', id, titel: `Lizenz „${L.name}“`, text: 'Geld und Ruf reichen. Melde dich zur Prüfung an.' };
  const davor = L.wenn.find(b => b.lizenz && !hat(K, b.lizenz)); if (davor) return alsLizenz(davor.lizenz, D);
  const fehlt = L.wenn.filter(b => b.ist(K) < b.soll).map(b => b.text); if (K.geld < L.kosten) fehlt.push(`${L.kosten - K.geld} € mehr`);
  return alsJob(`Für die Lizenz „${L.name}“ fehlt noch: ${fehlt.join(', ')}.`);
}
const lizenz = id => ({ text: `Lizenz „${lizenzVon(id).name}“`, ist: D => hat(D.K, id) ? 1 : 0, soll: 1, tu: D => alsLizenz(id, D) });
const landeUebung = () => ({ art: 'frei', id: 'anflug', titel: 'Landen üben', text: 'Du beginnst 4 km vor der Bahn und landest.' });
const naechsteHerausforderung = D => { const H = HERAUSFORDERUNGEN.find(x => !D.st(x.id)) || HERAUSFORDERUNGEN.find(x => D.st(x.id) < 3) || HERAUSFORDERUNGEN[0]; return alsHerausforderung(H.id)(); };
const kann = (id, text) => ({ text, ist: D => Math.min(1, D.st(id)), soll: 1, tu: alsHerausforderung(id) });

export const RAENGE = [
  { id: 'schueler', name: 'Flugschüler', bild: '🎒', text: 'Alles beginnt am Boden.', bedingungen: [] },
  { id: 'allein', name: 'Alleinflieger', bild: '🧢', text: 'Du kannst ein Flugzeug ganz allein starten und landen. Am Schwarzen Brett hängen jetzt Jobs für dich.',
    bedingungen: [
      { text: 'Die geführte Platzrunde mit Jule', ist: D => D.gefuehrt || D.schule.allein ? 1 : 0, soll: 1, tu: () => ({ art: 'gefuehrt', id: 'runde', titel: 'Geführte Platzrunde', text: 'Jule fliegt mit, hält das Spiel an und erklärt jeden Handgriff.' }) },
      { text: 'Alle acht Lektionen der Flugschule', ist: D => D.lektionen, soll: LEKTIONEN.length, tu: alsLektion }
    ] },
  { id: 'privat', name: 'Privatpilot', bild: '🕶️', text: 'Du findest fremde Plätze und bringst Leute sicher ans Ziel.',
    bedingungen: [
      { text: 'Der geführte Flug nach Königsdorf', ist: D => D.gefuehrtFlug || D.a.geplant ? 1 : 0, soll: 1, tu: () => ({ art: 'gefuehrt', id: 'koenigsdorf', titel: 'Geführter Flug nach Königsdorf', text: 'Mit Jule zu einem anderen Platz: Plan lesen, funken, Kurs halten, sinken, landen.' }) },
      { text: 'Drei Jobs vom Schwarzen Brett', ist: D => D.K.jobs, soll: 3, tu: jobs },
      lizenz('gaeste'),
      { text: 'Fünf gute Landungen (mindestens 3 Sterne)', ist: D => D.a.gut, soll: 5, tu: landeUebung },
      { text: 'Auf drei verschiedenen Plätzen gelandet', ist: D => D.plaetze, soll: 3, tu: alsAusflug },
      kann('seitenwind', 'Herausforderung „Starker Seitenwind“ geschafft'),
      kann('notlandung', 'Herausforderung „Notlandung im Feld“ geschafft')
    ] },
  { id: 'instrument', name: 'Instrumentenflieger', bild: '🌙', text: 'Nacht und Wolken halten dich nicht mehr auf.',
    bedingungen: [
      kann('nacht', 'Herausforderung „Nachtlandung“ geschafft'), lizenz('nacht'), kann('decke', 'Herausforderung „Durch die Wolken“ geschafft'),
      kann('durchstarten', 'Herausforderung „Durchstarten“ geschafft'), lizenz('instrumente'),
      { text: 'Zwei Stunden in der Luft', ist: D => Math.floor(D.a.zeit / 60), soll: 120, einheit: 'min', tu: alsAusflug }
    ] },
  { id: 'beruf', name: 'Berufspilot', bild: '🧑‍✈️', text: 'Du fliegst schnelle und große Flugzeuge und lebst davon.',
    bedingungen: [
      lizenz('bussard'), lizenz('habicht'),
      { text: 'Fünf Reisen mit Bussard oder Habicht', ist: D => (D.K.je.reise || 0) + (D.K.je.charter || 0), soll: 5, tu: () => alsJob('Nimm eine Geschäftsreise oder einen Charterflug.') }
    ] },
  { id: 'koenner', name: 'Könner', bild: '🏅', text: 'Dir kann kein Flugzeug mehr etwas vormachen.',
    bedingungen: [
      { text: '60 Sterne in den Herausforderungen', ist: D => D.sterne, soll: 60, tu: naechsteHerausforderung },
      { text: 'Auf acht verschiedenen Plätzen gelandet', ist: D => D.plaetze, soll: 8, tu: alsAusflug },
      { text: 'Fünf Stunden in der Luft', ist: D => Math.floor(D.a.zeit / 60), soll: 300, einheit: 'min', tu: alsAusflug }
    ] },
  { id: 'offizier', name: 'Erster Offizier', bild: '✈️', text: 'Du trägst die Uniform der Seeadler und fliegst Linie.',
    bedingungen: [
      lizenz('reiher'),
      { text: 'Fünf Linienflüge mit dem Reiher 72', ist: D => (D.K.je.linie || 0) + (D.K.je.umlauf || 0), soll: 5, tu: () => alsJob('Nimm an einem großen Flughafen einen Linienflug oder beginne einen Dienst mit vier Flügen.') }
    ] },
  { id: 'jet', name: 'Jetpilot', bild: '🛩️', text: 'Zwei Düsen, 174 Sitze, und du hast sie im Griff.',
    bedingungen: [
      lizenz('kranich'),
      { text: 'Fünf Flüge mit dem Kranich 320', ist: D => (D.K.je.jet || 0) + (D.K.je.jetdienst || 0), soll: 5, tu: () => alsJob('Nimm an einem großen Flughafen einen Jetflug oder beginne einen Dienst mit dem Kranich.') }
    ] },
  { id: 'kapitaen', name: 'Kapitän', bild: '👨‍✈️', text: 'Vier Streifen. Vom ersten Rollen mit Jule bis hierher hast du alles selbst geflogen.',
    bedingungen: [
      lizenz('kapitaen'),
      { text: 'Drei Flüge als Kapitän', ist: D => D.K.je.kapitaen || 0, soll: 3, tu: () => alsJob('Nimm an einem großen Flughafen einen Jetflug. Du sitzt links und entscheidest.') }
    ] }
];
export const erfuellt = (b, D) => b.ist(D) >= b.soll;
// Wie weit ist man auf dem Weg zu einem Rang? 0…1, jede Bedingung zählt gleich viel
export const anteil = (R, D) => R.bedingungen.length ? R.bedingungen.reduce((s, b) => s + Math.min(1, b.ist(D) / b.soll), 0) / R.bedingungen.length : 1;
// Welcher Rang ist erreicht? Die Ränge gehen der Reihe nach, und einen erreichten Rang verliert man nie wieder: Gezählt wird ab dort weiter,
// auch wenn ein früherer Rang inzwischen neue Bedingungen hat.
export function rangVon(D) { let n = Math.min(D.a.rang || 0, RAENGE.length - 1); while (RAENGE[n + 1] && RAENGE[n + 1].bedingungen.every(b => erfuellt(b, D))) n++; return n; }

// Was ist als Nächstes dran? Die erste offene Bedingung des nächsten Rangs. Ist alles geschafft: die Herausforderungen mit den wenigsten Sternen.
export function naechster(D) {
  const R = RAENGE[rangVon(D) + 1];
  if (!R) return { ...naechsteHerausforderung(D), fuer: null, bedingung: null };
  const b = R.bedingungen.find(x => !erfuellt(x, D));
  return { ...b.tu(D), fuer: R, bedingung: b };
}

// ---------------------------------------------------------------- Abzeichen
export const ABZEICHEN = [
  { id: 'erste', bild: '🛬', name: 'Erste Landung', text: 'Heil auf einer Bahn gelandet', ok: D => D.a.landungen >= 1 },
  { id: 'fuenf', bild: '⭐', name: 'Bilderbuch-Landung', text: 'Eine Landung mit 5 Sternen', ok: D => D.a.fuenf >= 1 },
  { id: 'butter', bild: '🧈', name: 'Butterweich', text: 'Mit weniger als 100 ft/min aufgesetzt', ok: D => D.a.weich !== null && D.a.weich < 100 },
  { id: 'serie', bild: '🔥', name: 'Fünf in Folge', text: 'Fünf Landungen hintereinander mit mindestens 4 Sternen', ok: D => D.a.serieBest >= 5 },
  { id: 'allein', bild: '🧢', name: 'Alleinflug', text: 'Die letzte Lektion geschafft', ok: D => !!D.schule.allein },
  { id: 'muster', bild: '🎓', name: 'Musterschüler', text: 'Alle Lektionen mit 3 Sternen', ok: D => LEKTIONEN.every(l => D.schule[l.id] === 3) },
  { id: 'fuenfplaetze', bild: '🗺️', name: 'Entdecker', text: 'Auf fünf verschiedenen Plätzen gelandet', ok: D => D.plaetze >= 5 },
  { id: 'alleplaetze', bild: '🧭', name: 'Alle Plätze', text: `Auf allen ${PLAETZE.length} Plätzen gelandet`, ok: D => PLAETZE.every(P => D.a.plaetze[P.id]) },
  { id: 'berge', bild: '🏔️', name: 'Bergflieger', text: 'In Innsbruck und in Ohlstadt gelandet', ok: D => !!D.a.plaetze.innsbruck && !!D.a.plaetze.ohlstadt },
  { id: 'nacht', bild: '🌙', name: 'Nachteule', text: 'Drei Landungen bei Nacht', ok: D => D.a.nacht >= 3 },
  { id: 'ils', bild: '📡', name: 'Nadelkünstler', text: 'Ein ILS-Anflug mit 3 Sternen von Hand', ok: D => D.a.ils >= 1 },
  { id: 'segler', bild: '🪂', name: 'Ohne Motor heim', text: 'Die Herausforderung „Ohne Motor heim“ mit 3 Sternen', ok: D => D.st('gleitflug') === 3 },
  { id: 'ordnung', bild: '📋', name: 'Nichts vergessen', text: 'Ein ganzer Flug mit 5 Sternen für die Checklisten', ok: D => D.a.sauber >= 1 },
  { id: 'weit', bild: '✈️', name: 'Fernweh', text: '300 Seemeilen auf geplanten Flügen', ok: D => D.a.nm >= 300 },
  { id: 'bote', bild: '📮', name: 'Zuverlässig', text: 'Fünf Aufträge des Tages erledigt', ok: D => D.a.auftraege >= 5 },
  { id: 'augen', bild: '🎈', name: 'Offene Augen', text: 'Fünf Aufgaben unterwegs geschafft', ok: D => D.a.ueberraschungen >= 5 },
  { id: 'dreissig', bild: '🏅', name: 'Mutig', text: '30 Sterne in den Herausforderungen', ok: D => D.sterne >= 30 },
  { id: 'neunzig', bild: '👑', name: 'Alle Sterne', text: `Alle ${HERAUSFORDERUNGEN.length * 3} Sterne in den Herausforderungen`, ok: D => D.sterne >= HERAUSFORDERUNGEN.length * 3 }
];

// Nach jedem Flug: Gibt es einen neuen Rang oder neue Abzeichen? Merkt sie sich und gibt nur das Neue zurück.
export function pruefe(speicher, datum = new Date()) {
  const D = lies(speicher), a = D.a, vorher = a.rang || 0;
  const abzeichen = ABZEICHEN.filter(x => !a.abzeichen[x.id] && x.ok(D));
  for (const x of abzeichen) a.abzeichen[x.id] = datum.toISOString();
  a.rang = rangVon(D); a.rangAm = { ...a.rangAm }; for (let i = vorher + 1; i <= a.rang; i++) a.rangAm[RAENGE[i].id] ??= datum.toISOString();      // wann? Das steht am Ende im Rückblick (js/abschied.js)
  merke(speicher, a);
  return { abzeichen, rang: a.rang > vorher ? RAENGE[a.rang] : null };
}
