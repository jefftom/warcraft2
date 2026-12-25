"""Painted siege engines: a machine from Tripo that rolls and throws, and the crew that pushes and loads it.

    python tools/blender/painted_engines.py lower human_catapult machine.glb gear.glb
    python tools/blender/painted_engines.py rig human_catapult [--sheet out.png]

As painted.py, whose tools it uses, does for figures. `lower` cuts the wheels off the machine and keeps
one of them, takes the throwing arm, what it throws and the winch from a second model that all three
sides share, and one of the crew from a worker who is painted already, and bakes all that on one
texture. `rig` puts it together: the wheel four times and, for most, two of the crew.

The bones of the machine are `base`, `front` and `rear` (the axles, which the game turns), `arm` (and `tip`,
if it bends), `shot` and `winch`; those of the crew are a worker's with `a_` or `b_` before the name. The clip
Attack is the whole time from one shot to the next: the shot, hauling the arm down, a new stone. The
game shows of it what fits the time that has passed since the shot.
"""
import math
import os
import sys

import bpy  # isort: skip
import bmesh
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import painted as P  # noqa: E402
from kit import Poser, skeleton, tween, turn, wave  # noqa: E402
from painted_moves import RIGHT, Moves  # noqa: E402
from painted_riders import smooth  # noqa: E402

CYCLE = 3.6  # seconds from one shot to the next, as in src/config.js
PARTS = ('wheel', 'arm', 'shot', 'winch', 'man')  # beside the machine in the file, a unit apart
STUD = 1.07  # how far the studs on a tread stand out from it
LAP = 0.004  # so far a half of a wheel reaches into the other
GRAIN = dict(wheel=1.0, arm=1.2, shot=1.2, winch=1.2, man=0.75)  # their size there: how much of the texture they get

# Lengths of the raw model, which is one unit long and stands in the middle: `wheel` is where a wheel
# begins (to the side), the front and the rear axle, the height of both and the radius; `again`: a box of the
# frame (front, back, bottom, top, half its width) that is used once more as the axle of the arm.
# All else is in tiles, on the ground, facing -Y.
#   half     the middle of a wheel whose inner side has grown together with the frame: the outer half serves for both
#   scale    of the frame (to the side, along, up); the wheels stay round
#   pivot    (y, z) of the arm, `cocked` and `up`: degrees that it leans forward
#   arm      where it is in the second model (left to right, 0 to 1), its length, how far up the middle
#            of its bowl is, and `tip`: where it bends
#   shot     where it is there, its size and how it is turned in the bowl
#   winch    (y, z), half its width and the length of a handspike from the middle
#   men      where the crew stands (the first one loads), `tall`: how high they are; `bar`: where they push,
#            the hands so far to both sides of (x, y, z)
#   faces    triangles of the parts in the detailed mesh and in the light one
ENGINES = {
    'human_catapult': dict(
        man='human_peasant', tall=0.76, men=[(0.20, 0.72), (-0.20, 0.74)], bar=[(0.17, 0.50, 0.32), (-0.17, 0.50, 0.32)], grip=0.07,
        wheel=(0.298, -0.350, 0.284, -0.205, 0.147), scale=(1.0, 1.12, 1.30), again=(-0.42, -0.28, -0.25, -0.13, 0.135), axle=1.75,
        pivot=(-0.09, 0.24), cocked=-69, up=0,
        arm=dict(at=(0, 0.125), long=0.80, bowl=0.70), shot=dict(at=(0.125, 0.25), size=0.17), winch=dict(y=0.36, z=0.31, half=0.12, spike=0.13),
        faces=dict(frame=(3300, 820), wheel=(370, 160), arm=(420, 110), shot=(150, 40), winch=(330, 90), man=(1650, 480)),
    ),
    'orc_catapult': dict(
        man='orc_peon', tall=0.83, men=[(0.0, 0.81)], bar=[(0.0, 0.53, 0.40)], grip=0.13,
        wheel=(0.205, -0.186, 0.328, -0.227, 0.136), scale=(1.2, 1.14, 1.35), again=None, axle=1,
        pivot=(-0.03, 0.42), cocked=-73, up=13,
        arm=dict(at=(0.25, 0.405), long=0.64, bowl=0.55), shot=dict(at=(0.405, 0.59), size=0.19), winch=dict(y=0.34, z=0.44, half=0.15, spike=0.12),
        faces=dict(frame=(4200, 1200), wheel=(420, 130), arm=(520, 150), shot=(170, 50), winch=(330, 90), man=(2300, 650)),
    ),
    'elf_catapult': dict(
        man='elf_forager', tall=0.76, men=[(0.19, 0.70), (-0.19, 0.72)], bar=[(0.23, 0.50, 0.37), (-0.23, 0.50, 0.37)], grip=0.045,
        wheel=(0.282, -0.307, 0.290, -0.288, 0.161), half=0.337, scale=(0.95, 1.08, 1.12), again=(0.24, 0.40, -0.27, -0.10, 0.16), axle=1.36,
        pivot=(-0.04, 0.25), cocked=-42, up=2, tip=(0.34, -44),
        arm=dict(at=(0.59, 0.722), long=0.80, bowl=0.70), shot=dict(at=(0.722, 0.84), size=0.17, turn=(90, 0, 0)), winch=dict(y=0.27, z=0.30, half=0.12, spike=0.13),
        faces=dict(frame=(3400, 900), wheel=(170, 60), arm=(560, 180), shot=(200, 50), winch=(330, 90), man=(1560, 480)),
    ),
}


