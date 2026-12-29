// Flugsimulator – Flugplanung und Navigation für den Überlandflug. Ohne Grafik (das Prüfwerkzeug tools/ueberland.mjs rechnet mit).
//
// Ein Flugplan ist eine Kette von Punkten: Startplatz, Wegpunkte, Zielplatz. Zwischen zwei Punkten liegt ein „Bein“.
// Der Planer rechnet für jedes Bein: Kurs über Grund, Entfernung, den Steuerkurs gegen den Wind, Zeit und Sprit.
// Im Flug sagt das Navi, wohin es zum nächsten Punkt geht und wie weit man neben der Linie ist.
// Nord auf der Karte ist auch Nord auf dem Kompass (die kleine Abweichung der Kompassnadel lässt das Spiel weg).
import { KN, FT, GRAD, FLUGZEUGE, musterVon } from './flugzeuge.js';
import { dichte, RHO0 } from './physik.js';
import { PLAETZE, ORTE, SEEN, GIPFEL, ort, NM, NN, hoechstesZwischen, platzVon } from './region.js';
import { anflug, windDreieck, reiseGas, rundeFuer } from './anflug.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const wickel = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
// Kurs (im Uhrzeigersinn ab Norden) von einem Ort zu einem anderen. Erinnerung: +x ist Westen.
export const kursVon = (ax, az, bx, bz) => Math.atan2(-(bx - ax), bz - az);
export const grad3 = k => String(Math.round(((k / GRAD) % 360 + 360) % 360) || 360).padStart(3, '0');

// ---------------------------------------------------------------- Funkfeuer
// Sender am Boden, zu denen eine Nadel im Cockpit zeigt. Namen, Kennungen und Orte sind von uns gesetzt (keine echten Funkfeuer).
const feuer = (id, name, lat, lon, weit) => { const [x, z] = ort(lat, lon); return { id, name: 'Funkfeuer ' + name, kurz: name, x, z, art: 'feuer', weit }; };
export const FEUER = [
  feuer('LFD', 'Lerchenfeld', 47.990, 11.225), feuer('AGB', 'Augsburg', 48.400, 10.960), feuer('MUN', 'München Nord', 48.260, 11.520),
  feuer('ROS', 'Rosenheim', 47.920, 12.170), feuer('TLZ', 'Tölz', 47.800, 11.500), feuer('MRN', 'Murnau', 47.690, 11.230),
  // seit 05.12.2026: Sender für die große Gegend (weit = am Funk gibt es dafür noch keinen eigenen Satz)
  feuer('ERD', 'Erding', 48.330, 11.950, true), feuer('NBG', 'Nürnberg', 49.470, 11.200, true), feuer('STG', 'Stuttgart', 48.720, 9.330, true), feuer('INN', 'Inntal', 47.330, 11.650, true),
  feuer('SBG', 'Salzburg', 47.900, 12.950, true), feuer('ALG', 'Allgäu', 47.900, 10.300, true), feuer('BOD', 'Bodensee', 47.720, 9.600, true), feuer('ING', 'Ingolstadt', 48.750, 11.500, true),
  feuer('ULM', 'Ulm', 48.420, 10.050, true), feuer('RGB', 'Regensburg', 48.980, 12.050, true), feuer('KTZ', 'Kitzbühel', 47.450, 12.350, true)
];
// Was zeigt das Funkfeuer-Instrument? peil = Richtung zum Sender, dme = Entfernung in NM,
// nadel = −1 … 1: wo die gewählte Kurslinie liegt (rechts = nach rechts fliegen), zu = fliegt man zum Sender hin?
export function feuerAnzeige(f, F, kursGewaehlt) {
  const peil = kursVon(f.p[0], f.p[2], F.x, F.z), dme = Math.hypot(F.x - f.p[0], F.z - f.p[2]) / NM;
  const zu = Math.cos(peil - kursGewaehlt) >= 0, diff = zu ? wickel(peil - kursGewaehlt) : -wickel(peil + Math.PI - kursGewaehlt);
  return { id: F.id, name: F.name, peil, dme, zu, nadel: clamp(diff / (10 * GRAD), -1, 1), kurs: kursGewaehlt };
}

