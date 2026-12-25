// What the elves build with: living trunks, roots and boughs, flowers turned
// upside down for roofs, giant leaves, round doors and lanterns on threads. Comes
// on top of building-kit.js and is used the same way: everything adds geometries
// to a `Parts`. The colors are the elves' everywhere in the standard style.

import * as THREE from 'three';
import { box, cone, cyl, dodeca, hash, ico, mix, sphere, torus } from './geo.js';
import { SWATCH as C } from './palette.js';
import { GLOW, PT, TAU, clothGeo, facing } from './building-kit.js';
import { horn, place, sheet } from './orc-buildings.js';

export const WOOD = '#8a6a44';
const HONEY = '#a27c4e'; // bark, which is mostly seen from its shady side
export const WOOD_DARK = '#5c452c';
export const WOOD_LIGHT = '#b48f5e';
export const MOSS = '#6f9a45';
export const LEAF = '#9cc45a';
export const CREAM = '#f2e8cf';
export const SILVER = '#c9d3d6';
export const LAMP = '#ffd27a';
export const PINK = '#e89aa5';
export const THISTLE = '#9a78c8';
export const STONE = '#a9a390';
export const STONE_LIGHT = '#c9c3ae';
export const HOLLOW = '#2c1f13'; // the dark inside of things
const LOAM = '#a8986a';

export const dark = (color, k) => mix(color, '#000000', k);

// ---- wood -------------------------------------------------------------------

/** A living trunk. `prof` lists [y, radius, dx, dz] from the bottom up; the bark runs up it in `ridges`. */
export function trunk(p, x, z, prof, o = {}) {
  const { ridges = 9, deep = 0.09, twist = 0, color = HONEY, list = p.body } = o;
  const n = ridges * 2;
  const rows = prof.map(([y, r, dx = 0, dz = 0]) =>
    Array.from({ length: n + 1 }, (_, j) => {
      const a = (j / n) * TAU + y * twist;
      const rr = r * (j % 2 ? 1 - deep : 1);
      return [x + dx + Math.sin(a) * rr, y, z + dz + Math.cos(a) * rr];
    }),
  );
  list.push(sheet(rows, (i, j) => mix(mix(color, j % 2 ? WOOD_LIGHT : WOOD_DARK, j % 2 ? 0.75 : 0.12), WOOD_LIGHT, hash(j * 31 + i * 7) * 0.4)));
}

/** A bough or root along a curve, thick where it grows out. */
export function bough(p, pts, r0, r1, o = {}) {
  horn(p.body, pts, r0, r1, { segs: 6, color: mix(HONEY, WOOD_LIGHT, 0.4), base: HONEY, ...o });
}

// ---- leaves and petals ----------------------------------------------------------

// How far out the rows of a petal lie, by how finely it is made.
const ROWS = { 2: [1, 0.62, 0], 3: [1, 0.8, 0.5, 0], 4: [1, 0.88, 0.66, 0.36, 0], 5: [1, 0.93, 0.8, 0.58, 0.3, 0] };

/**
 * A flower turned upside down, or a rosette of leaves: `n` petals that reach `r`
 * out from a middle `h` higher than their tips. Each folds along its rib; the
 * tips curl up by `flick`. `point` makes leaves of them.
 */
export function flower(p, o) {
  const { x = 0, y = 0, z = 0, r, h, n = 8, rows = 5, turn = 0, lap = 1.14, curve = 1.6, flick = 0.06, fold = 0.07, color, rib, tip, under, point = false, list = p.body } = o;
  const half = (Math.PI / n) * lap;
  const cols = rib ? [-1, -0.09, 0.09, 1] : [-1, 0, 1];
  const at = (a, f, s) => {
    const k = Math.max(0, (f - 0.55) / 0.45);
    const w = point ? 1 - 0.94 * k ** 1.25 : Math.max(0.16, Math.sqrt(1 - k * k * 0.98));
    const b = a + s * half * w;
    return [x + Math.sin(b) * r * f, y + h * (1 - f ** curve) + flick * k * k - fold * Math.abs(s) * f * (1 - 0.6 * k), z + Math.cos(b) * r * f];
  };
  for (let j = 0; j < n; j++) {
    const a = turn + (j / n) * TAU;
    const base = Array.isArray(color) ? color[j % color.length] : color;
    list.push(sheet(ROWS[rows].map((f) => cols.map((s) => at(a, f, s))), (i, c) => (tip && i === 0 ? tip : rib && c === 1 ? rib : i % 2 ? dark(base, 0.07) : base)));
  }
  // A lid from below: it keeps the light out and throws the shadow.
  const ring = Array.from({ length: n * 2 + 1 }, (_, j) => at(turn + ((j - 0.5) / (n * 2)) * TAU, 0.82, 0).map((v, i) => (i === 1 ? v - fold * 0.8 : v)));
  const shade = under || dark(Array.isArray(color) ? color[0] : color, 0.6);
  list.push(sheet([ring.map(() => [x, y + h * 0.5, z]), ring], () => shade));
}

