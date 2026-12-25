// What the elves of the brick style have in common: their colors, moulded
// leaves, bent twigs and strands of hair, and heads with ears that are heard of
// before they are seen. Figures face +Z and stand on y = 0.

import * as THREE from 'three';
import { BRICK_COLORS as C, cyl, part, sphere } from './kit.js';
import { assemble } from './rigged.js';

export const ELF = {
  wood: '#8a6a44',
  darkWood: '#5c452c',
  lightWood: '#b48f5e',
  moss: '#6f9a45',
  leaf: '#9cc45a',
  cream: '#f2e8cf',
  silver: '#c9d3d6',
  darkSilver: '#87959b',
  gold: '#dcae45',
  lantern: '#ffd27a',
  blossom: '#e89aa5',
  thistle: '#9a78c8',
  straw: '#e6c672',
  leather: '#7a5232',
  darkLeather: '#4d3220',
};
export const HAIR = { copper: '#b9552a', chestnut: '#6d3c22', black: '#2a2224', honey: '#d99e3c', silver: '#d6dadd' };

export const ring = (n, f, from = 0) => Array.from({ length: n }, (_, i) => f(from + (i / n) * Math.PI * 2, i));
export const both = (f) => [-1, 1].flatMap(f);

/** A box too small for anybody to miss its rounded edges. */
export const tile = (w, h, d, color, t) => part(new THREE.BoxGeometry(w, h, d), color, t);
export const hoop = (r, tube, color, t, arc = Math.PI * 2, segs = 16) => part(new THREE.TorusGeometry(r, tube, 6, segs, arc), color, t);

/** A round bar from a to b, `r0` thick at a and `r1` at b. */
export function bar(a, b, r0, r1, color, segs = 8) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const g = cyl(r1, r0, d.length(), segs, color);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

/** Something bent, through `points`: a twig, a neck, a strand of hair. `radii` are spread evenly along it. */
export function bent(points, radii, color, n = 8, segs = 7) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, n, 1, segs);
  const { position, normal } = g.attributes;
  const steps = (radii.length - 1) / curve.getLength();
  const c = new THREE.Vector3();
  const p = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const at = (i / n) * (radii.length - 1);
    const k = Math.min(radii.length - 2, Math.floor(at));
    const more = radii[k + 1] - radii[k];
    const r = radii[k] + more * (at - k);
    const along = curve.getTangentAt(i / n).multiplyScalar(-more * steps);
    curve.getPointAt(i / n, c);
    for (let j = 0; j <= segs; j++) {
      const v = i * (segs + 1) + j;
      p.fromBufferAttribute(position, v).sub(c).multiplyScalar(r).add(c);
      position.setXYZ(v, p.x, p.y, p.z);
      // Where it gets thinner, it looks toward its end.
      p.fromBufferAttribute(normal, v).add(along).normalize();
      normal.setXYZ(v, p.x, p.y, p.z);
    }
  }
  return part(g, color);
}

/**
 * A leaf of plastic `w` wide and `h` long that hangs from the origin, its tip
 * at the bottom and its face toward +Z. `from` (0 to 1) says how far along the
 * leaf it is cut off at the top; `belly` bends its middle and `curl` its tip
 * toward +Z, and `fold` its edges back.
 */
export function leaf(w, h, color, { from = 0, belly = 0, curl = 0, fold = 0, thick = 0.018, widest = 0.4, n = 6 } = {}, t) {
  const g = new THREE.BoxGeometry(1, 1, thick, 2, n, 1);
  const pos = g.attributes.position;
  const bend = Math.log(0.5) / Math.log(widest);
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) * 2;
    const v = 0.5 - pos.getY(i);
    const wide = Math.max(0.03, Math.sin(Math.PI * (from + (1 - from) * v) ** bend));
    pos.setXYZ(i, (u * wide * w) / 2, -h * v, pos.getZ(i) + belly * Math.sin(Math.PI * v) + curl * v * v - fold * Math.abs(u) * wide);
  }
  g.computeVertexNormals();
  return part(g, color, t);
}

