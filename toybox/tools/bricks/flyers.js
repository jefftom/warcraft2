// Flyers for the brick style: a brick-built eagle with a rider, and a young
// drake. Wings are studded plates on two hinges each. The model's origin is
// the underside of the body, and the layer hangs it well above the ground.

import * as THREE from 'three';
import { teamColors } from '../../../src/three/palette.js';
import { BRICK_COLORS as C, PITCH, PLATE, brick, cyl, merge, part, rbox, sphere, torus } from './kit.js';
import { SKIN, horn } from './shipkit.js';

const at = (geo, x, y, z) => geo.translate(x, y, z);

/** Long feathers fanned out at a wing's end or a tail: flat tiles with a coloured tip. */
function feathers(n, { side = 1, x = 0, y = 0, z = 0, len = 0.24, spread = 0.09, fan = 0.16, color, tip }) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i - (n - 1) / 2) * fan;
    const L = len * (1 - Math.abs(i - (n - 1) / 2) * 0.08);
    const g = merge([rbox(L, 0.026, 0.082, color, { x: L / 2 }, 0.008), rbox(L * 0.34, 0.03, 0.084, tip, { x: L * 0.86 }, 0.008)]);
    g.rotateY(a);
    if (side < 0) g.rotateY(Math.PI);
    out.push(at(g, x, y, z - (i - (n - 1) / 2) * spread * (side < 0 ? -1 : 1)));
  }
  return out;
}

function eagle(tc) {
  const dark = '#5a3420';
  const brown = C.reddishBrown;
  const body = merge([
    // Body: a rounded brick block, pale chest, studs along the back.
    rbox(0.27, 0.24, 0.58, brown, { y: 0.2, z: -0.04 }, 0.07),
    sphere(0.145, C.white, { y: 0.19, z: 0.2, sy: 1.05, sz: 1.15 }, 16, 12),
    // White head with a hooked beak and a stern brow.
    sphere(0.115, C.white, { y: 0.35, z: 0.4, sz: 1.12 }, 18, 12),
    sphere(0.1, C.white, { y: 0.27, z: 0.32 }, 14, 10),
    cyl(0.03, 0.066, 0.14, 10, C.yellow, { y: 0.34, z: 0.55, rx: Math.PI / 2 }),
    cyl(0.003, 0.034, 0.09, 8, C.yellow, { y: 0.29, z: 0.608, rx: Math.PI - 0.25 }),
    ...[-1, 1].flatMap((s) => [
      sphere(0.026, C.black, { x: s * 0.078, y: 0.385, z: 0.483 }, 8, 6),
      rbox(0.07, 0.022, 0.12, dark, { x: s * 0.062, y: 0.425, z: 0.475, rz: -s * 0.35, rx: 0.3 }, 0.008),
      // Tucked-up feet with gripping talons.
      cyl(0.03, 0.038, 0.12, 8, brown, { x: s * 0.08, y: 0.07, z: -0.05 }),
      ...[-0.03, 0, 0.03].map((d) => cyl(0.004, 0.017, 0.1, 6, C.yellow, { x: s * 0.08 + d, y: 0.0, z: 0.0, rx: 2.0 })),
    ]),
    ...feathers(3, { x: 0, y: 0.2, z: 0, len: 0.34, spread: 0.0, fan: 0.34, color: C.white, tip: dark }).map((g) => g.rotateY(Math.PI / 2).translate(0, 0, -0.3)),
    // Saddle cloth and girth in team colour.
    rbox(0.3, 0.05, 0.28, tc.main, { y: 0.315, z: -0.03 }, 0.014),
    rbox(0.305, 0.16, 0.05, tc.dark, { y: 0.24, z: -0.03 }, 0.014),
    rbox(0.2, 0.06, 0.2, C.brown, { y: 0.35, z: -0.04 }, 0.025),
    // The rider: astride, helmeted, spear couched.
    ...[-1, 1].map((s) => cyl(0.045, 0.04, 0.2, 10, C.darkGrey, { x: s * 0.13, y: 0.32, z: 0.04, rx: -0.8 })),
    cyl(0.075, 0.09, 0.2, 14, tc.main, { y: 0.47, z: -0.05, sz: 0.8 }),
    sphere(0.085, tc.main, { y: 0.56, z: -0.05, sx: 1.2, sy: 0.6, sz: 0.85 }, 14, 8),
    rbox(0.05, 0.12, 0.02, C.white, { y: 0.49, z: 0.02 }, 0.006),
    sphere(0.072, SKIN, { y: 0.665, z: -0.03 }, 14, 10),
    sphere(0.08, C.lightGrey, { y: 0.69, z: -0.04, sy: 0.85 }, 16, 10),
    torus(0.078, 0.01, C.darkGrey, { y: 0.68, z: -0.04, rx: Math.PI / 2 }),
    rbox(0.026, 0.07, 0.14, tc.main, { y: 0.77, z: -0.07 }, 0.01),
    ...[-1, 1].map((s) => sphere(0.01, C.black, { x: s * 0.028, y: 0.665, z: 0.04 }, 6, 5)),
    ...[-1, 1].map((s) => cyl(0.028, 0.03, 0.2, 10, C.lightGrey, { x: s * 0.115, y: 0.5, z: 0.03, rx: -0.9, rz: s * 0.2 })),
    cyl(0.013, 0.013, 0.92, 8, C.tan, { x: 0.15, y: 0.43, z: 0.2, rx: Math.PI / 2 }),
    cyl(0.002, 0.034, 0.12, 8, C.steel, { x: 0.15, y: 0.43, z: 0.71, rx: Math.PI / 2 }),
    rbox(0.012, 0.1, 0.16, tc.light, { x: 0.15, y: 0.4, z: 0.5 }, 0.005),
  ]);
  const wing = (s) => ({
    inner: merge([
      at(brick(2, 3, 1, brown), s * PITCH, -PLATE / 2, 0),
      rbox(2 * PITCH, 0.05, 0.09, dark, { x: s * PITCH, y: 0, z: 0.31 }, 0.02),
      rbox(0.36, 0.028, 0.1, C.tan, { x: s * PITCH, y: -0.02, z: -0.33 }, 0.01),
      at(brick(2, 1, 1, tc.main), s * PITCH, PLATE / 2 - 0.02, 0.02),
    ]),
    outer: merge([
      at(brick(2, 2, 1, brown), s * PITCH, -PLATE / 2, 0.08),
      rbox(2 * PITCH, 0.045, 0.08, dark, { x: s * PITCH, y: 0, z: 0.3, ry: s * 0.12 }, 0.018),
      ...feathers(5, { side: s, x: s * 0.3, y: -0.015, z: 0.0, len: 0.3, spread: 0.095, fan: 0.17, color: dark, tip: C.white }),
      rbox(0.34, 0.026, 0.14, dark, { x: s * 0.18, y: -0.02, z: -0.18 }, 0.01),
    ]),
  });
  return { body, wings: [wing(-1), wing(1)], root: [0.12, 0.29, -0.0], elbow: 2 * PITCH, mouth: [0.15, 0.43, 0.8], beat: 6.2, height: 0.85, radius: 0.55 };
}

