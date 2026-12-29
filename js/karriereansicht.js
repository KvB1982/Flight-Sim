// Flugsimulator – die Karriere auf dem Bildschirm: die Seite „Karriere“ (Kopf, Schwarzes Brett, Lizenzen, Kontobuch) und die Abrechnung
// nach dem Flug. Gerechnet wird in js/karriere.js.
import { LIZENZEN, hat, kannAnmelden, lizenzVon, suchPreis } from './karriere.js';
import { BITTEN } from './auftraege.js';
import { platzVon } from './region.js';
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
  el('h2', '', `Schwarzes Brett in ${platzVon(K.ort).name}`, k);
  const b = el('div', 'kBrett', null, k);
  for (const j of K.brett) {
    const x = el('button', 'kJob', null, b); x.onclick = () => tu.fliege(j); el('i', '', j.bild, x); const t = el('div', '', null, x);
    el('b', '', j.name, t); el('span', '', j.text, t); el('small', '', `${j.nm} NM, etwa ${j.min} min · ${j.zeit === 'nacht' ? '🌙 Nacht · ' : ''}${WETTER[j.wetter].name}`, t); if (j.flugzeug) el('small', '', `🛩️ Du fliegst den ${FLUGZEUGE[j.flugzeug].name}`, t); el('small', 'bitte', BITTEN[j.bitte].text + ' (Bonus)', t);
    el('em', '', euro(j.lohn), x);
  }
  if (!K.brett.length) el('p', '', 'Hier hängt gerade nichts. Schau nach neuen Angeboten.', b);
  { const p = suchPreis(K), b = el('button', 'klein', p ? `↻ Andere Angebote suchen (${euro(p)})` : '↻ Andere Angebote suchen (einmal je Flug umsonst)', k); b.disabled = K.geld < p; b.onclick = tu.neueAngebote; }
  el('p', 'hinweis', 'Vom Lohn gehen Sprit und Landegebühr ab. Je besser dein Ruf, desto höher der Lohn. Neue Angebote gibt es dort, wo du landest.', k);
  el('h2', '', 'Lizenzen', k);
  for (const L of LIZENZEN) {
    const da = hat(K, L.id), an = K.lizenzen[L.id] === 'angemeldet', d = el('div', 'akStufe' + (da ? ' da' : an || kannAnmelden(K, L) ? ' jetzt' : ''), null, k); d.id = 'lizenz-' + L.id; el('i', '', L.bild, d);
    const t = el('div', '', null, d); el('b', '', L.name + (da ? ' ✔' : ''), t); el('span', '', da ? 'Bringt dir: ' + L.bringt : L.text + ' Bringt: ' + L.bringt + '.', t); if (da) continue;
    if (an) { el('button', '', `▶ ${L.pruefung.name} beginnen`, t).onclick = () => tu.pruefung(L); el('p', '', L.pruefung.aufgabe ? `Bestanden mit mindestens ${L.pruefung.sterne} Sternen. Wiederholen kostet nichts.` : `Bestanden mit mindestens 3 Sternen und: ${BITTEN[L.pruefung.bitte].text} Wiederholen kostet nichts.`, t); continue; }
    for (const w of [...L.wenn, { text: `${euro(L.kosten)} Prüfungsgebühr`, ist: K => K.geld, soll: L.kosten }]) el('p', w.ist(K) >= w.soll ? 'ok' : '', `${w.ist(K) >= w.soll ? '☑' : '☐'} ${w.text}${w.soll > 1 ? ` (${Math.min(w.soll, w.ist(K))} von ${w.soll})` : ''}`, t);
    if (kannAnmelden(K, L)) el('button', '', `Zur Prüfung anmelden (${euro(L.kosten)})`, t).onclick = () => tu.anmelden(L.id);
  }
  if (K.buch.length) { const d = el('details', '', null, k); el('summary', '', 'Kontobuch', d); for (const x of K.buch) { const zeile = el('div', 'kZeile', null, d); el('span', '', x.text, zeile); el('b', x.betrag < 0 ? 'minus' : '', x.betrag ? euro(x.betrag) : '', zeile); } }
}

// Die Abrechnung in der Nachbesprechung. A = Ergebnis von rechneAb, K = Stand danach
export function maleAbrechnung(k, A, K) {
  const d = el('div', 'abrechnung', null, k); el('b', 'kTitel', '💶 Abrechnung', d); if (A.warum) el('p', '', A.warum, d);
  let summe = 0; for (const z of A.zeilen) { summe += z.betrag; const x = el('div', 'kZeile', null, d); el('span', '', z.text, x); el('b', z.betrag < 0 ? 'minus' : '', euro(z.betrag), x); }
  const s = el('div', 'kZeile summe', null, d); el('span', '', `Auf dem Konto: ${euro(K.geld)}`, s); el('b', summe < 0 ? 'minus' : '', (summe > 0 ? '+' : '') + euro(summe), s);
  el('p', '', `Dein Ruf: ${K.ruf} von 100${A.ruf ? ` (${A.ruf > 0 ? '+' : '−'}${Math.abs(A.ruf)})` : ''}`, d);
  if (A.lizenz) el('p', 'gut', `🎉 Prüfung bestanden! Neue Lizenz: ${lizenzVon(A.lizenz).name}. Das bringt dir: ${lizenzVon(A.lizenz).bringt}.`, d);
}
