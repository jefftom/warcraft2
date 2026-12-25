// The toy-brick construction kit.
//
// Real brick proportions at game scale: 5 studs across a map tile, so one
// stud pitch is 0.2 world units, a brick is 1.2 pitches tall and a plate is a
// third of a brick. Every function gives a three.js geometry without an index:
// position, normal, color (linear) and `mark`, which says what a corner is made
// of (see KINDS) and whether it belongs to a stud. `userData.prims` lists the
// simple bodies it is made of, so that tools/export_bricks.mjs can tell which
// faces are hidden by other bricks.

import * as THREE from 'three';

export const PITCH = 0.2;
export const BRICK = PITCH * 1.2;
export const PLATE = BRICK / 3;
export const GAP = 0.006;
export const STUD_R = 0.06;
export const STUD_H = 0.042;
const EDGE = 0.013; // how much is taken off every edge

/** What a piece is made of; the shaders know them by these numbers. */
export const KINDS = { plastic: 0, team: 1, glow: 2, chrome: 3, gold: 4, rubber: 5, clear: 6 };
export const STUD = 16; // added to the kind

// Cheerful brick colours.
export const BRICK_COLORS = {
  white: '#f1efe6',
  lightGrey: '#b4b6b8',
  darkGrey: '#74787b',
  black: '#1f1f24',
  yellow: '#fcc917',
  tan: '#e6c98a',
  darkTan: '#a8987a',
  brown: '#6f3f20',
  reddishBrown: '#8a4524',
  green: '#3f9e44',
  brightGreen: '#55c04f',
  darkGreen: '#1f6431',
  limeGreen: '#a9d13a',
  sand: '#dfcfa0',
  transBlue: '#2a8fe6',
  transClear: '#cfe8f4',
  orange: '#fb8020',
  steel: '#cfd4da',
  bone: '#efe6c8',
  darkRed: '#8a231c',
  pink: '#f4a3b4',
  olive: '#7c8a3a',
  blueGrey: '#8fa1b5',
  sky: '#7cc6ec',
  aqua: '#3cb8a8',
  purple: '#7a4fb0',
  lavender: '#b79be0',
  cream: '#fbeecb',
};

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** A geometry that carries the simple bodies it is made of along. */
export class Piece extends THREE.BufferGeometry {
  constructor() {
    super();
    this.userData = { prims: [] };
  }

  applyMatrix4(m) {
    super.applyMatrix4(m);
    // A mirrored piece has its triangles inside out.
    if (m.determinant() < 0) for (const a of Object.values(this.attributes)) flip(a);
    this.userData = { ...this.userData, prims: this.userData.prims.map((p) => ({ ...p, solid: p.solid && { ...p.solid, at: m.clone().multiply(p.solid.at) } })) };
    return this;
  }

  copy(from) {
    super.copy(from);
    this.userData = { ...from.userData, prims: [...(from.userData.prims || [])] };
    return this;
  }
}

function flip(a) {
  const n = a.itemSize;
  for (let i = 0; i < a.count; i += 3) {
    for (let k = 0; k < n; k++) {
      const x = a.array[(i + 1) * n + k];
      a.array[(i + 1) * n + k] = a.array[(i + 2) * n + k];
      a.array[(i + 2) * n + k] = x;
    }
  }
}

/** Puts triangles together; corners share their normal by the face they are given for. */
class Shell {
  constructor() {
    this.p = [];
    this.n = [];
  }

  tri(a, b, c, na, nb, nc) {
    // Slivers are of no use to anybody.
    const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    if (x * x + y * y + z * z < 1e-14) return;
    this.p.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    this.n.push(na.x, na.y, na.z, nb.x, nb.y, nb.z, nc.x, nc.y, nc.z);
  }

  fan(points, normals) {
    for (let i = 1; i + 1 < points.length; i++) this.tri(points[0], points[i], points[i + 1], normals[0], normals[i], normals[i + 1]);
  }

