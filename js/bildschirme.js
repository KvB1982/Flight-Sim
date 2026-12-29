// Flugsimulator – die Bildschirme im Glas-Cockpit (Habicht, Reiher, Kranich) und die Karte im Bussard. Gemalt auf eine Malfläche, ohne three.js.
//   fluglage : alles zum Fliegen auf einem Bild. Links das Tempo als Band, in der Mitte der Horizont, rechts die Höhe, daneben Steigen und Sinken,
//              unten der Kurs. Mit eingestelltem ILS wandern zwei rosa Rauten: unten = Landekurs, rechts = Gleitweg.
//   navi     : Karte mit der Nase nach oben. Rosa Linie = Flugplan, blaue Kreise = Flughäfen, die Ringe zeigen, wie weit etwas weg ist.
//   triebwerk: Kraft der Motoren, Sprit, Klappen, Räder und eine Liste mit Warnungen.
// Jede Funktion malt in ein Feld der Größe w × h mit der Ecke oben links bei (0 | 0). mehr = { ils, ap, reise } aus main.js.
import { KN, FT, GRAD } from './flugzeuge.js';
import { kursZeigt, steigZeigt } from './instrumente.js';
import { PLAETZE, SEEN, FLUESSE, ORTE } from './region.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ROSA = '#ff5ce0', GRUEN = '#3dff7a', CYAN = '#4fe0ff', GELB = '#ffd23a', ROT = '#ff4136', GRAU = '#8e99a5';
const schrift = (g, t, x, y, gr, farbe = '#fff', wo = 'center') => { g.fillStyle = farbe; g.font = `bold ${gr}px sans-serif`; g.textAlign = wo; g.textBaseline = 'middle'; g.fillText(t, x, y); };
const strich = (g, farbe, breit, ...p) => { g.strokeStyle = farbe; g.lineWidth = breit; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
const feld = (g, x, y, w, h, male) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); male(); g.restore(); };
const drei = k => String(Math.round(((k / GRAD) % 360 + 360) % 360) || 360).padStart(3, '0');
export const strom = f => f.sys ? !!f.sys.haupt : f.drehzahl > 300;

