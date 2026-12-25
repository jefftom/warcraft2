// Siege engines for the brick style: a timber catapult with its crew, and the
// orcs' rock lobber. The throwing arm, the axles and the loaded boulder are
// meshes of their own. Models face +Z and stand on y = 0.

import * as THREE from 'three';
import { teamColors } from '../../../src/three/palette.js';
import { hash } from '../../../src/three/geo.js';
import { BRICK_COLORS as C, brick, cyl, merge, rbox, roundBrick, sphere, stud, torus } from './kit.js';
import { ORC_SKIN, SKIN, horn } from './shipkit.js';

/** A boulder made of odd grey bricks stuck together; also what flies through the air. */
export function boulder(r = 0.15) {
  const k = r / 0.15;
  const geos = [
    sphere(0.115, C.darkGrey, {}, 12, 8),
    rbox(0.2, 0.14, 0.18, C.lightGrey, { x: 0.02, y: 0.02, rz: 0.4, ry: 0.3 }, 0.03),
    rbox(0.15, 0.21, 0.14, C.darkGrey, { x: -0.03, z: 0.02, rx: 0.5, rz: -0.2 }, 0.03),
    rbox(0.13, 0.13, 0.22, '#83868a', { y: -0.02, ry: -0.6, rx: -0.4 }, 0.03),
    stud('#83868a', 0.03, 0.09, 0.02, 10),
  ];
  return merge(geos).scale(k, k, k);
}

/** A crew member in the same rounded shape as the other figures, `h` tall. */
function crewman(x, z, ry, { orc = false, shirt, legs, hat, h = 0.86 }) {
  const skin = orc ? ORC_SKIN : SKIN;
  const wide = orc ? 1.2 : 1;
  const geos = [
    ...[-1, 1].flatMap((s) => [cyl(0.055, 0.06, 0.26, 10, legs, { x: s * 0.07 * wide, y: 0.17 }), rbox(0.11, 0.06, 0.16, orc ? skin : C.brown, { x: s * 0.07 * wide, y: 0.03, z: 0.02 }, 0.02)]),
    cyl(0.1, 0.13, 0.26, 14, shirt, { y: 0.42, sx: wide, sz: 0.8 }),
    sphere(0.115, orc ? skin : shirt, { y: 0.55, sx: wide * 1.05, sy: 0.7, sz: 0.85 }, 14, 8),
    cyl(0.128, 0.128, 0.045, 14, C.brown, { y: 0.32, sx: wide, sz: 0.82 }),
    ...[-1, 1].flatMap((s) => [cyl(0.042, 0.045, 0.27, 10, orc ? skin : shirt, { x: s * 0.15 * wide, y: 0.5, z: 0.09, rx: -1.05 }), sphere(0.05, skin, { x: s * 0.14 * wide, y: 0.43, z: 0.21 }, 10, 8)]),
    sphere(0.092, skin, { y: 0.71 }, 16, 10),
    ...[-1, 1].map((s) => sphere(0.012, orc ? C.darkRed : C.black, { x: s * 0.034, y: 0.72, z: 0.085, sz: 0.6 }, 6, 5)),
  ];
  if (orc) {
    for (const s of [-1, 1]) geos.push(cyl(0.002, 0.014, 0.06, 6, C.bone, { x: s * 0.04, y: 0.69, z: 0.09 }), cyl(0.003, 0.026, 0.1, 6, skin, { x: s * 0.12, y: 0.73, rz: -s * 1.15 }));
    geos.push(sphere(0.095, hat, { y: 0.745, z: -0.01, sy: 0.75 }, 14, 8), horn(-0.07, 0.79, 0, 0.13, { rz: 0.8, bend: -0.4 }), horn(0.07, 0.79, 0, 0.13, { rz: -0.8, bend: 0.4 }));
  } else {
    geos.push(sphere(0.098, C.lightGrey, { y: 0.745, sy: 0.75 }, 16, 8), cyl(0.13, 0.13, 0.015, 16, C.lightGrey, { y: 0.735 }), rbox(0.07, 0.2, 0.02, hat, { y: 0.45, z: 0.1 }, 0.006));
  }
  const k = h / 0.86;
  return merge(geos).scale(k, k, k).rotateY(ry).translate(x, 0, z);
}

