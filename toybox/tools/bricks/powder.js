// Powder for the brick style: a worried man with a wheelbarrow, an orc who rolls
// his keg along the ground, and what becomes of the kegs. Models face +Z and
// stand on y = 0; the lit end of the fuse is a second mesh, which shines.

import * as THREE from 'three';
import { PLAYER } from '../../../src/config.js';
import { hash } from '../../../src/three/geo.js';
import { teamColors } from '../../../src/three/palette.js';
import { starGeometry } from '../../../src/three/powder-blast.js';
import { orcHead } from './heroes.js';
import { BRICK_COLORS as C, brick, cyl, merge, part, rbox, roundBrick, sphere, stud, torus } from './kit.js';
import { assemble, jointed } from './rigged.js';
import { ORC_SKIN, SKIN, horn } from './shipkit.js';

const ORC_DARK = '#56712c';
const RED = '#cf2f1f';
const CREAM = '#f6e6ba';
const LEATHER = '#6a4129';

const flat = (points, depth, color, t) => part(new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: false }), color, t);

/** A flame a unit high, lying flat on y = 0 with its tip toward -z. */
const flame = (color, s, y) => flat([[0, 0.62], [0.2, 0.2], [0.34, 0.3], [0.4, -0.1], [0.2, -0.38], [-0.2, -0.38], [-0.4, -0.08], [-0.24, 0.12], [-0.12, 0.02]].map(([x, z]) => [x * s, z * s]), 0.012, color, { rx: -Math.PI / 2, y });

/**
 * A powder keg standing on end around the origin, of ten staves in two browns: a
 * team-coloured band with yellow studs round its belly and red lids.
 */
function keg(r, h, tc) {
  const n = 10;
  const out = [cyl(r * 0.84, r * 0.84, h * 0.94, n, C.brown)];
  const bulge = 0.13 * r;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    for (const k of [-1, 1]) {
      const g = rbox(r * 0.6, h / 2 + 0.012, 0.045, i % 2 ? C.brown : C.reddishBrown, {}, 0.012);
      out.push(g.rotateX(-k * Math.atan(bulge / (h / 2))).translate(0, (k * h) / 4, r - bulge / 2 - 0.02).rotateY(a));
    }
  }
  for (const k of [-1, 1]) {
    out.push(cyl(r * 0.985, r * 0.985, h * 0.09, 20, C.darkGrey, { y: k * h * 0.36 }));
    out.push(cyl(r * 0.8, r * 0.8, 0.03, 20, RED, { y: k * h * 0.485 }), cyl(r * 0.52, r * 0.52, 0.035, 18, CREAM, { y: k * h * 0.49 }));
  }
  out.push(cyl(r * 1.06, r * 1.06, h * 0.3, 20, tc.main));
  for (const k of [-1, 1]) out.push(cyl(r * 1.075, r * 1.075, h * 0.04, 20, tc.light, { y: k * h * 0.15 }));
  for (let i = 0; i < 8; i++) out.push(cyl(0.024, 0.024, 0.03, 8, C.yellow, {}).rotateX(Math.PI / 2).translate(0, 0, r * 1.07).rotateY((i / 8) * Math.PI * 2));
  return merge(out);
}

/** A skull on the end of a keg, at height y. */
const skull = (r, y) => {
  const on = (g) => g.rotateX(y > 0 ? -Math.PI / 2 : Math.PI / 2).translate(0, y, 0);
  return merge([sphere(r * 0.42, C.bone, { y: r * 0.08, sz: 0.3 }, 14, 8), rbox(r * 0.42, r * 0.26, r * 0.2, C.bone, { y: -r * 0.32 }, 0.012), ...[-1, 1].map((s) => sphere(r * 0.12, C.black, { x: s * r * 0.17, y: r * 0.06, z: r * 0.1, sz: 0.5 }, 8, 6))].map(on));
};

/** A piece of rope through `points`. */
const rope = (points) => part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 8, 0.017, 6), '#e8dcc0');

/** The spark at the end of a fuse: a hot little star. */
function sparkGeometry() {
  const geos = [sphere(0.055, '#fffbe0', {}, 10, 8)];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const y = 1 - (i + 0.5) * (2 / 9);
    const g = cyl(0.002, 0.03, 0.13, 5, i % 3 ? '#ffb02e' : '#ff6a1a', { y: 0.075 });
    geos.push(g.rotateX(Math.acos(y)).rotateY(a));
  }
  return merge(geos);
}

