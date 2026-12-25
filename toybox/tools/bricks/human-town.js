// The town of the humans, and what belongs to nobody: grey castles with slate roofs, timber-framed
// houses, a mine in a brick rock. Each design is an ordered list of pieces, foundation first and roof
// last (see Site in site.js), so that a building puts itself together brick by brick. The front looks to +Z.
// The team's color is in banners, flags, the eaves and the ridge of every roof.
//
// `movers` are parts with a mesh of their own; view/Houses.cs moves them by their names: spin turns about Z,
// spiny about Y, swing rocks, scan looks about, bob goes up and down, beat hammers. gun aims.
// hoard0 to hoard3 vanish one after the other as a mine runs out. "glass" makes see-through, "glow" lights up.

import * as THREE from 'three';
import { hash } from '../../../src/three/geo.js';
import { BRICK, BRICK_COLORS as C, PITCH, PLATE, arc, as, brick, cyl, merge, part, rbox, roundBrick, slope, sphere, stud, torus } from './kit.js';
import { Site } from './site.js';

const TAU = Math.PI * 2;
const DARK = '#767c82';
const DARKER = '#5a6067';
const NIGHT = '#15151b';
const WATER = '#2f86d8';
const WATER2 = '#46a0ea';
const BEAM = '#5b3219';
const PLANKS = ['#9a6233', '#8a542a', '#a9713d'];
const GOLD = '#ffc21e';
const IRON = '#3c424b';
const HOT = '#ff8a1c';

const pick = (list, h) => list[Math.min(list.length - 1, Math.floor(h * list.length))];

/** Stone from a mixed box: mostly light grey, some darker, a sandy one now and then. */
const stone = (c, i) => {
  const h = hash(c * 97 + i * 13 + 5);
  return h < 0.5 ? '#c6c8c5' : h < 0.72 ? '#b3b7b9' : h < 0.86 ? '#9ea4a8' : h < 0.95 ? '#d8d7cf' : '#c9ba95';
};
const walling = (c, i) => (c === 0 ? (hash(i * 7 + 2) < 0.5 ? DARK : '#878d92') : stone(c, i));
const plaster = (c, i) => pick(['#ead9b0', '#e3cfa0', '#efe2c0'], hash(c * 31 + i * 17));
const slate = (k, i) => pick(['#34465e', '#3d5270', '#2e3e55', '#3d5270', '#485f80', '#34465e', '#5d7898'], hash(k * 41 + Math.round(i * 3) * 7 + 1));
/** Slate with a band of the team's color; on a gable that is the ridge. */
const roofing = (tc, band = 1) => (k, i) => (k === band ? tc.main : slate(k, i));
const GABLE = -1;

const box = (w, h, d, color, x, y, z, more = {}, r = 0.012) => rbox(w, h, d, color, { x, y, z, ...more }, r);

/** Turns whole pieces that have been laid out around the middle. */
const turned = (g, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, k = 1 }) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(k, k, k)));

const bar = (r, x0, y0, z0, x1, y1, z1, color, segs = 8) => {
  const d = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0);
  const g = cyl(r, r, d.length(), segs, color, {});
  return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)));
};

/** A flat shape, `h` thick, facing +Z. */
function cut(points, h, color, t = {}) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => shape[i ? 'lineTo' : 'moveTo'](x, y));
  return part(new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).translate(0, 0, -h / 2), color, t);
}

/** The arms of the kingdom: a little tower with three merlons. */
const crest = (r, h, color, t = {}) => cut([[-0.62, -1], [0.62, -1], [0.62, 0.35], [0.85, 0.5], [0.85, 1], [0.45, 1], [0.45, 0.72], [0.2, 0.72], [0.2, 1], [-0.2, 1], [-0.2, 0.72], [-0.45, 0.72], [-0.45, 1], [-0.85, 1], [-0.85, 0.5], [-0.62, 0.35]].map(([x, y]) => [x * r, y * r]), h, color, t);

