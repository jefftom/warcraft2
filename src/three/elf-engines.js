// What the elves push around: the Acorn Slinger, a young tree that is bent back
// until somebody lets go, and the Puffball Cart, whose load nobody should shake.

import { box, cone, cyl, ico, mix, polys, prism, sphere } from './geo.js';
import { folds } from './magic-units.js';
import { poseEngine } from './siege.js';
import { approach, clamp01, COL, HALF_PI, humanMotion, lerp, makeRig, rod, smooth, strut, TAU } from './unit-kit.js';
import { around, CREAM, CREAM_DARK, elfArm, elfBones, elfFace, elfHair, elfLegs, HAIR, HEAD_Y, leaf, LEAF, LEATHER, LEATHER_DARK, MOSS, SILVER, SKIN, tube, WOOD, WOOD_DARK, WOOD_LIGHT } from './elf-unit-kit.js';

const BARK = '#6b5034';
const RINGS = '#f0d29a';
const SPORE = '#ece0c2';

/** A slice of a log, `w` thick, that turns about the x axis; `side` is where one can see its rings. */
function slice(k, x, y, z, r, w, side) {
  const n = 10;
  k.m(cyl(r, r, w, n, BARK, { x, y, z, rz: HALF_PI }));
  const face = x + (w / 2) * side;
  const disc = (color, rr, out) => {
    const pts = around(n, (a) => [face + out * side, y + Math.cos(a) * rr, z + Math.sin(a) * rr]);
    return [color, ...(side > 0 ? pts : pts.reverse())];
  };
  // Cracks run out from the heart, so that one sees it turn.
  const crack = (a) => {
    const p = (b, rr) => [face + 0.006 * side, y + Math.cos(a + b) * rr, z + Math.sin(a + b) * rr];
    return [WOOD_DARK, p(0.4, r * 0.12), p(-0.4, r * 0.12), p(0, r * 0.92)];
  };
  k.m(polys([disc(RINGS, r * 0.9, 0.001), disc(mix(RINGS, WOOD, 0.5), r * 0.62, 0.002), disc(RINGS, r * 0.5, 0.003)]), polys([crack(0.3), crack(2.2), crack(4.4)], true));
  k.m(cyl(r * 0.16, r * 0.2, 0.05, 6, WOOD_DARK, { x: face + 0.02 * side, y, z, rz: HALF_PI }));
}

// ---- the Acorn Slinger -----------------------------------------------------------------

const ROOT = [0, 0.27, 0.28];
const BEND = [0, 0.76, 0.2];
const CUP = [0, 0.5, -0.44];

/** An acorn with its cap on, `r` wide, tip toward +y before it is turned. */
export function acorn(k, r, t) {
  k.local(t, () => {
    k.m(sphere(r, 8, 6, '#c98a42', { sy: 1.25 }), cone(r * 0.2, r * 0.5, 5, '#8a5a28', { y: r * 1.35 }));
    k.m(sphere(r * 1.13, 8, 4, '#7d5c36', { y: -r * 0.5, sy: 0.72 }), cyl(r * 1.16, r * 1.1, r * 0.22, 8, '#94713f', { y: -r * 0.36 }), cyl(r * 0.13, r * 0.18, r * 0.5, 5, WOOD_DARK, { y: -r * 1.45, rx: 0.2 }));
  });
}

/** One of the crew at (x, z), hands forward. Bones `name`, `nameL`, `nameR` and `nameArms`. */
function hand(k, name, x, z, tc, { skin, hair, pants }) {
  for (const s of [1, -1]) {
    k.on(name + (s > 0 ? 'L' : 'R'));
    k.m(cyl(0.045, 0.034, 0.2, 5, pants, { x: x + 0.055 * s, y: 0.2, z }), cyl(0.044, 0.034, 0.1, 5, LEATHER_DARK, { x: x + 0.055 * s, y: 0.085, z }), box(0.07, 0.05, 0.13, LEATHER_DARK, { x: x + 0.055 * s, y: 0.026, z: z + 0.025 }));
  }
  k.on(name);
  k.local({ x, z }, () => {
    k.m(folds([{ y: 0.39, r: 0.09 }, { y: 0.255, r: 0.142 }], 8, (i, j) => (j % 2 ? mix(tc.main, tc.dark, 0.35) : tc.main), 0.04, true), cyl(0.1, 0.09, 0.16, 7, tc.main, { y: 0.45 }), cyl(0.095, 0.098, 0.03, 7, LEATHER, { y: 0.385 }));
    elfFace(k, 0.635, 0, { skin, hair, r: 0.1, ear: 0.18, small: true });
  });
  k.on(name + 'Arms');
  for (const s of [1, -1]) k.m(rod([x + 0.115 * s, 0.505, z], [x + 0.09 * s, 0.4, z + 0.2], 0.036, 0.03, 5, CREAM), ico(0.034, 0, skin, { x: x + 0.09 * s, y: 0.395, z: z + 0.215 }));
}

