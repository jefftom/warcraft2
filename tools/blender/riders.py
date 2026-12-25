"""The cavalry: an armoured knight on a caparisoned horse and an orc on a big wolf.

The mount hangs on the bone `body`, with neck, skull, tail and two bones per leg;
the rider's legs and seat ride on `body` too, so he never slides out of the
saddle. His torso, head, arms and weapon have their own bones.
"""

import math

from bodies import arm, bone_names, joints, orc_head
from kit import (
    C, TEAM, Group, Poser, Vector, band, carve, cone, cube, cylinder, lathe, paint, sheet, skeleton,
    slab, sphere, spline, thicken, tube, tween, wave,
)

LEGS = {'FL': (-1, 'front'), 'FR': (1, 'front'), 'HL': (-1, 'hind'), 'HR': (1, 'hind')}


def mount_rig(m, rider, weapon):
    """Bones for a mount `m` and its rider; both are dicts of joint positions."""
    def yz(p):
        return (0, *p)

    bones = [('body', yz(m['body']), yz((m['body'][0], m['body'][1] + 0.1)), 'root')]
    for part, parent in (('neck', 'body'), ('skull', 'neck'), ('tail', 'body')):
        bones.append((part, yz(m[part][0]), yz(m[part][1]), parent))
    for leg, (side, end) in LEGS.items():
        x, hip, knee, foot = m[end]
        bones.append((f'leg.{leg}', (side * x, *hip), (side * x, *knee), 'body'))
        bones.append((f'shin.{leg}', (side * x, *knee), (side * x, *foot), f'leg.{leg}'))
    y = rider['y']
    bones += [('torso', (0, y, rider['seat']), (0, y, rider['neck']), 'body'),
              ('head', (0, y, rider['neck']), (0, y, rider['top']), 'torso')]
    for side in (-1, 1):
        s, e, h = (tuple(v) for v in joints(rider, side))
        up, low, _ = bone_names(side)
        bones += [(up, s, e, 'torso'), (low, e, h, up)]
    g = joints(rider, 1)[2]
    bones.append((weapon, tuple(g), (g.x, g.y, g.z + 0.1), 'fore.R'))
    if rider.get('shield'):
        g = joints(rider, -1)[2]
        bones.append(('shield', tuple(g), (g.x, g.y, g.z + 0.1), 'fore.L'))
    return skeleton(bones)


def drape(stations, hem, flare, color, trim, ripple=0.006, arc=9):
    """Cloth over a mount's back, hanging straight down both flanks to `hem`.
    stations: [(y, z, r_side, r_up), ...] of the body underneath."""
    grid = []
    for y, z, rx, rz in stations:
        rx, rz = rx + 0.018, rz + 0.016
        drop = [hem, hem + 0.032, hem + (z - hem) * 0.55]

        def hang(sign):
            return [(sign * (rx + flare * (z - h) / (z - hem) + ripple * math.sin(y * 48)), y, h) for h in drop]

        over = [(-math.cos(a) * rx, y, z + math.sin(a) * rz) for a in (math.pi * k / (arc - 1) for k in range(arc))]
        grid.append(hang(-1) + over + hang(1)[::-1])
    cloth = sheet(grid, 0.014, color, 'body', out=lambda v: Vector((v.x, 0, v.z - hem - 0.1)))
    verts = cloth.data.vertices
    paint(cloth, trim, lambda p: all(verts[i].co.z < hem + 0.036 for i in p.vertices))
    return cloth


# ---------------------------------------------------------------------------
# Knight.

HORSE = {
    'body': (0.0, 0.64), 'neck': ((-0.24, 0.74), (-0.4, 1.0)), 'skull': ((-0.405, 1.02), (-0.6, 0.83)),
    'tail': ((0.35, 0.76), (0.45, 0.55)),
    'front': (0.082, (-0.2, 0.6), (-0.208, 0.32), (-0.2, 0.0)),
    'hind': (0.085, (0.25, 0.63), (0.305, 0.34), (0.27, 0.0)),
}
KNIGHT = {'seat': 0.83, 'neck': 1.18, 'top': 1.42, 'shoulder': (0.182, 1.145), 'elbow': 1.005, 'hand': 0.87, 'y': 0.03, 'shield': True}
LANCE_REST = (6, 0, 0)
SHIELD_REST = (0, 0, -55)


