"""How the toy people move: the clips of every figure, worked out here and written down as poses.

    python toybox/tools/moves.py human_footman      # or: all

figure.py has cut a figure into stiff parts and written its joints to data/figures/<name>.json.
This adds the clips to that file and writes one row of bones for every moment (60 a second) to
data/figures/<name>.poses, which the shader reads. No Blender needed; it takes a second or two.

Room: the figure stands at 0, faces +Z, up is +Y, so its right hand is at -X. Angles are in degrees:
+rx nods an upright part forward (a hanging leg swings back), +ry turns to the figure's left,
+rz leans to its right. All times within a clip go from 0 to 1.

The game shows the first 36% of Attack while a blow comes due, the next 19% in 0.12 seconds as it
strikes, and the rest afterwards (Crowd.cs), so whatever hits or is let go does so between 0.36 and 0.55.
"""
import json
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(os.path.dirname(HERE), 'data', 'figures')
RATE = 60
STRUCK, LANDED, STRIKE = 0.36, 0.55, 0.12
X, Y, Z = np.eye(3)


# ---- small sums -------------------------------------------------------------------------------


def turn(rx=0.0, ry=0.0, rz=0.0):
    """First leans (rz), then nods (rx), then turns (ry)."""
    a, b, c = (math.radians(v) for v in (rx, ry, rz))
    ca, sa, cb, sb, cc, sc = math.cos(a), math.sin(a), math.cos(b), math.sin(b), math.cos(c), math.sin(c)
    rx_ = np.array([[1, 0, 0], [0, ca, -sa], [0, sa, ca]])
    ry_ = np.array([[cb, 0, sb], [0, 1, 0], [-sb, 0, cb]])
    rz_ = np.array([[cc, -sc, 0], [sc, cc, 0], [0, 0, 1]])
    return ry_ @ rx_ @ rz_


def unit(v):
    v = np.asarray(v, float)
    return v / max(1e-9, np.linalg.norm(v))


def between(a, b):
    """The shortest turn that takes direction a to direction b."""
    a, b = unit(a), unit(b)
    v, c = np.cross(a, b), float(a @ b)
    if c < -0.9999:
        side = unit(np.cross(a, X if abs(a[0]) < 0.9 else Y))
        return 2 * np.outer(side, side) - np.eye(3)
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k / (1 + c)


def frame(up, front):
    """The turn that takes +Y to `up` and +Z as near to `front` as that allows."""
    u = unit(up)
    f = np.asarray(front, float)
    f = f - u * (f @ u)
    if np.linalg.norm(f) < 1e-3:
        f = np.cross(X, u)
    f = unit(f)
    return np.stack([np.cross(u, f), u, f], 1)


def spun(axis, degrees):
    a = unit(axis)
    k = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    t = math.radians(degrees)
    return np.eye(3) + math.sin(t) * k + (1 - math.cos(t)) * k @ k


def ease(t, kind='both'):
    t = min(max(t, 0.0), 1.0)
    if kind == 'line':
        return t
    if kind == 'in':
        return t * t * t
    if kind == 'out':
        return 1 - (1 - t) ** 3
    if kind == 'over':  # goes too far and comes back
        s = 2.2
        return 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2
    return t * t * (3 - 2 * t)


def at(u, *keys):
    """The value at moment u: keys are (moment, value) or (moment, value, how it gets there)."""
    before = keys[0]
    if u <= before[0]:
        return np.asarray(before[1], float) if np.ndim(before[1]) else before[1]
    for key in keys[1:]:
        if u <= key[0]:
            k = ease((u - before[0]) / max(1e-9, key[0] - before[0]), key[2] if len(key) > 2 else 'both')
            a, b = np.asarray(before[1], float), np.asarray(key[1], float)
            v = a + (b - a) * k
            return v if np.ndim(key[1]) else float(v)
        before = key
    return np.asarray(before[1], float) if np.ndim(before[1]) else before[1]


def wave(u, shift=0.0, n=1):
    return math.sin(2 * math.pi * (n * u + shift))


def bump(u, a, b):
    """A hill from 0 to 1 and back between the moments a and b."""
    return math.sin(math.pi * (u - a) / (b - a)) if a < u < b else 0.0


# ---- a figure in one pose -------------------------------------------------------------------------


class Doll:
    def __init__(self, rig):
        self.rig = rig
        self.names = [b['name'] for b in rig['bones']]
        self.parent = [self.names.index(b['parent']) if b['parent'] else -1 for b in rig['bones']]
        self.pivot = np.array([b['pivot'] for b in rig['bones']], float)
        self.H = rig['height']
        self.of = {n: i for i, n in enumerate(self.names)}
        self.feet = [(self.of[n], np.array(p, float)) for n, p in rig.get('feet', {}).items()]
        self.fist = {s: np.array(rig['fists'][s], float) for s in rig.get('fists', {})}
        self.clear()

    def has(self, bone):
        return bone in self.of

    def clear(self):
        n = len(self.names)
        self.R = [np.eye(3) for _ in range(n)]
        self.move = np.zeros((n, 3))
        self.size = np.ones((n, 3))
        self.grounded = True
        self.hop = 0.0

    def turn(self, bone, rx=0, ry=0, rz=0, move=None, size=None):
        """Turns a part in its joint; `move` is in heights of the figure."""
        if bone not in self.of:
            return
        i = self.of[bone]
        self.R[i] = turn(rx, ry, rz)
        if move is not None:
            self.move[i] = np.asarray(move, float) * self.H
        if size is not None:
            self.size[i] = size

    def arm(self, s, to, twist=0.0):
        """Points an arm ('R' or 'L') into a direction as the body sees it: x away from the body, y up, z ahead."""
        bone = f'arm.{s}'
        if bone not in self.of:
            return
        out = -1 if s == 'R' else 1
        i = self.of[bone]
        d = unit((to[0] * out, to[1], to[2]))
        rest = self.fist[s] - self.pivot[i]
        self.R[i] = spun(d, twist * out) @ between(rest, d)

    def hold(self, bone, up, front=(0, 0, 1)):
        """Turns what a hand holds so that its top points `up` as the body sees it (x to the side of that hand)."""
        if bone not in self.of:
            return
        i, p = self.of[bone], self.parent[self.of[bone]]
        out = -1 if self.names[p] == 'arm.R' else 1
        self.R[i] = self.R[p].T @ frame((up[0] * out, up[1], up[2]), (front[0] * out, front[1], front[2]))

    def everywhere(self):
        """Where every bone takes its part, as 4x4 matrices."""
        out = []
        for i, p in enumerate(self.parent):
            m = np.eye(4)
            m[:3, :3] = self.R[i] * self.size[i]
            m[:3, 3] = self.pivot[i] + self.move[i] - m[:3, :3] @ self.pivot[i]
            out.append(m if p < 0 else out[p] @ m)
        return out

    def settle(self):
        """Puts the lowest foot on the floor (and `hop` above it), then says where everything is."""
        if self.grounded and self.feet:
            all_ = self.everywhere()
            low = min(float((pts @ all_[i][1, :3]).min() + all_[i][1, 3]) for i, pts in self.feet)
            self.move[0, 1] += self.hop * self.H - low
        return self.everywhere()


