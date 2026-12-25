"""Builds the furniture of the bedroom and the plain toys that lie about in it, and bakes each onto one texture:

    blender --background --python-exit-code 1 --python toybox/tools/furniture.py -- bed shelf blocks ...

Without names it makes all of them. It needs the prints of room_paint.py. A tile is 5 cm: a bed is 38 tiles long.
In here -Y is the front, as in prop.py; the pieces go into toybox/assets/props, a look at each into toybox/work.
"""

import math
import os
import random
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402
import bmesh  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import prop  # noqa: E402
from prop import only, pixels, points_of, say  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
PROPS, WORK, PAINT = (os.path.abspath(os.path.join(HERE, p)) for p in ('../assets/props', '../work', '../work/paint'))
rnd = random.Random(4)


# ---- what things are made of ---------------------------------------------------------------

def linear(hex_):
    c = [int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*[x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c], 1)


stuff = {}


def material(key, build):
    if key not in stuff:
        m = bpy.data.materials.new(str(key))
        m.use_nodes = True
        nodes, links = m.node_tree.nodes, m.node_tree.links
        out = build(nodes, links)
        links.new(out, nodes['Principled BSDF'].inputs['Base Color'])
        stuff[key] = m
    return stuff[key]


def ramp(nodes, links, fac, *stops):
    r = nodes.new('ShaderNodeValToRGB')
    while len(r.color_ramp.elements) < len(stops):
        r.color_ramp.elements.new(0.5)
    for e, (at, color) in zip(r.color_ramp.elements, stops):
        e.position, e.color = at, linear(color)
    links.new(fac, r.inputs[0])
    return r.outputs[0]


def wood(light, dark, mid=None):
    """Boards with their grain along them."""
    def build(nodes, links):
        uv = nodes.new('ShaderNodeUVMap')
        uv.uv_map = 'grain'
        at = nodes.new('ShaderNodeMapping')
        at.inputs['Scale'].default_value = (0.05, 0.9, 1)
        links.new(uv.outputs[0], at.inputs[0])
        n = nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value, n.inputs['Detail'].default_value, n.inputs['Distortion'].default_value = 1.6, 6, 1.6
        links.new(at.outputs[0], n.inputs['Vector'])
        rings = nodes.new('ShaderNodeMath')
        rings.operation = 'PINGPONG'
        many = nodes.new('ShaderNodeMath')
        many.operation = 'MULTIPLY'
        many.inputs[1].default_value = 7
        links.new(n.outputs[0], many.inputs[0])
        links.new(many.outputs[0], rings.inputs[0])
        rings.inputs[1].default_value = 1
        return ramp(nodes, links, rings.outputs[0], (0.0, dark), (0.35, mid or light), (1.0, light))
    return material(('wood', light, dark, mid), build)


def paint(color):
    def build(nodes, links):
        n = nodes.new('ShaderNodeRGB')
        n.outputs[0].default_value = linear(color)
        return n.outputs[0]
    return material(('paint', color), build)


def printed(file, w, h=None):
    """A picture laid on by the UV map 'grain': `w` tiles wide and `h` high."""
    def build(nodes, links):
        uv = nodes.new('ShaderNodeUVMap')
        uv.uv_map = 'grain'
        at = nodes.new('ShaderNodeMapping')
        at.inputs['Scale'].default_value = (1 / w, 1 / (h or w), 1)
        links.new(uv.outputs[0], at.inputs[0])
        t = nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(os.path.join(PAINT, file), check_existing=True)
        links.new(at.outputs[0], t.inputs[0])
        return t.outputs[0]
    return material(('print', file, w, h), build)


OAK = ('#d9a566', '#b97f45', '#cf985a')
PINE = ('#f0cf98', '#dcae6e', '#eac68b')
WALNUT = ('#8d5a37', '#643b22', '#7f4f2f')
WHITE = '#f6f1e6'


# ---- shapes -------------------------------------------------------------------------------------

def shape(bm, mat, smooth=True):
    """A finished bmesh becomes a part of what is being built."""
    me = bpy.data.meshes.new('part')
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    o = bpy.data.objects.new('part', me)
    bpy.context.scene.collection.objects.link(o)
    return o


def grain(bm, along=None):
    """The map that says how the grain runs: along the longest side, begun anywhere."""
    layer = bm.loops.layers.uv.new('grain')
    co = np.array([v.co for v in bm.verts])
    size = np.ptp(co, 0)
    a = int(size.argmax()) if along is None else along
    u0, v0 = rnd.uniform(0, 90), rnd.uniform(0, 90)
    b, c = [i for i in range(3) if i != a]
    for f in bm.faces:
        for l in f.loops:
            p = l.vert.co
            l[layer].uv = (p[a] + u0, p[b] + p[c] + v0)


def box(size, at, mat, bevel=0.15, seg=2, turn=(0, 0, 0), along=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(size) * 0.45), segments=seg, profile=0.6, affect='EDGES')
    grain(bm, along)
    m = Matrix.Translation(at) @ Matrix.Rotation(turn[2], 4, 'Z') @ Matrix.Rotation(turn[1], 4, 'Y') @ Matrix.Rotation(turn[0], 4, 'X')
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    return shape(bm, mat)


