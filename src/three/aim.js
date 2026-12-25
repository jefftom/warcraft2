// The violet circle a spell will cover, laid over the ground under the mouse
// while its caster waits for a target. Both 3D styles use it.

import * as THREE from 'three';
import { TILE } from '../config.js';

const COLOR = 0xc79bff;
const SPOKES = 64;
// How strong the light is from the middle to the rim, and how far in from the
// rim (in tiles) each line of points lies; the first ones by share of the radius.
const FILL = [[0, 0.13], [0.35, 0.16], [0.7, 0.2]];
const RIM = [[0.22, 0.25], [0.09, 0.34], [0.07, 1], [0.0, 1], [-0.02, 0]];
const RINGS = FILL.length + RIM.length;

export class AimCircle {
  constructor(ctx) {
    this.ctx = ctx;
    this.mesh = null;
    this.at = '';
  }

  make() {
    const n = SPOKES + 1;
    const color = new Float32Array(RINGS * n * 4);
    const { r, g, b } = new THREE.Color(COLOR);
    [...FILL, ...RIM].forEach(([, a], i) => {
      for (let j = 0; j < n; j++) color.set([r, g, b, a], (i * n + j) * 4);
    });
    const index = [];
    for (let i = 0; i + 1 < RINGS; i++) {
      for (let j = 0; j < SPOKES; j++) {
        const k = i * n + j;
        index.push(k, k + n + 1, k + n, k, k + 1, k + n + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RINGS * n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(color, 4));
    geo.setIndex(index);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.name = 'aim';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    this.ctx.scene.add(this.mesh);
  }

  /** Ground level at a point, taking the higher side of a step. */
  ground(x, z) {
    const { surfaceAt } = this.ctx;
    return Math.max(surfaceAt(x, z), surfaceAt(x + 0.2, z), surfaceAt(x - 0.2, z), surfaceAt(x, z + 0.2), surfaceAt(x, z - 0.2)) + 0.08;
  }

  /** @param {{x: number, y: number, radius: number} | null} aim in game pixels */
  update(aim, clock) {
    if (this.mesh) this.mesh.visible = !!aim;
    if (!aim) return;
    if (!this.mesh) this.make();
    this.mesh.material.opacity = 0.88 + 0.12 * Math.sin(clock * 5);
    const cx = aim.x / TILE;
    const cz = aim.y / TILE;
    const size = aim.radius / TILE;
    const at = `${cx.toFixed(3)},${cz.toFixed(3)},${size}`;
    if (at === this.at) return;
    this.at = at;
    const pos = this.mesh.geometry.attributes.position;
    let k = 0;
    for (let i = 0; i < RINGS; i++) {
      const r = i < FILL.length ? size * FILL[i][0] : Math.max(size * 0.7, size - RIM[i - FILL.length][0]);
      for (let j = 0; j <= SPOKES; j++) {
        const a = (j / SPOKES) * Math.PI * 2;
        const x = cx + Math.cos(a) * r;
        const z = cz + Math.sin(a) * r;
        pos.setXYZ(k++, x, this.ground(x, z), z);
      }
    }
    pos.needsUpdate = true;
  }

  dispose() {
    if (!this.mesh) return;
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh = null;
  }
}
