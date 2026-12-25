// The giant things around the battlefield in the bedroom: a bed, a toy chest, a
// teddy bear, books, building blocks, a lamp and whatever else lies about on a
// child's floor. A figure is about 4 cm tall and 0.85 units high, so everything
// here is some 20 units to the metre. Each function returns
// { matte, gloss, glow }, lists of pieces standing on y = 0 around the origin
// with their front to +Z; bedroom.js places and merges them.

import * as THREE from 'three';
import { hash, mix } from '../../../src/three/geo.js';
import { cyl, merge, part, rbox, sphere, torus } from './kit.js';
import { die, letterBlock, marble } from './bedroom-foliage.js';
import { paint, place, sheet, soft } from './bedroom-kit.js';

const C = {
  oak: '#bb8650',
  walnut: '#7d5232',
  white: '#ece6d8',
  cream: '#ead9b6',
  terracotta: '#bd6a4c',
  mustard: '#d8a23e',
  teal: '#4c8583',
  navy: '#3b4c69',
  sage: '#8ca27b',
  rose: '#cf8f8a',
  sky: '#8fb4c9',
  plum: '#7a5672',
  ink: '#33343a',
};
const HALF = Math.PI / 2;

/** A round bar from a to b. */
function rod(a, b, r, color, segs = 10, r1 = r) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const dir = to.clone().sub(from);
  const g = cyl(r1, r, dir.length(), segs, color);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return g.applyMatrix4(new THREE.Matrix4().compose(from.add(to).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
}

/** A flat outline standing up, `depth` thick, its corners at [x, y]. */
function board(points, depth, color, t, holes = []) {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  return part(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2), color, t);
}

const star = (r, k = 0.45) => Array.from({ length: 10 }, (_, i) => {
  const a = HALF + (i * Math.PI) / 5;
  const q = i % 2 ? r * k : r;
  return [Math.cos(a) * q, Math.sin(a) * q];
});

// ---- the bed ------------------------------------------------------------------

const QUILT = ['#c98a6a', '#e6d5ae', '#7f9c93', '#d7b25f', '#b7766c', '#93a8b5', '#e2c9a4', '#8b9c74'];

/** A bed `L` long: its long side in front with the quilt hanging down, the pillow at the +X end. */
export function bed(L = 34, D = 17) {
  const top = 7.4;
  const matte = [];
  const x0 = -L / 2;
  const x1 = L / 2;
  // Frame: posts, rails, and boards at the head and the foot.
  for (const [x, h] of [[x0, 9.6], [x1, 14]]) {
    for (const z of [-0.6, -D + 0.6]) matte.push(rbox(1.1, h, 1.1, C.oak, { x, y: h / 2, z }, 0.15), sphere(0.85, C.oak, { x, y: h + 0.6, z }, 12, 8));
    matte.push(rbox(0.6, h * 0.45, D - 2, C.oak, { x, y: h * 0.7, z: -D / 2 }, 0.1), rbox(0.9, 0.8, D - 1.6, C.walnut, { x, y: h - 0.7, z: -D / 2 }, 0.2));
  }
  matte.push(rbox(L - 1, 1.5, 0.6, C.oak, { y: 4, z: -0.7 }, 0.1), rbox(L - 1, 0.4, D - 2, '#4b3524', { y: 3.3, z: -D / 2 }, 0.05));
  matte.push(soft(L - 1.6, 2.7, D - 1.6, C.white, { y: top - 1.55, z: -D / 2 }, 0.7, 2));
  // A patchwork quilt, over the edge and down in folds.
  const w = L - 9;
  const back = -D + 1.2;
  const run = [-0.9 - back, 1.5, 5.4]; // over the top, round the edge, down
  const long = run[0] + run[1] + run[2];
  const cols = Math.round(w / 2.7);
  const rows = Math.round(long / 2.7);
  const fine = 4;
  matte.push(
    sheet(
      cols * fine,
      rows * fine,
      (u, v) => {
        const s = v * long;
        const puff = Math.abs(Math.sin(u * cols * Math.PI) * Math.sin(v * rows * Math.PI)) ** 0.6 * 0.28;
        const x = x0 + 1 + u * w;
        if (s < run[0]) return [x, top + 0.1 + puff + Math.sin(x * 0.5 + s * 0.4) * 0.12, back + s];
        const a = Math.min(1, (s - run[0]) / run[1]) * HALF;
        const hang = Math.max(0, s - run[0] - run[1]);
        const fold = Math.sin(x * 0.85 + Math.sin(x * 0.31) * 2.2) * 0.13 * hang ** 1.05;
        return [x + fold * 0.3, top + 0.1 - 1 + Math.cos(a) * (1 + puff) - hang * (1 + Math.sin(x * 0.4) * 0.02), -0.9 + Math.sin(a) * (1 + puff) + fold + hang * 0.05];
      },
      (i, j) => {
        const p = Math.floor(i / fine);
        const q = Math.floor(j / fine);
        const c = QUILT[(p * 3 + q * 5 + Math.floor(hash(p * 31 + q * 17) * 2)) % QUILT.length];
        return (i % fine === 0 || j % fine === 0) && (p + q) % 2 ? mix(c, '#000000', 0.06) : c;
      },
    ),
  );
  // The sheet turned back over it, and the pillow.
  matte.push(soft(2.6, 0.5, D - 1.4, C.white, { x: x1 - 8.4, y: top + 0.35, z: -D / 2 + 0.2 }, 0.2, 2));
  matte.push(soft(5.6, 2, 11, C.white, { x: x1 - 3.9, y: top + 0.9, z: -D / 2, rz: 0.12 }, 0.95, 4));
  for (const z of [-3.2, 0, 3.2]) matte.push(rbox(5.0, 0.05, 0.4, C.sky, { x: x1 - 3.95, y: top + 1.93, z: -D / 2 + z, rz: 0.12 }, 0.02));
  return { matte };
}

// ---- the toy chest ----------------------------------------------------------------