/** A pennant that waves: the cloth is of kind 7, which the shader moves. */
export function pennant(x, y, z, h, tc, size = 1, pole = IRON) {
  const n = 6;
  const L = 0.46 * size;
  const H = 0.24 * size;
  const mid = y + h - 0.03 - H / 2;
  const p = [];
  for (let i = 0; i < n; i++) {
    const [a, b] = [i / n, (i + 1) / n];
    // Two tails at the end.
    const gap = (t) => Math.max(0, t - 0.66) * 0.62 * H;
    for (const up of [1, -1]) {
      const q = [[a, up * gap(a)], [b, up * gap(b)], [b, up * H * 0.5], [a, up * H * 0.5]].map(([t, v]) => [x + 0.015 + t * L, mid + v]);
      const w = up > 0 ? q : [q[3], q[2], q[1], q[0]];
      for (const [i0, i1, i2] of [[0, 1, 2], [0, 2, 3]]) {
        p.push(...w[i0], z + 0.006, ...w[i1], z + 0.006, ...w[i2], z + 0.006);
        p.push(...w[i0], z - 0.006, ...w[i2], z - 0.006, ...w[i1], z - 0.006);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.computeVertexNormals();
  const cloth = part(g, tc.main);
  cloth.attributes.mark.array.fill(7);
  return merge([cyl(0.017, 0.02, h, 7, pole, { x, y: y + h / 2, z }), as('gold', sphere(0.036, GOLD, { x, y: y + h, z }, 8, 6)), cloth]);
}

/** A long banner with the kingdom's tower, hanging down a wall that looks to +Z. */
function banner(x, y, z, w, h, tc, t = {}) {
  const tail = (k, e) => [[-w / 2 + e, 0], [-w / 2 + e, -h + e], [-w / 4, -h - w * 0.32 + e * 1.6], [0, -h + e * 1.4], [w / 4, -h - w * 0.32 + e * 1.6], [w / 2 - e, -h + e], [w / 2 - e, 0]].reverse();
  return turned(merge([box(w + 0.1, 0.04, 0.05, BEAM, 0, 0.01, 0.01), cut(tail(0, 0), 0.022, GOLD, {}), cut(tail(0, 0.022), 0.034, tc.main, {}), as('gold', crest(w * 0.27, 0.046, GOLD, { y: -h * 0.46 }))]), { x, y, z, ...t });
}

/** A window with a warm light in it, on a wall that looks to +Z. */
function pane(x, y, z, w, h, frame = BEAM, t = {}, tc = null) {
  return turned(merge([rbox(w, h, 0.07, frame, {}, 0.01), as('glow', rbox(w - 0.07, h - 0.07, 0.08, '#b9741a', {}, 0.004)), rbox(0.02, h - 0.06, 0.092, frame, {}), rbox(w - 0.06, 0.02, 0.092, frame, {}), ...(tc ? [-1, 1].map((k) => rbox(w * 0.42, h, 0.03, tc.main, { x: k * (w * 0.72), z: 0.03, ry: k * -0.25 }, 0.006)) : [])]), { x, y, z, ...t });
}

/** An arrow slit. */
const slit = (x, y, z, t = {}) => turned(merge([rbox(0.17, 0.36, 0.05, DARK, {}, 0.01), rbox(0.055, 0.27, 0.062, NIGHT, {}, 0), rbox(0.12, 0.05, 0.062, NIGHT, {}, 0)]), { x, y, z, ...t });

/** Stones that stand out a little from a straight wall of width w and height h, whose middle is at (x, z) and that looks along ry. */
function rough(s, x, y, z, w, h, ry, n, seed) {
  for (let i = 0; i < n; i++) {
    const u = (hash(seed + i * 7) - 0.5) * (w - 0.5);
    const v = Math.floor(hash(seed + i * 11 + 3) * (h / BRICK)) * BRICK + BRICK / 2;
    const kind = hash(seed + i * 5);
    const at = { x: x + Math.cos(ry) * u, y: y + v, z: z - Math.sin(ry) * u, ry };
    if (kind < 0.25) s.add(turned(merge([-1, 0, 1].map((q) => rbox(0.38, 0.045, 0.06, DARK, { y: q * 0.07 }))), at));
    else if (kind < 0.45) s.add(turned(merge([-0.1, 0.1].map((q) => cyl(0.075, 0.075, 0.06, 10, stone(i, seed), { x: q, rx: Math.PI / 2 }))), at));
    else s.add(turned(rbox(kind < 0.75 ? 0.38 : 0.19, BRICK - 0.02, 0.05, kind > 0.9 ? '#7d9a55' : stone(i, seed)), at));
  }
}

/** A timber-framed storey over studs x0..x1, z0..z1. */
function framed(s, x0, z0, x1, z1, courses, y, hole) {
  s.walls(x0, z0, x1, z1, courses, y, plaster, hole);
  const H = courses * BRICK;
  const [cx, cz] = [(s.at(x0) + s.at(x1)) / 2, (s.at(z0) + s.at(z1)) / 2];
  const [W, D] = [(x1 - x0 + 1) * PITCH, (z1 - z0 + 1) * PITCH];
  for (const [ry, w, out] of [[0, W, D / 2], [Math.PI / 2, D, W / 2], [-Math.PI / 2, D, W / 2], [Math.PI, W, D / 2]]) {
    const put = (u, v, bw, bh, rz = 0) => turned(rbox(bw, bh, 0.05, BEAM, {}, 0.008), { x: cx + Math.sin(ry) * (out + 0.01) + Math.cos(ry) * u, y: y + v, z: cz + Math.cos(ry) * (out + 0.01) - Math.sin(ry) * u, ry, rz });
    s.add(put(0, 0.04, w + 0.03, 0.08), put(0, H - 0.04, w + 0.03, 0.08));
    const n = Math.max(2, Math.round(w / 0.62));
    for (let i = 0; i <= n; i++) s.add(put((i / n - 0.5) * (w - 0.08), H / 2, 0.08, H));
    if (ry === Math.PI) continue;
    const step = (w - 0.08) / n;
    const lean = Math.atan2(step, H);
    for (const i of [0, n - 1]) s.add(put((i / n - 0.5) * (w - 0.08) + step / 2, H / 2, 0.065, Math.hypot(step, H) - 0.1, i ? lean : -lean));
  }
  return y + H;
}

/** A gate in a wall that looks to +Z: a dark mouth, its arch of single stones, and a portcullis half up. */
function gate(s, x, y, z, w, h, stones = true) {
  const r = w / 2;
  const mid = y + h - r;
  s.add(box(w + 0.02, h - r, 0.05, NIGHT, x, y + (h - r) / 2, z), cyl(r + 0.01, r + 0.01, 0.05, 18, NIGHT, { x, y: mid, z, rx: Math.PI / 2 }));
  const iron = '#8d97a3';
  const bars = [];
  const m = Math.max(1, Math.round(w / 0.4));
  for (let i = -m; i <= m; i++) {
    const dx = (i * w) / (2 * m + 1.4);
    const top = mid + Math.sqrt(Math.max(0, r * r - dx * dx));
    const foot = y + h * 0.45;
    bars.push(box(0.035, top - foot, 0.035, iron, x + dx, (top + foot) / 2, z + 0.05), cyl(0.024, 0.002, 0.07, 6, iron, { x: x + dx, y: foot - 0.03, z: z + 0.05 }));
  }
  for (const up of [0.58, 0.8]) bars.push(box(w * (up > 0.7 ? 0.8 : 0.96), 0.03, 0.03, iron, x, y + h * up, z + 0.055));
  s.add(as('chrome', merge(bars)));
  if (!stones) return;
  for (const k of [-1, 1]) for (let c = 0; c * BRICK < h - r - 0.02; c++) s.add(box(0.17, Math.min(BRICK, h - r - c * BRICK) - 0.008, 0.24, c % 2 ? DARK : '#8f959a', x + k * (r + 0.075), y + c * BRICK + Math.min(BRICK, h - r - c * BRICK) / 2, z + 0.05));
  const n = w > 0.7 ? 9 : 7;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    s.add(arc(r + 0.17, r + 0.17, r - 0.01, 0.24, a, a + Math.PI / n, i === (n - 1) / 2 ? '#d8d7cf' : i % 2 ? DARK : '#8f959a', { x, y: mid, z: z + 0.17, rx: -Math.PI / 2 }));
  }
}

/** A plain door of planks under an arch, in a wall that looks to +Z. */
function door(s, x, y, z, w, h) {
  const g = [];
  for (let i = 0; i < 3; i++) g.push(box(w / 3 - 0.008, h, 0.07, PLANKS[i], x + (i - 1) * (w / 3), y + h / 2, z));
  for (const v of [0.24, 0.76]) g.push(box(w - 0.02, 0.045, 0.09, IRON, x, y + h * v, z));
  s.add(merge(g), as('gold', sphere(0.026, GOLD, { x: x + w * 0.32, y: y + h * 0.5, z: z + 0.05 }, 8, 6)));
  for (const k of [-1, 1]) s.add(box(0.09, h + 0.04, 0.12, DARK, x + k * (w / 2 + 0.045), y + h / 2, z));
  s.add(box(w + 0.28, 0.11, 0.15, '#8f959a', x, y + h + 0.055, z));
}

/** Merlons in a ring. */
function crown(s, x, z, r, y, n, color, shift = 0) {
  for (let i = 0; i < n; i++) {
    const a = ((i + shift) / n) * TAU;
    const w = (Math.PI / n) * 1.05;
    s.add(arc(r, r, r - 0.13, 0.19, a - w / 2, a + w / 2, typeof color === 'function' ? color(3, i) : color, { x: s.at(x), y, z: s.at(z) }));
  }
}

/** A round tower with corbels, a crown of merlons and a tall slate roof with a flag. Returns its top. */
const moss = (s, x, z, y, seed) => s.add(brick(2, 1, 1, '#7d9a55', s.at(x), y, s.at(z), { ry: seed }));

function spire(s, x, z, r, courses, y, tc, { roof = 1.15, flag = 0.42, slits = [], lit = [], size = 1 } = {}) {
  s.drum(x, z, r, courses, y, walling);
  const top = y + courses * BRICK;
  const on = (a, c, out = 0) => ({ x: s.at(x) + Math.sin(a) * (r * PITCH + out), y: y + (c + 0.5) * BRICK, z: s.at(z) + Math.cos(a) * (r * PITCH + out), ry: a });
  for (const [a, c] of slits) s.add(slit(0, 0, 0, on(a, c)));
  for (const [a, c] of lit) s.add(pane(0, 0, 0, 0.18, 0.28, DARKER, on(a, c)));
  // Corbels carry the walk.
  const n = Math.round(r * 4);
  for (let i = 0; i < n; i++) s.add(turned(rbox(0.1, 0.15, 0.14, i % 2 ? DARK : '#8f959a'), { ...on(((i + 0.5) / n) * TAU, 0, 0.03), y: top - 0.07 }));
  s.drum(x, z, r + 0.45, 1, top, (c, i) => stone(c + 5, i));
  const walk = top + BRICK;
  crown(s, x, z, (r + 0.45) * PITCH, walk, Math.round(r * 3.6), stone);
  s.drum(x, z, r - 0.5, 1, walk, walling);
  s.cone(x, z, r + 0.2, roof, roofing(tc), walk + BRICK, 0.12);
  const tip = walk + BRICK + roof;
  if (flag) s.add(pennant(s.at(x), tip - 0.04, s.at(z), flag, tc, size));
  else s.add(as('gold', sphere(0.05, GOLD, { x: s.at(x), y: tip + 0.02, z: s.at(z) }, 8, 6)));
  return tip;
}

/** Smooth plates of water. */
function water(s, x, z, w, d, y = 0) {
  for (let j = 0; j < d; j += 3) for (let i = 0; i < w; i += 4) s.block(x + i, z + j, Math.min(4, w - i), Math.min(3, d - j), 1, hash(i * 7 + j * 3 + x) < 0.5 ? WATER : WATER2, y, false);
}

const bush = (s, x, z, y, r = 0.15, color = C.green) => s.add(merge([sphere(r, color, { x: s.at(x), y: y + r * 0.7, z: s.at(z) }, 10, 7), stud(color, s.at(x), y + r * 1.62, s.at(z))]));

/** A few rocks: slopes leaning on each other. */
function rocks(s, x, z, y, seed = 1) {
  s.block(x, z, 2, 1, 2, '#8f959a', y, false);
  s.add(slope(1, 2, DARK, s.at(x + (seed % 2)), y + PLATE * 2, s.at(z) + 0.02, seed, { studs: false }));
}

function barrel(x, y, z, r = 0.12, h = 0.28, color = PLANKS[0], lid = PLANKS[2]) {
  return merge([cyl(r * 0.88, r, h / 2, 12, color, { x, y: y + h * 0.75, z }), cyl(r, r * 0.88, h / 2, 12, color, { x, y: y + h / 4, z }), cyl(r * 0.99, r * 0.99, 0.03, 12, IRON, { x, y: y + h * 0.3, z }), cyl(r * 0.99, r * 0.99, 0.03, 12, IRON, { x, y: y + h * 0.72, z }), cyl(r * 0.78, r * 0.78, 0.02, 12, lid, { x, y: y + h, z })]);
}

function crate(x, y, z, k = 0.3, t = {}) {
  return turned(merge([rbox(k, k, k, PLANKS[2], { y: k / 2 }, 0.01), ...[-1, 1].flatMap((e) => [rbox(k + 0.02, 0.045, k + 0.02, PLANKS[1], { y: k / 2 + e * (k / 2 - 0.03) }), rbox(0.045, k, k + 0.02, PLANKS[1], { x: e * (k / 2 - 0.025), y: k / 2 })])]), { x, y, z, ...t });
}

/** A log along X with pale ends. */
const log = (x, y, z, len, r, t = {}) => turned(merge([cyl(r, r, len, 10, '#7a4526', { rz: Math.PI / 2 }), cyl(r * 0.78, r * 0.78, len + 0.014, 10, '#dcb679', { rz: Math.PI / 2 }), cyl(r * 0.35, r * 0.35, len + 0.02, 8, '#b98a50', { rz: Math.PI / 2 })]), { x, y, z, ...t });

/** Stacks of iron balls, one of which is in a good mood. */
function balls(s, x, z, y, smile = true) {
  const R = 0.085;
  const p = [[0, 0, 0], [1, 0, 0], [0.5, 0, 0.87], [0.5, 0.8, 0.3]].map(([a, b, c]) => [s.at(x) + a * R * 2, y + R + b * R * 2, s.at(z) + c * R * 2]);
  s.add(...p.map(([a, b, c]) => sphere(R, IRON, { x: a, y: b, z: c }, 10, 8)));
  if (!smile) return;
  const [a, b, c] = p[3];
  s.add(merge([sphere(0.013, '#ffffff', { x: a - 0.03, y: b + 0.035, z: c + 0.073 }, 6, 4), sphere(0.013, '#ffffff', { x: a + 0.03, y: b + 0.035, z: c + 0.073 }, 6, 4), torus(0.035, 0.008, '#ffffff', { x: a, y: b + 0.005, z: c + 0.08, rz: Math.PI }, Math.PI)]));
}

/** What lives in the moat. Since the castle has grown it wears a crown. */
function crocodile(grand) {
  const G = '#3f8f3c', L = '#5fae4d';
  const g = [box(0.62, 0.15, 0.3, G, 0, 0, 0, {}, 0.03), box(0.3, 0.12, 0.22, G, -0.42, -0.01, 0, {}, 0.03), box(0.28, 0.09, 0.14, G, -0.68, -0.02, 0.03, { ry: -0.25 }, 0.02), box(0.24, 0.06, 0.08, G, -0.9, -0.03, 0.1, { ry: -0.5 }, 0.02)];
  for (let i = 0; i < 7; i++) g.push(cyl(0.002, 0.045, 0.07, 4, L, { x: 0.2 - i * 0.15, y: 0.1 - i * 0.012, z: i > 4 ? 0.03 : 0 }));
  g.push(box(0.26, 0.14, 0.27, G, 0.4, 0.03, 0, {}, 0.03), box(0.38, 0.06, 0.2, G, 0.68, 0.075, 0, { rz: 0.2 }, 0.015), box(0.38, 0.045, 0.19, L, 0.68, -0.035, 0, {}, 0.015));
  for (let i = 0; i < 4; i++) for (const k of [-1, 1]) g.push(cyl(0.017, 0.002, 0.05, 5, '#ffffff', { x: 0.56 + i * 0.085, y: 0.025 + i * 0.016, z: k * 0.08 }));
  for (const k of [-1, 1]) g.push(sphere(0.055, L, { x: 0.42, y: 0.12, z: k * 0.085 }, 8, 6), sphere(0.036, '#ffe14a', { x: 0.45, y: 0.135, z: k * 0.09 }, 8, 6), box(0.012, 0.05, 0.014, NIGHT, 0.485, 0.137, k * 0.092, {}, 0), sphere(0.022, L, { x: 0.84, y: 0.135, z: k * 0.05 }, 6, 5));
  if (grand) g.push(as('gold', merge([cyl(0.085, 0.075, 0.06, 10, GOLD, { x: 0.36, y: 0.2 }), ...[0, 1, 2, 3, 4].map((i) => cyl(0.002, 0.026, 0.07, 5, GOLD, { x: 0.36 + Math.sin((i / 5) * TAU) * 0.066, y: 0.26, z: Math.cos((i / 5) * TAU) * 0.066 }))])));
  return merge(g);
}

/** The castle. Grown into a keep it has higher walls and a great tower. */
function castle(tc, keep = false) {
  const s = new Site(4);
  const y = PLATE;
  s.plates(0, 0, 20, 13, (x, z) => pick(['#8f959a', '#9ea4a8', '#a9aeb0'], hash(x + z * 3)), 0, 5);
  water(s, 0, 13, 20, 5, -0.03);
  s.plates(0, 18, 7, 2, C.green, 0, 4);
  s.plates(13, 18, 7, 2, C.green, 0, 4);
  s.plates(7, 18, 6, 2, C.sand, 0, 3);
  const wall = keep ? 7 : 5;
  s.walls(3, 2, 16, 11, wall, y, walling);
  for (const [x, z, ry] of [[s.at(2.5), s.at(7), -Math.PI / 2], [s.at(16.5), s.at(7), Math.PI / 2]]) rough(s, x, y, z, 1.4, wall * BRICK, ry, 6, 11);
  const deck = y + wall * BRICK;
  // The gatehouse stands out from the wall.
  const gw = wall + 1;
  s.walls(6, 10, 13, 13, gw, y - 0.02, (c, i) => walling(c, i + 40));
  gate(s, s.at(9.5), y, s.at(13) + 0.115, 0.92, 1.12);
  s.plates(3, 2, 14, 10, '#9ea4a8', deck, 7, true);
  const roof = y + gw * BRICK;
  s.plates(6, 10, 8, 4, '#8f959a', roof - 0.02, 4, false);
  s.battlements(6, 10, 13, 13, roof + PLATE - 0.02, '#d8d7cf', 0);
  s.battlements(3, 2, 16, 11, deck + PLATE, '#c6c8c5', 2);
  s.add(as('gold', crest(0.13, 0.06, GOLD, { x: s.at(9.5), y: roof - 0.13, z: s.at(13) + 0.12 })));
  for (const k of [-1, 1]) s.add(banner(s.at(9.5) + k * 0.66, roof + 0.04, s.at(13) + 0.13, 0.26, 0.74, tc), slit(s.at(9.5) + k * 0.98, y + 2.6 * BRICK, s.at(11) + 0.11));
  // The drawbridge on its chains.
  const from = s.at(13) + 0.2;
  const long = s.at(18) - from + 0.05;
  for (let i = 0; i < 6; i++) s.add(merge([box(1.02, 0.05, long / 6 - 0.012, PLANKS[i % 3], s.at(9.5), 0.115, from + ((i + 0.5) * long) / 6), ...[-0.36, 0.36].map((dx) => cyl(0.022, 0.022, 0.02, 7, IRON, { x: s.at(9.5) + dx, y: 0.147, z: from + ((i + 0.5) * long) / 6 }))]));
  for (const k of [-1, 1]) {
    const [ax, ay, az] = [s.at(9.5) + k * 0.5, y + 1.06, s.at(13) + 0.24];
    const [bx, by, bz] = [s.at(9.5) + k * 0.47, 0.16, s.at(17.4)];
    const links = [];
    for (let i = 0; i < 10; i++) {
      const t = (i + 0.5) / 10;
      links.push(box(i % 2 ? 0.05 : 0.022, 0.024, 0.125, IRON, ax + (bx - ax) * t, ay + (by - ay) * t - Math.sin(t * Math.PI) * 0.07, az + (bz - az) * t, { rx: Math.atan2(ay - by, bz - az) }, 0));
    }
    s.add(as('chrome', merge(links)));
  }
  // The hall rises behind.
  const hall = deck + PLATE;
  if (keep) greatTower(s, tc, hall);
  else {
    s.walls(5, 4, 14, 8, 2, hall, (c, i) => stone(c + 3, i), (x, z, c) => z === 8 && c === 1 && (x === 7 || x === 12));
    for (const x of [7, 12]) s.add(pane(s.at(x), hall + 1.2 * BRICK, s.at(8) + 0.08, 0.24, 0.3));
    s.gable(4, 4, 15, 8, hall + 2 * BRICK, roofing(tc, GABLE), tc.main, '#c6c8c5');
    s.block(12, 4, 2, 2, 7, DARK, hall + 2.6 * BRICK);
    s.smoke.push([s.at(12.5), hall + 5.2 * BRICK, s.at(4.5)]);
    s.add(pennant(0, s.top - 0.03, s.at(6), 0.62, tc, 1.35));
  }
  // Towers: the back ones taller.
  const tall = keep ? 9 : 6;
  for (const k of [-1, 1]) spire(s, 9.5 + k * 6.9, 2.4, 2.2, tall + 2, y, tc, { flag: 0.5, slits: [[k * 0.5, tall], [k * 1.4, tall - 2]] });
  for (const k of [-1, 1]) {
    const x = 9.5 + k * 6.9;
    spire(s, x, 12.2, 2.5, tall, y - 0.04, tc, { slits: [[-k * 0.75, tall - 3], [k * 1.3, tall - 2]], flag: 0.46 });
    s.add(banner(s.at(x) + k * 0.12, y + (tall - 0.7) * BRICK, s.at(12.2) + 0.52, 0.28, 0.72, tc, { ry: k * 0.22 }));
  }
  bush(s, 1.2, 18.6, y, 0.17);
  bush(s, 3, 18.9, y, 0.12, C.brightGreen);
  bush(s, 17.8, 18.6, y, 0.17);
  rocks(s, 14, 18, y, 2);
  for (const [x, z] of [[4.5, 10.5], [15, 3], [4, 3.5], [14.5, 10]]) moss(s, x, z, deck + PLATE, 0);
  for (const [x, z] of [[4.6, 12.4], [14.4, 12.5], [6.5, 9.4]]) moss(s, x, z, y, 0);
  return {
    ...s.done(keep ? 5.4 : 3.9),
    places: { torches: [[s.at(7.3), y + 0.98, s.at(13) + 0.24], [s.at(11.7), y + 0.98, s.at(13) + 0.24]] },
    movers: [{ name: 'bob', geometry: turned(crocodile(keep), { k: 0.84, ry: 0.16 }), at: [s.at(15.1), 0.08, s.at(16.1)] }],
  };
}

function greatTower(s, tc, hall) {
  s.walls(6, 2, 13, 9, 7, hall, (c, i) => stone(c + 9, i), (x, z, c) => z === 9 && c === 5 && (x === 8 || x === 11));
  for (const x of [7.5, 11.5]) s.add(pane(s.at(x), hall + 5.4 * BRICK, s.at(9) + 0.08, 0.24, 0.36, DARKER));
  for (const k of [-1, 1]) rough(s, s.at(9.5 + k * 4), hall, s.at(5.5), 1.4, 7 * BRICK, (k * Math.PI) / 2, 5, 31);
  const top = hall + 7 * BRICK;
  s.add(banner(0, top - 0.3, s.at(9) + 0.13, 0.44, 1.0, tc));
  // Corbels under the walk.
  for (let x = 6; x <= 13; x++) s.add(box(0.1, 0.15, 0.14, x % 2 ? DARK : '#8f959a', s.at(x), top - 0.07, s.at(9) + 0.13));
  s.plates(5, 1, 10, 10, '#8f959a', top, 5, false);
  s.battlements(5, 1, 14, 10, top + PLATE, '#d8d7cf', 1);
  // Little turrets on its corners, and a high roof in the middle.
  for (const [x, z] of [[5, 1], [14, 1], [5, 10], [14, 10]]) {
    s.drum(x, z, 1.1, 3, top + PLATE, stone);
    s.cone(x, z, 1.35, 0.5, slate(x, z), top + PLATE + 3 * BRICK, 0.1);
    s.add(as('gold', sphere(0.04, GOLD, { x: s.at(x), y: top + PLATE + 3 * BRICK + 0.52, z: s.at(z) }, 8, 6)));
  }
  s.walls(7, 3, 12, 8, 2, top + PLATE, (c, i) => stone(c + 21, i));
  const lid = top + PLATE + 2 * BRICK;
  // Four sides of slate, steeper and steeper.
  for (let k = 0; k < 6; k++) {
    const w = 7 - k * 1.08;
    const w1 = 7 - (k + 1) * 1.08;
    s.add(cyl((w1 * PITCH) / Math.SQRT2 + 0.012, (w * PITCH) / Math.SQRT2 + 0.03, 0.21, 4, k === 0 ? tc.main : slate(k, k), { x: s.at(9.5), y: lid + 0.105 + k * 0.21, z: s.at(5.5), ry: Math.PI / 4 }));
  }
  s.add(pennant(s.at(9.5), lid + 1.22, s.at(5.5), 0.62, tc, 1.4));
}

/** The farm: a windmill among its wheat. */
function farm(tc) {
  const s = new Site(2);
  s.plates(0, 0, 10, 5, C.green, 0, 5);
  s.plates(0, 5, 6, 5, '#7d4c28', 0, 5);
  s.plates(6, 5, 4, 5, (x) => (x < 9 ? C.sand : C.green), 0, 4);
  const y = PLATE;
  const [cx, cz] = [s.at(5.6), s.at(3)];
  s.drum(5.6, 3, 2.9, 2, y, walling);
  s.add(box(0.36, 0.44, 0.12, PLANKS[0], s.at(6.6), y + 0.22, cz + 0.55, { ry: 0.36 }), box(0.44, 0.07, 0.15, BEAM, s.at(6.6), y + 0.47, cz + 0.55, { ry: 0.36 }));
  const f = y + 2 * BRICK;
  // Eight sides of plaster between beams, narrowing upward.
  const H = 0.96;
  const [r0, r1] = [0.52, 0.4];
  for (let c = 0; c < 4; c++) s.add(cyl(r0 + ((r1 - r0) * (c + 1)) / 4, r0 + ((r1 - r0) * c) / 4, H / 4 - 0.006, 8, plaster(c, 1), { x: cx, y: f + ((c + 0.5) * H) / 4, z: cz, ry: Math.PI / 8 }));
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU + Math.PI / 8 - Math.PI / 8;
    s.add(bar(0.034, cx + Math.sin(a) * (r0 - 0.0), f, cz + Math.cos(a) * r0, cx + Math.sin(a) * r1, f + H, cz + Math.cos(a) * r1, BEAM, 6));
  }
  for (const [h, r] of [[0.02, r0 + 0.045], [H - 0.02, r1 + 0.045]]) s.add(cyl(r, r, 0.07, 8, BEAM, { x: cx, y: f + h, z: cz, ry: Math.PI / 8 }));
  s.add(pane(cx - 0.3, f + 0.4, cz + 0.31, 0.17, 0.22, BEAM, { ry: -Math.PI / 4 }));
  s.cone(5.6, 3, 2.75, 0.62, roofing(tc), f + H, 0.2);
  s.add(as('gold', sphere(0.05, GOLD, { x: cx, y: f + H + 0.64, z: cz }, 8, 6)));
  const hub = [cx, f + H * 0.95, cz + 0.66];
  s.add(bar(0.05, cx, hub[1], cz + 0.2, cx, hub[1], hub[2], BEAM, 8));
  // Wheat, and somebody to look after it.
  for (let j = 0; j < 5; j++) for (let i = 0; i < 6; i++) {
    if (i > 1 && i < 4 && j === 2) continue;
    const [x, z] = [s.at(i), s.at(5 + j)];
    const h = 0.22 + hash(i * 5 + j * 11) * 0.08;
    s.add(merge([[-0.05, -0.05], [0.05, -0.04], [0, 0.05]].flatMap(([a, b], q) => [cyl(0.02, 0.026, h, 4, '#c99a2a', { x: x + a, y: y + h / 2, z: z + b }), cyl(0.012, 0.052, 0.15, 5, q ? '#f7cf4a' : '#eebb30', { x: x + a, y: y + h + 0.03 * q, z: z + b })])));
  }
  const [mx, mz] = [s.at(2.5), s.at(7)];
  s.add(merge([cyl(0.025, 0.025, 0.62, 6, BEAM, { x: mx, y: y + 0.31, z: mz }), cyl(0.022, 0.022, 0.56, 6, BEAM, { x: mx, y: y + 0.42, z: mz, rz: Math.PI / 2 }), box(0.24, 0.26, 0.14, tc.main, mx, y + 0.38, mz, {}, 0.03), sphere(0.095, '#e6c98a', { x: mx, y: y + 0.6, z: mz }, 10, 7)]));
  // He has found himself a helmet, and it a crow.
  s.add(as('chrome', merge([sphere(0.115, C.steel, { x: mx, y: y + 0.63, z: mz }, 10, 6), box(0.02, 0.12, 0.03, C.steel, mx, y + 0.58, mz + 0.105)])), merge([sphere(0.05, NIGHT, { x: mx + 0.24, y: y + 0.49, z: mz, sz: 1.5 }, 8, 6), sphere(0.032, NIGHT, { x: mx + 0.24, y: y + 0.55, z: mz + 0.05 }, 8, 6), cyl(0.002, 0.014, 0.05, 5, C.orange, { x: mx + 0.24, y: y + 0.55, z: mz + 0.095, rx: Math.PI / 2 })]));
  // Sacks and pumpkins by the door.
  for (const [x, z, k] of [[8.4, 5.4, 1], [9.1, 6, 0.85]]) s.add(merge([sphere(0.13 * k, '#d9c08a', { x: s.at(x), y: y + 0.11 * k, z: s.at(z), sy: 1.15 }, 10, 7), cyl(0.07 * k, 0.03 * k, 0.06, 8, '#c9ac70', { x: s.at(x), y: y + 0.27 * k, z: s.at(z) })]));
  for (const [x, z, k] of [[8.9, 8.6, 1], [8, 9, 0.75]]) s.add(merge([sphere(0.13 * k, C.orange, { x: s.at(x), y: y + 0.09 * k, z: s.at(z), sy: 0.75 }, 10, 7), cyl(0.02, 0.026, 0.07, 5, C.green, { x: s.at(x), y: y + 0.2 * k, z: s.at(z) })]));
  const sails = [as('gold', cyl(0.07, 0.07, 0.1, 10, GOLD, { rx: Math.PI / 2 }))];
  for (let i = 0; i < 4; i++) {
    const g = [box(0.05, 1.0, 0.045, BEAM, 0, 0.5, 0)];
    for (let k = 0; k < 4; k++) g.push(box(0.25, 0.185, 0.026, k % 2 ? '#f1efe6' : tc.main, 0.135, 0.24 + k * 0.2, 0.012, { ry: 0.12 }));
    sails.push(turned(merge(g), { rz: (i * TAU) / 4 + 0.4 }));
  }
  return { ...s.done(2.35), movers: [{ name: 'spin', geometry: merge(sails), at: hub }] };
}

/** A sword, point down at the origin when it is not turned. */
const sword = (k = 1, t = {}, tc = null) => turned(merge([as('chrome', merge([box(0.055, 0.5, 0.018, '#e8edf2', 0, 0.31, 0, {}, 0.004), cyl(0.028, 0.002, 0.07, 4, '#e8edf2', { y: 0.03, sz: 0.4 })])), as('gold', box(0.2, 0.04, 0.05, GOLD, 0, 0.57, 0)), cyl(0.02, 0.02, 0.13, 6, tc ? tc.main : BEAM, { y: 0.65 }), as('gold', sphere(0.032, GOLD, { y: 0.73 }, 8, 6))]), { ...t, k });

const shield = (tc, r, t = {}) => turned(merge([cut([[-0.8, 0.9], [-0.8, -0.1], [0, -1.1], [0.8, -0.1], [0.8, 0.9]].reverse().map(([a, b]) => [a * r, b * r]).reverse(), 0.03, C.steel, {}), cut([[-0.66, 0.77], [-0.66, -0.06], [0, -0.92], [0.66, -0.06], [0.66, 0.77]].map(([a, b]) => [a * r, b * r]), 0.045, tc.main, {}), as('gold', crest(r * 0.36, 0.06, GOLD, { y: 0.06 * r }))]), t);

/** The Barracks: a hall of stone and timber, its watch tower, and the yard where they train. */
function barracks(tc) {
  const s = new Site(3);
  s.plates(0, 0, 15, 8, (x, z) => pick(['#8f959a', '#9ea4a8'], hash(x + z)), 0, 5);
  s.plates(0, 8, 15, 7, (x, z) => pick([C.sand, '#d3c08c'], hash(x * 3 + z)), 0, 5);
  const y = PLATE;
  s.walls(1, 1, 13, 7, 3, y, walling);
  gate(s, s.at(8), y, s.at(7) + 0.09, 0.54, 0.7);
  for (const x of [5.1, 10.9, 12.6]) s.add(slit(s.at(x), y + 1.7 * BRICK, s.at(7) + 0.11));
  const up = framed(s, 1, 1, 13, 7, 2, y + 3 * BRICK);
  for (const x of [5.4, 8, 10.6]) s.add(pane(s.at(x), y + 4.0 * BRICK, s.at(7) + 0.13, 0.24, 0.3, BEAM, {}, tc));
  s.gable(0, 1, 14, 7, up, roofing(tc, GABLE), tc.main, '#e3cfa0');
  s.block(11, 1, 2, 2, 6, DARK, up + 1.4 * BRICK);
  s.smoke.push([s.at(11.5), up + 3.6 * BRICK, s.at(1.5)]);
  // Crossed swords over the gate, on a shield.
  for (const k of [-1, 1]) s.add(sword(0.75, { x: s.at(8) + k * 0.2, y: y + 0.74, z: s.at(8) + 0.05, rz: k * 0.75 }, tc));
  s.add(shield(tc, 0.15, { x: s.at(8), y: y + 0.96, z: s.at(8) + 0.09 }));
  spire(s, 2, 7.6, 2.1, 8, y - 0.02, tc, { slits: [[0, 4], [0.7, 6], [-0.8, 2]], flag: 0.5, roof: 1.0, size: 1.1 });
  // The yard: a rack, a target, and the dummy.
  const [rx, rz] = [s.at(3.2), s.at(12.9)];
  s.add(merge([box(0.94, 0.05, 0.06, BEAM, rx, y + 0.36, rz), box(0.06, 0.4, 0.06, BEAM, rx - 0.45, y + 0.2, rz), box(0.06, 0.4, 0.06, BEAM, rx + 0.45, y + 0.2, rz)]));
  for (let i = 0; i < 3; i++) s.add(sword(0.8, { x: rx - 0.3 + i * 0.22, y: y + 0.02, z: rz + 0.12, rx: -0.2 }, tc));
  s.add(merge([cyl(0.018, 0.018, 0.85, 6, PLANKS[0], { x: rx + 0.34, y: y + 0.42, z: rz + 0.1, rx: -0.2 }), as('chrome', cyl(0.002, 0.045, 0.14, 4, C.steel, { x: rx + 0.34, y: y + 0.88, z: rz + 0.01, rx: -0.2 }))]));
  const [tx, tz] = [s.at(13), s.at(12.6)];
  const face = (r, h, c) => cyl(r, r, h, 18, c, { x: tx, y: y + 0.46, z: tz, rx: Math.PI / 2 - 0.35, ry: 0 });
  s.add(merge([bar(0.025, tx - 0.22, y, tz + 0.1, tx - 0.05, y + 0.7, tz - 0.08, BEAM, 6), bar(0.025, tx + 0.22, y, tz + 0.1, tx + 0.05, y + 0.7, tz - 0.08, BEAM, 6), bar(0.025, tx, y, tz - 0.36, tx, y + 0.7, tz - 0.08, BEAM, 6)]), face(0.29, 0.07, '#e6c98a'), face(0.22, 0.08, '#f1efe6'), face(0.15, 0.09, tc.main), face(0.06, 0.1, GOLD));
  s.add(merge([bar(0.012, tx + 0.05, y + 0.5, tz + 0.03, tx + 0.13, y + 0.68, tz + 0.34, PLANKS[2], 5), box(0.05, 0.05, 0.05, tc.main, tx + 0.13, y + 0.68, tz + 0.34)]));
  s.add(barrel(s.at(13.6), y, s.at(9.2)));
  // An arrow has gone through the bucket on its head.
  const dummy = merge([
    cyl(0.04, 0.05, 0.4, 8, BEAM, { y: 0.2 }),
    cyl(0.15, 0.17, 0.36, 12, '#e0b04a', { y: 0.5 }),
    cyl(0.176, 0.176, 0.05, 12, BEAM, { y: 0.42 }),
    cyl(0.04, 0.04, 0.82, 8, BEAM, { y: 0.58, rz: Math.PI / 2 }),
    sphere(0.13, '#e0b04a', { y: 0.78 }, 10, 8),
    as('chrome', cyl(0.115, 0.15, 0.2, 12, C.steel, { y: 0.86 })),
    bar(0.013, -0.3, 0.92, 0.02, 0.3, 0.84, 0.05, PLANKS[2], 5),
    box(0.07, 0.05, 0.05, '#f1efe6', -0.29, 0.92, 0.02),
    turned(shield(tc, 0.17, {}), { x: 0.36, y: 0.54, z: 0.08 }),
  ]);
  return { ...s.done(3.1), movers: [{ name: 'swing', geometry: dummy, at: [s.at(8.6), y, s.at(11.6)] }] };
}

/** A round saw blade facing +Z. */
function blade(r) {
  const n = 18;
  const p = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    p.push([Math.sin(a) * r, Math.cos(a) * r], [Math.sin(a + 0.3 / n * TAU) * r * 0.86, Math.cos(a + 0.3 / n * TAU) * r * 0.86]);
  }
  return merge([as('chrome', cut(p.reverse(), 0.03, '#dde3e8')), as('gold', cyl(r * 0.24, r * 0.24, 0.07, 12, GOLD, { rx: Math.PI / 2 })), ...[0, 1, 2, 3].map((i) => cyl(0.03, 0.03, 0.036, 8, IRON, { x: Math.sin((i / 4) * TAU) * r * 0.5, y: Math.cos((i / 4) * TAU) * r * 0.5, rx: Math.PI / 2 }))]);
}