# ---- things that swing by themselves -------------------------------------------------------------


def swing(doll, rows, times, loop):
    """Plumes, capes, sacks: each hangs on a spring and lags behind whatever carries it.
    `rows` are the poses of a clip (from settle, with the doll's own turns kept beside them)."""
    flaps = [(doll.of[f['bone']], f) for f in doll.rig.get('flaps', []) if f['bone'] in doll.of]
    if not flaps:
        return [doll_all for doll_all, _ in rows]
    n = len(rows)
    order = (list(range(n - 1)) * 3 if loop and n > 2 else [0] * 40) + list(range(n))
    keep = len(order) - n
    tips = {i: None for i, _ in flaps}
    speed = {i: np.zeros(3) for i, _ in flaps}
    out = []
    for step, r in enumerate(order):
        _, (R, move, size) = rows[r]
        dt = 1 / RATE if step == 0 or r == 0 else max(1e-3, times[r] - times[r - 1])
        R = [x.copy() for x in R]
        m = []
        for i, p in enumerate(doll.parent):
            above = m[p] if p >= 0 else np.eye(4)
            flap = next((f for j, f in flaps if j == i), None)
            if flap:
                hang = np.array(flap['tip'], float) - doll.pivot[i]
                long = np.linalg.norm(hang)
                turn_, joint = above[:3, :3], above[:3, :3] @ (doll.pivot[i] + move[i]) + above[:3, 3]
                clean = turn_ / np.linalg.norm(turn_, axis=0)
                goal = joint + clean @ R[i] @ hang
                if tips[i] is None:
                    tips[i] = goal.copy()
                steps = max(1, int(math.ceil(dt / 0.004)))
                h = dt / steps
                for _ in range(steps):
                    pull = (goal - tips[i]) * flap.get('stiff', 260) + np.array([0, -flap.get('heavy', 0.0), 0])
                    speed[i] += (pull - speed[i] * flap.get('damp', 14)) * h
                    tips[i] = tips[i] + speed[i] * h
                d = unit(clean.T @ (tips[i] - joint))
                rest = unit(R[i] @ hang)
                much = flap.get('most', 45)
                angle = math.degrees(math.acos(np.clip(rest @ d, -1, 1)))
                if angle > much:
                    d = unit(rest + (d - rest) * (much / angle))
                if flap.get('back'):  # a cape never swings into the back
                    d = unit((d[0], d[1], min(d[2], rest[2] + 0.02)))
                R[i] = between(rest, d) @ R[i]
            a = np.eye(4)
            a[:3, :3] = R[i] * size[i]
            a[:3, 3] = doll.pivot[i] + move[i] - a[:3, :3] @ doll.pivot[i]
            m.append(above @ a)
        if step >= keep:
            out.append(m)
    if loop:  # the end has to meet the beginning
        out[-1] = out[0]
    return out


# ---- the clips ------------------------------------------------------------------------------------
# Each is a function of the doll and the moment, 0 to 1. `REST` is where arms are when nothing goes on.


