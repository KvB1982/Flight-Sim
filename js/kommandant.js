// Flugsimulator – Entscheidungen als Kapitän (Konzept Stufe 9, ohne Grafik): Wer vier Streifen trägt, fliegt nicht nur, er entscheidet.
// Das Spiel hält an und zeigt eine Karte mit den Tatsachen. Was richtig ist, steht nie fest: Dieselbe Lage kommt mit anderen Zahlen wieder.
// Jede Wahl gibt 0 bis 2 Punkte und hat Folgen im Flug. tools/kommandant.mjs prüft alle Lagen und fliegt sie durch.
//
// Eine neue Lage ist ein Eintrag in LAGEN:
//   wo              : 'boden' (vor dem Start) oder ab welchem Anteil der Strecke sie kommen darf (0…1)
//   umleiten        : kann woanders enden (im Dienst mit vier Flügen kommt sie dann nicht vor)
//   wann(R, f, w, C): Merkzettel k mit der gewürfelten Fassung, oder null = passt hier nicht
//   karte(k)        : { titel, text, knoepfe: [[Kennung, Text], …] }
//   los(k, wahl, C, f) : macht die Folge und gibt { p: Punkte, sagt: Satz dazu } zurück
//   schritt(k, C, f, dt): (freiwillig) wirkt nach der Wahl weiter, bis k.vorbei gesetzt ist
import { FT, GRAD } from './flugzeuge.js';
import { PLAETZE, hoechstesZwischen, NN } from './region.js';
import { LITER } from './ueberland.js';

const km = m => `${Math.round(m / 1000)} Kilometer`, weit = (f, P) => Math.hypot(P.mx - f.p[0], P.mz - f.p[2]);
const voraus = (f, vor, rechts) => ({ x: f.p[0] - Math.sin(f.kurs) * vor - Math.cos(f.kurs) * rechts, z: f.p[2] + Math.cos(f.kurs) * vor - Math.sin(f.kurs) * rechts });
const nimm = (l, w) => l[Math.floor(w() * l.length)];
export const LANG_GENUG = 2700;      // so viele Meter Bahn braucht der Jet, wenn etwas kaputt ist
const MIN_WEIT = 45000;              // näher geht nicht: Der Jet muss erst noch sinken

// Der nächste große Flughafen, auf dem der Jet landen kann (nicht das Ziel, nicht der Startplatz)
export function ausweich(R, f, lang = 0) {
  return PLAETZE.filter(P => P.gross && !P.tal && P !== R.ziel && P !== R.start && P.lang >= Math.max(lang, f.T.bahnMin || 0) && weit(f, P) > MIN_WEIT && hoechstesZwischen(f.p[0], f.p[2], P.mx, P.mz) + 300 < f.p[1]).sort((a, b) => weit(f, a) - weit(f, b))[0] || null;
}
// Warten kostet Zeit und (in der Luft) Sprit
function warte(C, f, min, luft) { const R = C.R; R.wartezeit = (R.wartezeit || 0) + min; R.zugabe += min; if (luft) f.sprit = Math.max(200, f.sprit - min / 60 * R.rechnung.reise.verbrauch * LITER); }
const hin = P => `Nach ${P.name}`;

