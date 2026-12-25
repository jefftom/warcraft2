// What the elves' units have in common: their colors, slim figures with ears that
// can be read from above, leaves, bent twigs and hair, and how a bow taller than
// its owner is drawn. Used by the elf-*.js files, the same way as unit-kit.js.

import * as THREE from 'three';
import { box, cone, cyl, ico, mix, polys, prism, sphere } from './geo.js';
import { approach, clamp01, COL, HALF_PI, inCombat, rod, smooth, strut, TAU } from './unit-kit.js';

export const WOOD = '#8a6a44';
export const WOOD_DARK = '#5c452c';
export const WOOD_LIGHT = '#b48f5e';
export const MOSS = '#6f9a45';
export const LEAF = '#9cc45a';
export const CREAM = '#f2e8cf';
export const CREAM_DARK = '#cdbf9c';
export const SILVER = '#c9d3d6';
export const SILVER_DARK = '#8b989e';
export const LAMP = '#ffd27a';
export const LAMP_CORE = '#fff1c4';
export const PINK = '#e89aa5';
export const THISTLE = '#9a78c8';
export const LEATHER = '#75502f';
export const LEATHER_DARK = '#4b3320';

export const SKIN = { pale: '#f7d5b8', olive: '#dfb084', tan: '#d29a6a', brown: '#bb7f57', deep: '#8d5d40' };
export const HAIR = { copper: '#b5522a', chestnut: '#6b3b22', black: '#2b2422', honey: '#dda23e', silver: '#dfe3e6' };

const dark = (c, k = 0.3) => mix(c, '#000000', k);

// ---- shapes -------------------------------------------------------------------

/**
 * A leaf that hangs from the origin with its tip down and its rib toward +z:
 * `w` wide, `h` long, `bend` far forward at the tip. `colors` are those of its two
 * halves and of the rib, if that is to be seen. Seen from both sides.
 */
export function leaf(w, h, [a, b = a, rib], { bend = 0, fold = 0.2, stem = 0.12 } = {}) {
  const rows = [[0, stem], [0.26, 0.86], [0.5, 1], [0.76, 0.62], [1, 0]].map(([v, half]) => {
    const z = bend * v * v;
    return { y: -h * v, z, x: (w / 2) * half, edge: z - (w / 2) * half * fold };
  });
  const list = [];
  for (let i = 0; i + 1 < rows.length; i++) {
    const [p, q] = [rows[i], rows[i + 1]];
    for (const s of [1, -1]) {
      const face = [[0, p.y, p.z], [0, q.y, q.z], ...(q.x ? [[q.x * s, q.y, q.edge]] : []), [p.x * s, p.y, p.edge]];
      list.push([s > 0 ? a : b, ...(s > 0 ? face : face.reverse())]);
    }
    if (rib) {
      const r = w * 0.055;
      list.push([rib, [-r, p.y, p.z + 0.006], [-r * (q.x ? 1 : 0), q.y, q.z + 0.006], [r * (q.x ? 1 : 0), q.y, q.z + 0.006], [r, p.y, p.z + 0.006]]);
    }
  }
  return polys(list, true);
}

const _t = new THREE.Vector3();
const _n = new THREE.Vector3();
const _b = new THREE.Vector3();
const _p = new THREE.Vector3();

/** Something round and bent through `points`, as thick as `radii` say: twigs, antlers, necks, braids. `color` may be a function of the piece. */
export function tube(points, radii, segs, color) {
  const at = typeof color === 'function' ? color : () => color;
  const rings = points.map((p, i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]];
    _t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    // The same way round in every ring, or the tube would twist.
    if (!i) _n.set(Math.abs(_t.x) > 0.8 ? 0 : 1, Math.abs(_t.x) > 0.8 ? 1 : 0, 0);
    _n.addScaledVector(_t, -_n.dot(_t)).normalize();
    _b.crossVectors(_t, _n);
    const r = radii[i];
    return Array.from({ length: segs }, (_, j) => {
      const ang = (j / segs) * TAU;
      _p.set(...p).addScaledVector(_n, Math.cos(ang) * r).addScaledVector(_b, Math.sin(ang) * r);
      return [_p.x, _p.y, _p.z];
    });
  });
  const list = [];
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let j = 0; j < segs; j++) {
      const k = (j + 1) % segs;
      const top = radii[i + 1] < 0.002 ? [points[i + 1]] : [rings[i + 1][k], rings[i + 1][j]];
      const foot = radii[i] < 0.002 ? [points[i]] : [rings[i][j], rings[i][k]];
      list.push([at(i, j), ...foot, ...top]);
    }
  }
  return polys(list);
}

