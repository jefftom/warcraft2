// The elves' two heroes: Queen Ilsabet Larkspur, tall and calm under a crown that
// is still growing, and Nettle Quickwood, who is neither.

import { box, cone, cyl, ico, mix, polys, prism, sphere } from './geo.js';
import { cape, CAPE, flowCape } from './heroes.js';
import { folds } from './magic-units.js';
import { approach, HALF_PI, humanHit, humanMotion, inCombat, lerp, makeRig, readiness, rod, smooth, strikeCurve, strut, TAU } from './unit-kit.js';
import {
  around,
  blossom,
  bowBones,
  bowShape,
  buildBow,
  CREAM,
  CREAM_DARK,
  ELF_HAND_L,
  ELF_HAND_R,
  elfArm,
  elfBones,
  elfFace,
  elfLegs,
  HAIR,
  HEAD_Y,
  leaf,
  LEAF,
  LEATHER,
  LEATHER_DARK,
  MOSS,
  poseBow,
  quiver,
  SILVER,
  SILVER_DARK,
  SKIN,
  STEEL_LEAF,
  tube,
  WOOD_DARK,
  WOOD_LIGHT,
} from './elf-unit-kit.js';

const LARKSPUR = '#6c5fd6';
const LARKSPUR_LIGHT = '#a49bf0';
const BRIGHT = '#eef4f6';

// ---- the queen --------------------------------------------------------------------

