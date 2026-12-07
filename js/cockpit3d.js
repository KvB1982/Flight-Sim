// Das 3D-Cockpit der Lerche (seit 07.12.2026, Kristian: „baue für die Lerche ein realistisches Cockpit basierend auf einem Meshy-Bild“).
// Das Modell modelle/lerche_cockpit_meshy.glb kommt aus Meshy 7.1 (über 3D AI Studio, aus einem Vorlage-Bild): Boden, Sitze vorn und hinten,
// Brett mit Blendschutz, Steuerhörner, Seitenwände. Die Uhren im Modell sind nur gemalt und stehen still –
// deshalb klebt über den Uhren vor dem Piloten eine eigene Malfläche, auf der dieselben Uhren wie im 2D-Brett laufen (maleTafel).
import { GLTFLoader } from '../lib/GLTFLoader.js';
import { maleTafel } from './instrumente.js';

// Wo das Modell sitzt: Maße im Modell (Nase nach −x, Pilot links = +z), gemessen mit tools/_ck.html
const MASS = 0.94;                       // so groß, dass die Kabine 1,1 m breit ist wie unser Rumpf
const AUGE_IM_MODELL = [0.15, 0.6, 0.27]; // Kopf des Piloten über dem linken Vordersitz (Modell-Maße; Sitzkissen bei y −0,1, Blendschutz bei 0,43)
// Die Uhren-Fläche auf dem Brett (Modell-Maße): das Brett ist eine senkrechte Wand bei x = −0,517
const TAFEL = { x: -0.508, y1: 0.15, y2: 0.415, z1: 0.06, z2: 0.535 };
const TAKT = 1 / 30;                      // so oft werden die Uhren neu gemalt (Sekunden)

let LADEN = null;
function ladeCockpit() {
  if (!LADEN) LADEN = new Promise(ok => new GLTFLoader().load(new URL('../modelle/lerche_cockpit_meshy.glb', import.meta.url).href, gltf => {
    gltf.scene.traverse(o => {
      if (!o.isMesh) return;
      const map = o.material.map;
      // wie bei den anderen Modellen: Bild so nehmen, wie es ist, Lambert-Licht
      if (map) { map.encoding = THREE.LinearEncoding; map.anisotropy = 4; map.needsUpdate = true; }
      // etwas dunkler: In der Kabine fällt weniger Licht hin als draußen (Schatten rechnet das Spiel hier nicht)
      o.material = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, color: 0x9c9c9c });
    });
    ok(gltf.scene);
  }, undefined, f => { console.warn('Cockpit-Modell nicht geladen', f); ok(null); }));
  return LADEN;
}

// Die Kabine drumherum: Das Meshy-Modell hat nur niedrige Seiten, und unseren Rumpf sieht man von innen nicht.
// Deshalb Türverkleidung, Dach, Fensterholme und Mittelsteg aus einfachen Formen (Lerche-Maße: x links, y oben, z vorn).
const KABINE = { breit: 0.55, bruestung: 0.18, dach: 0.62, vorn: 0.68, hinten: -1.05, blende: 0.27, dachVorn: 0.42, holm: -0.28 };
function kabine(gruppe) {
  const K = KABINE, hell = new THREE.MeshLambertMaterial({ color: 0xb3ada0 }), dunkel = new THREE.MeshLambertMaterial({ color: 0x55524d });
  const kiste = (w, h, t, x, y, z, m) => { const k = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), m); k.position.set(x, y, z); gruppe.add(k); return k; };
  // Stab von Punkt a nach Punkt b (für die schrägen Fensterholme)
  const stab = (a, b, d, m) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), k = new THREE.Mesh(new THREE.BoxGeometry(d, d, A.distanceTo(B)), m);
    k.position.copy(A).add(B).multiplyScalar(0.5); k.lookAt(B); gruppe.add(k); };
  const lang = K.vorn - K.hinten, mitte = (K.vorn + K.hinten) / 2;
  for (const sx of [1, -1]) {
    kiste(0.03, K.bruestung + 0.45, lang, sx * K.breit, (K.bruestung - 0.45) / 2, mitte, hell);          // Türverkleidung bis zur Brüstung
    kiste(0.07, 0.04, lang, sx * (K.breit - 0.03), K.bruestung, mitte, dunkel);                           // Armlehne oben auf der Brüstung
    stab([sx * (K.breit - 0.03), K.blende, K.vorn], [sx * (K.breit - 0.03), K.dach, K.dachVorn], 0.06, dunkel);   // vorderer Holm neben der Scheibe
    stab([sx * K.breit, K.bruestung, K.holm], [sx * K.breit, K.dach, K.holm], 0.06, dunkel);                // Holm hinter der Tür
    stab([sx * K.breit, K.bruestung, K.hinten + 0.05], [sx * K.breit, K.dach, K.hinten + 0.05], 0.06, dunkel);
    stab([sx * K.breit, K.dach - 0.02, K.dachVorn], [sx * K.breit, K.dach - 0.02, K.hinten], 0.05, dunkel); // Türrahmen oben
  }
  kiste(K.breit * 2, 0.02, K.dachVorn - K.hinten, 0, K.dach, (K.dachVorn + K.hinten) / 2, hell);         // Dach (Himmel)
  kiste(K.breit * 2, 0.05, 0.05, 0, K.dach - 0.02, K.dachVorn, dunkel);                                   // Rahmen oben an der Scheibe
  stab([0, K.blende + 0.02, K.vorn - 0.04], [0, K.dach - 0.03, K.dachVorn + 0.02], 0.025, dunkel);         // Mittelsteg in der Scheibe
  kiste(0.045, 0.04, 0.04, 0, K.dach - 0.06, K.dachVorn + 0.04, dunkel);                                   // Magnetkompass oben am Steg
}

