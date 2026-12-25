// The elves' army: the Forager with a basket and a hat like a flower, the Briar
// Guard behind a leaf as big as she is, the Longbow, the Stag Rider and the
// Songstress with her harp. All of them women; see elf-unit-kit.js for the parts.

import { box, cone, cyl, dodeca, ico, mix, polys, prism, sphere } from './geo.js';
import { SWATCH } from './palette.js';
import { folds } from './magic-units.js';
import {
  approach,
  clamp01,
  COL,
  HALF_PI,
  humanHit,
  humanMotion,
  inCombat,
  lerp,
  makeRig,
  posePeasant,
  readiness,
  rod,
  skirt,
  smooth,
  strikeCurve,
  strut,
  TAU,
  workLoads,
} from './unit-kit.js';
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
  elfHair,
  elfLegs,
  HAIR,
  HEAD_Y,
  LAMP,
  LAMP_CORE,
  leaf,
  LEATHER,
  LEATHER_DARK,
  PINK,
  poseBow,
  quiver,
  SILVER,
  SILVER_DARK,
  SKIN,
  spear,
  STEEL_LEAF,
  TEAM_LEAF,
  THISTLE,
  tube,
  WOOD,
  WOOD_DARK,
  WOOD_LIGHT,
} from './elf-unit-kit.js';

// -- the Forager ------------------------------------------------------------------

const WICKER = '#c79a56';
const WICKER_DARK = '#9a7238';
const BASKET = [0, 0.47, -0.21];

function buildForager(k, tc) {
  const skin = SKIN.olive;
  elfLegs(k, CREAM_DARK, LEATHER_DARK);
  // A tunic cut into leaves at the hem.
  k.on('root').m(folds([{ y: 0.41, r: 0.098 }, { y: 0.31, r: 0.142 }, { y: 0.225, r: 0.176 }], 10, (i, j) => (j % 2 ? mix(tc.main, tc.dark, 0.35) : tc.main), 0.05, true));
  k.on('torso');
  k.m(cyl(0.112, 0.094, 0.19, 8, tc.main, { y: 0.49 }), cyl(0.058, 0.11, 0.035, 8, CREAM, { y: 0.598 }), cyl(0.104, 0.106, 0.036, 8, LEATHER, { y: 0.405 }));
  k.x(box(0.036, 0.034, 0.02, SILVER, { y: 0.405, z: 0.106 }));
  // Straps of the basket.
  for (const s of [1, -1]) k.m(strut([0.07 * s, 0.42, 0.098], [0.075 * s, 0.592, 0.075], 0.026, 0.02, LEATHER_DARK));
  const [bx, by, bz] = BASKET;
  k.m(cyl(0.128, 0.09, 0.24, 8, WICKER, { x: bx, y: by, z: bz }), cyl(0.142, 0.142, 0.035, 8, WICKER_DARK, { x: bx, y: by + 0.125, z: bz }), cyl(0.112, 0.112, 0.014, 8, '#4a351c', { x: bx, y: by + 0.137, z: bz }), cyl(0.112, 0.108, 0.024, 8, WICKER_DARK, { x: bx, y: by - 0.015, z: bz }));
  k.on('head');
  elfFace(k, HEAD_Y, 0, { skin, hair: HAIR.chestnut, ear: 0.2 });
  elfHair(k, HEAD_Y, 0, HAIR.chestnut);
  for (const s of [1, -1]) k.m(tube([[0.085 * s, 0.68, -0.05], [0.12 * s, 0.6, 0.0], [0.115 * s, 0.5, 0.06]], [0.034, 0.03, 0.014], 5, HAIR.chestnut), cyl(0.022, 0.02, 0.02, 5, tc.light, { x: 0.116 * s, y: 0.525, z: 0.052 }));
  // The hat: a crown inside a ring of straw petals that turn up at the tips.
  k.local({ y: HEAD_Y + 0.082, z: -0.012, rx: -0.2 }, () => {
    const petals = [];
    for (const a of around(8, (x) => x)) {
      const p = (r, da, y) => [Math.sin(a + da) * r, y, Math.cos(a + da) * r];
      const c = COL.straw;
      petals.push([c, p(0.085, -0.4, 0.02), p(0.19, -0.36, 0.03), p(0.2, 0, 0.018), p(0.085, 0, 0.03)], [mix(c, COL.strawLight, 0.6), p(0.085, 0, 0.03), p(0.2, 0, 0.018), p(0.19, 0.36, 0.03), p(0.085, 0.4, 0.02)]);
      petals.push([COL.strawLight, p(0.19, -0.36, 0.03), p(0.245, 0, 0.1), p(0.2, 0, 0.018)], [mix(c, COL.strawLight, 0.3), p(0.2, 0, 0.018), p(0.245, 0, 0.1), p(0.19, 0.36, 0.03)]);
    }
    k.m(polys(petals, true), cyl(0.05, 0.1, 0.075, 8, COL.strawLight, { y: 0.06 }), cyl(0.098, 0.106, 0.03, 8, tc.main, { y: 0.036 }));
  });
  for (const s of [1, -1]) elfArm(k, s, { sleeve: CREAM, cuff: skin, skin });
  // Her hatchet is a little thing with a silver blade; the pick is a root with two silver thorns.
  const at = { x: ELF_HAND_R[0], y: ELF_HAND_R[1], z: ELF_HAND_R[2] };
  k.on('axe').local(at, () => {
    k.m(rod([0, 0, -0.09], [0, 0.012, 0.3], 0.018, 0.014, 5, WOOD_LIGHT));
    k.x(prism([[-0.03, 0.03], [0.03, 0.03], [0.058, -0.075], [0, -0.115], [-0.072, -0.085]], 0.026, SILVER, { z: 0.285, y: 0.005, ry: HALF_PI }));
  });
  k.on('pick').local(at, () => {
    k.m(rod([0, 0, -0.09], [0, 0, 0.35], 0.019, 0.016, 5, WOOD), ico(0.034, 0, WOOD_DARK, { z: 0.34 }));
    for (const s of [1, -1]) k.x(rod([0, 0.02 * s, 0.345], [0, 0.17 * s, 0.29], 0.022, 0.003, 4, SILVER));
  });
  heap(k);
  workLoads(k, null, { x: 0.045, y: -0.03 });
}

