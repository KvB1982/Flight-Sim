// Flugsimulator – Werkzeugkasten für Flugzeuge aus Formen.
//
// Ein Flugzeug besteht hier aus „Teilen“. Ein Teil ist ein Netz aus Punkten: Reihen hintereinander (zum Beispiel Querschnitte
// des Rumpfs von hinten nach vorn) und in jeder Reihe gleich viele Punkte (einmal um den Querschnitt herum). Benachbarte Punkte
// werden zu Dreiecken verbunden. Vorbild: der Rumpf des Rennwagens im Schwester-Spiel Rennspiel (js/autobau.js: `rumpf`).
//
// Alle Teile eines Flugzeugs benutzen EIN Bild (die Lackierung, siehe lackBild): Der Rumpf wird wie eine Zeichnung von der
// Seite bemalt (Fenster, Streifen, Kennzeichen), alles Einfarbige nimmt sich ein Farbfeld unten im Bild. Darum kann man ein
// ganzes Flugzeug zu EINER Form verschmelzen (abgestellte Flugzeuge auf dem Vorfeld = ein Zeichenaufruf).
//
// Achsen wie in der Physik: x = zur linken Fläche, y = oben, z = vorn.
const THREE = window.THREE;

// ---------------------------------------------------------------- Das Bild der Lackierung
// 1024 × 1024 Bildpunkte:
//   oben       Rumpf von links gesehen (Reihen 0 bis 255) und von rechts (256 bis 511)
//   darunter   Seitenflosse links (512 bis 767, linke Hälfte) und rechts (rechte Hälfte)
//   ganz unten 16 Farbfelder für alles Einfarbige (Reihen 768 bis 1023, 8 × 2 Felder)
export const BILD = 1024;
export const FARBEN = ['grund', 'zweit', 'dritt', 'schwarz', 'grau', 'metall', 'reifen', 'glas', 'innen', 'sitz', 'rot', 'gruen', 'weissLicht', 'gelb', 'dunkelgrau', 'spitze'];
const FELD_W = BILD / 8, FELD_H = 128, FELD_Y = 768;
// Bild-Stelle (u, v) mitten in einem Farbfeld. v = 1 ist die oberste Bildzeile (three.js dreht das Bild beim Laden um).
export function feld(name) {
  const i = FARBEN.indexOf(name), x = (i % 8 + 0.5) * FELD_W, y = FELD_Y + (Math.floor(i / 8) + 0.5) * FELD_H;
  return [x / BILD, 1 - y / BILD];
}

// Eine Seitenansicht im Bild: Rechteck im Bild (x0, y0, b, h in Bildpunkten) für den Bereich z0…z1 und y0…y1 in Metern
export class Ansicht {
  constructor(px, py, pb, ph, z0, z1, y0, y1) { Object.assign(this, { px, py, pb, ph, z0, z1, y0, y1 }); }
  // Ort am Flugzeug → Bild-Stelle (u, v)
  uv(z, y) {
    const x = this.px + (z - this.z0) / (this.z1 - this.z0) * this.pb, r = this.py + (this.y1 - y) / (this.y1 - this.y0) * this.ph;
    return [x / BILD, 1 - r / BILD];
  }
  // Zum Malen: Meter → Bildpunkte (z nach rechts, y nach oben)
  X(z) { return this.px + (z - this.z0) / (this.z1 - this.z0) * this.pb; }
  Y(y) { return this.py + (this.y1 - y) / (this.y1 - this.y0) * this.ph; }
  get mx() { return this.pb / (this.z1 - this.z0); }
}

