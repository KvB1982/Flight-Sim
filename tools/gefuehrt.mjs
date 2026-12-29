// Prüft die geführten Flüge (js/gefuehrt.js):  node tools/gefuehrt.mjs  [laut]
// Ein künstlicher Pilot (Hilfe „leicht“) fliegt die geführte Platzrunde ganz durch, spult an jedem Merkpunkt zurück, übt jeden Schritt einzeln
// ab seiner eigenen Lage, und jede Rückmeldung wird einmal ausgelöst.
import { neuesFlugzeug, setze, schritt, TAKT, KN } from '../js/physik.js';
import { mitHilfe } from '../js/hilfen.js';
import { bodenHoehe, platzrunde } from '../js/platz.js';
import { Flug } from '../js/flug.js';
import { STARTS } from '../js/starts.js';
import { RUNDE, Gefuehrt, NUR_LESEN, ladeGefuehrt, merkeGefuehrt, fuss, kn } from '../js/gefuehrt.js';
import { FLUG, planVon, meer, anflugStrasse } from '../js/gefuehrt_flug.js';
import { Reise } from '../js/ueberland.js';
import { NN, platzVon, bahnLage } from '../js/region.js';
import { WETTER } from '../js/atmosphaere.js';
import { PILOTEN, Pilot } from './schule.mjs';

const laut = process.argv.includes('laut'); let schlecht = 0;
const ok = (name, gut, mehr = '') => { if (!gut) schlecht++; if (!gut || !mehr.leise) console.log(`${gut ? '  ok ' : 'FALSCH'}  ${name}${mehr ? '   ' + mehr : ''}`); };
const welt = { wind: () => [0, 0, 0], boden: bodenHoehe };