def lathe(profile, at, mat, sides=24, turn=(0, 0, 0)):
    """Something turned on a lathe: (radius, height) from the bottom up."""
    bm = bmesh.new()
    layer = bm.loops.layers.uv.new('grain')
    rings = []
    for r, z in profile:
        rings.append([bm.verts.new((math.cos(i * math.tau / sides) * r, math.sin(i * math.tau / sides) * r, z)) for i in range(sides)] if r > 1e-6 else [bm.verts.new((0, 0, z))])
    u0 = rnd.uniform(0, 50)
    for a, b in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            vs = [a[i % len(a)], a[j % len(a)], b[j % len(b)], b[i % len(b)]]
            vs = [v for k, v in enumerate(vs) if v not in vs[:k]]
            if len(vs) < 3:
                continue
            f = bm.faces.new(vs)
            for l in f.loops:
                l[layer].uv = (l.vert.co.z + u0, math.atan2(l.vert.co.y, l.vert.co.x) * 2)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.transform(bm, matrix=Matrix.Translation(at) @ Matrix.Rotation(turn[2], 4, 'Z') @ Matrix.Rotation(turn[1], 4, 'Y') @ Matrix.Rotation(turn[0], 4, 'X'), verts=bm.verts)
    return shape(bm, mat)


def ball(r, at, mat, squash=1):
    n = 8
    return lathe([(r * math.sin(math.pi * i / n), -r * squash * math.cos(math.pi * i / n)) for i in range(n + 1)], at, mat, 16)


def sheet(nx, ny, where, mat, span=(1, 1), both=False):
    """A cloth given by a function of u and v; `span` is its size in tiles for the print."""
    bm = bmesh.new()
    layer = bm.loops.layers.uv.new('grain')
    vs = [[bm.verts.new(where(i / nx, j / ny)) for i in range(nx + 1)] for j in range(ny + 1)]
    for j in range(ny):
        for i in range(nx):
            f = bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
            for l, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                l[layer].uv = (a / nx * span[0], b / ny * span[1])
    o = shape(bm, mat)
    if both:
        m = o.modifiers.new('thick', 'SOLIDIFY')
        m.thickness, m.offset = both, 0
        only(o)
        bpy.ops.object.modifier_apply(modifier='thick')
    return o


def letters(text, size, depth, at, turn, mat):
    c = bpy.data.curves.new('text', 'FONT')
    c.body, c.size, c.extrude, c.bevel_depth, c.bevel_resolution = text, size, depth, depth * 0.35, 0
    c.align_x, c.align_y = 'CENTER', 'CENTER'
    c.resolution_u = 3
    font = 'C:/Windows/Fonts/ARLRDBD.TTF'
    if not os.path.exists(font):
        font = 'C:/Windows/Fonts/arialbd.ttf'
    c.font = bpy.data.fonts.load(font, check_existing=True)
    o = bpy.data.objects.new('text', c)
    bpy.context.scene.collection.objects.link(o)
    o.matrix_world = Matrix.Translation(at) @ turn
    only(o)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.view_layer.objects.active
    o.data.transform(o.matrix_world)
    o.matrix_world = Matrix.Identity(4)
    o.data.materials.clear()
    o.data.materials.append(mat)
    while o.data.uv_layers:
        o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name='grain')
    return o


# ---- the pieces ------------------------------------------------------------------------------------

def drape(w, d, top, over, floor=1.6, cells=110):
    """A blanket falls onto the mattress: simulated at its real size, five centimetres to the tile."""
    k = 0.05
    scene = bpy.context.scene
    mattress = box((w * k, d * k, 3 * k), (0, 0, (top - 1.5) * k), paint('#ffffff'), 0.05, 3)
    mattress.modifiers.new('hit', 'COLLISION')
    mattress.collision.thickness_outer = 0.008
    mattress.collision.cloth_friction = 18
    ground = box((w * k * 3, d * k * 3, 0.1), (0, 0, floor * k - 0.05), paint('#ffffff'), 0)
    ground.modifiers.new('hit', 'COLLISION')
    L, D = over
    ny = int(cells * D / L)
    shift = 1.3
    cloth = sheet(cells, ny, lambda u, v: ((u - 0.5) * L * k + math.sin(v * 9) * 0.012, ((v - 0.5) * D - shift) * k, top * k + 0.05 + 0.02 * math.sin(u * 23 + v * 7) + 0.015 * math.sin(v * 31 - u * 11)), printed('blanket.png', 13), (L, D))
    m = cloth.modifiers.new('cloth', 'CLOTH')
    s = m.settings
    s.quality, s.mass, s.tension_stiffness, s.compression_stiffness, s.shear_stiffness, s.bending_stiffness = 8, 0.35, 18, 18, 6, 0.9
    m.collision_settings.use_self_collision = True
    m.collision_settings.distance_min = 0.008
    m.collision_settings.self_distance_min = 0.006
    m.point_cache.frame_start, m.point_cache.frame_end = 1, 70
    scene.frame_start, scene.frame_end = 1, 70
    for f in range(1, 71):
        scene.frame_set(f)
    only(cloth)
    bpy.ops.object.modifier_apply(modifier='cloth')
    for o in (mattress, ground):
        bpy.data.objects.remove(o)
    cloth.data.transform(Matrix.Scale(1 / k, 4))
    t = cloth.modifiers.new('thick', 'SOLIDIFY')
    t.thickness, t.offset = 0.35, 1
    d = cloth.modifiers.new('fewer', 'DECIMATE')
    d.ratio = 7000 / (4 * cells * ny)
    only(cloth)
    bpy.ops.object.modifier_apply(modifier='thick')
    bpy.ops.object.modifier_apply(modifier='fewer')
    say('the blanket has fallen')
    return cloth