/** A leaf with a rib down its middle. */
export const ribbed = (w, h, color, rib, o = {}, t = {}) => [leaf(w, h, color, o, t), leaf(w * 0.17, h, rib, { ...o, fold: 0, thick: (o.thick ?? 0.018) + 0.016 }, t)];

/** An acorn in one piece `r` thick around the origin, its cup and stalk up. The stalk is a stud, naturally. */
export function acorn(r, segs = 16) {
  return [
    sphere(r, '#b97a35', { y: -r * 0.12, sy: 1.18 }, segs, Math.round(segs * 0.6)),
    cyl(0.003, r * 0.16, r * 0.28, 8, '#7a4a22', { y: -r * 1.38, rx: Math.PI }),
    part(new THREE.SphereGeometry(r * 1.1, segs, 5, 0, Math.PI * 2, 0, 1.45), '#6b4a2a', { y: r * 0.12, sy: 0.86 }),
    hoop(r * 1.07, r * 0.1, ELF.darkWood, { y: r * 0.2, rx: Math.PI / 2 }),
    cyl(r * 0.24, r * 0.26, r * 0.3, 10, ELF.wood, { y: r * 1.16 }),
  ];
}

/** Long ears, straight out to the sides and a little up. */
export function ears(y, z, skin, { len = 0.19, up = 0.32, back = 0.3, x = 0.075, r = 0.04 } = {}) {
  const inner = `#${new THREE.Color(skin).lerp(new THREE.Color('#d0665a'), 0.32).getHexString()}`;
  return both((k) => {
    const t = { ry: k * back, rz: -k * (Math.PI / 2 - up) };
    const out = (d) => ({ x: k * (x + Math.cos(up) * Math.cos(back) * d), y: y + Math.sin(up) * d, z: z - Math.cos(up) * Math.sin(back) * d, ...t });
    return [cyl(0.002, r, len, 8, skin, { ...out(len / 2), sz: 0.5 }), cyl(0.002, r * 0.6, len * 0.72, 6, inner, { ...out(len * 0.4), z: out(len * 0.4).z + 0.011, sz: 0.42 })];
  });
}

/**
 * A head around (0, y, z): face, ears and a cap of hair. `look` is 'calm',
 * 'cheerful', 'stern' or 'worried'.
 */
export function elfHead(y, z, { skin, hair, r = 0.104, ear, look = 'calm', freckles = false, lips = '#a3483f', man = false }) {
  const at = (dx, dy, dz) => ({ x: dx * r, y: y + dy * r, z: z + dz * r });
  const slant = { calm: -0.12, cheerful: -0.2, stern: 0.42, worried: -0.5 }[look];
  const brow = hair === HAIR.silver ? '#a9a49c' : hair;
  const rosy = `#${new THREE.Color(skin).lerp(new THREE.Color('#d9604f'), 0.2).getHexString()}`;
  // Small heads belong to helpers, who come in pairs: fewer corners will do.
  const n = r < 0.1 ? 13 : 18;
  const dark = new THREE.Color(skin).getHSL({}).l < 0.2;
  return [
    sphere(r, skin, { y, z, sy: 1.06, sx: 0.98 }, n, Math.round(n * 0.66)),
    ...ears(y + r * 0.02, z - r * 0.05, skin, { x: r * 0.8, ...ear }),
    ...(hair ? [sphere(r * 1.07, hair, { y: y + r * 0.2, z: z - r * 0.24, sy: 0.98, sx: 1.02 }, n - 2, Math.round(n * 0.56))] : []),
    ...both((k) => [
      sphere(r * 0.15, '#20191a', { ...at(k * 0.37, 0.06, 0.88), sy: 1.35, sz: 0.55 }, 8, 6),
      // Black eyes get lost in a dark face.
      ...(dark ? [sphere(r * 0.2, '#f4efe6', { ...at(k * 0.38, 0.06, 0.83), sy: 1.25, sz: 0.5 }, 8, 6)] : []),
      sphere(r * 0.045, '#ffffff', at(k * 0.37 + 0.05, 0.14, 0.965), 5, 4),
      ...(man ? [] : [tile(r * 0.2, r * 0.055, r * 0.08, '#20191a', { ...at(k * 0.52, 0.2, 0.83), rz: k * 0.55, ry: k * 0.5 })]),
      tile(r * 0.36, r * 0.085, r * 0.1, brow, { ...at(k * 0.38, 0.4 - Math.max(0, slant) * 0.18, 0.85), rz: k * slant, ry: k * 0.35 }),
      sphere(r * 0.17, rosy, { ...at(k * 0.56, -0.24, 0.72), sz: 0.45, ry: k * 0.6 }, 8, 6),
      ...(freckles ? [[0.42, -0.14], [0.58, -0.1], [0.5, -0.24]].map(([a, b]) => sphere(r * 0.045, '#b8683c', at(k * a, b, 0.87 - (a - 0.42) * 0.7), 5, 4)) : []),
    ]),
    sphere(r * 0.13, rosy, at(0, -0.12, 0.98), 8, 6),
    look === 'worried'
      ? sphere(r * 0.12, '#6b2f25', { ...at(0, -0.5, 0.84), sz: 0.6 }, 8, 6)
      : hoop(r * (look === 'stern' ? 0.17 : 0.22), r * 0.055, lips, { ...at(0, look === 'stern' ? -0.6 : -0.36, 0.86), rz: look === 'stern' ? 0.45 : Math.PI + 0.35 }, look === 'stern' ? Math.PI - 0.9 : Math.PI - 0.7, 7),
  ];
}

