// Flugsimulator – das Flugzeug „Lerche 172“: ein Hochdecker mit Streben, Bugrad und Propeller.
// Gebaut aus Querschnitten und Flügelprofilen (Werkzeugkasten js/flugzeugteile.js), bemalt mit EINEM Bild (Lackierung).
// Die Maße folgen einem bekannten kleinen Schulflugzeug dieser Art: 8,3 m lang, 11 m Spannweite, Flügel 1,6 m tief.
// Name, Lackierung und Vogel-Zeichen auf der Flosse sind ausgedacht.
// Die Achsen der Gruppe sind die Achsen der Physik: x = zur linken Fläche, y = oben, z = vorn.
// Ruder, Klappen, Räder, Propeller und Lichter bewegen sich sichtbar mit.
import { GLTFLoader } from '../lib/GLTFLoader.js';
import { Teil, Ansicht, rumpf, flaeche, spitze, dreh, strebe, profil, feld, einfarbig, leinwand, farbFelder, schrift, vieleck, glasMalen, lackMaterial } from './flugzeugteile.js';
const THREE = window.THREE;

// ---------------------------------------------------------------- Maße
// Rumpf: [z, halbe Breite, Oberkante, Unterkante, rund oben, rund unten] von vorn nach hinten
const RUMPF = [
  [2.15, 0.03, -0.16, -0.2], [2.12, 0.3, 0.07, -0.47], [2.05, 0.4, 0.17, -0.56], [1.85, 0.47, 0.27, -0.62], [1.45, 0.52, 0.34, -0.64, 2.8, 2.8],
  [1.15, 0.55, 0.38, -0.65, 3, 3], [0.95, 0.56, 0.55, -0.655, 3, 3], [0.75, 0.57, 0.66, -0.66, 3.2, 3], [0.3, 0.58, 0.67, -0.66, 3.2, 3], [-0.5, 0.57, 0.67, -0.63, 3.2, 3],
  [-1.1, 0.54, 0.64, -0.56, 3, 2.8], [-1.8, 0.45, 0.48, -0.42, 2.6, 2.6], [-2.6, 0.34, 0.4, -0.27], [-3.5, 0.23, 0.33, -0.12], [-4.4, 0.14, 0.28, 0.02],
  [-4.95, 0.07, 0.26, 0.12], [-5.08, 0.02, 0.24, 0.17]
];
// Flügel: bis 2,9 m von der Mitte gleich tief, dann schmaler; 1,7° V-Form
const FL_AUS = 5.25, KNICK = 2.9;
const nase = s => s <= KNICK ? 0.9 : 0.9 - (s - KNICK) / (FL_AUS - KNICK) * 0.1;
const tiefe = s => s <= KNICK ? 1.6 : 1.6 - (s - KNICK) / (FL_AUS - KNICK) * 0.45;
const hoch = s => 0.7 + s * 0.03;
const KLAPPE = [0.62, 2.95], QUER = [2.95, 4.95], SCHNITT = 0.72;   // Klappen und Querruder: hinterer Teil des Flügels ab 72 %
const STREBE_OBEN = 2.55;

// Seitenansichten im Bild (siehe js/flugzeugteile.js)
const A_L = new Ansicht(0, 0, 1024, 256, -5.3, 2.3, -0.75, 0.85), A_R = new Ansicht(0, 256, 1024, 256, -5.3, 2.3, -0.75, 0.85);
const F_L = new Ansicht(0, 512, 512, 256, -5.6, -2.6, 0.05, 1.85), F_R = new Ansicht(512, 512, 512, 256, -5.6, -2.6, 0.05, 1.85);

// ---------------------------------------------------------------- Lackierungen (alle ausgedacht)
export const LACKE = {
  schule: { grund: '#f3f2ee', zweit: '#1d3f73', dritt: '#5aa3d8', linie: '#d9a520', kennung: 'D-ELRC', bauch: '#e4e4e0' },
  rot: { grund: '#f4f1ea', zweit: '#a3201b', dritt: '#e0623a', linie: '#2a2a2a', kennung: 'D-EKMW', bauch: '#e3e0d8' },
  gruen: { grund: '#f2f3ee', zweit: '#21593a', dritt: '#7fb24a', linie: '#e8c84a', kennung: 'D-EFHB', bauch: '#e2e4dc' },
  gelb: { grund: '#f6f3e4', zweit: '#c98a10', dritt: '#2d2d2d', linie: '#9a2a20', kennung: 'D-EOSP', bauch: '#e8e3cd' },
  blau: { grund: '#eef2f6', zweit: '#22304d', dritt: '#c13b2e', linie: '#c7ccd3', kennung: 'D-EJAN', bauch: '#dfe4ea' }
};

// Wo die Kennlinie (Zierstreifen) am Rumpf liegt: vorn tief, hinten hoch
const bandY = z => -0.23 + (2.0 - z) / 7.3 * 0.43;

