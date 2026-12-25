// The bedroom's woods and rocks, in place of the brick ones (see foliage.js):
// clumps of pencils, crayons and markers standing on their ends, stubs with
// curls of shavings where one has been felled, and dice, marbles, erasers and
// alphabet blocks for rocks. Woods keep to greens and bare wood, so that the
// armies' colours stand out against them. In winter the pencils are white and
// ice blue and there is cotton wool about; in the wastes they are the burnt
// colours of the box, among matches that have been struck.

import * as THREE from 'three';
import { hash } from '../../../src/three/geo.js';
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
const pencil = (h, paint, lead = LEAD, r = 0.14, wood = CEDAR) => [
  facets(r, r, h - 0.4, 6, paint, { y: (h - 0.4) / 2 }),
  facets(r * 0.34, r, 0.28, 6, wood, { y: h - 0.26 }),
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
const stub = (paint = '#4f8354', other = '#8b9a45') =>
  merge([
    facets(0.12, 0.12, 0.15, 6, paint, { y: 0.075 }),
    facets(0.07, 0.12, 0.05, 6, CEDAR, { y: 0.175 }),
    cyl(0.03, 0.07, 0.04, 6, LEAD, { y: 0.215 }),
    ...shaving(0.24, 0.12, 0.6, 0.85, paint, 4.4),
    ...shaving(-0.2, 0.2, 3.4, 0.7, other, 3.6),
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
export function letterBlock(s, letters, color, { x = 0, y = 0, z = 0, ry = 0, rz = 0, wood = '#e6cda0' } = {}) {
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

// ---- winter: white and ice-blue pencils, cotton buds and cotton wool ---------------

const COTTON = '#d9dfe4';
const COTTON_SHADE = '#c3ced8';

/** A tuft of cotton wool, `r` wide and squashed to `flat`, with lumps that don't match. */
function cotton(r, flat, t = {}, color = COTTON, w = 7, h = 4) {
  const g = new THREE.SphereGeometry(r, w, h);
  const { array } = g.attributes.position;
  for (let i = 0; i < array.length; i += 3) {
    // The same dent for the same point, so that the seam stays shut.
    const dent = 0.86 + hash(Math.round(array[i] * 97) * 31 + Math.round(array[i + 1] * 97) * 57 + Math.round(array[i + 2] * 97) * 131) * 0.28;
    for (let k = 0; k < 3; k++) array[i + k] *= dent * (k === 1 ? flat : 1);
  }
  g.computeVertexNormals();
  return part(g, color, t);
}

/** A pencil whose point comes out of a tuft. */
const cosy = (h, paint, lead, r = 0.14) => [...pencil(h, paint, lead, r), cotton(r * 1.6, 0.7, { y: h - 0.44 }, COTTON, 6, 4)];

/** A cotton bud: a paper stick and a soft head. */
const swab = (h, stick) => [tube(0.05, 0.05, h - 0.2, 6, stick, { y: (h - 0.2) / 2 }), cotton(0.12, 1.5, { y: h - 0.2 }, COTTON, 6, 4)];

const winterPencils = () =>
  merge([
    lean(cosy(1.86, '#2f6f86', '#234f63'), { x: -0.06, z: -0.1, tilt: 0.05, to: 0.4, turn: 0.2 }),
    lean(pencil(1.42, '#c9d3da', '#5d8fb4'), { x: 0.29, z: -0.25, tilt: 0.12, to: 5.2, turn: 0.5 }),
    lean(cosy(1.64, '#7fa9bd', '#4d7f98'), { x: -0.31, z: 0.18, tilt: 0.1, to: 2.6, turn: 0 }),
    lean(pencil(1.22, '#33695f', '#27524b'), { x: 0.05, z: 0.31, tilt: 0.14, to: 1.1, turn: 0.8 }),
    lean(pencil(1.52, '#3f7d78', '#2c5c5a'), { x: 0.35, z: 0.1, tilt: 0.1, to: 0.2, turn: 0.1 }),
  ]);

const winterCrayons = () =>
  merge([
    lean(marker(1.56, '#33695f', '#b9ccd6'), { x: 0.06, z: -0.1, tilt: 0.04, to: 2, turn: 0 }),
    lean(crayon(1.26, '#8fb6c8', '#b9ccd6'), { x: -0.31, z: 0.14, tilt: 0.12, to: 2.9, turn: 0.3 }),
    lean(swab(1.34, '#9fc0d2'), { x: 0.22, z: 0.29, tilt: 0.14, to: 0.9, turn: 0.2 }),
    lean(cosy(1.78, '#33695f', '#27524b'), { x: 0.33, z: -0.26, tilt: 0.08, to: 5.6, turn: 0.6 }),
    lean(pencil(1.38, '#2f6f86', '#234f63'), { x: -0.25, z: -0.3, tilt: 0.1, to: 4.1, turn: 0.4 }),
  ]);

const winterBlock = () =>
  merge([
    letterBlock(0.82, 'KOAT', '#5f86a0', { x: -0.04, z: -0.08, ry: 0.2, wood: '#cfc9bb' }),
    cotton(0.42, 0.34, { x: -0.06, y: 0.84, z: -0.1 }, COTTON, 8, 5),
    marble(0.16, '#a9cbd8', '#e3edf1', 0.36, 0.38),
    marble(0.11, '#7fa9bd', '#d5e3ea', -0.36, 0.42),
  ]);

const winterDice = () =>
  merge([
    die(0.66, [3, 1, 2], '#aebcc7', '#3c4a57', { x: -0.14, z: -0.14, ry: 0.35 }),
    cotton(0.32, 0.36, { x: -0.18, y: 0.68, z: -0.16 }, COTTON, 8, 5),
    die(0.4, [2, 1, 3], '#5a7285', '#d8dde0', { x: 0.32, z: 0.02, ry: -0.5 }),
    rbox(0.6, 0.24, 0.32, '#cdd3d6', { x: 0.0, y: 0.12, z: 0.36, ry: 0.16 }, 0.05),
    rbox(0.36, 0.255, 0.335, '#6f93a8', { x: -0.1, y: 0.12, z: 0.376, ry: 0.16 }, 0.02),
  ]);

/** Cotton wool that lies about: a pulled tuft and two crumbs of it. */
const wool = () => merge([cotton(0.24, 0.42, { y: 0.03 }, COTTON, 8, 5), cotton(0.15, 0.5, { x: 0.24, y: 0.02, z: 0.1 }), cotton(0.08, 0.6, { x: -0.22, y: 0.02, z: 0.2 }, COTTON_SHADE, 6, 4)]);

// ---- wastes: burnt colours, struck matches ----------------------------------------

const CHARRED = '#a87f50';

/** A struck match: a square stick, charred toward a black head and bent there. */
function match(h, burnt = 0.5) {
  const stick = (r1, r0, long, color, t) => tube(r1 * Math.SQRT2, r0 * Math.SQRT2, long, 4, color, t);
  const y = h * (1 - burnt);
  return [
    stick(0.065, 0.07, y, '#c89f68', { y: y / 2, ry: Math.PI / 4 }),
    stick(0.055, 0.065, h * burnt * 0.5, '#4a3426', { y: y + h * burnt * 0.25, ry: Math.PI / 4 }),
    stick(0.04, 0.055, h * burnt * 0.5, '#2a2422', { x: 0.045, y: y + h * burnt * 0.74, rz: -0.2, ry: Math.PI / 4 }),
    sphere(0.095, '#2a2422', { x: 0.1, y: h, sy: 1.35 }, 6, 5),
  ];
}

const burntPencils = () =>
  merge([
    lean(pencil(1.86, '#7a4a30', '#4f2f20', 0.14, CHARRED), { x: -0.06, z: -0.1, tilt: 0.05, to: 0.4, turn: 0.2 }),
    lean(match(1.5, 0.55), { x: 0.29, z: -0.25, tilt: 0.12, to: 5.2, turn: 0.5 }),
    lean(pencil(1.64, '#a9803f', '#7a5a2a', 0.14, CHARRED), { x: -0.31, z: 0.18, tilt: 0.1, to: 2.6, turn: 0 }),
    lean(pencil(1.22, '#4b3a35', '#2c2422', 0.14, CHARRED), { x: 0.05, z: 0.31, tilt: 0.14, to: 1.1, turn: 0.8 }),
    lean(pencil(1.52, '#6b6a3c', '#47482a', 0.14, CHARRED), { x: 0.35, z: 0.1, tilt: 0.1, to: 0.2, turn: 0.1 }),
  ]);

const burntMatches = () =>
  merge([
    lean(match(1.72, 0.6), { x: 0.06, z: -0.1, tilt: 0.06, to: 2, turn: 0 }),
    lean(crayon(1.2, '#8a5a34', '#a8794a'), { x: -0.31, z: 0.14, tilt: 0.12, to: 2.9, turn: 0.3 }),
    lean(crayon(1.0, '#5a4038', '#77564a'), { x: 0.22, z: 0.29, tilt: 0.14, to: 0.9, turn: 0.2 }),
    lean(match(1.46, 0.42), { x: 0.33, z: -0.26, tilt: 0.14, to: 5.6, turn: 1.6 }),
    lean(match(1.3, 0.7), { x: -0.25, z: -0.3, tilt: 0.15, to: 4.1, turn: 3.4 }),
    lean(pencil(1.6, '#7a4a30', '#4f2f20', 0.14, CHARRED), { x: -0.02, z: 0.1, tilt: 0.05, to: 3.1, turn: 0.4 }),
  ]);

/** What is left where matches stood: a stub of pencil, and a match broken in two. */
const burntStub = () =>
  merge([
    stub('#7a4a30', '#a9803f'),
    tube(0.075, 0.085, 0.34, 4, '#c89f68', { x: 0.14, y: 0.06, z: -0.2, rx: Math.PI / 2, rz: 0.9 }),
    sphere(0.09, '#2a2422', { x: -0.12, y: 0.08, z: -0.26 }, 6, 5),
  ]);

const darkBlock = () =>
  merge([
    letterBlock(0.82, 'KOAT', '#c9b28a', { x: -0.04, z: -0.08, ry: 0.2, wood: '#4d474b' }),
    marble(0.16, '#33313a', '#b3673a', 0.36, 0.38),
    marble(0.11, '#4b4650', '#8a7a4a', -0.36, 0.42),
  ]);

const darkDice = () =>
  merge([
    die(0.66, [3, 1, 2], '#3f3c43', '#c9b28a', { x: -0.14, z: -0.14, ry: 0.35 }),
    die(0.4, [2, 1, 3], '#5f585c', '#d8c49c', { x: 0.32, z: 0.02, ry: -0.5 }),
    rbox(0.6, 0.24, 0.32, '#6d646a', { x: 0.0, y: 0.12, z: 0.36, ry: 0.16 }, 0.05),
    rbox(0.36, 0.255, 0.335, '#3a3036', { x: -0.1, y: 0.12, z: 0.376, ry: 0.16 }, 0.02),
  ]);

/** The shapes foliage.js plants: two kinds of clump, a stub, rocks, and what lies about, if anything. */
export const roomShapes = (season) =>
  ({
    summer: () => ({ trees: [pencils(), crayons()], stump: stub(), rocks: [blockRock(), diceRock()] }),
    winter: () => ({ trees: [winterPencils(), winterCrayons()], stump: stub('#4f8596', '#c9d3da'), rocks: [winterBlock(), winterDice()], tufts: wool() }),
    wastes: () => ({ trees: [burntPencils(), burntMatches()], stump: burntStub(), rocks: [darkBlock(), darkDice()] }),
  })[season]();

/** Where the thing on tile k stands: [x, z, turn, width, height]. */
export function roomSpot(k, x, y, kind) {
  const turn = hash(k * 11) * Math.PI * 2;
  if (kind === 'rock') return [x + 0.5, y + 0.5, (hash(k * 11) - 0.5) * 1.3 + Math.floor(hash(k * 29) * 4) * (Math.PI / 2), 1, 1];
  // Woods rise and fall gently, with a few that stand out.
  const swell = 0.5 + 0.25 * Math.sin(x * 0.9 + y * 0.35) + 0.25 * Math.sin(y * 0.8 - x * 0.3);
  return [x + 0.5 + (hash(k * 5) - 0.5) * 0.16, y + 0.5 + (hash(k * 7) - 0.5) * 0.16, turn, 1 + hash(k * 13) * 0.08, 0.78 + swell * 0.22 + hash(k * 17) * 0.2];
}
