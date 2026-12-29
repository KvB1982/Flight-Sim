// Prüft die Bodenkarte (js/bodenkarte.js): Auf jedem Flugplatz führt der Weg in beide Richtungen über Asphalt (oder Rollgras),
// beginnt und endet richtig, wird beim Abrollen kürzer und schickt einen nie quer über die Wiese.
//   node tools/boden.mjs          alle Plätze (laut = jeden Weg als Text)
import { PLAETZE, platzWelt } from '../js/region.js';
import { flaechen, grundriss } from '../js/flugplaetze.js';
import { rollRoute, rollText } from '../js/bodenkarte.js';

const laut = process.argv.includes('laut'); let n = 0, fehler = 0;
const ok = (gut, text) => { n++; if (!gut) { fehler++; console.log('✘ ' + text); } };
for (const P of PLAETZE) {
  const F = [...flaechen(P).filter(o => o.art !== 'linie'), { x: 0, z: P.lang / 2, w: P.breit, l: P.lang }];
  const fest = (x, z) => F.some(o => Math.abs(x - o.x) <= o.w / 2 + 1.5 && Math.abs(z - o.z) <= o.l / 2 + 1.5);
  const pruefe = (R, name) => {
    ok(R.namen.length === R.punkte.length - 1, `${name}: jedes Stück hat einen Namen`);
    R.punkte.forEach(([x1, z1], i) => { if (!i) return; const [x0, z0] = R.punkte[i - 1], m = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 10); let daneben = 0;
      for (let k = 0; k <= m; k++) if (!fest(x0 + (x1 - x0) * k / m, z0 + (z1 - z0) * k / m)) daneben++;
      ok(!daneben, `${name}: Stück ${i} (${R.namen[i - 1]}) liegt auf dem Rollweg`); });
  };
  for (const ende of [0, 1]) for (const art of ['ab', 'an']) {
    const name = `${P.name} ${P.bahnen[ende]} ${art}`, R = rollRoute(P, ende, art), l = R.punkte[R.punkte.length - 1], a = R.punkte[0];
    pruefe(R, name); if (laut) console.log(name + ': ' + rollText(P, ende, R, null));
    ok(!/undefined|NaN/.test(rollText(P, ende, R, null)), `${name}: Text vollständig`);
    if (art === 'ab') ok(Math.abs(l[0]) < 1 && a[0] === P.vorfeld.x && (ende ? l[1] > P.lang * 0.45 : l[1] < P.lang * 0.55), `${name}: vom Vorfeld auf die Bahn, genug Bahn übrig`);
    else ok(l[0] === P.vorfeld.x && l[1] === P.vorfeld.z && Math.abs(a[0]) < 1, `${name}: von der Bahn zur Parkposition`);
    // Den Weg abrollen: alle 25 m neu fragen. Der Rest muss kürzer werden und auf dem Rollweg bleiben.
    let rest = Infinity, sauber = true, kuerzer = true, text = true;
    for (let i = 1; i < R.punkte.length; i++) { const [x0, z0] = R.punkte[i - 1], [x1, z1] = R.punkte[i], lang = Math.hypot(x1 - x0, z1 - z0), m = Math.ceil(lang / 25);
      for (let k = 0; k < m; k++) { const lx = x0 + (x1 - x0) * k / m, lz = z0 + (z1 - z0) * k / m, [x, z] = platzWelt(P, lx, lz), Q = rollRoute(P, ende, art, { x, z, v: 5 });
        if (Q.fertig) continue;
        if (Q.lang > rest + 5 && !(art === 'an' && Math.abs(lx) < P.breit)) kuerzer = false; rest = Q.lang;      // (auf der Bahn darf der nächste Abzweig weiter weg sein)
        for (let j = 1; j < Q.punkte.length; j++) { const p = Q.punkte[j - 1], q = Q.punkte[j]; if (!fest((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) sauber = false; }
        if (/undefined|NaN/.test(rollText(P, ende, Q, { x, z }))) text = false; } }
    ok(kuerzer, `${name}: beim Rollen wird der Weg kürzer`); ok(sauber, `${name}: unterwegs immer auf dem Rollweg`); ok(text, `${name}: Text unterwegs vollständig`);
  }
  // Schnell gelandet: Der Abzweig liegt vor dem Flugzeug und nicht hinter ihm
  for (const ende of [0, 1]) for (const s of [200, P.lang * 0.4, P.lang * 0.6]) { const lz = ende ? P.lang - s : s, [x, z] = platzWelt(P, 0, lz), R = rollRoute(P, ende, 'an', { x, z, v: 25 }), q = P.quer[R.quer];
    ok(ende ? q <= lz : q >= lz, `${P.name}: Abzweig vor dem Flugzeug (${Math.round(s)} m)`); }
  ok(rollRoute(P, 0, 'an', { ...(([x, z]) => ({ x, z }))(platzWelt(P, P.vorfeld.x, P.vorfeld.z)), v: 0 }).fertig, `${P.name}: Parkposition erreicht`);
  // Nachts: Masten am Vorfeld, und keiner steht auf einer Rollfläche der kleinen Flugzeuge oder im Haus
  const M = grundriss(P).filter(o => o.art === 'flutlicht'); ok(M.length > 0, `${P.name}: Licht am Vorfeld`);
  for (const m of M) ok(Math.hypot(m.x - P.vorfeld.x, m.z - P.vorfeld.z) > 25 && !grundriss(P).some(o => o.haus && o.w && Math.abs(m.x - o.x) < o.w / 2 && Math.abs(m.z - o.z) < o.l / 2), `${P.name}: Mast bei ${m.x}, ${Math.round(m.z)} steht frei`);
}
console.log(fehler ? `${fehler} von ${n} Prüfungen schlugen fehl` : `Bodenkarte: alle ${n} Prüfungen in Ordnung`); process.exit(fehler ? 1 : 0);
