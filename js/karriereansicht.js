// Flugsimulator – die Karriere auf dem Bildschirm: die Seite „Karriere“ (Kopf, Schwarzes Brett, Lizenzen, Kontobuch) und die Abrechnung
// nach dem Flug. Gerechnet wird in js/karriere.js.
import { LIZENZEN, hat, kannAnmelden, lizenzVon, suchPreis } from './karriere.js';
import { BITTEN } from './auftraege.js';
import { platzVon } from './region.js';
import { LACKIERUNGEN, AUSBAUTEN, hatLack, hatAusbau } from './hangar.js';
import { KUNDEN, HERZEN, GESCHENK, kundeVon, herzen, herzText } from './kunden.js';
import { FLUGZEUGE } from './flugzeuge.js';
import { WETTER } from './atmosphaere.js';

const el = (tag, cls, text, eltern) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (eltern) eltern.appendChild(e); return e; };
export const euro = n => (n < 0 ? '−' : '') + Math.abs(Math.round(n)).toLocaleString('de-DE') + ' €';

// ziel = { rang, naechster } aus js/laufbahn.js: Es gibt nur eine Leiter, die Karriere ist ein Stück davon.
// tu = { fliege(job), neueAngebote(), anmelden(id), pruefung(L), frei() }, offen = darf man schon Karriere fliegen?
export function maleKarriere(k, K, offen, tu, ziel) {
  k.innerHTML = '';
  if (!offen) {
    el('p', '', 'Zahlende Kunden vertrauen nur jemandem, der allein fliegen kann. Schaff zuerst den Rang „Alleinflieger“: die geführte Platzrunde und die acht Lektionen der Flugschule.', k);
    el('button', '', '🎓 Zur Flugschule', k).onclick = tu.schule; el('button', 'klein', 'Ich kann schon fliegen: Karriere jetzt freischalten', k).onclick = tu.frei; return;
  }
  if (K.nachricht) el('p', 'kNachricht', K.nachricht, k);
  const z = el('div', 'akZahlen', null, k);
  for (const [wert, was] of [[euro(K.geld), 'auf dem Konto'], [`${K.ruf} von 100`, 'Ruf'], [ziel.rang.name, `${K.jobs} ${K.jobs === 1 ? 'Job' : 'Jobs'} erledigt`], [platzVon(K.ort).name, 'hier steht dein Flugzeug']]) { const d = el('div', '', null, z); el('b', '', wert, d); el('span', '', was, d); }
  if (ziel.naechster.art === 'karriere' && ziel.naechster.fuer) { const N = ziel.naechster, d = el('p', 'kZiel', null, k); el('b', '', `Nächster Rang: ${N.fuer.name}. `, d); el('span', '', `${N.bedingung.text}. ${N.text}`, d); }
  tu.dienst(k); if (K.umlauf) return;      // im Dienst zählt nur der Dienstplan
  el('h2', '', `Schwarzes Brett in ${platzVon(K.ort).name}`, k);
  const b = el('div', 'kBrett', null, k);
  for (const j of K.brett) {
    const x = el('button', 'kJob', null, b); x.onclick = () => tu.fliege(j); el('i', '', j.bild, x); const t = el('div', '', null, x);
    el('b', '', j.name, t); el('span', '', j.text, t); if (j.kunde) el('small', 'kunde', `${kundeVon(j.kunde).name} ${herzText(herzen(K, j.kunde))}`, t); el('small', '', `${j.nm} NM, etwa ${j.min} min · ${j.zeit === 'nacht' ? '🌙 Nacht · ' : ''}${WETTER[j.wetter].name}`, t); if (j.flugzeug) el('small', '', `🛩️ Du fliegst den ${FLUGZEUGE[j.flugzeug].name}${j.typ === 'jet' && hat(K, 'kapitaen') ? ' als Kapitän' : ''}`, t); el('small', 'bitte', BITTEN[j.bitte].text + ' (Bonus)', t);
    el('em', '', euro(j.lohn), x);
  }
  if (!K.brett.length) el('p', '', 'Hier hängt gerade nichts. Schau nach neuen Angeboten.', b);
  { const p = suchPreis(K), b = el('button', 'klein', p ? `↻ Andere Angebote suchen (${euro(p)})` : '↻ Andere Angebote suchen (einmal je Flug umsonst)', k); b.disabled = K.geld < p; b.onclick = tu.neueAngebote; }
  el('p', 'hinweis', 'Vom Lohn gehen Sprit und Landegebühr ab. Je besser dein Ruf, desto höher der Lohn. Neue Angebote gibt es dort, wo du landest.', k);
  { // Stammkunden: Wer noch kein Herz hat, steht nur als Zahl da
    const da = KUNDEN.filter(q => herzen(K, q.id)), d = el('details', '', null, k); d.open = da.length > 0; el('summary', '', `Stammkunden (${da.length} von ${KUNDEN.length})`, d);
    el('p', 'hinweis', `Erfüllst du einem Kunden seine Bitte, bekommst du ein Herz. Je Herz zahlt er 5 % mehr, beim ${HERZEN}. gibt es ein Geschenk (${euro(GESCHENK)}).`, d);
    for (const q of da) { const z = el('div', 'kKunde', null, d); el('i', '', q.bild, z); const t = el('div', '', null, z); el('b', '', `${q.name} ${herzText(herzen(K, q.id))}`, t); el('span', '', `„${q.saetze[herzen(K, q.id) - 1]}“`, t); }
  }
  el('h2', '', 'Lizenzen', k);
  for (const L of LIZENZEN) {
    const da = hat(K, L.id), an = K.lizenzen[L.id] === 'angemeldet', d = el('div', 'akStufe' + (da ? ' da' : an || kannAnmelden(K, L) ? ' jetzt' : ''), null, k); d.id = 'lizenz-' + L.id; el('i', '', L.bild, d);
    const t = el('div', '', null, d); el('b', '', L.name + (da ? ' ✔' : ''), t); el('span', '', da ? 'Bringt dir: ' + L.bringt : L.text + ' Bringt: ' + L.bringt + '.', t); if (da) continue;
    if (an) { el('button', '', `▶ ${L.pruefung.name} beginnen`, t).onclick = () => tu.pruefung(L); el('p', '', L.pruefung.kommando ? 'Bestanden mit guten Entscheidungen und einer heilen Landung. Wo du landest, entscheidest du. Wiederholen kostet nichts.' : L.pruefung.aufgabe ? `Bestanden mit mindestens ${L.pruefung.sterne} Sternen. Wiederholen kostet nichts.` : `Bestanden mit mindestens 3 Sternen und: ${BITTEN[L.pruefung.bitte].text} Wiederholen kostet nichts.`, t); continue; }
    for (const w of [...L.wenn, { text: `${euro(L.kosten)} Prüfungsgebühr`, ist: K => K.geld, soll: L.kosten }]) el('p', w.ist(K) >= w.soll ? 'ok' : '', `${w.ist(K) >= w.soll ? '☑' : '☐'} ${w.text}${w.soll > 1 ? ` (${Math.min(w.soll, w.ist(K))} von ${w.soll})` : ''}`, t);
    if (kannAnmelden(K, L)) el('button', '', `Zur Prüfung anmelden (${euro(L.kosten)})`, t).onclick = () => tu.anmelden(L.id);
  }
  maleHangar(k, K, tu);
  if (K.buch.length) { const d = el('details', '', null, k); el('summary', '', 'Kontobuch', d); for (const x of K.buch) { const zeile = el('div', 'kZeile', null, d); el('span', '', x.text, zeile); el('b', x.betrag < 0 ? 'minus' : '', x.betrag ? euro(x.betrag) : '', zeile); } }
}

