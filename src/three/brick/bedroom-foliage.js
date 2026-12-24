// The bedroom's woods and rocks, in place of the brick ones (see foliage.js):
// clumps of pencils, crayons and markers standing on their ends, stubs with
// curls of shavings where one has been felled, and dice, marbles, erasers and
// alphabet blocks for rocks. Woods keep to greens and bare wood, so that the
// armies' colours stand out against them.

import * as THREE from 'three';
import { hash } from '../geo.js';
import { cyl, merge, part, rbox, sphere } from './kit.js';

const CEDAR = '#d8a870';
const LEAD = '#3a3d40';

/** A tube of `n` flat faces from (r0) at the bottom to (r1) at the top, open at both ends. */
function facets(r1, r0, h, n, color, t) {
  const g = new THREE.CylinderGeometry(r1, r0, h, n, 1, true).toNonIndexed();
  g.deleteAttribute('normal');
  return part(g, color, t);
}

// Everything that stands in a wood is built upright with its foot in the origin
// and then leaned over as a whole.
function lean(geos, { x, z, tilt, to, turn }) {
  const m = new THREE.Matrix4().makeRotationY(turn);
  m.premultiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(Math.cos(to), 0, Math.sin(to)), tilt));
  m.setPosition(x, -0.03, z);
  const g = merge(geos);
  g.applyMatrix4(m);
  return g;
}

/** A round tube, open at both ends. */
const tube = (r1, r0, h, n, color, t) => part(new THREE.CylinderGeometry(r1, r0, h, n, 1, true), color, t);

/** A sharpened pencil, point up. */
const pencil = (h, paint, lead = LEAD, r = 0.14) => [
  facets(r, r, h - 0.4, 6, paint, { y: (h - 0.4) / 2 }),
  facets(r * 0.34, r, 0.28, 6, CEDAR, { y: h - 0.26 }),
  facets(0.004, r * 0.34, 0.12, 6, lead, { y: h - 0.06 }),
];

/** A wax crayon in its paper. */
const crayon = (h, wax, paper, r = 0.145) => [
  tube(r, r, h - 0.36, 8, paper, { y: (h - 0.36) / 2 }),
  tube(r * 0.44, r * 0.94, 0.36, 8, wax, { y: h - 0.18 }),
  part(new THREE.CircleGeometry(r * 0.44, 8), wax, { y: h, rx: -Math.PI / 2 }),
];

/** A felt pen with its cap on. */
const marker = (h, cap, barrel, r = 0.17) => [
  tube(r * 0.96, r * 0.96, h * 0.56, 8, barrel, { y: h * 0.28 }),
  tube(r * 0.94, r * 1.06, h * 0.38, 8, cap, { y: h * 0.75 }),
  part(new THREE.CircleGeometry(r * 0.94, 8), cap, { y: h * 0.94, rx: -Math.PI / 2 }),
];

// Two clumps, one to a tile. Turned and scaled, no two of them look alike.
const pencils = () =>
  merge([
    lean(pencil(1.86, '#3f7a4a', '#2f5e39'), { x: -0.06, z: -0.1, tilt: 0.05, to: 0.4, turn: 0.2 }),
    lean(pencil(1.42, '#b98a50'), { x: 0.29, z: -0.25, tilt: 0.12, to: 5.2, turn: 0.5 }),
    lean(pencil(1.64, '#568a4c', '#3f6b33'), { x: -0.31, z: 0.18, tilt: 0.1, to: 2.6, turn: 0 }),
    lean(pencil(1.22, '#2f6257', '#234a42'), { x: 0.05, z: 0.31, tilt: 0.14, to: 1.1, turn: 0.8 }),
    lean(pencil(1.52, '#467f5a', '#2f5e39'), { x: 0.35, z: 0.1, tilt: 0.1, to: 0.2, turn: 0.1 }),
  ]);

const crayons = () =>
  merge([
    lean(marker(1.56, '#2f6e4b', '#a9bb94'), { x: 0.06, z: -0.1, tilt: 0.04, to: 2, turn: 0 }),
    lean(crayon(1.26, '#5f8f42', '#7fa855'), { x: -0.31, z: 0.14, tilt: 0.12, to: 2.9, turn: 0.3 }),
    lean(crayon(1.08, '#346848', '#4f8862'), { x: 0.22, z: 0.29, tilt: 0.14, to: 0.9, turn: 0.2 }),
    lean(pencil(1.78, '#3f7a4a', '#2f5e39'), { x: 0.33, z: -0.26, tilt: 0.08, to: 5.6, turn: 0.6 }),
    lean(pencil(1.38, '#2f6257', '#234a42'), { x: -0.25, z: -0.3, tilt: 0.1, to: 4.1, turn: 0.4 }),
  ]);