function buildSlinger(k, tc) {
  k.on('base');
  for (const s of [1, -1]) {
    // Two long roots for a frame, curling up in front.
    k.m(tube([[0.17 * s, 0.24, -0.5], [0.19 * s, 0.22, -0.1], [0.18 * s, 0.235, 0.35], [0.15 * s, 0.32, 0.58], [0.1 * s, 0.44, 0.6]], [0.05, 0.06, 0.058, 0.045, 0.012], 6, (i, j) => (j % 2 ? WOOD : mix(WOOD, WOOD_LIGHT, 0.45))));
    k.m(strut([0.18 * s, 0.25, -0.02], [0.04 * s, 0.44, 0.24], 0.045, 0.045, WOOD_DARK));
    // Leaves in the team's color hang over the sides.
    for (const [z, h] of [[0.14, 0.27], [-0.14, 0.24]]) k.local({ x: 0.236 * s, y: 0.4, z, ry: HALF_PI * s }, () => k.local({ rx: -0.16 }, () => k.m(leaf(0.3, h, [tc.main, mix(tc.main, tc.dark, 0.35), tc.light], { bend: 0.03 }))));
  }
  for (const z of [-0.38, 0.05, 0.42]) k.m(cyl(0.036, 0.036, 0.4, 6, WOOD_DARK, { y: 0.24, z, rz: HALF_PI }));
  // The tree stands in a basket of earth.
  k.m(cyl(0.13, 0.095, 0.15, 8, '#a87c42', { y: 0.275, z: ROOT[2] }), cyl(0.142, 0.142, 0.03, 8, WOOD_DARK, { y: 0.35, z: ROOT[2] }), cyl(0.12, 0.12, 0.02, 8, MOSS, { y: 0.362, z: ROOT[2] }));
  k.on('winch').m(cyl(0.04, 0.04, 0.32, 7, WOOD_DARK, { y: 0.31, z: -0.36, rz: HALF_PI }));
  for (const s of [1, -1]) k.m(box(0.02, 0.22, 0.02, WOOD_LIGHT, { x: 0.2 * s, y: 0.31, z: -0.36 }), box(0.02, 0.02, 0.22, WOOD_LIGHT, { x: 0.2 * s, y: 0.31, z: -0.36 }));
  const young = (i, j) => (j % 2 ? '#a5a05a' : '#8f8a4c');
  k.on('arm').m(tube([ROOT, [0, 0.45, 0.33], [0, 0.63, 0.29], BEND], [0.062, 0.052, 0.045, 0.04], 6, (i, j) => (j % 2 ? WOOD : WOOD_LIGHT)));
  k.on('tip').m(tube([BEND, [0, 0.8, 0.05], [0, 0.75, -0.15], [0, 0.63, -0.33], [0, 0.5, -0.41]], [0.041, 0.036, 0.031, 0.027, 0.03], 6, young));
  k.m(cyl(0.05, 0.05, 0.075, 6, tc.main, { y: 0.79, z: 0.09, rx: HALF_PI - 0.2 }));
  // Two ribbons where it bends.
  for (const s of [1, -1]) k.local({ x: 0.03 * s, y: 0.81, z: 0.1, rx: 0.5, rz: 1.15 * s }, () => k.m(leaf(0.1, 0.27, [tc.main, tc.light], { bend: -0.06, stem: 0.5 })));
  // It is still in leaf.
  const twig = (at, rx, rz, size, c) => k.local({ x: at[0], y: at[1], z: at[2], rx, rz }, () => k.m(leaf(size * 0.5, size, c, { bend: size * 0.25 })));
  const green = [LEAF, MOSS];
  twig([0.02, 0.79, 0.0], 0.3, 2.1, 0.25, green);
  twig([-0.02, 0.78, -0.05], 0.1, -2.0, 0.24, green);
  twig([0.02, 0.72, -0.2], -0.3, 1.75, 0.2, green);
  twig([-0.02, 0.7, -0.23], 0.2, -1.7, 0.2, green);
  twig([0, 0.81, -0.08], 0.5, Math.PI, 0.2, green);
  // A broad leaf holds the acorn like a palm.
  k.m(polys(around(7, (a) => {
    const p = (d, r, y) => [CUP[0] + Math.sin(a + d) * r, CUP[1] + y, CUP[2] + Math.cos(a + d) * r];
    const h = TAU / 14;
    return [a % 2 > 1 ? WOOD : WOOD_LIGHT, p(-h, 0.04, -0.045), p(h, 0.04, -0.045), p(h, 0.12, 0.045), p(0, 0.135, 0.08), p(-h, 0.12, 0.045)];
  }), true));
  k.on('rock');
  acorn(k, 0.105, { x: CUP[0], y: CUP[1] + 0.09, z: CUP[2], rx: -0.75 });
  k.m(strut([0, CUP[1] - 0.05, CUP[2]], [0, 0.34, -0.36], 0.018, 0.018, COL.string));
  for (const [axle, z] of [['axleF', 0.36], ['axleB', -0.26]]) {
    k.on(axle).m(cyl(0.026, 0.026, 0.54, 6, WOOD_DARK, { y: 0.175, z, rz: HALF_PI }));
    for (const s of [1, -1]) slice(k, 0.285 * s, 0.175, z, 0.175, 0.1, s);
  }
  hand(k, 'a', 0.17, -0.68, tc, { skin: SKIN.olive, hair: HAIR.black, pants: CREAM_DARK });
  k.on('a').local({ x: 0.17, z: -0.68 }, () => {
    elfHair(k, 0.635, 0, HAIR.black, 0.11);
    k.m(ico(0.062, 0, HAIR.black, { y: 0.77, z: -0.05 }), cyl(0.112, 0.114, 0.026, 8, tc.light, { y: 0.69, z: -0.01, rx: -0.15 }));
  });
  // The boy is new at this.
  hand(k, 'b', -0.17, -0.72, tc, { skin: SKIN.pale, hair: HAIR.copper, pants: LEATHER });
  k.on('b').local({ x: -0.17, z: -0.72 }, () => {
    k.m(sphere(0.106, 7, 5, HAIR.copper, { y: 0.665, z: -0.018 }));
    for (const [x, z, rx, rz] of [[0, 0.06, 0.9, 0], [0.05, 0.02, 0.3, -0.8], [-0.05, 0.0, 0.1, 0.8], [0.01, -0.06, -0.8, 0]]) k.m(cone(0.04, 0.1, 4, HAIR.copper, { x, y: 0.765, z, rx, rz }));
  });
}