  done(solid) {
    const g = new Piece();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.userData.prims = [{ start: 0, count: this.p.length / 3, solid: solid ? { ...solid, at: new THREE.Matrix4() } : null }];
    return g;
  }
}

/**
 * A body with flat faces whose edges are taken off. `faces` are lists of corners,
 * counterclockwise seen from outside. Faces of the same `group` run into each other
 * without an edge, and `normalAt(face, corner)` may round them.
 */
export function body(points, faces, edge, { groups = null, normalAt = null, solid = null, skip = null } = {}) {
  const s = new Shell();
  const normals = faces.map((f) => {
    const n = V(0, 0, 0);
    for (let i = 0; i < f.length; i++) {
      const a = points[f[i]], b = points[f[(i + 1) % f.length]];
      n.x += (a.y - b.y) * (a.z + b.z);
      n.y += (a.z - b.z) * (a.x + b.x);
      n.z += (a.x - b.x) * (a.y + b.y);
    }
    return n.normalize();
  });
  const owner = new Map(); // directed edge -> face
  faces.forEach((f, k) => f.forEach((a, i) => owner.set(a * 4096 + f[(i + 1) % f.length], k)));
  const soft = (k, a, b) => {
    const o = owner.get(b * 4096 + a);
    return o === undefined || (groups && groups[o] === groups[k]);
  };
  // Where each face's corners have moved to.
  const inset = faces.map((f, k) =>
    f.map((v, i) => {
      const prev = f[(i + f.length - 1) % f.length], next = f[(i + 1) % f.length];
      const p = points[v];
      const e1 = points[prev].clone().sub(p), e2 = points[next].clone().sub(p);
      const l1 = e1.length(), l2 = e2.length();
      e1.divideScalar(l1 || 1);
      e2.divideScalar(l2 || 1);
      const sin = Math.max(0.3, e1.clone().cross(e2).length());
      const at = p.clone();
      // Away from the edge to `prev` one goes along the edge to `next`, and the other way round.
      if (!soft(k, prev, v)) at.addScaledVector(e2, Math.min(edge / sin, l2 * 0.45));
      if (!soft(k, v, next)) at.addScaledVector(e1, Math.min(edge / sin, l1 * 0.45));
      return at;
    }),
  );
  const nor = (k, v) => (normalAt && normalAt(k, v)) || normals[k];
  faces.forEach((f, k) => {
    if (!skip?.has(k)) s.fan(inset[k], f.map((v) => nor(k, v)));
  });
  if (edge > 0) {
    const cornerOf = (k, v) => inset[k][faces[k].indexOf(v)];
    const around = new Map(); // corner -> faces
    faces.forEach((f, k) => {
      f.forEach((a, i) => {
        if (!around.has(a)) around.set(a, []);
        around.get(a).push(k);
        const b = f[(i + 1) % f.length];
        const o = owner.get(b * 4096 + a);
        if (o === undefined || a > b || soft(k, a, b)) return;
        s.fan([cornerOf(k, b), cornerOf(k, a), cornerOf(o, a), cornerOf(o, b)], [nor(k, b), nor(k, a), nor(o, a), nor(o, b)]);
      });
    });
    for (const [v, list] of around) {
      if (list.length < 3) continue;
      // Round the corner, face by face, the way they lie beside each other.
      const ring = [list[0]];
      while (ring.length < list.length) {
        const f = faces[ring[ring.length - 1]];
        const o = owner.get(v * 4096 + f[(f.indexOf(v) + f.length - 1) % f.length]);
        if (o === undefined || ring.includes(o)) break;
        ring.push(o);
      }
      if (ring.length > 2) s.fan(ring.map((k) => cornerOf(k, v)), ring.map((k) => nor(k, v)));
    }
  }
  return s.done(solid);
}

function box(w, h, d, r) {
  const [x, y, z] = [w / 2, h / 2, d / 2];
  const points = [V(-x, -y, -z), V(x, -y, -z), V(x, -y, z), V(-x, -y, z), V(-x, y, -z), V(x, y, -z), V(x, y, z), V(-x, y, z)];
  const faces = [[4, 7, 6, 5], [0, 1, 2, 3], [3, 2, 6, 7], [1, 0, 4, 5], [2, 1, 5, 6], [0, 3, 7, 4]];
  return body(points, faces, r, { solid: { type: 'box', half: [x, y, z] } });
}

