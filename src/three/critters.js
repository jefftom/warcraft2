// Draws the animals of src/critters.js in both 3D styles: a body and a head
// that grazes or looks about, each an instanced mesh. In the toy styles they
// are clockwork, with a key turning in their backs.

import * as THREE from 'three';
import { TILE } from '../config.js';
import { herdOf } from '../critters.js';
import * as low from './geo.js';
import * as toy from './brick/kit.js';

const MAX = 48;

// The same animals out of two boxes of shapes: faceted or moulded.
const SHAPES = {
  standard: {
    ball: (r, color, t) => low.ico(r, 1, color, t),
    block: (w, h, d, color, t) => low.box(w, h, d, color, t),
    rod: (r0, r1, h, color, t) => low.cyl(r0, r1, h, 7, color, t),
    merge: low.merge,
  },
  brick: {
    ball: (r, color, t) => toy.sphere(r, color, t, 18, 12),
    block: (w, h, d, color, t) => toy.rbox(w, h, d, color, t, Math.min(w, h, d) * 0.3),
    rod: (r0, r1, h, color, t) => toy.cyl(r0, r1, h, 16, color, t),
    merge: toy.merge,
  },
};

const both = (make) => [-1, 1].flatMap(make);

/** Each design: { body, head, neck: where the head turns, key: where the key goes in }. All face +Z and stand on y = 0. */
const DESIGNS = {
  sheep({ ball, block, rod }) {
    const wool = '#f3eee2';
    const dark = '#3d352f';
    return {
      body: [
        ball(0.2, wool, { y: 0.31, sz: 1.35, sy: 0.95 }),
        ...[[0.1, 0.4, 0.12], [-0.09, 0.42, 0.02], [0.08, 0.42, -0.12], [-0.12, 0.36, -0.15], [0, 0.35, -0.25], [0.13, 0.32, -0.04], [-0.14, 0.31, 0.13]].map(([x, y, z], i) => ball(0.095 + (i % 3) * 0.012, wool, { x, y, z })),
        ...both((s) => [-0.14, 0.14].map((z) => rod(0.032, 0.028, 0.2, dark, { x: s * 0.095, y: 0.1, z }))),
      ],
      head: [
        block(0.13, 0.15, 0.2, dark, { y: 0.01, z: 0.07, rx: 0.25 }),
        ball(0.085, wool, { y: 0.09, z: 0.0 }),
        ...both((s) => [block(0.1, 0.035, 0.05, dark, { x: s * 0.105, y: 0.05, z: 0.02, rz: s * -0.35 }), ball(0.02, '#ffffff', { x: s * 0.06, y: 0.045, z: 0.13 })]),
      ],
      neck: [0, 0.41, 0.27],
      key: [0, 0.5, -0.1],
      graze: 1,
    };
  },
  penguin({ ball, block, rod }) {
    const coat = '#4a5670';
    const bill = '#f2932b';
    return {
      body: [
        ball(0.17, coat, { y: 0.24, sy: 1.35 }),
        ball(0.15, '#f7f7f2', { y: 0.225, z: 0.055, sy: 1.35 }),
        ...both((s) => [block(0.035, 0.22, 0.1, coat, { x: s * 0.175, y: 0.25, z: 0.0, rz: s * 0.3 }), block(0.085, 0.035, 0.13, bill, { x: s * 0.075, y: 0.018, z: 0.07 })]),
        block(0.07, 0.03, 0.1, coat, { y: 0.06, z: -0.16, rx: 0.5 }),
      ],
      head: [
        ball(0.115, coat, { y: 0.05 }),
        ball(0.09, '#f7f7f2', { y: 0.03, z: 0.05 }),
        rod(0.003, 0.03, 0.1, bill, { y: 0.035, z: 0.15, rx: Math.PI / 2 }),
        ...both((s) => ball(0.017, '#101218', { x: s * 0.052, y: 0.075, z: 0.108 })),
      ],
      neck: [0, 0.45, 0.01],
      key: [0, 0.29, -0.17],
      back: true,
      graze: 0,
    };
  },
  boar({ ball, block, rod }) {
    const hide = '#92806f';
    const bristle = '#4b3a30';
    return {
      body: [
        ball(0.19, hide, { y: 0.29, sz: 1.45, sy: 0.95 }),
        ball(0.17, hide, { y: 0.33, z: 0.15 }),
        ...[0.2, 0.09, -0.02, -0.13, -0.23].map((z, i) => block(0.045, 0.1 - i * 0.008, 0.09, bristle, { y: 0.48 - i * 0.018 - (i === 0 ? 0.01 : 0), z, rx: -0.5 })),
        ...both((s) => [-0.17, 0.16].map((z) => rod(0.042, 0.03, 0.17, bristle, { x: s * 0.1, y: 0.085, z }))),
        rod(0.008, 0.014, 0.13, bristle, { y: 0.33, z: -0.31, rx: -0.9 }),
      ],
      head: [
        block(0.2, 0.18, 0.2, hide, { y: 0, z: 0.05 }),
        block(0.12, 0.11, 0.17, '#a59180', { y: -0.035, z: 0.19 }),
        rod(0.06, 0.06, 0.03, '#c98d7b', { y: -0.03, z: 0.285, rx: Math.PI / 2 }),
        ...both((s) => [rod(0.004, 0.02, 0.12, '#f1e7cd', { x: s * 0.075, y: 0.0, z: 0.23, rz: s * -0.35, rx: 0.25 }), block(0.07, 0.09, 0.03, bristle, { x: s * 0.085, y: 0.115, z: 0.0, rz: s * -0.4 }), ball(0.018, '#14100c', { x: s * 0.085, y: 0.045, z: 0.145 })]),
      ],
      neck: [0, 0.31, 0.31],
      key: [0, 0.52, -0.08],
      graze: 0.6,
    };
  },
};

