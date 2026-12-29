// Prüft die Überraschungen unterwegs (js/ereignisse.js) und den Auftrag des Tages (js/auftraege.js):  node tools/unterwegs.mjs [laut]
// Ein künstlicher Pilot fliegt mit jedem Ereignis einen ganzen Überlandflug, einmal macht er mit, einmal lehnt er ab.
import { neuesFlugzeug, setze, schritt, TAKT } from '../js/physik.js';
import { mitHilfe } from '../js/hilfen.js';
import { Flug } from '../js/flug.js';
import { WETTER, neueLuft } from '../js/atmosphaere.js';
import { Reise, LITER } from '../js/ueberland.js';
import { NN, PLAETZE } from '../js/region.js';
import { AUSFLUEGE, punktVon, rechne } from '../js/navigation.js';
import { flugplan } from '../js/flugplan.js';
import { EREIGNISSE, Unterwegs, uhr } from '../js/ereignisse.js';
import { AUFTRAEGE, BITTEN, Auftrag, auftragFuer, tagNr } from '../js/auftraege.js';
import { Pilot } from './schule.mjs';
import { reisePilot, weltMit, wuerfel, planAus } from './ueberland.mjs';

const laut = process.argv.includes('laut'), GRAD = Math.PI / 180; let schlecht = 0;
const ok = (name, gut, mehr = '') => { if (!gut) schlecht++; console.log(`${gut ? '  ok ' : 'FALSCH'}  ${name}${mehr ? '   ' + mehr : ''}`); };

function fliege(plan, { nur = null, wahl = 0, an = true, auftrag = null, saat = 5 } = {}) {
  const wetter = WETTER.ruhig, welt = weltMit(neueLuft(wetter)), R = new Reise(plan, wetter, { zufall: wuerfel(7) }), flug = new Flug(), U = new Unterwegs(R, { zufall: wuerfel(saat), nur, an });
  const f = neuesFlugzeug('lerche', { sprit: plan.sprit * LITER }); setze(f, R.startLage()); f.nn = NN; const A = auftrag ? new Auftrag(auftrag, R) : null;
  const p = new Pilot(f, welt, { hilfe: 'mittel', verzug: 0.15 }), m = {}; let karte = null, t = 0;
  for (; t < 5400 && !R.fertig; t += TAKT) {
    const s = p.sicht(), k = U.k; reisePilot(p, s, f, TAKT, R, m, {});
    // Läuft eine Aufgabe, fliegt der Pilot sie (Höhe und Tempo macht weiter der Überland-Pilot)
    if (U.zustand === 'laeuft') {
      if (U.E.id === 'ballon' || U.E.id === 'luftbild') { const d = Math.hypot(k.x - s.x, k.z - s.z), seite = U.E.id === 'ballon' ? Math.min(0.5, 350 / Math.max(d, 400)) : 0; p.kurs(s, Math.atan2(-(k.x - s.x), k.z - s.z) + seite, 25); }
      else if (U.E.id === 'traktor') p.flaeche(s, 22 * GRAD);
    }
    schritt(f, mitHilfe(p.e, f, 'mittel', TAKT), TAKT, welt); flug.schritt(f, TAKT); flug.meldungen.length = 0; R.schritt(f, TAKT, flug); R.meldungen.length = 0; R.funk.sagen.length = 0;
    U.schritt(f, TAKT); if (A) A.schritt(f);
    if (U.zustand === 'karte') { karte = U.E.karte(U.k); if (laut) console.log(`     ${Math.round(t)} s  ${karte.titel}: ${karte.text}\n        ${karte.knoepfe.map(x => x[1]).join(' | ')}  →  ${karte.knoepfe[wahl][1]}`); U.waehle(wahl, f); }
    for (const x of U.meldungen.splice(0)) if (laut) console.log(`     ${Math.round(t)} s  ${x.text}`);
  }
  const e = R.ergebnis(f); return { R, U, f, e, karte, t, A: A && A.ergebnis(e) };
}
const sterne = x => `${x.e.sterne}★ in ${x.R.ziel.name}, ${Math.round(x.e.min)} min${x.f.bruch ? ', Bruch ' + x.f.bruch : ''}` + (x.e.sterne < 5 ? ' · ' + x.e.zeilen.filter(z => !z.ok).map(z => z.name + ': ' + z.text).join(' ') : '');

