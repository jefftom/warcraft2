"""Turns a raw model from Tripo (.glb, often a million triangles with a big texture) into a prop for the game:
clean, light, on one texture, standing on the ground around the origin, so and so big.

    blender --background --python-exit-code 1 --python toybox/tools/prop.py -- <raw.glb> <name> --size 6 --faces 6000 --texture 1024

It writes <name>.glb (the mesh, without pictures in it), <name>.webp (its colors), for big things <name>_n.webp
(the fine relief that the lost triangles showed) and <name>_look.png, a picture of it from the front and from behind.
They go into toybox/assets/props, the look into toybox/work, or everything into the folder given with --out.
A line about it goes into toybox/data/props.json (or into that folder): size, gloss and triangles.

    --size 6        the longest side in tiles (a soldier is one tile high)
    --tall 6        or: how high it is
    --faces 6000    triangles, 300 to 12000
    --texture 1024  512 or 1024
    --turn 90       degrees to turn it by, seen from above, until its face looks at us in the picture
    --tip 90        degrees to lay it on its back (or -90 on its belly) before that
    --gloss 0.35    how rough its plastic is: 0.2 polished, 0.35 plastic, 0.6 wood and paper, 0.95 plush
    --relief yes    a picture of the relief: yes or no; without it, things of 4 tiles and more get one
    --keep          keep small loose bits, which otherwise go
"""

import argparse
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile
import time

import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
START = time.time()


def say(*words):
    print(f'prop {time.time() - START:4.0f}s:', *words, flush=True)


def arguments():
    p = argparse.ArgumentParser(prog='prop.py')
    p.add_argument('raw')
    p.add_argument('name')
    p.add_argument('--size', type=float)
    p.add_argument('--tall', type=float)
    p.add_argument('--faces', type=int, default=6000)
    p.add_argument('--texture', type=int, default=1024)
    p.add_argument('--turn', type=float, default=0)
    p.add_argument('--tip', type=float, default=0)
    p.add_argument('--gloss', type=float, default=0.35)
    p.add_argument('--relief', choices=('yes', 'no'))
    p.add_argument('--keep', action='store_true')
    p.add_argument('--out')
    a = p.parse_args(sys.argv[sys.argv.index('--') + 1:])
    if not a.size and not a.tall:
        a.size = 1
    return a


def plain(path, scratch):
    """The file as Blender can read it: Tripo packs its models in a way that it cannot."""
    with open(path, 'rb') as f:
        head = f.read(20)
        packed = head[:4] == b'glTF' and b'meshopt_compression' in f.read(int.from_bytes(head[12:16], 'little'))
    if not packed:
        return path
    # The tool that unpacks lies in the repository; this file may be a copy outside of it.
    for root in (os.path.join(HERE, '../..'), 'F:/KingdomsofPlastic/toybox'):
        tool = os.path.join(root, 'tools/blender/unpack.mjs')
        if os.path.exists(tool) and os.path.exists(os.path.join(root, 'node_modules/three')):
            to = os.path.join(scratch, 'plain.glb')
            subprocess.run([shutil.which('node') or 'C:/Program Files/nodejs/node.exe', os.path.abspath(tool), os.path.abspath(path), to], check=True, stdout=subprocess.DEVNULL)
            return to
    raise SystemExit('prop.py: the model is packed, and tools/blender/unpack.mjs is not to be found')


def only(*objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[-1]


def points_of(me):
    co = np.empty(len(me.vertices) * 3, dtype=np.float32)
    me.vertices.foreach_get('co', co)
    return co.reshape(-1, 3)


def pixels(image):
    a = np.empty(len(image.pixels), dtype=np.float32)
    image.pixels.foreach_get(a)
    return a.reshape(-1, 4)


def load(path, turn, tip):
    """Everything in the file as one mesh, facing us, its longest side one unit."""
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(path))
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    # Tripo's models look along +X in Blender; ours look at us, along -Y.
    place = Matrix.Rotation(math.radians(turn), 4, 'Z') @ Matrix.Rotation(math.radians(tip), 4, 'X') @ Matrix.Rotation(math.radians(-90), 4, 'Z')
    for o in meshes:
        world = o.matrix_world.copy()
        o.parent = None
        if o.data.users > 1:
            o.data = o.data.copy()
        o.data.transform(place @ world)
        o.matrix_world = Matrix.Identity(4)
    only(*meshes)
    if len(meshes) > 1:
        bpy.ops.object.join()
    high = bpy.context.view_layer.objects.active
    for o in list(bpy.data.objects):
        if o is not high:
            bpy.data.objects.remove(o)
    fit(high, size=1)
    return high