// ---------------------------------------------------------------- Ein Teil: Punkte, Richtungen, Bild-Stellen, Dreiecke
export class Teil {
  constructor() { this.p = []; this.n = []; this.uv = []; this.i = []; }
  get ecken() { return this.p.length / 3; }
  // Netz aus Reihen R (jede Reihe: Liste von [x, y, z]). ring = die Punkte jeder Reihe laufen einmal ganz herum.
  // uvVon(punkt, normale, reihe, spalte) gibt die Bild-Stelle. Die Richtungen (Normalen) werden aus den Nachbarn gerechnet,
  // so bleibt die Form weich, auch über die Naht hinweg. Zeigen sie nach innen, wird alles umgedreht.
  netz(R, uvVon, ring = true) {
    const S = R.length, M = R[0].length, v0 = this.ecken;
    const P = (i, j) => R[Math.max(0, Math.min(S - 1, i))][ring ? (j + M) % M : Math.max(0, Math.min(M - 1, j))];
    // Mitte jeder Reihe, um innen und außen zu erkennen
    const mitte = R.map(r => r.reduce((a, q) => [a[0] + q[0] / M, a[1] + q[1] / M, a[2] + q[2] / M], [0, 0, 0]));
    const N = [];
    let aussen = 0;
    for (let i = 0; i < S; i++) for (let j = 0; j < M; j++) {
      const a = P(i, j - 1), b = P(i, j + 1), c = P(i - 1, j), d = P(i + 1, j);
      const sx = b[0] - a[0], sy = b[1] - a[1], sz = b[2] - a[2], rx = d[0] - c[0], ry = d[1] - c[1], rz = d[2] - c[2];
      let nx = sy * rz - sz * ry, ny = sz * rx - sx * rz, nz = sx * ry - sy * rx;
      const l = Math.hypot(nx, ny, nz);
      if (l < 1e-9) { const q = R[i][j], m = mitte[i]; nx = q[0] - m[0]; ny = q[1] - m[1]; nz = q[2] - m[2]; } else { nx /= l; ny /= l; nz /= l; }
      const q = R[i][j], m = mitte[i]; aussen += nx * (q[0] - m[0]) + ny * (q[1] - m[1]) + nz * (q[2] - m[2]);
      N.push([nx, ny, nz]);
    }
    const um = aussen < 0 ? -1 : 1;
    // Bei einem Ring bekommt die erste Spalte am Ende noch einmal einen Punkt (gleicher Ort, gleiche Richtung, eigene Bild-Stelle)
    const MM = ring ? M + 1 : M;
    for (let i = 0; i < S; i++) for (let jj = 0; jj < MM; jj++) {
      const j = jj % M, q = R[i][j], n = N[i * M + j].map(c => c * um);
      this.p.push(...q); this.n.push(...n); this.uv.push(...uvVon(q, n, i, jj));
    }
    for (let i = 0; i < S - 1; i++) for (let j = 0; j < MM - 1; j++) {
      const a = v0 + i * MM + j, b = a + 1, c = a + MM, d = c + 1;
      if (um > 0) this.i.push(a, b, c, b, d, c); else this.i.push(a, c, b, b, c, d);
    }
    return this;
  }
  // Eine Kiste (eckig, jede Seite mit eigener Richtung): Mitte, halbe Maße, ein Farbfeld
  kiste(mx, my, mz, hx, hy, hz, farbe, drehX = 0) {
    const uv = feld(farbe), c = Math.cos(drehX), s = Math.sin(drehX);
    const d = (x, y, z) => [mx + x, my + y * c - z * s, mz + y * s + z * c];
    const seiten = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
    for (const [n, a, b] of seiten) {
      const v0 = this.ecken, H = [hx, hy, hz], m = k => n[k] * H[k];
      for (const [sa, sb] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const p = [0, 1, 2].map(k => m(k) + a[k] * sa * H[k] + b[k] * sb * H[k]);
        this.p.push(...d(p[0], p[1], p[2])); const nn = d(n[0], n[1], n[2]); this.n.push(nn[0] - mx, nn[1] - my, nn[2] - mz); this.uv.push(...uv);
      }
      // Reihenfolge so, dass die Seite nach außen schaut (a × b = n)
      this.i.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3);
    }
    return this;
  }
  // Ein anderes Teil dazunehmen, verschoben und gedreht (m = THREE.Matrix4 oder nichts)
  dazu(t, m) {
    const v0 = this.ecken, V = new THREE.Vector3(), N3 = new THREE.Matrix3();
    if (m) N3.getNormalMatrix(m);
    for (let k = 0; k < t.p.length; k += 3) {
      V.set(t.p[k], t.p[k + 1], t.p[k + 2]); if (m) V.applyMatrix4(m); this.p.push(V.x, V.y, V.z);
      V.set(t.n[k], t.n[k + 1], t.n[k + 2]); if (m) V.applyMatrix3(N3).normalize(); this.n.push(V.x, V.y, V.z);
    }
    this.uv.push(...t.uv); for (const i of t.i) this.i.push(v0 + i);
    return this;
  }
  // Ein Deckel über eine Reihe (offenes Ende einer Fläche): von beiden Seiten sichtbar
  kappe(reihe, farbe = 'grund') {
    const uv = feld(farbe), M = reihe.length, c = [0, 1, 2].map(k => reihe.reduce((a, q) => a + q[k], 0) / M);
    let N = [0, 0, 0];
    for (let k = 0; k < M; k++) {
      const a = reihe[k], b = reihe[(k + 1) % M], u = [0, 1, 2].map(i => a[i] - c[i]), v = [0, 1, 2].map(i => b[i] - c[i]);
      N = [N[0] + u[1] * v[2] - u[2] * v[1], N[1] + u[2] * v[0] - u[0] * v[2], N[2] + u[0] * v[1] - u[1] * v[0]];
    }
    const l = Math.hypot(...N) || 1; N = N.map(x => x / l);
    for (const seite of [1, -1]) {
      const v0 = this.ecken;
      for (const q of [c, ...reihe]) { this.p.push(...q); this.n.push(...N.map(x => x * seite)); this.uv.push(...uv); }
      for (let k = 0; k < M; k++) { const a = v0 + 1 + k, b = v0 + 1 + (k + 1) % M; if (seite > 0) this.i.push(v0, a, b); else this.i.push(v0, b, a); }
    }
    return this;
  }
  form() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.ecken > 65000 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    g.computeBoundingSphere(); return g;
  }
}
// Alles in einem Farbfeld
export const einfarbig = name => { const uv = feld(name); return () => uv; };