function poseSlinger(P, u, st, clock, dt) {
  const { b } = this;
  const up = poseEngine.call(this, P, u, st, clock, dt);
  // The stem gives a little, the top whips over and trembles.
  P.rot(b.arm, -1.32 * up, 0, 0);
  P.rot(b.tip, 1.85 * up, 0, 0);
  const s = u.attackAnim > 0 ? 1 - u.attackAnim / 0.3 : 1;
  const left = clamp01(u.cooldown / (u.def?.cooldown || 3));
  const hum = s < 1 ? 0 : smooth((left - 0.6) / 0.35);
  P.rot(b.tip, 0.16 * hum * Math.sin(clock * 34), 0, 0);
  P.rot(b.tip, 0.02 * Math.sin(clock * 1.7 + st.seed * 9), 0, 0.02 * Math.sin(clock * 1.3 + st.seed * 5));
}

const crewBones = (n, x, z) => [
  { name: n, pivot: [x, 0.32, z] },
  { name: n + 'L', pivot: [x + 0.055, 0.3, z] },
  { name: n + 'R', pivot: [x - 0.055, 0.3, z] },
  { name: n + 'Arms', parent: n, pivot: [x, 0.505, z] },
];

// ---- the Puffball Cart ----------------------------------------------------------------------

const MAN_Z = -0.52;
const GRIP = [0.13, 0.42, -0.29];
const PUFF = [0, 0.56, 0.15];
const PUFF_R = 0.285;

