// The powder carriers: one keg, one fuse, one trip. The humans push theirs in a
// wheelbarrow, on tiptoe; the orcs lay it on its side and roll it.
//
// The keg wears a band in the team's colour and a red lid with a flame on it, so
// it reads as "that is going to explode" from any height. The fuse always burns;
// once there is an order to blow something up it spits, and so do the legs run.

import { box, cyl, cone, sphere, ico, polys, prism, torus, merge, mix } from './geo.js';
import { SWATCH } from './palette.js';
import { approach, clamp01, COL, HALF_PI, humanFace, humanHit, humanLegs, humanMotion, Kit, lerp, loincloth, makeRig, orcArms, orcFace, orcLegs, rod, smooth, strut, TAU } from './unit-kit.js';

const STAVE = '#96562f';
const STAVE_DARK = '#7c4425';
const DANGER = '#d0341f';
const PAINT = '#f6e6ba';
const SOOT = '#3a322c';
const ROPE = '#e9d9b0';

const FLAME = [[0, -0.5], [0.3, -0.38], [0.4, -0.08], [0.24, 0.16], [0.2, 0], [0.06, 0.52], [-0.12, 0.2], [-0.2, 0.06], [-0.26, 0.2], [-0.4, -0.08], [-0.3, -0.38]];

/** A coopered keg standing on y = 0: `r` wide at the belly, `h` tall, with 12 staves. */
export function keg(k, r, h, tc) {
  const N = 12;
  const rings = [[0, 0.8], [0.18, 0.93], [0.36, 1], [0.64, 1], [0.82, 0.93], [1, 0.8]];
  const at = (i, [y, w], out = 0) => {
    const a = (i / N) * TAU;
    return [Math.sin(a) * (r * w + out), y * h, Math.cos(a) * (r * w + out)];
  };
  const list = [];
  for (let i = 0; i < N; i++) {
    for (let j = 0; j + 1 < rings.length; j++) list.push([i % 2 ? STAVE : STAVE_DARK, at(i, rings[j]), at(i + 1, rings[j]), at(i + 1, rings[j + 1]), at(i, rings[j + 1])]);
    // The band: a stripe of paint with a lighter one along its middle.
    for (const [lo, hi, c, out] of [[0.35, 0.65, tc.main, 0.008], [0.46, 0.54, tc.light, 0.013]]) list.push([c, at(i, [lo, 1], out), at(i + 1, [lo, 1], out), at(i + 1, [hi, 1], out), at(i, [hi, 1], out)]);
  }
  k.m(polys(list));
  const hoops = [];
  for (const [y0, w0, y1, w1] of [[0.12, 0.89, 0.22, 0.95], [0.78, 0.95, 0.88, 0.89]]) {
    for (let i = 0; i < N; i++) {
      const [a, b, c, d] = [at(i, [y0, w0], 0.012), at(i + 1, [y0, w0], 0.012), at(i + 1, [y1, w1], 0.012), at(i, [y1, w1], 0.012)];
      hoops.push([SWATCH.ironDark, a, b, c, d], [SWATCH.iron, d, c, at(i + 1, [y1, w1], -0.01), at(i, [y1, w1], -0.01)], [SWATCH.iron, b, a, at(i, [y0, w0], -0.01), at(i + 1, [y0, w0], -0.01)]);
    }
  }
  k.x(polys(hoops));
  for (const [y, s] of [[0.004, -1], [h - 0.004, 1]]) {
    k.m(cyl(r * 0.83, r * 0.83, 0.02, N, STAVE_DARK, { y }), cyl(r * 0.7, r * 0.7, 0.024, N, DANGER, { y: y + 0.003 * s }));
    k.m(prism(FLAME.map(([x, z]) => [x * r * 0.86, z * r * 0.86]), 0.03, PAINT, { y: y + 0.005 * s, rx: -HALF_PI * s }));
  }
}

/** The same keg on its own, middle at the origin: { matte, metal } geometries. */
export function looseKeg(r, h, tc) {
  const k = new Kit({ b: {} });
  k.local({ y: -h / 2 }, () => keg(k, r, h, tc));
  const out = {};
  for (const mat of ['matte', 'metal']) out[mat] = merge(k.parts.filter((p) => p.mat === mat).map((p) => p.g));
  return out;
}

