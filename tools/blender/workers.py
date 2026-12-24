"""The workers: a human peasant in a straw hat and an orc peon.

Both carry an axe-pick (blade on one side, spike on the other) that serves for
trees, mines and building sites. The empty bone `carry` marks where a sack or a
log bundle sits on the back; it rides on the torso.
"""

import math

from bodies import arm, human_head, joints, legs, orc_head
from kit import (
    C, TEAM, Group, Poser, band, build_rig, carve, cone, cube, cylinder, footing, lathe, sheet,
    slab, sphere, thicken, tube, tween, wave, wrap,
)

TOOL_REST = (62, 0, 0)


def worker_rig(hips, neck, top, shoulder, elbow, hand, hip_x, back):
    rig = {'hips': hips, 'neck': neck, 'top': top, 'shoulder': shoulder, 'elbow': elbow, 'hand': hand, 'hipX': hip_x}
    grip = joints(rig, 1)[2]
    rig['extra'] = [
        ('tool', tuple(grip), (grip.x, grip.y - 0.09, grip.z + 0.05), 'fore.R'),
        ('carry', back, (back[0], back[1], back[2] + 0.1), 'torso'),
    ]
    return rig


PEASANT = worker_rig(0.44, 0.8, 1.06, (0.19, 0.755), 0.62, 0.48, 0.072, back=(0, 0.125, 0.62))
PEON = worker_rig(0.38, 0.78, 1.04, (0.215, 0.715), 0.565, 0.41, 0.09, back=(0, 0.17, 0.6))


def axe_pick(rig, metal, dark, haft, binding, spike):
    """Haft along +Z from the fist, blade towards -Y (the way it swings), spike behind."""
    with Group(joints(rig, 1)[2], TOOL_REST):
        cylinder(0.0155, 0.5, (0, 0, 0.13), haft, 'tool', seg=10, bevel=0.0)
        sphere(0.021, (0, 0, -0.12), haft, 'tool', seg=10, rings=6)
        cylinder(0.02, 0.05, (0, 0, 0.0), binding, 'tool', seg=10, bevel=0.0)
        cube((0.05, 0.062, 0.062), (0, 0, 0.335), dark, 'tool', bevel=0.01)
        blade = [(0.02, -0.028), (0.075, -0.04), (0.128, -0.088), (0.148, -0.03), (0.15, 0.035), (0.128, 0.078), (0.075, 0.036), (0.02, 0.028)]
        slab(blade, 0.026, (0, 0, 0.335), metal, 'tool', rot=(0, 0, -90), bevel=0.008)
        tube([(0, 0.02, 0.337, 0.024), (0, 0.085, 0.332, 0.019), (0, 0.15, 0.305, 0.0)], spike, 'tool', seg=8, steps=2, round_ends=(False, False))


# ---------------------------------------------------------------------------
# Models.

