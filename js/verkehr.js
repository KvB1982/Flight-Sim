// Flugsimulator – der andere Verkehr: Flugzeuge, mit denen du dir den Himmel und die Flugplätze teilst. Ohne three.js.
//
// Jedes Flugzeug arbeitet eine Liste von Schritten ab (a.plan), zum Beispiel:
//   park → rueck (vom Tor zurückschieben) → roll (zum Rollhalt) → halt (warten, bis die Bahn frei ist) → start
//   → flug (von Punkt zu Punkt) → anflug (auf dem 3°-Gleitweg) → ausrollen → roll (zum Tor) → park
// Die Flugzeuge fliegen nicht mit der echten Flugphysik, sondern wie auf Schienen: Sie drehen höchstens mit 25° Schräglage,
// steigen und sinken so schnell, wie ihr Muster kann, und rollen am Boden um die Ecken.
//
// Regeln: Auf einer Bahn ist immer nur einer (this.sperre). Bist DU auf der Bahn oder kurz davor, wartet der Verkehr am Rollhalt,
// und wer schon im Anflug ist, startet durch. Ausweichen in der Luft tut niemand – da musst du selbst schauen.
// Alle Fluglinien und Kennzeichen sind ausgedacht.
import { GRAD } from './flugzeuge.js';
import { PLAETZE, platzVon, platzWelt, platzLokal, bahnBeiWind, bodenHoehe, GRENZE, NN } from './region.js';
import { anlage, zufall } from './flugplaetze.js';

const G = 9.81, TAN25 = Math.tan(25 * GRAD), GLEIT = Math.tan(3 * GRAD);
const wickel = w => { while (w > Math.PI) w -= 2 * Math.PI; while (w < -Math.PI) w += 2 * Math.PI; return w; };
const klemme = (v, a, b) => Math.max(a, Math.min(b, v));

// Was jedes Muster kann (alles in Metern und m/s, geschätzt): spann = Spannweite, roll = Tempo beim Rollen, acc = Beschleunigen beim Start,
// vr = Abheben, steig/sink = Steigen und Sinken, reise = Tempo oben, tief = Tempo unten, anflug = Tempo im Endanflug, brems = Bremsen nach der Landung,
// hoch = Reisehöhe über dem Meer, kehr = engster Kreis beim Rollen
export const LEISTUNG = {
  sperber: { name: 'Sperber', klein: true, spann: 9, lang: 8, roll: 7, acc: 1.8, vr: 30, steig: 4, sink: 3.5, reise: 56, tief: 50, anflug: 36, brems: 2, hoch: 1500, kehr: 8 },
  milan: { name: 'Segelflugzeug', klein: true, segler: true, spann: 15, lang: 7, roll: 3, acc: 1, vr: 22, steig: 0, sink: 0.9, reise: 26, tief: 26, anflug: 24, brems: 2, hoch: 2000, kehr: 8 },
  falke: { name: 'Falke', spann: 14, lang: 15, roll: 9, acc: 2.6, vr: 58, steig: 16, sink: 9, reise: 190, tief: 120, anflug: 60, brems: 2, hoch: 7500, kehr: 16 },
  reiher: { name: 'Reiher', spann: 27, lang: 27, roll: 9, acc: 1.9, vr: 56, steig: 9, sink: 7, reise: 140, tief: 110, anflug: 58, brems: 1.9, hoch: 5200, kehr: 22 },
  kranich: { name: 'Kranich', spann: 36, lang: 38, roll: 10, acc: 2.2, vr: 74, steig: 13, sink: 9, reise: 222, tief: 125, anflug: 70, brems: 1.8, hoch: 8500, kehr: 28 },
  albatros: { name: 'Albatros', spann: 62, lang: 65, roll: 10, acc: 1.9, vr: 80, steig: 11, sink: 9, reise: 236, tief: 128, anflug: 74, brems: 1.7, hoch: 10400, kehr: 38 }
};
// Lackierungen je Muster – dieselben Namen wie LACKE_VON in js/verkehrbau.js (die Datei braucht three.js, deshalb stehen sie hier noch einmal)
// Die erste Lackierung trägt auch das fertige 3D-Modell aus Meshy (js/verkehrmodelle.js) – sie steht doppelt drin, damit etwa
// jedes zweite Flugzeug in der Nähe das fertige Modell zeigt
export const LACKE = {
  sperber: ['rot', 'rot', 'blau', 'orange'], milan: ['segelweiss', 'segelweiss', 'segelblau'], falke: ['weiss', 'weiss', 'schwarz'],
  reiher: ['seeadler', 'seeadler', 'seeadler', 'alpenflug', 'isarjet'], kranich: ['alpenflug', 'alpenflug', 'alpenflug', 'sonnenwind', 'nordstern', 'isarjet'],
  albatros: ['nordstern', 'nordstern', 'sonnenwind', 'bergfracht']
};
const LINIE = { seeadler: 'Seeadler', alpenflug: 'Alpenflug', isarjet: 'Isarjet', sonnenwind: 'Sonnenwind', nordstern: 'Nordstern', bergfracht: 'Bergfracht' };
// Welches Muster an welchen Standplatz passt (A = groß, K = mittel, R = klein mit Treppe, G = Vorfeld der Kleinen)
const PASST = { albatros: 'A', kranich: 'AK', reiher: 'KR', falke: 'KR', sperber: 'G' };
// So viele kleine Flugzeuge sind an den kleinen Plätzen zu Hause, so viele Segler kreisen dort
const KLEINE = { lerchenfeld: 2, augsburg: 2, schleissheim: 1, vogtareuth: 1, koenigsdorf: 1, ohlstadt: 1 };
const SEGLER = { koenigsdorf: 2, ohlstadt: 1 };
export const FERN_ZAHL = 8;                 // so viele Verkehrsflugzeuge kommen von außerhalb der Karte und fliegen wieder hinaus
// Ziele außerhalb der Karte: Punkte am Kartenrand (Anteil der Breite und Höhe; 0/0 = Südosten, x wächst nach Westen, z nach Norden)
const FERN = [['Frankfurt', 0.85, 1.03], ['Berlin', 0.4, 1.03], ['Hamburg', 0.6, 1.03], ['Wien', -0.03, 0.45], ['Zürich', 1.03, 0.3], ['Paris', 1.03, 0.6], ['Mailand', 0.75, -0.03], ['Rom', 0.35, -0.03], ['Prag', -0.03, 0.9]]
  .map(([name, u, v]) => ({ name, x: GRENZE.x0 + (GRENZE.x1 - GRENZE.x0) * u, z: GRENZE.z0 + (GRENZE.z1 - GRENZE.z0) * v }));

