// Flugsimulator – der Flugplaner auf dem Bildschirm: links die Karte zum Antippen, rechts der Plan Schritt für Schritt (SCHRITTE).
// Die Rechnung selbst (Kurs, Zeit, Sprit) steht in navigation.js, die Karte malt karte.js.
import { Karte } from './karte.js';
import { routen } from './routen.js';
import { flugplan, bahnOrt, uhr } from './flugplan.js';
import { PLAETZE } from './region.js';
import { rechne, punktNah, punktVon, AUSFLUEGE, grad3, NAVI_STUFEN } from './navigation.js';
import { WETTER } from './atmosphaere.js';
import { ZEITEN } from './wetter.js';
import { FT, GRAD, literVoll } from './flugzeuge.js';

const $ = id => document.getElementById(id);
const ART = { platz: 'Flugplatz', feuer: 'Funkfeuer', ort: 'Ort', see: 'See', gipfel: 'Gipfel' };
const el = (tag, cls, text, eltern) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (eltern) eltern.appendChild(e); return e; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const SPRIT_MAX = 200;       // so viele Liter passen in den Tank (150 kg)

// Eine Karte mit dem Finger oder der Maus bedienen: ziehen = schieben, Mausrad oder zwei Finger = näher und weiter,
// kurzer Tipp = wennTipp(x, z) mit dem Ort in der Welt. Gibt nichts zurück; nach jeder Änderung wird neu() gerufen.
export function bediene(canvas, karte, neu, wennTipp) {
  const finger = new Map(); let weg = 0, abstand = 0;
  canvas.addEventListener('pointerdown', ev => { finger.set(ev.pointerId, [ev.clientX, ev.clientY]); weg = finger.size > 1 ? 99 : 0; abstand = 0; try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* egal */ } });
  canvas.addEventListener('pointermove', ev => {
    const alt = finger.get(ev.pointerId); if (!alt) return;
    finger.set(ev.pointerId, [ev.clientX, ev.clientY]);
    if (finger.size === 1) { const dx = ev.clientX - alt[0], dy = ev.clientY - alt[1]; weg += Math.abs(dx) + Math.abs(dy); if (weg > 6) { karte.schiebe(dx, dy); neu(); } }
    else if (finger.size === 2) {
      const [a, b] = [...finger.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), r = canvas.getBoundingClientRect();
      if (abstand > 0 && d > 0) { karte.zoome(abstand / d, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); neu(); }
      abstand = d;
    }
  });
  const hoch = ev => {
    if (!finger.has(ev.pointerId)) return;
    finger.delete(ev.pointerId); abstand = 0;
    if (ev.type === 'pointerup' && weg <= 6 && finger.size === 0 && wennTipp) { const r = canvas.getBoundingClientRect(), [x, z] = karte.welt(ev.clientX - r.left, ev.clientY - r.top); wennTipp(x, z); }
  };
  canvas.addEventListener('pointerup', hoch); canvas.addEventListener('pointercancel', hoch);
  canvas.addEventListener('wheel', ev => { const r = canvas.getBoundingClientRect(); karte.zoome(Math.exp(ev.deltaY * 0.0015), ev.clientX - r.left, ev.clientY - r.top); neu(); ev.preventDefault(); }, { passive: false });
}

