#!/usr/bin/env python3
# Flugsimulator – macht die Funk-Aufnahmen (Flugleiter und Pilot) schneller und natürlicher.
#   python3 -I tools/funk_tempo.py <Ordner mit info/… und pilot/…> [Zielordner, sonst sprache/]
#
# Warum (Kristian am 01.12.2026): „Die Funksprüche wirken zu künstlich, zu langsam, zu lange Pausen zwischen den Wörtern und Buchstaben,
# gerade das Rufzeichen muss viel schneller ausgesprochen werden.“ Am Funk spricht man schnell und ohne Pausen.
#
# Je Datei: (1) Pausen in der Aufnahme kürzen (länger als PAUSE_AB → PAUSE_REST), (2) Stille vorn und hinten fast ganz weg,
# (3) schneller sprechen, ohne dass die Stimme höher wird (ffmpeg atempo; wie schnell: TEMPO), (4) wieder als kleine MP3 speichern.
# Nur EINMAL auf Aufnahmen laufen lassen, die frisch aus sprache_bau.py kommen – sonst wird es doppelt schnell.
# Braucht ffmpeg und numpy.
import subprocess, sys
from pathlib import Path
import numpy as np

RATE = 32000
PAUSE_AB = 0.045      # Stille, die länger ist (Sekunden), wird gekürzt …
PAUSE_REST = 0.03     # … auf so viel
RAND = 0.01           # so viel Stille bleibt vorn und hinten
STILL_DB = -36.0      # leiser als das (gegen die lauteste Stelle der Datei) gilt als Stille
FENSTER = 0.01        # in Stücken von 10 ms gemessen
# Wie viel schneller (1 = wie aufgenommen). Das Rufzeichen am meisten: Piloten rattern es herunter.
TEMPO = {'ruf': 1.7, 'lerche': 1.35}
TEMPO_SONST = {'info': 1.15, 'pilot': 1.18}

def lies(f):
    roh = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', str(f), '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(roh, dtype=np.float32).copy()

def pausenKuerzen(a):
    n = int(FENSTER * RATE); k = len(a) // n
    if k < 3: return a
    rms = np.sqrt((a[:k * n].reshape(k, n) ** 2).mean(axis=1) + 1e-12)
    still = 20 * np.log10(rms / (rms.max() + 1e-12)) < STILL_DB
    laut = np.where(~still)[0]
    if not len(laut): return a
    stuecke, i = [], laut[0]
    stuecke.append(np.zeros(int(RAND * RATE), np.float32))
    while i <= laut[-1]:
        j = i
        while j <= laut[-1] and still[j] == still[i]: j += 1
        teil = a[i * n:j * n]
        if still[i] and (j - i) * FENSTER > PAUSE_AB:      # lange Pause: Mitte herausschneiden, die Ränder bleiben (kein Knacken)
            halb = int(PAUSE_REST * RATE / 2); teil = np.concatenate([teil[:halb], teil[-halb:]])
        stuecke.append(teil); i = j
    stuecke.append(a[(laut[-1] + 1) * n:(laut[-1] + 1) * n + int(RAND * RATE)])
    return np.concatenate(stuecke)

def schreib(a, tempo, aus):
    aus.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-af', f'atempo={tempo:.3f}',
                    '-ac', '1', '-ar', str(RATE), '-c:a', 'libmp3lame', '-b:a', '56k', '-map_metadata', '-1', '-id3v2_version', '0', str(aus)],
                   input=a.astype(np.float32).tobytes(), check=True)

quelle = Path(sys.argv[1])
ziel = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent / 'sprache'
vorher = nachher = 0.0
for wer in ('info', 'pilot'):
    for f in sorted((quelle / wer).glob('*.mp3')):
        a = lies(f); vorher += len(a) / RATE
        b = pausenKuerzen(a); tempo = TEMPO.get(f.stem, TEMPO_SONST[wer])
        schreib(b, tempo, ziel / wer / f.name); nachher += len(b) / RATE / tempo
print(f'Funk-Aufnahmen: zusammen {vorher:.0f} s → {nachher:.0f} s')