// A round body along Y. Few sides give a pyramid with real edges.
function round(rTop, rBottom, h, n) {
  const small = Math.min(Math.max(rTop, rBottom), h / 2);
  const solid = { type: 'frustum', r0: rBottom, r1: rTop, h };
  const ring = (r, y) => Array.from({ length: n }, (_, i) => V(Math.sin((i / n) * Math.PI * 2) * r, y, Math.cos((i / n) * Math.PI * 2) * r));
  const sharpTop = rTop < 0.012;
  const sharpBottom = rBottom < 0.012;
  if (n <= 6) {
    const points = [...ring(Math.max(rBottom, 1e-4), -h / 2), ...ring(Math.max(rTop, 1e-4), h / 2)];
    const faces = Array.from({ length: n }, (_, i) => [i, (i + 1) % n, n + ((i + 1) % n), n + i]);
    faces.push(Array.from({ length: n }, (_, i) => n + i), Array.from({ length: n }, (_, i) => n - 1 - i));
    return body(points, faces, small > 0.05 && !sharpTop && !sharpBottom ? EDGE : 0, { solid });
  }
  const s = new Shell();
  const lean = (rBottom - rTop) / h;
  const len = Math.hypot(1, lean);
  const out = (i) => V(Math.sin((i / n) * Math.PI * 2) / len, lean / len, Math.cos((i / n) * Math.PI * 2) / len);
  const sides = Array.from({ length: n + 1 }, (_, i) => out(i));
  const up = V(0, 1, 0), down = V(0, -1, 0);
  const e = small > 0.05 ? EDGE : 0;
  const eTop = sharpTop ? 0 : Math.min(e, rTop * 0.4), eBottom = sharpBottom ? 0 : Math.min(e, rBottom * 0.4);
  const at = (r, y, i) => V(Math.sin((i / n) * Math.PI * 2) * r, y, Math.cos((i / n) * Math.PI * 2) * r);
  const y0 = -h / 2, y1 = h / 2;
  for (let i = 0; i < n; i++) {
    const [a, b] = [i, i + 1];
    const lo = rBottom - lean * eBottom, hi = rTop + lean * eTop;
    if (sharpTop) s.tri(at(lo, y0 + eBottom, a), at(lo, y0 + eBottom, b), V(0, y1, 0), sides[a], sides[b], out(i + 0.5));
    else if (sharpBottom) s.tri(V(0, y0, 0), at(hi, y1 - eTop, b), at(hi, y1 - eTop, a), out(i + 0.5), sides[b], sides[a]);
    else s.fan([at(lo, y0 + eBottom, a), at(lo, y0 + eBottom, b), at(hi, y1 - eTop, b), at(hi, y1 - eTop, a)], [sides[a], sides[b], sides[b], sides[a]]);
    if (eTop) s.fan([at(hi, y1 - eTop, a), at(hi, y1 - eTop, b), at(rTop - eTop, y1, b), at(rTop - eTop, y1, a)], [sides[a], sides[b], up, up]);
    if (eBottom) s.fan([at(lo, y0 + eBottom, b), at(lo, y0 + eBottom, a), at(rBottom - eBottom, y0, a), at(rBottom - eBottom, y0, b)], [sides[b], sides[a], down, down]);
  }
  const cap = (r, y, n0, turn) => {
    const pts = Array.from({ length: n }, (_, i) => at(r, y, turn ? n - i : i));
    s.fan(pts, pts.map(() => n0));
  };
  if (!sharpTop) cap(rTop - eTop, y1, up, false);
  if (!sharpBottom) cap(rBottom - eBottom, y0, down, true);
  return s.done(solid);
}

