// Flugsimulator – die Bäume, selbst gemalt (seit 28.12.2026, vorher ein fertiges Bild aus einem anderen Spiel).
// Jeder Baum besteht aus vielen hundert kleinen Tupfern: unten und innen dunkle zuerst, außen und oben helle darüber.
// So wirkt das Laub dicht und rund. Sechs Bäume liegen nebeneinander in einem Bild (2048 × 512).
const THREE = window.THREE;
const zufall = saat => () => { saat = (saat * 1664525 + 1013904223) >>> 0; return saat / 4294967296; };
const H = 512;
// Name: [linker Rand, Breite] in Bildpunkten
const PLATZ = { fichte1: [0, 230], fichte2: [230, 230], laub1: [460, 430], laub2: [890, 430], birke: [1320, 300], busch: [1620, 428] };
const uv = n => [PLATZ[n][0] / 2048, (PLATZ[n][0] + PLATZ[n][1]) / 2048, PLATZ[n][1] / H];
// je Baumart zwei Ansichten für die zwei Tafeln über Kreuz: [u links, u rechts, Breite geteilt durch Höhe]
export const BAUM_BILD = { fichte: [uv('fichte1'), uv('fichte2')], laub: [uv('laub1'), uv('laub2')], birke: [uv('birke'), uv('birke')], busch: [uv('busch'), uv('busch')] };

const farbe = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
function tupfer(k, z, x, y, r, h, s, l) {
  k.fillStyle = farbe(h + (z() - 0.5) * 14, s, l + (z() - 0.5) * 7);
  k.beginPath(); k.ellipse(x, y, r * (0.7 + 0.6 * z()), r * (0.45 + 0.5 * z()), z() * 3.14, 0, 6.29); k.fill();
}
function stamm(k, x, unten, oben, breit, hell) {
  const g = k.createLinearGradient(x - breit, 0, x + breit, 0); g.addColorStop(0, farbe(28, 18, hell - 9)); g.addColorStop(0.45, farbe(30, 20, hell + 6)); g.addColorStop(1, farbe(28, 18, hell - 12));
  k.fillStyle = g; k.beginPath(); k.moveTo(x - breit, unten); k.lineTo(x + breit, unten); k.lineTo(x + breit * 0.35, oben); k.lineTo(x - breit * 0.35, oben); k.fill();
}
// Fichte: Äste in Lagen, nach unten breiter, die Spitzen hängen etwas herab
function fichte(k, name, saat) {
  const z = zufall(saat), [x0, b] = PLATZ[name], mx = x0 + b / 2; stamm(k, mx, H, 40, 9, 22);
  for (let y = H - 34; y > 10; y -= 7.5) {
    const t = (y - 6) / (H - 40), halb = (b / 2 - 8) * Math.pow(t, 0.82) * (0.80 + 0.2 * z()), n = 5 + Math.floor(halb / 4);
    for (let lage = 0; lage < 3; lage++) for (let i = 0; i < n; i++) {
      const u = (z() * 2 - 1), ab = Math.abs(u), x = mx + u * halb * (1 - 0.12 * lage), yy = y + ab * ab * 20 * t + (z() - 0.5) * 7 - lage * 3;
      tupfer(k, z, x, yy, 4.5 + 3.5 * t, 118 - 14 * lage, 26 + 4 * lage, 15 + lage * 6 + 7 * ab + 5 * (1 - t));
    }
  }
  k.fillStyle = farbe(110, 25, 26); k.fillRect(mx - 1.6, 2, 3.2, 22);
}
// Laubbaum: mehrere Laub-Ballen, jeder oben hell und unten dunkel
function laub(k, name, saat, ballen, o = {}) {
  const z = zufall(saat), [x0, b] = PLATZ[name], mx = x0 + b / 2, { ton = 101, satt = 27, hell = 24, von = 0.05, bis = 0.80, breit = 0.40, dick = 13, stammHell = 26 } = o;
  if (dick) stamm(k, mx, H, H * 0.35, dick, stammHell);
  const B = [];
  for (let i = 0; i < ballen; i++) { const w = z() * 6.28, ab = Math.sqrt(z()), my = (von + bis) / 2, hy = (bis - von) / 2; B.push([mx + Math.cos(w) * ab * b * breit * 0.78, H * (my + Math.sin(w) * ab * hy * 0.74), b * breit * (0.30 + 0.16 * z())]); }
  B.sort((p, q) => (q[1] - p[1]) + (z() - 0.5) * 60);
  for (const [bx, by, r] of B) for (let lage = 0; lage < 4; lage++) {
    const n = Math.round(r * 1.5);
    for (let i = 0; i < n; i++) {
      const w = z() * 6.28, ab = Math.sqrt(z()) * (1.05 - lage * 0.13), x = bx + Math.cos(w) * ab * r, y = by + Math.sin(w) * ab * r * 0.86 - lage * r * 0.13;
      const oben = 0.5 - (y - by) / (2 * r), ganz = 1 - y / (H * bis);
      if (x < x0 + 4 || x > x0 + b - 4 || y < 4) continue;
      tupfer(k, z, x, y, 4 + 3 * z(), ton - 6 * lage, satt + 3 * lage, hell - 12 + lage * 3.6 + oben * 9 + ganz * 8);
    }
  }
}
export function baumBild() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = H; const k = c.getContext('2d', { willReadFrequently: true });
  fichte(k, 'fichte1', 11); fichte(k, 'fichte2', 23);
  laub(k, 'laub1', 5, 26); laub(k, 'laub2', 17, 24, { ton: 94, hell: 25 });
  laub(k, 'birke', 31, 20, { ton: 88, satt: 28, hell: 29, von: 0.02, bis: 0.86, breit: 0.36, dick: 6, stammHell: 68 });
  laub(k, 'busch', 47, 16, { ton: 100, hell: 24, von: 0.12, bis: 1.02, breit: 0.44, dick: 0 });
  // Durchsichtige Bildpunkte bekommen die Farbe von Laub, sonst hätten die Ränder von weitem dunkle Säume
  const D = k.getImageData(0, 0, 2048, H).data, P = new Uint8Array(D.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < 2048; x++) { const a = ((H - 1 - y) * 2048 + x) * 4, b = (y * 2048 + x) * 4, da = D[a + 3] > 100; P[b] = da ? D[a] : 62; P[b + 1] = da ? D[a + 1] : 84; P[b + 2] = da ? D[a + 2] : 42; P[b + 3] = D[a + 3]; }
  const t = new THREE.DataTexture(P, 2048, H, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
