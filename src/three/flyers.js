// The flyers: a scout on a great eagle, and a young drake that needs no rider.
//
// y = 0 is the middle of the belly: the unit layer draws them FLY_HEIGHT above
// the ground. Wings are two bones each, an arm and a hand that lags behind the
// beat, with a flat membrane or fan of feathers on both.

import { box, cyl, cone, sphere, ico, polys, mix } from './geo.js';
import { SWATCH } from './palette.js';
import { COL, HALF_PI, TAU, approach, clamp01, inCombat, lerp, makeRig, rod, smooth, strut } from './unit-kit.js';

const PLUME = '#7a5230';
const PLUME_DARK = '#4a3120';
const PLUME_LIGHT = '#b98a55';
const CREAM = '#f3ead6';
const BEAK = '#f2b430';
const SCALE = '#5f8a4e';
const SCALE_DARK = '#3b5c36';
const SCALE_BELLY = '#d3c184';

/** Tapered feathers fanned out along an edge from a to b, trailing back by len(t). */
function feathers(a, b, n, len, w, colors, droop = 0.02) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const x = a[0] + (b[0] - a[0]) * t;
    const y = a[1] + (b[1] - a[1]) * t;
    const z = a[2] + (b[2] - a[2]) * t;
    const l = len(t);
    const out = Math.sign(b[0] - a[0]) * l * 0.42 * t;
    const c = colors(i, t);
    const hw = w / 2;
    // Overlapping blades with a pale tip.
    list.push([c, [x - hw, y, z + 0.02], [x + hw, y, z + 0.02], [x + hw * 1.05 + out * 0.8, y - droop * 0.8, z - l * 0.8], [x - hw * 1.05 + out * 0.8, y - droop * 0.8 - 0.006, z - l * 0.8]]);
    list.push([mix(c, CREAM, 0.4), [x - hw * 1.05 + out * 0.8, y - droop * 0.8 - 0.006, z - l * 0.8], [x + hw * 1.05 + out * 0.8, y - droop * 0.8, z - l * 0.8], [x + out, y - droop, z - l]]);
  }
  return polys(list, true);
}