// Das Bild der Lackierung malen
function lackBild(L) {
  const c = leinwand(), k = c.getContext('2d');
  farbFelder(k, { grund: L.grund, zweit: L.zweit, dritt: L.dritt, schwarz: '#24272b', grau: '#8d949b', metall: '#b9bfc5', reifen: '#1c1d1f',
    glas: '#2b4255', innen: '#3a3f45', sitz: '#4a3b2f', rot: '#d8281e', gruen: '#2fae4a', weissLicht: '#ffffff', gelb: '#f2b21c', dunkelgrau: '#3d4248', spitze: '#f0c419' });
  for (const [A, links] of [[A_L, true], [A_R, false]]) {
    k.fillStyle = L.grund; k.fillRect(A.px, A.py, A.pb, A.ph);
    // Bauch etwas dunkler (Schmutz und Schatten), weich verlaufend
    const g = k.createLinearGradient(0, A.Y(-0.3), 0, A.Y(-0.7)); g.addColorStop(0, L.grund); g.addColorStop(1, L.bauch); k.fillStyle = g; k.fillRect(A.px, A.Y(-0.3), A.pb, A.Y(-0.75) - A.Y(-0.3));
    // Nase vorn: Lufteinlässe (dunkel) und Haube
    vieleck(k, A, [[2.09, 0.85], [2.3, 0.85], [2.3, -0.75], [2.09, -0.75]], '#2a2d31');
    // Kennlinie: breites Band, schmales Band darunter, feine Linie darüber
    const band = (u, o, farbe) => vieleck(k, A, [[2.3, bandY(2.3) + o], [-5.3, bandY(-5.3) + o], [-5.3, bandY(-5.3) + u], [2.3, bandY(2.3) + u]], farbe);
    band(0, 0.11, L.zweit); band(-0.055, -0.01, L.dritt); band(0.13, 0.145, L.linie);
    // Haube: Fugen und Lüftungsschlitze, Auspuff unten
    k.strokeStyle = 'rgba(60,66,74,0.65)'; k.lineWidth = 2;
    const linie = pts => { k.beginPath(); pts.forEach(([z, y], i) => i ? k.lineTo(A.X(z), A.Y(y)) : k.moveTo(A.X(z), A.Y(y))); k.stroke(); };
    linie([[1.2, 0.4], [1.2, -0.66]]); linie([[2.0, 0.05], [1.25, 0.06]]);
    for (let i = 0; i < 4; i++) vieleck(k, A, [[1.72 - i * 0.07, 0.2], [1.69 - i * 0.07, 0.2], [1.69 - i * 0.07, 0.08], [1.72 - i * 0.07, 0.08]], '#3c4249');
    vieleck(k, A, [[1.62, -0.5], [1.42, -0.5], [1.42, -0.58], [1.62, -0.58]], '#4a4f55');
    // Fenster: Frontscheibe, Tür, hinteres Seitenfenster, Rundumsicht-Fenster oben hinten
    glasMalen(k, A, [[1.17, 0.36], [0.77, 0.69], [0.77, 0.3], [1.0, 0.3]]);
    glasMalen(k, A, [[0.74, 0.62], [0.05, 0.62], [0.05, 0.13], [0.74, 0.13]]);
    glasMalen(k, A, [[-0.02, 0.62], [-0.88, 0.58], [-1.05, 0.38], [-0.95, 0.13], [-0.02, 0.13]]);
    glasMalen(k, A, [[-1.12, 0.66], [-1.75, 0.5], [-1.62, 0.42], [-1.15, 0.47]]);
    // Türfugen, Griff, Trittbrett-Markierung
    k.strokeStyle = 'rgba(70,76,84,0.8)'; linie([[0.78, 0.66], [0.78, -0.4], [0.0, -0.4], [0.0, 0.66]]); linie([[-0.05, -0.38], [-0.9, -0.36]]);
    vieleck(k, A, [[0.16, 0.0], [0.04, 0.0], [0.04, -0.03], [0.16, -0.03]], '#555b62');
    // Kennzeichen hinten am Rumpf und Typ-Name vorn an der Haube
    schrift(k, A, links, L.kennung, -2.55, bandY(-2.55) + 0.31, 0.23, L.zweit, 'bold', 0.95);
    schrift(k, A, links, 'Lerche 172', 1.62, bandY(1.62) + 0.24, 0.1, L.zweit, 'italic bold', 1);
  }
  // Seitenflosse: oben dunkel mit Schwung, darunter ein Streifen, der Vogel in Weiß
  for (const [A, links] of [[F_L, true], [F_R, false]]) {
    k.fillStyle = L.grund; k.fillRect(A.px, A.py, A.pb, A.ph);
    vieleck(k, A, [[-2.6, 1.85], [-5.6, 1.85], [-5.6, 0.55], [-4.3, 0.95], [-3.0, 1.85]], L.zweit);
    vieleck(k, A, [[-5.6, 0.47], [-4.3, 0.88], [-3.1, 1.85], [-3.0, 1.85], [-4.3, 0.95], [-5.6, 0.55]], L.dritt);
    vieleck(k, A, [[-5.6, 0.42], [-4.3, 0.83], [-3.2, 1.85], [-3.15, 1.85], [-4.3, 0.86], [-5.6, 0.45]], L.linie);
    // die Lerche: Körper, zwei Flügel, Schnabel nach vorn (zur Nase)
    const zm = -4.62, ym = 1.33, w = links ? 1 : 1, v = 0.28;
    vieleck(k, A, [[zm + 0.5 * v, ym + 0.05 * v], [zm + 0.2 * v, ym + 0.12 * v], [zm - 0.6 * v, ym - 0.02 * v], [zm - 0.95 * v, ym + 0.12 * v], [zm - 0.8 * v, ym - 0.1 * v], [zm + 0.1 * v, ym - 0.12 * v]], '#ffffff');
    vieleck(k, A, [[zm + 0.05 * v, ym + 0.08 * v], [zm - 0.35 * v * w, ym + 0.75 * v], [zm - 0.3 * v, ym + 0.05 * v]], '#ffffff');
    vieleck(k, A, [[zm - 0.05 * v, ym + 0.02 * v], [zm - 0.62 * v, ym + 0.55 * v], [zm - 0.4 * v, ym - 0.02 * v]], 'rgba(255,255,255,0.75)');
    vieleck(k, A, [[zm + 0.5 * v, ym + 0.05 * v], [zm + 0.68 * v, ym + 0.02 * v], [zm + 0.48 * v, ym - 0.01 * v]], L.linie);
    // Ruderfuge
    k.strokeStyle = 'rgba(40,44,50,0.7)'; k.lineWidth = 2; k.beginPath(); k.moveTo(A.X(-4.98), A.Y(0.1)); k.lineTo(A.X(-4.98), A.Y(1.8)); k.stroke();
  }
  return c;
}
const CACHE = {};
function lackVon(name) {
  if (!CACHE[name]) CACHE[name] = lackMaterial(lackBild(LACKE[name] || LACKE.schule));
  return CACHE[name];
}

