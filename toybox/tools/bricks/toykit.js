// Light pieces for whatever moves: machines, ships, their crews. The same names and arguments as
// kit.js, but a rounded box has 44 triangles instead of 108: its corners keep the normals of its
// faces, so the narrow edge between two of them shades round.
//
// Every piece is one brick. When a machine bursts, each flies off by itself, so hand them over as a
// list and only merge what really is one piece.
import * as THREE from 'three';
import { BRICK_COLORS, BRICK, PITCH, PLATE } from './kit.js';

export { BRICK, PITCH, PLATE };
/** Brighter than kit.js: toys for the floor of a sunny room. */
export const C = {
  ...BRICK_COLORS,
  white: '#f2efe6', cream: '#f3e2b8', lightGrey: '#b4b8bc', darkGrey: '#6c7278', black: '#232428',
  yellow: '#ffc814', orange: '#ff7d1a', tan: '#e2bd76', brown: '#7a4526', reddishBrown: '#96502c',
  green: '#3fa045', brightGreen: '#58c04e', limeGreen: '#b4d636', darkGreen: '#1f6b38', mint: '#9be0b8',
  pink: '#ff9bb8', hotPink: '#f2599b', lilac: '#b58be0', purple: '#7b4fc0', sky: '#7cc8f2', blue: '#2a7bd6', teal: '#1fa6a0',
  skin: '#f6c08a', goblin: '#7fb53a', leafSkin: '#f4c79c', silver: '#d4d9de', bone: '#f0e4c2', dark: '#232428',
};
const STUD_R = 0.06;
const STUD_H = 0.042;
const GAP = 0.006;

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

const fill = (g, name, size, value) => {
  const n = g.attributes.position.count;
  const a = new Float32Array(n * size);
  for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) a[i * size + k] = value[k];
  g.setAttribute(name, new THREE.BufferAttribute(a, size));
  return g;
};

/** Colours a geometry and puts it in its place. Colors stay as they are written (sRGB). */
export function part(geo, color, t = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'fine', 'kind', 'color'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  _m.compose(_p.set(t.x || 0, t.y || 0, t.z || 0), _q.setFromEuler(_e.set(t.rx || 0, t.ry || 0, t.rz || 0)), _s.set(t.sx ?? 1, t.sy ?? 1, t.sz ?? 1));
  g.applyMatrix4(_m);
  _c.set(color).convertLinearToSRGB();
  if (color !== null) fill(g, 'color', 3, [_c.r, _c.g, _c.b]);
  if (!g.attributes.kind) fill(g, 'kind', 1, [0]);
  if (!g.attributes.fine) fill(g, 'fine', 1, [0]);
  return g;
}

/** Puts pieces together into one that never comes apart. */
export function merge(list) {
  const geos = list.flat(9).filter(Boolean);
  if (geos.length === 1) return geos[0];
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['kind', 1], ['fine', 1]]) {
    const all = new Float32Array(geos.reduce((s, g) => s + g.attributes.position.count * size, 0));
    let at = 0;
    for (const g of geos) {
      const a = g.attributes[name];
      if (a) all.set(a.array, at);
      at += g.attributes.position.count * size;
    }
    out.setAttribute(name, new THREE.BufferAttribute(all, size));
  }
  return out;
}

const stuff = (kind) => (g) => (Array.isArray(g) ? g.map(stuff(kind)) : fill(g, 'kind', 1, [kind]));
export const glow = stuff(2);
export const chrome = stuff(3);
export const gold = stuff(4);
export const rubber = stuff(5);
export const clear = stuff(6);
/** Only seen from near: left out of the light mesh and of shadows. */
export const fine = (g) => (Array.isArray(g) ? g.map(fine) : fill(g, 'fine', 1, [1]));

/** Moves, turns and sizes pieces that are ready. */
export function put(g, t) {
  if (Array.isArray(g)) return g.map((x) => put(x, t));
  const s = t.s ?? 1;
  return g.applyMatrix4(_m.compose(_p.set(t.x || 0, t.y || 0, t.z || 0), _q.setFromEuler(_e.set(t.rx || 0, t.ry || 0, t.rz || 0)), _s.set((t.sx ?? 1) * s, (t.sy ?? 1) * s, (t.sz ?? 1) * s)));
}

