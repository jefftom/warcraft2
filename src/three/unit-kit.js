// The shared kit for unit models: rigs, the parts figures are made of, and the
// poses every figure on foot has in common. Used by units.js, heroes.js,
// siege.js, flyers.js and ships.js.
//
// A model is a set of rigid parts, each tied to one bone of its rig. A builder
// fills a `Kit` with geometries in model space (facing +z, feet or keel at
// y = 0); a pose function moves the bones of a `Pose` from the game state.

import * as THREE from 'three';
import { box, cyl, cone, sphere, ico, dodeca, prism, finish, mix } from './geo.js';
import { SWATCH } from './palette.js';

export const TAU = Math.PI * 2;
export const HALF_PI = Math.PI / 2;
export const MAX_BONES = 16;

// Unit-only colours (everything else comes from SWATCH).
export const COL = {
  linen: '#dcc79a',
  linenDark: '#b09862',
  trousers: '#6b5338',
  boot: '#4d3523',
  straw: '#e6c262',
  strawLight: '#f1d987',
  beard: '#8a5a2e',
  eye: '#21150d',
  mail: '#7c838b',
  leatherDark: '#523620',
  olive: '#5f6038',
  burlap: '#c4a46e',
  burlapDark: '#94784a',
  coat: '#efe9dd',
  coatDark: '#b9ae9d',
  mane: '#4a3628',
  hoof: '#2f2721',
  slit: '#141414',
  string: '#efe6cf',
  feather: '#f4f1e8',
  orc: '#a4bd55',
  orcLight: '#bccf74',
  orcDark: '#6f8c34',
  moss: '#7cc49c',
  mossDark: '#4c9270',
  tusk: '#f5ecd2',
  horn: '#e3d6b8',
  hornDark: '#a08c64',
  amber: '#ffc23a',
  fur: '#6e4c30',
  furDark: '#4a3220',
  wolf: '#858b95',
  wolfDark: '#4d525c',
  wolfLight: '#cdd0d3',
};

export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (v) => {
  v = clamp01(v);
  return v * v * (3 - 2 * v);
};
export const lerp = (a, b, t) => a + (b - a) * t;
export const approach = (v, target, k) => v + (target - v) * Math.min(1, k);
export const wrapAngle = (a) => a - TAU * Math.round(a / TAU);

// ---- model-building helpers --------------------------------------------------

const _m4 = new THREE.Matrix4();
const _eu = new THREE.Euler();
const _qa = new THREE.Quaternion();
const _va = new THREE.Vector3();
const _vb = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/** Rotates (rx, ry, rz) then translates (x, y, z) a geometry in place. */
export function xform(g, t) {
  _eu.set(t.rx || 0, t.ry || 0, t.rz || 0);
  _qa.setFromEuler(_eu);
  const s = t.s || 1;
  _m4.compose(_va.set(t.x || 0, t.y || 0, t.z || 0), _qa, _vb.set(s, s, s));
  g.applyMatrix4(_m4);
  return g;
}

/** Orients a geometry built along +Y so it runs from point a to point b. */
export function between(g, a, b) {
  _vb.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  _qa.setFromUnitVectors(_up, _vb);
  _m4.makeRotationFromQuaternion(_qa);
  _m4.setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  g.applyMatrix4(_m4);
  return g;
}

export const dist3 = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
/** A box from a to b, w wide and d deep. */
export const strut = (a, b, w, d, color) => between(box(w, dist3(a, b), d, color), a, b);
/** A tapered cylinder from a (radius r0) to b (radius r1). */
export const rod = (a, b, r0, r1, segs, color) => between(cyl(r1, r0, dist3(a, b), segs, color), a, b);
export const scalePts = (pts, k) => pts.map(([x, y]) => [x * k, y * k]);

/** An open elliptical frustum (a cloth skirt): top radii (x, z), bottom radii (x, z), height h. */
export function skirt(topRx, topRz, botRx, botRz, h, segs, color, t) {
  const g = new THREE.CylinderGeometry(1, 1, h, segs, 1, true);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const top = p.getY(i) > 0;
    p.setX(i, p.getX(i) * (top ? topRx : botRx));
    p.setZ(i, p.getZ(i) * (top ? topRz : botRz));
  }
  return finish(g, color, t);
}

