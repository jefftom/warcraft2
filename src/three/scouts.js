// The unarmed scouts of the air: a striped balloon with somebody and a spyglass
// in the basket, and an orc hanging under a kite of hides and bones.
//
// Like the other flyers, they are drawn FLY_HEIGHT above the ground, with y = 0
// about where the basket or the belly is.

import { box, cyl, cone, sphere, ico, polys, torus, mix } from './geo.js';
import { SWATCH } from './palette.js';
import { COL, HALF_PI, TAU, approach, clamp01, makeRig, rod, strut } from './unit-kit.js';

const CREAM = '#f3e8cc';
const WICKER = '#b98a4c';
const WICKER_DARK = '#85592b';
const BONE = '#efe6cc';
const HIDE = '#a9764a';
const HIDE_DARK = '#75502f';

/** The bag of a balloon: a ball of `n` gores in turn in two colors, drawn in to a neck. */
function bag(n, colors, r, cy, neckR, neckY) {
  const profile = [];
  for (let j = 0; j <= 7; j++) {
    const a = HALF_PI - (j / 7) * (HALF_PI + 0.72);
    profile.push([Math.cos(a) * r, cy + Math.sin(a) * r * 1.06]);
  }
  profile.push([neckR, neckY]);
  const list = [];
  for (let i = 0; i < n; i++) {
    const at = (k, [rad, y]) => [Math.sin((k / n) * TAU) * rad, y, Math.cos((k / n) * TAU) * rad];
    for (let j = 0; j + 1 < profile.length; j++) {
      const [hi, lo] = [profile[j], profile[j + 1]];
      // Two facets to a gore keep it round.
      for (const h of [0, 0.5]) list.push([colors[i % colors.length], at(i + h, lo), at(i + h + 0.5, lo), at(i + h + 0.5, hi), at(i + h, hi)]);
    }
  }
  return polys(list);
}

function buildBalloon(k, tc) {
  k.on('body');
  // A basket with a padded rim and sandbags.
  k.m(cyl(0.17, 0.135, 0.22, 8, WICKER, { y: -0.12 }), cyl(0.155, 0.12, 0.01, 8, WICKER_DARK, { y: -0.005 }));
  for (const y of [-0.17, -0.1]) k.m(cyl(0.171 + (y + 0.12) * 0.16, 0.167 + (y + 0.12) * 0.16, 0.018, 8, WICKER_DARK, { y }));
  k.m(torus(0.17, 0.026, 6, 12, tc.main, { y: 0.0, rx: HALF_PI }));
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * HALF_PI;
    k.m(sphere(0.05, 6, 5, CREAM, { x: Math.sin(a) * 0.185, y: -0.11, z: Math.cos(a) * 0.185, sy: 1.35 }));
  }
  // A strut at the back carries the rotor.
  k.m(strut([0, -0.08, -0.14], [0, -0.08, -0.3], 0.03, 0.03, SWATCH.wood));
  k.on('rotor');
  k.x(sphere(0.032, 6, 5, SWATCH.gold, { y: -0.08, z: -0.32 }));
  for (const s of [1, -1]) k.m(box(0.055, 0.19, 0.012, CREAM, { y: -0.08 + 0.105 * s, z: -0.315, ry: 0.5 * s }));
  k.on('bag');
  k.m(bag(8, [tc.main, CREAM], 0.52, 0.98, 0.12, 0.42));
  k.m(cyl(0.128, 0.128, 0.05, 10, SWATCH.gold, { y: 0.42 }), cone(0.05, 0.08, 8, SWATCH.gold, { y: 1.56 }));
  // A net of ropes over the widest part, down to the basket.
  k.m(torus(0.525, 0.012, 4, 24, tc.dark, { y: 0.93, rx: HALF_PI }));
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * HALF_PI;
    k.m(rod([Math.sin(a) * 0.16, 0.0, Math.cos(a) * 0.16], [Math.sin(a) * 0.33, 0.56, Math.cos(a) * 0.33], 0.009, 0.009, 4, COL.leatherDark));
  }
  k.on('flag');
  k.m(rod([0, 1.56, 0], [0, 1.78, 0], 0.012, 0.01, 5, SWATCH.wood), polys([[tc.light, [0, 1.77, 0], [0, 1.64, 0], [0, 1.7, -0.3]]], true));
  // The scout, in a leather cap and goggles.
  k.on('scout');
  k.m(cyl(0.08, 0.1, 0.17, 7, tc.dark, { y: 0.06 }), sphere(0.08, 7, 6, SWATCH.skin, { y: 0.2, z: 0.01 }), sphere(0.09, 7, 5, SWATCH.leather, { y: 0.222, z: -0.008 }));
  k.x(box(0.13, 0.036, 0.03, SWATCH.gold, { y: 0.222, z: 0.082 }));
  k.on('glass');
  k.m(rod([-0.09, 0.1, 0.02], [-0.05, 0.17, 0.16], 0.03, 0.026, 5, tc.dark), rod([0.09, 0.1, 0.02], [0.02, 0.17, 0.2], 0.03, 0.026, 5, tc.dark), ico(0.03, 0, SWATCH.skin, { x: -0.03, y: 0.18, z: 0.17 }), ico(0.03, 0, SWATCH.skin, { x: 0.01, y: 0.18, z: 0.22 }));
  k.x(rod([-0.03, 0.205, 0.1], [-0.03, 0.215, 0.27], 0.02, 0.024, 7, SWATCH.gold), rod([-0.03, 0.215, 0.26], [-0.03, 0.225, 0.42], 0.03, 0.036, 7, SWATCH.gold));
}

