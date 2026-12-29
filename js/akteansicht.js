// Flugsimulator – die Pilotenakte auf dem Bildschirm: der Kopf der Startseite (Rang und nächster Schritt), die Seite „Pilotenakte“
// und die Belohnung in der Nachbesprechung. Gerechnet wird in js/laufbahn.js.
import { RAENGE, ABZEICHEN, rangVon, anteil, erfuellt, naechster } from './laufbahn.js';
import { PLAETZE } from './region.js';
import { LIZENZEN, hat } from './karriere.js';

const el = (tag, cls, text, eltern) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (eltern) eltern.appendChild(e); return e; };
const stand = (b, D) => `${Math.min(b.soll, Math.floor(b.ist(D)))} von ${b.soll}${b.einheit ? ' ' + b.einheit : ''}`;
const balken = (wert, eltern) => { const b = el('div', 'akBalken', null, eltern); el('i', '', null, b).style.width = Math.round(wert * 100) + '%'; };
export const stunden = sek => { const m = Math.floor(sek / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };

// Neuer Rang und neue Abzeichen als kleine Schilder
export function maleLohn(k, lohn) {
  k.innerHTML = '';
  if (lohn.rang) { const d = el('div', 'lohn rang', null, k); el('i', '', lohn.rang.bild, d); const t = el('div', '', null, d); el('b', '', `Neuer Rang: ${lohn.rang.name}!`, t); el('span', '', lohn.rang.text, t); }
  for (const a of lohn.abzeichen) { const d = el('div', 'lohn', null, k); el('i', '', a.bild, d); const t = el('div', '', null, d); el('b', '', `Neues Abzeichen: ${a.name}`, t); el('span', '', a.text, t); }
}

// Oben auf der Startseite: links der Rang mit Balken, rechts der große Knopf für den nächsten Schritt
export function maleKopf(D, lohn, weiter, akte) {
  const k = document.getElementById('akteKopf'), nr = rangVon(D), R = RAENGE[nr], Z = RAENGE[nr + 1], N = naechster(D);
  k.innerHTML = '';
  if (lohn.rang || lohn.abzeichen.length) maleLohn(el('div', 'akNeu', null, k), lohn);
  const reihe = el('div', 'akReihe', null, k);
  const r = el('button', 'akRang', null, reihe); r.onclick = akte;
  el('i', '', R.bild, r); const t = el('div', '', null, r); el('b', '', R.name, t);
  el('span', '', Z ? `Auf dem Weg: ${Z.name} ${Z.bild}` : 'Höchster Rang erreicht', t); balken(Z ? anteil(Z, D) : 1, t);
  const w = el('button', 'akWeiter', null, reihe); w.id = 'bWeiter'; w.onclick = weiter;
  el('small', '', 'Dein nächster Schritt', w); el('b', '', '▶ ' + N.titel, w);
  el('span', '', N.text, w);
  if (N.bedingung) el('small', '', `Für „${N.fuer.name}“: ${N.bedingung.text}${N.bedingung.soll > 1 ? ` (${stand(N.bedingung, D)})` : ''}`, w);
}

// Die Seite „Pilotenakte“: Zahlen, Ränge mit Bedingungen, Abzeichen
// zeigeEnde = Knopf zum Rückblick, den es erst als Kapitän gibt
export function maleAkte(k, D, zeigeEnde) {
  k.innerHTML = ''; if (rangVon(D) === RAENGE.length - 1) el('button', '', '👨‍✈️ Dein Rückblick als Kapitän', k).onclick = zeigeEnde; const a = D.a, nr = rangVon(D);
  const z = el('div', 'akZahlen', null, k);
  for (const [wert, was] of [[stunden(a.zeit), 'in der Luft'], [a.fluege, a.fluege === 1 ? 'Flug' : 'Flüge'], [a.landungen, 'Landungen auf der Bahn'], [a.weich === null ? '–' : `${a.weich} ft/min`, 'weichste Landung'],
    [a.serieBest, 'beste Serie mit 4 Sternen'], [`${D.plaetze} von ${PLAETZE.length}`, 'Plätze besucht'], [a.auftraege, a.auftraege === 1 ? 'Auftrag erledigt' : 'Aufträge erledigt'], [a.ueberraschungen, 'Aufgaben unterwegs'],
    [`${LIZENZEN.filter(L => hat(D.K, L.id)).length} von ${LIZENZEN.length}`, 'Lizenzen'], [D.K.jobs, D.K.jobs === 1 ? 'Job erledigt' : 'Jobs erledigt']]) { const d = el('div', '', null, z); el('b', '', String(wert), d); el('span', '', was, d); }
  el('h2', '', 'Dein Weg', k);
  RAENGE.forEach((R, i) => {
    const d = el('div', 'akStufe' + (i <= nr ? ' da' : i === nr + 1 ? ' jetzt' : ''), null, k); el('i', '', R.bild, d);
    const t = el('div', '', null, d); el('b', '', R.name + (i === nr ? ' – das bist du' : ''), t); el('span', '', R.text, t);
    if (i > nr) for (const b of R.bedingungen) el('p', erfuellt(b, D) ? 'ok' : '', `${erfuellt(b, D) ? '☑' : '☐'} ${b.text}${b.soll > 1 ? ` (${stand(b, D)})` : ''}`, t);
  });
  el('h2', '', `Abzeichen (${Object.keys(a.abzeichen).length} von ${ABZEICHEN.length})`, k);
  const g = el('div', 'akAbzeichen', null, k);
  for (const x of ABZEICHEN) { const hat = !!a.abzeichen[x.id], d = el('div', hat ? 'da' : '', null, g); el('i', '', hat ? x.bild : '🔒', d); const t = el('div', '', null, d); el('b', '', x.name, t); el('span', '', x.text, t); }
}