/** The puffball round the origin, with a ribbon on: it is a present, after all. */
export function puffball(k, r, tc) {
  k.m(sphere(r, 10, 7, SPORE, { sy: 0.92 }), sphere(r * 0.72, 8, 4, '#fbf3dd', { y: r * 0.32, sy: 0.88 }));
  const spots = [];
  for (let i = 0; i < 20; i++) {
    // Spread evenly, a little askew.
    const y = 0.9 - (i / 19) * 1.35;
    const a = i * 2.4;
    const w = Math.sqrt(1 - Math.min(0.99, y * y));
    const n = [Math.sin(a) * w, y, Math.cos(a) * w];
    const e = [Math.cos(a), 0, -Math.sin(a)];
    const f = [n[1] * e[2], n[2] * e[0] - n[0] * e[2], -n[1] * e[0]];
    const size = r * (0.1 + 0.05 * (i % 3));
    spots.push([i % 2 ? '#b98f5a' : '#9a7044', ...around(5, (b) => [0, 1, 2].map((d) => (n[d] * r * 1.035 + (e[d] * Math.cos(b) + f[d] * Math.sin(b)) * size) * (d === 1 ? 0.94 : 1)))]);
  }
  k.m(polys(spots, true));
  k.m(cyl(r * 0.13, r * 0.2, r * 0.14, 7, '#c3a472', { y: r * 0.95 }), cyl(r * 0.09, r * 0.09, r * 0.03, 6, WOOD_DARK, { y: r * 1.03 }));
  k.m(cyl(r * 1.02, r * 1.02, r * 0.3, 10, tc.main, { y: -r * 0.12 }), cyl(r * 1.035, r * 1.035, r * 0.07, 10, tc.light, { y: -r * 0.12 }));
  // The bow.
  k.local({ y: -r * 0.06, z: r * 1.04 }, () => {
    for (const s of [1, -1]) {
      k.m(prism([[0, 0], [0.11 * s, 0.075], [0.15 * s, 0], [0.11 * s, -0.05]].map(([x, y]) => [x * r * 3.4, y * r * 3.4]), 0.03, tc.main, { ry: 0.3 * s }));
      k.m(polys([[tc.dark, [0, 0, 0.01], [0.05 * s * r * 3, -0.17 * r * 3, 0.03], [0.1 * s * r * 3, -0.14 * r * 3, 0.02]]], true));
    }
    k.m(ico(r * 0.12, 0, tc.light, { z: 0.012 }));
  });
}

