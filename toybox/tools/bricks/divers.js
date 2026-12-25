// The boats that swim under water, for the brick style: a clockwork pike of
// brass-coloured plastic and an anglerfish with a barrel strapped to its back;
// the elves' nautilus is in elf-ships.js. A model's `move` moves its joints.
// Model origin is the waterline of a boat that has come up, and the bow points
// to +Z. Down there they are drawn over the sea, tinted and see-through: see
// `deepWater` in ../divers.js.

import * as THREE from 'three';
import { deepWater } from '../../../src/three/divers.js';
import { teamColors } from '../../../src/three/palette.js';
import { orcHead } from './heroes.js';
import { BRICK_COLORS as C, cyl, merge, part, plastic, rbox, sphere, stud, torus } from './kit.js';
import { nautilus } from './elf-ships.js';
import { assemble, jointed } from './rigged.js';
import { SEA } from './sea.js';
import { ORC_SKIN, horn } from './shipkit.js';

const BRASS = '#cf952c';
const BRASS_DARK = '#a8752a';
const COPPER = '#b4623a';
const LAMP = '#ffe08a';
const HIDE = '#3f7f70';
const HIDE_DARK = '#2b574e';
const HIDE_PALE = '#9cc2a4';
const LURE = '#b4ffc8';

const flat = (points, depth, color, t) => part(new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 1 }).translate(0, 0, -depth / 2), color, t);
/** A fin standing in the (z, y) plane. */
const fin = (points, color, x = 0, thick = 0.022) => flat(points.map(([z, y]) => [-z, y]), thick, color, { x, ry: Math.PI / 2 });
/** A fin lying flat, its points given as [x, z]. */
const flipper = (points, color, y) => flat(points.map(([x, z]) => [x, -z]), 0.022, color, { y, rx: -Math.PI / 2 });
const along = { rx: Math.PI / 2 };
const ring = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2, i));
const tooth = (x, y, z, h, up) => cyl(up ? 0.002 : 0.019, up ? 0.019 : 0.002, h, 6, C.bone, { x, y, z });

