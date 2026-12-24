"""Painted figures: models from Tripo that keep their texture, for the standard 3D look.

    python tools/blender/painted.py lower orc_grunt body.glb axe.glb   # raw models -> assets/source/tripo/painted/
    python tools/blender/painted.py rig orc_grunt [--sheet out.png]    # -> assets/models/painted/

`lower` takes the raw downloads (about two million triangles; see unpack.mjs) down to
game size, puts the figure and what it carries on one texture and bakes the colors and
the shade in the creases into it. Its result is kept in the repository, so that `rig`
can be run again without the downloads. `rig` adds a second, light mesh for crowds, a
skeleton with elbows and knees, soft weights and the clips, and writes a file for
`node tools/blender/pack.mjs`. The game side is src/three/painted.js.
"""
import math
import os
import sys

import bpy  # isort: skip
import bmesh
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import Poser, bind, skeleton, tween, wave  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TEXTURE = 1024
ASIDE = 2.0  # how far to the side the weapon is kept until it is put into the hand

# Joints of a figure one unit high that stands on the ground and faces -Y, for the side at +X.
FIGURES = {
    'orc_grunt': dict(
        height=0.99, faces=7400, weapon_faces=560, light=2300, yellow=True,
        hips=0.47, neck=0.79, face=-0.05, shoulder=(0.205, 0.02, 0.70), elbow=(0.315, 0.03, 0.565), wrist=(0.36, -0.03, 0.41), fist=(0.372, -0.05, 0.362),
        hip=(0.10, 0.0, 0.45), knee=(0.155, -0.01, 0.27), ankle=(0.19, 0.03, 0.075), toe=(0.21, -0.10, 0.02),
        plate=(0.15, 0.69, 0.92),  # shoulder plates: further out than, higher than, lower than
        helmet=(0.125, 0.84),  # nothing closer in and higher than this may bend
        cloth=(0.085, 0.43),  # the flap between the legs: half its width, and where it hangs from
        weapon=0.80, grip=0.17,  # its length, and how far below its middle it is held
    ),
}


def say(*words):
    print('painted:', *words, flush=True)


