// Springen im Flug (ohne three.js): Im Überlandflug kann man jederzeit zu einer Stelle des Flugplans springen, vor und zurück
// (Kristian am 10.12.2026: „dass man während des Flugs jederzeit zu bestimmten Punkten des Flugs springen kann“).
// Diese Datei rechnet nur aus, WOHIN gesprungen wird und wie das Flugzeug dort in der Luft liegt:
//   sprungZiele(F)    = alle Stellen des Flugplans, zu denen man springen kann (Start, Reisehöhe, Wegpunkte, Sinkflug, Ecken des Anflugs)
//   lageBei(F, min)   = wie das Flugzeug nach `min` Minuten laut Plan fliegt (Ort, Höhe, Kurs, Tempo, Klappen, Gas, Trimmung)
//   setzeInLuft(...)  = stellt das Flugzeug so hin und gibt ihm den Wind mit
//   zielVor / zielZurueck = welches Ziel bei „Punkt vor“ und „Punkt zurück“ dran ist
// Den Rest (Stoppuhr, Navi, Funk, Wertung) stellt Reise.springe in ueberland.js um, das Bild macht main.js.
// Für später (geführte Flüge mit Fluglehrerin, Konzept Abschnitt 17): lageBei und setzeInLuft brauchen nur einen Flugplan,
// keine Reise. Zum Zurückspulen an eine Stelle, an der man wirklich war, gibt es standVon / standSetzen in rekorder.js.
import { setze } from './physik.js';
import { KN, FT, GRAD } from './flugzeuge.js';
import { NN, bodenHoehe } from './region.js';
import { planBei } from './flugplan.js';

export const VORLAUF = 12;          // so viele Sekunden VOR der Stelle kommt man an (dann sieht man sie kommen und kann sich einrichten)
export const FRUEH = 0.5;           // Stellen in der ersten halben Minute nach dem Start gibt es nicht als Ziel (dafür ist „Start“ da)
export const NOCHMAL = 20;          // „Punkt zurück“: Ist man länger als so viele Sekunden hinter einem Ziel, geht es an dieses Ziel, sonst an das davor
const BODEN_FREI = 180, BODEN_FREI_ANFLUG = 35;      // so viele Meter über dem Gelände ist man nach einem Sprung mindestens

// Wie das Flugzeug in jedem Stück des Plans ungefähr eingestellt ist: Gas, Trimmung, Nase (Grad).
// Nachgemessen mit `node tools/trimm.mjs`, dazwischen geschätzt. Passt es nicht ganz, pendelt das Flugzeug sich in ein paar Sekunden ein.
function einstellung(J) {
  if (J.art === 'steig') return { gas: 1, trimm: -0.18, nick: 9 };
  if (J.art === 'reise') return { gas: 0.81, trimm: -0.72, nick: 0.8 };
  if (J.art === 'sink') return { gas: 0.5, trimm: -0.72, nick: -2.5 };
  // Anflug: je langsamer und je mehr Klappen, desto mehr ist das Flugzeug schwanzlastig getrimmt
  const sinkt = J.steig < -100;
  if (J.klappen >= 30) return { gas: 0.64, trimm: -0.33, nick: -2.3 };
  if (J.klappen >= 20) return { gas: sinkt ? 0.5 : 0.62, trimm: -0.37, nick: sinkt ? -1.7 : 1 };
  if (J.klappen >= 10) return { gas: sinkt ? 0.45 : 0.66, trimm: -0.42, nick: sinkt ? -1.5 : 2 };
  if (J.ias < 95) return { gas: sinkt ? 0.5 : 0.73, trimm: -0.45, nick: sinkt ? -1 : 2.5 };
  return { gas: sinkt ? 0.5 : 0.81, trimm: -0.72, nick: sinkt ? -2.5 : 0.8 };
}

