// Flugsimulator – geführte Flüge (Konzept Abschnitt 17, Stufe 6b): Die Fluglehrerin sitzt mit im Flugzeug und erklärt einen ganzen Flug.
// Das Spiel hält an jeder Stelle an, an der etwas Neues kommt. Ohne Grafik, damit das Prüfwerkzeug (tools/gefuehrt.mjs) alles durchfliegen kann.
//
// Ein Schritt (Eintrag in RUNDE.schritte) hat immer nur EINE neue Sache:
//   id, phase     : Name des Schritts, Name des Flugabschnitts
//   was           : was gerade passiert (ein bis zwei Sätze)
//   blick         : wohin man schaut – Namen aus js/gefuehrtansicht.js (Uhr, Hebel oder etwas draußen), dort liegt der Rahmen
//   lesen         : wie man das liest
//   warum, mehr   : der Grund in einem Satz, und Hintergrund zum Aufklappen
//   auftrag       : was jetzt zu tun ist und woran man merkt, dass es klappt.  Fehlt er, ist es ein Schritt nur zum Lesen.
//   ziel          : kurz, steht im Flug oben im Bild.  tipp: [mit Tastatur, mit Fingern]
//   fertig(f, z)  : true, wenn der Schritt vorbei ist.  halte: so viele Sekunden am Stück.  zeit: nach so vielen Sekunden gilt er als verfehlt
//   pruefe(f, z)  : null = saß, sonst { war, besser, wie, woran } – immer nur der wichtigste Punkt
//   lob(f, z)     : ein Satz mit gemessener Zahl, wenn es saß
//   lage          : so steht das Flugzeug, wenn man diesen Schritt einzeln übt (wie bei setze() in physik.js)
// z = Merkzettel des Schritts: t, minV/maxV (kn), minH/maxH (ft), maxRoll (Grad), maxX (m neben der Mittellinie), h0, note (nach der Landung)
// Jeder Satz steht als Ganzes da (keine zusammengesetzten Sätze), damit er später ohne Umbau eine Aufnahme bekommen kann.
import { KN, FT, GRAD } from './flugzeuge.js';
import { PLATZ, RUNDE as WEG, anflug } from './platz.js';
import { setze } from './physik.js';
import { NN } from './region.js';
import { standVon, standSetzen } from './rekorder.js';
import { kn, fuss, roll, kursFehlt, R, hoch, T, zuLangsam, zuSchnell, zuSchraeg, verpasst } from './gefuehrthilfe.js';
import { FLUG } from './gefuehrt_flug.js';
export { kn, fuss, roll };

