// The orc building designs: sagging hide tents on crooked poles, rough logs,
// tusks, skulls and spikes on trampled earth, where the humans build in dressed
// stone under straight roofs. Same conventions as the human designs in
// buildings.js, which merges, caches and draws these.

import * as THREE from 'three';
import { box, cyl, cone, ico, dodeca, prism, merge, mix, hash } from './geo.js';
import { SWATCH as C } from './palette.js';
import { GLOW, PT, TAU, archAt, clothGeo, flagAt } from './building-kit.js';

export const HIDE = '#b48d5a';
export const HIDE_PALE = '#cfb48a';
export const BONE = '#eee3c8';
export const BONE_DARK = '#b9a57c';
export const LOG = mix(C.bark, C.wood, 0.6);
export const LOG_DARK = C.bark;
export const LOG_PALE = mix(C.wood, C.woodLight, 0.35);
export const CUT = C.woodLight;
export const ROPE = '#bda56e';
export const MUD = '#7d5c3a';
export const GLOOM = '#1a110a';
const BLADE = mix(C.steel, '#ffffff', 0.45);
export const EMBER = '#c2581a';

// Overrides the human heights where the orc building differs.
export const ORC_HEIGHT = { wall: 1.05, townhall: 3.4, farm: 1.45, barracks: 2.25, lumbermill: 2.0, blacksmith: 2.4, tower: 3.3 };

// ---- geometry helpers ------------------------------------------------------

const UP = new THREE.Vector3(0, 1, 0);
const _c = new THREE.Color();
const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _m = new THREE.Matrix4();
export const black = (color, k) => mix(color, '#000000', k);

/**
 * Skin over a grid of points: rows run bottom to top and columns left to right
 * as seen from outside. colorOf(row, column) colours each quad.
 */
export function sheet(rows, colorOf) {
  const pos = [];
  const col = [];
  for (let i = 0; i + 1 < rows.length; i++) {
    for (let j = 0; j + 1 < rows[i].length; j++) {
      const a = rows[i][j];
      const c = rows[i + 1][j + 1];
      _c.set(colorOf(i, j));
      for (const v of [a, rows[i][j + 1], c, a, c, rows[i + 1][j]]) {
        pos.push(v[0], v[1], v[2]);
        col.push(_c.r, _c.g, _c.b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** Merges geometries modelled around the origin and puts them in place. */
export function place(geos, t) {
  _q.setFromEuler(_e.set(t.rx || 0, t.ry || 0, t.rz || 0));
  _m.compose(_v.set(t.x || 0, t.y || 0, t.z || 0), _q, new THREE.Vector3().setScalar(t.s ?? 1));
  return merge(geos).applyMatrix4(_m);
}

/** Points along the curve from a to b that leans toward c. */
export function bend(a, c, b, n = 5) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const s = 1 - t;
    pts.push([0, 1, 2].map((k) => a[k] * s * s + 2 * c[k] * s * t + b[k] * t * t));
  }
  return pts;
}

/** A tapering tube along a curve: tusks, horns, ribs and bent poles. */
export function horn(list, pts, r0, r1, o = {}) {
  const segs = o.segs || 6;
  const n = pts.length - 1;
  const tangent = new THREE.Vector3();
  const out = new THREE.Vector3();
  const right = new THREE.Vector3();
  const rows = pts.map((q, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(n, i + 1)];
    tangent.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    if (o.alongZ) out.set(1, 0, 0);
    else out.set(0, 0, 1);
    out.addScaledVector(tangent, -out.dot(tangent)).normalize();
    right.crossVectors(tangent, out);
    const r = r0 + (r1 - r0) * (i / n);
    const ring = [];
    for (let j = 0; j <= segs; j++) {
      const c = Math.cos((j / segs) * TAU) * r;
      const s = Math.sin((j / segs) * TAU) * r;
      ring.push([q[0] + out.x * c + right.x * s, q[1] + out.y * c + right.y * s, q[2] + out.z * c + right.z * s]);
    }
    return ring;
  });
  const color = o.color || BONE;
  const base = o.base || BONE_DARK;
  list.push(sheet(rows, (i) => mix(base, color, Math.min(1, (i + 0.5) / (n * 0.55)))));
}

/** A log from a to b; `point` sharpens the far end, `cut` shows pale sawn ends. */
export function log(list, a, b, r0, r1, color = LOG, o = {}) {
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = dir.length();
  const segs = o.segs || 6;
  const g = [cyl(r1, r0, len, segs, color, { y: len / 2, shade: o.shade })];
  if (o.point) g.push(cone(r1, o.point, segs, o.tip || CUT, { y: len + o.point / 2 }));
  if (o.cut) for (const y of o.point ? [0] : [0, len]) g.push(cyl(r1 * 0.84, r1 * 0.84, 0.014, segs, CUT, { y }));
  list.push(
    merge(g)
      .applyQuaternion(_q.setFromUnitVectors(UP, dir.divideScalar(len)))
      .translate(a[0], a[1], a[2]),
  );
}

// ---- parts -------------------------------------------------------------------

/** A trampled earth mound with rounded corners, rim stones and worn patches. */
export function earth(p, size, o = {}) {
  const color = o.color || MUD;
  const half = size / 2 - 0.1;
  const n = 28;
  const worn = Array.from({ length: n }, () => p.rnd() * 0.05);
  const edge = (j, grow) => {
    const s = Math.sin((j / n) * TAU);
    const c = Math.cos((j / n) * TAU);
    const r = (half * (grow - worn[j % n])) / (Math.abs(s) ** 5 + Math.abs(c) ** 5) ** 0.2;
    return [s * r, c * r];
  };
  const ring = (grow, y) =>
    Array.from({ length: n + 1 }, (_, j) => {
      const [x, z] = edge(j, grow);
      return [x, y, z];
    });
  p.body.push(sheet([ring(1.04, -0.5), ring(1.04, 0), ring(1.01, PT - 0.05), ring(0.95, PT), ring(0, PT)], (i, j) => black(color, i < 2 ? 0.34 : i < 3 ? 0.18 : hash(j * 7 + size) * 0.05)));
  for (let i = 0; i < size * 4; i++) {
    const a = p.rnd() * TAU;
    const d = Math.sqrt(p.rnd()) * half * 0.86;
    const r = 0.14 + p.rnd() * 0.2;
    const tint = p.rnd() < 0.5 ? black(color, 0.14) : mix(color, '#b48f5e', 0.35);
    p.body.push(cyl(r, r * 1.05, 0.02, 7, tint, { x: Math.sin(a) * d, y: PT + 0.001 + i * 0.0004, z: Math.cos(a) * d, sz: 0.7, ry: a * 5 }));
  }
  for (let i = 0; i < size * 5; i++) {
    const j = Math.floor(p.rnd() * n);
    const [x, z] = edge(j, 1.0);
    p.body.push(dodeca(0.05 + p.rnd() * 0.055, p.rnd() > 0.5 ? C.rock : C.rockDark, { x, y: 0.05, z, sy: 0.75, ry: j }));
  }
}

/**
 * Hide panels: team colour, with bare hides at the `plain` positions. Every
 * other course is a little darker, like overlapping skins.
 */
export const hides = (tc, plain = []) => (row, panel) => {
  const bare = plain.indexOf(panel);
  const base = bare >= 0 ? (bare % 2 ? HIDE_PALE : HIDE) : panel % 2 ? mix(tc.main, tc.dark, 0.22) : tc.main;
  return row % 2 ? black(base, 0.13) : base;
};

/** A round tent roof: `n` hides sagging between bent spars, with a ragged hem. */
export function tentRoof(p, o) {
  const { x = 0, y = 0, z = 0, r, top = 0.06, h, n = 10, rows = 4, curve = 1.35, turn = -0.5, rag = 0.07, spar = 0.024, color, list = p.body } = o;
  const sag = Math.cos(Math.PI / n) * 0.965;
  const at = (j, f, out = 0) => {
    const a = ((j / 2 + turn) / n) * TAU;
    const d = (top + (r - top) * (1 - f) ** curve) * (j % 2 ? sag : 1) + out;
    return [x + Math.sin(a) * d, y + h * f, z + Math.cos(a) * d];
  };
  const hem = Array.from({ length: n * 2 }, (_, j) => (j % 2 ? 0.5 + p.rnd() * 0.5 : p.rnd() * 0.25) * rag);
  const grid = [];
  for (let i = 0; i <= rows; i++) {
    const row = [];
    for (let j = 0; j <= n * 2; j++) {
      const q = at(j, i / rows);
      if (i === 0) q[1] -= hem[j % (n * 2)];
      row.push(q);
    }
    grid.push(row);
  }
  list.push(sheet(grid, (i, j) => color(i, j >> 1)));
  const mid = [x, y + 0.04, z];
  list.push(sheet([grid[0].map(() => mid), grid[0]], () => GLOOM));
  list.push(sheet([grid[rows], grid[rows].map(() => [x, y + h, z])], () => LOG_DARK));
  if (!spar) return;
  for (let j = 0; j < n * 2; j += 2) {
    const pts = [at(j, 0, 0.09)];
    pts[0][1] -= 0.05;
    for (let i = 0; i <= rows; i++) pts.push(at(j, i / rows, 0.008));
    horn(list, pts, spar, spar * 0.8, { segs: 4, color: LOG, base: LOG_PALE });
  }
}

/**
 * A long tent: hides slung over a ridge pole that sweeps up at both ends, with
 * crossed poles standing out over the gables. Ridge along local X, turned by ry.
 */
export function longTent(p, o) {
  const { x = 0, y = 0, z = 0, w, d, h, lift = 0.25, n = 6, rows = 3, ry = 0, curve = 1.3, rag = 0.07, color, end = black(HIDE, 0.25), poles = 0.3 } = o;
  const cols = n * 2;
  const at = (i, side, f, out = 0) => {
    const u = (i / cols) * 2 - 1;
    const eave = lift * 0.3 * u * u;
    const ridge = h + lift * u * u;
    const sag = i % 2 ? 0.045 * (1 - f * 0.5) : 0;
    return [(u * w) / 2, eave + (ridge - eave) * f ** curve - sag + out, side * (d / 2) * (1 - f)];
  };
  const g = [];
  const grids = [1, -1].map((side) => {
    const grid = [];
    for (let k = 0; k <= rows; k++) {
      const row = [];
      for (let i = 0; i <= cols; i++) {
        const q = at(i, side, k / rows);
        if (k === 0) q[1] -= rag * (i % 2 ? 0.5 + p.rnd() * 0.5 : p.rnd() * 0.3);
        row.push(q);
      }
      grid.push(row);
    }
    return grid;
  });
  const [front, back] = grids;
  g.push(sheet(front, (k, i) => color(k, i >> 1)));
  g.push(sheet(back.map((row) => [...row].reverse()), (k, i) => color(k, (cols - 1 - i) >> 1)));
  g.push(sheet(front.map((row, k) => [row[cols], back[k][cols]]), () => end), sheet(front.map((row, k) => [back[k][0], row[0]]), () => end));
  g.push(sheet(front[0].map((q, i) => [q, back[0][i]]), () => GLOOM));
  // Spars over the hides, the ridge pole, and crossed poles at the gables.
  for (let i = 2; i < cols; i += 2) {
    for (const side of [1, -1]) {
      const pts = [];
      for (let k = 0; k <= rows; k++) pts.push(at(i, side, k / rows, 0.012));
      pts[0][2] += side * 0.05;
      horn(g, pts, 0.022, 0.018, { segs: 4, color: LOG, base: LOG_PALE, alongZ: true });
    }
  }
  const ridge = [];
  for (let i = 0; i <= cols; i += 2) ridge.push(at(i, 1, 1, 0.02));
  ridge.unshift([-w / 2 - 0.16, ridge[0][1] + 0.09, 0]);
  ridge.push([w / 2 + 0.16, ridge[ridge.length - 1][1] + 0.09, 0]);
  horn(g, ridge, 0.035, 0.035, { segs: 5, color: LOG, base: LOG });
  if (poles) {
    for (const i of [0, cols]) {
      for (const side of [1, -1]) {
        const a = at(i, side, 0);
        const b = at(i, side, 1);
        const px = a[0] * 1.012;
        const k = 1 + poles / Math.hypot(b[1] - a[1], a[2]);
        log(g, [px + side * 0.012, a[1] - 0.12, a[2] * 1.12], [px + side * 0.012, a[1] + (b[1] - a[1]) * k, a[2] * (1 - k)], 0.036, 0.026, LOG_PALE, { point: 0.1, tip: BONE });
      }
    }
  }
  p.body.push(place(g, { x, y, z, ry }));
}

/** A row of upright logs of uneven height from (x0, z0) to (x1, z1). */
export function logWall(p, x0, z0, x1, z1, y0, y1, o = {}) {
  const r = o.r || 0.07;
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / (r * (o.gap || 1.85))));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const z = z0 + ((z1 - z0) * i) / n;
    const top = y1 + (p.rnd() - 0.5) * (o.uneven ?? 0.03);
    const lean = o.point ? (p.rnd() - 0.5) * 0.05 : 0;
    log(p.body, [x, y0, z], [x + lean, top, z + lean], r, r * 0.92, p.rnd() < 0.4 ? LOG_DARK : LOG, { point: o.point, shade: (p.rnd() - 0.5) * 0.16 });
  }
}