// Ein kleines Flugzeug von der Seite in den Farben einer Lackierung
const bildchen = L => `<svg viewBox="0 0 120 46" aria-hidden="true"><path d="M14 22 L6 4 L18 4 L34 18 L84 15 Q104 16 109 25 Q104 33 84 33 L40 32 Z" fill="${L.grund || '#f4f5f7'}" stroke="#0007"/>
<path d="M6 4 L18 4 L25 10 L10 12 Z M22 25 L108 23 Q108 27 104 29 L70 27 Z" fill="${L.streifen || '#1d4fa0'}"/><path d="M40 28.5 L100 30.5 L84 32 Z" fill="${L.zweit || '#d8322a'}"/>
<path d="M62 17 L78 16 L85 21 L62 22 Z" fill="#33414f"/><path d="M50 15 L88 13 L88 16 L50 18 Z" fill="${L.grund || '#f4f5f7'}" stroke="#0007"/><circle cx="96" cy="38" r="4" fill="#15181c"/><circle cx="66" cy="38" r="4.5" fill="#15181c"/></svg>`;
function maleHangar(k, K, tu) {
  el('h2', '', 'Hangar', k); el('p', 'hinweis', 'Hier gibst du Geld aus, wenn du gerade für keine Lizenz sparst. Eine Lackierung gilt für alle deine Flugzeuge.', k);
  const l = el('div', 'hLacke', null, k);
  for (const L of LACKIERUNGEN) {
    const da = hatLack(K, L.id), an = K.lack === L.id, b = el('button', an ? 'an' : '', null, l); b.innerHTML = bildchen(L); b.disabled = !an && !da && K.geld < L.preis; b.onclick = () => { if (!an) tu.lackiere(L.id); };
    el('b', '', L.name, b); el('span', '', L.text, b); el('em', '', an ? 'So fliegst du ✔' : da ? 'Umlackieren' : euro(L.preis), b);
  }
  const g = el('div', 'kBrett', null, k);
  for (const A of AUSBAUTEN) {
    const da = hatAusbau(K, A.id), b = el('button', 'kJob hAusbau' + (da ? ' da' : ''), null, g); b.disabled = da || K.geld < A.preis; b.onclick = () => tu.baueAus(A.id);
    el('i', '', A.bild, b); const t = el('div', '', null, b); el('b', '', A.name, t); el('span', '', A.text, t); el('em', '', da ? '✔' : euro(A.preis), b);
  }
}

