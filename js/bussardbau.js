// Flugsimulator – der Bussard 36 in 3D: das schnelle Reiseflugzeug aus der Karriere.
// Rumpf, Flügel und Ruder kommen aus modelle/bussard_teile.glb (in Blender aus dem Sperber gebaut, tools/blender/beweglich.py).
// Das Einziehfahrwerk bauen wir hier selbst aus einfachen Formen: drei Beine mit Gelenk. Das Bugrad klappt nach hinten in die Nase,
// die beiden Haupträder klappen nach innen in den Flügel.
// baueBussard() hat dieselben Griffe wie baueLerche() in flugzeugbau.js (gruppe, sicht, stelle), damit das Spiel beide gleich behandeln kann.
import { GLTFLoader } from '../lib/GLTFLoader.js';
import { lichter, propBild } from './flugzeugbau.js';
const THREE = window.THREE;

// Im Cockpit rückt das Modell ein Stück: So steht die Frontscheibe des Bussard genau vor unserem Instrumentenbrett (das ist für beide Flugzeuge dasselbe)
const IM_COCKPIT = new THREE.Vector3(0, 0.10, -0.25);
// Der Kasten um die Kabine, in dem das Modell von innen weggeschnitten wird (wie KABINE bei der Lerche)
const KABINE = [[1, 0, 0, -0.68], [-1, 0, 0, -0.68], [0, 1, 0, -1.25], [0, -1, 0, -0.56], [0, 0, 1, -0.93], [0, 0, -1, -1.32]].map(([a, b, c, d]) => new THREE.Plane(new THREE.Vector3(a, b, c), d));
const KABINE_WELT = KABINE.map(e => e.clone());

