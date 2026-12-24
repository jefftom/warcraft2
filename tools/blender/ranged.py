"""The missile troops: a hooded human archer and a lean orc axe thrower.

The game launches the projectile on the first tick of the attack, so both Attack
clips open at the release: the arrow or axe leaves within the first tenth of the
clip, and the rest is follow-through and reaching for the next one. The bones
`arrow` and `axe` shrink to nothing while the hand is empty.
"""

import math

from bodies import arm, bone_names, human_head, joints, legs, orc_head
from kit import (
    C, TEAM, Group, Poser, Vector, band, build_rig, carve, cone, cube, cylinder, footing, lathe, sheet,
    slab, sphere, thicken, tube, turn, tween, wave, wrap,
)

GONE = 0.001  # scale of a thrown weapon

# ---------------------------------------------------------------------------
# Archer. The bow rides on its own bone in the +X fist; its two string halves
# stretch from the limb tips to wherever the drawing hand holds the nock.

BOW_REST = (8, 0, 0)
TIP_Y, TIP_Z = 0.085, 0.3  # limb tip relative to the grip, the string side is +Y


def archer_rig():
    rig = {'hips': 0.45, 'neck': 0.8, 'top': 1.08, 'shoulder': (0.18, 0.755), 'elbow': 0.615, 'hand': 0.47, 'hipX': 0.068}
    g = joints(rig, 1)[2]

    def on_bow(y, z):
        a = math.radians(BOW_REST[0])
        return (g.x, g.y + y * math.cos(a) - z * math.sin(a), g.z + y * math.sin(a) + z * math.cos(a))

    nock = on_bow(TIP_Y, 0)
    rig['extra'] = [
        ('bow', tuple(g), on_bow(0, 0.1), 'fore.R'),
        ('string.T', on_bow(TIP_Y, TIP_Z), nock, 'bow'),
        ('string.B', on_bow(TIP_Y, -TIP_Z), nock, 'bow'),
        ('arrow', nock, on_bow(-0.25, 0), 'bow'),
    ]
    return rig


ARCHER = archer_rig()


