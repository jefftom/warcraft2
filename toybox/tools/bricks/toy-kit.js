// Pieces for the buildings of the orcs and the elves (orc-town.js, tree-town.js and their
// yards) and for the funny set (silly-orc-town.js): curved bricks and roof tiles, turned
// things, horns, chains, and what lies about in a kitchen, a sewing box or a garden.
// Everything is made to be looked at from above: undersides are left out.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { hash } from '../../../src/three/geo.js';
import { BRICK, PITCH, PLATE, as, merge as join, part, stud } from './kit.js';
import { Site } from './site.js';

export const TURN = Math.PI * 2;
const { sin, cos, PI, hypot, abs, max, min } = Math;

// Brighter than the kit's own colors: this is a toy box, not a museum.
export const T = {
  bark: '#8a4c27', barkDark: '#653518', barkLight: '#b06e3a', caramel: '#d39448', mud: '#5d3a20', mudLight: '#7d5230',
  goblin: '#74b83e', goblinDark: '#4f8f2c', goblinLight: '#98d455',
  steel: '#cdd3d9', steelDark: '#949ca5', iron: '#4b5059', ironDark: '#32363d',
  biscuit: '#e3ab62', biscuitDark: '#c48a43', bone: '#f6e9c8', pick: '#efcd8e', tip: '#fae6b8',
  mustard: '#f4b61c', orange: '#f7831f', hot: '#ff7a1a', hotter: '#ffc233', lime: '#b2dc34', slime: '#83e23c', slimePale: '#c9f77a',
  cream: '#fcf0d8', white: '#f8f6f0', black: '#1d1d21', grey: '#a9aeb2', greyDark: '#72787e',
  clay: '#d56f3e', clayDark: '#b45429', leaf: '#58b440', leafDark: '#3b9440', leafLight: '#92d447', pine: '#2c7a3e', moss: '#79a93a',
  soil: '#6d4527', pink: '#ff91bb', pinkDark: '#ea6a9c', lilac: '#b78bea', lilacDark: '#8d5fcb', sky: '#74cdf2', yellow: '#ffd335', gold: '#f5bd2a',
  berry: '#e32b3a', berryDark: '#b91a2c', tan: '#e2c284', sand: '#efd9a4', wood: '#c08a4e', woodDark: '#8f5f31', plank: '#e0b577',
};

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

// ---- raw shapes ---------------------------------------------------------------------

/** Collects triangles with normals and turns each the right way round by itself. */
class Raw {
  p = [];
  n = [];
  tri(a, b, c, na, nb = na, nc = na) {
    const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const g = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    if (hypot(...g) < 1e-9) return;
    const way = g[0] * (na[0] + nb[0] + nc[0]) + g[1] * (na[1] + nb[1] + nc[1]) + g[2] * (na[2] + nb[2] + nc[2]);
    if (way < 0) [b, c, nb, nc] = [c, b, nc, nb];
    this.p.push(...a, ...b, ...c);
    this.n.push(...na, ...nb, ...nc);
  }
  quad(a, b, c, d, na, nb = na, nc = na, nd = na) {
    this.tri(a, b, c, na, nb, nc);
    this.tri(a, c, d, na, nc, nd);
  }
  /** `solid` is the simple body it is, if it is one, and `up` how high the middle of that lies. */
  made(color, t = {}, solid = null, up = 0) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    const q = part(g, color, {});
    if (solid) q.userData.prims[0].solid = { ...solid, at: new THREE.Matrix4().makeTranslation(0, up, 0) };
    if (METAL[color]) as(METAL[color], q);
    return part2(q, t);
  }
}
/** Moves what has its color already. */
const part2 = (g, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 }) => g.applyMatrix4(_m.compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'XYZ')), new THREE.Vector3(sx, sy, sz)));
// What has one of these colors shines like it.
const METAL = { [T.steel]: 'chrome', [T.gold]: 'gold' };

export const merge = (...list) => join(list);

/** Turns, sizes and moves pieces that are finished already. `order` is that of the turns. */
export function put(g, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, k = 1, order = 'XYZ' } = {}) {
  if (Array.isArray(g)) g = merge(g);
  return g.applyMatrix4(_m.compose(new THREE.Vector3(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, order)), new THREE.Vector3(k, k, k)));
}
/** Made in front of the middle, turned `a` round it, then moved to (cx, cz). */
export const about = (a, cx, cz, ...geos) => merge(geos).rotateY(a).translate(cx, 0, cz);

/** A box with edges that catch the light, standing on y = 0. No underside unless `closed`. */
export function box(w, h, d, color, t = {}, r = 0.014, closed = false) {
  r = min(r, w / 3, h / 3, d / 3);
  const [X, Z] = [w / 2, d / 2];
  const m = new Raw();
  const up = [0, 1, 0];
  const lo = closed ? r : 0;
  const ring = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
  m.quad(...ring.map(([a, b]) => [a * (X - r), h, b * (Z - r)]), up);
  if (closed) m.quad(...ring.map(([a, b]) => [a * (X - r), 0, b * (Z - r)]), [0, -1, 0]);
  const sides = [[[1, 0, 0], [X, Z - r], [X, r - Z]], [[0, 0, -1], [X - r, -Z], [r - X, -Z]], [[-1, 0, 0], [-X, r - Z], [-X, Z - r]], [[0, 0, 1], [r - X, Z], [X - r, Z]]];
  sides.forEach(([n, a, b], i) => {
    m.quad([a[0], lo, a[1]], [b[0], lo, b[1]], [b[0], h - r, b[1]], [a[0], h - r, a[1]], n);
    const inner = (q) => [q[0] - n[0] * r, h, q[1] - n[2] * r];
    m.quad([a[0], h - r, a[1]], [b[0], h - r, b[1]], inner(b), inner(a), n, n, up, up);
    if (closed) {
      const down = [0, -1, 0];
      const under = (q) => [q[0] - n[0] * r, 0, q[1] - n[2] * r];
      m.quad([a[0], lo, a[1]], [b[0], lo, b[1]], under(b), under(a), n, n, down, down);
    }
    const [n2, c] = sides[(i + 1) % 4];
    m.quad([b[0], lo, b[1]], [c[0], lo, c[1]], [c[0], h - r, c[1]], [b[0], h - r, b[1]], n, n2, n2, n);
    m.tri([b[0], h - r, b[1]], [c[0], h - r, c[1]], inner(b), n, n2, up);
  });
  return m.made(color, t, { type: 'box', half: [X, h / 2, Z] }, h / 2);
}

