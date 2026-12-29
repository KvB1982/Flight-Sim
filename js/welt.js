// Flugsimulator – die Welt in 3D: Himmel, Gelände, Flugplatz mit Bahn, PAPI-Lichter, Windsack, Bäume, Häuser.
// Alles aus einfachen Formen und selbst gemalten Bildern. three.js kommt als normales Skript (window.THREE).
import { PLATZ, bodenHoehe, PAPI_WINKEL, anflug, platzrunde, anflugweg } from './platz.js';
import { PLAETZE } from './region.js';
import { Gelaende, baueSeen, baueBaender, wasserZeit } from './gelaende3d.js';
import { baueWahrzeichen } from './stadt.js';
import { Landschaft } from './landschaft.js';
import { baueFlugplatz, modelleNachbauen } from './flugplatzbau.js';
import { flaechen } from './flugplaetze.js';
import { WetterBild } from './wetterbild.js';
import { anflugStrasse } from './gefuehrt_flug.js';
import { Himmel, Schlagschatten, mitWolkenSchatten } from './himmel.js';

const THREE = window.THREE;
const zufall = saat => () => { saat = (saat * 1664525 + 1013904223) >>> 0; return saat / 4294967296; };

// ---------------------------------------------------------------- gemalte Bilder
function bild(w, h, male) { const c = document.createElement('canvas'); c.width = w; c.height = h; male(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; }
function sprenkel(g, w, h, farben, n, r) { const z = zufall(7); for (let i = 0; i < n; i++) { g.fillStyle = farben[Math.floor(z() * farben.length)]; g.globalAlpha = 0.25 + z() * 0.4; g.fillRect(z() * w, z() * h, 1 + z() * r, 1 + z() * r); } g.globalAlpha = 1; }

// Die Bahn als ein langes Bild: Asphalt, Mittellinie, Schwellen-Streifen, die beiden Bahn-Zahlen, Zielpunkt-Balken.
// Bei einem Grasplatz: gemähter Streifen mit weißen Marken am Rand.
const FEIN_WEIT = 9000, FEIN_GROSS = 15000;      // so nah muss die Kamera sein, damit ein Flugplatz mit allen Häusern gezeigt wird
// Windsack: rot-weiße Ringe wie echt
function sackBild() {
  return bild(64, 64, g => { for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#f4f1ea' : '#f0571c'; g.fillRect(0, i * 64 / 5, 64, 64 / 5 + 1); } });
}
function bahnBild(B) {
  const P = 8, W = Math.round(B.breit * P), H = B.lang >= 1000 ? 4096 : 2048, m = H / B.lang;      // quer 8 Punkte pro Meter, längs 3 bis 4
  return bild(W, H, (g) => {
    if (B.belag === 'gras') {
      g.fillStyle = '#365a22'; g.fillRect(0, 0, W, H);
      sprenkel(g, W, H, ['#30521e', '#3f6628', '#385c23'], 7000, 5);
      for (let z = 0; z < B.lang; z += 16) { g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, z * m, W, 8 * m); }      // Mäh-Streifen
      g.fillStyle = '#f4f4ee';
      for (let z = 0; z <= B.lang; z += 50) { g.fillRect(0, H - z * m - 3 * m, 10, 3 * m); g.fillRect(W - 10, H - z * m - 3 * m, 10, 3 * m); }
      g.fillRect(0, 0, W, 2 * m); g.fillRect(0, H - 2 * m, W, 2 * m);
      return;
    }
    g.fillStyle = '#3b3d40'; g.fillRect(0, 0, W, H);
    sprenkel(g, W, H, ['#2f3133', '#46494c', '#505356'], 9000, 5);
    g.fillStyle = '#e9e9e4';
    g.fillRect(2, 0, 3, H); g.fillRect(W - 5, 0, 3, H);                             // Randlinien
    for (let z = 90; z < B.lang - 90; z += 50) g.fillRect(W / 2 - 2, H - (z + 30) * m, 4, 30 * m);     // Mittellinie
    for (const ende of [0, 1]) {
      g.save();
      if (ende) { g.translate(W, 0); g.scale(-1, 1); } else { g.translate(0, H); g.scale(1, -1); }   // jedes Ende von seiner Seite aus malen
      for (let i = 0; i < 8; i++) g.fillRect(14 + i * (W - 28) / 8 + 3, 6 * m, (W - 28) / 8 - 8, 30 * m);  // Schwellen-Streifen („Zebra“)
      g.fillRect(W * 0.2, B.zielpunkt * m, W * 0.16, 45 * m); g.fillRect(W * 0.64, B.zielpunkt * m, W * 0.16, 45 * m);   // Zielpunkt
      g.restore();
    }
    // Zahlen: Wer in Richtung der ersten Bahn landet (in Lerchenfeld nach Norden), liest die erste Zahl
    g.font = `bold ${Math.round(W * 0.42)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const zahl = (text, y, kopf) => { g.save(); g.translate(W / 2, y); if (kopf) g.rotate(Math.PI); g.scale(1, m * 30 / (W * 0.42)); g.fillText(text, 0, 0); g.restore(); };
    zahl(B.bahnen[0], H - 62 * m, false); zahl(B.bahnen[1], 62 * m, true);
  });
}


export class Welt {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.localClippingEnabled = true;      // das 3D-Cockpit schneidet das Flugzeug innen weg (js/flugzeugbau.js, KABINE)
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.szene = new THREE.Scene();
    this.kamera = new THREE.PerspectiveCamera(62, 1, 0.3, 140000);
    this.szene.fog = new THREE.Fog(0xbcd3e6, 4000, 95000);            // klare Sicht: Von München aus sieht man die Alpen
    this.baueHimmel(); this.baueLicht(); this.baueGelaende(); this.bauePlatz(); this.baueSchatten();
    // Flugwege in der Luft: die Platzrunde (Tore alle 600 m) und der Anflug-Tunnel (Tore alle 250 m). main.js schaltet sie an und aus.
    this.wege = { runde: this.baueWeg(platzrunde(), 600, 34, 22), anflug: this.baueWeg(anflugweg(), 250, 26, 17), koenigsdorf: this.baueWeg(anflugStrasse(), 500, 32, 22) }; this.weg = this.wege.runde;
    this.wetterBild = new WetterBild(this);      // Wolkendecke, Sicht, Nacht und Lichter (Stufe 5, js/wetterbild.js)
    this.groesse();
    window.addEventListener('resize', () => this.groesse());
  }
  groesse() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false); this.kamera.aspect = w / h; this.kamera.updateProjectionMatrix();
  }
  // Himmel, Sonne, Haufenwolken und Wolkenschatten: js/himmel.js
  baueHimmel() { const H = this.luft = new Himmel(this.szene); this.himmel = H.kugel; this.wolken = H.wolken.mesh; }
  baueLicht() {
    const hell = new THREE.HemisphereLight(0xdfeeff, 0x6d6c5e, 0.95); this.szene.add(hell);
    const s = new THREE.DirectionalLight(0xfff3dc, 1.0); s.position.set(-0.5, 0.8, -0.4); this.szene.add(s);
    this.schlag = new Schlagschatten(this.renderer, this.szene, s);
    this.licht = { himmel: hell, sonne: s };      // unter einer Wolkendecke macht wetterbild.js beides trüber
  }
  baueGelaende() {
    // Das Alpenvorland: Gelände, das mit dem Flugzeug mitwandert, dazu Seen, Flüsse, Autobahnen und Städte (js/gelaende3d.js)
    this.gelaende = new Gelaende(this.szene); this.gelaende.schritt(0, 0);
    baueSeen(this.szene); baueBaender(this.szene); baueWahrzeichen(this.szene);
    // Dörfer, Höfe, Städte, Landstraßen und Bäume in der Nähe der Kamera (js/landschaft.js)
    this.landschaft = new Landschaft(this.szene);
    // eine Landstraße beim Heimatplatz als Landmarke
    const band = (punkte, breit, farbe, y) => {
      const kurve = new THREE.CatmullRomCurve3(punkte.map(p => new THREE.Vector3(p[0], 0, p[1]))), n = 120, v = [], idx = [];
      for (let i = 0; i <= n; i++) {
        const p = kurve.getPoint(i / n), t = kurve.getTangent(i / n), qx = t.z, qz = -t.x, l = Math.hypot(qx, qz) || 1;
        for (const s of [-1, 1]) { const x = p.x + s * qx / l * breit / 2, zz = p.z + s * qz / l * breit / 2; v.push(x, bodenHoehe(x, zz) + y, zz); }
        if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals();
      this.szene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: farbe, side: THREE.DoubleSide })));
    };
    band([[-2900, -1400], [-900, -1300], [-300, -900], [-260, 300], [-900, 1900], [-2800, 2600]], 9, 0x55585c, 0.3);
  }
  // Alle sechs Flugplätze. Jeder wird in seinem eigenen Maß gebaut (Bahnanfang = 0, die Bahn läuft nach +z) und dann an seinen Ort gedreht.
  bauePlatz() {
    this.saecke = []; this.plaetzeFein = [];
    for (const B of PLAETZE) this.baueEinenPlatz(B);
  }
  baueEinenPlatz(B) {
    const S = new THREE.Group(); S.position.set(B.x, B.hoehe, B.z); S.rotation.y = -B.kurs; this.szene.add(S);
    const L = B.lang, Br = B.breit, asphalt = B.belag !== 'gras', V = B.vorfeld;
    const flach = (w, l, x, z, farbe, y = 0.03, map) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mitWolkenSchatten(new THREE.MeshLambertMaterial({ color: farbe, map: map || null, polygonOffset: true, polygonOffsetFactor: -1 - y * 30, polygonOffsetUnits: -1 - y * 30 }), 'platz')); m.receiveShadow = true;
      m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); S.add(m); return m; };
    // Bild oben = fernes Ende. Eine liegende Fläche zeigt ihr „oben“ nach −z, deshalb um die Hochachse drehen.
    const bahn = flach(Br, L, 0, L / 2, 0xffffff, 0.05, bahnBild(B)); bahn.rotation.z = Math.PI;
    const grau = asphalt ? 0x4a4c50 : 0x2f521d;                               // Rollwege: Asphalt oder kurz gemähtes Gras
    // Rollwege, Vorfelder und gelbe Rolllinien: dieselben Rechtecke wie auf der Flugplatzkarte (flaechen in js/flugplaetze.js)
    for (const f of flaechen(B)) {
      if (f.art === 'linie') { if (asphalt) flach(f.w, f.l, f.x, f.z, 0xe8c63a, 0.06); }
      else if (f.art === 'vorfeld') flach(f.w, f.l, f.x, f.z, asphalt ? 0x505357 : 0x2b4a1b, 0.04);
      else flach(f.w, f.l, f.x, f.z, grau, 0.035);
    }
    // München hat eine zweite Bahn, gleich gerichtet, weit daneben
    const bahnen = [{ x: 0, z: 0, lang: L, breit: Br }];
    if (B.bahn2) { const Z = B.bahn2, b2 = flach(Z.breit, Z.lang, Z.x, Z.z + Z.lang / 2, 0xffffff, 0.05, bahnBild({ ...B, breit: Z.breit, lang: Z.lang })); b2.rotation.z = Math.PI; bahnen.push(Z); }
    // Häuser, Turm, abgestellte Flugzeuge, Autos, Bäume: je Platz anders, nach dem echten Vorbild (js/flugplaetze.js, js/flugplatzbau.js).
    // Gezeigt wird das nur in der Nähe (schritt), von weit weg sieht man nur Bahn und Vorfeld.
    const { fein, modelle } = baueFlugplatz(B); S.add(fein); this.plaetzeFein.push({ B, fein, modelle, fertig: false });
    // Windsack: ein Mast und ein Kegel, der sich in den Wind dreht (steht in der Welt, nicht im gedrehten Platz)
    const sx = B.x + 30 * Math.cos(B.kurs) - 200 * Math.sin(B.kurs), sz = B.z + 30 * Math.sin(B.kurs) + 200 * Math.cos(B.kurs);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6), new THREE.MeshLambertMaterial({ color: 0xdddddd })); mast.position.set(sx, B.hoehe + 3, sz); this.szene.add(mast);
    const sack = new THREE.Group(); sack.position.set(sx, B.hoehe + 6, sz); this.szene.add(sack);
    const tuete = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3.2, 10, 1, true), new THREE.MeshLambertMaterial({ map: sackBild(), side: THREE.DoubleSide }));
    tuete.rotation.x = -Math.PI / 2; tuete.position.z = 1.6; sack.add(tuete); this.saecke.push(sack);
    // PAPI: je vier Lampen links neben der Bahn (vom Anflug aus gesehen), an beiden Enden – nur am Heimatplatz
    if (B.id === 'lerchenfeld') this.papi = [36, 18].map(richtung => {
      const nord = richtung === 36, z = nord ? PLATZ.zielpunkt : L - PLATZ.zielpunkt, lampen = [];
      for (let i = 0; i < 4; i++) {
        const x = (nord ? 1 : -1) * (Br / 2 + 8 + i * 4);                 // links vom Anflug: beim Flug nach Norden ist links +x
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true })); l.position.set(x, 1.0, z); l.renderOrder = 61; S.add(l);      // nach dem Nacht-Schleier gemalt: leuchtet auch nachts
        lampen.push(l);
      }
      // die äußerste Lampe gehört zum kleinsten Winkel
      return { richtung, lampen: lampen.reverse() };
    });
    if (!asphalt) return;
    // Bahnlichter am Rand, damit man die Bahn auch von weit sieht
    const licht = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff6c8, fog: false }), bahnen.length * (2 * 21 + 24)), M = new THREE.Matrix4();
    let n = 0;
    for (const b of bahnen) {
      for (let i = 0; i <= 20; i++) for (const s of [-1, 1]) { M.makeTranslation(b.x + s * (b.breit / 2 + 1.5), 0.4, b.z + i * b.lang / 20); licht.setMatrixAt(n++, M); }
      for (let i = 0; i < 12; i++) for (const zz of [-3, b.lang + 3]) { M.makeTranslation(b.x - b.breit / 2 + 1 + i * (b.breit - 2) / 11, 0.4, b.z + zz); licht.setMatrixAt(n++, M); }
    }
    licht.frustumCulled = false; S.add(licht);
  }
  baueSchatten() {
    // dunkler Fleck unter dem Flugzeug: Daran sieht man beim Landen, wie hoch man noch ist
    const b = bild(64, 64, (g) => { const v = g.createRadialGradient(32, 32, 2, 32, 32, 30); v.addColorStop(0, 'rgba(0,0,0,0.55)'); v.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = v; g.fillRect(0, 0, 64, 64); });
    this.schatten = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: b, transparent: true, depthWrite: false }));
    this.schatten.rotation.x = -Math.PI / 2; this.szene.add(this.schatten);
  }
  // Der perfekte Flugweg der Platzrunde als blasse Straße in der Luft. Die Straße liegt ein Stück UNTER dem Flugweg,
  // damit man sie wie eine Straße unter sich sieht (genau auf Augenhöhe wäre sie nur ein Strich). Wer über ihr bleibt
  // und durch die Tore fliegt, fliegt richtig. Nah am Boden (Start und Aufsetzen) hört sie auf.
  baueWeg(punkte, torAbstand, RB, RH) {
    const TIEFER = 28, BREIT = 46, P = punkte.filter(p => p.y - (p.b || 0) > TIEFER + 8), gr = new THREE.Group();
    const ort = [], uv = [], idx = [];
    P.forEach((p, i) => {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l;
      ort.push(p.x + nx * BREIT / 2, p.y - TIEFER, p.z + nz * BREIT / 2, p.x - nx * BREIT / 2, p.y - TIEFER, p.z - nz * BREIT / 2); uv.push(0, p.s / 150, 1, p.s / 150);
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(ort, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    // Bild der Straße: blasse Fläche, hellere Ränder, ein Pfeil in Flugrichtung
    const b = bild(64, 256, g => {
      g.clearRect(0, 0, 64, 256); g.fillStyle = 'rgba(120,225,255,0.16)'; g.fillRect(0, 0, 64, 256);
      g.fillStyle = 'rgba(190,245,255,0.75)'; g.fillRect(0, 0, 4, 256); g.fillRect(60, 0, 4, 256);
      g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 5; g.beginPath(); g.moveTo(16, 150); g.lineTo(32, 106); g.lineTo(48, 150); g.stroke();
    });
    b.wrapT = THREE.RepeatWrapping; b.needsUpdate = true;
    const band = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: b, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); band.renderOrder = 5; gr.add(band);
    // Tore genau auf dem Flugweg: Rahmen zum Durchfliegen
    const rahmen = []; let naechstes = 0;
    P.forEach((p, i) => {
      if (p.s < naechstes || !i) return; naechstes = p.s + torAbstand;
      const a = P[i - 1], l = Math.hypot(p.x - a.x, p.z - a.z) || 1, nx = (p.z - a.z) / l, nz = -(p.x - a.x) / l;
      const e = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [p.x + nx * u * RB, p.y + v * RH, p.z + nz * u * RB]);
      for (let k = 0; k < 4; k++) rahmen.push(...e[k], ...e[(k + 1) % 4]);
    });
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rahmen, 3));
    gr.add(new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xbff4ff, transparent: true, opacity: 0.55, fog: false })));
    gr.visible = false; this.szene.add(gr); return gr;
  }
  // jedes Bild: PAPI-Farben für diesen Betrachter, Windsack, Schatten, Himmel mitnehmen
  schritt(f, luft) {
    for (const p of this.papi) {
      const A = anflug(f.p, p.richtung), w = A.winkel;
      // Aus der Ferne wären die Lampen kleiner als ein Bildpunkt. Deshalb wachsen sie mit dem Abstand und rücken auseinander
      // (mit Absicht größer als echt, damit man den Gleitweg schon weit vor der Bahn sieht).
      const l0 = p.lampen[0], gross = Math.max(1, Math.hypot(f.p[0] - l0.position.x, f.p[2] - l0.position.z) / 480), seite = Math.sign(l0.position.x);
      // In der Wolke, über der Wolke und weiter weg als die Sicht leuchten die PAPI-Lampen nicht durch (sie kennen keinen Nebel)
      const wb = this.wetterBild, zu = wb && (wb.lage === 'drin' || wb.lage === 'ueber' || (this.szene.fog && gross * 480 > this.szene.fog.far));
      // Echte PAPI-Lampen strahlen nur in die Anflug-Schneise: von der Seite, von hinten und aus mehr als 12 km sieht man sie nicht
      const drin = A.vorZiel > -40 && A.vorZiel < 12000 && Math.abs(A.quer) < 80 + A.vorZiel * 0.4;
      p.lampen.forEach((l, i) => { l.visible = !zu && drin; l.material.color.set(w > PAPI_WINKEL[i] ? 0xffffff : 0xff2a1a); l.scale.setScalar(gross); l.position.x = seite * (PLATZ.breit / 2 + 8 + i * 4 * gross); l.position.y = gross; });
    }
    // Flugplätze nur in der Nähe mit allen Häusern zeigen; Modelle aus dem Reitturnier kommen dazu, sobald sie geladen sind
    const kx = this.kamera.position.x, kz = this.kamera.position.z;
    for (const P of this.plaetzeFein) {
      P.fein.visible = Math.hypot(kx - P.B.mx, kz - P.B.mz) < (P.B.gross ? FEIN_GROSS : FEIN_WEIT);
      if (!P.fertig && P.fein.visible) P.fertig = modelleNachbauen(P.fein, P.modelle);
    }
    for (const sack of this.saecke) { const w = luft.wind([sack.position.x, 6, sack.position.z], f.t), stark = Math.hypot(w[0], w[2]); sack.rotation.y = Math.atan2(w[0], w[2]); sack.rotation.x = Math.max(0, 1.1 - stark * 0.16); }     // wenig Wind: Der Sack hängt
    const h = Math.max(0, f.hoeheGrund), g = 12 + h * 0.12;
    this.schatten.position.set(f.p[0] + h * 0.25, bodenHoehe(f.p[0], f.p[2]) + 0.09, f.p[2] + h * 0.2);
    this.schatten.scale.set(g, g, 1); this.schatten.material.opacity = Math.max(0, 1 - h / 250);
    this.himmel.position.copy(this.kamera.position);
    wasserZeit(performance.now() / 1000, this.kamera.position);                 // Wellen und Strömung bewegen sich
    this.gelaende.schritt(this.kamera.position.x, this.kamera.position.z); this.landschaft.schritt(this.kamera.position.x, this.kamera.position.y, this.kamera.position.z); this.luft.wolken.stelle(this.kamera.position.x, this.kamera.position.z, this.kamera.position.y);
    this.wetterBild.schritt(); this.wetterBild.boden.schritt(f, this.wetterBild.zeit === 'nacht');
    const grund = bodenHoehe(kx, kz), U = this.luft.uni;
    this.schlag.schritt(this.kamera, this.kamera.position.y - grund, grund, U.sonne.value, !this.wetterBild.decke && this.wetterBild.zeit !== 'nacht');
    this.schatten.visible = !this.schlag.an;                       // echter Schatten da: Der einfache Fleck wird nicht gebraucht
  }
  // Wetter und Tageszeit für einen Flug (Stufe 5): w = Wetter aus atmosphaere.js, basis = Höhe des Startplatzes, zeit = tag | abend | nacht
  setzeWetter(w, basis, zeit) { this.wetterBild.setze(w, basis, zeit); }
  male() { this.renderer.render(this.szene, this.kamera); }
}
