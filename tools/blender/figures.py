"""Builds the toy figures of Kingdoms of Plastic in Blender: model, rig,
animations, glTF export and preview renders.

Run with Blender's Python module (headless):
    python tools/blender/figures.py --out assets/models --only human_peasant,orc_peon
    python tools/blender/figures.py --out .shots/models --poses .shots/blender

Without --only every figure is rebuilt. Glossy toy style, two factions:
  human_footman, orc_grunt          this file
  human_peasant, orc_peon           workers.py
  human_archer, orc_axethrower      ranged.py
  human_knight, orc_wolfrider       riders.py

Each figure is one skinned mesh with vertex colours, every part rigidly bound to
one bone of a small skeleton. Team colour is painted pure magenta; the game swaps
it for the owner's colour. Clips: Idle, Walk, Attack, and Work for the workers.
kit.py holds the shared helpers, bodies.py the shared faces and limbs.
"""

import argparse
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402  (must come before mathutils)
from mathutils import Vector  # noqa: E402

import ranged  # noqa: E402
import riders  # noqa: E402
import workers  # noqa: E402
from kit import (  # noqa: E402
    C, TEAM, bind, build_rig, cone, cube, cull_hidden, cylinder, held, join,
    make_action, rgba, slab, sphere, torus,
)


# ---------------------------------------------------------------------------
# Human footman.

HUMAN_RIG = {
    'hips': 0.44, 'neck': 0.8, 'top': 1.06,
    'shoulder': (0.2, 0.77), 'hand': 0.48, 'hipX': 0.075,
}


