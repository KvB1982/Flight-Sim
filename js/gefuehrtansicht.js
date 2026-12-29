// Flugsimulator – was man vom geführten Flug sieht: Jules Karte, der Rahmen um die wichtige Stelle, der Countdown.
// Den Ablauf rechnet js/gefuehrt.js. Hier steht nur, wo auf dem Bildschirm die Dinge liegen, auf die Jule zeigt (orte).
import { NUR_LESEN } from './gefuehrt.js';
import { brettOrte } from './instrumente.js';
import { ORTE, anflugStrasse } from './gefuehrt_flug.js';

const THREE = window.THREE, $ = id => document.getElementById(id);
const el = (tag, cls, text, eltern) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (eltern) eltern.appendChild(e); return e; };
const UHR = { fahrt: 'fahrt', hoehe: 'hoehe', horizont: 'horizont', vario: 'vario', kurs: 'kurs' };                        // Uhr im Brett
const ZELLE = { fahrt: 'fahrt', hoehe: 'hoehe', vario: 'steig', kurs: 'kurs', gas: 'gas', klappen: 'klappen' };              // Zelle in der Daten-Tabelle
const KNOPF = { gas: '.touch .schub', klappen: '.touch .klappenKnopf' };                                                    // Hebel und Knöpfe der Finger-Steuerung
const KASTEN = { plan: '#plankurz.an', funk: '#funk.an', karte: '#flugkarte.an' };                                          // Kästen im Flug von A nach B
let STRASSE = null;
// Dinge draußen: Punkte in der Welt (Lerchenfeld, Bahn 36). f = Flugzeug, für alles, was vor der Nase liegt
const DRAUSSEN = {
  windsack: () => [[27, 3, 200], [33, 8, 200]],
  mitte: f => { const z = Math.max(f.p[2] + 60, 20); return [[-6, 0, z], [6, 0, z], [0, 0, Math.max(z + 60, 990)]]; },
  bahnende: () => [[-14, 0, 1000], [14, 0, 1000], [0, 9, 1000]],
  bahn: () => [[-14, 0, 0], [14, 0, 0], [-14, 0, 1000], [14, 0, 1000]],
  aufsetzpunkt: () => ORTE.aufsetzpunkt, bahnendeK: () => ORTE.bahnendeK,
  // das Stück der hellen Straße etwa 900 m voraus
  strasse: f => { STRASSE ??= anflugStrasse(); let n = 0, d = 1e9; STRASSE.forEach((p, i) => { const e = Math.hypot(p.x - f.p[0], p.z - f.p[2]); if (e < d) { d = e; n = i; } }); const p = STRASSE[Math.min(STRASSE.length - 1, n + 36)]; return [[p.x - 30, p.y - 22, p.z], [p.x + 30, p.y + 22, p.z]]; },
  papi: () => [[18, 0, 150], [33, 0, 150], [26, 4, 150]]
};