def build_peasant(team=TEAM):
    p = PEASANT
    legs(p, C['trousers'], C['leather'], C['leatherDark'], r=(0.058, 0.05), boot=C['leatherDark'])
    # Team tunic with a linen hem, a leather apron and a belt with a pouch.
    skirt = [(0.158, 0.35), (0.15, 0.4), (0.13, 0.5), (0.12, 0.52)]
    tunic = [(0.12, 0.49), (0.134, 0.54), (0.148, 0.64), (0.142, 0.71), (0.112, 0.765), (0.06, 0.8), (0.045, 0.81)]
    lathe(skirt, team, 'hips', scale=(1, 0.8, 1), seg=22)
    lathe([(0.152, 0.335), (0.163, 0.34), (0.163, 0.358), (0.152, 0.362)], C['linen'], 'hips', scale=(1, 0.8, 1), seg=22)
    lathe(tunic, team, 'torso', scale=(1, 0.76, 1), seg=22)
    xs = [-0.078, -0.045, 0, 0.045, 0.078]
    sheet(wrap(tunic, [0.7, 0.64, 0.58, 0.5], xs, 0.76, 0.012), 0.014, C['leather'], 'torso')
    sheet(wrap(skirt, [0.5, 0.44, 0.38, 0.315], [[x * k for x in xs] for k in (1.0, 1.08, 1.12, 1.05)], 0.8, 0.016), 0.014, C['leather'], 'hips')
    cylinder(0.139, 0.038, (0, 0, 0.51), C['leatherDark'], 'torso', seg=22, scale=(1, 0.8, 1))
    cube((0.045, 0.02, 0.042), (0, -0.114, 0.51), C['gold'], 'torso', bevel=0.007)
    cube((0.07, 0.045, 0.075), (-0.118, -0.052, 0.465), C['leatherDark'], 'hips', bevel=0.016, rot=(0, 0, 32))
    # Neckerchief, friendly moustached face, brown hair under the hat.
    band(0.055, 0.02, (0, -0.004, 0.795), C['linen'], 'torso', rot=(8, 0, 0), scale=(1.1, 1.0, 0.9))
    cone(0.04, 0.008, 0.07, (0, -0.088, 0.757), C['linen'], 'torso', rot=(200, 0, 0), seg=8, scale=(1, 0.4, 1))
    human_head(hair=C['hair'], moustache=C['hair'], nose=C['nose'])
    # Wide straw hat, woven rings, team band.
    with Group((0, 0.004, 0.925), (-7, 0, 0)):
        brim = [(0.09, -0.004), (0.145, -0.012), (0.178, -0.026), (0.185, -0.019), (0.181, -0.009), (0.145, 0.008), (0.1, 0.018)]
        lathe(brim + [(0.1, 0.06), (0.086, 0.1), (0.052, 0.12), (0.0, 0.126)], C['straw'], 'head', seg=26)
        for r, z in ((0.13, 0.0125), (0.156, 0.004)):
            band(r, 0.0055, (0, 0, z), C['strawDark'], 'head')
        lathe([(0.1, 0.012), (0.111, 0.018), (0.106, 0.07), (0.094, 0.073)], team, 'head', seg=26)
    # Team sleeves rolled up over bare forearms.
    for side in (-1, 1):
        bone = 'arm.L' if side < 0 else 'arm.R'
        s, e, _ = joints(p, side)
        sphere(0.062, tuple(s), team, bone, scale=(1, 1, 0.95), seg=16, rings=10)
        arm(p, side, team, C['skin'], C['skin'], r=(0.05, 0.042, 0.034))
        band(0.044, 0.014, (e.x, 0, e.z + 0.022), C['linen'], bone)
    axe_pick(p, C['steel'], C['iron'], C['wood'], C['leatherDark'], C['steelDark'])