/** Gold goes into the basket, heaped high. */
function heap(k) {
  const [x, y, z] = BASKET;
  k.on('sack');
  k.x(ico(0.112, 0, SWATCH.gold, { x, y: y + 0.135, z, sy: 0.62 }));
  for (const [dx, dy, dz, r] of [[0.045, 0.19, 0.02, 0.05], [-0.05, 0.185, -0.02, 0.046], [0.01, 0.215, -0.045, 0.043]]) k.x(dodeca(r, mix(SWATCH.gold, '#fff0a0', 0.2), { x: x + dx, y: y + dy, z: z + dz, ry: dx * 30 }));
}

// -- the Briar Guard -----------------------------------------------------------------

const SHIELD = { w: 0.36, h: 0.56 };

function buildGuard(k, tc) {
  const skin = SKIN.pale;
  elfLegs(k, CREAM_DARK, LEATHER_DARK, SILVER);
  // The skirt: leaves of steel over leaves of cloth, down to the knee.
  k.on('root').m(cyl(0.098, 0.125, 0.1, 8, LEATHER_DARK, { y: 0.365 }));
  around(9, (a, i) => {
    const plate = i % 2 ? 'x' : 'm';
    k.local({ x: Math.sin(a) * 0.1, y: 0.405, z: Math.cos(a) * 0.1, ry: a }, () => k.local({ rx: -0.36 }, () => k[plate](leaf(0.105, 0.235, i % 2 ? STEEL_LEAF : TEAM_LEAF(tc), { bend: 0.02 }))));
  });
  k.on('torso');
  k.x(cyl(0.125, 0.095, 0.17, 8, SILVER, { y: 0.505 }), cyl(0.062, 0.12, 0.035, 8, SILVER_DARK, { y: 0.602 }));
  k.m(prism([[-0.062, 0.075], [0.062, 0.075], [0.045, -0.02], [0, -0.09], [-0.045, -0.02]], 0.02, tc.main, { y: 0.51, z: 0.112, rx: -0.1 }), cyl(0.104, 0.108, 0.04, 8, LEATHER, { y: 0.41 }));
  k.x(ico(0.026, 0, SILVER, { y: 0.41, z: 0.106 }));
  k.on('head');
  elfFace(k, HEAD_Y, 0.004, { skin, hair: HAIR.copper, ear: 0.21, freckles: true });
  k.m(sphere(0.115, 7, 5, HAIR.copper, { y: HEAD_Y - 0.01, z: -0.028 }));
  // An open helm like a bud: three leaves meet over the brow, one stands up behind.
  k.x(sphere(0.127, 8, 4, SILVER, { y: HEAD_Y + 0.045, z: -0.012, sy: 0.88 }));
  k.x(prism([[-0.075, 0.055], [0, 0.115], [0.075, 0.055], [0.035, -0.0], [0, -0.052], [-0.035, -0.0]], 0.022, mix(SILVER, '#ffffff', 0.35), { y: HEAD_Y + 0.078, z: 0.104, rx: -0.42 }));
  for (const s of [1, -1]) k.x(prism([[-0.05, 0.05], [0.045, 0.06], [0.02, -0.065], [-0.012, -0.09]], 0.02, SILVER_DARK, { x: 0.112 * s, y: HEAD_Y - 0.01, z: 0.035, ry: HALF_PI }));
  k.on('crest').local({ y: HEAD_Y + 0.13, z: 0.03 }, () => k.m(prism([[0.02, -0.02], [-0.02, 0.09], [-0.1, 0.155], [-0.215, 0.165], [-0.16, 0.07], [-0.13, -0.03]].reverse(), 0.04, tc.main, { ry: -HALF_PI }), prism([[0.0, -0.01], [-0.045, 0.075], [-0.16, 0.14], [-0.12, 0.03]].reverse(), 0.05, tc.light, { ry: -HALF_PI })));
  k.on('braid').m(tube([[0, 0.66, -0.12], [0, 0.57, -0.17], [0.005, 0.47, -0.185], [0, 0.37, -0.185], [0, 0.3, -0.18]], [0.04, 0.046, 0.04, 0.032, 0.02], 6, (i) => (i % 2 ? HAIR.copper : mix(HAIR.copper, '#ffffff', 0.12))), cyl(0.03, 0.028, 0.026, 6, tc.main, { y: 0.31, z: -0.181 }), cone(0.026, 0.07, 5, HAIR.copper, { y: 0.265, z: -0.18, rx: Math.PI }));
  for (const s of [1, -1]) {
    elfArm(k, s, { sleeve: CREAM, cuff: SILVER, skin: LEATHER, metal: true });
    // Two leaves for a shoulder piece.
    k.local({ x: 0.13 * s, y: 0.6, rz: 1.02 * s }, () => k.x(leaf(0.15, 0.13, STEEL_LEAF, { bend: 0 }).rotateY(HALF_PI * s)));
    k.m(ico(0.06, 0, tc.main, { x: 0.152 * s, y: 0.572, sy: 0.75 }));
  }
  // A leaf of a shield, as long as she is from chin to knee.
  k.on('armL').local({ x: 0.235, y: 0.43, z: 0.09, ry: 0.4, rx: -0.12 }, () => {
    const { w, h } = SHIELD;
    const half = [[0, 0.5], [0.24, 0.4], [0.46, 0.2], [0.5, 0], [0.36, -0.24], [0, -0.5]];
    const rim = 1.09;
    const at = (x, y, z, m = 1) => [x * w * m, y * h * m, z];
    const list = [];
    for (let i = 0; i + 1 < half.length; i++) {
      const [[x0, y0], [x1, y1]] = [half[i], half[i + 1]];
      for (const s of [1, -1]) {
        const flip = (c, ...p) => list.push([c, ...(s > 0 ? p : p.reverse())]);
        // Bulged along the rib, with a silver edge, and hollow behind.
        flip(s > 0 ? tc.main : mix(tc.main, tc.dark, 0.4), at(0, y0, 0.055), at(0, y1, 0.055), at(x1 * s, y1, 0.012), at(x0 * s, y0, 0.012));
        flip(SILVER, at(x0 * s, y0, 0.012), at(x1 * s, y1, 0.012), at(x1 * s, y1, -0.004, rim), at(x0 * s, y0, -0.004, rim));
        flip(WOOD_DARK, at(x0 * s, y0, -0.004, rim), at(x1 * s, y1, -0.004, rim), at(0, y1, 0.03), at(0, y0, 0.03));
      }
    }
    k.m(polys(list));
    k.m(strut([0, h * 0.5, 0.048], [0, -h * 0.5, 0.048], 0.034, 0.03, CREAM));
    const veins = [];
    for (const s of [1, -1]) {
      for (const y of [0.17, 0.02, -0.13]) {
        const p = [[0, y * h - 0.028, 0.062], [w * 0.38 * s, y * h + 0.045, 0.034], [0, y * h, 0.062]];
        veins.push([CREAM, ...(s > 0 ? p : p.reverse())]);
      }
    }
    k.m(polys(veins));
  });
  k.on('spear').local({ x: ELF_HAND_R[0], y: ELF_HAND_R[1], z: ELF_HAND_R[2] }, () => spear(k, 0.36, 0.5, 0.24, tc));
}

