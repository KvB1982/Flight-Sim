// Flugsimulator – die Karriere (Konzept Stufe 7, ohne Grafik): Geld, Ruf, Nebenjobs am Schwarzen Brett, Lizenzen.
// Ablauf: Am Schwarzen Brett hängen vier Angebote von dem Platz, an dem dein Flugzeug gerade steht. Nach dem Flug kommt die Abrechnung
// (Lohn, Bonus, Sprit, Landegebühr), und am Zielplatz hängen neue Angebote. Mit Geld und Ruf macht man Lizenzen, und die bringen neue Jobs.
// Regeln: Man kann nie Schulden haben, und nichts, was man hat, wird einem wieder weggenommen. Alle Zahlen sind geschätzt (tools/karriere.mjs prüft sie).
//
// Ein neuer Job ist ein Eintrag in JOBS, eine neue Lizenz ein Eintrag in LIZENZEN.
import { PLAETZE, platzVon, ORTE, SEEN, hoechstesZwischen, NN, NM } from './region.js';
import { FT, literVoll, FLUGZEUGE } from './flugzeuge.js';
import { rechne, punktVon } from './navigation.js';
import { flugplan } from './flugplan.js';
import { routen } from './routen.js';
import { WETTER } from './atmosphaere.js';
import { BITTEN } from './auftraege.js';
import { LACKIERUNGEN, AUSBAUTEN, hatLack, hatAusbau } from './hangar.js';
import { KUNDEN, MEHR_JE_HERZ, kundeVon, herzen, herzDazu } from './kunden.js';

export const SPEICHER = 'flugsim.karriere.v1';
export const PREIS = { liter: 2.2, bruch: 150, bruchVersichert: 50, gebuehr: P => P.gross ? 35 : P.belag === 'gras' ? 5 : 12, bonus: 0.3, tagesAuftrag: 60, suche: 15 };
const START = { v: 1, geld: 120, ruf: 10, ort: 'lerchenfeld', lizenzen: {}, jobs: 0, je: {}, saat: 7, frei: true, brett: [], buch: [], lacke: {}, lack: 'werk', ausbau: {}, kunden: {}, laeuft: null, umlauf: null };
const klemme = (v, a, b) => Math.max(a, Math.min(b, v));

export function lade(speicher) { try { const k = JSON.parse(speicher.getItem(SPEICHER)); if (k && k.v && platzVon(k.ort)) return { ...START, ...k, lacke: { ...k.lacke }, ausbau: { ...k.ausbau }, kunden: { ...k.kunden } }; } catch (e) { /* neue Karriere */ } return { ...START, lizenzen: {}, je: {}, brett: [], buch: [], lacke: {}, ausbau: {}, kunden: {} }; }
export const merke = (speicher, K) => { try { speicher.setItem(SPEICHER, JSON.stringify(K)); } catch (e) { /* dann nur bis zum Schließen */ } return K; };
export const hat = (K, id) => !id || K.lizenzen[id] === 'da';

