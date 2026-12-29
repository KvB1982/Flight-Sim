// Flugsimulator – das Spiel: Menü, Schleife, Kameras, Anzeigen. Stufe 1: fliegen mit der Lerche 172. Stufe 2: die Flugschule.
import { neuesFlugzeug, setze, schritt, TAKT, KN } from './physik.js';
import { FT, GRAD, FLUGZEUGE, literVoll } from './flugzeuge.js';
import { mitHilfe, STUFEN, STUFEN_TEXT } from './hilfen.js';
import { neueLuft, WETTER } from './atmosphaere.js';
import { PLATZ, bodenHoehe, platzrunde, anflugweg } from './platz.js';
import { NN, NM, naechsterPlatz, bahnBeiWind, platzVon, bahnLage, bahnKurs } from './region.js';
import { HERAUSFORDERUNGEN, GRUPPEN, Pruefung, herausforderungVon, ladeBeste, merkeBeste } from './herausforderungen.js';
import { Ils, ilsVon, maleIls } from './ils.js';
import { ZEITEN, wolkenDecke, bahnInSicht, wetterAnsage } from './wetter.js';
import { rechne, grad3, AUSFLUEGE, NAVI_STUFEN, punktVon } from './navigation.js';
import { Reise, Zeitraffer, RAFFER, RAFFER_STUFEN, LITER } from './ueberland.js';
import { Unterwegs } from './ereignisse.js';
import { Auftrag, AUFTRAEGE, BITTEN, auftragFuer, tagNr } from './auftraege.js';
import * as KA from './karriere.js';
import { lackVon } from './hangar.js';
import { Sonderjob } from './sonderjobs.js';
import { SonderBild } from './sonderbild.js';
import { maleKarriere, maleAbrechnung, euro } from './karriereansicht.js';
import * as UM from './umlauf.js';
import { Abfertigung, SEK_JE_MIN } from './abfertigung.js';
import { TorAnsicht, maleDienstplan, maleUmlauf } from './toransicht.js';
import { TorBild } from './torbild.js';
import { Kollege } from './kollege.js';
import { Kapitaen } from './kapitaen.js';
import { Kommandant } from './kommandant.js';
import { maleAbschied, istKapitaen } from './abschied.js';
import { Einwinken, ZEICHEN, standplatz } from './einwinken.js';
import { EinwinkBild } from './einwinkbild.js';
import { baueBallon } from './ballonbild.js';
import { planVon } from './gefuehrt_flug.js';
import { ReiseAnsicht } from './reiseansicht.js';
import { lageBei, setzeInLuft, zielVor, zielZurueck } from './sprung.js';
import { Planer } from './planer.js';
import { Unterlagen } from './unterlagen.js';
import { LEKTIONEN, LEHRERIN, Unterricht, ladeStand, merkeStand, offen } from './schule.js';
import { maleNachflug } from './nachflug.js';
import { SCHALTER, neueSysteme, schalte, anlassen, sysSchritt, sysRuder, liter } from './systeme.js';
import { Ablauf, MODI, ladeBuch, ladeZustand, schreibeBuch, schreibeEintrag, minuten } from './checklisten.js';
import { STELLEN, Geher, weltOrt } from './rundgang.js';
import { buche, pruefe, lies, naechster, rangVon, RAENGE } from './laufbahn.js';
import { maleKopf, maleAkte, maleLohn } from './akteansicht.js';
import { RUNDE as GEF_RUNDE, FLUEGE, Gefuehrt, GENUG, geschafft, ladeGefuehrt, merkeGefuehrt } from './gefuehrt.js';
import { GefuehrtAnsicht } from './gefuehrtansicht.js';
import { Pilot } from './pilot.js';
import { Flug, BRUCH_TEXT } from './flug.js';
import { STARTS, startLage } from './starts.js';
import { Eingabe, TASTEN_HILFE } from './eingabe.js';
import { Neigung } from './neigung.js';
import { KnueppelEmpfang, handyAdresse } from './verbindung.js';
import { inApp, bibliothek, merkeRolle } from './native.js';
import { Welt } from './welt.js';
import { baueLerche } from './flugzeugbau.js';
import { baueReiseflugzeug } from './reiseflugzeugbau.js';
import { baueCockpit3d } from './cockpit3d.js';
import { baueCockpitLinie } from './cockpitlinie.js';
import { Verkehr } from './verkehr.js';
import { VerkehrBild } from './verkehrbild.js';
import { maleBrett, maleHud, maleWind, maleRaffer } from './instrumente.js';
import { DatenTafel } from './datentafel.js';
import { baueTouch } from './touch.js';
import { Klang } from './klang.js';
import { Kamera } from './kamera.js';
import { TempoWaechter } from './tempo.js';
import { scheinwerfer } from './nachtlicht.js';
import { Autopilot, TEILE, teileFuer } from './autopilot.js';
import { Rekorder, merkeFlug, ladeFluege, ladeFlug, loescheFlug, teile } from './rekorder.js';

const THREE = window.THREE;
const frage = new URLSearchParams(location.search);
const SPEICHER = 'flugsim.einstellungen.v1';
const $ = id => document.getElementById(id);

const KAMERAS = ['cockpit', 'hinten', 'turm'];

const E = Object.assign({ liste: 'gefuehrt', navi: 'leicht', reiseStart: 'park', start: 'bahn', wetter: 'ruhig', zeit: 'tag', hilfe: 'leicht', kamera: 'cockpit', ton: true, weg: true }, (() => { try { return JSON.parse(localStorage.getItem(SPEICHER)) || {}; } catch (e) { return {}; } })());
const merke = () => { try { localStorage.setItem(SPEICHER, JSON.stringify(E)); } catch (e) { /* egal */ } };

const welt = new Welt($('gl'));
const lerche = baueLerche(); welt.szene.add(lerche.gruppe);
lerche.cockpit = baueCockpit3d(lerche.gruppe);   // das 3D-Cockpit aus eigenen Formen (Einstellung E.cockpit3d)
// Das Flugzeug, das gerade zu sehen ist. Bussard und Habicht werden erst geladen, wenn man sie das erste Mal fliegt; jedes hat sein eigenes Cockpit.
const flieger = { lerche }; let maschine = lerche;
function nimmFlugzeug(art) {
  if (!flieger[art]) { flieger[art] = baueReiseflugzeug(art); flieger[art].lackiere(lackVon(KA.lade(localStorage))); welt.szene.add(flieger[art].gruppe); }
  const neu = flieger[art]; if (neu === maschine) return;
  maschine.gruppe.visible = false; if (!neu.cockpit) { neu.cockpit = (FLUGZEUGE[art].linie ? baueCockpitLinie : baueCockpit3d)(neu.gruppe, art); neu.cockpit.gruppe.position.set(...(FLUGZEUGE[art].cockpit || [0, 0, 0])); }
  maschine = kam.lerche = neu; if (neu.cockpit.kopf) kapitaen.wohne(neu.cockpit);
}
const lackiereAlle = () => { const L = lackVon(KA.lade(localStorage)); for (const a in flieger) flieger[a].lackiere(L); };      // die Lackierung aus dem Hangar (js/hangar.js)
lackiereAlle();
const pilot = new Pilot(welt.szene);        // die Figur, die man beim Außencheck um das Flugzeug steuert
const tempo = new TempoWaechter(welt.renderer);
const eingabe = new Eingabe(), neigung = eingabe.neigung = new Neigung(), klang = new Klang();
const empfang = new KnueppelEmpfang(frage.has('lokal'));
const istTouch = frage.has('touch') || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
let f = neuesFlugzeug('lerche'), luft = neueLuft(WETTER[E.wetter]), flug = new Flug();
let pause = true, imMenue = true, rest = 0, zuletzt = 0, infoZeit = 0;
// Flugschule: die Lektion, die gerade läuft (oder null im freien Flug), und die Spur des Flugs für die Nachbesprechung
let pruefung = null, notfallStand = '';      // Stufe 6: die Herausforderung, die gerade läuft (js/herausforderungen.js)
// Die Pilotenakte (js/laufbahn.js): was von diesem Flug schon eingetragen ist, und neue Ränge und Abzeichen, die man noch nicht gesehen hat
let gebucht = null, ilsGut = false, lohnOffen = { rang: null, abzeichen: [] };
// Der freie Flug: Wie lange steht man schon nach einer Landung (oder liegt nach einem Bruch da)? Danach kommt die Nachbesprechung.
let freiLand = 0;
// Der geführte Flug (js/gefuehrt.js): Jule hält das Spiel an und erklärt. gefKam = welche Ansicht man vorher hatte (geführt wird im Cockpit)
let gef = null, gefKam = null;
const gefSteht = () => !!gef && gef.steht;
let unterricht = null, spur = [], spurZeit = 0, marken = [], endeZeit = 0, lehrerZeit = 0, ergebnisAuf = false;
// Der ganze Flug (Stufe 3): der Ablauf mit den Checklisten und, solange man draußen ist, der Mensch zu Fuß
let ablauf = null, geher = null, brettAuf = false, listeAuf = true, panelStand = '';
// Der Flugrekorder schreibt jeden Flug mit (js/rekorder.js). nachHilfe = was zuletzt nach der Hilfe ans Flugzeug ging, pingZeit = wann der Funk wieder gemessen wird
const rek = new Rekorder(); let nachHilfe = null, pingZeit = 0, rekWas = '';
// Der Autopilot (js/autopilot.js): hält auf Wunsch Höhe, Kurs und Tempo, jedes einzeln. apAuf = ist sein Kasten aufgeklappt?
const ap = new Autopilot(); let apStand = '', apAuf = false;
// Zeitraffer: Im Überlandflug gehört er zur Reise, sonst gibt es einen eigenen. In Flugschule, geführtem Flug und Herausforderungen gibt es keinen.
let frei = new Zeitraffer(), zrAuf = false, zrStand = '', zrMal = RAFFER;
const rafferer = () => gef || unterricht || pruefung ? null : reise || frei;
// Stufe 5: das ILS im Flugzeug (js/ils.js) und das Wetter dieses Flugs: Wolkendecke (Spiel-Meter) und Tageszeit
const ils = ap.ils = new Ils(); let wetterJetzt = WETTER.ruhig, deckeJetzt = null, zeitJetzt = 'tag';
// Die Wetteransage (Kurzform) für einen Platz: Wind, Sicht, Wolken, Bahn in Betrieb, ob Sichtflug erlaubt ist
function ansageFuer(P) {
  const w = wetterJetzt, ende = bahnBeiWind(P, w.aus * GRAD, w.kn), I = ilsVon(P.id, ende);
  return wetterAnsage(P, w, zeitJetzt, { basis: deckeJetzt ? deckeJetzt.unten - w.decke * FT : 0, ils: I, bahn: P.bahnen[ende] });
}
// Welche Hilfe gilt gerade? Manche Lektion braucht mindestens „mittel“ (beim Abriss muss der Schutz aus sein).
// Manche Lektionen und Herausforderungen brauchen mindestens „mittel“ (mit „leicht“ verhindert die Hilfe den Abriss)
const hilfeMinJetzt = () => unterricht ? unterricht.l.hilfeMin : pruefung ? pruefung.H.hilfeMin : null;
const hilfeJetzt = () => { if (gef) return 'leicht'; const m = hilfeMinJetzt(); return m && STUFEN.indexOf(E.hilfe) < STUFEN.indexOf(m) ? m : E.hilfe; };
// Welcher Flugweg in der Luft gehört zu diesem Flug? In der Lektion sagt es die Lektion, sonst der Startort.
const wegJetzt = () => gef ? gef.F.weg : geher || reise || pruefung || (!unterricht && E.start === 'ils') ? null : unterricht ? unterricht.l.weg : f && f.T.heimat ? null : E.start === 'anflug' ? 'anflug' : 'runde';      // beim ILS-Anflug fliegt man nach Instrumenten, ohne Tunnel
// Überlandflug (Stufe 4): die Reise mit Navi und Funk. Was man davon sieht, malt die ReiseAnsicht (js/reiseansicht.js).
let reise = null;
// Was unterwegs passiert (js/ereignisse.js) und der Auftrag des Tages (js/auftraege.js). evPause = das Spiel steht, weil gerade gefragt wird
let unterwegs = null, tagAuftrag = null, evPause = false, evStand = '', dunst = null; const ballon = baueBallon();
// Der andere Verkehr (nicht in der Flugschule). spieler() sagt ihm, wo du bist.
let verkehr = null; const vbild = new VerkehrBild(welt.szene);
const spieler = () => ({ x: f.p[0], y: f.p[1], z: f.p[2], vx: f.v[0], vz: f.v[2], v: Math.hypot(f.v[0], f.v[2]), kurs: f.kurs || 0, boden: f.amBoden });
// Der Wind hängt von der Höhe über dem Boden ab (am Boden bremst die Erde ihn) – und der Boden liegt nicht überall gleich hoch
const umwelt = { wind: (p, t) => luft.wind([p[0], p[1] - bodenHoehe(p[0], p[2]), p[2]], t), boden: bodenHoehe };

// ---------------------------------------------------------------- Meldungen oben im Bild
function melde(text, art = 'info', sek = 6) {
  // Steht genau diese Meldung noch da, bleibt sie einfach länger stehen – sonst stapelt sich dieselbe Warnung über den Knöpfen
  const alt = [...$('meldungen').children].find(m => m.textContent === text && !m.classList.contains('weg'));
  if (alt) { clearTimeout(alt.uhr); alt.uhr = setTimeout(() => { alt.classList.add('weg'); setTimeout(() => alt.remove(), 600); }, sek * 1000); return; }
  const m = document.createElement('div'); m.className = 'meldung ' + art; m.textContent = text; $('meldungen').appendChild(m);
  while ($('meldungen').children.length > 3) $('meldungen').firstChild.remove();
  m.uhr = setTimeout(() => { m.classList.add('weg'); setTimeout(() => m.remove(), 600); }, sek * 1000);
}

