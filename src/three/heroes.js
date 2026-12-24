// The four heroes. They stand a good head taller than the ranks and each has an
// outline of its own: a caped marshal with sword and round shield, a captain in
// tricorn and long coat, a warlord with a tree of an axe, and a bent old
// storm-caller whose staff ends in a bottle of lightning.

import { box, cyl, cone, sphere, ico, prism, polys, torus, mix } from './geo.js';
import { SWATCH } from './palette.js';
import {
  approach,
  COL,
  HALF_PI,
  HAND_R,
  humanBones,
  humanFace,
  humanHit,
  humanLegs,
  humanMotion,
  inCombat,
  lerp,
  loincloth,
  makeRig,
  orcArms,
  orcBones,
  orcFace,
  orcLegs,
  readiness,
  rod,
  skirt,
  smooth,
  strikeCurve,
  strut,
  TAU,
} from './unit-kit.js';

const PLATE = '#e3e8ee';
const PLATE_DARK = '#8e97a3';
const BROWN_HAIR = '#6b5545';
const GREY_HAIR = '#a79d92';
const COAT = '#33435c';
const COAT_LIGHT = '#4d6282';
const BRAID = '#8c3f22';
const STORM = '#58c8ff';

/** A cape in two hinged sheets (bones `cape` and `hem`), lined in a darker shade. */
export function cape(k, tc, { y, z, w0, w1, w2, h, colors = [tc.main, tc.dark, tc.light] }) {
  const mid = h * 0.52;
  const sheet = (ya, yb, wa, wb, n) => {
    const outside = [];
    const inside = [];
    for (let i = 0; i < n; i++) {
      const u0 = i / n - 0.5;
      const u1 = (i + 1) / n - 0.5;
      const fold = (u, w) => Math.abs(u) * 0.12 + (i % 2 ? 0 : 0.012) * (w > 0 ? 1 : 0);
      const c = i % 2 ? colors[0] : mix(colors[0], colors[1], 0.35);
      const q = [
        [u0 * wa, ya, z + fold(u0, 0)],
        [u0 * wb, yb, z - 0.05 + fold(u0, 1)],
        [u1 * wb, yb, z - 0.05 + fold(u1, 1)],
        [u1 * wa, ya, z + fold(u1, 0)],
      ];
      outside.push([c, ...q.slice().reverse()]);
      inside.push([colors[1], ...q.map(([a, b, d]) => [a, b, d + 0.012])]);
    }
    return [polys(outside), polys(inside)];
  };
  k.on('cape').m(...sheet(y, y - mid, w0, w1, 6));
  k.on('hem').m(...sheet(y - mid, y - h, w1, w2, 6));
  k.m(polys([[colors[2], [w2 / 2, y - h + 0.03, z - 0.004], [-w2 / 2, y - h + 0.03, z - 0.004], [-w2 / 2, y - h, z - 0.008], [w2 / 2, y - h, z - 0.008]]], true));
}

export function flowCape(P, b, st, clock, ph, w, stiff = 1) {
  const idle = 0.03 * Math.sin(clock * 1.3 + st.seed * 7);
  P.rot(b.cape, (0.42 * w + 0.05 * Math.sin(ph * 2) * w + idle) * stiff, 0, 0.02 * Math.sin(clock * 0.9 + st.seed * 3));
  P.rot(b.hem, (0.26 * w + 0.12 * Math.sin(ph * 2 - 1.2) * w + idle * 1.6) * stiff, 0, 0);
}

// ---- the marshal ------------------------------------------------------------------