class Mesh {
  constructor() {
    this.p = [];
    this.n = [];
  }

  tri(...corners) {
    for (const [p, n] of corners) {
      this.p.push(...p);
      this.n.push(...n);
    }
  }

  quad(a, b, c, d) {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    return g;
  }
}

/** A box with its edges broken. */
function boxGeometry(w, h, d, r) {
  const m = new Mesh();
  const half = [w / 2, h / 2, d / 2];
  // The corner of the box in direction s, as it belongs to the face that looks along `axis`.
  const at = (s, axis) => [s.map((k, i) => k * (half[i] - (i === axis ? 0 : r))), [0, 1, 2].map((i) => (i === axis ? s[i] : 0))];
  const flip = (list, over) => (over ? list.reverse() : list);
  for (let a = 0; a < 3; a++) {
    const [b, c] = [(a + 1) % 3, (a + 2) % 3];
    const s = (i, j, k) => {
      const v = [];
      v[a] = i;
      v[b] = j;
      v[c] = k;
      return v;
    };
    for (const i of [-1, 1]) {
      m.quad(...flip([at(s(i, -1, -1), a), at(s(i, 1, -1), a), at(s(i, 1, 1), a), at(s(i, -1, 1), a)], i < 0));
      // The edges along c, between the faces a and b.
      for (const j of [-1, 1]) m.quad(...flip([at(s(i, j, -1), a), at(s(i, j, -1), b), at(s(i, j, 1), b), at(s(i, j, 1), a)], i * j < 0));
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) m.tri(...flip([at([x, y, z], 0), at([x, y, z], 1), at([x, y, z], 2)], x * y * z < 0));
  return m.done();
}

/**
 * Something turned on a lathe. rows: [radius, height, how far its normal leans up (-1 to 1)] from bottom to top;
 * a row with radius 0 closes it.
 */
function turned(rows, segs) {
  const m = new Mesh();
  const at = ([r, y, up], i) => {
    const a = (i / segs) * Math.PI * 2;
    const k = Math.sqrt(Math.max(0, 1 - up * up));
    return [[Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(a) * k, up, Math.cos(a) * k]];
  };
  for (let j = 0; j + 1 < rows.length; j++) {
    for (let i = 0; i < segs; i++) {
      const [a, b, c, d] = [at(rows[j], i), at(rows[j], i + 1), at(rows[j + 1], i + 1), at(rows[j + 1], i)];
      if (rows[j][0] === 0) m.tri([a[0], [0, Math.sign(rows[j][2]) || -1, 0]], c, d);
      else if (rows[j + 1][0] === 0) m.tri(a, b, d);
      else m.quad(a, b, c, d);
    }
  }
  return m.done();
}

/** Flat ends without a corner in the middle. */
function cap(m, r, y, segs, up) {
  const at = (i) => [[Math.sin((i / segs) * Math.PI * 2) * r, y, Math.cos((i / segs) * Math.PI * 2) * r], [0, up, 0]];
  for (let i = 1; i + 1 < segs; i++) m.tri(...(up > 0 ? [at(0), at(i), at(i + 1)] : [at(0), at(i + 1), at(i)]));
}

function cylGeometry(rTop, rBottom, h, segs, bottom = true) {
  const b = Math.min(0.012, h * 0.3, Math.max(rTop, rBottom) * 0.3);
  const lean = (rBottom - rTop) / Math.hypot(rBottom - rTop, h);
  const rows = [];
  const m = new Mesh();
  if (rBottom > 0.004) {
    if (bottom) rows.push([Math.max(0.001, rBottom - b), -h / 2, -1]);
    rows.push([rBottom, -h / 2 + (bottom ? b : 0), lean]);
  } else rows.push([rBottom, -h / 2, lean]);
  if (rTop > 0.004) rows.push([rTop, h / 2 - b, lean], [Math.max(0.001, rTop - b), h / 2, 1]);
  else rows.push([Math.max(rTop, 0.0005), h / 2, lean]);
  const g = turned(rows, segs);
  m.p = [...g.attributes.position.array];
  m.n = [...g.attributes.normal.array];
  if (bottom && rBottom > 0.004) cap(m, rBottom - b, -h / 2, segs, -1);
  if (rTop > 0.004) cap(m, rTop - b, h / 2, segs, 1);
  return m.done();
}

const few = (r, segs) => segs ?? (r < 0.03 ? 6 : r < 0.07 ? 8 : r < 0.16 ? 12 : 16);

export const rbox = (w, h, d, color, t, r = 0.014) => part(boxGeometry(w, h, d, Math.min(r, w * 0.35, h * 0.35, d * 0.35)), color, t);
export const cyl = (rTop, rBottom, h, segs, color, t) => part(cylGeometry(rTop, rBottom, h, few(Math.max(rTop, rBottom), segs || undefined)), color, t);
export const sphere = (r, color, t, w = 12, h = 8) => part(new THREE.SphereGeometry(r, Math.min(w, 16), Math.min(h, 10)), color, t);
export const torus = (r, tube, color, t, arc = Math.PI * 2, segs = 14) => part(new THREE.TorusGeometry(r, tube, 6, segs, arc), color, t);
/** Something turned on a lathe: rows of [radius, height], smooth all over. */
export function lathe(rows, color, t, segs = 12) {
  return part(new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), segs), color, t);
}