function buildEagle(k, tc) {
  k.on('body');
  k.m(sphere(0.2, 8, 6, PLUME, { sx: 0.92, sy: 0.85, sz: 1.75 }), sphere(0.17, 7, 5, PLUME_LIGHT, { y: -0.05, z: 0.12, sx: 0.86, sy: 0.8, sz: 1.3 }));
  // Saddle cloth in team colour, with a girth and saddle bags.
  k.m(cyl(0.2, 0.215, 0.24, 8, tc.main, { y: 0.02, z: -0.02, rx: HALF_PI, sz: 0.9 }), cyl(0.207, 0.222, 0.03, 8, tc.light, { y: 0.02, z: 0.09, rx: HALF_PI, sz: 0.9 }), cyl(0.207, 0.222, 0.03, 8, tc.light, { y: 0.02, z: -0.13, rx: HALF_PI, sz: 0.9 }));
  k.m(box(0.17, 0.06, 0.2, SWATCH.leather, { y: 0.205, z: -0.04 }), box(0.15, 0.07, 0.04, COL.leatherDark, { y: 0.245, z: -0.13 }));
  // Tucked talons.
  for (const s of [1, -1]) {
    k.m(cyl(0.05, 0.035, 0.12, 5, PLUME_DARK, { x: 0.09 * s, y: -0.17, z: -0.08, rx: 0.5 }));
    for (const d of [-0.03, 0, 0.03]) k.m(rod([0.09 * s + d, -0.22, -0.08], [0.09 * s + d * 1.6, -0.27, 0.02], 0.014, 0.004, 4, BEAK));
  }
  k.on('tail');
  k.m(feathers([-0.13, 0.0, -0.3], [0.13, 0.0, -0.3], 5, (t) => 0.42 - Math.abs(t - 0.5) * 0.18, 0.075, (i) => (i % 2 ? PLUME_DARK : PLUME)), box(0.2, 0.05, 0.14, PLUME, { y: 0.0, z: -0.3 }));
  k.on('neck');
  k.m(rod([0, 0.04, 0.26], [0, 0.17, 0.46], 0.125, 0.09, 7, CREAM), sphere(0.105, 7, 6, CREAM, { y: 0.2, z: 0.5, sz: 1.15 }));
  k.m(box(0.07, 0.065, 0.11, BEAK, { y: 0.195, z: 0.63 }), cone(0.035, 0.09, 4, BEAK, { y: 0.15, z: 0.69, rx: Math.PI - 0.3 }));
  for (const s of [1, -1]) {
    k.m(box(0.016, 0.03, 0.032, COL.eye, { x: 0.092 * s, y: 0.225, z: 0.55 }), box(0.03, 0.02, 0.08, mix(CREAM, PLUME, 0.4), { x: 0.09 * s, y: 0.252, z: 0.54, rz: -0.25 * s }));
    k.m(strut([0.085 * s, 0.17, 0.58], [0.05 * s, 0.32, 0.12], 0.01, 0.01, COL.leatherDark));
  }
  for (const [x, z] of [[0.05, 0.42], [-0.05, 0.42], [0, 0.39]]) k.m(cone(0.035, 0.13, 4, CREAM, { x, y: 0.26, z, rx: -1.0 }));
  k.m(box(0.2, 0.035, 0.035, tc.main, { y: 0.13, z: 0.415, rx: 0.5 }));
  for (const [arm, hand, s] of [['wingL', 'tipL', 1], ['wingR', 'tipR', -1]]) {
    k.on(arm);
    k.m(rod([0.14 * s, 0.08, 0.12], [0.62 * s, 0.1, 0.16], 0.055, 0.04, 6, PLUME));
    k.m(feathers([0.12 * s, 0.075, 0.1], [0.62 * s, 0.095, 0.13], 7, (t) => 0.4 + 0.05 * t, 0.088, (i) => (i % 2 ? PLUME : mix(PLUME, PLUME_DARK, 0.55))));
    k.m(feathers([0.14 * s, 0.1, 0.13], [0.62 * s, 0.115, 0.16], 6, () => 0.19, 0.094, (i) => (i % 2 ? PLUME_LIGHT : mix(PLUME_LIGHT, PLUME, 0.4)), 0.012));
    k.on(hand);
    k.m(rod([0.62 * s, 0.1, 0.16], [1.02 * s, 0.1, 0.06], 0.04, 0.02, 5, PLUME));
    k.m(feathers([0.6 * s, 0.095, 0.13], [1.02 * s, 0.095, 0.05], 6, (t) => 0.44 + 0.1 * t - 0.1 * t * t, 0.086, (i) => (i % 2 ? PLUME_DARK : mix(PLUME, PLUME_DARK, 0.5))));
    k.m(feathers([0.62 * s, 0.115, 0.16], [0.98 * s, 0.11, 0.08], 5, () => 0.17, 0.085, (i) => (i % 2 ? PLUME_LIGHT : PLUME), 0.012));
    // A painted band so the side shows from above.
    k.m(polys([[tc.main, [0.66 * s, 0.128, 0.13], [0.8 * s, 0.128, 0.1], [0.83 * s, 0.112, -0.1], [0.69 * s, 0.112, -0.07]]], true));
  }
  // The scout: leather, goggles and a short cape.
  k.on('rider');
  for (const s of [1, -1]) k.m(rod([0.06 * s, 0.26, -0.03], [0.17 * s, 0.14, 0.07], 0.05, 0.04, 5, COL.trousers), box(0.06, 0.1, 0.11, COL.boot, { x: 0.185 * s, y: 0.06, z: 0.06 }));
  k.m(cyl(0.085, 0.1, 0.2, 7, tc.main, { y: 0.36, z: -0.05, rx: 0.18 }), cyl(0.104, 0.104, 0.03, 7, COL.leatherDark, { y: 0.275, z: -0.055 }));
  k.m(rod([0.1, 0.42, -0.04], [0.09, 0.3, 0.13], 0.034, 0.028, 5, tc.dark), ico(0.034, 0, SWATCH.skin, { x: 0.09, y: 0.3, z: 0.14 }));
  k.m(polys([[tc.dark, [-0.09, 0.46, -0.1], [0.09, 0.46, -0.1], [0.14, 0.22, -0.29], [-0.14, 0.22, -0.29]]], true));
  k.m(sphere(0.078, 7, 5, SWATCH.skin, { y: 0.525, z: -0.02 }), sphere(0.088, 7, 5, SWATCH.leather, { y: 0.545, z: -0.034 }));
  k.x(box(0.13, 0.036, 0.03, SWATCH.gold, { y: 0.54, z: 0.052 }));
  k.on('arm');
  k.m(rod([-0.1, 0.43, -0.04], [-0.16, 0.36, 0.09], 0.034, 0.03, 5, tc.dark), ico(0.034, 0, SWATCH.skin, { x: -0.16, y: 0.36, z: 0.1 }));
  k.on('weapon');
  k.m(rod([-0.16, 0.34, -0.38], [-0.16, 0.38, 0.52], 0.014, 0.014, 5, SWATCH.woodLight));
  k.x(cone(0.036, 0.15, 4, SWATCH.steel, { x: -0.16, y: 0.384, z: 0.59, rx: HALF_PI }));
  k.m(polys([[tc.light, [-0.16, 0.37, 0.4], [-0.16, 0.37, 0.24], [-0.16, 0.24, 0.3]]], true));
}