// ---------------------------------------------------------------- Hilfsmittel
const M4 = () => new THREE.Matrix4();
const schieb = (x, y, z) => M4().makeTranslation(x, y, z);
// Tropfenform (Radverkleidung): vorn rund, hinten spitz
function tropfen(cx, cy, z0, z1, hw, hh, farbe = 'grund', S = 10, M = 12) {
  const R = [];
  for (let i = 0; i <= S; i++) {
    const t = i / S, r = Math.max(0.03, Math.sin(Math.PI * Math.pow(t, 0.62))), z = z0 + (z1 - z0) * t, reihe = [];
    for (let k = 0; k < M; k++) { const a = k / M * Math.PI * 2; reihe.push([cx + Math.cos(a) * hw * r, cy + Math.sin(a) * hh * r * (Math.sin(a) < 0 ? 0.85 : 1), z]); }
    R.push(reihe);
  }
  return new Teil().netz(R, einfarbig(farbe), true);
}
// Ein Rad: Reifen und Felge, Achse quer (x)
function rad(r, breit) {
  const T = dreh([[r * 0.55, -breit], [r * 0.85, -breit * 1.05], [r * 0.98, -breit * 0.7], [r, 0], [r * 0.98, breit * 0.7], [r * 0.85, breit * 1.05], [r * 0.55, breit]], 'reifen', 18);
  T.dazu(dreh([[0.01, -breit * 1.02], [r * 0.56, -breit * 1.0], [r * 0.56, breit * 1.0], [0.01, breit * 1.02]], 'metall', 12));
  return new Teil().dazu(T, M4().makeRotationY(Math.PI / 2));
}
// Propellerblatt von der Nabe nach außen (+y), verdreht wie eine Schraube, Spitzen gelb
function blatt() {
  const R = [], farben = [], M = 10;
  for (const r of [0.14, 0.25, 0.4, 0.55, 0.7, 0.82, 0.88, 0.93, 0.955]) {
    const tief = r < 0.2 ? 0.08 : 0.15 - (r - 0.25) * 0.075 - (r > 0.88 ? (r - 0.88) * 1.2 : 0), dick = r < 0.2 ? 0.05 : 0.03 - r * 0.02;
    const b = Math.atan(1.6 / (2 * Math.PI * Math.max(r, 0.2)));   // Steigung 1,6 m je Umdrehung
    const reihe = [];
    for (let k = 0; k < M; k++) {
      const a = k / M * Math.PI * 2, u = Math.cos(a) * tief / 2, v = Math.sin(a) * dick / 2;
      reihe.push([u * Math.cos(b) + v * Math.sin(b), r, -u * Math.sin(b) + v * Math.cos(b)]);
    }
    R.push(reihe); farben.push(r > 0.84 ? 'spitze' : 'schwarz');
  }
  return new Teil().netz(R, (q, n, i) => feld(farben[i]), true);
}

// ---------------------------------------------------------------- Das ganze Flugzeug als Teile
// Gibt das feste Teil und die beweglichen Teile mit ihrem Gelenk zurück
function lercheTeile() {
  const fest = new Teil();
  fest.dazu(rumpf(RUMPF, A_L, A_R, 32));
  // Flügel je Seite: innen ganz, über Klappe und Querruder nur der vordere Teil, außen wieder ganz mit runder Spitze
  const st = (s, sg) => ({ s: sg * s, nase: nase(s), tiefe: tiefe(s), hoch: hoch(s), dicke: 0.12, woelb: 0.02 });
  const reihe = (a, b, n) => { const out = []; for (let i = 0; i <= n; i++) out.push(a + (b - a) * i / n); return out; };
  fest.dazu(flaeche([-KLAPPE[0], 0, KLAPPE[0]].map(s => st(Math.abs(s), Math.sign(s) || 1)).map((q, i) => ({ ...q, s: [-KLAPPE[0], 0, KLAPPE[0]][i] })), { kappen: true, N: 12 }));
  const bewegt = [];
  // Gelenk-Linie eines Ruders: Punkte am Anfang und Ende, Drehachse zeigt immer nach +x
  const gelenk = (s0, s1, sg, unten) => {
    const P = s => { const t = tiefe(s), pr = profil(SCHNITT, 0.12, 0.02); return new THREE.Vector3(sg * s, hoch(s) + (unten ? pr[1] : (pr[0] + pr[1]) / 2) * t, nase(s) - SCHNITT * t); };
    const a = P(s0), b = P(s1), achse = b.clone().sub(a).normalize(); if (achse.x < 0) achse.negate();
    return { ort: a, achse };
  };
  for (const sg of [1, -1]) {
    fest.dazu(flaeche(reihe(KLAPPE[0], QUER[1], 10).map(s => st(s, sg)), { bis: SCHNITT, kappen: true, N: 10 }));
    const aussen = reihe(QUER[1], FL_AUS, 2).map(s => st(s, sg));
    fest.dazu(flaeche([...aussen, ...spitze(aussen[aussen.length - 1], 0.25, 5, sg)], { kappen: true, N: 12 }));
    // Klappe und Querruder
    const klappe = flaeche(reihe(KLAPPE[0], KLAPPE[1], 4).map(s => st(s, sg)), { von: SCHNITT, kappen: true, N: 6 });
    bewegt.push({ art: 'klappe', sg, teil: klappe, ...gelenk(KLAPPE[0], KLAPPE[1], sg, true) });
    const quer = flaeche(reihe(QUER[0], QUER[1], 6).map(s => st(s, sg)), { von: SCHNITT, kappen: true, N: 6 });
    bewegt.push({ art: 'quer', sg, teil: quer, ...gelenk(QUER[0], QUER[1], sg, false) });
    // Strebe vom Rumpf zum Flügel, mit kleiner Verkleidung oben
    const oben = [sg * STREBE_OBEN, hoch(STREBE_OBEN) + profil(0.3)[1] * 1.6 + 0.01, 0.22];
    fest.dazu(strebe([sg * 0.46, -0.48, 0.24], oben, 0.028, 0.075, 'grund'));
    fest.kiste(sg * STREBE_OBEN, oben[1] - 0.02, 0.22, 0.05, 0.03, 0.1, 'grund');
    // Tankdeckel oben auf dem Flügel, Lampen-Fassungen an der Spitze
    fest.kiste(sg * 1.35, hoch(1.35) + 0.12, 0.55, 0.045, 0.012, 0.045, 'metall');
    // Hauptfahrwerk: Federstahl-Bein vom Rumpf schräg nach außen, Trittstufe
    fest.dazu(strebe([sg * 0.42, -0.6, -0.3], [sg * 1.2, -0.86, -0.35], 0.03, 0.06, 'grau'));
    fest.dazu(strebe([sg * 0.6, -0.68, -0.3], [sg * 0.62, -0.5, -0.1], 0.012, 0.012, 'metall'));
    fest.kiste(sg * 0.62, -0.5, -0.06, 0.08, 0.01, 0.06, 'metall');
  }
  // Höhenleitwerk und Höhenruder als EINE Fläche gerechnet, am Gelenk (z = −4,88) geteilt: So ist die Flosse hinten so dick wie das Ruder vorn
  const HG = -4.88, SG = -4.98;
  const hl = s => { const n = -4.22 - Math.abs(s) / 1.6 * 0.28, hk = -5.4 + Math.abs(s) / 1.6 * 0.12; return { s, nase: n, tiefe: n - hk, hoch: 0.15, dicke: 0.085, woelb: 0, teil: (n - HG) / (n - hk) }; };
  const hs = [-1.6, -1.1, -0.5, 0, 0.5, 1.1, 1.6].map(hl), hAlle = [...spitze(hs[0], 0.12, 3, -1).reverse(), ...hs, ...spitze(hs[6], 0.12, 3, 1)];
  fest.dazu(flaeche(hAlle.map(q => ({ ...q, bis: q.teil })), { N: 9 }));
  bewegt.push({ art: 'hoehe', teil: flaeche(hAlle.map(q => ({ ...q, von: q.teil })), { N: 6 }), ort: new THREE.Vector3(0, 0.15, HG), achse: new THREE.Vector3(1, 0, 0) });
  // Seitenflosse mit Rückenflosse und Seitenruder, ebenso als eine Fläche (Gelenk senkrecht bei z = −4,98)
  const sl = [[0.2, -2.75, 0.55, 0.03], [0.42, -3.75, 0.54, 0.055], [1.0, -4.2, 0.5, 0.085], [1.68, -4.68, 0.43, 0.11]].map(([s, n, r, d]) => ({ s, nase: n, tiefe: n - SG + r, hoch: 0, dicke: d, woelb: 0, teil: (n - SG) / (n - SG + r) }));
  const sAlle = [...sl, ...spitze(sl[3], 0.12, 3)];
  fest.dazu(flaeche(sAlle.map(q => ({ ...q, bis: q.teil })), { achse: 'y', ansichtL: F_L, ansichtR: F_R, N: 9 }));
  bewegt.push({ art: 'seite', teil: flaeche(sAlle.map(q => ({ ...q, von: q.teil })), { achse: 'y', ansichtL: F_L, ansichtR: F_R, N: 6, kappen: true }), ort: new THREE.Vector3(0, 0.85, SG), achse: new THREE.Vector3(0, 1, 0) });
  // Spinner (Propellerhaube) und Auspuff, Antennen, Lampe unter dem Bauch
  fest.dazu(dreh([[0.21, 2.1], [0.205, 2.2], [0.18, 2.3], [0.13, 2.39], [0.06, 2.45], [0.005, 2.47]], 'zweit', 18), schieb(0, -0.18, 0));
  fest.dazu(dreh([[0.035, 1.5], [0.035, 1.3], [0.025, 1.28]], 'metall', 8), schieb(0.18, -0.64, 0));
  fest.dazu(strebe([0, 0.66, 0.45], [0, 0.98, 0.12], 0.008, 0.012, 'schwarz'));
  fest.dazu(strebe([0, 0.66, -0.3], [0, 0.9, -0.55], 0.008, 0.012, 'schwarz'));
  fest.kiste(0, -0.66, -1.5, 0.05, 0.03, 0.12, 'schwarz');
  fest.dazu(strebe([0, -0.45, -2.5], [0, -0.68, -2.75], 0.006, 0.01, 'schwarz'));
  // Staurohr unter dem linken Flügel
  fest.dazu(strebe([4.3, 0.62, 0.55], [4.3, 0.56, 0.62], 0.012, 0.03, 'metall'));
  fest.dazu(dreh([[0.014, 0.85], [0.014, 0.5]], 'metall', 6), schieb(4.3, 0.56, 0));
  // Räder mit Verkleidung (die Gruppe federt): [x, z, Radius]
  const raeder = [[0, 1.45, 0.17], [1.3, -0.35, 0.2], [-1.3, -0.35, 0.2]].map(([x, z, r], i) => {
    const T = new Teil().dazu(rad(r, i ? 0.075 : 0.06), schieb(x, -1.1 + r, z));
    T.dazu(tropfen(x, -0.88, z + (i ? 0.34 : 0.3), z - (i ? 0.6 : 0.42), i ? 0.115 : 0.09, i ? 0.19 : 0.16));
    if (!i) { T.dazu(strebe([0, -0.88, z], [0, -0.55, z + 0.08], 0.025, 0.025, 'metall')); T.kiste(0, -0.7, z + 0.05, 0.08, 0.03, 0.08, 'grau'); }
    return { teil: T };
  });
  // Propeller: zwei Blätter
  const prop = new Teil().dazu(blatt()).dazu(blatt(), M4().makeRotationZ(Math.PI));
  return { fest, bewegt, raeder, prop };
}

