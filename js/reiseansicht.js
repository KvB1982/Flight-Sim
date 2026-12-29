// Flugsimulator – was man vom Überlandflug sieht und bedient: Navi-Kasten oder Planzettel, Funkfeuer-Nadel,
// Funk-Kasten, die Karte im Flug und die Auswertung am Ende. Der Ablauf selbst (ohne Bild) steht in ueberland.js.
import { NM, naechsterPlatz, platzLokal, platzWelt, bahnBeiWind } from './region.js';
import { rollRoute, rollText, maleBoden } from './bodenkarte.js';
import { grad3, wickel, kursVon, FEUER, feuerAnzeige, punktNah } from './navigation.js';
import { RUF, laut } from './funk.js';
import { Karte } from './karte.js';
import { bediene } from './planer.js';
import { maleNavi, maleZettel, maleFeuer } from './instrumente.js';
import { GRAD } from './flugzeuge.js';
import { flugplan, planBei, planStelle, uhr, fussMeer, bahnOrt, IST_ANFLUG } from './flugplan.js';
import { sprungZiele, zielVor } from './sprung.js';

const $ = id => document.getElementById(id);
const sterne = (n, von = 5) => '★'.repeat(n) + '☆'.repeat(von - n);
const SCHRITT = 5 * GRAD;                  // so weit dreht ein Tastendruck den gewählten Kurs am Funkfeuer
const PLAN_ZEILEN = 4;                     // so viele der nächsten Stellen zeigt der kleine Flugplan im Flug
const AB_ECKE = 250, AB_WEG = 2500;      // Abflug: so nah an einer Ecke (Meter) gilt sie als erreicht; so weit neben dem Weg gilt der Abflugplan nicht mehr
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

export class ReiseAnsicht {
  // d = was die Ansicht vom Spiel braucht: melde(text, art, sek), sprich(text), stimmeAus(), druecke(knopf),
  //     pause() = ist gerade Pause?, offen() = ist die Auswertung schon auf?, ende() = Auswertung zeigen
  constructor(d) {
    this.d = d; this.karte = new Karte($('fkBild'));
    bediene($('fkBild'), this.karte, () => { this.folgt = false; this.maleKarte(); }, (x, z) => this.tippKarte(x, z));
    $('fkPlus').onclick = () => { this.karte.zoome(0.7); this.maleKarte(); };
    $('fkMinus').onclick = () => { this.karte.zoome(1.4); this.maleKarte(); };
    $('fkMitte').onclick = () => { this.folgt = true; this.maleKarte(); };
    $('fkZu').onclick = () => d.druecke('karte');
    // Welche Karte: automatisch, Übersicht (ganzer Flug), Abflugplan, Anflugplan (Kristian: „während des Flugs auf der Flugkarte umstellen“)
    this.kartenArt = 'auto';
    for (const b of document.querySelectorAll('#fkArt button')) b.onclick = () => { this.kartenArt = b.dataset.art; this.folgt = true; this.gezeigt = null; this.maleKarte(); };
    $('spZu').onclick = () => this.sprungZu(); $('spZurueck').onclick = () => d.druecke('sprungZurueck'); $('spVor').onclick = () => d.druecke('sprungVor');
    $('fkFeuer').onclick = () => this.feuerTaste(4); $('fkKursM').onclick = () => this.feuerTaste(5); $('fkKursP').onclick = () => this.feuerTaste(6);
    this.neu(null, null);
  }
  // Ein neuer Flug beginnt (oder mit reise = null und f = null: zurück ins Menü).
  // Ohne Reise, aber mit Flugzeug (freier Flug, Herausforderung, Flugschule, der ganze Flug): Karte und Funkfeuer gibt es trotzdem
  // (Kristian am 11.12.2026: „in den Herausforderungen sind die Anzeigen im Cockpit nicht komplett da … überall einheitlich“).
  neu(reise, f) {
    this.reise = reise; this.f = f; this.spur = []; this.spurZeit = 0; this.endeZeit = 0;
    this.kartenAuf = false; this.kartenZeit = 0; this.folgt = true; this.gepasst = false; this.warOben = false; this.kartenArt = 'auto';
    this.funkStand = ''; this.verlauf = []; this.funkZahl = 0; this.funkZeit = 0; this.funkTipp = '';
    // der kleine Flugplan zum Einblenden (Taste F3): der Plan für dieses Wetter und wie weit wir darin sind
    this.F = reise ? flugplan(reise.plan, reise.wetter) : null; if (this.F && !this.F.stuecke.length) this.F = null;
    this.abNr = 0; this.abflugWeg = this.F && this.F.abflug ? [this.F.abflug.teile[0].a, ...this.F.abflug.teile.map(q => q.b)] : null;
    this.planNr = 0; this.planZeit = 0; this.planText = ''; this.stelleZeit = 0; this.gezeigt = null;
    this.ziele = this.F ? sprungZiele(this.F) : []; this.sprungAn = false;      // die Stellen, zu denen man im Flug springen kann (Tasten 8 9 0)
    this.zu();
    if (f) { let d = Infinity; for (const F of FEUER) { const e = Math.hypot(F.x - f.p[0], F.z - f.p[2]); if (e < d) { d = e; this.feuer = F; } } this.feuerKurs = 0; }
  }
  zu() { this.sprungAn = false; $('sprung').classList.remove('an'); this.kartenAuf = false; $('funk').classList.remove('an'); $('flugkarte').classList.remove('an'); $('plankurz').classList.remove('an'); document.body.classList.remove('mit-funk'); }