function brassPike(tc) {
  const Y = 0.07;
  const hull = [];
  // Round sections, thickest amidships, with a hoop and rivets where they meet.
  const spans = [[-0.5, 0.06], [-0.36, 0.115], [-0.17, 0.17], [0.04, 0.19], [0.24, 0.178], [0.38, 0.145]];
  spans.forEach(([z, r], i) => {
    if (i + 1 === spans.length) return;
    const [z1, r1] = spans[i + 1];
    hull.push(cyl(r1, r, z1 - z, 18, i === 3 ? tc.main : i % 2 ? BRASS : '#bd8526', { y: Y, z: (z + z1) / 2, ...along }));
    if (!i) return;
    hull.push(cyl(r * 1.05, r * 1.05, 0.03, 18, BRASS_DARK, { y: Y, z, ...along }));
    for (const a of [-1.1, -0.55, 0, 0.55, 1.1]) hull.push(sphere(0.014, C.yellow, { x: Math.sin(a) * r * 1.05, y: Y + Math.cos(a) * r * 1.05, z }, 6, 5));
  });
  // The long flat snout, and studs down the back.
  hull.push(sphere(0.146, BRASS, { y: Y, z: 0.38, sz: 0.8 }, 18, 10), rbox(0.235, 0.11, 0.36, BRASS, { y: Y + 0.012, z: 0.56, rx: 0.1 }, 0.045), rbox(0.17, 0.085, 0.12, BRASS_DARK, { y: Y - 0.008, z: 0.72, rx: 0.1 }, 0.036));
  for (const s of [-1, 1]) for (const [z, r] of [[0.52, 0.02], [0.66, 0.016]]) hull.push(sphere(r, BRASS_DARK, { x: s * 0.06, y: Y + 0.062 - (z - 0.5) * 0.1, z }, 8, 6));
  hull.push(cyl(0.045, 0.045, 0.03, 12, '#15110e', { y: Y - 0.03, z: 0.775, ...along }), torus(0.047, 0.014, C.darkGrey, { y: Y - 0.03, z: 0.785 }));
  hull.push(stud(BRASS, 0, Y + 0.155, -0.06), stud(BRASS, 0, Y + 0.16, 0.26));
  const glow = [];
  for (const s of [-1, 1]) {
    for (const [z, x] of [[-0.09, 0.182], [0.06, 0.19], [0.17, 0.185]]) {
      hull.push(cyl(0.05, 0.05, 0.03, 12, BRASS_DARK, { x: s * (x - 0.008), y: Y + 0.035, z, rz: Math.PI / 2 }));
      glow.push(cyl(0.034, 0.034, 0.036, 12, LAMP, { x: s * (x - 0.007), y: Y + 0.035, z, rz: Math.PI / 2 }));
    }
    // Headlights for eyes, with a frown over them.
    const eye = { x: s * 0.125, y: Y + 0.075, z: 0.42, rz: Math.PI / 2, ry: s * 0.35 };
    hull.push(cyl(0.066, 0.07, 0.05, 14, C.yellow, eye), cyl(0.02, 0.02, 0.062, 8, C.black, { ...eye, z: 0.432, x: s * 0.128 }), rbox(0.05, 0.032, 0.17, BRASS_DARK, { x: s * 0.128, y: Y + 0.15, z: 0.425, rx: 0.32, rz: -s * 0.35 }, 0.01));
    glow.push(cyl(0.047, 0.047, 0.056, 14, LAMP, { ...eye, x: s * 0.126 }));
    for (let i = 0; i < 4; i++) hull.push(tooth(s * (0.108 - i * 0.006), Y - 0.055, 0.47 + i * 0.07, 0.05, false));
  }
  // The hatch, and the back fin.
  hull.push(cyl(0.085, 0.1, 0.11, 16, BRASS, { y: Y + 0.215, z: 0.1 }), cyl(0.098, 0.098, 0.028, 16, tc.main, { y: Y + 0.25, z: 0.1 }), sphere(0.083, BRASS_DARK, { y: Y + 0.268, z: 0.1, sy: 0.5 }, 14, 8), stud(BRASS, 0, Y + 0.3, 0.1));
  hull.push(fin([[-0.2, 0.2], [-0.37, 0.15], [-0.45, 0.33], [-0.34, 0.33]], tc.main), fin([[-0.25, 0.2], [-0.29, 0.19], [-0.4, 0.31], [-0.37, 0.315]], tc.light, 0, 0.034));
  const jaw = [rbox(0.2, 0.055, 0.4, COPPER, { y: Y - 0.092, z: 0.545, rx: -0.07 }, 0.024), ...[-1, 1].flatMap((s) => [0, 1, 2].map((i) => tooth(s * (0.08 - i * 0.004), Y - 0.055, 0.55 + i * 0.07, 0.05, true)))];
  const scope = [cyl(0.02, 0.02, 0.36, 10, C.darkGrey, { x: 0.05, y: 0.4, z: 0.02 }), cyl(0.03, 0.03, 0.03, 10, tc.main, { x: 0.05, y: 0.5, z: 0.02 }), cyl(0.032, 0.032, 0.11, 12, BRASS, { x: 0.05, y: 0.585, z: 0.045, ...along }), cyl(0.024, 0.024, 0.012, 10, '#bff0ff', { x: 0.05, y: 0.585, z: 0.104, ...along })];
  const key = [cyl(0.02, 0.02, 0.13, 8, C.darkGrey, { y: 0.27, z: -0.13 }), ...[-1, 1].map((s) => torus(0.05, 0.019, C.steel, { x: s * 0.062, y: 0.355, z: -0.13 }))];
  const tail = [fin([[-0.47, 0.12], [-0.7, 0.31], [-0.63, 0.08], [-0.7, -0.12], [-0.47, 0.02]], tc.main), ...[[0.2, -0.61], [-0.02, -0.61]].map(([y, z]) => rbox(0.034, 0.025, 0.2, BRASS, { y: (y + 0.08) / 2 + 0.02, z: z + 0.07, rx: y > 0.1 ? 0.75 : -0.6 }, 0.008)), cyl(0.045, 0.05, 0.1, 12, BRASS_DARK, { y: 0.08, z: -0.52, ...along })];
  const prop = [sphere(0.036, C.darkGrey, { y: 0.08, z: -0.71, sz: 1.3 }, 10, 8), ...ring(3, (a) => rbox(0.055, 0.15, 0.018, C.yellow, { y: 0.085 }, 0.007).rotateY(0.45).rotateZ(a).translate(0, 0.08, -0.7))];
  const side = (s) => [flipper([[s * 0.13, 0.22], [s * 0.3, 0.1], [s * 0.29, 0.02], [s * 0.13, 0.08]], tc.main, 0.03), rbox(0.2, 0.034, 0.03, BRASS, { x: s * 0.215, y: 0.032, z: 0.155, ry: s * 0.6 }, 0.01)];
  return {
    ...jointed({
      hull: { at: [0, 0.06, 0], geos: hull },
      jaw: { at: [0, 0, 0.4], parent: 'hull', geos: jaw },
      scope: { at: [0.05, 0.4, 0.02], parent: 'hull', geos: scope },
      key: { at: [0, 0.3, -0.13], parent: 'hull', geos: key },
      finL: { at: [0.14, 0.03, 0.15], parent: 'hull', geos: side(1) },
      finR: { at: [-0.14, 0.03, 0.15], parent: 'hull', geos: side(-1) },
      tail: { at: [0, 0.07, -0.44], parent: 'hull', geos: tail },
      prop: { at: [0, 0.08, -0.7], parent: 'tail', geos: prop },
    }),
    glow: merge(glow).translate(0, -0.06, 0),
    glowOn: 'hull',
    move: (b, s) => {
      swim(b, s);
      b.prop.rotation.z = s.screw;
      b.key.rotation.y = s.screw * 0.09 + s.clock * 0.4;
      b.scope.rotation.y = (1 - s.w) * 1.1 * Math.sin(s.ph * 0.6);
      b.scope.position.y = b.scope.userData.rest.y - 0.15 * s.rise;
    },
    depth: 0.4,
    size: [1.45, 0.42, 0.66],
    nose: 0.8,
  };
}

