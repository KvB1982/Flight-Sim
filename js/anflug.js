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
export function anflug(Z, A, wind, hRunde) {
  const ende = bahnBeiWind(Z, wind.aus * GRAD, wind.kn), L = Z.lang, hZ = Z.meer / FT;
  const O = (l, q) => bahnOrt(Z, ende, l, q);
  // Höhe auf dem Gleitweg, wenn man so viele Meter vor dem Aufsetzpunkt ist
  const gleit = m => hZ + m * Math.tan(GLEITWEG * GRAD) / FT;
  const G = O(L / 2, -RUNDE_AB), T = O(0, -RUNDE_AB), B = O(-RUNDE_VOR, -RUNDE_AB), F = O(-RUNDE_VOR, 0), Ziel = O(Z.zielpunkt, 0);
  // Von welcher Seite kommt man? Links der Bahn (quer < 0) liegt die Platzrunde – von dort geht es schräg hinein. Ebenso, wenn man von hinten
  // (vor dem Bahnanfang) kommt. Nur wer rechts der Bahn und schon weiter vorn ankommt, fliegt hinter dem Bahnende im Querabflug hinüber.
  const lage = bahnLage(Z, ende, A.x, A.z), seite = lage.quer > 0 && lage.laengs > 0 ? 'quer' : 'gegen';
  const wege = seite === 'gegen'
    ? [['zufahrt', [A.x, A.z], O(L / 2 + EINFLUG, -RUNDE_AB - EINFLUG)], ['einflug', null, G], ['gegen', null, T]]
    : [['zufahrt', [A.x, A.z], O(L + RUNDE_NACH, QUER_EIN)], ['querein', null, O(L + RUNDE_NACH, -RUNDE_AB)], ['gegen', null, T]];
  wege.push(['gegenSink', null, B], ['quer', null, F], ['end', null, Ziel]);
  // Höhen: bis querab vom Bahnanfang auf der Platzrunde, dann gleichmäßig sinken bis auf den Gleitweg beim Eindrehen in den Endanflug
  const hF = Math.min(hRunde, gleit(RUNDE_VOR + Z.zielpunkt)), sinkWeg = RUNDE_VOR + RUNDE_AB, hB = hRunde - (hRunde - hF) * RUNDE_VOR / sinkWeg;
  const hoehe = { zufahrt: [hRunde, hRunde], einflug: [hRunde, hRunde], querein: [hRunde, hRunde], gegen: [hRunde, hRunde], gegenSink: [hRunde, hB], quer: [hB, hF], end: [hF, hZ] };
  // Das wahre Tempo rechnen wir mit der Luft in der Höhe der Platzrunde (unten ist der Unterschied klein)
  const luft = Math.sqrt(RHO0 / dichte(hRunde * FT));
  const teile = []; let von = wege[0][1];
  for (const [art, a, b] of wege) {
    const start = a || von, T0 = ANFLUG_TEILE[art], kurs = kursVon(start[0], start[1], b[0], b[1]), nm = Math.hypot(b[0] - start[0], b[1] - start[1]) / NM;
    const { vor, grund } = windDreieck(kurs, T0.ias * luft, wind);
    teile.push({ art, name: T0.name, ecke: ECKE[art] || null, tun: T0.tun, klappen: T0.klappen, ias: T0.ias, a: start, b, h0: hoehe[art][0], h1: hoehe[art][1], kurs, steuer: kurs + vor, vor, grund, nm, min: nm / grund * 60 });
    von = b;
  }
  return { ende, bahn: Z.bahnen[ende], seite, teile, hRunde, hEnd: hF, min: teile.reduce((s, t) => s + t.min, 0), nm: teile.reduce((s, t) => s + t.nm, 0) };
}
// Kurz: wird ein Stück des Anflugs noch mit Reise-Verbrauch geflogen (Zufahrt) oder schon mit wenig Gas (Platzrunde)?
export const reiseGas = art => art === 'zufahrt';
export { fussMeer };