/** The spark at the end of the fuse: a hot core with little rays, on the current bone. */
function spark(k, x, y, z) {
  k.g(ico(0.044, 0, '#fff6c8', { x, y, z }));
  for (let i = 0; i < 6; i++) k.g(cone(0.021, 0.11, 4, i % 2 ? '#ffb02e' : '#ff7a1c', { x: x + Math.sin((i / 6) * TAU) * 0.058, y: y + (i % 2 ? 0.025 : -0.015), z: z + Math.cos((i / 6) * TAU) * 0.058, rx: HALF_PI, ry: (i / 6) * TAU }));
  k.g(cone(0.023, 0.12, 4, '#ffb02e', { x, y: y + 0.075, z }));
}

const fuse = (k, points) => {
  for (let i = 0; i + 1 < points.length; i++) k.m(rod(points[i], points[i + 1], 0.017, 0.015, 5, i % 2 ? ROPE : mix(ROPE, '#000000', 0.22)));
  const end = points[points.length - 1];
  k.m(ico(0.021, 0, SOOT, { x: end[0], y: end[1], z: end[2] }));
};

// ---- the human and his wheelbarrow ----------------------------------------------------

const MAN_Z = -0.47;
const GRIP = [0.165, 0.335, -0.36];
const TIP = [0.075, 0.862, 0.12];

