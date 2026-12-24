// The elves' fleet, half of it birds: a lily pad for the oil, a leaf that carries
// passengers, the Swan Sloop, the Great Heron, and the Nautilus, which dives.
//
// Conventions as in ships.js: the bow points to +z and y = 0 is the waterline.

import { box, cone, cyl, ico, mix, polys, sphere, torus } from './geo.js';
import { diver, part, swim } from './divers.js';
import { FLAG, hull, LOADS, pennant, poseShip, SAIL, ship } from './ships.js';
import { approach, HALF_PI, inCombat, lerp, readiness, rod, smooth, strut, TAU } from './unit-kit.js';
import { around, CREAM, CREAM_DARK, elfFace, HAIR, LAMP, LAMP_CORE, LEAF, leaf, LEATHER, LEATHER_DARK, MOSS, PINK, SILVER, SKIN, tube, WOOD, WOOD_DARK, WOOD_LIGHT } from './elf-unit-kit.js';

const LEAF_DARK = mix(MOSS, '#1f3a1c', 0.4);
const WHITE = '#f6f4ec';
const WHITE_DARK = '#d5d8d4';
const BEAK = '#e08a2e';
const SOOT = '#2d2b30';
const ROPE = '#d9c48e';

// ---- the sailmaker's corner ----------------------------------------------------------

/** A sail cut like a leaf, stem down, its belly toward +z. paint(u, v) picks colors, both 0..1, v from the top. */
function leafSail(y, z, w, h, bulge, paint) {
  const half = [0.05, 0.62, 0.96, 1, 0.74, 0.16];
  const nx = 4;
  const ny = half.length - 1;
  const at = (i, j) => {
    const u = i / nx;
    const v = j / ny;
    return [(u - 0.5) * w * half[j], y - h * v, z + 0.02 + Math.sin(Math.PI * u) ** 0.7 * Math.sin(Math.PI * (0.1 + v * 0.8)) * bulge];
  };
  const list = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) list.push([paint((i + 0.5) / nx, (j + 0.5) / ny), at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]);
  return polys(list, true);
}

/** Cloth in the team's color, one half a little lighter, with veins sewn on. */
function sail(k, tc, y, z, w, h, bulge) {
  k.m(leafSail(y, z, w, h, bulge, (u, v) => (v < 0.2 ? tc.light : u < 0.5 ? mix(tc.main, tc.light, 0.25) : tc.main)));
  const front = (x, v) => [x * w, y - h * v, z + 0.045 + bulge * Math.sin(Math.PI * (0.1 + v * 0.8)) * (1 - Math.abs(x) * 1.1)];
  const veins = [[CREAM, front(-0.022, 0.12), front(-0.03, 0.88), front(0.03, 0.88), front(0.022, 0.12)]];
  for (const v of [0.44, 0.68]) for (const s of [1, -1]) veins.push([CREAM, front(0, v + 0.05), front(0, v), front(0.3 * s, v - 0.12)]);
  k.m(polys(veins, true));
}

/** One feather from `root` along `dir`, `side` across it; its tip may have a color of its own. */
function feather(root, dir, side, l, w, color, tip = color) {
  const at = (f, g) => root.map((v, i) => v + dir[i] * l * f + side[i] * w * g);
  return [[color, at(0, -0.3), at(0.7, -0.5), at(0.7, 0.5), at(0, 0.3)], [tip, at(0.7, -0.5), at(1, 0.05), at(0.7, 0.5)]];
}

/** A light in a paper shade, hung from something. */
function lamp(k, x, y, z, r) {
  k.m(cyl(r * 0.55, r * 0.8, r * 0.4, 5, WOOD_DARK, { x, y: y + r * 1.05, z }));
  k.g(cyl(r, r * 0.7, r * 1.7, 6, LAMP, { x, y, z }), cyl(r * 1.04, r * 1.04, r * 0.35, 6, LAMP_CORE, { x, y: y + r * 0.1, z }));
}

// ---- the Lily Barge ----------------------------------------------------------------------

const PAD = { x: 0.37, z: 0.6 };
const MAN = { x: -0.17, y: 0.07, z: -0.02, ry: -0.75, s: 0.74 };
const POLE = [-0.36, 0.5, 0.02];

