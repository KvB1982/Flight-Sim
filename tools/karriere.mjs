// Prüft die Karriere (js/karriere.js):  node tools/karriere.mjs  [laut]
// Angebote an jedem Platz, Abrechnung, Lizenzen, und ein ausgedachter Pilot, der Job für Job durch die ganze Karriere fliegt.
import { lade, merke, neuesBrett, baueJob, rechneAb, anmelden, andereAngebote, brichAb, bestanden, kannAnmelden, hat, lackiere, baueAus, inDerLuft, aufraeumen, JOBS, LIZENZEN, PREIS } from '../js/karriere.js';
import { AUSBAUTEN } from '../js/hangar.js';
import { KUNDEN, HERZEN, GESCHENK, herzen } from '../js/kunden.js';
import { PLAETZE, platzVon } from '../js/region.js';
import { rechne, punktVon } from '../js/navigation.js';
import { WETTER } from '../js/atmosphaere.js';
import { ZEITEN } from '../js/wetter.js';
import { BITTEN } from '../js/auftraege.js';
import { herausforderungVon } from '../js/herausforderungen.js';

const laut = process.argv.includes('laut'); let schlecht = 0;
const ok = (name, gut, mehr = '') => { if (!gut) schlecht++; console.log(`${gut ? '  ok ' : 'FALSCH'}  ${name}${mehr ? '   ' + mehr : ''}`); };
const neu = () => { const d = {}; return { getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = String(v); } }; };
const alle = () => Object.fromEntries(LIZENZEN.map(L => [L.id, 'da']));