function drake(tc) {
  const hideColor = '#4f6338';
  const deep = '#36452a';
  const belly = C.sand;
  const body = merge([
    // Long scaly body: brick back over a pale belly.
    rbox(0.27, 0.22, 0.56, hideColor, { y: 0.21, z: -0.02 }, 0.07),
    rbox(0.2, 0.1, 0.5, belly, { y: 0.11, z: 0.0 }, 0.04),
    // Neck in three segments, then a horned head with an open jaw.
    rbox(0.19, 0.18, 0.2, hideColor, { y: 0.29, z: 0.3, rx: -0.5 }, 0.05),
    rbox(0.16, 0.16, 0.2, hideColor, { y: 0.4, z: 0.42, rx: -0.75 }, 0.045),
    rbox(0.12, 0.08, 0.26, belly, { y: 0.3, z: 0.42, rx: -0.65 }, 0.03),
    rbox(0.2, 0.13, 0.2, hideColor, { y: 0.5, z: 0.54 }, 0.045),
    rbox(0.15, 0.075, 0.2, hideColor, { y: 0.49, z: 0.68 }, 0.03),
    rbox(0.13, 0.04, 0.2, deep, { y: 0.415, z: 0.65, rx: 0.3 }, 0.015),
    rbox(0.1, 0.03, 0.17, C.orange, { y: 0.445, z: 0.655, rx: 0.15 }, 0.01),
    ...[-1, 1].flatMap((s) => [
      sphere(0.026, C.yellow, { x: s * 0.088, y: 0.545, z: 0.6 }, 10, 8),
      sphere(0.012, C.black, { x: s * 0.105, y: 0.548, z: 0.612 }, 6, 5),
      sphere(0.014, C.black, { x: s * 0.04, y: 0.525, z: 0.78 }, 6, 5),
      ...[0.66, 0.73].map((z) => cyl(0.012, 0.002, 0.05, 6, C.bone, { x: s * 0.055, y: 0.445, z })),
      horn(s * 0.07, 0.55, 0.5, 0.26, { rx: -1.0, rz: -s * 0.35, bendX: 0.18, thick: 0.1 }),
      // Back legs tucked up under the belly.
      rbox(0.08, 0.13, 0.16, hideColor, { x: s * 0.13, y: 0.1, z: -0.14, rx: 0.3 }, 0.03),
      ...[-0.025, 0.025].map((d) => cyl(0.002, 0.014, 0.07, 6, C.bone, { x: s * 0.13 + d, y: 0.03, z: -0.05, rx: 1.9 })),
    ]),
    // A row of spines, and a collar in team colour.
    ...[0.3, 0.16, 0.02, -0.12, -0.24].map((z, i) => cyl(0.004, 0.04, 0.13 - i * 0.008, 6, i % 2 ? C.bone : tc.main, { y: 0.36 - Math.max(0, i - 2) * 0.01 + (i ? 0 : 0.05), z, rx: -0.35 })),
    torus(0.1, 0.026, tc.main, { y: 0.35, z: 0.36, rx: 0.75 }),
  ]);
  // The tail hangs on a hinge of its own.
  const tail = [];
  let y = 0;
  let z = 0;
  let a = -0.25;
  for (let i = 0; i < 5; i++) {
    const w = 0.17 - i * 0.027;
    tail.push(rbox(w, w * 0.9, 0.17, i % 2 ? deep : hideColor, { y, z: z - 0.06, rx: -a }, Math.min(0.04, w * 0.3)));
    if (i < 4) tail.push(cyl(0.003, 0.026, 0.08, 6, C.bone, { y: y + w * 0.55, z: z - 0.06 }));
    z -= Math.cos(a) * 0.14;
    y += Math.sin(a) * 0.14;
    a += 0.16;
  }
  const spade = new THREE.Shape([[0, 0.24], [0.1, 0.08], [0.04, 0], [-0.04, 0], [-0.1, 0.08]].map(([u, v]) => new THREE.Vector2(u, v)));
  tail.push(part(new THREE.ExtrudeGeometry(spade, { depth: 0.03, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 1 }), tc.main, { y: y - 0.015, z: z + 0.02, rx: -Math.PI / 2 - a * 0.5 }));
  const spar = (x0, z0, x1, z1, r = 0.024, y0 = 0.02) => {
    const L = Math.hypot(x1 - x0, z1 - z0);
    return cyl(r * 0.7, r, L, 8, deep, { x: (x0 + x1) / 2, y: y0, z: (z0 + z1) / 2, rx: Math.PI / 2, ry: 0, rz: -Math.atan2(x1 - x0, z1 - z0) });
  };
  // A membrane between spars: a flat piece cut to shape.
  const skin = (points, color) => {
    const shape = new THREE.Shape(points.map(([x, zz]) => new THREE.Vector2(x, -zz)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.022, bevelEnabled: false }).rotateX(-Math.PI / 2);
    return part(g, color, { y: -0.012 });
  };
  const flip = (s, pts) => (s > 0 ? pts : pts.map(([x, zz]) => [-x, zz]).reverse());
  const wing = (s) => ({
    inner: merge([
      skin(flip(s, [[0, 0.16], [0, -0.26], [0.14, -0.34], [0.26, -0.26], [0.42, -0.38], [0.42, 0.24]]), tc.main),
      at(brick(2, 2, 1, tc.main), s * PITCH, -0.02, 0.0),
      spar(0, 0.17, s * 0.42, 0.25, 0.03),
      spar(0, 0.12, s * 0.27, -0.24, 0.018),
      spar(s * 0.42, 0.24, s * 0.42, -0.36, 0.02),
    ]),
    outer: merge([
      skin(flip(s, [[0, 0.24], [0, -0.38], [0.14, -0.22], [0.27, -0.3], [0.33, -0.1], [0.5, -0.1], [0.56, 0.06], [0.24, 0.22]]), tc.dark),
      spar(0, 0.25, s * 0.26, 0.22, 0.026),
      spar(s * 0.24, 0.22, s * 0.57, 0.04, 0.02),
      spar(0, 0.22, s * 0.28, -0.28, 0.016),
      spar(0, 0.22, s * 0.5, -0.09, 0.016),
      cyl(0.003, 0.025, 0.11, 6, C.bone, { x: s * 0.02, y: 0.03, z: 0.3, rx: Math.PI / 2 }),
    ]),
  });
  return { body, tail: merge(tail), tailAt: [0, 0.23, -0.27], wings: [wing(-1), wing(1)], root: [0.11, 0.3, 0.04], elbow: 0.42, mouth: [0, 0.45, 0.85], fire: true, beat: 5.2, height: 0.8, radius: 0.55 };
}