function poseBalloon(P, u, st, clock, dt) {
  const { b } = this;
  const t = clock + st.seed * 40;
  // It hangs from its bag: the basket swings after, and lags behind when flying.
  st.lag = approach(st.lag || 0, st.walk, dt * 1.6);
  P.move(b.body, 0, 0.06 * Math.sin(t * 0.9), 0);
  P.rot(b.body, 0.1 * st.lag + 0.03 * Math.sin(t * 1.1), 0, 0.03 * Math.sin(t * 0.83));
  P.rot(b.bag, 0.05 * st.lag, 0.12 * Math.sin(t * 0.21), 0.02 * Math.sin(t * 0.7));
  P.rot(b.flag, 0, 0.5 * Math.sin(t * 2.7) * (1 - 0.7 * st.walk) + 0.2 * Math.sin(t * 7), 0);
  st.spin = (st.spin || 0) + dt * (2 + 22 * st.walk);
  P.rot(b.rotor, 0, 0, st.spin);
  // A good look all around, and straight ahead when under way.
  const look = 1.5 * Math.sin(t * 0.35) * (1 - 0.75 * st.walk);
  P.rot(b.scout, 0, look, 0);
  P.rot(b.glass, 0.14 + 0.12 * Math.sin(t * 0.6), 0, 0);
  const hit = clamp01(u.flash / 0.12);
  if (hit > 0) P.rot(b.body, 0.1 * hit, 0, 0.2 * hit);
}