def build_horse(team):
    coat, dark = C['horse'], C['horseDark']
    trunk = [(0, -0.335, 0.685, 0.075, 0.1), (0, -0.27, 0.68, 0.128, 0.152), (0, -0.14, 0.655, 0.148, 0.165), (0, 0.02, 0.65, 0.15, 0.16),
             (0, 0.16, 0.66, 0.155, 0.165), (0, 0.28, 0.675, 0.143, 0.155), (0, 0.35, 0.68, 0.095, 0.115)]
    tube(trunk, coat, 'body', seg=18, steps=2)
    # Neck, mane, head with a steel face plate, bridle.
    tube([(0, -0.23, 0.73, 0.088, 0.135), (0, -0.325, 0.85, 0.072, 0.112), (0, -0.385, 0.955, 0.06, 0.09), (0, -0.41, 1.02, 0.048, 0.066)], coat, 'neck', seg=16, steps=2)
    crest = [(-0.13, 0.85), (-0.2, 0.905), (-0.255, 0.965), (-0.295, 1.025), (-0.33, 1.08), (-0.385, 1.115)]
    tube([(0, y, z, 0.02, 0.036) for y, z in crest], dark, 'neck', seg=8, steps=2)
    for i, (y, z) in enumerate(crest[:-1]):
        cone(0.036, 0.008, 0.1, (0.0, y + 0.03, z + 0.012), dark, 'neck', rot=(-62 + i * 5, 0, 0), seg=8, scale=(0.6, 1, 1))
    face = [(0, -0.395, 1.035, 0.048, 0.062), (0, -0.465, 1.0, 0.056, 0.068), (0, -0.55, 0.905, 0.042, 0.051), (0, -0.605, 0.84, 0.037, 0.043), (0, -0.63, 0.81, 0.034, 0.037)]
    tube(face, coat, 'skull', seg=14, steps=2)
    sphere(0.039, (0, -0.628, 0.812), dark, 'skull', scale=(1.0, 1.0, 0.95), seg=14, rings=8)
    plate = tube([(x, y, z, a + 0.008, b + 0.009) for x, y, z, a, b in face], C['steel'], 'skull', seg=16, steps=2)
    carve(plate, lambda c: (c.y + 0.465) * -0.75 + (c.z - 1.0) * 0.66 > 0.012 and c.z > 0.855 and c.y > -0.62)
    thicken(plate, 0.008)
    cone(0.018, 0.0, 0.075, (0, -0.535, 1.045), C['gold'], 'skull', rot=(48, 0, 0), seg=8)
    for s in (-1, 1):
        sphere(0.0145, (s * 0.053, -0.488, 0.985), C['black'], 'skull', scale=(0.6, 1, 1), seg=8, rings=6)
        cone(0.02, 0.0, 0.075, (s * 0.034, -0.392, 1.115), coat, 'skull', rot=(4, s * 12, 0), seg=8, scale=(1, 0.65, 1))
        sphere(0.009, (s * 0.02, -0.655, 0.822), C['black'], 'skull', seg=6, rings=5)
        sphere(0.013, (s * 0.044, -0.585, 0.825), C['gold'], 'skull', seg=8, rings=6)
        # Rein from the bit to the pommel, in team colour.
        tube([(s * 0.046, -0.55, 0.835, 0.008), (s * 0.1, -0.42, 0.83, 0.008), (s * 0.095, -0.26, 0.905, 0.008), (s * 0.05, -0.11, 0.905, 0.008)], team, 'neck', seg=6, steps=2)
    band(0.05, 0.008, (0, -0.565, 0.885), C['leatherDark'], 'skull', rot=(-48, 0, 0), scale=(0.98, 1.08, 1))
    tube([(0, 0.35, 0.765, 0.024), (0, 0.415, 0.755, 0.036), (0, 0.465, 0.65, 0.046), (0, 0.47, 0.52, 0.042), (0, 0.45, 0.4, 0.0)], dark, 'tail', seg=10, steps=2)
    for leg, (s, end) in LEGS.items():
        x, hip, knee, foot = HORSE[end]
        x *= s
        up, low = f'leg.{leg}', f'shin.{leg}'
        front = end == 'front'
        mid = ((hip[0] + knee[0]) / 2 - (0 if front else 0.02), (hip[1] + knee[1]) / 2)
        tube([(x, *hip, 0.056 if front else 0.066, 0.075 if front else 0.1), (x, *mid, 0.047, 0.056 if front else 0.066), (x, *knee, 0.036, 0.04)], coat, up, seg=12, steps=2)
        sphere(0.041, (x, *knee), coat, low, seg=12, rings=8)
        tube([(x, *knee, 0.036), (x, (knee[0] + foot[0]) / 2, 0.17, 0.028), (x, foot[0] + 0.004, 0.09, 0.034)], coat, low, seg=12, steps=2)
        lathe([(0.034, 0.12), (0.052, 0.06), (0.05, 0.05), (0.03, 0.05)][::-1], C['white'], low, loc=(x, foot[0], 0), seg=12)
        lathe([(0.052, 0.0), (0.053, 0.012), (0.044, 0.058), (0.02, 0.06)], C['hoof'], low, loc=(x, foot[0] - 0.006, 0), scale=(1, 1.12, 1), seg=12)
    # Caparison in two halves, gold-edged, with the rider's legs between them.
    line = [p[1:] for p in spline(trunk, 3)]
    drape([p for p in line if -0.33 < p[0] < -0.07], 0.36, 0.03, team, C['gold'])
    drape([p for p in line if 0.09 < p[0] < 0.36], 0.34, 0.035, team, C['gold'])
    # Saddle: seat, pommel, cantle, girth.
    sphere(0.13, (0, 0.03, 0.795), C['leather'], 'body', scale=(1.0, 1.0, 0.42), seg=18, rings=10)
    sphere(0.09, (0, -0.085, 0.86), C['leatherDark'], 'body', scale=(0.95, 0.3, 0.62), seg=14, rings=8)
    sphere(0.11, (0, 0.155, 0.875), C['leatherDark'], 'body', scale=(1.05, 0.3, 0.72), seg=16, rings=9)
    band(0.158, 0.013, (0, 0.02, 0.65), C['leatherDark'], 'body', rot=(90, 0, 0), scale=(0.98, 1.05, 1.6))