function buildBarrow(k, tc) {
  // A wooden wheelbarrow with one big wheel in front.
  k.on('cart');
  for (const s of [1, -1]) {
    k.m(strut([0.09 * s, 0.17, 0.44], [GRIP[0] * s, GRIP[1], GRIP[2] - 0.06], 0.04, 0.045, SWATCH.woodLight));
    k.m(cyl(0.027, 0.027, 0.1, 6, SWATCH.leather, { x: GRIP[0] * s, y: GRIP[1] + 0.004, z: GRIP[2] - 0.02, rx: HALF_PI - 0.2 }));
    k.m(strut([0.145 * s, 0.26, -0.1], [0.17 * s, 0.005, -0.14], 0.042, 0.042, SWATCH.wood));
    // Flared side boards.
    k.m(box(0.028, 0.15, 0.43, mix(SWATCH.wood, SWATCH.woodLight, 0.5), { x: 0.205 * s, y: 0.32, z: 0.09, rz: -0.32 * s }));
    k.m(box(0.034, 0.03, 0.45, SWATCH.woodDark, { x: 0.229 * s, y: 0.392, z: 0.09, rz: -0.32 * s }));
    k.x(box(0.036, 0.09, 0.05, SWATCH.ironDark, { x: 0.092 * s, y: 0.17, z: 0.43 }));
  }
  k.m(box(0.36, 0.035, 0.42, SWATCH.wood, { y: 0.255, z: 0.09 }));
  k.m(box(0.4, 0.17, 0.028, mix(SWATCH.wood, SWATCH.woodLight, 0.35), { y: 0.33, z: 0.31, rx: 0.3 }), box(0.42, 0.028, 0.034, SWATCH.woodDark, { y: 0.412, z: 0.335, rx: 0.3 }));
  k.m(strut([-0.16, 0.12, -0.12], [0.16, 0.12, -0.12], 0.03, 0.03, SWATCH.woodDark));
  k.on('wheel');
  k.m(cyl(0.155, 0.155, 0.05, 14, SWATCH.woodLight, { y: 0.155, z: 0.46, rz: HALF_PI }));
  k.x(cyl(0.162, 0.162, 0.034, 14, SWATCH.ironDark, { y: 0.155, z: 0.46, rz: HALF_PI }));
  k.m(cyl(0.118, 0.118, 0.056, 12, SWATCH.woodDark, { y: 0.155, z: 0.46, rz: HALF_PI }));
  for (let i = 0; i < 3; i++) k.m(box(0.062, 0.25, 0.034, SWATCH.woodLight, { y: 0.155, z: 0.46, rx: (i / 3) * Math.PI }));
  k.x(cyl(0.032, 0.032, 0.2, 7, SWATCH.iron, { y: 0.155, z: 0.46, rz: HALF_PI }));
  k.on('keg');
  k.local({ y: 0.275, z: 0.08, rx: -0.07 }, () => keg(k, 0.198, 0.43, tc));
  // Lashed down, not very well.
  k.m(torus(0.205, 0.012, 4, 14, ROPE, { y: 0.43, z: 0.08, rx: HALF_PI + 0.42 }));
  fuse(k, [[0, 0.7, 0.05], [0.015, 0.765, 0.045], [0.05, 0.805, 0.075], [TIP[0], TIP[1] - 0.02, TIP[2]]]);
  k.on('spark');
  spark(k, ...TIP);

  // The man: patched smock, sleeves rolled up, a bandanna.
  k.local({ z: MAN_Z }, () => {
    humanLegs(k, '#5d6470', COL.boot);
    k.on('root');
    k.m(cyl(0.13, 0.16, 0.13, 8, COL.linen, { y: 0.305 }));
    k.on('torso');
    k.m(cyl(0.122, 0.14, 0.2, 8, COL.linen, { y: 0.47 }), cyl(0.085, 0.122, 0.04, 8, COL.linen, { y: 0.59 }));
    // A leather apron in front, a waistcoat in team colour round the rest.
    k.m(cyl(0.132, 0.15, 0.17, 8, tc.main, { y: 0.475 }), cyl(0.153, 0.156, 0.03, 8, tc.dark, { y: 0.385 }));
    k.m(box(0.17, 0.25, 0.03, SWATCH.leather, { y: 0.4, z: 0.142, rx: -0.08 }), box(0.07, 0.05, 0.036, COL.leatherDark, { x: 0.03, y: 0.36, z: 0.148 }));
    k.m(cyl(0.048, 0.055, 0.05, 6, SWATCH.skinDark, { y: 0.61 }), torus(0.068, 0.026, 5, 8, tc.light, { y: 0.602, rx: HALF_PI }));
    k.on('head');
    humanFace(k, 0.69, 0);
    // Wide eyes, a gulp of a mouth, soot on one cheek.
    for (const s of [1, -1]) k.m(sphere(0.031, 6, 4, '#ffffff', { x: 0.046 * s, y: 0.712, z: 0.097 }), sphere(0.013, 5, 4, COL.eye, { x: 0.043 * s, y: 0.71, z: 0.126 }));
    k.m(box(0.05, 0.026, 0.02, '#6b2f25', { y: 0.642, z: 0.107 }), box(0.05, 0.03, 0.02, SOOT, { x: -0.072, y: 0.668, z: 0.086, ry: -0.7 }));
    // A bandanna knotted behind, its ends flying.
    k.m(sphere(0.131, 8, 5, tc.main, { y: 0.742, z: -0.012, sy: 0.74, rx: -0.12 }), cyl(0.134, 0.136, 0.036, 9, tc.light, { y: 0.745, z: -0.006, rx: -0.12 }), ico(0.036, 0, tc.dark, { y: 0.725, z: -0.14 }));
    for (const s of [1, -1]) k.m(prism([[-0.028, 0], [0.028, 0], [0.046, -0.15], [-0.014, -0.12]], 0.016, s > 0 ? tc.main : tc.dark, { x: 0.024 * s, y: 0.722, z: -0.15, rz: 0.4 * s, rx: 0.85 }));
    for (const s of [1, -1]) {
      k.on(s > 0 ? 'armL' : 'armR');
      k.m(cyl(0.058, 0.055, 0.1, 6, COL.linen, { x: 0.187 * s, y: 0.49 }), cyl(0.041, 0.037, 0.14, 6, SWATCH.skin, { x: 0.193 * s, y: 0.39 }), ico(0.05, 0, SWATCH.skin, { x: 0.2 * s, y: 0.3 }));
      k.on('head');
    }
  });
}

const HURRY = new Set(['blast', 'attack']);
/** 0..1 as the crew makes up its mind to run. */
function hurry(u, st, dt) {
  st.rush = approach(st.rush || 0, HURRY.has(u.order?.type) ? 1 : 0, dt * 4);
  return st.rush;
}

/** The flickering star at the end of the fuse. What it spits is `UnitLayer.fizz`. */
function burn(P, b, st, clock, rush) {
  const flick = 0.5 + 0.5 * Math.sin(clock * 31 + st.seed * 40) * Math.sin(clock * 17.3);
  P.scale(b.spark, lerp(0.8 + 0.35 * flick, 1.35 + 0.75 * flick, rush));
  P.rot(b.spark, 0, clock * 9, 0);
}