// ---------------------------------------------------------------- Flug beginnen
let kurzJetzt = false;     // zeigt die Daten-Tabelle in diesem Flug nur das Wichtigste? (beim Start gefragt, siehe datenKurz)
let wetterFuer = null, menueSeite = 'start'; // welche Seite des Menüs offen ist (siehe zeigeSeite)
// los(lektion, sofort): lektion = eine Lektion der Flugschule, ein Plan (Überlandflug), 'ganz', eine Herausforderung oder null (freier Flug).
// Bei einer Herausforderung kommt zuerst die Lage-Karte; sofort = gleich los (Knopf „Gleich nochmal“).
function los(lektion, sofort) {
  torZu(); einwinkZu(); umlaufStand = null;
  kurzJetzt = datenKurz(); jobZeit = 0;
  rekEnde('neu');
  const gp = lektion && lektion.gefuehrt ? lektion : null;      // geführter Flug: { gefuehrt: RUNDE, art, ab, nur }
  if (gefKam) { E.kamera = gefKam; gefKam = null; }
  // Der geführte Flug nach Königsdorf ist auch ein Überlandflug (mit Navi, Funk und Planzettel), beginnt aber immer auf der Bahn und bei Windstille
  const l = lektion && lektion.schritte ? lektion : null, plan = lektion && lektion.punkte ? lektion : gp && gp.gefuehrt.plan ? planVon(gp.gefuehrt.plan) : null, H = lektion && lektion.ziele ? lektion : null;
  pruefung = H ? new Pruefung(H) : null; notfallStand = '';
  // Ein Überlandflug beginnt entweder gleich auf der Bahn oder – wie der ganze Flug – geparkt mit Außencheck, Tanken und Checklisten
  const park = !!plan && !gp && !plan.bahn && !plan.flugzeug && E.reiseStart !== 'bahn', ganz = lektion === 'ganz' || park;
  // In der Flugschule ist immer ruhiges Wetter. Eine Lektion beginnt an einem der Startorte oder schon in der Luft.
  const s = l ? { lage: l.lage || STARTS[l.start].lage } : H ? { lage: pruefung.lage } : plan ? { lage: {} } : ganz ? STARTS.vorfeld : gp ? STARTS.bahn : STARTS[E.start];
  ap.neu(); apAuf = zrAuf = false; frei = new Zeitraffer(); ils.neu();
  unterricht = l ? new Unterricht(l) : null; spur = []; spurZeit = 0; marken = []; endeZeit = 0; lehrerZeit = 0; ergebnisAuf = false;
  const zustand = ganz ? ladeZustand(localStorage) : null;
  const wName = plan && plan.wetter ? plan.wetter : l || gp ? 'ruhig' : !plan && !ganz && s.wetter ? s.wetter : E.wetter;      // der ILS-Start bringt sein eigenes Wetter mit
  reise = plan ? new Reise(plan, WETTER[wName], gp ? { navi: 'leicht', gefuehrt: true } : { navi: E.navi, ganz: park }) : null;
  gef = gp ? new Gefuehrt(gp.gefuehrt, { ...gp, reise }) : null;
  const art = plan && plan.flugzeug ? plan.flugzeug : H && H.flugzeug ? H.flugzeug : !l && !gp && !H && !ganz && !plan && flugzeugJetzt() || 'lerche'; nimmFlugzeug(art);
  f = neuesFlugzeug(art, ganz ? { sprit: zustand.sprit } : plan ? { sprit: plan.sprit * LITER } : H && H.flugzeug ? { sprit: 200 } : {}); luft = H ? pruefung.luft(WETTER) : neueLuft(WETTER[wName]); flug = new Flug();
  setze(f, plan ? reise.startLage() : { boden: 0, ...(H ? s.lage : startLage(s.lage, f.T)) });
  if (!plan && !H && f.T.heimat) { f.nn = NN; f.trimm = s.lage.tempo ? f.trimm : f.T.trimmStart; }      // große Flugzeuge starten im freien Flug von ihrem eigenen Flughafen
  // Die anderen Flugzeuge: Die Welt läuft schon zehn Minuten, dann wird rund um dich Platz gemacht
  vbild.neu(); verkehr = !l && !H && !gp && E.verkehr !== false ? new Verkehr(WETTER[wName], { saat: 1 + Math.floor(Math.random() * 1e6) }) : null;
  if (verkehr) { verkehr.vorlauf(600); verkehr.raeume(spieler()); }
  // Stufe 5: Wolken, Sicht und Tageszeit. Die Wolkendecke liegt über dem Startplatz fest (in der Flugschule immer Tag und klar).
  const heimat = naechsterPlatz(f.p[0], f.p[2]).platz;
  wetterJetzt = H ? pruefung.wetter(WETTER) : WETTER[wName]; zeitJetzt = plan && plan.zeit ? plan.zeit : l || gp ? 'tag' : H ? H.zeit || 'tag' : ZEITEN[E.zeit] ? E.zeit : 'tag'; deckeJetzt = wolkenDecke(wetterJetzt, heimat.hoehe);
  welt.setzeWetter(wetterJetzt, heimat.hoehe, zeitJetzt);
  if (!plan && !ganz && !l && !gp && s.ils) { ils.waehle(ilsVon(f.T.heimat || s.ils[0], s.ils[1])); ils.meldungen.length = 0; }
  if (H && H.ils) { ils.waehle(ilsVon(...H.ils)); ils.meldungen.length = 0; }
  if (H) f.nn = NN;      // Herausforderungen auf allen Plätzen: Höhenmesser über dem Meer, die Luft wird oben dünner (wie im Prüfwerkzeug)
  // Beim Überlandflug zählt die Höhe über dem Meer: für den Höhenmesser und für die Luft (oben ist sie dünner)
  if (plan) { f.nn = NN; f.trimm = f.T.trimmStart; }
  if (s.lage.tempo) { const w = luft.wind(f.p, 0); f.v[0] += w[0]; f.v[2] += w[2]; }      // in der Luft: Der Wind trägt das Flugzeug von Anfang an mit
  // Der ganze Flug beginnt draußen vor dem geparkten Flugzeug: Motor aus, alles gesichert
  ablauf = null; geher = null; brettAuf = false; panelStand = '';
  if (ganz) {
    f.motorAn = false; f.sys = neueSysteme(zustand); ablauf = new Ablauf(E.liste); geher = new Geher(f); blick.el = 0;
    listeAuf = E.liste !== 'selbst' && window.innerHeight >= 500;                  // auf dem kleinen Handy-Bildschirm fängt die Liste zugeklappt an
    if (park) { f.sys.spritSoll = Math.ceil(reise.rechnung.noetig); ablauf.ueberland = true; }
  }
  ansicht.neu(reise, f); ansicht.wetter = wetterJetzt; ansicht.planUm(E.plankurz || !!gp); if (reise) reise.anzeige = ansicht;
  // Ein Job aus der Karriere bringt Bitte, Wetter und Tageszeit selbst mit; gemessen wird wie beim Auftrag des Tages
  tagAuftrag = plan && plan.job && plan.job.kommando ? null : plan && plan.job ? new Auftrag(plan.job, reise, 0) : plan && plan.auftrag ? new Auftrag(AUFTRAEGE.find(a => a.id === plan.auftrag), reise, plan.tag) : null;
  f.schlepp = 0; const sonder = plan && plan.job && plan.job.sonder;      // Springer absetzen, Banner ziehen: dafür gibt es keine Überraschung
  unterwegs = sonder ? new Sonderjob(reise, plan.job) : plan && !gp ? new Unterwegs(reise, { an: E.ueberraschung !== false && !f.T.turbine, ohneUmleiten: !!tagAuftrag, gast: !tagAuftrag || !!tagAuftrag.A.gast || !!(KA.JOBS[tagAuftrag.A.typ] || {}).gast, nur: plan.nur || null }) : null; if (reise) reise.unterwegs = unterwegs;
  { const job = plan && plan.job, KS = KA.lade(localStorage), U = job && job.typ === 'umlauf' && KS.umlauf, chef = job && f.T.duese && (job.kommando || (U ? U.chef : job.typ !== 'pruefung' && KA.hat(KS, 'kapitaen')));
    kollege = job && f.T.turbine ? new Kollege({ ap, wer: U ? U.kapitaen : null, hallo: !U || U.nr === 0, alsKapitaen: chef }) : null;
    // Als Kapitän auf dem Jet entscheidet man unterwegs selbst (js/kommandant.js). Im Dienst mit vier Flügen landet man immer am Ziel, sonst passt der Dienstplan nicht mehr
    if (chef) unterwegs = reise.unterwegs = new Kommandant(reise, { liste: job.kommando || null, kollege, ohneUmleiten: !!U });
    if (job && job.kommando) setTimeout(() => melde(`${job.bild} ${job.name}. Heute entscheidest du. Es zählt, was du entscheidest und dass alle heil landen.`, 'info', 10), 0);
    kapitaen.nimm(kollege && kollege.K.id); }
  dunst = null; evZu(); sonderBild.neu(sonder ? unterwegs : null);
  eingabe.e.gas = f.gas || s.lage.gas || 0; eingabe.handyTrimm = 0;
  rest = 0; VOR.da = false; pause = false; imMenue = false; kam.mitte(true); gefAnsicht.zu();
  document.body.classList.toggle('gefuehrt', !!gp); $('sGef').style.display = gp ? '' : 'none';
  if (gp) { gefKam = E.kamera; E.kamera = 'cockpit'; gef.beginne(f, flug); }
  gebucht = { zeit: 0, noten: 0, neu: true, bruch: false, datum: new Date().toISOString() }; ilsGut = false; freiLand = 0; lohnOffen = { rang: null, abzeichen: [] };
  $('menue').classList.add('zu'); $('meldungen').innerHTML = ''; $('eLohn').innerHTML = '';
  $('ergebnis').classList.remove('an'); $('pause').classList.remove('an'); $('schule').classList.toggle('an', !!l || !!H || !!gp); document.body.classList.toggle('in-schule', !!l || !!H || !!gp);
  $('eBild').style.display = ''; $('eNochmal').style.display = ''; $('sNeu').style.display = H ? 'block' : 'none'; $('notfall').classList.remove('an');
  if (l) {
    $('sLehrer').textContent = ''; $('sAufgabe').textContent = ''; $('sName').textContent = l.name;
    if (hilfeJetzt() !== E.hilfe) melde('In dieser Lektion ist der Schutz vor dem Abriss ausgeschaltet (Hilfen: mittel).', 'info', 8);
  } else if (gp) { $('sName').textContent = gp.gefuehrt.name; $('sLehrer').textContent = ''; $('sAufgabe').textContent = ''; $('sTipp').textContent = ''; $('sLeiste').style.visibility = 'hidden';
  } else if (H) {
    $('sName').textContent = '🏅 ' + H.name; $('sLehrer').textContent = ''; $('sAufgabe').textContent = H.ziel; $('sTipp').textContent = '';
    if (hilfeJetzt() !== E.hilfe) melde(`Hier gilt mindestens die Hilfe „${hilfeJetzt()}“ – sonst verhindert die Hilfe genau das, worum es geht.`, 'info', 8);
  } else if (plan) {
    const b = reise.rechnung.beine[0], was = reise.start === reise.ziel ? 'Rundflug ab ' + reise.start.name : `Überlandflug von ${reise.start.name} nach ${reise.ziel.name}`;
    const bein = `Start auf der Piste ${reise.start.bahnen[reise.endeStart]}. Erstes Bein: Kurs ${grad3(b.steuer)}°, ${b.strecke.toFixed(0)} NM nach ${b.nach.name}, Reisehöhe ${plan.hoehe} ft.`;
    if (park) {
      melde(`${was}. Dein Flugzeug steht geparkt in ${reise.start.name}. Zuerst der Außencheck: Geh zu den gelben Kreisen. Im Tank sind ${liter(f)} Liter, der Flug braucht mit Reserve ${f.sys.spritSoll}.`, 'info', 14);
      melde(`${bein} ${luft.text} · ${MODI[E.liste].split(':')[0]}`, 'info', 12);
    } else {
      melde(`${was}. ${bein} Zuerst funken, dann starten.`, 'info', 14);
      melde(luft.text + ' · Hilfen: ' + E.hilfe + (touch ? '' : ' · M = Karte, O = Zeitraffer'), 'info', 10);
      if (tagAuftrag) melde(`${tagAuftrag.A.bild} ${tagAuftrag.A.name}. ${tagAuftrag.B.text}`, 'gut', 14);
    }
  } else if (ganz) {
    melde('Dein Flugzeug steht geparkt auf dem Vorfeld. Zuerst der Außencheck: Geh zu den gelben Kreisen und sieh nach dem Rechten.', 'info', 12);
    melde(luft.text + ' · ' + MODI[E.liste].split(':')[0], 'info', 8);
  } else if (s.ils) { melde(startText(), 'info', 16); melde(ansageFuer(ils.I.P), 'info', 14); }
  else { melde(startText(), 'info', 9); melde(luft.text + ' · Hilfen: ' + E.hilfe, 'info', 7); }
  // schlechtes Wetter oder Dunkelheit: die Wetteransage gleich dazu (F5 = nochmal)
  if (!l && !H && !gp && !s.ils && (deckeJetzt || wetterJetzt.sicht || zeitJetzt !== 'tag')) melde(ansageFuer(heimat), 'info', 12);
  malePanels();
  klang.stumm = !E.ton; klang.start();
  klang.ladeVor('ansage/'); if (l) klang.ladeVor(`jule/${l.id}_`); if (plan) { klang.ladeVor('info/'); klang.ladeVor('pilot/'); }      // Aufnahmen der Stimmen schon holen
  if (neigung.an) neigung.mitte();
  empfang.senden({ k: 'mitte' });
  window.__flugsim.f = f;
  // Der Flugrekorder läuft bei jedem Flug mit. Im Kopf steht, was für ein Flug es ist und womit gesteuert wird.
  rekWas = gp ? gp.gefuehrt.name : l ? 'Lektion: ' + l.name : H ? 'Herausforderung: ' + H.name : plan ? 'Überland: ' + reise.start.name + ' – ' + reise.ziel.name : ganz ? 'Der ganze Flug' : 'Freier Flug: ' + STARTS[E.start].name;
  nachHilfe = null;
  eingabe.funk.verloren = eingabe.funk.alt = eingabe.funk.zahl = 0;      // die Funk-Zähler gelten je Flug
  rek.beginn({ beginn: new Date().toISOString(), was: rekWas, hilfe: hilfeJetzt(), wetter: l ? 'ruhig' : H ? wetterJetzt.name : E.wetter, womit: eingabe.handyAn ? 'Handy' : eingabe.womit, nah: !!empfang.nahVerbunden, app: inApp,
    geraet: (navigator.userAgent.match(/iPad|iPhone|Android|Macintosh|Windows|Linux/) || ['?'])[0], schirm: [window.innerWidth, window.innerHeight], systeme: !!f.sys, ueberland: !!plan }, f);
  if (H && !sofort) zeigeLage(H);
}
// Flug zu Ende (Menü, Ergebnis, neuer Flug): Aufzeichnung auf dem Gerät merken. Zu kurze Flüge fallen weg.
function rekEnde(grund, mehr) {
  buchen();
  if (!rek.an) return;
  const a = rek.ende(f, grund, { funk: { verloren: eingabe.funk.verloren, alt: eingabe.funk.alt, nachrichten: eingabe.funk.zahl }, ...mehr });
  if (a) merkeFlug(a).then(maleRekorder).catch(() => { /* kein Speicher (z. B. privates Fenster): dann gibt es den Flug nur bis zum nächsten */ });
  window.__flugsim.aufzeichnung = a;
}
// In die Pilotenakte eintragen, was seit dem letzten Eintragen dazugekommen ist (im freien Flug darf man nach der Landung weiterfliegen).
// Lektion, Herausforderung und freier Flug bekommen auch eine Zeile im Flugbuch; der ganze und der geplante Flug schreiben ihre eigene.
function buchen(mehr = {}) {
  const g = gebucht; if (!g) return;
  const zeit = flug.flugZeit - g.zeit, landungen = flug.noten.slice(g.noten), bruch = !!f.bruch && !g.bruch;
  if (!landungen.length && zeit < (g.neu ? 10 : 1) && !Object.keys(mehr).length) return;
  buche(localStorage, { neu: g.neu, zeit, landungen, bruch, nacht: zeitJetzt === 'nacht', ils: ilsGut, ...mehr });
  g.zeit = flug.flugZeit; g.noten = flug.noten.length; g.neu = false; g.bruch = !!f.bruch; ilsGut = false;
  if (!ablauf && (!reise || gef) && flug.flugZeit > 10) schreibeEintrag(localStorage, { datum: g.datum, art: rekWas, dauer: Math.round(f.t), flugZeit: Math.round(flug.flugZeit), landung: flug.note ? flug.note.sterne : 0, bruch: !!f.bruch, vergessen: [] });
}
// Nach jedem Flug: neuer Rang, neue Abzeichen? weiter = true: ist der Knopf „Weiter“ noch frei, führt er zum nächsten Schritt
function zeigeLohn(weiter) {
  const n = pruefe(localStorage); lohnOffen = { rang: n.rang || lohnOffen.rang, abzeichen: [...lohnOffen.abzeichen, ...n.abzeichen] };
  maleLohn($('eLohn'), lohnOffen); if (n.rang || n.abzeichen.length) klang.fanfare(!!n.rang);
  // Der letzte Rang: Von hier geht es zum Rückblick mit Jules Brief
  if (n.rang && n.rang.id === 'kapitaen') { const b = document.createElement('button'); b.className = 'start'; b.textContent = '👨‍✈️ Vier Streifen und ein Brief für dich'; b.onclick = () => { menueSeite = 'abschied'; menue(); klang.fanfare(true); }; $('eLohn').appendChild(b); }
  if (!weiter || $('eWeiter').style.display !== 'none') return;
  const N = naechster(lies(localStorage));
  $('eWeiter').style.display = ''; $('eWeiter').textContent = 'Nächster Schritt: ' + N.titel; $('eWeiter').onclick = () => schrittTun(N);
}
// Ein fertiger Ausflug mit einem Tipp: Route, Höhe und Sprit sind schon ausgerechnet, der Motor läuft, es geht gleich auf der Bahn los
const ausflugPlan = A => ({ ids: [...A.punkte], hoehe: A.hoehe, sprit: 90, flugzeug: flugzeugJetzt() });
function losAusflug(A, mehr = {}) {
  const P = planVon(ausflugPlan(A)), noetig = rechne({ ...P, sprit: Infinity }, WETTER[E.wetter]).noetig;
  E.plan = { ...ausflugPlan(A), sprit: tankeFuer(noetig, 90, flugzeugJetzt()) }; merke(); los({ ...P, sprit: E.plan.sprit, bahn: true, ...mehr });
}
// ---------------------------------------------------------------- Überraschungen unterwegs: Karte mit zwei Knöpfen (das Spiel steht), danach eine Zeile oben im Bild
function evZu() { $('ereignis').classList.remove('an'); $('evZeile').classList.remove('an'); evStand = ''; evPause = false; ballon.visible = false; $('evKnopf').classList.remove('an'); }
function evWaehle(i) {
  if (!evPause || !unterwegs || !unterwegs.E.karte(unterwegs.k).knoepfe[i]) return;
  unterwegs.waehle(i, f); $('ereignis').classList.remove('an'); evPause = false; pause = false; rest = 0; rek.ereignis(f, 'unterwegs', { text: unterwegs.E.name, wahl: i });
}
const sonderBild = new SonderBild(welt.szene), sonderTaste = () => { if (kollege && !pause && reise) { if (kollege.druecke(f)) { kapitaen.greift(); klang.piep(); kollegeSchritt(0); } return; } if (!pause && unterwegs && unterwegs.sonder && reise) { unterwegs.druecke(f); rek.ereignis(f, 'sonderjob', { text: unterwegs.E.name }); } };
$('evKnopf').onclick = () => { $('evKnopf').blur(); sonderTaste(); };
// Im Verkehrsflugzeug sitzt ein Kapitän daneben (js/kollege.js): Er liest mit, mahnt und macht die Handgriffe, die man ansagt
let kollege = null; const kapitaen = new Kapitaen(lerche.gruppe);
function kollegeSchritt(sek) {
  const Z = reise.ziel; if (sek) kollege.schritt(f, sek, { weit: Math.hypot(f.p[0] - Z.mx, f.p[2] - Z.mz), letztes: reise.navi.letztes, hoch: f.p[1] - Z.hoehe, ein: Math.cos(f.kurs - bahnKurs(Z, reise.endeZiel)) > 0.3 });
  if (kollege.krank && kapitaen.M) kapitaen.nimm(null);      // ruht sich hinten aus: Der rechte Sitz ist leer
  for (const m of kollege.meldungen.splice(0)) { kapitaen.sagt(); melde(m.text, m.art, m.art === 'warn' ? 7 : 6); rek.ereignis(f, 'kollege', { text: m.text }); }
}
function unterwegsSchritt(sek) {
  const U = unterwegs; if (U.sonder) sonderBild.schritt(f, sek); if (reise.fertig) { $('evZeile').classList.remove('an'); $('evKnopf').classList.remove('an'); return; }
  if (tagAuftrag) tagAuftrag.schritt(f); jobMerken(sek);
  U.schritt(f, sek); if (kollege) kollegeSchritt(sek);
  for (const m of U.meldungen.splice(0)) { melde(m.text, m.art, 9); if (m.art === 'gut') klang.fanfare(false); }
  if (U.zustand === 'karte' && !evPause) {
    const K = U.E.karte(U.k); $('evTitel').textContent = K.titel; $('evText').textContent = K.text; $('evKnoepfe').innerHTML = '';
    K.knoepfe.forEach(([, text], i) => { const b = document.createElement('button'); b.textContent = (touch ? '' : `${i + 1}  `) + text; b.className = i ? '' : 'an'; b.onclick = () => { b.blur(); evWaehle(i); }; $('evKnoepfe').appendChild(b); });
    if (ansicht.kartenAuf) ansicht.karteUm(); $('ereignis').classList.add('an'); evPause = true; pause = true;
  }
  const zeile = umlaufZeile() || (U.zeile ? U.zeile(f) : ''); if (zeile !== evStand) { evStand = zeile; $('evZeile').textContent = zeile; $('evZeile').classList.toggle('an', !!zeile); }
  { const t = kollege ? (kollege.knopf(f) || {}).text : U.sonder && U.knopf(f), b = $('evKnopf'); if (b.dataset.t !== (t || '')) { b.dataset.t = t || ''; b.textContent = (t || '') + (touch ? '' : '  (Umschalt + 1)'); } b.classList.toggle('an', !!t); }
  if (U.ballon) { ballon.visible = Math.hypot(U.k.x - f.p[0], U.k.z - f.p[2]) < 12000; ballon.position.set(U.k.x, U.k.y, U.k.z); }
  // Dunst: Die Sicht geht in einer Minute langsam zurück
  if (U.sicht) {
    dunst ??= { t: 0, bild: 0, von: 45000, wetter: wetterJetzt, basis: naechsterPlatz(reise.start.mx, reise.start.mz).platz.hoehe }; dunst.t += sek; dunst.bild -= sek;
    if (dunst.t < 63 && dunst.bild <= 0) { dunst.bild = 1.5; const k = Math.min(1, dunst.t / 60); wetterJetzt = { ...dunst.wetter, sicht: Math.round(dunst.von * Math.pow(U.sicht / dunst.von, k)) }; welt.setzeWetter(wetterJetzt, dunst.basis, zeitJetzt); }
  }
}
// Alle fünf Sekunden in der Luft: im Stand der Karriere vermerken, dass dieser Job gerade läuft (siehe inDerLuft in js/karriere.js)
let jobZeit = 0;
function jobMerken(sek) {
  const job = (reise.planAnfang || reise.plan).job; jobZeit -= sek; if (!job || jobZeit > 0 || reise.fertig || ergebnisAuf || flug.flugZeit <= 5) return; jobZeit = 5;
  KA.merke(localStorage, KA.inDerLuft(KA.lade(localStorage), job, reise.spritStart - f.sprit / LITER));
}
// ---------------------------------------------------------------- Karriere (js/karriere.js): die Seite im Menü und der Start eines Jobs
// Bussard und Habicht darf man fliegen, sobald man in der Karriere die Lizenz dafür hat (oder alles freigeschaltet ist)
const flugzeugDa = art => !FLUGZEUGE[art].lizenz || !!E.allesOffen || KA.hat(KA.lade(localStorage), FLUGZEUGE[art].lizenz);
const flugzeugJetzt = () => FLUGZEUGE[E.flugzeug] && FLUGZEUGE[E.flugzeug].lizenz && flugzeugDa(E.flugzeug) ? E.flugzeug : null;      // null = die Lerche
// Was beim Start im freien Flug zu lesen ist: Bahn und Tempo passend zum Flugzeug
function startText() {
  const T = FLUGZEUGE[flugzeugJetzt() || 'lerche'], n = v => Math.round(v * T.tempoMal);
  return STARTS[E.start].text.replace('Bahn 36', T.heimat ? `Bahn ${platzVon(T.heimat).bahnen[0]} in ${platzVon(T.heimat).name}` : 'Bahn 36').replace('12 km', T.heimat ? '15 km' : '12 km')
    .replace('55 kn', (T.lizenz ? T.v.abheben : 55) + ' kn').replace('65 bis 70 kn', `${n(65)} bis ${n(70)} kn`);
}
const tankeFuer = (noetig, mindestens, art) => Math.min(art ? literVoll(art) : 200, Math.max(mindestens, Math.ceil(noetig / 10) * 10 + 10));
// Anfänger = noch kein Alleinflieger und nichts von Hand freigeschaltet: Das Menü klappt ein, was man erst später braucht
const anfaenger = () => !karriereOffen();
const karriereOffen = () => E.allesOffen || E.karriereFrei || rangVon(lies(localStorage)) >= 1;
function losJob(j) {
  const P = planVon({ ids: j.punkte, hoehe: j.hoehe, sprit: 0, flugzeug: j.flugzeug }), noetig = rechne({ ...P, sprit: Infinity }, WETTER[j.wetter || 'ruhig']).noetig;
  { const K = KA.lade(localStorage); if (K.nachricht) { K.nachricht = null; KA.merke(localStorage, K); } }
  // Ein Kapitän nimmt Sprit zum Warten und Ausweichen mit
  const mehr = j.flugzeug === 'kranich' && (j.kommando || KA.hat(KA.lade(localStorage), 'kapitaen')) ? 0.75 * FLUGZEUGE.kranich.reise.verbrauch : 0;
  menueSeite = 'karriere'; los({ ...P, sprit: tankeFuer(noetig + mehr, 60, j.flugzeug), bahn: true, job: j, wetter: j.wetter || 'ruhig', zeit: j.zeit || 'tag' });
}
// ---------------------------------------------------------------- Der Umlauf (js/umlauf.js): vier Linienflüge, dazwischen die Abfertigung am Tor
// tor = { A: Abfertigung, P: Platz, x, z, kurs, schub } solange man am Tor steht. Die Welt ist dann schon die des nächsten Flugs, das Flugzeug steht nur woanders.
let tor = null; const torBild = new TorBild(welt.szene);
const torAnsicht = new TorAnsicht($('tor'), { starte: id => { if (tor && tor.A.starte(id)) klang.piep(); }, antworte: i => { if (tor) tor.A.antworte(i); }, menue: () => menue() });
const torLicht = an => { const L = welt.wetterBild.boden; L.hausLicht(maschine.gruppe, an && L.an); L.hausLicht(torBild.g, an && L.an); };      // nachts steht alles im Licht der Masten
function torZu() { if (!tor) return; torLicht(false); if (tor.kamera) E.kamera = tor.kamera; tor = null; torBild.weg(); torAnsicht.zu(); }
// Weiter im Dienst: ans Tor oder gleich auf die Bahn
function umlaufWeiter(hier) {
  const K = KA.lade(localStorage), U = K.umlauf; if (!U) return; const amTor = U.tor, j = UM.alsJob(U); losJob(j);
  if (!amTor) {
    if (j.dazu.liter) f.sprit *= 1 + j.dazu.liter; reise.spritStart = f.sprit / LITER; f.trimm = Math.max(-1, Math.min(1, f.trimm + j.dazu.schief * 0.25));
    const v = UM.spaet(U); melde(`${UM.uhrText(U.uhr)} Uhr, ${v ? v + ' Minuten nach Plan' : 'genau nach Plan'}.` + (j.dazu.schief ? ` Achtung, das Flugzeug ist ${j.dazu.schief > 0 ? 'hinten' : 'vorn'} schwer: nachtrimmen!` : '') + (j.dazu.reifen ? ' Denk an den Reifen: ganz sanft aufsetzen!' : ''), v > UM.PUENKTLICH ? 'warn' : 'gut', 12); return;
  }
  if (U.rollt) { einwinkAuf(j); return; }
  const P = reise.start, { x, z, kurs } = standplatz(P);
  tor = { A: new Abfertigung({ noetig: reise.rechnung.noetig, hatte: U.hatte, mal: U.nr === UM.FLUEGE - 1 ? 2 : 1 }), P, x, z, kurs, schub: 0, kamera: E.kamera };
  setze(f, { x, z, kurs, boden: P.hoehe }); f.motorAn = false; f.drehzahl = 0; if (verkehr) verkehr.raeume(spieler());
  $('meldungen').innerHTML = ''; if (hier) torAnsicht.erst = hier; E.kamera = 'hinten'; kam.mitte(true); blick.az = blick.jetztAz = 2.2; blick.el = blick.jetztEl = 0.02; blick.weit = 14; blick.weit = f.T.duese ? 17 : 14; torBild.zeige(f, P.hoehe); torAnsicht.auf(U, tor.A);
}
// Rollen zum Standplatz: Man steuert selbst, der Einwinker zeigt den Weg (js/einwinken.js). Alles andere (Funk, Navi, Uhr) ruht.
let einwink = null; const einwinkBild = new EinwinkBild(welt.szene);
function einwinkAuf(j) {
  einwink = new Einwinken(reise.start); const s = einwink.start; setze(f, { x: s.x, z: s.z, kurs: s.kurs, boden: einwink.boden }); f.v[0] = -Math.sin(s.kurs) * s.tempo; f.v[2] = Math.cos(s.kurs) * s.tempo; eingabe.e.gas = 0; if (verkehr) verkehr.raeume(spieler());
  einwinkBild.zeige(einwink); $('meldungen').innerHTML = ''; document.body.classList.add('einwinken'); $('einwink').classList.add('an'); einwinkStand = '';
  melde(`Willkommen in ${reise.start.name}! Lenke wie immer und folge dem Einwinker. ${touch ? 'Der Bremsknopf hält an.' : 'B = Bremse, Bild auf = etwas Gas.'}`, 'info', 9);
}
let einwinkStand = '';
function einwinkZu() { if (!einwink) return; einwink = null; einwinkBild.weg(); welt.wetterBild.boden.hausLicht(einwinkBild.g, false); document.body.classList.remove('einwinken'); $('einwink').classList.remove('an'); }
function einwinkFertig() {
  const e = einwink.ergebnis, K = KA.lade(localStorage); if (K.umlauf) { UM.eingewinkt(K, e); KA.merke(localStorage, K); } einwinkZu(); umlaufWeiter(e.text);
}
$('ewWeg').onclick = () => { if (einwink) { einwink.ende(true); einwinkFertig(); } };
function einwinkSchritt(sek, e, ohneBild) {
  const W = einwink;
  if (!pause) {
    rest = Math.min(rest + sek, 0.1); while (rest >= TAKT) { VOR.p = f.p.slice(); VOR.q = f.q.slice(); VOR.da = true; schritt(f, mitHilfe(e, f, hilfeJetzt(), TAKT, true), TAKT, umwelt); rest -= TAKT; }
    f.ereignisse.length = 0; W.schritt(f, sek); if (W.fertig) { W.nach = (W.nach || 0) + sek; if (W.nach > 1.6) { einwinkFertig(); return; } }
  }
  const z = pause ? f : zeigeVon(f, rest / TAKT); f.licht = scheinwerfer(f, zeitJetzt !== 'tag'); maschine.stelle(z, pause ? 0 : sek); welt.schritt(z, luft); if (verkehr && !pause) verkehr.schritt(sek, null); vbild.schritt(verkehr, welt.kamera.position, pause ? 0 : sek);
  einwinkBild.schritt(pause ? 0 : sek, W.zeichen); { const L = welt.wetterBild.boden; L.hausLicht(einwinkBild.g, L.an); } kam.stelle(sek, z, null); kapitaen.schritt(pause ? 0 : sek, !!blick.d3 && !!kollege);
  const Z = ZEICHEN[W.zeichen], text = `${Z.bild}  ${Z.text}`, m = Math.round(Math.max(0, W.weit)), stand = text + m; if (stand !== einwinkStand) { einwinkStand = stand; $('ewZeichen').textContent = text; $('ewZeichen').className = W.zeichen; $('ewWeit').textContent = W.fertig ? '' : `noch ${m} m · ${Math.round(Math.hypot(f.v[0], f.v[2]) / KN)} kn`; }
  if (!ohneBild) { maschine.cockpit.male(f, sek, { ils, ap, reise, hoch: welt.renderer.domElement.height }); welt.male(); maleAnzeigen(); }
  if (touch) touch.zeige(neigung.an, eingabe.handyAn, false, false, false, null, null, null); klang.schritt(f, pause);
}
// Jedes Bild am Tor: Nur die Abfertigung läuft, geflogen wird nicht
function torSchritt(sek, ohneBild) {
  const { A, P } = tor, steht = pause || !!A.frage; if (!pause) A.schritt(sek / SEK_JE_MIN);
  // Zum Schluss schiebt der Schlepper das Flugzeug rückwärts vom Platz
  const w = A.von('weg'); if (w.zustand !== 'offen') tor.schub = 24 * Math.pow(1 - w.rest / w.dauer, 1.6);
  const x = tor.x + Math.sin(tor.kurs) * tor.schub, z = tor.z - Math.cos(tor.kurs) * tor.schub; f.p[0] = x; f.p[2] = z; E.kamera = 'hinten';
  f.licht = scheinwerfer(f, zeitJetzt !== 'tag'); maschine.stelle(f, 0); welt.schritt(f, luft); if (verkehr && !pause) verkehr.schritt(sek, null); vbild.schritt(verkehr, welt.kamera.position, pause ? 0 : sek); torBild.schritt(A, pause ? 0 : sek, tor.schub, f.p, tor.kurs, steht);
  torLicht(true); kam.stelle(sek, f, null); torAnsicht.male(); if (!ohneBild) { welt.male(); maleAnzeigen(); } klang.schritt(f, true);
  if (A.fertig) { const K = KA.lade(localStorage); if (K.umlauf) { UM.torFertig(K, A); KA.merke(localStorage, K); } torZu(); umlaufWeiter(); }
}
// Unterwegs: Wie spät ist es, und wann seid ihr da?
function umlaufZeile() {
  const job = reise && reise.plan.job; if (!job || job.typ !== 'umlauf') return null; umlaufStand ??= KA.lade(localStorage).umlauf; const U = umlaufStand; if (!U) return null;
  const N = reise.navi, R = reise.rechnung, noch = N.lage(f).weit / NM + R.beine.slice(N.nr).reduce((s, b) => s + b.strecke, 0), jetzt = U.uhr + reise.flugZeit / 60, an = jetzt + R.zeit * Math.min(1, noch / R.weit) + UM.ROLLEN, F = UM.flugJetzt(U), v = Math.round(an - F.an);
  return `🕗 ${UM.uhrText(jetzt)} Uhr · am Tor etwa ${UM.uhrText(an)}, Plan ${UM.uhrText(F.an)}` + (v > UM.PUENKTLICH ? ` (${v} min zu spät)` : ' ✔');
}
let umlaufStand = null;
function maleKarriereSeite() {
  const K = KA.lade(localStorage), D = lies(localStorage), offen = karriereOffen(), neu = () => { KA.merke(localStorage, K); maleKarriereSeite(); }; if (offen && !K.brett.length) KA.merke(localStorage, KA.neuesBrett(K));
  $('kKarriere').textContent = offen ? `${K.brett.length} Angebote · ${euro(K.geld)} · Ruf ${K.ruf}` : 'Ab Rang „Alleinflieger“';
  maleKarriere($('karriereSeite'), K, offen, { dienst: k => { if (K.umlauf || UM.kannUmlauf(K)) maleDienstplan(k, K.umlauf, { mit: UM.dienstMit(K), neu: a => { K.umlauf = UM.neuerUmlauf(K, a); if (!K.umlauf) K.nachricht = 'Von hier aus gibt es gerade keinen Dienst mit diesem Flugzeug.'; neu(); }, weiter: () => umlaufWeiter(), abgeben: () => { const E1 = UM.gibAb(K); K.nachricht = `Dienst abgegeben. Heute verdient: ${euro(E1.geld)}.`; neu(); } }); },
    fliege: losJob, neueAngebote: () => { if (KA.andereAngebote(K)) neu(); }, anmelden: id => { if (KA.anmelden(K, id)) klang.fanfare(false); neu(); }, lackiere: id => { if (KA.lackiere(K, id)) klang.fanfare(false); neu(); lackiereAlle(); }, baueAus: id => { if (KA.baueAus(K, id)) klang.fanfare(false); neu(); }, schule: () => zeigeSeite('schule'), frei: () => { E.karriereFrei = true; merke(); maleMenue(); },
    pruefung: L => L.pruefung.aufgabe ? los(herausforderungVon(L.pruefung.aufgabe)) : losJob({ ...L.pruefung, lizenz: L.id }) }, { rang: RAENGE[rangVon(D)], naechster: naechster(D) });
}
// Den nächsten Schritt beginnen: eine Lektion, ein Start im freien Flug, eine Herausforderung oder ein fertiger Ausflug
function schrittTun(N) {
  if (N.art === 'karriere') { menueSeite = 'karriere'; if (!imMenue) menue(); else zeigeSeite('karriere'); const L = document.getElementById('lizenz-' + N.id); if (L) L.scrollIntoView({ block: 'center' }); }
  else if (N.art === 'lektion') los(LEKTIONEN.find(l => l.id === N.id));
  else if (N.art === 'gefuehrt') los({ gefuehrt: FLUEGE[N.id] });
  else if (N.art === 'herausforderung') los(herausforderungVon(N.id));
  else if (N.art === 'frei') { E.start = N.id; merke(); los(null); }
  else losAusflug(AUSFLUEGE[N.id]);
}
// ---------------------------------------------------------------- Geführter Flug: Jule erklärt, hält an, spult zurück
function gefSchritt(sek, steuer) {
  gef.schritt(f, sek, steuer);
  for (const t of gef.sagen.splice(0)) { $('sLehrer').textContent = t; $('sLehrer').className = 'warn'; lehrerZeit = 7 + t.length * 0.05; }
  lehrerZeit -= sek; if (lehrerZeit <= 0) $('sLehrer').textContent = '';
}
let gefKarte = false;
function gefBild(sek) {
  if (gef.neuesGas !== null) { eingabe.e.gas = gef.neuesGas; gef.neuesGas = null; rest = 0; VOR.da = false; }      // Jule hat das Flugzeug hingestellt oder zurückgespult
  const s = gef.s, an = !gef.steht || gef.zustand === 'zaehlen';
  // Beim Flug nach Königsdorf: Karte aufklappen, solange Jule sie erklärt. Gefunkt werden darf schon, während das Spiel steht.
  const mitKarte = gef.zustand === 'halt' && !!s && !!s.karte && !ergebnisAuf; if (reise && mitKarte !== gefKarte) { gefKarte = mitKarte; document.body.classList.toggle('gef-karte', mitKarte); if (ansicht.kartenAuf !== mitKarte) ansicht.karteUm(); }
  document.body.classList.toggle('gef-halt', gef.steht && gef.zustand !== 'zaehlen'); if (reise && gef.steht) ansicht.malePlan(f, sek);
  if (reise && gef.zustand === 'halt' && s.funk) { reise.funk.wart = 0; reise.funk.schritt(f, reise.lage(f), 0); ansicht.maleFunk(sek); }
  $('schule').classList.toggle('an', an && !ergebnisAuf && !imMenue);
  $('sAufgabe').textContent = an && s ? `🎯 ${s.ziel}` : ''; $('sTipp').textContent = an && s && gef.art !== 'ohne' && !eingabe.handyAn ? s.tipp[touch ? 1 : 0] : '';
  $('sBalken').style.width = gef.anteil * 100 + '%'; $('sLeiste').style.visibility = gef.anteil > 0 ? 'visible' : 'hidden';
  // Zeigt Jule etwas zur Seite, dreht sich der Kopf mit – beim Weiterfliegen schaut man wieder geradeaus
  const schau = gef.zustand === 'halt' && s && s.schau || 0; if (schau) { blick.az = schau; blick.el = -0.12; } else if (gefAnsicht.schau) kam.mitte();
  gefAnsicht.schau = schau; gefAnsicht.kopf = blick.jetztAz;
  if (gef.zustand === 'ende') { if (!ergebnisAuf) zeigeGefuehrt(); return; }
  gefAnsicht.male(gef, f, sek, blick.d3, E.kamera === 'cockpit' && !blick.brettWeg && !blick.d3);
}
const gefWeiter = () => { if (gef && !imMenue && !ergebnisAuf) gef.weiter(f); }, gefNochmal = () => { if (gef && !imMenue && !ergebnisAuf) gef.nochmal(f); };
// Leertaste oder Enter = der große Knopf auf Jules Karte. Wer noch bremst (Leertaste gehalten), blättert nicht aus Versehen weiter.
window.addEventListener('keydown', ev => {
  if (!gefSteht() || gef.zustand === 'ende' || imMenue || ergebnisAuf || (ev.code !== 'Space' && ev.code !== 'Enter')) return;
  ev.preventDefault(); ev.stopImmediatePropagation(); if (ev.repeat || gefAnsicht.seit < 0.4) return;
  if (gef.zustand === 'rueck') gefNochmal(); else gefWeiter();
}, true);
// Am Ende: kein Notenblatt, sondern die Liste der Schritte. Jeder lässt sich einzeln üben.
function zeigeGefuehrt() {
  const G = gef, ganz = !G.nur && !G.ab; gefAnsicht.zu(); ansicht.zu(); rekEnde('geführt'); ergebnisAuf = true; pause = true; $('schule').classList.remove('an');
  const st = merkeGefuehrt(localStorage, G.F, G.noten, ganz)[G.F.id], gutGenug = geschafft(G.F, ganz ? G.noten : st.noten), L = G.liste().map(x => ({ ...x, note: st.noten[x.id] })), gut = L.filter(x => x.note === 'sitzt').length;
  $('eTitel').textContent = st.neu || (ganz && gutGenug) ? G.F.geschafft : ganz ? 'Einmal ganz herum! Jetzt üben wir noch ein bisschen.' : 'Geübt: ' + G.F.schritte[G.ab].ziel; $('eSterne').textContent = '';
  $('eText').textContent = (G.vonAllein ? 'Das ging von allein gut, weil das Flugzeug schon richtig eingestellt war. Flieg den Schritt noch einmal und steuere selbst. ' : '') + `${gut} von ${L.length} Schritten sitzen.`
    + (!st.ganz ? ` Geschafft ist der Flug, wenn die Landung und ${Math.ceil(L.length * GENUG)} Schritte sitzen.` : '') + (gut < L.length ? ' Tippe einen Schritt an, um ihn einzeln zu üben – du beginnst dann gleich an der richtigen Stelle.' : ' Jetzt kannst du es ohne Halt fliegen.');
  $('eLandung').textContent = ''; $('eBild').style.display = 'none'; $('eLeg').style.display = 'none'; $('eFehlerTitel').style.display = ''; $('eFehlerTitel').textContent = 'Deine Schritte'; $('eFehler').innerHTML = '';
  for (const x of L) { const li = document.createElement('li'), b = document.createElement('button'); b.className = 'klein gSchritt ' + (x.note || ''); b.textContent = `${x.note === 'sitzt' ? '✔ sitzt' : x.note ? '↺ nochmal üben' : '· noch offen'}: ${x.ziel}`; b.onclick = () => los({ gefuehrt: G.F, ab: x.nr, nur: true }); li.appendChild(b); $('eFehler').appendChild(li); }
  const art = G.nur ? 'voll' : G.art === 'voll' ? 'kurz' : 'ohne';
  $('eNochmal').style.display = ''; $('eNochmal').textContent = G.F.knoepfe[art]; $('eNochmal').onclick = () => los({ gefuehrt: G.F, art });
  $('eWeiter').style.display = 'none'; zeigeLohn(true); $('ergebnis').classList.add('an');
}
// ---------------------------------------------------------------- Freier Flug: Er endet, wenn man nach einer Landung steht (oder nach einem Bruch)
function freiSchritt(sek) {
  spurZeit -= sek;
  if (spurZeit <= 0) { spurZeit = 0.5; spur.push({ t: f.t, x: f.p[0], y: f.p[1], z: f.p[2], h: f.hoeheGrund, v: f.ias, boden: f.amBoden }); }
  const steht = f.bruch || (f.amBoden && flug.landungen > freiLand && Math.hypot(f.v[0], f.v[2]) < 0.5);
  endeZeit = steht ? endeZeit + sek : 0;
  if (endeZeit > 2.5) zeigeFrei();
}
function zeigeFrei() {
  buchen(); if (f.bruch) rekEnde('bruch');
  ergebnisAuf = true; pause = true; freiLand = flug.landungen; endeZeit = 0;
  const n = flug.note, nah = naechsterPlatz(f.p[0], f.p[2]), P = n && n.aufBahn ? platzVon(n.platz) : nah.weit < 8000 ? nah.platz : null;
  $('eTitel').textContent = f.bruch ? 'Freier Flug – das ging schief' : `Freier Flug – gelandet${P ? ' in ' + P.name : ''}`;
  $('eSterne').textContent = n ? sterne(n.sterne) : '';
  $('eText').textContent = `${minuten(flug.flugZeit)} Minuten in der Luft` + (f.bruch ? '. ' + (BRUCH_TEXT[f.bruch] || f.bruch + ' hat den Boden berührt.') : `, ${flug.landungen} ${flug.landungen === 1 ? 'Landung' : 'Landungen'}.`);
  $('eLandung').textContent = n ? n.text : ''; $('eFehler').innerHTML = ''; $('eFehlerTitel').style.display = 'none';
  // Die Zeichnung: so gedreht, dass die Bahn nach oben zeigt. In Lerchenfeld auf der 36 mit dem Soll-Weg der Platzrunde.
  const R = rahmen(P ? { platz: P.id, ende: n && n.aufBahn ? n.ende : 0 } : {}), daheim = P && !R.bahn;
  $('eBild').style.display = ''; $('eBild').style.height = ''; $('eLeg').style.display = ''; $('eLegRot').style.display = 'none';
  maleNachflug($('eBild'), spur.map(R.um), daheim ? platzrunde() : null, [], !!P && !!n, R.bahn);
  $('eWeiter').style.display = f.bruch ? 'none' : ''; $('eWeiter').textContent = 'Weiterfliegen';
  $('eWeiter').onclick = () => { $('ergebnis').classList.remove('an'); $('eLohn').innerHTML = ''; lohnOffen = { rang: null, abzeichen: [] }; ergebnisAuf = false; pause = false; };
  $('eNochmal').style.display = ''; $('eNochmal').textContent = 'Noch einmal'; $('eNochmal').onclick = () => los(null);
  zeigeLohn(false); $('ergebnis').classList.add('an');
}
function menue() {
  torZu(); einwinkZu();
  // Einen Job mitten in der Luft abbrechen: Der Sprit ist verflogen, und der Kunde ist enttäuscht. Am Boden vor dem Start kostet es nichts.
  { const job = reise && (reise.planAnfang || reise.plan).job; if (job && !ergebnisAuf && flug.flugZeit > 5) { const K = KA.lade(localStorage); KA.brichAb(K, job, reise.spritStart - f.sprit / LITER); KA.merke(localStorage, K); } }
  rekEnde('menü'); if (gebucht) { const n = pruefe(localStorage); lohnOffen = { rang: n.rang || lohnOffen.rang, abzeichen: [...lohnOffen.abzeichen, ...n.abzeichen] }; gebucht = null; }
  if (gefKam) { E.kamera = gefKam; gefKam = null; } gef = null; gefAnsicht.zu(); document.body.classList.remove('gefuehrt');
  ap.neu(); pause = true; imMenue = true; reise = null; unterwegs = null; sonderBild.neu(null); tagAuftrag = null; evZu(); pruefung = null; $('notfall').classList.remove('an'); verkehr = null; ansicht.neu(null, null); unterricht = null; ablauf = null; geher = null; brettAuf = false; ergebnisAuf = false;
  malePanels(); stimmeAus();
  $('ergebnis').classList.remove('an'); $('schule').classList.remove('an'); document.body.classList.remove('in-schule'); $('menue').classList.remove('zu');
  maleMenue();
}
const stimmeAus = () => klang.still();

