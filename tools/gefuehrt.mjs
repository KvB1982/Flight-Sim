// Prüft die geführten Flüge (js/gefuehrt.js):  node tools/gefuehrt.mjs  [laut]
// Ein künstlicher Pilot (Hilfe „leicht“) fliegt die geführte Platzrunde ganz durch, spult an jedem Merkpunkt zurück, übt jeden Schritt einzeln
// ab seiner eigenen Lage, und jede Rückmeldung wird einmal ausgelöst.
import { neuesFlugzeug, setze, schritt, TAKT, KN } from '../js/physik.js';
import { mitHilfe } from '../js/hilfen.js';
import { bodenHoehe, platzrunde } from '../js/platz.js';
import { Flug } from '../js/flug.js';
import { STARTS } from '../js/starts.js';
import { RUNDE, Gefuehrt, NUR_LESEN, ladeGefuehrt, merkeGefuehrt, fuss, kn } from '../js/gefuehrt.js';
import { PILOTEN, Pilot } from './schule.mjs';

const laut = process.argv.includes('laut'); let schlecht = 0;
const ok = (name, gut, mehr = '') => { if (!gut) schlecht++; if (!gut || !mehr.leise) console.log(`${gut ? '  ok ' : 'FALSCH'}  ${name}${mehr ? '   ' + mehr : ''}`); };
const welt = { wind: () => [0, 0, 0], boden: bodenHoehe };

function fliege({ art = 'voll', ab = 0, nur = false, wenn = null, bis = 900, tu = null, verzug = 0.15 } = {}) {
  const f = neuesFlugzeug('lerche'), flug = new Flug(), G = new Gefuehrt(RUNDE, { art, ab, nur }), verlauf = []; let p, m;
  setze(f, { ...STARTS.bahn.lage, boden: 0 }); G.beginne(f, flug);
  // ein neuer Pilot weiß nach dem Hinstellen oder Zurückspulen, wo auf der Runde er ist
  const neuerPilot = () => { p = new Pilot(f, welt, { hilfe: 'leicht', verzug }); p.e.gas = f.gas; m = { weg: platzrunde(), i: 0, los: !f.amBoden && (fuss(f) > 200 || f.p[2] < 0), ig: f.gas };
    if (m.los) { let d = 1e9; m.weg.forEach((w, i) => { const e = Math.hypot(w.x - f.p[0], w.z - f.p[2]) + Math.abs(w.y - f.p[1]); if (e < d) { d = e; m.i = i; } }); } m.unten = f.amBoden && G.s && G.s.id === 'bremsen'; if (m.unten) m.los = true; };
  neuerPilot(); let t = 0, klicks = 0;
  for (; t < bis && G.zustand !== 'ende'; t += TAKT) {
    if (G.neuesGas !== null) { f.gas = G.neuesGas; G.neuesGas = null; neuerPilot(); }
    if (G.steht && G.zustand !== 'zaehlen') { if (++klicks > 200) break; if (wenn && wenn(G, f)) continue; if (G.zustand === 'rueck') verlauf.push(`${G.s.id}: ${G.rueck.war}${f.bruch ? ' (' + f.bruch + ')' : ''}`); if (G.zustand === 'rueck' && G.rueck.bruch) break; G.weiter(f); continue; }
    if (G.zustand === 'flug') { const s = p.sicht(); PILOTEN.runde(p, s, f, TAKT, { nr: 0, z: { flug, landungen0: 0 } }, m); if (tu) tu(p, f, G, t); schritt(f, mitHilfe(p.e, f, 'leicht', TAKT), TAKT, welt); flug.schritt(f, TAKT); flug.meldungen.length = 0; }
    const vorher = G.nr; G.schritt(f, TAKT);
    if (laut && G.nr !== vorher) console.log(`     ${t.toFixed(0).padStart(4)} s  fertig ${RUNDE.schritte[vorher].id.padEnd(10)} ${G.noten[RUNDE.schritte[vorher].id]}  ${G.lob}   (${kn(f).toFixed(0)} kn, ${fuss(f).toFixed(0)} ft, x ${f.p[0].toFixed(0)}, z ${f.p[2].toFixed(0)})`);
  }
  return { G, f, flug, t, verlauf };
}

