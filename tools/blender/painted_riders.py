"""The riders among the painted figures: a skeleton for a mount with someone in the saddle,
what each of its bones moves, and the clips. painted.py uses this for figures with a `mount`.

The rider's hips and legs are one with the saddle, so the mount carries them: `body` is
the front of its trunk, `rear` the back. Each of its legs has three bones: down to the knee
or the hock, down to the fetlock, and the hoof or the paw. Walk is a gallop: the hind
legs land, then the front ones, then nobody touches the ground.
"""
import math

import numpy as np
from mathutils import Vector

from kit import tween, wave
from painted_moves import FORWARD, RIGHT, Moves, side

RIDER = ('torso', 'head', 'arm.L', 'arm.R', 'fore.L', 'fore.R')
LEGS = [(which, n) for which in ('front', 'hind') for n in ('L', 'R')]


def bones_of(spec):
    """(name, head, tail, parent) for painted.py. In `mount` and for the rider's middle, points are (y, z)."""
    H, mount = spec['height'], spec['mount']
    up = lambda v: tuple(c * H for c in v)
    mid = lambda v: up((0, *v))
    bones = [
        ('body', mid(mount['middle']), mid(mount['chest']), 'root'),
        ('rear', mid(mount['middle']), mid(mount['tail'][0]), 'body'),
        ('neck', mid(mount['neck']), mid(mount['poll']), 'body'),
        ('skull', mid(mount['poll']), mid(mount['nose']), 'neck'),
        ('torso', mid(spec['waist']), mid(spec['neck']), 'body'),
        ('head', mid(spec['neck']), mid(spec['top']), 'torso'),
    ]
    for i, (a, b) in enumerate(zip(mount['tail'], mount['tail'][1:]), 1):
        bones.append((f'tail{i}', mid(a), mid(b), f'tail{i - 1}' if i > 1 else 'rear'))
    for which, n in LEGS:
        s = RIGHT if n == 'R' else -RIGHT
        spots = [up(side(p, s)) for p in mount[which]]
        parent = 'body' if which == 'front' else 'rear'
        for i, (a, b) in enumerate(zip(spots, spots[1:]), 1):
            name = f'{which}{i}.{n}'
            bones.append((name, a, b, parent))
            parent = name
    for s, n in ((-RIGHT, 'L'), (RIGHT, 'R')):
        shoulder, elbow, fist = (up(side(spec[k], s)) for k in ('shoulder', 'elbow', 'fist'))
        bones += [(f'arm.{n}', shoulder, elbow, 'torso'), (f'fore.{n}', elbow, fist, f'arm.{n}')]
        part = {'R': 'weapon', 'L': 'shield'}[n]
        if part in spec['gear']:
            bones.append((part, fist, (fist[0], fist[1] - 0.15, fist[2]), f'fore.{n}'))
    return bones


