// The spellcasters of both sides and the bones they call up, built from round
// toy parts like the heroes, but there can be a crowd of them: each is skinned,
// so that all of its hinged parts are one mesh. A caster's lamp or flask is a
// second mesh that shines, and swings from the staff.

import * as THREE from 'three';
import { teamColors } from '../palette.js';
import { BRICK_COLORS as C, cyl, merge, part, rbox, sphere, torus } from './kit.js';
import { HeroFigure, arm, eyes, leg, orcHead } from './heroes.js';
import { ORC_SKIN, SKIN, horn } from './shipkit.js';

const LEATHER = '#6a4129';
const DARK_LEATHER = '#4a2c1c';
const BRASS = '#d9a32b';
const IRON = '#2b2e33';

const ring = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2, i));

/** A staff of `joints` ([lean, length] each, from its foot at y0 up); returns its parts and its top. */
function crookedStaff(y0, joints, color, r = 0.024) {
  const geos = [];
  let x = 0;
  let y = y0;
  for (const [lean, len] of joints) {
    geos.push(cyl(r * 0.95, r, len + 0.02, 8, color, { x: x + (Math.sin(lean) * len) / 2, y: y + (Math.cos(lean) * len) / 2, rz: -lean }));
    x += Math.sin(lean) * len;
    y += Math.cos(lean) * len;
    geos.push(sphere(r * 1.15, color, { x, y }, 8, 6));
  }
  return { geos, x, y };
}

// ---- Lamplighter --------------------------------------------------------------------