export const RUNDE = {
  id: 'runde', name: 'Geführte Platzrunde', geschafft: 'Geschafft: eine ganze Platzrunde!', knoepfe: { voll: 'Ganze Runde mit Jule', kurz: 'Noch eine Runde, kürzer erklärt', ohne: 'Runde ohne Halt' }, kurz: 'Eine ganze Platzrunde mit Jule an Bord. Das Spiel hält an und erklärt.', weg: 'runde',
  schritte: [
    { id: 'fahrt', phase: 'Auf der Bahn', blick: ['fahrt'], was: 'Hallo, ich bin Jule! Wir stehen auf der Startbahn, der Motor läuft. Eine Uhr brauchst du für den Start.',
      lesen: 'Das ist der Fahrtmesser. Er zeigt, wie schnell die Luft an uns vorbeiströmt, in Knoten. 100 Knoten sind ungefähr 185 Kilometer pro Stunde.',
      warum: 'Ein Flugzeug fliegt nur, wenn genug Luft über die Flügel strömt. Deshalb ist das die wichtigste Uhr.',
      mehr: 'Der grüne Bogen ist der normale Bereich, der weiße gilt mit Klappen. Wo der grüne Bogen unten anfängt, wäre das Flugzeug zu langsam zum Fliegen.' },
    { id: 'gas', phase: 'Startlauf', blick: ['gas', 'windsack'], was: 'Jetzt geht es los. Der Windsack neben der Bahn hängt schlaff herunter: kein Wind.', lesen: 'Der Gashebel bestimmt, wie stark der Motor zieht. Unten ist Leerlauf, oben Vollgas.',
      warum: 'Für den Start brauchen wir die ganze Kraft, damit die Bahn sicher reicht.', mehr: 'Bei Wind startet man immer gegen den Wind. Dann strömt schon im Stehen Luft über die Flügel, und man hebt früher ab.',
      auftrag: 'Gib gleichmäßig Vollgas. Richtig ist es, wenn das Gas bei 100 Prozent steht und wir losrollen.', ziel: 'Vollgas geben', tipp: T.gas,
      fertig: f => f.gas > 0.95 && kn(f) > 12, zeit: 40, pruefe: (f, z) => z.verfehlt ? verpasst('Das Gas ist noch nicht ganz vorn.', 'Schieb den Gashebel bis zum Anschlag und lass ihn dort.', 'Richtig ist es, wenn beim Gas 100 % steht und die Bahn unter uns losläuft.') : null, lob: () => 'Vollgas steht, wir rollen.', lage: { z: 40, kurs: 0, trimm: -0.35 } },
    { id: 'rollen', phase: 'Startlauf', blick: ['mitte', 'fahrt'], was: 'Wir werden schneller. Vor uns läuft die weiße Mittellinie.', lesen: 'Schau weit nach vorn auf das Ende der Bahn, nicht vor die Nase. Und mit einem kurzen Blick auf den Fahrtmesser.',
      warum: 'Wer weit nach vorn schaut, merkt früh, wenn das Flugzeug zur Seite läuft.', mehr: 'Der Propeller zieht die Nase beim Start nach links. In „Leicht“ gleicht das Spiel das aus.',
      auftrag: 'Bleib auf der Mittellinie, bis der Fahrtmesser 55 Knoten zeigt. Noch nicht ziehen.', ziel: 'Auf der Mittellinie bleiben bis 55 kn', tipp: T.lenken,
      fertig: f => kn(f) >= 55, zeit: 40, pruefe: (f, z) => z.verfehlt ? verpasst('Wir sind nicht auf 55 Knoten gekommen.', 'Lass das Gas ganz vorn und die Bremse los.', 'Richtig ist es, wenn der Fahrtmesser immer weiter klettert.')
        : z.maxX > 7 ? { war: `Du warst bis zu ${R(z.maxX)} Meter neben der Mittellinie.`, besser: 'Die Lenkung kam zu spät.', wie: 'Schau auf das Ende der Bahn und lenke mit ganz kleinen Bewegungen, sobald die Linie zur Seite wandert.', woran: 'Richtig ist es, wenn die weiße Linie genau unter der Nase verschwindet. Neben der Bahn ist weiches Gras, dort wird man langsamer.' } : null,
      lob: (f, z) => `Schön gerade, höchstens ${Math.max(1, R(z.maxX))} Meter neben der Linie.`, lage: { z: 60, kurs: 0, trimm: -0.35, gas: 1, tempoBoden: 14 } },
    { id: 'abheben', phase: 'Startlauf', blick: ['fahrt', 'horizont'], was: '55 Knoten. Jetzt tragen die Flügel.', lesen: 'Der Zeiger steht auf 55. Früher ziehen bringt nichts, dann schleift nur das Heck.',
      warum: 'Erst jetzt strömt genug Luft über die Flügel, um das ganze Flugzeug zu tragen.', mehr: 'Dieses Tempo heißt bei Piloten Rotationsgeschwindigkeit. Bei großen Jets liegt es bei etwa 140 Knoten.',
      auftrag: 'Zieh sanft, bis die Nase knapp über dem Horizont steht. Richtig ist es, wenn das Rumpeln der Räder aufhört.', ziel: 'Sanft ziehen und abheben', tipp: T.knueppel,
      fertig: f => !f.amBoden && fuss(f) > 25, zeit: 25, pruefe: (f, z) => z.verfehlt ? verpasst('Wir sind noch am Boden.', 'Zieh etwas kräftiger, bis die Nase hochkommt, und halte sie dort.', 'Richtig ist es, wenn die Bahn unter uns wegsinkt.')
        : z.maxNick > 15 ? { war: `Die Nase stand ${R(z.maxNick)} Grad hoch. Gewollt waren etwa 8.`, besser: 'Das war zu viel gezogen.', wie: 'Zieh langsam über zwei Sekunden und hör auf, sobald die Nase über den Horizont kommt.', woran: 'Richtig ist es, wenn das Flugzeug von allein abhebt und dabei weiter schneller wird. Zu steil wird es langsam.' } : null,
      lob: () => 'Sanft abgehoben, die Nase genau richtig.', lage: { z: 240, kurs: 0, trimm: -0.35, gas: 1, tempoBoden: 28 } },
    { id: 'hoehe', phase: 'Steigflug', blick: ['hoehe'], was: 'Wir fliegen! Jetzt brauchen wir die zweite Uhr.', lesen: 'Der Höhenmesser zeigt die Höhe in Fuß. 1000 Fuß sind ungefähr 300 Meter. Der große Zeiger zählt die Hunderter, der kleine die Tausender.',
      warum: 'Die Platzrunde fliegen alle in 1000 Fuß. So weiß jeder, wo er die anderen suchen muss.', mehr: 'Der Höhenmesser misst eigentlich den Luftdruck. Je höher man kommt, desto dünner wird die Luft.' },
    { id: 'steigen', phase: 'Steigflug', blick: ['fahrt'], was: 'Die Bahn liegt schon unter uns.', lesen: 'Der Fahrtmesser soll auf 75 Knoten gehen. Mit diesem Tempo steigt unsere Lerche am besten.',
      warum: 'Die Nase regelt das Tempo: Nase höher heißt langsamer, Nase tiefer heißt schneller.', mehr: 'Vollgas bleibt im ganzen Steigflug stehen. Man ändert nur die Nase.',
      auftrag: 'Halte ungefähr 75 Knoten und bleib geradeaus, bis wir 300 Fuß hoch sind. Richtig ist es, wenn der Zeiger zwischen 68 und 85 bleibt.', ziel: 'Mit 75 kn geradeaus steigen bis 300 ft', tipp: T.knueppel,
      fertig: f => fuss(f) > 300, zeit: 60, pruefe: (f, z) => z.verfehlt ? verpasst('Wir sind noch nicht auf 300 Fuß.', 'Lass das Vollgas stehen und heb die Nase, bis der Fahrtmesser 75 zeigt.') : z.endV < 63 ? zuLangsam(z.endV, 75) : z.endV > 92 ? zuSchnell(z.endV, 75) : null,
      lob: f => `Genau so: ${R(kn(f))} Knoten im Steigflug.`, lage: { z: 620, kurs: 0, hoehe: 14, tempo: 70 * KN, bahn: 5 * GRAD, nick: 9 * GRAD, trimm: -0.2, gas: 1 } },
    { id: 'vario', phase: 'Steigflug', blick: ['vario', 'fahrt'], was: '300 Fuß. Wir steigen ruhig weiter.', lesen: 'Das Variometer zeigt, wie schnell wir steigen oder sinken, in Fuß pro Minute. Null ist links in der Mitte.',
      warum: 'Das Gas bestimmt, ob wir steigen oder sinken. Mit Vollgas und 75 Knoten schaffen wir etwa 700 Fuß in jeder Minute.', mehr: 'Das Variometer zeigt immer ein bisschen verspätet an. Deshalb jagt man ihm nie hinterher.',
      auftrag: 'Steig geradeaus weiter auf 500 Fuß. Schau dabei einmal vom Fahrtmesser zum Variometer und wieder zurück.', ziel: 'Geradeaus steigen bis 500 ft, 75 kn', tipp: T.knueppel,
      fertig: f => fuss(f) > 500, zeit: 60, pruefe: (f, z) => z.verfehlt ? verpasst('Wir sind noch nicht auf 500 Fuß.', 'Vollgas und Nase leicht hoch, dann steigt das Flugzeug von allein.') : z.endV < 63 ? zuLangsam(z.endV, 75) : z.endV > 92 ? zuSchnell(z.endV, 75) : null,
      lob: (f, z) => `Tempo zwischen ${R(z.minV)} und ${R(z.maxV)} Knoten, gut gehalten.`, lage: { z: 1150, kurs: 0, hoehe: 310 * FT + 1.1, tempo: 75 * KN, bahn: 5 * GRAD, nick: 8 * GRAD, trimm: -0.18, gas: 1 } },
    { id: 'horizont', phase: 'Erste Kurve', blick: ['horizont'], was: 'Gleich kommt die erste Kurve. Dafür gibt es die dritte Uhr.', lesen: 'Der künstliche Horizont: Blau ist Himmel, braun ist Erde. Das kleine Flugzeug in der Mitte sind wir.',
      warum: 'Damit siehst du sofort, ob die Nase hoch oder tief ist und ob wir schräg liegen, auch wenn man draußen nichts erkennt.', mehr: 'Drinnen dreht sich ein schneller Kreisel, der immer aufrecht bleibt. Das Flugzeug bewegt sich um ihn herum.' },
    { id: 'kurve', phase: 'Erste Kurve', blick: ['horizont', 'kurs'], was: '500 Fuß. Hoch genug für die erste Kurve nach links.', lesen: 'Im Horizont siehst du die Schräglage. Der Kurskreisel darunter zeigt, wohin wir fliegen: W ist Westen, 270 Grad.',
      warum: 'In der Kurve trägt ein Teil des Auftriebs zur Seite. Deshalb will die Nase sinken, und man zieht ein kleines bisschen.', mehr: 'Die Platzrunde geht fast immer links herum, weil der Pilot links sitzt und die Bahn dann gut sieht.',
      auftrag: 'Leg das Flugzeug etwa 20 Grad nach links und dreh auf Kurs 270. Fang kurz vorher an, die Flügel gerade zu stellen.', ziel: 'Linkskurve auf Kurs 270, dann gerade', tipp: T.knueppel,
      fertig: f => kursFehlt(f, 270) < 12 && roll(f) < 10, halte: 1, zeit: 60, pruefe: (f, z) => z.verfehlt ? verpasst('Wir sind noch nicht auf Kurs 270.', 'Leg das Flugzeug nach links und halte die Schräglage, bis im Kurskreisel das W oben steht.') : z.maxRoll > 36 ? zuSchraeg(z.maxRoll) : z.minV < 60 ? zuLangsam(z.minV, 75) : null,
      lob: (f, z) => `Saubere Kurve mit höchstens ${R(z.maxRoll)} Grad Schräglage.`, lage: { z: 1620, kurs: 0, hoehe: 510 * FT + 1.1, tempo: 75 * KN, bahn: 5 * GRAD, nick: 8 * GRAD, trimm: -0.18, gas: 1 } },
    { id: 'querab', phase: 'Erste Kurve', blick: ['hoehe', 'kurs'], was: 'Dieses kurze Stück heißt Querabflug. Wir entfernen uns von der Bahn und steigen weiter.', lesen: 'Der Höhenmesser läuft auf 1000 Fuß zu.', warum: 'Wir brauchen Abstand zur Bahn, sonst wird später die Kurve in den Anflug zu eng.',
      auftrag: 'Halte Kurs 270 und steig weiter, bis ich „drehen“ sage.', ziel: 'Kurs 270 halten und weiter steigen', tipp: T.knueppel,
      fertig: f => f.p[0] > WEG.abstand - 470, zeit: 60, pruefe: (f, z) => z.verfehlt ? verpasst('Wir sind noch zu nah an der Bahn.', 'Dreh auf Kurs 270 und halte ihn, bis die Straße nach links abbiegt.') : kursFehlt(f, 270) > 30 ? { war: `Unser Kurs war ${R((f.kurs / GRAD + 360) % 360)} statt 270 Grad.`, besser: 'Der Kurs ist weggelaufen.', wie: 'Schau alle paar Sekunden auf den Kurskreisel und gleich kleine Fehler mit wenig Schräglage aus.', woran: 'Richtig ist es, wenn oben im Kurskreisel das W stehen bleibt.' } : null,
      lob: () => 'Kurs gut gehalten.', lage: { x: 420, z: 2000, kurs: -90 * GRAD, hoehe: 640 * FT + 1.1, tempo: 75 * KN, bahn: 5 * GRAD, nick: 8 * GRAD, trimm: -0.18, gas: 1 } },
    { id: 'gegen', phase: 'Gegenanflug', blick: ['kurs'], was: 'Drehen! Die zweite Kurve, wieder nach links.', lesen: 'Diesmal soll oben das S für Süden stehen, 180 Grad.', warum: 'Danach fliegen wir neben der Bahn her, nur in die andere Richtung. Das heißt Gegenanflug.',
      auftrag: 'Wie vorhin: 20 Grad nach links, auf Kurs 180 gerade stellen.', ziel: 'Linkskurve auf Kurs 180', tipp: T.knueppel,
      fertig: f => kursFehlt(f, 180) < 12 && roll(f) < 10, halte: 1, zeit: 60, pruefe: (f, z) => z.verfehlt ? verpasst('Wir sind noch nicht auf Kurs 180.', 'Leg das Flugzeug nach links, bis im Kurskreisel das S oben steht.') : z.maxRoll > 36 ? zuSchraeg(z.maxRoll) : z.minV < 60 ? zuLangsam(z.minV, 75) : null,
      lob: (f, z) => `Schöne Kurve, höchstens ${R(z.maxRoll)} Grad schräg.`, lage: { x: 1090, z: 2000, kurs: -90 * GRAD, hoehe: 880 * FT + 1.1, tempo: 76 * KN, bahn: 4 * GRAD, nick: 7 * GRAD, trimm: -0.18, gas: 1 } },
    { id: 'halten', phase: 'Gegenanflug', blick: ['hoehe', 'gas'], was: 'Wir sind im Gegenanflug und gleich auf 1000 Fuß.', lesen: 'Der Höhenmesser soll jetzt stehen bleiben. Dafür braucht der Motor nur noch etwa 70 Prozent.',
      warum: 'Mit Vollgas würden wir weiter steigen oder zu schnell werden.', mehr: 'Die Trimmung hält den Knüppel in der richtigen Stellung, damit der Arm nicht müde wird. In „Leicht“ macht das Spiel sie für dich.',
      auftrag: 'Nase auf den Horizont, dann Gas zurück auf 70 Prozent. Halte 1000 Fuß und etwa 85 Knoten.', ziel: '1000 ft halten, Gas etwa 70 %, 85 kn', tipp: ['Taste S nimmt Gas weg. ↑ senkt die Nase, ↓ hebt sie.', 'Gashebel ein Stück nach unten, mit dem Knüppel die Nase auf den Horizont.'],
      fertig: (f, z) => (Math.abs(fuss(f) - 1000) < 110 && kn(f) > 72 && kn(f) < 100 && f.gas < 0.85 && z.t > 4) || f.p[2] < 550, halte: 5, zeit: 60,
      pruefe: f => fuss(f) > 1180 ? { war: `Du bist auf ${R(fuss(f) / 10) * 10} Fuß gestiegen.`, besser: 'Es war noch zu viel Gas.', wie: 'Senk die Nase auf den Horizont und nimm das Gas auf 65 Prozent. Dann sinkt das Flugzeug langsam zurück.', woran: 'Richtig ist es, wenn der große Zeiger oben auf der Null stehen bleibt.' }
        : fuss(f) < 820 ? { war: `Du bist erst auf ${R(fuss(f) / 10) * 10} Fuß.`, besser: 'Das Gas ging zu früh zurück oder die Nase ist zu tief.', wie: 'Gib noch einmal mehr Gas und heb die Nase ein wenig, bis der Höhenmesser 1000 zeigt.', woran: 'Richtig ist es, wenn der große Zeiger oben auf der Null steht.' } : kn(f) > 104 ? zuSchnell(kn(f), 85) : kn(f) < 66 ? zuLangsam(kn(f), 85) : null,
      lob: f => `${R(fuss(f) / 10) * 10} Fuß und ${R(kn(f))} Knoten, das ist ein ruhiger Gegenanflug.`, lage: { x: WEG.abstand, z: 1600, kurs: 180 * GRAD, hoehe: 980 * FT + 1.1, tempo: 82 * KN, trimm: -0.42, gas: 0.8, nick: 2.5 * GRAD } },
    { id: 'abstand', phase: 'Gegenanflug', schau: -1.25, blick: ['bahn'], was: 'Schau mit mir nach links hinaus. Dort liegt unsere Bahn.', lesen: 'Sie soll ein gutes Stück unter dem Flügel liegen und genau parallel zu uns laufen.',
      warum: 'Stimmt der Abstand jetzt, stimmen nachher auch die beiden letzten Kurven.', mehr: 'Alle Piloten fliegen die Platzrunde gleich: gleiche Höhe, gleiche Richtung. So kommt man sich nicht in die Quere.' },
    { id: 'querab2', phase: 'Sinken', blick: ['gas', 'klappen'], was: 'Bis der Bahnanfang neben uns liegt, bleibt alles so. Dann beginnt der Anflug.', lesen: 'Die Klappen sind die beweglichen Stücke hinten an den Flügeln. Wir fahren gleich die erste Stufe aus, 10 Grad.',
      warum: 'Mit Klappen fliegt man langsamer und steiler hinunter, ohne schneller zu werden.', mehr: 'Klappen darf man erst ausfahren, wenn der Zeiger im weißen Bogen steht. Schneller könnte der Fahrtwind sie beschädigen.',
      auftrag: 'Neben dem Bahnanfang: Gas auf 45 Prozent, Klappen eine Stufe raus. Dann mit etwa 75 Knoten sinken.', ziel: 'Am Bahnanfang: Gas 45 %, Klappen 10°, sinken mit 75 kn', tipp: T.klappen,
      fertig: f => f.p[2] < WEG.sued + 420, zeit: 90, pruefe: (f, z) => z.verfehlt ? verpasst('Wir sind noch nicht am Ende des Gegenanflugs.', 'Halte Kurs 180, bis die Straße nach links abbiegt.')
        : f.klappenStufe < 1 ? { war: 'Die Klappen sind noch drin.', besser: 'Die erste Stufe fehlt.', wie: 'Wenn der Bahnanfang neben dir liegt: erst Gas zurück, dann einmal Klappen ausfahren.', woran: 'Richtig ist es, wenn bei „Klappen“ 10 Grad steht. Ohne Klappen kämen wir zu schnell an.' }
          : fuss(f) > 960 ? { war: `Wir sind noch ${R(fuss(f) / 10) * 10} Fuß hoch.`, besser: 'Es war noch zu viel Gas zum Sinken.', wie: 'Nimm das Gas auf 40 Prozent und lass die Nase etwas sinken.', woran: 'Richtig ist es, wenn das Variometer etwa 500 Fuß pro Minute nach unten zeigt.' } : z.endV < 62 ? zuLangsam(z.endV, 75) : z.endV > 95 ? zuSchnell(z.endV, 75) : null,
      lob: f => `Klappen draußen, ${R(kn(f))} Knoten, wir sinken.`, lage: { x: WEG.abstand, z: 250, kurs: 180 * GRAD, hoehe: 1000 * FT + 1.1, tempo: 85 * KN, trimm: -0.45, gas: 0.73, nick: 2.5 * GRAD } },
    { id: 'quer', phase: 'Queranflug', blick: ['klappen', 'fahrt'], was: 'Jetzt links in den Queranflug, Kurs 90. Die Bahn wartet links vorn.', lesen: 'Zweite Stufe Klappen, 20 Grad, und 70 Knoten.', warum: 'Stufe für Stufe langsamer werden ist leichter, als kurz vor der Bahn alles auf einmal zu tun.',
      auftrag: 'Linkskurve auf Kurs 90, dann die Klappen auf 20 Grad.', ziel: 'Links auf Kurs 90, Klappen 20°, 70 kn', tipp: T.klappen,
      fertig: f => f.p[0] < 640 && kursFehlt(f, 90) < 35, zeit: 70, pruefe: (f, z) => z.verfehlt ? verpasst('Wir sind nicht im Queranflug angekommen.', 'Leg das Flugzeug nach links, bis im Kurskreisel das O für Osten oben steht.')
        : f.klappenStufe < 2 ? { war: `Die Klappen stehen auf ${f.T.klappen[f.klappenStufe]} Grad.`, besser: 'Die zweite Stufe fehlt.', wie: 'Nach der Kurve noch einmal Klappen ausfahren.', woran: 'Richtig ist es, wenn bei „Klappen“ 20 Grad steht.' } : z.maxRoll > 36 ? zuSchraeg(z.maxRoll) : z.endV < 59 ? zuLangsam(z.endV, 70) : z.endV > 90 ? zuSchnell(z.endV, 70) : null,
      lob: f => `Kurs, Klappen und ${R(kn(f))} Knoten passen.`, lage: { x: WEG.abstand, z: WEG.sued + 410, kurs: 180 * GRAD, hoehe: 690 * FT + 1.1, tempo: 75 * KN, bahn: -3 * GRAD, trimm: -0.42, gas: 0.45, klappen: 1, nick: -1 * GRAD } },
    { id: 'eindrehen', phase: 'Endanflug', blick: ['kurs', 'mitte'], was: 'Die letzte Kurve. Danach liegt die Bahn genau vor uns.', lesen: 'Schau jetzt vor allem hinaus: Dreh so, dass die Bahn gerade auf dich zuläuft.', warum: 'Wer früh auf der Linie ist, muss kurz vor dem Aufsetzen nichts mehr korrigieren.',
      auftrag: 'Links auf Kurs 360, genau auf die Verlängerung der Bahn.', ziel: 'Links auf die Bahn eindrehen (Kurs 360)', tipp: T.knueppel,
      fertig: f => kursFehlt(f, 360) < 14 && roll(f) < 12 && f.p[2] < -300, halte: 1, zeit: 60, pruefe: (f, z) => z.verfehlt || Math.abs(f.p[0]) > 260 ? { war: `Wir sind ${R(Math.abs(f.p[0]) / 10) * 10} Meter neben der Linie der Bahn.`, besser: f.p[0] < 0 ? 'Die Kurve kam zu spät.' : 'Die Kurve war zu früh oder zu eng.', wie: 'Fang an zu drehen, wenn die helle Straße abbiegt, und bleib bei 20 bis 25 Grad Schräglage.', woran: 'Richtig ist es, wenn die Bahn wie ein gerader Weg vor der Nase liegt und nicht schräg.' }
        : z.maxRoll > 38 ? zuSchraeg(z.maxRoll) : z.endV < 57 ? zuLangsam(z.endV, 68) : null, lob: () => 'Die Bahn liegt genau vor uns.', lage: { x: 630, z: WEG.sued, kurs: 90 * GRAD, hoehe: 480 * FT + 1.1, tempo: 70 * KN, bahn: -3 * GRAD, trimm: -0.37, gas: 0.48, klappen: 2, nick: -1.5 * GRAD } },
    { id: 'papi', phase: 'Endanflug', blick: ['papi', 'fahrt'], was: 'Endanflug. Links neben der Bahn siehst du vier Lampen.', lesen: 'Zwei weiß und zwei rot heißt: genau richtig. Mehr rot heißt zu tief, mehr weiß heißt zu hoch.',
      warum: 'Mit bloßem Auge schätzt man die Höhe leicht falsch. Die Lampen lügen nicht.', mehr: 'Das System heißt PAPI. Jede Lampe leuchtet oben weiß und unten rot, jede in einem etwas anderen Winkel.',
      auftrag: 'Klappen ganz raus, 65 Knoten. Mit dem Gas hältst du die Höhe: zu tief, also mehr Gas. Mit der Nase hältst du das Tempo.', ziel: 'Klappen 30°, 65 kn, zwei weiß und zwei rot', tipp: T.klappen,
      fertig: f => fuss(f) < 110 || f.amBoden, zeit: 90, pruefe: (f, z) => z.verfehlt ? verpasst('Wir sind noch zu hoch.', 'Nimm etwas Gas weg, dann sinkt das Flugzeug von allein.')
        : f.p[2] < -900 ? { war: 'Alle vier Lampen waren rot: Wir waren zu tief.', besser: 'Es war zu wenig Gas.', wie: 'Gib sofort etwas mehr Gas, sobald die dritte Lampe rot wird, und halte die Nase ruhig.', woran: 'Richtig ist es, wenn zwei Lampen weiß und zwei rot bleiben. Zu tief ist gefährlich, weil vor der Bahn Bäume stehen können.' }
          : f.p[2] > 40 ? { war: 'Alle vier Lampen waren weiß: Wir waren zu hoch.', besser: 'Es war zu viel Gas.', wie: 'Nimm das Gas auf 35 Prozent zurück, sobald die dritte Lampe weiß wird.', woran: 'Richtig ist es, wenn zwei Lampen weiß und zwei rot bleiben. Zu hoch heißt, die Bahn wird am Ende knapp.' }
            : z.endV < 56 ? zuLangsam(z.endV, 65) : z.endV > 82 ? zuSchnell(z.endV, 65) : null, lob: f => `Auf dem Gleitweg mit ${R(kn(f))} Knoten.`, lage: { x: 0, z: WEG.sued, kurs: 0, hoehe: hoch(WEG.sued), tempo: 67 * KN, bahn: -3 * GRAD, trimm: -0.37, gas: 0.58, klappen: 2, nick: -1.5 * GRAD } },
    { id: 'abfangen', phase: 'Landung', blick: ['bahnende', 'gas'], was: '100 Fuß. Gleich sind wir über der Bahn.', lesen: 'Schau weit nach vorn auf das Ende der Bahn. Gleich sagt die Stimme „Fünfzig, Zwanzig, Zehn“.',
      warum: 'Wer vor die Nase schaut, sieht nur Asphalt vorbeirasen und kann die Höhe nicht schätzen.', mehr: 'Kurz über dem Boden trägt die Luft besser, weil sie unter den Flügeln gestaut wird. Deshalb schwebt das Flugzeug noch ein Stück.',
      auftrag: 'Über dem Bahnanfang das Gas ganz raus. Bei „Zwanzig“ die Nase langsam heben und das Flugzeug ausschweben lassen. Die hinteren Räder sollen zuerst aufsetzen.', ziel: 'Gas raus, bei „Zwanzig“ langsam die Nase heben', tipp: ['Taste S: Gas ganz raus. ↓ immer nur kurz antippen.', 'Gashebel ganz nach unten, Knüppel langsam nach unten ziehen.'],
      fertig: (f, z) => !!z.note, zeit: 60, pruefe: (f, z) => {
        const n = z.note;
        if (!n) return verpasst('Wir sind noch in der Luft.', 'Nimm das Gas ganz heraus und warte, bis das Flugzeug von allein sinkt.', 'Richtig ist es, wenn die Bahn vor dir immer breiter wird.');
        if (!n.aufBahn) return { war: 'Wir sind neben der Bahn aufgekommen.', besser: 'Die Richtung hat nicht gestimmt.', wie: 'Halte im Endanflug die Bahn genau vor der Nase und korrigiere früh mit wenig Schräglage.', woran: 'Richtig ist es, wenn die Mittellinie unter der Nase verschwindet.' };
        if (n.sink > 260) return { war: `Du hast mit ${n.sink} Fuß pro Minute aufgesetzt. Sanft ist alles unter 200.`, besser: 'Du hast zu spät abgefangen.', wie: 'Nimm bei „Zwanzig“ das Gas ganz raus und heb die Nase langsam, bis sie auf das Ende der Bahn zeigt. Schau dabei weit nach vorn.', woran: 'Richtig ist es, wenn die hinteren Räder zuerst und fast unhörbar aufsetzen. Das Bugrad ist das schwächste, es soll erst danach herunterkommen.' };
        if (n.laengs > 480) return { war: `Wir haben erst ${R(n.laengs / 10) * 10} Meter hinter dem Bahnanfang aufgesetzt.`, besser: 'Das Gas ging zu spät raus.', wie: 'Nimm das Gas schon über dem Bahnanfang ganz heraus.', woran: 'Richtig ist es, wenn du bei den dicken weißen Balken aufsetzt. Dann bleibt genug Bahn zum Bremsen.' };
        return null;
      }, lob: (f, z) => `Aufgesetzt mit ${z.note.sink} Fuß pro Minute, das war eine schöne Landung!`, lage: { x: 0, z: -430, kurs: 0, hoehe: hoch(-430) + 2, tempo: 65 * KN, bahn: -3 * GRAD, trimm: -0.33, gas: 0.6, klappen: 3, nick: -2.3 * GRAD } },
    { id: 'bremsen', phase: 'Ausrollen', blick: ['mitte'], was: 'Wir sind unten!', lesen: 'Wieder gilt: weit nach vorn schauen und auf der Mittellinie bleiben.', warum: 'Erst wenn alle drei Räder am Boden sind, bremst man. Sonst rutschen die Reifen.',
      auftrag: 'Gas ganz raus und bremsen, bis wir stehen.', ziel: 'Geradeaus bremsen bis zum Stillstand', tipp: T.bremse,
      fertig: f => f.amBoden && kn(f) < 3 && Math.hypot(f.v[0], f.v[2]) < 1.5, zeit: 60, pruefe: (f, z) => z.verfehlt ? verpasst('Wir rollen noch.', 'Gas ganz raus und die Bremse gedrückt halten.', 'Richtig ist es, wenn die Fahrt auf 0 zurückgeht.') : z.maxX > PLATZ.breit / 2 ? { war: 'Wir sind von der Bahn gerollt.', besser: 'Beim Bremsen ging die Richtung verloren.', wie: 'Lenke beim Bremsen mit kleinen Bewegungen weiter und schau auf das Ende der Bahn.', woran: 'Richtig ist es, wenn wir auf der Mittellinie stehen bleiben.' } : null,
      lob: () => 'Wir stehen, und das mitten auf der Bahn.', lage: { z: 260, kurs: 0, trimm: -0.33, klappen: 3, tempoBoden: 24 } }
  ]
};
export const FLUEGE = { runde: RUNDE, koenigsdorf: FLUG };
export const NUR_LESEN = s => !s.auftrag;

