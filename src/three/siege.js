// The siege engines and the crews that push them: a neat timber catapult for the
// humans, and for the orcs a brute of logs and tusks with one big loader.
//
// The arm lies cocked in the model; its rock is a bone of its own, gone from the
// moment it flies until the arm has been winched down again.

import { box, cyl, cone, sphere, ico, dodeca, prism, polys, torus, mix } from './geo.js';
import { SWATCH } from './palette.js';
import { approach, clamp01, COL, HALF_PI, humanFace, inCombat, lerp, loincloth, makeRig, orcFace, rod, smooth, strut, TAU } from './unit-kit.js';

const OAK = mix(SWATCH.wood, SWATCH.woodLight, 0.4);
const ROCK = '#8f8a80';

function wheel(k, x, r, y, z, w, { rim, spoke, spikes }) {
  k.m(cyl(r, r, w, 12, spoke, { x, y, z, rz: HALF_PI }), cyl(r * 0.99, r * 0.99, w * 1.25, 12, rim, { x, y, z, rz: HALF_PI }));
  const face = Math.sign(x) * w * 0.66;
  k.m(cyl(r * 0.76, r * 0.76, w * 0.12, 10, mix(rim, '#000000', 0.5), { x: x + face, y, z, rz: HALF_PI }));
  for (let i = 0; i < 4; i++) k.m(box(w * 0.2, r * 1.56, r * 0.2, spoke, { x: x + face * 1.12, y, z, rx: (i / 4) * Math.PI }));
  k.x(cyl(r * 0.22, r * 0.26, w * 0.5, 7, SWATCH.iron, { x: x + face * 1.35, y, z, rz: HALF_PI }));
  if (spikes) for (let i = 0; i < 6; i++) k.x(cone(0.02, 0.07, 4, SWATCH.iron, { x, y: y + Math.cos((i / 6) * TAU) * r, z: z + Math.sin((i / 6) * TAU) * r, rx: (i / 6) * TAU }));
}

/** One of the crew standing at (x, z), hands forward on the frame. Bones `name`, `nameL`, `nameR`, `nameArms`. */
function crew(k, name, x, z, tc, orc) {
  const skin = orc ? COL.orc : SWATCH.skin;
  for (const s of [1, -1]) {
    k.on(name + (s > 0 ? 'L' : 'R'));
    k.m(cyl(0.05, 0.042, 0.2, 6, COL.trousers, { x: x + 0.065 * s, y: 0.17, z }), box(0.09, 0.075, 0.14, orc ? skin : COL.boot, { x: x + 0.065 * s, y: 0.038, z: z + 0.025 }));
  }
  k.on(name);
  if (orc) {
    k.m(cyl(0.165, 0.14, 0.24, 8, skin, { x, y: 0.4, z }), cyl(0.1, 0.165, 0.06, 8, skin, { x, y: 0.545, z }), cyl(0.15, 0.155, 0.05, 8, SWATCH.leather, { x, y: 0.3, z }));
    k.local({ x, z }, () => loincloth(k, 0.3, 0.16, 0.14, 0.145, tc));
    k.local({ x, y: 0.62, z: z + 0.04 }, () => orcFace(k, 0, 0, skin, COL.orcDark, { r: 0.1 }));
    k.m(sphere(0.108, 7, 5, tc.main, { x, y: 0.655, z: z + 0.022, sy: 0.75 }), cyl(0.112, 0.112, 0.025, 8, tc.light, { x, y: 0.645, z: z + 0.028 }));
    k.m(box(0.24, 0.05, 0.17, tc.main, { x, y: 0.53, z }));
  } else {
    k.m(cyl(0.105, 0.135, 0.25, 7, tc.main, { x, y: 0.37, z }), cyl(0.137, 0.139, 0.035, 7, COL.leatherDark, { x, y: 0.31, z }), cyl(0.12, 0.146, 0.05, 7, tc.dark, { x, y: 0.245, z }));
    k.local({ x, y: 0.58, z }, () => humanFace(k, 0, 0, { r: 0.098 }));
    k.x(cyl(0.05, 0.118, 0.075, 8, SWATCH.steel, { x, y: 0.645, z }), cyl(0.15, 0.15, 0.018, 8, SWATCH.iron, { x, y: 0.612, z }));
  }
  k.on(name + 'Arms');
  for (const s of [1, -1]) {
    const r = orc ? 0.052 : 0.042;
    k.m(rod([x + (orc ? 0.18 : 0.13) * s, orc ? 0.5 : 0.46, z], [x + 0.1 * s, 0.36, z + 0.21], r, r * 0.8, 6, orc ? skin : tc.main), ico(r, 0, skin, { x: x + 0.1 * s, y: 0.35, z: z + 0.225 }));
  }
}