// ---------------------------------------------------------------- Lichter (eigene, leuchtende Stoffe)
// Weicher Lichtschein um eine Lampe (ein rundes Bild, das immer zur Kamera schaut)
let SCHEIN = null;
function scheinBild() {
  if (SCHEIN) return SCHEIN;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const v = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  v.addColorStop(0, 'rgba(255,255,255,1)'); v.addColorStop(0.25, 'rgba(255,255,255,0.45)'); v.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = v; x.fillRect(0, 0, 64, 64); SCHEIN = new THREE.CanvasTexture(c); return SCHEIN;
}
function lichter(g) {
  const lampe = (farbe, x, y, z, b, h, t, gross = 0.5) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(b, h, t), new THREE.MeshBasicMaterial({ color: farbe })); m.position.set(x, y, z); g.add(m);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: scheinBild(), color: farbe, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.set(gross, gross, 1); m.add(s); return m;
  };
  const spitzeY = hoch(FL_AUS + 0.2);
  return {
    rot: lampe(0xff2a1a, FL_AUS + 0.24, spitzeY, 0.55, 0.05, 0.05, 0.1), gruen: lampe(0x1aff4a, -FL_AUS - 0.24, spitzeY, 0.55, 0.05, 0.05, 0.1),
    blitzL: lampe(0xffffff, FL_AUS + 0.24, spitzeY, 0.35, 0.05, 0.05, 0.08, 1.3), blitzR: lampe(0xffffff, -FL_AUS - 0.24, spitzeY, 0.35, 0.05, 0.05, 0.08, 1.3),
    dreh: lampe(0xff1a10, 0, 1.79, -4.72, 0.06, 0.07, 0.1), lande: lampe(0xfffbe0, 1.6, hoch(1.6) + 0.02, nase(1.6) + 0.005, 0.22, 0.07, 0.02, 1.2),
    heck: lampe(0xffffff, 0, 0.21, -5.1, 0.04, 0.04, 0.04, 0.35)
  };
}