/** Sharpened stakes lashed to two rails. */
export function palisade(p, x0, z0, x1, z1, h) {
  logWall(p, x0, z0, x1, z1, -0.12, PT + h, { r: 0.055, gap: 2.1, uneven: 0.12, point: 0.14 });
  const ox = z1 === z0 ? 0 : x0 > 0 ? -0.06 : 0.06;
  const oz = x1 === x0 ? 0 : z0 > 0 ? -0.06 : 0.06;
  log(p.body, [x0 + ox, PT + h * 0.6, z0 + oz], [x1 + ox, PT + h * 0.6, z1 + oz], 0.024, 0.024, LOG_PALE);
}

/** A round wall of upright logs; skip(angle) leaves gaps (0 is the front). */
export function roundWall(p, x, z, r, y0, y1, n, skip) {
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU - Math.PI;
    if (skip?.(a)) continue;
    const s = Math.sin(a);
    const c = Math.cos(a);
    const rr = (Math.PI * r) / n + 0.006;
    log(p.body, [x + s * r, y0, z + c * r], [x + s * r, y1, z + c * r], rr, rr, i % 3 ? LOG : LOG_DARK, { shade: (p.rnd() - 0.5) * 0.18 });
  }
}

/** A dark doorway facing the camera, lit from inside, with a drawn-back hide. */
export function doorway(p, x, z, w, h, color) {
  p.body.push(box(w, h, 0.08, GLOOM, { x, y: PT + h / 2, z }));
  p.glow.push(archAt('S', x + w * 0.1, z, 0.038, w * 0.6, h * 0.62, 0.02, EMBER, PT), archAt('S', x + w * 0.1, z, 0.044, w * 0.36, h * 0.36, 0.02, GLOW.flameCore, PT));
  for (const s of [-1, 1]) log(p.body, [x + s * (w / 2 + 0.03), PT - 0.05, z + 0.05], [x + s * (w / 2 - 0.01), PT + h + 0.06, z + 0.05], 0.05, 0.042, LOG_PALE);
  log(p.body, [x - w / 2 - 0.12, PT + h, z + 0.08], [x + w / 2 + 0.12, PT + h + 0.02, z + 0.08], 0.045, 0.045, LOG_PALE, { cut: true });
  const g = new THREE.BoxGeometry(w * 0.34, h * 0.92, 0.02, 2, 3, 1).toNonIndexed();
  g.translate(0, -h * 0.46, 0);
  p.cloth.push(clothGeo(g, color, { x: x - w * 0.32, y: PT + h - 0.02, z: z + 0.075 }, 0.03, (gx, gy) => -gy / h));
}

/** A lit gap in a hide or log wall. */
export function peephole(p, x, y, z, ry, s = 0.1) {
  const at = (o) => ({ x: x + Math.sin(ry) * o, y, z: z + Math.cos(ry) * o });
  p.body.push(place([box(s * 1.7, s * 1.7, 0.05, LOG_PALE, { rz: Math.PI / 4 })], { ...at(0.01), ry }));
  p.glow.push(place([box(s, s, 0.05, GLOW.win, { rz: Math.PI / 4 })], { ...at(0.022), ry }));
}