/** One stud with its base on y. */
export function stud(color, x, y, z, segs = 8) {
  return fine(part(cylGeometry(STUD_R, STUD_R, STUD_H, Math.min(segs, 10), false), color, { x, y: y + STUD_H / 2, z }));
}

/** A brick or plate `w` x `d` studs, `plates` plates tall, standing on (x, y, z). opts: ry, studs (false: smooth on top). */
export function brick(w, d, plates, color, x = 0, y = 0, z = 0, opts = {}) {
  const h = plates * PLATE;
  const out = [rbox(w * PITCH - GAP, h - GAP / 2, d * PITCH - GAP, color, { y: h / 2 })];
  if (opts.studs !== false) for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) out.push(stud(color, (i - (w - 1) / 2) * PITCH, h, (j - (d - 1) / 2) * PITCH));
  return put(merge(out), { x, y, z, ry: opts.ry });
}

/** The same with pitches of its own, for bodies smaller than the big bricks: `p` is the distance of two studs. */
export function small(w, d, h, color, t = {}, p = 0.1, studs = true) {
  const out = [rbox(w * p - 0.004, h, d * p - 0.004, color, {}, 0.012)];
  if (studs) for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) out.push(fine(part(cylGeometry(p * 0.3, p * 0.3, p * 0.2, 8, false), color, { x: (i - (w - 1) / 2) * p, y: h / 2 + p * 0.1, z: (j - (d - 1) / 2) * p })));
  return put(merge(out), t);
}

export function roundBrick(plates, color, x = 0, y = 0, z = 0, opts = {}) {
  const h = plates * PLATE;
  const out = [cyl(PITCH / 2 - GAP, PITCH / 2 - GAP, h - GAP / 2, 10, color, { x, y: y + h / 2, z })];
  if (opts.studs !== false) out.push(stud(color, x, y + h, z));
  return merge(out);
}

/** A flat shape [[x, y]...], cut `depth` thick along z (its middle at 0), with broken edges. */
export function plate(points, depth, color, t = {}, bevel = 0.01) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: Math.max(0.002, depth - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 6 });
  g.translate(0, 0, -Math.max(0.002, depth - bevel * 2) / 2);
  return part(g, color, t);
}