function poseBarrow(P, u, st, clock, dt, layer) {
  const { b } = this;
  const rush = hurry(u, st, dt);
  const ph = humanMotion(P, b, u, st, clock, 0.74, 0);
  const w = st.walk;
  const idle = 1 - w;
  const s = Math.sin(ph);
  const roll = (u.walkAnim || 0) / 0.16;
  // The legs of the barrow come off the ground when it is pushed.
  P.rot(b.cart, 0.11 * w + 0.03 * rush * w, 0, 0.035 * s * w * (1 + rush));
  P.move(b.cart, 0, 0.012 * Math.abs(Math.sin(roll * 1.7 + st.seed * 5)) * w * (1 + 2 * rush), 0);
  P.rot(b.wheel, roll, 0, 0);
  P.rot(b.keg, 0.02 * Math.sin(roll * 2.3) * w * (1 + rush), 0, 0.03 * Math.sin(roll * 1.3 + 1) * w * (1 + rush));

  // Running: long steps, bent low over the handles, cap first.
  P.rot(b.legL, -s * 0.42 * w * rush, 0, 0);
  P.rot(b.legR, s * 0.42 * w * rush, 0, 0);
  P.rot(b.torso, 0.1 * w + 0.24 * rush * w, 0, 0);
  P.rot(b.head, -0.05 * w - 0.2 * rush * w, 0, 0);
  P.move(b.root, 0, 0.035 * Math.abs(Math.cos(ph)) * w * rush - 0.02 * rush * w, 0.03 * w);
  // Standing: he cannot keep his eyes off the fuse, and his knees knock.
  const glance = Math.sin(clock * 0.9 + st.seed * 20);
  P.rot(b.head, 0.16 * idle * smooth((glance - 0.1) * 3), -0.12 * idle, 0.035 * Math.sin(clock * 24) * idle * clamp01(glance * 2));
  const knock = 0.06 * Math.sin(clock * 26 + st.seed * 9) * idle * lerp(0.4, 1, rush);
  P.rot(b.legL, 0, 0, -0.05 * idle + knock);
  P.rot(b.legR, 0, 0, 0.05 * idle + knock);
  P.rot(b.torso, 0.08 * idle, 0, 0);
  P.aim(b.armL, GRIP[0], GRIP[1], GRIP[2], b.cart);
  P.aim(b.armR, -GRIP[0], GRIP[1], GRIP[2], b.cart);

  burn(P, b, st, clock, rush);
  if (rush * w > 0.5 && Math.random() < dt * 9) layer.dust(st, (Math.random() - 0.5) * 0.2);
  const k = clamp01(u.flash / 0.12);
  if (k > 0) {
    P.rot(b.torso, -0.32 * k, 0, 0);
    P.rot(b.head, -0.25 * k, 0, 0);
  }
}

// ---- the orc and his keg -----------------------------------------------------------------

const ORC_Z = -0.27;
const KEG_R = 0.275;
const KEG_Z = 0.27;
const KEG_L = 0.52;
const SHOULDER = [0.225, 0.52];
const ORC_TIP = [0.43, 0.63, KEG_Z + 0.02];