class Ways:
    """What all people do, by how they carry their things: `style` is the clip set of the figure's entry."""

    def __init__(self, doll, how):
        self.d = doll
        self.how = how
        self.style = how.get('clips', 'bonk')
        self.big = doll.has('shield')
        self.leg = how.get('step', 40)
        self.mount = how.get('mount')
        self.straddle = how.get('straddle', 62)

    # -- arms at ease, by what is in them

    def carry(self, u=0.0, sway=0.0, bob=0.0):
        d = self.d
        s = self.style
        if s in ('bow', 'sling'):
            d.arm('L', (0.62, -0.62 + bob, 0.45))
            d.hold('bow', (0.25, 1, 0.35 + sway), (0, 0, 1))
            d.arm('R', (0.75, -0.62 + bob, 0.10 + sway))
            self.arrow(None)
        elif s == 'gun':
            d.arm('R', (0.30, -0.45 + bob, 0.85))
            d.hold('weapon', (-0.45, 0.75, 0.55), (0, -0.5, 1))
            d.arm('L', (0.45, -0.30 + bob, 0.80))
        elif s == 'blow':
            d.arm('R', (0.55, -0.45 + bob, 0.70))
            d.hold('weapon', (-0.10, 1, 0.12 + sway), (0, 0, 1))
            d.arm('L', (0.80, -0.60 + bob, 0.1 - sway))
        elif s == 'staff':
            d.arm('R', (0.72, -0.25 + bob, 0.62))
            d.hold('weapon', (0.04, 1, 0.06 + sway), (0, 0, 1))
            d.arm('L', (0.78, -0.62 + bob, 0.12 - sway))
        elif s == 'smash':
            d.arm('R', (0.66, -0.30 + bob, 0.55))
            d.hold('weapon', (0.50, 0.80, -0.55 + sway), (0, 0, 1))  # on the shoulder
            d.arm('L', (0.80, -0.60 + bob, 0.1 - sway))
        elif s == 'throw':
            d.arm('R', (0.75, -0.30 + bob, 0.50 + sway))
            d.hold('weapon', (0.05, 1, 0.25), (0, 0, 1))
            d.arm('L', (0.80, -0.62 + bob, 0.05 - sway))
        elif s == 'work':
            d.arm('R', (0.72, -0.42 + bob, 0.52 + sway))
            for tool in ('weapon', 'pick'):
                d.hold(tool, (0.12, 1, 0.10 + sway), (0, 0, 1))
            d.arm('L', (0.82, -0.60 + bob, 0.05 - sway))
        else:
            d.arm('R', (0.74, -0.42 + bob, 0.48 + sway))
            d.hold('weapon', (0.10, 1, 0.18 + sway), (0, 0, 1))
            d.arm('L', (0.80, -0.48 + bob, 0.38 - sway) if self.big else (0.82, -0.62 + bob, 0.05 - sway))
            self.guard()

    def guard(self, up=(0, 1, 0), front=(0.45, 0, 1)):
        self.d.hold('shield', up, front)

    def arrow(self, draw):
        """The arrow lies on the bow, `draw` (0 to 1) of the way back; None: it isn't there."""
        d = self.d
        if not d.has('arrow'):
            return
        if draw is None:
            d.turn('arrow', size=(1e-3,) * 3)
        else:
            d.turn('arrow', move=(0, 0, -draw * 0.17), size=(1, 1, 1))
        d.turn('string', move=(0, 0, -(draw or 0) * 0.17))

    # -- standing about

    def stand(self, u, lean=0.0):
        """Breathes. The base of everything that is done on the spot; the first moment is the same in all of them."""
        d = self.d
        b = wave(u, 0, 2)
        d.turn('root', size=(1 - 0.012 * b, 1 + 0.018 * b, 1 - 0.012 * b))
        d.turn('body', lean, 0, 0)
        self.carry(u, 0.03 * b, 0.05 * b)
        self.seat()
        return b

    def seat(self, kick=0.0, out=0.0):
        """Riders: the legs hang down on both sides."""
        if self.mount:
            for s, k in (('R', -1), ('L', 1)):
                self.d.turn(f'leg.{s}', self.how.get('legs', -28) + kick * k, 0, k * (self.straddle + out))

    def idle(self, u):
        """Looks to one side and to the other, shifts from foot to foot."""
        d = self.d
        self.stand(u)
        look = at(u, (0, 0), (0.12, 0), (0.18, 42, 'over'), (0.40, 42), (0.47, -38, 'over'), (0.70, -38), (0.78, 0, 'over'), (1, 0))
        nod = at(u, (0, 0), (0.12, 0), (0.15, 7), (0.2, -3), (0.40, 0), (0.435, 8), (0.49, -3), (0.7, 0), (0.74, 6), (0.8, 0), (1, 0))
        shift = at(u, (0, 0), (0.10, 0), (0.22, 1), (0.42, 1), (0.52, -1), (0.72, -1), (0.82, 0), (1, 0))
        d.turn('head', nod, look, -shift * 5)
        d.turn('body', 0, look * 0.18, shift * 4)
        if self.mount:
            self.seat(5 * wave(u, 0, 2))

    def scratch(self, u):
        """Scratches the head, and wonders."""
        d = self.d
        self.stand(u)
        up = at(u, (0, 0), (0.10, 0), (0.20, 1, 'over'), (0.72, 1), (0.82, 0), (1, 0))
        rub = up * wave(u * 9) * (1 if 0.2 < u < 0.72 else 0)
        free = 'L'
        rest = np.array((0.80, -0.48, 0.38) if self.big else (0.82, -0.62, 0.05))
        d.arm(free, rest + (np.array((0.42, 0.95, 0.10 + 0.22 * rub)) - rest) * up)
        d.turn('head', -8 * up + 2 * rub, -10 * up, -16 * up + 3 * rub)
        d.turn('body', -3 * up, 0, -4 * up)
        if self.big:
            self.guard((0.3 * up, 1, -0.6 * up), (0.45 + up, 0, 1))
        if not self.mount:
            d.turn('leg.R', 0, 0, 0)

    def tap(self, u):
        """Taps a foot, waiting: when does something happen here at last?"""
        d = self.d
        self.stand(u)
        on = at(u, (0, 0), (0.08, 0), (0.16, 1), (0.80, 1), (0.88, 0), (1, 0))
        beat = max(0.0, wave(u * 8)) if 0.16 < u < 0.80 else 0
        if self.mount:
            self.seat(26 * beat * on, 6 * beat)
        else:
            d.turn('leg.L', -30 * beat * on, 0, 6 * on)
        look = at(u, (0, 0), (0.3, 0), (0.36, 30, 'over'), (0.55, 30), (0.62, 0), (1, 0))
        d.turn('head', 6 * on - 14 * bump(u, 0.34, 0.6), look, 9 * on)
        d.turn('body', -4 * on, 6 * on, 3 * on)

    def yawn(self, u):
        """Yawns with the whole body, sags, and shakes itself awake."""
        d = self.d
        up = at(u, (0, 0), (0.08, 0), (0.30, 1), (0.46, 1), (0.56, 0, 'in'), (1, 0))
        sag = at(u, (0, 0), (0.50, 0), (0.60, 1), (0.74, 1), (0.80, 0), (1, 0))
        shake = wave(u * 14) * at(u, (0, 0), (0.76, 0), (0.80, 1), (0.92, 0), (1, 0))
        self.stand(u)
        d.turn('root', size=(1 - 0.05 * up + 0.04 * sag, 1 + 0.09 * up - 0.07 * sag, 1 - 0.05 * up + 0.04 * sag))
        rest_r, rest_l = np.array((0.74, -0.42, 0.48)), np.array((0.80, -0.48, 0.38) if self.big else (0.82, -0.62, 0.05))
        d.arm('L', rest_l + (np.array((0.75, 0.9, -0.1)) - rest_l) * up + np.array((0, -0.4, 0.2)) * sag)
        if self.style not in ('gun', 'bow', 'sling'):
            d.arm('R', rest_r + (np.array((0.75, 0.8, -0.1)) - rest_r) * up + np.array((0, -0.4, 0.2)) * sag)
            for t in ('weapon', 'pick'):
                d.hold(t, (0.10 + 0.6 * up, 1, 0.18 + 0.5 * sag))
        d.turn('head', -26 * up + 24 * sag, 22 * shake, 0)
        d.turn('body', -9 * up + 9 * sag, -10 * shake, 0)

    # -- going

    def walk(self, u, load=False):
        """A waddle: stiff legs, the whole body tips from side to side, a little hop in each step."""
        d = self.d
        c, s = math.cos(2 * math.pi * u), math.sin(2 * math.pi * u)
        if self.mount:
            self.ride(u)
            return
        a = self.leg * (0.85 if load else 1)
        # The right leg is ahead at 0; it stands while it goes back (0 to 0.5).
        d.turn('leg.R', -a * c, 0, 4 * max(0, -s))
        d.turn('leg.L', a * c, 0, -4 * max(0, s))
        step = abs(s)
        d.hop = 0.05 * (abs(c) ** 3)
        size = 1 + 0.05 * step - 0.035 * abs(c)
        d.turn('root', size=(1 / math.sqrt(size), size, 1 / math.sqrt(size)))
        tip = 11 if load else 9
        d.turn('body', 9 if not load else 13, -13 * c, -tip * s * -1)
        d.turn('head', -5 + 5 * math.cos(4 * math.pi * u + 0.6), 10 * c, -tip * 0.55 * s + 3 * wave(u, 0.1))
        self.carry(u, 0, 0)
        # Arms swing against the legs, stiff like the rest.
        swing_ = 0.55 * c
        if self.style in ('bonk', 'work', 'throw', 'smash', 'blow', 'staff'):
            far = 1 if self.style in ('bonk', 'work', 'throw') else 0.35
            d.arm('R', (0.72, -0.55 + 0.10 * step, 0.32 + swing_ * -far))
            for t in ('weapon', 'pick'):
                if self.style == 'smash':
                    d.hold(t, (0.50, 0.80, -0.55 + 0.1 * s))
                else:
                    d.hold(t, (0.12 + 0.10 * s, 1, 0.22 - 0.25 * c * far))
        d.arm('L', (0.80, -0.55 + 0.12 * step, (0.30 if self.big else 0.05) + swing_)) if self.style not in ('gun', 'bow', 'sling') else None
        if self.big:
            self.guard((0, 1, 0), (0.45, 0, 1))

    def haul(self, u):
        self.walk(u, True)
        self.shoulder(u, 2)

    def load(self, u):
        d = self.d
        self.stand(u, 5)
        d.turn('body', 6 + 1.5 * wave(u), 0, 5 + 2 * wave(u, 0.2))
        d.turn('head', -4, 14 * wave(u, 0.1), 6)
        self.shoulder(u, 1)

    def shoulder(self, u, n):
        """The right arm holds what lies on the shoulder; it wobbles all the same."""
        d = self.d
        d.arm('R', (0.62, 0.80, 0.30))
        w = wave(u, 0.1, n)
        d.turn('sack', 5 * wave(u, 0.35, n), 0, 9 * w, move=(0, 0.012 * abs(w), 0))
        d.turn('logs', 6 * wave(u, 0.3, n), 5 * w, 4 * w, move=(0, 0.015 * abs(w), 0))

    # -- fighting

    def ready(self, u):
        """Between two blows: hops from foot to foot and can hardly wait."""
        d = self.d
        self.attack(0.0)
        if self.mount:
            return
        s = wave(u)
        d.hop = 0.05 * abs(wave(u))
        k = 1 - 0.05 * abs(math.cos(2 * math.pi * u)) + 0.03 * abs(s)
        d.turn('root', size=(1 / math.sqrt(k), k, 1 / math.sqrt(k)))
        d.turn('leg.R', -10, 0, -8 * max(0, s) - 6)
        d.turn('leg.L', 12, 0, 8 * max(0, -s) + 6)
        d.turn('body', 6, 8, 5 * s)
        d.turn('head', -2, -6, -6 * s)

    def attack(self, u):
        getattr(self, 'do_' + {'work': 'bonk', 'sling': 'bow'}.get(self.style, self.style))(u)
        if self.mount:
            self.charge(u)

    def body_blow(self, u, wind=1.0, slam=1.0):
        """What legs, body and head do in a big blow: far back on one leg, then all of it forward."""
        d = self.d
        if self.mount:
            wind, slam = wind * 0.6, slam * 0.6
        lean = at(u, (0, 6), (0.30, -20 * wind), (0.36, -23 * wind), (0.50, 34 * slam, 'in'), (0.60, 40 * slam, 'out'), (0.74, 10), (0.84, 3), (1, 6))
        yaw = at(u, (0, 8), (0.30, -34 * wind), (0.36, -38 * wind), (0.50, 26 * slam, 'in'), (0.62, 34 * slam, 'out'), (0.80, 2), (1, 8))
        d.turn('body', lean, yaw, at(u, (0, 0), (0.34, 7 * wind), (0.5, -5 * slam), (0.7, 0), (1, 0)))
        d.turn('head', -lean * 0.62, -yaw * 0.72, at(u, (0, 0), (0.34, -9), (0.5, 6), (0.75, 0), (1, 0)))
        k = at(u, (0, 0.97), (0.30, 1.09), (0.36, 1.10), (0.46, 1.04, 'in'), (0.55, 0.84), (0.66, 1.06, 'out'), (0.78, 0.97), (0.88, 1.01), (1, 0.97))
        d.turn('root', size=(1 / math.sqrt(k), k, 1 / math.sqrt(k)))
        if self.mount:
            self.seat()
            return
        # The front leg comes up for the wind-up and stamps down with the blow.
        d.turn('leg.L', at(u, (0, 12), (0.30, -46 * wind), (0.36, -50 * wind), (0.47, -26, 'in'), (0.62, -22), (0.84, 6), (1, 12)), 0, 6)
        d.turn('leg.R', at(u, (0, -10), (0.30, 10), (0.50, 34, 'in'), (0.64, 36), (0.86, -4), (1, -10)), 0, -6)
        d.hop = 0.10 * bump(u, 0.36, 0.50) + 0.05 * bump(u, 0.58, 0.72)

    def do_bonk(self, u):
        """Winds up until it hurts to look at, and bonks."""
        d = self.d
        self.body_blow(u)
        d.arm('R', at(u, (0, (0.62, 0.05, 0.78)), (0.20, (0.62, 0.95, 0.10)), (0.30, (0.42, 0.95, -0.50)), (0.36, (0.38, 0.92, -0.58)), (0.43, (0.22, 1.0, 0.45), 'in'),
                      (0.50, (0.10, 0.0, 1.0), 'line'), (0.58, (0.05, -0.42, 0.95), 'out'), (0.70, (0.15, -0.20, 0.98)), (0.86, (0.58, 0.12, 0.80)), (1, (0.62, 0.05, 0.78))))
        held = at(u, (0, (-0.10, 1, 0.10)), (0.20, (0.10, 0.8, -0.75)), (0.30, (0.16, -0.25, -1)), (0.36, (0.18, -0.45, -1)), (0.43, (0.0, 1.0, -0.2), 'in'),
                  (0.50, (0, 0.10, 1), 'line'), (0.56, (0, -0.55, 1), 'out'), (0.63, (0, 0.25, 1)), (0.70, (0, -0.05, 1)), (0.86, (-0.1, 0.9, 0.3)), (1, (-0.10, 1, 0.10)))
        front = at(u, (0, (0, 0, 1)), (0.30, (0, -1, 0.2)), (0.36, (0, -1, 0.2)), (0.43, (0, 0, 1)), (0.50, (0, -1, 0)), (0.70, (0, -1, 0)), (0.86, (0, -0.3, 1)), (1, (0, 0, 1)))
        for t in ('weapon', 'pick'):
            d.hold(t, held, front)
        d.arm('L', at(u, (0, (0.35, -0.10, 0.95)), (0.30, (0.55, 0.25, 0.85)), (0.36, (0.55, 0.30, 0.80)), (0.52, (0.95, -0.1, -0.45), 'in'), (0.64, (0.95, 0.0, -0.5)), (0.88, (0.35, -0.05, 0.95)), (1, (0.35, -0.10, 0.95))))
        if self.big:
            self.guard((0, 1, 0), at(u, (0, (0.1, 0, 1)), (0.36, (0.1, 0, 1)), (0.52, (1, 0, 0.3)), (0.66, (1, 0, 0.3)), (0.9, (0.1, 0, 1)), (1, (0.1, 0, 1))))

    def do_smash(self, u):
        """Both hands on something far too heavy: it nearly pulls its owner over at both ends."""
        d = self.d
        self.body_blow(u, 1.25, 1.2)
        to = lambda s: at(u, (0, (0.45, -0.25, 0.85)), (0.20, (0.45, 0.9, 0.3)), (0.30, (0.22, 1, -0.35)), (0.36, (0.20, 1, -0.45)), (0.43, (0.12, 1, 0.5), 'in'),
                          (0.50, (0.02, 0.0, 1), 'line'), (0.58, (0, -0.55, 0.9), 'out'), (0.72, (0.05, -0.45, 0.95)), (0.88, (0.42, -0.1, 0.9)), (1, (0.45, -0.25, 0.85)))
        d.arm('R', to(0))
        d.arm('L', to(1) + np.array((0.05, 0, 0)))
        d.hold('weapon', at(u, (0, (-0.25, 0.9, 0.45)), (0.20, (-0.1, 0.8, -0.7)), (0.30, (-0.10, -0.55, -1)), (0.36, (-0.1, -0.8, -0.9)), (0.43, (-0.08, 1, -0.1), 'in'),
                            (0.50, (-0.10, 0.02, 1), 'line'), (0.56, (-0.1, -0.5, 1), 'out'), (0.64, (-0.1, -0.05, 1)), (0.72, (-0.1, -0.25, 1)), (0.88, (-0.2, 0.7, 0.7)), (1, (-0.25, 0.9, 0.45))),
               at(u, (0, (0, 0, 1)), (0.30, (0, -1, 0.2)), (0.43, (0, 0, 1)), (0.50, (0, -1, 0)), (0.72, (0, -1, 0)), (0.9, (0, -0.5, 1)), (1, (0, 0, 1))))

    def do_swat(self, u):
        """From on top of a mount, down at whoever is beside it."""
        self.do_bonk(u)

    def do_lance(self, u):
        """Couches the lance, pulls it back and rams it forward."""
        d = self.d
        self.body_blow(u, 0.5, 0.7)
        d.arm('R', at(u, (0, (0.75, -0.30, 0.55)), (0.30, (0.80, -0.10, -0.55)), (0.36, (0.80, -0.08, -0.62)), (0.47, (0.30, 0.05, 1), 'in'), (0.58, (0.22, 0.10, 1), 'out'), (0.75, (0.5, -0.1, 0.8)), (1, (0.75, -0.30, 0.55))))
        d.hold('weapon', at(u, (0, (-0.02, 0.35, 1)), (0.30, (-0.05, 0.12, 1)), (0.36, (-0.05, 0.10, 1)), (0.50, (-0.12, -0.12, 1), 'in'), (0.58, (-0.12, -0.02, 1)), (0.80, (-0.05, 0.42, 1)), (1, (-0.02, 0.35, 1))), (0, -1, 0))
        d.arm('L', (0.42, -0.35, 0.85))
        self.guard()

    def do_bow(self, u):
        """Draws until the bow creaks, lets go and is thrown back by it."""
        d = self.d
        pull = at(u, (0, 0.0), (0.08, 0.0), (0.30, 1), (0.36, 1.08), (0.385, 0, 'in'), (1, 0))
        kick = at(u, (0, 0), (0.36, 0), (0.44, 1, 'out'), (0.62, -0.25), (0.78, 0), (1, 0))
        tremble = 0.02 * wave(u * 30) * (1 if 0.24 < u < 0.36 else 0)
        side = at(u, (0, 34), (0.30, 48), (0.36, 50), (0.44, 34), (1, 34))
        if self.mount:
            side *= 0.6
        d.turn('body', -4 * pull - 14 * kick, -side, 0)
        d.turn('head', 3 * pull + 6 * kick, side * 0.94, 7 * pull + 60 * tremble)
        k = 1 + 0.05 * pull - 0.08 * kick
        d.turn('root', size=(1 / math.sqrt(k), k, 1 / math.sqrt(k)))
        turned = turn(0, side, 0)  # the arms point at the enemy, wherever the body faces
        def aim(s, v):
            out = -1 if s == 'R' else 1
            w = turned @ np.array((v[0] * out, v[1], v[2]))
            d.arm(s, (w[0] * out, w[1], w[2]))
        aim('L', (0.18, 0.06 + 0.25 * kick + tremble, 1))
        up = turned @ np.array((0.10, 1, 0.0 + 0.5 * kick))
        ahead = turned @ np.array((0, 0, 1))
        d.hold('bow', up, ahead)
        aim('R', at(u, (0, (0.10, 0.02, 1)), (0.08, (0.10, 0.04, 1)), (0.30, (0.88, 0.20, 0.30)), (0.36, (0.95, 0.22, 0.18)), (0.42, (0.95, 0.35, -0.55), 'out'), (0.60, (0.8, 0.6, -0.5)), (0.78, (0.55, 0.5, -0.3)), (0.95, (0.12, 0.05, 1)), (1, (0.10, 0.02, 1))))
        self.arrow(pull if u < 0.375 else None)
        if u > 0.90 and d.has('arrow'):
            self.arrow(0)
            d.turn('arrow', size=(ease((u - 0.90) / 0.08),) * 3)
        if self.mount:
            self.seat()
            return
        d.turn('leg.R', 14 + 10 * pull - 22 * max(0, kick), 0, -7)
        d.turn('leg.L', -16 - 6 * pull - 8 * kick, 0, 7)
        d.hop = 0.07 * bump(u, 0.37, 0.52)

    def do_throw(self, u):
        """Whirls it round and round, and lets go."""
        d = self.d
        self.body_blow(u, 0.9, 0.9)
        if u < 0.36:
            a = at(u, (0, 0), (0.05, 0), (0.36, 1, 'in')) * 2 * 360 - 40
        else:
            a = at(u, (0.36, -40), (0.50, 100, 'in'), (0.62, 150, 'out'), (0.86, 330), (1, 320))
        r = math.radians(a)
        d.arm('R', (0.45, math.cos(r) * 0.9, math.sin(r) * 0.9))
        d.hold('weapon', (0.05, math.cos(r - 0.5), math.sin(r - 0.5)), (0, -math.sin(r - 0.5), math.cos(r - 0.5)))
        d.turn('weapon', size=(at(u, (0, 1), (0.405, 1), (0.42, 1e-3), (0.84, 1e-3), (0.94, 1, 'over'), (1, 1)),) * 3) if False else None
        i = d.of.get('weapon')
        if i is not None:
            d.size[i] = at(u, (0, 1), (0.42, 1), (0.44, 1e-3), (0.84, 1e-3), (0.95, 1, 'over'), (1, 1))
        d.arm('L', at(u, (0, (0.6, -0.2, 0.7)), (0.30, (0.4, 0.35, 0.9)), (0.52, (0.95, -0.1, -0.4), 'in'), (0.85, (0.6, -0.2, 0.7)), (1, (0.6, -0.2, 0.7))))

    def do_gun(self, u):
        """Takes aim with one eye, pops, and the pop throws its owner back."""
        d = self.d
        aim = at(u, (0, 0.7), (0.25, 1), (0.36, 1), (0.86, 0.7), (1, 0.7))
        kick = at(u, (0, 0), (0.37, 0), (0.44, 1, 'out'), (0.60, 0.6), (0.78, -0.12), (0.88, 0), (1, 0))
        d.turn('body', 6 * aim - 30 * kick, 0, 0)
        d.turn('head', -4 + 24 * kick, 0, 9 * aim * (1 - max(0, kick)))
        k = 1 - 0.04 * aim + 0.06 * kick
        d.turn('root', size=(1 / math.sqrt(k), k, 1 / math.sqrt(k)))
        lift = 0.75 * max(0, kick)
        d.arm('R', (0.12, -0.02 + lift, 1))
        d.arm('L', (0.10, 0.02 + lift, 1))
        d.hold('weapon', (-0.02, 0.02 + lift * 0.9, 1), (0, -1, 0))
        d.turn('leg.R', 14 - 34 * max(0, kick), 0, -7)
        d.turn('leg.L', -14 - 34 * max(0, kick), 0, 7)
        d.hop = 0.12 * bump(u, 0.37, 0.60)

    def do_blow(self, u):
        """Takes a breath that makes the head swell, and blows."""
        d = self.d
        breath = at(u, (0, 0.1), (0.32, 1), (0.36, 1.05), (0.46, -0.35, 'out'), (0.70, 0), (1, 0.1))
        blow = at(u, (0, 0), (0.36, 0), (0.43, 1, 'out'), (0.60, 0.6), (0.80, 0), (1, 0))
        d.turn('body', 2 - 15 * breath + 14 * blow, 0, 0)
        d.turn('head', 2 + 6 * breath - 8 * blow, 0, 0, size=(1 + 0.12 * breath, 1 + 0.06 * breath, 1 + 0.10 * breath))
        k = 1 + 0.06 * breath - 0.06 * blow
        d.turn('root', size=(1 / math.sqrt(k), k, 1 / math.sqrt(k)))
        d.arm('R', (0.10, 0.34, 1))
        d.arm('L', (0.16, 0.28, 1))
        d.hold('weapon', (0.0, -0.04 + 0.10 * breath, 1), (0, -1, 0))
        d.turn('leg.R', 14, 0, -7)
        d.turn('leg.L', -14 - 24 * max(0, breath - 0.3), 0, 7)
        d.hop = 0.06 * bump(u, 0.37, 0.52)

    def do_staff(self, u):
        """Stirs the air and flicks it at somebody."""
        d = self.d
        self.body_blow(u, 0.7, 0.6)
        r = math.radians(at(u, (0, 0), (0.36, 540), (1, 540)))
        whirl = at(u, (0, 0), (0.08, 1), (0.30, 1), (0.36, 0), (1, 0)) * 0.35
        d.arm('R', at(u, (0, (0.62, 0.0, 0.8)), (0.30, (0.35, 0.95, 0.1)), (0.36, (0.35, 0.95, -0.1)), (0.47, (0.15, 0.15, 1), 'in'), (0.62, (0.15, 0.1, 1)), (0.86, (0.62, 0.05, 0.8)), (1, (0.62, 0.0, 0.8))))
        d.hold('weapon', at(u, (0, (0, 1, 0.12)), (0.30, (0, 1, -0.4)), (0.36, (0, 0.8, -0.8)), (0.47, (0, 0.25, 1), 'in'), (0.62, (0, 0.3, 1)), (0.86, (0, 1, 0.3)), (1, (0, 1, 0.12))) + np.array((math.cos(r), 0, math.sin(r))) * whirl)
        d.arm('L', at(u, (0, (0.7, -0.3, 0.55)), (0.30, (0.6, 0.5, 0.7)), (0.5, (0.9, 0.3, -0.4), 'in'), (0.8, (0.7, -0.3, 0.55)), (1, (0.7, -0.3, 0.55))))

    def cast(self, u):
        """The great spell: crouches, leaps up with both arms and turns once around itself."""
        d = self.d
        crouch = at(u, (0, 0), (0.22, 1), (0.34, 0, 'in'), (0.82, 0), (0.88, 0.7), (1, 0))
        up = at(u, (0, 0), (0.22, 0), (0.38, 1, 'over'), (0.78, 1), (0.92, 0), (1, 0))
        k = 1 - 0.20 * crouch + 0.08 * up
        d.turn('root', 0, at(u, (0, 0), (0.28, 0), (0.80, 720), (1, 720)), 0, size=(1 / math.sqrt(k), k, 1 / math.sqrt(k)))
        d.turn('body', 14 * crouch - 8 * up, 0, 0)
        d.turn('head', -10 * crouch - 12 * up, 0, 0)
        d.arm('R', np.array((0.7, -0.3, 0.6)) + np.array((-0.3, 1.25, -0.4)) * up)
        d.arm('L', np.array((0.8, -0.6, 0.1)) + np.array((-0.3, 1.55, 0.1)) * up)
        d.hold('weapon', (0.05, 1, 0.1), (0, 0, 1))
        d.turn('leg.R', 0, 0, -10 - 14 * up)
        d.turn('leg.L', 0, 0, 10 + 14 * up)
        d.hop = 0.45 * bump(u, 0.26, 0.86)

    # -- working and playing

    def work(self, u):
        """One blow of the hammer in 0.55 seconds, landing at its end, with everything they have."""
        d = self.d
        up = at(u, (0, 0), (0.08, 0), (0.48, 1, 'out'), (0.66, 1), (1, 0, 'in'))
        k = at(u, (0, 0.86), (0.18, 1.02, 'out'), (0.5, 1.07), (0.72, 1.08), (1, 0.86, 'in'))
        d.turn('root', size=(1 / math.sqrt(k), k, 1 / math.sqrt(k)))
        d.turn('body', 30 - 46 * up, 10 - 24 * up, 0)
        d.turn('head', -14 + 20 * up, -8 + 16 * up, 0)
        d.arm('R', at(u, (0, (0.12, -0.25, 1)), (0.10, (0.12, -0.10, 1)), (0.48, (0.40, 0.95, -0.45)), (0.66, (0.40, 0.95, -0.5)), (0.84, (0.25, 1, 0.5), 'in'), (1, (0.12, -0.25, 1), 'line')))
        held = at(u, (0, (0, -0.20, 1)), (0.10, (0, 0.25, 1)), (0.30, (0, 1, 0.1)), (0.48, (0.1, 0.1, -1)), (0.66, (0.1, -0.2, -1)), (0.82, (0, 1, -0.1), 'in'), (1, (0, -0.20, 1), 'line'))
        front = at(u, (0, (0, -1, 0)), (0.10, (0, -1, 0)), (0.30, (0, 0, 1)), (0.48, (0, 1, 0)), (0.66, (0, 1, 0)), (0.82, (0, 0, 1)), (1, (0, -1, 0)))
        for t in ('weapon', 'pick'):
            d.hold(t, held, front)
        d.arm('L', (0.75, -0.2 + 0.5 * up, 0.5 - 0.9 * up))
        d.turn('leg.L', -18 - 16 * up, 0, 7)
        d.turn('leg.R', 20 - 4 * up, 0, -7)
        d.hop = 0.05 * bump(u, 0.60, 0.98)

    def cheer(self, u):
        """Two leaps, the second with a full turn."""
        d = self.d
        q = (u * 2) % 1
        second = u >= 0.5
        up = bump(q, 0.18, 0.86)
        k = at(q, (0, 0.84), (0.10, 0.80), (0.24, 1.12, 'out'), (0.55, 1.0), (0.80, 1.06), (0.90, 0.80, 'in'), (1, 0.84))
        yaw = at(q, (0, 0), (0.18, 0), (0.86, 360), (1, 360)) if second else 0
        d.turn('root', 0, yaw, 0, size=(1 / math.sqrt(k), k, 1 / math.sqrt(k)))
        d.hop = 0.42 * up
        shake = wave(q * 5) * 0.18
        if self.style in ('gun', 'bow', 'sling'):
            self.carry()
        d.arm('R', (0.45 + shake, 1, 0.12))
        for t in ('weapon', 'pick'):
            d.hold(t, (0.25 + shake, 1, 0.1))
        d.arm('L', (0.45 - shake, 1, 0.12))
        self.guard((0, 1, 0), (0.3, 0, 1))
        d.hold('bow', (0.2, 1, 0))
        self.arrow(None)
        d.turn('body', -8 * up, 0, 0)
        d.turn('head', -14 * up + 8 * (1 - up), 0, 8 * wave(u))
        if self.mount:
            self.seat(20 * wave(q))
        else:
            d.turn('leg.R', 24 * up, 0, -22 * up)
            d.turn('leg.L', -24 * up, 0, 22 * up)

    def dance(self, u):
        """Four beats of disco: points at the ceiling, twice to each side, and the hips never stop."""
        d = self.d
        beat = wave(u, 0, 4)
        hip = math.cos(4 * math.pi * u)
        k = 1 - 0.07 * abs(math.cos(4 * math.pi * u * 2 / 2)) + 0.03 * beat
        d.turn('root', 0, at(u, (0, 0), (0.75, 0), (1, 360)), 0, size=(1 / math.sqrt(k), k, 1 / math.sqrt(k)))
        d.turn('body', 3, 16 * hip, 12 * hip)
        d.turn('head', 8 * wave(u, 0.1, 4), -14 * hip, -16 * hip)
        point = np.array((0.85, 0.95, 0.15))
        low = np.array((0.55, -0.55, 0.75))
        first = 0.5 - 0.5 * math.cos(4 * math.pi * u)
        if self.style in ('gun', 'bow', 'sling'):
            self.carry()
        d.arm('R', low + (point - low) * (1 - first))
        for t in ('weapon', 'pick'):
            d.hold(t, (0.6 * (1 - first), 1, 0.2))
        d.arm('L', low + (point - low) * first)
        self.guard((0, 1, 0), (0.6, 0, 1))
        d.hold('bow', (0.4, 1, 0))
        self.arrow(None)
        if self.mount:
            self.seat(14 * hip)
        else:
            d.turn('leg.R', -26 * max(0, hip), 0, -6 - 16 * max(0, hip))
            d.turn('leg.L', -26 * max(0, -hip), 0, 6 + 16 * max(0, -hip))
        d.hop = 0.04 * abs(beat)

    # -- mounts: `mount` is horse, ball or deer

    def wheels(self, turns):
        for n in self.d.names:
            if n.startswith('wheel'):
                self.d.turn(n, turns * 360)

    def rear(self, degrees, lift=0.0, ahead=0.0):
        """Tips the mount up around its hind wheels."""
        d = self.d
        d.grounded = False
        back = np.array((0, 0, self.how.get('hind', -0.22)))
        r = turn(-degrees, 0, 0)
        d.turn('mount', -degrees)
        i = d.of['mount']
        d.move[i] = back * d.H - r @ (back * d.H - d.pivot[i]) - d.pivot[i] + np.array((0, lift, ahead)) * d.H

    def ride(self, u):
        d = self.d
        d.grounded = False
        self.carry()
        if self.mount == 'horse':  # rattles along on its wheels
            self.wheels(self.how.get('turns', 3) * u)
            jolt = abs(wave(u, 0, 2)) ** 3
            self.rear(5 * wave(u, 0, 2) + 1.5, 0.015 * jolt)
            d.turn('body', 6 - 9 * wave(u, 0.12, 2), 3 * wave(u), 5 * wave(u, 0.2), move=(0, 0.045 * max(0, wave(u, 0.10, 2)), 0))
            d.turn('head', -4 + 8 * wave(u, 0.22, 2), 0, -5 * wave(u, 0.3))
            self.seat(10 * wave(u, 0.1, 2), 8 * max(0, wave(u, 0.15, 2)))
            if self.style == 'lance':
                d.arm('R', (0.72, -0.35 + 0.10 * wave(u, 0.2, 2), 0.55))
                d.hold('weapon', (0.02, 0.85 + 0.1 * wave(u, 0.2, 2), 0.55), (0, -0.5, 1))
        elif self.mount == 'ball':  # one big bounce a round, on the floor from 0.86 to 0.14
            self.bounce(u, 0.42)
        else:  # rocks on its curved rockers, and that carries it on
            a = 15 * math.sin(2 * math.pi * u)
            self.rock(a, 0.03 * abs(math.cos(2 * math.pi * u)))
            d.turn('body', 4 - 0.9 * a, 0, 0, move=(0, 0.015 * abs(wave(u, 0.1)), 0))
            d.turn('head', -2 + 0.5 * a, 0, 5 * wave(u, 0.2))
            self.seat(9 * wave(u, 0.15), 5 * max(0, wave(u)))
        d.arm('L', (0.40, -0.35, 0.85))
        self.guard()

    def rock(self, a, lift=0.0, ahead=0.0):
        """Tips the deer forward by `a` degrees, rolling on rockers of radius `radius`."""
        d = self.d
        d.grounded = False
        r = self.how.get('radius', 0.9)
        d.turn('mount', a)
        i = d.of['mount']
        top = np.array((0, r, 0)) * d.H  # the middle of the circle stays at one height
        m = turn(a, 0, 0)
        d.move[i] = top - m @ (top - d.pivot[i]) - d.pivot[i] + np.array((0, lift, math.radians(a) * r + ahead)) * d.H

    def bounce(self, u, high, squash=0.34, ahead=0.0):
        d = self.d
        d.grounded = False
        air = (u - 0.14) / 0.72
        if 0 <= air <= 1:
            y = high * 4 * air * (1 - air)
            k = 1 + 0.16 * abs(1 - 2 * air) ** 2 * (1 if air < 0.5 else 0.8)
        else:
            t = (u - 0.86) / 0.28 if u > 0.5 else (u + 0.14) / 0.28
            y, k = 0, 1 - squash * math.sin(math.pi * t)
            k += 0.13 * abs(1 - 2 * t) ** 6
        w = 1 / math.sqrt(k)
        d.turn('mount', 0, 0, 0, move=(0, y, ahead), size=(w, k, w))
        # What sits on it isn't squashed with it, but gets there a little late.
        i = d.of['body']
        d.size[i] = (1 / w, 1 / k, 1 / w)
        v = math.cos(math.pi * air) if 0 <= air <= 1 else 0
        lag = 0.035 * v
        d.turn('body', 8 - 14 * v, 0, 0, move=(0, -lag / k, 0))
        d.size[i] = (1 / w, 1 / k, 1 / w)
        d.turn('head', -6 + 16 * v, 0, 4 * wave(u))
        self.seat(-18 * v, 14 * max(0, -v))

    def rest_mount(self, u):
        d = self.d
        d.grounded = False
        if self.mount == 'ball':  # never quite still
            k = 1 + 0.045 * wave(u, 0, 4)
            w = 1 / math.sqrt(k)
            d.turn('mount', 0, 0, 3 * wave(u), size=(w, k, w))
            d.size[d.of['body']] = (1 / w, 1 / k, 1 / w)
        elif self.mount == 'deer':
            self.rock(3.5 * wave(u, 0, 2))
        else:
            self.wheels(0)
            d.turn('mount', 0, 0, 0)

    def charge(self, u):
        """What the mount does in a blow."""
        d = self.d
        if self.mount == 'horse':
            up = at(u, (0, 0), (0.28, 30, 'out'), (0.36, 34), (0.49, 0, 'in'), (0.60, 7, 'out'), (0.72, 0), (1, 0))
            self.rear(up, 0, at(u, (0, 0), (0.36, -0.10), (0.50, 0.16, 'in'), (0.62, 0.17), (1, 0)))
            self.wheels(at(u, (0, 0), (0.36, -0.2), (0.50, 0.3, 'in'), (1, 0)))
            self.seat(0, up * 0.5)
        elif self.mount == 'deer':
            a = at(u, (0, 0), (0.28, -24, 'out'), (0.36, -27), (0.50, 23, 'in'), (0.60, 25), (0.78, -7), (0.90, 3), (1, 0))
            self.rock(a)
            self.seat(0, abs(a) * 0.4)
        elif self.mount == 'ball':
            q = at(u, (0, 0.0), (0.06, 0.0), (0.14, 0.14, 'line'), (0.36, 0.50, 'out'), (0.50, 0.86, 'in'), (0.62, 1.0, 'line'), (0.68, 1.0), (1, 1.0))
            arm, rest = (d.R[d.of['arm.R']].copy(), d.R[d.of['weapon']].copy()) if d.has('weapon') else (None, None)
            lean = d.R[d.of['body']].copy()
            self.bounce(q, 0.36, 0.42, at(u, (0, 0), (0.36, -0.05), (0.50, 0.14, 'in'), (0.62, 0.14), (1, 0)))
            d.R[d.of['body']] = lean
            if arm is not None:
                d.R[d.of['arm.R']], d.R[d.of['weapon']] = arm, rest
        d.grounded = False

    # -- all of them, with their length in seconds and whether they go round

    def clips(self):
        lead, after = self.how.get('lead', 0.38), self.how.get('after', 0.4)
        blow = lambda u: u / STRUCK * lead if u < STRUCK else lead + (u - STRUCK) / (LANDED - STRUCK) * STRIKE if u < LANDED else lead + STRIKE + (u - LANDED) / (1 - LANDED) * after
        out = {
            'Idle': (self.idle, 4.0, True, None),
            'Idle2': (self.scratch, 3.2, True, None),
            'Idle3': (self.tap, 3.4, True, None),
            'Idle4': (self.yawn, 4.2, True, None),
            'Walk': (self.walk, self.how.get('round', 0.4), True, None),
            'Ready': (self.ready, 0.62, True, None),
            'Attack': (self.attack, lead + STRIKE + after, False, blow),
            'Cheer': (self.cheer, 1.3, True, None),
            'Dance': (self.dance, 2.0, True, None),
        }
        if self.style == 'work':
            out |= {'Work': (self.work, 0.55, True, None), 'Haul': (self.haul, 0.44, True, None), 'Load': (self.load, 2.4, True, None)}
        if self.how.get('casts'):
            out['Cast'] = (self.cast, 1.0, False, None)
        return out