/** A box about its own middle, for things that lie or lean. */
export const slab = (w, h, d, color, t = {}, r = 0.012) => put(box(w, h, d, color, { y: -h / 2 }, r, true), t);

/**
 * Turned on a lathe: `line` is a list of [radius, height] from the bottom up (or from the
 * outside in). Corners sharper than about 40 degrees stay crisp.
 */
export function turned(line, color, t = {}, segs = 18, { from = 0, arc = TURN, sharp = 0.75, solid = null, up = 0 } = {}) {
  const m = new Raw();
  const n = line.length - 1;
  const way = [];
  for (let i = 0; i < n; i++) {
    const [dr, dy] = [line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]];
    const l = hypot(dr, dy) || 1;
    way.push([dy / l, -dr / l]);
  }
  const at = (i, end) => {
    const own = way[i];
    const other = way[end ? i + 1 : i - 1];
    if (!other || own[0] * other[0] + own[1] * other[1] < sharp) return own;
    const s = [own[0] + other[0], own[1] + other[1]];
    const l = hypot(...s) || 1;
    return [s[0] / l, s[1] / l];
  };
  for (let i = 0; i < n; i++) {
    const [[r0, y0], [r1, y1]] = [line[i], line[i + 1]];
    if (hypot(r1 - r0, y1 - y0) < 1e-6) continue;
    const [n0, n1] = [at(i, 0), at(i, 1)];
    for (let j = 0; j < segs; j++) {
      const [a, b] = [from + (j / segs) * arc, from + ((j + 1) / segs) * arc];
      const [sa, ca, sb, cb] = [sin(a), cos(a), sin(b), cos(b)];
      m.quad([sa * r0, y0, ca * r0], [sb * r0, y0, cb * r0], [sb * r1, y1, cb * r1], [sa * r1, y1, ca * r1], [sa * n0[0], n0[1], ca * n0[0]], [sb * n0[0], n0[1], cb * n0[0]], [sb * n1[0], n1[1], cb * n1[0]], [sa * n1[0], n1[1], ca * n1[0]]);
    }
  }
  return m.made(color, t, solid, up);
}

/** A round piece `h` high on y = 0 with a soft upper edge. */
export const disc = (r, h, color, t = {}, segs = 18, r1 = r) => {
  const b = min(0.014, h / 3, r1 / 3);
  return turned([[r, 0], [r1 + ((r - r1) * b) / h, h - b], [r1 - b, h], [0, h]], color, t, segs, { sharp: 0.99, solid: { type: 'frustum', r0: r, r1, h }, up: h / 2 });
};
/** A rod with closed ends about its own middle, along Y. */
export const rod = (r, h, color, t = {}, segs = 8, r1 = r) => turned([[0, -h / 2], [r, -h / 2], [r1, h / 2], [0, h / 2]], color, t, segs, { solid: { type: 'frustum', r0: r, r1, h } });
/** A ball. `flat` squeezes it; `half` keeps only what is above its middle. */
export function ball(r, color, t = {}, segs = 14, half = false) {
  const rows = max(4, Math.round(segs * 0.6));
  const line = [];
  for (let i = 0; i <= rows; i++) {
    const a = half ? (i / rows) * (PI / 2) : (i / rows - 0.5) * PI;
    line.push([max(0, cos(a) * r), sin(a) * r]);
  }
  return turned(line, color, t, segs, { sharp: -1, solid: half ? null : { type: 'ball', r } });
}
/** A point: r wide at y = 0, h high. */
export const spike = (r, h, color, t = {}, segs = 8, tip = 0.004) => turned([[r, 0], [tip, h], [0, h]], color, t, segs);
/** A ring of radius r round Y, `tube` thick. */
export function hoop(r, tube, color, t = {}, segs = 20, round = 7) {
  const line = [];
  for (let i = 0; i <= round; i++) line.push([r + cos(-(i / round) * TURN) * -tube, sin(-(i / round) * TURN) * -tube]);
  return turned(line.map(([a, b]) => [a, -b]).reverse(), color, t, segs, { sharp: -1 });
}

/** A round pipe through `points`, r0 thick at the first and r1 at the last, both ends closed. */
export function pipe(points, r0, r1, color, { segs = 8, steps = 8, round = false } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q)));
  const { normals, binormals } = curve.computeFrenetFrames(steps);
  const m = new Raw();
  const rings = [];
  for (let i = 0; i <= steps; i++) {
    const c = curve.getPointAt(i / steps);
    const r = r0 + (r1 - r0) * (i / steps);
    rings.push(Array.from({ length: segs }, (_, j) => {
      const a = (j / segs) * TURN;
      const n = normals[i].clone().multiplyScalar(cos(a)).addScaledVector(binormals[i], sin(a));
      return [[c.x + n.x * r, c.y + n.y * r, c.z + n.z * r], n.toArray()];
    }));
  }
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < segs; j++) {
      const k = (j + 1) % segs;
      const [a, b, c, d] = [rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]];
      m.quad(a[0], b[0], c[0], d[0], a[1], b[1], c[1], d[1]);
    }
  }
  for (const [ring, k, way] of [[rings[0], 0, -1], [rings[steps], 1, 1]]) {
    const c = curve.getPointAt(k).toArray();
    const n = curve.getTangentAt(k).multiplyScalar(way).toArray();
    for (let j = 0; j < segs; j++) m.tri(c, ring[j][0], ring[(j + 1) % segs][0], n);
  }
  const g = m.made(color);
  if (!round) return g;
  return merge(g, ball(r1, color, { x: curve.getPointAt(1).x, y: curve.getPointAt(1).y, z: curve.getPointAt(1).z }, segs + 2));
}