const wheel = (x, r, rim, spoke, hub) => {
  const geos = [torus(r * 0.86, r * 0.16, rim, { x, ry: Math.PI / 2 }), cyl(r * 0.26, r * 0.26, 0.09, 10, hub, { x, rz: Math.PI / 2 })];
  for (let i = 0; i < 3; i++) geos.push(rbox(0.035, r * 1.7, 0.045, spoke, { x, rx: (i * Math.PI) / 3 }, 0.01));
  return merge(geos);
};

function catapult(tc) {
  const W = C.reddishBrown;
  const base = [];
  for (const s of [-1, 1]) {
    base.push(rbox(0.1, 0.11, 1.04, W, { x: s * 0.23, y: 0.24 }, 0.014));
    for (let i = 0; i < 5; i++) base.push(stud(W, s * 0.23, 0.293, -0.4 + i * 0.2, 8));
    // Uprights with raked braces, capped in team colour.
    base.push(rbox(0.09, 0.5, 0.11, W, { x: s * 0.23, y: 0.52, z: 0.12 }, 0.014), rbox(0.07, 0.52, 0.07, C.brown, { x: s * 0.23, y: 0.48, z: -0.09, rx: 0.66 }, 0.012), rbox(0.07, 0.42, 0.07, C.brown, { x: s * 0.23, y: 0.46, z: 0.32, rx: -0.6 }, 0.012));
    base.push(rbox(0.12, 0.05, 0.15, tc.main, { x: s * 0.23, y: 0.79, z: 0.12 }, 0.014));
    base.push(cyl(0.055, 0.055, 0.03, 12, C.yellow, { x: s * 0.29, y: 0.34, z: 0.06, rz: Math.PI / 2 }));
  }
  base.push(
    ...[-0.44, 0.44].map((z) => rbox(0.56, 0.09, 0.1, C.brown, { y: 0.24, z }, 0.014)),
    // Padded crossbar the arm slams into, a winch at the back and a little flag.
    rbox(0.52, 0.1, 0.11, C.darkTan, { y: 0.74, z: 0.12 }, 0.03),
    ...[-0.12, 0.12].map((x) => rbox(0.06, 0.112, 0.122, tc.main, { x, y: 0.74, z: 0.12 }, 0.03)),
    cyl(0.05, 0.05, 0.4, 12, C.tan, { y: 0.34, z: -0.4, rz: Math.PI / 2 }),
    ...[-1, 1].map((s) => rbox(0.02, 0.24, 0.03, C.darkGrey, { x: s * 0.31, y: 0.34, z: -0.4, rx: s * 0.6 }, 0.006)),
    cyl(0.013, 0.016, 0.5, 8, C.darkGrey, { x: -0.23, y: 1.04, z: 0.12 }),
    rbox(0.02, 0.15, 0.26, tc.main, { x: -0.23, y: 1.19, z: -0.02 }, 0.006),
    rbox(0.024, 0.04, 0.26, tc.light, { x: -0.23, y: 1.19, z: -0.02 }, 0.005),
    // Spare shot on the front of the frame.
    ...[[-0.08, 0.36], [0.08, 0.38], [0.0, 0.5]].map(([x, z]) => sphere(0.07, C.darkGrey, { x, y: 0.34, z }, 10, 8)),
    brick(2, 1, 1, C.brown, 0, 0.27, 0.42, { studs: false }),
    crewman(-0.5, -0.32, 0.75, { shirt: tc.main, legs: C.darkGrey, hat: tc.light }),
  );
  const arm = merge([
    rbox(0.075, 0.86, 0.075, W, { y: 0.32 }, 0.014),
    ...[0.1, 0.5].map((y) => rbox(0.092, 0.05, 0.092, C.darkGrey, { y }, 0.01)),
    // Bucket: a round dish on the end.
    cyl(0.15, 0.1, 0.08, 16, C.brown, { y: 0.8, z: 0.05, rx: Math.PI / 2 }),
    torus(0.145, 0.02, C.darkGrey, { y: 0.8, z: 0.09 }),
    // Twisted rope bundle at the pivot.
    cyl(0.07, 0.07, 0.36, 12, C.tan, { rz: Math.PI / 2 }),
  ]);
  return { base: merge(base), arm, pivot: [0, 0.34, 0.06], cup: [0, 0.8, 0.16], wheel: merge([wheel(-0.33, 0.18, C.brown, W, C.yellow), wheel(0.33, 0.18, C.brown, W, C.yellow), cyl(0.026, 0.026, 0.66, 8, C.darkGrey, { rz: Math.PI / 2 })]), axles: [-0.36, 0.36], r: 0.2, back: -1.2, front: 0.22, height: 1.15, radius: 0.5 };
}