class Duck:
    """A rubber duck: a body, and a head if it has been cut."""

    def __init__(self, doll, how):
        self.d, self.how = doll, how

    def idle(self, u):
        d = self.d
        b = wave(u, 0, 2)
        shake = wave(u * 12) * (1 if 0.62 < u < 0.78 else 0)
        d.turn('root', 0, 0, 3 * wave(u), size=(1 - 0.02 * b, 1 + 0.03 * b, 1 - 0.02 * b))
        d.turn('body', 0, 12 * shake, 0)
        d.turn('head', at(u, (0, 0), (0.1, 0), (0.16, 8), (0.3, 0), (1, 0)), at(u, (0, 0), (0.12, 0), (0.18, 40, 'over'), (0.34, 40), (0.40, -40, 'over'), (0.56, -40), (0.62, 0), (1, 0)), 0)

    def walk(self, u):
        d = self.d
        hop = abs(wave(u))
        k = 0.86 + 0.26 * hop
        d.turn('root', -8 * wave(u, 0.1, 2), 0, 14 * math.cos(2 * math.pi * u), size=(1 / math.sqrt(k), k, 1 / math.sqrt(k)), move=(0, 0.16 * hop, 0))
        d.turn('head', 8 * wave(u, 0.2, 2), 0, -9 * math.cos(2 * math.pi * u))

    def attack(self, u):
        d = self.d
        tip = at(u, (0, 0), (0.30, -26), (0.36, -30), (0.50, 38, 'in'), (0.60, 40), (0.8, -6), (1, 0))
        k = at(u, (0, 1), (0.36, 1.14), (0.52, 0.80, 'in'), (0.70, 1.08), (1, 1))
        d.turn('root', tip, 0, 0, size=(1 / math.sqrt(k), k, 1 / math.sqrt(k)), move=(0, 0.10 * bump(u, 0.34, 0.5), 0.12 * bump(u, 0.38, 0.8)))
        d.turn('head', -tip * 0.4, 0, 0)

    def cheer(self, u):
        d = self.d
        q = (u * 2) % 1
        d.turn('root', 0, 360 * ease(u), 0, move=(0, 0.35 * bump(q, 0.1, 0.9), 0))

    def dance(self, u):
        d = self.d
        d.turn('root', 0, 25 * wave(u, 0, 2), 18 * wave(u, 0, 2), move=(0, 0.08 * abs(wave(u, 0, 4)), 0))
        d.turn('head', 10 * wave(u, 0, 4), 0, -24 * wave(u, 0, 2))

    def clips(self):
        return {
            'Idle': (self.idle, 4.0, True, None), 'Walk': (self.walk, 0.4, True, None), 'Attack': (self.attack, 0.9, False, None),
            'Cheer': (self.cheer, 1.2, True, None), 'Dance': (self.dance, 2.0, True, None),
        }