function buildLily(k, tc) {
  k.on('hull');
  const n = 16;
  // Lily pads have a slit; this one has it at the bow, where it cuts the water.
  const ang = (i) => 0.14 + (i / n) * (TAU - 0.28);
  const p = (i, r, y) => [Math.sin(ang(i)) * PAD.x * r, y, Math.cos(ang(i)) * PAD.z * r];
  const pad = [];
  for (let i = 0; i < n; i++) {
    const c = i % 2 ? MOSS : mix(MOSS, LEAF, 0.45);
    pad.push([c, [0, 0.055, 0.05], p(i, 0.93, 0.07), p(i + 1, 0.93, 0.07)]);
    // The rim: green inside, a band of cloth and a reddish belly outside.
    pad.push([mix(c, LEAF, 0.5), p(i, 0.93, 0.07), p(i, 1.02, 0.2), p(i + 1, 1.02, 0.2), p(i + 1, 0.93, 0.07)]);
    pad.push([LEAF, p(i, 1.02, 0.2), p(i, 1.07, 0.2), p(i + 1, 1.07, 0.2), p(i + 1, 1.02, 0.2)]);
    pad.push([tc.main, p(i, 1.07, 0.2), p(i, 1.045, 0.09), p(i + 1, 1.045, 0.09), p(i + 1, 1.07, 0.2)]);
    pad.push(['#8c4a55', p(i, 1.045, 0.09), p(i, 0.7, -0.09), p(i + 1, 0.7, -0.09), p(i + 1, 1.045, 0.09)]);
  }
  k.m(polys(pad));
  // Cloth over the ribs, for the jars to stand on.
  k.m(box(0.42, 0.014, 0.42, tc.main, { y: 0.077, z: 0.24 }), box(0.3, 0.016, 0.3, tc.light, { y: 0.078, z: 0.24 }));
  // The flower, three rounds of petals about a yellow heart.
  k.local({ y: 0.1, z: -0.34, rx: 0.12 }, () => {
    for (const [m, r, up, w, c] of [[8, 0.23, 0.1, 0.13, PINK], [7, 0.18, 0.17, 0.11, mix(PINK, CREAM, 0.45)], [5, 0.1, 0.19, 0.08, CREAM]]) {
      k.m(polys(around(m, (a, i) => {
        const q = (d, h, off) => [Math.sin(a) * d + Math.cos(a) * off, h, Math.cos(a) * d - Math.sin(a) * off];
        return [i % 2 ? c : mix(c, '#ffffff', 0.18), q(0.03, 0, 0), q(r * 0.72, up * 0.55, w / 2), q(r, up, 0), q(r * 0.72, up * 0.55, -w / 2)];
      }, m * 0.1), true));
    }
    k.m(cyl(0.05, 0.035, 0.07, 6, '#f0c040', { y: 0.05 }));
  });
  k.m(tube([[0.27, 0.1, -0.3], [0.29, 0.5, -0.34], [0.27, 0.78, -0.42]], [0.017, 0.013, 0.008], 4, LEAF_DARK));
  k.on('flag');
  pennant(k, 0.78, -0.42, 0.26, 0.13, tc);

  // The man with the pole, under a hat that is a leaf as well.
  const skin = SKIN.deep;
  k.on('man').local(MAN, () => {
    for (const s of [1, -1]) k.m(cyl(0.05, 0.038, 0.32, 5, CREAM_DARK, { x: 0.06 * s, y: 0.2 }), box(0.07, 0.05, 0.12, LEATHER_DARK, { x: 0.06 * s, y: 0.025, z: 0.02 }));
    k.m(cyl(0.115, 0.13, 0.3, 7, tc.main, { y: 0.46 }), cyl(0.122, 0.125, 0.035, 7, LEATHER, { y: 0.42 }), cyl(0.055, 0.11, 0.035, 7, CREAM, { y: 0.62 }));
    elfFace(k, 0.725, 0, { skin, hair: HAIR.black, ear: 0.2, small: true });
    k.m(cone(0.2, 0.13, 8, LEAF, { y: 0.86 }), cyl(0.05, 0.08, 0.05, 5, LEATHER, { y: 0.9 }));
  });
  for (const s of [1, -1]) k.on(s > 0 ? 'armL' : 'armR').local(MAN, () => k.m(rod([0.135 * s, 0.57, 0], [0.15 * s, 0.43, 0], 0.05, 0.04, 5, CREAM), rod([0.15 * s, 0.43, 0], [0.16 * s, 0.34, 0], 0.033, 0.03, 5, skin)));
  k.on('pole').m(rod([POLE[0] - 0.07, -0.22, POLE[2]], [POLE[0] + 0.05, 1.08, POLE[2]], 0.017, 0.014, 5, WOOD_LIGHT), cyl(0.021, 0.021, 0.05, 5, tc.main, { x: POLE[0] + 0.038, y: 0.96, z: POLE[2], rz: -0.09 }));
  // Oil in clay jars, the biggest already leaking.
  k.on('oil');
  for (const [x, z, s] of [[-0.1, 0.13, 0.9], [0.11, 0.17, 1.1], [-0.09, 0.35, 1], [0.1, 0.38, 0.85]]) {
    k.local({ x, y: 0.085, z, s }, () => k.m(cyl(0.095, 0.055, 0.1, 6, '#b5673f', { y: 0.05 }), cyl(0.05, 0.095, 0.08, 6, '#c47a4c', { y: 0.14 }), cyl(0.06, 0.06, 0.035, 6, SOOT, { y: 0.19 })));
  }
  k.x(ico(0.04, 0, '#17141c', { x: 0.17, y: 0.13, z: 0.27, sy: 1.6 }));
}

function poseLily(P, u, st, clock, dt, layer) {
  poseShip.call(this, P, u, st, clock, dt, layer);
  const { b } = this;
  const w = st.walk;
  // Push and lift, push and lift.
  const a = u.walkAnim * 4.2;
  const push = Math.sin(a);
  P.rot(b.pole, (0.3 * push + 0.12) * w, 0, 0.03 * Math.sin(clock * 1.1 + st.seed * 5));
  P.move(b.pole, 0, 0.09 * Math.max(0, Math.cos(a)) * w, 0.05 * push * w);
  P.rot(b.man, 0.05 * w + 0.12 * push * w, 0.05 * Math.sin(clock * 0.7 + st.seed * 8), 0.02 * Math.sin(clock * 1.25 + st.seed * TAU));
  P.aim(b.armR, POLE[0] + 0.008, 0.62, POLE[2], b.pole);
  P.aim(b.armL, POLE[0] - 0.008, 0.44, POLE[2], b.pole);
}

const manAt = (x, y, z = 0) => {
  const [c, s] = [Math.cos(MAN.ry), Math.sin(MAN.ry)];
  return [MAN.x + (x * c + z * s) * MAN.s, MAN.y + y * MAN.s, MAN.z + (z * c - x * s) * MAN.s];
};

