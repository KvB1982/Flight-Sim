// Prüft Stufe 5 „Wetter und Instrumente“:  node tools/ils.mjs   (mit `laut` zeigt es den Verlauf der Anflüge)
// - ILS: Nadeln zeigen in die richtige Richtung, Gleitweg 3°, alle ILS-Anflüge frei von Gelände
// - ein künstlicher Pilot fliegt den ILS-Anflug in den Wolken VON HAND nur nach den Nadeln (mit Schrecksekunde) bis zum Minimum:
//   Bahn in Sicht = landen, sonst durchstarten. Dazu Wind, „Echt“ und eine Landung ohne Sicht (gibt 0 Sterne).
// - der Autopilot „Anflug“ fängt Landekurs und Gleitweg und gibt bei 200 ft ab
// - Wetter: Sichtflug-Regel, Wolkendecke, Wetteransage
import { neuesFlugzeug, setze, schritt, TAKT, KN } from '../js/physik.js';
import { FT, GRAD } from '../js/flugzeuge.js';
import { mitHilfe } from '../js/hilfen.js';
import { neueLuft, WETTER } from '../js/atmosphaere.js';
import { Autopilot } from '../js/autopilot.js';
import { STARTS } from '../js/starts.js';
import { PLAETZE, bahnKurs, platzLokal } from '../js/region.js';
import { bodenHoehe } from '../js/platz.js';
import { ILS_LISTE, ilsVon, ilsMessen, Ils, MINIMUM, STABIL, NM, GLEITWEG, GS_PUNKT } from '../js/ils.js';
import { wolkenDecke, sichtflug, bahnInSicht, wetterAnsage, inWolke, ZEITEN } from '../js/wetter.js';