// ---------------------------------------------------------------- Die Jobs
// brauch = Lizenz (oder null), satz = Lohn im Vergleich zum Botenflug, art: 'hin' (zu einem anderen Platz) oder 'rund' (zurück zum Start)
// sonder = unterwegs ist etwas zu tun (js/sonderjobs.js), dazu = so viele Minuten dauert das, hoehe = so hoch mindestens (Fuß)
// texte = [Bild, Name, Text, Spruch auf dem Banner]: Darin wird {ziel} (Platz) oder {motiv} (Wegpunkt) eingesetzt. bitten = worauf es ankommen kann (auftraege.js)
export const JOBS = {
  bote: { name: 'Botenflug', brauch: null, satz: 1, art: 'hin', bitten: ['sanft', 'eilig', 'ruhig'], texte: [['📦', 'Ein Paket nach {ziel}', 'Klein, schwer, und auf der Rechnung steht „eilig“.'], ['🧀', 'Käse nach {ziel}', 'Vier Laibe Bergkäse. Bei Hitze wird es im Cockpit ungemütlich.'], ['🔧', 'Werkzeug nach {ziel}', 'Ein Mechaniker hat seinen Koffer hier vergessen.'],
    ['🌷', 'Blumen nach {ziel}', 'Zweihundert Tulpen für ein Fest. Geknickt will sie keiner.'], ['🩺', 'Laborproben nach {ziel}', 'Die Praxis braucht das Ergebnis noch heute.'], ['🐥', 'Küken nach {ziel}', 'Dreißig Stück, sehr laut und sehr empfindlich.']] },
  foto: { name: 'Fotoflug', brauch: null, satz: 1.05, art: 'rund', motive: 1, bitten: ['ruhig'], texte: [['📷', 'Luftbild: {motiv}', 'Die Gemeinde braucht ein neues Bild für ihre Webseite. Hinfliegen, genau darüber, zurück.'], ['🗺️', 'Kartenbild: {motiv}', 'Das Vermessungsamt will wissen, was sich verändert hat.']] },
  banner: { name: 'Bannerschlepp', sonder: 'banner', brauch: null, satz: 1.3, art: 'rund', motive: 1, dazu: 3, nurOrte: true, weit: [11, 32], bitten: ['sanft', 'schoen'], texte: [['🚩', 'Banner über {motiv}', 'Am Samstag ist Stadtfest, und alle sollen es wissen.', 'SAMSTAG IST STADTFEST!'], ['🍦', 'Eis-Werbung über {motiv}', 'Der Eisladen hat eine neue Sorte. Du bringst sie an den Himmel.', 'NEU: GURKENEIS!'],
    ['💌', 'Eine Liebeserklärung über {motiv}', 'Mehr als ein Satz passte nicht auf das Tuch.', 'LISA, WILLST DU MICH?'], ['🎪', 'Zirkus-Werbung über {motiv}', 'Die Seehunde sind schon da, die Zuschauer noch nicht.', 'ZIRKUS PIROLL IST DA!']] },
  springer: { name: 'Fallschirmspringer', sonder: 'springer', brauch: 'gaeste', satz: 1.5, art: 'rund', motive: 1, hoehe: 6500, nurOrte: true, weit: [24, 40], bitten: ['sanft', 'schoen', 'eilig'], texte: [['🪂', 'Springer über {motiv}', 'Vier Leute steigen ein, keiner steigt mit dir wieder aus.'], ['🎂', 'Geburtstagssprung bei {motiv}', 'Sie wird fünfzig und will endlich springen. Ihre drei Söhne müssen mit.'], ['🏆', 'Zielspringen bei {motiv}', 'Es ist ein Wettbewerb. Wer den Kreis trifft, gewinnt.']] },
  rundflug: { name: 'Rundflug mit Gästen', gast: true, brauch: 'gaeste', satz: 1.35, art: 'rund', motive: 2, bitten: ['ruhig', 'sanft'], texte: [['👨‍👩‍👧', 'Familienrundflug: {motiv}', 'Drei Gäste, ein Fotoapparat und viele Fragen.'], ['💍', 'Verlobungsflug: {motiv}', 'Er ist schrecklich nervös. Sie ahnt noch nichts.'], ['🎁', 'Geschenkflug: {motiv}', 'Der Gutschein lag unter dem Weihnachtsbaum.']] },
  reise: { name: 'Geschäftsreise', gast: true, brauch: 'bussard', satz: 1.5, art: 'hin', weit: [55, 175], flugzeug: 'bussard', nurAsphalt: true, bitten: ['ruhig', 'eilig', 'sanft'], texte: [['💼', 'Chefin nach {ziel}', 'Um drei beginnt ihre Sitzung. Mit der Bahn wäre sie zu spät.'], ['🎤', 'Eine Sängerin nach {ziel}', 'Sie singt sich auf dem Rücksitz schon einmal ein.'], ['🧑‍⚕️', 'Ein Ärzteteam nach {ziel}', 'Drei Leute, viel Gepäck und keine Zeit für den Stau.']] },
  charter: { name: 'Charterflug', gast: true, brauch: 'habicht', satz: 2.2, art: 'hin', weit: [75, 240], flugzeug: 'habicht', nurAsphalt: true, bitten: ['ruhig', 'eilig', 'sanft', 'schoen'], texte: [['⚽', 'Eine Fußballmannschaft nach {ziel}', 'Die halbe jedenfalls. Die andere Hälfte fährt Bus und ärgert sich.'], ['🎬', 'Filmteam nach {ziel}', 'Fünf Leute, neun Koffer und eine Kamera, die niemand außer ihnen anfassen darf.'], ['🏥', 'Spenderorgan nach {ziel}', 'Eine Kühlbox, ein Arzt, und in der Klinik läuft schon die Uhr.']] },
  linie: { name: 'Linienflug', gast: true, brauch: 'reiher', satz: 1.6, art: 'hin', weit: [85, 260], flugzeug: 'reiher', nurGross: true, vonGross: true, firma: true, hoehe: 8000, bitten: ['sanft', 'ruhig', 'eilig'], texte: [['🛫', 'Seeadler 214 nach {ziel}', '68 Fluggäste, ein Dackel und eine Torte auf Platz 4A.'], ['🛫', 'Seeadler 37 nach {ziel}', 'Der frühe Flug: Alle sind müde, und der Kaffee ist heiß.'],
    ['🛫', 'Seeadler 508 nach {ziel}', 'Eine Schulklasse sitzt hinten. Es wird gesungen.'], ['🛫', 'Seeadler 121 nach {ziel}', 'Ausgebucht. In {ziel} warten schon die nächsten.']] },
  jet: { name: 'Jetflug', gast: true, brauch: 'kranich', satz: 2.0, art: 'hin', weit: [110, 330], flugzeug: 'kranich', nurGross: true, vonGross: true, firma: true, hoehe: 11000, bitten: ['sanft', 'ruhig', 'eilig'], texte: [['🛩️', 'Alpenflug 1802 nach {ziel}', '174 Sitze, 171 besetzt. Drei haben den Wecker überhört.'], ['🛩️', 'Alpenflug 77 nach {ziel}', 'Ein Orchester an Bord. Die Kontrabässe haben eigene Plätze.'],
    ['🛩️', 'Alpenflug 440 nach {ziel}', 'Ferienbeginn. Hinten fragt schon jemand, wann wir da sind.'], ['🛩️', 'Alpenflug 963 nach {ziel}', 'Eine Hochzeitsgesellschaft. Das Kleid hängt in der Garderobe und darf nicht knittern.']] },
  nachtpost: { name: 'Nachtpost', brauch: 'nacht', satz: 1.6, art: 'hin', zeit: 'nacht', nurAsphalt: true, bitten: ['eilig', 'sanft'], texte: [['🌙', 'Nachtpost nach {ziel}', 'Morgen früh um sechs muss alles sortiert sein.'], ['🗞️', 'Die Morgenzeitung nach {ziel}', 'Druckfrisch und noch warm.']] },
  kurier: { name: 'Schlechtwetter-Kurier', brauch: 'instrumente', satz: 2.1, art: 'hin', wetter: 'tief', nurGross: true, bitten: ['schoen', 'sanft'], texte: [['🌧️', 'Eilkurier nach {ziel}', 'Bei diesem Wetter fliegt sonst niemand. Du landest mit dem ILS.'], ['🏥', 'Medizin nach {ziel}', 'Die Wolken hängen tief, aber die Klinik wartet.']] }
};

