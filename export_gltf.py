"""
Export du modele Blender vers glTF (.glb) pour la visite web.

    blender --background ../maison.blend --python export_gltf.py -- maison.glb

- applique les modificateurs (chanfreins, booleens deja appliques)
- cree des UV "box mapping" en metres (coordonnees monde) pour que les textures
  du viewer soient a l'echelle reelle (lames 20 cm, carreaux 60 cm, ...)
- remplace les materiaux proceduraux par leur couleur de base (le viewer
  reconstruit les textures a partir du nom du materiau)
- supprime ce qui ne sert pas au web (etiquettes, cameras, lumieres, terrain hors champ)
"""
import bpy
import bmesh
import random
import sys
import os

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
out = os.path.abspath(argv[0] if argv else "maison.glb")

scene = bpy.context.scene

# ------------------------------------------------------------------ nettoyage
for ob in list(bpy.data.objects):
    if ob.type in {'CAMERA', 'LIGHT', 'FONT'} or ob.name.startswith("Label_"):
        bpy.data.objects.remove(ob, do_unlink=True)
for ob in list(bpy.data.objects):
    if ob.type == 'EMPTY':
        bpy.data.objects.remove(ob, do_unlink=True)
# les drivers des volets dependaient de l'Empty supprime
for ob in bpy.data.objects:
    if ob.animation_data:
        ob.animation_data_clear()

# ------------------------------------------------------------------ materiaux -> couleur unie PBR
for m in bpy.data.materials:
    if not m.use_nodes:
        continue
    nt = m.node_tree
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    out_node = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), None)
    if not bsdf:
        continue
    for inp in ("Base Color", "Normal", "Roughness"):
        for l in list(bsdf.inputs[inp].links):
            nt.links.remove(l)
    c = m.diffuse_color
    bsdf.inputs["Base Color"].default_value = (c[0], c[1], c[2], 1)
    for n in list(nt.nodes):
        if n not in (bsdf, out_node):
            nt.nodes.remove(n)

# ------------------------------------------------------------------ UV box-mapping en metres
for ob in bpy.data.objects:
    if ob.type != 'MESH':
        continue
    # appliquer les modificateurs
    if ob.modifiers:
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        ob.modifiers.clear()
        old = ob.data
        ob.data = me
        if old.users == 0:
            bpy.data.meshes.remove(old)
    mw = ob.matrix_world
    me = ob.data
    bm = bmesh.new()
    bm.from_mesh(me)
    uv = bm.loops.layers.uv.verify()
    rot = mw.to_3x3()
    for f in bm.faces:
        n = (rot @ f.normal)
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for l in f.loops:
            p = mw @ l.vert.co
            if az >= ax and az >= ay:
                l[uv].uv = (p.x, p.y)
            elif ax >= ay:
                l[uv].uv = (p.y, p.z)
            else:
                l[uv].uv = (p.x, p.z)
    # teinte propre a chaque lame / couvre-joint / lame de claustra (couleur de sommet par ilot)
    if ob.name.startswith(("CJ_", "Claustra", "Pergola_lame", "Banc_lame")):
        col = bm.loops.layers.color.new("Col")
        seen = set()
        rnd = random.Random(hash(ob.name) & 0xffff)
        for f0 in bm.faces:
            if f0.index in seen:
                continue
            stack, island = [f0], []
            seen.add(f0.index)
            while stack:
                f = stack.pop()
                island.append(f)
                for v in f.verts:
                    for g in v.link_faces:
                        if g.index not in seen:
                            seen.add(g.index)
                            stack.append(g)
            k = rnd.uniform(0.72, 1.0)
            tint = (k, k * rnd.uniform(0.97, 1.0), k * rnd.uniform(0.92, 1.0), 1.0)
            for f in island:
                for l in f.loops:
                    l[col] = tint
    bm.to_mesh(me)
    bm.free()

bpy.ops.export_scene.gltf(
    filepath=out,
    export_format='GLB',
    export_apply=True,
    export_yup=True,
    export_texcoords=True,
    export_normals=True,
    export_materials='EXPORT',
    export_cameras=False,
    export_lights=False,
    export_animations=False,
    export_extras=False,
    **({"export_vertex_color": "ACTIVE"} if "export_vertex_color" in
       bpy.ops.export_scene.gltf.get_rna_type().properties.keys() else {}),
)
print("exported", out, os.path.getsize(out) // 1024, "KB")
