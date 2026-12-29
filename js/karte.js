// Flugsimulator – die Landkarte: das Alpenvorland von oben, gemalt auf eine Malfläche. Ohne three.js.
//
// Die Karte wird im Flugplaner benutzt (Punkte antippen) und im Flug (Taste M): Dort zeigt sie, wo man ist.
// Norden ist oben, Westen links. Erinnerung: In der Welt ist +x Westen und +z Norden.
import { GRENZE, PLAETZE, SEEN, FLUESSE, STRASSEN, ORTE, GIPFEL, bodenHoehe, bodenArt, NN, NM } from './region.js';
import { FEUER, grad3 } from './navigation.js';
import { FT, KN } from './flugzeuge.js';

// Wie eng sind die Kurven in der Platzrunde? Halbmesser einer Kurve mit SCHRAEG Grad Schräglage bei `kn` Knoten (r = v² / (g · tan Schräglage))
export const SCHRAEG = 25;
export const kurvenRadius = kn => (kn * KN) ** 2 / (9.81 * Math.tan(SCHRAEG * Math.PI / 180));

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FARBEN = { see: [86, 140, 196], fluss: [86, 140, 196], ort: [214, 196, 176], dorf: [220, 205, 182], wald: [168, 200, 146], feld: [214, 222, 168], alm: [196, 206, 150], fels: [176, 166, 150], schnee: [240, 243, 247] };
const BILD_ZELLE = 800;        // ein Bildpunkt des Karten-Hintergrunds ist so viele Meter breit

// Der Hintergrund (Farben nach der Landschaft, Berge mit Schatten) wird nur einmal gemalt und dann immer wieder benutzt
let grund = null;
function grundBild() {
  if (grund) return grund;
  const nx = Math.ceil((GRENZE.x1 - GRENZE.x0) / BILD_ZELLE), nz = Math.ceil((GRENZE.z1 - GRENZE.z0) / BILD_ZELLE);
  const c = document.createElement('canvas'); c.width = nx; c.height = nz;
  const g = c.getContext('2d'), bild = g.createImageData(nx, nz), d = bild.data;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    // Bildpunkt (0,0) ist oben links = Nordwesten = größtes x und größtes z
    const x = GRENZE.x1 - (i + 0.5) * BILD_ZELLE, z = GRENZE.z1 - (j + 0.5) * BILD_ZELLE, h = bodenHoehe(x, z);
    // Vier Stellen im Kästchen ansehen und die Farben mischen – sonst flimmern Wald und Feld wie ein Schachbrett
    let fr = 0, fg = 0, fb = 0, see = 0;
    for (const [u, v] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) { const art = bodenArt(x + u * BILD_ZELLE, z + v * BILD_ZELLE), c = FARBEN[art] || FARBEN.feld; fr += c[0] / 4; fg += c[1] / 4; fb += c[2] / 4; if (art === 'see') see++; }
    const f = [fr, fg, fb];
    // Schatten: Das Licht kommt von Nordwesten, Hänge nach Südosten sind dunkler (so sieht man die Berge)
    const hell = clamp(1 + ((bodenHoehe(x + BILD_ZELLE, z + BILD_ZELLE) - h) / BILD_ZELLE) * 1.6, 0.6, 1.25) * (see > 2 ? 1 : clamp(1.04 - Math.max(0, h + NN - 600) / 9000, 0.86, 1.04));
    const k = (j * nx + i) * 4; d[k] = clamp(f[0] * hell, 0, 255); d[k + 1] = clamp(f[1] * hell, 0, 255); d[k + 2] = clamp(f[2] * hell, 0, 255); d[k + 3] = 255;
  }
  g.putImageData(bild, 0, 0);
  return (grund = c);
}

