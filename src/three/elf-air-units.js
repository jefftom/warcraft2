// The elves in the air: the Dandelion Drifter, a scout on a swing under a seed
// that goes where the wind goes (or so she says), and the Moth Rider with a bow.
//
// As in flyers.js, y = 0 is the lowest part that matters: the swing's seat for the
// one, the middle of the belly for the other.

import { box, cone, cyl, ico, mix, polys, sphere } from './geo.js';
import { clamp01, HALF_PI, approach, inCombat, makeRig, rod, smooth, strut, TAU } from './unit-kit.js';
import { around, bowBones, bowShape, buildBow, CREAM, CREAM_DARK, elfFace, elfHair, HAIR, LEATHER, LEATHER_DARK, leaf, poseBow, quiver, SILVER, SKIN, TEAM_LEAF, tube, WOOD, WOOD_LIGHT } from './elf-unit-kit.js';

const DOWN = '#fbf8ee';
const DOWN_DARK = '#dcd6c4';
const SEED = '#8a5f35';
const ROPE = '#d9c48e';

// ---- the Dandelion Drifter --------------------------------------------------------------

const STALK = 1.02; // where the hairs spread out

/** One hair of the parachute, from the stalk outward, with a tuft at its end. */
function hair(k, a, r, y0, y1, tuft, color) {
  const at = (rr, y, off = 0) => [Math.sin(a) * rr + Math.cos(a) * off, y, Math.cos(a) * rr - Math.sin(a) * off];
  k.m(rod(at(0.02, y0), at(r, y1), 0.012, 0.007, 3, DOWN_DARK));
  const list = [];
  for (let i = 0; i < 5; i++) {
    // Down that spreads out flat, like the spokes of half a wheel.
    const b = a + (i - 2) * 0.62;
    const [x, y, z] = at(r - 0.02, y1);
    const [dx, dz] = [Math.sin(b), Math.cos(b)];
    const w = 0.032;
    list.push([i % 2 ? color : mix(color, DOWN_DARK, 0.45), [x, y, z], [x + dx * tuft * 0.6 + dz * w, y + 0.03, z + dz * tuft * 0.6 - dx * w], [x + dx * tuft, y + 0.05, z + dz * tuft], [x + dx * tuft * 0.6 - dz * w, y + 0.03, z + dz * tuft * 0.6 + dx * w]]);
  }
  k.m(polys(list, true));
}

