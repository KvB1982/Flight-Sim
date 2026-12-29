// Flugsimulator – „Am Boden“: die Karte eines Flugplatzes zum Rollen (ohne three.js, seit 29.12.2026).
// Kristian: „die Detailkarte des Flughafens am Boden (Abflug und Ankunft) mit den Taxiways, Soll-Route und Parkposition“.
//
// rollRoute() sucht den Weg: beim Abflug von der Parkposition über den Rollweg zur Bahn, bei der Ankunft von der Bahn über den
// nächsten Abzweig zur Parkposition. maleBoden() malt alles auf die Karte im Flug (Karte aus karte.js).
// Orte sind in Platz-Maßen: [x, z] = Meter links der Mittellinie, Meter hinter dem Bahnanfang (platzWelt rechnet sie in die Welt um).
import { platzWelt, platzLokal } from './region.js';
import { flaechen, grundriss, anlage } from './flugplaetze.js';

const ABROLLEN = 340;          // so viele Meter hinter dem Aufsetzpunkt kann ein kleines Flugzeug gut abbiegen
const BREMSEN = 1.3;           // so stark bremst man gemütlich (Meter pro Sekunde in jeder Sekunde)
const NAH = 6;                 // so nah an einer Ecke gilt sie als erreicht

// Namen der Rollwege: A läuft neben der Bahn her, A1, A2 … sind die Abzweige zur Bahn. (Ausgedacht, aber so ähnlich heißen sie wirklich.)
export const querName = i => 'A' + (i + 1);

