// Flugsimulator – die Abfertigung in 3D (js/abfertigung.js rechnet, hier sieht man es): Tankwagen, Gepäckwagen, Förderband, Bus und Schlepper
// fahren vor und wieder weg, Fluggäste gehen über die Treppe, Leute in Warnwesten putzen und prüfen.
// Alles steht im Maß des Flugzeugs: x = links, z = vorn, Nullpunkt = Schwerpunkt am Boden.
// Die Menschen kommen aus dem Schwester-Spiel Powershot (dort Besucher auf dem Turniergelände, aus MakeHuman gebaut, CC0): sieben Leute,
// jeder in 13 festen Haltungen – acht Bilder eines Doppelschritts, Stehen, Handy, Foto, Hände in den Hüften, Reden.
import { GLTFLoader } from '../lib/GLTFLoader.js';
import { Formen, formenStoff, gepaeckZug, tankwagen, foerderband, bus, schleppFahrzeug } from './flugplatzbau.js';
import { SEK_JE_MIN } from './abfertigung.js';
const THREE = window.THREE;

const STEH = 8, HANDY = 9, HUEFTEN = 11, REDEN = 12, SCHRITT = 1.3, GEHEN = 1.9;      // GEHEN = m/s, etwas flott, weil die Uhr schneller läuft
const HEMDEN = [0xf4f2ec, 0x24365a, 0x9cc0e4, 0xd8483c, 0x2e7a52, 0xf0d87a, 0xe8a8b8, 0x3a3e46], WESTE = 0xd8f020;
// Tür hinten links, Treppe, Bus; Ladeluke vorn links
// Der Jet ist höher und länger als der Reiher. nase = so weit vorn wartet der Schlepper, tank = Mitte des Tankwagens, putz = so weit rückt der Putzwagen, zug = Gepäckwagen
const MASSE = {
  reiher: { TUER: [1.35, 1.62, -8.6], UNTEN: [4.3, 0, -8.6], BUS: [13.5, 0, -9.5], LUKE: [4.9, 0, 6.6], nase: 18.5, tank: [-8.5, -4], putz: [0, 0], zug: [11.5, 9] },
  kranich: { TUER: [2.0, 3.78, -12.6], UNTEN: [8.0, 0, -12.6], BUS: [18.5, 0, -13.5], LUKE: [5.2, 0, 9.4], nase: 23.5, tank: [-12.5, -5], putz: [3.5, -6], zug: [12, 12] }
};
let TUER, UNTEN, BUS, LUKE, MA;

let leute = null;
const ladeLeute = () => leute ??= Promise.all([1, 2, 3, 4, 5, 6, 7].map(n => new Promise(ok => new GLTFLoader().load(new URL(`../modelle/leute/b${n}.glb`, import.meta.url).href, g => {
  const bilder = []; let map = null; g.scene.traverse(o => { if (o.isMesh) { bilder.push(o.geometry); map = o.material.map; } }); if (map) map.encoding = THREE.LinearEncoding; ok({ bilder, map, bunt: n === 4 });
}, undefined, () => ok(null))))).then(l => l.filter(Boolean));
const stoffe = new Map();
function stoff(L, farbe) { const k = L.map.uuid + farbe; if (!stoffe.has(k)) stoffe.set(k, new THREE.MeshLambertMaterial({ map: L.map, color: L.bunt ? 0xffffff : farbe })); return stoffe.get(k); }

function wagen(bau) { const F = new Formen(); bau(F); const m = new THREE.Mesh(F.form(), formenStoff()); m.castShadow = m.receiveShadow = true; return m; }
const weich = k => k * k * (3 - 2 * k), misch = (a, b, k) => a + (b - a) * k;