/** A ring of `n` things around the y axis: f(angle, index). */
export const around = (n, f, from = 0) => Array.from({ length: n }, (_, i) => f(from + (i / n) * TAU, i));

/** A five-petalled blossom that faces up, `r` across from its middle. */
export function blossom(r, color, heart, t) {
  const list = around(5, (a) => [color, [0, 0, 0], [Math.sin(a - 0.5) * r, r * 0.35, Math.cos(a - 0.5) * r], [Math.sin(a) * r * 1.15, r * 0.2, Math.cos(a) * r * 1.15], [Math.sin(a + 0.5) * r, r * 0.35, Math.cos(a + 0.5) * r]]);
  const g = polys(list, true);
  _euler.set(t.rx || 0, t.ry || 0, t.rz || 0);
  g.applyMatrix4(_m.makeRotationFromEuler(_euler).setPosition(t.x || 0, t.y || 0, t.z || 0));
  return [g, ico(r * 0.38, 0, heart, { x: t.x, y: (t.y || 0) + r * 0.12, z: t.z })];
}
const _euler = new THREE.Euler();
const _m = new THREE.Matrix4();

// ---- figures -----------------------------------------------------------------------

export const HIP = 0.34;
export const SHOULDER = [0.148, 0.565];
export const ELF_HAND_L = [0.165, 0.335, 0];
export const ELF_HAND_R = [-0.165, 0.335, 0];
export const HEAD_Y = 0.715;

/** Bones of an elf on foot; the names are those of the humans, so that their poses fit. `held` are things both hands reach for. */
export function elfBones(left = [], right = [], extra = [], held = []) {
  return [
    { name: 'root', pivot: [0, HIP, 0] },
    { name: 'torso', parent: 'root', pivot: [0, 0.4, 0] },
    { name: 'head', parent: 'torso', pivot: [0, 0.605, 0] },
    { name: 'legL', parent: 'root', pivot: [0.06, HIP, 0] },
    { name: 'legR', parent: 'root', pivot: [-0.06, HIP, 0] },
    ...held,
    { name: 'armL', parent: 'torso', pivot: [SHOULDER[0], SHOULDER[1], 0] },
    ...left,
    { name: 'armR', parent: 'torso', pivot: [-SHOULDER[0], SHOULDER[1], 0] },
    ...right,
    ...extra,
  ];
}

/** Slim legs in soft boots with a turned-down top and a toe that points up. */
export function elfLegs(k, hose, boot, greave) {
  for (const s of [1, -1]) {
    k.on(s > 0 ? 'legL' : 'legR');
    const x = 0.06 * s;
    k.m(cyl(0.05, 0.036, 0.2, 6, hose, { x, y: 0.25 }), cyl(0.05, 0.034, 0.15, 6, boot, { x, y: 0.105 }));
    k.m(box(0.074, 0.05, 0.12, boot, { x, y: 0.026, z: 0.022 }), cone(0.03, 0.07, 4, boot, { x, y: 0.045, z: 0.098, rx: 1.0 }));
    if (greave) k.x(prism([[-0.03, 0.09], [0, 0.13], [0.03, 0.09], [0.022, -0.05], [-0.022, -0.05]], 0.02, greave, { x, y: 0.13, z: 0.042 }));
  }
}

/** A slender arm: sleeve to the elbow, cuff or bracer below it, and a hand. */
export function elfArm(k, s, { sleeve, cuff, skin, metal }) {
  k.on(s > 0 ? 'armL' : 'armR');
  k.m(cyl(0.046, 0.037, 0.13, 6, sleeve, { x: 0.153 * s, y: 0.505 }));
  k[metal ? 'x' : 'm'](cyl(0.036, 0.033, 0.1, 6, cuff, { x: 0.16 * s, y: 0.4 }));
  k.m(ico(0.038, 0, skin, { x: 0.165 * s, y: 0.335 }));
}

/**
 * A head: big eyes, and pointed ears a hand long that stick out to the sides.
 * (y, z) is its middle, `hair` the color of the brows. `small` leaves out what
 * nobody could see on a little one.
 */