// ---------------------------------------------------------------- Der künstliche Pilot für den Flug nach Königsdorf: Er tut, was im Auftrag steht
const FT = 0.3048, GRAD = Math.PI / 180, K = platzVon('koenigsdorf'), STRASSE = anflugStrasse(), klemme = (v, a, b) => Math.max(a, Math.min(b, v)), y = ft => ft * FT - NN;
const wickel = w => { while (w > Math.PI) w -= 2 * Math.PI; while (w < -Math.PI) w += 2 * Math.PI; return w; };
function flugPilot(p, s, f, dt, G, m) {
  const R = G.reise, id = G.s.id, L = bahnLage(K, 0, s.x, s.z); p.e.seite = 0; p.e.bremse = 0;
  if (R.funk.frage) { m.funkT = (m.funkT || 0) + dt; if (m.funkT > 2) { m.funkT = 0; R.funk.waehle(R.funk.frage.antworten.findIndex(a => a.richtig)); } }
  R.funk.sagen.length = 0;
  if (id === 'funk1') { p.e.gas = 0; p.e.bremse = 1; return; }
  if (id === 'bremsen' || id === 'funk4' || (f.amBoden && L.laengs > 0 && L.laengs < 700)) { p.e.gas = 0; p.e.hoehe = 0; p.e.bremse = 0.7; p.e.seite = klemme(-0.06 * L.quer - 1.6 * wickel(s.kurs - 90 * GRAD) - 0.5 * f.wende, -1, 1); p.flaeche(s, 0); return; }
  if (id === 'start') { p.e.gas = 1; if (f.amBoden) { p.e.seite = klemme(0.06 * s.x - 1.6 * wickel(s.kurs) - 0.5 * f.wende, -1, 1); p.flaeche(s, 0); if (f.ias > 55 * KN) p.nase(s, 8 * GRAD); else p.e.hoehe = 0; } else { p.tempoMitNase(s, 75 * KN, dt); p.kurs(s, 0, 15); } return; }
  const auf = (x, z, g = 22) => p.kurs(s, Math.atan2(-(x - s.x), z - s.z), g), Ziel = R.navi.ziel;
  const reise = (soll, v) => { p.hoeheMitNase(s, y(soll), dt); m.ig = klemme((m.ig ?? f.gas) + (v * KN - s.ias) * 0.004 * dt, 0.3, 1); p.e.gas = klemme(m.ig + 0.03 * (v * KN - s.ias), 0.2, 1); };
  if (['abdrehen', 'steigen'].includes(id)) { p.e.gas = 1; p.tempoMitNase(s, 78 * KN, dt); if (id === 'abdrehen') p.kurs(s, 143 * GRAD, 20); else auf(Ziel.x, Ziel.z); return; }
  if (['reisehoehe', 'funk2', 'kurs', 'kurs2', 'funk3'].includes(id)) { auf(Ziel.x, Ziel.z, 15); if (id === 'reisehoehe' && s.ias < 95 * KN) { p.hoeheMitNase(s, y(4000), dt); p.e.gas = 1; m.ig = 0.8; } else reise(4000, 100); return; }
  if (id === 'sinken') { auf(Ziel.x, Ziel.z, 15); p.tempoMitNase(s, 98 * KN, dt); m.ig = klemme((m.ig ?? 0.6) + (-500 * FT / 60 - s.steig) * 0.012 * dt, 0.2, 0.9); p.e.gas = m.ig; return; }
  if (id === 'landen' || (id === 'zielpunkt' && L.laengs > -1500)) {
    const hg = s.y - K.hoehe - 1.1, soll = Math.max(0, K.zielpunkt - L.laengs) * Math.tan(3 * GRAD), links = -L.quer; f.klappenStufe = 3;
    if (hg > 4) { p.flaeche(s, klemme(1.4 * wickel(90 * GRAD + klemme(0.012 * links, -0.4, 0.4) - f.spur), -20 * GRAD, 20 * GRAD)); p.tempoMitNase(s, 66 * KN, dt); const fehl = (soll - hg) * 0.12 - f.grund * Math.tan(3 * GRAD) - s.steig; m.ig2 = klemme((m.ig2 ?? 0.5) + fehl * 0.012 * dt, 0, 1); p.e.gas = klemme(m.ig2 + 0.05 * fehl, 0, 1); }
    else { p.e.gas = 0; p.nase(s, (0.5 + (4 - hg) * 1.6) * GRAD); p.e.seite = klemme(-3 * wickel(s.kurs - 90 * GRAD), -1, 1); p.flaeche(s, klemme(0.02 * links, -0.2, 0.2)); }
    return;
  }
  // der hellen Straße nach
  if (m.i === undefined) { let d = 1e9; STRASSE.forEach((w, i) => { const e = Math.hypot(w.x - s.x, w.z - s.z); if (e < d) { d = e; m.i = i; } }); }
  while (m.i < STRASSE.length - 1 && Math.hypot(STRASSE[m.i + 1].x - s.x, STRASSE[m.i + 1].z - s.z) < Math.hypot(STRASSE[m.i].x - s.x, STRASSE[m.i].z - s.z)) m.i++;
  const hier = STRASSE[m.i], vorn = STRASSE[Math.min(STRASSE.length - 1, m.i + 14)]; auf(vorn.x, vorn.z, 28);
  if (id === 'einflug' || id === 'gegen') return reise(3000, id === 'einflug' ? 98 : 88);
  f.klappenStufe = { sinken2: 1, quer: 2, eindrehen: 2, zielpunkt: 3 }[id]; p.tempoMitNase(s, { sinken2: 76, quer: 70, eindrehen: 69, zielpunkt: 66 }[id] * KN, dt);
  const fehl = (hier.y + 1.1 - s.y) * 0.1 - s.steig + (vorn.y - hier.y) / 350 * f.grund; m.ig3 = klemme((m.ig3 ?? 0.45) + fehl * 0.012 * dt, 0, 1); p.e.gas = klemme(m.ig3 + 0.05 * fehl, 0, 1);
}

