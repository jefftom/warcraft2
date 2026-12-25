"""Painted figures: models from Tripo that keep their texture, for the standard 3D look.

    python tools/blender/painted.py lower orc_grunt body.glb gear.glb  # raw models -> assets/source/tripo/painted/
    python tools/blender/painted.py rig orc_grunt [--sheet out.png]    # -> assets/models/painted/

`lower` takes the raw downloads (about two million triangles; see unpack.mjs) down to
game size, puts the figure and what it carries (a second model) on one texture and bakes the colors and
the shade in the creases into it. Its result is kept in the repository, so that `rig`
can be run again without the downloads. `rig` adds a second, light mesh for crowds, a
skeleton with elbows and knees, soft weights and the clips (painted_moves.py, for
riders painted_riders.py), and writes a file for `node tools/blender/pack.mjs`. The game side is src/three/painted.js.
"""
import math
import os
import sys

import bpy  # isort: skip
import bmesh
import numpy as np
from mathutils import Matrix, Vector
from mathutils.kdtree import KDTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import painted_riders as riders  # noqa: E402
from kit import bind, skeleton  # noqa: E402
from painted_moves import RIGHT, clips_of, side  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TEXTURE = 1024
GEAR_SHRUNK = 0.65  # so that what is carried takes no more of the texture than it needs
ASIDE = 2.0  # how far to the side what it carries is kept until it is put into the hand, one part a unit after the other

# The tools and loads of both workers.
WORK = dict(
    weapon=dict(at=(0, 0.25), size=0.60, grip=-0.13, flip=True),
    pick=dict(at=(0.25, 0.55), size=0.58, grip=-0.13, flip=True),
    sack=dict(at=(0.45, 0.80), size=0.27, spot=(0.27, 0.02, 0.89), hand=(0.30, -0.13, 0.83)),
    logs=dict(at=(0.75, 1), size=0.52, spot=(0.265, 0.0, 0.85), lying=True),
)