/** A slope brick, one stud flat at the back, down toward +Z. */
export function slope(w, d, color, x = 0, y = 0, z = 0, ry = 0, opts = {}) {
  const D = d * PITCH - GAP;
  const H = BRICK - GAP / 2;
  const back = Math.min(PITCH, D);
  const g = plate([[-D / 2, 0], [D / 2, 0], [D / 2, PLATE * 0.6], [-D / 2 + back, H], [-D / 2, H]], w * PITCH - GAP, color, {}, 0.008);
  const out = [put(g, { ry: -Math.PI / 2 })];
  if (d > 1 && opts.studs !== false) for (let i = 0; i < w; i++) out.push(stud(color, (i - (w - 1) / 2) * PITCH, H, -D / 2 + back / 2));
  return put(merge(out), { x, y, z, ry });
}

export function conePiece(rBottom, rTop, h, color, x = 0, y = 0, z = 0, withStud = true, segs = 12) {
  const out = [cyl(rTop, rBottom, h, segs, color, { x, y: y + h / 2, z })];
  if (withStud) out.push(stud(color, x, y + h, z));
  return merge(out);
}

/** A soft rounded cube, like the heads of the toy people. k: 2 is a ball, 8 nearly a box. */
export function pillow(w, h, d, color, t, k = 4.5, n = 4) {
  const g = new THREE.BoxGeometry(2, 2, 2, n, n, n);
  const p = g.attributes.position;
  const nor = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)].map((c) => Math.sin((c * Math.PI) / 4) * Math.SQRT2);
    const l = Math.pow(v.reduce((s, c) => s + Math.abs(c) ** k, 0), 1 / k);
    const u = v.map((c) => c / l);
    p.setXYZ(i, (u[0] * w) / 2, (u[1] * h) / 2, (u[2] * d) / 2);
    const m = u.map((c, j) => (Math.sign(c) * Math.abs(c) ** (k - 1)) / [w, h, d][j]);
    const ml = Math.hypot(...m);
    nor.setXYZ(i, m[0] / ml, m[1] / ml, m[2] / ml);
  }
  return part(g, color, t);
}

/** A rod between two points. */
export function rod(from, to, r0, r1, color, segs) {
  const a = new THREE.Vector3(...from);
  const d = new THREE.Vector3(...to).sub(a);
  const g = cyl(r1, r0, d.length(), segs, color);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  return g.translate(a.x + d.x / 2, a.y + d.y / 2, a.z + d.z / 2);
}

/** A rope or a bent wire through points. */
export function cord(points, r, color, n = 8, sides = 5) {
  return part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n, r, sides), color);
}

/**
 * The head of a toy person, as pieces around its middle: a rounded cube `s` wide that looks along +z, with black oval eyes.
 * mouth: smile, open, worried, grin, teeth, flat. More: brows (color), nose (color), ears (goblin's).
 */