export function elfFace(k, y, z, { skin, hair, r = 0.11, ear = 0.2, freckles = false, scowl = 0, small = false }) {
  const shade = mix(skin, '#8a3a20', 0.2);
  k.m(sphere(r, 8, 5, skin, { y, z, sx: 0.96 }), box(0.024, 0.036, 0.034, shade, { y: y - 0.014, z: z + r * 0.98 }));
  if (!small) k.m(box(0.044, 0.012, 0.014, mix(skin, '#a03028', 0.5), { y: y - 0.052, z: z + r * 0.9 }));
  for (const s of [1, -1]) {
    k.m(box(0.028, 0.04, 0.014, COL.eye, { x: 0.041 * s, y: y + 0.012, z: z + r * 0.92, ry: 0.3 * s }));
    if (!small) k.m(box(0.044, 0.012, 0.014, dark(hair, 0.2), { x: 0.043 * s, y: y + 0.045 - scowl * 0.006, z: z + r * 0.88, ry: 0.35 * s, rz: (0.12 - scowl * 0.5) * -s }));
    if (freckles) k.m(box(0.03, 0.01, 0.01, mix(skin, '#a4502a', 0.55), { x: 0.052 * s, y: y - 0.022, z: z + r * 0.9, ry: 0.4 * s }));
    elfEar(k, y, z, s, { skin, r, ear, shade });
  }
}

/** One ear: flat, its hollow to the front. */
export function elfEar(k, y, z, s, { skin, r = 0.11, ear = 0.2, shade = dark(skin) }) {
  const root = r * 0.86;
  const p = (out, up, back) => [(root + out) * s, y + up, z + back];
  const tip = p(ear, ear * 0.42, -0.045);
  const face = (color, a, b, c) => [color, ...(s > 0 ? [a, b, c] : [a, c, b])];
  const [top, low, back, mid] = [p(0, 0.052, 0), p(0.015, -0.05, 0.012), p(0.01, 0.0, -0.05), p(0.03, 0.004, 0.026)];
  k.m(polys([face(skin, top, mid, tip), face(shade, mid, low, tip), face(skin, back, top, tip), face(skin, low, back, tip)], true));
}

/** Hair close to the skull; what hangs from it is up to the figure. */
export function elfHair(k, y, z, color, r = 0.12) {
  k.m(sphere(r, 7, 5, color, { y: y + 0.022, z: z - 0.026, sy: 0.96 }));
  // A parting, with a lock to either side of the brow.
  for (const s of [1, -1]) k.m(strut([0.018 * s, y + r * 0.96, z + 0.045], [0.094 * s, y + 0.03, z + r * 0.62], 0.05, 0.022, mix(color, '#ffffff', 0.08)));
}

// ---- weapons ---------------------------------------------------------------------------

/** A spear or lance with its hand at the origin, from `foot` below to `top` above, tipped with a silver leaf of length `head`. */
export function spear(k, foot, top, head, tc, r = 0.015) {
  k.m(rod([0, -foot, 0], [0, top, 0], r, r * 0.9, 6, WOOD_LIGHT), cyl(r * 1.7, r * 1.7, 0.1, 6, LEATHER, {}));
  k.m(cyl(r * 1.9, r * 1.5, 0.045, 6, tc.main, { y: top - 0.05 }));
  const w = head * 0.2;
  k.x(prism([[0, 0], [w, head * 0.32], [w * 0.72, head * 0.62], [0, head], [-w * 0.72, head * 0.62], [-w, head * 0.32]], 0.022, SILVER, { y: top - 0.02 }));
  k.x(cone(r * 1.5, 0.06, 5, SILVER_DARK, { y: -foot - 0.02, rx: Math.PI }));
}

/**
 * A bow and its arrow for the bones `bow`, `strT`, `strB` and `arrow`, held at
 * `hand`. `half` its height, `set` how far the string stands back; `curl` turns
 * the ends of a recurve forward again.
 */
export function bowShape(hand, half, set, curl = 0) {
  const at = (t) => {
    const a = Math.abs(t);
    return [hand[0], hand[1] + half * t, hand[2] - set * a * a * a ** 0.4 + (a > 0.8 ? curl * ((a - 0.8) / 0.2) ** 2 : 0)];
  };
  const top = at(1);
  const nock = [hand[0], hand[1], top[2]];
  return { half, at, nock };
}
export const bowBones = ({ at, nock }, hand, parent = 'armL') => [
  { name: 'bow', parent, pivot: hand },
  { name: 'strT', parent: 'bow', pivot: at(1) },
  { name: 'strB', parent: 'bow', pivot: at(-1) },
  { name: 'arrow', parent: 'bow', pivot: nock },
];
export function buildBow(k, { at, nock }, tc, { r = 0.017, wood = WOOD, grip = 0.12 } = {}) {
  k.on('bow');
  const ts = [-1, -0.84, -0.48, 0, 0.48, 0.84, 1];
  k.m(tube(ts.map(at), ts.map((t) => r * (1.2 - 0.6 * Math.abs(t))), 4, (i) => (i % 5 ? wood : WOOD_LIGHT)));
  k.m(strut(at(-grip), at(grip), r * 2.5, r * 2.5, tc.main));
  for (const t of [-1, 1]) k.x(ico(r * 1.1, 0, SILVER, { x: at(t)[0], y: at(t)[1], z: at(t)[2] }));
  k.on('strT').m(strut(at(1), nock, 0.007, 0.007, COL.string));
  k.on('strB').m(strut(at(-1), nock, 0.007, 0.007, COL.string));
  k.on('arrow').local({ x: nock[0] - 0.02, y: nock[1], z: nock[2] }, () => arrow(k, tc));
}

