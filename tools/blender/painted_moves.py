"""How the painted figures move: the clips that painted.py puts into their files.

Every figure has Idle, Walk and Attack, and casters have Cast, for a spell. The game shows the first 36% of Attack while a
blow (or a shot) comes due and the rest once it has been struck, so whatever is let go
leaves the hand right after that. Workers also have Work, one swing of a tool in 0.55
seconds that lands at its end, and Haul and Load: walking and standing with something
heavy on the shoulder. Which tool or load is seen is up to the game; what comes and goes
within a clip (arrows, throwing axes) shrinks to nothing here.
"""
import math

import bpy  # noqa: F401  isort: skip
from mathutils import Matrix, Vector

from kit import Poser, tween, turn, wave

RIGHT = -1  # a figure that faces -Y has its right hand at -X
LET_GO = (0.376, 0.41)  # the part of Attack in which what flies off leaves the hand
IN_RIGHT_HAND = ('weapon', 'pick')
FORWARD = (90, 0, 0)  # how something in the right hand lies in the rest pose


def side(v, s):
    return (v[0] * s, v[1], v[2])


class Moves:
    """Poses for a figure, drawn for a right hand at +X: what leans or turns to a side is mirrored here."""

    def __init__(self, arm, spec):
        self.pose = Poser(arm)
        self.gear = spec['gear']
        self.H = spec['height']
        self.P = {k: Vector(spec[k]) * self.H for k in ('shoulder', 'elbow', 'fist', 'ankle') if k in spec}
        self.k = self.H / 1.1  # the clips were drawn at this height
        self.step = spec.get('step', 0.187)
        self.cape = spec.get('cape')
        self.lines = spec.get('lines')
        self.reach = (self.P['shoulder'] - self.P['elbow']).length + (self.P['elbow'] - self.P['fist']).length

    def out(self, x, y, z):
        """A spot for a hand: from the shoulder, in lengths of the arm. x goes away from the body, y back, z up."""
        return tuple(self.P['shoulder'] + Vector((x, y, z)) * self.reach)

    def turn(self, bone, rx, ry, rz, move=(0, 0, 0)):
        self.pose.turn(bone, rx, ry * RIGHT, rz * RIGHT, move=side(move, RIGHT))

    def aim(self, bone, to, rest=(0, 0, 0)):
        self.pose.aim(bone, (to[0], to[1] * RIGHT, to[2] * RIGHT), rest)

    def hold(self, rx, ry, rz):
        """Turns whatever is in the right hand: upright at (0, 0, 0), pointing forward at (90, 0, 0)."""
        for part in IN_RIGHT_HAND:
            if part in self.gear:
                self.aim(part, (rx, ry, rz), FORWARD)

    def leg(self, n, dy=0.0, dz=0.0, pitch=0.0, yaw=0.0):
        s = RIGHT if n == 'R' else -RIGHT
        ankle = Vector(side(self.P['ankle'], s)) + Vector((0, dy * self.k, dz * self.k))
        self.pose.limb(f'leg.{n}', f'shin.{n}', ankle, pole=(s * 0.25, -1, 0), rest_pole=(0, -1, 0))
        self.aim(f'foot.{n}', (pitch, 0, yaw))

    def hand(self, n, x, y, z):
        s = RIGHT if n == 'R' else -RIGHT
        self.pose.limb(f'arm.{n}', f'fore.{n}', self.pose.at('torso', (x * s, y, z)), pole=(0.6 * s, 0.8, -0.2))

    def drape(self, back, hem, sway=0.0):
        """A cape swings back from the shoulders, or a coat from the hips; it never swings into the back."""
        up = self.pose.carried(self.cape['on']).to_3x3() @ Vector((0, 0, 1))
        lean = math.degrees(math.atan2(-up.y, up.z))
        flow = self.cape.get('flow', 1.0)
        self.turn('cape', back * flow + max(0.0, -lean), 0, sway * flow)
        self.turn('hem', hem * flow, 0, sway * flow * 0.7)

    def draped(self, name, clip):
        """The clip with the cape in it, if there is one."""
        def swing(pose, u):
            clip(pose, u)
            if name == 'Idle':
                self.drape(1.5 + 1.2 * wave(u), 1 + 1.5 * wave(u, -0.15), 1.5 * wave(u, 0.3))
            elif name == 'Walk':
                self.drape(15 + 2.5 * math.cos(4 * math.pi * u), 8 + 5 * math.cos(4 * math.pi * u - 1.3), 3 * wave(u))
            elif name == 'Cast':
                self.drape(tween(u, (0, 2), (0.3, 12), (0.7, 9), (1, 2)), tween(u, (0, 1), (0.35, 12), (0.7, 6), (1, 1)))
            else:
                self.drape(
                    tween(u, (0, 2), (0.34, 1), (0.5, 11), (0.64, 16), (0.82, 6), (1, 2)),
                    tween(u, (0, 1), (0.36, 0), (0.54, 8), (0.68, 15), (0.88, 3), (1, 1)),
                    tween(u, (0, 0), (0.34, 5), (0.56, -7), (0.75, -4), (1, 0)))

        return swing if self.cape else clip

    # ---- whole bodies, but for the arms ----

    def stand(self, u, lean=7):
        """At ease. Returns two slow waves for the arms to go by."""
        s, b = wave(u), wave(u, 0.25)
        self.turn('hips', 0, 0, 3 * s, move=(0.008 * s, 0, (-0.022 + 0.006 * b) * self.k))
        self.leg('L', -0.02)
        self.leg('R', 0.02)
        self.turn('torso', lean + 1.5 * b, 0, 3 * s)
        self.turn('head', 2 - lean - b, 0, -6 * s + 7 * wave(u, 0.6))
        return s, b

    def stride(self, u, lean=10, sway=1.0):
        """Two steps. Returns the cosine and the sine of the round."""
        k = self.k
        c, s = math.cos(2 * math.pi * u), math.sin(2 * math.pi * u)
        self.turn('hips', 0, 3 * s, -9 * c, move=(0.018 * s * k, 0, (-0.035 + 0.014 * math.cos(4 * math.pi * u + math.pi)) * k))
        step = self.step
        for n, q in (('L', u), ('R', (u + 0.5) % 1)):
            # First half: the foot stands and slides back; second half: it swings forward.
            if q < 0.5:
                t = q * 2
                self.leg(n, -step + 2 * step * t, max(0, t - 0.75) * 0.14, tween(t, (0, -16), (0.2, 0), (0.7, 0), (1, 32)))
            else:
                t = q * 2 - 1
                self.leg(n, step - 2 * step * t, 0.035 * (1 - t) + 0.075 * math.sin(math.pi * t), tween(t, (0, 32), (0.45, 18), (1, -16)))
        self.turn('torso', lean, -2 * s, 14 * c * sway)
        self.turn('head', 2 - lean, 0, -6 * c * sway)
        return c, s