// ---------------------------------------------------------------- Flugschule: was die Lehrerin sagt, die Aufgabe, das Ergebnis
function schuleSchritt(sek) {
  const u = unterricht;
  u.schritt(f, sek, flug);
  for (const s of u.sagen.splice(0)) {
    // Ein neuer Auftrag unterbricht, was sie gerade noch sagt – sonst hinkt die Stimme hinterher
    if (s.art !== 'warn') stimmeAus();
    klang.sprich(s.text, 'jule');
    $('sLehrer').textContent = s.text; $('sLehrer').className = s.art; lehrerZeit = 6 + s.text.length * 0.07;
    if (s.art === 'warn') marken.push({ x: f.p[0], z: f.p[2], text: s.text });
  }
  lehrerZeit -= sek; if (lehrerZeit <= 0) $('sLehrer').textContent = '';
  $('sAufgabe').textContent = u.l.allein && !u.fertig ? 'Alleinflug: eine Platzrunde fliegen und landen' : u.aufgabe ? `Aufgabe ${u.nr + 1} von ${u.l.schritte.length}: ${u.aufgabe}` : '';
  $('sTipp').textContent = u.tipp && !u.fertig && !u.l.allein && !eingabe.handyAn ? u.tipp[touch ? 1 : 0] : '';
  $('sBalken').style.width = (u.anteil * 100) + '%'; $('sLeiste').style.visibility = u.anteil > 0 ? 'visible' : 'hidden';
  // die Spur für die Nachbesprechung: zweimal pro Sekunde ein Punkt
  spurZeit -= sek;
  if (spurZeit <= 0 && !u.fertig) { spurZeit = 0.5; spur.push({ t: u.t, x: f.p[0], y: f.p[1], z: f.p[2], h: f.hoeheGrund, v: f.ias, boden: f.amBoden }); }
  // Nach dem Ende noch kurz zuschauen lassen, dann kommt die Nachbesprechung
  if (u.fertig && !ergebnisAuf) { endeZeit += sek; if (endeZeit > 3) zeigeErgebnis(); }
}
function zeigeErgebnis() {
  rekEnde('lektion', { sterne: unterricht.ergebnis ? unterricht.ergebnis.sterne : 0 });
  const u = unterricht, r = u.ergebnis, nr = LEKTIONEN.indexOf(u.l);
  ergebnisAuf = true; pause = true; $('schule').classList.remove('an'); $('eBild').style.height = ''; $('eLeg').style.display = '';
  if (r.geschafft) merkeStand(localStorage, u.l.id, r.sterne);
  $('eTitel').textContent = u.l.name + (r.geschafft ? ' – geschafft!' : ' – noch nicht geschafft');
  $('eSterne').textContent = r.geschafft ? '★'.repeat(r.sterne) + '☆'.repeat(3 - r.sterne) : '';
  $('eText').textContent = r.text;
  $('eLandung').textContent = r.note ? `Deine Landung: ${'★'.repeat(r.note.sterne)}${'☆'.repeat(5 - r.note.sterne)} ${r.note.text}` : '';
  $('eFehler').innerHTML = ''; marken.forEach((m, i) => { const li = document.createElement('li'); li.textContent = m.text; li.value = i + 1; $('eFehler').appendChild(li); });
  $('eFehlerTitel').style.display = marken.length ? '' : 'none';
  // Soll-Weg in der Zeichnung: auch beim Alleinflug, dort sieht man ihn erst hinterher
  const soll = u.l.weg === 'anflug' ? anflugweg() : u.l.weg === 'runde' || u.l.allein ? platzrunde() : null;
  maleNachflug($('eBild'), spur, u.l.id === 'start' ? soll.filter(p => p.s < 2600) : soll, marken, !!u.l.landung); $('eLegRot').style.display = ''; $('eLegRot').innerHTML = '<span class="rot">●</span> Anmerkung der Fluglehrerin';
  const weiter = r.geschafft && LEKTIONEN[nr + 1];
  $('eWeiter').style.display = weiter ? '' : 'none'; if (weiter) { $('eWeiter').textContent = 'Nächste Lektion: ' + weiter.name; $('eWeiter').onclick = () => los(weiter); }
  $('eFehlerTitel').textContent = 'Das hat die Fluglehrerin angemerkt'; $('eNochmal').textContent = 'Noch einmal'; $('eNochmal').onclick = () => los(u.l);
  zeigeLohn(r.geschafft);
  $('ergebnis').classList.add('an');
}

