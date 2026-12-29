// Flugsimulator – das große Cockpit der Verkehrsflugzeuge (Reiher 72, später der Jet): zwei Piloten nebeneinander, Bildschirme statt runder Uhren,
// Bedienleiste des Autopiloten unter der Scheibe, Mittelkonsole mit Schubhebeln, Schalter an der Decke, schräge Fenster rundherum.
// Alles ist aus Formen gebaut (Werkzeugkasten: js/cockpitteile.js), die Bildschirme malt js/bildschirme.js.
// Achsen: x = links, y = oben, z = vorn (Meter). Der Ursprung liegt da, wo FLUGZEUGE[art].cockpit ihn im Flugzeug hinstellt.
// baueCockpitLinie(eltern, art) hat dieselben Griffe wie baueCockpit3d: gruppe, auge, zeige(an), male(f, dt, mehr); dazu kopf = wo der Kollege sitzt.
import { TAU, clamp, leinwand, bildVon, rauschen, Eimer, lage, kiste, rolle, stabLage, platte, gitter, rundRechteck, polster, glatt, wulst, ladeTeil, einpassen, grau } from './cockpitteile.js';
import { SchirmFlaeche, fluglage, navi, triebwerk, leiste, reserve, rechner, warnungen, zustand } from './bildschirme.js';
const THREE = window.THREE;

// ---------------------------------------------------------------- Bauplan
const AUGE = [0.53, 0.78, -0.05], BODEN = -0.45, HINTEN = -1.0;
// Die Fenster: Eckpunkte unten (U) und oben (O), von der Mitte vorn nach links hinten. Rechts ist alles gespiegelt.
// Zwischen Punkt 0 und 1 liegt die Frontscheibe, zwischen 1–2 und 2–3 die Seitenfenster; dahinter ist Wand.
const U = [[0, 0.46, 1.24], [0.68, 0.46, 1.04], [1.08, 0.48, 0.38], [1.19, 0.52, -0.24], [1.22, 0.54, -0.55], [1.22, 0.54, HINTEN]];
const O = [[0, 1.14, 0.82], [0.57, 1.13, 0.72], [0.91, 1.12, 0.26], [0.99, 1.11, -0.24], [1.01, 1.11, -0.55], [1.01, 1.11, HINTEN]];
const DECKE = [[0, 1.15, 0.66], [0.37, 1.15, 0.62], [0.37, 1.18, 0.25], [0.37, 1.21, -0.24], [0.37, 1.22, -0.55], [0.37, 1.22, HINTEN]];
// Brett: Ursprung in der Mitte bei (0 | 0,20 | 0,80), oben etwas nach vorn gekippt. LIPPE = Kante des Blendschutzes (Höhe, Abstand)
const BRETT = { breit: 0.86, unten: -0.34, oben: 0.235, ort: [0, 0.20, 0.80], kipp: 0.13 }, LIPPE = { y: 0.545, z: 0.64 };
// Was je Flugzeug anders ist. schirme: [x, y, breit, hoch in Brett-Maßen, Zeichnung, Sekunden bis zum nächsten Bild]
const beide = (x, ...rest) => [[x, ...rest], [-x, ...rest]];
const BAUART = {
  reiher: {
    farbe: { brett: '#50565a', huelle: 0xaeb0ac, sitz: 0x8d98b4, dunkel: 0x2b2e33 },
    schirme: [...beide(0.655, 0.072, 0.215, 0.215, fluglage), ...beide(0.41, 0.072, 0.215, 0.215, navi, 0.1), [0, 0.072, 0.205, 0.215, triebwerk, 0.1], [0.205, 0.124, 0.092, 0.095, reserve, 0.05]], raeder: [0.205, 0.012], steuer: 'horn'
  },
  // Kranich 320: größere Bildschirme, zwei davon in der Mitte untereinander, blaugraues Brett und ein Steuerknüppel an der Seite statt einer Säule
  kranich: {
    farbe: { brett: '#46586a', huelle: 0xa9b2ba, sitz: 0x5a78b0, dunkel: 0x23303f },
    schirme: [...beide(0.662, 0.070, 0.235, 0.222, fluglage), ...beide(0.405, 0.070, 0.235, 0.222, navi, 0.1), [0, 0.086, 0.235, 0.190, triebwerk, 0.1], [0, -0.105, 0.235, 0.135, zustand, 0.3], [0.206, 0.128, 0.098, 0.090, reserve, 0.05]], raeder: [0.206, 0.012], steuer: 'knueppel', fms: [0.040, 0.585], bank: 0.375
  }
};