# ---- to game size --------------------------------------------------------------------------


def of_wheel(co, how, side, axle):
    """Which points of the raw machine belong to one of its wheels."""
    inner, *ys, z, r = how
    away = np.hypot(co[:, 1] - ys[axle], co[:, 2] - z)
    return (co[:, 0] * side > inner) & (away < r * STUD)


def biggest(obj):
    """Which points belong to the biggest piece."""
    label = P.pieces(obj.data)
    return label == np.bincount(label).argmax()


def only_of(obj, keep, name):
    """A copy of `obj` with the points in `keep`."""
    out = obj.copy()
    out.data = obj.data.copy()
    out.name = name
    bpy.context.scene.collection.objects.link(out)
    out.vertex_groups.clear()
    out.vertex_groups.new(name='keep').add(np.nonzero(keep)[0].tolist(), 1, 'REPLACE')
    mask = out.modifiers.new('keep', 'MASK')
    mask.vertex_group = 'keep'
    P.only(out)
    bpy.ops.object.modifier_apply(modifier='keep')
    out.vertex_groups.clear()
    return out


def put(obj, co):
    obj.data.vertices.foreach_set('co', np.asarray(co, dtype=np.float32).ravel())
    obj.data.update()


def lower(name, body, gear):
    spec = ENGINES[name]
    P.new_scene()
    front = Matrix.Rotation(math.radians(-90), 4, 'Z')
    aside = {part: P.ASIDE + i for i, part in enumerate(PARTS)}
    raw = P.load(body, front)
    co = P.points_of(raw.data)
    wheels = [of_wheel(co, spec['wheel'], side, axle) for side in (1, -1) for axle in (0, 1)]
    highs = dict(frame=only_of(raw, ~np.any(wheels, axis=0), 'frame'), wheel=only_of(raw, wheels[0] & (co[:, 0] > spec.get('half', 0) - LAP), 'wheel'))
    bpy.data.objects.remove(raw)
    inner, y, _, z, _ = spec['wheel']
    a = P.points_of(highs['wheel'].data) - [inner, y, z]
    put(highs['wheel'], a + [aside['wheel'], 0, 0])

    raw = P.load(gear, front)
    co = P.points_of(raw.data)
    label, share = P.pieces(raw.data), co[:, 0] - co[:, 0].min()
    share /= share.max()
    middle = np.zeros(len(co))
    for one in np.unique(label):
        its = label == one
        middle[its] = (share[its].min() + share[its].max()) / 2
    for part, (low, high) in dict(arm=spec['arm']['at'], shot=spec['shot']['at'], winch=(0.85, 1)).items():
        obj = highs[part] = only_of(raw, (middle >= low) & (middle < high), part)
        a = P.points_of(obj.data)
        put(obj, (a - (a.min(0) + a.max(0)) / 2) * GRAIN[part] + [aside[part], 0, 0])
    bpy.data.objects.remove(raw)

    raw = P.load(os.path.join(P.ROOT, 'assets/source/tripo/painted', f'{spec["man"]}.glb'), Matrix.Identity(4))
    highs['man'] = only_of(raw, P.points_of(raw.data)[:, 0] < P.ASIDE - 0.5, 'man')
    bpy.data.objects.remove(raw)
    put(highs['man'], P.points_of(highs['man'].data) * GRAIN['man'] + [aside['man'], 0, 0])

    P.say('cut up')
    lows = [P.lowered(obj, *([50000] if part == 'frame' else [12000] if part != 'man' else []), spec['faces'][part][0]) for part, obj in highs.items()]
    P.only(*reversed(lows))
    bpy.ops.object.join()
    P.bake(bpy.context.view_layer.objects.active, list(highs.values()), name, shaded=[highs['man']])