function lamplighter(tc) {
  const cloth = '#e4d9bd';
  const fold = '#c3b592';
  const hood = '#61788f';
  const torso = merge([
    // A long robe with pleats and a team-coloured hem.
    cyl(0.13, 0.245, 0.48, 22, cloth, { y: 0.35, sz: 0.92 }),
    ...ring(12, (a) => cyl(0.008, 0.02, 0.44, 5, fold, { x: Math.sin(a) * 0.186, y: 0.36, z: Math.cos(a) * 0.171, rx: -Math.cos(a) * 0.235, rz: Math.sin(a) * 0.235 })),
    cyl(0.243, 0.256, 0.055, 22, tc.main, { y: 0.135, sz: 0.92 }),
    cyl(0.14, 0.135, 0.26, 20, cloth, { y: 0.7, sz: 0.88 }),
    cyl(0.147, 0.147, 0.05, 20, LEATHER, { y: 0.575, sz: 0.9 }),
    rbox(0.06, 0.055, 0.03, BRASS, { y: 0.575, z: 0.132 }, 0.008),
    // The sash's end, with a little flame on it.
    rbox(0.11, 0.34, 0.022, tc.main, { y: 0.375, z: 0.19, rx: -0.235 }, 0.008),
    sphere(0.028, C.yellow, { y: 0.36, z: 0.208, sz: 0.5 }, 10, 8),
    cyl(0.002, 0.024, 0.06, 8, C.yellow, { y: 0.405, z: 0.196, rx: -0.2, sz: 0.6 }),
    // Mantle in team colour with a pale border and a brass clasp.
    cyl(0.09, 0.245, 0.18, 22, tc.main, { y: 0.835, sz: 0.92 }),
    cyl(0.246, 0.256, 0.03, 22, tc.light, { y: 0.74, sz: 0.92 }),
    sphere(0.032, BRASS, { y: 0.86, z: 0.135 }, 10, 8),
    // A round, friendly face with a sandy moustache in a deep hood.
    sphere(0.118, SKIN, { y: 1.02, z: 0.03, sy: 1.02 }, 20, 14),
    ...eyes(1.035, 0.138, 0.042),
    sphere(0.023, '#e09a76', { y: 1.0, z: 0.152 }, 8, 6),
    ...[-1, 1].flatMap((k) => [
      sphere(0.034, '#c98a4a', { x: k * 0.032, y: 0.968, z: 0.135, sx: 1.25, sy: 0.6, rz: -k * 0.3 }, 10, 8),
      rbox(0.045, 0.012, 0.014, '#a56b35', { x: k * 0.043, y: 1.075, z: 0.136, rz: -k * 0.2 }, 0.004),
    ]),
    sphere(0.148, hood, { y: 1.045, z: -0.028, sy: 1.04, sz: 0.98 }, 22, 14),
    torus(0.124, 0.028, '#7e96ac', { y: 1.03, z: 0.052, sy: 1.06 }),
    cyl(0.012, 0.095, 0.2, 12, hood, { y: 1.12, z: -0.16, rx: -1.25 }),
    // Satchel on one hip, a brass oil can on the other.
    rbox(0.035, 0.44, 0.02, LEATHER, { x: -0.03, y: 0.67, z: 0.134, rz: -0.62 }, 0.006),
    rbox(0.09, 0.15, 0.17, LEATHER, { x: -0.205, y: 0.5, z: 0.02, rz: -0.12 }, 0.02),
    rbox(0.1, 0.075, 0.18, DARK_LEATHER, { x: -0.208, y: 0.55, z: 0.02, rz: -0.12 }, 0.016),
    sphere(0.016, BRASS, { x: -0.262, y: 0.515, z: 0.02 }, 6, 5),
    cyl(0.05, 0.062, 0.1, 14, BRASS, { x: 0.215, y: 0.5, z: -0.03 }),
    cyl(0.018, 0.05, 0.045, 14, BRASS, { x: 0.215, y: 0.572, z: -0.03 }),
    cyl(0.007, 0.012, 0.15, 6, BRASS, { x: 0.215, y: 0.57, z: 0.065, rx: 0.95 }),
    torus(0.035, 0.009, BRASS, { x: 0.215, y: 0.52, z: -0.1, ry: Math.PI / 2 }),
  ]);
  const sleeve = { upper: cloth, fore: cloth, hand: SKIN, r: 0.054 };
  const cuffs = () => [cyl(0.056, 0.088, 0.13, 14, cloth, { y: -0.19, z: 0.012 }), cyl(0.088, 0.09, 0.024, 14, tc.main, { y: -0.255, z: 0.016 })];
  const shoulder = () => sphere(0.074, cloth, { y: 0 }, 12, 8);
  // A pole as tall as a lamp post, bent over at the top like a crook.
  const pole = [
    cyl(0.018, 0.022, 1.18, 10, C.reddishBrown, { y: 0.01 }),
    ...[-0.56, -0.1, 0.12, 0.58].map((y) => cyl(0.028, 0.028, 0.03, 10, y > 0.5 || y < -0.5 ? IRON : BRASS, { y })),
    torus(0.1, 0.017, IRON, { y: 0.6, z: 0.1, ry: Math.PI / 2, rz: 0 }, Math.PI),
    cyl(0.017, 0.017, 0.05, 8, IRON, { y: 0.575, z: 0.2 }),
  ];
  const lamp = [
    torus(0.026, 0.008, IRON, { y: -0.02 }),
    cyl(0.016, 0.1, 0.06, 8, IRON, { y: -0.07 }),
    cyl(0.1, 0.1, 0.016, 8, BRASS, { y: -0.106 }),
    ...ring(4, (a) => cyl(0.009, 0.009, 0.16, 5, IRON, { x: Math.sin(a) * 0.077, y: -0.19, z: Math.cos(a) * 0.077, rx: Math.cos(a) * 0.09, rz: -Math.sin(a) * 0.09 })),
    cyl(0.08, 0.088, 0.028, 8, IRON, { y: -0.28 }),
    sphere(0.018, BRASS, { y: -0.3 }, 6, 5),
  ];
  return {
    hip: [0.075, 0.28],
    shoulder: [0.185, 0.8],
    torso,
    leg: leg(0.28, { thigh: fold, shin: LEATHER, boot: DARK_LEATHER, r: 0.068 }),
    armL: merge([...arm(0.3, sleeve), ...cuffs(), shoulder()]),
    armR: merge([...arm(0.3, sleeve), ...cuffs(), shoulder()]),
    weapon: merge(pole),
    lamp: merge(lamp),
    lampAt: [0, 0.55, 0.2],
    glow: merge([cyl(0.078, 0.066, 0.15, 8, '#ff9d1c', { y: -0.19 }), sphere(0.074, '#ffd670', { y: -0.19, sy: 0.95 }, 12, 8)]),
    glowAt: [0, -0.19, 0],
    ember: { color: [1, 0.5, 0.1, 0.42], color1: [1, 0.25, 0.02, 0] },
    // A short travelling cloak with a bedroll under it.
    cape: merge([
      rbox(0.36, 0.25, 0.022, hood, { y: -0.1, z: -0.02 }, 0.01),
      rbox(0.4, 0.25, 0.022, hood, { y: -0.33, z: -0.035 }, 0.01),
      rbox(0.41, 0.045, 0.028, tc.main, { y: -0.44, z: -0.036 }, 0.008),
      cyl(0.055, 0.055, 0.36, 12, tc.dark, { y: 0.0, z: -0.075, rz: Math.PI / 2 }),
      ...[-0.1, 0.1].map((x) => cyl(0.059, 0.059, 0.03, 12, LEATHER, { x, y: 0.0, z: -0.075, rz: Math.PI / 2 })),
    ]),
    capeAt: [0, 0.79, -0.15],
    lean: 0.02,
    height: 1.3,
    radius: 0.3,
    style: 'cast',
    reach: 0.3,
    rest: 0,
  };
}