# Joints of a figure one unit high that stands on the ground and faces -Y, for one side.
#   yellow   the weapon's yellow metal is meant to be iron; pale: its yellow wood to be brown
#   plate    shoulder plates: further out than, higher than, lower than
#   helmet   nothing closer in and higher than this may bend
#   cloth    a flap between the legs: half its width, where it hangs from and, if the legs
#            are as close in, how far to the front and to the back it is and how far down it goes
#   pack     what is on the back: further back than, lower than (and again, if it has steps)
#   tail     long hair down the back: further back than, higher than, and up to where it goes to
#            the left at its end and for each unit further up
#   ahead    the model is moved back by this much first: Tripo centers a figure together with its cape
#   cape     a cape or the skirts of a coat, with two bones of its own. `on`: the bone that it hangs
#            from, `top` and `y`: where; `mid`: where the second bone begins, `end`: the hem. It is
#            all that is further back than `back` or further out than `wide`, both given as (height,
#            distance) from the top down, but nothing `beside` that: there are the arms; with `red`
#            only what has the color of the cloth. `arm`: further out than the first (all of it from
#            the second on) and higher than the third, it goes with the arm by the fourth. `flow`:
#            how freely it swings; `edge`: over this distance it takes over from the legs
#   gown     a skirt under that cape: `top`, `end`, `back` and `wide` as above; it swings with the cape
#   hair     long hair that lies on the cape: further `back` than, below `top` and above `end`
#   own      boxes (left, right, front, back, bottom, top; x as seen from the front) that go with one
#            bone, or with a first one at their top and a second one at their bottom
#   even     between these heights points go with their neighbors: for a cloak of many loose leaves
#   step     half a step's length, 0.187 for most
#   gear     what it carries, a second model with its parts side by side. `at`: where the
#            middle of a part is (left to right, 0 to 1), `size`: its height in the end,
#            `grip`: how far above or below its middle it is held, in its own height,
#            `back`: what sticks out further than this share of its depth is pressed flat
#            (straps), `flip`: turned around, so that the blade is in front, `spot`: where a
#            load is on the right shoulder, and `hand`: where that hand holds it, `turn`:
#            degrees about the upright to make it face the front, `cut`: boxes in which nothing
#            is kept, as shares of its size (left, right, front, back, bottom, top; after the
#            turn), `off`: how far beside its middle it is held, in its own height
#            `lamp`: what hangs from it and swings by itself: the `box` that holds it, in shares as
#            for `cut`, and the `hinge` (left to right, up); `stands`: where someone leans on it
#            (to the side, to the front) and how far its hook is turned aside
#            `strings`: (left to right, bottom, top), made anew, since thin ones don't survive
#   shared   the second model has things for others in it as well: all that isn't between
#            the numbers of an `at` is left out
# Riders have no legs of their own. Points in the middle of a figure are (y, z).
#   waist, neck, top      the rider's back, from the saddle to the crown of the head
#   mount    `middle` and `chest`: its trunk, `neck`, `poll`, `nose`: up to its head and along
#            it, `tail`: down along it, `front` and `hind`: a leg, from the shoulder or the hip
#            by the knee or the hock and the fetlock to the toe; `stiff`: boxes that go with one
#            bone; `covered`: how far down a long cloth hides the hind legs
#   rider    in front of the rider, behind the rider, and below the rider's coat
#   arms     the arms are further out than this
#   drape    what hangs from the saddle: further out than this and higher than the soles of the
#            rider's boots, or in the colors of the cloth and higher than this; behind and before
#   ways     how they move, see painted_riders.py
FIGURES = {
    'orc_grunt': dict(
        height=0.99, faces=7400, weapon_faces=560, light=2300, yellow=True,
        hips=0.47, neck=0.79, face=-0.05, shoulder=(0.205, 0.02, 0.70), elbow=(0.315, 0.03, 0.565), wrist=(0.36, -0.03, 0.41), fist=(0.372, -0.05, 0.362),
        hip=(0.10, 0.0, 0.45), knee=(0.155, -0.01, 0.27), ankle=(0.19, 0.03, 0.075), toe=(0.21, -0.10, 0.02),
        plate=(0.15, 0.69, 0.92), helmet=(0.125, 0.84), cloth=(0.085, 0.43),
        gear=dict(weapon=dict(at=(0, 1), size=0.80, grip=-0.17)), clips='axe',
    ),
    'human_footman': dict(
        height=0.97, faces=7200, weapon_faces=900, light=2300,
        hips=0.49, neck=0.77, face=-0.05, shoulder=(0.16, 0.01, 0.70), elbow=(0.21, 0.02, 0.595), wrist=(0.255, -0.005, 0.455), fist=(0.268, -0.015, 0.41),
        hip=(0.08, 0.0, 0.44), knee=(0.125, -0.01, 0.275), ankle=(0.155, 0.02, 0.09), toe=(0.165, -0.10, 0.02),
        plate=(0.115, 0.625, 0.86), helmet=(0.12, 0.765), cloth=(0.085, 0.48),
        gear=dict(weapon=dict(at=(0, 0.45), size=0.66, grip=-0.38), shield=dict(at=(0.45, 1), size=0.50, grip=0, back=0.6)), clips='sword',
    ),
    'human_peasant': dict(
        height=0.90, faces=6400, weapon_faces=1700, light=2450,
        hips=0.46, neck=0.77, face=-0.06, shoulder=(0.17, 0.015, 0.70), elbow=(0.243, 0.0, 0.568), wrist=(0.30, -0.035, 0.462), fist=(0.318, -0.05, 0.413),
        hip=(0.09, 0.0, 0.43), knee=(0.12, -0.005, 0.275), ankle=(0.155, 0.02, 0.09), toe=(0.18, -0.10, 0.02),
        helmet=(0.2, 0.815), gear=WORK, clips='work',
    ),
    'human_archer': dict(
        height=0.91, faces=7200, weapon_faces=800, light=2300,
        hips=0.55, neck=0.80, face=-0.05, shoulder=(0.13, 0.01, 0.72), elbow=(0.213, 0.01, 0.613), wrist=(0.255, -0.01, 0.51), fist=(0.268, -0.02, 0.472),
        hip=(0.07, 0.0, 0.50), knee=(0.095, -0.005, 0.30), ankle=(0.137, 0.02, 0.08), toe=(0.15, -0.09, 0.02),
        helmet=(0.085, 0.84), pack=(0.078, 1),
        gear=dict(bow=dict(at=(0, 0.6), size=0.80, grip=-0.03), arrow=dict(at=(0.6, 1), size=0.52)), clips='bow',
    ),
    'orc_peon': dict(
        height=0.87, faces=6400, weapon_faces=1700, light=2450,
        hips=0.46, neck=0.79, face=-0.06, shoulder=(0.182, 0.015, 0.723), elbow=(0.265, 0.005, 0.585), wrist=(0.322, -0.01, 0.445), fist=(0.338, -0.017, 0.39),
        hip=(0.09, 0.0, 0.42), knee=(0.14, 0.0, 0.25), ankle=(0.19, 0.035, 0.075), toe=(0.21, -0.09, 0.02),
        helmet=(0.17, 0.855), cloth=(0.155, 0.455, -0.093, 0.105), gear=WORK, clips='work',
    ),
    'orc_axe_thrower': dict(
        height=1.0, faces=7600, weapon_faces=500, light=2350,
        hips=0.49, neck=0.75, face=-0.055, shoulder=(0.142, 0.0, 0.708), elbow=(0.205, 0.0, 0.584), wrist=(0.243, -0.015, 0.456), fist=(0.254, -0.027, 0.409),
        hip=(0.075, 0.0, 0.46), knee=(0.105, -0.005, 0.28), ankle=(0.155, 0.017, 0.075), toe=(0.165, -0.085, 0.02),
        plate=(0.11, 0.655, 0.80), helmet=(0.105, 0.79), cloth=(0.08, 0.47, -0.05, 0.05), pack=(0.078, 0.88),
        gear=dict(weapon=dict(at=(0, 1), size=0.42, grip=-0.2)), clips='throw',
    ),
    'elf_forager': dict(
        height=0.92, faces=6500, weapon_faces=1600, light=2450,
        hips=0.47, neck=0.775, face=-0.06, shoulder=(0.135, -0.005, 0.715), elbow=(0.19, -0.015, 0.595), wrist=(0.238, -0.035, 0.495), fist=(0.25, -0.05, 0.445),
        hip=(0.085, -0.01, 0.43), knee=(0.10, -0.01, 0.285), ankle=(0.14, 0.01, 0.09), toe=(0.155, -0.11, 0.02),
        helmet=(0.2, 0.80), cloth=(0.17, 0.50, -0.08, 0.052, 0.32), pack=(0.045, 0.79, 0.07, 0.80, 0.143, 0.83),
        gear=dict(
            weapon=dict(at=(0.18, 0.52), size=0.60, grip=-0.13, flip=True),
            pick=dict(at=(0, 0.2), size=0.54, grip=-0.22),
            sack=dict(at=(0.38, 0.78), size=0.19, spot=(0.30, -0.05, 0.735), hand=(0.30, -0.09, 0.635)),
            logs=dict(at=(0.77, 1), size=0.50, spot=(0.27, -0.03, 0.765), lying=True),
        ), clips='work',
    ),
    'elf_briar_guard': dict(
        height=1.05, faces=7400, weapon_faces=900, light=2350, pale=True,
        hips=0.48, neck=0.735, face=-0.06, shoulder=(0.14, -0.01, 0.685), elbow=(0.17, -0.015, 0.565), wrist=(0.22, -0.03, 0.455), fist=(0.226, -0.04, 0.42),
        hip=(0.08, -0.01, 0.43), knee=(0.108, -0.015, 0.27), ankle=(0.135, 0.005, 0.09), toe=(0.15, -0.10, 0.02),
        plate=(0.095, 0.635, 0.77), helmet=(0.125, 0.765), cloth=(0.15, 0.52, -0.083, 0.036, 0.268),
        gear=dict(
            weapon=dict(at=(0, 0.28), size=1.22, grip=-0.10, cut=[(0.505, 1, 0, 1, 0, 1)]),  # a spare spear
            shield=dict(at=(0.5, 1), size=0.50, grip=0, back=0.6, turn=34, cut=[(0.14, 0.86, 0.63, 1, 0.81, 1)]),  # a bracket above its rim
        ), clips='spear',
    ),
    'elf_longbow': dict(
        height=0.95, faces=7200, weapon_faces=900, light=2300, pale=True,
        hips=0.54, neck=0.795, face=-0.06, shoulder=(0.125, -0.015, 0.725), elbow=(0.155, -0.02, 0.612), wrist=(0.20, -0.035, 0.505), fist=(0.212, -0.04, 0.46),
        hip=(0.065, -0.01, 0.49), knee=(0.095, -0.02, 0.30), ankle=(0.125, 0.0, 0.09), toe=(0.145, -0.10, 0.02),
        helmet=(0.115, 0.845), cloth=(0.13, 0.54, -0.082, 0.018, 0.36), pack=(0.045, 0.9), tail=(0.035, 0.69, 0.0, 0.27),
        gear=dict(
            bow=dict(at=(0, 0.6), size=1.02, grip=-0.07, off=-0.078, turn=180, cut=[
                (0.924, 1, 0, 1, 0.10, 0.92), (0.44, 1, 0, 1, 0.40, 0.48), (0, 0.21, 0, 1, 0.40, 0.48)]),  # its stiff string and some sticks
            arrow=dict(at=(0.6, 1), size=0.58),
        ), clips='bow',
    ),
    'human_champion': dict(  # Marshal Thorne
        height=1.2, faces=7500, weapon_faces=900, light=2400, shared=True, ahead=0.07,
        hips=0.50, neck=0.845, face=-0.05, shoulder=(0.145, 0.0, 0.785), elbow=(0.23, 0.0, 0.625), wrist=(0.274, -0.045, 0.525), fist=(0.28, -0.06, 0.47),
        hip=(0.075, 0.0, 0.47), knee=(0.133, -0.01, 0.30), ankle=(0.142, 0.03, 0.075), toe=(0.16, -0.09, 0.02),
        plate=(0.115, 0.70, 0.87), helmet=(0.075, 0.855), cloth=(0.075, 0.50, -0.083, 1),
        cape=dict(on='torso', top=0.82, y=0.05, mid=0.47, end=0.13, back=[(0.88, 0.01), (0.80, 0.065), (0.70, 0.075), (0.45, 0.088), (0.10, 0.10)], red=True),
        gear=dict(weapon=dict(at=(0, 0.2), size=0.68, grip=-0.38), shield=dict(at=(0.25, 0.45), size=0.45, grip=0, back=0.6)), clips='sword',
    ),
    'human_captain': dict(  # Wren
        height=1.17, faces=7600, weapon_faces=900, light=2400, shared=True, ahead=0.0,
        hips=0.53, neck=0.795, face=-0.05, shoulder=(0.12, 0.005, 0.74), elbow=(0.183, 0.0, 0.627), wrist=(0.224, -0.005, 0.518), fist=(0.25, -0.013, 0.464),
        hip=(0.07, 0.0, 0.49), knee=(0.10, -0.008, 0.286), ankle=(0.142, 0.02, 0.073), toe=(0.17, -0.10, 0.02),
        helmet=(0.17, 0.835),
        cape=dict(on='hips', top=0.565, y=0.03, mid=0.36, end=0.14,
                  back=[(0.55, 0.05), (0.45, 0.062), (0.30, 0.075), (0.10, 0.085)], wide=[(0.55, 0.10), (0.45, 0.13), (0.30, 0.147), (0.25, 0.168), (0.10, 0.17)],
                  beside=[(0.57, 0.12), (0.50, 0.145), (0.46, 0.18), (0.42, 0.21), (0.10, 0.4)]),
        own=[
            ((-0.095, -0.02, -0.2, -0.05, 0.66, 0.80), 'head', 'torso'),  # the braid
            ((-0.2, 0.2, 0.0, 0.2, 0.76, 0.835), 'torso'),  # the collar
            ((0.07, 0.14, -0.2, -0.055, 0.41, 0.57), 'hips'),  # the spyglass
        ],
        gear=dict(weapon=dict(at=(0, 0.2), size=0.84, grip=-0.20, off=-0.0155, flip=True)), clips='gun',
    ),
    'orc_champion': dict(  # Gorra
        height=1.22, faces=7700, weapon_faces=700, light=2400, shared=True, ahead=0.03,
        hips=0.50, neck=0.80, face=-0.06, shoulder=(0.17, 0.013, 0.74), elbow=(0.246, 0.02, 0.60), wrist=(0.29, -0.01, 0.48), fist=(0.31, -0.015, 0.42),
        hip=(0.09, 0.0, 0.45), knee=(0.14, 0.0, 0.30), ankle=(0.187, 0.025, 0.085), toe=(0.20, -0.10, 0.02),
        helmet=(0.115, 0.80), cloth=(0.073, 0.50, -0.08, 0.105, 0.14),
        own=[
            ((-0.2, -0.02, 0.10, 0.3, 0.60, 0.90), 'head', 'torso'),  # the braid
        ],
        gear=dict(weapon=dict(at=(0.5, 0.7), size=0.88, grip=0.0, off=0.028)), clips='great',
    ),
    'orc_captain': dict(  # Old Mog
        height=1.1, faces=7800, weapon_faces=900, light=4000, shared=True, ahead=-0.02, step=0.14,
        hips=0.46, neck=0.745, face=-0.10, shoulder=(0.19, 0.0, 0.725), elbow=(0.305, -0.03, 0.555), wrist=(0.36, -0.07, 0.473), fist=(0.37, -0.105, 0.386),
        hip=(0.10, 0.0, 0.42), knee=(0.16, 0.0, 0.255), ankle=(0.16, 0.005, 0.08), toe=(0.20, -0.15, 0.02),
        cloth=(0.08, 0.50, -0.155, 1, 0.1),
        cape=dict(on='torso', top=0.68, y=0.05, mid=0.42, end=0.13, flow=0.6, back=[(0.72, 0.10), (0.60, 0.075), (0.50, 0.06), (0.30, 0.055), (0.20, 0.065), (0.10, 0.08)]),
        own=[
            ((-0.18, 0.25, -0.3, 0.2, 0.845, 1.1), 'head'),
            ((-0.125, 0.125, -0.3, -0.10, 0.50, 0.80), 'head', 'torso'),  # the beard
        ],
        gear=dict(weapon=dict(at=(0.25, 0.5), size=1.12, grip=-0.07, off=0.085)), clips='staff',
    ),
    'elf_champion': dict(  # Queen Ilsabet
        height=1.3, faces=8000, weapon_faces=500, light=2500, shared=True, ahead=0.065,
        hips=0.53, neck=0.835, face=-0.06, shoulder=(0.105, 0.02, 0.75), elbow=(0.155, 0.0, 0.627), wrist=(0.228, -0.025, 0.505), fist=(0.224, -0.02, 0.46),
        hip=(0.065, 0.0, 0.49), knee=(0.087, -0.01, 0.30), ankle=(0.125, 0.02, 0.075), toe=(0.137, -0.085, 0.02),
        plate=(0.09, 0.705, 0.815), helmet=(0.12, 0.84), cloth=(0.045, 0.54, -0.055, 1, 0.22),
        cape=dict(on='torso', top=0.76, y=0.05, mid=0.42, end=0.06, red=True, arm=(0.10, 0.18, 0.50, 0.6),
                  back=[(0.80, 0.0), (0.72, -0.03), (0.60, 0.0), (0.45, 0.04), (0.10, 0.06)]),
        hair=dict(top=0.84, end=0.54, back=[(0.85, 0.05), (0.75, 0.08), (0.65, 0.095), (0.55, 0.11)]),
        gown=dict(top=0.53, back=[(0.55, 0.05), (0.05, 0.055)], wide=[(0.55, 0.10), (0.42, 0.137), (0.30, 0.145), (0.05, 0.16)],
                  beside=[(0.55, 0.13), (0.50, 0.15), (0.42, 0.18), (0.38, 0.4)]),
        gear=dict(weapon=dict(at=(0.8, 1), size=0.70, grip=-0.38)), clips='blade',
    ),
    'elf_captain': dict(  # Nettle
        height=1.13, faces=7600, weapon_faces=1000, light=2400, shared=True, ahead=0.02,
        hips=0.52, neck=0.785, face=-0.06, shoulder=(0.115, 0.0, 0.745), elbow=(0.174, -0.01, 0.605), wrist=(0.215, -0.045, 0.505), fist=(0.215, -0.06, 0.445),
        hip=(0.07, 0.0, 0.46), knee=(0.10, 0.01, 0.30), ankle=(0.146, 0.025, 0.075), toe=(0.17, -0.075, 0.02),
        helmet=(0.17, 0.815),
        cape=dict(on='torso', top=0.72, y=0.05, mid=0.54, end=0.36, red=True, arm=(0.10, 0.16, 0.45, 0.6), flow=1.2, back=[(0.75, 0.03), (0.50, 0.03), (0.35, 0.045)]),
        own=[((-0.2, -0.07, 0.06, 0.3, 0.64, 0.87), 'torso')],  # the quiver
        gear=dict(
            bow=dict(at=(0.65, 0.72), size=0.86, grip=0.0, off=-0.031, cut=[
                (0, 0.27, 0, 1, 0.42, 0.475), (0.50, 1, 0, 1, 0.42, 0.485), (0.66, 0.80, 0, 1, 0.36, 0.54), (0.68, 1, 0, 1, 0.115, 0.27), (0.79, 0.84, 0, 1, 0.74, 0.885), (0, 0.615, 0, 1, 0, 0.105)]),
            arrow=dict(at=(0.86, 1), size=0.50),
        ), clips='bow',
    ),
    'human_caster': dict(  # the Lamplighter
        height=1.03, faces=7000, weapon_faces=1100, light=2500, shared=True, ahead=0.02, step=0.15,
        hips=0.52, neck=0.79, face=-0.06, shoulder=(0.145, 0.02, 0.745), elbow=(0.215, 0.02, 0.635), wrist=(0.287, -0.03, 0.527), fist=(0.308, -0.055, 0.445),
        hip=(0.085, 0.0, 0.46), knee=(0.125, 0.01, 0.27), ankle=(0.155, 0.03, 0.085), toe=(0.175, -0.10, 0.02),
        plate=(0.125, 0.675, 0.80), helmet=(0.16, 0.785), cloth=(0.045, 0.53, -0.09, 1, 0.26),
        cape=dict(on='hips', top=0.56, y=0.05, mid=0.38, end=0.20, edge=0.06, back=[(0.55, 0.065), (0.45, 0.075), (0.30, 0.09), (0.18, 0.10)],
                  wide=[(0.55, 0.105), (0.45, 0.135), (0.35, 0.165), (0.20, 0.195)], beside=[(0.57, 0.14), (0.50, 0.17), (0.46, 0.20), (0.42, 0.235), (0.20, 0.4)]),
        own=[
            ((-0.075, 0.075, -0.2, -0.065, 0.74, 0.80), 'head', 'torso'),  # the beard
            ((-0.195, -0.08, -0.15, 0.0, 0.415, 0.50), 'hips'),  # the bag
            ((-0.168, -0.08, -0.15, 0.0, 0.50, 0.56), 'hips'),
            ((0.085, 0.17, -0.17, -0.04, 0.43, 0.56), 'hips'),  # the oil can
        ],
        gear=dict(weapon=dict(at=(0, 0.25), size=1.22, grip=-0.04, off=-0.064, flip=True, stands=(0.33, -0.17, 35), lamp=dict(box=(0.345, 1, 0, 1, 0.62, 0.888), hinge=(0.68, 0.90)))),
        clips='staff',
    ),
    'orc_caster': dict(  # the Bog Witch
        height=1.12, faces=6700, weapon_faces=900, light=2580, shared=True, step=0.13, even=(0.40, 0.74),
        hips=0.43, neck=0.70, face=-0.10, shoulder=(0.165, 0.0, 0.655), elbow=(0.25, -0.015, 0.505), wrist=(0.272, -0.065, 0.42), fist=(0.285, -0.088, 0.336),
        hip=(0.10, 0.0, 0.39), knee=(0.137, 0.005, 0.235), ankle=(0.15, 0.025, 0.085), toe=(0.17, -0.10, 0.02),
        helmet=(0.3, 0.73), cloth=(0.085, 0.44, -0.115, 1, 0.07),
        cape=dict(on='torso', top=0.68, y=0.06, mid=0.46, end=0.23, flow=0.6, arm=(0.10, 0.22, 0.44, 0.6),
                  back=[(0.72, 0.09), (0.60, 0.085), (0.50, 0.06), (0.40, 0.068), (0.30, 0.098), (0.20, 0.14)]),
        gown=dict(top=0.45, end=0.11, edge=0.05, back=[(0.45, 0.04), (0.30, 0.06), (0.10, 0.08)], wide=[(0.45, 0.13), (0.35, 0.165), (0.25, 0.185), (0.10, 0.20)],
                  beside=[(0.46, 0.17), (0.40, 0.195), (0.33, 0.215), (0.28, 0.24), (0.27, 0.4)]),
        own=[
            ((-0.115, -0.04, -0.3, -0.125, 0.58, 0.73), 'head', 'torso'),  # her braids
            ((0.075, 0.14, -0.3, -0.125, 0.58, 0.73), 'head', 'torso'),
            ((-0.2, 0.2, 0.14, 0.3, 0.60, 0.72), 'head', 'torso'),  # and behind
            ((-0.3, 0.3, 0.09, 0.3, 0.70, 0.76), 'head'),  # the brim
            ((-0.16, -0.045, -0.3, -0.115, 0.27, 0.45), 'hips'),  # the bottle and the bone
        ],
        gear=dict(weapon=dict(at=(0.3, 0.62), size=1.12, grip=-0.055, off=-0.046, flip=True, stands=(0.36, -0.20, 30), lamp=dict(box=(0.475, 1, 0, 1, 0.655, 0.885), hinge=(0.73, 0.89)))),
        clips='staff',
    ),
    'elf_caster': dict(  # the Songstress
        height=1.03, faces=7400, weapon_faces=900, light=2450, shared=True, ahead=0.05,
        hips=0.55, neck=0.83, face=-0.06, shoulder=(0.105, 0.01, 0.77), elbow=(0.18, 0.015, 0.64), wrist=(0.245, 0.0, 0.55), fist=(0.265, -0.005, 0.514),
        hip=(0.065, 0.01, 0.50), knee=(0.10, 0.0, 0.29), ankle=(0.125, 0.01, 0.085), toe=(0.14, -0.09, 0.02),
        helmet=(0.2, 0.84), cloth=(0.04, 0.58, -0.06, 1, 0.26),
        cape=dict(on='torso', top=0.80, y=0.06, mid=0.55, end=0.34, flow=0.8, back=[(0.85, 0.045), (0.75, 0.05), (0.70, 0.052), (0.60, 0.068), (0.50, 0.095), (0.40, 0.118), (0.30, 0.15)]),
        hair=dict(top=0.86, end=0.58, back=[(0.90, 0.03), (0.80, 0.045), (0.70, 0.052), (0.55, 0.08)]),
        gown=dict(top=0.57, end=0.10, edge=0.06, back=[(0.60, 0.045), (0.45, 0.06), (0.30, 0.07), (0.08, 0.08)], wide=[(0.60, 0.09), (0.50, 0.11), (0.40, 0.135), (0.30, 0.155), (0.10, 0.17)],
                  beside=[(0.60, 0.12), (0.55, 0.145), (0.50, 0.15), (0.47, 0.155), (0.455, 0.4)]),
        own=[  # the sleeves
            *(((*sorted((0.10 * s, 0.4 * s)), -0.1, 0.055, 0.60, 0.68), f'arm.{n}', f'fore.{n}') for s, n in ((-RIGHT, 'L'), (RIGHT, 'R'))),
            *(((*sorted((0.156 * s, 0.4 * s)), -0.2, 0.11, 0.44, 0.60), f'fore.{n}') for s, n in ((-RIGHT, 'L'), (RIGHT, 'R'))),
        ],
        gear=dict(harp=dict(at=(0.7, 1), size=0.36, grip=-0.13, off=-0.30, flip=True, cut=[  # its thin strings
            (0.27, 0.345, 0, 1, 0.235, 0.77), (0.345, 0.42, 0, 1, 0.265, 0.765), (0.42, 0.49, 0, 1, 0.305, 0.73), (0.49, 0.56, 0, 1, 0.345, 0.70), (0.56, 0.64, 0, 1, 0.40, 0.675), (0.64, 0.70, 0, 1, 0.46, 0.655)],
            strings=[(0.285, 0.20, 0.80), (0.355, 0.22, 0.79), (0.425, 0.25, 0.755), (0.495, 0.29, 0.72), (0.565, 0.335, 0.685), (0.64, 0.40, 0.665)])),
        clips='harp',
    ),
    'human_knight': dict(
        height=1.38, faces=9500, weapon_faces=1000, light=3000, shared=True,
        waist=(0.005, 0.63), neck=(0.03, 0.81), top=(0.01, 0.96),
        shoulder=(0.096, 0.028, 0.765), elbow=(0.146, 0.028, 0.677), fist=(0.18, -0.004, 0.582),
        mount=dict(
            middle=(0.10, 0.46), chest=(-0.17, 0.45), neck=(-0.21, 0.49), poll=(-0.31, 0.69), nose=(-0.435, 0.57),
            tail=[(0.31, 0.518), (0.405, 0.41), (0.42, 0.23)],
            front=[(0.065, -0.195, 0.39), (0.065, -0.165, 0.195), (0.068, -0.163, 0.086), (0.073, -0.195, 0.01)],
            hind=[(0.07, 0.26, 0.40), (0.07, 0.296, 0.21), (0.07, 0.296, 0.082), (0.073, 0.246, 0.01)],
            covered=0.285, stiff=[('rear', 0.316, 0.346, 0.235, 0.5)],
        ),
        rider=(-0.075, 0.09, 0.565), arms=0.115, drape=(0.108, 0.245, 0.22, -0.175, 0.345),
        plate=(0.075, 0.735), helmet=(0.06, 0.82),
        gear=dict(weapon=dict(at=(0, 0.14), size=0.90, grip=-0.336), shield=dict(at=(0.16, 0.5), size=0.36, grip=0)),
        clips='ride', ways=dict(
            blow='thrust', held=(14, 6, 0), ready=(0.34, -0.30, -0.62), reins=(0.10, -0.55, -0.42),
            lance=[(0.30, 0.10, -0.52), (0.34, 0.42, -0.36), (0.02, -0.86, -0.20)], level=92, idle=0,
            stride=1.7, duty=0.30, beats=dict(hind_L=0, hind_R=0.10, front_L=0.36, front_R=0.48), lift=dict(front=0.13, hind=0.10),
            curl=dict(front=88, hind=62), under=dict(front=0.0, hind=-0.02), pitch=6, bend=5, bob=0.030, sink=0.015, stretch=9, nod=8, stream=30, lean=11, tip=22,
        ),
    ),
    'orc_wolf_rider': dict(
        height=1.27, faces=9700, weapon_faces=800, light=3000, shared=True,
        waist=(-0.085, 0.625), neck=(-0.085, 0.845), top=(-0.12, 0.96),
        shoulder=(0.125, -0.062, 0.79), elbow=(0.168, -0.062, 0.705), fist=(0.235, -0.10, 0.59),
        mount=dict(
            middle=(0.12, 0.42), chest=(-0.24, 0.40), neck=(-0.27, 0.47), poll=(-0.41, 0.53), nose=(-0.59, 0.45),
            tail=[(0.27, 0.49), (0.37, 0.34), (0.47, 0.21), (0.585, 0.075)],
            front=[(0.09, -0.25, 0.37), (0.095, -0.212, 0.20), (0.098, -0.218, 0.08), (0.10, -0.33, 0.015)],
            hind=[(0.09, 0.19, 0.38), (0.095, 0.29, 0.20), (0.098, 0.27, 0.08), (0.10, 0.17, 0.015)],
        ),
        rider=(-0.19, 0.025, 0.555), arms=0.15, drape=(0.172, 0.34, 0.20, -0.235, 0.12),
        plate=(0.08, 0.785), helmet=(0.068, 0.862),
        gear=dict(weapon=dict(at=(0.42, 0.68), size=0.62, grip=-0.2)),
        clips='ride', ways=dict(
            blow='chop', held=(8, 14, 0), ready=(0.40, -0.44, -0.30), reins=(0.02, -0.62, -0.62), idle=0,
            stride=1.9, duty=0.27, beats=dict(hind_L=0, hind_R=0.07, front_L=0.44, front_R=0.52), lift=dict(front=0.10, hind=0.09),
            curl=dict(front=70, hind=45), under=dict(front=0.0, hind=-0.03), pitch=8, bend=13, bob=0.035, sink=0.03, stretch=6, nod=9, stream=26, lean=13, tip=14,
        ),
    ),
    'elf_stag_rider': dict(
        height=1.38, faces=9700, weapon_faces=800, light=3000, shared=True,
        waist=(0.07, 0.62), neck=(0.085, 0.812), top=(0.095, 0.94),
        shoulder=(0.074, 0.093, 0.764), elbow=(0.122, 0.105, 0.677), fist=(0.19, 0.119, 0.593),
        mount=dict(
            middle=(0.13, 0.42), chest=(-0.14, 0.42), neck=(-0.15, 0.48), poll=(-0.213, 0.673), nose=(-0.39, 0.625),
            tail=[(0.33, 0.50), (0.40, 0.43)],
            front=[(0.062, -0.118, 0.36), (0.062, -0.113, 0.214), (0.063, -0.117, 0.082), (0.07, -0.16, 0.015)],
            hind=[(0.062, 0.25, 0.37), (0.064, 0.342, 0.22), (0.065, 0.337, 0.082), (0.07, 0.275, 0.015)],
            stiff=[('skull', -0.45, -0.115, 0.735, 1.1)],  # antlers and all
        ),
        rider=(-0.03, 0.2, 0.555), arms=0.135, drape=(0.112, 0.30, 0.225, -0.155, 0.355),
        plate=(0.06, 0.75), helmet=(0.09, 0.82),
        gear=dict(weapon=dict(at=(0.7, 1), size=0.90, grip=-0.22)), pale=True,
        clips='ride', ways=dict(
            blow='thrust', held=(4, 20, 0), ready=(0.44, -0.30, -0.50), reins=(0.02, -0.66, -0.60),
            lance=[(0.44, 0.05, -0.72), (0.46, 0.40, -0.62), (0.46, -0.74, -0.58)], level=93,  # under the antlers
            idle=0,
            stride=2.0, duty=0.25, beats=dict(hind_L=0, hind_R=0.06, front_L=0.42, front_R=0.50), lift=dict(front=0.14, hind=0.11),
            curl=dict(front=80, hind=55), under=dict(front=0.0, hind=-0.03), pitch=8, bend=6, bob=0.045, sink=0.012, stretch=5, nod=6, stream=25, lean=12, tip=4,
        ),
    ),
}