const FLYERS = { human: eagle, orc: drake };
const cache = new Map();
export function flyerModel(faction, owner) {
  const key = `${faction}:${owner}`;
  if (!cache.has(key)) cache.set(key, FLYERS[faction](teamColors(owner)));
  return cache.get(key);
}

export class FlyerFigure {
  constructor(layer, key, u, faction) {
    const m = flyerModel(faction, u.owner);
    this.key = key;
    this.type = u.type;
    this.model = m;
    this.turn = 6;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.body.add(layer.solid(m.body));
    this.wings = [-1, 1].map((s, i) => {
      const inner = new THREE.Group();
      inner.position.set(s * m.root[0], m.root[1], m.root[2]);
      inner.add(layer.solid(m.wings[i].inner));
      const outer = new THREE.Group();
      outer.position.x = s * m.elbow;
      outer.add(layer.solid(m.wings[i].outer));
      inner.add(outer);
      this.body.add(inner);
      return { s, inner, outer };
    });
    if (m.tail) {
      this.tail = layer.solid(m.tail);
      this.tail.position.set(...m.tailAt);
      this.body.add(this.tail);
    }
    this.phase = (u.id * 1.37) % 6.28;
    this.lastAttack = 0;
    this.pitch = 0;
    this.lastYaw = null;
    this.bank = 0;
    this.yaw = Math.atan2(u.dirX || 0, u.dirY || 1);
  }