// ---------------------------------------------------------------- Herausforderungen (Stufe 6): Lage, Notfall-Kasten, Nachbesprechung
// Vor dem Flug: die Lage-Karte. Das Flugzeug steht schon in der Luft, die Zeit läuft erst mit „Los geht's“.
function zeigeLage(H) {
  ergebnisAuf = true; pause = true;
  const best = ladeBeste(localStorage), b = best[H.id] || 0, n = best[H.id + ':versuche'] || 0;
  $('eTitel').textContent = '🏅 ' + H.name; $('eSterne').textContent = b ? sterne(b, 3) : '';
  $('eText').textContent = H.lage;
  $('eLandung').textContent = '🎯 ' + H.ziel + (n ? ` (bisher ${n} ${n === 1 ? 'Versuch' : 'Versuche'})` : '');
  $('eBild').style.display = 'none'; $('eLeg').style.display = 'none';
  $('eFehlerTitel').style.display = ''; $('eFehlerTitel').textContent = 'Die drei Ziele – das erste musst du schaffen, jedes weitere gibt einen Stern';
  $('eFehler').innerHTML = ''; H.ziele.forEach((z, i) => { const li = document.createElement('li'); li.textContent = z.text + (i ? '' : ' (Pflicht)'); li.value = i + 1; $('eFehler').appendChild(li); });
  $('eWeiter').style.display = ''; $('eWeiter').textContent = "Los geht's"; $('eNochmal').style.display = 'none';
  $('eWeiter').onclick = () => { $('ergebnis').classList.remove('an'); ergebnisAuf = false; pause = false; kam.mitte(true); };
  $('ergebnis').classList.add('an');
}
// Jedes Bild: die Herausforderung schaut zu, Ausfälle laufen, Meldungen nach oben, die Spur für die Nachbesprechung
function pruefSchritt(sek, ilsErg) {
  const p = pruefung;
  if (!p.fertig) {
    p.schritt(f, sek, flug, { ilsErg, decke: deckeJetzt });
    for (const m of p.meldungen.splice(0)) {
      melde(m.text, m.art, m.art === 'info' || m.art === 'gut' ? 7 : 10); rek.ereignis(f, 'meldung', { text: m.text, was: m.art });
      if (m.art === 'warn' || m.art === 'schlimm') { marken.push({ x: f.p[0], z: f.p[2], text: m.text }); klang.piep(); }
    }
    spurZeit -= sek;
    if (spurZeit <= 0) { spurZeit = 0.5; spur.push({ t: p.m.t, x: f.p[0], y: f.p[1], z: f.p[2], h: f.hoeheGrund, v: f.ias, boden: f.amBoden }); }
    // Ziel oben im Kasten, bei Herausforderungen mit Zeitgrenze dazu die Zeit, die noch bleibt
    const rest = p.H.limit ? Math.max(0, p.H.limit - p.m.t) : null;
    $('sAufgabe').textContent = p.H.ziel + (rest !== null ? ` · noch ${zeitText(rest)}` : '');
  }
  maleNotfall();
  if (p.fertig && !ergebnisAuf) { endeZeit += sek; if (endeZeit > 3) zeigePruefung(); }
}
// Der Notfall-Kasten rechts: was kaputt ist (Anzeigen) und was man dagegen tun kann (Knöpfe, Tasten Umschalt + 1, 2, 3)
function maleNotfall() {
  const k = $('notfall'), p = pruefung, zeilen = p && !ergebnisAuf ? p.anzeige() : [], knoepfe = p && !ergebnisAuf ? p.knoepfe() : [];
  const stand = JSON.stringify([zeilen, knoepfe]);
  if (stand === notfallStand) return;
  notfallStand = stand; k.classList.toggle('an', zeilen.length + knoepfe.length > 0); k.innerHTML = '<b>Notfall</b>';
  for (const z of zeilen) { const d = document.createElement('div'); d.textContent = z; k.appendChild(d); }
  knoepfe.forEach((b, i) => {
    const t = document.createElement('button'); t.textContent = b.text + (touch ? '' : `  ⇧${i + 1}`); t.className = b.an ? 'an' : '';
    t.onclick = () => { t.blur(); notfallTaste(i + 1); }; k.appendChild(t);
  });
}
function notfallTaste(n) { const b = pruefung && !pause && pruefung.knoepfe()[n - 1]; if (b) pruefung.druecke(b.id, f); }
// Die Zeichnung in der Nachbesprechung: alles so gedreht, dass die Bahn der Herausforderung nach oben zeigt (Lerchenfeld 36 bleibt, wie sie ist)
function rahmen(H) {
  const P = H.platz ? platzVon(H.platz) : null, ende = H.ende || 0;
  if (P) {
    const um = q => { const a = bahnLage(P, ende, q.x, q.z); return { ...q, x: -a.quer, z: a.laengs }; };
    const bahn = P.id === 'lerchenfeld' && !ende ? null : { lang: P.lang, breit: P.breit, zielpunkt: P.zielpunkt, titel: `Dein Weg von oben (Bahn ${P.bahnen[ende]} in ${P.name} zeigt nach oben)` };
    return { um, bahn, P };
  }
  const x0 = spur.length ? spur[0].x : 0, z0 = spur.length ? spur[0].z : 0;
  return { um: q => ({ ...q, x: q.x - x0, z: q.z - z0 }), bahn: { lang: 0, breit: 0, zielpunkt: 0, titel: 'Dein Weg von oben (Norden ist oben)' }, P: null };
}
function zeigePruefung() {
  const p = pruefung, H = p.H, r = p.ergebnis;
  rekEnde('herausforderung', { sterne: r.sterne });
  const vorher = ladeBeste(localStorage)[H.id] || 0; merkeBeste(localStorage, H.id, r.sterne);
  // Ist das gerade die Prüfung für eine Lizenz der Karriere?
  const LZ = KA.LIZENZEN.find(L => L.pruefung.aufgabe === H.id), KP = KA.lade(localStorage), neueLizenz = LZ && r.sterne >= LZ.pruefung.sterne && KA.bestanden(KP, LZ.id); if (neueLizenz) KA.merke(localStorage, KP);
  ergebnisAuf = true; pause = true; $('schule').classList.remove('an'); maleNotfall();
  $('eTitel').textContent = H.name + (r.sterne ? ' – geschafft!' : ' – noch nicht geschafft');
  $('eSterne').textContent = sterne(r.sterne, 3);
  $('eText').textContent = r.text + (p.m.landung && r.sterne < 3 ? ' Landung: ' + p.m.landung.note.text : '') + (r.sterne > vorher && vorher ? ' Neuer Bestwert!' : '') + ` (Flugzeit ${zeitText(r.zeit)})`;
  $('eLandung').textContent = neueLizenz ? `🎉 Prüfung bestanden! Neue Lizenz: ${LZ.name}. Das bringt dir: ${LZ.bringt}.` : '💡 ' + H.tipp;
  $('eFehlerTitel').style.display = ''; $('eFehlerTitel').textContent = 'Deine Ziele';
  $('eFehler').innerHTML = '';
  r.ziele.forEach((z, i) => { const li = document.createElement('li'); li.textContent = `${z.ok ? '✅' : '❌'} ${z.text} – ${z.wert}`; li.value = i + 1; $('eFehler').appendChild(li); });
  // Zeichnung: von oben und (wenn gelandet) der Endanflug von der Seite, mit dem Soll-Weg der Herausforderung
  const R = rahmen(H), sp = spur.map(R.um), mk = marken.map(R.um);
  let soll = null;
  if (H.soll === 'final' && R.P) { const zMin = Math.min(...sp.map(q => q.z)) - 200; soll = []; for (let z = -4600; z <= R.P.zielpunkt; z += 25) if (z >= zMin) soll.push({ x: 0, z, y: (R.P.zielpunkt - z) * Math.tan(3 * GRAD) }); }
  if (H.soll === 'runde' && R.P) soll = platzrunde();
  $('eBild').style.display = ''; $('eBild').style.height = ''; $('eLeg').style.display = '';
  maleNachflug($('eBild'), sp, soll, mk, !!R.P && !!p.m.landung, R.bahn);
  $('eLegRot').style.display = mk.length ? '' : 'none'; $('eLegRot').innerHTML = '<span class="rot">●</span> Warnung oder Ausfall';
  // Weiter: die nächste Herausforderung derselben Gruppe (oder die erste der nächsten Gruppe)
  const nr = HERAUSFORDERUNGEN.indexOf(H), weiter = r.sterne && HERAUSFORDERUNGEN[nr + 1];
  $('eWeiter').style.display = weiter ? '' : 'none'; if (weiter) { $('eWeiter').textContent = 'Nächste: ' + weiter.name; $('eWeiter').onclick = () => los(weiter); }
  $('eNochmal').style.display = ''; $('eNochmal').textContent = '↻ Gleich nochmal'; $('eNochmal').onclick = () => los(H, true);
  zeigeLohn(r.sterne > 0);
  $('ergebnis').classList.add('an');
}
// Vogelschlag: ein Riss in der Frontscheibe (nur im Cockpit)
function maleRiss(g, W, H) {
  const cx = W * 0.63, cy = H * 0.24, r = Math.min(W, H) * 0.22;
  g.save(); g.strokeStyle = 'rgba(235,245,255,0.75)'; g.lineWidth = 1.4; g.beginPath();
  for (let i = 0; i < 9; i++) {
    let a = i * 0.7 + 0.3, x = cx, y = cy; g.moveTo(x, y);
    for (let k = 1; k <= 4; k++) { a += Math.sin(i * 3.1 + k * 1.7) * 0.35; const l = r * (0.18 + 0.09 * ((i * 7 + k * 3) % 4)) ; x += Math.cos(a) * l; y += Math.sin(a) * l * 0.8; g.lineTo(x, y); }
  }
  g.stroke(); g.fillStyle = 'rgba(235,245,255,0.25)'; g.beginPath(); g.arc(cx, cy, r * 0.06, 0, 7); g.fill(); g.restore();
}