/** The elves' roof: two layers of petals in the owner's color with pale ribs, and a button on top. */
export function petalRoof(p, o) {
  const { tc } = p;
  const { x = 0, y = 0, z = 0, r, h, n = 8, turn = 0 } = o;
  flower(p, { rows: 4, flick: 0.08 * r, ...o, r: r * 1.04, y: y - 0.035, turn: turn + Math.PI / n, color: tc.dark });
  flower(p, { rib: tc.light, flick: 0.1 * r, ...o, color: [tc.main, mix(tc.main, tc.dark, 0.2)] });
  p.body.push(ico(0.1 * r + 0.015, 0, CREAM, { x, y: y + h, z, sy: 0.7 }));
}

/** A flat crown of big leaves, two layers thick. */
export function crown(p, o) {
  const { n = 9, turn = 0, y = 0, r, h, hue = 0 } = o;
  flower(p, { rows: 4, point: true, ...o, r: r * 1.03, y: y - 0.06, h, n, turn: turn + Math.PI / n, color: mix(MOSS, '#3f6b35', 0.35) });
  flower(p, { rows: 5, point: true, rib: mix(LEAF, CREAM, 0.35), ...o, y, r, h, n, turn, color: [mix(MOSS, LEAF, 0.45 + hue), mix(MOSS, LEAF, 0.15 + hue)] });
}

/** A tuft of small leaves. */
export function tuft(p, x, y, z, r, o = {}) {
  flower(p, { x, y, z, r, h: r * 0.5, n: 5, rows: 2, point: true, flick: r * 0.12, fold: r * 0.12, turn: x * 7 + z * 3, color: [MOSS, LEAF], ...o });
}

/** The point at `t` (0 to 1) along a line of points, evenly by number. */
const along = (pts, t) => {
  const f = Math.min(1, Math.max(0, t)) * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(f));
  return pts[i].map((v, k) => v + (pts[i + 1][k] - v) * (f - i));
};

/**
 * One giant leaf along a spine of points, `w` across at its widest. It droops by
 * `droop` toward its edges (a negative one curls up) and has a pale rib, and
 * `veins` that run from there toward the tip.
 */
export function bigLeaf(list, spine, w, o = {}) {
  const { droop = 0.3, color = MOSS, rib = CREAM, vein = mix(color, rib, 0.4), under = dark(color, 0.55), full = 0.7, veins = 5, sweep = 0.1 } = o;
  const [ax, , az] = spine[0];
  const [bx, , bz] = spine[spine.length - 1];
  const len = Math.hypot(bx - ax, bz - az) || 1;
  const [sx, sz] = [-(bz - az) / len, (bx - ax) / len];
  const rows = [];
  for (let k = 0; k <= veins; k++) for (const more of k && k < veins ? [0, 0.16 / veins] : [0]) rows.push([k / veins + more, more]);
  const grid = rows.map(([t, end]) =>
    [-1, -0.55, -0.05, 0.05, 0.55, 1].map((s) => {
      const u = t + Math.abs(s) * sweep * Math.sin(Math.PI * t);
      const wide = (w / 2) * Math.max(0.015, Math.sin(Math.PI * u ** 0.88)) ** full;
      const out = s * wide * (Math.abs(s) === 1 && !end ? 0.95 : 1);
      const [x, y, z] = along(spine, u);
      return [x + sx * out, y - droop * wide * s * s, z + sz * out];
    }),
  );
  list.push(sheet(grid, (i, j) => (j === 2 ? rib : i % 2 ? vein : Math.floor(i / 2) % 2 ? dark(color, 0.1) : color)));
  list.push(sheet(grid.map((row) => row.map(([x, y, z]) => [x, y - 0.012, z]).reverse()), () => under));
}

