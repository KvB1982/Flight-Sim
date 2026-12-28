# Macht schwere 3D-Modelle leicht, ohne dass man es sieht (Blender 5.3, ohne Fenster).
#
# Meshy liefert jedes Modell mit 30.000 Dreiecken. Im Cockpit stehen elf solcher Teile, das iPad malt also jedes Bild über 300.000
# Dreiecke nur für Sitze, Hörner, Türen und Pedale. Hier bekommt jedes Modell eine Fassung mit wenigen Dreiecken, und die feinen
# Rundungen werden vom schweren Modell in ein Bild gemalt (Normal-Map: Sie sagt dem Licht, wohin jede Stelle „schaut“).
#
#   1. mit einem leeren Blender anfangen und das schwere Modell einlesen
#   2. Kopie machen, doppelte Punkte verschmelzen, Dreiecke zusammenfassen (Decimate)
#   3. neue Abwicklung, dann Farbe und Rundungen vom schweren auf das leichte Modell backen (Cycles)
#   4. als <name>_leicht.glb schreiben
#
# Aufruf:  python tools/blender/leicht.py <Ordner Flight-Sim> [name …]          (Paket bpy: uv pip install bpy)
#    oder  Blender --background --python tools/blender/leicht.py -- <Ordner Flight-Sim> [name …]
# NICHT in ein offenes Blender-Fenster laden (auch nicht über den Blender-Konnektor): Das Programm räumt die Datei leer.
# Die Vorlagen sind die schweren Dateien modelle/<name>_meshy.glb. Sie liegen nur noch in der Git-Geschichte; zurückholen:
#   git checkout 280a20d -- modelle/cockpit_tuer_meshy.glb        (danach nicht mit einchecken)
# Danach für Sperber und Reiher `beweglich.py … propeller` laufen lassen: Es macht die Propellerblätter wieder zu eigenen Teilen.
import bpy, os, sys, time

# Name der Datei ohne _meshy.glb → so viele Dreiecke, Kantenlänge der Bilder
LISTE = {
    'cockpit_horn': (4500, 1024), 'cockpit_sitz': (5000, 2048), 'cockpit_tuer': (8000, 2048), 'cockpit_konsole': (8000, 1024), 'cockpit_pedal': (1200, 512),
    'sperber': (9000, 1024), 'milan': (7000, 1024), 'falke': (9000, 1024), 'reiher': (10000, 1024), 'kranich': (10000, 1024), 'albatros': (10000, 1024),
}

def dreiecke(o):
    o.data.calc_loop_triangles()
    return len(o.data.loop_triangles)


def waehle(S, aktiv, *andere):
    for o in S.objects:
        o.select_set(False)
    for o in (aktiv, *andere):
        o.select_set(True)
    S.view_layers[0].objects.active = aktiv


def leicht(quelle, ziel, anzahl, bild):
    """Ein Modell umrechnen. Gibt (vorher, nachher) in Dreiecken zurück."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    S = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=quelle)
    netze = [o for o in S.objects if o.type == 'MESH']
    waehle(S, netze[0], *netze[1:])
    if len(netze) > 1:
        bpy.ops.object.join()
    schwer = S.view_layers[0].objects.active
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    n0 = dreiecke(schwer)
    if n0 < anzahl * 2:
        raise RuntimeError(f'{os.path.basename(quelle)} hat nur {n0} Dreiecke – schon verkleinert?')
    # das schwere Modell leuchtet in seiner eigenen Farbe: So lässt sich die Farbe ohne Licht abmalen
    for m in schwer.data.materials:
        b = m.node_tree
        tex = next(k for k in b.nodes if k.type == 'TEX_IMAGE')
        em = b.nodes.new('ShaderNodeEmission')
        b.links.new(tex.outputs['Color'], em.inputs['Color'])
        b.links.new(em.outputs['Emission'], next(k for k in b.nodes if k.type == 'OUTPUT_MATERIAL').inputs['Surface'])
    # die leichte Kopie
    klein = schwer.copy(); klein.data = schwer.data.copy(); klein.name = klein.data.name = 'leicht'
    S.collection.objects.link(klein); waehle(S, klein)
    groesse = max(klein.dimensions)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=groesse * 1e-5)
    bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bpy.ops.object.mode_set(mode='OBJECT')
    d = klein.modifiers.new('weniger', 'DECIMATE'); d.ratio = min(1, anzahl / dreiecke(klein)); d.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=d.name)
    bpy.ops.object.shade_smooth()          # überall weich – die scharfen Kanten malt die Normal-Map
    # neue Abwicklung, damit an den Nähten nichts verwischt
    while klein.data.uv_layers:
        klein.data.uv_layers.remove(klein.data.uv_layers[0])
    klein.data.uv_layers.new(name='UVMap')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.004, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    # Material mit zwei leeren Bildern
    M = bpy.data.materials.new('leicht'); M.use_nodes = True; B = M.node_tree; bsdf = next(k for k in B.nodes if k.type == 'BSDF_PRINCIPLED')
    farbe = bpy.data.images.new('farbe', bild, bild); rund = bpy.data.images.new('rundung', bild, bild); rund.colorspace_settings.name = 'Non-Color'
    tf, tn = B.nodes.new('ShaderNodeTexImage'), B.nodes.new('ShaderNodeTexImage'); tf.image = farbe; tn.image = rund
    nm = B.nodes.new('ShaderNodeNormalMap'); bsdf.inputs['Roughness'].default_value = 0.8
    klein.data.materials.clear(); klein.data.materials.append(M)
    S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.render.bake.use_selected_to_active = True; S.render.bake.margin = 6
    S.render.bake.cage_extrusion = groesse * 0.012; S.render.bake.max_ray_distance = groesse * 0.03
    waehle(S, klein, schwer)
    for knoten, art, proben in ((tf, 'EMIT', 4), (tn, 'NORMAL', 8)):
        S.cycles.samples = proben; B.nodes.active = knoten
        bpy.ops.object.bake(type=art)
    B.links.new(tf.outputs['Color'], bsdf.inputs['Base Color']); B.links.new(tn.outputs['Color'], nm.inputs['Color']); B.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    n1 = dreiecke(klein); waehle(S, klein)
    bpy.ops.export_scene.gltf(filepath=ziel, export_format='GLB', use_selection=True, export_image_format='JPEG', export_jpeg_quality=86, export_animations=False)
    return n0, n1


def alle(ordner, nur=None, nach=None):
    bericht = []
    for name, (anzahl, bild) in LISTE.items():
        if nur and name not in nur:
            continue
        q = os.path.join(ordner, 'modelle', name + '_meshy.glb'); z = os.path.join(nach or os.path.join(ordner, 'modelle'), name + '_leicht.glb'); t = time.time()
        a, b = leicht(q, z, anzahl, bild)
        bericht.append(f'{name}: {a} -> {b} Dreiecke, {os.path.getsize(q) // 1024} -> {os.path.getsize(z) // 1024} KB, {time.time() - t:.0f} s')
        print(bericht[-1], flush=True)
    return bericht


if __name__ == '__main__':
    werte = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    if not bpy.app.background:
        raise SystemExit('Nur ohne Fenster starten – sonst wäre die offene Datei weg.')
    alle(werte[0], werte[1:] or None)