def new_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def load(path, place):
    """The one mesh of a glTF file, with `place` applied to its points."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(path))
    obj = next(o for o in bpy.data.objects if o not in before and o.type == 'MESH')
    world = obj.matrix_world.copy()
    obj.parent = None
    obj.data.transform(place @ world)
    obj.matrix_world = Matrix.Identity(4)
    return obj


def only(*objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[-1]


def pixels(image):
    a = np.empty(len(image.pixels), dtype=np.float32)
    image.pixels.foreach_get(a)
    return a.reshape(-1, 4)


def iron_for_yellow(obj):
    """Tripo likes to paint blades yellow; makes that worn iron."""
    image = next(n.image for n in obj.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and 'Color' in n.image.name)
    a = pixels(image)
    r, g, b = a[:, 0], a[:, 1], a[:, 2]
    much = (np.clip((np.minimum(r, g) - b - 0.07) / 0.12, 0, 1) * (g > r * 0.72))[:, None]
    light = 0.45 * r + 0.55 * g
    iron = np.clip(np.stack([light * 1.12, light * 1.13, light * 1.17], 1), 0, 1)
    a[:, :3] = a[:, :3] * (1 - much) + iron * much
    image.pixels.foreach_set(a.ravel())
    image.update()
    image.pack()


def fewer(obj, *steps):
    for n in steps:
        mod = obj.modifiers.new('fewer', 'DECIMATE')
        mod.ratio = min(1, n / len(obj.data.polygons))
        only(obj)
        bpy.ops.object.modifier_apply(modifier='fewer')


def lowered(high, *steps):
    low = high.copy()
    low.data = high.data.copy()
    bpy.context.scene.collection.objects.link(low)
    low.data.materials.clear()
    for layer in list(low.data.uv_layers):
        low.data.uv_layers.remove(layer)
    bm = bmesh.new()
    bm.from_mesh(low.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
    bm.to_mesh(low.data)
    bm.free()
    fewer(low, *steps)
    return low


def lower(name, body, weapon=None):
    spec = FIGURES[name]
    new_scene()
    front = Matrix.Rotation(math.radians(-90), 4, 'Z')  # Tripo's models face +X in Blender
    highs = [load(body, Matrix.Translation((0, 0, 0.5)) @ front)]
    lows = [lowered(highs[0], 60000, spec['faces'])]
    if weapon:
        highs.append(load(weapon, Matrix.Translation((ASIDE, 0, 0)) @ front))
        if spec.get('yellow'):
            iron_for_yellow(highs[1])
        lows.append(lowered(highs[1], 20000, spec['weapon_faces']))
    only(*reversed(lows))
    if weapon:
        bpy.ops.object.join()
    low = bpy.context.view_layer.objects.active
    low.name = low.data.name = name
    for p in low.data.polygons:
        p.use_smooth = True
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.delete_loose()
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.003)
    bpy.ops.object.mode_set(mode='OBJECT')
    say('down to', len(low.data.polygons), 'triangles')

    mat = bpy.data.materials.new('painted')
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    tex = nodes.new('ShaderNodeTexImage')
    nodes.active = tex
    low.data.materials.clear()
    low.data.materials.append(mat)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.use_denoising = False
    bake = scene.render.bake
    bake.use_selected_to_active = True
    bake.cage_extrusion = 0.015
    bake.max_ray_distance = 0.04
    bake.margin = 64  # no gaps: they would darken the figure from afar, where the texture is shrunk
    bake.use_pass_direct = bake.use_pass_indirect = False
    bake.use_pass_color = True
    scene.world = bpy.data.worlds.new('world')
    scene.world.light_settings.distance = 0.16
    baked = {}
    for kind, samples in (('DIFFUSE', 4), ('AO', 24)):
        tex.image = bpy.data.images.new(kind, TEXTURE, TEXTURE)
        scene.cycles.samples = samples
        only(*highs, low)
        bpy.ops.object.bake(type=kind)
        baked[kind] = pixels(tex.image)
    say('baked')
    color = baked['DIFFUSE']
    color[:, :3] *= 0.5 + 0.5 * np.clip(baked['AO'][:, :1], 0, 1) ** 0.8
    color[:, 3] = 1
    skin = bpy.data.images.new('skin', TEXTURE, TEXTURE)
    skin.pixels.foreach_set(color.ravel())
    skin.filepath_raw = os.path.join(bpy.app.tempdir, 'skin.png')
    skin.file_format = 'PNG'
    skin.save()
    tex.image = bpy.data.images.load(skin.filepath_raw)
    mat.node_tree.links.new(tex.outputs['Color'], nodes['Principled BSDF'].inputs['Base Color'])
    for h in highs:
        bpy.data.objects.remove(h)
    out = os.path.join(ROOT, 'assets/source/tripo/painted', f'{name}.glb')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='JPEG', export_image_quality=93)
    say('wrote', out, os.path.getsize(out) // 1024, 'KB')


# ---- skeleton and weights --------------------------------------------------------------


def side(v, s):
    return (v[0] * s, v[1], v[2])


def bones_of(spec):
    H = spec['height']
    up = lambda v: tuple(c * H for c in v)
    bones = [
        ('hips', (0, 0, spec['hips'] * H), (0, 0, (spec['hips'] + 0.06) * H), 'root'),
        ('torso', (0, 0, (spec['hips'] + 0.05) * H), (0, 0.02, spec['neck'] * H), 'hips'),
        ('head', (0, spec['face'] * 0.4 * H, spec['neck'] * H), (0, spec['face'] * H, 0.95 * H), 'torso'),
    ]
    for s, n in ((-1, 'L'), (1, 'R')):
        at = {k: up(side(spec[k], s)) for k in ('shoulder', 'elbow', 'fist', 'hip', 'knee', 'ankle', 'toe')}
        bones += [
            (f'arm.{n}', at['shoulder'], at['elbow'], 'torso'),
            (f'fore.{n}', at['elbow'], at['fist'], f'arm.{n}'),
            (f'leg.{n}', at['hip'], at['knee'], 'hips'),
            (f'shin.{n}', at['knee'], at['ankle'], f'leg.{n}'),
            (f'foot.{n}', at['ankle'], at['toe'], f'shin.{n}'),
        ]
    f = up(spec['fist'])
    bones.append(('weapon', f, (f[0], f[1] - 0.15, f[2]), 'fore.R'))
    return bones


def heat(body, arm, weapon, order):
    """Blender's own soft weights for the figure without its weapon: an array [point][bone]."""
    for b in arm.data.bones:
        b.use_deform = b.name not in ('root', 'weapon')
    work = body.copy()
    work.data = body.data.copy()
    bpy.context.scene.collection.objects.link(work)
    bm = bmesh.new()
    bm.from_mesh(work.data)
    index = bm.verts.layers.int.new('was')
    bm.verts.ensure_lookup_table()
    for v in bm.verts:
        v[index] = v.index
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if weapon[v.index]], context='VERTS')
    bm.to_mesh(work.data)
    bm.free()
    only(work, arm)
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    was = np.empty(len(work.data.vertices), dtype=np.int32)
    work.data.attributes['was'].data.foreach_get('value', was)
    names = [g.name for g in work.vertex_groups]
    w = np.zeros((len(body.data.vertices), len(order)))
    for v in work.data.vertices:
        for g in v.groups:
            if names[g.group] in order:
                w[was[v.index], order.index(names[g.group])] = g.weight
    bpy.data.objects.remove(work)
    for b in arm.data.bones:
        b.use_deform = b.name != 'root'
    lost = int(((w.sum(1) < 1e-4) & ~weapon).sum())
    if lost:
        raise SystemExit(f'{lost} points got no weights: is the mesh broken?')
    return w