# ---- writing it down --------------------------------------------------------------------------------


def make(name, how):
    path = os.path.join(DATA, f'{name}.json')
    with open(path, encoding='utf-8') as f:
        about = json.load(f)
    rig = about['rig']
    doll = Doll(rig)
    ways = Duck(doll, how) if how.get('clips') == 'duck' else Ways(doll, how)
    clips, rows = {}, []
    for clip, (pose, seconds, loop, clock) in ways.clips().items():
        steps = max(2, round(seconds * RATE))
        raw, times = [], []
        for f in range(steps + 1):
            u = f / steps
            doll.clear()
            if getattr(ways, 'mount', None) and clip not in ('Walk', 'Attack', 'Ready'):
                pose(u)
                ways.rest_mount(u)
            else:
                pose(u)
            doll.settle()
            raw.append((None, ([r.copy() for r in doll.R], doll.move.copy(), doll.size.copy())))
            times.append(clock(u) if clock else u * seconds)
        clips[clip] = [len(rows), steps, round(seconds, 3)]
        rows += swing(doll, raw, times, loop) if rig.get('flaps') else [still(doll, r[1]) for r in raw]
    a = np.array([[m[:3] for m in row] for row in rows], dtype=np.float32)
    a.astype('<f2').tofile(os.path.join(DATA, f'{name}.poses'))
    about['clips'] = clips
    for k in ('lead', 'after', 'stride', 'turn', 'size', 'muzzle', 'lamp'):
        if k in how:
            about[k] = how[k]
        else:
            about.pop(k, None)
    about['works'] = how.get('clips') == 'work'
    about['mount'] = bool(how.get('mount'))
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        json.dump(about, f, separators=(',', ':'))
        f.write('\n')
    print(f'moves: {name}: {len(doll.names)} bones, {len(rows)} poses, {len(clips)} clips')


def still(doll, kept):
    doll.R, doll.move, doll.size = kept
    return doll.everywhere()


def main():
    with open(os.path.join(HERE, 'figures.json'), encoding='utf-8') as f:
        book = json.load(f)
    names = sys.argv[1:]
    if not names:
        raise SystemExit(__doc__)
    if names == ['all']:
        names = [n for n in book if os.path.exists(os.path.join(DATA, f'{n}.json'))]
    for name in names:
        make(name, book[name])


if __name__ == '__main__':
    main()