// ---- the Leafboat ------------------------------------------------------------------------------

const LEAFBOAT = [
  { z: -0.74, w: 0.03, y: 0.33 },
  { z: -0.6, w: 0.17, y: 0.29 },
  { z: -0.36, w: 0.3, y: 0.25 },
  { z: -0.04, w: 0.35, y: 0.23 },
  { z: 0.28, w: 0.31, y: 0.245 },
  { z: 0.52, w: 0.2, y: 0.29 },
  { z: 0.68, w: 0.07, y: 0.37 },
];

function buildLeafboat(k, tc) {
  k.on('hull');
  const pale = mix(LEAF, '#dfe9a0', 0.35);
  k.m(hull(LEAFBOAT, [LEAF_DARK, LEAF_DARK, MOSS, tc.main], { deck: 0.13, rail: 0.03, deckColor: mix(MOSS, LEAF, 0.35), railColor: LEAF }));
  // The rib runs the length of her and curls up at the bow; the veins do for benches.
  k.m(strut([0, 0.17, -0.6], [0, 0.12, -0.2], 0.05, 0.03, pale), strut([0, 0.12, -0.2], [0, 0.16, 0.52], 0.05, 0.03, pale));
  for (const z of [-0.4, -0.1, 0.2]) for (const s of [1, -1]) k.m(strut([0, 0.135, z - 0.05], [(z < -0.3 ? 0.24 : 0.3) * s, 0.185, z + 0.12], 0.03, 0.025, pale));
  k.m(tube([[0, 0.2, 0.52], [0, 0.35, 0.7], [0, 0.57, 0.86], [0, 0.8, 0.84], [0, 0.9, 0.68], [0, 0.82, 0.55], [0, 0.71, 0.6], [0, 0.72, 0.68]], [0.05, 0.06, 0.05, 0.042, 0.036, 0.03, 0.024, 0.014], 6, (i) => (i % 2 ? MOSS : LEAF)));
  // Curling edges, three leaflets to a side, tipped with the team's color.
  for (const s of [1, -1]) {
    const edge = [];
    for (const [z, l, x, y] of [[-0.42, 0.24, 0.285, 0.255], [-0.12, 0.27, 0.345, 0.235], [0.2, 0.24, 0.325, 0.24]]) {
      const a = [x * s, y, z + l / 2];
      const b1 = [(x + 0.01) * s, y, z - l / 2];
      const m = [(x + 0.1) * s, y + 0.06, z - 0.03];
      const e = [(x + 0.13) * s, y + 0.02, z - l * 0.62];
      edge.push([LEAF, a, m, b1], [tc.main, m, e, b1]);
    }
    k.m(polys(edge, true));
  }
  // A twig for a mast, still with a leaf on it, and a rudder that was one.
  k.m(tube([[0, 0.12, -0.2], [0.02, 0.6, -0.22], [0, 1.24, -0.2]], [0.036, 0.028, 0.013], 5, WOOD));
  k.m(rod([-0.3, 1.02, -0.17], [0.3, 1.02, -0.17], 0.013, 0.013, 4, WOOD_DARK));
  k.local({ x: 0.02, y: 1.14, z: -0.2, rz: 2.0 }, () => k.m(leaf(0.09, 0.17, [LEAF, MOSS])));
  k.m(rod([0.05, 0.4, -0.58], [0.1, 0.12, -0.84], 0.014, 0.014, 4, WOOD_LIGHT));
  k.local({ x: 0.1, y: 0.16, z: -0.8, ry: HALF_PI, rz: 0.3 }, () => k.m(leaf(0.16, 0.3, [LEAF, MOSS])));
  for (const s of [1, -1]) k.m(strut([0, 1.1, -0.2], [0.29 * s, 0.25, -0.34], 0.008, 0.008, ROPE));
  lamp(k, 0, 0.62, 0.655, 0.036);
  k.on('sail');
  sail(k, tc, 1.18, -0.18, 0.86, 0.8, 0.17);
  k.on('flag');
  pennant(k, 1.33, -0.2, 0.24, 0.1, tc);
  const at = [[-0.15, 0.03], [0.15, 0.05], [-0.13, 0.27], [0.13, 0.29], [-0.14, -0.36], [0.14, -0.34]];
  for (const [i, [x, z]] of at.entries()) {
    k.on(`load${i >> 1}`);
    guest(k, x, 0.12, z, tc, i);
  }
  for (const [i, x, z] of [[0, 0.01, 0.15], [1, 0, 0.42]]) k.on(`load${i}`).m(ico(0.07, 0, i ? CREAM_DARK : LEATHER, { x, y: 0.19, z, sy: 0.85 }), cyl(0.03, 0.045, 0.04, 5, tc.light, { x, y: 0.255, z }));
}

/** Somebody's head and shoulders over the edge, ears and all, or more of them if they are `tall`. */
function guest(k, x, y, z, tc, i, tall = 0) {
  const skin = [SKIN.olive, SKIN.pale, SKIN.deep, SKIN.tan, SKIN.pale, SKIN.brown][i];
  const hair = [HAIR.black, HAIR.copper, HAIR.silver, HAIR.honey, HAIR.chestnut, HAIR.black][i];
  if (tall) k.m(cyl(0.05, 0.04, tall, 5, LEATHER_DARK, { x, y: y + tall / 2, z }));
  y += tall;
  k.m(cyl(0.045, 0.065, 0.14, 6, tc.main, { x, y: y + 0.07, z }), ico(0.055, 0, skin, { x, y: y + 0.19, z: z + 0.006 }), ico(0.06, 0, hair, { x, y: y + 0.207, z: z - 0.014 }));
  for (const s of [1, -1]) k.m(cone(0.018, 0.1, 3, skin, { x: x + 0.088 * s, y: y + 0.21, z, rz: -1.25 * s }));
}

