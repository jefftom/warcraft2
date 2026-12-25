// The four campaign heroes, built from round toy parts like the other figures
// but a head taller, each with a cloak or coat that swings behind. They face
// +Z and stand on y = 0. A model lists its hinged parts; HeroFigure moves them.

import * as THREE from 'three';
import { teamColors } from '../../../src/three/palette.js';
import { BRICK_COLORS as C, cyl, merge, part, rbox, sphere, stud, torus } from './kit.js';
import { ORC_SKIN, SKIN, horn, sail } from './shipkit.js';

const STEEL = '#aeb4ba';
const STEEL_DARK = '#7c8288';
const COAT = '#243049';
const LEATHER = '#6a4129';
const DARK_LEATHER = '#4a2c1c';
const BRASS = '#d9a32b';
const ORC_DARK = '#56712c';

export function eyes(y, z, dx, color = C.black, r = 0.015) {
  return [-1, 1].map((k) => sphere(r, color, { x: k * dx, y, z, sz: 0.6 }, 8, 6));
}

/** A leg hanging from its hip at the origin: `h` long with a chunky boot. */
export function leg(h, { thigh, shin, boot, knee, r = 0.085 }) {
  const out = [
    cyl(r, r * 0.9, h * 0.5, 14, thigh, { y: -h * 0.25 }),
    cyl(r * 0.92, r * 1.02, h * 0.42, 14, shin, { y: -h * 0.66 }),
    rbox(r * 2.1, h * 0.17, r * 3.1, boot, { y: -h + h * 0.085, z: r * 0.5 }, 0.025),
  ];
  if (knee) out.push(sphere(r * 0.85, knee, { y: -h * 0.47, z: r * 0.45, sz: 0.7 }, 12, 8));
  return merge(out);
}

/** An arm hanging from its shoulder at the origin; the fist is at (0, -h, 0.03). */
export function arm(h, { upper, fore, hand, cuff, r = 0.062 }) {
  const out = [
    cyl(r, r * 0.9, h * 0.52, 12, upper, { y: -h * 0.27 }),
    cyl(r * 0.95, r * 1.08, h * 0.42, 12, fore, { y: -h * 0.68, z: 0.012, rx: -0.08 }),
    sphere(r * 1.12, hand, { y: -h, z: 0.03 }, 12, 8),
  ];
  if (cuff) out.push(torus(r * 1.02, 0.014, cuff, { y: -h * 0.86, z: 0.02, rx: Math.PI / 2 }));
  return out;
}

const pauldron = (side, color, rim, r = 0.115) => [
  sphere(r, color, { x: side * 0.012, y: 0.035, sy: 0.82, sx: 1.08 }, 16, 10),
  torus(r * 0.98, 0.014, rim, { x: side * 0.012, y: 0.0, rx: Math.PI / 2 }),
  stud(color, side * 0.02, 0.115, 0, 10),
];

// ---- Edmund Thorne -------------------------------------------------------------

