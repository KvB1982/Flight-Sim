// Misst den Bussard 36 (oder den Habicht 58) nach (js/flugzeuge.js):  node tools/bussard.mjs  [habicht]  [trimm]
// Dasselbe wie tools/flugtest.mjs für die Lerche, nur kürzer. Mit „trimm“ sucht es Trimmung und Gas für sprung.js und die Starts.
import { neuesFlugzeug, setze, schritt, masse, KN, TAKT, abrissTempo } from '../js/physik.js';
import { FLUGZEUGE, FT } from '../js/flugzeuge.js';
import { mitHilfe } from '../js/hilfen.js';
import { Flug } from '../js/flug.js';
import { Pilot, ruhig, GRAD } from './pilot.mjs';

const art = process.argv.includes('habicht') ? 'habicht' : 'bussard', T = FLUGZEUGE[art], zwei = !!T.motoren; let schlecht = 0;
// Was erwartet wird: Tempi zum Fliegen (kn) und Grenzen je Muster
const W = { bussard: { end: 79, luft: 140, abriss: [53, 60, 42, 50], lauf: [280, 520], steig: [850, 1350], reise: [128, 150], raus: [100, 128], max: [158, 185], steht: [300, 900], trimm: -0.33, gas: 0.6 },
  habicht: { end: 93, luft: 165, abriss: [60, 70, 48, 60], lauf: [350, 650], steig: [1100, 1750], reise: [150, 176], raus: [115, 150], max: [180, 206], steht: [350, 1000], trimm: -0.33, gas: 0.6 } }[art], ss = T.reise.steigTempo;
const pruefe = (name, wert, a, b, einheit = '') => { const gut = wert >= a && wert <= b; if (!gut) schlecht++; console.log(`${gut ? '  ok ' : 'FALSCH'}  ${name.padEnd(52)} ${wert.toFixed(wert < 10 ? 2 : 0)} ${einheit}   (${a} bis ${b})`); };
const neu = (o, sprit = 120) => { const f = neuesFlugzeug(art, { sprit }); setze(f, o); return f; };