function buildQueen(k, tc) {
  const skin = SKIN.brown;
  const hair = HAIR.silver;
  elfLegs(k, SILVER_DARK, SILVER_DARK, SILVER);
  k.on('root').m(cyl(0.1, 0.12, 0.09, 8, CREAM, { y: 0.37 }));
  // A gown that opens in front over silver greaves, with leaves of steel round the hips.
  const gown = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const ang = (j) => 0.5 + (j / n) * (TAU - 1);
    const p = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
    const [a0, a1] = [ang(i), ang(i + 1)];
    gown.push([i % 2 ? CREAM_DARK : CREAM, p(a0, 0.112, 0.4), p(a0, 0.2, 0.09), p(a1, 0.2, 0.09), p(a1, 0.112, 0.4)], [tc.main, p(a0, 0.2, 0.09), p(a0, 0.21, 0.055), p(a1, 0.21, 0.055), p(a1, 0.2, 0.09)]);
  }
  gown.push([tc.main, [0.056, 0.4, 0.108], [-0.056, 0.4, 0.108], [-0.105, 0.1, 0.188], [0, 0.07, 0.2], [0.105, 0.1, 0.188]], [tc.light, [0.014, 0.4, 0.111], [-0.014, 0.4, 0.111], [-0.02, 0.1, 0.194], [0.02, 0.1, 0.194]]);
  k.on('skirt').m(polys(gown, true));
  around(8, (a, i) => k.local({ x: Math.sin(a) * 0.1, y: 0.415, z: Math.cos(a) * 0.1, ry: a }, () => k.local({ rx: -0.5 }, () => k.x(leaf(0.1, i % 2 ? 0.15 : 0.19, STEEL_LEAF, { bend: 0.02 })))));
  k.on('torso');
  k.x(cyl(0.122, 0.09, 0.18, 9, SILVER, { y: 0.505 }), cyl(0.06, 0.118, 0.035, 9, SILVER_DARK, { y: 0.605 }));
  k.m(cyl(0.098, 0.103, 0.04, 9, tc.main, { y: 0.415 }), prism([[-0.045, 0.075], [0, 0.05], [0.045, 0.075], [0.035, -0.02], [0, -0.09], [-0.035, -0.02]], 0.02, CREAM, { y: 0.51, z: 0.11, rx: -0.12 }));
  k.m(...blossom(0.032, LARKSPUR, LARKSPUR_LIGHT, { y: 0.565, z: 0.118, rx: 1.3 }));
  k.on('head');
  elfFace(k, HEAD_Y, 0.004, { skin, hair: '#aeb4ba', ear: 0.22 });
  k.m(sphere(0.12, 8, 5, hair, { y: HEAD_Y + 0.024, z: -0.022, sy: 0.96 }));
  for (const s of [1, -1]) k.m(tube([[0.05 * s, HEAD_Y + 0.1, 0.06], [0.112 * s, HEAD_Y + 0.02, 0.035], [0.12 * s, 0.6, 0.02], [0.11 * s, 0.47, 0.07]], [0.02, 0.034, 0.034, 0.004], 5, hair));
  // The crown: living twigs that wind round each other and end in larkspur.
  const ring = HEAD_Y + 0.085;
  k.m(tube(around(9, (a) => [Math.sin(a) * 0.118, ring + 0.012 * Math.sin(a * 3), Math.cos(a) * 0.118 - 0.012]).concat([[0, ring, 0.106]]), Array(10).fill(0.015), 4, (i) => (i % 2 ? WOOD_LIGHT : WOOD_DARK)));
  for (const [a, h, out] of [[0, 0.2, 0.02], [0.62, 0.15, 0.05], [-0.62, 0.15, 0.05], [1.3, 0.1, 0.07], [-1.3, 0.1, 0.07]]) {
    const at = (r, y, d = 0) => [Math.sin(a + d) * r, y, Math.cos(a + d) * r - 0.012];
    k.m(tube([at(0.116, ring), at(0.128 + out * 0.4, ring + h * 0.5, 0.12), at(0.12 + out, ring + h)], [0.013, 0.011, 0.007], 4, WOOD_LIGHT));
    const [x, y, z] = at(0.12 + out, ring + h);
    k.m(...blossom(0.036, LARKSPUR, LARKSPUR_LIGHT, { x, y, z, rx: 0.5 * Math.cos(a), rz: -0.5 * Math.sin(a) }));
    if (h > 0.12) k.m(cone(0.018, 0.045, 4, LEAF, { x: x * 0.93, y: y - h * 0.45, z: z * 0.95, rz: -a - 0.8 }));
  }
  k.on('hair').m(tube([[0, 0.78, -0.09], [0, 0.69, -0.15], [0, 0.55, -0.18], [0, 0.42, -0.2], [0, 0.3, -0.205]], [0.07, 0.1, 0.092, 0.066, 0.002], 7, (i, j) => (j % 2 ? hair : '#c4cad2')));
  for (const s of [1, -1]) {
    elfArm(k, s, { sleeve: CREAM, cuff: SILVER, skin: SILVER_DARK, metal: true });
    // Two leaves of steel to a shoulder.
    for (const [i, l] of [0.17, 0.14].entries()) k.local({ x: (0.125 + i * 0.014) * s, y: 0.612 - i * 0.03, rz: (0.95 - i * 0.14) * s }, () => k.x(leaf(0.17 - i * 0.02, l, i % 2 ? [SILVER_DARK, SILVER] : STEEL_LEAF).rotateY(HALF_PI * s)));
  }
  // A longsword as slim as a blade of grass.
  k.on('sword').local({ x: ELF_HAND_R[0], y: ELF_HAND_R[1], z: ELF_HAND_R[2] }, () => {
    k.m(cyl(0.016, 0.018, 0.15, 6, tc.dark, { y: -0.02 }), ico(0.026, 0, LARKSPUR, { y: -0.108 }));
    for (const s of [1, -1]) k.x(tube([[0, 0.055, 0], [0.05 * s, 0.062, 0], [0.095 * s, 0.1, 0]], [0.017, 0.014, 0.003], 5, SILVER));
    k.x(prism([[-0.022, 0], [0.022, 0], [0.03, 0.2], [0.02, 0.42], [0, 0.54], [-0.02, 0.42], [-0.03, 0.2]], 0.014, BRIGHT, { y: 0.06 }), box(0.009, 0.36, 0.019, SILVER_DARK, { y: 0.26 }));
  });
  cape(k, tc, { y: 0.605, z: -0.125, w0: 0.28, w1: 0.56, w2: 0.8, h: 0.585 });
  k.on('cape').x(...[1, -1].map((s) => ico(0.028, 0, SILVER, { x: 0.105 * s, y: 0.603, z: -0.085 })));
}

