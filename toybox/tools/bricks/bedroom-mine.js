// The gold mine of the bedroom: a china piggy bank with its side knocked in,
// the coins pouring out toward the camera. It fills the same 3 x 3 tiles as
// the brick mine, and workers walk in where the hole is.

import * as THREE from 'three';
import { hash } from '../../../src/three/geo.js';
import { cyl, merge, part, rbox, sphere, torus } from './kit.js';

const PINK = '#e58f9b';
const DEEP = '#c96a7a';
const CHINA = '#f3dcd2'; // unglazed, where it broke
const GOLD = '#f0b92a';
const DARK_GOLD = '#c08a14';
const UNDER = '#8a5f0c'; // the heap below the coins one sees

/** The colours of what is left when it is empty. */
export const SHARDS = [PINK, PINK, DEEP, CHINA];

// The body: an egg lying along X.
const BODY = { x: 0.2, y: 1.0, z: -0.42, rx: 1.16, ry: 0.84, rz: 0.88 };
const HOLE = new THREE.Vector3(0.02, 0.02, 1).normalize();

// How far from the middle of the hole its broken edge lies, in radians, going round it.
function brokenEdge(a) {
  const n = 13;
  const k = ((a / (Math.PI * 2)) * n + n) % n;
  const i = Math.floor(k);
  const at = (j) => 0.56 + hash((j % n) * 31 + 7) * 0.2 + ((j % n) % 2 ? 0.1 : -0.02);
  return at(i) + (at(i + 1) - at(i)) * (k - i);
}

const onBody = (v, k = 1) => [BODY.x + v.x * BODY.rx * k, BODY.y + v.y * BODY.ry * k, BODY.z + v.z * BODY.rz * k];

/** The point of the shell `r` radians from the middle of the hole, at angle `a` around it. */
function aroundHole(r, a) {
  const right = new THREE.Vector3(0, 1, 0).cross(HOLE).normalize();
  const up = HOLE.clone().cross(right);
  return HOLE.clone().multiplyScalar(Math.cos(r)).addScaledVector(right, Math.cos(a) * Math.sin(r)).addScaledVector(up, Math.sin(a) * Math.sin(r));
}

// The shell runs in rings from the broken edge round to the far side, so the
// edge is sharp; `k` shrinks it for the inside, which faces the other way.
function shell(color, k, inside) {
  const around = 52;
  const rings = 15;
  const pos = [];
  const nor = [];
  const index = [];
  for (let j = 0; j <= rings; j++) {
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2;
      const from = brokenEdge(a);
      const v = aroundHole(from + (Math.PI - from) * (j / rings), a);
      pos.push(...onBody(v, k));
      const n = new THREE.Vector3(v.x / BODY.rx, v.y / BODY.ry, v.z / BODY.rz).normalize().multiplyScalar(inside ? -1 : 1);
      nor.push(n.x, n.y, n.z);
    }
  }
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < around; i++) {
      const p = j * (around + 1) + i;
      const q = p + around + 1;
      if (inside) index.push(p, p + 1, q, p + 1, q + 1, q);
      else index.push(p, q, p + 1, p + 1, q, q + 1);
    }
  }
  return solid(pos, index, color, nor);
}

function solid(pos, index, color, nor) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(index);
  return part(g, color);
}

/** The thickness of the china, seen all round the hole. */
function rim() {
  const n = 104;
  const pos = [];
  const index = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const v = aroundHole(brokenEdge(a), a);
    pos.push(...onBody(v, 1.004), ...onBody(v, 0.92));
    if (i < n) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 2, i * 2 + 3, i * 2 + 1);
  }
  return solid(pos, index, CHINA);
}