export function chest() {
  const w = 13;
  const d = 5.6;
  const h = 5.4;
  const matte = [];
  const gloss = [];
  const wall = 0.5;
  matte.push(rbox(w, h, wall, C.teal, { y: h / 2, z: d / 2 }, 0.08), rbox(w, h, wall, C.teal, { y: h / 2, z: -d / 2 }, 0.08));
  for (const k of [-1, 1]) matte.push(rbox(wall, h, d, C.teal, { x: (k * (w - wall)) / 2, y: h / 2 }, 0.08));
  matte.push(rbox(w - 0.6, 0.3, d - 0.4, '#3c2c20', { y: 2.2 }, 0.05));
  for (const y of [0.45, h - 0.35]) matte.push(rbox(w + 0.3, 0.7, 0.5, C.cream, { y, z: d / 2 + 0.12 }, 0.08));
  for (const x of [-w / 2 + 0.3, 0, w / 2 - 0.3]) if (x) matte.push(rbox(0.7, h, 0.5, C.cream, { x, y: h / 2, z: d / 2 + 0.12 }, 0.08));
  matte.push(board(star(1.45), 0.25, C.mustard, { y: h / 2, z: d / 2 + 0.36 }));
  // The lid, thrown back.
  const lid = [rbox(w + 0.3, 0.55, d + 0.3, C.teal, {}, 0.12), rbox(w - 1.4, 0.2, d - 1.2, C.cream, { y: -0.3 }, 0.05)];
  matte.push(...place(lid, { y: h + d * 0.46, z: -d / 2 - 0.35, rx: -HALF + 0.12 }));
  // Too full to shut.
  gloss.push(...gores(1.9, [C.terracotta, C.cream, C.navy, C.cream, C.mustard, C.cream], { x: -3.6, y: 5.6, z: 0.2, rz: 0.5 }));
  matte.push(...place(bunny().matte, { x: 0.2, y: 3.4, z: 0.2, rz: 0.12, ry: 0.2 }));
  gloss.push(...place([cyl(0.8, 0.8, 4.4, 14, C.white), cyl(0.02, 0.8, 1.6, 14, C.terracotta, { y: 3 }), torus(0.82, 0.12, C.terracotta, { y: 1.2, rx: HALF }), sphere(0.42, C.sky, { y: 1.9, z: 0.55 }, 10, 8), ...[0, 1, 2].map((k) => rbox(0.12, 1.4, 0.9, C.terracotta, { x: Math.sin(k * 2.1) * 1, z: Math.cos(k * 2.1) * 1, y: -1.6, ry: k * 2.1 + HALF }))], { x: 3.4, y: 5.2, z: 0.3, rz: -0.42, rx: 0.1 }));
  gloss.push(letterBlock(1.5, 'ABET', C.mustard, { x: 5.1, y: 4.2, z: 1.2, ry: 0.4, rz: 0.2 }), letterBlock(1.4, 'ZEKA', C.navy, { x: -1.4, y: 4.3, z: 1.6, ry: -0.3, rz: -0.25 }));
  return { matte, gloss };
}

function bunny() {
  const fur = '#d9cbb8';
  const ear = (k) => [sphere(0.5, fur, { x: k * 0.55, y: 4.1, sx: 0.8, sy: 3.1, sz: 0.5, rz: -k * 0.16 }, 12, 10), sphere(0.32, C.rose, { x: k * 0.55, y: 4.05, z: 0.13, sx: 0.8, sy: 3.4, sz: 0.5, rz: -k * 0.16 }, 10, 8)];
  return { matte: [sphere(1.35, fur, { y: 1.9, sy: 0.95 }, 16, 12), ...ear(-1), ...ear(1), sphere(0.17, C.ink, { x: -0.5, y: 2.1, z: 1.2 }, 8, 6), sphere(0.17, C.ink, { x: 0.5, y: 2.1, z: 1.2 }, 8, 6), sphere(0.2, C.rose, { y: 1.75, z: 1.3 }, 8, 6)] };
}

/** A ball of `colors.length` stripes from pole to pole. */
function gores(r, colors, t) {
  const n = colors.length * 4;
  const g = part(new THREE.SphereGeometry(r, n, 14), '#ffffff');
  const p = g.attributes.position.array;
  paint(g, (f) => {
    const a = Math.atan2(p[f * 9 + 2] + p[f * 9 + 5] + p[f * 9 + 8], p[f * 9] + p[f * 9 + 3] + p[f * 9 + 6]);
    return colors[Math.floor(((a / (Math.PI * 2) + 1) % 1) * colors.length + 1e-6) % colors.length];
  });
  const cap = [cyl(r * 0.2, r * 0.2, 0.06, 14, C.white, { y: r * 0.99 }), cyl(r * 0.2, r * 0.2, 0.06, 14, C.white, { y: -r * 0.99 })];
  return place([g, ...cap], t);
}

export const ball = (r = 2.6) => ({ gloss: gores(r, ['#c4583f', '#ece3cd', '#3f6f8f', '#ece3cd', '#d9a43c', '#ece3cd'], { y: r, rz: 0.5, rx: 0.3 }) });

// ---- the bear ------------------------------------------------------------------------

export function teddy() {
  const fur = '#b0793f';
  const pale = '#dcb884';
  const s = (r, x, y, z, more = {}, color = fur, seg = 18) => sphere(r, color, { x, y, z, ...more }, seg, Math.round(seg * 0.7));
  const matte = [
    s(2.3, 0, 2.5, 0, { sy: 1.12, sz: 0.92 }),
    s(1.5, 0, 2.5, 1.05, { sy: 1.15, sz: 0.75 }, pale),
    s(1.85, 0, 6.2, 0.15, { sy: 0.94 }),
    s(0.85, 0, 5.8, 1.65, { sy: 0.8, sz: 0.85 }, pale, 14),
  ];
  for (const k of [-1, 1]) {
    matte.push(s(0.68, k * 1.45, 7.5, -0.1, { sz: 0.6 }, fur, 12), s(0.42, k * 1.47, 7.48, 0.18, { sz: 0.6 }, pale, 10));
    matte.push(s(0.72, k * 2.35, 3.3, 0.75, { sx: 0.9, sy: 1.9, rx: -0.7, rz: k * 0.62 }, fur, 14));
    matte.push(s(0.95, k * 1.5, 1.0, 2.1, { sz: 1.75, ry: k * 0.35 }, fur, 14), s(0.62, k * 2.05, 1.08, 3.62, { sz: 0.35, ry: k * 0.35 }, pale, 12));
  }
  const gloss = [sphere(0.36, C.ink, { y: 6.15, z: 2.3, sx: 1.3 }, 10, 8), sphere(0.21, C.ink, { x: -0.7, y: 6.65, z: 1.72 }, 10, 8), sphere(0.21, C.ink, { x: 0.7, y: 6.65, z: 1.72 }, 10, 8)];
  // A ribbon round its neck.
  matte.push(torus(1.25, 0.24, C.teal, { y: 4.72, z: 0.2, rx: HALF, sx: 1.05 }), s(0.45, 0, 4.55, 1.6, {}, C.teal, 10));
  for (const k of [-1, 1]) matte.push(s(0.62, k * 0.75, 4.6, 1.55, { sx: 1.15, sy: 0.75, sz: 0.4, rz: k * 0.35 }, C.teal, 10));
  return { matte, gloss };
}