/** Straight legs from the hips at (+-x, h) into boots with turned-up toes: [left, right]. */
export function legs(x, h, { thigh, boot, cuff = boot, r = 0.05, high = 0.55 }) {
  return [-1, 1].map((k) => [
    cyl(r, r * 0.92, h * (1 - high) + 0.02, 10, thigh, { x: k * x, y: h - (h * (1 - high)) / 2 }),
    cyl(r * 1.08, r * 0.95, h * high - 0.03, 10, boot, { x: k * x, y: (h * high) / 2 + 0.02 }),
    cyl(r * 1.22, r * 1.12, 0.028, 10, cuff, { x: k * x, y: h * high }),
    sphere(r * 1.1, boot, { x: k * x, y: 0.032, z: 0.028, sy: 0.64, sz: 1.6 }, 9, 6),
    cyl(0.004, r * 0.6, 0.075, 7, boot, { x: k * x, y: 0.05, z: 0.112, rx: 0.95 }),
  ]);
}

/**
 * An arm in two pieces, straight down from the shoulder at (x, y): the upper
 * arm, and the forearm with the hand. `h` is the length of each.
 */
export function arm(x, y, h, { sleeve, fore, hand, cuff, r = 0.042 }) {
  return [
    [sphere(r * 1.25, sleeve, { x, y }, 9, 6), cyl(r * 1.02, r * 0.88, h, 9, sleeve, { x, y: y - h / 2 }), sphere(r * 0.9, sleeve, { x, y: y - h }, 7, 5)],
    [cyl(r * 0.86, r * 0.74, h - 0.02, 9, fore, { x, y: y - h * 1.5 + 0.01 }), ...(cuff ? [cyl(r * 0.96, r * 0.92, 0.024, 10, cuff, { x, y: y - h * 1.8 })] : []), sphere(r * 0.98, hand, { x, y: y - h * 2 }, 8, 6)],
  ];
}