// ---------------------------------------------------------------- Punkte, die man im Planer antippen kann
export const PUNKTE = [
  ...PLAETZE.map(P => ({ id: P.id, name: P.name, x: P.mx, z: P.mz, art: 'platz', weit: !!P.gross })),
  ...FEUER.map(F => ({ id: F.id, name: F.name, x: F.x, z: F.z, art: 'feuer', weit: F.weit })),
  ...ORTE.map(o => ({ id: 'o:' + o.name, name: o.name, x: o.x, z: o.z, art: 'ort', weit: o.weit })),
  ...SEEN.map(s => ({ id: 's:' + s.name, name: s.name, x: s.x, z: s.z, art: 'see', weit: s.weit })),
  ...GIPFEL.map(g => ({ id: 'g:' + g.name, name: g.name, x: g.x, z: g.z, art: 'gipfel', weit: g.weit }))
];
export const punktVon = id => PUNKTE.find(p => p.id === id);
// Der nächste Punkt zu einem Ort auf der Karte (höchstens `weit` Meter weg); Flugplätze und Funkfeuer gewinnen knapp
export function punktNah(x, z, weit = 4000) {
  let best = null, d = weit;
  for (const p of PUNKTE) { const e = Math.hypot(p.x - x, p.z - z) * (p.art === 'platz' ? 0.6 : p.art === 'feuer' ? 0.8 : 1); if (e < d) { d = e; best = p; } }
  return best;
}

// Fertige Vorschläge für den Anfang
export const AUSFLUEGE = [
  { name: 'Kleines Dreieck zu den Bergen', text: 'Über den Starnberger See nach Königsdorf, an Kochelsee und Murnau vorbei nach Ohlstadt und zurück. Etwa 25 Minuten.', punkte: ['lerchenfeld', 'koenigsdorf', 'ohlstadt', 'lerchenfeld'], hoehe: 4500 },
  { name: 'Großes Dreieck im Norden', text: 'Nach Augsburg am Lech, weiter nach Oberschleißheim bei München und zurück. Etwa 45 Minuten.', punkte: ['lerchenfeld', 'augsburg', 'schleissheim', 'lerchenfeld'], hoehe: 4000 },
  { name: 'Zum Inn nach Vogtareuth', text: 'Über Wolfratshausen und Holzkirchen nach Osten bis zum Inn. Etwa 25 Minuten, gelandet wird in Vogtareuth.', punkte: ['lerchenfeld', 'o:Wolfratshausen', 'o:Holzkirchen', 'vogtareuth'], hoehe: 4500 },
  { name: 'Kurzer Hüpfer nach Königsdorf', text: 'Der einfachste Überlandflug: über den Starnberger See auf den Grasplatz bei Bad Tölz. Etwa 9 Minuten.', punkte: ['lerchenfeld', 's:Starnberger See', 'koenigsdorf'], hoehe: 4000 },
  // seit 05.12.2026: Ausflüge zu den großen Flughäfen (dort ist Linienverkehr)
  { name: 'Zum großen Flughafen München', text: 'Über Dachau und Oberschleißheim zum Flughafen im Erdinger Moos. Dort starten und landen die großen Jets. Etwa 25 Minuten.', punkte: ['lerchenfeld', 'o:Dachau', 'schleissheim', 'muenchen'], hoehe: 4000 },
  { name: 'Durchs Inntal nach Innsbruck', text: 'Über Bad Tölz und den Achensee ins Inntal und zwischen den Bergen nach Innsbruck. Für Geübte. Etwa 40 Minuten.', punkte: ['lerchenfeld', 'o:Bad Tölz', 's:Achensee', 'INN', 'innsbruck'], hoehe: 8500 },
  { name: 'Nach Salzburg am Alpenrand', text: 'Über Rosenheim und den Chiemsee nach Osten bis Salzburg. Etwa 45 Minuten.', punkte: ['lerchenfeld', 'o:Rosenheim', 's:Chiemsee', 'salzburg'], hoehe: 5500 },
  { name: 'Ins Allgäu nach Memmingen', text: 'Über Landsberg am Lech nach Westen ins Allgäu. Etwa 30 Minuten.', punkte: ['lerchenfeld', 'o:Landsberg', 'memmingen'], hoehe: 4500 },
  { name: 'An den Bodensee', text: 'Über Kempten und Lindau an den größten See der Gegend, gelandet wird in Friedrichshafen. Etwa 50 Minuten.', punkte: ['lerchenfeld', 'o:Kempten', 'o:Lindau', 'friedrichshafen'], hoehe: 6500 },
  { name: 'Nach Stuttgart', text: 'Über Augsburg und Ulm an der Donau nach Stuttgart. Ein langer Flug: etwa 65 Minuten, voll tanken.', punkte: ['lerchenfeld', 'augsburg', 'o:Ulm', 'stuttgart'], hoehe: 5500 },
  { name: 'In den Norden nach Nürnberg', text: 'Über Augsburg, die Donau und das Altmühltal nach Nürnberg. Etwa 65 Minuten, voll tanken.', punkte: ['lerchenfeld', 'augsburg', 'o:Ingolstadt', 'nuernberg'], hoehe: 5000 },
  { name: 'Von Flughafen zu Flughafen', text: 'Start am großen Flughafen München, über Landshut und Regensburg nach Nürnberg. Etwa 60 Minuten.', punkte: ['muenchen', 'o:Landshut', 'o:Regensburg', 'nuernberg'], hoehe: 5000 }
];