def say(*words):
    print('painted:', *words, flush=True)


def new_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def load(path, place):
    """The one mesh of a glTF file, with `place` applied to its points."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.abspath(path))
    obj = next(o for o in bpy.data.objects if o not in before and o.type == 'MESH')
    world = obj.matrix_world.copy()
    obj.parent = None
    obj.data.transform(place @ world)
    obj.matrix_world = Matrix.Identity(4)
    return obj


def only(*objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[-1]


def pixels(image):
    a = np.empty(len(image.pixels), dtype=np.float32)
    image.pixels.foreach_get(a)
    return a.reshape(-1, 4)


def iron_for_yellow(obj):
    """Tripo likes to paint blades yellow; makes that worn iron."""
    image = next(n.image for n in obj.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and 'Color' in n.image.name)
    a = pixels(image)
    r, g, b = a[:, 0], a[:, 1], a[:, 2]
    much = (np.clip((np.minimum(r, g) - b - 0.07) / 0.12, 0, 1) * (g > r * 0.72))[:, None]
    light = 0.45 * r + 0.55 * g
    iron = np.stack([light * 0.70, light * 0.71, light * 0.75], 1)
    a[:, :3] = a[:, :3] * (1 - much) + iron * much
    image.pixels.foreach_set(a.ravel())
    image.update()
    image.pack()


def wood_for_yellow(obj):
    """Shafts and bows come out as bright as brass; makes them brown."""
    image = next(n.image for n in obj.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and 'Color' in n.image.name)
    a = pixels(image)
    r, g, b = a[:, 0], a[:, 1], a[:, 2]
    much = (np.clip((g - b - 0.08) / 0.15, 0, 1) * (g > r * 0.5))[:, None]
    a[:, :3] *= 1 - much * (1 - np.array([0.70, 0.66, 0.95]))
    image.pixels.foreach_set(a.ravel())
    image.update()
    image.pack()


def no_specks(color):
    """Fills the dark dots that baking leaves where a ray went astray. Thin dark lines stay."""
    a = color.reshape(TEXTURE, TEXTURE, 4)
    around = [(i, j) for i in (-1, 0, 1) for j in (-1, 0, 1) if i or j]
    near = np.stack([np.roll(a[:, :, :3], shift, (0, 1)) for shift in around])
    light = near.max(3)
    usual = np.median(light, 0)
    dark = usual * 0.65 - 0.02
    lone = (a[:, :, :3].max(2) < dark) & ((light < dark).sum(0) < 2)
    a[lone, :3] = np.median(near[:, lone], 0)


def not_quite_red(a):
    """The game takes all that is strongly red for cloth. Wood, leather and skin are red with a
    good deal of yellow in it: holds their red back a little."""
    r, g, b = a[:, 0], a[:, 1], a[:, 2]
    warm = np.clip((g - b * 1.12) / (0.08 * r + 0.02), 0, 1)
    a[:, 0] = r + (np.minimum(r, np.maximum(g, b) * 1.72) - r) * warm


def points_of(me):
    co = np.empty(len(me.vertices) * 3, dtype=np.float32)
    me.vertices.foreach_get('co', co)
    return co.reshape(-1, 3)


def pieces(me):
    """Which loose piece of a mesh each point belongs to."""
    edges = np.empty(len(me.edges) * 2, dtype=np.int64)
    me.edges.foreach_get('vertices', edges)
    spots, same = np.unique(np.round(points_of(me), 5), axis=0, return_inverse=True)
    a, b = same.ravel()[edges].reshape(-1, 2).T
    label = np.arange(len(spots))
    while True:
        low = np.minimum(label[a], label[b])
        new = label.copy()
        np.minimum.at(new, a, low)
        np.minimum.at(new, b, low)
        new = new[new]
        if (new == label).all():
            return label[same.ravel()]
        label = new


def apart(obj, gear, shared=False):
    """Puts the parts of the second model a unit from each other, each around its own middle,
    turned to the front and without what is not wanted."""
    co = points_of(obj.data)
    low, wide = co[:, 0].min(), np.ptp(co[:, 0])
    label = pieces(obj.data)
    part = np.zeros(len(co), dtype=int)
    if len(gear) > 1:
        for one in np.unique(label):
            its = label == one
            middle = ((co[its, 0].min() + co[its, 0].max()) / 2 - low) / wide
            part[its] = min(range(len(gear)), key=lambda i: abs(sum(list(gear.values())[i]['at']) / 2 - middle))
    gone = np.zeros(len(co), dtype=bool)
    if shared:
        for one in np.unique(label):
            its = label == one
            middle = ((co[its, 0].min() + co[its, 0].max()) / 2 - low) / wide
            part[its] = next((i for i, how in enumerate(gear.values()) if how['at'][0] <= middle <= how['at'][1]), -1)
        gone = part < 0
    for i, how in enumerate(gear.values()):
        a = co[part == i] @ np.array(Matrix.Rotation(math.radians(how.get('turn', 0)), 3, 'Z')).T
        share = (a - a.min(0)) / np.ptp(a, 0)
        cut = np.zeros(len(a), dtype=bool)
        for box in how.get('cut', ()):
            cut |= ((share >= box[::2]) & (share <= box[1::2])).all(1)
        kept = a[~cut]
        co[part == i] = (a - (kept.min(0) + kept.max(0)) / 2) * GEAR_SHRUNK + [ASIDE + i, 0, 0]
        gone[part == i] = cut
    obj.data.vertices.foreach_set('co', co.ravel())
    obj.data.update()
    if gone.any():
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if gone[v.index]], context='VERTS')
        bm.to_mesh(obj.data)
        bm.free()


def fewer(obj, *steps):
    for n in steps:
        mod = obj.modifiers.new('fewer', 'DECIMATE')
        mod.ratio = min(1, n / len(obj.data.polygons))
        only(obj)
        bpy.ops.object.modifier_apply(modifier='fewer')


def lowered(high, *steps):
    low = high.copy()
    low.data = high.data.copy()
    bpy.context.scene.collection.objects.link(low)
    low.data.materials.clear()
    for layer in list(low.data.uv_layers):
        low.data.uv_layers.remove(layer)
    bm = bmesh.new()
    bm.from_mesh(low.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
    bm.to_mesh(low.data)
    bm.free()
    fewer(low, *steps)
    return low


def bake(low, highs, name, shaded=()):
    """Gives the mesh `low` one texture with the colors of `highs` and the shade in their creases, and
    writes it to assets/source. Those in `shaded` have that shade in their colors already."""
    low.name = low.data.name = name
    for p in low.data.polygons:
        p.use_smooth = True
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.delete_loose()
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.003)
    bpy.ops.object.mode_set(mode='OBJECT')
    say('down to', len(low.data.polygons), 'triangles')

    mat = bpy.data.materials.new('painted')
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    tex = nodes.new('ShaderNodeTexImage')
    nodes.active = tex
    low.data.materials.clear()
    low.data.materials.append(mat)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.use_denoising = False
    bake = scene.render.bake
    bake.use_selected_to_active = True
    bake.cage_extrusion = 0.015
    bake.max_ray_distance = 0.04
    bake.margin = 64  # no gaps: they would darken the figure from afar, where the texture is shrunk
    bake.use_pass_direct = bake.use_pass_indirect = False
    bake.use_pass_color = True
    scene.world = bpy.data.worlds.new('world')
    scene.world.light_settings.distance = 0.16
    for h in highs if shaded else ():
        glow = h.data.materials[0].node_tree.nodes['Principled BSDF'].inputs
        glow['Emission Color'].default_value = (*[1.0 if h in shaded else 0.0] * 3, 1)
        glow['Emission Strength'].default_value = 1
    baked = {}
    for kind, samples in (('DIFFUSE', 4), ('AO', 24), *([('EMIT', 1)] if shaded else [])):
        tex.image = bpy.data.images.new(kind, TEXTURE, TEXTURE)
        scene.cycles.samples = samples
        only(*highs, low)
        bpy.ops.object.bake(type=kind)
        baked[kind] = pixels(tex.image)
    say('baked')
    color = baked['DIFFUSE']
    light = np.clip(baked['AO'][:, :1], 0, 1)
    if shaded:
        light = np.maximum(light, baked['EMIT'][:, :1] > 0.5)
    color[:, :3] *= 0.5 + 0.5 * light ** 0.8
    color[:, 3] = 1
    no_specks(color)
    not_quite_red(color)
    skin = bpy.data.images.new('skin', TEXTURE, TEXTURE)
    skin.pixels.foreach_set(color.ravel())
    skin.filepath_raw = os.path.join(bpy.app.tempdir, 'skin.png')
    skin.file_format = 'PNG'
    skin.save()
    tex.image = bpy.data.images.load(skin.filepath_raw)
    mat.node_tree.links.new(tex.outputs['Color'], nodes['Principled BSDF'].inputs['Base Color'])
    for h in highs:
        bpy.data.objects.remove(h)
    out = os.path.join(ROOT, 'assets/source/tripo/painted', f'{name}.glb')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='JPEG', export_image_quality=93)
    say('wrote', out, os.path.getsize(out) // 1024, 'KB')


def lower(name, body, weapon=None):
    spec = FIGURES[name]
    new_scene()
    front = Matrix.Rotation(math.radians(-90), 4, 'Z')  # Tripo's models face +X in Blender
    highs = [load(body, Matrix.Translation((0, spec.get('ahead', 0), 0.5)) @ front)]
    lows = [lowered(highs[0], 60000, spec['faces'])]
    if weapon:
        highs.append(load(weapon, front))
        apart(highs[1], spec['gear'], spec.get('shared'))
        if spec.get('yellow'):
            iron_for_yellow(highs[1])
        if spec.get('pale'):
            wood_for_yellow(highs[1])
        lows.append(lowered(highs[1], 20000, spec['weapon_faces']))
    only(*reversed(lows))
    if weapon:
        bpy.ops.object.join()
    bake(bpy.context.view_layer.objects.active, highs, name)


# ---- skeleton and weights --------------------------------------------------------------


def bones_of(spec):
    if 'mount' in spec:
        return riders.bones_of(spec)
    H = spec['height']
    up = lambda v: tuple(c * H for c in v)
    bones = [
        ('hips', (0, 0, spec['hips'] * H), (0, 0, (spec['hips'] + 0.06) * H), 'root'),
        ('torso', (0, 0, (spec['hips'] + 0.05) * H), (0, 0.02, spec['neck'] * H), 'hips'),
        ('head', (0, spec['face'] * 0.4 * H, spec['neck'] * H), (0, spec['face'] * H, 0.95 * H), 'torso'),
    ]
    for s, n in ((-RIGHT, 'L'), (RIGHT, 'R')):
        at = {k: up(side(spec[k], s)) for k in ('shoulder', 'elbow', 'fist', 'hip', 'knee', 'ankle', 'toe')}
        bones += [
            (f'arm.{n}', at['shoulder'], at['elbow'], 'torso'),
            (f'fore.{n}', at['elbow'], at['fist'], f'arm.{n}'),
            (f'leg.{n}', at['hip'], at['knee'], 'hips'),
            (f'shin.{n}', at['knee'], at['ankle'], f'leg.{n}'),
            (f'foot.{n}', at['ankle'], at['toe'], f'shin.{n}'),
        ]
    x, y, z = up(side(spec['fist'], RIGHT))
    for part, how in spec['gear'].items():
        parent, at = 'fore.R', (x, y, z)
        if part in ('shield', 'bow', 'harp'):
            parent, at = 'fore.L', (-x, y, z)
        elif 'spot' in how:
            parent, at = 'torso', up(side(how['spot'], RIGHT))
        bones.append((part, at, (at[0], at[1] - 0.15, at[2]), parent))
    if 'cape' in spec:
        how = spec['cape']
        high, low = np.array(how['back']).T if 'back' in how else ((0, 1), (0, 0))
        y, z = (np.interp([how['mid'], how['end']], high[::-1], low[::-1]) + 0.03) * H, (how['mid'] * H, how['end'] * H)
        bones += [
            ('cape', (0, how['y'] * H, how['top'] * H), (0, y[0], z[0]), how['on']),
            ('hem', (0, y[0], z[0]), (0, y[1], z[1]), 'cape'),
        ]
    return bones


def soft_weights(obj, arm, order):
    """Blender's automatic weights for a mesh, as an array [point][bone]; zeros where it finds none."""
    only(obj, arm)
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    names = [g.name for g in obj.vertex_groups]
    w = np.zeros((len(obj.data.vertices), len(order)))
    for v in obj.data.vertices:
        for g in v.groups:
            if names[g.group] in order:
                w[v.index, order.index(names[g.group])] = g.weight
    return w