// ---- the Swan Sloop ----------------------------------------------------------------------------------

const NOCK = [0, 0.4, 0.02]; // where the strings of her bow are drawn to

function buildSwan(k, tc) {
  k.on('hull');
  k.m(hull(
    [
      { z: -0.7, w: 0.05, y: 0.42 },
      { z: -0.54, w: 0.15, y: 0.34 },
      { z: -0.26, w: 0.22, y: 0.27 },
      { z: 0.08, w: 0.235, y: 0.25 },
      { z: 0.36, w: 0.2, y: 0.27 },
      { z: 0.56, w: 0.11, y: 0.31 },
    ],
    [WHITE_DARK, WHITE_DARK, WHITE, WHITE],
    { deckColor: WOOD_LIGHT, railColor: SILVER },
  ));
  k.m(sphere(0.17, 8, 6, WHITE, { y: 0.17, z: 0.53, sy: 1.05, sz: 1.05 }));
  // A tail that turns up.
  k.m(polys([-2, -1, 0, 1, 2].flatMap((i) => feather([0.03 * i, 0.36, -0.6], [0.26 * i, 0.62, -0.74], [1, 0, 0], 0.27 - Math.abs(i) * 0.03, 0.1, i % 2 ? WHITE_DARK : WHITE, i % 2 ? WHITE : tc.main)), true));
  k.m(cyl(0.02, 0.032, 1.05, 6, WOOD, { y: 0.72, z: -0.12 }), rod([-0.24, 1.0, -0.09], [0.24, 1.0, -0.09], 0.013, 0.013, 4, WOOD_DARK));
  for (const s of [1, -1]) k.m(strut([0, 1.12, -0.12], [0.17 * s, 0.3, -0.42], 0.007, 0.007, ROPE));
  k.m(strut([0, 1.12, -0.12], [0, 0.42, -0.66], 0.007, 0.007, ROPE));
  guest(k, 0.02, 0.2, -0.44, tc, 3, 0.1);
  k.on('sail');
  sail(k, tc, 1.17, -0.1, 0.72, 0.76, 0.18);
  k.on('flag');
  pennant(k, 1.36, -0.12, 0.28, 0.11, tc);

  // Neck and head look down their beak at you.
  k.on('neck').m(tube([[0, 0.2, 0.5], [0, 0.36, 0.64], [0, 0.52, 0.66], [0, 0.68, 0.58], [0, 0.82, 0.53], [0, 0.92, 0.57]], [0.12, 0.094, 0.07, 0.056, 0.05, 0.052], 7, WHITE), cyl(0.088, 0.1, 0.05, 7, tc.main, { y: 0.44, z: 0.66, rx: 0.05 }));
  k.on('head');
  k.m(sphere(0.075, 7, 5, WHITE, { y: 0.93, z: 0.62, sz: 1.25 }), ico(0.034, 0, SOOT, { y: 0.965, z: 0.7 }), cone(0.044, 0.17, 5, BEAK, { y: 0.92, z: 0.78, rx: HALF_PI + 0.16 }));
  for (const s of [1, -1]) k.m(box(0.02, 0.03, 0.055, SOOT, { x: 0.062 * s, y: 0.95, z: 0.665, rx: 0.35 }));

  for (const s of [1, -1]) {
    k.on(s > 0 ? 'wingL' : 'wingR');
    const list = [];
    const side = [-0.06 * s, 0.25, 0.96];
    // Long feathers outside, tipped with color; two short rows lie over them.
    for (let i = 0; i < 6; i++) list.push(...feather([0.225 * s, 0.2, 0.2 - i * 0.105], [0.02 * s, 0.9, -0.42 - i * 0.06], side, 0.58 - i * 0.05, 0.155, i % 2 ? WHITE_DARK : WHITE, tc.main));
    for (let i = 0; i < 5; i++) list.push(...feather([0.245 * s, 0.18, 0.22 - i * 0.11], [0.06 * s, 0.87, -0.46], side, 0.36 - i * 0.025, 0.14, i % 2 ? WHITE : '#e8ebe6', WHITE));
    k.m(polys(list, true));
    k.m(tube([[0.17 * s, 0.13, 0.46], [0.235 * s, 0.24, 0.36], [0.24 * s, 0.2, 0.05], [0.19 * s, 0.18, -0.32]], [0.03, 0.055, 0.05, 0.01], 5, WHITE));
  }
  // The bow across her back, for two bolts at once.
  k.on('guns');
  k.m(cyl(0.05, 0.06, 0.12, 6, WOOD_DARK, { y: 0.3, z: 0.26 }), box(0.26, 0.035, 0.34, WOOD, { y: 0.37, z: 0.17 }));
  k.m(tube([[-0.36, 0.42, 0.27], [-0.23, 0.4, 0.37], [0, 0.39, 0.39], [0.23, 0.4, 0.37], [0.36, 0.42, 0.27]], [0.012, 0.024, 0.032, 0.024, 0.012], 5, (i) => (i % 5 ? WOOD_LIGHT : SILVER)));
  k.on('strings');
  for (const s of [1, -1]) k.m(strut([0.36 * s, 0.42, 0.27], NOCK, 0.009, 0.009, CREAM));
  k.on('bolts');
  for (const s of [1, -1]) k.m(rod([0.1 * s, 0.41, 0.02], [0.1 * s, 0.41, 0.5], 0.013, 0.013, 4, CREAM_DARK), box(0.05, 0.008, 0.08, tc.light, { x: 0.1 * s, y: 0.41, z: 0.07 })).x(cone(0.03, 0.09, 4, SILVER, { x: 0.1 * s, y: 0.41, z: 0.53, rx: HALF_PI }));
}