/** A leathery wing panel: ribs fan out from `root` to `tips`, with skin sagging between them. */
function membrane(root, tips, color, dark) {
  const list = [];
  for (let i = 0; i + 1 < tips.length; i++) {
    const a = tips[i];
    const b = tips[i + 1];
    const mid = [0, 1, 2].map((j) => (a[j] + b[j]) / 2 * 0.86 + root[j] * 0.14);
    mid[1] -= 0.02;
    list.push([i % 2 ? color : mix(color, dark, 0.3), root, a, mid], [i % 2 ? mix(color, dark, 0.15) : mix(color, dark, 0.4), root, mid, b]);
  }
  return polys(list, true);
}

function buildDrake(k, tc) {
  k.on('body');
  k.m(sphere(0.2, 8, 6, SCALE, { sx: 0.95, sy: 0.9, sz: 1.7 }), sphere(0.17, 7, 5, SCALE_BELLY, { y: -0.055, z: 0.06, sx: 0.9, sy: 0.85, sz: 1.55 }));
  for (let i = 0; i < 4; i++) k.m(cone(0.035, 0.12 - i * 0.008, 4, COL.horn, { y: 0.2 - i * i * 0.006, z: 0.2 - i * 0.14, rx: -0.45, sx: 0.5 }));
  // Harness with a war-paint blanket.
  k.m(cyl(0.2, 0.212, 0.14, 8, tc.main, { y: 0.005, z: -0.02, rx: HALF_PI, sz: 0.93 }), cyl(0.208, 0.22, 0.024, 8, tc.light, { y: 0.005, z: 0.05, rx: HALF_PI, sz: 0.93 }), cyl(0.208, 0.22, 0.024, 8, COL.leatherDark, { y: 0.005, z: -0.09, rx: HALF_PI, sz: 0.93 }));
  for (const s of [1, -1]) {
    k.m(sphere(0.085, 6, 5, SCALE_DARK, { x: 0.13 * s, y: -0.1, z: -0.2, sy: 1.2 }), rod([0.14 * s, -0.17, -0.2], [0.13 * s, -0.26, -0.3], 0.045, 0.03, 5, SCALE_DARK));
    k.m(rod([0.12 * s, -0.08, 0.2], [0.13 * s, -0.2, 0.25], 0.035, 0.026, 5, SCALE_DARK));
    for (const d of [-0.025, 0.025]) k.m(cone(0.014, 0.07, 4, COL.tusk, { x: 0.13 * s + d, y: -0.27, z: -0.27, rx: 2.4 }), cone(0.012, 0.06, 4, COL.tusk, { x: 0.13 * s + d, y: -0.21, z: 0.28, rx: 2.2 }));
  }
  k.on('neck');
  k.m(rod([0, 0.04, 0.24], [0, 0.19, 0.42], 0.125, 0.092, 7, SCALE), rod([0, 0.19, 0.42], [0, 0.27, 0.56], 0.095, 0.085, 7, SCALE), rod([0, -0.01, 0.27], [0, 0.17, 0.47], 0.085, 0.06, 6, SCALE_BELLY));
  for (const [y, z] of [[0.2, 0.29], [0.3, 0.42]]) k.m(cone(0.03, 0.1, 4, COL.horn, { y, z, rx: -0.7, sx: 0.5 }));
  k.m(cyl(0.125, 0.135, 0.04, 8, tc.main, { y: 0.12, z: 0.335, rx: 0.85 }), ico(0.034, 0, SWATCH.gold, { y: 0.02, z: 0.4 }));
  k.on('head');
  k.m(sphere(0.105, 7, 6, SCALE, { y: 0.305, z: 0.6, sz: 1.15 }), box(0.13, 0.075, 0.19, SCALE, { y: 0.315, z: 0.74, rx: 0.08 }), box(0.1, 0.03, 0.05, SCALE_DARK, { y: 0.355, z: 0.81 }));
  for (const s of [1, -1]) {
    k.m(box(0.03, 0.03, 0.09, SCALE_DARK, { x: 0.075 * s, y: 0.38, z: 0.65, rz: 0.3 * s }));
    k.g(box(0.018, 0.028, 0.045, COL.amber, { x: 0.092 * s, y: 0.35, z: 0.67 }));
    k.m(rod([0.055 * s, 0.38, 0.55], [0.11 * s, 0.46, 0.44], 0.03, 0.022, 5, COL.hornDark), rod([0.11 * s, 0.46, 0.44], [0.1 * s, 0.55, 0.38], 0.022, 0.004, 5, COL.tusk));
    k.m(cone(0.013, 0.05, 4, COL.tusk, { x: 0.048 * s, y: 0.268, z: 0.81, rx: Math.PI }));
    k.m(polys([[tc.main, [0.09 * s, 0.34, 0.58], [0.19 * s, 0.38, 0.47], [0.17 * s, 0.29, 0.46], [0.09 * s, 0.26, 0.55]]], true));
  }
  k.on('jaw');
  k.m(box(0.11, 0.035, 0.19, SCALE_DARK, { y: 0.255, z: 0.72 }), box(0.07, 0.012, 0.15, '#c2432e', { y: 0.278, z: 0.72 }));
  k.on('tail');
  k.m(rod([0, 0.01, -0.26], [0, 0.0, -0.56], 0.12, 0.065, 6, SCALE));
  for (const z of [-0.36, -0.5]) k.m(cone(0.028, 0.085, 4, COL.horn, { y: 0.11 + (z + 0.36) * 0.25, z, rx: -0.6, sx: 0.5 }));
  k.on('tailEnd');
  k.m(rod([0, 0.0, -0.55], [0, 0.01, -0.92], 0.066, 0.02, 6, SCALE), polys([[tc.main, [0, 0.03, -0.84], [0.12, 0.02, -1.0], [0, 0.0, -1.16], [-0.12, 0.02, -1.0]]], true), cone(0.022, 0.07, 4, COL.horn, { y: 0.06, z: -0.68, rx: -0.6, sx: 0.5 }));
  for (const [arm, hand, s] of [['wingL', 'tipL', 1], ['wingR', 'tipR', -1]]) {
    const elbow = [0.52 * s, 0.14, 0.24];
    const wrist = [0.6 * s, 0.12, 0.2];
    k.on(arm);
    k.m(rod([0.12 * s, 0.1, 0.1], elbow, 0.05, 0.036, 6, SCALE), cone(0.022, 0.1, 4, COL.tusk, { x: 0.56 * s, y: 0.18, z: 0.29, rx: 0.9 }));
    k.m(membrane([0.13 * s, 0.09, 0.08], [wrist, [0.66 * s, 0.09, -0.18], [0.42 * s, 0.07, -0.38], [0.14 * s, 0.05, -0.3]], tc.main, tc.dark));
    k.m(rod([0.14 * s, 0.1, 0.08], [0.42 * s, 0.075, -0.38], 0.02, 0.01, 4, SCALE_DARK), rod(elbow, [0.66 * s, 0.09, -0.18], 0.026, 0.012, 4, SCALE_DARK));
    k.on(hand);
    k.m(rod([0.52 * s, 0.14, 0.24], [1.08 * s, 0.11, 0.06], 0.036, 0.012, 5, SCALE));
    k.m(membrane([0.54 * s, 0.13, 0.22], [[1.08 * s, 0.11, 0.06], [1.02 * s, 0.09, -0.26], [0.84 * s, 0.08, -0.36], [0.66 * s, 0.09, -0.18]], mix(tc.main, tc.light, 0.25), tc.dark));
    k.m(rod([0.56 * s, 0.135, 0.22], [1.02 * s, 0.095, -0.26], 0.018, 0.007, 4, SCALE_DARK), rod([0.55 * s, 0.135, 0.21], [0.84 * s, 0.085, -0.36], 0.018, 0.007, 4, SCALE_DARK));
  }
}