// ---------------------------------------------------------------- Das Flugzeug für die Physik
// Der drehende Propeller: kein grauer Teller, sondern ein Hauch von Schlieren, zur Spitze hin mit dem gelben Warnring
let PROP_BILD = null;
function propBild() {
  if (PROP_BILD) return PROP_BILD;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  for (let i = 0; i < 90; i++) { const w = i / 90 * Math.PI * 2, st = 0.035 + 0.03 * Math.cos(2 * w) + 0.012 * Math.cos(7 * w); g.fillStyle = `rgba(60,62,66,${st})`; g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 126, w, w + 0.075); g.fill(); }
  g.strokeStyle = 'rgba(235,225,170,0.13)'; g.lineWidth = 7; g.beginPath(); g.arc(128, 128, 121, 0, 7); g.stroke();
  return (PROP_BILD = new THREE.CanvasTexture(c));
}
export function baueLerche(lack = 'schule') {
  const g = new THREE.Group(), mat = lackVon(lack), T = lercheTeile();
  g.add(new THREE.Mesh(T.fest.form(), mat));
  // Bewegliche Teile hängen an einem Gelenk: Gruppe am Gelenk-Punkt, das Teil darin zurückgeschoben
  const amGelenk = b => { const gel = new THREE.Group(); gel.position.copy(b.ort); const m = new THREE.Mesh(new Teil().dazu(b.teil, schieb(-b.ort.x, -b.ort.y, -b.ort.z)).form(), mat); gel.add(m); g.add(gel); return gel; };
  const klappen = [], quer = {};
  let hoeheG, seiteG;
  for (const b of T.bewegt) {
    const gel = amGelenk(b); gel.userData.achse = b.achse;
    if (b.art === 'klappe') klappen.push(gel); else if (b.art === 'quer') quer[b.sg > 0 ? 'L' : 'R'] = gel; else if (b.art === 'hoehe') hoeheG = gel; else seiteG = gel;
  }
  const raeder = T.raeder.map(r => { const m = new THREE.Mesh(r.teil.form(), mat); g.add(m); return m; });
  const prop = new THREE.Group(); prop.position.set(0, -0.18, 2.17); g.add(prop);
  const blaetter = new THREE.Mesh(T.prop.form(), mat); prop.add(blaetter);
  const scheibe = new THREE.Mesh(new THREE.CircleGeometry(0.95, 40), new THREE.MeshBasicMaterial({ map: propBild(), transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false }));
  scheibe.position.z = 0.01; prop.add(scheibe);
  g.traverse(o => { if (o.isMesh && !o.material.isMeshBasicMaterial) o.castShadow = o.receiveShadow = true; });
  const L = lichter(g);
  // Alles, was wir selbst gebaut haben – wird unsichtbar, sobald das fertige Modell aus Meshy da ist (siehe unten)
  const selbst = [];
  g.traverse(o => { if (o.isMesh && !o.material.isMeshBasicMaterial) selbst.push(o); });   // Lampen und Propeller-Scheibe sind MeshBasic und bleiben
  // Rote Hülle auf dem Staurohr mit Fähnchen und gelbe Bremskeile (nur beim ganzen Flug zu sehen)
  const rot = new THREE.MeshLambertMaterial({ color: 0xd8281e }), gelb = new THREE.MeshLambertMaterial({ color: 0xf2b21c });
  const teil = (geo, m, x, y, z, eltern) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); eltern.add(me); return me; };
  const huelle = new THREE.Group(); g.add(huelle);
  teil(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 8), rot, 4.3, 0.56, 0.77, huelle).rotation.x = Math.PI / 2;
  teil(new THREE.BoxGeometry(0.02, 0.5, 0.07), rot, 4.3, 0.3, 0.83, huelle);
  const keile = new THREE.Group(); g.add(keile);
  for (const x of [1.3, -1.3]) for (const z of [-0.08, -0.62]) teil(new THREE.BoxGeometry(0.3, 0.14, 0.16), gelb, x, -1.03, z, keile);
  const dreheUm = (gel, w) => { if (gel) gel.setRotationFromAxisAngle(gel.userData.achse, w); };
  let dreh = 0, uhr = 0;
  // Das fertige 3D-Modell (modelle/lerche_meshy.glb) wird nachgeladen und genau auf unsere selbst gebaute Lerche gelegt.
  // modell = ob es zu sehen sein soll (Einstellung), innen = Kamera sitzt im Cockpit (dort bleibt die selbst gebaute,
  // weil das Modell innen hohl ist und keine Sitze und kein Brett hat).
  // kabine = Kamera sitzt im 3D-Cockpit (js/cockpit3d.js): Dann ist das fertige Modell zu sehen, aber alles, was in der Kabine
  // liegt, wird weggeschnitten (KABINE unten) – so passen Motorhaube, Flügel und Streben vor den Fenstern genau zu dem, was man von außen sieht.
  const zustand = { modell: true, innen: false, kabine: false, form: null, teile: null };
  // Wo Propeller-Scheibe, Lampen, Hülle und Keile bei der selbst gebauten Lerche sitzen (das Modell hat andere Maße)
  const ortSelbst = { prop: prop.position.clone(), lampen: Object.fromEntries(Object.entries(L).map(([k, m]) => [k, m.position.clone()])) };
  const zeige = () => {
    const m = zustand.form, T = zustand.teile, an = !!(m && (zustand.kabine || (zustand.modell && !zustand.innen)));
    if (m) m.visible = an; zustand.zeigt = an;
    if (m) m.traverse(o => { if (o.isMesh) o.material.clippingPlanes = zustand.kabine ? KABINE_WELT : null; });
    // Solange das fertige Modell noch lädt, bleibt die selbst gebaute Lerche im 3D-Cockpit unsichtbar: Ihre Motorhaube ragte sonst als weiße Fläche ins Bild
    for (const o of selbst) o.visible = !an && !zustand.kabine;
    // Scheibe, Lampen, Hülle und Keile an die Stellen des Modells schieben (oder zurück)
    prop.position.copy(an ? T.nabe : ortSelbst.prop);
    scheibe.scale.setScalar(an ? T.propRadius / 0.95 : 1); scheibe.material.opacity = zustand.kabine || zustand.innen ? 0.55 : 1;      // innen noch zarter
    for (const k in L) L[k].position.copy(an && T.lampen[k] ? T.lampen[k] : ortSelbst.lampen[k]);
    huelle.position.copy(an ? T.huelle : NULL3); keile.position.copy(an ? T.keile : NULL3);
  };
  ladeLercheModell().then(m => { if (!m) return; const T = zerlege(passeAn(m, selbst, g)); zustand.form = T.gruppe; zustand.teile = T; T.gruppe.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); g.add(T.gruppe); zeige(); });
  return {
    gruppe: g,
    // Fertiges Modell zeigen (an) oder die selbst gebaute Lerche; innen = Kamera im Cockpit
    // kabine = im 3D-Cockpit (dann immer das fertige Modell, innen weggeschnitten)
    sicht(modell, innen, kabine = false) { if (modell !== zustand.modell || innen !== zustand.innen || kabine !== zustand.kabine) { zustand.modell = modell; zustand.innen = innen; zustand.kabine = kabine; zeige(); } },
    get modellDa() { return !!zustand.form; },
    get teile() { return zustand.teile; },           // die Teile des fertigen Modells (zum Prüfen)
    selbst,                                                          // die selbst gebauten Formen (für die Sicht-Prüfung zu Fuß)
    // jedes Bild: Lage aus der Physik übernehmen, Ruder, Klappen, Propeller und Lichter bewegen
    stelle(f, dt) {
      g.position.set(f.p[0], f.p[1], f.p[2]); g.quaternion.set(f.q[0], f.q[1], f.q[2], f.q[3]);
      if (zustand.kabine) { g.updateMatrixWorld(true); KABINE_WELT.forEach((e, i) => e.copy(KABINE[i]).applyMatrix4(g.matrixWorld)); }
      const R = f.T.ruderMax;
      const wH = f.ruder.hoehe * R.hoehe + f.trimm * 0.1, wQ = f.ruder.quer * R.quer, wS = f.ruder.seite * R.seite, wK = -f.klappen * 30 * Math.PI / 180;
      // Ruder nach oben = Hinterkante hoch: Bei einer Achse nach +x hebt eine positive Drehung die Hinterkante (−z).
      dreheUm(hoeheG, wH);
      dreheUm(quer.R, wQ); dreheUm(quer.L, -wQ);       // nach rechts rollen: rechtes Querruder hoch
      dreheUm(seiteG, wS);
      for (const k of klappen) dreheUm(k, wK);
      raeder.forEach((r, i) => { r.position.y = Math.min(0.2, f.rad[i]); });
      dreh += f.drehzahl / 60 * 2 * Math.PI * dt; prop.rotation.z = dreh % (2 * Math.PI);
      // Das fertige Modell bewegt sich genauso (eigene Gelenke, weil seine Ruder etwas anders liegen)
      const T = zustand.teile;
      if (T && zustand.zeigt) {
        dreheUm(T.hoehe, wH); dreheUm(T.querR, wQ); dreheUm(T.querL, -wQ); dreheUm(T.seite, wS);
        dreheUm(T.klappeL, wK); dreheUm(T.klappeR, wK);
        T.raeder.forEach((r, i) => { r.position.y = Math.min(0.2, f.rad[i]); });
        T.prop.rotation.z = prop.rotation.z; T.blaetter.visible = f.drehzahl < 500;
      }
      const sys = f.sys;
      huelle.visible = !!(sys && sys.huelle); keile.visible = !!(sys && sys.keile);
      blaetter.visible = f.drehzahl < 500 && !zustand.zeigt; scheibe.visible = f.drehzahl >= 300;
      // Lichter: Positionslichter mit dem Hauptschalter, Drehlicht und Blitzer mit dem Warnlicht, Landelicht mit seinem Schalter.
      // Ohne Systeme (Flugschule, freier Flug) leuchtet alles, solange der Motor läuft; das Landelicht mit Klappen.
      uhr += dt;
      const strom = sys ? !!sys.haupt : f.drehzahl > 300, warn = sys ? !!(sys.haupt && sys.warn) : strom;
      L.rot.visible = L.gruen.visible = L.heck.visible = strom;
      L.dreh.visible = warn && (uhr % 1.0) < 0.35;
      const blitz = uhr % 1.3; L.blitzL.visible = L.blitzR.visible = warn && (blitz < 0.06 || (blitz > 0.16 && blitz < 0.22));
      L.lande.visible = sys ? !!(sys.haupt && sys.lande) : strom && f.klappen > 0.2;
    }
  };
}