// Die Schritte des Flugplaners (Kristian: „die Erstellung des Flugplans in einen klaren strukturierten Prozess in Phasen,
// so dass man Schritt für Schritt durchgeführt wird, was alles entschieden werden muss“). frage = was man in diesem Schritt entscheidet.
export const SCHRITTE = [
  { id: 'route', name: 'Route', frage: 'Von wo nach wo – und auf welchem Weg? Wähle Start und Ziel, dann einen der Vorschläge oder tippe eigene Wegpunkte auf die Karte.' },
  { id: 'wetter', name: 'Wetter', frage: 'Woher kommt der Wind und wie stark? Er bestimmt, welche Piste in Betrieb ist, wie viel du vorhalten musst und wie lange der Flug dauert.' },
  { id: 'hoehe', name: 'Höhe', frage: 'Wie hoch fliegst du? Mindestens 1000 ft über dem höchsten Gelände auf dem Weg. Höher heißt: längerer Steigflug, aber das Flugzeug ist oben schneller.' },
  { id: 'abflug', name: 'Abflug', frage: 'Wie kommst du vom Startplatz weg? Gestartet wird gegen den Wind. Schau dir an, wo du abdrehst und wie hoch du dann bist.' },
  { id: 'anflug', name: 'Anflug', frage: 'Wie kommst du am Ziel herunter? Welche Piste ist in Betrieb, von welcher Seite kommst du in die Platzrunde, wann sinkst du?' },
  { id: 'sprit', name: 'Tank', frage: 'Reicht der Sprit? Für den Flug und 30 Minuten Reserve. Und: beginnst du am geparkten Flugzeug oder gleich auf der Bahn?' },
  { id: 'fertig', name: 'Zeit & Los', kurz: 'Los', frage: 'Alles zusammen: Zeit, Kurse, Sprit. Wähle noch, wie viel dir das Navi hilft – dann los!' }
];