/**
 * Cloth cut like a leaf, with a pale rib: hanging down from (x, y, z), or with
 * `fly` streaming out from there along +x. `t` may turn it.
 */
export function leafCloth(p, t, len, w, o = {}) {
  const { tc } = p;
  const { fly = false, amp = 0.05, color = tc.main, edge = mix(tc.main, tc.dark, 0.3), rib = CREAM } = o;
  const cols = 5;
  const rows = fly ? 6 : 5;
  const across = [-1, -0.55, -0.1, 0.1, 0.55, 1];
  const g = new THREE.PlaneGeometry(1, 1, cols, rows).toNonIndexed();
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const s = across[Math.round((pos.getX(i) + 0.5) * cols)];
    const u = Math.min(1, 0.5 - pos.getY(i));
    const wide = (w / 2) * (0.04 + 0.96 * Math.sin(Math.PI * (0.13 + 0.87 * u) ** 0.9) ** 0.8);
    if (fly) pos.setXYZ(i, u * len, s * wide - u * u * len * 0.12, 0);
    else pos.setXYZ(i, s * wide, -u * len, 0);
  }
  const leaf = clothGeo(g, color, t, amp, (gx, gy) => (fly ? gx : -gy) / len);
  // Paint it by the columns of the grid.
  const col = leaf.attributes.color;
  const paint = [edge, color, rib, color, edge].map((c) => new THREE.Color(c));
  for (let i = 0; i < col.count; i++) {
    const c = paint[Math.floor(i / 6) % cols];
    col.setXYZ(i, c.r, c.g, c.b);
  }
  p.cloth.push(leaf);
}

/** A leaf-shaped banner on a twig. */
export function leafBanner(p, x, y, z, ry, len, w, o = {}) {
  const [s, c] = [Math.sin(ry), Math.cos(ry)];
  leafCloth(p, { x, y, z, ry }, len, w, o);
  bough(p, [[x - c * w * 0.42, y + 0.03, z + s * w * 0.42], [x, y + 0.015, z], [x + c * w * 0.42, y + 0.03, z - s * w * 0.42]], 0.02, 0.014, { segs: 4 });
}

/** A pole with a long leaf streaming from its top. */
export function leafFlag(p, x, y0, y1, z, len, w) {
  p.body.push(cyl(0.016, 0.026, y1 - y0, 5, WOOD_DARK, { x, y: (y0 + y1) / 2, z }), cone(0.03, 0.09, 5, SILVER, { x, y: y1 + 0.04, z }));
  leafCloth(p, { x: x + 0.012, y: y1 - w * 0.5, z }, len, w, { fly: true, amp: 0.09 });
}

// ---- small things ---------------------------------------------------------------

/** A round paper lantern that hangs `drop` below (x, y, z). */
export function lamp(p, x, y, z, s = 1, drop = 0.1) {
  const r = 0.075 * s;
  const at = y - drop - r;
  p.body.push(cyl(0.007, 0.007, drop, 3, WOOD_DARK, { x, y: y - drop / 2, z }));
  p.metal.push(cone(r * 0.8, r * 0.7, 6, SILVER, { x, y: at + r * 1.1, z }), cyl(r * 0.45, r * 0.3, r * 0.3, 6, SILVER, { x, y: at - r, z }));
  p.glow.push(sphere(r, 7, 5, LAMP, { x, y: at, z, sy: 1.05 }));
  p.fx.lanterns.push([x, at, z]);
}

export function blossom(p, x, y, z, s, color = PINK, t = {}) {
  p.body.push(cyl(s, s * 0.35, s * 0.5, 5, color, { x, y, z, ry: x * 9 + z * 5, ...t }), ico(s * 0.36, 0, '#ffe9a0', { x, y: y + s * 0.26, z }));
}

