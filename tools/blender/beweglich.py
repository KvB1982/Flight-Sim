# Schneidet Flugzeuge in Blender in bewegliche Teile – mit geschlossenen Schnittflächen.
#
# Meshy liefert ein Flugzeug als EINE hohle Schale. Früher zerschnitt das Spiel sie beim Laden selbst: Schlug ein Ruder aus, sah man an der
# Kante ins hohle Innere. Hier schneidet Blender mit „Boolean“ (Körper minus Körper). Dabei entstehen neue Flächen genau am Schnitt, jedes
# Teil ist danach rundum zu, und zwischen Flügel und Ruder bleibt ein schmaler Spalt wie bei einem echten Flugzeug.
#
#   lerche(ordner)     : modelle/lerche_meshy.glb   → modelle/lerche_teile.glb (Rumpf, 4 Flügel-Ruder, Höhen- und Seitenruder, 3 Räder, Haube, Blätter)
#   bussard(ordner)    : modelle/sperber_leicht.glb → modelle/bussard_teile.glb (größer, petrol, ohne festes Fahrwerk, bewegliche Ruder)
#   habicht(ordner)    : modelle/bussard_teile.glb  → modelle/habicht_teile.glb (zweimotorig: spitze Nase, zwei Motorgondeln)
#   reiher(ordner)     : modelle/reiher_leicht.glb  → modelle/reiher_teile.glb (Verkehrsflugzeug: ohne festes Fahrwerk, bewegliche Ruder)
#   propeller(ordner)  : modelle/sperber_leicht.glb, reiher_leicht.glb bekommen die Propellerblätter als eigene Teile
#
# Läuft über den Blender-Konnektor in einer offenen Sitzung (eigene Szene, alles andere bleibt, wie es ist; danach wird aufgeräumt):
#   ns = {}; exec(compile(open('…/tools/blender/beweglich.py').read(), 'beweglich', 'exec'), ns); print(ns['lerche']('…/Flight-Sim'), ns['propeller']('…/Flight-Sim'))
# oder ohne Fenster:  python tools/blender/beweglich.py <Ordner Flight-Sim> [lerche|bussard|habicht|reiher|propeller]
#
# Alle Orte sind in Spiel-Achsen angegeben: x = zur linken Fläche, y = oben, z = vorn. Blender hat z oben: (x, y, z) → (x, −z, y).
# Vorlage der Lerche: das ganze Modell von Meshy, nur noch in der Git-Geschichte:  git checkout f071b97 -- modelle/lerche_meshy.glb   (nicht wieder einchecken)
import bpy, bmesh, os, sys
from math import cos, sin, pi
from mathutils import Matrix, Vector

SPIEL = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))      # Spiel → Blender
SPALT = 0.006                                                                  # so viele Meter Luft an jeder Schnittkante


def B(x, y, z):
    return Vector((x, -z, y))


# ---------------------------------------------------------------- eigene Szene auf und wieder zu
class Werkstatt:
    """Eine leere Szene zum Arbeiten. Am Ende verschwindet nur, was hier dazugekommen ist."""
    ARTEN = ('objects', 'meshes', 'materials', 'images')

    def __enter__(self):
        self.alt = {k: {x.session_uid for x in getattr(bpy.data, k)} for k in self.ARTEN}      # Nummern statt Verweise: sonst stürzt Blender beim Löschen ab
        self.fenster = bpy.context.window
        if self.fenster:
            self.vorher = self.fenster.scene; self.S = bpy.data.scenes.new('Flugsim Werkstatt'); self.fenster.scene = self.S
        elif not bpy.app.background:
            raise RuntimeError('Kein Blender-Fenster gefunden: lieber aufhören, als in einer offenen Datei etwas zu löschen')
        else:
            self.S = bpy.context.scene
            for o in list(self.S.objects):
                bpy.data.objects.remove(o)
        return self

    def __exit__(self, *_):
        for k in self.ARTEN:
            neu = [x for x in getattr(bpy.data, k) if x.session_uid not in self.alt[k]]
            if neu:
                bpy.data.batch_remove(neu)
        if self.fenster:
            self.fenster.scene = self.vorher; bpy.data.scenes.remove(self.S)

    def lade(self, datei):
        bpy.ops.import_scene.gltf(filepath=datei)
        o = next(x for x in self.S.objects if x.type == 'MESH')
        o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix()
        for x in [x for x in self.S.objects if x is not o]:
            bpy.data.objects.remove(x)
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5); bm.to_mesh(o.data); bm.free()
        return o

    def koerper(self, punkte, flaechen, uv):
        """Ein Schneide-Körper aus Punkten (Spiel-Achsen). Alle Ecken zeigen auf dieselbe Stelle im Farbbild (uv): So werden die Schnittflächen einfarbig."""
        me = bpy.data.meshes.new('schnitt'); me.from_pydata([B(*p) for p in punkte], [], flaechen)
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        l = me.uv_layers.new(name='UVMap'); [setattr(d, 'uv', uv) for d in l.data]
        o = bpy.data.objects.new('schnitt', me); self.S.collection.objects.link(o); return o

    def prisma(self, ecken, tief, uv):
        """Vieleck `ecken` (Liste von Punkten) um den Vektor `tief` in die Länge gezogen"""
        n = len(ecken); p = list(ecken) + [tuple(a + b for a, b in zip(e, tief)) for e in ecken]
        return self.koerper(p, [list(range(n))[::-1], list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)], uv)

    def rechne(self, o, schnitt, art, name=None):
        """art = 'INTERSECT' (nur was im Schneide-Körper liegt, als neues Teil) oder 'DIFFERENCE' (alles andere, am Teil selbst)"""
        if art == 'INTERSECT':
            k = o.copy(); k.data = o.data.copy(); self.S.collection.objects.link(k); o = k
        if name:
            o.name = o.data.name = name
        m = o.modifiers.new('schnitt', 'BOOLEAN'); m.object = schnitt; m.operation = art; m.solver = 'EXACT'; m.material_mode = 'INDEX'
        self.S.view_layers[0].objects.active = o
        for i in range(10):      # Manchmal kommt nichts oder nur ein Rest heraus (Flächen liegen zu genau aufeinander): Schneide-Körper ein paar Millimeter verschieben, dann das andere Rechenverfahren
            m.solver = 'EXACT' if i < 5 else 'FLOAT'; schnitt.location = (0.0023 * i, -0.0017 * i, 0.0031 * i); bpy.context.view_layer.update()
            me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            if len(me.vertices) > (0 if art == 'INTERSECT' else 0.6 * len(o.data.vertices)):
                break
        o.modifiers.clear(); alt = o.data; o.data = me; me.name = o.name; bpy.data.meshes.remove(alt)
        return o

    def weich(self, o, grad):
        for x in self.S.objects:
            x.select_set(x is o)
        self.S.view_layers[0].objects.active = o
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
        bpy.ops.object.shade_smooth_by_angle(angle=grad * pi / 180)
        # „nach Winkel“ hängt sonst als Modifier am Objekt; der Export wendet ihn an

    def gelenk(self, o, ort, achse=None):
        """Drehpunkt in die Mitte des Teils legen und die Achse dazuschreiben (kommt im Spiel als userData.achse an)"""
        p = B(*ort); o.data.transform(Matrix.Translation(-p)); o.location = p
        if achse:
            o['achse'] = [float(a) for a in achse]

    def schreibe(self, ziel, teile, **mehr):
        # use_active_scene: sonst kommt auch mit, was in anderen Szenen der offenen Datei ausgewählt ist
        for x in self.S.objects:
            x.select_set(x in teile)
        bpy.ops.export_scene.gltf(filepath=ziel, export_format='GLB', use_selection=True, use_active_scene=True, export_image_format='AUTO', export_animations=False, export_extras=True, export_apply=True, **mehr)