// ---- books -----------------------------------------------------------------------------

/** One closed book lying down: `w` along the spine, spine to the front. */
function book(w, d, h, color, t) {
  const g = [
    rbox(w, 0.12, d, color, { y: 0.06 }, 0.03),
    rbox(w, 0.12, d, color, { y: h - 0.06 }, 0.03),
    rbox(w, h, 0.16, color, { y: h / 2, z: d / 2 - 0.06 }, 0.06),
    rbox(w - 0.24, h - 0.22, d - 0.3, C.cream, { y: h / 2, z: -0.06 }, 0.02),
  ];
  for (const x of [-w * 0.36, w * 0.36]) g.push(rbox(0.14, h * 0.86, 0.05, C.mustard, { x, y: h / 2, z: d / 2 + 0.02 }, 0.01));
  g.push(rbox(w * 0.36, h * 0.4, 0.05, C.cream, { y: h / 2, z: d / 2 + 0.02 }, 0.01));
  return place(g, t);
}

const COVERS = [C.navy, C.terracotta, C.sage, C.mustard, C.teal, C.plum, '#a4524a', '#54718a'];

/** A stack of `n` books, not very neat; `k` varies it. */
export function bookStack(n = 4, k = 0) {
  const matte = [];
  let y = 0;
  for (let i = 0; i < n; i++) {
    const w = 6.4 - i * 0.45 + hash(k * 31 + i) * 0.8;
    const h = 0.62 + hash(k * 17 + i * 3) * 0.6;
    matte.push(...book(w, w * 0.72, h, COVERS[(i * 3 + k) % COVERS.length], { y, x: (hash(i + k * 7) - 0.5) * 0.8, ry: (hash(i * 5 + k) - 0.5) * 0.5 }));
    y += h;
  }
  return { matte, height: y };
}

/** A row of books on end, the last ones leaning over. */
export function bookRow(n = 7, k = 0) {
  const matte = [];
  let x = 0;
  for (let i = 0; i < n; i++) {
    const h = 0.65 + hash(k * 13 + i * 7) * 0.7;
    const w = 4.6 + hash(k * 5 + i) * 1.6;
    const tilt = i >= n - 2 ? 0.26 : 0;
    x += h + (tilt && i === n - 2 ? 0.9 : 0.03);
    // Stood on end, spine out.
    matte.push(...place(book(w, 3.8, h, COVERS[(i * 5 + k) % COVERS.length], {}), { x: x + (tilt ? 0.55 : 0), y: w / 2, rz: HALF + tilt }));
  }
  for (const g of matte) g.translate(-x / 2, 0, 0);
  return { matte };
}

/** A picture book lying open. */
export function openBook() {
  const matte = [rbox(9.4, 0.14, 6.4, C.terracotta, { y: 0.07 }, 0.05)];
  const rise = (u) => 0.16 + Math.sin(Math.min(1, u * 1.5) * Math.PI * 0.72) * 0.42 * (1 - u * 0.45);
  const page = (k) => sheet(8, 1, (u, v) => [k * (0.05 + u * 4.45), rise(u), (v - 0.5) * 6 * k], '#f1e8d2');
  matte.push(page(1), page(-1));
  // Printed on a page: laid over the highest spot under it.
  const flat = (points, color, x, z) => {
    const under = points.flatMap((p, i) => [0, 0.5].map((k) => x + p[0] + (points[(i + 1) % points.length][0] - p[0]) * k));
    return board(points, 0.02, color, { x, y: 0.02 + Math.max(...under.map((at) => rise((Math.abs(at) - 0.05) / 4.45))), z, rx: -HALF });
  };
  const round = (r, n = 16) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * 6.283) * r, Math.sin((i / n) * 6.283) * r]);
  matte.push(
    flat([[-1.8, -1], [1.8, -1], [1.8, 0.2], [0.6, 0.7], [-0.6, 0.3], [-1.8, 0.8]], C.sage, -2.4, 1.2),
    flat(round(0.55), C.mustard, -3.4, -1.7),
    flat([[-0.8, 0], [0.8, 0], [0.8, 1.1], [0, 1.9], [-0.8, 1.1]], C.rose, -2.1, 0.7),
    ...[0, 1, 2, 3, 4].map((i) => flat([[-1.6, 0], [i === 4 ? 0.3 : 1.6, 0], [i === 4 ? 0.3 : 1.6, 0.16], [-1.6, 0.16]], '#8d8577', 2.5, -1.7 + i * 0.6)),
    flat(star(0.8), C.sky, 2.4, 2),
  );
  return { matte };
}

// ---- smaller toys -----------------------------------------------------------------------