function buildDrifter(k, tc) {
  k.on('body');
  // The seed: barbed and brown, with a rope round it for the swing.
  k.m(cyl(0.034, 0.06, 0.13, 7, SEED, { y: 0.7 }), cyl(0.06, 0.02, 0.17, 7, mix(SEED, '#000000', 0.25), { y: 0.55 }), cyl(0.064, 0.064, 0.03, 7, tc.main, { y: 0.64 }));
  for (const a of around(6, (x) => x)) k.m(cone(0.013, 0.07, 3, SEED, { x: Math.sin(a) * 0.055, y: 0.7, z: Math.cos(a) * 0.055, rx: 0.7 * Math.cos(a), rz: -0.7 * Math.sin(a) }));
  k.m(rod([0, 0.75, 0], [0, STALK, 0], 0.016, 0.012, 5, WOOD_LIGHT));
  k.on('crown');
  // A star of cloth in the team's color is sewn in between the hairs, for the steering.
  const star = around(8, (a, i) => {
    const p = (r, b, y) => [Math.sin(b) * r, STALK + y, Math.cos(b) * r];
    const h = TAU / 16;
    return [i % 2 ? tc.main : mix(tc.main, tc.light, 0.45), p(0, a, 0.03), p(0.22, a - h, 0.1), p(0.32, a, 0.16), p(0.22, a + h, 0.1)];
  });
  k.m(polys(star, true));
  for (const a of around(14, (x) => x)) hair(k, a, 0.42, STALK, STALK + 0.2 + 0.03 * Math.sin(a * 4), 0.18, DOWN);
  for (const a of around(8, (x) => x, 0.2)) hair(k, a, 0.22, STALK + 0.02, STALK + 0.3, 0.13, DOWN);
  for (const [name, x, z, l] of [['ribL', 0.42, 0.04, 0.62], ['ribR', -0.39, -0.12, 0.72]]) {
    k.on(name);
    const y = STALK + 0.16;
    const list = [];
    for (let i = 0; i < 4; i++) {
      const p = (j, w) => [x + w * 0.036 * (1 - j * 0.1), y - (j / 4) * l, z - 0.05 * Math.sin(j * 1.7) - j * 0.02];
      list.push([i % 2 ? tc.main : tc.light, p(i, -1), p(i + 1, -1), p(i + 1, 1), p(i, 1)]);
    }
    k.m(polys(list, true));
  }
  k.on('swing');
  for (const s of [1, -1]) k.m(rod([0.02 * s, 0.64, 0], [0.135 * s, 0.0, 0], 0.009, 0.009, 4, ROPE));
  k.m(box(0.3, 0.025, 0.13, WOOD_LIGHT, { y: -0.005 }), box(0.31, 0.012, 0.1, tc.main, { y: 0.012 }));
  // The one on it is no bigger than need be.
  const skin = SKIN.brown;
  const hairs = HAIR.copper;
  k.local({ y: -0.24, s: 0.72 }, () => {
    for (const s of [1, -1]) k.m(strut([0.055 * s, 0.37, 0.02], [0.06 * s, 0.35, 0.2], 0.075, 0.075, CREAM_DARK));
    k.m(cyl(0.11, 0.13, 0.13, 8, tc.main, { y: 0.41 }), cyl(0.112, 0.104, 0.15, 8, tc.main, { y: 0.52 }), cyl(0.117, 0.119, 0.03, 8, LEATHER, { y: 0.455 }), cyl(0.06, 0.112, 0.04, 8, CREAM, { y: 0.61 }));
    // Her left hand holds on to the rope.
    k.m(rod([0.13, 0.57, 0], [0.18, 0.72, 0.04], 0.04, 0.034, 5, CREAM), ico(0.038, 0, skin, { x: 0.185, y: 0.735, z: 0.04 }));
  });
  k.on('legs').local({ y: -0.24, s: 0.72 }, () => {
    for (const s of [1, -1]) k.m(rod([0.06 * s, 0.36, 0.2], [0.062 * s, 0.17, 0.2], 0.036, 0.03, 5, CREAM_DARK), box(0.068, 0.08, 0.12, LEATHER_DARK, { x: 0.062 * s, y: 0.14, z: 0.22 }));
  });
  k.on('head').local({ y: -0.24, s: 0.72 }, () => {
    elfFace(k, 0.73, 0.01, { skin, hair: hairs, ear: 0.22, small: true });
    elfHair(k, 0.73, 0.01, hairs);
    k.m(tube([[0, 0.78, -0.11], [0, 0.7, -0.19], [0, 0.55, -0.2]], [0.045, 0.05, 0.004], 5, hairs));
  });
  k.on('glass').local({ y: -0.24, s: 0.72 }, () => {
    k.m(rod([-0.13, 0.57, 0], [-0.085, 0.69, 0.17], 0.04, 0.034, 5, CREAM), ico(0.038, 0, skin, { x: -0.075, y: 0.705, z: 0.19 }));
    k.x(cyl(0.022, 0.027, 0.13, 7, '#c79a45', { x: -0.04, y: 0.742, z: 0.18, rx: HALF_PI }), cyl(0.03, 0.036, 0.13, 7, SILVER, { x: -0.04, y: 0.742, z: 0.3, rx: HALF_PI }));
  });
}

