"""Turns the plain triangles of export_buildings.mjs into models for Godot: welds them,
takes the edge off every corner, sorts the faces by what they are made of and bakes how
much sky reaches each spot.

    /path/to/python3.11 toybox/tools/buildings.py <raw folder> toybox/assets/buildings [name...]

In the .glb: vertex color = the color of the stuff, its alpha = the kind of stuff (see
KINDS, divided by 16), UV = place in the baked picture <name>_ao.webp. Team colors
are left white, of kind `team roof` or `team cloth`.
"""
import bpy, bmesh, json, math, os, sys
import numpy as np
from mathutils import Matrix, Vector

KINDS = ['stone', 'wood', 'thatch', 'teamroof', 'teamcloth', 'plaster', 'metal', 'gold', 'cloth', 'leaf', 'rock', 'dirt', 'glow', 'slate', 'bone', 'skin']
SWATCH = {
    'stone': ('#9a9284', 'stone'), 'stoneDark': ('#6f685d', 'stone'), 'stoneLight': ('#b9b1a1', 'stone'),
    'wood': ('#8a5f37', 'wood'), 'woodDark': ('#5e3f22', 'wood'), 'woodLight': ('#b08458', 'wood'), 'bark': ('#5a3d22', 'wood'),
    'thatch': ('#c9a24a', 'thatch'), 'thatchDark': ('#9d7c2f', 'thatch'),
    'slate': ('#59606b', 'slate'), 'slateDark': ('#40454d', 'slate'),
    'plaster': ('#e2d3b0', 'plaster'), 'iron': ('#8e959d', 'metal'), 'ironDark': ('#5d636a', 'metal'), 'steel': ('#d4d9de', 'metal'),
    'gold': ('#e8b923', 'gold'), 'goldDark': ('#a57d10', 'gold'), 'leather': ('#7a5230', 'cloth'), 'cloth': ('#9b7a4f', 'cloth'),
    'grass': ('#5d8a34', 'leaf'), 'leaf': ('#3f7a2a', 'leaf'), 'leafDark': ('#2b5a1f', 'leaf'), 'pine': ('#24502a', 'leaf'),
    'rock': ('#8a857c', 'stone'), 'rockDark': ('#6a665e', 'stone'), 'dirt': ('#87683f', 'dirt'),
    'bone': ('#f5ecd2', 'bone'), 'horn': ('#e3d6b8', 'bone'),
    'mail': ('#7c838b', 'metal'), 'linen': ('#dcc79a', 'cloth'), 'trousers': ('#6b5338', 'cloth'), 'boot': ('#4d3523', 'cloth'), 'coat': ('#efe9dd', 'cloth'),
    'skin': ('#e2b08a', 'skin'), 'skinDark': ('#c98f68', 'skin'), 'orc': ('#a4bd55', 'skin'), 'orcDark': ('#6f8c34', 'skin'), 'moss': ('#7cc49c', 'skin'),
    'amber': ('#ffc23a', 'gold'), 'fur': ('#6e4c30', 'cloth'), 'wolf': ('#858b95', 'cloth'),
    'red': ('#a03a28', 'cloth'), 'pink': ('#e39a92', 'cloth'), 'orange': ('#d8752a', 'gold'), 'black': ('#1c1a18', 'cloth'),
}


