// Flugsimulator – das ILS (Instrumenten-Landesystem). Ohne three.js, damit das Prüfwerkzeug tools/ils.mjs damit fliegen kann.
// Stufe 5 aus dem Konzept: „Ein ILS-Anflug in Wolken bis zum Minimum gelingt von Hand.“
//
// So funktioniert ein ILS: Am Ende der Bahn steht ein Sender für den LANDEKURS (Localizer). Er sagt, ob man links oder rechts
// von der verlängerten Mittellinie fliegt. Neben dem Aufsetzpunkt steht ein Sender für den GLEITWEG (Glideslope). Er sagt,
// ob man über oder unter dem 3°-Weg zum Aufsetzpunkt ist. Beides sind Winkel – deshalb wird die Nadel nahe an der Bahn
// immer empfindlicher: Ein Punkt Abweichung sind 10 km vor der Bahn viel mehr Meter als 1 km davor.
// Auf dem Instrument steht eine senkrechte Nadel (Landekurs) und eine waagrechte (Gleitweg). Fliege zur Nadel hin.
//
// Welche Plätze ein ILS haben: alle großen Verkehrsflughäfen (beide Richtungen) und Lerchenfeld auf Bahn 36.
// Frequenzen und Kennungen sind ausgedacht. Die Zahlen sind vereinfacht und geschätzt.
import { PLAETZE, bahnLage, bahnKurs } from './region.js';
import { FT, GRAD } from './flugzeuge.js';

export const NM = 1852;
export const GLEITWEG = 3 * GRAD;
export const LOC_PUNKT = 1.25 * GRAD;      // ein Punkt auf der Landekurs-Nadel (voller Ausschlag = 2 Punkte = 2,5°)
export const GS_PUNKT = 0.35 * GRAD;       // ein Punkt auf der Gleitweg-Nadel (voller Ausschlag = 2 Punkte = 0,7°)
export const LOC_WEIT = 18 * NM, LOC_BREIT = 35 * GRAD;     // so weit und so breit kommt der Landekurs an
export const GS_WEIT = 10 * NM, GS_BREIT = 8 * GRAD;
export const MINIMUM = 200 * FT;           // Entscheidungshöhe über der Bahn: Bahn in Sicht = landen, sonst durchstarten
export const STABIL = 1;                   // mehr als so viele Punkte Abweichung unter 1000 ft = der Anflug ist nicht stabil

// Alle ILS der Gegend
export const ILS_LISTE = [];
{
  let n = 0;
  for (const P of PLAETZE) {
    // Innsbruck: von Westen geht kein gerader 3°-Anflug, die Berge stehen im Weg – dort nur Bahn 26
    const enden = P.id === 'lerchenfeld' ? [0] : P.id === 'innsbruck' ? [1] : P.gross ? [0, 1] : [];
    for (const ende of enden) {
      const freq = (108.1 + 0.2 * ((n * 7) % 20) + (n >= 20 ? 2 : 0)).toFixed(2);      // 108,10 … 111,90 (ILS haben immer ungerade Zehntel)
      ILS_LISTE.push({ id: P.id + '_' + P.bahnen[ende], P, ende, bahn: P.bahnen[ende], kurs: bahnKurs(P, ende), freq, kennung: 'I' + P.name.slice(0, 2).toUpperCase().replace('Ü', 'U') + P.bahnen[ende],
        name: `${P.name} ${P.bahnen[ende]}` });
      n++;
    }
  }
}
export const ilsVon = (platzId, ende) => ILS_LISTE.find(I => I.P.id === platzId && I.ende === ende) || null;

// Was das ILS-Instrument gerade zeigt. p = Ort des Flugzeugs [x, y, z] (Spiel-Meter).
// loc, gs = Abweichung in Punkten (+ = du bist rechts vom Landekurs / über dem Gleitweg; die Nadel zeigt dann zur anderen Seite),
// locDa, gsDa = kommt das Signal an (sonst rote Fahne), weit = Meter bis zur Schwelle, hoch = Meter über der Bahn.
export function ilsMessen(I, p) {
  const P = I.P, { laengs, quer } = bahnLage(P, I.ende, p[0], p[2]);
  const zumLoc = P.lang + 300 - laengs;                     // Meter bis zum Landekurs-Sender hinter dem Bahnende
  const zumGs = P.zielpunkt - laengs;                       // Meter bis zum Gleitweg-Sender neben dem Aufsetzpunkt
  const hoch = p[1] - P.hoehe;
  const locWinkel = Math.atan2(quer, Math.max(1, zumLoc)), gsWinkel = Math.atan2(hoch, Math.max(1, zumGs));
  const locDa = zumLoc > 0 && zumLoc < LOC_WEIT && Math.abs(locWinkel) < LOC_BREIT;
  const gsDa = locDa && zumGs > 60 && zumGs < GS_WEIT && Math.abs(Math.atan2(quer, zumGs)) < GS_BREIT && hoch > -5;
  return {
    I, locDa, gsDa, laengs, quer, hoch,
    loc: locWinkel / LOC_PUNKT, gs: (gsWinkel - GLEITWEG) / GS_PUNKT,
    weit: Math.hypot(Math.min(0, laengs), quer),           // bis zur Schwelle (auf der Bahn 0)
    sollHoch: Math.max(0, zumGs) * Math.tan(GLEITWEG)     // so hoch über der Bahn wäre man auf dem Gleitweg
  };
}