def build_human(team=TEAM):
    # Boots and legs: steel greaves over dark hose.
    for side in (-1, 1):
        bone = 'leg.L' if side < 0 else 'leg.R'
        x = side * 0.075
        cube((0.12, 0.2, 0.08), (x, -0.02, 0.04), C['leatherDark'], bone, bevel=0.03)
        cylinder(0.055, 0.2, (x, 0, 0.17), C['steel'], bone, seg=16)
        sphere(0.05, (x, -0.015, 0.29), C['steelDark'], bone, scale=(1, 1, 0.8), seg=14, rings=8)
        cylinder(0.058, 0.16, (x, 0, 0.37), C['iron'], bone, seg=16)
    # Mail skirt, belt and the team tabard.
    cone(0.15, 0.135, 0.13, (0, 0, 0.445), C['steelDark'], 'hips', seg=20)
    cube((0.15, 0.02, 0.2), (0, -0.112, 0.43), team, 'hips', bevel=0.006)
    cube((0.15, 0.02, 0.2), (0, 0.112, 0.43), team, 'hips', bevel=0.006)
    cylinder(0.142, 0.04, (0, 0, 0.515), C['leather'], 'torso', seg=20, scale=(1, 0.72, 1))
    cube((0.05, 0.02, 0.04), (0, -0.104, 0.515), C['gold'], 'torso', bevel=0.006)
    # Breastplate with a team tabard and a white cross over it.
    sphere(0.15, (0, 0, 0.64), C['steel'], 'torso', scale=(1.05, 0.68, 1.05), seg=22, rings=14)
    cube((0.19, 0.02, 0.27), (0, -0.098, 0.64), team, 'torso', bevel=0.01)
    cube((0.04, 0.012, 0.19), (0, -0.11, 0.65), C['white'], 'torso', bevel=0.004)
    cube((0.14, 0.012, 0.04), (0, -0.11, 0.69), C['white'], 'torso', bevel=0.004)
    # Neck, head and a stern bearded face.
    cylinder(0.045, 0.06, (0, 0, 0.8), C['skin'], 'head', seg=12, bevel=0.0)
    sphere(0.092, (0, 0, 0.88), C['skin'], 'head', scale=(0.95, 1.0, 1.08), seg=22, rings=14)
    # A short square beard on the chin and jaw, and a moustache.
    sphere(0.062, (0, -0.045, 0.82), C['hair'], 'head', scale=(1.05, 0.75, 0.72), seg=16, rings=10)
    for side in (-1, 1):
        cube((0.045, 0.02, 0.016), (side * 0.024, -0.09, 0.855), C['hair'], 'head', bevel=0.006, rot=(0, side * 18, 0))
        sphere(0.013, (side * 0.033, -0.084, 0.888), C['black'], 'head', scale=(1, 0.6, 0.9), seg=8, rings=6)
        cube((0.036, 0.012, 0.011), (side * 0.035, -0.087, 0.905), C['hair'], 'head', bevel=0.003, rot=(0, side * -14, 0))
    sphere(0.017, (0, -0.094, 0.872), C['skinShade'], 'head', scale=(0.9, 1.0, 1.25), seg=10, rings=6)
    # Nasal helm with a team plume.
    sphere(0.1, (0, 0, 0.928), C['steel'], 'head', scale=(1.0, 1.04, 0.9), seg=22, rings=12)
    torus(0.1, 0.01, (0, 0, 0.918), C['steelDark'], 'head', scale=(1, 1.04, 1))
    cube((0.014, 0.014, 0.05), (0, -0.103, 0.893), C['steelDark'], 'head', bevel=0.004)
    cube((0.03, 0.15, 0.06), (0, 0.025, 1.035), team, 'head', bevel=0.014, rot=(-12, 0, 0))
    # Pauldrons, arms in mail, steel gauntlets.
    sx, sz = HUMAN_RIG['shoulder']
    for side in (-1, 1):
        bone = 'arm.L' if side < 0 else 'arm.R'
        x = side * sx
        sphere(0.075, (x, 0, sz), C['steel'], bone, scale=(1.05, 1.0, 0.78), seg=18, rings=10)
        torus(0.07, 0.01, (x, 0, sz - 0.03), C['gold'], bone, scale=(1.05, 1, 1))
        cylinder(0.042, 0.2, (x * 1.03, 0, 0.64), C['steelDark'], bone, rot=(0, side * -6, 0), seg=14)
        cylinder(0.048, 0.1, (x * 1.06, -0.005, 0.52), C['steel'], bone, seg=14)
        sphere(0.045, (x * 1.07, -0.012, 0.47), C['steelDark'], bone, seg=14, rings=8)
    # Kite shield on the left arm: team field, white cross, steel boss.
    kite = [(-0.12, 0.13), (0.12, 0.13), (0.125, 0.04), (0.06, -0.12), (0.0, -0.2), (-0.06, -0.12), (-0.125, 0.04)]
    sx2, sy2, sz2 = -0.245, -0.09, 0.53
    slab(kite, 0.03, (sx2, sy2, sz2), team, 'arm.L', bevel=0.012)
    cube((0.032, 0.014, 0.27), (sx2, sy2 - 0.02, sz2 - 0.02), C['white'], 'arm.L', bevel=0.004)
    cube((0.19, 0.014, 0.032), (sx2, sy2 - 0.02, sz2 + 0.05), C['white'], 'arm.L', bevel=0.004)
    sphere(0.026, (sx2, sy2 - 0.03, sz2 + 0.05), C['steel'], 'arm.L', scale=(1, 0.6, 1), seg=12, rings=8)
    # Longsword in the right fist.
    along, rot = held((sx * 1.07, -0.03, 0.47), 62)
    cube((0.04, 0.012, 0.42), along(0.26), C['steel'], 'arm.R', bevel=0.006, rot=rot)
    cone(0.028, 0.0, 0.06, along(0.5), C['steel'], 'arm.R', rot=rot, seg=4)
    cube((0.14, 0.03, 0.024), along(0.04), C['gold'], 'arm.R', bevel=0.008, rot=rot)
    cylinder(0.013, 0.09, along(-0.01), C['leather'], 'arm.R', rot=rot, seg=8, bevel=0.0)
    sphere(0.021, along(-0.065), C['gold'], 'arm.R', seg=10, rings=6)
    return join('HumanFootman')


# ---------------------------------------------------------------------------
# Orc grunt.

ORC_RIG = {
    'hips': 0.38, 'neck': 0.8, 'top': 1.1,
    'shoulder': (0.27, 0.76), 'hand': 0.42, 'hipX': 0.1,
}