// ---- 1. Angebote: überall welche, alle fliegbar
{
  let wenig = [], falsch = [], n = 0, min = [], lohn = [];
  for (const P of PLAETZE) for (const liz of [{}, alle()]) for (let s = 1; s <= 6; s++) {
    const K = { ...lade(neu()), ort: P.id, lizenzen: liz, ruf: liz.nacht ? 60 : 10, saat: s * 97 }; neuesBrett(K);
    if (K.brett.length < 3) wenig.push(`${P.name} ${K.brett.length}`);
    for (const j of K.brett) { n++; min.push(j.min); lohn.push(j.lohn / j.min); const R = rechne({ punkte: j.punkte.map(punktVon), hoehe: j.hoehe, sprit: 200 }, WETTER[j.wetter]);
      if (!R.ok || R.noetig > 200 || j.hoehe < R.mindest || j.punkte[0] !== P.id || /[{}]|undefined|NaN/.test(j.name + j.text + j.lohn) || !BITTEN[j.bitte] || !hat(K, JOBS[j.typ].brauch) || !WETTER[j.wetter]) falsch.push(`${P.name}: ${j.name}`); }
  }
  ok('An jedem Platz hängen mindestens drei Angebote', !wenig.length, [...new Set(wenig)].join(', ')); ok(`${n} Angebote vollständig und mit vollem Tank fliegbar`, !falsch.length, [...new Set(falsch)].slice(0, 5).join(' | '));
  min.sort((a, b) => a - b); ok('Länge: meist 10 bis 45 Minuten', min[Math.floor(min.length * 0.1)] >= 9 && min[Math.floor(min.length * 0.9)] <= 50, `${min[0]} bis ${min.at(-1)} min, Mitte ${min[min.length >> 1]}`);
}
// ---- 2. Abrechnung
{
  const K = neuesBrett(lade(neu())), j = K.brett[0], Z = j.punkte.at(-1), gut = { amZiel: true, liter: 15, landung: 4, sterne: 5, motive: true };
  const vor = K.geld, A = rechneAb(K, j, gut, true, Z); ok('Guter Flug: Lohn, Bonus, Sprit, Landegebühr, mehr Ruf, neuer Ort', A.geschafft && A.zeilen.length === 4 && K.geld === vor + A.zeilen.reduce((s, z) => s + z.betrag, 0) && K.geld > vor && A.ruf > 0 && K.ort === Z && K.brett.every(b => b.punkte[0] === Z), A.zeilen.map(z => `${z.text} ${z.betrag}`).join(', '));
  const K2 = neuesBrett(lade(neu())), B = rechneAb(K2, K2.brett[0], { amZiel: false, bruch: 'Bugrad', liter: 10, landung: 0, sterne: 0 }, false, null); ok('Bruch: kein Lohn, weniger Ruf, aber nie Schulden', !B.geschafft && K2.geld === 0 && B.ruf < 0 && K2.ort === 'lerchenfeld', B.warum);
  const K3 = neuesBrett(lade(neu())), f = K3.brett.find(x => x.typ === 'foto'); ok('Fotoflug ohne Motiv: kein Lohn', !!f && !rechneAb(K3, f, { ...gut, motive: false }, true, f.punkte.at(-1)).geschafft);
  const K4 = neuesBrett(lade(neu())); ok('Gesprungen: kein Lohn, Ruf bleibt', (x => !x.geschafft && x.ruf === 0)(rechneAb(K4, K4.brett[0], { ...gut, gesprungen: 1 }, true, null)));
  const s = neu(); merke(s, K); ok('Gemerkt und wieder geladen', JSON.stringify(lade(s)) === JSON.stringify(K));
}
// ---- 3. Lizenzen: der Reihe nach, Prüfungen gibt es wirklich
{
  const K = lade(neu()); K.geld = 5000; ok('Ohne Bedingungen keine Anmeldung', LIZENZEN.every(L => !kannAnmelden(K, L)) && !anmelden(K, 'nacht'));
  ok('Jede Prüfung ist fliegbar', LIZENZEN.every(L => L.pruefung.aufgabe ? !!herausforderungVon(L.pruefung.aufgabe) : rechne({ punkte: L.pruefung.punkte.map(punktVon), hoehe: L.pruefung.hoehe, sprit: 90 }).ok && BITTEN[L.pruefung.bitte] && ZEITEN[L.pruefung.zeit || 'tag']));
  K.jobs = 3; anmelden(K, 'gaeste'); const g = K.geld; ok('Gebühr nur einmal', g === 4850 && !anmelden(K, 'gaeste') && K.geld === g);
  const p = { ...LIZENZEN[0].pruefung, lizenz: 'gaeste' }; ok('Prüfung mit 2 Sternen nicht bestanden, mit 4 bestanden', !rechneAb(K, p, { amZiel: true, liter: 9, landung: 3, sterne: 2 }, true, 'koenigsdorf').lizenz && rechneAb(K, p, { amZiel: true, liter: 9, landung: 3, sterne: 4 }, true, 'koenigsdorf').lizenz === 'gaeste' && hat(K, 'gaeste'));
}
// ---- 4. Eine ganze Karriere: ein mittelguter Pilot (Landung 2 bis 5 Sterne, Bitte klappt zu 60 %, jeder zwanzigste Flug geht schief)
for (const [name, guete, bitte, pech] of [['mittelgut', 3.3, 0.6, 0.05], ['Anfänger', 2.6, 0.35, 0.15]]) {
  let s = 11; const w = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  const K = neuesBrett(lade(neu())); let min = 0, fluege = 0; const da = {}; let leer = 0;
  while (fluege < 200 && LIZENZEN.some(L => !hat(K, L.id))) {
    const L = LIZENZEN.find(x => !hat(K, x.id)); if (kannAnmelden(K, L)) anmelden(K, L.id);
    if (K.lizenzen[L.id] === 'angemeldet') { fluege++; min += 20; if (w() < 0.6) { if (L.pruefung.aufgabe) bestanden(K, L.id); else rechneAb(K, { ...L.pruefung, lizenz: L.id }, { amZiel: true, liter: 12, landung: 4, sterne: 4, ...(L.pruefung.kommando ? { kommando: { p: 8, voll: 10, ok: true, alle: true } } : {}) }, true, L.pruefung.punkte.at(-1)); if (hat(K, L.id)) da[L.id] = [fluege, Math.round(min / 60)]; } continue; }
    const j = K.brett.reduce((a, b) => b.lohn / b.min > a.lohn / a.min ? b : a), schief = w() < pech, landung = Math.max(1, Math.min(5, Math.round(guete + (w() - 0.5) * 3)));
    fluege++; min += j.min; const A = rechneAb(K, j, schief ? { amZiel: false, bruch: 'x', liter: 10, landung: 0, sterne: 0 } : { amZiel: true, motive: true, liter: j.min * 0.55, landung, sterne: landung }, !schief && w() < bitte, schief ? null : j.punkte.at(-1));
    if (K.geld === 0) leer++; if (laut) console.log(`     Flug ${fluege}  ${j.name}  ${A.zeilen.map(z => z.betrag).join(' ')}  Geld ${K.geld}  Ruf ${K.ruf}`);
  }
  ok(`Karriere „${name}“: alle Lizenzen in 4 bis 30 Spielstunden`, LIZENZEN.every(L => hat(K, L.id)) && min > 240 && min < 1800, `${fluege} Flüge, ${(min / 60).toFixed(1)} Stunden, ${JSON.stringify(da)}, Ruf ${K.ruf}, ${leer}-mal pleite`);
}
{ const K = neuesBrett(lade(neu())), g = K.geld; ok('Andere Angebote: einmal je Flug umsonst, dann 15 €, ohne Geld gar nicht', andereAngebote(K) && K.geld === g && andereAngebote(K) && K.geld === g - 15 && (K.geld = 5, !andereAngebote(K)));
  const K2 = neuesBrett(lade(neu())), r = K2.ruf; brichAb(K2, K2.brett[0], 10); ok('In der Luft abgebrochen: Sprit und ein Punkt Ruf', K2.geld === 120 - 22 && K2.ruf === r - 1 && /abgebrochen/.test(K2.nachricht)); }