// Ein Bein: Gelenk oben bei `ort`, Rad `lang` Meter darunter. achse und winkel sagen, wohin es klappt.
const BEINE = [
  { ort: [0, -0.33, 1.75], lang: 0.63, r: 0.19, achse: 'x', winkel: 1.62, seite: 0 },             // Bugrad: nach hinten
  { ort: [1.6, -0.30, -0.42], lang: 0.63, r: 0.22, achse: 'z', winkel: -1.6, seite: 1 },          // links: nach innen
  { ort: [-1.6, -0.30, -0.42], lang: 0.63, r: 0.22, achse: 'z', winkel: 1.6, seite: -1 }
];
const lack = farbe => new THREE.MeshPhongMaterial({ color: farbe, specular: 0x333333, shininess: 40 });
function baueBein(B, M) {
  const gel = new THREE.Group(), feder = new THREE.Group(); gel.position.set(...B.ort); gel.add(feder);
  const teil = (geo, m, x, y, z, eltern = gel) => { const n = new THREE.Mesh(geo, m); n.position.set(x, y, z); n.castShadow = true; eltern.add(n); return n; };
  teil(new THREE.CylinderGeometry(0.042, 0.042, B.lang * 0.62, 10), M.metall, 0, -B.lang * 0.31, 0);                          // Rohr (bleibt fest)
  teil(new THREE.CylinderGeometry(0.026, 0.026, B.lang * 0.6, 10), M.blank, 0, -B.lang * 0.68, 0, feder);                     // Kolben (federt)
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

let MODELL = null;
const lade = () => MODELL || (MODELL = new Promise(ok => new GLTFLoader().load(new URL('../modelle/bussard_teile.glb', import.meta.url).href, gltf => {
  gltf.scene.traverse(o => {
    if (!o.isMesh) return; const alt = o.material, map = alt.map, normalMap = alt.normalMap;
    if (map) { map.encoding = THREE.LinearEncoding; map.anisotropy = 4; map.needsUpdate = true; }
    o.material = new THREE.MeshPhongMaterial({ map, normalMap, color: 0xd6d8dc, specular: 0x4a4a46, shininess: 45, side: THREE.DoubleSide, clipIntersection: true }); o.castShadow = o.receiveShadow = true;
  });
  ok(gltf.scene);
}, undefined, e => { console.warn('Bussard-Modell nicht geladen', e); ok(null); })));

export function baueBussard() {
  const g = new THREE.Group(), haupt = new THREE.Group(); g.add(haupt); g.visible = false;
  const M = { metall: lack(0x8d949c), blank: lack(0xc9cdd2), gummi: new THREE.MeshLambertMaterial({ color: 0x1d1f22 }), haut: lack(0xd6d8dc) };
  const beine = BEINE.map(B => { const b = baueBein(B, M); haupt.add(b.gel); return b; });
  const prop = new THREE.Group(); prop.position.set(0, 0.167, 2.5); haupt.add(prop);
  const scheibe = new THREE.Mesh(new THREE.CircleGeometry(1.03, 40), new THREE.MeshBasicMaterial({ map: propBild(), transparent: true, side: THREE.DoubleSide, depthWrite: false })); prop.add(scheibe);
  const L = lichter(haupt);
  for (const [k, o] of Object.entries({ rot: [5.2, 0.13, 0.1], gruen: [-5.2, 0.13, 0.1], blitzL: [5.2, 0.13, -0.15], blitzR: [-5.2, 0.13, -0.15], dreh: [0, 1.72, -5.25], lande: [0, -0.15, 2.32], heck: [0, 0.12, -5.6] })) L[k].position.set(...o);
  const Z = { kabine: false, T: null }; let dreh = 0, uhr = 0;
  const zeige = () => { if (Z.T) for (const o of Z.haut) o.material.clippingPlanes = Z.kabine ? KABINE_WELT : null; haupt.position.copy(Z.kabine ? IM_COCKPIT : NULL); scheibe.material.opacity = Z.kabine ? 0.55 : 1; };
  lade().then(m => {
    if (!m) return; const T = {}; Z.haut = []; haupt.add(m); Z.T = T; m.traverse(o => { if (o.isMesh) { Z.haut.push(o); T[o.name] = o; if (o.userData.achse) o.userData.achse = new THREE.Vector3(...o.userData.achse).normalize(); } });
    T.blatt.position.set(0, 0, 0); prop.add(T.blatt); zeige();
  });
  const um = (o, w) => { if (o) o.setRotationFromAxisAngle(o.userData.achse, w); };
  return {
    gruppe: g, haupt, selbst: [], cockpit: null,
    get modellDa() { return !!Z.T; }, get teile() { return Z.T; },
    // Im gemalten Cockpit (ohne 3D-Raum) blendet die Kamera die ganze Gruppe aus; schaut man dort zur Seite, wird genauso geschnitten
    sicht(modell, innen, kabine = false) { const k = kabine || innen; if (k !== Z.kabine) { Z.kabine = k; zeige(); } },
    stelle(f, dt) {
      g.position.set(...f.p); g.quaternion.set(...f.q);
      if (Z.kabine) { g.updateMatrixWorld(true); KABINE_WELT.forEach((e, i) => e.copy(KABINE[i]).applyMatrix4(g.matrixWorld)); }
      const R = f.T.ruderMax, wH = f.ruder.hoehe * R.hoehe + f.trimm * 0.1, wQ = f.ruder.quer * R.quer, wK = -f.klappen * 32 * Math.PI / 180, T = Z.T;
      if (T) { um(T.hoeheL, wH); um(T.hoeheR, wH); um(T.querR, wQ); um(T.querL, -wQ); um(T.seite, f.ruder.seite * R.seite); um(T.klappeL, wK); um(T.klappeR, wK); T.blatt.visible = f.drehzahl < 500; }
      dreh += f.drehzahl / 60 * 2 * Math.PI * dt; prop.rotation.z = dreh % (2 * Math.PI); scheibe.visible = f.drehzahl >= 300;
      // Fahrwerk: 1 = unten, 0 = drin. Am Anfang und am Ende bewegt es sich langsam; ganz drin wird es gar nicht mehr gemalt
      const k = f.fahrwerk * f.fahrwerk * (3 - 2 * f.fahrwerk);
      beine.forEach(({ gel, feder, B }, i) => { gel.visible = f.fahrwerk > 0.01; gel.rotation[B.achse] = (1 - k) * B.winkel; feder.position.y = Math.min(0.18, f.rad[i]); });
      uhr += dt; const strom = f.drehzahl > 300, blitz = uhr % 1.3;
      L.rot.visible = L.gruen.visible = L.heck.visible = strom; L.dreh.visible = strom && uhr % 1 < 0.35;
      L.blitzL.visible = L.blitzR.visible = strom && (blitz < 0.06 || (blitz > 0.16 && blitz < 0.22)); L.lande.visible = strom && f.fahrwerk > 0.9 && f.klappen > 0.2;      // das Landelicht sitzt am Bugfahrwerk
    }
  };
}
const NULL = new THREE.Vector3();