function poseSwan(P, u, st, clock, dt, layer) {
  poseShip.call(this, P, u, st, clock, dt, layer);
  const { b } = this;
  const w = st.walk;
  const t = clock + st.seed * 30;
  st.guard = approach(st.guard, inCombat(u) ? 1 : 0, dt * 4);
  const g = smooth(st.guard);
  const ready = inCombat(u) ? readiness(u, 0.7) : 1;
  // She hisses before she shoots: neck back and wings up.
  P.rot(b.neck, -0.06 * w + (-0.1 - 0.12 * ready) * g + 0.34 * st.kick + 0.02 * Math.sin(t * 1.1), 0.12 * Math.sin(t * 0.37) * (1 - g), 0);
  P.rot(b.head, 0.05 * w + 0.2 * g * ready - 0.25 * st.kick, 0.4 * Math.sin(t * 0.37) * (1 - g) * (1 - w), 0);
  const spread = 0.05 * Math.sin(t * 1.4) + 0.08 * w + 0.2 * g + 0.22 * st.kick;
  P.rot(b.wingL, 0, 0, -spread);
  P.rot(b.wingR, 0, 0, spread);
  P.scale(b.strings, 1, 1, lerp(0.35, 1, ready));
  if (u.attackAnim > 0 || (inCombat(u) && ready < 0.15)) P.hide(b.bolts);
  else P.move(b.bolts, 0, 0, 0.1 * (1 - ready));
}

// ---- the Great Heron -----------------------------------------------------------------------------------

const GREY = '#93a3ae';
const GREY_DARK = '#5a6874';
const GREY_LIGHT = '#c3ced4';
const BAIT = [0, 1.2, 1.24]; // the lantern in its beak