/** A slab with the outline `m` (counterclockwise, no dents) in the plane of X and Y, `d` deep about the middle. */
export function wedge(m, d, color, t = {}) {
  const s = new Raw();
  m.forEach(([x0, y0], i) => {
    const [x1, y1] = m[(i + 1) % m.length];
    const l = hypot(x1 - x0, y1 - y0);
    s.quad([x0, y0, d / 2], [x0, y0, -d / 2], [x1, y1, -d / 2], [x1, y1, d / 2], [(y1 - y0) / l, -(x1 - x0) / l, 0]);
  });
  for (let i = 1; i < m.length - 1; i++) for (const k of [1, -1]) s.tri([...m[0], (k * d) / 2], [...m[i], (k * d) / 2], [...m[i + 1], (k * d) / 2], [0, 0, k]);
  return s.made(color, t);
}
/** A thin skin over a net of points, `net[row][column]`, seen from both sides. */
export function skin(net, color, thick = 0.02) {
  const s = new Raw();
  const [R, C] = [net.length, net[0].length];
  const normal = (i, j) => {
    const [a, b] = [net[min(R - 1, i + 1)][j], net[max(0, i - 1)][j]];
    const [c, d] = [net[i][min(C - 1, j + 1)], net[i][max(0, j - 1)]];
    const [u, v] = [a.map((q, k) => q - b[k]), c.map((q, k) => q - d[k])];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = hypot(...n) || 1;
    return n.map((q) => (n[1] < 0 ? -q : q) / l);
  };
  for (const k of [1, -1]) {
    const P = (i, j) => net[i][j].map((q, e) => q + (normal(i, j)[e] * k * thick) / 2);
    const N = (i, j) => normal(i, j).map((q) => q * k);
    for (let i = 0; i + 1 < R; i++) for (let j = 0; j + 1 < C; j++) s.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), N(i, j), N(i + 1, j), N(i + 1, j + 1), N(i, j + 1));
  }
  return s.made(color);
}
/** The same the other way round. */
export const mirror = (g) => g.applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1));

// ---- bricks -----------------------------------------------------------------------------

const GAP = 0.006;
/** A stud with its foot on y. */
export const knob = (color, x, y, z, segs = 8) => { const g = stud(color, x, y, z, segs); return METAL[color] ? as(METAL[color], g) : g; };
/** A brick `w` x `d` studs and `plates` high with its foot at (x, y, z). */
export function brick(w, d, plates, color, x = 0, y = 0, z = 0, { studs = true, ry = 0 } = {}) {
  const h = plates * PLATE - GAP / 2;
  const geos = [box(w * PITCH - GAP, h, d * PITCH - GAP, color)];
  if (studs) for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) geos.push(knob(color, (i - (w - 1) / 2) * PITCH, h, (j - (d - 1) / 2) * PITCH));
  return put(geos, { x, y, z, ry });
}
/** Studs on a round top, on the grid, as many as fit inside r. */
export function knobs(r, color, y, cx = 0, cz = 0, inside = 0) {
  const geos = [];
  const n = Math.floor(r / PITCH);
  for (let i = -n - 1; i <= n; i++) for (let j = -n - 1; j <= n; j++) {
    const [x, z] = [(i + 0.5) * PITCH, (j + 0.5) * PITCH];
    if (hypot(x, z) + 0.075 < r && hypot(x, z) - 0.075 > inside) geos.push(knob(color, cx + x, y, cz + z));
  }
  return geos.length ? merge(geos) : null;
}

/**
 * A curved brick: from angle a0 to a1 round the middle, between the radii r0 and r1, `h` high.
 * `slope` pulls the upper edge in, for roof tiles.
 */
export function bend(r0, r1, a0, a1, y, h, color, slope = 0, steps = 3) {
  const m = new Raw();
  const e = 0.012;
  const top = r1 - slope;
  const l = hypot(slope, h);
  const out = [h / l, slope / l];
  for (let i = 0; i < steps; i++) {
    const [a, b] = [a0 + ((a1 - a0) * i) / steps, a0 + ((a1 - a0) * (i + 1)) / steps];
    const P = (q, r, up) => [sin(q) * r, up, cos(q) * r];
    const N = (q) => [sin(q) * out[0], out[1], cos(q) * out[0]];
    const up = [0, 1, 0];
    const lip = r1 - (slope * (h - e)) / h;
    m.quad(P(a, r1, 0), P(b, r1, 0), P(b, lip, h - e), P(a, lip, h - e), N(a), N(b), N(b), N(a));
    m.quad(P(a, lip, h - e), P(b, lip, h - e), P(b, top - e, h), P(a, top - e, h), N(a), N(b), up, up);
    if (top - e > r0 + 0.001) m.quad(P(a, top - e, h), P(b, top - e, h), P(b, r0, h), P(a, r0, h), up);
  }
  for (const [q, k] of [[a0, -1], [a1, 1]]) {
    const n = [cos(q) * k, 0, -sin(q) * k];
    const P = (r, up) => [sin(q) * r, up, cos(q) * r];
    m.quad(P(r1, 0), P(r0, 0), P(r0, h - e), P(top, h - e), n);
  }
  return m.made(color, { y }, { type: 'arc', r0: r1, r1: top, inner: r0, h, a0, a1 });
}

