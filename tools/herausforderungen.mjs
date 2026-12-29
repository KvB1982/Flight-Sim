// Flugsimulator – Prüfwerkzeug für die Herausforderungen (Stufe 6):  node tools/herausforderungen.mjs  [laut] [nur=ziellandung]
// 1. Jede Herausforderungen ist vollständig (Texte, drei Ziele, Start über dem Gelände, Platz und ILS gibt es).
// 2. „Beim ersten Versuch nicht“: Wer gar nichts tut (Knüppel los), schafft keine drei Sterne.
// 3. „Mit drei Sternen schaffbar“: Ein künstlicher Pilot mit Schrecksekunde (0,2 s) fliegt jede Herausforderung
//    und muss drei Sterne holen. Er sieht nur, was ein Mensch auch sieht (Instrumente, Bahn, Boden), und drückt die Knöpfe im Notfall-Kasten.
// Der Ablauf eines Bilds ist derselbe wie im Spiel (js/main.js): Pilot → Hilfe → Physik (2 × 1/120 s) → Flug → ILS → Herausforderung.
import { neuesFlugzeug, setze, schritt, TAKT, KN } from '../js/physik.js';
import { FT, GRAD } from '../js/flugzeuge.js';
import { mitHilfe, STUFEN } from '../js/hilfen.js';
import { WETTER } from '../js/atmosphaere.js';
import { bodenHoehe } from '../js/platz.js';
import { NN, PLAETZE, platzVon, bahnKurs, bodenArt, naechsterPlatz } from '../js/region.js';
import { Ils, ilsVon, GLEITWEG, GS_PUNKT } from '../js/ils.js';
import { wolkenDecke, bahnInSicht } from '../js/wetter.js';
import { Flug } from '../js/flug.js';
import { HERAUSFORDERUNGEN, GRUPPEN, Pruefung, ortBei, herausforderungVon } from '../js/herausforderungen.js';