// The beat they share: a quick push down, a slower lift, and the tips a little late.
function beatWings(P, b, u, st, clock, dt, rate, amp) {
  const w = st.walk;
  st.wing = (st.wing ?? st.seed * TAU) + dt * rate * (0.85 + 0.35 * w);
  const a = st.wing + 0.55 * Math.sin(st.wing);
  // Now and then a glide when under way.
  const glide = w * smooth((Math.sin(clock * 0.7 + st.seed * 31) - 0.55) / 0.3);
  const up = Math.cos(a) * amp * (1 - 0.8 * glide) + 0.12;
  const tip = Math.cos(a - 1.1) * amp * 0.9 * (1 - 0.7 * glide) - 0.05;
  P.rot(b.wingL, 0, 0, up);
  P.rot(b.wingR, 0, 0, -up);
  P.rot(b.tipL, 0, 0, tip);
  P.rot(b.tipR, 0, 0, -tip);
  const lift = -Math.sin(a) * (1 - glide);
  P.move(b.body, 0, lift * -0.055 + 0.05 * Math.sin(clock * 0.9 + st.seed * TAU), 0);
  // Upright when hovering, stretched out when flying; banking into turns.
  st.bank = approach(st.bank || 0, Math.max(-0.5, Math.min(0.5, (st.turn || 0) * -0.14)), dt * 5);
  P.rot(b.body, -0.24 * (1 - w) + 0.06 * w + lift * 0.03, 0, st.bank);
  P.rot(b.tail, 0.18 * (1 - w) - 0.05 * lift, 0.08 * Math.sin(clock * 1.7 + st.seed * 5), 0);
  P.rot(b.neck, 0.22 * (1 - w), 0.3 * Math.sin(clock * 0.45 + st.seed * 19) * (1 - w), 0);
  const hit = clamp01(u.flash / 0.12);
  if (hit > 0) P.rot(b.body, -0.2 * hit, 0, 0.15 * hit);
}