function deepAngler(tc) {
  const hull = [
    sphere(0.33, HIDE, { y: 0.05, z: 0.08, sy: 0.88, sz: 1.22 }, 24, 14),
    sphere(0.3, HIDE_PALE, { y: 0.0, z: 0.06, sx: 1.02, sy: 0.82, sz: 1.2 }, 20, 12),
    cyl(0.09, 0.24, 0.3, 16, HIDE, { y: 0.05, z: -0.34, rx: -Math.PI / 2 }),
    // The upper lip juts out over a dark red gullet.
    sphere(0.28, HIDE, { y: 0.13, z: 0.32, sy: 0.42, sz: 0.88 }, 22, 10),
    torus(0.245, 0.032, HIDE_DARK, { y: 0.095, z: 0.325, sy: 0.84, rx: Math.PI / 2 }),
    sphere(0.24, '#5a1a22', { y: 0.05, z: 0.32, sy: 0.4, sz: 0.86 }, 18, 8),
    // Warts are studs, of course.
    ...[[0.2, 0.26, 0.2], [-0.21, 0.25, 0.1], [0.12, 0.25, -0.2], [-0.13, 0.23, -0.26]].map(([x, y, z]) => stud(HIDE_PALE, x, y, z, 10)),
    ...[[0.3, 0.13, 0.02, 0.034], [-0.31, 0.12, 0.17, 0.03], [0.24, 0.06, -0.22, 0.028]].map(([x, y, z, r]) => sphere(r, HIDE_PALE, { x, y, z }, 8, 6)),
    // A torn sail of a fin down to the tail.
    fin([[-0.17, 0.24], [-0.27, 0.42], [-0.28, 0.27], [-0.37, 0.36], [-0.38, 0.12], [-0.3, 0.14]], tc.main),
  ];
  const [glow, eyes] = [[], []];
  for (const s of [-1, 1]) {
    // Bulging yellow eyes, the lids drawn down to the middle.
    eyes.push(sphere(0.088, HIDE_DARK, { x: s * 0.185, y: 0.245, z: 0.315 }, 14, 9), sphere(0.079, '#ffd23c', { x: s * 0.19, y: 0.262, z: 0.345 }, 16, 10), sphere(0.03, C.black, { x: s * 0.192, y: 0.3, z: 0.406 }, 10, 7), rbox(0.15, 0.03, 0.11, HIDE_DARK, { x: s * 0.183, y: 0.332, z: 0.315, rz: s * 0.42, rx: 0.1 }, 0.012));
    for (const [a, h] of [[0.22, 0.1], [0.6, 0.15], [0.98, 0.1], [1.32, 0.13]]) eyes.push(tooth(s * Math.sin(a) * 0.248, 0.08 - h * 0.35, 0.325 + Math.cos(a) * 0.21, h, false));
  }
  hull.push(...eyes);
  const jaw = [
    sphere(0.31, HIDE_PALE, { y: -0.075, z: 0.31, sy: 0.4, sz: 0.94 }, 22, 10),
    torus(0.285, 0.038, HIDE_DARK, { y: -0.035, z: 0.315, sy: 0.94, rx: Math.PI / 2 }),
    cyl(0.27, 0.27, 0.03, 20, '#8a2f3c', { y: -0.04, z: 0.31, sz: 0.94 }),
    ...[-1, 1].flatMap((s) => [[0.17, 0.15], [0.5, 0.2], [0.84, 0.13], [1.14, 0.18], [1.45, 0.11]].map(([a, h]) => tooth(s * Math.sin(a) * 0.285, h * 0.4 - 0.01, 0.315 + Math.cos(a) * 0.265, h, true))),
  ];
  const curve = (points, r0, color) => part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 10, r0, 7), color);
  const at = [0, 0.51, 0.76];
  const lure = [curve([[0, 0.28, 0.3], [0, 0.5, 0.33], [0, 0.63, 0.48], [0, 0.61, 0.66], at], 0.02, HIDE_DARK), cyl(0.012, 0.034, 0.05, 8, HIDE_DARK, { x: at[0], y: at[1] + 0.066, z: at[2] })];
  glow.push(sphere(0.07, LURE, { x: at[0], y: at[1], z: at[2] }, 14, 10));
  // The saddle, and a barrel with somebody in it.
  const bz = -0.04;
  hull.push(
    cyl(0.2, 0.26, 0.07, 18, tc.main, { y: 0.32, z: bz, sx: 1.1 }), cyl(0.268, 0.274, 0.026, 18, tc.light, { y: 0.293, z: bz, sx: 1.1 }),
    ...[-1, 1].flatMap((s) => [rbox(0.026, 0.24, 0.26, tc.main, { x: s * 0.315, y: 0.2, z: bz, rz: s * 0.24 }, 0.01), rbox(0.032, 0.036, 0.265, tc.light, { x: s * 0.342, y: 0.095, z: bz, rz: s * 0.24 }, 0.008), curve([[s * 0.11, 0.44, 0.08], [s * 0.22, 0.32, 0.26], [s * 0.29, 0.13, 0.42]], 0.012, '#6a4129'), torus(0.04, 0.012, C.darkGrey, { x: s * 0.295, y: 0.09, z: 0.43, ry: Math.PI / 2 })]),
    cyl(0.15, 0.165, 0.19, 12, C.reddishBrown, { y: 0.625, z: bz }), cyl(0.165, 0.15, 0.19, 12, C.reddishBrown, { y: 0.44, z: bz }),
    ...ring(12, (a, i) => (i % 2 ? rbox(0.05, 0.3, 0.02, C.brown, { x: Math.sin(a) * 0.158, y: 0.53, z: bz + Math.cos(a) * 0.158, ry: a }, 0.005) : null)),
    cyl(0.17, 0.17, 0.036, 18, C.darkGrey, { y: 0.4, z: bz }), cyl(0.17, 0.17, 0.036, 18, C.darkGrey, { y: 0.67, z: bz }), cyl(0.182, 0.182, 0.06, 18, tc.main, { y: 0.462, z: bz }),
    cyl(0.128, 0.128, 0.024, 16, C.brown, { y: 0.722, z: bz }), stud(C.brown, 0.05, 0.73, bz + 0.03),
    torus(0.088, 0.023, C.yellow, { y: 0.565, z: bz + 0.168 }), cyl(0.082, 0.082, 0.02, 18, '#a7dfe0', { y: 0.565, z: bz + 0.155, ...along }),
    ...orcHead(0.565, bz + 0.118, 0.62, ORC_SKIN, '#56712c'),
  );
  const scope = [cyl(0.027, 0.03, 0.24, 10, C.darkGrey, { x: -0.06, y: 0.82, z: bz - 0.05 }), sphere(0.03, C.darkGrey, { x: -0.06, y: 0.94, z: bz - 0.05 }, 10, 8), cyl(0.03, 0.028, 0.09, 10, C.darkGrey, { x: -0.06, y: 0.945, z: bz, ...along }), cyl(0.046, 0.046, 0.026, 12, tc.main, { x: -0.06, y: 0.945, z: bz + 0.05, rx: 1.2 })];
  const side = (s) => [flipper([[s * 0.27, 0.13], [s * 0.45, 0.13], [s * 0.56, 0.0], [s * 0.46, -0.07], [s * 0.44, -0.02], [s * 0.36, -0.1], [s * 0.27, -0.05]], tc.main, 0.02), ...[[0.12, 0.45], [0.0, 0.54]].map(([z, x]) => rbox(x - 0.27, 0.034, 0.022, HIDE_DARK, { x: s * (0.27 + (x - 0.27) / 2), y: 0.022, z: 0.03 + (z - 0.03) / 2, ry: -s * Math.atan2(z - 0.03, x - 0.27) }, 0.008))];
  const tail = [cyl(0.05, 0.09, 0.16, 12, HIDE, { y: 0.06, z: -0.52, rx: -Math.PI / 2 }), fin([[-0.54, 0.12], [-0.74, 0.33], [-0.68, 0.13], [-0.77, 0.06], [-0.67, 0.0], [-0.72, -0.15], [-0.54, 0.01]], tc.main), horn(0, 0.06, -0.55, 0.1, { rx: -1.57, color: HIDE_DARK, thick: 0.3 })];
  return {
    ...jointed({
      hull: { at: [0, 0.06, 0], geos: hull },
      jaw: { at: [0, -0.06, 0.12], parent: 'hull', geos: jaw },
      lure: { at: [0, 0.28, 0.3], parent: 'hull', geos: lure },
      scope: { at: [-0.06, 0.74, bz - 0.05], parent: 'hull', geos: scope },
      finL: { at: [0.27, 0.02, 0.03], parent: 'hull', geos: side(1) },
      finR: { at: [-0.27, 0.02, 0.03], parent: 'hull', geos: side(-1) },
      tail: { at: [0, 0.06, -0.44], parent: 'hull', geos: tail },
    }),
    glow: merge(glow).translate(0, -0.28, -0.3),
    glowOn: 'lure',
    move: (b, s) => {
      swim(b, s);
      b.lure.rotation.x = 0.09 * Math.sin(s.ph * 1.7) - 0.18 * s.w - 0.35 * s.kick;
      b.lure.rotation.z = 0.16 * Math.sin(s.ph * 1.25);
      b.scope.position.y = b.scope.userData.rest.y - 0.06 * s.rise;
    },
    lamp: [0, at[1] - 0.28, at[2] - 0.3],
    depth: 0.66,
    size: [1.35, 0.66, 0.98],
    nose: 0.72,
  };
}