const limb = (from, to, r0, r1, color) => {
  const a = new THREE.Vector3(...from);
  const d = new THREE.Vector3(...to).sub(a);
  const g = cyl(r1, r0, d.length(), 10, color);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  return g.translate(a.x + d.x / 2, a.y + d.y / 2, a.z + d.z / 2);
};

const shoes = (x, z, color, leg, h) => [cyl(0.056, 0.06, h - 0.05, 10, leg, { x, y: h / 2 + 0.03, z }), rbox(0.115, 0.075, 0.18, color, { x, y: 0.0375, z: z + 0.025 }, 0.022)];

function powderBarrow(tc) {
  const Z = -0.46;
  const W = C.reddishBrown;
  const cart = [
    // A tray of planks with flared sides, and studs along its edge.
    rbox(0.4, 0.045, 0.5, C.tan, { y: 0.25, z: 0.1 }, 0.01),
    ...[-1, 1].flatMap((s) => [
      rbox(0.045, 0.2, 0.54, W, { x: s * 0.235, y: 0.33, z: 0.1, rz: -s * 0.28 }, 0.012),
      ...[-0.08, 0.1, 0.28].map((z) => stud(W, s * 0.262, 0.42, z, 8)),
      // Shafts from the axle to the hands, and a foot to stand on.
      limb([s * 0.085, 0.15, 0.5], [s * 0.2, 0.36, -0.36], 0.026, 0.026, C.brown),
      cyl(0.03, 0.03, 0.12, 8, tc.main, { x: s * 0.194, y: 0.352, z: -0.3, rx: Math.PI / 2 - 0.24 }),
      limb([s * 0.17, 0.26, -0.1], [s * 0.19, 0.02, -0.14], 0.026, 0.024, C.brown),
    ]),
    rbox(0.42, 0.19, 0.045, W, { y: 0.33, z: 0.37, rx: 0.3 }, 0.012),
    rbox(0.4, 0.15, 0.04, W, { y: 0.31, z: -0.15, rx: -0.15 }, 0.012),
    cyl(0.022, 0.022, 0.24, 8, C.darkGrey, { y: 0.15, z: 0.5, rz: Math.PI / 2 }),
  ];
  const r = 0.15;
  const at = (g) => g.translate(0, r, 0.5);
  const wheel = [
    at(torus(r * 0.84, r * 0.17, C.black, { ry: Math.PI / 2 })),
    at(cyl(r * 0.3, r * 0.3, 0.1, 10, C.yellow, { rz: Math.PI / 2 })),
    ...[0, 1, 2].map((i) => at(rbox(0.035, r * 1.6, 0.045, C.tan, { rx: (i * Math.PI) / 3 }, 0.008))),
  ];
  const [R, H, Y, KZ] = [0.225, 0.46, 0.51, 0.1];
  const body = [
    cyl(0.112, 0.132, 0.27, 14, tc.main, { y: 0.43, z: Z, sz: 0.82 }),
    rbox(0.09, 0.26, 0.03, C.white, { y: 0.44, z: Z + 0.098 }, 0.01),
    cyl(0.134, 0.134, 0.045, 14, LEATHER, { y: 0.325, z: Z, sz: 0.84 }),
    sphere(0.122, tc.main, { y: 0.565, z: Z, sx: 1.08, sy: 0.66, sz: 0.85 }, 14, 8),
  ];
  const hy = 0.755;
  const head = [
    sphere(0.118, SKIN, { y: hy, z: Z + 0.02 }, 18, 12),
    // Wide eyes on the fuse, eyebrows up under his bandanna, a small round mouth and a drop of sweat.
    ...[-1, 1].flatMap((s) => [sphere(0.034, '#ffffff', { x: s * 0.043, y: hy + 0.012, z: Z + 0.116, sz: 0.6 }, 10, 8), sphere(0.015, C.black, { x: s * 0.04, y: hy + 0.012, z: Z + 0.136 }, 8, 6), sphere(0.03, SKIN, { x: s * 0.117, y: hy, z: Z + 0.02 }, 8, 6)]),
    sphere(0.02, '#6b2f25', { y: hy - 0.058, z: Z + 0.12, sz: 0.6 }, 10, 8),
    sphere(0.02, '#8fdcf2', { x: 0.092, y: hy + 0.042, z: Z + 0.092, sy: 1.5 }, 8, 6),
    part(new THREE.SphereGeometry(0.127, 18, 7, 0, Math.PI * 2, 0, 1.3), tc.main, { y: hy + 0.012, z: Z + 0.01, rx: -0.26 }),
    torus(0.121, 0.017, tc.light, { y: hy + 0.05, z: Z + 0.02, rx: Math.PI / 2 - 0.26 }),
    sphere(0.036, tc.main, { y: hy + 0.012, z: Z - 0.12 }, 10, 8),
  ];
  const tails = [flat([[-0.024, 0], [0.024, 0], [0.05, -0.16], [-0.02, -0.14]], 0.018, tc.main, { x: -0.02, y: hy, z: Z - 0.14, rz: -0.35 }), flat([[-0.024, 0], [0.024, 0], [0.05, -0.17], [-0.02, -0.15]], 0.018, tc.light, { x: 0.01, y: hy, z: Z - 0.15, rz: 0.3 })];
  const arm = (s) => [
    limb([s * 0.145, 0.57, Z], [s * 0.2, 0.44, Z + 0.05], 0.045, 0.04, C.white),
    limb([s * 0.2, 0.44, Z + 0.05], [s * 0.2, 0.36, Z + 0.13], 0.036, 0.034, SKIN),
    sphere(0.046, SKIN, { x: s * 0.2, y: 0.355, z: Z + 0.14 }, 10, 8),
  ];
  const top = Y + H / 2;
  return {
    ...jointed({
      cart: { at: [0, 0.15, 0.5], geos: cart },
      wheel: { at: [0, r, 0.5], parent: 'cart', geos: wheel },
      keg: { at: [0, 0.28, KZ], parent: 'cart', geos: [keg(R, H, tc).translate(0, Y, KZ), flame(C.orange, R * 0.62, top + 0.003).translate(0, 0, KZ + 0.012), rope([[0.1, top - 0.01, KZ - 0.05], [0.13, top + 0.09, KZ - 0.05], [0.2, top + 0.14, KZ - 0.02], [0.24, top + 0.2, KZ]])] },
      body: { at: [0, 0.3, Z], geos: body },
      head: { at: [0, 0.65, Z], parent: 'body', geos: head },
      tails: { at: [0, hy, Z - 0.14], parent: 'head', geos: tails },
      armL: { at: [-0.145, 0.57, Z], parent: 'body', geos: arm(-1) },
      armR: { at: [0.145, 0.57, Z], parent: 'body', geos: arm(1) },
      legL: { at: [-0.072, 0.3, Z], geos: shoes(-0.072, Z, C.brown, '#5a4a3c', 0.3) },
      legR: { at: [0.072, 0.3, Z], geos: shoes(0.072, Z, C.brown, '#5a4a3c', 0.3) },
    }),
    sparkOn: 'keg',
    spark: [0.24, top + 0.22, KZ],
    r,
    height: 1.02,
    radius: 0.5,
  };
}

