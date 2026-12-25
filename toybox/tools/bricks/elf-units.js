// The elves on foot for the brick style: forager, briar guard, longbow and
// songstress, and how all elves move, their heroes and riders included. There
// can be a crowd of them, so each is one skinned mesh, whatever is in its hands.
//
// A model lists its joints (see rigged.js) and its poses. A pose says where the
// hands are and the rest follows: the arms bend to reach there, and whatever
// has no grip of its own (`tool`, `shield`, `arrow`) is moved along with them.

import * as THREE from 'three';
import { teamColors } from '../../../src/three/palette.js';
import { approach, inCombat, lerp, readiness, smooth } from '../../../src/three/unit-kit.js';
import { ELF, HAIR, ORIGIN, Rig, arm, bar, bent, blossom, both, bowJoints, drawBow, elfHead, hoop, leaf, legs, pose, quiver, reach, ribbed, ring, tile } from './elf-unit-kit.js';
import { queen, ranger } from './elf-heroes.js';
import { stagRider } from './elf-unit-stag.js';
import { cyl, part, sphere } from './kit.js';
import { jointed } from './rigged.js';

// ---- Forager ---------------------------------------------------------------------------

/** A straw hat whose brim is a flower: petals side by side, turned up. */
function flowerHat(y, z, tc) {
  const R = 0.24;
  const rim = (d, thick) => new THREE.Vector2(d * R, 0.095 * d ** 3 - thick);
  const g = new THREE.LatheGeometry([...[0.35, 0.65, 0.85, 1].map((d) => rim(d, 0.014)), ...[1, 0.85, 0.65, 0.35].map((d) => rim(d, 0))], 32);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [x, side] = [pos.getX(i), pos.getZ(i)];
    const d = Math.sqrt(x * x + side * side) / R;
    const petal = 1 - 0.2 * d * d * Math.abs(Math.cos(Math.atan2(x, side) * 4)) ** 6;
    pos.setXYZ(i, x * petal, pos.getY(i) - (1 - petal) * 0.12, side * petal);
  }
  g.computeVertexNormals();
  const on = (geo) => geo.rotateX(-0.2).translate(0, y, z);
  return [
    on(part(g, ELF.straw)),
    on(cyl(0.085, 0.112, 0.085, 16, ELF.straw, { y: 0.045 })),
    on(sphere(0.085, ELF.straw, { y: 0.085, sy: 0.45 }, 14, 7)),
    on(cyl(0.107, 0.117, 0.036, 16, tc.main, { y: 0.026 })),
    ...ring(5, (a) => on(sphere(0.02, '#ffffff', { x: 0.075 + Math.sin(a) * 0.024, y: 0.045 + Math.cos(a) * 0.024, z: 0.09, sz: 0.5 }, 6, 5))),
    on(sphere(0.014, ELF.lantern, { x: 0.075, y: 0.045, z: 0.1 }, 6, 5)),
  ];
}

function basket(x, y, z) {
  const wicker = '#a9713a';
  return [
    cyl(0.128, 0.095, 0.24, 14, wicker, { x, y, z, sz: 0.86 }),
    ...[-0.075, 0.0, 0.075].map((d) => hoop(0.112 + d * 0.13, 0.013, d ? '#c28d4e' : '#8a5a2c', { x, y: y + d, z, rx: Math.PI / 2, sy: 0.86 })),
    hoop(0.127, 0.019, '#d3a262', { x, y: y + 0.12, z, rx: Math.PI / 2, sy: 0.86 }),
    cyl(0.112, 0.112, 0.01, 14, '#3d2817', { x, y: y + 0.118, z, sz: 0.86 }),
  ];
}