const klemmt = () => { if (!pruefung || !pruefung.klappenFest || pause) return false; melde('Die Klappen klemmen – sie bewegen sich nicht.', 'warn', 3); return true; };
eingabe.wenn = {
  // Marke im Flugrekorder: „Hier war es komisch“. Später sieht man in der Aufzeichnung genau diese Stelle an.
  marke() { if (rek.an && !pause) { const n = rek.marke(f); melde(`❗ Marke ${n} gesetzt – diese Stelle wird in der Aufzeichnung angesehen.`, 'gut', 3); } },
  klappenAus() { if (klemmt()) return; if (f.klappenStufe < 3) { f.klappenStufe++; melde(`Klappen ${f.T.klappen[f.klappenStufe]}°`, 'info', 2); } },
  klappenEin() { if (klemmt()) return; if (f.klappenStufe > 0) { f.klappenStufe--; melde(`Klappen ${f.T.klappen[f.klappenStufe]}°`, 'info', 2); } },
  kamera() {
    // Zu Fuß: zwischen „hinter der Figur“ und „mit ihren Augen“ wechseln
    if (geher) { E.fuss = E.fuss === 'augen' ? 'figur' : 'augen'; merke(); melde(E.fuss === 'augen' ? 'Blick: mit den Augen des Piloten' : 'Blick: hinter dem Piloten', 'info', 2); return; }
    E.kamera = KAMERAS[(KAMERAS.indexOf(E.kamera) + 1) % KAMERAS.length]; kam.alt = null; kam.mitte(); merke(); },
  blickMitte() { kam.mitte(); },
  weg() { E.weg = !E.weg; merke(); melde(E.weg ? 'Flugweg in der Luft: an' : 'Flugweg in der Luft: aus', 'info', 3); },
  brett() { if (ablauf && !geher && !ergebnisAuf) { brettAuf = !brettAuf; malePanels(); } },
  liste() { if (ablauf) { listeAuf = !listeAuf; malePanels(); } },
  // Enter: zu Fuß das Nächste an dieser Stelle tun; im Cockpit („Geführt“) den nächsten Schalter der Checkliste stellen
  tun() {
    if (!ablauf || pause) return;
    if (geher) { const st = geher.nah(f), a = st && st.tun(f, f.sys).find(x => !x.fertig); if (a) stelleTun(a); }
    else { const p = ablauf.liste(f).find(x => !x.ok); if (p && p.tipp) ablauf.tippe(f, p.id, eingabe.e); }
  },
  // Fahrwerk ein- oder ausfahren (Umschalt + F): nur bei Flugzeugen mit Einziehfahrwerk
  fahrwerk() {
    if (pause || imMenue || ergebnisAuf || f.bruch) return;
    if (!f.T.fahrwerkEin) { melde('Die Räder der Lerche sind fest. Ein Einziehfahrwerk haben Bussard und Habicht.', 'info', 4); return; }
    if (f.amBoden) { melde('Am Boden ist der Fahrwerk-Hebel gesperrt.', 'warn', 4); return; }
    f.fahrwerkRaus = !f.fahrwerkRaus; klang.surr(1 / f.T.fahrwerkTempo);
    melde(f.fahrwerkRaus ? 'Räder fahren aus … Warte auf drei grüne Lampen.' : 'Räder fahren ein.', 'info', 4);
  },
  // Unterlagen: Flugplan und Flugplatzkarten. Im Flug hält das Spiel so lange an, bis man sie wieder zumacht.
  unterlagen() {
    if (unterlagen.an) { unterlagen.zu(); return; }
    if (imMenue || ergebnisAuf || geher || gef) return;
    ulPause = !pause; pause = true;
    unterlagen.auf(reise ? { plan: reise.plan, minute: reise.flugZeit / 60, f } : { tab: naechsterPlatz(f.p[0], f.p[2]).id, f });
  },
  pause() { if (gefSteht() || evPause) return; if (unterlagen.an) { unterlagen.zu(); return; } if (ansicht.sprungAn) { ansicht.sprungZu(); return; } if (imMenue || ergebnisAuf) return; pause = !pause; $('pause').classList.toggle('an', pause); },
  neu() { menue(); },
  karte() { ansicht.karteUm(); },
  // F3: der kleine Flugplan im Überlandflug ein und aus (gemerkt für den nächsten Flug)
  daten() { if (imMenue) return; E.daten = E.daten === false; merke(); melde(E.daten ? 'Daten-Tabelle eingeblendet (Tab = wieder weg).' : 'Daten-Tabelle ausgeblendet.', 'info', 2); },
  plankurz() { if (!reise || ergebnisAuf) return; E.plankurz = !E.plankurz; merke(); ansicht.planUm(E.plankurz); melde(E.plankurz ? 'Flugplan eingeblendet (F3 = wieder weg).' : 'Flugplan ausgeblendet.', 'info', 2); },
  // Springen im Flug: 9 = nächste Stelle des Plans, 8 = Stelle davor, 0 = Liste aller Stellen (das Spiel hält so lange an)
  sprungVor() { sprungSchritt(1); }, sprungZurueck() { sprungSchritt(-1); },
  sprungListe() {
    if (ansicht.sprungAn) { ansicht.sprungZu(); return; }
    const nein = sprungNein(); if (nein !== null) { if (nein) melde(nein, 'warn', 6); return; }
    spPause = !pause; pause = true; ansicht.sprungAuf(f, !!f.sys);
  },
  // Zeitraffer: Taste O schaltet ihn mit dem zuletzt gewählten Tempo an und aus, der Knopf klappt das Menü auf
  raffer() { const R = rafferer(); zrWaehle(R && R.raffer ? 1 : zrMal); },
  zrKasten() { zrAuf = !zrAuf; if (zrAuf && touch) apAuf = false; },
  // Autopilot: ein Teil an oder aus, Ziel verstellen (für den Teil, den man zuletzt angefasst hat), alles aus
  apHoehe() { apSchalte('hoehe'); }, apKurs() { apSchalte('kurs'); }, apTempo() { apSchalte('tempo'); },
  apMinus() { apStelle(ap.gewaehlt, -1); }, apPlus() { apStelle(ap.gewaehlt, 1); },
  apKasten() { apAuf = !apAuf; if (apAuf && touch) zrAuf = false; },
  apAnflug() { apSchalte('anflug'); },
  // F4: ILS einstellen (das nächste, nochmal = das übernächste, am Ende aus). F5: Wetteransage am nächsten Platz.
  ils() { if (imMenue || ergebnisAuf || geher || (pruefung && pruefung.ohneStrom)) return; ils.naechste(f.p); },
  wetter() { if (imMenue || ergebnisAuf) return; melde(ansageFuer(naechsterPlatz(f.p[0], f.p[2]).platz), 'info', 14); },
  apAus() { if (ap.aktiv) ap.alleAus('Autopilot aus: Du fliegst wieder selbst.', 'info'); },
  hilfe() { E.hilfe = STUFEN[(STUFEN.indexOf(E.hilfe) + 1) % STUFEN.length]; merke(); melde(STUFEN_TEXT[E.hilfe], 'info', 4); }
};
empfang.wennDaten = m => eingabe.vomHandy(m);
empfang.wennZustand = z => {
  if (z === 'verbunden') {
    melde((empfang.nahVerbunden ? empfang.geraet : 'Handy') + ' als Steuerknüppel verbunden', 'gut', 4);
    // „Echt“ heißt: Seitenruder selbst, bei jeder Kurve. Am Handy geht das nur mit dem Daumen-Schieber – einfacher fliegt es sich mit „Mittel“.
    if (E.hilfe === 'echt') melde('Hilfen stehen auf „Echt“: Nur die Füße gehen in der Kurve von allein mit. Propeller, Trimmung und Seitenwind sind deine Sache. Leichter fliegt es sich mit „Mittel“ – Taste H oder im Menü.', 'info', 10);
  }
  else {
    // Ist der Steuerknüppel mitten im Flug weg (Funkloch, iPhone gesperrt), hält das Spiel an – sonst fliegt die Lerche führerlos weiter.
    const flog = eingabe.handyAn && !pause && !imMenue && !ergebnisAuf;
    eingabe.handyAn = false; eingabe.handy = null; eingabe.funk.n = -1; eingabe.funk.zeit = 0; eingabe.funk.runde = 0;
    if (flog) { eingabe.druecke('pause'); melde('Der Steuerknüppel ist getrennt. Pause – weiter mit einem Tipp auf den Bildschirm oder P.', 'warn', 8); }
  }
  maleMenue();
};

// ---------------------------------------------------------------- Autopilot: der Kasten am linken Rand (Maus und Finger), Tasten F6 bis F10
// In der Flugschule bleibt er aus: Dort soll man es selbst lernen. Zu Fuß und im Menü gibt es ihn nicht.
const apGeht = () => !imMenue && !geher && !ergebnisAuf && !pause;
function apSchalte(was) {
  if (!apGeht()) return;
  if (unterricht || gef) { melde('In der Flugschule fliegst du selbst – der Autopilot bleibt aus.', 'info', 4); return; }
  apPlan(); ap.schalte(was, f); apAuf = true;
}
// Der Flugcomputer im Jet bekommt immer den Plan, der gerade gilt (nach einer Umleitung ist es ein neuer)
function apPlan() { const F = reise && f.T.computer ? ansicht.F : null; if (ap.plan === F) return; ap.plan = F; if (ap.an.route) { if (F) ap.ladePlan(f); else ap.alleAus('Flugcomputer aus: Der Flugplan ist weg.'); } }
function apStelle(was, r) { if (!apGeht() || unterricht || gef) return; ap.stelle(was, r, f); apAuf = true; }
{
  // Der Kasten wird einmal gebaut: je Teil ein großer Knopf (an / aus, mit dem Ziel) und − und ＋. Wer − oder ＋ hält, zählt schnell weiter.
  const zeilen = $('apZeilen');
  for (const k of TEILE) {
    const z = document.createElement('div'), b = document.createElement('button'), m = document.createElement('button'), p = document.createElement('button');
    z.className = 'apZeile'; b.id = 'ap_' + k; b.className = 'apTeil'; m.className = p.className = 'apPm'; m.textContent = '−'; p.textContent = '＋'; m.id = 'apM_' + k; p.id = 'apP_' + k;
    b.onclick = () => { b.blur(); apSchalte(k); };
    for (const [knopf, r] of [[m, -1], [p, 1]]) {
      let lauf = null, warte = null;
      const stopp = () => { clearTimeout(warte); clearInterval(lauf); warte = lauf = null; };
      knopf.addEventListener('pointerdown', ev => { ev.preventDefault(); stopp(); apStelle(k, r); warte = setTimeout(() => { lauf = setInterval(() => apStelle(k, r), 60); }, 400); });
      for (const was of ['pointerup', 'pointercancel', 'pointerleave']) knopf.addEventListener(was, stopp);
    }
    if (k === 'anflug' || k === 'route') m.style.visibility = p.style.visibility = 'hidden';      // beim Anflug gibt es kein Ziel zu verstellen: Das sagt das ILS
    z.append(b, m, p); zeilen.appendChild(z);
  }
  // darunter: ILS einstellen (wie F4), damit es auch mit dem Finger geht
  const zi = document.createElement('div'), bi = document.createElement('button'); zi.className = 'apZeile'; bi.id = 'apIls'; bi.className = 'apTeil'; bi.style.width = '100%';
  bi.onclick = () => { bi.blur(); eingabe.druecke('ils'); apAuf = true; }; zi.appendChild(bi); zeilen.appendChild(zi);
  $('apKopf').onclick = () => { $('apKopf').blur(); eingabe.druecke('apKasten'); };
  $('apAus').onclick = () => eingabe.druecke('apAus');
}
function maleAp() {
  const zeigen = !imMenue && !geher && !ergebnisAuf && !unterricht && !gef, s = ap.stand(f, reise);
  const stand = JSON.stringify([zeigen, apAuf, s, ap.gewaehlt, ils.I && ils.I.id, !!ils.I]);
  if (stand === apStand) return; apStand = stand;
  $('ap_route').parentNode.style.display = s.some(x => x.id === 'route') ? '' : 'none';
  $('ap').classList.toggle('an', zeigen); $('ap').classList.toggle('auf', apAuf); $('ap').classList.toggle('aktiv', ap.aktiv);
  $('apKopf').textContent = (apAuf ? '▾ ' : '▸ ') + 'Autopilot' + (touch && apAuf ? '  ✕' : '') + (ap.aktiv && !apAuf ? ': ' + s.filter(x => x.an).map(x => x.name + ' ' + x.text).join(' · ') : '');
  for (const x of s) { const b = $('ap_' + x.id); b.textContent = `${x.name} ${x.an ? x.text : 'aus'}`; b.classList.toggle('an', x.an); b.parentNode.classList.toggle('wahl', ap.gewaehlt === x.id); }
  $('apAus').style.display = ap.aktiv ? '' : 'none';
  $('apIls').textContent = ils.I ? `ILS: ${ils.I.name} (tippen = nächstes)` : 'ILS einstellen (F4)';
  document.body.classList.toggle('mit-ils', zeigen && !!ils.I);
}

// ---------------------------------------------------------------- Zeitraffer-Menü: sitzt unter dem Autopiloten, mit Finger-Steuerung geht es in der Mitte auf
// mal = 1 (normale Zeit), 2, 4 oder 8
function zrWaehle(mal) {
  const R = rafferer(); if (!R || !apGeht() || (reise && reise.fertig)) return;
  if (mal > 1) { zrMal = mal; if (R.rafferAn(f, mal) && touch) zrAuf = false; }      // mit Fingern geht das Menü gleich zu, damit die Sicht frei ist
  else R.rafferAus('Zeitraffer aus.');
}
for (const mal of [1, ...RAFFER_STUFEN]) { const b = document.createElement('button'); b.textContent = mal > 1 ? '×' + mal : 'normal'; b.dataset.mal = mal; b.onclick = () => { b.blur(); zrWaehle(mal); }; $('zrStufen').appendChild(b); }
$('zrKopf').onclick = () => { $('zrKopf').blur(); eingabe.druecke('zrKasten'); };
$('zrVor').onclick = () => { $('zrVor').blur(); eingabe.druecke('sprungVor'); };
$('zrListe').onclick = () => { $('zrListe').blur(); zrAuf = false; eingabe.druecke('sprungListe'); };
function maleZr() {
  const R = rafferer(), zeigen = !!R && !imMenue && !geher && !ergebnisAuf, an = zeigen && R.raffer, nein = zeigen && zrAuf && !an ? R.rafferNein(f) : null;
  const text = !zeigen ? '' : an ? `Hält Kurs ${grad3(R.soll.kurs)}° und ${Math.round((R.soll.y + (f.nn || 0)) / FT / 10) * 10} ft. Knüppel bewegen = aus.` : nein || 'Das Flugzeug hält so lange Kurs und Höhe.';
  const stand = JSON.stringify([zeigen, zrAuf, an && R.rafferMal, text, !!reise]); if (stand === zrStand) return; zrStand = stand;
  const k = $('zr'); k.classList.toggle('an', zeigen); k.classList.toggle('auf', zrAuf); k.classList.toggle('aktiv', !!an);
  $('zrKopf').textContent = (zrAuf ? '▾ ' : '▸ ') + 'Zeitraffer' + (an ? ' ×' + R.rafferMal : '') + (touch && zrAuf ? '  ✕' : '');
  for (const b of $('zrStufen').children) { b.classList.toggle('an', +b.dataset.mal === (an ? R.rafferMal : 1)); b.disabled = !!nein && +b.dataset.mal > 1; }
  $('zrText').textContent = text; $('zrSprung').style.display = reise ? '' : 'none';
}

// ---------------------------------------------------------------- Der ganze Flug: Checkliste am Rand, Schalterbrett, Rundgang, Flugbuch
function ganzSchritt(sek) {
  const s = f.sys;
  ablauf.schritt(f, sek, flug, eingabe.e);
  for (const m of s.meldungen.splice(0)) melde(m.text, m.art, m.art === 'gut' ? 4 : 9);
  for (const m of ablauf.meldungen.splice(0)) melde(m.text, m.art, m.art === 'gut' ? 7 : 6);
  // eingestiegen: ab jetzt sitzt man im Cockpit
  if (geher && s.drin) { geher = null; kam.mitte(true); melde('Du sitzt im Cockpit. Schalterbrett: Taste X oder Knopf „Schalter“.' + (reise ? ' Karte: Taste M.' : ''), 'info', 8); }
  if (f.bruch && !reise && !ergebnisAuf) { endeZeit += sek; if (endeZeit > 4) { schreibeFlugbuch(); return; } }      // nach einem Bruch kommt das Flugbuch von allein
  spurZeit -= sek;
  if (spurZeit <= 0 && !geher && !ablauf.fertig) { spurZeit = 0.5; spur.push({ t: ablauf.t, x: f.p[0], y: f.p[1], z: f.p[2], h: f.hoeheGrund, v: f.ias, boden: f.amBoden }); }
  malePanels();
}
// An einer Stelle des Rundgangs etwas tun
function stelleTun(a) { const text = a.tu(); if (text) melde(text, 'info', 8); malePanels(); }
// Checkliste, Schalterbrett und Rundgang-Kasten neu malen – aber nur, wenn sich etwas geändert hat
function malePanels() {
  const an = !!ablauf && !imMenue && !ergebnisAuf;
  document.body.classList.toggle('mit-liste', an);
  $('liste').classList.toggle('an', an); $('brett').classList.toggle('an', an && brettAuf && !geher); $('stelle').classList.toggle('an', an && !!geher);
  if (!an) { panelStand = ''; return; }
  const s = f.sys, punkte = ablauf.liste(f), st = geher ? geher.nah(f) : null, tun = st ? st.tun(f, s) : [], kannEnden = ablauf.kannEnden(f);
  const stand = JSON.stringify([ablauf.nr, punkte.map(p => p.ok), listeAuf, brettAuf, SCHALTER.map(x => s[x.id]), f.motorAn, st && st.id, tun.map(a => a.text + a.fertig), kannEnden, s.anlassZeit > 0, liter(f)]);
  if (stand === panelStand) return; panelStand = stand;
  // die Checkliste
  const offen = punkte.filter(p => !p.ok).length;
  $('lKopf').textContent = `${listeAuf ? '▾' : '▸'} ${ablauf.phase.name}${offen ? ` (${offen} offen)` : ' ✔'}`;
  $('lWo').textContent = listeAuf ? ablauf.phase.wo : ''; $('lPunkte').innerHTML = '';
  if (listeAuf) for (const p of punkte) {
    const d = document.createElement('div'); d.className = 'punkt' + (p.ok ? ' ok' : '') + (p.tipp && ablauf.modus === 'gefuehrt' && !p.ok && !geher ? ' tipp' : ''); d.textContent = (p.ok ? '☑ ' : '☐ ') + p.text; d.title = p.grund;
    d.onclick = () => { if (geher) return; ablauf.tippe(f, p.id, eingabe.e); if (!p.ok) melde(p.grund, 'info', 6); malePanels(); };
    $('lPunkte').appendChild(d);
  }
  $('lBuch').style.display = kannEnden ? '' : 'none';
  { const fehlt = ablauf.phase.id === 'abstellen' ? punkte.filter(p => !p.ok).length : 0; $('lBuch').textContent = f.bruch || !fehlt ? 'Flugbuch schreiben' : `Flugbuch schreiben (noch ${fehlt} offen)`; $('lBuch').classList.toggle('blass', !f.bruch && fehlt > 0); }
  // das Schalterbrett
  if (brettAuf && !geher) {
    const b = $('bSchalter'); b.innerHTML = '';
    const knopf = (name, wert, an, tu) => { const k = document.createElement('button'); k.className = 'schalter' + (an ? ' an' : ''); k.innerHTML = '<b></b><span></span>';
      k.querySelector('b').textContent = name; k.querySelector('span').textContent = wert; k.onclick = () => { tu(); k.blur(); malePanels(); }; b.appendChild(k); };
    for (const x of SCHALTER) knopf(x.name, s[x.id] ? x.an : x.aus, s[x.id], () => { const nein = schalte(f, x.id); if (nein) melde(nein, 'warn', 5); });
    knopf('Anlasser', s.anlassZeit > 0 ? 'dreht …' : f.motorAn ? 'Motor läuft' : 'drücken', f.motorAn, () => { const nein = anlassen(f); if (nein) melde(nein, 'warn', 6); });
    $('bTank').textContent = `Tank: ${liter(f)} Liter · Batterie: ${Math.round(s.batterie * 100)} %`;
  }
  // der Kasten beim Rundgang
  if (geher) {
    $('stName').textContent = st ? st.name : 'Außencheck'; $('stTun').innerHTML = '';
    $('stText').textContent = st ? '' : 'Geh zu den gelben Kreisen am Flugzeug (Pfeiltasten oder Knüppel, ziehen = umschauen). Zum Schluss an der Tür einsteigen.';
    for (const a of tun) { const k = document.createElement('button'); k.textContent = (a.fertig ? '✔ ' : '') + a.text; k.disabled = !!a.fertig; k.onclick = () => { k.blur(); stelleTun(a); }; $('stTun').appendChild(k); }
  }
}
$('lKopf').onclick = () => eingabe.druecke('liste');
$('bZu').onclick = () => eingabe.druecke('brett');
$('lBuch').onclick = () => schreibeFlugbuch();
const sterne = (n, von = 5) => '★'.repeat(n) + '☆'.repeat(von - n);
// Eine Zeile im Flugbuch. Überlandflüge haben eine Strecke; ganze Überlandflüge (b.ganz) haben Sterne für die Reise und für die Regeln.
const buchZeile = b => [
  new Date(b.datum).toLocaleDateString('de-DE'), b.art || null, b.strecke ? `${b.strecke} (${b.nm} NM)` : null, `${minuten(b.dauer)} min (in der Luft ${minuten(b.flugZeit)})`,
  `Landung ${b.landung ? sterne(b.landung) : '–'}`, b.strecke ? `Überlandflug ${sterne(b.ueberland ?? b.regeln)}` : null, !b.art && (!b.strecke || b.ganz) ? `Regeln ${sterne(b.regeln)}` : null,
  b.bruch ? 'Bruch' : null, b.vergessen.length ? 'vergessen: ' + b.vergessen.map(v => v.text).join(', ') : null
].filter(Boolean).join('  ·  ');
// Flug beenden: Eintrag ins Flugbuch und die Nachbesprechung zeigen
function schreibeFlugbuch() {
  if (!ablauf || !ablauf.kannEnden(f)) return;
  if (reise) { zeigeReise(); return; }                    // ganzer Überlandflug: Die Auswertung der Reise zeigt auch die Checklisten
  const b = ablauf.ende(f, flug); schreibeBuch(localStorage, b, f); buchen({ sauber: !b.bruch && b.regeln === 5 }); rekEnde('flugbuch');
  ergebnisAuf = true; pause = true; malePanels(); $('eBild').style.height = ''; $('eLeg').style.display = '';
  $('eTitel').textContent = b.bruch ? 'Flugbuch – das ging schief' : 'Flugbuch – Flug eingetragen';
  $('eSterne').textContent = '';
  $('eText').textContent = `Dauer ${minuten(b.dauer)} Minuten, davon ${minuten(b.flugZeit)} in der Luft. ${b.landungen} ${b.landungen === 1 ? 'Landung' : 'Landungen'}. Im Tank bleiben ${b.sprit} Liter.  Regeln: ${sterne(b.regeln)}`
    + (b.bruch ? '  Das Flugzeug muss in die Werkstatt.' : b.amPlatz ? '' : '  Das Flugzeug steht nicht auf dem Vorfeld (ein Stern Abzug).') + (b.batterieAn ? '  Der Hauptschalter ist noch an: Beim nächsten Flug ist die Batterie leer!' : '');
  $('eLandung').textContent = b.landung ? `Deine Landung: ${sterne(b.landung)} ${b.landeText}` : '';
  $('eFehler').innerHTML = ''; for (const v of b.vergessen) { const li = document.createElement('li'); li.textContent = `${v.phase}: ${v.text}. ${v.grund}`; $('eFehler').appendChild(li); }
  $('eFehlerTitel').textContent = 'Das hast du vergessen'; $('eFehlerTitel').style.display = b.vergessen.length ? '' : 'none';
  maleNachflug($('eBild'), spur, platzrunde(), [], b.landungen > 0); $('eLegRot').style.display = 'none';
  $('eWeiter').style.display = 'none'; $('eNochmal').textContent = 'Neuer Flug'; $('eNochmal').onclick = () => los('ganz');
  zeigeLohn(true);
  $('ergebnis').classList.add('an');
}
// Die gelben Kreise am Boden, an denen es beim Rundgang etwas zu tun gibt (grün = erledigt)
const marken3d = new THREE.Group(); marken3d.visible = false; welt.szene.add(marken3d);
const markenTeile = STELLEN.map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.62, 24), new THREE.MeshBasicMaterial({ color: 0xffd23c, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; marken3d.add(m); return m; });
function stelleMarken() {
  STELLEN.forEach((st, i) => { const [x, z] = weltOrt(f, st.ort); markenTeile[i].position.set(x, bodenHoehe(x, z) + 0.04, z); markenTeile[i].material.color.set(st.erledigt(f, f.sys) ? 0x5fd07a : st.id === 'tuer' ? 0x46dcff : 0xffd23c); });
}
// Namen der Stellen ins Bild schreiben (über dem Kreis)
function maleSchilder(W, H) {
  hg.font = '600 14px sans-serif'; hg.textAlign = 'center'; hg.textBaseline = 'middle';
  // Die nächste Stelle zuerst: Ein Schild, das ein näheres verdecken würde, bleibt weg (der gelbe Ring am Boden bleibt)
  const weit = st => { const [x, z] = weltOrt(f, st.ort); return Math.hypot(x - geher.x, z - geher.z); }, gemalt = [];
  for (const st of [...STELLEN].sort((a, b) => weit(a) - weit(b))) {
    const [x, z] = weltOrt(f, st.ort); V.set(x, bodenHoehe(x, z) + 1.25, z);
    if (V.clone().sub(welt.kamera.position).dot(welt.kamera.getWorldDirection(new THREE.Vector3())) < 0.3) continue;      // hinter mir
    V.project(welt.kamera); const sx = (V.x + 1) / 2 * W, sy = (1 - V.y) / 2 * H, text = (st.erledigt(f, f.sys) ? '✔ ' : '') + st.name, b = hg.measureText(text).width + 16;
    if (gemalt.some(g => Math.abs(g.x - sx) < (g.b + b) / 2 + 4 && Math.abs(g.y - sy) < 28)) continue;
    gemalt.push({ x: sx, y: sy, b });
    hg.fillStyle = 'rgba(14,19,24,0.75)'; hg.fillRect(sx - b / 2, sy - 12, b, 24); hg.fillStyle = st.erledigt(f, f.sys) ? '#8fe6a3' : '#ffe08a'; hg.fillText(text, sx, sy);
  }
}