def weigh(body, arm, spec, weapon, order):
    w = heat(body, arm, weapon, order)
    co = np.empty(len(body.data.vertices) * 3)
    body.data.vertices.foreach_get('co', co)
    x, _, z = (co.reshape(-1, 3) / spec['height']).T
    of = order.index

    def stiff(where, **bones):
        w[where] = 0
        for name, much in bones.items():
            w[where, of(name.replace('_', '.'))] = much

    # Shoulder plates move with both the arm and the chest, in one piece.
    out, low, high = spec['plate']
    for s, n in ((-1, 'L'), (1, 'R')):
        upper = w[:, of(f'arm.{n}')] + w[:, of('torso')] + w[:, of('head')] > 0.5
        stiff((x * s > out) & (z > low) & ((z < high) | (x * s > 0.2)) & (z > low + 0.06 * (x * s > 0.3)) & upper & ~weapon, **{f'arm_{n}': 0.6, 'torso': 0.4})
    wide, above = spec['helmet']
    stiff((np.abs(x) < wide) & (z > above) & ~weapon, head=1)
    # The flap hangs from the belt and gives way to both legs a little.
    half, top = spec['cloth']
    flap = (np.abs(x) < half) & (z < top) & (z > 0.1) & ~weapon
    right = np.clip(x / half * 0.5 + 0.5, 0, 1)
    give = np.clip((top - z) / 0.15, 0, 1) * 0.45
    w[flap] = 0
    w[flap, of('leg.R')] = (give * right)[flap]
    w[flap, of('leg.L')] = (give * (1 - right))[flap]
    w[flap, of('hips')] = (1 - give)[flap]
    stiff(weapon, weapon=1)
    # Four bones a point at most, and no crumbs.
    w[w < np.sort(w, 1)[:, -4][:, None]] = 0
    w /= w.sum(1, keepdims=True)
    w[w < 0.02] = 0
    w /= w.sum(1, keepdims=True)
    body.vertex_groups.clear()
    for j, name in enumerate(order):
        group = body.vertex_groups.new(name=name)
        for i in np.nonzero(w[:, j])[0]:
            group.add([int(i)], float(w[i, j]), 'REPLACE')


# ---- clips -------------------------------------------------------------------------------


