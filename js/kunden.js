// Flugsimulator – die Stammkunden der Karriere (ohne Grafik). Manche Angebote am Schwarzen Brett kommen von Leuten, die man wiedertrifft.
// Kommt ihr Job gut an (ans Ziel und die Bitte erfüllt), gibt es ein Herz. Je Herz zahlen sie 5 % mehr, und sie erzählen ein Stück weiter.
// Beim fünften Herz gibt es ein Geschenk. Ein Herz verliert man nie wieder. Der Stand steht in K.kunden = { Kennung: Herzen }.
//
// Ein neuer Kunde ist ein Eintrag hier: jobs = je Job-Art (JOBS in js/karriere.js) [Name des Jobs, Spruch auf dem Banner], {ziel} und {motiv} werden eingesetzt.
// saetze = was er nach dem ersten, zweiten … fünften Herz sagt (genau fünf)
export const HERZEN = 5, MEHR_JE_HERZ = 0.05, GESCHENK = 250;
export const KUNDEN = [
  { id: 'resi', bild: '🧀', name: 'Käserei Resi', jobs: { bote: ['Resis Bergkäse nach {ziel}'] }, saetze: [
    'Kein einziger Laib hat eine Delle! Dich merke ich mir.', 'Mein neuer Käse heißt „Wolke“. Rate mal, warum.', 'Mein Sohn will jetzt auch Pilot werden. Vorher wollte er Käse werden.',
    'Ich habe den ersten Preis bei der Käseschau gewonnen. Der Käse kam ja auch pünktlich an.', 'Im Laden hängt jetzt ein Bild von deinem Flugzeug, gleich neben der Kuh.'] },
  { id: 'vogel', bild: '🐾', name: 'Tierärztin Dr. Vogel', jobs: { bote: ['Impfstoff nach {ziel}'], nachtpost: ['Nacht-Notfall: Medizin nach {ziel}'], kurier: ['Serum für ein krankes Fohlen in {ziel}'] }, saetze: [
    'Die Kälber sind geimpft. Sie finden dich trotzdem nett.', 'Ein Esel hat meinen Rucksack gefressen. Zum Glück flog die Medizin mit dir.', 'Das Fohlen steht wieder! Ohne dich wäre das knapp geworden.',
    'Drei Dörfer, eine Nacht, und du warst jedes Mal da.', 'Das Fohlen hat jetzt einen Namen. Es heißt wie dein Flugzeug: Lerche.'] },
  { id: 'blitz', bild: '📸', name: 'Reporter Jonas Blitz', jobs: { foto: ['Titelbild: {motiv}'] }, saetze: [
    'Gestochen scharf! Sonst sieht man bei mir nur Daumen.', 'Titelseite! Mein Chef hat zum ersten Mal gelächelt.', 'Auf dem Bild winkt ein Mann vom Dach. Er wollte nur die Rinne putzen.',
    'Ich bin für einen Preis vorgeschlagen. Das Wort „wir“ steht dreimal in meiner Rede.', 'Gewonnen! Der Pokal ist zu groß für mein Auto. Fliegst du ihn nach Hause?'] },
  { id: 'toni', bild: '🎪', name: 'Festwirtin Toni', jobs: { banner: ['Tonis Festzelt-Werbung über {motiv}', 'HEUTE BEI TONI: KNÖDEL!'] }, saetze: [
    'Zweihundert Leute kamen, und alle wollten Knödel.', 'Heute kamen dreihundert. Ich habe jetzt einen zweiten Topf.', 'Ein Mann dachte, das Banner sei nur für ihn. Er bekam seinen Knödel umsonst.',
    'Der Bürgermeister will auch so ein Banner. Ich habe gesagt: Hinten anstellen.', 'Der neue Knödel ist fertig. Er ist rund wie eine Platzrunde und heißt auch so.'] },
  { id: 'kira', bild: '🪂', name: 'Springerin Kira', jobs: { springer: ['Kiras Mannschaft über {motiv}'] }, saetze: [
    'Genau in den Kreis! Sonst lande ich immer beim Nachbarn.', 'Wir üben jetzt einen Stern zu viert. Bisher ist es eher eine Kartoffel.', 'Der Stern klappt! Oma hat ihn vom Garten aus gesehen.',
    'Nächste Woche ist Meisterschaft. Wir haben nur einen Wunsch: Du fliegst.', 'Zweiter Platz! Den ersten hatte ein Hund mit Fallschirm. Das ist auch gerecht.'] },
  { id: 'huber', bild: '👨‍👩‍👧', name: 'Familie Huber', jobs: { rundflug: ['Hubers Rundflug: {motiv}'] }, saetze: [
    'Lena hat die ganze Zeit gezählt: 41 Kühe und ein Traktor.', 'Papa hatte diesmal die Augen offen. Meistens.', 'Lena hat ein Flugzeug gemalt. Du sitzt drin und hast sehr große Ohren.',
    'Wir nehmen Opa mit. Er war siebzig Jahre lang dagegen und will jetzt am Fenster sitzen.', 'Opa will wissen, ab wann man Pilot werden kann. Und Lena auch.'] },
  { id: 'adler', bild: '💼', name: 'Direktorin Adler', jobs: { reise: ['Direktorin Adler nach {ziel}'], charter: ['Direktorin Adler und ihre Leute nach {ziel}'] }, saetze: [
    'Pünktlich. Das sage ich selten.', 'Ich habe im Flug geschlafen. Das ist ein Lob.', 'Meine Leute streiten sich, wer beim nächsten Mal mitdarf.',
    'Ich habe die Bahnkarte gekündigt.', 'Ich war früher Flugschülerin und habe aufgehört. Morgen fange ich wieder an. Ihretwegen.'] }
];
export const kundeVon = id => KUNDEN.find(k => k.id === id);
export const herzen = (K, id) => (K.kunden || {})[id] || 0;
export const herzText = n => '❤️'.repeat(n) + '🤍'.repeat(HERZEN - n);
// Der Job kam gut an: ein Herz dazu. Zurück: { kunde, herzen, satz, geschenk } oder null, wenn schon alle da sind
export function herzDazu(K, id) {
  const k = kundeVon(id), n = herzen(K, id); if (!k || n >= HERZEN) return null;
  K.kunden = { ...K.kunden, [id]: n + 1 }; return { kunde: k, herzen: n + 1, satz: k.saetze[n], geschenk: n + 1 === HERZEN ? GESCHENK : 0 };
}
