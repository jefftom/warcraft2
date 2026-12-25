"""Painted powder carriers: something that goes off, and someone who would rather not be there.

    python tools/blender/painted_powder.py lower human_barrow gear.glb barrow.glb
    python tools/blender/painted_powder.py lower orc_barrow gear.glb
    python tools/blender/painted_powder.py rig human_barrow [--sheet out.png]

As painted_engines.py, whose tools it uses, does for siege engines. `lower` takes the load and the fuse from
one model that all three sides share, the barrow or the cart (without its wheels) from a second one, a wheel
from a siege engine and the carrier from a worker, both painted already, and bakes all that on one
texture. `rig` puts it together.

The bones of the machine are `base` (the barrow, which turns about its axle), `wheel` (which the game turns; the
orcs' whole keg is one), `load`, `fuse` and `tip`, where it burns or where spores come out; those of the carrier are a
worker's with `a_` before the name. The clips are Idle, Walk and Run, the last few steps.
"""
import math
import os
import sys

import bpy  # isort: skip
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import painted as P  # noqa: E402
import painted_engines as E  # noqa: E402
from kit import Poser, skeleton, tween, wave  # noqa: E402
from painted_moves import RIGHT  # noqa: E402

PARTS = ('wheel', 'load', 'fuse', 'man')  # beside the frame in the file, a unit apart
DOWN = 0.42  # the share of a round of Run that a foot is on the ground
GRAIN = dict(wheel=1.0, load=1.9, fuse=1.3, man=0.85)  # their size there: how much of the texture they get

# In tiles, on the ground, facing -Y; `load` and `fuse`: where they are in the shared model (left to right, 0 to 1).
#   man      the worker, `tall`: how high he is here, `men`: where he stands, `grip`: his hands on the barrow at +-x
#   frame    `scale` (to the side, along, up) from the raw model, which is one unit long, `axle`: (y, z) of it there,
#            `legs`: behind this y and below this height there they are made longer, down to the ground
#   wheel    of which engine, its radius there and `r` here, `wide`: how thick, `at`: how far to the side (0: one in the
#            middle), `half`: where the wheel in the file, which is only the outer half of one, is mirrored
#   load     `size`: (across, high), `spot`: where its foot is, `lean`: degrees that it leans back
#   fuse     how `long`, `spot`: where it starts, `out`: how far (degrees) it leans to the side there, and at its tip
#   lift     degrees that the barrow is tipped to be pushed
#   faces    triangles of the parts in the detailed mesh and in the light one
CARRIERS = {
    'human_barrow': dict(
        man='human_peasant', tall=0.82, men=[(0.0, 0.53)], grip=(0.22, 0.41, 0.355),
        frame=dict(scale=(1.02, 0.92, 1.0), axle=(-0.464, -0.086), legs=(0.1, -0.03)),
        wheel=dict(of='human_catapult', radius=0.147, r=0.155, wide=0.10, at=0),
        load=dict(at=(0, 0.13), size=(0.33, 0.43), spot=(0, -0.05, 0.285), lean=-3), fuse=dict(at=(0.9, 1), long=0.18, spot=(0, -0.08, 0.70), out=(0, 0)), lift=8,
        faces=dict(frame=(3000, 760), wheel=(370, 160), load=(1500, 360), fuse=(330, 90), man=(4200, 1250)),
    ),
    'orc_barrow': dict(
        man='orc_peon', tall=0.86, men=[(0.0, 0.33)],
        load=dict(at=(0.13, 0.52), size=(0.60, 0.53), spot=(0, -0.26)), fuse=dict(at=(0.9, 1), long=0.36, out=(80, -8)),
        faces=dict(load=(2600, 700), fuse=(420, 110), man=(5200, 1650)),
    ),
    'elf_barrow': dict(
        man='elf_forager', tall=0.82, men=[(0.0, 0.62)], grip=(0.22, 0.44, 0.335),
        frame=dict(scale=(0.82, 0.95, 0.95), axle=(-0.05, -0.12), legs=(0.12, -0.02)),
        wheel=dict(of='elf_catapult', radius=0.161, r=0.165, wide=0.09, at=0.262, half=0.055),
        load=dict(at=(0.52, 0.86), size=(0.46, 0.42), spot=(0, -0.05, 0.295), lean=0), lift=6,
        faces=dict(frame=(4300, 1050), wheel=(170, 60), load=(1300, 380), man=(3900, 1200)),
    ),
}


