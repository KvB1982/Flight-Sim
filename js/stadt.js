// Flugsimulator – die Städte: München, Augsburg, Rosenheim, Wolfratshausen und alle anderen Orte aus region.js.
//
// Vorbild ist die Stadt aus Police Quest (stadtplan.js und stadtbau.js dort): Altstadt in der Mitte mit Giebelhäusern
// dicht an dicht, darum Häuserblocks mit Innenhof („Blockrand“ wie in der Maxvorstadt), weiter draußen Wohnzeilen,
// Siedlungen mit Einfamilienhäusern, Gewerbe-Hallen und Hochhäuser (gebaut wie die Hotel-Hochhäuser in Powershot:
// Sockel, Glas-Schaft, Krone). Die Wände tragen gemalte Fenster aus EINEM großen Bild (js/fassaden.js).
//
// Wo die Häuser stehen, ist ausgedacht: Die Stadt wird in Kuchenstücke geteilt (SEKTOREN), jedes Stück hat sein eigenes
// schräges Straßen-Raster. Wo zwei Stücke aneinanderstoßen, bleibt eine breite Ausfallstraße frei, an den Grenzen der
// Zonen ein Ring (in München Altstadtring und Mittlerer Ring). Parks, Seen und Flüsse bleiben frei.
// Echt (ungefähr an ihrem Platz) sind nur die Wahrzeichen unten: Frauenkirche, Olympiaturm, Allianz Arena und so weiter.
//
// Gebaut wird in Kacheln von 2 km wie die Dörfer (js/landschaft.js), in drei Stufen:
//   'n' (nah)  = jedes Haus einzeln, Blocks mit Innenhof und Giebeldächern
//   ''  (mitte) = ein Block ist ein Kasten, Siedlungen nur halb
//   's' (fern)  = nur Blocks, Zeilen, Hallen und Hochhäuser
import { FassadenEimer, haus, Z, EG_ART, zelle, FELD, STOCK, EG, BILD_B, BILD_H, normale, fassadenMaterial } from './fassaden.js';
import { ORTE, FLUESSE, ort, bodenHoehe, seeBei, flussNah, flussUfer, amPlatz } from './region.js';
const THREE = window.THREE;