function buildMarshal(k, tc) {
  humanLegs(k, PLATE_DARK, PLATE, { sabaton: true });
  for (const s of [1, -1]) k.on(s > 0 ? 'legL' : 'legR').x(ico(0.045, 0, SWATCH.gold, { x: 0.072 * s, y: 0.225, z: 0.045 }));
  k.on('root');
  k.x(cyl(0.155, 0.2, 0.14, 8, PLATE_DARK, { y: 0.3, sx: 1.08 }));
  for (const s of [1, -1]) k.x(box(0.1, 0.13, 0.03, PLATE, { x: 0.105 * s, y: 0.285, z: 0.165, rx: -0.12, ry: 0.35 * s }));
  k.m(box(0.13, 0.25, 0.022, tc.main, { y: 0.24, z: 0.195 }), box(0.134, 0.03, 0.026, SWATCH.gold, { y: 0.13, z: 0.195 }));
  k.on('torso');
  k.x(cyl(0.18, 0.16, 0.13, 9, PLATE, { y: 0.43, sz: 0.88 }), cyl(0.185, 0.19, 0.12, 9, PLATE, { y: 0.545, sx: 1.1, sz: 0.9 }));
  k.x(prism([[-0.12, 0.08], [0.12, 0.08], [0.1, -0.05], [0, -0.13], [-0.1, -0.05]], 0.03, PLATE, { y: 0.53, z: 0.165 }));
  k.m(prism([[-0.045, 0.075], [0.045, 0.075], [0.03, -0.05], [0, -0.1], [-0.03, -0.05]], 0.036, tc.main, { y: 0.53, z: 0.168 }));
  k.m(cyl(0.168, 0.172, 0.045, 9, SWATCH.leather, { y: 0.366, sz: 0.94 }));
  k.x(box(0.07, 0.055, 0.03, SWATCH.gold, { y: 0.366, z: 0.162 }), cyl(0.085, 0.15, 0.05, 9, PLATE_DARK, { y: 0.625 }), cyl(0.153, 0.156, 0.016, 9, SWATCH.gold, { y: 0.602 }));
  k.on('head');
  humanFace(k, 0.725, 0.0, { r: 0.118 });
  // Cropped brown hair, white at the temples, and a short beard with grey at the chin.
  k.m(sphere(0.125, 8, 6, BROWN_HAIR, { y: 0.757, z: -0.026, sy: 0.9 }), sphere(0.075, 7, 5, mix(BROWN_HAIR, '#000000', 0.14), { x: 0.02, y: 0.83, z: 0.04, sx: 1.2, sy: 0.5 }));
  k.m(box(0.15, 0.062, 0.05, BROWN_HAIR, { y: 0.647, z: 0.088 }), box(0.065, 0.07, 0.03, GREY_HAIR, { y: 0.64, z: 0.106 }), box(0.1, 0.022, 0.03, mix(BROWN_HAIR, '#ffffff', 0.14), { y: 0.69, z: 0.112 }));
  for (const s of [1, -1]) {
    k.m(box(0.02, 0.05, 0.05, GREY_HAIR, { x: 0.113 * s, y: 0.742, z: 0.012 }), box(0.03, 0.085, 0.1, BROWN_HAIR, { x: 0.1 * s, y: 0.672, z: 0.045 }));
    k.m(box(0.055, 0.02, 0.018, mix(BROWN_HAIR, '#000000', 0.35), { x: 0.045 * s, y: 0.768, z: 0.11, rz: 0.12 * s }));
  }
  for (const s of [1, -1]) {
    k.on(s > 0 ? 'armL' : 'armR');
    // Three-tiered shoulder plates with a gold rim.
    k.x(sphere(0.115, 7, 5, PLATE, { x: 0.215 * s, y: 0.575, sy: 0.8 }), cyl(0.115, 0.125, 0.025, 7, SWATCH.gold, { x: 0.222 * s, y: 0.55, rz: -0.25 * s }));
    k.x(cyl(0.088, 0.078, 0.06, 7, PLATE_DARK, { x: 0.215 * s, y: 0.5 }), cyl(0.056, 0.05, 0.13, 7, PLATE, { x: 0.205 * s, y: 0.385 }), cyl(0.062, 0.062, 0.022, 7, SWATCH.gold, { x: 0.205 * s, y: 0.435 }));
    k.m(ico(0.054, 0, SWATCH.leather, { x: 0.2 * s, y: 0.3 }));
  }
  // Round shield with a breaking wave.
  k.on('armL').local({ x: 0.29, y: 0.37, z: 0.09, ry: 0.35, rx: -0.1 }, () => {
    k.x(cyl(0.225, 0.225, 0.03, 14, SWATCH.gold, { rx: HALF_PI, z: -0.012 }), cyl(0.205, 0.205, 0.04, 14, PLATE, { rx: HALF_PI, z: -0.008 }));
    k.m(cyl(0.18, 0.19, 0.045, 14, tc.main, { rx: HALF_PI }));
    const z = 0.0245;
    k.m(polys([['#f7f4ea', [-0.17, -0.06, z], [-0.06, -0.09, z], [0.06, -0.06, z], [0.165, -0.07, z], [0.1, -0.13, z], [0, -0.16, z], [-0.1, -0.13, z]], ['#f7f4ea', [-0.12, -0.06, z], [-0.02, -0.075, z], [0.06, -0.01, z], [0.075, 0.06, z], [0.0, 0.1, z], [-0.075, 0.055, z]], [tc.main, [-0.03, -0.02, z + 0.002], [0.035, 0.0, z + 0.002], [0.045, 0.045, z + 0.002], [0.0, 0.062, z + 0.002], [-0.02, 0.03, z + 0.002]], ['#f7f4ea', [0.0, 0.1, z], [0.075, 0.06, z], [0.12, 0.03, z], [0.08, 0.1, z]]]));
  });
  // A longsword, bright as day.
  k.on('armR').local({ x: -0.205, y: 0.3, z: 0.01, rx: 0.95 }, () => {
    k.m(cyl(0.022, 0.022, 0.17, 5, tc.dark, { y: -0.02 }));
    k.x(ico(0.036, 0, SWATCH.gold, { y: -0.12 }), box(0.21, 0.034, 0.044, SWATCH.gold, { y: 0.075 }), ico(0.032, 0, SWATCH.gold, { y: 0.078, z: 0.02 }));
    k.x(prism([[-0.04, 0], [0.04, 0], [0.034, 0.46], [0, 0.56], [-0.034, 0.46]], 0.02, '#f4f8fb', { y: 0.09 }), box(0.014, 0.42, 0.026, PLATE_DARK, { y: 0.3 }));
  });
  cape(k, tc, { y: 0.62, z: -0.165, w0: 0.27, w1: 0.42, w2: 0.52, h: 0.54 });
}