/** A quiver on the back full of arrows with feathers in `color`. */
export function quiver(x, y, z, lean, color, n = 5, skin = ELF.leather) {
  const parts = [cyl(0.052, 0.04, 0.28, 10, skin, {}), cyl(0.056, 0.056, 0.03, 10, color, { y: 0.12 }), cyl(0.045, 0.045, 0.012, 10, C.black, { y: 0.139 })];
  for (let i = 0; i < n; i++) {
    const a = i * 2.4;
    const d = i ? 0.027 : 0;
    const top = 0.21 + (i % 3) * 0.02;
    parts.push(cyl(0.006, 0.006, 0.11, 5, ELF.lightWood, { x: Math.cos(a) * d, y: top - 0.045, z: Math.sin(a) * d }), ...[0, Math.PI / 2].map((ry) => tile(0.034, 0.055, 0.007, i % 2 ? ELF.cream : color, { x: Math.cos(a) * d, y: top + 0.012, z: Math.sin(a) * d, ry: ry + a })));
  }
  return parts.map((g) => g.rotateZ(lean).translate(x, y, z));
}

/** A blossom of five petals `r` wide that faces +Z, then turned by rx and ry. */
export const blossom = (x, y, z, r, color, t = {}, heart = ELF.lantern) => [...ring(5, (a) => sphere(r * 0.52, color, { x: Math.sin(a) * r * 0.62, y: Math.cos(a) * r * 0.62, sz: 0.4 }, 6, 4)), sphere(r * 0.34, heart, { z: r * 0.18 }, 6, 4)].map((g) => g.rotateX(t.rx || 0).rotateY(t.ry || 0).translate(x, y, z));

/** The joints of a bow `h` tall that is drawn along -Z, its grip at the origin: wood, both halves of the string, an arrow. */
export function bowJoints(h, { wood, tip, grip, r = 0.017, recurve = 0, arrow = ELF.cream }) {
  const y = h / 2;
  const back = -0.1 * h;
  const limb = (k) => bent([[0, 0, 0.012], [0, k * y * 0.4, 0.005], [0, k * y * 0.8, back * 0.75], [0, k * y * (recurve ? 0.95 : 1), back], ...(recurve ? [[0, k * y * 1.06, back + recurve]] : [])], [r * 1.15, r, r * 0.8, recurve ? r * 0.6 : 0.002, ...(recurve ? [0.002] : [])], wood, 10, 6);
  const nock = y * (recurve ? 0.95 : 0.98);
  return {
    tool: { at: ORIGIN, geos: [limb(1), limb(-1), cyl(r * 1.5, r * 1.5, 0.11, 8, grip, { z: 0.012 }), ...both((k) => [cyl(r * 1.35, r * 1.35, 0.022, 8, tip, { y: k * y * 0.36, z: 0.004, rx: k * -0.08 }), sphere(r * 0.9, tip, { y: k * nock, z: back }, 6, 5)])] },
    string: { at: [0, nock, back], parent: 'tool', geos: [cyl(0.004, 0.004, nock, 4, '#fbf7ea', { y: nock / 2, z: back })] },
    string2: { at: [0, -nock, back], parent: 'tool', geos: [cyl(0.004, 0.004, nock, 4, '#fbf7ea', { y: -nock / 2, z: back })] },
    arrow: { at: [0, 0, 0], geos: [cyl(0.007, 0.007, 0.42, 5, ELF.lightWood, { z: 0.21, rx: Math.PI / 2 }), cyl(0.001, 0.02, 0.06, 6, ELF.silver, { z: 0.44, rx: Math.PI / 2 }), ...[0, Math.PI / 2].map((rz) => tile(0.044, 0.006, 0.075, arrow, { z: 0.05, rz }))] },
  };
}

/**
 * [right hand x, y, z, left hand x, y, z, lean, twist, nod, turn, tool's angle
 * forward from upright, to the side, about itself]; places are seen from where
 * the figure stands, and with a twist above 0 the left shoulder comes forward.
 */
export const pose = (right, left, { lean = 0, twist = 0, nod = 0, turn = 0, tilt = 0, roll = 0, yaw = 0 } = {}) => [...right, ...left, lean, twist, nod, turn, tilt, roll, yaw];

export const ORIGIN = [0, 0, 0];
/** The way limbs, ropes and the like are built: from their joint straight down. */
export const DOWN = new THREE.Vector3(0, -1, 0);

const _hand = new THREE.Vector3();
const _elbow = new THREE.Vector3();
const _q = new THREE.Quaternion();

