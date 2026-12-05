// ============================================================
//  Der andere Verkehr (js/verkehr.js) – Prüfwerkzeug
//
//  node tools/verkehr.mjs          lässt die Welt drei Stunden ohne dich laufen und prüft: an jedem Platz wird gestartet und gelandet,
//                                  niemand fliegt im Boden, aufgesetzt wird auf der Bahn, auf einer Bahn ist immer nur einer,
//                                  mit festem Zufall kommt immer dasselbe heraus, der Verkehr wartet, wenn DU auf der Bahn stehst,
//                                  ein Zusammenstoß wird bemerkt, Verkehr in der Nähe wird gemeldet
//  node tools/verkehr.mjs laut     zeigt dazu jeden Platz und was die Flugzeuge gerade tun
// ============================================================
import { Verkehr, LEISTUNG } from '../js/verkehr.js';
import { PLAETZE, bodenHoehe, platzVon } from '../js/region.js';

const laut = process.argv.includes('laut');
let fehler = 0, zahl = 0;
const pruefe = (ok, text) => { zahl++; if (!ok) { fehler++; console.log('  ✗ ' + text); } else if (laut) console.log('  ✓ ' + text); };

// 1. Drei Stunden bei leichtem Westwind, ohne dich
const wetter = { aus: 270, kn: 6 };
const V = new Verkehr(wetter, { saat: 11 });
let imBoden = 0, bodenFalsch = 0, eng = 0, engLuft = 0, schnell = 0, tiefste = 1e9;
for (let t = 0; t < 3 * 3600; t += 0.5) {
  V.schritt(0.5, null);
  if (t % 2) continue;
  const da = V.sichtbare();
  for (const a of da) {
    const T = LEISTUNG[a.typ];
    if (a.boden) { if (Math.abs(a.y - platzVon(a.platz).hoehe) > 0.5) bodenFalsch++; if (a.plan[0] && a.plan[0].art === 'roll' && a.v > T.roll * 1.6) schnell++; }
    else { const h = a.y - bodenHoehe(a.x, a.z); tiefste = Math.min(tiefste, h); if (h < -3) imBoden++; }
  }
  for (let i = 0; i < da.length; i++) for (let j = i + 1; j < da.length; j++) {
    const a = da[i], b = da[j], d = Math.hypot(a.x - b.x, a.z - b.z);
    const parkt = x => x.plan[0] && x.plan[0].art === 'park';
    if (a.boden && b.boden && !(parkt(a) && parkt(b)) && d < (LEISTUNG[a.typ].spann + LEISTUNG[b.typ].spann) * 0.3) eng++;
    if (!a.boden && !b.boden && !(a.art === 'segler' && b.art === 'segler') && d < 60 && Math.abs(a.y - b.y) < 20) engLuft++;
  }
}
console.log(`Drei Stunden: ${V.alle.length} Flugzeuge, ${V.zahl.starts} Starts, ${V.zahl.landungen} Landungen, ${V.zahl.durchstarten}-mal durchgestartet, ${V.zahl.geist}-mal am Boden durcheinander hindurch.`);
if (laut) for (const P of PLAETZE) console.log(`  ${P.name.padEnd(18)} Starts ${V.proPlatz[P.id].starts}, Landungen ${V.proPlatz[P.id].landungen}`);
if (laut) { const tut = {}; for (const a of V.alle) { const k = a.da ? (a.plan[0] ? a.plan[0].art : 'nichts') : 'draußen'; tut[k] = (tut[k] || 0) + 1; } console.log('  gerade:', JSON.stringify(tut)); }
for (const P of PLAETZE) pruefe(V.proPlatz[P.id].starts >= 2 && V.proPlatz[P.id].landungen >= 2, `${P.name}: es wird gestartet und gelandet (${V.proPlatz[P.id].starts} / ${V.proPlatz[P.id].landungen})`);
pruefe(imBoden === 0, `niemand fliegt im Boden (${imBoden}-mal, tiefster Flug ${tiefste.toFixed(0)} m über Grund)`);
pruefe(bodenFalsch === 0, `wer am Boden ist, steht auf der Höhe des Platzes (${bodenFalsch})`);
pruefe(V.zahl.doppelt === 0, `auf einer Bahn ist immer nur einer (${V.zahl.doppelt})`);
pruefe(V.mess.kurz === 0 && V.mess.weit === 0, `aufgesetzt wird hinter der Schwelle und in der ersten Hälfte der Bahn (zu kurz ${V.mess.kurz}, zu weit ${V.mess.weit})`);
pruefe(V.mess.quer < 0.35, `aufgesetzt wird nah an der Mittellinie (größter Abstand ${(V.mess.quer * 100).toFixed(0)} % der Bahnbreite)`);
pruefe(V.mess.andock < 25, `am Standplatz kommt jeder fast genau an (größter Sprung ${V.mess.andock.toFixed(1)} m)`);
pruefe(eng < 40, `am Boden stehen rollende Flugzeuge nicht ineinander (${eng} Messungen)`);
pruefe(engLuft === 0, `in der Luft fliegt der Verkehr nicht ineinander (${engLuft} Messungen)`);
pruefe(schnell === 0, `gerollt wird langsam (${schnell})`);
pruefe(V.zahl.geist <= 12, `am Boden blockiert sich selten jemand (${V.zahl.geist})`);
pruefe(V.zahl.durchstarten < V.zahl.landungen * 0.3, `durchgestartet wird selten (${V.zahl.durchstarten} bei ${V.zahl.landungen} Landungen)`);