def rider_legs(path, thigh, shin, knee, r):
    """Bent legs astride the mount: path is [(x, y, z) hip, thigh, knee, ankle]."""
    for s in (-1, 1):
        a, b, c, d = [(s * x, y, z) for x, y, z in path]
        tube([(*a, r[0]), (*b, r[0] * 0.98), (*c, r[1])], thigh, 'body', seg=12, steps=2)
        sphere(r[1] * 1.18, c, knee, 'body', seg=12, rings=8)
        tube([(*c, r[1]), (*d, r[2])], shin, 'body', seg=12, steps=1)


def build_knight(team=TEAM):
    build_horse(team)
    k = KNIGHT
    y = k['y']
    rider_legs([(0.05, 0.045, 0.86), (0.155, -0.03, 0.83), (0.2, -0.1, 0.735), (0.21, -0.035, 0.5)], C['steelDark'], C['steel'], C['steel'], (0.062, 0.052, 0.044))
    for s in (-1, 1):
        cube((0.075, 0.16, 0.062), (s * 0.212, -0.062, 0.462), C['steelDark'], 'body', bevel=0.024, rot=(-6, 0, 0))
        band(0.046, 0.007, (s * 0.212, -0.06, 0.474), C['gold'], 'body', rot=(90, 0, 0), scale=(1, 1, 1))
        cube((0.016, 0.022, 0.24), (s * 0.166, -0.005, 0.64), C['leatherDark'], 'body', bevel=0.005)
    # Team surcoat over steel, with a gold belt.
    coat = [(0.135, 0.8), (0.142, 0.84), (0.12, 0.93), (0.13, 0.98), (0.142, 1.06), (0.132, 1.13), (0.095, 1.175), (0.05, 1.19)]
    lathe(coat, team, 'torso', loc=(0, y, 0), scale=(1, 0.78, 1), seg=20)
    cylinder(0.13, 0.034, (0, y, 0.925), C['gold'], 'torso', seg=20, scale=(1, 0.8, 1))
    lathe([(0.1, 1.15), (0.112, 1.158), (0.085, 1.19), (0.07, 1.205), (0.05, 1.205)], C['steel'], 'torso', loc=(0, y, 0), scale=(1, 0.86, 1), seg=18)
    # Great helm: barrel, eye slit, gold brow cross, streaming team plume.
    hz = 1.27
    lathe([(0.06, hz - 0.095), (0.09, hz - 0.09), (0.098, hz - 0.02), (0.1, hz + 0.03), (0.094, hz + 0.075), (0.07, hz + 0.105), (0.03, hz + 0.118), (0, hz + 0.12)],
          C['steel'], 'head', loc=(0, y, 0), scale=(0.96, 1.06, 1), seg=20)
    band(0.0985, 0.0075, (0, y, hz + 0.036), C['gold'], 'head', scale=(0.97, 1.07, 1))
    cube((0.124, 0.03, 0.019), (0, y - 0.096, hz + 0.008), C['black'], 'head', bevel=0.004)
    cube((0.02, 0.02, 0.15), (0, y - 0.106, hz - 0.015), C['gold'], 'head', bevel=0.005, rot=(3, 0, 0))
    for s in (-1, 1):
        for i in range(3):
            sphere(0.0065, (s * (0.03 + 0.014 * (i % 2)), y - 0.099, hz - 0.03 - 0.018 * i), C['black'], 'head', seg=6, rings=4)
    cylinder(0.02, 0.03, (0, y + 0.01, hz + 0.125), C['gold'], 'head', seg=10, bevel=0.0)
    tube([(0, y + 0.01, hz + 0.13, 0.016, 0.016), (0, y + 0.02, hz + 0.185, 0.03, 0.03), (0, y + 0.075, hz + 0.21, 0.036, 0.04), (0, y + 0.135, hz + 0.165, 0.032, 0.04),
          (0, y + 0.165, hz + 0.09, 0.022, 0.028), (0, y + 0.17, hz + 0.03, 0.0)], team, 'head', seg=10, steps=2)
    for side in (-1, 1):
        s, _, _ = joints(k, side)
        up = bone_names(side)[0]
        sphere(0.074, tuple(s), C['steel'], up, scale=(1.05, 1.05, 0.82), seg=16, rings=10)
        band(0.071, 0.009, (s.x, s.y, s.z - 0.024), C['gold'], up, scale=(1.05, 1.05, 1))
        arm(k, side, C['steelDark'], C['steelDark'], C['steelDark'], r=(0.044, 0.04, 0.035), hand=0.044, cuff=C['steel'], cuff_r=1.3)
    # Striped lance with hand guard and swallow-tailed pennon.
    with Group(joints(k, 1)[2], LANCE_REST):
        shaft = [(0.0, -0.27), (0.017, -0.265), (0.0165, -0.12), (0.0165, 0.06)] + [(0.021 - 0.012 * i / 8, 0.06 + 0.66 * i / 8) for i in range(9)] + [(0.0, 0.73)]
        lance = lathe(shaft, C['white'], 'lance', seg=10)
        paint(lance, team, lambda p: p.center.z > 0.06 and int((p.center.z - 0.06) / 0.0825) % 2 == 0)
        paint(lance, C['wood'], lambda p: p.center.z < 0.06)
        lathe([(0.018, 0.05), (0.062, 0.045), (0.064, 0.052), (0.028, 0.115), (0.018, 0.12)], C['steel'], 'lance', seg=14)
        cone(0.02, 0.0, 0.085, (0, 0, 0.755), C['steel'], 'lance', seg=8)
        flag = [(0, 0.012 + d, 0) for d in (0, 0.06, 0.12, 0.19)]
        rows = []
        for i, (_, fy, _) in enumerate(flag):
            bend = 0.014 * math.sin(i * 1.9)
            rows.append([(bend, fy, z) for z in ((0.565, 0.625, 0.685) if i < 3 else (0.585, 0.612, 0.69))])
        rows[-1][1] = (rows[-1][1][0], 0.15, 0.628)
        sheet(rows, 0.01, team, 'lance', out=lambda v: Vector((1, 0, 0)))
    # Heater shield: team field, gold rim, white chevron.
    g = joints(k, -1)[2]
    with Group((g.x, g.y, g.z), SHIELD_REST):
        heater = [(-0.105, 0.12), (0.105, 0.12), (0.108, 0.02), (0.08, -0.07), (0.0, -0.165), (-0.08, -0.07), (-0.108, 0.02)]
        slab([(x * 1.09, z * 1.08) for x, z in heater], 0.018, (0, -0.062, 0.03), C['gold'], 'shield', bevel=0.005)
        slab(heater, 0.026, (0, -0.066, 0.03), team, 'shield', bevel=0.009)
        for s in (-1, 1):
            cube((0.115, 0.012, 0.034), (s * 0.04, -0.08, 0.05), C['white'], 'shield', bevel=0.004, rot=(0, s * 38, 0))