def heat(body, arm, gear, carried, order):
    """Soft weights for the figure without what it carries: an array [point][bone]."""
    for b in arm.data.bones:
        b.use_deform = b.name not in ('root', 'string', 'cape', 'hem', *gear)
    work = body.copy()
    work.data = body.data.copy()
    bpy.context.scene.collection.objects.link(work)
    bm = bmesh.new()
    bm.from_mesh(work.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if carried[v.index]], context='VERTS')
    bm.to_mesh(work.data)
    bm.free()
    own = np.nonzero(~carried)[0]  # points keep their order when others are deleted
    w = np.zeros((len(body.data.vertices), len(order)))
    w[own] = soft_weights(work, arm, order)
    if (w[own].sum(1) < 1e-4).any():
        # One bad spot in a mesh and Blender gives up. A sealed copy made of small
        # cubes has none; each point takes the weights of that one's surface nearby.
        say('weights by way of a sealed copy')
        spots = [v.co.copy() for v in work.data.vertices]
        work.vertex_groups.clear()
        work.modifiers.clear()
        work.parent = None
        work.data.remesh_voxel_size = 0.011
        only(work)
        bpy.ops.object.voxel_remesh()
        sealed = soft_weights(work, arm, order)
        tree = KDTree(len(sealed))
        for v in work.data.vertices:
            if sealed[v.index].sum() > 1e-4:
                tree.insert(v.co, v.index)
        tree.balance()
        for i, spot in zip(own, spots):
            near = tree.find_n(spot, 5)
            share = np.array([1 / (d + 1e-3) for _, _, d in near])
            w[i] = (sealed[[k for _, k, _ in near]] * share[:, None]).sum(0) / share.sum()
    bpy.data.objects.remove(work)
    for b in arm.data.bones:
        b.use_deform = b.name != 'root'
    lost = int((w[own].sum(1) < 1e-4).sum())
    if lost:
        raise SystemExit(f'{lost} points got no weights: is the mesh broken?')
    return w