// ---------------------------------------------------------------- Rumpf aus Querschnitten
// schnitte: [z, halbe Breite, Oberkante y, Unterkante y, (rund oben), (rund unten)]. rund 2 = Ellipse, größer = eckiger.
// Die Seiten bekommen ihre Bild-Stelle aus der Seitenansicht (links / rechts), oben und unten liegt die Naht genau in der Mitte.
export function rumpf(schnitte, links, rechts, M = 28) {
  const T = new Teil(), R = [];
  for (const [z, w, yo, yu, ro = 2.4, ru = 2.4] of schnitte) {
    const ym = (yo + yu) / 2, h = (yo - yu) / 2, reihe = [];
    for (let k = 0; k < M; k++) {
      // k = 0: Mitte oben, dann über die linke Seite nach unten und über die rechte wieder hinauf
      const t = Math.PI / 2 + k / M * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), r = s >= 0 ? ro : ru;
      const px = Math.sign(c) * Math.pow(Math.abs(c), 2 / r) * w, py = Math.sign(s) * Math.pow(Math.abs(s), 2 / r);
      // oben und unten verschieden hoch: die obere Hälfte geht bis yo, die untere bis yu
      reihe.push([px, py >= 0 ? ym + py * h : ym + py * h, z]);
    }
    R.push(reihe);
  }
  // Spalte jj: 0…M/2 rechte Seite (x ≤ 0), M/2…M linke Seite. Spalte M ist die Naht oben (zweimal da).
  return T.netz(R, (q, n, i, jj) => (jj <= M / 2 ? rechts : links).uv(q[2], q[1]), true);
}

