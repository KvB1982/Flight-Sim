// Prüft Abfertigung und Umlauf (js/abfertigung.js, js/umlauf.js):  node tools/umlauf.mjs  [laut]
// Drei ausgedachte Piloten machen viele Dienste: einer ordnet klug an, einer macht alles nacheinander, einer trödelt.
import { Abfertigung, DIENSTE, ZWISCHENFAELLE, PLAN_MIN, SEK_JE_MIN } from '../js/abfertigung.js';
import { eingewinkt, neuerUmlauf, kannUmlauf, alsJob, gelandet, torFertig, spaet, uhrText, gibAb, FLUEGE, NACHTRUHE, PUENKTLICH, luftBisNacht } from '../js/umlauf.js';
import { lade, merke, brichAb, LIZENZEN } from '../js/karriere.js';
import { PLAETZE, platzVon, bahnBeiWind } from '../js/region.js';
import { rechne, punktVon } from '../js/navigation.js';
import { WETTER } from '../js/atmosphaere.js';
import { BITTEN } from '../js/auftraege.js';

const laut = process.argv.includes('laut'); let schlecht = 0;
const ok = (name, gut, mehr = '') => { if (!gut) schlecht++; console.log(`${gut ? '  ok ' : 'FALSCH'}  ${name}${mehr ? '   ' + mehr : ''}`); };
const wuerfel = s => () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
const neu = (ort = 'muenchen', saat = 7) => { const d = {}, K = lade({ getItem: () => null }); K.ort = ort; K.saat = saat; K.ruf = 70; for (const L of LIZENZEN) K.lizenzen[L.id] = 'da'; return K; };
const mitte = l => [...l].sort((a, b) => a - b)[l.length >> 1];