function poseQueen(P, u, st, clock, dt) {
  const { b } = this;
  const ph = humanMotion(P, b, u, st, clock, 0.98, 0.3);
  const w = st.walk;
  flowCape(P, b, st, clock, ph, w, 1.15);
  P.rot(b.legL, Math.sin(ph) * 0.2 * w, 0, 0);
  P.rot(b.legR, -Math.sin(ph) * 0.2 * w, 0, 0);
  P.rot(b.skirt, 0.07 * w + 0.05 * Math.sin(ph * 2 - 0.8) * w, 0, 0.04 * Math.sin(ph) * w);
  P.rot(b.hair, 0.2 * w + 0.07 * Math.sin(ph * 2 - 1) * w, 0, 0.05 * Math.sin(ph) * w + 0.02 * Math.sin(clock * 1.1 + st.seed * 6));
  // She stands with both hands on the pommel and the point on the ground; walking, she carries the blade low.
  const g = smooth((st.guard = approach(st.guard, inCombat(u) ? 1 : 0, dt * 6)));
  const rest = (1 - w) * (1 - g);
  P.mixRot(b.armR, -1.12, 0, 0.62, rest);
  P.mixRot(b.armL, -1.12, 0, -0.62, rest);
  let tilt = lerp(2.35, 3.05, 1 - w);
  let lean = 0;
  if (g > 0) {
    // One long cut from over the shoulder, all the way through, with the cloak behind it.
    const ready = readiness(u, 0.45);
    let cut = 0;
    let back = 1;
    if (u.attackAnim > 0) {
      const s = 1 - u.attackAnim / 0.3;
      cut = strikeCurve(s, 0.45);
      back = 1 - smooth((s - 0.65) / 0.35);
    }
    const raise = Math.max(ready, u.attackAnim > 0 ? back : 0);
    P.mixRot(b.armR, lerp(-1.0, lerp(-2.75, -1.15, cut), raise), 0, lerp(-0.1, lerp(-0.75, 0.75, cut), raise), g);
    P.mixRot(b.armL, lerp(-0.4, 0.45, cut * back), 0, lerp(0.35, 0.75, cut * back), g);
    P.rot(b.torso, 0.08 * cut * back * g, lerp(0, lerp(-0.6, 0.7, cut), raise) * g, 0);
    P.rot(b.head, 0, -lerp(0, lerp(-0.4, 0.5, cut), raise) * g, 0);
    P.move(b.root, 0, -0.015 * g, 0.09 * cut * back * g);
    P.rot(b.legL, -0.32 * g, 0, 0.06 * g);
    P.rot(b.legR, 0.3 * g, 0, -0.06 * g);
    P.rot(b.cape, 0.35 * cut * back * g, 0.3 * cut * back * g, 0);
    P.rot(b.hem, 0.3 * cut * back * g, 0, 0);
    tilt = lerp(tilt, lerp(0.75, lerp(-0.75, 1.7, cut), raise), g);
    lean = lerp(-0.1, lerp(0.5, -0.5, cut), raise) * g;
  }
  P.orient(b.sword, tilt, 0, lean);
  humanHit(P, b, u);
}

// ---- Nettle ----------------------------------------------------------------------------

const JERKIN = '#77826a';
const JERKIN_DARK = '#565f4c';
const RECURVE = bowShape(ELF_HAND_L, 0.55, 0.17, 0.1);