export class GefuehrtAnsicht {
  // tu = { weiter, nochmal, touch }
  constructor(kamera, cockpit, tu) {
    this.kamera = kamera; this.cockpit = cockpit; this.tu = tu; this.karte = $('gef'); this.c = $('gefRahmen'); this.stand = ''; this.v = new THREE.Vector3(); this.seit = 0; this.unten = null;
  }
  zu() { this.karte.classList.remove('an'); this.stand = ''; this.c.style.display = 'none'; this.unten = null; }
  // Rechtecke auf dem Bildschirm, auf die der Name zeigt (keins, wenn es gerade nicht zu sehen ist)
  orte(name, f, W, H, d3, brett) {
    const r = [], dom = q => { const e = document.querySelector(q), b = e && e.getBoundingClientRect(); if (b && b.width && getComputedStyle(e).visibility !== 'hidden') r.push([b.left - 5, b.top - 5, b.width + 10, b.height + 10]); };
    const punkte = (ps, rand) => {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const p of ps) { this.v.set(...p); const vorn = this.v.clone().applyMatrix4(this.kamera.matrixWorldInverse).z < -0.05; if (!vorn) continue; this.v.project(this.kamera); const x = (this.v.x + 1) / 2 * W, y = (1 - this.v.y) / 2 * H; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      if (x1 < 0 || x0 > W || y1 < 0 || y0 > H || x1 < x0) return;
      x0 = Math.max(4, x0 - rand); y0 = Math.max(4, y0 - rand); r.push([x0, y0, Math.min(W - 4, x1 + rand) - x0, Math.min(H - 4, y1 + rand) - y0]);
    };
    if (UHR[name] && d3) { const u = this.cockpit.ort(UHR[name]); punkte(u, 4); }
    else if (UHR[name] && brett) { const B = brettOrte(W, H), [x, y] = B[UHR[name]]; r.push([x - B.r - 4, y - B.r - 4, B.r * 2 + 8, B.r * 2 + 8]); }
    if (KNOPF[name]) dom(KNOPF[name]); if (KASTEN[name]) dom(KASTEN[name]);
    if (name === 'navi') { const n = this.tu.navi(); if (n) r.push([n[0] - 4, n[1] - 4, n[2] + 8, n[3] + 8]); }
    if (!r.length && d3 && (name === 'gas' || name === 'klappen')) punkte(this.cockpit.ort(name), 14);
    if (ZELLE[name]) dom(`#daten.an [data-id="${ZELLE[name]}"]`);
    if (DRAUSSEN[name]) punkte(DRAUSSEN[name](f), 16);
    return r;
  }
  // jedes Bild
  male(G, f, sek, d3, brett) {
    this.seit += sek; const s = G.s, W = window.innerWidth, H = window.innerHeight;
    const alle = s && G.zustand !== 'ende' && G.zustand !== 'rueck' && !(s.schau && Math.abs(this.kopf || 0) < Math.abs(s.schau) * 0.8) ? s.blick.map(n => this.orte(n, f, W, H, d3, brett)) : [];
    this.schreibe(G, alle, H);
    // der Rahmen: angehalten ist alles andere dunkler, im Flug bleibt nur ein feiner Rand
    const c = this.c, dpr = Math.min(window.devicePixelRatio || 1, 2), g = c.getContext('2d');
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    c.style.display = 'block'; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const halt = G.zustand === 'halt', R = alle.flat();
    if (halt || G.zustand === 'rueck') { g.fillStyle = 'rgba(6,10,14,0.42)'; g.fillRect(0, 0, W, H); }
    for (const [x, y, w, h] of R) {
      if (halt) { g.save(); g.beginPath(); g.roundRect(x, y, w, h, 12); g.clip(); g.clearRect(x, y, w, h); g.restore(); }
      g.lineWidth = halt ? 4 + Math.sin(this.seit * 5) : 2; g.strokeStyle = halt ? '#ffd23c' : 'rgba(255,210,60,0.55)'; g.beginPath(); g.roundRect(x, y, w, h, 12); g.stroke();
    }
    if (G.zustand === 'zaehlen') { const n = Math.ceil(G.zaehler); g.font = '700 110px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeStyle = 'rgba(8,12,16,0.8)'; g.strokeText(n, W / 2, H * 0.36); g.fillStyle = '#ffd23c'; g.fillText(n, W / 2, H * 0.36); }
  }
  // Jules Karte – nur neu geschrieben, wenn sich der Schritt oder der Zustand ändert
  schreibe(G, alle, H) {
    const k = this.karte, an = G.zustand === 'halt' || G.zustand === 'rueck', stand = an ? G.zustand + G.nr + G.art : '';
    if (an && this.unten === null && alle.length) this.unten = !!(alle[0][0] && alle[0][0][1] + alle[0][0][3] / 2 < H * 0.47);      // liegt die wichtige Stelle oben im Bild, kommt die Karte nach unten
    k.classList.toggle('unten', !!this.unten);
    if (stand === this.stand) return; this.stand = stand; k.classList.toggle('an', an); this.unten = null; if (!an) return;
    this.seit = 0; k.innerHTML = ''; k.scrollTop = 0;
    const s = G.s, kopf = el('div', 'gKopf', null, k); el('b', '', 'Jule', kopf); el('span', '', `${s.phase} · Schritt ${G.nr + 1} von ${G.F.schritte.length}`, kopf);
    const reihe = () => el('div', 'gKnoepfe', null, k), knopf = (text, cls, tu, eltern) => { const b = el('button', cls, text, eltern); b.onclick = () => { b.blur(); tu(); }; return b; };
    if (G.zustand === 'rueck') {
      const r = G.rueck; el('p', 'gWar', r.war, k); el('p', '', r.besser + ' ' + r.wie, k); el('p', 'gWoran', '🎯 ' + r.woran, k);
      const z = reihe(); knopf('↺ Nochmal üben', 'an', this.tu.nochmal, z); if (!r.bruch) knopf('Weiter ▶', '', this.tu.weiter, z); return;
    }
    if (G.lob) el('p', 'gLob', '✔ ' + G.lob, k);
    const kurz = G.art === 'kurz';
    if (!kurz) { el('p', '', s.was, k); el('p', 'gLesen', '👁 ' + s.lesen, k); el('p', 'gWarum', '💡 ' + s.warum, k); }
    if (s.auftrag) { el('p', 'gAuftrag', '🎯 ' + s.auftrag, k); el('p', 'gTipp', s.tipp[this.tu.touch ? 1 : 0], k); }
    if (s.mehr && !kurz) { const d = el('details', '', null, k); el('summary', '', 'Mehr wissen', d); el('p', '', s.mehr, d); }
    knopf(NUR_LESEN(s) ? 'Weiter ▶' : 'Verstanden – los ▶', 'an gross', this.tu.weiter, reihe());
  }
}