if (process.argv.includes('trimm')) {
  const suche = (name, kn, klappen, bahnGrad, gasFest, raus) => {
    const f = neu({ hoehe: 1200, tempo: kn * KN, klappen, bahn: bahnGrad * GRAD, gas: gasFest ?? 0.5, fahrwerk: raus }), p = new Pilot(f, ruhig, { hilfe: 'echt' }); let ig = gasFest ?? 0.5;
    p.flieg(150, (s, dt) => { p.tempoMitNase(s, kn * KN, dt); p.flaeche(s, 0); p.e.seite = Math.max(-1, Math.min(1, 2.2 * f.schiebe));
      if (gasFest === undefined) ig = Math.max(0, Math.min(1, ig + (kn * KN * Math.sin(bahnGrad * GRAD) - s.steig) * 0.02 * dt)); p.e.gas = ig; f.trimm = Math.max(-1, Math.min(1, f.trimm + p.e.hoehe * 1.2 * dt)); });
    console.log(`${name.padEnd(36)} trimm ${f.trimm.toFixed(2)}  gas ${ig.toFixed(2)}  nick ${(f.nick / GRAD).toFixed(1)}°  steig ${(f.steig / FT * 60).toFixed(0)} ft/min  ${(f.ias / KN).toFixed(0)} kn ${f.bruch || ''}`);
  };
  const v = kn => Math.round(kn * T.tempoMal), S = (name, kn, ...r) => suche(`${name} ${kn} kn`, kn, ...r);
  S('Steigflug Vollgas', ss, 0, 4, 1, false); S('Reise', T.reise.tempo, 0, 0, undefined, false); S('Sinkflug 2,2°', T.reise.tempo, 0, -2.2, undefined, false); S('Gegenanflug, Räder raus', v(85), 0, 0, undefined, true);
  S('Sinken Klappen 10', v(75), 1, -2.5, undefined, true); S('Queranflug Klappen 20', v(70), 2, -3, undefined, true); S('Endanflug Klappen 30', v(65), 3, -3, undefined, true); process.exit(0);
}
console.log(`${T.name}: ${Math.round(masse(neu({})))} kg`);
{ // Abriss: langsam werden, Leerlauf
  for (const kl of [0, 3]) { const f = neu({ hoehe: 1000, tempo: W.end * KN, klappen: kl, fahrwerk: kl > 0 }), p = new Pilot(f, ruhig, { hilfe: 'mittel' }); let min = 999; p.flieg(60, s => { p.e.gas = 0; p.flaeche(s, 0); p.nase(s, Math.min(0.3, 0.05 + (W.end * KN - s.ias) * 0.02)); min = Math.min(min, f.ias / KN); return f.abriss < 0.4; }); pruefe(`Abriss mit Klappen ${T.klappen[kl]}°`, min, kl ? W.abriss[2] : W.abriss[0], kl ? W.abriss[3] : W.abriss[1], 'kn'); }
}
{ // Start: Vollgas, bei 68 kn ziehen, Räder rein
  const f = neu({ trimm: -0.3 }), p = new Pilot(f, ruhig, { hilfe: 'mittel' }); let lauf = 0, h = 0, t0 = 0;
  p.flieg(120, (s, dt, t) => { p.e.gas = 1; p.flaeche(s, 0); if (f.amBoden && Math.round(t / TAKT) % 240 === 0) p.log.push(`${t.toFixed(0)} s ${(f.ias / KN).toFixed(0)} kn z ${f.p[2].toFixed(0)} x ${f.p[0].toFixed(1)} Nase ${(f.nick / GRAD).toFixed(1)}`); if (f.amBoden) { if (!p.oben) lauf = f.p[2]; p.e.seite = Math.max(-1, Math.min(1, 0.06 * s.x - 1.6 * p.f.kurs * (p.f.kurs < 3 ? 1 : 0) + (p.f.kurs > 3 ? 1.6 * (2 * Math.PI - p.f.kurs) : 0) - 0.5 * f.wende)); if (f.ias > T.v.abheben * KN) p.nase(s, 8 * GRAD); else p.e.hoehe = 0; }
    else { p.oben = true; p.e.seite = 0; if (f.hoeheGrund > 15) f.fahrwerkRaus = false; p.tempoMitNase(s, ss * KN, dt); p.kurs(s, 0, 15); if (t > 50 && !t0) { t0 = t; h = f.p[1]; } } return t < (t0 || 999) + 40; });
  if (process.argv.includes('laut')) console.log(p.log.join('\n')); pruefe('Startlauf', lauf, ...W.lauf, 'm'); pruefe(`Steigen mit ${ss} kn, Räder drin`, (f.p[1] - h) / FT / 40 * 60, ...W.steig, 'ft/min');
}
for (const [name, gas, raus, a, b] of [['Reise mit 80 % Gas, Räder drin', 0.8, false, ...W.reise], ['Reise mit 80 % Gas, Räder draußen', 0.8, true, ...W.raus], ['Höchsttempo', 1, false, ...W.max]]) {
  const f = neu({ hoehe: 600, tempo: (W.luft - 10) * KN, gas, fahrwerk: raus }), p = new Pilot(f, ruhig, { hilfe: 'mittel' }); f.fahrwerkRaus = raus; p.flieg(150, (s, dt) => { p.e.gas = gas; p.hoeheMitNase(s, 600, dt); p.flaeche(s, 0); }); pruefe(name, f.ias / KN, a, b, 'kn');
}
{ // Landung mit 3°
  for (const raus of [true, false]) { const f = neu({ z: -2500, hoehe: 2500 * Math.tan(3 * GRAD) + 110 * 0.0524 + 1.2, tempo: (W.end + 1) * KN, bahn: -3 * GRAD, klappen: 3, trimm: W.trimm, gas: W.gas }), p = new Pilot(f, ruhig, { hilfe: 'leicht' }), flug = new Flug(); f.fahrwerkRaus = raus; let ig = 0.5;
    p.flieg(120, (s, dt) => { flug.schritt(f, dt); if (f.amBoden) { p.e.gas = 0; p.e.hoehe = 0; p.e.bremse = f.ias < T.v.abriss * KN ? 0.8 : 0; return f.grund > 0.5; } const hg = s.y - 1.22; p.kurs(s, Math.max(-0.3, Math.min(0.3, 0.012 * s.x)), 15);
      if (hg > 3.5) { p.tempoMitNase(s, W.end * KN, dt); const fehl = ((110 - s.z) * Math.tan(3 * GRAD) - hg) * 0.12 - f.grund * Math.tan(3 * GRAD) - s.steig; ig = Math.max(0, Math.min(1, ig + fehl * 0.012 * dt)); p.e.gas = Math.max(0, Math.min(1, ig + 0.05 * fehl)); } else { p.e.gas = 0; p.nase(s, (0.5 + (3.5 - hg) * 1.7) * GRAD); } });
    if (raus) { pruefe('Landung: Sterne', flug.note ? flug.note.sterne : 0, 4, 5); pruefe('  steht nach', f.p[2], ...W.steht, 'm'); } else pruefe('Ohne Fahrwerk: Bauchlandung', f.bruch === 'Bauch' ? 1 : 0, 1, 1); }
}
{ // losgelassen ruhig (Hilfe „leicht“), und nicht zu nervös: 30° Schräglage in vernünftiger Zeit
  const f = neu({ hoehe: 1000, tempo: W.luft * KN, gas: 0.8, trimm: -0.7 }); let max = 0; for (let t = 0; t < 60; t += TAKT) { schritt(f, mitHilfe({ hoehe: 0, quer: 0, seite: 0, gas: 0.8, bremse: 0 }, f, 'leicht', TAKT), TAKT, ruhig); max = Math.max(max, Math.abs(f.roll) / GRAD); } pruefe('Losgelassen: größte Schräglage in 60 s', max, 0, 6, '°');
  const g = neu({ hoehe: 1000, tempo: W.luft * KN, gas: 0.8, trimm: -0.7 }); let t = 0; while (Math.abs(g.roll) < 30 * GRAD && t < 9) { schritt(g, mitHilfe({ hoehe: 0, quer: 1, seite: 0, gas: 0.8, bremse: 0 }, g, 'mittel', TAKT), TAKT, ruhig); t += TAKT; } pruefe('Voll Querruder bis 30° Schräglage', t, 0.5, 2, 's');
}
if (zwei) { // Ein Motor fällt aus: Mit Segelstellung und eingefahrenen Rädern steigt er noch, ohne kaum; unter vEin reicht das Seitenruder nicht mehr
  const mit = (hilfe, kn, o, tu) => { const f = neu({ hoehe: 800, tempo: kn * KN, gas: 1, bahn: 0 }, 200); f.fahrwerkRaus = !!o.raus; f.fahrwerk = o.raus ? 1 : 0; f.triebwerk = [0, 1]; f.segel = [!!o.segel, false]; const p = new Pilot(f, ruhig, { hilfe }); let h = 0, kurs = 0; p.flieg(70, (s, dt, t) => { p.e.gas = 1; if (tu) tu(p, s, f, dt); else { p.tempoMitNase(s, kn * KN, dt); p.kurs(s, 0, 15); } if (t < 30) h = f.p[1]; kurs = Math.atan2(Math.sin(f.kurs), Math.cos(f.kurs)) / GRAD; }); return { steig: (f.p[1] - h) / FT / 40 * 60, kurs, ias: f.ias / KN, f }; };
  const a = mit('leicht', T.v.vEinSteig, { segel: true }), b = mit('leicht', T.v.vEinSteig, {}), c = mit('leicht', T.v.vEinSteig, { raus: true });
  pruefe('Ein Motor, Segelstellung, Räder drin: Steigen', a.steig, 150, 450, 'ft/min'); pruefe('  Kurs gehalten (Abweichung)', Math.abs(a.kurs), 0, 6, '°'); pruefe('Ein Motor, Propeller dreht mit: Steigen', b.steig, -250, 200, 'ft/min'); pruefe('  dazu Räder draußen', c.steig, -700, -50, 'ft/min');
  // Volles Seitenruder gegen den Zug (Hilfe „echt“): schneller als vEin dreht die Nase zurück, langsamer nicht
  for (const [kn, geht] of [[T.v.vEin + 12, true], [T.v.vEin - 10, false]]) { const f = neu({ hoehe: 800, tempo: kn * KN, gas: 1 }, 200); f.triebwerk = [0, 1]; f.fahrwerkRaus = false; f.fahrwerk = 0; const p = new Pilot(f, ruhig, { hilfe: 'echt' }); let gier = 0; p.flieg(6, (s, dt, t) => { p.e.gas = 1; p.flaeche(s, 0); p.e.seite = 1; p.nase(s, 0.08); f.v[2] *= kn * KN / Math.max(20, f.ias); if (t > 4) gier = f.schiebe / GRAD; }); pruefe(`Volles Seitenruder bei ${kn} kn: ${geht ? 'reicht' : 'reicht nicht'} (Schiebewinkel)`, gier, ...(geht ? [-10, 6] : [10, 40]), '°'); }
}
{ // ein ganzer Überlandflug nach Plan: Zeit und Sprit müssen stimmen
  const { fliege, planAus } = await import('./ueberland.mjs'), x = fliege({ ...planAus(['lerchenfeld', 'o:Landsberg', 'memmingen'], 6500, 120), flugzeug: art });
  pruefe('Überlandflug nach Memmingen: Sterne', x.e.sterne, 4, 5); pruefe('  Zeit im Vergleich zum Plan', x.e.min / x.R.rechnung.zeit * 100, 80, 120, '%'); pruefe('  Sprit im Vergleich zum Plan', x.e.liter / (x.R.rechnung.liter - T.reise.rollen) * 100, 75, 115, '%');
  if (x.e.sterne < 5) console.log('        ' + x.e.zeilen.filter(z => !z.ok).map(z => z.name + ': ' + z.text).join('\n        '));
}
console.log(schlecht ? `\n${schlecht} Werte daneben.` : '\nAlles im Rahmen.'); process.exit(schlecht ? 1 : 0);