/** A horned beast's skull looking along +z, about `s` across the brow. */
export function skull(p, x, y, z, s, o = {}) {
  const g = [
    ico(0.48, 1, BONE, { y: 0.1, sy: 0.82, sz: 0.8 }),
    box(0.46, 0.5, 0.42, BONE, { y: -0.28, z: 0.24, rx: 0.25, shade: -0.06 }),
    box(0.3, 0.16, 0.06, GLOOM, { y: -0.36, z: 0.46, rx: 0.25 }),
  ];
  for (const k of [-1, 1]) {
    g.push(ico(0.15, 0, GLOOM, { x: k * 0.21, y: 0.02, z: 0.33 }));
    g.push(cone(0.05, 0.2, 4, BONE, { x: k * 0.15, y: -0.58, z: 0.36, rx: Math.PI }));
    if (o.horns !== false) horn(g, bend([k * 0.36, 0.22, 0], [k * 1.15, 0.12, 0.05], [k * 1.18, 0.95, 0.2], 4), 0.15, 0.02, { segs: 5 });
  }
  p.body.push(place(g, { x, y, z, s, rx: o.rx || 0, ry: o.ry || 0 }));
}

/** An iron fire bowl on crooked legs. */
export function brazier(p, x, z, h, k = 1) {
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.5;
    log(p.body, [x + Math.sin(a) * 0.14 * k, PT - 0.03, z + Math.cos(a) * 0.14 * k], [x - Math.sin(a) * 0.05 * k, PT + h, z - Math.cos(a) * 0.05 * k], 0.02, 0.018, LOG_DARK, { segs: 5 });
  }
  const y = PT + h;
  p.body.push(cyl(0.15 * k, 0.08 * k, 0.11 * k, 8, C.ironDark, { x, y, z }));
  p.glow.push(ico(0.11 * k, 0, GLOW.flameCore, { x, y: y + 0.07 * k, z, sy: 0.6 }), cone(0.08 * k, 0.24 * k, 5, GLOW.flame, { x, y: y + 0.19 * k, z }));
  p.fx.torches.push([x, y + 0.24 * k, z, 1.35 * k]);
}

/** A ragged war banner with claw marks, hung from a pole tipped with bone. */
export function warBanner(p, x, z, h, w, drop) {
  const { tc } = p;
  const yTop = PT + h - 0.08;
  log(p.body, [x, PT - 0.1, z], [x, PT + h, z], 0.034, 0.024, LOG_DARK, { point: 0.16, tip: BONE });
  log(p.body, [x - w / 2 - 0.08, yTop, z + 0.035], [x + w / 2 + 0.08, yTop, z + 0.035], 0.02, 0.02, LOG_PALE, { segs: 5 });
  const weight = (gx, gy) => -gy / drop;
  const g = new THREE.BoxGeometry(w, drop, 0.014, 4, 5, 1).toNonIndexed();
  g.translate(0, -drop / 2, 0);
  const tatter = [-0.02, 0.13, -0.05, 0.1, -0.1].map((t) => t * drop);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < -drop * 0.99) pos.setY(i, pos.getY(i) + tatter[Math.round((pos.getX(i) / w + 0.5) * 4)]);
  p.cloth.push(clothGeo(g, tc.main, { x, y: yTop, z: z + 0.055 }, 0.05, weight));
  for (const k of [-1, 0, 1]) {
    const m = new THREE.BoxGeometry(w * 0.13, drop * 0.48, 0.012, 1, 3, 1).toNonIndexed();
    const mp = m.attributes.position;
    for (let i = 0; i < mp.count; i++) {
      const f = mp.getY(i) / (drop * 0.24);
      mp.setX(i, mp.getX(i) * (Math.abs(f) > 0.9 ? 0.15 : 1) + f * w * 0.1 + k * w * 0.24);
    }
    m.translate(0, -drop * 0.46, 0);
    p.cloth.push(clothGeo(m, tc.light, { x, y: yTop, z: z + 0.064 }, 0.05, weight));
  }
}

/** An axe standing up from the origin, one unit long, its blade toward +x. */
function axe(p, t, double) {
  const blade = [
    [0.02, 0.26],
    [0.2, 0.42],
    [0.34, 0.2],
    [0.35, 0],
    [0.22, -0.24],
    [0.02, -0.08],
  ];
  const g = [cyl(0.03, 0.036, 1.08, 5, LOG_PALE, { y: 0.54 }), prism(blade, 0.05, BLADE, { y: 0.74 }), box(0.13, 0.3, 0.09, C.ironDark, { y: 0.83 })];
  if (double) g.push(prism(blade.map(([x, y]) => [-x, y]).reverse(), 0.05, BLADE, { y: 0.74 }));
  else g.push(cone(0.06, 0.2, 4, C.iron, { x: -0.14, y: 0.83, rz: Math.PI / 2 }));
  p.body.push(place(g, t));
}

/** A squealing dinner. The head goes into the cloth part, so it roots about. */
function hog(p, x, z, ry, s, color) {
  const dark = black(color, 0.38);
  const body = [
    ico(0.33, 1, color, { y: 0.4, sx: 0.88, sy: 0.86, sz: 1.35 }),
    box(0.09, 0.14, 0.62, dark, { y: 0.68, z: 0.02 }),
    box(0.05, 0.05, 0.14, dark, { y: 0.5, z: -0.48, rx: 0.8 }),
  ];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) body.push(box(0.13, 0.26, 0.13, dark, { x: sx * 0.17, y: 0.13, z: sz * 0.24 }));
  const head = [
    ico(0.24, 1, color, { y: 0.42, z: 0.52, sz: 1.1 }),
    cyl(0.1, 0.13, 0.18, 6, mix(color, '#f0a898', 0.55), { y: 0.35, z: 0.78, rx: Math.PI / 2 }),
  ];
  for (const k of [-1, 1]) {
    head.push(cone(0.09, 0.2, 4, dark, { x: k * 0.17, y: 0.63, z: 0.46, rz: -k * 0.5 }));
    head.push(cone(0.035, 0.16, 4, BONE, { x: k * 0.13, y: 0.38, z: 0.76, rz: -k * 0.5 }));
    head.push(box(0.05, 0.05, 0.03, GLOOM, { x: k * 0.13, y: 0.5, z: 0.73 }));
  }
  const at = { x, y: PT, z, ry, s };
  p.body.push(place(body, at));
  const g = place(head, at);
  const wave = new Float32Array(g.attributes.position.count * 4);
  const beat = 0.5 + p.rnd() * 0.5; // also the phase, so the hogs don't nod in step
  for (let i = 0; i < wave.length; i += 4) {
    wave[i + 1] = (0.085 * s) / beat;
    wave[i + 3] = beat;
  }
  g.setAttribute('aWave', new THREE.BufferAttribute(wave, 4));
  p.cloth.push(g);
}

/** A stack of raw logs lying along X. */
export function logPile(p, x, z, rows, len, r) {
  for (let layer = 0; layer < rows; layer++) {
    for (let i = 0; i < rows - layer; i++) {
      const l = len - p.rnd() * 0.16;
      const zz = z + (i - (rows - layer - 1) / 2) * r * 2.08;
      const y = PT + r + layer * r * 1.72;
      const x0 = x - l / 2 + (p.rnd() - 0.5) * 0.08;
      log(p.body, [x0, y, zz], [x0 + l, y, zz], r, r * 0.92, p.rnd() < 0.5 ? LOG_PALE : LOG, { cut: true, segs: 7 });
    }
  }
}

// ---- the buildings -----------------------------------------------------------