function forager(tc) {
  const skin = '#f0cba9';
  const hair = HAIR.chestnut;
  const [armL, foreL] = arm(-0.128, 0.67, 0.135, { sleeve: ELF.cream, fore: skin, hand: skin, cuff: ELF.cream });
  const [armR, foreR] = arm(0.128, 0.67, 0.135, { sleeve: ELF.cream, fore: skin, hand: skin, cuff: ELF.cream });
  const [legL, legR] = legs(0.058, 0.4, { thigh: ELF.cream, boot: ELF.leather, cuff: ELF.lightWood, r: 0.045 });
  const bz = -0.205;
  return {
    ...jointed({
      body: {
        at: [0, 0.42, 0],
        geos: [
          // A tunic with a wide skirt, a cream apron with a pocket, a brown belt.
          sphere(0.128, tc.main, { y: 0.635, sy: 0.86, sz: 0.78 }, 16, 10),
          cyl(0.1, 0.098, 0.1, 14, tc.main, { y: 0.54, sz: 0.82 }),
          cyl(0.1, 0.185, 0.21, 18, tc.main, { y: 0.405, sz: 0.88 }),
          cyl(0.184, 0.19, 0.028, 18, tc.light, { y: 0.293, sz: 0.88 }),
          leaf(0.19, 0.25, ELF.cream, { from: 0.22, widest: 0.5 }, { y: 0.5, z: 0.093, rx: -0.38 }),
          cyl(0.105, 0.108, 0.036, 14, ELF.leather, { y: 0.505, sz: 0.84 }),
          sphere(0.021, ELF.gold, { y: 0.506, z: 0.093, sz: 0.5 }, 8, 6),
          cyl(0.05, 0.085, 0.045, 12, ELF.cream, { y: 0.75, sz: 0.85 }),
          cyl(0.036, 0.04, 0.05, 9, skin, { y: 0.775 }),
          ...both((k) => bent([[k * 0.07, 0.73, -0.06], [k * 0.085, 0.752, 0.02], [k * 0.088, 0.66, 0.102], [k * 0.1, 0.55, 0.06], [k * 0.09, 0.52, -0.08]], [0.014, 0.014], ELF.darkLeather, 9, 5)),
          ...basket(0, 0.6, bz),
        ],
      },
      gold: { at: [0, 0.71, bz], parent: 'body', geos: [[-0.05, 0.02, 0.03, 0.05], [0.05, 0.02, 0.025, 0.046], [0, 0.03, -0.045, 0.052], [0.005, 0.07, 0.01, 0.045], [-0.055, 0.0, -0.05, 0.036]].map(([x, y, z, r], i) => part(new THREE.DodecahedronGeometry(r), i % 2 ? '#ffd84a' : '#f5c518', { x, y: 0.72 + y, z: bz + z, rx: i, rz: i * 2 })) },
      logs: { at: [0, 0.71, bz], parent: 'body', geos: [[-0.052, 0.1, 0.02, 0.1], [0.05, 0.14, 0.03, -0.14], [0.0, 0.18, -0.045, 0.02]].flatMap(([x, y, z, rz], i) => [cyl(0.043, 0.043, 0.36, 9, i % 2 ? ELF.wood : ELF.darkWood, { x, y: 0.68 + y, z: bz + z, rz, rx: -0.1 }), cyl(0.034, 0.034, 0.366, 9, '#dcb982', { x, y: 0.68 + y, z: bz + z, rz, rx: -0.1 })]) },
      head: { at: [0, 0.78, 0], parent: 'body', geos: [...elfHead(0.88, 0.012, { skin, hair, look: 'cheerful', freckles: true, ear: { len: 0.2, up: 0.12 } }), ...flowerHat(0.935, -0.022, tc)] },
      hair: { at: [0, 0.86, -0.08], parent: 'head', geos: both((k) => [bent([[k * 0.07, 0.87, -0.06], [k * 0.12, 0.8, -0.03], [k * 0.112, 0.7, 0.02]], [0.032, 0.03, 0.02], hair, 5, 6), sphere(0.024, tc.main, { x: k * 0.112, y: 0.7, z: 0.02 }, 7, 5), cyl(0.026, 0.004, 0.05, 6, hair, { x: k * 0.112, y: 0.668, z: 0.025 })]) },
      armL: { at: [-0.128, 0.67, 0], parent: 'body', geos: armL },
      foreL: { at: [-0.128, 0.535, 0], parent: 'armL', geos: foreL },
      armR: { at: [0.128, 0.67, 0], parent: 'body', geos: armR },
      foreR: { at: [0.128, 0.535, 0], parent: 'armR', geos: foreR },
      legL: { at: [-0.058, 0.4, 0], geos: legL },
      legR: { at: [0.058, 0.4, 0], geos: legR },
      hatchet: {
        at: ORIGIN,
        geos: [
          cyl(0.014, 0.017, 0.34, 8, ELF.lightWood, { y: 0.1 }),
          leaf(0.15, 0.15, ELF.silver, { from: 0.3, widest: 0.75, thick: 0.03, n: 4 }, { y: 0.22, z: 0.0, rx: -Math.PI / 2, rz: Math.PI / 2 }),
          tile(0.034, 0.075, 0.07, ELF.darkSilver, { y: 0.22, z: -0.008 }),
          sphere(0.02, ELF.lightWood, { y: -0.07 }, 6, 5),
        ],
      },
      pick: { at: ORIGIN, geos: [cyl(0.014, 0.017, 0.42, 8, ELF.lightWood, { y: 0.12 }), ...both((k) => bent([[0, 0.31, 0], [0, 0.305, k * 0.08], [0, 0.265, k * 0.155]], [0.021, 0.018, 0.003], ELF.silver, 4, 6)), tile(0.04, 0.05, 0.05, ELF.darkSilver, { y: 0.31 })] },
    }),
    shoulder: 0.135,
    poses: {
      idle: pose([0.2, 0.47, 0.12], [-0.19, 0.46, 0.07], { tilt: 0.75 }),
      walk: pose([0.2, 0.48, 0.1], [-0.19, 0.47, 0.06], { lean: 0.07, tilt: 0.8 }),
      load: pose([0.09, 0.6, 0.125], [-0.09, 0.6, 0.125], { lean: 0.2, nod: -0.08 }),
      guard: pose([0.19, 0.6, 0.12], [-0.17, 0.55, 0.14], { lean: 0.06, tilt: 0.4 }),
      ready: pose([0.17, 0.9, -0.02], [-0.16, 0.56, 0.16], { twist: 0.3, lean: -0.05, tilt: -0.7 }),
      strike: pose([0.06, 0.56, 0.23], [-0.18, 0.5, 0.0], { lean: 0.26, twist: -0.35, tilt: 1.75 }),
    },
    swing: 0.07,
    height: 1.05,
    radius: 0.27,
  };
}

// ---- Briar Guard --------------------------------------------------------------------------