const boulder = (k, y, z, r) => k.m(dodeca(r, ROCK, { y, z, rx: 0.4, ry: 0.7 }), ico(r * 0.5, 0, mix(ROCK, '#ffffff', 0.15), { x: r * 0.5, y: y + r * 0.45, z: z + r * 0.2 }));

function buildCatapult(k, tc) {
  k.on('base');
  for (const s of [1, -1]) {
    k.m(box(0.075, 0.095, 0.98, OAK, { x: 0.19 * s, y: 0.24, z: 0.05 }), box(0.082, 0.05, 0.12, SWATCH.ironDark, { x: 0.19 * s, y: 0.24, z: 0.5 }));
    // A-frame that stops the arm.
    k.m(strut([0.185 * s, 0.27, -0.1], [0.15 * s, 0.74, 0.16], 0.06, 0.06, OAK), strut([0.185 * s, 0.27, 0.42], [0.15 * s, 0.74, 0.18], 0.06, 0.06, SWATCH.wood));
    k.x(ico(0.028, 0, SWATCH.iron, { x: 0.222 * s, y: 0.28, z: -0.1 }), ico(0.028, 0, SWATCH.iron, { x: 0.222 * s, y: 0.28, z: 0.42 }));
    // Team shields on the flanks.
    k.m(prism([[-0.1, 0.07], [0.1, 0.07], [0.1, -0.03], [0, -0.1], [-0.1, -0.03]], 0.03, tc.main, { x: 0.238 * s, y: 0.32, z: 0.17, ry: HALF_PI }), prism([[-0.03, 0.07], [0.03, 0.07], [0.03, -0.075], [0, -0.095], [-0.03, -0.075]], 0.036, tc.light, { x: 0.238 * s, y: 0.32, z: 0.17, ry: HALF_PI }));
  }
  for (const z of [-0.4, 0.1, 0.5]) k.m(box(0.42, 0.07, 0.07, SWATCH.wood, { y: 0.24, z }));
  k.m(cyl(0.04, 0.04, 0.4, 7, SWATCH.woodDark, { y: 0.745, z: 0.17, rz: HALF_PI }), cyl(0.06, 0.06, 0.17, 7, SWATCH.leather, { y: 0.745, z: 0.17, rz: HALF_PI }));
  // Twisted rope skein around the pivot.
  k.m(cyl(0.062, 0.062, 0.3, 8, COL.linenDark, { y: 0.31, z: 0.1, rz: HALF_PI }));
  for (const x of [-0.115, 0.115]) k.x(cyl(0.075, 0.075, 0.025, 8, SWATCH.iron, { x, y: 0.31, z: 0.1, rz: HALF_PI }));
  k.m(rod([0.15, 0.74, 0.17], [0.15, 1.04, 0.14], 0.012, 0.01, 4, SWATCH.woodDark), polys([[tc.main, [0.15, 1.03, 0.14], [0.15, 0.89, 0.14], [0.15, 0.94, -0.12]], [tc.light, [0.151, 0.98, 0.14], [0.151, 0.94, 0.14], [0.151, 0.95, -0.03]]], true));
  k.on('winch');
  k.m(cyl(0.042, 0.042, 0.34, 7, SWATCH.woodDark, { y: 0.31, z: -0.36, rz: HALF_PI }));
  for (const s of [1, -1]) k.m(box(0.022, 0.24, 0.022, SWATCH.woodLight, { x: 0.235 * s, y: 0.31, z: -0.36 }), box(0.022, 0.022, 0.24, SWATCH.woodLight, { x: 0.235 * s, y: 0.31, z: -0.36 }));
  k.on('arm');
  k.m(strut([0, 0.31, 0.12], [0, 0.4, -0.42], 0.07, 0.075, SWATCH.woodLight));
  for (const z of [-0.05, -0.25]) k.m(box(0.08, 0.085, 0.045, COL.linenDark, { y: 0.34 + (0.05 - z) * 0.11, z, rx: 0.16 }));
  k.m(cyl(0.13, 0.085, 0.07, 9, SWATCH.wood, { y: 0.43, z: -0.46 }), cyl(0.134, 0.134, 0.022, 9, SWATCH.ironDark, { y: 0.462, z: -0.46 }));
  k.on('rock');
  boulder(k, 0.51, -0.46, 0.105);
  const style = { rim: SWATCH.woodDark, spoke: SWATCH.woodLight };
  k.on('axleF').m(cyl(0.024, 0.024, 0.62, 6, SWATCH.woodDark, { y: 0.18, z: 0.36, rz: HALF_PI }));
  for (const s of [1, -1]) wheel(k, 0.3 * s, 0.18, 0.18, 0.36, 0.07, style);
  k.on('axleB').m(cyl(0.024, 0.024, 0.62, 6, SWATCH.woodDark, { y: 0.18, z: -0.24, rz: HALF_PI }));
  for (const s of [1, -1]) wheel(k, 0.3 * s, 0.18, 0.18, -0.24, 0.07, style);
  crew(k, 'a', 0.17, -0.66, tc, false);
  crew(k, 'b', -0.17, -0.7, tc, false);
}

