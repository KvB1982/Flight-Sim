// Flugsimulator – der geführte Flug von A nach B: mit Jule von Lerchenfeld über den Starnberger See nach Königsdorf (Konzept Abschnitt 17).
// Ohne Grafik. Hier stehen nur die Schritte; wie ein Schritt aussieht und abläuft, steht in js/gefuehrt.js.
// Dazu gibt es hier drei Dinge mehr: reise = { bein, funk, min } sagt, wo im Flugplan man ist, wenn man einen Schritt einzeln übt
// (zu welchem Punkt es geht, welcher Funkspruch kommt, was die Stoppuhr zeigt), karte: true klappt beim Erklären die Karte auf,
// und funk: true heißt, dass in diesem Schritt gefunkt wird (sonst schweigt der Funk-Kasten).
// z.reise ist der Überlandflug (js/ueberland.js) mit Navi und Funk. Höhen stehen über dem Meer, so wie es der Höhenmesser zeigt.
import { KN, FT, GRAD } from './flugzeuge.js';
import { punktVon } from './navigation.js';
import { platzVon, bahnLage, NN } from './region.js';
import { flugplan } from './flugplan.js';
import { kn, roll, kursFehlt, R, T, zuLangsam, zuSchnell, zuSchraeg, verpasst } from './gefuehrthilfe.js';

export const PLAN = { ids: ['lerchenfeld', 's:Starnberger See', 'koenigsdorf'], hoehe: 4000, sprit: 90 };
export const planVon = P => ({ punkte: P.ids.map(punktVon), hoehe: P.hoehe, sprit: P.sprit, ...(P.flugzeug ? { flugzeug: P.flugzeug } : {}) });
const RUHIG = { aus: 0, kn: 0 }, Z = platzVon('koenigsdorf'), SEE = punktVon('s:Starnberger See');
const F = flugplan(planVon(PLAN), RUHIG), AN = F.anflug, teil = art => AN.teile.find(t => t.art === art);
const E = teil('einflug').a, B = teil('quer').a, EIN = teil('zufahrt').a;      // Einflugpunkt, Ende des Gegenanflugs, Anfang der Zufahrt
export const meer = f => (f.p[1] + NN) / FT;                                     // Fuß über dem Meer
const y = fuss => fuss * FT - NN, zehn = v => R(v / 10) * 10, weit = (f, p) => Math.hypot(f.p[0] - p[0], f.p[2] - p[1]);
const bahn = f => bahnLage(Z, 0, f.p[0], f.p[2]);                                // laengs = Meter hinter dem Bahnanfang, quer = Meter rechts der Mitte
const gleit = m => Z.hoehe + (m + Z.zielpunkt) * Math.tan(3 * GRAD) + 1.1;       // so hoch ist der Gleitweg m Meter vor der Bahn
const linie = m => { const l = Math.hypot(SEE.x, SEE.z - 500); return { x: SEE.x * m / l, z: 500 + (SEE.z - 500) * m / l }; };      // m Meter vom Start auf dem Weg zum See
const nachK = m => { const dx = Z.mx - SEE.x, dz = Z.mz - SEE.z, l = Math.hypot(dx, dz); return { x: SEE.x + dx * m / l, z: SEE.z + dz * m / l }; };
const REISE = { tempo: 107 * KN, trimm: -0.62, gas: 0.8, nick: 1 * GRAD };      // ruhiger Reiseflug mit 100 Knoten auf der Uhr
const kursText = f => R((f.kurs / GRAD + 360) % 360);
const falscherKurs = (f, soll) => ({ war: `Unser Kurs ist ${kursText(f)} statt ${soll} Grad.`, besser: 'Der Kurs ist weggelaufen.', wie: 'Gleich kleine Fehler mit wenig Schräglage aus: 10 Grad schräg, kurz warten, wieder gerade stellen.', woran: 'Richtig ist es, wenn der rosa Pfeil oben rechts genau nach oben zeigt.' });
const zuHoch = f => ({ war: `Wir sind ${zehn(meer(f))} Fuß hoch.`, besser: 'Wir sind höher als geplant.', wie: 'Nimm etwas Gas weg und halte die Nase ruhig. Dann sinkt das Flugzeug von allein.', woran: 'Richtig ist es, wenn die Höhe zu der Zahl im Planzettel passt.' });
const zuTief = f => ({ war: `Wir sind nur ${zehn(meer(f))} Fuß hoch.`, besser: 'Wir sind tiefer als geplant.', wie: 'Gib etwas mehr Gas und heb die Nase ein kleines Stück.', woran: 'Richtig ist es, wenn die Höhe zu der Zahl im Planzettel passt. Höhe ist Sicherheit.' });
const FUNK_TIPP = ['Tippe die grüne Antwort an oder drück ihre Zahl.', 'Tippe die grüne Antwort an.'];
const funkOffen = verpasst('Der Funkspruch ist noch offen.', 'Tippe die grüne Antwort an. Danach liest du die Bahn noch einmal zurück.', 'Richtig ist es, wenn der Flugleiter antwortet und der Kasten zugeht.');