function buildKite(k, tc) {
  const nose = [0, 0.3, 0.66];
  const back = [0, 0.27, -0.42];
  k.on('body');
  for (const s of [1, -1]) {
    const tip = [1.02 * s, 0.3, -0.36];
    const mid = [0.52 * s, 0.42, -0.02];
    const notch = [0.5 * s, 0.27, -0.24];
    const lead = [0.5 * s, 0.35, 0.16];
    const inner = [0, 0.4, 0.1];
    // Two hides sewn together, with the colors of the clan across both.
    k.m(polys([
      [HIDE, nose, inner, lead],
      [mix(HIDE, HIDE_DARK, 0.25), inner, mid, lead],
      [tc.main, inner, back, notch, mid],
      [tc.dark, mid, notch, tip],
      [tc.main, lead, mid, tip],
    ], true));
    k.m(rod(nose, tip, 0.03, 0.018, 6, BONE), rod(inner, notch, 0.016, 0.012, 5, BONE));
    k.m(rod(tip, [1.07 * s, 0.3, -0.5], 0.034, 0.004, 5, COL.tusk));
    // Stitches along the seam.
    for (let i = 0; i < 4; i++) k.m(box(0.075, 0.012, 0.016, COL.leatherDark, { x: (0.09 + i * 0.12) * s, y: 0.414 + i * 0.004, z: 0.085 - i * 0.025, ry: 0.5 * s }));
    k.m(rod([0.2 * s, 0.06, 0.2], [0.42 * s, 0.35, 0.1], 0.009, 0.009, 4, COL.leatherDark), rod([0.2 * s, 0.06, 0.2], [0.1 * s, 0.33, -0.2], 0.009, 0.009, 4, COL.leatherDark));
  }
  k.m(rod([0, 0.31, 0.68], back, 0.03, 0.024, 6, BONE), rod([-0.23, 0.06, 0.2], [0.23, 0.06, 0.2], 0.02, 0.02, 6, SWATCH.woodLight));
  // A small skull at the front, for luck.
  k.m(sphere(0.07, 7, 6, BONE, { y: 0.33, z: 0.7 }), box(0.07, 0.04, 0.07, BONE, { y: 0.285, z: 0.745 }));
  for (const s of [1, -1]) k.m(box(0.024, 0.028, 0.02, COL.eye, { x: 0.028 * s, y: 0.335, z: 0.763 }), cone(0.02, 0.13, 4, COL.horn, { x: 0.075 * s, y: 0.4, z: 0.69, rz: -0.7 * s }));
  // The orc, flat on the belly in a harness.
  k.on('orc');
  k.m(rod([0, 0.04, -0.22], [0, 0.08, 0.14], 0.1, 0.12, 7, tc.dark), cyl(0.118, 0.118, 0.05, 7, COL.leatherDark, { y: 0.045, z: -0.12, rx: HALF_PI }));
  for (const s of [1, -1]) {
    k.m(rod([0.13 * s, 0.09, 0.1], [0.18 * s, 0.07, 0.21], 0.042, 0.036, 5, COL.orc), ico(0.042, 0, COL.orcDark, { x: 0.18 * s, y: 0.065, z: 0.21 }));
    k.m(rod([0.06 * s, 0.13, -0.05], [0.04 * s, 0.33, -0.05], 0.012, 0.012, 4, COL.leatherDark));
  }
  k.on('head');
  k.m(sphere(0.1, 7, 6, COL.orc, { y: 0.1, z: 0.27, sx: 1.08 }), sphere(0.104, 7, 5, COL.leatherDark, { y: 0.125, z: 0.25, sx: 1.05 }), box(0.12, 0.05, 0.05, COL.orcDark, { y: 0.05, z: 0.345 }));
  k.x(box(0.17, 0.045, 0.03, SWATCH.gold, { y: 0.125, z: 0.355 }));
  for (const s of [1, -1]) k.m(cone(0.03, 0.13, 4, COL.orc, { x: 0.14 * s, y: 0.12, z: 0.25, rz: -1.5 * s }), cone(0.013, 0.055, 4, COL.tusk, { x: 0.04 * s, y: 0.085, z: 0.375 }));
  for (const [leg, s] of [['legL', 1], ['legR', -1]]) {
    k.on(leg);
    k.m(rod([0.06 * s, 0.04, -0.2], [0.07 * s, 0.03, -0.46], 0.055, 0.04, 6, COL.trousers), box(0.07, 0.11, 0.07, COL.boot, { x: 0.07 * s, y: 0.0, z: -0.49 }));
  }
  // A tail of knotted rags.
  k.on('tail');
  k.m(rod(back, [0, 0.24, -0.8], 0.01, 0.01, 4, COL.leatherDark), ...bow(-0.58, tc.main), ...bow(-0.76, CREAM));
  k.on('tailEnd');
  k.m(rod([0, 0.24, -0.8], [0, 0.22, -1.2], 0.01, 0.008, 4, COL.leatherDark), ...bow(-0.95, tc.main), ...bow(-1.14, CREAM));
}