export const HINWEIS_WEIT = 5500, HINWEIS_HOCH = 350, HINWEIS_PAUSE = 75;      // ab wann ein Flugzeug in deiner Nähe gemeldet wird

export class Verkehr {
  constructor(wetter, opt = {}) {
    this.r = zufall(opt.saat || 4711); this.zeit = 0; this.alle = []; this.sperre = {}; this.letzterStart = {}; this.meldungen = []; this.nr = 0; this.pisten = {}; this.sp = null; this.stoss = null;
    this.zahl = { starts: 0, landungen: 0, durchstarten: 0, geist: 0, doppelt: 0 };
    this.mess = { andock: 0, quer: 0, kurz: 0, weit: 0 };      // für das Prüfwerkzeug: größter Sprung beim Andocken, größter Abstand zur Mittellinie beim Aufsetzen, zu kurz, zu weit
    this.proPlatz = {}; this.hinweisZeit = 8;
    const w = wetter || { aus: 0, kn: 0 };
    this.ende = {}; this.staende = {};
    for (const P of PLAETZE) { this.ende[P.id] = bahnBeiWind(P, w.aus * GRAD, w.kn); this.proPlatz[P.id] = { starts: 0, landungen: 0 }; }
    this.besetze(opt.menge == null ? 1 : opt.menge);
  }
  wahl(liste) { return liste[Math.floor(this.r() * liste.length)]; }

  // ---------------------------------------------------------------- Bahnen
  // Eine Bahn in der Richtung, in der heute gestartet und gelandet wird. s = Meter hinter der Schwelle (davor negativ), q = Meter links der Mittellinie
  piste(P, nr = 0) {
    const key = P.id + ':' + nr; if (this.pisten[key]) return this.pisten[key];
    const A = anlage(P), b = A ? A.bahnen[nr] : { nr: 0, x: 0, z: 0, lang: P.lang, breit: P.breit, roll: P.rollweg, quer: P.quer }, ende = this.ende[P.id], k = P.kurs + (ende ? Math.PI : 0);
    const R = { P, b, ende, key, kurs: wickel(k), lang: b.lang, breit: b.breit, h: P.hoehe, ziel: P.gross ? 300 : P.zielpunkt, klein: !P.gross };
    R.lokal = (s, q = 0) => ende ? [b.x - q, b.z + b.lang - s] : [b.x + q, b.z + s];
    R.welt = (s, q = 0) => { const l = R.lokal(s, q); return platzWelt(P, l[0], l[1]); };
    R.sq = (x, z) => { const [lx, lz] = platzLokal(P, x, z); return ende ? [b.z + b.lang - lz, b.x - lx] : [lz - b.z, lx - b.x]; };
    R.quer = b.quer.map(q => ende ? b.z + b.lang - q : q - b.z).sort((u, v) => u - v);       // Abzweige zum Rollweg
    R.rollQ = ende ? b.x - b.roll : b.roll - b.x;                                              // dort läuft der Rollweg
    return this.pisten[key] = R;
  }
  // Bist du auf dieser Bahn oder gleich darauf (kurz vor dem Aufsetzen, egal aus welcher Richtung)?
  spielerAuf(R) {
    const sp = this.sp; if (!sp) return false;
    const [s, q] = R.sq(sp.x, sp.z), hh = sp.y - R.h;
    if (Math.abs(q) < R.breit / 2 + 25 && s > -80 && s < R.lang + 80 && hh < 30) return true;
    const vor = sp.vx * -Math.sin(R.kurs) + sp.vz * Math.cos(R.kurs);                          // so schnell fliegst du in Bahnrichtung
    if (Math.abs(q) < 300 && s < 0 && s > -3500 && hh < -s * 0.09 + 100 && vor > 10) return true;
    const t = s - R.lang; if (Math.abs(q) < 300 && t > 0 && t < 3500 && hh < t * 0.09 + 100 && vor < -10) return true;
    return false;
  }
  pisteFrei(R, a) {
    if (this.sperre[R.key] || this.spielerAuf(R)) return false;
    if (this.zeit - (this.letzterStart[R.key] ?? -999) < 75) return false;
    for (const b of this.alle) if (b !== a && b.plan[0] && b.plan[0].art === 'anflug' && b.plan[0].R.key === R.key && b.dZiel < (R.klein ? 2200 : 10000)) return false;
    return true;
  }
  gibFrei(R, a) { if (this.sperre[R.key] === a.id) delete this.sperre[R.key]; }