def build_archer(team=TEAM):
    p = ARCHER
    legs(p, C['green'], C['leather'], C['leatherDark'], r=(0.053, 0.047), boot=C['leatherDark'])
    # Leather jerkin over a linen skirt, crossed quiver strap.
    skirt = [(0.146, 0.36), (0.14, 0.42), (0.118, 0.52)]
    jerkin = [(0.112, 0.49), (0.122, 0.54), (0.135, 0.64), (0.13, 0.71), (0.1, 0.765), (0.055, 0.8), (0.045, 0.81)]
    lathe(skirt, C['green'], 'hips', scale=(1, 0.8, 1), seg=20)
    lathe([(0.14, 0.345), (0.151, 0.35), (0.151, 0.368), (0.14, 0.372)], team, 'hips', scale=(1, 0.8, 1), seg=20)
    lathe(jerkin, C['leather'], 'torso', scale=(1, 0.76, 1), seg=20)
    cylinder(0.13, 0.036, (0, 0, 0.512), C['leatherDark'], 'torso', seg=20, scale=(1, 0.8, 1))
    cube((0.042, 0.018, 0.04), (0, -0.106, 0.512), C['gold'], 'torso', bevel=0.007)
    for z in (0.575, 0.615, 0.655):
        cube((0.05, 0.012, 0.01), (0, -0.103 - (z - 0.575) * 0.05, z), C['linen'], 'torso', bevel=0.003)
    # Hood: a shell around the head with a drooping peak, over a shoulder mantle.
    human_head(hair=C['blond'], beard=None, nose=C['skinShade'])
    hood = tube([(0, -0.012, 0.79, 0.092, 0.098), (0, 0.0, 0.85, 0.112, 0.114), (0, 0.006, 0.91, 0.113, 0.118),
                 (0, 0.02, 0.965, 0.095, 0.1), (0, 0.055, 1.015, 0.055, 0.06), (0, 0.1, 1.045, 0.024, 0.026), (0, 0.15, 1.04, 0.007, 0.007)],
                team, 'head', seg=18, steps=2, round_ends=(False, True))
    carve(hood, lambda c: c.y > -0.055 or c.z > 0.965 or abs(c.x) > 0.078)
    thicken(hood, 0.016)
    mantle = [(0.196, 0.655), (0.202, 0.662), (0.188, 0.71), (0.15, 0.765), (0.1, 0.805), (0.085, 0.83), (0.07, 0.835)]
    lathe(mantle, team, 'torso', scale=(1, 0.74, 1), seg=22)
    band(0.2, 0.0085, (0, 0, 0.66), C['gold'], 'torso', scale=(1, 0.74, 1))
    sphere(0.022, (0, -0.108, 0.775), C['gold'], 'torso', scale=(1, 0.6, 1), seg=12, rings=8)
    # Short cape down the back.
    sheet([[(x * w, y + 0.02 * (1 - (x / 0.16) ** 2) + (0.75 - z) * 0.045 * math.cos(x * 59), z) for x in (-0.16, -0.107, -0.053, 0, 0.053, 0.107, 0.16)]
           for z, y, w in ((0.7, 0.115, 0.95), (0.6, 0.135, 1.0), (0.48, 0.155, 1.08), (0.36, 0.18, 1.18))],
          0.014, team, 'torso', out=lambda v: Vector((0, 1, 0)))
    # Quiver slung across the back, arrows by the drawing hand's shoulder.
    with Group((-0.02, 0.185, 0.6), (-6, -24, 0)):
        lathe([(0.036, -0.17), (0.042, -0.165), (0.05, 0.1), (0.054, 0.105), (0.054, 0.125), (0.046, 0.128)], C['leather'], 'torso', seg=14)
        for z in (-0.12, 0.07):
            band(0.049, 0.007, (0, 0, z), C['gold'], 'torso')
        for i, (x, y) in enumerate(((-0.02, -0.014), (0.021, -0.012), (0.0, 0.02), (-0.001, -0.03), (0.024, 0.016))):
            h = 0.2 + 0.012 * (i % 3)
            cylinder(0.005, 0.12, (x, y, h - 0.05), C['woodLight'], 'torso', seg=6, bevel=0.0)
            for a in (0, 60, 120):
                cube((0.03, 0.004, 0.05), (x, y, h), C['white'], 'torso', bevel=0.0, rot=(0, 0, a + i * 20))
    # Team shoulders, linen sleeves, leather bracers.
    for side in (-1, 1):
        s, _, _ = joints(p, side)
        sphere(0.06, tuple(s), team, bone_names(side)[0], scale=(1, 1, 0.95), seg=16, rings=10)
        arm(p, side, C['linen'], C['linen'], C['skin'], r=(0.045, 0.039, 0.033), hand=0.042, cuff=C['leather'], cuff_r=1.2)
    # Recurve bow.
    g = joints(p, 1)[2]
    with Group(g, BOW_REST):
        for s in (-1, 1):
            tube([(0, 0, 0, 0.017, 0.015), (0, -0.006, s * 0.06, 0.017, 0.012), (0, 0.004, s * 0.14, 0.017, 0.0105), (0, 0.045, s * 0.23, 0.0145, 0.009),
                  (0, 0.082, s * 0.285, 0.011, 0.008), (0, 0.083, s * 0.315, 0.009, 0.007), (0, 0.064, s * 0.335, 0.007, 0.006)], C['woodLight'], 'bow', seg=8, steps=2)
            band(0.013, 0.005, (0, 0.079, s * TIP_Z), C['gold'], 'bow', rot=(-20 * s, 0, 0))
        cylinder(0.021, 0.075, (0, 0, 0), C['leatherDark'], 'bow', seg=10, bevel=0.0)
        cylinder(0.0035, TIP_Z, (0, TIP_Y, TIP_Z / 2), C['white'], 'string.T', seg=5, bevel=0.0)
        cylinder(0.0035, TIP_Z, (0, TIP_Y, -TIP_Z / 2), C['white'], 'string.B', seg=5, bevel=0.0)
        # Arrow, nock on the string, head past the grip.
        shaft = 0.4
        cylinder(0.006, shaft, (0.0, TIP_Y - shaft / 2, 0.004), C['wood'], 'arrow', rot=(90, 0, 0), seg=6, bevel=0.0)
        cone(0.017, 0.0, 0.05, (0.0, TIP_Y - shaft - 0.02, 0.004), C['steel'], 'arrow', rot=(90, 0, 0), seg=4)
        for a in (0, 60, 120):
            cube((0.034, 0.05, 0.004), (0, TIP_Y - 0.045, 0.004), C['white'], 'arrow', bevel=0.0, rot=(0, a, 0))