/** A crack running out from the hole, thinner and thinner. */
function crack(a0, length, seed) {
  const pos = [];
  const index = [];
  const n = 7;
  for (let i = 0; i <= n; i++) {
    const a = a0 + (i % 2 ? 0.09 : -0.05) * (1 + hash(seed + i));
    const r = brokenEdge(a0) + 0.01 + (length * i) / n;
    const w = (0.028 * (1 - i / n)) / Math.sin(r);
    pos.push(...onBody(aroundHole(r, a - w), 1.006), ...onBody(aroundHole(r, a + w), 1.006));
    if (i < n) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 2, i * 2 + 3, i * 2 + 1);
  }
  return solid(pos, index, '#8a4450');
}

/** A bit of broken china, lying with its hollow side up or down. */
function shard(x, z, size, turn, up) {
  const g = new THREE.SphereGeometry(1, 5, 3, 0, 0.9, 1.1, 0.8).translate(-0.8, -0.35, -0.35);
  const back = g.clone();
  back.setIndex([...back.index.array].reverse());
  back.attributes.normal.array.forEach((n, i, all) => (all[i] = -n));
  const t = { x, y: 0.06, z, ry: turn, rz: up ? 2.6 : -0.5, sx: size, sy: size, sz: size };
  return merge([part(g, PINK, t), part(back, CHINA, t)]);
}

/** A coin with a raised edge. */
function coin(t, r = 0.15) {
  const dull = hash(Math.round((t.x + 9) * 97 + (t.z + 9) * 31)) < 0.3;
  const g = merge([cyl(r, r, 0.038, 12, dull ? DARK_GOLD : GOLD), torus(r * 0.86, 0.012, dull ? GOLD : '#ffdc6a', { y: 0.017, rx: Math.PI / 2 })]);
  return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(t.x, t.y, t.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(t.rx || 0, 0, t.rz || 0)), new THREE.Vector3(1, 1, 1)));
}

/** Coins heaped inside, tumbling over the edge and rolling out over the floor. */
function hoard() {
  const out = [
    // What lies under them.
    sphere(1, UNDER, { x: 0.18, y: 0.02, z: 0.1, sx: 0.62, sy: 0.86, sz: 0.62 }, 16, 8),
    sphere(1, UNDER, { x: 0.2, y: -0.02, z: 0.66, sx: 0.66, sy: 0.32, sz: 0.52 }, 16, 6),
  ];
  const top = (x, z) => {
    const h = (cx, cz, sx, sy, sz) => {
      const d = 1 - ((x - cx) / sx) ** 2 - ((z - cz) / sz) ** 2;
      return d > 0 ? Math.sqrt(d) * sy : 0;
    };
    return Math.max(h(0.18, 0.1, 0.62, 0.88, 0.62), h(0.2, 0.66, 0.66, 0.3, 0.52), 0.02);
  };
  // Spread evenly in a spiral, so that they cover the heap.
  for (let i = 0; i < 66; i++) {
    const a = i * 2.4 + hash(i * 13 + 3) * 0.5;
    const r = Math.sqrt((i < 26 ? i + 0.5 : i - 25.5) / (i < 26 ? 26 : 40));
    const x = 0.2 + Math.cos(a) * r * 0.64;
    const z = i < 26 ? 0.16 + Math.sin(a) * r * 0.5 : 0.66 + Math.sin(a) * r * 0.58;
    const slope = 0.35;
    out.push(coin({ x, y: top(x, z) + 0.015 + hash(i * 5) * 0.02, z, rx: (z - 0.45) * slope + (hash(i * 11) - 0.5) * 0.7, rz: -(x - 0.2) * slope * 1.6 + (hash(i * 17) - 0.5) * 0.7 }));
  }
  for (const [x, z] of [[-0.75, 0.98], [-0.52, 1.24], [-0.98, 1.3], [0.95, 1.05], [1.22, 1.28], [0.62, 1.36], [0.05, 1.38], [1.28, 0.78]]) out.push(coin({ x, y: 0.02, z }));
  // Two stacks somebody has counted out.
  for (let i = 0; i < 5; i++) out.push(coin({ x: -1.22 + hash(i) * 0.03, y: 0.02 + i * 0.042, z: 0.86 }));
  for (let i = 0; i < 3; i++) out.push(coin({ x: 1.28 + hash(i + 9) * 0.03, y: 0.02 + i * 0.042, z: 0.42 }));
  // One that rolled off on its edge, stopped by the heap.
  out.push(coin({ x: -0.42, y: 0.155, z: 0.72, rx: 1.42, rz: 0.2 }, 0.16));
  return out;
}