/** The Lumber Mill: a great saw, driven by a wheel, and wood wherever one looks. */
function lumbermill(tc) {
  const s = new Site(3);
  s.plates(0, 0, 15, 15, (x, z) => pick(z < 7 ? ['#8a6a45', '#94734c'] : ['#c9a868', '#d3b578', C.sand], hash(x + z * 7)), 0, 5);
  const y = PLATE;
  s.walls(1, 0, 13, 5, 1, y, walling);
  const up = framed(s, 1, 0, 13, 5, 3, y + BRICK);
  door(s, s.at(3.2), y, s.at(5) + 0.13, 0.4, 0.68);
  for (const x of [6.3, 9.1]) s.add(pane(s.at(x), y + 2.5 * BRICK, s.at(5) + 0.13, 0.26, 0.32, BEAM, {}, tc));
  s.gable(0, 0, 14, 5, up, roofing(tc, GABLE), tc.main, '#e3cfa0');
  s.add(pennant(s.at(0.4), s.top - 0.03, s.at(2.5), 0.5, tc, 1.25));
  // The saw table.
  const [tx, tz] = [s.at(5), s.at(8.9)];
  const top = y + 0.4;
  for (const dx of [-0.95, 0, 0.95]) for (const dz of [-0.22, 0.22]) s.add(box(0.08, 0.36, 0.08, BEAM, tx + dx, y + 0.18, tz + dz));
  for (const dz of [-0.17, 0.17]) s.add(box(2.1, 0.06, 0.28, PLANKS[2], tx, top - 0.02, tz + dz));
  s.add(log(tx + 0.72, top + 0.16, tz, 0.95, 0.15));
  s.add(box(0.7, 0.05, 0.12, '#e6c98a', tx - 0.6, top + 0.035, tz + 0.12), box(0.7, 0.05, 0.12, '#dcb679', tx - 0.64, top + 0.035, tz - 0.13));
  for (let i = 0; i < 5; i++) s.add(cyl(0.02, 0.12 - i * 0.015, 0.07, 7, '#ecd49a', { x: tx + 0.05 + hash(i) * 0.3 - 0.15, y: y + 0.03, z: tz + 0.36 + hash(i * 3) * 0.2 }));
  // Logs in a pile; somebody small has moved into one.
  const [px, pz] = [s.at(11.6), s.at(11.2)];
  let q = 0;
  for (const [row, n] of [[0, 4], [1, 3], [2, 2]]) for (let i = 0; i < n; i++, q++) s.add(turned(log(0, 0, 0, 1.25, 0.128), { x: px + (i - (n - 1) / 2) * 0.262, y: y + 0.128 + row * 0.226, z: pz, ry: Math.PI / 2 }));
  const [lx, lz] = [px - 0.131, pz + 0.64];
  s.add(merge([box(0.075, 0.11, 0.02, tc.main, lx, y + 0.55, lz, {}, 0.004), sphere(0.01, GOLD, { x: lx + 0.022, y: y + 0.55, z: lz + 0.012 }, 5, 4), cyl(0.016, 0.016, 0.1, 6, DARK, { x: lx, y: y + 0.73, z: lz - 0.1 })]), as('glow', box(0.05, 0.05, 0.02, '#e09a2c', px + 0.131, y + 0.59, lz, {}, 0)));
  // Planks in a stack, an axe in a stump.
  for (let k = 0; k < 4; k++) for (let i = 0; i < 3; i++) s.add(k % 2 ? box(0.2, 0.06, 0.66, pick(['#e6c98a', '#dcb679', '#d1a666'], hash(k * 5 + i)), s.at(1.8) + (i - 1) * 0.215, y + 0.032 + k * 0.066, s.at(12.4)) : box(0.66, 0.06, 0.2, pick(['#e6c98a', '#dcb679', '#d1a666'], hash(k * 7 + i)), s.at(1.8), y + 0.032 + k * 0.066, s.at(12.4) + (i - 1) * 0.215));
  const [ax, az] = [s.at(6), s.at(12.9)];
  s.add(merge([cyl(0.16, 0.19, 0.2, 10, '#7a4526', { x: ax, y: y + 0.1, z: az }), cyl(0.135, 0.135, 0.02, 10, '#dcb679', { x: ax, y: y + 0.2, z: az })]), merge([bar(0.02, ax + 0.03, y + 0.27, az, ax + 0.34, y + 0.46, az + 0.05, PLANKS[0], 6), as('chrome', turned(cut([[-0.05, 0.05], [-0.09, -0.09], [0.09, -0.09], [0.05, 0.05]].reverse(), 0.04, C.steel), { x: ax, y: y + 0.27, z: az, rz: -0.5 }))]));
  // The wheel that drives it all.
  const wheel = [torus(0.44, 0.04, BEAM, {}), torus(0.44, 0.04, BEAM, { z: 0.16 }), cyl(0.07, 0.07, 0.26, 10, IRON, { z: 0.08, rx: Math.PI / 2 })];
  for (let i = 0; i < 8; i++) wheel.push(turned(merge([box(0.05, 0.44, 0.04, PLANKS[1], 0, 0.22, 0.08), box(0.05, 0.17, 0.24, PLANKS[2], 0, 0.45, 0.08)]), { rz: (i * TAU) / 8 }));
  return {
    ...s.done(2.6),
    movers: [
      { name: 'spin0', geometry: blade(0.4), at: [tx - 0.02, top + 0.06, tz] },
      { name: 'spin1', geometry: merge(wheel), at: [s.at(12.2), y + 0.66, s.at(6) + 0.1] },
    ],
  };
}