/** A helmet of silver leaves, open in front and at the ears. */
function leafHelm(y, z, tc) {
  return [
    part(new THREE.SphereGeometry(0.119, 18, 8, 0, Math.PI * 2, 0, 1.45), ELF.silver, { y: y + 0.012, z: z - 0.012, rx: -0.3, sy: 1.04 }),
    // One leaf over the crown and down to a point between the eyes, two in front of the ears.
    ...ribbed(0.1, 0.27, '#dfe7e9', ELF.gold, { belly: 0.045, curl: -0.03, thick: 0.02 }, { y: y + 0.2, z: z - 0.055, rx: -0.78 }),
    ...both((k) => leaf(0.062, 0.14, '#dfe7e9', { thick: 0.016, belly: 0.012 }, { x: k * 0.092, y: y + 0.055, z: z + 0.062, ry: k * 0.95, rz: k * 0.12 })),
    // A plume in team color, like a sprout that means it.
    ...[[-0.9, 0.2, tc.main], [-0.55, 0.24, tc.main], [-0.2, 0.18, tc.light]].map(([rx, h, color]) => leaf(0.075, h, color, { curl: 0.07, thick: 0.02, n: 4 }, { y: y + 0.09, z: z - 0.055, rx: rx + Math.PI, ry: 0 })),
  ];
}

/** The great leaf of a shield, a rib and veins on its face; held in the middle, looking along +Z. */
function leafShield(tc) {
  const bend = { belly: 0.045, fold: 0.05, widest: 0.42 };
  const at = { y: 0.31 };
  const veins = [[0.1, 0.13], [-0.01, 0.15], [-0.12, 0.11]].flatMap(([y, len]) => both((k) => tile(len, 0.021, 0.014, ELF.cream, { x: k * len * 0.4, y: y + len * 0.25, z: 0.045 * Math.cos((y / 0.62) * Math.PI) + 0.016 - len * 0.112, rz: k * 0.62, ry: k * 0.28 })));
  return [
    leaf(0.4, 0.68, ELF.silver, { ...bend, thick: 0.02, n: 9 }, { y: 0.33, z: -0.016 }),
    leaf(0.36, 0.62, tc.main, { ...bend, thick: 0.026, n: 9 }, at),
    leaf(0.05, 0.6, ELF.cream, { belly: 0.045, thick: 0.05, widest: 0.3, n: 8 }, at),
    ...veins,
    sphere(0.026, ELF.gold, { y: 0.02, z: 0.07, sz: 0.6 }, 8, 6),
  ];
}