// ---------------------------------------------------------------- Das fertige Modell aus Meshy
// Erzeugt mit Meshy 7 (über 3D AI Studio) aus einem gemalten Vorlage-Bild, siehe modelle/QUELLEN.md.
// In der Datei schaut die Nase nach −x, die Flügel liegen entlang z, und es ist nur etwa 1 m groß.
let MODELL = null;
export function ladeLercheModell() {
  if (!MODELL) MODELL = new Promise(ok => new GLTFLoader().load(new URL('../modelle/lerche_meshy.glb', import.meta.url).href, gltf => {
    const szene = gltf.scene;
    szene.traverse(o => {
      if (!o.isMesh) return;
      const alt = o.material, map = alt.map;
      // Das Spiel rechnet ohne sRGB-Umwandlung (Bild so nehmen, wie es ist) und mit Lambert-Licht wie alles andere
      if (map) { map.encoding = THREE.LinearEncoding; map.anisotropy = 4; map.needsUpdate = true; }
      // Lack glänzt ein wenig in der Sonne (Phong). Die Farbe ist kein reines Weiß, sonst sähe man auf der Sonnenseite keine Formen mehr
      o.material = new THREE.MeshPhongMaterial({ map, color: 0xd6d8dc, specular: 0x4a4a46, shininess: 45, side: THREE.DoubleSide, clipIntersection: true }); o.castShadow = o.receiveShadow = true;
    });
    ok(szene);
  }, undefined, f => { console.warn('Lerche-Modell nicht geladen', f); ok(null); }));
  return MODELL;
}
// Legt das Modell genau auf die selbst gebaute Lerche: gleich lang, gleiche Mitte, Räder auf derselben Höhe.
function passeAn(modell, selbst, g) {
  const huelle = new THREE.Group(), innen = modell.clone();
  innen.rotation.y = Math.PI / 2;                       // Nase von −x nach +z drehen
  huelle.add(innen); huelle.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(innen), soll = new THREE.Box3();
  g.updateMatrixWorld(true); const gInv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  for (const o of selbst) { o.geometry.computeBoundingBox(); soll.union(o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(gInv, o.matrixWorld))); }
  const mal = (soll.max.z - soll.min.z) / (b.max.z - b.min.z);
  innen.scale.setScalar(mal);
  innen.position.set((soll.min.x + soll.max.x) / 2 - (b.min.x + b.max.x) / 2 * mal, soll.min.y - b.min.y * mal, (soll.min.z + soll.max.z) / 2 - (b.min.z + b.max.z) / 2 * mal);
  return huelle;
}