function buildNettle(k, tc) {
  const skin = SKIN.pale;
  const hair = '#c65a28';
  elfLegs(k, '#8b7a5a', LEATHER_DARK);
  for (const s of [1, -1]) k.on(s > 0 ? 'legL' : 'legR').m(cyl(0.055, 0.052, 0.035, 6, LEATHER, { x: 0.06 * s, y: 0.17 }));
  k.on('root').m(folds([{ y: 0.41, r: 0.1 }, { y: 0.285, r: 0.155 }], 9, (i, j) => (j % 2 ? JERKIN_DARK : JERKIN), 0.05, true));
  k.on('torso');
  k.m(cyl(0.118, 0.096, 0.19, 8, JERKIN, { y: 0.49 }), cyl(0.104, 0.108, 0.04, 8, LEATHER_DARK, { y: 0.405 }), strut([0.09, 0.59, 0.065], [-0.075, 0.42, 0.1], 0.036, 0.02, LEATHER));
  k.x(box(0.038, 0.036, 0.02, SILVER, { y: 0.405, z: 0.108 }));
  k.m(box(0.055, 0.075, 0.045, LEATHER, { x: 0.1, y: 0.37, z: 0.055, ry: 0.7 }));
  // The scarf goes round twice.
  k.m(cyl(0.085, 0.125, 0.05, 9, tc.main, { y: 0.6 }), cyl(0.1, 0.09, 0.04, 9, mix(tc.main, tc.light, 0.35), { y: 0.632, rx: 0.12 }));
  k.local({ x: -0.1, y: 0.5, z: -0.19, rz: 0.42, rx: -0.12 }, () => quiver(k, tc, 9, 0.062, 0.3));
  k.on('scarf');
  for (const [x, l] of [[0.03, 0.3], [0.09, 0.24]]) k.local({ x, y: 0.605, z: -0.1, rx: 0.5, rz: 0.25 }, () => k.m(leaf(0.085, l, x > 0.05 ? [tc.main, tc.main] : [tc.light, tc.main], { bend: -0.05, stem: 0.7 })));
  // Half a cape, over the bow arm.
  k.on('cape').local({ x: 0.13, y: 0.605, z: -0.05, rx: 0.12, rz: 0.3 }, () => {
    k.m(folds([{ y: 0.02, r: 0.05, rz: 0.06 }, { y: -0.04, r: 0.09, rz: 0.11 }, { y: -0.2, r: 0.1, rz: 0.13 }, { y: -0.31, r: 0.115, rz: 0.15 }], 9, (i, j) => (j % 2 ? mix(tc.main, tc.dark, 0.4) : tc.main), 0.06, true));
  });
  k.on('head');
  elfFace(k, HEAD_Y, 0.004, { skin, hair, ear: 0.23, freckles: true, scowl: 1 });
  k.m(sphere(0.12, 7, 5, hair, { y: HEAD_Y + 0.03, z: -0.024, sy: 0.92 }));
  // Hair that has met a hedge.
  for (const [x, y, z, rx, rz, l] of [[0, 0.115, 0.075, 1.15, 0.2, 0.13], [0.06, 0.1, 0.06, 0.9, -0.8, 0.12], [-0.06, 0.1, 0.06, 0.9, 0.9, 0.12], [0.03, 0.135, 0, 0.1, -0.5, 0.13], [-0.045, 0.13, 0, 0.0, 0.7, 0.13], [0.0, 0.12, -0.07, -0.8, 0.1, 0.14], [0.08, 0.06, -0.08, -1.2, -0.9, 0.14], [-0.08, 0.06, -0.08, -1.2, 0.9, 0.14], [0, 0.01, -0.13, -1.8, 0.0, 0.14]]) {
    k.m(cone(0.052, l, 4, x > 0 ? hair : mix(hair, '#ffb070', 0.18), { x, y: HEAD_Y + y, z, rx, rz }));
  }
  k.local({ x: 0.125, y: HEAD_Y + 0.06, z: -0.02, rx: -0.5, rz: 2.4 }, () => k.m(leaf(0.09, 0.19, [LEAF, MOSS], { bend: 0.03 })));
  for (const s of [1, -1]) elfArm(k, s, { sleeve: CREAM, cuff: LEATHER, skin });
  buildBow(k, RECURVE, tc, { r: 0.022, wood: '#7c4a2a', grip: 0.14 });
  k.on('bow');
  for (const t of [0.52, -0.52]) k.x(cyl(0.027, 0.027, 0.03, 6, SILVER, { x: RECURVE.at(t)[0], y: RECURVE.at(t)[1], z: RECURVE.at(t)[2] }));
  k.m(rod([ELF_HAND_L[0], ELF_HAND_L[1] + 0.08, 0.02], [ELF_HAND_L[0], ELF_HAND_L[1] + 0.15, 0.05], 0.012, 0.004, 4, LEAF));
}