def dreiecke(o):
    o.data.calc_loop_triangles(); return len(o.data.loop_triangles)


def zu(o):
    """Ist das Teil rundum geschlossen? Zahl der offenen Kanten"""
    bm = bmesh.new(); bm.from_mesh(o.data); n = sum(1 for e in bm.edges if e.is_boundary); bm.free(); return n


# ---------------------------------------------------------------- die Lerche
# So wird das Modell von Meshy zur Lerche in Metern (am Spiel abgelesen: gleiche Länge und Mitte wie die selbst gebaute Lerche)
MAL, SCHIEB = 5.515274161, (0.0032288, 0.2159585, -1.5080630)
KANTE = lambda a: -1.25 + (a - 0.8) * 0.058           # Hinterkante des Flügels je Abstand a von der Mitte
TIEF = 0.3                                            # Klappen und Querruder: die hinteren 30 cm
GELENK = lambda a: KANTE(a) + TIEF
KLAPPE, QUER = (0.72, 2.9), (2.9, 4.95)               # von … bis (Abstand von der Mitte)
HOEHE_Z = -4.475                                      # Gelenk des Höhenruders
SEITE = ((0.13, -4.57), (1.51, -5.07))                # Gelenk des Seitenruders, von unten (y, z) nach oben
PROP_AB, NABE, HAUBE = 2.1, (0.0018, 0.334, 2.19), 0.19


