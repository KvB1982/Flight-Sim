// Prüft das Einwinken (js/einwinken.js):  node tools/einwinken.mjs  [laut]
// Ein künstlicher Fahrer sieht nur die Zeichen des Einwinkers (0,4 s zu spät) und rollt damit auf den Standplatz, an jedem großen Flughafen.
import { Einwinken, ZEICHEN, SCHNELL } from '../js/einwinken.js';
import { neuesFlugzeug, setze, schritt, TAKT, KN } from '../js/physik.js';
import { mitHilfe } from '../js/hilfen.js';
import { PLAETZE, bodenHoehe } from '../js/region.js';

const laut = process.argv.includes('laut'); let schlecht = 0;
const ok = (name, gut, mehr = '') => { if (!gut) schlecht++; console.log(`${gut ? '  ok ' : 'FALSCH'}  ${name}${mehr ? '   ' + mehr : ''}`); };
const wuerfel = s => () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }, welt = { wind: () => [0, 0, 0], boden: bodenHoehe };
// fahrer(zeichen, f) → { quer, gas, bremse }
export function rolle(P, saat, hilfe, fahrer) {
  const W = new Einwinken(P, wuerfel(saat)), f = neuesFlugzeug('reiher'), s = W.start; setze(f, { x: s.x, z: s.z, kurs: s.kurs, boden: W.boden }); f.v[0] = -Math.sin(s.kurs) * s.tempo; f.v[2] = Math.cos(s.kurs) * s.tempo;
  const sah = [], gesehen = new Set(); for (let t = 0; t < 200 && !W.fertig; t += TAKT) { sah.push(W.zeichen); gesehen.add(W.zeichen); const e = { hoehe: 0, quer: 0, seite: 0, gas: 0, bremse: 0, ...fahrer(sah[Math.max(0, sah.length - 1 - Math.round(0.4 / TAKT))], f) };
    schritt(f, mitHilfe(e, f, hilfe, TAKT, true), TAKT, welt); W.schritt(f, TAKT); }
  return { W, f, gesehen };
}
const folgt = (z, f) => { const v = Math.hypot(f.v[0], f.v[2]); const l = z === 'links' ? -0.45 : z === 'rechts' ? 0.45 : 0; return { quer: l, seite: l, gas: z !== 'stopp' && z !== 'langsam' && v < 3.4 ? 0.22 : 0, bremse: z === 'stopp' ? 0.8 : z === 'langsam' ? 0.4 : 0 }; };

for (const hilfe of ['leicht', 'mittel', 'echt']) {
  const D = []; for (const P of PLAETZE.filter(p => p.gross)) for (let s = 1; s <= 4; s++) D.push({ P, ...rolle(P, s * 77, hilfe, folgt) });
  const gut = D.filter(d => d.W.ergebnis && d.W.ergebnis.min <= 0).length; if (laut) for (const d of D) console.log(`     ${d.P.name} ${d.W.t.toFixed(0)} s  weit ${d.W.weit.toFixed(1)}  quer ${d.W.quer.toFixed(1)}  ${d.W.ergebnis.text}`);
  ok(`Hilfe „${hilfe}“: Wer den Zeichen folgt, steht richtig`, gut >= D.length * 0.9 && D.every(d => !d.f.bruch), `${gut} von ${D.length}, davon ${D.filter(d => d.W.ergebnis.min < 0).length} genau, ${Math.round(D.reduce((a, d) => a + d.W.t, 0) / D.length)} s`);
}
const M = PLAETZE.find(P => P.id === 'muenchen');
ok('Wer nicht lenkt und nicht bremst, steht nicht richtig', [1, 2, 3, 4].every(s => rolle(M, s * 31, 'mittel', () => ({ gas: 0.22 })).W.ergebnis.min > 0));
ok('Wer losrast, sieht „langsamer“, und stehen bleiben zählt nicht als geparkt', rolle(M, 5, 'mittel', (z, f) => ({ gas: Math.hypot(f.v[0], f.v[2]) < SCHNELL * 1.4 ? 0.5 : 0 })).gesehen.has('langsam') && (r => r.W.ergebnis.min > 0 && r.W.t > 100)(rolle(M, 5, 'mittel', () => ({ bremse: 1 }))));
ok('Alle Zeichen haben Bild und Text', ['komm', 'links', 'rechts', 'langsam', 'stopp', 'fertig'].every(z => ZEICHEN[z].bild && ZEICHEN[z].text));
{ const W = new Einwinken(M); ok('Schlepper rufen kostet zwei Minuten', W.ende(true).min === 2 && W.fertig); }
console.log(schlecht ? `\n${schlecht} Fehler.` : '\nAlles in Ordnung.'); process.exit(schlecht ? 1 : 0);