function buildHall(p) {
  const { tc } = p;
  earth(p, 4);
  // A round log hall under two tiers of hides.
  const hz = -0.32;
  const R = 1.22;
  const top = 0.95;
  p.body.push(cyl(R, R, top - PT, 20, black(MUD, 0.3), { y: (PT + top) / 2, z: hz }));
  roundWall(p, 0, hz, R, PT - 0.05, top, 36, (a) => Math.abs(a) < 0.3);
  p.body.push(cyl(R + 0.125, R + 0.125, 0.05, 24, ROPE, { y: 0.5, z: hz }));
  for (const a of [-1.15, -0.72, 0.72, 1.15]) peephole(p, Math.sin(a) * (R + 0.1), 0.62, hz + Math.cos(a) * (R + 0.1), a, 0.11);
  tentRoof(p, { z: hz, y: 0.86, r: 1.66, top: 0.5, h: 1.2, n: 12, rows: 5, rag: 0.1, spar: 0.03, color: hides(tc, [3, 7, 10]) });
  p.body.push(cyl(0.46, 0.5, 0.36, 12, GLOOM, { y: 2.16, z: hz }));
  roundWall(p, 0, hz, 0.5, 2.0, 2.34, 12);
  tentRoof(p, { z: hz, y: 2.26, r: 0.92, top: 0.07, h: 0.68, n: 8, rows: 3, color: hides(tc, [5]) });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.4;
    const s = Math.sin(a);
    const c = Math.cos(a);
    log(p.body, [s * 0.1, 2.82, hz + c * 0.1], [-s * 0.16, 3.12 + (i % 2) * 0.08, hz - c * 0.16], 0.026, 0.02, LOG_PALE, { point: 0.1, tip: BONE });
  }
  log(p.body, [0, 2.8, hz], [0, 3.42, hz], 0.024, 0.016, LOG_DARK);
  flagAt(p, 0.012, 3.42, hz, 0.46, 0.22, tc.main, { stripe: tc.light });
  p.fx.chimneys.push([0.3, 2.55, hz - 0.25, 0]);
  // The ribs of something enormous claw up over the roof.
  for (const [a, d] of [
    [0.82, 1.98],
    [1.72, 1.76],
    [2.62, 1.92],
  ]) {
    for (const k of [-1, 1]) {
      const s = Math.sin(a) * k;
      const c = Math.cos(a);
      horn(p.body, bend([s * d, PT - 0.12, c * d], [s * (d + 0.22), 1.9, c * (d + 0.22) - 0.05], [s * 0.86, 2.42, hz + c * 0.86], 7), 0.135, 0.02, { segs: 7 });
      p.body.push(cyl(0.155, 0.165, 0.07, 7, ROPE, { x: s * (d + 0.02), y: PT + 0.12, z: c * (d + 0.02) }));
      for (let i = 0; i < 3; i++) p.body.push(dodeca(0.09 + p.rnd() * 0.04, C.rockDark, { x: s * d + (i - 1) * 0.13, y: PT + 0.02, z: c * d + 0.1 - (i % 2) * 0.05, sy: 0.7, ry: i }));
    }
  }
  // Porch with the chieftain's trophy over the door.
  doorway(p, 0, 1.12, 0.62, 0.66, tc.dark);
  for (const s of [-1, 1]) log(p.body, [s * 0.56, PT - 0.05, 1.74], [s * 0.5, 0.84, 1.7], 0.055, 0.045, LOG_PALE);
  longTent(p, { z: 1.3, y: 0.82, w: 1.06, d: 1.36, h: 0.52, lift: 0.1, n: 3, rows: 3, ry: Math.PI / 2, color: hides(tc, [1]), poles: 0.22 });
  skull(p, 0, 1.2, 1.9, 0.36, { rx: -0.35 });
  for (const s of [-1, 1]) {
    brazier(p, s * 0.82, 1.66, 0.34);
    warBanner(p, s * 1.24, 1.7, 1.25, 0.34, 0.66);
  }
  // Takings by the door: gold on one side, lumber on the other.
  p.body.push(box(0.32, 0.18, 0.2, C.wood, { x: -1.68, y: PT + 0.09, z: 0.66, ry: 0.35 }), box(0.34, 0.03, 0.22, C.ironDark, { x: -1.68, y: PT + 0.12, z: 0.66, ry: 0.35 }));
  p.body.push(ico(0.13, 0, C.gold, { x: -1.68, y: PT + 0.18, z: 0.66, sx: 1.1, sy: 0.5 }), ico(0.11, 0, C.gold, { x: -1.62, y: PT + 0.02, z: 0.9, sy: 0.5 }), ico(0.05, 0, C.goldDark, { x: -1.76, y: PT + 0.03, z: 0.88 }));
  for (let i = 0; i < 3; i++) log(p.body, [1.6 + (i % 2) * 0.17 + (i === 2 ? 0.08 : 0), PT + 0.08 + (i === 2 ? 0.14 : 0), 0.3], [1.6 + (i % 2) * 0.17 + (i === 2 ? 0.08 : 0), PT + 0.08 + (i === 2 ? 0.14 : 0), 0.86], 0.08, 0.08, LOG, { cut: true });
  p.fx.fires.push([-0.8, 1.5, 0.1], [0.75, 1.5, -0.5], [0.1, 2.75, hz], [-0.3, 1.35, 0.9], [0.95, 1.25, 0.35], [-0.7, 1.75, -0.8]);
  p.core = { x0: -R, x1: R, z0: hz - R, z1: hz + R, top, round: R };
}

function buildPen(p) {
  const { tc } = p;
  earth(p, 2);
  // The swineherd's hut.
  const hx = -0.36;
  const hz = -0.4;
  p.body.push(cyl(0.38, 0.42, 0.46, 10, black(MUD, 0.12), { x: hx, y: PT + 0.23, z: hz }));
  roundWall(p, hx, hz, 0.42, PT - 0.05, 0.52, 14, (a) => Math.abs(a - 0.35) < 0.4);
  const door = 0.35;
  p.body.push(place([box(0.22, 0.34, 0.05, GLOOM, { y: 0.17 })], { x: hx + Math.sin(door) * 0.42, y: PT, z: hz + Math.cos(door) * 0.42, ry: door }));
  p.glow.push(place([box(0.13, 0.17, 0.02, EMBER, { y: 0.1 })], { x: hx + Math.sin(door) * 0.448, y: PT, z: hz + Math.cos(door) * 0.448, ry: door }));
  peephole(p, hx + Math.sin(-0.75) * 0.47, 0.42, hz + Math.cos(-0.75) * 0.47, -0.75, 0.07);
  tentRoof(p, { x: hx, z: hz, y: 0.55, r: 0.62, h: 0.62, top: 0.05, n: 8, rows: 3, color: hides(tc, [2, 6]) });
  for (const [dx, dz] of [
    [0.1, 0.08],
    [-0.12, 0.04],
    [0.02, -0.12],
  ]) {
    log(p.body, [hx - dx * 0.5, 1.12, hz - dz * 0.5], [hx + dx, 1.34, hz + dz], 0.016, 0.012, LOG_PALE, { point: 0.05, tip: BONE, segs: 5 });
  }
  p.fx.chimneys.push([hx - 0.05, 1.2, hz - 0.08, 0]);
  // Wallow, trough and the hogs.
  p.body.push(cyl(0.46, 0.5, 0.03, 11, '#4e3621', { x: 0.3, y: PT + 0.012, z: 0.42, sx: 1.05, sz: 0.72, ry: 0.2 }), cyl(0.36, 0.38, 0.03, 11, '#5f4630', { x: 0.32, y: PT + 0.018, z: 0.43, sx: 1.05, sz: 0.68 }));
  hog(p, 0.34, 0.34, 0.7, 0.42, '#b9755c');
  hog(p, -0.3, 0.52, -2.2, 0.36, '#8d6248');
  hog(p, 0.46, -0.32, 2.7, 0.4, '#a26a52');
  hog(p, 0.62, 0.66, -0.9, 0.22, '#d3937d');
  hog(p, 0.08, 0.7, 1.4, 0.22, '#d3937d');
  log(p.body, [0.18, PT + 0.05, -0.66], [0.76, PT + 0.05, -0.66], 0.09, 0.09, LOG, { cut: true });
  p.body.push(box(0.46, 0.02, 0.11, '#9aa04a', { x: 0.47, y: PT + 0.135, z: -0.66 }));
  // A crooked fence, and a gate between two tusks.
  const fence = (x0, z0, x1, z1) => {
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.25));
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const z = z0 + ((z1 - z0) * i) / n;
      log(p.body, [x, -0.12, z], [x + (p.rnd() - 0.5) * 0.06, PT + 0.2 + p.rnd() * 0.07, z + (p.rnd() - 0.5) * 0.06], 0.03, 0.026, i % 2 ? LOG : LOG_DARK, { point: 0.07, segs: 5 });
    }
    for (const [y, tilt] of [
      [0.08, 0.02],
      [0.17, -0.025],
    ]) {
      log(p.body, [x0, PT + y - tilt, z0], [x1, PT + y + tilt, z1], 0.017, 0.017, LOG_PALE, { segs: 5 });
    }
  };
  fence(-0.84, 0.12, -0.84, 0.82);
  fence(-0.84, 0.84, -0.26, 0.84);
  fence(0.12, 0.84, 0.84, 0.84);
  fence(0.86, 0.78, 0.86, -0.82);
  fence(0.8, -0.85, 0.16, -0.85);
  for (const s of [-1, 1]) horn(p.body, bend([-0.07 + s * 0.2, PT - 0.08, 0.85], [-0.07 + s * 0.3, 0.55, 0.85], [-0.07 + s * 0.04, 0.72, 0.85], 5), 0.055, 0.012, { segs: 5 });
  log(p.body, [0.84, -0.12, 0.84], [0.84, PT + 0.36, 0.84], 0.034, 0.028, LOG_DARK, { segs: 5 });
  skull(p, 0.84, PT + 0.4, 0.86, 0.14, { horns: false });
  log(p.body, [hx, 1.1, hz], [hx, 1.42, hz], 0.016, 0.012, LOG_DARK, { segs: 5 });
  flagAt(p, hx + 0.01, 1.42, hz, 0.3, 0.15, tc.main, { shape: 'pennant' });
  p.fx.fires.push([hx, 0.95, hz + 0.1], [hx + 0.3, 0.72, hz + 0.2], [0.5, 0.3, -0.6]);
  p.core = { x0: hx - 0.42, x1: hx + 0.42, z0: hz - 0.42, z1: hz + 0.42, top: 0.58, round: 0.4 };
}

