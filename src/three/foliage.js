// Trees, stumps, rocks and ground clutter, all instanced.
//
// Each tree tile gets one tree (a pine or a broadleaf), jittered, scaled,
// turned and tinted per instance; neighbouring canopies overlap into a solid
// forest wall from above. Trees sway in the wind in the vertex shader. When a
// tree is felled it topples over, sinks into the ground and leaves a stump.
// Rocks that are blown up tumble off in bits. When land floods, whatever grew
// or lay on it goes under.
//
// Everything is cut into blocks of tiles, so that only the ones in sight are drawn.

import * as THREE from 'three';
import { T } from '../config.js';
import { cone, cyl, ico, dodeca, box, merge, hash } from './geo.js';
import { SWATCH } from './palette.js';
import { WATER_LEVEL } from './water.js';

const SWAY = `
#ifdef USE_INSTANCING
  float swayPh = uTime * 1.5 + instanceMatrix[3][0] * 0.71 + instanceMatrix[3][2] * 0.53;
  float swayK = max( 0.0, position.y - 0.25 ) * 0.035;
  transformed.x += sin( swayPh ) * swayK;
  transformed.z += cos( swayPh * 0.8 ) * swayK * 0.6;
#endif`;

function pineGeometry() {
  return merge([
    cyl(0.07, 0.11, 0.55, 6, SWATCH.bark, { y: 0.27 }),
    cone(0.58, 0.85, 7, SWATCH.pineDark, { y: 0.78 }),
    cone(0.47, 0.75, 7, SWATCH.pine, { y: 1.18, ry: 0.4 }),
    cone(0.33, 0.62, 7, '#2f6634', { y: 1.55, ry: 0.9 }),
    cone(0.17, 0.4, 6, '#3b7a3e', { y: 1.86 }),
  ]);
}

function broadleafGeometry() {
  return merge([
    cyl(0.08, 0.13, 0.7, 6, SWATCH.bark, { y: 0.35 }),
    cyl(0.04, 0.05, 0.35, 5, SWATCH.bark, { x: 0.12, y: 0.68, rz: -0.6 }),
    ico(0.5, 0, SWATCH.leafDark, { y: 0.98, sy: 0.85 }),
    ico(0.38, 0, SWATCH.leaf, { x: -0.22, y: 1.18, z: 0.1, ry: 0.5 }),
    ico(0.36, 0, '#4a8a32', { x: 0.2, y: 1.22, z: -0.12, ry: 1.1 }),
    ico(0.28, 0, '#5c9e3c', { x: 0.02, y: 1.42, z: 0.05, ry: 2.0 }),
  ]);
}

function stumpGeometry() {
  return merge([
    cyl(0.13, 0.16, 0.16, 7, SWATCH.bark, { y: 0.08 }),
    cyl(0.12, 0.12, 0.012, 7, '#c49a62', { y: 0.165 }),
    box(0.06, 0.05, 0.22, SWATCH.bark, { x: 0.12, y: 0.03, ry: 0.6 }),
  ]);
}

function tuftGeometry() {
  return merge([
    cone(0.03, 0.22, 3, '#5f9a3a', { y: 0.11, rz: 0.25 }),
    cone(0.03, 0.26, 3, '#4f8a30', { x: 0.04, y: 0.13, rz: -0.2 }),
    cone(0.025, 0.18, 3, '#6fae46', { x: -0.04, z: 0.03, y: 0.09, rx: 0.3 }),
  ]);
}

function flowerGeometry() {
  return merge([cyl(0.008, 0.008, 0.14, 3, '#4f8a30', { y: 0.07 }), ico(0.035, 0, '#ffffff', { y: 0.15 })]);
}

const BLOCK = 16; // tiles

const FLOWER_COLORS = ['#f2e36b', '#f4f4f0', '#e88fb4', '#b98ae8', '#ef8a4a'];