/** Letter blocks and wooden bricks built up into a gateway. */
export function blocks(k = 0) {
  const s = 2.1;
  const at = (x, y, letters, color, ry = 0) => letterBlock(s, letters, color, { x, y, ry });
  const matte = [];
  const gloss = [at(-3.4, 0, 'KEZA', C.terracotta, 0.06), at(-0.1, 0, 'OATB', C.teal, -0.05), at(3.2, 0, 'PEKO', C.mustard, 0.08)];
  if (k % 2 === 0) {
    gloss.push(at(-1.85, s, 'BAZE', C.navy, 0.1), at(1.5, s, 'TOPA', C.sage, -0.12), at(-0.2, s * 2, 'AKOT', C.rose, 0.16));
    matte.push(cyl(0.02, 1.35, 1.7, 4, C.mustard, { x: -0.2, y: s * 3 + 0.85, ry: 0.9 }));
  } else {
    // Two columns, a lintel and a roof.
    matte.push(cyl(0.7, 0.7, 2.4, 16, C.oak, { x: -3.3, y: s + 1.2 }), cyl(0.7, 0.7, 2.4, 16, C.oak, { x: 3.1, y: s + 1.2 }), rbox(8.6, 1, 1.7, C.teal, { x: -0.1, y: s + 2.9 }, 0.1), board([[-3, 0], [3, 0], [0, 2]], 1.5, C.terracotta, { x: -0.1, y: s + 3.4 }));
  }
  matte.push(cyl(0.75, 0.75, 1.5, 16, C.sage, { x: 5.6, y: 0.75, z: 1.2, rx: HALF, rz: 0.6 }));
  matte.push(board([[-1.1, 0], [1.1, 0], [0, 1.5]], 1.2, C.rose, { x: -5.6, z: 1, ry: 0.5 }));
  return { matte, gloss };
}

/** Rings on a pole, big ones first. */
export function rings() {
  const colors = ['#4f7f9b', '#6f9b64', '#d9b04a', '#d08444', '#c05a48'];
  const gloss = [cyl(1.9, 2.1, 0.5, 24, C.cream, { y: 0.25 }), cyl(0.35, 0.45, 4.8, 12, C.cream, { y: 2.6 }), sphere(0.62, C.terracotta, { y: 5.1 }, 14, 10)];
  colors.forEach((c, i) => gloss.push(torus(1.42 - i * 0.2, 0.46, c, { y: 0.95 + i * 0.84, rx: HALF, rz: i, sz: 1 })));
  return { gloss };
}

export function drum() {
  const matte = [cyl(2.6, 2.6, 2.9, 28, C.terracotta, { y: 1.55 }), cyl(2.5, 2.5, 0.12, 28, '#f0e7d3', { y: 3.1 })];
  const gloss = [torus(2.62, 0.2, C.mustard, { y: 0.25, rx: HALF }), torus(2.62, 0.2, C.mustard, { y: 2.95, rx: HALF })];
  for (let i = 0; i < 12; i++) {
    const p = (j, y) => [Math.sin((j / 24) * 6.283) * 2.68, y, Math.cos((j / 24) * 6.283) * 2.68];
    matte.push(rod(p(i * 2, 0.4), p(i * 2 + 1, 2.8), 0.07, C.cream, 5), rod(p(i * 2 + 1, 2.8), p(i * 2 + 2, 0.4), 0.07, C.cream, 5));
  }
  for (const [x, a] of [[-0.5, 0.5], [0.6, -0.35]]) matte.push(...place([cyl(0.13, 0.13, 4.6, 8, C.oak, { rz: HALF }), sphere(0.33, C.oak, { x: 2.3 }, 10, 8)], { x, y: 3.4, z: 0.4, ry: a }));
  return { matte, gloss };
}

/** A lamp to read by, lit. */
export function lamp() {
  const matte = [cyl(2, 2.2, 0.5, 28, C.oak, { y: 0.25 }), sphere(1.25, C.teal, { y: 1.7 }, 20, 14), cyl(0.35, 0.5, 1.6, 14, C.oak, { y: 3.4 }), sphere(0.8, C.teal, { y: 4.4, sy: 0.8 }, 16, 10), cyl(0.18, 0.18, 1.6, 10, C.mustard, { y: 5.4 })];
  const glow = [];
  const shade = (r0, r1, y0, y1, color) => part(new THREE.CylinderGeometry(r1, r0, y1 - y0, 28, 1, true).translate(0, (y0 + y1) / 2, 0), color);
  glow.push(shade(3.3, 1.9, 5.4, 9, '#f3d08c'), shade(3.36, 3.28, 5.3, 5.6, '#c98f4c'), shade(1.96, 1.88, 8.85, 9.1, '#c98f4c'), cyl(1.86, 1.86, 0.02, 24, '#fff0c4', { y: 8.8 }));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.283;
    const g = board(star(0.42), 0.02, '#e0a650', {});
    glow.push(g.applyMatrix4(new THREE.Matrix4().makeRotationX(-0.37).setPosition(0, 7.1, 2.68)).applyMatrix4(new THREE.Matrix4().makeRotationY(a)));
  }
  return { matte, glow };
}

