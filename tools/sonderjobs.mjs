// Prüft die Jobs mit einer Aufgabe unterwegs (js/sonderjobs.js):  node tools/sonderjobs.mjs [laut]
// Ein künstlicher Pilot nimmt Springer- und Banner-Jobs vom Schwarzen Brett an, erledigt sie und landet wieder. Dazu: falsch gemacht = kein Lohn.
import { neuesFlugzeug, setze, schritt, TAKT } from '../js/physik.js';
import { mitHilfe } from '../js/hilfen.js';
import { Flug } from '../js/flug.js';
import { WETTER, neueLuft } from '../js/atmosphaere.js';
import { Reise, LITER } from '../js/ueberland.js';
import { NN, PLAETZE, bodenArt, bodenHoehe } from '../js/region.js';
import { KN } from '../js/flugzeuge.js';
import { punktVon } from '../js/navigation.js';
import { JOBS, baueJob, lade, rechneAb } from '../js/karriere.js';
import { Sonderjob, SONDER, BANNER } from '../js/sonderjobs.js';
import { Pilot } from './schule.mjs';
import { reisePilot, weltMit, wuerfel } from './ueberland.mjs';

const laut = process.argv.includes('laut'); let schlecht = 0;
const ok = (name, gut, mehr = '') => { if (!gut) schlecht++; console.log(`${gut ? '  ok ' : 'FALSCH'}  ${name}${mehr ? '   ' + mehr : ''}`); };
const leer = () => ({ getItem: () => null, setItem() {} });
const jobVon = (typ, platz, saat) => { const K = { ...lade(leer()), ort: platz, lizenzen: { gaeste: 'da' } }, w = wuerfel(saat); for (let i = 0; i < 30; i++) { const j = baueJob(K, typ, w); if (j) return j; } return null; };

