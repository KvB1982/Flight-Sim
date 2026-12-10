// Prüft das Springen im Flug:  node tools/sprung.mjs   (mit `laut` zeigt es jede Stelle)
// 1. Jeder fertige Ausflug hat Sprung-Ziele in der richtigen Reihenfolge, „vor“ und „zurück“ finden das richtige.
// 2. An jeder Stelle steht das Flugzeug frei über dem Gelände und fliegt losgelassen 15 Sekunden ruhig weiter
//    (kein Abriss, kein Bruch, nah an Soll-Höhe und Soll-Tempo).
// 3. Nach dem Sprung passen Stoppuhr, Wegpunkt und Funk; Navigation, Zeit und Sprit werden nicht gewertet.
import { neuesFlugzeug, setze, schritt, TAKT, KN } from '../js/physik.js';
import { FT } from '../js/flugzeuge.js';
import { mitHilfe } from '../js/hilfen.js';
import { neueLuft, WETTER } from '../js/atmosphaere.js';
import { Flug } from '../js/flug.js';
import { bodenHoehe, NN } from '../js/region.js';
import { punktVon, AUSFLUEGE } from '../js/navigation.js';
import { flugplan } from '../js/flugplan.js';
import { Reise, LITER } from '../js/ueberland.js';
import { sprungZiele, lageBei, setzeInLuft, zielVor, zielZurueck, VORLAUF } from '../js/sprung.js';

const laut = process.argv.includes('laut');
let schlecht = 0, zahl = 0;
const pruefe = (name, ok, mehr = '') => { zahl++; if (!ok) schlecht++; if (!ok || laut) console.log(`${ok ? '  ok ' : 'FALSCH'}  ${name}${mehr ? '   ' + mehr : ''}`); };
const weltMit = luft => ({ wind: (p, t) => luft.wind([p[0], p[1] - bodenHoehe(p[0], p[2]), p[2]], t), boden: bodenHoehe });
const wuerfel = saat => () => { saat = (saat * 1664525 + 1013904223) % 4294967296; return saat / 4294967296; };