/** An arrow that lies along +z with its notch at the origin. */
export function arrow(k, tc, l = 0.52) {
  k.m(cyl(0.008, 0.008, l, 4, WOOD_LIGHT, { z: l / 2, rx: HALF_PI }), box(0.006, 0.042, 0.085, tc.light, { z: 0.05 }), box(0.042, 0.006, 0.085, CREAM, { z: 0.05 }));
  k.x(cone(0.022, 0.07, 4, SILVER, { z: l + 0.02, rx: HALF_PI }));
}

/** Quiver on the back with `n` arrows. Built around the origin, mouth up. */
export function quiver(k, tc, n = 4, r = 0.046, h = 0.27) {
  k.m(cyl(r, r * 0.8, h, 7, LEATHER, {}), cyl(r * 1.12, r * 1.12, 0.028, 7, tc.main, { y: h * 0.42 }));
  for (let i = 0; i < n; i++) {
    const a = i * 2.4;
    const d = r * 0.62 * Math.sqrt((i + 0.4) / n);
    const at = { x: Math.sin(a) * d, z: Math.cos(a) * d, rx: Math.cos(a) * 0.12, rz: -Math.sin(a) * 0.16 };
    k.m(box(0.032, 0.065, 0.007, i % 2 ? CREAM : tc.light, { ...at, y: h * 0.5 + 0.055 }), box(0.007, 0.065, 0.032, i % 2 ? CREAM : tc.light, { ...at, y: h * 0.5 + 0.055 }));
  }
}

/**
 * Aims and draws a bow made with `bowShape`. The rig carries it as `bow`; `reach`
 * is how far the string comes back. Returns how far the figure has turned to shoot (0 to 1).
 */
export function poseBow(P, rig, u, st, dt, { reach = 0.24, turn = 1, low = 0.62 } = {}) {
  const { b, bow } = rig;
  const fight = inCombat(u);
  st.aim = approach(st.aim, fight ? 1 : 0, dt * 6);
  const A = smooth(st.aim);
  let draw = 0;
  if (fight && u.attackAnim <= 0) {
    const cd = u.def.cooldown;
    draw = clamp01((cd * 0.85 - u.cooldown) / (cd * 0.5));
  }
  st.draw = approach(st.draw, draw, dt * 10);
  let d = smooth(st.draw) * reach;
  P.aim(b.armL, 0.05 * turn, low, 3, -1, A);
  P.orient(b.bow, 0, 0, 0.1, A);
  const { nock } = bow;
  if (u.attackAnim > 0) {
    // Let go: the string hums and the hand flies back past the ear.
    st.draw = 0;
    const s = 1 - u.attackAnim / 0.3;
    d = -0.03 * Math.sin(s * 30) * (1 - s);
    P.aim(b.armR, nock[0] - 0.03, nock[1] + 0.07, nock[2] - reach * 0.8, b.bow, A);
  } else P.aim(b.armR, nock[0], nock[1], nock[2], b.arrow, A);
  const ang = Math.atan2(d, bow.half);
  const len = Math.hypot(d, bow.half) / bow.half;
  P.rot(b.strT, ang, 0, 0);
  P.scale(b.strT, 1, len, 1);
  P.rot(b.strB, -ang, 0, 0);
  P.scale(b.strB, 1, len, 1);
  if (A > 0.5 && u.attackAnim <= 0 && st.draw > 0.02) P.move(b.arrow, 0, 0, -d);
  else P.hide(b.arrow);
  return A;
}

export const TEAM_LEAF = (tc) => [tc.main, mix(tc.main, tc.dark, 0.45)];
export const STEEL_LEAF = [SILVER, mix(SILVER, SILVER_DARK, 0.45)];