// ---------------------------------------------------------------- Fluglage (PFD)
export function fluglage(g, w, h, f, mehr = {}) {
  const T = f.T.v, e = h / 100, bw = w * 0.17, hw = w * 0.2, oben = h * 0.1, unten = h * 0.82, my = (oben + unten) / 2, lage = [bw + w * 0.02, oben, w - bw - hw - w * 0.09, unten - oben], mx = lage[0] + lage[2] / 2;
  g.fillStyle = '#05070a'; g.fillRect(0, 0, w, h);
  // Horizont
  feld(g, ...lage, () => {
    const px = lage[3] / 44; g.translate(mx, my); g.rotate(-f.roll); g.translate(0, clamp(f.nick / GRAD, -40, 40) * px); const G = w * 1.5;
    g.fillStyle = '#1f7be0'; g.fillRect(-G, -G * 2, G * 2, G * 2); g.fillStyle = '#80502a'; g.fillRect(-G, 0, G * 2, G * 2); strich(g, '#fff', e * 0.8, [-G, 0], [G, 0]);
    for (let d = -30; d <= 30; d += 5) if (d) { const b = lage[2] * (d % 10 ? 0.09 : 0.18); strich(g, '#fff', e * 0.6, [-b, -d * px], [b, -d * px]); if (!(d % 10)) for (const s of [-1, 1]) schrift(g, Math.abs(d), s * (b + 5 * e), -d * px, 5 * e); }
  });
  // Schräglage: Skala oben (dreht mit), das Dreieck darunter zeigt darauf
  const rr = Math.min(lage[2] * 0.44, lage[3] * 0.42); g.save(); g.translate(mx, my); g.rotate(-f.roll); for (const d of [-45, -30, -20, -10, 0, 10, 20, 30, 45]) { const a = (d - 90) * GRAD, l = d % 30 ? 2.5 : 4.5; strich(g, '#fff', e * 0.7, [Math.cos(a) * rr, Math.sin(a) * rr], [Math.cos(a) * (rr + l * e), Math.sin(a) * (rr + l * e)]); } g.restore();
  g.fillStyle = Math.abs(f.roll) > 35 * GRAD ? GELB : '#fff'; g.beginPath(); g.moveTo(mx, my - rr + 0.5 * e); g.lineTo(mx - 2.6 * e, my - rr + 5 * e); g.lineTo(mx + 2.6 * e, my - rr + 5 * e); g.fill();
  g.fillRect(mx - 3 * e + clamp(f.kugel, -1, 1) * 7 * e, my - rr + 6 * e, 6 * e, 1.6 * e);      // der Balken unter dem Dreieck ist die „Kugel“
  // das eigene Flugzeug: schwarz mit gelbem Rand
  for (const [farbe, b] of [['#000', 3.6], [GELB, 1.8]]) { strich(g, farbe, e * b, [mx - 25 * e, my], [mx - 11 * e, my], [mx - 11 * e, my + 4 * e]); strich(g, farbe, e * b, [mx + 25 * e, my], [mx + 11 * e, my], [mx + 11 * e, my + 4 * e]); } g.fillStyle = GELB; g.fillRect(mx - 1.3 * e, my - 1.3 * e, 2.6 * e, 2.6 * e);
  const ap = mehr.ap, I = mehr.ils && mehr.ils.I, m = I && mehr.ils.m;
  // Tempo-Band
  const kn = (f.iasZeigt ?? f.ias) / KN, pk = lage[3] / 90, y = v => my - (v - kn) * pk;
  feld(g, 0, oben, bw, lage[3], () => {
    g.fillStyle = '#2b333d'; g.fillRect(0, oben, bw, lage[3]);
    for (let v = Math.max(0, Math.ceil((kn - 50) / 10) * 10); v < kn + 50; v += 10) { strich(g, '#fff', e * 0.5, [bw - 5 * e, y(v)], [bw - 2 * e, y(v)]); if (!(v % 20)) schrift(g, v, bw - 7 * e, y(v), 5.4 * e, '#fff', 'right'); }
    const leiste = (a, b, farbe) => { g.fillStyle = farbe; g.fillRect(bw - 1.7 * e, y(b), 1.7 * e, y(a) - y(b)); }; leiste(-60, f.klappen > 0.5 ? T.abriss0 : T.abriss, ROT); leiste(T.normalMax, T.nie, GELB); leiste(T.nie, 600, ROT); if (f.klappen > 0.02) leiste(T.klappenMax, T.nie, ROT);
    if (ap && ap.an.tempo) { const s = y(ap.soll.tempo / KN); g.fillStyle = ROSA; g.beginPath(); g.moveTo(bw - 6 * e, clamp(s, oben, unten)); g.lineTo(bw, clamp(s, oben, unten) - 3 * e); g.lineTo(bw, clamp(s, oben, unten) + 3 * e); g.fill(); }
  });
  g.fillStyle = '#000'; g.fillRect(0, my - 5.5 * e, bw - 3 * e, 11 * e); g.strokeStyle = '#fff'; g.lineWidth = e * 0.6; g.strokeRect(0.3 * e, my - 5.5 * e, bw - 3 * e, 11 * e); schrift(g, Math.round(kn), bw - 4.4 * e, my + 0.5 * e, Math.min(8.6 * e, bw * 0.4), '#fff', 'right');
  // Höhen-Band
  const ft = (f.p[1] + (f.nn || 0) + (f.hoeheFehler || 0)) / FT, hx = lage[0] + lage[2] + w * 0.02, ph = lage[3] / 900, yh = v => my - (v - ft) * ph;
  feld(g, hx, oben, hw, lage[3], () => {
    g.fillStyle = '#2b333d'; g.fillRect(hx, oben, hw, lage[3]); const grund = yh(ft - f.hoeheGrund / FT); if (grund < unten) { g.fillStyle = '#6b3d1c'; g.fillRect(hx, grund, hw, unten - grund); }
    for (let v = Math.ceil((ft - 500) / 100) * 100; v < ft + 500; v += 100) { strich(g, '#fff', e * 0.5, [hx, yh(v)], [hx + 3 * e, yh(v)]); if (!(v % 200)) schrift(g, v, hx + hw - 1.5 * e, yh(v), 4.8 * e, '#fff', 'right'); }
    if (ap && ap.an.hoehe) { const s = clamp(yh(ap.soll.hoehe / FT), oben, unten); g.strokeStyle = ROSA; g.lineWidth = e; g.strokeRect(hx + 0.6 * e, s - 4 * e, hw - 1.2 * e, 8 * e); }
  });
  g.fillStyle = '#000'; g.fillRect(hx, my - 5.5 * e, hw, 11 * e); g.strokeStyle = '#fff'; g.lineWidth = e * 0.6; g.strokeRect(hx, my - 5.5 * e, hw, 11 * e); schrift(g, Math.round(ft / 10) * 10, hx + hw - 1.2 * e, my + 0.5 * e, Math.min(7.6 * e, hw * 0.34), '#fff', 'right');
  // Steigen und Sinken: ein Zeiger auf einer kleinen Skala, je schneller, desto enger
  const vx = hx + hw + 1.2 * e, fpm = steigZeigt(f) / FT * 60, vy = v => my - Math.sign(v) * Math.sqrt(Math.min(1, Math.abs(v) / 4000)) * lage[3] * 0.4;
  g.fillStyle = '#171c22'; g.fillRect(vx, my - lage[3] * 0.42, w - vx, lage[3] * 0.84); for (const v of [-4000, -2000, -1000, 0, 1000, 2000, 4000]) { strich(g, GRAU, e * 0.5, [vx, vy(v)], [vx + 2 * e, vy(v)]); if (v) schrift(g, Math.abs(v / 1000), w - 0.6 * e, vy(v), 3.6 * e, GRAU, 'right'); }
  strich(g, Math.abs(fpm) > 2500 ? GELB : GRUEN, e * 1.2, [w + 4 * e, my], [vx + 1 * e, vy(fpm)]);
  // Kurs unten als Band
  const ku = kursZeigt(f), kg = ku / GRAD, pg = lage[2] / 60, ky = unten + h * 0.03, kh = h * 0.1;
  feld(g, lage[0], ky, lage[2], kh, () => { g.fillStyle = '#2b333d'; g.fillRect(lage[0], ky, lage[2], kh); for (let d = Math.ceil((kg - 35) / 5) * 5; d < kg + 35; d += 5) { const x = mx + (d - kg) * pg, n = ((d % 360) + 360) % 360; strich(g, '#fff', e * 0.5, [x, ky], [x, ky + (d % 10 ? 1.5 : 3) * e]); if (!(d % 10)) schrift(g, n % 90 ? n / 10 : 'NOSW'[n / 90], x, ky + 6.5 * e, 4.6 * e, n % 90 ? '#fff' : GELB); }
    if (ap && ap.an.kurs) { const d = Math.atan2(Math.sin(ap.soll.kurs - ku), Math.cos(ap.soll.kurs - ku)) / GRAD; g.fillStyle = ROSA; g.fillRect(clamp(mx + d * pg, lage[0], lage[0] + lage[2]) - 2 * e, ky, 4 * e, 1.8 * e); } });
  g.fillStyle = GELB; g.beginPath(); g.moveTo(mx, ky + 0.5 * e); g.lineTo(mx - 2 * e, ky - 3 * e); g.lineTo(mx + 2 * e, ky - 3 * e); g.fill(); schrift(g, drei(ku) + '°', bw * 0.5, ky + kh * 0.5, 6 * e, GELB);
  // ILS: Rauten auf je vier Punkten
  if (m) {
    const lx = mx, ly = unten - 4 * e, gx = lage[0] + lage[2] - 4 * e, sp = 9 * e, raute = (x, y) => { g.fillStyle = ROSA; g.beginPath(); g.moveTo(x, y - 3 * e); g.lineTo(x + 2.6 * e, y); g.lineTo(x, y + 3 * e); g.lineTo(x - 2.6 * e, y); g.fill(); };
    g.strokeStyle = '#fff'; g.lineWidth = e * 0.5; for (const k of [-2, -1, 1, 2]) { g.beginPath(); g.arc(lx + k * sp, ly, 1.3 * e, 0, TAU); g.stroke(); g.beginPath(); g.arc(gx, my + k * sp, 1.3 * e, 0, TAU); g.stroke(); }
    if (m.locDa) raute(lx - clamp(m.loc, -2.3, 2.3) * sp, ly); if (m.gsDa) raute(gx, my + clamp(m.gs, -2.3, 2.3) * sp);
  }
  // oben: was der Autopilot gerade hält
  g.fillStyle = '#10151b'; g.fillRect(0, 0, w, oben - e); const A = ap && ap.aktiv ? [ap.an.route && 'PLAN', ap.an.tempo && 'TEMPO', ap.an.kurs && 'KURS', ap.an.hoehe && 'HÖHE', ap.an.anflug && (ap.soll.anflug > 2 ? 'LANDUNG' : ap.soll.anflug > 1 ? 'GLEITWEG' : ap.soll.anflug ? 'LANDEKURS' : 'ILS')].filter(Boolean) : [];
  if (A.length) A.forEach((t, i) => schrift(g, t, w * (i + 0.5) / A.length, oben / 2, 5 * e, GRUEN)); else schrift(g, 'VON HAND', w / 2, oben / 2, 5 * e, GRAU);
  // unter 2500 Fuß: Höhe über dem Boden groß in den Horizont
  const rh = f.hoeheGrund / FT; if (rh < 2500 && !f.amBoden) { g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(mx - 10 * e, unten - 16 * e, 20 * e, 8 * e); schrift(g, Math.round(rh / (rh > 100 ? 10 : 1)) * (rh > 100 ? 10 : 1), mx, unten - 11.7 * e, 7 * e, rh < 200 ? GELB : GRUEN); }
}