// ---------------------------------------------------------------- Die Lizenzen
// wenn = Bedingungen { text, ist(K), soll }, kosten = Prüfungsgebühr (einmal, auch wenn man die Prüfung wiederholt)
// pruefung = ein Flug wie ein Job, oder { aufgabe: Kennung einer Herausforderung, sterne }
const brauchtLizenz = (id, name) => ({ text: `Lizenz „${name}“`, lizenz: id, ist: K => hat(K, id) ? 1 : 0, soll: 1 });
export const LIZENZEN = [
  { id: 'gaeste', bild: '👨‍👩‍👧', name: 'Gäste mitnehmen', kosten: 150, text: 'Mit Menschen an Bord fliegt man anders: ruhig und vorsichtig.', bringt: 'Rundflüge mit Gästen',
    wenn: [{ text: 'Drei Jobs erledigt', ist: K => K.jobs, soll: 3 }],
    pruefung: { typ: 'pruefung', bild: '📋', name: 'Prüfflug mit Gästen', text: 'Der Prüfer spielt den Fluggast. Er mag keine steilen Kurven.', punkte: ['lerchenfeld', 's:Starnberger See', 'koenigsdorf'], hoehe: 4000, bitte: 'ruhig' } },
  { id: 'bussard', bild: '🛩️', name: 'Bussard 36', kosten: 600, text: 'Vierzig Knoten schneller als die Lerche, und die Räder klappen ein. Wer sie vor der Landung vergisst, landet auf dem Bauch.', bringt: 'Geschäftsreisen mit dem Bussard 36, der Bussard auch im freien Flug',
    wenn: [brauchtLizenz('gaeste', 'Gäste mitnehmen'), { text: 'Ruf 20', ist: K => K.ruf, soll: 20 }],
    pruefung: { typ: 'pruefung', bild: '📋', name: 'Einweisung auf den Bussard 36', text: 'Nach Memmingen und dabei alles ausprobieren: Räder rein, Räder raus, schnell reisen, langsam landen.', punkte: ['lerchenfeld', 'o:Landsberg', 'memmingen'], hoehe: 4500, bitte: 'sanft', flugzeug: 'bussard' } },
  { id: 'nacht', bild: '🌙', name: 'Nachtflug', kosten: 400, text: 'Nachts siehst du nur Lichter. Instrumente und Karte müssen sitzen.', bringt: 'Nachtpost, besser bezahlt',
    wenn: [brauchtLizenz('gaeste', 'Gäste mitnehmen'), { text: 'Ruf 25', ist: K => K.ruf, soll: 25 }],
    pruefung: { typ: 'pruefung', bild: '📋', name: 'Prüfflug bei Nacht', text: 'Von Lerchenfeld nach Augsburg, im Dunkeln.', punkte: ['lerchenfeld', 'augsburg'], hoehe: 4000, bitte: 'sanft', zeit: 'nacht' } },
  { id: 'instrumente', bild: '📡', name: 'Instrumentenflug', kosten: 900, text: 'Landen, wenn man die Bahn erst im letzten Moment sieht.', bringt: 'Kurierflüge bei schlechtem Wetter, doppelt bezahlt',
    wenn: [brauchtLizenz('nacht', 'Nachtflug'), { text: 'Ruf 40', ist: K => K.ruf, soll: 40 }], pruefung: { aufgabe: 'ilsnuernberg', sterne: 2, name: 'Prüfung: ILS bis zum Minimum' } },
  { id: 'habicht', bild: '🛫', name: 'Berufspilot: Habicht 58', kosten: 1500, text: 'Zwei Motoren, sechs Plätze. Geprüft wird, was jeder Berufspilot können muss: landen, wenn einer davon stehen bleibt.', bringt: 'Charterflüge mit dem zweimotorigen Habicht 58, der Habicht auch im freien Flug',
    wenn: [brauchtLizenz('bussard', 'Bussard 36'), brauchtLizenz('instrumente', 'Instrumentenflug'), { text: 'Ruf 50', ist: K => K.ruf, soll: 50 }], pruefung: { aufgabe: 'einmotorig', sterne: 2, name: 'Prüfung: Mit einem Motor' } },
  { id: 'reiher', bild: '✈️', name: 'Verkehrspilot: Reiher 72', kosten: 2500, text: 'Zwanzig Tonnen, zwei Turbinen, 72 Sitze. Die Fluggesellschaft Seeadler sucht Erste Offiziere.', bringt: 'Linienflüge von den großen Flughäfen aus. Sprit und Gebühren zahlt die Fluggesellschaft, der Reiher 72 auch im freien Flug',
    wenn: [brauchtLizenz('habicht', 'Berufspilot: Habicht 58'), { text: 'Ruf 60', ist: K => K.ruf, soll: 60 }],
    pruefung: { typ: 'pruefung', bild: '📋', name: 'Einweisung auf den Reiher 72', text: 'Von München nach Stuttgart, noch ohne Fluggäste. Alles dauert länger als gewohnt: früh sinken, früh langsam werden.', punkte: ['muenchen', 'o:Augsburg', 'stuttgart'], hoehe: 9000, bitte: 'sanft', flugzeug: 'reiher' } },
  { id: 'kranich', bild: '🛩️', name: 'Jetpilot: Kranich 320', kosten: 4000, text: 'Sechzig Tonnen, zwei Düsen, 250 Knoten. Der Flugcomputer fliegt den Plan, und mit dem ILS landet der Jet sogar selbst.', bringt: 'Jetflüge und ganze Dienste mit dem Kranich 320 bei der Alpenflug, der Kranich auch im freien Flug',
    wenn: [brauchtLizenz('reiher', 'Verkehrspilot: Reiher 72'), { text: 'Fünf Linienflüge', ist: K => (K.je.linie || 0) + (K.je.umlauf || 0), soll: 5 }, { text: 'Ruf 70', ist: K => K.ruf, soll: 70 }],
    pruefung: { typ: 'pruefung', bild: '📋', name: 'Einweisung auf den Kranich 320', text: 'Von München nach Stuttgart, ohne Fluggäste. Starte von Hand, dann probier den Flugcomputer aus. Landen darfst du selbst oder zusehen.', punkte: ['muenchen', 'o:Augsburg', 'stuttgart'], hoehe: 12000, bitte: 'sanft', flugzeug: 'kranich' } },
  // Die letzte Prüfung: kommando = diese Lagen aus js/kommandant.js kommen der Reihe nach. Bestanden wird mit guten Entscheidungen und einer heilen Landung
  { id: 'kapitaen', bild: '👨‍✈️', name: 'Kapitän', kosten: 5000, text: 'Fliegen kannst du längst. Jetzt geht es darum, was du tust, wenn etwas nicht nach Plan läuft.', bringt: 'Den linken Sitz und vier Streifen. Auf dem Kranich entscheidest ab jetzt du, neben dir sitzt ein Erster Offizier, und das Gehalt ist um die Hälfte höher',
    wenn: [brauchtLizenz('kranich', 'Jetpilot: Kranich 320'), { text: 'Fünf Flüge mit dem Kranich 320', ist: K => (K.je.jet || 0) + (K.je.jetdienst || 0), soll: 5 }, { text: 'Ruf 85', ist: K => K.ruf, soll: 85 }],
    pruefung: { typ: 'pruefung', bild: '📋', name: 'Ein Tag, an dem alles schiefgeht', text: 'Von Friedrichshafen nach Nürnberg. So steht es jedenfalls im Plan.', punkte: ['friedrichshafen', 'nuernberg'], hoehe: 12000, bitte: 'sanft', flugzeug: 'kranich', wetter: 'wolken', zeit: 'abend', kommando: ['anschluss', 'eis', 'gewitter', 'offizier', 'triebwerk'] } }
];
export const KAPITAEN_MEHR = 1.5;      // so viel mehr verdient ein Kapitän auf dem Kranich
export const lizenzVon = id => LIZENZEN.find(L => L.id === id);
export const kannAnmelden = (K, L) => !K.lizenzen[L.id] && L.wenn.every(b => b.ist(K) >= b.soll) && K.geld >= L.kosten;
const bucht = (K, text, betrag) => { const vor = K.geld; K.geld = Math.max(0, Math.round(K.geld + betrag)); K.buch.unshift({ text, betrag: K.geld - vor }); K.buch.length = Math.min(K.buch.length, 40); return K.geld - vor; };
// Zur Prüfung anmelden: Die Gebühr zahlt man einmal, wiederholen darf man so oft man will
export function anmelden(K, id) { const L = lizenzVon(id); if (!L || !kannAnmelden(K, L)) return false; bucht(K, 'Prüfungsgebühr ' + L.name, -L.kosten); K.lizenzen[id] = 'angemeldet'; return true; }
export function bestanden(K, id) { if (K.lizenzen[id] !== 'angemeldet') return false; K.lizenzen[id] = 'da'; K.ruf = klemme(K.ruf + 5, 0, 100); K.buch.unshift({ text: 'Neue Lizenz: ' + lizenzVon(id).name, betrag: 0 }); neuesBrett(K); return true; }