function poseNettle(P, u, st, clock, dt) {
  const { b } = this;
  const ph = humanMotion(P, b, u, st, clock, 0.84, 0.6);
  const w = st.walk;
  const idle = 1 - w;
  const t = clock + st.seed * 20;
  P.rot(b.cape, 0.3 * w + 0.08 * Math.sin(ph * 2) * w + 0.03 * Math.sin(t * 1.3) * idle, 0, 0.05 * Math.sin(ph) * w);
  P.rot(b.scarf, 0.55 * w + 0.16 * Math.sin(ph * 2 - 0.7) * w + 0.06 * Math.sin(t * 1.9) * idle, 0, 0.14 * Math.sin(t * 2.3) * (0.3 + w));
  // Bow over the shoulder, a fist on the hip, a foot that will not keep still.
  P.mixRot(b.armL, lerp(-1.95, -0.3 + 0.2 * Math.sin(ph), w), 0, lerp(-0.18, 0.12, w), 1);
  P.orient(b.bow, lerp(-0.95, 0.9, w), 0, lerp(-0.25, -0.12, w), 1);
  P.mixRot(b.armR, 0.25, 0, -0.75, idle * 0.9);
  P.rot(b.legL, -0.06 * idle, 0, 0.1 * idle);
  P.rot(b.legR, (0.05 - 0.09 * Math.max(0, Math.sin(clock * 9)) * smooth((Math.sin(t * 0.6) - 0.3) * 4)) * idle, 0, -0.12 * idle);
  P.rot(b.head, 0.08 * idle, 0, 0.09 * idle);
  const A = poseBow(P, this, u, st, dt, { reach: 0.3, low: 0.66 });
  if (A > 0) {
    const kick = smooth(u.attackAnim / 0.3);
    P.rot(b.root, 0, -0.6 * A, 0);
    P.rot(b.torso, (-0.12 - 0.06 * kick) * A, -0.6 * A, 0);
    P.rot(b.head, 0.06 * A, 1.1 * A, 0);
    P.rot(b.legL, -0.42 * A, 0, 0.12 * A);
    P.rot(b.legR, 0.34 * A, 0, -0.14 * A);
    P.move(b.root, 0, -0.03 * A, 0);
    P.rot(b.scarf, 0.35 * kick * A, 0, 0);
  }
  humanHit(P, b, u);
}

export const ELF_HEROES = {
  champion: makeRig(
    'elf queen',
    elfBones([], [{ name: 'sword', parent: 'armR', pivot: ELF_HAND_R, dir: [0, 1, 0] }], [
      ...CAPE(0.605, -0.125, 0.585),
      { name: 'skirt', parent: 'root', pivot: [0, 0.4, 0] },
      { name: 'hair', parent: 'head', pivot: [0, 0.77, -0.09] },
    ]),
    { build: buildQueen, pose: poseQueen, scale: 1.3, metrics: { height: 1.36, radius: 0.42 } },
  ),
  captain: makeRig(
    'nettle',
    elfBones(bowBones(RECURVE, ELF_HAND_L), [], [
      { name: 'cape', parent: 'torso', pivot: [0.13, 0.605, -0.05] },
      { name: 'scarf', parent: 'torso', pivot: [0.05, 0.605, -0.1] },
    ]),
    { build: buildNettle, pose: poseNettle, bow: RECURVE, optional: ['arrow'], scale: 1.24, metrics: { height: 1.2, radius: 0.36 } },
  ),
};
