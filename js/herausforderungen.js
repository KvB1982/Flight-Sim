// Flugsimulator – die Herausforderungen (Stufe 6 aus dem Konzept: „Szenarien und Ausfälle“). Ohne Grafik, damit die Prüfwerkzeuge sie auch kennen.
// Eine Herausforderung ist ein kurzer Flug (3 bis 10 Minuten), der mitten im Geschehen beginnt: im Endanflug, im Gegenanflug, im Reiseflug.
// Jede hat genau drei Ziele. Das erste muss man schaffen (sonst 0 Sterne), jedes weitere gibt einen Stern dazu: höchstens drei Sterne.
// Während des Flugs schreibt die „Mitschrift“ m mit, was passiert (Tempo, Höhe, Landung, Notruf …). Die Ziele schauen am Ende nur in m.
//
// Eine Herausforderung (Eintrag in HERAUSFORDERUNGEN):
//   id, gruppe (GRUPPEN), name, kurz (eine Zeile fürs Menü), lage (was gerade los ist), ziel (was zu tun ist), tipp (für die Nachbesprechung)
//   platz, ende = um welche Bahn es geht (region.js), start = wo das Flugzeug hingestellt wird (siehe unten: endanflug, gegenanflug, …)
//   wetter = Wetter wie in atmosphaere.js (auch ein eigenes), zeit = tag / abend / nacht, ils = [platz, ende] = ILS schon eingestellt
//   hilfeMin = mindestens diese Hilfe (Steilkurve und Abriss gehen mit „leicht“ nicht), ausfaelle = Liste aus ausfaelle.js
//   ziele = drei { text, ok(m), wert(m) }, limit = Sekunden, fertig(f, m) = endet schon vorher, beob(f, m, dt) = schreibt Eigenes mit
//   flugzeug = Kennung aus flugzeuge.js (ohne: die Lerche)
//   luft(w) = eigene Luft (für Scherwind), soll = 'final' / 'runde' / null (gestrichelter Soll-Weg in der Nachbesprechung)
import { KN, FT, GRAD } from './flugzeuge.js';
import { platzVon, platzWelt, bahnLage, bahnKurs, bodenArt, naechsterPlatz } from './region.js';
import { neueLuft } from './atmosphaere.js';
import { inWolke } from './wetter.js';
import { baueAusfall } from './ausfaelle.js';

export const SPEICHER = 'flugsim.herausforderungen.v1';
export const GRUPPEN = [
  { id: 'landen', name: 'Landungen', text: 'Genau aufsetzen, kurze Bahn, Seitenwind, Böen, ohne Klappen, ohne Motor.' },
  { id: 'wetter', name: 'Wetter', text: 'Dunst, tiefe Wolken, Scherwind, Abenddämmerung.' },
  { id: 'sicht', name: 'Keine Sicht', text: 'Nacht, ILS bis zum Minimum, Durchstarten, Instrumente fallen aus.' },
  { id: 'plaetze', name: 'Schwierige Plätze', text: 'Kurze Grasbahnen, Berge, Seitenwind, steiler Anflug.' },
  { id: 'schaeden', name: 'Schäden', text: 'Motorausfall, Notlandung, Vergaser-Eis, Reifen, Vogelschlag, Öl.' },
  { id: 'koennen', name: 'Können', text: 'Steilkurve, Abriss abfangen, Platzrunde auf Zeit.' }
];

const ft = m => m / FT, kn = v => v / KN;
const rund = x => Math.round(x);
const tan3 = Math.tan(3 * GRAD);
const sterneText = (n, von = 5) => '★'.repeat(n) + '☆'.repeat(von - n);

// ---------------------------------------------------------------- Wo das Flugzeug hingestellt wird
// stelle: laengs = Meter hinter der Schwelle (vor der Bahn negativ), quer = Meter rechts der Mittellinie (in Landerichtung gesehen)
export function ortBei(P, ende, laengs, quer = 0) { return ende ? platzWelt(P, quer, P.lang - laengs) : platzWelt(P, -quer, laengs); }
function lage(P, ende, laengs, quer, o) {
  const [x, z] = ortBei(P, ende, laengs, quer);
  const l = { x, z, kurs: bahnKurs(P, ende) + (o.dreh || 0), trimm: o.trimm ?? -0.35, gas: o.gas ?? 0, klappen: o.klappen ?? 0 };
  if (o.hoch !== undefined) { l.hoehe = P.hoehe + o.hoch; l.tempo = o.tempo; l.bahn = o.bahn ?? 0; } else l.boden = P.hoehe;
  return l;
}
// Fertige Lagen (Trimmung und Gas aus tools/trimm.mjs)
const START = {
  // im Endanflug, weit = Meter vor der Schwelle, genau auf dem 3°-Gleitweg, 70 kn, Klappen 20°
  endanflug: (P, ende, weit, o = {}) => lage(P, ende, -weit, o.quer || 0, { hoch: (weit + P.zielpunkt) * tan3 + 1.1 + (o.mehr || 0), tempo: (o.kn || 70) * KN, bahn: -3 * GRAD, klappen: o.klappen ?? 2, trimm: o.trimm ?? -0.37, gas: o.gas ?? 0.58, dreh: o.dreh }),
  // im Gegenanflug (links herum), 1000 ft über dem Platz, 85 kn, querab der Bahnmitte
  gegenanflug: (P, ende, o = {}) => lage(P, ende, o.laengs ?? P.lang * 0.6, -(o.ab || 1500), { hoch: (o.ft || 1000) * FT, tempo: 85 * KN, trimm: -0.45, gas: 0.73, dreh: Math.PI }),
  // im Reiseflug, 105 kn
  reise: (P, ende, laengs, quer, hochFt, dreh = 0) => lage(P, ende, laengs, quer, { hoch: hochFt * FT, tempo: 105 * KN, trimm: -0.81, gas: 0.85, dreh }),
  // auf der Bahn, 40 m hinter der Schwelle
  bahn: (P, ende) => lage(P, ende, 40, 0, { trimm: -0.35 }),
  // im ILS-Anflug: weit vor der Schwelle, etwas neben dem Landekurs und unter dem Gleitweg (zum Einfangen), 80 kn, Klappen 10°
  ils: (P, ende, weit, quer) => lage(P, ende, -weit, quer, { hoch: (weit + P.zielpunkt) * tan3 * 0.88, tempo: 80 * KN, klappen: 1, trimm: -0.52, gas: 0.76, dreh: -Math.sign(quer) * 10 * GRAD })
};

// ---------------------------------------------------------------- Bausteine für Ziele (lesen nur die Mitschrift m)
const heilInLerchenfeld = { text: 'Heil auf einer Bahn in Lerchenfeld gelandet', ok: m => !m.bruch && !!m.landung && m.landung.aufIrgend && m.landung.platz === 'lerchenfeld', wert: m => m.bruch ? 'Bruch' : !m.landung ? 'nicht gelandet' : m.landung.aufIrgend && m.landung.platz === 'lerchenfeld' ? 'ja' : 'neben der Bahn' };
const heilAufBahn = { text: 'Heil auf der Bahn gelandet', ok: m => !m.bruch && !!m.landung && m.landung.auf, wert: m => m.bruch ? 'Bruch' : !m.landung ? 'nicht gelandet' : m.landung.auf ? 'ja' : 'neben der Bahn' };
const note = n => ({ text: `Landung mit mindestens ${n} Sternen`, ok: m => !!m.landung && m.landung.note.sterne >= n, wert: m => m.landung ? sterneText(m.landung.note.sterne) : '–' });
const mitte = n => ({ text: `Beim Aufsetzen höchstens ${n} m neben der Mittellinie`, ok: m => !!m.landung && Math.abs(m.landung.quer) <= n, wert: m => m.landung ? Math.abs(m.landung.quer).toFixed(1).replace('.', ',') + ' m' : '–' });
const stehtBis = n => ({ text: `Nach höchstens ${n} m Bahn zum Stehen gekommen`, ok: m => !!m.steht && m.steht.aufBahn && m.steht.laengs <= n, wert: m => m.steht ? rund(m.steht.laengs) + ' m' + (m.steht.aufBahn ? '' : ' (neben der Bahn)') : 'nicht angehalten' });
const band = (b, von, bis, wo) => ({ text: `${wo}: immer zwischen ${von} und ${bis} kn`, ok: m => !!m[b] && m[b].min >= von && m[b].max <= bis, wert: m => m[b] ? `${rund(m[b].min)} bis ${rund(m[b].max)} kn` : '–' });
const notrufBis = n => ({ text: `Notruf „Mayday“ spätestens ${n} s nach dem Ausfall`, ok: m => m.mayday !== undefined && m.mayday - (m.ausfall ?? 0) <= n, wert: m => m.mayday === undefined ? 'kein Notruf' : rund(Math.max(0, m.mayday - (m.ausfall ?? 0))) + ' s' });