const bruch = v => v - Math.floor(v);
const wirr = (a, b) => bruch(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
const folge = saat => { let s = (saat * 2654435761) >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const wahl = (r, liste) => liste[Math.floor(r() * liste.length) % liste.length];
const dreh = (x, z, d) => { const c = Math.cos(d), s = Math.sin(d); return (u, v) => [x + u * c + v * s, z - u * s + v * c]; };

export const STADT_KACHEL = 2000, STADT_WEIT = 15000, STADT_NAH_BIS = 2600, STADT_SPAR_AB = 7000;
export const SEKTOREN = 8;

// ---------------------------------------------------------------- Farben
const PUTZ = [0xf3e3b5, 0xecd2a2, 0xf4d8c8, 0xe9eedf, 0xdfe6ee, 0xf7f0d8, 0xe8c99a, 0xffffff, 0xf0e0c8, 0xe6d6e6, 0xd9e6d2];
const ZIEGEL = [0x7a3828, 0x6c3022, 0x854530, 0x5e2c20, 0x664036, 0x763d2c, 0x55504c, 0x48464a];      // Ziegel rot und braun, ein paar graue Dächer
const HALLE = [0xdfe6ec, 0xc8d3dc, 0xe8e0d0, 0xaab8c4, 0xd6d0c4];
const GLAS = [0xffffff, 0xe0ecf6, 0xd2e2ee, 0xf0f0e6];

// ---------------------------------------------------------------- Zonen je Stadtgröße (Anteile vom Halbmesser r)
// alt = Altstadt bis hier, block = Blockrand bis hier; zelle = Breite und Tiefe einer Rasterzelle, strasse = so viel davon ist Straße
const ZONEN = {
  3: { alt: 0.105, block: 0.46, zalt: [66, 54, 13], zblock: [128, 98, 20], zaussen: [150, 120, 20] },
  2: { alt: 0.20, block: 0.44, zalt: [58, 48, 12], zblock: [106, 82, 16], zaussen: [118, 94, 16] },
  1: { alt: 0.28, block: 0.28, zalt: [52, 44, 11], zblock: [96, 76, 14], zaussen: [92, 74, 14] }
};
const randVon = (o, x, z) => o.r * (0.75 + 0.25 * Math.sin(Math.atan2(z - o.z, x - o.x) * 5 + o.x));
// Die Grenzen der Kuchenstücke sind keine geraden Strahlen, sondern schlängeln sich nach außen (so werden die Ausfallstraßen krumm).
// grenze(o, k, ab) = Winkel der Grenze k im Abstand ab von der Mitte.
const grenze = (o, k, ab) => { const kk = ((k % SEKTOREN) + SEKTOREN) % SEKTOREN;
  return k / SEKTOREN * Math.PI * 2 - Math.PI + 1e-4 + 0.16 * Math.sin(ab / (260 + 0.13 * o.r) + kk * 2.3 + o.x * 0.001) + 0.06 * Math.sin(ab / 140 + kk * 5.1); };
function sektorVon(o, x, z) {
  const ab = Math.hypot(x - o.x, z - o.z), w = Math.atan2(z - o.z, x - o.x), rel = g => { const d = w - g; return d - Math.round(d / (2 * Math.PI)) * 2 * Math.PI; };
  let k = Math.floor((w + Math.PI) / (2 * Math.PI) * SEKTOREN);
  if (rel(grenze(o, k, ab)) < 0) k--; else if (rel(grenze(o, k + 1, ab)) >= 0) k++;
  return ((k % SEKTOREN) + SEKTOREN) % SEKTOREN;
}
const sektorDreh = (o, k) => (wirr(o.x * 0.001 + k * 1.7, o.z * 0.001) - 0.5) * 1.15;
// Altstadt und Blockrand sind keine Kreise, sondern Beulen (wie eine alte Stadtmauer, die dem Gelände folgt): Faktor auf den Halbmesser
const ringMal = (o, w, n) => 1 + 0.14 * Math.sin(3 * w + o.x * 0.0007 + n) + 0.07 * Math.sin(5 * w + o.z * 0.0011 + 2 * n) + 0.035 * Math.sin(9 * w + 3 * n);
function zoneVon(o, x, z) {
  const Zn = ZONEN[o.gross], ab = Math.hypot(x - o.x, z - o.z), r = randVon(o, x, z);
  if (ab > r) return null;
  const w = Math.atan2(z - o.z, x - o.x);
  if (ab < o.r * Zn.alt * ringMal(o, w, 1)) return 'alt';
  if (ab < o.r * Zn.block * ringMal(o, w, 2)) return 'block';
  return 'aussen';
}
// Weiches Rauschen (0…1) für die Viertel draußen: wo Gewerbe, Wohnzeilen, Siedlung, Grün liegt.
// Vorher waren das Quadrate von 560 m – von oben sah man die Kästchen.
const sanft = t => t * t * (3 - 2 * t);
function glatt(x, z) {
  const i = Math.floor(x), j = Math.floor(z), fx = sanft(x - i), fz = sanft(z - j);
  const a = wirr(i, j), b = wirr(i + 1, j), c = wirr(i, j + 1), d = wirr(i + 1, j + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}
const viertel = (x, z, n) => 0.65 * glatt(x / 520 + n, z / 520 - n) + 0.35 * glatt(x / 190 - 2 * n, z / 190 + n);

// ---------------------------------------------------------------- Unregelmäßige Straßen
// In deutschen Städten stehen die Straßen nicht im gleichen Abstand. Jede Linie des Rasters wird ein Stück verschoben
// (bis ± zitter × Zellengröße): Manche Blocks sind lang und schmal, manche fast quadratisch, manche klein.
const ZITTER = { alt: 0.36, block: 0.3, aussen: 0.32 };
function achse(gr, saat, zitter) {
  const L = i => i * gr + (wirr(i * 0.731 + saat, saat * 0.37 + 1.3) - 0.5) * zitter * gr;
  return { L, index(u) { let i = Math.floor(u / gr); while (u < L(i)) i--; while (u >= L(i + 1)) i++; return i; } };
}
// Dazu wird das ganze Raster sanft verbogen (wie ein Gummituch): Straßen laufen in leichten Bögen, die Blocks drehen sich mit.
// BIEGE = [wie weit (m), wie lang eine Welle ist (m)] je Zone; die Altstadt ist am krummsten.
const BIEGE = { alt: [70, 430], block: [150, 1000], aussen: [190, 1300] };
function biege(zone, saat) {
  const [A, L] = BIEGE[zone], w = (u, v) => [A * (glatt(u / L + saat, v / L - saat * 0.7) - 0.5), A * (glatt(u / L - saat * 1.3 + 40, v / L + saat + 17) - 0.5)];
  return {
    hin(u, v) { const [a, b] = w(u, v); return [u + a, v + b]; },
    // zurück (für stadtGruen): dreimal nachbessern reicht, weil die Verbiegung sanft ist
    her(u, v) { let p = u, q = v; for (let i = 0; i < 3; i++) { const [a, b] = w(p, q); p = u - a; q = v - b; } return [p, q]; },
    // wie die Zelle hier gedreht und gedehnt wird (aus der Steigung der Verbiegung)
    lage(u, v) { const e = 4, [a0, b0] = w(u, v), [a1, b1] = w(u + e, v), [a2, b2] = w(u, v + e);
      return { th: Math.atan2((b1 - b0) / e, 1 + (a1 - a0) / e), su: 1 + (a1 - a0) / e, sv: 1 + (b2 - b0) / e }; }
  };
}
const rasterAchsen = (o, zone, k, cw, cl) => {
  const saat = o.x * 0.0013 + o.z * 0.0007 + k * 3.1 + (zone === 'alt' ? 0 : zone === 'block' ? 7.7 : 15.4);
  return { U: achse(cw, saat, ZITTER[zone]), V: achse(cl, saat + 11.3, ZITTER[zone]), B: biege(zone, bruch(saat * 0.37) * 50) };
};

// ---------------------------------------------------------------- Parks und freie Stellen (dort steht kein Haus)
const kreis = (lat, lon, r) => { const [x, z] = ort(lat, lon); return { x, z, r }; };
const kapsel = (lat, lon, lat2, lon2, r) => { const [x, z] = ort(lat, lon), [x2, z2] = ort(lat2, lon2); return { x, z, x2, z2, r }; };
const PARKS = [
  kapsel(48.143, 11.588, 48.183, 11.607, 330),       // Englischer Garten
  kreis(48.1316, 11.5495, 330),                      // Theresienwiese
  kreis(48.1735, 11.5510, 560),                      // Olympiapark
  kapsel(48.158, 11.487, 48.158, 11.507, 560),       // Schlosspark Nymphenburg
  kreis(48.1205, 11.5150, 400), kreis(48.1490, 11.5150, 240), kreis(48.1120, 11.6450, 380), kreis(48.1710, 11.5730, 200),
  kreis(48.1420, 11.6000, 160),                      // Maximilianeum und Isarhang
  kreis(48.3600, 10.8850, 240), kreis(48.3500, 10.9050, 260)          // Augsburg: Wittelsbacher Park, Siebentischwald-Rand
];
// Liegt hier ein Park? (für die Farbe des Bodens und die Bäume)
export function parkBei(x, z) {
  for (const P of PARKS) {
    if (P.x2 === undefined) { if (Math.hypot(x - P.x, z - P.z) < P.r) return true; continue; }
    const bx = P.x2 - P.x, bz = P.z2 - P.z, t = Math.max(0, Math.min(1, ((x - P.x) * bx + (z - P.z) * bz) / (bx * bx + bz * bz)));
    if (Math.hypot(x - P.x - bx * t, z - P.z - bz * t) < P.r) return true;
  }
  return false;
}
const FREI = [];       // Grundflächen der Wahrzeichen, kommen unten dazu
function imPark(x, z, rand = 0) {
  for (const P of PARKS) {
    if (P.x2 === undefined) { if (Math.hypot(x - P.x, z - P.z) < P.r + rand) return true; continue; }
    const bx = P.x2 - P.x, bz = P.z2 - P.z, t = Math.max(0, Math.min(1, ((x - P.x) * bx + (z - P.z) * bz) / (bx * bx + bz * bz)));
    if (Math.hypot(x - P.x - bx * t, z - P.z - bz * t) < P.r + rand) return true;
  }
  for (const F of FREI) if (Math.hypot(x - F.x, z - F.z) < F.r + rand) return true;
  return false;
}

// ---------------------------------------------------------------- Raster: jede Zelle einer Kachel durchgehen
// Ein Raster hat einen Drehwinkel und eine Zellengröße. Eine Zelle gehört der Kachel, in der ihre Mitte liegt.
// R = Achsen aus rasterAchsen (unregelmäßige Linien); tu bekommt Mitte, Nummer und Größe der Zelle.
function zellen(o, d, R, x0, z0, x1, z1, tu) {
  const c = Math.cos(d), s = Math.sin(d);
  let umin = Infinity, umax = -Infinity, vmin = Infinity, vmax = -Infinity;
  for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) {
    const dx = x - o.x, dz = z - o.z, u = dx * c - dz * s, v = dx * s + dz * c;
    umin = Math.min(umin, u); umax = Math.max(umax, u); vmin = Math.min(vmin, v); vmax = Math.max(vmax, v);
  }
  for (let i = R.U.index(umin) - 2; i <= R.U.index(umax) + 2; i++) {
    const u0 = R.U.L(i), u1 = R.U.L(i + 1), ug = (u0 + u1) / 2;
    for (let j = R.V.index(vmin) - 2; j <= R.V.index(vmax) + 2; j++) {
      const v0 = R.V.L(j), v1 = R.V.L(j + 1), vg = (v0 + v1) / 2;
      // verbogen: Mitte verschoben, Zelle gedreht und ein wenig gedehnt (damit Nachbarn nicht ineinander stehen)
      const [u, v] = R.B.hin(ug, vg), L = R.B.lage(ug, vg), x = o.x + u * c + v * s, z = o.z - u * s + v * c;
      if (x < x0 || x >= x1 || z < z0 || z >= z1) continue;
      tu(x, z, i, j, (u1 - u0) * L.su, (v1 - v0) * L.sv, d - L.th);
    }
  }
}
// Darf auf dieser Zelle gebaut werden? Alle vier Ecken müssen in derselben Zone und demselben Kuchenstück liegen
// (sonst bleibt sie frei: so entstehen Ringe und Ausfallstraßen), kein Wasser, kein Park, kein Flugplatz.
function frei(o, x, z, d, w, l, zone, sektor, mitte = true) {
  if (flussNah(x, z) < 600 && flussUfer(x, z) < Math.hypot(w, l) / 2 + 12) return false;   // nicht ins Wasser und nicht ans Ufer bauen
  const P = dreh(x, z, d);
  for (const [u, v] of [[-w / 2, -l / 2], [w / 2, -l / 2], [w / 2, l / 2], [-w / 2, l / 2], [0, 0]]) {
    const [px, pz] = P(u, v);
    if (zoneVon(o, px, pz) !== zone) return false;
    if (sektor >= 0 && sektorVon(o, px, pz) !== sektor) return false;
    if (flussNah(px, pz) < 8 || seeBei(px, pz)) return false;
  }
  if (imPark(x, z, Math.max(w, l) * 0.4) || amPlatz(x, z, 60)) return false;
  return !mitte || Math.hypot(x - o.x, z - o.z) > 55;          // Platz vor der Kirche in der Mitte
}

// ---------------------------------------------------------------- Ein Block mit Innenhof (Blockrand)
// (x, z) Mitte, d Drehung, B × L Größe, t Tiefe der Häuser. o: stil 'alt' | 'block', geschosse [von, bis], dach (Anteil Satteldach)
function blockrand(E, x, y, z, d, B, L, t, r, o, stufe) {
  const P = dreh(x, z, d), farbeDach = wahl(r, ZIEGEL), flachFarbe = wahl(r, [0xffffff, 0xd8d8d8, 0xc4c4c4]);
  if (stufe === '' && B > 34 && L > 34) {
    // Mitte: vier Kästen rund um den Hof, jeder mit eigener Höhe und Dachfarbe (von oben sieht man den Hof und bunte Dächer)
    const tt = Math.min(t, B * 0.3, L * 0.3);
    const seite = (u, v, w, l) => {
      const n = o.geschosse[0] + Math.floor(r() * (o.geschosse[1] - o.geschosse[0] + 1)), h = EG + (n - 1) * STOCK, og = wahl(r, o.fassaden), [hx, hz] = P(u, v), ziegel = r() < o.dach;
      haus(E, hx, y, hz, w, l, h, d, { og, eg: -1, farbe: og === Z.putz ? wahl(r, PUTZ) : 0xffffff, dach: 'flach', dachFeld: ziegel ? Z.ziegel : Z.kies, dachFarbe: ziegel ? wahl(r, ZIEGEL) : flachFarbe });
    };
    seite(0, -L / 2 + tt / 2, B, tt); seite(0, L / 2 - tt / 2, B, tt);
    seite(-B / 2 + tt / 2, 0, tt, L - 2 * tt); seite(B / 2 - tt / 2, 0, tt, L - 2 * tt);
    if (o.hinten === 'haus') { const [hx, hz] = P(0, -(L / 2 - tt) / 2); haus(E, hx, y, hz, (B - 2 * tt) * 0.6, (L / 2 - tt) * 0.7, EG + STOCK, d, { og: Z.putz, eg: -1, farbe: wahl(r, PUTZ), dach: 'flach', dachFeld: Z.ziegel, dachFarbe: wahl(r, ZIEGEL) }); }
    return;
  }
  if (stufe !== 'n') {
    // Ferne: ein Kasten mit gemalten Fenstern, Dach in der Farbe der Ziegel
    const n = o.geschosse[0] + Math.floor(r() * (o.geschosse[1] - o.geschosse[0] + 1)), h = EG + (n - 1) * STOCK;
    const og = wahl(r, o.fassaden);
    haus(E, x, y, z, B, L, h, d, { og, eg: -1, farbe: og === Z.putz ? wahl(r, PUTZ) : 0xffffff, dach: 'flach', dachFeld: r() < o.dach ? Z.ziegel : Z.kies, dachFarbe: r() < o.dach ? farbeDach : flachFarbe });
    return;
  }
  // die vier Seiten: [Anfang, Ende, nach außen] im Block-Raster (u quer, v längs)
  const b = B / 2, l = L / 2, seiten = [
    [[-b, -l], [b, -l], [0, -1], true], [[b, l], [-b, l], [0, 1], true],      // Süd und Nord: über die ganze Breite (mit den Ecken)
    [[b, -l + t], [b, l - t], [1, 0], false], [[-b, l - t], [-b, -l + t], [-1, 0], false]
  ];
  const ecke = [];              // Höhe der Eckhäuser (für die Wände an den Enden der Seitenflügel)
  const lang = o.stil === 'alt' ? [9, 17] : [16, 32];
  for (const [a, e, n, voll] of seiten) {
    const len = Math.hypot(e[0] - a[0], e[1] - a[1]), dir = [(e[0] - a[0]) / len, (e[1] - a[1]) / len];
    let s = 0; const stuecke = [];
    while (s < len - 0.5) { let st = lang[0] + r() * (lang[1] - lang[0]); if (len - s - st < lang[0] * 0.7) st = len - s; stuecke.push([s, s + st]); s += st; }
    let hVor = null;
    stuecke.forEach(([s0, s1], k) => {
      const n2 = o.geschosse[0] + Math.floor(r() * (o.geschosse[1] - o.geschosse[0] + 1)), h = EG + (n2 - 1) * STOCK;
      const og = wahl(r, o.fassaden), farbe = og === Z.putz ? wahl(r, PUTZ) : wahl(r, [0xffffff, 0xf2ede2, 0xe9e4da]);
      const sattel = r() < o.dach, egArt = o.laden && r() < o.laden ? EG_ART.laden : r() < 0.15 ? EG_ART.tor : EG_ART.wohn;
      const pa = [a[0] + dir[0] * s0, a[1] + dir[1] * s0], pb = [a[0] + dir[0] * s1, a[1] + dir[1] * s1];
      const ia = [pa[0] - n[0] * t, pa[1] - n[1] * t], ib = [pb[0] - n[0] * t, pb[1] - n[1] * t];
      const W = q => P(q[0], q[1]), aus = (() => { const q0 = P(0, 0), q1 = P(n[0], n[1]); return [q1[0] - q0[0], q1[1] - q0[1]]; })();
      const yd = y + h;
      E.wandAus(W(pa), W(pb), aus, y, yd, og, egArt, farbe);                                  // zur Straße
      E.wandAus(W(ia), W(ib), [-aus[0], -aus[1]], y + 2, yd, og, -1, farbe);                  // zum Hof
      // Wände an den Enden: an den Ecken der Nord- und Südseite zur Straße hin ganz, sonst nur, wo das Haus höher ist als sein Nachbar
      const vor = [-(pb[0] - pa[0]), -(pb[1] - pa[1])], nach = [pb[0] - pa[0], pb[1] - pa[1]];
      const wv = (q0, q1) => { const A = P(0, 0), Bq = P(q1[0] - q0[0], q1[1] - q0[1]); return [Bq[0] - A[0], Bq[1] - A[1]]; };
      const ende = (p, i, unten, richtung, mitEg) => { if (yd - unten > 0.5) E.wandAus(W(p), W(i), wv([0, 0], richtung), unten, yd, og, mitEg ? egArt : -1, farbe); };
      const amAnfang = k === 0, amEnde = k === stuecke.length - 1;
      if (voll) ende(pa, ia, amAnfang ? y : y + (hVor ?? h) , vor, amAnfang);
      else ende(pa, ia, y + (amAnfang ? (ecke[ecke.length - 1] ?? h) : (hVor ?? h)), vor, false);
      hVor = h;
      if (amEnde) { if (voll) ende(pb, ib, y, nach, true); else ende(pb, ib, y + (ecke[0] ?? h), nach, false); }
      else ende(pb, ib, y + h - 0.01, nach, false);
      if (voll && (amAnfang || amEnde)) ecke.push(h);
      // Dach
      if (!sattel) { E.flach([W(pa), W(pb), W(ib), W(ia)], yd + 0.3, Z.kies, flachFarbe, 12); return; }
      const fh = t * 0.42, ma = [(pa[0] + ia[0]) / 2, (pa[1] + ia[1]) / 2], mb = [(pb[0] + ib[0]) / 2, (pb[1] + ib[1]) / 2];
      const auf = (q, hh) => { const w2 = W(q); return [w2[0], hh, w2[1]]; };
      const zl = zelle(Z.ziegel), su = Math.hypot(t / 2, fh) / 6, sv = (s1 - s0) / 6;
      E.oben(auf(pa, yd - 0.2), auf(pb, yd - 0.2), auf(mb, yd + fh), auf(ma, yd + fh), [[0, su], [sv, su], [sv, 0], [0, 0]], zl, farbeDach);
      E.oben(auf(ib, yd - 0.2), auf(ia, yd - 0.2), auf(ma, yd + fh), auf(mb, yd + fh), [[0, su], [sv, su], [sv, 0], [0, 0]], zl, farbeDach);
      const giebel = (p, i, m, richtung) => {
        const A = auf(p, yd), Bq = auf(i, yd), C = auf(m, yd + fh - 0.2), nn = normale(A, Bq, C), rw = wv([0, 0], richtung), uv = [[0, fh / BILD_H], [t / BILD_B, fh / BILD_H], [t / BILD_B / 2, 0]];
        if (nn[0] * rw[0] + nn[2] * rw[1] < 0) E.dreieck(Bq, A, C, [uv[1], uv[0], uv[2]], zelle(og), farbe); else E.dreieck(A, Bq, C, uv, zelle(og), farbe);
      };
      giebel(pa, ia, ma, vor); giebel(pb, ib, mb, nach);
    });
  }
  // Hinterhaus im Hof (Werkstatt, Remise, Hinterhof-Wohnung): steht in der hinteren Hälfte des Hofs, in der vorderen dürfen Bäume wachsen
  if (o.hinten === 'haus' && B - 2 * t > 14 && L - 2 * t > 14) {
    const [hx, hz] = P((r() - 0.5) * (B - 2 * t) * 0.3, -(L / 2 - t) / 2), sattel = r() < 0.6;
    haus(E, hx, y, hz, (B - 2 * t) * (0.45 + r() * 0.3), (L / 2 - t) * (0.55 + r() * 0.25), EG + Math.floor(r() * 2) * STOCK, d + (r() < 0.3 ? Math.PI / 2 : 0),
      { og: Z.putz, eg: -1, farbe: wahl(r, PUTZ), dach: sattel ? 'sattel' : 'flach', dachFarbe: sattel ? farbeDach : flachFarbe, first: 2.5 + r() * 1.5 });
  }
}
// Was ist im Hof? 'haus' = Hinterhaus hinten und Bäume vorn, 'baum' = Bäume, null = gepflastert (fest aus der Zelle, damit stadtGruen es weiß)
const hofArt = (a, b) => { const w = wirr(a * 1.31 + 7, b * 0.71 - 3); return w < 0.35 ? 'haus' : w < 0.8 ? 'baum' : null; };
// Wohnzeilen quer oder längs? (fest aus der Zelle, damit stadtGruen die Gärten findet)
const zeilenQuer = (a, b) => wirr(a * 0.7 + 3, b * 1.3) < 0.35;

// ---------------------------------------------------------------- Draußen: Siedlung, Wohnzeilen, Gewerbe, Hochhäuser
function siedlung(E, x, y, z, d, cw, cl, r, stufe) {
  const P = dreh(x, z, d);
  if (stufe === 's') {          // weit weg: je Reihe nur ein flacher Streifen in Dachfarbe (von oben sieht das wie eine Häuserreihe aus)
    for (const v of [-cl / 4, cl / 4]) { const [hx, hz] = P(0, v); haus(E, hx, y, hz, cw - 10, 10, 6.5, d, { og: Z.putz, eg: -1, farbe: wahl(r, PUTZ), dach: 'flach', dachFeld: Z.ziegel, dachFarbe: wahl(r, ZIEGEL) }); }
    return;
  }
  const proReihe = Math.max(1, Math.floor((cw - 6) / 15)), schief = (r() - 0.5) * 0.3;     // die ganze Siedlung ein bisschen schief zur Straße
  for (const v of [-cl / 4, cl / 4]) {
    if (r() < 0.15 && cw > 50) {          // Reihenhäuser: eine lange Zeile mit einem Dach
      const [hx, hz] = P((r() - 0.5) * 6, v + (r() - 0.5) * 3);
      haus(E, hx, y, hz, cw - 14 - r() * 14, 9.5, 6.4, d, { og: Z.putz, eg: -1, farbe: wahl(r, PUTZ), dach: 'sattel', dachFarbe: wahl(r, ZIEGEL), first: 3.6 });
      continue;
    }
    for (let k = 0; k < proReihe; k++) {
      if (r() < 0.14) continue;
      const u = -cw / 2 + 3 + (k + 0.5) * (cw - 6) / proReihe, [hx, hz] = P(u + (r() - 0.5) * 4, v + (r() - 0.5) * 6);
      const w = 8 + r() * 3.5, l = 9.5 + r() * 4, quer = r() < 0.5, groesser = r() < 0.2;
      haus(E, hx, y, hz, w * (groesser ? 1.3 : 1), l, groesser ? 8.6 : 5.6 + r() * 1.2, d + schief + (quer ? Math.PI / 2 : 0) + (r() - 0.5) * 0.4,
        { og: Z.putz, eg: -1, farbe: wahl(r, PUTZ), dach: r() < 0.18 ? 'walm' : 'sattel', dachFarbe: wahl(r, ZIEGEL), first: 3.4 + r() * 2.2 });
    }
  }
}
function zeilen(E, x, y, z, d, cw, cl, r, gross, quer) {
  if (quer) { d += Math.PI / 2; [cw, cl] = [cl, cw]; }      // die Zeilen laufen in die andere Richtung
  const P = dreh(x, z, d), n = cl > 100 ? 3 : 2, og = wahl(r, [Z.platte, Z.platte, Z.modern, Z.putz]), farbe = og === Z.putz ? wahl(r, PUTZ) : wahl(r, [0xffffff, 0xf1ece0, 0xe4e8ea]);
  const hoch = gross === 3 && r() < 0.18 ? 10 + Math.floor(r() * 7) : 3 + Math.floor(r() * (gross === 1 ? 2 : 5));
  for (let k = 0; k < n; k++) {
    const v = -cl / 2 + (k + 0.5) * cl / n, [hx, hz] = P((r() - 0.5) * 6, v);
    haus(E, hx, y, hz, 11.5, (cw - 22) * (0.75 + r() * 0.2), EG + (hoch - 1) * STOCK, d + Math.PI / 2, { og, eg: -1, farbe, dach: 'flach', dachFarbe: 0xdddddd });
  }
}
function gewerbe(E, x, y, z, d, cw, cl, r) {
  const P = dreh(x, z, d), [hx, hz] = P((r() - 0.5) * 10, -cl * 0.08);
  haus(E, hx, y, hz, (cw - 24) * (0.6 + r() * 0.3), (cl - 24) * (0.55 + r() * 0.3), 8 + r() * 5, d, { og: Z.halle, eg: -1, farbe: wahl(r, HALLE), dach: 'flach', dachFarbe: 0xcfd3d6 });
  if (r() < 0.5) { const [bx, bz] = P(cw * 0.25, cl * 0.36); haus(E, bx, y, bz, 22, 12, EG + 2 * STOCK, d + Math.PI / 2, { og: Z.modern, eg: EG_ART.glas, farbe: 0xffffff, dach: 'flach' }); }
}
// Hochhaus wie im Powershot-Hotel: Sockel, Glas-Schaft, Krone
export function turm(E, x, y, z, w, l, h, d, r, glasArt = r() < 0.7 ? Z.glas : Z.glasBraun) {
  const glasFarbe = wahl(r, GLAS);
  haus(E, x, y, z, w + 10, l + 10, EG + STOCK, d, { og: Z.modern, eg: EG_ART.glas, farbe: 0xffffff, dach: 'flach' });
  haus(E, x, y, z, w, l, h, d, { og: glasArt, eg: EG_ART.glas, farbe: glasFarbe, dach: 'flach', dachFarbe: 0x9a9a9a });
  haus(E, x, y + h, z, w * 0.72, l * 0.72, 4 + r() * 3, d, { og: Z.modern, eg: -1, farbe: 0xe8e8e8, dach: 'flach', dachFarbe: 0x777777 });
}
function tuerme(E, x, y, z, d, cw, cl, r, gross) {
  const P = dreh(x, z, d), n = r() < 0.45 ? 2 : 1;
  for (let k = 0; k < n; k++) {
    const [hx, hz] = P(n === 2 ? (k - 0.5) * cw * 0.45 : 0, (r() - 0.5) * 10), h = gross === 3 ? 38 + r() * 55 : gross === 2 ? 30 + r() * 30 : 22 + r() * 12;
    turm(E, hx, y, hz, 18 + r() * 10, 20 + r() * 14, h, d + (r() < 0.3 ? 0.3 : 0), r);
  }
}

// ---------------------------------------------------------------- Eine Kachel Stadt
// Welche Kacheln haben überhaupt Stadt? (damit nicht hunderte leere Kacheln geplant werden)
const MIT_STADT = new Set();
for (const o of ORTE) for (let i = Math.floor((o.x - o.r) / STADT_KACHEL); i <= Math.floor((o.x + o.r) / STADT_KACHEL); i++) for (let j = Math.floor((o.z - o.r) / STADT_KACHEL); j <= Math.floor((o.z + o.r) / STADT_KACHEL); j++) MIT_STADT.add(i + ':' + j);
export const hatStadt = (i, j) => MIT_STADT.has(i + ':' + j);

// Was steht auf einer Zelle? Gibt { art, r } zurück (r = Würfel, mit dem danach die Häuser gebaut werden) oder null (gar nichts, nicht einmal Boden).
// Arten: alt, block, block2 (Blockrand am Rand der Großstadt), tuerme, gewerbe, zeilen, siedlung, platz, park, sport, leer (Stadtrand, nur Wiese)
function zellArt(o, Zn, zone, k, d, a, b, x, z, cw, cl) {
  const saat = Math.round(o.x * 0.37 + o.z * 0.11);
  if (zone === 'alt') {
    const st = Zn.zalt[2], r = folge(saat + a * 7919 + b * 104729);
    if (!frei(o, x, z, d, cw - st, cl - st, 'alt', -1)) return frei(o, x, z, d, cw - st, cl - st, 'alt', -1, false) ? { art: 'markt', r } : null;
    return { art: r() < 0.06 ? 'platz' : 'alt', r };
  }
  if (zone === 'block') {
    const st = Zn.zblock[2], r = folge(saat + k * 31337 + a * 7919 + b * 104729);
    if (!frei(o, x, z, d, cw - st, cl - st, 'block', k)) return null;
    const w = r();
    if (w < 0.05) return { art: r() < 0.55 ? 'platz' : 'park', r };
    if (o.gross >= 2 && viertel(x, z, 9) < 0.265) return { art: 'tuerme', r };
    if (w < 0.11) return { art: 'zeilen', r };              // Mischung: hier und da ein Nachkriegsbau statt Blockrand
    if (w < 0.14) return { art: 'gewerbe', r };
    return { art: 'block', r };
  }
  const st = Zn.zaussen[2], r = folge(saat + k * 7777 + a * 7919 + b * 104729 + 1);
  if (!frei(o, x, z, d, cw - st, cl - st, 'aussen', k)) return null;
  const ab = Math.hypot(x - o.x, z - o.z), wb = o.r * Zn.block * ringMal(o, Math.atan2(z - o.z, x - o.x), 2);
  const aussen = (ab - wb) / Math.max(1, randVon(o, x, z) - wb);
  if (r() < 0.25 * aussen * aussen) return { art: 'leer', r };                     // am Stadtrand lockerer
  // Welches Viertel? Weiches Rauschen statt Kästchen, dazu ein bisschen Zufall je Zelle, damit die Ränder der Viertel ausfransen
  const fleck = viertel(x, z, o.gross) + (r() - 0.5) * 0.12, turmFleck = viertel(x, z, 7);
  if (o.gross >= 2 && turmFleck < (o.gross === 3 ? 0.235 : 0.22) && r() < 0.5) return { art: 'tuerme', r };
  if (fleck < 0.30) return { art: wirr(a + 0.5, b - 0.5) < 0.22 ? 'sport' : 'park', r };    // Grün: Park oder Sportplatz
  if (fleck < 0.405) return { art: 'gewerbe', r };
  if (o.gross === 3 && aussen < 0.3 && fleck > 0.66) return { art: 'block2', r };
  if (fleck < (o.gross === 1 ? 0.44 : 0.51)) return { art: 'zeilen', r };
  return { art: 'siedlung', r };
}
const rasterVon = (Zn, zone) => zone === 'alt' ? Zn.zalt : zone === 'block' ? Zn.zblock : Zn.zaussen;

// ---------------------------------------------------------------- Boden der Stadt: Straßen, Gehwege, Plätze, Parks
// Alles liegt LIFT Meter über dem Gelände (jede Ecke für sich) und kommt in einen eigenen Eimer mit eigenem Material (stadtBodenMaterial),
// das vor das Gelände geschoben wird. Die Flächen überlappen sich nicht (sonst flackern sie): Straße und Gehweg sind Rahmen um die Zelle.
const LIFT = 0.3;
// Hof- und Gartenfarben: nicht alle gleich, sonst sieht die Stadt von oben wie ein Schachbrett aus
const HOFE = [0x9aa486, 0x8a9a74, 0x7f8f68, 0xa3a88c, 0x95a07a], GAERTEN = [0xa9b894, 0x98ab80, 0x8c9f72, 0xa2ad86, 0x9fb38a, 0x8f9a74];
const ASPHALT = 0x6c6e72, GEHWEG = 0xc8c3b8, PFLASTER = 0xd4c8b2, HOF = 0x9aa486, RASEN = 0xa9b894, WEG = 0xcdb894, BETON = 0xb3b0a9, ROT = 0xb86a50, LINIE = 0xe8e8e8;
// Rechteck im Raster der Zelle (u quer, v längs), Ecken auf dem Gelände
function feld(B, P, u0, v0, u1, v1, zl, farbe, meter = 10, hoch = 0) {
  const q = [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)];
  B.flach(q, q.map(([x, z]) => bodenHoehe(x, z) + LIFT + hoch), zl, farbe, meter);
}
// Rahmen zwischen einem äußeren (a = halbe Breite, b = halbe Länge) und einem inneren Rechteck
function rahmen(B, P, a, b, ia, ib, zl, farbe, meter) {
  feld(B, P, -a, -b, a, -ib, zl, farbe, meter); feld(B, P, -a, ib, a, b, zl, farbe, meter);
  feld(B, P, -a, -ib, -ia, ib, zl, farbe, meter); feld(B, P, ia, -ib, a, ib, zl, farbe, meter);
}
// Park: Rasen mit zwei Wegen (einer längs, einer quer); pu = wo der Längsweg liegt
const PARKWEG = 3.5;
const parkWegU = (a, b, ia) => (wirr(a * 1.3, b + 0.7) - 0.5) * ia;
function parkBoden(B, P, ia, ib, pu) {
  const w = PARKWEG / 2;
  feld(B, P, -ia, -ib, pu - w, -w, Z.gras, RASEN, 14); feld(B, P, pu + w, -ib, ia, -w, Z.gras, RASEN, 14);
  feld(B, P, -ia, w, pu - w, ib, Z.gras, RASEN, 14); feld(B, P, pu + w, w, ia, ib, Z.gras, RASEN, 14);
  feld(B, P, pu - w, -ib, pu + w, ib, Z.pflaster, WEG, 6);                     // Weg längs
  feld(B, P, -ia, -w, pu - w, w, Z.pflaster, WEG, 6); feld(B, P, pu + w, -w, ia, w, Z.pflaster, WEG, 6);
}
// Sportplatz: Rasen, darauf ein Fußballfeld mit weißen Linien, rundherum eine rote Laufbahn
function sportBoden(B, P, ia, ib) {
  const fa = Math.min(ia - 8, 34), fb = Math.min(ib - 8, 52), lw = 0.6;
  if (fa < 15 || fb < 25) { feld(B, P, -ia, -ib, ia, ib, Z.gras, RASEN, 14); return; }
  rahmen(B, P, ia, ib, fa + 6, fb + 6, Z.gras, RASEN, 14);
  rahmen(B, P, fa + 6, fb + 6, fa + 1, fb + 1, Z.pflaster, ROT, 6);           // Laufbahn
  rahmen(B, P, fa + 1, fb + 1, fa, fb, Z.gras, 0xa9bc90, 14);
  rahmen(B, P, fa, fb, fa - lw, fb - lw, Z.weiss, LINIE, 6);                   // Außenlinie
  feld(B, P, -fa + lw, -fb + lw, fa - lw, -lw / 2, Z.gras, 0xb4c69a, 14); feld(B, P, -fa + lw, lw / 2, fa - lw, fb - lw, Z.gras, 0xa4b68c, 14);
  feld(B, P, -fa + lw, -lw / 2, fa - lw, lw / 2, Z.weiss, LINIE, 6);           // Mittellinie
}
// Brunnen mitten auf einem Platz (kommt zu den Häusern, weil er senkrechte Wände hat)
function brunnen(E, x, z, gross) {
  const y = bodenHoehe(x, z) + LIFT - 0.1, R = 3.5 + gross * 1.2;
  drehkoerper(E, x, y, z, [[R, 0], [R, 0.9], [R - 0.5, 0.9]], 16, Z.sandstein, 0xe8e2d4);
  drehkoerper(E, x, y + 0.75, z, [[R - 0.5, 0], [0.02, 0]], 16, Z.glas, 0x4a7896);
  drehkoerper(E, x, y, z, [[0.9, 0.7], [0.6, 3.6], [1.5, 3.9], [1.3, 4.2], [0.35, 4.4], [0.3, 6.2], [0.6, 6.6], [0.02, 7.2]], 8, Z.sandstein, 0xddd6c6);
}
// Boden einer Zelle. P = Raster der Zelle, cw × cl Zelle, st Straße, art aus zellArt
function zellBoden(B, E, P, x, z, cw, cl, st, art, a, b, stufe, gross, mitte) {
  const ha = cw / 2, hb = cl / 2, ia = (cw - st) / 2, ib = (cl - st) / 2, geh = Math.min(2.5, st * 0.18), nah = stufe === 'n';
  if (art === 'leer') { feld(B, P, -ha, -hb, ha, hb, Z.gras, 0xa6b090, 16); return; }
  if (art === 'markt') {      // Marktplatz in der Mitte der Altstadt: die ganze Zelle Pflaster, Brunnen in der Mitte der Stadt
    feld(B, P, -ha, -hb, ha, hb, Z.pflaster, PFLASTER, 5);
    if (nah && mitte && !FREI.some(F => Math.hypot(mitte[0] - F.x, mitte[1] - F.z) < F.r + 8)) brunnen(E, mitte[0], mitte[1], gross);
    return;
  }
  // Straße rundherum (mit dem Nachbarn zusammen ist sie doppelt so breit), nah dazu ein Gehweg
  if (nah) { rahmen(B, P, ha, hb, ia + geh, ib + geh, Z.pflaster, ASPHALT, 9); rahmen(B, P, ia + geh, ib + geh, ia, ib, Z.pflaster, GEHWEG, 4); }
  else rahmen(B, P, ha, hb, ia, ib, Z.pflaster, ASPHALT, 9);
  switch (art) {
    case 'alt': case 'block': case 'block2':
      if (nah) {                                // Innenhof (die Häuser stehen auf dem Rest): mal Rasen, mal gepflastert, mal dunkle Gärten
        const t = art === 'alt' ? 11 : 13, w = wirr(a * 1.7 + 5, b * 0.9 - 2);
        if (ia > t + 3 && ib > t + 3) feld(B, P, -ia + t, -ib + t, ia - t, ib - t, w < 0.3 ? Z.pflaster : Z.gras, w < 0.3 ? PFLASTER : HOFE[Math.floor(w * 7) % HOFE.length], w < 0.3 ? 5 : 12);
      }
      return;
    case 'platz': feld(B, P, -ia, -ib, ia, ib, Z.pflaster, PFLASTER, 5); if (nah) brunnen(E, x, z, gross); return;
    case 'park': parkBoden(B, P, ia, ib, parkWegU(a, b, ia)); return;
    case 'sport': sportBoden(B, P, ia, ib); return;
    case 'tuerme': feld(B, P, -ia, -ib, ia, ib, Z.pflaster, PFLASTER, 6); return;
    case 'gewerbe': feld(B, P, -ia, -ib, ia, ib, Z.pflaster, BETON, 8); return;
    default: feld(B, P, -ia, -ib, ia, ib, Z.gras, GAERTEN[Math.floor(wirr(a + 11, b - 7) * GAERTEN.length)], 14);   // Zeilen und Siedlung: Rasen und Gärten, jeder Block etwas anders grün
  }
}
// Hauptstraßen zwischen den Kuchenstücken (Ausfallstraßen) und an den Grenzen der Zonen (Ringe).
// In Stücken von 30 m; jedes Stück gehört der Kachel, in der seine Mitte liegt. Nicht über Wasser, Parks und Flugplätze.
function hauptstrassen(B, o, Zn, x0, z0, x1, z1) {
  const stueck = (ax, az, bx, bz, w) => {
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    if (mx < x0 || mx >= x1 || mz < z0 || mz >= z1) return;
    if (seeBei(mx, mz) || flussNah(mx, mz) < 10 || imPark(mx, mz) || amPlatz(mx, mz, 80) || Math.hypot(mx - o.x, mz - o.z) < 60) return;
    const l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l * w / 2, nz = (bx - ax) / l * w / 2;
    const q = [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]];
    B.flach(q, q.map(([x, z]) => bodenHoehe(x, z) + LIFT), Z.pflaster, ASPHALT, 9);
  };
  const S = 30, w = 6 + o.gross * 2;
  const auf = (ab, w) => [o.x + Math.cos(w) * ab, o.z + Math.sin(w) * ab];
  for (let k = 0; k < SEKTOREN; k++) {           // Ausfallstraßen auf den (krummen) Grenzen der Kuchenstücke
    const wk = grenze(o, k, 0), r0 = Math.max(60, o.r * Zn.alt * 0.5), r1 = randVon(o, o.x + Math.cos(wk), o.z + Math.sin(wk));
    for (let r = r0; r < r1; r += S) { const rb = Math.min(r + S, r1); stueck(...auf(r, grenze(o, k, r)), ...auf(rb, grenze(o, k, rb)), w); }
  }
  for (const [rr, n0] of [[o.r * Zn.alt, 1], [Zn.block > Zn.alt ? o.r * Zn.block : 0, 2]]) {   // Ringe (mit Beulen wie die Zonen)
    if (!rr) continue;
    const n = Math.ceil(rr * Math.PI * 2 / S);
    for (let k = 0; k < n; k++) {
      const w0 = k / n * Math.PI * 2, w1 = (k + 1) / n * Math.PI * 2, [ax, az] = auf(rr * ringMal(o, w0, n0), w0);
      if (Math.hypot(ax - o.x, az - o.z) > randVon(o, ax, az)) continue;
      stueck(ax, az, ...auf(rr * ringMal(o, w1, n0), w1), w - 2);
    }
  }
}
export function stadtKachel(i, j, stufe) {
  const G = STADT_KACHEL, x0 = i * G, z0 = j * G, x1 = x0 + G, z1 = z0 + G, E = new FassadenEimer(), B = new FassadenEimer();
  const mitBoden = stufe !== 's';
  for (const o of ORTE) {
    if (o.x + o.r < x0 || o.x - o.r > x1 || o.z + o.r < z0 || o.z - o.r > z1) continue;
    const Zn = ZONEN[o.gross];
    // Eine Zelle bauen: Häuser (oder Grün) und Boden
    const baue = (zone, k, d0, st) => (x, z, a, b, cw, cl, d) => {
      const c = zellArt(o, Zn, zone, k, d, a, b, x, z, cw, cl); if (!c) return;
      const { art, r } = c, y = bodenHoehe(x, z) - 1.2;
      switch (art) {
        case 'alt': blockrand(E, x, y, z, d, cw - st, cl - st, 11 + r() * 3, r,
          { stil: 'alt', geschosse: o.gross === 3 ? [4, 6] : o.gross === 2 ? [3, 5] : [2, 4], fassaden: [Z.putz, Z.putz, Z.putz, Z.sandstein], dach: 0.88, laden: 0.7, hinten: hofArt(a, b) }, stufe); break;
        case 'block': blockrand(E, x, y, z, d, cw - st, cl - st, 13 + r() * 2, r,
          { stil: 'block', geschosse: o.gross === 3 ? [5, 6] : [4, 5], fassaden: [Z.putz, Z.putz, Z.sandstein, Z.modern], dach: 0.55, laden: 0.35, hinten: hofArt(a, b) }, stufe); break;
        case 'block2': blockrand(E, x, y, z, d, cw - st, cl - st, 13, r, { stil: 'block', geschosse: [4, 6], fassaden: [Z.putz, Z.modern, Z.backstein], dach: 0.3, laden: 0.2, hinten: hofArt(a, b) }, stufe); break;
        case 'tuerme': tuerme(E, x, y, z, d, cw, cl, r, o.gross); break;
        case 'gewerbe': gewerbe(E, x, y, z, d, cw, cl, r); break;
        case 'zeilen': zeilen(E, x, y, z, d, cw, cl, r, o.gross, zeilenQuer(a, b)); break;
        case 'siedlung': siedlung(E, x, y, z, d, cw, cl, r, stufe); break;
      }
      if (!mitBoden) return;
      // liegt die Mitte der Stadt in dieser Zelle? (dort kommt der Brunnen hin)
      const du = o.x - x, dv = o.z - z, mu = du * Math.cos(d) - dv * Math.sin(d), mv = du * Math.sin(d) + dv * Math.cos(d);
      zellBoden(B, E, dreh(x, z, d), x, z, cw, cl, st, art, a, b, stufe, o.gross, Math.abs(mu) < cw / 2 && Math.abs(mv) < cl / 2 ? [o.x, o.z] : null);
    };
    // Altstadt: ein Raster, kleine Blocks, Giebelhäuser
    { const d = sektorDreh(o, 99), [cw, cl, st] = Zn.zalt; zellen(o, d, rasterAchsen(o, 'alt', -1, cw, cl), x0, z0, x1, z1, baue('alt', -1, d, st)); }
    // Blockrand und Außenbezirke: je Kuchenstück ein eigenes Raster
    for (let k = 0; k < SEKTOREN; k++) {
      const d = sektorDreh(o, k);
      if (Zn.block > Zn.alt) { const [cw, cl, st] = Zn.zblock; zellen(o, d, rasterAchsen(o, 'block', k, cw, cl), x0, z0, x1, z1, baue('block', k, d, st)); }
      const [cw, cl, st] = Zn.zaussen; zellen(o, d, rasterAchsen(o, 'aussen', k, cw, cl), x0, z0, x1, z1, baue('aussen', k, d, st));
    }
    if (mitBoden) hauptstrassen(B, o, Zn, x0, z0, x1, z1);
  }
  return { stadt: E.leer ? null : E.form(), stadtBoden: B.leer ? null : B.form() };
}