// ---------------------------------------------------------------- Der Hangar (Angebot und Preise: js/hangar.js)
// Eine Lackierung kaufen oder, wenn man sie schon hat, umlackieren (kostet dann nichts). Zurück: hat es geklappt?
export function lackiere(K, id) {
  const L = LACKIERUNGEN.find(x => x.id === id); if (!L) return false;
  if (!hatLack(K, id)) { if (K.geld < L.preis) return false; bucht(K, 'Neue Lackierung: ' + L.name, -L.preis); K.lacke[id] = 1; }
  K.lack = id; return true;
}
export function baueAus(K, id) {
  const A = AUSBAUTEN.find(x => x.id === id); if (!A || hatAusbau(K, id) || K.geld < A.preis) return false;
  bucht(K, A.name, -A.preis); K.ausbau[id] = 1; if (id === 'anzeige' || id === 'sitze') neuesBrett(K); return true;      // die neuen Angebote rechnen gleich damit
}

// ---------------------------------------------------------------- Das Schwarze Brett
const wuerfel = saat => () => { saat = (saat * 1664525 + 1013904223) % 4294967296; return saat / 4294967296; };
const nimm = (liste, w) => liste[Math.floor(w() * liste.length)];
const MILD = ['ruhig', 'ruhig', 'leicht', 'seite'];
const istZiel = (P, T, K) => (!T.nurAsphalt || P.belag !== 'gras') && (!T.nurGross || P.gross) && (!T.flugzeug || P.lang >= (FLUGZEUGE[T.flugzeug].bahnMin || 0)) && (!P.tal || (K.ruf >= 50 && !T.wetter && !T.zeit));
// Den Plan fertig machen: Höhe über allen Bergen, und zu kurz zum Steigen darf die Strecke auch nicht sein. null = geht nicht
function planFuer(ids, wetter, flugzeug, mindestens = 4000) {
  const punkte = ids.map(punktVon), hoehe = Math.max(mindestens, rechne({ punkte, hoehe: 4000, sprit: Infinity, flugzeug }).mindest); if (hoehe > (flugzeug === 'kranich' ? 20000 : flugzeug === 'reiher' ? 13000 : 9000)) return null;
  const plan = { punkte, hoehe, sprit: Infinity, flugzeug }, R = rechne(plan, WETTER[wetter]); if (!R.ok || R.noetig > 0.86 * literVoll(flugzeug)) return null;
  const F = flugplan(plan, WETTER[wetter]); return !F.stuecke.length || F.gekuerzt ? null : { hoehe, R };
}
// kunde = ein Stammkunde (js/kunden.js) oder null
export function baueJob(K, typ, w, kunde = null) {
  const T = JOBS[typ], S = platzVon(K.ort), wetter = T.wetter || nimm(T.zeit ? ['ruhig', 'leicht'] : MILD, w); let ids, wo; if (T.vonGross && (!S.gross || S.lang < (FLUGZEUGE[T.flugzeug].bahnMin || 0))) return null;      // Linienflüge gibt es nur an den großen Flughäfen
  if (T.art === 'hin') {
    const ziele = PLAETZE.filter(P => { const d = Math.hypot(P.mx - S.mx, P.mz - S.mz) / 1000; const [von, bis] = T.weit || [18, S.id === 'nuernberg' ? 170 : 115]; return P !== S && d > von && d < bis && istZiel(P, T, K); }); if (!ziele.length) return null;      // Nürnberg liegt weit draußen
    // nahe Plätze kommen öfter dran als ferne
    const Z = ziele.map(P => [w() * (30 + Math.hypot(P.mx - S.mx, P.mz - S.mz) / 1000), P]).sort((a, b) => a[0] - b[0])[0][1];
    const wege = routen(S.id, Z.id, 4000, WETTER[wetter]); ids = [...(nimm(wege.filter(r => r.ids.length < 5), w) || wege[0]).ids]; wo = { ziel: Z.name };
  } else {
    const da = [...ORTE.filter(o => !T.nurOrte || o.name !== 'München').map(o => ({ id: 'o:' + o.name, ...o })), ...(T.nurOrte ? [] : SEEN).map(s => ({ id: 's:' + s.name, ...s }))].filter(p => { const d = Math.hypot(p.x - S.mx, p.z - S.mz) / 1000, [von, bis] = T.weit || [11, 34]; return d > von && d < bis && (hoechstesZwischen(S.mx, S.mz, p.x, p.z) + NN) / FT < 4500; });
    if (da.length < T.motive) return null; const a = nimm(da, w), b = T.motive > 1 ? nimm(da.filter(p => Math.hypot(p.x - a.x, p.z - a.z) > 8000 && Math.hypot(p.x - a.x, p.z - a.z) < 35000), w) : null; if (T.motive > 1 && !b) return null;
    ids = [S.id, a.id, ...(b ? [b.id] : []), S.id]; wo = { motiv: a.name + (b ? ' und ' + b.name : '') };
  }
  const P = planFuer(ids, wetter, T.flugzeug, T.hoehe); if (!P) return null;
  const T1 = nimm(T.texte, w), n = kunde ? herzen(K, kunde.id) : 0, [bild, name, text, spruch] = kunde ? [kunde.bild, kunde.jobs[typ][0], n ? kunde.saetze[n - 1] : `${kunde.name} fragt zum ersten Mal an.`, kunde.jobs[typ][1]] : T1, fuell = t => t.replace('{ziel}', wo.ziel).replace('{motiv}', wo.motiv);
  return { typ, bild, name: fuell(name), text: fuell(text), punkte: ids, hoehe: P.hoehe, bitte: nimm(T.bitten, w), wetter, zeit: T.zeit || 'tag', ...(T.flugzeug ? { flugzeug: T.flugzeug } : {}), ...(T.sonder ? { sonder: T.sonder } : {}), ...(spruch ? { spruch } : {}), ...(kunde ? { kunde: kunde.id } : {}), min: Math.round(P.R.zeit) + (T.dazu || 0), nm: Math.round(P.R.weit), lohn: Math.round((25 + 2.6 * P.R.weit) * T.satz * (T.gast && hatAusbau(K, 'sitze') ? 1.15 : 1) * (typ === 'jet' && hat(K, 'kapitaen') ? KAPITAEN_MEHR : 1) * (1 + n * MEHR_JE_HERZ) * (1 + K.ruf / 200) / 5) * 5 };
}
// Vier neue Angebote (mit der Anzeige in der Zeitung fünf). Von jeder Art, die man fliegen darf, hängt möglichst eins da; ein Botenflug ist immer dabei
export function neuesBrett(K) {
  const w = wuerfel(K.saat = (K.saat * 31 + 17) % 1000003), arten = Object.keys(JOBS).filter(t => hat(K, JOBS[t].brauch)), brett = [], platz = hatAusbau(K, 'anzeige') ? 5 : 4;
  // Nach dem Botenflug kommt einer der gut bezahlten Jobs, danach alles bunt gemischt
  const misch = l => l.map(t => [w(), t]).sort((a, b) => a[0] - b[0]).map(q => q[1]), rest = arten.filter(t => t !== 'bote'), teuer = misch(rest.filter(t => ['linie', 'jet', 'reise', 'charter', 'nachtpost', 'kurier'].includes(t))).slice(0, 1);
  const linie = ['jet', 'linie'].filter(t => arten.includes(t));      // wer den Reiher fliegen darf, findet an jedem großen Flughafen einen Linienflug
  const reihe = ['bote', ...linie, ...teuer.filter(t => !linie.includes(t)), ...misch(rest.filter(t => !teuer.includes(t) && t !== 'jet')), ...Array.from({ length: 24 }, () => nimm(arten, w))];
  // Etwa jedes zweite Angebot kommt von einem Stammkunden, jeder hat höchstens eins
  const wer = t => { const wahl = KUNDEN.filter(k => k.jobs[t] && !brett.some(b => b.kunde === k.id)), zahl = w(); return wahl.length && zahl < 0.5 ? wahl[Math.floor(zahl * 2 * wahl.length)] : null; };
  for (const t of reihe) { if (brett.length >= platz) break; for (let i = 0; i < 4; i++) { const k = wer(t), j = baueJob(K, t, w, k); if (j && !brett.some(b => b.name === j.name || b.punkte.join() === j.punkte.join())) { brett.push(j); break; } } }
  K.brett = brett; return K;
}

