// Flugsimulator – die Daten-Tabelle im Flug (seit 07.12.2026, Kristian: „die wesentlichen Kennzahlen übersichtlich darstellen –
// Kurs, Höhe, Geschwindigkeit, Sink-/Steigrate, Pitch, Trim, Motorleistung … eine kleine Tabelle mit den Daten auf einen Blick“).
// Ein schmales Band über dem Instrumentenbrett (außen über dem kleinen Horizont). Jede Zelle: oben der Name, darunter die Zahl,
// beim Überlandflug klein darunter, was der Flugplan gerade verlangt („Soll“). Ein- und ausschalten: F4, Knopf „Daten“, Menü.
// Die Zahlen sind die, die auch die Instrumente zeigen (ein falsch gestellter Höhenmesser zeigt hier dasselbe Falsche).
import { KN, FT, GRAD } from './flugzeuge.js';
import { kursZeigt, steigZeigt, BRETT_ANTEIL } from './instrumente.js';

const grad3 = r => String(Math.round(((r / GRAD) % 360 + 360) % 360) || 360).padStart(3, '0');
const r10 = v => Math.round(v / 10) * 10;
const plus = v => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v);
const WICHTIG = ['kurs', 'hoehe', 'fahrt', 'steig', 'gas', 'klappen', 'raeder', 'raederZu', 'motoren'];      // für Anfänger: nur das hier
export const DATEN_TAKT = 0.2;              // so oft (Sekunden) werden die Zahlen neu geschrieben – öfter flimmert es nur

// Die Zeilen der Tabelle als reine Daten (ohne Bildschirm, damit man sie prüfen kann).
// soll = was der kleine Flugplan liefert (planInfo in reiseansicht.js) oder null.
// Jede Zeile: { id, name, wert, einheit, soll, warn } – warn = deutlich neben dem Soll oder gefährlich.
export function datenZeilen(f, soll) {
  const hoehe = (f.p[1] + (f.nn || 0) + (f.hoeheFehler || 0)) / FT, ias = (f.iasZeigt ?? f.ias) / KN, fpm = steigZeigt(f) / FT * 60;
  const nick = Math.round(f.nick / GRAD), roll = Math.round(f.roll / GRAD), S = soll && !soll.fertig && !f.amBoden ? soll : null;   // am Boden (vor dem Start, nach der Landung) kein Soll
  const kursAb = S ? Math.abs(((Math.round(kursZeigt(f) / GRAD) - +S.kurs) % 360 + 540) % 360 - 180) : 0;
  const z = [
    { id: 'kurs', name: 'Kurs', wert: grad3(kursZeigt(f)) + '°', einheit: 'Kurskreisel', soll: S ? S.kurs + '°' : null, warn: kursAb > 15 },
    { id: 'hoehe', name: 'Höhe', wert: String(r10(hoehe)), einheit: 'ft', soll: S ? r10(S.hoehe) + '' : null, warn: !!S && Math.abs(hoehe - S.hoehe) > 250 },
    { id: 'grund', name: 'über Grund', wert: String(r10(Math.max(0, f.hoeheGrund / FT))), einheit: 'ft', soll: null, warn: !f.amBoden && f.hoeheGrund / FT < 300 && fpm < -300 },
    { id: 'fahrt', name: 'Fahrt', wert: String(Math.round(ias)), einheit: 'kn', soll: S ? S.ias + '' : null, warn: f.abriss > 0.3 || (!!S && Math.abs(ias - S.ias) > 12) },
    { id: 'steig', name: 'Steigen', wert: plus(r10(fpm)), einheit: 'ft/min', soll: S && Math.abs(S.steig) > 50 ? plus(Math.round(S.steig / 50) * 50) : S ? '±0' : null, warn: fpm < -1200 },
    { id: 'nick', name: 'Nick', wert: (nick > 0 ? '▲ ' : nick < 0 ? '▼ ' : '') + Math.abs(nick) + '°', einheit: 'Nase', soll: null, warn: Math.abs(nick) > 20 },
    { id: 'quer', name: 'Quer', wert: roll ? `${Math.abs(roll)}° ${roll > 0 ? 'R' : 'L'}` : '0°', einheit: 'Schräglage', soll: null, warn: Math.abs(roll) > 40 },
    { id: 'trimm', name: 'Trimm', wert: plus(Math.round(f.trimm * 100)), einheit: f.trimm > 0.05 ? 'Nase ▲' : f.trimm < -0.05 ? 'Nase ▼' : 'Mitte', soll: null, warn: false },
    { id: 'gas', name: 'Gas', wert: Math.round(f.gas * 100) + ' %', einheit: r10(f.drehzahl) + ' U/min', soll: null, warn: false },
    { id: 'klappen', name: 'Klappen', wert: f.T.klappen[f.klappenStufe] + '°', einheit: 'Stufe ' + f.klappenStufe, soll: S && S.anflug ? S.klappen + '°' : null, warn: false },
  ];
  // Einziehfahrwerk: drei grüne Lampen = Räder unten und eingerastet
  if (f.T.fahrwerkEin) z.push({ id: f.fahrwerk > 0.98 ? 'raeder' : 'raederZu', name: 'Räder', wert: f.fahrwerk > 0.98 ? '●●●' : f.fahrwerk < 0.02 ? '○○○' : '…', einheit: f.fahrwerk > 0.98 ? 'unten' : f.fahrwerk < 0.02 ? 'drin' : 'fahren', soll: null, warn: f.fahrwerk < 0.98 && !f.amBoden && f.hoeheGrund < 150 });
// Zwei Motoren. Fällt einer aus, steht hier nur „welcher?“ – das soll man selbst an der Nase merken. Erst die Segelstellung zeigt es an.
  if (f.T.motoren) { const krank = f.triebwerk.some(k => k < 0.95), weiss = f.segel.some(Boolean); z.push({ id: 'motoren', name: 'Motoren', wert: !krank ? '● ●' : weiss ? f.triebwerk.map((k, i) => f.segel[i] ? '▮' : k > 0.95 ? '●' : '✕').join(' ') : 'welcher?', einheit: 'links rechts', soll: null, warn: krank }); }
  return z;
}