function lobber(tc) {
  const W = C.brown;
  const base = [];
  const log = (x, y, z, len, r, along = 'z', color = W) => {
    const t = { x, y, z, ...(along === 'z' ? { rx: Math.PI / 2 } : along === 'x' ? { rz: Math.PI / 2 } : {}) };
    return merge([cyl(r, r, len, 12, color, t), cyl(r * 0.76, r * 0.76, len + 0.012, 12, C.tan, t)]);
  };
  for (const s of [-1, 1]) {
    base.push(log(s * 0.24, 0.26, 0, 1.06, 0.075, 'z', s > 0 ? W : C.reddishBrown));
    // Crossed posts lashed at the top.
    for (const [rx, z] of [[0.42, 0.26], [-0.42, -0.08]]) base.push(cyl(0.05, 0.062, 0.66, 10, C.reddishBrown, { x: s * 0.24, y: 0.56, z, rx: -rx }));
    base.push(cyl(0.085, 0.085, 0.09, 12, C.tan, { x: s * 0.24, y: 0.74, z: 0.09, rz: Math.PI / 2 }));
    // Tusks jut from the front.
    base.push(horn(s * 0.2, 0.26, 0.5, 0.44, { rx: 1.0, rz: -s * 0.35, bendX: -0.35, thick: 0.13 }));
    base.push(cyl(0.12, 0.12, 0.03, 16, tc.main, { x: s * 0.34, y: 0.5, z: 0.09, rz: Math.PI / 2 }), sphere(0.035, C.bone, { x: s * 0.36, y: 0.5, z: 0.09 }, 8, 6));
  }
  base.push(
    log(0, 0.36, -0.42, 0.62, 0.06, 'x', C.reddishBrown),
    log(0, 0.3, 0.42, 0.62, 0.06, 'x', C.reddishBrown),
    log(0, 0.8, 0.09, 0.64, 0.055, 'x', C.reddishBrown),
    // A skull lashed to the crossbar over a hide in team colour.
    rbox(0.36, 0.2, 0.03, tc.main, { y: 0.67, z: 0.165, rx: -0.1 }, 0.012),
    rbox(0.36, 0.04, 0.036, tc.light, { y: 0.585, z: 0.172, rx: -0.1 }, 0.01),
    sphere(0.085, C.bone, { y: 0.83, z: 0.17, sz: 0.8 }, 14, 10),
    rbox(0.09, 0.07, 0.07, C.bone, { y: 0.755, z: 0.185 }, 0.012),
    ...[-1, 1].flatMap((s) => [sphere(0.022, C.black, { x: s * 0.032, y: 0.83, z: 0.232 }, 6, 5), horn(s * 0.07, 0.87, 0.16, 0.18, { rz: -s * 1.0, bend: s * 0.4 })]),
    // Rocks waiting in a pen, and a pole with a pennant.
    ...[[-0.09, 0.3], [0.09, 0.32], [0.01, 0.2]].map(([x, z], i) => boulder(0.085).rotateY(i * 2).translate(x, 0.36 + (i === 2 ? 0.05 : 0), z)),
    cyl(0.014, 0.018, 0.56, 8, C.reddishBrown, { x: 0.24, y: 1.02, z: 0.09, rz: -0.12 }),
    rbox(0.02, 0.2, 0.24, tc.main, { x: 0.28, y: 1.14, z: -0.04 }, 0.006),
    rbox(0.024, 0.05, 0.24, tc.light, { x: 0.28, y: 1.14, z: -0.04 }, 0.005),
    crewman(0.52, -0.3, -0.7, { orc: true, shirt: C.darkTan, legs: C.brown, hat: C.darkGrey, h: 0.92 }),
  );
  const arm = merge([
    cyl(0.045, 0.06, 0.9, 12, C.reddishBrown, { y: 0.3 }),
    ...[0.12, 0.36, 0.56].map((y) => cyl(0.062, 0.062, 0.035, 12, C.tan, { y })),
    // The cup: a claw of four bones holding the rock.
    cyl(0.11, 0.07, 0.07, 14, C.darkGrey, { y: 0.77, z: 0.03, rx: Math.PI / 2 }),
    ...[0.5, 2.1, 3.7, 5.3].map((a) => horn(Math.cos(a) * 0.09, 0.78 + Math.sin(a) * 0.09, 0.05, 0.2, { rx: Math.PI / 2 - Math.sin(a) * 0.55, rz: -Math.cos(a) * 0.55, thick: 0.1 })),
    cyl(0.08, 0.08, 0.38, 12, C.tan, { rz: Math.PI / 2 }),
    // A stone counterweight below the pivot.
    rbox(0.2, 0.14, 0.16, C.darkGrey, { y: -0.18 }, 0.02),
  ]);
  const disc = (s) => [cyl(0.19, 0.19, 0.08, 18, C.reddishBrown, { x: s * 0.36, rz: Math.PI / 2 }), torus(0.18, 0.026, C.darkGrey, { x: s * 0.36, ry: Math.PI / 2 }), sphere(0.05, C.bone, { x: s * 0.4 }, 10, 8), ...[0, 1, 2, 3, 4].map((i) => cyl(0.003, 0.024, 0.07, 6, C.steel, { x: s * 0.36, y: Math.cos(i * 1.257) * 0.215, z: Math.sin(i * 1.257) * 0.215, rx: i * 1.257 }))];
  return { base: merge(base), arm, pivot: [0, 0.44, 0.02], cup: [0, 0.8, 0.14], wheel: merge([...disc(-1), ...disc(1), cyl(0.03, 0.03, 0.7, 8, C.darkGrey, { rz: Math.PI / 2 })]), axles: [-0.36, 0.38], r: 0.21, back: -1.15, front: 0.2, height: 1.15, radius: 0.5 };
}