// ---- 1. Texte vollständig
for (const s of RUNDE.schritte) {
  const fehlt = ['id', 'phase', 'was', 'lesen', 'warum'].filter(k => !s[k]).concat(s.blick && s.blick.length ? [] : ['blick'], NUR_LESEN(s) ? [] : ['ziel', 'tipp', 'fertig', 'pruefe', 'lob', 'lage', 'zeit'].filter(k => !s[k]));
  if (fehlt.length) ok(`Schritt ${s.id} vollständig`, false, fehlt.join(', '));
  const lang = [s.was, s.lesen, s.warum, s.auftrag || ''].find(x => x.length > 230); if (lang) ok(`Schritt ${s.id}: Text zu lang`, false, lang.length + ' Zeichen');
}
ok(`${RUNDE.schritte.length} Schritte, ${RUNDE.schritte.filter(s => !NUR_LESEN(s)).length} davon zum Fliegen, alle Texte da`, true);

// ---- 2. Ganz durchfliegen, in allen drei Arten
for (const art of ['voll', 'kurz', 'ohne']) {
  const { G, t, verlauf, flug } = fliege({ art }), n = G.liste();
  ok(`Platzrunde „${art}“ bis zum Ende`, G.zustand === 'ende' && n.every(x => x.note === 'sitzt'), `${Math.round(t)} s geflogen, ${n.filter(x => x.note === 'sitzt').length} von ${n.length} sitzen${flug.note ? ', Landung ' + flug.note.sterne + '★' : ''}${verlauf.length ? ' · ' + verlauf.join(' | ') : ''}`);
}
// ---- 3. An jedem Merkpunkt zurückspulen: Das Flugzeug steht wieder genau dort (auf einen Millimeter)
{
  let gut = 0, falsch = [], gemacht = new Set();
  const { G, verlauf } = fliege({ wenn: (G, f) => {
    if (G.zustand !== 'halt' || !G.nr) return false; const s = RUNDE.schritte[G.nr];
    if (NUR_LESEN(s) || gemacht.has(s.id)) return false; gemacht.add(s.id);
    const soll = [...f.p, ...f.v, G.flug.landungen * 9];
    G.weiter(f); for (let i = 0; i < 240; i++) { schritt(f, { hoehe: 0.3, quer: 0.4, seite: 0, gas: 1, bremse: 0 }, TAKT, welt); G.flug.schritt(f, TAKT); G.schritt(f, TAKT); if (G.steht) break; }
    if (G.s !== s) { falsch.push(s.id + ' (Schritt weg)'); return true; }
    G.nochmal(f); const ist = [...f.p, ...f.v, G.flug.landungen * 9];
    if (ist.every((x, i) => Math.abs(x - soll[i]) < 1e-3) && G.zustand === 'zaehlen') gut++; else falsch.push(s.id); return true;
  } });
  ok('Zurückspulen an jedem Merkpunkt, danach trotzdem bis zum Ende', !falsch.length && G.zustand === 'ende', `${gut} Merkpunkte ${falsch.join(', ')} ${G.zustand} ${verlauf.join(' | ')}`);
}
// 10 Sekunden zurück: landet zwischen Schritt-Anfang und jetzt
{ let ok10 = null; fliege({ ab: RUNDE.schritte.findIndex(s => s.id === 'papi'), bis: 40, tu: (p, f, G, t) => { if (ok10 === null && G.z.t > 13) { const jetzt = G.z.t; G.zurueck(f); ok10 = G.z.t <= jetzt - 10 && G.z.t >= jetzt - 12.5 && G.zustand === 'zaehlen'; } } }); ok('10 Sekunden zurück', ok10 === true); }