function briarGuard(tc) {
  const skin = '#d99a6c';
  const hair = HAIR.copper;
  const cloth = { sleeve: tc.main, fore: ELF.silver, hand: skin, cuff: ELF.gold };
  const [armL, foreL] = arm(-0.135, 0.69, 0.137, cloth);
  const [armR, foreR] = arm(0.135, 0.69, 0.137, cloth);
  const [legL, legR] = legs(0.06, 0.42, { thigh: ELF.cream, boot: ELF.silver, cuff: ELF.gold, r: 0.047, high: 0.6 });
  const plate = (k) => leaf(0.13, 0.13, ELF.silver, { belly: 0.02, curl: 0.055, fold: 0.04, thick: 0.02, n: 4 }, { x: k * 0.158, y: 0.752, ry: (k * Math.PI) / 2 });
  return {
    ...jointed({
      body: {
        at: [0, 0.44, 0],
        geos: [
          sphere(0.132, tc.main, { y: 0.655, sy: 0.88, sz: 0.78 }, 16, 10),
          cyl(0.1, 0.1, 0.12, 14, tc.main, { y: 0.555, sz: 0.82 }),
          // A silver leaf for a breastplate, another down her back.
          ...ribbed(0.2, 0.25, ELF.silver, ELF.gold, { from: 0.12, belly: 0.03, fold: 0.045, thick: 0.02 }, { y: 0.75, z: 0.082 }),
          leaf(0.2, 0.25, ELF.silver, { from: 0.12, belly: -0.03, fold: -0.045, thick: 0.02 }, { y: 0.75, z: -0.08 }),
          cyl(0.107, 0.11, 0.034, 14, ELF.leather, { y: 0.515, sz: 0.84 }),
          // The skirt: leaves of cloth and leather over a team-colored kilt.
          cyl(0.1, 0.165, 0.2, 16, tc.dark, { y: 0.42, sz: 0.9 }),
          ...ring(9, (a, i) => leaf(0.125, 0.27, [tc.main, ELF.cream, tc.main][i % 3], { from: 0.08, curl: 0.05, fold: 0.012, thick: 0.02, n: 4 }, { x: Math.sin(a) * 0.1, y: 0.515, z: Math.cos(a) * 0.086, ry: a, rx: -0.24 * Math.cos(a), rz: 0.24 * Math.sin(a) })),
          cyl(0.034, 0.05, 0.06, 9, skin, { y: 0.785 }),
          hoop(0.056, 0.018, tc.light, { y: 0.765, rx: Math.PI / 2 }),
          plate(-1),
          plate(1),
        ],
      },
      head: { at: [0, 0.79, 0], parent: 'body', geos: [...elfHead(0.895, 0.012, { skin, hair, look: 'calm', ear: { len: 0.21, up: 0.36 } }), ...leafHelm(0.895, 0.012, tc)] },
      // A copper braid down her back.
      hair: { at: [0, 0.87, -0.1], parent: 'head', geos: [...Array.from({ length: 6 }, (_, i) => sphere(0.041 - i * 0.002, hair, { x: (i % 2) * 0.012 - 0.006, y: 0.85 - i * 0.058, z: -0.118 - i * 0.006, sx: 1.12 }, 8, 6)), cyl(0.026, 0.026, 0.028, 8, ELF.gold, { y: 0.51, z: -0.15 }), cyl(0.028, 0.004, 0.075, 7, hair, { y: 0.465, z: -0.152 })] },
      armL: { at: [-0.135, 0.69, 0], parent: 'body', geos: armL },
      foreL: { at: [-0.135, 0.553, 0], parent: 'armL', geos: foreL },
      armR: { at: [0.135, 0.69, 0], parent: 'body', geos: armR },
      foreR: { at: [0.135, 0.553, 0], parent: 'armR', geos: foreR },
      legL: { at: [-0.06, 0.42, 0], geos: legL },
      legR: { at: [0.06, 0.42, 0], geos: legR },
      shield: { at: ORIGIN, geos: leafShield(tc) },
      tool: {
        at: ORIGIN,
        geos: [
          cyl(0.014, 0.017, 1.2, 8, ELF.lightWood, { y: 0.09 }),
          ...ribbed(0.095, 0.25, '#e3eaec', ELF.darkSilver, { widest: 0.62, thick: 0.016, n: 5 }, { y: 0.94 }),
          cyl(0.02, 0.026, 0.05, 8, ELF.gold, { y: 0.69 }),
          leaf(0.055, 0.15, tc.main, { from: 0.1, belly: 0.03, thick: 0.012, n: 3 }, { x: 0.012, y: 0.67, rz: 0.3 }),
          leaf(0.055, 0.13, tc.light, { from: 0.1, belly: 0.03, thick: 0.012, n: 3 }, { x: -0.012, y: 0.67, rz: -0.3 }),
          cyl(0.018, 0.018, 0.13, 8, ELF.leather, { y: 0 }),
          cyl(0.016, 0.004, 0.06, 7, ELF.silver, { y: -0.53 }),
        ],
      },
    }),
    shoulder: 0.137,
    poses: {
      idle: pose([0.235, 0.56, 0.12], [-0.165, 0.55, 0.17], { tilt: 0.05, roll: -0.05 }),
      walk: pose([0.225, 0.54, 0.12], [-0.17, 0.54, 0.16], { lean: 0.09, tilt: 0.42, roll: -0.05 }),
      guard: pose([0.2, 0.6, 0.02], [-0.1, 0.58, 0.21], { lean: 0.1, twist: 0.2, tilt: 1.47 }),
      ready: pose([0.2, 0.64, -0.12], [-0.1, 0.58, 0.22], { lean: 0.02, twist: 0.5, tilt: 1.5 }),
      strike: pose([0.13, 0.63, 0.24], [-0.19, 0.55, 0.06], { lean: 0.28, twist: -0.42, nod: -0.05, tilt: 1.54 }),
    },
    lead: 0.32,
    swing: 0.03,
    height: 1.12,
    radius: 0.28,
  };
}

// ---- Longbow ----------------------------------------------------------------------------------

