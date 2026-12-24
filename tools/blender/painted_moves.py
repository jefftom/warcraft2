"""How the painted figures move: the clips that painted.py puts into their files.

Every figure has Idle, Walk and Attack. The game shows the first 36% of Attack while a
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
        step = 0.187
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
    }
    clips = {name: m.pose.clip(name, seconds, fn) for name, (seconds, fn) in sets[kind]().items()}
    m.pose.relax()
    return clips