function fliege({ F = RUNDE, art = 'voll', ab = 0, nur = false, wenn = null, bis = 1500, tu = null, verzug = 0.15 } = {}) {
  const f = neuesFlugzeug('lerche'), flug = new Flug(), reise = F.plan ? new Reise(planVon(F.plan), WETTER.ruhig, { gefuehrt: true, zufall: () => 0.4 }) : null;
  const G = new Gefuehrt(F, { art, ab, nur, reise }), verlauf = []; let p, m;
  setze(f, { ...STARTS.bahn.lage, boden: 0 }); if (reise) f.nn = NN; G.beginne(f, flug);
  // ein neuer Pilot weiß nach dem Hinstellen oder Zurückspulen, wo auf der Runde er ist
  const neuerPilot = () => { p = new Pilot(f, welt, { hilfe: 'leicht', verzug }); p.e.gas = f.gas; if (reise) { m = {}; return; } m = { weg: platzrunde(), i: 0, los: !f.amBoden && (fuss(f) > 200 || f.p[2] < 0), ig: f.gas };
    if (m.los) { let d = 1e9; m.weg.forEach((w, i) => { const e = Math.hypot(w.x - f.p[0], w.z - f.p[2]) + Math.abs(w.y - f.p[1]); if (e < d) { d = e; m.i = i; } }); } m.unten = f.amBoden && G.s && G.s.id === 'bremsen'; if (m.unten) m.los = true; };
  neuerPilot(); let t = 0, klicks = 0;
  for (; t < bis && G.zustand !== 'ende'; t += TAKT) {
    if (G.neuesGas !== null) { f.gas = G.neuesGas; G.neuesGas = null; neuerPilot(); }
    if (G.steht && G.zustand !== 'zaehlen') { if (++klicks > 250) break; if (wenn && wenn(G, f)) continue; if (G.zustand === 'rueck') verlauf.push(`${G.s.id}: ${G.rueck.war}${f.bruch ? ' (' + f.bruch + ')' : ''}`); if (G.zustand === 'rueck' && G.rueck.bruch) break; G.weiter(f); continue; }
    if (G.zustand === 'flug') { const s = p.sicht(); if (reise) flugPilot(p, s, f, TAKT, G, m); else PILOTEN.runde(p, s, f, TAKT, { nr: 0, z: { flug, landungen0: 0 } }, m); if (tu) tu(p, f, G, t); schritt(f, mitHilfe(p.e, f, 'leicht', TAKT), TAKT, welt); flug.schritt(f, TAKT); flug.meldungen.length = 0; if (reise) { reise.schritt(f, TAKT, flug); reise.meldungen.length = 0; } }
    const vorher = G.nr; G.schritt(f, TAKT);
    if (laut && G.nr !== vorher) console.log(`     ${t.toFixed(0).padStart(4)} s  fertig ${F.schritte[vorher].id.padEnd(11)} ${G.noten[F.schritte[vorher].id]}  ${G.lob}   (${kn(f).toFixed(0)} kn, ${(reise ? meer(f) : fuss(f)).toFixed(0)} ft, x ${f.p[0].toFixed(0)}, z ${f.p[2].toFixed(0)}, Gas ${f.gas.toFixed(2)})`);
  }
  return { G, f, flug, t, verlauf };
}