function thorne(tc) {
  const hair = '#5e4a3c';
  const grey = '#b9b4ad';
  const torso = merge([
    // Breastplate, belt and a skirt of steel lames.
    sphere(0.205, STEEL, { y: 0.83, sx: 1.12, sy: 1.02, sz: 0.8 }, 22, 14),
    cyl(0.17, 0.2, 0.1, 18, STEEL_DARK, { y: 0.65, sz: 0.82 }),
    cyl(0.185, 0.185, 0.06, 18, LEATHER, { y: 0.6, sz: 0.84 }),
    cyl(0.185, 0.26, 0.17, 18, STEEL, { y: 0.5, sz: 0.86 }),
    torus(0.256, 0.014, BRASS, { y: 0.42, rx: Math.PI / 2, sy: 0.86 }),
    rbox(0.09, 0.07, 0.04, BRASS, { y: 0.6, z: 0.155 }, 0.01),
    // Tabard in team colour with a white wave.
    rbox(0.2, 0.3, 0.03, tc.main, { y: 0.82, z: 0.163, rx: -0.04 }, 0.01),
    rbox(0.17, 0.26, 0.03, tc.main, { y: 0.45, z: 0.225, rx: -0.2 }, 0.01),
    ...[-0.05, 0, 0.05].map((x) => torus(0.025, 0.009, C.white, { x, y: 0.84, z: 0.18 }, Math.PI)),
    rbox(0.15, 0.018, 0.012, C.white, { y: 0.79, z: 0.182 }, 0.004),
    // Gorget, head, cropped brown hair and a short beard with grey in it.
    cyl(0.1, 0.14, 0.07, 16, STEEL_DARK, { y: 1.02 }),
    sphere(0.118, SKIN, { y: 1.165, sx: 1.02, sy: 1.04 }, 20, 14),
    sphere(0.122, hair, { y: 1.203, z: -0.024, sy: 0.88, sx: 1.02 }, 20, 12),
    ...[-1, 1].map((k) => sphere(0.034, grey, { x: k * 0.106, y: 1.175, z: 0.0, sy: 1.2 }, 10, 8)),
    sphere(0.1, hair, { y: 1.103, z: 0.03, sx: 1.14, sy: 0.62, sz: 0.98 }, 18, 12),
    sphere(0.045, grey, { y: 1.083, z: 0.105, sx: 0.95, sy: 0.8, sz: 0.6 }, 12, 8),
    ...[-1, 1].map((k) => sphere(0.03, hair, { x: k * 0.024, y: 1.127, z: 0.115, sx: 1.25, sy: 0.5, sz: 0.6 }, 10, 8)),
    ...eyes(1.17, 0.105, 0.042),
    ...[-1, 1].map((k) => rbox(0.054, 0.018, 0.014, '#3b2e26', { x: k * 0.043, y: 1.2, z: 0.112, rz: k * 0.12 }, 0.003)),
    sphere(0.02, '#d99a72', { y: 1.145, z: 0.118 }, 8, 6),
    rbox(0.044, 0.01, 0.012, '#8e4d3a', { y: 1.108, z: 0.124 }, 0.003),
    torus(0.121, 0.011, BRASS, { y: 1.225, rx: Math.PI / 2 - 0.12 }),
    sphere(0.02, tc.main, { y: 1.24, z: 0.125 }, 8, 6),
  ]);
  const plate = { upper: STEEL_DARK, fore: STEEL, hand: STEEL_DARK, cuff: BRASS };
  const shield = [
    cyl(0.21, 0.21, 0.03, 24, tc.main, { rx: Math.PI / 2 }),
    torus(0.205, 0.02, STEEL, {}),
    ...[-0.1, 0, 0.1].map((x) => torus(0.05, 0.015, C.white, { x, y: 0.0, z: 0.02 }, Math.PI)),
    rbox(0.3, 0.03, 0.02, C.white, { y: -0.055, z: 0.018 }, 0.006),
    sphere(0.035, BRASS, { y: 0.1, z: 0.022, sz: 0.6 }, 10, 8),
    ...[0, 1, 2, 3, 4, 5].map((i) => sphere(0.014, BRASS, { x: Math.cos(i * 1.047) * 0.205, y: Math.sin(i * 1.047) * 0.205, z: 0.02 }, 6, 5)),
  ];
  const held = merge(shield).rotateY(-0.5).translate(-0.06, -0.24, 0.11);
  const cape = [tc.main, tc.main, tc.main, tc.main, tc.light];
  return {
    hip: [0.105, 0.47],
    shoulder: [0.27, 0.95],
    torso,
    leg: leg(0.47, { thigh: STEEL_DARK, shin: STEEL, boot: STEEL_DARK, knee: BRASS, r: 0.088 }),
    armL: merge([...arm(0.34, plate), ...pauldron(-1, STEEL, BRASS), held]),
    armR: merge([...arm(0.34, plate), ...pauldron(1, STEEL, BRASS)]),
    weapon: merge([
      rbox(0.05, 0.66, 0.018, '#dfe4e8', { y: 0.42 }, 0.006),
      rbox(0.018, 0.6, 0.024, STEEL, { y: 0.4 }, 0.004),
      cyl(0.002, 0.026, 0.07, 4, '#dfe4e8', { y: 0.78, sz: 0.4 }),
      rbox(0.2, 0.034, 0.04, BRASS, { y: 0.08 }, 0.01),
      cyl(0.018, 0.018, 0.13, 8, DARK_LEATHER, { y: 0 }),
      sphere(0.03, BRASS, { y: -0.08 }, 8, 6),
    ]),
    cape: sail(0.5, 0.9, cape, { belly: -0.13, taper: 0.72, yard: null }),
    capeAt: [0, 1.0, -0.13],
    lean: 0,
    height: 1.42,
    style: 'swing',
    reach: 0.34, // shoulder to fist
    rest: 1.05,
  };
}

// ---- Wren Halloway --------------------------------------------------------------