// ---------------------------------------------------------------- Das Modell in bewegliche Teile zerschneiden
// Meshy liefert das Flugzeug als EINE starre Form. Damit Ruder, Klappen, Räder und Propeller sich bewegen, sortieren wir
// jedes Dreieck nach der Stelle, an der es liegt, in ein Teil. Jedes Teil hängt an seinem Gelenk (wie bei der selbst gebauten Lerche).
// Die Zahlen sind am Modell abgemessen (in Lerche-Metern, nachdem passeAn es hingelegt hat): Wer ein neues Modell nimmt, misst neu.
const NULL3 = new THREE.Vector3();
// Der Kasten um die Kabine (Lerche-Meter), in dem das fertige Modell im 3D-Cockpit weggeschnitten wird.
// Sechs Ebenen, deren Pfeile nach außen zeigen; weggeschnitten wird nur, was hinter ALLEN sechs liegt (also im Kasten).
// Vorn endet er am Fuß der Frontscheibe (die Motorhaube bleibt), oben über dem Himmel der Kabine (die Flügel bleiben).
const KABINE = [[1, 0, 0, -0.66], [-1, 0, 0, -0.66], [0, 1, 0, -0.93], [0, -1, 0, -0.56], [0, 0, 1, -0.93], [0, 0, -1, -1.32]]
  .map(([a, b, c, d]) => new THREE.Plane(new THREE.Vector3(a, b, c), d));
