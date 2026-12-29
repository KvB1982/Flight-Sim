// Flugsimulator – die Flugzeuge aus der Karriere in 3D: Bussard 36 (ein Motor), Habicht 58 (zwei Motoren) und das Verkehrsflugzeug Reiher 72.
// Rumpf, Flügel, Ruder und Propeller kommen aus modelle/<name>_teile.glb (in Blender aus dem Sperber gebaut, tools/blender/beweglich.py).
// Das Einziehfahrwerk bauen wir hier selbst aus einfachen Formen: drei Beine mit Gelenk. Das Bugrad klappt nach hinten in die Nase,
// die beiden Haupträder klappen nach innen in den Flügel.
// baueReiseflugzeug(art) hat dieselben Griffe wie baueLerche() in flugzeugbau.js (gruppe, sicht, stelle), damit das Spiel alle gleich behandeln kann.
import { GLTFLoader } from '../lib/GLTFLoader.js';
import { lichter, propBild, lackiereModell } from './flugzeugbau.js';
import { FLUGZEUGE } from './flugzeuge.js';
const THREE = window.THREE;

// Je Flugzeug: propeller = Naben (blatt und haube heißen die Teile in der Datei, haube kann fehlen), beine, lampen.
// Ein Bein: Gelenk oben bei `ort`, Rad `lang` Meter darunter. achse und winkel sagen, wohin es klappt.
// cockpit = so weit rückt das Modell im Cockpit: Dann steht seine Frontscheibe genau vor unserem Instrumentenbrett (das ist für alle Flugzeuge dasselbe).
// breit = halbe Breite des Kastens um die Kabine, in dem das Modell von innen weggeschnitten wird (wie KABINE bei der Lerche)
const BAU = {
  bussard: {
    cockpit: [0, 0.10, -0.25], breit: 0.68, propeller: [{ ort: [0, 0.167, 2.5], r: 1.03, blatt: 'blatt' }],
    beine: [
      { ort: [0, -0.33, 1.75], lang: 0.63, r: 0.19, achse: 'x', winkel: 1.62, seite: 0 },             // Bugrad: nach hinten
      { ort: [1.6, -0.30, -0.42], lang: 0.63, r: 0.22, achse: 'z', winkel: -1.6, seite: 1 },          // links: nach innen
      { ort: [-1.6, -0.30, -0.42], lang: 0.63, r: 0.22, achse: 'z', winkel: 1.6, seite: -1 }
    ],
    lampen: { rot: [5.2, 0.13, 0.1], gruen: [-5.2, 0.13, 0.1], blitzL: [5.2, 0.13, -0.15], blitzR: [-5.2, 0.13, -0.15], dreh: [0, 1.72, -5.25], lande: [0, -0.15, 2.32], heck: [0, 0.12, -5.6] }
  },
  habicht: {
    cockpit: [0, 0.06, -0.36], breit: 0.74, propeller: [{ ort: [1.787, -0.054, 1.538], r: 0.89, blatt: 'blattL', haube: 'haubeL' }, { ort: [-1.787, -0.054, 1.538], r: 0.89, blatt: 'blattR', haube: 'haubeR' }],
    beine: [
      { ort: [0, -0.36, 2.05], lang: 0.64, r: 0.2, achse: 'x', winkel: 1.62, seite: 0 },
      { ort: [1.75, -0.33, -0.45], lang: 0.63, r: 0.24, achse: 'z', winkel: -1.6, seite: 1 },
      { ort: [-1.75, -0.33, -0.45], lang: 0.63, r: 0.24, achse: 'z', winkel: 1.6, seite: -1 }
    ],
    lampen: { rot: [5.63, 0.14, 0.1], gruen: [-5.63, 0.14, 0.1], blitzL: [5.63, 0.14, -0.16], blitzR: [-5.63, 0.14, -0.16], dreh: [0, 1.86, -5.7], lande: [0, -0.2, 2.6], heck: [0, 0.13, -6.05] }
  }
};
BAU.reiher = {
  // Der Pilot sitzt weit vorn (FLUGZEUGE.reiher.cockpit): Der Kasten zum Wegschneiden sitzt dort, das Modell selbst bleibt, wo es ist
  cockpit: [0, 0, 0], breit: 1.7, nase: 5,      // nase = so weit nach vorn wird weggeschnitten: Aus einem Verkehrsflugzeug sieht man die eigene Nase nicht
  scheibe: 0.4, eigeneFarben: true, propeller: [{ ort: [3.947, 1.208, 3.003], r: 1.9, blatt: 'blatt0' }, { ort: [-3.947, 1.208, 3.003], r: 1.9, blatt: 'blatt1' }],
  // dick = so viel dicker als bei den kleinen, zwilling = zwei Räder nebeneinander
  beine: [
    { ort: [0, -1.1, 10.2], lang: 0.95, r: 0.3, achse: 'x', winkel: 1.6, seite: 0, dick: 2, zwilling: 0.16 },
    { ort: [1.72, -1.15, -0.35], lang: 0.78, r: 0.42, achse: 'z', winkel: -1.75, seite: 1, dick: 2.6, zwilling: 0.2 },
    { ort: [-1.72, -1.15, -0.35], lang: 0.78, r: 0.42, achse: 'z', winkel: 1.75, seite: -1, dick: 2.6, zwilling: 0.2 }
  ],
  lampen: { rot: [12.95, 1.62, 0.6], gruen: [-12.95, 1.62, 0.6], blitzL: [12.95, 1.62, 0.2], blitzR: [-12.95, 1.62, 0.2], dreh: [0, 5.95, -13.7], lande: [0, -1.2, 10.7], heck: [0, 0.8, -14.6] }
};
BAU.kranich = {
  cockpit: [0, 0, 0], breit: 2.3, nase: 5, eigeneFarben: true, propeller: [],
  beine: [
    { ort: [0, -1.75, 12.25], lang: 1.82, r: 0.4, achse: 'x', winkel: -1.6, seite: 0, dick: 2.4, zwilling: 0.24 },
    { ort: [3.55, -1.05, -0.75], lang: 2.34, r: 0.58, achse: 'z', winkel: -1.62, seite: 1, dick: 3.6, zwilling: 0.42 },
    { ort: [-3.55, -1.05, -0.75], lang: 2.34, r: 0.58, achse: 'z', winkel: 1.62, seite: -1, dick: 3.6, zwilling: 0.42 }
  ],
  lampen: { rot: [16.7, 0.9, -3.4], gruen: [-16.7, 0.9, -3.4], blitzL: [16.75, 0.9, -4.2], blitzR: [-16.75, 0.9, -4.2], dreh: [0, 2.35, 1.5], lande: [0, -2.4, 12.8], heck: [0, 1.1, -20] }
};
const ebenen = (breit, [ox, oy, oz] = [0, 0, 0], nase = 0.93) => [[1, 0, 0, -breit], [-1, 0, 0, -breit], [0, 1, 0, -1.25], [0, -1, 0, nase > 2 ? -3 : -0.56], [0, 0, 1, -nase], [0, 0, -1, -1.32]].map(([a, b, c, d]) => new THREE.Plane(new THREE.Vector3(a, b, c), d - a * ox - b * oy - c * oz));