/** A three-cornered hat: a brim folded up along three sides around a low crown. */
function tricorn(y, tc) {
  const R = 0.2;
  const corner = (i, r = R) => [Math.sin((i * Math.PI * 2) / 3) * r, Math.cos((i * Math.PI * 2) / 3) * r];
  const shape = new THREE.Shape();
  shape.moveTo(...corner(0));
  for (let i = 1; i <= 3; i++) {
    const [mx, mz] = corner(i - 0.5, R * 0.62);
    shape.quadraticCurveTo(mx, mz, ...corner(i));
  }
  const brim = new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: false, curveSegments: 5 });
  brim.rotateX(Math.PI / 2);
  const out = [part(brim, '#1c2436', { y: y + 0.02 }), sphere(0.105, '#1c2436', { y: y + 0.03, sy: 0.75 }, 16, 10)];
  for (let i = 0; i < 3; i++) {
    const a = ((i + 0.5) * Math.PI * 2) / 3;
    const [x, z] = [Math.sin(a) * 0.115, Math.cos(a) * 0.115];
    out.push(rbox(0.25, 0.085, 0.018, '#1c2436', { x, y: y + 0.05, z, ry: a, rx: 0 }, 0.008), rbox(0.25, 0.016, 0.024, BRASS, { x, y: y + 0.092, z, ry: a }, 0.005));
  }
  // A feather in team colour.
  out.push(rbox(0.018, 0.07, 0.24, tc.main, { x: 0.1, y: y + 0.14, z: -0.06, rx: 0.55, rz: -0.2 }, 0.008), rbox(0.02, 0.03, 0.2, tc.light, { x: 0.1, y: y + 0.15, z: -0.07, rx: 0.55, rz: -0.2 }, 0.006));
  return out;
}

function wren(tc) {
  const hair = '#7a3b1e';
  const flap = (side) => [
    // The coat's skirts, open in front to show the lining.
    rbox(0.13, 0.4, 0.05, COAT, { x: side * 0.115, y: 0.42, z: 0.07, rz: side * 0.12, ry: side * 0.75 }, 0.014),
    rbox(0.11, 0.38, 0.03, tc.main, { x: side * 0.078, y: 0.42, z: 0.075, rz: side * 0.12, ry: side * 0.9 }, 0.01),
  ];
  const pistol = (x, y, z, rz) => merge([cyl(0.014, 0.014, 0.12, 8, STEEL_DARK, { x, y, z, rz }), rbox(0.03, 0.06, 0.03, LEATHER, { x, y: y + 0.07, z, rz: rz + 0.5 }, 0.008)]);
  const torso = merge([
    cyl(0.115, 0.13, 0.34, 18, COAT, { y: 0.79, sz: 0.8 }),
    sphere(0.128, COAT, { y: 0.94, sx: 1.12, sy: 0.7, sz: 0.82 }, 18, 10),
    rbox(0.1, 0.3, 0.03, C.white, { y: 0.82, z: 0.1, rx: -0.03 }, 0.01),
    ...[-1, 1].map((k) => rbox(0.05, 0.28, 0.035, tc.main, { x: k * 0.062, y: 0.84, z: 0.108, rz: k * 0.18 }, 0.01)),
    ...[0.74, 0.8, 0.86].map((y) => sphere(0.011, BRASS, { y, z: 0.12 }, 6, 5)),
    cyl(0.14, 0.14, 0.055, 18, LEATHER, { y: 0.63, sz: 0.84 }),
    rbox(0.07, 0.06, 0.03, BRASS, { y: 0.63, z: 0.12 }, 0.008),
    rbox(0.05, 0.46, 0.02, LEATHER, { y: 0.8, z: 0.118, rz: 0.72 }, 0.006),
    pistol(-0.06, 0.75, 0.145, 0.72),
    pistol(0.02, 0.86, 0.14, 0.72),
    cyl(0.125, 0.2, 0.3, 18, COAT, { y: 0.47, z: -0.03, sz: 0.8 }),
    ...flap(-1),
    ...flap(1),
    // Spyglass on the belt.
    cyl(0.022, 0.026, 0.15, 10, BRASS, { x: 0.165, y: 0.57, z: 0.04, rz: 0.15 }),
    cyl(0.03, 0.03, 0.02, 10, LEATHER, { x: 0.158, y: 0.62, z: 0.04, rz: 0.15 }),
    // Collar, scarf, head and a ponytail.
    cyl(0.075, 0.12, 0.08, 16, COAT, { y: 1.02 }),
    torus(0.07, 0.026, tc.main, { y: 1.045, rx: Math.PI / 2 }),
    sphere(0.105, SKIN, { y: 1.155, sx: 0.94, sy: 1.08 }, 20, 14),
    sphere(0.112, hair, { y: 1.18, z: -0.025, sx: 1.0 }, 18, 12),
    ...[-1, 1].map((k) => sphere(0.032, hair, { x: k * 0.092, y: 1.12, z: 0.02, sy: 1.7 }, 10, 8)),
    sphere(0.05, hair, { y: 1.12, z: -0.13, sy: 1.2 }, 10, 8),
    sphere(0.042, hair, { y: 1.03, z: -0.15, sy: 1.6 }, 10, 8),
    torus(0.034, 0.012, tc.main, { y: 1.08, z: -0.145, rx: Math.PI / 2 }),
    ...eyes(1.155, 0.097, 0.038),
    sphere(0.015, '#d99a72', { y: 1.135, z: 0.108 }, 8, 6),
    torus(0.028, 0.007, '#a8624a', { y: 1.115, z: 0.09, rz: Math.PI * 1.1 }, Math.PI * 0.8),
    ...tricorn(1.225, tc),
  ]);
  const sleeve = { upper: COAT, fore: COAT, hand: SKIN, cuff: tc.main, r: 0.052 };
  return {
    hip: [0.07, 0.5],
    shoulder: [0.18, 0.955],
    torso,
    leg: leg(0.5, { thigh: C.white, shin: DARK_LEATHER, boot: DARK_LEATHER, r: 0.066 }),
    armL: merge([...arm(0.31, sleeve), sphere(0.068, COAT, { y: 0.01 }, 12, 8), rbox(0.1, 0.02, 0.1, BRASS, { y: 0.06, x: -0.012 }, 0.008)]),
    armR: merge([...arm(0.31, sleeve), sphere(0.068, COAT, { y: 0.01 }, 12, 8), rbox(0.1, 0.02, 0.1, BRASS, { y: 0.06, x: 0.012 }, 0.008)]),
    // A long musket along +Y, held near the lock.
    weapon: merge([
      rbox(0.05, 0.22, 0.08, C.reddishBrown, { y: -0.12, z: -0.03, rx: -0.22 }, 0.014),
      rbox(0.04, 0.5, 0.045, C.reddishBrown, { y: 0.2 }, 0.012),
      cyl(0.017, 0.02, 0.86, 10, STEEL_DARK, { y: 0.42, z: 0.022 }),
      ...[0.18, 0.4].map((y) => cyl(0.03, 0.03, 0.022, 10, BRASS, { y, z: 0.01 })),
      cyl(0.026, 0.02, 0.05, 10, BRASS, { y: 0.84, z: 0.022 }),
      rbox(0.03, 0.05, 0.05, STEEL, { x: 0.03, y: 0.02, z: 0.03 }, 0.006),
    ]),
    // The coat tails.
    cape: merge([sail(0.34, 0.5, [COAT, COAT, tc.main], { belly: -0.07, taper: 0.7, yard: null })]),
    capeAt: [0, 0.68, -0.1],
    lean: 0,
    height: 1.4,
    style: 'shoot',
    reach: 0.31,
    rest: -0.75,
  };
}