export const LAGEN = [
  { id: 'anschluss', name: 'Die Anschlussgäste', wo: 'boden',
    wann: (R, f, w) => w() < 0.5 ? { viele: true, n: 14 + Math.floor(w() * 9), min: 8 } : { viele: false, n: 2, min: 25 },
    karte: k => ({ titel: '🧳 Es fehlen noch Leute', text: k.viele ? `${k.n} Fluggäste rennen gerade durch den Flughafen, ihr Zubringer kam zu spät. Sie brauchen ${k.min} Minuten. Heute fliegt nach euch niemand mehr dorthin.` : `Zwei Fluggäste suchen noch ihren Ausweis. Das dauert ${k.min} Minuten. In einer Stunde fliegt die nächste Maschine, und bei euch an Bord müssen 40 Leute einen Anschluss erreichen.`, knoepfe: [['warten', `${k.min} Minuten warten`], ['los', 'Türen zu und los']] }),
    los: (k, wahl, C, f) => { if (wahl === 'warten') warte(C, f, k.min); return k.viele ? wahl === 'warten' ? { p: 2, sagt: 'Sie kommen an, außer Atem und sehr dankbar. Acht Minuten holt ihr fast wieder auf.' } : { p: 0, sagt: `${k.n} Leute schlafen heute auf Feldbetten. Acht Minuten wären es gewesen.` } : wahl === 'los' ? { p: 2, sagt: 'Richtig. Zwei nehmen die nächste Maschine, vierzig bekommen ihren Anschluss.' } : { p: 0, sagt: 'Die zwei sind da. Dafür verpassen vierzig andere ihren Anschluss.' }; } },
  { id: 'eis', name: 'Eis auf den Flügeln', wo: 'boden',
    wann: (R, f, w) => w() < 0.65 ? { eis: true, grad: -Math.ceil(w() * 5) } : { eis: false, grad: 5 + Math.floor(w() * 4) },
    karte: k => ({ titel: '❄️ Der Blick auf die Flügel', text: k.eis ? `Draußen sind ${k.grad} Grad. Der Techniker streicht mit dem Finger über den Flügel: „Eine dünne Schicht Reif, sieht man kaum.“ Enteisen dauert 8 Minuten.` : `Draußen sind plus ${k.grad} Grad. Der Techniker streicht mit dem Finger über den Flügel: „Nur Regentropfen, darunter ist alles blank.“ Enteisen dauert 8 Minuten.`, knoepfe: [['ja', 'Enteisen lassen'], ['nein', 'Losfliegen']] }),
    los: (k, wahl, C, f) => {
      if (wahl === 'ja') { warte(C, f, 8); return k.eis ? { p: 2, sagt: 'Die Flügel sind blank. Schon Reif, so rau wie Sandpapier, nimmt einem Flügel viel Auftrieb.' } : { p: 1, sagt: 'Sicher ist sicher. Bei plus fünf Grad und blanken Flügeln war es aber nicht nötig.' }; }
      if (!k.eis) { k.vorbei = true; return { p: 2, sagt: 'Regen ist kein Eis. Los geht es.' }; }
      f.schlepp = 3.2; return { p: 0, sagt: 'Mit Reif auf den Flügeln startet man nie, auch nicht mit wenig. Das Flugzeug wird sich schwer anfühlen!' };
    },
    schritt: (k, C, f, dt) => { if (!f.schlepp) { k.vorbei = true; return; } if (f.hoeheGrund > 1800) f.schlepp = Math.max(0, f.schlepp - dt * 0.03); if (!f.schlepp) { k.vorbei = true; C.sag('Das Eis ist endlich weggetaut. Das war Glück.', 'info'); } } },
  { id: 'druck', name: 'Die Lampe nach dem Start', wo: 0.06, bis: 0.3, umleiten: true,
    wann: (R, f, w) => f.p[1] < 5200 && weit(f, R.start) > 22000 ? { fallt: w() < 0.6, heim: R.start } : null,
    karte: k => ({ titel: '🚨 Gelbe Lampe: Frachttür', text: k.fallt ? 'Die Lampe für die Frachttür brennt. Dein Offizier liest ab: „Der Druck in der Kabine steigt nicht, wie er soll. Er fällt.“' : 'Die Lampe für die Frachttür brennt. Dein Offizier liest ab: „Der Druck in der Kabine ist genau richtig und bleibt so. Die zweite Anzeige sagt: Tür zu.“', knoepfe: [['um', `Umkehren nach ${k.heim.name}`], ['weiter', 'Weiterfliegen']] }),
    los: (k, wahl, C, f) => {
      if (wahl === 'um') { C.R.leiteUm(f, k.heim); return k.fallt ? { p: 2, sagt: 'Richtig. Mit fallendem Druck fliegt man heim, solange es noch nah ist.' } : { p: 1, sagt: 'Vorsichtig. Am Boden zeigt sich: Nur der Schalter der Lampe war kaputt.' }; }
      if (!k.fallt) return { p: 2, sagt: 'Druck in Ordnung, zweite Anzeige in Ordnung: Es ist nur die Lampe. Ihr schreibt es auf.' };
      C.R.leiteUm(f, k.heim); return { p: 0, sagt: `Zwei Minuten später fallen hinten die Sauerstoffmasken herunter. Jetzt müsst ihr doch zurück nach ${k.heim.name}.` };
    } },
  { id: 'gewitter', name: 'Die Wolke auf dem Radar', wo: 0.15, bis: 0.62,
    wann: (R, f, w, C) => weit(f, R.ziel) > 75000 || C.pruefung ? { rot: w() < 0.65, r: 5200, seite: w() < 0.5 ? 1 : -1, ...voraus(f, 24000, 0) } : null,
    karte: k => ({ titel: k.rot ? '⛈️ Rot auf dem Wetterradar' : '🌧️ Grün auf dem Wetterradar', text: k.rot ? 'Vor euch steht eine Wolke bis 12 Kilometer hoch. Auf dem Radar ist sie in der Mitte rot, das heißt Hagel und starke Aufwinde. Außen herum sind es etwa 5 Minuten mehr.' : 'Vor euch liegt ein Regengebiet. Auf dem Radar ist es überall grün, das heißt leichter Regen. Außen herum sind es etwa 5 Minuten mehr.', knoepfe: [['herum', 'Außen herum'], ['durch', 'Hindurch, Anschnallzeichen an']] }),
    los: (k, wahl, C, f) => {
      if (wahl === 'herum') { k.vorbei = true; C.R.leiteUm(f, C.R.ziel, voraus(f, 24000, 13000 * k.seite)); C.R.zugabe += 5; return k.rot ? { p: 2, sagt: 'Gute Wahl. Um eine rote Wolke fliegt man immer herum, mit viel Abstand.' } : { p: 1, sagt: 'Bequem, aber unnötig: Durch grünen Regen hätte es kaum gewackelt.' }; }
      return k.rot ? { p: 0, sagt: 'Festhalten! Durch eine rote Wolke fliegt kein Kapitän freiwillig.' } : { p: 2, sagt: 'Ein bisschen Regen an der Scheibe, mehr nicht. Fünf Minuten gespart.' };
    },
    schritt: (k, C, f, dt) => {      // In der Wolke rüttelt es: Stöße von unten und um die Längsachse
      const d = Math.hypot(k.x - f.p[0], k.z - f.p[2]), an = Math.max(0, 1 - d / k.r) * (k.rot ? 1 : 0.18); k.t = (k.t || 0) + dt; if (d < k.r) k.drin = true; else if (k.drin || k.t > 400) { k.vorbei = true; if (k.drin && k.rot) C.sag('Durch. Hinten ist es sehr still geworden.', 'warn'); return; }
      if (an) { f.v[1] += an * dt * 9 * Math.sin(k.t * 2.3) * Math.sin(k.t * 0.9); f.w[2] += an * dt * 0.9 * Math.sin(k.t * 3.1 + 1); f.w[0] += an * dt * 0.12 * Math.sin(k.t * 4.3); if (k.rot && !k.blitz && an > 0.4) { k.blitz = true; C.sag('Hagel prasselt gegen die Scheibe!', 'schlimm'); } }
    } },
  { id: 'offizier', name: 'Der Fisch', wo: 0.2, bis: 0.6, kollege: true,
    wann: (R, f, w, C) => C.kollege ? { wer: C.kollege.K.name } : null,
    karte: k => ({ titel: '🐟 Der Fisch war nicht gut', text: `${k.wer} ist ganz grün im Gesicht: „Mir ist furchtbar schlecht. Ich glaube, es war der Fisch.“ Du hast zum Glück die Nudeln gegessen. Was tust du?`, knoepfe: [['sagen', 'Platz frei machen, Lotsen und Kabine Bescheid sagen'], ['still', 'Niemandem etwas sagen, das wird schon']] }),
    los: (k, wahl, C) => { C.kollege.krank = true; k.vorbei = true; return wahl === 'sagen' ? { p: 2, sagt: k.wer + ' ruht sich hinten aus, die Kabinenchefin liest dir die Checkliste vor, und der Lotse hält euch den Weg frei. Klappen und Räder bewegst du ab jetzt selbst.' } : { p: 0, sagt: k.wer + ' kann nichts mehr tun, und niemand weiß Bescheid. Wer Hilfe braucht, muss das laut sagen. Klappen und Räder bewegst du jetzt selbst.' }; } },
  { id: 'krank', name: 'Der Notfall in Reihe 12', wo: 0.25, bis: 0.62, umleiten: true,
    wann: (R, f, w) => { const P = ausweich(R, f); return P && weit(f, P) < weit(f, R.ziel) - 25000 ? { P, herz: w() < 0.6, a: weit(f, P), z: weit(f, R.ziel), ziel: R.ziel } : null; },
    karte: k => ({ titel: '🩺 Ist ein Arzt an Bord?', text: (k.herz ? 'Ein Mann in Reihe 12 hat starke Schmerzen in der Brust. Eine Ärztin kümmert sich um ihn: „Er muss so schnell wie möglich in eine Klinik.“' : 'Einem Jungen in Reihe 12 ist übel. Eine Ärztin sieht nach ihm: „Zu viel Schokolade. Tee, eine Decke, dann geht es wieder.“') + ` Bis ${k.P.name} sind es ${km(k.a)}, bis ${k.ziel.name} ${km(k.z)}.`, knoepfe: [['um', `${hin(k.P)} ausweichen`], ['weiter', `Weiter nach ${k.ziel.name}`]] }),
    los: (k, wahl, C, f) => { if (wahl === 'um') C.R.leiteUm(f, k.P); return k.herz ? wahl === 'um' ? { p: 2, sagt: `Der Rettungswagen steht schon in ${k.P.name}. Alle Fluggäste nicken.` } : { p: 0, sagt: 'Die Ärztin schüttelt den Kopf. Jede Minute zählt, und der nähere Flughafen liegt jetzt hinter euch.' } : wahl === 'weiter' ? { p: 2, sagt: 'Der Tee hilft. Der Junge fragt schon wieder nach Schokolade.' } : { p: 0, sagt: 'Hundertsiebzig Leute landen am falschen Ort, wegen einer Tafel Schokolade.' }; } },
  { id: 'nebel', name: 'Nebel am Ziel', wo: 0.35, bis: 0.66, umleiten: true,
    wann: (R, f, w) => { const P = ausweich(R, f); return P ? { P, kurz: w() < 0.5, ziel: R.ziel } : null; },
    karte: k => ({ titel: `🌫️ ${k.ziel.name} ist zu`, text: (k.kurz ? 'Dichter Nebel, keiner darf landen. Der Wetterdienst: „Die Sonne kommt durch, in 10 Minuten ist die Bahn frei.“ Ihr habt Sprit für 40 Minuten Warten.' : 'Dichter Nebel, keiner darf landen. Der Wetterdienst: „Vor heute Abend wird das nichts.“ Ihr habt Sprit für 40 Minuten Warten.') + ` ${k.P.name} meldet gute Sicht.`, knoepfe: [['warten', 'Warteschleife fliegen'], ['um', `${hin(k.P)} ausweichen`]] }),
    los: (k, wahl, C, f) => {
      if (wahl === 'um') { C.R.leiteUm(f, k.P); return k.kurz ? { p: 1, sagt: 'Sicher, aber zehn Minuten Geduld hätten gereicht. Jetzt fahren alle mit dem Bus.' } : { p: 2, sagt: `Rechtzeitig entschieden, mit viel Sprit im Tank. ${k.P.name} erwartet euch.` }; }
      if (k.kurz) { warte(C, f, 10, true); return { p: 2, sagt: 'Zehn Minuten im Kreis über den Wolken. Dann reißt der Nebel auf, die Bahn ist frei.' }; }
      warte(C, f, 20, true); C.R.leiteUm(f, k.P); return { p: 0, sagt: `Zwanzig Minuten im Kreis, und der Nebel ist so dicht wie vorher. Jetzt müsst ihr doch nach ${k.P.name}, mit viel weniger Sprit.` };
    } },
  { id: 'klappen', name: 'Die Klappen klemmen', wo: 0.35, bis: 0.66, umleiten: true,
    wann: (R, f) => { const P = ausweich(R, f, LANG_GENUG); return P ? { P, ziel: R.ziel, kurz: R.ziel.lang < LANG_GENUG } : null; },
    karte: k => ({ titel: '🔧 Die Klappen klemmen', text: `Beim Test fahren die Klappen nur bis zur zweiten Stufe. Ihr landet also schneller und braucht mindestens ${LANG_GENUG} Meter Bahn. ${k.ziel.name} hat ${k.ziel.lang} Meter, ${k.P.name} hat ${k.P.lang} Meter.`, knoepfe: [['weiter', `In ${k.ziel.name} landen`], ['um', `${hin(k.P)} ausweichen`]] }),
    los: (k, wahl, C, f) => { if (wahl === 'um') C.R.leiteUm(f, k.P); return k.kurz ? wahl === 'um' ? { p: 2, sagt: 'Richtig gerechnet: Mit wenig Klappen zählt jeder Meter Bahn.' } : { p: 0, sagt: 'Das wird knapp! Die Bahn ist kürzer, als ihr sie braucht. Setz früh auf und brems sofort.' } : wahl === 'weiter' ? { p: 2, sagt: 'Die Bahn ist lang genug. Komm etwas schneller herein als sonst.' } : { p: 1, sagt: 'Geht auch. Die Bahn am Ziel hätte aber gereicht.' }; },
    schritt: (k, C, f) => { if (f.klappenStufe > 2) { f.klappenStufe = 2; if (!k.gesagt) { k.gesagt = true; C.sag('Weiter fahren die Klappen nicht. So landen wir.', 'warn'); } } if (C.kollege) C.kollege.klappenBis = 2; } },
  { id: 'triebwerk', name: 'Das Triebwerk', wo: 0.35, bis: 0.66, umleiten: true,
    // zielNah: Der Zielflughafen selbst ist der nächste mit langer Bahn. Dann ist Weiterfliegen richtig
    wann: (R, f, w, C) => { const P = ausweich(R, f, LANG_GENUG); if (!P) return null; const a = weit(f, P), z = weit(f, R.ziel); return Math.abs(a - z) > 12000 || C.pruefung ? { P, i: w() < 0.5 ? 0 : 1, a, z, ziel: R.ziel, zielNah: z <= a && R.ziel.lang >= LANG_GENUG } : null; },
    karte: k => ({ titel: `🔥 ${k.i ? 'Rechtes' : 'Linkes'} Triebwerk`, text: `Das ${k.i ? 'rechte' : 'linke'} Triebwerk zittert, sein Öldruck fällt auf null. Mit einem fliegt der Jet sicher, aber das ist dann das einzige. Bis ${k.P.name} sind es ${km(k.a)}, bis ${k.ziel.name} ${km(k.z)}. ${k.ziel.lang < LANG_GENUG ? `Die Bahn in ${k.ziel.name} ist dafür zu kurz.` : 'Beide Bahnen sind lang genug.'}`, knoepfe: [['nah', `Abstellen und nach ${k.P.name}`], ['ziel', `Abstellen und weiter nach ${k.ziel.name}`], ['lassen', 'Laufen lassen und abwarten']] }),
    los: (k, wahl, C, f) => {
      if (wahl !== 'lassen') { f.triebwerk[k.i] = 0; f.segel[k.i] = true; k.vorbei = true; }
      if (wahl === 'nah') { C.R.leiteUm(f, k.P); if (k.zielNah) return { p: 0, sagt: `Triebwerk ist aus. Aber ${k.ziel.name} wäre näher gewesen, und mit nur einem Triebwerk zählt das.` }; return { p: 2, sagt: `Triebwerk ist aus. Mit einem Triebwerk fliegt man zum nächsten passenden Flughafen, und der heißt ${k.P.name}.` }; }
      if (wahl === 'ziel' && k.zielNah) return { p: 2, sagt: `Triebwerk ist aus. ${k.ziel.name} ist der nächste passende Flughafen, also bleibt es beim Plan.` };
      return wahl === 'ziel' ? { p: 0, sagt: 'Triebwerk ist aus. Aber wer nur noch eins hat, fliegt nicht an einem guten Flughafen vorbei!' } : { p: 0, sagt: 'Ihr wartet. Die Nadel für das Öl steht auf null, und das Zittern wird stärker …' };
    },
    schritt: (k, C, f, dt) => { k.t = (k.t || 0) + dt; f.triebwerk[k.i] = 0.55 + 0.4 * Math.sin(k.t * 7); if (k.t > 45) { f.triebwerk[k.i] = 0; f.segel[k.i] = true; k.vorbei = true; if (!k.zielNah) C.R.leiteUm(f, k.P); C.sag(`Ein Knall! Das Triebwerk ist kaputt und steht. Jetzt müsst ihr nach ${(k.zielNah ? k.ziel : k.P).name}.`, 'schlimm'); } } }
];
export const lageVon = id => LAGEN.find(L => L.id === id);