  /** Sets the wings for a point in the beat; `power` 0..1 scales the stroke. */
  flap(phase, power = 1) {
    const a = Math.sin(phase) * power;
    const b = Math.sin(phase - 0.95) * power;
    for (const { s, inner, outer } of this.wings) {
      inner.rotation.z = s * (0.16 + 0.52 * a);
      outer.rotation.z = s * (-0.12 + 0.5 * b);
      inner.rotation.x = -0.14 * Math.cos(phase) * power;
    }
    return a;
  }

  update(u, dt, clock, bits) {
    const m = this.model;
    const fired = u.attackAnim > this.lastAttack + 0.01;
    this.lastAttack = u.attackAnim || 0;
    this.phase += dt * m.beat * (u.moving ? 1.25 : 1);
    const a = this.flap(this.phase);
    this.body.position.y = -a * 0.07 + Math.sin(clock * 0.9 + u.id) * 0.04;
    const goal = (u.moving ? 0.16 : -0.06) + (u.attackAnim > 0 ? 0.2 : 0) + (u.flash > 0 ? -0.2 : 0);
    this.pitch += (goal - this.pitch) * Math.min(1, dt * 6);
    this.body.rotation.x = this.pitch;
    // Lean into turns.
    const dYaw = this.lastYaw === null ? 0 : Math.atan2(Math.sin(this.yaw - this.lastYaw), Math.cos(this.yaw - this.lastYaw));
    this.lastYaw = this.yaw;
    const lean = dt > 0 ? Math.max(-0.5, Math.min(0.5, (-dYaw / dt) * 0.12)) : 0;
    this.bank += (lean - this.bank) * Math.min(1, dt * 6);
    this.body.rotation.z = this.bank;
    if (this.tail) {
      this.tail.rotation.y = Math.sin(clock * 2.1 + u.id) * 0.3;
      this.tail.rotation.x = Math.sin(clock * 1.7 + u.id) * 0.12 + a * 0.08;
    }
    if (!fired || !bits || !m.fire) return;
    const c = Math.cos(this.yaw);
    const s = Math.sin(this.yaw);
    const { x, y, z } = this.root.position;
    const [, my, mz] = m.mouth;
    for (let i = 0; i < 6; i++) {
      const v = 1.5 + i * 0.5;
      bits.puff(x + s * mz, y + my, z + c * mz, { vx: s * v + (Math.random() - 0.5) * 0.4, vy: -0.7 - i * 0.15, vz: c * v + (Math.random() - 0.5) * 0.4, size: 0.04, size1: 0.12, life: 0.35 + Math.random() * 0.2, color: i % 2 ? C.orange : C.yellow });
    }
  }

  dispose() {
    this.root.removeFromParent();
  }
}