# ---------------------------------------------------------------------------
# Wolf rider.

WOLF = {
    'body': (0.0, 0.55), 'neck': ((-0.2, 0.62), (-0.37, 0.76)), 'skull': ((-0.36, 0.77), (-0.62, 0.71)),
    'tail': ((0.31, 0.6), (0.48, 0.55)),
    'front': (0.098, (-0.19, 0.5), (-0.17, 0.25), (-0.2, 0.0)),
    'hind': (0.092, (0.2, 0.52), (0.3, 0.24), (0.225, 0.0)),
}
RAIDER = {'seat': 0.74, 'neck': 1.13, 'top': 1.36, 'shoulder': (0.225, 1.08), 'elbow': 0.93, 'hand': 0.78, 'y': 0.045}
AXE_REST = (62, 0, 0)


def tuft(at, direction, length, r, color, bone):
    d = Vector(direction).normalized()
    turned = d.to_track_quat('Z', 'Y').to_euler()
    c = Vector(at) + d * length * 0.4
    cone(r, 0.0, length, tuple(c), color, bone, rot=[math.degrees(a) for a in turned], seg=7)


def build_wolf(team):
    coat, dark, light = C['wolf'], C['wolfDark'], C['wolfLight']
    trunk = [(0, -0.285, 0.575, 0.1, 0.125), (0, -0.2, 0.575, 0.148, 0.17), (0, -0.05, 0.56, 0.138, 0.152), (0, 0.1, 0.555, 0.118, 0.127),
             (0, 0.21, 0.565, 0.124, 0.132), (0, 0.3, 0.575, 0.08, 0.092)]
    tube(trunk, coat, 'body', seg=18, steps=2)
    tube([(0, -0.24, 0.47, 0.085, 0.05), (0, -0.05, 0.435, 0.085, 0.045), (0, 0.12, 0.455, 0.07, 0.035)], light, 'body', seg=12, steps=2)
    # Thick ruff: neck plus rows of tufts.
    tube([(0, -0.19, 0.61, 0.13, 0.16), (0, -0.29, 0.69, 0.124, 0.145), (0, -0.37, 0.755, 0.1, 0.112)], dark, 'neck', seg=16, steps=2)
    axis = Vector((0, -0.77, 0.64))
    up = Vector((0, 0.64, 0.77))
    for ring, (cy, cz, r, n, size) in enumerate(((-0.2, 0.635, 0.125, 9, 0.17), (-0.29, 0.71, 0.115, 9, 0.15))):
        for i in range(n):
            a = math.radians(-125 + 250 * i / (n - 1))
            out = Vector((math.sin(a), 0, 0)) + up * math.cos(a)
            at = Vector((0, cy, cz)) + out * r * 0.8
            tuft(at, out * 0.75 - axis * 0.8, size, 0.05, dark if (i + ring) % 2 else coat, 'neck')
    sphere(0.085, (0, -0.33, 0.6), light, 'neck', scale=(1.0, 0.9, 1.25), seg=14, rings=9)
    # Head: broad skull, long snout, open jaw full of teeth, tall ears.
    tube([(0, -0.35, 0.775, 0.085, 0.08), (0, -0.43, 0.785, 0.1, 0.088), (0, -0.5, 0.755, 0.075, 0.062), (0, -0.565, 0.73, 0.047, 0.04), (0, -0.64, 0.722, 0.038, 0.031)],
         coat, 'skull', seg=16, steps=2)
    sphere(0.02, (0, -0.668, 0.738), C['black'], 'skull', scale=(1.25, 0.9, 0.9), seg=10, rings=7)
    tube([(0, -0.46, 0.705, 0.052, 0.024), (0, -0.55, 0.672, 0.037, 0.017), (0, -0.615, 0.655, 0.026, 0.013)], light, 'skull', seg=10, steps=2)
    tube([(0, -0.47, 0.722, 0.046, 0.02), (0, -0.55, 0.697, 0.031, 0.014), (0, -0.598, 0.683, 0.02, 0.008)], C['eyeRed'], 'skull', seg=8, steps=1)
    for s in (-1, 1):
        sphere(0.062, (s * 0.065, -0.425, 0.735), light, 'skull', scale=(0.75, 1.1, 0.95), seg=12, rings=8)
        for ty, h in ((-0.635, 0.042), (-0.595, 0.026), (-0.56, 0.026)):
            cone(0.01, 0.0, h, (s * (0.02 + (ty + 0.64) * 0.18), ty, 0.703 - h * 0.35), C['tusk'], 'skull', rot=(180, 0, 0), seg=6)
        cone(0.01, 0.0, 0.034, (s * 0.02, -0.605, 0.68), C['tusk'], 'skull', seg=6)
        sphere(0.0175, (s * 0.058, -0.498, 0.797), C['eyeAmber'], 'skull', scale=(0.9, 0.8, 0.75), seg=10, rings=6)
        sphere(0.008, (s * 0.062, -0.512, 0.797), C['black'], 'skull', seg=6, rings=5)
        cube((0.05, 0.03, 0.018), (s * 0.052, -0.497, 0.82), dark, 'skull', bevel=0.007, rot=(-20, s * 24, 0))
        cone(0.04, 0.0, 0.13, (s * 0.062, -0.395, 0.9), coat, 'skull', rot=(-14, s * 14, 0), seg=10, scale=(1, 0.55, 1))
        cone(0.024, 0.0, 0.088, (s * 0.063, -0.414, 0.888), dark, 'skull', rot=(-14, s * 14, 0), seg=8, scale=(1, 0.45, 1))
    # Bushy tail with a light tip.
    tail = tube([(0, 0.29, 0.6, 0.035), (0, 0.37, 0.625, 0.052), (0, 0.45, 0.59, 0.066), (0, 0.5, 0.51, 0.055), (0, 0.52, 0.42, 0.0)], coat, 'tail', seg=10, steps=3)
    paint(tail, light, lambda p: p.center.z < 0.5 and p.center.y > 0.45)
    for leg, (s, end) in LEGS.items():
        x, hip, knee, foot = WOLF[end]
        x *= s
        up_, low = f'leg.{leg}', f'shin.{leg}'
        front = end == 'front'
        mid = ((hip[0] + knee[0]) / 2 - (0 if front else 0.025), (hip[1] + knee[1]) / 2)
        tube([(x, *hip, 0.056 if front else 0.066, 0.082 if front else 0.105), (x, *mid, 0.05, 0.06 if front else 0.072), (x, *knee, 0.037, 0.041)], coat, up_, seg=12, steps=2)
        sphere(0.041, (x, *knee), coat, low, seg=10, rings=7)
        tube([(x, *knee, 0.036), (x, (knee[0] + foot[0]) / 2, 0.14, 0.032), (x, foot[0] + 0.004, 0.05, 0.036)], light, low, seg=12, steps=2)
        sphere(0.05, (x, foot[0] - 0.02, 0.03), light, low, scale=(1.05, 1.35, 0.64), seg=12, rings=8)
        for t in (-1, 0, 1):
            cone(0.01, 0.0, 0.035, (x + t * 0.027, foot[0] - 0.092 + abs(t) * 0.008, 0.016), C['black'], low, rot=(78, 0, 0), seg=6)
    # Spiked collar, team saddle blanket with a bone-coloured edge, saddle roll, girth.
    with Group((0, -0.335, 0.728), (48, 0, 0)):
        band(0.116, 0.017, (0, 0, 0), C['leatherDark'], 'neck', scale=(0.96, 1.08, 1.5))
        for i in range(7):
            a = math.radians(-90 + i * 30)
            tuft((math.sin(a) * 0.112, -math.cos(a) * 0.126, 0), (math.sin(a), -math.cos(a), 0), 0.06, 0.017, C['steel'], 'neck')
    line = [p[1:] for p in spline(trunk, 3)]
    drape([p for p in line if -0.115 < p[0] < 0.2], 0.4, 0.045, team, C['bone'], ripple=0.003)
    sphere(0.12, (0, 0.045, 0.7), C['leather'], 'body', scale=(1.0, 1.15, 0.42), seg=16, rings=9)
    tube([(-0.09, 0.185, 0.725, 0.036), (0.09, 0.185, 0.725, 0.036)], C['fur'], 'body', seg=10, steps=1, side=(0, 1, 0))
    for s in (-1, 1):
        band(0.038, 0.007, (s * 0.055, 0.185, 0.725), C['leatherDark'], 'body', rot=(0, 90, 0))