def fighter_clips(m, held):
    """For a stocky fighter with a weapon in the right hand, carried as `held` says, and
    maybe a shield on the other arm."""
    shield = 'shield' in m.gear
    out, turn, hand, leg, k = m.out, m.turn, m.hand, m.leg, m.k
    ready = out(0.43, -0.40, -0.36)
    loose = out(0.15, -0.52, -0.38) if shield else out(0.34, -0.19, -0.52)
    guard = out(-0.22, -0.82, -0.14)  # the shield arm in a fight

    def cover(rx, ry, rz):
        if shield:
            m.aim('shield', (rx, ry, rz))

    def idle(_, u):
        s, b = m.stand(u)
        hand('R', ready[0], ready[1] + 0.006 * s, ready[2] + 0.012 * b)
        m.hold(held[0] + 2 * s, held[1] - 3 * b, held[2])
        hand('L', loose[0], loose[1] + 0.01 * s, loose[2] + 0.01 * b)
        cover(-4 + b, 0, -22 + 3 * s)

    def walk(_, u):
        c, s = m.stride(u)
        hand('R', ready[0], ready[1] + (0.02 + 0.06 * c) * k, ready[2] + 0.02 * abs(s) * k)
        m.hold(held[0] + 2, held[1] - 6 + 7 * c, held[2])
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
        m.hold(*tween(
            u, (0, held), (0.2, (-20, 0, 25)), (0.36, (-48, 0, 0), 'out'), (0.45, (25, 0, 0), 'in'),
            (0.54, (112, 0, 0), 'line'), (0.68, (116, 0, 0)), (1, held)))
        if shield:
            hand('L', *tween(u, (0, loose), (0.2, guard), (0.36, guard), (0.54, out(0.31, -0.52, -0.18)), (0.7, out(0.31, -0.52, -0.22)), (1, loose)))
            return cover(*tween(u, (0, (-4, 0, -22)), (0.2, (-6, 0, -6)), (0.36, (-8, 0, -4)), (0.54, (0, 0, -40)), (0.7, (0, 0, -42)), (1, (-4, 0, -22))))
        hand('L', *tween(
            u, (0, loose), (0.36, out(0.31, -0.61, -0.06)), (0.54, out(0.45, 0.09, -0.34)),
            (0.7, out(0.45, 0.06, -0.36)), (1, loose)))

    return {'Idle': (2.4, idle), 'Walk': (0.95, walk), 'Attack': (0.8, attack)}