/** A cog wheel facing +Z. */
export function cog(r, h, teeth, color, hub = IRON) {
  const g = [cyl(r * 0.84, r * 0.84, h, 18, color, { rx: Math.PI / 2 }), cyl(r * 0.3, r * 0.3, h * 1.5, 10, hub, { rx: Math.PI / 2 })];
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU;
    g.push(rbox((r * TAU) / teeth / 2.1, r * 0.3, h * 0.94, color, { x: Math.sin(a) * r * 0.88, y: Math.cos(a) * r * 0.88, rz: -a }, 0.01));
  }
  for (let i = 0; i < 4; i++) g.push(cyl(r * 0.12, r * 0.12, h * 1.08, 8, NIGHT, { x: Math.sin((i / 4) * TAU + 0.78) * r * 0.56, y: Math.cos((i / 4) * TAU + 0.78) * r * 0.56, rx: Math.PI / 2 }));
  return merge(g);
}

/** The Blacksmith: a roaring forge, a hammer that never tires, and a sword nobody can pull out. */
function blacksmith(tc) {
  const s = new Site(3);
  s.plates(0, 0, 15, 15, (x, z) => pick(z < 8 ? ['#767c82', '#878d92'] : ['#9ea4a8', '#a9aeb0', '#8f959a'], hash(x * 5 + z)), 0, 5);
  const y = PLATE;
  s.walls(0, 0, 9, 7, 4, y, walling, (x, z, c) => z === 7 && x >= 2 && x <= 5 && c < 3);
  // The fire in its mouth.
  s.block(2, 6, 4, 1, 9, NIGHT, y, false);
  s.add(as('glow', merge([box(0.68, 0.14, 0.1, '#e0480a', s.at(3.5), y + 0.1, s.at(6) + 0.13), ...[-0.22, -0.05, 0.12, 0.25].map((d, i) => cyl(0.006, 0.085, 0.26 + 0.1 * (i % 2), 6, i % 2 ? '#ffc23c' : HOT, { x: s.at(3.5) + d, y: y + 0.26, z: s.at(6) + 0.14 }))])));
  for (const x of [1.5, 5.5]) s.block(x, 7.2, 1, 1, 9, DARK, y, false);
  s.add(box(1.06, 0.14, 0.24, DARKER, s.at(3.5), y + 9 * PLATE + 0.03, s.at(7.2)));
  s.gable(-1, 0, 10, 7, y + 4 * BRICK, roofing(tc, GABLE), tc.main, '#c6c8c5');
  s.add(pane(s.at(7.8), y + 0.6, s.at(7) + 0.08, 0.26, 0.32, BEAM, {}, tc));
  // The chimney stands beside it.
  for (let c = 0; c < 9; c++) s.drum(12, 3, 1.75, 1, y + c * BRICK, (k, i) => (c === 6 ? tc.main : pick(['#767c82', '#5a6067', '#878d92'], hash(c * 9 + i))));
  s.drum(12, 3, 2.1, 1, y + 9 * BRICK, DARKER);
  s.add(as('glow', cyl(0.27, 0.27, 0.05, 16, '#ff6a14', { x: s.at(12), y: y + 10 * BRICK, z: s.at(3) })));
  s.smoke.push([s.at(12), y + 10.4 * BRICK, s.at(3)]);
  // The anvil on its block.
  const [ax, az] = [s.at(6.4), s.at(11.2)];
  s.drum(6.4, 11.2, 2.1, 1, y, PLANKS[1]);
  s.add(torus(0.43, 0.026, IRON, { x: ax, y: y + 0.13, z: az, rx: Math.PI / 2 }));
  const a0 = y + BRICK;
  s.add(as('chrome', merge([box(0.62, 0.12, 0.42, '#59616c', ax, a0 + 0.06, az, {}, 0.02), box(0.36, 0.16, 0.26, '#59616c', ax, a0 + 0.19, az, {}, 0.02), box(0.78, 0.17, 0.4, '#59616c', ax + 0.03, a0 + 0.35, az, {}, 0.03), cyl(0.02, 0.15, 0.42, 12, '#59616c', { x: ax - 0.55, y: a0 + 0.37, z: az, rz: Math.PI / 2 })])));
  s.add(as('glow', box(0.4, 0.04, 0.085, HOT, ax + 0.06, a0 + 0.455, az)));
  // The other one: a stone with a sword in it, a rope around it, and the marks of many boots.
  const [wx, wz] = [s.at(1.8), s.at(12.2)];
  s.add(turned(merge([rbox(0.52, 0.26, 0.42, '#8f959a', { y: 0.13 }, 0.05), rbox(0.36, 0.14, 0.3, '#9ea4a8', { y: 0.32 }, 0.04)]), { x: wx, y, z: wz, ry: 0.3 }), sword(1.05, { x: wx, y: y + 0.2, z: wz, rz: 0.12 }));
  s.add(torus(0.07, 0.018, '#d9b878', { x: wx + 0.08, y: y + 0.93, z: wz, rx: Math.PI / 2 }), bar(0.013, wx + 0.14, y + 0.92, wz, wx + 0.42, y + 0.02, wz + 0.38, '#d9b878', 5));
  // Finished things, and water to cool them in.
  s.block(11.2, 11.4, 3, 3, 3, PLANKS[0], y, false);
  s.add(as('chrome', merge([sphere(0.17, C.steel, { x: s.at(12.2), y: y + 0.38, z: s.at(12.4), sy: 1 }, 12, 8), cyl(0.18, 0.18, 0.09, 12, C.steel, { x: s.at(12.2), y: y + 0.34, z: s.at(12.4) })])), merge([box(0.2, 0.045, 0.02, NIGHT, s.at(12.2), y + 0.37, s.at(12.4) + 0.175), cyl(0.045, 0.025, 0.18, 8, tc.main, { x: s.at(12.2), y: y + 0.6, z: s.at(12.4) - 0.03, rx: -0.3 })]));
  s.add(shield(tc, 0.19, { x: s.at(12.2), y: y + 0.2, z: s.at(13) + 0.24, rx: -0.3 }));
  s.add(barrel(s.at(13.6), y, s.at(9.4), 0.15, 0.3, PLANKS[0], WATER2));
  // The hammer turns about the foot of its handle, which stands on a post.
  s.add(merge([box(0.12, 0.62, 0.12, BEAM, s.at(10.4), y + 0.31, az), cyl(0.05, 0.05, 0.2, 10, IRON, { x: s.at(10.4), y: y + 0.6, z: az, rx: Math.PI / 2 })]));
  const head = -0.86;
  const hammer = merge([cyl(0.04, 0.045, 0.94, 8, PLANKS[2], { x: -0.44, rz: Math.PI / 2 }), as('chrome', box(0.26, 0.4, 0.28, '#7b8591', head, 0, 0, {}, 0.03)), box(0.27, 0.1, 0.29, tc.main, head, 0.02, 0), as('gold', box(0.28, 0.03, 0.3, GOLD, head, 0.09, 0)), as('gold', box(0.28, 0.03, 0.3, GOLD, head, -0.05, 0))]);
  return {
    ...s.done(2.75),
    places: { forge: [ax + 0.05, a0 + 0.5, az] },
    movers: [
      { name: 'beat', geometry: hammer, at: [s.at(10.4), y + 0.66, az] },
      { name: 'spin1', geometry: as('gold', cog(0.36, 0.09, 10, '#d99a2a', '#59616c')), at: [s.at(8.6), y + 4.6 * BRICK, s.at(8) + 0.12] },
      { name: 'spin2', geometry: as('chrome', cog(0.25, 0.09, 8, '#aab2ba', IRON)), at: [s.at(11.3), y + 5.35 * BRICK, s.at(8) + 0.12] },
    ],
  };
}