def build_wolfrider(team=TEAM):
    build_wolf(team)
    k = RAIDER
    y = k['y']
    skin, dark = C['orc'], C['orcDark']
    rider_legs([(0.06, 0.06, 0.76), (0.165, -0.01, 0.74), (0.215, -0.085, 0.655), (0.225, 0.005, 0.44)], C['leather'], skin, skin, (0.068, 0.056, 0.05))
    for s in (-1, 1):
        sphere(0.056, (s * 0.226, -0.03, 0.408), dark, 'body', scale=(0.95, 1.5, 0.6), seg=12, rings=8)
        cylinder(0.059, 0.07, (s * 0.224, -0.012, 0.485), C['linen'], 'body', rot=(23, 0, 0), seg=12, bevel=0.0)
    # Broad green torso, wide belt, crossed straps, shaggy fur collar.
    cylinder(0.168, 0.06, (0, y, 0.79), C['leatherDark'], 'torso', seg=20, scale=(1, 0.8, 1), bevel=0.012)
    cube((0.075, 0.02, 0.066), (0, y - 0.136, 0.79), C['iron'], 'torso', bevel=0.012)
    sphere(0.178, (0, y + 0.01, 0.965), skin, 'torso', scale=(1.1, 0.82, 0.98), seg=20, rings=12)
    sphere(0.135, (0, y - 0.03, 0.865), skin, 'torso', scale=(1.12, 0.95, 0.86), seg=18, rings=10)
    for s in (-1, 1):
        cube((0.046, 0.028, 0.36), (0, y - 0.15, 0.94), C['leather'], 'torso', bevel=0.008, rot=(-4, s * 38, 0))
    cylinder(0.028, 0.014, (0, y - 0.17, 0.94), C['iron'], 'torso', rot=(88, 0, 0), seg=12, bevel=0.004)
    for i in range(14):
        a = 2 * math.pi * i / 14
        d = Vector((math.sin(a), -math.cos(a) * 0.9, 0))
        tuft((d.x * 0.09, y + d.y * 0.085, 1.105 + (0.01 if i % 2 else 0)), (d.x, d.y, -0.52), 0.13, 0.044, C['fur'], 'torso')
    # Head under an iron cap with a team topknot streaming back.
    hx, hy, hz = 0, y - 0.075, 1.2
    orc_head((hx, hy, hz), skin, dark, ear=0.11, tusk=0.075)
    cap = sphere(0.108, (hx, hy + 0.01, hz + 0.03), C['iron'], 'head', scale=(1.0, 1.02, 0.86), seg=18, rings=10)
    carve(cap, lambda c: c.z > hz + 0.034)
    band(0.107, 0.012, (hx, hy + 0.01, hz + 0.042), team, 'head', scale=(1, 1.02, 1))
    cylinder(0.026, 0.034, (0, hy + 0.02, hz + 0.128), C['gold'], 'head', seg=10, bevel=0.0)
    tube([(0, hy + 0.02, hz + 0.135, 0.02, 0.02), (0, hy + 0.035, hz + 0.19, 0.034, 0.034), (0, hy + 0.095, hz + 0.215, 0.04, 0.042), (0, hy + 0.165, hz + 0.16, 0.036, 0.042),
          (0, hy + 0.2, hz + 0.07, 0.024, 0.03), (0, hy + 0.205, hz - 0.01, 0.0)], team, 'head', seg=10, steps=2)
    # Big team shoulder plates with iron rims and bone spikes.
    for side in (-1, 1):
        s, _, _ = joints(k, side)
        up = bone_names(side)[0]
        sphere(0.07, tuple(s), skin, up, seg=14, rings=9)
        pad = sphere(0.1, (s.x, s.y, s.z + 0.004), team, up, scale=(1.05, 1.05, 0.82), seg=16, rings=8)
        carve(pad, lambda c, s=s: c.z > s.z - 0.012)
        thicken(pad, 0.014)
        band(0.103, 0.01, (s.x, s.y, s.z - 0.006), C['iron'], up)
        for dx, dz, lean in ((side * 0.055, 0.062, side * 42), (side * -0.005, 0.084, side * 6)):
            cone(0.021, 0.0, 0.085, (s.x + dx, s.y, s.z + dz + 0.02), C['bone'], up, rot=(0, lean, 0), seg=8)
        arm(k, side, skin, skin, dark, r=(0.055, 0.049, 0.043), hand=0.054, cuff=C['leather'], cuff_r=1.22)
    # Long axe with one broad crescent blade.
    with Group(joints(k, 1)[2], AXE_REST):
        cylinder(0.0175, 0.62, (0, 0, 0.15), C['wood'], 'axe', seg=10, bevel=0.0)
        for z in (-0.02, 0.03, 0.29):
            cylinder(0.0225, 0.024, (0, 0, z), C['leatherDark'], 'axe', seg=10, bevel=0.0)
        blade = [(-0.03, -0.045), (0.04, -0.045), (0.1, -0.13), (0.155, -0.155), (0.182, -0.06), (0.184, 0.05), (0.158, 0.135), (0.1, 0.11), (0.04, 0.045), (-0.03, 0.045)]
        slab(blade, 0.03, (0, 0, 0.375), C['steelDark'], 'axe', rot=(0, 0, -90), bevel=0.01)
        cone(0.028, 0.0, 0.1, (0, 0.07, 0.375), C['iron'], 'axe', rot=(-90, 0, 0), seg=8)
        cone(0.02, 0.0, 0.07, (0, 0, 0.49), C['steel'], 'axe', seg=8)