function buildRoller(k, tc) {
  k.on('keg');
  k.local({ x: KEG_L / 2, y: KEG_R, z: KEG_Z, rz: HALF_PI }, () => keg(k, KEG_R, KEG_L, tc));
  // Bolts round the iron, so that one sees it turn.
  for (const s of [1, -1]) for (let i = 0; i < 6; i++) k.x(ico(0.026, 0, SWATCH.iron, { x: s * KEG_L * 0.3, y: KEG_R + Math.cos((i / 6) * TAU) * KEG_R * 0.95, z: KEG_Z + Math.sin((i / 6) * TAU) * KEG_R * 0.95 }));
  // Three daubs of paint across the band.
  for (let i = 0; i < 3; i++) k.m(box(0.13, 0.012, 0.055, PAINT, { y: KEG_R + Math.cos((i / 3) * TAU) * (KEG_R + 0.014), z: KEG_Z + Math.sin((i / 3) * TAU) * (KEG_R + 0.014), rx: (i / 3) * TAU, ry: 0.5 }));
  // The fuse hangs out of the hub, where it can burn in peace.
  k.on('fuse');
  k.x(cyl(0.045, 0.05, 0.05, 7, SWATCH.ironDark, { x: KEG_L / 2 + 0.02, y: KEG_R, z: KEG_Z, rz: HALF_PI }));
  fuse(k, [[KEG_L / 2 + 0.03, KEG_R, KEG_Z], [0.36, 0.31, KEG_Z], [0.41, 0.42, KEG_Z - 0.03], [0.385, 0.53, KEG_Z], [ORC_TIP[0], ORC_TIP[1] - 0.02, ORC_TIP[2]]]);
  k.on('spark');
  spark(k, ...ORC_TIP);

  k.local({ z: ORC_Z }, () => {
    const skin = COL.orc;
    orcLegs(k, 0.09, skin, COL.burlapDark, 0.064);
    k.on('root');
    k.m(cyl(0.155, 0.172, 0.11, 8, COL.leatherDark, { y: 0.295 }));
    loincloth(k, 0.34, 0.18, 0.21, 0.172, tc);
    // Broad back, broad belly, one strap; most of his eyebrows are gone.
    k.on('torso');
    k.m(sphere(0.172, 8, 5, skin, { y: 0.415, z: 0.012, sy: 0.85 }), sphere(0.195, 8, 5, skin, { y: 0.515, z: -0.01, sx: 1.08, sy: 0.72, sz: 0.92, rx: 0.3 }));
    k.m(box(0.18, 0.06, 0.05, COL.orcLight, { y: 0.48, z: 0.142, rx: -0.15 }));
    k.m(cyl(0.172, 0.176, 0.05, 8, SWATCH.leather, { y: 0.35 }));
    k.x(box(0.06, 0.056, 0.024, SWATCH.goldDark, { y: 0.35, z: 0.172 }));
    k.m(torus(0.196, 0.03, 4, 12, tc.main, { y: 0.465, rx: HALF_PI, ry: 0.62 }));
    k.on('head');
    orcFace(k, 0.68, 0.085, skin, COL.orcDark, { r: 0.12 });
    k.m(box(0.075, 0.05, 0.02, SOOT, { x: 0.07, y: 0.64, z: 0.175, ry: 0.4 }), box(0.09, 0.04, 0.02, SOOT, { x: -0.03, y: 0.757, z: 0.165, rx: -0.5 }));
    // Smith's goggles pushed up, and a topknot that has been on fire before.
    k.m(cyl(0.124, 0.127, 0.03, 10, COL.leatherDark, { y: 0.735, z: 0.075, rx: -0.14 }));
    for (const s of [1, -1]) k.x(cyl(0.042, 0.046, 0.045, 8, SWATCH.goldDark, { x: 0.05 * s, y: 0.757, z: 0.187, rx: HALF_PI - 0.3 })).g(cyl(0.029, 0.029, 0.048, 8, '#ffcf6a', { x: 0.05 * s, y: 0.758, z: 0.19, rx: HALF_PI - 0.3 }));
    k.m(cyl(0.036, 0.05, 0.06, 6, tc.main, { y: 0.81, z: 0.045 }), cone(0.06, 0.15, 6, '#5a2b16', { y: 0.89, z: 0.03, rx: -0.35 }), cone(0.035, 0.1, 5, SOOT, { y: 0.93, z: -0.03, rx: -0.95 }));
    orcArms(k, SHOULDER[0], SHOULDER[1], 0.235, 0.057, skin);
    for (const s of [1, -1]) k.on(s > 0 ? 'armL' : 'armR').m(cyl(0.064, 0.064, 0.035, 6, tc.main, { x: 0.23 * s, y: 0.45 }));
  });
}

