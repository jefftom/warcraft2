"""Painted figures: models from Tripo that keep their texture, for the standard 3D look.

    python tools/blender/painted.py lower orc_grunt body.glb gear.glb  # raw models -> assets/source/tripo/painted/
    python tools/blender/painted.py rig orc_grunt [--sheet out.png]    # -> assets/models/painted/

`lower` takes the raw downloads (about two million triangles; see unpack.mjs) down to
game size, puts the figure and what it carries (a second model) on one texture and bakes the colors and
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
from mathutils.kdtree import KDTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import Poser, bind, skeleton, tween, wave  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TEXTURE = 1024
RIGHT = -1  # a figure that faces -Y has its right hand at -X
ASIDE = 2.0  # how far to the side the weapon is kept until it is put into the hand

# Joints of a figure one unit high that stands on the ground and faces -Y, for one side.
FIGURES = {
    'orc_grunt': dict(
        height=0.99, faces=7400, weapon_faces=560, light=2300, yellow=True,
        hips=0.47, neck=0.79, face=-0.05, shoulder=(0.205, 0.02, 0.70), elbow=(0.315, 0.03, 0.565), wrist=(0.36, -0.03, 0.41), fist=(0.372, -0.05, 0.362),
        hip=(0.10, 0.0, 0.45), knee=(0.155, -0.01, 0.27), ankle=(0.19, 0.03, 0.075), toe=(0.21, -0.10, 0.02),
        plate=(0.15, 0.69, 0.92),  # shoulder plates: further out than, higher than, lower than
        helmet=(0.125, 0.84),  # nothing closer in and higher than this may bend
        cloth=(0.085, 0.43),  # the flap between the legs: half its width, and where it hangs from
        # What it carries. `at`: which part of the second model (left to right, 0 to 1), `size`: its
        # height in the end, `grip`: how far above or below its middle it is held, in its own height,
        # `back`: what sticks out further than this share of its depth is pressed flat (straps).
        gear=dict(weapon=dict(at=(0, 1), size=0.80, grip=-0.17)), clips='axe',
    ),
    'human_footman': dict(
        height=0.97, faces=7200, weapon_faces=900, light=2300,
        hips=0.49, neck=0.77, face=-0.05, shoulder=(0.16, 0.01, 0.70), elbow=(0.21, 0.02, 0.595), wrist=(0.255, -0.005, 0.455), fist=(0.268, -0.015, 0.41),
        hip=(0.08, 0.0, 0.44), knee=(0.125, -0.01, 0.275), ankle=(0.155, 0.02, 0.09), toe=(0.165, -0.10, 0.02),
        plate=(0.115, 0.625, 0.86), helmet=(0.12, 0.765), cloth=(0.085, 0.48),
        gear=dict(weapon=dict(at=(0, 0.45), size=0.66, grip=-0.38), shield=dict(at=(0.45, 1), size=0.50, grip=0, back=0.6)), clips='sword',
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
    for s, n in ((-RIGHT, 'L'), (RIGHT, 'R')):
        at = {k: up(side(spec[k], s)) for k in ('shoulder', 'elbow', 'fist', 'hip', 'knee', 'ankle', 'toe')}
        bones += [
            (f'arm.{n}', at['shoulder'], at['elbow'], 'torso'),
            (f'fore.{n}', at['elbow'], at['fist'], f'arm.{n}'),
            (f'leg.{n}', at['hip'], at['knee'], 'hips'),
            (f'shin.{n}', at['knee'], at['ankle'], f'leg.{n}'),
            (f'foot.{n}', at['ankle'], at['toe'], f'shin.{n}'),
        ]
    x, y, z = up(side(spec['fist'], RIGHT))
    bones.append(('weapon', (x, y, z), (x, y - 0.15, z), 'fore.R'))
    if 'shield' in spec['gear']:
        bones.append(('shield', (-x, y, z), (-x, y - 0.15, z), 'fore.L'))
    return bones


def soft_weights(obj, arm, order):
    """Blender's automatic weights for a mesh, as an array [point][bone]; zeros where it finds none."""
    only(obj, arm)
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    names = [g.name for g in obj.vertex_groups]
    w = np.zeros((len(obj.data.vertices), len(order)))
    for v in obj.data.vertices:
        for g in v.groups:
            if names[g.group] in order:
                w[v.index, order.index(names[g.group])] = g.weight
    return w