/** Says what a piece is made of: 'glow', 'chrome', 'gold', 'rubber' or 'clear'. Team colours stay what they are. */
export function as(kind, geo) {
  const g = geo.attributes.mark ? geo : part(geo, '#ffffff');
  const a = g.attributes.mark.array;
  for (let i = 0; i < a.length; i++) a[i] = KINDS[kind] + (a[i] >= STUD ? STUD : 0);
  return g;
}

/**
 * Colours and places a geometry, keeping its normals.
 * @param {THREE.BufferGeometry} geo
 * @param {THREE.ColorRepresentation} color
 * @param {{x?:number,y?:number,z?:number,rx?:number,ry?:number,rz?:number,sx?:number,sy?:number,sz?:number}} [t]
 */
export function part(geo, color, t = {}) {
  let g = geo;
  if (!(g instanceof Piece)) {
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const flat = geo.index ? geo.toNonIndexed() : geo;
    g = new Piece();
    g.setAttribute('position', flat.attributes.position);
    g.setAttribute('normal', flat.attributes.normal);
    g.userData.prims = [{ start: 0, count: flat.attributes.position.count, solid: null }];
  }
  _e.set(t.rx || 0, t.ry || 0, t.rz || 0);
  _q.setFromEuler(_e);
  _s.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1);
  _p.set(t.x || 0, t.y || 0, t.z || 0);
  g.applyMatrix4(_m.compose(_p, _q, _s));
  _c.set(color);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = _c.r;
    col[i * 3 + 1] = _c.g;
    col[i * 3 + 2] = _c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('mark', new THREE.BufferAttribute(new Float32Array(n), 1));
  return g;
}

export function merge(list) {
  const geos = list.flat(Infinity).filter(Boolean);
  if (geos.length === 1) return geos[0];
  const n = geos.reduce((s, g) => s + g.attributes.position.count, 0);
  const out = new Piece();
  const put = (name, size) => {
    const all = new Float32Array(n * size);
    let at = 0;
    for (const g of geos) {
      const a = g.attributes[name];
      if (a) all.set(a.array, at);
      at += g.attributes.position.count * size;
    }
    out.setAttribute(name, new THREE.BufferAttribute(all, size));
  };
  put('position', 3);
  put('normal', 3);
  put('color', 3);
  put('mark', 1);
  let start = 0;
  for (const g of geos) {
    const count = g.attributes.position.count;
    if (g.index) throw new Error('a piece has to be without an index');
    for (const p of g.userData?.prims?.length ? g.userData.prims : [{ start: 0, count, solid: null }]) out.userData.prims.push({ ...p, start: p.start + start });
    start += count;
  }
  return out;
}

export const rbox = (w, h, d, color, t, r = 0.012) => {
  const least = Math.min(w, h, d);
  const most = Math.max(w, h, d);
  return part(box(w, h, d, least < 0.02 || most < 0.06 ? 0 : Math.min(r, least * 0.3)), color, t);
};
export const cyl = (rTop, rBottom, h, segs, color, t) => part(round(rTop, rBottom, h, segs), color, t);
export const sphere = (r, color, t, w = 16, h = 10) => {
  const big = r * Math.max(t?.sx ?? 1, t?.sy ?? 1, t?.sz ?? 1);
  if (big < 0.05) [w, h] = [Math.min(w, 8), Math.min(h, 5)];
  else if (big < 0.12) [w, h] = [Math.min(w, 10), Math.min(h, 6)];
  const g = part(new THREE.SphereGeometry(r, w, h), color, {});
  g.userData.prims[0].solid = { type: 'ball', r, at: new THREE.Matrix4() };
  return part(g, color, t);
};
export const torus = (r, tube, color, t, arc = Math.PI * 2) => part(new THREE.TorusGeometry(r, tube, 6, Math.max(6, Math.ceil((r > 0.15 ? 18 : 12) * (arc / (Math.PI * 2)))), arc), color, t);

