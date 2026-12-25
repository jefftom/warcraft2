// The unarmed scouts of the air for the brick style: a balloon of round plastic
// panels over a basket, and an orc under a kite of plates and bones.

import * as THREE from 'three';
import { teamColors } from '../../../src/three/palette.js';
import { BRICK_COLORS as C, PITCH, brick, cyl, merge, part, rbox, sphere, torus } from './kit.js';
import { ORC_SKIN, SKIN, horn } from './shipkit.js';

const HIDE = '#a9764a';

/** A round bar from a to b. */
function bar(a, b, r, color) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const g = cyl(r, r, d.length(), 8, color);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

function balloon(tc) {
  const R = 0.5;
  const cy = 0.98;
  const panels = [];
  for (let i = 0; i < 8; i++) {
    // Eight shells side by side, with a hair's breadth between them.
    const color = i % 2 ? C.white : tc.main;
    const from = (i / 8) * Math.PI * 2 + 0.012;
    panels.push(part(new THREE.SphereGeometry(R, 5, 14, from, Math.PI / 4 - 0.024, 0, Math.PI * 0.78), color, { y: cy, sy: 1.06 }));
    panels.push(part(new THREE.CylinderGeometry(R * 0.635, 0.17, 0.2, 5, 1, true, from + Math.PI * 1.5, Math.PI / 4 - 0.024), color, { y: cy - R * 1.06 * 0.77 - 0.1 }));
  }
  const bag = merge([
    ...panels,
    sphere(R * 0.985, C.darkGrey, { y: cy, sy: 1.05 }, 20, 14),
    // A crown with a stud on top, a belt, and the burner's collar.
    cyl(0.15, 0.17, 0.05, 20, tc.dark, { y: cy + R * 1.04 }),
    cyl(0.055, 0.055, 0.05, 14, tc.light, { y: cy + R * 1.04 + 0.045 }),
    torus(R + 0.004, 0.018, tc.dark, { y: cy, rx: Math.PI / 2 }),
    cyl(0.175, 0.165, 0.06, 18, C.yellow, { y: 0.38 }),
    ...[0, 1, 2, 3].map((i) => {
      const a = (i + 0.5) * (Math.PI / 2);
      return bar([Math.sin(a) * 0.19, 0, Math.cos(a) * 0.19], [Math.sin(a) * 0.17, 0.4, Math.cos(a) * 0.17], 0.013, C.brown);
    }),
  ]);
  const s = 0.36;
  const basket = merge([
    brick(2, 2, 1, C.brown).translate(0, -0.2, 0),
    ...[[0, s / 2, s, 0.05], [0, -s / 2, s, 0.05], [s / 2, 0, 0.05, s], [-s / 2, 0, 0.05, s]].flatMap(([x, z, w, d]) => [
      rbox(w, 0.17, d, C.tan, { x, y: -0.06, z }, 0.015),
      rbox(w + 0.03, 0.045, d + 0.02, tc.main, { x, y: 0.035, z }, 0.015),
      rbox(w * 1.01, 0.022, d * 1.1, C.brown, { x, y: -0.07, z }, 0.006),
    ]),
    ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => sphere(0.055, C.sand, { x: x * 0.21, y: -0.1, z: z * 0.21, sy: 1.25 }, 10, 8)),
    bar([0, -0.08, -0.18], [0, -0.08, -0.3], 0.018, C.darkGrey),
  ]);
  const rotor = merge([sphere(0.034, C.yellow, {}, 10, 8), rbox(0.055, 0.36, 0.018, C.white, {}, 0.008)]);
  const crew = merge([
    cyl(0.075, 0.09, 0.17, 14, tc.dark, { y: 0.07, sz: 0.85 }),
    sphere(0.075, SKIN, { y: 0.215, z: 0.01 }, 14, 10),
    sphere(0.083, C.reddishBrown, { y: 0.235, z: -0.005, sy: 0.85 }, 16, 10),
    ...[-1, 1].map((d) => cyl(0.028, 0.028, 0.025, 10, C.yellow, { x: d * 0.032, y: 0.24, z: 0.078, rx: Math.PI / 2 })),
    bar([0.085, 0.12, 0.02], [0.03, 0.17, 0.2], 0.028, tc.main),
    bar([-0.085, 0.12, 0.02], [-0.05, 0.17, 0.15], 0.028, tc.main),
    sphere(0.032, SKIN, { x: 0.015, y: 0.18, z: 0.21 }, 8, 6),
    sphere(0.032, SKIN, { x: -0.04, y: 0.18, z: 0.17 }, 8, 6),
    bar([-0.032, 0.212, 0.1], [-0.032, 0.225, 0.27], 0.021, C.darkGrey),
    bar([-0.032, 0.223, 0.25], [-0.032, 0.236, 0.42], 0.034, C.yellow),
  ]);
  return { body: basket, bag, rotor, rotorAt: [0, -0.08, -0.32], crew, crewAt: [0, 0, 0], swing: 0.45, turn: 3, height: 1.65, radius: 0.5 };
}