export const CHANCE = 0.85;           // so oft muss man auf einem normalen Flug etwas entscheiden
const PAUSE = 45;                     // so viele Sekunden Ruhe zwischen zwei Lagen
export const GENUG = 0.7;             // Anteil der Punkte, den man in der Prüfung braucht

// Ein Flug lang. Dieselben Griffe wie Unterwegs (js/ereignisse.js), damit die Karte im Spiel dieselbe ist.
// liste = feste Lagen der Reihe nach (Prüfung), sonst wird eine gewürfelt. kollege = Kollege (js/kollege.js) oder null
export class Kommandant {
  constructor(reise, { liste = null, zufall = Math.random, kollege = null, ohneUmleiten = false, chance = CHANCE } = {}) {
    this.R = reise; this.w = zufall; this.kollege = kollege; this.pruefung = !!liste; this.zustand = 'wartet'; this.E = null; this.k = null; this.logbuch = []; this.meldungen = []; this.wirkt = []; this.ruhe = 0; this.t = 0;
    if (liste) this.offen = liste.map(lageVon);
    else { const topf = LAGEN.filter(L => !(ohneUmleiten && L.umleiten) && (!L.kollege || kollege)).map(L => [zufall(), L]).sort((a, b) => a[0] - b[0]).map(q => q[1]); this.topf = zufall() < chance ? topf : []; this.offen = []; }
    this.gesamt = Math.hypot(reise.ziel.mx - reise.start.mx, reise.ziel.mz - reise.start.mz);
  }
  sag(text, art = 'info') { this.meldungen.push({ text, art }); }
  anteil(f) { return 1 - weit(f, this.R.ziel) / this.gesamt; }
  passt(L, f) {
    const R = this.R; if (f.bruch) return false;
    if (L.wo === 'boden') return f.amBoden && !R.warOben && Math.hypot(f.v[0], f.v[2]) < 1 && this.t > 1.5;
    const a = this.anteil(f); if (this.pruefung) return !f.amBoden && f.hoeheGrund > 1300 && a > L.wo && weit(f, R.ziel) > 25000;      // die Prüfung soll immer vollständig sein
    return !f.amBoden && f.hoeheGrund > 1300 && !R.funk.frage && Math.abs(f.roll) < 14 * GRAD && a > L.wo && (a < (L.bis ?? 1) || this.pruefung) && weit(f, R.ziel) > 40000;
  }
  schritt(f, dt) {
    this.t += dt; for (const x of this.wirkt) if (!x.k.vorbei) x.L.schritt(x.k, this, f, dt); this.wirkt = this.wirkt.filter(x => !x.k.vorbei);
    if (this.zustand !== 'wartet') return; this.ruhe -= dt; if (this.ruhe > 0) return;
    // In der Prüfung der Reihe nach, sonst die erste Lage aus dem Topf, die gerade passt
    for (const L of this.pruefung ? this.offen.slice(0, 1) : this.topf) {
      if (!this.passt(L, f)) continue; const k = L.wann(this.R, f, this.w, this); if (!k) { this.ruhe = 2; continue; }
      this.E = L; this.k = k; this.zustand = 'karte'; this.R.rafferAus(); return;
    }
  }
  waehle(i, f) {
    if (this.zustand !== 'karte') return; const L = this.E, kn = L.karte(this.k).knoepfe[i]; if (!kn) return;
    const e = L.los(this.k, kn[0], this, f); this.logbuch.push({ id: L.id, name: L.name, p: e.p, text: e.sagt }); this.sag(e.sagt, e.p === 2 ? 'gut' : e.p ? 'info' : 'warn');
    if (L.schritt && !this.k.vorbei) this.wirkt.push({ L, k: this.k });
    if (this.pruefung) this.offen.shift(); else this.topf = []; this.ruhe = L.wo === 'boden' ? 2 : PAUSE; this.zustand = this.pruefung ? this.offen.length ? 'wartet' : 'fertig' : 'fertig';
  }
  get punkte() { return this.logbuch.reduce((s, x) => s + x.p, 0); }
  // Für die Abrechnung: { p, voll, ok, alle (in der Prüfung: alle Lagen erlebt?) } oder null, wenn nichts zu entscheiden war
  get urteil() { const n = this.logbuch.length; return n ? { p: this.punkte, voll: 2 * n, ok: this.punkte >= 2 * n * (this.pruefung ? GENUG : 1), alle: !this.pruefung || !this.offen.length } : this.pruefung ? { p: 0, voll: 0, ok: false, alle: false } : null; }
  get zeile() { return this.pruefung && this.zustand !== 'karte' && !this.R.warOben ? () => '👨‍✈️ Prüfung: Heute entscheidest du. Warte auf die Meldungen.' : null; }
  // Was auf dem Wetterradar zu sehen ist (js/bildschirme.js)
  get radar() { const g = this.E && this.E.id === 'gewitter' ? this.k : (this.gew ??= null); if (g) this.gew = g; return g; }
  get ziel() { return null; } get ballon() { return null; } get ergebnis() { return null; } get sicht() { return null; }
}