/** Lit round windows and round doors stand on a wall whose face is `o` in front of the middle (use inside `facing`). */
export function roundWindow(p, x, y, o, r) {
  const segs = r < 0.1 ? 8 : 11;
  p.body.push(cyl(r * 1.34, r * 1.34, 0.05, segs, WOOD_LIGHT, { x, y, z: o, rx: Math.PI / 2 }));
  p.glow.push(cyl(r, r, 0.03, segs, GLOW.win, { x, y, z: o + 0.022, rx: Math.PI / 2 }));
  p.body.push(box(r * 2, 0.022, 0.02, WOOD_DARK, { x, y, z: o + 0.04 }), box(0.022, r * 2, 0.02, WOOD_DARK, { x, y, z: o + 0.04 }));
}

/** A round door, double when it is a big one, sunk a little into the sill at height `y0`. */
export function roundDoor(p, x, y0, o, r, opts = {}) {
  const y = y0 + r * 0.86;
  const paint = opts.color || mix(p.tc.main, WOOD_DARK, 0.25);
  const flat = { x, y, rx: Math.PI / 2 };
  const segs = r < 0.25 ? 11 : 16;
  p.body.push(cyl(r + 0.02, r + 0.02, 0.05, segs, HOLLOW, { ...flat, z: o }), torus(r + 0.035, 0.05, r < 0.25 ? 4 : 5, segs, WOOD_LIGHT, { x, y, z: o + 0.02 }), cyl(r, r, 0.04, segs, paint, { ...flat, z: o + 0.025 }));
  const boards = opts.double ? 4 : 2;
  for (let i = -boards / 2 + 1; i < boards / 2; i++) {
    const u = (i / boards) * 2 * r;
    p.body.push(box(i ? 0.014 : 0.03, Math.sqrt(r * r - u * u) * 1.9, 0.012, i ? dark(paint, 0.35) : WOOD_LIGHT, { x: x + u, y, z: o + 0.05 }));
  }
  if (!opts.double) p.body.push(box(0.014, r * 1.9, 0.012, dark(paint, 0.35), { x, y, z: o + 0.05 }));
  for (const s of opts.double ? [-1, 1] : [1]) {
    const px = x + (opts.double ? s * r * 0.45 : 0);
    p.glow.push(cyl(r * 0.2, r * 0.2, 0.03, 6, GLOW.win, { x: px, y: y + r * 0.3, z: o + 0.045, rx: Math.PI / 2 }));
    p.metal.push(ico(0.028, 0, SILVER, { x: x + s * (opts.double ? 0.07 : r * 0.6), y: y - r * 0.05, z: o + 0.065 }));
  }
  p.body.push(cyl(r * 1.35, r * 1.4, 0.05, 10, STONE_LIGHT, { x, y: y0 - 0.005, z: o + r * 0.3, sz: 0.6 }));
}

/** The low terrace an elf building stands on: a rim of fitted stones round paving with moss in its joints. */
export function terrace(p, size, o = {}) {
  const half = size / 2 - 0.1;
  const edge = (a, k) => {
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const r = (half * k) / (s ** 4 + c ** 4) ** 0.25;
    return [s * r, c * r];
  };
  const n = 24;
  const ring = (k, y) => Array.from({ length: n + 1 }, (_, j) => {
    const [x, z] = edge((j / n) * TAU, k);
    return [x, y, z];
  });
  const floor = o.color || LOAM;
  p.body.push(sheet([ring(0.985, -0.5), ring(0.985, PT - 0.03), ring(0.9, PT), ring(0, PT)], (i, j) => (i ? mix(floor, MOSS, hash(j * 13 + size) * 0.3) : dark(STONE, 0.3))));
  // The rim, one long stone after another.
  const m = Math.round(size * 7);
  for (let j = 0; j < m; j++) {
    const [x0, z0] = edge((j / m) * TAU, 0.985);
    const [x1, z1] = edge(((j + 1) / m) * TAU, 0.985);
    const len = Math.hypot(x1 - x0, z1 - z0);
    p.body.push(box(len * 0.95, 0.13 + p.rnd() * 0.05, 0.16, p.rnd() < 0.5 ? STONE : STONE_LIGHT, { x: (x0 + x1) / 2, y: PT - 0.05, z: (z0 + z1) / 2, ry: -Math.atan2(z1 - z0, x1 - x0), shade: (p.rnd() - 0.5) * 0.16 }));
  }
  // Paving, and moss where nobody walks.
  for (let i = 0; i < size * 9 - 6; i++) {
    const a = p.rnd() * TAU;
    const [x, z] = edge(a, Math.sqrt(0.12 + 0.88 * p.rnd()) * 0.86);
    if (p.rnd() < 0.72) p.body.push(cyl(0.12 + p.rnd() * 0.07, 0.15 + p.rnd() * 0.06, 0.025, 5, mix(STONE, STONE_LIGHT, p.rnd()), { x, y: PT + 0.006 + p.rnd() * 0.008, z, ry: a * 5, sz: 0.8 }));
    else p.body.push(ico(0.09 + p.rnd() * 0.05, 0, mix(MOSS, LEAF, p.rnd() * 0.6), { x, y: PT, z, sy: 0.35, ry: a }));
  }
}