export function head(s, skin, { mouth = 'smile', brows = null, nose = null, ears = false, freckles = false, eyes = 1, lashes = false } = {}) {
  const z = s * 0.5;
  const out = [pillow(s, s * 0.92, s * 0.94, skin)];
  const face = [];
  for (const k of [-1, 1]) {
    face.push(sphere(s * 0.075 * eyes, C.black, { x: k * s * 0.2, y: s * 0.06, z: z * 0.92, sy: 1.5, sz: 0.45 }, 8, 6));
    face.push(sphere(s * 0.024 * eyes, '#ffffff', { x: k * s * 0.2 + s * 0.025, y: s * 0.11, z: z * 0.985, sz: 0.4 }, 6, 4));
    if (brows) face.push(rbox(s * 0.2, s * 0.05, s * 0.05, brows, { x: k * s * 0.2, y: s * 0.24, z: z * 0.93, rz: mouth === 'worried' ? -k * 0.4 : k * 0.35 }));
    if (freckles) face.push(sphere(s * 0.025, '#d98a55', { x: k * s * 0.32, y: -s * 0.08, z: z * 0.88, sz: 0.4 }, 5, 4));
    if (lashes) face.push(rbox(s * 0.11, s * 0.03, s * 0.03, C.black, { x: k * s * 0.27, y: s * 0.17, z: z * 0.92, rz: k * 0.5 }));
  }
  if (mouth === 'smile') face.push(torus(s * 0.13, s * 0.022, '#6b2b22', { y: -s * 0.09, z: z * 0.95, rz: Math.PI + 0.35 }, Math.PI - 0.7, 6));
  if (mouth === 'worried') face.push(torus(s * 0.1, s * 0.022, '#6b2b22', { y: -s * 0.27, z: z * 0.95, rz: 0.35 }, Math.PI - 0.7, 6));
  if (mouth === 'open') face.push(sphere(s * 0.1, '#7a2420', { y: -s * 0.18, z: z * 0.9, sy: 1.15, sz: 0.5 }, 10, 6), sphere(s * 0.06, '#ff7a7a', { y: -s * 0.24, z: z * 0.96, sz: 0.3, sy: 0.7 }, 6, 4));
  if (mouth === 'grin') face.push(rbox(s * 0.42, s * 0.14, s * 0.06, '#ffffff', { y: -s * 0.18, z: z * 0.93 }, 0.02), rbox(s * 0.42, s * 0.018, s * 0.065, '#6b2b22', { y: -s * 0.18, z: z * 0.935 }, 0.002));
  if (mouth === 'teeth') face.push(rbox(s * 0.44, s * 0.07, s * 0.06, '#5a2320', { y: -s * 0.2, z: z * 0.92 }, 0.02), ...[-1, 1].map((k) => cyl(0.002, s * 0.045, s * 0.13, 6, '#ffffff', { x: k * s * 0.13, y: -s * 0.14, z: z * 0.97 })));
  if (mouth === 'flat') face.push(rbox(s * 0.22, s * 0.035, s * 0.04, '#6b2b22', { y: -s * 0.19, z: z * 0.95 }, 0.004));
  if (nose) out.push(sphere(s * 0.1, nose, { y: -s * 0.05, z: z * 1.02 }, 8, 6));
  if (ears) for (const k of [-1, 1]) out.push(cyl(0.003, s * 0.14, s * 0.42, 6, skin, { x: k * s * 0.62, y: s * 0.02, rz: -k * 1.75, sz: 0.5 }));
  return [merge([out, fine(face)])];
}

/** Arms, with a round mitten at the end; from the shoulder to the hand. */
export const arm = (from, to, r, sleeve, hand) => merge([rod(from, to, r, r * 0.9, sleeve, 8), sphere(r * 1.35, hand, { x: to[0], y: to[1], z: to[2] }, 8, 6)]);
export const boot = (x, y, z, s, color) => pillow(s, s * 0.8, s * 1.35, color, { x, y: y + s * 0.4, z: z + s * 0.12 }, 4, 3);

/** A cart's wheel standing in the plane x: tire, disc and studs around the hub, so that everybody sees it roll. */
export function wheel(x, y, z, r, wide, { tire = C.black, disc = C.yellow, hub = C.white, dots = 5, flat = false } = {}) {
  const on = (g) => put(g, { rz: Math.PI / 2 });
  const out = [on(rubber(cyl(r, r, wide, 16, tire))), on(cyl(r * 0.7, r * 0.7, wide + 0.02, 14, disc)), on(cyl(r * 0.24, r * 0.24, wide + 0.05, 8, hub))];
  if (!flat) for (let i = 0; i < dots; i++) out.push(put(on(fine(cyl(r * 0.12, r * 0.12, wide + 0.045, 6, hub))), { y: Math.cos((i / dots) * Math.PI * 2) * r * 0.47, z: Math.sin((i / dots) * Math.PI * 2) * r * 0.47 }));
  return put(merge(out), { x, y, z });
}

/** A little flag in the team's color on a pole, waving toward -z. */
export const flag = (x, y, z, h, color, w = 0.2) => [rod([x, y, z], [x, y + h, z], 0.012, 0.012, C.white, 6), rbox(0.018, w * 0.62, w, color, { x, y: y + h - w * 0.36, z: z - w / 2 - 0.012 }, 0.006), sphere(0.022, C.yellow, { x, y: y + h, z }, 8, 6)];

/** The team's colors, as the tools write them down and the shader finds them again. */
export const TEAM = { main: '#ff00ff', dark: '#8000ff', light: '#ff80ff' };