def fit(obj, size=None, tall=None):
    """On the ground, around the origin, `size` long or `tall` high."""
    co = points_of(obj.data)
    low, high = co.min(0), co.max(0)
    k = tall / (high[2] - low[2]) if tall else size / (high - low).max()
    middle = (low + high) / 2
    obj.data.transform(Matrix.Scale(float(k), 4) @ Matrix.Translation((-float(middle[0]), -float(middle[1]), -float(low[2]))))
    obj.data.update()


def pieces(n, a, b):
    """Which loose piece each of n points belongs to, with edges from a to b."""
    label = np.arange(n)
    while True:
        low = np.minimum(label[a], label[b])
        new = label.copy()
        np.minimum.at(new, a, low)
        np.minimum.at(new, b, low)
        new = new[new]
        if (new == label).all():
            return label
        label = new


def crumbs(me):
    """The points of loose bits that are too small to be meant."""
    edges = np.empty(len(me.edges) * 2, dtype=np.int64)
    me.edges.foreach_get('vertices', edges)
    a, b = edges.reshape(-1, 2).T
    co = points_of(me)
    label = pieces(len(co), a, b)
    names, which = np.unique(label, return_inverse=True)
    low = np.full((len(names), 3), np.inf)
    high = np.full((len(names), 3), -np.inf)
    np.minimum.at(low, which, co)
    np.maximum.at(high, which, co)
    small = (high - low).max(1) < 0.015
    return small[which], int(small.sum()), len(names)


def fewer(obj, n):
    if len(obj.data.polygons) <= n:
        return
    mod = obj.modifiers.new('fewer', 'DECIMATE')
    mod.ratio = n / len(obj.data.polygons)
    only(obj)
    bpy.ops.object.modifier_apply(modifier='fewer')


def lowered(high, faces, keep):
    low = high.copy()
    low.data = high.data.copy()
    bpy.context.scene.collection.objects.link(low)
    low.data.materials.clear()
    while low.data.uv_layers:
        low.data.uv_layers.remove(low.data.uv_layers[0])
    while low.data.color_attributes:
        low.data.color_attributes.remove(low.data.color_attributes[0])
    low.data.normals_split_custom_set_from_vertices([(0, 0, 0)] * len(low.data.vertices))
    bm = bmesh.new()
    bm.from_mesh(low.data)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(low.data)
    bm.free()
    if not keep:
        gone, n, of = crumbs(low.data)
        if gone.any() and not gone.all():
            bm = bmesh.new()
            bm.from_mesh(low.data)
            bmesh.ops.delete(bm, geom=[v for v, g in zip(bm.verts, gone) if g], context='VERTS')
            bm.to_mesh(low.data)
            bm.free()
            say(f'{n} of {of} loose bits were crumbs')
    # In steps: a single big one leaves slivers.
    for step in (faces * 12, faces * 3, faces):
        fewer(low, step)
    return low


def smooth_and_unwrap(low, texture):
    only(low)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(50))
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.delete_loose()
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.dissolve_degenerate(threshold=1e-5)
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.quads_convert_to_tris()
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=4 / texture, area_weight=0.6)
    bpy.ops.object.mode_set(mode='OBJECT')


def bake(high, low, texture, relief):
    mat = bpy.data.materials.new('prop')
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    tex = nodes.new('ShaderNodeTexImage')
    nodes.active = tex
    low.data.materials.clear()
    low.data.materials.append(mat)
    # Only its color counts: a shining metal would come out black.
    for m in high.data.materials:
        for n in m.node_tree.nodes if m and m.use_nodes else ():
            if n.type == 'BSDF_PRINCIPLED':
                for name, value in (('Metallic', 0), ('Alpha', 1)):
                    for link in list(n.inputs[name].links):
                        m.node_tree.links.remove(link)
                    n.inputs[name].default_value = value
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.use_denoising = False
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 8
    b = scene.render.bake
    b.use_selected_to_active = True
    b.cage_extrusion = 0.02
    b.max_ray_distance = 0.06
    b.margin = 16
    b.use_pass_direct = b.use_pass_indirect = False
    b.use_pass_color = True
    scene.world = bpy.data.worlds.new('world')
    scene.world.light_settings.distance = 0.15
    out = {}
    for kind, samples in [('DIFFUSE', 6), ('AO', 24)] + ([('NORMAL', 6)] if relief else []):
        tex.image = bpy.data.images.new(kind, texture, texture, is_data=kind != 'DIFFUSE')
        scene.cycles.samples = samples
        only(high, low)
        bpy.ops.object.bake(type=kind)
        out[kind] = pixels(tex.image)
        say('baked', kind.lower())
    return mat, tex, out


def note(about, name, **line):
    """The line about a prop in props.json."""
    lines = json.load(open(about, encoding='utf-8')) if os.path.exists(about) else {}
    lines[name] = line
    with open(about, 'w', encoding='utf-8', newline='\n') as f:
        f.write('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in sorted(lines.items())) + '\n}\n')


