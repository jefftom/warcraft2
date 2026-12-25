"""Shared toolkit for the Blender figures: palette, part builders, rig builder
and motion helpers. The figure modules (figures.py, workers.py, ranged.py,
riders.py) build their models from these.

Blender is Z-up; figures face -Y (the glTF export turns that into +Y up,
facing +Z, as the game expects). The weapon side is +X, the shield side -X,
and the bones are named .R and .L accordingly.
"""

import math

import bpy  # must come first: it makes bmesh and mathutils importable
import bmesh
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree

TEAM = '#ff00ff'
C = {
    'skin': '#e9b48c',
    'skinShade': '#c98f68',
    'hair': '#5b3a22',
    'black': '#18161a',
    'white': '#ece8de',
    'steel': '#b4bac0',
    'steelDark': '#6f757c',
    'iron': '#55595f',
    'gold': '#e2ac2a',
    'leather': '#6a4129',
    'leatherDark': '#45291a',
    'cloth': '#8a7a5c',
    'orc': '#6f8f3a',
    'orcDark': '#4f6a28',
    'tusk': '#f2ead2',
    'horn': '#e6dcc0',
    'eyeRed': '#e0442a',
    'wood': '#7a4e2a',
    'woodLight': '#a8743c',
    'straw': '#e0b64e',
    'strawDark': '#b98a2c',
    'linen': '#d8c8a0',
    'trousers': '#5d4a3a',
    'nose': '#d98a6a',
    'blond': '#c8923a',
    'green': '#4c5a34',
    'troll': '#5d9468',
    'trollDark': '#3f6d4c',
    'bone': '#e8dfc4',
    'stone': '#8d9196',
    'fur': '#6b4a30',
    'horse': '#8a5a36',
    'horseDark': '#4a2e1e',
    'hoof': '#2c2320',
    'wolf': '#7d838c',
    'wolfDark': '#4d525b',
    'wolfLight': '#c3c7cb',
    'eyeAmber': '#f0b02c',
}


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgba(hex_color):
    h = hex_color.lstrip('#')
    return tuple(srgb_to_linear(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)


# ---------------------------------------------------------------------------
# Part helpers. Every part gets a colour attribute and a vertex group naming
# the bone it rides on; join() merges them into the figure's single mesh.

PARTS = []


def finish(obj, color, bone, bevel=0.0, smooth=True, sharp_angle=40):
    if bevel > 0:
        mod = obj.modifiers.new('bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 2
        mod.limit_method = 'ANGLE'
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
    mesh = obj.data
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
        mesh.set_sharp_from_angle(angle=math.radians(sharp_angle))
    attr = mesh.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    c = rgba(color)
    for d in attr.data:
        d.color = c
    vg = obj.vertex_groups.new(name=bone)
    vg.add(list(range(len(mesh.vertices))), 1.0, 'REPLACE')
    PARTS.append(obj)
    return obj


def place(obj, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    obj.location = loc
    obj.rotation_euler = [math.radians(a) for a in rot]
    obj.scale = scale
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    obj.select_set(False)
    return obj


def cube(size, loc, color, bone, bevel=0.015, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1)
    return finish(place(bpy.context.active_object, loc, rot, size), color, bone, bevel=bevel)


def sphere(r, loc, color, bone, scale=(1, 1, 1), seg=20, rings=12, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=seg, ring_count=rings)
    return finish(place(bpy.context.active_object, loc, rot, scale), color, bone)


def cylinder(r, depth, loc, color, bone, rot=(0, 0, 0), seg=18, bevel=0.008, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, vertices=seg)
    return finish(place(bpy.context.active_object, loc, rot, scale), color, bone, bevel=bevel)


def cone(r1, r2, depth, loc, color, bone, rot=(0, 0, 0), seg=12, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_cone_add(radius1=r1, radius2=r2, depth=depth, vertices=seg)
    return finish(place(bpy.context.active_object, loc, rot, scale), color, bone)


def torus(major, minor, loc, color, bone, rot=(0, 0, 0), keep=None, scale=(1, 1, 1), segs=(24, 8)):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=segs[0], minor_segments=segs[1])
    o = bpy.context.active_object
    if keep:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep(v.co)], context='VERTS')
        bm.to_mesh(o.data)
        bm.free()
    return finish(place(o, loc, rot, scale), color, bone)


def band(major, minor, loc, color, bone, rot=(0, 0, 0), scale=(1, 1, 1)):
    """A torus with only as many segments as its size deserves."""
    segs = (20, 6) if major > 0.09 else (14, 6) if major > 0.03 else (8, 5)
    return torus(major, minor, loc, color, bone, rot, scale=scale, segs=segs)


def slab(outline, thickness, loc, color, bone, rot=(0, 0, 0), bevel=0.01):
    """A flat plate cut from a 2D outline [(x, z), ...], extruded along Y."""
    mesh = bpy.data.meshes.new('slab')
    bm = bmesh.new()
    verts = [bm.verts.new((x, -thickness / 2, z)) for x, z in outline]
    face = bm.faces.new(verts)
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    moved = [e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(0, thickness, 0), verts=moved)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new('slab', mesh)
    bpy.context.collection.objects.link(obj)
    return finish(place(obj, loc, rot), color, bone, bevel=bevel, sharp_angle=30)


def join(name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in PARTS:
        o.select_set(True)
    bpy.context.view_layer.objects.active = PARTS[0]
    bpy.ops.object.join()
    body = bpy.context.active_object
    body.name = name
    PARTS.clear()
    return body


def held(hand, pitch_deg):
    """Returns a function placing points along a weapon held in `hand`, angled by pitch."""
    d = Matrix.Rotation(math.radians(pitch_deg), 4, 'X') @ Vector((0, 0, 1))

    def along(t, side=0.0):
        p = Vector(hand) + d * t + Vector((side, 0, 0))
        return (p.x, p.y, p.z)

    return along, (pitch_deg, 0, 0)


# ---------------------------------------------------------------------------
# Sculpted parts: turned, swept and draped shapes.

def raw(verts, faces, color, bone, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), bevel=0.0, sharp_angle=40):
    mesh = bpy.data.meshes.new('part')
    mesh.from_pydata([tuple(v) for v in verts], [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new('part', mesh)
    bpy.context.collection.objects.link(obj)
    bpy.ops.object.select_all(action='DESELECT')
    return finish(place(obj, loc, rot, scale), color, bone, bevel=bevel, sharp_angle=sharp_angle)


def lathe(profile, color, bone, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), seg=20, sharp_angle=40):
    """A solid turned around Z from a profile [(radius, z), ...], bottom to top."""
    verts, rows = [], []
    for r, z in profile:
        if r < 1e-5:
            rows.append([len(verts)] * seg)
            verts.append((0, 0, z))
        else:
            rows.append(list(range(len(verts), len(verts) + seg)))
            verts += [(r * math.sin(2 * math.pi * k / seg), -r * math.cos(2 * math.pi * k / seg), z) for k in range(seg)]
    return raw(verts, stitch(rows, cap=True), color, bone, loc, rot, scale, sharp_angle=sharp_angle)


def stitch(rows, cap=False, closed=True):
    """Quads (or triangles at poles) between consecutive rings of vertex indices."""
    faces = []
    n = len(rows[0])
    for a, b in zip(rows, rows[1:]):
        for k in range(n if closed else n - 1):
            quad = (a[k], a[(k + 1) % n], b[(k + 1) % n], b[k])
            face = tuple(dict.fromkeys(quad))
            if len(face) > 2:
                faces.append(face)
    if cap:
        for ring in (rows[0], rows[-1]):
            if len(set(ring)) > 2:
                faces.append(tuple(ring))
    return faces


def spline(points, steps):
    """Catmull-Rom subdivision of a list of equal-length tuples."""
    if steps < 2:
        return [tuple(p) for p in points]
    out = []
    for i in range(len(points) - 1):
        p0, p1, p2, p3 = points[max(i - 1, 0)], points[i], points[i + 1], points[min(i + 2, len(points) - 1)]
        for s in range(steps):
            t = s / steps
            out.append(tuple(
                0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
                for a, b, c, d in zip(p0, p1, p2, p3)))
    out.append(tuple(points[-1]))
    return out


def tube(path, color, bone, seg=12, steps=3, round_ends=(True, True), side=(1, 0, 0), sharp_angle=50):
    """A swept solid. path: [(x, y, z, r) or (x, y, z, r_side, r_up), ...];
    `side` is the direction r_side is measured in."""
    pts = spline([(*p, p[3]) if len(p) == 4 else tuple(p) for p in path], steps)
    side = Vector(side)
    centers = [Vector(p[:3]) for p in pts]
    verts, rows = [], []

    def ring(c, t, ru, rv):
        u = (side - t * side.dot(t)).normalized()
        v = u.cross(t).normalized()
        rows.append(list(range(len(verts), len(verts) + seg)))
        for k in range(seg):
            a = 2 * math.pi * k / seg
            verts.append(c + u * (ru * math.cos(a)) + v * (rv * math.sin(a)))

    def pole(c):
        rows.append([len(verts)] * seg)
        verts.append(c)

    last = len(pts) - 1
    tangents = [(centers[min(i + 1, last)] - centers[max(i - 1, 0)]).normalized() for i in range(last + 1)]
    r0, r1 = min(pts[0][3:5]), min(pts[-1][3:5])
    if round_ends[0] and r0 > 0.004:
        pole(centers[0] - tangents[0] * r0 * 0.8)
        ring(centers[0] - tangents[0] * r0 * 0.5, tangents[0], pts[0][3] * 0.72, pts[0][4] * 0.72)
    for c, t, p in zip(centers, tangents, pts):
        if min(p[3:5]) < 0.002:
            pole(c)
        else:
            ring(c, t, p[3], p[4])
    if round_ends[1] and r1 > 0.004:
        ring(centers[-1] + tangents[-1] * r1 * 0.5, tangents[-1], pts[-1][3] * 0.72, pts[-1][4] * 0.72)
        pole(centers[-1] + tangents[-1] * r1 * 0.8)
    return raw(verts, stitch(rows, cap=True), color, bone, sharp_angle=sharp_angle)


def sheet(grid, thickness, color, bone, trim=None, closed=False, out=None, sharp_angle=45):
    """Cloth: a grid of points (rows of equal length) given some thickness on its
    inner side; `out` tells which way is outside (default: away from the Z axis).
    trim=(rows, colour) paints the last rows, the hem."""
    out = out or (lambda p: Vector((p.x, p.y, 0)))
    n, rows = len(grid[0]), [[r * len(row) + k for k in range(len(row))] for r, row in enumerate(grid)]
    outer = [Vector(p) for row in grid for p in row]
    faces = stitch(rows, closed=closed)
    mesh = bpy.data.meshes.new('sheet')
    mesh.from_pydata([tuple(p) for p in outer], [], faces)
    mesh.update()
    normals = [v.normal.copy() for v in mesh.vertices]
    bpy.data.meshes.remove(mesh)
    flip = 1 if sum(nrm.dot(out(p)) for p, nrm in zip(outer, normals)) >= 0 else -1
    inner = [p - nrm * thickness * flip for p, nrm in zip(outer, normals)]
    total = len(outer)
    faces += [tuple(total + i for i in reversed(f)) for f in faces]
    rims = [rows[0], rows[-1]] + ([] if closed else [[r[0] for r in rows], [r[-1] for r in rows]])
    for loop in rims:
        for k in range(len(loop) if closed else len(loop) - 1):
            a, b = loop[k], loop[(k + 1) % len(loop)]
            faces.append((a, a + total, b + total, b))
    obj = raw(outer + inner, faces, color, bone, sharp_angle=sharp_angle)
    if trim:
        first = (len(rows) - trim[0] - 1) * n
        paint(obj, trim[1], lambda poly: all(i % total >= first for i in poly.vertices))
    return obj


def wrap(profile, zs, xs, depth, lift=0.012, back=False):
    """A sheet grid lying on the front (or back) of a turned body: `profile` is the
    lathe profile, `depth` its y scale, `lift` the gap. xs may be a list per row."""
    grid = []
    for i, z in enumerate(zs):
        r = radius_at(profile, z) + lift
        row = xs[i] if isinstance(xs[0], (list, tuple)) else xs
        grid.append([(x, math.sqrt(max(r * r - x * x, 0)) * depth * (1 if back else -1), z) for x in row])
    return grid


def radius_at(profile, z):
    for (r0, z0), (r1, z1) in zip(profile, profile[1:]):
        if z0 <= z <= z1 and z1 > z0:
            return r0 + (r1 - r0) * (z - z0) / (z1 - z0)
    return profile[0][0] if z < profile[0][1] else profile[-1][0]


def paint(obj, color, where):
    """Recolours the polygons for which where(polygon) is true."""
    attr = obj.data.color_attributes['Col']
    c = rgba(color)
    for p in obj.data.polygons:
        if where(p):
            for i in p.loop_indices:
                attr.data[i].color = c
    return obj


def carve(obj, keep):
    """Drops the polygons whose centre fails keep(Vector); leaves an open shell."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f.calc_center_median())], context='FACES')
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def thicken(obj, thickness):
    """Gives an open shell an inner wall."""
    mod = obj.modifiers.new('solid', 'SOLIDIFY')
    mod.thickness = thickness
    mod.offset = -1
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj


class Group:
    """Moves every part made inside a `with` block by one matrix, so a weapon can
    be modelled upright at the origin and then put into a hand."""

    def __init__(self, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
        self.matrix = Matrix.LocRotScale(Vector(loc), turn(*rot), Vector((scale,) * 3))

    def __enter__(self):
        self.first = len(PARTS)
        return self

    def __exit__(self, *exc):
        for o in PARTS[self.first:]:
            o.data.transform(self.matrix)
        return False


def cull_hidden():
    """Deletes faces buried inside another closed part of the same bone."""
    solids = []
    for o in PARTS:
        mesh = o.data
        uses = {}
        for p in mesh.polygons:
            for e in p.edge_keys:
                uses[e] = uses.get(e, 0) + 1
        closed = all(n == 2 for n in uses.values())
        pts = [v.co.copy() for v in mesh.vertices]
        lo = Vector([min(p[i] for p in pts) for i in range(3)])
        hi = Vector([max(p[i] for p in pts) for i in range(3)])
        tree = BVHTree.FromPolygons(pts, [tuple(p.vertices) for p in mesh.polygons]) if closed else None
        solids.append((o, o.vertex_groups[0].name, tree, lo, hi))
    ray = Vector((0.3126, 0.8421, 0.4395)).normalized()

    def inside(tree, p):
        hits, at = 0, p
        while hits < 64:
            loc, _, _, _ = tree.ray_cast(at, ray)
            if loc is None:
                break
            hits += 1
            at = loc + ray * 1e-5
        return hits % 2 == 1

    doomed = []
    for o, bone, _, lo, hi in solids:
        mesh = o.data
        hidden = set()
        for other, bone2, tree, lo2, hi2 in solids:
            if other is o or bone2 != bone or tree is None:
                continue
            if any(lo[i] > hi2[i] or hi[i] < lo2[i] for i in range(3)):
                continue
            state = [inside(tree, v.co) for v in mesh.vertices]
            hidden |= {p.index for p in mesh.polygons
                       if p.index not in hidden and all(state[i] for i in p.vertices) and inside(tree, p.center)}
        doomed.append((o, hidden))
    removed = 0
    for o, hidden in doomed:
        if not hidden:
            continue
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.faces.ensure_lookup_table()
        removed += sum(len(bm.faces[i].verts) - 2 for i in hidden)
        bmesh.ops.delete(bm, geom=[bm.faces[i] for i in hidden], context='FACES')
        bm.to_mesh(o.data)
        bm.free()
    for o in [o for o, _ in doomed if not o.data.polygons]:
        PARTS.remove(o)
        bpy.data.objects.remove(o)
    return removed


# ---------------------------------------------------------------------------
# Rigs.

def build_rig(p):
    """The people's skeleton: hips, torso, head, arms, legs. An 'elbow' height in
    the rig dict splits each arm into arm.X and fore.X; 'extra' appends more
    bones as (name, head, tail, parent)."""
    sx, sz = p['shoulder']
    bones = [
        ('hips', (0, 0, p['hips']), (0, 0, p['hips'] + 0.1), 'root'),
        ('torso', (0, 0, p['hips'] + 0.06), (0, 0, p['neck']), 'hips'),
        ('head', (0, 0, p['neck']), (0, 0, p['top']), 'torso'),
    ]
    for side, n in ((-1, 'L'), (1, 'R')):
        hand = (side * sx * 1.07, 0, p['hand'])
        if 'elbow' in p:
            elbow = (side * sx * 1.035, 0, p['elbow'])
            bones += [(f'arm.{n}', (side * sx, 0, sz), elbow, 'torso'), (f'fore.{n}', elbow, hand, f'arm.{n}')]
        else:
            bones.append((f'arm.{n}', (side * sx, 0, sz), hand, 'torso'))
        bones.append((f'leg.{n}', (side * p['hipX'], 0, p['hips']), (side * p['hipX'], 0, 0.02), 'hips'))
    return skeleton(bones + p.get('extra', []))


def skeleton(bones):
    """An armature with a root bone plus bones given as (name, head, tail, parent)."""
    bpy.ops.object.armature_add(enter_editmode=True, location=(0, 0, 0))
    arm = bpy.context.active_object
    arm.name = 'Rig'
    eb = arm.data.edit_bones
    root = eb[0]
    root.name = 'root'
    root.head, root.tail = (0, 0, 0), (0, 0, 0.1)

    def bone(name, head, tail, parent):
        b = eb.new(name)
        b.head, b.tail = head, tail
        b.parent = eb[parent]
        b.roll = 0
        return b

    for name, head, tail, parent in bones:
        bone(name, head, tail, parent)
    bpy.ops.object.mode_set(mode='OBJECT')
    return arm


def bind(body, arm):
    body.parent = arm
    mod = body.modifiers.new('rig', 'ARMATURE')
    mod.object = arm


def make_action(arm, name, frames, keys):
    """keys: {frame: {bone: (rx, ry, rz, lift)}}, degrees; lift raises the hips."""
    arm.animation_data_create()
    action = bpy.data.actions.new(name)
    action.use_fake_user = True
    arm.animation_data.action = action
    for pb in arm.pose.bones:
        pb.rotation_mode = 'XYZ'
    for f, pose in sorted(keys.items()):
        for pb in arm.pose.bones:
            rx, ry, rz, lift = pose.get(pb.name, (0, 0, 0, 0))
            pb.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))
            pb.location = (0, lift, 0) if pb.name == 'hips' else (0, 0, 0)
            pb.keyframe_insert('rotation_euler', frame=f)
            pb.keyframe_insert('location', frame=f)
    action.frame_range = (1, frames)
    return action


# ---------------------------------------------------------------------------
# Motion. Clips are written as functions of a 0..1 phase and baked at FPS.

FPS = 40  # 0.55 s is a whole number of frames


def turn(rx=0, ry=0, rz=0):
    """Rotation about the figure's X, then Y, then Z axis, in degrees. For an upright
    part, +rx tips it forward, +ry leans it to +X and +rz turns it to face +X; a
    hanging limb swings backward with +rx."""
    return Euler([math.radians(a) for a in (rx, ry, rz)], 'XYZ').to_quaternion()


def ease(t, kind):
    t = min(max(t, 0.0), 1.0)
    return {'line': t, 'in': t * t, 'out': 1 - (1 - t) ** 2, 'both': t * t * (3 - 2 * t)}[kind]


def tween(u, *keys):
    """Value at phase u of keys (phase, value, easing into this key); values are numbers or tuples."""
    prev = keys[0]
    if u <= prev[0]:
        return prev[1]
    for key in keys[1:]:
        if u <= key[0]:
            t = ease((u - prev[0]) / (key[0] - prev[0]), key[2] if len(key) > 2 else 'both')
            if isinstance(key[1], (int, float)):
                return prev[1] + (key[1] - prev[1]) * t
            return tuple(a + (b - a) * t for a, b in zip(prev[1], key[1]))
        prev = key
    return prev[1]


def wave(u, shift=0.0):
    return math.sin(2 * math.pi * (u + shift))


def footing(hip, *angles, toe=-0.115, heel=0.065):
    """How far to raise the hips so that the lowest foot of stiff legs, swung by
    `angles` about hips at height `hip`, just touches the ground."""
    return -hip - min(y * math.sin(math.radians(a)) - hip * math.cos(math.radians(a)) for a in angles for y in (toe, heel))


class Poser:
    """Poses a rig in figure space (rest coordinates) and bakes clips.

    For every bone it keeps the matrix that carries rest-pose points to posed
    points. A parent must be posed before its children."""

    def __init__(self, arm):
        self.arm = arm
        self.rest = {b.name: b.matrix_local.copy() for b in arm.data.bones}
        self.parent = {b.name: b.parent.name if b.parent else None for b in arm.data.bones}
        self.order = [b.name for b in arm.data.bones]
        self.head = {b.name: b.head_local.copy() for b in arm.data.bones}
        self.tail = {b.name: b.tail_local.copy() for b in arm.data.bones}
        self.moved = {}

    def carried(self, bone):
        if bone is None:
            return Matrix.Identity(4)
        if bone not in self.moved:
            self.moved[bone] = self.carried(self.parent[bone]).copy()
        return self.moved[bone]

    def at(self, bone, point):
        """Where a rest-pose point riding on `bone` is now."""
        return self.carried(bone) @ Vector(point)

    def turn(self, bone, rx=0, ry=0, rz=0, move=(0, 0, 0)):
        """Rotates a bone about its head, relative to its parent."""
        self.spin(bone, turn(rx, ry, rz).to_matrix(), move)

    def spin(self, bone, rotation, move=(0, 0, 0)):
        """Like turn(), with a 3x3 rotation matrix in rest space."""
        h = self.head[bone]
        self.moved[bone] = (self.carried(self.parent[bone]) @ Matrix.Translation(h + Vector(move))
                            @ rotation.to_4x4() @ Matrix.Translation(-h))

    def aim(self, bone, rotation, base=(0, 0, 0)):
        """Gives a bone an absolute orientation; it still rides on its parent.
        `base` is the turn the part already has in the rest pose."""
        h = self.head[bone]
        pos = self.at(self.parent[bone], h)
        r = turn(*rotation) @ turn(*base).inverted()
        self.moved[bone] = Matrix.Translation(pos) @ r.to_matrix().to_4x4() @ Matrix.Translation(-h)

    def limb(self, upper, lower, target, pole=(0, 1, 0), end=None, rest_pole=(0, 1, 0)):
        """Two-bone reach: puts the end of `lower` on target (a figure-space point),
        the joint bending towards pole (a direction in the parent's space)."""
        up = self.carried(self.parent[upper])
        s, e = self.head[upper], self.head[lower]
        h = Vector(end) if end else self.tail[lower]
        t = up.inverted() @ Vector(target)
        a, b = (e - s).length, (h - e).length
        d = max(min((t - s).length, (a + b) * 0.9995), abs(a - b) + 1e-3)
        line = (t - s).normalized()
        pole = Vector(pole)
        out = (pole - line * pole.dot(line)).normalized()
        cos = max(min((a * a + d * d - b * b) / (2 * a * d), 1), -1)
        e2 = s + line * (a * cos) + out * (a * math.sqrt(1 - cos * cos))
        h2 = s + line * d
        hinge = line.cross(out)
        rest_line = (h - s).normalized()
        rp = Vector(rest_pole)
        rest_hinge = rest_line.cross((rp - rest_line * rp.dot(rest_line)).normalized())

        def frame(direction, axis):
            y = direction.normalized()
            x = (axis - y * axis.dot(y)).normalized()
            return Matrix((x, y, x.cross(y))).transposed()

        def carry(pivot, new_pivot, d0, d1):
            r = frame(d1, hinge) @ frame(d0, rest_hinge).transposed()
            return up @ Matrix.Translation(new_pivot) @ r.to_4x4() @ Matrix.Translation(-pivot)

        self.moved[upper] = carry(s, s, e - s, e2 - s)
        self.moved[lower] = carry(e, e2, h - e, h2 - e2)

    def reach(self, side, target, pole=None, on='torso'):
        """Puts a hand on a point given in the rest space of `on` (None: figure space)."""
        sign = 1 if side == 'R' else -1
        target = Vector(target) if on is None else self.at(on, target)
        self.limb(f'arm.{side}', f'fore.{side}', target, pole or (sign * 0.5, 0.8, -0.35))

    def size(self, bone, scale):
        """Scales a bone about its head: a number, or a stretch (x, along, z) in its own axes."""
        s = Vector((scale,) * 3) if isinstance(scale, (int, float)) else Vector(scale)
        m = self.rest[bone]
        self.moved[bone] = self.carried(bone) @ m @ Matrix.Diagonal((*s, 1)) @ m.inverted()

    def key(self, frame, last):
        for name in self.order:
            pb = self.arm.pose.bones[name]
            m = self.rest[name]
            basis = m.inverted() @ self.carried(self.parent[name]).inverted() @ self.carried(name) @ m
            loc, rot, scale = basis.decompose()
            if name in last and last[name].dot(rot) < 0:
                rot = -rot
            last[name] = rot
            pb.rotation_mode = 'QUATERNION'
            pb.location, pb.rotation_quaternion, pb.scale = loc, rot, scale
            pb.keyframe_insert('location', frame=frame)
            pb.keyframe_insert('rotation_quaternion', frame=frame)
            pb.keyframe_insert('scale', frame=frame)

    def clip(self, name, seconds, fn):
        """Bakes fn(self, phase) into an action lasting `seconds`."""
        frames = round(seconds * FPS)
        bpy.context.scene.render.fps = FPS
        self.arm.animation_data_create()
        action = bpy.data.actions.new(name)
        action.use_fake_user = True
        self.arm.animation_data.action = action
        last = {}
        for f in range(frames + 1):
            self.moved = {}
            fn(self, f / frames)
            self.key(f, last)
        action.frame_range = (0, frames)
        return action

    def relax(self):
        """Back to the rest pose, with no active clip."""
        self.arm.animation_data.action = None
        for pb in self.arm.pose.bones:
            pb.matrix_basis = Matrix.Identity(4)