function poseDrifter(P, u, st, clock, dt) {
  const { b } = this;
  const t = clock + st.seed * 40;
  st.lag = approach(st.lag || 0, st.walk, dt * 1.6);
  const { lag } = st;
  const idle = 1 - lag;
  // The parachute goes ahead, the swing swings after it.
  P.move(b.body, 0, 0.08 * Math.sin(t * 0.8), 0);
  P.rot(b.body, 0.16 * lag + 0.04 * Math.sin(t * 0.9), 0, 0.05 * Math.sin(t * 0.7));
  P.rot(b.crown, 0.1 * lag + 0.03 * Math.sin(t * 1.3), 0.25 * Math.sin(t * 0.17), 0.03 * Math.sin(t * 1.1));
  const breathe = 1 + 0.025 * Math.sin(t * 1.6);
  P.scale(b.crown, breathe, 2 - breathe, breathe);
  for (const [j, off] of [[b.ribL, 0], [b.ribR, 1.9]]) P.rot(j, 0.85 * lag + 0.16 * Math.sin(t * 2.1 + off) + 0.08 * Math.sin(t * 5.3 + off) * (0.4 + lag), 0.5 * Math.sin(t * 0.8 + off), 0.16 * Math.sin(t * 1.7 + off));
  P.rot(b.swing, 0.16 * Math.sin(t * 1.5) * (0.4 + 0.6 * idle) - 0.1 * lag, 0.2 * Math.sin(t * 0.4) * idle, 0);
  P.rot(b.legs, -0.35 * Math.sin(t * 1.5 + 0.7) * (0.3 + 0.7 * idle) + 0.35 * lag, 0, 0);
  // Every now and then the spyglass goes up, and round.
  const looking = smooth((Math.sin(t * 0.5) + 0.75) * 2.5);
  const look = 0.7 * Math.sin(t * 0.42) * (1 - 0.7 * lag);
  P.rot(b.head, 0.16 + 0.08 * Math.sin(t * 0.6), look, 0);
  P.rot(b.glass, 0.16 + 0.9 * (1 - looking), look * looking, 0);
  const hit = clamp01(u.flash / 0.12);
  if (hit > 0) P.rot(b.body, 0.14 * hit, 0, 0.25 * hit);
}

// ---- the Moth Rider ------------------------------------------------------------------------

const DUST = '#b79468';
const DUST_DARK = '#7d5d3f';
const FUR = '#f4ead0';

const RIDER = { y: 0.1, z: -0.03, s: 0.76 };
const seat = ([x, y, z]) => [x * RIDER.s, RIDER.y - 0.22 + y * RIDER.s, RIDER.z + z * RIDER.s];
const RIDER_HAND = [0.165, 0.335, 0];
const MOTH_BOW = bowShape(RIDER_HAND, 0.4, 0.1, 0.03);

/** A wing from its outline: a soft panel with a dark hem, paler toward the root. */
function panel(k, outline, root, s, rows) {
  const at = ([x, z], y, m) => [(root[0] + (x - root[0]) * m) * s, y, root[1] + (z - root[1]) * m];
  const list = [];
  for (let i = 0; i + 1 < outline.length; i++) {
    for (const [m0, m1, color] of rows) {
      const c = i % 2 ? color : mix(color, DUST_DARK, 0.1);
      const y = (x, m) => 0.055 + 0.03 * Math.sin(m * 2.4) + (x[0] > 0.5 ? 0.012 : 0);
      list.push([c, at(outline[i], y(outline[i], m0), m0), at(outline[i], y(outline[i], m1), m1), at(outline[i + 1], y(outline[i + 1], m1), m1), at(outline[i + 1], y(outline[i + 1], m0), m0)]);
    }
  }
  k.m(polys(list, true));
}

/** An eye spot that looks up: rings of cream, dark and the team's color round a dark heart. */
function eye(k, x, y, z, r, tc) {
  for (const [rr, c, dy] of [[1, DUST_DARK, 0], [0.88, tc.main, 0.004], [0.5, CREAM, 0.008], [0.32, '#3a2a22', 0.012]]) k.m(polys([[c, ...around(9, (a) => [x + Math.sin(a) * r * rr, y + dy, z + Math.cos(a) * r * rr * 0.92])]]));
  // Seen from below as well.
  k.m(polys([[tc.main, ...around(7, (a) => [x + Math.sin(a) * r * 0.85, y - 0.05, z - Math.cos(a) * r * 0.8])]]));
}

const FORE = [[0.1, 0.24], [0.4, 0.42], [0.74, 0.46], [1.0, 0.36], [1.03, 0.2], [0.9, 0.02], [0.68, -0.1], [0.4, -0.12], [0.1, 0.0]];
const HIND = [[0.1, 0.02], [0.42, 0.0], [0.7, -0.14], [0.76, -0.34], [0.62, -0.54], [0.4, -0.6], [0.2, -0.46], [0.08, -0.22]];