function kegRoller(tc) {
  const Z = -0.4;
  const [R, H] = [0.29, 0.6];
  const KZ = 0.24;
  const Y = R * 1.06;
  const lying = keg(R, H, tc);
  const roll = merge([lying, skull(R * 0.8, H * 0.5), skull(R * 0.8, -H * 0.5)]).rotateZ(Math.PI / 2).translate(0, Y, KZ);
  const skinC = ORC_SKIN;
  const body = [
    cyl(0.155, 0.15, 0.27, 16, skinC, { y: 0.46, z: Z, sz: 0.84 }),
    sphere(0.165, skinC, { y: 0.6, z: Z, sx: 1.22, sy: 0.74, sz: 0.88 }, 18, 10),
    // Braces over his bare chest, a wide belt and a rag, in team colour.
    ...[-1, 1].map((s) => rbox(0.055, 0.31, 0.02, tc.main, { x: s * 0.082, y: 0.52, z: Z + 0.14, rx: -0.06, rz: s * 0.1 }, 0.008)),
    ...[-1, 1].map((s) => rbox(0.055, 0.33, 0.02, tc.main, { x: s * 0.082, y: 0.53, z: Z - 0.142, rx: 0.08, rz: s * 0.12 }, 0.008)),
    cyl(0.168, 0.168, 0.062, 16, LEATHER, { y: 0.35, z: Z, sz: 0.86 }),
    rbox(0.08, 0.075, 0.04, C.yellow, { y: 0.35, z: Z + 0.145 }, 0.01),
    rbox(0.2, 0.16, 0.024, tc.main, { y: 0.26, z: Z - 0.13, rx: 0.12 }, 0.008),
    ...[-1, 1].flatMap((s) => [sphere(0.085, tc.main, { x: s * 0.215, y: 0.655, z: Z, sy: 0.72 }, 14, 8), stud(tc.dark, s * 0.215, 0.7, Z, 10)]),
  ];
  const hy = 0.81;
  const hz = Z + 0.06;
  const head = [
    ...orcHead(hy, hz, 1.15, skinC, ORC_DARK),
    // A leather cap with goggles pushed up on it, and the stump of a pigtail, singed.
    part(new THREE.SphereGeometry(0.139, 18, 7, 0, Math.PI * 2, 0, 1.25), LEATHER, { y: hy + 0.016, z: hz - 0.012, rx: -0.16 }),
    torus(0.13, 0.016, C.brown, { y: hy + 0.055, z: hz, rx: Math.PI / 2 - 0.16 }),
    ...[-1, 1].flatMap((s) => [cyl(0.044, 0.05, 0.05, 14, C.yellow, { x: s * 0.052, y: hy + 0.088, z: hz + 0.108, rx: Math.PI / 2 - 0.45 }), cyl(0.034, 0.034, 0.054, 12, '#8fd0d8', { x: s * 0.052, y: hy + 0.089, z: hz + 0.11, rx: Math.PI / 2 - 0.45 })]),
    horn(0, hy + 0.13, hz - 0.03, 0.17, { rx: -0.9, bendX: -0.3, color: '#33251c', thick: 0.2 }),
    cyl(0.04, 0.046, 0.04, 10, tc.main, { y: hy + 0.145, z: hz - 0.045, rx: -0.9 }),
    // Soot where the last one went off.
    sphere(0.045, '#3b4a22', { x: 0.075, y: hy - 0.035, z: hz + 0.085, sz: 0.55 }, 8, 6),
  ];
  const arm = (s) => [
    limb([s * 0.22, 0.64, Z], [s * 0.25, 0.56, Z + 0.17], 0.064, 0.056, skinC),
    limb([s * 0.25, 0.56, Z + 0.17], [s * 0.19, 0.555, Z + 0.35], 0.056, 0.05, skinC),
    cyl(0.062, 0.062, 0.05, 12, LEATHER, { x: s * 0.22, y: 0.555, z: Z + 0.27, rx: Math.PI / 2 }),
    sphere(0.066, skinC, { x: s * 0.185, y: 0.555, z: Z + 0.385, sy: 0.8 }, 12, 8),
  ];
  const hub = [R + 0.06, Y, KZ];
  return {
    ...jointed({
      keg: { at: [0, Y, KZ], geos: [roll] },
      // The fuse comes out of the hub, so that it stays put while the keg turns.
      fuse: { at: hub, geos: [cyl(0.05, 0.05, 0.04, 10, C.darkGrey, { x: R + 0.035, y: Y, z: KZ, rz: Math.PI / 2 }), rope([[R + 0.03, Y, KZ], [R + 0.11, Y + 0.04, KZ], [R + 0.13, Y + 0.19, KZ - 0.02], [R + 0.08, Y + 0.33, KZ - 0.03], [R + 0.1, Y + 0.42, KZ - 0.02]])] },
      body: { at: [0, 0.32, Z], geos: body },
      head: { at: [0, 0.7, Z + 0.02], parent: 'body', geos: head },
      armL: { at: [-0.22, 0.64, Z], parent: 'body', geos: arm(-1) },
      armR: { at: [0.22, 0.64, Z], parent: 'body', geos: arm(1) },
      legL: { at: [-0.1, 0.32, Z], geos: shoes(-0.1, Z, skinC, '#5a4630', 0.32) },
      legR: { at: [0.1, 0.32, Z], geos: shoes(0.1, Z, skinC, '#5a4630', 0.32) },
    }),
    rolling: true,
    sparkOn: 'fuse',
    spark: [R + 0.1, Y + 0.44, KZ - 0.02],
    r: Y,
    height: 1.06,
    radius: 0.5,
  };
}