function poseEagle(P, u, st, clock, dt) {
  const { b } = this;
  beatWings(P, b, u, st, clock, dt, 7.2, 0.62);
  P.rot(b.rider, 0.12 * st.walk, 0.25 * Math.sin(clock * 0.6 + st.seed * 11) * (1 - st.walk), 0);
  const fight = inCombat(u);
  st.guard = approach(st.guard, fight ? 1 : 0, dt * 6);
  const g = smooth(st.guard);
  let thrown = 0;
  if (u.attackAnim > 0) thrown = 1 - u.attackAnim / 0.3;
  // The spear goes back over the shoulder, then flies; a new one is drawn.
  const reload = clamp01((u.cooldown || 0) / 0.8);
  P.rot(b.arm, lerp(0, thrown > 0 ? lerp(-2.6, -0.8, smooth(thrown / 0.4)) : -2.2, g), 0, -0.2 * g);
  P.orient(b.weapon, 0.06 - 0.12 * g, 0, 0, 1);
  if (g > 0.5 && (thrown > 0 || reload > 0.55)) P.hide(b.weapon);
}

function poseDrake(P, u, st, clock, dt) {
  const { b } = this;
  beatWings(P, b, u, st, clock, dt, 6.2, 0.6);
  P.rot(b.tailEnd, 0.12 * Math.sin(st.wing - 1.5), 0.25 * Math.sin(clock * 1.7 + st.seed * 5 - 0.8), 0);
  P.rot(b.jaw, 0.08 + 0.05 * Math.sin(clock * 2 + st.seed * 3), 0, 0);
  P.rot(b.head, -0.05, 0, 0);
  const fight = inCombat(u);
  st.guard = approach(st.guard, fight ? 1 : 0, dt * 6);
  const g = smooth(st.guard);
  // Head back for a breath, then it snaps forward with the jaws wide.
  let out = 0;
  if (u.attackAnim > 0) out = Math.sin(Math.PI * clamp01((1 - u.attackAnim / 0.3) * 1.1));
  const breath = g * smooth(1 - (u.cooldown || 0) / 0.45) * (u.attackAnim > 0 ? 0 : 1);
  P.rot(b.neck, -0.4 * breath + 0.35 * out + 0.12 * g, 0, 0);
  P.rot(b.head, 0.25 * breath - 0.15 * out, 0, 0);
  P.rot(b.jaw, 0.65 * out + 0.12 * breath, 0, 0);
}