// ---- Gorra Splitoak ------------------------------------------------------------------

export function orcHead(y, z, k, skin, dark) {
  const p = (dx, dy, dz) => ({ x: dx * k, y: y + dy * k, z: z + dz * k });
  return [
    sphere(0.112 * k, skin, { ...p(0, 0, 0), sx: 1.02 }, 20, 12),
    sphere(0.085 * k, skin, { ...p(0, -0.055, 0.045), sx: 1.2, sy: 0.72 }, 16, 10),
    ...[-1, 1].flatMap((s) => [
      sphere(0.017 * k, '#e8c22c', { ...p(s * 0.042, 0.008, 0.103), sz: 0.6 }, 8, 6),
      sphere(0.008 * k, C.black, p(s * 0.042, 0.008, 0.114), 6, 5),
      cyl(0.002, 0.018 * k, 0.075 * k, 8, C.bone, p(s * 0.052, -0.035, 0.118)),
      cyl(0.003, 0.032 * k, 0.13 * k, 8, skin, { ...p(s * 0.135, 0.02, 0), rz: -s * 1.15, sz: 0.5 }),
      rbox(0.06 * k, 0.018 * k, 0.03 * k, dark, { ...p(s * 0.042, 0.04, 0.1), rz: s * 0.25 }, 0.006),
    ]),
    rbox(0.07 * k, 0.01 * k, 0.012 * k, C.black, p(0, -0.072, 0.123), 0.003),
  ];
}