def spear_clips(m):
    """For a spear in the right hand and a shield on the other arm: she thrusts."""
    out, turn, hand, leg, k = m.out, m.turn, m.hand, m.leg, m.k
    beside = out(0.42, -0.34, -0.60)
    low, back, far = out(0.34, 0.12, -0.50), out(0.36, 0.50, -0.30), out(-0.10, -0.94, -0.06)
    loose, guard = out(0.15, -0.52, -0.38), out(-0.16, -0.80, -0.16)  # the arm with the shield

    def cover(rx, ry, rz):
        m.aim('shield', (rx, ry, rz))

    def idle(_, u):
        s, b = m.stand(u, lean=4)
        hand('R', beside[0], beside[1] + 0.004 * s, beside[2] + 0.008 * b)
        m.hold(4 + s, -3 - b, 0)
        hand('L', loose[0], loose[1] + 0.01 * s, loose[2] + 0.01 * b)
        cover(-4 + b, 0, -22 + 3 * s)

    def walk(_, u):
        c, s = m.stride(u, lean=9)
        hand('R', beside[0], beside[1] + (0.02 + 0.06 * c) * k, beside[2] + (0.05 + 0.02 * abs(s)) * k)
        m.hold(34 + 4 * c, -5, 0)
        hand('L', loose[0], loose[1] - 0.05 * c * k, loose[2] + 0.02 * abs(c) * k)
        cover(-2, 0, -24 + 5 * c)

    def attack(_, u):
        # The left foot ahead; the spear comes from the hip, with the whole body behind it.
        lean = tween(u, (0, 9), (0.34, 2, 'out'), (0.5, 24, 'in'), (0.66, 22), (1, 9))
        yaw = tween(u, (0, -20), (0.34, -38, 'out'), (0.5, 30, 'in'), (0.66, 28), (1, -20))
        ahead = tween(u, (0, 0), (0.34, 0.05), (0.5, -0.09, 'in'), (0.66, -0.085), (1, 0))
        turn('hips', 0, 0, yaw * 0.3, move=(0, ahead * k, tween(u, (0, -0.045), (0.34, -0.04), (0.5, -0.075, 'in'), (0.66, -0.07), (1, -0.045)) * k))
        leg('L', tween(u, (0, -0.11), (0.36, -0.11), (0.5, -0.19), (0.7, -0.19), (1, -0.11)), tween(u, (0.36, 0), (0.43, 0.035), (0.5, 0)))
        leg('R', 0.11, 0, tween(u, (0.36, 0), (0.5, 22), (0.66, 22), (1, 0)), 26)
        turn('torso', lean, 0, yaw)
        turn('head', -lean * 0.75, 0, -yaw * 1.2)
        hand('R', *tween(u, (0, low), (0.35, back, 'out'), (0.5, far, 'in'), (0.64, far), (1, low)))
        m.hold(*tween(u, (0, (80, 0, 0)), (0.35, (86, 0, 0), 'out'), (0.5, (93, 0, 0), 'in'), (0.64, (93, 0, 0)), (1, (80, 0, 0))))
        hand('L', *tween(u, (0, guard), (0.35, guard), (0.5, out(0.34, -0.46, -0.20)), (0.66, out(0.34, -0.46, -0.22)), (1, guard)))
        cover(*tween(u, (0, (-6, 0, -8)), (0.35, (-8, 0, -4)), (0.5, (0, 0, -46)), (0.66, (0, 0, -46)), (1, (-6, 0, -8))))

    return {'Idle': (2.4, idle), 'Walk': (0.95, walk), 'Attack': (0.8, attack)}


def thrower_clips(m, held):
    """For a fighter who throws what is in the right hand, and takes the next one from the back."""
    clips = fighter_clips(m, held)
    out, hand, H = m.out, m.hand, m.H
    back = (0.13 * H, 0.13 * H, 0.86 * H)  # where the next one is
    mark = out(0.05, -0.93, 0.10)  # the other arm points at the target

    def attack(_, u):
        yaw = tween(u, (0, 24), (0.34, 46, 'out'), (0.5, -30, 'in'), (0.66, -30), (1, 24))
        lean = tween(u, (0, 6), (0.34, -12, 'out'), (0.5, 28, 'in'), (0.66, 25), (1, 6))
        ahead = tween(u, (0, 0.01), (0.34, 0.05), (0.5, -0.07, 'in'), (0.66, -0.07), (1, 0.01))
        m.turn('hips', 0, 0, 14 + yaw * 0.3, move=(0, ahead * m.k, -0.05 * m.k))
        m.leg('L', -0.13, 0, 0, 4)
        m.leg('R', 0.12, 0, tween(u, (0.36, 0), (0.5, 24), (0.66, 24), (1, 0)), 34)
        m.turn('torso', lean, 0, yaw)
        m.turn('head', -lean * 0.7, 0, -(14 + yaw * 1.25))
        hand('R', *tween(
            u, (0, back), (0.1, back), (0.22, out(0.30, 0.20, 0.55)), (0.35, out(0.34, 0.42, 0.62), 'out'), (0.43, out(0.18, -0.50, 0.72), 'in'),
            (0.51, out(-0.16, -0.92, -0.10), 'line'), (0.66, out(-0.24, -0.84, -0.34)), (0.94, back), (1, back)))
        m.hold(*tween(u, (0, (-10, 0, 20)), (0.1, (-10, 0, 20)), (0.35, (-62, 0, 0), 'out'), (0.43, (20, 0, 0), 'in'), (0.51, (110, 0, 0), 'line'), (1, (-10, 0, 20))))
        m.pose.size('weapon', tween(u, (0, 0.001), (0.05, 0.001), (0.12, 1), (LET_GO[0], 1), (LET_GO[1], 0.001, 'line'), (1, 0.001)))
        hand('L', *tween(u, (0, mark), (0.36, mark), (0.5, out(0.42, 0.06, -0.36)), (0.68, out(0.42, 0.04, -0.40)), (1, mark)))

    return {**clips, 'Attack': (0.8, attack)}