function poseGuard(P, u, st, clock, dt) {
  const { b } = this;
  const ph = humanMotion(P, b, u, st, clock, 0.84, 0.35);
  const w = st.walk;
  P.rot(b.crest, -0.08 * w * Math.abs(Math.sin(ph)), 0, 0);
  P.rot(b.braid, 0.3 * w + 0.12 * Math.sin(ph * 2) * w, 0, 0.12 * Math.sin(ph) * w + 0.05 * Math.sin(clock * 1.2 + st.seed * 8));
  P.rot(b.armL, -0.35, 0, 0.1);
  // At ease the spear stands on its foot beside her; on the march it leans on the shoulder.
  const step = 0.1 * Math.sin(ph) * w;
  P.mixRot(b.armR, lerp(-0.42, -0.8, w) + step, 0, lerp(-0.22, -0.05, w), 1);
  let tilt = lerp(0.02, -0.42, w) + step;

  const fight = inCombat(u);
  st.guard = approach(st.guard, fight ? 1 : 0, dt * 6);
  const g = smooth(st.guard);
  if (g > 0) {
    // Low behind the leaf, spear level: back it goes, and out over the rim in a long lunge.
    const ready = readiness(u, 0.4);
    let out = 0;
    if (u.attackAnim > 0) {
      const s = 1 - u.attackAnim / 0.3;
      out = strikeCurve(s, 0.3) * (1 - smooth((s - 0.5) / 0.5));
    }
    P.mixRot(b.armL, lerp(-0.95, -0.7, out), 0, lerp(-0.3, 0.1, out), g);
    P.mixRot(b.armR, lerp(lerp(0.1, 0.75, ready), -1.35, out), 0, lerp(-0.18, 0.1, out), g);
    P.rot(b.torso, lerp(0.1, 0.24, out) * g, lerp(lerp(-0.2, -0.5, ready), 0.62, out) * g, 0);
    P.rot(b.head, -0.08 * g, lerp(lerp(0.2, 0.45, ready), -0.5, out) * g, 0);
    P.rot(b.root, 0, 0, 0);
    P.move(b.root, 0, (-0.02 - 0.03 * out) * g, (0.13 * out - 0.03 * ready) * g);
    P.rot(b.legL, (-0.28 - 0.38 * out) * g, 0, 0.06 * g);
    P.rot(b.legR, (0.26 + 0.34 * out) * g, 0, -0.06 * g);
    tilt = lerp(tilt, lerp(1.42, 1.54, out), g);
  }
  P.orient(b.spear, tilt, 0, lerp(0.02, 0, g));
  humanHit(P, b, u);
}

// -- the Longbow ----------------------------------------------------------------------

const LONGBOW = bowShape(ELF_HAND_L, 0.52, 0.12);

function buildLongbow(k, tc) {
  const skin = SKIN.tan;
  const hair = HAIR.black;
  elfLegs(k, '#6d6a4a', LEATHER);
  k.on('root').m(folds([{ y: 0.41, r: 0.096 }, { y: 0.27, r: 0.15 }], 9, (i, j) => (j % 2 ? CREAM_DARK : CREAM), 0.06, true));
  k.on('torso');
  k.m(cyl(0.11, 0.092, 0.19, 8, LEATHER, { y: 0.49 }), cyl(0.101, 0.104, 0.034, 8, LEATHER_DARK, { y: 0.405 }));
  k.x(box(0.034, 0.03, 0.02, SILVER, { y: 0.405, z: 0.104 }));
  // Leaves in the team's color lie over the shoulders like tiles.
  k.m(folds([{ y: 0.618, r: 0.058 }, { y: 0.588, r: 0.13, rz: 0.11 }, { y: 0.5, r: 0.188, rz: 0.15 }], 10, (i, j) => (j % 2 ? mix(tc.main, tc.dark, 0.4) : tc.main), 0.05, true));
  k.x(ico(0.024, 0, SILVER, { y: 0.585, z: 0.122 }));
  k.local({ x: -0.1, y: 0.47, z: -0.215, rz: 0.42, rx: -0.12 }, () => quiver(k, tc, 4));
  k.on('cape').local({ y: 0.6, z: -0.115, rx: 0.12 }, () => {
    k.local({ y: 0.0, z: -0.012 }, () => k.m(leaf(0.3, 0.4, TEAM_LEAF(tc), { bend: -0.04, fold: 0.35, stem: 0.55 })));
    for (const s of [1, -1]) k.local({ x: 0.075 * s, y: -0.005, rz: 0.24 * s }, () => k.m(leaf(0.19, 0.33, [tc.dark, mix(tc.main, tc.dark, 0.6)], { bend: -0.03, stem: 0.6 })));
  });
  k.on('head');
  elfFace(k, HEAD_Y, 0.004, { skin, hair, ear: 0.21 });
  elfHair(k, HEAD_Y, 0.004, hair);
  k.m(cyl(0.117, 0.119, 0.022, 8, tc.main, { y: HEAD_Y + 0.052, z: -0.008, rx: -0.12 }));
  k.x(prism([[-0.024, 0], [0, 0.035], [0.024, 0], [0, -0.035]], 0.014, SILVER, { y: HEAD_Y + 0.055, z: 0.112 }));
  k.m(cyl(0.045, 0.04, 0.045, 6, tc.main, { y: HEAD_Y + 0.085, z: -0.125, rx: -1.0 }));
  // A long black tail of hair, bound high up.
  k.on('tail').m(tube([[0, 0.8, -0.12], [0, 0.83, -0.19], [0, 0.77, -0.255], [0, 0.64, -0.28], [0, 0.57, -0.28]], [0.03, 0.056, 0.062, 0.056, 0.05], 6, (i) => (i % 2 ? hair : '#3d3433')));
  k.on('tail2').m(tube([[0, 0.59, -0.28], [0.005, 0.47, -0.275], [0, 0.35, -0.265], [0, 0.26, -0.25]], [0.053, 0.05, 0.034, 0.001], 6, (i) => (i % 2 ? '#3d3433' : hair)), cyl(0.054, 0.053, 0.02, 6, tc.light, { y: 0.52, z: -0.277 }));
  for (const s of [1, -1]) elfArm(k, s, { sleeve: CREAM, cuff: LEATHER_DARK, skin });
  buildBow(k, LONGBOW, tc);
}