// Andere Angebote suchen: einmal je Flug umsonst, danach kostet jedes Herumtelefonieren etwas (sonst würfelt man, bis der beste Job dahängt).
// Wer das Geld nicht hat, bekommt keine neuen; ein Botenflug hängt immer da. Zurück: hat es geklappt?
export const suchPreis = K => K.frei !== false ? 0 : PREIS.suche;
export function andereAngebote(K) { const p = suchPreis(K); if (K.geld < p) return false; if (p) bucht(K, 'Andere Angebote gesucht', -p); K.frei = false; neuesBrett(K); return true; }
// Einen Job in der Luft abbrechen: verflogener Sprit und ein Punkt Ruf (bei einer Prüfung nur der Sprit). K.nachricht steht einmal auf der Karriere-Seite.
const FIRMA = job => job.typ === 'linie' || job.flugzeug === 'reiher' || job.flugzeug === 'kranich';      // Sprit und Gebühren zahlt die Fluggesellschaft
export function brichAb(K, job, liter, neuGeladen) {
  if (FIRMA(job)) liter = 0;
  // Im Umlauf kostet Umkehren vor allem Zeit: Der Flug bleibt im Dienstplan, die Uhr ist aber weitergelaufen
  if (job.typ === 'umlauf' && K.umlauf) { K.laeuft = null; K.umlauf.uhr += 20; K.nachricht = `„${job.name}“ ${neuGeladen ? 'wurde mitten im Flug beendet' : 'abgebrochen'}. Das kostet 20 Minuten. Der Flug steht noch in deinem Dienstplan.`; return K; }
  K.laeuft = null;
  const s = liter > 0.5 ? bucht(K, `Abgebrochen: ${job.name}, ${Math.round(liter)} Liter Sprit`, -Math.round(liter * PREIS.liter)) : 0, vor = K.ruf; if (job.typ !== 'pruefung') K.ruf = klemme(K.ruf - 1, 0, 100);
  K.nachricht = `„${job.name}“ ${neuGeladen ? 'wurde mitten im Flug beendet' : 'abgebrochen'}. Sprit: ${-s} €${K.ruf < vor ? ', Ruf: −1' : ''}. Der Job hängt noch am Brett.`; return K;
}