def axe_clips(arm, spec):
    """Idle, Walk and Attack for a stocky fighter with an axe in one hand. The game shows
    the first 36% of Attack while a blow comes due and the rest once it has been struck."""
    H = spec['height']
    pose = Poser(arm)
    P = {k: Vector(spec[k]) * H for k in ('shoulder', 'elbow', 'fist', 'ankle')}
    Z = spec['neck'] * H
    U = Z - spec['hips'] * H  # the trunk
    k = H / 1.1  # the clips were drawn at this height
    reach = (P['shoulder'] - P['elbow']).length + (P['elbow'] - P['fist']).length
    lifted = tuple(P['shoulder'] + Vector((0.10 * k, 0.07 * k, 0.88 * reach)))
    rest = (90, 0, 0)  # the weapon points forward in the rest pose
    ready = (0.41 * k, -0.15 * k, Z - U * 0.72)
    loose = (0.37 * k, -0.06 * k, Z - U * 0.92)

    def leg(n, dy=0.0, dz=0.0, pitch=0.0):
        s = 1 if n == 'R' else -1
        ankle = Vector(side(P['ankle'], s)) + Vector((0, dy * k, dz * k))
        pose.limb(f'leg.{n}', f'shin.{n}', ankle, pole=(s * 0.25, -1, 0), rest_pole=(0, -1, 0))
        pose.aim(f'foot.{n}', (pitch, 0, 0))

    def hand(n, x, y, z):
        s = 1 if n == 'R' else -1
        pose.limb(f'arm.{n}', f'fore.{n}', pose.at('torso', (x * s, y, z)), pole=(0.6 * s, 0.8, -0.2))

    def idle(_, u):
        s, b = wave(u), wave(u, 0.25)
        pose.turn('hips', 0, 0, 3 * s, move=(0.008 * s, 0, (-0.022 + 0.006 * b) * k))
        leg('L', -0.02)
        leg('R', 0.02)
        pose.turn('torso', 7 + 1.5 * b, 0, 3 * s)
        pose.turn('head', -5 - b, 0, -6 * s + 7 * wave(u, 0.6))
        hand('R', ready[0], ready[1] + 0.006 * s, ready[2] + 0.012 * b)
        pose.aim('weapon', (8 + 2 * s, -10 - 3 * b, 80), rest)
        hand('L', loose[0], loose[1] + 0.01 * s, loose[2] + 0.01 * b)

    def walk(_, u):
        c, s = math.cos(2 * math.pi * u), math.sin(2 * math.pi * u)
        pose.turn('hips', 0, 3 * s, -9 * c, move=(0.018 * s * k, 0, (-0.035 + 0.014 * math.cos(4 * math.pi * u + math.pi)) * k))
        step = 0.187
        for n, q in (('L', u), ('R', (u + 0.5) % 1)):
            # First half: the foot stands and slides back; second half: it swings forward.
            if q < 0.5:
                t = q * 2
                leg(n, -step + 2 * step * t, max(0, t - 0.75) * 0.14, tween(t, (0, -16), (0.2, 0), (0.7, 0), (1, 32)))
            else:
                t = q * 2 - 1
                leg(n, step - 2 * step * t, 0.035 * (1 - t) + 0.075 * math.sin(math.pi * t), tween(t, (0, 32), (0.45, 18), (1, -16)))
        pose.turn('torso', 10, -2 * s, 14 * c)
        pose.turn('head', -8, 0, -6 * c)
        hand('R', ready[0], ready[1] + (0.02 + 0.06 * c) * k, ready[2] + 0.02 * abs(s) * k)
        pose.aim('weapon', (10, -16 + 7 * c, 80), rest)
        hand('L', 0.36 * k, (-0.07 - 0.15 * c) * k, Z - U * 0.85 + 0.04 * abs(c) * k)

    def attack(_, u):
        lean = tween(u, (0, 7), (0.34, -12, 'out'), (0.52, 27, 'in'), (0.68, 24), (1, 7))
        yaw = tween(u, (0, 0), (0.34, -26, 'out'), (0.52, 24, 'in'), (0.68, 24), (1, 0))
        drop = tween(u, (0, -0.022), (0.34, -0.01), (0.52, -0.06, 'in'), (0.68, -0.055), (1, -0.022))
        pose.turn('hips', 0, 0, yaw * 0.35, move=(0, tween(u, (0, 0), (0.34, 0.04), (0.52, -0.06, 'in'), (0.68, -0.06), (1, 0)) * k, drop * k))
        leg('L', tween(u, (0, -0.02), (0.34, -0.05), (0.5, -0.13), (0.72, -0.13), (1, -0.02)), tween(u, (0.34, 0), (0.42, 0.04), (0.5, 0)))
        leg('R', tween(u, (0, 0.02), (0.34, 0.07), (0.8, 0.07), (1, 0.02)))
        pose.turn('torso', lean, 0, yaw)
        pose.turn('head', -lean * 0.75, 0, -yaw * 0.8)
        hand('R', *tween(
            u, (0, ready), (0.2, (0.38 * k, -0.12 * k, Z + 0.05 * k)), (0.36, lifted, 'out'), (0.45, (0.27 * k, -0.22 * k, Z + 0.16 * k), 'in'),
            (0.54, (0.17 * k, -0.36 * k, Z - U * 0.75), 'line'), (0.68, (0.16 * k, -0.34 * k, Z - U * 0.82)), (1, ready)))
        pose.aim('weapon', tween(
            u, (0, (8, -10, 80)), (0.2, (-20, 0, 25)), (0.36, (-48, 0, 0), 'out'), (0.45, (25, 0, 0), 'in'),
            (0.54, (112, 0, 0), 'line'), (0.68, (116, 0, 0)), (1, (8, -10, 80))), rest)
        hand('L', *tween(
            u, (0, loose), (0.36, (0.36 * k, -0.24 * k, Z - U * 0.35)), (0.54, (0.42 * k, 0.06 * k, Z - U * 0.7)),
            (0.7, (0.42 * k, 0.05 * k, Z - U * 0.72)), (1, loose)))

    clips = [pose.clip('Idle', 2.4, idle), pose.clip('Walk', 0.95, walk), pose.clip('Attack', 0.8, attack)]
    pose.relax()
    return clips