# ---- putting it together --------------------------------------------------------------------


def group(obj, weights):
    """Vertex groups from {bone: weight of each point, or one for all}."""
    obj.vertex_groups.clear()
    n = len(obj.data.vertices)
    for bone, w in weights.items():
        g = obj.vertex_groups.new(name=bone)
        if np.isscalar(w):
            g.add(list(range(n)), w, 'REPLACE')
        else:
            for i in np.nonzero(w > 0.01)[0]:
                g.add([int(i)], float(w[i]), 'REPLACE')
    return obj


def copy_of(obj, matrix, rename=lambda bone: bone):
    out = obj.copy()
    out.data = obj.data.copy()
    bpy.context.scene.collection.objects.link(out)
    out.data.transform(matrix)
    if matrix.determinant() < 0:
        out.data.flip_normals()
    for g in out.vertex_groups:
        g.name = '~' + rename(g.name)
    for g in out.vertex_groups:
        g.name = g.name[1:]
    return out


def crew_of(spec):
    """The worker that the crew is made from, at the crew's height and without tools."""
    man = {k: v for k, v in P.FIGURES[spec['man']].items() if k != 'gear'}
    return {**man, 'height': spec['tall'], 'gear': {}}


def crew_bones(spec):
    """The bones of a worker for each of the crew, where he stands."""
    bones = []
    for (x, y), who in zip(spec['men'], 'ab'):
        off = Vector((x, y, 0))
        for name, head, tail, parent in P.bones_of(crew_of(spec)):
            bones.append((f'{who}_{name}', Vector(head) + off, Vector(tail) + off, 'root' if parent == 'root' else f'{who}_{parent}'))
    return bones


def jointed(man, spec):
    """Brings the worker that the crew is made from to their height and gives him the weights of his bones."""
    crew = crew_of(spec)
    put(man, P.points_of(man.data) * spec['tall'])
    bones = P.bones_of(crew)
    arm = skeleton(bones)
    order = [b[0] for b in bones] + ['root']
    P.weigh(man, arm, crew, {'root': np.zeros(len(man.data.vertices), dtype=bool)}, order)
    man.vertex_groups.remove(man.vertex_groups['root'])
    man.parent = None
    man.modifiers.clear()
    bpy.data.objects.remove(arm)


def bones_of(spec):
    y, z = spec['pivot']
    _, front, rear, _, r = spec['wheel']
    _, along, up = spec['scale']
    arm, winch = spec['arm'], spec['winch']
    bones = [
        ('base', (0, front * along, 0), (0, front * along, 0.1), 'root'),
        ('front', (0, front * along, r * up), (0, front * along, r * up + 0.1), 'base'),
        ('rear', (0, rear * along, r * up), (0, rear * along, r * up + 0.1), 'base'),
        ('arm', (0, y, z), (0, y, z + 0.1), 'base'),
    ]
    if 'tip' in spec:
        bones.append(('tip', (0, y, z + spec['tip'][0]), (0, y, z + spec['tip'][0] + 0.1), 'arm'))
    at = (0, y - spec['shot']['size'] * 0.35, z + arm['bowl'])
    bones += [
        ('shot', at, (0, at[1], at[2] + 0.1), bones[-1][0]),
        ('winch', (0, winch['y'], winch['z']), (0, winch['y'], winch['z'] + 0.1), 'base'),
    ]
    return bones + crew_bones(spec)