  // ---------------------------------------------------------------- Der kleine Flugplan im Flug (Taste F3, Knopf „Plan“)
  // Er zeigt, was der Plan jetzt verlangt (Höhe, Kurs, Tempo, im Anflug auch Klappen und was zu tun ist) und die nächsten Stellen
  // mit Zeit, Entfernung, Höhe und Kurs. In der Navi-Stufe „Selbst“ verrät er nicht, wo man ist: Dort zählt nur die Stoppuhr.
  // Wie weit ist das Flugzeug im Plan? (planStelle in flugplan.js: nur vorwärts, Stück für Stück und nur in Flugrichtung)
  fortschritt(f) {
    const bahn = Math.hypot(f.v[0], f.v[2]) > 5 ? Math.atan2(-f.v[0], f.v[2]) : null;
    const P = planStelle(this.F, this.planNr, f.p[0], f.p[2], bahn); this.planNr = P.nr; return P;
  }
  // Was im Kasten steht (als Text, damit man ihn ohne Bildschirm prüfen kann). Gibt null zurück, wenn es keinen Plan gibt.
  // Wo im Abflugplan ist man? (abflug() in anflug.js: Startlauf, Steigflug geradeaus, vielleicht Querabflug, auf den Kurs zur Route.)
  // Der große Flugplan rechnet den Steigflug vereinfacht gleich auf der Linie zum ersten Punkt. Wirklich startet man aber in Richtung
  // der Bahn und dreht erst hinter dem Bahnende ab – solange zeigt der kleine Flugplan deshalb die Werte des Abflugplans
  // (Kristian am 10.12.2026: „Obwohl man sich genau an den Abflugplan gehalten hat, werden völlig andere Soll-Werte angezeigt“).
  // Es geht nur vorwärts, Stück für Stück. Zurück: { q: Stück, nr, anteil 0…1, rest: Meilen bis zum Ende des Stücks } oder null.
  abflugStelle(f) {
    const R = this.reise, A = this.F && this.F.abflug; if (!R || !A || this.abNr >= A.teile.length) return null;
    if (R.abhebZeit === null) { if (this.abNr > 0 || !f.amBoden) { this.abNr = 99; return null; } }
    else if (this.abNr === 0) this.abNr = 1;                                             // abgehoben: Der Startlauf ist vorbei
    if (R.abhebZeit !== null && (R.t - R.abhebZeit) / 60 > A.min + 3) { this.abNr = 99; return null; }
    for (;;) {
      const q = A.teile[this.abNr], dx = q.b[0] - q.a[0], dz = q.b[1] - q.a[1], lang = Math.hypot(dx, dz) || 1;
      const anteil = ((f.p[0] - q.a[0]) * dx + (f.p[2] - q.a[1]) * dz) / (lang * lang), bis = Math.hypot(q.b[0] - f.p[0], q.b[1] - f.p[2]);
      const quer = Math.abs((f.p[0] - q.a[0]) * dz - (f.p[2] - q.a[1]) * dx) / lang;
      if (this.abNr > 0 && (anteil >= 1 || bis < AB_ECKE)) { if (++this.abNr >= A.teile.length) return null; continue; }
      if (quer > AB_WEG) { this.abNr = 99; return null; }                                // ganz woanders hingeflogen: Dann gilt der große Plan
      const k = Math.max(0, Math.min(1, anteil)); return { q, nr: this.abNr, anteil: k, rest: (1 - k) * q.nm };
    }
  }
  // Was im Kasten steht (als Text, damit man ihn ohne Bildschirm prüfen kann). Gibt null zurück, wenn es keinen Plan gibt.
  planInfo(f) {
    const R = this.reise, F = this.F; if (!R || !F) return null;
    const uhrJetzt = R.abhebZeit === null ? 0 : (R.t - R.abhebZeit) / 60, selbst = this.selbst;
    // Im Abflug gilt der Abflugplan (bei „Selbst“ nicht: Dort verrät der Kasten nicht, wo man ist)
    const AB = selbst ? null : this.abflugStelle(f);
    // „Selbst“: Stelle im Plan nach der Stoppuhr. Sonst nach dem Ort – vor dem Abheben steht man am Anfang.
    const P = selbst || AB || R.abhebZeit === null ? { t: Math.min(uhrJetzt, F.zeit), s: null } : this.fortschritt(f);
    const J = planBei(F, P.t), s = P.s === null ? J.s : P.s, du = { hoehe: fussMeer(f.p[1]), kurs: grad3(f.kurs) };
    let zeilen = F.zeilen.filter(Z => Z.zeit > P.t + 1e-3).map(Z => ({ was: Z.was, name: Z.name, art: Z.art, zeit: Z.zeit, in: Z.zeit - P.t, nm: Math.max(0, Z.s - s),
      hoehe: Z.hoehe, kurs: Z.danach ? grad3(Z.danach.steuer) : null, klappen: Z.danach && Z.danach.klappen, tun: Z.danach && Z.danach.tun }));
    if (AB) {
      // die Ecken des Abflugs, die noch kommen: wie weit, wie hoch, welcher Kurs danach
      const A = F.abflug, q = AB.q, ecken = []; let nm = 0, min = 0;
      for (let i = AB.nr; i < A.teile.length; i++) {
        const t = A.teile[i], teil = i === AB.nr ? 1 - AB.anteil : 1, dann = A.teile[i + 1]; nm += t.nm * teil; min += t.min * teil;
        ecken.push({ was: dann ? dann.ecke : 'Auf der Route', name: dann ? dann.ecke : 'Auf der Route', art: 'abflug', zeit: uhrJetzt + min, in: min, nm, hoehe: t.h1, kurs: grad3(dann ? dann.steuer : A.kursRaus) });
      }
      // Stellen des großen Plans, die laut Rechnung schon im Abflug lägen, kommen erst danach
      zeilen = [...ecken, ...zeilen.filter(Z => Z.in > min + 0.2)].slice(0, PLAN_ZEILEN);
      return { name: 'Abflug: ' + q.name, art: q.art, abflug: true, anflug: false, hoehe: q.h0 + (q.h1 - q.h0) * AB.anteil, steig: q.art === 'rollstart' ? 0 : (q.h1 - q.h0) / Math.max(q.min, 1e-3),
        kurs: grad3(q.steuer), ias: q.ias, klappen: q.klappen, tun: q.tun, uhr: uhrJetzt, planZeit: uhrJetzt, selbst, du, zeilen, fertig: false, bahn: F.bahnZiel };
    }
    return { name: J.name, art: J.art, anflug: J.anflug, hoehe: J.hoehe, steig: J.steig, kurs: grad3(J.steuer), ias: J.ias, klappen: J.klappen, tun: J.tun, uhr: uhrJetzt, planZeit: P.t, selbst,
      du, zeilen: zeilen.slice(0, PLAN_ZEILEN), fertig: R.fertig || (P.t >= F.zeit - 1e-3 && !!f.amBoden), bahn: F.bahnZiel };
  }
  planUm(an) { $('plankurz').classList.toggle('an', !!an && !!this.F && !!this.reise); this.planText = ''; this.planZeit = 0; }
  malePlan(f, sek) {
    if (!$('plankurz').classList.contains('an')) return;
    this.planZeit -= sek; if (this.planZeit > 0) return; this.planZeit = 0.25;
    const I = this.planInfo(f); if (!I) return;
    const r10 = v => Math.round(v / 10) * 10, r100 = v => Math.round(v / 100) * 100;
    const nm = v => v < 0.95 ? `${Math.round(v * NM / 100) * 100} m` : `${v.toFixed(1)} NM`;
    const ab = r10(I.du.hoehe) - r10(I.hoehe), spaet = I.uhr - I.planZeit;
    let h = `<div class="pkKopf"><b>Flugplan</b> · ${esc(I.name)}<span>⏱ ${uhr(I.uhr)}`
      + (I.selbst || I.fertig || I.abflug ? '' : ` <i class="${Math.abs(spaet) > 1 ? 'warn' : ''}">${spaet >= 0 ? '+' : '−'}${uhr(Math.abs(spaet))}</i>`) + '</span></div>';
    if (I.fertig) h += `<div class="pkSoll">Gelandet auf der Piste ${esc(I.bahn)}. Gas raus, bremsen, zum Vorfeld rollen.</div>`;
    else {
      h += `<div class="pkSoll">Soll: <b>${r10(I.hoehe)} ft</b>` + (Math.abs(I.steig) > 50 ? ` ${I.steig > 0 ? '↗' : '↘'}${Math.round(Math.abs(I.steig) / 50) * 50}/min` : '')
        + ` · <b>${I.kurs}°</b> · <b>${I.ias} kn</b>` + (I.anflug ? ` · Klappen ${I.klappen}°` : '') + '</div>';
      h += `<div class="pkDu">Du: ${r10(I.du.hoehe)} ft <i class="${Math.abs(ab) > 250 ? 'warn' : ''}">(${ab > 0 ? '+' : ab < 0 ? '−' : '±'}${Math.abs(ab)})</i> · ${I.du.kurs}°</div>`;
      if (I.tun) h += `<div class="pkTun">${esc(I.tun)}</div>`;
    }
    if (I.zeilen.length) {
      h += `<table><tr><th>als Nächstes</th><th>${I.selbst ? 'bei ⏱' : 'in'}</th>${I.selbst ? '' : '<th>weit</th>'}<th>Höhe</th><th>dann</th></tr>`;
      for (const Z of I.zeilen) h += `<tr class="z-${Z.art}"><td>${esc(Z.was === Z.name || Z.art === 'anflug' ? Z.was : Z.art === 'punkt' ? Z.name : Z.was)}</td><td>${uhr(I.selbst ? Z.zeit : Z.in)}</td>`
        + (I.selbst ? '' : `<td>${nm(Z.nm)}</td>`) + `<td>${r100(Z.hoehe)}</td><td>${Z.kurs ? Z.kurs + '°' : '–'}</td></tr>`;
      h += '</table>';
    }
    if (h !== this.planText) { this.planText = h; $('plankurz').innerHTML = h; }
  }
  get selbst() { return !!this.reise && this.reise.stufe === 'selbst'; }

