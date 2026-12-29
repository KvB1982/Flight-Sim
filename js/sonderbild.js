// Flugsimulator – was man bei den Sonderjobs (js/sonderjobs.js) sieht: der Kreis auf der Landewiese, vier Fallschirme und das Banner hinter dem Flugzeug.
import { bodenHoehe } from './region.js';
const THREE = window.THREE, FARBEN = [0xe2442f, 0xf2b81f, 0x2f8f4e, 0x3f8fd0];

function baueSchirm(farbe) {
  const G = new THREE.Group(), kappe = new THREE.SphereGeometry(3.2, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.42), c = [], hell = new THREE.Color(0xf4f1e6), bunt = new THREE.Color(farbe), n = kappe.attributes.position.count;
  for (let i = 0; i < n; i++) { const q = (i % 15) % 4 < 2 ? bunt : hell; c.push(q.r, q.g, q.b); } kappe.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const k = new THREE.Mesh(kappe, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); k.position.y = 3.6; G.add(k);
  const l = []; for (let i = 0; i < 8; i++) { const w = i / 8 * Math.PI * 2; l.push(0, 0.9, 0, Math.sin(w) * 3.05, 4.4, Math.cos(w) * 3.05); }
  const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); G.add(new THREE.LineSegments(s, new THREE.LineBasicMaterial({ color: 0x444444 })));
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 1.7, 8), new THREE.MeshLambertMaterial({ color: farbe })); G.add(m);
  G.userData.kappe = [k, G.children[1]]; G.scale.setScalar(1.6); return G;
}