// 2. Fester Zufall: zweimal dasselbe
const lauf = () => { const W = new Verkehr(wetter, { saat: 5 }); W.vorlauf(1800); return JSON.stringify(W.alle.map(a => [a.x.toFixed(2), a.y.toFixed(2), a.z.toFixed(2), a.plan.length])); };
pruefe(lauf() === lauf(), 'mit demselben Zufall kommt dasselbe heraus');

// 3. Anderer Wind: andere Bahnrichtung, läuft genauso
{ const W = new Verkehr({ aus: 90, kn: 12 }, { saat: 3 }); W.vorlauf(5400);
  pruefe(W.zahl.starts > 20 && W.zahl.landungen > 20 && W.zahl.doppelt === 0 && W.mess.kurz === 0, `bei Ostwind: ${W.zahl.starts} Starts, ${W.zahl.landungen} Landungen`); }

// 4. Du stehst auf der Bahn: niemand startet, niemand landet dort
for (const id of ['lerchenfeld', 'muenchen']) {
  const W = new Verkehr(wetter, { saat: 21 }); W.vorlauf(1500);
  const P = platzVon(id), R = W.piste(P, 0), [x, z] = R.welt(200, 0), sp = { x, y: P.hoehe + 1, z, vx: 0, vz: 0, v: 0, kurs: R.kurs, boden: true };
  W.raeume(sp);
  const vorher = { ...W.proPlatz[id] }, andere = P.gross ? 1 : 0; let stoss = false, aufBahn = 0;
  for (let t = 0; t < 1500; t += 0.5) { W.schritt(0.5, sp); if (W.stoss) stoss = true;
    for (const a of W.sichtbare()) if (a.plan[0] && (a.plan[0].art === 'start' || a.plan[0].art === 'ausrollen') && a.plan[0].R.key === R.key) aufBahn++; }
  const mehr = W.proPlatz[id].starts - vorher.starts + W.proPlatz[id].landungen - vorher.landungen;
  pruefe(aufBahn === 0 && !stoss && (andere || mehr === 0), `${P.name}: Solange du auf der Bahn stehst, benutzt sie niemand (${aufBahn}, ${mehr} Bewegungen${andere ? ' auf der anderen Bahn' : ''})`);
  // … und wenn du weg bist, geht es weiter
  for (let t = 0; t < 2400; t += 0.5) W.schritt(0.5, { ...sp, x: x + 5000, y: P.hoehe + 800, boden: false });
  pruefe(W.proPlatz[id].starts + W.proPlatz[id].landungen > vorher.starts + vorher.landungen + mehr, `${P.name}: Bist du weg, geht der Betrieb weiter`);
}

// 5. Verkehr in der Nähe wird gemeldet, ein Zusammenstoß bemerkt
{ const W = new Verkehr(wetter, { saat: 8 }); W.vorlauf(1200);
  const a = W.sichtbare().find(b => !b.boden);
  W.schritt(0.02, { x: a.x + 1500, y: a.y - 100, z: a.z + 900, vx: 0, vz: 50, v: 50, kurs: 0, boden: false });
  for (let i = 0; i < 500 && !W.meldungen.length; i++) W.schritt(0.05, { x: a.x + 1500, y: a.y - 100, z: a.z + 900, vx: 0, vz: 50, v: 50, kurs: 0, boden: false });
  const m = W.meldungen.find(m => m.text.startsWith('Verkehr:'));
  pruefe(!!m && !W.stoss, 'Verkehr in der Nähe wird gemeldet: ' + (m ? m.text : 'nichts'));
  W.schritt(0.02, { x: a.x, y: a.y + 1, z: a.z, vx: 0, vz: 50, v: 50, kurs: 0, boden: false });
  pruefe(W.stoss === a, 'ein Zusammenstoß wird bemerkt'); }

console.log(fehler ? `${fehler} von ${zahl} Prüfungen nicht bestanden.` : `Alle ${zahl} Prüfungen bestanden.`);
process.exit(fehler ? 1 : 0);