/** One stud with its base on y. Its top edge shades round without costing a triangle. */
export function stud(color, x, y, z, segs = 8) {
  const s = new Shell();
  const at = (i, up) => V(Math.sin(((i + 0.5) / segs) * Math.PI * 2) * STUD_R, up ? STUD_H : 0, Math.cos(((i + 0.5) / segs) * Math.PI * 2) * STUD_R);
  const n = (i, up) => V(Math.sin(((i + 0.5) / segs) * Math.PI * 2), up, Math.cos(((i + 0.5) / segs) * Math.PI * 2)).normalize();
  for (let i = 0; i < segs; i++) s.fan([at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1)], [n(i, 0), n(i + 1, 0), n(i + 1, 0.35), n(i, 0.35)]);
  const top = Array.from({ length: segs }, (_, i) => i);
  s.fan(top.map((i) => at(i, 1)), top.map((i) => n(i, 4.5)));
  const g = part(s.done(null), color, { x, y, z });
  g.attributes.mark.array.fill(STUD);
  return g;
}

const place = (g, x, y, z, ry) => g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, ry || 0, 0)), _s.set(1, 1, 1)));

/**
 * A brick or plate `w` x `d` studs, `plates` plates tall (3 = a brick),
 * standing on (x, y, z) at the centre of its base. ry rotates it about Y.
 */
export function brick(w, d, plates, color, x = 0, y = 0, z = 0, opts = {}) {
  const h = plates * PLATE;
  const out = [rbox(w * PITCH - GAP, h - GAP / 2, d * PITCH - GAP, color, { y: h / 2 }, plates < 2 ? EDGE * 0.8 : EDGE)];
  if (opts.studs !== false) {
    for (let i = 0; i < w; i++) {
      for (let j = 0; j < d; j++) out.push(stud(color, (i - (w - 1) / 2) * PITCH, h - 0.002, (j - (d - 1) / 2) * PITCH));
    }
  }
  return place(merge(out), x, y, z, opts.ry);
}

/** A round 1x1 brick (or plate) centred at (x, z), base at y. */
export function roundBrick(plates, color, x = 0, y = 0, z = 0, opts = {}) {
  const h = plates * PLATE;
  const out = [cyl(PITCH / 2 - GAP, PITCH / 2 - GAP, h - GAP / 2, 12, color, { x, y: y + h / 2, z })];
  if (opts.studs !== false) out.push(stud(color, x, y + h, z));
  return merge(out);
}

// A profile in the plane of Z and Y, `w` wide along X.
function profile(shape, w) {
  const n = shape.length;
  const points = [...shape.map(([z, y]) => V(-w / 2, y, z)), ...shape.map(([z, y]) => V(w / 2, y, z))];
  const faces = shape.map((_, i) => [i, n + i, n + ((i + 1) % n), (i + 1) % n].reverse());
  faces.push(shape.map((_, i) => i).reverse(), shape.map((_, i) => n + i));
  // The planes it lies behind, to tell what is inside.
  const planes = shape.map(([z, y], i) => {
    const [z1, y1] = shape[(i + 1) % n];
    const l = Math.hypot(y1 - y, z1 - z);
    const [nz, ny] = [(y1 - y) / l, -(z1 - z) / l];
    return [0, ny, nz, ny * y + nz * z];
  });
  planes.push([1, 0, 0, w / 2], [-1, 0, 0, w / 2]);
  return body(points, turned(points, faces), EDGE, { solid: { type: 'planes', planes } });
}

// Turns faces round that look inward.
function turned(points, faces) {
  const mid = points.reduce((s, p) => s.add(p), V(0, 0, 0)).divideScalar(points.length);
  return faces.map((f) => {
    const [a, b, c] = [points[f[0]], points[f[1]], points[f[2]]];
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    const m = f.reduce((s, i) => s.add(points[i]), V(0, 0, 0)).divideScalar(f.length);
    return n.dot(m.sub(mid)) < 0 ? [...f].reverse() : f;
  });
}

/**
 * A 45-degree slope brick `w` studs wide and `d` studs deep, one brick tall,
 * sloping down toward +Z (rotate with ry). Base centred on (x, y, z).
 */