// ---- Bog Witch -----------------------------------------------------------------------

/** A wide brim that waves up and down as it goes round. */
function floppyBrim(r, color, t) {
  const g = new THREE.CylinderGeometry(r, r * 1.02, 0.024, 30, 3);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [x, z] = [pos.getX(i), pos.getZ(i)];
    const out = (Math.sqrt(x * x + z * z) / r) ** 2;
    pos.setY(i, pos.getY(i) + out * (Math.sin(Math.atan2(x, z) * 3 + 0.6) * 0.036 - 0.03));
  }
  g.computeVertexNormals();
  return part(g, color, t);
}

function bogWitch(tc) {
  const moss = '#7a8a3c';
  const darkMoss = '#4c5a28';
  const robe = '#4d3d2c';
  const hair = '#b3b8a4';
  const torso = merge([
    // A heavy robe with a hem that has seen a lot of bog.
    cyl(0.15, 0.25, 0.4, 20, robe, { y: 0.34, sz: 0.94 }),
    ...ring(13, (a, i) => cyl(0.052, 0.004, 0.13, 6, i % 3 === 0 ? moss : i % 2 ? darkMoss : robe, { x: Math.sin(a) * 0.235, y: 0.13, z: Math.cos(a) * 0.22 })),
    sphere(0.2, darkMoss, { y: 0.66, z: -0.05, sx: 1.14, sy: 0.95, sz: 0.95 }, 20, 12),
    // Ragged shawl over the hump, tied with a sash in team colour.
    cyl(0.1, 0.27, 0.19, 20, moss, { y: 0.755, z: 0.0, sz: 0.94, rx: 0.12 }),
    ...ring(14, (a, i) => cyl(0.05, 0.004, 0.13, 6, i % 2 ? moss : darkMoss, { x: Math.sin(a) * 0.25, y: 0.625 + Math.cos(a) * -0.03, z: Math.cos(a) * 0.235 })),
    cyl(0.185, 0.19, 0.075, 20, tc.main, { y: 0.525, sz: 0.94 }),
    rbox(0.12, 0.36, 0.024, tc.main, { x: 0.07, y: 0.37, z: 0.212, rx: -0.2, rz: 0.06 }, 0.01),
    rbox(0.122, 0.04, 0.03, tc.light, { x: 0.079, y: 0.235, z: 0.238, rx: -0.2, rz: 0.06 }, 0.008),
    torus(0.115, 0.042, tc.main, { y: 0.83, z: 0.06, rx: Math.PI / 2 - 0.25 }),
    // Things in little bottles.
    ...[[-0.15, C.orange], [-0.07, C.limeGreen]].map(([x, c]) => cyl(0.018, 0.03, 0.07, 8, c, { x, y: 0.5, z: 0.19 })),
    // A sharp old face with a proper nose.
    ...orcHead(0.945, 0.13, 1, ORC_SKIN, hair),
    cyl(0.006, 0.026, 0.12, 8, '#8aa84c', { y: 0.935, z: 0.275, rx: 1.95 }),
    sphere(0.011, '#4b6124', { x: 0.012, y: 0.952, z: 0.285 }, 6, 5),
    ...[-1, 1].flatMap((k) => [0, 1, 2].map((i) => sphere(0.044 - i * 0.006, hair, { x: k * (0.1 + i * 0.012), y: 0.93 - i * 0.075, z: 0.1 + i * 0.012, sy: 1.5 }, 8, 6))),
    // The hat: a floppy brim, a crown that has given up, a band and bulrushes.
    floppyBrim(0.27, darkMoss, { y: 1.03, z: 0.08, rx: -0.1 }),
    cyl(0.1, 0.148, 0.13, 18, darkMoss, { y: 1.09, z: 0.07, rx: -0.12 }),
    cyl(0.138, 0.152, 0.05, 18, tc.main, { y: 1.062, z: 0.074, rx: -0.12 }),
    cyl(0.06, 0.1, 0.12, 16, darkMoss, { x: 0.012, y: 1.195, z: 0.035, rx: -0.5, rz: -0.1 }),
    cyl(0.008, 0.061, 0.17, 14, darkMoss, { x: 0.05, y: 1.265, z: -0.055, rx: -1.15, rz: -0.4 }),
    ...[[-0.13, 0.35, 0.24], [-0.1, 0.12, 0.3], [-0.15, 0.6, 0.18]].flatMap(([x, rz, len]) => [
      cyl(0.006, 0.008, len, 5, C.limeGreen, { x: x - Math.sin(rz) * len * 0.5, y: 1.07 + Math.cos(rz) * len * 0.5, z: 0.06, rz }),
      cyl(0.02, 0.02, 0.085, 8, C.reddishBrown, { x: x - Math.sin(rz) * len, y: 1.07 + Math.cos(rz) * len, z: 0.06, rz }),
    ]),
    sphere(0.045, C.orange, { x: 0.13, y: 1.095, z: 0.13, sy: 0.6 }, 10, 6),
    cyl(0.015, 0.02, 0.05, 6, C.white, { x: 0.13, y: 1.07, z: 0.13 }),
  ]);
  const sleeve = { upper: robe, fore: moss, hand: ORC_SKIN, r: 0.056 };
  const arms = () => [...arm(0.28, sleeve), sphere(0.082, moss, { y: 0.01 }, 12, 8), ...ring(6, (a, i) => cyl(0.034, 0.003, 0.09, 5, i % 2 ? darkMoss : moss, { x: Math.sin(a) * 0.05, y: -0.225, z: Math.cos(a) * 0.05 + 0.012 }))];
  const { geos, x, y } = crookedStaff(-0.5, [[0.06, 0.3], [-0.1, 0.3], [0.12, 0.26], [-0.12, 0.2]], C.reddishBrown, 0.027);
  // Its top curls forward like a finger, and the flask hangs from the tip.
  geos.push(horn(x, y - 0.03, 0, 0.42, { rx: 0.35, bendX: 0.62, color: C.reddishBrown, thick: 0.062 }), horn(x, y - 0.04, 0, 0.2, { rx: -0.6, rz: 0.4, bend: 0.2, color: C.brown, thick: 0.09 }));
  geos.push(rbox(0.05, 0.17, 0.012, tc.main, { x: x + 0.04, y: y - 0.13, z: 0.025, rz: 0.2 }, 0.006), cyl(0.034, 0.034, 0.04, 8, tc.main, { x, y: y - 0.05 }));
  const net = '#3a2c1f';
  return {
    hip: [0.085, 0.24],
    shoulder: [0.215, 0.71],
    torso,
    leg: leg(0.24, { thigh: robe, shin: ORC_SKIN, boot: ORC_SKIN, r: 0.07 }),
    armL: merge(arms()),
    armR: merge(arms()),
    weapon: merge(geos),
    lamp: merge([
      cyl(0.006, 0.006, 0.09, 5, net, { y: -0.045 }),
      cyl(0.028, 0.034, 0.05, 10, C.tan, { y: -0.1 }),
      torus(0.036, 0.01, net, { y: -0.128, rx: Math.PI / 2 }),
      ...ring(4, (a) => torus(0.097, 0.007, net, { y: -0.215, ry: a / 2 }, Math.PI * 2)).slice(0, 2),
      torus(0.098, 0.008, net, { y: -0.215, rx: Math.PI / 2 }),
    ]),
    lampAt: [x, y + 0.24, 0.29],
    glow: merge([sphere(0.095, '#58e02a', { y: -0.215 }, 16, 10), cyl(0.03, 0.045, 0.05, 10, '#58e02a', { y: -0.128 }), ...[[0.4, -0.18, 0.026], [-0.5, -0.24, 0.02], [0.05, -0.27, 0.018]].map(([a, yy, r]) => sphere(r, '#d6ff8c', { x: Math.sin(a) * 0.08, y: yy, z: Math.cos(a) * 0.08 }, 8, 6))]),
    glowAt: [0, -0.215, 0],
    ember: { color: [0.25, 0.95, 0.1, 0.4], color1: [0.1, 0.6, 0.05, 0] },
    // Strips of hide and moss down the back.
    cape: merge([-0.15, -0.05, 0.05, 0.15].flatMap((px, i) => [rbox(0.1, 0.3 - (i % 2) * 0.05, 0.02, [moss, tc.main, darkMoss, moss][i], { x: px, y: -0.15, z: -0.03 }, 0.008), cyl(0.05, 0.004, 0.1, 5, [moss, tc.main, darkMoss, moss][i], { x: px, y: -0.34 + (i % 2) * 0.05, z: -0.03, sz: 0.3 })])),
    capeAt: [0, 0.72, -0.2],
    lean: 0.14,
    height: 1.28,
    radius: 0.32,
    style: 'cast',
    reach: 0.28,
    rest: 0,
  };
}