// ---------------------------------------------------------------- Der Flugplaner
// Reise mit 100 kn auf dem Fahrtmesser und 35 Litern je Stunde, 3 Liter für Anlassen und Rollen, 30 Minuten Reserve.
// Steigen: 700 Fuß je Minute mit 78 kn und Vollgas (50 Liter je Stunde). In der Platzrunde am Ziel fliegt man mit wenig Gas (22 Liter je Stunde);
// wie lange der Anflug dauert, rechnet anflug.js Stück für Stück aus (Einflug, Gegenanflug, Queranflug, Endanflug).
// Die Zahlen sind an der Lerche nachgemessen (künstlicher Pilot, tools/ueberland.mjs).
// Sie stehen je Muster in flugzeuge.js (T.reise). REISE = die Zahlen der Lerche; für einen Plan mit plan.flugzeug gelten die des Musters.
export const REISE = FLUGZEUGE.lerche.reise;
const auf100 = ft => Math.ceil(ft / 100 - 1e-9) * 100;
// So weit darf man höchstens neben der Linie fliegen, damit es den Navigations-Stern gibt (in NM) – je nach Navi-Stufe
export const NAVI_STUFEN = { leicht: 'Leicht: Das Navi zeigt Pfeil, Entfernung und Ablage', mittel: 'Mittel: nur die Karte (Taste M)', selbst: 'Selbst: nur Kurs und Stoppuhr vom Planzettel' };
export const NAVI_GRENZE = { leicht: 1.0, mittel: 1.5, selbst: 2.0 };
// plan = { punkte: [Punkt …], hoehe: Fuß über dem Meer, sprit: Liter im Tank }; wind = { aus: Grad, kn }
export function rechne(plan, wind = { aus: 0, kn: 0 }) {
  const M = musterVon(plan), REISE = M.reise;
  const P = plan.punkte, beine = [], wAus = wind.aus * GRAD, hinweise = [];
  // Oben ist die Luft dünner: Bei 100 kn auf dem Fahrtmesser ist das Flugzeug in 4500 Fuß in Wahrheit etwa 107 kn schnell
  const tas = REISE.tempo * Math.sqrt(RHO0 / dichte(plan.hoehe * FT));
  let weit = 0, zeit = 0, mindest = 0;
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], kurs = kursVon(a.x, a.z, b.x, b.z), strecke = Math.hypot(b.x - a.x, b.z - a.z) / NM;
    // Der Wind schiebt das Flugzeug zur Seite. Damit es trotzdem auf der Linie bleibt, hält man die Nase etwas in den Wind (Vorhaltewinkel).
    const { vor, grund } = windDreieck(kurs, tas, wind);                                     // grund = Tempo über Grund in kn
    const min = strecke / grund * 60, hoch = (hoechstesZwischen(a.x, a.z, b.x, b.z) + NN) / FT;
    beine.push({ von: a, nach: b, kurs, steuer: kurs + vor, vor, strecke, grund, min, liter: min / 60 * REISE.verbrauch, hoch });
    weit += strecke; zeit += min; mindest = Math.max(mindest, hoch);
  }
  // Dazu kommen der Steigflug (langsamer und durstiger als die Reise) und der Anflug am Ziel. Der Anflug beginnt EBEN_VOR Meilen vor dem
  // Zielplatz (bei kurzen Flügen nach zwei Dritteln): Das letzte Stück der Linie fliegt man nicht, sondern den Weg in die Platzrunde.
  const S = P[0] && platzVon(P[0].id), Z = P.length > 1 && platzVon(P[P.length - 1].id), steigMin = S ? Math.max(0, plan.hoehe - S.meer / FT) / REISE.steigen : 0, zeitBeine = zeit;
  let A = null, abMin = 0;
  if (beine.length && Z) {
    const RU = rundeFuer(M); let ab = Math.min(RU.eben, weit / 3), i = beine.length - 1;
    // vom Ziel aus rückwärts über die Beine gehen, bis das abgeschnittene Stück erreicht ist
    while (i > 0 && ab > beine[i].strecke + 1e-9) { ab -= beine[i].strecke; abMin += beine[i].min; i--; }
    const b = beine[i], u = b.strecke ? clamp(1 - ab / b.strecke, 0, 1) : 0; abMin += Math.min(ab, b.strecke) / b.grund * 60;
    A = anflug(Z, { x: b.von.x + (b.nach.x - b.von.x) * u, z: b.von.z + (b.nach.z - b.von.z) * u }, wind, auf100(Z.meer / FT + RU.hoch), M.tempoMal, RU);
    A.abNm = Math.min(RU.eben, weit / 3); A.abMin = abMin; A.liter = A.teile.reduce((s, t) => s + t.min / 60 * (reiseGas(t.art) ? REISE.verbrauch : REISE.anflugVerbrauch), 0);
  }
  zeit += steigMin * (1 - REISE.steigTempo / tas) - abMin;
  const liter = zeit / 60 * REISE.verbrauch + steigMin / 60 * (REISE.steigVerbrauch - REISE.verbrauch) + (A ? A.liter : 0) + REISE.rollen;
  zeit += A ? A.min : 0;
  const noetig = liter + REISE.reserve / 60 * REISE.verbrauch;
  mindest = Math.ceil((mindest + 1000) / 500) * 500;                         // 1000 Fuß über dem Höchsten, auf 500 aufgerundet
  if (P.length < 2) hinweise.push({ art: 'schlimm', text: 'Der Plan braucht einen Start und ein Ziel.' });
  if (P.length >= 2 && (P[0].art !== 'platz' || P[P.length - 1].art !== 'platz')) hinweise.push({ art: 'schlimm', text: 'Start und Ziel müssen Flugplätze sein.' });
  if (plan.sprit < liter) hinweise.push({ art: 'schlimm', text: `Zu wenig Sprit: Der Flug braucht etwa ${Math.ceil(liter)} Liter, getankt sind ${Math.round(plan.sprit)}.` });
  else if (plan.sprit < noetig) hinweise.push({ art: 'warn', text: `Knapp: Mit Reserve für ${REISE.reserve} Minuten wären ${Math.ceil(noetig)} Liter richtig.` });
  if (plan.hoehe < mindest) hinweise.push({ art: 'warn', text: `Zu tief geplant: Auf dem Weg liegt Gelände bis ${Math.round((mindest - 1000) / 100) * 100} ft. Flieg mindestens ${mindest} ft.` });
  if (M.bahnMin) for (const Q of [S, Z]) if (Q && Q.lang < M.bahnMin) hinweise.push({ art: 'schlimm', text: `Die Bahn in ${Q.name} ist nur ${Q.lang} m lang. Der ${M.name} braucht mindestens ${M.bahnMin} m.` });
  if (beine.some(b => b.strecke < 2)) hinweise.push({ art: 'warn', text: 'Zwei Punkte liegen sehr dicht beieinander.' });
  return { reise: REISE, muster: M, beine, weit, tas, zeit, zeitBeine, steigMin, anflug: A, liter, noetig, mindest, hinweise, ok: !hinweise.some(h => h.art === 'schlimm') };
}