/** A pixel alphabet, five high. */
const FONT = {
  A: ['.#.', '#.#', '###', '#.#', '#.#'], B: ['##.', '#.#', '##.', '#.#', '##.'], C: ['.##', '#..', '#..', '#..', '.##'], E: ['###', '#..', '##.', '#..', '###'], H: ['#.#', '#.#', '###', '#.#', '#.#'], I: ['#', '#', '#', '#', '#'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'], L: ['#..', '#..', '#..', '#..', '###'], M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'], O: ['###', '#.#', '#.#', '#.#', '###'], P: ['##.', '#.#', '##.', '#..', '#..'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'], S: ['.##', '#..', '.#.', '..#', '##.'], T: ['###', '.#.', '.#.', '.#.', '.#.'], U: ['#.#', '#.#', '#.#', '#.#', '###'], Z: ['###', '..#', '.#.', '#..', '###'], '!': ['#', '#', '#', '.', '#'], ' ': ['.', '.', '.', '.', '.'],
};
/** A word of little tiles that looks to +Z, its middle at (0, 0, 0). `q` is the size of a tile. */
export function word(text, q, color, deep = 0.04) {
  const geos = [];
  const wide = [...text].reduce((s, c) => s + FONT[c][0].length + 1, -1);
  let x = -wide / 2;
  for (const c of text) {
    const rows = FONT[c];
    rows.forEach((row, j) => {
      for (const run of row.matchAll(/#+/g)) geos.push(slab(run[0].length * q, q, deep, color, { x: (x + run.index + run[0].length / 2) * q, y: (2 - j) * q }, 0.006));
    });
    x += rows[0].length + 1;
  }
  return merge(geos);
}

/** A picture of little tiles, looking to +Z, its middle at (0, 0, 0): `rows` as in FONT. */
export function mark(rows, q, color, deep = 0.03) {
  const geos = [];
  rows.forEach((row, j) => {
    for (const run of row.matchAll(/#+/g)) geos.push(slab(run[0].length * q, q, deep, color, { x: (run.index + run[0].length / 2 - row.length / 2) * q, y: ((rows.length - 1) / 2 - j) * q }, 0));
  });
  return merge(geos);
}

/**
 * A steep roof with four sides about (cx, cz), laid in rows of tiles: `R0` from the middle to the
 * eaves, `R1` to the edge of its top. `sag` lets it curve in on the way up. Returns its top.
 */
export function spire(s, cx, cz, R0, R1, y, h, rows, color, { sag = 0.35, wide = 0.42, turn = 0, rough = 0, under = T.barkDark } = {}) {
  const r = (t) => R0 + (R1 - R0) * (t + sag * t * (1 - t) * 1.6);
  // Something dark under the tiles, so that no light comes through between them.
  for (let k = 0; k < rows; k++) {
    const [a, b] = [(r(k / rows) - 0.03) * Math.SQRT2, max(0.01, r((k + 1) / rows) - 0.035) * Math.SQRT2];
    s.add(turned([[a, 0], [b, h / rows]], under, {}, 4, { from: PI / 4 }).rotateY(turn).translate(cx, y + (k * h) / rows, cz));
  }
  for (let k = 0; k < rows; k++) {
    const [a, b] = [r(k / rows) + 0.014, r((k + 1) / rows)];
    const H = h / rows;
    for (let side = 0; side < 4; side++) {
      const n = max(1, Math.round((2 * a) / wide));
      for (let i = 0; i < n; i++) {
        const luck = hash(k * 41 + side * 17 + i * 5 + Math.round(cx * 90));
        // An old roof has a hole here and there.
        if (rough && k > 0 && k < rows - 1 && n > 2 && luck < 0.07) continue;
        const [u, v] = [(i / n) * 2 - 1, ((i + 1) / n) * 2 - 1];
        const g = 0.004;
        const far = a + rough * (luck - 0.3);
        const m = new Raw();
        const l = hypot(a - b, H);
        const out = [0, (a - b) / l, H / l];
        const lip = 0.035 + rough * 0.4 * hash(luck * 900);
        const P = (q, w, up, z) => [q * w + (q === u ? g : -g), up, z];
        m.quad(P(u, a, lip, far), P(v, a, lip, far), P(v, b, H + 0.004, b), P(u, b, H + 0.004, b), out);
        m.quad(P(u, a, 0, far), P(v, a, 0, far), P(v, a, lip, far), P(u, a, lip, far), [0, 0, 1]);
        const c = max(0, b - 0.06);
        m.quad(P(u, b, H + 0.004, b), P(v, b, H + 0.004, b), P(v, c, H + 0.004, c), P(u, c, H + 0.004, c), [0, 1, 0]);
        for (const [q, way] of [[u, -1], [v, 1]]) m.quad(P(q, a, 0, far), P(q, a, lip, far), P(q, b, H, b), P(q, b, 0, b), [way, 0, 0]);
        s.add(m.made(typeof color === 'function' ? color(k, i, side) : color).rotateY((side * PI) / 2 + turn).translate(cx, y + k * H, cz));
      }
    }
  }
  return y + h;
}

/** A horn or a claw: L long up from (0, 0, 0), its point pulled `bend` over toward +X. */
export const horn = (L, r, bend, color, { segs = 8, steps = 7 } = {}) => pipe([[0, 0, 0], [bend * 0.08, L * 0.34, 0], [bend * 0.4, L * 0.7, 0], [bend, L, 0]], r, 0.012, color, { segs, steps });
/** A chain from p to q that hangs through by `sag`. */
export function chain(p, q, color, { sag = 0, r = 0.042, thick = 0.013 } = {}) {
  const at = (t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - sag * 4 * t * (1 - t), p[2] + (q[2] - p[2]) * t];
  const n = max(2, Math.round((hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) + sag) / (r * 1.7)));
  const geos = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const [a, b] = [new THREE.Vector3(...at(i / n)), new THREE.Vector3(...at((i + 1) / n))];
    const turn = new THREE.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize());
    const link = hoop(r * 0.72, thick, color, { rx: PI / 2 }, 7, 4).applyMatrix4(new THREE.Matrix4().makeScale(0.8, 1.35, 1)).rotateY(i % 2 ? PI / 2 : 0);
    geos.push(link.applyMatrix4(new THREE.Matrix4().compose(a.add(b).multiplyScalar(0.5), turn, new THREE.Vector3(1, 1, 1))));
  }
  return merge(geos);
}
/** What shines by itself: flames, lava, lanterns. */
export const glowing = (...geos) => as('glow', merge(geos));

// ---- things that look back ------------------------------------------------------------------

/** A googly eye that looks to +Z from (0, 0, 0): [white, black]. The black one can be turned. */
export const eye = (r, { lid = null, look = [0, 0] } = {}) => [
  merge(turned([[r, 0], [r, r * 0.25], [r * 0.86, r * 0.5], [r * 0.5, r * 0.68], [0, r * 0.74]], T.white, { rx: PI / 2 }, 16, { sharp: 0.3 }), lid && turned([[r * 1.12, 0], [r * 1.1, r * 0.4], [r * 0.8, r * 0.74], [0, r * 0.92]], lid, { rx: PI / 2, y: 0, z: -0.004 }, 9, { from: PI / 2, arc: PI, sharp: 0.2 })),
  merge(disc(r * 0.5, r * 0.16, T.black, { rx: PI / 2, x: look[0] * r, y: look[1] * r, z: r * 0.68 - hypot(...look) * r * 0.2 }, 14), disc(r * 0.16, r * 0.05, '#ffffff', { rx: PI / 2, x: look[0] * r + r * 0.17, y: look[1] * r + r * 0.2, z: r * 0.82 - hypot(...look) * r * 0.2 }, 8)),
];
/** Two eyes side by side as one piece. */
export const eyes = (r, apart, t = {}, opts = {}) => put([-1, 1].flatMap((k) => eye(r, opts).map((g) => g.translate((k * apart) / 2, 0, 0))), t);

// ---- from the kitchen --------------------------------------------------------------------------

/** A toothpick standing on (0, 0, 0). */
export const pick = (h, t = {}, r = 0.034, color = T.pick) => put(turned([[r, 0], [r, h - r * 4.5], [0.004, h], [0, h]], color, {}, 7, { sharp: 0.999 }), t);
/** A toothpick with something to eat on it. */
export function snack(h, kind, t = {}) {
  const at = h * 0.62;
  const food = {
    olive: () => [ball(0.095, '#8fae3a', { y: at, sy: 1.15 }, 10), disc(0.04, 0.02, T.berry, { y: at + 0.095 }, 8)],
    cheese: () => [slab(0.17, 0.15, 0.17, T.yellow, { y: at, ry: 0.4 }, 0.02), disc(0.03, 0.01, '#d9a514', { y: at + 0.075, x: 0.04, z: 0.03 }, 7), disc(0.022, 0.01, '#d9a514', { y: at + 0.075, x: -0.04, z: -0.02 }, 7)],
    pickle: () => [disc(0.11, 0.06, '#5f9a35', { y: at - 0.03 }, 11), disc(0.085, 0.012, '#b7d77a', { y: at + 0.026 }, 11)],
    cherry: () => [ball(0.085, T.berry, { y: at }, 10)],
  };
  return put([pick(h), ...food[kind]()], t);
}
/** A dog biscuit shaped like a bone, L long along X. */
export const biscuit = (L, t = {}, color = T.biscuit) => put([slab(L, L * 0.24, L * 0.2, color, {}, 0.02), ...[-1, 1].flatMap((k) => [-1, 1].map((j) => turned([[L * 0.17, -L * 0.1], [L * 0.17, L * 0.07], [L * 0.14, L * 0.1], [0, L * 0.1]], color, { x: k * L * 0.5, y: j * L * 0.12, rx: PI / 2 }, 10, { sharp: 0.9 }))), ...[-0.22, 0, 0.22].map((x) => disc(L * 0.025, 0.012, T.biscuitDark, { x: L * x, z: L * 0.1, rx: PI / 2 }, 6))], t);
/** A spoon standing on its handle's end, its bowl looking to +Z. */
export const spoon = (h, color = T.steel, t = {}) => put([slab(h * 0.05, h * 0.72, h * 0.025, color, { y: h * 0.36 }, 0.008), slab(h * 0.075, h * 0.14, h * 0.03, color, { y: h * 0.07 }, 0.01), turned([[0, -0.06], [0.6, -0.02], [0.96, 0.18], [1, 0.22], [0.92, 0.2], [0.55, 0.05], [0, 0.02]].map(([r, y]) => [r * h * 0.13, y * h * 0.13]), color, { y: h * 0.85, rx: PI / 2, sz: 1.35 }, 14, { sharp: 0.3 })], t);
export const fork = (h, color = T.steel, t = {}) => put([slab(h * 0.05, h * 0.66, h * 0.028, color, { y: h * 0.33 }, 0.008), slab(h * 0.075, h * 0.14, h * 0.032, color, { y: h * 0.07 }, 0.01), slab(h * 0.2, h * 0.1, h * 0.03, color, { y: h * 0.7 }, 0.012), ...[-1.5, -0.5, 0.5, 1.5].map((i) => slab(h * 0.028, h * 0.26, h * 0.026, color, { x: i * h * 0.057, y: h * 0.86 }, 0.006))], t);
/** Something spilled, r wide, lying on y = 0. */
export function blob(r, color, t = {}, seed = 1, high = 0.13) {
  const m = new Raw();
  const n = 26;
  const edge = (i) => r * (0.86 + 0.15 * sin((i / n) * TURN * 3 + seed) + 0.09 * sin((i / n) * TURN * 5 + seed * 2.3));
  const P = (i, k, y) => [sin((i / n) * TURN) * edge(i) * k, y, cos((i / n) * TURN) * edge(i) * k];
  const N = (i, k) => { const a = (i / n) * TURN; const l = hypot(k, 1); return [(sin(a) * k) / l, 1 / l, (cos(a) * k) / l]; };
  for (let i = 0; i < n; i++) {
    const j = i + 1;
    m.quad(P(i, 1, 0), P(j, 1, 0), P(j, 0.94, r * high * 0.7), P(i, 0.94, r * high * 0.7), N(i, 3), N(j, 3), N(j, 0.8), N(i, 0.8));
    m.quad(P(i, 0.94, r * high * 0.7), P(j, 0.94, r * high * 0.7), P(j, 0.6, r * high), P(i, 0.6, r * high), N(i, 0.8), N(j, 0.8), N(j, 0.05), N(i, 0.05));
    m.tri(P(i, 0.6, r * high), P(j, 0.6, r * high), [0, r * high * 1.05, 0], [0, 1, 0]);
  }
  return put(m.made(color), t);
}
/** A fried egg, r wide, lying on y = 0. */
export const egg = (r, t = {}, seed = 1) => put([blob(r, '#fffdf6', {}, seed), ball(r * 0.4, '#ffb81c', { y: r * 0.11, sy: 0.72 }, 16, true)], t);
/** A box with big round corners about its own middle: toasters, pillows, soap. */
export const pillow = (w, h, d, r, color, t = {}, soft = 3) => part(new RoundedBoxGeometry(w, h, d, soft, r), color, t);
/** A tin can standing on y = 0, ribbed, with a paper label if `label` is given. */
export function can(r, h, t = {}, { label = null, steel = T.steel, lid = true } = {}) {
  const line = [[r * 0.95, 0], [r, 0.02], [r, h * 0.07]];
  if (!label) for (let i = 0; i < 4; i++) line.push([r * 0.955, h * (0.17 + i * 0.18)], [r, h * (0.26 + i * 0.18)]);
  line.push([r, h * 0.94], [r * 1.03, h * 0.955], [r * 1.03, h], [r * 0.95, h], [r * 0.95, h * 0.97]);
  if (lid) line.push([0, h * 0.97]);
  else line.push([r * 0.95, h * 0.6], [0, h * 0.6]);
  return put([turned(line, steel, {}, 22, { sharp: 0.6 }), label && turned([[r * 1.012, h * 0.12], [r * 1.012, h * 0.88]], label, {}, 22)], t);
}
/** A pencil lying along X, sharpened at +X. `flat` cuts it off straight. */
export function pencil(L, r, color, t = {}, { flat = false } = {}) {
  const lay = { rz: -PI / 2 };
  const body = turned([[0, -L / 2], [r, -L / 2], [r, L / 2], ...(flat ? [[0, L / 2]] : [])], color, lay, 6, { sharp: 0.999 });
  const end = flat ? [disc(r * 0.86, 0.008, T.pick, { ...lay, x: L / 2 }, 6), disc(r * 0.34, 0.014, color, { ...lay, x: L / 2 }, 6)] : [turned([[r, 0], [r * 0.34, r * 1.7]], T.pick, { ...lay, x: L / 2 }, 6), turned([[r * 0.34, r * 1.7], [0.003, r * 2.5]], color, { ...lay, x: L / 2 }, 6)];
  return put([body, ...end, disc(r * 0.84, 0.008, T.pick, { rz: PI / 2, x: -L / 2 }, 6), disc(r * 0.34, 0.014, color, { rz: PI / 2, x: -L / 2 }, 6)], t);
}
export const CRAYONS = ['#3f9f45', '#f2792b', '#3f7fd6', '#f0b71f', '#8a56c2', '#2fa59b', '#e35d95'];

/** A cog that looks to +Z, about its own middle. */
export function cog(r, teeth, color, hub = T.steelDark, deep = 0.1) {
  const geos = [turned([[r * 0.42, -deep / 2], [r * 0.86, -deep / 2], [r * 0.86, deep / 2], [r * 0.42, deep / 2], [r * 0.42, -deep / 2]], color, { rx: PI / 2 }, 20), disc(r * 0.2, deep * 1.3, hub, { rx: PI / 2, z: -deep * 0.65 }, 12)];
  for (let i = 0; i < 4; i++) geos.push(slab(r * 0.16, r * 1.1, deep * 0.7, color, { rz: (i * PI) / 4 }, 0.01));
  for (let i = 0; i < teeth; i++) { const a = (i / teeth) * TURN; geos.push(slab((r * 2.4) / teeth, r * 0.26, deep, color, { x: sin(a) * r * 0.95, y: cos(a) * r * 0.95, rz: -a }, 0.012)); }
  return merge(geos);
}
/** A spring standing on y = 0. */
export function spring(r, h, turns, color = T.steelDark, thick = 0.02) {
  const n = turns * 8;
  return pipe(Array.from({ length: n + 1 }, (_, i) => [sin((i / 8) * TURN) * r, (i / n) * h, cos((i / 8) * TURN) * r]), thick, thick, color, { segs: 5, steps: n * 2 });
}
/** A duck for the bath, about 0.3 high at k = 1, looking to +Z. */
export const duckling = (t = {}) => put([ball(0.13, T.yellow, { y: 0.1, sy: 0.8, sz: 1.25 }, 12), spike(0.07, 0.12, T.yellow, { y: 0.13, z: -0.12, rx: -0.9 }, 8), ball(0.088, T.yellow, { y: 0.25, z: 0.06 }, 12), slab(0.07, 0.025, 0.08, T.orange, { y: 0.24, z: 0.155 }, 0.01), ...[-1, 1].map((k) => ball(0.016, T.black, { x: k * 0.045, y: 0.285, z: 0.128 }, 6))], t);

// ---- from the garden --------------------------------------------------------------------------------

/** A toadstool on y = 0 with a cap `r` wide: [stalk, cap, dots]. Big ones have a cap laid in tiles. */
export function toadstool(r, h, cap, { dots = T.white, stalk = T.cream, tall = 0.62, seed = 1, n = 9, fat = 0.36 } = {}) {
  const dome = (a) => [cos(a) ** 0.9 * r, h + sin(a) * r * tall];
  const spots = [];
  for (let i = 0; i < n; i++) {
    const row = i === 0 ? 1.45 : i % 2 ? 0.86 : 0.42;
    const a = i * 2.39996 + seed;
    const [q, y] = dome(row);
    const k = r * (0.1 + hash(i * 7 + seed) * 0.07) * (i ? 1 : 1.35);
    spots.push(put(turned([[k, -k * 0.3], [k * 0.94, k * 0.1], [k * 0.6, k * 0.3], [0, k * 0.36]], dots, {}, 11, { sharp: 0.2 }), { rx: (PI / 2 - row) * 0.88 }).translate(0, y, q).rotateY(a));
  }
  return [
    merge(turned([[r * fat * 1.2, 0], [r * fat * 0.95, h * 0.3], [r * fat * 0.84, h * 0.75], [r * fat * 0.95, h + 0.02]], stalk, {}, 16, { sharp: 0 }), turned([[r * fat * 0.9, h - r * 0.04], [r * 0.95, h - r * 0.03]], '#ead9b8', {}, 18)),
    turned([[r * 0.93, h - r * 0.07], [r * 1.0, h - r * 0.03], ...[0.06, 0.25, 0.45, 0.7, 0.95, 1.2, 1.4].map(dome), [0, h + r * tall]], cap, {}, 24, { sharp: 0 }),
    merge(spots),
  ];
}
/** A strawberry with its point down in the ground, `r` wide, its calyx on top. */
export function strawberry(r, t = {}, color = T.berry) {
  const line = [[0, 0], [0.42, 0.12], [0.78, 0.55], [0.98, 1.1], [1, 1.45], [0.86, 1.78], [0.5, 1.96], [0, 2]].map(([a, b]) => [a * r, b * r]);
  const seeds = [];
  for (let i = 0; i < 30; i++) {
    const k = 0.2 + (i / 30) * 0.68;
    const j = k * (line.length - 1);
    const [a, b] = [line[Math.floor(j)], line[Math.ceil(j)]];
    const f = j - Math.floor(j);
    const [q, y] = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    const lean = Math.atan2(b[1] - a[1], b[0] - a[0]);
    seeds.push(put(ball(r * 0.055, '#ffd76a', { sy: 1.5, sz: 0.6 }, 5), { rx: PI / 2 - lean }).translate(0, y, q * 1.0).rotateY(i * 2.39996));
  }
  const leaves = Array.from({ length: 6 }, (_, i) => about((i / 6) * TURN, 0, 0, put(turned([[0, 0], [0.5, 0.05], [0.42, 0.14], [0, 0.18]].map(([a, b]) => [a * r * 0.62, b * r]), i % 2 ? T.leaf : T.leafDark, { sz: 1.75 }, 8), { y: r * 1.9, z: r * 0.5, rx: 0.42 })));
  return put([turned(line, color, {}, 18, { sharp: -1 }), ...seeds, ...leaves, pipe([[0, r * 1.95, 0], [0, r * 2.2, 0], [r * 0.12, r * 2.42, 0]], r * 0.09, r * 0.07, T.leafDark, { segs: 6, steps: 4 })], t);
}
/** A daisy that lies on y = 0 and looks up. */
export function daisy(r, petals = T.white, heart = T.yellow, t = {}, n = 8) {
  return put([...Array.from({ length: n }, (_, i) => about((i / n) * TURN, 0, 0, turned([[0.5, -0.1], [0.5, 0.06], [0.3, 0.16], [0, 0.2]].map(([a, b]) => [a * r * 0.56, b * r]), petals, { z: r * 0.64, sz: 1.55 }, 8, { sharp: 0.1 }))), ball(r * 0.32, heart, { y: r * 0.04, sy: 0.7 }, 10, true)], t);
}
/** A bush of balls with studs, as if clipped by somebody with a round brick in mind. */
export function bush(r, color, t = {}, top = true) {
  return put([ball(r, color, { y: r * 0.55, sy: 0.9 }, 12), top && knob(color, 0, r * 1.42, 0)], t);
}
/** A snail that looks to +Z: its house in `shell`. */
export const snail = (shell, t = {}, body = '#e9c48a') => put([ball(0.09, body, { y: 0.05, sz: 2.1, sy: 0.6 }, 10), ball(0.07, body, { y: 0.13, z: 0.17 }, 10), hoop(0.085, 0.06, shell, { y: 0.17, z: -0.04, rz: PI / 2 }, 14, 7), ball(0.075, shell, { y: 0.17, z: -0.04, sx: 1.25 }, 10), ...[-1, 1].flatMap((k) => [rod(0.009, 0.12, body, { x: k * 0.035, y: 0.22, z: 0.19, rz: -k * 0.3 }, 5), ball(0.026, T.white, { x: k * 0.053, y: 0.285, z: 0.19 }, 8), ball(0.014, T.black, { x: k * 0.055, y: 0.288, z: 0.212 }, 6)])], t);
/** A ladybird that looks to +Z. */
export const ladybird = (shell, t = {}) => put([ball(0.12, shell, { sy: 0.8, sz: 1.12 }, 14, true), ball(0.066, T.black, { y: 0.035, z: 0.125 }, 9), slab(0.008, 0.1, 0.24, T.black, { y: 0.052, z: -0.01 }, 0.002), ...[[0.06, 0.03, 0.068], [-0.06, 0.03, 0.068], [0.055, -0.06, 0.062], [-0.055, -0.06, 0.062]].map(([x, z, y]) => ball(0.024, T.black, { x, y, z, sy: 0.7 }, 7)), ...[-1, 1].map((k) => ball(0.02, T.white, { x: k * 0.032, y: 0.07, z: 0.168 }, 6)), ...[-1, 1].map((k) => ball(0.01, T.black, { x: k * 0.034, y: 0.075, z: 0.184 }, 5))], t);

// ---- the site ------------------------------------------------------------------------------------------

/** A Site with lighter bricks, round walls and tiled roofs, and a list of what moves, smokes and shines. */
export class Toy extends Site {
  rough = 0; // the share of a wall's bricks that stand out
  movers = [];
  places = { fires: [], chimneys: [], torches: [], forge: null, runes: [], lamps: [], brews: [], lanterns: [], muzzle: null, stroke: 0 };

  add(...geos) {
    const some = geos.flat(9).filter(Boolean);
    if (some.length) this.pieces.push(merge(some));
    return this;
  }
  /** Each on its own, to be snapped on one after the other. */
  each(...geos) {
    for (const g of geos.flat(9)) if (g) this.pieces.push(g);
    return this;
  }
  block(x, z, w, d, plates, color, y = 0, studs = true) {
    return this.add(brick(w, d, plates, color, this.at(x + (w - 1) / 2), y, this.at(z + (d - 1) / 2), { studs }));
  }
  /** As Site's, but some bricks stand out a little from the others. */
  walls(x0, z0, x1, z1, courses, y, color, hole, longest) {
    const from = this.pieces.length;
    super.walls(x0, z0, x1, z1, courses, y, color, hole, longest);
    if (!this.rough) return this;
    const [cx, cz] = [this.at((x0 + x1) / 2), this.at((z0 + z1) / 2)];
    const [w, d] = [((x1 - x0) * PITCH) / 2, ((z1 - z0) * PITCH) / 2];
    this.pieces.slice(from).forEach((g, i) => {
      if (hash(i * 19 + x0 * 7 + z0) > this.rough) return;
      g.computeBoundingBox();
      const m = g.boundingBox.getCenter(new THREE.Vector3());
      const [a, b] = [(m.x - cx) / (w || 1), (m.z - cz) / (d || 1)];
      const far = 0.022 + 0.03 * hash(i * 7);
      if (abs(b) > abs(a)) g.translate(0, 0, Math.sign(b) * far);
      else g.translate(Math.sign(a) * far, 0, 0);
    });
    return this;
  }
  /** Something with a mesh of its own; `name` says how it moves, `at` is what it turns about. */
  move(name, at, ...geos) {
    const o = name.startsWith('glow') ? { glow: true } : name.startsWith('glass') ? { glass: true } : {};
    this.movers.push({ name, at, geometry: merge(geos), ...o });
    return this;
  }
  /**
   * A round wall about (cx, cz) in the building's own units: `courses` rows of `n` curved bricks
   * with staggered joints. `hole(a, c)` leaves bricks out, a being an angle from -PI to PI, 0 in front.
   */
  round(cx, cz, r, y, courses, n, color, { thick = PITCH, hole = null, plates = 3, studs = true, taper = 0 } = {}) {
    const h = plates * PLATE;
    const half = PI / n;
    for (let c = 0; c < courses; c++) {
      const R = r - taper * c;
      const open = (i) => hole && hole(((((i + 0.5) * half + PI) % TURN) + TURN) % TURN - PI, c);
      for (let i = c % 2; i < 2 * n + (c % 2); i += 2) {
        const [a, b] = [!open(i), !open(i + 1)];
        if (!a && !b) continue;
        const g = 0.004 / R;
        const [from, to] = [(a ? i : i + 1) * half + g, (b ? i + 2 : i + 1) * half - g];
        const geos = [bend(R - thick, R, from, to, 0, h - 0.004, typeof color === 'function' ? color(c, i) : color, 0, max(1, Math.round((to - from) / 0.2)))];
        if (studs && c === courses - 1) {
          const k = max(1, Math.round(((to - from) * R) / PITCH));
          for (let j = 0; j < k; j++) { const q = from + ((j + 0.5) / k) * (to - from); geos.push(knob(typeof color === 'function' ? color(c, i) : color, sin(q) * (R - PITCH / 2), h - 0.004, cos(q) * (R - PITCH / 2))); }
        }
        this.add(merge(geos).translate(cx, y + c * h, cz));
      }
    }
    return y + courses * h;
  }
  /** A pointed roof of curved tiles about (cx, cz), R wide at the eaves and r at the top; returns its top. */
  tiles(cx, cz, R, r, y, h, rows, n, color, rough = 0) {
    for (let k = 0; k < rows; k++) {
      const [r0, r1] = [R + ((r - R) * k) / rows, R + ((r - R) * (k + 1)) / rows];
      const m = max(5, Math.round(n * (0.35 + 0.65 * (r0 / R))));
      const off = (k % 2) * (PI / m) + k * 0.13;
      for (let i = 0; i < m; i++) this.add(bend(max(0.001, r1 - 0.05), r0 + 0.012 + rough * hash(k * 23 + i * 7), off + (i / m) * TURN + 0.006, off + ((i + 1) / m) * TURN - 0.006, 0, h / rows, typeof color === 'function' ? color(k, i) : color, r0 + 0.012 + rough * hash(k * 23 + i * 7) - r1 - 0.014, max(1, Math.round((TURN / m) / 0.22))).translate(cx, y + (k * h) / rows, cz));
    }
    return y + h;
  }
  /** Marks where flames lick once it has been hit hard. */
  fires(...list) {
    this.places.fires.push(...list);
    return this;
  }
  puffs(x, y, z, black = 0) {
    this.smoke.push([x, y, z]);
    this.places.chimneys.push([x, y, z, black]);
    return this;
  }
  /** A pennant with a zigzag tail on a pole that is a piece of cutlery or a twig. */
  pennant(x, z, y, h, tc, k = 1, pole = pick(h, {}, 0.026)) {
    const m = new Raw();
    const [w, t] = [0.44 * k, 0.24 * k];
    const wave = (u) => sin(u * 4.4) * 0.035 * k;
    for (const side of [1, -1]) for (let i = 0; i < 5; i++) {
      const [u, v] = [i / 5, (i + 1) / 5];
      const P = (q, b) => [q * w - (b === 0.5 ? 0 : 0), (b - 0.5) * t * (1 - q * 0.12), wave(q) + side * 0.011];
      const N = (q) => { const s = -cos(q * 4.4) * 0.035 * k * 4.4 / w; const l = hypot(s, 1); return [(s / l) * side, 0, side / l]; };
      if (i < 4) m.quad(P(u, 0), P(v, 0), P(v, 1), P(u, 1), N(u), N(v), N(v), N(u));
      else { m.tri(P(u, 0), P(1.12, 0), P(u, 0.5), N(u), N(v), N(u)); m.tri(P(u, 1), P(1.12, 1), P(u, 0.5), N(u), N(v), N(u)); }
    }
    return this.add(put(pole, { x, y, z }), m.made(tc.main, { x: x + 0.02, y: y + h * 0.9 - t / 2, z }), slab(0.5 * w, 0.03 * k, 0.05 * k, tc.light, { x: x + 0.02 + w * 0.3, y: y + h * 0.9 - t / 2, z: z + wave(0.3) }, 0.004));
  }
  done(height) {
    this.places.height = height;
    this.places.fires.length || this.fires([0, height * 0.6, 0.2]);
    return { pieces: this.pieces, smoke: this.smoke, height, movers: this.movers, places: this.places };
  }
}

/** Mostly one color, now and then another, as from a mixed box. */
export const mix = (main, ...odd) => (c, i) => { const h = hash(c * 97 + i * 13 + 5); return h < 0.09 * odd.length ? odd[Math.floor(h / 0.09)] : main; };
export { BRICK, PITCH, PLATE, as, hash };