# ---------------------------------------------------------------------------
# Clips.

STRIDE = 1.6  # tiles covered by one Walk cycle


def foot_path(u, reach, duty, lift):
    """(forward offset, height) of a galloping foot: on the ground for `duty` of the cycle."""
    u %= 1.0
    if u < duty:
        return reach * (1 - 2 * u / duty), 0.0
    t = (u - duty) / (1 - duty)
    return -reach * math.cos(math.pi * t), lift * math.sin(math.pi * t) ** 0.8


def mount_motion(m):
    """Leg placement for a mount: returns set_feet(pose, {leg: (forward, up)})."""
    def set_feet(pose, offsets=None):
        for leg, (side, end) in LEGS.items():
            x, _, _, foot = m[end]
            fwd, up = (offsets or {}).get(leg, (0, 0))
            bend = (0, -1, 0) if end == 'front' and m is HORSE else (0, 1, 0)
            pose.limb(f'leg.{leg}', f'shin.{leg}', (side * x, foot[0] - fwd, up), pole=bend, rest_pole=bend)

    return set_feet


def rider_clips(m, seconds, rider_idle, rider_ride, rider_attack, spring):
    """spring: how much the mount's body pitches in the gallop, in degrees."""
    set_feet = mount_motion(m)
    duty = 0.26
    reach = STRIDE * duty / 2

    def idle(pose, u):
        s = wave(u)
        pose.turn('body', 0.4 * s, move=(0, 0, -0.012 + 0.004 * wave(u, 0.2)))
        pose.turn('neck', 3 + 3 * wave(u, 0.1), 0, 3 * wave(u, 0.35))
        pose.turn('skull', 2 - 3 * wave(u, 0.2), 0, 5 * wave(u, 0.35))
        pose.turn('tail', 3, 0, 14 * s)
        set_feet(pose)
        rider_idle(pose, u)

    def walk(pose, u):
        pitch = -spring * math.cos(2 * math.pi * (u - 0.1))
        pose.turn('body', pitch, move=(0, 0, -0.045 + 0.022 * math.cos(2 * math.pi * (u - 0.9))))
        pose.turn('neck', 7 - pitch * 0.9)
        pose.turn('skull', -5 + 4 * math.cos(2 * math.pi * (u - 0.3)))
        pose.turn('tail', 34 + 9 * math.cos(2 * math.pi * (u - 0.3)), 0, 5 * wave(u))
        shift = {'HL': 0.0, 'HR': 0.1, 'FL': 0.42, 'FR': 0.53}
        set_feet(pose, {leg: foot_path(u - d, reach, duty, 0.15 if leg[0] == 'F' else 0.12) for leg, d in shift.items()})
        rider_ride(pose, u, pitch)

    def attack(pose, u):
        rear = tween(u, (0, 0.0), (0.2, 1.0, 'out'), (0.36, 0.0, 'in'), (1, 0.0))
        lunge = tween(u, (0.16, 0.0), (0.36, 1.0, 'in'), (0.5, 1.0), (1, 0.0))
        pose.turn('body', -11 * rear + 3 * lunge, move=(0, 0.03 * rear - 0.05 * lunge, 0.012 * rear - 0.022 * lunge - 0.012))
        pose.turn('neck', 3 + 5 * rear + 8 * lunge)
        pose.turn('skull', 2 + 6 * rear - 6 * lunge)
        pose.turn('tail', 3 + 24 * rear)
        set_feet(pose, {'FL': (0.05 * rear, 0.13 * rear), 'FR': (0.09 * rear, 0.16 * rear)})
        rider_attack(pose, u)

    def clips(arm_obj):
        pose = Poser(arm_obj)
        made = [pose.clip('Idle', 2.6, idle), pose.clip('Walk', seconds, walk), pose.clip('Attack', 0.85, attack)]
        pose.relax()
        return made

    return clips