def bed():
    L, D = 40, 19
    oak = wood(*OAK)
    parts = []
    # Head and foot: posts with knobs, and boards between them.
    for x, h in ((-L / 2, 12), (L / 2, 17)):
        for y in (-D / 2, D / 2):
            parts.append(box((1.6, 1.6, h), (x, y, h / 2), oak, 0.25, 3))
            parts.append(ball(1.15, (x, y, h + 0.95), oak))
            parts.append(lathe([(0.55, 0), (0.75, 0.15), (0.5, 0.4)], (x, y, h - 0.1), oak, 16))
        parts.append(box((0.8, D - 1.2, h * 0.5), (x, 0, h * 0.62), oak, 0.2))
        parts.append(box((1.2, D - 1, 1.1), (x, 0, h - 1.2), oak, 0.35, 3))
    parts.append(box((L - 1.4, 0.9, 2.2), (0, -D / 2, 4.4), oak, 0.2))
    parts.append(box((L - 1.4, D - 1, 0.5), (0, 0, 3.7), wood(*WALNUT), 0))
    parts.append(box((L - 2, D - 1.6, 3.2), (0, 0.2, 6.2), paint('#f3efe6'), 1.1, 4))
    # The pillow: a cushion with a dent.
    bm = bmesh.new()
    layer = bm.loops.layers.uv.new('grain')
    bmesh.ops.create_grid(bm, x_segments=26, y_segments=30, size=1)
    top = bmesh.ops.duplicate(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:])
    low = {v for v in top['geom'] if isinstance(v, bmesh.types.BMVert)}
    for v in bm.verts:
        u, w = v.co.x, v.co.y
        puff = ((1 - abs(u) ** 2.6) * (1 - abs(w) ** 2.6)) ** 0.42
        wave = 0.10 * math.sin(u * 7 + w * 3) * abs(w) + 0.08 * math.sin(w * 9 - u * 4) * abs(u)
        dent = 0.35 * math.exp(-((u * 1.6) ** 2 + (w * 1.4) ** 2))
        z = puff * (1.35 - dent + wave)
        v.co = Vector((u * 4.0 * (1 - 0.07 * w * w), w * 6.6 * (1 - 0.06 * u * u), -z * 0.7 if v in low else z))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.01)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.transform(bm, matrix=Matrix.Translation((L / 2 - 5.8, 0.3, 8.9)) @ Matrix.Rotation(-0.14, 4, 'Y'), verts=bm.verts)
    parts.append(shape(bm, paint('#fbf8f1')))
    blanket = drape(L - 2, D - 1.6, 7.9, (27, 33))
    blanket.location.x = -4.6
    only(blanket)
    bpy.ops.object.transform_apply(location=True)
    parts.append(blanket)
    # The sheet, turned back over the blanket's edge.
    parts.append(sheet(16, 30, lambda u, v: (8.0 + u * 3.2, (v - 0.5) * (D + 0.4), 8.45 + 0.3 * math.sin(u * math.pi) + 0.08 * math.sin(v * 21) - 3.2 * max(0, abs(v - 0.5) - 0.44) / 0.06 * 0.5), paint('#fdfbf5')))
    return parts, dict(texture=2048, gloss=0.75, far=5)


BOOKS = ['#d8493f', '#f0a02f', '#ffd257', '#57ab5a', '#2f8fc9', '#3b5aa8', '#8a5bb8', '#ef7fa5', '#46b8a8', '#fdf3da', '#c4553a', '#7cc4e8']


def book(w, h, t, at, turn, color):
    """A book standing on its lower edge, its back to us: t wide, h high, w deep."""
    cover = paint(color)
    m = Matrix.Translation(at) @ turn
    parts = [
        box((t, 0.22, h), (0, 0.11, h / 2), cover, 0.09, 2),
        box((0.16, w, h), (-t / 2 + 0.08, w / 2, h / 2), cover, 0.05, 1),
        box((0.16, w, h), (t / 2 - 0.08, w / 2, h / 2), cover, 0.05, 1),
        box((t - 0.3, w - 0.35, h - 0.35), (0, w / 2, h / 2), paint('#fff6e0'), 0),
    ]
    light = '#fff0c0' if color != '#fdf3da' and color != '#ffd257' else '#d8493f'
    for z in (h * 0.14, h * 0.86):
        parts.append(box((t + 0.02, 0.06, 0.22), (0, 0.0, z), paint(light), 0))
    parts.append(box((t * 0.5, 0.06, h * 0.34), (0, 0.0, h * 0.52), paint(light), 0))
    for p in parts:
        p.data.transform(m)
    return parts


