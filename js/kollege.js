// Flugsimulator – der Kollege im Cockpit (ohne Grafik): Ein Verkehrsflugzeug fliegt man zu zweit. Du steuerst, neben dir sitzt ein Kapitän.
// Er liest mit (Tempo beim Start, „positiv steigend“), sagt, wenn etwas nicht stimmt, und macht die Handgriffe, die du ansagst:
// Statt selbst nach dem Hebel zu greifen, tippst du auf den Knopf „Fahrwerk ein!“ – genau so geht es im echten Cockpit.
// Jeder Kapitän hat seine Art. Ein neuer Kapitän ist ein Eintrag in KAPITAENE.
import { KN, FT, GRAD } from './flugzeuge.js';

export const KAPITAENE = [
  { id: 'brandt', bild: '👩‍✈️', name: 'Kapitänin Brandt', art: 'ruhig',
    hallo: 'Guten Abend, ich bin Ulrike Brandt. Du fliegst, ich passe auf. Ganz in Ruhe.', mahnt: t => t, gut: 'Sauber.',
    plausch: ['Früher habe ich Segelflugzeuge geflogen. Da lernt man, auf den Wind zu hören.', 'Siehst du die Lichter da unten? Da gibt es die besten Brezeln an der ganzen Strecke.', 'Ein guter Flug ist einer, von dem hinten keiner etwas gemerkt hat.', 'Ich habe in dreißig Jahren noch nie das Fahrwerk vergessen. Weil immer jemand neben mir saß.'],
    zeugnis: ['Da reden wir morgen in Ruhe drüber.', 'Ordentlich. An zwei, drei Stellen musst du früher dran sein.', 'So möchte ich das haben. Mit dir fliege ich gern.'] },
  { id: 'huber', bild: '👨‍✈️', name: 'Kapitän Huber', art: 'brummig',
    hallo: 'Huber. Ich habe schlecht geschlafen und der Kaffee ist kalt. Mach keinen Unsinn.', mahnt: t => `Hm! ${t}`, gut: 'Passt.',
    plausch: ['Dieser Knopf da? Den habe ich noch nie gebraucht. Finger weg.', 'Meine Frau sagt, ich brumme. Ich brumme nicht.', 'In meinem ersten Flugzeug gab es keine Heizung. Da waren wir noch Piloten!', 'Hast du noch so ein Käsebrot? Nur aus Interesse.'],
    zeugnis: ['Das war nix. Morgen nochmal, aber anders.', 'Ging so. Für einen Dienstag.', 'Hm. Das war… gut. Sag es keinem.'] },
  { id: 'yilmaz', bild: '👩‍✈️', name: 'Kapitänin Yılmaz', art: 'fröhlich',
    hallo: 'Hallo! Aylin. Schön, dass du da bist! Heute machen wir ganz viele Leute glücklich.', mahnt: t => `Achtung, ${t[0].toLowerCase()}${t.slice(1)}`, gut: 'Super!',
    plausch: ['Ich zähle immer die Seen. Heute sind es schon sieben!', 'Weißt du, warum Wolken nie allein sind? Weil sie so gern aufquellen. Schlecht, ich weiß.', 'In Reihe 3 sitzt ein Mädchen, das auch Pilotin werden will. Die Landung ist für sie, ja?', 'Mein Bruder fährt Straßenbahn. Er sagt, wir haben es leicht: keine Schienen im Weg.'],
    zeugnis: ['Kopf hoch! Das kann jedem passieren. Morgen wird es besser.', 'Schöner Flug! Ein paar Kleinigkeiten üben wir noch.', 'Wow! Ich wollte klatschen, aber ich hatte die Hände voll.'] },
  { id: 'petersen', bild: '👨‍✈️', name: 'Kapitän Petersen', art: 'genau',
    hallo: 'Petersen. Alle Werte stehen auf dem Zettel, und auf dem Zettel bleiben sie auch.', mahnt: t => `Abweichung. ${t}`, gut: 'Auf den Punkt.',
    plausch: ['Wir verbrauchen gerade genau 0,3 Prozent weniger als geplant. Schön, oder?', 'Ich habe meine Socken nach Flugnummern sortiert.', 'Wusstest du, dass bei uns jede Schraube eine Nummer hat? Ich kenne einige davon.', 'Pünktlich ist nicht zu früh und nicht zu spät. Pünktlich ist pünktlich.'],
    zeugnis: ['Ich habe eine Liste geschrieben. Sie hat zwei Seiten.', 'Die meisten Werte waren in der Toleranz.', 'Null Abweichungen. Diesen Flug hefte ich ab.'] }
];
// Bist du selbst Kapitän, sitzt rechts ein Erster Offizier. Derselbe Aufbau wie oben.
export const OFFIZIERE = [
  { id: 'okoro', bild: '👨🏾‍✈️', name: 'Offizier Okoro', art: 'wach',
    hallo: 'Kofi Okoro, dein Erster Offizier heute. Du entscheidest, ich passe auf. Und ich sage auch etwas, versprochen.', mahnt: t => `Kapitän! ${t}`, gut: 'Stimmt.',
    plausch: ['Vor zwei Jahren bin ich noch Pakete geflogen. Mit einer Lerche. Kennst du die?', 'Meine Oma ruft bei jedem Flug an. Sie sieht uns auf ihrem Handy.', 'Was war dein schwerster Tag im Cockpit? Ich frage für später.', 'Ich übe jeden Abend Ansagen vor dem Spiegel. Der Spiegel ist begeistert.'],
    zeugnis: ['Ich hätte öfter etwas sagen sollen.', 'Guter Flug, Kapitän. Zwei Sachen habe ich mir aufgeschrieben.', 'So will ich das auch einmal können.'] },
  { id: 'weidner', bild: '👨🏼‍✈️', name: 'Offizier Weidner', art: 'gemütlich',
    hallo: 'Jonas Weidner. Ich habe Butterbrote dabei, für zwei. Kann losgehen, Kapitän.', mahnt: t => `Du, ${t[0].toLowerCase()}${t.slice(1)}`, gut: 'Passt wackelt nicht.',
    plausch: ['Ich komme von einem Bauernhof. Unser Traktor hatte mehr Hebel als der hier.', 'Noch ein Butterbrot? Das mit der Gurke ist frei.', 'Von hier oben sehen die Kühe aus wie Ameisen mit Flecken.', 'Ich mag Nachtflüge. Da ist unten alles aufgeräumt.'],
    zeugnis: ['Mir ist das Butterbrot heruntergefallen. Zweimal.', 'War gut. Ein, zwei Ecken hatte es noch.', 'Hinten haben sie nicht einmal gemerkt, dass wir gelandet sind.'] },
  { id: 'tan', bild: '👩🏻‍✈️', name: 'Offizierin Tan', art: 'schnell',
    hallo: 'Mei Tan. Checkliste fertig, Wetter gelesen, Kaffee geholt. Was machen wir mit den restlichen vier Minuten?', mahnt: t => `Sofort: ${t}`, gut: 'Check.',
    plausch: ['Ich habe ausgerechnet, wie viele Runden um den Tisch ein Flug nach Stuttgart ist. Frag nicht.', 'Schau, da unten. Diese Straße bin ich früher zur Flugschule geradelt.', 'Wenn wir zwei Knoten schneller fliegen, gewinnen wir elf Sekunden. Nur so.', 'Ich kann alle Frequenzen von hier bis Nürnberg auswendig. Auch rückwärts.'],
    zeugnis: ['Drei Dinge, dann sind wir schneller fertig. Erstens …', 'Ordentlich. Beim nächsten Mal sind wir beide früher dran.', 'Null Fehler. Ich habe zweimal nachgesehen.'] }
];
export const kapitaenVon = id => [...KAPITAENE, ...OFFIZIERE].find(k => k.id === id) || KAPITAENE[0];