function buildRockLobber(k, tc) {
  const log = SWATCH.bark;
  k.on('base');
  for (const s of [1, -1]) {
    k.m(rod([0.2 * s, 0.27, -0.46], [0.18 * s, 0.25, 0.56], 0.068, 0.056, 6, log), cyl(0.052, 0.052, 1.045, 6, SWATCH.woodLight, { x: 0.19 * s, y: 0.26, z: 0.05, rx: HALF_PI - 0.02 }));
    // Two great tusks make the frame.
    k.m(rod([0.2 * s, 0.28, 0.32], [0.29 * s, 0.56, 0.3], 0.062, 0.05, 6, COL.hornDark), rod([0.29 * s, 0.56, 0.3], [0.22 * s, 0.82, 0.2], 0.05, 0.034, 6, COL.horn), rod([0.22 * s, 0.82, 0.2], [0.09 * s, 0.97, 0.12], 0.034, 0.008, 6, COL.tusk));
    k.m(strut([0.2 * s, 0.28, -0.06], [0.25 * s, 0.66, 0.24], 0.05, 0.05, SWATCH.wood));
    k.m(box(0.02, 0.17, 0.3, tc.main, { x: 0.262 * s, y: 0.38, z: 0.04, rz: 0.1 * s }), box(0.024, 0.035, 0.3, tc.light, { x: 0.258 * s, y: 0.32, z: 0.04, rz: 0.1 * s }));
  }
  for (const z of [-0.38, 0.12, 0.48]) k.m(cyl(0.045, 0.045, 0.5, 6, SWATCH.wood, { y: 0.27, z, rz: HALF_PI }));
  k.m(cyl(0.05, 0.05, 0.5, 6, SWATCH.woodDark, { y: 0.68, z: 0.25, rz: HALF_PI }), cyl(0.075, 0.075, 0.2, 7, HIDE, { y: 0.68, z: 0.25, rz: HALF_PI }));
  k.m(cyl(0.07, 0.07, 0.34, 7, COL.burlapDark, { y: 0.33, z: 0.1, rz: HALF_PI }));
  // A horned skull snarls from the front.
  k.m(ico(0.12, 1, COL.tusk, { y: 0.33, z: 0.6, sy: 0.85 }), box(0.12, 0.09, 0.12, COL.tusk, { y: 0.26, z: 0.66, shade: -0.06 }));
  for (const s of [1, -1]) k.m(ico(0.034, 0, COL.eye, { x: 0.05 * s, y: 0.345, z: 0.69 }), rod([0.09 * s, 0.38, 0.6], [0.21 * s, 0.42, 0.62], 0.034, 0.026, 5, COL.hornDark), rod([0.21 * s, 0.42, 0.62], [0.26 * s, 0.54, 0.68], 0.026, 0.004, 5, COL.horn));
  // Spare rocks in a hide sling.
  k.on('winch');
  k.m(cyl(0.05, 0.05, 0.4, 6, SWATCH.woodDark, { y: 0.34, z: -0.32, rz: HALF_PI }));
  for (const s of [1, -1]) k.m(rod([0.27 * s, 0.22, -0.32], [0.27 * s, 0.46, -0.32], 0.018, 0.018, 5, COL.horn), rod([0.27 * s, 0.34, -0.44], [0.27 * s, 0.34, -0.2], 0.018, 0.018, 5, COL.horn));
  k.on('arm');
  k.m(rod([0, 0.33, 0.14], [0.01, 0.42, -0.44], 0.055, 0.04, 6, SWATCH.woodLight));
  for (const z of [0.0, -0.16, -0.3]) k.m(cyl(0.056, 0.056, 0.04, 6, COL.burlap, { y: 0.35 - z * 0.15, z, rx: HALF_PI + 0.15 }));
  // Three claws hold the rock.
  for (const [x, z, r] of [[-0.12, -0.5, 0], [0.12, -0.5, 0], [0, -0.62, 0]]) k.m(rod([0, 0.42, -0.45], [x, 0.44, z], 0.036, 0.028, 5, COL.hornDark), rod([x, 0.44, z], [x * 1.1, 0.58, z * 1.02 + r], 0.028, 0.005, 5, COL.horn));
  k.m(polys([[HIDE, [-0.12, 0.45, -0.5], [0, 0.42, -0.4], [0.12, 0.45, -0.5], [0, 0.45, -0.62]]], true));
  k.on('rock');
  boulder(k, 0.53, -0.5, 0.125);
  const style = { rim: SWATCH.ironDark, spoke: SWATCH.wood, spikes: true };
  k.on('axleF').m(cyl(0.03, 0.03, 0.66, 6, log, { y: 0.2, z: 0.36, rz: HALF_PI }));
  for (const s of [1, -1]) wheel(k, 0.33 * s, 0.2, 0.2, 0.36, 0.085, style);
  k.on('axleB').m(cyl(0.03, 0.03, 0.66, 6, log, { y: 0.2, z: -0.24, rz: HALF_PI }));
  for (const s of [1, -1]) wheel(k, 0.33 * s, 0.2, 0.2, -0.24, 0.085, style);
  k.x(torus(0.05, 0.012, 4, 7, SWATCH.iron, { y: 0.28, z: -0.5 }));
  crew(k, 'a', 0, -0.72, tc, true);
}

