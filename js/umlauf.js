// Flugsimulator – der Dienstplan bei der Fluggesellschaft: ein Umlauf mit vier Linienflügen an einem Tag (ohne Grafik).
// Von deinem Flughafen hin und zurück, und dann noch einmal woandershin. Die Uhr läuft den ganzen Dienst durch: Wer spät landet, fliegt auch spät
// wieder los. Aufholen kann man am Tor (js/abfertigung.js) und ein bisschen in der Luft. Abends wird es dunkel, das Wetter wird schlechter,
// und um 22:30 Uhr schließt der Flughafen (NACHTRUHE). Der Umlauf steht im Karriere-Stand (K.umlauf): Man kann zwischen zwei Flügen aufhören und später weitermachen.
import { baueFlug, merkeLohn, neuesBrett, hat, KAPITAEN_MEHR } from './karriere.js';
import { PLAETZE, platzVon } from './region.js';
import { PLAN_MIN } from './abfertigung.js';
import { KAPITAENE, OFFIZIERE, kapitaenVon } from './kollege.js';
import { FLUGZEUGE } from './flugzeuge.js';

export const NACHTRUHE = 22 * 60 + 30, PUENKTLICH = 5, FLUEGE = 4;
export const GEHALT = { flug: 260, puenktlich: 450, froh: 200, ruhe: 0.5 };      // je Flug, Bonus am Ende; ruhe = so viel bleibt vom letzten Flug, wenn man die Nachtruhe reißt
export const ROLLEN = 7;      // Minuten von der Landung bis ans Tor und vom Tor bis zur Bahn, zusammen
const klemme = (x, a, b) => Math.max(a, Math.min(b, x));
export const uhrText = min => { const m = Math.round(min); return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const wuerfel = saat => () => { saat = (saat * 1664525 + 1013904223) % 4294967296; return saat / 4294967296; };
const nimm = (l, w) => l[Math.floor(w() * l.length)];

// Wetter und Tageszeit je Flug: Der Tag fängt harmlos an
const TAG = [{ wetter: ['ruhig', 'leicht'], zeit: 'tag' }, { wetter: ['leicht', 'seite'], zeit: 'tag' }, { wetter: ['wolken', 'seite'], zeit: 'abend' }, { wetter: ['tief', 'wolken', 'boeig'], zeit: 'nacht' }];

// Welche Flugzeuge kann man im Dienst fliegen? Die Fluggesellschaft gehört dazu
export const FIRMEN = { reiher: 'Seeadler', kranich: 'Alpenflug' };
export const dienstMit = K => Object.keys(FIRMEN).filter(a => hat(K, a));
export const kannUmlauf = K => hat(K, 'reiher') && platzVon(K.ort).gross && !K.umlauf;

// Einen Dienst zusammenstellen: zwei verschiedene Ziele, jedes Mal wieder heim. null = von hier geht es nicht
export function neuerUmlauf(K, art = 'reiher') {
  const w = wuerfel(K.saat = (K.saat * 31 + 17) % 1000003), S = platzVon(K.ort); w(); w();
  const ziele = PLAETZE.filter(P => { const d = Math.hypot(P.mx - S.mx, P.mz - S.mz) / 1000; return P.gross && P !== S && !P.tal && P.lang >= (FLUGZEUGE[art].bahnMin || 0) && d > 75 && d < 210; }).map(P => [w(), P]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const paare = []; for (const a of ziele) for (const b of ziele) if (a !== b) paare.push([a, b]);
  for (const [a, b] of paare) {
    const wege = [[S, a], [a, S], [S, b], [b, S]], fluege = [];
    for (let i = 0; i < FLUEGE; i++) { const T = TAG[i], F = baueFlug(wege[i][0].id, wege[i][1].id, nimm(T.wetter, w), T.zeit, art); if (!F) break; fluege.push(F); }
    if (fluege.length < FLUEGE) continue;
    const nr = 100 + Math.floor(w() * 800); fluege.forEach((F, i) => { F.nummer = `${FIRMEN[art]} ${nr + i}`; });
    // Der Flugplan: Der letzte Flug soll um 22:05 Uhr am Tor stehen. Davon wird rückwärts gerechnet.
    let t = NACHTRUHE - 25; for (let i = FLUEGE - 1; i >= 0; i--) { fluege[i].an = t; t -= Math.round(fluege[i].min) + ROLLEN; fluege[i].ab = t; t -= PLAN_MIN; }
    const chef = art === 'kranich' && hat(K, 'kapitaen');      // Bist du der Kapitän? Dann ist der Kollege ein Erster Offizier, und das Gehalt ist höher
    return { basis: S.id, art, chef, kapitaen: nimm(chef ? OFFIZIERE : KAPITAENE, w).id, lob: 0, fluege, nr: 0, uhr: fluege[0].ab + 4 + Math.floor(w() * 10),      // die Maschine kam schon mit etwas Verspätung herein
       froh: 75, dazu: { liter: 0, schief: 0, reifen: false }, hatte: [], logbuch: [], geld: 0, tor: false };
  }
  return null;
}
export const flugJetzt = U => U.fluege[U.nr];
// Verspätung in Minuten: vor dem Abflug gegen die Abflugzeit, nach der Landung gegen die Ankunftszeit
export const spaet = U => Math.max(0, Math.round(U.uhr - (U.tor || U.fertig ? U.fluege[U.fertig ? U.nr : U.nr - 1].an : flugJetzt(U).ab)));
export const wasKommt = U => { const v = spaet(U); return v <= PUENKTLICH ? 'pünktlich' : `${v} Minuten zu spät`; };

// Der nächste Flug als Job für das Spiel (derselbe Aufbau wie in js/karriere.js)
export function alsJob(U) {
  const F = flugJetzt(U), Z = platzVon(F.punkte.at(-1)).name;
  return { typ: 'umlauf', bild: '✈️', name: `${F.nummer} nach ${Z}`, text: '', punkte: F.punkte, hoehe: F.hoehe, wetter: F.wetter, zeit: F.zeit, flugzeug: U.art || 'reiher', bitte: U.dazu.reifen ? 'sanft' : 'ruhig', lohn: GEHALT.flug, min: F.min, nm: F.nm, dazu: { ...U.dazu } };
}

// Nach der Landung. r = Ergebnis der Reise (js/ueberland.js), bitteOk = Bitte erfüllt?
// Zurück: { weiter (geht es ans Tor?), ende (Dienst vorbei?), texte }
export function gelandet(K, r, bitteOk) {
  K.laeuft = null; const U = K.umlauf, F = flugJetzt(U), Z = platzVon(F.punkte.at(-1)), texte = [], letzter = U.nr === FLUEGE - 1, vorher = spaet(U);
  if (!r.amZiel || r.gesprungen) {
    U.fertig = true; const warum = r.gesprungen ? 'Du bist im Flug gesprungen. Der Dienst endet hier.' : r.bruch ? 'Nach dem Bruch ist der Dienst vorbei. Alle steigen heil aus.' : `Nicht in ${Z.name} angekommen. Eine andere Mannschaft übernimmt.`;
    return beende(K, { abbruch: true, bruch: !!r.bruch, texte: [warum] });
  }
  if (r.zeugnis) { U.lob += r.zeugnis.sterne; texte.push(r.zeugnis.text); }
  if (r.kommando) { U.froh += r.kommando.ok ? 6 : r.kommando.p ? 0 : -10; if (r.kommando.ok) texte.push('Gut entschieden, Kapitän. Das hat sich in der Kabine herumgesprochen.'); }
  U.uhr += r.min + ROLLEN; const L = r.landung, froh = L >= 5 ? 8 : L >= 4 ? 4 : L >= 3 ? 0 : -10;
  U.froh += froh + (bitteOk ? 0 : -6); if (L <= 2) texte.push('Die Landung war hart. Hinten hat jemand „Autsch!“ gerufen.'); else if (L >= 5) texte.push('Butterweich gelandet. In der Kabine wird geklatscht.');
  if (!bitteOk) texte.push(U.dazu.reifen ? 'Der angeschnittene Reifen hat einen harten Schlag abbekommen.' : 'Unterwegs war es zu wild. Zwei Becher Tomatensaft sind umgefallen.');
  if (U.dazu.reifen) { if (L <= 2) { U.uhr += 12; U.froh -= 10; texte.push('Der Reifen ist geplatzt! Das Auswechseln auf der Bahn kostet 12 Minuten.'); } else texte.push('Der Reifen hat gehalten. Jetzt bekommt ihr einen neuen.'); }
  U.froh = klemme(U.froh, 0, 100); U.dazu = { liter: 0, schief: 0, reifen: false };
  const v = Math.max(0, Math.round(U.uhr - F.an)); if (v > PUENKTLICH) U.froh = klemme(U.froh - Math.min(12, Math.round(v / 3)), 0, 100);
  U.logbuch.push({ text: `${F.nummer}: ${platzVon(F.punkte[0]).name} – ${Z.name}`, an: Math.round(U.uhr), spaet: v, landung: L });
  if (vorher > v && vorher > PUENKTLICH) texte.push(`In der Luft hast du ${vorher - v} ${vorher - v === 1 ? 'Minute' : 'Minuten'} aufgeholt.`);
  K.ort = Z.id; K.jobs++; K.je.umlauf = (K.je.umlauf || 0) + 1; if (U.art === 'kranich') K.je.jetdienst = (K.je.jetdienst || 0) + 1; if (U.chef) K.je.kapitaen = (K.je.kapitaen || 0) + 1; U.geld += merkeLohn(K, `Gehalt ${F.nummer}`, GEHALT.flug * (U.chef ? KAPITAEN_MEHR : 1) * (letzter && U.uhr > NACHTRUHE ? GEHALT.ruhe : 1));
  if (letzter) { U.fertig = true; return beende(K, { texte }); }
  U.nr++; U.tor = true; U.rollt = true;      // rollt = noch nicht auf dem Standplatz (js/einwinken.js)
  return { weiter: true, texte };
}
// Die Abfertigung ist vorbei: A = Abfertigung (js/abfertigung.js). Zu früh losfliegen geht nicht, dann wartet man bis zur Abflugzeit.
export function torFertig(K, A) {
  const U = K.umlauf; U.uhr = Math.max(U.uhr + A.min, flugJetzt(U).ab); U.froh = klemme(U.froh + A.froh, 0, 100); U.dazu = { ...A.dazu }; U.hatte = [...U.hatte, ...A.faelle.map(z => z.id)]; U.tor = false;
  return U;
}
// Passt der Rest des Tages noch vor die Nachtruhe? So viele Minuten Luft bleiben, wenn ab jetzt alles nach Plan läuft
export const luftBisNacht = U => Math.round(NACHTRUHE - U.fluege[FLUEGE - 1].an - spaet(U));

// Dienstschluss: Gehalt gab es schon je Flug, jetzt kommen Pünktlichkeit und Zufriedenheit dazu
function beende(K, { abbruch = false, bruch = false, texte = [] }) {
  const U = K.umlauf, v = abbruch ? 0 : spaet(U), ruhe = !abbruch && U.uhr <= NACHTRUHE, zeilen = [], bu = (text, betrag) => zeilen.push({ text, betrag: merkeLohn(K, text, betrag) }); let ruf = 0;
  if (!abbruch) {
    if (v <= PUENKTLICH) bu('Bonus: pünktlich Feierabend', GEHALT.puenktlich); if (U.froh >= 80) bu('Bonus: zufriedene Fluggäste', GEHALT.froh);
    ruf = 2 + (v <= PUENKTLICH ? 2 : 0) + (U.froh >= 80 ? 1 : 0) - (ruhe ? 0 : 2); K.umlaeufe = (K.umlaeufe || 0) + 1;
    if (U.lob >= 10) { ruf++; texte.push(`${kapitaenVon(U.kapitaen).name} schreibt ein Lob ins Dienstbuch.`); }
    if (!ruhe) texte.push(`Es ist ${uhrText(U.uhr)} Uhr. Die Nachtruhe ab ${uhrText(NACHTRUHE)} Uhr habt ihr gerissen: Für den letzten Flug gibt es nur das halbe Gehalt.`);
  } else ruf = bruch ? -3 : U.nr ? 0 : -1;
  const vor = K.ruf; K.ruf = klemme(K.ruf + ruf, 0, 100); K.umlauf = null; K.frei = true; neuesBrett(K);
  const sterne = abbruch ? 0 : 1 + (v <= PUENKTLICH ? 1 : 0) + (U.froh >= 80 ? 1 : 0);
  return { ende: true, abbruch, zeilen, ruf: K.ruf - vor, spaet: v, froh: U.froh, sterne, logbuch: U.logbuch, geld: U.geld + zeilen.reduce((s, z) => s + z.betrag, 0), texte };
}
// Den Dienst abgeben (zwischen zwei Flügen): Das Gehalt der geflogenen Strecken bleibt
export const gibAb = K => beende(K, { abbruch: true, texte: ['Eine andere Mannschaft übernimmt den Rest vom Dienst.'] });
// Auf dem Standplatz angekommen. e = Ergebnis vom Einwinken { min, froh }
export function eingewinkt(K, e) { const U = K.umlauf; U.rollt = false; U.uhr = Math.max(0, U.uhr + e.min); U.froh = klemme(U.froh + e.froh, 0, 100); return U; }