// ---------------------------------------------------------------- Navigation (ND)
// weit = so viele Seemeilen bis zum äußeren Ring; gelaende = Seen, Flüsse und Orte mitmalen (die Karte im Bussard)
export function navi(g, w, h, f, mehr = {}, { gelaende = false, weit = null } = {}) {
  const e = h / 100, hin = mehr.reise && mehr.reise.navi, rest = hin && hin.ziel ? hin.lage(f).weit / 1852 : 20, R = weit || (f.amBoden ? 10 : rest < 8 ? 10 : rest < 18 ? 20 : 40);
  const cx = w / 2, cy = h * (gelaende ? 0.66 : 0.82), r = Math.min(h * 0.66, cy - h * 0.12, w * 0.62), px = r / (R * 1852), ku = kursZeigt(f), c = Math.cos(f.kurs), s = Math.sin(f.kurs);
  const ort = (x, z) => { const o = -(x - f.p[0]), n = z - f.p[2]; return [cx + (o * c - n * s) * px, cy - (o * s + n * c) * px]; }, da = ([x, y], rand = 0) => x > -rand && x < w + rand && y > -rand && y < h + rand;
  g.fillStyle = gelaende ? '#1d3a24' : '#05070a'; g.fillRect(0, 0, w, h);
  feld(g, 0, 0, w, h, () => {
    if (gelaende) {
      g.strokeStyle = '#2f7fd6'; g.lineWidth = 0.9 * e; g.lineJoin = 'round'; for (const F of FLUESSE) { g.beginPath(); for (let i = 0; i < F.p.length; i += 6) { const [x, y] = ort(F.p[i][0], F.p[i][1]); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
      g.fillStyle = '#2f7fd6'; for (const S of SEEN) { const p = ort(S.x, S.z); if (!da(p, 200)) continue; g.save(); g.translate(...p); g.rotate((S.dreh || 0) - f.kurs); g.beginPath(); g.ellipse(0, 0, Math.max(1, S.b * px), Math.max(1, S.a * px), 0, 0, TAU); g.fill(); g.restore(); }
      for (const O of ORTE) { const p = ort(O.x, O.z); if (!da(p)) continue; g.fillStyle = '#c9b458'; g.beginPath(); g.arc(...p, Math.max(1.2 * e, (O.r || 800) * px), 0, TAU); g.fill(); if ((O.r || 0) > 1500) schrift(g, O.name, p[0], p[1] - 4 * e, 4 * e, '#fff3c0'); }
    }
    // Ringe
    g.strokeStyle = gelaende ? 'rgba(255,255,255,0.4)' : '#55606c'; g.lineWidth = 0.5 * e; g.setLineDash([2 * e, 2 * e]); g.beginPath(); g.arc(cx, cy, r / 2, 0, TAU); g.stroke(); g.setLineDash([]); schrift(g, R / 2, cx + r / 2 * 0.72, cy - r / 2 * 0.72, 4.4 * e, GRAU);
    // Kursrose außen
    g.strokeStyle = '#fff'; g.lineWidth = 0.6 * e; g.beginPath(); g.arc(cx, cy, r, Math.PI, TAU); g.stroke();
    for (let d = 0; d < 360; d += 5) { const a = d * GRAD - ku, sa = Math.sin(a), ca = Math.cos(a); if (ca < 0.05) continue; const l = d % 10 ? 1.6 : 3; strich(g, '#fff', 0.5 * e, [cx + sa * r, cy - ca * r], [cx + sa * (r - l * e), cy - ca * (r - l * e)]);
      if (!(d % 30)) schrift(g, d % 90 ? d / 10 : 'NOSW'[d / 90], cx + sa * (r - 6.5 * e), cy - ca * (r - 6.5 * e), 5 * e, d % 90 ? '#fff' : GELB); }
    // Flughäfen
    for (const P of PLAETZE) { const p = ort(P.mx ?? P.x, P.mz ?? P.z); if (!da(p) || Math.hypot(p[0] - cx, p[1] - cy) < 9 * e || p[1] < 12 * e) continue; g.strokeStyle = CYAN; g.lineWidth = 0.9 * e; g.beginPath(); g.arc(...p, 2.2 * e, 0, TAU); g.stroke(); schrift(g, P.name.slice(0, 11), p[0] + 3.6 * e, p[1], 4.2 * e, CYAN, 'left'); }
    // Wetterradar: eine Wolke, die der Kapitän umfliegen kann (js/kommandant.js). Grün = Regen, rot in der Mitte = Gewitter
    const Z = mehr.reise && mehr.reise.unterwegs && mehr.reise.unterwegs.radar;
    if (Z) for (const [k, farbe] of [[1.25, '#1f9d3a'], ...(Z.rot ? [[0.85, '#d9c02a'], [0.5, '#e02a1e']] : [[0.6, '#2fbf4c']])]) { g.fillStyle = farbe; for (const [dx, dz, m] of [[0, 0, 1], [0.7, 0.3, 0.6], [-0.6, 0.5, 0.55], [0.1, -0.7, 0.6]]) { g.beginPath(); g.arc(...ort(Z.x + dx * Z.r * k, Z.z + dz * Z.r * k), Math.max(1, Z.r * k * m * px), 0, TAU); g.fill(); } }
    // Flugplan
    if (hin) { const W = hin.plan.punkte.map(p => ort(p.x, p.z)); strich(g, ROSA, 1.1 * e, ...W); W.forEach((p, i) => { if (!da(p, 40)) return; g.fillStyle = i === hin.nr ? ROSA : '#fff'; g.beginPath(); g.moveTo(p[0], p[1] - 2.6 * e); g.lineTo(p[0] + 2 * e, p[1]); g.lineTo(p[0], p[1] + 2.6 * e); g.lineTo(p[0] - 2 * e, p[1]); g.fill(); }); }
    // Landekurs-Strahl des eingestellten ILS
    const I = mehr.ils && mehr.ils.I; if (I) { const P = I.P, k = I.kurs, a = ort(P.mx ?? P.x, P.mz ?? P.z), b = ort((P.mx ?? P.x) + Math.sin(k) * 14000, (P.mz ?? P.z) - Math.cos(k) * 14000); g.setLineDash([3 * e, 2 * e]); strich(g, GRUEN, 0.8 * e, a, b); g.setLineDash([]); }
  });
  // das eigene Flugzeug
  g.strokeStyle = gelaende ? '#fff' : GELB; g.lineWidth = 1.3 * e; g.beginPath(); g.moveTo(cx, cy - 4 * e); g.lineTo(cx, cy + 4 * e); g.moveTo(cx - 4 * e, cy); g.lineTo(cx + 4 * e, cy); g.moveTo(cx - 1.8 * e, cy + 3.4 * e); g.lineTo(cx + 1.8 * e, cy + 3.4 * e); g.stroke();
  g.fillStyle = '#000'; g.fillRect(cx - 9 * e, 1 * e, 18 * e, 8 * e); g.strokeStyle = '#fff'; g.lineWidth = 0.5 * e; g.strokeRect(cx - 9 * e, 1 * e, 18 * e, 8 * e); schrift(g, drei(ku), cx, 5.4 * e, 6.4 * e);
  schrift(g, Math.round(Math.hypot(f.v[0], f.v[2]) / KN) + ' kn', 2 * e, 5 * e, 5 * e, GRUEN, 'left'); schrift(g, R + ' NM', 2 * e, h - 4 * e, 4.6 * e, GRAU, 'left');
  if (hin && hin.ziel) { const L = hin.lage(f); schrift(g, hin.ziel.name.slice(0, 13), w - 2 * e, 5 * e, 5 * e, ROSA, 'right'); schrift(g, `${(L.weit / 1852).toFixed(1).replace('.', ',')} NM` + (L.min ? ` · ${Math.max(1, Math.round(L.min))} min` : ''), w - 2 * e, 11 * e, 4.6 * e, '#fff', 'right'); }
}

// ---------------------------------------------------------------- Triebwerke und Systeme (EICAS)
export function warnungen(f) {
  const W = [], T = f.T, kn = (f.iasZeigt ?? f.ias) / KN, tief = f.hoeheGrund < 230 && !f.amBoden;
  if (!strom(f)) return W;
  if (f.triebwerk && T.motoren) f.triebwerk.forEach((k, i) => { if (!f.amBoden && k < 0.02 && f.gas > 0.2) W.push(['TRIEBWERK ' + (i ? 'RECHTS' : 'LINKS'), ROT]); });
  if (T.fahrwerkEin && tief && f.fahrwerk < 0.95 && f.steig < 0) W.push(['FAHRWERK NICHT UNTEN', ROT]);
  if (kn > T.v.nie) W.push(['ZU SCHNELL', ROT]); if (f.abriss > 0.3) W.push(['ZU LANGSAM', ROT]);
  if (f.klappen > 0.05 && kn > T.v.klappenMax) W.push(['KLAPPEN: TEMPO', GELB]); if (T.fahrwerkEin && f.fahrwerk > 0.05 && kn > T.v.fahrwerkMax) W.push(['FAHRWERK: TEMPO', GELB]);
  if (f.sprit < T.tank * 0.08) W.push(['WENIG SPRIT', GELB]); if (f.bremse > 0.5 && f.amBoden) W.push(['BREMSE', GRUEN]);
  return W;
}
export function triebwerk(g, w, h, f, mehr = {}, { nurWarnung = false } = {}) {
  const e = h / 100, T = f.T, n = T.motoren ? T.motoren.length : 1, turbo = !!T.turbine; g.fillStyle = '#05070a'; g.fillRect(0, 0, w, h);
  const teil = nurWarnung ? 0 : 0.37 * h;
  if (!nurWarnung) for (let i = 0; i < n; i++) {
    const laeuft = n > 1 && f.triebwerk && !f.amBoden ? f.triebwerk[i] : 1, p = f.drehzahl / T.vollDreh * (laeuft < 0.02 ? 0.12 : 1), x = w * (n > 1 ? 0.27 + 0.46 * i : 0.5), y = h * 0.22, r = Math.min(h * 0.17, w * 0.18), a = v => (-210 + clamp(v, 0, 1.1) / 1.1 * 240) * GRAD;
    g.lineWidth = 1.2 * e; g.strokeStyle = '#fff'; g.beginPath(); g.arc(x, y, r, a(0), a(1)); g.stroke(); g.strokeStyle = ROT; g.beginPath(); g.arc(x, y, r, a(1), a(1.1)); g.stroke();
    g.fillStyle = 'rgba(120,140,160,0.35)'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r * 0.93, a(0), a(p)); g.fill(); strich(g, p > 1.01 ? ROT : GRUEN, 1.6 * e, [x, y], [x + Math.cos(a(p)) * r, y + Math.sin(a(p)) * r]);
    // blaue Marke: so weit steht der Gashebel
    const s = a(0.25 + f.gas * 0.75); strich(g, CYAN, 1.4 * e, [x + Math.cos(s) * r, y + Math.sin(s) * r], [x + Math.cos(s) * (r + 3 * e), y + Math.sin(s) * (r + 3 * e)]);
    schrift(g, turbo ? Math.round(p * 100) : Math.round(p * T.vollDreh / 10) * 10, x + r * 0.35, y + r * 0.5, 7.4 * e, p < 0.2 ? GELB : GRUEN);
  }
  if (!nurWarnung) { schrift(g, turbo ? 'KRAFT %' : 'U/min', w / 2, 4 * e, 4.4 * e, GRAU); strich(g, '#3a444e', 0.5 * e, [4 * e, teil], [w - 4 * e, teil]); }
  // Zahlen
  const kg = Math.round(f.sprit / 10) * 10, fluss = Math.round(T.verbrauch * 3600 * Math.max(0.12, f.gas) * (f.motorAn === false ? 0 : 1) / 10) * 10, zeile = (y, t, v, farbe = GRUEN) => { schrift(g, t, 5 * e, y, 4.8 * e, GRAU, 'left'); schrift(g, v, w - 5 * e, y, 5.8 * e, farbe, 'right'); }, y0 = teil + 6 * e;
  zeile(y0, 'SPRIT', kg + ' kg', kg < T.tank * 0.08 ? GELB : GRUEN); zeile(y0 + 7.5 * e, 'VERBRAUCH', fluss + ' kg/h'); zeile(y0 + 15 * e, 'TRIMMUNG', (f.trimm > 0 ? '+' : '') + Math.round(f.trimm * 100));
  // Klappen und Räder als Bild
  const ky = y0 + 24 * e; schrift(g, 'KLAPPEN', 5 * e, ky, 4.8 * e, GRAU, 'left'); const kx = Math.max(w * 0.4, 33 * e), kb = w - kx - 17 * e; g.strokeStyle = '#fff'; g.lineWidth = 0.6 * e; g.strokeRect(kx, ky - 1.6 * e, kb, 3.2 * e); g.fillStyle = Math.abs(f.klappen - f.klappenStufe / (T.klappen.length - 1)) > 0.02 ? GELB : GRUEN; g.fillRect(kx, ky - 1.6 * e, kb * f.klappen, 3.2 * e); schrift(g, T.klappen[f.klappenStufe] + '°', w - 5 * e, ky, 5.8 * e, '#fff', 'right');
  if (T.fahrwerkEin) { const farbe = f.fahrwerk > 0.98 ? GRUEN : f.fahrwerk < 0.02 ? GRAU : GELB, ry = ky + 8.5 * e; schrift(g, 'RÄDER', 5 * e, ry, 4.8 * e, GRAU, 'left'); [0, 1, 2].forEach(i => { g.beginPath(); g.arc(28 * e + i * 5.6 * e, ry, 2.2 * e, 0, TAU); if (f.fahrwerk < 0.02) { g.strokeStyle = farbe; g.stroke(); } else { g.fillStyle = farbe; g.fill(); } }); schrift(g, f.fahrwerk > 0.98 ? 'UNTEN' : f.fahrwerk < 0.02 ? 'DRIN' : 'LÄUFT', w - 3 * e, ry, 4.4 * e, farbe, 'right'); }
  const W = warnungen(f), wy = ky + 14.5 * e; strich(g, '#3a444e', 0.5 * e, [4 * e, wy], [w - 4 * e, wy]); if (W.length) W.slice(0, nurWarnung ? 6 : 2).forEach(([t, farbe], i) => schrift(g, t, w / 2, wy + (6 + i * 7) * e, Math.min(5.4 * e, w * 0.072), farbe)); else schrift(g, 'ALLES IN ORDNUNG', w / 2, wy + 7 * e, Math.min(4.8 * e, w * 0.08), '#5b6a62');
}

// Unterer Bildschirm in der Mitte des Jets: das Flugzeug von oben mit Türen, Klappen, Bremsklappen, Rädern und Sprit
export function zustand(g, w, h, f) {
  const e = h / 100, cx = w * 0.36, T = f.T, an = (x, y, r, farbe) => { g.fillStyle = farbe; g.beginPath(); g.arc(x, y, r * e, 0, TAU); g.fill(); }; g.fillStyle = '#05070a'; g.fillRect(0, 0, w, h);
  schrift(g, f.stoer ? 'BREMSKLAPPEN' : f.amBoden ? 'AM BODEN' : 'IN DER LUFT', cx, 6 * e, 7 * e, f.stoer ? GRUEN : GRAU);
  strich(g, '#cfd6dc', 1.4 * e, [cx, 13 * e], [cx + 4 * e, 20 * e], [cx + 4 * e, 82 * e], [cx, 94 * e], [cx - 4 * e, 82 * e], [cx - 4 * e, 20 * e], [cx, 13 * e]);
  for (const s of [1, -1]) { strich(g, '#cfd6dc', 1.4 * e, [cx + s * 4 * e, 40 * e], [cx + s * 46 * e, 60 * e], [cx + s * 46 * e, 65 * e], [cx + s * 4 * e, 57 * e]); strich(g, '#cfd6dc', 1.2 * e, [cx + s * 3.5 * e, 84 * e], [cx + s * 15 * e, 90 * e], [cx + s * 15 * e, 93 * e], [cx + s * 2.5 * e, 90 * e]);
    strich(g, f.klappen > 0.02 ? GRUEN : '#3a444e', 2.4 * e, [cx + s * 6 * e, (59 + f.klappen * 6) * e], [cx + s * 32 * e, (64 + f.klappen * 6) * e]); if (f.stoer) strich(g, GRUEN, 2 * e, [cx + s * 9 * e, 53 * e], [cx + s * 26 * e, 58 * e]);
    const k = f.triebwerk && !f.amBoden ? f.triebwerk[s > 0 ? 1 : 0] : 1; an(cx + s * 17 * e, 45 * e, 4, k < 0.02 ? ROT : GRUEN); an(cx + s * 11 * e, 58 * e, 2.6, f.fahrwerk > 0.98 ? GRUEN : f.fahrwerk < 0.02 ? '#2c3640' : GELB); } an(cx, 24 * e, 2.6, f.fahrwerk > 0.98 ? GRUEN : f.fahrwerk < 0.02 ? '#2c3640' : GELB);
  const x = w - 3 * e, zeile = (y, t, v, farbe = GRUEN) => { schrift(g, t, x, y * e, 6 * e, GRAU, 'right'); schrift(g, v, x, (y + 8) * e, 8 * e, farbe, 'right'); }; zeile(16, 'SPRIT', Math.round(f.sprit / 100) / 10 + ' t', f.sprit < T.tank * 0.08 ? GELB : GRUEN); zeile(38, 'GEWICHT', Math.round((T.leer + T.zuladung + f.sprit) / 100) / 10 + ' t'); zeile(60, 'LAST', f.last.toFixed(1).replace('.', ',') + ' g', Math.abs(f.last - 1) > 0.6 ? GELB : GRUEN);
}

// ---------------------------------------------------------------- Kleine Anzeigen
// Bedienleiste des Autopiloten unter der Scheibe: vier Fenster mit den eingestellten Zielen
export function leiste(g, w, h, f, mehr = {}) {
  const ap = mehr.ap, I = mehr.ils && mehr.ils.I; g.fillStyle = '#17191c'; g.fillRect(0, 0, w, h);
  const F = [['TEMPO', ap && ap.an.tempo ? Math.round(ap.soll.tempo / KN) : '---', ap && ap.an.tempo], ['KURS', ap && ap.an.kurs ? drei(ap.soll.kurs) : '---', ap && ap.an.kurs], ['HÖHE', ap && ap.an.hoehe ? Math.round(ap.soll.hoehe / FT / 100) * 100 : '-----', ap && ap.an.hoehe], ['ILS', I ? I.freq : '---.--', ap && ap.an.anflug]];
  F.forEach(([t, v, an], i) => { const x = w * (i + 0.5) / 4, b = w * 0.19; schrift(g, t, x, h * 0.16, h * 0.2, '#cfd6dc'); g.fillStyle = '#060606'; g.fillRect(x - b / 2, h * 0.3, b, h * 0.42); schrift(g, v, x, h * 0.53, h * 0.38, '#ffb04a'); g.fillStyle = an ? GRUEN : '#2c3036'; g.fillRect(x - b * 0.3, h * 0.82, b * 0.6, h * 0.1); });
}
// Not-Anzeige: kleiner Horizont mit Tempo und Höhe, falls die großen Bildschirme ausfallen
export function reserve(g, w, h, f) {
  const e = h / 100; feld(g, 0, 0, w, h, () => { g.save(); g.translate(w / 2, h / 2); g.rotate(-f.roll); g.translate(0, f.nick / GRAD * h / 50); g.fillStyle = '#2a7bd0'; g.fillRect(-w * 2, -h * 4, w * 4, h * 4); g.fillStyle = '#7a4f2a'; g.fillRect(-w * 2, 0, w * 4, h * 4); strich(g, '#fff', e, [-w, 0], [w, 0]); g.restore(); });
  strich(g, GELB, 3 * e, [w * 0.3, h / 2], [w * 0.43, h / 2]); strich(g, GELB, 3 * e, [w * 0.57, h / 2], [w * 0.7, h / 2]); g.fillStyle = 'rgba(0,0,0,0.75)'; g.fillRect(0, h * 0.38, w * 0.25, h * 0.24); g.fillRect(w * 0.7, h * 0.38, w * 0.3, h * 0.24);
  schrift(g, Math.round((f.iasZeigt ?? f.ias) / KN), w * 0.125, h * 0.51, 12 * e); schrift(g, Math.round((f.p[1] + (f.nn || 0)) / FT / 10) * 10, w * 0.85, h * 0.51, 11 * e);
}

// ---------------------------------------------------------------- Mehrere Bildschirme auf einer Malfläche
// liste = [{ w, h (Mal-Maße), male(g, w, h, f, mehr), jede (Sekunden zwischen zwei Bildern) }]; alle liegen nebeneinander. zelle(i) = [x, y, w, h].
export class SchirmFlaeche {
  constructor(liste) {
    this.liste = liste; let x = 0, hoch = 0; this.zellen = liste.map(S => { const z = [x, 0, S.w, S.h]; x += S.w + 4; hoch = Math.max(hoch, S.h); return z; }); this.w = x; this.h = hoch; this.mal = 1; this.rest = liste.map(() => 0);
    this.bild = document.createElement('canvas'); this.bild.width = this.w; this.bild.height = this.h; this.g = this.bild.getContext('2d');
  }
  // so viele echte Bildpunkte je Mal-Maß; gibt true zurück, wenn die Fläche neu angelegt wurde
  groesse(mal) { mal = clamp(Math.ceil(mal * 4) / 4, 0.75, 2.5); if (mal === this.mal) return false; this.mal = mal; this.bild.width = this.w * mal; this.bild.height = this.h * mal; this.rest.fill(0); return true; }
  male(f, dt, mehr) {
    let neu = false; const g = this.g, an = strom(f);
    this.liste.forEach((S, i) => { this.rest[i] -= dt; if (this.rest[i] > 0) return; this.rest[i] = S.jede || 1 / 30; neu = true; const [x, y, w, h] = this.zellen[i];
      g.save(); g.setTransform(this.mal, 0, 0, this.mal, x * this.mal, y * this.mal); g.beginPath(); g.rect(0, 0, w, h); g.clip(); if (an) S.male(g, w, h, f, mehr); else { g.fillStyle = '#07090b'; g.fillRect(0, 0, w, h); } g.restore(); });
    return neu;
  }
}
// Flugcomputer (FMS): die nächsten Punkte des Flugplans mit Kurs und Entfernung, unten Ziel, Bahn und Ankunft
export function rechner(g, w, h, f, mehr = {}) {
  const e = h / 100, R = mehr.reise, hin = R && R.navi; g.fillStyle = '#04120a'; g.fillRect(0, 0, w, h); schrift(g, 'FLUGPLAN', w / 2, 8 * e, 9 * e, '#fff'); strich(g, '#2f6b48', 0.8 * e, [4 * e, 15 * e], [w - 4 * e, 15 * e]);
  if (!hin) { schrift(g, 'KEIN PLAN', w / 2, 45 * e, 10 * e, GRUEN); schrift(g, 'freier Flug', w / 2, 60 * e, 7 * e, GRAU); return; }
  const P = hin.plan.punkte, a = clamp(hin.nr, 0, Math.max(0, P.length - 4));
  for (let i = 0; i < 4 && a + i < P.length; i++) { const p = P[a + i], y = (25 + i * 14) * e, jetzt = a + i === hin.nr, v = P[a + i - 1]; schrift(g, p.name.slice(0, 13).toUpperCase(), 4 * e, y, 8 * e, jetzt ? ROSA : a + i < hin.nr ? GRAU : GRUEN, 'left');
    const m = jetzt ? hin.lage(f).weit : v ? Math.hypot(p.x - v.x, p.z - v.z) : 0; if (m) schrift(g, Math.round(m / 1852) + ' NM', w - 4 * e, y, 7 * e, '#fff', 'right'); }
  strich(g, '#2f6b48', 0.8 * e, [4 * e, 77 * e], [w - 4 * e, 77 * e]); const B = R.ziel.bahnen ? R.ziel.bahnen[R.endeZiel] : ''; schrift(g, 'LANDEBAHN ' + B, 4 * e, 85 * e, 7.5 * e, CYAN, 'left'); if (hin.ziel) { const L = hin.lage(f); if (L.min) schrift(g, Math.round(L.min) + ' MIN', w - 4 * e, 85 * e, 7.5 * e, '#fff', 'right'); }
}