export class Planer {
  // E = Einstellungen (E.plan = { ids, hoehe, sprit }, E.wetter, E.navi, E.reiseStart), merke() speichert sie,
  // wennLos(plan) startet den Flug, tank() = so viele Liter sind im Tank des geparkten Flugzeugs
  // flugzeug() = Kennung des gewählten Flugzeugs (null = Lerche)
  constructor(E, merke, wennLos, wennZu, tank = () => 0, flugzeug = () => null) {
    this.flugzeug = flugzeug;
    this.E = E; this.merke = merke; this.tank = tank; this.karte = new Karte($('plBild')); this.an = false; this.schritt = 0;
    if (!E.plan || !Array.isArray(E.plan.ids) || E.plan.ids.some(id => !punktVon(id))) E.plan = { ids: [...AUSFLUEGE[0].punkte], hoehe: AUSFLUEGE[0].hoehe, sprit: 90 };
    bediene($('plBild'), this.karte, () => this.maleKarte(), (x, z) => this.tipp(x, z));
    $('plPlus').onclick = () => { this.karte.zoome(0.7); this.maleKarte(); }; $('plMinus').onclick = () => { this.karte.zoome(1.4); this.maleKarte(); };
    $('plAlles').onclick = () => { this.passe(); this.maleKarte(); };
    $('plLeer').onclick = () => { E.plan.ids = [E.plan.ids[0]]; this.neu(); };
    $('plUm').onclick = () => { E.plan.ids.reverse(); this.neu(true); };
    // Von und Nach: zwei Listen mit allen Flugplätzen
    for (const id of ['plVon', 'plNach']) { const s = $(id); s.innerHTML = ''; if (id === 'plNach') { const o = document.createElement('option'); o.value = ''; o.textContent = '– Ziel wählen –'; s.appendChild(o); }
      for (const P of PLAETZE) { const o = document.createElement('option'); o.value = P.id; o.textContent = P.name; s.appendChild(o); } }
    $('plVon').onchange = () => { const ids = E.plan.ids; ids[0] = $('plVon').value; if (ids.length > 1 && ids[ids.length - 1] === ids[0] && ids.length === 2) ids.pop(); this.neu(true); };
    $('plNach').onchange = () => { const ids = E.plan.ids, v = $('plNach').value; if (!v) return;
      if (ids.length > 1 && punktVon(ids[ids.length - 1]).art === 'platz') ids[ids.length - 1] = v; else ids.push(v); this.neu(true); };
    $('plTiefer').onclick = () => { E.plan.hoehe = Math.max(2500, E.plan.hoehe - 500); this.neu(); }; $('plHoeher').onclick = () => { E.plan.hoehe = Math.min(11000, E.plan.hoehe + 500); this.neu(); };
    $('plWeniger').onclick = () => { E.plan.sprit = Math.max(20, E.plan.sprit - 10); this.neu(); };
    $('plMehr').onclick = () => { E.plan.sprit = Math.min(this.flugzeug() ? literVoll(this.flugzeug()) : SPRIT_MAX, E.plan.sprit + 10); this.neu(); };
    $('plLos').onclick = () => { const p = this.plan(); if (rechne(p, WETTER[E.wetter]).ok) { this.zu(); wennLos(p); } };
    $('plZurueck').onclick = () => { this.zu(); wennZu(); };
    $('plVor').onclick = () => this.geheZu(this.schritt - 1); $('plWeiter').onclick = () => this.geheZu(this.schritt + 1);
    window.addEventListener('resize', () => { if (this.an) this.maleKarte(); });
  }
  // Beginnt der Flug am geparkten Flugzeug, zählt der echte Tank – getankt wird dann beim Außencheck, nicht im Planer
  get park() { return this.E.reiseStart !== 'bahn' && !this.flugzeug(); }
  plan() { const P = this.E.plan; return { punkte: P.ids.map(punktVon), hoehe: P.hoehe, sprit: this.park ? Infinity : P.sprit, flugzeug: this.flugzeug() }; }
  // Hat der Plan schon ein Ziel? (Start und Ziel sind Flugplätze, dazwischen mindestens ein Bein)
  hatZiel() { const ids = this.E.plan.ids; return ids.length > 1 && punktVon(ids[ids.length - 1]).art === 'platz'; }
  passe() { const p = this.plan().punkte; this.karte.passe(p.length > 1 ? p : PLAETZE.map(P => ({ x: P.mx, z: P.mz })), p.length > 1 ? 9000 : 12000); }
  auf(schritt = 0) { this.an = true; $('planer').classList.add('an'); this.schritt = schritt; this.gezeigt = null; this.neu(true); }
  zu() { this.an = false; $('planer').classList.remove('an'); }
  geheZu(n) { this.schritt = clamp(n, 0, SCHRITTE.length - 1); this.gezeigt = null; this.neu(); $('plSeite').scrollTop = 0; }
  // Auf die Karte getippt: Der nächste Punkt kommt in den Plan (nur im Schritt „Route“ – sonst zeigt die Karte Abflug oder Anflug)
  tipp(x, z) {
    if (SCHRITTE[this.schritt].id !== 'route') return;
    const p = punktNah(x, z, Math.max(2500, this.karte.mpp * 22)), ids = this.E.plan.ids; if (!p) return;
    if (ids[ids.length - 1] === p.id) return;                                  // derselbe Punkt zweimal hintereinander gibt kein Bein
    const letzter = punktVon(ids[ids.length - 1]);
    if (ids.length === 1 && p.art !== 'platz' && letzter.art === 'platz') { ids.push(p.id); this.neu(); return; }
    // Ein Wegpunkt gehört vor das Ziel. Ein Flugplatz ist das neue Ziel.
    if (p.art !== 'platz' && ids.length >= 2 && letzter.art === 'platz') { if (ids[ids.length - 2] === p.id) return; ids.splice(ids.length - 1, 0, p.id); } else ids.push(p.id);
    this.neu();
  }
  neu(passen) { this.merke(); this.rechnen(); if (passen) { this.karte.masse(); this.passe(); this.gezeigt = null; } this.maleSeite(); this.maleKarte(); }
  rechnen() {
    const E = this.E, wetter = WETTER[E.wetter]; this.R = rechne(this.plan(), wetter);
    this.F = this.hatZiel() ? flugplan(this.plan(), wetter) : null; if (this.F && !this.F.stuecke.length) this.F = null;
  }
  // Im Schritt „Abflug“ und „Anflug“ zeigt die Karte links den Platz mit dem Weg (wie die Anflugkarte im Flug), sonst die Route
  maleKarte() {
    const art = SCHRITTE[this.schritt].id, F = this.F, K = this.karte;
    if ((art === 'abflug' || art === 'anflug') && F) {
      const ab = art === 'abflug', A = ab ? F.abflug : F.anflug, P = ab ? F.start : F.ziel;
      if (this.gezeigt !== art) { this.gezeigt = art; K.masse(); K.passe(A.teile.flatMap(t => [t.a, t.b]).slice(ab ? 0 : 1).map(([x, z]) => ({ x, z })), 500); }
      const info = ab ? [`Abflug ${P.name}, Piste ${A.bahn}`, `danach Kurs ${grad3(A.kursRaus)}° · ${Math.round(A.hRaus / 10) * 10} ft`] : null;
      K.male({ anflugPlan: { teile: A.teile, ziel: P, bahn: A.bahn, hRunde: A.hRunde, jetzt: null, abflug: ab, info, bahnAnfang: bahnOrt(P, A.ende, 0, 0), bahnEnde: bahnOrt(P, A.ende, P.lang, 0) } });
      return;
    }
    if (this.gezeigt) { this.gezeigt = null; K.masse(); this.passe(); }
    K.male({ plan: this.plan().punkte });
  }
  // Wie steht es um jeden Schritt? 'ok', 'warn' (geht, aber schau hin) oder 'offen' (muss noch entschieden werden)
  stand() {
    const E = this.E, R = this.R, F = this.F, P = E.plan, aus = {};
    aus.route = this.hatZiel() ? 'ok' : 'offen';
    aus.wetter = 'ok';
    aus.hoehe = !this.hatZiel() ? 'offen' : P.hoehe < R.mindest ? 'warn' : 'ok';
    aus.abflug = F ? 'ok' : 'offen'; aus.anflug = F ? 'ok' : 'offen';
    aus.sprit = !this.hatZiel() ? 'offen' : (this.park ? this.tank() : P.sprit) < R.noetig ? 'warn' : 'ok';
    aus.fertig = R.ok && this.hatZiel() ? 'ok' : 'offen';
    return aus;
  }
  maleSeite() {
    const E = this.E, P = E.plan, plan = this.plan(), R = this.R, F = this.F, S = SCHRITTE[this.schritt], st = this.stand();
    // Die Schrittleiste oben: Nummer, Name, Haken oder Ausrufezeichen; antippen springt hin
    const leiste = $('plSchritte'); leiste.innerHTML = '';
    SCHRITTE.forEach((x, i) => { const b = el('button', (i === this.schritt ? 'an ' : '') + st[x.id], null, leiste);
      el('i', '', st[x.id] === 'ok' ? '✓' : st[x.id] === 'warn' ? '!' : String(i + 1), b); el('span', '', x.kurz || x.name, b); b.title = x.name; b.onclick = () => this.geheZu(i); });
    $('plFrage').innerHTML = ''; el('b', '', `Schritt ${this.schritt + 1} von ${SCHRITTE.length}: ${S.name}. `, $('plFrage')); el('span', '', S.frage, $('plFrage'));
    for (const d of document.querySelectorAll('.plSchritt')) d.style.display = d.dataset.schritt === S.id ? '' : 'none';
    $('plVor').style.visibility = this.schritt ? '' : 'hidden';
    $('plWeiter').style.display = this.schritt < SCHRITTE.length - 1 ? '' : 'none';
    $('plLos').style.display = this.schritt < SCHRITTE.length - 1 ? 'none' : '';   // im letzten Schritt steht „Losfliegen“ an der Stelle von „Weiter“
    $('plWeiter').disabled = S.id === 'route' && !this.hatZiel();
    $('plWeiter').textContent = this.schritt < SCHRITTE.length - 1 ? `Weiter: ${SCHRITTE[this.schritt + 1].name} →` : '';
    const zeile = (eltern, links, rechts, cls) => { const d = el('div', cls || '', null, eltern); el('b', '', links, d); el('span', '', rechts, d); return d; };
    const r10 = v => Math.round(v / 10) * 10, wind = WETTER[E.wetter], windText = wind.kn ? `Wind aus ${grad3(wind.aus * GRAD)}° mit ${wind.kn} kn` : 'kein Wind';

    // 1 Route
    if (S.id === 'route') {
      $('plVon').value = P.ids[0]; $('plNach').value = this.hatZiel() ? P.ids[P.ids.length - 1] : '';
      const box = $('plRouten'); box.innerHTML = '';
      if (!this.hatZiel()) el('p', 'hinweis', 'Wähle oben ein Ziel – dann kommen hier Vorschläge für den Weg.', box);
      else {
        const schl = [this.flugzeug(), P.ids[0], P.ids[P.ids.length - 1], P.hoehe, E.wetter].join();      // die Vorschläge nur neu rechnen, wenn sich Start, Ziel, Höhe oder Wind ändern
        if (this.routenVon !== schl) { this.routenVon = schl; this.vorschlaege = routen(P.ids[0], P.ids[P.ids.length - 1], P.hoehe, wind, this.flugzeug()); }
        const vor = this.vorschlaege, jetzt = P.ids.join();
        for (const r of vor) {
          const b = el('button', 'plRoute' + (r.ids.join() === jetzt ? ' an' : ''), null, box);
          el('b', '', r.name, b); el('small', '', `${r.nm.toFixed(0)} NM · ${Math.round(r.min)} min · mindestens ${r.mindest} ft`, b); el('span', '', r.text, b);
          b.onclick = () => { P.ids = [...r.ids]; this.neu(true); };
        }
        if (!vor.some(r => r.ids.join() === jetzt)) { const d = el('div', 'plRoute an eigen', null, box); el('b', '', 'Dein eigener Weg', d);
          el('small', '', `${R.weit.toFixed(0)} NM · ${Math.round(R.zeit)} min · mindestens ${R.mindest} ft`, d); el('span', '', 'Selbst zusammengestellt – mit den Punkten unten.', d); }
      }
      const liste = $('plPunkte'); liste.innerHTML = '';
      plan.punkte.forEach((p, i) => {
        const d = el('div', 'plPunkt', null, liste); el('i', '', i === 0 ? 'S' : i === plan.punkte.length - 1 && p.art === 'platz' ? 'Z' : String(i), d); el('span', '', p.name, d); el('small', '', ART[p.art], d);
        if (i > 0) { const x = el('button', 'klein', '✕', d); x.title = 'aus dem Plan nehmen'; x.onclick = () => { P.ids.splice(i, 1); this.neu(); }; }
      });
      const aus = $('plAusfluege'); aus.innerHTML = ''; let passt = null;
      for (const A of AUSFLUEGE) { const gleich = A.punkte.join() === P.ids.join(); if (gleich) passt = A;
        const b = el('button', gleich ? 'an' : '', A.name, aus); b.onclick = () => { P.ids = [...A.punkte]; P.hoehe = A.hoehe; this.neu(true); }; }
      $('plAusflugText').textContent = passt ? passt.text : 'Fertige Pläne zum Ausprobieren – sie füllen Route und Höhe auf einmal aus.';
    }
    // 2 Wetter
    if (S.id === 'wetter') {
      const w = $('plWetter'); w.innerHTML = '';
      for (const [key, W] of Object.entries(WETTER)) { const b = el('button', E.wetter === key ? 'an' : '', W.name, w); b.onclick = () => { E.wetter = key; this.neu(); }; }
      $('plWetterText').textContent = F ? `${windText}. Start in ${F.start.name} auf Piste ${F.bahnStart}, Landung in ${F.ziel.name} auf Piste ${F.bahnZiel} (immer gegen den Wind). `
        + `Unterwegs ${R.beine.some(b => Math.abs(b.vor) > 1.5 * GRAD) ? 'musst du vorhalten – der Steuerkurs ist ein paar Grad anders als die Linie auf der Karte.' : 'musst du kaum vorhalten.'}` : windText + '.';
      // Tageszeit: dieselbe Einstellung wie im Menü „Freier Flug“ (E.zeit) – eine Uhr, die im Flug weiterläuft, gibt es noch nicht
      if (!ZEITEN[E.zeit]) E.zeit = 'tag';
      const z = $('plZeit'); z.innerHTML = '';
      for (const [key, Z] of Object.entries(ZEITEN)) { const b = el('button', E.zeit === key ? 'an' : '', Z.name, z); b.onclick = () => { E.zeit = key; this.neu(); }; }
      $('plZeitText').textContent = E.zeit === 'nacht' ? 'Nachtflug: Du siehst die Lichter der Orte und der Bahn, vom Gelände fast nichts. Plane lieber etwas höher.'
        : E.zeit === 'abend' ? 'Abendlicht: noch hell genug zum Sehen, die Bahnlichter sind schon an.' : 'Heller Tag: am leichtesten zum Navigieren nach Sicht.';
    }
    // 3 Höhe
    if (S.id === 'hoehe') {
      $('plHoehe').textContent = `${P.hoehe} ft`;
      $('plHoeheText').textContent = `Mindesthöhe für diesen Weg: ${R.mindest} ft. ` + (P.hoehe < R.mindest ? 'Du planst zu tief – geh höher oder wähle im Schritt „Route“ den Weg um die Berge.' : `Gut. In ${P.hoehe} ft fliegst du mit ${R.reise.tempo} kn auf dem Fahrtmesser in Wahrheit ${Math.round(R.tas)} kn.`)
        + (F && F.gekuerzt ? ` Aber: Die Strecke ist zu kurz, um so hoch zu steigen – mehr als ${Math.floor(F.hoch / 100) * 100} ft schaffst du nicht.` : '')
        + (F ? ` Steigflug bis zur Reisehöhe etwa ${Math.round(R.steigMin)} min.` : '');
      const b = $('plHoeheBeine'); b.innerHTML = '';
      for (const x of R.beine) zeile(b, `${x.von.name} → ${x.nach.name}`, `höchstes Gelände ${Math.round(x.hoch / 100) * 100} ft, sicher ab ${Math.ceil((x.hoch + 1000) / 100) * 100} ft`, x.hoch + 1000 > P.hoehe ? 'rot' : '');
    }
    // 4 Abflug, 5 Anflug: Text, Stücke und Karte
    const teile = (box, A) => { box.innerHTML = ''; let t = 0;
      for (const q of A.teile) { zeile(box, `${uhr(t)} ${q.name}`, `${r10(q.h0)}${Math.abs(q.h1 - q.h0) > 5 ? ' → ' + r10(q.h1) : ''} ft · ${q.ias} kn · Klappen ${q.klappen}° · Kurs ${grad3(q.steuer)}° — ${q.tun}`); t += q.min; } };
    if (S.id === 'abflug' && F) {
      const A = F.abflug;
      $('plAbflugText').textContent = `${F.start.name}, Piste ${A.bahn} (${windText}). ` + (A.links ? 'Dein erster Punkt liegt hinter dir: Nach dem Start steigst du geradeaus und drehst dann links ab, wie in der Platzrunde.' : 'Nach dem Start steigst du geradeaus über das Bahnende hinaus und drehst dann auf deinen Kurs.')
        + ` Nach ${uhr(A.min)} min bist du ${A.nm.toFixed(1)} NM weg, etwa ${r10(A.hRaus)} ft hoch, und fliegst Kurs ${grad3(A.kursRaus)}° zum ersten Punkt.`;
      teile($('plAbflugTeile'), A);
    }
    if (S.id === 'anflug' && F) {
      const A = F.anflug;
      $('plAnflugText').textContent = `${F.ziel.name}, Piste ${A.bahn} (${windText}). Sinkflug beginnen etwa ${uhr(F.zeilen.find(z => z.art === 'tod')?.zeit ?? F.zeit - A.min)} min nach dem Start, `
        + `Platzrunde links herum in ${r10(A.hRunde)} ft. Ab 3 NM vor dem Platz fliegst du diese Stücke:`;
      teile($('plAnflugTeile'), A);
    }
    // 6 Sprit und Startort
    if (S.id === 'sprit') {
      const knoepfe = (id, liste, schluessel) => { const k = $(id); k.innerHTML = '';
        for (const [key, name] of Object.entries(liste)) { const b = el('button', E[schluessel] === key ? 'an' : '', name.split(':')[0], k); b.onclick = () => { E[schluessel] = key; this.neu(); }; } };
      knoepfe('plStart', { park: 'Am geparkten Flugzeug', bahn: 'Gleich auf der Bahn' }, 'reiseStart');
      $('plStart').style.display = this.flugzeug() ? 'none' : ''; $('plStartText').textContent = this.flugzeug() ? 'Mit diesem Flugzeug beginnst du immer auf der Bahn, mit laufendem Motor. Ein anderes Flugzeug wählst du im Menü „Geplanter Flug“.' : this.park ? 'Der ganze Flug: Außencheck, tanken, Checklisten, anlassen, zur Bahn rollen – und am Ziel abstellen und das Flugbuch schreiben.' : 'Schnellstart: Das Flugzeug steht mit laufendem Motor auf der Bahn, der Sprit kommt aus dem Planer.';
      $('plSprit').textContent = this.park ? `Tank: ${this.tank()} Liter` : `${P.sprit} Liter`;
      $('plWeniger').style.display = $('plMehr').style.display = this.park ? 'none' : '';
      const hat = this.park ? this.tank() : P.sprit;
      $('plSpritText').textContent = `Der Flug braucht ${Math.ceil(R.liter)} Liter (mit Anlassen und Rollen), dazu ${R.reise.reserve} Minuten Reserve = mindestens ${Math.ceil(R.noetig)} Liter. `
        + (hat >= R.noetig ? `Du hast ${hat} Liter – das reicht.` : this.park ? `Im Tank sind nur ${hat} Liter: Beim Außencheck am linken Flügel tanken.` : `Du hast nur ${hat} Liter – nimm mehr mit.`);
    }
    // 7 Zeit, Rechnung, Navi, Hinweise, Los
    if (S.id === 'fertig') {
      const beine = $('plBeine'); beine.innerHTML = '';
      for (const b of R.beine) {
        const d = el('div', '', null, beine); el('b', '', `${b.von.name} → ${b.nach.name}`, d); el('b', '', `Kurs ${grad3(b.steuer)}°`, d);
        el('span', '', `${b.strecke.toFixed(0)} NM · ${Math.round(b.min)} min · ${Math.round(b.liter)} Liter` + (Math.abs(b.vor) > 1.5 * GRAD ? ` · Linie ${grad3(b.kurs)}°, ${Math.round(Math.abs(b.vor) / GRAD)}° gegen den Wind vorhalten` : ''), d);
      }
      $('plSumme').textContent = !R.beine.length ? '' : `Zusammen ${R.weit.toFixed(0)} NM in etwa ${Math.round(R.zeit)} Minuten: Steigflug, ${Math.round(R.zeitBeine)} Minuten Strecke und zum Schluss der Anflug in die Platzrunde (${R.anflug ? Math.round(R.anflug.min) : 0} Minuten bis zur Landung). Reisehöhe ${P.hoehe} ft, Sprit ${Math.ceil(R.liter)} Liter.`;
      if (!NAVI_STUFEN[E.navi]) E.navi = 'leicht';
      const k = $('plNavi'); k.innerHTML = '';
      for (const [key, name] of Object.entries(NAVI_STUFEN)) { const b = el('button', E.navi === key ? 'an' : '', name.split(':')[0], k); b.onclick = () => { E.navi = key; this.neu(); }; }
      $('plNaviText').textContent = NAVI_STUFEN[E.navi].split(': ')[1] + '.';
      const h = $('plHinweise'); h.innerHTML = ''; const hinweise = [...R.hinweise];
      if (this.park && R.beine.length && this.tank() < R.noetig) hinweise.push({ art: 'warn', text: `Im Tank sind nur ${this.tank()} Liter. Beim Außencheck am linken Flügel tanken: mindestens ${Math.ceil(R.noetig)} Liter.` });
      for (const x of hinweise) el('div', x.art, x.text, h);
      if (!hinweise.length) el('div', 'gut', 'Der Plan passt. Merk dir den Kurs für das erste Bein – oder schau im Flug auf die Karte (Taste M) und in den Flugplan (F1).', h);
      $('plLos').disabled = !R.ok || !this.hatZiel();
    }
  }
}
export { FT };