// Grün in der Stadt für die Bäume (js/landschaft.js): Liegt (x, z) in einem kleinen Park oder am Rand eines Platzes?
// Gibt 'park', 'platz', 'garten', 'rest' (freie Fläche zwischen den Vierteln) oder null zurück; Wege, Spielfeld und die Mitte des Platzes bleiben frei.
// Liegt (x, z) auf einer Hauptstraße? (dieselben Linien wie in hauptstrassen)
function aufHauptstrasse(o, Zn, x, z) {
  const ab = Math.hypot(x - o.x, z - o.z), w = Math.atan2(z - o.z, x - o.x), frei = 7 + o.gross;
  for (let k = 0; k < SEKTOREN; k++) if (Math.abs(Math.sin(w - grenze(o, k, ab))) * ab < frei && Math.cos(w - grenze(o, k, ab)) > 0) return true;
  return Math.abs(ab - o.r * Zn.alt * ringMal(o, w, 1)) < frei + 4 || (Zn.block > Zn.alt && Math.abs(ab - o.r * Zn.block * ringMal(o, w, 2)) < frei + 4);
}
export function stadtGruen(x, z) {
  for (const o of ORTE) {
    if (Math.abs(x - o.x) > o.r || Math.abs(z - o.z) > o.r) continue;
    const zone = zoneVon(o, x, z); if (!zone) continue;
    const Zn = ZONEN[o.gross], k = zone === 'alt' ? -1 : sektorVon(o, x, z), d = sektorDreh(o, zone === 'alt' ? 99 : k), [cw0, cl0, st] = rasterVon(Zn, zone);
    // in welcher Zelle? (dieselbe Rechnung wie in zellen(), mit den unregelmäßigen Linien)
    const R = rasterAchsen(o, zone, k, cw0, cl0);
    const c = Math.cos(d), s = Math.sin(d), dx = x - o.x, dz = z - o.z, [u, v] = R.B.her(dx * c - dz * s, dx * s + dz * c);
    const a = R.U.index(u), b = R.V.index(v), u0 = R.U.L(a), u1 = R.U.L(a + 1), v0 = R.V.L(b), v1 = R.V.L(b + 1);
    const L = R.B.lage((u0 + u1) / 2, (v0 + v1) / 2);
    const cw = (u1 - u0) * L.su, cl = (v1 - v0) * L.sv, mu = (u0 + u1) / 2, mv = (v0 + v1) / 2, lu = (u - mu) * L.su, lv = (v - mv) * L.sv;
    const ia = (cw - st) / 2 - 2, ib = (cl - st) / 2 - 2;
    const [wu, wv] = R.B.hin(mu, mv), cx = o.x + wu * c + wv * s, cz = o.z - wu * s + wv * c;
    const art = zellArt(o, Zn, zone, k, d - L.th, a, b, cx, cz, cw, cl)?.art;
    if (!art) return aufHauptstrasse(o, Zn, x, z) ? null : 'rest';
    if (Math.abs(lu) > ia || Math.abs(lv) > ib) return null;                     // auf der Straße
    if (art === 'park') { const pu = parkWegU(a, b, ia + 2); return Math.abs(lu - pu) > PARKWEG + 1.5 && Math.abs(lv) > PARKWEG + 1.5 ? 'park' : null; }
    if (art === 'sport') return Math.abs(lu) > ia - 4 || Math.abs(lv) > ib - 4 ? 'park' : null;
    if (art === 'platz') return Math.abs(lu) > ia - 4 || Math.abs(lv) > ib - 4 ? 'platz' : null;
    // Gärten: in der Siedlung zwischen den zwei Häuserreihen, bei den Wohnzeilen zwischen den langen Häusern
    if (art === 'siedlung') return Math.abs(lv) < 4 || Math.abs(lv) > ib - 1 ? 'garten' : null;
    if (art === 'zeilen') {
      const q = zeilenQuer(a, b), L2 = q ? cw : cl, lw = q ? lu : lv, n = L2 > 100 ? 3 : 2;
      for (let m = 0; m < n; m++) if (Math.abs(lw - (-L2 / 2 + (m + 0.5) * L2 / n)) < 10) return null; return 'garten';
    }
    // Innenhof eines Blocks: Bäume (beim Hinterhaus nur in der vorderen Hälfte)
    if (art === 'alt' || art === 'block' || art === 'block2') {
      const h = hofArt(a, b), rand = art === 'alt' ? 13 : 15;
      if (!h || Math.abs(lu) > ia - rand || Math.abs(lv) > ib - rand || (h === 'haus' && lv < 2)) return null;
      return 'garten';
    }
    return null;
  }
  return null;
}