const ENGINES = { human: catapult, orc: lobber };
const cache = new Map();
export function siegeModel(faction, owner) {
  const key = `${faction}:${owner}`;
  if (!cache.has(key)) cache.set(key, { ...ENGINES[faction](teamColors(owner)), rock: boulder(0.13) });
  return cache.get(key);
}

export class SiegeFigure {
  constructor(layer, key, u, faction) {
    const m = siegeModel(faction, u.owner);
    this.key = key;
    this.type = u.type;
    this.model = m;
    this.turn = 5;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.body.add(layer.solid(m.base));
    this.arm = layer.solid(m.arm);
    this.arm.position.set(...m.pivot);
    this.body.add(this.arm);
    this.rock = layer.solid(m.rock);
    this.rock.position.set(...m.cup);
    this.arm.add(this.rock);
    this.wheels = m.axles.map((z) => {
      const w = layer.solid(m.wheel);
      w.position.set(0, m.r, z);
      this.root.add(w);
      return w;
    });
    this.since = 9; // seconds since the last throw
    this.lastAttack = 0;
    this.arm.rotation.x = m.back;
    this.yaw = Math.atan2(u.dirX || 0, u.dirY || 1);
  }

  update(u, dt, clock, bits) {
    const m = this.model;
    const fired = u.attackAnim > this.lastAttack + 0.01;
    this.lastAttack = u.attackAnim || 0;
    this.since = fired ? 0 : this.since + dt;
    const t = this.since;
    // Snap forward, rest against the bar, then wind back down.
    const k = t < 0.13 ? t / 0.13 : t < 0.6 ? 1 : Math.max(0, 1 - (t - 0.6) / 1.8);
    this.arm.rotation.x = m.back + (m.front - m.back) * k;
    this.rock.visible = t > 2.5;
    const jolt = t < 0.5 ? Math.sin(t * 28) * (0.5 - t) * 0.16 : 0;
    this.body.rotation.x = jolt + (u.flash > 0 ? -0.04 : 0);
    this.body.position.y = u.moving ? Math.abs(Math.sin(clock * 9)) * 0.014 : 0;
    if (u.moving) for (const w of this.wheels) w.rotation.x += (dt * (u.def?.speed || 1.5)) / m.r;
    if (fired && bits) for (const side of [-1, 1]) bits.puff(this.root.position.x + side * 0.25, 0.12, this.root.position.z, { vx: side * 0.6, vy: 0.2, size: 0.05, size1: 0.13, life: 0.6, color: C.sand });
  }

  dispose() {
    this.root.removeFromParent();
  }
}

/** Pieces a siege engine or flyer falls into: planks, beams and round bricks. */
export function scraps() {
  return [rbox(0.09, 0.09, 0.42, '#ffffff', {}, 0.012), rbox(0.2, 0.05, 0.3, '#ffffff', {}, 0.012), roundBrick(1, '#ffffff'), brick(1, 2, 1, '#ffffff')];
}
export const scrapTint = (i) => [C.reddishBrown, C.brown, C.tan, C.darkGrey][Math.floor(hash(i) * 4)];