export class Karte {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.mx = 0; this.mz = 0; this.mpp = 120; this.min = 12; this.W = 1; this.H = 1; }      // min = so nah (Meter je Bildpunkt) darf man heran
  // Welt → Bild und zurück (Bildpunkte der Malfläche, so wie CSS sie zählt)
  bild(x, z) { return [this.W / 2 - (x - this.mx) / this.mpp, this.H / 2 - (z - this.mz) / this.mpp]; }
  welt(px, py) { return [this.mx - (px - this.W / 2) * this.mpp, this.mz - (py - this.H / 2) * this.mpp]; }
  // So einstellen, dass alle Punkte zu sehen sind
  passe(punkte, rand = 9000) {
    this.masse();
    const xs = punkte.map(p => p.x), zs = punkte.map(p => p.z), x0 = Math.min(...xs) - rand, x1 = Math.max(...xs) + rand, z0 = Math.min(...zs) - rand, z1 = Math.max(...zs) + rand;
    this.mx = (x0 + x1) / 2; this.mz = (z0 + z1) / 2; this.mpp = clamp(Math.max((x1 - x0) / this.W, (z1 - z0) / this.H), this.min, 400);
  }
  schiebe(dx, dy) { this.mx = clamp(this.mx + dx * this.mpp, GRENZE.x0, GRENZE.x1); this.mz = clamp(this.mz + dy * this.mpp, GRENZE.z0, GRENZE.z1); }
  // näher heran oder weiter weg, die Stelle unter dem Finger bleibt stehen
  zoome(mal, px = this.W / 2, py = this.H / 2) { const [x, z] = this.welt(px, py); this.mpp = clamp(this.mpp * mal, this.min, 400); const [x2, z2] = this.welt(px, py); this.mx += x - x2; this.mz += z - z2; }
  masse() {
    const r = this.c.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = Math.max(1, r.width); this.H = Math.max(1, r.height);
    if (this.c.width !== Math.round(this.W * dpr) || this.c.height !== Math.round(this.H * dpr)) { this.c.width = Math.round(this.W * dpr); this.c.height = Math.round(this.H * dpr); }
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  // Alles malen. was = { plan: Punkte des Plans, nr: nächster Punkt, f: Flugzeug, spur: [[x, z] …], feuer: gewähltes Funkfeuer, anflug: [[x, z] …] = geplanter Weg in die Platzrunde, abflug: genauso der Weg vom Start auf die Route }
  male(was = {}) {
    this.masse();
    const g = this.g, W = this.W, H = this.H, B = grundBild(), nah = this.mpp < 90, sehrNah = this.mpp < 40;
    g.fillStyle = '#25313c'; g.fillRect(0, 0, W, H);
    const [l, o] = this.bild(GRENZE.x1, GRENZE.z1), [r, u] = this.bild(GRENZE.x0, GRENZE.z0);
    g.imageSmoothingEnabled = true; g.drawImage(B, l, o, r - l, u - o);
    const zug = (L, farbe, breit) => { g.strokeStyle = farbe; g.lineWidth = breit; g.lineJoin = 'round'; g.beginPath(); L.p.forEach(([x, z], i) => { const [a, b] = this.bild(x, z); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.stroke(); };
    for (const F of FLUESSE) zug(F, '#4f86c2', clamp(F.breit / this.mpp, 1.6, 6));
    for (const S of STRASSEN) { zug(S, '#8a5a2a', 3.2); zug(S, '#f2c14a', 1.6); }
    // Seen noch einmal als glatte Ovale mit Rand
    for (const S of SEEN) { const [a, b] = this.bild(S.x, S.z); g.save(); g.translate(a, b); g.rotate(-S.dreh); g.fillStyle = '#5a92cc'; g.strokeStyle = '#3d6ea6'; g.lineWidth = 1; g.beginPath(); g.ellipse(0, 0, S.b / this.mpp, S.a / this.mpp, 0, 0, 7); g.fill(); g.stroke(); g.restore(); }
    const text = (t, x, y, farbe = '#1b232b', groesse = 12, fett = false, rand = 'rgba(255,255,255,0.8)') => { g.font = `${fett ? '600 ' : ''}${groesse}px sans-serif`; g.lineWidth = 3; g.strokeStyle = rand; g.strokeText(t, x, y); g.fillStyle = farbe; g.fillText(t, x, y); };
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const S of SEEN) if (nah || S.a > 4000) { const [a, b] = this.bild(S.x, S.z); text(S.name, a, b, '#17406e', 11); }
    // Orte: ein Punkt und der Name (kleine Orte erst, wenn man nah genug ist)
    for (const O of ORTE) {
      if (!nah && O.gross < 2) continue;
      const [a, b] = this.bild(O.x, O.z); g.fillStyle = '#7a5a48'; g.beginPath(); g.arc(a, b, 2 + O.gross, 0, 7); g.fill();
      text(O.name, a, b - 10 - O.gross, '#3a2a20', 10 + O.gross * 1.5, O.gross > 1);
    }
    for (const G of GIPFEL) { if (!nah && G.meer < 2500) continue; const [a, b] = this.bild(G.x, G.z); g.fillStyle = '#5b4a3a'; g.beginPath(); g.moveTo(a, b - 5);
      g.lineTo(a - 5, b + 4); g.lineTo(a + 5, b + 4); g.closePath(); g.fill(); text(`${G.name} ${Math.round(G.meer / FT / 100) * 100} ft`, a, b + 13, '#4a3a2c', 10); }
    // Funkfeuer: Sechseck mit Kennung
    for (const F of FEUER) {
      const [a, b] = this.bild(F.x, F.z), an = was.feuer && was.feuer.id === F.id;
      g.strokeStyle = an ? '#d0189a' : '#2a56b8'; g.lineWidth = an ? 3 : 2; g.beginPath(); for (let i = 0; i < 6; i++) { const w = i * Math.PI / 3;
        g[i ? 'lineTo' : 'moveTo'](a + 7 * Math.cos(w), b + 7 * Math.sin(w)); } g.closePath(); g.stroke(); g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(a, b, 1.6, 0, 7); g.fill();
      g.textAlign = 'left'; text(nah ? `${F.id} ${F.kurz}` : F.id, a + 11, b, an ? '#a01078' : '#1f418f', 10, true); g.textAlign = 'center';
    }
    // Flugplätze: Kreis mit der Bahn als Strich, darunter Name und Höhe
    for (const P of PLAETZE) {
      const [a, b] = this.bild(P.mx, P.mz), lang = sehrNah ? P.lang / 2 / this.mpp : 7;
      g.strokeStyle = '#b01fa0'; g.lineWidth = 2; g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.arc(a, b, 9, 0, 7); g.fill(); g.stroke();
      g.strokeStyle = P.belag === 'gras' ? '#2f7a2f' : '#20242a'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(a + Math.sin(P.kurs) * lang, b - Math.cos(P.kurs) * lang); g.lineTo(a - Math.sin(P.kurs) * lang, b + Math.cos(P.kurs) * lang); g.stroke();
      text(P.name, a, b - 17, '#7a1070', 12, true); if (nah) text(`${Math.round(P.meer / FT / 10) * 10} ft · ${P.bahnen.join('/')} · ${P.lang} m ${P.belag === 'gras' ? 'Gras' : 'Asphalt'}`, a, b + 18, '#7a1070', 10);
    }
    // Der Plan: Linie von Punkt zu Punkt, Nummern an den Punkten, an jedem Bein Kurs und Strecke
    const pl = was.plan || [];
    if (pl.length) {
      g.strokeStyle = '#e0208a'; g.lineWidth = 3; g.setLineDash([]); g.beginPath(); pl.forEach((p, i) => { const [a, b] = this.bild(p.x, p.z); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.stroke();
      for (let i = 1; i < pl.length; i++) {
        const A = pl[i - 1], Z = pl[i], [a, b] = this.bild((A.x + Z.x) / 2, (A.z + Z.z) / 2), weit = Math.hypot(Z.x - A.x, Z.z - A.z);
        if (weit / this.mpp > 70) text(`${grad3(Math.atan2(-(Z.x - A.x), Z.z - A.z))}° · ${(weit / NM).toFixed(0)} NM`, a, b - 9, '#a01060', 11, true);
      }
      pl.forEach((p, i) => { const [a, b] = this.bild(p.x, p.z), dran = was.nr === i; g.fillStyle = dran ? '#ffd23c' : '#e0208a'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(a, b, dran ? 9 : 7, 0, 7); g.fill(); g.stroke();
        g.fillStyle = dran ? '#1b232b' : '#fff'; g.font = '700 10px sans-serif'; g.fillText(i === 0 ? 'S' : i === pl.length - 1 && pl.length > 1 && p.art === 'platz' ? 'Z' : String(i), a, b + 0.5); });
    }
    // Der geplante Anflug am Ziel (Einflug, Gegenanflug, Queranflug, Endanflug) als blaue Linie mit Pfeilen
    // … und genauso der geplante Abflug am Start (Steigflug geradeaus, abdrehen, auf die Route) als grüne Linie
    for (const [weg, farbe] of [[was.anflug, '#1f6fe0'], [was.abflug, '#168a40']]) if (weg && weg.length > 1) {
      const P = weg.map(([x, z]) => this.bild(x, z));
      g.strokeStyle = farbe; g.lineWidth = 2.6; g.setLineDash([7, 4]); g.beginPath(); P.forEach(([a, b], i) => { if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.stroke(); g.setLineDash([]);
      for (let i = 1; i < P.length; i++) { const [a0, b0] = P[i - 1], [a1, b1] = P[i], lang = Math.hypot(a1 - a0, b1 - b0); if (lang < 26) continue;
        const w = Math.atan2(b1 - b0, a1 - a0), mx = (a0 + a1) / 2, my = (b0 + b1) / 2; g.fillStyle = farbe; g.beginPath(); g.moveTo(mx + 7 * Math.cos(w), my + 7 * Math.sin(w));
        g.lineTo(mx - 5 * Math.cos(w - 0.6), my - 5 * Math.sin(w - 0.6)); g.lineTo(mx - 5 * Math.cos(w + 0.6), my - 5 * Math.sin(w + 0.6)); g.closePath(); g.fill(); }
    }
    if (was.anflugPlan) this.maleAnflugPlan(was.anflugPlan);
    // Die geflogene Spur und das Flugzeug
    if (was.spur && was.spur.length > 1) { g.strokeStyle = '#ffb020'; g.lineWidth = 2.2; g.beginPath(); was.spur.forEach(([x, z], i) => { const [a, b] = this.bild(x, z); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.stroke(); }
    // Die anderen Flugzeuge: kleine weiße Pfeile, bei den nahen steht die Höhe in hundert Fuß daneben
    if (was.verkehr) for (const v of was.verkehr) {
      const [a, b] = this.bild(v.x, v.z); if (a < -10 || b < -10 || a > W + 10 || b > H + 10) continue;
      g.save(); g.translate(a, b); g.rotate(v.kurs); g.fillStyle = v.boden ? '#c9d2da' : '#ffffff'; g.strokeStyle = '#1b232b'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(0, -7); g.lineTo(6, 5); g.lineTo(0, 2); g.lineTo(-6, 5); g.closePath(); g.fill(); g.stroke(); g.restore();
      if (!v.boden && this.mpp < 120) { g.fillStyle = '#1b232b'; g.font = '10px sans-serif'; g.fillText(String(Math.round((v.y + NN) / 30.48)).padStart(3, '0'), a + 14, b + 3); }
    }
    if (was.f) {
      const f = was.f, [a, b] = this.bild(f.p[0], f.p[2]);
      g.save(); g.translate(a, b); g.rotate(f.kurs); g.fillStyle = '#ffdc3c'; g.strokeStyle = '#1b232b'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(0, -13); g.lineTo(3, -3); g.lineTo(13, 2); g.lineTo(13, 5); g.lineTo(3, 3); g.lineTo(2, 10); g.lineTo(6, 13); g.lineTo(-6, 13); g.lineTo(-2, 10); g.lineTo(-3, 3); g.lineTo(-13, 5); g.lineTo(-13, 2); g.lineTo(-3, -3); g.closePath(); g.fill(); g.stroke(); g.restore();
    }
    // Maßstab unten links und der Nordpfeil
    const nm = [1, 2, 5, 10, 20, 50].find(n => n * NM / this.mpp > 60) || 50, breit = nm * NM / this.mpp;
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(10, H - 30, breit + 16, 22); g.strokeStyle = '#1b232b'; g.lineWidth = 2; g.beginPath(); g.moveTo(18, H - 16); g.lineTo(18, H - 12); g.lineTo(18 + breit, H - 12); g.lineTo(18 + breit, H - 16); g.stroke();
    g.fillStyle = '#1b232b'; g.font = '11px sans-serif'; g.fillText(`${nm} NM`, 18 + breit / 2, H - 21);
    g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.arc(W - 24, 26, 16, 0, 7); g.fill(); g.fillStyle = '#c0202a'; g.beginPath(); g.moveTo(W - 24, 12);
    g.lineTo(W - 29, 28); g.lineTo(W - 19, 28); g.closePath(); g.fill(); g.fillStyle = '#1b232b'; g.font = '700 10px sans-serif'; g.fillText('N', W - 24, 35);
  }
  // Der Anflugplan im Detail (im Flug, sobald der Anflug beginnt): Bahn in echter Größe mit Nummer, der Weg in die Platzrunde mit
  // runden Kurven (so eng, wie man sie mit 25° Schräglage fliegt), an jeder Ecke Name, Höhe, Tempo, Klappen und Kurs danach.
  // A = { teile (aus anflug.js), ziel (Flugplatz), bahn (Nummer), ende, jetzt (Art des Stücks, in dem man ist) }
  // Derselbe Maler zeichnet auch den Abflugplan (abflug() in anflug.js): dann ist `abflug` gesetzt und `info` ersetzt den Kasten oben links.
  maleAnflugPlan(A) {
    const g = this.g, Z = A.ziel, T = A.teile, px = m => m / this.mpp;
    // Die Bahn: ein graues Band in echter Breite (mindestens 4 Bildpunkte), die Landerichtung mit Nummer am Anfang
    const [s0, t0] = this.bild(...A.bahnAnfang), [s1, t1] = this.bild(...A.bahnEnde);
    g.lineCap = 'butt'; g.strokeStyle = Z.belag === 'gras' ? '#3f8a3a' : '#3a3f46'; g.lineWidth = Math.max(5, px(Z.breit) * 1.6); g.beginPath(); g.moveTo(s0, t0); g.lineTo(s1, t1); g.stroke();
    g.strokeStyle = '#fff'; g.lineWidth = 1; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(s0, t0); g.lineTo(s1, t1); g.stroke(); g.setLineDash([]);
    const w = Math.atan2(t1 - t0, s1 - s0);
    const zeichen = (t, x, y, farbe, groesse, fett, hinter = 'rgba(255,255,255,0.88)') => { g.font = `${fett ? '700 ' : ''}${groesse}px sans-serif`; const b = g.measureText(t).width;
      g.fillStyle = hinter; g.fillRect(x - b / 2 - 3, y - groesse / 2 - 2, b + 6, groesse + 4); g.fillStyle = farbe; g.fillText(t, x, y); };
    g.textAlign = 'center'; g.textBaseline = 'middle';
    zeichen(A.bahn, s0 - 16 * Math.cos(w), t0 - 16 * Math.sin(w), '#1b232b', 12, true);
    // Der Weg mit runden Ecken (arcTo legt in jede Ecke einen Bogen mit dem Halbmesser der Kurve)
    const P = [T[0].a, ...T.map(t => t.b)].map(([x, z]) => this.bild(x, z));
    const bogen = i => { const r = px(kurvenRadius(T[i].ias)), l1 = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), l2 = Math.hypot(P[i + 2][0] - P[i + 1][0], P[i + 2][1] - P[i + 1][1]);
      const d0 = Math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]), d1 = Math.atan2(P[i + 2][1] - P[i + 1][1], P[i + 2][0] - P[i + 1][0]);
      let th = Math.abs(d1 - d0); if (th > Math.PI) th = 2 * Math.PI - th; const tan = Math.tan(th / 2) || 1e-6;
      return Math.min(r, 0.48 * Math.min(l1, l2) / tan); };
    const weg = (von, bis, farbe, breit, strich) => {
      g.strokeStyle = farbe; g.lineWidth = breit; g.setLineDash(strich || []); g.lineJoin = 'round'; g.beginPath(); g.moveTo(...P[von]);
      for (let i = von; i < bis; i++) { if (i + 2 < P.length && i + 1 < bis) g.arcTo(P[i + 1][0], P[i + 1][1], P[i + 2][0], P[i + 2][1], bogen(i)); else g.lineTo(...P[i + 1]); }
      g.stroke(); g.setLineDash([]); };
    weg(0, T.length, '#ffffff', 6); weg(0, T.length, '#1f6fe0', 3);
    // Das Stück, in dem man gerade ist, gelb
    const nr = T.findIndex(t => t.art === A.jetzt); if (nr >= 0) { weg(nr, nr + 1, '#ffd23c', 5); }
    // Pfeile in Flugrichtung
    for (let i = 0; i < T.length; i++) { const [x0, y0] = P[i], [x1, y1] = P[i + 1]; if (Math.hypot(x1 - x0, y1 - y0) < 40) continue;
      const v = Math.atan2(y1 - y0, x1 - x0), mx = (x0 + x1) / 2, my = (y0 + y1) / 2; g.fillStyle = i === nr ? '#9a7400' : '#1f6fe0'; g.beginPath(); g.moveTo(mx + 8 * Math.cos(v), my + 8 * Math.sin(v));
      g.lineTo(mx - 6 * Math.cos(v - 0.6), my - 6 * Math.sin(v - 0.6)); g.lineTo(mx - 6 * Math.cos(v + 0.6), my - 6 * Math.sin(v + 0.6)); g.closePath(); g.fill(); }
    // An jeder Ecke: Punkt und ein Kästchen nach außen (weg von der Bahnmitte) mit Name, Höhe, Tempo, Klappen und Kurs danach
    const [cx, cy] = this.bild(Z.mx, Z.mz), rund = v => Math.round(v / 10) * 10, kaesten = [];
    T.forEach((t, i) => {
      const [x, y] = P[i], dran = i === nr; if (i === 0 && !dran) return;
      let ax = x - cx, ay = y - cy; const l = Math.hypot(ax, ay) || 1; ax /= l; ay /= l;
      const zeilen = [[t.ecke || t.name, true], [`${rund(t.h0)} ft · ${t.ias} kn`, false], [`Klappen ${t.klappen}° · Kurs ${grad3(t.steuer)}°`, false]];
      g.font = '700 11px sans-serif'; const bw = Math.max(...zeilen.map(([z, f]) => { g.font = `${f ? '700 ' : ''}11px sans-serif`; return g.measureText(z).width; })) + 10, bh = zeilen.length * 13 + 6;
      // Liegt das Kästchen auf einem anderen, rückt es weiter nach außen (und notfalls zur Seite), bis es frei ist
      let bx, by;
      for (let v = 0; v < 12; v++) {
        const weit = 12 + (v % 6) * 16, seit = v < 6 ? 0 : (bh + 4) * (v % 2 ? 1 : -1);
        bx = clamp(x + ax * (bw / 2 + weit) - ay * seit, bw / 2 + 4, this.W - bw / 2 - 4); by = clamp(y + ay * (bh / 2 + weit) + ax * seit, bh / 2 + 4, this.H - bh / 2 - 34);
        if (!kaesten.some(k => Math.abs(k.x - bx) < (k.w + bw) / 2 + 3 && Math.abs(k.y - by) < (k.h + bh) / 2 + 3)) break;
      }
      kaesten.push({ x: bx, y: by, w: bw, h: bh });
      g.strokeStyle = dran ? '#9a7400' : '#1f6fe0'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(bx, by); g.stroke();
      g.fillStyle = dran ? 'rgba(255,236,150,0.95)' : 'rgba(255,255,255,0.92)'; g.fillRect(bx - bw / 2, by - bh / 2, bw, bh); g.strokeRect(bx - bw / 2, by - bh / 2, bw, bh);
      zeilen.forEach(([z, f], k) => { g.font = `${f ? '700 ' : ''}11px sans-serif`; g.fillStyle = f ? '#0a3f94' : '#1b232b'; g.fillText(z, bx, by - bh / 2 + 9.5 + k * 13); });
      g.fillStyle = dran ? '#ffd23c' : '#fff'; g.strokeStyle = '#1f6fe0'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fill(); g.stroke();
    });
    // Aufsetzpunkt
    // (beim Abflugplan ist das Ende kein Aufsetzpunkt, sondern die Stelle, an der man auf den Kurs zum ersten Punkt geht: grüner Punkt)
    const [ax, ay] = P[P.length - 1]; g.fillStyle = A.abflug ? '#1f9a3a' : '#e0208a'; g.beginPath(); g.arc(ax, ay, A.abflug ? 5 : 4, 0, 7); g.fill();
    // Kasten oben links: Kurven und Höhen der Platzrunde
    const r = Math.round(kurvenRadius(85) / 10) * 10, info = A.info || [`Anflug ${Z.name}, Piste ${A.bahn}, Platzrunde links`, `Platzrunde ${rund(A.hRunde)} ft · Platz ${rund(Z.meer / FT)} ft`,
      `Kurven: ${SCHRAEG}° Schräglage, etwa ${r} m Halbmesser`];
    g.font = '11px sans-serif'; const iw = Math.max(...info.map(z => g.measureText(z).width)) + 12; g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(8, 8, iw, info.length * 14 + 6);
    g.textAlign = 'left'; info.forEach((z, k) => { g.font = `${k ? '' : '700 '}11px sans-serif`; g.fillStyle = '#1b232b'; g.fillText(z, 14, 16 + k * 14); }); g.textAlign = 'center';
  }
}