const HIDE = '#a97f4e';

/** Any engine with a crew. Returns how far the arm is up, for engines that bend theirs. */
export function poseEngine(P, u, st, clock, dt) {
  const { b } = this;
  const w = st.walk;
  const roll = (u.walkAnim || 0) / this.wheel;
  P.rot(b.axleF, roll, 0, 0);
  P.rot(b.axleB, roll, 0, 0);
  const jolt = Math.sin(roll * 3 + st.seed * 9) * w;
  P.move(b.base, 0, 0.007 * Math.abs(jolt), 0);
  P.rot(b.base, 0.012 * jolt, 0, 0.01 * Math.sin(roll * 2.1) * w);

  // The shot: the arm whips over, hits the bar, then is winched back down.
  const cd = u.def?.cooldown || 3;
  const left = clamp01((u.cooldown || 0) / cd);
  let up = 0;
  let buck = 0;
  if (u.attackAnim > 0) {
    const s = 1 - u.attackAnim / 0.3;
    up = Math.min(1, (s / 0.35) ** 2) - 0.12 * Math.sin(clamp01((s - 0.35) / 0.65) * Math.PI);
    buck = Math.sin(clamp01((s - 0.25) / 0.75) * Math.PI);
  } else up = smooth((left - 0.22) / 0.6);
  P.rot(b.arm, 1.5 * up, 0, 0);
  P.rot(b.base, 0.09 * buck, 0, 0);
  P.move(b.base, 0, 0.03 * buck, 0.03 * buck);
  P.rot(b.winch, u.attackAnim > 0 ? -up * 6 : up * 9, 0, 0);
  if (u.attackAnim > 0 ? 1 - u.attackAnim / 0.3 > 0.3 : left > 0.24) P.hide(b.rock);

  // The crew: heads down and pushing, or hauling at the winch.
  const winding = u.attackAnim > 0 ? 0 : clamp01(left * 6) * clamp01((1 - left) * 8) * (1 - w);
  st.guard = approach(st.guard, inCombat(u) ? 1 : 0, dt * 5);
  for (const [i, n] of this.crew.entries()) {
    const ph = (u.walkAnim || 0) * (TAU / 0.72) + i * 2.4;
    const s = Math.sin(ph);
    P.rot(b[n + 'L'], -0.65 * s * w, 0, 0);
    P.rot(b[n + 'R'], 0.65 * s * w, 0, 0);
    P.move(b[n], 0, 0.02 * Math.abs(Math.cos(ph)) * w, 0);
    P.rot(b[n], 0.22 * w, 0.06 * s * w, 0);
    const heave = Math.sin(clock * 9 + i * Math.PI);
    P.rot(b[n], (0.12 + 0.12 * heave) * winding, 0, 0);
    P.rot(b[n + 'Arms'], lerp(0.15 * w, 0.35 * heave, winding), 0, 0);
    // Cover your ears.
    P.rot(b[n], -0.22 * buck, 0, 0);
    P.rot(b[n], 0, 0, 0.02 * Math.sin(clock * 1.9 + i * 2 + st.seed * 6) * (1 - w));
    P.rot(b[n + 'Arms'], 0.35 * (1 - w) * (1 - winding) * (1 - st.guard), 0, 0);
  }
  return up;
}

