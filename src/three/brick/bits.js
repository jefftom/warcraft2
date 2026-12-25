// Toy-shop smoke and spray: little instanced pieces of plastic that fly, grow
// and pop out of sight. Lumpy white balls stand in for smoke, round studded
// plates for foam, drops and sparks; spells have a few odd pieces of their own.

import * as THREE from 'three';
import { cyl, merge, part, plastic, rbox, roundBrick, sphere } from './kit.js';

/** A curled feather a unit long, lying along X. */
function featherGeometry() {
  const vane = [[-0.3, 0.26, 0.24], [-0.05, 0.3, 0.32], [0.2, 0.24, 0.24]].map(([x, w, d], i) => rbox(w, 0.05, d, '#ffffff', { x, y: 0.12 * (1 - (i - 1) ** 2), rz: (1 - i) * 0.35 }, 0.02));
  return merge([...vane, cyl(0.02, 0.035, 0.3, 5, '#ffffff', { x: -0.52, y: -0.04, rz: 1.2 })]);
}

/** A bone a quarter of a unit long, lying along X. */
function boneGeometry() {
  return merge([cyl(0.028, 0.028, 0.22, 8, '#ffffff', { rz: Math.PI / 2 }), ...[-1, 1].flatMap((k) => [-1, 1].map((j) => sphere(0.045, '#ffffff', { x: k * 0.11, y: j * 0.03 }, 8, 6)))]);
}

const ball = (r, x, y, z) => part(new THREE.IcosahedronGeometry(r, 1), '#ffffff', { x, y, z });

const SHAPES = {
  puff: { max: 220, geometry: () => merge([ball(0.75, 0, 0, 0), ball(0.55, 0.55, 0.12, 0.2), ball(0.5, -0.5, 0.2, 0.15), ball(0.5, 0.05, 0.45, -0.4)]) },
  disc: { max: 700, geometry: () => roundBrick(1, '#ffffff').scale(5, 5, 5) },
  feather: { max: 90, geometry: featherGeometry },
  bone: { max: 60, geometry: boneGeometry },
  dome: { max: 160, geometry: () => sphere(1, '#ffffff', {}, 12, 8) },
  plus: { max: 120, geometry: () => merge([rbox(1, 0.34, 0.24, '#ffffff', {}, 0.05), rbox(0.34, 1, 0.24, '#ffffff', {}, 0.05)]) },
  flame: { max: 200, geometry: () => merge([sphere(0.32, '#ffffff', {}, 10, 7), cyl(0.01, 0.3, 0.75, 10, '#ffffff', { y: 0.42 })]) },
};

const smooth = (k) => 1 - (1 - k) * (1 - k);

export class Bits {
  constructor(ctx) {
    this.ctx = ctx;
    this.mat = plastic(ctx.fog, { key: 'brick-bits', roughness: 0.5, clearcoat: 0.3 });
    this.pools = {};
    for (const [kind, { max, geometry }] of Object.entries(SHAPES)) {
      const mesh = new THREE.InstancedMesh(geometry(), this.mat, max);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, new THREE.Color('#ffffff'));
      mesh.frustumCulled = false;
      mesh.count = 0;
      ctx.scene.add(mesh);
      this.pools[kind] = { mesh, max, live: [] };
    }
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
  }

  /**
   * One piece: { x, y, z, vx, vy, vz, life, size, size1, color, gravity, drag, spin, twirl }.
   * It grows from `size` to `size1` (radius for puffs and domes, width for the
   * others) and shrinks away at the end. `spin` tumbles it, `twirl` turns it
   * upright. Nothing shows under fog.
   */
  emit(kind, b) {
    const pool = this.pools[kind];
    if (this.ctx.fog.levelAt(Math.floor(b.x), Math.floor(b.z)) <= 0.5) return;
    if (pool.live.length >= pool.max) pool.live.shift();
    pool.live.push({ vx: 0, vy: 0, vz: 0, gravity: 0, drag: 0, spin: 0, twirl: 0, turn: Math.random() * 6.28, ...b, age: 0, tint: new THREE.Color(b.color || '#ffffff') });
  }

  puff(x, y, z, b = {}) {
    this.emit('puff', { x, y, z, life: 0.9, size: 0.06, size1: 0.16, drag: 1.6, color: '#f2efe8', ...b });
  }

  /** Foam on the water: a pale round plate that spreads and sinks. */
  foam(x, y, z, vx, vz, size) {
    this.emit('disc', { x, y: y - 0.055, z, vx, vz, life: 1.1, size, size1: size * 1.25, drag: 1.2, color: Math.random() < 0.6 ? '#dff1f6' : '#8cc7e6' });
  }

  /** A gun going off toward (dx, dz). */
  muzzle(x, y, z, dx, dz, k = 1) {
    const near = (r) => (Math.random() - 0.5) * r;
    this.ctx.particles.glow.emit({ x: x + dx * 0.1, y, z: z + dz * 0.1, life: 0.14, size: 0.6 * k, size1: 0.2, color: [1, 0.55, 0.12, 0.9], color1: [1, 0.25, 0.03, 0] });
    for (let i = 0; i < 4; i++) {
      const v = 0.5 + i * 0.55;
      this.puff(x + dx * 0.06, y, z + dz * 0.06, { vx: dx * v + near(0.3), vy: 0.25 + Math.random() * 0.3, vz: dz * v + near(0.3), size: 0.05 * k, size1: (0.15 - i * 0.02) * k, life: 0.6 + Math.random() * 0.5 });
    }
  }

  update(dt) {
    const { _m: m, _q: q, _e: e, _p: p, _s: s } = this;
    for (const { mesh, live } of Object.values(this.pools)) {
      let n = 0;
      for (const b of live) {
        b.age += dt;
        if (b.age >= b.life) continue;
        const slow = Math.max(0, 1 - b.drag * dt);
        b.vx *= slow;
        b.vz *= slow;
        b.vy = b.vy * slow - b.gravity * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        const k = b.age / b.life;
        const size = (b.size + ((b.size1 ?? b.size) - b.size) * smooth(k)) * Math.min(1, (1 - k) / 0.35);
        q.setFromEuler(e.set(b.spin * b.age, b.turn + b.twirl * b.age, b.spin * 0.7 * b.age));
        mesh.setMatrixAt(n, m.compose(p.set(b.x, b.y, b.z), q, s.setScalar(Math.max(0.001, size))));
        mesh.setColorAt(n, b.tint);
        live[n++] = b;
      }
      live.length = n;
      mesh.count = n;
      if (!n) continue;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose() {
    for (const { mesh } of Object.values(this.pools)) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.mat.dispose();
  }
}