def assemble(spec, parts, full):
    """Every part where it belongs, as one mesh."""
    out = []
    scaled = lambda *s: Matrix.Diagonal((*s, 1))
    move = lambda *v: Matrix.Translation(v)
    inner, front, rear, axle, r = spec['wheel']
    wide, along, up = spec['scale']
    ground = axle - r
    frame = scaled(wide, along, up) @ move(0, 0, -ground)
    out.append(copy_of(parts['frame'], frame))
    y, z = spec['pivot']
    if 'again' in parts:
        a = P.points_of(parts['again'].data)
        mid = (a.min(0) + a.max(0)) / 2
        out.append(copy_of(parts['again'], move(0, y, z) @ scaled(wide * spec['axle'], along, up) @ move(*-mid)))
    halves = [Matrix.Identity(4)]
    if 'half' in spec:
        halves.append(move(2 * (spec['half'] - inner), 0, 0) @ scaled(-1, 1, 1))
    for bone, at in (('front', front), ('rear', rear)):
        for side in (1, -1):
            spun = Matrix.Rotation(0 if side > 0 else math.pi, 4, 'Z')
            for turned in halves:
                out.append(copy_of(parts['wheel'], move(side * inner * wide, at * along, r * up) @ spun @ scaled(wide, up, up) @ turned, lambda _, bone=bone: bone))
    a = P.points_of(parts['arm'].data)
    k = spec['arm']['long'] / np.ptp(a[:, 2])
    shaft = a[a[:, 2] < a[:, 2].min() + 0.5 * np.ptp(a[:, 2])]
    out.append(copy_of(parts['arm'], move(0, y, z - 0.03) @ scaled(k, k, k) @ move(-(shaft[:, 0].min() + shaft[:, 0].max()) / 2, -np.median(shaft[:, 1]), -a[:, 2].min())))
    a = P.points_of(parts['shot'].data)
    k = spec['shot']['size'] / np.ptp(a[:, 0])
    at = next(b for b in bones_of(spec) if b[0] == 'shot')[1]
    out.append(copy_of(parts['shot'], move(*at) @ turn(*spec['shot'].get('turn', (0, 0, 0))).to_matrix().to_4x4() @ scaled(k, k, k)))
    winch = spec['winch']
    a = P.points_of(parts['winch'].data)
    kx, k = winch['half'] / a[:, 0].max(), winch['spike'] / a[:, 2].max()
    out.append(copy_of(parts['winch'], move(0, winch['y'], winch['z']) @ scaled(kx, k, k)))
    out.append(copy_of(parts['spikes'], move(0, winch['y'], winch['z']) @ scaled(kx, k, k) @ Matrix.Rotation(math.pi / 2, 4, 'X')))
    for (x, y), who in zip(spec['men'], 'ab'):
        # The second one is the first one's mirror image.
        swap = {'L': 'R', 'R': 'L'} if who == 'b' else {}
        flip = -1 if who == 'b' else 1
        out.append(copy_of(parts['man'], move(x, y, 0) @ scaled(flip, 1, 1), lambda n, who=who, swap=swap: f'{who}_' + (n[:-1] + swap.get(n[-1], n[-1]) if n[-2] == '.' else n)))
    P.only(*reversed(out))
    bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = obj.data.name = 'Full' if full else 'Light'
    P.smoothed(obj.data)
    return obj


