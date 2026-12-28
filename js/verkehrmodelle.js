// Flugsimulator – fertige 3D-Modelle für die anderen Flugzeuge (seit 07.12.2026, Kristian: „realistische 3D-Flugzeugmodelle mit Meshy“).
// Jedes Muster aus js/verkehrbau.js hat EIN Modell aus Meshy 7.1 (3D AI Studio) mit EINER Lackierung. Das Modell ersetzt das selbst
// gebaute Flugzeug nur, wenn die Lackierung passt (die anderen Lackierungen bleiben selbst gebaut, damit es bunt bleibt) und nur in der
// Nähe (NAH), weil ein Modell etwa zehnmal so viele Dreiecke hat wie das selbst gebaute.
import { GLTFLoader } from '../lib/GLTFLoader.js';

// Die Dateien sind die leichten Fassungen aus Blender (tools/blender/leicht.py): 7.000 bis 10.000 statt 30.000 Dreiecke, feine Rundungen als Normal-Map.
// Muster → Datei und die Lackierung, die das Modell trägt
export const MODELLE = {
  sperber: { datei: 'sperber_leicht.glb', lack: 'rot' },
  milan: { datei: 'milan_leicht.glb', lack: 'segelweiss' },
  falke: { datei: 'falke_leicht.glb', lack: 'weiss', fwBis: 0.95 },
  reiher: { datei: 'reiher_leicht.glb', lack: 'seeadler', fwBis: 0.95 },
  kranich: { datei: 'kranich_leicht.glb', lack: 'alpenflug', fwBis: 1.75 },
  albatros: { datei: 'albatros_leicht.glb', lack: 'nordstern', fwBis: 2.4 }
};
// fwBis = bis zu dieser Höhe über der Unterkante der Räder (Meter) gehört alles zum Fahrwerk – außer bei den Triebwerken unter dem Flügel
export const NAH = { klein: 2500, gross: 6000 };     // bis hierhin (Meter) das fertige Modell, weiter weg das selbst gebaute

const LADEN = {}, FERTIG = {};
// Lädt ein Modell (einmal) und gibt { geo, stoff } zurück: die Form mit der Nase nach +z, noch nicht auf das Muster gelegt
export function ladeModell(typ) {
  const M = MODELLE[typ];
  if (!M) return Promise.resolve(null);
  if (!LADEN[typ]) LADEN[typ] = new Promise(ok => new GLTFLoader().load(new URL('../modelle/' + M.datei, import.meta.url).href, gltf => {
    gltf.scene.updateMatrixWorld(true);
    let geo = null, map = null, rund = null; const blaetter = [];      // blaetter = Propeller als eigene Teile (tools/blender/beweglich.py), Drehpunkt = Nabe
    gltf.scene.traverse(o => { if (o.isMesh && o.name.startsWith('blatt')) { const n = new THREE.Vector3(); o.matrixWorld.decompose(n, new THREE.Quaternion(), new THREE.Vector3()); blaetter.push({ geo: o.geometry.clone().applyMatrix4(o.matrixWorld).translate(-n.x, -n.y, -n.z), nabe: n }); }
      else if (o.isMesh && !geo) { geo = o.geometry.clone().applyMatrix4(o.matrixWorld); map = o.material.map; rund = o.material.normalMap; } });
    if (!geo) { ok(null); return; }
    // Das Spiel rechnet ohne sRGB-Umwandlung und mit Lambert-Licht wie alles andere
    if (map) { map.encoding = THREE.LinearEncoding; map.anisotropy = 4; map.needsUpdate = true; }
    const w = nachVorn(geo); for (const t of blaetter) { t.geo.rotateY(w); t.nabe.applyAxisAngle(new THREE.Vector3(0, 1, 0), w); }
    ok(FERTIG[typ] = { geo, blaetter, stoff: new THREE.MeshPhongMaterial({ map, normalMap: rund || null, color: 0xd6d8dc, specular: 0x3a3a38, shininess: 40, side: THREE.DoubleSide }) });
  }, undefined, f => { console.warn('Modell nicht geladen: ' + typ, f); ok(null); }));
  return LADEN[typ];
}
export const geladen = typ => FERTIG[typ] || null;
export function ladeAlle() { return Promise.all(Object.keys(MODELLE).map(ladeModell)); }

