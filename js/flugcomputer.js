// Flugsimulator – der Flugcomputer im Jet (ohne Grafik): Er kennt den Flugplan aus flugplan.js Stück für Stück und sagt dem Autopiloten in jedem Bild,
// welchen Kurs, welche Höhe und welches Tempo er halten soll. Klappen und Räder bewegt weiter der Mensch.
//   suche(f)     : In welchem Stück des Plans fliegt das Flugzeug gerade? false = zu weit weg
//   schritt(f)   : { kurs (über Grund, Bogenmaß), hoehe (ft über dem Meer), tempo (kn), steig (m/s, so schnell ändert sich die Höhe im Plan), text, anflug, ende }
import { FT, GRAD } from './flugzeuge.js';
import { NM } from './region.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wickel = a => Math.atan2(Math.sin(a), Math.cos(a));
const WEG = 15000;              // weiter als so viele Meter neben dem Plan: Den findet er nicht mehr
const SCHRAEG = 22 * GRAD;      // so schräg fliegt der Autopilot Kurven: Daraus folgt, wie früh er eindrehen muss
const NAMEN = { steig: 'Steigflug', reise: 'Reiseflug', sink: 'Sinkflug', zufahrt: 'Zum Anflug', einflug: 'Einflug', querein: 'Querabflug', gegen: 'Gegenanflug', gegenSink: 'Gegenanflug', quer: 'Queranflug', end: 'Endanflug' };

export class Flugcomputer {
  constructor(F, T) { this.F = F; this.T = T; this.Q = F.stuecke.filter(q => q.lang > 0.01); this.nr = 0; this.tempo = null; }
  // Lage zu einem Stück: laengs = Meter ab seinem Anfang, quer = Meter rechts der Linie, lang = Länge
  zu(q, f) {
    const dx = q.x1 - q.x0, dz = q.z1 - q.z0, lang = Math.hypot(dx, dz) || 1, ex = dx / lang, ez = dz / lang, px = f.p[0] - q.x0, pz = f.p[2] - q.z0;
    return { laengs: px * ex + pz * ez, quer: -(px * ez - pz * ex), lang, kurs: Math.atan2(-dx, dz) };
  }
  suche(f) {
    let best = null;
    this.Q.forEach((q, i) => { const L = this.zu(q, f), d = Math.hypot(L.quer, Math.max(0, -L.laengs, L.laengs - L.lang)) + Math.abs(wickel(L.kurs - f.spur)) * 2500; if (!best || d < best.d) best = { d, i }; });
    if (!best || best.d > WEG) return false; this.nr = best.i; return true;
  }
  schritt(f, dt = 1 / 60) {
    let q = this.Q[this.nr], L = this.zu(q, f); const v = Math.max(40, Math.hypot(f.v[0], f.v[2])), n = this.Q[this.nr + 1];
    if (n) {
      // Kurve: so weit vor der Ecke eindrehen, dass man genau auf der nächsten Linie herauskommt
      const N = this.zu(n, f), ecke = Math.abs(wickel(N.kurs - L.kurs)), vor = Math.min(v * v / (9.81 * Math.tan(SCHRAEG)) * Math.tan(Math.min(ecke, 2.3) / 2) + v * 2, Math.max(L.lang * 0.8, 600));
      if (L.laengs > L.lang - vor) { this.nr++; q = n; L = N; }
    }
    // Zur Linie zurück: je weiter daneben, desto schräger, höchstens 40°
    const kurs = L.kurs - clamp(L.quer / (v * 16), -0.7, 0.7), u = clamp(L.laengs / L.lang, 0, 1);
    // Höhe: Im Steigflug gleich das Ziel (der Autopilot steigt, so schnell er darf), sonst auf der Linie des Plans
    const steigt = q.art === 'steig', hoehe = steigt ? this.F.hoch : q.h0 + (q.h1 - q.h0) * u, steig = steigt || L.laengs < 0 ? 0 : (q.h1 - q.h0) * FT / L.lang * v;
    // Tempo: wie im Plan, aber nie langsamer, als die Klappen es erlauben, und mit Klappen oder Rädern nie zu schnell. Schon vor der nächsten Ecke langsamer werden
    const min = this.T.minTempo[f.klappenStufe], reist = steigt && f.p[1] + (f.nn || 0) > (this.F.hoch - 400) * FT ? this.T.reise.tempo : q.ias, kn = n && !steigt && L.laengs > L.lang - 45 * v ? Math.min(q.ias, n.ias) : reist;
    let tempo = Math.max(min, kn); if (f.klappen > 0.02) tempo = Math.min(tempo, this.T.v.klappenMax - 8); if (f.fahrwerk > 0.05) tempo = Math.min(tempo, this.T.v.fahrwerkMax - 10);
    this.tempo = tempo;
    const anflug = q.art === 'quer' || q.art === 'end' || q.art === 'gegenSink', ende = q.art === 'end' && L.laengs > L.lang * 0.35;
    return { kurs, hoehe, tempo, steig, anflug, ende, text: NAMEN[q.art] || q.name, rest: (L.lang - L.laengs) / NM, stueck: q };
  }
}