def shelf():
    W, D, H = 28, 8.5, 46
    oak = wood(*PINE)
    parts = [box((W, 0.4, H - 1), (0, D / 2 - 0.2, H / 2), oak, 0)]
    for x in (-W / 2, W / 2):
        parts.append(box((1.1, D, H), (x, 0, H / 2), oak, 0.18))
    floors = [1.8, 12.4, 22.6, 32.6, H - 0.6]
    for z in floors:
        parts.append(box((W - 0.6, D - 0.2, 0.9), (0, 0, z), oak, 0.12, along=0))
    parts.append(box((W - 0.8, 0.5, 1.5), (0, -D / 2 + 0.8, 0.75), oak, 0))
    for row, z in enumerate(floors[:4]):
        x, end = -W / 2 + 0.9, W / 2 - 0.9
        gap = [(0.62, 0.9), (0.0, 0.0), (0.3, 0.52), (0.55, 0.85)][row]
        z += 0.46
        while x < end - 0.9:
            share = (x + W / 2) / W
            if gap[0] < share < gap[1]:
                x = -W / 2 + W * gap[1]
                continue
            t, h, w = rnd.uniform(0.9, 2.1), rnd.uniform(6.2, 8.6), rnd.uniform(5.0, 6.4)
            if x + t > end:
                break
            lean = 0.0
            if rnd.random() < 0.10 and x + t + 2.2 < end:
                lean = rnd.uniform(0.12, 0.2)
            parts += book(w, h, t - 0.06, (x + t / 2 + (h * math.sin(lean) if lean else 0), -D / 2 + 1.0 + rnd.uniform(0, 0.7), z), Matrix.Rotation(-lean, 4, 'Y'), rnd.choice(BOOKS))
            x += t + (h * math.sin(lean) + 0.2 if lean else 0)
    # In the gaps: a globe, a pile, blocks, a cup with pencils.
    z = floors[0] + 0.46
    for i, c in enumerate(('#57ab5a', '#f0a02f', '#3b5aa8')):
        ps = book(6.0, 8.0 - i * 0.6, 1.5, (0, 0, 0), Matrix.Identity(4), c)
        for p in ps:
            p.data.transform(Matrix.Translation((7.2 + i * 0.2, -3.0, z + 0.75 + i * 1.5)) @ Matrix.Rotation(0.1 * (i - 1), 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'Y') @ Matrix.Translation((0, 0, -4)))
        parts += ps
    parts.append(ball(0.95, (7.0, -0.5, z + 4.5 + 0.9), paint('#e8615a')))
    z = floors[2] + 0.46
    parts += [lathe([(0, 0), (2.0, 0), (2.0, 0.3), (0.35, 0.8), (0.3, 1.8)], (-2.5, 0, z), wood(*WALNUT)), ball(2.7, (-2.5, 0, z + 4.4), paint('#58b4e4'))]
    for a, b, r in ((0.3, 0.4, 1.3), (-0.7, 0.1, 1.0), (0.1, -0.5, 0.9), (1.2, 0.2, 0.8)):
        d = Vector((math.sin(a) * math.cos(b), -math.cos(a) * math.cos(b), math.sin(b)))
        parts.append(ball(r, Vector((-2.5, 0, z + 4.4)) + d * (2.86 - r * 0.72), paint('#7cc35a'), 0.9))
    z = floors[3] + 0.46
    parts.append(lathe([(1.3, 0), (1.45, 3.6), (1.2, 3.6), (1.1, 0.4), (0, 0.4)], (5.5, -0.5, z), paint('#46b8a8')))
    for i, c in enumerate(('#e8615a', '#ffd257', '#57ab5a', '#2f8fc9', '#8a5bb8')):
        a = i * 1.26
        parts.append(lathe([(0.26, 0), (0.26, 4.6), (0.05, 5.4), (0, 5.4)], (5.5 + math.cos(a) * 0.5, -0.5 + math.sin(a) * 0.5, z + 0.5), paint(c), 8, (0.14 * math.sin(-a), 0.14 * math.cos(a), 0)))
    return parts, dict(texture=2048, gloss=0.55, far=3, back=True)