// ---- Bone Brawler -----------------------------------------------------------------------

const BONE = '#eee5cd';
const BONE_DARK = '#cfc3a2';
const SOCKET = '#241f1c';

/** A bone from (0, 0) down to (0, -h), with a knuckle at each end. */
const shank = (h, r, z = 0) => [cyl(r, r, h, 10, BONE, { y: -h / 2, z }), ...[0, -h].flatMap((y) => [-1, 1].map((k) => sphere(r * 1.5, BONE, { x: k * r * 0.8, y, z }, 8, 4)))];

/** The skull, big and rather pleased with itself, seen from the front at (0, y, z). */
function grin(y, z) {
  const at = (dx, dy, dz) => ({ x: dx, y: y + dy, z: z + dz });
  return [
    sphere(0.178, BONE, { ...at(0, 0, 0), sx: 1.06, sy: 0.94 }, 22, 13),
    rbox(0.23, 0.1, 0.2, BONE, at(0, -0.125, 0.045), 0.04),
    // One eye is bigger than the other, and they don't agree where to look.
    sphere(0.056, SOCKET, { ...at(-0.073, 0.005, 0.142), sz: 0.6 }, 12, 8),
    sphere(0.045, SOCKET, { ...at(0.074, 0.012, 0.15), sz: 0.6 }, 12, 8),
    sphere(0.02, '#ffffff', at(-0.06, 0.016, 0.172), 8, 6),
    sphere(0.017, '#ffffff', at(0.084, 0.0, 0.173), 8, 6),
    cyl(0.003, 0.022, 0.036, 3, SOCKET, { ...at(0, -0.052, 0.17), sz: 0.5 }),
    rbox(0.18, 0.062, 0.02, SOCKET, at(0, -0.122, 0.14), 0.008),
    ...[-0.064, -0.022, 0.022, 0.064].flatMap((x, i) => [i === 2 ? null : rbox(0.034, 0.026, 0.02, '#ffffff', at(x, -0.106, 0.146), 0.006), rbox(0.034, 0.024, 0.02, '#ffffff', at(x, -0.139, 0.146), 0.006)]),
  ].filter(Boolean);
}