// ---------------------------------------------------------------- Überlandflug: Navi, Funk, Karte im Flug (js/reiseansicht.js), Auswertung
const ansicht = new ReiseAnsicht({ melde, sprich: (t, wer, ersatz) => klang.sprich(t, wer, ersatz), stimmeAus, druecke: k => eingabe.druecke(k), pause: () => pause, offen: () => ergebnisAuf, ende: () => zeigeReise(),
  springe: Z => springe(Z), sprungZu: () => { if (spPause) { spPause = false; pause = false; } } });
eingabe.ziffer = (n, umschalt) => evPause ? (evWaehle(n - 1), true) : umschalt && n === 1 && (kollege || unterwegs && unterwegs.sonder) ? (sonderTaste(), true) : pruefung && umschalt ? (notfallTaste(n), true) : !!reise && ansicht.ziffer(n);      // Herausforderung: Umschalt + Ziffer = Knopf im Notfall-Kasten       // im Überlandflug gehören die Ziffern dem Funk und dem Funkfeuer, nicht dem Gas
// Auswertung: Eintrag ins Flugbuch, dann fünf Sterne und die Karte. Beim ganzen Überlandflug zählen auch die Checklisten,
// und das Flugzeug merkt sich, was im Tank bleibt.
function zeigeReise() {
  if (!reise || ergebnisAuf) return;
  const R = reise, r = R.ergebnis(f), b = ablauf ? ablauf.ende(f, flug) : null;
  const eintrag = { datum: r.datum, dauer: b ? b.dauer : r.dauer, flugZeit: r.flugZeit, landung: r.landung, regeln: b ? b.regeln : r.sterne, ueberland: r.sterne, ganz: !!b, bruch: !!r.bruch, vergessen: b ? b.vergessen : [], strecke: `${r.von} → ${r.nach}`, nm: Math.round(r.strecke) };
  if (b) schreibeBuch(localStorage, eintrag, f); else schreibeEintrag(localStorage, eintrag);
  const job = (R.planAnfang || R.plan).job;
  // Auftrag des Tages und Aufgabe unterwegs: stehen mit in der Auswertung und zählen für die Pilotenakte
  const A = tagAuftrag && tagAuftrag.ergebnis(r), U = unterwegs && unterwegs.ergebnis; r.mehr = [];
  const urteil = unterwegs instanceof Kommandant ? unterwegs.urteil : undefined; if (urteil !== undefined) { r.kommando = urteil; for (const x of unterwegs.logbuch) r.mehr.push({ ok: x.p === 2, text: `${x.name}: ${x.text}` }); if (urteil) r.mehr.push({ ok: urteil.ok, text: `Deine Entscheidungen: ${urteil.p} von ${urteil.voll} Punkten` + (unterwegs.pruefung && !urteil.alle ? '. Nicht alles ist passiert, was zur Prüfung gehört.' : '') }); }
  const ZG = kollege && !kollege.krank && !r.bruch && r.amZiel ? kollege.zeugnis(r.landung) : null; if (ZG) r.mehr.push({ ok: ZG.sterne > 1, text: ZG.text });
  if (A) r.mehr.push({ ok: A.ok, text: `${job ? 'Bitte bei' : 'Auftrag'} „${tagAuftrag.A.name}“: ${A.text}` }); if (U) r.mehr.push({ ok: U.gut, text: `${U.name}: ${U.text}` });
  buchen({ auftrag: A && A.ok && !job ? tagAuftrag.tag : 0, ueberraschung: !!U && U.gut && !unterwegs.sonder && !r.bruch, sauber: !!b && !b.bruch && b.regeln === 5, geplant: r.sterne >= 3, nm: r.amZiel && !R.gesprungen ? r.strecke : 0 }); rekEnde('überland', { sterne: r.sterne });
  ergebnisAuf = true; pause = true; malePanels();
  ansicht.auswertung(f, r, b, () => los(R.planAnfang || R.plan), () => { menue(); planer.auf(); });
  // Karriere: Lohn, Kosten, Ruf. Für den Auftrag des Tages gibt es ein kleines Trinkgeld aufs Konto (einmal am Tag)
  const K = KA.lade(localStorage); if (job && job.typ === 'umlauf' && K.umlauf) { zeigeUmlauf(K, { ...r, zeugnis: ZG }, !!A && A.ok); return; }
  const n = flug.note, steht = r.bruch ? null : r.amZiel ? R.ziel.id : n && n.aufBahn ? n.platz : null;
  if (job) {
    r.motive = job.sonder ? !!U && U.gut : R.navi.punkte.slice(1, -1).every(p => p.getroffen); const AB = KA.rechneAb(K, job, r, !!A && A.ok, steht); KA.merke(localStorage, K);
    zeigeLohn(false); maleAbrechnung($('eLohn'), AB, K); if (AB.lizenz) klang.fanfare(true);
    $('eTitel').textContent = `${job.name} – ${AB.geschafft ? 'erledigt' : 'nicht geschafft'}`; $('eWeiter').textContent = 'Zum Schwarzen Brett'; $('eWeiter').onclick = () => { menueSeite = 'karriere'; menue(); };
    // Einen Job kann man nur einmal abrechnen, eine Prüfung darf man wiederholen
    if (job.typ !== 'pruefung' || AB.lizenz) $('eNochmal').style.display = 'none';
  } else if (A && A.ok && K.trinkgeld !== tagAuftrag.tag) { K.trinkgeld = tagAuftrag.tag; K.geld += KA.PREIS.tagesAuftrag; K.buch.unshift({ text: 'Auftrag des Tages: ' + tagAuftrag.A.name, betrag: KA.PREIS.tagesAuftrag }); KA.merke(localStorage, K); }
  if (!job) zeigeLohn(false);
}

function zeigeUmlauf(K, r, bitteOk) {
  const name = UM.flugJetzt(K.umlauf).nummer, E1 = UM.gelandet(K, r, bitteOk); KA.merke(localStorage, K);
  zeigeLohn(false); maleUmlauf($('eLohn'), E1, K.umlauf); if (E1.ende && E1.sterne === 3) klang.fanfare(true);
  $('eTitel').textContent = E1.ende ? E1.abbruch ? `${name} – Dienst beendet` : 'Dienstschluss' : `${name} – gelandet`; $('eNochmal').style.display = 'none';
  $('eWeiter').textContent = E1.ende ? 'Zum Schwarzen Brett' : '🚪 Weiter ans Tor'; $('eWeiter').onclick = E1.ende ? () => { menueSeite = 'karriere'; menue(); } : () => umlaufWeiter();
}

// ---------------------------------------------------------------- Kameras (js/kamera.js)
welt.szene.add(ballon);
const kam = new Kamera(welt, lerche, eingabe, E), blick = kam.blick;
const gefAnsicht = new GefuehrtAnsicht(welt.kamera, lerche.cockpit, { navi: () => ansicht.naviOrt, weiter: gefWeiter, nochmal: gefNochmal, get touch() { return !!touch; } });
const daten = new DatenTafel($('daten'));
// Kurze Daten-Tabelle: bis zum Alleinflieger von allein, danach (oder wenn man selbst wählt) nach der Einstellung E.datenKurz
const datenKurz = () => E.datenKurz ?? anfaenger();
const V = new THREE.Vector3();          // Hilfs-Punkt für die Schilder beim Außencheck

// ---------------------------------------------------------------- Malfläche für Instrumente
const hudC = $('hud'), hg = hudC.getContext('2d');
function maleAnzeigen() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2), W = window.innerWidth, H = window.innerHeight;
  if (hudC.width !== Math.round(W * dpr) || hudC.height !== Math.round(H * dpr)) { hudC.width = Math.round(W * dpr); hudC.height = Math.round(H * dpr); }
  hg.setTransform(dpr, 0, 0, dpr, 0, 0); hg.clearRect(0, 0, W, H);
  if (imMenue || tor || einwink) return;
  if (geher) { maleSchilder(W, H); return; }
  // 2D-Brett unten, oder im 3D-Cockpit gar nichts (die Uhren sind im Bild); wer zur Seite schaut, bekommt das kleine HUD
  if (E.kamera === 'cockpit' && !blick.brettWeg && !blick.d3) maleBrett(hg, W, H, f); else if (!(blick.d3 && !blick.brettWeg)) maleHud(hg, W, H, f);
  maleWind(hg, W, H, f, umwelt.wind(f.p, f.t));
  // ILS-Kasten links unter dem Wind (der Autopilot-Kasten rückt dann nach unten, siehe .mit-ils in stil.css)
  if (pruefung && pruefung.riss && E.kamera === 'cockpit') maleRiss(hg, W, H);
  if (ils.I && !unterricht && !(pruefung && pruefung.ohneStrom)) { const s = Math.min(W, H) / 700, b = Math.max(150, Math.min(210, 178 * s)); maleIls(hg, 14 * s, 14 * s + 62 * s + 8, b, ils.I, ils.m); document.documentElement.style.setProperty('--ils-unten', Math.round(14 * s + 62 * s + 8 + b / 170 * 154 + 8) + 'px'); }
  // Die Kästen des Überlandflugs sitzen oben rechts – beim ganzen Flug links neben der Checkliste
  // Ohne Überlandflug (freier Flug, Herausforderung, der ganze Flug) gibt es dort den Funkfeuer-Kasten allein – in der Flugschule und ohne Strom nicht.
  let feuerUnten = 0;
  if (reise || (!unterricht && !gef && !(pruefung && pruefung.ohneStrom))) {
    const r = ablauf ? $('liste').getBoundingClientRect() : null, rechts = r && r.width ? W - r.left + 8 : 14;
    feuerUnten = ansicht.male(hg, W, H, obenFrei(W, H, rechts), rechts, !touch && !!reise);
    { const R = rafferer(); if (R && R.raffer && !(touch && zrAuf)) maleRaffer(hg, W, H, R.rafferMal); }
  }
  setzeVar('--feuer-unten', pruefung ? Math.round(feuerUnten) + 'px' : '0px');
}
// Lektion und Herausforderung haben oben in der Mitte ihren Kasten (#schule). Damit sich nichts überdeckt, messen wir, wie weit er reicht:
// Die Meldungen rücken darunter (stil.css: --schule-unten), der Funkfeuer-Kasten rechts auch, wenn er neben dem Kasten keinen Platz hat,
// und der Notfall-Kasten unter das Funkfeuer (--feuer-unten). Die Daten-Tabelle sitzt dann unten im Bild (stil.css), damit die Scheibe frei bleibt.
const VARS = {}, SCHULE = { unten: 0, rechts: 0 };
function setzeVar(name, wert) { if (VARS[name] !== wert) { VARS[name] = wert; document.documentElement.style.setProperty(name, wert); } }
function messeSchule() {
  const an = !!(unterricht || pruefung || gef) && $('schule').classList.contains('an');
  const s = an ? $('schule').getBoundingClientRect() : null; SCHULE.unten = s ? s.bottom : 0; SCHULE.rechts = s ? s.right : 0;
  setzeVar('--schule-unten', Math.round(SCHULE.unten) + 'px');
}
// Wo oben rechts die Kästen (Navi, Funkfeuer) anfangen: unter der Knopfleiste, und wenn der Kasten der Herausforderung
// so weit nach rechts reicht, erst darunter
function obenFrei(W, H, rechts) {
  let y = touch ? 56 : 14;
  const links = W - 208 * Math.min(W, H) / 700 - rechts;          // linke Kante des Funkfeuer-Kastens (Breite wie in maleFeuer)
  if (SCHULE.unten && SCHULE.rechts > links) y = Math.max(y, SCHULE.unten + 6);
  return y;
}