def dresser():
    W, D, H = 17, 9, 19
    white, blue = paint('#f7f3ea'), paint('#7fb9dd')
    parts = [box((W, D, H - 2), (0, 0, H / 2 + 0.6), white, 0.3), box((W + 1, D + 1, 0.9), (0, -0.2, H + 0.1), wood(*PINE), 0.3, 3)]
    for x in (-W / 2 + 1.2, W / 2 - 1.2):
        for y in (-D / 2 + 1.2, D / 2 - 1.2):
            parts.append(lathe([(0.5, 0), (0.9, 1.7)], (x, y, 0), wood(*PINE), 12))
    for i in range(3):
        z = 2.4 + i * 5.4 + 2.4
        out = 1.6 if i == 1 else 0
        parts.append(box((W - 1.6, 1.0 + out, 4.8), (0, -D / 2 - 0.2 - out / 2, z), blue if i % 2 == 0 else paint('#ffd977'), 0.25, 3))
        for x in (-W / 4, W / 4):
            parts.append(lathe([(0.35, 0), (0.3, 0.4), (0.75, 0.7), (0.7, 1.1), (0, 1.2)], (x, -D / 2 - 0.65 - out, z), white, 16, (math.pi / 2, 0, 0)))
    # A sock looks out of the open drawer.
    parts.append(sheet(10, 14, lambda u, v: (3 + u * 2.2, -D / 2 - 1.9 - 0.25 * math.sin(v * 3.1) - 0.1 * math.sin(u * 3.1), 9.9 + 0.5 - v * 3.6 + 0.2 * math.sin(u * 6)), paint('#57ab5a'), both=0.3))
    parts.append(box((2.2, 0.5, 0.7), (4.1, -D / 2 - 2.05, 8.2), paint('#fdf8ea'), 0.1))
    return parts, dict(texture=1024, gloss=0.4, far=3, back=True)


def desk():
    W, D, H = 32, 15, 17
    top, leg = wood(*PINE), paint('#f7f3ea')
    parts = [box((W, D, 1.2), (0, 0, H - 0.6), top, 0.35, 3), box((W - 3, D - 3, 1.6), (0, 0, H - 1.9), leg, 0.1)]
    for y in (-D / 2 + 1.7, D / 2 - 1.7):
        parts.append(lathe([(0.75, 0), (0.85, 0.5), (1.15, H - 1.4)], (-W / 2 + 1.9, y, 0), leg, 16))
    parts.append(box((9.4, D - 2.4, H - 3.2), (W / 2 - 5.9, 0, (H - 3.2) / 2 + 1.0), leg, 0.2))
    for i in range(3):
        z = 1.6 + i * 4.3 + 2.1
        parts.append(box((8.2, 0.6, 3.9), (W / 2 - 5.9, -D / 2 + 1.0, z), paint(('#f28d7f', '#ffd977', '#8ecf9b')[i]), 0.2))
        parts.append(ball(0.5, (W / 2 - 5.9, -D / 2 + 0.45, z), leg))
    return parts, dict(texture=1024, gloss=0.45, far=3)


def window():
    """Its frame and sill, for a wall at y = 0; the view behind the panes is a picture of its own."""
    W, H, Z = 26, 26, 17
    white = paint('#fbf8f0')
    parts = []
    for x in (-W / 2, W / 2):
        parts.append(box((1.8, 1.6, H + 1.8), (x, -0.5, Z + H / 2), white, 0.3, 3))
    for z in (Z, Z + H):
        parts.append(box((W + 1.8, 1.6, 1.8), (0, -0.5, z), white, 0.3, 3))
    parts.append(box((1.3, 1.0, H), (0, -0.3, Z + H / 2), white, 0.2))
    for z in (Z + H * 0.36, Z + H * 0.7):
        parts.append(box((W, 0.8, 0.8), (0, -0.25, z), white, 0.15))
    parts.append(box((W + 5, 4.4, 1.0), (0, -1.6, Z - 1.1), white, 0.35, 3))
    return parts, dict(texture=512, gloss=0.35, far=2, back=True, ground=False)


def curtains():
    parts = []
    for side in (-1, 1):
        def at(u, v, side=side):
            z = 47 - v * 41
            tie = math.exp(-((v - 0.60) * 5.2) ** 2)
            wide = 12 * (1 - 0.62 * tie) * (0.94 + 0.10 * v)
            x = side * (21.5 - u * wide)
            fold = math.sin(u * math.tau * 5.5 + 0.8 * math.sin(v * 3 + side)) * (0.75 - 0.35 * tie) + 0.2 * math.sin(u * 31 + v * 4)
            return (x, -2.6 + fold * (0.45 + 0.6 * v) - 0.6 * tie, z)
        parts.append(sheet(66, 26, at, paint('#ffd46b')))
        for r in range(6):
            parts.append(sheet(66, 1, lambda u, v, r=r, at=at: tuple(a + b for a, b in zip(at(u, 0.04 + r * 0.165 + v * 0.035), (0, -0.07, 0))), paint('#fff6dc')))
        x = side * (21.5 - 12 * 0.38 / 2 * 0.98)
        parts.append(lathe([(1.0, -0.6), (1.12, 0), (1.0, 0.6)], (0, 0, 0), paint('#e8615a'), 20))
        parts[-1].data.transform(Matrix.Translation((x, -3.0, 47 - 0.60 * 41)) @ Matrix.Diagonal((2.55, 1.35, 1.0, 1)))
    parts.append(lathe([(0.45, -24), (0.45, 24)], (0, -2.6, 47.6), wood(*OAK), 12, (0, math.pi / 2, 0)))
    for x in (-24.6, 24.6):
        parts.append(ball(1.1, (x, -2.6, 47.6), wood(*OAK)))
    return parts, dict(texture=1024, gloss=0.85, far=2, ground=False)