/** A thigh bone far too big for whoever is holding it, along +Y. */
const boneClub = () => [cyl(0.036, 0.046, 0.52, 12, BONE, { y: 0.22 }), ...[-1, 1].flatMap((k) => [sphere(0.088, BONE, { x: k * 0.062, y: 0.52 }, 12, 8), sphere(0.05, BONE, { x: k * 0.034, y: -0.06 }, 10, 8)]), cyl(0.05, 0.05, 0.04, 12, BONE_DARK, { y: 0.4 }), cyl(0.043, 0.043, 0.1, 10, LEATHER, { y: 0.03 })];

function boneBrawler(tc) {
  const torso = merge([
    // Hips, a stack of vertebrae and three fat ribs round a dark chest.
    rbox(0.24, 0.085, 0.13, BONE, { y: 0.375 }, 0.035),
    ...[-1, 1].map((k) => sphere(0.062, BONE, { x: k * 0.1, y: 0.39, sz: 0.9 }, 12, 8)),
    ...[0.45, 0.505].map((y) => cyl(0.045, 0.045, 0.036, 10, BONE_DARK, { y })),
    sphere(0.125, SOCKET, { y: 0.63, sx: 1.12, sz: 0.8 }, 16, 10),
    ...[[0.555, 0.125], [0.63, 0.15], [0.705, 0.145]].map(([y, r]) => torus(r, 0.026, BONE, { y, rx: Math.PI / 2, sy: 0.78 })),
    rbox(0.05, 0.2, 0.035, BONE, { y: 0.635, z: 0.12 }, 0.014),
    cyl(0.032, 0.032, 0.42, 10, BONE, { y: 0.755, rz: Math.PI / 2 }),
    cyl(0.04, 0.045, 0.07, 10, BONE_DARK, { y: 0.79 }),
    ...grin(0.965, 0.03),
    // His only clothes: a headscarf and a bit of rag, both in team colour.
    part(new THREE.SphereGeometry(0.192, 22, 7, 0, Math.PI * 2, 0, 1.2), tc.main, { y: 0.972, z: 0.02, sx: 1.05, sy: 0.96, rx: -0.2 }),
    torus(0.183, 0.022, tc.light, { y: 1.03, z: 0.012, rx: Math.PI / 2 - 0.2, sx: 1.05 }),
    sphere(0.045, tc.main, { y: 0.98, z: -0.175 }, 10, 8),
    cyl(0.12, 0.13, 0.05, 16, tc.main, { y: 0.41, sz: 0.72 }),
    rbox(0.15, 0.2, 0.024, tc.main, { y: 0.31, z: 0.098, rx: -0.1 }, 0.01),
    rbox(0.13, 0.17, 0.024, tc.dark, { y: 0.31, z: -0.095, rx: 0.1 }, 0.01),
  ]);
  const limb = (h) => [...shank(h * 0.46, 0.03), ...shank(h * 0.46, 0.028, 0.006).map((g) => g.translate(0, -h * 0.52, 0))];
  const armBones = () => [sphere(0.06, BONE, {}, 10, 7), ...limb(0.29), sphere(0.058, BONE, { y: -0.3, z: 0.03 }, 10, 7), ...[-1, 0, 1].map((k) => sphere(0.024, BONE, { x: k * 0.032, y: -0.325, z: 0.07 }, 6, 5))];
  return {
    hip: [0.09, 0.36],
    shoulder: [0.235, 0.75],
    torso,
    leg: merge([...limb(0.32), rbox(0.105, 0.05, 0.19, BONE, { y: -0.335, z: 0.045 }, 0.02), ...[-1, 0, 1].map((k) => sphere(0.026, BONE, { x: k * 0.034, y: -0.337, z: 0.14 }, 6, 5))]),
    armL: merge(armBones()),
    armR: merge(armBones()),
    weapon: merge(boneClub()),
    // The loose ends of the headscarf.
    cape: merge([rbox(0.07, 0.2, 0.018, tc.main, { x: -0.035, y: -0.1, rz: -0.15 }, 0.008), rbox(0.06, 0.16, 0.018, tc.light, { x: 0.04, y: -0.08, rz: 0.25 }, 0.008)]),
    capeAt: [0, 0.97, -0.2],
    lean: 0.06,
    height: 1.16,
    radius: 0.3,
    style: 'swing',
    reach: 0.3,
    rest: 0.9,
  };
}

