// Flugsimulator – die Kameras: im Cockpit (Kopf des Piloten), hinter dem Flugzeug, vom Turm, und zu Fuß beim Außencheck.
// Aus main.js herausgelöst, damit die Hauptdatei kürzer wird.
import { GRAD } from './flugzeuge.js';
import { bodenHoehe } from './platz.js';
import { naechsterPlatz, platzWelt } from './region.js';
import { BRETT_ANTEIL } from './instrumente.js';

const THREE = window.THREE;
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), V4 = new THREE.Vector3(), STRAHL = new THREE.Raycaster(), RUNTER = new THREE.Vector3(0, -1, 0), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), HOCH = new THREE.Vector3(0, 1, 0), QUER = new THREE.Vector3(1, 0, 0), UM = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
// Wohin man schaut. Im Cockpit: az = Kopf nach rechts gedreht, el = nach oben. In der Außenansicht: az = Kamera um das
// Flugzeug herum (0 = genau dahinter), el = Kamera höher, weit = Abstand. Mit dem Finger oder der Maus ziehen dreht den Blick
// und er bleibt so; die Tasten J L I K gelten im Cockpit nur, solange man sie hält (kurz zur Seite schauen).
const AUSSEN_EL = 0.27, AUSSEN_WEIT = 15;
// Zu Fuß hinter der Figur: so weit weg (Meter) und so schräg von oben (Bogenmaß) steht die Kamera
const FUSS_ABSTAND = 4.2, FUSS_NAH = 2, FUSS_WEIT = 12, FUSS_EL = 0.2, DICK = 0.4;   // DICK: ab so viel Meter Flugzeug zwischen Kopf und Kamera rückt sie heran
export class Kamera {
  // welt, lerche, eingabe, E (Einstellungen) bleiben fest; das Flugzeug und der Mensch zu Fuß kommen bei jedem Bild neu mit
  constructor(welt, lerche, eingabe, E) {
    this.welt = welt; this.lerche = lerche; this.eingabe = eingabe; this.E = E;
    this.blick = { az: 0, el: 0, weit: AUSSEN_WEIT, jetztAz: 0, jetztEl: 0, brettWeg: false };
    this.alt = null;                     // wo die Kamera hinter dem Flugzeug zuletzt war (sie schwenkt weich nach)
  }
  // Blick geradeaus; mit sofort = true ohne weiches Nachdrehen
  mitte(sofort) { const b = this.blick; b.az = 0; b.el = 0; b.weit = AUSSEN_WEIT; if (sofort) { b.jetztAz = b.jetztEl = 0; this.alt = null; } }
  blickSchritt(dt) {
    const blick = this.blick, E = this.E, eingabe = this.eingabe;
    const cockpit = E.kamera === 'cockpit', li = eingabe.unten('KeyJ'), re = eingabe.unten('KeyL'), ho = eingabe.unten('KeyI'), ru = eingabe.unten('KeyK');
    let az = blick.az, el = blick.el;
    if (cockpit) {
      // Tasten: zur Seite 90°, beide zusammen oder K = nach hinten, I = nach oben
      if (li && re || ru) az = Math.PI * (blick.jetztAz < 0 ? -1 : 1); else if (li) az = -Math.PI / 2; else if (re) az = Math.PI / 2;
      if (ho) el = 0.45;
    } else {
      blick.az += ((re ? 1 : 0) - (li ? 1 : 0)) * 1.6 * dt; blick.el = Math.max(-0.2, Math.min(1.25, blick.el + ((ho ? 1 : 0) - (ru ? 1 : 0)) * 0.9 * dt));
      blick.weit = Math.max(6, Math.min(120, blick.weit * Math.exp(((eingabe.unten('Minus', 'NumpadSubtract') ? 1 : 0) - (eingabe.unten('Equal', 'BracketRight', 'NumpadAdd') ? 1 : 0)) * 1.2 * dt)));
      az = blick.az; el = blick.el;
    }
    const k = 1 - Math.exp(-9 * dt);
    blick.jetztAz += (az - blick.jetztAz) * k; blick.jetztEl += (el - blick.jetztEl) * k;
  }
  // Alle Formen des Flugzeugs (ohne Schilder und Punkte), einmal gesammelt – gegen sie wird zu Fuß die Sicht geprüft
  formen() {
    if (!this._formen) this._formen = this.lerche.selbst.slice();    // auch wenn das fertige Modell zu sehen ist: es hat ungefähr dieselbe Form
    this.lerche.gruppe.updateMatrixWorld(true); return this._formen;
  }
  // Liegt über der Stelle (x, z) ein Flügel? Dann gibt es die Höhe knapp unter seiner Unterseite zurück, sonst unendlich.
  unterFluegel(x, z, boden) {
    STRAHL.set(V3.set(x, boden + 6, z), RUNTER); STRAHL.far = 6;
    const treffer = STRAHL.intersectObjects(this.formen(), false);
    if (!treffer.length) return Infinity;
    const unten = treffer[treffer.length - 1].point.y;      // der letzte Treffer von oben ist die Unterseite
    return unten > boden + 1.2 ? unten - 0.2 : Infinity;    // tiefer (Rumpf, Leitwerk): darüber darf die Kamera bleiben
  }
  // Steht etwas Dickes vom Flugzeug zwischen Kopf und Kamera (der Rumpf), rückt die Kamera bis kurz davor heran.
  // Dünnes wie eine Strebe oder ein Rad stört kaum – dafür springt die Kamera nicht heran. Wie dick es ist, sieht man,
  // wenn man einmal vom Kopf und einmal von der Kamera aus hinschaut (Rückseiten malt und trifft das Spiel nicht).
  freieSicht(kopf, kamera) {
    const weg = V3.copy(kamera).sub(kopf), lang = weg.length(), formen = this.formen();
    weg.normalize(); STRAHL.set(kopf, weg); STRAHL.far = lang;
    const hin = STRAHL.intersectObjects(formen, false); if (!hin.length) return kamera;
    STRAHL.set(kamera, V4.copy(weg).negate()); STRAHL.far = lang;
    const her = STRAHL.intersectObjects(formen, false), ende = her.length ? lang - her[0].distance : hin[0].distance;
    if (ende - hin[0].distance > DICK) kamera.copy(kopf).addScaledVector(weg, Math.max(0.8, hin[0].distance - 0.3));
    return kamera;
  }
  // stellt die Kamera für dieses Bild: f = Flugzeug, geher = Mensch zu Fuß (oder null)
  stelle(dt, f, geher) {
    const blick = this.blick, E = this.E, lerche = this.lerche, k = this.welt.kamera, W = window.innerWidth, H = window.innerHeight;
    this.blickSchritt(dt);
    // Zu Fuß: Die Kamera ist der Kopf des Menschen
    // Zu Fuß: Die Kamera steht hinter der Figur und schaut ihr über die Schulter (E.fuss = 'figur'),
    // oder sie ist der Kopf des Menschen (E.fuss = 'augen', umschalten mit der Kamera-Taste)
    if (geher) {
      lerche.gruppe.visible = true; lerche.sicht(E.modell !== false, false); blick.brettWeg = true; blick.d3 = false; if (lerche.cockpit) lerche.cockpit.zeige(false); k.clearViewOffset(); k.fov = 70; k.up.set(0, 1, 0);
      const boden = bodenHoehe(geher.x, geher.z), el = Math.max(-0.7, Math.min(0.7, blick.el)), vx = -Math.sin(geher.kurs), vz = Math.cos(geher.kurs);
      const naeher = (this.eingabe.unten('Equal', 'BracketRight', 'NumpadAdd') ? 1 : 0) - (this.eingabe.unten('Minus', 'NumpadSubtract') ? 1 : 0);
      blick.fuss = Math.max(FUSS_NAH, Math.min(FUSS_WEIT, (blick.fuss || FUSS_ABSTAND) * Math.exp(-naeher * 1.2 * dt)));
      if (E.fuss === 'augen') {
        const y = boden + 1.6;
        k.position.set(geher.x, y, geher.z); k.lookAt(geher.x + vx * Math.cos(el), y + Math.sin(el), geher.z + vz * Math.cos(el));
      } else {
        // hinter der Figur: Ziehen nach oben/unten hebt und senkt die Kamera, Mausrad und + − ändern den Abstand
        const hoch = FUSS_EL - el * 0.6, d = Math.max(FUSS_NAH, Math.min(FUSS_WEIT, blick.fuss || FUSS_ABSTAND));
        const kx = geher.x - vx * d * Math.cos(hoch), kz = geher.z - vz * d * Math.cos(hoch);
        let ky = Math.max(bodenHoehe(kx, kz) + 0.5, boden + 1.5 + d * Math.sin(hoch));
        // Das Flugzeug darf nicht zwischen Kamera und Figur stehen, und unter dem Flügel bleibt die Kamera unter dem Flügel
        ky = Math.min(ky, this.unterFluegel(kx, kz, boden));
        const ziel = this.freieSicht(V2.set(geher.x, boden + 1.5, geher.z), V.set(kx, ky, kz));
        if (!this.fuss) this.fuss = ziel.clone(); else this.fuss.lerp(ziel, 1 - Math.exp(-12 * dt));
        k.position.copy(this.fuss); k.lookAt(geher.x + vx * 0.6, boden + 1.35, geher.z + vz * 0.6);
      }
      k.near = 0.3; k.updateProjectionMatrix(); return;
    }
    this.fuss = null;
    // Wer im Cockpit zur Seite oder nach oben schaut, sieht das Instrumentenbrett nicht mehr – dafür Flügel und Streben
    blick.brettWeg = E.kamera === 'cockpit' && (Math.abs(blick.jetztAz) > 0.5 || blick.jetztEl > 0.3);
    // 3D-Cockpit aus eigenen Formen (Einstellung, zuerst an): kein gemaltes Brett, die Uhren sind im Bild (js/cockpit3d.js)
    const C = lerche.cockpit;
    blick.d3 = E.kamera === 'cockpit' && E.cockpit3d !== false && !!(C && C.da);
    if (C) C.zeige(blick.d3);
    lerche.gruppe.visible = E.kamera !== 'cockpit' || blick.brettWeg || blick.d3;
    // Im gemalten Cockpit die selbst gebaute Lerche; im 3D-Cockpit das fertige Modell, in der Kabine abgeschnitten (man sieht Haube, Flügel, Streben)
    lerche.sicht(E.modell !== false, E.kamera === 'cockpit', blick.d3);
    if (E.kamera === 'cockpit') {
      // Der Kopf des Piloten. Das Instrumentenbrett verdeckt unten das Bild, deshalb liegt der Horizont weiter oben.
      Q.set(f.q[0], f.q[1], f.q[2], f.q[3]);
      V.set(...(blick.d3 ? C.auge : f.T.auge)); if (blick.d3 && f.T.cockpit) V.add(V2.set(...f.T.cockpit)); V.applyQuaternion(Q); k.position.set(f.p[0] + V.x, f.p[1] + V.y, f.p[2] + V.z);
      k.quaternion.copy(Q).multiply(UM).multiply(Q2.setFromAxisAngle(HOCH, -blick.jetztAz)).multiply(Q3.setFromAxisAngle(QUER, blick.jetztEl));
      k.fov = blick.d3 ? 76 : 70;
      if (blick.d3) { const mehr = 1.4; k.setViewOffset(W, H * mehr, 0, H * (mehr - 1), W, H); }      // 3D-Cockpit: weiter Blick, Horizont höher – man sieht Brett und Steuerhörner wie aus dem Pilotensitz
      else if (blick.brettWeg) k.clearViewOffset(); else { const mehr = 1 + BRETT_ANTEIL * 0.75; k.setViewOffset(W, H * mehr, 0, H * (mehr - 1), W, H); }
    } else {
      k.clearViewOffset();
      if (E.kamera === 'hinten') {
        // um das Flugzeug herum, der Horizont bleibt gerade; die Kamera schwenkt weich nach
        const w = f.kurs + blick.jetztAz, el = AUSSEN_EL + blick.jetztEl, d = blick.weit * Math.max(1, f.T.spann / 11.5), vorn = Math.max(0, Math.cos(blick.jetztAz)) * 8;
        const ziel = new THREE.Vector3(f.p[0] + Math.sin(w) * d * Math.cos(el), f.p[1] + d * Math.sin(el) - Math.sin(f.nick) * 6 * Math.cos(blick.jetztAz), f.p[2] - Math.cos(w) * d * Math.cos(el));
        ziel.y = Math.max(ziel.y, bodenHoehe(ziel.x, ziel.z) + 1.2);
        if (!this.alt) { this.alt = ziel.clone(); this.kurs = f.kurs; } else this.alt.lerp(ziel, 1 - Math.exp(-6 * dt));
        // Der Punkt, auf den die Kamera schaut, folgt dem Kurs weich: Pendelt die Nase in einer Bö ein wenig, wackelt nicht gleich die ganze Welt
        const dk = Math.atan2(Math.sin(f.kurs - this.kurs), Math.cos(f.kurs - this.kurs)); this.kurs += dk * (1 - Math.exp(-5 * dt));
        k.position.copy(this.alt); k.up.set(0, 1, 0); k.lookAt(f.p[0] - Math.sin(this.kurs) * vorn, f.p[1] + 1, f.p[2] + Math.cos(this.kurs) * vorn); k.fov = 62;
      } else {
        // vom Turm aus: Die Kamera steht fest und schaut dem Flugzeug nach, je weiter weg, desto stärker das Fernglas
        // der Turm des Platzes, der am nächsten liegt
        const P = naechsterPlatz(f.p[0], f.p[2]).platz, [tx, tz] = platzWelt(P, P.vorfeld.x - 30, P.vorfeld.z - 48);
        k.position.set(tx, P.hoehe + 17, tz); k.up.set(0, 1, 0); k.lookAt(f.p[0], f.p[1], f.p[2]);
        k.fov = Math.max(1.2, Math.min(50, 2 * Math.atan(22 / k.position.distanceTo(new THREE.Vector3(...f.p))) / GRAD));
      }
    }
    // Im 3D-Cockpit sind Tür und Fenster nur 0,3 m vom Kopf weg: die Kamera muss näher als sonst (0,3 m) anfangen zu malen
    k.near = blick.d3 ? 0.1 : 0.3;
    k.updateProjectionMatrix();
  }
}