def rig(name, sheet=None):
    spec = ENGINES[name]
    P.new_scene()
    whole = P.kept(name)
    co = P.points_of(whole.data)
    parts = dict(frame=only_of(whole, co[:, 0] < P.ASIDE - 0.5, 'frame'))
    for i, part in enumerate(PARTS):
        obj = parts[part] = only_of(whole, np.abs(co[:, 0] - P.ASIDE - i) < 0.5, part)
        put(obj, (P.points_of(obj.data) - [P.ASIDE + i, 0, 0]) / GRAIN[part])
    bpy.data.objects.remove(whole)
    for part, obj in parts.items():
        if len(obj.data.polygons) > spec['faces'][part][0]:
            P.fewer(obj, spec['faces'][part][0])  # the numbers may be lowered without baking again

    parts['wheel'] = only_of(parts['wheel'], biggest(parts['wheel']), 'wheel')  # not what hung over it

    jointed(parts['man'], spec)
    for part, bone in dict(frame='base', wheel='front', shot='shot', winch='winch').items():
        group(parts[part], {bone: 1.0})
    a = P.points_of(parts['arm'].data)[:, 2]
    if 'tip' in spec:
        bend, long = spec['tip'][0], spec['arm']['long']
        much = smooth(((a - a.min()) / np.ptp(a) * long - 0.03 - bend + 0.16) / 0.32)
        group(parts['arm'], {'arm': 1 - much, 'tip': much})
    else:
        group(parts['arm'], {'arm': 1.0})

    def with_extras(parts):
        a = P.points_of(parts['winch'].data)
        parts['spikes'] = only_of(parts['winch'], np.abs(a[:, 0]) > 0.62 * a[:, 0].max(), 'spikes')
        group(parts['spikes'], {'winch': 1.0})
        if spec['again']:
            front, back, bottom, top, half = spec['again']
            bar = copy_of(parts['frame'], Matrix.Identity(4))
            bm = bmesh.new()  # a long bar has no points between its ends
            bm.from_mesh(bar.data)
            for side in (1, -1):
                bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=(side * half, 0, 0), plane_no=(side, 0, 0), clear_outer=True)
            bm.to_mesh(bar.data)
            bm.free()
            a = P.points_of(bar.data)
            parts['again'] = only_of(bar, (a[:, 1] > front) & (a[:, 1] < back) & (a[:, 2] > bottom) & (a[:, 2] < top), 'again')
            bpy.data.objects.remove(bar)
            group(parts['again'], {'base': 1.0})
        return parts

    few = {}
    for part, obj in parts.items():
        few[part] = copy_of(obj, Matrix.Identity(4))
        P.fewer(few[part], spec['faces'][part][1])
    body, light = assemble(spec, with_extras(parts), True), assemble(spec, with_extras(few), False)
    for obj in [*parts.values(), *few.values()]:
        bpy.data.objects.remove(obj)
    arm = skeleton(bones_of(spec))
    clips = clips_of(arm, spec)
    P.write(name, body, light, arm)
    if sheet:
        P.contact_sheet(arm, body, light, clips, {**spec, 'clips': 'engine'}, os.path.abspath(sheet))


# ---- how it moves ------------------------------------------------------------------------------


class Beside:
    """One of the crew's bones in the skeleton of the machine: a Poser for someone who stands at the
    origin and whose bones have no letter before their names."""

    def __init__(self, pose, who, spot):
        self.all, self.who, self.off = pose, who + '_', Vector((*spot, 0))

    def carried(self, bone):
        return self.all.carried(self.who + bone)

    def at(self, bone, point):
        return self.all.at(self.who + bone, Vector(point) + self.off) - self.off

    def turn(self, bone, *how, **more):
        self.all.turn(self.who + bone, *how, **more)

    def aim(self, bone, *how):
        self.all.aim(self.who + bone, *how)

    def limb(self, upper, lower, target, **more):
        self.all.limb(self.who + upper, self.who + lower, Vector(target) + self.off, **more)


class Man(Moves):
    def __init__(self, pose, spec, who, i):
        crew = crew_of(spec)
        super().__init__(pose.arm, crew)
        self.pose = Beside(pose, who, spec['men'][i])
        self.spot = Vector((*spec['men'][i], 0))
        self.loads = i == 0
        self.out_side = -1 if self.spot.x < 0 else 1  # the side on which he has room
        self.alone = len(spec['men']) == 1

    def hands(self, t, *keys):
        """Both hands along keys (time, function of -1 for the hand at -X or 1 that gives a spot in the world)."""
        for n, s in (('R', RIGHT), ('L', -RIGHT)):
            last = keys[0]
            to = last[1](s)
            for key in keys[1:]:
                if t <= last[0]:
                    break
                u = tween(t, (last[0], 0.0), (key[0], 1.0))
                to = last[1](s).lerp(key[1](s), u) if u < 1 else key[1](s)
                last = key
            self.pose.limb(f'arm.{n}', f'fore.{n}', to - self.spot, pole=(0.9 * s, 0.25, -0.75))

    def held(self, x, y, z):
        """A spot that goes with the chest: from the shoulder, in lengths of the arm, as `out`."""
        return lambda s: self.pose.at('torso', (Vector(self.out(x, y, z)).x * s, *Vector(self.out(x, y, z)).yz)) + self.spot