function buildMoth(k, tc) {
  k.on('body');
  k.m(sphere(0.17, 8, 5, FUR, { sx: 0.98, sy: 0.9, sz: 1.15, z: 0.06 }), sphere(0.13, 7, 4, DUST, { y: -0.01, z: -0.14, sz: 1.2 }));
  // A collar of fur, all points.
  for (const a of around(8, (x) => x, 0.35)) k.m(cone(0.066, 0.17, 3, Math.cos(a * 2) > 0 ? CREAM : CREAM_DARK, { x: Math.sin(a) * 0.12, y: 0.02 + Math.cos(a) * 0.11, z: 0.21, rx: HALF_PI - 0.75 * Math.cos(a), rz: -0.7 * Math.sin(a) }));
  k.m(cyl(0.178, 0.186, 0.17, 9, tc.main, { y: 0.0, z: -0.02, rx: HALF_PI, sz: 0.94 }), cyl(0.186, 0.189, 0.022, 9, tc.light, { y: 0.0, z: -0.09, rx: HALF_PI, sz: 0.94 }), box(0.15, 0.045, 0.17, LEATHER, { y: 0.175, z: -0.02 }));
  for (const s of [1, -1]) for (const [z, l] of [[0.14, 0.1], [-0.04, 0.12]]) k.m(tube([[0.09 * s, -0.12, z], [(0.09 + l) * s, -0.2, z + 0.05], [(0.07 + l) * s, -0.29, z + 0.02]], [0.014, 0.01, 0.001], 3, DUST_DARK));
  k.on('tail');
  k.m(sphere(0.125, 8, 5, FUR, { y: -0.02, z: -0.33, sz: 1.5, sy: 0.88 }), cone(0.075, 0.18, 7, DUST, { y: -0.03, z: -0.55, rx: -HALF_PI }));
  k.m(cyl(0.121, 0.123, 0.06, 7, DUST, { y: -0.02, z: -0.35, rx: HALF_PI, sz: 0.9 }));
  k.on('neck');
  k.m(sphere(0.105, 7, 5, FUR, { y: 0.03, z: 0.33 }), sphere(0.045, 6, 4, CREAM_DARK, { y: -0.01, z: 0.43 }));
  for (const s of [1, -1]) {
    k.m(ico(0.047, 0, '#2b2024', { x: 0.075 * s, y: 0.05, z: 0.395 }), box(0.012, 0.014, 0.01, '#ffffff', { x: 0.088 * s, y: 0.075, z: 0.432 }));
    // Feelers like two combs.
    const p = [[0.04, 0.12, 0.38], [0.13, 0.22, 0.5], [0.25, 0.26, 0.58]];
    const side = ([x, y, z]) => [x * s, y, z];
    k.m(tube(p.map(side), [0.014, 0.012, 0.006], 4, DUST_DARK));
    const comb = [];
    for (let i = 0; i < 4; i++) {
      const f = 0.25 + i * 0.22;
      const [q0, q1] = f < 0.5 ? [p[0], p[1]] : [p[1], p[2]];
      const g = (f % 0.5) * 2;
      const c = side(q0.map((v, d) => v + (q1[d] - v) * g));
      const l = 0.085 - Math.abs(i - 2) * 0.014;
      for (const d of [1, -1]) comb.push([DUST, c, [c[0] + 0.02 * s, c[1], c[2] + 0.02], [c[0] + (d > 0 ? 0.05 : -0.015) * s, c[1] - 0.01, c[2] + (d > 0 ? -l * 0.75 : l)]]);
    }
    k.m(polys(comb, true));
  }
  for (const s of [1, -1]) {
    const rows = [[0.12, 0.5, mix(FUR, DUST, 0.35)], [0.5, 0.86, FUR], [0.86, 1, DUST]];
    // The outer half of the forewing is a bone of its own; both draw their share of the same shape.
    k.on(s > 0 ? 'wingL' : 'wingR');
    panel(k, [FORE[0], FORE[1], [0.56, 0.435]], [0.1, 0.12], s, rows);
    panel(k, [[0.56, 0.435], [0.55, -0.11]], [0.1, 0.12], s, [rows[0], [0.5, 1, FUR]]);
    panel(k, [[0.55, -0.11], FORE[7], FORE[8]], [0.1, 0.12], s, rows);
    k.on(s > 0 ? 'tipL' : 'tipR');
    panel(k, [[0.55, 0.435], FORE[2], FORE[3], FORE[4], FORE[5], FORE[6], [0.54, -0.11]], [0.53, 0.15], s, [[0, 0.8, FUR], [0.8, 1, DUST]]);
    eye(k, 0.765 * s, 0.112, 0.19, 0.165, tc);
    k.on(s > 0 ? 'hindL' : 'hindR');
    panel(k, HIND, [0.14, -0.12], s, [[0, 0.82, mix(FUR, DUST, 0.12)], [0.82, 1, DUST]]);
    eye(k, 0.52 * s, 0.108, -0.32, 0.125, tc);
  }
  // The rider sits well forward, a short cloak over the saddle.
  const skin = SKIN.pale;
  const local = (fn) => k.local({ y: RIDER.y - 0.22, z: RIDER.z, s: RIDER.s }, fn);
  k.on('rider');
  local(() => {
    for (const s of [1, -1]) k.m(strut([0.06 * s, 0.41, 0], [0.2 * s, 0.33, 0.1], 0.075, 0.07, CREAM_DARK), strut([0.205 * s, 0.34, 0.1], [0.215 * s, 0.17, 0.02], 0.055, 0.06, LEATHER_DARK));
    k.m(cyl(0.112, 0.094, 0.16, 8, tc.main, { y: 0.52 }), cyl(0.1, 0.103, 0.032, 8, LEATHER, { y: 0.445 }), cyl(0.062, 0.115, 0.04, 8, CREAM, { y: 0.61 }));
    k.local({ x: -0.08, y: 0.5, z: -0.17, rz: 0.4, rx: -0.15 }, () => quiver(k, tc, 2));
    k.local({ y: 0.61, z: -0.09, rx: 0.55 }, () => k.m(leaf(0.3, 0.32, TEAM_LEAF(tc), { bend: -0.05, stem: 0.6 })));
    elfFace(k, 0.73, 0.005, { skin, hair: HAIR.chestnut, ear: 0.21, small: true });
    elfHair(k, 0.73, 0.005, HAIR.chestnut);
    k.m(tube([[0, 0.8, -0.1], [0, 0.78, -0.2], [0, 0.64, -0.25], [0, 0.52, -0.22]], [0.035, 0.055, 0.046, 0.002], 5, HAIR.chestnut));
  });
  for (const s of [1, -1]) {
    k.on(s > 0 ? 'armL' : 'armR');
    local(() => k.m(cyl(0.046, 0.037, 0.13, 6, CREAM, { x: 0.153 * s, y: 0.505 }), cyl(0.036, 0.033, 0.1, 6, LEATHER, { x: 0.16 * s, y: 0.4 }), ico(0.038, 0, skin, { x: 0.165 * s, y: 0.335 })));
  }
  local(() => buildBow(k, MOTH_BOW, tc, { r: 0.019, wood: WOOD }));
}