// Damit man dem nicht durch Neuladen der Seite entkommt: Solange ein Job in der Luft ist, steht er im Stand (laeuft). Beim nächsten Start räumt aufraeumen auf.
export const inDerLuft = (K, job, liter) => { K.laeuft = { name: job.name, typ: job.typ, ...(job.flugzeug ? { flugzeug: job.flugzeug } : {}), liter: Math.round(liter * 10) / 10 }; return K; };
export function aufraeumen(speicher) { const K = lade(speicher); if (!K.laeuft) return false; brichAb(K, K.laeuft, K.laeuft.liter, true); merke(speicher, K); return true; }

// ---------------------------------------------------------------- Für den Dienstplan (js/umlauf.js)
// Einen Linienflug von Platz a nach Platz b planen, mit der ersten Route, die geht. null = keine
export function baueFlug(a, b, wetter, zeit, art = 'reiher') {
  const hoch = art === 'kranich' ? 11000 : 8000;
  for (const r of routen(a, b, hoch, WETTER[wetter])) { const P = r.ids.length < 5 && planFuer(r.ids, wetter, art, hoch); if (P) return { punkte: r.ids, hoehe: P.hoehe, wetter, zeit, min: Math.round(P.R.zeit), nm: Math.round(P.R.weit) }; }
  return null;
}
export const merkeLohn = (K, text, betrag) => bucht(K, text, betrag);