  // ---------------------------------------------------------------- Aufstellen
  neu(typ, art) {
    const lack = this.wahl(LACKE[typ]), n = 100 + Math.floor(this.r() * 900), bst = () => 'ABCDEFGHIKLMNOPRSTUVW'[Math.floor(this.r() * 21)];
    const ruf = LINIE[lack] ? LINIE[lack] + ' ' + n : typ === 'milan' ? 'D-' + (1000 + Math.floor(this.r() * 9000)) : (typ === 'falke' ? 'D-C' : 'D-E') + bst() + bst() + bst();
    const a = { id: ++this.nr, typ, lack, art, ruf, x: 0, y: 0, z: 0, kurs: 0, nick: 0, roll: 0, v: 0, vy: 0, boden: true, raeder: 1, motor: false, licht: false, lande: false, blitz: false,
      plan: [], platz: null, stand: null, ziel: null, da: true, dZiel: 1e9, block: 0, geist: 0, gemeldet: -999 };
    this.alle.push(a); return a;
  }
  kursLokal(P, dx, dz) { const [x0, z0] = platzWelt(P, 0, 0), [x1, z1] = platzWelt(P, dx, dz); return Math.atan2(-(x1 - x0), z1 - z0); }
  anStand(a, st, t) {
    const [x, z] = platzWelt(st.P, st.x, st.z);
    Object.assign(a, { x, z, y: st.P.hoehe, kurs: st.kurs, v: 0, vy: 0, nick: 0, roll: 0, boden: true, raeder: 1, motor: false, licht: false, lande: false, blitz: false, platz: st.P.id, stand: st, da: true, dZiel: 1e9 });
    st.wer = a.id; a.plan = [{ art: 'park', t }];
  }
  besetze(menge) {
    for (const P of PLAETZE) {
      const A = anlage(P), L = this.staende[P.id] = [];
      if (A) {
        for (const t of A.tore) if (t.frei) L.push({ P, art: t.art, x: t.x, z: t.z, kurs: this.kursLokal(P, -t.seite, 0), wer: null, nrBahn: t.tx === A.tx ? 0 : 1 });
        for (const nr of [0, 1]) {                      // wie weit das Vorfeld vor den Toren reicht (in s der Bahn)
          const R = A.bahnen[nr] && this.piste(P, nr), G_ = L.filter(st => st.nrBahn === nr); if (!R || !G_.length) continue;
          const ss = A.tore.filter(t => (t.tx === A.tx ? 0 : 1) === nr).map(t => R.sq(...platzWelt(P, t.x, t.z))[0]), s0 = Math.min(...ss) - 35, s1 = Math.max(...ss) + 35;
          for (const st of G_) { st.s0 = s0; st.s1 = s1; }
        }
        for (const st of L) if (this.r() < 0.72 * menge) { const typ = st.art === 'A' ? (this.r() < 0.6 ? 'albatros' : 'kranich') : st.art === 'K' ? this.wahl(['kranich', 'kranich', 'kranich', 'reiher', 'falke']) : this.wahl(['reiher', 'reiher', 'falke']);
          this.anStand(this.neu(typ, 'linie'), st, 40 + this.r() * 900); }
      } else {
        const V = P.vorfeld, n = Math.round((KLEINE[P.id] || 0) * menge);
        for (let i = 0; i < 3; i++) L.push({ P, art: 'G', x: -72, z: V.z - 52 + i * 21 + (i > 0 ? 62 : 0), kurs: this.kursLokal(P, 1, 0), wer: null, nrBahn: 0 });
        for (let i = 0; i < n; i++) { const a = this.neu('sperber', 'klein'); a.heim = P; this.anStand(a, L[i], 30 + this.r() * 500); }
        for (let i = 0; i < Math.round((SEGLER[P.id] || 0) * menge); i++) {
          const a = this.neu('milan', 'segler'), w = this.r() * 6.28, d = 1500 + this.r() * 3000;
          Object.assign(a, { x: P.mx + Math.cos(w) * d, z: P.mz + Math.sin(w) * d, y: P.hoehe + 500 + this.r() * 600, v: 26, boden: false, raeder: 1, heim: P, kurs: this.r() * 6.28 });
          this.planSegler(a);
        }
      }
    }
    for (let i = 0; i < Math.round(FERN_ZAHL * menge); i++) { const a = this.neu(this.wahl(['kranich', 'kranich', 'albatros', 'albatros', 'reiher', 'falke']), 'linie'); a.da = false; a.boden = false; a.plan = [{ art: 'weg', t: this.r() * 700 }]; }
  }
  // Vor dem Flug: Die Welt läuft schon eine Weile, damit nicht alle am Tor stehen, wenn du kommst
  vorlauf(sek) { for (let t = 0; t < sek; t += 0.5) this.takt(0.5); this.meldungen.length = 0; }
  // Rund um dich und auf deiner Bahn wird Platz gemacht (beim Beginn eines Flugs)
  raeume(sp) {
    let nah = null, weit = 9000; for (const P of PLAETZE) { const d = Math.hypot(sp.x - P.mx, sp.z - P.mz); if (d < weit) { weit = d; nah = P; } }
    for (const a of this.alle) {
      if (!a.da || (a.plan[0] && a.plan[0].art === 'park')) continue;
      const eng = Math.hypot(a.x - sp.x, a.z - sp.z) < 1500 && Math.abs(a.y - sp.y) < 400;
      const hier = nah && (a.platz === nah.id || (a.plan.some(s => s.art === 'anflug' && s.R.P === nah) && Math.hypot(a.x - nah.mx, a.z - nah.mz) < 12000));
      if (eng || hier) this.zurueck(a);
    }
    if (nah) for (const k in this.sperre) if (k.startsWith(nah.id + ':')) delete this.sperre[k];
  }
  zurueck(a) {
    for (const k in this.sperre) if (this.sperre[k] === a.id) delete this.sperre[k];
    if (a.art === 'segler') { a.x += 4000; a.z += 3000; return; }
    if (a.boden && a.stand) return this.anStand(a, a.stand, 150 + this.r() * 300);
    if (a.art === 'klein' && (a.ziel || a.stand)) { const st = a.ziel || a.stand; if (a.stand && a.stand !== st) a.stand.wer = null; a.ziel = null; return this.anStand(a, st, 150 + this.r() * 300); }
    if (a.ziel) a.ziel.wer = null; if (a.stand) a.stand.wer = null;
    a.ziel = a.stand = null; a.da = false; a.boden = false; a.platz = null; a.plan = [{ art: 'weg', t: 120 + this.r() * 400 }];
  }