/** A clockwork key, standing up from its hole. */
const keyShape = ({ rod, merge }) =>
  merge([rod(0.016, 0.016, 0.12, '#d9b23c', { y: 0.06 }), ...both((s) => toy.torus(0.05, 0.016, '#d9b23c', { x: s * 0.055, y: 0.16 }))]);

export class CritterLayer {
  constructor(ctx) {
    this.ctx = ctx;
    this.herd = herdOf(ctx.game);
    this.meshes = null;
    this._m = new THREE.Matrix4();
    this._k = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
  }

  make() {
    const { ctx } = this;
    const brick = ctx.style === 'brick';
    const shapes = SHAPES[brick ? 'brick' : 'standard'];
    this.design = DESIGNS[this.herd.kind](shapes);
    this.material = brick ? toy.plastic(ctx.fog) : ctx.palette.matte;
    const geos = { body: shapes.merge(this.design.body), head: shapes.merge(this.design.head) };
    if (brick) geos.key = keyShape(shapes);
    this.meshes = {};
    for (const [name, geo] of Object.entries(geos)) {
      const mesh = new THREE.InstancedMesh(geo, this.material, MAX);
      mesh.name = `critter ${name}`;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      ctx.scene.add(mesh);
      this.meshes[name] = mesh;
    }
  }

  update(clock) {
    this.herd.update();
    const seen = this.herd.seen();
    const { rig, surfaceAt } = this.ctx;
    const reach = rig.reach * 1.3 + 4;
    let n = 0;
    for (const c of seen) {
      const x = c.x / TILE;
      const z = c.y / TILE;
      if (n >= MAX || Math.abs(x - rig.focus.x) > reach || Math.abs(z - rig.focus.z) > reach) continue;
      if (!this.meshes) this.make();
      this.pose(c, n++, x, surfaceAt(x, z), z, clock);
    }
    for (const mesh of Object.values(this.meshes || {})) {
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  pose(c, i, x, y, z, clock) {
    const { design, meshes, _m, _k, _p, _q, _e, _s } = this;
    const gait = c.moving ? Math.sin(c.steps * 14) : 0;
    const upright = design.back; // penguins waddle from side to side, the others bob back and forth
    const jump = c.hop > 0 ? Math.sin(c.hop * Math.PI) * 0.28 : 0;
    const whirl = c.spin > 0 ? c.spin * c.spin * Math.PI * 6 : 0;
    const up = jump + (c.spin > 0 ? Math.sin(c.spin * Math.PI) * 0.9 : 0) + (c.moving ? Math.abs(gait) * (c.fear > 0 ? 0.09 : 0.03) : 0);
    _e.set(upright ? 0 : gait * 0.07 + whirl, c.dir + (upright ? whirl : 0), upright ? gait * 0.17 : 0, 'YXZ');
    _m.compose(_p.set(x, y + up, z), _q.setFromEuler(_e), _s);
    meshes.body.setMatrixAt(i, _m);

    const t = clock + c.id * 2.3;
    // At rest it grazes for a while, then looks around.
    const down = c.moving || c.fear > 0 ? 0 : design.graze * Math.min(1, Math.max(0, Math.sin(t * 0.55) * 3));
    _e.set(down * (0.95 + Math.sin(t * 5) * 0.08), c.moving ? 0 : (1 - down) * Math.sin(t * 0.8) * 0.6, 0, 'YXZ');
    _k.compose(_p.set(...design.neck), _q.setFromEuler(_e), _s);
    _p.setFromMatrixPosition(_k);
    _k.setPosition(_p.x, _p.y - down * 0.13, _p.z + down * 0.05).premultiply(_m);
    meshes.head.setMatrixAt(i, _k);

    if (!meshes.key) return;
    _e.set(upright ? -Math.PI / 2 : 0, c.steps * -7 - clock * 0.6, 0, 'XYZ');
    _k.compose(_p.set(...design.key), _q.setFromEuler(_e), _s).premultiply(_m);
    meshes.key.setMatrixAt(i, _k);
  }

  dispose() {
    for (const mesh of Object.values(this.meshes || {})) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.dispose();
    }
    if (this.ctx.style === 'brick') this.material?.dispose();
  }
}