def knight_clips():
    shield_at, shield_aim = (-0.225, -0.115, 0.985), (4, -4, -48)
    upright, upright_aim = (0.235, -0.12, 0.985), (9, 5, 0)

    def guard(pose, sway=0.0):
        pose.reach('L', (shield_at[0], shield_at[1], shield_at[2] + sway))
        pose.aim('shield', shield_aim, SHIELD_REST)

    def idle(pose, u):
        s = wave(u)
        pose.turn('torso', 1 + wave(u, 0.15), 0, 2 * s)
        pose.turn('head', 0, 0, 12 * wave(u, 0.1))
        pose.reach('R', upright)
        pose.aim('lance', (upright_aim[0] + s, upright_aim[1], 0), LANCE_REST)
        guard(pose, 0.004 * s)

    def ride(pose, u, pitch):
        pose.turn('torso', 9 - pitch * 0.9)
        pose.turn('head', -7)
        bounce = 0.012 * math.cos(2 * math.pi * (u - 0.8))
        pose.reach('R', (0.232, -0.13, 0.965 + bounce))
        pose.aim('lance', (36 + 3 * math.cos(2 * math.pi * (u - 0.2)), 3, 0), LANCE_REST)
        guard(pose, bounce)

    def attack(pose, u):
        # Lower the lance, thrust, raise it again.
        tip, yaw = tween(u, (0, (1, 0)), (0.2, (-8, 24), 'out'), (0.36, (18, -20), 'in'), (0.52, (17, -18)), (1, (1, 0)))
        pose.turn('torso', tip, 0, yaw)
        pose.turn('head', -tip * 0.7, 0, -yaw * 0.9)
        pose.reach('R', tween(u, (0, upright), (0.2, (0.225, 0.02, 0.96), 'out'), (0.36, (0.17, -0.235, 1.02), 'in'), (0.52, (0.17, -0.23, 1.02)), (1, upright)))
        down = tween(u, (0, 0.0), (0.2, 1.0), (0.56, 1.0), (1, 0.0))
        aim = tween(down, (0, upright_aim, 'line'), (1, (93, 0, 0), 'line'))
        pose.aim('lance', aim, LANCE_REST)
        guard(pose)

    return rider_clips(HORSE, 0.55, idle, ride, attack, spring=5)