// ---------------------------------------------------------------- Die Herausforderungen
const L = () => platzVon('lerchenfeld');
export const HERAUSFORDERUNGEN = [
  // ======================== Landungen
  { id: 'ziellandung', gruppe: 'landen', name: 'Ziellandung', kurz: 'Genau auf die weißen Balken', platz: 'lerchenfeld', ende: 0, wetter: 'ruhig', soll: 'final',
    start: () => START.endanflug(L(), 0, 3000),
    lage: 'Endanflug auf die Bahn 36 in Lerchenfeld, 3 km vor der Schwelle, windstill. Die Fluglehrerin hat eine Wette laufen: Du triffst die dicken weißen Balken (150 m hinter der Schwelle) nicht.',
    ziel: 'Setz genau auf den Balken auf – höchstens 30 m davor oder dahinter.',
    tipp: 'Schau auf den Punkt, der im Bild stillsteht: Dort landest du. Wandert der Balken nach oben, kommst du zu kurz – etwas Gas. Wandert er nach unten, wirst du zu lang.',
    ziele: [heilAufBahn, { text: 'Aufgesetzt höchstens 30 m neben den weißen Balken', ok: m => !!m.landung && Math.abs(m.landung.laengs - m.P.zielpunkt) <= 30, wert: m => m.landung ? `${rund(m.landung.laengs - m.P.zielpunkt) >= 0 ? '+' : ''}${rund(m.landung.laengs - m.P.zielpunkt)} m` : '–' }, note(4)] },
  { id: 'kurzebahn', gruppe: 'landen', name: 'Kurze Bahn', kurz: 'Oberschleißheim: 800 m und nicht mehr', platz: 'schleissheim', ende: 0, wetter: { aus: 80, kn: 5, boe: 1, unruhe: 0.2 }, soll: 'final',
    start: () => START.endanflug(platzVon('schleissheim'), 0, 3000, { kn: 65, klappen: 3, trimm: -0.33, gas: 0.64 }),
    lage: 'Endanflug auf die Bahn 08 in Oberschleißheim, 3 km vor der Schwelle, Klappen ganz draußen. Die Bahn ist nur 800 m lang – und vorne parkt ein Museums-Flugzeug.',
    ziel: 'Komm nach höchstens 400 m Bahn zum Stehen. Halte im kurzen Endanflug genau 60 bis 72 kn.',
    tipp: 'Kurz landen heißt: langsam und genau ankommen (65 kn), knapp hinter der Schwelle aufsetzen, dann gleich Gas ganz raus und kräftig bremsen (Taste B oder Bremse am Knopf).',
    ziele: [heilAufBahn, stehtBis(400), band('b300', 60, 72, 'Unter 300 ft')] },
  { id: 'seitenwind', gruppe: 'landen', name: 'Starker Seitenwind', kurz: '15 Knoten von links', platz: 'lerchenfeld', ende: 0, wetter: { aus: 270, kn: 15, boe: 4, unruhe: 0.6 }, soll: 'final',
    start: () => START.endanflug(L(), 0, 3000, { dreh: -12 * GRAD }),
    lage: 'Endanflug auf die Bahn 36, 3 km vor der Schwelle. Der Wind weht mit 15 kn genau von links (aus 270°) – das Flugzeug wird ständig nach rechts geschoben.',
    ziel: 'Lande mitten auf der Bahn: höchstens 4 m neben der Mittellinie, mindestens 4 Sterne.',
    tipp: 'Im Anflug mit der Nase in den Wind halten (schräg anfliegen). Kurz vor dem Aufsetzen mit dem Seitenruder die Nase gerade machen und gleichzeitig die linke Fläche etwas hängen lassen, damit der Wind dich nicht wegschiebt.',
    ziele: [heilAufBahn, mitte(4), note(4)] },
  { id: 'boeen', gruppe: 'landen', name: 'Böen in Augsburg', kurz: 'Wind 14 kn, Böen bis 24', platz: 'augsburg', ende: 0, wetter: { aus: 50, kn: 14, boe: 10, unruhe: 1.2 }, soll: 'final',
    start: () => START.endanflug(platzVon('augsburg'), 0, 3500, { kn: 75 }),
    lage: 'Endanflug auf die Bahn 07 in Augsburg. Böiger Wind von rechts vorne: mal 14, mal 24 Knoten. Das Flugzeug hüpft wie auf einem Trampolin.',
    ziel: 'Bleib bis kurz vor dem Aufsetzen (50 ft) über 62 kn – eine Bö kann sonst die Strömung abreißen lassen. Dann sauber landen.',
    tipp: 'Bei Böen fliegt man 5 bis 10 kn schneller an. Nicht jede Bö ausgleichen, nur die großen. Erst über der Bahn Gas raus.',
    ziele: [heilAufBahn, { text: 'Von 500 ft bis 50 ft nie langsamer als 62 kn', ok: m => !!m.b500 && m.b500.min >= 62, wert: m => m.b500 ? `langsamstens ${rund(m.b500.min)} kn` : '–' }, note(4)] },
  { id: 'ohneklappen', gruppe: 'landen', name: 'Ohne Klappen', kurz: 'Die Klappen klemmen', platz: 'lerchenfeld', ende: 0, wetter: { aus: 350, kn: 6, boe: 2, unruhe: 0.3 }, soll: 'final', ausfaelle: [['klappen']],
    start: () => START.endanflug(L(), 0, 3500, { kn: 75, klappen: 0, trimm: -0.47, gas: 0.5 }),
    lage: 'Endanflug auf die Bahn 36, 3,5 km vor der Schwelle. Die Klappen klemmen und lassen sich nicht ausfahren. Ohne Klappen ist das Flugzeug schneller und schwebt lange über der Bahn.',
    ziel: 'Halte im kurzen Endanflug 70 bis 80 kn und lande trotzdem sauber und nicht zu schnell.',
    tipp: 'Ohne Klappen: flacher anfliegen, etwas schneller (75 kn). Über der Bahn Gas ganz raus und geduldig ausschweben – die Nase langsam immer weiter hoch, bis das Flugzeug von allein aufsetzt.',
    ziele: [heilAufBahn, band('b300', 70, 80, 'Unter 300 ft'), note(4)] },
  { id: 'gleitflug', gruppe: 'koennen', name: 'Ohne Motor heim', kurz: 'Motor aus über dem Platz', platz: 'lerchenfeld', ende: 0, wetter: 'ruhig', ausfaelle: [['motor', { ab: 1, stottern: 1.5, text: 'Der Motor stottert … und geht aus!' }], ['notruf']],
    start: () => lage(L(), 0, 500, 0, { hoch: 2500 * FT, tempo: 80 * KN, trimm: -0.55, gas: 0.6 }),
    lage: 'Du fliegst in 2500 ft genau über der Bahn von Lerchenfeld nach Norden. Gleich geht der Motor aus. Die Bahn liegt direkt unter dir – kommst du im Gleitflug hin?',
    ziel: 'Lande ohne Motor auf der Bahn (egal in welcher Richtung). Halte im Gleitflug 58 bis 80 kn.',
    tipp: 'Bestes Gleiten: 65 kn, Nase etwas unter dem Horizont. Bleib nah am Platz und fliege in Kreisen herunter. Klappen erst, wenn du sicher bist, dass du die Bahn erreichst.',
    ziele: [heilInLerchenfeld, band('gleit', 58, 80, 'Im Gleitflug (über 200 ft)'), note(3)] },

  // ======================== Wetter
  { id: 'dunst', gruppe: 'wetter', name: 'Wo ist der Platz?', kurz: 'Dunst: nur 2,5 km Sicht', platz: 'lerchenfeld', ende: 0, wetter: { aus: 350, kn: 5, boe: 1, unruhe: 0.2, sicht: 2500 }, limit: 600,
    start: () => lage(L(), 0, -6500, 3000, { hoch: 1200 * FT, tempo: 90 * KN, trimm: -0.6, gas: 0.75, dreh: -25 * GRAD }),
    lage: 'Dichter Dunst, nur 2,5 km Sicht. Du bist ungefähr 7 km südöstlich von Lerchenfeld in 1200 ft. Unten ist alles grau-grün.',
    ziel: 'Finde den Platz und lande auf der Bahn 36 – innerhalb von 6 Minuten.',
    tipp: 'Bei schlechter Sicht hilft die Karte (Taste M) und der Kurskreisel: Rechne aus, in welche Richtung der Platz liegt, und halte den Kurs stur. Seen und Straßen sind gute Wegweiser.',
    ziele: [heilAufBahn, { text: 'Gelandet in höchstens 6 Minuten', ok: m => !!m.landung && m.landung.t <= 360, wert: m => m.landung ? zeit(m.landung.t) : '–' }, note(4)] },
  { id: 'decke', gruppe: 'wetter', name: 'Durch die Wolken', kurz: 'ILS Lerchenfeld, Wolken ab 250 ft', platz: 'lerchenfeld', ende: 0, ils: ['lerchenfeld', 0], wetter: { aus: 350, kn: 6, boe: 1, unruhe: 0.3, decke: 250, dicke: 900, sicht: 2000 },
    start: () => START.ils(L(), 0, 11000, -450),
    lage: 'Wolken ab 250 ft, darunter 2 km Sicht. Du bist in der Wolke, 11 km vor der Bahn 36. Das ILS ist eingestellt.',
    ziel: 'Fliege den ILS-Anflug nach den Nadeln, sieh beim Minimum die Bahn und lande.',
    tipp: 'Erst den Landekurs fangen (Nadel in die Mitte), dann sinken, sobald die Gleitweg-Nadel herunterkommt. Kleine Korrekturen: 5° Kurs, 100 ft/min Sinken.',
    ziele: [{ ...heilAufBahn, ok: m => heilAufBahn.ok(m) && !!m.ilsErg && m.ilsErg.wie === 'gelandet' && m.ilsErg.sterne > 0 }, { text: 'Stabiler ILS-Anflug (3 Sterne im ILS-Kasten)', ok: m => !!m.ilsErg && m.ilsErg.sterne === 3, wert: m => m.ilsErg ? sterneText(m.ilsErg.sterne, 3) : '–' }, note(4)] },
  { id: 'scherwind', gruppe: 'wetter', name: 'Scherwind', kurz: 'Der Gegenwind ist plötzlich weg', platz: 'lerchenfeld', ende: 0, wetter: { aus: 0, kn: 22, boe: 2, unruhe: 0.5 }, soll: 'final',
    luft: w => scherLuft(w, 110, 50),
    start: () => START.endanflug(L(), 0, 3500, { kn: 72 }),
    lage: 'Endanflug auf die Bahn 36. Oben bläst 22 kn Gegenwind – aber der Flugleiter warnt: „Scherwind gemeldet, unter 350 ft ist der Wind fast weg.“',
    ziel: 'Wenn der Gegenwind wegbricht, fällt der Fahrtmesser schlagartig. Sofort Gas geben und nie langsamer als 58 kn werden.',
    tipp: 'Fällt der Fahrtmesser plötzlich, sofort viel Gas und die Nase leicht runter – nicht ziehen! Danach wieder auf den Gleitweg zurück.',
    ziele: [heilAufBahn, { text: 'Von 500 ft bis 50 ft nie langsamer als 58 kn', ok: m => !!m.b500 && m.b500.min >= 58, wert: m => m.b500 ? `langsamstens ${rund(m.b500.min)} kn` : '–' }, note(4)] },
  { id: 'abend', gruppe: 'wetter', name: 'Abenddämmerung', kurz: 'Augsburg im letzten Licht', platz: 'augsburg', ende: 0, zeit: 'abend', wetter: { aus: 70, kn: 8, boe: 2, unruhe: 0.3 }, soll: 'runde',
    start: () => START.gegenanflug(platzVon('augsburg'), 0),
    lage: 'Die Sonne ist untergegangen, die ersten Lampen brennen. Du bist im Gegenanflug in Augsburg, die Bahn 07 liegt links von dir.',
    ziel: 'Fliege die Platzrunde zu Ende und lande sauber in der ersten Hälfte der Bahn.',
    tipp: 'Querab der Schwelle: Gas zurück, Klappen 10°, sinken. Wenn die Schwelle schräg hinter dir liegt (45°): links in den Queranflug, dann in den Endanflug.',
    ziele: [heilAufBahn, { text: 'In der ersten Hälfte der Bahn aufgesetzt', ok: m => !!m.landung && m.landung.laengs <= m.P.lang / 2, wert: m => m.landung ? rund(m.landung.laengs) + ' m' : '–' }, note(4)] },
  { id: 'unterwolken', gruppe: 'wetter', name: 'Unter den Wolken', kurz: 'Wolken ab 1100 ft, eng', platz: 'lerchenfeld', ende: 1, wetter: { aus: 180, kn: 7, boe: 2, unruhe: 0.4, decke: 1100, dicke: 600, sicht: 8000 }, soll: 'final',
    start: () => lage(L(), 1, -8000, 0, { hoch: 900 * FT, tempo: 90 * KN, trimm: -0.6, gas: 0.75 }),
    lage: 'Die Wolken hängen tief: ab 1100 ft. Du kommst von Norden in 900 ft und willst auf der Bahn 18 landen. Zwischen Boden und Wolken ist nicht viel Platz.',
    ziel: 'Bleib immer unter den Wolken, aber bis 3 km vor der Bahn auch nie tiefer als 500 ft über dem Boden.',
    tipp: 'Höhe genau halten: Trimmung, kleine Korrekturen. Der Boden steigt manchmal an – schau öfter auf „über Grund“ in der Daten-Tabelle.',
    ziele: [heilAufBahn, { text: 'Nie in die Wolke geflogen', ok: m => m.wolke < 0.5, wert: m => m.wolke < 0.5 ? 'nie' : rund(m.wolke) + ' s in der Wolke' }, { text: 'Bis 3 km vor der Bahn nie tiefer als 500 ft über Grund', ok: m => m.minHgWeit >= 500, wert: m => m.minHgWeit < 1e8 ? rund(m.minHgWeit) + ' ft' : '–' }] },

  // ======================== Keine Sicht
  { id: 'nacht', gruppe: 'sicht', name: 'Nachtlandung', kurz: 'Nur die Lampen der Bahn', platz: 'lerchenfeld', ende: 0, zeit: 'nacht', wetter: { aus: 350, kn: 5, boe: 1, unruhe: 0.2 }, soll: 'runde',
    start: () => START.gegenanflug(L(), 0),
    lage: 'Es ist Nacht. Du fliegst im Gegenanflug in Lerchenfeld nach Süden, die Bahn 36 liegt links – du siehst nur die Lampen am Rand.',
    ziel: 'Fliege die Platzrunde zu Ende und lande mitten auf der Bahn.',
    tipp: 'Nachts täuscht die Höhe. Halte dich an den Höhenmesser und an die PAPI-Lampen (zwei weiß, zwei rot). Erst kurz über den Lampen der Bahn abfangen.',
    ziele: [heilAufBahn, mitte(3), note(4)] },
  { id: 'ilsnuernberg', gruppe: 'sicht', name: 'ILS bis zum Minimum', kurz: 'Nürnberg: Wolken ab 220 ft', platz: 'nuernberg', ende: 1, ils: ['nuernberg', 1], wetter: { aus: 280, kn: 10, boe: 3, unruhe: 0.5, decke: 220, dicke: 1000, sicht: 1500 },
    start: () => START.ils(platzVon('nuernberg'), 1, 13000, 600),
    lage: 'Nürnberg, Bahn 28. Wolken ab 220 ft, darunter 1,5 km Sicht, Wind 10 kn. Du bist in der Wolke, 13 km vor der Bahn, das ILS ist eingestellt.',
    ziel: 'Fliege den ILS-Anflug stabil bis zum Minimum (200 ft) und lande.',
    tipp: 'Im Wind musst du vorhalten: Läuft die Landekurs-Nadel immer wieder weg, dreh 5° in den Wind und halte diesen Kurs. Erst beim Minimum hochschauen.',
    ziele: [{ ...heilAufBahn, ok: m => heilAufBahn.ok(m) && !!m.ilsErg && m.ilsErg.wie === 'gelandet' && m.ilsErg.sterne > 0 }, { text: 'Stabiler ILS-Anflug (3 Sterne im ILS-Kasten)', ok: m => !!m.ilsErg && m.ilsErg.sterne === 3, wert: m => m.ilsErg ? sterneText(m.ilsErg.sterne, 3) : '–' }, note(4)] },
  { id: 'durchstarten', gruppe: 'sicht', name: 'Durchstarten', kurz: 'Beim Minimum keine Bahn', platz: 'lerchenfeld', ende: 0, ils: ['lerchenfeld', 0], wetter: { aus: 0, kn: 0, boe: 0, unruhe: 0, decke: 100, dicke: 900, sicht: 600 },
    start: () => START.ils(L(), 0, 9000, 350),
    fertig: (f, m) => !!m.ilsErg && m.ilsErg.wie === 'durchgestartet' && f.hoeheGrund > 700 * FT,
    lage: 'Lerchenfeld, Bahn 36, ILS. Die Wolken hängen fast auf dem Boden (100 ft), unten nur 600 m Sicht. Es kann gut sein, dass du beim Minimum gar nichts siehst …',
    ziel: 'Fliege den ILS-Anflug bis zum Minimum. Siehst du dort keine Bahn: durchstarten und auf 700 ft steigen.',
    tipp: 'Durchstarten: Vollgas, Nase auf etwa 7° hoch, Klappen Stufe für Stufe einfahren, erst wenn das Flugzeug steigt. Nicht tiefer als bis zum Minimum sinken!',
    ziele: [{ text: 'Richtig durchgestartet (ohne Sicht nicht gelandet)', ok: m => !m.bruch && !!m.ilsErg && m.ilsErg.wie === 'durchgestartet', wert: m => m.bruch ? 'Bruch' : m.ilsErg ? (m.ilsErg.wie === 'durchgestartet' ? 'ja' : 'gelandet ohne Sicht!') : 'nicht bis zum Minimum' },
      { text: 'Stabiler ILS-Anflug (3 Sterne im ILS-Kasten)', ok: m => !!m.ilsErg && m.ilsErg.sterne === 3, wert: m => m.ilsErg ? sterneText(m.ilsErg.sterne, 3) : '–' },
      { text: 'Beim Durchstarten nie tiefer als 120 ft über Grund', ok: m => m.minHg >= 120, wert: m => rund(m.minHg) + ' ft' }] },
  { id: 'fahrtmesser', gruppe: 'sicht', name: 'Fahrtmesser fällt aus', kurz: 'In der Wolke, ohne Tempo-Anzeige', wetter: { aus: 250, kn: 12, boe: 3, unruhe: 0.6, decke: 2500, dicke: 900, sicht: 10000 }, hilfeMin: 'mittel', ausfaelle: [['fahrtmesser', { ab: 20 }]], limit: 150,
    start: () => START.reise(L(), 0, 5000, 2000, 3500),
    beob: (f, m) => { if (m.t > 20) { m.kursAbw = Math.max(m.kursAbw || 0, Math.abs(winkel(f.kurs - m.kurs0)) / GRAD); m.hAbw = Math.max(m.hAbw || 0, Math.abs(ft(f.p[1] - m.p0))); } },
    lage: 'Du fliegst in 3500 ft durch eine dicke Wolke nach Norden. Plötzlich zeigt der Fahrtmesser immer weniger – das Staurohr vereist.',
    ziel: 'Fliege 2½ Minuten weiter: geradeaus und auf gleicher Höhe – ohne zu wissen, wie schnell du bist.',
    tipp: 'Ohne Fahrtmesser: Gas und Nase lassen, wie sie im Reiseflug waren (Drehzahl merken!). Steigt der Höhenmesser, ist die Nase zu hoch; dann wirst du langsam.',
    ziele: [{ text: 'Immer zwischen 60 und 130 kn, kein Abriss', ok: m => !m.bruch && !m.abriss && m.minIas >= 60 && m.maxIas <= 130, wert: m => m.abriss ? 'Abriss!' : `${rund(m.minIas)} bis ${rund(m.maxIas)} kn` },
      { text: 'Kurs höchstens 15° vom alten Kurs weg', ok: m => (m.kursAbw || 0) <= 15, wert: m => rund(m.kursAbw || 0) + '°' },
      { text: 'Höhe höchstens 300 ft daneben', ok: m => (m.hAbw || 0) <= 300, wert: m => rund(m.hAbw || 0) + ' ft' }] },
  { id: 'lichtmaschine', gruppe: 'sicht', name: 'Strom weg in der Nacht', kurz: 'Die Batterie wird leer', platz: 'lerchenfeld', ende: 0, zeit: 'nacht', wetter: { aus: 350, kn: 5, boe: 1, unruhe: 0.2 }, soll: 'runde', ausfaelle: [['strom', { ab: 6, dauer: 170, sparDauer: 900 }]],
    start: () => START.gegenanflug(L(), 0, { laengs: 1000 }),
    lage: 'Nachts im Gegenanflug in Lerchenfeld. Ein rotes Licht geht an: Die Lichtmaschine liefert keinen Strom mehr. Die Batterie hält nicht lange – dann gehen Klappen und Funk nicht mehr.',
    ziel: 'Schalte schnell unnötige Verbraucher aus (Knopf im Notfall-Kasten) und lande, bevor die Batterie leer ist.',
    tipp: 'Notfall-Kasten: „Unnötige Verbraucher aus“ (oder Taste 1). Dann eine kurze Platzrunde – Klappen früh setzen, solange noch Strom da ist.',
    ziele: [{ ...heilAufBahn, ok: m => heilAufBahn.ok(m) && (m.stromWeg === undefined || m.stromWeg > m.landung.t) }, { text: 'Verbraucher spätestens 30 s nach der Warnung aus', ok: m => m.strom !== undefined && m.strom <= 36, wert: m => m.strom === undefined ? 'nie' : rund(m.strom - 6) + ' s' }, note(4)] },

  // ======================== Schwierige Plätze
  { id: 'ohlstadt', gruppe: 'plaetze', name: 'Grasplatz in den Bergen', kurz: 'Ohlstadt: 650 m Gras', platz: 'ohlstadt', ende: 1, wetter: { aus: 220, kn: 6, boe: 3, unruhe: 0.6 }, soll: 'final',
    start: () => START.endanflug(platzVon('ohlstadt'), 1, 3000, { kn: 65, klappen: 3, trimm: -0.33, gas: 0.64 }),
    lage: 'Ohlstadt, Bahn 22: eine kurze Graspiste direkt vor den Bergen. Hinter der Bahn steigt der Hang an. Du bist im Endanflug, 3 km vor der Schwelle.',
    ziel: 'Komm vor dem Ende der Graspiste sicher zum Stehen – nach höchstens 500 m.',
    tipp: 'Langsam ankommen (65 kn), knapp hinter der Schwelle aufsetzen, sofort bremsen. Auf Gras bremst es sich schlechter als auf Asphalt.',
    ziele: [heilAufBahn, stehtBis(500), note(4)] },
  { id: 'innsbruck', gruppe: 'plaetze', name: 'Innsbruck durchs Tal', kurz: 'Zwischen hohen Bergen', platz: 'innsbruck', ende: 1, wetter: { aus: 260, kn: 8, boe: 4, unruhe: 0.8 }, soll: 'final',
    start: () => START.endanflug(platzVon('innsbruck'), 1, 9000, { kn: 80, klappen: 1, trimm: -0.52, gas: 0.7 }),
    lage: 'Innsbruck, Bahn 26. Links und rechts stehen Berge mit über 2000 m. Du kommst von Osten das Inntal herauf, 9 km vor der Bahn.',
    ziel: 'Bleib in der Mitte des Tals und hoch genug, dann lande sauber.',
    tipp: 'Im Tal: in der Mitte fliegen, wo der Fluss ist. Bis 3 km vor der Bahn mindestens 500 ft über Grund halten, dann auf den 3°-Gleitweg (PAPI).',
    ziele: [heilAufBahn, { text: 'Bis 3 km vor der Bahn nie tiefer als 500 ft über Grund', ok: m => m.minHgWeit >= 500, wert: m => m.minHgWeit < 1e8 ? rund(m.minHgWeit) + ' ft' : '–' }, note(4)] },
  { id: 'koenigsdorf', gruppe: 'plaetze', name: 'Gras und Seitenwind', kurz: 'Königsdorf: 12 kn von links', platz: 'koenigsdorf', ende: 0, wetter: { aus: 0, kn: 12, boe: 4, unruhe: 0.6 }, soll: 'final',
    start: () => START.endanflug(platzVon('koenigsdorf'), 0, 3000, { dreh: -10 * GRAD }),
    lage: 'Königsdorf, Bahn 09, Gras. Der Wind kommt mit 12 kn von links (aus Norden). Neben der Bahn stehen Segelflugzeuge.',
    ziel: 'Lande genau auf der Mitte der Graspiste.',
    tipp: 'Schräg anfliegen, Nase in den Wind. Kurz vor dem Aufsetzen mit dem Seitenruder gerade stellen, die linke Fläche etwas hängen lassen.',
    ziele: [heilAufBahn, mitte(3), note(4)] },
  { id: 'vogtareuth', gruppe: 'plaetze', name: 'Kurze Platzrunde', kurz: 'Vogtareuth: 650 m', platz: 'vogtareuth', ende: 0, wetter: { aus: 60, kn: 6, boe: 2, unruhe: 0.3 }, soll: 'runde',
    start: () => START.gegenanflug(platzVon('vogtareuth'), 0, { laengs: 450 }),
    lage: 'Vogtareuth am Inn. Du bist im Gegenanflug, die kurze Bahn 06 (650 m) liegt links.',
    ziel: 'Platzrunde zu Ende fliegen und nach höchstens 450 m stehen.',
    tipp: 'Bei kurzen Bahnen früh im Gegenanflug langsam werden, Klappen ganz raus im Endanflug, 65 kn. Gleich nach dem Aufsetzen bremsen.',
    ziele: [heilAufBahn, stehtBis(450), note(4)] },
  { id: 'steil', gruppe: 'plaetze', name: 'Zu hoch!', kurz: 'Steiler Anflug in Lerchenfeld', platz: 'lerchenfeld', ende: 0, wetter: { aus: 350, kn: 5, boe: 1, unruhe: 0.2 }, soll: 'final',
    start: () => START.endanflug(L(), 0, 1700, { mehr: 200, kn: 72, klappen: 1, trimm: -0.45, gas: 0.45 }),
    lage: 'Der Flugleiter hat dich lange über dem Platz warten lassen. Jetzt bist du nur noch 1,7 km vor der Bahn – aber viel zu hoch: 950 ft statt 300.',
    ziel: 'Komm trotzdem herunter und setz in den ersten 500 m auf. Nicht zu schnell werden!',
    tipp: 'Gas ganz raus, Klappen ganz raus, Nase runter – aber höchstens 75 kn. Reicht das nicht: Seitengleitflug (Querruder links, Seitenruder voll rechts). Sonst durchstarten und neu anfliegen.',
    ziele: [heilAufBahn, { text: 'In den ersten 500 m aufgesetzt', ok: m => !!m.landung && m.landung.laengs <= 500, wert: m => m.landung ? rund(m.landung.laengs) + ' m' : '–' }, note(4)] },

  // ======================== Schäden
  { id: 'motorstart', gruppe: 'schaeden', name: 'Motorausfall nach dem Start', kurz: 'In 400 ft ist der Motor weg', platz: 'lerchenfeld', ende: 0, wetter: 'ruhig', ausfaelle: [['motor', { abHoehe: 400 * FT, stottern: 2 }], ['notruf']],
    start: () => START.bahn(L(), 0),
    lage: 'Du stehst auf der Bahn 36 in Lerchenfeld. Ein ganz normaler Start … bis in 400 ft der Motor ausgeht. Zurück zur Bahn reicht die Höhe nicht.',
    ziel: 'Starte. Wenn der Motor ausgeht: Nase runter, geradeaus (höchstens 45° zur Seite) auf einer Wiese oder einem Feld landen, Notruf absetzen.',
    tipp: 'Die wichtigste Regel: Nie zurückdrehen! Sofort Nase runter auf 65 kn, dann ein Feld vor dir aussuchen. Notruf mit dem Knopf „Mayday“ (oder Taste 1).',
    ziele: [{ text: 'Heil gelandet auf Wiese, Feld oder Bahn', ok: m => !m.bruch && !!m.landung && m.motorAus !== undefined && ['feld', 'alm'].includes(m.landung.art) || (!m.bruch && !!m.landung && m.landung.aufIrgend && m.motorAus !== undefined), wert: m => m.bruch ? 'Bruch' : !m.landung ? 'nicht gelandet' : m.landung.aufIrgend ? 'auf der Bahn' : ART[m.landung.art] || m.landung.art },
      { text: 'Geradeaus gelandet (höchstens 45° vom Startkurs)', ok: m => !!m.landung && Math.abs(winkel(m.landung.kurs - m.kurs0)) <= 45 * GRAD, wert: m => m.landung ? rund(Math.abs(winkel(m.landung.kurs - m.kurs0)) / GRAD) + '°' : '–' }, notrufBis(30)] },
  { id: 'einmotorig', gruppe: 'koennen', flugzeug: 'habicht', name: 'Mit einem Motor', kurz: 'Habicht 58: Ein Motor fällt aus', platz: 'memmingen', ende: 0, wetter: { aus: 250, kn: 6, boe: 1, unruhe: 0.2 }, soll: 'runde', ausfaelle: [['triebwerk', { ab: 8 }]], limit: 600,
    start: () => ({ ...lage(platzVon('memmingen'), 0, 1200, -2400, { hoch: 1500 * FT, tempo: 130 * KN, trimm: -0.3, gas: 0.7, dreh: Math.PI }), fahrwerk: false }),
    lage: 'Du fliegst den zweimotorigen Habicht 58 im Gegenanflug auf Memmingen, die Bahn liegt links. Die Räder sind noch drin. Gleich fällt ein Motor aus – welcher, musst du selbst merken.',
    ziel: 'Richtung halten, den richtigen Propeller in Segelstellung bringen, Räder raus und auf der Bahn landen.',
    tipp: 'Fliegerspruch: „Toter Fuß, toter Motor.“ Zieht die Nase nach links, ist der linke Motor aus. Bleib immer schneller als die rote Marke (75 kn), am besten bei 100 kn (blaue Marke), und fahr Räder und Klappen erst aus, wenn du die Bahn sicher erreichst.',
    ziele: [heilAufBahn, { text: 'Richtiger Propeller in höchstens 20 s in Segelstellung, nie der falsche', ok: m => m.segel !== undefined && m.segel - (m.ausfall ?? 0) <= 20 && !m.falscherMotor, wert: m => m.falscherMotor ? 'der gesunde Motor war aus' : m.segel === undefined ? 'nicht gemacht' : rund(Math.max(0, m.segel - (m.ausfall ?? 0))) + ' s' },
      { text: 'Über 50 ft nie langsamer als 80 kn', ok: m => m.minEin !== undefined && m.minEin >= 80, wert: m => m.minEin === undefined ? '–' : rund(m.minEin) + ' kn' }],
    beob: (f, m) => { if (!f.amBoden && !m.landung && f.hoeheGrund > 50 * FT) m.minEin = Math.min(m.minEin ?? Infinity, kn(f.ias)); } },
  { id: 'notlandung', gruppe: 'schaeden', name: 'Notlandung im Feld', kurz: 'Motorausfall über Land', wetter: { aus: 270, kn: 8, boe: 2, unruhe: 0.4 }, ausfaelle: [['motor', { ab: 8, stottern: 6 }], ['notruf']],
    start: () => START.reise(L(), 0, 14000, 3000, 3000, 25 * GRAD),
    lage: 'Reiseflug in 3000 ft nördlich von Lerchenfeld, alles ruhig. Dann fängt der Motor an zu stottern …',
    ziel: 'Gleite mit 58 bis 80 kn herunter, funke „Mayday“ und lande heil auf einer Wiese oder einem Feld (nicht im Wald, im Wasser oder im Ort).',
    tipp: 'Erst fliegen: 65 kn. Dann ein großes, helles Feld gegen den Wind suchen. Dann funken. Klappen erst, wenn das Feld sicher erreicht ist.',
    ziele: [{ text: 'Heil gelandet auf Wiese, Feld oder einer Bahn', ok: m => !m.bruch && !!m.landung && (['feld', 'alm'].includes(m.landung.art) || m.landung.aufIrgend), wert: m => m.bruch ? 'Bruch' : !m.landung ? 'nicht gelandet' : m.landung.aufIrgend ? 'auf einer Bahn' : ART[m.landung.art] || m.landung.art },
      band('gleit', 58, 80, 'Im Gleitflug (über 200 ft)'), notrufBis(30)] },
  { id: 'vergaser', gruppe: 'schaeden', name: 'Vergaser-Eis', kurz: 'Die Drehzahl sinkt', wetter: { aus: 290, kn: 10, boe: 3, unruhe: 0.5 }, ausfaelle: [['vergaser', { ab: 10, tempo: 1 / 70 }]], limit: 180,
    start: () => START.reise(L(), 0, 6000, -3000, 3000),
    beob: (f, m) => { m.hAbw = Math.max(m.hAbw || 0, Math.abs(ft(f.p[1] - m.p0))); },
    lage: 'Feuchte, kühle Luft. Reiseflug in 3000 ft. Merkst du, wenn mit dem Motor etwas nicht stimmt?',
    ziel: 'Erkenne das Vergaser-Eis und schalte die Vergaser-Vorwärmung ein, bevor der Motor ausgeht. Halte dabei die Höhe.',
    tipp: 'Sinkt die Drehzahl, obwohl der Gashebel steht: Vergaser-Eis! Sofort Vorwärmung an (Notfall-Kasten oder Taste 1). Es ruckelt kurz, dann läuft er wieder.',
    ziele: [{ text: 'Der Motor läuft nach 3 Minuten noch', ok: m => !m.bruch && m.motorAus === undefined && m.t >= 175, wert: m => m.motorAus !== undefined ? 'Motor aus' : m.t >= 175 ? 'läuft' : 'abgebrochen' },
      { text: 'Vorwärmung spätestens 20 s nach der ersten Warnung', ok: m => m.vorwaerm !== undefined && m.vorwaerm - (m.warnung ?? 0) <= 20, wert: m => m.vorwaerm === undefined ? 'nie' : rund(Math.max(0, m.vorwaerm - (m.warnung ?? 0))) + ' s' },
      { text: 'Höhe höchstens 200 ft daneben', ok: m => (m.hAbw || 0) <= 200, wert: m => rund(m.hAbw || 0) + ' ft' }] },
  { id: 'reifen', gruppe: 'schaeden', name: 'Reifen platzt', kurz: 'Peng beim Aufsetzen', platz: 'lerchenfeld', ende: 0, wetter: { aus: 350, kn: 5, boe: 1, unruhe: 0.2 }, soll: 'final', ausfaelle: [['reifen', { seite: 1, zug: 0.55 }]],
    start: () => START.endanflug(L(), 0, 2500),
    lage: 'Endanflug auf die Bahn 36. Was du nicht weißt: Der rechte Reifen hat einen Schaden. Beim Aufsetzen wird er platzen.',
    ziel: 'Halte das Flugzeug nach dem Aufsetzen auf der Bahn – höchstens 6 m neben der Mittellinie – bis es steht.',
    tipp: 'Zieht das Flugzeug nach rechts: sofort Seitenruder links (Pedal), nicht bremsen, bis du langsam bist. Taste Q/E oder Pedal-Schieber.',
    ziele: [{ text: 'Auf der Bahn zum Stehen gekommen', ok: m => !m.bruch && !!m.steht && m.steht.aufBahn, wert: m => m.bruch ? 'Bruch' : m.steht ? (m.steht.aufBahn ? 'ja' : 'neben der Bahn') : 'nicht angehalten' },
      { text: 'Beim Ausrollen höchstens 6 m neben der Mittellinie', ok: m => !!m.steht && m.rollQuer <= 6, wert: m => m.landung ? m.rollQuer.toFixed(1).replace('.', ',') + ' m' : '–' }, note(4)] },
  { id: 'vogel', gruppe: 'schaeden', name: 'Vogelschlag', kurz: 'Kurz nach dem Start', platz: 'lerchenfeld', ende: 1, wetter: { aus: 0, kn: 6, boe: 2, unruhe: 0.3 }, ausfaelle: [['vogel', { ab: 4, kraft: 0.62 }], ['notruf', { was: 'Vogelschlag' }]],
    start: () => lage(L(), 0, 2500, 0, { hoch: 700 * FT, tempo: 74 * KN, trimm: -0.15, gas: 1, bahn: 4 * GRAD }),
    lage: 'Du bist eben in Lerchenfeld nach Norden gestartet und steigst durch 700 ft. Vorne fliegt ein Schwarm Krähen …',
    ziel: 'Melde den Notfall und fliege mit dem beschädigten Motor zurück nach Lerchenfeld (Bahn 18 oder 36).',
    tipp: 'Der Motor hat nur noch etwa 60 % Kraft: nicht steil steigen, eine enge Platzrunde fliegen, die Klappen erst spät setzen. Notruf mit „Mayday“.',
    ziele: [heilInLerchenfeld, notrufBis(60), note(3)] },
  { id: 'oel', gruppe: 'schaeden', name: 'Öldruck fällt', kurz: 'Der Motor hält nicht mehr lange', wetter: { aus: 0, kn: 8, boe: 2, unruhe: 0.3 }, ausfaelle: [['oel', { ab: 5, dauer: 330 }], ['notruf', { was: 'Öldruck fällt' }]], limit: 600,
    start: () => START.reise(L(), 0, 12000, 2500, 3000, Math.PI),
    lage: 'Reiseflug in 3000 ft, 12 km nördlich von Lerchenfeld, Kurs Süden. Der Öldruck fängt an zu fallen. Wie lange hält der Motor noch?',
    ziel: 'Melde den Notfall und lande auf einem Flugplatz, bevor der Motor stehen bleibt.',
    tipp: 'Nächster Platz: Lerchenfeld, fast genau voraus. Nicht trödeln, aber auch nicht Vollgas (das macht den Motor schneller kaputt). Direkt in den Endanflug.',
    ziele: [{ text: 'Auf einem Flugplatz gelandet, bevor der Motor stehen blieb', ok: m => !m.bruch && !!m.landung && m.landung.aufIrgend && (m.motorAus === undefined || m.motorAus > m.landung.t), wert: m => m.bruch ? 'Bruch' : !m.landung ? 'nicht gelandet' : !m.landung.aufIrgend ? 'nicht auf einer Bahn' : m.motorAus !== undefined && m.motorAus < m.landung.t ? 'Motor war schon aus' : 'ja' },
      notrufBis(60), note(3)] },

  // ======================== Können
  { id: 'steilkurve', gruppe: 'koennen', name: 'Steilkurve', kurz: '360° mit 45° Schräglage', hilfeMin: 'mittel', wetter: 'ruhig', limit: 90,
    start: () => START.reise(L(), 0, 6000, 0, 3000),
    beob: (f, m, dt) => {
      const d = winkel(f.kurs - (m.kursAlt ?? f.kurs)); m.kursAlt = f.kurs; m.gedreht = (m.gedreht || 0) + d;
      if (Math.abs(m.gedreht) > 15 * GRAD && !m.drehFertig) { m.kurveZeit = (m.kurveZeit || 0) + dt; const r = Math.abs(f.roll) / GRAD; if (r >= 40 && r <= 50) m.imBand = (m.imBand || 0) + dt; m.hAbw = Math.max(m.hAbw || 0, Math.abs(ft(f.p[1] - m.p0))); }
      if (Math.abs(m.gedreht) >= 2 * Math.PI && !m.drehFertig) { m.drehFertig = m.t; }
    },
    fertig: (f, m) => !!m.drehFertig && m.t - m.drehFertig > 2,
    lage: 'Reiseflug in 3000 ft, freier Himmel. Prüfungsaufgabe: eine ganze Kurve (360°) mit 45° Schräglage.',
    ziel: 'Kurve einmal ganz herum, mit 40 bis 50° Schräglage, ohne Höhe zu verlieren.',
    tipp: 'Bei 45° Schräglage muss man kräftig ziehen und etwas mehr Gas geben. Achte auf den Horizont: Er steht schräg, die Nase bleibt knapp über ihm.',
    ziele: [{ text: 'Einmal ganz herum (360°), kein Abriss', ok: m => !m.bruch && !m.abriss && !!m.drehFertig, wert: m => m.abriss ? 'Abriss!' : `${rund(Math.abs(m.gedreht || 0) / GRAD)}°` },
      { text: 'Höhe höchstens 100 ft daneben', ok: m => !!m.drehFertig && (m.hAbw || 0) <= 100, wert: m => rund(m.hAbw || 0) + ' ft' },
      { text: 'Mindestens 80 % der Kurve zwischen 40 und 50° Schräglage', ok: m => !!m.kurveZeit && m.imBand / m.kurveZeit >= 0.8, wert: m => m.kurveZeit ? rund(100 * (m.imBand || 0) / m.kurveZeit) + ' %' : '–' }] },
  { id: 'abriss', gruppe: 'koennen', name: 'Abriss und abfangen', kurz: 'Langsamflug bis die Strömung reißt', hilfeMin: 'mittel', wetter: 'ruhig', limit: 120,
    start: () => lage(L(), 0, 6000, 0, { hoch: 3000 * FT, tempo: 70 * KN, trimm: -0.2, gas: 0.3 }),
    beob: (f, m) => {
      if (f.abriss > 0.3 && !f.amBoden && m.abrissT === undefined) { m.abrissT = m.t; m.abrissH = f.p[1]; }
      if (m.abrissT !== undefined && m.fangT === undefined) {
        m.tiefst = Math.min(m.tiefst ?? f.p[1], f.p[1]);
        if (f.gas > 0.9 && m.gasT === undefined) m.gasT = m.t;
        if (m.t - m.abrissT > 1 && f.abriss < 0.1 && f.ias > 62 * KN && f.steig > -1) m.fangT = m.t;
      }
    },
    fertig: (f, m) => m.fangT !== undefined && m.t - m.fangT > 3,
    lage: 'In 3000 ft, Gas auf Leerlauf. Prüfungsaufgabe: Langsam die Nase hochnehmen, bis die Strömung abreißt (Warnton!) – dann sofort abfangen.',
    ziel: 'Lass es abreißen, dann: Nase runter, Vollgas, wieder waagerecht fliegen – mit wenig Höhenverlust.',
    tipp: 'Abfangen: Knüppel nach vorn, bis der Warnton aufhört, gleichzeitig Vollgas, Flächen mit dem Seitenruder gerade halten. Dann sanft ziehen.',
    ziele: [{ text: 'Abriss geflogen und wieder abgefangen (ohne Trudeln)', ok: m => !m.bruch && !m.trudel && m.fangT !== undefined, wert: m => m.trudel ? 'getrudelt!' : m.abrissT === undefined ? 'kein Abriss' : m.fangT === undefined ? 'nicht abgefangen' : 'ja' },
      { text: 'Höchstens 250 ft Höhe verloren', ok: m => m.fangT !== undefined && ft(m.abrissH - m.tiefst) <= 250, wert: m => m.abrissH !== undefined ? rund(ft(m.abrissH - m.tiefst)) + ' ft' : '–' },
      { text: 'Vollgas spätestens 2 s nach dem Abriss', ok: m => m.gasT !== undefined && m.gasT - m.abrissT <= 2, wert: m => m.gasT === undefined ? 'nie' : (m.gasT - m.abrissT).toFixed(1).replace('.', ',') + ' s' }] },
  { id: 'platzrunde', gruppe: 'koennen', name: 'Platzrunde auf Zeit', kurz: 'Start, Runde, Landung – schnell!', platz: 'lerchenfeld', ende: 0, wetter: { aus: 350, kn: 6, boe: 2, unruhe: 0.3 }, soll: 'runde',
    start: () => START.bahn(L(), 0),
    beob: (f, m) => { if (!m.landung) { const a = bahnLage(m.P, 0, f.p[0], f.p[2]); m.weitLinks = Math.max(m.weitLinks || 0, -a.quer); } },
    lage: 'Lerchenfeld, Bahn 36. Die Uhr läuft ab jetzt: Start, eine ganze Platzrunde links herum, Landung.',
    ziel: 'Fliege eine echte Platzrunde (mindestens 1 km neben der Bahn) und lande sauber – in höchstens 5½ Minuten.',
    tipp: 'Nicht trödeln: nach dem Start in 500 ft links in den Queranflug, im Gegenanflug gleich Höhe halten. Aber eine sauber geflogene Runde ist schneller als ein Durchstarten.',
    ziele: [{ ...heilAufBahn, ok: m => heilAufBahn.ok(m) && (m.weitLinks || 0) >= 1000, wert: m => heilAufBahn.ok(m) && (m.weitLinks || 0) < 1000 ? 'Runde zu klein' : heilAufBahn.wert(m) },
      { text: 'Gelandet nach höchstens 5½ Minuten', ok: m => !!m.landung && m.landung.t <= 330, wert: m => m.landung ? zeit(m.landung.t) : '–' }, note(4)] }
];
export const herausforderungVon = id => HERAUSFORDERUNGEN.find(h => h.id === id) || null;