function buildHeron(k, tc) {
  k.on('hull');
  k.m(hull(
    [
      { z: -0.9, w: 0.09, y: 0.48 },
      { z: -0.7, w: 0.22, y: 0.43 },
      { z: -0.36, w: 0.31, y: 0.36 },
      { z: 0.05, w: 0.33, y: 0.33 },
      { z: 0.42, w: 0.29, y: 0.35 },
      { z: 0.68, w: 0.18, y: 0.39 },
      { z: 0.8, w: 0.1, y: 0.41 },
    ],
    [GREY_DARK, GREY_DARK, GREY, tc.main],
    { draft: 0.16, deckColor: WOOD_LIGHT, railColor: WHITE },
  ));
  k.m(sphere(0.21, 8, 6, WHITE, { y: 0.24, z: 0.72, sy: 1.0 }));
  // Shaggy at the breast.
  k.m(polys([-1.5, -0.5, 0.5, 1.5].flatMap((i) => feather([0.09 * i, 0.3, 0.92 - 0.03 * i * i], [0.12 * i, -0.86, 0.3], [1, 0, 0], 0.26, 0.11, WHITE, GREY_LIGHT)), true));
  k.m(polys([-1, 0, 1].flatMap((i) => feather([0.07 * i, 0.44, -0.82], [0.22 * i, 0.25, -0.94], [1, 0, 0], 0.34 - Math.abs(i) * 0.05, 0.16, i ? GREY : GREY_LIGHT, i ? GREY_DARK : tc.main)), true));
  // Two long legs trail behind; one of them steers.
  for (const s of [1, -1]) k.m(tube([[0.1 * s, 0.1, -0.76], [0.12 * s, 0.1, -1.0], [0.1 * s, -0.04, -1.16]], [0.026, 0.022, 0.018], 4, '#b8925a'));

  // The house on deck, with a leaf for a roof.
  k.m(cyl(0.17, 0.19, 0.2, 8, CREAM, { y: 0.44, z: -0.5 }), cyl(0.195, 0.195, 0.025, 8, WOOD_DARK, { y: 0.36, z: -0.5 }));
  k.m(cone(0.28, 0.24, 8, tc.main, { y: 0.66, z: -0.5 }), cyl(0.075, 0.09, 0.04, 6, tc.light, { y: 0.73, z: -0.5 }));
  for (const a of [0, 1.2, -1.2]) k.g(cyl(0.05, 0.05, 0.012, 7, LAMP, { x: Math.sin(a) * 0.178, y: 0.46, z: -0.5 + Math.cos(a) * 0.178, rx: HALF_PI, ry: a }));
  guest(k, 0.1, 0.27, 0.3, tc, 1, 0.1);
  guest(k, -0.12, 0.27, 0.02, tc, 5, 0.1);
  k.m(rod([0, 0.75, -0.5], [0, 1.0, -0.52], 0.014, 0.01, 4, WOOD_DARK));
  k.on('flag');
  pennant(k, 1.0, -0.52, 0.32, 0.14, tc);

  // Lanterns on bent twigs, all along both rails.
  k.on('hull');
  for (const s of [1, -1]) {
    let last = null;
    for (const [z, x] of [[-0.68, 0.23], [-0.24, 0.33], [0.05, 0.335], [0.34, 0.31], [0.6, 0.22]]) {
      const top = [(x + 0.07) * s, 0.58, z];
      k.m(tube([[x * s, 0.33, z], [(x + 0.01) * s, 0.53, z], [(x + 0.05) * s, 0.6, z], top], [0.014, 0.012, 0.01, 0.006], 4, WOOD_DARK));
      lamp(k, top[0], 0.52, z, 0.038);
      if (last) k.m(strut(last, [x * s, 0.52, z], 0.007, 0.007, ROPE));
      last = [x * s, 0.52, z];
    }
  }

  // The neck in two lengths, so that it can strike like the bird does.
  k.on('neck').m(tube([[0, 0.24, 0.66], [0, 0.46, 0.88], [0, 0.68, 0.94], [0, 0.9, 0.84]], [0.15, 0.12, 0.09, 0.075], 7, (i) => (i ? WHITE : GREY_LIGHT)), cyl(0.108, 0.124, 0.07, 8, tc.main, { y: 0.54, z: 0.9, rx: 0.3 }));
  k.on('crook').m(tube([[0, 0.88, 0.85], [0, 1.08, 0.7], [0, 1.28, 0.66], [0, 1.4, 0.75]], [0.075, 0.064, 0.058, 0.062], 7, WHITE));
  k.on('head');
  k.m(sphere(0.088, 8, 5, WHITE, { y: 1.42, z: 0.8, sz: 1.3 }));
  k.m(tube([[0, 1.47, 0.88], [0, 1.5, 0.76], [0, 1.45, 0.6], [0, 1.36, 0.42]], [0.03, 0.055, 0.035, 0.001], 5, SOOT));
  k.m(cone(0.05, 0.42, 5, BEAK, { y: 1.385, z: 1.09, rx: HALF_PI + 0.1 }));
  for (const s of [1, -1]) k.m(ico(0.026, 0, '#f2c23c', { x: 0.075 * s, y: 1.43, z: 0.87 }), box(0.02, 0.018, 0.02, SOOT, { x: 0.092 * s, y: 1.432, z: 0.876 }));
  k.on('bait');
  k.m(strut([0, 1.37, BAIT[2]], [0, BAIT[1] + 0.07, BAIT[2]], 0.01, 0.01, ROPE));
  lamp(k, ...BAIT, 0.068);

  // Four wings for sails: a bent spar with feathers behind it and the team's cloth between.
  for (const [name, z, l, s] of [['wingFL', 0.3, 1, 1], ['wingFR', 0.3, 1, -1], ['wingBL', -0.28, 0.86, 1], ['wingBR', -0.28, 0.86, -1]]) {
    k.on(name);
    const spar = [[0.24, 0.36, 0], [0.34, 0.74, 0.07], [0.62, 1.02, 0.02], [0.92, 1.1, -0.12]].map(([x, y, dz]) => [(0.24 + (x - 0.24) * l) * s, 0.36 + (y - 0.36) * l, z + dz * l]);
    k.m(tube(spar, [0.036, 0.034, 0.028, 0.012], 5, GREY));
    const list = [];
    const on = (f) => {
      const g = Math.min(2.999, f * 3);
      const i = Math.floor(g);
      return spar[i].map((v, d) => v + (spar[i + 1][d] - v) * (g - i));
    };
    const down = [0.12 * s, -0.42, -0.9];
    for (let i = 0; i < 7; i++) {
      const f = 0.2 + i * 0.13;
      const root = on(f).map((v, d) => v + down[d] * 0.2 * l);
      list.push(...feather(root, [down[0] + 0.07 * i * s, down[1] + 0.05 * i, down[2]], [0.86 * s, 0.5 - i * 0.05, 0.06], (0.33 - Math.abs(i - 2.5) * 0.025) * l, 0.17 * l, i % 2 ? GREY_LIGHT : WHITE, GREY_DARK));
    }
    // Cloth is laced to the spar, over the roots of the feathers.
    for (let i = 0; i < 4; i++) {
      const [p, q] = [on(0.2 + i * 0.19), on(0.2 + (i + 1) * 0.19)];
      const back = (v, m) => [v[0] + down[0] * m, v[1] + down[1] * m + 0.03, v[2] + down[2] * m];
      const m = 0.26 * l;
      const face = [[p[0], p[1] + 0.02, p[2]], back(p, m), back([0, 1, 2].map((d) => (p[d] + q[d]) / 2), m * 1.35), back(q, m), [q[0], q[1] + 0.02, q[2]]];
      list.push([i % 2 ? tc.main : mix(tc.main, tc.light, 0.35), ...face]);
    }
    k.m(polys(list, true));
  }
}