def heat(body, arm, carried, order):
    """Soft weights for the figure without what it carries: an array [point][bone]."""
    for b in arm.data.bones:
        b.use_deform = b.name not in ('root', 'weapon', 'shield')
    work = body.copy()
    work.data = body.data.copy()
    bpy.context.scene.collection.objects.link(work)
    bm = bmesh.new()
    bm.from_mesh(work.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if carried[v.index]], context='VERTS')
    bm.to_mesh(work.data)
    bm.free()
    own = np.nonzero(~carried)[0]  # points keep their order when others are deleted
    w = np.zeros((len(body.data.vertices), len(order)))
    w[own] = soft_weights(work, arm, order)
    if (w[own].sum(1) < 1e-4).any():
        # One bad spot in a mesh and Blender gives up. A sealed copy made of small
        # cubes has none; each point takes the weights of that one's surface nearby.
        say('weights by way of a sealed copy')
        spots = [v.co.copy() for v in work.data.vertices]
        work.vertex_groups.clear()
        work.modifiers.clear()
        work.parent = None
        work.data.remesh_voxel_size = 0.011
        only(work)
        bpy.ops.object.voxel_remesh()
        sealed = soft_weights(work, arm, order)
        tree = KDTree(len(sealed))
        for v in work.data.vertices:
            if sealed[v.index].sum() > 1e-4:
                tree.insert(v.co, v.index)
        tree.balance()
        for i, spot in zip(own, spots):
            near = tree.find_n(spot, 5)
            share = np.array([1 / (d + 1e-3) for _, _, d in near])
            w[i] = (sealed[[k for _, k, _ in near]] * share[:, None]).sum(0) / share.sum()
    bpy.data.objects.remove(work)
    for b in arm.data.bones:
        b.use_deform = b.name != 'root'
    lost = int((w[own].sum(1) < 1e-4).sum())
    if lost:
        raise SystemExit(f'{lost} points got no weights: is the mesh broken?')
    return w


def weigh(body, arm, spec, gear, order):
    weapon = np.any(list(gear.values()), axis=0)  # everything that is carried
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
    for s, n in ((-RIGHT, 'L'), (RIGHT, 'R')):
        upper = w[:, of(f'arm.{n}')] + w[:, of('torso')] + w[:, of('head')] > 0.5
        stiff((x * s > out) & (z > low) & ((z < high) | (x * s > 0.2)) & (z > low + 0.06 * (x * s > 0.3)) & upper & ~weapon, **{f'arm_{n}': 0.6, 'torso': 0.4})
    wide, above = spec['helmet']
    stiff((np.abs(x) < wide) & (z > above) & ~weapon, head=1)
    # The flap hangs from the belt and gives way to both legs a little.
    half, top = spec['cloth']
    flap = (np.abs(x) < half) & (z < top) & (z > 0.1) & ~weapon
    right = np.clip(x * RIGHT / half * 0.5 + 0.5, 0, 1)
    give = np.clip((top - z) / 0.15, 0, 1) * 0.45
    w[flap] = 0
    w[flap, of('leg.R')] = (give * right)[flap]
    w[flap, of('leg.L')] = (give * (1 - right))[flap]
    w[flap, of('hips')] = (1 - give)[flap]
    for name, where in gear.items():
        stiff(where, **{name: 1})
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