def linear(hexa):
    c = [int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return np.array([v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c])


UNITS = {'mail', 'linen', 'trousers', 'boot', 'coat', 'skin', 'skinDark', 'orc', 'orcDark', 'moss', 'amber', 'fur', 'wolf'}  # only for these
NAMES = list(SWATCH)
LIN = np.array([linear(SWATCH[n][0]) for n in NAMES])


def classify(rgb, part, material, normal, name):
    """The kind of stuff, and its color."""
    r, g, b = rgb
    if material == 'glow':
        return 'glow', rgb
    big = max(r, g, b, 1e-4)
    if b > 0.45 * big and g < 0.45 * min(r + 0.25 * b, b) and b > g * 2.2 and big > 0.02:
        light = 0.55 + 0.45 * min(1, big)
        if g > 0.1 * big:
            light *= 1.15
        roof = part == 'body' and normal.z > 0.12
        return ('teamroof' if roof else 'teamcloth'), np.array([light] * 3)
    # What counts most is the hue; the old shading only made things darker or lighter.
    a = rgb / big
    best, score = None, 1e9
    for i, n in enumerate(NAMES):
        if n in UNITS and part != 'engine':
            continue
        s = LIN[i]
        d = np.sum((a - s / s.max()) ** 2) * 3 + 0.10 * abs(math.log((big + 0.01) / (s.max() + 0.01)))
        if d < score:
            best, score = i, d
    kind = SWATCH[NAMES[best]][1]
    if material == 'metal' and kind != 'gold':
        kind = 'metal'
    if name == 'human_goldmine' and kind == 'stone':
        kind = 'rock'
    # Halfway between what it was and the pure swatch: some of the old shading goes, its variety stays.
    shade = min(1.15, max(0.62, big / LIN[best].max()))
    if part == 'engine':
        return kind, rgb
    return kind, (LIN[best] * shade) * 0.55 + rgb * 0.45


def make(path, out):
    name = os.path.basename(path)[:-5]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    raw = json.load(open(path))
    engine = 'bones' in raw
    if engine:  # all that hangs on one bone is one part
        for p in raw['parts']:
            p.update(name='engine', at=[0, 0, 0])
        raw['parts'].sort(key=lambda p: p['bone'])
    objects = []
    for part in raw['parts']:
        pos = np.array(part['position']).reshape(-1, 3, 3)
        col = np.array(part['color']).reshape(-1, 3, 3).mean(axis=1)
        at = part['at']
        bm = bmesh.new()
        stuff = {}
        lists = []
        for tri, c in zip(pos, col):
            p = [Vector((x, -z, y)) for x, y, z in tri]  # y up to z up
            n = (p[1] - p[0]).cross(p[2] - p[0])
            if n.length < 1e-9:
                continue
            kind, rgb = classify(c, part['name'], part['material'], n.normalized(), name)
            key = (kind, tuple(np.round(rgb * 24)))
            if key not in stuff:
                stuff[key] = len(stuff)
                lists.append((KINDS.index(kind), rgb))
            try:
                f = bm.faces.new([bm.verts.new(q) for q in p])
            except ValueError:
                continue
            f.material_index = stuff[key]
        if not lists:
            continue
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0008)
        bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(2), verts=bm.verts, edges=bm.edges, delimit={'MATERIAL'})
        if part['material'] != 'glow' and part['name'] != 'cloth':
            edges = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(32) and e.is_convex and e.calc_length() > 0.05]
            bmesh.ops.bevel(bm, geom=edges, offset=0.014 if 'goldmine' not in name else 0.05, offset_type='OFFSET', segments=1, profile=0.6, affect='EDGES', clamp_overlap=True, material=-1)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        layer = bm.loops.layers.float_color.new('Col')
        for f in bm.faces:
            k, rgb = lists[f.material_index]
            f.smooth = True
            for loop in f.loops:
                loop[layer] = (*[float(min(1, v)) for v in rgb], (k + 0.5) / 16)
            f.material_index = 0
        mesh = bpy.data.meshes.new(part['name'])
        bm.to_mesh(mesh)
        bm.free()
        ob = bpy.data.objects.new(part['name'], mesh)
        if engine:
            ob['bone'] = part['bone']
        if part['name'] in ('spin', 'swing', 'gun', 'gunmetal'):
            shift = Vector((at[0], -at[2], at[1]))
            mesh.transform(Matrix.Translation(-shift))
            ob.location = shift
        bpy.context.scene.collection.objects.link(ob)
        mod = ob.modifiers.new('wn', 'WEIGHTED_NORMAL')
        mod.keep_sharp = True
        mesh.set_sharp_from_angle(angle=math.radians(50))
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        bpy.ops.object.modifier_apply(modifier='wn')
        ob.select_set(False)
        objects.append(ob)

    # One picture for the whole building.
    for ob in objects:
        ob.data.uv_layers.new(name='UVMap')
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0025, area_weight=0.3)
    bpy.ops.object.mode_set(mode='OBJECT')

    size = 512 if engine else 1024
    image = bpy.data.images.new('ao', size, size, float_buffer=False)
    mat = bpy.data.materials.new('stuff')
    mat.use_nodes = True
    node = mat.node_tree.nodes.new('ShaderNodeTexImage')
    node.image = image
    mat.node_tree.nodes.active = node
    for ob in objects:
        ob.data.materials.clear()
        ob.data.materials.append(mat)
    low = min(min(v.co.z for v in o.data.vertices) for o in objects)
    bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, min(0, low) if engine else 0))
    ground = bpy.context.object
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 48
    scene.cycles.use_denoising = False
    world = bpy.data.worlds.new('w')
    scene.world = world
    world.light_settings.distance = 1.1
    if os.environ.get('NO_BAKE'):
        scene.cycles.samples = 1
    ground.select_set(False)
    for ob in objects:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.bake(type='AO', margin=4)
    from PIL import Image, ImageFilter
    a = np.array(image.pixels[:]).reshape(size, size, 4)[::-1, :, 0]
    Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(3)).convert('RGB').resize((384, 384) if engine else (768, 768), Image.LANCZOS).save(f'{out}/{name}_ao.webp', quality=88)
    bpy.data.objects.remove(ground)
    node.image = None
    mat.node_tree.nodes.remove(node)
    if engine:
        # Which bone moves a corner is kept in a second set of UVs.
        for ob in objects:
            bone = ob.data.uv_layers.new(name='Bone')
            for d in bone.data:
                d.uv = ((ob['bone'] + 0.5) / 64, 0.5)
            ob.select_set(True)
        bpy.context.view_layer.objects.active = objects[0]
        bpy.ops.object.join()
        objects = [bpy.context.object]
    for ob in objects:
        ob.data.color_attributes.active_color_index = 0
        ob.data.color_attributes.render_color_index = 0
    bpy.ops.export_scene.gltf(filepath=f'{out}/{name}.glb', export_format='GLB', export_yup=True, export_apply=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT', export_animations=False, export_tangents=False)
    print(name, sum(len(o.data.polygons) for o in objects), 'triangles')


if __name__ == '__main__':
    raw, out, *only = [a for a in sys.argv[1:]]
    os.makedirs(out, exist_ok=True)
    for f in sorted(os.listdir(raw)):
        if not only or f[:-5] in only:
            make(os.path.join(raw, f), out)