def build_peon(team=TEAM):
    p = PEON
    legs(p, C['orc'], C['orc'], C['orcDark'], r=(0.066, 0.054), bare=True)
    for side in (-1, 1):
        cylinder(0.062, 0.085, (side * 0.09, 0, 0.12), C['linen'], 'leg.L' if side < 0 else 'leg.R', seg=14, bevel=0.012)
    # Ragged loincloth under a team sash.
    skirt = [(0.17, 0.25), (0.168, 0.33), (0.158, 0.4)]
    lathe([(0.12, 0.33), (0.165, 0.36), (0.16, 0.42)], C['leather'], 'hips', scale=(1, 0.84, 1), seg=20)
    for back in (False, True):
        xs = [-0.08, -0.03, 0.03, 0.08]
        sheet(wrap(skirt, [0.4, 0.33, 0.27, 0.215], [[x * k for x in xs] for k in (1, 1.05, 1, 0.8)], 0.84, 0.014, back), 0.016, team, 'hips')
    cylinder(0.176, 0.062, (0, 0, 0.415), team, 'hips', seg=22, scale=(1, 0.86, 1), bevel=0.016)
    sphere(0.03, (0.135, -0.085, 0.41), team, 'hips', seg=10, rings=7)
    sheet([[(0.12, -0.115, 0.4), (0.165, -0.08, 0.4)], [(0.13, -0.13, 0.33), (0.18, -0.085, 0.33)], [(0.135, -0.13, 0.265), (0.175, -0.09, 0.275)]], 0.014, team, 'hips')
    # Bare chest and pot belly, one leather strap.
    sphere(0.168, (0, 0.022, 0.615), C['orc'], 'torso', scale=(1.12, 0.82, 0.98), seg=22, rings=13)
    sphere(0.14, (0, -0.045, 0.505), C['orc'], 'torso', scale=(1.12, 0.98, 0.86), seg=20, rings=12)
    sphere(0.011, (0, -0.183, 0.5), C['orcDark'], 'torso', seg=8, rings=5)
    band(0.178, 0.017, (0, -0.012, 0.59), C['leather'], 'torso', rot=(0, 52, 0), scale=(0.98, 0.94, 1.6))
    cylinder(0.026, 0.016, (0.03, -0.196, 0.552), C['iron'], 'torso', rot=(88, 0, 0), seg=12, bevel=0.004)
    # Bald head under a team headscarf knotted at the back.
    hx, hy, hz = 0, -0.07, 0.85
    orc_head((hx, hy, hz), C['orc'], C['orcDark'], ear=0.13, tusk=0.05)
    scarf = sphere(0.108, (hx, hy + 0.008, hz + 0.012), team, 'head', scale=(1.05, 1.02, 0.98), seg=22, rings=14)
    carve(scarf, lambda c: c.z > hz + 0.035 - (c.y - hy) * 0.45)
    thicken(scarf, 0.012)
    sphere(0.026, (hx, hy + 0.112, hz + 0.002), team, 'head', seg=10, rings=7)
    for side in (-1, 1):
        sheet([[(side * 0.0, hy + 0.115, hz + 0.012), (side * 0.03, hy + 0.12, hz + 0.0)],
               [(side * 0.03, hy + 0.155, hz - 0.035), (side * 0.07, hy + 0.145, hz - 0.03)],
               [(side * 0.045, hy + 0.165, hz - 0.095), (side * 0.095, hy + 0.15, hz - 0.075)]],
              0.012, team, 'head', out=lambda v: v)
    for side in (-1, 1):
        s, _, _ = joints(p, side)
        sphere(0.068, tuple(s), C['orc'], 'arm.L' if side < 0 else 'arm.R', scale=(1, 1, 0.96), seg=16, rings=10)
        arm(p, side, C['orc'], C['orc'], C['orcDark'], r=(0.054, 0.046, 0.042), hand=0.052, cuff=team if side < 0 else C['leather'])
    axe_pick(p, C['stone'], C['leatherDark'], C['wood'], C['linen'], C['bone'])


# ---------------------------------------------------------------------------
# Clips.