def archer_clips(arm_obj):
    pose = Poser(arm_obj)
    grip = pose.head['bow'].copy()
    held = turn(*BOW_REST).to_matrix()  # bow space (grip at the origin) to rest space

    def bow(aim, nock):
        """Aims the bow and pulls the string to `nock`; returns where the nock ends up."""
        pose.aim('bow', aim, BOW_REST)
        for name, sign in (('string.T', 1), ('string.B', -1)):
            tip = Vector((0, TIP_Y, sign * TIP_Z))
            old, new = Vector((0, TIP_Y, 0)) - tip, Vector(nock) - tip
            pose.spin(name, held @ old.rotation_difference(new).to_matrix() @ held.transposed())
            pose.size(name, (1, new.length / old.length, 1))
        return pose.at('bow', grip + held @ Vector(nock))

    def arrow(nock, scale=1.0, flight=0.0):
        pose.turn('arrow', move=held @ (Vector(nock) - Vector((0, TIP_Y + flight, 0))))
        pose.size('arrow', scale)

    slack = (0, TIP_Y, 0)
    ready_grip, ready_aim = (0.13, -0.235, 0.56), (24, -34, -22)

    def ready(sway=0.0, loose=0.0, show=1.0):
        """Bow held low across the body, arrow on the string."""
        pose.reach('R', (ready_grip[0], ready_grip[1], ready_grip[2] + 0.006 * sway))
        nock = (0, TIP_Y + 0.05 * (1 - loose), 0)
        hand = bow(ready_aim, nock if loose < 0.5 else slack)
        arrow(nock, show)
        return hand

    def idle(_, u):
        s = wave(u)
        pose.turn('hips', move=(0.003 * s, 0, -0.004 + 0.004 * wave(u, 0.25)))
        pose.turn('torso', 2 + 1.2 * wave(u, 0.15), 0, -12 + 2 * s)
        pose.turn('head', 1, 0, 12 + 12 * wave(u, 0.05))
        pose.reach('L', ready(s), on=None)

    def walk(_, u):
        s = math.cos(2 * math.pi * u)
        pose.turn('hips', 0, 0, -3 * s, move=(0, 0, footing(ARCHER['hips'], 30 * s, -30 * s)))
        pose.turn('leg.L', 30 * s)
        pose.turn('leg.R', -30 * s)
        pose.turn('torso', 7, 0, 6 * s)
        pose.turn('head', -5, 0, -4 * s)
        pose.reach('R', (0.225, -0.1 - 0.05 * s, 0.52))
        bow((38 - 5 * s, 0, 6), slack)
        arrow(slack, GONE)
        pose.reach('L', (-0.205, -0.03 + 0.12 * s, 0.5 + 0.03 * abs(s)))

    # Full draw: side-on, bow arm out, string hand at the chin.
    draw_yaw, draw = -58, 0.25

    def attack(_, u):
        settle = tween(u, (0.32, 0.0), (0.92, 1.0))  # 0 side-on, 1 back at ready
        loosed = u >= 0.045
        yaw = draw_yaw + (-12 - draw_yaw) * settle
        kick = tween(u, (0.03, 0.0), (0.16, 1.0, 'out'), (0.4, 0.4), (0.7, 0.0))
        pose.turn('hips', 0, 0, yaw * 0.35, move=(0, 0.012 * kick, footing(ARCHER['hips'], 13 * (1 - settle), -15 * (1 - settle))))
        pose.turn('leg.L', 13 * (1 - settle), 0, -yaw * 0.2)
        pose.turn('leg.R', -15 * (1 - settle), 0, -yaw * 0.2)
        pose.turn('torso', 1 - 4 * kick, 0, yaw * 0.65)
        pose.turn('head', 0, 0, -yaw * 0.95)
        if settle < 1:
            a = Vector((0.07, -0.47, 0.815 - 0.03 * kick))
            b = pose.at('torso', ready_grip)
            pose.reach('R', a.lerp(b, settle), on=None)
        else:
            pose.reach('R', ready_grip)
        aim = tween(settle, (0, (0 + 10 * kick, 4, 0)), (1, ready_aim))
        nock = (0, TIP_Y + draw, 0) if not loosed else slack
        if settle > 0.9:
            nock = (0, TIP_Y + 0.05 * (settle - 0.9) / 0.1, 0)
        on_string = bow(aim, nock)
        arrow(nock, 1.0 if not loosed or settle > 0.9 else GONE, flight=0.12 if loosed and settle < 0.9 else 0.0)
        # The string hand: flies back past the cheek, up to the quiver, down to the string.
        cheek = pose.at('torso', (-0.05, -0.16, 0.8))
        back = pose.at('torso', (-0.2, -0.07, 0.86))
        quiver = pose.at('torso', (-0.2, 0.05, 0.94))
        if not loosed:
            hand = on_string
        else:
            hand = Vector(tween(u, (0.045, tuple(cheek)), (0.15, tuple(back), 'out'), (0.3, tuple(back)), (0.52, tuple(quiver)),
                                (0.6, tuple(quiver)), (0.9, tuple(on_string))))
        pose.reach('L', hand, on=None, pole=(-0.8, 0.5, -0.1) if u < 0.75 else None)

    made = [pose.clip('Idle', 2.6, idle), pose.clip('Walk', 1.0, walk), pose.clip('Attack', 0.85, attack)]
    pose.relax()
    return made