  // ---------------------------------------------------------------- Springen im Flug (Tasten 8 und 9, Liste mit 0 oder Knopf „Springen“)
  // Bei welcher Minute des Plans ist man gerade? Vor dem Abheben 0, bei „Selbst“ nach der Stoppuhr, sonst nach dem Ort.
  planMinute(f) {
    const R = this.reise; if (!R || !this.F || R.abhebZeit === null) return 0;
    return this.selbst ? Math.min((R.t - R.abhebZeit) / 60, this.F.zeit) : this.fortschritt(f).t;
  }
  // Die Liste aller Stellen aufmachen. ohneStart = beim Flug mit Außencheck geht es nicht zurück auf die Bahn.
  sprungAuf(f, ohneStart) {
    const jetzt = this.planMinute(f), vor = zielVor(this.ziele, jetzt), L = $('spListe'); L.innerHTML = '';
    const hier = () => { const d = document.createElement('div'); d.className = 'spHier'; d.textContent = '✈ hier bist du gerade'; L.appendChild(d); };
    for (const Z of this.ziele) {
      if (Z.boden && ohneStart) continue;
      if (Z === vor) hier();
      const k = document.createElement('button'); k.className = 'z-' + Z.art;
      k.innerHTML = `<b>${esc(Z.name)}</b><span>${Z.boden ? 'auf der Bahn' : `⏱ ${uhr(Z.zeit)} · ${Math.round(Z.hoehe / 100) * 100} ft`}</span>`;
      k.onclick = () => { k.blur(); this.d.springe(Z); }; L.appendChild(k);
    }
    if (!vor) hier();
    this.sprungAn = true; $('sprung').classList.add('an');
    const m = L.querySelector('.spHier'); if (m && m.scrollIntoView) m.scrollIntoView({ block: 'center' });
  }
  sprungZu() { if (!this.sprungAn) return; this.sprungAn = false; $('sprung').classList.remove('an'); this.d.sprungZu(); }
  // Das Flugzeug steht an einer neuen Stelle: Der kleine Flugplan und die Karte fangen dort neu an.
  nachSprung(stueck, boden) {
    this.abNr = boden ? 0 : 99;                 // nach einem Sprung in die Luft ist der Abflug vorbei, zurück am Start beginnt er neu
    this.planNr = Math.max(0, this.F.stuecke.indexOf(stueck)); this.planText = ''; this.planZeit = 0; this.stelleZeit = 0;
    this.spur = []; this.spurZeit = 0; this.gezeigt = null; this.folgt = true; this.funkStand = '';
    if (this.kartenAuf) this.maleKarte();
  }