# ---- putting it together -------------------------------------------------------------------


def rig(name, sheet=None):
    spec = FIGURES[name]
    H = spec['height']
    new_scene()
    body = load(os.path.join(ROOT, 'assets/source/tripo/painted', f'{name}.glb'), Matrix.Identity(4))
    me = body.data
    bm = bmesh.new()  # the file has every point along a seam of the texture twice
    bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(me)
    bm.free()
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    weapon = co[:, 0] > ASIDE * 0.6
    co[~weapon] *= H
    # Through the fist, head forward, one blade up.
    f = Vector(spec['fist']) * H
    a = co[weapon] - np.array([ASIDE, 0, 0])
    long = spec['weapon'] * H
    co[weapon] = np.stack([a[:, 1] * long + f.x, -(a[:, 2] + spec['grip']) * long + f.y, a[:, 0] * long + f.z], 1)
    me.vertices.foreach_set('co', co.ravel())
    me.update()
    me.normals_split_custom_set_from_vertices([(0, 0, 0)] * len(me.vertices))
    me.set_sharp_from_angle(angle=math.radians(50))
    bones = bones_of(spec)
    arm = skeleton(bones)
    weigh(body, arm, spec, weapon, [b[0] for b in bones])
    body.name = me.name = 'Full'
    light = body.copy()
    light.data = me.copy()
    bpy.context.scene.collection.objects.link(light)
    fewer(light, spec['light'])
    light.name = light.data.name = 'Light'
    clips = axe_clips(arm, spec)
    for obj in (body, light):
        bind(obj, arm)
    out = os.path.join(ROOT, 'assets/models/painted', f'{name}.glb')
    only(body, light, arm)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', use_selection=True, export_skins=True, export_animations=True, export_animation_mode='ACTIONS',
        export_vertex_color='NONE', export_image_format='WEBP', export_image_quality=88,
    )
    say('wrote', out, os.path.getsize(out) // 1024, 'KB:', len(me.polygons), 'and', len(light.data.polygons), 'triangles')
    if sheet:
        contact_sheet(arm, body, light, clips, os.path.abspath(sheet))


def contact_sheet(arm, body, light, clips, out, cell=380):
    """The figure in eight poses, detailed above and light below."""
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new('world')
    scene.world.use_nodes = True
    sky = scene.world.node_tree.nodes['Background'].inputs
    sky[0].default_value, sky[1].default_value = (0.8, 0.85, 0.9, 1), 0.8
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 3
    sun.rotation_euler = (math.radians(45), 0, math.radians(-30))
    cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    cam.data.type, cam.data.ortho_scale = 'ORTHO', 1.6
    d = Vector((math.sin(math.radians(35)), -math.cos(math.radians(35)), 0.45)).normalized()
    cam.location = Vector((0, -0.05, 0.6)) + d * 6
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    for o in (sun, cam):
        scene.collection.objects.link(o)
    scene.camera = cam
    scene.render.engine = 'CYCLES'
    scene.cycles.samples, scene.cycles.use_denoising = 6, False
    scene.render.resolution_x = scene.render.resolution_y = cell
    scene.view_settings.view_transform = 'Standard'
    rows = []
    for shown, hidden in ((body, light), (light, body)):
        shown.hide_render, hidden.hide_render = False, True
        row = []
        for clip, at in ((0, 0), (1, 0), (1, 0.25), (1, 0.5), (2, 0.2), (2, 0.36), (2, 0.46), (2, 0.56)):
            arm.animation_data.action = clips[clip]
            scene.frame_set(round(at * clips[clip].frame_range[1]))
            scene.render.filepath = out + '.cell.png'
            bpy.ops.render.render(write_still=True)
            image = bpy.data.images.load(scene.render.filepath)
            row.append(pixels(image).reshape(cell, cell, 4).copy())
            bpy.data.images.remove(image)
        rows.append(np.concatenate(row, 1))
    os.remove(out + '.cell.png')
    big = np.concatenate(rows[::-1], 0)
    image = bpy.data.images.new('sheet', big.shape[1], big.shape[0])
    image.pixels.foreach_set(big.ravel())
    image.filepath_raw, image.file_format = out, 'PNG'
    image.save()


def main():
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    if len(args) < 2 or args[0] not in ('lower', 'rig') or args[1] not in FIGURES:
        raise SystemExit(__doc__)
    if args[0] == 'lower':
        lower(args[1], *args[2:4])
    else:
        rig(args[1], args[args.index('--sheet') + 1] if '--sheet' in args else None)


main()