def archer_clips(m):
    """For a bow in the left hand and an arrow in the right, with the quiver on the back."""
    pose, out, hand, H = m.pose, m.out, m.hand, m.H
    low = out(0.40, -0.36, -0.60)  # the hand with the bow
    quiver = Vector((0.13 * H * RIGHT, 0.15 * H, 0.90 * H))
    gone = 0.001

    def idle(_, u):
        s, b = m.stand(u, lean=4)
        hand('L', low[0], low[1] + 0.006 * s, low[2] + 0.01 * b)
        m.aim('bow', (16 + 1.5 * s, 14, -42))
        hand('R', *out(0.26, -0.16 + 0.02 * s, -0.86 + 0.02 * b))
        pose.size('arrow', gone)

    def walk(_, u):
        c, s = m.stride(u, lean=8)
        hand('L', low[0], low[1] - 0.05 * c * m.k, low[2] + 0.02 * abs(s) * m.k)
        m.aim('bow', (26 - 6 * c, 14, -38))
        hand('R', *out(0.24, -0.15 + 0.42 * c, -0.80 + 0.12 * abs(c)))
        pose.size('arrow', gone)

    def attack(_, u):
        # Side on, the left shoulder towards the target.
        m.turn('hips', 0, 0, 36, move=(0, 0, -0.03 * m.k))
        m.leg('L', -0.12, 0, 0, 6)
        m.leg('R', 0.11, 0, 0, 58)
        m.turn('torso', tween(u, (0, 3), (0.36, -3), (0.6, 0), (1, 3)), 0, tween(u, (0, 30), (0.36, 42), (0.5, 46), (1, 30)))
        m.turn('head', 0, 0, tween(u, (0, -58), (0.36, -72), (0.5, -74), (1, -58)))
        shoulder = pose.at('torso', side(m.P['shoulder'], -RIGHT))
        sink = tween(u, (0, -0.16), (0.24, 0.14), (0.5, 0.14), (0.75, -0.16), (1, -0.16))
        grip = shoulder + Vector((0.02 * RIGHT, -0.97, sink)).normalized() * m.reach * 0.97
        pose.limb('arm.L', 'fore.L', grip, pole=(-0.3 * RIGHT, 0.3, -1))
        m.aim('bow', (sink * -40, 7, 0))
        still = pose.at('bow', pose.head['string'])  # where the middle of the string is at rest
        cheek = pose.at('torso', side(m.P['shoulder'], RIGHT)) + Vector((0, -0.02, 0)) * H
        cheek.z = grip.z + 0.01 * H
        drawn = tween(u, (0, 0), (0.30, 1), (LET_GO[0], 1), (LET_GO[1], -0.08, 'line'), (0.46, 0.05), (0.52, 0), (1, 0))
        nock = still.lerp(cheek, drawn)
        away = cheek + Vector((0.05 * RIGHT, 0.09, 0.03)) * H
        fetch = pose.at('torso', quiver)
        if u <= LET_GO[0]:
            to = nock
        else:
            to = Vector(tween(u, (LET_GO[0], tuple(cheek)), (0.44, tuple(away), 'out'), (0.56, tuple(away)), (0.74, tuple(fetch)), (0.80, tuple(fetch)), (0.97, tuple(still)), (1, tuple(still))))
        pose.limb('arm.R', 'fore.R', to, pole=(RIGHT, 0.35, tween(u, (0, 0.1), (0.3, 0.5), (0.56, 0.5), (0.74, 1), (1, 0.1))))
        pose.turn('string', move=pose.carried('bow').inverted() @ nock - pose.head['string'])
        # The arrow lies on the string and on the hand that holds the bow.
        head = pose.head['arrow']
        tail = pose.at('fore.R', head)
        ahead = (grip + Vector((0.030 * RIGHT, 0, 0.022)) * H - tail).normalized()
        turned = Vector((0, -1, 0)).rotation_difference(ahead)
        pose.moved['arrow'] = Matrix.Translation(tail) @ turned.to_matrix().to_4x4() @ Matrix.Translation(-head)
        pose.size('arrow', tween(u, (0, 1), (LET_GO[0], 1), (LET_GO[1], gone, 'line'), (0.80, gone), (0.9, 1), (1, 1)))

    return {'Idle': (2.4, idle), 'Walk': (0.95, walk), 'Attack': (1.2, attack)}


def worker_clips(m, held):
    """For someone with a tool in the right hand, or a load on the right shoulder."""
    clips = fighter_clips(m, held)
    pose, out, hand, H = m.pose, m.out, m.hand, m.H
    load = tuple(c * H for c in m.gear['sack']['hand'])

    def both(at, rx):
        """Both hands on a tool: the right one at `at`, in the middle before the chest or above the head."""
        pose.limb('arm.R', 'fore.R', at, pole=(RIGHT * 0.9, 0.5, -0.3))
        m.hold(rx, 0, 0)
        other = pose.at('weapon', pose.head['weapon'] + Vector((0, 0.13 * H, 0)))
        pose.limb('arm.L', 'fore.L', other, pole=(-RIGHT * 0.9, 0.5, -0.3))

    def work(_, u):
        up = tween(u, (0, 0), (0.08, 0), (0.62, 1), (0.68, 1), (1, 0, 'in'))
        lean = 25 - 36 * up
        m.turn('hips', 0, 0, 8, move=(0, -0.02 * m.k, (-0.055 + 0.035 * up) * m.k))
        m.leg('L', -0.12, 0, 0, -4)
        m.leg('R', 0.09, 0, 0, 14)
        m.turn('torso', lean, 0, 4)
        m.turn('head', -lean * 0.6, 0, -10)
        low, mid, high = Vector((0.03 * RIGHT, -0.36, 0.50)), Vector((0.05 * RIGHT, -0.34, 0.80)), Vector((0.05 * RIGHT, -0.05, 1.03))
        at = low.lerp(mid, up).lerp(mid.lerp(high, up), up) * H
        both(at, 100 - 158 * up)

    def burdened(b):
        """The right hand on the load."""
        hand('R', load[0], load[1], load[2] + 0.004 * b)
        m.hold(0, 0, 0)

    def haul(_, u):
        c, s = m.stride(u, lean=13, sway=0.45)
        burdened(abs(s))
        hand('L', *out(0.33, -0.2 - 0.32 * c, -0.60 + 0.09 * abs(c)))

    def stand(_, u):
        s, b = m.stand(u, lean=10)
        burdened(b)
        hand('L', *out(0.34, -0.19 + 0.02 * s, -0.66 + 0.02 * b))

    return {**clips, 'Work': (0.55, work), 'Haul': (0.95, haul), 'Load': (2.4, stand)}