function longbow(tc) {
  const skin = '#bb8053';
  const hair = HAIR.black;
  const cloth = { sleeve: ELF.cream, fore: ELF.leather, hand: skin, cuff: tc.main, r: 0.04 };
  const [armL, foreL] = arm(-0.128, 0.7, 0.14, cloth);
  const [armR, foreR] = arm(0.128, 0.7, 0.14, cloth);
  const [legL, legR] = legs(0.058, 0.43, { thigh: ELF.darkLeather, boot: ELF.leather, cuff: ELF.cream, r: 0.045, high: 0.68 });
  return {
    ...jointed({
      body: {
        at: [0, 0.45, 0],
        geos: [
          sphere(0.126, tc.main, { y: 0.665, sy: 0.88, sz: 0.77 }, 16, 10),
          cyl(0.096, 0.1, 0.13, 14, ELF.leather, { y: 0.575, sz: 0.82 }),
          leaf(0.17, 0.2, ELF.leather, { from: 0.15, belly: 0.03, fold: 0.04, thick: 0.02 }, { y: 0.745, z: 0.078 }),
          ...[0.6, 0.64, 0.68].map((y) => tile(0.05, 0.009, 0.01, ELF.cream, { y, z: 0.118 - (0.68 - y) * 0.1 })),
          // A short tunic of four leaves.
          cyl(0.1, 0.15, 0.13, 14, tc.main, { y: 0.46, sz: 0.88 }),
          ...ring(6, (a, i) => leaf(0.15, 0.19, i % 2 ? tc.light : tc.main, { from: 0.1, curl: 0.03, thick: 0.02, n: 4 }, { x: Math.sin(a) * 0.1, y: 0.53, z: Math.cos(a) * 0.086, ry: a, rx: -0.26 * Math.cos(a), rz: 0.26 * Math.sin(a) }), 0.5),
          cyl(0.107, 0.11, 0.032, 14, ELF.darkLeather, { y: 0.525, sz: 0.84 }),
          sphere(0.019, ELF.silver, { y: 0.525, z: 0.094, sz: 0.5 }, 7, 5),
          cyl(0.033, 0.045, 0.06, 9, skin, { y: 0.79 }),
          cyl(0.06, 0.1, 0.05, 12, tc.main, { y: 0.765, sz: 0.85 }),
          sphere(0.024, ELF.silver, { y: 0.755, z: 0.085, sz: 0.6 }, 8, 6),
          ...quiver(0.075, 0.66, -0.185, -0.38, tc.light, 5),
        ],
      },
      // A cape cut like a leaf, short enough to run in.
      cape: { at: [0, 0.77, -0.06], parent: 'body', geos: [...ribbed(0.36, 0.47, tc.main, tc.light, { from: 0.2, belly: -0.035, fold: -0.05, thick: 0.022, widest: 0.5 }, { y: 0.775, z: -0.085, rx: 0.12 })] },
      head: { at: [0, 0.8, 0], parent: 'body', geos: [...elfHead(0.905, 0.012, { skin, hair, look: 'calm', lips: '#8f3b36', ear: { len: 0.21, up: 0.34 } }), sphere(0.05, hair, { y: 0.985, z: -0.075 }, 10, 7), hoop(0.034, 0.015, tc.main, { y: 0.985, z: -0.11, rx: 0.5 }), ...both((k) => bent([[k * 0.075, 0.965, 0.07], [k * 0.105, 0.92, 0.06], [k * 0.1, 0.85, 0.055]], [0.016, 0.02, 0.005], hair, 4, 5))] },
      hair: { at: [0, 0.985, -0.11], parent: 'head', geos: [bent([[0, 0.985, -0.1], [0, 0.985, -0.165], [0, 0.86, -0.2], [0, 0.7, -0.19], [0, 0.55, -0.215]], [0.03, 0.044, 0.05, 0.04, 0.004], hair, 10, 8)] },
      armL: { at: [-0.128, 0.7, 0], parent: 'body', geos: armL },
      foreL: { at: [-0.128, 0.56, 0], parent: 'armL', geos: foreL },
      armR: { at: [0.128, 0.7, 0], parent: 'body', geos: armR },
      foreR: { at: [0.128, 0.56, 0], parent: 'armR', geos: foreR },
      legL: { at: [-0.058, 0.43, 0], geos: legL },
      legR: { at: [0.058, 0.43, 0], geos: legR },
      ...bowJoints(1.16, { wood: ELF.wood, tip: ELF.silver, grip: tc.main, arrow: tc.light }),
    }),
    bow: { rest: -0.114, half: 0.568 },
    shoulder: 0.14,
    poses: {
      idle: pose([0.185, 0.5, 0.09], [-0.225, 0.62, 0.12], { tilt: 0.04, roll: 0.05 }),
      walk: pose([0.18, 0.5, 0.08], [-0.21, 0.55, 0.1], { lean: 0.09, tilt: 0.5, roll: 0.06 }),
      guard: pose([0.14, 0.82, -0.09], [-0.03, 0.68, 0.27], { twist: 0.55, tilt: 0.12, roll: 0.12 }),
      ready: pose([0.045, 0.79, -0.015], [-0.03, 0.78, 0.32], { twist: 0.95, lean: -0.03 }),
      strike: pose([0.14, 0.8, -0.1], [-0.03, 0.78, 0.32], { twist: 1.05, lean: -0.05 }),
    },
    lead: 0.55,
    swing: 0.06,
    height: 1.16,
    radius: 0.28,
  };
}

// ---- Songstress -----------------------------------------------------------------------------------

function harp() {
  const frame = '#c9953f';
  const strings = Array.from({ length: 6 }, (_, i) => {
    const z = -0.075 + i * 0.027;
    return cyl(0.0028, 0.0028, 0.2 + i * 0.012, 4, '#ffffff', { y: 0.045 - i * 0.004, z });
  });
  return [
    // Neck, pillar and sounding board, one curl to finish with.
    bent([[0, 0.13, -0.11], [0, 0.17, -0.05], [0, 0.145, 0.03], [0, 0.175, 0.1], [0, 0.235, 0.09], [0, 0.222, 0.055]], [0.016, 0.02, 0.019, 0.021, 0.014, 0.006], frame, 12, 6),
    bent([[0, 0.165, 0.098], [0, 0.03, 0.115], [0, -0.09, 0.06]], [0.016, 0.014, 0.017], frame, 6, 6),
    bar([0, -0.095, 0.07], [0, 0.135, -0.11], 0.034, 0.022, ELF.wood, 8),
    ...strings,
    ...blossom(0.022, 0.18, 0.09, 0.032, ELF.blossom, { ry: Math.PI / 2 }),
  ];
}