const KABINE_WELT = KABINE.map(e => e.clone());
const M_HINTERKANTE = a => -1.25 + (a - 0.8) * 0.058;   // Hinterkante des Flügels je Abstand a von der Mitte
const M_RUDERTIEFE = 0.3;                               // Klappen und Querruder: die hinteren 30 cm des Flügels
const M_KLAPPE = [0.72, 2.9], M_QUER = [2.9, 4.95];      // von … bis (Abstand von der Mitte)
const M_HOEHE_GELENK = -4.475;                          // Höhenruder: alles hinter dieser Linie
const M_SEITE = [[0.13, -4.57], [1.51, -5.07]];          // Seitenruder: Gelenk-Linie von unten [y, z] nach oben [y, z]
const M_PROP_AB = 2.1, M_SPINNER = 0.19;                // Propeller: alles vor z = 2,1; die Haube ist 19 cm dick
const M_FLUEGEL_Y = 0.6;                                // der Flügel liegt höher als das (am Gelenk sind es nur 0,73 bis 0,93 m)
function zerlege(huelle) {
  huelle.updateMatrixWorld(true);
  let quelle = null; huelle.traverse(o => { if (o.isMesh && !quelle) quelle = o; });
  let geo = quelle.geometry.clone().applyMatrix4(quelle.matrixWorld); const mat = quelle.material;
  if (geo.index) geo = geo.toNonIndexed();
  // Jede Ecke als Liste aller Werte (Ort, Richtung, Bild-Stelle …), jedes Dreieck als drei Ecken
  const namen = Object.keys(geo.attributes), groesse = namen.map(n => geo.attributes[n].itemSize);
  const ecke = i => namen.map(n => { const A = geo.attributes[n], w = []; for (let k = 0; k < A.itemSize; k++) w.push(A.array[i * A.itemSize + k]); return w; });
  const ip = namen.indexOf('position');
  let dreiecke = []; for (let i = 0; i < geo.attributes.position.count; i += 3) dreiecke.push([ecke(i), ecke(i + 1), ecke(i + 2)]);
  const ort = e => e[ip], mitte = D => [0, 1, 2].map(k => (ort(D[0])[k] + ort(D[1])[k] + ort(D[2])[k]) / 3);
  const misch = (u, v, t) => u.map((w, j) => w.map((x, k) => x + (v[j][k] - x) * t));
  // Schnitt: Dreiecke in der Nähe (wo(x, y, z)), die über die Linie d = 0 reichen, werden an der Linie in drei Dreiecke geteilt.
  // So entsteht eine glatte Kante statt einer Zickzack-Kante aus ganzen Dreiecken.
  const schneide = (d, wo) => {
    const neu = [];
    for (const D of dreiecke) {
      const m = mitte(D);
      if (!wo(m[0], m[1], m[2])) { neu.push(D); continue; }
      const w = D.map(e => d(...ort(e))), plus = w.map(x => x >= 0);
      if (plus[0] === plus[1] && plus[1] === plus[2]) { neu.push(D); continue; }
      const i = plus[0] !== plus[1] && plus[0] !== plus[2] ? 0 : plus[1] !== plus[0] && plus[1] !== plus[2] ? 1 : 2;   // die Ecke allein auf ihrer Seite
      const A = D[i], B = D[(i + 1) % 3], C = D[(i + 2) % 3], wa = w[i], wb = w[(i + 1) % 3], wc = w[(i + 2) % 3];
      const AB = misch(A, B, wa / (wa - wb)), AC = misch(A, C, wa / (wa - wc));
      neu.push([A, AB, AC], [AB, B, C], [AB, C, AC]);
    }
    dreiecke = neu;
  };
  const seiteZ = y => M_SEITE[0][1] + (y - M_SEITE[0][0]) / (M_SEITE[1][0] - M_SEITE[0][0]) * (M_SEITE[1][1] - M_SEITE[0][1]);
  const gelenkZ = a => M_HINTERKANTE(a) + M_RUDERTIEFE;
  // Nabe des Propellers: Mitte der Haubenspitze
  let nx = 0, ny = 0, nn = 0;
  for (const D of dreiecke) for (const e of D) if (ort(e)[2] > 2.35) { nx += ort(e)[0]; ny += ort(e)[1]; nn++; }
  const nabe = new THREE.Vector3(nn ? nx / nn : 0, nn ? ny / nn : 0, 2.19);
  // Die Schnitte: Flügel-Ruder (Gelenk-Linie und Enden), Höhenruder, Seitenruder, Propeller, Räder
  const amFluegel = (x, y, z) => y > M_FLUEGEL_Y && Math.abs(x) > 0.5 && Math.abs(x) < 5.2 && z < -0.4;
  schneide((x, y, z) => z - gelenkZ(Math.abs(x)), amFluegel);
  for (const a of [M_KLAPPE[0], M_KLAPPE[1], M_QUER[1]]) schneide((x, y, z) => Math.abs(x) - a, (x, y, z) => amFluegel(x, y, z) && z < gelenkZ(Math.abs(x)) + 0.1);
  const amHeck = (x, y, z) => z < -4.2 && y < 0.3 && y > -0.3;
  schneide((x, y, z) => z - M_HOEHE_GELENK, (x, y, z) => amHeck(x, y, z) && Math.abs(x) > 0.05);
  schneide((x, y, z) => Math.abs(x) - 0.1, (x, y, z) => amHeck(x, y, z) && z < M_HOEHE_GELENK + 0.1);
  schneide((x, y, z) => z - seiteZ(y), (x, y, z) => Math.abs(x) < 0.15 && y > 0.05 && z < -4.3);
  schneide((x, y, z) => y - 0.14, (x, y, z) => Math.abs(x) < 0.15 && z < -4.4 && y < 0.3);
  schneide((x, y, z) => z - M_PROP_AB, (x, y, z) => z > 1.95);
  schneide((x, y, z) => y + 0.6, (x, y, z) => y < -0.45 && y > -0.75);
  // Jedes Dreieck bekommt eine Schublade
  const art = (x, y, z) => {
    const a = Math.abs(x), s = x > 0 ? 'L' : 'R';
    if (z > M_PROP_AB) return Math.hypot(x - nabe.x, y - nabe.y) < M_SPINNER ? 'spinner' : 'blatt';
    if (y < -0.6) { if (a < 0.4 && z > 0.6) return 'rad0'; if (a > 0.7) return x > 0 ? 'rad1' : 'rad2'; }
    if (y > M_FLUEGEL_Y && z < gelenkZ(a)) {
      if (a > M_KLAPPE[0] && a <= M_KLAPPE[1]) return 'klappe' + s;
      if (a > M_QUER[0] && a <= M_QUER[1]) return 'quer' + s;
    }
    if (a > 0.1 && z < M_HOEHE_GELENK && y < 0.14 && y > -0.25) return 'hoehe';
    if (a < 0.1 && y > 0.14 && z < seiteZ(y)) return 'seite';
    return 'fest';
  };
  const fach = {};
  for (const D of dreiecke) { const m = mitte(D); (fach[art(...m)] || (fach[art(...m)] = [])).push(D); }
  // Eine Form aus einer Schublade
  const form = name => {
    const L = fach[name] || [], g = new THREE.BufferGeometry();
    namen.forEach((n, j) => {
      const A = new Float32Array(L.length * 3 * groesse[j]); let k = 0;
      for (const D of L) for (const e of D) for (const x of e[j]) A[k++] = x;
      g.setAttribute(n, new THREE.BufferAttribute(A, groesse[j]));
    });
    g.computeBoundingSphere(); return new THREE.Mesh(g, mat);
  };
  // Mittlere Höhe der Ecken eines Teils in der Nähe von a (für die Gelenk-Linie der Flügel-Ruder)
  const hoeheBei = (name, a) => {
    let sy = 0, n = 0;
    for (const D of fach[name] || []) for (const e of D) if (Math.abs(Math.abs(ort(e)[0]) - a) < 0.15) { sy += ort(e)[1]; n++; }
    return n ? sy / n : 0.8;
  };
  const gruppe = new THREE.Group();
  gruppe.add(form('fest'));
  // Teil an ein Gelenk hängen: Gruppe am Gelenk-Punkt, die Form darin zurückgeschoben
  const amGelenk = (name, ort, achse, eltern = gruppe) => {
    const gel = new THREE.Group(); gel.position.copy(ort); gel.userData.achse = achse.clone().normalize();
    const m = form(name); m.position.copy(ort).negate(); gel.add(m); eltern.add(gel); return gel;
  };
  const fluegelRuder = (name, [a0, a1]) => {
    const sg = name.endsWith('L') ? 1 : -1, ecke = a => new THREE.Vector3(sg * a, hoeheBei(name, a), M_HINTERKANTE(a) + M_RUDERTIEFE);
    const p0 = ecke(a0 + 0.1), p1 = ecke(a1 - 0.1), achse = p1.clone().sub(p0); if (achse.x < 0) achse.negate();
    return amGelenk(name, p0, achse);
  };
  const T = { gruppe, nabe, propRadius: 0.58 };
  T.klappeL = fluegelRuder('klappeL', M_KLAPPE); T.klappeR = fluegelRuder('klappeR', M_KLAPPE);
  T.querL = fluegelRuder('querL', M_QUER); T.querR = fluegelRuder('querR', M_QUER);
  T.hoehe = amGelenk('hoehe', new THREE.Vector3(0, 0.04, M_HOEHE_GELENK), new THREE.Vector3(1, 0, 0));
  T.seite = amGelenk('seite', new THREE.Vector3(0, M_SEITE[0][0], M_SEITE[0][1]), new THREE.Vector3(0, M_SEITE[1][0] - M_SEITE[0][0], M_SEITE[1][1] - M_SEITE[0][1]));
  // Räder mit Verkleidung federn nur hoch und runter (wie bei der selbst gebauten Lerche)
  T.raeder = ['rad0', 'rad1', 'rad2'].map(n => { const g = new THREE.Group(); g.add(form(n)); gruppe.add(g); return g; });
  // Propeller: Haube und Blätter drehen sich um die Nabe; bei schnellem Motor sieht man statt der Blätter die Scheibe
  T.prop = new THREE.Group(); T.prop.position.copy(nabe); gruppe.add(T.prop);
  for (const n of ['spinner', 'blatt']) { const m = form(n); m.position.copy(nabe).negate(); T.prop.add(m); if (n === 'blatt') T.blaetter = m; }
  // Lampen, Staurohr-Hülle und Bremskeile an die Stellen des Modells
  T.lampen = {
    rot: new THREE.Vector3(5.28, 1.0, 0.0), gruen: new THREE.Vector3(-5.28, 1.0, 0.0),
    blitzL: new THREE.Vector3(5.28, 1.0, -0.2), blitzR: new THREE.Vector3(-5.28, 1.0, -0.2),
    dreh: new THREE.Vector3(0, 1.64, -5.1), lande: new THREE.Vector3(1.6, 0.98, 0.33), heck: new THREE.Vector3(0, 0.12, -5.12)
  };
  T.huelle = new THREE.Vector3(0, 0.25, -0.65); T.keile = new THREE.Vector3(0, 0, -0.12);
  T.zahl = Object.fromEntries(Object.entries(fach).map(([k, v]) => [k, v.length]));
  return T;
}

// ---------------------------------------------------------------- Abgestellte Flugzeuge (eine feste Form, ein Zeichenaufruf)
// Gibt { form, stoff } für eine Lerche in der gewünschten Lackierung. Die Form steht mit den Rädern auf y = 0 und schaut nach +z.
const FORM_CACHE = {};
export function lercheGeparkt(lack = 'schule') {
  if (!FORM_CACHE.lerche) {
    const T = lercheTeile(), alles = new Teil().dazu(T.fest);
    for (const b of T.bewegt) alles.dazu(b.teil);
    for (const r of T.raeder) alles.dazu(r.teil);
    alles.dazu(T.prop, M4().makeTranslation(0, -0.18, 2.17).multiply(M4().makeRotationZ(0.6)));
    FORM_CACHE.lerche = new Teil().dazu(alles, schieb(0, 1.1, 0)).form();
  }
  return { form: FORM_CACHE.lerche, stoff: lackVon(lack) };
}