function poseHeron(P, u, st, clock, dt, layer) {
  poseShip.call(this, P, u, st, clock, dt, layer);
  const { b } = this;
  const w = st.walk;
  const t = clock + st.seed * 30;
  st.guard = approach(st.guard, inCombat(u) ? 1 : 0, dt * 3);
  const g = smooth(st.guard);
  const ready = inCombat(u) ? readiness(u, 1.1) : 0;
  // The neck folds back with the lantern and whips forward to let go of it.
  const cock = g * ready;
  const throwing = u.attackAnim > 0 ? 1 : st.kick;
  P.rot(b.neck, -0.3 * cock + 0.42 * throwing + 0.03 * Math.sin(t * 0.8) + 0.05 * w, 0.1 * Math.sin(t * 0.3) * (1 - g), 0);
  P.rot(b.crook, -0.45 * cock + 0.65 * throwing + 0.03 * Math.sin(t * 0.8 - 0.6), 0, 0);
  P.rot(b.head, 0.55 * cock - 0.35 * throwing, 0.35 * Math.sin(t * 0.3) * (1 - g), 0);
  P.rot(b.bait, 0.3 * cock - 0.5 * throwing + 0.12 * Math.sin(t * 1.9), 0, 0.12 * Math.sin(t * 1.5));
  // A new one is hung up while the neck comes back.
  if (throwing > 0.45) P.hide(b.bait);
  const beat = Math.sin(t * lerp(0.9, 1.7, w));
  for (const [j, s, off] of [[b.wingFL, 1, 0], [b.wingFR, -1, 0], [b.wingBL, 1, 0.9], [b.wingBR, -1, 0.9]]) {
    const lift = 0.05 * Math.sin(t * lerp(0.9, 1.7, w) - off) + 0.05 * w - 0.12 * throwing;
    P.rot(j, 0.03 * beat, 0.12 * w * s, lift * s);
  }
}

// ---- the Nautilus ---------------------------------------------------------------------------------------------

const SHELL = '#f3e6cb';
const STRIPE = '#a4643a';
const BRASS = '#cf9a3c';
const BRASS_DARK = '#8f6526';

const COIL = { y: 0.29, z: -0.08, r: 0.5, end: 0.72, grow: 2.9 };
/** The middle of the tube at `phi`, and how thick it is there; the shell winds toward its mouth. */
function whorl(phi) {
  const out = COIL.r * COIL.grow ** ((phi - COIL.end) / TAU);
  const inner = out / COIL.grow;
  const mid = (out + inner) / 2;
  return { y: COIL.y - Math.cos(phi) * mid, z: COIL.z + Math.sin(phi) * mid, r: (out - inner) / 2, phi };
}
const MOUTH = whorl(COIL.end);

function buildNautilus(k, tc) {
  k.on('hull');
  const n = 18;
  const m = 8;
  const rings = Array.from({ length: n + 1 }, (_, i) => whorl(COIL.end - (1 - i / n) * TAU * 1.12));
  const at = (w, j) => {
    const a = (j / m) * TAU;
    const r = w.r * 1.04;
    // Round across, and flat enough along the seam that the turns close up.
    return [Math.sin(a) * r * 1.12, w.y - Math.cos(w.phi) * Math.cos(a) * r, w.z + Math.sin(w.phi) * Math.cos(a) * r];
  };
  const shell = [];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) {
      const flank = Math.min(j, m - 1 - j); // 0 is the outer edge
      const striped = i % 3 === 1 && i < n - 2 && flank < 2;
      const band = i === n - 2 && flank < 3;
      const c = band ? tc.main : striped ? STRIPE : flank === 0 && i % 3 === 0 ? mix(SHELL, STRIPE, 0.35) : i % 2 ? SHELL : mix(SHELL, '#ffffff', 0.35);
      shell.push([c, at(rings[i], j), at(rings[i], j + 1), at(rings[i + 1], j + 1), at(rings[i + 1], j)]);
    }
  }
  k.m(polys(shell));
  // What shows of the inner turns: a button of pearl on each side.
  for (const s of [1, -1]) k.m(cyl(0.085, 0.13, 0.05, 9, tc.main, { x: 0.13 * s, y: COIL.y, z: COIL.z, rz: -HALF_PI * s })).x(ico(0.055, 0, SILVER, { x: 0.16 * s, y: COIL.y, z: COIL.z, sx: 0.6 }));

  // The mouth: a hood of leather, brass round the glass, and the one who drives.
  k.local({ y: MOUTH.y, z: MOUTH.z, rx: -COIL.end }, () => {
    k.x(torus(MOUTH.r * 1.04, 0.035, 5, 12, BRASS, { sx: 1.1 }));
    for (const a of around(8, (v) => v, 0.2)) k.x(ico(0.018, 0, '#f2cf7a', { x: Math.sin(a) * MOUTH.r * 1.15, y: Math.cos(a) * MOUTH.r * 1.04, z: 0.035 }));
    k.m(cyl(MOUTH.r * 1.04, MOUTH.r * 1.04, 0.02, 12, LEATHER, { rx: HALF_PI, sx: 1.1 }));
    k.g(cyl(MOUTH.r * 0.8, MOUTH.r * 0.8, 0.02, 12, '#ffdf9a', { z: 0.012, rx: HALF_PI, sx: 1.08 }));
    k.local({ y: -0.02, z: 0.0, s: 0.95 }, () => elfFace(k, 0, 0, { skin: SKIN.tan, hair: HAIR.honey, r: 0.095, ear: 0.12, small: true }));
  });
  // Arms like the animal's, four of them brass tipped, to hold the auger and other people's hulls.
  k.on('arms');
  for (const [x, y, dx] of [[0.12, 0.0, 0.08], [0.04, -0.05, 0.03], [-0.04, -0.05, -0.03], [-0.12, 0.0, -0.08]]) {
    const z = MOUTH.z + 0.05;
    const y0 = MOUTH.y - 0.16 + y;
    k.m(tube([[x, y0, z - 0.06], [x + dx, y0 - 0.04, z + 0.12], [x + dx * 1.7, y0 + 0.01, z + 0.25], [x + dx * 1.5, y0 + 0.07, z + 0.27]], [0.036, 0.03, 0.02, 0.008], 5, (i) => (i % 2 ? PINK : mix(PINK, CREAM, 0.5))));
  }
  k.on('scope');
  k.m(tube([[0.05, 0.5, 0.0], [0.05, 0.72, -0.01], [0.05, 0.85, 0.02]], [0.024, 0.02, 0.02], 5, MOSS), cyl(0.036, 0.036, 0.03, 6, tc.main, { x: 0.05, y: 0.7, z: -0.01 }));
  k.x(cyl(0.032, 0.026, 0.1, 7, BRASS, { x: 0.05, y: 0.87, z: 0.06, rx: HALF_PI })).g(cyl(0.024, 0.024, 0.012, 7, '#bff0ff', { x: 0.05, y: 0.87, z: 0.112, rx: HALF_PI }));
  // Little paddles, round and round.
  for (const s of [1, -1]) {
    k.on(s > 0 ? 'finL' : 'finR');
    k.x(cyl(0.022, 0.022, 0.14, 5, BRASS_DARK, { x: 0.23 * s, y: PADDLE.y, z: PADDLE.z, rz: HALF_PI }));
    for (const a of around(5, (v) => v)) k.m(box(0.09, 0.1, 0.014, a ? WOOD_LIGHT : tc.main, { x: 0.27 * s, y: PADDLE.y + Math.cos(a) * 0.085, z: PADDLE.z + Math.sin(a) * 0.085, rx: a }));
  }
}