const CARTS = { human: powderBarrow, orc: kegRoller };
const cache = new Map();
export function powderModel(faction, owner) {
  const key = `${faction}:${owner}`;
  if (!cache.has(key)) cache.set(key, CARTS[faction](teamColors(owner)));
  return cache.get(key);
}

let sparkGeo = null;

export class PowderFigure {
  constructor(layer, key, u, faction) {
    const m = powderModel(faction, u.owner);
    this.key = key;
    this.type = u.type;
    this.model = m;
    this.turn = 7;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    const { mesh, bones, loose } = assemble(m, layer.mat);
    this.mesh = mesh;
    this.bones = bones;
    this.body.add(...loose);
    this.root.add(this.body, mesh);
    this.spark = new THREE.Mesh((sparkGeo ??= sparkGeometry()), layer.glowMat);
    this.spark.position.set(...m.spark).sub(new THREE.Vector3(...m.joints[m.sparkOn].at));
    bones[m.sparkOn].add(this.spark);
    this.rush = 0; // 0..1: about to go off, and running
    this.roll = 0;
    this.last = null;
    this.yaw = Math.atan2(u.dirX || 0, u.dirY || 1);
  }

  update(u, dt, clock, bits) {
    const { bones: b, model: m } = this;
    const lit = u.order?.type === 'blast' || u.order?.type === 'attack';
    this.rush += Math.max(-dt * 4, Math.min(dt * 4, (lit ? 1 : 0) - this.rush));
    const rush = this.rush;
    const walking = u.moving;
    const id = u.id || 0;
    // What the wheel or the keg has covered, in tiles.
    this.roll += Math.max(0, Math.min(0.3, (u.walkAnim || 0) - (this.last ?? (u.walkAnim || 0))));
    this.last = u.walkAnim || 0;
    const ph = (u.walkAnim || 0) * Math.PI * 2 * 0.85;
    const step = walking ? Math.sin(ph) : 0;
    const reach = 0.6 + 0.4 * rush;
    b.legL.rotation.x = step * reach;
    b.legR.rotation.x = -step * reach;
    const lean = (walking ? 0.1 + 0.26 * rush : 0.02) + (u.flash > 0 ? -0.12 : 0) + (m.rolling ? 0.1 : 0);
    const hop = walking ? Math.abs(Math.cos(ph)) * (0.025 + 0.03 * rush) : 0;
    b.body.rotation.x = lean;
    b.body.position.y = b.body.userData.rest.y + hop;
    // The arms make up for it, so that the hands stay where they hold on.
    for (const arm of [b.armL, b.armR]) arm.rotation.x = -lean * 1.5;
    // Standing about, he can't keep his eyes off the fuse, and his knees knock.
    const idle = walking ? 0 : 1;
    const glance = Math.max(0, Math.sin(clock * 0.9 + id * 2.1));
    b.head.rotation.x = -lean * 0.7 + idle * glance * (m.rolling ? 0.05 : 0.18);
    b.head.rotation.y = idle * (m.rolling ? -0.4 * glance : -0.16) + (m.rolling ? 0 : idle * Math.sin(clock * 24) * 0.03 * glance);
    const knock = m.rolling ? 0 : idle * 0.055 * Math.sin(clock * 26 + id);
    b.legL.rotation.z = knock;
    b.legR.rotation.z = knock;
    if (m.rolling) {
      b.keg.rotation.x = this.roll / m.r;
      // Hand over hand.
      b.armL.rotation.x += step * 0.16;
      b.armR.rotation.x -= step * 0.16;
      b.fuse.rotation.x = Math.sin(clock * 5 + id) * 0.05 - (walking ? 0.18 + 0.2 * rush : 0);
      b.keg.position.y = b.keg.userData.rest.y + (walking ? Math.abs(Math.sin(this.roll * 5)) * 0.012 * (1 + 2 * rush) : 0);
    } else {
      b.wheel.rotation.x = this.roll / m.r;
      const jolt = walking ? 1 + rush * 1.6 : 0;
      // Its feet come off the ground when he pushes.
      b.cart.rotation.x = walking ? 0.09 : 0;
      b.cart.rotation.z = step * 0.03 * jolt;
      b.keg.rotation.z = Math.sin(this.roll * 9) * 0.028 * jolt;
      b.keg.rotation.x = Math.sin(this.roll * 13) * 0.02 * jolt;
      b.tails.rotation.x = (walking ? 0.7 + 0.5 * rush : 0.1) + Math.sin(clock * (walking ? 16 : 2) + id) * (walking ? 0.16 : 0.05);
    }
    const flick = 0.5 + 0.5 * Math.sin(clock * 31 + id * 5) * Math.sin(clock * 17.3);
    this.spark.scale.setScalar(0.85 + 0.3 * flick + rush * (0.7 + 0.6 * flick));
    this.spark.rotation.y = clock * 9;
    if (bits && dt > 0) this.fizz(bits, dt, rush);
  }