const lack = farbe => new THREE.MeshPhongMaterial({ color: farbe, specular: 0x333333, shininess: 40 });
function baueBein(B, M) {
  const k = B.dick || 1, gel = new THREE.Group(), feder = new THREE.Group(); gel.position.set(...B.ort); gel.add(feder);
  const teil = (geo, m, x, y, z, eltern = gel) => { const n = new THREE.Mesh(geo, m); n.position.set(x, y, z); n.castShadow = true; eltern.add(n); return n; };
  teil(new THREE.CylinderGeometry(0.042 * k, 0.042 * k, B.lang * 0.62, 10), M.metall, 0, -B.lang * 0.31, 0);                          // Rohr (bleibt fest)
  teil(new THREE.CylinderGeometry(0.026 * k, 0.026 * k, B.lang * 0.6, 10), M.blank, 0, -B.lang * 0.68, 0, feder);                     // Kolben (federt)
  if (B.zwilling) {      // Verkehrsflugzeug: zwei Räder auf einer Achse, dazu die Klappe des Schachts
    for (const s of [-1, 1]) {
      const reifen = teil(new THREE.TorusGeometry(B.r * 0.72, B.r * 0.28, 12, 28), M.gummi, s * B.zwilling + B.seite * 0.3, -B.lang, 0, feder); reifen.rotation.y = Math.PI / 2;
      teil(new THREE.CylinderGeometry(B.r * 0.55, B.r * 0.55, 0.1, 18), M.blank, s * B.zwilling + B.seite * 0.3, -B.lang, 0, feder).rotation.z = Math.PI / 2;
    }
    teil(new THREE.CylinderGeometry(0.05, 0.05, B.zwilling * 2 + (B.seite ? 0.35 : 0), 10), M.metall, B.seite * 0.15, -B.lang, 0, feder).rotation.z = Math.PI / 2;
    if (B.seite) teil(new THREE.BoxGeometry(0.04, B.lang * 0.9, 0.95), M.bauch, B.seite * 0.12, -B.lang * 0.3, 0);
    else for (const s of [-1, 1]) teil(new THREE.BoxGeometry(0.03, 0.4, 1.1), M.bauch, s * 0.34, -0.42, -0.4);
    return { gel, feder, B };
  }
  const x = B.seite * 0.075;                                                                                                // Haupträder sitzen neben dem Kolben, das Bugrad in einer Gabel
  const reifen = teil(new THREE.TorusGeometry(B.r - 0.065, 0.065, 10, 24), M.gummi, x, -B.lang, 0, feder); reifen.rotation.y = Math.PI / 2;
  const nabe = teil(new THREE.CylinderGeometry(B.r - 0.09, B.r - 0.09, 0.07, 16), M.blank, x, -B.lang, 0, feder); nabe.rotation.z = Math.PI / 2;
  if (!B.seite) for (const s of [-1, 1]) teil(new THREE.BoxGeometry(0.018, B.r + 0.05, 0.05), M.metall, s * 0.08, -B.lang + (B.r + 0.05) / 2 - 0.02, 0, feder);
  else teil(new THREE.CylinderGeometry(0.02, 0.02, 0.09, 8), M.metall, x / 2, -B.lang, 0, feder).rotation.z = Math.PI / 2;
  // Die Klappe am Bein: Eingefahren liegt sie glatt unter dem Flügel (oder unter der Nase) und verschließt den Schacht
  if (B.seite) teil(new THREE.BoxGeometry(0.02, B.lang * 0.72, 0.3), M.haut, B.seite * 0.085, -B.lang * 0.33, 0);
  else for (const s of [-1, 1]) teil(new THREE.BoxGeometry(0.015, 0.2, 0.55), M.haut, s * 0.15, -0.32, -0.25);
  return { gel, feder, B };
}

