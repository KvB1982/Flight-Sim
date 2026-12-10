# Bauplan 3D-Cockpit der Lerche 172

Stand 10.12.2026 (dritter Bauplan, neu gebaut nach Kristians Wunsch: „Maße nach Vorbild, Aussehen nach Vorbild,
Abgleich Innen und Außensicht, runde, flüssige Formen und Übergänge ohne Bruch“).
Vorbild: Kabine eines kleinen Hochdeckers mit vier Sitzen (Vorlage-Bilder von Kristian vom 07.12.2026).
Alle Maße in Metern, Lerche-Maße: x = links, y = oben, z = vorn, Nullpunkt = Schwerpunkt des Flugzeugs.

## Grundsatz: innen folgt außen

Die Kabine sitzt im Meshy-Außenmodell (`modelle/lerche_meshy.glb`). Von innen wird das Modell in der Kiste
|x| < 0,66, y −0,56 … 0,93, z −1,32 … 0,93 aufgeschnitten (`KABINE` in `js/flugzeugbau.js`); alles außerhalb
(Haube, Flügel, Streben) sieht man durch die Scheiben. Deshalb wird innen nichts geschätzt, sondern am Außenmodell gemessen:

| Am Außenmodell gemessen | Wert | Was innen daraus folgt |
|---|---|---|
| Rumpf halbe Breite | 0,55–0,57, bei z 0,93 noch etwa 0,51 | Wand innen `wandX(z)`: 0,55, nach vorn schmaler |
| Türfenster | z −0,60 … 0,125, y 0,375 … 0,70 | Fensterloch und Gummi innen genau dort |
| A-Säule, Vorderkante | z = 0,375 − 0,5 · (y − 0,45) | Säule innen `PF(y)`, gleich breit wie außen (breiter Keil) |
| Scheibe oben | y ≈ 0,93 bei z 0,36 | Scheibenrahmen oben, Decke `K.himmel` 0,91 |
| Motorhaube | Höhen-Tabelle bei z 0,95 (`HAUBE`) | Abdeckung liegt 3 mm darüber und reicht bis z 0,95 |

## Die Hülle: ein Guss

Wände, Säulen und Decke sind **eine** Schale (früher einzelne Kästen, daher die Brüche):
Querschnitte als Super-Ellipse, von der Rückwand bis zur Scheibe durchgezogen (`himmelPunkt`, Winkel-Liste `WINKEL`,
unten an der Wand dichter). Die Säule ist kein eigenes Teil, sondern der Rand der Schale: `kante(a)` zieht ihn in
einem weiten Bogen (`ZWICKEL` 1,25, `bogen`) von der Säule in den oberen Scheibenrand, ganz vorn ist er bei etwa x 0,26.

| Teil | Maß | Vorbild (ungefähr) |
|---|---|---|
| Innenbreite an den Schultern | 1,10 (Wände bei ±0,55) | etwa 1,00 |
| Boden | y −0,40 | – |
| Decke Mitte | y 0,91, zu den Wänden heruntergewölbt | Kopffreiheit über dem Auge ≈ 0,2 |
| Rückwand | z −1,15 | – |
| Kopf des Piloten | [0,25, 0,70, −0,16] | linker Sitz, 0,25 neben der Mitte |
| Scheibenrahmen | Wulst mit rundem Querschnitt `RAHMEN_Q`, läuft ohne Naht Säule – oben – Säule; beginnt bei y 0,395 im Sims-Polster | heller Kunststoff-Rahmen |
| Fenstersims | dunkles Polster `SIMS_Q` von z −0,63 bis zum Brett, steigt vorn zur Brett-Ecke an | Armauflage, geht in den Blendschutz über |
| Farbe | helles Creme-Grau (`HELL_FARBE`, mit etwas eigenem Leuchten `HELL_GLUT`, `HIMMEL_GLUT`) | heller Innenraum der Vorlage |

Die Farben sind im Spiel abgestimmt, nicht in `tools/cockpit.html`: Das Licht im Spiel ist viel stärker, helle Flächen werden dort schnell reinweiß.

## Brett und Blendschutz (`BR`, `BRETT_LAGE`, `LIPPE`)

| Teil | Maß |
|---|---|
| Brett, Vorderseite | z 0,68, von Wand zu Wand (±0,54), 6 cm höher als im zweiten Bauplan, helleres Grau |
| Blendschutz | schlanke, runde Lippe `LIPPE` (7 cm vorspringend, 3 cm stark) entlang `brettRand`, an den Seiten folgt sie der Wand |
| Abdeckung | von der Lippe bis z 0,95, 3 mm über der gemessenen Haube: keine Lücke zur Schnittkante |
| Kompass | oben auf dem Blendschutz |

## Decke

Kugel-Düsen (`DUESE`: 0,42 vom Scheitel, z 0,14), flache helle Sonnenblenden an einer Stange, Lautsprecher-Gitter als Scheibe mit zwei Ringen.

## Fertige Teile aus Meshy

Regel bleibt: Meshy für einzelne Teile, nie für den ganzen Raum. Sitze, Türverkleidungen, Steuerhörner, Mittelkonsole, Pedale
(`modelle/cockpit_*_meshy.glb`). Die Türverkleidung wird über y 0,345 abgeschnitten (`TUER.bisY`, `kappe`), weil darüber unser
eigenes Fenster mit Gummi sitzt, das zum Außenmodell passt.

## Prüfen

`http://localhost:8765/tools/cockpit.html` (Pilot, Mitte hinten, rechter Sitz, außen, Durchsicht). Vor dem Abliefern im Spiel
ansehen: geradeaus, links, rechts, oben, unten, links oben in den Zwickel, iPad- und iPhone-Format, Nacht.
Im Betrachter ragt in der Ansicht „außen“ die Innenwand aus dem runden Bauch; im Spiel ist das Cockpit außen ausgeblendet.

## Bekannte Schwächen

- Die linke Säule ist aus Sicht des Piloten ein breiter Keil. Das ist ehrlich zum Außenmodell (dort ist sie so breit); schmaler ginge nur mit einem Bruch zwischen innen und außen.
- Die Rückwand unter der Decke ist heller als die Seitenwände.
- Keine Hände, keine Gurte, keine Kopfhörer.