function poseMoth(P, u, st, clock, dt) {
  const { b } = this;
  // Slow, soft beats, with a drop between them like something that thinks about each one.
  const w = st.walk;
  const beat = clock * 4.1 + st.seed * TAU;
  const s = Math.sin(beat);
  const lag = Math.sin(beat - 0.85);
  const up = 0.12 + 0.5 * s;
  st.bank = approach(st.bank || 0, Math.max(-0.6, Math.min(0.6, (st.turn || 0) * -0.18)), dt * 4);
  P.move(b.body, 0.02 * Math.sin(clock * 1.3 + st.seed * 9), -0.07 * s + 0.03 * Math.sin(clock * 1.1 + st.seed * 5), 0);
  P.rot(b.body, 0.12 * w + 0.05 * Math.sin(beat + 1), 0, st.bank + 0.03 * Math.sin(clock * 1.7 + st.seed * 3));
  P.rot(b.wingL, 0, 0, up);
  P.rot(b.wingR, 0, 0, -up);
  P.rot(b.tipL, 0, 0, 0.34 * lag);
  P.rot(b.tipR, 0, 0, -0.34 * lag);
  P.rot(b.hindL, 0, 0, 0.05 + 0.4 * lag);
  P.rot(b.hindR, 0, 0, -0.05 - 0.4 * lag);
  P.rot(b.tail, 0.1 * lag - 0.08 * w, 0, 0);
  P.rot(b.neck, 0.06 * Math.sin(clock * 1.9 + st.seed * 7), 0.15 * Math.sin(clock * 0.7 + st.seed * 12) * (1 - w), 0);
  P.rot(b.rider, -0.05 * w, 0.25 * Math.sin(clock * 0.5 + st.seed * 6) * (inCombat(u) ? 0 : 1), 0);

  // The bow lies across her knees until there is something to shoot at.
  P.rot(b.armL, -0.85, 0, -0.15);
  P.rot(b.armR, -0.6, 0, 0.1);
  P.orient(b.bow, 0.5, 0, -1.15, 1);
  const A = poseBow(P, this, u, st, dt, { reach: 0.2, low: 0.4 });
  P.rot(b.rider, 0, -0.75 * A, 0);
  const hk = clamp01(u.flash / 0.12);
  if (hk > 0) {
    P.rot(b.rider, -0.25 * hk, 0, 0);
    P.rot(b.body, -0.12 * hk, 0, 0.12 * hk);
  }
}