# ---------------------------------------------------------------------------
# Axe thrower: tall and rangy, a team-coloured mohawk, spare axes on the back.

AXE_REST = (62, 0, 0)


def thrower_rig():
    rig = {'hips': 0.44, 'neck': 0.8, 'top': 1.06, 'shoulder': (0.2, 0.765), 'elbow': 0.605, 'hand': 0.44, 'hipX': 0.08}
    g = joints(rig, 1)[2]
    rig['extra'] = [('axe', tuple(g), (g.x, g.y - 0.09, g.z + 0.05), 'fore.R')]
    return rig


THROWER = thrower_rig()


def throwing_axe(bone, team):
    """A short axe along +Z from the fist, blade towards -Y."""
    cylinder(0.0135, 0.32, (0, 0, 0.085), C['wood'], bone, seg=8, bevel=0.0)
    cylinder(0.018, 0.05, (0, 0, 0.0), team, bone, seg=8, bevel=0.0)
    blade = [(-0.026, -0.03), (0.03, -0.032), (0.085, -0.09), (0.112, -0.02), (0.108, 0.055), (0.07, 0.082), (0.03, 0.034), (-0.026, 0.03)]
    slab(blade, 0.024, (0, 0, 0.205), C['steel'], bone, rot=(0, 0, -90), bevel=0.007)
    cone(0.02, 0.0, 0.065, (0, 0.055, 0.205), C['steelDark'], bone, rot=(-90, 0, 0), seg=6)