def gunner_clips(m):
    """For a long gun: sloped over the right shoulder, brought down and fired with both hands, loaded again."""
    pose, out, turn, hand, H = m.pose, m.out, m.turn, m.hand, m.H
    chest = (0.150 * H, -0.165 * H, 0.60 * H)

    def idle(_, u):
        s, b = m.stand(u, lean=2)
        hand('R', chest[0], chest[1] + 0.003 * s, chest[2] + 0.006 * b)
        m.hold(-38 + s, 6, 0)
        hand('L', *out(0.30, -0.04 + 0.02 * s, -0.90 + 0.02 * b))

    def walk(_, u):
        c, s = m.stride(u, lean=6, sway=0.7)
        hand('R', chest[0], chest[1] + 0.012 * c * m.k, chest[2] + 0.012 * abs(s) * m.k)
        m.hold(-38 + 2 * c, 6, 0)
        hand('L', *out(0.28, -0.08 - 0.42 * c, -0.86 + 0.08 * abs(c)))

    def attack(_, u):
        up = tween(u, (0, 0), (0.27, 1), (0.52, 1), (0.66, 0), (1, 0))  # at the shoulder
        kick = tween(u, (0.37, 0), (0.41, 1, 'out'), (0.56, 0))
        load = tween(u, (0.62, 0), (0.72, 1), (0.88, 1), (1, 0))
        ram = tween(u, (0.70, 0), (0.76, 1), (0.82, 0), (0.88, 1), (0.94, 0))
        turn('hips', 0, 0, 26, move=(0, 0.02 * kick * m.k, (-0.035 + 0.01 * up) * m.k))
        m.leg('L', -0.12, 0, 0, 6)
        m.leg('R', 0.10, 0, 0, 48)
        turn('torso', 5 + 5 * up - 9 * kick + 3 * load, 0, 24 + 4 * up)
        turn('head', 3 * up + 8 * load, 7 * up, -48 - 6 * up)
        shoulder = pose.at('torso', side(m.P['shoulder'], RIGHT))
        low, high = Vector((-0.015 * RIGHT, -0.13, -0.225)), Vector((-0.045 * RIGHT, -0.20, 0.020))
        at = low.lerp(high, up) + Vector((0, 0.04 * kick, 0.012 * kick)) + Vector((-0.04 * RIGHT, -0.05, -0.03)) * load
        pose.limb('arm.R', 'fore.R', shoulder + at * H, pole=(RIGHT, 0.5, -0.6 + 0.5 * up))
        m.hold(84 + 5 * up - 11 * kick - 46 * load, 0, -6 * (1 - up))
        fore = pose.at('weapon', pose.head['weapon'] + Vector((0, -0.23 - 0.10 * load - 0.10 * ram, -0.022)) * H)
        pose.limb('arm.L', 'fore.L', fore, pole=(-RIGHT * 0.5, 0.2, -1))

    return {'Idle': (2.4, idle), 'Walk': (0.95, walk), 'Attack': (1.2, attack)}