def round_rug():
    R = 13
    parts = [lathe([(R, 0), (R + 0.12, 0.16), (R - 0.1, 0.34), (R - 0.6, 0.38), (0, 0.38)], (0, 0, 0), printed('round_rug.png', R * 2.02), 64)]
    me = parts[0].data
    uv = me.uv_layers['grain']
    for l in me.loops:
        p = me.vertices[l.vertex_index].co
        uv.data[l.index].uv = (p.x + R * 1.01, p.y + R * 1.01)
    return parts, dict(texture=1024, gloss=0.95, far=1, flat=True)


def road_rug():
    W, D = 36, 24
    o = box((W, D, 0.3), (0, 0, 0.15), printed('road_rug.png', W, D), 0.1, 2)
    uv = o.data.uv_layers['grain']
    for l in o.data.loops:
        p = o.data.vertices[l.vertex_index].co
        uv.data[l.index].uv = (p.x + W / 2, p.y + D / 2)
    parts = [o]
    for side in (-1, 1):
        for i in range(48):
            y = (i + 0.5) / 48 * D - D / 2
            parts.append(box((1.5, 0.22, 0.12), (side * (W / 2 + 0.6), y, 0.07), paint('#fdf3da'), 0, turn=(0, 0, rnd.uniform(-0.25, 0.25))))
    return parts, dict(texture=2048, gloss=0.95, far=1, flat=True)


BLOCK = {'block_a': ('A', 'K', '#e8615a', '#3b7fd0'), 'block_b': ('B', 'P', '#3b7fd0', '#f0a02f'), 'block_c': ('C', 'T', '#57ab5a', '#e8615a'), 'block_d': ('O', 'Y', '#f0a02f', '#8a5bb8')}