/** A curl from the sharpener: part of a shallow cone with a painted rim. */
function shaving(x, z, turn, size, paint, sweep) {
  const at = (r, y, r1, y1, color) => {
    const g = new THREE.CylinderGeometry(r1, r, y1 - y, 8, 1, true, 0, sweep).translate(0, (y + y1) / 2, 0);
    // They lie open side up, so it is the inside one sees.
    g.setIndex([...g.index.array].reverse());
    g.attributes.normal.array.forEach((n, i, all) => (all[i] = -n));
    return part(g, color, { x, z, ry: turn, rz: 0.24, y: 0.02, sx: size, sy: size, sz: size });
  };
  return [at(0.04, 0, 0.2, 0.05, '#e3bd8c'), at(0.2, 0.05, 0.235, 0.062, paint)];
}

/** What is left of a clump: a short stub, broken off, and shavings. */
const stub = () =>
  merge([
    facets(0.12, 0.12, 0.15, 6, '#4f8354', { y: 0.075 }),
    facets(0.07, 0.12, 0.05, 6, CEDAR, { y: 0.175 }),
    cyl(0.03, 0.07, 0.04, 6, LEAD, { y: 0.215 }),
    ...shaving(0.24, 0.12, 0.6, 0.85, '#4f8354', 4.4),
    ...shaving(-0.2, 0.2, 3.4, 0.7, '#8b9a45', 3.6),
  ]);

// ---- rocks -------------------------------------------------------------------------

/** Which strokes make up a letter: [x, y, length, turn], in a box from -1 to 1. */
const LETTERS = {
  A: [[-0.42, 0, 2.0, 1.17], [0.42, 0, 2.0, -1.17], [0, -0.3, 0.8, 0]],
  B: [[-0.6, 0, 1.9, Math.PI / 2], [0, 0.8, 1.1, 0], [0, 0, 1.1, 0], [0, -0.8, 1.1, 0], [0.55, 0.42, 0.7, Math.PI / 2], [0.6, -0.42, 0.7, Math.PI / 2]],
  E: [[-0.55, 0, 1.9, Math.PI / 2], [0, 0.8, 1.2, 0], [-0.1, 0, 1.0, 0], [0, -0.8, 1.2, 0]],
  K: [[-0.55, 0, 1.9, Math.PI / 2], [0.12, 0.42, 1.35, 0.72], [0.12, -0.42, 1.35, -0.72]],
  O: [[-0.62, 0, 1.4, Math.PI / 2], [0.62, 0, 1.4, Math.PI / 2], [0, 0.78, 1.1, 0], [0, -0.78, 1.1, 0]],
  P: [[-0.55, 0, 1.9, Math.PI / 2], [0, 0.8, 1.1, 0], [0, 0, 1.1, 0], [0.55, 0.4, 0.8, Math.PI / 2]],
  T: [[0, 0.8, 1.7, 0], [0, -0.1, 1.8, Math.PI / 2]],
  Z: [[0, 0.8, 1.4, 0], [0, -0.8, 1.4, 0], [0, 0, 1.95, 0.9]],
};

/**
 * A wooden alphabet block `s` wide standing on (x, y, z): painted frames, and a
 * letter each on the front, the top and the two sides.
 */
export function letterBlock(s, letters, color, { x = 0, y = 0, z = 0, ry = 0, rz = 0 } = {}) {
  const wood = '#e6cda0';
  const out = [rbox(s, s, s, wood, {}, s * 0.05)];
  const faces = [[0, 0], [-Math.PI / 2, 0], [0, Math.PI / 2], [0, -Math.PI / 2]];
  faces.forEach(([rx, ry1], i) => {
    const w = s * 0.075;
    const at = (geo) => {
      geo.translate(0, 0, s * 0.5);
      return geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry1, 0)));
    };
    const bar = (bx, by, len, turn, wide, c) => at(part(new THREE.BoxGeometry(len, wide, s * 0.03), c, { x: bx, y: by, rz: turn }));
    for (const k of [-1, 1]) out.push(bar(0, k * s * 0.4, s * 0.8 + w, 0, w, color), bar(k * s * 0.4, 0, s * 0.8 - w, Math.PI / 2, w, color));
    for (const [lx, ly, len, turn] of LETTERS[letters[i % letters.length]]) out.push(bar(lx * s * 0.24, ly * s * 0.24, len * s * 0.24, turn, s * 0.1, color));
  });
  const g = merge(out);
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y + s / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz)), new THREE.Vector3(1, 1, 1)));
  return g;
}