def fighter_clips(arm, spec):
    """Idle, Walk and Attack for a stocky fighter with a weapon in one hand, and maybe a
    shield on the other. The game shows the first 36% of Attack while a blow comes due and
    the rest once it has been struck."""
    shield = 'shield' in spec['gear']
    held = {'axe': (8, -10, 80), 'sword': (12, -14, 72)}[spec['clips']]  # how the weapon is carried
    H = spec['height']
    pose = Poser(arm)
    P = {k: Vector(spec[k]) * H for k in ('shoulder', 'elbow', 'fist', 'ankle')}
    k = H / 1.1  # the clips were drawn at this height
    reach = (P['shoulder'] - P['elbow']).length + (P['elbow'] - P['fist']).length
    rest = (90, 0, 0)  # the weapon points forward in the rest pose

    def out(x, y, z):
        """A spot for a hand: from the shoulder, in lengths of the arm."""
        return tuple(P['shoulder'] + Vector((x, y, z)) * reach)

    ready = out(0.43, -0.40, -0.36)
    loose = out(0.15, -0.52, -0.38) if shield else out(0.34, -0.19, -0.52)
    guard = out(-0.22, -0.82, -0.14)  # the shield arm in a fight

    # Drawn for a right hand at +X, so what leans or turns to a side is mirrored here.
    def turn(bone, rx, ry, rz, move=(0, 0, 0)):
        pose.turn(bone, rx, ry * RIGHT, rz * RIGHT, move=side(move, RIGHT))

    def aim(bone, to, rest=(0, 0, 0)):
        pose.aim(bone, (to[0], to[1] * RIGHT, to[2] * RIGHT), rest)

    def leg(n, dy=0.0, dz=0.0, pitch=0.0):
        s = RIGHT if n == 'R' else -RIGHT
        ankle = Vector(side(P['ankle'], s)) + Vector((0, dy * k, dz * k))
        pose.limb(f'leg.{n}', f'shin.{n}', ankle, pole=(s * 0.25, -1, 0), rest_pole=(0, -1, 0))
        aim(f'foot.{n}', (pitch, 0, 0))

    def hand(n, x, y, z):
        s = RIGHT if n == 'R' else -RIGHT
        pose.limb(f'arm.{n}', f'fore.{n}', pose.at('torso', (x * s, y, z)), pole=(0.6 * s, 0.8, -0.2))

    def cover(rx, ry, rz):
        if shield:
            aim('shield', (rx, ry, rz))

    def idle(_, u):
        s, b = wave(u), wave(u, 0.25)
        turn('hips', 0, 0, 3 * s, move=(0.008 * s, 0, (-0.022 + 0.006 * b) * k))
        leg('L', -0.02)
        leg('R', 0.02)
        turn('torso', 7 + 1.5 * b, 0, 3 * s)
        turn('head', -5 - b, 0, -6 * s + 7 * wave(u, 0.6))
        hand('R', ready[0], ready[1] + 0.006 * s, ready[2] + 0.012 * b)
        aim('weapon', (held[0] + 2 * s, held[1] - 3 * b, held[2]), rest)
        hand('L', loose[0], loose[1] + 0.01 * s, loose[2] + 0.01 * b)
        cover(-4 + b, 0, -22 + 3 * s)

    def walk(_, u):
        c, s = math.cos(2 * math.pi * u), math.sin(2 * math.pi * u)
        turn('hips', 0, 3 * s, -9 * c, move=(0.018 * s * k, 0, (-0.035 + 0.014 * math.cos(4 * math.pi * u + math.pi)) * k))
        step = 0.187
        for n, q in (('L', u), ('R', (u + 0.5) % 1)):
            # First half: the foot stands and slides back; second half: it swings forward.
            if q < 0.5:
                t = q * 2
                leg(n, -step + 2 * step * t, max(0, t - 0.75) * 0.14, tween(t, (0, -16), (0.2, 0), (0.7, 0), (1, 32)))
            else:
                t = q * 2 - 1
                leg(n, step - 2 * step * t, 0.035 * (1 - t) + 0.075 * math.sin(math.pi * t), tween(t, (0, 32), (0.45, 18), (1, -16)))
        turn('torso', 10, -2 * s, 14 * c)
        turn('head', -8, 0, -6 * c)
        hand('R', ready[0], ready[1] + (0.02 + 0.06 * c) * k, ready[2] + 0.02 * abs(s) * k)
        aim('weapon', (held[0] + 2, held[1] - 6 + 7 * c, held[2]), rest)
        if shield:
            hand('L', loose[0], loose[1] - 0.05 * c * k, loose[2] + 0.02 * abs(c) * k)
        else:
            hand('L', *out(0.31, -0.215 - 0.35 * c, -0.47 + 0.09 * abs(c)))
        cover(-2, 0, -24 + 5 * c)

    def attack(_, u):
        lean = tween(u, (0, 7), (0.34, -12, 'out'), (0.52, 27, 'in'), (0.68, 24), (1, 7))
        yaw = tween(u, (0, 0), (0.34, -26, 'out'), (0.52, 24, 'in'), (0.68, 24), (1, 0))
        drop = tween(u, (0, -0.022), (0.34, -0.01), (0.52, -0.06, 'in'), (0.68, -0.055), (1, -0.022))
        turn('hips', 0, 0, yaw * 0.35, move=(0, tween(u, (0, 0), (0.34, 0.04), (0.52, -0.06, 'in'), (0.68, -0.06), (1, 0)) * k, drop * k))
        leg('L', tween(u, (0, -0.02), (0.34, -0.05), (0.5, -0.13), (0.72, -0.13), (1, -0.02)), tween(u, (0.34, 0), (0.42, 0.04), (0.5, 0)))
        leg('R', tween(u, (0, 0.02), (0.34, 0.07), (0.8, 0.07), (1, 0.02)))
        turn('torso', lean, 0, yaw)
        turn('head', -lean * 0.75, 0, -yaw * 0.8)
        hand('R', *tween(
            u, (0, ready), (0.2, out(0.36, -0.33, 0.35)), (0.36, out(0.26, 0.18, 0.88), 'out'), (0.45, out(0.10, -0.56, 0.60), 'in'),
            (0.54, out(-0.13, -0.89, -0.39), 'line'), (0.68, out(-0.155, -0.845, -0.44)), (1, ready)))
        aim('weapon', tween(
            u, (0, held), (0.2, (-20, 0, 25)), (0.36, (-48, 0, 0), 'out'), (0.45, (25, 0, 0), 'in'),
            (0.54, (112, 0, 0), 'line'), (0.68, (116, 0, 0)), (1, held)), rest)
        if shield:
            hand('L', *tween(u, (0, loose), (0.2, guard), (0.36, guard), (0.54, out(0.31, -0.52, -0.18)), (0.7, out(0.31, -0.52, -0.22)), (1, loose)))
            return cover(*tween(u, (0, (-4, 0, -22)), (0.2, (-6, 0, -6)), (0.36, (-8, 0, -4)), (0.54, (0, 0, -40)), (0.7, (0, 0, -42)), (1, (-4, 0, -22))))
        hand('L', *tween(
            u, (0, loose), (0.36, out(0.31, -0.61, -0.06)), (0.54, out(0.45, 0.09, -0.34)),
            (0.7, out(0.45, 0.06, -0.36)), (1, loose)))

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
    carried = co[:, 0] > ASIDE * 0.6
    co[~carried] *= H
    fist = np.array(side(spec['fist'], RIGHT)) * H
    gear = {}
    across = co[carried, 0]
    across = (co[:, 0] - across.min()) / (across.max() - across.min())
    for part, how in spec['gear'].items():
        where = carried & (across >= how['at'][0]) & (across <= how['at'][1])
        gear[part] = where
        a = co[where]
        low, high = a.min(0), a.max(0)
        a = (a - (low + high) / 2) * (how['size'] * H / (high[2] - low[2]))
        off = how['grip'] * how['size'] * H
        a[:, 1] = np.minimum(a[:, 1], a[:, 1].min() + how.get('back', 1) * np.ptp(a[:, 1]))
        if part == 'shield':  # upright before the left fist
            co[where] = a + fist * [-1, 1, 1] + [0, -0.05 * H, off]
        else:  # through the right fist, head forward, one blade up
            co[where] = np.stack([a[:, 1] + fist[0], -(a[:, 2] - off) + fist[1], a[:, 0] + fist[2]], 1)
    me.vertices.foreach_set('co', co.ravel())
    me.update()
    me.normals_split_custom_set_from_vertices([(0, 0, 0)] * len(me.vertices))
    me.set_sharp_from_angle(angle=math.radians(50))
    bones = bones_of(spec)
    arm = skeleton(bones)
    weigh(body, arm, spec, gear, [b[0] for b in bones])
    body.name = me.name = 'Full'
    light = body.copy()
    light.data = me.copy()
    bpy.context.scene.collection.objects.link(light)
    fewer(light, spec['light'])
    light.name = light.data.name = 'Light'
    clips = fighter_clips(arm, spec)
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