function poseLongbow(P, u, st, clock, dt) {
  const { b } = this;
  const ph = humanMotion(P, b, u, st, clock, 0.84, 0.5);
  const w = st.walk;
  const idle = 1 - w;
  const breeze = Math.sin(clock * 1.5 + st.seed * 7);
  P.rot(b.cape, 0.26 * w + 0.07 * Math.sin(ph * 2) * w + 0.05 * breeze * idle, 0, 0);
  P.rot(b.tail, 0.3 * w + 0.12 * Math.sin(ph * 2 - 0.6) * w, 0, 0.16 * Math.sin(ph) * w + 0.05 * breeze * idle);
  P.rot(b.tail2, 0.18 * w + 0.16 * Math.sin(ph * 2 - 1.6) * w, 0, 0.1 * Math.sin(ph - 0.8) * w + 0.05 * Math.sin(clock * 1.5 + st.seed * 7 - 0.8) * idle);
  // At rest the bow stands in front of her, an arm's length away; walking, it swings by her side.
  P.mixRot(b.armL, lerp(-0.95, -0.25 + 0.2 * Math.sin(ph), w), 0, lerp(0.42, 0.1, w), 1);
  P.orient(b.bow, lerp(0.05, 0.95, w), lerp(0.4, 0, w), lerp(0.04, -0.12, w), 1);
  const A = poseBow(P, this, u, st, dt, { reach: 0.26, low: 0.64 });
  if (A > 0) {
    P.rot(b.root, 0, -0.55 * A, 0);
    P.rot(b.torso, -0.05 * A, -0.6 * A, 0);
    P.rot(b.head, 0, 1.05 * A, 0);
    P.rot(b.legL, -0.3 * A, 0, 0.1 * A);
    P.rot(b.legR, 0.22 * A, 0, -0.1 * A);
    P.rot(b.tail, 0, 0.1 * A, -0.3 * smooth(u.attackAnim / 0.3) * A);
  }
  humanHit(P, b, u);
}

// -- the Stag Rider --------------------------------------------------------------------

const STAG = '#a4703f';
const STAG_DARK = '#6e4726';
const STAG_LIGHT = '#ead8b4';
const ANTLER = '#e9dcc0';
const RIDER_HAND = [-0.17, 0.8, 0.0];