function poseRoller(P, u, st, clock, dt, layer) {
  const { b } = this;
  const rush = hurry(u, st, dt);
  const ph = humanMotion(P, b, u, st, clock, 0.8, 0);
  const w = st.walk;
  const idle = 1 - w;
  const s = Math.sin(ph);
  const roll = (u.walkAnim || 0) / KEG_R;
  const hop = 0.02 * Math.abs(Math.sin(roll * 1.5 + st.seed * 6)) * w * (1 + 1.5 * rush);
  for (const j of [b.keg, b.fuse]) {
    P.move(j, 0, hop, 0);
    P.rot(j, 0, 0.05 * Math.sin(roll * 0.8) * w * (1 + rush), 0);
  }
  P.rot(b.keg, roll, 0, 0);
  P.rot(b.fuse, 0.18 * Math.sin(roll) * w + 0.05 * Math.sin(clock * 3) * idle, 0, 0);

  // Leaning into it, face over the top, or patting it while he waits.
  P.rot(b.torso, 0.34 + 0.12 * w + 0.12 * rush * w, 0, 0);
  P.rot(b.head, -0.3 - 0.1 * w - 0.16 * rush * w, 0, 0);
  P.rot(b.legL, -0.16 * idle - s * 0.36 * w * rush, 0, 0.05);
  P.rot(b.legR, 0.2 * idle + s * 0.36 * w * rush, 0, -0.05);
  P.move(b.root, 0, -0.015 + 0.04 * Math.abs(Math.cos(ph)) * w * rush, 0.03 * w);
  const pat = Math.max(0, Math.sin(clock * 5 + st.seed * 8)) * smooth((Math.sin(clock * 0.7 + st.seed * 13) - 0.3) * 3) * idle;
  for (const [j, sx, off] of [[b.armL, 1, 0], [b.armR, -1, 0.5]]) {
    // Hand over hand: each palm rides the wood from the back up over the top.
    const t = (((roll * 0.55 + off) % 1) + 1) % 1;
    const on = t < 0.7 ? t / 0.7 : 1 - (t - 0.7) / 0.3;
    const a = lerp(0.72, lerp(0.25, 1.15, on), w);
    const r = KEG_R + 0.035 + (t < 0.7 ? 0 : 0.09 * Math.sin(((t - 0.7) / 0.3) * Math.PI)) * w + (sx < 0 ? 0.1 * pat : 0);
    P.aim(j, 0.16 * sx, KEG_R + Math.sin(a) * r, KEG_Z - Math.cos(a) * r, -1);
    P.scale(j, 1, 1.08, 1);
  }
  burn(P, b, st, clock, rush);
  if (rush * w > 0.5 && Math.random() < dt * 9) layer.dust(st, (Math.random() - 0.5) * 0.2);
  humanHit(P, b, u);
}

const manBones = (z, hip, hipX, waist, neck, neckZ, sx, sy) => [
  { name: 'root', pivot: [0, hip, z] },
  { name: 'torso', parent: 'root', pivot: [0, waist, z] },
  { name: 'head', parent: 'torso', pivot: [0, neck, z + neckZ] },
  { name: 'legL', parent: 'root', pivot: [hipX, hip, z] },
  { name: 'legR', parent: 'root', pivot: [-hipX, hip, z] },
  { name: 'armL', parent: 'torso', pivot: [sx, sy, z] },
  { name: 'armR', parent: 'torso', pivot: [-sx, sy, z] },
];

export const HUMAN_POWDER = {
  barrow: makeRig(
    'powder barrow',
    [
      { name: 'cart', pivot: [0, 0.155, 0.46] },
      { name: 'wheel', parent: 'cart', pivot: [0, 0.155, 0.46] },
      { name: 'keg', parent: 'cart', pivot: [0, 0.275, 0.08] },
      { name: 'spark', parent: 'keg', pivot: TIP },
      ...manBones(MAN_Z, 0.3, 0.072, 0.36, 0.58, 0, 0.185, 0.53),
    ],
    { build: buildBarrow, pose: poseBarrow, turn: 7, fuse: true, optional: ['spark'], metrics: { height: 0.92, radius: 0.5 } },
  ),
};

export const ORC_POWDER = {
  barrow: makeRig(
    'keg roller',
    [
      { name: 'keg', pivot: [0, KEG_R, KEG_Z] },
      { name: 'fuse', pivot: [KEG_L / 2, KEG_R, KEG_Z] },
      { name: 'spark', parent: 'fuse', pivot: ORC_TIP },
      ...manBones(ORC_Z, 0.29, 0.09, 0.35, 0.58, 0.05, ...SHOULDER),
    ],
    { build: buildRoller, pose: poseRoller, turn: 7, fuse: true, optional: ['spark'], metrics: { height: 0.95, radius: 0.5 } },
  ),
};