def clips_of(arm, spec):
    pose = Poser(arm)
    men = [Man(pose, spec, who, i) for i, (_, who) in enumerate(zip(spec['men'], 'ab'))]
    winch, bar, grip = spec['winch'], spec['bar'], spec['grip']
    H = spec['tall']
    radius = spec['shot']['size'] / 2
    BEGIN, PULL, AGAIN, TURNS = 0.75, 0.42, 0.18, 3  # hauling: when it begins, one pull, back to the next handspike
    DONE = BEGIN + TURNS * PULL + (TURNS - 1) * AGAIN
    AWAY, NEAR = -35, 55  # a handspike is taken where it leans away and pulled to where it leans to the crew
    APPEARS, LIFTED, LAID = DONE + 0.42, DONE + 0.74, DONE + 0.86

    def hauled(t):
        """Quarter turns of the winch so far, and how far into a pull (0 to 1) or back again (1 to 2) the hands are."""
        q = (t - BEGIN) / (PULL + AGAIN)
        if q <= 0:
            return 0.0, 0.0
        i = min(TURNS - 1, int(q))
        f = (t - BEGIN - i * (PULL + AGAIN)) / PULL
        if f <= 1:
            return i + smooth(f), smooth(f)
        return i + 1.0, 1 + min(1, (f - 1) * PULL / AGAIN) if i < TURNS - 1 else 1.0

    def machine(t):
        """The machine at t seconds after a shot."""
        cocked, up = spec['cocked'], spec['up']
        w = hauled(t)[0] / TURNS
        if t < 0.5:
            lean = tween(t, (0, cocked), (0.10, up, 'in'), (0.19, up - 13), (0.30, up), (0.38, up - 4), (0.46, up))
        else:
            lean = up + (cocked - up) * w
        pose.turn('base', tween(t, (0, 0), (0.08, 0), (0.17, 5.5, 'out'), (0.31, 0, 'in'), (0.38, 1.2, 'out'), (0.45, 0, 'in')), move=(0, tween(t, (0, 0), (0.08, 0), (0.2, -0.03), (0.6, 0)), 0))
        for axle in ('front', 'rear'):
            pose.turn(axle)
        pose.turn('arm', lean)
        if 'tip' in spec:
            bent = spec['tip'][1]
            pose.turn('tip', tween(t, (0, bent), (0.07, bent * 0.6), (0.14, 30), (0.26, -18), (0.38, 10), (0.50, -5), (0.62, 0)) if t < BEGIN else bent * w)
        pose.turn('winch', -(AWAY + 90 * hauled(t)[0]))
        if 0.02 < t < APPEARS:
            pose.size('shot', 0.001)

    def spike(m, t):
        """Where the hands are on a handspike: both on one, or one on each side."""
        f = hauled(t)[1]
        a = math.radians(AWAY + (NEAR - AWAY) * f if f <= 1 else NEAR + (AWAY - NEAR) * smooth(f - 1))
        out = winch['spike'] * (1 if f <= 1 else 1 + 0.35 * math.sin(math.pi * (f - 1)))

        def at(s):
            far = out if m.alone else out * (1.0 if s * m.out_side > 0 else 0.55)
            x = s * winch['half'] * 0.9 if m.alone else m.out_side * winch['half'] * 0.9 + 0.012 * s
            return Vector((x, winch['y'] + far * math.sin(a), winch['z'] + far * math.cos(a)))

        return at

    def attack(_, u):
        t = u * CYCLE
        machine(t)
        bowl = pose.at('shot', pose.head['shot'])
        for m in men:
            f = hauled(t)[1]
            pull = f if f <= 1 else 2 - f
            hauling = tween(t, (0.5, 0), (BEGIN, 1), (DONE, 1), (DONE + 0.25, 0))
            picks = tween(t, (DONE + 0.02, 0), (APPEARS, 1), (APPEARS + 0.05, 1), (LIFTED, 0)) if m.loads else 0
            lays = tween(t, (APPEARS + 0.05, 0), (LIFTED, 1), (LAID, 1), (CYCLE - 0.05, 0)) if m.loads else 0
            duck = tween(t, (0, 0), (0.06, 0), (0.24, 1), (0.42, 1), (BEGIN - 0.05, 0))
            s = m.out_side
            ahead = -0.13 if m.alone else -0.15
            turned = s * 42 * picks
            pose_z = -0.025 - 0.07 * duck - 0.045 * hauling * pull - 0.15 * picks
            m.pose.turn('hips', 0, 0, turned * 0.5, move=(0.02 * s * picks, 0.045 * duck + ahead * hauling + 0.03 * hauling * pull - 0.05 * lays, pose_z * m.k))
            step = (0.05 * duck + (ahead + 0.02) * hauling) / m.k
            m.leg('L', step - 0.05 * (1 + hauling))
            m.leg('R', step + 0.05 * (1 + hauling))
            lean = 7 - 16 * duck + hauling * (33 - 34 * pull) + 48 * picks + 12 * lays
            m.pose.turn('torso', lean, 0, turned * 0.5)
            m.pose.turn('head', 2 - lean * 0.7 - 10 * tween(t, (0.3, 0), (0.5, 1), (0.7, 0)), 0, 0)
            ready, face = m.held(0.18, -0.42, -0.62), m.held(-0.42, -0.62, 0.28)
            on_spike = spike(m, t)
            keys = [(0.06, ready), (0.24, face), (0.42, face), (BEGIN, on_spike), (DONE, on_spike)]
            if m.loads:
                ground = Vector((m.spot.x + s * 0.21, m.spot.y - 0.10, radius * 0.95))
                chest = m.spot + Vector((s * 0.05, -0.20, 0.72 * H))
                stone = Vector(tween(t, (APPEARS + 0.05, tuple(ground)), (APPEARS + 0.17, tuple(ground.lerp(chest, 0.6) + Vector((s * 0.03, 0, 0)))), (LIFTED, tuple(bowl + Vector((0, 0, 0.07)))), (LAID, tuple(bowl))))
                if APPEARS <= t < LAID:
                    pose.moved['shot'] = Matrix.Translation(stone - pose.head['shot'])
                    pose.size('shot', tween(t, (APPEARS, 0.01), (APPEARS + 0.06, 1)))
                around = lambda s: stone + Vector((s * radius * 0.95, 0.02, -0.01))
                keys += [(APPEARS, around), (LAID, around), (CYCLE - 0.05, ready)]
            else:
                keys += [(DONE + 0.3, ready)]
            m.hands(t, *keys)

    def idle(_, u):
        machine(CYCLE)
        for i, m in enumerate(men):
            m.stand((u + 0.37 * i) % 1)
            x, y, z = bar[i]
            rest = lambda s: Vector((x + s * grip, y, z + 0.02))
            free = m.held(0.18, -0.30, -0.72)
            m.hands(0, (0, lambda s: rest(s) if s * m.out_side < 0 or m.alone else free(s)))

    def walk(_, u):
        machine(CYCLE)
        for i, m in enumerate(men):
            m.stride((u + 0.42 * i) % 1, lean=24, sway=0.35)
            x, y, z = bar[i]
            m.hands(0, (0, lambda s: Vector((x + s * grip, y, z + 0.015))))

    clips = {'Idle': (2.8, idle), 'Walk': (1.0, walk), 'Attack': (CYCLE, attack)}
    out = {name: pose.clip(name, seconds, fn) for name, (seconds, fn) in clips.items()}
    pose.relax()
    P.say('a round of Walk is', round(4 * men[0].step * men[0].k, 3), 'tiles')
    return out


def main():
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    if len(args) < 2 or args[0] not in ('lower', 'rig') or args[1] not in ENGINES:
        raise SystemExit(__doc__)
    if args[0] == 'lower':
        lower(args[1], *args[2:4])
    else:
        rig(args[1], args[args.index('--sheet') + 1] if '--sheet' in args else None)


if __name__ == '__main__':
    main()
