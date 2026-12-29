// Flugsimulator – der genaue Anflug am Zielplatz (ohne Grafik, das Prüfwerkzeug tools/flugplan.mjs rechnet mit).
//
// Am Ende eines Überlandflugs fliegt man nicht einfach auf den Platz zu. Man kommt auf der Höhe der Platzrunde an,
// fliegt in die Platzrunde ein und landet über Gegenanflug, Queranflug und Endanflug – immer links herum:
//
//   Von der Seite der Platzrunde (links der Bahn):   Einflugpunkt → schräg (45°) in die Mitte des Gegenanflugs
//   Von der anderen Seite:                           an der Bahn vorbei, hinter dem Bahnende im Querabflug hinüber
//
//   danach immer:  Gegenanflug (1000 ft über dem Platz, 85 kn)
//                → querab vom Bahnanfang: Gas 50 %, Klappen 10°, sinken
//                → Queranflug (Klappen 20°, 70 kn)
//                → Endanflug auf dem 3°-Gleitweg (Klappen 30°, 65 kn) bis zum Aufsetzpunkt
//
// Für jedes Stück steht hier: von wo nach wo, wie hoch am Anfang und am Ende, wie schnell (Fahrtmesser), welche Klappen
// und was zu tun ist. Kurs, Vorhaltewinkel für den Wind und Zeit rechnet `anflug` aus. Diese Rechnung benutzen der
// Flugplaner (rechne in navigation.js) und der Flugplan (flugplan.js) – deshalb passen ihre Zeiten immer zusammen.
import { FT, GRAD } from './flugzeuge.js';
import { dichte, RHO0 } from './physik.js';
import { platzWelt, bahnBeiWind, bahnKurs, bahnLage, NN, NM } from './region.js';

// ---------------------------------------------------------------- Zahlen zum Einstellen
export const RUNDE_HOCH = 1000;      // die Platzrunde liegt so viele Fuß über dem Platz
export const RUNDE_AB = 1500;        // der Gegenanflug liegt so viele Meter neben der Bahn (links)
export const RUNDE_VOR = 2000;       // so weit vor dem Bahnanfang dreht man in den Endanflug (Meter)
export const RUNDE_NACH = 1000;      // so weit hinter dem Bahnende dreht man nach dem Start ab (Meter)
export const EBEN_VOR = 3;           // so viele Meilen vor dem Zielplatz will man schon auf der Höhe der Platzrunde sein – dort beginnt der Anflug
export const EINFLUG = 1200;         // der Einflugpunkt liegt so viele Meter schräg (45°) vor der Mitte des Gegenanflugs
export const QUER_EIN = 900;         // von der anderen Seite: so weit rechts der Bahn beginnt man den Querabflug (Meter)
export const GLEITWEG = 3;           // Endanflug: so steil (Grad)

// Ein Jet ist zu schnell für die kleine Platzrunde: Er braucht allein für eine Kurve vier Kilometer. Deshalb hat jedes Flugzeug seine eigene Runde
// (T.runde in flugzeuge.js, dieselben Namen), sonst gilt diese hier. eben = Meilen, hoch = Fuß, der Rest in Metern; lauf, steigen, raus = Abflug.
const RUNDE_KLEIN = { hoch: RUNDE_HOCH, ab: RUNDE_AB, vor: RUNDE_VOR, nach: RUNDE_NACH, eben: EBEN_VOR, einflug: EINFLUG, quer: QUER_EIN, lauf: 330, steigen: 700, raus: 2 };
export const rundeFuer = T => T && T.runde ? { ...RUNDE_KLEIN, ...T.runde } : RUNDE_KLEIN;

