# Woher die 3D-Modelle kommen

| Datei | Herkunft |
|---|---|
| `pilot.glb`, `pilot_bewegungen.glb` | Kim aus dem Schwester-Spiel Police Quest (Figur aus 3D AI Studio, Bewegungen von Mixamo, umgerechnet) |
| `dorf.bin`, `dorf.json`, `dorf.webp` | Häuser aus dem Schwester-Spiel Reitturnier (3D AI Studio), verkleinert mit `tools/dorfmodelle.mjs` |
| `lerche_teile.glb` | Lerche 172, am 29.12.2026 in Blender in bewegliche Teile zerlegt (`tools/blender/beweglich.py`), erzeugt am 07.12.2026 mit Meshy 7 über 3D AI Studio aus einem selbst erzeugten Vorlage-Bild (ausgedachtes Flugzeug, keine Marke, kein Logo). Farbbild auf 1024 Punkte verkleinert mit `tools/glb_bild.py` |
| `bussard_teile.glb` | Bussard 36, am 29.12.2026 in Blender aus `sperber_leicht.glb` gebaut (`tools/blender/beweglich.py`, Funktion `bussard`), ausgedacht |
| `habicht_teile.glb` | Habicht 58, am 29.12.2026 in Blender aus `bussard_teile.glb` gebaut (`tools/blender/beweglich.py`, Funktion `habicht`; Nase und Motorgondeln aus Formen), ausgedacht |
| `leute/b1.glb` … `b7.glb` | sieben Menschen in 13 Haltungen aus dem Schwester-Spiel Powershot, gebaut mit MakeHuman / MPFB (CC0; Pakete in `assets/QUELLEN_MENSCHEN.md` dort) |
| `leute/kapitaen_*.glb`, `leute/einwinker.glb` | fünf Menschen aus dem Schwester-Spiel Police Quest, gebaut mit MakeHuman / MPFB (CC0; dort `assets/QUELLEN.md`), Uniform und Warnweste macht das Spiel selbst |
| `reiher_teile.glb` | Reiher 72, am 29.12.2026 in Blender aus `reiher_leicht.glb` in bewegliche Teile geschnitten (`tools/blender/beweglich.py`, Funktion `reiher`), ausgedacht |
| `cockpit_*_leicht.glb`, `sperber`, `milan`, `falke`, `reiher`, `kranich`, `albatros` `_leicht.glb` | erzeugt am 07.12.2026 mit Meshy 7 über 3D AI Studio (ausgedacht, keine Marke), am 29.12.2026 in Blender 5.3 mit `tools/blender/leicht.py` verkleinert |