function songstress(tc) {
  const skin = '#6f4530';
  const hair = '#ece9e6';
  const cloth = { sleeve: tc.main, fore: skin, hand: skin, cuff: ELF.gold, r: 0.04 };
  // Wide sleeves, longer behind: that is where they hang when she lifts her hands.
  const wide = (k) => [cyl(0.045, 0.074, 0.15, 12, tc.main, { x: k * 0.13, y: 0.655, z: -0.03, sz: 1.75, rx: 0.2 }), cyl(0.073, 0.078, 0.022, 12, tc.light, { x: k * 0.13, y: 0.577, z: -0.046, sz: 1.75, rx: 0.2 }), cyl(0.065, 0.065, 0.008, 12, tc.dark, { x: k * 0.13, y: 0.566, z: -0.048, sz: 1.75, rx: 0.2 })];
  const [armL, foreL] = arm(-0.13, 0.83, 0.145, cloth);
  const [armR, foreR] = arm(0.13, 0.83, 0.145, cloth);
  const [legL, legR] = legs(0.055, 0.3, { thigh: ELF.cream, boot: ELF.gold, r: 0.04 });
  const petals = [ELF.blossom, '#ffffff', ELF.thistle, ELF.blossom, '#ffffff', ELF.thistle, ELF.blossom, '#ffffff'];
  return {
    ...jointed({
      body: {
        at: [0, 0.56, 0],
        geos: [
          sphere(0.128, ELF.cream, { y: 0.795, sy: 0.88, sz: 0.77 }, 16, 10),
          cyl(0.095, 0.1, 0.13, 14, ELF.cream, { y: 0.7, sz: 0.82 }),
          // Sash, knotted at the side, its ends hanging down.
          cyl(0.108, 0.112, 0.06, 16, tc.main, { y: 0.64, sz: 0.85 }),
          hoop(0.112, 0.01, tc.light, { y: 0.61, rx: Math.PI / 2, sy: 0.85 }),
          sphere(0.034, tc.main, { x: 0.07, y: 0.63, z: 0.085 }, 8, 6),
          leaf(0.075, 0.38, tc.main, { from: 0.06, widest: 0.75, thick: 0.016 }, { x: 0.065, y: 0.625, z: 0.1, rx: -0.3, rz: 0.12 }),
          leaf(0.07, 0.3, tc.light, { from: 0.06, widest: 0.75, thick: 0.016 }, { x: 0.085, y: 0.625, z: 0.094, rx: -0.32, rz: 0.36 }),
          leaf(0.2, 0.17, tc.main, { from: 0.25, belly: 0.03, fold: 0.03, thick: 0.018 }, { y: 0.885, z: 0.07 }),
          cyl(0.032, 0.044, 0.07, 9, skin, { y: 0.925 }),
          hoop(0.045, 0.01, ELF.gold, { y: 0.905, rx: Math.PI / 2 }),
        ],
      },
      skirt: {
        at: [0, 0.62, 0],
        parent: 'body',
        geos: [
          // The gown: pleats that open toward the hem.
          bent([[0, 0.64, 0], [0, 0.5, 0], [0, 0.25, -0.012], [0, 0.03, -0.025]], [0.1, 0.13, 0.19, 0.265], ELF.cream, 7, 20),
          cyl(0.249, 0.271, 0.085, 20, tc.main, { y: 0.075, z: -0.024 }),
          ...ring(9, (a) => bent([[Math.sin(a) * 0.108, 0.6, Math.cos(a) * 0.108], [Math.sin(a) * 0.165, 0.35, Math.cos(a) * 0.165], [Math.sin(a) * 0.258, 0.05, Math.cos(a) * 0.258 - 0.025]], [0.006, 0.016, 0.026], '#fbf4e2', 4, 5)),
          hoop(0.248, 0.012, ELF.gold, { y: 0.12, z: -0.023, rx: Math.PI / 2 }),
          // Over it, open in front, a skirt like the petals of a bluebell.
          ...[-1.25, 1.25, -2.5, 2.5, -1.87, 1.87, Math.PI].map((a, i) => leaf(0.17, 0.44, i > 3 ? tc.light : tc.main, { from: 0.35, widest: 0.6, belly: 0.03, thick: 0.014, n: 5 }, { y: 0.625, z: 0.127, rx: i > 3 ? -0.27 : -0.31 }).rotateY(a)),
          cyl(0.256, 0.262, 0.006, 20, ELF.cream, { y: 0.034, z: -0.025 }),
        ],
      },
      head: {
        at: [0, 0.94, 0],
        parent: 'body',
        geos: [
          ...elfHead(1.045, 0.012, { skin, hair, look: 'calm', lips: '#a8434a', ear: { len: 0.21, up: 0.34 } }),
          ...petals.flatMap((c, i) => {
            const a = (i / petals.length) * Math.PI * 2;
            return blossom(Math.sin(a) * 0.108, 1.115 + (i % 2) * 0.01, 0.0 + Math.cos(a) * 0.108, i % 2 ? 0.036 : 0.044, c, { rx: -0.6, ry: a }, i % 3 ? ELF.lantern : '#ffffff');
          }),
          ...ring(6, (a) => leaf(0.04, 0.09, ELF.leaf, { n: 3, thick: 0.012 }, { x: Math.sin(a) * 0.115, y: 1.1, z: Math.cos(a) * 0.115, ry: a, rx: -1.9 }), 0.3),
        ],
      },
      // Hair to her knees, white as a birch.
      hair: { at: [0, 1.06, -0.07], parent: 'head', geos: [[0, 0.05, 0.62, 0.0], [-0.055, 0.042, 0.52, -0.05], [0.055, 0.042, 0.54, 0.05], [-0.095, 0.03, 0.4, -0.06], [0.095, 0.03, 0.42, 0.06]].map(([x, r, len, out]) => bent([[x * 0.7, 1.1, -0.06 - (0.1 - Math.abs(x)) * 0.3], [x, 1.0, -0.115 + Math.abs(x) * 0.5], [x + out * 0.5, 1.05 - len * 0.55, -0.15 + Math.abs(x) * 0.4], [x + out, 1.05 - len, -0.195 + Math.abs(x) * 0.4]], [r * 0.7, r, r * 1.05, 0.004], hair, 8, 7)) },
      armL: { at: [-0.13, 0.83, 0], parent: 'body', geos: armL },
      foreL: { at: [-0.13, 0.685, 0], parent: 'armL', geos: [...foreL, ...wide(-1)] },
      armR: { at: [0.13, 0.83, 0], parent: 'body', geos: armR },
      foreR: { at: [0.13, 0.685, 0], parent: 'armR', geos: [...foreR, ...wide(1)] },
      legL: { at: [-0.055, 0.3, 0], geos: legL },
      legR: { at: [0.055, 0.3, 0], geos: legR },
      tool: { at: ORIGIN, geos: harp() },
    }),
    harp: true,
    shoulder: 0.145,
    poses: {
      idle: pose([0.02, 0.8, 0.22], [-0.12, 0.72, 0.17], { nod: 0.1, turn: -0.25, yaw: -0.75, roll: 0.1 }),
      walk: pose([0.03, 0.79, 0.21], [-0.12, 0.72, 0.16], { lean: 0.05, yaw: -0.75, roll: 0.1 }),
      guard: pose([0.0, 0.83, 0.23], [-0.12, 0.76, 0.18], { yaw: -0.7, roll: 0.05 }),
      ready: pose([-0.05, 0.8, 0.24], [-0.12, 0.77, 0.18], { nod: 0.12, lean: 0.05, twist: 0.25, yaw: -0.7 }),
      strike: pose([0.22, 0.98, 0.22], [-0.14, 0.78, 0.19], { nod: -0.25, lean: -0.1, twist: -0.3, yaw: -0.6, roll: 0.1 }),
    },
    lead: 0.4,
    hold: 0.3,
    back: 0.75,
    swing: 0,
    stride: 0.35,
    height: 1.24,
    radius: 0.3,
  };
}