def save(a, name, path, texture, data=False, quality=90):
    im = bpy.data.images.new(name, texture, texture, is_data=data)
    im.pixels.foreach_set(a.ravel())
    im.file_format = 'WEBP'
    im.filepath_raw = path
    im.save(quality=quality)
    return im


def look(low, mat, tex, color, relief, gloss, path):
    """Two pictures side by side: from the front, and from behind."""
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shade = nodes['Principled BSDF']
    tex.image = color
    links.new(tex.outputs['Color'], shade.inputs['Base Color'])
    shade.inputs['Roughness'].default_value = gloss
    if relief:
        t = nodes.new('ShaderNodeTexImage')
        t.image = relief
        n = nodes.new('ShaderNodeNormalMap')
        links.new(t.outputs['Color'], n.inputs['Color'])
        links.new(n.outputs['Normal'], shade.inputs['Normal'])
    scene = bpy.context.scene
    co = points_of(low.data)
    middle = Vector([float(x) for x in (co.min(0) + co.max(0)) / 2])
    reach = float(np.linalg.norm(co - np.array(middle), axis=1).max())
    bpy.ops.mesh.primitive_plane_add(size=reach * 40)
    floor = bpy.context.object
    m = bpy.data.materials.new('floor')
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.42, 0.5, 0.56, 1)
    floor.data.materials.append(m)
    world = scene.world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.8, 0.9, 1, 1)
    world.node_tree.nodes['Background'].inputs[1].default_value = 0.7
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.data.angle = 3.2, 0.12
    sun.rotation_euler = (0.75, 0.25, -0.5)
    scene.collection.objects.link(sun)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.angle = math.radians(30)
    scene.collection.objects.link(cam)
    scene.camera = cam
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.render.resolution_x = scene.render.resolution_y = 480
    scene.view_settings.view_transform = 'Standard'
    scene.render.image_settings.file_format = 'PNG'
    both = []
    for a in (25, 205):
        d = Vector((math.sin(math.radians(a)), -math.cos(math.radians(a)), 0.5)).normalized()
        cam.location = middle + d * reach * 4.1
        cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(path, check_existing=False)
        both.append(pixels(im).reshape(480, 480, 4))
        bpy.data.images.remove(im)
    im = bpy.data.images.new('look', 960, 480)
    im.pixels.foreach_set(np.concatenate(both, 1).ravel())
    im.file_format = 'PNG'
    im.filepath_raw = path
    im.save()


def main():
    a = arguments()
    relief = a.relief == 'yes' or (a.relief is None and (a.size or a.tall) >= 4)
    out = os.path.abspath(a.out or os.path.join(HERE, '../assets/props'))
    looks = out if a.out else os.path.abspath(os.path.join(HERE, '../work'))
    os.makedirs(out, exist_ok=True)
    os.makedirs(looks, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with tempfile.TemporaryDirectory(dir=out, ignore_cleanup_errors=True) as scratch:
        high = load(plain(a.raw, scratch), a.turn, a.tip)
    say('read', len(high.data.polygons), 'faces')
    low = lowered(high, a.faces, a.keep)
    low.name = low.data.name = a.name
    smooth_and_unwrap(low, a.texture)
    say('down to', len(low.data.polygons), 'triangles')
    mat, tex, baked = bake(high, low, a.texture, relief)
    bpy.data.objects.remove(high)
    # A little shade in the corners and folds, which the game's own light is too coarse for.
    color = baked['DIFFUSE']
    color[:, :3] *= 0.62 + 0.38 * np.clip(baked['AO'][:, :1], 0, 1)
    color[:, 3] = 1
    color = save(color, 'color', os.path.join(out, f'{a.name}.webp'), a.texture)
    if relief:
        baked['NORMAL'][:, 3] = 1
        relief = save(baked['NORMAL'], 'relief', os.path.join(out, f'{a.name}_n.webp'), a.texture, data=True, quality=88)
    fit(low, a.size, a.tall)
    mat.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = a.gloss
    mat.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 0
    glb = os.path.join(out, f'{a.name}.glb')
    only(low)
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', export_image_format='NONE', use_selection=True, export_animations=False)
    co = points_of(low.data)
    big = np.ptp(co, 0)
    note(os.path.join(out if a.out else os.path.join(HERE, '../data'), 'props.json'), a.name,
         size=[round(float(big[i]), 2) for i in (0, 2, 1)], gloss=a.gloss, relief=bool(relief), triangles=len(low.data.polygons))
    look(low, mat, tex, color, relief, a.gloss, os.path.join(looks, f'{a.name}_look.png'))
    say('wrote', glb, os.path.getsize(glb) // 1024, 'KB,', os.path.getsize(os.path.join(out, f'{a.name}.webp')) // 1024, 'KB of colors; look at', os.path.join(looks, f'{a.name}_look.png'))


if __name__ == '__main__':
    main()
