# Bauplan 3D-Cockpit der Lerche 172

Stand 10.12.2026 (dritter Bauplan, neu gebaut nach Kristians Wunsch: „Maße nach Vorbild, Aussehen nach Vorbild,
Abgleich Innen und Außensicht, runde, flüssige Formen und Übergänge ohne Bruch“).
Vorbild: Kabine eines kleinen Hochdeckers mit vier Sitzen (Vorlage-Bilder von Kristian vom 07.12.2026).
Alle Maße in Metern, Lerche-Maße: x = links, y = oben, z = vorn, Nullpunkt = Schwerpunkt des Flugzeugs.

## Grundsatz: innen folgt außen

Die Kabine sitzt im Meshy-Außenmodell (`modelle/lerche_teile.glb`, bis 28.12.2026 `lerche_meshy.glb`). Von innen wird das Modell in der Kiste
|x| < 0,66, y −0,56 … 0,93, z −1,32 … 0,93 aufgeschnitten (`KABINE` in `js/flugzeugbau.js`); alles außerhalb
(Haube, Flügel, Streben) sieht man durch die Scheiben. Deshalb wird innen nichts geschätzt, sondern am Außenmodell gemessen:

| Am Außenmodell gemessen | Wert | Was innen daraus folgt |
|---|---|---|
| Rumpf halbe Breite | 0,55–0,57, bei z 0,93 noch etwa 0,51 | Wand innen `wandX(z)`: 0,55, nach vorn schmaler |
| Türfenster (Seitenbild ohne Strebe, 10.12.2026) | schräges Viereck: vorn unten z 0,19 / y 0,41, vorn oben z 0,12 / y 0,74, hinten oben z −0,61 / y 0,69, hinten unten z −0,59 / y 0,35 | Innen gleiche Ober-, Unter- und Hinterkante; die Vorderkante läuft innen gleichlaufend zur Scheibenkante und 5 bis 14 cm weiter vorn (`TF(y)`), damit die Säule schlank ist |
| A-Säule | Glaskante der Frontscheibe z = 0,375 − 0,5 · (y − 0,45); außen ist die Säule 12 bis 19 cm breit | Vorderkante innen `PF(y)` wie außen; innen ist die Säule ein runder Pfosten von 10,5 cm (`SAEULE_BREIT`), so breit wie der Wulst des Scheibenrahmens |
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
(`modelle/cockpit_*_leicht.glb`). Die Türverkleidung wird über y 0,345 abgeschnitten (`TUER.bisY`, `kappe`), weil darüber unser
eigenes Fenster mit Gummi sitzt, das zum Außenmodell passt.

## Prüfen

`http://localhost:8765/tools/cockpit.html` (Pilot, Mitte hinten, rechter Sitz, außen, Durchsicht). Vor dem Abliefern im Spiel
ansehen: geradeaus, links, rechts, oben, unten, links oben in den Zwickel, iPad- und iPhone-Format, Nacht.
Im Betrachter ragt in der Ansicht „außen“ die Innenwand aus dem runden Bauch; im Spiel ist das Cockpit außen ausgeblendet.

## Bekannte Schwächen

- Die Säule ist innen mit Absicht schlanker als am Außenmodell (dort 12 bis 19 cm, aus dem Pilotensitz wäre das ein breiter Keil; Kristian am 10.12.2026: „sieht nicht nach einem Match aus“). Von außen sieht man das nicht, weil die Fenster des Außenmodells dunkel und undurchsichtig sind. Zum Vergleichen: Außenhülle ohne Kabinen-Schnitt mit beidseitigem Material aus `K.auge` malen und daneben das Cockpit aus derselben Kamera.
- Die Rückwand unter der Decke ist heller als die Seitenwände.
- Keine Hände, keine Gurte, keine Kopfhörer.