/** A canvas shoe, toe to the front, its laces undone. */
export function sneaker(color = '#a9523f') {
  // The outline of the sole, heel to toe.
  const outline = [[0, -2.25, 0.8], [0, -1.2, 0.82], [0.05, 0, 0.74], [0.08, 1, 0.92], [0.02, 1.9, 0.86]];
  const sole = [];
  const at = (z) => {
    let i = 0;
    while (i < outline.length - 2 && z > outline[i + 1][1]) i++;
    const [x0, z0, r0] = outline[i];
    const [x1, z1, r1] = outline[i + 1];
    const k = (z - z0) / (z1 - z0);
    return [x0 + (x1 - x0) * k, r0 + (r1 - r0) * k];
  };
  const pts = [];
  for (let i = 0; i <= 10; i++) pts.push([...at(-2.25 + i * 0.415), -2.25 + i * 0.415]);
  const ring = [...Array.from({ length: 7 }, (_, i) => [Math.cos(Math.PI + (i / 6) * Math.PI) * 0.8, -2.25 + Math.sin(Math.PI + (i / 6) * Math.PI) * 0.75]), ...pts.map(([x, r, z]) => [x + r, z]), ...Array.from({ length: 7 }, (_, i) => [0.02 + Math.cos((i / 6) * Math.PI) * 0.86, 1.9 + Math.sin((i / 6) * Math.PI) * 0.75]), ...pts.reverse().map(([x, r, z]) => [x - r, z])];
  const slab = (y, h, k, c) => part(new THREE.ExtrudeGeometry(new THREE.Shape(ring.map(([x, z]) => new THREE.Vector2(x * k, -z * k))), { depth: h, bevelEnabled: false }).rotateX(-HALF).translate(0, y, 0), c);
  sole.push(slab(0, 0.42, 1, C.white), slab(0.16, 0.1, 1.012, color));
  const matte = [
    ...sole,
    // Heel, waist and toe.
    sphere(1, color, { z: -1.5, y: 0.4, sx: 0.8, sy: 1.55, sz: 1.3 }, 16, 10),
    sphere(1, color, { z: 0.1, y: 0.4, x: 0.05, sx: 0.78, sy: 1.15, sz: 1.7 }, 16, 10),
    sphere(1, C.white, { z: 1.55, y: 0.38, x: 0.04, sx: 0.88, sy: 0.72, sz: 1.05 }, 16, 10),
    // The opening and the tongue.
    sphere(1, '#2e2622', { z: -1.35, y: 1.52, sx: 0.58, sy: 0.5, sz: 0.95 }, 14, 8),
    soft(0.95, 0.16, 1.5, C.cream, { z: -0.1, y: 1.72, x: 0.04, rx: 0.62 }, 0.07, 1),
  ];
  for (let i = 0; i < 4; i++) matte.push(rbox(1.0 - i * 0.05, 0.1, 0.13, C.white, { x: 0.05, y: 1.74 - i * 0.18, z: 0.05 + i * 0.3, rx: 0.5, ry: i % 2 ? 0.2 : -0.2 }, 0.04));
  // Laces trailing over the floor.
  const lace = [[0.55, 1.3, 0.1], [1.15, 0.5, 0.2], [1.5, 0.08, 0.6], [2.1, 0.08, 0.3], [2.5, 0.08, 0.9]];
  for (let i = 0; i + 1 < lace.length; i++) matte.push(rod(lace[i], lace[i + 1], 0.07, C.white, 6));
  return { matte };
}

/** Coloured bars to play a tune on. */
export function xylophone() {
  const colors = ['#c05a48', '#d08444', '#d9b04a', '#8aa65c', '#5b9a86', '#4f7f9b', '#5f6699', '#8a6791'];
  const matte = [];
  const gloss = [];
  for (const k of [-1, 1]) matte.push(rod([-5, 0.3, k * 1.9], [5, 0.3, k * 1.1], 0.28, C.oak, 8));
  colors.forEach((c, i) => gloss.push(rbox(1.0, 0.22, 5 - i * 0.36, c, { x: -4.3 + i * 1.23, y: 0.72 }, 0.08), cyl(0.12, 0.12, 0.1, 8, C.white, { x: -4.3 + i * 1.23, y: 0.86, z: 1.9 - i * 0.12 }), cyl(0.12, 0.12, 0.1, 8, C.white, { x: -4.3 + i * 1.23, y: 0.86, z: -1.9 + i * 0.12 })));
  matte.push(rod([-3, 0.98, 1.4], [2.4, 1.05, -0.6], 0.09, C.oak, 6));
  gloss.push(sphere(0.38, C.terracotta, { x: 2.5, y: 1.1, z: -0.65 }, 10, 8));
  return { matte, gloss };
}

/** A box of crayons on its side with some spilled: what the woods are made of. */
export function crayonBox() {
  const matte = [];
  const colors = ['#4f8a55', '#7ba04e', '#c98a3f', '#b9564a', '#4f7f9b', '#8a6791', '#3f6f5c', '#d9b04a'];
  const stick = (c, t) => place([cyl(0.26, 0.26, 3, 10, c), cyl(0.27, 0.27, 2.2, 10, mix(c, '#ffffff', 0.25), { y: -0.1 }), cyl(0.1, 0.24, 0.6, 10, c, { y: 1.8 })], t);
  matte.push(rbox(5, 1.5, 3.4, C.mustard, { x: -2.4, y: 0.76 }, 0.06), rbox(0.05, 1.3, 3.2, '#5b4326', { x: 0.1, y: 0.76 }, 0.02), rbox(2.8, 0.05, 2.2, C.sage, { x: -2.6, y: 1.53 }, 0.01), board(star(0.8), 0.04, C.cream, { x: -2.6, y: 1.58, rx: -HALF }));
  for (let i = 0; i < 5; i++) matte.push(...stick(colors[i], { x: 0.4 + hash(i * 3) * 0.6, y: 0.35 + (i % 2) * 0.55, z: -1.2 + i * 0.6, rz: -HALF }));
  for (const [x, z, a, c] of [[3.6, 1.6, 0.5, 5], [5.4, -0.9, -0.7, 6], [2.6, 3.2, 1.2, 7], [6.6, 1.8, 2.5, 0]]) matte.push(...stick(colors[c], { x, y: 0.27, z, ry: a, rz: -HALF }));
  return { matte };
}

/** Pieces of a jigsaw, `n` of them, some on their backs. */
export function puzzlePieces(n = 5, k = 0) {
  const matte = [];
  const colors = [C.sky, C.sage, C.mustard, C.rose, C.cream, C.teal];
  const knob = (out) => {
    const pts = [[-0.22, 0], [-0.17, 0.18], [-0.33, 0.36], [-0.24, 0.6], [0, 0.68], [0.24, 0.6], [0.33, 0.36], [0.17, 0.18], [0.22, 0]];
    return pts.map(([x, y]) => [x, out * y]);
  };
  for (let i = 0; i < n; i++) {
    const outline = [];
    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 2;
      const kind = Math.floor(hash(i * 11 + s * 3 + k) * 3) - 1;
      const run = [[-1, 1], ...(kind ? knob(kind).map(([x, y]) => [x, 1 + y]) : [])];
      for (const [x, y] of run) outline.push([x * Math.cos(-a) - y * Math.sin(-a), x * Math.sin(-a) + y * Math.cos(-a)]);
    }
    const [x, z] = [(hash(i * 7 + k) - 0.5) * n * 1.9, (hash(i * 13 + k) - 0.5) * 4.4];
    matte.push(board(outline.reverse(), 0.24, colors[(i + k) % colors.length], { x, y: 0.13, z, rx: -HALF, rz: hash(i * 5 + k) * 6.28 }));
  }
  return { matte };
}