// Die Stücke des Anflugs mit Tempo, Klappen und dem, was zu tun ist. Die Zahlen passen zur Platzrunde in der Flugschule (schule.js).
export const ANFLUG_TEILE = {
  zufahrt: { name: 'Zum Einflugpunkt', ias: 100, klappen: 0, tun: 'Höhe der Platzrunde halten, Zielplatz rufen, Landeliste' },
  einflug: { name: 'Einflug in den Gegenanflug (45°)', ias: 90, klappen: 0, tun: 'Gas zurück auf 90 kn, die Bahn kommt links in Sicht' },
  querein: { name: 'Querabflug: hinter dem Bahnende hinüber', ias: 90, klappen: 0, tun: 'Gas zurück auf 90 kn, hinter dem Bahnende quer über die Verlängerung' },
  gegen: { name: 'Gegenanflug', ias: 85, klappen: 0, tun: 'Gas etwa 70 %, 85 kn, Höhe halten, die Bahn liegt links' },
  gegenSink: { name: 'Gegenanflug: sinken', ias: 75, klappen: 10, tun: 'Gas 50 %, Klappen 10°, langsam sinken' },
  quer: { name: 'Queranflug', ias: 70, klappen: 20, tun: 'Links eindrehen, Klappen 20°, 70 kn' },
  end: { name: 'Endanflug', ias: 65, klappen: 30, tun: 'Klappen 30°, 65 kn, auf die Bahn zu – die Nase regelt das Tempo, das Gas die Höhe' }
};
// Wie die Stelle heißt, an der ein Stück beginnt (für die Zeilen im Flugplan)
export const ECKE = { einflug: 'Einflugpunkt', querein: 'Querabflug', gegen: 'Gegenanflug', gegenSink: 'Querab Bahnanfang', quer: 'Queranflug', end: 'Endanflug' };
export const IST_ANFLUG = art => art in ANFLUG_TEILE;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const kursVon = (ax, az, bx, bz) => Math.atan2(-(bx - ax), bz - az);
const fussMeer = y => (y + NN) / FT;
// Ort von der Landebahn aus (laengs = Meter hinter dem Bahnanfang in Landerichtung, quer = Meter rechts der Mitte) → Ort in der Welt.
// ende 0 = erste Bahn (Richtung P.kurs), 1 = die Gegenrichtung. Das ist die Umkehrung von bahnLage in region.js.
export const bahnOrt = (P, ende, laengs, quer) => ende ? platzWelt(P, quer, P.lang - laengs) : platzWelt(P, -quer, laengs);

// Der Wind schiebt das Flugzeug zur Seite. Damit es auf der Linie bleibt, hält man die Nase etwas in den Wind (Vorhaltewinkel `vor`).
// kurs = Kurs über Grund, tas = wahres Tempo in kn, wind = { aus: Grad, kn }. Zurück: Vorhaltewinkel und Tempo über Grund in kn.
export function windDreieck(kurs, tas, wind) {
  const wAus = wind.aus * GRAD, vor = Math.asin(clamp(wind.kn / tas * Math.sin(wAus - kurs), -0.9, 0.9));
  return { vor, grund: Math.max(20, tas * Math.cos(vor) - wind.kn * Math.cos(wAus - kurs)) };
}