def build_thrower(team=TEAM):
    p = THROWER
    skin, dark = C['troll'], C['trollDark']
    legs(p, skin, skin, dark, r=(0.056, 0.046), bare=True)
    for side in (-1, 1):
        bone = bone_names(side)[2]
        cylinder(0.056, 0.1, (side * 0.08, 0, 0.125), C['linen'], bone, seg=14, bevel=0.012)
        band(0.053, 0.009, (side * 0.08, 0, 0.235), C['leather'], bone)
    # Leather kilt, team loincloth and sash.
    kilt = [(0.158, 0.33), (0.156, 0.39), (0.148, 0.44), (0.132, 0.49)]
    lathe(kilt, C['leather'], 'hips', scale=(1, 0.8, 1), seg=20)
    for back in (False, True):
        xs = [-0.068, -0.025, 0.025, 0.068]
        sheet(wrap(kilt, [0.47, 0.4, 0.34, 0.27], [[x * k for x in xs] for k in (1, 1.08, 1.02, 0.72)], 0.8, 0.014, back), 0.015, team, 'hips')
    cylinder(0.138, 0.05, (0, 0, 0.48), team, 'hips', seg=20, scale=(1, 0.82, 1), bevel=0.014)
    cube((0.05, 0.02, 0.045), (0, -0.118, 0.48), C['bone'], 'hips', bevel=0.012)
    # Lean V-shaped torso, bone necklace, axe straps.
    trunk = [(0.105, 0.47), (0.11, 0.53), (0.128, 0.6), (0.152, 0.68), (0.146, 0.745), (0.1, 0.8), (0.055, 0.83)]
    lathe(trunk, skin, 'torso', scale=(1, 0.74, 1), seg=20)
    for side in (-1, 1):
        sphere(0.062, (side * 0.055, -0.072, 0.69), skin, 'torso', scale=(1.05, 0.62, 0.8), seg=14, rings=8)
    band(0.15, 0.016, (0, 0, 0.645), C['leather'], 'torso', rot=(0, -47, 0), scale=(1.02, 0.8, 1.5))
    for i in range(5):
        a = math.radians(-50 + i * 25)
        cone(0.012, 0.003, 0.05, (math.sin(a) * 0.105, -0.052 - math.cos(a) * 0.056, 0.752 - math.cos(a) * 0.022), C['bone'], 'torso', rot=(170, 0, 0), seg=7)
    band(0.09, 0.01, (0, -0.018, 0.787), C['leatherDark'], 'torso', rot=(14, 0, 0))
    # Two spare axes crossed on the back.
    for s in (-1, 1):
        with Group((s * 0.07, 0.135 + 0.012 * s, 0.57), (-4, s * -28, 0)):
            cylinder(0.012, 0.3, (0, 0, 0.05), C['wood'], 'torso', seg=8, bevel=0.0)
            slab([(-0.026, -0.03), (0.03, -0.032), (0.08, -0.08), (0.102, 0.0), (0.075, 0.075), (0.03, 0.034), (-0.026, 0.03)],
                 0.02, (0, 0, 0.17), C['steelDark'], 'torso', rot=(0, 0, 0 if s < 0 else 180), bevel=0.006)
    # Long-eared head pushed forward, drooping nose, team mohawk.
    hx, hy, hz = 0, -0.075, 0.885
    orc_head((hx, hy, hz), skin, dark, ear=0.16, tusk=0.085, r=0.093)
    tube([(0, hy - 0.085, hz + 0.012, 0.016), (0, hy - 0.125, hz - 0.012, 0.018), (0, hy - 0.14, hz - 0.045, 0.012)], skin, 'head', seg=10, steps=2)
    crest = []
    for i in range(7):
        t = i / 6
        a = math.radians(-52 + 158 * t)
        h = 0.055 + 0.07 * math.sin(math.pi * (0.12 + 0.8 * t))
        cy, cz = hy + math.sin(a) * 0.085, hz + math.cos(a) * 0.082
        cone(0.044, 0.006, h + 0.03, (0, cy + math.sin(a) * h * 0.42, cz + math.cos(a) * h * 0.42), team, 'head',
             rot=(-math.degrees(a) - 8, 0, 0), seg=10, scale=(0.72, 1, 1))
        crest.append((0, cy + math.sin(a) * 0.012, cz + math.cos(a) * 0.012, 0.026, 0.036))
    tube(crest, team, 'head', seg=8, steps=1)
    # One spiked team shoulder pad on the shield side; wrapped forearms.
    for side in (-1, 1):
        s, _, _ = joints(p, side)
        up = bone_names(side)[0]
        sphere(0.062, tuple(s), skin, up, seg=16, rings=10)
        arm(p, side, skin, skin, dark, r=(0.045, 0.04, 0.036), hand=0.047, cuff=C['linen'] if side > 0 else C['leather'])
        band(0.047, 0.012, (s.x * 1.02, 0, s.z - 0.085), team, up)
    s = joints(p, -1)[0]
    pad = sphere(0.085, (s.x - 0.006, 0, s.z + 0.006), team, 'arm.L', scale=(1.05, 1.05, 0.85), seg=16, rings=10)
    carve(pad, lambda c: c.z > s.z - 0.012)
    thicken(pad, 0.014)
    band(0.088, 0.009, (s.x - 0.006, 0, s.z - 0.008), C['iron'], 'arm.L')
    for dx, dz, lean in ((-0.05, 0.062, -40), (0.004, 0.08, -4)):
        cone(0.019, 0.0, 0.07, (s.x - 0.006 + dx, 0, s.z + dz + 0.018), C['bone'], 'arm.L', rot=(0, lean, 0), seg=8)
    with Group(joints(p, 1)[2], AXE_REST):
        throwing_axe('axe', team)