  // Unterwegs umgeleitet: neuer Flugplan, und wir sind schon auf dem letzten Bein
  nachUmleitung() {
    const R = this.reise, F = flugplan(R.plan, R.wetter); if (!F.stuecke.length) return; this.F = F; this.ziele = sprungZiele(F); this.abflugWeg = null;
    const bein = R.plan.punkte.length - 2; this.nachSprung(F.stuecke.find(q => q.bein === bein) || F.stuecke[F.stuecke.length - 1], false);
  }
  // Geführter Flug: Jule hat das Flugzeug hingestellt (min = Minute im Plan, null = am Start) oder zurückgespult (abNr, planNr wie gemerkt)
  anStelle(min) { if (this.F) this.nachSprung(min === null ? this.F.stuecke[0] : planBei(this.F, min).stueck, min === null); this.verlauf = []; }
  zurueck(abNr, planNr) { this.abNr = abNr; this.planNr = planNr; this.planText = ''; this.planZeit = 0; this.funkStand = ''; this.verlauf = []; }

  // ---------------------------------------------------------------- Funkfeuer wählen und Kurs drehen
  waehleFeuer(F) {
    const f = this.f; this.feuer = F;
    // Kurs zuerst direkt zum Sender (auf 5° gerundet): Dann steht die Nadel in der Mitte, und man fliegt einfach hin
    this.feuerKurs = Math.round(kursVon(f.p[0], f.p[2], F.x, F.z) / SCHRITT) * SCHRITT;
    this.d.melde(`${F.name} (${F.id}) eingestellt, Kurs ${grad3(this.feuerKurs)}°.`, 'info', 4);
    if (this.kartenAuf) this.maleKarte();
  }
  // Ziffern-Tasten im Überlandflug: 1 2 3 = Funkspruch, 4 = nächstes Funkfeuer, 5 / 6 = Kurs zurück / vor, 7 = Kurs direkt zum Sender,
  // 8 / 9 / 0 = Springen im Flug.
  // Gibt immer true zurück: Im Überlandflug stellen die Ziffern nie das Gas (sonst zieht „2“ nach dem Funken das Gas auf 20 %).
  ziffer(n) {
    const R = this.reise; if (!R) return true;
    // 8 / 9 = zur Stelle davor / zur nächsten Stelle springen, 0 = Liste aller Stellen (geht auch, während die Liste das Spiel anhält)
    if (n === 8 || n === 9 || n === 0) { this.d.druecke(n === 8 ? 'sprungZurueck' : n === 9 ? 'sprungVor' : 'sprungListe'); return true; }
    if (this.d.pause()) return true;
    if (n >= 1 && n <= 3) { if (R.funk.frage) R.funk.waehle(n - 1); }
    else this.feuerTaste(n);
    return true;
  }
  // Das Funkfeuer bedienen (auch ohne Überlandflug, dann über die Knöpfe der Karte): 4 = nächster Sender, 5 / 6 = Kurs zurück / vor, 7 = Kurs direkt hin
  feuerTaste(n) {
    if (!this.f || !this.feuer || this.d.pause()) return;
    if (n === 4) this.waehleFeuer(FEUER[(FEUER.indexOf(this.feuer) + 1) % FEUER.length]);
    else if (n === 5 || n === 6) { this.feuerKurs = wickel(this.feuerKurs + (n === 6 ? SCHRITT : -SCHRITT)); if (this.kartenAuf) this.maleKarte(); }
    else if (n === 7) this.waehleFeuer(this.feuer);
  }