def lerche(ordner, ziel=None):
    with Werkstatt() as w:
        o = w.lade(os.path.join(ordner, 'modelle', 'lerche_meshy.glb'))
        # Datei (Blender-Achsen) → Spiel-Achsen → Nase nach vorn drehen (x, y, z) → (z, y, −x) → Meter → Blender
        dreh = Matrix(((0, 0, 1, 0), (0, 1, 0, 0), (-1, 0, 0, 0), (0, 0, 0, 1)))
        o.data.transform(SPIEL @ Matrix.Translation(SCHIEB) @ Matrix.Scale(MAL, 4) @ dreh @ SPIEL.inverted())
        vorher = dreiecke(o); uvs = o.data.uv_layers.active.data
        # die Farbe der Schnittflächen: eine Stelle mitten auf dem weißen Flügel (Oberseite, Spiel-Ort 3 | oben | −0,4)
        f = min((p for p in o.data.polygons if p.normal.z > 0.8), key=lambda p: (p.center - B(3.4, 1.0, -0.4)).length); weiss = uvs[f.loop_start].uv.copy()
        # die drei Räder mit Verkleidung sind schon eigene Inseln
        bm = bmesh.new(); bm.from_mesh(o.data); inseln, offen = [], set(bm.verts)
        while offen:
            a = offen.pop(); st, c = [a], [a]
            while st:
                for e in st.pop().link_edges:
                    for b in e.verts:
                        if b in offen:
                            offen.discard(b); st.append(b); c.append(b)
            inseln.append([v.index for v in c])
        bm.free(); inseln.sort(key=len, reverse=True)
        teile = []
        for ids in inseln[1:]:
            k = o.copy(); k.data = o.data.copy(); w.S.collection.objects.link(k); s = set(ids)
            bm = bmesh.new(); bm.from_mesh(k.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in s], context='VERTS'); bm.to_mesh(k.data); bm.free()
            m = sum((v.co for v in k.data.vertices), Vector()) / len(k.data.vertices); k.name = 'rad0' if m.y < -0.6 else 'rad1' if m.x > 0 else 'rad2'; teile.append(k)
        s = set(inseln[0]); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in s], context='VERTS'); bm.to_mesh(o.data); bm.free()
        o.name = 'fest'
        # Schneide-Körper: g = Luft. Beim Teil selbst ist er etwas kleiner (−SPALT), am Rumpf etwas größer (+SPALT)
        def fluegel(sg, a0, a1, g):
            a0, a1 = a0 - g, a1 + g
            return w.prisma([(sg * a0, 0.6, GELENK(a0) + g), (sg * a1, 0.6, GELENK(a1) + g), (sg * a1, 0.6, -2.2), (sg * a0, 0.6, -2.2)], (0, 0.9, 0), weiss)
        def hoehe(sg, g):
            return w.prisma([(sg * (0.1 - g), -0.25, HOEHE_Z + g), (sg * 2.6, -0.25, HOEHE_Z + g), (sg * 2.6, -0.25, -6.2), (sg * (0.1 - g), -0.25, -6.2)], (0, 0.42, 0), weiss)
        def seite(g):
            z = lambda y: SEITE[0][1] + (y - SEITE[0][0]) / (SEITE[1][0] - SEITE[0][0]) * (SEITE[1][1] - SEITE[0][1]) + g
            return w.prisma([(-0.3, 0.2 - g, z(0.2 - g)), (-0.3, 1.9, z(1.9)), (-0.3, 1.9, -6.5), (-0.3, 0.2 - g, -6.5)], (0.6, 0, 0), weiss)
        def nabe(r, z0, z1, n=40):
            return w.prisma([(NABE[0] + r * cos(2 * pi * i / n), NABE[1] + r * sin(2 * pi * i / n), z0) for i in range(n)], (0, 0, z1 - z0), weiss)
        schnitte = [(f'{n}{"L" if sg > 0 else "R"}', (lambda g, sg=sg, v=v: fluegel(sg, *v, g))) for sg in (1, -1) for n, v in (('klappe', KLAPPE), ('quer', QUER))]
        schnitte += [('hoeheL', lambda g: hoehe(1, g)), ('hoeheR', lambda g: hoehe(-1, g)), ('seite', seite), ('prop', lambda g: nabe(1.2, PROP_AB - g, 3.0))]
        fertig = {}
        for name, form in schnitte:
            fertig[name] = w.rechne(o, form(-SPALT if name != 'prop' else 0), 'INTERSECT', name)
        for name, form in schnitte:
            w.rechne(o, form(SPALT if name != 'prop' else 0), 'DIFFERENCE')
        # Propeller: Haube und Blätter trennen (die Blätter verschwinden bei schnellem Motor)
        fertig['blatt'] = w.rechne(fertig['prop'], nabe(HAUBE, 1.9, 3.2), 'INTERSECT', 'haube'); fertig['haube'] = fertig.pop('blatt')
        w.rechne(fertig['prop'], nabe(HAUBE, 1.9, 3.2), 'DIFFERENCE', 'blatt'); fertig['blatt'] = fertig.pop('prop')
        # Gelenke
        mitte_y = lambda t, a: (lambda ys: sum(ys) / len(ys))([v.co.z for v in t.data.vertices if abs(abs(v.co.x) - a) < 0.15])
        for sg, s in ((1, 'L'), (-1, 'R')):
            for n, (a0, a1) in (('klappe', KLAPPE), ('quer', QUER)):
                t = fertig[n + s]; p = [(sg * a, mitte_y(t, a), GELENK(a)) for a in (a0 + 0.1, a1 - 0.1)]
                achse = [b - a for a, b in zip(*p)]; achse = [-x for x in achse] if achse[0] < 0 else achse
                w.gelenk(t, p[0], achse)
        for n in ('hoeheL', 'hoeheR'):
            w.gelenk(fertig[n], (0, 0.04, HOEHE_Z), (1, 0, 0))
        w.gelenk(fertig['seite'], (0, SEITE[0][0], SEITE[0][1]), (0, SEITE[1][0] - SEITE[0][0], SEITE[1][1] - SEITE[0][1]))
        w.gelenk(fertig['haube'], NABE); w.gelenk(fertig['blatt'], NABE)
        teile = [o] + teile + list(fertig.values())
        for t in teile:
            w.weich(t, 40)
        bericht = {t.name: (dreiecke(t), zu(t)) for t in teile}
        w.schreibe(ziel or os.path.join(ordner, 'modelle', 'lerche_teile.glb'), teile)
    return f'Lerche: vorher {vorher} Dreiecke; Teile (Dreiecke, offene Kanten): {bericht}'


# ---------------------------------------------------------------- Propellerblätter der anderen Flugzeuge
# In den Achsen und Maßen der Datei (Spiel-Achsen, Nase nach −x): von … bis in x, Naben (y, z), Halbmesser der Blätter und der Haube
PROPELLER = {
    'sperber': dict(x=(-0.737, -0.694), naben=[(-0.006, 0.0)], aussen=0.25, haube=0.034),
    'reiher': dict(x=(-0.312, -0.266), naben=[(-0.040, 0.276), (-0.040, -0.276)], aussen=0.136, haube=0.026),
}


def propeller(ordner, nur=None, nach=None):
    aus = []
    for name, P in PROPELLER.items():
        if nur and name not in nur:
            continue
        with Werkstatt() as w:
            o = w.lade(os.path.join(ordner, 'modelle', name + '_leicht.glb')); o.name = 'fest'
            if len(w.S.objects) != 1:
                raise RuntimeError(name + ' ist schon zerlegt')
            uv = (0.002, 0.002); x0, x1 = P['x']; teile = [o]
            rohr = lambda n, r, a, b, k=32: w.prisma([(a, n[0] + r * cos(2 * pi * i / k), n[1] + r * sin(2 * pi * i / k)) for i in range(k)], (b - a, 0, 0), uv)
            for i, n in enumerate(P['naben']):
                ring = w.rechne(rohr(n, P['aussen'], x0, x1), rohr(n, P['haube'], x0 - 0.1, x1 + 0.1), 'DIFFERENCE')
                t = w.rechne(o, ring, 'INTERSECT', f'blatt{i}'); w.rechne(o, ring, 'DIFFERENCE')
                w.gelenk(t, ((x0 + x1) / 2, *n), (-1, 0, 0)); teile.append(t)
            for t in teile:
                w.S.view_layers[0].objects.active = t
                for p in t.data.polygons:
                    p.use_smooth = True
            aus.append(f'{name}: ' + str({t.name: (dreiecke(t), zu(t)) for t in teile}))
            w.schreibe(os.path.join(nach or os.path.join(ordner, 'modelle'), name + '_leicht.glb'), teile)
    return aus