// ---------------------------------------------------------------- Das Navi im Flug
// Es kennt das Bein, das gerade geflogen wird, und schaltet am Wegpunkt weiter.
export const TREFFER = 1500;              // so nah muss man an einem Wegpunkt vorbei, damit er als getroffen zählt (Meter)
export class Navi {
  constructor(plan) { this.plan = plan; this.nr = 1; this.punkte = plan.punkte.map(p => ({ id: p.id, name: p.name, nah: Infinity, getroffen: false })); this.maxAb = 0; this.neu = null; }
  get ziel() { return this.plan.punkte[this.nr]; }
  get letztes() { return this.nr >= this.plan.punkte.length - 1; }
  // Wo bin ich auf dem Bein? ablage = Meter rechts (+) oder links (−) von der Linie, rest = Meter bis zum Punkt entlang der Linie
  lage(f) {
    const a = this.plan.punkte[this.nr - 1], b = this.ziel, kurs = kursVon(a.x, a.z, b.x, b.z), lang = Math.hypot(b.x - a.x, b.z - a.z);
    const dx = f.p[0] - a.x, dz = f.p[2] - a.z, entlang = -dx * Math.sin(kurs) + dz * Math.cos(kurs), ablage = -(dx * Math.cos(kurs) + dz * Math.sin(kurs));
    const weit = Math.hypot(b.x - f.p[0], b.z - f.p[2]), tempo = Math.hypot(f.v[0], f.v[2]);
    return { von: a, nach: b, kurs, lang, entlang, ablage, weit, peil: kursVon(f.p[0], f.p[2], b.x, b.z), min: tempo > 15 ? weit / tempo / 60 : null };
  }
  // jedes Bild: Wegpunkt erreicht? Dann weiter zum nächsten Bein. Gibt den Punkt zurück, der gerade abgehakt wurde.
  schritt(f) {
    const L = this.lage(f), p = this.punkte[this.nr];
    p.nah = Math.min(p.nah, L.weit);
    // Wie weit neben der Linie? Rund um den Startplatz (5 km) und den Zielplatz (10 km) zählt es nicht: Dort fliegt man zur Platzrunde und in den Anflug.
    const jet = !!f.T.runde, amStart = this.nr === 1 && Math.hypot(f.p[0] - L.von.x, f.p[2] - L.von.z) < (jet ? 18000 : 5000), amZiel = this.letztes && L.weit < (jet ? 32000 : 10000);      // der Jet fliegt größere Bögen
    if (!f.amBoden && !amStart && !amZiel && !this.frei) this.maxAb = Math.max(this.maxAb, Math.min(Math.abs(L.ablage), L.weit));
    if (this.letztes) return null;
    if (L.weit < TREFFER * 0.6 || (L.entlang > L.lang && p.nah < 8000) || (p.nah < TREFFER && L.weit > p.nah + 400)) {
      p.getroffen = p.nah < TREFFER; this.nr++; this.neu = p; return p;
    }
    return null;
  }
}