const WINGS = (x, y, z, tx, ty, tz) => [
  { name: 'wingL', parent: 'body', pivot: [x, y, z] },
  { name: 'tipL', parent: 'wingL', pivot: [tx, ty, tz] },
  { name: 'wingR', parent: 'body', pivot: [-x, y, z] },
  { name: 'tipR', parent: 'wingR', pivot: [-tx, ty, tz] },
];

export const HUMAN_FLYERS = {
  flyer: makeRig(
    'eagle rider',
    [
      { name: 'body', pivot: [0, 0, 0] },
      { name: 'neck', parent: 'body', pivot: [0, 0.04, 0.26] },
      { name: 'tail', parent: 'body', pivot: [0, 0, -0.26] },
      ...WINGS(0.13, 0.08, 0.05, 0.61, 0.1, 0.1),
      { name: 'rider', parent: 'body', pivot: [0, 0.24, -0.04] },
      { name: 'arm', parent: 'rider', pivot: [-0.1, 0.43, -0.04] },
      { name: 'weapon', parent: 'arm', pivot: [-0.16, 0.36, 0.1] },
    ],
    { build: buildEagle, pose: poseEagle, soft: true, turn: 5, scale: 1.08, metrics: { height: 0.6, radius: 0.55 } },
  ),
};

export const ORC_FLYERS = {
  flyer: makeRig(
    'drake',
    [
      { name: 'body', pivot: [0, 0, 0] },
      { name: 'neck', parent: 'body', pivot: [0, 0.04, 0.24] },
      { name: 'head', parent: 'neck', pivot: [0, 0.27, 0.56] },
      { name: 'jaw', parent: 'head', pivot: [0, 0.265, 0.62] },
      { name: 'tail', parent: 'body', pivot: [0, 0.01, -0.24] },
      { name: 'tailEnd', parent: 'tail', pivot: [0, 0, -0.55] },
      ...WINGS(0.12, 0.09, 0.05, 0.55, 0.13, 0.2),
    ],
    { build: buildDrake, pose: poseDrake, soft: true, turn: 5, scale: 1.12, metrics: { height: 0.6, radius: 0.55 } },
  ),
};