const seated = (def) => ({ ...def, pivot: seat(def.pivot) });
/** The bow in the rider's size, for the pose. */
const seatedBow = { half: MOTH_BOW.half * RIDER.s, nock: seat(MOTH_BOW.nock) };

export const ELF_SCOUTS = {
  scout: makeRig(
    'dandelion drifter',
    [
      { name: 'body', pivot: [0, 0.95, 0] },
      { name: 'crown', parent: 'body', pivot: [0, STALK, 0] },
      { name: 'ribL', parent: 'crown', pivot: [0.42, STALK + 0.16, 0.04] },
      { name: 'ribR', parent: 'crown', pivot: [-0.39, STALK + 0.16, -0.12] },
      { name: 'swing', parent: 'body', pivot: [0, 0.64, 0] },
      { name: 'legs', parent: 'swing', pivot: [0, 0.02, 0.14] },
      { name: 'head', parent: 'swing', pivot: [0, 0.2, 0] },
      { name: 'glass', parent: 'swing', pivot: [-0.09, 0.17, 0] },
    ],
    { build: buildDrifter, pose: poseDrifter, soft: true, turn: 2.5, scale: 1.12, metrics: { height: 1.45, radius: 0.5 } },
  ),
};

export const ELF_FLYERS = {
  flyer: makeRig(
    'moth rider',
    [
      { name: 'body', pivot: [0, 0, 0] },
      { name: 'neck', parent: 'body', pivot: [0, 0.02, 0.24] },
      { name: 'tail', parent: 'body', pivot: [0, 0, -0.22] },
      { name: 'wingL', parent: 'body', pivot: [0.1, 0.06, 0.12] },
      { name: 'tipL', parent: 'wingL', pivot: [0.54, 0.08, 0.15] },
      { name: 'wingR', parent: 'body', pivot: [-0.1, 0.06, 0.12] },
      { name: 'tipR', parent: 'wingR', pivot: [-0.54, 0.08, 0.15] },
      { name: 'hindL', parent: 'body', pivot: [0.1, 0.05, -0.1] },
      { name: 'hindR', parent: 'body', pivot: [-0.1, 0.05, -0.1] },
      { name: 'rider', parent: 'body', pivot: seat([0, 0.38, 0]) },
      seated({ name: 'armL', parent: 'rider', pivot: [0.148, 0.565, 0] }),
      ...bowBones(MOTH_BOW, RIDER_HAND).map(seated),
      seated({ name: 'armR', parent: 'rider', pivot: [-0.148, 0.565, 0] }),
    ],
    { build: buildMoth, pose: poseMoth, bow: seatedBow, optional: ['arrow'], soft: true, turn: 5, scale: 1.08, metrics: { height: 0.6, radius: 0.55 } },
  ),
};