function head() {
  // Built looking along +Z, then turned toward the camera.
  const eye = (k) => [sphere(0.062, '#26242a', { x: k * 0.2, y: 0.16, z: 0.43 }, 10, 8), sphere(0.02, '#ffffff', { x: k * 0.2 - 0.02, y: 0.19, z: 0.482 }, 6, 4)];
  const ear = (k) => [
    cyl(0.01, 0.17, 0.32, 4, PINK, { x: k * 0.3, y: 0.46, z: 0.02, rz: -k * 0.42, rx: 0.35, sz: 0.5 }),
    cyl(0.006, 0.11, 0.24, 4, DEEP, { x: k * 0.3, y: 0.45, z: 0.055, rz: -k * 0.42, rx: 0.35, sz: 0.4 }),
  ];
  const g = merge([
    sphere(0.52, PINK, { sy: 0.95 }, 22, 16),
    cyl(0.215, 0.235, 0.2, 18, DEEP, { y: -0.05, z: 0.54, rx: Math.PI / 2 }),
    cyl(0.18, 0.18, 0.02, 18, PINK, { y: -0.05, z: 0.645, rx: Math.PI / 2 }),
    ...[-1, 1].map((k) => sphere(0.042, '#8a4450', { x: k * 0.075, y: -0.04, z: 0.655, sz: 0.4 }, 8, 6)),
    ...[-1, 1].flatMap(eye),
    ...[-1, 1].flatMap(ear),
    ...[-1, 1].map((k) => sphere(0.1, '#f2aab2', { x: k * 0.36, y: -0.05, z: 0.36, sz: 0.4 }, 10, 6)),
  ]);
  return moved(g, { x: -0.92, y: 1.16, z: 0.0, ry: -0.5, rx: 0.08 });
}

// Moves a piece that has colours of its own; part() would paint it over.
function moved(g, t) {
  return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(t.x, t.y, t.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(t.rx || 0, t.ry || 0, 0, 'YXZ')), new THREE.Vector3(1, 1, 1)));
}

/** The whole bank as a design (see architecture.js). */
export function piggyBank() {
  const legs = [[-0.42, 0.12], [0.86, 0.12], [-0.42, -0.86], [0.86, -0.86]].map(([x, z]) => cyl(0.19, 0.22, 0.5, 14, DEEP, { x, y: 0.25, z }));
  const tail = Array.from({ length: 9 }, (_, i) => sphere(0.045, DEEP, { x: 1.36 + i * 0.022, y: 1.15 + Math.sin(i * 0.8) * 0.09, z: -0.42 + Math.cos(i * 0.8) * 0.09 }, 6, 5));
  const pieces = [
    ...legs,
    shell(PINK, 1, false),
    shell('#6a3440', 0.93, true),
    rim(),
    crack(0.75, 0.62, 3),
    crack(2.5, 0.5, 11),
    crack(1.55, 0.36, 23),
    crack(-0.35, 0.42, 37),
    head(),
    ...tail,
    // The slot in its back.
    rbox(0.46, 0.05, 0.1, '#5a2c38', { x: 0.2, y: BODY.y + BODY.ry - 0.005, z: BODY.z }, 0.02),
    ...hoard(),
    shard(-0.72, 0.62, 0.3, 0.4, true),
    shard(1.0, 0.72, 0.34, 2.2, false),
    shard(-0.98, 1.08, 0.2, 4.1, false),
    shard(0.52, 1.18, 0.18, 1.1, true),
  ];
  return { pieces, smoke: [], height: 1.95 };
}