function poseMarshal(P, u, st, clock, dt) {
  const { b } = this;
  const ph = humanMotion(P, b, u, st, clock, 0.95, 0.4);
  const w = st.walk;
  flowCape(P, b, st, clock, ph, w);
  P.rot(b.armL, -0.4, 0, 0.12);
  P.rot(b.armR, -0.28, 0, -0.06);
  const fight = inCombat(u);
  st.guard = approach(st.guard, fight ? 1 : 0, dt * 6);
  const g = smooth(st.guard);
  P.mixRot(b.armL, -0.95, 0, -0.2, g);
  P.rot(b.legL, -0.25 * g, 0, 0.07 * g);
  P.rot(b.legR, 0.24 * g, 0, -0.07 * g);
  const ready = readiness(u, 0.4);
  if (u.attackAnim > 0) {
    const s = 1 - u.attackAnim / 0.3;
    const k = strikeCurve(s, 0.4);
    const back = 1 - smooth((s - 0.6) / 0.4);
    P.mixRot(b.armR, lerp(-3.1, -0.45, k), 0, lerp(-0.6, 0.6, k), back);
    P.rot(b.torso, 0.1 * k * back, lerp(-0.4, 0.5, k) * back, 0);
    P.move(b.root, 0, -0.02 * k * back, 0.07 * k * back);
    P.rot(b.cape, 0.3 * k * back, 0, 0);
  } else if (ready > 0) {
    P.mixRot(b.armR, -3.1, 0, -0.6, ready);
    P.rot(b.torso, -0.08 * ready, -0.4 * ready, 0);
  }
  humanHit(P, b, u);
}

// ---- the captain ---------------------------------------------------------------------

const GUN_GRIP = [HAND_R[0], HAND_R[1], 0.0];