def build_orc(team=TEAM):
    # Thick legs, wrapped shins, big bare feet.
    for side in (-1, 1):
        bone = 'leg.L' if side < 0 else 'leg.R'
        x = side * 0.1
        sphere(0.07, (x, -0.035, 0.035), C['orcDark'], bone, scale=(1.05, 1.5, 0.55), seg=14, rings=8)
        cylinder(0.068, 0.18, (x, 0, 0.15), C['leather'], bone, seg=14)
        cylinder(0.078, 0.16, (x, 0, 0.3), C['cloth'], bone, seg=14)
    # Loincloth in team colour, heavy belt with an iron skull-plate buckle.
    cube((0.15, 0.02, 0.22), (0, -0.14, 0.31), team, 'hips', bevel=0.008)
    cube((0.15, 0.02, 0.22), (0, 0.14, 0.31), team, 'hips', bevel=0.008)
    cylinder(0.19, 0.06, (0, 0, 0.42), C['leatherDark'], 'hips', seg=22, scale=(1, 0.76, 1))
    cube((0.08, 0.02, 0.07), (0, -0.148, 0.42), C['iron'], 'hips', bevel=0.012)
    # Barrel chest, bare and green, with a crossed leather harness.
    sphere(0.21, (0, 0.02, 0.6), C['orc'], 'torso', scale=(1.08, 0.78, 0.95), seg=24, rings=14)
    sphere(0.14, (0, -0.04, 0.5), C['orc'], 'torso', scale=(1.1, 1.0, 0.8), seg=18, rings=10)
    for s in (-1, 1):
        cube((0.05, 0.03, 0.46), (0, -0.14, 0.6), C['leather'], 'torso', bevel=0.008, rot=(0, s * 38, 0))
    cylinder(0.03, 0.012, (0, -0.165, 0.6), C['iron'], 'torso', rot=(90, 0, 0), seg=12, bevel=0.0)
    # Head thrust forward: heavy brow, small red eyes, big jaw with tusks, pointed ears.
    hx, hy, hz = 0, -0.07, 0.86
    cylinder(0.06, 0.08, (0, -0.04, 0.8), C['orc'], 'head', seg=12, bevel=0.0)
    sphere(0.1, (hx, hy, hz), C['orc'], 'head', scale=(1.05, 1.0, 0.95), seg=20, rings=12)
    sphere(0.085, (hx, hy - 0.035, hz - 0.055), C['orc'], 'head', scale=(1.25, 0.95, 0.7), seg=18, rings=10)
    cube((0.17, 0.05, 0.035), (hx, hy - 0.08, hz + 0.03), C['orcDark'], 'head', bevel=0.014)
    for side in (-1, 1):
        sphere(0.014, (side * 0.04, hy - 0.093, hz + 0.003), C['eyeRed'], 'head', scale=(1.2, 0.6, 0.8), seg=8, rings=6)
        cone(0.017, 0.0, 0.07, (side * 0.055, hy - 0.11, hz - 0.045), C['tusk'], 'head', rot=(-12, side * 12, 0), seg=8)
        cone(0.03, 0.0, 0.1, (side * 0.115, hy + 0.01, hz + 0.01), C['orc'], 'head', rot=(0, side * -70, 0), seg=8, scale=(1, 0.5, 1))
    cube((0.06, 0.012, 0.012), (hx, hy - 0.122, hz - 0.075), C['black'], 'head', bevel=0.003)
    # Horned iron helmet with a team band.
    sphere(0.105, (hx, hy + 0.01, hz + 0.045), C['iron'], 'head', scale=(1.0, 1.0, 0.75), seg=20, rings=10)
    torus(0.104, 0.009, (hx, hy + 0.01, hz + 0.035), team, 'head')
    for side in (-1, 1):
        start = Vector((side * 0.075, hy + 0.01, hz + 0.09))
        a1 = math.radians(side * 62)
        d1 = Vector((math.sin(a1), 0, math.cos(a1)))
        mid = start + d1 * 0.11
        cone(0.034, 0.017, 0.11, tuple(start + d1 * 0.055), C['horn'], 'head', rot=(0, side * 62, 0), seg=10)
        a2 = math.radians(side * 18)
        d2 = Vector((math.sin(a2), 0, math.cos(a2)))
        cone(0.018, 0.0, 0.09, tuple(mid + d2 * 0.045), C['horn'], 'head', rot=(0, side * 18, 0), seg=10)
    # Massive spiked pauldrons over team cloth; thick green arms with bracers.
    sx, sz = ORC_RIG['shoulder']
    for side in (-1, 1):
        bone = 'arm.L' if side < 0 else 'arm.R'
        x = side * sx
        sphere(0.1, (x, 0.0, sz + 0.01), C['iron'], bone, scale=(1.1, 1.0, 0.75), seg=18, rings=10)
        cone(0.105, 0.075, 0.09, (x, 0, sz - 0.06), team, bone, seg=16, scale=(1.05, 0.95, 1))
        for k, (dx, dz) in enumerate(((0.0, 0.08), (side * 0.06, 0.06), (-side * 0.06, 0.06))):
            cone(0.022, 0.0, 0.08, (x + dx, 0.0, sz + dz), C['steel'], bone, rot=(0, side * (20 + k * 10), 0), seg=8)
        cylinder(0.06, 0.2, (x * 1.02, 0, 0.6), C['orc'], bone, rot=(0, side * -6, 0), seg=14)
        cylinder(0.064, 0.09, (x * 1.04, 0, 0.47), C['leather'], bone, seg=14)
        sphere(0.06, (x * 1.05, -0.015, 0.41), C['orcDark'], bone, seg=14, rings=8)
    # Great axe in the right fist: long haft, double-bitten iron head.
    along, rot = held((sx * 1.05, -0.03, 0.41), 58)
    cylinder(0.018, 0.62, along(0.2), C['wood'], 'arm.R', rot=rot, seg=10, bevel=0.0)
    for t in (0.0, 0.1, 0.38):
        cylinder(0.022, 0.025, along(t), C['leatherDark'], 'arm.R', rot=rot, seg=10, bevel=0.0)
    blade = [(0.0, -0.07), (0.07, -0.11), (0.14, -0.13), (0.17, 0.0), (0.14, 0.13), (0.07, 0.11), (0.0, 0.07)]
    head_at = along(0.44)
    for side in (-1, 1):
        pts = [(side * x, z) for x, z in blade]
        slab(pts, 0.02, head_at, C['steelDark'], 'arm.R', rot=rot, bevel=0.006)
    cone(0.02, 0.0, 0.08, along(0.55), C['steel'], 'arm.R', rot=rot, seg=6)
    return join('OrcGrunt')