function buildStagRider(k, tc) {
  k.on('stag');
  k.m(ico(1, 1, STAG, { y: 0.62, z: 0.13, sx: 0.15, sy: 0.165, sz: 0.24 }), ico(1, 1, STAG, { y: 0.61, z: -0.22, sx: 0.145, sy: 0.15, sz: 0.22 }), cyl(0.125, 0.13, 0.34, 8, STAG, { y: 0.61, z: -0.05, rx: HALF_PI }));
  k.m(ico(1, 0, STAG_LIGHT, { y: 0.63, z: -0.36, sx: 0.09, sy: 0.1, sz: 0.08 }));
  // The saddle cloth hangs down in leaves.
  k.m(folds([{ y: 0.79, r: 0.03, rz: 0.24, z: -0.06 }, { y: 0.745, r: 0.155, rz: 0.3, z: -0.06 }, { y: 0.55, r: 0.205, rz: 0.345, z: -0.06 }, { y: 0.43, r: 0.225, rz: 0.36, z: -0.06 }], 12, (i, j) => (j % 2 ? tc.main : mix(tc.main, tc.dark, 0.38)), 0.085, true));
  k.m(skirt(0.212, 0.35, 0.216, 0.354, 0.032, 12, tc.light, { y: 0.505, z: -0.06 }), box(0.17, 0.045, 0.22, LEATHER, { y: 0.785, z: -0.04 }), box(0.15, 0.08, 0.035, LEATHER_DARK, { y: 0.825, z: -0.145 }));
  k.on('neck');
  k.m(tube([[0, 0.66, 0.26], [0, 0.82, 0.37], [0, 0.98, 0.44], [0, 1.07, 0.46]], [0.125, 0.105, 0.08, 0.07], 7, (i, j) => (j % 7 > 3 ? mix(STAG, STAG_DARK, 0.25) : STAG)));
  // A pale shaggy throat, and a wreath in the team's color.
  for (const [y, z, r] of [[0.93, 0.5, 0.07], [0.8, 0.46, 0.09], [0.67, 0.38, 0.1]]) k.m(cone(r, 0.2, 5, STAG_LIGHT, { y, z, rx: Math.PI - 0.35 }));
  k.m(cyl(0.115, 0.142, 0.075, 9, tc.main, { y: 0.755, z: 0.335, rx: 0.52 }), cyl(0.143, 0.147, 0.02, 9, tc.light, { y: 0.722, z: 0.315, rx: 0.52 }));
  k.on('skull');
  k.m(ico(1, 1, STAG, { y: 1.07, z: 0.5, sx: 0.078, sy: 0.082, sz: 0.1 }), cyl(0.042, 0.066, 0.2, 7, mix(STAG, STAG_DARK, 0.2), { y: 1.025, z: 0.63, rx: 1.86 }), ico(0.048, 0, STAG_LIGHT, { y: 0.985, z: 0.7 }), ico(0.026, 0, COL.eye, { y: 1.0, z: 0.745, sx: 1.2 }));
  for (const s of [1, -1]) {
    k.m(box(0.014, 0.034, 0.032, COL.eye, { x: 0.071 * s, y: 1.085, z: 0.545 }), cone(0.035, 0.15, 4, STAG, { x: 0.125 * s, y: 1.075, z: 0.44, rz: -1.35 * s, ry: 0.4 * s, sz: 0.5 }));
    const beam = [[0.035, 1.13, 0.46], [0.13, 1.23, 0.38], [0.27, 1.3, 0.37], [0.385, 1.42, 0.45]];
    const side = ([x, y, z]) => [x * s, y, z];
    k.m(tube(beam.map(side), [0.026, 0.024, 0.019, 0.013], 5, ANTLER));
    k.x(cone(0.015, 0.06, 5, SWATCH.gold, { x: 0.402 * s, y: 1.438, z: 0.462, rz: -0.65 * s, rx: 0.45 }));
    for (const [from, to] of [[[0.07, 1.165, 0.43], [0.09, 1.24, 0.6]], [[0.155, 1.245, 0.375], [0.16, 1.4, 0.38]], [[0.27, 1.3, 0.37], [0.28, 1.46, 0.31]]]) {
      const mid = from.map((v, i) => lerp(v, to[i], 0.72));
      k.m(rod(side(from), side(mid), 0.017, 0.011, 4, ANTLER));
      k.x(rod(side(mid), side(to), 0.011, 0.002, 4, SWATCH.gold));
    }
  }
  for (const [name, x, z] of [['legFL', 0.08, 0.22], ['legFR', -0.08, 0.22], ['legBL', 0.08, -0.26], ['legBR', -0.08, -0.26]]) {
    k.on(name).m(cyl(0.062, 0.034, 0.27, 6, STAG, { x, y: 0.4, z }), cyl(0.028, 0.025, 0.24, 5, STAG_DARK, { x, y: 0.16, z }), cyl(0.027, 0.04, 0.055, 5, COL.hoof, { x, y: 0.027, z: z + 0.006 }));
  }
  k.on('scut').m(cone(0.05, 0.14, 5, STAG_LIGHT, { y: 0.69, z: -0.45, rx: -2.3 }));

  const skin = SKIN.brown;
  const seat = -0.04;
  k.on('rider');
  k.m(cyl(0.095, 0.12, 0.1, 8, CREAM, { y: 0.845, z: seat }));
  for (const s of [1, -1]) k.m(strut([0.07 * s, 0.84, seat], [0.185 * s, 0.76, 0.06], 0.075, 0.075, CREAM_DARK), strut([0.19 * s, 0.77, 0.06], [0.205 * s, 0.57, 0.03], 0.058, 0.064, LEATHER), box(0.06, 0.045, 0.13, LEATHER_DARK, { x: 0.207 * s, y: 0.545, z: 0.055 }));
  k.x(cyl(0.112, 0.09, 0.16, 8, SILVER, { y: 0.965, z: seat }), cyl(0.056, 0.106, 0.035, 8, SILVER_DARK, { y: 1.06, z: seat }));
  k.m(prism([[-0.055, 0.07], [0.055, 0.07], [0.04, -0.02], [0, -0.085], [-0.04, -0.02]], 0.02, tc.main, { y: 0.97, z: seat + 0.102, rx: -0.1 }), cyl(0.1, 0.103, 0.036, 8, tc.main, { y: 0.885, z: seat }));
  k.on('head');
  const y = 1.17;
  elfFace(k, y, seat + 0.004, { skin, hair: HAIR.chestnut, ear: 0.21 });
  elfHair(k, y, seat + 0.004, HAIR.honey);
  k.x(cyl(0.118, 0.12, 0.024, 8, SILVER, { y: y + 0.045, z: seat - 0.008, rx: -0.1 }));
  for (const s of [1, -1]) k.local({ x: 0.112 * s, y: y + 0.05, z: seat - 0.01, rx: -0.5, rz: Math.PI - 0.55 * s }, () => k.m(leaf(0.06, 0.16, TEAM_LEAF(tc), { bend: 0.03 })));
  const mane = [[0, 1.22, -0.13], [0, 1.18, -0.22], [0, 1.08, -0.3], [0, 0.96, -0.34], [0, 0.85, -0.42]];
  k.on('hair').m(tube(mane, [0.07, 0.09, 0.085, 0.062, 0.001], 5, (i) => (i % 2 ? HAIR.honey : mix(HAIR.honey, '#ffffff', 0.18))));
  for (const s of [1, -1]) k.m(tube([[0.07 * s, 1.2, -0.13], [0.1 * s, 1.08, -0.23], [0.08 * s, 0.93, -0.28]], [0.05, 0.052, 0.001], 5, mix(HAIR.honey, '#7a4a10', 0.22)));
  for (const s of [1, -1]) {
    k.on(s > 0 ? 'armL' : 'armR');
    k.m(ico(0.06, 0, tc.main, { x: 0.142 * s, y: 1.035, z: seat, sy: 0.8 }), cyl(0.044, 0.038, 0.12, 6, CREAM, { x: 0.15 * s, y: 0.965, z: seat + 0.005 }), ico(0.038, 0, skin, { x: 0.17 * s, y: 0.8, z: 0.0 }));
    k.x(cyl(0.036, 0.034, 0.09, 6, SILVER, { x: 0.163 * s, y: 0.865, z: seat + 0.02 }));
  }
  k.on('lance').local({ x: RIDER_HAND[0], y: RIDER_HAND[1], z: RIDER_HAND[2] }, () => {
    spear(k, 0.3, 0.78, 0.22, tc, 0.017);
    k.m(polys([[tc.main, [0, 0.72, -0.012], [0, 0.6, -0.27], [0, 0.55, -0.012]], [tc.light, [0, 0.72, -0.012], [0, 0.71, -0.2], [0, 0.6, -0.27]]], true));
  });
}