/** Collects model parts, each tagged with a bone and a material: m(atte), x (metal) or g(low). */
export class Kit {
  constructor(rig) {
    this.rig = rig;
    this.parts = [];
    this.bone = 0;
  }

  on(name) {
    this.bone = this.rig.b[name];
    if (this.bone === undefined) throw new Error(`unknown bone ${name}`);
    return this;
  }

  m(...geos) {
    for (const g of geos) this.parts.push({ g, bone: this.bone, mat: 'matte' });
    return this;
  }

  x(...geos) {
    for (const g of geos) this.parts.push({ g, bone: this.bone, mat: 'metal' });
    return this;
  }

  g(...geos) {
    for (const g of geos) this.parts.push({ g, bone: this.bone, mat: 'glow' });
    return this;
  }

  /** Builds parts in a local frame, then places them all with transform t. */
  local(t, fn) {
    const n = this.parts.length;
    fn();
    for (let i = n; i < this.parts.length; i++) xform(this.parts[i].g, t);
    return this;
  }
}

/** Darkens vertices near the ground: a cheap baked ambient occlusion. */
export function shadeAO(g) {
  const p = g.attributes.position;
  const c = g.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const k = 0.66 + 0.34 * smooth(p.getY(i) / 0.34);
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k);
  }
}

export function tagBone(g, bone) {
  const n = g.attributes.position.count;
  g.setAttribute('aBone', new THREE.BufferAttribute(new Float32Array(n).fill(bone), 1));
}

// ---- rigs ---------------------------------------------------------------------

/**
 * @param {Array<{name:string, parent?:string, pivot:number[], dir?:number[]}>} defs
 *   bones in order (parents before children); pivot in model space (bind pose);
 *   dir is the bone's rest direction, used when aiming it at a point.
 * @param {object} opts build, pose, metrics {height, radius}; optional: scale,
 *   `optional` bones left out of still models, `turn` (how fast it swings round,
 *   default 13), `soft` (no dark feet: for things that do not stand on the
 *   ground), `sea` with `size` [half length, half width] for ships, and
 *   whatever else the pose function reads from `this`.
 */
export function makeRig(type, defs, opts) {
  const b = {};
  defs.forEach((d, i) => (b[d.name] = i));
  const scale = opts.scale || 1;
  const rig = {
    // Anything else a pose function wants to know travels along as given.
    ...opts,
    type,
    nb: defs.length,
    b,
    scale,
    parents: defs.map((d) => (d.parent ? b[d.parent] : -1)),
    pivots: defs.map((d) => new THREE.Vector3(...d.pivot).multiplyScalar(scale)),
    dirs: defs.map((d) => new THREE.Vector3(...(d.dir || [0, -1, 0])).normalize()),
    optional: new Set((opts.optional || []).map((n) => b[n])),
  };
  rig.parents.forEach((p, i) => {
    if (p >= i || p === undefined) throw new Error(`${type}: bone ${defs[i].name} must come after its parent`);
  });
  if (rig.nb > MAX_BONES) throw new Error(`${type}: too many bones`);
  return rig;
}

// Bind-pose landmarks shared by the humanoid rigs.
export const HAND_L = [0.2, 0.3, 0];
export const HAND_R = [-0.2, 0.3, 0];

export function humanBones(left = [], right = [], extra = []) {
  return [
    { name: 'root', pivot: [0, 0.3, 0] },
    { name: 'torso', parent: 'root', pivot: [0, 0.36, 0] },
    { name: 'head', parent: 'torso', pivot: [0, 0.58, 0] },
    { name: 'legL', parent: 'root', pivot: [0.072, 0.3, 0] },
    { name: 'legR', parent: 'root', pivot: [-0.072, 0.3, 0] },
    { name: 'armL', parent: 'torso', pivot: [0.185, 0.53, 0] },
    ...left,
    { name: 'armR', parent: 'torso', pivot: [-0.185, 0.53, 0] },
    ...right,
    ...extra,
  ];
}