const bow = (z, color) => [1, -1].map((s) => cone(0.05, 0.12, 4, color, { x: 0.06 * s, y: 0.245, z, rz: HALF_PI * s, sz: 0.4 }));

function poseKite(P, u, st, clock, dt) {
  const { b } = this;
  const t = clock + st.seed * 40;
  st.bank = approach(st.bank || 0, Math.max(-0.7, Math.min(0.7, (st.turn || 0) * -0.2)), dt * 4);
  // On the spot it bobs on the wind; under way it leans into it.
  const idle = 1 - st.walk;
  P.move(b.body, 0, 0.07 * Math.sin(t * 1.5), 0);
  P.rot(b.body, -0.2 * idle + 0.05 * st.walk + 0.05 * Math.sin(t * 1.5 + 1), 0, st.bank + (0.05 + 0.1 * idle) * Math.sin(t * 1.1));
  P.rot(b.orc, 0.12 * idle + 0.04 * Math.sin(t * 1.5 - 0.6), 0, -0.35 * st.bank);
  P.rot(b.head, -0.25 + 0.1 * Math.sin(t * 0.8), 0.5 * Math.sin(t * 0.5) * (0.5 + 0.5 * idle), 0);
  const kick = 0.12 + 0.2 * idle;
  P.rot(b.legL, kick * Math.sin(t * 2.6), 0, 0);
  P.rot(b.legR, -kick * Math.sin(t * 2.6), 0, 0);
  P.rot(b.tail, 0.08 * Math.sin(t * 3), 0.3 * Math.sin(t * 2.3) - 0.5 * st.bank, 0);
  P.rot(b.tailEnd, 0.1 * Math.sin(t * 3 - 1), 0.5 * Math.sin(t * 2.3 - 1.1) - 0.4 * st.bank, 0);
  const hit = clamp01(u.flash / 0.12);
  if (hit > 0) P.rot(b.body, -0.2 * hit, 0, 0.25 * hit);
}

export const HUMAN_SCOUTS = {
  scout: makeRig(
    'balloon',
    [
      { name: 'body', pivot: [0, 0.5, 0] },
      { name: 'rotor', parent: 'body', pivot: [0, -0.08, -0.32] },
      { name: 'bag', parent: 'body', pivot: [0, 0.42, 0] },
      { name: 'flag', parent: 'bag', pivot: [0, 1.6, 0] },
      { name: 'scout', parent: 'body', pivot: [0, 0, 0] },
      { name: 'glass', parent: 'scout', pivot: [0, 0.12, 0.04] },
    ],
    { build: buildBalloon, pose: poseBalloon, soft: true, turn: 2.5, scale: 1.05, metrics: { height: 1.85, radius: 0.5 } },
  ),
};

export const ORC_SCOUTS = {
  scout: makeRig(
    'kite',
    [
      { name: 'body', pivot: [0, 0.2, 0] },
      { name: 'orc', parent: 'body', pivot: [0, 0.3, -0.02] },
      { name: 'head', parent: 'orc', pivot: [0, 0.09, 0.2] },
      { name: 'legL', parent: 'orc', pivot: [0.06, 0.04, -0.2] },
      { name: 'legR', parent: 'orc', pivot: [-0.06, 0.04, -0.2] },
      { name: 'tail', parent: 'body', pivot: [0, 0.27, -0.42] },
      { name: 'tailEnd', parent: 'tail', pivot: [0, 0.24, -0.8] },
    ],
    { build: buildKite, pose: poseKite, soft: true, turn: 4, scale: 0.95, metrics: { height: 0.55, radius: 0.5 } },
  ),
};