const R10 = x => Math.round(x / 10) * 10;
// w = Würfel (0…1), wer = Kennung aus KAPITAENE oder nichts (dann wird gewürfelt)
export class Kollege {
  // alsKapitaen: Du bist der Kapitän, also sitzt ein Erster Offizier daneben
  constructor({ wer = null, w = Math.random, hallo = true, ap = null, alsKapitaen = false } = {}) {
    this.ap = ap;      // der Autopilot, damit er den Flugcomputer einschalten kann
    this.K = wer ? kapitaenVon(wer) : (l => l[Math.floor(w() * l.length)])(alsKapitaen ? OFFIZIERE : KAPITAENE); this.krank = false; this.klappenBis = 9; this.w = w; this.meldungen = []; this.fehler = new Map(); this.war = {}; this.zeit = {}; this.t = 0; this.oben = false; this.gelandet = false;
    this.plauschBei = 60 + w() * 120; this.reiseZeit = 0; if (hallo) this.sag(this.K.hallo);
  }
  sag(text, art = 'info') { this.meldungen.push({ text: `${this.K.bild} ${this.K.name.split(' ')[1]}: ${text}`, art }); }
  einmal(id, text, art) { if (this.war[id]) return false; this.war[id] = true; if (text) this.sag(text, art); return true; }
  // Ein Fehler zählt je Art nur einmal fürs Zeugnis, und je öfter er dasselbe gesagt hat, desto länger wartet er
  mahne(id, stimmt, dt, nach, text) {
    const z = this.zeit[id] ??= { an: 0, ruhe: 0 }; z.ruhe -= dt; if (!stimmt) { z.an = 0; return; } z.an += dt; if (z.an < nach || z.ruhe > 0) return; const n = (this.fehler.get(id) || 0) + 1; z.ruhe = 12 * Math.pow(2.5, n - 1); this.fehler.set(id, n); this.sag(this.K.mahnt(text()), 'warn');
  }
  // jedes Bild. L = { weit: Meter bis zum Ziel, letztes: letztes Bein?, hoch: Meter über dem Zielplatz, ein: fliegt schon in Richtung der Landebahn? }
  schritt(f, dt, L) {
    const v = f.T.v, kn = f.ias / KN, h = f.hoeheGrund; this.t += dt; this.L = L; if (f.bruch || this.krank) return;      // krank = ihm ist schlecht (js/kommandant.js), dann fliegst du allein
    // Startlauf: Tempo ansagen
    if (f.amBoden && !this.oben) {
      if (kn > R10(v.abheben * 0.7)) this.einmal('mitte', `${R10(v.abheben * 0.7)} Knoten.`); if (kn > v.abheben * 0.94) this.einmal('v1', 'V eins. Jetzt starten wir auf jeden Fall.'); if (kn > v.abheben) this.einmal('rot', 'Rotieren! Sanft ziehen.', 'gut');
      return;
    }
    if (!f.amBoden && h > 12) this.oben = true;
    if (!this.oben) return;
    if (f.amBoden) { if (!this.gelandet) { this.gelandet = true; this.sag(kn > 60 ? 'Unten. Bremsen!' : 'Unten.'); } if (kn < 60 && kn > 5) this.einmal('60', '60 Knoten. Schön ausrollen lassen.'); return; }
    if (h > 25 && f.steig > 1.5) this.einmal('steigt', 'Positiv steigend. Sag Bescheid, dann nehme ich die Räder rein.');
    // Aufpassen
    const nah = L.letztes && L.weit < 9000, tief = L.hoch < 450;
    this.mahne('schraeg', Math.abs(f.roll) > 33 * GRAD, dt, 1.2, () => `Schräglage ${Math.round(Math.abs(f.roll) / GRAD)} Grad. Bei 30 ist Schluss.`);
    this.mahne('klappen', f.klappenStufe > 0 && kn > v.klappenMax + 3, dt, 1.5, () => `Zu schnell für die Klappen! Höchstens ${v.klappenMax} Knoten.`);
    this.mahne('raeder', f.fahrwerkRaus && f.fahrwerk > 0.3 && kn > v.fahrwerkMax + 3, dt, 1.5, () => `Zu schnell für die Räder! Höchstens ${v.fahrwerkMax} Knoten.`);
    this.mahne('langsam', h > 40 && kn < v.anflug * 0.9 && !(nah && h < 15), dt, 1.5, () => `Wir werden langsam: ${Math.round(kn)} Knoten. Gas!`);
    if (nah && tief && h > 20) {
      this.mahne('schnell', L.hoch < 300 && kn > v.anflug * 1.25, dt, 3, () => `${Math.round(kn)} Knoten, wir wollen ${v.anflug}. Gas weg.`);
      this.mahne('sinkt', f.steig < (f.T.duese ? -7.2 : -6.2), dt, 1.5, () => `Sinkrate! ${Math.round(-f.steig / FT * 60 / 100) * 100} Fuß pro Minute.`);
      this.mahne('unten', !f.fahrwerkRaus && L.weit < 5500, dt, 0.5, () => 'Die Räder sind noch drin!');
      if (f.fahrwerk > 0.98 && f.klappenStufe >= Math.min(this.klappenBis, f.T.klappen.length - 1)) this.einmal('klar', 'Drei grüne Lampen, Klappen stehen. Klar zur Landung.', 'gut');
    }
    // Reiseflug: ein bisschen reden. Ab und zu und nur, wenn gerade nichts zu tun ist.
    if (h > 900 && Math.abs(f.steig) < 1.5 && !nah) { this.reiseZeit += dt; if (this.reiseZeit > this.plauschBei && !this.war.plausch) { this.war.plausch = true; this.sag(this.K.plausch[Math.floor(this.w() * this.K.plausch.length)]); } }
  }
  // Was könnte man jetzt ansagen? { id, text } oder null. Es gibt immer nur einen Handgriff zur Zeit, der richtige zur richtigen Zeit.
  knopf(f) {
    const L = this.L, v = f.T.v, kn = f.ias / KN, voll = Math.min(this.klappenBis, f.T.klappen.length - 1); if (!L || f.amBoden || f.bruch || !this.oben || this.krank) return null;
    const jet = !!f.T.duese, mal = jet ? 1.7 : 1, an = L.letztes && L.weit < 22000 * (jet ? 1.3 : 1) && L.hoch < 1500 && this.war.klappenEin;      // im Anflug
    if (!an) {
      if (f.fahrwerkRaus && this.war.steigt) return { id: 'raederEin', text: '🗣️ „Fahrwerk ein!“' };
      if (!f.fahrwerkRaus && f.klappenStufe === 0) this.war.klappenEin = true;
      if (f.T.computer && this.ap && this.ap.plan && !this.ap.aktiv && f.klappenStufe === 0 && f.hoeheGrund > 460 && !this.war.route) return { id: 'route', text: '🗣️ „Autopilot: Flugplan!“' };
      return f.klappenStufe > 0 && f.hoeheGrund > 120 && kn > v.abheben * (jet ? 1.3 : 1.12) ? { id: 'klappenEin', text: '🗣️ „Klappen ein!“' } : null;
    }
    if (f.klappenStufe === 0 && kn < v.klappenMax - 4) return { id: 'klappenAus', text: `🗣️ „Klappen ${f.T.klappen[1]}!“` };
    if (jet && f.klappenStufe === 1 && kn < 172 && !f.fahrwerkRaus && !L.ein) return { id: 'klappenAus', text: `🗣️ „Klappen ${f.T.klappen[2]}!“` };
    if (!f.fahrwerkRaus && L.weit < 15000 && (!jet || L.ein) && kn < v.fahrwerkMax - 4) return { id: 'raederAus', text: '🗣️ „Fahrwerk raus!“' };
    if (f.fahrwerkRaus && f.klappenStufe < voll && L.weit < (f.klappenStufe === 1 ? 11000 : 7500) * mal && kn < v.klappenMax - 8) return { id: 'klappenAus', text: `🗣️ „Klappen ${f.T.klappen[f.klappenStufe + 1]}!“` };
    return null;
  }
  // Der Kollege macht den Handgriff und sagt ihn zurück
  druecke(f) {
    const k = this.knopf(f); if (!k) return null; const stufe = f.klappenStufe;
    if (k.id === 'route') { this.war.route = true; this.sag(this.ap.schalte('route', f) ? 'Autopilot fliegt den Plan. Klappen und Räder sagst du an.' : 'Der Flugcomputer mag gerade nicht. Flieg noch ein Stück von Hand.'); return k.id; }
    if (k.id === 'raederEin') { f.fahrwerkRaus = false; this.sag('Fahrwerk kommt rein.'); } else if (k.id === 'raederAus') { f.fahrwerkRaus = true; this.sag('Fahrwerk fährt aus. Gleich haben wir drei grüne.'); }
    else if (k.id === 'klappenEin') { f.klappenStufe = 0; this.war.klappenEin = true; this.sag('Klappen sind drin.'); } else { f.klappenStufe = stufe + 1; this.sag(`Klappen ${f.T.klappen[stufe + 1]}.`); }
    return k.id;
  }
  // Nach dem Flug: 1 bis 3 Sterne vom Kapitän und ein Satz
  zeugnis(landung) {
    const n = this.fehler.size, sterne = n === 0 && landung >= 4 ? 3 : n <= 2 && landung >= 3 ? 2 : 1;
    return { sterne, text: `${this.K.bild} ${this.K.name}: „${this.K.zeugnis[sterne - 1]}“`, name: this.K.name };
  }
}