// Der ganze Anflug. Z = Zielplatz, A = { x, z }: dort beginnt der Anflug (auf der Linie des Plans, EBEN_VOR Meilen vor dem Platz),
// hRunde = Höhe der Platzrunde in Fuß über dem Meer, wind = { aus, kn }.
// Zurück: { ende (welche Bahn), bahn (Nummer), seite ('gegen' oder 'quer' = von welcher Seite man kommt), teile: [Stück …], min, nm }
// Jedes Stück: { art, name, ecke, tun, klappen, ias, a: [x, z], b: [x, z], h0, h1 (ft über dem Meer), kurs, steuer, vor, grund, nm, min }
// mal = so viel schneller als die Lerche (T.tempoMal in flugzeuge.js)
export function anflug(Z, A, wind, hRunde, mal = 1, r = RUNDE_KLEIN) {
  const flott = v => Math.round(v * mal / 5) * 5;
  const ende = bahnBeiWind(Z, wind.aus * GRAD, wind.kn), L = Z.lang, hZ = Z.meer / FT;
  const O = (l, q) => bahnOrt(Z, ende, l, q);
  // Höhe auf dem Gleitweg, wenn man so viele Meter vor dem Aufsetzpunkt ist
  const gleit = m => hZ + m * Math.tan(GLEITWEG * GRAD) / FT;
  const G = O(L / 2, -r.ab), T = O(0, -r.ab), B = O(-r.vor, -r.ab), F = O(-r.vor, 0), Ziel = O(Z.zielpunkt, 0);
  // Von welcher Seite kommt man? Links der Bahn (quer < 0) liegt die Platzrunde – von dort geht es schräg hinein. Ebenso, wenn man von hinten
  // (vor dem Bahnanfang) kommt. Nur wer rechts der Bahn und schon weiter vorn ankommt, fliegt hinter dem Bahnende im Querabflug hinüber.
  const lage = bahnLage(Z, ende, A.x, A.z), seite = lage.quer > 0 && lage.laengs > 0 ? 'quer' : 'gegen';
  const wege = seite === 'gegen'
    ? [['zufahrt', [A.x, A.z], O(L / 2 + r.einflug, -r.ab - r.einflug)], ['einflug', null, G], ['gegen', null, T]]
    : [['zufahrt', [A.x, A.z], O(L + r.nach, r.quer)], ['querein', null, O(L + r.nach, -r.ab)], ['gegen', null, T]];
  wege.push(['gegenSink', null, B], ['quer', null, F], ['end', null, Ziel]);
  // Höhen: bis querab vom Bahnanfang auf der Platzrunde, dann gleichmäßig sinken bis auf den Gleitweg beim Eindrehen in den Endanflug
  const hF = Math.min(hRunde, gleit(r.vor + Z.zielpunkt)), sinkWeg = r.vor + r.ab, hB = hRunde - (hRunde - hF) * r.vor / sinkWeg;
  const hoehe = { zufahrt: [hRunde, hRunde], einflug: [hRunde, hRunde], querein: [hRunde, hRunde], gegen: [hRunde, hRunde], gegenSink: [hRunde, hB], quer: [hB, hF], end: [hF, hZ] };
  // Das wahre Tempo rechnen wir mit der Luft in der Höhe der Platzrunde (unten ist der Unterschied klein)
  const luft = Math.sqrt(RHO0 / dichte(hRunde * FT));
  const teile = []; let von = wege[0][1];
  for (const [art, a, b] of wege) {
    const start = a || von, T0 = ANFLUG_TEILE[art], kurs = kursVon(start[0], start[1], b[0], b[1]), nm = Math.hypot(b[0] - start[0], b[1] - start[1]) / NM;
    const { vor, grund } = windDreieck(kurs, flott(T0.ias) * luft, wind);
    teile.push({ art, name: T0.name, ecke: ECKE[art] || null, tun: mal > 1 ? T0.tun.replace(/(\d+) kn/g, (m, v) => flott(+v) + ' kn') : T0.tun, klappen: T0.klappen, ias: flott(T0.ias), a: start, b, h0: hoehe[art][0], h1: hoehe[art][1], kurs, steuer: kurs + vor, vor, grund, nm, min: nm / grund * 60 });
    von = b;
  }
  return { ende, bahn: Z.bahnen[ende], seite, teile, hRunde, hEnd: hF, min: teile.reduce((s, t) => s + t.min, 0), nm: teile.reduce((s, t) => s + t.nm, 0) };
}
// Kurz: wird ein Stück des Anflugs noch mit Reise-Verbrauch geflogen (Zufahrt) oder schon mit wenig Gas (Platzrunde)?
export const reiseGas = art => art === 'zufahrt';
export { fussMeer };

// ---------------------------------------------------------------- Der Abflug am Startplatz (seit 07.12.2026, Kristian: „zwischen Flugplan, Abflug- und Anflugplan hin- und herschalten“)
// Das Gegenstück zum Anflug: Wie kommt man vom Startplatz auf den Kurs zum ersten Wegpunkt? Immer gegen den Wind starten,
// geradeaus steigen bis hinter das Bahnende, dann abdrehen. Liegt der erste Punkt hinter einem (mehr als 90° vom Bahnkurs weg),
// dreht man wie in der Platzrunde links in den Querabflug und fliegt von dort hinaus. Wer die Platzrunde verlassen hat, meldet sich ab.
// Das ist eine genauere Ansicht für die Unterlagen und die Karte. Zeit und Sprit des ganzen Flugs rechnen weiter rechne() und flugplan().
export const ABFLUG_TEILE = {
  rollstart: { name: 'Startlauf', ias: 55, klappen: 0, tun: 'Vollgas, auf der Mittellinie bleiben, bei 55 kn die Nase sanft heben' },
  abSteig: { name: 'Steigflug geradeaus', ias: 78, klappen: 0, tun: 'Mit 78 kn steigen, Kurs der Bahn halten, nach dem Abheben Klappen einfahren' },
  abQuer: { name: 'Querabflug (links)', ias: 78, klappen: 0, tun: 'Links abdrehen, weiter steigen, nach anderem Verkehr schauen' },
  abRaus: { name: 'Platzrunde verlassen', ias: 78, klappen: 0, tun: 'Auf den Kurs zum ersten Punkt drehen, weiter steigen, Abflug melden' }
};
export const ABFLUG_ECKE = { rollstart: 'Startpunkt', abSteig: 'Abheben', abQuer: 'Abdrehen links', abRaus: 'Abdrehen auf Kurs' };
export const IST_ABFLUG = art => art in ABFLUG_TEILE;
export const ABFLUG_RAUS = 2;        // so viele Meilen vom Platz entfernt hat man die Platzrunde verlassen (bei kurzen Strecken weniger)
export const ABFLUG_LAUF = 330;      // so viele Meter Startlauf (wie STARTLAUF in flugplan.js, nachgemessen in tools/flugtest.mjs)
export const ABFLUG_STEIGEN = 700;   // Fuß je Minute im Steigflug (wie REISE.steigen in navigation.js)