export function slope(w, d, color, x = 0, y = 0, z = 0, ry = 0, opts = {}) {
  const D = d * PITCH - GAP;
  const H = BRICK - GAP / 2;
  const lip = PLATE * 0.6;
  // Flat strip at the back (one stud), slope to the front lip.
  const back = Math.min(PITCH, D * 0.6);
  const parts = [part(profile([[-D / 2, 0], [D / 2, 0], [D / 2, lip], [-D / 2 + back, H], [-D / 2, H]], w * PITCH - GAP), color)];
  if (d > 1 && opts.studs !== false) {
    for (let i = 0; i < w; i++) parts.push(stud(color, (i - (w - 1) / 2) * PITCH, H, -D / 2 + back / 2));
  }
  return place(merge(parts), x, y, z, ry);
}

/**
 * A ridge piece `w` studs wide and `d` studs deep that slopes down on both
 * sides (+Z and -Z), leaving `d - 2` studs flat on top. Rotate with ry.
 */
export function ridge(w, d, color, x = 0, y = 0, z = 0, ry = 0) {
  const D = d * PITCH - GAP;
  const H = BRICK - GAP / 2;
  const lip = PLATE * 0.6;
  const parts = [part(profile([[-D / 2, 0], [D / 2, 0], [D / 2, lip], [D / 2 - PITCH, H], [-D / 2 + PITCH, H], [-D / 2, lip]], w * PITCH - GAP), color)];
  for (let i = 0; i < w; i++) {
    for (let j = 0; j < d - 2; j++) parts.push(stud(color, (i - (w - 1) / 2) * PITCH, H, (j - (d - 3) / 2) * PITCH));
  }
  return place(merge(parts), x, y, z, ry);
}

/**
 * A curved brick: a piece of a ring round Y between the angles a0 and a1 (0 looks to +Z),
 * its outside `r0` from the middle below and `r1` above, its inside at `inner`; base on y = 0.
 */
export function arc(r0, r1, inner, h, a0, a1, color, t = {}, segs = 0) {
  const gap = GAP / Math.max(r0, 0.05) / 2;
  [a0, a1] = [a0 + gap, a1 - gap];
  const n = segs || Math.max(1, Math.round((a1 - a0) / 0.36));
  const points = [];
  const dirs = [];
  h -= GAP / 2;
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    const [x, z] = [Math.sin(a), Math.cos(a)];
    dirs.push([x, z]);
    const top = Math.max(r1, 0.004);
    const in1 = Math.min(inner, top * 0.6);
    points.push(V(x * r0, 0, z * r0), V(x * top, h, z * top), V(x * in1, h, z * in1), V(x * inner, 0, z * inner));
  }
  const faces = [];
  const groups = [];
  for (let i = 0; i < n; i++) {
    const [a, b] = [i * 4, i * 4 + 4];
    faces.push([a, b, b + 1, a + 1], [a + 1, b + 1, b + 2, a + 2], [a + 2, b + 2, b + 3, a + 3], [a + 3, b + 3, b, a]);
    groups.push('out', 'top', 'in', 'under');
  }
  faces.push([0, 1, 2, 3], [n * 4 + 3, n * 4 + 2, n * 4 + 1, n * 4]);
  groups.push('a', 'b');
  const lean = (r0 - r1) / h;
  const l = Math.hypot(1, lean);
  const normalAt = (k, v) => {
    if (groups[k] !== 'out') return null;
    const [x, z] = dirs[v >> 2];
    return V(x / l, lean / l, z / l);
  };
  const solid = { type: 'arc', r0, r1, inner, h, a0, a1 };
  return part(body(points, faces, Math.min(EDGE, (r0 - inner) * 0.3), { groups, normalAt, solid }), color, t);
}

/** A cone piece (like the classic 2x2 or 4x4 cones). */
export function conePiece(rBottom, rTop, h, color, x = 0, y = 0, z = 0, withStud = true, segs = 12) {
  const out = [cyl(rTop, rBottom, h, segs, color, { x, y: y + h / 2, z })];
  if (withStud) out.push(stud(color, x, y + h, z));
  return merge(out);
}