// ---- how they move ---------------------------------------------------------------------------------

const MODELS = { peasant: forager, footman: briarGuard, archer: longbow, caster: songstress, knight: stagRider, champion: queen, captain: ranger };
export const ELF_FOLK = Object.keys(MODELS);

const cache = new Map();
/** The shared geometry and poses of an elf: one set for each type and team. */
export function elfModel(type, owner) {
  const key = `${type}:${owner}`;
  if (!cache.has(key)) cache.set(key, MODELS[type](teamColors(owner)));
  return cache.get(key);
}

const OUT = 0.09; // seconds a blow takes to get where it is going
const CHOP = 0.55; // and from one stroke of the hatchet to the next: the game plays its sound at the end
const RAISED = pose([0.17, 0.95, 0.0], [-0.17, 0.5, 0.14], { lean: -0.06, twist: 0.45, tilt: -0.75 });
const CUT = pose([0.05, 0.56, 0.24], [-0.19, 0.5, -0.03], { lean: 0.24, twist: -0.3, tilt: 1.7 });

export class ElfFigure extends Rig {
  constructor(layer, key, u) {
    const m = elfModel(u.type, u.owner);
    super(layer, key, u, m);
    this.p = [...m.poses.idle];
    this.guard = 0; // 1 in a fight
    this.chop = 0;
    this.nap = 0;
    this.lift = 0; // how far hair and cloaks fly
  }

  /** Goes `k` of the way from the pose it is in to another. */
  toward(to, k) {
    if (k > 0) for (let i = 0; i < 13; i++) this.p[i] = lerp(this.p[i], to[i], k);
  }