/** Bends an arm, both halves `h` long, so that the hand gets to (x, y, z), its elbow out to the side `k`. */
export function reach(body, upper, fore, h, x, y, z, k) {
  _hand.set(x, y, z).sub(body.position).applyQuaternion(_q.copy(body.quaternion).invert()).sub(upper.position);
  const d = Math.min(_hand.length(), h * 1.995);
  _hand.setLength(d);
  // The elbow lies this far off the line from shoulder to hand.
  const off = Math.sqrt(h * h - (d * d) / 4);
  _elbow.set(k * 0.75, -1, -0.5).addScaledVector(_hand, -_elbow.dot(_hand) / (d * d)).setLength(off).addScaledVector(_hand, 0.5);
  _hand.sub(_elbow);
  upper.quaternion.setFromUnitVectors(DOWN, _elbow.normalize());
  fore.quaternion.setFromUnitVectors(DOWN, _hand.normalize()).premultiply(_q.copy(upper.quaternion).invert());
}

const _far = new THREE.Vector3();

/** Lays a rope, a unit long as built, from one place to another. */
export function span(bone, from, to) {
  bone.position.copy(from);
  _far.copy(to).sub(from);
  bone.scale.y = Math.max(0.001, _far.length());
  bone.quaternion.setFromUnitVectors(DOWN, _far.normalize());
}

/** Where a point of a bone is, seen from the figure. */
export function placeOf(out, x, y, z, ...bones) {
  out.set(x, y, z);
  for (const bone of bones) {
    bone.updateMatrix();
    out.applyMatrix4(bone.matrix);
  }
  return out;
}

/** Turns something that was built hanging down so that it points along `dir` from `at`. */
export const aim = (geos, at, dir) => {
  const q = new THREE.Quaternion().setFromUnitVectors(DOWN, new THREE.Vector3(...dir).normalize());
  return [geos].flat().map((g) => g.applyQuaternion(q).translate(...at));
};

/** What all elf figures have in common: one skinned mesh for the whole model, and a group to turn it. */
export class Rig {
  constructor(layer, key, u, model, turn) {
    this.key = key;
    this.type = u.type;
    this.model = model;
    this.turn = turn;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    const { mesh, bones, loose } = assemble(model, layer.mat);
    this.mesh = mesh;
    this.bones = bones;
    this.body.add(...loose);
    this.root.add(this.body, mesh);
    this.go = 0; // 0 standing, 1 under way
    this.since = 9; // seconds since the last blow or shot
    this.lastAttack = 0;
    this.seed = ((u.id || 0) * 1.37) % 6.28;
    this.yaw = Math.atan2(u.dirX || 0, u.dirY || 1);
  }

  /** Keeps `since`; true when a blow or a shot has just been struck. */
  struck(u, dt) {
    const fired = u.attackAnim > this.lastAttack + 0.01;
    this.lastAttack = u.attackAnim || 0;
    this.since = fired ? 0 : this.since + dt;
    return fired;
  }

  dispose() {
    this.root.removeFromParent();
    this.mesh.skeleton.dispose();
  }
}

/** The string of a bow whose grip is at `grip` follows the right hand while an arrow is on it, and hums for a moment after. */
export function drawBow(b, { rest, half }, grip, hand, nocked, since) {
  const pull = nocked ? Math.max(0, grip[2] + rest - hand[2]) : since < 0.3 ? Math.sin(since * 90) * 0.02 * (1 - since / 0.3) : 0;
  b.string.rotation.x = Math.atan(pull / half);
  b.string2.rotation.x = -b.string.rotation.x;
  b.string.scale.y = b.string2.scale.y = Math.sqrt(half * half + pull * pull) / half;
  b.arrow.scale.setScalar(nocked ? 1 : 0.001);
  b.arrow.position.set(grip[0], grip[1], grip[2] + rest - pull);
}

// ---- helpers: the ones who push, pull, pole and hold on --------------------------------------------