function poseStagRider(P, u, st, clock, dt, layer) {
  const { b } = this;
  const w = st.walk;
  const idle = 1 - w;
  const ph = u.walkAnim * (TAU / 1.25);
  const s = Math.sin(ph);
  // A springing trot: diagonal pairs, high in the air between the steps.
  const A = 0.66 * w;
  P.rot(b.legFL, -s * A - 0.1 * w, 0, 0);
  P.rot(b.legBR, -s * A, 0, 0);
  P.rot(b.legFR, s * A - 0.1 * w, 0, 0);
  P.rot(b.legBL, s * A, 0, 0);
  const bound = Math.abs(Math.cos(ph));
  P.move(b.stag, 0, bound * 0.065 * w, 0);
  P.rot(b.stag, 0.03 * Math.sin(2 * ph + 0.6) * w, 0, 0);
  P.rot(b.neck, (0.06 * Math.sin(2 * ph + 0.4) + 0.05) * w, 0, 0);
  P.rot(b.skull, -0.05 * Math.sin(2 * ph) * w, 0, 0);
  P.rot(b.rider, 0.1 * w, 0, 0);
  P.rot(b.hair, (0.42 + 0.14 * Math.sin(2 * ph - 0.8)) * w + 0.05 * Math.sin(clock * 1.4 + st.seed * 6) * idle, 0, 0.08 * Math.sin(ph) * w);
  // Standing: he breathes, listens to one side and the other, and flicks his tail.
  const br = Math.sin(clock * 1.6 + st.seed * TAU);
  P.move(b.stag, 0, 0.004 * br * idle, 0);
  const listen = Math.sin(clock * 0.45 + st.seed * 23);
  P.rot(b.skull, 0.03 * br * idle, 0.45 * Math.sign(listen) * smooth((Math.abs(listen) - 0.5) / 0.3) * idle, 0);
  P.rot(b.neck, 0.16 * smooth((Math.sin(clock * 0.31 + st.seed * 11) - 0.6) / 0.3) * idle, 0, 0);
  P.rot(b.scut, 0.5 * smooth((Math.sin(clock * 1.9 + st.seed * 17) - 0.8) / 0.15) * Math.sin(clock * 22), 0, 0);
  P.rot(b.legBL, 0.14 * idle * smooth((Math.sin(clock * 0.21 + st.seed * 5) - 0.3) / 0.4), 0, 0);
  P.rot(b.head, 0, 0.35 * Math.sin(clock * 0.33 + st.seed * 13) * idle, 0);
  P.rot(b.armL, -0.62, 0, -0.32);
  P.rot(b.armR, -0.3, 0, -0.12);
  let tilt = 0.06 + 0.42 * w;

  const fight = inCombat(u);
  st.guard = approach(st.guard, fight ? 1 : 0, dt * 6);
  const g = smooth(st.guard);
  if (g > 0) {
    // He throws his head up as she draws back, then antlers and lance go in together.
    const ready = readiness(u, 0.38);
    let out = 0;
    if (u.attackAnim > 0) {
      const t = 1 - u.attackAnim / 0.3;
      out = t < 0.3 ? 1 - (1 - t / 0.3) ** 2 : 1 - smooth((t - 0.35) / 0.65);
    }
    P.mixRot(b.armR, lerp(lerp(-0.5, 0.2, ready), -1.15, out), 0, -0.1, g);
    P.rot(b.rider, lerp(-0.08 * ready, 0.22, out) * g, lerp(-0.15 * ready, 0.3, out) * g, 0);
    P.rot(b.stag, lerp(-0.07 * ready, 0.07, out) * g, 0, 0);
    P.move(b.stag, 0, 0.02 * ready * g, (0.11 * out - 0.03 * ready) * g);
    P.rot(b.neck, lerp(lerp(0.12, -0.2, ready), 0.62, out) * g, 0, 0);
    P.rot(b.skull, lerp(lerp(0.1, -0.05, ready), 0.55, out) * g, 0, 0);
    P.rot(b.legFL, lerp(-0.45 * ready, -0.3, out) * g, 0, 0);
    P.rot(b.legFR, 0.1 * out * g, 0, 0);
    P.rot(b.legBL, 0.3 * out * g, 0, 0);
    P.rot(b.legBR, 0.22 * out * g, 0, 0);
    P.rot(b.hair, 0.4 * out * g, 0, 0);
    tilt = lerp(tilt, lerp(1.36, 1.5, out), g);
  }
  P.orient(b.lance, tilt, 0, lerp(-0.1, 0.06, g));
  const hk = clamp01(u.flash / 0.12);
  if (hk > 0) {
    P.rot(b.rider, -0.22 * hk, 0, 0);
    P.rot(b.head, -0.2 * hk, 0, 0);
    P.rot(b.neck, -0.25 * hk, 0.15 * hk, 0);
    P.move(b.stag, 0, 0, -0.04 * hk);
  }
  const beat = Math.floor(ph / Math.PI);
  if (beat !== st.beat) {
    if (w > 0.5 && st.beat >= 0) layer.dust(st, beat & 1 ? 0.08 : -0.08);
    st.beat = beat;
  }
}

// -- the Songstress ----------------------------------------------------------------------

const HARP = [0.075, 0.52, 0.19];