// ---------------------------------------------------------------- Wahrzeichen: stehen immer, man sieht sie schon von weitem
// Drehkörper (Turmhelm, Zwiebel, Fernsehturm, Stadion): profil = [[Halbmesser, Höhe], …] von unten nach oben, n Ecken.
// sx, sz = Ovale (Stadion). Die Flächen werden so gedreht, dass sie nach außen schauen.
function drehkoerper(E, x, y, z, profil, n, zl, farbe, sx = 1, sz = 1, innen = false) {
  const zz = zelle(zl);
  for (let k = 0; k < n; k++) {
    const a0 = k / n * Math.PI * 2, a1 = (k + 1) / n * Math.PI * 2, u0 = k / n * 4, u1 = (k + 1) / n * 4;
    for (let i = 1; i < profil.length; i++) {
      const [r0, h0] = profil[i - 1], [r1, h1] = profil[i];
      const p = (r, h, a) => [x + Math.cos(a) * r * sx, y + h, z + Math.sin(a) * r * sz];
      const A = p(r0, h0, a0), B = p(r0, h0, a1), C = p(r1, h1, a1), D = p(r1, h1, a0), vb = (profil[profil.length - 1][1] - h0) / BILD_H, vt = (profil[profil.length - 1][1] - h1) / BILD_H;
      const nn = normale(A, B, C), am = (a0 + a1) / 2, rx = Math.cos(am) * (innen ? -1 : 1), rz = Math.sin(am) * (innen ? -1 : 1);
      const aussenSicht = nn[0] * rx + nn[2] * rz + (r0 === r1 ? 0 : nn[1] * Math.sign(r0 - r1) * 0.01);
      if (Math.abs(nn[0] * rx + nn[2] * rz) < 1e-3 && Math.abs(nn[1]) > 0.99) { if (nn[1] < 0 === (r1 < r0)) E.viereck(D, C, B, A, [[u0, vt], [u1, vt], [u1, vb], [u0, vb]], zz, farbe); else E.viereck(A, B, C, D, [[u0, vb], [u1, vb], [u1, vt], [u0, vt]], zz, farbe); continue; }
      if (aussenSicht < 0) E.viereck(D, C, B, A, [[u0, vt], [u1, vt], [u1, vb], [u0, vb]], zz, farbe); else E.viereck(A, B, C, D, [[u0, vb], [u1, vb], [u1, vt], [u0, vt]], zz, farbe);
    }
  }
}
// Zwiebelturm wie in Bayern: Turmschaft, darauf Zwiebel, Laterne und Spitze
function zwiebelturm(E, x, y, z, b, h, d, o = {}) {
  haus(E, x, y, z, b, b, h, d, { og: o.og ?? Z.weiss, eg: -1, farbe: o.farbe ?? 0xf1ece0, dach: 'flach', dachFarbe: 0x666666 });
  const s = b * 0.62;
  drehkoerper(E, x, y + h, z, [[s * 0.95, 0], [s * 1.15, s * 0.5], [s * 1.05, s * 1.05], [s * 0.45, s * 1.6], [s * 0.3, s * 1.9], [s * 0.42, s * 2.2], [s * 0.38, s * 2.6], [s * 0.12, s * 3.0], [0.05, s * 3.9]], 10, o.helm ?? Z.kupfer, o.helmFarbe ?? 0xffffff);
}
function spitzturm(E, x, y, z, b, h, spitze, d, o = {}) {
  haus(E, x, y, z, b, b, h, d, { og: o.og ?? Z.weiss, eg: -1, farbe: o.farbe ?? 0xf1ece0, dach: 'flach' });
  drehkoerper(E, x, y + h, z, [[b * 0.72, 0], [0.05, spitze]], o.ecken ?? 8, o.helm ?? Z.schiefer, o.helmFarbe ?? 0xffffff);
}
// Kirche: Schiff mit Satteldach, Turm an einem Ende
function kirche(E, x, y, z, d, gross, o = {}) {
  const L = o.lang ?? 26 + gross * 10, B = o.breit ?? 13 + gross * 3, H = o.hoch ?? 10 + gross * 2.5, P = dreh(x, z, d);
  haus(E, x, y, z, B, L, H, d, { og: o.og ?? Z.weiss, eg: -1, farbe: o.farbe ?? 0xf3efe6, dach: 'sattel', dachFarbe: o.dach ?? 0xa04a32, first: B * 0.6 });
  const [tx, tz] = P(0, L / 2 + (o.turmB ?? 8) / 2 - 1), th = o.turmH ?? 26 + gross * 9;
  if (o.spitz) spitzturm(E, tx, y, tz, o.turmB ?? 8, th, th * 0.45, d, o); else zwiebelturm(E, tx, y, tz, o.turmB ?? 8, th, d, o);
  FREI.push({ x, z, r: L * 0.6 + 10 });
}
const am = (lat, lon) => { const [x, z] = ort(lat, lon); return [x, bodenHoehe(x, z) - 1, z]; };
// Eingang: ostwärts = Drehung, bei der „längs“ (v) nach Westen (+x) zeigt
const WEST = Math.PI / 2;