def tints(obj):
    """The color that each point has in the texture."""
    me = obj.data
    image = next(n.image for n in me.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE')
    a = pixels(image)
    wide, high = image.size
    point = np.empty(len(me.loops), dtype=np.int32)
    me.loops.foreach_get('vertex_index', point)
    uv = np.empty(len(me.loops) * 2, dtype=np.float32)
    me.uv_layers.active.data.foreach_get('uv', uv)
    u, v = uv.reshape(-1, 2).T
    out = np.zeros((len(me.vertices), 3))
    out[point] = a[(v * high).astype(int) % high * wide + (u * wide).astype(int) % wide, :3]
    return out


def hang(w, x, y, z, tint, own, spec, of):
    """Gives a cape, a coat or a gown to the two bones made for it."""
    red = (tint[:, 0] > 1.7 * np.maximum(tint[:, 1], tint[:, 2])) & (tint[:, 0] > 0.08)
    line = lambda pairs: np.interp(z, *np.array(sorted(pairs)).T)
    cape = spec['cape']
    sheet = np.zeros((len(z), 2))  # how a sheet hanging down behind is shared by the two
    below = riders.smooth((cape['mid'] + 0.09 - z) / 0.18)
    sheet[:, 0], sheet[:, 1] = 1 - below, below

    def beyond(how):
        """How much of a point belongs to it: all or nothing, or bit by bit over its `edge`."""
        far = y - line(how['back']) if 'back' in how else np.full(len(z), -1.0)
        if 'wide' in how:
            far = np.maximum(far, np.abs(x) - line(how['wide']))
        much = riders.smooth(far / how['edge']) if 'edge' in how else (far > 0) * 1.0
        return much * (np.abs(x) < line(how['beside'])) if 'beside' in how else much

    def give(share, on, much):
        where = share > 0
        w[where] *= (1 - share[where])[:, None]
        w[where, of(on)] += ((1 - much) * share)[where]
        for j, name in enumerate(('cape', 'hem')):
            w[where, of(name)] += (sheet[:, j] * much * share)[where]

    if 'gown' in spec:
        top, end = spec['gown']['top'], spec['gown'].get('end', cape['end'])
        give(own * (z < top) * (z > end - 0.03) * beyond(spec['gown']) * ~(red & cape.get('red', False)), 'hips', riders.smooth((top - z) / 0.3))
    where = own * (z < cape['top'] + 0.05) * (z > cape['end'] - 0.03) * beyond(cape) * (red | (not cape.get('red')))
    give(where, cape['on'], riders.smooth((cape['top'] - z) / cape.get('soft', 0.12)))
    if 'hair' in spec:
        how = spec['hair']
        hair = own & (z < how['top']) & (z > how['end']) & (beyond(how) > 0) & ~red
        give(hair * 1.0, cape['on'], riders.smooth((cape['top'] - z) / cape.get('soft', 0.12)))
        much = riders.smooth((z - how['top'] + 0.15) / 0.15)
        w[hair] *= (1 - much[hair])[:, None]
        w[hair, of('head')] += much[hair]
    if 'arm' in cape:
        near, far, low, most = cape['arm']
        for s, n in ((-RIGHT, 'L'), (RIGHT, 'R')):
            some = (where > 0) & (x * s > 0)
            much = np.clip((x * s - near) / (far - near), 0, 1) * np.clip((z - low) / 0.15, 0, 1) * most
            w[some] *= (1 - much[some])[:, None]
            w[some, of(f'arm.{n}')] += much[some]


def weigh(body, arm, spec, gear, order):
    weapon = np.any(list(gear.values()), axis=0)  # everything that is carried
    w = heat(body, arm, gear, weapon, order)
    x, y, z = (points_of(body.data) / spec['height']).T
    if 'mount' in spec:
        own = ~weapon
        some = w[own]
        riders.settle(some, np.stack([x, y, z], 1)[own], tints(body)[own], spec, order)
        w[own] = some
        spec = {}  # the rules below are for those on foot
    of = order.index

    def stiff(where, **bones):
        w[where] = 0
        for name, much in bones.items():
            w[where, of(name.replace('_', '.'))] = much

    if 'plate' in spec:  # Shoulder plates move with both the arm and the chest, in one piece.
        out, low, high = spec['plate']
        for s, n in ((-RIGHT, 'L'), (RIGHT, 'R')):
            upper = w[:, of(f'arm.{n}')] + w[:, of('torso')] + w[:, of('head')] > 0.5
            stiff((x * s > out) & (z > low) & ((z < high) | (x * s > 0.2)) & (z > low + 0.06 * (x * s > 0.3)) & upper & ~weapon, **{f'arm_{n}': 0.6, 'torso': 0.4})
    if 'helmet' in spec:
        wide, above = spec['helmet']
        stiff((np.abs(x) < wide) & (z > above) & ~weapon, head=1)
    if 'pack' in spec:
        for behind, below in zip(spec['pack'][::2], spec['pack'][1::2]):
            stiff((y > behind) & (z < below) & (z > spec['hips']) & ~weapon, torso=1)
    if 'tail' in spec:  # The hair goes with the head, less so towards its end.
        behind, end, beside, more = spec['tail']
        hair = (y > behind) & (z > end) & (x * -RIGHT < beside + more * (z - end)) & ~weapon
        much = np.clip((z - end) / 0.18, 0, 1) * 0.5 + 0.5
        w[hair] = 0
        w[hair, of('head')] = much[hair]
        w[hair, of('torso')] = 1 - much[hair]
    if 'cloth' in spec:  # The flap hangs from the belt and gives way to both legs a little.
        half, top, front, back, end = (*spec['cloth'], *(0, 0, 0.1)[len(spec['cloth']) - 2:])
        flap = (np.abs(x) < half) & (z < top) & (z > end) & ((y <= front) | (y >= back)) & ~weapon
        right = np.clip(x * RIGHT / half * 0.5 + 0.5, 0, 1)
        give = np.clip((top - z) / 0.15, 0, 1) * 0.45
        w[flap] = 0
        w[flap, of('leg.R')] = (give * right)[flap]
        w[flap, of('leg.L')] = (give * (1 - right))[flap]
        w[flap, of('hips')] = (1 - give)[flap]
    if 'cape' in spec:
        hang(w, x, y, z, tints(body), ~weapon, spec, of)
    kept = np.zeros(len(z), dtype=bool)
    for box, upper, *lower in spec.get('own', ()):
        inside = (x > box[0]) & (x < box[1]) & (y > box[2]) & (y < box[3]) & (z > box[4]) & (z < box[5]) & ~weapon
        much = riders.smooth((z - box[4]) / (box[5] - box[4])) if lower else np.ones(len(z))
        kept |= inside
        w[inside] = 0
        w[inside, of(upper)] = much[inside]
        if lower:
            w[inside, of(lower[0])] += 1 - much[inside]
    if 'even' in spec:
        low, high = spec['even']
        some = np.nonzero((z > low) & (z < high) & ~weapon)[0]
        spots = np.stack([x, y, z], 1)[some]
        tree = KDTree(len(some))
        for i, spot in enumerate(spots):
            tree.insert(spot, i)
        tree.balance()
        near = [[i for _, i, _ in tree.find_range(spot, 0.04)] for spot in spots]
        for _ in range(3):
            mixed = np.array([w[some[of_it]].mean(0) for of_it in near])
            w[some[~kept[some]]] = mixed[~kept[some]]
    for name, where in gear.items():
        stiff(where, **{name: 1})
    # Four bones a point at most, and no crumbs.
    w[w < np.sort(w, 1)[:, -4][:, None]] = 0
    w /= w.sum(1, keepdims=True)
    w[w < 0.02] = 0
    w /= w.sum(1, keepdims=True)
    body.vertex_groups.clear()
    for j, name in enumerate(order):
        group = body.vertex_groups.new(name=name)
        for i in np.nonzero(w[:, j])[0]:
            group.add([int(i)], float(w[i, j]), 'REPLACE')


def place(a, part, how, spec):
    """Where the points `a` of something it carries go in the rest pose."""
    H = spec['height']
    size = how['size'] * H
    low, high = a.min(0), a.max(0)
    a = (a - (low + high) / 2) * (size / (high[2] - low[2]))
    a[:, 1] = np.minimum(a[:, 1], a[:, 1].min() + how.get('back', 1) * np.ptp(a[:, 1]))
    a[:, 2] -= how.get('grip', 0) * size
    a[:, 0] -= how.get('off', 0) * size
    x, y, z = a.T
    right, left = (np.array(side(spec['fist'], s)) * H for s in (RIGHT, -RIGHT))
    if part == 'shield':  # upright before the left fist
        return a + left + [0, -0.05 * H, 0]
    if part == 'bow':  # upright in the left fist, the string towards the archer
        return np.stack([-y, x, z], 1) + left
    if part == 'arrow':  # its end in the right fist, pointing forward
        return np.stack([x, -(z - z.min()), y], 1) + right
    if 'spot' in how:
        return (np.stack([x, -z, y], 1) if how.get('lying') else a) + np.array(side(how['spot'], RIGHT)) * H
    if how.get('flip'):
        x, y = -x, -y
    if part == 'harp':  # upright in the left fist
        return np.stack([x, y, z], 1) + left
    return np.stack([-y, -z, x], 1) + right  # through the right fist, head forward, one side up


def threads(obj, lines, like, score, thick=0.0035):
    """Strings: thin straight pieces from spot to spot of each line, a list of (spot, bone).
    They get the one color of the part `like` that has the highest score."""
    me = obj.data
    image = next(n.image for n in me.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE')
    a = pixels(image)
    groups = {g.name: g.index for g in obj.vertex_groups}
    bm = bmesh.new()
    bm.from_mesh(me)
    uvs, deform = bm.loops.layers.uv.active, bm.verts.layers.deform.verify()

    def value(uv):
        w, h = image.size
        return score(*a[int(uv[1] * h) % h * w + int(uv[0] * w) % w, :3])

    color = max((loop[uvs].uv.copy() for f in bm.faces for loop in f.loops if groups[like] in loop.vert[deform]), key=value)
    for line in lines:
        rings = []
        for spot, bone in line:
            ring = [bm.verts.new(Vector(spot) + Vector((math.cos(t), math.sin(t), 0)) * thick) for t in (0, 2.0944, 4.1888)]
            for v in ring:
                v[deform][groups[bone]] = 1
            rings.append(ring)
        for up, down in zip(rings, rings[1:]):
            for i in range(3):
                j = (i + 1) % 3
                for corners in ((down[i], down[j], up[j]), (down[i], up[j], up[i])):
                    f = bm.faces.new(corners)
                    f.smooth = True
                    for loop in f.loops:
                        loop[uvs].uv = color
    bm.to_mesh(me)
    bm.free()


def marks_of(how):
    """Spots on something it carries that matter later, in shares of its size."""
    if 'lamp' in how:
        x, z = how['lamp']['hinge']
        return [(x, 0.5, z)]
    return [(x, 0.5, z) for x, *ends in how.get('strings', ()) for z in ends]


# ---- putting it together -------------------------------------------------------------------


def kept(name):
    """What `lower` left in assets/source."""
    body = load(os.path.join(ROOT, 'assets/source/tripo/painted', f'{name}.glb'), Matrix.Identity(4))
    bm = bmesh.new()  # the file has every point along a seam of the texture twice
    bm.from_mesh(body.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(body.data)
    bm.free()
    return body


def smoothed(me):
    """Forgets the normals from the file: smooth all over, but for real edges."""
    me.update()
    me.normals_split_custom_set_from_vertices([(0, 0, 0)] * len(me.vertices))
    me.set_sharp_from_angle(angle=math.radians(50))


def write(name, body, light, arm):
    for obj in (body, light):
        bind(obj, arm)
    out = os.path.join(ROOT, 'assets/models/painted', f'{name}.glb')
    only(body, light, arm)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', use_selection=True, export_skins=True, export_animations=True, export_animation_mode='ACTIONS',
        export_vertex_color='NONE', export_image_format='WEBP', export_image_quality=88,
    )
    say('wrote', out, os.path.getsize(out) // 1024, 'KB:', len(body.data.polygons), 'and', len(light.data.polygons), 'triangles')


def rig(name, sheet=None):
    spec = FIGURES[name]
    H = spec['height']
    new_scene()
    body = kept(name)
    me = body.data
    co = points_of(me).astype(np.float64)
    carried = co[:, 0] > ASIDE - 0.5
    co[~carried] *= H
    gear = {part: np.abs(co[:, 0] - ASIDE - i) < 0.5 for i, part in enumerate(spec['gear'])}
    gear = {part: where & carried for part, where in gear.items()}
    marks = {}
    for part, where in list(gear.items()):
        how, a = spec['gear'][part], co[where]
        low, high = a.min(0), a.max(0)
        if 'lamp' in how:
            box, share = np.array(how['lamp']['box']), (a - low) / (high - low)
            gear['lamp'] = where.copy()
            gear['lamp'][where] = ((share >= box[::2]) & (share <= box[1::2])).all(1)
            gear[part] = where & ~gear['lamp']
        put = place(np.array([*a, *(low + (high - low) * m for m in marks_of(how))]), part, how, spec)
        co[where], marks[part] = put[:len(a)], put[len(a):]
    me.vertices.foreach_set('co', co.ravel())
    smoothed(me)
    bones = bones_of(spec)
    if 'bow' in gear:
        a = co[gear['bow']]
        ends = [a[a[:, 2].argmax()], a[a[:, 2].argmin()]]
        middle = (np.mean([p[0] for p in ends]), np.mean([p[1] for p in ends]), next(b for b in bones if b[0] == 'bow')[1][2])
        bones.append(('string', middle, (middle[0], middle[1] - 0.05, middle[2]), 'bow'))
        lines, like, score = [[(ends[0], 'bow'), (middle, 'string'), (ends[1], 'bow')]], 'arrow', lambda *color: min(color)  # as pale as its feathers
    if 'lamp' in gear:
        x, y, z = marks['weapon'][0]
        bones.append(('lamp', (x, y, z), (x, y + 0.1, z), 'weapon'))
    if 'harp' in gear:
        spec = {**spec, 'lines': marks['harp'].reshape(-1, 2, 3)}
        lines, like, score = [[(high, 'harp'), (low, 'harp')] for low, high in spec['lines']], 'harp', lambda r, g, b: min(r, g) - b / 2  # gold
    arm = skeleton(bones)
    weigh(body, arm, spec, gear, [b[0] for b in bones])
    body.name = me.name = 'Full'
    light = body.copy()
    light.data = me.copy()
    bpy.context.scene.collection.objects.link(light)
    fewer(light, spec['light'])
    light.name = light.data.name = 'Light'
    if 'bow' in gear or 'harp' in gear:
        for obj in (body, light):
            threads(obj, lines, like, score)
    clips = riders.clips_of(arm, spec) if 'mount' in spec else clips_of(arm, spec)
    write(name, body, light, arm)
    if sheet:
        contact_sheet(arm, body, light, clips, spec, os.path.abspath(sheet))


SHOWN = {  # rows of (clip, time) for the contact sheet; the last one is drawn with the light mesh too
    'fight': [[('Idle', 0), ('Walk', 0), ('Walk', 0.25), ('Walk', 0.5), ('Attack', 0.2), ('Attack', 0.36), ('Attack', 0.46), ('Attack', 0.56)]],
    'bow': [[('Attack', 0), ('Attack', 0.15), ('Attack', 0.36), ('Attack', 0.42), ('Attack', 0.56), ('Attack', 0.77), ('Idle', 0), ('Walk', 0.25)]],
    'throw': [[('Attack', 0), ('Attack', 0.2), ('Attack', 0.36), ('Attack', 0.42), ('Attack', 0.52), ('Attack', 0.7), ('Idle', 0), ('Walk', 0.25)]],
    'hero': [
        [('Idle', 0), ('Idle', 0.5), ('Walk', 0), ('Walk', 0.125), ('Walk', 0.25), ('Walk', 0.5), ('Walk', 0.625), ('Walk', 0.75)],
        [('Idle', 0), ('Walk', 0), ('Walk', 0.125), ('Walk', 0.25), ('Walk', 0.5), ('Attack', 0.2), ('Attack', 0.46), ('Attack', 0.6)],  # from behind
        [('Attack', 0), ('Attack', 0.2), ('Attack', 0.36), ('Attack', 0.42), ('Attack', 0.5), ('Attack', 0.62), ('Attack', 0.78), ('Attack', 0.9)],
    ],
    'ride': [
        [('Walk', i / 8) for i in range(8)],
        [('Idle', 0), ('Idle', 0.5), ('Attack', 0), ('Attack', 0.2), ('Attack', 0.36), ('Attack', 0.46), ('Attack', 0.56), ('Attack', 0.8)],
    ],
    'engine': [
        [('Attack', t / 3.6) for t in (0, 0.05, 0.1, 0.2, 0.35, 0.6, 0.75, 0.95)],
        [('Attack', t / 3.6) for t in (1.17, 1.3, 1.6, 2.2, 2.6, 2.85, 3.05, 3.25)],
        [('Idle', 0), ('Idle', 0.5), ('Walk', 0), ('Walk', 0.125), ('Walk', 0.25), ('Walk', 0.5), ('Walk', 0.75), ('Attack', 1)],
    ],
    'powder': [
        [('Idle', t) for t in (0, 0.2, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9)],
        [('Walk', i / 8) for i in range(8)],
        [('Run', i / 8) for i in range(8)],
    ],
    'work': [
        [('Work', 0), ('Work', 0.3), ('Work', 0.62), ('Work', 0.85), ('Haul', 0), ('Haul', 0.25), ('Haul', 0.5), ('Load', 0)],
        [('Idle', 0), ('Walk', 0), ('Walk', 0.25), ('Walk', 0.5), ('Attack', 0.2), ('Attack', 0.36), ('Attack', 0.46), ('Attack', 0.56)],
    ],
}


def contact_sheet(arm, body, light, clips, spec, out, cell=330):
    """The figure in a few poses, detailed and below that light."""
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new('world')
    scene.world.use_nodes = True
    sky = scene.world.node_tree.nodes['Background'].inputs
    sky[0].default_value, sky[1].default_value = (0.8, 0.85, 0.9, 1), 0.8
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 3
    sun.rotation_euler = (math.radians(45), 0, math.radians(-30))
    cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    engine = 'men' in spec
    mounted = 'mount' in spec or engine
    hero = 'cape' in spec or spec['clips'] in ('gun', 'great', 'staff', 'blade', 'harp')
    cam.data.type, cam.data.ortho_scale = 'ORTHO', 1.75 if engine else 2.3 if mounted else 2.0 if hero else 1.6

    def look(beside):
        beside = math.radians(beside)
        d = Vector((math.sin(beside), -math.cos(beside), 0.25 if mounted else 0.45)).normalized()
        cam.location = (Vector((0, 0.15, 0.5)) if engine else Vector((0, -0.05, 0.75 if mounted else 0.6))) + d * 6
        cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()

    look(115 if engine else 65 if mounted else 35)
    for o in (sun, cam):
        scene.collection.objects.link(o)
    scene.camera = cam
    scene.render.engine = 'CYCLES'
    scene.cycles.samples, scene.cycles.use_denoising = 6, False
    scene.render.resolution_x = scene.render.resolution_y = cell
    scene.view_settings.view_transform = 'Standard'
    masks = []  # a worker shows one tool or one load at a time
    if spec['clips'] == 'work':
        for obj in (body, light):
            for part in spec['gear']:
                mask = obj.modifiers.new(part, 'MASK')
                mask.vertex_group, mask.invert_vertex_group = part, True
                masks.append(mask)
    rows = []
    poses = SHOWN['hero'] if hero else SHOWN.get(spec['clips'], SHOWN['fight'])
    if 'Cast' in clips:
        poses = [*poses[:2], [('Cast', i / 7) for i in range(8)], poses[2]]
    for shown, hidden, row_of in [(body, light, r) for r in poses] + [(light, body, poses[-1])]:
        shown.hide_render, hidden.hide_render = False, True
        if hero:
            look(215 if row_of is poses[1] else -35)
        row = []
        for clip, at in row_of:
            seen = ('sack' if at != 0.25 else 'logs') if clip in ('Haul', 'Load') else 'weapon' if clip == 'Work' else 'pick'
            for mask in masks:
                mask.show_render = mask.name != seen
            arm.animation_data.action = clips[clip]
            scene.frame_set(round(at * clips[clip].frame_range[1]))
            scene.render.filepath = out + '.cell.png'
            bpy.ops.render.render(write_still=True)
            image = bpy.data.images.load(scene.render.filepath)
            row.append(pixels(image).reshape(cell, cell, 4).copy())
            bpy.data.images.remove(image)
        rows.append(np.concatenate(row, 1))
    os.remove(out + '.cell.png')
    big = np.concatenate(rows[::-1], 0)
    image = bpy.data.images.new('sheet', big.shape[1], big.shape[0])
    image.pixels.foreach_set(big.ravel())
    image.filepath_raw, image.file_format = out, 'PNG'
    image.save()


def main():
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    if len(args) < 2 or args[0] not in ('lower', 'rig') or args[1] not in FIGURES:
        raise SystemExit(__doc__)
    if args[0] == 'lower':
        lower(args[1], *args[2:4])
    else:
        rig(args[1], args[args.index('--sheet') + 1] if '--sheet' in args else None)


if __name__ == '__main__':
    main()