// ---------------------------------------------------------------- Flügelprofil (NACA 4 Ziffern)
// x = Stelle auf der Profilsehne (0 = Nase, 1 = Hinterkante). Gibt [oben, unten] als Höhe über der Sehne (Anteil der Tiefe).
export function profil(x, dicke = 0.12, woelb = 0.02, wo = 0.4) {
  const yt = 5 * dicke * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
  const yc = woelb ? (x < wo ? woelb / (wo * wo) * (2 * wo * x - x * x) : woelb / ((1 - wo) ** 2) * (1 - 2 * wo + 2 * wo * x - x * x)) : 0;
  return [yc + yt, yc - yt];
}
// Eine Fläche (Flügel, Leitwerk, Klappe): stationen = [{ s, nase, tiefe, hoch, dicke?, woelb?, farbe? }] entlang der Achse `achse`.
// s = Ort entlang der Spannweite, nase = z der Vorderkante, hoch = Lage der Sehne quer dazu.
// von, bis = welches Stück der Sehne (0 = Nase, 1 = Hinterkante). Für eine Klappe z. B. 0.72 … 1.
// achse 'x' = waagerecht (Flügel, Höhenleitwerk): hoch ist y. achse 'y' = senkrecht (Seitenleitwerk): hoch ist x.
// farbeVon(station, oben) = Farbfeld; ansicht = Seitenansicht für senkrechte Flächen (dann wird die Fläche bemalt).
export function flaeche(stationen, o = {}) {
  const { von = 0, bis = 1, achse = 'x', N = 11, ansichtL, ansichtR, kappen } = o, R = [], farben = [];
  // Stellen auf der Sehne; eine Station darf eigene Grenzen haben (st.von, st.bis), z. B. wenn das Ruder schräg angeschlagen ist
  const stellen = (a, b) => { const xs = []; for (let k = 0; k <= N; k++) { const t = k / N; xs.push(a + (b - a) * (a === 0 ? (1 - Math.cos(t * Math.PI / 2)) : t)); } return xs; };
  for (const st of stationen) {
    const reihe = [], dicke = st.dicke ?? 0.12, woelb = st.woelb ?? 0, xs = stellen(st.von ?? von, st.bis ?? bis);
    // erst oben von hinten nach vorn, dann unten von vorn nach hinten (ein geschlossener Ring um das Profil)
    const um = [...xs.map(x => [x, 0]).reverse(), ...xs.slice(1).map(x => [x, 1])];
    for (const [x, u] of um) {
      const pr = profil(Math.max(0, Math.min(1, x)), dicke, woelb), q = pr[u] * st.tiefe * (st.flach ?? 1), z = st.nase - x * st.tiefe;
      reihe.push(achse === 'x' ? [st.s, st.hoch + q, z] : [st.hoch + q, st.s, z]);
    }
    // ganz hinten oben und unten fallen bei einer vollen Fläche zusammen: ein winziges Stück auseinander, damit die Richtung stimmt
    R.push(reihe); farben.push(st.farbe || 'grund');
  }
  const T = new Teil();
  const M = R[0].length;
  T.netz(R, (q, n, i, jj) => {
    if (achse === 'y' && ansichtL) return (n[0] >= 0 ? ansichtL : ansichtR).uv(q[2], q[1]);
    const f = farben[i]; return feld(typeof f === 'function' ? f(jj < M / 2) : f);
  }, true);
  // offene Enden zumachen (z. B. dort, wo eine Klappe aufhört)
  if (kappen) { const f = typeof farben[0] === 'string' ? farben[0] : 'grund'; T.kappe(R[0], f); T.kappe(R[R.length - 1], f); }
  return T;
}
// Stationen mit runder Spitze: am Ende wird die Fläche über `rund` Meter schmaler und dünner (wie ein halber Kreis)
export function spitze(st, rund, schritte = 4, richtung = 1) {
  const aus = [];
  for (let k = 1; k <= schritte; k++) {
    const t = k / schritte, w = Math.sqrt(Math.max(0, 1 - t * t)), mitteZ = st.nase - st.tiefe * 0.45;
    aus.push({ ...st, s: st.s + richtung * rund * t, tiefe: st.tiefe * Math.max(0.04, w), nase: mitteZ + st.tiefe * 0.45 * Math.max(0.04, w), flach: Math.max(0.05, w) });
  }
  return aus;
}

// ---------------------------------------------------------------- Drehkörper (Rad, Spinner): profil = [[r, z], …] um die z-Achse
export function dreh(profilRZ, farbeVon, M = 20) {
  const R = profilRZ.map(([r, z]) => { const reihe = []; for (let k = 0; k < M; k++) { const t = k / M * Math.PI * 2; reihe.push([Math.cos(t) * r, Math.sin(t) * r, z]); } return reihe; });
  return new Teil().netz(R, (q, n, i) => feld(typeof farbeVon === 'function' ? farbeVon(i) : farbeVon), true);
}
// Stange mit ovalem Querschnitt von a nach b (Strebe). breit = quer zur Flugrichtung, tief = in Flugrichtung
export function strebe(a, b, breit, tief, farbe, M = 8) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A).normalize();
  const vorn = new THREE.Vector3(0, 0, 1), q = vorn.clone().sub(d.clone().multiplyScalar(vorn.dot(d))).normalize(), s = new THREE.Vector3().crossVectors(d, q);
  const R = [A, B].map(P => { const reihe = []; for (let k = 0; k < M; k++) { const t = k / M * Math.PI * 2; reihe.push(P.clone().addScaledVector(q, Math.cos(t) * tief).addScaledVector(s, Math.sin(t) * breit).toArray()); } return reihe; });
  return new Teil().netz(R, einfarbig(farbe), true);
}