export class SonderBild {
  constructor(szene) {
    this.g = new THREE.Group(); this.g.visible = false; szene.add(this.g); this.uhr = 0;
    this.kreis = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xff7a1f, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })); this.kreis.frustumCulled = false; this.g.add(this.kreis);
    this.schirme = FARBEN.map(f => { const s = baueSchirm(f); this.g.add(s); return s; });
    // Das Banner: ein langes Tuch mit 40 Streifen, das im Fahrtwind flattert, und ein Seil zum Flugzeug. Zwei Seiten, damit man es von links und rechts lesen kann
    this.tuch = document.createElement('canvas'); this.tuch.width = 1024; this.tuch.height = 128; this.bild = new THREE.CanvasTexture(this.tuch); this.bild.anisotropy = 4;
    const ST = 40, uv = [], idx = []; for (const seite of [0, 1]) for (let i = 0; i <= ST; i++) { const u = seite ? 1 - i / ST : i / ST; uv.push(u, 1, u, 0); }
    for (const s of [0, 1]) for (let i = 0; i < ST; i++) { const a = (s * (ST + 1) + i) * 2; idx.push(...(s ? [a, a + 2, a + 1, a + 1, a + 2, a + 3] : [a, a + 1, a + 2, a + 1, a + 3, a + 2])); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((ST + 1) * 12), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    this.banner = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.bild })); this.banner.frustumCulled = false; this.ST = ST;
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)); this.seil = new THREE.Line(sg, new THREE.LineBasicMaterial({ color: 0x222222 })); this.seil.frustumCulled = false; this.g.add(this.banner, this.seil);
  }
  neu(S) {
    this.S = S; this.g.visible = !!S; if (!S) return; this.sprung = 0; this.lang = 0; this.richtung = null; this.kreis.visible = S.sonder === 'springer'; this.banner.visible = this.seil.visible = false; for (const s of this.schirme) s.visible = false;
    if (S.sonder === 'springer') {
      // Kreis und Kreuz liegen auf dem Gelände: aus kleinen Stücken, jede Ecke auf ihrer eigenen Bodenhöhe
      const p = [], streifen = (punkte, breit) => { for (let i = 0; i + 1 < punkte.length; i++) { const [a, b] = [punkte[i], punkte[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * breit, nz = (b[0] - a[0]) / l * breit, e = (q, s) => { const x = S.k.x + q[0] + nx * s, z = S.k.z + q[1] + nz * s; return [x, bodenHoehe(x, z) + 1.6, z]; }; p.push(...e(a, 1), ...e(b, 1), ...e(a, -1), ...e(b, 1), ...e(b, -1), ...e(a, -1)); } };
      streifen(Array.from({ length: 41 }, (_, i) => [Math.sin(i / 40 * Math.PI * 2) * 110, Math.cos(i / 40 * Math.PI * 2) * 110]), 9); for (const s of [1, -1]) streifen(Array.from({ length: 9 }, (_, i) => [(i - 4) * 12, (i - 4) * 12 * s]), 7);
      this.kreis.geometry.dispose(); this.kreis.geometry = new THREE.BufferGeometry(); this.kreis.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    } else {
      const c = this.tuch.getContext('2d'); c.fillStyle = '#fffdf2'; c.fillRect(0, 0, 1024, 128); c.fillStyle = '#d8322a'; c.fillRect(0, 0, 1024, 10); c.fillRect(0, 118, 1024, 10); c.textAlign = 'center'; c.textBaseline = 'middle';
      let gr = 92; do { c.font = `900 ${gr}px sans-serif`; gr -= 4; } while (c.measureText(S.job.spruch).width > 980); c.fillText(S.job.spruch, 512, 68); this.bild.needsUpdate = true;
    }
  }
  schritt(f, dt) {
    const S = this.S; if (!S) return; this.uhr += dt;
    if (S.gesprungen) {
      // Erst freier Fall, nach und nach gehen die Schirme auf; mit dem Schirm steuern sie zur Wiese
      const G = S.gesprungen; this.sprung += dt;
      this.schirme.forEach((s, i) => {
        const t = this.sprung - i * 1.1; s.visible = t > 0; if (t <= 0) return; if (!s.userData.los || t < s.userData.t) s.userData.los = { x: G.x + G.vx * i * 1.1, y: G.y - 1.5, z: G.z + G.vz * i * 1.1 }; s.userData.t = t; const A = s.userData.los;
        const frei = Math.min(t, 4), auf = Math.max(0, t - 4), x0 = A.x + G.vx * 1.6 * (1 - Math.exp(-t / 1.6)), z0 = A.z + G.vz * 1.6 * (1 - Math.exp(-t / 1.6));
        const zx = G.ziel.x + (i - 1.5) * 26, zz = G.ziel.z + (i % 2 ? 22 : -22), d = Math.hypot(zx - x0, zz - z0), k = Math.min(1, auf * 9 / Math.max(1, d)), x = x0 + (zx - x0) * k, z = z0 + (zz - z0) * k, b = bodenHoehe(x, z) + 1.5;
        const y = Math.max(b, A.y - 22 * frei * frei / 4 - 24 * auf / 3), unten = y <= b + 0.01; s.position.set(x, y, z); s.rotation.set(unten ? 0 : Math.sin(this.uhr * 1.3 + i) * 0.12, i * 1.3 + this.uhr * 0.1, unten ? 0 : Math.cos(this.uhr * 1.1 + i) * 0.12);
        for (const o of s.userData.kappe) o.visible = t > 3.5 && !unten; const w = Math.min(1, Math.max(0.15, (t - 3.5) / 1.5)); s.userData.kappe[0].scale.set(w, 1, w);
      });
    }
    // Banner: rollt in drei Sekunden aus und ein. Es hängt am Seil hinter dem Heck, dorthin, woher das Flugzeug kommt
    const an = S.sonder === 'banner' && S.k.draussen && S.zustand === 'laeuft'; this.lang = Math.max(0, Math.min(1, this.lang + (an ? dt : -dt) / 3)); this.banner.visible = this.seil.visible = this.lang > 0.02; if (!this.banner.visible) return;
    const v = Math.max(5, Math.hypot(...f.v)), z = [-f.v[0] / v, -f.v[1] / v, -f.v[2] / v]; this.richtung = this.richtung ? this.richtung.map((q, i) => q + (z[i] - q) * Math.min(1, dt * 1.6)) : z;
    const R = this.richtung, l = Math.hypot(...R), d = R.map(q => q / l), q = Math.hypot(d[0], d[2]) || 1, nx = -d[2] / q, nz = d[0] / q, P = this.banner.geometry.attributes.position, n = this.ST + 1;
    const ort = (s, w) => [f.p[0] + d[0] * s + nx * w, f.p[1] - 1.2 + d[1] * s - s * 0.03, f.p[2] + d[2] * s + nz * w], AB = 14, L = 34 * this.lang;
    for (let i = 0; i < n; i++) { const t = i / this.ST, o = ort(AB + L * t, Math.sin(t * 9 - this.uhr * 7) * 0.55 * t); for (const s of [0, 1]) { const k = (s * n + i) * 2, x = nx * (s ? 0.03 : -0.03), y = nz * (s ? 0.03 : -0.03); P.setXYZ(k, o[0] + x, o[1] + 2.1, o[2] + y); P.setXYZ(k + 1, o[0] + x, o[1] - 2.1, o[2] + y); } }
    P.needsUpdate = true; const A = ort(4.5, 0), B = ort(AB, 0), sp = this.seil.geometry.attributes.position; sp.setXYZ(0, B[0], B[1] + 2.1, B[2]); sp.setXYZ(1, A[0], A[1], A[2]); sp.setXYZ(2, B[0], B[1] - 2.1, B[2]); sp.needsUpdate = true;
  }
}