export function humanLegs(k, trousers, boot, opts = {}) {
  for (const s of [1, -1]) {
    k.on(s > 0 ? 'legL' : 'legR');
    const x = 0.072 * s;
    k.m(cyl(0.052, 0.044, 0.21, 6, trousers, { x, y: 0.2 }));
    if (opts.tallBoots) {
      k.m(box(0.1, 0.14, 0.15, boot, { x, y: 0.07, z: 0.02 }));
      k.m(box(0.112, 0.035, 0.112, mix(boot, '#000', 0.25), { x, y: 0.145 }));
    } else if (opts.sabaton) {
      k.x(box(0.1, 0.08, 0.155, boot, { x, y: 0.04, z: 0.025 }));
      k.x(box(0.07, 0.12, 0.03, SWATCH.steel, { x, y: 0.17, z: 0.045 }));
    } else {
      k.m(box(0.098, 0.085, 0.15, boot, { x, y: 0.042, z: 0.024 }));
      k.m(box(0.104, 0.03, 0.104, mix(boot, '#000', 0.25), { x, y: 0.1 }));
    }
  }
}

export function humanFace(k, y, z, opts = {}) {
  k.m(sphere(opts.r || 0.12, 8, 6, SWATCH.skin, { y, z }));
  k.m(box(0.034, 0.05, 0.05, SWATCH.skinDark, { y: y - 0.012, z: z + 0.118 }));
  for (const s of [1, -1]) k.m(box(0.024, 0.034, 0.014, COL.eye, { x: 0.043 * s, y: y + 0.016, z: z + 0.101 }));
}

// -- orcs: shared parts -------------------------------------------------------------

/** Broad jaw, tusks, heavy brow and pointed ears; (y, z) is the middle of the skull. */
export function orcFace(k, y, z, skin, dark, opts = {}) {
  const r = opts.r || 0.115;
  k.m(sphere(r, 8, 6, skin, { y, z, sx: 1.06, sy: 0.95 }));
  k.m(cyl(r * 0.98, r * 0.76, 0.085, 7, skin, { y: y - r * 0.62, z: z + r * 0.36, ry: TAU / 14 }));
  k.m(box(0.05, 0.042, 0.045, dark, { y: y - r * 0.08, z: z + r * 1.04 }));
  k.m(box(0.115, 0.014, 0.02, COL.eye, { y: y - r * 0.4, z: z + r * 1.08 }));
  for (const s of [1, -1]) {
    k.m(box(r * 0.72, 0.026, 0.045, dark, { x: r * 0.36 * s, y: y + r * 0.42, z: z + r * 0.84, rz: 0.3 * s }));
    k.m(box(0.04, 0.03, 0.016, COL.amber, { x: 0.049 * s, y: y + r * 0.13, z: z + r * 0.93, ry: 0.3 * s }));
    k.m(box(0.014, 0.018, 0.012, COL.eye, { x: 0.047 * s, y: y + r * 0.12, z: z + r * 1.005, ry: 0.3 * s }));
    k.m(cone(0.02, 0.085, 5, COL.tusk, { x: 0.056 * s, y: y - r * 0.38, z: z + r * 1.16, rx: 0.12, rz: -0.18 * s }));
    k.m(cone(0.036, 0.16, 4, skin, { x: (r + 0.052) * s, y: y + r * 0.16, z: z - 0.012, rz: -1.15 * s, ry: 0.3 * s, sz: 0.55 }));
  }
}

/** A curved horn growing out of (x, y, z) to the side s, bending up. */
export function horn(k, x, y, z, s, size) {
  const a = [x * s, y, z];
  const b = [(x + 0.085 * size) * s, y + 0.025 * size, z + 0.01];
  const c = [(x + 0.125 * size) * s, y + 0.115 * size, z + 0.025];
  k.m(rod(a, b, 0.036 * size, 0.03 * size, 5, COL.hornDark));
  k.m(rod(b, c, 0.031 * size, 0.017 * size, 5, COL.horn));
  k.m(rod(c, [(x + 0.115 * size) * s, y + 0.19 * size, z + 0.04], 0.017 * size, 0.002, 5, COL.tusk));
}