function buildSongstress(k, tc) {
  const skin = SKIN.deep;
  const hair = HAIR.silver;
  for (const s of [1, -1]) k.on(s > 0 ? 'legL' : 'legR').m(cyl(0.04, 0.034, 0.2, 5, CREAM_DARK, { x: 0.06 * s, y: 0.2 }), box(0.07, 0.045, 0.14, tc.main, { x: 0.06 * s, y: 0.024, z: 0.035 }));
  const pale = (i, j) => (j % 2 ? mix(CREAM, CREAM_DARK, 0.5) : CREAM);
  k.on('root').m(cyl(0.1, 0.12, 0.09, 8, CREAM, { y: 0.37 }));
  // The gown falls like a bellflower; a sash runs down it.
  k.on('hem').m(folds([{ y: 0.415, r: 0.108 }, { y: 0.24, r: 0.152 }, { y: 0.09, r: 0.212 }, { y: 0.04, r: 0.25 }], 10, pale), folds([{ y: 0.092, r: 0.216 }, { y: 0.036, r: 0.256 }], 10, () => tc.main));
  k.m(polys([[tc.main, [0.035, 0.4, 0.118], [0.085, 0.11, 0.226], [0.02, 0.09, 0.236], [-0.02, 0.4, 0.118]], [mix(tc.main, tc.dark, 0.4), [0.06, 0.4, 0.108], [0.15, 0.17, 0.176], [0.085, 0.13, 0.22], [0.03, 0.4, 0.121]]], true));
  k.on('torso');
  k.m(cyl(0.108, 0.09, 0.19, 8, CREAM, { y: 0.5 }), cyl(0.101, 0.106, 0.055, 8, tc.main, { y: 0.42 }), cyl(0.055, 0.106, 0.03, 8, skin, { y: 0.603 }));
  k.x(ico(0.026, 0, SILVER, { x: 0.03, y: 0.42, z: 0.102 }));
  k.on('head');
  elfFace(k, HEAD_Y, 0.006, { skin, hair, ear: 0.22 });
  elfHair(k, HEAD_Y, 0.006, hair, 0.122);
  // A crown of blossoms.
  for (const [i, c] of [PINK, THISTLE, PINK, CREAM, THISTLE, PINK, CREAM].entries()) {
    const a = (i / 7) * TAU;
    k.m(...blossom(0.043, c, LAMP, { x: Math.sin(a) * 0.105, y: HEAD_Y + 0.098, z: Math.cos(a) * 0.105 - 0.012, rx: Math.cos(a) * 0.5, rz: -Math.sin(a) * 0.5 }));
  }
  // Hair down to the knees.
  const shade = (i, j) => (j % 2 ? hair : mix(hair, '#8f97a8', 0.3));
  k.on('hair').m(tube([[0, 0.79, -0.08], [0, 0.72, -0.14], [0, 0.6, -0.175], [0, 0.44, -0.2]], [0.075, 0.105, 0.108, 0.1], 7, shade));
  k.on('hair2').m(tube([[0, 0.46, -0.2], [0, 0.32, -0.23], [0, 0.2, -0.26], [0, 0.11, -0.3]], [0.101, 0.095, 0.07, 0.001], 7, shade), cyl(0.101, 0.099, 0.022, 7, tc.main, { y: 0.35, z: -0.224, rx: 0.2 }));
  for (const s of [1, -1]) {
    k.on(s > 0 ? 'armL' : 'armR');
    // Sleeves as wide as bells.
    k.m(cyl(0.05, 0.055, 0.12, 7, tc.main, { x: 0.152 * s, y: 0.515 }), cyl(0.056, 0.105, 0.11, 7, mix(tc.main, tc.dark, 0.25), { x: 0.158 * s, y: 0.405, z: -0.012 }), cyl(0.108, 0.108, 0.018, 7, tc.light, { x: 0.16 * s, y: 0.347, z: -0.014 }), ico(0.036, 0, skin, { x: 0.165 * s, y: 0.332 }));
  }
  // The harp: a bent bough and a straight one, strung with light.
  k.on('lamp').local({ x: HARP[0], y: HARP[1], z: HARP[2] }, () => {
    const bow = [[0, -0.15, -0.07], [0, -0.17, 0.02], [0, -0.1, 0.12], [0, 0.03, 0.165], [0, 0.15, 0.13], [0, 0.2, 0.05]];
    k.m(tube(bow, [0.024, 0.024, 0.022, 0.02, 0.018, 0.012], 5, WOOD_LIGHT), tube([[0, -0.16, -0.075], [0, 0.02, -0.105], [0, 0.17, -0.09], [0, 0.2, -0.02], [0, 0.18, 0.06]], [0.024, 0.02, 0.018, 0.018, 0.016], 5, WOOD));
    k.m(...blossom(0.04, PINK, LAMP, { y: 0.2, z: 0.07 }));
    for (const [y, z0, z1] of [[0.12, -0.08, 0.13], [0.05, -0.09, 0.15], [-0.02, -0.09, 0.145], [-0.09, -0.08, 0.115]]) k.g(strut([0, y, z0], [0, y - 0.035, z1], 0.01, 0.01, LAMP_CORE));
  });
}