// ---------------------------------------------------------------- Ein Flugzeug in die Lage eines Schritts stellen
export function stelleHin(f, lage) {
  setze(f, { ...lage, boden: lage.boden || 0 });
  if (lage.tempoBoden) { f.v = [-Math.sin(lage.kurs || 0) * lage.tempoBoden, 0, Math.cos(lage.kurs || 0) * lage.tempoBoden]; f.ias = f.tas = lage.tempoBoden; }
  if (lage.gas !== undefined) f.gas = lage.gas;
}
export const RUECK = 10, COUNTDOWN = 3;      // „10 Sekunden zurück“, und so lange zählt es nach dem Zurückspulen herunter
const BRUCH = { besser: 'Das ging schief, aber hier darf es das.', wie: 'Ich setze uns einfach an den Anfang des Schritts zurück.', woran: 'Lies noch einmal, was zu tun ist, und lass dir Zeit.' };

// ---------------------------------------------------------------- Der geführte Flug läuft ab
// zustand: 'halt' = Jule erklärt (das Spiel steht), 'zaehlen' = Countdown nach dem Zurückspulen, 'flug' = der Spieler fliegt,
//          'rueck' = Rückmeldung mit der Wahl „Nochmal üben“ oder „Weiter“, 'ende' = fertig
// art: 'voll' = alle Erklärungen, 'kurz' = nur der Auftrag, 'ohne' = ohne Halt (Jule sagt nur etwas, wenn es schiefgeht)
export class Gefuehrt {
  constructor(flug = RUNDE, { art = 'voll', ab = 0, nur = false, reise = null } = {}) {
    this.reise = reise;      // beim Flug von A nach B: Navi, Funk und Stoppuhr (js/ueberland.js). Sie werden mit zurückgespult
    this.F = flug; this.art = art; this.nr = -1; this.ab = ab; this.nur = nur;      // nur = einen einzigen Schritt üben
    this.noten = {}; this.zustand = 'halt'; this.lob = ''; this.rueck = null; this.zaehler = 0; this.staende = []; this.sagen = []; this.neuesGas = null; this.t = 0; this.vonAllein = false;
  }
  get s() { return this.F.schritte[this.nr]; }
  get steht() { return this.zustand !== 'flug'; }
  get anteil() { const s = this.s; return s && s.halte ? Math.min(1, this.haltZeit / s.halte) : 0; }
  // Beginn: den ersten Schritt zeigen (oder den, den man üben will – dann steht das Flugzeug schon dort)
  beginne(f, flug) { this.flug = flug; if (this.ab || this.nur) this.hinstellen(f, this.ab); this.geheZu(this.ab, f); }
  hinstellen(f, nr) { const s = this.F.schritte.slice(nr).find(x => x.lage); if (!s) return; stelleHin(f, s.lage); if (this.reise) { this.reise.stelle(s.reise || {}); this.hingestellt = s; } this.neuesGas = s.lage.gas || 0; this.flug.gelandet = false; this.flug.ansage = 999; }
  neuerZettel(f) { this.z = { t: 0, h0: fuss(f), minV: Infinity, maxV: 0, minH: Infinity, maxH: -Infinity, minM: Infinity, maxM: -Infinity, maxRoll: 0, maxX: 0, maxNick: -90, note: null, landungen0: this.flug.landungen, reise: this.reise }; this.haltZeit = 0; }
  geheZu(nr, f) {
    this.nr = nr; this.rueck = null; const s = this.s;
    if (!s) { this.zustand = 'ende'; return; }
    if (this.reise) this.reise.funk.gesperrt = !s.funk; this.neuerZettel(f); this.merk = this.merkpunkt(f); this.staende = [this.merk];
    if (this.art === 'ohne' || (this.art === 'kurz' && NUR_LESEN(s))) { if (NUR_LESEN(s)) return this.geheZu(nr + 1, f); this.zustand = this.art === 'ohne' ? 'flug' : 'halt'; } else this.zustand = 'halt';
  }
  // Merkpunkt: der ganze Zustand des Flugzeugs, der Merkzettel und was der Flug gezählt hat
  merkpunkt(f) { const g = this.flug; return { t: this.z.t, stand: standVon(f), gas: f.gas, reise: this.reise && this.reise.merken(), haltZeit: this.haltZeit, z: { ...this.z }, flug: { landungen: g.landungen, noten: g.noten.length, note: g.note, gelandet: g.gelandet, ansage: g.ansage } }; }
  zurueckZu(f, m) {
    standSetzen(f, m.stand); if (this.reise) this.reise.zuruecksetzen(m.reise); const g = this.flug; g.landungen = m.flug.landungen; g.noten.length = m.flug.noten; g.note = m.flug.note; g.gelandet = m.flug.gelandet; g.ansage = m.flug.ansage; g.bruchGemeldet = false; g.meldungen.length = 0;
    this.z = { ...m.z }; this.haltZeit = m.haltZeit; this.neuesGas = m.gas; this.rueck = null; this.zustand = 'zaehlen'; this.zaehler = COUNTDOWN;
  }
  nochmal(f) { if (this.zustand === 'ende' || NUR_LESEN(this.s)) return; this.zurueckZu(f, this.merk); this.staende = [this.merk]; }
  zurueck(f) {      // zehn Sekunden zurück, aber nie vor den Anfang des Schritts
    if (this.zustand !== 'flug') return;
    const soll = this.z.t - RUECK; while (this.staende.length > 1 && this.staende[this.staende.length - 1].t > soll) this.staende.pop();
    this.zurueckZu(f, this.staende[this.staende.length - 1]);
  }
  // Der Knopf „Weiter“
  weiter(f) {
    if (this.zustand === 'halt') { if (NUR_LESEN(this.s)) { this.lob = ''; this.naechster(f); } else { this.lob = ''; this.zustand = 'flug'; } }
    else if (this.zustand === 'rueck' && !this.rueck.bruch) {
      // Hat der Schritt gar nicht geklappt, stellt Jule das Flugzeug dorthin, wo der nächste Schritt beginnt
      const hin = this.rueck.verfehlt; this.lob = ''; this.naechster(f, hin);
    }
  }
  naechster(f, hinstellen = false) {
    if (this.nur) { this.zustand = 'ende'; return; }
    if (hinstellen && this.nr + 1 < this.F.schritte.length) this.hinstellen(f, this.nr + 1);
    this.geheZu(this.nr + 1, f);
  }
  // jedes Bild. Solange `steht` gilt, darf das Spiel nicht weiterrechnen (nur der Countdown läuft).
  // e = was der Mensch gerade steuert (fehlt es, wie in den Prüfwerkzeugen, gilt der Schritt als selbst geflogen)
  schritt(f, dt, e = null) {
    if (this.zustand === 'zaehlen') { this.zaehler -= dt; if (this.zaehler <= 0) this.zustand = 'flug'; return; }
    if (this.zustand !== 'flug') return;
    const s = this.s, z = this.z, v = kn(f), h = fuss(f); this.t += dt; z.t += dt; z.endV = v;
    if (e) { z.gas0 ??= e.gas; if (Math.abs(e.hoehe) > 0.05 || Math.abs(e.quer) > 0.05 || Math.abs(e.seite) > 0.05 || e.bremse > 0.1 || Math.abs(e.gas - z.gas0) > 0.02) z.selbst = true; } else z.selbst = true;
    z.minV = Math.min(z.minV, v); z.maxV = Math.max(z.maxV, v); z.minH = Math.min(z.minH, h); z.maxH = Math.max(z.maxH, h); const m = f.p[1] / FT + NN / FT; z.minM = Math.min(z.minM, m); z.maxM = Math.max(z.maxM, m);
    z.maxRoll = Math.max(z.maxRoll, roll(f)); z.maxNick = Math.max(z.maxNick, f.nick / GRAD); z.maxX = Math.max(z.maxX, Math.abs(f.p[0]));
    if (this.flug.landungen > z.landungen0) z.note = this.flug.note;
    if (z.t - this.staende[this.staende.length - 1].t >= 2 && !f.bruch) this.staende.push(this.merkpunkt(f));
    if (f.bruch) return this.fertig(f, { war: 'Oh, das war ein Bruch.', ...BRUCH, bruch: true, verfehlt: true });
    if (s.fertig(f, z)) this.haltZeit += dt; else this.haltZeit = 0;
    if (this.haltZeit > 0 && this.haltZeit >= (s.halte || 0)) return this.fertig(f, s.pruefe(f, z));
    if (z.t > s.zeit) { z.verfehlt = true; this.fertig(f, { ...(s.pruefe(f, z) || verpasst('Das hat noch nicht geklappt.', 'Lies den Auftrag noch einmal in Ruhe.')), verfehlt: true }); }
  }
  fertig(f, rueck) {
    const s = this.s, sass = !rueck;
    // Beim Einzel-Üben steht das Flugzeug schon richtig eingestellt da. Wer dann gar nichts tut, bekommt dafür kein Lob (und keine schlechte Note).
    if (sass && this.nur && !this.z.selbst) { this.vonAllein = true; this.zustand = 'ende'; return; }
    this.noten[s.id] = sass ? 'sitzt' : 'ueben';
    if (sass) { this.lob = s.lob(f, this.z); return this.naechster(f); }
    // Ohne Halt redet Jule nur, und es geht gleich weiter – außer der Flug ist gar nicht mehr zu retten
    if (this.art === 'ohne' && !rueck.verfehlt) { this.sagen.push(rueck.war + ' ' + rueck.wie); return this.naechster(f); }
    this.rueck = rueck; this.zustand = 'rueck';
  }
  // Was am Ende auf der Liste steht: jeder Schritt mit „sitzt“, „ueben“ oder nichts (nur gelesen)
  liste() { return this.F.schritte.map((s, nr) => ({ nr, id: s.id, phase: s.phase, ziel: s.ziel, note: this.noten[s.id] || null })).filter(x => x.ziel); }
}