/** The Guard Tower. Whoever is on watch has time to fish. */
function guardTower(tc) {
  const s = new Site(2);
  s.plates(0, 0, 10, 10, (x, z) => (x + z ? C.green : '#4aa64a'), 0, 5);
  const y = PLATE;
  s.drum(4.5, 4.5, 3.9, 1, y, (c, i) => (i % 2 ? DARK : '#878d92'));
  const foot = y + BRICK;
  s.drum(4.5, 4.5, 3.2, 7, foot, (c, i) => stone(c + 2, i));
  for (let i = 0; i < 4; i++) s.add(turned(slope(1, 2, i % 2 ? DARK : '#8f959a', 0, 0, 0, 0, { studs: false }), { x: Math.sin(i * 1.57 + 0.78) * 0.7, y: foot, z: Math.cos(i * 1.57 + 0.78) * 0.7, ry: i * 1.57 + 0.78 }));
  door(s, 0, y + 0.1, s.at(4.5) + 0.66, 0.36, 0.56);
  s.add(slit(-0.62, foot + 3.4 * BRICK, 0.14, { ry: -1.35 }), slit(0.62, foot + 3.4 * BRICK, 0.14, { ry: 1.35 }));
  s.add(banner(0, foot + 6.7 * BRICK, 0.665, 0.36, 0.78, tc));
  const deck = foot + 7 * BRICK;
  for (let i = 0; i < 12; i++) s.add(turned(rbox(0.1, 0.17, 0.16, i % 2 ? DARK : '#8f959a'), { x: Math.sin(((i + 0.5) / 12) * TAU) * 0.69, y: deck - 0.08, z: Math.cos(((i + 0.5) / 12) * TAU) * 0.69, ry: ((i + 0.5) / 12) * TAU }));
  s.drum(4.5, 4.5, 4.2, 1, deck, (c, i) => stone(c + 11, i));
  crown(s, 4.5, 4.5, 4.2 * PITCH, deck + BRICK, 9, stone, 0.5);
  const top = deck + BRICK;
  // A roof on posts, so that one sees who is up there.
  for (let i = 0; i < 6; i++) s.add(cyl(0.045, 0.05, 0.62, 8, BEAM, { x: Math.sin((i / 6) * TAU + 0.52) * 0.46, y: top + 0.31, z: Math.cos((i / 6) * TAU + 0.52) * 0.46 }));
  s.drum(4.5, 4.5, 1.6, 1, top, PLANKS[1]);
  s.cone(4.5, 4.5, 3.1, 1.05, roofing(tc), top + 0.6, 0.12);
  s.add(pennant(0, top + 1.6, 0, 0.5, tc, 1.15));
  const fx = 0.72;
  s.add(merge([bar(0.014, 0.42, top + 0.1, 0.42, fx + 0.42, top + 0.42, 0.72, PLANKS[2], 5), bar(0.004, fx + 0.42, top + 0.42, 0.72, fx + 0.42, foot + 0.4, 0.72, '#f1efe6', 4)]));
  s.add(merge([box(0.1, 0.17, 0.1, BEAM, fx + 0.42, foot + 0.32, 0.72, {}, 0.02), box(0.1, 0.08, 0.2, BEAM, fx + 0.42, foot + 0.25, 0.77, {}, 0.02), box(0.11, 0.025, 0.21, NIGHT, fx + 0.42, foot + 0.2, 0.77)]));
  return { ...s.done(3.75), places: { fires: [[0, 2.4, 0.5], [0.4, 2.3, 0.2], [-0.3, 1.4, 0.6]], torches: [[-0.36, y + 0.86, 0.72]] } };
}

/** A heavy gun on a turntable. It points to +Z. */
function gun(tc, floor) {
  const pitch = 0.32;
  const along = (d, up = 0) => ({ y: 0.4 + Math.sin(pitch) * d + Math.cos(pitch) * up, z: -0.1 + Math.cos(pitch) * d - Math.sin(pitch) * up, rx: Math.PI / 2 - pitch });
  const g = [cyl(0.5, 0.52, PLATE, 22, DARK, { y: PLATE / 2 }), cyl(0.44, 0.44, 0.03, 22, IRON, { y: PLATE + 0.015 })];
  for (const x of [-0.25, 0.25]) {
    g.push(brick(1, 4, 3, PLANKS[1], x, PLATE, -0.1, { studs: false }), slope(1, 2, PLANKS[0], x, PLATE + BRICK, -0.02, 0, { studs: false }));
    g.push(box(0.03, 0.05, 0.7, IRON, x * 1.42, PLATE + 0.2, -0.1), cyl(0.07, 0.07, 0.05, 10, IRON, { x: x * 1.45, y: 0.4, z: -0.1, rz: Math.PI / 2 }));
  }
  const dark = '#59616c';
  g.push(as('chrome', merge([cyl(0.17, 0.215, 0.72, 16, dark, along(-0.02)), cyl(0.15, 0.17, 0.5, 16, dark, along(0.56)), cyl(0.2, 0.16, 0.14, 16, dark, along(0.84)), sphere(0.2, dark, along(-0.38), 14, 9), sphere(0.075, dark, along(-0.6), 10, 7)])));
  g.push(cyl(0.128, 0.128, 0.02, 14, NIGHT, along(0.913)), cyl(0.222, 0.222, 0.13, 16, tc.main, along(-0.1)));
  g.push(as('gold', merge([cyl(0.226, 0.226, 0.035, 16, GOLD, along(-0.19)), cyl(0.222, 0.222, 0.035, 16, GOLD, along(-0.01)), cyl(0.19, 0.19, 0.04, 16, GOLD, along(0.36))])));
  g.push(bar(0.012, 0, along(-0.3, 0.19).y, along(-0.3, 0.19).z, 0.03, along(-0.36, 0.33).y, along(-0.36, 0.33).z, '#f1efe6', 5));
  const m = along(1);
  return { geometry: merge(g), at: [0, floor, 0], muzzle: [floor + m.y, m.z] };
}

function cannonTower(tc) {
  const s = new Site(2);
  s.plates(0, 0, 10, 10, C.green, 0, 5);
  const y = PLATE;
  s.drum(4.5, 4.5, 4.4, 1, y, (c, i) => (i % 2 ? DARK : '#878d92'));
  s.drum(4.5, 4.5, 3.9, 5, y + BRICK, (c, i) => stone(c + 4, i));
  door(s, 0, y + 0.1, 0.8, 0.38, 0.56);
  for (const a of [-1.0, 1.0]) s.add(banner(Math.sin(a) * 0.8, y + 5.7 * BRICK, Math.cos(a) * 0.8, 0.3, 0.7, tc, { ry: a }));
  s.add(slit(0, y + 4.6 * BRICK, 0.79));
  const deck = y + 6 * BRICK;
  for (let i = 0; i < 14; i++) s.add(turned(rbox(0.1, 0.17, 0.16, i % 2 ? DARK : '#8f959a'), { x: Math.sin((i / 14) * TAU) * 0.82, y: deck - 0.08, z: Math.cos((i / 14) * TAU) * 0.82, ry: (i / 14) * TAU }));
  s.drum(4.5, 4.5, 4.75, 1, deck, (c, i) => stone(c + 13, i));
  crown(s, 4.5, 4.5, 4.75 * PITCH, deck + BRICK, 10, (c, i) => (i % 2 ? tc.main : '#c6c8c5'), 0.5);
  s.add(pennant(s.at(0.4), y, s.at(0.4), 2.6, tc, 1.1));
  balls(s, 8, 8.4, y);
  return { ...s.done(2.6), gun: gun(tc, deck + BRICK) };
}

/** A cannon behind a square wall. */
function cannon(tc) {
  const s = new Site(2);
  s.plates(0, 0, 10, 10, (x, z) => pick([C.sand, '#d3c08c'], hash(x + z)), 0, 5);
  const y = PLATE;
  s.walls(1, 1, 8, 8, 2, y, walling);
  const deck = y + 2 * BRICK;
  s.plates(1, 1, 8, 8, '#8f959a', deck, 4, false);
  for (const k of [1, 4, 7]) for (const e of [1, 8]) {
    if (k === 4) s.block(e, k, 1, 2, 3, stone(e, k), deck + PLATE);
    else s.block(k, e, 2, 1, 2, stone(k, e), deck + PLATE, false).block(k, e, 2, 1, 1, tc.main, deck + PLATE * 3);
  }
  s.add(shield(tc, 0.2, { x: 0, y: y + 0.27, z: s.at(8) + 0.13 }));
  balls(s, -0.2, 8.8, y);
  s.add(crate(s.at(9), y, s.at(9), 0.3, { ry: 0.3 }));
  s.add(pennant(s.at(0.2), y, s.at(0.2), 1.4, tc, 1));
  return { ...s.done(1.35), gun: gun(tc, deck + PLATE) };
}

/** Piles and a planked deck; returns its top. */
function pier(s) {
  const n = s.N - 1;
  for (const x of [0.4, n / 2, n - 0.4]) for (const z of [0.4, n / 2, n - 0.4]) s.add(cyl(0.1, 0.1, 0.5, 10, BEAM, { x: s.at(x), y: -0.17, z: s.at(z) }));
  for (let z = 0; z <= n; z++) {
    const saw = 4 + Math.floor(hash(z * 7) * 6);
    for (const [x, len] of [[0, saw], [saw, s.N - saw]]) s.add(box(len * PITCH - 0.01, PLATE - 0.004, PITCH - 0.014, pick(PLANKS, hash(z * 13 + x)), s.at(x + (len - 1) / 2), 0.07 + PLATE / 2, s.at(z)));
  }
  return 0.07 + PLATE;
}