// Die helle Straße in der Luft für das letzte Stück: vom Beginn des Anflugs bis zum Aufsetzpunkt, Ecken rund (400 m Halbmesser).
// Punkte wie bei platzrunde() in platz.js: { x, y, z, s, teil }, dazu b = Höhe des Bodens am Platz
export function anflugStrasse() {
  const ecken = [{ p: EIN, h: AN.teile[0].h0 }, ...AN.teile.map(t => ({ p: t.b, h: t.h1 }))], roh = [], RAD = 400;
  const strecke = (a, b, ha, hb) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, R(l / 25)); for (let i = 0; i < n; i++) roh.push({ x: a[0] + (b[0] - a[0]) * i / n, z: a[1] + (b[1] - a[1]) * i / n, h: ha + (hb - ha) * i / n }); };
  let von = ecken[0].p, hVon = ecken[0].h;
  for (let i = 1; i < ecken.length; i++) {
    const e = ecken[i], a = ecken[i - 1].p, n = ecken[i + 1], l = Math.hypot(e.p[0] - a[0], e.p[1] - a[1]), u = [(e.p[0] - a[0]) / l, (e.p[1] - a[1]) / l];
    if (!n) { strecke(von, e.p, hVon, e.h); roh.push({ x: e.p[0], z: e.p[1], h: e.h }); break; }
    const l2 = Math.hypot(n.p[0] - e.p[0], n.p[1] - e.p[1]), v = [(n.p[0] - e.p[0]) / l2, (n.p[1] - e.p[1]) / l2], dreh = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1])));
    const t = Math.min(RAD * Math.tan(dreh / 2), l * 0.48, l2 * 0.48), p0 = [e.p[0] - u[0] * t, e.p[1] - u[1] * t], p1 = [e.p[0] + v[0] * t, e.p[1] + v[1] * t];
    strecke(von, p0, hVon, e.h);
    if (dreh > 0.02) for (let k = 0; k < 14; k++) { const w = k / 14, q = 1 - w; roh.push({ x: q * q * p0[0] + 2 * q * w * e.p[0] + w * w * p1[0], z: q * q * p0[1] + 2 * q * w * e.p[1] + w * w * p1[1], h: e.h }); }      // weiche Kurve um die Ecke
    von = p1; hVon = e.h;
  }
  let s = 0; roh.forEach((p, i) => { if (i) s += Math.hypot(p.x - roh[i - 1].x, p.z - roh[i - 1].z); p.s = s; p.y = y(p.h); p.b = Z.hoehe; });
  return roh;
}