function gorra(tc) {
  const hair = '#8a3a1c';
  const torso = merge([
    cyl(0.15, 0.165, 0.2, 18, ORC_SKIN, { y: 0.72, sz: 0.82 }),
    sphere(0.2, ORC_SKIN, { y: 0.93, sx: 1.15, sy: 0.9, sz: 0.82 }, 22, 14),
    // A leather harness, an iron belt and a sash across the chest.
    sphere(0.2, DARK_LEATHER, { y: 0.915, z: 0.012, sx: 1.02, sy: 0.62, sz: 0.84 }, 20, 10),
    cyl(0.175, 0.18, 0.07, 18, DARK_LEATHER, { y: 0.62, sz: 0.86 }),
    cyl(0.06, 0.06, 0.03, 14, STEEL_DARK, { y: 0.62, z: 0.155, rx: Math.PI / 2 }),
    rbox(0.1, 0.56, 0.02, tc.main, { y: 0.88, z: 0.168, rz: -0.72 }, 0.008),
    rbox(0.03, 0.56, 0.026, tc.light, { y: 0.88, z: 0.168, rz: -0.72 }, 0.006),
    rbox(0.1, 0.5, 0.02, tc.main, { y: 0.9, z: -0.165, rz: 0.72 }, 0.008),
    // Fur kilt with the sash's end hanging over it.
    cyl(0.18, 0.25, 0.22, 16, C.darkTan, { y: 0.49, sz: 0.86 }),
    ...Array.from({ length: 11 }, (_, i) => cyl(0.045, 0.004, 0.1, 6, i % 2 ? C.brown : C.darkTan, { x: Math.sin(i * 0.571) * 0.225, y: 0.36, z: Math.cos(i * 0.571) * 0.195 })),
    rbox(0.13, 0.34, 0.03, tc.main, { y: 0.44, z: 0.215, rx: -0.12 }, 0.01),
    rbox(0.13, 0.04, 0.034, tc.light, { y: 0.3, z: 0.232, rx: -0.12 }, 0.008),
    // Head and swept-back hair.
    cyl(0.085, 0.11, 0.09, 14, ORC_SKIN, { y: 1.09 }),
    ...orcHead(1.225, 0.03, 1, ORC_SKIN, ORC_DARK),
    sphere(0.118, hair, { y: 1.262, z: -0.018, sy: 0.82 }, 18, 12),
    sphere(0.06, hair, { y: 1.35, z: -0.03, sx: 0.7, sz: 1.5 }, 12, 8),
    ...[-1, 1].map((k) => torus(0.02, 0.006, BRASS, { x: k * 0.17, y: 1.2, z: 0.03, ry: 1.2 })),
  ]);
  // The split wooden pauldron: two halves of a log, an iron band round each.
  const oak = [];
  for (const [dz, rz] of [[-0.075, 0.12], [0.075, -0.06]]) {
    oak.push(
      cyl(0.17, 0.19, 0.12, 16, C.reddishBrown, { x: -0.03, y: 0.06, z: dz, rx: Math.PI / 2, rz, sy: 1 }),
      cyl(0.15, 0.15, 0.13, 16, C.tan, { x: -0.03, y: 0.06, z: dz, rx: Math.PI / 2, rz }),
      cyl(0.195, 0.195, 0.028, 16, STEEL_DARK, { x: -0.03, y: 0.06, z: dz, rx: Math.PI / 2, rz }),
      cyl(0.003, 0.03, 0.12, 8, C.bone, { x: -0.1, y: 0.25, z: dz, rz: 0.35 }),
    );
  }
  const skin = { upper: ORC_SKIN, fore: LEATHER, hand: ORC_SKIN, cuff: STEEL_DARK, r: 0.07 };
  const blade = new THREE.Shape([[0.0, 0.1], [0.12, 0.2], [0.25, 0.17], [0.29, 0], [0.25, -0.19], [0.12, -0.22], [0.0, -0.09]].map(([x, y]) => new THREE.Vector2(x, y)));
  const axe = new THREE.ExtrudeGeometry(blade, { depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }).translate(0.02, 0, -0.015);
  const braid = [];
  for (let i = 0; i < 7; i++) braid.push(sphere(0.048 - i * 0.003, hair, { y: -0.03 - i * 0.068, z: -0.01 + (i % 2) * 0.008, sx: 1 + (i % 2) * 0.2 }, 10, 8));
  braid.push(cyl(0.034, 0.034, 0.04, 10, BRASS, { y: -0.5 }), cyl(0.03, 0.004, 0.09, 8, hair, { y: -0.56 }));
  return {
    hip: [0.1, 0.5],
    shoulder: [0.28, 1.0],
    torso,
    leg: leg(0.5, { thigh: ORC_SKIN, shin: LEATHER, boot: DARK_LEATHER, knee: STEEL_DARK, r: 0.09 }),
    armL: merge([...arm(0.38, skin), sphere(0.095, ORC_SKIN, { y: 0.01 }, 14, 10), ...oak]),
    armR: merge([...arm(0.38, skin), sphere(0.095, ORC_SKIN, { y: 0.01 }, 14, 10), torus(0.075, 0.018, tc.main, { y: -0.08, rx: Math.PI / 2 })]),
    // The great axe, haft along +Y with its bit forward (+Z).
    weapon: merge([
      cyl(0.024, 0.028, 1.08, 10, C.reddishBrown, { y: 0.24 }),
      part(axe, '#ccd2d6', { y: 0.62, ry: -Math.PI / 2 }),
      rbox(0.075, 0.2, 0.1, STEEL_DARK, { y: 0.62 }, 0.014),
      cyl(0.003, 0.045, 0.17, 8, STEEL, { y: 0.62, z: -0.12, rx: -Math.PI / 2 }),
      ...[0.42, 0.36].map((y) => cyl(0.034, 0.034, 0.03, 10, tc.main, { y })),
      cyl(0.03, 0.036, 0.06, 10, STEEL_DARK, { y: -0.3 }),
    ]),
    cape: merge(braid),
    capeAt: [0, 1.25, -0.13],
    lean: 0.05,
    height: 1.52,
    style: 'chop',
    reach: 0.38,
    rest: 0.95,
  };
}