/** Loincloth flaps front and back with a light hem, hanging from y; rz is the belt's depth. */
export function loincloth(k, y, w, h, rz, tc) {
  for (const s of [1, -1]) {
    k.m(box(w, h, 0.022, tc.main, { y: y - h / 2, z: rz * s, rx: -0.12 * s }));
    k.m(box(w + 0.006, 0.028, 0.026, tc.light, { y: y - h + 0.012, z: (rz + h * 0.06) * s, rx: -0.12 * s }));
  }
}

export function orcLegs(k, x0, skin, trousers, r) {
  for (const s of [1, -1]) {
    k.on(s > 0 ? 'legL' : 'legR');
    const x = x0 * s;
    k.m(cyl(r, r * 0.84, 0.2, 6, trousers, { x, y: 0.2 }));
    k.m(cyl(r * 1.06, r * 0.98, 0.075, 6, COL.fur, { x, y: 0.1 }));
    k.m(box(r * 2, 0.065, 0.165, skin, { x, y: 0.034, z: 0.032 }));
    for (const t of [-1, 1]) k.m(box(0.024, 0.026, 0.03, COL.hornDark, { x: x + t * r * 0.5, y: 0.022, z: 0.12 }));
  }
}

/** Bare muscular arms with a leather bracer, hanging from the shoulders to the hands. */
export function orcArms(k, sx, sy, hy, r, skin) {
  const len = sy - hy;
  for (const s of [1, -1]) {
    k.on(s > 0 ? 'armL' : 'armR');
    k.m(ico(r * 1.35, 0, skin, { x: sx * s, y: sy }));
    k.m(cyl(r, r * 0.86, len * 0.48, 6, skin, { x: (sx + 0.004) * s, y: sy - len * 0.28 }));
    k.m(cyl(r * 0.98, r * 0.8, len * 0.38, 6, SWATCH.leather, { x: (sx + 0.01) * s, y: sy - len * 0.7 }));
    k.m(ico(r * 1.02, 0, skin, { x: (sx + 0.012) * s, y: hy }));
  }
}

/** Bones of an orc on foot; the weapon hand comes first so the other can reach for the haft. */
export function orcBones({ hip, hipX, waist, neck, neckZ = 0, shoulder, right = [], extra = [] }) {
  return [
    { name: 'root', pivot: [0, hip, 0] },
    { name: 'torso', parent: 'root', pivot: [0, waist, 0] },
    { name: 'head', parent: 'torso', pivot: [0, neck, neckZ] },
    { name: 'legL', parent: 'root', pivot: [hipX, hip, 0] },
    { name: 'legR', parent: 'root', pivot: [-hipX, hip, 0] },
    { name: 'armR', parent: 'torso', pivot: [-shoulder[0], shoulder[1], 0] },
    ...right,
    { name: 'armL', parent: 'torso', pivot: [shoulder[0], shoulder[1], 0] },
    ...extra,
  ];
}

// -- workers: shared parts ----------------------------------------------------------

/** A worker's axe and pick, held in the right fist with the handle pointing forward. */
export function workTools(k, hand, wood, blade) {
  const at = { x: hand[0], y: hand[1], z: hand[2] };
  k.on('axe').local(at, () => {
    k.m(cyl(0.019, 0.019, 0.46, 5, wood, { z: 0.15, rx: HALF_PI }));
    k.x(prism([[-0.035, 0.02], [0.04, 0.02], [0.08, -0.12], [-0.065, -0.12]], 0.028, blade, { z: 0.33, ry: HALF_PI }));
    k.x(box(0.036, 0.055, 0.065, SWATCH.ironDark, { z: 0.33, y: 0.012 }));
  });
  k.on('pick').local(at, () => {
    k.m(cyl(0.019, 0.019, 0.46, 5, wood, { z: 0.15, rx: HALF_PI }));
    k.x(box(0.036, 0.06, 0.055, SWATCH.ironDark, { z: 0.35 }));
    k.x(cone(0.027, 0.17, 4, SWATCH.iron, { z: 0.335, y: 0.1, rx: -0.3 }));
    k.x(cone(0.027, 0.17, 4, SWATCH.iron, { z: 0.335, y: -0.1, rx: Math.PI + 0.3 }));
  });
}