// S = Startplatz, N = erster Punkt danach ({ x, z }), wind = { aus, kn }, hoch = Reisehöhe in Fuß über dem Meer.
// Zurück: { ende, bahn, links (über den Querabflug?), teile, raus: [x, z], hRaus, min, nm } – die Stücke haben dieselbe Form wie beim Anflug.
export function abflug(S, N, wind, hoch, mal = 1, r = RUNDE_KLEIN) {
  const flott = v => Math.round(v * mal);
  const ende = bahnBeiWind(S, wind.aus * GRAD, wind.kn), L = S.lang, hS = S.meer / FT, O = (l, q) => bahnOrt(S, ende, l, q);
  const bk = bahnKurs(S, ende), zumPunkt = kursVon(S.mx, S.mz, N.x, N.z), weg = Math.hypot(N.x - S.mx, N.z - S.mz);
  let dreh = zumPunkt - bk; while (dreh > Math.PI) dreh -= 2 * Math.PI; while (dreh < -Math.PI) dreh += 2 * Math.PI;
  // Liegt der erste Punkt hinten links, fliegt man erst den Querabflug der (Links-)Platzrunde. Sonst dreht man nach dem Steigen
  // auf dem kürzesten Weg auf Kurs – nach rechts auch, denn dann ist man schon über das Bahnende hinaus und aus der Platzrunde.
  const links = dreh < -Math.PI / 2;
  const wege = [['rollstart', O(0, 0), O(r.lauf, 0)], ['abSteig', null, O(L + r.nach, 0)]];
  if (links) wege.push(['abQuer', null, O(L + r.nach, -r.ab)]);
  // „raus“: von der Stelle, an der man abdreht, 2 NM in Richtung des ersten Punkts (bei kurzen Strecken höchstens halb so weit)
  const [dx0, dz0] = wege[wege.length - 1][2], bis = Math.hypot(N.x - dx0, N.z - dz0) || 1, weitR = Math.min(r.raus * NM, Math.max(500, Math.min(bis, weg) * 0.5));
  const raus = [dx0 + (N.x - dx0) * weitR / bis, dz0 + (N.z - dz0) * weitR / bis];
  wege.push(['abRaus', null, raus]);
  const luft = Math.sqrt(RHO0 / dichte(Math.min(hoch, hS + 1500) * FT));
  const teile = []; let von = wege[0][1], h = hS;
  for (const [art, a, b] of wege) {
    const start = a || von, T0 = ABFLUG_TEILE[art], kurs = kursVon(start[0], start[1], b[0], b[1]), nm = Math.hypot(b[0] - start[0], b[1] - start[1]) / NM;
    // Im Startlauf ist das Flugzeug im Schnitt halb so schnell wie beim Abheben
    const { vor, grund } = art === 'rollstart' ? { vor: 0, grund: Math.max(10, flott(T0.ias) / 2 - wind.kn * Math.cos(wind.aus * GRAD - kurs)) } : windDreieck(kurs, flott(T0.ias) * luft, wind);
    const min = nm / grund * 60, h1 = art === 'rollstart' ? hS : Math.min(hoch, h + min * r.steigen);
    teile.push({ art, name: T0.name, ecke: ABFLUG_ECKE[art], tun: mal > 1 ? T0.tun.replace(/(\d+) kn/g, (m, v) => flott(+v) + ' kn') : T0.tun, klappen: T0.klappen, ias: flott(T0.ias), a: start, b, h0: h, h1, kurs, steuer: kurs + vor, vor, grund, nm, min });
    von = b; h = h1;
  }
  return { ende, bahn: S.bahnen[ende], links, teile, raus, hRaus: h, hStart: hS, kursRaus: kursVon(raus[0], raus[1], N.x, N.z), min: teile.reduce((s, t) => s + t.min, 0), nm: teile.reduce((s, t) => s + t.nm, 0) };
}
