// Flugsimulator – das Ende der Karriere (Konzept Stufe 9): Mit dem Rang „Kapitän“ bekommt man vier Streifen, einen Brief von Jule und einen Rückblick.
// Danach geht das Spiel weiter, aber der Weg vom Flugschüler zum Kapitän ist geschafft. Die Seite bleibt in der Pilotenakte erreichbar.
import { RAENGE, ABZEICHEN, rangVon } from './laufbahn.js';
import { LIZENZEN, hat } from './karriere.js';
import { PLAETZE, platzVon } from './region.js';
import { stunden } from './akteansicht.js';

const el = (tag, cls, text, eltern) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (eltern) eltern.appendChild(e); return e; };
export const istKapitaen = D => RAENGE[rangVon(D)].id === 'kapitaen';

// Was Jule schreibt. Sie hat nachgesehen: Der Brief passt zu dem, was man wirklich geflogen ist.
export function brief(D) {
  const a = D.a, lieblich = Object.entries(a.plaetze).sort((x, y) => y[1] - x[1])[0], S = [];
  S.push('Hallo Kapitän,', 'das schreibe ich zum ersten Mal, und es fühlt sich gut an.');
  S.push(`Ich habe in deiner Akte geblättert. ${stunden(a.zeit)} in der Luft und ${a.landungen} Landungen. Die erste habe ich noch genau im Kopf. Du auch, oder?`);
  if (a.weich !== null) S.push(`Deine weichste hatte ${a.weich} Fuß pro Minute. ${a.weich < 60 ? 'Da hätte ich gern daneben gesessen. Gemerkt hätte ich wohl nichts.' : 'Das ist weicher als die meisten Sofas.'}`);
  if (lieblich) S.push(`Am häufigsten warst du in ${platzVon(lieblich[0]).name}, ${lieblich[1]}-mal. Die kennen dich dort inzwischen beim Namen.`);
  S.push('Früher hast du mich gefragt, was du tun sollst. Heute fragen sie dich. Die gute Nachricht: Du weißt es. Die noch bessere: Wenn du es einmal nicht weißt, sagst du es laut. Das macht einen Kapitän aus, nicht die Streifen.');
  S.push('Die Lerche steht noch hier. Vollgetankt.', 'Deine Jule');
  return S;
}

// tu = { lerche(), weiter() }
export function maleAbschied(k, D, tu) {
  k.innerHTML = ''; const a = D.a, wann = id => a.rangAm && a.rangAm[id] ? new Date(a.rangAm[id]).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const s = el('div', 'abStreifen', null, k); for (let i = 0; i < 4; i++) el('i', '', null, s).style.animationDelay = `${0.4 + i * 0.5}s`;
  el('h2', 'abTitel', 'Kapitän', k); el('p', 'abUnter', wann('kapitaen') ? `seit dem ${wann('kapitaen')}` : '', k);
  const b = el('div', 'abBrief', null, k); for (const z of brief(D)) el('p', '', z, b);
  const g = el('div', 'reihe', null, k); el('button', 'start', '🛩️ Eine Runde mit der Lerche, im Abendlicht', g).onclick = tu.lerche; el('button', '', 'Weiter im Dienst', g).onclick = tu.weiter;
  el('h2', '', 'Dein Weg', k);
  for (const R of RAENGE) { const d = el('div', 'akStufe da', null, k); el('i', '', R.bild, d); const t = el('div', '', null, d); el('b', '', R.name, t); el('span', '', [wann(R.id), R.text].filter(Boolean).join(' · '), t); }
  el('h2', '', 'Zusammengezählt', k); const z = el('div', 'akZahlen', null, k);
  for (const [w, was] of [[stunden(a.zeit), 'in der Luft'], [a.fluege, 'Flüge'], [a.landungen, 'Landungen'], [a.fuenf, 'davon mit 5 Sternen'], [Math.round(a.nm).toLocaleString('de-DE') + ' NM', 'geplante Strecken'], [`${D.plaetze} von ${PLAETZE.length}`, 'Plätze besucht'], [D.K.jobs, 'Jobs erledigt'], [D.K.je.kapitaen || 0, 'Flüge als Kapitän'],
    [`${LIZENZEN.filter(L => hat(D.K, L.id)).length} von ${LIZENZEN.length}`, 'Lizenzen'], [`${Object.keys(a.abzeichen).length} von ${ABZEICHEN.length}`, 'Abzeichen'], [D.sterne, 'Sterne in den Herausforderungen'], [D.K.umlaeufe || 0, 'ganze Dienste']]) { const d = el('div', '', null, z); el('b', '', String(w), d); el('span', '', was, d); }
}
