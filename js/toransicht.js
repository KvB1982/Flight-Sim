// Flugsimulator – die Knöpfe zur Abfertigung am Tor (js/abfertigung.js): oben die Uhr, unten die Dienste, in der Mitte die Frage,
// wenn etwas schiefgeht. Dazu der Dienstplan auf der Karriere-Seite und die Auswertung nach jedem Flug (js/umlauf.js).
import { DIENSTE, PLAN_MIN } from './abfertigung.js';
import { flugJetzt, uhrText, spaet, luftBisNacht, NACHTRUHE, PUENKTLICH, GEHALT, FLUEGE, FIRMEN } from './umlauf.js';
import { platzVon } from './region.js';
import { WETTER } from './atmosphaere.js';
import { FLUGZEUGE } from './flugzeuge.js';

const el = (tag, cls, text, eltern) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (eltern) eltern.appendChild(e); return e; };
const euro = n => Math.round(n).toLocaleString('de-DE') + ' €', ZEIT = { tag: '☀️ Tag', abend: '🌆 Abend', nacht: '🌙 Nacht' };
const nach = F => platzVon(F.punkte.at(-1)).name, von = F => platzVon(F.punkte[0]).name;
export const laune = froh => (froh >= 80 ? '😀' : froh >= 60 ? '🙂' : froh >= 40 ? '😐' : '😠') + ` ${Math.round(froh)} von 100`;

export class TorAnsicht {
  // tu = { starte(id), antworte(i), menue() }
  constructor(k, tu) { this.k = k; this.tu = tu; this.stand = ''; }
  auf(U, A) {
    const k = this.k; this.U = U; this.A = A; k.innerHTML = ''; this.stand = ''; k.classList.add('an'); document.body.classList.add('am-tor');
    const kopf = el('div', 'tKopf', null, k), F = flugJetzt(U); this.uhr = el('b', 'tUhr', '', kopf); const t = el('div', '', null, kopf);
    el('b', '', `${F.nummer} nach ${nach(F)}`, t); this.spaet = el('span', '', '', t); this.froh = el('span', 'tFroh', '', kopf); el('button', 'klein', '✕ Menü', kopf).onclick = this.tu.menue;
    this.sagt = el('p', 'tSagt', (this.erst ? this.erst + ' ' : `Willkommen in ${von(F)}. `) + 'Gib jetzt die Dienste frei – was gleichzeitig geht, spart Zeit.', k); this.erst = '';
    this.frage = el('div', 'tFrage', null, k); const d = el('div', 'tDienste', null, k); this.knopf = {};
    for (const D of DIENSTE) { const b = el('button', '', null, d); b.onclick = () => { b.blur(); this.tu.starte(D.id); }; const bal = el('i', 'tBalken', null, b); el('em', '', D.bild, b); const x = el('div', '', null, b); this.knopf[D.id] = { b, bal, name: el('b', '', D.name, x), text: el('span', '', '', x) }; }
  }
  zu() { this.k.classList.remove('an'); this.k.innerHTML = ''; document.body.classList.remove('am-tor'); }
  male() {
    const { U, A } = this, F = flugJetzt(U), jetzt = U.uhr + A.min, kommt = Math.round(jetzt - F.ab);
    for (const s of A.sagt.splice(0)) this.sagt.textContent = s;
    for (const D of DIENSTE) this.knopf[D.id].bal.style.width = A.anteil(D.id) * 100 + '%';
    const stand = [uhrText(jetzt), kommt, U.froh + A.froh, A.frage && A.frage.titel, ...A.d.map(d => d.zustand + (A.nein(d.id) ? 0 : 1) + Math.ceil(d.rest))].join(); if (stand === this.stand) return; this.stand = stand;
    this.uhr.textContent = uhrText(jetzt); this.spaet.textContent = kommt < 0 ? `Abflug ${uhrText(F.ab)}, noch ${-kommt} min` : kommt ? `Abflug war ${uhrText(F.ab)}: ${kommt} min zu spät` : `Abflug ${uhrText(F.ab)}: jetzt!`;
    this.spaet.className = kommt > PUENKTLICH ? 'rot' : kommt > 0 ? 'gelb' : ''; this.froh.textContent = laune(Math.max(0, Math.min(100, U.froh + A.froh)));
    for (const d of A.d) {
      const K = this.knopf[d.id], nein = A.nein(d.id), z = d.zustand; K.b.className = z === 'offen' ? nein ? 'zu' : 'geht' : z; K.b.disabled = z !== 'offen' || !!nein || !!A.frage;
      K.name.textContent = z === 'laeuft' ? d.D.laeuft : d.D.name; K.text.textContent = z === 'fertig' ? '✔ fertig' : z === 'laeuft' ? `noch ${Math.max(1, Math.ceil(d.rest))} min` : nein || `Los! (${d.D.dauer} min)`;
    }
    const f = this.frage; f.classList.toggle('an', !!A.frage); f.innerHTML = '';
    if (A.frage) { el('b', '', A.frage.titel, f); el('p', '', A.frage.text, f); const w = el('div', '', null, f); A.frage.knoepfe.forEach((q, i) => { const b = el('button', '', q.text, w); b.onclick = () => this.tu.antworte(i); }); }
  }
}