  // ---------------------------------------------------------------- Pläne
  freierStand(P, typ) { const L = this.staende[P.id].filter(st => !st.wer && PASST[typ].includes(st.art)); return L.length ? this.wahl(L) : null; }
  // Vom Standplatz zum Start: zurückschieben, zum Rollweg, zum Anfang der Bahn, warten, aufrollen
  rollRaus(a, R) {
    const st = a.stand, T = LEISTUNG[a.typ], [sg, qg] = R.sq(...platzWelt(st.P, st.x, st.z)), rq = R.rollQ, s0 = R.quer[0], L = [], p = (art, s, q, mehr) => { const [x, z] = R.welt(s, q); L.push({ art, x, z, ...mehr }); };
    if (st.art === 'G') p('roll', sg + (s0 < sg ? -18 : 18), rq);
    else { const ql = qg + Math.sign(rq - qg) * 160; p('rueck', sg, ql); p('roll', klemme(sg - 90, st.s0, st.s1), rq); }
    p('roll', s0, rq); p('halt', s0, rq * (st.art === 'G' ? 0.62 : 0.5), { R }); p('roll', s0, 0); p('roll', s0 + (T.klein ? 25 : 50), 0);
    L.push({ art: 'start', R });
    return L;
  }
  // Von der Bahn zum Standplatz (sJetzt = so weit ist das Flugzeug schon auf der Bahn); nochmal = gleich wieder zum Start rollen (Platzrunden)
  rollRein(a, R, sJetzt, nochmal) {
    const st = a.stand, T = LEISTUNG[a.typ], [sg, qg] = R.sq(...platzWelt(st.P, st.x, st.z)), rq = R.rollQ, L = [], p = (art, s, q, mehr) => { const [x, z] = R.welt(s, q); L.push({ art, x, z, ...mehr }); };
    const se = R.quer.find(q => q >= sJetzt + (T.klein ? 25 : 60)) ?? R.quer[R.quer.length - 1];
    p('roll', se, 0, { v: T.roll * 1.5 }); p('roll', se, rq * 0.55); L.push({ art: 'tu', was: 'frei', R }); p('roll', se, rq);
    if (nochmal) { const s0 = R.quer[0]; p('roll', s0, rq); p('halt', s0, rq * 0.62, { R }); p('roll', s0, 0); p('roll', s0 + 25, 0); L.push({ art: 'start', R }); return L; }
    if (st.art === 'G') p('roll', sg + (se < sg ? -18 : 18), rq);
    else { p('roll', klemme(sg + Math.sign(se - sg) * 90, st.s0, st.s1), rq); p('roll', sg, qg + Math.sign(rq - qg) * 160); }
    p('roll', sg, qg); L.push({ art: 'tu', was: 'andocken' }, { art: 'park', t: (st.art === 'G' ? 200 : 420) + this.r() * 900 });
    return L;
  }
  // Der Weg in den Anflug: Wer von vorn kommt, fliegt gerade hinein; wer von hinten oder von der Seite kommt, fliegt erst an der Bahn vorbei
  einflug(R, vonX, vonZ, T, seite) {
    const [s0, q0] = R.sq(vonX, vonZ), L = [], p = (s, q, h, v) => { const [x, z] = R.welt(s, q); L.push({ art: 'flug', x, z, h: R.h + h, v, an: true }); };
    if (T.klein) { p(R.lang + 600, 1500, 300, 44); p(-2000, 1500, 260, 42); L.push({ art: 'anflug', R }); return L; }           // Platzrunde links herum
    const D = R.P.tal ? 9000 : 14000, W = 7000, hF = (D + R.ziel) * GLEIT, se = seite || (q0 >= 0 ? 1 : -1);
    if (!seite && s0 < -D * 0.6 && Math.abs(q0) < -s0) p(-D, 0, hF, T.tief * 0.9);
    else { if (s0 > -3000 || seite) p(2000, se * W, hF + 300, T.tief * 0.9); p(-D - 1500, se * W, hF + 100, T.tief * 0.9); }
    L.push({ art: 'anflug', R });
    return L;
  }
  neuerFlug(a) {
    const T = LEISTUNG[a.typ];
    if (a.art === 'segler') return this.planSegler(a);
    if (a.art === 'klein') return this.planKlein(a);
    const gross = PLAETZE.filter(P => P.gross && (!a.platz || P.id !== a.platz) && this.staende[P.id].some(st => !st.wer && PASST[a.typ].includes(st.art)));
    if (a.platz) {                                                      // steht am Tor: irgendwohin fliegen
      const P = platzVon(a.platz), R = this.piste(P, a.stand.nrBahn), Q = gross.length && this.r() < 0.6 ? this.wahl(gross) : null;
      const L = this.rollRaus(a, R), [ax, az] = R.welt(R.lang + 5000, 0);
      a.reiseY = T.hoch - NN;
      L.push({ art: 'flug', x: ax, z: az, h: 1e5 });
      if (Q) {
        const st = this.freierStand(Q, a.typ), RQ = this.piste(Q, st.nrBahn); st.wer = a.id; a.ziel = st;
        a.reiseY = Math.min(a.reiseY, Math.max(P.hoehe, Q.hoehe) + 600 + Math.hypot(Q.mx - P.mx, Q.mz - P.mz) * 0.03);
        L.push(...this.einflug(RQ, ax, az, T)); a.nach = Q.name;
      } else { const F = this.wahl(FERN); L.push({ art: 'flug', x: F.x, z: F.z, h: 1e5 }, { art: 'weg', t: 200 + this.r() * 600 }); a.nach = F.name; }
      a.plan = L; return;
    }
    // draußen: hereinkommen und landen, oder nur hoch oben über die Karte fliegen
    const F = this.wahl(FERN); let Z = this.wahl(FERN); if (Z === F) Z = FERN[(FERN.indexOf(F) + 4) % FERN.length];
    Object.assign(a, { da: true, boden: false, raeder: 0, motor: true, licht: true, blitz: true, lande: false, v: T.reise, x: F.x, z: F.z, platz: null, stand: null });
    if (gross.length && this.r() < 0.75) {
      const Q = this.wahl(gross), st = this.freierStand(Q, a.typ), RQ = this.piste(Q, st.nrBahn); st.wer = a.id; a.ziel = st; a.nach = Q.name;
      a.reiseY = Math.min(T.hoch - NN, Q.hoehe + 600 + Math.hypot(Q.mx - F.x, Q.mz - F.z) * 0.035); a.y = a.reiseY; a.kurs = Math.atan2(-(Q.mx - F.x), Q.mz - F.z);
      a.plan = this.einflug(RQ, F.x, F.z, T);
    } else {
      a.reiseY = a.y = 9000 + this.r() * 2200 - NN; a.kurs = Math.atan2(-(Z.x - F.x), Z.z - F.z); a.nach = Z.name;
      a.plan = [{ art: 'flug', x: Z.x, z: Z.z, h: 1e5 }, { art: 'weg', t: 100 + this.r() * 500 }];
    }
  }
  // Ein kleines Flugzeug: Platzrunden drehen oder zu einem anderen kleinen Platz fliegen
  planKlein(a) {
    const P = platzVon(a.platz), R = this.piste(P), T = LEISTUNG[a.typ], andere = PLAETZE.filter(Q => !Q.gross && Q !== P && this.staende[Q.id].some(st => !st.wer));
    const L = this.rollRaus(a, R);
    const heimweh = P !== a.heim && andere.includes(a.heim);                // wer woanders steht, fliegt meist wieder heim
    if (andere.length && this.r() < (heimweh ? 0.85 : 0.45)) {
      const Q = heimweh && this.r() < 0.8 ? a.heim : this.wahl(andere), st = this.freierStand(Q, a.typ), RQ = this.piste(Q); st.wer = a.id; a.ziel = st; a.runden = 0; a.nach = Q.name;
      a.reiseY = Math.max(P.hoehe, Q.hoehe) + 500 + this.r() * 500;
      const [ax, az] = R.welt(R.lang + 1500, 0); L.push({ art: 'flug', x: ax, z: az, h: 1e5 }, ...this.einflug(RQ, ax, az, T));
    } else { a.runden = 1 + Math.floor(this.r() * 3); a.reiseY = P.hoehe + 300; a.ziel = null; a.nach = 'Platzrunde ' + P.name; L.push(...this.runde(R)); }
    a.plan = L;
  }
  runde(R) { const [x, z] = R.welt(R.lang + 800, 350); return [{ art: 'flug', x, z, h: R.h + 220, v: 44, an: true }, ...this.einflug(R, 0, 0, LEISTUNG.sperber)]; }
  // Ein Segelflugzeug kreist in einem Aufwind nach oben und gleitet dann zum nächsten
  planSegler(a) {
    const P = a.heim, w = this.r() * 6.28, d = 800 + this.r() * 4200, x = P.mx + Math.cos(w) * d, z = P.mz + Math.sin(w) * d;
    a.reiseY = 1e5; a.motor = false; a.licht = false; a.da = true; a.nach = 'Thermik bei ' + P.name;
    a.plan = [{ art: 'flug', x, z, h: -1e5 }, { art: 'kreis', x, z, oben: Math.max(P.hoehe, bodenHoehe(x, z)) + 900 + this.r() * 500, t: 500 }];
  }
  durchstarten(a, R, grund) {
    const T = LEISTUNG[a.typ]; this.gibFrei(R, a); this.zahl.durchstarten++; a.raeder = T.klein ? 1 : 0; a.lande = true;
    const [x, z] = R.welt(R.lang + (T.klein ? 300 : 4000), 0);
    a.plan = [{ art: 'flug', x, z, h: R.h + (T.klein ? 250 : 900), v: T.klein ? 44 : T.tief, an: true, hoch: true }, ...(T.klein ? this.einflug(R, 0, 0, T) : this.einflug(R, x, z, T, 1))];
    if (grund) this.meldungen.push({ text: `${a.ruf} startet durch: ${grund}`, art: 'info' });
  }

