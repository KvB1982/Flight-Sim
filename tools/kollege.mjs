// Prüft den Kollegen im Cockpit (js/kollege.js):  node tools/kollege.mjs  [laut]
// Ein künstlicher Pilot fliegt zwei Linienflüge und rührt Klappen und Räder nicht an: Die macht nur der Kollege, wenn man den Knopf drückt.
import { Kollege, KAPITAENE } from '../js/kollege.js';
import { FLUGZEUGE, KN } from '../js/flugzeuge.js';
import { fliege, planAus } from './ueberland.mjs';

const laut = process.argv.includes('laut'); let schlecht = 0;
const ok = (name, gut, mehr = '') => { if (!gut) schlecht++; console.log(`${gut ? '  ok ' : 'FALSCH'}  ${name}${mehr ? '   ' + mehr : ''}`); };
ok('Jeder Kapitän hat alle Sätze', KAPITAENE.every(K => K.hallo && K.plausch.length >= 3 && K.zeugnis.length === 3 && K.mahnt('Zu tief!').length > 5 && K.bild));

for (const [i, punkte, hoehe] of [[0, ['muenchen', 'o:Augsburg', 'stuttgart'], 9500], [1, ['nuernberg', 'muenchen'], 8000]]) {
  const C = new Kollege({ wer: KAPITAENE[i].id, w: () => 0.3 }), log = [], griffe = []; let warte = 0, hart = 0;
  const x = fliege({ ...planAus(punkte, hoehe, 1900), flugzeug: 'reiher' }, 'ruhig', { kollege: true, nach: (f, R, dt, t) => {
    const Z = R.ziel; C.schritt(f, dt, { weit: Math.hypot(f.p[0] - Z.mx, f.p[2] - Z.mz), letztes: R.navi.letztes, hoch: f.p[1] - Z.hoehe }); for (const m of C.meldungen.splice(0)) log.push(`${Math.round(t)} s ${Math.round(f.ias / KN)} kn  ${m.text}`);
    if (f.klappenStufe && f.ias / KN > f.T.v.klappenMax + 3 || f.fahrwerk > 0.3 && f.ias / KN > f.T.v.fahrwerkMax + 3) hart += dt;
    warte = C.knopf(f) ? warte + dt : 0; if (warte > 1.5) { warte = 0; griffe.push(C.druecke(f)); } } });
  if (laut) console.log(log.map(l => '        ' + l).join('\n'));
  ok(`${x.R.start.name} – ${x.R.ziel.name}: gelandet, nur mit Ansagen`, x.e.amZiel && !x.f.bruch && x.e.landung >= 3, `${x.e.sterne} Sterne, Landung ${x.e.landung}, Griffe: ${griffe.join(' ')}`);
  ok('  Reihenfolge: Räder rein, Klappen rein, im Anflug Klappen, Räder, Klappen, Klappen', /^raederEin klappenEin (klappenAus raederAus|raederAus klappenAus) klappenAus klappenAus$/.test(griffe.join(' ')));
  ok('  Nie zu schnell für Klappen oder Räder', hart < 0.5, `${hart.toFixed(1)} s`);
  ok('  Er sagt die Tempi, „positiv steigend“ und „klar zur Landung“ an', /V eins/.test(log) && /Rotieren/.test(log) && /Positiv steigend/.test(log) && /Klar zur Landung/.test(log));
  const Z = C.zeugnis(x.e.landung); ok('  Redet nicht zu viel, sein Zeugnis passt', log.length > 9 && log.length < 26 && Z.sterne >= 2, `${log.length} Sätze, Fehler: ${[...C.fehler.keys()].join(', ') || 'keine'}, ${Z.text}`);
}
{ // Fehler, die er merken muss
  const T = FLUGZEUGE.reiher, f = o => ({ T, ias: 130 * KN, hoeheGrund: 200, steig: -3, roll: 0, klappenStufe: 0, fahrwerkRaus: false, fahrwerk: 0, amBoden: false, ...o }), L = { weit: 4000, letztes: true, hoch: 200 };
  const merkt = (o, wort, l = L) => { const C = new Kollege({ wer: 'brandt', hallo: false }); C.oben = true; for (let t = 0; t < 5; t += 0.1) C.schritt(f(o), 0.1, l); return C.meldungen.some(m => m.text.includes(wort)) && C.fehler.size > 0; };
  ok('Merkt: Räder vergessen', merkt({}, 'Räder sind noch drin')); ok('Merkt: zu schräg', merkt({ roll: 0.7 }, 'Schräglage')); ok('Merkt: zu langsam', merkt({ ias: 90 * KN }, 'langsam')); ok('Merkt: zu schnell im Anflug', merkt({ ias: 150 * KN, fahrwerkRaus: true, fahrwerk: 1 }, 'Gas weg'));
  ok('Merkt: sinkt zu schnell', merkt({ steig: -8 }, 'Sinkrate')); ok('Merkt: zu schnell für die Klappen', merkt({ ias: 175 * KN, klappenStufe: 1 }, 'für die Klappen', { weit: 60000, letztes: false, hoch: 2000 }));
  const C = new Kollege({ hallo: false, w: () => 0 }); for (const x of ['a', 'b', 'c']) C.fehler.set(x, 1); ok('Drei Fehler oder harte Landung: ein Stern', C.zeugnis(5).sterne === 1 && new Kollege({ hallo: false }).zeugnis(2).sterne === 1 && new Kollege({ hallo: false }).zeugnis(4).sterne === 3);
}
console.log(schlecht ? `\n${schlecht} Fehler.` : '\nAlles in Ordnung.'); process.exit(schlecht ? 1 : 0);
