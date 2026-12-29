// Flugsimulator – Knöpfe auf dem Bildschirm (iPad): Schubhebel links, Steuerknüppel rechts, Pedale unten, Knöpfe am Rand.
// Vorbild: der runde Steuerknüppel und der Schubhebel aus Frontlinie 3.
const el = (tag, cls, html, eltern) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; if (eltern) eltern.appendChild(e); return e; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ein Knopf, der beim Drücken und Loslassen etwas tut
export function knopf(eltern, text, cls, runter, hoch) {
  const b = el('div', 'knopf ' + (cls || ''), text, eltern); let id = null;
  b.addEventListener('pointerdown', e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; try { b.setPointerCapture(id); } catch (x) { /* egal */ } b.classList.add('an'); runter(); });
  const los = e => { if (e.pointerId !== id) return; id = null; b.classList.remove('an'); if (hoch) hoch(); };
  b.addEventListener('pointerup', los); b.addEventListener('pointercancel', los);
  return b;
}
// Schubhebel: senkrechter Schieber, unten = Leerlauf, oben = Vollgas
export function schubhebel(eltern, setze, lese) {
  const h = el('div', 'schub', '<i></i><b></b><em></em>', eltern), fuell = h.querySelector('i'), griff = h.querySelector('b'), txt = h.querySelector('em'); let id = null;
  const male = v => { fuell.style.height = `calc((100% - 28px) * ${v})`; griff.style.bottom = `calc(14px + (100% - 28px) * ${v} - 13px)`; txt.textContent = 'Gas ' + Math.round(v * 100) + ' %'; };
  const ev = e => { const r = h.getBoundingClientRect(), v = clamp(1 - (e.clientY - r.top - 14) / (r.height - 28), 0, 1); setze(v); male(v); };
  h.addEventListener('pointerdown', e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; try { h.setPointerCapture(id); } catch (x) { /* egal */ } ev(e); });
  h.addEventListener('pointermove', e => { if (e.pointerId === id) ev(e); });
  const los = e => { if (e.pointerId === id) id = null; }; h.addEventListener('pointerup', los); h.addEventListener('pointercancel', los);
  h.zeige = () => { if (id === null) male(lese()); };
  male(lese()); return h;
}
// runder Steuerknüppel: x nach rechts, y nach oben (drücken). Loslassen = Mitte.
export function knueppel(eltern, ziel) {
  const s = el('div', 'tstick', '', eltern), k = el('div', 'tknob', '', s); let id = null;
  const setze = e => {
    const r = s.getBoundingClientRect(), R = r.width / 2, M = R * 0.62; let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R); const d = Math.hypot(dx, dy);
    if (d > M) { dx *= M / d; dy *= M / d; }
    k.style.transform = `translate(${dx}px,${dy}px)`;
    // kleine tote Mitte, dann sanft ansteigend: Um die Mitte herum steuert es sich fein
    const form = v => { const a = Math.abs(v); return a < 0.08 ? 0 : Math.sign(v) * Math.pow((a - 0.08) / 0.92, 1.4); };
    ziel.x = form(dx / M); ziel.y = form(-dy / M); ziel.an = true;
  };
  const los = e => { if (e && e.pointerId !== id) return; id = null; ziel.x = ziel.y = 0; ziel.an = false; k.style.transform = ''; s.classList.remove('an'); };
  s.addEventListener('pointerdown', e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; try { s.setPointerCapture(id); } catch (x) { /* egal */ } s.classList.add('an'); setze(e); });
  s.addEventListener('pointermove', e => { if (e.pointerId === id) setze(e); });
  s.addEventListener('pointerup', los); s.addEventListener('pointercancel', los);
  return s;
}

// ein Knopf, der erst beim Loslassen etwas tut (und nur, wenn der Finger noch darauf liegt).
// Ein „click“ kommt auf dem iPhone oft nicht an, wenn der andere Daumen schon am Knüppel ist.
function tippKnopf(eltern, text, cls, tu) {
  const b = el('div', 'knopf ' + (cls || ''), text, eltern); let id = null;
  const drauf = e => { const r = b.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
  b.addEventListener('pointerdown', e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; try { b.setPointerCapture(id); } catch (x) { /* egal */ } b.classList.add('an'); });
  b.addEventListener('pointerup', e => { if (e.pointerId !== id) return; id = null; b.classList.remove('an'); if (drauf(e)) tu(); });
  b.addEventListener('pointercancel', e => { if (e.pointerId === id) { id = null; b.classList.remove('an'); } });
  return b;
}

