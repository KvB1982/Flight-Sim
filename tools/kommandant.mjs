// Prüft die Entscheidungen als Kapitän (js/kommandant.js):  node tools/kommandant.mjs  [laut] [nur=<lage>]
// Erst jede Lage in jeder Fassung (Karte vollständig, genau eine beste Antwort, dieselbe Antwort ist nicht immer richtig), dann ganze Flüge mit dem Jet:
// Jede Wahl wird einmal durchgeflogen, bis er steht. Zum Schluss die Kapitäns-Prüfung mit lauter richtigen Antworten.
import { LAGEN, Kommandant, lageVon } from '../js/kommandant.js';
import { Kollege, OFFIZIERE } from '../js/kollege.js';
import { lizenzVon } from '../js/karriere.js';
import { KN } from '../js/flugzeuge.js';
import { fliege } from './jet.mjs';

const laut = process.argv.includes('laut'), nur = (process.argv.find(a => a.startsWith('nur=')) || '').slice(4); let schlecht = 0;
const ok = (name, gut, mehr = '') => { if (!gut) schlecht++; console.log(`${gut ? '  ok ' : 'FALSCH'}  ${name}${mehr ? '   ' + mehr : ''}`); };
const zufall = saat => () => { saat = (saat * 1664525 + 1013904223) % 4294967296; return saat / 4294967296; };

// Ein Flug: Die Lagen aus der Liste kommen dran, waehle(L, k, punkte[]) sagt, welcher Knopf gedrückt wird. Punkte je Knopf misst ein Probelauf ohne Folgen.
function probe(L, k, f) {
  const nichts = { R: { leiteUm() {}, zugabe: 0, ziel: { mx: 0, mz: 0 }, rechnung: { reise: { verbrauch: 1 } } }, kollege: {}, sag() {} };
  return L.karte(k).knoepfe.map(([id]) => L.los({ ...k }, id, nichts, { p: [...f.p], kurs: f.kurs, sprit: 5000, triebwerk: [1, 1], segel: [false, false] }));
}
function flug(von, nach, w, liste, waehle, saat, opt = {}) {
  let C = null; const log = [];
  const x = fliege(von, nach, w, { hilfe: 'leicht', sprit: 9000, ...opt, chef: (R, f, ap, dt) => {
    C ??= new Kommandant(R, { liste, zufall: zufall(saat), kollege: new Kollege({ wer: 'tan', hallo: false }) });
    // Am Boden steht der Jet in diesem Werkzeug nie still: Lagen vor dem Start gleich am Anfang fragen
    while (C.offen[0] && C.offen[0].wo === 'boden' && f.amBoden && C.t < 1) { C.E = C.offen[0]; C.k = C.E.wann(R, f, C.w, C); C.zustand = 'karte'; frage(); }
    C.schritt(f, dt); if (C.zustand === 'karte') frage();
    function frage() { const E = probe(C.E, C.k, f), i = waehle(C.E, C.k, E); log.push(`${C.E.id}: ${C.E.karte(C.k).knoepfe[i][1]} (${E[i].p})`); C.waehle(i, f); if (laut) console.log('        ', C.E.karte(C.k).text, '→', log.at(-1)); }
    for (const m of C.meldungen.splice(0)) if (laut) console.log('           ', m.text);
  } });
  return { ...x, C, log };
}
const heil = x => !x.f.bruch && x.f.amBoden && Math.abs(x.L.quer) < 20 && x.L.laengs > 0 && x.L.laengs < x.Z.lang, wie = x => `${x.Z.name}, ${x.f.bruch || Math.round(x.L.laengs) + ' m weit, ' + x.L.quer.toFixed(0) + ' m daneben, ' + Math.round(x.f.ias / KN) + ' kn'}, ${(x.M.t / 60).toFixed(0)} min, ${x.flug.note ? x.flug.note.sterne : 0} Sterne${x.ap.aktiv || x.f.amBoden ? '' : ', Autopilot aus: ' + (x.ap.meldungen.at(-1) || {}).text}`;

if (!nur) {
  ok('Jeder Erste Offizier hat alle Sätze', OFFIZIERE.every(K => K.hallo && K.plausch.length >= 3 && K.zeugnis.length === 3 && K.mahnt('Zu tief!').length > 5 && K.bild));
  const P = (id, name, lang, mx, mz) => ({ id, name, lang, mx, mz, gross: true });
  let wechselt = 0;
  for (const L of LAGEN) {
    const beste = new Set(), falsch = []; let n = 0;
    for (let s = 1; s <= 60; s++) for (const lang of [2356, 3345]) {
      const f = { p: [s % 2 ? 100000 : 40000, 3800, s % 2 ? 0 : 60000], v: [0, 0, 200], kurs: 0, T: { bahnMin: 2200 }, steig: 0 }, R = { start: P('nuernberg', 'Nürnberg', 2700, 11000, 169000), ziel: { ...P('x', 'Zielstadt', lang, -60000, 60000) }, plan: {} };
      if (L.id === 'druck') R.start = P('stuttgart', 'Stuttgart', 3345, 149000, 80000);
      const k = L.wann(R, f, zufall(s * 97), { kollege: { K: { name: 'Offizierin Tan' } } }); if (!k) continue; n++;
      const Q = L.karte(k), E = probe(L, k, f), g = E.map(e => e.p); if (/undefined|NaN/.test(Q.titel + Q.text + JSON.stringify(E)) || g.filter(p => p === 2).length !== 1 || Q.knoepfe.length < 2 || Q.text.length > 370 || Q.knoepfe.some(b => b[1].length > 58)) falsch.push(Q.text + JSON.stringify(g)); beste.add(g.indexOf(2));
    }
    if (beste.size > 1) wechselt++; ok(`${L.name}: Karte vollständig, genau eine beste Antwort`, n > 20 && !falsch.length, falsch[0] || (beste.size > 1 ? 'die beste Antwort wechselt' : 'immer dieselbe beste Antwort'));
  }
  ok('Mindestens sechs Lagen haben mal die eine, mal die andere beste Antwort', wechselt >= 6, `${wechselt} von ${LAGEN.length}`);
}
for (const L of LAGEN.filter(l => !nur || l.id === nur)) {
  const anzahl = L.id === 'triebwerk' ? 3 : 2; for (let i = 0; i < anzahl; i++) { const x = flug('friedrichshafen', 'nuernberg', 'leicht', [L.id], () => i, 5 + i * 13); ok(`Flug mit „${L.name}“, Knopf ${i + 1}: gelandet`, heil(x) && x.log.length === 1, `${x.log.join()} → ${wie(x)}`); }
}
{ const Q = lizenzVon('kapitaen'); if (Q && (!nur || nur === 'pruefung')) for (const saat of [3, 21]) {
  const J = Q.pruefung, x = flug(J.punkte[0], J.punkte.slice(1), J.wetter, J.kommando, (A, k, E) => E.findIndex(e => e.p === 2), saat, { hoehe: J.hoehe }), u = x.C.urteil;
  ok('Kapitäns-Prüfung: alle Lagen kommen, mit richtigen Antworten bestanden', heil(x) && u.alle && u.ok && u.p === u.voll, `${x.log.join(' | ')} → ${wie(x)}`);
  const y = new Kommandant(x.R, { liste: J.kommando }); ok('Ohne Antworten nicht bestanden', !y.urteil.ok); } }
console.log(schlecht ? `\n${schlecht} Fehler.` : '\nAlles in Ordnung.'); process.exit(schlecht ? 1 : 0);