  /** Sparks and smoke off the fuse: more of everything once they are running. */
  fizz(bits, dt, rush) {
    const p = this.spark.getWorldPosition((this._at ??= new THREE.Vector3()));
    const near = (r) => (Math.random() - 0.5) * r;
    if (Math.random() < dt * (14 + 26 * rush)) bits.ctx.particles.glow.emit({ x: p.x, y: p.y, z: p.z, life: 0.12, size: 0.4 + 0.45 * rush, size1: 0.2, color: [1, 0.55, 0.12, 0.5], color1: [1, 0.25, 0.03, 0] });
    if (Math.random() < dt * (9 + 26 * rush)) bits.emit('disc', { x: p.x, y: p.y, z: p.z, vx: near(1.6), vy: 0.7 + Math.random() * 1.1, vz: near(1.6), gravity: 5, life: 0.35 + Math.random() * 0.25, size: 0.05, size1: 0.03, spin: 14, color: ['#ffe27a', '#ffb02e', '#ff6a1a'][Math.floor(Math.random() * 3)] });
    if (Math.random() < dt * (1.2 + 8 * rush)) bits.puff(p.x, p.y + 0.05, p.z, { vx: near(0.2), vy: 0.5, vz: near(0.2), size: 0.025, size1: 0.07 + 0.04 * rush, life: 0.8, color: '#c9c4ba' });
  }