  // ---------------------------------------------------------------- Bewegen
  schritt(dt, sp) {
    this.sp = sp || null;
    let rest = dt; while (rest > 1e-6) { const h = Math.min(0.5, rest); this.takt(h); rest -= h; }
    if (sp) this.pruefeSpieler(sp, dt);
  }
  takt(dt) { this.zeit += dt; for (const a of this.alle) this.bewege(a, dt); }
  // Steht am Boden jemand im Weg (ein anderes Flugzeug oder du)?
  blockiert(a, T, dt) {
    if (a.geist > 0) { a.geist -= dt; return false; }
    let zu = false;
    const pruef = (x, z, lang) => { const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz); if (d < 22 + (T.lang + lang) * 0.9 && Math.abs(wickel(Math.atan2(-dx, dz) - a.kurs)) < 0.7) zu = true; };
    let schlange = false;                      // steht vorn einer am Rollhalt und wartet auf die Bahn (oder hinter so einem)? Dann ist das eine Schlange, kein Stau
    for (const b of this.alle) if (b !== a && b.da && b.boden && b.platz === a.platz && b.plan[0] && b.plan[0].art !== 'park') { const vorher = zu; pruef(b.x, b.z, LEISTUNG[b.typ].lang);
      if (zu && !vorher && ((b.plan[0].art === 'halt' && b.plan[0].da) || b.schlange)) schlange = true; }
    a.schlange = zu && schlange;
    const sp = this.sp; if (sp && sp.boden) pruef(sp.x, sp.z, 12);
    if (zu && a.schlange) a.block = 0; else if (zu) { a.block += dt; if (a.block > 30) { a.block = 0; a.geist = 18; this.zahl.geist++; return false; } } else a.block = 0;
    return zu;
  }
  // Am Boden auf einen Punkt zurollen. Gibt zurück, ob er erreicht ist.
  rolle(a, zx, zz, vz, dt, T, h) {
    const dx = zx - a.x, dz = zz - a.z, d = Math.hypot(dx, dz), err = wickel(Math.atan2(-dx, dz) - a.kurs);
    if (Math.abs(err) > 0.35) vz = Math.min(vz, T.roll * 0.5);
    if (d < 40) vz = Math.min(vz, T.roll * 0.6);
    if (this.blockiert(a, T, dt)) vz = 0;
    a.v += klemme(vz - a.v, -2.5 * dt, 1.2 * dt);
    const wMax = a.v / T.kehr; a.kurs = wickel(a.kurs + klemme(err / 0.6, -wMax, wMax) * dt);
    a.x += -Math.sin(a.kurs) * a.v * dt; a.z += Math.cos(a.kurs) * a.v * dt; a.y = h; a.roll = 0; a.nick = 0; a.vy = 0;
    return d < T.kehr * 0.5 + 3 || (Math.abs(err) > 1.6 && d < T.kehr * 2.2);
  }
  // In der Luft auf einen Punkt zufliegen: drehen mit höchstens 25° Schräglage, Höhe hz und Tempo vz anstreben. Gibt die Entfernung zurück.
  fliege(a, zx, zz, hz, vz, dt, T, o = {}) {
    const dx = zx - a.x, dz = zz - a.z, d = Math.hypot(dx, dz), wMax = G * TAN25 / Math.max(a.v, 15), w = klemme(wickel(Math.atan2(-dx, dz) - a.kurs) / 1.2, -wMax, wMax);
    a.kurs = wickel(a.kurs + w * dt);
    a.v += klemme(vz - a.v, -1.6 * dt, T.acc * 0.5 * dt);
    let vy = klemme((o.vor || 0) + (hz - a.y) / (o.vor ? 2 : 4), -T.sink, T.steig);
    if (o.nieSteigen) vy = Math.min(vy, 0);
    if (!o.ohneBoden) { const fx = -Math.sin(a.kurs) * a.v, fz = Math.cos(a.kurs) * a.v;      // auch 10, 22 und 36 Sekunden voraus schauen: Berge kommen schnell
      // nie in den Berg: Wie hoch ist der Boden hier und ein Stück voraus (in 10, 22, 36 und 55 Sekunden)?
      const vor = (s, ab) => bodenHoehe(a.x + fx * s, a.z + fz * s) - ab;
      const bo = Math.max(vor(0, 0), vor(10, 0), vor(22, 0), vor(36, 100), vor(55, 350)) + (T.klein ? 90 : 180);
      if (a.y < bo) vy = Math.max(vy, Math.min(Math.max(T.steig, 3) * 1.5, (bo - a.y) / 2)); }   // nie in den Berg
    if (o.flare != null && a.y - o.flare < 7) vy = Math.max(vy, -1.3);
    a.y += vy * dt; a.vy = vy;
    a.x += -Math.sin(a.kurs) * a.v * dt; a.z += Math.cos(a.kurs) * a.v * dt;
    if (!o.ohneBoden) { const unten = bodenHoehe(a.x, a.z) + 40; if (a.y < unten) { a.y = unten; a.vy = Math.max(vy, 0); } }      // Notbremse: nie durch einen Grat
    a.roll += (Math.atan(w * a.v / G) - a.roll) * Math.min(1, dt * 1.5); a.nick += (Math.atan2(vy, Math.max(a.v, 10)) + 0.035 - a.nick) * Math.min(1, dt * 1.2);
    return d;
  }
  bewege(a, dt) {
    const s = a.plan[0], T = LEISTUNG[a.typ];
    if (!s) return this.neuerFlug(a);
    const weiter = () => { a.plan.shift(); };
    switch (s.art) {
      case 'park': s.t -= dt; a.v = 0; a.motor = s.t < 50; a.licht = s.t < 50; a.blitz = false; a.lande = false; if (s.t <= 0) { a.plan = []; this.neuerFlug(a); } break;
      case 'weg': a.da = false; s.t -= dt; if (s.t <= 0) { a.plan = []; this.neuerFlug(a); } break;
      case 'rueck': {                                                    // rückwärts vom Tor weg
        const dx = s.x - a.x, dz = s.z - a.z, d = Math.hypot(dx, dz); a.motor = true; a.licht = true; a.v = 0;
        if (d < 1.5) { weiter(); break; } const v = Math.min(1.8, d); a.x += dx / d * v * dt; a.z += dz / d * v * dt; break;
      }
      case 'roll': a.motor = true; a.licht = true; if (this.rolle(a, s.x, s.z, s.v || T.roll, dt, T, platzVon(a.platz).hoehe)) weiter(); break;
      case 'halt':                                                       // am Rollhalt: erst hinrollen, dann warten, bis die Bahn frei ist
        if (!s.da) { if (this.rolle(a, s.x, s.z, T.roll * 0.7, dt, T, s.R.h)) s.da = true; break; }
        a.v = Math.max(0, a.v - 3 * dt); a.x += -Math.sin(a.kurs) * a.v * dt; a.z += Math.cos(a.kurs) * a.v * dt;
        if (this.pisteFrei(s.R, a)) { this.sperre[s.R.key] = a.id; a.blitz = true; a.lande = true; weiter(); }
        break;
      case 'start': {
        const R = s.R, [sj] = R.sq(a.x, a.z), [zx, zz] = R.welt(sj + 300, 0), hh = a.y - R.h;
        if (this.sperre[R.key] && this.sperre[R.key] !== a.id && a.boden) this.zahl.doppelt++;
        if (a.boden) {
          const err = wickel(Math.atan2(-(zx - a.x), zz - a.z) - a.kurs); a.kurs = wickel(a.kurs + klemme(err, -0.3, 0.3) * dt);
          a.v += T.acc * dt; a.x += -Math.sin(a.kurs) * a.v * dt; a.z += Math.cos(a.kurs) * a.v * dt; a.nick += ((a.v > T.vr * 0.92 ? 0.13 : 0) - a.nick) * Math.min(1, dt * 1.5);
          if (a.v >= T.vr) { a.boden = false; a.platz = null; this.zahl.starts++; this.proPlatz[R.P.id].starts++; this.letzterStart[R.key] = this.zeit; if (a.stand && !a.runden) { a.stand.wer = null; a.stand = null; } }
        } else {
          this.fliege(a, zx, zz, a.y + 500, T.tief, dt, T, { ohneBoden: true });
          if (hh > 35 && !T.klein) a.raeder = 0;
          if (hh > 40 && (sj > R.lang * 0.6 || hh > 150)) this.gibFrei(R, a);
          if (hh > (T.klein ? 70 : 150)) { this.gibFrei(R, a); a.lande = false; weiter(); }
        }
        break;
      }
      case 'flug': {
        const d0 = Math.hypot(s.x - a.x, s.z - a.z), hz = s.hoch ? s.h : Math.min(a.reiseY, s.h + 0.045 * Math.max(0, d0 - 1500));
        let vz = s.v || (a.y < 2600 ? T.tief : T.reise);
        for (const b of this.alle) {                                      // nicht auf einen Langsameren auffahren, der vor dir denselben Weg fliegt
          if (b === a || !b.da || b.boden || Math.abs(b.y - a.y) > 200) continue; const bx = b.x - a.x, bz = b.z - a.z, bd = Math.hypot(bx, bz);
          if (bd < 2500 && Math.abs(wickel(Math.atan2(-bx, bz) - a.kurs)) < 0.5 && Math.abs(wickel(b.kurs - a.kurs)) < 0.6) vz = Math.min(vz, Math.max(b.v - 4, T.anflug));
        }
        const d = this.fliege(a, s.x, s.z, hz, vz, dt, T), rad = a.v * a.v / (G * TAN25), n = a.plan[1];
        let vorhalt = 0; if (n && n.x != null && n.art === 'flug') { const k1 = Math.atan2(-(s.x - a.x), s.z - a.z), k2 = Math.atan2(-(n.x - s.x), n.z - s.z); vorhalt = rad * Math.tan(Math.min(1.3, Math.abs(wickel(k2 - k1)) / 2)); }
        const err = Math.abs(wickel(Math.atan2(-(s.x - a.x), s.z - a.z) - a.kurs));
        if (d < Math.max(200, a.v * 1.5) + vorhalt || (err > 1.6 && d < rad * 2.5)) weiter();
        break;
      }
      case 'kreis': {                                                    // Segler im Aufwind
        const w = Math.atan2(a.z - s.z, a.x - s.x) + 0.35, zx = s.x + Math.cos(w) * 140, zz = s.z + Math.sin(w) * 140;
        this.fliege(a, zx, zz, a.y + 50, 25, dt, { ...T, steig: 1.6 }); s.t -= dt; if (a.y >= s.oben || s.t <= 0) { a.plan = []; this.planSegler(a); }
        break;
      }
      case 'anflug': {
        const R = s.R, [sj, q] = R.sq(a.x, a.z), dZ = R.ziel - sj; a.dZiel = dZ;
        const lock = T.klein ? 800 : 5000, knapp = T.klein ? 250 : 900;
        // Die Bahn für sich sichern – oder durchstarten, wenn sie kurz vor dem Aufsetzen noch besetzt ist
        if (dZ < lock && this.sperre[R.key] !== a.id) {
          if (!this.sperre[R.key] && !this.spielerAuf(R)) this.sperre[R.key] = a.id;
          else if (dZ < knapp) { this.durchstarten(a, R, this.spielerAuf(R) ? 'Die Bahn ist nicht frei.' : null); break; }
        }
        // Du bist im Endanflug knapp davor? Dann lieber durchstarten als von hinten auffahren.
        const sp = this.sp;
        if (sp && !sp.boden && dZ > 400) { const [ss, sq_] = R.sq(sp.x, sp.z); if (ss - sj > 0 && ss - sj < 2500 && Math.abs(sq_) < 250 && Math.abs(sp.y - a.y) < 200 && a.v > sp.v + 5) { this.durchstarten(a, R, 'Vor ihm fliegt ein langsameres Flugzeug.'); break; } }
        let vz = dZ < (T.klein ? 1500 : 9000) ? T.anflug : T.klein ? 42 : T.tief * 0.9, eng = false;
        for (const b of this.alle) if (b !== a && b.plan[0] && b.plan[0].art === 'anflug' && b.plan[0].R.key === R.key && b.dZiel < dZ) { const luecke = dZ - b.dZiel; if (luecke < (T.klein ? 500 : 1500)) eng = true; else if (luecke < (T.klein ? 1500 : 5000)) vz = T.anflug * 0.9; }
        if (eng && dZ > knapp) { this.durchstarten(a, R, null); break; }
        const voraus = klemme(a.v * 10, 250, 2500), [zx, zz] = R.welt(sj + voraus, 0), weit = dZ > 8000;
        const vor = -a.v * GLEIT * Math.max(0, Math.cos(wickel(R.kurs - a.kurs)));
        this.fliege(a, zx, zz, R.h + Math.max(0, dZ) * GLEIT, vz, dt, T, { vor, nieSteigen: true, ohneBoden: !weit, flare: R.h });
        if (dZ > 1500) a.y = Math.max(a.y, bodenHoehe(a.x, a.z) + 30);          // im Tal kann ein Hang in den Gleitweg ragen
        if (dZ < 7000) { a.raeder = 1; a.lande = true; }
        if (a.y <= R.h + 0.05) {                                          // aufgesetzt
          a.y = R.h; a.boden = true; a.platz = R.P.id; a.vy = 0; a.dZiel = 1e9; this.zahl.landungen++; this.proPlatz[R.P.id].landungen++;
          this.mess.quer = Math.max(this.mess.quer, Math.abs(q) / R.breit); if (sj < 0) this.mess.kurz++; if (sj > R.lang * 0.6) this.mess.weit++;
          if (this.sperre[R.key] !== a.id) { if (this.sperre[R.key]) this.zahl.doppelt++; this.sperre[R.key] = a.id; }
          if (a.ziel) { if (a.stand && a.stand !== a.ziel) a.stand.wer = null; a.stand = a.ziel; a.ziel = null; }
          a.plan[0] = { art: 'ausrollen', R, auf: [sj, q] };
        }
        break;
      }
      case 'ausrollen': {
        const R = s.R, [sj] = R.sq(a.x, a.z), [zx, zz] = R.welt(sj + 200, 0), err = wickel(Math.atan2(-(zx - a.x), zz - a.z) - a.kurs);
        a.kurs = wickel(a.kurs + klemme(err, -0.3, 0.3) * dt); a.v = Math.max(0, a.v - T.brems * dt); a.x += -Math.sin(a.kurs) * a.v * dt; a.z += Math.cos(a.kurs) * a.v * dt;
        a.nick += (0 - a.nick) * Math.min(1, dt * 1.5); a.roll = 0;
        if (a.v <= T.roll * 1.5) { const nochmal = a.runden > 1; if (a.runden) a.runden--; a.blitz = false; a.lande = false; a.plan = this.rollRein(a, R, sj, nochmal); if (nochmal) a.plan.push(...this.runde(R)); }
        break;
      }
      case 'tu':
        if (s.was === 'frei') this.gibFrei(s.R, a);
        else if (s.was === 'andocken') { const st = a.stand, [x, z] = platzWelt(st.P, st.x, st.z); this.mess.andock = Math.max(this.mess.andock, Math.hypot(a.x - x, a.z - z)); a.x = x; a.z = z; a.kurs = st.kurs; a.v = 0; }
        weiter(); break;
    }
  }

  // ---------------------------------------------------------------- Du und die anderen
  pruefeSpieler(sp, dt) {
    let nah = null, nahD = 1e9;
    for (const a of this.alle) {
      if (!a.da) continue;
      const dx = a.x - sp.x, dz = a.z - sp.z, dy = a.y + 1.5 - sp.y, d = Math.hypot(dx, dz), T = LEISTUNG[a.typ];
      if (!this.stoss && Math.hypot(d, dy) < T.spann * 0.4 + 5) this.stoss = a;
      if (!sp.boden && !a.boden && d < HINWEIS_WEIT && Math.abs(dy) < HINWEIS_HOCH && this.zeit - a.gemeldet > HINWEIS_PAUSE && d < nahD) { nah = a; nahD = d; }
    }
    this.hinweisZeit -= dt;
    if (nah && this.hinweisZeit <= 0) {
      this.hinweisZeit = 12; nah.gemeldet = this.zeit;
      const dx = nah.x - sp.x, dz = nah.z - sp.z, uhr = ((Math.round(wickel(Math.atan2(-dx, dz) - sp.kurs) / (Math.PI / 6)) + 11) % 12) + 1, dh = Math.round((nah.y - sp.y) / 0.3048 / 100) * 100;
      const hoch = Math.abs(dh) < 150 ? 'gleiche Höhe' : `${Math.abs(dh)} Fuß ${dh > 0 ? 'höher' : 'tiefer'}`;
      this.meldungen.push({ text: `Verkehr: ${LEISTUNG[nah.typ].name} (${nah.ruf}) auf ${uhr} Uhr, ${(nahD / 1852).toFixed(1).replace('.', ',')} Meilen, ${hoch}.`, art: 'info' });
    }
  }
  // Alle Flugzeuge, die es gerade gibt (für Bild und Karte)
  sichtbare() { return this.alle.filter(a => a.da); }
}
