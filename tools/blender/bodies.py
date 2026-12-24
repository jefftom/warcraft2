"""Body parts shared by several figures: human and orc heads, jointed arms, legs."""

from kit import C, Vector, cone, cube, cylinder, sphere, tube


def joints(rig, side):
    """Shoulder, elbow and hand of one arm, as build_rig places them ('y' moves a rider)."""
    sx, sz = rig['shoulder']
    y = rig.get('y', 0)
    return (
        Vector((side * sx, y, sz)),
        Vector((side * sx * 1.035, y, rig['elbow'])),
        Vector((side * sx * 1.07, y, rig['hand'])),
    )


def bone_names(side):
    n = 'L' if side < 0 else 'R'
    return f'arm.{n}', f'fore.{n}', f'leg.{n}'


def arm(rig, side, upper, fore, fist, r=(0.046, 0.04, 0.034), hand=0.044, cuff=None, cuff_r=1.25):
    """A jointed arm: upper arm, elbow, forearm, fist and an optional cuff colour."""
    up, low, _ = bone_names(side)
    s, e, h = joints(rig, side)
    tube([(*s, r[0]), (*e, r[1])], upper, up, seg=14, steps=1)
    sphere(r[1] * 1.04, tuple(e), fore, low, seg=14, rings=8)
    wrist = e.lerp(h, 0.86)
    tube([(*e, r[1]), (*e.lerp(h, 0.4), r[1] * 1.04), (*wrist, r[2])], fore, low, seg=14, steps=2)
    if cuff:
        a, b = e.lerp(h, 0.42), e.lerp(h, 0.84)
        tube([(*a, r[1] * cuff_r), (*b, r[2] * cuff_r)], cuff, low, seg=14, steps=1, round_ends=(False, False), sharp_angle=30)
    sphere(hand, (h.x, h.y - 0.006, h.z), fist, low, scale=(0.95, 1.05, 1.05), seg=14, rings=9)
    sphere(hand * 0.42, (h.x - side * hand * 0.55, h.y - hand * 0.85, h.z + hand * 0.25), fist, low, scale=(1, 1, 1.5), seg=8, rings=6)


def human_head(hair=None, moustache=None, beard=None, nose=C['skinShade'], z=0.88, bone='head', y=0.0):
    """The footman's head: round, stern-browed, with optional hair and beard."""
    cylinder(0.045, 0.08, (0, y, z - 0.09), C['skin'], bone, seg=12, bevel=0.0)
    sphere(0.092, (0, y, z), C['skin'], bone, scale=(0.95, 1.0, 1.08), seg=22, rings=14)
    if beard:
        sphere(0.062, (0, y - 0.045, z - 0.06), beard, bone, scale=(1.05, 0.75, 0.72), seg=16, rings=10)
    if hair:
        sphere(0.095, (0, y + 0.016, z + 0.006), hair, bone, scale=(1.02, 0.96, 1.06), seg=20, rings=12)
    for side in (-1, 1):
        if moustache:
            cube((0.05, 0.022, 0.018), (side * 0.024, y - 0.092, z - 0.028), moustache, bone, bevel=0.007, rot=(0, side * 20, 0))
        sphere(0.013, (side * 0.033, y - 0.084, z + 0.008), C['black'], bone, scale=(1, 0.6, 0.95), seg=8, rings=6)
        cube((0.036, 0.012, 0.011), (side * 0.035, y - 0.087, z + 0.027), hair or beard or C['hair'], bone, bevel=0.003, rot=(0, side * -6, 0))
    sphere(0.018, (0, y - 0.096, z - 0.01), nose, bone, scale=(0.95, 1.0, 1.1), seg=10, rings=7)


def orc_head(at, skin, dark, bone='head', ear=0.1, tusk=0.07, r=0.1):
    """The grunt's head: heavy brow, small red eyes, wide tusked jaw, pointed ears."""
    x, y, z = at
    k = r / 0.1
    cylinder(0.06 * k, 0.09, (x, y + 0.035, z - 0.06), skin, bone, seg=12, bevel=0.0)
    sphere(0.1 * k, at, skin, bone, scale=(1.05, 1.0, 0.95), seg=20, rings=12)
    sphere(0.085 * k, (x, y - 0.035 * k, z - 0.055 * k), skin, bone, scale=(1.25, 0.95, 0.7), seg=18, rings=10)
    cube((0.17 * k, 0.05 * k, 0.035 * k), (x, y - 0.08 * k, z + 0.03 * k), dark, bone, bevel=0.014)
    sphere(0.02 * k, (x, y - 0.108 * k, z - 0.012 * k), dark, bone, scale=(1.2, 0.9, 0.8), seg=10, rings=6)
    cube((0.085 * k, 0.012, 0.012), (x, y - 0.116 * k, z - 0.062 * k), C['black'], bone, bevel=0.003)
    for side in (-1, 1):
        sphere(0.0145 * k, (x + side * 0.042 * k, y - 0.093 * k, z + 0.003), C['eyeRed'], bone, scale=(1.2, 0.6, 0.8), seg=8, rings=6)
        cone(0.017 * k, 0.0, tusk, (x + side * 0.055 * k, y - 0.106 * k, z - 0.07 * k + tusk * 0.4), C['tusk'], bone, rot=(-12, side * 12, 0), seg=8)
        cone(0.034 * k, 0.0, ear, (x + side * (0.075 * k + ear * 0.42), y + 0.01, z + 0.012 + ear * 0.1), skin, bone, rot=(0, side * 72, 0), seg=8, scale=(1, 0.5, 1))


def legs(rig, thigh, shin, foot, r=(0.058, 0.05), boot=None, bare=False):
    """Two legs: thigh and shin tubes, plus a boot (or a big bare foot)."""
    for side in (-1, 1):
        bone = bone_names(side)[2]
        x, top = side * rig['hipX'], rig['hips']
        tube([(x, 0, top + 0.02, r[0]), (x, -0.004, top * 0.55, r[0] * 0.96)], thigh, bone, seg=14, steps=1)
        tube([(x, -0.004, top * 0.58, r[1] * 1.05), (x, 0, 0.06, r[1])], shin, bone, seg=14, steps=1)
        if bare:
            sphere(0.065, (x, -0.035, 0.032), foot, bone, scale=(1.05, 1.5, 0.52), seg=14, rings=8)
            for toe in (-1, 0, 1):
                sphere(0.02, (x + toe * 0.034, -0.122 + abs(toe) * 0.012, 0.02), foot, bone, scale=(0.95, 1.1, 0.95), seg=8, rings=6)
        else:
            cube((0.115, 0.19, 0.085), (x, -0.024, 0.0425), foot, bone, bevel=0.032)
        if boot:
            cylinder(r[1] * 1.22, 0.032, (x, 0, top * 0.42), boot, bone, seg=14, bevel=0.01)