function kite(tc) {
  const deep = '#5c3f27';
  const sheet = (points, color, y) => {
    const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
    return part(new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false }).rotateX(-Math.PI / 2), color, { y });
  };
  const side = (s) => {
    const p = (list) => (s > 0 ? list : list.map(([x, z]) => [-x, z]).reverse());
    return [
      sheet(p([[0, 0.56], [0, 0.0], [0.42, -0.1], [0.52, 0.12]]), HIDE, 0.27),
      sheet(p([[0, 0.01], [0, -0.36], [0.42, -0.22], [0.42, -0.09]]), tc.main, 0.275),
      sheet(p([[0.52, 0.12], [0.42, -0.1], [0.42, -0.22], [0.86, -0.32]]), tc.dark, 0.272),
      brick(2, 1, 1, HIDE).translate(s * PITCH * 1.05, 0.285, 0.14),
      brick(1, 1, 1, tc.light).translate(s * PITCH * 1.05, 0.29, -0.14),
      bar([0, 0.3, 0.6], [s * 0.88, 0.3, -0.33], 0.027, C.bone),
      bar([0, 0.31, 0.0], [s * 0.42, 0.3, -0.2], 0.018, C.bone),
      cyl(0.003, 0.03, 0.12, 8, C.bone, { x: s * 0.9, y: 0.3, z: -0.4, rx: -Math.PI / 2 }),
      bar([s * 0.19, 0.06, 0.2], [s * 0.3, 0.28, 0.12], 0.011, deep),
      horn(s * 0.055, 0.35, 0.6, 0.16, { rx: -0.6, rz: -s * 0.7, bendX: 0.12, thick: 0.07 }),
      sphere(0.014, C.black, { x: s * 0.03, y: 0.335, z: 0.695 }, 6, 5),
    ];
  };
  const body = merge([
    ...side(1),
    ...side(-1),
    bar([0, 0.31, 0.62], [0, 0.31, -0.4], 0.03, C.bone),
    bar([-0.22, 0.06, 0.2], [0.22, 0.06, 0.2], 0.018, C.brown),
    sphere(0.068, C.bone, { y: 0.33, z: 0.63 }, 14, 10),
    rbox(0.07, 0.045, 0.07, C.bone, { y: 0.28, z: 0.675 }, 0.015),
  ]);
  const crew = merge([
    // Flat on the belly, both hands on the bar.
    cyl(0.1, 0.085, 0.3, 14, tc.dark, { y: 0.0, z: 0.0, rx: Math.PI / 2, sx: 1.1 }),
    torus(0.098, 0.02, C.brown, { y: 0, z: -0.1 }),
    ...[-1, 1].flatMap((s) => [
      bar([s * 0.12, 0.01, 0.1], [s * 0.17, 0.0, 0.2], 0.036, ORC_SKIN),
      sphere(0.038, ORC_SKIN, { x: s * 0.17, y: 0, z: 0.21 }, 10, 8),
      bar([s * 0.055, -0.01, -0.12], [s * 0.065, -0.02, -0.38], 0.045, deep),
      rbox(0.07, 0.1, 0.075, C.darkGrey, { x: s * 0.065, y: -0.045, z: -0.4 }, 0.02),
      bar([s * 0.05, 0.08, -0.04], [s * 0.03, 0.27, -0.04], 0.01, deep),
      cyl(0.002, 0.03, 0.12, 8, ORC_SKIN, { x: s * 0.14, y: 0.05, z: 0.25, rz: -s * 1.5 }),
      cyl(0.002, 0.014, 0.05, 6, C.bone, { x: s * 0.035, y: 0.015, z: 0.36 }),
      cyl(0.03, 0.03, 0.025, 10, C.yellow, { x: s * 0.036, y: 0.06, z: 0.345, rx: Math.PI / 2 }),
    ]),
    sphere(0.095, ORC_SKIN, { y: 0.03, z: 0.26 }, 16, 12),
    sphere(0.1, C.brown, { y: 0.05, z: 0.243, sy: 0.9 }, 16, 10),
    rbox(0.11, 0.045, 0.05, ORC_SKIN, { y: -0.02, z: 0.34 }, 0.018),
  ]);
  const tail = [bar([0, 0, 0], [0, -0.05, -0.72], 0.01, deep)];
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) tail.push(cyl(0.012, 0.05, 0.11, 8, i % 2 ? C.white : tc.main, { x: s * 0.055, y: -0.012 - i * 0.011, z: -0.16 - i * 0.17, rz: s * (Math.PI / 2) }));
  return { body, crew, crewAt: [0, 0.06, 0], tail: merge(tail), tailAt: [0, 0.3, -0.4], glide: true, turn: 5, height: 0.6, radius: 0.5 };
}