  // ---------------------------------------------------------------- Karte im Flug
  karteUm() {
    if (!this.f || this.d.offen()) return;
    this.kartenAuf = !this.kartenAuf; $('flugkarte').classList.toggle('an', this.kartenAuf);
    if (!this.kartenAuf) return;
    this.karte.masse(); $('fkMitte').style.display = this.selbst ? 'none' : ''; 
    // Ohne Flugplan gibt es nur die Übersicht und eine Bodenkarte (vom nächsten Flugplatz)
    for (const b of document.querySelectorAll('#fkArt button')) { const a = b.dataset.art; b.style.display = this.reise || a === 'auto' || a === 'uebersicht' || a === 'bodenAn' ? '' : 'none'; if (a === 'bodenAn') b.textContent = this.reise ? '🅿️ Boden Ziel' : '🅿️ Am Boden'; }
    // In der Stufe „Selbst“ zeigt die Karte nicht, wo man ist – sie zeigt beim ersten Öffnen den ganzen Plan
    if (this.selbst) { if (!this.gepasst) { this.gepasst = true; this.karte.passe(this.reise.plan.punkte, 7000); } }
    else { this.folgt = true; this.karte.mpp = 140; }
    this.maleKarte();
  }
  tippKarte(x, z) { const p = punktNah(x, z, Math.max(2500, this.karte.mpp * 22)); if (p && p.art === 'feuer') this.waehleFeuer(FEUER.find(F => F.id === p.id)); }
  // Ist man schon im Anflug? Dann zeigt die Karte statt der ganzen Gegend den Anflugplan im Detail.
  // In der Navi-Stufe „Selbst“ entscheidet die Stoppuhr (die Karte verrät dort nicht, wo man ist), sonst die Stelle im Plan.
  imAnflug() {
    const R = this.reise, F = this.F; if (!R || !F || R.abhebZeit === null) return null;
    const art = this.selbst ? planBei(F, (R.t - R.abhebZeit) / 60).art : F.stuecke[this.planNr].art;
    return IST_ANFLUG(art) ? art : null;
  }
  // Ist man noch im Abflug? Am Boden vor dem Start, und nach dem Abheben so lange, wie der Abflugplan dauert (plus eine Minute).
  imAbflug() {
    const R = this.reise, F = this.F; if (!R || !F || !F.abflug) return null;
    if (R.abhebZeit === null) return this.f.amBoden === false ? null : 'rollstart';
    const min = (R.t - R.abhebZeit) / 60; if (min > F.abflug.min + 1) return null;
    let t = 0; for (const q of F.abflug.teile) { if (q.art === 'rollstart') continue; t += q.min; if (min <= t) return q.art; }
    return 'abRaus';
  }
  // Welche Karte gerade zu sehen ist: die gewählte, oder bei „automatisch“ die, die zum Stand des Flugs passt
  kartenWahl() {
    for (const b of document.querySelectorAll('#fkArt button')) b.classList.toggle('an', b.dataset.art === this.kartenArt);
    if (this.kartenArt !== 'auto') return this.kartenArt;
    const R = this.reise, f = this.f;
    if (!R) return f.amBoden ? 'bodenAn' : 'uebersicht';
    // Beim Rollen die Bodenkarte. Steht man startklar auf der Bahn, kommt der Abflugplan.
    if (f.amBoden && R.abhebZeit !== null) return 'bodenAn';
    if (f.amBoden) { const P = this.F ? this.F.start : R.start; if (Math.abs(platzLokal(P, f.p[0], f.p[2])[0]) > P.breit / 2 + 4) return 'bodenAb'; }
    return this.imAnflug() ? 'anflug' : this.imAbflug() ? 'abflug' : 'uebersicht';
  }
  maleKarte() {
    const R = this.reise, f = this.f; if (!f) return;
    const art = this.kartenWahl(); $('flugkarte').classList.toggle('boden', art === 'bodenAb' || art === 'bodenAn');      // am Boden braucht man keine Funkfeuer-Knöpfe
    if (art === 'bodenAb' || art === 'bodenAn') return this.maleBodenKarte(art);
    this.karte.min = 12;
    if (!R) return this.maleFreiKarte();
    if (art === 'anflug' && this.F?.anflug) return this.maleAnflugKarte(this.imAnflug(), 'anflug');
    if (art === 'abflug' && this.F?.abflug) return this.maleAnflugKarte(this.imAbflug(), 'abflug');
    if (this.gezeigt !== 'uebersicht') { this.gezeigt = 'uebersicht'; if (!this.selbst) { this.folgt = true; this.karte.mpp = 140; } }
    if (this.folgt && !this.selbst) { this.karte.mx = f.p[0]; this.karte.mz = f.p[2]; }
    const L = R.navi.lage(f), b = R.rechnung.beine[R.navi.nr - 1], sender = `Funkfeuer ${this.feuer.id}, Kurs ${grad3(this.feuerKurs)}°`;
    if (this.selbst) {
      this.karte.male({ plan: R.plan.punkte, feuer: this.feuer, abflug: this.abflugWeg });
      $('fkText').textContent = `Wo bist du? Vergleiche Seen, Orte und Straßen mit dem Blick aus dem Fenster. Du fliegst ${grad3(f.kurs)}° · ${sender}`;
    } else {
      this.karte.male({ plan: R.plan.punkte, nr: R.navi.nr, f, spur: this.spur, feuer: this.feuer, verkehr: this.verkehr, abflug: this.abflugWeg });
      $('fkText').textContent = `Nächster Punkt: ${L.nach.name} · ${(L.weit / NM).toFixed(1)} NM · Kurs laut Plan ${grad3(b.steuer)}° · Du fliegst ${grad3(f.kurs)}° · ${sender}`;
    }
    $('fkFeuer').textContent = 'Funkfeuer: ' + this.feuer.id;
  }