// Einen Aufenthalt durchspielen. art: klug = alles, was geht, sofort; reihe = eins nach dem anderen; troedel = nach jedem Dienst 2 Minuten Pause
function amTor(A, art, w, antwort = () => 0) {
  let pause = 0, n = 0;
  while (!A.fertig && n++ < 20000) {
    if (A.frage) { A.antworte(antwort(A.frage, w)); continue; }
    const laeuft = A.d.some(d => d.zustand === 'laeuft'), geht = DIENSTE.filter(D => !A.nein(D.id));
    if (art === 'klug') { if (geht.length) { A.starte(geht[0].id); continue; } } else if (!laeuft && geht.length) { pause += 0.1; if (art === 'reihe' || pause > 2) { pause = 0; A.starte(geht[0].id); continue; } }
    A.schritt(0.1);
  }
  return A;
}
// ---- 1. Abfertigung
{
  ok('Jeder Dienst ist erreichbar, jeder Zwischenfall gehört zu einem Dienst', DIENSTE.every(D => D.nach.every(n => DIENSTE.some(x => x.id === n))) && ZWISCHENFAELLE.every(z => DIENSTE.some(D => D.id === z.bei) && z.knoepfe.length === 2 && z.knoepfe.every(k => k.text && k.folge)));
  const Z = {}; for (const art of ['klug', 'reihe', 'troedel']) Z[art] = Array.from({ length: 300 }, (_, i) => { const w = wuerfel(i * 77 + 5); return amTor(new Abfertigung({ w, noetig: 900 }), art, w); });
  const m = a => mitte(Z[a].map(A => A.min)); ok('Alle Aufenthalte werden fertig', Object.values(Z).flat().every(A => A.fertig));
  ok('Klug anordnen spart Zeit: klug unter Plan, nacheinander darüber', m('klug') < PLAN_MIN && m('reihe') > PLAN_MIN + 5 && m('troedel') > m('reihe') + 5, `klug ${m('klug').toFixed(0)}, nacheinander ${m('reihe').toFixed(0)}, trödeln ${m('troedel').toFixed(0)}, Plan ${PLAN_MIN} Minuten; klug dauert ${(m('klug') * SEK_JE_MIN).toFixed(0)} echte Sekunden`);
  const eilig = Array.from({ length: 300 }, (_, i) => { const w = wuerfel(i * 77 + 5); return amTor(new Abfertigung({ w, noetig: 900 }), 'klug', w, F => F.id === 'tanken' && F.knoepfe[0].folge.liter === 0 ? 0 : 1); });
  ok('Die schnelle Antwort spart Minuten und kostet Laune', mitte(eilig.map(A => A.min)) < m('klug') && mitte(eilig.map(A => A.froh)) < mitte(Z.klug.map(A => A.froh)), `${mitte(eilig.map(A => A.min)).toFixed(0)} min, Laune ${mitte(eilig.map(A => A.froh))} gegen ${mitte(Z.klug.map(A => A.froh))}`);
  const A = new Abfertigung({ w: wuerfel(3) }); ok('Vor dem Aussteigen wird nicht getankt, geputzt und eingestiegen', A.nein('tanken') && A.nein('putzen') && A.nein('ein') && A.nein('weg') && !A.starte('ein') && !A.nein('aus') && !A.nein('ladenAus'));
  A.starte('aus'); while (!A.fertigDienst('aus')) { if (A.frage) A.antworte(0); A.schritt(0.1); } A.starte('tanken'); const t = A.min; A.schritt(5); ok('Solange gefragt wird, steht die Uhr', !!A.frage && A.min === t);
}
// ---- 2. Der Dienstplan an jedem großen Flughafen
{
  let n = 0; const falsch = [], ohne = [], min = [];
  for (const P of PLAETZE.filter(P => P.gross)) for (let s = 1; s <= 3; s++) {
    const K = neu(P.id, s * 131), U = neuerUmlauf(K); if (!U) { ohne.push(P.name); continue; } n++;
    U.fluege.forEach((F, i) => { const W = WETTER[F.wetter], von = platzVon(F.punkte[0]), nach = platzVon(F.punkte.at(-1)), R = rechne({ punkte: F.punkte.map(punktVon), hoehe: F.hoehe, sprit: 3000, flugzeug: 'reiher' }, W); min.push(F.min);
      if (!R.ok || !von.gross || !nach.gross || F.hoehe < R.mindest || !(F.an > F.ab) || (i && (F.ab !== U.fluege[i - 1].an + PLAN_MIN || von.id !== U.fluege[i - 1].punkte.at(-1)))) falsch.push(`${von.name}–${nach.name}`); });
    if (U.fluege[0].punkte[0] !== P.id || U.fluege[3].punkte.at(-1) !== P.id) falsch.push(P.name + ' kommt nicht heim');
  }
  ok(`${n} Dienste: vier Flüge hintereinander, abends wieder daheim, alle fliegbar`, n > 15 && !falsch.length, [...new Set(falsch)].join(', ')); ok('An jedem großen Flughafen gibt es Dienst', !ohne.length, [...new Set(ohne)].join(', '));
  ok('Ein Flug dauert 15 bis 45 Minuten', Math.min(...min) >= 14 && Math.max(...min) <= 45, `${Math.min(...min)} bis ${Math.max(...min)}, Mitte ${mitte(min)}`);
  const K = neu('lerchenfeld'); ok('Kein Dienst am kleinen Platz und ohne Lizenz', !kannUmlauf(K) && !kannUmlauf({ ...neu(), lizenzen: {} }) && kannUmlauf(neu()));
}
// ---- 3. Ganze Dienste: flug = so viele Minuten länger als geplant, lande = Sterne
function dienst(saat, art, flug, lande, antwort) {
  const w = wuerfel(saat * 991 + 3), K = neu('muenchen', saat * 17), g = K.geld; K.umlauf = neuerUmlauf(K); let E = null; const v = [];
  for (let i = 0; i < FLUEGE; i++) {
    const U = K.umlauf, J = alsJob(U); if (!BITTEN[J.bitte] || J.punkte[0] !== K.ort) return { falsch: J.name };
    E = gelandet(K, { amZiel: true, min: J.min + flug + (w() - 0.5) * 3, landung: Math.max(1, Math.min(5, Math.round(lande + (w() - 0.5) * 2))) }, w() < 0.85); if (E.ende) break;
    v.push(spaet(K.umlauf)); torFertig(K, amTor(new Abfertigung({ w, noetig: 900, hatte: K.umlauf.hatte, mal: K.umlauf.nr === 3 ? 2 : 1 }), art, w, antwort));
  }
  return { E, K, v, lohn: K.geld - g };
}
for (const [name, art, flug, lande, soll] of [['klug und gut geflogen', 'klug', 0, 4, r => r.p > 0.5 && r.s > 2], ['nacheinander, mittelgut', 'reihe', 1, 3, r => r.p < 0.35], ['trödelt', 'troedel', 3, 3, r => r.p < 0.05 && r.ruhe > 0.5]]) {
  const D = Array.from({ length: 40 }, (_, i) => dienst(i + 1, art, flug, lande)), falsch = D.filter(d => d.falsch || !d.E.ende || d.K.umlauf || d.K.ort !== 'muenchen' || d.E.logbuch.length !== 4);
  const r = { p: D.filter(d => d.E.spaet <= PUENKTLICH).length / 40, s: D.reduce((a, d) => a + d.E.sterne, 0) / 40, ruhe: D.filter(d => d.E.logbuch[3].an > NACHTRUHE).length / 40 };
  ok(`40 Dienste, ${name}`, !falsch.length && soll(r), `${Math.round(r.p * 100)} % pünktlich, ${Math.round(r.ruhe * 100)} % nach ${uhrText(NACHTRUHE)}, Sterne ${r.s.toFixed(1)}, Lohn ${mitte(D.map(d => d.lohn))} €, Verspätung am Ende ${mitte(D.map(d => d.E.spaet))} min, Laune ${mitte(D.map(d => d.E.froh))}`);
  if (laut) for (const d of D.slice(0, 5)) console.log('     ' + d.E.logbuch.map(l => `${l.text} ${uhrText(l.an)} (+${l.spaet})`).join(' | '));
}
// ---- 4. Wenn es schiefgeht
{
  const K = neu(); K.umlauf = neuerUmlauf(K); let r = K.ruf; const E = gelandet(K, { amZiel: false, bruch: 'Bugrad', min: 10, landung: 0 }, false); ok('Bruch: Dienst vorbei, Ruf sinkt, keine Schulden', E.ende && E.abbruch && !K.umlauf && K.ruf === r - 3 && K.geld >= 0);
  const K2 = neu(); K2.umlauf = neuerUmlauf(K2); const J = alsJob(K2.umlauf), u = K2.umlauf.uhr, g = K2.geld; brichAb(K2, J, 300); ok('In der Luft abgebrochen: 20 Minuten, kein Geld, der Dienst geht weiter', K2.umlauf && K2.umlauf.uhr === u + 20 && K2.geld === g && /Dienstplan/.test(K2.nachricht));
  gelandet(K2, { amZiel: true, min: 25, landung: 4 }, true); const d = {}; merke({ setItem: (k, v) => { d[k] = v; } }, K2); const K3 = lade({ getItem: k => d[k] }); ok('Am Tor aufgehört und später weitergemacht', JSON.stringify(K3) === JSON.stringify(K2) && K3.umlauf.tor && K3.umlauf.rollt && luftBisNacht(K3.umlauf) < 26);
  { const u3 = K3.umlauf.uhr; eingewinkt(K3, { min: 2, froh: 0 }); ok('Schlecht geparkt: zwei Minuten später, danach geht es ans Tor', K3.umlauf.uhr === u3 + 2 && !K3.umlauf.rollt && K3.umlauf.tor); }
  const g3 = K3.geld; const G = gibAb(K3); ok('Dienst abgegeben: Das Gehalt bleibt', G.ende && !K3.umlauf && K3.geld === g3 && g3 > 0);
}
console.log(schlecht ? `\n${schlecht} Fehler.` : '\nAlles in Ordnung.'); process.exit(schlecht ? 1 : 0);