// ---------------------------------------------------------------- Die Abrechnung nach dem Flug
// r = Ergebnis der Reise (ueberland.js), bitteOk = Bitte erfüllt?, gelandetIn = Kennung des Platzes, an dem das Flugzeug jetzt steht (oder null)
// Zurück: { zeilen: [{ text, betrag }], ruf (Veränderung), geschafft, lizenz }
export function rechneAb(K, job, r, bitteOk, gelandetIn) {
  K.laeuft = null;
  const zeilen = [], bu = (text, betrag) => zeilen.push({ text, betrag: bucht(K, text, betrag) }), Z = platzVon(job.punkte[job.punkte.length - 1]), motive = job.typ === 'foto' || job.typ === 'rundflug' || !!job.sonder;
  const gesehen = !motive || r.motive, da = r.amZiel && !r.gesprungen && gesehen, ex = job.typ === 'pruefung'; let ruf = 0, lizenz = null;
  if (da && !ex) { bu(job.name, job.lohn); if (bitteOk) bu(`Bonus: ${BITTEN[job.bitte].kurz}`, Math.round(job.lohn * PREIS.bonus / 5) * 5); }
  const firma = FIRMA(job);
  if (r.liter > 0.5 && !firma) bu(`${Math.round(r.liter)} Liter Sprit`, -Math.round(r.liter * PREIS.liter));
  if (gelandetIn && !firma) bu(`Landegebühr ${platzVon(gelandetIn).name}`, -Math.ceil(PREIS.gebuehr(platzVon(gelandetIn)) * (hatAusbau(K, 'karte') ? 0.5 : 1)));
  if (r.bruch && !firma) bu('Werkstatt: dein Anteil', -(hatAusbau(K, 'schutz') ? PREIS.bruchVersichert : PREIS.bruch));
  if (da) { ruf = 1 + (r.landung >= 4 ? 1 : 0) + (bitteOk ? 1 : 0); if (!ex) { K.jobs++; K.je[job.typ] = (K.je[job.typ] || 0) + 1; if (r.kommando !== undefined) K.je.kapitaen = (K.je.kapitaen || 0) + 1; } } else ruf = r.bruch ? -3 : r.gesprungen ? 0 : -1;
  if (ex && da && (job.kommando ? r.kommando && r.kommando.ok && r.kommando.alle && r.landung >= 2 : r.sterne >= 3 && bitteOk)) lizenz = job.lizenz;
  // Als Kapitän zählt auch, was du unterwegs entschieden hast (r.kommando = urteil aus js/kommandant.js, null = es war nichts zu entscheiden)
  if (da && !ex && r.kommando) { if (r.kommando.ok) { bu('Bonus: gut entschieden', Math.round(job.lohn * 0.2 / 5) * 5); ruf++; } else if (!r.kommando.p) ruf--; }
  // Ein Stammkunde ist zufrieden, wenn auch seine Bitte erfüllt ist
  const herz = da && bitteOk && job.kunde ? herzDazu(K, job.kunde) : null; if (herz && herz.geschenk) bu(`Geschenk von: ${kundeVon(job.kunde).name}`, herz.geschenk);
  const vor = K.ruf; K.ruf = klemme(K.ruf + ruf, 0, 100);
  if (gelandetIn) K.ort = gelandetIn; K.frei = true; neuesBrett(K); if (lizenz && !bestanden(K, lizenz)) lizenz = null;
  return { zeilen, ruf: K.ruf - vor, geschafft: da, lizenz, herz, warum: da ? '' : r.gesprungen ? 'Du bist im Flug gesprungen, deshalb gibt es keinen Lohn.' : r.amZiel && !gesehen ? job.sonder ? 'Unterwegs hat es nicht geklappt, deshalb gibt es keinen Lohn.' : 'Du warst nicht über dem Motiv, deshalb gibt es keinen Lohn.' : `Nicht in ${Z.name} angekommen, deshalb gibt es keinen Lohn.` };
}