// Die Abrechnung in der Nachbesprechung. A = Ergebnis von rechneAb, K = Stand danach
export function maleAbrechnung(k, A, K) {
  const d = el('div', 'abrechnung', null, k); el('b', 'kTitel', '💶 Abrechnung', d); if (A.warum) el('p', '', A.warum, d);
  let summe = 0; for (const z of A.zeilen) { summe += z.betrag; const x = el('div', 'kZeile', null, d); el('span', '', z.text, x); el('b', z.betrag < 0 ? 'minus' : '', euro(z.betrag), x); }
  const s = el('div', 'kZeile summe', null, d); el('span', '', `Auf dem Konto: ${euro(K.geld)}`, s); el('b', summe < 0 ? 'minus' : '', (summe > 0 ? '+' : '') + euro(summe), s);
  el('p', '', `Dein Ruf: ${K.ruf} von 100${A.ruf ? ` (${A.ruf > 0 ? '+' : '−'}${Math.abs(A.ruf)})` : ''}`, d);
  if (A.herz) { const z = el('div', 'kKunde', null, d); el('i', '', A.herz.kunde.bild, z); const t = el('div', '', null, z); el('b', '', `${A.herz.kunde.name} ${herzText(A.herz.herzen)}`, t); el('span', '', `„${A.herz.satz}“`, t); }
  if (A.lizenz) el('p', 'gut', `🎉 Prüfung bestanden! Neue Lizenz: ${lizenzVon(A.lizenz).name}. Das bringt dir: ${lizenzVon(A.lizenz).bringt}.`, d);
}