// ---------------------------------------------------------------- ein Bild
// Gegen das Wackeln in der Außenansicht (Kristian am 01.12.2026): Die Physik rechnet 120-mal pro Sekunde, der Bildschirm malt aber
// nicht genau im selben Takt – mal kommen zwei Rechenschritte auf ein Bild, mal einer, mal drei. Dann springt das Flugzeug bei 100 kn
// jedes Mal ein halbes Meter weiter oder weniger weit, während die Kamera weich hinterherschwenkt: Es zittert im Bild.
// Deshalb malen wir das Flugzeug zwischen dem letzten und dem vorletzten Rechenschritt, genau so weit, wie die Zeit schon fortgeschritten ist
// (anteil 0…1). Das Bild ist dadurch höchstens einen Rechenschritt (1/120 s) hinterher. Zurück: ein „Bild-Flugzeug“, das alles vom echten erbt.
const VOR = { p: null, q: null, da: false };
function zeigeVon(f, anteil) {
  if (!VOR.da) return f;
  const a = Math.max(0, Math.min(1, anteil)), p = VOR.p, q = VOR.q;
  if (Math.hypot(f.p[0] - p[0], f.p[1] - p[1], f.p[2] - p[2]) > 20) { VOR.da = false; return f; }      // neu hingestellt: nicht weich
  const z = Object.create(f), d = q[0] * f.q[0] + q[1] * f.q[1] + q[2] * f.q[2] + q[3] * f.q[3], s = d < 0 ? -1 : 1;
  z.p = [p[0] + (f.p[0] - p[0]) * a, p[1] + (f.p[1] - p[1]) * a, p[2] + (f.p[2] - p[2]) * a];
  const zq = [0, 1, 2, 3].map(i => q[i] * (1 - a) + s * f.q[i] * a), l = Math.hypot(...zq) || 1;     // zwei nahe Lagen: mitteln und auf Länge 1 bringen genügt
  z.q = zq.map(v => v / l);
  return z;
}
function bild(sek, ohneBild) {
  let e = eingabe.schritt(sek);
  if (tor) { torSchritt(sek, ohneBild); return; }
  if (einwink) { einwinkSchritt(sek, e, ohneBild); return; }
  // Zu Fuß: Die Tasten und der Knüppel bewegen den Menschen, das Flugzeug bleibt stehen
  if (geher && !pause) {
    const vor = (eingabe.unten('ArrowUp', 'KeyW') ? 1 : 0) - (eingabe.unten('ArrowDown', 'KeyS') ? 1 : 0) + (eingabe.stick.an ? eingabe.stick.y : 0) - (eingabe.pad ? eingabe.pad.hoehe : 0);
    const dreh = (eingabe.unten('ArrowRight', 'KeyD', 'KeyE') ? 1 : 0) - (eingabe.unten('ArrowLeft', 'KeyA', 'KeyQ') ? 1 : 0) + (eingabe.stick.an ? eingabe.stick.x : 0) + eingabe.pedal + (eingabe.pad ? eingabe.pad.quer + eingabe.pad.seite : 0);
    const schnell = eingabe.unten('ShiftLeft', 'ShiftRight') || (eingabe.stick.an && eingabe.stick.y > 0.85);      // Umschalttaste oder Knüppel ganz nach vorn = laufen
    geher.schritt(f, Math.max(-1, Math.min(1, vor)), Math.max(-1, Math.min(1, dreh)), sek, schnell);
    eingabe.e.gas = 0; e = { hoehe: 0, quer: 0, seite: 0, gas: 0, bremse: 1 };
  }
  if (window.__flugsim.pilot && !pause) e = window.__flugsim.pilot(f, sek, unterricht) || e;      // nur zum Testen: ein künstlicher Pilot fliegt
  const friert = pause || gefSteht();                        // geführter Flug: Während Jule erklärt, steht die Zeit
  if (gef && !pause && gef.zustand === 'zaehlen') gef.schritt(f, sek);
  if (!friert) {
    f.trimm = Math.max(-1, Math.min(1, f.trimm + eingabe.trimm * 0.25 * sek));
    if (!geher && !unterricht && !gef) { apPlan(); ap.pruefe(f, e, sek); if (reise) reise.computer = ap.an.route; }        // Autopilot: Fliegt der Pilot wieder selbst? Geht es überhaupt noch?
    const R = geher ? null : rafferer(), mal = R && R.raffer ? R.rafferMal : 1;        // im Zeitraffer läuft die Zeit schneller: mehr Rechenschritte je Bild
    rest = Math.min(rest + sek * mal, 0.1 * mal);
    while (rest >= TAKT) {
      VOR.p = f.p.slice(); VOR.q = f.q.slice(); VOR.da = true;    // wo das Flugzeug vor dem Schritt war (für das weiche Bild, siehe zeigeVon)
      const warBoden = f.amBoden, n = f.ereignisse.length;
      nachHilfe = mitHilfe(ap.steuer(f, R ? R.steuer(f, e, TAKT) : e, TAKT, hilfeJetzt()), f, hilfeJetzt(), TAKT, true);
      schritt(f, sysRuder(nachHilfe, f), TAKT, umwelt); sysSchritt(f, e, TAKT);
      if (f.ereignisse.length > n) { const a = f.ereignisse[f.ereignisse.length - 1]; klang.rumms(a.sink); empfang.senden({ k: 'r', s: a.sink > 1.8 ? 'schwer' : 'leicht' }); }
      if (warBoden && !f.amBoden && f.hoeheGrund > 0.3 && !flug.abgehoben) { flug.abgehoben = true; }
      rest -= TAKT;
    }
    ap.fertig(e);                                           // der Gashebel steht jetzt dort, wo der Autopilot ihn hingeschoben hat
    for (const m of ap.meldungen.splice(0)) { melde(m.text, m.art, m.art === 'warn' ? 7 : 5); rek.ereignis(f, 'autopilot', { text: m.text, was: m.art }); if (m.art === 'warn') klang.piep(); }
    // ILS: Nadeln messen, beim Minimum rufen, den Anflug bewerten. Ob man die Bahn sieht, hängt an Wolken und Sicht (js/wetter.js).
    let ilsErg = null;
    if (!geher && !(pruefung && pruefung.ohneStrom)) {      // ohne Strom (Batterie leer) gibt es kein ILS
      const erg = ilsErg = ils.schritt(f, weit => bahnInSicht(f.p[1], weit, wetterJetzt, deckeJetzt), !!ap.an.anflug);
      for (const m of ils.meldungen.splice(0)) { melde(m.text, m.art, m.art === 'warn' ? 9 : 6); rek.ereignis(f, 'meldung', { text: m.text, was: m.art }); }
      if (ils.ruf) { klang.sprich(ils.ruf, 'ansage'); ils.ruf = null; }
      if (erg) { if (erg.wie === 'gelandet' && erg.sterne === 3) ilsGut = true; melde(erg.text, erg.sterne >= 2 ? 'gut' : 'warn', 16); rek.ereignis(f, 'ils', { wie: erg.wie, sterne: erg.sterne }); window.__flugsim.ilsErgebnis = erg; }
    }
    if (verkehr) {                                          // der andere Verkehr fliegt und rollt weiter; ein Zusammenstoß ist ein Bruch
      verkehr.schritt(sek * mal, f.bruch ? null : spieler());
      if (R && R.raffer && verkehr.meldungen.length) R.rafferAus('Zeitraffer aus: Ein anderes Flugzeug ist in der Nähe.');
      for (const m of verkehr.meldungen.splice(0)) { melde(m.text, m.art, 8); rek.ereignis(f, 'meldung', { text: m.text, was: m.art }); }
      if (verkehr.stoss && !f.bruch) f.bruch = 'Zusammenstoß';
    }
    flug.schritt(f, sek * mal); if (gef) flug.meldungen.length = 0;      // im geführten Flug redet nur Jule
    for (const m of flug.meldungen.splice(0)) { melde(m.text, m.art, m.art === 'info' ? 5 : 9); rek.ereignis(f, 'meldung', { text: m.text, was: m.art }); }
    // Flugrekorder: eine Zeile mit allem, was gerade gesteuert wird und was das Flugzeug macht (zu Fuß beim Außencheck nicht)
    if (!geher && nachHilfe) {
      const h = eingabe.handyAn && eingabe.handy, roh = h ? [+h.rg || 0, +h.ng || 0] : neigung.an ? [neigung.rollGrad || 0, neigung.nickGrad || 0] : null;
      rek.schritt(f, { e, a: nachHilfe, funk: h ? eingabe.funk : null, roh, hilfe: hilfeJetzt(), womit: eingabe.womit, raffer: mal > 1 });
    }
    if (flug.ruf) { klang.sprich(flug.ruf, 'ansage'); flug.ruf = null; }
    if (unterricht) schuleSchritt(sek);
    if (pruefung) pruefSchritt(sek * mal, ilsErg);
    if (ablauf) ganzSchritt(sek);
    if (gef) gefSchritt(sek, e);
    if (R === frei) { frei.rafferPruefe(f); for (const m of frei.meldungen.splice(0)) melde(m.text, m.art, m.art === 'warn' ? 7 : 5); }
    if (!gef && !unterricht && !pruefung && !ablauf && !reise) freiSchritt(sek);
    if (reise) { ansicht.verkehr = verkehr ? verkehr.sichtbare() : null; ansicht.schritt(f, sek * mal, flug, ablauf); if (unterwegs) unterwegsSchritt(sek * mal); }
    else if (!geher) { ansicht.verkehr = verkehr ? verkehr.sichtbare() : null; ansicht.freiSchritt(f, sek); }      // ohne Plan: nur die Karte (Taste M) mitführen
  }
  const z = friert || geher ? f : zeigeVon(f, rest / TAKT);
  f.licht = scheinwerfer(f, zeitJetzt !== 'tag'); maschine.stelle(z, friert ? 0 : sek); welt.schritt(z, luft); vbild.schritt(verkehr, welt.kamera.position, pause ? 0 : sek); marken3d.visible = !!geher; if (geher) stelleMarken(); { const w = wegJetzt();
    for (const k in welt.wege) welt.wege[k].visible = (!!E.weg || !!gef) && k === w; } pilot.stelle(geher && E.fuss !== 'augen' ? geher : null, geher ? bodenHoehe(geher.x, geher.z) : 0, pause ? 0 : sek); kam.stelle(sek, z, geher); if (!ohneBild) { if (kollege) kapitaen.schritt(pause ? 0 : sek, !!blick.d3); maschine.cockpit.male(f, sek, { ils, ap, reise, hoch: welt.renderer.domElement.height }); welt.male(); maleAnzeigen(); } klang.schritt(f, friert);
  if (gef && !imMenue) gefBild(sek);
  maleAp(); maleZr();
  // Daten-Tabelle: Kurs, Höhe, Fahrt, Steigen, Nick, Querlage, Trimm, Gas, Klappen auf einen Blick (beim Überlandflug mit „Soll“ aus dem Plan)
  daten.kurz = kurzJetzt && !gef; daten.male(f, sek, E.daten !== false && !imMenue && !geher && !ergebnisAuf, E.kamera === 'cockpit' && !blick.brettWeg && !blick.d3, reise ? () => ansicht.planInfo(f) : null, E.kamera === 'cockpit' && blick.d3);
  messeSchule();
  // Unter dem gemalten Brett ist kein Platz: Dort sitzen Gas und Knüppel über den Uhren, sonst unten in den Ecken bei den Daumen
  document.body.classList.toggle('brett-gemalt', !!touch && E.kamera === 'cockpit' && !geher && !blick.brettWeg && !blick.d3);
  if (touch) touch.zeige(neigung.an, eingabe.handyAn, !!ablauf, !!geher, !!reise, unterricht || gef ? null : ap.aktiv, f.T.fahrwerkEin ? f.fahrwerk : null, rafferer() ? (rafferer().raffer ? rafferer().rafferMal : 1) : null);
  empfang.pruefen();
  // Einmal pro Sekunde ein „Ping“ ans Handy: Es schickt ihn sofort zurück, daran sieht der Flugrekorder die Verspätung des Funks.
  pingZeit -= sek; if (pingZeit <= 0 && empfang.verbunden) { pingZeit = 1; empfang.senden({ k: 'p', t: performance.now() }); }
  infoZeit -= sek;
  if (infoZeit <= 0 && empfang.verbunden) { infoZeit = 0.1;
    empfang.senden({ k: 'i', ias: Math.round((f.iasZeigt ?? f.ias) / KN), hoehe: Math.round(f.hoeheGrund / FT), klappen: f.T.klappen[f.klappenStufe], boden: f.amBoden ? 1 : 0, abriss: f.abriss > 0.3 ? 1 : 0, gas: +f.gas.toFixed(2), trimm: +f.trimm.toFixed(2), fw: f.T.fahrwerkEin ? (f.fahrwerk > 0.98 ? 2 : f.fahrwerk < 0.02 ? 0 : 1) : null, ap: TEILE.map(k => ap.an[k] ? 1 : 0) }); }
}
function schleife(t) {
  const sek = Math.min(0.1, (t - zuletzt) / 1000 || 0); zuletzt = t;
  if (!window.__flugsim.angehalten) { bild(sek); tempo.pruefe(sek, !pause && !imMenue); }
  requestAnimationFrame(schleife);
}