function buildWarCamp(p) {
  const { tc } = p;
  earth(p, 3);
  p.body.push(cyl(0.72, 0.76, 0.02, 12, black(MUD, 0.2), { x: 0.05, y: PT + 0.012, z: 0.72, sx: 1.25, sz: 0.72 }));
  // Longhouse.
  const x0 = -1.22;
  const x1 = 1.22;
  const z0 = -1.26;
  const z1 = -0.16;
  const top = 0.84;
  p.body.push(box(x1 - x0, top - PT, z1 - z0, black(MUD, 0.3), { x: 0, y: (PT + top) / 2, z: (z0 + z1) / 2 }));
  logWall(p, x0, z1, -0.72, z1, PT - 0.05, top);
  logWall(p, -0.02, z1, x1, z1, PT - 0.05, top);
  logWall(p, x0, z0, x0, z1 - 0.13, PT - 0.05, top);
  logWall(p, x1, z0, x1, z1 - 0.13, PT - 0.05, top);
  for (const x of [0.3, 0.86]) peephole(p, x, 0.55, z1 + 0.07, 0, 0.1);
  peephole(p, x0 - 0.07, 0.55, -0.7, -Math.PI / 2, 0.1);
  longTent(p, { z: (z0 + z1) / 2, y: 0.78, w: 2.74, d: 1.56, h: 0.86, lift: 0.34, n: 7, rows: 4, rag: 0.1, color: hides(tc, [1, 4]), poles: 0.34 });
  // Gatehouse: two war axes crossed behind a skull.
  const gx = -0.37;
  doorway(p, gx, z1 + 0.06, 0.52, 0.6, tc.dark);
  for (const s of [-1, 1]) log(p.body, [gx + s * 0.44, PT - 0.05, z1 + 0.3], [gx + s * 0.38, 1.24, z1 + 0.22], 0.055, 0.045, LOG_PALE, { point: 0.14, tip: BONE });
  log(p.body, [gx - 0.52, 1.02, z1 + 0.27], [gx + 0.52, 1.02, z1 + 0.27], 0.045, 0.045, LOG_PALE, { cut: true });
  for (const s of [-1, 1]) axe(p, { x: gx - s * 0.36, y: 0.86, z: z1 + 0.36 + s * 0.03, rx: -0.3, rz: -0.72, ry: s < 0 ? Math.PI : 0, s: 1.02 });
  skull(p, gx, 1.2, z1 + 0.42, 0.25, { rx: -0.3, horns: false });
  // Palisade round the drill yard, open at the front.
  palisade(p, -1.34, 0.12, -1.34, 1.24, 0.42);
  palisade(p, 1.34, 0.02, 1.34, 1.24, 0.42);
  palisade(p, -1.26, 1.33, -0.6, 1.33, 0.32);
  palisade(p, 0.42, 1.33, 1.26, 1.33, 0.32);
  for (const x of [-0.5, 0.32]) warBanner(p, x, 1.32, 1.3, 0.32, 0.6);
  // Throwing target: a slice of trunk with axes in it.
  {
    const bx = 0.98;
    const bz = 0.62;
    for (const s of [-1, 1]) log(p.body, [bx + s * 0.22, PT - 0.03, bz - 0.12], [bx + s * 0.1, PT + 0.5, bz - 0.04], 0.028, 0.024, LOG_DARK, { segs: 5 });
    const tilt = Math.PI / 2 - 0.3;
    for (const [r, d, c] of [
      [0.27, 0.12, LOG_DARK],
      [0.235, 0.13, CUT],
      [0.17, 0.14, tc.main],
      [0.1, 0.15, HIDE_PALE],
      [0.045, 0.16, tc.dark],
    ]) {
      p.body.push(cyl(r, r, d, 12, c, { x: bx, y: PT + 0.38, z: bz, rx: tilt }));
    }
    axe(p, { x: bx + 0.2, y: PT + 0.1, z: bz + 0.2, rz: 0.5, rx: -0.3, s: 0.4 });
  }
  // Rack of axes.
  const rz = 0.42;
  for (const s of [-1, 1]) log(p.body, [-1.02 + s * 0.2, PT - 0.03, rz], [-1.02 + s * 0.2, PT + 0.42, rz], 0.03, 0.026, LOG_DARK, { point: 0.06, segs: 5 });
  log(p.body, [-1.28, PT + 0.34, rz], [-0.76, PT + 0.34, rz], 0.022, 0.022, LOG_PALE, { segs: 5 });
  for (let i = 0; i < 3; i++) axe(p, { x: -1.16 + i * 0.15, y: PT, z: rz + 0.12, rx: -0.2, s: 0.56 }, i === 1);
  // Sparring post: a spiked stump with a pot for a head.
  log(p.body, [-0.78, PT - 0.05, 0.92], [-0.78, PT + 0.46, 0.92], 0.09, 0.08, LOG, { cut: true });
  log(p.body, [-1.02, PT + 0.36, 0.94], [-0.54, PT + 0.36, 0.94], 0.024, 0.024, LOG_PALE, { segs: 5 });
  p.body.push(ico(0.1, 0, C.ironDark, { x: -0.78, y: PT + 0.54, z: 0.92 }), cone(0.04, 0.14, 5, C.iron, { x: -0.78, y: PT + 0.68, z: 0.92 }));
  p.body.push(box(0.2, 0.1, 0.02, tc.main, { x: -0.78, y: PT + 0.26, z: 1.01 }));
  // Bonfire.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    p.body.push(dodeca(0.06, C.rockDark, { x: 0.14 + Math.sin(a) * 0.2, y: PT + 0.03, z: 0.6 + Math.cos(a) * 0.2, sy: 0.7 }));
    log(p.body, [0.14 + Math.sin(a + 0.5) * 0.15, PT, 0.6 + Math.cos(a + 0.5) * 0.15], [0.14, PT + 0.24, 0.6], 0.024, 0.018, LOG_DARK, { segs: 4 });
  }
  p.glow.push(ico(0.11, 0, GLOW.flameCore, { x: 0.14, y: PT + 0.1, z: 0.6, sy: 0.8 }), cone(0.08, 0.28, 5, GLOW.flame, { x: 0.14, y: PT + 0.26, z: 0.6 }));
  p.fx.torches.push([0.14, PT + 0.28, 0.6, 1.8]);
  p.fx.fires.push([-0.8, 1.35, -0.5], [0.6, 1.35, -0.6], [-0.1, 1.6, -0.8], [1.05, 1.4, -0.4], [-1.1, 1.0, -0.1]);
  p.core = { x0, x1, z0, z1, top };
}