// Der Rollweg für diesen Platz. ende = Bahn in Betrieb (0 oder 1), art = 'ab' oder 'an',
// hier = { x, z (Welt), v (m/s) } = wo das Flugzeug gerade ist, oder null für den Plan vor dem Flug.
// Zurück: { punkte: [[x, z] …], namen: Name des Wegs für jedes Stück, lang (m), quer: Nummer des Abzweigs, halt, park, fertig }
export function rollRoute(P, ende, art, hier = null) {
  const L = P.lang, V = P.vorfeld, roll = P.rollweg, park = [V.x, V.z], punkte = [], namen = [];
  const rein = (x, z, name) => { const l = punkte[punkte.length - 1]; if (l && Math.hypot(l[0] - x, l[1] - z) < NAH) return; if (l) namen.push(name); punkte.push([x, z]); };
  const da = hier ? platzLokal(P, hier.x, hier.z) : null, rand = P.breit / 2 + 6;
  const nahQuer = z => P.quer.reduce((b, q, i) => Math.abs(q - z) < Math.abs(P.quer[b] - z) ? i : b, 0);
  let quer, fertig = false;
  if (art === 'ab') {
    // Große Plätze: in der Mitte auf die Bahn (dort bleibt genug übrig). Kleine: ganz am Anfang, damit die ganze Bahn vor einem liegt.
    quer = P.gross ? 2 : ende ? P.quer.length - 1 : 0;
    const q = P.quer[quer]; let [x, z] = da || park;
    fertig = !!da && Math.abs(x) < rand;
    rein(x, z);
    if (!fertig) {
      if (x < roll - 14) { rein(x, V.z, 'Vorfeld'); rein(roll, V.z, 'Vorfeld'); }                  // noch auf dem Vorfeld
      else if (x > roll + 14 && Math.abs(z - q) > 20) { const n = nahQuer(z); rein(roll, P.quer[n], querName(n)); }      // auf dem falschen Abzweig: zurück
      if (x < roll + 14 || Math.abs(z - q) > 20) rein(roll, q, 'A');
      rein(0, q, querName(quer));
    }
  } else {
    // s = Meter hinter dem Anfang der Bahn, auf der man gelandet ist
    const s = z => ende ? L - z : z, ab = da ? s(da[1]) + 20 + (hier.v || 0) ** 2 / (2 * BREMSEN) : P.zielpunkt + ABROLLEN;
    const aufBahn = !da || Math.abs(da[0]) < rand;
    if (aufBahn) {
      const vorn = P.quer.map((z, i) => [s(z), i]).filter(([m]) => m >= ab).sort((a, b) => a[0] - b[0]);
      quer = vorn.length ? vorn[0][1] : ende ? 0 : P.quer.length - 1;
      rein(...(da ? [0, da[1]] : [0, ende ? L - P.zielpunkt : P.zielpunkt])); rein(0, P.quer[quer], 'Bahn'); rein(roll, P.quer[quer], querName(quer));
    } else {
      rein(...da); quer = nahQuer(da[1]);
      if (da[0] > roll + 14) rein(roll, P.quer[quer], querName(quer));
    }
    if (aufBahn || da[0] > roll - 14) { rein(roll, V.z, 'A'); }
    rein(park[0], park[1], 'Vorfeld');
    fertig = !!da && Math.hypot(da[0] - park[0], da[1] - park[1]) < 25;
  }
  const lang = punkte.reduce((m, p, i) => i ? m + Math.hypot(p[0] - punkte[i - 1][0], p[1] - punkte[i - 1][1]) : 0, 0);
  return { punkte, namen, lang, quer, halt: [-(P.breit / 2 + (P.gross ? 60 : 16)), P.quer[P.gross ? 2 : ende ? P.quer.length - 1 : 0]], park, fertig, art };
}
const meter = m => m >= 950 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : Math.max(10, Math.round(m / 10) * 10) + ' m';
// Was ist als Nächstes zu tun? Ein Satz für die Zeile unter der Karte.
export function rollText(P, ende, R, hier) {
  const bahn = P.bahnen[ende];
  if (R.art === 'ab' && R.fertig) return `Du bist auf der Bahn. Gestartet wird auf Piste ${bahn}.`;
  if (R.art === 'an' && R.fertig) return 'Du bist auf deiner Parkposition. Anhalten, Parkbremse, Motor aus.';
  const wege = []; for (const n of R.namen) if (n !== 'Bahn' && n !== 'Vorfeld' && wege[wege.length - 1] !== n) wege.push(n);
  const ziel = R.art === 'ab' ? `Piste ${bahn}` : 'Parkposition', ueber = wege.length ? ` über ${wege.join(', ')}` : '';
  if (!hier) return R.art === 'ab' ? `Rollweg zur Piste ${bahn}${ueber} · ${meter(R.lang)} · vor der gelben Linie an der Bahn kurz halten` : `Nach der Landung auf Piste ${bahn}: bei ${querName(R.quer)} abbiegen, weiter über A zur Parkposition`;
  const [a, b, c] = R.punkte, d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let dann = '';
  if (c) { const k = (b[1] - a[1]) * (c[0] - b[0]) - (b[0] - a[0]) * (c[1] - b[1]); dann = `, dann ${k > 0 ? 'links' : 'rechts'} ${R.namen[1] === 'Vorfeld' ? 'aufs Vorfeld' : 'auf ' + R.namen[1]}`; }
  return `Noch ${meter(d)} auf ${R.namen[0] === 'Bahn' ? 'der Bahn' : R.namen[0] === 'Vorfeld' ? 'dem Vorfeld' : R.namen[0]}${dann} · ${ziel}${ueber}, zusammen ${meter(R.lang)}`;
}