  // Die Bodenkarte: Rollwege, Parkposition und der Weg dorthin (bodenkarte.js). Mit Flugplan der Start- oder Zielplatz, sonst der nächste Platz.
  // Ist man an diesem Platz, beginnt der Weg beim Flugzeug und wird beim Rollen kürzer; sonst zeigt die Karte den ganzen Weg zum Anschauen.
  maleBodenKarte(art) {
    const R = this.reise, f = this.f, K = this.karte, hier0 = naechsterPlatz(f.p[0], f.p[2]).platz;
    // Woanders gelandet als geplant? Dann zählt der Platz, auf dem man steht.
    let P = !R ? hier0 : art === 'bodenAb' ? R.start : f.amBoden && R.abhebZeit !== null ? hier0 : R.ziel;
    const w = R ? R.wetter : this.wetter, ende = w ? bahnBeiWind(P, w.aus * GRAD, w.kn) : 0;
    const weg = art === 'bodenAb' || (!R && f.amBoden && !this.warOben) ? 'ab' : 'an', [lx, lz] = platzLokal(P, f.p[0], f.p[2]);
    const da = f.amBoden && !this.selbst && lz > -300 && lz < P.lang + 300 && Math.abs(lx) < 900 && (weg === 'ab' ? !this.warOben : this.warOben);
    // Gelandet in der Gegenrichtung? Dann liegen die Abzweige andersherum vor einem.
    const inRichtung = weg === 'an' && da && Math.abs(lx) < P.breit / 2 + 6 && Math.hypot(f.v[0], f.v[2]) > 3 ? (Math.cos(f.kurs - P.kurs) >= 0 ? 0 : 1) : ende;
    const hier = da ? { x: f.p[0], z: f.p[2], v: Math.hypot(f.v[0], f.v[2]) } : null, gerade = rollRoute(P, inRichtung, weg, hier), name = 'boden' + weg + P.id;
    const route = gerade.fertig && weg === 'ab' ? rollRoute(P, inRichtung, weg) : gerade;      // schon auf der Bahn: den ganzen Weg zum Nachschauen zeigen
    if (this.gezeigt !== name || this.folgt) {
      this.gezeigt = name; this.folgt = false; K.min = 0.4;
      K.passe([...route.punkte, route.park, ...(weg === 'ab' ? [route.halt] : [])].map(p => platzWelt(P, ...p)).map(([x, z]) => ({ x, z })), P.gross ? 160 : 90);
    }
    maleBoden(K, { P, ende: inRichtung, route, f: this.selbst ? null : f, verkehr: this.selbst ? null : this.verkehr });
    $('fkText').textContent = rollText(P, inRichtung, gerade, hier); $('fkFeuer').textContent = 'Funkfeuer: ' + this.feuer.id;
  }
  // Die Karte ohne Flugplan (freier Flug, Herausforderung, Flugschule): die Gegend mit dem Flugzeug, dem geflogenen Weg und dem Funkfeuer
  maleFreiKarte() {
    const f = this.f, K = this.karte;
    if (this.gezeigt !== 'frei') { this.gezeigt = 'frei'; this.folgt = true; K.mpp = 140; }
    if (this.folgt) { K.mx = f.p[0]; K.mz = f.p[2]; }
    K.male({ f, spur: this.spur, feuer: this.feuer, verkehr: this.verkehr });
    const N = naechsterPlatz(f.p[0], f.p[2]).platz, weit = Math.hypot(N.mx - f.p[0], N.mz - f.p[2]);
    $('fkText').textContent = `Nächster Flugplatz: ${N.name} · ${(weit / NM).toFixed(1)} NM · Kurs dorthin ${grad3(kursVon(f.p[0], f.p[2], N.mx, N.mz))}° · Du fliegst ${grad3(f.kurs)}° · Funkfeuer ${this.feuer.id}, Kurs ${grad3(this.feuerKurs)}°`;
    $('fkFeuer').textContent = 'Funkfeuer: ' + this.feuer.id;
  }
  // Jedes Bild ohne Überlandflug: nur den Weg für die Karte mitschreiben und die offene Karte auffrischen
  freiSchritt(f, sek) {
    this.f = f; if (!f.amBoden && f.hoeheGrund > 5) this.warOben = true;
    this.spurZeit -= sek; if (this.spurZeit <= 0) { this.spurZeit = 2; this.spur.push([f.p[0], f.p[2]]); if (this.spur.length > 1800) this.spur.shift(); }
    this.kartenZeit -= sek; if (this.kartenAuf && this.kartenZeit <= 0) { this.kartenZeit = 0.3; this.maleKarte(); }
  }