function buildSawPit(p) {
  const { tc } = p;
  earth(p, 3, { color: mix(MUD, '#c39a63', 0.25) });
  // An open drying shed, gable to the front so it can't be taken for the war camp.
  const x0 = -1.28;
  const x1 = 0.36;
  const z0 = -1.24;
  const z1 = -0.2;
  const top = 0.84;
  logWall(p, x0 + 0.02, z0 + 0.04, x1 - 0.02, z0 + 0.04, PT - 0.05, top);
  for (const x of [x0 + 0.04, (x0 + x1) / 2, x1 - 0.04]) log(p.body, [x + 0.03, PT - 0.05, z1 + 0.02], [x - 0.02, top + 0.02, z1], 0.055, 0.045, LOG_PALE);
  longTent(p, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, y: 0.78, w: 1.42, d: 2.0, h: 0.9, lift: 0.16, n: 4, rows: 4, ry: Math.PI / 2, rag: 0.09, color: hides(tc, [1]), poles: 0.34 });
  {
    // A shield with a boss on the gable, between two saw blades worn past use.
    const x = (x0 + x1) / 2;
    const z = (z0 + z1) / 2 + 0.72;
    for (const s of [-1, 1]) p.body.push(box(0.5, 0.09, 0.02, C.iron, { x: x + s * 0.2, y: 1.06, z, rz: s * 0.62 }));
    p.body.push(cyl(0.2, 0.2, 0.03, 10, LOG_DARK, { x, y: 1.14, z: z + 0.015, rx: Math.PI / 2 }), cyl(0.165, 0.165, 0.05, 10, tc.main, { x, y: 1.14, z: z + 0.015, rx: Math.PI / 2 }));
    p.body.push(cone(0.06, 0.12, 6, BONE, { x, y: 1.14, z: z + 0.09, rx: Math.PI / 2 }));
  }
  for (let k = 0; k < 6; k++) {
    for (let i = 0; i < 3; i++) p.body.push(box(1.3 - p.rnd() * 0.1, 0.05, 0.17, CUT, { x: (x0 + x1) / 2, y: PT + 0.04 + k * 0.075, z: -0.72 + i * 0.2, shade: (p.rnd() - 0.5) * 0.22 }));
  }
  // Raw trunks waiting their turn, held by stakes.
  logPile(p, 0.94, -0.72, 3, 0.96, 0.155);
  for (const z of [-1.24, -0.2]) for (const x of [0.66, 1.2]) log(p.body, [x, PT - 0.05, z], [x, PT + 0.42, z], 0.035, 0.03, LOG_PALE, { point: 0.09, segs: 5 });
  // The pit: a timbered trench with a trunk across it and a great rip saw.
  const pz = 0.66;
  const px = 0.12;
  p.body.push(box(1.5, 0.05, 0.66, GLOOM, { x: px, y: PT + 0.002, z: pz }));
  for (const s of [-1, 1]) {
    log(p.body, [px - 0.86, PT + 0.05, pz + s * 0.38], [px + 0.86, PT + 0.05, pz + s * 0.38], 0.07, 0.065, LOG, { cut: true });
    log(p.body, [px + s * 0.76, PT + 0.13, pz - 0.46], [px + s * 0.76, PT + 0.13, pz + 0.46], 0.075, 0.075, LOG_PALE, { cut: true });
  }
  const ly = PT + 0.37;
  log(p.body, [px - 0.98, ly, pz], [px + 0.02, ly, pz], 0.175, 0.17, LOG_DARK, { segs: 9, cut: true });
  // The half already sawn: two slabs with a gap between them.
  for (const s of [-1, 1]) p.body.push(box(0.96, 0.26, 0.12, CUT, { x: px + 0.5, y: ly, z: pz + s * 0.085, shade: s < 0 ? -0.08 : 0 }), box(0.96, 0.18, 0.02, LOG_DARK, { x: px + 0.5, y: ly, z: pz + s * 0.155 }));
  // Saw frame behind the trunk, with the blade hanging in front of its beam.
  const bx = px + 0.1;
  for (const s of [-1, 1]) {
    log(p.body, [bx + s * 0.58, PT - 0.05, pz - 0.36], [bx + s * 0.4, 1.68, pz - 0.18], 0.055, 0.042, LOG_PALE, { point: 0.12, tip: BONE });
    log(p.body, [bx + s * 0.54, PT + 0.5, pz - 0.32], [bx + s * 0.1, 1.5, pz - 0.2], 0.025, 0.025, LOG, { segs: 5 });
  }
  log(p.body, [bx - 0.62, 1.56, pz - 0.2], [bx + 0.62, 1.56, pz - 0.2], 0.05, 0.05, LOG_PALE, { cut: true });
  for (const s of [-1, 1]) log(p.body, [bx + s * 0.13, 1.56, pz - 0.18], [bx + s * 0.13, 1.42, pz], 0.012, 0.012, ROPE, { segs: 4 });
  {
    const H = 1.0;
    const W = 0.3;
    const teeth = [[W / 2, H / 2]];
    for (let i = 0; i < 7; i++) {
      const y = H / 2 - (i / 7) * H;
      teeth.push([W / 2 + 0.1, y - H / 7], [W / 2, y - H / 7]);
    }
    const outline = [[-W / 2, H / 2 - 0.05], [-W / 2, -H / 2 + 0.05], [-W * 0.3, -H / 2], ...teeth.reverse(), [-W * 0.3, H / 2]];
    p.spin.push(prism(outline, 0.028, BLADE, {}), box(W * 0.4, H * 0.72, 0.034, C.steel, { x: -0.06 }));
    log(p.spin, [-0.34, H / 2 + 0.02, 0], [0.34, H / 2 + 0.02, 0], 0.036, 0.036, LOG_PALE, { cut: true });
    p.spin.push(cyl(0.05, 0.05, 0.08, 6, ROPE, { x: -0.13, y: H / 2 + 0.02, rz: Math.PI / 2 }), cyl(0.05, 0.05, 0.08, 6, ROPE, { x: 0.13, y: H / 2 + 0.02, rz: Math.PI / 2 }));
    p.spinAt = [bx, 0.8, pz];
    p.stroke = 0.12;
    p.fx.saw = [bx + 0.18, ly + 0.18, pz];
  }
  // Sawdust, a stump with an axe, and slices of trunk.
  p.body.push(cone(0.24, 0.14, 8, '#dcbb80', { x: 1.12, y: PT + 0.06, z: 0.62 }), cone(0.15, 0.09, 7, '#cfab6c', { x: 0.98, y: PT + 0.04, z: 0.86 }));
  log(p.body, [0.98, PT - 0.03, 1.16], [0.98, PT + 0.18, 1.16], 0.14, 0.125, LOG_DARK, { cut: true, segs: 8 });
  axe(p, { x: 1.14, y: PT + 0.52, z: 1.14, rz: 2.55, s: 0.48 });
  for (const [x, z, r] of [
    [-0.36, 1.2, 0.12],
    [-0.12, 1.28, 0.1],
  ]) {
    log(p.body, [x, PT, z], [x, PT + 0.08, z], r, r, LOG, { cut: true, segs: 8 });
  }
  warBanner(p, -1.16, 0.98, 1.35, 0.36, 0.68);
  p.fx.fires.push([-0.85, 1.25, -0.6], [0.0, 1.25, -0.75], [0.95, 0.65, -0.7], [-0.4, 0.75, 0.66]);
  p.core = { x0, x1, z0, z1, top };
}