def smooth(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def settle(w, at, tint, spec, order):
    """Puts right what the automatic weights `w` ([point][bone]) mix up between the two.

    `at`: the points, in heights of the figure; `tint`: their colors. For the other numbers see painted.py."""
    x, y, z = at.T
    r, g, b = tint.T
    x = np.abs(x)
    of = order.index
    mount = spec['mount']
    trunk = 1 - smooth((y - mount['middle'][0]) / 0.16 + 0.5)  # how much of the trunk goes with its front
    front, back, low = spec['rider']
    out, boots, down, first, last = spec['drape']
    waist = spec['waist'][1]
    theirs = [of(b) for b in RIDER]
    its = [i for i, b in enumerate(order) if b not in RIDER and b not in spec['gear']]

    def carried(where):
        w[where] = 0
        w[where, of('body')] = trunk[where]
        w[where, of('rear')] = 1 - trunk[where]

    rider = (z > low) & ((y > front) & (y < back) | (z > waist + 0.12) & (y > front - 0.02))
    rider |= (x > spec['arms']) & (y > front - 0.02) & (z > spec['fist'][2] - 0.055)
    arms = w[:, [of(b) for b in RIDER if '.' in b]].sum(1) / np.maximum(w.sum(1), 1e-6)
    # The mount: nothing of it moves with the rider.
    mine = w[:, its].sum(1)
    lost = ~rider & (mine < 0.05)
    w[np.ix_(np.nonzero(~rider)[0], theirs)] = 0
    carried(lost)
    # Everything that hangs from the saddle keeps still beside the legs.
    red, cream = r > 1.7 * np.maximum(g, b), (b > 0.45 * r) & (b < 0.86 * r) & (r > 0.3)
    cream &= (z < low) & ((y < last - 0.05) | (x > 0.055))  # not the tail
    hanging = ~rider & (z > down) & (y > first) & (y < last) & ((x > out) & (z > boots) | (z > waist - 0.15) | red | cream)
    carried(hanging)
    if 'covered' in mount:  # above this the hind quarters keep still under a long cloth
        still = smooth((z - mount['covered']) / 0.08 + 0.5) * (~rider & (y > mount['middle'][0]) & (y < last))
        w[:, [of(b) for b in order if b not in ('body', 'rear')]] *= (1 - still)[:, None]
        w[:, of('body')] = w[:, of('body')] * (1 - still) + trunk * still
        w[:, of('rear')] = w[:, of('rear')] * (1 - still) + (1 - trunk) * still
    # The rider: from the waist up torso, head and arms, below that the saddle.
    w[np.ix_(np.nonzero(rider)[0], its)] = 0
    share = np.maximum(smooth((z - waist) / 0.07 + 0.5), smooth(arms * 2 - 0.5))
    none = rider & (w[:, theirs].sum(1) < 1e-4)
    w[none, of('torso')] = 1
    total = np.maximum(w.sum(1), 1e-6)
    for i in theirs:
        w[rider, i] *= (share / total)[rider]
    w[rider, of('body')] = (1 - share)[rider]
    if 'plate' in spec:  # shoulder plates in one piece
        far, bottom = spec['plate']
        for s, n in ((-RIGHT, 'L'), (RIGHT, 'R')):
            plate = rider & (at[:, 0] * s > far) & (z > bottom)
            w[plate] = 0
            w[plate, of(f'arm.{n}')], w[plate, of('torso')] = 0.55, 0.45
    wide, above = spec['helmet']
    skull = rider & (x < wide) & (z > above)
    w[skull] = 0
    w[skull, of('head')] = 1
    for much in mount.get('stiff', ()):  # (bone, front, back, bottom, top): all of the mount in there
        name, y0, y1, z0, z1 = much
        box = ~rider & (y > y0) & (y < y1) & (z > z0) & (z < z1)
        w[box] = 0
        w[box, of(name)] = 1


class Rides(Moves):
    """Poses for a mount and its rider; see Moves."""

    def __init__(self, arm, spec):
        super().__init__(arm, spec)
        H, mount = self.H, spec['mount']
        self.feet = {k: Vector(mount[k][2]) * H for k in ('front', 'hind')}
        self.toes = {k: Vector(mount[k][3]) * H - self.feet[k] for k in ('front', 'hind')}  # seen from there
        self.tails = [b for b in self.pose.order if b.startswith('tail')]
        self.mount = mount

    def trunk(self, pitch=0.0, y=0.0, z=0.0, bend=0.0, yaw=0.0, roll=0.0):
        """Pitch: nose down. Bend: the hind quarters drawn in under it."""
        self.turn('body', pitch, roll, yaw, move=(0, y * self.H, z * self.H))
        self.turn('rear', -bend, 0, 0)

    def paw(self, which, n, dy=0.0, dz=0.0, curl=0.0, roll=1.0):
        """A foot, from where it stands at rest: y back, z up, in heights of the figure. Curl: its
        sole turns back, over a toe that stays where it is as far as `roll` says."""
        s = RIGHT if n == 'R' else -RIGHT
        spot = Vector(side(self.feet[which], s)) + Vector((0, dy, dz)) * self.H
        if curl > 0:
            toe, c, d = self.toes[which], math.cos(math.radians(curl)), math.sin(math.radians(curl))
            spot += Vector((0, toe.y * (1 - c) + toe.z * d, toe.z * (1 - c) - toe.y * d)) * roll
        pole = (0, -1, 0) if which == 'front' else (0, 1, 0)
        self.pose.limb(f'{which}1.{n}', f'{which}2.{n}', spot, pole=pole, rest_pole=pole)
        self.aim(f'{which}3.{n}', (curl, 0, 0))

    def plant(self, **moved):
        for which, n in LEGS:
            self.paw(which, n, *moved.get(f'{which}_{n}', ()))

    def swish(self, lift, sideways=0.0, more=0.6):
        for i, name in enumerate(self.tails):
            self.turn(name, lift * more ** i, 0, sideways * (1 + 0.5 * i))

    def look(self, neck, skull=0.0, yaw=0.0):
        """Neck and head of the mount: down with positive numbers."""
        self.turn('neck', neck, 0, yaw * 0.6)
        self.turn('skull', skull, 0, yaw * 0.4)


def step(q, duty, reach, lift, curl):
    """Where a foot is at `q` of its round, which begins as it lands: (y, z, curl, roll)."""
    if q < duty:
        t = q / duty
        return -reach + 2 * reach * t, 0, 35 * max(0, t - 0.6) / 0.4 - 10 * max(0, 0.25 - t) / 0.25, 1
    t = (q - duty) / (1 - duty)
    air = math.sin(math.pi * t ** 0.85)
    return reach * math.cos(math.pi * t), lift * air, 35 * (1 - t) ** 2 + curl * air - 10 * t ** 3, (1 - t) ** 3


def riding_clips(m, held, ways):
    """`held`: how the weapon is carried. `ways`: what differs from mount to mount."""
    H, out, turn, hand, hold = m.H, m.out, m.turn, m.hand, m.hold
    shield = 'shield' in m.gear
    ready = ways['ready'] and out(*ways['ready'])
    reins = out(*ways['reins'])

    def cover(rx, ry, rz):
        if shield:
            m.aim('shield', (rx, ry, rz))

    def idle(_, u):
        s, b = wave(u), wave(u, 0.25)
        toss = max(0, wave(u, -0.1)) ** 3
        m.trunk(0.4 * b, 0, 0.003 * b)
        m.plant()
        m.look(ways['idle'] + 2 * b - 5 * toss, 3 * b + 9 * toss, 5 * wave(u, 0.4))
        m.swish(4 + 4 * b, 9 * s)
        turn('torso', 2 + 1.2 * b, 0, 3 * s)
        turn('head', -2 - b, 0, -5 * s + 9 * wave(u, 0.6))
        hand('R', ready[0], ready[1] + 0.004 * s, ready[2] + 0.008 * b)
        hold(held[0] + 1.5 * s, held[1] - 2 * b, held[2])
        hand('L', reins[0], reins[1] + 0.006 * s, reins[2] + 0.006 * b)
        cover(-4 + b, 0, -30 + 3 * s)

    def gallop(_, u):
        duty, stride, lift = ways['duty'], ways['stride'] / H, ways['lift']
        reach = duty * stride / 2
        up = math.cos(2 * math.pi * (u - 0.88))  # highest when nobody touches the ground
        pitch = -ways['pitch'] * math.cos(2 * math.pi * (u - 0.10))
        draw = ways['bend'] * math.cos(2 * math.pi * (u - 0.92))
        m.trunk(pitch, 0, -ways['sink'] + ways['bob'] * up, draw)
        for which, n in LEGS:
            q = (u - ways['beats'][f'{which}_{n}']) % 1
            y, z, curl, roll = step(q, duty, reach, lift[which], ways['curl'][which])
            m.paw(which, n, y + ways['under'][which], z, curl, roll)
        late = math.cos(2 * math.pi * (u - 0.20))
        m.look(ways['stretch'] + ways['nod'] * late, -ways['stretch'] * 0.5 - ways['nod'] * 0.6 * late)
        m.swish(ways['stream'] + 9 * math.cos(2 * math.pi * (u - 0.45)), 3 * wave(u))
        lean = ways['lean']
        turn('torso', lean - pitch * 0.9 + 3 * late, 0, 2 * wave(u))
        turn('head', -lean * 0.8 - 2 * late, 0, 0)
        hand('R', ready[0], ready[1] - 0.02 * H, ready[2] + (0.012 - 0.016 * late) * H)
        hold(held[0] + ways['tip'] + 4 * late, held[1], held[2])
        hand('L', reins[0], reins[1] - 0.01 * H * late, reins[2] - 0.01 * H * late)
        cover(-2 + 3 * late, 0, -30)

    def thrust(_, u):
        """With a lance: under the arm, back, and then the weight of both behind it."""
        low, back, far = (out(*v) for v in ways['lance'])
        pitch = tween(u, (0, 0), (0.34, -7, 'out'), (0.5, 4, 'in'), (0.66, 3), (1, 0))
        ahead = tween(u, (0, 0), (0.34, 0.035), (0.5, -0.07, 'in'), (0.66, -0.065), (1, 0))
        paw = tween(u, (0, 0), (0.34, 1), (0.5, 0, 'in'), (1, 0))
        m.trunk(pitch, ahead, tween(u, (0, 0), (0.34, 0.012), (0.5, -0.015), (1, 0)), tween(u, (0, 0), (0.34, 5), (0.5, -3), (1, 0)))
        ground = tween(u, (0, 0), (0.34, 0), (0.5, -0.09, 'in'), (0.7, -0.09), (1, 0))
        m.plant(front_L=(ground - 0.05 * paw, 0.10 * paw + tween(u, (0.7, 0), (0.85, 0.03), (1, 0)), 60 * paw))
        m.look(tween(u, (0, 0), (0.34, -9), (0.5, 9), (0.7, 7), (1, 0)), tween(u, (0, 0), (0.34, 12), (0.5, 0), (1, 0)))
        m.swish(tween(u, (0, 6), (0.34, 10), (0.52, 34), (1, 6)), 0)
        lean = tween(u, (0, 8), (0.34, 1, 'out'), (0.5, 21, 'in'), (0.66, 19), (1, 8))
        yaw = tween(u, (0, -14), (0.34, -30, 'out'), (0.5, 24, 'in'), (0.66, 22), (1, -14))
        turn('torso', lean, 0, yaw)
        turn('head', -lean * 0.7, 0, -yaw)
        hand('R', *tween(u, (0, low), (0.35, back, 'out'), (0.5, far, 'in'), (0.64, far), (1, low)))
        level = ways['level']
        hold(*tween(u, (0, (level - 8, 0, 0)), (0.35, (level - 3, 0, 0), 'out'), (0.5, (level, 0, 0), 'in'), (0.64, (level, 0, 0)), (1, (level - 8, 0, 0))))
        guard, wide = out(-0.10, -0.74, -0.22), out(0.30, -0.52, -0.28)
        if not shield:
            guard = wide = reins
        hand('L', *tween(u, (0, guard), (0.35, guard), (0.5, wide), (0.66, wide), (1, guard)))
        cover(*tween(u, (0, (-6, 0, -10)), (0.35, (-8, 0, -6)), (0.5, (0, 0, -44)), (0.66, (0, 0, -44)), (1, (-6, 0, -10))))

    def chop(_, u):
        """With an axe: the mount rears a little, then both come down on the enemy."""
        pitch = tween(u, (0, 0), (0.34, -9, 'out'), (0.5, 6, 'in'), (0.66, 5), (1, 0))
        ahead = tween(u, (0, 0), (0.34, 0.04), (0.5, -0.08, 'in'), (0.66, -0.075), (1, 0))
        paw = tween(u, (0, 0), (0.34, 1), (0.5, 0, 'in'), (1, 0))
        m.trunk(pitch, ahead, tween(u, (0, -0.01), (0.34, 0.01), (0.5, -0.03), (0.66, -0.028), (1, -0.01)), tween(u, (0, 0), (0.34, 7), (0.5, -4), (1, 0)))
        far = tween(u, (0, 0), (0.34, 0), (0.5, -0.08, 'in'), (0.7, -0.08), (1, 0))
        back = tween(u, (0.7, 0), (0.85, 0.03), (1, 0))
        m.plant(front_L=(far - 0.05 * paw, 0.09 * paw + back, 45 * paw), front_R=(far * 0.5, 0.03 * paw + back * 0.5, 20 * paw))
        m.look(tween(u, (0, 6), (0.34, -10), (0.5, 16), (0.66, 14), (1, 6)), tween(u, (0, 0), (0.34, 4), (0.5, -10), (0.66, -8), (1, 0)))
        m.swish(tween(u, (0, 10), (0.34, 16), (0.52, 36), (1, 10)), 0)
        lean = tween(u, (0, 7), (0.34, -10, 'out'), (0.52, 30, 'in'), (0.68, 27), (1, 7))
        yaw = tween(u, (0, 0), (0.34, -24, 'out'), (0.52, 6, 'in'), (0.68, 6), (1, 0))
        turn('torso', lean, 0, yaw)
        turn('head', -lean * 0.75, 0, -yaw * 0.8)
        hand('R', *tween(
            u, (0, ready), (0.2, out(0.36, -0.33, 0.35)), (0.36, out(0.26, 0.18, 0.88), 'out'), (0.45, out(0.40, -0.56, 0.55), 'in'),
            (0.54, out(0.60, -0.70, -0.30), 'line'), (0.68, out(0.60, -0.66, -0.36)), (1, ready)))
        hold(*tween(
            u, (0, held), (0.2, (-20, 0, 25)), (0.36, (-48, 0, 0), 'out'), (0.45, (25, 0, 0), 'in'),
            (0.54, (112, 0, 14), 'line'), (0.68, (116, 0, 14)), (1, held)))
        hand('L', *reins)

    return {'Idle': (2.8, idle), 'Walk': (0.6, gallop), 'Attack': (0.8, thrust if ways['blow'] == 'thrust' else chop)}


def clips_of(arm, spec):
    """Bakes the clips of a rider: { name: action }."""
    m = Rides(arm, spec)
    ways = spec['ways']
    clips = {name: m.pose.clip(name, seconds, fn) for name, (seconds, fn) in riding_clips(m, ways['held'], ways).items()}
    m.pose.relax()
    return clips