const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]] };

/** A die, showing `up` on top, `front` and `side`. */
export function die(s, [up, front, side], color, pip, { x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0 } = {}) {
  const out = [rbox(s, s, s, color, {}, s * 0.14)];
  const spots = (n, turn) => {
    for (const [a, b] of PIPS[n]) {
      const g = part(new THREE.CircleGeometry(s * 0.1, 8), pip, { x: a * s * 0.25, y: b * s * 0.25, z: s * 0.502 });
      out.push(g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(turn)));
    }
  };
  spots(up, new THREE.Euler(-Math.PI / 2, 0, 0));
  spots(front, new THREE.Euler(0, 0, 0));
  spots(side, new THREE.Euler(0, Math.PI / 2, 0));
  spots(7 - side, new THREE.Euler(0, -Math.PI / 2, 0));
  spots(7 - front, new THREE.Euler(0, Math.PI, 0));
  const g = merge(out);
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y + s / 2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  return g;
}

/** A glass marble with a coloured twist. */
export function marble(r, color, twist, x, z, y = 0) {
  const g = sphere(r, color, {}, 12, 8);
  const { array } = g.attributes.position;
  const c = g.attributes.color.array;
  const t = new THREE.Color(twist);
  for (let i = 0; i < array.length; i += 9) {
    const a = Math.atan2(array[i + 2] + array[i + 5] + array[i + 8], array[i] + array[i + 3] + array[i + 6]) + ((array[i + 1] + array[i + 4] + array[i + 7]) / r) * 0.5;
    if (Math.sin(a * 2) > 0.45) for (let v = 0; v < 3; v++) t.toArray(c, i + v * 3);
  }
  return g.applyMatrix4(new THREE.Matrix4().makeRotationZ(0.7).setPosition(x, y + r, z));
}

const blockRock = () =>
  merge([
    letterBlock(0.82, 'KOAT', '#6d7c88', { x: -0.04, z: -0.08, ry: 0.2 }),
    marble(0.16, '#93a5ab', '#5d7f90', 0.36, 0.38),
    marble(0.11, '#8d9284', '#5c6650', -0.36, 0.42),
  ]);

const diceRock = () =>
  merge([
    die(0.66, [3, 1, 2], '#b9b2a2', '#3c3f45', { x: -0.14, z: -0.14, ry: 0.35 }),
    die(0.4, [2, 1, 3], '#666b73', '#d8d2c4', { x: 0.32, z: 0.02, ry: -0.5 }),
    // A worn eraser in its paper sleeve.
    rbox(0.6, 0.24, 0.32, '#cfc8ba', { x: 0.0, y: 0.12, z: 0.36, ry: 0.16 }, 0.05),
    rbox(0.36, 0.255, 0.335, '#66788a', { x: -0.1, y: 0.12, z: 0.376, ry: 0.16 }, 0.02),
  ]);

/** The shapes foliage.js plants: two kinds of clump, a stub, and rocks. */
export const roomShapes = () => ({ trees: [pencils(), crayons()], stump: stub(), rocks: [blockRock(), diceRock()] });

/** Where the thing on tile k stands: [x, z, turn, width, height]. */
export function roomSpot(k, x, y, kind) {
  const turn = hash(k * 11) * Math.PI * 2;
  if (kind === 'rock') return [x + 0.5, y + 0.5, (hash(k * 11) - 0.5) * 1.3 + Math.floor(hash(k * 29) * 4) * (Math.PI / 2), 1, 1];
  // Woods rise and fall gently, with a few that stand out.
  const swell = 0.5 + 0.25 * Math.sin(x * 0.9 + y * 0.35) + 0.25 * Math.sin(y * 0.8 - x * 0.3);
  return [x + 0.5 + (hash(k * 5) - 0.5) * 0.16, y + 0.5 + (hash(k * 7) - 0.5) * 0.16, turn, 1 + hash(k * 13) * 0.08, 0.78 + swell * 0.22 + hash(k * 17) * 0.2];
}