export class TorBild {
  constructor(szene) {
    this.szene = szene; this.g = new THREE.Group(); this.g.visible = false; szene.add(this.g); this.da = false;
  }
  baue(art) {
    this.da = true; this.art = art; MA = MASSE[art] || MASSE.reiher; ({ TUER, UNTEN, BUS, LUKE } = MA); while (this.g.children.length) this.g.remove(this.g.children[0]); const g = this.g, W = this.wagen = {};
    // dort = Parkposition weit weg, hier = am Flugzeug (Verschiebung des Netzes, das schon an der richtigen Stelle gebaut ist)
    const neu = (name, bau, dort) => { const m = wagen(bau); m.position.set(...dort); g.add(m); W[name] = { m, dort, k: 0 }; };
    neu('tank', F => tankwagen(F, ...MA.tank), [-8, 0, 55]);
    neu('zug', F => gepaeckZug(F, ...MA.zug, 3), [6, 0, 60]);
    neu('band', F => foerderband(F, LUKE[0] + 0.9, LUKE[2], 1.7), [26, 0, 22]);
    neu('bus', F => bus(F, BUS[0] + 1.9, BUS[2] - 2, 0.12), [8, 0, -70]);
    neu('schlepper', F => schleppFahrzeug(F, MA.nase), [0, 0, 32]);
    neu('putz', F => F.mit(MA.putz[0], 0, MA.putz[1], 0, 0, () => { F.kiste(9, 0.45, -14.5, 1.9, 1.9, 4.4, 0xf2f2ee); F.kiste(9, 1.35, -12.9, 1.92, 0.7, 1.1, 0x26323c); F.kiste(9, 0.9, -14.9, 1.93, 0.35, 3.4, 0x3aa06a); for (const a of [0.9, -0.9]) for (const b of [-13.2, -16]) F.teil('rolle6', 9 + a, 0.4, b, 0.8, 0.3, 0.8, 0x1a1a1a, 0, 0, Math.PI / 2); }), [30, 0, -40]);
    const treppe = wagen(F => { const n = Math.round(TUER[1] / 0.23), lang = Math.hypot(UNTEN[0] - TUER[0], TUER[1]); for (let i = 0; i < n; i++) F.kiste(misch(TUER[0] + 0.3, UNTEN[0], (i + 0.5) / n), misch(TUER[1], 0.05, (i + 0.5) / n) - 0.1, TUER[2], (UNTEN[0] - TUER[0]) / n * 1.1, 0.1, 1.0, 0xb9bec4);
      for (const s of [-0.55, 0.55]) F.teil('kiste', (TUER[0] + UNTEN[0]) / 2 + 0.1, TUER[1] / 2 + 0.75, TUER[2] + s, lang, 0.06, 0.06, 0xd8dcde, 0, 0, -Math.atan2(TUER[1], UNTEN[0] - TUER[0])); for (const [a, b] of [[14, -2], [-14, -2], [0, 16], [3.5, -15], [-3.5, -15]]) F.teil('kegel', a, 0.35, b, 0.5, 0.7, 0.5, 0xff6a1f); });
    g.add(treppe); this.treppe = treppe;
    // Koffer: wandern über das Förderband
    this.koffer = []; const FARB = [0x2c4f8a, 0xb03028, 0x2c6a3a, 0x3a3e46, 0xc89030, 0x7a3a8a];
    for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.32, 0.5), new THREE.MeshLambertMaterial({ color: FARB[i % 6] })); m.castShadow = true; g.add(m); this.koffer.push(m); }
    this.menschen = []; ladeLeute().then(L => { if (!L.length) return; this.L = L; for (let i = 0; i < 22; i++) { const l = L[i % L.length], m = new THREE.Mesh(l.bilder[STEH], stoff(l, i < 16 ? HEMDEN[(i * 5) % 8] : WESTE)); m.castShadow = true; m.visible = false; g.add(m); this.menschen.push({ m, l }); } });
  }
  // an das Flugzeug stellen
  zeige(f, boden) { if (this.art !== (f.T.duese ? 'kranich' : 'reiher')) this.baue(f.T.duese ? 'kranich' : 'reiher'); this.g.visible = true; this.f = f; this.boden = boden; for (const w of Object.values(this.wagen)) w.k = 0; this.wagen.bus.k = 1; this.uhr = 0; }
  weg() { this.g.visible = false; }
  mensch(i, x, y, z, blick, bild) { const M = this.menschen[i]; if (!M) return; M.m.visible = true; M.m.geometry = M.l.bilder[bild]; M.m.position.set(x, y, z); M.m.rotation.y = blick; }
  // jedes Bild. A = Abfertigung, schub = so viele Meter ist das Flugzeug schon zurückgeschoben, steht = Uhr angehalten (Frage offen)
  schritt(A, sek, schub, ort, kurs, steht) {
    this.g.position.set(ort[0], this.boden, ort[2]); this.g.rotation.y = -kurs; if (!steht) this.uhr += sek;
    const an = id => A.von(id).zustand === 'laeuft', offen = id => A.von(id).zustand === 'offen', fertig = id => A.fertigDienst(id), W = this.wagen, los = an('weg') || fertig('weg');
    const soll = { tank: an('tanken'), zug: an('ladenAus') || an('ladenEin') || (fertig('ladenAus') && !fertig('ladenEin')), band: !offen('ladenAus') && !fertig('ladenEin'), putz: an('putzen'), bus: an('aus') || an('ein') || offen('aus') || (fertig('putzen') && offen('ein')), schlepper: los };
    for (const k in W) { const w = W[k]; w.k = Math.max(0, Math.min(1, w.k + (soll[k] ? 1 : -1) * sek / (k === 'schlepper' ? 1.4 : 3.2))); const e = 1 - weich(w.k); w.m.position.set(w.dort[0] * e, 0, w.dort[2] * e); w.m.visible = w.k > 0.02; }
    W.schlepper.m.position.y = 0; this.treppe.visible = !los;
    for (const M of this.menschen) M.m.visible = false;
    // Fluggäste: im Gänsemarsch zwischen Tür und Bus. Wo jeder ist, folgt aus der Zeit seit Beginn des Dienstes.
    const wegLang = Math.hypot(UNTEN[0] - TUER[0], TUER[1]), lang = wegLang + Math.hypot(BUS[0] - UNTEN[0], BUS[2] - UNTEN[2]);
    const reihe = (id, rein) => {
      const d = A.von(id); if (d.zustand !== 'laeuft') return; const t = (d.dauer - d.rest) * SEK_JE_MIN, ganz = d.dauer * SEK_JE_MIN, n = 14, takt = Math.max(0.45, (ganz - lang / GEHEN) / n);
      for (let i = 0; i < n; i++) {
        let s = (t - i * takt) * GEHEN; if (s < 0 || s > lang) continue; const schritt = Math.floor((s / SCHRITT + i * 0.37) % 1 * 8) % 8; if (rein) s = lang - s;
        const auf = s < wegLang, k = auf ? s / wegLang : (s - wegLang) / (lang - wegLang), a = auf ? TUER : UNTEN, b = auf ? UNTEN : BUS, dx = b[0] - a[0], dz = b[2] - a[2];
        this.mensch(i, misch(a[0], b[0], k), misch(a[1], b[1], k), misch(a[2], b[2], k) + (auf ? 0 : Math.sin(i * 2.4) * 0.35), Math.atan2(dx, dz) + (rein ? Math.PI : 0), schritt);
      }
    };
    reihe('aus', false); reihe('ein', true);
    // Leute in Warnwesten: Gepäck, Tankwart, Putzen, Ladeplan
    const g = Math.floor(this.uhr * 0.7) % 2;
    if (W.band.k > 0.9) { this.mensch(16, LUKE[0] + 4.6, 0, LUKE[2] + 1.5, -1.9, an('ladenAus') || an('ladenEin') ? g ? REDEN : HUEFTEN : STEH); this.mensch(17, LUKE[0] + 1, 0, LUKE[2] - 2, 0.3, STEH); }
    if (W.tank.k > 0.9) this.mensch(18, MA.tank[0] + 1.9, 0, MA.tank[1] + 2.6, -0.8, g ? HUEFTEN : STEH);
    if (an('putzen')) { this.mensch(19, UNTEN[0] + 1.4, 0, UNTEN[2] - 1.6, -1.2, REDEN); this.mensch(20, misch(UNTEN[0], TUER[0], 0.5), TUER[1] * 0.5, TUER[2], -Math.PI / 2, STEH); }
    if (an('waage') || los) this.mensch(21, los ? 6.5 : 3.2, 0, los ? MA.nase - 1.5 : MA.nase - 7, los ? -2.4 : -2.2, los ? g ? REDEN : STEH : HANDY);
    // Koffer auf dem Band: hinunter beim Ausladen, hinauf beim Einladen
    const rauf = an('ladenEin'), laeuft = (rauf || an('ladenAus')) && W.band.k > 0.95; this.koffer.forEach((m, i) => { m.visible = laeuft; let k = (this.uhr * 0.16 + i / 9) % 1; if (rauf) k = 1 - k; m.position.set(misch(2.6, 9.0, k), misch(2.35, 0.95, k) + 0.12, LUKE[2]); m.rotation.y = i * 0.9; });
  }
}