function buildCaptain(k, tc) {
  humanLegs(k, '#d9cdb2', COL.leatherDark, { tallBoots: true });
  k.on('root');
  k.m(cyl(0.118, 0.14, 0.12, 8, '#d9cdb2', { y: 0.31 }));
  k.on('torso');
  k.m(cyl(0.125, 0.12, 0.22, 8, COAT, { y: 0.47 }), box(0.1, 0.2, 0.05, '#efe7d2', { y: 0.475, z: 0.1 }));
  for (const s of [1, -1]) {
    k.m(strut([0.075 * s, 0.57, 0.118], [0.05 * s, 0.375, 0.13], 0.045, 0.026, COAT_LIGHT));
    for (const y of [0.42, 0.48, 0.54]) k.x(ico(0.014, 0, SWATCH.gold, { x: (0.055 + (y - 0.42) * 0.16) * s, y, z: 0.138 }));
  }
  k.m(cyl(0.13, 0.134, 0.045, 8, SWATCH.leather, { y: 0.375 }), cyl(0.135, 0.139, 0.016, 8, tc.main, { y: 0.404 }));
  k.x(box(0.05, 0.05, 0.02, SWATCH.gold, { y: 0.375, z: 0.133 }));
  // A brace of pistols across the chest, a spyglass on the hip.
  for (const [x, y, r] of [[-0.05, 0.47, 0.7], [0.055, 0.43, -0.7]]) k.m(box(0.03, 0.11, 0.03, SWATCH.woodDark, { x, y, z: 0.145, rz: r })), k.x(cyl(0.012, 0.012, 0.09, 5, SWATCH.iron, { x: x * 0.2, y: y + 0.035, z: 0.15, rz: r }));
  k.x(cyl(0.022, 0.026, 0.1, 6, SWATCH.goldDark, { x: 0.15, y: 0.34, z: 0.03, rz: 0.15 }), cyl(0.028, 0.028, 0.02, 6, SWATCH.gold, { x: 0.158, y: 0.285, z: 0.03, rz: 0.15 }));
  k.m(cyl(0.075, 0.115, 0.045, 8, tc.main, { y: 0.582 }));
  k.m(box(0.055, 0.075, 0.03, tc.light, { y: 0.553, z: 0.11, rx: -0.2 }));
  k.on('head');
  humanFace(k, 0.68, 0.015, { r: 0.104 });
  const hair = '#43271a';
  k.m(sphere(0.115, 7, 6, hair, { y: 0.692, z: -0.026 }));
  for (const s of [1, -1]) k.m(box(0.026, 0.11, 0.06, hair, { x: 0.1 * s, y: 0.655, z: 0.03 }));
  k.m(rod([0, 0.68, -0.12], [0.01, 0.5, -0.18], 0.045, 0.016, 5, hair), cyl(0.036, 0.036, 0.025, 5, tc.main, { y: 0.645, z: -0.135, rx: 0.3 }));
  // Tricorn: a low crown and three turned-up brims edged with gold.
  k.m(cyl(0.1, 0.118, 0.085, 8, COAT, { y: 0.785, z: -0.01 }), cyl(0.121, 0.121, 0.022, 8, tc.main, { y: 0.762, z: -0.01 }));
  // The front point is short and lifted, or it would hide the face from above.
  const pts = [0, 1, 2].map((i) => [Math.sin((i / 3) * TAU) * (i ? 0.24 : 0), Math.cos((i / 3) * TAU) * (i ? 0.22 : 0.185), i ? 0.768 : 0.81]);
  for (let i = 0; i < 3; i++) {
    const [ax, az, ay] = pts[i];
    const [bx, bz, by] = pts[(i + 1) % 3];
    const m = [((ax + bx) / 2) * 1.12, 0.845, ((az + bz) / 2) * 1.12 - 0.01];
    const A = [ax, ay, az - 0.01];
    const B = [bx, by, bz - 0.01];
    const inner = [((ax + bx) / 2) * 0.62, 0.745, ((az + bz) / 2) * 0.62 - 0.01];
    k.m(polys([[COAT_LIGHT, A, m, inner], [COAT, m, B, inner]], true));
    k.x(strut(A, m, 0.013, 0.013, SWATCH.gold), strut(m, B, 0.013, 0.013, SWATCH.gold));
  }
  k.m(polys([['#f7f4ea', [0.1, 0.78, 0.02], [0.17, 0.93, -0.06], [0.15, 0.9, -0.18], [0.1, 0.8, -0.1]]], true));
  // Coat tails: open at the front, lined with the team's colour.
  k.on('coat');
  const seg = 9;
  const outer = [];
  const lining = [];
  for (let i = 0; i < seg; i++) {
    const ang = (j) => 0.42 + (j / seg) * (TAU - 0.84);
    const [a0, a1] = [ang(i), ang(i + 1)];
    const p = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
    const q = [p(a0, 0.137, 0.385), p(a0, 0.235, 0.115), p(a1, 0.235, 0.115), p(a1, 0.137, 0.385)];
    outer.push([i % 2 ? COAT : mix(COAT, COAT_LIGHT, 0.5), ...q]);
    lining.push([i % 2 ? tc.main : tc.dark, ...q.map(([x, y, z]) => [x * 0.95, y, z * 0.95]).reverse()]);
  }
  k.m(polys(outer), polys(lining));
  for (const s of [1, -1]) k.m(polys([[tc.main, [0.056 * s, 0.386, 0.127], [0.1 * s, 0.115, 0.22], [0.17 * s, 0.118, 0.17], [0.095 * s, 0.386, 0.102]]], true));
  k.on('torso').m(...[1, -1].map((s) => box(0.1, 0.022, 0.09, SWATCH.gold, { x: 0.165 * s, y: 0.575, rz: -0.25 * s })));
  for (const s of [1, -1]) {
    k.on(s > 0 ? 'armL' : 'armR');
    k.m(cyl(0.058, 0.048, 0.13, 6, COAT, { x: 0.19 * s, y: 0.49 }), cyl(0.046, 0.062, 0.1, 6, COAT, { x: 0.196 * s, y: 0.385 }), cyl(0.066, 0.066, 0.035, 6, tc.main, { x: 0.198 * s, y: 0.345 }));
    k.m(ico(0.044, 0, SWATCH.skin, { x: 0.2 * s, y: 0.3 }));
  }
  // The long musket, muzzle toward +z.
  k.on('gun').local({ x: GUN_GRIP[0], y: GUN_GRIP[1], z: GUN_GRIP[2] }, () => {
    k.m(prism([[-0.03, -0.055], [0.03, -0.055], [0.022, 0.03], [-0.022, 0.03]], 0.17, SWATCH.wood, { z: -0.12, rx: 0.18, y: -0.01 }), box(0.036, 0.045, 0.52, SWATCH.wood, { y: 0.018, z: 0.2 }));
    k.x(cyl(0.017, 0.02, 0.78, 6, '#4a5058', { y: 0.05, z: 0.36, rx: HALF_PI }), box(0.02, 0.05, 0.03, SWATCH.gold, { x: 0.022, y: 0.06, z: 0.0 }));
    for (const z of [0.12, 0.4, 0.62]) k.x(cyl(0.028, 0.028, 0.024, 6, SWATCH.gold, { y: 0.043, z, rx: HALF_PI }));
  });
}

function poseCaptain(P, u, st, clock, dt, layer) {
  const { b } = this;
  const ph = humanMotion(P, b, u, st, clock, 0.86, 0.5);
  const w = st.walk;
  P.rot(b.coat, 0.22 * w + 0.06 * Math.sin(ph * 2) * w + 0.02 * Math.sin(clock * 1.4 + st.seed * 7), 0, 0);
  // Musket sloped over the shoulder until there is something to shoot at.
  const fight = inCombat(u);
  st.aim = approach(st.aim, fight ? 1 : 0, dt * 6);
  const A = smooth(st.aim);
  let kick = 0;
  if (u.attackAnim > 0) kick = smooth(u.attackAnim / 0.3);
  P.mixRot(b.armR, -1.15, 0, 0.05, 1 - A);
  let tilt = -2.05 + 0.04 * Math.sin(ph * 2) * w;
  if (A > 0) {
    P.rot(b.root, 0, 0.35 * A, 0);
    P.rot(b.torso, -0.16 * kick * A, 0.2 * A, 0);
    P.rot(b.head, 0.05, -0.5 * A, 0.08 * A);
    P.rot(b.legL, -0.24 * A, 0, 0.08 * A);
    P.rot(b.legR, 0.22 * A, 0, -0.08 * A);
    P.aim(b.armR, -0.05, 0.56, 0.26 - 0.07 * kick, -1, A);
    tilt = lerp(tilt, -0.02 - 0.3 * kick, A);
    P.aim(b.armL, GUN_GRIP[0], GUN_GRIP[1], GUN_GRIP[2] + 0.24, b.gun, A);
  }
  P.orient(b.gun, tilt, 0.12 * (1 - A), 0, 1);
  if (st.fired) layer.gunSmoke(st, -0.05, 0.78, 0.95, 0, 0.62);
  humanHit(P, b, u);
}