const ART = { see: 'im See', fluss: 'im Fluss', ort: 'in der Stadt', dorf: 'im Dorf', wald: 'im Wald', feld: 'auf einem Feld', alm: 'auf einer Wiese', fels: 'auf Felsen', schnee: 'im Schnee' };
export const zeit = sek => { const s = Math.max(0, Math.round(sek)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
// Winkel auf −π … π bringen
const winkel = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };

// Scherwind: oben der volle Wind, zwischen oben und unten (Meter über Grund) bricht er weg, unten bleibt ein Rest
export function scherLuft(w, oben, unten) {
  const basis = neueLuft(w);
  return { ...basis, wind(p, t) { const v = basis.wind(p, t), k = 0.15 + 0.85 * Math.max(0, Math.min(1, (p[1] - unten) / (oben - unten))); return [v[0] * k, v[1], v[2] * k]; } };
}

// ---------------------------------------------------------------- Bestenliste: die meisten Sterne je Herausforderung
export function ladeBeste(speicher) { try { return JSON.parse(speicher.getItem(SPEICHER)) || {}; } catch (e) { return {}; } }
export function merkeBeste(speicher, id, sterne) {
  const s = ladeBeste(speicher);
  s[id] = Math.max(s[id] || 0, sterne); s[id + ':versuche'] = (s[id + ':versuche'] || 0) + 1;
  try { speicher.setItem(SPEICHER, JSON.stringify(s)); } catch (e) { /* egal */ }
  return s;
}

// ---------------------------------------------------------------- Eine Herausforderung, die gerade läuft
// schritt(f, dt, flug, { ilsErg, decke }) nach jedem Bild. Danach stehen in meldungen neue Texte, in fertig, ob es vorbei ist, in ergebnis die Sterne.
export class Pruefung {
  constructor(H) {
    this.H = H; this.P = H.platz ? platzVon(H.platz) : null; this.ende = H.ende || 0;
    this.aus = (H.ausfaelle || []).map(baueAusfall);
    this.m = { t: 0, P: this.P, minIas: Infinity, maxIas: 0, minHg: Infinity, minHgWeit: Infinity, wolke: 0, rollQuer: 0, maxRoll: 0, landungen: [] };
    this.meldungen = []; this.fertig = false; this.ergebnis = null; this.stehZeit = 0; this.endeZeit = 0; this.landungenVorher = 0;
  }
  // Die Lage zu Beginn (für setze in physik.js)
  get lage() { return this.H.start(); }
  // Wetter dieses Flugs: Name aus atmosphaere.js oder ein eigenes Wetter
  wetter(WETTER) { const w = this.H.wetter; return typeof w === 'string' ? WETTER[w] : { name: 'Wetter der Herausforderung', ...w }; }
  luft(WETTER) { const w = this.wetter(WETTER); return this.H.luft ? this.H.luft(w) : neueLuft(w); }
  get klappenFest() { return this.aus.some(a => a.klappenFest); }
  get ohneStrom() { return this.m.stromWeg !== undefined; }
  get riss() { return this.aus.some(a => a.riss); }
  // Zeilen und Knöpfe für den Notfall-Kasten
  anzeige() { return this.aus.flatMap(a => a.anzeige()); }
  knoepfe() { return this.aus.flatMap(a => a.knoepfe()); }
  druecke(id, f) { for (const a of this.aus) a.druecke(id, f, this.m); this.sammle(); }
  sammle() { for (const a of this.aus) for (const x of a.meldungen.splice(0)) { this.meldungen.push(x); if (this.m.warnung === undefined && x.art !== 'info' && x.art !== 'gut') this.m.warnung = this.m.t; } }

  schritt(f, dt, flug, { ilsErg = null, decke = null } = {}) {
    const m = this.m, H = this.H;
    if (this.fertig) return;
    if (m.t === 0) { m.kurs0 = f.kurs; m.p0 = f.p[1]; }
    m.t += dt;
    for (const a of this.aus) a.schritt(f, dt, m);
    // Wann ist „der Ausfall“? Der erste Ausfall, der sich bemerkbar macht (für „Notruf nach … s“)
    this.sammle();
    if (m.ausfall === undefined && m.warnung !== undefined) m.ausfall = m.warnung;
    if (ilsErg && !m.ilsErg) m.ilsErg = ilsErg;
    const luft = !f.amBoden, hgFt = ft(f.hoeheGrund), ias = kn(f.ias);
    if (luft && m.t > 1 && !m.landung) {
      m.minIas = Math.min(m.minIas, ias); m.maxIas = Math.max(m.maxIas, ias); m.minHg = Math.min(m.minHg, hgFt); m.maxRoll = Math.max(m.maxRoll, Math.abs(f.roll) / GRAD);
      const fass = (k, lo, hi) => { if (hgFt >= lo && hgFt <= hi) { const b = m[k] || (m[k] = { min: Infinity, max: 0 }); b.min = Math.min(b.min, ias); b.max = Math.max(b.max, ias); } };
      fass('b500', 50, 500); fass('b300', 50, 300);
      if (m.motorAus !== undefined) fass('gleit', 200, 1e6);
      if (this.P) { const a = bahnLage(this.P, this.ende, f.p[0], f.p[2]); if (a.laengs < -3000) m.minHgWeit = Math.min(m.minHgWeit, hgFt); }
    }
    if (luft && f.abriss > 0.3) m.abriss = true;
    if (luft && f.trudelt > 0.5) m.trudel = true;
    if (decke && inWolke(f.p[1], decke)) m.wolke += dt;
    if (H.beob) H.beob(f, m, dt);
    // Aufsetzen: Flug zählt Landungen (kleine Hüpfer nicht). Die erste Landung bleibt die, die zählt.
    if (flug.landungen > this.landungenVorher && flug.note) {
      this.landungenVorher = flug.landungen;
      const n = flug.note, l = { t: m.t, note: n, x: f.p[0], z: f.p[2], kurs: f.kurs, art: bodenArt(f.p[0], f.p[2]), platz: n.platz, aufIrgend: n.aufBahn };
      if (this.P) { const a = bahnLage(this.P, this.ende, f.p[0], f.p[2]); l.laengs = a.laengs; l.quer = a.quer; l.auf = n.aufBahn && n.platz === this.P.id && n.ende === this.ende; }
      else { l.laengs = n.laengs; l.quer = n.quer; l.auf = n.aufBahn; }
      m.landungen.push(l); if (!m.landung) { m.landung = l; m.aufgesetzt = m.t; }
    }
    if (m.landung && f.amBoden && !m.steht && this.P) { const a = bahnLage(this.P, this.ende, f.p[0], f.p[2]); m.rollQuer = Math.max(m.rollQuer, Math.abs(a.quer)); }
    // Steht das Flugzeug nach der Landung?
    if (m.landung && f.amBoden && Math.hypot(f.v[0], f.v[2]) < 1) {
      this.stehZeit += dt;
      if (this.stehZeit > 1 && !m.steht) {
        const P = this.P || naechsterPlatz(f.p[0], f.p[2]).platz, a = bahnLage(P, this.P ? this.ende : m.landung.note.ende, f.p[0], f.p[2]);
        m.steht = { t: m.t, laengs: a.laengs, quer: a.quer, aufBahn: Math.abs(a.quer) < P.breit / 2 && a.laengs > 0 && a.laengs < P.lang, art: bodenArt(f.p[0], f.p[2]) };
      }
    } else this.stehZeit = 0;
    if (f.bruch) m.bruch = f.bruch;
    // Ende: stehen geblieben, Bruch, eigene Regel, Zeit um. Nach einer Landung ohne Anhalten (Durchstarten) geht es weiter.
    const vorbei = m.steht || (H.fertig && H.fertig(f, m)) || (H.limit && m.t >= H.limit);
    if (f.bruch) { this.endeZeit += dt; if (this.endeZeit > 2) this.beende(); }
    else if (vorbei) this.beende();
  }
  beende() {
    if (this.fertig) return;
    const m = this.m, z = this.H.ziele.map(Z => ({ text: Z.text, ok: !!Z.ok(m), wert: Z.wert(m) }));
    const sterne = z[0].ok ? 1 + (z[1].ok ? 1 : 0) + (z[2].ok ? 1 : 0) : 0;
    this.fertig = true;
    this.ergebnis = { sterne, ziele: z, bruch: m.bruch || null, zeit: m.t,
      text: m.bruch ? 'Bruch – das war leider nichts. Schau dir unten an, wo es schiefging, und versuch es gleich nochmal.' : sterne === 3 ? 'Alle drei Ziele geschafft – perfekt!' : sterne ? 'Geschafft! Für mehr Sterne schau dir die Ziele unten an.' : 'Das erste Ziel hat nicht geklappt. Lies den Tipp und versuch es nochmal.' };
  }
}