# ---------------------------------------------------------------------------
# The soldiers' clips (shared by both factions).

def build_actions(arm, heavy=False):
    stride = 26 if heavy else 32
    walk = {}
    for i, f in enumerate((1, 7, 13, 19, 25)):
        s = (1, 0, -1, 0, 1)[i]
        bob = (0, 0.018, 0, 0.018, 0)[i]
        walk[f] = {
            'leg.L': (s * stride, 0, 0, 0),
            'leg.R': (-s * stride, 0, 0, 0),
            'arm.L': (-s * 18, 0, 0, 0),
            'arm.R': (s * 22, 0, 0, 0),
            'torso': (8 if heavy else 3, 0, s * (9 if heavy else 5), 0),
            'hips': (0, 0, -s * 3, bob),
            'head': (-6 if heavy else 0, 0, -s * 3, 0),
        }
    lean = 8 if heavy else 0
    idle = {
        1: {'torso': (lean, 0, 0, 0), 'arm.L': (0, 0, 3, 0), 'arm.R': (-8, 0, -3, 0), 'hips': (0, 0, 0, 0)},
        36: {'torso': (lean + 3, 0, 2, 0), 'arm.L': (-5, 0, 6, 0), 'arm.R': (-2, 0, -6, 0), 'head': (4, 0, 8, 0), 'hips': (0, 0, 0, -0.008)},
        72: {'torso': (lean, 0, 0, 0), 'arm.L': (0, 0, 3, 0), 'arm.R': (-8, 0, -3, 0), 'hips': (0, 0, 0, 0)},
    }
    attack = {
        1: {'arm.R': (0, 0, 0, 0), 'torso': (lean, 0, 0, 0)},
        7: {'arm.R': (-165, 0, -15, 0), 'torso': (lean - 10, 0, -22, 0), 'arm.L': (-25, 0, 10, 0), 'head': (-8, 0, 0, 0)},
        12: {'arm.R': (35, 0, 8, 0), 'torso': (lean + 16, 0, 18, 0), 'arm.L': (-10, 0, 0, 0), 'hips': (0, 0, 0, -0.02)},
        20: {'arm.R': (0, 0, 0, 0), 'torso': (lean, 0, 0, 0), 'arm.L': (0, 0, 0, 0)},
    }
    actions = [make_action(arm, 'Idle', 72, idle), make_action(arm, 'Walk', 25, walk), make_action(arm, 'Attack', 20, attack)]
    arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.rotation_euler = (0, 0, 0)
        pb.location = (0, 0, 0)
    return actions


FACTIONS = {
    'human_footman': (build_human, HUMAN_RIG, False),
    'orc_grunt': (build_orc, ORC_RIG, True),
}