// ---- Kapitän: Prüfung zählt Entscheidungen, danach mehr Lohn, Bonus für gute Entscheidungen
{ const P = LIZENZEN.find(L => L.id === 'kapitaen').pruefung, da = { amZiel: true, liter: 9, landung: 3, sterne: 1 }, K = () => ({ ...lade(neu()), ort: 'muenchen', ruf: 90, lizenzen: { ...alle(), kapitaen: 'angemeldet' } }), geht = r => !!rechneAb(K(), { ...P, lizenz: 'kapitaen' }, r, false, 'stuttgart').lizenz;
  ok('Kapitäns-Prüfung: Entscheidungen und heile Landung zählen, nicht die Bitte', geht({ ...da, kommando: { p: 8, voll: 10, ok: true, alle: true } }) && !geht({ ...da, kommando: { p: 4, voll: 10, ok: false, alle: true } }) && !geht({ ...da, kommando: { p: 4, voll: 4, ok: true, alle: false } }) && !geht({ ...da, bruch: 'x', amZiel: false, kommando: { p: 10, voll: 10, ok: true, alle: true } }) && !geht({ ...da, landung: 1, kommando: { p: 10, voll: 10, ok: true, alle: true } }));
  const a = neuesBrett({ ...K(), saat: 9, lizenzen: { ...alle(), kapitaen: undefined } }).brett.find(j => j.typ === 'jet'), C = neuesBrett({ ...K(), saat: 9, lizenzen: alle() }), b = C.brett.find(j => j.typ === 'jet'); ok('Als Kapitän etwa die Hälfte mehr Lohn', a && b && Math.abs(b.lohn / a.lohn - 1.5) < 0.05, a && b ? `${a.lohn} → ${b.lohn} €` : '');
  const A = rechneAb(C, b, { ...da, landung: 4, kommando: { p: 2, voll: 2, ok: true, alle: true } }, true, b.punkte.at(-1)); ok('Gut entschieden gibt Bonus und zählt als Flug als Kapitän', A.zeilen.some(z => /entschieden/.test(z.text)) && C.je.kapitaen === 1); }
// ---- Stammkunden
{ const unvoll = KUNDEN.filter(k => k.saetze.length !== HERZEN || !Object.keys(k.jobs).length || Object.entries(k.jobs).some(([t, j]) => !JOBS[t] || !/\{(ziel|motiv)\}/.test(j[0]) || (JOBS[t].sonder === 'banner') !== !!j[1])); ok(`${KUNDEN.length} Stammkunden vollständig`, !unvoll.length, unvoll.map(k => k.name).join());
  const K = { ...lade(neu()), lizenzen: Object.fromEntries(LIZENZEN.map(L => [L.id, 'da'])), ruf: 70, geld: 5000 }, gut = { amZiel: true, motive: true, liter: 5, landung: 4, sterne: 4 }; let n = 0, mit = 0, alle = 0, doppelt = 0, geschenke = 0;
  while (KUNDEN.some(k => herzen(K, k.id) < HERZEN) && n < 600) { if (!K.brett.length) neuesBrett(K); const von = K.brett.filter(j => j.kunde); alle += K.brett.length; mit += von.length; doppelt += von.length - new Set(von.map(j => j.kunde)).size; const j = von.find(x => herzen(K, x.kunde) < HERZEN) || K.brett[0], A = rechneAb(K, j, gut, true, j.punkte.at(-1)); if (A.herz && A.herz.geschenk) geschenke++; n++; }
  ok('Alle Kunden kommen vor, jeder schenkt genau einmal', geschenke === KUNDEN.length && !doppelt, `nach ${n} Jobs alle Herzen, ${Math.round(mit / alle * 100)} % der Angebote von Stammkunden`);
  const eins = { ...lade(neu()) }, j = { ...K.brett[0], typ: 'bote', kunde: 'resi' }, ohne = rechneAb(eins, j, gut, false, 'augsburg'); ok('Ohne erfüllte Bitte kein Herz', !ohne.herz && !herzen(eins, 'resi')); const A = rechneAb(eins, j, gut, true, 'augsburg'); ok('Mit Bitte ein Herz und ein Satz', A.herz && A.herz.herzen === 1 && !A.herz.geschenk && A.herz.satz === KUNDEN[0].saetze[0] && !herzen(lade(neu()), 'resi')); }