// ---------------------------------------------------------------- Bilder: Tafeln voller Schalter
// Ein Feld mit Rahmen, Titel und Reihen von Knöpfen. Ein paar Knöpfe leuchten.
const KNOPF = ['EIN', 'AUTO', 'AUS', 'PUMPE', 'LUFT', 'EIS', 'GEN', 'LICHT', 'TEST', 'NORM'];
function schalterFeld(g, x, y, w, h, titel, spalten, reihen, zufall) {
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x + 3, y + 3, w - 6, h - 6); g.strokeStyle = 'rgba(230,235,240,0.55)'; g.lineWidth = 2; g.strokeRect(x + 5, y + 5, w - 10, h - 10);
  g.fillStyle = '#e8ecef'; g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(titel, x + w / 2, y + 17);
  const bw = (w - 16) / spalten, bh = (h - 32) / reihen;
  for (let i = 0; i < spalten; i++) for (let j = 0; j < reihen; j++) {
    const cx = x + 8 + bw * (i + 0.5), cy = y + 27 + bh * (j + 0.5), art = zufall(), s = Math.min(bw, bh) * 0.62;
    if (art < 0.6) { g.fillStyle = '#121315'; g.fillRect(cx - s * 0.62, cy - s * 0.5, s * 1.24, s); g.fillStyle = art < 0.08 ? '#ffb43a' : art < 0.22 ? '#63d7ff' : art < 0.32 ? '#58f08c' : '#3b3f45'; g.fillRect(cx - s * 0.4, cy - s * 0.3, s * 0.8, s * 0.2); g.fillStyle = '#8d959d'; g.font = `${s * 0.26}px sans-serif`; g.fillText(KNOPF[Math.floor(art * 47) % KNOPF.length], cx, cy + s * 0.2); }
    else if (art < 0.82) { g.fillStyle = '#17181a'; g.beginPath(); g.arc(cx, cy, s * 0.46, 0, TAU); g.fill(); g.strokeStyle = '#e8ecef'; g.lineWidth = 3; const a = art * 60; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * s * 0.42, cy + Math.sin(a) * s * 0.42); g.stroke(); }
    else { g.fillStyle = '#c9ced3'; g.beginPath(); g.arc(cx, cy, s * 0.22, 0, TAU); g.fill(); g.fillStyle = '#f0f3f5'; g.fillRect(cx - s * 0.08, cy - s * 0.48, s * 0.16, s * 0.5); }
  }
}
const wuerfel = saat => () => { saat = (saat * 16807) % 2147483647; return saat / 2147483647; };
const DACH = [[['KRAFTSTOFF', 5, 2], ['HYDRAULIK', 4, 2]], [['STROM', 7, 2], ['TURBINEN', 4, 2]], [['KLIMA', 4, 2], ['KABINENDRUCK', 3, 2], ['TÜREN', 3, 2]], [['ENTEISEN', 6, 1], ['FEUERLÖSCHER', 4, 1]], [['LICHT AUSSEN', 8, 1]], [['WISCHER', 2, 1], ['ANSCHNALLEN', 3, 1], ['LICHT INNEN', 4, 1]]];
function dachBild(farbe) {
  return leinwand(768, 1024, (g, w, h) => { rauschen(g, w, h, farbe, 0.06, 9000); const z = wuerfel(77); let y = 6; const sum = DACH.reduce((s, r) => s + r[0][2] + 0.6, 0);
    for (const reihe of DACH) { const rh = (h - 12) * (reihe[0][2] + 0.6) / sum, ges = reihe.reduce((s, f) => s + f[1], 0); let x = 6; for (const [t, sp, re] of reihe) { const b = (w - 12) * sp / ges; schalterFeld(g, x, y, b, rh, t, sp, re, z); x += b; } y += rh; } });
}
const KONSOLE = [[['FUNK 1', 4, 2], ['FUNK 2', 4, 2]], [['WETTERRADAR', 4, 1], ['TRANSPONDER', 4, 1]], [['TRIMMUNG', 3, 1], ['BREMSEN', 3, 1]], [['DRUCKER', 2, 1], ['BORDTELEFON', 4, 1]]];
function konsolenBild(farbe) { return leinwand(512, 1024, (g, w, h) => { rauschen(g, w, h, farbe, 0.06, 7000); const z = wuerfel(311), rh = (h - 12) / KONSOLE.length; KONSOLE.forEach((r, j) => { let x = 6; const ges = r.reduce((s, f) => s + f[1], 0); for (const [t, sp, re] of r) { const b = (w - 12) * sp / ges; schalterFeld(g, x, 6 + j * rh, b, rh, t, sp, re, z); x += b; } }); }); }

