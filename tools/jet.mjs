// Prüft den Jet Kranich 320 mit Flugcomputer und automatischer Landung:  node tools/jet.mjs  [laut]
// Ein künstlicher Pilot startet von Hand, schaltet in 1500 Fuß den Flugcomputer ein und bewegt danach nur noch Klappen und Räder. Landen muss der Jet selbst.
import { neuesFlugzeug, setze, schritt, TAKT } from '../js/physik.js';
import { FLUGZEUGE, KN, FT, GRAD } from '../js/flugzeuge.js';
import { WETTER, neueLuft } from '../js/atmosphaere.js';
import { punktVon } from '../js/navigation.js';
import { flugplan } from '../js/flugplan.js';
import { bahnKurs, bahnLage, NN } from '../js/region.js';
import { Reise } from '../js/ueberland.js';
import { Flug } from '../js/flug.js';
import { Ils } from '../js/ils.js';
import { Autopilot } from '../js/autopilot.js';
import { mitHilfe } from '../js/hilfen.js';
import { Pilot } from './pilot.mjs';
import { weltMit } from './ueberland.mjs';
const L2 = (Z, R, f) => bahnLage(Z, R.endeZiel, f.p[0], f.p[2]).quer.toFixed(1);
const laut = process.argv.includes('laut'), T = FLUGZEUGE.kranich; let schlecht = 0;
const pruefe = (name, gut, wert = '') => { if (!gut) schlecht++; console.log(`${gut ? '  ok ' : 'FALSCH'}  ${name} ${wert}`); };
export function fliege(von, nach, wetterName, { hoehe = 12000, hilfe = 'mittel', sprit = 7000, chef = null } = {}) {      // chef(R, f, ap, dt): entscheidet unterwegs mit (tools/kommandant.mjs)
  const W = WETTER[wetterName], luft = neueLuft(W), welt = weltMit(luft), plan = { punkte: [von, nach].flat().map(punktVon), hoehe, sprit, flugzeug: 'kranich' }, R = new Reise(plan, W, {}); let F = flugplan(plan, W), alt = R.plan; const flug = new Flug();
  const f = neuesFlugzeug('kranich', { sprit: sprit * 0.72 }); setze(f, R.startLage()); f.nn = NN; f.trimm = T.trimmStart;
  const ils = new Ils(), ap = new Autopilot(); ap.ils = ils; ap.plan = F; const p = new Pilot(f, welt, { hilfe: 'mittel', verzug: 0.15 }), bk = bahnKurs(R.start, R.endeStart), S = R.start, M = { maxRoll: 0, ab: 0, t: 0 };
  let tl = 0, an = false, Z = R.ziel;
  for (let t = 0; t < 4000 && !f.bruch; t += TAKT) {
    if (chef) { chef(R, f, ap, TAKT); if (R.plan !== alt) { alt = R.plan; Z = R.ziel; ap.plan = F = flugplan(R.plan, W); if (ap.an.route) ap.ladePlan(f); M.drauf = false; } }
    M.t = t; const s = p.sicht(), hg = f.hoeheGrund / FT;
    if (!an) {
      p.e.gas = 1; const L = bahnLage(S, R.endeStart, s.x, s.z);
      if (f.amBoden) { p.e.seite = Math.max(-1, Math.min(1, -0.06 * L.quer - 1.6 * Math.atan2(Math.sin(s.kurs - bk), Math.cos(s.kurs - bk)) - 0.5 * f.wende)); if (f.ias > T.v.abheben * KN) p.nase(s, 9 * GRAD); else p.e.hoehe = 0; p.flaeche(s, 0); }
      else { p.e.seite = 0; if (hg > 60) f.fahrwerkRaus = false; if (f.ias > 185 * KN && hg > 400) f.klappenStufe = 0; if (f.ias < 200 * KN && !p.schnell) p.nase(s, 9 * GRAD); else p.schnell = true, p.tempoMitNase(s, T.reise.steigTempo * KN, TAKT); p.kurs(s, bk, 15); if (hg > 1500 && f.klappen < 0.02) { an = ap.schalte('route', f); p.e.hoehe = p.e.quer = 0; if (!an) { M.nein = ap.meldungen.at(-1).text; break; } } }
    } else {
      p.e.hoehe = p.e.quer = p.e.seite = 0; const L = bahnLage(Z, R.endeZiel, f.p[0], f.p[2]), soll = ap.fc && ap.fc.tempo;
      // Klappen und Räder, wie der Kollege sie ansagt: nach Tempo und Entfernung
      const weit = -L.laengs, kn = f.ias / KN; if (ap.an.route && ap.soll.route !== 'Steigflug' && ap.soll.route !== 'Reiseflug') { if (soll < 200 && kn < 195 && f.klappenStufe < 1) f.klappenStufe = 1; if (/Queran|Endan/.test(ap.soll.route) && kn < 175 && f.klappenStufe < 2) f.klappenStufe = 2; }
      if (ap.soll.anflug >= 1 && weit < 11500) { f.fahrwerkRaus = true; if (kn < 170 && f.klappenStufe < 2) f.klappenStufe = 2; if (f.fahrwerk > 0.9 && kn < 165) f.klappenStufe = 3; }
      ap.pruefe(f, p.e, TAKT); M.maxRoll = Math.max(M.maxRoll, Math.abs(f.roll) / GRAD); if (ap.soll.anflug >= 2) M.loc = Math.max(M.loc || 0, f.hoeheGrund > 60 && f.hoeheGrund < 300 && ils.m && Math.abs(ils.m.loc) || 0), M.gs = Math.max(M.gs || 0, f.hoeheGrund > 60 && f.hoeheGrund < 300 && ils.m ? Math.abs(ils.m.gs) : 0);
      if (ap.an.route && ap.fc) { const q = ap.fc.zu(ap.fc.Q[ap.fc.nr], f); if (Math.abs(q.quer) < 300) M.drauf = true; if (M.drauf && q.laengs > 9000 && q.lang - q.laengs > 9000) M.ab = Math.max(M.ab, Math.abs(q.quer)); }
    }
    schritt(f, mitHilfe(ap.steuer(f, p.e, TAKT, hilfe), f, hilfe, TAKT, true), TAKT, welt); ap.fertig(p.e); ils.schritt(f, () => true, ap.an.anflug); flug.schritt(f, TAKT);
    if (laut) { for (const m of ap.meldungen.splice(0)) console.log(`      ${t.toFixed(0)} s: ${m.text}`); if (t > tl) { tl += f.hoeheGrund < 80 && an ? 2 : 20; console.log(`   ${t.toFixed(0).padStart(4)} s ${ap.soll.route || '-'} ${Math.round((f.p[1] + NN) / FT)} ft (${Math.round(ap.soll.hoehe / FT)}) ${Math.round(f.ias / KN)} kn (${Math.round(ap.soll.tempo / KN)}) roll ${(f.roll / GRAD).toFixed(0)} nick ${(f.nick / GRAD).toFixed(1)} quer ${L2(Z, R, f)} steig ${Math.round(f.steig / FT * 60)} gas ${f.gas.toFixed(2)} kl ${f.klappenStufe} rad ${f.fahrwerk.toFixed(0)} grund ${Math.round(hg)} ${ils.m ? `loc ${ils.m.loc.toFixed(2)} gs ${ils.m.gs.toFixed(2)}` : ''} apr ${ap.soll.anflug}`); } }
    if (an && f.amBoden && (f.grund < 5 || !ap.aktiv)) break; if (an && !ap.aktiv) { M.weg = true; break; }
  }
  const L = bahnLage(Z, R.endeZiel, f.p[0], f.p[2]); return { f, flug, F, M, L, Z, ap, R };
}
if (process.argv[1].endsWith('jet.mjs')) {
for (const [von, nach, w, hilfe] of [['muenchen', ['o:Augsburg', 'stuttgart'], 'ruhig'], ['stuttgart', 'muenchen', 'boeig'], ['muenchen', 'nuernberg', 'seite'], ['nuernberg', 'memmingen', 'tief'], ['stuttgart', 'friedrichshafen', 'leicht', 'leicht'], ['muenchen', 'nuernberg', 'ruhig', 'leicht'], ['nuernberg', 'stuttgart', 'boeig', 'echt']]) {
  if (!WETTER[w]) { console.log('Wetter?', Object.keys(WETTER)); process.exit(1); }
  const x = fliege(von, nach, w, { hilfe }), n = x.flug.note; console.log(`\n${von} → ${[nach].flat().at(-1)} (${w}${hilfe ? ', Hilfe ' + hilfe : ''})`);
  pruefe('gelandet und auf der Bahn stehen geblieben', !x.f.bruch && x.f.amBoden && !x.M.nein && Math.abs(x.L.quer) < 12 && x.L.laengs > 0 && x.L.laengs < x.Z.lang, `${x.f.bruch || x.M.nein || ''} ${Math.round(x.L.laengs)} m weit, ${x.L.quer.toFixed(1)} m neben der Mitte`);
  pruefe('Landung', n && n.sterne >= 4, n ? `${n.sterne} Sterne: ${n.text}` : 'keine'); pruefe('auf dem Plan geblieben', x.M.ab < 1200, `höchstens ${Math.round(x.M.ab)} m daneben`); pruefe('Anflug genau', x.M.loc < 1 && x.M.gs < 1, `Landekurs ${(x.M.loc || 0).toFixed(2)}, Gleitweg ${(x.M.gs || 0).toFixed(2)} Punkte`);
  pruefe('Zeit wie geplant', Math.abs(x.M.t / 60 / x.F.zeit - 1) < 0.25, `${(x.M.t / 60).toFixed(0)} statt ${x.F.zeit.toFixed(0)} Minuten`);
}
console.log(schlecht ? `\n${schlecht} Dinge falsch.` : '\nAlles in Ordnung.'); process.exit(schlecht ? 1 : 0);
}