function buildWarForge(p) {
  const { tc } = p;
  earth(p, 3, { color: mix(MUD, '#4d443c', 0.55) });
  // A furnace of heaped black rock, glowing through its cracks like a face.
  const fx = 0.38;
  const fz = -0.42;
  const n = 11;
  const rock = ['#6a625b', '#5b544e', '#787068', '#4f4944'];
  const profile = [
    [0.95, PT - 0.1],
    [0.97, 0.42],
    [0.86, 0.82],
    [0.62, 1.14],
    [0.42, 1.42],
    [0.35, 1.92],
    [0.45, 2.2],
    [0.33, 2.22],
    [0.27, 2.1],
  ];
  const lumps = profile.map((_, i) => Array.from({ length: n }, (__, j) => (i > 5 ? 1 : 0.93 + hash(i * 31 + j * 7) * 0.13)));
  const rings = profile.map(([r, y], i) =>
    Array.from({ length: n + 1 }, (_, j) => {
      const a = ((j + (i % 2) * 0.5) / n) * TAU;
      const rr = r * lumps[i][j % n];
      return [fx + Math.sin(a) * rr, y, fz + Math.cos(a) * rr];
    }),
  );
  p.body.push(sheet(rings, (i, j) => (i > 6 ? GLOOM : rock[Math.floor(hash(i * 17 + j * 5) * 4)])));
  p.glow.push(cyl(0.3, 0.3, 0.03, 11, GLOW.forge, { x: fx, y: 2.12, z: fz }), cyl(0.17, 0.17, 0.03, 9, GLOW.forgeHot, { x: fx, y: 2.13, z: fz }));
  p.fx.chimneys.push([fx, 2.24, fz, 1]);
  for (const [a, y, r] of [
    [1.1, 0.6, 0.98],
    [-1.15, 0.65, 0.96],
    [0.5, 1.2, 0.62],
    [-0.6, 1.62, 0.44],
    [0.35, 1.7, 0.42],
  ]) {
    p.glow.push(place([box(0.035, 0.2, 0.04, GLOW.forge, { rz: 0.4 }), box(0.03, 0.14, 0.04, GLOW.forge, { x: 0.03, y: -0.13, rz: -0.5 })], { x: fx + Math.sin(a) * r, y, z: fz + Math.cos(a) * r, ry: a, rx: -0.25 }));
  }
  // The maw, its teeth, and two eyes above it.
  const mz = fz + 0.95;
  const maw = [
    [-0.36, 0],
    [0.36, 0],
    [0.4, 0.26],
    [0.24, 0.5],
    [-0.24, 0.5],
    [-0.4, 0.26],
  ];
  const scaled = (k) => maw.map(([x, y]) => [x * k, y * k]);
  p.body.push(prism(scaled(1.28), 0.34, rock[1], { x: fx, y: PT - 0.02, z: mz - 0.12 }));
  p.glow.push(prism(maw, 0.04, GLOW.forge, { x: fx, y: PT + 0.02, z: mz + 0.05 }), prism(scaled(0.55), 0.04, GLOW.forgeHot, { x: fx, y: PT + 0.03, z: mz + 0.07 }));
  for (const x of [-0.22, -0.075, 0.075, 0.22]) p.body.push(cone(0.055, 0.2, 5, BONE, { x: fx + x, y: PT + 0.44, z: mz + 0.11, rx: Math.PI }));
  for (const x of [-0.26, 0.26]) p.body.push(cone(0.05, 0.17, 5, BONE, { x: fx + x, y: PT + 0.09, z: mz + 0.12 }));
  for (const s of [-1, 1]) {
    p.body.push(place([box(0.28, 0.1, 0.12, rock[3], { rz: s * 0.45 })], { x: fx + s * 0.25, y: 1.09, z: fz + 0.74, rx: -0.4 }));
    p.glow.push(place([box(0.2, 0.075, 0.06, GLOW.forgeHot, { rz: s * 0.45 })], { x: fx + s * 0.25, y: 0.99, z: fz + 0.82, rx: -0.4 }));
    horn(p.body, bend([fx + s * 0.58, PT - 0.1, mz + 0.06], [fx + s * 0.98, 0.7, mz + 0.18], [fx + s * 0.62, 1.12, mz + 0.14], 6), 0.1, 0.015);
  }
  p.fx.forge = [fx, PT + 0.36, mz + 0.12];
  // Molten iron runs down a gutter into an axe-head mould.
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p.body.push(dodeca(0.065, rock[(i + 1) % 4], { x: fx + s * 0.13, y: PT + 0.03, z: mz + 0.18 + i * 0.11, sy: 0.7, ry: i }));
  p.glow.push(box(0.12, 0.03, 0.42, GLOW.forge, { x: fx, y: PT + 0.03, z: mz + 0.26 }), box(0.05, 0.035, 0.4, GLOW.forgeHot, { x: fx, y: PT + 0.032, z: mz + 0.26 }));
  p.body.push(box(0.56, 0.09, 0.4, rock[2], { x: fx, y: PT + 0.035, z: mz + 0.62 }));
  p.glow.push(prism([[-0.16, 0.12], [0.05, 0.06], [0.05, -0.06], [-0.16, -0.12], [-0.24, 0]], 0.02, GLOW.forge, { x: fx + 0.05, y: PT + 0.085, z: mz + 0.62, rx: -Math.PI / 2 }));
  // Smith's tent.
  const x0 = -1.3;
  const x1 = -0.42;
  const z0 = -1.22;
  const z1 = 0.06;
  const top = 0.86;
  logWall(p, x0, z0, x0, z1 - 0.02, PT - 0.05, top - 0.1);
  logWall(p, x0 + 0.13, z0, x1, z0, PT - 0.05, top - 0.1);
  p.body.push(box(x1 - x0, 0.6, 0.7, GLOOM, { x: (x0 + x1) / 2, y: PT + 0.3, z: z0 + 0.4 }));
  for (const x of [x0 + 0.03, x1 - 0.02]) log(p.body, [x, PT - 0.05, z1 + 0.06], [x, top, z1 + 0.02], 0.05, 0.042, LOG_PALE);
  longTent(p, { x: (x0 + x1) / 2 - 0.02, z: (z0 + z1) / 2 + 0.02, y: 0.8, w: 1.16, d: 1.66, h: 0.72, lift: 0.18, n: 4, rows: 4, rag: 0.09, color: hides(tc, [2]), poles: 0.3 });
  p.body.push(box(0.6, 0.06, 0.26, LOG_PALE, { x: (x0 + x1) / 2, y: PT + 0.32, z: -0.1 }));
  for (const s of [-1, 1]) log(p.body, [(x0 + x1) / 2 + s * 0.24, PT, -0.1], [(x0 + x1) / 2 + s * 0.24, PT + 0.3, -0.1], 0.03, 0.03, LOG_DARK, { segs: 5 });
  // Anvil on a boulder, with a blade in the works.
  const ax = 1.0;
  const az = 0.82;
  p.body.push(dodeca(0.2, rock[0], { x: ax, y: PT + 0.09, z: az, sy: 0.85 }), cyl(0.15, 0.17, 0.05, 7, rock[2], { x: ax, y: PT + 0.24, z: az }));
  p.metal.push(box(0.12, 0.1, 0.1, C.ironDark, { x: ax, y: PT + 0.3, z: az }), box(0.32, 0.09, 0.15, C.iron, { x: ax, y: PT + 0.39, z: az }), cone(0.06, 0.18, 6, C.iron, { x: ax + 0.24, y: PT + 0.4, z: az, rz: -Math.PI / 2 }));
  p.glow.push(box(0.2, 0.025, 0.06, GLOW.forge, { x: ax - 0.03, y: PT + 0.45, z: az + 0.01 }));
  p.fx.anvil = [ax - 0.02, PT + 0.47, az + 0.01];
  // Finished axes and a round shield against a rail, coal and a quenching tub.
  const rz = 0.62;
  for (const s of [-1, 1]) log(p.body, [-0.88 + s * 0.34, PT - 0.03, rz], [-0.88 + s * 0.34, PT + 0.4, rz], 0.03, 0.026, LOG_DARK, { point: 0.06, segs: 5 });
  log(p.body, [-1.28, PT + 0.32, rz], [-0.48, PT + 0.32, rz], 0.022, 0.022, LOG_PALE, { segs: 5 });
  for (let i = 0; i < 2; i++) axe(p, { x: -1.1 + i * 0.2, y: PT, z: rz + 0.12, rx: -0.22, s: 0.58 }, i === 0);
  p.body.push(cyl(0.19, 0.19, 0.04, 9, tc.main, { x: -0.62, y: PT + 0.2, z: rz + 0.13, rx: Math.PI / 2 - 0.3 }), cyl(0.205, 0.205, 0.03, 9, C.ironDark, { x: -0.62, y: PT + 0.197, z: rz + 0.122, rx: Math.PI / 2 - 0.3 }));
  p.body.push(cone(0.05, 0.14, 5, C.iron, { x: -0.62, y: PT + 0.23, z: rz + 0.2, rx: Math.PI / 2 - 0.3 }));
  p.body.push(cone(0.26, 0.18, 8, '#2b2826', { x: -1.02, y: PT + 0.08, z: 1.12 }));
  for (let i = 0; i < 6; i++) p.body.push(dodeca(0.045, i % 2 ? '#3a3532' : '#211e1c', { x: -1.2 + p.rnd() * 0.42, y: PT + 0.03, z: 1.02 + p.rnd() * 0.26 }));
  p.body.push(cyl(0.16, 0.14, 0.24, 8, LOG, { x: -0.34, y: PT + 0.12, z: 1.06 }), cyl(0.165, 0.165, 0.03, 8, C.ironDark, { x: -0.34, y: PT + 0.18, z: 1.06 }), cyl(0.135, 0.135, 0.012, 8, '#3d5a6e', { x: -0.34, y: PT + 0.24, z: 1.06 }));
  warBanner(p, 1.26, 0.3, 1.45, 0.36, 0.66);
  p.fx.fires.push([-0.95, 1.2, -0.4], [-0.6, 1.3, -0.7], [0.7, 1.0, 0.1]);
  p.core = { x0: x0 + 0.02, x1: fx + 0.8, z0, z1: fz + 0.62, top: 0.82 };
}