def block(name):
    a, b, one, two = BLOCK[name]
    S = 2.6
    pine = wood(*PINE)
    parts = [box((S, S, S), (0, 0, S / 2), pine, 0.2, 3)]
    sides = [(Matrix.Rotation(math.pi / 2, 4, 'X'), (0, -1, 0), a, one), (Matrix.Rotation(math.pi / 2, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X'), (1, 0, 0), b, two),
             (Matrix.Rotation(math.pi, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X'), (0, 1, 0), a, two), (Matrix.Rotation(-math.pi / 2, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X'), (-1, 0, 0), b, one), (Matrix.Identity(4), (0, 0, 1), b, one)]
    for turn, n, text, color in sides:
        at = Vector((0, 0, S / 2)) + Vector(n) * (S / 2 + 0.01)
        parts.append(letters(text, S * 0.82, 0.05, at, turn, paint(color)))
        for k in range(4):
            q = turn @ Matrix.Rotation(k * math.pi / 2, 4, 'Z')
            bar = box((S * 0.80, 0.13, 0.09), (0, 0, 0), paint(color), 0)
            bar.data.transform(Matrix.Translation(at) @ q @ Matrix.Translation((0, S * 0.40, 0)))
            parts.append(bar)
    return parts, dict(texture=512, gloss=0.5, far=0.5, onto=True)


def plain(name, color):
    """Plain building blocks: a cube, a plank, an arch, a roof and a pillar, in one color each."""
    if name == 'arch':
        S = 2.6
        bm = bmesh.new()
        out = [(-S, 0), (-S, S), (S, S), (S, 0), (S * 0.55, 0)] + [(math.cos(i / 12 * math.pi) * S * 0.55, math.sin(i / 12 * math.pi) * S * 0.55) for i in range(1, 12)] + [(-S * 0.55, 0)]
        vs = [bm.verts.new((x, -S / 2, z)) for x, z in out]
        f = bm.faces.new(vs)
        e = bmesh.ops.extrude_face_region(bm, geom=[f])
        bmesh.ops.translate(bm, vec=(0, S, 0), verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        sharp = [x for x in bm.edges if x.calc_face_angle(0) > 0.9]
        bmesh.ops.bevel(bm, geom=sharp, offset=0.12, segments=2, profile=0.6, affect='EDGES')
        grain(bm)
        parts = [shape(bm, paint(color))]
    elif name == 'roof':
        S = 2.6
        bm = bmesh.new()
        vs = [bm.verts.new((x, y, z)) for y in (-S / 2, S / 2) for x, z in ((-S, 0), (S, 0), (0, S))]
        for f in ((0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)):
            bm.faces.new([vs[i] for i in f])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.14, segments=2, profile=0.6, affect='EDGES')
        grain(bm)
        parts = [shape(bm, paint(color))]
    elif name == 'pillar':
        parts = [lathe([(0, 0), (1.15, 0), (1.3, 0.15), (1.3, 5.05), (1.15, 5.2), (0, 5.2)], (0, 0, 0), paint(color), 28)]
    else:
        parts = [box((7.8, 2.6, 1.3), (0, 0, 0.65), paint(color), 0.14, 3)]
    return parts, dict(texture=256, gloss=0.4, far=0.6)


def domino():
    parts = [box((1.5, 0.42, 3.0), (0, 0, 1.5), paint('#f8f4e8'), 0.12, 3), box((1.1, 0.46, 0.08), (0, 0, 1.5), paint('#2c3550'), 0)]
    for side in (-1, 1):
        for x, z in ((-0.36, 0.5), (0.36, 0.5), (0, 0.75), (-0.36, 1.0), (0.36, 1.0), (-0.36, 1.95), (0.36, 2.55)):
            parts.append(lathe([(0.15, 0), (0.15, 0.03), (0, 0.03)], (x, side * 0.205, z), paint('#2c3550'), 12, (math.pi / 2 if side < 0 else -math.pi / 2, 0, 0)))
    return parts, dict(texture=256, gloss=0.25, far=0.5, onto=True)


def crayon(color):
    dark = paint(color)
    parts = [lathe([(0, 0), (0.55, 0), (0.55, 6.0), (0.5, 6.1), (0.22, 7.2), (0.16, 7.3), (0, 7.3)], (0, 0, 0), dark, 16), lathe([(0.59, 0.5), (0.59, 5.5)], (0, 0, 0), paint('#fdf3da'), 16)]
    for z in (0.8, 1.05, 4.95, 5.2):
        parts.append(lathe([(0.6, 0), (0.6, 0.12)], (0, 0, z), dark, 16))
    parts.append(lathe([(0.602, 0), (0.602, 1.6)], (0, 0, 2.2), dark, 16))
    for p in parts:
        p.data.transform(Matrix.Translation((-3.6, 0, 0.6)) @ Matrix.Rotation(math.pi / 2, 4, 'Y'))
    return parts, dict(texture=256, gloss=0.45, far=0.5)


def picture_book():
    """A picture book lies open on its belly like a tent, as if somebody had just put it down."""
    parts = []
    for side in (-1, 1):
        t = Matrix.Translation((0, 0, 5.4)) @ Matrix.Rotation(side * 0.62, 4, 'Y')
        for size, at, mat in (((9.4, 11.6, 0.3), (side * 4.7, 0, 0), paint('#e8615a' if side < 0 else '#e8615a')), ((9.0, 11.0, 0.7), (side * 4.6, 0, -0.45), paint('#fff6e0'))):
            p = box(size, at, mat, 0.08)
            p.data.transform(t)
            parts.append(p)
        star = letters('*' if side > 0 else 'ABC', 9 if side > 0 else 3.4, 0.03, (0, 0, 0), Matrix.Identity(4), paint('#ffd257'))
        star.data.transform(t @ Matrix.Translation((side * 4.9, -2.2 if side > 0 else 0, 0.16)))
        parts.append(star)
    parts.append(box((0.5, 11.6, 0.5), (0, 0, 5.4), paint('#c4453c'), 0.15))
    return parts, dict(texture=1024, gloss=0.5, far=2)


def present(ribbon, wrap, name):
    S = 6 if name == 'present_a' else 4.6
    H = S * (0.72 if name == 'present_b' else 0.95)
    r = paint(ribbon)
    parts = [box((S, S, H), (0, 0, H / 2), paint(wrap), 0.12, 2), box((S + 0.35, S + 0.35, H * 0.24), (0, 0, H * 0.9), paint(wrap), 0.12, 2),
             box((S + 0.42, 0.9, H + 0.1), (0, 0, H / 2 + 0.03), r, 0.05), box((0.9, S + 0.42, H + 0.1), (0, 0, H / 2 + 0.03), r, 0.05)]
    for a in range(6):
        t = a * math.tau / 6
        loop = sheet(12, 3, lambda u, v, t=t: ((lambda q, z, y: (math.cos(t) * q - math.sin(t) * y, math.sin(t) * q + math.cos(t) * y, H * 1.02 + z))(1.7 * math.sin(u * math.pi) * (0.6 + 0.4 * u), 1.5 * math.sin(u * math.pi * 0.98) * (0.3 + u * 0.9) * 0.9, (v - 0.5) * 0.9)), r, both=0.08)
        parts.append(loop)
    for i in range(26):
        # Dots on the paper.
        side = i % 4
        a, z = rnd.uniform(-S * 0.42, S * 0.42), rnd.uniform(0.3, H * 0.72)
        d = lathe([(0.24, 0), (0.24, 0.03), (0, 0.03)], (0, 0, 0), r, 10)
        d.data.transform(Matrix.Rotation(side * math.pi / 2, 4, 'Z') @ Matrix.Translation((a, -S / 2, z)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
        parts.append(d)
    return parts, dict(texture=512, gloss=0.3, far=1)


PIECES = {
    'bed': bed, 'shelf': shelf, 'dresser': dresser, 'desk': desk, 'window': window, 'curtains': curtains, 'round_rug': round_rug, 'road_rug': road_rug,
    **{k: (lambda k=k: block(k)) for k in BLOCK},
    'arch': lambda: plain('arch', '#57ab5a'), 'roof': lambda: plain('roof', '#e8615a'), 'pillar': lambda: plain('pillar', '#f0a02f'), 'plank': lambda: plain('plank', '#3b8fd0'),
    'domino': domino, 'crayon_a': lambda: crayon('#e8615a'), 'crayon_b': lambda: crayon('#3b8fd0'), 'crayon_c': lambda: crayon('#57ab5a'), 'crayon_d': lambda: crayon('#ffc02e'),
    'picture_book': picture_book,
    'present_a': lambda: present('#ffd257', '#d8493f', 'present_a'), 'present_b': lambda: present('#fdf8ea', '#2f9e76', 'present_b'), 'present_c': lambda: present('#d8493f', '#fdf3da', 'present_c'),
}


# ---- onto one texture -----------------------------------------------------------------------------------

def bake(low, texture, far, flat, high=None):
    """Its colors, and how much light gets into its corners. With `high`, those of the finer thing that it stands for."""
    mat = bpy.data.materials.new('baked')
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.use_denoising = False
    scene.render.threads_mode, scene.render.threads = 'FIXED', 8
    b = scene.render.bake
    b.use_selected_to_active = bool(high)
    b.cage_extrusion, b.max_ray_distance = 0.2, 0.4
    b.margin = 8
    b.use_pass_direct = b.use_pass_indirect = False
    b.use_pass_color = True
    scene.world = bpy.data.worlds.new('world')
    scene.world.light_settings.distance = far
    bpy.ops.mesh.primitive_plane_add(size=400, location=(0, 0, -0.01))
    ground = bpy.context.object
    out = {}
    for kind, samples in (('DIFFUSE', 4), ('AO', 64)):
        image = bpy.data.images.new(kind, texture, texture, is_data=kind != 'DIFFUSE')
        for m in low.data.materials:
            nodes = m.node_tree.nodes
            t = nodes.get('goal') or nodes.new('ShaderNodeTexImage')
            t.name, t.image = 'goal', image
            nodes.active = t
        scene.cycles.samples = samples
        ground.hide_render = kind != 'AO' or bool(flat)
        only(*([high] if high else []), low)
        bpy.ops.object.bake(type=kind)
        out[kind] = pixels(image)
    if high:
        bpy.data.objects.remove(high)
    bpy.data.objects.remove(ground)
    mat.use_nodes = True
    tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
    return mat, tex, out


def make(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    stuff.clear()
    rnd.seed(sum(map(ord, name)))
    prop.START = time.time()
    parts, how = PIECES[name]()
    high = None
    if how.get('onto'):
        # What is printed on it is only in the picture: the game gets the bare first part.
        high = parts[0].copy()
        high.data = high.data.copy()
        bpy.context.scene.collection.objects.link(high)
        only(*parts[1:], high)
        bpy.ops.object.join()
        parts = parts[:1]
    only(*parts)
    if len(parts) > 1:
        bpy.ops.object.join()
    low = bpy.context.view_layer.objects.active
    low.name = low.data.name = name
    bm = bmesh.new()
    bm.from_mesh(low.data)
    # Nobody sees what faces the wall or the floor.
    co = np.array([v.co for v in bm.verts])
    hidden = [f for f in bm.faces if (how.get('back') and f.normal.y > 0.9 and f.calc_center_median().y > co[:, 1].max() - 0.05) or (how.get('ground', True) and f.normal.z < -0.9 and f.calc_center_median().z < co[:, 2].min() + 0.05)]
    bmesh.ops.delete(bm, geom=hidden, context='FACES')
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(low.data)
    bm.free()
    texture = how['texture']
    skin = low.data.uv_layers.new(name='skin')
    low.data.uv_layers.active = skin
    skin.active_render = True
    only(low)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(42))
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=3 / texture, area_weight=0.3)
    bpy.ops.object.mode_set(mode='OBJECT')
    say(name, len(low.data.polygons), 'triangles')
    mat, tex, out = bake(low, texture, how['far'], how.get('flat'), high)
    color = out['DIFFUSE']
    ao = np.clip(out['AO'][:, :1], 0, 1)
    color[:, :3] *= (0.42 + 0.58 * ao) if not how.get('flat') else 1
    color[:, 3] = 1
    color = prop.save(color, 'color', os.path.join(PROPS, f'{name}.webp'), texture)
    low.data.materials.clear()
    low.data.materials.append(mat)
    low.data.uv_layers.remove(low.data.uv_layers['grain'])
    only(low)
    bpy.ops.export_scene.gltf(filepath=os.path.join(PROPS, f'{name}.glb'), export_format='GLB', export_image_format='NONE', use_selection=True, export_animations=False)
    big = np.ptp(points_of(low.data), 0)
    prop.note(os.path.join(HERE, '../data/props.json'), name, size=[round(float(big[i]), 2) for i in (0, 2, 1)], gloss=how['gloss'], relief=False, triangles=len(low.data.polygons))
    prop.look(low, mat, tex, color, None, how['gloss'], os.path.join(WORK, f'{name}_look.png'))
    say('wrote', name)


for name in sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv and sys.argv[-1] != '--' else PIECES:
    make(name)