// auge = wo bei uns der Kopf des Piloten ist (f.T.auge). Gibt { gruppe, da, zeige(an), male(f, dt) } zurück.
export function baueCockpit3d(eltern, auge) {
  const gruppe = new THREE.Group(); gruppe.visible = false; eltern.add(gruppe);
  // Modell drehen (Nase nach +z) und so schieben, dass der Kopf auf dem Sitz genau bei `auge` ist
  const innen = new THREE.Group(); innen.rotation.y = Math.PI / 2; innen.scale.setScalar(MASS); gruppe.add(innen);
  const a = new THREE.Vector3(...AUGE_IM_MODELL).applyEuler(innen.rotation).multiplyScalar(MASS);
  innen.position.set(auge[0] - a.x, auge[1] - a.y, auge[2] - a.z);
  // Die Uhren: Malfläche → Bild → flaches Rechteck auf dem Brett
  const W = 1024, H = Math.round(W * (TAFEL.y2 - TAFEL.y1) / (TAFEL.z2 - TAFEL.z1));
  const bild = document.createElement('canvas'); bild.width = W; bild.height = H;
  const g = bild.getContext('2d'), tex = new THREE.CanvasTexture(bild); tex.anisotropy = 4;
  const tafel = new THREE.Mesh(new THREE.PlaneGeometry(TAFEL.z2 - TAFEL.z1, TAFEL.y2 - TAFEL.y1), new THREE.MeshBasicMaterial({ map: tex, color: 0xd8d8d8, transparent: true }));
  // Die Uhren sind beleuchtet: Sie werden nach dem Nacht-Schleier gemalt (js/wetterbild.js, renderOrder 50) und bleiben nachts lesbar
  tafel.renderOrder = 55;
  // Im Modell schaut das Brett nach +x (zum Piloten), die Fläche muss also nach +x zeigen; Breite läuft entlang z
  tafel.rotation.y = Math.PI / 2; tafel.position.set(TAFEL.x, (TAFEL.y1 + TAFEL.y2) / 2, (TAFEL.z1 + TAFEL.z2) / 2);
  innen.add(tafel);
  kabine(gruppe);
  const C = { gruppe, da: false, zeit: 0, tafel, bild };
  ladeCockpit().then(m => { if (!m) return; innen.add(m.clone()); C.da = true; });
  C.zeige = an => { gruppe.visible = an && C.da; };
  C.male = (f, dt) => {
    if (!gruppe.visible) return;
    C.zeit -= dt; if (C.zeit > 0) return; C.zeit = TAKT;
    maleTafel(g, W, H, f); tex.needsUpdate = true;
  };
  return C;
}