def thrower_clips(arm_obj):
    pose = Poser(arm_obj)
    ready = (0.215, -0.17, 0.6)

    def idle(_, u):
        s = wave(u)
        pose.turn('hips', move=(0.005 * s, 0, 0.002 + 0.004 * wave(u, 0.25)))
        pose.turn('leg.L', -5)
        pose.turn('leg.R', 5)
        pose.turn('torso', 10 + 2 * wave(u, 0.1), 0, 4 + 3 * s)
        pose.turn('head', -8, 0, -4 + 10 * wave(u, 0.6))
        pose.reach('R', (ready[0], ready[1], ready[2] + 0.012 * s))
        pose.aim('axe', (22 + 6 * s, 0, -8), AXE_REST)
        pose.reach('L', (-0.24, -0.08, 0.49 + 0.01 * s))

    def walk(_, u):
        s = math.cos(2 * math.pi * u)
        pose.turn('hips', 0, 0, -4 * s, move=(0, 0, footing(THROWER['hips'], 32 * s, -32 * s)))
        pose.turn('leg.L', 32 * s)
        pose.turn('leg.R', -32 * s)
        pose.turn('torso', 14, 0, 9 * s)
        pose.turn('head', -12, 0, -6 * s)
        pose.reach('R', (0.225, -0.1 - 0.09 * s, 0.53 + 0.02 * abs(s)))
        pose.aim('axe', (48 - 14 * s, 0, 0), AXE_REST)
        pose.reach('L', (-0.225, -0.03 + 0.13 * s, 0.49 + 0.03 * abs(s)))

    def attack(_, u):
        # Cocked overhead -> release at 8% -> follow through -> next axe from the back.
        left = tween(u, (0, -18), (0.5, -14), (1, -5))
        right = tween(u, (0, 10), (0.12, 20, 'out'), (0.5, 16), (1, 5))
        pose.turn('hips', 0, 0, tween(u, (0, 8), (0.12, -10, 'out'), (0.3, -12), (1, 0)),
                  move=(0, tween(u, (0, 0.02), (0.12, -0.03, 'out'), (0.35, -0.03), (1, 0.0)), footing(THROWER['hips'], left, right)))
        pose.turn('leg.L', left)
        pose.turn('leg.R', right)
        tip, yaw = tween(u, (0, (-10, 26)), (0.08, (10, -6), 'line'), (0.24, (26, -30), 'out'), (0.42, (22, -24)), (0.66, (4, 10)), (1, (10, 4)))
        pose.turn('torso', tip, 0, yaw)
        pose.turn('head', -tip * 0.8, 0, -yaw * 0.8)
        pose.reach('R', tween(u, (0, (0.24, 0.05, 1.02)), (0.08, (0.215, -0.17, 0.99), 'line'), (0.2, (0.13, -0.25, 0.68), 'out'), (0.4, (0.1, -0.22, 0.6)),
                              (0.56, (0.24, -0.06, 0.95)), (0.68, (0.23, 0.07, 0.98)), (0.76, (0.23, 0.07, 0.98)), (1, ready)))
        pitch = tween(u, (0, -60), (0.08, 35, 'line'), (0.2, 95, 'line'), (0.5, 95), (0.68, -70), (0.76, -70), (1, 22))
        pose.aim('axe', (pitch, 0, 0), AXE_REST)
        pose.size('axe', tween(u, (0.08, 1.0), (0.11, GONE, 'line'), (0.68, GONE), (0.72, 1.0)))
        pose.reach('L', tween(u, (0, (-0.13, -0.24, 0.84)), (0.2, (-0.26, 0.06, 0.6), 'out'), (0.45, (-0.26, 0.04, 0.56)), (1, (-0.24, -0.08, 0.49))))

    made = [pose.clip('Idle', 2.2, idle), pose.clip('Walk', 0.95, walk), pose.clip('Attack', 0.85, attack)]
    pose.relax()
    return made


FIGURES = {
    'human_archer': (build_archer, lambda: build_rig(ARCHER), archer_clips),
    'orc_axethrower': (build_thrower, lambda: build_rig(THROWER), thrower_clips),
}
