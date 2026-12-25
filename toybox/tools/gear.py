"""Simple things to carry, made here instead of by Tripo: a foam sword, a shield with a star.

    blender --background --python toybox/tools/gear.py -- <raw folder of the figure> sword shield

Writes gear.glb into that folder, the things side by side in the order given, looking the way Tripo's models do.
"""
import math
import sys

import bpy  # isort: skip
import bmesh
from mathutils import Matrix, Vector

COLORS = dict(red=(0.75, 0.012, 0.012), silver=(0.62, 0.66, 0.72), gold=(0.95, 0.55, 0.05), brown=(0.18, 0.075, 0.03), white=(0.9, 0.9, 0.86), dark=(0.05, 0.055, 0.065))


def paint(obj, color):
    m = bpy.data.materials.get(color) or bpy.data.materials.new(color)
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*COLORS[color], 1)
    obj.data.materials.append(m)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def solid(outline, depth, bevel, color, at=(0, 0, 0), segments=5):
    """An outline (x, z) made thick (along y), with round edges."""
    me = bpy.data.meshes.new('solid')
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x, -depth / 2, z)) for x, z in outline])
    out = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[v for v in out['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, depth, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new('solid', me)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = at
    mod = obj.modifiers.new('round', 'BEVEL')
    mod.width, mod.segments, mod.limit_method, mod.angle_limit = bevel, segments, 'ANGLE', math.radians(40)
    return paint(obj, color)


def round_(profile, color, at=(0, 0, 0), n=48):
    """A turned body: (radius, height) from the bottom up."""
    me = bpy.data.meshes.new('round')
    bm = bmesh.new()
    rings = [[bm.verts.new((math.cos(2 * math.pi * i / n) * r, math.sin(2 * math.pi * i / n) * r, z)) for i in range(n)] for r, z in profile]
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new('round', me)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = at
    return paint(obj, color)


def dome(r, h, z, n=10):
    return [(r * math.cos(t * math.pi / 2 / n), z + h * math.sin(t * math.pi / 2 / n)) for t in range(n)] + [(r * 0.02, z + h)]


def sword():
    tip = [(0.075 * math.cos(a), 0.80 + 0.085 * math.sin(a)) for a in [math.pi * i / 16 for i in range(17)]]
    out = [solid([(-0.066, 0.24), (0.066, 0.24), *tip], 0.062, 0.026, 'white'),
           solid([(-0.020, 0.27), (0.020, 0.27), (0.020, 0.74), (0, 0.775), (-0.020, 0.74)], 0.076, 0.010, 'silver', segments=3)]
    guard = solid([(-0.15, 0.185), (0.15, 0.185), (0.15, 0.245), (-0.15, 0.245)], 0.085, 0.027, 'gold')
    grip = round_([(0.030, 0.03), (0.036, 0.06), (0.030, 0.085), (0.036, 0.11), (0.030, 0.135), (0.036, 0.16), (0.032, 0.20)], 'brown')
    knob = round_([(0.004, -0.045), (0.028, -0.035), (0.043, -0.012), (0.046, 0.005), (0.040, 0.028), (0.022, 0.044)], 'red')
    return [*out, guard, grip, knob]


def shield():
    R = 0.25
    rim = round_([(R * 0.80, -0.028), (R * 0.97, -0.028), (R, -0.010), (R, 0.018), (R * 0.965, 0.036), (R * 0.90, 0.040), (R * 0.85, 0.030)], 'silver')
    face = round_([(R * 0.86, 0.0), *dome(R * 0.86, 0.045, 0.020)], 'red')
    star = [(math.sin(math.pi * i / 5) * (0.145 if i % 2 == 0 else 0.066), math.cos(math.pi * i / 5) * (0.145 if i % 2 == 0 else 0.066)) for i in range(10)]
    s = solid(star[::-1], 0.05, 0.014, 'gold')
    for o in (rim, face):
        o.matrix_world = Matrix.Rotation(math.radians(90), 4, 'X') @ o.matrix_world  # its front to -Y
    s.location = (0, -0.050, 0)
    return [rim, face, s]


def main():
    folder, *things = sys.argv[sys.argv.index('--') + 1:]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    x = 0
    all_ = []
    for thing in things:
        parts = globals()[thing]()
        bpy.context.view_layer.update()
        for o in parts:
            o.matrix_world = Matrix.Translation((x, 0, 0)) @ o.matrix_world
        x += 0.8
        all_ += parts
    bpy.ops.object.select_all(action='DESELECT')
    for o in all_:
        o.select_set(True)
    bpy.context.view_layer.objects.active = all_[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    o = bpy.context.active_object
    o.data.transform(Matrix.Rotation(math.radians(90), 4, 'Z') @ o.matrix_world)
    o.matrix_world = Matrix.Identity(4)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    bpy.ops.export_scene.gltf(filepath=f'{folder}/gear.glb', export_format='GLB')
    print('gear:', things, len(o.data.polygons), 'triangles')


main()