console.log('Überraschungen');
const plan = planAus(AUSFLUEGE[2].punkte, AUSFLUEGE[2].hoehe);
for (const E of EREIGNISSE) for (const wahl of [0, 1]) {
  const x = fliege(plan, { nur: E.id, wahl }), aufgabe = x.karte && x.karte.knoepfe[wahl][0] !== 'nein';
  ok(`${E.name}: ${x.karte ? x.karte.knoepfe[wahl][1] : 'kam nie'}`, !!x.karte && x.U.zustand === 'fertig' && (!aufgabe || x.U.ergebnis && x.U.ergebnis.gut) && x.e.amZiel && x.e.sterne >= 4, sterne(x));
  if (E.umleiten && wahl === 0) ok('  Umgeleitet: anderes Ziel, Planzettel passt dazu', x.R.ziel.name !== punktVon(plan.punkte.at(-1).id).name && flugplan(x.R.plan, x.R.wetter).ziel === x.R.ziel && x.R.planAnfang === plan);
}
{ // auf jedem fertigen Ausflug passt mindestens ein Ereignis, und ohne Schalter kommt nichts
  const x = fliege(plan, { an: false }); ok('Ausgeschaltet kommt keine Überraschung', !x.karte && x.e.sterne === 5, sterne(x));
  let n = 0; for (let i = 0; i < 400; i++) if (new Unterwegs({}, { zufall: wuerfel(i * 7919 + 3) }).zustand === 'wartet') n++; ok('Nicht jeder Flug hat eine', n > 260 && n < 370, `${n} von 400`);
  const f = { p: [0, 0, 0], kurs: 0 }; ok('Uhrzeiger-Richtung', uhr(f, { x: 0, z: 9 }) === 12 && uhr(f, { x: -9, z: 0 }) === 3 && uhr(f, { x: 0, z: -9 }) === 6 && uhr(f, { x: 9, z: 0 }) === 9);
}

console.log('\nAuftrag des Tages');
{
  const falsch = AUFTRAEGE.filter(a => !a.punkte.every(punktVon) || !BITTEN[a.bitte] || !PLAETZE.some(P => P.id === a.punkte.at(-1)) || !rechne(planAus(a.punkte, a.hoehe)).ok);
  ok(`${AUFTRAEGE.length} Aufträge vollständig und fliegbar`, !falsch.length, falsch.map(a => a.id).join());
  const n = AUFTRAEGE.length; ok('Jeder kommt einmal dran, bevor sich einer wiederholt', new Set(Array.from({ length: n }, (_, i) => auftragFuer(20000 + i).id)).size === n);
  ok('Der Tag wechselt um Mitternacht Ortszeit', tagNr(new Date(2026, 11, 29, 0, 5)) === tagNr(new Date(2026, 11, 29, 23, 55)) && tagNr(new Date(2026, 11, 30, 0, 5)) === tagNr(new Date(2026, 11, 29, 12)) + 1);
  for (const b of Object.keys(BITTEN)) { const a = AUFTRAEGE.find(x => x.bitte === b), x = fliege(planAus(a.punkte, a.hoehe), { an: false, auftrag: a }); ok(`„${a.name}“ (${b})`, x.A.ok, x.A.text); }
  const a = AUFTRAEGE[0], schwach = new Auftrag(a, { note: { sink: 400, sterne: 1 }, zugabe: 0, rechnung: { zeit: 10 } }); ok('Harte Landung: Auftrag nicht geschafft', !schwach.ergebnis({ amZiel: true, min: 10 }).ok);
}
console.log(schlecht ? `\n${schlecht} Fehler.` : '\nAlles in Ordnung.'); process.exit(schlecht ? 1 : 0);