// ---- 4. Jeden Schritt einzeln üben, ab seiner eigenen Lage
{
  const schlechte = [];
  RUNDE.schritte.forEach((s, nr) => { if (NUR_LESEN(s)) return; const { G, verlauf } = fliege({ ab: nr, nur: true, bis: 120 }); if (G.zustand !== 'ende' || G.noten[s.id] !== 'sitzt') schlechte.push(`${s.id}: ${G.zustand} ${verlauf.join(' | ')}`); });
  ok('Jeder Schritt lässt sich einzeln üben und schaffen', !schlechte.length, schlechte.join(' · '));
}
// ---- 5. Nichts tun: Das Spiel bleibt nie hängen (jeder Schritt endet mit Rückmeldung), und „Weiter“ führt trotzdem ans Ende
{
  const { G, verlauf } = fliege({ bis: 3000, tu: p => { p.e.hoehe = p.e.quer = p.e.seite = 0; p.e.gas = 0; p.e.bremse = 0; }, wenn: (G, f) => { if (G.zustand === 'rueck' && G.rueck.bruch) { G.rueck.bruch = false; } return false; } });
  ok('Wer nichts tut, bekommt Rückmeldungen und kommt trotzdem ans Ende', G.zustand === 'ende' && verlauf.length >= 8, `${verlauf.length} Rückmeldungen`);
}
// ---- 6. Jede Rückmeldung hat vier Teile. Viele Lagen durchprobieren, bis alle vorkamen
{
  const gesehen = new Set(), kaputt = [];
  for (const s of RUNDE.schritte) { if (NUR_LESEN(s)) continue;
    for (const v of [40, 66, 75, 85, 110]) for (const h of [50, 700, 1000, 1300]) for (const x of [0, 300, -400]) for (const zz of [-1500, 0, 300]) for (const kl of [0, 1, 2, 3]) for (const roll of [10, 45]) for (const verfehlt of [false, true]) for (const note of [null, { aufBahn: true, sink: 150, laengs: 200 }, { aufBahn: true, sink: 400, laengs: 200 }, { aufBahn: true, sink: 150, laengs: 600 }, { aufBahn: false, sink: 100, laengs: 100 }]) {
      if (note && s.id !== 'abfangen') continue;
      const f = neuesFlugzeug('lerche'); f.ias = v * KN; f.p = [x, h * 0.3048 + 1.1, zz]; f.klappenStufe = kl; f.kurs = 1;
      const r = s.pruefe(f, { t: 5, minV: v, maxV: v, endV: v, minH: h, maxH: h, maxRoll: roll, maxX: Math.abs(x), maxNick: roll / 2, note, verfehlt });
      if (!r) { const l = s.lob(f, { t: 5, minV: v, maxV: v, maxRoll: roll, maxX: 1, note: note || { sink: 100 } }); if (!l || /undefined|NaN/.test(l)) kaputt.push(s.id + ' Lob'); continue; }
      gesehen.add(s.id + ':' + r.besser); if (!r.war || !r.besser || !r.wie || !r.woran || /undefined|NaN/.test(Object.values(r).join())) kaputt.push(s.id);
    } }
  ok('Jede Rückmeldung nennt: was war, was besser geht, wie, woran man es merkt', !kaputt.length, `${gesehen.size} verschiedene ${[...new Set(kaputt)].join(', ')}`);
}
// ---- 7. Lernstand
{ const d = {}, sp = { getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = v; } }; merkeGefuehrt(sp, 'runde', { gas: 'ueben', papi: 'ueben' }, true); merkeGefuehrt(sp, 'runde', { papi: 'sitzt' }, false); const a = ladeGefuehrt(sp).runde; ok('Lernstand', a.ganz === 1 && a.noten.gas === 'ueben' && a.noten.papi === 'sitzt'); }
console.log(schlecht ? `\n${schlecht} Fehler.` : '\nAlles in Ordnung.'); process.exit(schlecht ? 1 : 0);
