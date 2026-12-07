# Bauplan 3D-Cockpit der Lerche 172

Vorbild: Kabine eines kleinen Hochdeckers mit vier Sitzen (zwei Fotos von Kristian, 07.12.2026).
Alle Maße in Metern, Lerche-Maße: x = links, y = oben, z = vorn, Nullpunkt = Schwerpunkt des Flugzeugs.
Die Kabine ist in das Meshy-Außenmodell (`modelle/lerche_meshy.glb`) eingepasst: Von innen wird das Modell
in der Kiste |x| < 0,66, y −0,56 … 0,93, z −1,32 … 0,93 aufgeschnitten, alles außerhalb (Haube, Flügel, Streben) bleibt sichtbar.

## Kabine (`K` in `js/cockpit3d.js`)

| Teil | Maß | Vorbild (ungefähr) |
|---|---|---|
| Innenbreite an den Schultern | 1,10 (Wände bei ±0,55) | etwa 1,00 |
| Boden | y −0,40 | – |
| Himmel Mitte / am Rand | y 0,86 / 0,76 | Kopffreiheit über dem Auge ≈ 0,16 |
| Rückwand | z −1,15 | – |
| Brett (Vorderseite) | z 0,68 | Auge bis Brett ≈ 0,84 |
| Scheibenfuß Mitte | z 0,86, y 0,555, nach außen tiefer und weiter hinten | Scheibe ohne Mittelstrebe |
| Scheibe oben | y 0,85 | – |
| A-Säule (Vorderkante) | y 0,37 bei z 0,44 → y 0,78 bei z 0,40, x ±0,51…0,55, 6,5 cm tief | steht hinter dem Brett, davor Glas (seit 07.12.2026 abends) |
| Türfenster | z 0,03 … 0,62, y 0,33 … 0,72 | – |
| Kopf des Piloten | [0,25, 0,70, −0,16] | linker Sitz, 0,25 neben der Mitte |

## Brett (`BR`, `BRETT_LAGE`)

| Teil | Maß |
|---|---|
| Breite | 1,08 (±0,54, von Wand zu Wand) |
| Oberkante | y 0,465 in der Mitte, nach außen 2 cm tiefer, Ecken mit 0,12 Halbmesser |
| Unterkante | y 0,085 |
| Blendschutz | gepolsterter Wulst, 5 cm stark, 6 cm vorspringend, läuft an den Seiten bis fast zum Boden des Bretts |
| Sechserblock (Fahrt, Horizont, Höhe / Wende, Kurs, Vario) | Mitten bei x 0,156 / 0,252 / 0,348, y 0,185 und 0,091 (Brett-Maße), Halbmesser 4 cm |
| Funkstapel | Mitte des Bretts |
| Steuerhörner | Säulen bei x ±0,25, y −0,065 (Brett-Maße), unter den Uhren |
| Schalterreihe | links unten, Zündschloss ganz links |

Brett-Maße: y 0 = 0,20 m über dem Lerche-Nullpunkt, Brett-Vorderseite 0,80 = z 0,68.

## Prüfen

`python3 tools/server.py`, dann `http://localhost:8765/tools/cockpit.html` (Pilot, Mitte hinten, rechter Sitz, außen)
und im Spiel `?start=bahn` mit Kamera Cockpit.

## Lücken (seit 07.12.2026 abends)

Kristian sah Lücken zwischen Blendschutz, Haube und Säulen. Ursachen und Regel:

- Das Außenmodell wird bis z 0,93 weggeschnitten. Alles, was das Cockpit nicht selbst zudeckt, ist dort ein Loch in eine hohle Hülle.
  Deshalb reicht die Abdeckung über dem Brett bis z 0,95 (über die Schnittkante hinaus) und liegt dort 3 mm über der Haube (`HAUBE`, gemessen mit senkrechten Strahlen auf das Modell bei z 0,95).
- Die Abdeckung beginnt hinten genau an der Oberkante der schwarzen Wand hinter dem Brett (y 0,495, z 0,70) und geht bis an beide Seitenwände (±0,55).
- Die Seitenwände reichen vorn bis z 0,96 und unter die Abdeckung; der Fuß der Säule steht seit 07.12.2026 abends hinter dem Brett auf der Fensterbank.
- **Wer die Schnitt-Ebenen (`KABINE`) oder das Außenmodell ändert, misst die Haube neu und prüft das Cockpit aus mehreren Blicken (geradeaus, nach unten, links, rechts, Mitte hinten).**

## Säulen hinter dem Brett (07.12.2026 abends)

In der echten Vorlage steht die Säule ein gutes Stück hinter dem Brett; Brett und Blendschutz stehen frei im Fenster, neben ihnen sieht man durch Glas hinaus. So ist es jetzt gebaut (`PF`, `PB`, `SIMS` in `js/cockpit3d.js`). Säulen, Himmel und Sonnenblenden haben die Farbe der Türverkleidung.