const HIPS = 0.35;
const HELPER_ARM = 0.118;

/** The joints of a helper, a little smaller than a soldier, their names starting with `name`. */
export function helper(name, { skin, hair, shirt, skirt = shirt, sleeve = shirt, trousers = ELF.darkLeather, boot = ELF.leather, belt = ELF.darkLeather, man = false, short = man, look = 'calm', freckles, ear, on = [], hat = [], back = [] }) {
  const [legL, legR] = legs(0.052, HIPS, { thigh: trousers, boot, r: 0.042, high: 0.6 });
  const [armL, foreL] = arm(-0.118, 0.585, HELPER_ARM, { sleeve, fore: skin, hand: skin, cuff: ELF.cream, r: 0.037 });
  const [armR, foreR] = arm(0.118, 0.585, HELPER_ARM, { sleeve, fore: skin, hand: skin, cuff: ELF.cream, r: 0.037 });
  const joints = {
    Body: {
      at: [0, HIPS, 0],
      geos: [
        sphere(0.112, shirt, { y: 0.555, sy: 0.84, sz: 0.78 }, 14, 9),
        cyl(0.09, 0.092, 0.1, 12, shirt, { y: 0.465, sz: 0.84 }),
        cyl(0.092, short ? 0.118 : 0.15, short ? 0.12 : 0.16, 14, skirt, { y: short ? 0.375 : 0.355, sz: 0.88 }),
        cyl(0.098, 0.1, 0.032, 12, belt, { y: 0.432, sz: 0.86 }),
        cyl(0.031, 0.036, 0.05, 8, skin, { y: 0.655 }),
        ...on,
      ],
    },
    Head: { at: [0, 0.665, 0], parent: 'Body', geos: [...elfHead(0.755, 0.01, { skin, hair, r: 0.092, look, man, freckles, ear: { len: 0.17, r: 0.036, ...ear } }), ...hat] },
    ...(back.length ? { Hair: { at: [0, 0.74, -0.07], parent: 'Head', geos: back } } : {}),
    ArmL: { at: [-0.118, 0.585, 0], parent: 'Body', geos: armL },
    ForeL: { at: [-0.118, 0.585 - HELPER_ARM, 0], parent: 'ArmL', geos: foreL },
    ArmR: { at: [0.118, 0.585, 0], parent: 'Body', geos: armR },
    ForeR: { at: [0.118, 0.585 - HELPER_ARM, 0], parent: 'ArmR', geos: foreR },
    LegL: { at: [-0.052, HIPS, 0], geos: legL },
    LegR: { at: [0.052, HIPS, 0], geos: legR },
  };
  return Object.fromEntries(Object.entries(joints).map(([part, j]) => [name + part, j.parent ? { ...j, parent: name + j.parent } : j]));
}

/** Puts a helper to work at (x, y, z), hands at `right` and `left` as seen from the figure; `sit` and `astride` lift the legs. */
export function busy(b, name, [x, y, z], right, left, { face = 0, lean = 0, nod = 0, turn = 0, step = 0, hop = 0, wave = 0, sit = 0, astride = 0 } = {}) {
  const body = b[`${name}Body`];
  body.position.set(x, y + HIPS + hop, z);
  body.rotation.set(lean, face, 0, 'YXZ');
  b[`${name}Head`].rotation.set(nod - lean * 0.7, turn, 0);
  if (b[`${name}Hair`]) b[`${name}Hair`].rotation.set(Math.max(0, wave) - lean * 0.4, 0, Math.sin(wave * 20) * 0.03);
  for (const [side, k] of [['L', -1], ['R', 1]]) {
    const leg = b[`${name}Leg${side}`];
    leg.position.set(x + Math.cos(face) * 0.052 * k, y + HIPS, z - Math.sin(face) * 0.052 * k);
    leg.rotation.set(-step * k - sit, face, k * astride, 'YXZ');
    reach(body, b[`${name}Arm${side}`], b[`${name}Fore${side}`], HELPER_ARM, ...(k > 0 ? right : left), k);
  }
}