// art: 'gut' = macht alles richtig, 'nie' = drückt nie, 'schnell' = gibt mit dem Banner Vollgas
function fliege(job, art = 'gut') {
  const plan = { punkte: job.punkte.map(punktVon), hoehe: job.hoehe, sprit: 110 }, wetter = WETTER.ruhig, welt = weltMit(neueLuft(wetter)), R = new Reise(plan, wetter, { zufall: wuerfel(7) }), flug = new Flug(), S = new Sonderjob(R, job);
  const f = neuesFlugzeug('lerche', { sprit: plan.sprit * LITER }); setze(f, R.startLage()); f.nn = NN; const p = new Pilot(f, welt, { hilfe: 'mittel', verzug: 0.2 }), m = {}, werte = { v: [], h: [] }; let t = 0, ig = 0.7;
  for (; t < 5400 && !R.fertig; t += TAKT) {
    const s = p.sicht(), k = S.k; reisePilot(p, s, f, TAKT, R, m, {});
    if (S.zustand === 'laeuft') {
      const d = Math.hypot(k.x - s.x, k.z - s.z), y = R.plan.hoehe * 0.3048 - NN, soll = (art === 'schnell' && k.draussen ? 130 : 75) * KN;
      p.kurs(s, Math.atan2(-(k.x - s.x), k.z - s.z) + (k.draussen ? Math.min(1.5, 1400 / Math.max(d, 900)) : 0), 25); p.hoeheMitNase(s, y, TAKT); ig = Math.max(0.2, Math.min(1, ig + (soll - s.ias) * 0.006 * TAKT)); p.e.gas = Math.max(0.1, Math.min(1, ig + 0.04 * (soll - s.ias)));
      if (k.draussen) { werte.v.push(f.ias / KN); werte.h.push(f.hoeheGrund); }
      if (art !== 'nie' && S.knopf(f) && (job.sonder === 'banner' || d < 250) && !S.E.warum(k, f)) S.druecke(f);
    }
    schritt(f, mitHilfe(p.e, f, 'mittel', TAKT), TAKT, welt); flug.schritt(f, TAKT); flug.meldungen.length = 0; R.schritt(f, TAKT, flug); R.meldungen.length = 0; R.funk.sagen.length = 0; S.schritt(f, TAKT);
    for (const x of S.meldungen.splice(0)) if (laut) console.log(`     ${Math.round(t)} s  ${x.text}`);
    if (art !== 'gut' && S.zustand === 'fertig') break;
  }
  return { R, S, f, e: R.ergebnis(f), t, werte };
}
const mitte = l => l.reduce((a, b) => a + b, 0) / (l.length || 1);
for (const [typ, platz, saat] of [['springer', 'lerchenfeld', 3], ['springer', 'augsburg', 8], ['banner', 'lerchenfeld', 5], ['banner', 'vogtareuth', 9]]) {
  const j = jobVon(typ, platz, saat); if (!j) { ok(`${typ} ab ${platz}`, false, 'kein Angebot'); continue; }
  const x = fliege(j), K = { ...lade(leer()), ort: platz, lizenzen: { gaeste: 'da' } }, r = { ...x.e, motive: x.S.ergebnis && x.S.ergebnis.gut }, A = rechneAb(K, j, r, true, platz);
  ok(`${j.name} (${platz}, ${j.lohn} €)`, !!r.motive && x.e.amZiel && x.e.sterne >= 4 && A.geschafft && !x.f.schlepp, `${x.e.sterne}★, ${Math.round(x.e.min)} min, angekündigt ${j.min}. ${x.S.ergebnis ? x.S.ergebnis.text : 'nichts passiert'}${x.werte.v.length ? ` Mit Banner im Schnitt ${Math.round(mitte(x.werte.v))} kn und ${Math.round(mitte(x.werte.h))} m über Grund` : ''}` + (x.e.sterne < 5 ? ' ' + x.e.zeilen.filter(z => !z.ok).map(z => z.text).join(' ') : ''));
  ok(`  Zeit auf dem Zettel stimmt`, Math.abs(x.e.min - j.min) < 8, `${Math.round(x.e.min)} statt ${j.min}`);
}
{ const j = jobVon('springer', 'lerchenfeld', 3), x = fliege(j, 'nie'); ok('Nie gesprungen: irgendwann aufgegeben, kein Lohn', x.S.ergebnis ? !x.S.ergebnis.gut : x.S.zustand === 'laeuft', x.S.ergebnis ? x.S.ergebnis.text : 'kreist noch');
  const A = rechneAb(lade(leer()), j, { amZiel: true, motive: false, liter: 10, landung: 4, sterne: 4 }, true, 'lerchenfeld'); ok('  Abrechnung ohne Lohn mit Grund', !A.geschafft && /Unterwegs/.test(A.warum), A.warum); }
{ const x = fliege(jobVon('banner', 'lerchenfeld', 5), 'schnell'); ok('Mit Vollgas reißt das Banner', x.S.ergebnis && !x.S.ergebnis.gut && /gerissen/.test(x.S.ergebnis.text) && !x.f.schlepp, x.S.ergebnis && `${x.S.ergebnis.text} Höchstens ${Math.round(Math.max(...x.werte.v))} kn`); }
// Landewiesen: für jeden Ort, zu dem es geht, liegt der Kreis auf freiem Feld
{ const w = wuerfel(11), falsch = new Set(); let n = 0; for (const P of PLAETZE) for (let i = 0; i < 12; i++) { const j = jobVon('springer', P.id, Math.floor(w() * 1e6)); if (!j) { falsch.add('kein Angebot in ' + P.name); continue; } n++; const k = SONDER.springer.neu(punktVon(j.punkte[1]), { plan: { hoehe: j.hoehe } }); if (bodenArt(k.x, k.z) !== 'feld' || (k.y - bodenHoehe(k.x, k.z)) < 900) falsch.add(`${punktVon(j.punkte[1]).name} ${Math.round(k.y - bodenHoehe(k.x, k.z))} m`); }
  ok(`${n} Landewiesen liegen auf freiem Feld, Sprung aus mindestens 900 m`, !falsch.size, [...falsch].slice(0, 6).join(', ')); }
{ const w = wuerfel(5), falsch = new Set(), ohne = new Set(); for (const P of PLAETZE) for (let i = 0; i < 12; i++) { const j = jobVon('banner', P.id, Math.floor(w() * 1e6)); if (!j) { ohne.add(P.name); continue; } const o = punktVon(j.punkte[1]), h = j.hoehe * 0.3048 - NN - bodenHoehe(o.x, o.z); if (h < BANNER.tief + 60 || h > BANNER.hoch - 40 || !j.spruch) falsch.add(`${o.name} ${Math.round(h)} m`); }
  ok('Banner: Die geplante Höhe ist überall lesbar', !falsch.size && ohne.size < 3, [...falsch].slice(0, 8).join(', ') + ` ohne Banner-Jobs: ${[...ohne].join(', ') || 'keiner'}`); }
console.log(schlecht ? `\n${schlecht} Fehler.` : '\nAlles in Ordnung.'); process.exit(schlecht ? 1 : 0);