/** A few boulders with moss on them, r in size, around (x, z). */
export function boulder(p, x, z, r, y = PT) {
  p.body.push(dodeca(r, STONE, { x, y: y + r * 0.35, z, sy: 0.75, ry: x * 5 + z }), ico(r * 0.72, 0, MOSS, { x: x - r * 0.1, y: y + r * 0.82, z: z - r * 0.1, sy: 0.4, ry: z * 4 }));
}

/** A door and windows all round a curved wall: `cut(q, z)` is called with the wall's face turned to the front. */
export const onWall = (p, x, z, r, a, cut) => facing(p, x, z, a, (q) => cut(q, r));

/** A woven basket, round, with a rim. */
export function basket(p, x, z, y, r, h, fill) {
  p.body.push(cyl(r, r * 0.76, h, 9, C.thatch, { x, y: y + h / 2, z }), cyl(r * 1.08, r * 1.08, 0.03, 9, C.thatchDark, { x, y: y + h, z }));
  if (fill) p.body.push(ico(r * 0.86, 1, fill, { x, y: y + h * 0.9, z, sy: 0.45 }));
}

/** A swirl carved into a stone and filled with light, facing +z. */
export function swirl(list, x, y, z, r, color, turns = 2.2) {
  const n = 14;
  horn(list, Array.from({ length: n + 1 }, (_, i) => {
    const f = i / n;
    const a = f * turns * TAU;
    return [x + Math.cos(a) * r * (1 - f * 0.88), y + Math.sin(a) * r * (1 - f * 0.88), z];
  }), r * 0.11, r * 0.09, { segs: 3, color, base: color, alongZ: true });
}

/** A great acorn with its cap toward +y; `t` turns and places it. */
export function acorn(list, x, y, z, r, t = {}) {
  list.push(
    place(
      [
        sphere(r, 10, 7, '#c48c48', { sy: 1.2 }),
        cone(r * 0.24, r * 0.42, 6, WOOD_DARK, { y: -r * 1.3, rx: Math.PI }),
        ico(r * 1.16, 1, WOOD_DARK, { y: r * 0.72, sy: 0.55 }),
        cyl(r * 1.12, r * 1.02, r * 0.16, 10, WOOD, { y: r * 0.5 }),
        cyl(r * 0.09, r * 0.13, r * 0.42, 5, WOOD_DARK, { x: r * 0.05, y: r * 1.5, rz: -0.25 }),
      ],
      { x, y, z, ...t },
    ),
  );
}

/** A puffball: pale, round, with a dimple on top and a few warts. */
export function puffball(p, x, y, z, r, list = p.body) {
  list.push(ico(r, 1, CREAM, { x, y, z, sy: 0.9 }), cyl(r * 0.24, r * 0.3, r * 0.1, 7, '#c9b68c', { x, y: y + r * 0.88, z }), cyl(r * 0.15, r * 0.15, r * 0.12, 6, HOLLOW, { x, y: y + r * 0.9, z }));
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + r * 9;
    list.push(ico(r * 0.13, 0, '#d8c69c', { x: x + Math.sin(a) * r * 0.76, y: y + r * (0.36 + (i % 2) * 0.2), z: z + Math.cos(a) * r * 0.76 }));
  }
}