/** What a pike and an anglerfish have in common. */
function swim(b, { stroke, w, ph, kick }) {
  b.tail.rotation.y = Math.sin(stroke) * (0.14 + 0.24 * w);
  b.jaw.rotation.x = 0.03 + 0.04 * Math.sin(ph * 1.4) + kick * 0.45;
  const row = Math.sin(stroke * 0.8);
  b.finL.rotation.z = -0.14 + row * 0.2;
  b.finR.rotation.z = 0.14 - row * 0.2;
}

const DIVERS = { human: brassPike, orc: deepAngler, elf: nautilus };
const cache = new Map();
export function diverModel(faction, owner) {
  const key = `${faction}:${owner}`;
  if (!cache.has(key)) cache.set(key, DIVERS[faction](teamColors(owner)));
  return cache.get(key);
}

/** The materials of whatever goes under water: { body, first, glow }; `first` only fills in the depth. */
export function deepPlastic(fog) {
  const sink = (mat, back = 0) => {
    const patched = mat.onBeforeCompile;
    mat.transparent = true;
    mat.onBeforeCompile = (shader, renderer) => {
      patched.call(mat, shader, renderer);
      deepWater(shader, { back, level: SEA, lift: 0.055, tint: [0.008, 0.12, 0.36], strong: [0.62, 0.1], alpha: [0.86, 0.2] });
    };
    return mat;
  };
  return {
    body: sink(plastic(fog, { key: 'brick-deep' })),
    glow: sink(fog.patch(new THREE.MeshBasicMaterial({ vertexColors: true }), { key: 'brick-deep-glow' })),
    first: sink(fog.patch(new THREE.MeshBasicMaterial({ colorWrite: false }), { key: 'brick-deep-first' }), 0.0006),
  };
}