/** Marbles and a pair of dice that rolled away. */
export function marbles(n = 7, k = 0) {
  const gloss = [];
  const colors = [['#7fb0bf', '#e9f1ee'], ['#8fae72', '#ecf0d8'], ['#c78a4a', '#f3e2b8'], ['#a9b7bd', '#4d6f88'], ['#c0665a', '#f3dccb']];
  for (let i = 0; i < n; i++) {
    const [a, b] = colors[(i + k) % colors.length];
    gloss.push(marble(0.36 + hash(i * 3 + k) * 0.22, a, b, (hash(i * 7 + k * 3) - 0.5) * n, (hash(i * 5 + k) - 0.5) * 3.4));
  }
  gloss.push(die(0.9, [5, 3, 1], '#ece6d6', C.ink, { x: n * 0.55, z: 0.6, ry: 0.5 }), die(0.9, [2, 6, 4], '#ece6d6', C.ink, { x: n * 0.55 + 1.4, z: -0.5, ry: 1.1 }));
  return { gloss };
}

/** A chunky wooden motor car. */
export function car(color = C.teal) {
  const gloss = [rbox(5, 1.3, 2.4, color, { y: 1.3 }, 0.4), rbox(2.7, 1.3, 2.1, C.cream, { x: -0.3, y: 2.4 }, 0.5), rbox(2.0, 0.75, 2.16, '#5d7f8c', { x: -0.3, y: 2.35 }, 0.1)];
  for (const x of [-1.5, 1.5]) for (const z of [-1.15, 1.15]) gloss.push(cyl(0.78, 0.78, 0.5, 18, C.ink, { x, y: 0.78, z, rx: HALF }), cyl(0.36, 0.36, 0.54, 12, C.mustard, { x, y: 0.78, z, rx: HALF }));
  gloss.push(sphere(0.24, C.mustard, { x: 2.5, y: 1.4, z: 0.75 }, 8, 6), sphere(0.24, C.mustard, { x: 2.5, y: 1.4, z: -0.75 }, 8, 6));
  return { gloss };
}

/** A tin robot with a key in its back. */
export function robot() {
  const tin = '#9fb0b3';
  const gloss = [rbox(3, 3.2, 2.2, tin, { y: 3.8 }, 0.25), rbox(2.3, 1.9, 1.9, tin, { y: 6.6 }, 0.3), rbox(1.9, 1.3, 0.12, C.cream, { y: 4.1, z: 1.12 }, 0.05), cyl(0.3, 0.3, 0.6, 12, C.ink, { y: 5.6 })];
  for (const k of [-1, 1]) gloss.push(rbox(1, 2.2, 1.2, C.navy, { x: k * 0.8, y: 1.2 }, 0.15), rbox(1.2, 0.6, 1.8, C.terracotta, { x: k * 0.8, y: 0.3, z: 0.2 }, 0.15), rbox(0.7, 2.6, 0.9, C.navy, { x: k * 1.95, y: 3.9, rx: k * 0.3 }, 0.15), sphere(0.5, C.terracotta, { x: k * 1.95, y: 2.5, z: k * -0.4 }, 10, 8), cyl(0.42, 0.42, 0.2, 14, C.mustard, { x: k * 0.52, y: 6.8, z: 0.98, rx: HALF }), cyl(0.18, 0.18, 0.24, 10, C.ink, { x: k * 0.52, y: 6.8, z: 1, rx: HALF }));
  gloss.push(rbox(1.1, 0.2, 0.1, C.ink, { y: 6.05, z: 0.96 }, 0.03), rod([0, 7.5, 0], [0, 8.5, 0], 0.07, C.ink, 6), sphere(0.26, C.terracotta, { y: 8.6 }, 10, 8));
  for (const [x, c] of [[-0.5, C.terracotta], [0, C.mustard], [0.5, C.sage]]) gloss.push(sphere(0.18, c, { x, y: 4.3, z: 1.2 }, 8, 6));
  return { gloss };
}

/** A globe on its stand, with lands nobody has been to. */
export function globe() {
  const r = 2.7;
  const g = part(new THREE.SphereGeometry(r, 32, 20), '#ffffff');
  const p = g.attributes.position.array;
  paint(g, (f) => {
    const [x, y, z] = [0, 1, 2].map((i) => (p[f * 9 + i] + p[f * 9 + 3 + i] + p[f * 9 + 6 + i]) / (3 * r));
    const land = Math.sin(x * 4.1 + 1) + Math.sin(y * 3.7 + x * 2.3) + Math.sin(z * 4.6 - y * 2.1 + 2);
    return land > 0.75 ? (y > 0.35 ? C.mustard : C.sage) : '#5f94ab';
  });
  const gloss = place([g], { y: 4.3, rz: -0.4 });
  const arm = part(new THREE.TorusGeometry(r + 0.35, 0.14, 8, 28, Math.PI), C.mustard, { y: 4.3, rz: HALF - 0.4 });
  gloss.push(arm, cyl(0.2, 0.28, 1.1, 10, C.mustard, { y: 0.9, x: -0.1 }));
  return { matte: [cyl(1.5, 1.9, 0.5, 24, C.walnut, { y: 0.25 })], gloss };
}