/** What a worker carries home on the right shoulder; `sack` and `logs` place them. No sack for those who have a basket. */
export function workLoads(k, sack = {}, logs = {}) {
  if (sack) k.on('sack').local(sack, () => {
    k.m(ico(0.165, 1, COL.burlap, { x: -0.1, y: 0.5, z: -0.2, s: 1 }));
    k.m(ico(0.12, 0, COL.burlapDark, { x: -0.12, y: 0.4, z: -0.19 }));
    k.m(rod([-0.11, 0.62, -0.17], [-0.15, 0.72, -0.1], 0.065, 0.04, 6, COL.burlapDark));
    k.x(dodeca(0.045, SWATCH.gold, { x: -0.06, y: 0.635, z: -0.24 }));
    k.x(dodeca(0.04, SWATCH.gold, { x: -0.17, y: 0.62, z: -0.25 }));
    k.x(dodeca(0.035, SWATCH.gold, { x: -0.21, y: 0.56, z: -0.17 }));
  });
  k.on('logs').local(logs, () => {
    for (const [x, y, z, l] of [
      [-0.25, 0.62, 0.02, 0.5],
      [-0.17, 0.625, -0.02, 0.52],
      [-0.21, 0.69, 0.0, 0.47],
    ]) {
      k.m(cyl(0.043, 0.043, l, 6, SWATCH.bark, { x, y, z, rx: HALF_PI }));
      k.m(cyl(0.034, 0.034, l + 0.014, 6, SWATCH.woodLight, { x, y, z, rx: HALF_PI }));
    }
    k.m(box(0.19, 0.17, 0.035, COL.leatherDark, { x: -0.21, y: 0.65, z: 0.0 }));
  });
}

// ---- posing -----------------------------------------------------------------------

/** Per-bone pose for one unit: euler rotation, translation, scale, and optional aim/orient. */
export class Pose {
  constructor() {
    this.r = new Float32Array(MAX_BONES * 3);
    this.t = new Float32Array(MAX_BONES * 3);
    this.s = new Float32Array(MAX_BONES * 3);
    this.mode = new Uint8Array(MAX_BONES);
    this.w = new Float32Array(MAX_BONES);
    this.tgt = new Float32Array(MAX_BONES * 3);
    this.ref = new Int8Array(MAX_BONES);
    this.W = Array.from({ length: MAX_BONES }, () => new THREE.Matrix4());
  }

  reset(nb) {
    this.r.fill(0, 0, nb * 3);
    this.t.fill(0, 0, nb * 3);
    this.s.fill(1, 0, nb * 3);
    this.mode.fill(0, 0, nb);
  }

  rot(j, x, y, z) {
    const i = j * 3;
    this.r[i] += x;
    this.r[i + 1] += y;
    this.r[i + 2] += z;
  }

  /** Blends the rotation toward (x, y, z) by k. */
  mixRot(j, x, y, z, k) {
    const i = j * 3;
    const r = this.r;
    r[i] += (x - r[i]) * k;
    r[i + 1] += (y - r[i + 1]) * k;
    r[i + 2] += (z - r[i + 2]) * k;
  }

  move(j, x, y, z) {
    const i = j * 3;
    this.t[i] += x;
    this.t[i + 1] += y;
    this.t[i + 2] += z;
  }

  scale(j, x, y = x, z = x) {
    const i = j * 3;
    this.s[i] *= x;
    this.s[i + 1] *= y;
    this.s[i + 2] *= z;
  }

  hide(j) {
    this.s.fill(0, j * 3, j * 3 + 3);
  }

  /** Points bone j's rest direction at (x, y, z), given in bone `ref`'s bind frame (-1: model space). */
  aim(j, x, y, z, ref, k = 1) {
    if (k <= 0) return;
    this.mode[j] = 1;
    this.w[j] = Math.min(1, k);
    this.ref[j] = ref;
    this.tgt[j * 3] = x;
    this.tgt[j * 3 + 1] = y;
    this.tgt[j * 3 + 2] = z;
  }

  /** Blends bone j toward a fixed model-space orientation (euler), whatever its parents do. */
  orient(j, x, y, z, k = 1) {
    if (k <= 0) return;
    this.mode[j] = 2;
    this.w[j] = Math.min(1, k);
    this.tgt[j * 3] = x;
    this.tgt[j * 3 + 1] = y;
    this.tgt[j * 3 + 2] = z;
  }
}