const PADDLE = { y: 0.03, z: -0.16 };

function poseNautilus(P, u, st, clock, dt, layer) {
  const { b } = this;
  const w = st.walk;
  swim(P, this, u, st, clock, dt, layer);
  const t = clock + st.seed * 20;
  // It rocks as it goes, the way the animal does.
  P.rot(b.hull, 0.07 * Math.sin(t * lerp(0.9, 3.4, w)), 0, 0);
  st.screw = (st.screw || 0) + dt * lerp(1, 11, w);
  P.rot(b.finL, st.screw + (st.turn || 0) * 0.2, 0, 0);
  P.rot(b.finR, st.screw - (st.turn || 0) * 0.2, 0, 0);
  P.rot(b.arms, 0.12 * Math.sin(t * 1.6) + 0.25 * w - 0.5 * st.kick, 0.1 * Math.sin(t * 1.1), 0);
  P.move(b.scope, 0, -0.15 * st.rise, 0);
  P.rot(b.scope, 0, (1 - w) * 1.2 * Math.sin(t * 0.55), 0);
}

const joint = (name, pivot, parent = 'hull') => ({ name, parent, pivot });

export const ELF_SHIPS = {
  tanker: ship(
    'lily barge',
    [
      FLAG(0.72, -0.42),
      { name: 'oil', parent: 'hull', pivot: [0, 0.1, 0.2] },
      joint('pole', POLE),
      joint('man', manAt(0, 0.34)),
      { name: 'armL', parent: 'man', pivot: manAt(0.135, 0.57), dir: [0.1, -1, 0] },
      { name: 'armR', parent: 'man', pivot: manAt(-0.135, 0.57), dir: [-0.1, -1, 0] },
    ],
    { build: buildLily, pose: poseLily, size: [0.6, 0.38], metrics: { height: 0.85, radius: 0.58 } },
  ),
  transport: ship('leafboat', [SAIL('sail', -0.18), FLAG(1.28, -0.2), ...LOADS], { build: buildLeafboat, size: [0.68, 0.32], metrics: { height: 1.1, radius: 0.62 } }),
  destroyer: ship(
    'swan sloop',
    [
      SAIL('sail', -0.1),
      FLAG(1.31, -0.12),
      joint('neck', [0, 0.26, 0.52]),
      joint('head', [0, 0.92, 0.57], 'neck'),
      joint('wingL', [0.2, 0.2, 0]),
      joint('wingR', [-0.2, 0.2, 0]),
      joint('guns', [0, 0.35, 0.26]),
      joint('strings', [0, 0.42, 0.27], 'guns'),
      joint('bolts', [0, 0.41, 0.2], 'guns'),
    ],
    { build: buildSwan, pose: poseSwan, size: [0.7, 0.23], metrics: { height: 1.2, radius: 0.62 } },
  ),
  battleship: ship(
    'great heron',
    [
      FLAG(0.94, -0.52),
      joint('neck', [0, 0.34, 0.76]),
      joint('crook', [0, 0.88, 0.85], 'neck'),
      joint('head', [0, 1.4, 0.75], 'crook'),
      joint('bait', [0, 1.37, 1.24], 'head'),
      joint('wingFL', [0.24, 0.36, 0.3]),
      joint('wingFR', [-0.24, 0.36, 0.3]),
      joint('wingBL', [0.24, 0.36, -0.28]),
      joint('wingBR', [-0.24, 0.36, -0.28]),
    ],
    { build: buildHeron, pose: poseHeron, turn: 2, swell: 0.95, roll: 0.035, size: [0.88, 0.31], metrics: { height: 1.5, radius: 0.8 } },
  ),
};

export const ELF_DIVERS = {
  diver: diver('nautilus', [part('arms', [0, MOUTH.y - 0.16, MOUTH.z]), part('scope', [0.05, 0.5, 0]), part('finL', [0.27, PADDLE.y, PADDLE.z]), part('finR', [-0.27, PADDLE.y, PADDLE.z])], {
    build: buildNautilus,
    pose: poseNautilus,
    depth: 0.74,
    scale: 1.16,
    size: [0.6, 0.27],
    metrics: { height: 1.0, radius: 0.62 },
  }),
};