export function baueCockpitLinie(eltern, art) {
  const A = BAUART[art], F = A.farbe, gruppe = new THREE.Group(); gruppe.visible = false; eltern.add(gruppe);
  const lam = o => new THREE.MeshLambertMaterial(o), korn = (farbe, st = 0.05, mal = 4) => bildVon(leinwand(256, 256, (g, w, h) => rauschen(g, w, h, farbe, st, 6000)), mal), beidseitig = { side: THREE.DoubleSide };
  const STOFF = {
    huelle: lam({ map: korn('#cdcfce', 0.035), color: F.huelle, emissive: 0x33343a, ...beidseitig }), decke: lam({ map: korn('#cdcfce', 0.035), color: F.huelle, emissive: 0x4a4b4e, ...beidseitig }), brett: lam({ map: korn(F.brett, 0.07, 3), emissive: 0x1a1c1e, ...beidseitig }), blende: lam({ map: korn('#1a1b1e', 0.1, 6), ...beidseitig }),
    dunkel: lam({ map: korn('#c8c8c8', 0.12, 5), color: F.dunkel, ...beidseitig }), teppich: lam({ map: korn('#3b414c', 0.35, 8), ...beidseitig }), schwarz: lam({ color: 0x17181b, ...beidseitig }), gummi: lam({ color: 0x222326 }), metall: lam({ color: 0xa9afb6 }), chrom: lam({ color: 0xd3d7dc }), weiss: lam({ color: 0xe9e7e2 }), rot: lam({ color: 0xb3241c }), fell: lam({ map: korn('#b9ad98', 0.4, 6) })
  };
  const E = {}; for (const k in STOFF) E[k] = new Eimer();
  const bm = lage(...BRETT.ort, BRETT.kipp), bl = (x, y, z = 0, rx = 0, ry = 0, rz = 0) => bm.clone().multiply(lage(x, y, z, rx, ry, rz));
  // Tafel: ein flaches Bild (w × h Meter), liegt mit der Matrix m im Raum und schaut nach −z (zum Piloten)
  const tafel = (w, h, bild, m) => { const t = new THREE.CanvasTexture(bild); t.anisotropy = 8; const n = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateY(Math.PI).applyMatrix4(m), lam({ map: t, emissive: 0x8a8a8a, emissiveMap: t })); gruppe.add(n); return n; };

  // ================================================================ 1. Fenster, Wände, Decke
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), innen = new THREE.Vector3(0, 0.75, 0);
  for (const s of [1, -1]) {
    const S = P => [P[0] * s, P[1], P[2]];
    for (let i = 0; i < 3; i++) {
      // Ein Fenster: Das Viereck aus vier Eckpunkten, darin ein Loch mit runden Ecken. ort(u, v): u von vorn nach hinten, v von unten nach oben
      const a = S(U[i]), b = S(U[i + 1]), c = S(O[i + 1]), d = S(O[i]), ort = (u, v) => mix(mix(a, b, u), mix(d, c, u), v), len = Math.hypot(b[0] - a[0], b[2] - a[2]), hoch = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
      const ru = i === 0 ? [0.018 / len, 1 - 0.038 / len] : [0.038 / len, 1 - 0.038 / len], rv = [0.03 / hoch, 1 - 0.045 / hoch], ecke = 0.075, N = 10, ring = [];
      for (const [cu, cv, w0] of [[ru[1], rv[1], 0], [ru[0], rv[1], 1], [ru[0], rv[0], 2], [ru[1], rv[0], 3]]) for (let k = 0; k <= N; k++) { const w = (w0 + k / N) * Math.PI / 2, ex = ecke / len, ey = ecke / hoch; ring.push([cu - Math.sign(cu - 0.5) * ex + Math.cos(w) * ex, cv - Math.sign(cv - 0.5) * ey + Math.sin(w) * ey]); }
      ring.push(ring[0]);
      const rand = ring.map(([u, v]) => { const du = (u - 0.5) / 0.5, dv = (v - 0.5) / 0.5, m = Math.max(Math.abs(du), Math.abs(dv)); return [0.5 + du / m * 0.5, 0.5 + dv / m * 0.5]; });      // derselbe Winkel, aber außen am Viereck
      E.huelle.dazu(gitter([ring.map(p => ort(...p)), rand.map(p => ort(...p))]));
      // Laibung (das Fenster ist dick) und Gummi am Glas
      const mitte = new THREE.Vector3(...ort(0.5, 0.5)), n = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).cross(new THREE.Vector3(...d).sub(new THREE.Vector3(...a))).normalize(); if (n.dot(mitte.clone().sub(innen)) < 0) n.negate();
      E.huelle.dazu(gitter([ring.map(p => ort(...p)), ring.map(p => ort(...p).map((v, k) => v + n.getComponent(k) * 0.04))]));
      E.gummi.dazu(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring.slice(0, -1).map(p => new THREE.Vector3(...ort(...p)).addScaledVector(n, 0.028)), true), 120, 0.007, 6, true));
    }
    // runde Leisten über den Ecken zwischen den Fenstern (hier würden sonst zwei Flächen mit einem Knick aneinanderstoßen)
    for (const i of [1, 2, 3]) { const st = stabLage(S(U[i]), S(O[i])); E.huelle.dazu(rolle(0.021, 0.021, st.l + 0.02, 14), st.m); }
    // Wand hinter dem letzten Fenster, Wand unter den Fenstern bis zum Boden, Decke mit weichem Bogen bis zum Schalterbrett
    E.huelle.dazu(gitter([[3, 4, 5].map(i => S(U[i])), [3, 4, 5].map(i => S(O[i]))]));
    E.huelle.dazu(gitter([U.map(S), U.map(p => S([p[0] * 1.02 + 0.03, 0.2, p[2]]))])); E.dunkel.dazu(gitter([U.map(p => S([p[0] * 1.02 + 0.03, 0.2, p[2]])), U.map(p => S([p[0] * 1.0 + 0.02, BODEN, p[2]]))]));
    const reihen = []; for (let k = 0; k <= 8; k++) { const t = k / 8; reihen.push(O.map((p, i) => { const q = mix(p, DECKE[i], t); q[1] += Math.sin(t * Math.PI) * 0.035; return S(q); })); } E.decke.dazu(gitter(reihen));
  }
  { const st = stabLage(U[0], O[0]); E.huelle.dazu(rolle(0.026, 0.026, st.l + 0.02, 14), st.m); }                   // Strebe in der Mitte
  // runder Rand oben entlang aller Fenster und auf der Brüstung unten
  const rundum = (P, ab = 0) => [...P.slice(1, 5).reverse().map(p => [-p[0], p[1], p[2]]), P[0], ...P.slice(1, 5)].map(p => new THREE.Vector3(p[0], p[1] + ab, p[2]));
  E.decke.dazu(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rundum(O), false, 'catmullrom', 0.15), 120, 0.024, 10)); E.dunkel.dazu(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rundum(U), false, 'catmullrom', 0.15), 120, 0.026, 10));
  // Schalter an der Decke, dahinter glatte Decke; Rückwand mit Tür; Boden
  { const a = [0, 1.148, 0.635], b = [0, 1.215, -0.30], l = Math.hypot(b[1] - a[1], b[2] - a[2]), w = Math.atan2(b[1] - a[1], a[2] - b[2]); E.dunkel.dazu(platte(rundRechteck(-0.375, -l / 2 - 0.015, 0.375, l / 2 + 0.015, 0.02), [], 0.02, 0.004), lage(0, (a[1] + b[1]) / 2 + 0.004, (a[2] + b[2]) / 2, -Math.PI / 2 + w)); tafel(0.72, l - 0.01, dachBild(F.brett), lage(0, (a[1] + b[1]) / 2 - 0.004, (a[2] + b[2]) / 2, -Math.PI / 2 + w)); }
  E.decke.dazu(gitter([[-0.4, 0.4].map(x => [x, 1.215, -0.28]), [-0.4, 0.4].map(x => [x, 1.225, HINTEN])]));
  E.huelle.dazu(gitter([[-1.35, 1.35].map(x => [x, BODEN, HINTEN]), [-1.35, 1.35].map(x => [x, 1.3, HINTEN])])); E.brett.dazu(platte(rundRechteck(-0.33, BODEN + 0.02, 0.33, 1.12, 0.05), [], 0.02, 0.004), lage(0, 0, HINTEN + 0.004)); E.metall.dazu(kiste(0.02, 0.1, 0.03), lage(0.26, 0.35, HINTEN + 0.04));
  E.teppich.dazu(gitter([[-1.25, 1.25].map(x => [x, BODEN, HINTEN]), [-1.25, 1.25].map(x => [x, BODEN, 1.0])])); E.schwarz.dazu(gitter([[-0.9, 0.9].map(x => [x, BODEN, 0.95]), [-0.62, 0.62].map(x => [x, 0.42, 1.0])]));

  // ================================================================ 2. Brett, Blendschutz, Bedienleiste
  E.brett.dazu(platte(rundRechteck(-BRETT.breit, BRETT.unten + 0.28, BRETT.breit, BRETT.oben, 0.02), [], 0.02), bl(0, 0, 0)); E.brett.dazu(platte([[-0.86, -0.07], [-0.86, -0.17], [-0.74, -0.27], [0.74, -0.27], [0.86, -0.17], [0.86, -0.07]].reverse(), [], 0.02), bl(0, 0, 0));
  for (const x of [0.29, -0.29, 0.78, -0.78]) E.schwarz.dazu(kiste(0.002, 0.30, 0.002), bl(x, 0.08, -0.001));      // Fugen
  const rahmen = ([x, y, b, h]) => { const loch = rundRechteck(-b / 2, -h / 2, b / 2, h / 2, 0.005), r = b > 0.15 ? 0.013 : 0.008; E.schwarz.dazu(platte(rundRechteck(-b / 2 - r, -h / 2 - r, b / 2 + r, h / 2 + r, 0.013), [loch.slice().reverse()], 0.012, 0.0025), bl(x, y, -0.014)); };
  A.schirme.forEach(rahmen);
  // kleine Knöpfe unter den großen Bildschirmen, Lautsprecher und Lüftung außen
  for (const [x, y, b, h] of A.schirme) if (b > 0.2 && (x || A.steuer === 'horn')) for (let i = 0; i < 7; i++) E.gummi.dazu(i === 0 || i === 6 ? rolle(0.007, 0.008, 0.012, 14).rotateX(Math.PI / 2) : kiste(0.016, 0.009, 0.006), bl(x + (i - 3) * b / 6.6, y - h / 2 - 0.028, -0.004));
  // Kante des Blendschutzes: in der Mitte gerade, außen in weitem Bogen zu den Seiten herum
  const lippe = []; for (let i = -30; i <= 30; i++) { const t = i / 30, a = Math.abs(t), k = glatt((a - 0.66) / 0.34); lippe.push([Math.sign(t) * (a * 1.08), LIPPE.y - 0.045 * k, LIPPE.z - 0.27 * k * k]); }
  const LQ = [[0.03, -0.075], [-0.004, -0.072], [-0.016, -0.05], [-0.020, -0.02], [-0.014, 0.0], [0.004, 0.010], [0.03, 0.012]];
  E.blende.dazu(gitter(lippe.map((p, i) => { const a = lippe[Math.max(0, i - 1)], b = lippe[Math.min(60, i + 1)], tx = b[0] - a[0], tz = b[2] - a[2], l = Math.hypot(tx, tz), nx = -tz / l, nz = tx / l; return LQ.map(([v, h]) => [p[0] + nx * v, p[1] + h, p[2] + nz * v]); })));
  const kanteU = t => { const a = Math.abs(t), q = a < 0.6 ? mix(U[0], U[1], a / 0.6) : mix(U[1], U[2], (a - 0.6) / 0.4); return [q[0] * Math.sign(t || 1), q[1], q[2]]; };
  E.blende.dazu(gitter(lippe.map((p, i) => { const q = kanteU(i / 30 - 1), o = [p[0], p[1] + 0.012, p[2] + 0.03], R = []; for (let m = 0; m <= 8; m++) { const k = mix(o, q, m / 8); k[1] += Math.sin(m / 8 * Math.PI) * 0.012; R.push(k); } return R; })));
  E.schwarz.dazu(gitter(lippe.filter(p => Math.abs(p[0]) < 0.9).map(p => [[p[0], p[1] - 0.074, p[2] + 0.03], [p[0], 0.425, 0.84]])));
  // Bedienleiste des Autopiloten in der Mitte und zwei kleine Tafeln für die Bildschirme vor jedem Piloten
  const LEISTE = { b: 0.56, h: 0.058, y: LIPPE.y - 0.024, z: LIPPE.z - 0.026 }; E.brett.dazu(platte(rundRechteck(-0.31, -0.036, 0.31, 0.040, 0.008), [], 0.05, 0.003), lage(0, LEISTE.y, LEISTE.z + 0.004));
  for (const x of [-0.21, -0.07, 0.07, 0.21]) E.metall.dazu(rolle(0.0095, 0.011, 0.016, 18).rotateX(Math.PI / 2), lage(x + 0.055, LEISTE.y - 0.002, LEISTE.z - 0.012));
  for (const s of [1, -1]) { E.brett.dazu(platte(rundRechteck(-0.11, -0.030, 0.11, 0.034, 0.008), [], 0.05, 0.003), lage(s * 0.50, LEISTE.y, LEISTE.z + 0.004)); for (const [x, st] of [[-0.075, 'metall'], [0, 'metall'], [0.075, 'metall']]) E[st].dazu(rolle(0.012, 0.014, 0.018, 20).rotateX(Math.PI / 2), lage(s * 0.50 + x, LEISTE.y - 0.004, LEISTE.z - 0.010)); for (const x of [-0.04, 0.04]) for (const y of [-0.012, 0.012]) E.gummi.dazu(kiste(0.018, 0.012, 0.008), lage(s * 0.50 + x, LEISTE.y + y, LEISTE.z - 0.003)); }
  // Warnlampen: rot = sofort handeln, gelb = aufpassen (dunkel, solange alles stimmt)
  const warn = []; for (const s of [1, -1]) for (const [k, farbe] of [[0, 0x4a1512], [1, 0x4a3210]]) { const m = new THREE.Mesh(kiste(0.030, 0.022, 0.008).applyMatrix4(lage(s * (0.35 + k * 0.034), LEISTE.y + 0.012, LEISTE.z - 0.002)), new THREE.MeshBasicMaterial({ color: farbe })); warn.push({ m, k }); gruppe.add(m); }

  // ================================================================ 3. Mittelkonsole, Seitenkonsolen, Sitze
  const KS = [[0.80, 0.06], [0.62, 0.04], [0.40, -0.02], [-0.42, -0.07]], KB = 0.155;      // Oberkante der Konsole von vorn nach hinten: [z, y]
  for (const s of [1, -1]) E.brett.dazu(gitter([KS.map(([z, y]) => [s * KB, y, z]), KS.map(([z]) => [s * KB, BODEN, z])])); E.brett.dazu(gitter([[-KB, KB].map(x => [x, -0.07, -0.42]), [-KB, KB].map(x => [x, BODEN, -0.42])]));
  E.brett.dazu(gitter(KS.map(([z, y]) => [-KB, -KB + 0.012, KB - 0.012, KB].map((x, i) => [x, y + (i % 3 ? 0.006 : 0), z]))));
  { const a = KS[2], b = KS[3], l = Math.hypot(a[0] - 0.12 - b[0], 0.05), z1 = a[0] - 0.13, w = Math.atan2(a[1] - b[1], a[0] - b[0]); tafel(0.285, 0.62, konsolenBild(F.brett), lage(0, -0.040, -0.08, Math.PI / 2 - w, 0, 0).multiply(lage(0, 0, 0, 0, 0, 0))); }
  // zwei Flugcomputer mit Tastatur, vorn auf der Konsole
  const FMS = [[0.076, 'l'], [-0.076, 'r']].map(([x]) => lage(x, (A.fms || [0.062])[0], (A.fms || [0, 0.685])[1], Math.PI / 2 - 0.62)); for (const m of FMS) { E.schwarz.dazu(platte(rundRechteck(-0.070, -0.085, 0.070, 0.085, 0.008), [], 0.02, 0.003), m); for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) E.dunkel.dazu(kiste(0.013, 0.009, 0.005), m.clone().multiply(lage((i - 3) * 0.0175, -0.022 - j * 0.0145, -0.004))); }
  for (const s of [1, -1]) {
    // Seitenkonsole mit Ablage, Handrad für das Bugrad, Lampe, Luftdüse
    E.brett.dazu(gitter([[0.86, 0.60, 0.2, -0.3, HINTEN].map(z => [s * 0.84, BODEN, z]), [0.86, 0.60, 0.2, -0.3, HINTEN].map(z => [s * 0.85, 0.16, z]), [0.86, 0.60, 0.2, -0.3, HINTEN].map(z => [s * 0.865, 0.185, z]), [0.86, 0.60, 0.2, -0.3, HINTEN].map(z => [s * 1.26, 0.205, z])]));
    E.schwarz.dazu(new THREE.TorusGeometry(0.052, 0.009, 8, 28), lage(s * 0.93, 0.235, 0.40, Math.PI / 2 - 0.5)); E.schwarz.dazu(rolle(0.013, 0.02, 0.05, 14), lage(s * 0.93, 0.21, 0.40)); E.schwarz.dazu(rolle(0.008, 0.008, 0.095, 8).rotateZ(Math.PI / 2), lage(s * 0.93, 0.235, 0.40));
    E.dunkel.dazu(polster(-0.12, -0.02, 0.12, 0.02, 0.16, 0.012), lage(s * 1.0, 0.215, 0.02)); E.metall.dazu(rolle(0.028, 0.032, 0.02, 20), lage(s * 1.03, 0.212, 0.24)); E.schwarz.dazu(new THREE.SphereGeometry(0.022, 14, 10), lage(s * 1.03, 0.222, 0.24));
    const hals = new THREE.CatmullRomCurve3([[1.14, 0.21, 0.30], [1.13, 0.36, 0.31], [1.08, 0.42, 0.29], [1.03, 0.40, 0.26]].map(p => new THREE.Vector3(p[0] * s, p[1], p[2]))); E.schwarz.dazu(new THREE.TubeGeometry(hals, 20, 0.006, 6)); E.schwarz.dazu(rolle(0.012, 0.02, 0.04, 12), lage(s * 1.03, 0.39, 0.26));
    // Sitz: Sockel und Schienen; das fertige Modell kommt dazu, sobald es geladen ist. Schaffell-Bezug auf der Lehne
    E.schwarz.dazu(kiste(0.34, 0.16, 0.36), lage(s * AUGE[0], BODEN + 0.08, -0.10)); for (const d of [-0.13, 0.13]) E.metall.dazu(kiste(0.03, 0.015, 1.0), lage(s * AUGE[0] + d, BODEN + 0.008, -0.05));
    for (const d of [-0.27, 0.27]) { E.dunkel.dazu(polster(-0.20, -0.022, 0.16, 0.022, 0.06, 0.012), lage(s * AUGE[0] + d, 0.13, -0.10)); E.schwarz.dazu(kiste(0.025, 0.22, 0.05), lage(s * AUGE[0] + d, 0.02, -0.22)); }
    // Karten-Halter und Sonnenblende am Seitenfenster
    E.metall.dazu(rolle(0.004, 0.004, 0.5, 8).rotateX(Math.PI / 2), lage(s * 0.945, 1.075, 0.0));
  }
  ladeTeil('sitz').then(m => { if (!m) return; const stoff = m.stoff.clone(); stoff.map = grau(m.stoff.map); stoff.color.set(F.sitz); for (const s of [1, -1]) gruppe.add(einpassen({ form: m.form, stoff }, 0, { breit: 0.49, x: s * AUGE[0], unten: BODEN + 0.13, hinten: AUGE[2] - 0.30 })); });
  for (const k in E) if (E[k].teile.length) gruppe.add(new THREE.Mesh(E[k].form(), STOFF[k]));

  // ================================================================ 4. Bildschirme: alle auf einer Malfläche. Links und rechts zeigen dasselbe Bild.
  const EINMAL = [], WO = [], schirm = (male, b, h, jede, m) => { let i = EINMAL.findIndex(e => e.male === male && e.b === b); if (i < 0) i = EINMAL.push({ male, b, w: Math.round(b * 1500), h: Math.round(h * 1500), jede }) - 1; WO.push([i, b, h, m]); };
  for (const [x, y, b, h, male, jede] of A.schirme) schirm(male, b, h, jede, bl(x, y, -0.004)); schirm(leiste, LEISTE.b, LEISTE.h, 0.1, lage(0, LEISTE.y, LEISTE.z)); for (const m of FMS) schirm(rechner, 0.118, 0.082, 0.5, m.clone().multiply(lage(0, 0.036, -0.004)));
  const flaeche = new SchirmFlaeche(EINMAL), tex = new THREE.CanvasTexture(flaeche.bild); tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; tex.anisotropy = 8;
  { const T = new Eimer(); for (const [i, b, h, m] of WO) { const [zx, zy, zw, zh] = flaeche.zellen[i], p = new THREE.PlaneGeometry(b, h), uv = p.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, (zx + uv.getX(k) * zw) / flaeche.w, 1 - (zy + (1 - uv.getY(k)) * zh) / flaeche.h); T.dazu(p.rotateY(Math.PI), m); }
    const n = new THREE.Mesh(T.form(), new THREE.MeshBasicMaterial({ map: tex, transparent: true })); n.renderOrder = 55; gruppe.add(n); }

  // ================================================================ 5. Was sich bewegt
  const teil = (geo, stoff, e = gruppe) => { const m = new THREE.Mesh(geo, STOFF[stoff]); e.add(m); return m; };
  // Hebel auf der Konsole: Schub (groß, einer je Turbine), dahinter Klappen rechts und Störklappen links
  const hebelBank = new THREE.Group(); hebelBank.position.set(0, -0.005, A.bank || 0.44); gruppe.add(hebelBank); teil(polster(-0.10, -0.06, 0.09, 0.035, 0.27, 0.02), 'dunkel', hebelBank);
  const hebel = (x, hoch, griff, stoff) => { const g = new THREE.Group(); g.position.set(x, -0.03, 0); hebelBank.add(g); teil(kiste(0.007, hoch, 0.02).translate(0, hoch / 2, 0), 'metall', g); teil(griff.translate(0, hoch, 0), stoff, g); return g; };
  const schub = [0.026, -0.026].map(x => hebel(x, 0.15, polster(-0.018, -0.016, 0.018, 0.016, 0.040, 0.008), 'schwarz')), klappe = hebel(-0.095, 0.11, kiste(0.036, 0.014, 0.022), 'weiss'), stoer = hebel(0.095, 0.10, rolle(0.012, 0.012, 0.03, 12).rotateZ(Math.PI / 2), 'metall');
  const trimm = [1, -1].map(s => { const r = teil(rolle(0.095, 0.095, 0.014, 32).rotateZ(Math.PI / 2), 'schwarz'); r.position.set(s * (KB + 0.010), -0.06, 0.42); teil(kiste(0.016, 0.03, 0.012).translate(0, 0.075, 0), 'weiss', r); return r; });
  // Fahrwerk-Hebel mit Rad als Griff und drei Lampen
  const rad = new THREE.Group(); rad.applyMatrix4(bl(A.raeder[0], A.raeder[1], 0)); gruppe.add(rad); teil(kiste(0.085, 0.10, 0.006), 'schwarz', rad); const radHebel = new THREE.Group(); rad.add(radHebel); teil(kiste(0.008, 0.008, 0.05).translate(0, 0, -0.025), 'chrom', radHebel); teil(rolle(0.015, 0.015, 0.012, 18).rotateZ(Math.PI / 2).translate(0, 0, -0.052), 'weiss', radHebel);
  const lampen = [[0, 0.040], [0.024, 0.024], [-0.024, 0.024]].map(([x, y]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 12, 8), new THREE.MeshBasicMaterial({ color: 0x22262a })); m.position.set(x, y, -0.004); m.renderOrder = 56; rad.add(m); return m; });
  // Steuerhörner: Säule vom Boden, kippt beim Ziehen, das Horn dreht
  const hoerner = A.steuer === 'horn' ? [1, -1].map(s => {
    const saeule = new THREE.Group(); saeule.position.set(s * AUGE[0], BODEN, 0.62); gruppe.add(saeule); const st = stabLage([0, 0, 0], [0, 0.52, -0.13]); teil(rolle(0.022, 0.032, st.l, 18).applyMatrix4(st.m), 'dunkel', saeule); teil(rolle(0.05, 0.065, 0.05, 20).translate(0, 0.025, 0), 'schwarz', saeule);
    const horn = new THREE.Group(); horn.position.set(0, 0.54, -0.15); horn.rotation.x = 0.25; saeule.add(horn); teil(polster(-0.03, -0.035, 0.025, 0.035, 0.12, 0.012), 'schwarz', horn); teil(kiste(0.07, 0.03, 0.004).translate(0, 0, -0.032), 'metall', horn);
    for (const d of [1, -1]) { teil(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.04, 0, 0], [0.10, -0.022, 0], [0.145, 0, 0], [0.160, 0.05, -0.005], [0.150, 0.105, -0.012]].map(([a, b, c]) => new THREE.Vector3(d * a, b, c))), 24, 0.016, 12), 'schwarz', horn); teil(new THREE.SphereGeometry(0.018, 12, 10).translate(d * 0.150, 0.107, -0.012), 'schwarz', horn); teil(rolle(0.005, 0.005, 0.01, 8).rotateX(Math.PI / 2).translate(d * 0.152, 0.095, -0.03), d > 0 ? 'rot' : 'metall', horn); }
    return { saeule, horn };
  }) : [];
  // Steuerknüppel auf der Seitenkonsole (wie bei einem Computerspiel), daneben ein ausklappbarer Tisch
  const knueppel = A.steuer === 'knueppel' ? [1, -1].map(s => {
    const g = new THREE.Group(); g.position.set(s * 0.955, 0.205, 0.33); gruppe.add(g); teil(rolle(0.042, 0.055, 0.03, 22), 'schwarz', g); const k = new THREE.Group(); k.position.y = 0.02; g.add(k);
    teil(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.05, -0.004], [0, 0.10, 0.006], [0, 0.145, 0.026]].map(p => new THREE.Vector3(...p))), 18, 0.019, 12), 'schwarz', k); teil(new THREE.SphereGeometry(0.024, 14, 10).scale(1, 1.1, 1.25).translate(0, 0.150, 0.030), 'schwarz', k); teil(rolle(0.007, 0.007, 0.01, 10).translate(s * -0.010, 0.177, 0.026), 'rot', k);
    const tisch = teil(polster(-0.15, -0.008, 0.13, 0.008, 0.38, 0.006), 'dunkel'); tisch.position.set(s * AUGE[0], -0.03, 0.44); return k;
  }) : [];
  const pedale = []; for (const x of [AUGE[0], -AUGE[0]]) for (const s of [1, -1]) { const p = new THREE.Group(); p.position.set(x + s * 0.11, BODEN + 0.02, 0.80); gruppe.add(p); teil(kiste(0.095, 0.15, 0.014).translate(0, 0.10, 0).rotateX(-0.4), 'metall', p); for (const h of [0.05, 0.085, 0.12, 0.155]) teil(kiste(0.085, 0.009, 0.008).translate(0, h, -0.010).rotateX(-0.4), 'gummi', p); teil(kiste(0.02, 0.2, 0.02).translate(0, 0.05, 0.06), 'schwarz', p); pedale.push({ p, seite: s }); }

  const C = { gruppe, da: true, auge: AUGE, kopf: [-AUGE[0] - 0.01, AUGE[1] - 0.135, AUGE[2] - 0.09], zeige: an => { gruppe.visible = an; }, ort: () => [] };
  C.male = (f, dt, mehr) => {
    if (!gruppe.visible) return; const R = f.ruder || { hoehe: 0, quer: 0, seite: 0 };
    for (const h of hoerner) { h.saeule.rotation.x = -0.14 * clamp(R.hoehe, -1, 1); h.horn.rotation.z = clamp(R.quer, -1, 1) * 0.8; } for (const k of knueppel) { k.rotation.x = -0.3 * clamp(R.hoehe, -1, 1); k.rotation.z = 0.3 * clamp(R.quer, -1, 1); } for (const { p, seite } of pedale) p.position.z = 0.80 - seite * clamp(R.seite, -1, 1) * 0.05 + (f.bremse || 0) * 0.02;
    schub.forEach((g, i) => { g.rotation.x = -0.6 + 1.05 * clamp(f.gas, 0, 1) - (f.segel && f.segel[i] ? 0.25 : 0); }); klappe.rotation.x = 0.4 - 0.85 * clamp(f.klappen, 0, 1); stoer.rotation.x = f.stoer ? -0.4 : 0.35; for (const r of trimm) r.rotation.x = (f.trimm || 0) * 8;
    radHebel.position.y = f.fahrwerkRaus ? -0.032 : -0.004; const farbe = f.fahrwerk > 0.98 ? 0x35e05a : f.fahrwerk < 0.02 ? 0x22262a : 0xf0b020; for (const m of lampen) m.material.color.setHex(farbe);
    { const W = warnungen(f), blink = (C.uhr = (C.uhr || 0) + dt) % 0.8 < 0.5; for (const { m, k } of warn) m.material.color.setHex(W.some(w => w[1] === (k ? '#ffd23a' : '#ff4136')) && blink ? (k ? 0xffb020 : 0xff2a1a) : k ? 0x4a3210 : 0x4a1512); }
    if (mehr && mehr.hoch && flaeche.groesse(mehr.hoch / 1.116 / 0.86 / 1500 * 1.1)) tex.dispose(); if (flaeche.male(f, dt, mehr)) tex.needsUpdate = true;
  };
  return C;
}