def great_clips(m):
    """For a great axe that takes both hands."""
    pose, turn, H = m.pose, m.turn, m.H

    def both(at, rx, ry, rz=0, gap=0.20):
        """The right hand at `at` before the chest, the left one further down the shaft."""
        pose.limb('arm.R', 'fore.R', pose.at('torso', Vector((at[0] * RIGHT, at[1], at[2])) * H), pole=(RIGHT * 0.9, 0.5, -0.4))
        m.hold(rx, ry, rz)
        pose.limb('arm.L', 'fore.L', pose.at('weapon', pose.head['weapon'] + Vector((0, gap * H, 0))), pole=(-RIGHT * 0.9, 0.5, -0.4))

    ready = (0.13, -0.27, 0.60)

    def idle(_, u):
        s, b = m.stand(u, lean=6)
        both((ready[0], ready[1], ready[2] + 0.006 * b), 14 + s, 44 - b)

    def walk(_, u):
        c, s = m.stride(u, lean=11, sway=0.6)
        both((ready[0], ready[1] + 0.012 * c, ready[2] + 0.014 * abs(s)), 16 + 3 * c, 42 - 3 * c)

    def attack(_, u):
        lean = tween(u, (0, 8), (0.34, -14, 'out'), (0.52, 34, 'in'), (0.70, 31), (1, 8))
        yaw = tween(u, (0, 0), (0.34, -30, 'out'), (0.52, 20, 'in'), (0.70, 20), (1, 0))
        ahead = tween(u, (0, 0), (0.34, 0.05), (0.52, -0.08, 'in'), (0.70, -0.08), (1, 0))
        turn('hips', 0, 0, yaw * 0.35, move=(0, ahead * m.k, tween(u, (0, -0.03), (0.34, -0.005), (0.52, -0.09, 'in'), (0.70, -0.085), (1, -0.03)) * m.k))
        m.leg('L', tween(u, (0, -0.03), (0.34, -0.06), (0.5, -0.16), (0.74, -0.16), (1, -0.03)), tween(u, (0.34, 0), (0.42, 0.05), (0.5, 0)))
        m.leg('R', tween(u, (0, 0.03), (0.34, 0.08), (0.8, 0.08), (1, 0.03)), 0, tween(u, (0.36, 0), (0.52, 14), (0.70, 14), (1, 0)), 14)
        turn('torso', lean, 0, yaw)
        turn('head', -lean * 0.7, 0, -yaw * 1.1)
        at = tween(
            u, (0, ready), (0.18, (0.14, -0.27, 0.86)), (0.36, (0.10, -0.03, 1.03), 'out'), (0.45, (0.05, -0.30, 0.92), 'in'),
            (0.54, (0.0, -0.34, 0.56), 'line'), (0.70, (-0.01, -0.335, 0.53)), (1, ready))
        rx, ry = tween(u, (0, (14, 44)), (0.18, (-16, 24)), (0.36, (-58, 12), 'out'), (0.45, (28, 4), 'in'), (0.54, (104, 0), 'line'), (0.70, (110, 0)), (1, (14, 44)))
        both(at, rx, ry, 0, tween(u, (0, 0.20), (0.36, 0.16), (0.70, 0.18), (1, 0.20)))

    return {'Idle': (2.4, idle), 'Walk': (1.0, walk), 'Attack': (0.9, attack)}


def staff_clips(m):
    """For someone old who leans on a staff, lifts it and hurls what gathers at its end.
    What hangs from the staff stays upright and swings. With that comes Cast: the staff goes up for a spell."""
    pose, out, turn, hand, H = m.pose, m.out, m.turn, m.hand, m.H
    staff = m.gear['weapon']
    held = (0.5 + staff['grip']) * staff['size']  # so high is the hand when the staff stands on the ground
    x, y, aside = staff.get('stands', (0.315, -0.20, 0))
    spot = Vector((x * RIGHT, y, held + 0.004)) * H
    hangs = 'lamp' in staff

    def lean_on(at, rx, ry=0.0, swing=0.0, rz=aside):
        pose.limb('arm.R', 'fore.R', at, pole=(RIGHT * 0.8, 0.8, -0.3))
        m.hold(rx, ry, rz)
        if hangs:
            m.aim('lamp', (swing, 0, rz), FORWARD)

    def idle(_, u):
        s, b = m.stand(u, lean=8)
        lean_on(spot, 1.5 * s, 2, 4 * wave(u, 0.2))
        hand('L', *out(0.20, -0.42 + 0.015 * s, -0.60 + 0.02 * b))

    def walk(_, u):
        c, _s = m.stride(u, lean=13, sway=0.5)
        lift = max(0.0, math.sin(2 * math.pi * (u - 0.5)))  # it stands while the left foot does
        lean_on(spot + Vector((0, -0.03 + 0.03 * c, 0.035 * lift)) * H, -13 * c, 2, 13 * wave(u, 0.1))
        hand('L', *out(0.30, -0.30 - 0.22 * c, -0.58 + 0.05 * abs(c)))

    def attack(_, u):
        lean = tween(u, (0, 8), (0.34, -10, 'out'), (0.50, 24, 'in'), (0.68, 21), (1, 8))
        yaw = tween(u, (0, 0), (0.34, -14, 'out'), (0.50, 16, 'in'), (0.68, 15), (1, 0))
        turn('hips', 0, 0, yaw * 0.3, move=(0, tween(u, (0, 0), (0.34, 0.03), (0.50, -0.05, 'in'), (0.68, -0.05), (1, 0)) * m.k, tween(u, (0, -0.02), (0.34, 0), (0.50, -0.05, 'in'), (0.68, -0.045), (1, -0.02)) * m.k))
        m.leg('L', tween(u, (0, -0.02), (0.36, -0.02), (0.5, -0.09), (0.72, -0.09), (1, -0.02)), tween(u, (0.36, 0), (0.43, 0.03), (0.5, 0)))
        m.leg('R', 0.04)
        turn('torso', lean, 0, yaw)
        turn('head', -lean * 0.6, 0, -yaw)
        rest = pose.carried('torso').inverted() @ spot
        raised, thrust = Vector((0.30 * RIGHT, -0.20, 0.90)) * H, Vector((0.16 * RIGHT, -0.43, 0.74)) * H
        at = Vector(tween(u, (0, tuple(rest)), (0.32, tuple(raised), 'out'), (0.37, tuple(raised)), (0.49, tuple(thrust), 'in'), (0.66, tuple(thrust)), (1, tuple(rest))))
        lean_on(pose.at('torso', at), tween(u, (0, 0), (0.32, -16, 'out'), (0.37, -16), (0.49, 52, 'in'), (0.66, 50), (1, 0)), 2,
                tween(u, (0, 0), (0.16, 14), (0.36, -8), (0.45, 30), (0.56, -38), (0.70, 14), (0.84, -8), (1, 0)),
                aside * tween(u, (0, 1), (0.32, 0), (0.68, 0), (1, 1)))
        low, up, far = out(0.20, -0.42, -0.60), out(0.42, -0.42, 0.62), out(0.24, -0.88, 0.02)
        hand('L', *tween(u, (0, low), (0.32, up, 'out'), (0.37, up), (0.50, far, 'in'), (0.66, far), (1, low)))

    def cast(_, u):
        up = tween(u, (0, 0), (0.28, 1, 'out'), (0.72, 1), (1, 0))
        turn('hips', 0, 0, 0, move=(0, 0.01 * up * m.k, (-0.02 + 0.02 * up) * m.k))
        m.leg('L', -0.04)
        m.leg('R', 0.04)
        lean = 8 - 17 * up
        turn('torso', lean, 0, 0)
        turn('head', -lean * 0.4 - 12 * up, 0, 0)
        rest = pose.carried('torso').inverted() @ spot
        lean_on(pose.at('torso', rest.lerp(Vector(side(out(0.30, -0.46, 0.60), RIGHT)), up)), 8 * up, 2 + 4 * up * wave(u, 0.1), 16 * up * wave(2 * u))
        low, high = Vector(out(0.20, -0.42, -0.60)), Vector(out(0.52, -0.34, 0.68))
        hand('L', *low.lerp(high, up))

    clips = {'Idle': (2.8, idle), 'Walk': (1.05, walk), 'Attack': (1.0, attack)}
    return {**clips, 'Cast': (1.0, cast)} if hangs else clips