/** What a beaten brawler leaves behind. */
export function boneHeap(owner) {
  const tc = teamColors(owner);
  const lying = (x, z, ry, h = 0.26, y = 0.045) => merge(shank(h, 0.03)).translate(0, h / 2, 0).rotateZ(Math.PI / 2).rotateY(ry).translate(x, y, z);
  return merge([
    ...[[0.1, 0.16, 0.3], [-0.16, 0.12, 2.2], [0.2, -0.06, 1.3], [-0.12, -0.16, 0.7], [0.02, 0.03, 2.7]].map(([x, z, ry], i) => lying(x, z, ry, 0.24 + (i % 2) * 0.05, 0.045 + (i > 3 ? 0.07 : 0))),
    ...[[-0.02, 0.05, 0.5, 0.13], [0.06, -0.08, -0.7, 0.12]].map(([x, z, rx, r]) => torus(r, 0.024, BONE, { x, y: 0.1, z, rx: Math.PI / 2 + rx * 0.5, sy: 0.8 }, Math.PI * 1.5)),
    ...grin(0, 0).map((g) => g.rotateX(-0.45).rotateZ(0.22).rotateY(0.3).translate(-0.02, 0.27, 0)),
    part(new THREE.SphereGeometry(0.192, 20, 8, 0, Math.PI * 2, 0, 1.2), tc.main, { sx: 1.05, sy: 0.96, rx: -0.2 }).rotateX(-0.45).rotateZ(0.22).rotateY(0.3).translate(-0.02, 0.277, -0.004),
    merge(boneClub()).translate(0, -0.22, 0).rotateZ(1.5).rotateY(-0.5).translate(0.12, 0.09, 0.24),
    rbox(0.2, 0.02, 0.16, tc.main, { x: 0.22, y: 0.03, z: 0.1, ry: 0.6 }, 0.008),
  ]);
}