// ---------------------------------------------------------------- Lernstand
const SPEICHER = 'flugsim.gefuehrt.v1';
export function ladeGefuehrt(speicher) { try { return JSON.parse(speicher.getItem(SPEICHER)) || {}; } catch (e) { return {}; } }
// Wann gilt der Flug als geschafft? Einmal ganz herum geflogen, die Landung sitzt und mindestens zwei Drittel der Schritte sitzen.
// Fehlende Schritte darf man einzeln nachüben, dann klappt es auch so.
export const GENUG = 2 / 3;
const landeSchritt = F => F.schritte.find(s => s.id === 'abfangen' || s.id === 'landen').id;
export function geschafft(F, noten) { const S = F.schritte.filter(s => !NUR_LESEN(s)); return noten[landeSchritt(F)] === 'sitzt' && S.filter(s => noten[s.id] === 'sitzt').length >= S.length * GENUG; }
// Zurück: der ganze Lernstand; x.durch = so oft ganz herum, x.ganz = so oft geschafft (zählt für den Rang), x.neu = gerade zum ersten Mal geschafft
export function merkeGefuehrt(speicher, F, noten, herum) {
  const a = ladeGefuehrt(speicher), x = a[F.id] || (a[F.id] = { noten: {}, ganz: 0 }), vorher = x.ganz;
  for (const k in noten) x.noten[k] = noten[k] === 'sitzt' || x.noten[k] === 'sitzt' && !herum ? 'sitzt' : noten[k];
  if (herum) x.durch = (x.durch || 0) + 1;
  if ((herum || (x.durch && !x.ganz)) && geschafft(F, x.noten)) x.ganz++;
  x.neu = !vorher && x.ganz > 0;
  try { speicher.setItem(SPEICHER, JSON.stringify(a)); } catch (e) { /* egal */ } return a;
}
export { anflug };