function muenchen(E) {
  const r = folge(4711);
  // Frauenkirche: Backstein-Halle, steiles Dach, zwei Türme mit grünen Hauben (99 m)
  { const [x, y, z] = am(48.1386, 11.5736), P = dreh(x, z, WEST);
    haus(E, x, y, z, 40, 92, 37, WEST, { og: Z.backstein, eg: -1, farbe: 0xffffff, dach: 'sattel', dachFarbe: 0x8a3a2a, first: 36 });
    for (const s of [-1, 1]) { const [tx, tz] = P(s * 11, 52); haus(E, tx, y, tz, 13, 13, 66, WEST, { og: Z.backstein, eg: -1, farbe: 0xffffff, dach: 'flach' });
      drehkoerper(E, tx, y + 66, tz, [[6.4, 0], [7.4, 4], [7.3, 12], [5.6, 21], [2.6, 28], [1.2, 31], [1.4, 32.5], [0.05, 33.5]], 12, Z.kupfer, 0xffffff); }
    FREI.push({ x, z, r: 70 }); }
  // Neues Rathaus mit Turm (85 m) und St. Peter (91 m)
  { const [x, y, z] = am(48.1374, 11.5761); haus(E, x, y, z, 62, 98, 24, 0, { og: Z.sandstein, eg: EG_ART.laden, farbe: 0xd8d2c2, dach: 'sattel', dachFarbe: 0x4f5458, dachFeld: Z.schiefer, first: 12 });
    spitzturm(E, x - 4, y, z - 20, 12, 70, 16, 0, { og: Z.sandstein, farbe: 0xd2ccbc, helm: Z.kupfer }); FREI.push({ x, z, r: 60 }); }
  { const [x, y, z] = am(48.1365, 11.5757); kirche(E, x, y, z, WEST, 2, { lang: 52, breit: 20, hoch: 18, turmB: 13, turmH: 62, helm: Z.kupfer }); }
  // Olympiaturm (291 m): Schaft, Korb mit Aussichtsplattform, Antenne
  { const [x, y, z] = am(48.1744, 11.5536);
    drehkoerper(E, x, y, z, [[9, 0], [7.5, 120], [6.2, 176]], 16, Z.weiss, 0xd3d6d8);
    drehkoerper(E, x, y + 176, z, [[6.2, 0], [19, 4], [21, 10], [21, 20], [14, 24], [3.5, 27]], 18, Z.glas, 0xd7dbde);
    drehkoerper(E, x, y + 203, z, [[3.5, 0], [2.4, 40], [1.2, 50], [0.6, 88]], 8, Z.weiss, 0xd94f3d);
    FREI.push({ x, z, r: 40 }); }
  // BMW-Vierzylinder (99 m) und die Schüssel daneben
  { const [x, y, z] = am(48.1768, 11.5592);
    for (const [u, v] of [[-13, -13], [13, -13], [13, 13], [-13, 13]]) drehkoerper(E, x + u, y, z + v, [[11, 0], [11, 99], [0.1, 99.2]], 16, Z.glas, 0xdfe5ea);
    drehkoerper(E, x + 50, y, z - 40, [[18, 0], [27, 18], [0.5, 19]], 16, Z.weiss, 0xc9ced3); FREI.push({ x, z, r: 80 }); }
  // Hochhäuser
  { const [x, y, z] = am(48.1762, 11.5308); turm(E, x, y, z, 38, 38, 146, 0.25, r, Z.glas); FREI.push({ x, z, r: 45 }); }                // Uptown
  { const [x, y, z] = am(48.1784, 11.5866); turm(E, x - 18, y, z, 28, 32, 126, 0.4, r, Z.glas); turm(E, x + 18, y, z + 8, 28, 32, 113, 0.4, r, Z.glas); FREI.push({ x, z, r: 50 }); }   // Highlight Towers
  { const [x, y, z] = am(48.1531, 11.6181); turm(E, x, y, z, 24, 44, 114, 0.6, r, Z.glasBraun); turm(E, x + 20, y, z + 14, 22, 30, 98, 0.6, r, Z.glasBraun); FREI.push({ x, z, r: 50 }); }   // HVB-Tower
  { const [x, y, z] = am(48.1520, 11.6250); turm(E, x, y, z, 30, 50, 75, 0.2, r, Z.glas); FREI.push({ x, z, r: 45 }); }                   // Arabellapark
  { const [x, y, z] = am(48.1270, 11.6100); turm(E, x, y, z, 26, 26, 68, 0, r, Z.glasBraun); FREI.push({ x, z, r: 35 }); }                // Werksviertel
  // Allianz Arena: weißes Oval aus Kissen, innen der Rasen
  { const [x, y, z] = am(48.2188, 11.6247);
    drehkoerper(E, x, y, z, [[0.86, 0], [1, 10], [1, 38], [0.9, 50], [0.66, 52]], 40, Z.weiss, 0xf2f2ef, 129, 113.5);
    drehkoerper(E, x, y, z, [[0.66, 52], [0.5, 20]], 40, Z.weiss, 0x7f8790, 129, 113.5, true);
    drehkoerper(E, x, y + 1.5, z, [[0.5, 0], [0.01, 0]], 24, Z.gras, 0xffffff, 129, 113.5);
    FREI.push({ x, z, r: 170 }); }
}
function augsburg(E) {
  const r = folge(815);
  { const [x, y, z] = am(48.3622, 10.8771); drehkoerper(E, x, y, z, [[15, 0], [15, 112], [10, 113], [10, 118], [0.8, 119], [0.6, 135]], 18, Z.platte, 0xe5e1d8); FREI.push({ x, z, r: 40 }); }   // Hotelturm
  { const [x, y, z] = am(48.3693, 10.8979); zwiebelturm(E, x, y, z, 10, 58, 0, { og: Z.sandstein, farbe: 0xf0e2c0 });
    haus(E, x + 28, y, z, 36, 50, 30, 0, { og: Z.putz, eg: EG_ART.wohn, farbe: 0xf4e6c6, dach: 'sattel', dachFarbe: 0xa5482f, first: 9 }); FREI.push({ x: x + 14, z, r: 45 }); }   // Perlachturm und Rathaus
  { const [x, y, z] = am(48.3730, 10.8960); kirche(E, x, y, z, WEST, 3, { og: Z.sandstein, farbe: 0xefe6d0, spitz: true, turmB: 11, turmH: 55 }); }   // Dom
  void r;
}
function andere(E) {
  // Rosenheim, Landshut (höchster Backstein-Kirchturm der Welt, 130 m), Freising (Dom mit zwei Türmen)
  { const [x, y, z] = am(47.8559, 12.1272); kirche(E, x, y, z, WEST, 2, { turmB: 10, turmH: 44 }); }
  { const [x, y, z] = am(48.5349, 12.1517); kirche(E, x, y, z, WEST, 3, { og: Z.backstein, farbe: 0xffffff, dach: 0x7a3a2a, lang: 78, breit: 28, hoch: 20, spitz: true, turmB: 13, turmH: 96, helm: Z.backstein }); }
  { const [x, y, z] = am(48.3995, 11.7451); const P = dreh(x, z, WEST); haus(E, x, y, z, 26, 70, 22, WEST, { og: Z.weiss, eg: -1, farbe: 0xf4efe4, dach: 'sattel', dachFarbe: 0xa04a32, first: 13 });
    for (const s of [-1, 1]) { const [tx, tz] = P(s * 7, 39); spitzturm(E, tx, y, tz, 9, 48, 18, WEST, { helm: Z.kupfer }); } FREI.push({ x, z, r: 50 }); }
}
// Brücken: Wo ein Fluss durch eine Stadt fließt, führen Brücken hinüber (in München alle 700 m, sonst je nach Größe).
// Fahrbahn aus Stein, 3 m dick, 4 m über dem Wasser, an beiden Enden ein Stück übers Ufer.
function bruecken(E) {
  for (const F of FLUESSE) for (const o of ORTE) {
    const abstand = o.gross === 3 ? 700 : o.gross === 2 ? 900 : 1300, P = F.p;
    let s = 0, naechste = abstand * 0.5;
    for (let i = 1; i < P.length - 1; i++) {
      s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      const [x, z] = P[i]; if (Math.hypot(x - o.x, z - o.z) > o.r * (o.gross === 3 ? 0.8 : 0.9)) continue;
      if (s < naechste) continue;
      naechste = s + abstand;
      const a = P[i - 1], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, qx = -(b[1] - a[1]) / l, qz = (b[0] - a[0]) / l;
      const lang = F.breit + 50, wy = Math.max(bodenHoehe(x, z), bodenHoehe(x + qx * F.breit / 2, z + qz * F.breit / 2), bodenHoehe(x - qx * F.breit / 2, z - qz * F.breit / 2)) + 1.2;
      haus(E, x, wy + 4, z, o.gross === 3 ? 22 : 14, lang, 3, Math.atan2(qx, qz), { og: Z.pflaster, eg: -1, farbe: 0xb9b3a6, dach: 'flach', dachFarbe: 0x5c5f63 });
      // Pfeiler im Wasser
      for (const t of [-0.25, 0.25]) haus(E, x + qx * F.breit * t, wy - 2, z + qz * F.breit * t, 4, 4, 6, Math.atan2(qx, qz), { og: Z.pflaster, eg: -1, farbe: 0xa8a294, dach: 'flach', dachFarbe: 0x5c5f63 });
    }
  }
}
// Für alle anderen Orte: eine Kirche in der Mitte (Zwiebel oder Spitzhelm)
const BESONDERS = ['München', 'Augsburg', 'Rosenheim', 'Landshut', 'Freising'];
let WAHR = null;
export function wahrzeichen() {
  if (WAHR) return WAHR;
  const E = new FassadenEimer();
  muenchen(E); augsburg(E); andere(E); bruecken(E);
  for (const o of ORTE) {
    if (BESONDERS.includes(o.name)) continue;
    const r = folge(Math.round(o.x + o.z)), y = bodenHoehe(o.x, o.z) - 1;
    kirche(E, o.x - 18, y, o.z + 12, r() * Math.PI * 2, o.gross, { spitz: r() < 0.3, helm: r() < 0.5 ? Z.kupfer : Z.schiefer });
  }
  WAHR = E.form();
  return WAHR;
}
// in die Szene stellen (ein Zeichenaufruf für alle Wahrzeichen zusammen)
export function baueWahrzeichen(szene) {
  const m = new THREE.Mesh(wahrzeichen(), fassadenMaterial()); m.frustumCulled = false; m.matrixAutoUpdate = false; szene.add(m); return m;
}
// Die Wahrzeichen müssen ihre Fläche frei halten, bevor die erste Stadt-Kachel gebaut wird
export const stadtBereit = () => wahrzeichen();
void FELD;