function buildPuffCart(k, tc) {
  k.on('cart');
  for (const s of [1, -1]) {
    k.m(tube([[GRIP[0] * s, GRIP[1] + 0.01, GRIP[2] - 0.07], [0.15 * s, 0.35, -0.1], [0.17 * s, 0.27, 0.12], [0.13 * s, 0.3, 0.42], [0.06 * s, 0.4, 0.52]], [0.02, 0.026, 0.028, 0.024, 0.008], 5, (i, j) => (j % 2 ? WOOD : WOOD_LIGHT)));
    k.m(strut([0.15 * s, 0.32, -0.04], [0.15 * s, 0.01, -0.12], 0.026, 0.026, WOOD_DARK));
  }
  k.m(cyl(0.026, 0.026, 0.42, 6, WOOD_DARK, { y: 0.165, z: 0.15, rz: HALF_PI }), box(0.3, 0.03, 0.4, WOOD, { y: 0.275, z: 0.15 }));
  // Bedded on leaves, so that it does not notice the road.
  around(8, (a, i) => k.local({ x: Math.sin(a) * 0.14, y: 0.345, z: PUFF[2] + Math.cos(a) * 0.16, ry: a }, () => k.local({ rx: -1.25 }, () => k.m(leaf(0.17, 0.2, i % 2 ? [LEAF, MOSS] : [MOSS, mix(MOSS, '#000000', 0.2)], { bend: -0.05 })))));
  k.on('wheel');
  for (const s of [1, -1]) slice(k, 0.235 * s, 0.165, 0.15, 0.165, 0.07, s);
  k.on('puff').local({ x: PUFF[0], y: PUFF[1], z: PUFF[2] }, () => puffball(k, PUFF_R, tc));

  // The man behind it: a scarf over the nose, and as much arm as he has got.
  k.local({ z: MAN_Z }, () => {
    const skin = SKIN.tan;
    const hair = HAIR.chestnut;
    elfLegs(k, LEATHER, LEATHER_DARK);
    k.on('root').m(folds([{ y: 0.41, r: 0.1 }, { y: 0.27, r: 0.15 }], 8, (i, j) => (j % 2 ? CREAM_DARK : CREAM), 0.04, true));
    k.on('torso').m(cyl(0.12, 0.098, 0.19, 8, CREAM, { y: 0.49 }), cyl(0.128, 0.105, 0.13, 8, LEATHER, { y: 0.48 }), cyl(0.104, 0.106, 0.036, 8, LEATHER_DARK, { y: 0.405 }), cyl(0.075, 0.115, 0.055, 8, tc.main, { y: 0.605 }));
    k.x(box(0.036, 0.034, 0.02, SILVER, { y: 0.405, z: 0.106 }));
    k.on('head');
    elfFace(k, HEAD_Y, 0, { skin, hair, ear: 0.2 });
    // Round eyes above the scarf.
    for (const s of [1, -1]) k.m(ico(0.027, 0, '#ffffff', { x: 0.042 * s, y: HEAD_Y + 0.016, z: 0.09 }), box(0.014, 0.018, 0.012, COL.eye, { x: 0.041 * s, y: HEAD_Y + 0.014, z: 0.116 }));
    k.m(cyl(0.119, 0.112, 0.085, 8, tc.main, { y: HEAD_Y - 0.048, z: 0.004, rx: 0.08 }), cyl(0.121, 0.12, 0.014, 8, tc.light, { y: HEAD_Y - 0.01, z: 0.006, rx: 0.08 }));
    k.m(sphere(0.118, 7, 5, hair, { y: HEAD_Y + 0.035, z: -0.022, sy: 0.92 }), cone(0.05, 0.12, 5, hair, { y: HEAD_Y + 0.12, z: 0.03, rx: 1.0 }), ico(0.032, 0, tc.dark, { y: HEAD_Y - 0.05, z: -0.125 }));
    k.on('ends');
    for (const s of [1, -1]) k.local({ x: 0.02 * s, y: HEAD_Y - 0.05, z: -0.135, rx: 0.75, rz: 0.4 * s }, () => k.m(leaf(0.075, 0.2, s > 0 ? [tc.main, tc.main] : [tc.dark, tc.main], { bend: 0.03, stem: 0.6 })));
    for (const s of [1, -1]) elfArm(k, s, { sleeve: CREAM, cuff: LEATHER_DARK, skin });
  });
}