  // Die Karte im Anflug (oder im Abflug): der Platz groß, der Weg mit allen Ecken, Höhen, Tempo, Klappen und Kursen, das Flugzeug darin.
  // `jetzt` = Art des Stücks, in dem man gerade ist (oder null, wenn man noch nicht oder nicht mehr darin ist).
  maleAnflugKarte(jetzt, art = 'anflug') {
    const R = this.reise, f = this.f, F = this.F, ab = art === 'abflug', AN = ab ? F.abflug : F.anflug, Z = ab ? F.start : F.ziel, K = this.karte;
    // Beim ersten Mal (und mit dem Knopf „Zum Flugzeug“) so einstellen, dass der ganze Weg zu sehen ist
    if (this.gezeigt !== art || this.folgt) { this.gezeigt = art; this.folgt = false; K.masse();
      K.passe(AN.teile.flatMap(t => [t.a, t.b]).slice(ab ? 0 : 1).map(([x, z]) => ({ x, z })), 500); }
    const r10 = v => Math.round(v / 10) * 10;
    const info = ab ? [`Abflug ${Z.name}, Piste ${AN.bahn}`, `Platz ${r10(AN.hStart)} ft · ${AN.links ? 'erst links abdrehen (Querabflug)' : 'geradeaus steigen, dann auf Kurs'}`,
      `Danach Kurs ${grad3(AN.kursRaus)}° zum ersten Punkt · ${r10(AN.hRaus)} ft`] : null;
    const plan = { teile: AN.teile, ziel: Z, bahn: AN.bahn, hRunde: AN.hRunde, jetzt: this.selbst ? null : jetzt, abflug: ab, info,
      bahnAnfang: bahnOrt(Z, AN.ende, 0, 0), bahnEnde: bahnOrt(Z, AN.ende, Z.lang, 0) };
    if (this.selbst) K.male({ anflugPlan: plan });
    else K.male({ anflugPlan: plan, f, spur: this.spur });
    const q = AN.teile.find(t => t.art === jetzt), n = q && AN.teile[AN.teile.indexOf(q) + 1];
    const du = ` · Du: ${r10(fussMeer(f.p[1]))} ft, ${grad3(f.kurs)}°`;
    if (ab) $('fkText').textContent = `Abflug ${Z.name}, Piste ${AN.bahn}` + (this.selbst || !q ? ` · ${AN.teile.map(t => t.name).join(' → ')}`
      : ` · Jetzt: ${q.name} – ${q.ias} kn, Klappen ${q.klappen}°, Kurs ${grad3(q.steuer)}°` + du + (n ? ` · Danach: ${n.ecke || n.name}` : ''));
    else $('fkText').textContent = `Anflug ${Z.name}, Piste ${AN.bahn}` + (this.selbst || !q ? ` · Platzrunde ${r10(AN.hRunde)} ft, links herum`
      : ` · Jetzt: ${q.name} – ${r10(q.h1)} ft am Ende, ${q.ias} kn, Klappen ${q.klappen}°, Kurs ${grad3(q.steuer)}°` + du
      + (n ? ` · Danach: ${n.ecke || n.name}` : ''));
    $('fkFeuer').textContent = 'Funkfeuer: ' + this.feuer.id;
  }

  // ---------------------------------------------------------------- die Kästen oben rechts (auf der Malfläche der Instrumente)
  // Navi-Stufe „Leicht“: der nächste Punkt mit Pfeil, Entfernung und Ablage von der Linie
  naviInfo() {
    const R = this.reise, U = R.unterwegs && R.unterwegs.ziel, f = this.f;
    // Unterwegs eine Aufgabe übernommen: Der Pfeil zeigt so lange zum Ballon oder zum Motiv
    if (U) { const m = Math.hypot(U.x - f.p[0], U.z - f.p[2]), k = kursVon(f.p[0], f.p[2], U.x, U.z); return { name: U.name, nm: m / NM, min: m / Math.max(15, Math.hypot(f.v[0], f.v[2])) / 60, kurs: grad3(k), peil: k, ablage: 0 }; }
    const L = R.navi.lage(this.f), b = R.rechnung.beine[R.navi.nr - 1];
    return { name: L.nach.name, nm: L.weit / NM, min: L.min, kurs: grad3(b.steuer), peil: L.peil, ablage: R.navi.letztes && L.weit < 6000 ? 0 : L.ablage };
  }
  // Navi-Stufe „Selbst“: der Planzettel. „an bei“ = zu welcher Minute auf der Stoppuhr man am Punkt sein sollte.
  zettel() {
    const R = this.reise, r = R.rechnung;
    let an = r.steigMin * (1 - r.reise.steigTempo / r.tas);
    return { uhr: R.abhebZeit === null ? null : R.t - R.abhebZeit, beine: r.beine.map(b => ({ name: b.nach.name, kurs: grad3(b.steuer), min: b.min, an: (an += b.min) })) };
  }
  // Gibt zurück, wie weit die Kästen nach unten reichen. Ohne Überlandflug gibt es nur den Funkfeuer-Kasten.
  male(g, W, H, oben, rechts, mitTasten) {
    const R = this.reise, f = this.f; let y = oben;
    if (!R) return maleFeuer(g, W, H, { ...feuerAnzeige(f, this.feuer, this.feuerKurs), kurz: this.feuer.kurz }, y, rechts, false);
    const k = Math.min(W, H) / 700; this.naviOrt = R.stufe === 'leicht' ? [W - 208 * k - rechts, oben, 208 * k, 92 * k] : null;      // für Jules Rahmen
    if (R.stufe === 'leicht') y = maleNavi(g, W, H, f, this.naviInfo(), oben, rechts) + 6;
    else if (R.stufe === 'selbst') y = maleZettel(g, W, H, this.zettel(), oben, rechts) + 6;
    if (!R.gefuehrt) y = maleFeuer(g, W, H, { ...feuerAnzeige(f, this.feuer, this.feuerKurs), kurz: this.feuer.kurz }, y, rechts, mitTasten);      // Jule erklärt immer nur eine neue Sache
    return y;
  }