function poseSongstress(P, u, st, clock, dt) {
  const { b } = this;
  const ph = humanMotion(P, b, u, st, clock, 0.72, 0.25);
  const w = st.walk;
  const idle = 1 - w;
  const sway = Math.sin(ph * 2 - 0.8);
  // She glides: short steps under a long gown.
  P.rot(b.legL, Math.sin(ph) * 0.4 * w, 0, 0);
  P.rot(b.legR, -Math.sin(ph) * 0.4 * w, 0, 0);
  const beat = clock * 1.8 + st.seed * TAU;
  P.rot(b.hem, 0.08 * w + 0.05 * sway * w, 0, 0.05 * Math.sin(ph) * w + 0.025 * Math.sin(beat * 0.5) * idle);
  P.rot(b.torso, 0, 0, 0.035 * Math.sin(beat * 0.5) * idle);
  P.rot(b.hair, 0.12 * w + 0.05 * sway * w, 0, 0.04 * Math.sin(ph) * w - 0.03 * Math.sin(beat * 0.5) * idle);
  P.rot(b.hair2, 0.16 * w + 0.1 * Math.sin(ph * 2 - 1.8) * w, 0, 0.06 * Math.sin(ph - 0.7) * w - 0.05 * Math.sin(beat * 0.5 - 0.6) * idle);

  // A big drop in mana means a spell.
  if (u.mana < (st.mana ?? u.mana) - 8) st.spell = 1;
  st.mana = u.mana;
  st.spell = Math.max(0, (st.spell || 0) - dt / 0.9);
  const spell = smooth(Math.min(1, st.spell * 2.2));
  const fight = inCombat(u) && !spell;
  st.aim = approach(st.aim, fight ? 1 : 0, dt * 6);
  const A = smooth(st.aim);
  const charge = readiness(u, 0.6) * A;
  const shot = spell ? 0 : smooth(u.attackAnim / 0.3);

  // The harp rests in the crook of her left arm; the right hand goes up and down the strings.
  const pluck = Math.sin(beat * 2) * (u.isAsleep ? 0 : 1);
  P.aim(b.armL, HARP[0] + 0.05, HARP[1] - 0.14, HARP[2] - 0.02, b.lamp, 1 - spell);
  P.aim(b.armR, HARP[0] - 0.03, HARP[1] + 0.05 * pluck - 0.05, HARP[2] + 0.06, b.lamp, 1 - Math.max(A, shot, spell));
  const k = Math.max(A, shot);
  if (k > 0) {
    // One sweep over all the strings, and the hand sends the note on its way.
    P.mixRot(b.armR, lerp(lerp(-1.0, -1.35, charge), -1.6, shot), 0, lerp(lerp(0.3, 0.75, charge), -0.35, shot), k);
    P.rot(b.torso, lerp(-0.05 * charge, 0.1, shot) * k, lerp(0.25 * charge, -0.2, shot) * k, 0);
    P.rot(b.head, 0, lerp(-0.2 * charge, 0.15, shot) * k, 0);
  }
  if (spell > 0) {
    // Head back and arms wide, and she sings.
    P.mixRot(b.armR, -2.1, 0, -0.75, spell);
    P.mixRot(b.armL, -1.9, 0, 0.35, spell);
    P.rot(b.torso, -0.14 * spell, 0, 0);
    P.rot(b.head, -0.32 * spell, 0, 0);
    P.move(b.root, 0, 0.03 * spell, 0);
    P.rot(b.hair, 0.2 * spell, 0, 0);
  }
  P.rot(b.lamp, 0.1 * shot, 0.9, 0.04 * Math.sin(beat * 0.5));
  P.move(b.lamp, 0, 0.1 * spell, 0.05 * Math.max(shot, spell));
  st.glow = 0.3 + charge * 0.5 + shot * 0.6 + spell * 1.2;
  humanHit(P, b, u);
}

// ---- rig table -------------------------------------------------------------------

export const ELVES = {
  peasant: makeRig(
    'forager',
    elfBones(
      [],
      [
        { name: 'axe', parent: 'armR', pivot: ELF_HAND_R },
        { name: 'pick', parent: 'armR', pivot: ELF_HAND_R },
      ],
      [
        { name: 'sack', parent: 'torso', pivot: BASKET },
        { name: 'logs', parent: 'torso', pivot: [-0.2, 0.62, 0] },
      ],
    ),
    { build: buildForager, pose: posePeasant, optional: ['axe', 'sack', 'logs'], grip: { gold: [-0.08, 0.56, 0.12], wood: [-0.19, 0.76, 0.13] }, metrics: { height: 0.92, radius: 0.28 } },
  ),
  footman: makeRig(
    'briar guard',
    elfBones(
      [],
      [{ name: 'spear', parent: 'armR', pivot: ELF_HAND_R, dir: [0, 1, 0] }],
      [
        { name: 'crest', parent: 'head', pivot: [0, HEAD_Y + 0.11, 0] },
        { name: 'braid', parent: 'head', pivot: [0, 0.66, -0.12] },
      ],
    ),
    { build: buildGuard, pose: poseGuard, metrics: { height: 1.0, radius: 0.32 } },
  ),
  archer: makeRig(
    'longbow',
    elfBones(bowBones(LONGBOW, ELF_HAND_L), [], [
      { name: 'cape', parent: 'torso', pivot: [0, 0.6, -0.11] },
      { name: 'tail', parent: 'head', pivot: [0, 0.79, -0.12] },
      { name: 'tail2', parent: 'tail', pivot: [0, 0.58, -0.28] },
    ]),
    { build: buildLongbow, pose: poseLongbow, bow: LONGBOW, optional: ['arrow'], metrics: { height: 0.95, radius: 0.28 } },
  ),
  knight: makeRig(
    'stag rider',
    [
      { name: 'stag', pivot: [0, 0.6, 0] },
      { name: 'neck', parent: 'stag', pivot: [0, 0.7, 0.28] },
      { name: 'skull', parent: 'neck', pivot: [0, 1.05, 0.46] },
      { name: 'legFL', parent: 'stag', pivot: [0.08, 0.53, 0.22] },
      { name: 'legFR', parent: 'stag', pivot: [-0.08, 0.53, 0.22] },
      { name: 'legBL', parent: 'stag', pivot: [0.08, 0.53, -0.26] },
      { name: 'legBR', parent: 'stag', pivot: [-0.08, 0.53, -0.26] },
      { name: 'scut', parent: 'stag', pivot: [0, 0.7, -0.4] },
      { name: 'rider', parent: 'stag', pivot: [0, 0.82, -0.04] },
      { name: 'head', parent: 'rider', pivot: [0, 1.065, -0.04] },
      { name: 'hair', parent: 'head', pivot: [0, 1.2, -0.12] },
      { name: 'armL', parent: 'rider', pivot: [0.142, 1.03, -0.04] },
      { name: 'armR', parent: 'rider', pivot: [-0.142, 1.03, -0.04] },
      { name: 'lance', parent: 'armR', pivot: RIDER_HAND, dir: [0, 1, 0] },
    ],
    { build: buildStagRider, pose: poseStagRider, scale: 0.9, turn: 9, metrics: { height: 1.3, radius: 0.46 } },
  ),
  caster: makeRig(
    'songstress',
    elfBones(
      [],
      [],
      [
        { name: 'hem', parent: 'root', pivot: [0, 0.4, 0] },
        { name: 'hair', parent: 'head', pivot: [0, 0.78, -0.08] },
        { name: 'hair2', parent: 'hair', pivot: [0, 0.46, -0.2] },
      ],
      [{ name: 'lamp', parent: 'torso', pivot: HARP }],
    ),
    { build: buildSongstress, pose: poseSongstress, light: [1, 0.8, 0.45], drop: 0, scale: 1.06, metrics: { height: 1.0, radius: 0.3 } },
  ),
};