for (const F of [RUNDE, FLUG]) {
console.log(`\n${F.name}`);
// ---- 1. Texte vollständig
for (const s of F.schritte) {
  const fehlt = ['id', 'phase', 'was', 'lesen', 'warum'].filter(k => !s[k]).concat(s.blick && s.blick.length ? [] : ['blick'], NUR_LESEN(s) ? [] : ['ziel', 'tipp', 'fertig', 'pruefe', 'lob', 'lage', 'zeit', ...(F.plan ? ['reise'] : [])].filter(k => !s[k]));
  if (fehlt.length) ok(`Schritt ${s.id} vollständig`, false, fehlt.join(', '));
  const lang = [s.was, s.lesen, s.warum, s.auftrag || ''].find(x => x.length > 230); if (lang) ok(`Schritt ${s.id}: Text zu lang`, false, lang.length + ' Zeichen');
}
ok(`${F.schritte.length} Schritte, ${F.schritte.filter(s => !NUR_LESEN(s)).length} davon zum Fliegen, alle Texte da`, true);

// ---- 2. Ganz durchfliegen, in allen drei Arten
for (const art of ['voll', 'kurz', 'ohne']) {
  const { G, t, verlauf, flug } = fliege({ F, art }), n = G.liste();
  ok(`„${art}“ bis zum Ende`, G.zustand === 'ende' && n.every(x => x.note === 'sitzt'), `${Math.round(t)} s geflogen, ${n.filter(x => x.note === 'sitzt').length} von ${n.length} sitzen${flug.note ? ', Landung ' + flug.note.sterne + '★' : ''}${verlauf.length ? ' · ' + verlauf.join(' | ') : ''}`);
}
// ---- 3. An jedem Merkpunkt zurückspulen: Das Flugzeug steht wieder genau dort (auf einen Millimeter)
{
  let gut = 0, falsch = [], gemacht = new Set();
  const { G, verlauf } = fliege({ F, wenn: (G, f) => {
    if (G.zustand !== 'halt' || !G.nr) return false; const s = F.schritte[G.nr];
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
{ let ok10 = null; fliege({ F, ab: F.schritte.findIndex(s => s.id === (F.plan ? 'zielpunkt' : 'papi')), bis: 40, tu: (p, f, G, t) => { if (ok10 === null && G.z.t > 13) { const jetzt = G.z.t; G.zurueck(f); ok10 = G.z.t <= jetzt - 10 && G.z.t >= jetzt - 12.5 && G.zustand === 'zaehlen'; } } }); ok('10 Sekunden zurück', ok10 === true); }

// ---- 4. Jeden Schritt einzeln üben, ab seiner eigenen Lage
{
  const schlechte = [];
  F.schritte.forEach((s, nr) => { if (NUR_LESEN(s)) return; const { G, verlauf } = fliege({ F, ab: nr, nur: true, bis: 120 }); if (G.zustand !== 'ende' || G.noten[s.id] !== 'sitzt') schlechte.push(`${s.id}: ${G.zustand} ${verlauf.join(' | ')}`); });
  ok('Jeder Schritt lässt sich einzeln üben und schaffen', !schlechte.length, schlechte.join(' · '));
}
// ---- 5. Nichts tun: Das Spiel bleibt nie hängen (jeder Schritt endet mit Rückmeldung), und „Weiter“ führt trotzdem ans Ende
{
  const { G, verlauf } = fliege({ F, bis: 3000, tu: p => { p.e.hoehe = p.e.quer = p.e.seite = 0; p.e.gas = 0; p.e.bremse = 0; }, wenn: (G, f) => { if (G.zustand === 'rueck' && G.rueck.bruch) { G.rueck.bruch = false; } return false; } });
  ok('Wer nichts tut, bekommt Rückmeldungen und kommt trotzdem ans Ende', G.zustand === 'ende' && verlauf.length >= 8, `${verlauf.length} Rückmeldungen`);
}
// ---- 6. Jede Rückmeldung hat vier Teile. Viele Lagen durchprobieren, bis alle vorkamen
{
  const gesehen = new Set(), kaputt = [];
  for (const s of F.schritte) { if (NUR_LESEN(s)) continue;
    for (const v of [40, 66, 75, 85, 110]) for (const h of [50, 700, 1000, 1300]) for (const x of [0, 300, -400]) for (const zz of [-1500, 0, 300]) for (const kl of [0, 1, 2, 3]) for (const roll of [10, 45]) for (const verfehlt of [false, true]) for (const note of [null, { aufBahn: true, sink: 150, laengs: 200 }, { aufBahn: true, sink: 400, laengs: 200 }, { aufBahn: true, sink: 150, laengs: 600 }, { aufBahn: false, sink: 100, laengs: 100 }]) {
      if (note && s.id !== 'abfangen' && s.id !== 'landen') continue;
      const f = neuesFlugzeug('lerche'); f.ias = v * KN; f.p = [x, h * 0.3048 + 1.1, zz]; f.klappenStufe = kl; f.kurs = 1;
      const r = s.pruefe(f, { t: 5, minV: v, maxV: v, endV: v, minH: h, maxH: h, maxRoll: roll, maxX: Math.abs(x), maxNick: roll / 2, note, verfehlt, minM: 3000, maxM: 4100, reise: { navi: { punkte: [0, { getroffen: h < 900, nah: 2500 }] } } });
      if (!r) { const l = s.lob(f, { t: 5, minV: v, maxV: v, maxRoll: roll, maxX: 1, minM: 3900, maxM: 4100, note: note || { sink: 100 } }); if (!l || /undefined|NaN/.test(l)) kaputt.push(s.id + ' Lob'); continue; }
      gesehen.add(s.id + ':' + r.besser); if (!r.war || !r.besser || !r.wie || !r.woran || /undefined|NaN/.test(Object.values(r).join())) kaputt.push(s.id);
    } }
  ok('Jede Rückmeldung nennt: was war, was besser geht, wie, woran man es merkt', !kaputt.length, `${gesehen.size} verschiedene ${[...new Set(kaputt)].join(', ')}`);
}
}
// ---- 7. Lernstand
{ const d = {}, sp = { getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = v; } }, alle = n => Object.fromEntries(RUNDE.schritte.filter(x => !NUR_LESEN(x)).map((x, i) => [x.id, i < n || x.id === 'abfangen' ? 'sitzt' : 'ueben']));
  merkeGefuehrt(sp, RUNDE, { gas: 'sitzt', papi: 'ueben' }, true); merkeGefuehrt(sp, RUNDE, { papi: 'sitzt' }, false); let a = ladeGefuehrt(sp).runde;
  ok('Nur durchgetippt zählt nicht als geschafft', a.ganz === 0 && a.durch === 1 && a.noten.papi === 'sitzt');
  merkeGefuehrt(sp, RUNDE, alle(9), false); a = ladeGefuehrt(sp).runde; ok('Nachgeübt: Landung und zwei Drittel der Schritte sitzen, jetzt geschafft', a.ganz === 1 && a.neu); }
{ // Einzeln üben: Wer nichts tut, bekommt kein Lob; wer steuert, schon
  const nr = RUNDE.schritte.findIndex(x => x.id === 'papi'), probe = e => { const f = neuesFlugzeug('lerche'), flug = new Flug(), G = new Gefuehrt(RUNDE, { ab: nr, nur: true }); G.beginne(f, flug); f.gas = G.neuesGas; G.weiter(f);
    for (let t = 0; t < 100 && G.zustand === 'flug'; t += TAKT) { schritt(f, mitHilfe(e, f, 'leicht', TAKT, true), TAKT, { wind: () => [0, 0, 0], boden: bodenHoehe }); flug.schritt(f, TAKT); G.schritt(f, TAKT, e); } return G; };
  const lahm = probe({ hoehe: 0, quer: 0, seite: 0, gas: RUNDE.schritte[nr].lage.gas, bremse: 0 }); ok('Einzeln üben ohne eigenes Zutun: kein Lob', lahm.vonAllein && !lahm.noten.papi, JSON.stringify([lahm.zustand, lahm.noten])); }
console.log(schlecht ? `\n${schlecht} Fehler.` : '\nAlles in Ordnung.'); process.exit(schlecht ? 1 : 0);