// Das ILS im Flugzeug: welche Frequenz eingestellt ist, was es misst und wie der Anflug bewertet wird.
export class Ils {
  constructor() { this.neu(); }
  neu() { this.I = null; this.m = null; this.meldungen = []; this.ruf = null; this.anflugNeu(); }
  anflugNeu() { this.a = { aktiv: false, maxLoc: 0, maxGs: 0, wackel: 0, ap: false, minimum: false, sicht: null, fertig: false }; }
  // Frequenz einstellen: das nächste ILS in der Nähe (wer mehrmals drückt, geht die Liste weiter durch, am Ende „aus“)
  naechste(p) {
    const liste = ILS_LISTE.map(I => ({ I, d: Math.hypot(p[0] - I.P.mx, p[2] - I.P.mz) })).filter(x => x.d < 80000).sort((a, b) => a.d - b.d).map(x => x.I);
    if (!liste.length) { this.waehle(null); this.meldungen.push({ text: 'Kein ILS in der Nähe (näher als 80 km).', art: 'info' }); return; }
    const i = this.I ? liste.indexOf(this.I) : -1;
    this.waehle(i + 1 < liste.length ? liste[i + 1] : null);
  }
  waehle(I) {
    this.I = I; this.m = null; this.anflugNeu();
    this.meldungen.push({ text: I ? `ILS eingestellt: ${I.name}, Frequenz ${I.freq.replace('.', ',')}, Kennung ${I.kennung}, Landekurs ${String(Math.round(I.kurs / GRAD) % 360 || 360).padStart(3, '0')}°.` : 'ILS aus.', art: 'info' });
  }
  // Einmal je Bild. sicht(weit) sagt, ob man die Bahn aus dieser Entfernung sehen kann (js/wetter.js, bahnInSicht). ap = fliegt der Autopilot den Anflug?
  schritt(f, sicht, ap) {
    if (!this.I) { this.m = null; return null; }
    const m = this.m = ilsMessen(this.I, f.p), a = this.a;
    // Der Anflug zählt, sobald man unter 1000 ft über der Bahn auf dem Landekurs ist
    if (!a.fertig && !a.minimum && m.locDa && m.gsDa && m.hoch < 1000 * FT && m.hoch > MINIMUM && !f.amBoden) {      // gemessen bis zum Minimum
      a.aktiv = true; a.maxLoc = Math.max(a.maxLoc, Math.abs(m.loc)); a.maxGs = Math.max(a.maxGs, Math.abs(m.gs)); a.ap = a.ap || ap;
      if (Math.abs(m.loc) > STABIL || Math.abs(m.gs) > STABIL) a.wackel += 1 / 60;
    }
    if (a.aktiv && !a.minimum && m.hoch <= MINIMUM && !f.amBoden) {
      a.minimum = true; a.sicht = sicht(m.weit); this.ruf = 'Minimum';
      this.meldungen.push(a.sicht ? { text: 'Minimum – Bahn in Sicht: landen!', art: 'gut' } : { text: 'Minimum – keine Bahn in Sicht: DURCHSTARTEN! Vollgas, Nase hoch, Klappen schrittweise einfahren.', art: 'warn' });
    }
    // Durchgestartet (nach dem Minimum wieder hoch) oder gelandet: Bewertung
    if (a.minimum && !a.fertig && !f.amBoden && m.hoch > MINIMUM + 150 * FT) { a.fertig = true; return this.ergebnis(f, 'durchgestartet'); }
    if (a.aktiv && !a.fertig && f.amBoden) { a.fertig = true; return this.ergebnis(f, 'gelandet'); }
    // aus dem Anflug weggeflogen: neu anfangen
    if (a.aktiv && !a.minimum && (!m.locDa || m.hoch > 1500 * FT)) this.anflugNeu();
    return null;
  }
  // Bewertung: Von Hand stabil bis zum Minimum gibt die meisten Sterne (wie im Konzept)
  ergebnis(f, wie) {
    const a = this.a, stabil = a.maxLoc <= STABIL && a.maxGs <= STABIL, kurz = (x) => x.toFixed(1).replace('.', ',');
    const zeilen = [`Größte Abweichung von 1000 ft bis zum Minimum: Landekurs ${kurz(a.maxLoc)} Punkte, Gleitweg ${kurz(a.maxGs)} Punkte`];
    let sterne;
    if (f.bruch) { sterne = 0; zeilen.push('Bruch.'); }
    else if (wie === 'gelandet' && a.sicht === false) { sterne = 0; zeilen.push('Gelandet, obwohl beim Minimum keine Bahn zu sehen war – das ist verboten. Ohne Sicht wird durchgestartet.'); }
    else {
      sterne = stabil ? 3 : a.maxLoc <= 2 && a.maxGs <= 2 ? 2 : 1;
      if (a.ap) { sterne = Math.min(sterne, 2); zeilen.push('Der Autopilot hat mitgeflogen – von Hand gibt es die meisten Sterne.'); }
      zeilen.push(stabil ? 'Stabiler Anflug: nie mehr als einen Punkt daneben.' : `Nicht stabil: ${Math.round(a.wackel)} s mehr als einen Punkt daneben.`);
      if (wie === 'durchgestartet') zeilen.push(a.sicht === false ? 'Richtig durchgestartet – ohne Sicht auf die Bahn.' : 'Durchgestartet, obwohl die Bahn zu sehen war. Auch das ist erlaubt.');
    }
    return { wie, sterne, text: `ILS-Anflug ${this.I.name}: ${'★'.repeat(sterne) + '☆'.repeat(3 - sterne)} · ` + zeilen.join(' · ') };
  }
}

