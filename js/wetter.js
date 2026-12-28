// Flugsimulator – Wolken, Sicht, Tageszeit und die Wetteransage. Ohne Grafik, damit auch die Prüfwerkzeuge damit rechnen können.
// Stufe 5 aus dem Konzept („Wetter und Instrumente“, seit 07.12.2026).
// Das Wetter selbst (Wind, Böen) steht in atmosphaere.js (WETTER). Dort hat ein Wetter jetzt auch:
//   decke = Untergrenze der Wolkendecke in Fuß über dem Startplatz (ohne decke: keine geschlossene Decke, nur Haufenwolken)
//   dicke = so viele Meter dick ist die Wolkenschicht
//   sicht = Sicht in Metern unter den Wolken (ohne sicht: 50 km)
import { FT } from './flugzeuge.js';

export const SICHT_KLAR = 50000;

// Tageszeiten: Wie dunkel wird alles (Farbe, mit der das Bild malgenommen wird), welche Lichter brennen.
// Gemalt wird das in welt.js – hier stehen nur die Zahlen.
export const ZEITEN = {
  tag: { name: 'Tag', dunkel: [1, 1, 1], lichter: false, orte: 0, sterne: 0 },
  abend: { name: 'Abenddämmerung', dunkel: [0.90, 0.85, 0.88], lichter: true, orte: 0.7, sterne: 0 },
  nacht: { name: 'Nacht', dunkel: [0.1, 0.12, 0.2], lichter: true, orte: 1, sterne: 1 }
};

// Die Wolkendecke für einen Flug: unten und oben in Spiel-Metern (Höhe 0 = Lerchenfeld). basis = Höhe des Startplatzes.
// Gibt null zurück, wenn es keine geschlossene Decke gibt.
export function wolkenDecke(w, basis = 0) {
  if (!w || !w.decke) return null;
  const unten = basis + w.decke * FT;
  return { unten, oben: unten + (w.dicke || 600) };
}
export const sichtVon = w => (w && w.sicht) || SICHT_KLAR;

// Ist das Flugzeug (Höhe y in Spiel-Metern) gerade in der Wolke?
export const inWolke = (y, decke) => !!decke && y > decke.unten && y < decke.oben;

// Darf man nach Sicht fliegen? Vereinfacht nach den deutschen Regeln für den Luftraum um einen Flugplatz:
// mindestens 5 km Sicht und die Wolken nicht tiefer als 1500 Fuß über dem Platz. Sonst nur nach Instrumenten (ILS).
export const VFR_SICHT = 5000, VFR_DECKE = 1500;
// deckeFt = Untergrenze der Wolken über diesem Platz in Fuß (ohne Angabe: so wie im Wetter)
export function sichtflug(w, deckeFt) {
  const s = sichtVon(w), d = deckeFt ?? (w && w.decke ? w.decke : Infinity);
  if (s < VFR_SICHT) return { erlaubt: false, grund: `Sicht nur ${kmText(s)}` };
  if (d < VFR_DECKE) return { erlaubt: false, grund: `Wolken schon ab ${runde100(d)} Fuß` };
  return { erlaubt: true, grund: '' };
}

// Kann man aus dem Flugzeug die Bahn sehen? Unter den Wolken und nicht weiter weg als die Sicht.
// weit = Meter bis zur Schwelle, y = Höhe des Flugzeugs (Spiel-Meter)
export function bahnInSicht(y, weit, w, decke) {
  if (decke && y >= decke.unten) return false;
  return weit <= sichtVon(w) * 1.1;
}

const kmText = m => m >= 10000 ? 'mehr als 10 km' : m >= 1000 ? (m / 1000).toFixed(m % 1000 ? 1 : 0).replace('.', ',') + ' km' : Math.round(m / 100) * 100 + ' m';
const runde100 = ft => Math.max(100, Math.round(ft / 100) * 100);
const dreistellig = g => String((Math.round(g / 10) * 10 + 360) % 360 || 360).padStart(3, '0');

// Die Wetteransage am Platz in Kurzform (wie die automatische Ansage auf einem großen Flughafen, vereinfacht).
// P = Flugplatz (region.js), w = Wetter, basis = Höhe des Startplatzes (Spiel-Meter), ils = ILS dieser Bahn oder null,
// bahn = Bahnnummer in Betrieb. Die Temperatur ist geschätzt (15 Grad am Meer, 2 Grad weniger je 1000 Fuß).
export function wetterAnsage(P, w, zeit, { basis = 0, ils = null, bahn = null, buchstabe = 'Alpha' } = {}) {
  const decke = wolkenDecke(w, basis), ueber = decke ? (decke.unten - P.hoehe) / FT : null;
  const temp = Math.round(15 - P.meer / 0.3048 / 1000 * 2 - (zeit === 'nacht' ? 5 : zeit === 'abend' ? 2 : 0));
  const teile = [`${P.name}, Information ${buchstabe}`];
  teile.push(w.kn ? `Wind ${dreistellig(w.aus)} Grad, ${w.kn} Knoten` + (w.boe > 4 ? `, Böen ${w.kn + w.boe}` : '') : 'Wind still');
  teile.push('Sicht ' + kmText(sichtVon(w)));
  if (decke) teile.push(ueber > 0 ? `bedeckt ${runde100(ueber)} Fuß` : 'Platz in den Wolken');
  else teile.push(w.unruhe > 0.6 ? 'einzelne Haufenwolken' : 'kaum Wolken');
  teile.push(`Temperatur ${temp}`, 'QNH 1013');
  if (bahn) teile.push((ils ? 'ILS-Anflug ' : 'Piste ') + bahn);
  const vfr = sichtflug(w, decke ? ueber : Infinity);
  teile.push(vfr.erlaubt ? 'Sichtflug erlaubt' : `Sichtflug nicht erlaubt (${vfr.grund}), nur Instrumentenanflug`);
  return teile.join('. ') + '.';
}