/** A duck on wheels, to be pulled along. */
export function duck() {
  const yellow = '#dcaa3f';
  const gloss = [
    sphere(1.7, yellow, { y: 2.9, sx: 0.85, sy: 0.85, sz: 1.25 }, 18, 12),
    sphere(1.05, yellow, { y: 5.0, z: 1.5 }, 16, 12),
    sphere(0.55, C.terracotta, { y: 4.85, z: 2.6, sx: 1.1, sy: 0.45 }, 12, 8),
    cyl(0.05, 0.7, 1.3, 10, yellow, { y: 3.7, z: -2.1, rx: -0.8 }),
    rbox(2.2, 0.45, 4.6, C.teal, { y: 1.2 }, 0.15),
  ];
  for (const k of [-1, 1]) {
    gloss.push(sphere(0.17, C.ink, { x: k * 0.75, y: 5.3, z: 2.2 }, 8, 6), sphere(1, C.cream, { x: k * 1.3, y: 3.1, z: -0.2, sx: 0.28, sy: 0.65, sz: 1.05 }, 12, 8));
    for (const z of [-1.5, 1.5]) gloss.push(cyl(0.8, 0.8, 0.4, 18, C.terracotta, { x: k * 1.25, y: 0.8, z, rz: HALF }), cyl(0.3, 0.3, 0.46, 10, C.cream, { x: k * 1.25, y: 0.8, z, rz: HALF }));
  }
  const string = [[0, 1.2, 2.3], [0.3, 0.1, 3.4], [1.6, 0.1, 4.4], [3.2, 0.1, 4.2], [4, 0.1, 5]];
  const matte = [sphere(0.4, C.oak, { x: 4, y: 0.35, z: 5 }, 10, 8)];
  for (let i = 0; i + 1 < string.length; i++) matte.push(rod(string[i], string[i + 1], 0.08, C.white, 6));
  return { matte, gloss };
}

/** A spinning top that has come to rest. */
export function top() {
  const gloss = [];
  const rings = [[0, 0.15, C.ink], [0.7, 1.1, C.terracotta], [1.4, 2.1, C.cream], [1.9, 2.3, C.teal], [2.5, 1.9, C.mustard], [3.0, 0.9, C.terracotta], [3.3, 0.22, C.cream]];
  for (let i = 0; i + 1 < rings.length; i++) gloss.push(cyl(rings[i + 1][1], rings[i][1], rings[i + 1][0] - rings[i][0], 28, rings[i][2], { y: (rings[i][0] + rings[i + 1][0]) / 2 }));
  gloss.push(cyl(0.2, 0.22, 1.6, 10, C.oak, { y: 4 }), sphere(0.38, C.terracotta, { y: 4.9 }, 12, 8));
  // Leaning on its rim.
  place(gloss, { rz: -0.72 });
  return { gloss: place(gloss, { x: -1.1, y: 0.18 }) };
}

/** A folded paper plane, nose to the front. */
export function paperPlane() {
  const p = (x, y, z) => [x, y, z];
  const tri = (a, b, c, color) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...b], 3));
    return part(g, color);
  };
  const nose = p(0, 0.35, 3.2);
  return { matte: [-1, 1].flatMap((k) => [tri(nose, p(k * 0.1, 0.62, -2), p(k * 2.1, 0.85, -2), '#e9e4d6'), tri(nose, p(0, 0, -1.8), p(k * 0.1, 0.62, -2), '#cfc9b9')]) };
}

/** A sock, forgotten. */
/** A snowflake cut out of paper, lying flat. */
export function paperFlake(k = 0) {
  const flat = (w, d, x, z, ry) => {
    const g = new THREE.PlaneGeometry(w, d).rotateX(-HALF).translate(x, 0, 0);
    return part(g.rotateY(ry), k % 3 ? '#e9eef1' : '#bcd3e0', { z, y: 0.03 });
  };
  const out = [];
  const r = 1.15 + (k % 3) * 0.2;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const arm = [flat(r, 0.15, r / 2, 0, 0)];
    for (const [at, long] of [[0.45, 0.42], [0.72, 0.3]]) for (const s of [-1, 1]) arm.push(flat(long * r, 0.11, (long * r) / 2, 0, s * 1.05).translate(at * r, 0, 0));
    out.push(...arm.map((g) => g.rotateY(a)));
  }
  return { matte: out };
}

/** A cactus in a clay pot. */
export function cactus() {
  const limb = (r, h, t) => [cyl(r, r, h, 10, '#6d8a4a', { ...t, y: t.y + h / 2 }), sphere(r, '#6d8a4a', { ...t, y: t.y + h }, 10, 6)];
  return {
    matte: [
      cyl(1.05, 0.78, 1.5, 14, C.terracotta, { y: 0.75 }),
      cyl(1.18, 1.18, 0.36, 14, C.terracotta, { y: 1.5 }),
      ...limb(0.62, 3.6, { y: 1.5 }),
      ...limb(0.3, 1.3, { x: 1.25, y: 3.3 }),
      ...limb(0.27, 1, { x: -1.15, y: 2.9 }),
      cyl(0.27, 0.27, 1.3, 8, '#6d8a4a', { x: 0.7, y: 3.3, rz: HALF }),
      cyl(0.24, 0.24, 1.2, 8, '#6d8a4a', { x: -0.65, y: 2.9, rz: HALF }),
      sphere(0.34, C.rose, { y: 5.75 }, 8, 6),
    ],
  };
}

/** A dry leaf, curled up at the tip. */
export function leaf(k = 0) {
  const color = ['#8f5a2e', '#a8803a', '#6d3f2a', '#7a6a38'][k % 4];
  const long = 1.5 + (k % 3) * 0.3;
  const blade = sheet(2, 5, (u, v) => [(u - 0.5) * long * 0.62 * Math.sin(Math.PI * Math.min(1, 0.06 + v * 0.94)), 0.06 + Math.abs(u - 0.5) * 0.3 + v * v * 0.28, (v - 0.5) * long], color);
  return { matte: [blade, rbox(0.05, 0.05, long * 0.45, '#5a3d26', { y: 0.05, z: -long * 0.66 }, 0.01)] };
}

export function sock() {
  const matte = [];
  const at = [[0, -2.2], [0, -1.4], [0, -0.6], [0.05, 0.2], [0.3, 0.9], [0.9, 1.4], [1.6, 1.6], [2.2, 1.5]];
  at.forEach(([x, z], i) => matte.push(sphere(0.72, i > 5 ? C.terracotta : i < 1 ? C.terracotta : i % 2 ? C.cream : C.sky, { x, y: 0.24, z, sy: 0.4 }, 12, 8)));
  return { matte };
}

// ---- the railway ---------------------------------------------------------------------

