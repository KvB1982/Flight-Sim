// Prüft die Pilotenakte (js/laufbahn.js):  node tools/laufbahn.mjs
// Ein ausgedachter Pilot geht immer den „nächsten Schritt“. Geprüft wird: Der Weg führt vom ersten bis zum letzten Rang, ohne stecken zu bleiben,
// jeder vorgeschlagene Schritt gibt es wirklich, jedes Abzeichen ist erreichbar, und Flüge werden richtig gezählt.
import { RAENGE, ABZEICHEN, SPEICHER, buche, pruefe, lies, naechster, rangVon, anteil, ladeAkte } from '../js/laufbahn.js';
import { LEKTIONEN, merkeStand } from '../js/schule.js';
import { HERAUSFORDERUNGEN, merkeBeste } from '../js/herausforderungen.js';
import { AUSFLUEGE, rechne, punktVon } from '../js/navigation.js';
import { WETTER } from '../js/atmosphaere.js';
import { STARTS } from '../js/starts.js';
import { PLAETZE, platzVon } from '../js/region.js';
import { schreibeEintrag, ladeBuch } from '../js/checklisten.js';
import { FLUEGE, merkeGefuehrt } from '../js/gefuehrt.js';
import { landeNote } from '../js/flug.js';
import * as KA from '../js/karriere.js';

// Ein Schritt in der Karriere: Prüfung fliegen, anmelden oder den bestbezahlten Job vom Brett nehmen (gut geflogen). Zurück: Text oder ''
function karriereSchritt(s, N) {
  const K = KA.lade(s); if (!K.brett.length) KA.neuesBrett(K); let was = '', j;
  if (N.id !== 'job') {
    const L = KA.lizenzVon(N.id); if (!L) return '';
    if (K.lizenzen[L.id] !== 'angemeldet') { if (!KA.anmelden(K, L.id)) return ''; KA.merke(s, K); return 'angemeldet'; }
    if (L.pruefung.aufgabe) { merkeBeste(s, L.pruefung.aufgabe, 2); KA.bestanden(K, L.id); buche(s, { zeit: 240, landungen: [note(3, 'nuernberg')] }); KA.merke(s, K); return 'Prüfung'; }
    j = { ...L.pruefung, lizenz: L.id, min: 20 }; was = 'Prüfung';
  } else { j = [...K.brett].sort((a, b) => b.lohn - a.lohn)[0]; was = 'Job'; }
  const Z = j.punkte.at(-1); KA.rechneAb(K, j, { amZiel: true, motive: true, liter: j.min * 0.55, landung: 4, sterne: 4, ...(j.kommando || j.typ === 'jet' && KA.hat(K, 'kapitaen') ? { kommando: { p: 2, voll: 2, ok: true, alle: true } } : {}) }, true, Z); KA.merke(s, K);
  buche(s, { zeit: j.min * 60, nm: j.nm || 30, geplant: true, landungen: [note(4, Z)] }); return was;
}
let schlecht = 0;
const ok = (name, gut, mehr = '') => { if (!gut) schlecht++; console.log(`${gut ? '  ok ' : 'FALSCH'}  ${name}${mehr ? '   ' + mehr : ''}`); };
const neu = () => { const d = {}; return { d, getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = String(v); } }; };
const note = (sterne, platz = 'lerchenfeld', sink = 150, aufBahn = true) => ({ sterne, platz, sink, aufBahn });