const smooth = (k) => k * k * (3 - 2 * k);

export class DiverFigure {
  constructor(layer, key, u, faction) {
    const m = diverModel(faction, u.owner);
    this.layer = layer;
    this.key = key;
    this.type = u.type;
    this.model = m;
    this.turn = 3.5;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    const { body, first, glow } = layer.deepMats;
    const { mesh, bones, loose } = assemble(m, body);
    this.mesh = mesh;
    this.bones = bones;
    // Right after the sea, whose glassy plates are 1.
    mesh.renderOrder = 2.4;
    this.first = new THREE.SkinnedMesh(m.geometry, first);
    this.first.boundingSphere = mesh.boundingSphere;
    this.first.bind(mesh.skeleton, new THREE.Matrix4());
    this.first.renderOrder = 2.2;
    this.glow = new THREE.Mesh(m.glow, glow);
    this.glow.renderOrder = 2.4;
    bones[m.glowOn].add(this.glow);
    this.body.add(...loose);
    this.root.add(this.body, mesh, this.first);
    this.up = null; // 0 under water, 1 at the surface
    this.kick = 0;
    this.lastAttack = 0;
    this.screw = 0;
    this.stroke = 0;
    this.wake = 0;
    this.yaw = Math.atan2(u.dirX || 0, u.dirY || 1);
  }