const laut = process.argv.includes('laut');
let schlecht = 0;
const pruefe = (name, ok, mehr = '') => { if (!ok) schlecht++; console.log(`${ok ? '  ok ' : 'FALSCH'}  ${name}${mehr ? '   ' + mehr : ''}`); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wickel = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const kurz = x => x.toFixed(2);

// ---------------------------------------------------------------- 1. Geometrie
console.log('ILS: Nadeln und Gleitweg');
{
  const I = ilsVon('lerchenfeld', 0), P = I.P;
  const auf = d => [P.x + Math.sin(P.kurs) * d, P.hoehe + (d + P.zielpunkt) * Math.tan(GLEITWEG), P.z - Math.cos(P.kurs) * d];   // d Meter vor der Schwelle, genau auf dem Gleitweg
  const m = ilsMessen(I, auf(3 * NM));
  pruefe('auf Landekurs und Gleitweg zeigen beide Nadeln die Mitte', Math.abs(m.loc) < 0.05 && Math.abs(m.gs) < 0.05, `loc ${kurz(m.loc)}, gs ${kurz(m.gs)}`);
  pruefe('3 NM vor der Bahn ist der Gleitweg knapp 1000 ft hoch', Math.abs(m.hoch / FT - 1000) < 60, `${Math.round(m.hoch / FT)} ft`);
  // Lerchenfeld 36 zeigt nach Norden (+z). Rechts davon ist Osten = −x.
  const rechts = auf(3 * NM); rechts[0] -= 200; const hoch = auf(3 * NM); hoch[1] += 60;
  pruefe('rechts vom Landekurs: loc positiv (Nadel liegt links)', ilsMessen(I, rechts).loc > 0.5, kurz(ilsMessen(I, rechts).loc));
  pruefe('über dem Gleitweg: gs positiv (Nadel liegt unten)', ilsMessen(I, hoch).gs > 0.5, kurz(ilsMessen(I, hoch).gs));
  const hinten = auf(3 * NM); hinten[2] = P.z + 3000;
  pruefe('hinter dem Sender kommt kein Signal an (rote Fahne)', !ilsMessen(I, [P.x, 500, P.z + P.lang + 2000]).locDa);
  pruefe('weit weg (25 NM) auch nicht', !ilsMessen(I, auf(25 * NM)).locDa);
  pruefe('jedes ILS hat eine eigene Frequenz', new Set(ILS_LISTE.map(I => I.freq)).size === ILS_LISTE.length, `${ILS_LISTE.length} ILS`);
  pruefe('der Landekurs ist die Richtung der Bahn', ILS_LISTE.every(I => Math.abs(wickel(I.kurs - bahnKurs(I.P, I.ende))) < 1e-6));
  // Gelände unter dem Gleitweg: von 10 NM bis zur Schwelle mindestens 300 ft Luft darunter
  const eng = [];
  for (const I of ILS_LISTE) {
    let knapp = Infinity;
    for (let d = 2 * NM; d <= 10 * NM; d += 100) {          // ab 2 NM (dort ist der Gleitweg gut 600 ft hoch)
      const k = I.kurs, x = I.P.x, z = I.P.z, L = I.ende ? I.P.lang : 0;
      // Schwelle der Bahn in Anflugrichtung, d Meter davor
      const sx = x - Math.sin(I.P.kurs) * L, sz = z + Math.cos(I.P.kurs) * L, px = sx + Math.sin(k) * d, pz = sz - Math.cos(k) * d;
      const m = ilsMessen(I, [px, 0, pz]);
      knapp = Math.min(knapp, (m.sollHoch + I.P.hoehe - bodenHoehe(px, pz)) / FT);
    }
    if (knapp < 300) eng.push(`${I.name} ${Math.round(knapp)} ft`);
  }
  pruefe('unter jedem Gleitweg mindestens 300 ft frei (2 bis 10 NM)', !eng.length, eng.join(', '));
}

// ---------------------------------------------------------------- 2. Wetter
console.log('\nWetter');
{
  pruefe('ruhiges Wetter: Sichtflug erlaubt', sichtflug(WETTER.ruhig).erlaubt);
  pruefe('Bewölkt (Decke 2500 ft, 10 km): Sichtflug erlaubt', sichtflug(WETTER.wolken).erlaubt);
  pruefe('Tiefe Wolken (600 ft): Sichtflug nicht erlaubt', !sichtflug(WETTER.tief).erlaubt, sichtflug(WETTER.tief).grund);
  pruefe('Hochnebel (300 ft, 1,5 km): Sichtflug nicht erlaubt', !sichtflug(WETTER.nebel).erlaubt, sichtflug(WETTER.nebel).grund);
  const D = wolkenDecke(WETTER.nebel, 0);
  pruefe('Hochnebel: Wolken von 300 ft bis 3000 ft über dem Platz', Math.abs(D.unten / FT - 300) < 1 && D.oben / FT > 2500, `${Math.round(D.unten / FT)}–${Math.round(D.oben / FT)} ft`);
  pruefe('Start „ILS-Anflug in Wolken“ beginnt in der Wolke', inWolke(STARTS.ils.lage.hoehe, D));
  pruefe('unter den Wolken, 1 km vor der Bahn: Bahn in Sicht', bahnInSicht(70, 1000, WETTER.nebel, D));
  pruefe('in der Wolke: keine Bahn', !bahnInSicht(200, 1000, WETTER.nebel, D));
  pruefe('ohne Wolkendecke gibt es keine', wolkenDecke(WETTER.ruhig) === null);
  const a = wetterAnsage(PLAETZE[0], WETTER.nebel, 'nacht', { ils: ilsVon('lerchenfeld', 0), bahn: '36' });
  pruefe('Wetteransage nennt Wind, Sicht, Wolken, ILS und Sichtflug-Regel', /Wind still/.test(a) && /Sicht 1,5 km/.test(a) && /bedeckt 300 Fuß/.test(a) && /ILS-Anflug 36/.test(a) && /nicht erlaubt/.test(a));
  if (laut) console.log('        ' + a);
  pruefe('drei Tageszeiten', Object.keys(ZEITEN).join() === 'tag,abend,nacht');
}

// ---------------------------------------------------------------- 3. von Hand nach den Nadeln
// Der künstliche Pilot sieht nur, was die Instrumente zeigen: ILS-Nadeln, Kurs, Fahrtmesser, Variometer, Höhe über der Bahn.
// Er sieht alles verzug Sekunden zu spät. Querruder und Höhenruder fliegt er selbst, das Gas für das Tempo.
function anflug({ wetter = 'nebel', hilfe = 'mittel', verzug = 0.3, mitAp = false, landetBlind = false, lage = STARTS.ils.lage, decke = null } = {}) {
  const w = typeof wetter === 'string' ? WETTER[wetter] : wetter, luft = neueLuft(w), welt = { wind: (p, t) => luft.wind(p, t), boden: bodenHoehe };
  const D = decke || wolkenDecke(w, 0);
  const f = neuesFlugzeug('lerche'); setze(f, { ...lage, boden: 0 });
  const I = ilsVon(...STARTS.ils.ils), ils = new Ils(); ils.waehle(I);
  const ap = new Autopilot(); ap.ils = ils;
  const e = { hoehe: 0, quer: 0, seite: 0, gas: lage.gas, bremse: 0 };
  let iK = 0, iH = 0, gas = 0, phase = 'eben', erg = null, alt = [], vSoll = 80 * KN, t = 0;
  const y0 = lage.hoehe, verlauf = [], mess = { wolkeAus: null, minimum: null };
  if (mitAp) { ils.schritt(f, () => false, false); ap.schalte('anflug', f); ap.schalte('tempo', f); }
  for (; t < 900 && !f.bruch && !erg; t += 1 / 60) {
    // was der Pilot sieht (zu spät)
    alt.push({ m: ils.m || ilsMessen(I, f.p), kurs: f.spur ?? f.kurs, steig: f.steig, ias: f.ias, roll: f.roll, p: f.w[2], nick: f.nick, qq: -f.w[0], y: f.p[1] });
    if (alt.length > Math.round(verzug * 60) + 1) alt.shift();
    const s = alt[0], m = s.m;
    if (!mitAp || !ap.an.anflug) {
      // seitlich: auf den Landekurs zu, je weiter daneben, desto schräger; was der Wind versetzt, lernt er dazu (iK)
      iK = clamp(iK - m.loc * 0.4 * GRAD / 60, -12 * GRAD, 12 * GRAD);
      const soll = I.kurs + iK - clamp(m.loc * 9 * GRAD, -30 * GRAD, 30 * GRAD);
      const roll = clamp(1.3 * wickel(soll - s.kurs), -18 * GRAD, 18 * GRAD);
      e.quer = clamp(2.5 * (roll - s.roll) - 0.6 * s.p, -1, 1);
      // senkrecht: erst Höhe halten, ab „Gleitweg kommt“ sinken wie der Gleitweg, dazu die Nadel
      if (phase === 'eben' && m.gsDa && m.gs > -0.4) phase = 'sinken';
      // Soll-Steigen: eben = Höhe halten; auf dem Gleitweg = so schnell sinken wie der Gleitweg, plus die Nadel
      // (ein Punkt ist weit weg viele Meter, nah an der Bahn wenige – deshalb rechnet er die Nadel in Meter um, wie mit der Entfernungsanzeige)
      const hFehler = phase === 'eben' ? 0 : m.gs * GS_PUNKT * Math.max(300, m.weit + I.P.zielpunkt);
      const steigSoll = phase === 'eben' ? clamp((y0 - s.y) * 0.25, -3, 3) : -s.ias * Math.tan(GLEITWEG) - clamp(hFehler * 0.06, -2.5, 2.5);
      // Nase: ein Stück Nase je m/s Fehler, dazu langsam nachlernen (iH)
      iH = clamp(iH + (steigSoll - s.steig) * 0.004 / 60, -0.15, 0.2);
      e.hoehe = clamp(3 * (clamp(0.02 * (steigSoll - s.steig) + iH, -0.2, 0.25) - s.nick) - 0.9 * s.qq, -1, 1);
      // Tempo mit dem Gas: Grundstellung (eben 0,76, auf dem Gleitweg 0,54, mit 20° Klappen 0,6), dazu nachstellen
      const gasGrund = phase === 'eben' ? 0.76 : f.klappenStufe >= 2 ? 0.6 : 0.54;
      gas = clamp(gas + (vSoll - s.ias) / KN * 0.01 / 60, -0.3, 0.3); e.gas = clamp(gasGrund + gas + (vSoll - s.ias) / KN * 0.02, 0, 1);
    }
    // 500 ft über der Bahn: Klappen 20°, 70 kn
    if (ils.m && ils.m.hoch < 500 * FT && f.klappenStufe < 2 && phase !== 'durch') { f.klappenStufe = 2; vSoll = 70 * KN; }
    // Minimum: Bahn in Sicht = weiter, sonst durchstarten
    if (ils.a.minimum && phase === 'sinken') phase = ils.a.sicht || landetBlind ? 'landen' : 'durch';
    if (phase === 'landen' && ils.m) {
      // Bahn in Sicht: jetzt nach draußen fliegen – Mittellinie, Gleitweg bis 30 ft, dann ausschweben
      if (f.hoeheGrund < 9) { e.gas = 0; const sinkSoll = -Math.max(0.5, f.hoeheGrund * 0.25); e.hoehe = clamp(3.5 * (clamp(0.05 * (sinkSoll - f.steig) + 0.08, -0.1, 0.25) - f.nick) - 0.9 * -f.w[0], -1, 1); }
      if (f.amBoden) { e.gas = 0; e.bremse = 0.6; e.hoehe = 0; }
    }
    if (phase === 'durch') { e.gas = 1; e.hoehe = clamp(3.5 * (8 * GRAD - f.nick) - 0.9 * -f.w[0], -1, 1); if (f.steig > 1 && f.klappenStufe > 1) f.klappenStufe = 1; }
    ap.pruefe(f, e, 1 / 60);
    for (let i = 0; i < 2; i++) schritt(f, mitHilfe(ap.steuer(f, e, TAKT, hilfe), f, hilfe, TAKT, true), TAKT, welt);
    ap.fertig(e);
    const r = ils.schritt(f, weit => bahnInSicht(f.p[1], weit, w, D), !!ap.an.anflug);
    if (r) erg = r;
    if (D && mess.wolkeAus === null && f.p[1] < D.unten) mess.wolkeAus = ils.m ? ils.m.hoch / FT : null;
    if (ils.a.minimum && !mess.minimum) mess.minimum = { loc: ils.m.loc, gs: ils.m.gs, quer: ils.m.quer, sicht: ils.a.sicht, ias: f.ias / KN };
    if (laut && Math.round(t * 60) % 600 === 0 && ils.m) verlauf.push(`t ${t.toFixed(0)} s  ${Math.round(ils.m.hoch / FT)} ft  loc ${kurz(ils.m.loc)}  gs ${ils.m.gsDa ? kurz(ils.m.gs) : '—'}  ${(f.ias / KN).toFixed(0)} kn  ${phase}${ap.aktiv ? '  AP ' + ap.stand().filter(x => x.an).map(x => x.name + ':' + x.text).join(',') : ''}`);
    // nach der Landung ausrollen lassen, bis die Bewertung kommt
  }
  if (laut) console.log(verlauf.map(z => '        ' + z).join('\n'));
  const lage2 = platzLokal(I.P, f.p[0], f.p[2]);
  return { f, ils, erg, mess, quer: lage2 ? lage2[0] : null, t, ap };
}

console.log('\nILS-Anflug von Hand in den Wolken (Hochnebel, Schrecksekunde 0,3 s)');
{
  const r = anflug();
  pruefe('Anflug bewertet', !!r.erg, r.erg ? r.erg.text : `nach ${r.t.toFixed(0)} s nichts`);
  pruefe('kein Bruch', !r.f.bruch, r.f.bruch || '');
  pruefe('stabil: nie mehr als 1 Punkt daneben (1000 ft bis Minimum)', r.ils.a.maxLoc <= STABIL && r.ils.a.maxGs <= STABIL, `Landekurs ${kurz(r.ils.a.maxLoc)}, Gleitweg ${kurz(r.ils.a.maxGs)}`);
  pruefe('aus den Wolken unter 400 ft, beim Minimum die Bahn in Sicht', r.mess.wolkeAus < 400 && r.mess.minimum && r.mess.minimum.sicht, `Wolken aus bei ${Math.round(r.mess.wolkeAus)} ft`);
  pruefe('gelandet mit drei Sternen', r.erg && r.erg.wie === 'gelandet' && r.erg.sterne === 3);
  pruefe('auf der Bahn aufgesetzt (höchstens 8 m neben der Mitte)', r.f.amBoden && Math.abs(r.f.ereignisse[0] ? r.ils.m.quer : 99) < 8, `${r.ils.m.quer.toFixed(1)} m`);
}
console.log('\nVon Hand mit Seitenwind (tiefe Wolken, 8 kn aus 350°), Hilfe „Echt“, Schrecksekunde 0,4 s');
{
  const r = anflug({ wetter: 'tief', hilfe: 'echt', verzug: 0.4 });
  pruefe('Anflug bewertet, kein Bruch', !!r.erg && !r.f.bruch, r.erg ? r.erg.text : r.f.bruch || '');
  pruefe('höchstens 1 Punkt daneben', r.ils.a.maxLoc <= STABIL && r.ils.a.maxGs <= STABIL, `Landekurs ${kurz(r.ils.a.maxLoc)}, Gleitweg ${kurz(r.ils.a.maxGs)}`);
  pruefe('gelandet', r.erg && r.erg.wie === 'gelandet');
}
console.log('\nWolken bis zum Boden (Decke 100 ft, Sicht 600 m): beim Minimum keine Bahn');
{
  const zu = { ...WETTER.nebel, decke: 100, sicht: 600 };
  const r = anflug({ wetter: zu });
  pruefe('beim Minimum keine Bahn in Sicht', r.mess.minimum && r.mess.minimum.sicht === false);
  pruefe('durchgestartet und richtig bewertet', r.erg && r.erg.wie === 'durchgestartet' && r.erg.sterne >= 2 && /Richtig durchgestartet/.test(r.erg.text), r.erg ? r.erg.text : '');
  const b = anflug({ wetter: zu, landetBlind: true });
  pruefe('wer trotzdem landet, bekommt 0 Sterne', b.erg && b.erg.wie === 'gelandet' && b.erg.sterne === 0, b.erg ? b.erg.text : (b.f.bruch || ''));
}
console.log('\nAutopilot „Anflug“ (dann von Hand landen)');
{
  const r = anflug({ mitAp: true });
  pruefe('Autopilot hat Landekurs und Gleitweg gefangen und bis zum Minimum geflogen', r.ils.a.ap && r.mess.minimum, r.mess.minimum ? `beim Minimum loc ${kurz(r.mess.minimum.loc)}, gs ${kurz(r.mess.minimum.gs)}` : '');
  pruefe('dabei höchstens 1 Punkt daneben', r.ils.a.maxLoc <= STABIL && r.ils.a.maxGs <= STABIL, `Landekurs ${kurz(r.ils.a.maxLoc)}, Gleitweg ${kurz(r.ils.a.maxGs)}`);
  pruefe('unter 200 ft ist er aus', !r.ap.aktiv);
  pruefe('mit Autopilot höchstens zwei Sterne', r.erg && r.erg.sterne <= 2 && r.erg.sterne >= 1, r.erg ? r.erg.text : '');
  // ohne ILS lässt er sich nicht einschalten
  const f = neuesFlugzeug('lerche'); setze(f, { ...STARTS.ils.lage, boden: 0 }); const ap = new Autopilot(); ap.ils = new Ils(); ap.schalte('anflug', f);
  pruefe('ohne eingestelltes ILS geht „Anflug“ nicht', !ap.an.anflug);
}

console.log(schlecht ? `\n${schlecht} Prüfungen FALSCH.` : '\nAlles in Ordnung.');
process.exit(schlecht ? 1 : 0);