// ---- Old Mog -----------------------------------------------------------------------------

function mog(tc) {
  const beard = '#dcd8cc';
  const hood = '#4b4238';
  const torso = merge([
    // A heap of an old orc: robe, hunched back, shawl.
    cyl(0.17, 0.25, 0.36, 18, C.brown, { y: 0.4, sz: 0.9 }),
    sphere(0.2, C.brown, { y: 0.68, z: -0.03, sx: 1.12, sy: 0.95, sz: 0.95 }, 20, 12),
    sphere(0.17, hood, { y: 0.88, z: -0.05, sx: 1.25, sy: 0.7 }, 18, 10),
    cyl(0.12, 0.27, 0.16, 18, tc.main, { y: 0.88, z: 0.0, sz: 0.88, rx: 0.12 }),
    cyl(0.262, 0.276, 0.03, 18, tc.light, { y: 0.805, z: -0.008, sz: 0.88, rx: 0.12 }),
    cyl(0.19, 0.19, 0.04, 16, DARK_LEATHER, { y: 0.56, sz: 0.92 }),
    // Pouches and little bottles on the belt.
    ...[[-0.17, C.transBlue], [0.15, C.limeGreen], [0.2, C.orange]].map(([x, c]) => cyl(0.022, 0.03, 0.07, 8, c, { x, y: 0.52, z: 0.12 })),
    // Head pushed forward under a deep hood hung with feathers.
    ...orcHead(1.0, 0.16, 1.02, ORC_DARK, beard),
    sphere(0.15, hood, { y: 1.045, z: 0.065, sy: 1.02, sz: 1.05 }, 20, 12),
    torus(0.135, 0.026, C.darkTan, { y: 1.035, z: 0.145, rx: -0.25 }, Math.PI * 1.1),
    cyl(0.01, 0.09, 0.2, 12, hood, { y: 1.12, z: -0.09, rx: -1.0 }),
    ...[-1, 0, 1].map((k) => rbox(0.05, 0.2, 0.014, k ? C.white : tc.main, { x: k * 0.07, y: 1.24, z: 0.0, rz: -k * 0.45, rx: -0.45 }, 0.007)),
    // The beard: tier upon tier, down to the belt.
    sphere(0.11, beard, { y: 0.9, z: 0.21, sx: 1.25, sy: 0.8, sz: 0.6 }, 16, 10),
    sphere(0.12, beard, { y: 0.79, z: 0.2, sx: 1.15, sy: 1.0, sz: 0.55 }, 16, 10),
    sphere(0.09, '#c9c4b6', { y: 0.67, z: 0.2, sx: 1.1, sy: 1.1, sz: 0.55 }, 14, 10),
    cyl(0.065, 0.006, 0.2, 12, beard, { y: 0.53, z: 0.2, sz: 0.6 }),
    ...[-1, 1].map((k) => sphere(0.042, beard, { x: k * 0.06, y: 0.955, z: 0.268, sx: 1.6, sy: 0.6, rz: -k * 0.35 }, 10, 8)),
    ...[-0.09, 0.09].map((x) => torus(0.024, 0.01, BRASS, { x, y: 0.74, z: 0.255, rx: Math.PI / 2 })),
  ]);
  const cloak = [];
  // Rows of feathers, overlapping like tiles.
  for (let r = 0; r < 5; r++) {
    const n = 5 + r;
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1;
      const w = 0.2 + r * 0.035;
      const c = [C.darkGrey, C.lightGrey, C.white, '#3c4654'][(i * 3 + r * 5) % 4];
      cloak.push(rbox(0.086, 0.2, 0.02, r === 0 ? tc.main : c, { x: u * w, y: -0.08 - r * 0.135, z: -0.1 * (1 - u * u) - r * 0.012, ry: -u * 0.55, rx: 0.12 }, 0.01));
    }
  }
  const robe = { upper: C.brown, fore: C.brown, hand: ORC_DARK, cuff: C.darkTan, r: 0.06 };
  const staff = [];
  let px = 0;
  let py = -0.62;
  for (const [lean, len] of [[0.05, 0.34], [-0.12, 0.3], [0.14, 0.28], [-0.3, 0.2], [0.5, 0.14]]) {
    staff.push(cyl(0.022, 0.026, len + 0.02, 8, C.reddishBrown, { x: px + (Math.sin(lean) * len) / 2, y: py + (Math.cos(lean) * len) / 2, rz: -lean }));
    px += Math.sin(lean) * len;
    py += Math.cos(lean) * len;
  }
  const top = [px, py + 0.09, 0];
  for (const a of [0.4, 2.5, 4.6]) staff.push(horn(px, py - 0.02, 0, 0.24, { rx: Math.cos(a) * 0.75, rz: Math.sin(a) * 0.75, bend: -Math.sin(a) * 0.42, bendX: -Math.cos(a) * 0.42, color: C.reddishBrown, thick: 0.09 }));
  staff.push(cyl(0.022, 0.03, 0.05, 10, C.tan, { x: px, y: py + 0.2 }), rbox(0.05, 0.16, 0.012, tc.main, { x: px + 0.05, y: py - 0.12, z: 0.02, rz: 0.2 }, 0.006), rbox(0.04, 0.13, 0.012, C.white, { x: px - 0.04, y: py - 0.12, z: 0.02, rz: -0.25 }, 0.006));
  return {
    hip: [0.09, 0.3],
    shoulder: [0.23, 0.8],
    torso,
    leg: leg(0.3, { thigh: C.brown, shin: C.darkTan, boot: ORC_DARK, r: 0.078 }),
    armL: merge([...arm(0.3, robe), sphere(0.08, C.brown, { y: 0 }, 12, 8)]),
    armR: merge([...arm(0.3, robe), sphere(0.08, C.brown, { y: 0 }, 12, 8)]),
    weapon: merge(staff),
    glow: merge([sphere(0.082, '#4fc3ff', { x: top[0], y: top[1] }, 16, 10), cyl(0.028, 0.034, 0.05, 10, '#bfeaff', { x: top[0], y: top[1] + 0.08 })]),
    glowAt: top,
    cape: merge(cloak),
    capeAt: [0, 0.9, -0.13],
    lean: 0.1,
    height: 1.35,
    style: 'cast',
    reach: 0.3,
    rest: 0,
  };
}