# The other figures: kind -> (mesh builder, rig builder, clip builder).
FIGURES = {**workers.FIGURES, **ranged.FIGURES, **riders.FIGURES}
KINDS = [*FACTIONS, *FIGURES]


def build(kind, team=TEAM):
    if kind in FIGURES:
        model, rig, clips = FIGURES[kind]
        model(team)
        cull_hidden()
        body = join(''.join(word.capitalize() for word in kind.split('_')))
        arm = rig()
        bind(body, arm)
        return body, arm, clips(arm)
    builder, rig, heavy = FACTIONS[kind]
    body = builder(team)
    arm = build_rig(rig)
    bind(body, arm)
    acts = build_actions(arm, heavy)
    return body, arm, acts


# ---------------------------------------------------------------------------
# Export and previews.

def plastic_material():
    mat = bpy.data.materials.new('ToyPlastic')
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes['Principled BSDF']
    col = nt.nodes.new('ShaderNodeVertexColor')
    col.layer_name = 'Col'
    nt.links.new(col.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.34
    bsdf.inputs['Coat Weight'].default_value = 0.5
    bsdf.inputs['Coat Roughness'].default_value = 0.14
    return mat


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def export_glb(path):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_skins=True,
        export_animations=True,
        export_animation_mode='ACTIONS',
        export_vertex_color='ACTIVE',
        export_all_vertex_colors=False,
        export_materials='EXPORT',
        export_normals=True,
        export_texcoords=False,
    )


def setup_studio(res, studs=True):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.view_settings.view_transform = 'AgX'
    world = bpy.data.worlds.new('World')
    scene.world = world
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.6, 0.68, 0.78, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.5
    gm = bpy.data.materials.new('Baseplate')
    gm.use_nodes = True
    gb = gm.node_tree.nodes['Principled BSDF']
    gb.inputs['Base Color'].default_value = rgba('#3d8b3f')
    gb.inputs['Roughness'].default_value = 0.5
    bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, 0))
    bpy.context.active_object.data.materials.append(gm)
    if studs:
        bpy.ops.mesh.primitive_cylinder_add(radius=0.06, depth=0.04, vertices=16, location=(-3.9, -3.9, 0.02))
        stud = bpy.context.active_object
        stud.data.materials.append(gm)
        for p in stud.data.polygons:
            p.use_smooth = True
        for axis in (0, 1):
            m = stud.modifiers.new(f'array{axis}', 'ARRAY')
            m.count = 40
            m.use_relative_offset = False
            m.use_constant_offset = True
            m.constant_offset_displace = (0.2, 0, 0) if axis == 0 else (0, 0.2, 0)
    for loc, energy, size, rot in (
        ((-2.4, -2.8, 3.4), 560, 2.4, (42, 0, -40)),
        ((2.8, -1.6, 1.8), 140, 3.0, (60, 0, 55)),
        ((0.6, 2.8, 2.6), 300, 1.6, (-50, 0, 170)),
    ):
        bpy.ops.object.light_add(type='AREA', location=loc)
        light = bpy.context.active_object
        light.data.energy = energy
        light.data.size = size
        light.rotation_euler = [math.radians(a) for a in rot]


def camera(loc, target, lens=55):
    bpy.ops.object.camera_add(location=loc)
    cam = bpy.context.active_object
    cam.data.lens = lens
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = cam


def pose(arm, action, frame):
    arm.animation_data.action = action
    if hasattr(arm.animation_data, 'action_slot') and action.slots:
        arm.animation_data.action_slot = action.slots[0]
    bpy.context.scene.frame_set(frame)


def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def face_off(out):
    """The footman and the grunt side by side, from the front and from the game's camera."""
    clear_scene()
    setup_studio((1280, 860))
    mat = plastic_material()
    figs = []
    for kind, team, x, turn in (('human_footman', '#2f6fdb', -0.36, 28), ('orc_grunt', '#c8322b', 0.38, -32)):
        body, arm, acts = build(kind, team)
        body.data.materials.append(mat)
        arm.location.x = x
        arm.rotation_euler = (0, 0, math.radians(turn))
        figs.append((arm, acts))
    pose(figs[0][0], figs[0][1][0], 36)
    pose(figs[1][0], figs[1][1][2], 8)
    camera((0.0, -2.35, 1.25), (0, 0, 0.55), lens=52)
    render(os.path.join(out, 'factions_face_off.png'))
    # The same pair from the game's high camera, mid-stride.
    pose(figs[0][0], figs[0][1][1], 4)
    pose(figs[1][0], figs[1][1][1], 16)
    camera((0.0, -2.2, 2.9), (0, 0, 0.35), lens=48)
    render(os.path.join(out, 'factions_game_angle.png'))