def worker_clips(p, lean):
    """lean: how far the torso stoops forward (the peon hunches)."""
    sx, sz = p['shoulder']
    hand = p['hand']
    # The tool rests on the shoulder: fist in front of it, haft running back.
    shoulder_grip, shoulder_aim = (sx + 0.022, -0.165, sz - 0.03), (-58, 0, 0)

    def off_hand(pose, swing=0.0, out=0.0):
        pose.reach('L', (-sx * 1.12 - out, -0.03 - swing * 0.15, hand + 0.02 + abs(swing) * 0.05))

    def idle(pose, u):
        s = wave(u)
        pose.turn('hips', 0, 0, 0, move=(0.004 * s, 0, -0.005 + 0.005 * wave(u, 0.25)))
        pose.turn('torso', lean + 1.5 * wave(u, 0.1), 0.8 * s, 2 * s)
        pose.turn('head', -lean * 0.8 + 2 * wave(u, 0.3), 0, 9 * s)
        pose.reach('R', shoulder_grip)
        pose.aim('tool', (shoulder_aim[0] + 2 * s, 0, 4), TOOL_REST)
        off_hand(pose, 0.1 * s, 0.02)

    def walk(pose, u):
        s = math.cos(2 * math.pi * u)
        pose.turn('hips', 0, 0, -3 * s, move=(0, 0, footing(p['hips'], 31 * s, -31 * s)))
        pose.turn('leg.L', 31 * s)
        pose.turn('leg.R', -31 * s)
        pose.turn('torso', lean + 5, 0, 7 * s)
        pose.turn('head', -lean * 0.8 - 3, 0, -4 * s)
        pose.reach('R', (shoulder_grip[0], shoulder_grip[1] - 0.012 * s, shoulder_grip[2] + 0.01 * s))
        pose.aim('tool', (shoulder_aim[0] - 3 * s, 0, 4 + 3 * s), TOOL_REST)
        off_hand(pose, -s)

    # One overhead chop, as (hand, tool pitch, torso lean, torso turn, left hand).
    top = ((sx + 0.05, -0.01, sz + 0.25), -62, lean - 12, 20, (-sx * 1.1, -0.2, sz - 0.12))
    low = ((sx - 0.03, -0.235, sz - 0.14), 92, lean + 19, -17, (-sx * 1.25, 0.05, hand + 0.05))

    def chop(pose, k, brace=1.0):
        """k: 0 at the bottom of the stroke, 1 overhead."""
        at, pitch, tip, yaw, left = (tween(k, (0, a, 'line'), (1, b, 'line')) for a, b in zip(low, top))
        # The hand travels on an arc in front of the shoulder, not on a chord.
        bulge = math.sin(math.pi * k)
        at = (at[0] + 0.02 * bulge, at[1] - 0.13 * bulge, at[2])
        pose.turn('hips', 0, 0, yaw * 0.3, move=(0, 0, footing(p['hips'], -15 * brace, 14 * brace)))
        pose.turn('leg.L', -15 * brace, 0, 0)
        pose.turn('leg.R', 14 * brace, 0, 0)
        pose.turn('torso', tip, 0, yaw * 0.7)
        pose.turn('head', -tip * 0.6, 0, -yaw * 0.6)
        pose.reach('R', at)
        pose.aim('tool', (pitch, 0, 0), TOOL_REST)
        pose.reach('L', left)

    def work(pose, u):
        k = tween(u, (0, 0.0), (0.1, 0.06, 'out'), (0.52, 1.0), (0.62, 1.0, 'line'), (0.86, 0.0, 'in'), (1, 0.0))
        chop(pose, k)

    def attack(pose, u):
        # Shoulder -> overhead -> blow -> back to the shoulder.
        if u < 0.45:
            chop(pose, tween(u, (0, 0.75), (0.16, 1.0, 'out'), (0.42, 0.0, 'in')), brace=tween(u, (0, 0.3), (0.3, 1.0)))
            return
        t = tween(u, (0.45, 0.0), (0.6, 0.0), (1, 1.0))
        chop(pose, t * 0.6, brace=1 - t)
        if t > 0:
            tip = low[2] + (lean - low[2]) * t
            pose.turn('torso', tip, 0, -12 * (1 - t))
            pose.turn('head', -tip * 0.7)
            at = tween(t, (0, low[0]), (1, shoulder_grip))
            pose.reach('R', (at[0] + 0.03 * math.sin(math.pi * t), at[1] - 0.05 * math.sin(math.pi * t), at[2] + 0.07 * math.sin(math.pi * t)))
            pose.aim('tool', (low[1] + (shoulder_aim[0] - low[1]) * t, 0, 4 * t), TOOL_REST)
            pose.reach('L', tween(t, (0, low[4]), (1, (-sx * 1.12, -0.03, hand + 0.02))))

    def clips(arm):
        poser = Poser(arm)
        made = [poser.clip('Idle', 2.4, idle), poser.clip('Walk', 1.0, walk),
                poser.clip('Attack', 0.8, attack), poser.clip('Work', 0.55, work)]
        poser.relax()
        return made

    return clips


FIGURES = {
    'human_peasant': (build_peasant, lambda: build_rig(PEASANT), worker_clips(PEASANT, lean=2)),
    'orc_peon': (build_peon, lambda: build_rig(PEON), worker_clips(PEON, lean=10)),
}