// Meshy legt die Nase mal hierhin, mal dorthin. Das Leitwerk ist der höchste Punkt und steht hinten:
// Liegt es weit hinten in −x, schaut die Nase nach +x, und so weiter. Danach drehen wir die Nase nach +z.
function nachVorn(geo) {
  const p = geo.attributes.position, b = new THREE.Box3().setFromBufferAttribute(p), m = b.getCenter(new THREE.Vector3());
  let top = 0; for (let i = 1; i < p.count; i++) if (p.getY(i) > p.getY(top)) top = i;
  const dx = p.getX(top) - m.x, dz = p.getZ(top) - m.z;
  // Richtung zur Nase = weg vom Leitwerk; wir drehen um y, bis sie auf +z zeigt
  const nase = Math.abs(dx) > Math.abs(dz) ? [-Math.sign(dx), 0] : [0, -Math.sign(dz)];
  const w = Math.atan2(-nase[0], nase[1]); geo.rotateY(w); return w;
}

// Legt das Modell genau auf das selbst gebaute Muster: gleich lang, gleiche Mitte, Räder auf derselben Höhe.
// soll = Box3 des selbst gebauten Flugzeugs (Räder unten), triebwerke = die Triebwerke des Musters (die fahren nicht mit ein).
// Gibt { fest, fahrwerk } zurück; fahrwerk ist null, wenn das Muster ein festes Fahrwerk hat.
export function aufMass(typ, soll, festesFahrwerk, triebwerke = []) {
  const F = FERTIG[typ];
  if (!F) return null;
  const g = F.geo.clone(), b = new THREE.Box3().setFromBufferAttribute(g.attributes.position);
  for (const t of F.blaetter) { t.geo.computeBoundingBox(); b.union(t.geo.boundingBox.clone().translate(t.nabe)); }
  const mal = (soll.max.z - soll.min.z) / (b.max.z - b.min.z);
  g.scale(mal, mal, mal);
  const hin = new THREE.Vector3((soll.min.x + soll.max.x) / 2 - (b.min.x + b.max.x) / 2 * mal, soll.min.y - b.min.y * mal, (soll.min.z + soll.max.z) / 2 - (b.min.z + b.max.z) / 2 * mal); g.translate(hin.x, hin.y, hin.z);
  const blaetter = F.blaetter.map(t => ({ geo: t.geo.clone().scale(mal, mal, mal), nabe: t.nabe.clone().multiplyScalar(mal).add(hin) }));
  if (festesFahrwerk) return { fest: g, fahrwerk: null, blaetter };
  // Fahrwerk = alle Dreiecke, deren Mitte unter dem Bauch liegt, aber nicht in einem Triebwerk unter dem Flügel
  const festUnten = soll.min.y + (MODELLE[typ].fwBis || 0.8);
  const gondeln = triebwerke.filter(t => t.art === 'jet' && t.x).map(t => [t.x - t.r * 1.3, t.x + t.r * 1.3]);
  const nicht = g.index ? g.toNonIndexed() : g, p = nicht.attributes, oben = {}, unten = {};
  for (const k in p) { oben[k] = []; unten[k] = []; }
  const n = p.position.count;
  for (let t = 0; t < n; t += 3) {
    const y = (p.position.getY(t) + p.position.getY(t + 1) + p.position.getY(t + 2)) / 3;
    const x = Math.abs(p.position.getX(t) + p.position.getX(t + 1) + p.position.getX(t + 2)) / 3;
    const ziel = y < festUnten && !gondeln.some(([a, b]) => x > a && x < b) ? unten : oben;
    for (const k in p) { const a = p[k], s = a.itemSize; for (let j = 0; j < 3; j++) for (let c = 0; c < s; c++) ziel[k].push(a.array[(t + j) * s + c]); }
  }
  const form = L => { const f = new THREE.BufferGeometry(); for (const k in L) f.setAttribute(k, new THREE.Float32BufferAttribute(L[k], p[k].itemSize)); f.computeBoundingSphere(); return f; };
  return { fest: form(oben), fahrwerk: form(unten), blaetter };
}