  dispose() {
    this.root.removeFromParent();
    this.mesh.skeleton.dispose();
  }
}

// ---- how a keg ends -----------------------------------------------------------------------------

const BANG = ['#ffd23c', '#ff9a1e', '#ff5a10', '#e2341a', '#c91a09'];

/** The keg goes off: a star of a flash, plates racing outward, balls of fire that turn to smoke, and staves everywhere. */
export function kegBurst(layer, e, wx, wz, wet) {
  const { bits, heightAt, particles, rig } = layer.ctx;
  const size = e.size || 1.9;
  const y = heightAt(wx, wz);
  layer.kegParts ??= [rbox(0.1, 0.34, 0.04, '#ffffff', {}, 0.012), brick(1, 2, 1, '#ffffff'), roundBrick(1, '#ffffff'), torus(0.2, 0.024, '#ffffff', { rx: Math.PI / 2 })].map(layer.own);
  const loose = layer.looseBricks(24, layer.kegParts);
  const tints = [C.reddishBrown, C.brown, RED, C.darkGrey];
  for (let i = 0; i < loose.count; i++) {
    const [mesh, k] = loose.at(i);
    const kind = i % layer.kegParts.length;
    mesh.setColorAt(k, layer._c.set(kind === 0 ? tints[Math.floor(hash(i) * 2)] : kind === 1 ? [C.yellow, RED, C.reddishBrown][i % 3] : kind === 2 ? [C.orange, CREAM, C.yellow][Math.floor(i / 4) % 3] : C.darkGrey));
  }
  const off = layer.fling({ ...loose, scale: [0.85, 0.35] }, wx, wz, { radius: 0.3, rise: 0.6, speed: 2.9, lift: 5.4, life: 1.8, each: (p, i, dt, t) => {
    if (i % 4 === 0 && t < 0.7 && Math.random() < dt * 26) bits.puff(p.x, p.y, p.z, { size: 0.05, size1: 0.1, life: 0.5, color: '#b9b4ab' });
  } });
  const star = new THREE.Mesh((layer.starGeo ??= layer.own(starGeometry())), (layer.starMat ??= layer.own(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, depthTest: false, depthWrite: false }))));
  star.position.set(wx, y + 0.65, wz);
  star.renderOrder = 13;
  star.frustumCulled = false;
  layer.group.add(star);
  const n = Math.round(size * 11);
  const ring = layer.pieceRing(layer.pieces.disc, ['#ffd23c', '#ff9a1e', '#fff3c0'], wx, wz, { radius: size * 1.55, count: n, time: 0.55, hop: 0.3, size: 1.25, from: 0.15 });
  const ring2 = layer.pieceRing(layer.pieces.tile, ['#ff5a10', '#c91a09'], wx, wz, { radius: size * 1.2, count: n, time: 0.6, hop: 0.45, size: 1.1, from: 0.1 });
  particles.glow.emit({ x: wx, y: y + 0.6, z: wz, life: 0.16, size: size * 1.5, size1: size * 0.6, color: [1, 0.4, 0.06, 0.3], color1: [1, 0.2, 0.03, 0] });
  const ball = (a, r, h, v, up, o) => bits.puff(wx + Math.cos(a) * r, y + h, wz + Math.sin(a) * r, { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: up, drag: 2.2, ...o });
  // Fire first: a skirt and a crown of hot balls.
  for (let i = 0; i < 22; i++) {
    const low = i < 13;
    ball((i / (low ? 13 : 9)) * 6.283 + Math.random() * 0.3, 0.15, low ? 0.25 : 0.6, (low ? 2.6 : 1.1) * (0.8 + Math.random() * 0.4), low ? 0.6 : 2.4 + Math.random(), { size: 0.16, size1: 0.3 + Math.random() * 0.14, life: 0.4 + Math.random() * 0.25, color: BANG[Math.floor(i * 1.7) % BANG.length] });
  }
  let smoked = false;
  let scorch = null;
  if (wet) layer.splash(wx, wz, 1.3);
  else {
    scorch = layer.decal(0x14100c, 0.8);
    scorch.scale.set(size * 1.9, 1, size * 1.9);
    scorch.rotation.y = wx * 7 + wz * 3;
    scorch.position.set(wx, y + 0.03, wz);
    layer.group.add(scorch);
  }
  let t = 0;
  return {
    linger: 4.6,
    update: (fx, dt) => {
      t += dt;
      const f = Math.min(1, t / 0.2);
      star.visible = t < 0.2;
      star.quaternion.copy(rig.camera.quaternion);
      star.rotateZ(wx + t * 2);
      star.scale.setScalar(size * (0.35 + 0.9 * (1 - (1 - Math.min(1, f * 1.6)) ** 2)) * (f < 0.6 ? 1 : 1 - ((f - 0.6) / 0.4) ** 2 * 0.9));
      ring.update(t);
      ring2.update(t - 0.06);
      if (t < 1.9) off.update(fx, dt);
      if (!smoked && t > 0.14) {
        // Then a proud little mushroom of smoke.
        smoked = true;
        for (let i = 0; i < 30; i++) {
          const low = i < 14;
          ball(Math.random() * 6.283, 0.2 + Math.random() * 0.3, low ? 0.15 : 0.7, low ? 1.6 + Math.random() : 0.4 + Math.random() * 0.6, low ? 0.25 : 1.3 + Math.random() * 1.1, { size: 0.12, size1: 0.22 + Math.random() * 0.2, life: 0.9 + Math.random() * 0.9, color: ['#f2efe8', '#cfc8ba', '#8d8a86', '#5b5854'][i % 4] });
        }
      }
      if (scorch) scorch.material.opacity = 0.8 * Math.min(1, Math.max(0, (5.2 - t) / 2.5));
    },
    remove: () => {
      star.removeFromParent();
      ring.remove();
      ring2.remove();
      off.remove();
      scorch?.removeFromParent();
      scorch?.material.dispose();
    },
  };
}