/** The Shipyard: a boathouse, a ship on the stocks, and a crane. The ship has been mended before it ever sailed. */
function shipyard(tc) {
  const s = new Site(3);
  const y = pier(s);
  s.walls(0, 0, 6, 6, 1, y, walling, (x, z) => z === 6 && x >= 2 && x <= 4);
  const up = framed(s, 0, 0, 6, 6, 3, y + BRICK, (x, z, c) => z === 6 && x >= 2 && x <= 4 && c < 2);
  s.add(box(0.6, 0.7, 0.08, NIGHT, s.at(3), y + 0.36, s.at(6) + 0.03), box(0.29, 0.68, 0.05, PLANKS[2], s.at(1.3), y + 0.35, s.at(6) + 0.19, { ry: -0.45 }), box(0.29, 0.68, 0.05, PLANKS[2], s.at(4.7), y + 0.35, s.at(6) + 0.19, { ry: 0.45 }));
  s.gable(-1, -1, 7, 7, up, roofing(tc, GABLE), tc.main, '#e3cfa0', true);
  s.add(as('gold', merge([torus(0.13, 0.026, GOLD, { x: s.at(3), y: up + 0.16, z: s.at(7) + 0.13, rz: Math.PI + 0.35 }, Math.PI - 0.7), box(0.035, 0.32, 0.035, GOLD, s.at(3), up + 0.2, s.at(7) + 0.13), box(0.17, 0.03, 0.035, GOLD, s.at(3), up + 0.29, s.at(7) + 0.13)])));
  s.add(pennant(s.at(3), s.top - 0.03, s.at(0), 0.55, tc, 1.25));
  // The ship: keel, ribs, and planks on half of it.
  const [hx, hz] = [s.at(10.8), s.at(7.4)];
  const k0 = y + 0.2;
  for (const dz of [-0.7, 0, 0.7]) s.add(box(0.6, 0.18, 0.12, BEAM, hx, y + 0.09, hz + dz));
  s.add(box(0.09, 0.1, 2.0, PLANKS[1], hx, k0 + 0.04, hz), bar(0.05, hx, k0 + 0.02, hz + 0.98, hx, k0 + 0.82, hz + 1.22, PLANKS[1], 8), bar(0.05, hx, k0 + 0.02, hz - 0.98, hx, k0 + 0.7, hz - 1.08, PLANKS[1], 8));
  const wide = (t) => 0.5 * Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.6)) + 0.03;
  for (let i = 0; i < 7; i++) {
    const t = (i - 3) / 3.5;
    const w = wide(t);
    const ribs = [];
    for (const k of [-1, 1]) ribs.push(bar(0.032, hx, k0 + 0.08, hz + t, hx + k * w * 0.8, k0 + 0.2, hz + t, PLANKS[2], 6), bar(0.032, hx + k * w * 0.8, k0 + 0.2, hz + t, hx + k * w, k0 + 0.62, hz + t, PLANKS[2], 6));
    s.add(merge(ribs));
  }
  // Rows of planks: all on the far side, two low ones on this side.
  for (const [k, rows] of [[1, 3], [-1, 2]]) for (let j = 0; j < rows; j++) for (let i = 0; i < 4; i++) {
    const [t0, t1] = [-0.98 + i * 0.49, -0.98 + (i + 1) * 0.49];
    const [w0, w1] = [wide(t0) + 0.03, wide(t1) + 0.03];
    const len = Math.hypot(t1 - t0, w1 - w0);
    s.add(box(0.035, 0.145, len - 0.008, j === 2 ? tc.main : pick(PLANKS, hash(i + j * 5)), hx + (k * (w0 + w1)) / 2, k0 + 0.3 + j * 0.15, hz + (t0 + t1) / 2, { ry: k * Math.atan2(w1 - w0, t1 - t0) }));
  }
  s.add(turned(merge([rbox(0.22, 0.06, 0.02, '#f1e2bb', { rz: 0.7 }), rbox(0.22, 0.06, 0.024, '#f1e2bb', { rz: -0.7 })]), { x: hx - 0.56, y: k0 + 0.38, z: hz + 0.12, ry: -Math.PI / 2 }));
  // The crane.
  const [cx, cz] = [s.at(7.6), s.at(1.4)];
  s.add(box(0.36, 0.1, 0.36, DARK, cx, y + 0.05, cz), box(0.14, 2.0, 0.14, BEAM, cx, y + 1.05, cz), bar(0.055, cx - 0.2, y + 1.98, cz - 0.15, cx + 0.98, y + 2.12, cz + 0.85, BEAM, 8), bar(0.035, cx, y + 1.3, cz, cx + 0.52, y + 2.03, cz + 0.45, PLANKS[1], 7), box(0.24, 0.24, 0.24, DARKER, cx - 0.2, y + 1.9, cz - 0.15));
  s.add(as('chrome', cyl(0.07, 0.07, 0.05, 12, C.steel, { x: cx + 0.95, y: y + 2.06, z: cz + 0.83, rx: Math.PI / 2 })));
  const load = merge([bar(0.01, 0, 0, 0, 0, -0.62, 0, '#d9b878', 5), as('chrome', torus(0.05, 0.014, C.steel, { y: -0.66 })), ...[-0.32, 0.32].map((d) => bar(0.007, 0, -0.68, 0, d, -0.86, 0, '#d9b878', 4)), box(0.86, 0.06, 0.2, PLANKS[2], 0, -0.89, 0), box(0.86, 0.06, 0.2, '#d1a666', 0, -0.955, 0)]);
  // Posts to tie up to, rope and casks.
  for (const [x, z] of [[0.2, 14], [14, 14], [7, 14]]) s.add(merge([cyl(0.085, 0.085, 0.3, 10, '#d8d7cf', { x: s.at(x), y: y + 0.15, z: s.at(z) }), cyl(0.09, 0.09, 0.08, 10, tc.main, { x: s.at(x), y: y + 0.2, z: s.at(z) })]));
  s.add(merge([0, 1, 2].map((i) => torus(0.17 - i * 0.012, 0.035, '#d9b878', { x: s.at(4.6), y: y + 0.035 + i * 0.06, z: s.at(12.2), rx: Math.PI / 2 }))));
  s.add(barrel(s.at(0.8), y, s.at(10.2)), barrel(s.at(2.1), y, s.at(10)), crate(s.at(1.4), y, s.at(12), 0.32, { ry: 0.25 }));
  return { ...s.done(2.5), movers: [{ name: 'swing', geometry: load, at: [cx + 0.95, y + 2.02, cz + 0.83] }] };
}

/** The Foundry: iron runs from the furnace into its molds. Lunch is on the hot plate. */
function foundry(tc) {
  const s = new Site(3);
  s.plates(0, 0, 15, 15, (x, z) => pick(z < 9 ? ['#5a6067', '#676d74'] : ['#8f959a', '#878d92'], hash(x + z * 3)), 0, 5);
  const y = PLATE;
  const sooty = (c, i) => pick(['#6b5a4c', '#7a6654', '#5c4d42', '#86705c'], hash(c * 13 + i * 7));
  s.walls(0, 1, 9, 8, 5, y, (c, i) => (c === 0 ? DARKER : sooty(c, i)), (x, z, c) => z === 8 && x >= 1 && x <= 3 && c < 2);
  for (const x of [5.4, 7.6]) s.add(pane(s.at(x), y + 2.6 * BRICK, s.at(8) + 0.08, 0.3, 0.62, DARKER));
  s.add(box(0.64, 0.07, 0.12, '#8f959a', s.at(2), y + 2.1 * BRICK, s.at(8) + 0.06));
  // A saw-tooth roof with windows.
  const r0 = y + 5 * BRICK;
  s.plates(0, 1, 10, 8, DARK, r0, 5, false);
  for (let k = 0; k < 2; k++) for (let i = 0; i < 10; i += 5) {
    const [x, z] = [s.at(i + 2), s.at(1 + k * 4)];
    s.add(brick(5, 1, 6, DARKER, x, r0 + PLATE, s.at(4 + k * 4), { studs: false }), as('glow', box(0.86, 0.24, 0.05, '#b9741a', x, r0 + PLATE + 0.26, s.at(4 + k * 4) + 0.09)));
    s.add(brick(5, 2, 3, slate(k, i), x, r0 + PLATE, z + 0.5, { studs: false }), slope(5, 2, i || k ? slate(k + 2, i) : slate(1, 1), x, r0 + PLATE, z + 0.1, Math.PI, { studs: false }), slope(5, 2, tc.main, x, r0 + PLATE + BRICK, z + 0.5, Math.PI, { studs: false }));
  }
  // Two chimneys.
  for (const [x, z, n] of [[12.4, 2.2, 10], [12.4, 5.8, 8]]) {
    s.drum(x, z, 1.45, n, y, (c, i) => (c === n - 2 ? tc.main : sooty(c, i)));
    s.drum(x, z, 1.8, 1, y + n * BRICK, DARKER);
    s.add(as('glow', cyl(0.2, 0.2, 0.03, 14, '#ff5a10', { x: s.at(x), y: y + (n + 1) * BRICK, z: s.at(z) })));
    s.smoke.push([s.at(x), y + (n + 1.3) * BRICK, s.at(z)]);
  }
  // The stream of iron, from the furnace's mouth into three molds.
  const [mx, mz] = [s.at(2), s.at(11.6)];
  for (const k of [-1, 1]) s.add(box(0.1, 0.16, 0.5, DARKER, mx + k * 0.17, y + 0.2, s.at(9) + 0.12));
  for (let i = 0; i < 3; i++) s.add(box(0.98, 0.13, 0.27, DARKER, mx + 0.1, y + 0.065, mz + i * 0.29));
  s.add(as('glow', merge([box(0.24, 0.05, 0.62, '#ff6a14', mx, y + 0.22, s.at(9) + 0.06), box(0.24, 0.3, 0.05, '#ff6a14', mx, y + 0.1, s.at(10) + 0.21), ...[0, 1, 2].map((i) => box(0.78, 0.04, 0.13, i ? HOT : '#ffb52e', mx + 0.1, y + 0.13, mz + i * 0.29)), box(0.07, 0.04, 0.66, HOT, mx - 0.24, y + 0.125, mz + 0.28), box(0.5, 0.46, 0.05, '#c23c08', mx, y + 0.24, s.at(8) - 0.08)])));
  // The barrels that have come out of them.
  const tube = (x, yy, z) => as('chrome', merge([cyl(0.075, 0.105, 0.95, 12, '#59616c', { x, y: yy, z, rz: -Math.PI / 2 }), cyl(0.098, 0.098, 0.07, 12, '#59616c', { x: x + 0.44, y: yy, z, rz: -Math.PI / 2 }), sphere(0.1, '#59616c', { x: x - 0.47, y: yy, z }, 10, 7)]));
  const [bx, bz] = [s.at(11.4), s.at(12.2)];
  for (const dx of [-0.3, 0.3]) s.add(box(0.08, 0.08, 0.72, BEAM, bx + dx, y + 0.04, bz));
  s.add(tube(bx, y + 0.18, bz - 0.22), tube(bx, y + 0.18, bz), tube(bx, y + 0.18, bz + 0.22), tube(bx, y + 0.36, bz - 0.11), tube(bx, y + 0.36, bz + 0.11));
  // A plate that is always hot, and an egg.
  const [ex, ez] = [s.at(6.9), s.at(12.4)];
  s.add(box(0.44, 0.16, 0.36, DARKER, ex, y + 0.08, ez), as('glow', box(0.36, 0.02, 0.28, '#a02c08', ex, y + 0.165, ez)), merge([cyl(0.12, 0.12, 0.02, 9, '#ffffff', { x: ex, y: y + 0.185, z: ez, sx: 1.15 }), sphere(0.048, '#ffb400', { x: ex + 0.02, y: y + 0.195, z: ez, sy: 0.7 }, 8, 6)]));
  s.add(pennant(s.at(14), y, s.at(9), 1.5, tc, 1.1));
  return {
    ...s.done(3.0),
    movers: [
      { name: 'spin1', geometry: as('gold', cog(0.42, 0.1, 11, '#d99a2a', '#59616c')), at: [s.at(9.9), y + 2.5 * BRICK, s.at(8) + 0.17] },
      { name: 'spin2', geometry: as('chrome', cog(0.28, 0.1, 8, '#aab2ba', IRON)), at: [s.at(12.6), y + 3.6 * BRICK, s.at(8) + 0.17] },
    ],
  };
}

/** A golden eagle with its wings half open, looking to +Z. */
function eagle(k, t) {
  const g = [sphere(0.12, GOLD, { y: 0.16, sy: 1.4, rx: 0.2 }, 10, 8), sphere(0.075, GOLD, { y: 0.38, z: 0.05 }, 10, 7), cyl(0.002, 0.03, 0.09, 6, GOLD, { y: 0.37, z: 0.14, rx: Math.PI / 2 + 0.4 }), box(0.12, 0.03, 0.2, GOLD, 0, 0.04, -0.12, { rx: 0.5 })];
  for (const e of [-1, 1]) for (let i = 0; i < 4; i++) g.push(box(0.09, 0.42 - i * 0.05, 0.03, GOLD, e * (0.13 + i * 0.075), 0.28 + i * 0.045, -0.04 - i * 0.012, { rz: -e * (0.3 + i * 0.13) }));
  return turned(as('gold', merge(g)), { ...t, k });
}