// ---- the figure ------------------------------------------------------------------------------

const CASTERS = { human: lamplighter, orc: bogWitch };
export const isMagic = (type) => type === 'caster' || type === 'bones';

const cache = new Map();
export function magicModel(faction, type, owner) {
  const key = `${type === 'bones' ? 'any' : faction}:${type}:${owner}`;
  if (!cache.has(key)) cache.set(key, (type === 'bones' ? boneBrawler : CASTERS[faction])(teamColors(owner)));
  return cache.get(key);
}

/**
 * Joins hinged parts ([geometry, x, y, z] each, where the hinge stands at rest)
 * into one skinned geometry. Every part follows the bone of the same number.
 */
function skin(parts) {
  const geos = parts.map(([geo, ...at], bone) => {
    const g = geo.clone().translate(...at);
    const n = g.attributes.position.count;
    const index = new Uint16Array(n * 4);
    const weight = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      index[i * 4] = bone;
      weight[i * 4] = 1;
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
    return g;
  });
  return { geometry: merge(geos), inverses: parts.map(([, x, y, z]) => new THREE.Matrix4().makeTranslation(-x, -y, -z)) };
}

export class MagicFigure extends HeroFigure {
  constructor(layer, key, u, faction) {
    super(layer, key, u, faction, magicModel(faction, u.type, u.owner));
  }

  build(layer, m) {
    const [sx, sy] = m.shoulder;
    const hand = [sx, sy - m.reach, 0.03];
    // Where each hinge stands when the figure is at rest.
    const lampAt = m.lamp && hand.map((v, i) => v + m.lampAt[i]);
    const parts = [
      [m.torso, 0, 0, 0],
      [m.leg, -m.hip[0], m.hip[1], 0],
      [m.leg, m.hip[0], m.hip[1], 0],
      [m.armL, -sx, sy, 0],
      [m.armR, sx, sy, 0],
      [m.cape, ...m.capeAt],
      [m.weapon, ...hand],
      ...(m.lamp ? [[m.lamp, ...lampAt]] : []),
    ];
    m.skin ??= skin(parts);
    const bones = parts.map(([, ...at]) => {
      const b = new THREE.Bone();
      b.position.set(...at);
      return b;
    });
    const [body, legL, legR, armL, armR, cape, weapon, lamp] = bones;
    body.add(legL, legR, armL, armR, cape);
    armR.add(weapon);
    weapon.position.set(0, -m.reach, 0.03);
    if (lamp) {
      weapon.add(lamp);
      lamp.position.set(...m.lampAt);
      lamp.add(new THREE.Mesh(m.glow, layer.glowMat));
    }
    Object.assign(this, { body, legs: [legL, legR], armL, armR, cape, weapon, lamp });
    this.mesh = new THREE.SkinnedMesh(m.skin.geometry, layer.mat);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    // Room for every pose, so nothing has to be measured as the bones move.
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.7, 0), 1.3);
    this.root.add(body, this.mesh);
    this.mesh.bind(new THREE.Skeleton(bones, m.skin.inverses), new THREE.Matrix4());
  }

  update(u, dt, clock, bits) {
    super.update(u, dt, clock, bits);
    // Everything these wear on their backs is heavier than a hero's cape.
    this.cape.rotation.x *= 0.5;
    if (!this.lamp) return;
    // The lamp hangs straight down, more or less, however the staff is held.
    const tilt = this.body.rotation.x + this.armR.rotation.x + this.weapon.rotation.x;
    const wild = u.moving ? 0.22 : 0.06 + this.swing * 0.5;
    this.lamp.rotation.x = -tilt + Math.sin(clock * (u.moving ? 7 : 2.2) + u.id) * wild;
    this.lamp.rotation.z = Math.cos(clock * 1.9 + u.id) * 0.07;
  }

  dispose() {
    super.dispose();
    this.mesh.skeleton.dispose();
  }
}