  update(u, dt, clock, bits) {
    const { bones: b, model: m, p } = this;
    const { poses, back = 0.5, hold = 0.18, swing } = m;
    const t = clock + this.seed;
    const fired = this.struck(u, dt);
    const { since } = this;
    const blow = since < OUT ? since / OUT : 1 - smooth((since - hold) / (back - hold));
    const drawn = readiness(u, m.lead || 0.35);
    this.go = approach(this.go, u.moving ? 1 : 0, dt * 8);
    this.guard = approach(this.guard, inCombat(u) || (since < back && !u.moving) ? 1 : 0, dt * 8);
    this.chop = approach(this.chop, u.isHammering && b.hatchet ? 1 : 0, dt * 8);
    this.nap = approach(this.nap, u.buff?.kind === 'sleep' ? 1 : 0, dt * 2);
    const { go, nap } = this;
    const still = 1 - go;

    const load = u.carry && poses.load;
    for (let i = 0; i < 13; i++) p[i] = poses.idle[i];
    this.toward(poses.walk, go);
    if (load) this.toward(poses.load, 1);
    this.toward(poses.guard, smooth(this.guard));
    this.toward(poses.ready, drawn);
    this.toward(poses.strike, blow * (u.moving ? 0.5 : 1));
    if (this.chop) {
      const k = (u.workAnim / CHOP) % 1;
      this.toward(k < 0.12 ? CUT : RAISED, this.chop);
      this.toward(CUT, this.chop * (k < 0.62 ? 1 - smooth((k - 0.12) / 0.5) : ((k - 0.62) / 0.38) ** 3));
    }

    const ph = ((u.walkAnim || 0) * Math.PI * 2) / (m.pace || 0.8);
    const step = Math.sin(ph) * go;
    const breath = Math.sin(t * 1.9) * still;
    const hit = u.flash > 0 ? 1 : 0;
    if (!load) {
      p[2] += step * swing;
      p[5] -= step * swing;
    }
    p[1] += breath * 0.006;
    p[4] += breath * 0.006;
    if (m.harp) this.sing(t, 1 - blow, bits, dt, fired);

    const up = m.gait ? m.gait(b, { ph, go, still, t, drawn, blow, nap, hit, p }) : this.stride(step, ph);
    b.body.position.y = b.body.userData.rest.y + up - nap * 0.02;
    b.body.rotation.set(p[6] - hit * 0.16 + nap * 0.12, p[7] - step * 0.1 * (load ? 0.4 : 1), step * 0.03);
    // Standing about they look around now and then.
    const look = Math.sin(t * 0.43);
    const glance = Math.sign(look) * smooth((Math.abs(look) - 0.62) / 0.3) * still * (1 - this.guard) * (1 - this.chop) * (1 - nap);
    b.head.rotation.set(p[8] - p[6] * 0.75 - hit * 0.2 + breath * 0.02 + nap * (0.55 + 0.04 * Math.sin(t * 1.4)), p[9] - p[7] * 0.9 + glance * 0.55, nap * 0.16);
    this.lift += ((u.moving ? 0.42 : 0.04) + (since < 0.25 ? 0.2 : 0) - this.lift) * Math.min(1, dt * 5);
    const wave = Math.sin(t * (u.moving ? 9 : 1.7));
    if (b.hair) b.hair.rotation.set(this.lift * 0.8 - b.head.rotation.x * 0.6 - p[6] * 0.5 + wave * (0.02 + go * 0.05), 0, Math.sin(ph + 0.6) * go * 0.13 + Math.sin(t * 1.1) * 0.025);
    if (b.cape) b.cape.rotation.set(this.lift - p[6] * 0.6 + wave * (0.012 + go * 0.05), 0, step * 0.05);
    if (b.skirt) b.skirt.rotation.set(-b.body.rotation.x + go * 0.06 + step * 0.03, 0, step * 0.05 + Math.sin(t * 1.2) * 0.012);

    const h = m.shoulder;
    reach(b.body, b.armR, b.foreR, h, p[0], p[1], p[2], 1);
    reach(b.body, b.armL, b.foreL, h, p[3], p[4], p[5], -1);
    const held = m.bow || m.harp ? 3 : 0;
    if (b.tool) this.hold(b.tool, p, held);
    if (b.shield) {
      b.shield.position.set(p[3] - 0.015, p[4] + 0.01, p[5] + 0.05);
      b.shield.rotation.set(-0.12 + p[6] * 0.5, -0.4 + p[7] * 0.35 + this.guard * 0.25, 0.06);
    }
    if (b.hatchet) {
      // One thing in the hand, and in the basket what there is to carry.
      const job = u.order?.type === 'harvest' ? u.order : u.lastHarvest;
      const axe = this.chop > 0 || job?.res === 'wood';
      this.hold(b.hatchet, p, 0, axe && !load);
      this.hold(b.pick, p, 0, !axe && !load);
      b.gold.scale.setScalar(u.carry?.type === 'gold' ? 1 : 0.001);
      b.logs.scale.setScalar(u.carry && u.carry.type !== 'gold' ? 1 : 0.001);
    }
    if (m.bow) drawBow(b, m.bow, p.slice(3, 6), p, drawn > 0.35 && since > 0.3, since);
  }

  /** Puts something into the hand whose place starts at `i`, or out of sight. */
  hold(bone, p, i, seen = true) {
    bone.scale.setScalar(seen ? 1 : 0.001);
    bone.position.set(p[i], p[i + 1], p[i + 2]);
    bone.rotation.set(p[10], p[12], p[11], 'YXZ');
  }

  /** The legs; returns how far the body goes up with them. */
  stride(step, ph) {
    const { legL, legR } = this.bones;
    const far = this.model.stride ?? 0.68;
    legL.rotation.x = step * far;
    legR.rotation.x = -step * far;
    return Math.abs(Math.cos(ph)) * 0.03 * this.go;
  }

  /** Her right hand goes over the strings, and what she sings can be seen a little. */
  sing(t, calm, bits, dt, fired) {
    const { p } = this;
    p[2] += Math.sin(t * 3.1) * 0.03 * calm;
    p[1] += Math.sin(t * 6.2) * 0.022 * calm;
    p[6] += Math.sin(t * 1.55) * 0.03;
    p[8] += Math.sin(t * 1.55 + 0.7) * 0.05;
    if (!bits || dt <= 0 || !(fired || Math.random() < dt * (this.since < 0.6 ? 14 : 0.8))) return;
    const { x, y, z } = this.root.position;
    const [c, s] = [Math.cos(this.yaw), Math.sin(this.yaw)];
    const [hx, hz] = [p[0] + (Math.random() - 0.5) * 0.1, p[2] + 0.06];
    bits.ctx.particles.glow.emit({ x: x + hx * c + hz * s, y: y + p[1] + 0.05, z: z + hz * c - hx * s, vy: 0.45, life: 0.8, size: 0.26, size1: 0.05, color: [0.55, 0.95, 0.7, 0.4], color1: [0.7, 0.7, 1, 0] });
  }
}