# ---------------------------------------------------------------- der Bussard 36 (aus dem Sperber)
# Das Reiseflugzeug bekommt kein neues Modell von Meshy: Es ist der Sperber, etwas größer, ohne das feste Fahrwerk (das neue mit Gelenken baut
# js/reiseflugzeugbau.js aus Formen), in Petrol statt Rot und mit Rudern, die sich bewegen. Ab hier Meter, Nase nach +z wie bei der Lerche.
B_MAL, B_SCHIEB, B_BLATT = 5.45, (0.0, 0.2, -1.4), 0.74
B_KANTE = lambda a: -1.33 + (a - 0.9) * 0.068
B_TIEF, B_KLAPPE, B_QUER = 0.36, (0.80, 2.75), (2.75, 4.35)
B_HOEHE_Z, B_SEITE = -5.0, ((0.47, -5.0), (1.67, -5.42))


def umfaerben(o, von=0, ziel=(0.02, 0.40, 0.50)):
    """Alles Rote (von = 0) oder Blaugrüne (von = 2) im Farbbild wird petrol (oder ziel), hell bleibt hell"""
    import numpy as np
    for m in o.data.materials:
        for n in m.node_tree.nodes:
            if n.type != 'TEX_IMAGE' or not any(l.to_socket.name == 'Base Color' for a in n.outputs for l in a.links):
                continue
            b = n.image; p = np.array(b.pixels[:], dtype=np.float32).reshape(-1, 4); r, g, bl = p[:, 0], p[:, 1], p[:, 2]
            rot = np.clip((r - np.maximum(g, bl)) * 2.2, 0, 1) if von == 0 else np.clip((np.minimum(g, bl) - r - 0.06) * 5, 0, 1); wert = np.maximum(r, 0.02) if von == 0 else np.minimum(1, bl * 2.1)
            for i, z in enumerate(ziel):
                p[:, i] = p[:, i] * (1 - rot) + z * wert * rot
            b.pixels = p.ravel().tolist(); b.update(); b.pack()