let stellen = 0;
for (const A of AUSFLUEGE) for (const wn of ['ruhig', 'seite']) {
  const wetter = WETTER[wn], plan = { punkte: A.punkte.map(punktVon), hoehe: A.hoehe, sprit: 90 }, F = flugplan(plan, wetter), n = `${A.name} (${wn})`;
  const Z = sprungZiele(F);
  pruefe(`${n}: mindestens vier Ziele, das erste ist der Start`, Z.length >= 4 && Z[0].boden && Z[0].minute === 0, `${Z.length}`);
  pruefe(`${n}: Ziele der Reihe nach, man kommt kurz davor an`, Z.every((z, i) => !i || (z.minute > Z[i - 1].minute && z.minute <= z.zeit && z.zeit - z.minute <= VORLAUF / 60 + 1e-9)));
  pruefe(`${n}: alle Wegpunkte sind Ziele`, plan.punkte.slice(1, -1).every(p => Z.some(z => z.art === 'punkt' && z.name === p.name)));
  // vor und zurück: einmal ganz durch und wieder heim
  let m = 0, weg = [0]; for (let i = 0; i < 99; i++) { const v = zielVor(Z, m); if (!v) break; weg.push(v.nr); m = v.minute; }
  pruefe(`${n}: „vor“ geht durch alle Ziele`, weg.join() === Z.map(z => z.nr).join(), weg.join());
  weg = []; for (let i = 0; i < 99; i++) { const r = zielZurueck(Z, m); weg.push(r.nr); if (!r.nr) break; m = r.minute; }
  pruefe(`${n}: „zurück“ geht bis zum Start`, weg[weg.length - 1] === 0 && weg.every((v, i) => !i || v < weg[i - 1]) && weg.length >= Z.length - 2, weg.join());
  pruefe(`${n}: kurz hinter einem Ziel geht „zurück“ zum Ziel davor, später noch einmal an dasselbe`,
    zielZurueck(Z, Z[2].minute + 0.1).nr === 1 && zielZurueck(Z, Z[2].minute + 0.5).nr === 2);

  for (const z of Z) {
    stellen++;
    const luft = neueLuft(wetter), welt = weltMit(luft), R = new Reise(plan, wetter, { zufall: wuerfel(7) }), flug = new Flug();
    const f = neuesFlugzeug('lerche', { sprit: plan.sprit * LITER }); setze(f, R.startLage()); f.nn = NN;
    const e = { hoehe: 0, quer: 0, seite: 0, gas: 0, bremse: 0 }, name = `${n} → ${z.name}`;
    if (z.boden) {
      setze(f, R.startLage()); R.springe(f, null, true);
      pruefe(`${name}: steht wieder auf der Bahn, Stoppuhr steht, erster Wegpunkt dran`, f.amBoden && R.abhebZeit === null && R.navi.nr === 1 && R.funk.nr === 0);
      continue;
    }
    const L = lageBei(F, z.minute), J = L.plan;
    const frei = L.hoehe - bodenHoehe(L.x, L.z);
    pruefe(`${name}: frei über dem Gelände`, frei >= (J.anflug ? 30 : 170), `${frei.toFixed(0)} m`);
    setzeInLuft(f, L, luft); e.gas = L.gas; R.springe(f, J, false);
    pruefe(`${name}: Stoppuhr zeigt die Zeit aus dem Plan`, Math.abs((R.t - R.abhebZeit) / 60 - J.zeit) < 0.01);
    pruefe(`${name}: der richtige Wegpunkt ist dran`, R.navi.nr >= 1 && R.navi.nr <= plan.punkte.length - 1 && R.navi.nr === Math.min((J.stueck.bein ?? 0) + 1, plan.punkte.length - 1), `${R.navi.nr}`);
    pruefe(`${name}: Sprit wie im Plan`, Math.abs(f.sprit / LITER - (plan.sprit - J.verbraucht)) < 0.01);
    // 15 Sekunden losgelassen weiterfliegen (Hilfe „mittel“): Das Flugzeug muss ruhig bleiben
    let minIas = 1e9, maxRoll = 0, maxNick = 0, abriss = false; const y0 = f.p[1], verpasst = R.funk.verpasst || 0;
    for (let i = 0; i < 15 / TAKT; i++) {
      schritt(f, mitHilfe(R.steuer(f, e, TAKT), f, 'mittel', TAKT), TAKT, welt); flug.schritt(f, TAKT); R.schritt(f, TAKT, flug);
      if (i > 1 / TAKT) { minIas = Math.min(minIas, f.ias); maxRoll = Math.max(maxRoll, Math.abs(f.roll)); maxNick = Math.max(maxNick, Math.abs(f.nick)); }
      abriss ||= f.abriss > 0.5;
    }
    const soll = J.steig * FT / 60 * 15, dy = f.p[1] - y0, dIas = f.ias / KN - J.ias;
    const text = `Höhe ${dy.toFixed(0)} m (Soll ${soll.toFixed(0)}), Fahrt ${(f.ias / KN).toFixed(0)} kn (Soll ${J.ias.toFixed(0)}), Roll ${(maxRoll * 57.3).toFixed(0)}°, Nick ${(maxNick * 57.3).toFixed(0)}°`;
    pruefe(`${name}: kein Bruch, kein Abriss, nicht zu langsam`, !f.bruch && !abriss && minIas > 52 * KN, text);
    pruefe(`${name}: fliegt ruhig weiter`, maxRoll < 0.26 && maxNick < 0.3 && Math.abs(dy - soll) < 60 && Math.abs(dIas) < 14, text);
    if (laut) console.log(`        ${text}`);
    const E = R.ergebnis(f);
    pruefe(`${name}: Navigation, Zeit und Sprit werden nicht gewertet`, E.gesprungen === 1 && E.zeilen.slice(0, 3).every(x => !x.ok && /Nicht gewertet/.test(x.text)));
  }
}
console.log(`\n${zahl} Prüfungen an ${stellen} Sprung-Stellen, ${schlecht} falsch.`);
process.exit(schlecht ? 1 : 0);