/** Stopped in time: the keg tips over and rolls to a halt in a spill of black studs, and the barrow falls to bits. */
export function kegSpill(layer, e, wx, wz, faction) {
  const { bits, heightAt } = layer.ctx;
  const owner = e.owner ?? PLAYER;
  const tc = teamColors(owner);
  const orc = faction === 'orc';
  const ground = heightAt(wx, wz);
  const r = 0.225;
  layer.looseKegs ??= {};
  layer.looseKegs[owner] ??= layer.own(keg(r, 0.46, tc));
  layer.spillParts ??= [rbox(0.09, 0.05, 0.36, '#ffffff', {}, 0.012), rbox(0.2, 0.045, 0.26, '#ffffff', {}, 0.012), merge([torus(0.126, 0.026, '#ffffff', { rx: Math.PI / 2 }), ...[0, 1, 2].map((i) => rbox(0.24, 0.03, 0.04, '#ffffff', { ry: (i * Math.PI) / 3 }, 0.008))])].map(layer.own);
  const holder = new THREE.Group();
  holder.position.set(wx, ground, wz);
  holder.rotation.y = ((e.x * 13 + e.y * 7) % 100) * 0.0628;
  const barrel = new THREE.Mesh(layer.looseKegs[owner], layer.looseMat);
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  holder.add(barrel);
  // The powder: small black round plates, thickest where the keg split.
  const N = 40;
  const grains = new THREE.InstancedMesh(layer.pieces.disc, layer.looseMat, N);
  grains.receiveShadow = true;
  grains.frustumCulled = false;
  for (let i = 0; i < N; i++) grains.setColorAt(i, layer._c.set(['#1b1b1d', '#2c2c30', '#3a3633'][i % 3]));
  holder.add(grains);
  layer.group.add(holder);

  const geos = orc ? layer.spillParts.slice(0, 2) : layer.spillParts;
  const loose = layer.looseBricks(orc ? 6 : 14, geos);
  for (let i = 0; i < loose.count; i++) {
    const [mesh, k] = loose.at(i);
    // One wheel is enough for a wheelbarrow.
    if (i % geos.length === 2 && k > 0) mesh.count = 1;
    mesh.setColorAt(k, layer._c.set(i % geos.length === 2 ? C.black : i % 5 === 1 ? tc.main : [C.reddishBrown, C.brown, C.tan][i % 3]));
  }
  const off = layer.fling({ ...loose, scale: [0.85, 0.2] }, wx, wz, { radius: 0.35, rise: 0.5, speed: 0.9, lift: 2.4, life: Math.max(2, e.life - 0.1) });
  if (layer.visibleAt(wx, wz)) for (let i = 0; i < 10; i++) bits?.puff(wx, ground + 0.15, wz, { vx: Math.cos(i * 0.63) * 1.3, vz: Math.sin(i * 0.63) * 1.3, vy: 0.4 + (i % 3) * 0.25, size1: 0.19, color: i % 2 ? '#cdbb95' : '#a9a49a' });
  const m = new THREE.Matrix4();
  return {
    update: (fx, dt) => {
      const seen = layer.visibleAt(wx, wz);
      holder.visible = seen;
      for (const mesh of loose.meshes) mesh.visible = seen;
      off.update(fx, dt);
      const tip = Math.min(1, fx.t / 0.4);
      const roll = 1 - (1 - Math.min(1, Math.max(0, (fx.t - 0.3) / 1.5))) ** 3;
      const sink = Math.min(1, Math.max(0, (4 - (fx.life - fx.t)) / 4));
      barrel.rotation.set(roll * 5.2, 0, (orc ? 1 : tip * tip) * (Math.PI / 2), 'XYZ');
      barrel.position.set(0, r * 1.06 - sink * 0.75 + 0.12 * Math.sin(tip * Math.PI), roll * 5.2 * r * 0.55);
      const spread = Math.min(1, fx.t / 1.4);
      for (let i = 0; i < N; i++) {
        const a = hash(i * 3 + 1) * 6.283;
        const d = Math.sqrt(hash(i * 7 + 2)) * 0.46 * (0.3 + 0.7 * spread);
        const s = Math.max(0.001, Math.min(1, spread * 3 - i / N) * (0.55 + 0.5 * hash(i)));
        grains.setMatrixAt(i, m.makeScale(s, s * 0.6, s).setPosition(Math.cos(a) * d, -0.01 - sink * 0.12, Math.sin(a) * d * 1.2 + roll * 0.25));
      }
      grains.instanceMatrix.needsUpdate = true;
      // The fuse has gone out, not for want of trying.
      if (seen && fx.t < 3 && Math.random() < dt * 6 * (1 - fx.t / 3)) bits?.puff(wx, ground + r * 2, wz, { vy: 0.5, size: 0.03, size1: 0.08, color: '#d8d4cc' });
    },
    remove: () => {
      holder.removeFromParent();
      grains.dispose();
      off.remove();
    },
  };
}