# ---- to game size --------------------------------------------------------------------------


def lower(name, gear, frame=None):
    spec = CARRIERS[name]
    P.new_scene()
    front = Matrix.Rotation(math.radians(-90), 4, 'Z')
    aside = {part: P.ASIDE + i for i, part in enumerate(PARTS)}
    highs = {}
    if frame:
        highs['frame'] = P.load(frame, front)

    raw = P.load(gear, front)
    co = P.points_of(raw.data)
    label, share = P.pieces(raw.data), co[:, 0] - co[:, 0].min()
    share /= share.max()
    middle = np.zeros(len(co))
    for one in np.unique(label):
        its = label == one
        middle[its] = (share[its].min() + share[its].max()) / 2
    for part in ('load', 'fuse'):
        if part in spec:
            low, high = spec[part]['at']
            obj = highs[part] = E.only_of(raw, (middle >= low) & (middle <= high), part)
            a = P.points_of(obj.data)
            E.put(obj, (a - (a.min(0) + a.max(0)) / 2) * GRAIN[part] + [aside[part], 0, 0])
    bpy.data.objects.remove(raw)

    def painted(file, part, keep):
        """A part of something painted already."""
        raw = P.load(os.path.join(P.ROOT, 'assets/source/tripo/painted', f'{file}.glb'), Matrix.Identity(4))
        obj = highs[part] = E.only_of(raw, keep(P.points_of(raw.data)[:, 0] - P.ASIDE), part)
        bpy.data.objects.remove(raw)
        return obj

    if 'wheel' in spec:
        obj = painted(spec['wheel']['of'], 'wheel', lambda x: np.abs(x) < 0.5)
        E.put(obj, (P.points_of(obj.data) - [P.ASIDE, 0, 0]) * GRAIN['wheel'] + [aside['wheel'], 0, 0])
    obj = painted(spec['man'], 'man', lambda x: x < -0.5)
    E.put(obj, P.points_of(obj.data) * GRAIN['man'] + [aside['man'], 0, 0])

    P.say('cut up')
    steps = dict(frame=[60000], load=[12000], fuse=[6000])
    lows = [P.lowered(obj, *steps.get(part, []), spec['faces'][part][0]) for part, obj in highs.items()]
    P.only(*reversed(lows))
    bpy.ops.object.join()
    P.bake(bpy.context.view_layer.objects.active, list(highs.values()), name, shaded=[highs[p] for p in ('wheel', 'man') if p in highs])


# ---- putting it together --------------------------------------------------------------------


def bent(a, long, out):
    """The points of a fuse, which stands upright, along a line that leans `out[0]` degrees to the side at its
    foot and `out[1]` at its tip."""
    z = (a[:, 2] - a[:, 2].min()) / np.ptp(a[:, 2])
    side = (a[:, 0] - np.median(a[z < 0.15, 0])) * long / np.ptp(a[:, 2])
    deep = (a[:, 1] - np.median(a[z < 0.15, 1])) * long / np.ptp(a[:, 2])
    n = 60
    lean = np.radians(out[0] + (out[1] - out[0]) * E.smooth(np.linspace(0, 1, n + 1) / 0.8))
    x = np.concatenate([[0], np.cumsum(np.sin(lean[:-1]))]) * long / n
    up = np.concatenate([[0], np.cumsum(np.cos(lean[:-1]))]) * long / n
    s = np.linspace(0, 1, n + 1)
    turned = np.interp(z, s, lean)
    put = np.stack([np.interp(z, s, x) + side * np.cos(turned), deep, np.interp(z, s, up) - side * np.sin(turned)], 1)
    return put, put[z > 0.96].mean(0)