def harp_clips(m):
    """For a singer with a harp in the left arm, whose right hand plays it and sends the notes on their way."""
    pose, out, turn, hand, H = m.pose, m.out, m.turn, m.hand, m.H
    lines = [(Vector(low), Vector(high)) for low, high in m.lines]  # the strings, from the hand that holds the harp inwards
    front = Vector((0, -1, 0))
    held, tilt = out(0.18, -0.74, -0.52), (-8, 0, 14)
    loose = out(0.34, -0.10, -0.84)

    def harp(at=held, tilted=tilt):
        hand('L', *at)
        pose.aim('harp', (tilted[0], tilted[1] * RIGHT, tilted[2] * RIGHT))

    def on(string, up, off=0.03):
        """In front of a string (they are counted from 0, and there is something between two), `up` of its length."""
        n = min(int(string), len(lines) - 2)
        a, b = (low.lerp(high, up) for low, high in lines[n:n + 2])
        return pose.at('harp', a.lerp(b, string - n)) + pose.carried('harp').to_3x3() @ front * off * H

    def play(to):
        pose.limb('arm.R', 'fore.R', to, pole=(RIGHT * 0.8, 0.5, -0.5))

    def idle(_, u):
        s, b = m.stand(u, lean=2)
        harp((held[0], held[1], held[2] + 0.006 * b))
        play(on(2.4 + 1.6 * wave(u, 0.1), 0.45 + 0.12 * wave(2 * u), 0.034 + 0.014 * wave(4 * u)))

    def walk(_, u):
        c, _s = m.stride(u, lean=5, sway=0.6)
        harp((held[0], held[1], held[2] + 0.01 * abs(c)))
        hand('R', loose[0], loose[1] + 0.12 * c * m.k, loose[2] + 0.03 * abs(c) * m.k)

    def attack(_, u):
        # One sweep over all the strings, and the hand sends off what it has played.
        yaw = tween(u, (0, 0), (0.30, -16, 'out'), (0.48, 16, 'in'), (0.66, 14), (1, 0))
        lean = tween(u, (0, 2), (0.30, -4, 'out'), (0.48, 9, 'in'), (0.66, 8), (1, 2))
        turn('hips', 0, 0, yaw * 0.3, move=(0, tween(u, (0, 0), (0.3, 0.02), (0.5, -0.03, 'in'), (0.68, -0.03), (1, 0)) * m.k, -0.024 * m.k))
        m.leg('L', tween(u, (0, -0.02), (0.36, -0.02), (0.5, -0.07), (0.72, -0.07), (1, -0.02)), tween(u, (0.36, 0), (0.43, 0.02), (0.5, 0)))
        m.leg('R', 0.03)
        turn('torso', lean, 0, yaw)
        turn('head', -lean * 0.6 + 2, 0, -yaw * 0.9)
        harp()
        far = pose.at('torso', side(out(0.30, -0.93, 0.12), RIGHT))
        back = pose.at('torso', side(out(0.66, -0.42, 0.10), RIGHT))
        first, last = on(0.2, 0.62), on(len(lines) - 1, 0.5)
        play(Vector(tween(u, (0, tuple(on(2, 0.45))), (0.16, tuple(on(4, 0.5, 0.06))), (0.30, tuple(back), 'out'), (0.36, tuple(last)), (0.42, tuple(first), 'line'),
                          (0.52, tuple(far), 'out'), (0.68, tuple(far)), (1, tuple(on(2, 0.45))))))

    def cast(_, u):
        up = tween(u, (0, 0), (0.28, 1, 'out'), (0.74, 1), (1, 0))
        turn('hips', 0, 0, 0, move=(0, 0.01 * up * m.k, (-0.022 + 0.022 * up) * m.k))
        m.leg('L', -0.03)
        m.leg('R', 0.03)
        turn('torso', 2 - 11 * up, 0, 0)
        turn('head', -13 * up, 0, 5 * up * wave(u))
        wide = Vector(out(0.74, -0.40, 0.42 + 0.05 * wave(2 * u)))
        harp(Vector(held).lerp(wide, up), (tilt[0] + 8 * up, 0, tilt[2] + 14 * up))
        play(on(2.4, 0.45).lerp(pose.at('torso', side(wide, RIGHT)), up))

    return {'Idle': (3.2, idle), 'Walk': (0.95, walk), 'Attack': (1.0, attack), 'Cast': (1.1, cast)}