// ---------------------------------------------------------------- das Instrument (Malfläche, ohne three.js)
// Gemalt als eigener kleiner Kasten. x, y = obere linke Ecke, b = Breite. m = ilsMessen(…) oder null.
export function maleIls(g, x, y, b, I, m) {
  const s = b / 170, r = 52 * s, cx = x + b / 2, cy = y + 30 * s + r;
  g.save(); g.textBaseline = 'middle'; g.textAlign = 'center';
  g.fillStyle = 'rgba(10,14,18,0.62)'; g.beginPath(); g.roundRect(x, y, b, 154 * s, 8 * s); g.fill();
  g.fillStyle = '#fff'; g.font = `bold ${12 * s}px sans-serif`;
  g.fillText(I ? `ILS ${I.freq.replace('.', ',')} · ${I.kennung}` : 'ILS aus (F4)', cx, y + 12 * s);
  // Anzeige: Kreis mit Punkten, Kreuz in der Mitte = Flugzeug
  g.fillStyle = '#16191d'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#8f98a3'; g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
  const p = r * 0.4;                                       // so viele Bildpunkte sind ein Punkt Abweichung
  g.fillStyle = '#dfe6ec';
  for (const k of [-2, -1, 1, 2]) { g.beginPath(); g.arc(cx + k * p, cy, 2.4 * s, 0, 7); g.fill(); g.beginPath(); g.arc(cx, cy + k * p, 2.4 * s, 0, 7); g.fill(); }
  g.strokeStyle = '#f2c94c'; g.lineWidth = 2.5 * s; g.beginPath(); g.moveTo(cx - 14 * s, cy); g.lineTo(cx + 14 * s, cy); g.moveTo(cx, cy - 6 * s); g.lineTo(cx, cy); g.stroke();
  const fahne = (text, fx, fy) => { g.fillStyle = '#d33'; g.fillRect(fx - 15 * s, fy - 7 * s, 30 * s, 14 * s); g.fillStyle = '#fff'; g.font = `bold ${10 * s}px sans-serif`; g.fillText(text, fx, fy); };
  const nadel = v => Math.max(-2.5, Math.min(2.5, v)) * p;
  if (I && m && m.locDa) {                                // Landekurs: senkrechte Nadel. Bist du rechts, liegt die Nadel links.
    const nx = cx - nadel(m.loc); g.strokeStyle = Math.abs(m.loc) > STABIL ? '#ff8a3d' : '#4be07a'; g.lineWidth = 3 * s;
    g.beginPath(); g.moveTo(nx, cy - r * 0.85); g.lineTo(nx, cy + r * 0.85); g.stroke();
  } else fahne('LOC', cx - r * 0.55, cy - r * 0.55);
  if (I && m && m.gsDa) {                                 // Gleitweg: waagrechte Nadel. Bist du zu hoch, liegt die Nadel unten.
    const ny = cy + nadel(m.gs); g.strokeStyle = Math.abs(m.gs) > STABIL ? '#ff8a3d' : '#4be07a'; g.lineWidth = 3 * s;
    g.beginPath(); g.moveTo(cx - r * 0.85, ny); g.lineTo(cx + r * 0.85, ny); g.stroke();
  } else fahne('GS', cx + r * 0.55, cy + r * 0.55);
  // darunter: Entfernung und Höhe über der Bahn
  g.font = `${11 * s}px sans-serif`; g.fillStyle = '#cfd8e0';
  if (I && m) {
    const dme = (m.weit / NM).toFixed(1).replace('.', ',') + ' NM', ft = Math.round(m.hoch / FT);
    g.fillText(`${dme} · ${ft < 0 ? '—' : ft + ' ft über Bahn'}`, cx, y + 142 * s);
    if (m.hoch < 400 * FT && m.hoch > 0 && m.locDa) { g.fillStyle = m.hoch <= MINIMUM ? '#ff6b5a' : '#f2c94c'; g.font = `bold ${11 * s}px sans-serif`; g.textAlign = 'left'; g.fillText('MIN 200', x + 6 * s, y + 36 * s); g.textAlign = 'center'; }
  } else g.fillText('F4 = Frequenz einstellen', cx, y + 142 * s);
  g.restore();
}