const laut = process.argv.includes('laut'), nur = (process.argv.find(a => a.startsWith('nur=')) || '').slice(4);
let schlecht = 0;
const pruefe = (name, ok, mehr = '') => { if (!ok) schlecht++; console.log(`${ok ? '  ok ' : 'FALSCH'}  ${name}${mehr ? '   ' + mehr : ''}`); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wickel = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const DT = 1 / 60;

// ---------------------------------------------------------------- Bahn als „Rahmen“: laengs (l) = Meter ab der Schwelle, quer (q) = Meter rechts der Mitte
// Für echte Bahnen aus region.js, für eine Notlandung auch für ein Stück Wiese.
function bahnRahmen(P, ende) { const [x, z] = ortBei(P, ende, 0, 0); return { x, z, k: bahnKurs(P, ende), h: P.hoehe, lang: P.lang, zp: P.zielpunkt, P, ende }; }
const lok = (R, x, z) => { const dx = x - R.x, dz = z - R.z, s = Math.sin(R.k), c = Math.cos(R.k); return { l: -dx * s + dz * c, q: -dx * c - dz * s }; };
const welt = (R, l, q) => { const s = Math.sin(R.k), c = Math.cos(R.k); return [R.x - l * s - q * c, R.z + l * c - q * s]; };
const richtungZu = (x, z, zx, zz) => Math.atan2(-(zx - x), zz - z);

// ---------------------------------------------------------------- Ein Flug
// pilot(c) stellt c.e (Ruder), c.klappen(n), c.druecke(id). c hat f, s (was der Pilot sieht, verzögert), pr (Prüfung), merk (Merkzettel)
function fliege(H, pilot, { hilfe = 'mittel', verzug = 0.2 } = {}) {
  const pr = new Pruefung(H), w = pr.wetter(WETTER), luft = pr.luft(WETTER);
  const umwelt = { wind: (p, t) => luft.wind([p[0], p[1] - bodenHoehe(p[0], p[2]), p[2]], t), boden: bodenHoehe };
  const lage = pr.lage, f = neuesFlugzeug(H.flugzeug || 'lerche', H.flugzeug ? { sprit: 200 } : {});
  setze(f, { boden: 0, ...lage }); f.nn = NN;
  if (lage.tempo) { const v = luft.wind(f.p, 0); f.v[0] += v[0]; f.v[2] += v[2]; }
  const heimat = naechsterPlatz(f.p[0], f.p[2]).platz, decke = wolkenDecke(w, heimat.hoehe);
  const ils = new Ils(); if (H.ils) ils.waehle(ilsVon(...H.ils));
  const flug = new Flug();
  if (H.hilfeMin && STUFEN.indexOf(hilfe) < STUFEN.indexOf(H.hilfeMin)) hilfe = H.hilfeMin;
  const e = { hoehe: 0, quer: 0, seite: 0, gas: lage.gas || 0, bremse: 0 };
  const alt = [], c = { f, e, pr, H, merk: {}, ils, w, decke, t: 0,
    klappen: n => { if (!pr.klappenFest) f.klappenStufe = clamp(n, 0, 3); },
    druecke: id => { if (pr.knoepfe().some(k => k.id === id)) pr.druecke(id, f); } };
  const verlauf = [];
  let ilsErg = null;
  for (let t = 0; t < (H.limit || 900) + 10 && !pr.fertig; t += DT) {
    c.t = t;
    alt.push({ ias: f.iasZeigt ?? f.ias, echtIas: f.ias, nick: f.nick, roll: f.roll, kurs: f.kurs, spur: f.spur ?? f.kurs, steig: f.steig, x: f.p[0], y: f.p[1], z: f.p[2], qq: -f.w[0], p: f.w[2], hg: f.hoeheGrund, wende: f.wende, boden: f.amBoden, v: [f.v[0], f.v[2]], m: ils.m });
    if (alt.length > Math.round(verzug / DT) + 1) alt.shift();
    c.s = alt[0];
    if (pilot) pilot(c);
    for (let i = 0; i < 2; i++) schritt(f, mitHilfe(e, f, hilfe, TAKT, true), TAKT, umwelt);
    flug.schritt(f, DT); flug.meldungen.length = 0;
    const r = ils.schritt(f, weit => bahnInSicht(f.p[1], weit, w, decke), false); if (r) ilsErg = r;
    pr.schritt(f, DT, flug, { ilsErg, decke });
    for (const x of pr.meldungen.splice(0)) { c.neu = x; if (laut) verlauf.push(`${t.toFixed(0).padStart(4)} s  [${x.art}] ${x.text}`); }
    if (laut && Math.round(t / DT) % (process.env.TAKTLAUT ? +process.env.TAKTLAUT : 600) === 0) verlauf.push(`${t.toFixed(0).padStart(4)} s  ${(f.ias / KN).toFixed(0)} kn  ${(f.hoeheGrund / FT).toFixed(0)} ft üG  Kurs ${(f.kurs / GRAD).toFixed(0)}  Gas ${e.gas.toFixed(2)}  Kl ${f.klappenStufe}  ${c.merk.phase || ''}`);
  }
  if (!pr.fertig) pr.beende();
  if (laut) console.log(verlauf.map(z => '        ' + z).join('\n'));
  if (laut && pr.m.landung) { const L = pr.m.landung; console.log('        Landung:', JSON.stringify({ art: L.art, platz: L.platz, auf: L.aufIrgend, laengs: L.note?.laengs, quer: L.note?.quer, ende: L.note?.ende })); }
  return { pr, f, e: pr.ergebnis, m: pr.m };
}

// ---------------------------------------------------------------- Bausteine des künstlichen Piloten
const nase = (c, soll) => { c.e.hoehe = clamp(3.5 * (soll - c.s.nick) - 0.9 * c.s.qq, -1, 1); };
const flaeche = (c, soll) => { c.e.quer = clamp(2.5 * (soll - c.s.roll) - 0.6 * c.s.p, -1, 1); };
const kurs = (c, soll, grenze = 25) => flaeche(c, clamp(1.4 * wickel(soll - c.s.spur), -grenze * GRAD, grenze * GRAD));
function tempoMitNase(c, vKn, dt = DT) {
  const M = c.merk, fehl = c.s.ias - vKn * KN;
  M.iV = clamp((M.iV ?? 0) + fehl * 0.004 * dt, -0.3, 0.35); nase(c, clamp(0.02 * fehl + M.iV, -0.3, 0.35));
}
function hoeheMitNase(c, ySoll, dt = DT) {
  const M = c.merk, steigSoll = clamp((ySoll - c.s.y) * 0.25, -5, 5), fehl = steigSoll - c.s.steig;
  M.iH = clamp((M.iH ?? 0) + fehl * 0.006 * dt, -0.25, 0.3); nase(c, clamp(0.03 * fehl + M.iH, -0.25, 0.3));
}
// Höhe mit dem Gas (die Nase hält das Tempo): ySoll = Soll-Höhe, sinkRate = wie schnell die Soll-Höhe fällt (m/s, negativ = sinken)
function hoeheMitGas(c, ySoll, steigGrund = 0, gasGrund = 0.6) {
  const M = c.merk, fehl = (ySoll - c.s.y) * 0.12 + steigGrund - c.s.steig;
  M.ig = clamp((M.ig ?? gasGrund) + fehl * 0.012 * DT, 0, 1); c.e.gas = clamp(M.ig + 0.06 * fehl, 0, 1);
}
// Seitenwind am Boden: wie schnell das Flugzeug quer zur Bahn rutscht (m/s, + = nach rechts)
const querTempo = (R, v) => -v[0] * Math.cos(R.k) - v[1] * Math.sin(R.k);
function amBoden(c, R, bremse = 0.7) {
  const s = c.s, a = lok(R, s.x, s.z), rk = wickel(s.kurs - R.k);
  c.e.gas = 0; c.e.hoehe = 0; c.e.quer = 0;
  const g = c.merk.lenk ?? 1;
  c.e.seite = clamp(g * (-0.06 * a.q - 1.6 * rk - 0.5 * c.f.wende), -1, 1);
  c.e.bremse = s.ias < (c.merk.bremsAb ?? 45) * KN ? bremse : 0;
}

// Anflug und Landung auf eine Bahn (Rahmen R). Von weit weg: erst auf die verlängerte Mittellinie, dann den 3°-Gleitweg herunter.
// o.v = Tempo im Endanflug (kn), o.hHalt = nicht höher als … (m über der Bahn), o.ziel = Aufsetzpunkt (m hinter der Schwelle), o.klappen, o.ohneMotor
function landen(c, R, o = {}) {
  const s = c.s, f = c.f, M = c.merk, a = lok(R, s.x, s.z), hBahn = s.y - R.h, zp = o.ziel ?? R.zp;
  if (M.aufgesetzt || (s.boden && a.l > -50)) { M.aufgesetzt = true; M.phase = 'ausrollen'; return amBoden(c, R, o.bremse ?? 0.7); }
  const tan = Math.tan((o.winkel ?? 3) * GRAD), weit = zp - a.l;
  let soll = Math.max(0, weit) * tan; if (o.hHalt !== undefined) soll = Math.min(soll, o.hHalt);
  // seitlich: auf die Mittellinie zu, je weiter daneben, desto schräger (höchstens 45°); was der Wind versetzt, lernt er dazu (M.iK)
  const nah = a.l > -400;
  M.iK = clamp((M.iK ?? 0) - a.q * (nah ? 0.0004 : 0.0002) * DT, -0.25, 0.25);
  const rel = clamp(-a.q * (nah ? 0.012 : 0.004), -0.75, 0.75);
  const vZiel = (o.v ?? 66) + (hBahn > 120 ? 8 : 0);
  const hf = o.abfang ?? 4.5;
  if (s.hg > hf || a.l < -30) {
    M.phase = 'anflug'; c.e.seite = 0;
    flaeche(c, clamp(1.4 * wickel(R.k + rel - s.spur), -25 * GRAD, 25 * GRAD));
    if (o.klappen !== undefined) c.klappen(typeof o.klappen === 'function' ? o.klappen(a, hBahn, soll) : o.klappen);
    else c.klappen(a.l > -2500 && Math.abs(a.q) < 400 ? (hBahn < 130 ? 3 : 2) : 1);
    tempoMitNase(c, vZiel);
    if (o.ohneMotor) c.e.gas = 0;
    else hoeheMitGas(c, R.h + soll, -f.grund * tan * (weit > 0 ? 1 : 0), 0.5);
  } else {
    // abfangen: Gas raus, Nase langsam hoch, Nase gerade auf die Bahn, die Fläche gegen den Wind
    M.phase = 'abfangen'; c.e.gas = 0;
    nase(c, (0.5 + (hf - s.hg) * 1.6 * 4.5 / hf) * GRAD);
    c.e.seite = clamp(-3 * wickel(s.kurs - R.k), -1, 1);
    flaeche(c, clamp(-0.08 * querTempo(R, s.v) - 0.02 * a.q, -0.25, 0.25));
  }
}

// Eine Strecke abfliegen: Punkte [l, q, h (ft über der Bahn), v (kn), klappen] im Rahmen R; der Pilot schaut 350 m voraus
function strecke(c, R, punkte, o = {}) {
  const M = c.merk, s = c.s, a = lok(R, s.x, s.z);
  if (!M.weg) {      // in Stücke von 25 m zerlegen
    M.weg = [];
    for (let i = 0; i < punkte.length - 1; i++) {
      const [l1, q1, h1, v1, k1] = punkte[i], [l2, q2, h2] = punkte[i + 1], n = Math.max(1, Math.round(Math.hypot(l2 - l1, q2 - q1) / 25));
      for (let j = 0; j < n; j++) M.weg.push({ l: l1 + (l2 - l1) * j / n, q: q1 + (q2 - q1) * j / n, h: (h1 + (h2 - h1) * j / n) * FT, v: v1, k: k1 });
    }
    const z = punkte[punkte.length - 1]; M.weg.push({ l: z[0], q: z[1], h: z[2] * FT, v: z[3], k: z[4] }); M.wi = 0;
  }
  const W = M.weg, d = i => Math.hypot(W[i].l - a.l, W[i].q - a.q);
  while (M.wi < W.length - 1 && d(M.wi + 1) <= d(M.wi) + 0.01) M.wi++;
  const hier = W[M.wi], vorn = W[Math.min(W.length - 1, M.wi + 14)], [vx, vz] = welt(R, vorn.l, vorn.q);
  c.e.seite = 0; kurs(c, richtungZu(s.x, s.z, vx, vz), o.schraeg ?? 28);
  c.klappen(hier.k);
  tempoMitNase(c, hier.v);
  if (o.ohneMotor) c.e.gas = 0;
  else if (s.y - R.h < hier.h - 30) { c.e.gas = 1; c.merk.ig = 0.75; }
  else hoeheMitGas(c, R.h + hier.h, (vorn.h - hier.h) / 350 * s.ias, 0.6);
  return M.wi >= W.length - 2;
}
// Platzrunde links herum ab dem Gegenanflug (ab = Abstand des Gegenanflugs, m), danach landen
function runde(c, R, o = {}) {
  const ab = o.ab ?? 1500, s = c.s, M = c.merk, a = lok(R, s.x, s.z), h = o.hRunde ?? 1000;
  if (!M.final) {
    const pkt = [[a.l, a.q, h, 85, 0], [-150, -ab, h, 85, 0], [-500, -ab, h - 200, 76, 1], [-1300, -ab * 0.92, h - 400, 72, 2], [-1800, -ab * 0.5, h - 520, 70, 2], [-1900, 0, h - 600, 70, 2]];
    const fertig = strecke(c, R, o.punkte || pkt);
    if (fertig || (a.l < -900 && a.l > -2600 && Math.abs(a.q) < 220 && Math.abs(wickel(s.kurs - R.k)) < 35 * GRAD)) M.final = true;
    M.phase = 'runde';
  } else landen(c, R, o);
}
// Starten auf der Bahn R, bis über hoch (ft) gestiegen
function starten(c, R, vSteig = 75) {
  const s = c.s, f = c.f, a = lok(R, s.x, s.z);
  c.e.gas = 1; c.e.bremse = 0; c.merk.phase = 'start';
  if (f.amBoden) { c.e.seite = clamp(-0.06 * a.q - 1.6 * wickel(s.kurs - R.k) - 0.5 * f.wende, -1, 1); c.e.quer = 0; if (s.ias > 55 * KN) nase(c, 8 * GRAD); else c.e.hoehe = 0; }
  else { c.e.seite = 0; tempoMitNase(c, vSteig); kurs(c, R.k - clamp(a.q * 0.004, -0.3, 0.3), 15); }
}
// Gleitflug ohne Motor zu einer Bahn (echt oder Wiese): Kreise drehen, bis die Höhe passt, dann geradeaus hinunter
function gleitLanden(c, R, o = {}) {
  const s = c.s, M = c.merk, a = lok(R, s.x, s.z), hBahn = s.y - R.h, zp = o.ziel ?? R.zp;
  const fl = o.final ?? 900;                            // so weit vor der Schwelle beginnt der gerade Endanflug
  const steil = o.steil ?? 0.085;                       // so steil kann man ohne Motor sicher herunter (mit Klappen noch steiler)
  c.e.gas = 0;
  if (M.aufgesetzt || M.gerade) return landen(c, R, { ohneMotor: true, abfang: 8, v: 64, ziel: zp, klappen: (aa, hb, soll) => hb > soll + 25 ? 3 : hb > soll + 8 ? 2 : hb > soll - 10 ? 1 : 0, winkel: 5 });
  const [fx, fz] = welt(R, -fl, 0), weitF = Math.hypot(fx - s.x, fz - s.z), noetig = (fl + zp) * steil + weitF * 0.09;
  if (M.phase !== 'kreisen' && hBahn > noetig + 140 && weitF < 1500) M.phase = 'kreisen';
  if (M.phase === 'kreisen') {
    // um einen Punkt neben dem Endanflug kreisen (links herum), bis die Höhe reicht – dann auf dem Kreis zum Endanflug
    const [mx, mz] = welt(R, -fl - 400, -350 * (o.seite ?? 1)), r = Math.hypot(s.x - mx, s.z - mz);
    const tangente = richtungZu(s.x, s.z, mx, mz) + (o.seite ?? 1) * (Math.PI / 2 - clamp((r - 350) / 400, -0.6, 0.6));
    kurs(c, tangente, 30); tempoMitNase(c, 65); c.klappen(0);
    const ausgerichtet = Math.abs(wickel(s.kurs - R.k)) < 50 * GRAD && a.l < -fl + 200;
    if (hBahn < (fl + 400 + zp) * steil + (o.reserve ?? 120) && ausgerichtet) { M.phase = 'gerade'; M.gerade = true; }
    return;
  }
  M.phase = 'hin'; c.klappen(0); tempoMitNase(c, 65);
  // zum Anfang des Endanflugs, die letzten Meter schon in Richtung der Bahn
  const ziel = weitF > 500 ? richtungZu(s.x, s.z, fx, fz) : R.k - clamp(a.q * 0.01, -0.6, 0.6);
  kurs(c, ziel, 28);
  if (weitF < 350 || (a.l > -fl - 100 && Math.abs(a.q) < 200)) M.gerade = true;
}
// Eine Wiese für die Notlandung suchen: vor dir (höchstens `breit` Grad zur Seite), 450 m Feld oder Wiese, eben
function wiese(c, { vor = [300, 3000], breit = 60, richtung = null, laenge = 450 } = {}) {
  const s = c.s, f = c.f; let best = null;
  for (let d = vor[0]; d <= vor[1]; d += 100) for (let w = -breit; w <= breit; w += 10) {
    const k = s.kurs + w * GRAD, x = s.x - Math.sin(k) * d, z = s.z + Math.cos(k) * d;
    const lk = richtung ?? k;
    let gut = true, hmin = Infinity, hmax = -Infinity;
    for (let l = -150; l <= laenge && gut; l += 30) {
      const px = x - Math.sin(lk) * l, pz = z + Math.cos(lk) * l, art = bodenArt(px, pz), h = bodenHoehe(px, pz);
      if (l >= 0 && art !== 'feld' && art !== 'alm') gut = false;
      hmin = Math.min(hmin, h); hmax = Math.max(hmax, h);
    }
    if (!gut || hmax - hmin > 6) continue;
    const kosten = Math.abs(w) * 8 + d * 0.1;
    if (!best || kosten < best.kosten) best = { x, z, k: lk, h: bodenHoehe(x, z), lang: laenge, zp: 60, kosten };
  }
  return best;
}
// ILS-Anflug nach den Nadeln (wie tools/ils.mjs): Kurs auf den Landekurs, ab „Gleitweg kommt“ sinken, beim Minimum landen oder durchstarten
function ilsFliegen(c) {
  const s = c.s, M = c.merk, f = c.f, I = c.ils.I, m = s.m || (c.ils.m);
  if (!m) return;
  M.y0 ??= s.y; M.vSoll ??= 80; M.ils ??= 'eben';
  const R = bahnRahmen(I.P, I.ende);
  if (M.ils === 'landen' || M.ils === 'unten') {
    if (s.boden || M.ils === 'unten') { M.ils = 'unten'; return amBoden(c, R); }
    if (s.hg < 9) { c.e.gas = 0; const sinkSoll = -Math.max(0.5, s.hg * 0.25); c.e.hoehe = clamp(3.5 * (clamp(0.05 * (sinkSoll - s.steig) + 0.08, -0.1, 0.25) - s.nick) - 0.9 * s.qq, -1, 1); c.e.seite = clamp(-3 * wickel(s.kurs - R.k), -1, 1); flaeche(c, clamp(-0.08 * querTempo(R, s.v), -0.2, 0.2)); return; }
  }
  if (M.ils === 'durch') { c.e.gas = 1; nase(c, 8 * GRAD); kurs(c, I.kurs, 10); if (s.steig > 1 && f.klappenStufe > 0 && s.ias > 65 * KN) c.klappen(f.klappenStufe - 1); return; }
  M.iK = clamp((M.iK ?? 0) - m.loc * 0.4 * GRAD * DT, -12 * GRAD, 12 * GRAD);
  const soll = I.kurs + M.iK - clamp(m.loc * 9 * GRAD, -30 * GRAD, 30 * GRAD);
  flaeche(c, clamp(1.3 * wickel(soll - s.spur), -18 * GRAD, 18 * GRAD));
  c.e.seite = 0;
  if (M.ils === 'eben' && m.gsDa && m.gs > -0.4) M.ils = 'sinken';
  const hF = M.ils === 'eben' ? 0 : m.gs * GS_PUNKT * Math.max(300, m.weit + I.P.zielpunkt);
  const steigSoll = M.ils === 'eben' ? clamp((M.y0 - s.y) * 0.25, -3, 3) : -s.ias * Math.tan(GLEITWEG) - clamp(hF * 0.06, -2.5, 2.5);
  M.iH2 = clamp((M.iH2 ?? 0) + (steigSoll - s.steig) * 0.004 * DT, -0.15, 0.2);
  c.e.hoehe = clamp(3 * (clamp(0.02 * (steigSoll - s.steig) + M.iH2, -0.2, 0.25) - s.nick) - 0.9 * s.qq, -1, 1);
  const gasGrund = M.ils === 'eben' ? 0.76 : f.klappenStufe >= 2 ? 0.6 : 0.54;
  M.gI = clamp((M.gI ?? 0) + (M.vSoll * KN - s.ias) / KN * 0.01 * DT, -0.3, 0.3); c.e.gas = clamp(gasGrund + M.gI + (M.vSoll * KN - s.ias) / KN * 0.02, 0, 1);
  if (m.hoch < 500 * FT && f.klappenStufe < 2) { c.klappen(2); M.vSoll = 70; }
  if (c.ils.a.minimum && M.ils === 'sinken') M.ils = c.ils.a.sicht ? 'landen' : 'durch';
}
// Geradeaus und Höhe halten (Reiseflug)
function halten(c, kursSoll, ySoll, gas = 0.85) { c.e.gas = gas; c.e.seite = 0; hoeheMitNase(c, ySoll); kurs(c, kursSoll, 20); }
// Auf eine Meldung reagieren: nach `nach` Sekunden einen Knopf drücken
function reagiere(c, id, nach = 4) { const M = c.merk; if (c.pr.m.warnung !== undefined && M['k_' + id] === undefined) M['k_' + id] = c.t + nach; if (M['k_' + id] !== undefined && c.t >= M['k_' + id] && !M['d_' + id]) { M['d_' + id] = true; c.druecke(id); } }

const B = (id, ende) => bahnRahmen(platzVon(id), ende);
// ---------------------------------------------------------------- Je Herausforderung: was der künstliche Pilot tut
const PILOTEN = {
  ziellandung: c => landen(c, B('lerchenfeld', 0), { v: 62, ziel: 70 }),
  kurzebahn: c => { c.merk.bremsAb = 60; landen(c, B('schleissheim', 0), { v: 64, ziel: 45, klappen: 3, bremse: 1 }); },
  seitenwind: c => landen(c, B('lerchenfeld', 0), { v: 68 }),
  boeen: c => landen(c, B('augsburg', 0), { v: 74 }),
  ohneklappen: c => landen(c, B('lerchenfeld', 0), { v: 74, klappen: 0 }),
  gleitflug: c => { reagiere(c, 'mayday', 6); gleitLanden(c, B('lerchenfeld', 1), { ziel: 250, final: 450 }); },
  dunst: c => landen(c, B('lerchenfeld', 0), { v: 68, hHalt: 1100 * FT }),
  decke: c => ilsFliegen(c),
  scherwind: c => landen(c, B('lerchenfeld', 0), { v: 74 }),
  abend: c => runde(c, B('augsburg', 0), { v: 66 }),
  unterwolken: c => landen(c, B('lerchenfeld', 1), { v: 68, hHalt: 850 * FT }),
  nacht: c => runde(c, B('lerchenfeld', 0), { v: 66 }),
  ilsnuernberg: c => ilsFliegen(c),
  durchstarten: c => ilsFliegen(c),
  fahrtmesser: c => halten(c, c.merk.k0 ??= c.f.kurs, c.merk.y0 ??= c.f.p[1], 0.85),
  lichtmaschine: c => { reagiere(c, 'strom', 5); runde(c, B('lerchenfeld', 0), { v: 66 }); },
  ohlstadt: c => { c.merk.bremsAb = 55; landen(c, B('ohlstadt', 1), { v: 63, ziel: 50, klappen: 3, bremse: 1 }); },
  innsbruck: c => landen(c, B('innsbruck', 1), { v: 70 }),
  koenigsdorf: c => landen(c, B('koenigsdorf', 0), { v: 68 }),
  vogtareuth: c => { c.merk.bremsAb = 55; runde(c, B('vogtareuth', 0), { v: 63, ziel: 50, bremse: 1, klappen: (a, hb) => a.l > -2000 ? 3 : 2 }); },
  steil: c => landen(c, B('lerchenfeld', 0), { v: 68, klappen: 3 }),
  motorstart: c => {
    const M = c.merk, R = B('lerchenfeld', 0);
    if (c.pr.m.warnung === undefined) return starten(c, R, 72);
    reagiere(c, 'mayday', 8);
    if (!M.feld) { M.feld = wiese(c, { vor: [250, 900], breit: 35 }) || { ...wiese(c, { vor: [200, 1200], breit: 45 }) }; M.k0 = c.f.kurs; }
    gleitLanden(c, M.feld, { final: 250, steil: 0.12 });
  },
  einmotorig: c => {
    const M = c.merk, m = c.pr.m, R = B('memmingen', 0), f = c.f;
    if (m.triebwerkAus !== undefined && m.segel === undefined && c.t > m.triebwerkAus + 6) c.druecke('segel' + c.pr.aus[0].i);      // sechs Sekunden zum Erkennen
    if (M.final && lok(R, f.p[0], f.p[2]).l > -5000) f.fahrwerkRaus = true;
    if (M.final) M.bremsAb = 70;
    runde(c, R, { v: 94, ab: 2400, punkte: [[1200, -2400, 1500, 125, 0], [-1500, -2400, 1500, 118, 0], [-4500, -2400, 1300, 110, 0], [-6200, -1500, 1200, 108, 0], [-6400, 0, 1150, 106, 0]], klappen: (a, hb) => a.l > -1200 ? 2 : a.l > -3500 ? 1 : 0 });
  },
  notlandung: c => {
    const M = c.merk;
    if (c.pr.m.warnung === undefined) return halten(c, c.merk.k0 ??= c.f.kurs, c.merk.y0 ??= c.f.p[1]);
    reagiere(c, 'mayday', 8);
    M.feld ??= wiese(c, { vor: [1200, 4000], breit: 120, richtung: 270 * GRAD });
    gleitLanden(c, M.feld, { final: 700 });
  },
  vergaser: c => { halten(c, c.merk.k0 ??= c.f.kurs, c.merk.y0 ??= c.f.p[1], 0.85); if (c.neu && c.merk.warm === undefined) c.merk.warm = c.t + 5; if (c.merk.warm && c.t > c.merk.warm && !c.merk.gedrueckt) { c.merk.gedrueckt = true; c.druecke('vorwaerm'); } },
  reifen: c => { c.merk.bremsAb = 18; c.merk.lenk = 2.5; landen(c, B('lerchenfeld', 0), { v: 64, bremse: 0.5 }); },
  vogel: c => {
    const R = B('lerchenfeld', 0); reagiere(c, 'mayday', 6);
    runde(c, R, { v: 68, ab: 1100, hRunde: 900, punkte: [[2500, 0, 900, 72, 0], [3000, -400, 900, 72, 0], [2700, -1100, 900, 76, 0], [-150, -1100, 900, 80, 0], [-500, -1100, 700, 74, 1], [-1300, -1000, 500, 70, 2], [-1700, -500, 400, 68, 2], [-1800, 0, 380, 68, 2]] });
  },
  oel: c => { reagiere(c, 'mayday', 8); landen(c, B('lerchenfeld', 1), { v: 70, hHalt: 3000 * FT }); },
  steilkurve: c => {
    const M = c.merk; M.y0 ??= c.f.p[1]; c.e.seite = 0;
    if (M.y0 && !c.pr.m.drehFertig) { c.e.gas = 1; flaeche(c, 45 * GRAD); hoeheMitNase(c, M.y0); }
    else { c.e.gas = 0.85; flaeche(c, 0); hoeheMitNase(c, M.y0); }
  },
  abriss: c => {
    const M = c.merk, m = c.pr.m; flaeche(c, 0); c.e.seite = 0;
    if (m.abrissT === undefined) { c.e.gas = 0; c.e.hoehe = Math.min(1, Math.max(0, c.e.hoehe) + 0.25 * DT); }
    else if ((M.ab ??= c.t) && c.t - M.ab < 0.35) { c.e.gas = 1; c.e.hoehe = 0; }
    else { c.e.gas = 1; if (c.s.ias < 62 * KN && !M.fang) nase(c, -4 * GRAD); else { M.fang = true; hoeheMitNase(c, c.f.p[1] + 5); } }
  },
  platzrunde: c => {
    const M = c.merk, R = B('lerchenfeld', 0);
    if (!M.oben) { starten(c, R, 72); if (c.s.hg > 300 * FT) M.oben = true; return; }
    runde(c, R, { v: 66, ab: 1100, hRunde: 700, punkte: [[1500, 0, 600, 72, 0], [1800, -300, 700, 80, 0], [1700, -1100, 700, 85, 0], [-100, -1100, 700, 85, 0], [-400, -1100, 600, 76, 1], [-1000, -1000, 400, 72, 2], [-1300, -500, 330, 70, 2], [-1400, 0, 320, 68, 2]] });
  }
};

// ---------------------------------------------------------------- 1. Vollständig
console.log('Herausforderungen: vollständig');
{
  const H = HERAUSFORDERUNGEN, fehlt = [];
  pruefe('31 Herausforderungen in sechs Gruppen, je Gruppe vier bis sechs', H.length === 31 && GRUPPEN.every(g => { const n = H.filter(h => h.gruppe === g.id).length; return n >= 4 && n <= 6; }), GRUPPEN.map(g => g.name + ' ' + H.filter(h => h.gruppe === g.id).length).join(', '));
  pruefe('jede Kennung nur einmal', new Set(H.map(h => h.id)).size === H.length);
  for (const h of H) {
    if (!h.name || !h.kurz || !h.lage || !h.ziel || !h.tipp || !GRUPPEN.some(g => g.id === h.gruppe)) fehlt.push(h.id + ': Text');
    if (!h.ziele || h.ziele.length !== 3 || h.ziele.some(z => !z.text || typeof z.ok !== 'function' || typeof z.wert !== 'function')) fehlt.push(h.id + ': Ziele');
    if (h.platz && !platzVon(h.platz)) fehlt.push(h.id + ': Platz');
    if (h.ils && !ilsVon(...h.ils)) fehlt.push(h.id + ': ILS');
    if (typeof h.wetter === 'string' && !WETTER[h.wetter]) fehlt.push(h.id + ': Wetter');
    const l = h.start(), boden = bodenHoehe(l.x, l.z);
    if (l.hoehe !== undefined && l.hoehe - boden < 120 * FT) fehlt.push(`${h.id}: Start nur ${Math.round((l.hoehe - boden) / FT)} ft über dem Boden`);
    if (l.hoehe === undefined && Math.abs(boden - (l.boden ?? 0)) > 3) fehlt.push(`${h.id}: Start am Boden passt nicht zum Gelände`);
    for (const z of h.ziele) { try { z.wert(new Pruefung(h).m); } catch (e) { fehlt.push(h.id + ': Wert ohne Flug geht nicht (' + e.message + ')'); } }
  }
  pruefe('Texte, drei Ziele, Platz, ILS, Wetter, Start über dem Gelände', !fehlt.length, fehlt.join(' | '));
}

// ---------------------------------------------------------------- 2. und 3. fliegen
console.log('\nNichts tun (Knüppel los) und der künstliche Pilot (Schrecksekunde 0,2 s, Hilfe „mittel“)');
for (const h of HERAUSFORDERUNGEN) {
  if (nur && h.id !== nur) continue;
  const los = fliege(h, c => { c.e.hoehe = 0; c.e.quer = 0; c.e.seite = 0; });
  const p = PILOTEN[h.id] ? fliege(h, PILOTEN[h.id]) : null;
  const zeile = r => `${'★'.repeat(r.e.sterne)}${'☆'.repeat(3 - r.e.sterne)}`;
  const warum = r => r.e.ziele.map(z => (z.ok ? '✓' : '✗') + ' ' + z.wert).join(' · ') + (r.e.bruch ? ' · BRUCH ' + r.e.bruch : '');
  pruefe(`${h.name.padEnd(28)} los: ${zeile(los)}  Pilot: ${p ? zeile(p) : '—'}  ${p ? Math.round(p.e.zeit) + ' s' : ''}`, los.e.sterne < 3 && p && p.e.sterne === 3, p ? warum(p) : 'kein Pilot');
}

console.log(schlecht ? `\n${schlecht} Prüfungen FALSCH.` : '\nAlles in Ordnung.');
process.exit(schlecht ? 1 : 0);