def assemble(spec, parts, full):
    """Every part where it belongs, as one mesh; and the joints of the machine."""
    out, joints = [], {}
    scaled = lambda *s: Matrix.Diagonal((*s, 1))
    move = lambda *v: Matrix.Translation(v)
    turned = lambda d, axis: Matrix.Rotation(math.radians(d), 4, axis)

    if 'frame' in parts:
        how, wheel = spec['frame'], spec['wheel']
        (wide, along, up), (y, z) = how['scale'], how['axle']
        frame = E.copy_of(parts['frame'], Matrix.Identity(4))
        a = P.points_of(frame.data).astype(np.float64)
        # The axle comes as high as the wheels are, and the legs grow to reach the ground.
        behind, below = how['legs']
        ground = z - wheel['r'] / up
        leg = (a[:, 1] > behind) & (a[:, 2] < below)
        a[leg, 2] = below + (a[leg, 2] - below) * (below - ground) / (below - a[leg, 2].min())
        E.put(frame, (a - [0, 0, ground]) * [wide, along, up])
        out.append(E.group(frame, {'base': 1.0}))
        axle = (0, y * along, wheel['r'])
        joints.update(base=axle, wheel=axle)
        a = P.points_of(parts['wheel'].data)
        k, middle = wheel['r'] / wheel['radius'], wheel.get('half', (a[:, 0].min() + a[:, 0].max()) / 2)
        flat = scaled(wheel['wide'] / 2 / (a[:, 0].max() - middle), k, k) @ move(-middle, 0, 0)
        for side in (1, -1) if wheel['at'] else (1,):
            for half in (1, -1) if 'half' in wheel else (1,):
                place = move(side * wheel['at'], axle[1], axle[2]) @ turned(0 if side > 0 else 180, 'Z') @ scaled(half, 1, 1) @ flat
                out.append(E.group(E.copy_of(parts['wheel'], place), {'wheel': 1.0}))
        if not wheel['at']:  # an axle through the fork
            bpy.ops.mesh.primitive_cylinder_add(vertices=10 if full else 6, radius=0.021, depth=0.27)
            bar = bpy.context.view_layer.objects.active
            bar.data.transform(move(*axle) @ turned(90, 'Y'))
            iron_like(bar, out[-1])
            out.append(E.group(bar, {'base': 1.0}))

    a = P.points_of(parts['load'].data)
    across, high = spec['load']['size']
    if 'frame' in parts:
        k, kz = across / np.ptp(a[:, 0]), high / np.ptp(a[:, 2])
        spot = Vector(spec['load']['spot'])
        place = move(*spot) @ turned(spec['load']['lean'], 'X') @ scaled(k, k, kz) @ move(-(a[:, 0].min() + a[:, 0].max()) / 2, -mid_y(a), -a[:, 2].min())
        joints['load'] = tuple(spot)
        out.append(E.group(E.copy_of(parts['load'], place), {'load': 1.0}))
        joints['tip'] = tuple(place @ Vector((*np.array([(a[:, 0].min() + a[:, 0].max()) / 2, mid_y(a)]), a[:, 2].max())))
    else:
        r = np.percentile(np.hypot(a[:, 1], a[:, 2]), 97)
        k = high / 2 / r
        _, y = spec['load']['spot']
        joints['base'] = joints['wheel'] = (0, y, high / 2)
        out.append(E.group(E.copy_of(parts['load'], move(*joints['wheel']) @ scaled(across / np.ptp(a[:, 0]), k, k)), {'wheel': 1.0}))

    if 'fuse' in parts:
        how = spec['fuse']
        spot = np.array(how.get('spot') or (across / 2 - 0.012, joints['wheel'][1], joints['wheel'][2]))
        fuse = E.copy_of(parts['fuse'], Matrix.Identity(4))
        put, tip = bent(P.points_of(fuse.data), how['long'], how['out'])
        E.put(fuse, put + spot)
        out.append(E.group(fuse, {'fuse': 1.0}))
        joints.update(fuse=tuple(spot), tip=tuple(tip + spot))

    x, y = spec['men'][0]
    out.append(E.copy_of(parts['man'], move(x, y, 0), lambda n: f'a_{n}'))
    P.only(*reversed(out))
    bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = obj.data.name = 'Full' if full else 'Light'
    P.smoothed(obj.data)
    return obj, joints


