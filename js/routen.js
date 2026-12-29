// Flugsimulator – Routen-Vorschläge für den Flugplaner (ohne three.js, damit die Prüfwerkzeuge sie auch rechnen können).
// Kristian: „seinen Flug selbst manuell zusammenstellen, mit Hilfestellung – also von, nach und Routenoptionen“.
// Zu einem Start- und einem Zielplatz rechnet `routen` ein paar Wege aus, die man so auch echt fliegen würde:
//   direkt          = gerade Linie (am kürzesten, aber man muss den Kurs genau halten)
//   funkfeuer       = über ein Funkfeuer, das kaum Umweg kostet (dort kann man die Nadel benutzen)
//   sicht           = von Ort zu See zu Ort entlang der Linie (gut zu sehen aus dem Fenster)
//   tief            = außen um hohes Gelände herum, damit man tiefer fliegen darf
// Jeder Vorschlag hat ids (für E.plan.ids), einen Namen, einen Satz und die Rechnung aus navigation.js (Strecke, Zeit, Mindesthöhe).
import { PUNKTE, FEUER, punktVon, rechne } from './navigation.js';
import { NM } from './region.js';

export const UMWEG_FEUER = 0.35;   // höchstens so viel länger als direkt (35 %) darf der Weg über ein Funkfeuer sein
export const UMWEG_TIEF = 0.4;     // … und der Weg um die Berge
export const TIEF_GEWINN = 500;    // so viele Fuß muss die Mindesthöhe sinken, damit der Weg um die Berge vorgeschlagen wird

// Wo liegt p neben der Linie a → b? t = 0 am Anfang, 1 am Ende; d = Abstand in Metern; umweg = so viel länger wird der Weg über p
function nebenLinie(a, b, p) {
  const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1, t = ((p.x - a.x) * dx + (p.z - a.z) * dz) / L2;
  const L = Math.sqrt(L2), d = Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
  return { t, d, umweg: (Math.hypot(p.x - a.x, p.z - a.z) + Math.hypot(b.x - p.x, b.z - p.z)) / L - 1 };
}

export function routen(vonId, nachId, hoehe, wind, flugzeug = null) {
  const A = punktVon(vonId), B = punktVon(nachId); if (!A || !B || vonId === nachId) return [];
  const D = Math.hypot(B.x - A.x, B.z - A.z), aus = [];
  const dazu = (art, name, text, ids) => {
    if (aus.some(r => r.ids.join() === ids.join())) return;
    const R = rechne({ punkte: ids.map(punktVon), hoehe, sprit: Infinity, flugzeug }, wind);
    aus.push({ art, name, text, ids, R, nm: R.weit, min: R.zeit, mindest: R.mindest });
  };
  dazu('direkt', 'Direkt', 'Die gerade Linie: am kürzesten, aber unterwegs hilft dir nichts beim Kurs-Halten.', [vonId, nachId]);
  // Über ein Funkfeuer mit dem kleinsten Umweg
  let feuer = null;
  for (const F of FEUER) { const n = nebenLinie(A, B, F); if (n.t > 0.12 && n.t < 0.88 && n.umweg < UMWEG_FEUER && (!feuer || n.umweg < feuer.umweg)) feuer = { F, umweg: n.umweg }; }
  if (feuer) dazu('funkfeuer', `Über das Funkfeuer ${feuer.F.id}`, `Zum Sender ${feuer.F.name} und von dort weiter: Die Nadel im Funkfeuer-Kasten zeigt dir den Weg (${Math.round(feuer.umweg * 100)} % Umweg).`, [vonId, feuer.F.id, nachId]);
  // Entlang von Orten und Seen: je etwa 15 NM ein Punkt, den man aus dem Fenster gut erkennt, nah an der Linie
  const zahl = Math.max(1, Math.min(4, Math.round(D / (15 * NM)) - 0)), weit = Math.max(6000, D * 0.12), sicht = [];
  for (let i = 1; i <= zahl; i++) {
    const t = i / (zahl + 1), x = A.x + (B.x - A.x) * t, z = A.z + (B.z - A.z) * t;
    let best = null, bd = weit;
    for (const p of PUNKTE) { if ((p.art !== 'ort' && p.art !== 'see') || sicht.includes(p.id)) continue; const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } }
    if (best && nebenLinie(A, B, best).t > 0.05 && nebenLinie(A, B, best).t < 0.95) sicht.push(best.id);
  }
  sicht.sort((a, b) => nebenLinie(A, B, punktVon(a)).t - nebenLinie(A, B, punktVon(b)).t);
  if (sicht.length) dazu('sicht', 'Entlang von Orten und Seen', `Von ${sicht.map(id => punktVon(id).name).join(' über ')}: Was du auf der Karte siehst, findest du aus dem Fenster wieder.`, [vonId, ...sicht, nachId]);
  // Um hohes Gelände herum: der eine Umweg-Punkt, mit dem man am tiefsten fliegen darf
  const direkt = aus[0].mindest; let tief = null;
  for (const p of PUNKTE) {
    if (p.id === vonId || p.id === nachId || p.art === 'gipfel') continue;
    const n = nebenLinie(A, B, p); if (n.t < 0.1 || n.t > 0.9 || n.umweg > UMWEG_TIEF) continue;
    const R = rechne({ punkte: [A, p, B], hoehe, sprit: Infinity, flugzeug }, wind);
    if (!tief || R.mindest < tief.R.mindest || (R.mindest === tief.R.mindest && n.umweg < tief.umweg)) tief = { p, R, umweg: n.umweg };
  }
  if (tief && tief.R.mindest <= direkt - TIEF_GEWINN)
    dazu('tief', `Um die Berge (über ${tief.p.name})`, `Außen herum statt über das hohe Gelände: Du darfst ${direkt - tief.R.mindest} ft tiefer fliegen (${Math.round(tief.umweg * 100)} % Umweg).`, [vonId, tief.p.id, nachId]);
  return aus;
}