// ---- Neu geladen mitten im Job
{ const s = neu(), K = neuesBrett(lade(s)), r = K.ruf, g = K.geld; merke(s, inDerLuft(K, K.brett[0], 10)); const da = aufraeumen(s), L = lade(s); ok('Seite mitten im Job neu geladen: Sprit und ein Punkt Ruf, genau einmal', da && L.geld === g - 22 && L.ruf === r - 1 && /mitten im Flug/.test(L.nachricht) && !aufraeumen(s));
  const t = neu(), M = neuesBrett(lade(t)); inDerLuft(M, M.brett[0], 10); rechneAb(M, M.brett[0], { amZiel: true, motive: true, liter: 5, landung: 4, sterne: 4 }, true, 'augsburg'); merke(t, M); ok('Nach der Abrechnung ist nichts mehr offen', !aufraeumen(t)); }
// ---- Hangar: Lackierungen und Ausbauten
{ const alt = neu(); alt.setItem('flugsim.karriere.v1', JSON.stringify({ v: 1, geld: 1000, ruf: 30, ort: 'lerchenfeld', lizenzen: { gaeste: 'da' }, jobs: 4, je: {}, saat: 7, brett: [], buch: [] })); const K = lade(alt);
  ok('Lackierung kaufen, wechseln, zu teure gibt es nicht', lackiere(K, 'sonne') && K.geld === 910 && lackiere(K, 'werk') && lackiere(K, 'sonne') && K.geld === 910 && K.lack === 'sonne' && !lackiere({ ...K, geld: 5, lacke: {} }, 'kapitaen'));
  merke(alt, K); ok('Lackierung bleibt gemerkt, ein neuer Stand weiß nichts davon', lade(alt).lack === 'sonne' && lade(neu()).lack === 'werk' && !lade(neu()).lacke.sonne);
  const vorher = neuesBrett({ ...K, saat: 7 }).brett; K.geld = 3000; for (const A of AUSBAUTEN) baueAus(K, A.id); ok('Ausbauten kosten, was dransteht, und nur einmal', K.geld === 3000 - AUSBAUTEN.reduce((s, A) => s + A.preis, 0) && !baueAus(K, 'sitze'));
  const nachher = neuesBrett({ ...K, saat: 7 }).brett; ok('Anzeige: fünf Angebote; bequeme Sitze: mehr Lohn mit Gästen, sonst gleich viel', vorher.length === 4 && nachher.length === 5 && vorher.every((j, i) => j.name === nachher[i].name && (JOBS[j.typ].gast ? nachher[i].lohn > j.lohn : nachher[i].lohn === j.lohn)) && vorher.some(j => JOBS[j.typ].gast));
  const A = rechneAb(K, nachher[0], { amZiel: false, bruch: 'Bugrad', liter: 0, landung: 1, sterne: 0 }, false, 'augsburg'); ok('Versicherung und Dauerkarte', A.zeilen.some(z => z.betrag === -PREIS.bruchVersichert) && A.zeilen.some(z => z.betrag === -Math.ceil(PREIS.gebuehr(platzVon('augsburg')) / 2))); }
console.log(schlecht ? `\n${schlecht} Fehler.` : '\nAlles in Ordnung.'); process.exit(schlecht ? 1 : 0);