const _L = new THREE.Matrix4();
const _inv = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _qp = new THREE.Quaternion();
const _e = new THREE.Euler();
const _pos = new THREE.Vector3();
const _scl = new THREE.Vector3();
const _v = new THREE.Vector3();

/** Turns a pose into model-space bone matrices (P.W), parents first. */
export function compose(rig, P) {
  const { r, t, s, W } = P;
  for (let j = 0; j < rig.nb; j++) {
    const i = j * 3;
    const piv = rig.pivots[j];
    const par = rig.parents[j];
    _e.set(r[i], r[i + 1], r[i + 2]);
    _q.setFromEuler(_e);
    if (P.mode[j] === 1) {
      _v.set(P.tgt[i], P.tgt[i + 1], P.tgt[i + 2]);
      const ref = P.ref[j];
      if (ref >= 0) _v.applyMatrix4(W[ref]);
      if (par >= 0) _v.applyMatrix4(_inv.copy(W[par]).invert());
      _v.x -= piv.x + t[i];
      _v.y -= piv.y + t[i + 1];
      _v.z -= piv.z + t[i + 2];
      if (_v.lengthSq() > 1e-8) {
        _q2.setFromUnitVectors(rig.dirs[j], _v.normalize());
        _q.slerp(_q2, P.w[j]);
      }
    } else if (P.mode[j] === 2) {
      _e.set(P.tgt[i], P.tgt[i + 1], P.tgt[i + 2]);
      _q2.setFromEuler(_e);
      if (par >= 0) _q2.premultiply(_qp.setFromRotationMatrix(W[par]).invert());
      _q.slerp(_q2, P.w[j]);
    }
    _pos.set(piv.x + t[i], piv.y + t[i + 1], piv.z + t[i + 2]);
    _scl.set(s[i], s[i + 1], s[i + 2]);
    _L.compose(_pos, _q, _scl);
    const e = _L.elements;
    e[12] -= e[0] * piv.x + e[4] * piv.y + e[8] * piv.z;
    e[13] -= e[1] * piv.x + e[5] * piv.y + e[9] * piv.z;
    e[14] -= e[2] * piv.x + e[6] * piv.y + e[10] * piv.z;
    if (par >= 0) W[j].multiplyMatrices(W[par], _L);
    else W[j].copy(_L);
  }
}

export function inCombat(u) {
  const o = u.order;
  return !u.moving && !u.isAsleep && !!o && (o.type === 'attack' || (o.type === 'hold' && !!o.target));
}

/** 0..1 as the next blow comes due (the last `lead` seconds of the cooldown). */
export function readiness(u, lead) {
  if (!inCombat(u) || u.attackAnim > 0) return 0;
  return smooth(1 - u.cooldown / lead);
}

/** Walk cycle, idle breathing and glances shared by the humanoids. Returns the walk phase. */
export function humanMotion(P, b, u, st, clock, stride, armSwing = 0.55) {
  const w = st.walk;
  const idle = 1 - w;
  const ph = u.walkAnim * (TAU / stride);
  const s = Math.sin(ph);
  const c = Math.cos(ph);
  P.rot(b.legL, -s * 0.72 * w, 0, 0);
  P.rot(b.legR, s * 0.72 * w, 0, 0);
  P.move(b.root, 0, (Math.abs(c) - 0.7) * 0.05 * w, 0);
  P.rot(b.root, 0, s * 0.12 * w, 0);
  P.rot(b.torso, 0.1 * w, -s * 0.2 * w, -c * 0.03 * w);
  P.rot(b.head, -0.06 * w, s * 0.08 * w, 0);
  P.rot(b.armL, s * armSwing * w, 0, 0.07);
  P.rot(b.armR, -s * armSwing * w, 0, -0.07);
  // Breathing and the odd look around while standing.
  const br = Math.sin(clock * 2.1 + st.seed * TAU);
  P.rot(b.torso, -0.025 * br * idle, 0, 0);
  P.move(b.torso, 0, 0.004 * br * idle, 0);
  P.rot(b.armL, 0, 0, 0.035 * br * idle);
  P.rot(b.armR, 0, 0, -0.035 * br * idle);
  const look = Math.sin(clock * 0.43 + st.seed * 37);
  P.rot(b.head, 0.03 * br * idle, 0.5 * Math.sign(look) * smooth((Math.abs(look) - 0.62) / 0.3) * idle, 0);
  return ph;
}