  // ---------------------------------------------------------------- Funk-Kasten: was zuletzt gesagt wurde und die drei Antworten
  maleFunk(sek) {
    const F = this.reise.funk, d = this.d;
    let du = false;        // hast du gerade selbst gefunkt? Dann wartet der Flugleiter, bis du fertig bist
    for (const s of F.sagen.splice(0)) {
      this.verlauf.push(s); if (this.verlauf.length > 3) this.verlauf.shift();
      this.funkZahl++; this.funkZeit = 14; this.funkTipp = s.tipp || '';
      if (s.wer === 'Du') { d.stimmeAus(); d.sprich(s.text, 'pilot'); du = true; }
      if (s.wer === 'Info') { if (!du) d.stimmeAus(); d.sprich(s.text, 'info', laut(s.text)); }
    }
    if (!F.frage) { this.funkZeit -= sek; if (this.funkZeit <= 0 && this.verlauf.length) { this.verlauf = []; this.funkZahl++; } }
    const stand = [F.nr, F.stufe, !!F.frage, this.funkZahl].join();
    if (stand === this.funkStand) return;
    this.funkStand = stand;
    const an = !!F.frage || this.verlauf.length > 0;
    $('funk').classList.toggle('an', an); document.body.classList.toggle('mit-funk', an);
    $('fuKopf').textContent = `Funk · ${RUF}` + (F.frage ? ` · ${F.frage.name}` : '');
    $('fuVerlauf').innerHTML = '';
    for (const s of this.verlauf) {
      const z = document.createElement('div'); z.className = s.wer === 'Du' ? 'du' : ''; z.innerHTML = '<b></b> ';
      z.querySelector('b').textContent = s.wer + ':'; z.append(s.text); $('fuVerlauf').appendChild(z);
    }
    $('fuTipp').textContent = F.frage ? this.funkTipp : '';
    $('fuFrage').textContent = F.frage ? `${F.frage.was} – was sagst du?` : '';
    $('fuAntworten').innerHTML = '';
    if (F.frage) F.frage.antworten.forEach((a, i) => {
      const k = document.createElement('button'); k.innerHTML = `<b>${i + 1}</b>`; k.append(a.text); if (F.vormachen && a.richtig) k.className = 'richtig';      // im geführten Flug ist die richtige Antwort grün
      k.onclick = () => { k.blur(); this.ziffer(i + 1); }; $('fuAntworten').appendChild(k);
    });
  }

  // ---------------------------------------------------------------- jedes Bild
  // ablauf = die Checklisten beim ganzen Flug (oder null): Sie erfahren hier, wann der Zielplatz nah ist
  schritt(f, sek, flug, ablauf) {
    const R = this.reise, d = this.d; this.f = f; this.warOben = R.abhebZeit !== null;
    R.schritt(f, sek, flug);
    for (const m of R.meldungen.splice(0)) d.melde(m.text, m.art, 8);
    if (ablauf) ablauf.zielNah = R.navi.letztes && Math.hypot(f.p[0] - R.ziel.mx, f.p[2] - R.ziel.mz) < 14000;
    this.maleFunk(sek);
    // Wo im Plan man ist, rechnen wir immer mit (auch wenn der kleine Flugplan zu ist): Die Karte braucht es für den Anflug
    if (this.F && R.abhebZeit !== null && !this.selbst) { this.stelleZeit -= sek; if (this.stelleZeit <= 0) { this.stelleZeit = 0.25; this.fortschritt(f); } }
    this.malePlan(f, sek);
    this.spurZeit -= sek; if (this.spurZeit <= 0 && !R.fertig) { this.spurZeit = 2; this.spur.push([f.p[0], f.p[2]]); }
    this.kartenZeit -= sek; if (this.kartenAuf && this.kartenZeit <= 0) { this.kartenZeit = 0.3 * (R.raffer ? R.rafferMal : 1); this.maleKarte(); }
    if (R.fertig && !d.offen()) { this.endeZeit += sek; if (this.endeZeit > 2.5) d.ende(); }
  }

  // ---------------------------------------------------------------- Auswertung: fünf Sterne, Karte mit Plan und geflogenem Weg
  // r = Ergebnis der Reise, b = Eintrag der Checklisten (ganzer Flug) oder null, nochmal / neuPlanen = was die Knöpfe tun
  auswertung(f, r, b, nochmal, neuPlanen) {
    const R = this.reise; this.zu();
    $('eTitel').textContent = r.bruch ? 'Überlandflug – das ging schief' : r.amZiel ? `Überlandflug – gelandet in ${r.nach}` : 'Überlandflug – nicht am Ziel gelandet';
    $('eSterne').textContent = sterne(r.sterne);
    $('eText').textContent = `Von ${r.von}${r.ueber.length ? ' über ' + r.ueber.join(' und ') : ''} ${r.von === r.nach ? 'zurück nach' : 'nach'} ${r.nach}: `
      + `${Math.round(r.strecke)} NM geplant, ${Math.round(r.min)} Minuten in der Luft. Der Flug steht im Flugbuch.`
      + (b ? `  Checklisten und Regeln: ${sterne(b.regeln)}` + (b.bruch || b.amPlatz ? '' : ' (nicht auf dem Vorfeld geparkt)') + (b.batterieAn ? '  Der Hauptschalter ist noch an: Beim nächsten Flug ist die Batterie leer!' : '') : '');
    $('eLandung').textContent = '';
    $('eFehler').innerHTML = '';
    const zeile = text => { const li = document.createElement('li'); li.textContent = text; $('eFehler').appendChild(li); };
    for (const z of r.zeilen) zeile(`${z.ok ? '★' : '☆'} ${z.name}: ${z.text}`);
    for (const z of r.mehr || []) zeile(`${z.ok ? '✔' : '✘'} ${z.text}`);      // Auftrag des Tages und was unterwegs passiert ist
    if (b) for (const v of b.vergessen) zeile(`Vergessen – ${v.phase}: ${v.text}. ${v.grund}`);
    $('eFehlerTitel').textContent = 'Die fünf Sterne'; $('eFehlerTitel').style.display = ''; $('eLeg').style.display = 'none';
    $('eWeiter').style.display = ''; $('eWeiter').textContent = 'Neuen Flug planen'; $('eWeiter').onclick = neuPlanen;
    $('eNochmal').textContent = 'Noch einmal'; $('eNochmal').onclick = nochmal;
    $('ergebnis').classList.add('an');
    $('eBild').style.height = '340px';
    const k = new Karte($('eBild')); k.passe([...R.plan.punkte, ...this.spur.map(([x, z]) => ({ x, z }))], 6000); k.male({ plan: R.plan.punkte, spur: this.spur, f });
  }
}
