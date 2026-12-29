// Flugsimulator – der Hangar (ohne Grafik): wofür man in der Karriere Geld ausgibt, wenn man gerade keine Lizenz braucht.
// Lackierungen ändern nur das Aussehen aller eigenen Flugzeuge. Ausbauten helfen im Alltag ein wenig – kein Rang und keine Lizenz verlangt sie.
// Eine neue Lackierung ist ein Eintrag in LACKIERUNGEN, ein neuer Ausbau ein Eintrag in AUSBAUTEN (und die eine Stelle in js/karriere.js, die ihn benutzt).
// Alles steht im Stand der Karriere: K.lacke, K.lack (die gerade benutzte), K.ausbau. Was man gekauft hat, bleibt.

// grund = Rumpf und Flügel, streifen = die großen Streifen, zweit = der schmale zweite Streifen (nur die Lerche hat einen)
export const LACKIERUNGEN = [
  { id: 'werk', name: 'Ab Werk', preis: 0, text: 'So kam jedes Flugzeug aus der Fabrik.' },
  { id: 'sonne', name: 'Sonnengelb', preis: 90, grund: '#ffd23c', streifen: '#22262c', zweit: '#ffffff', text: 'Dich sieht man schon von Weitem.' },
  { id: 'wald', name: 'Waldgrün', preis: 120, grund: '#f1ead6', streifen: '#1f6b3d', zweit: '#c9a227', text: 'Creme und Grün, wie die alten Buschflugzeuge.' },
  { id: 'feuer', name: 'Feuerrot', preis: 160, grund: '#d8322a', streifen: '#ffffff', zweit: '#22262c', text: 'Rot mit weißen Streifen.' },
  { id: 'himmel', name: 'Himmelblau', preis: 220, grund: '#8ccbf0', streifen: '#ffffff', zweit: '#ff7a2f', text: 'Von unten fast unsichtbar.' },
  { id: 'nacht', name: 'Mitternacht', preis: 350, grund: '#26365c', streifen: '#e3b341', zweit: '#f4f1e4', text: 'Dunkelblau mit Gold, für die Nachtpost.' },
  { id: 'kapitaen', name: 'Kapitän', preis: 800, grund: '#2b2d33', streifen: '#d4a83a', zweit: '#d4a83a', text: 'Schwarz und Gold. Mehr geht nicht.' }
];
export const AUSBAUTEN = [
  { id: 'schutz', bild: '🛡️', name: 'Versicherung', preis: 180, text: 'Ein Schaden kostet dich nur noch 50 € statt 150 €.' },
  { id: 'karte', bild: '🎟️', name: 'Dauerkarte fürs Landen', preis: 260, text: 'Du zahlst überall nur noch die halbe Landegebühr.' },
  { id: 'anzeige', bild: '📰', name: 'Anzeige in der Zeitung', preis: 350, text: 'Am Schwarzen Brett hängen fünf Angebote statt vier.' },
  { id: 'sitze', bild: '💺', name: 'Bequeme Sitze', preis: 500, text: 'Fluggäste zahlen 15 % mehr.' }
];
export const lackVon = K => LACKIERUNGEN.find(L => L.id === K.lack) || LACKIERUNGEN[0];
export const hatLack = (K, id) => id === 'werk' || !!K.lacke[id];
export const hatAusbau = (K, id) => !!K.ausbau[id];