// ---------------------------------------------------------------- Malen
export function leinwand() { const c = document.createElement('canvas'); c.width = c.height = BILD; return c; }
export function farbFelder(k, farben) {
  FARBEN.forEach((name, i) => { k.fillStyle = farben[name] || '#ff00ff'; k.fillRect((i % 8) * FELD_W, FELD_Y + Math.floor(i / 8) * FELD_H, FELD_W, FELD_H); });
}
// Text auf eine Seite schreiben. Auf der linken Seite schaut man von links auf das Flugzeug: Die Nase zeigt nach links,
// im Bild liegt sie aber rechts – also spiegeln.
export function schrift(k, A, links, text, z, y, hoehe, farbe, schrift = 'bold', breitMal = 1) {
  k.save(); k.translate(A.X(z), A.Y(y)); if (links) k.scale(-1, 1);
  const px = hoehe * (A.ph / (A.y1 - A.y0));
  k.scale(breitMal * A.mx / (A.ph / (A.y1 - A.y0)), 1);
  k.font = `${schrift} ${Math.round(px)}px sans-serif`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = farbe; k.fillText(text, 0, 0);
  k.restore();
}
// Vieleck in Metern [[z, y], …]
export function vieleck(k, A, pts, farbe) { k.fillStyle = farbe; k.beginPath(); pts.forEach(([z, y], i) => i ? k.lineTo(A.X(z), A.Y(y)) : k.moveTo(A.X(z), A.Y(y))); k.closePath(); k.fill(); }
// Fensterglas mit Spiegelung
export function glasMalen(k, A, pts, rahmen = '#2a2f36') {
  k.save();
  k.beginPath(); pts.forEach(([z, y], i) => i ? k.lineTo(A.X(z), A.Y(y)) : k.moveTo(A.X(z), A.Y(y))); k.closePath();
  k.lineWidth = 5; k.strokeStyle = rahmen; k.stroke(); k.clip();
  const ys = pts.map(p => A.Y(p[1])), zs = pts.map(p => A.X(p[0]));
  const g = k.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys));
  g.addColorStop(0, '#9fb7c9'); g.addColorStop(0.35, '#4d6a82'); g.addColorStop(0.6, '#24384a'); g.addColorStop(1, '#1a2733');
  k.fillStyle = g; k.fillRect(Math.min(...zs) - 5, Math.min(...ys) - 5, Math.max(...zs) - Math.min(...zs) + 10, Math.max(...ys) - Math.min(...ys) + 10);
  // schräger heller Streifen = Spiegelung des Himmels
  k.globalAlpha = 0.25; k.fillStyle = '#ffffff';
  const x0 = Math.min(...zs), b = Math.max(...zs) - x0, y0 = Math.min(...ys), h = Math.max(...ys) - y0;
  k.beginPath(); k.moveTo(x0 + b * 0.25, y0 - 5); k.lineTo(x0 + b * 0.42, y0 - 5); k.lineTo(x0 + b * 0.22, y0 + h + 5); k.lineTo(x0 + b * 0.05, y0 + h + 5); k.fill();
  k.restore();
}
// Bild zur Lackierung machen
export function lackMaterial(canvas) {
  const t = new THREE.CanvasTexture(canvas); t.anisotropy = 8;
  // Ein Teil des Lacks leuchtet ein wenig selbst: Im Schatten (unter dem Flügel) wird er sonst grün vom Gras-Licht
  return new THREE.MeshPhongMaterial({ map: t, shininess: 55, specular: 0x3a3a3a, emissive: 0x30333a, emissiveMap: t });
}