// ---------------------------------------------------------------- Menü
function wahl(id, liste, schluessel, text) {
  const k = $(id); k.innerHTML = '';
  for (const [key, w] of Object.entries(liste)) {
    const b = document.createElement('button'); b.textContent = text(w, key); b.className = E[schluessel] === key ? 'an' : '';
    b.onclick = () => { E[schluessel] = key; merke(); maleMenue(); }; k.appendChild(b);
  }
}
// Das Menü hat Seiten: 'start' (Kacheln) und je Modul eine Unterseite. menueSeite merkt sich, wo man war –
// nach einem Flug kommt man wieder auf die Seite des Moduls, mit dem man geflogen ist.
function zeigeSeite(name) {
  menueSeite = name;
  $('menue').classList.toggle('unterseite', name !== 'start');
  for (const d of document.querySelectorAll('#menue .mSeite')) d.classList.toggle('an', d.dataset.seite === name);
  $('menue').scrollTop = 0;
}
for (const b of document.querySelectorAll('#menue [data-zu]')) b.onclick = () => zeigeSeite(b.dataset.zu);
function maleMenue() {
  zeigeSeite(menueSeite);
  { // Für Anfänger liegt „Der ganze Flug“ unter „Für später“, und die Wetterwahl ist zugeklappt
    const neu = anfaenger(), g = document.querySelector('#menue [data-zu="ganz"]'), ort = neu ? $('spaeter').querySelector('.kacheln') : document.querySelector('[data-seite="start"] > .kacheln');
    if (g.parentElement !== ort) ort.insertBefore(g, neu ? null : ort.querySelector('[data-zu="herausforderungen"]')); $('spaeter').style.display = neu ? '' : 'none';
    $('wetterKopf').textContent = `Wetter und Tageszeit: ${WETTER[E.wetter].name}, ${ZEITEN[E.zeit].name}`; if (wetterFuer !== neu) { wetterFuer = neu; $('wetterKasten').open = !neu; }
  }
  { const g = ladeGefuehrt(localStorage).runde, n = g ? Object.values(g.noten).filter(x => x === 'sitzt').length : 0; $('kGefuehrt').textContent = g ? `${n} Schritte sitzen` : 'Hier fängst du am besten an'; }
  { const g = ladeGefuehrt(localStorage).koenigsdorf, n = g ? Object.values(g.noten).filter(x => x === 'sitzt').length : 0; $('kGefuehrt2').textContent = g ? `${n} Schritte sitzen` : 'Am besten nach der geführten Platzrunde'; }
  maleKarriereSeite();
  // Auftrag des Tages: jeden Tag ein anderer kleiner Flug mit einer Bitte
  { const tag = tagNr(), A = auftragFuer(tag), R = rechne(planVon(ausflugPlan(A)), WETTER[E.wetter]), da = lies(localStorage).a.auftragTag === tag, b = $('bAuftrag'); b.innerHTML = '<i></i><div><small></small><b></b><span></span><em></em></div>'; b.classList.toggle('fertig', da); b.classList.toggle('spaeter', rangVon(lies(localStorage)) < 1);      // für Flugschüler klein: Zuerst kommt der Lernweg
    
    b.querySelector('i').textContent = A.bild; b.querySelector('small').textContent = da ? 'Auftrag des Tages: erledigt ✔ Morgen kommt ein neuer.' : `Auftrag des Tages · etwa ${Math.round(R.zeit)} Minuten`;
    b.querySelector('b').textContent = A.name; b.querySelector('span').textContent = A.text; b.querySelector('em').textContent = BITTEN[A.bitte].text; b.onclick = () => losAusflug(A, { auftrag: A.id, tag }); }
  // Fertige Ausflüge: ein Tipp, und es geht los. ✔ = am Ziel schon einmal gelandet
  const da = lies(localStorage).a.plaetze, ak = $('wAusfluege'); ak.innerHTML = '';
  for (const A of AUSFLUEGE) {
    const R = rechne(planVon(ausflugPlan(A)), WETTER[E.wetter]), ziel = A.punkte[A.punkte.length - 1], war = da[ziel] && ziel !== 'lerchenfeld', k = document.createElement('div'); k.className = 'ausflug';
    k.innerHTML = `<button class="lektion${war ? ' fertig' : ''}"><b></b><span></span><i>${Math.round(R.zeit)} min${war ? ' ✔' : ''}</i></button><button class="klein">Plan</button>`;
    k.querySelector('b').textContent = A.name; k.querySelector('span').textContent = A.text.replace(/ ?(Ein langer Flug: )?[Ee]twa \d+ Minuten(, voll tanken)?\.?/, '').replace(/\.,/g, ',').replace(/,$/, '.');
    k.children[0].onclick = () => losAusflug(A); k.children[1].onclick = () => { E.plan = ausflugPlan(A); merke(); planer.auf(); }; ak.appendChild(k);
  }
  // Flugschule: acht Lektionen, die nächste geht auf, wenn die davor geschafft ist
  const stand = ladeStand(localStorage), sch = $('wSchule'); sch.innerHTML = '';
  LEKTIONEN.forEach((l, nr) => {
    const auf = E.allesOffen || offen(stand, nr), st = stand[l.id] || 0, b = document.createElement('button');
    b.className = 'lektion' + (auf ? '' : ' zu') + (st ? ' fertig' : ''); b.disabled = !auf;
    b.innerHTML = `<b></b><span></span><i>${auf ? (st ? '★'.repeat(st) + '☆'.repeat(3 - st) : 'neu') : '🔒'}</i>`;
    b.querySelector('b').textContent = l.name; b.querySelector('span').textContent = l.kurz;
    b.onclick = () => los(l); sch.appendChild(b);
  });
  // Herausforderungen: nach Gruppen, alle gleich offen, mit den besten Sternen
  const best = ladeBeste(localStorage), hk = $('wHerausf'); hk.innerHTML = ''; let summe = 0;
  const ANFANG = ['ziellandung', 'abend', 'platzrunde'];      // drei leichte zum Anfangen, gesperrt ist nichts
  for (const G of GRUPPEN) {
    const kopf = document.createElement('h3'); kopf.className = 'gruppe'; kopf.innerHTML = '<b></b> <span></span>'; kopf.querySelector('b').textContent = G.name; kopf.querySelector('span').textContent = G.text; hk.appendChild(kopf);
    const reihe = document.createElement('div'); reihe.className = 'lektionen'; hk.appendChild(reihe);
    for (const H of HERAUSFORDERUNGEN.filter(h => h.gruppe === G.id)) {
      const st = best[H.id] || 0, b = document.createElement('button'); summe += st;
      b.className = 'lektion' + (st ? ' fertig' : ''); b.innerHTML = `<b></b><span></span><i>${st ? sterne(st, 3) : best[H.id + ':versuche'] ? '☆☆☆' : 'neu'}</i>`;
      b.querySelector('b').textContent = (!st && ANFANG.includes(H.id) ? '🌱 ' : '') + H.name; b.querySelector('span').textContent = H.kurz + (!st && ANFANG.includes(H.id) ? ' · gut zum Anfangen' : '');
      b.onclick = () => los(H); reihe.appendChild(b);
    }
  }
  $('kHerausf').textContent = summe ? `${summe} von ${HERAUSFORDERUNGEN.length * 3} Sternen` : `${HERAUSFORDERUNGEN.length} Aufgaben – fang an, wo du willst`;
  $('bAlles').textContent = E.allesOffen ? 'Alle Lektionen sind freigeschaltet (tippen = wieder der Reihe nach)' : 'Alle Lektionen freischalten';
  wahl('wListe', MODI, 'liste', w => w.split(':')[0]);
  $('listeText').textContent = MODI[E.liste].split(': ')[1] + '.';
  const buch = ladeBuch(localStorage), z = ladeZustand(localStorage);
  $('buchKopf').textContent = `Flugbuch (${buch.length} ${buch.length === 1 ? 'Flug' : 'Flüge'})`;
  $('buchListe').innerHTML = buch.length ? '' : '<p>Noch kein Flug eingetragen.</p>';
  for (const b of buch) { const d = document.createElement('div'); d.textContent = buchZeile(b); $('buchListe').appendChild(d); }
  $('ganzStand').textContent = `Im Tank sind ${Math.round(z.sprit / 0.72)} Liter.`;
  wahl('wStart', STARTS, 'start', w => w.name);
  wahl('wWetter', WETTER, 'wetter', w => w.name);
  wahl('wZeit', ZEITEN, 'zeit', w => w.name);
  wahl('wHilfe', Object.fromEntries(STUFEN.map(s => [s, s])), 'hilfe', s => STUFEN_TEXT[s]);
  wahl('wKamera', { cockpit: 'Cockpit mit Instrumenten', hinten: 'Hinter dem Flugzeug', turm: 'Vom Turm aus' }, 'kamera', w => w);
  // Welches Flugzeug? Dieselbe Wahl steht beim freien Flug, bei den Ausflügen und im Planer
  for (const id of ['wFlugzeug', 'wFlugzeug2']) {
    const jetzt = flugzeugJetzt() || 'lerche', zu = Object.keys(FLUGZEUGE).filter(a => !flugzeugDa(a)), k = $(id);
    wahl(id, FLUGZEUGE, 'flugzeug', (T, a) => (zu.includes(a) ? '🔒 ' : '') + T.wahl); Object.keys(FLUGZEUGE).forEach((a, i) => { k.children[i].disabled = zu.includes(a); k.children[i].className = a === jetzt ? 'an' : ''; });
    k.nextElementSibling.textContent = FLUGZEUGE[jetzt].kurz + (zu.length ? ` Die Lizenz für ${zu.map(a => 'den ' + FLUGZEUGE[a].wahl).join(' und ')} machst du in der Karriere.` : '');
  }
  $('startText').textContent = startText();
  $('bNeigen').textContent = neigung.an ? 'Dieses Gerät neigen: an (tippen = aus)' : 'Dieses Gerät neigen';
  $('bNeigen').classList.toggle('an', neigung.an);
  $('bTon').textContent = 'Ton: ' + (E.ton ? 'an' : 'aus');
  $('bWeg').textContent = 'Flugweg in der Luft zeigen: ' + (E.weg ? 'an' : 'aus'); $('bWeg').classList.toggle('an', !!E.weg);
  $('bModell').textContent = 'Lerche: ' + (E.modell !== false ? 'fertiges 3D-Modell' : 'selbst gebaut'); $('bModell').classList.toggle('an', E.modell !== false);
  $('bCockpit').textContent = 'Cockpit: ' + (E.cockpit3d !== false ? '3D' : 'gemaltes Brett'); $('bCockpit').classList.toggle('an', E.cockpit3d !== false);
  $('bDatenKurz').textContent = 'Daten-Tabelle zeigt: ' + (datenKurz() ? 'das Wichtigste' : 'alles');
  $('bDaten').textContent = 'Daten-Tabelle im Flug: ' + (E.daten !== false ? 'an' : 'aus') + ' (Tab)'; $('bDaten').classList.toggle('an', E.daten !== false);
  // Was auf den Kacheln der Startseite unten steht: der Stand je Modul
  const geschafft = LEKTIONEN.filter(l => stand[l.id]).length;
  $('kSchule').textContent = geschafft ? `${geschafft} von ${LEKTIONEN.length} Lektionen geschafft` : 'Fang mit „Rollen“ an';
  $('kFrei').textContent = `${STARTS[E.start].name} · ${WETTER[E.wetter].name}`;
  const ids = E.plan && Array.isArray(E.plan.ids) ? E.plan.ids : [], pn = id => (punktVon(id) || { name: id }).name;
  $('kUeberland').textContent = ids.length > 1 ? (ids[0] === ids[ids.length - 1] ? `Dein Plan: Rundflug über ${ids.slice(1, -1).map(pn).join(', ')}` : `Dein Plan: ${pn(ids[0])} → ${pn(ids[ids.length - 1])}`) : 'Noch kein Flug geplant';
  $('kGanz').textContent = `${MODI[E.liste].split(':')[0]} · ${Math.round(z.sprit / 0.72)} Liter im Tank`;
  const D = lies(localStorage);
  maleKopf(D, lohnOffen, () => schrittTun(naechster(lies(localStorage))), () => zeigeSeite('buch')); maleAkte($('akteSeite'), D, () => zeigeSeite('abschied'));
  if (istKapitaen(D)) maleAbschied($('abschiedSeite'), D, { lerche: () => { const alt = [E.start, E.wetter, E.zeit, E.flugzeug]; Object.assign(E, { start: 'bahn', wetter: 'ruhig', zeit: 'abend', flugzeug: null }); los(); [E.start, E.wetter, E.zeit, E.flugzeug] = alt; }, weiter: () => zeigeSeite('karriere') }); else if (menueSeite === 'abschied') zeigeSeite('start');
  $('kBuch').textContent = `${Object.keys(D.a.abzeichen).length} Abzeichen · ${buch.length} ${buch.length === 1 ? 'Flug' : 'Flüge'}`;
  $('kEinst').textContent = `Hilfen: ${STUFEN_TEXT[E.hilfe].split(':')[0]}` + (eingabe.handyAn || empfang.nahVerbunden ? ' · Handy verbunden' : '');
  $('freiEinst').innerHTML = `Hilfen: <b>${STUFEN_TEXT[E.hilfe].split(':')[0]}</b> · Ansicht: <b>${{ cockpit: 'Cockpit', hinten: 'hinter dem Flugzeug', turm: 'vom Turm' }[E.kamera] || E.kamera}</b> · Flugweg ${E.weg ? 'an' : 'aus'} · Verkehr ${E.verkehr !== false ? 'an' : 'aus'} – ändern unter <button class="klein" data-zu2="einst">⚙️ Einstellungen</button>`;
  for (const b of $('freiEinst').querySelectorAll('[data-zu2]')) b.onclick = () => zeigeSeite(b.dataset.zu2);
  $('bUeberraschung').textContent = 'Überraschungen unterwegs: ' + (E.ueberraschung !== false ? 'an' : 'aus'); $('bUeberraschung').classList.toggle('an', E.ueberraschung !== false);
  $('bVerkehr').textContent = 'Andere Flugzeuge: ' + (E.verkehr !== false ? 'an' : 'aus'); $('bVerkehr').classList.toggle('an', E.verkehr !== false);
  $('handyStand').textContent = { aus: '', nah: '', wartet: 'wartet auf das Handy …', verbunden: 'verbunden ✔', fehler: 'keine Verbindung zum Vermittler (Internet?)' }[empfang.zustand];
  // Nur in der App: der Weg ohne Internet zum iPhone in der Nähe
  $('nah').classList.toggle('an', inApp);
  if (inApp) $('nahStand').textContent = empfang.nahVerbunden ? '✅ ' + (empfang.geraet || 'iPhone') + ' ist als Steuerknüppel verbunden.' : 'Wartet auf ein iPhone in der Nähe …';
}
// Flugrekorder im Menü: die letzten Flüge mit „Teilen“ (Datei verschicken) und „Löschen“
const zeitText = sek => { const s = Math.max(0, Math.round(sek)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
async function maleRekorder() {
  const liste = await ladeFluege(), kasten = $('rekListe');
  $('rekKopf').textContent = `Flugrekorder (${liste.length} ${liste.length === 1 ? 'Flug' : 'Flüge'})`;
  kasten.innerHTML = liste.length ? '' : '<p>Noch kein Flug aufgezeichnet. Der Rekorder läuft bei jedem Flug von allein mit.</p>';
  for (const k of liste) {
    const zeile = document.createElement('div'), text = document.createElement('span'), bTeilen = document.createElement('button'), bWeg = document.createElement('button');
    const d = new Date(k.id), wann = d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    text.textContent = `${wann} · ${k.was} · ${zeitText(k.dauer)} min · Hilfen: ${k.hilfe} · ${k.womit}`;
    bTeilen.className = bWeg.className = 'klein'; bTeilen.textContent = '📤 Teilen'; bWeg.textContent = '🗑';
    bTeilen.onclick = async () => {
      const a = await ladeFlug(k.id); if (!a) return;
      const weg = await teile(a);
      if (weg === 'datei') melde('Die Aufzeichnung liegt jetzt als Datei bei deinen Downloads.', 'gut', 6);
    };
    bWeg.onclick = async () => { await loescheFlug(k.id); maleRekorder(); };
    zeile.className = 'rekZeile'; zeile.append(text, bTeilen, bWeg); kasten.appendChild(zeile);
  }
}
maleRekorder();
$('bLos').onclick = () => los(null);
$('bGanz').onclick = () => los('ganz');
const planer = new Planer(E, merke, plan => los(plan), () => maleMenue(), () => Math.round(ladeZustand(localStorage).sprit / LITER), flugzeugJetzt);
$('bPlan').onclick = () => planer.auf();
// ---------------------------------------------------------------- Springen im Flug (Kristian: „jederzeit zu bestimmten Punkten des Flugs springen, vor und zurück“)
// spPause merkt sich, ob das Spiel nur für die Liste der Stellen angehalten wurde.
let spPause = false;
// Geht das Springen gerade? null = ja, '' = nein (ohne Worte), sonst der Grund. Z = wohin (oder nichts: nur die Liste öffnen)
function sprungNein(Z) {
  if (!reise || gef || !ansicht.F || imMenue || ergebnisAuf || reise.fertig || unterlagen.an) return '';
  if (geher) return 'Springen geht erst im Flugzeug.';
  if (f.sys && f.amBoden) return 'Bei einem Flug mit Außencheck und Checklisten geht das Springen erst in der Luft. (Im Flugplaner „Los auf der Bahn“ wählen, dann geht es sofort.)';
  if (f.sys && Z && Z.boden) return 'Zurück zum Start geht bei einem Flug mit Außencheck nicht.';
  return null;
}
// Zu einer Stelle des Flugplans springen (Z aus sprungZiele): Flugzeug hinstellen, Stoppuhr, Navi, Funk, Kamera, Verkehr
function springe(Z) {
  const nein = sprungNein(Z); if (nein !== null) { if (nein) melde(nein, 'warn', 6); return false; }
  if (pause && !ansicht.sprungAn) return false;
  if (ap.aktiv) ap.alleAus('Autopilot aus: Nach dem Sprung fliegst du selbst.', 'info');
  let J = null;
  if (Z.boden) { setze(f, reise.startLage()); f.trimm = -0.35; eingabe.e.gas = 0; flug.abgehoben = false; }
  else { const L = lageBei(ansicht.F, Z.minute); J = L.plan; setzeInLuft(f, L, luft); eingabe.e.gas = L.gas; flug.abgehoben = true; }
  flug.note = null; flug.gelandet = false; flug.ansage = 999; eingabe.handyTrimm = 0;
  reise.springe(f, J, Z.boden); ansicht.nachSprung(J ? J.stueck : ansicht.F.stuecke[0], Z.boden); ansicht.sprungZu();
  rest = 0; VOR.da = false; kam.mitte(true); stimmeAus();
  if (verkehr) verkehr.raeume(spieler());
  rek.ereignis(f, 'sprung', { text: Z.name, minute: Z.minute });
  const vor = Math.round((Z.zeit - Z.minute) * 60);
  melde(Z.boden ? 'Zurück am Start: Du stehst wieder auf der Bahn. Zuerst funken, dann starten.'
    : `Gesprungen: ${vor} Sekunden vor „${Z.name}“. Soll: ${Math.round(J.hoehe / 10) * 10} ft, Kurs ${grad3(J.steuer)}°, ${J.ias} kn` + (J.klappen ? `, Klappen ${J.klappen}°.` : '.'), 'info', 9);
  return true;
}
// „Punkt vor“ (richtung +1) und „Punkt zurück“ (−1), gemessen an der Stelle, an der man laut Plan gerade ist
function sprungSchritt(richtung) {
  const nein = sprungNein(); if (nein !== null) { if (nein) melde(nein, 'warn', 6); return; }
  const jetzt = ansicht.planMinute(f); let Z = richtung > 0 ? zielVor(ansicht.ziele, jetzt) : zielZurueck(ansicht.ziele, jetzt);
  if (Z && Z.boden && f.sys) Z = ansicht.ziele[1] && ansicht.ziele[1].minute < jetzt - 0.05 ? ansicht.ziele[1] : null;
  if (!Z) { melde(richtung > 0 ? 'Weiter vor geht es nicht: Als Nächstes kommt die Landung.' : 'Weiter zurück geht es nicht.', 'info', 4); return; }
  springe(Z);
}
// Die Unterlagen (Flugplan, Flugplatzkarten). ulPause merkt sich, ob das Spiel nur für die Unterlagen angehalten wurde.
let ulPause = false;
const unterlagen = new Unterlagen(() => WETTER[unterricht ? 'ruhig' : E.wetter], () => { if (ulPause) { ulPause = false; pause = false; } });
$('bKarten').onclick = () => unterlagen.auf({ tab: 'lerchenfeld' });
$('plProfi').onclick = () => unterlagen.auf({ plan: planer.plan(), tab: 'plan', ansicht: 'ueber' });
$('plAbflugPlan').onclick = () => unterlagen.auf({ plan: planer.plan(), tab: 'plan', ansicht: 'abflug' });
$('plAnflugPlan').onclick = () => unterlagen.auf({ plan: planer.plan(), tab: 'plan', ansicht: 'anflug' });
$('plKarten').onclick = () => { const p = planer.plan().punkte.filter(x => x.art === 'platz'); unterlagen.auf({ plan: planer.plan(), tab: (p[p.length - 1] || { id: 'lerchenfeld' }).id }); };
$('bGefuehrt').onclick = () => los({ gefuehrt: GEF_RUNDE }); $('bGefuehrt2').onclick = () => los({ gefuehrt: FLUEGE.koenigsdorf });
$('sNochmal').onclick = () => { $('sNochmal').blur(); gefNochmal(); };
$('sZehn').onclick = () => { $('sZehn').blur(); if (gef && !pause) gef.zurueck(f); };
$('bAlles').onclick = () => { E.allesOffen = !E.allesOffen; merke(); maleMenue(); };
$('eMenue').onclick = menue;
$('bWeg').onclick = () => { E.weg = !E.weg; merke(); maleMenue(); };
$('bModell').onclick = () => { E.modell = E.modell === false; merke(); maleMenue(); };
$('bCockpit').onclick = () => { E.cockpit3d = E.cockpit3d === false; merke(); maleMenue(); };
$('bDatenKurz').onclick = () => { E.datenKurz = !datenKurz(); merke(); maleMenue(); };
$('bDaten').onclick = () => { E.daten = E.daten === false; merke(); maleMenue(); };
$('bUeberraschung').onclick = () => { E.ueberraschung = E.ueberraschung === false; merke(); maleMenue(); };
$('bVerkehr').onclick = () => { E.verkehr = E.verkehr === false; merke(); maleMenue(); };
$('bTon').onclick = () => { E.ton = !E.ton; merke(); maleMenue(); };
$('bNeigen').onclick = () => { if (neigung.an) { neigung.stopp(); maleMenue(); } else neigung.start().then(ok => { if (!ok) melde('Dieses Gerät hat keinen Neigungssensor oder er ist nicht erlaubt.', 'warn'); maleMenue(); }); };
$('bHandy').onclick = () => {
  empfang.start();
  const adr = handyAdresse(empfang.code, frage.has('lokal'));
  $('handyCode').textContent = empfang.code; $('handyAdr').textContent = adr; $('handy').classList.add('an');
  // QR-Code malen (Bibliothek aus dem Internet, in der App vom Gerät). Klappt das nicht, bleibt die Adresse zum Abtippen.
  const s = document.createElement('script'); s.src = bibliothek('qrcode.js', 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js');
  s.onload = () => { try { const q = window.qrcode(0, 'M'); q.addData(adr); q.make(); $('handyQr').innerHTML = q.createSvgTag({ cellSize: 5, margin: 2 }); } catch (e) { /* dann ohne Bild */ } };
  document.head.appendChild(s);
  maleMenue();
};
// App: Dieses Gerät wird der Steuerknüppel für ein iPad in der Nähe. Es merkt sich das und startet beim nächsten Mal gleich so.
// Pause beenden geht auch mit einem Tipp – auf dem iPad gibt es keine Taste P
$('pause').onclick = () => eingabe.druecke('pause');
$('sNeu').onclick = () => { if (pruefung) los(pruefung.H, true); };      // Herausforderung: mit einem Tipp neu anfangen
$('bNahKnueppel').onclick = () => { merkeRolle('knueppel'); location.href = 'steuer.html?nah'; };
$('tasten').innerHTML = TASTEN_HILFE.map(([t, was]) => `<div><b>${t}</b><span>${was}</span></div>`).join('');

// Blick drehen: auf dem freien Bild ziehen (Maus oder ein Finger), Mausrad = näher oder weiter weg, Doppel-Tipp = wieder geradeaus
{
  const gl = $('gl'); let zieh = null, letzterTipp = 0;
  gl.addEventListener('pointerdown', ev => { if (imMenue || zieh) return; zieh = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, weg: 0, t: performance.now() }; try { gl.setPointerCapture(ev.pointerId); } catch (e) { /* egal */ } });
  gl.addEventListener('pointermove', ev => {
    if (!zieh || ev.pointerId !== zieh.id) return;
    const dx = ev.clientX - zieh.x, dy = ev.clientY - zieh.y; zieh.x = ev.clientX; zieh.y = ev.clientY; zieh.weg += Math.abs(dx) + Math.abs(dy);
    if (geher) { geher.kurs -= dx * 0.005; blick.el = Math.max(-0.7, Math.min(0.7, blick.el + dy * 0.004)); }
    else if (E.kamera === 'cockpit') { blick.az = Math.max(-2.9, Math.min(2.9, blick.az - dx * 0.005)); blick.el = Math.max(-0.5, Math.min(1.0, blick.el + dy * 0.004)); }
    else if (E.kamera === 'hinten') { blick.az -= dx * 0.006; blick.el = Math.max(-0.2, Math.min(1.25, blick.el + dy * 0.005)); }
  });
  const los = ev => {
    if (!zieh || ev.pointerId !== zieh.id) return;
    const jetzt = performance.now();
    if (zieh.weg < 8 && jetzt - zieh.t < 300) { if (jetzt - letzterTipp < 400 && !geher) kam.mitte(); letzterTipp = jetzt; }
    zieh = null;
  };
  gl.addEventListener('pointerup', los); gl.addEventListener('pointercancel', los);
  gl.addEventListener('wheel', ev => { if (!imMenue && geher) { blick.fuss = Math.max(2, Math.min(12, (blick.fuss || 4.2) * Math.exp(ev.deltaY * 0.0012))); ev.preventDefault(); return; }
    if (!imMenue && E.kamera === 'hinten') { blick.weit = Math.max(6, Math.min(120, blick.weit * Math.exp(ev.deltaY * 0.0012))); ev.preventDefault(); } }, { passive: false });
}

const touch = istTouch ? baueTouch(eingabe, { karte: () => eingabe.druecke('karte'), unterlagen: () => eingabe.druecke('unterlagen'), raffer: () => eingabe.druecke('zrKasten'), brett: () => eingabe.druecke('brett'), liste: () => eingabe.druecke('liste'),
  kamera: () => eingabe.druecke('kamera'), menue, weg: () => eingabe.druecke('weg'), blickMitte: () => kam.mitte(), mitte: () => { neigung.mitte(); empfang.senden({ k: 'mitte' }); melde('Diese Haltung ist jetzt die Mitte', 'info', 2); }, neigen: () => $('bNeigen').onclick(),
  stand: () => ({ daten: E.daten !== false, weg: !!E.weg, plan: !!E.plankurz, neigen: neigung.an, hilfe: hilfeJetzt()[0].toUpperCase() + hilfeJetzt().slice(1), leicht: hilfeJetzt() === 'leicht' }) }) : null;
document.body.classList.toggle('mit-touch', !!touch);

// Zum Testen: __flugsim.angehalten = true hält die eigene Schleife an, step(n) rechnet n Bilder (je 1/60 s) vor.
window.__flugsim = { losJob, tempo, kam, f, E, ils, ap, get decke() { return deckeJetzt; }, blick, eingabe, neigung, empfang, welt, STARTS, LEKTIONEN, STELLEN, los, menue, schrittTun, get gef() { return gef; }, zeigeErgebnis, schreibeFlugbuch, get ablauf() { return ablauf; }, get verkehr() { return verkehr; }, vbild, get reise() { return reise;
  }, planer, ansicht, unterlagen, zeigeReise, springe, sprungSchritt, get tor() { return tor; }, get unterwegs() { return unterwegs; }, get reise() { return reise; }, get einwink() { return einwink; }, kapitaen, get geher() { return geher; }, figur: pilot, get unterricht() { return unterricht; }, get spur() { return spur; }, angehalten: false, lerche, step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) bild(dt, i < n - 1); }, get flug() { return flug; }, rek, ap, maleRekorder, get pruefung() { return pruefung; }, HERAUSFORDERUNGEN, herausforderung: (id, sofort = true) => los(herausforderungVon(id), sofort), zeigePruefung };
if (inApp) empfang.nahStarten();      // in der App wartet das Spiel von Anfang an auf ein iPhone in der Nähe
if (KA.aufraeumen(localStorage)) menueSeite = 'karriere';      // die Seite wurde mitten in einem Job neu geladen: abrechnen und die Nachricht zeigen
maleMenue();
if (frage.has('herausforderung')) { const H = herausforderungVon(frage.get('herausforderung')); if (H) { menueSeite = 'herausforderungen'; los(H, frage.has('sofort')); } }
else if (frage.has('lektion')) { const l = LEKTIONEN.find(x => x.id === frage.get('lektion')); if (l) los(l); }
else if (frage.has('gefuehrt')) { const F = FLUEGE[frage.get('flug')] || GEF_RUNDE, nr = Math.max(0, F.schritte.findIndex(s => s.id === frage.get('gefuehrt'))); los({ gefuehrt: F, ab: nr }); }
else if (frage.has('ganz')) { if (MODI[frage.get('ganz')]) E.liste = frage.get('ganz'); los('ganz'); }
else if (frage.has('planer')) planer.auf();
else if (frage.has('ueberland')) {
  // ?ueberland=0…3 startet einen fertigen Ausflug gleich auf der Bahn, mit &park geparkt (ganzer Flug); &navi=leicht|mittel|selbst
  const a = AUSFLUEGE[+frage.get('ueberland')] || AUSFLUEGE[0];
  E.plan = { ids: [...a.punkte], hoehe: a.hoehe, sprit: 90 }; E.reiseStart = frage.has('park') ? 'park' : 'bahn'; if (frage.get('navi') in NAVI_STUFEN) E.navi = frage.get('navi');
  if (MODI[frage.get('liste')]) E.liste = frage.get('liste');
  los({ ...planer.plan(), nur: frage.get('ereignis') });
}
else if (frage.has('start')) { if (STARTS[frage.get('start')]) E.start = frage.get('start'); los(null); }
requestAnimationFrame(schleife);