// Das Band auf dem Bildschirm (ein <div id="daten"> aus index.html)
export class DatenTafel {
  constructor(el) { this.el = el; this.zeit = 0; this.text = ''; this.an = false; this.kurz = false; }      // kurz = nur das Wichtigste zeigen
  // zeigen = ob es gerade zu sehen sein soll; cockpit = ob das Instrumentenbrett unten liegt (dann sitzt das Band darüber)
  // oben = im 3D-Cockpit: das Band liegt oben, damit es die Uhren im Bild nicht verdeckt
  male(f, sek, zeigen, cockpit, sollVon, oben = false) {
    if (zeigen !== this.an) { this.an = zeigen; this.el.classList.toggle('an', zeigen); document.body.classList.toggle('mit-daten', zeigen); this.zeit = 0; }
    if (!zeigen) return;
    this.el.classList.toggle('cockpit', cockpit); this.el.classList.toggle('oben', oben);
    this.el.style.setProperty('--brett', (BRETT_ANTEIL * 100) + '%');
    this.zeit -= sek; if (this.zeit > 0) return; this.zeit = DATEN_TAKT;
    const Z = datenZeilen(f, sollVon ? sollVon() : null).filter(z => !this.kurz || WICHTIG.includes(z.id));
    let h = '';
    for (const z of Z) h += `<div class="dz${z.warn ? ' warn' : ''}" data-id="${z.id}"><i>${z.name}</i><b>${z.wert}</b><u>${z.einheit}</u>${z.soll !== null ? `<s>Soll ${z.soll}</s>` : ''}</div>`;
    if (h !== this.text) { this.text = h; this.el.innerHTML = h; }
  }
}