const lade = art => new Promise(ok => new GLTFLoader().load(new URL(`../modelle/${art}_teile.glb`, import.meta.url).href, gltf => {
  gltf.scene.traverse(o => {
    if (!o.isMesh) return; const alt = o.material, map = alt.map, normalMap = alt.normalMap;
    if (map) { map.encoding = THREE.LinearEncoding; map.anisotropy = 4; map.needsUpdate = true; }
    o.material = new THREE.MeshPhongMaterial({ map, normalMap, color: 0xd6d8dc, specular: 0x4a4a46, shininess: 45, side: THREE.DoubleSide, clipIntersection: true }); o.castShadow = o.receiveShadow = true;
  });
  ok(gltf.scene);
}, undefined, e => { console.warn(art + ': Modell nicht geladen', e); ok(null); }));

export function baueReiseflugzeug(art) {
  const A = BAU[art], KABINE = ebenen(A.breit, FLUGZEUGE[art].cockpit, A.nase), KABINE_WELT = KABINE.map(e => e.clone()), IM_COCKPIT = new THREE.Vector3(...A.cockpit);
  const g = new THREE.Group(), haupt = new THREE.Group(); g.add(haupt); g.visible = false;
  const M = { metall: lack(0x8d949c), blank: lack(0xc9cdd2), gummi: new THREE.MeshLambertMaterial({ color: 0x1d1f22 }), haut: lack(0xd6d8dc), bauch: lack(art === 'kranich' ? 0xc3c8cd : 0x0d4a56) };
  const beine = A.beine.map(B => { const b = baueBein(B, M); haupt.add(b.gel); return b; });
  const props = A.propeller.map(P => {
    const g = new THREE.Group(); g.position.set(...P.ort); haupt.add(g);
    const scheibe = new THREE.Mesh(new THREE.CircleGeometry(P.r, 40), new THREE.MeshBasicMaterial({ map: propBild(), transparent: true, side: THREE.DoubleSide, depthWrite: false })); g.add(scheibe);
    return { g, scheibe, P, dreh: 0 };
  });
  const L = lichter(haupt);
  for (const [k, o] of Object.entries(A.lampen)) L[k].position.set(...o);
  const Z = { kabine: false, T: null, lack: null }, faerbeAlles = () => { if (Z.T) { for (const o of Z.haut) lackiereModell(o, Z.lack); M.haut.color.set(Z.lack && Z.lack.grund || 0xd6d8dc); } }; let uhr = 0;
  const zeige = () => { if (Z.T) for (const o of Z.haut) o.material.clippingPlanes = Z.kabine ? KABINE_WELT : null; haupt.position.copy(Z.kabine ? IM_COCKPIT : NULL); for (const p of props) p.scheibe.material.opacity = A.scheibe || (Z.kabine ? 0.55 : 1); };
  lade(art).then(m => {
    if (!m) return; const T = {}; Z.haut = []; haupt.add(m); Z.T = T; m.traverse(o => {      // ein Teil mit zwei Materialien ist eine Gruppe aus zwei Netzen
      if (o.isMesh) Z.haut.push(o); if (o !== m) T[o.name] = o; if (o.userData.achse) o.userData.achse = new THREE.Vector3(...o.userData.achse).normalize(); });
    for (const p of props) for (const n of [p.P.blatt, p.P.haube]) if (n) { T[n].position.set(0, 0, 0); p.g.add(T[n]); }
    if (Z.lack) faerbeAlles(); zeige();
  });
  const um = (o, w) => { if (o) o.setRotationFromAxisAngle(o.userData.achse, w); };
  return {
    lackiere(L) { if (A.eigeneFarben) return; Z.lack = L; faerbeAlles(); },      // das Linienflugzeug trägt die Farben seiner Fluggesellschaft
    gruppe: g, haupt, selbst: [], cockpit: null,
    get modellDa() { return !!Z.T; }, get teile() { return Z.T; },
    // Im gemalten Cockpit (ohne 3D-Raum) blendet die Kamera die ganze Gruppe aus; schaut man dort zur Seite, wird genauso geschnitten
    sicht(modell, innen, kabine = false) { const k = kabine || innen; if (k !== Z.kabine) { Z.kabine = k; zeige(); } },
    stelle(f, dt) {
      g.position.set(...f.p); g.quaternion.set(...f.q);
      if (Z.kabine) { g.updateMatrixWorld(true); KABINE_WELT.forEach((e, i) => e.copy(KABINE[i]).applyMatrix4(g.matrixWorld)); }
      const R = f.T.ruderMax, wH = f.ruder.hoehe * R.hoehe + f.trimm * 0.1, wQ = f.ruder.quer * R.quer, wK = -f.klappen * 32 * Math.PI / 180, T = Z.T;
      if (T) { um(T.hoeheL, wH); um(T.hoeheR, wH); um(T.querR, wQ); um(T.querL, -wQ); um(T.seite, f.ruder.seite * R.seite); um(T.klappeL, wK); um(T.klappeR, wK); if (T.aussenL) { um(T.aussenL, wK); um(T.aussenR, wK); } }
      // Jeder Propeller dreht für sich: Ein toter Motor dreht nur im Fahrtwind mit, in Segelstellung steht er still und zeigt die schmale Kante nach vorn
      props.forEach((p, i) => {
        const zwei = props.length > 1, seg = zwei && f.segel[i], n = seg ? 0 : zwei && f.triebwerk[i] < 0.02 ? Math.min(260, f.ias * 4) : f.drehzahl, b = T && T[p.P.blatt];
        p.dreh = (p.dreh + n / 60 * 2 * Math.PI * dt) % (2 * Math.PI); p.g.rotation.z = p.dreh; p.scheibe.visible = n >= 300;
        if (b) { b.visible = n < 500; b.scale.set(seg ? 0.35 : 1, 1, 1); }
      });
      // Fahrwerk: 1 = unten, 0 = drin. Am Anfang und am Ende bewegt es sich langsam; ganz drin wird es gar nicht mehr gemalt
      const k = f.fahrwerk * f.fahrwerk * (3 - 2 * f.fahrwerk);
      beine.forEach(({ gel, feder, B }, i) => { gel.visible = f.fahrwerk > 0.01; gel.rotation[B.achse] = (1 - k) * B.winkel; feder.position.y = Math.min(B.dick ? 0.3 : 0.18, f.rad[i]); });
      uhr += dt; const strom = f.drehzahl > 300, blitz = uhr % 1.3;
      L.rot.visible = L.gruen.visible = L.heck.visible = strom; L.dreh.visible = strom && uhr % 1 < 0.35;
      L.blitzL.visible = L.blitzR.visible = strom && (blitz < 0.06 || (blitz > 0.16 && blitz < 0.22)); L.lande.visible = f.licht ? f.licht.lande || f.licht.roll : strom && f.fahrwerk > 0.9 && f.klappen > 0.2;      // das Landelicht sitzt am Bugfahrwerk
    }
  };
}
const NULL = new THREE.Vector3();