const HEROES = { human: { champion: thorne, captain: wren }, orc: { champion: gorra, captain: mog } };
export const isHero = (type) => type in HEROES.human;

const cache = new Map();
export function heroModel(faction, type, owner) {
  const key = `${faction}:${type}:${owner}`;
  if (!cache.has(key)) cache.set(key, HEROES[faction][type](teamColors(owner)));
  return cache.get(key);
}

const SWING = 0.46; // seconds a blow or shot takes

const EMBER = { color: [0.15, 0.6, 1, 0.5], color1: [0.1, 0.3, 1, 0] };

export class HeroFigure {
  constructor(layer, key, u, faction, model = heroModel(faction, u.type, u.owner)) {
    this.key = key;
    this.type = u.type;
    this.model = model;
    this.root = new THREE.Group();
    this.build(layer, model);
    this.armL.rotation.z = -0.14;
    this.armR.rotation.z = 0.14;
    this.swing = 0;
    this.lastAttack = 0;
    this.sway = 0;
    this.yaw = Math.atan2(u.dirX || 0, u.dirY || 1);
  }

  /** Hangs the model's parts from hinges that `update` turns. */
  build(layer, m) {
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.body.add(layer.solid(m.torso));
    const hinge = (geo, x, y, z = 0) => {
      const h = new THREE.Group();
      h.position.set(x, y, z);
      if (geo) h.add(layer.solid(geo));
      this.body.add(h);
      return h;
    };
    this.legs = [-1, 1].map((k) => hinge(m.leg, k * m.hip[0], m.hip[1]));
    this.armL = hinge(m.armL, -m.shoulder[0], m.shoulder[1]);
    this.armR = hinge(m.armR, m.shoulder[0], m.shoulder[1]);
    this.cape = hinge(m.cape, ...m.capeAt);
    this.weapon = new THREE.Group();
    this.weapon.add(layer.solid(m.weapon));
    this.weapon.position.set(0, -m.reach, 0.03);
    this.armR.add(this.weapon);
    if (m.glow) {
      const g = new THREE.Mesh(m.glow, layer.glowMat);
      this.weapon.add(g);
    }
  }