const man = (n, x, z, h) => [
  { name: n, pivot: [x, 0.27, z] },
  { name: n + 'L', pivot: [x + 0.065, 0.27, z] },
  { name: n + 'R', pivot: [x - 0.065, 0.27, z] },
  { name: n + 'Arms', parent: n, pivot: [x, h, z] },
];

const frame = (y, axle) => [
  { name: 'base', pivot: [0, 0.2, 0.05] },
  { name: 'arm', parent: 'base', pivot: [0, y, 0.1] },
  { name: 'rock', parent: 'arm', pivot: [0, 0.51, -0.46] },
  { name: 'winch', parent: 'base', pivot: [0, y, -0.34] },
  { name: 'axleF', pivot: [0, axle, 0.36] },
  { name: 'axleB', pivot: [0, axle, -0.24] },
];

export const HUMAN_SIEGE = {
  catapult: makeRig('catapult', [...frame(0.31, 0.18), ...man('a', 0.17, -0.66, 0.46), ...man('b', -0.17, -0.7, 0.46)], {
    build: buildCatapult,
    pose: poseEngine,
    crew: ['a', 'b'],
    wheel: 0.18,
    turn: 5,
    optional: ['rock', 'a', 'aL', 'aR', 'aArms', 'b', 'bL', 'bR', 'bArms'],
    metrics: { height: 0.95, radius: 0.55 },
  }),
};

export const ORC_SIEGE = {
  catapult: makeRig('rock lobber', [...frame(0.33, 0.2), ...man('a', 0, -0.72, 0.5)], {
    build: buildRockLobber,
    pose: poseEngine,
    crew: ['a'],
    wheel: 0.2,
    turn: 5,
    optional: ['rock', 'a', 'aL', 'aR', 'aArms'],
    metrics: { height: 1.0, radius: 0.58 },
  }),
};