// ---- 1. Der Weg: immer den nächsten Schritt tun
{
  const s = neu(), weg = []; let schritte = 0, jobs = 0, letzter = '';
  ok('Am Anfang: Flugschüler, erster Schritt ist die geführte Platzrunde', rangVon(lies(s)) === 0 && naechster(lies(s)).art === 'gefuehrt');
  for (; schritte < 400; schritte++) {
    const D = lies(s); if (rangVon(D) === RAENGE.length - 1) break;
    const N = naechster(D), vorher = anteil(RAENGE[rangVon(D) + 1], D);
    if (N.art === 'gefuehrt') { if (!FLUEGE[N.id]) { ok('Geführten Flug gibt es', false, N.id); break; } merkeGefuehrt(s, FLUEGE[N.id], Object.fromEntries(FLUEGE[N.id].schritte.map(x => [x.id, 'sitzt'])), true); buche(s, { zeit: 280, landungen: [note(3)] }); }
    else if (N.art === 'lektion') { if (!LEKTIONEN.find(l => l.id === N.id)) { ok('Lektion gibt es', false, N.id); break; } merkeStand(s, N.id, 2); buche(s, { zeit: 200, landungen: [] }); }
    else if (N.art === 'herausforderung') { if (!HERAUSFORDERUNGEN.find(h => h.id === N.id)) { ok('Herausforderung gibt es', false, N.id); break; } merkeBeste(s, N.id, 2); buche(s, { zeit: 180, landungen: [note(4)] }); }
    else if (N.art === 'frei') { if (!STARTS[N.id]) { ok('Start gibt es', false, N.id); break; } buche(s, { zeit: 150, landungen: [note(3)] }); }
    else if (N.art === 'karriere') { const was = karriereSchritt(s, N); jobs += was === 'Job'; if (!was) { ok('Schritt in der Karriere geht', false, N.titel); break; } }
    else {
      const A = AUSFLUEGE[N.id], p = A && A.punkte.map(punktVon), R = p && p.every(Boolean) && rechne({ punkte: p, hoehe: A.hoehe, sprit: 90 }, WETTER.ruhig);
      if (!R || !R.ok) { ok('Ausflug geht mit 90 Litern', false, String(N.id)); break; }
      buche(s, { zeit: R.zeit * 60, nm: R.weit, geplant: true, landungen: [note(4, A.punkte[A.punkte.length - 1])] });
    }
    const vomBrett = N.art === 'karriere', n = pruefe(s), D2 = lies(s);
    if (n.rang) weg.push(`${n.rang.name} nach ${schritte + 1} Flügen und ${Math.round(D2.a.zeit / 60)} min in der Luft`);
    else if (!vomBrett && anteil(RAENGE[rangVon(D2) + 1], D2) <= vorher) { ok('Der nächste Schritt bringt voran', false, N.titel + ' nach ' + letzter); break; }
    letzter = N.titel;
  }
  ok('Der nächste Schritt führt bis zum letzten Rang', rangVon(lies(s)) === RAENGE.length - 1, weg.join(' · ') + ` · dabei ${jobs} Jobs`);
  const N = naechster(lies(s)); ok('Auch danach gibt es einen nächsten Schritt', N && N.art === 'herausforderung', N.titel);
}
// ---- 2. Jedes Abzeichen ist erreichbar, und keines kommt doppelt
{
  const s = neu(); ok('Ohne Flug kein Abzeichen und kein Rang', !pruefe(s).abzeichen.length && !pruefe(s).rang);
  for (const l of LEKTIONEN) merkeStand(s, l.id, 3);
  for (const H of HERAUSFORDERUNGEN) merkeBeste(s, H.id, 3);
  { const K = KA.lade(s); for (const L of KA.LIZENZEN) K.lizenzen[L.id] = 'da'; K.jobs = 12; K.je = { reise: 5, linie: 5, jet: 5, kapitaen: 3 }; KA.merke(s, K); }
  let tagX = 100; for (const P of PLAETZE) buche(s, { zeit: 1800, nm: 40, geplant: true, sauber: true, auftrag: ++tagX, ueberraschung: true, ils: true, nacht: true, landungen: [note(5, P.id, 80)] });
  const n = pruefe(s); ok('Alle Abzeichen lassen sich verdienen', n.abzeichen.length === ABZEICHEN.length, ABZEICHEN.filter(x => !n.abzeichen.includes(x)).map(x => x.name).join(', '));
  ok('Neuer Rang wird einmal gemeldet', n.rang === RAENGE[RAENGE.length - 1] && !pruefe(s).rang && !pruefe(s).abzeichen.length);
}
// ---- 3. Zählen
{
  const s = neu();
  buche(s, { zeit: 60, landungen: [note(5), note(4), note(2)] }); let a = ladeAkte(s);
  ok('Drei Landungen in einem Flug', a.fluege === 1 && a.landungen === 3 && a.gut === 2 && a.fuenf === 1 && a.serieBest === 2 && a.serie === 0);
  buche(s, { neu: false, zeit: 30, landungen: [] }); a = ladeAkte(s); ok('Weiterfliegen ist kein neuer Flug', a.fluege === 1 && a.zeit === 90);
  buche(s, { zeit: 60, bruch: true, landungen: [note(1, 'augsburg')] }); a = ladeAkte(s); ok('Bruchlandung zählt nicht als Landung am Platz', a.landungen === 3 && !a.plaetze.augsburg);
  buche(s, { zeit: 60, landungen: [note(1, 'augsburg', 300, false)] }); a = ladeAkte(s); ok('Neben der Bahn zählt nicht', a.landungen === 3 && !a.plaetze.augsburg);
}
// ---- 4. Altes Flugbuch wird übernommen, kaputter Speicher stört nicht
{
  const s = neu();
  schreibeEintrag(s, { datum: 'a', dauer: 900, flugZeit: 600, landung: 4, regeln: 4, ueberland: 4, strecke: 'Lerchenfeld → Königsdorf', nm: 17, vergessen: [] });
  schreibeEintrag(s, { datum: 'b', dauer: 500, flugZeit: 300, landung: 5, regeln: 5, vergessen: [] });
  const a = ladeAkte(s); ok('Altes Flugbuch übernommen', a.fluege === 2 && a.zeit === 900 && a.geplant === 1 && a.plaetze.koenigsdorf === 1 && a.plaetze.lerchenfeld === 1);
  schreibeEintrag(s, { datum: 'c', dauer: 500, flugZeit: 100, landung: 5, regeln: 5, vergessen: [] }); buche(s, { zeit: 100, landungen: [note(5)] });
  ok('Danach zählt jeder Flug nur einmal', ladeAkte(s).fluege === 3 && ladeAkte(s).zeit === 1000);
  schreibeEintrag(s, { datum: 'c', dauer: 700, flugZeit: 400, landung: 5, vergessen: [] }); ok('Derselbe Flug steht nur einmal im Flugbuch', ladeBuch(s).length === 3 && ladeBuch(s)[0].flugZeit === 400);
  s.setItem(SPEICHER, '{kaputt'); ok('Kaputte Akte: fängt mit dem Flugbuch neu an', ladeAkte(s).fluege === 3);
  s.setItem(SPEICHER, JSON.stringify({ v: 1, rang: 2 })); ok('Einen Rang verliert man nicht wieder', rangVon(lies(s)) === 2);
  { const t = neu(), K = KA.lade(t); t.setItem(SPEICHER, JSON.stringify({ v: 1, rang: 2, zeit: 8000 })); K.lizenzen = { nacht: 'da', instrumente: 'da' }; KA.merke(t, K); for (const id of ['nacht', 'decke', 'durchstarten']) merkeBeste(t, id, 1);
    ok('Von einem alten Rang geht es weiter, auch wenn davor neue Bedingungen dazukamen', rangVon(lies(t)) === 3); }
  s.setItem(SPEICHER, JSON.stringify({ v: 1, rang: 4 })); ok('Alter Könner (Fassung 1) bleibt Könner, auch nach dem Speichern', RAENGE[rangVon(lies(s))].id === 'koenner' && (pruefe(s), RAENGE[rangVon(lies(s))].id === 'koenner'));
}
// ---- 5. Der kurze Satz zur Landung nennt das Wichtigste
{
  const P = platzVon('lerchenfeld'), n = landeNote({ x: 7, z: 200, kurs: P.kurs, sink: 4, schraeg: 0, roll: 0, nick: 0.05, ias: 26 });
  ok('Kurzer Satz = größter Abzug', n.kurz.startsWith('Sehr hart') && n.text.length > n.kurz.length, n.kurz);
}
console.log(schlecht ? `\n${schlecht} Fehler.` : '\nAlles in Ordnung.'); process.exit(schlecht ? 1 : 0);