  update(u, dt, clock, bits) {
    const { model: m } = this;
    // Without `bits` this is a wreck: at the surface, and of ordinary plastic.
    if (!bits) this.wreck();
    const goal = !bits || u.surfaced > 0 ? 1 : 0;
    const was = this.up ?? goal;
    this.up = goal > was ? Math.min(1, was + dt * 2.4) : Math.max(goal, was - dt * 1.1);
    const rise = smooth(this.up);
    const down = m.depth * (1 - rise);
    const ph = clock + (u.id || 0) * 1.7;
    const fired = u.attackAnim > this.lastAttack + 0.01;
    this.lastAttack = u.attackAnim || 0;
    this.kick = fired ? 1 : Math.max(0, this.kick - dt * 1.6);
    const w = (this.go = (this.go ?? 0) + ((u.moving ? 1 : 0) - (this.go ?? 0)) * Math.min(1, dt * 4));
    this.stroke += dt * (2 + 6 * w);
    this.screw += dt * (2 + 20 * w);
    // Seen at a slant, what sinks seems to slide toward the camera; stay where the ring is.
    this.root.position.z -= down * 0.5;
    this.body.position.y = Math.sin(ph * 1.5) * 0.018 - down;
    const pitch = Math.sign(this.up - was) * 0.3 * Math.sin(this.up * Math.PI);
    this.pitch = (this.pitch ?? 0) + (pitch - (this.pitch ?? 0)) * Math.min(1, dt * 7);
    this.body.rotation.x = Math.sin(ph * 0.9 + 1) * 0.03 - this.pitch - this.kick * 0.05 + (u.flash > 0 ? 0.04 : 0);
    this.body.rotation.z = Math.sin(ph * 1.15) * 0.04;
    m.move(this.bones, { ph, clock, w, rise, kick: this.kick, stroke: this.stroke, screw: this.screw });
    if (bits && dt > 0) this.stir(u, dt, bits, { fired, rise, came: was < 0.45 && this.up >= 0.45 });
  }