// Alle Stellen, zu denen man springen kann, der Reihe nach. Jede hat: nr, art, name, zeit (Minute der Stelle im Plan),
// minute (dort kommt man an: ein paar Sekunden davor) und boden (true = man steht wieder auf der Bahn).
export function sprungZiele(F) {
  const ziele = [{ nr: 0, art: 'start', name: 'Start', zeit: 0, minute: 0, boden: true }];
  for (const Z of F.zeilen) {
    if (Z.art === 'start' || Z.art === 'landung' || Z.zeit < FRUEH) continue;
    const davor = ziele[ziele.length - 1];
    if (Z.zeit - davor.zeit < 0.15) continue;             // zwei Stellen am selben Fleck (z. B. Platzrunden-Höhe und Einflugpunkt): eine reicht
    // nicht weiter zurück als bis zur Mitte zwischen dieser und der vorigen Stelle
    const minute = Math.max(Z.zeit - VORLAUF / 60, (davor.zeit + Z.zeit) / 2);
    ziele.push({ nr: ziele.length, art: Z.art, name: Z.art === 'punkt' ? Z.name : Z.was, zeit: Z.zeit, minute, boden: false, hoehe: Z.hoehe });
  }
  return ziele;
}
// „Punkt vor“: das erste Ziel, das noch vor einem liegt (minute = wo man laut Plan gerade ist). Gibt null zurück, wenn keins mehr kommt.
export const zielVor = (ziele, minute) => ziele.find(Z => Z.zeit > minute + 1e-3 && Z.minute > minute + 1e-3) || null;
// „Punkt zurück“: wie beim Musik-Abspieler. Kurz nach einem Ziel geht es zum Ziel davor, sonst noch einmal an dieses.
export function zielZurueck(ziele, minute) {
  let Z = null;
  for (const X of ziele) if (X.minute < minute - NOCHMAL / 60) Z = X;
  return Z || ziele[0];
}

// Wie liegt das Flugzeug nach `minute` Minuten laut Plan in der Luft? Das Ergebnis passt zu setze() in physik.js;
// dazu `plan` = die Stelle im Flugplan (aus planBei) und `fuss` = Höhe über dem Meer.
export function lageBei(F, minute) {
  const J = planBei(F, minute), E = einstellung(J);
  // Höhe laut Plan – aber nie näher am Gelände als nötig (der Plan kennt nur gerade Linien, die Berge nicht)
  const boden = Math.max(...[[0, 0], [400, 0], [-400, 0], [0, 400], [0, -400]].map(([a, b]) => bodenHoehe(J.x + a, J.z + b)));
  const hoehe = Math.max(J.hoehe * FT - NN, boden + (J.anflug ? BODEN_FREI_ANFLUG : BODEN_FREI));
  // Der Fahrtmesser zeigt in dünner Luft weniger an, als das Flugzeug wirklich fliegt: etwa 1,5 % je 1000 ft
  const tempo = J.ias * KN * (1 + J.hoehe / 1000 * 0.015);
  const bahn = Math.atan2(J.steig * FT / 60, tempo);
  const stufe = Math.max(0, Math.min(3, Math.round((J.klappen || 0) / 10)));
  return { x: J.x, z: J.z, hoehe, kurs: J.steuer, tempo, bahn, nick: E.nick * GRAD, klappen: stufe, gas: E.gas, trimm: E.trimm, plan: J, fuss: (hoehe + NN) / FT };
}

// Stellt das Flugzeug in die Luft (lage wie für setze) und gibt ihm den Wind mit, damit es nicht erst von ihm erfasst wird.
// luft = aus neueLuft() in atmosphaere.js. Sprit, Höhenmesser (f.nn) und Systeme (f.sys) bleiben, wie sie sind.
export function setzeInLuft(f, lage, luft) {
  setze(f, lage);
  if (luft && lage.hoehe !== undefined) { const w = luft.wind([f.p[0], f.p[1] - bodenHoehe(f.p[0], f.p[2]), f.p[2]], 0); f.v[0] += w[0]; f.v[2] += w[2]; }
  return f;
}