// ---- the warlord ------------------------------------------------------------------------

const WARLORD_HAND = [-0.25, 0.31, 0];

function buildWarlord(k, tc) {
  const skin = COL.orc;
  orcLegs(k, 0.088, skin, '#5b4632', 0.06);
  k.on('root');
  k.m(cyl(0.145, 0.165, 0.12, 8, COL.leatherDark, { y: 0.335 }));
  loincloth(k, 0.375, 0.17, 0.27, 0.165, tc);
  for (const s of [1, -1]) k.m(prism([[-0.06, 0], [0.06, 0], [0.035, -0.17], [-0.035, -0.17]], 0.02, COL.fur, { x: 0.155 * s, y: 0.37, ry: HALF_PI * s, rx: 0 }));
  k.on('torso');
  k.m(cyl(0.14, 0.14, 0.14, 8, skin, { y: 0.45, sz: 0.9 }), cyl(0.18, 0.15, 0.15, 8, skin, { y: 0.585, sx: 1.12, sz: 0.88 }), cyl(0.09, 0.185, 0.07, 8, skin, { y: 0.69, sx: 1.12, sz: 0.88 }));
  // Hide and iron across the chest, a team sash over the shoulder.
  k.m(cyl(0.186, 0.162, 0.1, 8, SWATCH.leather, { y: 0.585, sx: 1.13, sz: 0.93 }));
  for (const s of [1, -1]) k.x(cyl(0.062, 0.075, 0.035, 6, SWATCH.iron, { x: 0.08 * s, y: 0.595, z: 0.165, rx: HALF_PI, ry: 0 }));
  k.m(skirt(0.222, 0.182, 0.222, 0.182, 0.075, 12, tc.main, { y: 0.555, rz: 0.8 }), skirt(0.225, 0.185, 0.225, 0.185, 0.02, 12, tc.light, { y: 0.555, rz: 0.8 }));
  k.m(cyl(0.155, 0.158, 0.06, 8, SWATCH.leather, { y: 0.4 }));
  k.x(cyl(0.05, 0.058, 0.03, 7, SWATCH.gold, { y: 0.4, z: 0.158, rx: HALF_PI }));
  k.on('head');
  orcFace(k, 0.79, 0.035, skin, COL.orcDark, { r: 0.108 });
  k.m(sphere(0.118, 8, 6, BRAID, { y: 0.825, z: -0.012, sy: 0.85 }), box(0.07, 0.06, 0.17, BRAID, { y: 0.915, z: -0.01, rx: 0.12 }));
  for (const s of [1, -1]) k.m(box(0.02, 0.055, 0.014, tc.main, { x: 0.06 * s, y: 0.79, z: 0.128, rz: 0.2 * s })), k.x(ico(0.02, 0, SWATCH.gold, { x: 0.2 * s, y: 0.79, z: 0.02 }));
  k.on('braid');
  for (const [y, z, r] of [[0.8, -0.14, 0.055], [0.72, -0.19, 0.05], [0.64, -0.21, 0.046], [0.56, -0.22, 0.04]]) k.m(ico(r, 0, mix(BRAID, '#000000', (0.8 - y) * 0.6), { y, z, sy: 1.15 }));
  k.x(cyl(0.036, 0.036, 0.03, 6, SWATCH.gold, { y: 0.505, z: -0.222 }));
  k.m(cone(0.03, 0.08, 5, BRAID, { y: 0.455, z: -0.222, rx: Math.PI }));
  orcArms(k, 0.245, 0.62, WARLORD_HAND[1], 0.058, skin);
  // A split oak trunk for a pauldron, held together by iron bands.
  k.on('armL').local({ x: 0.27, y: 0.65, rz: -0.4 }, () => {
    for (const [a, c] of [[-0.5, SWATCH.wood], [0.02, SWATCH.woodLight], [0.54, SWATCH.wood]]) k.m(prism([[-0.05, -0.02], [0.05, -0.02], [0.042, 0.04], [-0.042, 0.04]], 0.31, c, { x: Math.sin(a) * 0.1, y: Math.cos(a) * 0.1 - 0.03, rz: -a }));
    k.m(cone(0.03, 0.12, 4, SWATCH.woodLight, { x: 0.02, y: 0.12, z: 0.15, rx: 0.9 }), cone(0.026, 0.1, 4, SWATCH.wood, { x: 0.07, y: 0.08, z: -0.16, rx: -0.9 }));
    for (const z of [-0.085, 0.085]) k.x(torus(0.115, 0.017, 4, 8, SWATCH.ironDark, { y: -0.02, z }, Math.PI));
    k.x(cone(0.032, 0.13, 5, SWATCH.steel, { y: 0.16 }));
  });
  k.on('armR').x(cyl(0.07, 0.066, 0.09, 6, SWATCH.ironDark, { x: -0.255, y: 0.4 }));
  // An axe as tall as she is: one great crescent, a spike behind.
  k.on('axe').local({ x: WARLORD_HAND[0], y: WARLORD_HAND[1], z: WARLORD_HAND[2] }, () => {
    k.m(rod([0, -0.3, 0], [0, 0.72, 0], 0.024, 0.028, 6, SWATCH.woodDark), cyl(0.034, 0.034, 0.13, 6, tc.main, { y: 0.0 }), cyl(0.034, 0.034, 0.1, 6, SWATCH.leather, { y: 0.24 }));
    k.x(box(0.075, 0.2, 0.085, SWATCH.ironDark, { y: 0.58 }), cone(0.035, 0.12, 5, SWATCH.steel, { y: -0.35, rx: Math.PI }));
    const bit = [[-0.03, -0.07], [-0.03, 0.07], [-0.14, 0.12], [-0.21, 0.22], [-0.27, 0.12], [-0.29, 0.0], [-0.27, -0.12], [-0.21, -0.22], [-0.14, -0.12]];
    k.x(prism(bit, 0.034, SWATCH.steel, { y: 0.58, ry: HALF_PI }), prism(bit.map(([x, y]) => [x * 0.76 - 0.005, y * 0.7]), 0.046, SWATCH.iron, { y: 0.58, ry: HALF_PI }));
    k.x(cone(0.045, 0.17, 4, SWATCH.steel, { y: 0.58, z: -0.12, rx: -HALF_PI }));
    k.m(polys([[tc.light, [0.0, 0.46, -0.03], [0.0, 0.28, -0.12], [0.0, 0.3, -0.03]], [tc.main, [0.0, 0.46, -0.03], [0.0, 0.22, -0.05], [0.0, 0.3, 0.0]]], true));
  });
}

