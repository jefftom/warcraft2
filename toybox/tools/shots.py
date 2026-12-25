"""Makes the modelled shots ready for the game: turned to fly head first, a set length, few triangles.
blender --background --python tools/shots.py -- in.glb out.glb length triangles yaw stand [preview.png]
yaw: degrees about the up axis so that it faces -Y; stand 1: it stands upright in the file and is to fly lying down."""
import math
import sys
import bpy
from mathutils import Matrix, Vector

src, out, length, tris, yaw, stand, *rest = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in meshes:
    o.data.transform(o.matrix_world)
    o.matrix_world = Matrix.Identity(4)
    o.parent = None
bpy.context.view_layer.objects.active = meshes[0]
for o in meshes:
    o.select_set(True)
if len(meshes) > 1:
    bpy.ops.object.join()
o = bpy.context.view_layer.objects.active
for x in list(bpy.context.scene.objects):
    if x != o:
        bpy.data.objects.remove(x)
o.data.transform(Matrix.Rotation(math.radians(float(yaw)), 4, 'Z'))
if stand == '1':
    o.data.transform(Matrix.Rotation(math.radians(90), 4, 'X'))
co = [v.co for v in o.data.vertices]
lo, hi = [Vector(f(c[i] for c in co) for i in range(3)) for f in (min, max)]
k = float(length) / (hi.y - lo.y)
o.data.transform(Matrix.Scale(k, 4) @ Matrix.Translation(-(lo + hi) / 2))
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=float(length) * 1e-4)  # corners split along the seams of the picture would tear open
bpy.ops.object.mode_set(mode='OBJECT')
n = sum(len(p.vertices) - 2 for p in o.data.polygons)
if n > int(tris):
    m = o.modifiers.new('fewer', 'DECIMATE')
    m.ratio = int(tris) / n
    bpy.ops.object.modifier_apply(modifier='fewer')
for p in o.data.polygons:
    p.use_smooth = True
for m in o.data.materials:
    print('material', m.name, [(l.from_node.type, l.to_socket.name) for l in m.node_tree.links])
o.name = o.data.name = 'shot'
print('triangles', n, '->', sum(len(p.vertices) - 2 for p in o.data.polygons), 'size', (hi - lo) * k)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='WEBP', export_materials='EXPORT', export_apply=True)
if rest:
    s = bpy.context.scene
    s.render.engine = 'BLENDER_WORKBENCH'
    s.display.shading.light = 'STUDIO'
    s.display.shading.color_type = 'TEXTURE'
    s.render.resolution_x, s.render.resolution_y = 500, 400
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(cam)
    s.camera = cam
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = float(length) * 1.5
    at = Vector((-1, -1.2, 0.8)) * 3
    cam.location = at
    cam.rotation_euler = (-at).to_track_quat('-Z', 'Y').to_euler()
    s.render.filepath = rest[0]
    bpy.ops.render.render(write_still=True)