const SCOUTS = { human: balloon, orc: kite };
const cache = new Map();
export function scoutModel(faction, owner) {
  const key = `${faction}:${owner}`;
  if (!cache.has(key)) cache.set(key, SCOUTS[faction](teamColors(owner)));
  return cache.get(key);
}

export class ScoutFigure {
  constructor(layer, key, u, faction) {
    const m = scoutModel(faction, u.owner);
    this.key = key;
    this.type = u.type;
    this.model = m;
    this.turn = m.turn;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.body.add(layer.solid(m.body));
    const hang = (geo, spot = [0, 0, 0]) => {
      if (!geo) return null;
      const mesh = layer.solid(geo);
      mesh.position.set(...spot);
      this.body.add(mesh);
      return mesh;
    };
    this.bag = hang(m.bag);
    this.rotor = hang(m.rotor, m.rotorAt);
    this.crew = hang(m.crew, m.crewAt);
    this.tail = hang(m.tail, m.tailAt);
    this.seed = (u.id * 1.37) % 6.28;
    this.under = 0; // 0 hovering, 1 under way
    this.bank = 0;
    this.lastYaw = null;
    this.yaw = Math.atan2(u.dirX || 0, u.dirY || 1);
  }

  update(u, dt, clock) {
    const t = clock + this.seed;
    this.under += ((u.moving ? 1 : 0) - this.under) * Math.min(1, dt * 2.5);
    const k = this.under;
    const hit = u.flash > 0 ? 0.15 : 0;
    const dYaw = this.lastYaw === null ? 0 : Math.atan2(Math.sin(this.yaw - this.lastYaw), Math.cos(this.yaw - this.lastYaw));
    this.lastYaw = this.yaw;
    if (this.model.glide) {
      const lean = dt > 0 ? Math.max(-0.6, Math.min(0.6, (-dYaw / dt) * 0.18)) : 0;
      this.bank += (lean - this.bank) * Math.min(1, dt * 5);
      this.body.position.y = 0.07 * Math.sin(t * 1.5);
      this.body.rotation.set(-0.2 * (1 - k) + 0.06 * k + 0.05 * Math.sin(t * 1.5 + 1) - hit, 0, this.bank + (0.12 - 0.07 * k) * Math.sin(t * 1.1) + hit);
      this.crew.rotation.set(0.05 * Math.sin(t * 1.5 - 0.6), 0.08 * Math.sin(t * 2.6), 0);
      this.tail.rotation.set(0.08 * Math.sin(t * 3), 0.35 * Math.sin(t * 2.3) - 0.5 * this.bank, 0);
      return;
    }
    this.body.position.y = 0.06 * Math.sin(t * 0.9);
    this.body.rotation.set(0.1 * k + 0.03 * Math.sin(t * 1.1), 0, 0.03 * Math.sin(t * 0.83) + hit);
    this.bag.rotation.set(0.04 * k, 0.1 * Math.sin(t * 0.21), 0);
    this.rotor.rotation.z += dt * (2 + 22 * k);
    this.crew.rotation.y = 1.5 * Math.sin(t * 0.35) * (1 - 0.75 * k);
  }

  dispose() {
    this.root.removeFromParent();
  }
}
