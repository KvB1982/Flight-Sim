// Flugsimulator – was sich alle geführten Flüge teilen: Messen (Tempo, Höhe, Kurs), Tipps zur Steuerung und Rückmeldungen, die öfter vorkommen.
// Ohne Grafik. Benutzt von js/gefuehrt.js (Platzrunde und Ablauf) und js/gefuehrt_flug.js (Flug nach Königsdorf).
import { KN, FT, GRAD } from './flugzeuge.js';
import { PLATZ } from './platz.js';

export const kn = f => f.ias / KN, fuss = f => (f.p[1] + f.T.raeder[1].ort[1]) / FT, roll = f => Math.abs(f.roll) / GRAD;
export const kursFehlt = (f, grad) => { let d = (f.kurs / GRAD - grad) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return Math.abs(d); };
export const R = Math.round, tan3 = Math.tan(3 * GRAD), hoch = z => (PLATZ.zielpunkt - z) * tan3 + 1.1;

export const T = {
  gas: ['Taste W hält man, bis das Gas ganz vorn ist. S nimmt Gas weg.', 'Schieb den Hebel ganz links nach oben.'],
  knueppel: ['Pfeiltasten: ↓ ziehen, ↑ drücken, ← → Schräglage', 'Knüppel rechts: nach unten ziehen hebt die Nase, zur Seite legt das Flugzeug schräg.'],
  lenken: ['Mit ← und → bleibst du auf der Mitte.', 'Mit dem Knüppel nach links und rechts bleibst du auf der Mitte.'],
  klappen: ['Taste F fährt die Klappen eine Stufe aus. S nimmt Gas weg.', 'Knopf „Klappen ▼“ fährt eine Stufe aus. Den Gashebel ziehst du nach unten.'],
  bremse: ['Taste B bremst.', 'Halte den Knopf „Bremse“ gedrückt.']
};
// Rückmeldungen, die in mehreren Schritten vorkommen
export const zuLangsam = (v, soll) => ({ war: `Du warst nur ${R(v)} Knoten schnell. Richtig sind etwa ${soll}.`, besser: 'Die Nase war zu hoch.', wie: 'Lass den Knüppel etwas nach vorn, bis die Nase ein kleines Stück sinkt. Dann warte zwei Sekunden, der Fahrtmesser braucht einen Moment.', woran: `Richtig ist es, wenn der Zeiger bei ${soll} ruhig stehen bleibt. Zu langsam ist gefährlicher als zu schnell, weil die Flügel dann nicht mehr tragen.` });
export const zuSchnell = (v, soll) => ({ war: `Du warst ${R(v)} Knoten schnell. Richtig sind etwa ${soll}.`, besser: 'Die Nase war zu tief.', wie: 'Zieh ganz leicht, bis die Nase ein kleines Stück höher steht, und halte sie dort. Nicht dem Zeiger hinterherjagen.', woran: `Richtig ist es, wenn der Zeiger langsam auf ${soll} zurückgeht und dort bleibt.` });
export const zuSchraeg = g => ({ war: `Du hattest ${R(g)} Grad Schräglage. Gewollt waren etwa 20.`, besser: 'Die Kurve war zu steil.', wie: 'Leg das Flugzeug schräg und lass den Knüppel dann wieder fast in die Mitte. In „Leicht“ richtet es sich von allein auf, also halte nur sanft dagegen.', woran: 'Richtig ist es, wenn das kleine Flugzeug im Horizont beim ersten langen Strich bleibt. Je steiler die Kurve, desto mehr sinkt die Nase.' });
// woran = daran merkt man, dass es klappt (ohne Angabe: der Weg in der Luft, passt nur, wenn man fliegt)
export const verpasst = (was, wie, woran = 'Folge der hellen Straße in der Luft: Sie zeigt dir den Weg der Platzrunde.') => ({ war: was, besser: 'Der Schritt hat zu lange gedauert.', wie, woran });