function buildSpikeTower(p) {
  const { tc } = p;
  earth(p, 2);
  const deck = 2.04;
  // A bundle of trunks, braced by four leaning legs.
  roundWall(p, 0, 0, 0.36, PT - 0.05, deck, 9);
  for (const y of [0.55, 1.62]) p.body.push(cyl(0.5, 0.5, 0.08, 12, ROPE, { y }));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) log(p.body, [sx * 0.68, PT - 0.1, sz * 0.68], [sx * 0.44, deck, sz * 0.44], 0.085, 0.065, LOG_PALE);
  }
  for (const y of [0.78, 1.72]) {
    const e = 0.68 - ((y - PT) / (deck - PT)) * 0.24 + 0.08;
    for (const s of [-1, 1]) {
      log(p.body, [-e - 0.1, y - 0.03, s * e], [e + 0.1, y + 0.03, s * e], 0.035, 0.035, LOG, { cut: true, segs: 5 });
      log(p.body, [s * e, y + 0.05, -e - 0.1], [s * e, y, e + 0.1], 0.035, 0.035, LOG, { cut: true, segs: 5 });
    }
  }
  // Hides lashed round the trunk, lit from inside.
  tentRoof(p, { y: 0.96, r: 0.82, top: 0.56, h: 0.5, n: 8, rows: 2, curve: 1.1, color: hides(tc, [2, 5]) });
  for (const a of [0, -1.1, 1.1]) p.glow.push(place([box(0.07, 0.17, 0.05, GLOW.win, {})], { x: Math.sin(a) * 0.44, y: 1.75, z: Math.cos(a) * 0.44, ry: a }));
  // Fighting deck ringed with spikes.
  p.body.push(cyl(0.7, 0.6, 0.12, 10, LOG, { y: deck + 0.02, ry: 0.3 }), cyl(0.68, 0.68, 0.03, 10, LOG_PALE, { y: deck + 0.09, ry: 0.3 }));
  for (let i = 0; i < 14; i++) {
    const a = ((i + 0.5) / 14) * TAU;
    const s = Math.sin(a);
    const c = Math.cos(a);
    log(p.body, [s * 0.52, deck - 0.12, c * 0.52], [s * 0.84, deck + 0.3 + (i % 2) * 0.05, c * 0.84], 0.055, 0.045, i % 2 ? LOG : LOG_DARK, { point: 0.26, tip: BONE });
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    log(p.body, [Math.sin(a) * 0.46, deck, Math.cos(a) * 0.46], [Math.sin(a) * 0.42, deck + 0.62, Math.cos(a) * 0.42], 0.035, 0.03, LOG_PALE, { segs: 5 });
  }
  // The bolt thrower peers out from under its canopy.
  p.body.push(box(0.09, 0.08, 0.66, LOG_PALE, { y: deck + 0.33, z: 0.34 }), box(0.12, 0.26, 0.12, LOG_DARK, { y: deck + 0.2, z: 0.2 }));
  for (const s of [-1, 1]) horn(p.body, bend([s * 0.04, deck + 0.35, 0.58], [s * 0.34, deck + 0.35, 0.62], [s * 0.46, deck + 0.35, 0.38], 4), 0.03, 0.016, { segs: 4 });
  p.metal.push(cone(0.05, 0.16, 4, C.steel, { y: deck + 0.38, z: 0.74, rx: Math.PI / 2 }));
  tentRoof(p, { y: deck + 0.54, r: 0.7, top: 0.05, h: 0.6, n: 8, rows: 3, color: hides(tc, [6]) });
  for (const s of [-1, 1]) horn(p.body, bend([s * 0.05, deck + 1.05, 0], [s * 0.3, deck + 1.06, 0], [s * 0.3, deck + 1.38, 0], 4), 0.045, 0.01, { segs: 5 });
  log(p.body, [0, deck + 1.05, 0], [0, deck + 1.42, 0], 0.02, 0.014, LOG_DARK, { segs: 5 });
  flagAt(p, 0.01, deck + 1.42, 0, 0.4, 0.2, tc.main, { stripe: tc.light });
  // Ladder, a trophy over it, and stakes against anyone charging the base.
  for (const s of [-1, 1]) log(p.body, [s * 0.11 + 0.02, PT - 0.03, 0.86], [s * 0.09, deck - 0.02, 0.6], 0.022, 0.02, LOG_PALE, { segs: 4 });
  for (let i = 1; i < 11; i++) {
    const f = i / 11;
    p.body.push(box(0.21, 0.025, 0.03, LOG_PALE, { x: 0.01, y: PT + f * (deck - PT), z: 0.87 - f * 0.26, shade: 0.05 }));
  }
  skull(p, 0, deck + 0.02, 0.72, 0.24, { rx: -0.3 });
  for (const [x, z, dx, dz] of [
    [-0.52, 0.72, -0.12, 0.2],
    [0.52, 0.72, 0.12, 0.2],
    [-0.74, 0.3, -0.2, 0.05],
    [0.74, 0.3, 0.2, 0.05],
    [-0.74, -0.25, -0.2, 0],
    [0.74, -0.25, 0.2, 0],
  ]) {
    log(p.body, [x - dx * 0.4, PT - 0.08, z - dz * 0.4], [x + dx, PT + 0.34, z + dz], 0.045, 0.036, LOG, { point: 0.14, tip: CUT });
  }
  brazier(p, 0.4, 0.8, 0.16, 0.75);
  p.fx.fires.push([0, deck + 0.8, 0.25], [-0.35, deck + 0.4, 0.2], [0.3, 1.25, 0.45]);
  p.core = { x0: -0.46, x1: 0.46, z0: -0.46, z1: 0.46, top: deck, round: 0.42 };
}

/** Sharpened logs that fill the tile, lashed together. */
function buildPalisade(p) {
  p.body.push(box(0.94, 0.9, 0.94, GLOOM, { y: 0.1 }));
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const x = -0.375 + i * 0.25;
      const z = -0.375 + j * 0.25;
      const lean = () => (p.rnd() - 0.5) * 0.05;
      log(p.body, [x, -0.3, z], [x + lean(), 0.68 + p.rnd() * 0.16, z + lean()], 0.125, 0.11, [LOG, LOG_DARK, LOG_PALE][Math.floor(p.rnd() * 2.4)], { point: 0.19, tip: '#cfae7c', segs: 7 });
    }
  }
  for (const [y, color] of [[0.52, p.tc.main], [0.18, BONE]]) {
    const h = y > 0.3 ? 0.1 : 0.035;
    for (const s of [-1, 1]) p.body.push(box(1, h, 0.03, color, { y, z: s * 0.505 }), box(0.03, h, 1, color, { y, x: s * 0.505 }));
  }
  p.fx.fires.push([0, 0.8, 0]);
  p.core = { x0: -0.45, x1: 0.45, z0: -0.45, z1: 0.45, top: 0.8 };
}

export const ORC_BUILDERS = {
  wall: buildPalisade,
  townhall: buildHall,
  farm: buildPen,
  barracks: buildWarCamp,
  lumbermill: buildSawPit,
  blacksmith: buildWarForge,
  tower: buildSpikeTower,
};