function poseWarlord(P, u, st, clock, dt) {
  const { b } = this;
  const ph = humanMotion(P, b, u, st, clock, 1.02, 0.5);
  const w = st.walk;
  P.rot(b.torso, 0.03, 0, 0.05 * Math.sin(ph) * w);
  P.rot(b.braid, 0.3 * w + 0.1 * Math.sin(ph * 2) * w, 0, 0.1 * Math.sin(clock * 1.1 + st.seed * 5));
  const fight = inCombat(u);
  st.guard = approach(st.guard, fight ? 1 : 0, dt * 7);
  const g = smooth(st.guard);
  // At rest the axe stands on its foot beside her; on the march it rides the shoulder.
  P.mixRot(b.armR, lerp(-0.72, -1.05, w), 0, lerp(-0.18, 0.1, w), 1 - g);
  let tilt = lerp(0.0, -0.8, w);
  let roll = lerp(0.35, HALF_PI, w);
  if (g > 0) {
    let raise = readiness(u, 0.45);
    let down = 0;
    if (u.attackAnim > 0) {
      const s = 1 - u.attackAnim / 0.3;
      down = strikeCurve(s, 0.42) * (1 - smooth((s - 0.65) / 0.35));
      raise = 1 - smooth(s / 0.42);
    }
    P.mixRot(b.armR, lerp(lerp(-1.0, -2.8, raise), -0.8, down), 0, 0.4, g);
    tilt = lerp(tilt, lerp(lerp(0.4, -1.2, raise), 1.9, down), g);
    roll = lerp(roll, 0, g);
    P.rot(b.torso, lerp(lerp(0.06, -0.24, raise), 0.4, down) * g, lerp(0.12, -0.15, raise) * g, 0);
    P.move(b.root, 0, -0.03 * down * g, (0.09 * down - 0.02 * raise) * g);
    P.rot(b.legL, (-0.3 - 0.12 * down) * g, 0, 0.08 * g);
    P.rot(b.legR, (0.28 + 0.1 * down) * g, 0, -0.08 * g);
    P.aim(b.armL, WARLORD_HAND[0], WARLORD_HAND[1] + 0.22, WARLORD_HAND[2], b.axe, g);
  }
  P.orient(b.axe, tilt, roll, 0);
  humanHit(P, b, u);
}

// ---- the storm-caller -----------------------------------------------------------------------

const MOG_HAND = [-0.235, 0.3, 0.08];