def bussard(ordner, ziel=None):
    with Werkstatt() as w:
        bpy.ops.import_scene.gltf(filepath=os.path.join(ordner, 'modelle', 'sperber_leicht.glb')); alle = {x.name.split('.')[0]: x for x in w.S.objects if x.type == 'MESH'}
        o, blatt = alle['fest'], alle['blatt0']; o.name = 'fest'; umfaerben(o)
        dreh = Matrix(((0, 0, 1, 0), (0, 1, 0, 0), (-1, 0, 0, 0), (0, 0, 0, 1)))
        inMeter = SPIEL @ Matrix.Translation(B_SCHIEB) @ Matrix.Scale(B_MAL, 4) @ dreh @ SPIEL.inverted()
        for t in (o, blatt):
            t.data.transform(inMeter @ t.matrix_world); t.parent = None; t.matrix_world = Matrix.Identity(4)
            bm = bmesh.new(); bm.from_mesh(t.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bm.to_mesh(t.data); bm.free()
        uvs = o.data.uv_layers.active.data
        f = min((p for p in o.data.polygons if p.normal.z > 0.8), key=lambda p: (p.center - B(3.0, 0.0, -0.4)).length); weiss = uvs[f.loop_start].uv.copy()
        # Das feste Fahrwerk ab: Hauptfahrwerk knapp unter der Flügelunterseite (sie steigt nach außen an), Bugrad knapp unter der Haube
        unten = lambda a: -0.103 * B_MAL + 0.2 + (a - 0.25 * B_MAL) * 0.12 - 0.012
        for sg in (1, -1):
            a0, a1 = 1.15, 1.95
            w.rechne(o, w.prisma([(sg * a0, unten(a0), 0.05), (sg * a1, unten(a1), 0.05), (sg * a1, -2, 0.05), (sg * a0, -2, 0.05)], (0, 0, -1.45), weiss), 'DIFFERENCE')
        bug = [(3.0, -0.12), (2.32, -0.155), (2.0, -0.345), (1.6, -0.52), (1.3, -0.575), (0.7, -0.62)]      # (z, y) knapp unter der Haube
        w.rechne(o, w.prisma([(-0.27, y, z) for z, y in bug[1:]] + [(-0.27, -2, 0.7), (-0.27, -2, 2.32)], (0.54, 0, 0), weiss), 'DIFFERENCE')
        # was jetzt noch lose herumhängt (abgeschnittene Reste), fliegt weg: Nur das große Stück bleibt
        bm = bmesh.new(); bm.from_mesh(o.data); offen, inseln = set(bm.verts), []
        while offen:
            a = offen.pop(); st, c = [a], [a]
            while st:
                for e in st.pop().link_edges:
                    for b in e.verts:
                        if b in offen:
                            offen.discard(b); st.append(b); c.append(b)
            inseln.append(c)
        inseln.sort(key=len, reverse=True); weg = [v for c in inseln[1:] if max(v.co.z for v in c) < -0.25 for v in c]
        bmesh.ops.delete(bm, geom=weg, context='VERTS'); bm.to_mesh(o.data); bm.free()
        gel = lambda a: B_KANTE(a) + B_TIEF
        def fluegel(sg, a0, a1, g):
            a0, a1 = a0 - g, a1 + g
            return w.prisma([(sg * a0, -0.55, gel(a0) + g), (sg * a1, -0.55, gel(a1) + g), (sg * a1, -0.55, -1.75), (sg * a0, -0.55, -1.75)], (0, 0.9, 0), weiss)
        def hoehe(sg, g):
            return w.prisma([(sg * (0.16 - g), -0.12, B_HOEHE_Z + g), (sg * 2.6, -0.12, B_HOEHE_Z + g), (sg * 2.6, -0.12, -6.2), (sg * (0.16 - g), -0.12, -6.2)], (0, 0.42, 0), weiss)
        def seite(g):
            (y0, z0), (y1, z1) = B_SEITE; z = lambda y: z0 + (y - y0) / (y1 - y0) * (z1 - z0) + g
            return w.prisma([(-0.3, y0 - g, z(y0 - g)), (-0.3, 1.9, z(1.9)), (-0.3, 1.9, -6.5), (-0.3, y0 - g, -6.5)], (0.6, 0, 0), weiss)
        schnitte = [(f'{n}{"L" if sg > 0 else "R"}', (lambda g, sg=sg, v=v: fluegel(sg, *v, g))) for sg in (1, -1) for n, v in (('klappe', B_KLAPPE), ('quer', B_QUER))]
        schnitte += [('hoeheL', lambda g: hoehe(1, g)), ('hoeheR', lambda g: hoehe(-1, g)), ('seite', seite)]
        fertig = {n: w.rechne(o, form(-SPALT), 'INTERSECT', n) for n, form in schnitte}
        for n, form in schnitte:
            w.rechne(o, form(SPALT), 'DIFFERENCE')
        mitte_y = lambda t, a: (lambda ys: sum(ys) / len(ys))([v.co.z for v in t.data.vertices if abs(abs(v.co.x) - a) < 0.2])
        for sg, s in ((1, 'L'), (-1, 'R')):
            for n, (a0, a1) in (('klappe', B_KLAPPE), ('quer', B_QUER)):
                t = fertig[n + s]; p = [(sg * a, mitte_y(t, a), gel(a)) for a in (a0 + 0.1, a1 - 0.1)]
                achse = [b - a for a, b in zip(*p)]; w.gelenk(t, p[0], [-x for x in achse] if achse[0] < 0 else achse)
        for n in ('hoeheL', 'hoeheR'):
            w.gelenk(fertig[n], (0, 0.09, B_HOEHE_Z), (1, 0, 0))
        w.gelenk(fertig['seite'], (0, *B_SEITE[0]), (0, B_SEITE[1][0] - B_SEITE[0][0], B_SEITE[1][1] - B_SEITE[0][1]))
        nabe = tuple((Matrix.Translation(B_SCHIEB) @ Matrix.Scale(B_MAL, 4) @ dreh) @ Vector((-0.7155, -0.006, 0)))
        blatt.name = 'blatt'; w.gelenk(blatt, nabe); blatt.data.transform(Matrix.Diagonal((B_BLATT, 1, B_BLATT, 1)))
        teile = [o, blatt] + list(fertig.values())
        for t in teile:
            w.weich(t, 40)
        bericht = {t.name: (dreiecke(t), zu(t)) for t in teile}
        w.schreibe(ziel or os.path.join(ordner, 'modelle', 'bussard_teile.glb'), teile)
    return f'Bussard: Teile (Dreiecke, offene Kanten): {bericht}; Nabe {nabe}'


# ---------------------------------------------------------------- der Habicht 58 (zweimotorig, aus dem Bussard)
# Nase ohne Propeller, dafür zwei Motorgondeln auf den Flügeln, alles H_MAL-mal so groß. Orange statt Petrol. Rumpf, Flügel und Ruder sind die des Bussard.
H_MAL, H_MOTOR, H_BLATT = 1.083, (1.65, -0.05, 1.42), 0.80


def roehre(w, ringe, uv, n=28):
    """Ein runder Körper aus Ringen [(z, Mitte y, halbe Breite, halbe Höhe)], um x = 0; vorn und hinten zu. uv(winkel, ringnummer) = Farbe je Fläche"""
    pts, fl, farben = [], [], []
    for z, y, b, h in ringe:
        pts += [B(b * cos(2 * pi * i / n), y + h * sin(2 * pi * i / n), z) for i in range(n)]
    for k in range(len(ringe) - 1):
        for i in range(n):
            j = (i + 1) % n; fl.append([k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i]); farben.append(uv(2 * pi * (i + 0.5) / n, k))
    fl += [list(range(n)), list(range((len(ringe) - 1) * n, len(ringe) * n))]; farben += [uv(pi / 2, 0), uv(pi / 2, len(ringe) - 2)]
    me = bpy.data.meshes.new('roehre'); me.from_pydata(pts, [], fl); l = me.uv_layers.new(name='UVMap')
    for f, u in zip(me.polygons, farben):
        for i in f.loop_indices:
            l.data[i].uv = u
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('roehre', me); w.S.collection.objects.link(o); return o


def habicht(ordner, ziel=None):
    import numpy as np
    with Werkstatt() as w:
        bpy.ops.import_scene.gltf(filepath=os.path.join(ordner, 'modelle', 'bussard_teile.glb')); T = {x.name.split('.')[0]: x for x in w.S.objects if x.type == 'MESH'}
        for x in T.values():
            m = x.matrix_world.copy(); x.parent = None; x.matrix_world = m
        o, blatt = T['fest'], T.pop('blatt'); stoff = o.data.materials[0]; umfaerben(o, 2, (0.86, 0.36, 0.05))
        # Farben suchen: ein weißer, ein farbiger (orange) und ein dunkler Punkt im Farbbild (die Mitte einer Fläche, die diese Farbe hat)
        knoten = next(n for n in stoff.node_tree.nodes if n.type == 'TEX_IMAGE' and any(l.to_socket.name == 'Base Color' for a in n.outputs for l in a.links))
        bild = knoten.image; W, H = bild.size; px = np.array(bild.pixels[:], dtype=np.float32).reshape(H, W, 4)[:, :, :3]; uvs = o.data.uv_layers.active.data; best = {}
        for f in o.data.polygons:
            u = sum((uvs[i].uv for i in f.loop_indices), Vector((0, 0))) / len(f.loop_indices); c = px[int(u.y * H) % H, int(u.x * W) % W]
            for n, z in (('weiss', (0.9, 0.9, 0.9)), ('bunt', (0.75, 0.31, 0.05)), ('dunkel', (0.06, 0.08, 0.08))):
                d = float(np.abs(c - np.array(z)).sum()) - min(f.area, 0.02) * 5
                if n not in best or d < best[n][0]:
                    best[n] = (d, u.copy())
        F = {n: v[1] for n, v in best.items()}
        # Nase: vorn abschneiden (samt Propellerhaube) und durch eine spitze Nase ersetzen, die genau an den Rumpf anschließt
        w.rechne(o, w.prisma([(-2, -2, 2.10), (2, -2, 2.10), (2, 2, 2.10), (-2, 2, 2.10)], (0, 0, 2), F['weiss']), 'DIFFERENCE')
        rand = [v.co for v in o.data.vertices if abs(v.co.y + 2.10) < 0.004]; breit = max(abs(c.x) for c in rand); oben, unten = max(c.z for c in rand), min(c.z for c in rand); my, hh = (oben + unten) / 2, (oben - unten) / 2
        lang = 1.35; ringe = [(2.06, my, breit * 0.985, hh * 0.985)]
        for k in range(1, 13):
            t = k / 12; s = max(0.02, (1 - t ** 1.9) ** 0.62); ringe.append((2.10 + lang * t, my - 0.05 * t, breit * s, hh * s))
        neu = [roehre(w, ringe, lambda a, k: F['bunt'] if k > 9 else F['weiss'], 40)]
        x, y, z = H_MOTOR; hauben = []
        for sg in (1, -1):
            g = roehre(w, [(z - 0.03, y, 0.15, 0.15), (z - 0.07, y, 0.24, 0.23), (z - 0.18, y - 0.01, 0.30, 0.28), (z - 0.45, y - 0.03, 0.335, 0.315), (z - 0.9, y - 0.05, 0.345, 0.33), (z - 1.3, y - 0.08, 0.32, 0.30), (z - 1.7, y - 0.12, 0.25, 0.22), (z - 2.05, y - 0.17, 0.15, 0.12), (z - 2.3, y - 0.2, 0.03, 0.02)],
                       lambda a, k: F['bunt'] if abs(sin(a) - 0.05) < 0.2 and k > 1 else F['weiss'], 36)
            g.data.transform(Matrix.Translation(B(sg * x, 0, 0))); neu.append(g)
            for s in (1, -1):      # zwei dunkle Öffnungen für die Kühlluft
                e = roehre(w, [(z - 0.10, y - 0.02, 0.07, 0.055), (z - 0.045, y - 0.02, 0.066, 0.05)], lambda a, k: F['dunkel'], 16); e.data.transform(Matrix.Translation(B(sg * x + s * 0.17, 0, -0.02))); neu.append(e)
            n = 'L' if sg > 0 else 'R'
            h = roehre(w, [(z - 0.06, 0, 0.15, 0.15), (z + 0.04, 0, 0.145, 0.145), (z + 0.16, 0, 0.11, 0.11), (z + 0.26, 0, 0.055, 0.055), (z + 0.30, 0, 0.012, 0.012)], lambda a, k: F['bunt'], 24); h.data.transform(Matrix.Translation(B(sg * x, y, 0)))
            h.name = 'haube' + n; w.gelenk(h, (sg * x, y, z)); hauben.append(h)
            b = blatt.copy(); b.data = blatt.data.copy(); w.S.collection.objects.link(b); b.name = 'blatt' + n; b.data.transform(Matrix.Diagonal((H_BLATT, 1, H_BLATT, 1))); b.location = B(sg * x, y, z); hauben.append(b)
        bpy.data.objects.remove(blatt)
        # Eigenes Material ohne Beulen-Bild: Jede Fläche zeigt auf nur einen Punkt im Bild, daraus kann die Grafikkarte keine Beulen rechnen (es würde flimmern)
        glatt = stoff.copy(); glatt.name = 'glatt'; bs = next(n for n in glatt.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        for l in list(bs.inputs['Normal'].links):
            glatt.node_tree.links.remove(l)
        for n in [n for n in glatt.node_tree.nodes if n.type == 'NORMAL_MAP' or (n.type == 'TEX_IMAGE' and n.image != bild)]:
            glatt.node_tree.nodes.remove(n)
        for t in neu + hauben:
            if not t.data.materials:
                t.data.materials.append(glatt)
        # Nase und Gondeln mit dem Rumpf zu einem Teil verbinden
        for q in w.S.objects:
            q.select_set(q in neu or q is o)
        w.S.view_layers[0].objects.active = o; bpy.ops.object.join()
        teile = list(T.values()) + hauben
        for t in teile:
            t.data.transform(Matrix.Scale(H_MAL, 4)); t.location = t.location * H_MAL; w.weich(t, 40)
        w.schreibe(ziel or os.path.join(ordner, 'modelle', 'habicht_teile.glb'), teile)
        return f'Habicht: { {t.name: dreiecke(t) for t in teile} } Nase {breit:.2f} {hh:.2f}'


# ---------------------------------------------------------------- der Reiher 72 (das Verkehrsflugzeug, das man selbst fliegt)
# Dasselbe Modell wie im anderen Verkehr, auf 27 m gebracht (gemessen an Bildern von der Seite und von oben mit Meter-Raster).
R_MAL, R_SCHIEB = 14.3, (0, 1.78, -1.13)
R_HINTEN, R_KLAPPE, R_QUER = -0.64, (1.75, 8.75), (8.9, 12.6)                 # Hinterkante der Flügel (gerade), Klappen und Querruder von … bis (Meter von der Mitte)
R_SEITE = ((1.25, -12.57), (5.72, -13.91))                                     # Gelenk des Seitenruders: (y, z) unten und oben


def reiher(ordner, ziel=None):
    with Werkstatt() as w:
        bpy.ops.import_scene.gltf(filepath=os.path.join(ordner, 'modelle', 'reiher_leicht.glb')); T = {x.name.split('.')[0]: x for x in w.S.objects if x.type == 'MESH'}
        dreh = Matrix(((0, 0, 1, 0), (0, 1, 0, 0), (-1, 0, 0, 0), (0, 0, 0, 1)))
        inMeter = SPIEL @ Matrix.Translation(R_SCHIEB) @ Matrix.Scale(R_MAL, 4) @ dreh @ SPIEL.inverted(); o = T['fest']
        for t in T.values():
            t.data.transform(inMeter @ t.matrix_world); t.parent = None; t.matrix_world = Matrix.Identity(4)
            bm = bmesh.new(); bm.from_mesh(t.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-3); bm.to_mesh(t.data); bm.free()
        uvs = o.data.uv_layers.active.data
        farbe = lambda p: uvs[min(o.data.polygons, key=lambda q: (q.center - B(*p)).length).loop_start].uv.copy()
        weiss, bauch, blau = farbe((5.5, 1.8, 0.8)), farbe((0.6, -1.7, 0.2)), farbe((0.1, 3.5, -12.9))
        # Das feste Fahrwerk ab: Haupträder außen neben den Wülsten am Bauch, Bugrad unter der Nase
        for sg in (1, -1):
            w.rechne(o, w.prisma([(sg * 1.80, -1.13, 1.2), (sg * 3.2, -1.13, 1.2), (sg * 3.2, -3, 1.2), (sg * 1.64, -3, 1.2), (sg * 1.64, -1.64, 1.2), (sg * 1.75, -1.42, 1.2)], (0, 0, -2.6), bauch), 'DIFFERENCE')
        w.rechne(o, w.prisma([(-0.6, y, z) for z, y in ((11.3, -1.20), (10.6, -1.325), (9.9, -1.40), (9.2, -1.455))] + [(-0.6, -3, 9.2), (-0.6, -3, 11.3)], (1.2, 0, 0), bauch), 'DIFFERENCE')
        # lose Reste weg: Was nicht am großen Stück hängt und tief sitzt
        bm = bmesh.new(); bm.from_mesh(o.data); offen, inseln = set(bm.verts), []
        while offen:
            a = offen.pop(); st, c = [a], [a]
            while st:
                for e in st.pop().link_edges:
                    for b in e.verts:
                        if b in offen:
                            offen.discard(b); st.append(b); c.append(b)
            inseln.append(c)
        inseln.sort(key=len, reverse=True); weg = [v for c in inseln[1:] if max(v.co.z for v in c) < -0.9 for v in c]
        bmesh.ops.delete(bm, geom=weg, context='VERTS'); bm.to_mesh(o.data); bm.free()
        def fluegel(sg, a0, a1, tief, g):
            a0, a1 = a0 - g, a1 + g; z = R_HINTEN + tief + g
            return w.prisma([(sg * a0, 0.7, z), (sg * a1, 0.7, z), (sg * a1, 0.7, -2.2), (sg * a0, 0.7, -2.2)], (0, 1.9, 0), weiss)
        def hoehe(sg, g):
            return w.prisma([(sg * (0.22 - g), 4.7, -12.95 + g), (sg * 4.5, 4.7, -12.95 + g), (sg * 4.5, 4.7, -14.2), (sg * (0.22 - g), 4.7, -14.2)], (0, 0.8, 0), weiss)
        def seite(g):
            (y0, z0), (y1, z1) = R_SEITE; z = lambda y: z0 + (y - y0) / (y1 - y0) * (z1 - z0) + g
            return w.prisma([(-0.5, y0 - g, z(y0)), (-0.5, y1 + g, z(y1)), (-0.5, y1 + g, -15.5), (-0.5, y0 - g, -15.5)], (1.0, 0, 0), blau)
        schnitte = [(f'{n}{"L" if sg > 0 else "R"}', (lambda g, sg=sg, v=v, t=t: fluegel(sg, *v, t, g))) for sg in (1, -1) for n, v, t in (('klappe', R_KLAPPE, 0.68), ('quer', R_QUER, 0.5))]
        schnitte += [('hoeheL', lambda g: hoehe(1, g)), ('hoeheR', lambda g: hoehe(-1, g)), ('seite', seite)]
        fertig = {n: w.rechne(o, form(-2 * SPALT), 'INTERSECT', n) for n, form in schnitte}
        for n, form in schnitte:
            w.rechne(o, form(2 * SPALT), 'DIFFERENCE')
        mitte_y = lambda t, a: (lambda ys: sum(ys) / len(ys))([v.co.z for v in t.data.vertices if abs(abs(v.co.x) - a) < 0.5] or [v.co.z for v in t.data.vertices])
        for sg, s in ((1, 'L'), (-1, 'R')):
            for n, (a0, a1), t in (('klappe', R_KLAPPE, 0.68), ('quer', R_QUER, 0.5)):
                q = fertig[n + s]; p = [(sg * a, mitte_y(q, a), R_HINTEN + t) for a in (a0 + 0.2, a1 - 0.2)]
                achse = [b - a for a, b in zip(*p)]; w.gelenk(q, p[0], [-x for x in achse] if achse[0] < 0 else achse)
        for n in ('hoeheL', 'hoeheR'):
            w.gelenk(fertig[n], (0, 5.1, -12.95), (1, 0, 0))
        w.gelenk(fertig['seite'], (0, *R_SEITE[0]), (0, R_SEITE[1][0] - R_SEITE[0][0], R_SEITE[1][1] - R_SEITE[0][1]))
        naben = {}
        for n, sg in (('blatt0', 1), ('blatt1', -1)):
            naben[n] = tuple((Matrix.Translation(R_SCHIEB) @ Matrix.Scale(R_MAL, 4) @ dreh) @ Vector((-0.289, -0.04, sg * 0.276))); w.gelenk(T[n], naben[n])
        teile = list(T.values()) + list(fertig.values())
        for t in teile:
            w.weich(t, 40)
        bericht = {t.name: (dreiecke(t), zu(t)) for t in teile}
        w.schreibe(ziel or os.path.join(ordner, 'modelle', 'reiher_teile.glb'), teile)
    return f'Reiher: Teile (Dreiecke, offene Kanten): {bericht}; Naben {naben}'


# ---------------------------------------------------------------- der Kranich 320 (Mittelstrecken-Jet, Stufe 9)
# Maße gemessen an Bildern mit Meter-Raster. In der Datei schaut die Nase nach −x; K_SCHIEB legt die Mitte in Rumpfhöhe und die Haupträder kurz hinter den Schwerpunkt.
K_MAL, K_SCHIEB = 19.77, (0, 2.2, -1.136)
K_KLAPPE = ((2.35, 6.62), lambda a: -1.25)                                     # innere Klappe: von … bis, Gelenk-Linie z(a)
K_AUSSEN = ((6.75, 12.4), lambda a: -1.35 - (a - 6.75) * 0.30)
K_QUER = ((12.5, 15.5), lambda a: -3.25 - (a - 12.5) * 0.30)
K_HOEHE = ((1.2, 6.15), lambda a: -17.25 - (a - 1.2) * 0.30)
K_SEITE = ((2.42, -16.85), (8.05, -18.75))


def kranich(ordner, ziel=None):
    with Werkstatt() as w:
        o = w.lade(os.path.join(ordner, 'modelle', 'kranich_leicht.glb')); o.name = o.data.name = 'fest'
        o.data.transform(SPIEL @ Matrix.Translation(K_SCHIEB) @ Matrix.Scale(K_MAL, 4) @ SPIEL.inverted() @ Matrix.Rotation(pi / 2, 4, 'Z'))
        uvs = o.data.uv_layers.active.data
        farbe = lambda p: uvs[min(o.data.polygons, key=lambda q: (q.center - B(*p)).length).loop_start].uv.copy()
        weiss, grau, blau = farbe((0, 2.1, 6)), farbe((4.0, -0.5, -0.5)), farbe((0.15, 3.5, -16))
        # Das feste Fahrwerk ab: Haupträder mit Streben unter dem Flügel, Bugrad unter der Nase
        for sg in (1, -1):
            w.rechne(o, w.prisma([(sg * x, y, 0.2) for x, y in ((2.36, -0.95), (4.95, -0.82), (4.95, -4.5), (1.4, -4.5), (1.4, -2.32), (2.05, -2.0), (2.3, -1.5))], (0, 0, -2.2), grau), 'DIFFERENCE')
        w.rechne(o, w.prisma([(-0.62, -1.90, 13.2), (-0.62, -1.90, 11.3), (-0.62, -4.5, 11.3), (-0.62, -4.5, 13.2)], (1.24, 0, 0), weiss), 'DIFFERENCE')
        # lose Reste weg (was tief sitzt und nicht am großen Stück hängt; die Triebwerke sitzen auch lose in der Datei, sie bleiben)
        bm = bmesh.new(); bm.from_mesh(o.data); offen, inseln = set(bm.verts), []
        while offen:
            a = offen.pop(); st, c = [a], [a]
            while st:
                for e in st.pop().link_edges:
                    for b in e.verts:
                        if b in offen:
                            offen.discard(b); st.append(b); c.append(b)
            inseln.append(c)
        inseln.sort(key=len, reverse=True); weg = [v for c in inseln[1:] if max(v.co.z for v in c) < -0.85 and len(c) < 400 and not all(abs(abs(v.co.x) - 5.95) < 1.4 for v in c) for v in c]
        bmesh.ops.delete(bm, geom=weg, context='VERTS'); bm.to_mesh(o.data); bm.free()
        def flaeche(sg, F, y0, y1, hinten, g, uv):
            (a0, a1), z = F; a0, a1 = a0 - g, a1 + g
            return w.prisma([(sg * a0, y0, z(a0) + g), (sg * a1, y0, z(a1) + g), (sg * a1, y0, hinten), (sg * a0, y0, hinten)], (0, y1 - y0, 0), uv)
        def seite(g):
            (y0, z0), (y1, z1) = K_SEITE; z = lambda y: z0 + (y - y0) / (y1 - y0) * (z1 - z0) + g
            return w.prisma([(-0.5, y0 - g, z(y0)), (-0.5, y1 + g, z(y1)), (-0.5, y1 + g, -21), (-0.5, y0 - g, -21)], (1.0, 0, 0), blau)
        schnitte = [(f'{n}{"L" if sg > 0 else "R"}', (lambda g, sg=sg, F=F, m=m: flaeche(sg, F, *m, g, grau))) for sg in (1, -1) for n, F, m in (('klappe', K_KLAPPE, (-1.25, 0.5, -3.6)), ('aussen', K_AUSSEN, (-1.2, 0.6, -5.2)), ('quer', K_QUER, (-0.4, 0.95, -5.6)), ('hoehe', K_HOEHE, (0.7, 2.0, -20.2)))]
        schnitte += [('seite', seite)]
        fertig = {n: w.rechne(o, form(-3 * SPALT), 'INTERSECT', n) for n, form in schnitte}
        for n, form in schnitte:
            w.rechne(o, form(3 * SPALT), 'DIFFERENCE')
        def mitte(t, a, z):      # Höhe der Fläche an der Gelenk-Linie
            v = [v.co.z for v in t.data.vertices if abs(abs(v.co.x) - a) < 0.7 and abs(-v.co.y - z) < 0.3] or [v.co.z for v in t.data.vertices]
            return (min(v) + max(v)) / 2
        for sg, s in ((1, 'L'), (-1, 'R')):
            for n, ((a0, a1), z) in (('klappe', K_KLAPPE), ('aussen', K_AUSSEN), ('quer', K_QUER), ('hoehe', K_HOEHE)):
                q = fertig[n + s]; p = [(sg * a, mitte(q, a, z(a)), z(a)) for a in (a0 + 0.3, a1 - 0.3)]; achse = [b - a for a, b in zip(*p)]; w.gelenk(q, p[0], [-x for x in achse] if achse[0] < 0 else achse)
        w.gelenk(fertig['seite'], (0, *K_SEITE[0]), (0, K_SEITE[1][0] - K_SEITE[0][0], K_SEITE[1][1] - K_SEITE[0][1]))
        teile = [o] + list(fertig.values())
        for t in teile:
            w.weich(t, 40)
        bericht = {t.name: (dreiecke(t), zu(t)) for t in teile}
        w.schreibe(ziel or os.path.join(ordner, 'modelle', 'kranich_teile.glb'), teile)
    return f'Kranich: Teile (Dreiecke, offene Kanten): {bericht}; Inseln {[len(c) for c in inseln[:12]]}'


if __name__ == '__main__' and bpy.app.background:
    werte = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    if not werte[1:] or 'lerche' in werte:
        print(lerche(werte[0]))
    if not werte[1:] or 'bussard' in werte:
        print(bussard(werte[0]))
    if not werte[1:] or 'habicht' in werte:
        print(habicht(werte[0]))
    if not werte[1:] or 'reiher' in werte:
        print(reiher(werte[0]))
    if not werte[1:] or 'kranich' in werte:
        print(kranich(werte[0]))
    if not werte[1:] or 'propeller' in werte:
        print(propeller(werte[0]))