function posePuffCart(P, u, st, clock, dt, layer) {
  const { b } = this;
  const goes = u.order?.type === 'blast' || u.order?.type === 'attack';
  st.rush = approach(st.rush || 0, goes ? 1 : 0, dt * 4);
  const { rush } = st;
  const ph = humanMotion(P, b, u, st, clock, 0.78, 0);
  const w = st.walk;
  const idle = 1 - w;
  const s = Math.sin(ph);
  const roll = (u.walkAnim || 0) / 0.165;
  const bump = Math.sin(roll * 1.9 + st.seed * 5);
  P.rot(b.wheel, roll, 0, 0);
  P.rot(b.cart, 0.1 * w + 0.02 * bump * w, 0, 0.025 * s * w);
  P.move(b.cart, 0, 0.01 * Math.abs(bump) * w * (1 + rush), 0);

  // It is never quite still: a slow breath, and a quiver that gets worse on the way.
  const t = clock + st.seed * 30;
  const breath = 0.018 * Math.sin(t * 2.3);
  const quiver = lerp(0.006, 0.03, rush) * Math.sin(t * lerp(19, 31, rush)) + 0.03 * w * Math.sin(roll * 3.1);
  P.scale(b.puff, 1 + breath + quiver + 0.05 * rush, 1 + breath - quiver * 1.4 + 0.05 * rush, 1 + breath + quiver + 0.05 * rush);
  P.rot(b.puff, 0.03 * Math.sin(t * 3.1) * (0.3 + w), 0, 0.05 * Math.sin(t * 2.2) * (0.3 + w));
  if (dt > 0 && Math.random() < dt * lerp(0.35, 5, rush)) layer.spores(st, PUFF[0], PUFF[1] + PUFF_R, PUFF[2]);

  // Leaning away from it with straight arms and a turned face; on the last run he looks where he goes.
  P.rot(b.torso, lerp(-0.12, 0.12, w) + 0.2 * rush * w, 0, 0);
  P.rot(b.legL, -s * 0.36 * w * rush - 0.12 * idle, 0, 0.05 * idle);
  P.rot(b.legR, s * 0.36 * w * rush + 0.16 * idle, 0, -0.05 * idle);
  const away = 1 - rush;
  P.rot(b.head, -0.1 * away + 0.02 * Math.sin(clock * 21) * idle * rush, 0.75 * away * smooth((Math.sin(clock * 0.8 + st.seed * 20) + 0.7) * 2), 0.12 * away);
  P.rot(b.ends, (0.5 + 0.18 * Math.sin(ph * 2)) * w + 0.05 * Math.sin(t * 1.7), 0, 0.12 * Math.sin(t * 2.1) * (0.4 + w));
  P.aim(b.armL, GRIP[0], GRIP[1], GRIP[2], b.cart);
  P.aim(b.armR, -GRIP[0], GRIP[1], GRIP[2], b.cart);
  if (rush * w > 0.5 && Math.random() < dt * 9) layer.dust(st, (Math.random() - 0.5) * 0.2);
  const k = clamp01(u.flash / 0.12);
  if (k > 0) {
    P.rot(b.torso, -0.32 * k, 0, 0);
    P.rot(b.head, -0.25 * k, 0, 0);
  }
}

export const ELF_ENGINES = {
  catapult: makeRig(
    'acorn slinger',
    [
      { name: 'base', pivot: [0, 0.2, 0.05] },
      { name: 'arm', parent: 'base', pivot: ROOT },
      { name: 'tip', parent: 'arm', pivot: BEND },
      { name: 'rock', parent: 'tip', pivot: CUP },
      { name: 'winch', parent: 'base', pivot: [0, 0.31, -0.36] },
      { name: 'axleF', pivot: [0, 0.175, 0.36] },
      { name: 'axleB', pivot: [0, 0.175, -0.26] },
      ...crewBones('a', 0.17, -0.68),
      ...crewBones('b', -0.17, -0.72),
    ],
    {
      build: buildSlinger,
      pose: poseSlinger,
      crew: ['a', 'b'],
      wheel: 0.175,
      turn: 5,
      optional: ['rock', 'a', 'aL', 'aR', 'aArms', 'b', 'bL', 'bR', 'bArms'],
      metrics: { height: 0.98, radius: 0.55 },
    },
  ),
  barrow: makeRig(
    'puffball cart',
    [
      { name: 'cart', pivot: [0, 0.165, 0.15] },
      { name: 'wheel', pivot: [0, 0.165, 0.15] },
      { name: 'puff', parent: 'cart', pivot: [0, 0.3, PUFF[2]] },
      ...elfBones([], [], [{ name: 'ends', parent: 'head', pivot: [0, HEAD_Y - 0.05, -0.135] }]).map((d) => ({ ...d, pivot: [d.pivot[0], d.pivot[1], d.pivot[2] + MAN_Z] })),
    ],
    { build: buildPuffCart, pose: posePuffCart, turn: 7, metrics: { height: 0.95, radius: 0.5 } },
  ),
};