export const FLUG = {
  id: 'koenigsdorf', name: 'Geführter Flug nach Königsdorf', geschafft: 'Geschafft: dein erster Flug zu einem anderen Platz!', weg: 'koenigsdorf', plan: PLAN,
  knoepfe: { voll: 'Ganzer Flug mit Jule', kurz: 'Noch einmal, kürzer erklärt', ohne: 'Der Flug ohne Halt' },
  schritte: [
    { id: 'zettel', phase: 'Der Plan', blick: ['plan'], was: 'Heute fliegen wir zu einem anderen Flugplatz: über den Starnberger See nach Königsdorf.', lesen: 'Das ist unser Planzettel. Oben steht, was jetzt gilt: Höhe, Kurs und Tempo. Darunter stehen die nächsten Stellen mit Zeit und Entfernung.',
      warum: 'Vor dem Start ist Zeit zum Nachdenken. In der Luft muss man den Plan nur noch ablesen.', mehr: 'Kurs 143 heißt: fast nach Südosten. 0 ist Norden, 90 Osten, 180 Süden und 270 Westen.' },
    { id: 'karte', phase: 'Der Plan', karte: true, blick: ['karte'], was: 'Und das ist die Karte dazu.', lesen: 'Die blaue Linie ist unser Abflug: geradeaus steigen, dann rechts herum zum See.',
      warum: 'Auf der Karte siehst du vorher, woran du vorbeikommst: an einem großen See kann man sich kaum verfliegen.', mehr: 'Die Karte kannst du im Flug jederzeit selbst aufklappen, am Computer mit der Taste M.' },
    { id: 'funk1', funk: true, phase: 'Der Funk', blick: ['funk'], was: 'Bevor wir starten, melden wir uns beim Flugleiter.', lesen: 'Im Funk-Kasten stehen drei Antworten. Die richtige ist heute grün.', warum: 'Man sagt immer in derselben Reihenfolge: wen man ruft, wer man ist, wo man ist und was man vorhat. So versteht es jeder sofort.',
      mehr: 'Unser Kennzeichen heißt D-ELRC. Am Funk sagt man für jeden Buchstaben ein ganzes Wort, damit man B und D nicht verwechselt.',
      auftrag: 'Tippe die grüne Antwort an. Der Flugleiter nennt dir Bahn und Luftdruck, und beides liest du genau zurück.', ziel: 'Funken: die grünen Antworten', tipp: FUNK_TIPP,
      fertig: (f, z) => z.reise.funk.nr >= 1, zeit: 180, pruefe: (f, z) => z.verfehlt ? funkOffen : null, lob: () => 'Richtig zurückgelesen. So weiß der Flugleiter, dass du ihn verstanden hast.', lage: { z: 40, kurs: 0, trimm: -0.35 }, reise: {} },
    { id: 'start', phase: 'Start', blick: ['gas', 'fahrt'], was: 'Der Start geht wie in der Platzrunde.', lesen: 'Vollgas, auf der Mittellinie bleiben, bei 55 Knoten sanft ziehen, mit 75 Knoten steigen.', warum: 'Wir steigen erst geradeaus. Tief über dem Platz dreht man nicht ab.',
      auftrag: 'Starte und steig geradeaus, bis der Höhenmesser 2800 Fuß zeigt. Das sind 500 Fuß über unserem Platz.', ziel: 'Starten, geradeaus steigen bis 2800 ft', tipp: ['Taste W: Vollgas. Bei 55 kn sanft ↓.', 'Gashebel ganz nach oben. Bei 55 kn den Knüppel sanft nach unten ziehen.'],
      fertig: f => meer(f) > 2800, zeit: 150, pruefe: (f, z) => z.verfehlt ? verpasst('Wir sind noch nicht auf 2800 Fuß.', 'Vollgas, bei 55 Knoten die Nase heben und mit 75 Knoten steigen.', 'Richtig ist es, wenn die Höhe immer weiter klettert.') : z.endV < 62 ? zuLangsam(z.endV, 75) : z.endV > 95 ? zuSchnell(z.endV, 75) : null,
      lob: f => `Guter Start, ${R(kn(f))} Knoten im Steigflug.`, lage: { z: 40, kurs: 0, trimm: -0.35 }, reise: { funk: 1 } },
    { id: 'abdrehen', phase: 'Abflug', blick: ['kurs', 'navi'], was: 'Hoch genug. Jetzt drehen wir auf unseren Kurs.', lesen: 'Der rosa Pfeil oben rechts zeigt zum See. Zeigt er gerade nach oben, fliegen wir genau darauf zu.', warum: 'Der See liegt rechts hinter uns. Rechts herum ist der kürzere Weg.',
      mehr: 'Den Kurs hat jemand vorher auf der Karte gemessen: eine Linie ziehen, Winkel zu Norden ablesen, fertig.',
      auftrag: 'Leg das Flugzeug 20 Grad nach rechts und dreh auf Kurs 143. Steig dabei weiter.', ziel: 'Rechtskurve auf Kurs 143, weiter steigen', tipp: T.knueppel,
      fertig: f => kursFehlt(f, 143) < 14 && roll(f) < 10, halte: 1, zeit: 100, pruefe: (f, z) => z.verfehlt ? verpasst('Wir sind noch nicht auf Kurs 143.', 'Leg das Flugzeug nach rechts, bis der rosa Pfeil nach oben zeigt.') : z.maxRoll > 36 ? zuSchraeg(z.maxRoll) : z.minV < 59 ? zuLangsam(z.minV, 75) : null,
      lob: (f, z) => `Kurs ${kursText(f)} mit höchstens ${R(z.maxRoll)} Grad Schräglage.`, lage: { x: 0, z: 2050, kurs: 0, hoehe: y(2810), tempo: 78 * KN, bahn: 5 * GRAD, nick: 8 * GRAD, trimm: -0.18, gas: 1 }, reise: { funk: 1, min: 1 } },
    { id: 'steigen', phase: 'Steigflug', blick: ['hoehe', 'plan'], was: 'Unsere Reisehöhe ist 4000 Fuß.', lesen: 'Der kleine Zeiger des Höhenmessers geht auf die 4. Alle Höhen im Plan zählen ab dem Meer, nicht ab dem Boden.', warum: 'So stimmen die Zahlen überall, egal ob unter uns ein Tal oder ein Berg liegt.',
      mehr: 'Unser Platz liegt 2297 Fuß über dem Meer. In 4000 Fuß sind wir also nur etwa 1700 Fuß über dem Boden.',
      auftrag: 'Steig mit 75 bis 80 Knoten weiter, bis der Höhenmesser fast 4000 zeigt.', ziel: 'Kurs 143, steigen bis fast 4000 ft', tipp: T.knueppel,
      fertig: f => meer(f) > 3850, zeit: 200, pruefe: (f, z) => z.verfehlt ? verpasst('Wir sind noch nicht auf 4000 Fuß.', 'Vollgas und die Nase leicht über dem Horizont, dann steigt das Flugzeug von allein.') : z.endV < 62 ? zuLangsam(z.endV, 78) : z.endV > 100 ? zuSchnell(z.endV, 78) : null,
      lob: f => `${zehn(meer(f))} Fuß mit ${R(kn(f))} Knoten.`, lage: { ...linie(3000), kurs: 143 * GRAD, hoehe: y(3300), tempo: 79 * KN, bahn: 5 * GRAD, nick: 8 * GRAD, trimm: -0.18, gas: 1 }, reise: { funk: 1, min: 2 } },
    { id: 'reisehoehe', phase: 'Reiseflug', blick: ['hoehe', 'fahrt', 'gas'], was: 'Jetzt wird aus dem Steigflug der Reiseflug. Dafür gibt es eine feste Reihenfolge.', lesen: 'Erst die Nase senken, dann warten, bis 100 Knoten da sind, und erst dann das Gas auf etwa 80 Prozent.', warum: 'Nimmt man das Gas zuerst weg, sackt das Flugzeug ab und wird nur langsam schneller.',
      mehr: 'Danach stellt man die Trimmung ein, damit der Knüppel von allein stehen bleibt. In „Leicht“ macht das Spiel sie für dich.',
      auftrag: 'Nase auf den Horizont, Tempo kommen lassen, dann Gas zurück. Halte 4000 Fuß.', ziel: '4000 ft halten, 100 kn, dann Gas etwa 80 %', tipp: ['↑ senkt die Nase. Taste S nimmt Gas weg.', 'Knüppel etwas nach oben, dann den Gashebel ein Stück nach unten.'],
      fertig: f => Math.abs(meer(f) - 4000) < 170 && kn(f) > 88 && kn(f) < 114 && f.gas < 0.93, halte: 5, zeit: 110,
      pruefe: f => meer(f) > 4300 ? zuHoch(f) : meer(f) < 3700 ? zuTief(f) : kn(f) > 116 ? zuSchnell(kn(f), 100) : kn(f) < 84 ? zuLangsam(kn(f), 100) : null, lob: f => `${zehn(meer(f))} Fuß und ${R(kn(f))} Knoten. So fliegt man lange Strecken.`,
      lage: { ...linie(4300), kurs: 143 * GRAD, hoehe: y(3880), tempo: 82 * KN, bahn: 3 * GRAD, nick: 6 * GRAD, trimm: -0.2, gas: 1 }, reise: { funk: 1, min: 3 } },
    { id: 'funk2', phase: 'Der Funk', funk: true, blick: ['funk', 'fahrt'], was: 'Wir entfernen uns vom Platz. Gleich geht der Funk-Kasten wieder auf.', lesen: 'Diesmal ist es kurz: wer wir sind und wohin wir den Platz verlassen.', warum: 'Dann weiß der Flugleiter, dass er auf uns nicht mehr achten muss.',
      auftrag: 'Halte Kurs 143 und 4000 Fuß. Wenn der Kasten kommt, tippe die grüne Antwort an.', ziel: 'Kurs 143 halten und abmelden', tipp: FUNK_TIPP,
      fertig: (f, z) => z.reise.funk.nr >= 2, zeit: 170, pruefe: (f, z) => z.verfehlt ? funkOffen : kursFehlt(f, 143) > 35 ? falscherKurs(f, 143) : null, lob: () => 'Abgemeldet und weiter auf Kurs.',
      lage: { ...linie(5000), kurs: 143 * GRAD, hoehe: y(4000), ...REISE }, reise: { funk: 1, min: 3.3 } },
    { id: 'kurs', phase: 'Reiseflug', blick: ['navi', 'kurs'], was: 'Vor uns liegt der See. Jetzt heißt es Kurs halten.', lesen: 'Schau alle paar Sekunden auf den Kurskreisel und auf den rosa Pfeil. Dazwischen schaust du hinaus.', warum: 'Kleine Fehler merkt man früh und gleicht sie sanft aus. Große Kurven machen den Weg nur länger.',
      auftrag: 'Halte den Pfeil oben und 4000 Fuß, bis wir über dem See sind.', ziel: 'Auf den See zu, 4000 ft halten', tipp: T.knueppel,
      fertig: (f, z) => z.reise.navi.nr >= 2, zeit: 260, pruefe: (f, z) => z.verfehlt ? verpasst('Wir sind noch nicht am See.', 'Dreh so, dass der rosa Pfeil genau nach oben zeigt, und flieg geradeaus.', 'Richtig ist es, wenn die Entfernung unter dem Pfeil kleiner wird.')
        : !z.reise.navi.punkte[1].getroffen ? { war: `Wir sind ${(z.reise.navi.punkte[1].nah / 1000).toFixed(1).replace('.', ',')} Kilometer am Punkt vorbeigeflogen.`, besser: 'Der Kurs ist weggelaufen.', wie: 'Gleich kleine Fehler sofort aus, mit 10 Grad Schräglage.', woran: 'Richtig ist es, wenn der rosa Pfeil die ganze Zeit nach oben zeigt.' }
          : meer(f) > 4350 ? zuHoch(f) : meer(f) < 3650 ? zuTief(f) : null, lob: (f, z) => `Punkt getroffen, höchstens ${zehn(Math.max(Math.abs(z.maxM - 4000), Math.abs(z.minM - 4000)))} Fuß daneben in der Höhe.`,
      lage: { ...linie(6500), kurs: 143 * GRAD, hoehe: y(4000), ...REISE }, reise: { funk: 2, min: 3.8 } },
    { id: 'see', phase: 'Reiseflug', karte: true, blick: ['karte'], was: 'Unter uns liegt der Starnberger See.', lesen: 'Vergleiche Karte und Landschaft: Der lange See auf der Karte ist genau der unter uns. Also wissen wir, wo wir sind.', warum: 'Pfeile und Zeiger können ausfallen. Ein See nicht.',
      mehr: 'Gute Landmarken sind groß und eindeutig: Seen, Flüsse, Autobahnen und Städte. Ein einzelnes Dorf sieht aus wie das nächste.' },
    { id: 'kurs2', phase: 'Reiseflug', blick: ['kurs', 'navi'], was: 'Der Pfeil zeigt jetzt nach Königsdorf.', lesen: 'Der neue Kurs ist 126 Grad, also ein kleines Stück weiter nach links.', warum: 'Für 17 Grad braucht es keine steile Kurve: 10 bis 15 Grad Schräglage reichen.',
      auftrag: 'Dreh sanft nach links, bis der Pfeil wieder nach oben zeigt.', ziel: 'Sanft links auf Kurs 126', tipp: T.knueppel,
      fertig: f => kursFehlt(f, zumPlatz(f)) < 9 && roll(f) < 10, halte: 2, zeit: 80, pruefe: (f, z) => z.verfehlt ? falscherKurs(f, 126) : z.maxRoll > 36 ? zuSchraeg(z.maxRoll) : null, lob: f => `Neuer Kurs ${kursText(f)}, sauber.`,
      lage: { x: SEE.x, z: SEE.z, kurs: 143 * GRAD, hoehe: y(4000), ...REISE }, reise: { bein: 2, funk: 2, min: 4.4 } },
    { id: 'funk3', funk: true, phase: 'Der Funk', blick: ['funk'], was: 'Königsdorf ist nicht mehr weit. Wir melden uns dort an.', lesen: 'Wieder dieselbe Reihenfolge: wen wir rufen, wer wir sind, wo wir sind, wie hoch und was wir vorhaben.', warum: 'Der Flugleiter sagt uns, welche Bahn in Betrieb ist. Danach richten sich alle, damit keiner dem anderen entgegenkommt.',
      auftrag: 'Halte Kurs und Höhe. Tippe die grüne Antwort an und lies dann Bahn und Luftdruck zurück.', ziel: 'Königsdorf rufen: die grünen Antworten', tipp: FUNK_TIPP,
      fertig: (f, z) => z.reise.funk.nr >= 3, zeit: 120, pruefe: (f, z) => z.verfehlt ? funkOffen : null, lob: () => 'Verstanden: Piste 09, links herum.',
      lage: { ...nachK(900), kurs: 126 * GRAD, hoehe: y(4000), ...REISE }, reise: { bein: 2, funk: 2, min: 4.8 } },
    { id: 'sinken', phase: 'Sinkflug', blick: ['vario', 'gas'], was: 'Zeit für den Sinkflug. Am Platz wollen wir auf 3000 Fuß sein.', lesen: 'Das Variometer soll etwa 500 Fuß pro Minute nach unten zeigen. Für 1000 Fuß brauchen wir also zwei Minuten.', warum: 'Wer das vorher ausrechnet, kommt in der richtigen Höhe an und muss nicht im letzten Moment hinunterstürzen.',
      mehr: 'Merkregel: In zwei Minuten fliegen wir gut drei Meilen. So weit vor dem Ziel muss man für 1000 Fuß also mindestens anfangen.',
      auftrag: 'Nimm das Gas auf etwa 60 Prozent und lass die Nase ein wenig sinken. Bleib bei 90 bis 105 Knoten, bis 3000 Fuß da sind.', ziel: 'Sinken auf 3000 ft, Gas etwa 60 %, 90 bis 105 kn', tipp: ['Taste S nimmt Gas weg. ↑ senkt die Nase.', 'Gashebel ein Stück nach unten, Knüppel leicht nach oben.'],
      fertig: f => meer(f) < 3130, zeit: 240, pruefe: (f, z) => z.verfehlt ? verpasst('Wir sind noch zu hoch.', 'Nimm mehr Gas weg, bis das Variometer 500 nach unten zeigt.') : z.maxV > 122 ? zuSchnell(z.maxV, 100) : null, lob: (f, z) => `Ruhig gesunken, höchstens ${R(z.maxV)} Knoten.`,
      lage: { ...nachK(2300), kurs: 126 * GRAD, hoehe: y(4000), ...REISE }, reise: { bein: 2, funk: 3, min: 5 } },
    { id: 'anflugkarte', phase: 'Einflug', karte: true, blick: ['karte'], was: 'So kommen wir in die Platzrunde von Königsdorf.', lesen: 'Der Weg führt am Platz vorbei, dann rechts herum schräg in den Gegenanflug und von dort zweimal links zur Bahn 09.', warum: 'Alle fliegen auf demselben Weg hinein. So sieht man die anderen Flugzeuge dort, wo man sie erwartet.',
      mehr: '09 heißt: Die Bahn zeigt nach 90 Grad, also nach Osten. Aus der anderen Richtung heißt dieselbe Bahn 27.' },
    { id: 'einflug', phase: 'Einflug', blick: ['strasse', 'hoehe'], was: 'Vor uns erscheint die helle Straße in der Luft. Sie zeigt den Weg von der Karte.', lesen: 'Flieg durch die Tore. Die Tore stehen genau in 3000 Fuß, das sind 1000 über dem Platz.', warum: 'Auf einem fremden Platz hilft es, sich an einen festen Weg zu halten.',
      auftrag: 'Halte 3000 Fuß und folge der Straße, bis sie rechts abbiegt. Gas etwa 70 Prozent.', ziel: 'Der Straße folgen, 3000 ft halten', tipp: ['Pfeiltasten: Kurs und Nase. W und S: Gas.', 'Knüppel: Kurs und Nase. Gashebel: etwa 70 Prozent.'],
      fertig: f => weit(f, E) < 1150 || f.p[0] < E[0] + 300 && weit(f, E) < 3000, zeit: 330, pruefe: (f, z) => z.verfehlt ? verpasst('Wir sind noch nicht am Einflugpunkt.', 'Folge der hellen Straße, bis sie nach rechts abbiegt.') : meer(f) > 3300 ? zuHoch(f) : meer(f) < 2750 ? zuTief(f) : null, lob: f => `Am Einflugpunkt in ${zehn(meer(f))} Fuß.`,
      lage: { x: EIN[0], z: EIN[1], kurs: 96 * GRAD, hoehe: y(3000), tempo: 100 * KN, trimm: -0.55, gas: 0.72, nick: 1.5 * GRAD }, reise: { bein: 2, funk: 3, min: 7 } },
    { id: 'gegen', phase: 'Gegenanflug', blick: ['kurs', 'strasse'], was: 'Hier biegt die Straße ab: in einer Rechtskurve in den Gegenanflug.', lesen: 'Erst auf Kurs 225, dann weiter auf 270. Danach liegt die Bahn links von uns.', warum: 'Schräg einfliegen ist sicherer, weil man dabei den ganzen Gegenanflug überblickt.',
      auftrag: 'Rechts herum der Straße nach, bis du auf Kurs 270 geradeaus fliegst. Nimm das Gas etwas zurück, auf 85 bis 90 Knoten.', ziel: 'Der Straße nach auf Kurs 270, 3000 ft', tipp: T.knueppel,
      fertig: f => kursFehlt(f, 270) < 16 && roll(f) < 12 && f.p[0] > E[0] + 500, halte: 1, zeit: 150, pruefe: (f, z) => z.verfehlt ? verpasst('Wir sind noch nicht im Gegenanflug.', 'Folge der hellen Straße, bis im Kurskreisel das W oben steht.') : z.maxRoll > 40 ? zuSchraeg(z.maxRoll) : meer(f) > 3330 ? zuHoch(f) : meer(f) < 2700 ? zuTief(f) : null,
      lob: f => `Im Gegenanflug mit ${R(kn(f))} Knoten.`, lage: { x: E[0] + 900, z: E[1] + 60, kurs: 96 * GRAD, hoehe: y(3000), tempo: 94 * KN, trimm: -0.52, gas: 0.68, nick: 2 * GRAD }, reise: { bein: 2, funk: 3, min: 8 } },
    { id: 'sinken2', phase: 'Anflug', blick: ['gas', 'klappen'], was: 'Der Bahnanfang liegt links neben uns. Wie in der Platzrunde beginnt hier der Anflug.', lesen: 'Gas auf 45 Prozent, Klappen auf 10 Grad, dann mit 75 Knoten sinken.', warum: 'Gleiche Stelle, gleiche Handgriffe: Darum klappt es auch auf einem fremden Platz.',
      auftrag: 'Gas zurück, eine Stufe Klappen, und auf Kurs 270 sinken, bis die Straße links abbiegt.', ziel: 'Gas 45 %, Klappen 10°, 75 kn, Kurs 270', tipp: T.klappen,
      fertig: f => f.p[0] > B[0] - 420, zeit: 110, pruefe: (f, z) => z.verfehlt ? verpasst('Wir sind noch nicht am Ende des Gegenanflugs.', 'Halte Kurs 270, bis die Straße nach links abbiegt.')
        : f.klappenStufe < 1 ? { war: 'Die Klappen sind noch drin.', besser: 'Die erste Stufe fehlt.', wie: 'Erst Gas zurück, dann einmal Klappen ausfahren.', woran: 'Richtig ist es, wenn bei „Klappen“ 10 Grad steht.' } : z.endV < 61 ? zuLangsam(z.endV, 75) : z.endV > 97 ? zuSchnell(z.endV, 75) : null, lob: f => `Klappen draußen, ${R(kn(f))} Knoten.`,
      lage: { x: teil('gegenSink').a[0] - 100, z: B[1], kurs: 270 * GRAD, hoehe: y(3000), tempo: 88 * KN, trimm: -0.45, gas: 0.7, nick: 2.5 * GRAD }, reise: { bein: 2, funk: 3, min: 9 } },
    { id: 'quer', phase: 'Anflug', blick: ['klappen', 'fahrt'], was: 'Links herum in den Queranflug.', lesen: 'Kurs 180, Klappen auf 20 Grad, 70 Knoten.', warum: 'Jede Stufe macht uns langsamer und den Anflug etwas steiler.',
      auftrag: 'Linkskurve auf Kurs 180, dann die zweite Stufe Klappen.', ziel: 'Links auf Kurs 180, Klappen 20°, 70 kn', tipp: T.klappen,
      fertig: f => f.p[2] < Z.z + 640 && kursFehlt(f, 180) < 35, zeit: 80, pruefe: (f, z) => z.verfehlt ? verpasst('Wir sind nicht im Queranflug angekommen.', 'Leg das Flugzeug nach links, bis im Kurskreisel das S oben steht.')
        : f.klappenStufe < 2 ? { war: `Die Klappen stehen auf ${f.T.klappen[f.klappenStufe]} Grad.`, besser: 'Die zweite Stufe fehlt.', wie: 'Nach der Kurve noch einmal Klappen ausfahren.', woran: 'Richtig ist es, wenn bei „Klappen“ 20 Grad steht.' } : z.maxRoll > 38 ? zuSchraeg(z.maxRoll) : z.endV < 58 ? zuLangsam(z.endV, 70) : z.endV > 92 ? zuSchnell(z.endV, 70) : null,
      lob: f => `Queranflug mit ${R(kn(f))} Knoten.`, lage: { x: B[0] - 410, z: B[1], kurs: 270 * GRAD, hoehe: y(2660), tempo: 76 * KN, bahn: -2.5 * GRAD, trimm: -0.42, gas: 0.45, klappen: 1, nick: -0.5 * GRAD }, reise: { bein: 2, funk: 3, min: 9.7 } },
    { id: 'eindrehen', phase: 'Endanflug', blick: ['strasse', 'kurs'], was: 'Die letzte Kurve auf die Bahn.', lesen: 'Die Bahn ist hier kein graues Band, sondern gemähtes Gras mit weißen Marken.', warum: 'Eine Grasbahn ist weicher und bremst, aber man erkennt sie später.',
      auftrag: 'Links auf Kurs 90, genau auf die Bahn zu.', ziel: 'Links auf die Bahn eindrehen (Kurs 90)', tipp: T.knueppel,
      fertig: f => kursFehlt(f, 90) < 14 && roll(f) < 12 && bahn(f).laengs < -300, halte: 1, zeit: 70, pruefe: (f, z) => { const q = bahn(f).quer; return z.verfehlt || Math.abs(q) > 280 ? { war: `Wir sind ${zehn(Math.abs(q))} Meter neben der Linie der Bahn.`, besser: 'Die Kurve kam nicht an der richtigen Stelle.', wie: 'Dreh, wenn die helle Straße abbiegt, mit 20 bis 25 Grad Schräglage.', woran: 'Richtig ist es, wenn die Bahn gerade auf dich zuläuft.' }
        : z.maxRoll > 40 ? zuSchraeg(z.maxRoll) : z.endV < 57 ? zuLangsam(z.endV, 68) : null; }, lob: () => 'Die Bahn liegt genau vor uns.',
      lage: { x: B[0], z: Z.z + 630, kurs: 180 * GRAD, hoehe: y(2440), tempo: 71 * KN, bahn: -3 * GRAD, trimm: -0.37, gas: 0.48, klappen: 2, nick: -1.5 * GRAD }, reise: { bein: 2, funk: 3, min: 10.3 } },
    { id: 'zielpunkt', phase: 'Endanflug', blick: ['aufsetzpunkt', 'fahrt'], was: 'Hier gibt es keine Lampen neben der Bahn. Wir schauen auf den Punkt, an dem wir aufsetzen wollen.', lesen: 'Bleibt der Punkt im Fenster stehen, fliegen wir genau darauf zu. Wandert er nach oben, sind wir zu tief. Wandert er nach unten, sind wir zu hoch.',
      warum: 'Diesen Trick benutzen Piloten auf jedem Platz der Welt, ganz ohne Technik.', mehr: 'Kleine Plätze haben oft weder Lampen noch einen Turm. Dafür liegen sie mitten in der Landschaft.',
      auftrag: 'Klappen ganz raus, 65 Knoten. Wandert der Punkt nach oben, gib etwas Gas. Wandert er nach unten, nimm Gas weg.', ziel: 'Klappen 30°, 65 kn, der Punkt bleibt stehen', tipp: T.klappen,
      fertig: f => f.hoeheGrund / FT < 110 || f.amBoden, zeit: 100, pruefe: (f, z) => { const l = bahn(f).laengs; return z.verfehlt ? verpasst('Wir sind noch zu hoch.', 'Nimm etwas Gas weg, dann sinkt das Flugzeug von allein.')
        : l < -950 ? { war: 'Der Punkt ist nach oben gewandert: Wir waren zu tief.', besser: 'Es war zu wenig Gas.', wie: 'Gib etwas mehr Gas, sobald der Punkt nach oben wandert, und halte die Nase ruhig.', woran: 'Richtig ist es, wenn der Punkt in der Scheibe an derselben Stelle bleibt.' }
          : l > 20 ? { war: 'Der Punkt ist nach unten gewandert: Wir waren zu hoch.', besser: 'Es war zu viel Gas.', wie: 'Nimm Gas weg, sobald der Punkt nach unten wandert.', woran: 'Richtig ist es, wenn der Punkt in der Scheibe an derselben Stelle bleibt.' }
            : z.endV < 56 ? zuLangsam(z.endV, 65) : z.endV > 82 ? zuSchnell(z.endV, 65) : null; }, lob: f => `Genau auf den Punkt zu, ${R(kn(f))} Knoten.`,
      lage: { x: Z.x + 2000, z: Z.z, kurs: 90 * GRAD, hoehe: gleit(2000), tempo: 68 * KN, bahn: -3 * GRAD, trimm: -0.37, gas: 0.58, klappen: 2, nick: -1.5 * GRAD }, reise: { bein: 2, funk: 3, min: 10.6 } },
    { id: 'landen', phase: 'Landung', blick: ['bahnendeK', 'gas'], was: 'Gleich sind wir unten.', lesen: 'Schau auf das Ende der Bahn. Alles geht wie zu Hause.', warum: 'Die Bahn ist hier nur 700 Meter lang. Deshalb nehmen wir das Gas früh genug heraus.',
      auftrag: 'Über dem Bahnanfang das Gas ganz raus. Bei „Zwanzig“ die Nase langsam heben und ausschweben lassen.', ziel: 'Gas raus, bei „Zwanzig“ langsam die Nase heben', tipp: ['Taste S: Gas ganz raus. ↓ immer nur kurz antippen.', 'Gashebel ganz nach unten, Knüppel langsam nach unten ziehen.'],
      fertig: (f, z) => !!z.note, zeit: 60, pruefe: (f, z) => { const n = z.note;
        if (!n) return verpasst('Wir sind noch in der Luft.', 'Nimm das Gas ganz heraus und warte, bis das Flugzeug von allein sinkt.', 'Richtig ist es, wenn die Bahn vor dir immer breiter wird.');
        if (!n.aufBahn) return { war: 'Wir sind neben der Bahn aufgekommen.', besser: 'Die Richtung hat nicht gestimmt.', wie: 'Halte die Bahn genau vor der Nase und korrigiere früh mit wenig Schräglage.', woran: 'Richtig ist es, wenn die Bahn gerade unter der Nase verschwindet.' };
        if (n.sink > 260) return { war: `Du hast mit ${n.sink} Fuß pro Minute aufgesetzt. Sanft ist alles unter 200.`, besser: 'Du hast zu spät abgefangen.', wie: 'Nimm bei „Zwanzig“ das Gas ganz raus und heb die Nase langsam, bis sie auf das Ende der Bahn zeigt.', woran: 'Richtig ist es, wenn die hinteren Räder zuerst und fast unhörbar aufsetzen.' };
        if (n.laengs > 420) return { war: `Wir haben erst ${zehn(n.laengs)} Meter hinter dem Bahnanfang aufgesetzt.`, besser: 'Das Gas ging zu spät raus.', wie: 'Nimm das Gas schon kurz vor dem Bahnanfang heraus.', woran: 'Richtig ist es, wenn noch mehr als die halbe Bahn vor uns liegt.' };
        return null; }, lob: (f, z) => `Aufgesetzt mit ${z.note.sink} Fuß pro Minute auf einem fremden Platz!`,
      lage: { x: Z.x + 430, z: Z.z, kurs: 90 * GRAD, hoehe: gleit(430) + 1, tempo: 65 * KN, bahn: -3 * GRAD, trimm: -0.33, gas: 0.6, klappen: 3, nick: -2.3 * GRAD }, reise: { bein: 2, funk: 3, min: 11 } },
    { id: 'bremsen', phase: 'Ausrollen', blick: ['bahnendeK'], was: 'Willkommen in Königsdorf!', lesen: 'Auf Gras rollt es sich holpriger, und die Reifen greifen weniger.', warum: 'Deshalb bremst man auf Gras früh und gleichmäßig.',
      auftrag: 'Gas ganz raus und bremsen, bis wir stehen.', ziel: 'Geradeaus bremsen bis zum Stillstand', tipp: T.bremse,
      fertig: f => f.amBoden && kn(f) < 3 && Math.hypot(f.v[0], f.v[2]) < 1.5, zeit: 60, pruefe: (f, z) => z.verfehlt ? verpasst('Wir rollen noch.', 'Gas ganz raus und die Bremse gedrückt halten.', 'Richtig ist es, wenn die Fahrt auf 0 zurückgeht.') : Math.abs(bahn(f).quer) > Z.breit / 2 ? { war: 'Wir sind von der Bahn gerollt.', besser: 'Beim Bremsen ging die Richtung verloren.', wie: 'Lenke beim Bremsen mit kleinen Bewegungen weiter.', woran: 'Richtig ist es, wenn wir zwischen den Marken stehen bleiben.' } : null,
      lob: () => 'Wir stehen, mitten auf der Bahn.', lage: { x: Z.x - 220, z: Z.z, boden: Z.hoehe, kurs: 90 * GRAD, trimm: -0.33, klappen: 3, tempoBoden: 22 }, reise: { bein: 2, funk: 4, min: 11.4 } },
    { id: 'funk4', funk: true, phase: 'Der Funk', blick: ['funk'], was: 'Ein letzter Funkspruch, dann bist du fertig.', lesen: 'Wir melden, dass wir gelandet sind und die Bahn frei machen.', warum: 'Erst wenn wir uns gemeldet haben, weiß der Nächste, dass er landen darf.',
      auftrag: 'Tippe die grüne Antwort an.', ziel: 'Gelandet melden', tipp: FUNK_TIPP, fertig: (f, z) => z.reise.funk.nr >= 5, zeit: 90, pruefe: (f, z) => z.verfehlt ? funkOffen : null, lob: () => 'Das war ein ganzer Flug von A nach B.',
      lage: { x: Z.x - 400, z: Z.z, boden: Z.hoehe, kurs: 90 * GRAD, trimm: -0.33, klappen: 3 }, reise: { bein: 2, funk: 4, min: 12 } }
  ]
};
// Kurs zum Zielplatz in Grad, von da aus, wo man gerade ist
function zumPlatz(f) { return Math.atan2(-(Z.mx - f.p[0]), Z.mz - f.p[2]) / GRAD; }
// Punkte draußen, um die Jule den Rahmen legt (js/gefuehrtansicht.js)
export const ORTE = {
  aufsetzpunkt: [[Z.x - Z.zielpunkt, Z.hoehe, Z.z - 14], [Z.x - Z.zielpunkt, Z.hoehe, Z.z + 14], [Z.x - Z.zielpunkt - 60, Z.hoehe, Z.z]],
  bahnendeK: [[Z.x - Z.lang, Z.hoehe, Z.z - 15], [Z.x - Z.lang, Z.hoehe, Z.z + 15], [Z.x - Z.lang, Z.hoehe + 8, Z.z]]
};