def mid_y(a):
    """The middle of something round, whatever is tied on in front."""
    top = a[a[:, 2] > a[:, 2].min() + 0.75 * np.ptp(a[:, 2])]
    return (top[:, 1].min() + top[:, 1].max()) / 2


def iron_like(bar, other):
    """Gives a plain part one color out of the texture: the iron on `other`, which is dark and gray."""
    image = next(n.image for n in other.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE')
    a = P.pixels(image).reshape(image.size[1], image.size[0], 4)
    uv = np.empty(len(other.data.loops) * 2, dtype=np.float32)
    other.data.uv_layers.active.data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    seen = a[np.clip((uv[:, 1] * image.size[1]).astype(int), 0, image.size[1] - 1), np.clip((uv[:, 0] * image.size[0]).astype(int), 0, image.size[0] - 1), :3]
    best = uv[np.argsort(seen.max(1) + 2 * np.ptp(seen, 1))[len(uv) // 12]]
    bar.data.materials.clear()
    bar.data.materials.append(other.data.materials[0])
    layer = bar.data.uv_layers.active or bar.data.uv_layers.new()
    layer.name = other.data.uv_layers.active.name
    layer.data.foreach_set('uv', np.tile(best, len(bar.data.loops)))


def bones_of(spec, joints):
    parents = dict(base='root', wheel='base', load='base', fuse='load' if 'load' in joints else 'base', tip='fuse' if 'fuse' in joints else 'load')
    bones = [(name, joints[name], (*joints[name][:2], joints[name][2] + 0.1), parent) for name, parent in parents.items() if name in joints]
    return bones + E.crew_bones(spec)


def rig(name, sheet=None):
    spec = CARRIERS[name]
    P.new_scene()
    whole = P.kept(name)
    co = P.points_of(whole.data)
    parts = {}
    if 'frame' in spec:
        parts['frame'] = E.only_of(whole, co[:, 0] < P.ASIDE - 0.5, 'frame')
    for i, part in enumerate(PARTS):
        where = np.abs(co[:, 0] - P.ASIDE - i) < 0.5
        if where.any():
            obj = parts[part] = E.only_of(whole, where, part)
            E.put(obj, (P.points_of(obj.data) - [P.ASIDE + i, 0, 0]) / GRAIN[part])
    bpy.data.objects.remove(whole)
    for part, obj in parts.items():
        if len(obj.data.polygons) > spec['faces'][part][0]:
            P.fewer(obj, spec['faces'][part][0])  # the numbers may be lowered without baking again
    if 'wheel' in parts:
        rough = parts['wheel']
        parts['wheel'] = E.only_of(rough, E.biggest(rough), 'wheel')
        bpy.data.objects.remove(rough)
    E.jointed(parts['man'], spec)

    few = {}
    for part, obj in parts.items():
        few[part] = E.copy_of(obj, Matrix.Identity(4))
        P.fewer(few[part], spec['faces'][part][1])
    (body, joints), (light, _) = assemble(spec, parts, True), assemble(spec, few, False)
    for obj in [*parts.values(), *few.values()]:
        bpy.data.objects.remove(obj)
    arm = skeleton(bones_of(spec, joints))
    clips = clips_of(arm, spec, joints)
    P.write(name, body, light, arm)
    if sheet:
        P.contact_sheet(arm, body, light, clips, {**spec, 'clips': 'powder'}, os.path.abspath(sheet))


# ---- how it moves ------------------------------------------------------------------------------


class Carrier(E.Man):
    def leg_at(self, n, dy=0.0, dz=0.0, pitch=0.0, knee=0.25):
        """As leg(), with a knee that can be turned in."""
        s = RIGHT if n == 'R' else -RIGHT
        ankle = Vector((self.P['ankle'].x * s, self.P['ankle'].y + dy * self.k, self.P['ankle'].z + dz * self.k))
        self.pose.limb(f'leg.{n}', f'shin.{n}', ankle, pole=(s * knee, -1, 0), rest_pole=(0, -1, 0))
        self.aim(f'foot.{n}', (pitch, 0, 0))

    def dash(self, u, step, lean):
        """Two long steps, with both feet off the ground between them."""
        k = self.k
        c, s = math.cos(2 * math.pi * u), math.sin(2 * math.pi * u)
        self.turn('hips', 0, 3 * s, -8 * c, move=(0, 0, (-0.055 + 0.03 * math.cos(4 * math.pi * u + 2.6)) * k))
        for n, q in (('L', u), ('R', (u + 0.5) % 1)):
            if q < DOWN:
                t = q / DOWN
                self.leg(n, -step + 2 * step * t, max(0, t - 0.7) * 0.2, tween(t, (0, -10), (0.2, 0), (0.6, 0), (1, 42)))
            else:
                t = (q - DOWN) / (1 - DOWN)
                self.leg(n, step - 2 * step * E.smooth(t), 0.06 * (1 - t) + 0.14 * math.sin(math.pi * t), tween(t, (0, 42), (0.45, 30), (1, -10)))
        self.turn('torso', lean, -2 * s, 6 * c)
        self.turn('head', 4 - lean * 0.8, 0, -4 * c)

    def on(self, spot):
        """Both hands where `spot` (of -1 or 1, for the hand at -X or +X) says."""
        self.hands(0, (0, spot))


def clips_of(arm, spec, joints):
    pose = Poser(arm)
    m = Carrier(pose, spec, 'a', 0)
    run_step = m.step * 1.4
    far = dict(walk=4 * m.step * m.k, run=2 * run_step * m.k / DOWN)  # tiles in a round

    if 'frame' in spec:
        gx, gy, gz = spec['grip']
        lift = spec['lift']
        elf = spec['man'].startswith('elf')

        def cart(tip, up=0.0, side=0.0):
            pose.turn('base', tip, side, 0, move=(0, 0, up))
            pose.turn('wheel')

        handle = lambda s: pose.at('base', (gx * s, gy, gz))

        def load(u, breath, quiver, tilt):
            """A keg shakes on its boards; a puffball breathes and quivers."""
            pose.turn('load', tilt * wave(2 * u, 0.1), tilt * wave(u), 0)
            if elf:
                b, q = breath * wave(u), quiver * wave(9 * u)
                pose.size('load', (1 + b + q, 1 + b - 1.4 * q, 1 + b + q))
            else:
                pose.turn('fuse', 4 * quiver * wave(5 * u), 6 * quiver * wave(3 * u), 0)
            pose.turn('tip')

        def shaking(u, much):
            """Knees that knock."""
            for n, dy in (('L', -0.04), ('R', 0.05)):
                m.leg_at(n, dy, 0, 0, 0.05 + much * wave(14 * u, 0.0 if n == 'L' else 0.5))

        def idle(_, u):
            cart(0)
            load(u, 0.025, 0.006 if elf else 0.4, 0.5)
            b = wave(u, 0.25)
            if elf:
                # As far from it as her arm is long, and a hand before her nose.
                m.turn('hips', 0, 0, 0, move=(0, 0.03, -0.02 * m.k + 0.004 * b))
                shaking(u, 0.05)
                away = tween(u, (0, 1), (0.36, 1), (0.46, 0.15), (0.6, 0.15), (0.72, 1), (1, 1))
                m.turn('torso', -9 + 1.5 * b, 0, -10 * away)
                m.turn('head', -3 - 6 * away, 6 * away, -46 * away)
                fan = 0.075 * wave(10 * u) * away
                free = m.held(-0.20 + fan, -0.72, 0.30)
                m.on(lambda s: free(s) if s == RIGHT else handle(s))
            else:
                near = tween(u, (0, 1), (0.34, 1), (0.44, 0), (0.80, 0), (0.92, 1), (1, 1))  # his eye on the fuse, then away
                wipes = tween(u, (0.46, 0), (0.53, 1), (0.70, 1), (0.77, 0))
                m.turn('hips', 0, 0, 0, move=(0.005 * wave(3 * u), 0.02 - 0.03 * near, (-0.045 + 0.004 * b) * m.k))
                shaking(u, 0.45)
                m.turn('torso', 3 + 17 * near + 1.5 * b, 0, -8 * (1 - near))
                m.turn('head', 2 - 14 * near, 4 * (1 - near), -30 * (1 - near) + 3 * wave(12 * u) * near)
                brow = m.held(-0.30 + 0.16 * wave(4 * u), -0.56, 0.52)
                m.on(lambda s: handle(s).lerp(brow(s), wipes) if s == RIGHT else handle(s))

        def walk(_, u):
            jolt = wave(2 * u, 0.1)
            cart(lift + 1.2 * jolt, 0.004 + 0.004 * jolt, 1.6 * wave(u))
            load(u, 0.02, 0.012 if elf else 0.7, 1.6)
            m.stride(u, lean=2 if elf else 15, sway=0.3)
            if elf:
                m.turn('head', -4, 4, -34 + 6 * wave(u))
            m.on(handle)

        def run(_, u):
            jolt = wave(2 * u, 0.1)
            cart(lift + 3 + 2.4 * jolt, 0.008 + 0.008 * wave(3 * u), 3 * wave(u))
            load(u, 0.03, 0.035 if elf else 1.2, 3)
            m.dash(u, run_step, 26 if elf else 34)
            m.on(handle)
    else:
        _, y, r = joints['wheel']
        x = 0.15

        def keg(yaw=0.0, up=0.0, swing=0.0):
            pose.turn('base', 0, 0, yaw, move=(0, 0, up))
            pose.turn('wheel')
            pose.turn('fuse', swing, 0, 0)
            pose.turn('tip')

        def rides(a, off=0.03):
            """A spot on the keg, `a` degrees up from its back."""
            a = math.radians(a)
            return lambda s: Vector((x * s, y + (r + off) * math.cos(a), r + (r + off) * math.sin(a)))

        def over(u, way, hold):
            """Hand over hand: each palm goes with the wood from the back up over the top for the share `hold` of a
            round, in which the keg comes `way`, then back for more."""
            goes = math.degrees(way * hold / r)
            low = 50 - goes / 2

            def spot(s):
                q = (u + (0 if s < 0 else 0.5)) % 1
                if q < hold:
                    return rides(low + goes * q / hold)(s)
                t = (q - hold) / (1 - hold)
                return rides(low + goes * (1 - E.smooth(t)), 0.03 + 0.10 * math.sin(math.pi * t))(s)

            return spot

        def idle(_, u):
            keg(0, 0, 3 * wave(u))
            b = wave(u, 0.25)
            m.turn('hips', 0, 0, 4, move=(0.01, 0, (-0.04 + 0.004 * b) * m.k))
            m.leg('L', -0.07)
            m.leg('R', 0.09, yaw=-14)
            m.turn('torso', 24 + 1.5 * b, 0, 4)
            looks = tween(u, (0, 0), (0.1, 1), (0.42, 1), (0.52, 0), (1, 0))  # at his fuse, which is to his left
            m.turn('head', -20 + 6 * looks, -6 * looks, 48 * looks)
            pat = max(0.0, wave(5 * u)) * (0.56 < u < 0.96)  # a good keg
            m.on(lambda s: rides(66 if s == RIGHT else 58, 0.03 + (0.10 * pat if s == RIGHT else 0))(s))

        def walk(_, u):
            keg(2 * wave(u), 0.004 + 0.004 * wave(3 * u), 7 * wave(u, 0.2))
            m.stride(u, lean=30, sway=0.4)
            m.turn('head', -26, 0, 0)
            m.on(over(u, far['walk'], 0.5))

        def run(_, u):
            keg(3.5 * wave(u), 0.010 + 0.010 * wave(3 * u), 13 * wave(u, 0.2))
            m.dash(u, run_step, 38)
            m.on(over(u, far['run'], DOWN))

    clips = {'Idle': (3.2, idle), 'Walk': (1.0, walk), 'Run': (1.0, run)}
    out = {name: pose.clip(name, seconds, fn) for name, (seconds, fn) in clips.items()}
    pose.relax()
    P.say('a round of Walk is', round(far['walk'], 3), 'tiles, one of Run', round(far['run'], 3))
    return out


def main():
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    if len(args) < 2 or args[0] not in ('lower', 'rig') or args[1] not in CARRIERS:
        raise SystemExit(__doc__)
    if args[0] == 'lower':
        lower(args[1], *args[2:4])
    else:
        rig(args[1], args[args.index('--sheet') + 1] if '--sheet' in args else None)


if __name__ == '__main__':
    main()