def blade_clips(m):
    """For a long sword and no shield: it stands before her while she waits, and sweeps when she strikes."""
    pose, out, turn, hand, H = m.pose, m.out, m.turn, m.hand, m.H
    sword = m.gear['weapon']
    held = (0.5 - sword['grip']) * sword['size']  # so high is the hand when the sword stands on its point
    low, loose = out(0.32, -0.34, -0.66), out(0.30, -0.06, -0.88)

    def idle(_, u):
        s, b = m.stand(u, lean=1)
        at = Vector((0.0, -0.235, held + 0.012)) * H
        pose.limb('arm.R', 'fore.R', at, pole=(RIGHT, 0.4, -0.3))
        m.hold(180, 0, 0)
        pose.limb('arm.L', 'fore.L', at + Vector((-0.012 * RIGHT, -0.005, 0.045)) * H, pole=(-RIGHT, 0.4, -0.3))

    def walk(_, u):
        c, s = m.stride(u, lean=5, sway=0.7)
        hand('R', low[0], low[1] + 0.05 * c * m.k, low[2] + 0.015 * abs(s) * m.k)
        m.hold(119 - 4 * c, 0, 8)
        hand('L', loose[0], loose[1] - 0.10 * c * m.k, loose[2] + 0.03 * abs(c) * m.k)

    def attack(_, u):
        # One long cut from the right, with a step into it.
        yaw = tween(u, (0, -6), (0.34, -52, 'out'), (0.52, 44, 'in'), (0.68, 46), (1, -6))
        lean = tween(u, (0, 5), (0.34, 0), (0.52, 17, 'in'), (0.68, 15), (1, 5))
        turn('hips', 0, 0, yaw * 0.4, move=(0, tween(u, (0, 0), (0.34, 0.05), (0.52, -0.07, 'in'), (0.68, -0.07), (1, 0)) * m.k, tween(u, (0, -0.03), (0.34, -0.03), (0.52, -0.065, 'in'), (0.68, -0.06), (1, -0.03)) * m.k))
        m.leg('L', tween(u, (0, -0.03), (0.34, -0.03), (0.5, -0.15), (0.72, -0.15), (1, -0.03)), tween(u, (0.34, 0), (0.42, 0.035), (0.5, 0)))
        m.leg('R', tween(u, (0, 0.03), (0.34, 0.08), (0.8, 0.08), (1, 0.03)), 0, tween(u, (0.36, 0), (0.52, 16), (0.68, 16), (1, 0)), 16)
        turn('torso', lean, 0, yaw)
        turn('head', -lean * 0.7, 0, -yaw * 1.25)
        hand('R', *tween(
            u, (0, low), (0.18, out(0.62, -0.10, 0.10)), (0.36, out(0.62, 0.30, 0.34), 'out'), (0.45, out(0.30, -0.80, 0.16), 'in'),
            (0.54, out(-0.52, -0.72, -0.10), 'line'), (0.68, out(-0.62, -0.60, -0.16)), (1, low)))
        m.hold(*tween(
            u, (0, (112, 0, 10)), (0.18, (70, 60, 70)), (0.36, (72, 88, 128), 'out'), (0.45, (92, 88, 40), 'in'),
            (0.54, (98, 88, -62), 'line'), (0.68, (100, 84, -80)), (1, (112, 0, 10))))
        hand('L', *tween(u, (0, loose), (0.34, out(0.30, -0.72, 0.02)), (0.52, out(0.60, 0.25, -0.30)), (0.70, out(0.60, 0.22, -0.34)), (1, loose)))

    return {'Idle': (2.8, idle), 'Walk': (0.95, walk), 'Attack': (0.85, attack)}


def clips_of(arm, spec):
    """Bakes a figure's clips: { name: action }."""
    m = Moves(arm, spec)
    kind = spec['clips']
    sets = {
        'axe': lambda: fighter_clips(m, (8, -10, 80)),
        'sword': lambda: fighter_clips(m, (12, -14, 72)),
        'spear': lambda: spear_clips(m),
        'throw': lambda: thrower_clips(m, (8, -10, 80)),
        'bow': lambda: archer_clips(m),
        'work': lambda: worker_clips(m, (14, -10, 70)),
        'gun': lambda: gunner_clips(m),
        'great': lambda: great_clips(m),
        'staff': lambda: staff_clips(m),
        'blade': lambda: blade_clips(m),
        'harp': lambda: harp_clips(m),
    }
    clips = {name: m.pose.clip(name, seconds, m.draped(name, fn)) for name, (seconds, fn) in sets[kind]().items()}
    m.pose.relax()
    return clips
