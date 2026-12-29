// Flugsimulator – wo ein Flug beginnen kann. Ohne Grafik, damit auch die Prüfwerkzeuge die Starts kennen.
import { KN, GRAD, FLUGZEUGE } from './flugzeuge.js';
import { PLATZ } from './platz.js';
import { platzVon, platzWelt } from './region.js';

// Wo ein Flug beginnen kann. Trimmung und Gas sind mit tools/trimm.mjs ausgemessen, damit es ruhig losgeht.
export const STARTS = {
  bahn: { name: 'Auf der Startbahn', text: 'Du stehst auf der Bahn 36. Vollgas, bei 55 kn sanft ziehen.', lage: { z: 40, kurs: 0, trimm: -0.35 } },
  anflug: { name: 'Im Landeanflug', text: '4 km vor der Bahn, Klappen 20°. Halte 65 bis 70 kn und zwei weiße, zwei rote Lichter.', lage: { z: -4000, kurs: 0, hoehe: (4000 + PLATZ.zielpunkt) * Math.tan(3 * GRAD) + 1.1, tempo: 70 * KN, bahn: -3 * GRAD, klappen: 2, trimm: -0.38, gas: 0.58 } },
  runde: { name: 'In der Platzrunde', text: 'Du fliegst im Gegenanflug nach Süden, die Bahn liegt links. Hinter der Bahn zweimal links herum und landen.', lage: { x: 1500, z: 900, kurs: Math.PI, hoehe: 305, tempo: 85 * KN, trimm: -0.45, gas: 0.73 } },
  // Stufe 5: im Hochnebel nach Instrumenten landen. Etwas rechts vom Landekurs und unter dem Gleitweg, damit man beides „einfängt“.
  ils: { name: 'ILS-Anflug in Wolken', text: 'Hochnebel: Wolken ab 300 ft, darunter 1,5 km Sicht. Du bist in den Wolken, 12 km vor der Bahn 36, und siehst nichts. Fliege nach den Nadeln im ILS-Kasten (links): Nadel links = nach links, Nadel unten = sinken. Bei 200 ft heißt es „Minimum“: Bahn in Sicht = landen, sonst Vollgas und durchstarten.',
    wetter: 'nebel', ils: ['lerchenfeld', 0], lage: { x: 450, z: -12000, kurs: 10 * GRAD, hoehe: 560, tempo: 80 * KN, klappen: 1, trimm: -0.52, gas: 0.76 } },
  vorfeld: { name: 'Am Vorfeld', text: 'Du parkst vor der Halle. Rolle über den gelben Strich zur Bahn (wenig Gas, mit dem Seitenruder lenken).', lage: { x: PLATZ.vorfeld.x, z: PLATZ.vorfeld.z, kurs: 270 * GRAD, trimm: -0.35 } }
};
// Ein Start in der Luft für ein anderes Muster: etwas schneller, mit eigenem Gas und eigener Trimmung, die Räder sind schon draußen
export function startLage(lage, T) {
  if (T === FLUGZEUGE.lerche) return lage;
  // Ein Verkehrsflugzeug braucht eine lange Bahn: Sein freier Flug beginnt an seinem Heimatflughafen, an derselben Stelle wie sonst in Lerchenfeld
  if (T.heimat) {
    const P = platzVon(T.heimat), am = Math.abs(lage.x || 0) < 200 && !lage.tempo && lage.x, [x, z] = am ? platzWelt(P, P.vorfeld.x, P.vorfeld.z) : platzWelt(P, (lage.x || 0) * (lage.x > 1000 ? 1.6 : 1), lage.z * (lage.z < -5000 ? 1.3 : 1));
    lage = { ...lage, x, z, kurs: (lage.kurs || 0) + P.kurs, boden: P.hoehe, ...(lage.hoehe !== undefined ? { hoehe: P.hoehe + lage.hoehe * (lage.x > 1000 ? 1.4 : 1) + 1.1 } : {}) };
  }
  if (!lage.tempo) return { ...lage, trimm: T.trimmStart, klappen: T.klappenStart || 0 };
  const L = lage.klappen === 2 ? T.lagen.k20sink : lage.klappen === 1 ? T.lagen.k10 : T.lagen.runde;
  return { ...lage, tempo: lage.tempo * T.tempoMal, gas: L.gas, trimm: L.trimm, fahrwerk: true };
}