/** The Eagle Loft: a crag, a tower on it, and a deck for landing. One egg sits in a helmet. */
function eagleLoft(tc) {
  const s = new Site(3);
  s.plates(0, 0, 15, 15, (x, z) => pick([C.green, '#4aa64a', C.brightGreen], hash(x + z * 5)), 0, 5);
  const y = PLATE;
  // Rock, higher towards the middle.
  for (let x = 1; x < 14; x += 2) for (let z = 1; z < 14; z += 2) {
    const d = Math.hypot(x + 0.5 - 7, z + 0.5 - 6.6);
    const h = Math.round(4.3 - d * 0.52 + hash(x * 7 + z * 3) * 1.4);
    if (h < 1) continue;
    for (let c = 0; c < h; c++) s.block(x, z, 2, 2, 3, pick(['#767c82', '#878d92', '#5a6067', '#9ea4a8'], hash(x + z * 13 + c * 5)), y + c * BRICK, c === h - 1);
    if (h < 3 && hash(x * 3 + z) < 0.45) s.block(x, z, 2, 2, 1, C.green, y + h * BRICK);
  }
  s.drum(7, 6.6, 2.7, 5, y + BRICK, (c, i) => stone(c + 1, i));
  s.add(slit(0.1, y + 3.4 * BRICK, s.at(6.6) + 0.54));
  const deck = y + 6 * BRICK;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + 0.39;
    s.add(bar(0.05, Math.sin(a) * 0.5, deck - 0.5, s.at(6.6) + Math.cos(a) * 0.5, Math.sin(a) * 1.14, deck, s.at(6.6) + Math.cos(a) * 1.14, BEAM, 7));
  }
  s.drum(7, 6.6, 6.1, 1, deck - 0.1, (c, i) => (i % 3 ? PLANKS[i % 2] : tc.main));
  const top = deck - 0.1 + BRICK;
  const R = 6.1 * PITCH;
  // Planks, and a sign to land on.
  for (let i = 0; i < 9; i++) {
    const z = (i - 4) * 0.254;
    s.add(box(2 * Math.sqrt(1.14 * 1.14 - z * z) - 0.06, 0.04, 0.246, pick(PLANKS, hash(i * 3)), 0, top + 0.005, s.at(6.6) + z));
  }
  const [lx, lz] = [0.3, s.at(6.6) + 0.5];
  s.add(cyl(0.56, 0.56, 0.03, 26, '#f1efe6', { x: lx, y: top + 0.03, z: lz }), cyl(0.47, 0.47, 0.036, 26, tc.main, { x: lx, y: top + 0.032, z: lz }), as('gold', turned(crest(0.24, 0.02, GOLD), { x: lx, y: top + 0.058, z: lz, rx: -Math.PI / 2 })));
  // The keeper's turret, with an eagle on top.
  const [hx, hz] = [4.4, 4.0];
  s.drum(hx, hz, 1.9, 3, top + 0.02, (c, i) => stone(c + 7, i));
  s.add(pane(s.at(hx) + 0.2, top + 0.5, s.at(hz) + 0.33, 0.17, 0.26, BEAM, { ry: 0.55 }));
  s.cone(hx, hz, 2.45, 0.72, roofing(tc), top + 3 * BRICK + 0.02, 0.5);
  s.add(eagle(1.15, { x: s.at(hx), y: top + 3 * BRICK + 0.72, z: s.at(hz), ry: 0.3 }));
  // The nest.
  const [nx, nz] = [0.6, s.at(6.6) - 0.5];
  const twigs = [];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU * 2;
    twigs.push(cyl(0.022, 0.018, 0.42, 5, pick(['#a9713d', '#7a4526', '#c99a58'], hash(i)), { x: nx + Math.sin(a) * 0.36, y: top + 0.07 + (i % 4) * 0.045, z: nz + Math.cos(a) * 0.36, ry: a + 0.35 * (i % 2 ? 1 : -1), rz: Math.PI / 2 + (hash(i) - 0.5) * 0.5 }));
  }
  s.add(cyl(0.34, 0.3, 0.06, 14, '#c99a58', { x: nx, y: top + 0.05, z: nz }), merge(twigs));
  const egg = (x, z, c, k = 1) => sphere(0.12 * k, c, { x: nx + x, y: top + 0.2, z: nz + z, sy: 1.3 }, 10, 8);
  s.add(egg(-0.12, 0.02, '#f3ead2'), egg(0.1, -0.13, '#e5d6b0'));
  s.add(merge([as('chrome', merge([sphere(0.13, C.steel, { x: nx + 0.12, y: top + 0.2, z: nz + 0.12, rx: Math.PI }, 10, 6), cyl(0.135, 0.13, 0.04, 12, C.steel, { x: nx + 0.12, y: top + 0.22, z: nz + 0.12 })])), sphere(0.11, '#f3ead2', { x: nx + 0.12, y: top + 0.28, z: nz + 0.12, sy: 1.3 }, 10, 8)]));
  for (const a of [-0.45, -0.95, 1.35, 1.9, 2.5, 3.1, -1.6, -2.4]) s.add(merge([cyl(0.03, 0.035, 0.26, 7, BEAM, { x: Math.sin(a) * (R - 0.07), y: top + 0.13, z: s.at(6.6) + Math.cos(a) * (R - 0.07) }), sphere(0.045, tc.main, { x: Math.sin(a) * (R - 0.07), y: top + 0.28, z: s.at(6.6) + Math.cos(a) * (R - 0.07) }, 8, 6)]));
  s.add(pennant(s.at(6.6) - 1.0, top, s.at(6.6) + 0.55, 0.9, tc, 1.2));
  s.add(banner(0.42, deck + 0.08, s.at(6.6) + 1.3, 0.34, 0.8, tc, { ry: 0.32 }));
  return s.done(3.1);
}