// Alles zusammen für das Spiel. eingabe = Eingabe aus eingabe.js, tu = { kamera(), menue(), mitte(), neigen(), stand() … }
// Regel: Oben liegt nur, was man oft braucht. Alles andere steckt hinter „Mehr“ – ein neuer Knopf ist dort eine Zeile.
export function baueTouch(eingabe, tu) {
  const wurzel = el('div', 'touch', '', document.body);
  const links = el('div', 't-links', '', wurzel), rechts = el('div', 't-rechts', '', wurzel), oben = el('div', 't-oben', '', wurzel);
  const hebel = schubhebel(links, v => { eingabe.e.gas = v; }, () => eingabe.e.gas);
  const spalteL = el('div', 't-spalte', '', links);
  // Seitenruder für den linken Daumen: So kann der rechte dabei am Knüppel bleiben
  const pedale = el('div', 't-pedale', '', spalteL);
  knopf(pedale, '◀', 'pedal', () => { eingabe.pedal = -1; }, () => { eingabe.pedal = 0; });
  el('span', '', 'Seiten-<br>ruder', pedale);
  knopf(pedale, '▶', 'pedal', () => { eingabe.pedal = 1; }, () => { eingabe.pedal = 0; });
  knopf(spalteL, 'Klappen ▼', 'blau klappenKnopf', () => eingabe.druecke('klappenAus'));
  knopf(spalteL, 'Klappen ▲', 'blau', () => eingabe.druecke('klappenEin'));
  const radKnopf = knopf(spalteL, 'Räder', 'gruen', () => eingabe.druecke('fahrwerk')); radKnopf.style.display = 'none';
  knopf(spalteL, 'Bremse', 'rot', () => { eingabe.bremsKnopf = 1; }, () => { eingabe.bremsKnopf = 0; });
  const spalteR = el('div', 't-spalte', '', rechts);
  const rafferKnopf = knopf(spalteR, 'Zeitraffer', 'gelb', () => tu.raffer());                          // klappt das Zeitraffer-Menü auf und zu
  const apKnopf = knopf(spalteR, 'Autopilot', 'gruen', () => eingabe.druecke('apKasten'));      // klappt den Autopilot-Kasten auf und zu
  const trimm = el('div', 't-spalte', '', spalteR);
  knopf(trimm, 'Trimm: Nase ▲', '', () => { eingabe.trimmKnopf = 1; }, () => { eingabe.trimmKnopf = 0; });
  knopf(trimm, 'Trimm: Nase ▼', '', () => { eingabe.trimmKnopf = -1; }, () => { eingabe.trimmKnopf = 0; });
  const stick = knueppel(rechts, eingabe.stick);

  // ---- Oben: das Wichtigste
  const schalterKnopf = knopf(oben, 'Schalter', 'klein blau', () => tu.brett()), listeKnopf = knopf(oben, 'Checkliste', 'klein blau', () => tu.liste());
  knopf(oben, 'Karte', 'klein blau', () => tu.karte());
  knopf(oben, 'Ansicht', 'klein', () => tu.kamera());
  const mehr = el('div', 't-mehr', '', wurzel), mehrKnopf = knopf(oben, 'Mehr', 'klein mehrKnopf', () => auf(!mehr.classList.contains('auf')));
  knopf(oben, 'Menü', 'klein menueKnopf', () => tu.menue());
  const auf = an => { mehr.classList.toggle('auf', an); mehrKnopf.classList.toggle('leuchtet', an); if (an) male(); };
  // Tippt man woanders hin, geht „Mehr“ von selbst zu. Der Tipp zählt trotzdem: Das Flugzeug lässt sich weiter steuern.
  document.addEventListener('pointerdown', e => { if (!mehr.contains(e.target) && e.target !== mehrKnopf) auf(false); }, true);

  // ---- „Mehr“: [Text, was passiert, wann gibt es ihn, Zustand (true/false = Schalter, Text = steht dahinter)]. Schalter lassen das Feld offen.
  let plan = false, trimmZeigen = false;
  const D = n => () => eingabe.druecke(n);
  const EINTRAEGE = [
    ['Unterlagen', () => tu.unterlagen()], ['Kleiner Flugplan', D('plankurz'), () => plan, s => !!s.plan], ['Springen …', D('sprungListe'), () => plan],
    ['Wetteransage', D('wetter')], ['Daten-Tabelle', D('daten'), null, s => s.daten], ['Flugweg in der Luft', () => tu.weg(), null, s => s.weg],
    ['Gerät neigen', () => tu.neigen(), null, s => s.neigen], ['Diese Haltung = Mitte', () => tu.mitte()], ['Hilfen', D('hilfe'), null, s => s.hilfe],
    ['Trimm-Knöpfe', () => { trimmZeigen = !trimmZeigen; }, () => tu.stand().leicht, () => trimmZeigen], ['Blick geradeaus', () => tu.blickMitte()], ['❗ Marke setzen', D('marke')]
  ].map(([text, los, wenn, zustand]) => ({ text, wenn, zustand, b: tippKnopf(mehr, text, 'klein', () => { los(); if (zustand) male(); else auf(false); }) }));
  function male() {
    const s = tu.stand();
    for (const x of EINTRAEGE) {
      const z = x.zustand && x.zustand(s); x.b.style.display = !x.wenn || x.wenn() ? '' : 'none';
      x.b.classList.toggle('leuchtet', z === true); x.b.textContent = x.text + (typeof z === 'string' ? ': ' + z : z === true ? ' ✓' : '');
    }
  }
  return {
    wurzel, zu: () => auf(false),
    // jedes Bild: Schubhebel nachführen; beim Neigen oder mit dem Handy braucht man den Knüppel auf dem Bildschirm nicht
    // raeder: null = festes Fahrwerk (kein Knopf), sonst 0 = drin … 1 = draußen
    zeige(neigenAn, handyAn, ganzerFlug, zuFuss, ueberland, autopilot, raeder = null, raffer = null) {
      radKnopf.style.display = raeder === null ? 'none' : ''; radKnopf.textContent = raeder > 0.98 ? 'Räder ✓' : raeder < 0.02 ? 'Räder drin' : 'Räder …'; radKnopf.classList.toggle('leuchtet', raeder > 0.98);
      plan = ueberland;
      // autopilot: null = gibt es gerade nicht (Flugschule), sonst true = er fliegt gerade mit
      apKnopf.style.display = autopilot === null ? 'none' : ''; apKnopf.classList.toggle('leuchtet', !!autopilot); apKnopf.textContent = autopilot ? 'Autopilot ✓' : 'Autopilot';
      // Mit der Hilfe „Leicht“ trimmt das Spiel von allein: Die Trimm-Knöpfe stehen dann nur da, wenn man sie unter „Mehr“ einschaltet
      trimm.style.display = tu.stand().leicht && !trimmZeigen ? 'none' : '';
      // raffer: null = gibt es gerade nicht, sonst 1 = normale Zeit oder 2, 4, 8
      rafferKnopf.style.display = raffer === null ? 'none' : ''; rafferKnopf.classList.toggle('leuchtet', raffer > 1); rafferKnopf.textContent = raffer > 1 ? `Zeit ×${raffer}` : 'Zeitraffer';
      schalterKnopf.style.display = ganzerFlug && !zuFuss ? '' : 'none'; listeKnopf.style.display = ganzerFlug ? '' : 'none';
      // zu Fuß (Außencheck) braucht man nur den Knüppel zum Gehen: Gashebel, Klappen, Bremse, Trimmung und Pedale verschwinden
      for (const t of [hebel, spalteL, spalteR]) t.style.display = zuFuss ? 'none' : '';
      hebel.zeige(); stick.style.visibility = (neigenAn || handyAn) && !zuFuss ? 'hidden' : ''; }
  };
}