def wolfrider_clips():
    hold = (-0.15, -0.2, 0.885)
    rest_at, rest_aim = (0.262, -0.13, 0.87), (24, 10, 0)

    def idle(pose, u):
        s = wave(u)
        pose.turn('torso', 8 + 1.5 * wave(u, 0.15), 0, 3 * s)
        pose.turn('head', -6, 0, 13 * wave(u, 0.1))
        pose.reach('R', (rest_at[0], rest_at[1], rest_at[2] + 0.006 * s))
        pose.aim('axe', (rest_aim[0] + 3 * s, rest_aim[1], 0), AXE_REST)
        pose.reach('L', hold)

    def ride(pose, u, pitch):
        pose.turn('torso', 19 - pitch * 0.8)
        pose.turn('head', -15)
        beat = math.cos(2 * math.pi * (u - 0.8))
        pose.reach('R', (0.285, -0.06, 0.88 + 0.016 * beat))
        pose.aim('axe', (14 + 7 * beat, 20, 0), AXE_REST)
        pose.reach('L', hold)

    def attack(pose, u):
        # Overhead, then a chop down past the wolf's shoulder.
        tip, yaw = tween(u, (0, (8, 0)), (0.18, (-6, 20), 'out'), (0.36, (26, -22), 'in'), (0.52, (25, -20)), (1, (8, 0)))
        pose.turn('torso', tip, 0, yaw)
        pose.turn('head', -tip * 0.7, 0, -yaw * 0.8)
        pose.reach('R', tween(u, (0, rest_at), (0.18, (0.275, 0.02, 1.34), 'out'), (0.27, (0.265, -0.24, 1.2), 'line'), (0.36, (0.23, -0.25, 0.95), 'line'),
                              (0.52, (0.22, -0.24, 0.93)), (1, rest_at)))
        pitch = tween(u, (0, rest_aim[0]), (0.18, -58, 'out'), (0.36, 104, 'in'), (0.54, 106), (1, rest_aim[0]))
        pose.aim('axe', (pitch, rest_aim[1] * tween(u, (0, 1.0), (0.18, 0.0), (0.5, 0.0), (1, 1.0)), 0), AXE_REST)
        pose.reach('L', tween(u, (0, hold), (0.18, (-0.22, -0.2, 0.96)), (0.36, (-0.27, -0.02, 0.86)), (0.52, (-0.27, -0.02, 0.86)), (1, hold)))

    return rider_clips(WOLF, 0.5, idle, ride, attack, spring=8)


FIGURES = {
    'human_knight': (build_knight, lambda: mount_rig(HORSE, KNIGHT, 'lance'), knight_clips()),
    'orc_wolfrider': (build_wolfrider, lambda: mount_rig(WOLF, RAIDER, 'axe'), wolfrider_clips()),
}