// Die Karte malen. K = Karte (karte.js), w = { P, ende, route, f (Flugzeug oder null), verkehr }
export function maleBoden(K, w) {
  K.masse();
  const { P, ende, route: R, f, verkehr } = w, g = K.g, W = K.W, H = K.H, mpp = K.mpp, gras = P.belag === 'gras', A = anlage(P);
  const L = (x, z) => K.bild(...platzWelt(P, x, z));
  const linie = (pkt, farbe, breit, strich = []) => { g.strokeStyle = farbe; g.lineWidth = breit; g.setLineDash(strich); g.beginPath(); pkt.forEach((p, i) => { const [a, b] = L(...p); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.stroke(); g.setLineDash([]); };
  const feld = (b, l, x, z, farbe, rand) => { g.beginPath(); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v], i) => { const [px, py] = L(x + u * b / 2, z + v * l / 2); if (i) g.lineTo(px, py); else g.moveTo(px, py); });
    g.closePath(); g.fillStyle = farbe; g.fill(); if (rand) { g.strokeStyle = rand; g.lineWidth = 1; g.stroke(); } };
  const schild = (t, x, y, hinten, vorn, gr = 12) => { g.font = `700 ${gr}px sans-serif`; const b = g.measureText(t).width; g.fillStyle = hinten; g.beginPath(); g.roundRect(x - b / 2 - 5, y - gr / 2 - 3, b + 10, gr + 6, 4); g.fill(); g.fillStyle = vorn; g.fillText(t, x, y + 0.5); };
  g.fillStyle = '#b9d49a'; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineCap = 'round'; g.lineJoin = 'round';
  // Rollwege, Vorfelder, Häuser und Bahn: dieselben Rechtecke, aus denen das Spiel den Platz baut
  for (const o of flaechen(P)) if (o.art !== 'linie') feld(o.w, o.l, o.x, o.z, gras ? '#8fb86c' : o.art === 'vorfeld' ? '#9a9da2' : '#7d8186');
  if (!gras) for (const o of flaechen(P)) if (o.art === 'linie') feld(Math.max(o.w, 1.2 * mpp), Math.max(o.l, 1.2 * mpp), o.x, o.z, '#e8c63a');
  const plan = grundriss(P);
  for (const o of plan) if (o.haus) feld(o.art === 'turm' ? 9 : o.w || 14, o.art === 'turm' ? 9 : o.l || 20, o.x, o.z, o.art === 'turm' ? '#3d5d78' : '#8c3a30', '#333');
  for (const b of [{ x: 0, z: 0, lang: P.lang, breit: P.breit }, P.bahn2].filter(Boolean)) {
    feld(Math.max(b.breit, 5 * mpp), b.lang, b.x, b.z + b.lang / 2, gras ? '#4f8a3a' : '#2f3237', '#fff'); linie([[b.x, b.z + 80], [b.x, b.z + b.lang - 80]], '#fff', 1.2, [8, 8]);
  }
  // Tore mit Nummern (nur große Plätze, nur wenn man nah genug heran ist)
  if (A && mpp < 3) for (const t of A.tore) { const [x, y] = L(t.x, t.z); g.font = '600 10px sans-serif'; g.fillStyle = '#1b232b'; g.fillText(String(t.nr), x, y); }
  if (mpp < 4.5) for (const o of plan) if (o.haus && o.name) { const [x, y] = L(o.x - (o.w || 9) / 2 - 8 * mpp, o.z), [mx] = L(o.x, o.z); g.textAlign = x < mx - 3 ? 'right' : x > mx + 3 ? 'left' : 'center';
    g.font = '600 10px sans-serif'; g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,0.85)'; g.strokeText(o.name, x, y); g.fillStyle = '#5a1a12'; g.fillText(o.name, x, y); }
  g.textAlign = 'center';
  // Der Weg: dicke blaue Linie mit Pfeilen
  if (R && !(R.fertig && R.art === 'an')) {
    linie(R.punkte, 'rgba(255,255,255,0.9)', 8); linie(R.punkte, '#1767d8', 5);
    for (let i = 1; i < R.punkte.length; i++) {
      const [x0, y0] = L(...R.punkte[i - 1]), [x1, y1] = L(...R.punkte[i]), lang = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.floor(lang / 90)), k = Math.atan2(y1 - y0, x1 - x0);
      if (lang > 22) for (let j = 0; j < n; j++) { const t = (j + 0.5) / n; g.save(); g.translate(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t); g.rotate(k); g.fillStyle = '#fff'; g.strokeStyle = '#1767d8'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(8, 0); g.lineTo(-5, -6); g.lineTo(-5, 6); g.closePath(); g.fill(); g.stroke(); g.restore(); }
    }
  }
  // Namen der Rollwege (gelb auf schwarz wie die echten Schilder), Haltelinie, Parkposition
  P.quer.forEach((q, i) => { const [x, y] = L((P.rollweg - P.breit / 2) * (P.gross ? 0.55 : 0.75), q + 16 * mpp); schild(querName(i), x, y, '#1b1d20', '#ffd83a', 11); });
  for (const z of P.gross ? [P.lang * 0.12, P.lang * 0.62] : [P.lang * 0.25, P.lang * 0.72]) { const [x, y] = L(P.rollweg, z); schild('A', x, y, '#1b1d20', '#ffd83a', 11); }
  if (!R || R.art === 'ab') { const [hx, hz] = (R || rollRoute(P, ende, 'ab')).halt, b = Math.max(12, 7 * mpp); linie([[hx, hz - b], [hx, hz + b]], '#ffd000', 4); const [x, y] = L(hx, hz - b - 9 * mpp); schild('Halt', x, y, '#ffd000', '#1b232b', 11); }
  { const [x, y] = L(P.vorfeld.x, P.vorfeld.z); g.fillStyle = '#1767d8'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.roundRect(x - 11, y - 11, 22, 22, 5); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = '700 15px sans-serif'; g.fillText('P', x, y + 1);
    schild('Deine Parkposition', x, y + 23, 'rgba(255,255,255,0.88)', '#0a3f94', 11); }
  // Pisten-Nummern an beiden Enden, die Bahn in Betrieb farbig
  [0, 1].forEach(e => { const [x, y] = L(0, e ? P.lang + 26 * mpp : -26 * mpp); schild(P.bahnen[e], x, y, e === ende ? '#c01878' : 'rgba(255,255,255,0.88)', e === ende ? '#fff' : '#1b232b', 14); });
  // Andere Flugzeuge am Boden, dann das eigene
  const flieger = (x, z, kurs, gr, farbe) => { const [a, b] = K.bild(x, z); if (a < -20 || b < -20 || a > W + 20 || b > H + 20) return; g.save(); g.translate(a, b); g.rotate(kurs); g.scale(gr, gr); g.fillStyle = farbe; g.strokeStyle = '#1b232b'; g.lineWidth = 1.4 / gr;
    g.beginPath(); [[0, -13], [3, -3], [13, 2], [13, 5], [3, 3], [2, 10], [6, 13], [-6, 13], [-2, 10], [-3, 3], [-13, 5], [-13, 2], [-3, -3]].forEach(([u, v], i) => i ? g.lineTo(u, v) : g.moveTo(u, v)); g.closePath(); g.fill(); g.stroke(); g.restore(); };
  for (const v of verkehr || []) if (v.boden) flieger(v.x, v.z, v.kurs, 0.7, '#fff');
  if (f) flieger(f.p[0], f.p[2], f.kurs, 1.05, '#ffdc3c');
  // Kopf, Maßstab, Nordpfeil
  g.textAlign = 'left'; g.font = '700 14px sans-serif'; const kopf = `${P.name} · ${R && R.art === 'ab' ? 'Rollen zum Start' : 'Rollen zum Parken'}`; g.fillStyle = 'rgba(255,255,255,0.88)'; g.fillRect(8, 8, g.measureText(kopf).width + 16, 24); g.fillStyle = '#1b232b'; g.fillText(kopf, 16, 21);
  const m = [20, 50, 100, 200, 500, 1000].find(s => s / mpp > 55) || 2000, breit = m / mpp; g.fillStyle = 'rgba(255,255,255,0.86)'; g.fillRect(10, H - 30, breit + 16, 22); g.strokeStyle = '#1b232b'; g.lineWidth = 2; g.lineCap = 'butt';
  g.beginPath(); g.moveTo(18, H - 16); g.lineTo(18, H - 12); g.lineTo(18 + breit, H - 12); g.lineTo(18 + breit, H - 16); g.stroke(); g.textAlign = 'center'; g.fillStyle = '#1b232b'; g.font = '11px sans-serif'; g.fillText(`${m} m`, 18 + breit / 2, H - 21);
  g.fillStyle = 'rgba(255,255,255,0.86)'; g.beginPath(); g.arc(W - 24, 26, 16, 0, 7); g.fill(); g.fillStyle = '#c0202a'; g.beginPath(); g.moveTo(W - 24, 12); g.lineTo(W - 29, 28); g.lineTo(W - 19, 28); g.closePath(); g.fill(); g.fillStyle = '#1b232b'; g.font = '700 10px sans-serif'; g.fillText('N', W - 24, 35);
}