function buildStormCaller(k, tc) {
  const skin = mix(COL.moss, COL.orc, 0.45);
  const dark = COL.mossDark;
  const feathers = ['#2c3440', '#41505f', '#566a78'];
  for (const s of [1, -1]) {
    k.on(s > 0 ? 'legL' : 'legR');
    k.m(cyl(0.05, 0.045, 0.16, 6, '#4b3f33', { x: 0.075 * s, y: 0.14 }), box(0.1, 0.06, 0.16, skin, { x: 0.075 * s, y: 0.032, z: 0.035 }));
  }
  k.on('root');
  k.m(cyl(0.15, 0.205, 0.2, 9, '#4b3f33', { y: 0.245 }), cyl(0.209, 0.213, 0.026, 9, tc.main, { y: 0.155 }));
  k.m(box(0.12, 0.2, 0.02, tc.main, { y: 0.24, z: 0.19, rx: -0.2 }));
  k.on('torso');
  k.m(cyl(0.155, 0.155, 0.16, 8, '#5b4d3f', { y: 0.42 }), sphere(0.19, 8, 6, '#5b4d3f', { y: 0.52, z: -0.05, sy: 0.85 }));
  k.m(cyl(0.16, 0.162, 0.04, 8, COL.linenDark, { y: 0.36 }));
  // Bottles and bones at the belt.
  for (const [x, c] of [[-0.11, '#3f9ec9'], [0.04, COL.tusk], [0.12, '#6fc46a']]) k.m(ico(0.03, 0, c, { x, y: 0.315, z: Math.sqrt(0.03 - x * x) + 0.005, sy: 1.3 }));
  // A shawl in team colour under a mantle of storm-grey feathers.
  k.m(cyl(0.1, 0.245, 0.13, 9, tc.main, { y: 0.565, z: -0.02 }), cyl(0.248, 0.25, 0.022, 9, tc.light, { y: 0.505, z: -0.02 }));
  k.on('head');
  orcFace(k, 0.6, 0.18, skin, dark, { r: 0.1 });
  for (const s of [1, -1]) k.m(box(0.075, 0.03, 0.05, '#e9ece8', { x: 0.045 * s, y: 0.652, z: 0.272, rz: -0.3 * s }));
  k.m(sphere(0.13, 8, 6, '#3a4452', { y: 0.625, z: 0.125 }), cyl(0.104, 0.104, 0.03, 8, tc.main, { y: 0.612, z: 0.215, rx: HALF_PI + 0.1 }), cone(0.08, 0.2, 6, '#3a4452', { y: 0.7, z: -0.0, rx: -2.1 }));
  k.on('beard');
  const white = '#eef0ec';
  k.m(prism([[-0.095, 0.05], [0.095, 0.05], [0.12, -0.08], [0.075, -0.24], [0, -0.33], [-0.075, -0.24], [-0.12, -0.08]], 0.07, white, { y: 0.52, z: 0.255, rx: -0.12 }), prism([[-0.05, 0.03], [0.05, 0.03], [0.045, -0.2], [0, -0.29], [-0.045, -0.2]], 0.05, mix(white, '#9fb0b8', 0.35), { y: 0.5, z: 0.29, rx: -0.12 }));
  for (const s of [1, -1]) k.m(rod([0.02 * s, 0.548, 0.29], [0.115 * s, 0.5, 0.3], 0.028, 0.008, 5, white));
  k.x(cyl(0.05, 0.05, 0.022, 7, SWATCH.gold, { y: 0.345, z: 0.305, rx: -0.1 }));
  // Layers of long feathers down the back.
  k.on('cape');
  const list = [];
  for (let row = 0; row < 4; row++) {
    const n = 5 + row;
    const y = 0.6 - row * 0.115;
    const r = 0.17 + row * 0.032;
    for (let i = 0; i < n; i++) {
      const a = Math.PI + ((i + 0.5) / n - 0.5) * 2.7;
      const p = (da, rr, yy) => [Math.sin(a + da) * rr, yy, Math.cos(a + da) * rr - 0.03];
      const c = feathers[(i + row) % 3];
      const d = 1.6 / n;
      list.push([c, p(-d, r, y), p(d, r, y), p(d * 0.7, r + 0.055, y - 0.15), p(0, r + 0.065, y - 0.2), p(-d * 0.7, r + 0.055, y - 0.15)]);
      if (i % 2 === row % 2) list.push([tc.main, p(-d * 0.45, r + 0.052, y - 0.135), p(d * 0.45, r + 0.052, y - 0.135), p(0, r + 0.07, y - 0.2)]);
    }
  }
  k.m(polys(list, true));
  for (const s of [1, -1]) {
    k.on(s > 0 ? 'armL' : 'armR');
    k.m(cyl(0.055, 0.075, 0.2, 6, '#4b5866', { x: 0.215 * s, y: 0.42, z: 0.03, rx: -0.2 }), cyl(0.078, 0.078, 0.022, 6, tc.main, { x: 0.22 * s, y: 0.33, z: 0.05, rx: -0.2 }));
    k.m(ico(0.044, 0, skin, { x: 0.23 * s, y: 0.3, z: 0.075 }));
  }
  // The staff: crooked driftwood with a bottle of storm at its crook.
  k.on('staff').local({ x: MOG_HAND[0], y: MOG_HAND[1], z: MOG_HAND[2] }, () => {
    const p = [[0.0, -0.3, 0], [0.012, 0.05, 0.01], [-0.02, 0.35, -0.01], [0.01, 0.56, 0.0], [0.07, 0.68, 0.0], [0.05, 0.8, 0.0], [-0.03, 0.83, 0.0]];
    const r = [0.024, 0.027, 0.026, 0.026, 0.024, 0.02, 0.012];
    for (let i = 0; i + 1 < p.length; i++) k.m(rod(p[i], p[i + 1], r[i], r[i + 1], 5, i % 2 ? '#75604a' : '#8a7358'));
    k.m(cyl(0.034, 0.034, 0.05, 6, tc.main, { x: 0.0, y: 0.47 }), strut([-0.03, 0.83, 0], [-0.045, 0.78, 0], 0.008, 0.008, COL.string));
    k.g(ico(0.066, 1, STORM, { x: -0.045, y: 0.685 }), ico(0.036, 0, '#eafaff', { x: -0.045, y: 0.69, z: 0.045 }));
    k.x(cyl(0.02, 0.024, 0.04, 6, SWATCH.gold, { x: -0.045, y: 0.765 }), torus(0.06, 0.009, 4, 8, SWATCH.goldDark, { x: -0.045, y: 0.685 }));
    for (const s of [1, -1]) k.m(polys([['#41505f', [0.03, 0.55, 0.012 * s], [0.1, 0.42, 0.03 * s], [0.05, 0.36, 0.04 * s], [0.015, 0.48, 0.02 * s]]], true));
  });
}