/** Recoil when struck. */
export function humanHit(P, b, u) {
  const k = clamp01(u.flash / 0.12);
  if (k <= 0) return;
  P.rot(b.torso, -0.32 * k, 0, 0);
  P.rot(b.head, -0.25 * k, 0, 0);
  P.move(b.root, 0, 0, -0.05 * k);
  P.rot(b.armL, -0.3 * k, 0, 0.25 * k);
  P.rot(b.armR, -0.3 * k, 0, -0.25 * k);
}

/** An accelerating downswing: 0 = raised, 1 = struck (held once landed; callers blend back to rest). */
export function strikeCurve(s, hit = 0.32) {
  const k = clamp01(s / hit);
  return k * k;
}

/** A worker of any side: carries, chops and digs, and fights with whatever is in the hand. */
export function posePeasant(P, u, st, clock, dt, layer) {
  const b = this.b;
  humanMotion(P, b, u, st, clock, 0.78);
  const carry = u.carry ? u.carry.type : null;
  const o = u.order;
  const woodJob = o && o.type === 'harvest' ? o.res === 'wood' : !!u.lastHarvest && u.lastHarvest.res === 'wood';
  if (carry !== 'gold') P.hide(b.sack);
  if (carry !== 'wood') P.hide(b.logs);
  if (carry || !woodJob) P.hide(b.axe);
  if (carry || woodJob) P.hide(b.pick);
  P.rot(b.axe, -0.6, 0, 0);
  P.rot(b.pick, -0.6, 0, 0);
  if (carry === 'gold') {
    P.aim(b.armR, ...this.grip.gold, b.torso);
    P.rot(b.torso, 0.06, 0, 0);
  } else if (carry === 'wood') {
    P.aim(b.armR, ...this.grip.wood, b.torso);
    P.rot(b.torso, 0.03, 0, -0.04);
  }

  // Chopping: a two-handed overhead swing every 0.55 s, landing on the beat.
  const chopping = u.isHammering && !u.isAsleep;
  st.chop = approach(st.chop, chopping ? 1 : 0, dt * 8);
  if (st.chop > 0.002) {
    const c = (u.workAnim % 0.55) / 0.55;
    const raise = c < 0.62 ? smooth(c / 0.62) : 1 - ((c - 0.62) / 0.38) ** 2;
    const a = lerp(-1.0, -3.25, raise);
    const k = st.chop;
    P.mixRot(b.armR, a, 0, 0.32, k);
    P.mixRot(b.armL, a + 0.15, 0, -0.32, k);
    P.rot(b.torso, lerp(0.24, -0.14, raise) * k, 0, 0);
    P.rot(b.head, lerp(0.15, -0.1, raise) * k, 0, 0);
    P.move(b.root, 0, -0.022 * (1 - raise) * k, 0);
    P.rot(b.axe, 0.55 * k, 0, 0);
    P.rot(b.legL, -0.2 * k, 0, 0.05 * k);
    P.rot(b.legR, 0.18 * k, 0, -0.05 * k);
    const beat = Math.floor(u.workAnim / 0.55);
    if (chopping && beat !== st.beat) {
      if (st.beat >= 0 && beat > st.beat) layer.chips(st);
      st.beat = beat;
    }
  } else st.beat = -1;

  // Fighting with whatever tool is in hand.
  const ready = readiness(u, 0.3);
  if (u.attackAnim > 0) {
    const s = 1 - u.attackAnim / 0.3;
    const k = strikeCurve(s);
    P.mixRot(b.armR, lerp(-3.1, -0.85, k), 0, lerp(-0.1, 0.2, k), 1 - smooth((s - 0.6) / 0.4));
    P.rot(b.torso, lerp(-0.1, 0.2, k), lerp(-0.2, 0.25, k), 0);
  } else if (ready > 0) {
    P.mixRot(b.armR, -3.1, 0, -0.1, ready);
    P.rot(b.torso, -0.1 * ready, -0.2 * ready, 0);
  }
  humanHit(P, b, u);
}