/** The Oil Platform: a derrick, a nodding pump, and a place in the sun. */
function oilPlatform(tc) {
  const s = new Site(3);
  for (const [x, z] of [[1.2, 1.2], [12.8, 1.2], [1.2, 12.8], [12.8, 12.8]]) s.add(merge([cyl(0.15, 0.17, 0.9, 12, DARKER, { x: s.at(x), y: -0.2, z: s.at(z) }), cyl(0.21, 0.21, 0.08, 12, C.yellow, { x: s.at(x), y: 0.16, z: s.at(z) })]));
  const f = 0.24;
  s.plates(0, 0, 15, 15, (x, z) => (x === 5 && z === 5 ? '#676d74' : (x + z) % 10 ? '#878d92' : '#767c82'), f, 5);
  const y = f + PLATE;
  // A railing striped yellow and black at the front.
  for (let i = 0; i < 15; i += 2) s.add(box(0.05, 0.24, 0.05, i % 4 ? NIGHT : C.yellow, s.at(i), y + 0.12, s.at(14.2)));
  for (const k of [0, 8]) s.add(box(1.32, 0.04, 0.035, C.yellow, s.at(k + 3), y + 0.22, s.at(14.2)));
  // The derrick.
  const [dx, dz] = [s.at(4.2), s.at(4.4)];
  const H = 2.5;
  const w = (h) => 0.62 - 0.44 * (h / H);
  s.block(1, 1, 7, 7, 1, DARKER, y, false);
  const y1 = y + PLATE;
  for (const [kx, kz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.add(bar(0.05, dx + kx * w(0), y1, dz + kz * w(0), dx + kx * w(H), y1 + H, dz + kz * w(H), BEAM, 6));
  for (let j = 0; j < 4; j++) {
    const [h0, h1] = [(j / 4) * H, ((j + 1) / 4) * H];
    for (const [ax, az, bx, bz] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) s.add(merge([bar(0.032, dx + ax * w(h1), y1 + h1, dz + az * w(h1), dx + bx * w(h1), y1 + h1, dz + bz * w(h1), j % 2 ? PLANKS[2] : tc.main, 6), bar(0.022, dx + ax * w(h0), y1 + h0, dz + az * w(h0), dx + bx * w(h1), y1 + h1, dz + bz * w(h1), IRON, 5)]));
  }
  s.add(box(0.52, 0.08, 0.52, BEAM, dx, y1 + H + 0.04, dz), as('chrome', cyl(0.1, 0.1, 0.08, 12, C.steel, { x: dx, y: y1 + H + 0.18, z: dz, rx: Math.PI / 2 })));
  s.add(pennant(dx + 0.18, y1 + H + 0.06, dz - 0.18, 0.62, tc, 1.3));
  s.add(cyl(0.05, 0.05, H, 8, C.steel, { x: dx, y: y1 + H / 2, z: dz }), as('chrome', cyl(0.13, 0.17, 0.3, 12, '#59616c', { x: dx, y: y1 + 0.15, z: dz })));
  // Tanks.
  for (const [x, z, r, n] of [[11.4, 3, 2.3, 3], [12.2, 7.8, 1.6, 2]]) {
    s.drum(x, z, r, n, y, (c, i) => (c === 1 ? tc.main : i % 2 ? '#d8d7cf' : '#c6c8c5'));
    s.add(cyl(r * PITCH * 0.5, r * PITCH, 0.12, 16, '#b3b7b9', { x: s.at(x), y: y + n * BRICK + 0.06, z: s.at(z) }), cyl(0.06, 0.06, 0.08, 8, IRON, { x: s.at(x), y: y + n * BRICK + 0.15, z: s.at(z) }));
  }
  s.add(bar(0.045, dx + 0.1, y1 + 0.2, dz, s.at(9.4), y1 + 0.2, dz, IRON, 8), bar(0.045, s.at(11.4), y + 0.12, s.at(5), s.at(11.9), y + 0.12, s.at(6.6), IRON, 8));
  for (const [x, z] of [[1, 11.6], [2.3, 12.4], [1.1, 13]]) s.add(barrel(s.at(x), y, s.at(z), 0.13, 0.3, tc.main, IRON));
  // Off duty: a deck chair, a parasol, a drink.
  const [px, pz] = [s.at(11.6), s.at(11.8)];
  s.add(merge([turned(rbox(0.26, 0.03, 0.34, '#f1efe6', {}), { x: px, y: y + 0.12, z: pz + 0.06, rx: -0.12 }), turned(rbox(0.26, 0.03, 0.3, tc.main, {}), { x: px, y: y + 0.24, z: pz - 0.2, rx: 1.0 }), bar(0.014, px - 0.12, y, pz + 0.2, px - 0.12, y + 0.34, pz - 0.26, BEAM, 5), bar(0.014, px + 0.12, y, pz + 0.2, px + 0.12, y + 0.34, pz - 0.26, BEAM, 5)]));
  s.add(merge([cyl(0.016, 0.016, 0.74, 6, '#d8d7cf', { x: px + 0.3, y: y + 0.37, z: pz - 0.16 }), ...Array.from({ length: 8 }, (_, i) => arc(0.36, 0.04, 0.02, 0.15, (i / 8) * TAU, ((i + 1) / 8) * TAU, i % 2 ? '#f1efe6' : tc.main, { x: px + 0.3, y: y + 0.68, z: pz - 0.16 }, 1))]));
  s.add(cyl(0.03, 0.024, 0.08, 8, C.orange, { x: px - 0.24, y: y + 0.04, z: pz + 0.1 }));
  // The nodding pump.
  const [bx, bz] = [s.at(7.4), s.at(10.8)];
  s.add(merge([bar(0.045, bx - 0.22, y, bz, bx, y + 0.72, bz, BEAM, 7), bar(0.045, bx + 0.22, y, bz, bx, y + 0.72, bz, BEAM, 7), box(0.7, 0.07, 0.34, DARKER, bx, y + 0.035, bz)]));
  const beam = merge([box(1.24, 0.1, 0.12, C.yellow, 0, 0.03, 0), box(0.2, 0.36, 0.14, IRON, -0.66, 0.0, 0, {}, 0.03), box(0.24, 0.24, 0.24, tc.main, 0.56, -0.04, 0), bar(0.015, -0.7, -0.15, 0, -0.7, -0.62, 0, C.steel, 6), cyl(0.06, 0.06, 0.2, 10, IRON, { rx: Math.PI / 2 })]);
  return { ...s.done(3.0), movers: [{ name: 'swing', geometry: beam, at: [bx, y + 0.76, bz] }] };
}

/** The Tidebell: bronze, in a frame of stone. Something in the basin would like to ring it. */
function tidebell(tc) {
  const s = new Site(3);
  s.plates(0, 0, 15, 15, (x, z) => pick(['#767c82', '#878d92'], hash(x + z * 3)), 0, 5);
  let y = PLATE;
  s.walls(1, 1, 13, 10, 1, y, walling);
  s.plates(1, 1, 13, 10, (x, z) => stone(x, z), y + BRICK, 5, true);
  for (let x = 4; x < 11; x += 2) s.block(x, 11, x === 10 ? 1 : 2, 1, 2, '#9ea4a8', y);
  const f = y + BRICK + PLATE;
  // Two piers, stepped, with a wave carved into each.
  for (const k of [-1, 1]) {
    const x = k < 0 ? 1 : 10;
    s.walls(x, 3, x + 3, 7, 1, f, (c, i) => (i % 2 ? DARK : '#878d92'));
    s.plates(x, 3, 4, 5, DARK, f + BRICK, 5, false);
    s.walls(x + (k < 0 ? 0 : 1), 4, x + (k < 0 ? 2 : 3), 6, 7, f + BRICK + PLATE, (c, i) => stone(c + x, i));
    const cx = s.at(k < 0 ? 2 : 12);
    s.add(banner(cx, f + 2.2, s.at(6) + 0.13, 0.36, 1.0, tc));
    s.add(slope(3, 2, '#9ea4a8', cx, f + BRICK + PLATE, s.at(7) + 0.1, 0, { studs: false }));
  }
  const lid = f + 8 * BRICK + PLATE;
  // The beam across, an arch of stones, and a small slate roof along it.
  s.plates(1, 3, 13, 5, '#8f959a', lid, 5, false);
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    s.add(arc(0.92, 0.92, 0.72, 0.6, a, a + Math.PI / n, stone(i, 3), { x: 0, y: lid - 0.86, z: s.at(5) + 0.3, rx: -Math.PI / 2 }));
  }
  s.gable(1, 3, 13, 7, lid + PLATE, roofing(tc, GABLE), tc.main, '#c6c8c5');
  for (const k of [-1, 1]) s.add(as('gold', cyl(0.004, 0.07, 0.3, 8, GOLD, { x: s.at(7) + k * 1.2, y: s.top + 0.12, z: s.at(5) })));
  // A basin at the front, and an arm that has come up through it.
  const [wx, wz] = [s.at(7), s.at(12.2)];
  water(s, 1, 12, 13, 2, PLATE - 0.02);
  const arm = [];
  for (let i = 0; i < 17; i++) {
    const t = i / 16;
    const r = 0.085 * (1 - t * 0.72);
    const curl = t * t * 3.6;
    const [px, py] = [wx + 0.92 - Math.sin(curl) * 0.24 - t * 0.1, PLATE + 0.02 + t * 1.12 - (1 - Math.cos(curl)) * 0.05];
    arm.push(sphere(r, i % 2 ? '#2f9c8d' : '#278577', { x: px, y: py, z: wz - t * 0.32 }, 8, 6));
    if (i % 2 && i < 15) arm.push(sphere(r * 0.42, '#f2c9b0', { x: px - r * 0.3, y: py, z: wz - t * 0.32 + r * 0.8 }, 6, 4));
  }
  s.add(merge(arm));
  // The bell.
  const bronze = '#c98a35';
  const rows = [[0.03, 0.12, 0.09], [0.12, 0.27, 0.1], [0.27, 0.33, 0.2], [0.33, 0.38, 0.26], [0.38, 0.5, 0.2], [0.53, 0.53, 0.08]];
  let h = -0.22;
  const bell = [torus(0.09, 0.03, IRON, { y: -0.12 })];
  const metal = [];
  for (const [a, b, d] of rows) {
    metal.push(cyl(a, b, d, 22, bronze, { y: h - d / 2 }));
    h -= d;
  }
  metal.push(torus(0.34, 0.022, bronze, { y: -0.62, rx: Math.PI / 2 }), torus(0.385, 0.022, bronze, { y: -0.86, rx: Math.PI / 2 }));
  bell.push(as('gold', merge(metal)), cyl(0.47, 0.47, 0.02, 20, NIGHT, { y: h - 0.002 }), sphere(0.11, IRON, { y: h - 0.03 }, 10, 7), bar(0.013, 0.06, h - 0.05, 0.02, 0.2, h - 0.42, 0.1, '#d9b878', 5));
  return { ...s.done(3.4), movers: [{ name: 'swing', geometry: merge(bell), at: [0, lid - 0.02, s.at(5) + 0.1] }] };
}

/** One tile of wall: it joins up whichever way a line of them runs. */
function wall(tc) {
  const s = new Site(1);
  for (let c = 0; c < 3; c++) {
    const w = c % 2 ? 2 : 3;
    for (const [x, len] of [[0, w], [w, 5 - w]]) for (const [z, d] of [[0, 3], [3, 2]]) s.block(x, z, len, d, 3, c === 0 ? (x ^ z ? DARK : '#878d92') : stone(c * 3 + x, z + 2), c * BRICK, false);
  }
  const top = 3 * BRICK;
  s.plates(0, 0, 5, 5, '#8f959a', top, 5);
  for (const [x, z] of [[0, 0], [4, 0], [0, 4], [4, 4]]) s.block(x, z, 1, 1, 3, stone(x, z + 5), top + PLATE);
  for (let k = 0; k < 4; k++) s.add(shield(tc, 0.15, { x: Math.sin(k * Math.PI / 2) * 0.51, y: 0.43, z: Math.cos(k * Math.PI / 2) * 0.51, ry: (k * Math.PI) / 2 }));
  return s.done(top + PLATE + BRICK);
}

/** The Gold Mine: a rock of bricks with a timbered mouth, rails, and a cart. A mole works here too. */
function goldmine() {
  const s = new Site(3);
  s.plates(0, 0, 15, 15, (x, z) => (z > 9 && x > 3 && x < 9 ? C.sand : pick([C.green, '#4aa64a', '#8a6a45'], hash(x * 3 + z))), 0, 5);
  const y = PLATE;
  const grey = ['#8f959a', '#9ea4a8', '#767c82', '#b3b7b9', '#878d92'];
  const nugget = (w, d, x, yy, z) => as('gold', brick(w, d, 3, GOLD, x, yy, z));
  const high = (x, z) => {
    if (x < 0 || z < 0 || x > 14 || z > 14) return 0;
    const [a, b] = [(x - 7) / 8.2, (z - 4.6) / 6.6];
    const h = 8.2 * (1 - (a * a * 1.05 + b * b)) + (hash(x * 7 + z * 13) - 0.4) * 2.4;
    return Math.max(0, Math.round(h));
  };
  // The mouth: nothing in the way from the front.
  const mouth = (x, z) => x >= 5 && x <= 9 && z >= 6;
  for (let c = 0; c < 9; c++) for (let z = 0; z < 12; z += 2) for (let x = c % 2; x < 14; x += 2) {
    const h = high(x - (x % 2), z);
    if (c >= h || (c < 5 && (mouth(x, z) || mouth(x + 1, z)))) continue;
    if (mouth(x, z) && z > 8) continue;
    const top = c === h - 1;
    const r = hash(x * 5 + z * 11 + c * 17);
    const [px, pz] = [s.at(x + 0.5), s.at(z + 0.5)];
    if ((top ? r < 0.2 : r < 0.13) && c > 0) s.add(nugget(2, 2, px, y + c * BRICK, pz));
    else if (top && r > 0.55 && c > 0) s.add(slope(2, 2, pick(grey, r), px, y + c * BRICK, pz, z > 6 ? 0 : x < 7 ? -Math.PI / 2 : Math.PI / 2, { studs: false }));
    else s.add(brick(2, 2, 3, pick(grey, hash(x + z * 7 + c * 3)), px, y + c * BRICK, pz, { studs: top }));
    if (top && c < 4 && r > 0.2 && r < 0.42) s.add(brick(2, 2, 1, r < 0.3 ? C.green : C.limeGreen, px, y + (c + 1) * BRICK, pz));
  }
  // Inside: darkness, and a glimmer.
  const [mx, mz] = [s.at(7), s.at(8.6)];
  s.add(box(1.0, 1.16, 0.1, NIGHT, mx, y + 0.58, s.at(6) + 0.05));
  for (const k of [-1, 1]) s.add(box(0.08, 1.16, 0.62, '#33302e', mx + k * 0.5, y + 0.58, s.at(7.6)));
  s.add(as('glow', merge([box(0.3, 0.2, 0.05, '#d98a14', mx - 0.12, y + 0.16, s.at(6) + 0.12), box(0.2, 0.16, 0.05, '#ffb52e', mx + 0.2, y + 0.12, s.at(6) + 0.13), box(0.16, 0.14, 0.05, '#d98a14', mx + 0.02, y + 0.34, s.at(6) + 0.12)])));
  // Its timbers.
  for (const z of [mz, mz + 0.42]) {
    for (const k of [-1, 1]) s.add(box(0.15, 1.16, 0.15, BEAM, mx + k * 0.52, y + 0.58, z, { rz: k * 0.07 }));
    s.add(box(1.42, 0.17, 0.18, PLANKS[1], mx, y + 1.22, z));
    for (const k of [-1, 1]) s.add(bar(0.045, mx + k * 0.48, y + 0.84, z + 0.02, mx + k * 0.22, y + 1.14, z + 0.02, PLANKS[0], 6));
  }
  for (let i = 0; i < 4; i++) s.add(box(0.33, 0.05, 0.66, PLANKS[i % 3], mx - 0.525 + i * 0.35, y + 1.335, mz + 0.22));
  s.add(brick(3, 2, 3, grey[1], mx - 0.35, y + 1.36, mz + 0.1), brick(2, 2, 3, grey[2], mx + 0.2, y + 1.36, mz + 0.12), slope(2, 2, grey[0], mx + 0.55, y + 1.36, mz + 0.1, Math.PI / 2, { studs: false }), nugget(1, 1, mx + 0.1, y + 1.6, mz + 0.1));
  s.add(merge([cyl(0.012, 0.012, 0.14, 5, IRON, { x: mx + 0.38, y: y + 1.07, z: mz + 0.56 }), cyl(0.07, 0.07, 0.03, 8, IRON, { x: mx + 0.38, y: y + 1.0, z: mz + 0.56 }), cyl(0.07, 0.07, 0.03, 8, IRON, { x: mx + 0.38, y: y + 0.83, z: mz + 0.56 }), as('glow', cyl(0.055, 0.055, 0.15, 8, '#ffb52e', { x: mx + 0.38, y: y + 0.915, z: mz + 0.56 }))]));
  // Rails out to the front, and the cart.
  for (let i = 0; i < 7; i++) s.add(box(0.72, 0.045, 0.1, PLANKS[i % 3], mx, y + 0.022, s.at(8.4) + i * 0.2));
  for (const k of [-1, 1]) s.add(as('chrome', box(0.045, 0.05, 1.42, C.steel, mx + k * 0.24, y + 0.07, s.at(8.4) + 0.6)));
  const [tx, tz] = [mx, s.at(12.3)];
  const cart = [box(0.5, 0.05, 0.6, IRON, tx, y + 0.2, tz)];
  for (const k of [-1, 1]) cart.push(box(0.05, 0.27, 0.66, DARKER, tx + k * 0.27, y + 0.34, tz, { rz: -k * 0.16 }), box(0.56, 0.27, 0.05, DARKER, tx, y + 0.34, tz + k * 0.32, { rx: k * 0.12 }));
  s.add(merge(cart));
  for (const k of [-1, 1]) for (const e of [-0.18, 0.18]) s.add(merge([cyl(0.1, 0.1, 0.05, 12, IRON, { x: tx + k * 0.24, y: y + 0.18, z: tz + e, rz: Math.PI / 2 }), as('chrome', cyl(0.04, 0.04, 0.07, 8, C.steel, { x: tx + k * 0.24, y: y + 0.18, z: tz + e, rz: Math.PI / 2 }))]));
  // Tools.
  const [px, pz] = [s.at(11.2), s.at(12)];
  s.add(crate(px, y, pz, 0.32, { ry: 0.3 }), barrel(s.at(2.4), y, s.at(12.6)));
  s.add(merge([bar(0.02, px + 0.32, y, pz + 0.12, px + 0.16, y + 0.58, pz + 0.02, PLANKS[2], 6), as('chrome', merge([bar(0.026, px + 0.16, y + 0.56, pz + 0.02, px + 0.38, y + 0.5, pz + 0.04, C.steel, 5), bar(0.026, px + 0.16, y + 0.56, pz + 0.02, px - 0.04, y + 0.45, pz, C.steel, 5)]))]));
  // Gold: as much as is left.
  const heap = (list) => as('gold', merge(list.map(([x, yy, z, w, r]) => turned(brick(w, 1, 3, GOLD, 0, -BRICK / 2, 0), { x, y: yy, z, ry: r, rz: (hash(x * 50) - 0.5) * 0.5 }))));
  const movers = [
    { name: 'hoard0', geometry: heap([[tx - 0.1, y + 0.36, tz - 0.12, 2, 0.4], [tx + 0.08, y + 0.35, tz + 0.12, 2, 1.8]]), at: [0, 0, 0] },
    { name: 'hoard1', geometry: heap([[tx + 0.08, y + 0.48, tz - 0.12, 1, 0.9], [tx - 0.1, y + 0.49, tz + 0.1, 2, 0.2], [tx, y + 0.62, tz, 1, 2.2]]), at: [0, 0, 0] },
    { name: 'hoard2', geometry: heap([[s.at(3.6), y + 0.12, s.at(11), 2, 0.3], [s.at(4.6), y + 0.12, s.at(12), 1, 1.2], [s.at(3.5), y + 0.12, s.at(12.3), 2, 2.0], [s.at(3.9), y + 0.35, s.at(11.6), 2, 0.9]]), at: [0, 0, 0] },
    { name: 'hoard3', geometry: heap([[s.at(9.8), y + 0.12, s.at(13), 2, 0.5], [s.at(12.8), y + 0.12, s.at(13.2), 2, 1.5], [s.at(13), y + 0.12, s.at(10.8), 1, 0.4], [s.at(9.9), y + 0.12, s.at(11), 1, 2.4]]), at: [0, 0, 0] },
    // The mole wears a helmet with a lamp.
    { name: 'bob', geometry: merge([sphere(0.15, '#4a3b36', { sy: 1.25 }, 12, 9), sphere(0.045, '#f0a0a8', { y: 0.03, z: 0.15 }, 8, 6), box(0.14, 0.04, 0.05, '#f0c8b8', 0.12, -0.05, 0.13, { ry: 0.5 }), box(0.14, 0.04, 0.05, '#f0c8b8', -0.12, -0.05, 0.13, { ry: -0.5 }), sphere(0.13, C.yellow, { y: 0.12, sy: 0.75 }, 12, 7), cyl(0.165, 0.165, 0.02, 14, C.yellow, { y: 0.11, z: 0.02 }), as('glow', sphere(0.035, '#fff0a0', { y: 0.17, z: 0.11 }, 8, 6))]), at: [s.at(11.6), y + high(12, 8) * BRICK + 0.16, s.at(9.4)] },
  ];
  return { ...s.done(1.9), movers };
}

/** Oil on the water: black studs that rise and sink. */
function oilpatch() {
  const s = new Site(3);
  const movers = [];
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    const d = 0.23 * Math.sqrt(i + 0.3);
    const k = 0.9 - 0.4 * hash(i * 7);
    const g = roundBrick(1, pick(['#1a1a24', '#23222e', '#2d2740'], hash(i)), Math.sin(a) * d, -0.13, Math.cos(a) * d);
    s.add(g, cyl(0.12 * k + 0.05, 0.12 * k + 0.05, 0.04, 12, '#1f1e29', { x: Math.sin(a) * d, y: -0.12, z: Math.cos(a) * d }));
  }
  [[0.1, 0.1, 0.19], [0.62, 0.34, 0.13], [-0.6, 0.35, 0.15], [0.3, -0.6, 0.12]].forEach(([x, z, r], i) => movers.push({ name: `bob${i}`, geometry: as('clear', merge([sphere(r, '#1d1b2b', { sy: 0.8 }, 14, 9), sphere(r * 0.2, '#b9a8ff', { x: -r * 0.4, y: r * 0.45, z: r * 0.6 }, 6, 5)])), at: [x, -0.05, z] }));
  return { ...s.done(0.4), movers };
}

export const human = { wall, townhall: castle, farm, barracks, lumbermill, blacksmith, tower: (tc, grown) => (grown ? cannonTower(tc) : guardTower(tc)), shipyard, foundry, roost: eagleLoft, oilplatform: oilPlatform };
export const anybody = { goldmine, cannon, belltower: tidebell, oilpatch };