function poseStormCaller(P, u, st, clock, dt, layer) {
  const { b } = this;
  const ph = humanMotion(P, b, u, st, clock, 0.72, 0.35);
  const w = st.walk;
  const idle = 1 - w;
  P.rot(b.cape, 0.16 * w + 0.05 * Math.sin(ph * 2) * w + 0.03 * Math.sin(clock * 1.2 + st.seed * 7), 0, 0);
  P.rot(b.beard, -0.1 * w + 0.06 * Math.sin(ph * 2) * w + 0.03 * Math.sin(clock * 1.7 + st.seed * 3) * idle, 0, 0.03 * Math.sin(clock * 1.1));
  P.rot(b.torso, 0.1, 0, 0);
  P.rot(b.armL, -0.35, 0, -0.1);
  // Leaning on the staff: it stays upright and pokes the ground every other step.
  P.mixRot(b.armR, -0.5 + 0.25 * Math.sin(ph) * w, 0, -0.12, 1);
  let tilt = 0.08 + 0.12 * Math.sin(ph) * w;
  const fight = inCombat(u);
  st.aim = approach(st.aim, fight ? 1 : 0, dt * 5);
  const A = smooth(st.aim);
  if (A > 0) {
    const charge = readiness(u, 0.7);
    const cast = u.attackAnim > 0 ? smooth(u.attackAnim / 0.3) : 0;
    P.mixRot(b.armR, lerp(lerp(-1.3, -2.5, charge), -1.5, cast), 0, -0.05, A);
    P.mixRot(b.armL, lerp(-0.6, -1.9, Math.max(charge, cast)), 0, 0.5 * charge, A);
    P.rot(b.torso, lerp(-0.18 * charge, 0.22, cast) * A, 0, 0);
    tilt = lerp(tilt, lerp(lerp(0.15, -0.25, charge), 0.95, cast), A);
    if (dt > 0 && Math.random() < charge * A * 0.5) layer.motes(st, -0.28, 1.35, 0.2, 0.35, 0.8, 1);
  }
  P.orient(b.staff, tilt, 0, -0.05 * w);
  if (st.fired) for (let i = 0; i < 7; i++) layer.motes(st, -0.2, 1.25, 0.6, 0.55, 0.88, 1);
  else if (dt > 0 && Math.random() < dt * 2.2) layer.motes(st, -0.34, 1.32, 0.12, 0.3, 0.75, 1);
  humanHit(P, b, u);
}

// ---- rigs --------------------------------------------------------------------------------------

export const CAPE = (y, z, h) => [
  { name: 'cape', parent: 'torso', pivot: [0, y, z] },
  { name: 'hem', parent: 'cape', pivot: [0, y - h * 0.52, z] },
];

export const HUMAN_HEROES = {
  champion: makeRig('marshal', humanBones([], [], CAPE(0.62, -0.165, 0.54)), {
    build: buildMarshal,
    pose: poseMarshal,
    scale: 1.27,
    metrics: { height: 1.17, radius: 0.42 },
  }),
  captain: makeRig('captain', humanBones([], [{ name: 'gun', parent: 'armR', pivot: GUN_GRIP }], [{ name: 'coat', parent: 'root', pivot: [0, 0.385, -0.05] }]), {
    build: buildCaptain,
    pose: poseCaptain,
    scale: 1.24,
    metrics: { height: 1.2, radius: 0.36 },
  }),
};

export const ORC_HEROES = {
  champion: makeRig(
    'warlord',
    orcBones({
      hip: 0.33,
      hipX: 0.088,
      waist: 0.4,
      neck: 0.69,
      neckZ: 0.01,
      shoulder: [0.245, 0.62],
      right: [{ name: 'axe', parent: 'armR', pivot: WARLORD_HAND, dir: [0, 1, 0] }],
      extra: [{ name: 'braid', parent: 'head', pivot: [0, 0.83, -0.12] }],
    }),
    { build: buildWarlord, pose: poseWarlord, scale: 1.27, metrics: { height: 1.26, radius: 0.42 } },
  ),
  captain: makeRig(
    'storm-caller',
    orcBones({
      hip: 0.24,
      hipX: 0.075,
      waist: 0.35,
      neck: 0.57,
      neckZ: 0.08,
      shoulder: [0.2, 0.53],
      right: [{ name: 'staff', parent: 'armR', pivot: MOG_HAND, dir: [0, 1, 0] }],
      extra: [
        { name: 'beard', parent: 'head', pivot: [0, 0.55, 0.24] },
        { name: 'cape', parent: 'torso', pivot: [0, 0.58, -0.12] },
      ],
    }),
    { build: buildStormCaller, pose: poseStormCaller, scale: 1.27, metrics: { height: 1.05, radius: 0.4 } },
  ),
};