/** A point on an oval track of straight length `L` and bend radius `R`, `s` units along it. */
export function onTrack(L, R, s, out) {
  const bend = Math.PI * R;
  const round = 2 * L + 2 * bend;
  s = ((s % round) + round) % round;
  if (s < L) return out.set(R, 0, L / 2 - s, Math.PI);
  if (s < L + bend) {
    const a = (s - L) / R;
    return out.set(Math.cos(a) * R, 0, -L / 2 - Math.sin(a) * R, Math.PI + a);
  }
  if (s < 2 * L + bend) return out.set(-R, 0, -L / 2 + (s - L - bend), 0);
  const a = (s - 2 * L - bend) / R;
  return out.set(-Math.cos(a) * R, 0, L / 2 + Math.sin(a) * R, a);
}

/** Wooden track with two grooves, in pieces of three units. */
export function track(L, R) {
  const matte = [];
  const p = new THREE.Vector4();
  const q = new THREE.Vector4();
  const round = 2 * L + 2 * Math.PI * R;
  const n = Math.round(round / 1.5);
  const strip = (across, w, y, color) =>
    sheet(n, 1, (u, v) => {
      onTrack(L, R, u * round, p);
      const side = across + (v - 0.5) * w;
      // Sideways to the way it runs.
      return [p.x + Math.cos(p.w) * -side, y, p.z + Math.sin(p.w) * side];
    }, typeof color === 'function' ? color : () => color);
  const wood = (i) => mix('#cf9f66', '#b98550', hash(Math.floor(i / 4) * 7));
  matte.push(strip(0, 2.1, 0.42, wood));
  for (const k of [-1, 1]) matte.push(strip(k * 0.58, 0.26, 0.43, '#7d5632'));
  // Its edges.
  for (const k of [-1, 1]) {
    matte.push(sheet(n, 1, (u, v) => {
      onTrack(L, R, u * round, q);
      const side = k * 1.05;
      const down = k < 0 ? 1 - v : v;
      return [q.x + Math.cos(q.w) * -side, 0.42 - 0.42 * down, q.z + Math.sin(q.w) * side];
    }, () => '#a87646'));
  }
  return { matte };
}

/** An engine and one of its wagons, about four units long, running toward +Z. */
export function engine() {
  const red = '#b4513c';
  const gloss = [rbox(1.9, 0.5, 3.8, C.ink, { y: 1.0 }, 0.1), cyl(0.82, 0.82, 2.2, 18, red, { y: 1.95, z: 0.7, rx: HALF }), cyl(0.86, 0.86, 0.2, 18, C.mustard, { y: 1.95, z: 1.8, rx: HALF }), rbox(1.8, 1.9, 1.3, red, { y: 2.1, z: -1.1 }, 0.12), rbox(2.1, 0.25, 1.7, C.navy, { y: 3.15, z: -1.1 }, 0.1), rbox(1.84, 0.7, 0.7, C.cream, { y: 2.45, z: -1.1 }, 0.05), cyl(0.42, 0.26, 0.9, 12, C.ink, { y: 3.05, z: 1.2 }), sphere(0.32, C.mustard, { y: 2.8, z: 0.2 }, 10, 8)];
  for (const x of [-0.95, 0.95]) for (const z of [-1.2, 0.1, 1.3]) gloss.push(cyl(0.52, 0.52, 0.24, 14, C.mustard, { x, y: 0.94, z, rz: HALF }));
  return merge(gloss);
}

export function wagon() {
  const gloss = [rbox(1.9, 0.4, 3.2, C.ink, { y: 1.0 }, 0.1), rbox(1.9, 0.9, 3.0, C.teal, { y: 1.6 }, 0.12), rbox(1.5, 0.1, 2.6, C.oak, { y: 2.06 }, 0.03)];
  for (const [x, z, c] of [[-0.35, -0.8, C.mustard], [0.35, 0.1, C.sage], [-0.3, 0.85, C.cream]]) gloss.push(rbox(0.9, 0.8, 0.8, c, { x, y: 2.4, z, ry: z }, 0.06));
  for (const x of [-0.95, 0.95]) for (const z of [-0.95, 0.95]) gloss.push(cyl(0.46, 0.46, 0.24, 14, C.mustard, { x, y: 0.88, z, rz: HALF }));
  return merge(gloss);
}

// ---- rug and walls ----------------------------------------------------------------------

/** A braided round rug of radius `R` with a fringe, flat on the floor. */
export function rug(R) {
  const bands = [C.terracotta, C.terracotta, C.cream, C.teal, C.teal, C.cream, C.mustard, C.mustard, C.cream, C.terracotta, C.sage, C.cream, C.teal];
  const pos = [];
  const col = [];
  const c = new THREE.Color();
  const lay = (ring, color) => {
    c.set(color);
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(ring[i][0], ring[i][1], ring[i][2]);
      col.push(c.r, c.g, c.b);
    }
  };
  const rings = Math.round(R);
  const segs = 120;
  const at = (r, a, y = 0.05) => [Math.cos(a) * r, y, Math.sin(a) * r];
  for (let j = 0; j < rings; j++) {
    const r0 = (R * j) / rings;
    const r1 = (R * (j + 1)) / rings;
    const base = bands[(rings - 1 - j) % bands.length];
    const n = j < rings / 3 ? segs / 2 : segs;
    for (let i = 0; i < n; i++) {
      // Strands that cross, light and dark by turns.
      const twist = (((i + (j % 2) * 0.5) / n) * Math.PI * 2);
      const w = (Math.PI * 2) / n;
      lay([at(r0, twist), at(r0, twist + w), at(r1, twist + w * 1.5), at(r1, twist + w * 0.5)], mix(base, i % 2 ? '#ffffff' : '#000000', i % 2 ? 0.07 : 0.08));
    }
  }
  for (let i = 0; i < 260; i++) {
    const a = (i / 260) * Math.PI * 2;
    const long = 1.1 + hash(i * 3) * 0.5;
    const off = (hash(i * 7) - 0.5) * 0.05;
    lay([at(R - 0.05, a - 0.006), at(R - 0.05, a + 0.006), at(R + long, a + off + 0.004, 0.03), at(R + long, a + off - 0.004, 0.03)], i % 3 ? '#e7d8b8' : '#d3c29c');
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