export class FoliageLayer {
  /** @param {import('./index.js').LayerContext} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    const { map } = ctx.game;
    this.map = map;
    this.group = new THREE.Group();
    ctx.scene.add(this.group);

    this.treeMat = ctx.fog.patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }), {
      key: 'tree-sway',
      beginVertex: SWAY,
    });
    this.geos = [];
    const geo = (g) => {
      this.geos.push(g);
      return g;
    };
    this.pineGeo = geo(pineGeometry());
    this.leafGeo = geo(broadleafGeometry());

    // Trees.
    const pines = [];
    const leaves = [];
    let maxTrees = 0;
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        const t = map.get(x, y);
        if (t === T.TREE || t === T.STUMP) maxTrees++;
        if (t !== T.TREE) continue;
        const k = y * map.w + x;
        // Pines dominate the dark woods; broadleaf trees gather in clumps.
        const clump = hash(Math.floor(x / 4) * 131 + Math.floor(y / 4) * 977);
        (hash(k * 3 + 1) < 0.35 + clump * 0.4 ? pines : leaves).push(k);
      }
    }
    this.trees = new Map();
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const sc = new THREE.Vector3();
    const pos = new THREE.Vector3();
    const col = new THREE.Color();
    const makeTrees = (list, g) => {
      this.blocks(list, (k) => k, g, this.treeMat, (k, i, mesh) => {
        const x = k % map.w;
        const y = (k / map.w) | 0;
        pos.set(x + 0.5 + (hash(k * 5) - 0.5) * 0.3, 0, y + 0.5 + (hash(k * 7) - 0.5) * 0.3);
        pos.y = ctx.heightAt(pos.x, pos.z) - 0.02;
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(k * 11) * Math.PI * 2);
        const s = 0.82 + hash(k * 13) * 0.4;
        sc.set(s * (0.92 + hash(k * 17) * 0.16), s * (0.9 + hash(k * 19) * 0.25), s);
        m.compose(pos, q, sc);
        mesh.setMatrixAt(i, m);
        const tint = 0.82 + hash(k * 23) * 0.32;
        col.setRGB(tint * (0.95 + hash(k * 29) * 0.1), tint, tint * (0.9 + hash(k * 31) * 0.1));
        mesh.setColorAt(i, col);
        this.trees.set(k, { mesh, index: i, matrix: m.clone(), x: pos.x, y: pos.y, z: pos.z, scale: sc.clone(), quat: q.clone() });
      }, { castShadow: true });
    };
    makeTrees(pines, this.pineGeo);
    makeTrees(leaves, this.leafGeo);

    // Stumps: room for every tree on the map to become one.
    this.stumps = new THREE.InstancedMesh(geo(stumpGeometry()), ctx.palette.matte, Math.max(1, maxTrees));
    this.stumps.count = 0;
    this.stumps.castShadow = true;
    this.stumps.receiveShadow = true;
    this.group.add(this.stumps);
    for (let i = 0; i < map.tiles.length; i++) if (map.tiles[i] === T.STUMP) this.addStump(i % map.w, (i / map.w) | 0);

    this.lying = new Map(); // tile -> instances to hide or move when it floods
    this.rocks = new Map(); // tile -> its boulders
    this.buildRocks(geo);
    this.buildClutter(geo);
    this.falling = [];
    this.tumbling = [];
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._s = new THREE.Vector3();
  }

  /**
   * Instances of one geometry, a mesh for every block of the map that has any.
   * @param {(item) => number} tileOf the tile an item stands on
   * @param {(item, index: number, mesh: THREE.InstancedMesh) => void} place sets the matrix and colour
   */
  blocks(items, tileOf, geometry, material, place, { castShadow = false } = {}) {
    const { w } = this.map;
    const cells = new Map();
    for (const item of items) {
      const k = tileOf(item);
      const cell = Math.floor(k / w / BLOCK) * 1000 + Math.floor((k % w) / BLOCK);
      if (!cells.has(cell)) cells.set(cell, []);
      cells.get(cell).push(item);
    }
    for (const list of cells.values()) {
      const mesh = new THREE.InstancedMesh(geometry, material, list.length);
      list.forEach((item, i) => place(item, i, mesh));
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
  }

  addStump(x, y) {
    const k = y * this.map.w + x;
    const tree = this.trees.get(k);
    const px = tree ? tree.x : x + 0.5;
    const pz = tree ? tree.z : y + 0.5;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(px, this.ctx.heightAt(px, pz) - 0.02, pz),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(k * 41) * 6.28),
      new THREE.Vector3(1, 1, 1).multiplyScalar(tree ? tree.scale.x : 1),
    );
    if (this.stumps.count >= this.stumps.instanceMatrix.count) return;
    this.stumps.setMatrixAt(this.stumps.count++, m);
    this.stumps.instanceMatrix.needsUpdate = true;
    this.stumps.computeBoundingSphere();
  }

  buildRocks(geo) {
    const { map, ctx } = this;
    const list = [];
    for (let i = 0; i < map.tiles.length; i++) if (map.tiles[i] === T.ROCK) list.push(i);
    const boulder = geo(dodeca(0.5, SWATCH.rock, { sy: 0.7 }));
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const col = new THREE.Color();
    const boulders = list.flatMap((k) => (hash(k * 3) > 0.5 ? [[k, 0], [k, 1], [k, 2]] : [[k, 0], [k, 1]]));
    this.blocks(boulders, ([k]) => k, boulder, ctx.palette.matte, ([k, j], n, mesh) => {
      const s = j === 0 ? 0.75 + hash(k * 5) * 0.35 : 0.3 + hash(k * 7 + j) * 0.3;
      const px = (k % map.w) + 0.5 + (j === 0 ? 0 : (hash(k * 11 + j) - 0.5) * 0.7);
      const pz = ((k / map.w) | 0) + 0.5 + (j === 0 ? 0 : (hash(k * 13 + j) - 0.5) * 0.7);
      e.set(hash(k * 17 + j) * 0.6, hash(k * 19 + j) * 6.28, hash(k * 23 + j) * 0.4);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(px, ctx.heightAt(px, pz) + s * 0.12, pz), q, new THREE.Vector3(s, s * (0.8 + hash(k + j) * 0.4), s));
      mesh.setMatrixAt(n, m);
      const g = 0.8 + hash(k * 29 + j) * 0.35;
      mesh.setColorAt(n, col.setRGB(g, g * 0.98, g * 0.94));
      this.note(k, mesh, n, px, pz, s * 0.12);
      if (!this.rocks.has(k)) this.rocks.set(k, []);
      this.rocks.get(k).push({ mesh, index: n });
    }, { castShadow: true });
  }

  note(tile, mesh, index, x, z, lift) {
    if (!this.lying.has(tile)) this.lying.set(tile, []);
    this.lying.get(tile).push({ mesh, index, x, z, lift });
  }

  // Sparse grass tufts, flowers and pebbles, fixed per tile. None below the tideline.
  buildClutter(geo) {
    const { map, ctx } = this;
    const tufts = [];
    const flowers = [];
    const pebbles = [];
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        const t = map.get(x, y);
        const k = y * map.w + x;
        if (t === T.GRASS) {
          if (hash(k * 37) < 0.55) tufts.push([x + 0.15 + hash(k * 41) * 0.7, y + 0.15 + hash(k * 43) * 0.7, k]);
          if (hash(k * 47) < 0.12) flowers.push([x + 0.2 + hash(k * 53) * 0.6, y + 0.2 + hash(k * 59) * 0.6, k]);
        } else if (t === T.DIRT && hash(k * 61) < 0.4) {
          pebbles.push([x + 0.2 + hash(k * 67) * 0.6, y + 0.2 + hash(k * 71) * 0.6, k]);
        } else if (t === T.TREE && hash(k * 73) < 0.18) {
          flowers.push([x + 0.1 + hash(k * 79) * 0.8, y + 0.85, k]);
        }
      }
    }
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const col = new THREE.Color();
    const place = (all, g, scaleFn, colorFn) => {
      const list = all.filter(([px, pz]) => ctx.heightAt(px, pz) > WATER_LEVEL + 0.1);
      this.blocks(list, ([, , k]) => k, g, this.treeMat, ([px, pz, k], i, mesh) => {
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(k * 83) * 6.28);
        const sc = scaleFn(k);
        s.set(sc, sc, sc);
        m.compose(new THREE.Vector3(px, ctx.heightAt(px, pz) - 0.01, pz), q, s);
        mesh.setMatrixAt(i, m);
        if (colorFn) mesh.setColorAt(i, colorFn(k, col));
        this.note(k, mesh, i, px, pz, -0.01);
      });
    };
    place(tufts, geo(tuftGeometry()), (k) => 0.8 + hash(k * 89) * 0.7);
    place(
      flowers,
      geo(flowerGeometry()),
      (k) => 0.8 + hash(k * 97) * 0.5,
      (k, c) => c.set(FLOWER_COLORS[Math.floor(hash(k * 101) * FLOWER_COLORS.length)]),
    );
    place(
      pebbles,
      geo(dodeca(0.06, SWATCH.rock, { sy: 0.6 })),
      (k) => 0.6 + hash(k * 103) * 0.9,
      (k, c) => c.setRGB(0.85 + hash(k) * 0.2, 0.82 + hash(k) * 0.2, 0.75 + hash(k) * 0.2),
    );
  }

  /** The boulders on a tile hop, roll outwards and are gone, in a puff of grit. */
  shatter(k, x, y) {
    const { heightAt, particles } = this.ctx;
    for (const { mesh, index } of this.rocks.get(k)) {
      const r = { mesh, index, t: 0, p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(), v: new THREE.Vector3(), w: new THREE.Vector3() };
      mesh.getMatrixAt(index, this._m);
      this._m.decompose(r.p, r.q, r.s);
      const a = hash(k * 109 + index) * Math.PI * 2;
      const v = 0.5 + hash(k * 113 + index) * 1.1;
      r.v.set(Math.cos(a) * v, 2.2 + hash(k * 127 + index) * 1.8, Math.sin(a) * v);
      r.w.set(Math.sin(a), 0, -Math.cos(a));
      r.ground = r.p.y;
      this.tumbling.push(r);
    }
    this.rocks.delete(k);
    this.lying.delete(k);
    if (!particles || this.ctx.fog.levelAt(x, y) <= 0.5) return;
    for (let i = 0; i < 9; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 0.4 + Math.random() * 0.9;
      const px = x + 0.5 + Math.cos(a) * 0.25;
      const pz = y + 0.5 + Math.sin(a) * 0.25;
      particles.smoke.emit({ x: px, y: heightAt(px, pz) + 0.2, z: pz, vx: Math.cos(a) * v, vy: 0.3 + Math.random() * 0.5, vz: Math.sin(a) * v, life: 0.9 + Math.random() * 0.6, size: 0.4, size1: 1, color: [0.66, 0.62, 0.55, 0.6], color1: [0.72, 0.68, 0.6, 0], drag: 1.8 });
      particles.smoke.emit({ x: px, y: heightAt(px, pz) + 0.3, z: pz, vx: Math.cos(a) * v * 2, vy: 1.8 + Math.random() * 2, vz: Math.sin(a) * v * 2, life: 0.6 + Math.random() * 0.3, size: 0.13, size1: 0.1, color: [0.5, 0.48, 0.44, 1], color1: [0.5, 0.48, 0.44, 0], gravity: 8 });
    }
  }

  onTileChanged(x, y, tile) {
    const k = y * this.map.w + x;
    if (tile !== T.ROCK && tile !== T.WATER && this.rocks.has(k)) this.shatter(k, x, y);
    const tree = this.trees.get(k);
    if (!tree || tile === T.TREE) return;
    this.trees.delete(k);
    // Topple away from the camera's left, with a little variety.
    const a = hash(k * 107) * Math.PI * 2;
    this.falling.push({ tree, t: 0, axis: new THREE.Vector3(Math.cos(a), 0, Math.sin(a)) });
    if (tile !== T.WATER) this.addStump(x, y);
  }

  /** Clears tiles that went under water and lowers what lies on the new shore. */
  onFlood(tiles) {
    const { map } = this;
    const { terrain } = this.ctx.layers;
    const near = new Set();
    for (const i of tiles) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) if (map.inBounds((i % map.w) + dx, ((i / map.w) | 0) + dy)) near.add(i + dy * map.w + dx);
      }
    }
    const m = new THREE.Matrix4();
    const touched = new Set();
    const settle = (mesh, index, x, z, lift, drowned) => {
      const y = terrain.settledAt(x, z);
      mesh.getMatrixAt(index, m);
      if (drowned || y < WATER_LEVEL + 0.05) m.scale(new THREE.Vector3(0, 0, 0));
      m.elements[13] = y + lift;
      mesh.setMatrixAt(index, m);
      touched.add(mesh);
    };
    for (const i of near) {
      const drowned = map.tiles[i] === T.WATER;
      for (const o of this.lying.get(i) || []) settle(o.mesh, o.index, o.x, o.z, o.lift, drowned);
      const tree = this.trees.get(i);
      if (tree) {
        tree.y = terrain.settledAt(tree.x, tree.z) - 0.02;
        tree.matrix.elements[13] = tree.y;
        tree.mesh.setMatrixAt(tree.index, tree.matrix);
        touched.add(tree.mesh);
      }
    }
    for (let j = 0; j < this.stumps.count; j++) {
      this.stumps.getMatrixAt(j, m);
      const x = m.elements[12];
      const z = m.elements[14];
      if (near.has((z | 0) * map.w + (x | 0))) settle(this.stumps, j, x, z, -0.02, false);
    }
    for (const mesh of touched) mesh.instanceMatrix.needsUpdate = true;
  }

  tumble(dt) {
    const m = this._m;
    for (const r of this.tumbling) {
      r.t += dt;
      r.v.y -= 9 * dt;
      r.p.addScaledVector(r.v, dt);
      if (r.p.y < r.ground) {
        r.p.y = r.ground;
        r.v.y *= -0.3;
      }
      r.q.premultiply(this._q.setFromAxisAngle(r.w, dt * 6));
      const s = Math.max(0, 1 - Math.max(0, r.t - 0.25) / 0.45);
      r.mesh.setMatrixAt(r.index, m.compose(r.p, r.q, this._s.copy(r.s).multiplyScalar(s)));
      r.mesh.instanceMatrix.needsUpdate = true;
      r.done = s <= 0;
    }
    this.tumbling = this.tumbling.filter((r) => !r.done);
  }

  update(frame, clock) {
    const dt = Math.min(0.1, frame.dt || 0);
    if (this.tumbling.length) this.tumble(dt);
    if (!this.falling.length) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const p = new THREE.Vector3();
    for (const f of this.falling) {
      f.t += dt;
      const { tree } = f;
      // Ease into the fall, then sink and shrink away.
      const fall = Math.min(1, (f.t / 0.9) ** 2);
      const sink = Math.max(0, (f.t - 1.0) / 0.8);
      q.setFromAxisAngle(f.axis, fall * 1.45).multiply(tree.quat);
      p.set(tree.x, tree.y - sink * 0.6, tree.z);
      const s = Math.max(0.001, 1 - sink);
      m.compose(p, q, tree.scale.clone().multiplyScalar(s));
      tree.mesh.setMatrixAt(tree.index, m);
      tree.mesh.instanceMatrix.needsUpdate = true;
      if (sink >= 1) {
        m.makeScale(0, 0, 0);
        tree.mesh.setMatrixAt(tree.index, m);
        f.done = true;
      }
    }
    this.falling = this.falling.filter((f) => !f.done);
    void clock;
  }

  dispose() {
    this.group.removeFromParent();
    for (const g of this.geos) g.dispose();
    this.treeMat.dispose();
    this.group.traverse((o) => o.isInstancedMesh && o.dispose());
  }
}