  update(u, dt, clock, bits) {
    const m = this.model;
    const fired = u.attackAnim > this.lastAttack + 0.01;
    this.lastAttack = u.attackAnim || 0;
    this.swing = fired ? 1 : Math.max(0, this.swing - dt / SWING);
    const k = 1 - this.swing;
    const busy = this.swing > 0;
    const walking = u.moving;
    const ph = u.walkAnim * Math.PI * 2 * 0.7;
    const step = walking ? Math.sin(ph) : 0;
    const idle = Math.sin(clock * 1.8 + u.id) * 0.04;
    this.legs[0].rotation.x = step * 0.6;
    this.legs[1].rotation.x = -step * 0.6;
    this.body.position.y = walking ? Math.abs(Math.cos(ph)) * 0.035 : Math.sin(clock * 1.8 + u.id) * 0.006;
    this.body.rotation.x = m.lean + (u.flash > 0 ? -0.14 : 0) + (u.buff?.kind === 'sleep' ? 0.2 : 0) + (walking ? 0.06 : 0);
    // Cloaks lift with speed and flutter; a blow sends them flying.
    this.sway += ((walking ? 0.5 : 0.1) + (busy ? 0.25 : 0) - this.sway) * Math.min(1, dt * 5);
    this.cape.rotation.x = this.sway + Math.sin(clock * (walking ? 9 : 2) + u.id) * (walking ? 0.09 : 0.03);
    this.cape.rotation.z = Math.sin(clock * 1.3 + u.id) * 0.03 + step * 0.05;

    let right = -0.35 + idle + step * 0.35;
    let left = -0.3 - idle - step * 0.4;
    let tilt = m.rest; // the weapon's angle, forward from straight up
    if (m.style === 'shoot') {
      right = -0.7 + idle + step * 0.12;
      left = -0.5 - step * 0.3;
      if (busy) {
        // Level the musket, kick, and lower it again.
        const up = Math.min(1, k * 8) * Math.min(1, (1 - k) * 4);
        right = -0.7 - up * 0.75;
        left = -0.5 - up * 1.0;
        tilt = m.rest + up * (1.5 - m.rest) - Math.max(0, 0.25 - k) * 0.6;
      }
    } else if (m.style === 'cast') {
      right = -0.75 + step * 0.15;
      left = busy ? -1.9 + k * 1.5 : left;
      if (busy) right = -0.75 - Math.sin(k * Math.PI) * 1.3;
      tilt = busy ? Math.sin(k * Math.PI) * 0.45 : 0.06 + idle * 0.4;
    } else if (busy) {
      // Raise the weapon, then bring it down hard.
      const up = k < 0.32 ? k / 0.32 : 1 - ((k - 0.32) / 0.68) ** 0.6;
      right = -0.35 - up * 2.3;
      tilt = m.rest - up * 1.5;
      left = m.style === 'chop' ? right : -0.7;
    } else if (m.style === 'chop') {
      right = -0.62 + idle + step * 0.12;
      left = -0.62 - idle + step * 0.12;
    }
    this.armR.rotation.x = right;
    this.armL.rotation.x = left;
    this.armL.rotation.z = m.style === 'chop' ? 0.28 : m.style === 'shoot' && busy ? 0.45 : -0.14;
    this.weapon.rotation.x = tilt - right;
    if (!bits) return;
    const c = Math.cos(this.yaw);
    const s = Math.sin(this.yaw);
    const { x, y, z } = this.root.position;
    if (fired && m.style === 'shoot') bits.muzzle(x + s * 0.95 + c * 0.24, y + 0.92, z + c * 0.95 - s * 0.24, s, c, 0.7);
    if (m.glow && Math.random() < dt * (busy ? 40 : 5)) {
      const w = new THREE.Vector3(...m.glowAt).applyMatrix4((this.lamp || this.weapon).matrixWorld);
      bits.ctx.particles.glow.emit({ x: w.x + (Math.random() - 0.5) * 0.1, y: w.y, z: w.z + (Math.random() - 0.5) * 0.1, vy: 0.35, life: 0.6, size: 0.34, size1: 0.05, ...(m.ember || EMBER) });
    }
  }

  dispose() {
    this.root.removeFromParent();
  }
}