// Der Dienstplan auf der Karriere-Seite. U = der laufende Umlauf oder null. tu = { neu(), weiter(), abgeben() }
export function maleDienstplan(k, U, tu) {
  el('h2', '', U ? `Dienst bei der ${FIRMEN[U.art || 'reiher']}` : 'Dienst bei der Fluggesellschaft', k);
  if (!U) {
    el('p', '', `Ein ganzer Arbeitstag: vier Linienflüge, dazwischen fertigst du die Maschine am Boden ab. Um ${uhrText(NACHTRUHE)} Uhr beginnt die Nachtruhe. ${euro(GEHALT.flug)} je Flug, dazu bis zu ${euro(GEHALT.puenktlich + GEHALT.froh)} Bonus.`, k);
    const w = el('div', 'wahl', null, k); for (const a of [...tu.mit].reverse()) el('button', 'an', `🗓️ Dienst mit dem ${FLUGZEUGE[a].name}`, w).onclick = () => tu.neu(a); return;
  }
  const p = el('div', 'dPlan', null, k);
  U.fluege.forEach((F, i) => {
    const L = U.logbuch[i], z = el('div', L ? 'da' : i === U.nr ? 'jetzt' : '', null, p); el('i', '', L ? '✔' : i === U.nr ? '▶' : `${i + 1}`, z); const t = el('div', '', null, z); el('b', '', `${von(F)} – ${nach(F)}`, t);
    el('span', '', L ? `Am Tor um ${uhrText(L.an)} Uhr, ${L.spaet > PUENKTLICH ? L.spaet + ' min zu spät' : 'pünktlich'}. Landung ${'★'.repeat(L.landung)}${'☆'.repeat(5 - L.landung)}` : `Ab ${uhrText(F.ab)}, an ${uhrText(F.an)} · ${ZEIT[F.zeit]} · ${WETTER[F.wetter].name}`, t);
  });
  const v = spaet(U); el('p', '', `Es ist ${uhrText(U.uhr)} Uhr. ` + (v > PUENKTLICH ? `Ihr seid ${v} Minuten zu spät. ` : v ? `${v} Minuten Verspätung, das gilt noch als pünktlich. ` : 'Alles pünktlich. ') + `Fluggäste: ${laune(U.froh)}.` + (v > PUENKTLICH && U.nr ? ' ' + nachtText(U) : ''), k);
  const w = el('div', 'wahl', null, k); el('button', 'an', U.tor ? '🚪 Ans Tor: Abfertigung' : `✈️ Flug ${U.nr + 1} von ${FLUEGE} beginnen`, w).onclick = tu.weiter; el('button', '', 'Dienst abgeben', w).onclick = tu.abgeben;
}
const nachtText = U => { const l = luftBisNacht(U); return l >= 0 ? `Bis zur Nachtruhe bleiben ${l} Minuten Luft.` : `So schafft ihr es nicht vor der Nachtruhe. Ihr müsst ${-l} Minuten aufholen!`; };

// Nach dem Flug: E = Ergebnis von gelandet() in js/umlauf.js, U = der Umlauf danach (null = Dienst vorbei)
export function maleUmlauf(k, E, U) {
  const d = el('div', 'abrechnung', null, k), log = U ? U.logbuch : E.logbuch; el('b', 'kTitel', E.ende ? E.abbruch ? '🗓️ Dienst beendet' : `🗓️ Feierabend!  ${'★'.repeat(E.sterne)}${'☆'.repeat(3 - E.sterne)}` : `🗓️ Flug ${log.length} von ${FLUEGE} geschafft`, d);
  for (const t of E.texte) el('p', '', t, d);
  for (const L of log) { const z = el('div', 'kZeile', null, d); el('span', '', `${L.text}, am Tor ${uhrText(L.an)}`, z); el('b', L.spaet > PUENKTLICH ? 'minus' : '', L.spaet ? `+${L.spaet} min` : 'pünktlich', z); }
  if (U) { const v = spaet(U); el('p', v > PUENKTLICH ? '' : 'gut', v > PUENKTLICH ? `${v} Minuten zu spät. Am Tor kannst du etwas aufholen: Der Plan rechnet mit ${PLAN_MIN} Minuten. ${nachtText(U)}` : 'Ihr liegt im Plan.', d); el('p', '', `Fluggäste: ${laune(U.froh)}`, d); return; }
  for (const z of E.zeilen) { const x = el('div', 'kZeile', null, d); el('span', '', z.text, x); el('b', '', '+' + euro(z.betrag), x); }
  const s = el('div', 'kZeile summe', null, d); el('span', '', 'Heute verdient', s); el('b', '', euro(E.geld), s); if (!E.abbruch) el('p', '', `Fluggäste: ${laune(E.froh)}`, d); if (E.ruf) el('p', '', `Dein Ruf: ${E.ruf > 0 ? '+' : '−'}${Math.abs(E.ruf)}`, d);
}