  /** What it does to the water. */
  stir(u, dt, bits, { fired, rise, came }) {
    const c = Math.cos(this.yaw);
    const s = Math.sin(this.yaw);
    const { x: px, z: pz } = this.root.position;
    const y = this.layer.ctx.baseOf(u);
    const at = (x, z) => [px + x * c + z * s, pz + z * c - x * s];
    const [L, W] = this.model.size;
    const near = (r) => (Math.random() - 0.5) * r;
    const drops = (n, x, z, v) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283;
        bits.emit('disc', { x, y: y + 0.05, z, vx: Math.cos(a) * v * Math.random(), vz: Math.sin(a) * v * Math.random(), vy: 1.1 + Math.random() * 1.4, gravity: 7, life: 0.45 + Math.random() * 0.25, size: 0.07 + Math.random() * 0.06, spin: 9, color: ['#ffffff', '#dff3f8', '#9ed8ee'][i % 3] });
      }
    };
    if (fired) drops(12, ...at(0, this.model.nose), 0.9);
    if (came) for (let i = 0; i < 12; i++) drops(2, ...at(near(W), near(L)), 0.5);
    if (this.model.lamp && Math.random() < dt * 5) {
      const p = this.glow.localToWorld((this._at ??= new THREE.Vector3()).set(...this.model.lamp));
      bits.ctx.particles.glow.emit({ x: p.x, y: Math.max(p.y, y + 0.03), z: p.z, vy: 0.1, life: 0.7, size: 0.42, size1: 0.1, color: [0.3, 1, 0.55, 0.35], color1: [0.1, 0.6, 0.3, 0] });
    }
    this.wake -= dt;
    if (this.wake > 0) return;
    if (rise < 0.5) {
      // Down there nothing shows but a bubble now and then, more of them under way.
      this.wake = u.moving ? 0.17 : 0.8;
      const [x, z] = at(near(0.24), u.moving ? -L * 0.45 : near(L * 0.7));
      bits.emit('disc', { x, y: y - 0.01, z, vy: 0.02, life: 0.9, size: 0.05, size1: 0.11, color: '#cfeef8' });
      return;
    }
    this.wake = u.moving ? 0.075 : 0.3;
    if (!u.moving) {
      const a = Math.random() * 6.283;
      bits.foam(...((p) => [p[0], y, p[1]])(at(Math.sin(a) * W * 0.5, Math.cos(a) * L * 0.42)), Math.sin(a + this.yaw) * 0.1, Math.cos(a + this.yaw) * 0.1, 0.1);
      return;
    }
    for (const side of [-1, 1]) {
      const [bx, bz] = at(side * W * 0.34, L * 0.24);
      bits.foam(bx, y, bz, c * side * 0.42 - s * 0.1, -s * side * 0.42 - c * 0.1, 0.12);
    }
    const [x, z] = at(near(W * 0.6), -L * 0.48);
    bits.foam(x, y, z, -s * 0.25, -c * 0.25, 0.16);
  }

  wreck() {
    this.mesh.material = this.layer.mat;
    this.glow.material = this.layer.glowMat;
    this.first.visible = false;
  }

  dispose() {
    this.root.removeFromParent();
    this.mesh.skeleton.dispose();
  }
}