# Pose sheets: one figure, a row of poses given as (clip, phase); None is the rest pose.
def sheet_poses(kind):
    strike = 0.0 if kind in ranged.FIGURES else 0.38  # archers loose at the start of the clip
    work = [('Work', 0.6), ('Work', 0.86)] if kind in workers.FIGURES else []
    return [None, ('Idle', 0.0), ('Walk', 0.0), ('Attack', strike), *work]


VIEWS = {  # name: (camera elevation in degrees, how far the figures turn to +X)
    'front': (14, 32),
    'game': (56, 32),
    'side': (8, 90),
    'back': (30, 212),
}


def pose_sheet(kind, poses, view, path, team=None, cell=360, samples=16):
    clear_scene()
    mounted = kind in riders.FIGURES
    step, height = (1.5, 1.75) if mounted else (0.95, 1.35)
    setup_studio((cell * len(poses), round(cell * height / step)), studs=False)
    scene = bpy.context.scene
    scene.cycles.samples = samples
    team = team or ('#2f6fdb' if kind.startswith('human') else '#c8322b')
    body, arm, acts = build(kind, team)
    body.data.materials.append(plastic_material())
    clips = {a.name: a for a in acts}
    elevation, yaw = VIEWS[view]
    for i, p in enumerate(poses):
        a, b = arm, body
        if i:
            a, b = arm.copy(), body.copy()
            bpy.context.collection.objects.link(a)
            bpy.context.collection.objects.link(b)
            b.parent = a
            b.modifiers[0].object = a
        a.location.x = (i - (len(poses) - 1) / 2) * step
        a.rotation_euler = (0, 0, math.radians(yaw))
        for pb in a.pose.bones:
            pb.matrix_basis.identity()
        if p:
            first, last = clips[p[0]].frame_range
            hold_pose(a, clips[p[0]], round(first + (last - first) * p[1]))
    e = math.radians(elevation)
    mid = Vector((0, 0, height * 0.42))
    bpy.ops.object.camera_add(location=mid + Vector((0, -math.cos(e), math.sin(e))) * 6)
    cam = bpy.context.active_object
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = max(step * len(poses), height)
    cam.rotation_euler = (math.pi / 2 - e, 0, 0)
    scene.camera = cam
    render(path)


def hold_pose(arm, action, frame):
    """Freezes an armature copy in one frame of a clip."""
    arm.animation_data_create()
    pose(arm, action, frame)
    held_pose = [pb.matrix_basis.copy() for pb in arm.pose.bones]
    arm.animation_data_clear()
    for pb, m in zip(arm.pose.bones, held_pose):
        pb.matrix_basis = m


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default='assets/models')
    ap.add_argument('--only', default='', help='comma-separated figure names; default all')
    ap.add_argument('--renders', default='', help='folder for the footman/grunt face-off renders')
    ap.add_argument('--poses', default='', help='folder for a pose sheet per figure (front and game camera)')
    args = ap.parse_args(argv)
    kinds = [k.strip() for k in args.only.split(',') if k.strip()] or KINDS
    unknown = [k for k in kinds if k not in KINDS]
    if unknown:
        ap.error(f'unknown figure {", ".join(unknown)}; choose from {", ".join(KINDS)}')
    os.makedirs(args.out, exist_ok=True)

    for kind in kinds:
        clear_scene()
        body, arm, _ = build(kind)
        body.data.materials.append(plastic_material())
        path = os.path.join(os.path.abspath(args.out), f'{kind}.glb')
        tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
        export_glb(path)
        print(f'EXPORTED {path} triangles~{tris}')

    if args.poses:
        out = os.path.abspath(args.poses)
        os.makedirs(out, exist_ok=True)
        for kind in kinds:
            for view in ('front', 'game'):
                pose_sheet(kind, sheet_poses(kind), view, os.path.join(out, f'{kind}_{view}.png'))

    if args.renders:
        out = os.path.abspath(args.renders)
        os.makedirs(out, exist_ok=True)
        face_off(out)


if __name__ == '__main__':
    main()
