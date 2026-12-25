// Effects for the brick style. Toys don't bleed: beaten figures topple over,
// buildings burst into loose bricks that rain down and lie about, and shells
// scatter small round plates and studs. Ships list and go down shedding bricks,
// flyers drop and burst, siege engines fall to bits; how powder kegs end is in
// powder.js. The heroes' powers are built from plates, bars and studs too; the
// spellcasters' are in spells.js, the elves' shots and songs in elf-spells.js.

import * as THREE from 'three';
import { PLAYER, T, TILE, UNITS } from '../../../src/config.js';
import { EffectsLayer, seeded } from '../../../src/three/effects.js';
import { teamColors } from '../../../src/three/palette.js';
import { SHARDS } from './bedroom-mine.js';
import { BRICK, BRICK_COLORS, brick, cyl, merge, part, plastic, rbox, roundBrick, sphere, stud, torus } from './kit.js';
import { boneHeap } from './magic.js';
import { elfBright, elfBursts, elfDull, elfSpells, sigh } from './elf-spells.js';
import { ELF } from './elf-town-kit.js';
import { kegBurst, kegSpill } from './powder.js';
import { boulder, scrapTint, scraps } from './siege.js';
import { duckPuff, frenzy, lightfall, mend, mire, unearth } from './spells.js';

const LOOSE = [
  [2, 2, 3],
  [1, 2, 3],
  [2, 3, 1],
];

/** A toy hatchet: a round bar with a clipped-on blade (haft along Y, bit toward +Z). */
function hatchetGeometry() {
  const outline = new THREE.Shape([[-0.03, 0.04], [0.12, 0.11], [0.15, 0], [0.12, -0.11], [-0.03, -0.04]].map(([x, y]) => new THREE.Vector2(x, y)));
  const blade = new THREE.ExtrudeGeometry(outline, { depth: 0.024, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1 });
  blade.translate(0, 0, -0.012);
  return merge([
    cyl(0.024, 0.024, 0.42, 10, BRICK_COLORS.reddishBrown, { y: -0.08 }),
    part(blade, BRICK_COLORS.steel, { y: 0.09, ry: -Math.PI / 2 }),
    rbox(0.06, 0.1, 0.07, BRICK_COLORS.darkGrey, { y: 0.09 }, 0.01),
  ]);
}

/** A round black ball piece with a stud on top. */
function shellGeometry() {
  return merge([sphere(0.165, BRICK_COLORS.black, {}, 20, 14), stud(BRICK_COLORS.black, 0, 0.155, 0, 12), cyl(0.172, 0.172, 0.02, 20, BRICK_COLORS.darkGrey)]);
}

// Long shots fly along +Z.
function spearGeometry() {
  return merge([
    cyl(0.02, 0.02, 0.78, 8, BRICK_COLORS.tan, { rx: Math.PI / 2 }),
    cyl(0.003, 0.05, 0.16, 8, BRICK_COLORS.steel, { z: 0.46, rx: Math.PI / 2 }),
    cyl(0.034, 0.034, 0.05, 8, BRICK_COLORS.darkRed, { z: 0.35, rx: Math.PI / 2 }),
    ...[0, Math.PI / 2].map((rz) => rbox(0.15, 0.012, 0.13, BRICK_COLORS.white, { z: -0.32, rz }, 0.004)),
  ]);
}

/** A ball of drake fire: flame pieces swept back. */
function fireGeometry() {
  const tongue = (x, y, len, r, color) => cyl(0.004, r, len, 8, color, { x, y, z: -len / 2 - 0.02, rx: -Math.PI / 2 });
  return merge([
    sphere(0.13, '#ffd23c', { z: 0.03 }, 12, 9),
    sphere(0.155, '#ff7a1a', { z: -0.03, sz: 0.8 }, 12, 9),
    tongue(0, 0.02, 0.55, 0.11, '#ff5a10'),
    tongue(0.08, 0.05, 0.36, 0.07, '#ffa726'),
    tongue(-0.08, 0.04, 0.4, 0.07, '#ffa726'),
    tongue(0.02, -0.07, 0.34, 0.07, '#ff5a10'),
  ]);
}

const roundShot = (r, x, y, z) => merge([sphere(r, BRICK_COLORS.black, { x, y, z }, 14, 10), torus(r * 1.01, r * 0.09, BRICK_COLORS.darkGrey, { x, y, z, rx: Math.PI / 2 }), stud(BRICK_COLORS.black, x, y + r * 0.9, z, 8)]);

const tracerGeometry = () => merge([rbox(0.045, 0.045, 0.5, '#ffd23c', { z: -0.1 }, 0.015), sphere(0.045, '#fff3c0', { z: 0.16 }, 8, 6)]);

/** A crackling knot of blue bars. */
function stormGeometry() {
  const geos = [sphere(0.085, '#d8f6ff', {}, 10, 8)];
  for (let i = 0; i < 7; i++) geos.push(rbox(0.036, 0.036, 0.3 - (i % 3) * 0.05, i % 2 ? '#4fc3ff' : '#8fe3ff', { rx: i * 1.1, ry: i * 2.3, z: -(i % 3) * 0.05 }, 0.008));
  return merge(geos);
}

/** What casters throw: a hot little star with three beads chasing it. */
function moteGeometry(core, mid, tail) {
  const ray = (rx, ry, rz) => rbox(0.024, 0.32, 0.024, mid, { rx, ry, rz }, 0.006);
  return merge([sphere(0.082, core, {}, 12, 9), ray(0, 0, 0), ray(0, 0, Math.PI / 2), ray(0, 0, Math.PI / 4), ray(0, 0, -Math.PI / 4), ...[[-0.15, 0.058], [-0.26, 0.042], [-0.35, 0.028]].map(([z, r], i) => sphere(r, i ? tail : mid, { z, y: (i % 2) * 0.02 }, 8, 6))]);
}

// The shots drawn as if they were lit from inside.
const BRIGHT = {
  spark: () => moteGeometry('#ffe08a', '#ffae24', '#ff7a12'),
  hex: () => moteGeometry('#d2ff7a', '#6be02a', '#2f9a1c'),
  fire: fireGeometry,
  shot: tracerGeometry,
  storm: stormGeometry,
  ...elfBright,
};
const DULL = {
  axe: hatchetGeometry,
  shell: shellGeometry,
  rock: () => boulder(0.17),
  spear: spearGeometry,
  ball: () => roundShot(0.1, 0, 0, 0),
  torpedo: torpedoGeometry,
  spitfish: spitfishGeometry,
  broadside: () => merge([roundShot(0.11, 0, 0.02, 0.1), roundShot(0.11, 0.17, -0.03, -0.12), roundShot(0.11, -0.16, 0, -0.18)]),
  ...elfDull,
};

/** A torpedo of round bricks: brass, a red nose with a stud on it, fins and a yellow screw. */
function torpedoGeometry() {
  const brass = '#dba637';
  const along = { rx: Math.PI / 2 };
  return merge([
    cyl(0.078, 0.078, 0.28, 14, brass, along),
    cyl(0.084, 0.084, 0.03, 14, BRICK_COLORS.darkGrey, { z: 0.07, ...along }),
    sphere(0.078, '#cf2f1f', { z: 0.14, sz: 1.2 }, 14, 9),
    stud(BRICK_COLORS.yellow, 0, 0.07, -0.03, 8).scale(0.7, 1, 0.7),
    cyl(0.03, 0.076, 0.16, 12, '#a8752a', { z: -0.215, rx: -Math.PI / 2 }),
    ...[0, Math.PI / 2].map((rz) => rbox(0.21, 0.016, 0.09, '#cf2f1f', { z: -0.23, rz }, 0.005)),
    rbox(0.13, 0.04, 0.018, BRICK_COLORS.yellow, { z: -0.31, rz: 0.6 }, 0.006),
  ]);
}

/** The angler spits one of its small relations: round, green and all spikes. */
function spitfishGeometry() {
  const geos = [sphere(0.118, '#a5c33a', { sz: 1.12 }, 16, 11), sphere(0.104, '#f0e6a8', { y: -0.024, z: 0.028 }, 14, 9), rbox(0.11, 0.02, 0.03, '#4a1512', { y: -0.02, z: 0.128 }, 0.006), part(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 3), BRICK_COLORS.orange, { z: -0.17, rz: Math.PI / 2, ry: 0 })];
  for (const s of [1, -1]) geos.push(sphere(0.037, '#ffffff', { x: 0.06 * s, y: 0.062, z: 0.09 }, 10, 7), sphere(0.017, BRICK_COLORS.black, { x: 0.063 * s, y: 0.068, z: 0.12 }, 6, 5), rbox(0.07, 0.018, 0.03, '#6f7a1c', { x: 0.055 * s, y: 0.105, z: 0.095, rz: 0.45 * s }, 0.005), rbox(0.12, 0.02, 0.08, BRICK_COLORS.orange, { x: 0.15 * s, z: -0.03, rz: 0.25 * s, ry: 0.4 * s }, 0.008));
  for (let i = 0; i < 11; i++) {
    const h = 1 - (i + 0.5) / 11;
    const r = Math.sqrt(1 - h * h);
    geos.push(cyl(0.002, 0.018, 0.09, 6, '#6f7a1c', { y: 0.13 }).rotateX(Math.acos(h)).rotateY(i * 2.4).translate(0, 0, -0.02 * r));
  }
  return merge(geos);
}

const SCRAP_COLORS = [BRICK_COLORS.orange, BRICK_COLORS.yellow, BRICK_COLORS.reddishBrown, BRICK_COLORS.darkTan, BRICK_COLORS.darkGrey, BRICK_COLORS.green];

// What each spell looks like: (layer, effect, x, z) => record.
const SPELLS = { mend, duck: duckPuff, lightfall, frenzy, bones: unearth, mire, ...elfSpells };

/** The way something was facing when it was beaten, or a repeatable guess. */
const headingOf = (e) => (e.dirX || e.dirY ? Math.atan2(e.dirX, e.dirY) : (((e.x * 13 + e.y * 7) % 100) / 100) * Math.PI * 2);

export class BrickEffectsLayer extends EffectsLayer {
  constructor(ctx) {
    super(ctx);
    this._e = new THREE.Euler();
    // White bricks; each instance brings its own colour.
    this.looseMat = this.own(plastic(ctx.fog, { key: 'brick-loose' }));
    this.looseGeos = LOOSE.map(([w, d, p]) => this.own(brick(w, d, p, '#ffffff').translate(0, (-p * BRICK) / 6, 0)));
  }

  /** Plastic that shines by itself, in its own colours. */
  get brightMat() {
    return (this.brightPlastic ??= this.own(this.ctx.fog.patch(new THREE.MeshBasicMaterial({ vertexColors: true }), { key: 'brick-bright' })));
  }

  shotModel(kind) {
    this.toyMat ??= this.own(plastic(this.ctx.fog, { key: 'brick-shots' }));
    if (BRIGHT[kind]) return [BRIGHT[kind](), this.brightMat];
    if (DULL[kind]) return [DULL[kind](), this.toyMat];
    return super.shotModel(kind);
  }

  /** The wake of something swimming just under the surface: white round plates. */
  bubbles(x, y, z) {
    if (Math.random() < 0.45) return;
    const near = (r) => (Math.random() - 0.5) * r;
    const big = Math.random() < 0.5;
    this.ctx.bits.emit('disc', { x: x + near(0.16), y: y + 0.02, z: z + near(0.16), vx: near(0.3), vz: near(0.3), vy: big ? 0 : 0.3, life: big ? 0.9 : 0.45, size: big ? 0.08 : 0.06, size1: big ? 0.17 : 0.04, color: big ? '#cfeef8' : '#ffffff' });
  }

  // The diorama's bloom bleaches fire, so start from a deeper orange.
  blast(wx, wz, size) {
    super.blast(wx, wz, size, [1, 0.3, 0.03, 0.85], [0.6, 0.05, 0, 0]);
  }

  blastBits(n, e) {
    this.scrapGeos ??= [roundBrick(1, '#ffffff'), brick(1, 1, 1, '#ffffff'), brick(1, 1, 3, '#ffffff'), brick(1, 2, 1, '#ffffff')].map(this.own);
    const rnd = seeded(Math.floor(e.x + e.y * 3));
    const loose = this.looseBricks(n, this.scrapGeos);
    for (let i = 0; i < loose.count; i++) {
      const [mesh, k] = loose.at(i);
      mesh.setColorAt(k, this._c.set(SCRAP_COLORS[Math.floor(rnd(i + 40) * SCRAP_COLORS.length)]));
    }
    return { ...loose, scale: [0.75, 0.25] };
  }

  looseBricks(n, geos = this.looseGeos) {
    const per = Math.ceil(n / geos.length);
    const meshes = geos.map((g) => {
      const m = new THREE.InstancedMesh(g, this.looseMat, per);
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      return m;
    });
    const at = (i) => [meshes[i % meshes.length], Math.floor(i / meshes.length)];
    return { meshes, count: per * meshes.length, at };
  }

  brickColor(rnd, i, owner) {
    const tc = owner >= 0 ? teamColors(owner) : null;
    // Elves build in wood, leaves and field stone.
    if (tc && this.factionOf({ owner }) === 'elf') return this._c.set([ELF.wood, ELF.woodDark, ELF.woodLight, ELF.moss, ELF.leaf, ELF.stone, tc.main, tc.main, tc.light][Math.floor(rnd(i) * 9)]);
    const mix = [BRICK_COLORS.lightGrey, BRICK_COLORS.darkGrey, BRICK_COLORS.reddishBrown, BRICK_COLORS.tan, tc ? tc.main : BRICK_COLORS.darkTan, tc ? tc.dark : BRICK_COLORS.yellow];
    return this._c.set(mix[Math.floor(rnd(i) * mix.length)]);
  }

  /** A figure of its own for something that has just been beaten. */
  lastPose(e) {
    const type = e.unitType || 'footman';
    const def = UNITS[type];
    const u = { id: 1, type, owner: e.owner ?? PLAYER, def, x: e.x, y: e.y, dirX: 0, dirY: 1, attackAnim: 0, walkAnim: 0, flash: 0, moving: false };
    const figure = this.ctx.layers.units.createFigure(u);
    figure.update?.(u, 0, 0);
    figure.root.rotation.set(0, 0, 0);
    figure.root.position.set(0, 0, 0);
    return figure;
  }

  spawnCorpse(e, wx, wz) {
    const def = UNITS[e.unitType];
    if (def?.moves === 'sea') return this.sinkShip(e, wx, wz);
    if (def?.moves === 'air') return this.dropFlyer(e, wx, wz);
    if (e.unitType === 'catapult') return this.breakUp(e, wx, wz);
    if (e.unitType === 'barrow' && this.factionOf(e) === 'elf') return sigh(this, e, wx, wz);
    if (e.unitType === 'barrow') return kegSpill(this, e, wx, wz, e.faction || this.ctx.game.players[e.owner ?? PLAYER]?.faction);
    if (e.unitType === 'bones') return this.boneFall(e, wx, wz);
    const { heightAt } = this.ctx;
    const holder = new THREE.Group();
    const figure = this.lastPose(e);
    const tip = new THREE.Group();
    tip.add(figure.root);
    holder.add(tip);
    holder.rotation.y = headingOf(e);
    const ground = heightAt(wx, wz);
    const big = e.unitType === 'knight';
    holder.position.set(wx, ground, wz);
    this.group.add(holder);
    const side = (e.facing || 1) > 0 ? -1 : 1;
    // How high its middle lies; a caster's robe is wide.
    const rest = big ? 0.2 : e.unitType === 'caster' ? 0.25 : 0.16;
    return {
      update: (fx) => {
        holder.visible = this.visibleAt(wx, wz);
        // Topple with a little bounce, lie still, then sink away.
        const k = Math.min(1, fx.t / 0.38);
        const bounce = fx.t > 0.38 && fx.t < 0.62 ? Math.sin(((fx.t - 0.38) / 0.24) * Math.PI) * 0.12 : 0;
        tip.rotation.z = side * (Math.PI / 2) * (k * k - bounce);
        const left = fx.life - fx.t;
        const sink = left < 4 ? (4 - left) / 4 : 0;
        tip.position.y = rest * k - sink * 0.7;
      },
      remove: () => {
        if (figure.dispose) figure.dispose();
        holder.removeFromParent();
      },
    };
  }

  /** A brawler comes apart all at once, and lies in a heap with his skull on top. */
  boneFall(e, wx, wz) {
    const { heightAt, bits } = this.ctx;
    const owner = e.owner ?? PLAYER;
    this.heaps ??= {};
    this.heaps[owner] ??= this.own(boneHeap(owner));
    const heap = new THREE.Mesh(this.heaps[owner], this.looseMat);
    heap.castShadow = true;
    heap.receiveShadow = true;
    heap.rotation.y = headingOf(e);
    this.group.add(heap);
    const ground = heightAt(wx, wz);
    if (this.visibleAt(wx, wz)) {
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7;
        bits.emit('bone', { x: wx, y: ground + 0.35 + (i % 4) * 0.15, z: wz, vx: Math.cos(a) * (0.8 + (i % 3) * 0.4), vz: Math.sin(a) * (0.8 + (i % 3) * 0.4), vy: 1.6 + (i % 4) * 0.5, gravity: 8, life: 0.75, size: 0.8, spin: 8, color: BRICK_COLORS.bone });
        if (i % 2) bits.puff(wx, ground + 0.1, wz, { vx: Math.cos(a) * 1.2, vz: Math.sin(a) * 1.2, vy: 0.3, color: this.ctx.layers.terrain.look.puff });
      }
    }
    return {
      update: (fx) => {
        heap.visible = this.visibleAt(wx, wz);
        // The pieces drop, clatter once and settle.
        const k = Math.min(1, fx.t / 0.26);
        const clatter = fx.t > 0.26 && fx.t < 0.46 ? Math.sin(((fx.t - 0.26) / 0.2) * Math.PI) * 0.07 : 0;
        heap.scale.set(0.55 + 0.45 * k, 1 + (1 - k) * 0.8, 0.55 + 0.45 * k);
        const left = fx.life - fx.t;
        heap.position.set(wx, ground + (1 - k * k) * 0.35 + clatter - (left < 4 ? (4 - left) / 4 : 0) * 0.55, wz);
      },
      remove: () => heap.removeFromParent(),
    };
  }

  /** Loose bricks in the colours of whoever they belonged to. */
  teamBricks(n, e, scale) {
    const rnd = seeded(Math.floor(e.x * 3 + e.y));
    const loose = this.looseBricks(n);
    for (let i = 0; i < loose.count; i++) {
      const [mesh, k] = loose.at(i);
      mesh.setColorAt(k, this.brickColor(rnd, i + 40, e.owner ?? -1));
    }
    return { ...loose, scale };
  }

  /** Lists, fills and slides under stern first, leaving a few bricks afloat. */
  sinkShip(e, wx, wz) {
    const { heightAt, bits } = this.ctx;
    const seen = this.visibleAt(wx, wz);
    const figure = this.lastPose(e);
    const holder = new THREE.Group();
    const tip = new THREE.Group();
    tip.add(figure.root);
    holder.add(tip);
    const sea = heightAt(wx, wz);
    holder.position.set(wx, sea, wz);
    holder.rotation.y = headingOf(e);
    this.group.add(holder);
    const [L, W] = figure.model?.size || [1.4, 0.6];
    const side = (e.facing || 1) > 0 ? 1 : -1;
    const off = seen ? this.fling(this.teamBricks(16, e, [0.55, 0.4]), wx, wz, { radius: W * 0.7, rise: 0.5, speed: 1.3, lift: 3.4, life: 2.2 }) : null;
    if (seen) {
      this.blast(wx, wz, 0.8);
      for (let i = 0; i < 10; i++) bits?.puff(wx + (Math.random() - 0.5) * L * 0.6, sea + 0.3, wz + (Math.random() - 0.5) * L * 0.6, { vy: 0.8 + Math.random(), size1: 0.24, life: 1.3, color: i % 3 ? '#4a4a50' : '#8d8a86' });
    }
    // What stays afloat.
    const rnd = seeded(Math.floor(e.x + e.y * 5));
    const flotsam = this.teamBricks(6, e);
    for (const mesh of flotsam.meshes) {
      mesh.visible = false;
      holder.add(mesh);
    }
    const DOWN = 3.4;
    return {
      update: (fx, dt) => {
        const seenNow = this.visibleAt(wx, wz);
        holder.visible = seenNow;
        off?.update(fx, dt);
        const k = Math.min(1, fx.t / DOWN);
        tip.visible = k < 1;
        tip.rotation.z = side * 0.75 * Math.min(1, k * 1.9);
        tip.rotation.x = -0.62 * k * k;
        tip.position.y = -0.1 * k - 1.9 * k * k * k;
        if (seenNow && k < 1 && Math.random() < dt * 34) {
          const a = Math.random() * 6.28;
          bits?.foam(wx + Math.cos(a) * L * 0.4, sea + 0.09, wz + Math.sin(a) * L * 0.4, Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.07 + Math.random() * 0.1);
          if (Math.random() < 0.3) bits?.puff(wx + Math.cos(a) * 0.3, sea + 0.25, wz + Math.sin(a) * 0.3, { vy: 0.7, color: '#6b6a6c', size1: 0.18 });
        }
        const left = fx.life - fx.t;
        const under = left < 5 ? (5 - left) / 5 : 0;
        for (const mesh of flotsam.meshes) mesh.visible = fx.t > 0.8;
        for (let i = 0; i < flotsam.count; i++) {
          const [mesh, n] = flotsam.at(i);
          const a = rnd(i) * 6.28;
          const r = (0.25 + rnd(i + 9) * 0.6) * (0.7 + Math.min(1, fx.t / 6) * 0.5);
          this._q.setFromEuler(this._e.set(Math.sin(fx.t * 1.3 + i) * 0.16, rnd(i + 3) * 6 + fx.t * 0.06, Math.cos(fx.t * 1.1 + i * 2) * 0.16));
          mesh.setMatrixAt(n, this._m.compose(this._v.set(Math.cos(a) * r, 0.03 + Math.sin(fx.t * 1.5 + i * 1.7) * 0.025 - under * 0.3, Math.sin(a) * r), this._q, this._s.setScalar(0.8)));
          mesh.instanceMatrix.needsUpdate = true;
        }
        this._s.setScalar(1);
      },
      remove: () => {
        off?.remove();
        figure.dispose?.();
        holder.removeFromParent();
        for (const mesh of flotsam.meshes) mesh.dispose();
      },
    };
  }

  /** Tumbles out of the sky and bursts into pieces where it lands. */
  dropFlyer(e, wx, wz) {
    const { baseOf, heightAt, bits } = this.ctx;
    const figure = this.lastPose(e);
    figure.flap?.(1.4, 0.9);
    const ground = heightAt(wx, wz);
    const top = baseOf({ def: UNITS[e.unitType], x: e.x, y: e.y }) - ground;
    this.group.add(figure.root);
    const FALL = 0.62;
    const water = this.ctx.game.map.get(Math.floor(wx), Math.floor(wz)) === T.WATER;
    let off = null;
    return {
      update: (fx, dt) => {
        const seen = this.visibleAt(wx, wz);
        const k = Math.min(1, fx.t / FALL);
        figure.root.visible = seen && k < 1;
        figure.root.position.set(wx, ground + top * (1 - k * k), wz);
        figure.root.rotation.set(k * 1.5, k * 4.5, k * 2.2 * ((e.facing || 1) > 0 ? 1 : -1));
        if (seen && k < 1 && Math.random() < dt * 40) bits?.puff(wx, figure.root.position.y + 0.3, wz, { size1: 0.14, life: 0.6 });
        if (k >= 1 && !off) {
          off = this.fling(this.teamBricks(24, e, [0.45, 0.4]), wx, wz, { radius: 0.3, rise: 0.2, speed: 1.9, lift: 3.2, life: water ? 1.6 : Math.max(2, fx.life - fx.t - 0.1) });
          if (seen) {
            if (water) this.column(wx, wz, 0.9);
            else for (let i = 0; i < 10; i++) bits?.puff(wx, ground + 0.12, wz, { vx: Math.cos(i * 0.63) * 1.7, vz: Math.sin(i * 0.63) * 1.7, vy: 0.4, size1: 0.2, color: '#d9cdb0' });
          }
        }
        off?.update(fx, dt);
      },
      remove: () => {
        off?.remove();
        figure.dispose?.();
        figure.root.removeFromParent();
      },
    };
  }

  /** A siege engine falls apart: beams, planks, wheels and loose rocks. */
  breakUp(e, wx, wz) {
    const { heightAt, bits } = this.ctx;
    this.scrapParts ??= [...scraps(), merge([torus(0.17, 0.034, '#ffffff', { rx: Math.PI / 2 }), ...[0, 1, 2].map((i) => rbox(0.32, 0.03, 0.04, '#ffffff', { ry: (i * Math.PI) / 3 }, 0.008))])].map(this.own);
    const tc = teamColors(e.owner ?? PLAYER);
    const loose = this.looseBricks(28, this.scrapParts);
    for (let i = 0; i < loose.count; i++) {
      const [mesh, k] = loose.at(i);
      mesh.setColorAt(k, this._c.set(i % 7 === 3 ? tc.main : scrapTint(i + 3)));
    }
    const off = this.fling({ ...loose, scale: [0.9, 0.25] }, wx, wz, { radius: 0.35, rise: 0.7, speed: 1.0, lift: 2.4, life: Math.max(2, e.life - 0.1) });
    if (this.visibleAt(wx, wz)) for (let i = 0; i < 12; i++) bits?.puff(wx, heightAt(wx, wz) + 0.2, wz, { vx: Math.cos(i * 0.52) * 1.4, vz: Math.sin(i * 0.52) * 1.4, vy: 0.5 + (i % 3) * 0.3, size1: 0.22, color: i % 2 ? this.ctx.layers.terrain.look.dust : '#a9a49a' });
    return {
      update: (fx, dt) => {
        for (const m of loose.meshes) m.visible = this.visibleAt(wx, wz);
        off.update(fx, dt);
      },
      remove: off.remove,
    };
  }

  // ---- shots into the water and spells --------------------------------------------

  /** A column of water where something falls into the sea. */
  column(wx, wz, size) {
    const { bits, heightAt } = this.ctx;
    const y = heightAt(wx, wz);
    const n = Math.round(26 * size);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28;
      const v = Math.random() ** 1.5 * size * 1.1;
      bits.emit('disc', { x: wx + Math.cos(a) * 0.12, y: y + 0.05, z: wz + Math.sin(a) * 0.12, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 2.2 + Math.random() * 3.2 * size - v * 0.8, gravity: 9, life: 0.7 + Math.random() * 0.4, size: 0.1 + Math.random() * 0.12, spin: 9, color: ['#ffffff', '#dff3f8', '#9ed8ee', '#4fb4dd'][i % 4] });
    }
    for (let i = 0; i < 20 * size; i++) {
      const a = (i / (20 * size)) * 6.28;
      bits.foam(wx + Math.cos(a) * 0.2, y + 0.1, wz + Math.sin(a) * 0.2, Math.cos(a) * size * 1.3, Math.sin(a) * size * 1.3, 0.1 + Math.random() * 0.07);
    }
  }

  /**
   * A ring of small pieces that runs outward along the ground and hops as it
   * goes. Returns { update(t), remove } with t in seconds.
   */
  pieceRing(geo, colors, wx, wz, { radius, count, time, hop = 0.35, size = 1, from = 0.2, mat = this.looseMat }) {
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.frustumCulled = false;
    mesh.castShadow = mat === this.looseMat;
    for (let i = 0; i < count; i++) mesh.setColorAt(i, this._c.set(colors[i % colors.length]));
    this.group.add(mesh);
    const { heightAt } = this.ctx;
    return {
      update: (t) => {
        const k = Math.min(1, Math.max(0, t / time));
        const out = radius * (from + (1 - from) * (1 - (1 - k) ** 2));
        const fade = Math.min(1, (1 - k) / 0.3);
        mesh.visible = k > 0 && k < 1;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2;
          const x = wx + Math.cos(a) * out;
          const z = wz + Math.sin(a) * out;
          const y = heightAt(x, z) + 0.05 + Math.abs(Math.sin(k * 7 + i * 1.9)) * hop * (1 - k);
          this._q.setFromEuler(this._e.set(0, -a + Math.PI / 2, 0));
          mesh.setMatrixAt(i, this._m.compose(this._v.set(x, y, z), this._q, this._s.setScalar(Math.max(0.001, size * fade))));
        }
        this._s.setScalar(1);
        mesh.instanceMatrix.needsUpdate = true;
      },
      remove: () => {
        mesh.removeFromParent();
        mesh.dispose();
      },
    };
  }

  /** Small white parts that spells are made of. */
  get pieces() {
    return (this.pieceGeos ??= {
      disc: this.own(roundBrick(1, '#ffffff', 0, 0, 0)),
      tile: this.own(rbox(0.3, 0.07, 0.12, '#ffffff', {}, 0.014)),
      spike: this.own(cyl(0.004, 0.075, 0.34, 8, '#ffffff', { y: 0.17 })),
      wave: this.own(merge([rbox(0.5, 0.3, 0.5, '#2f93cf', { y: 0.15 }, 0.03), rbox(0.5, 0.12, 0.44, '#8fdcea', { y: 0.36 }, 0.03), rbox(0.46, 0.09, 0.26, '#f4fbfc', { y: 0.45, z: 0 }, 0.02), stud('#f4fbfc', -0.12, 0.49, 0), stud('#f4fbfc', 0.12, 0.49, 0)])),
    });
  }

  /** Runs rings (each { update(t), remove, wait }) from one effect. */
  rings(list, extra) {
    return {
      update: (fx, dt) => {
        for (const r of list) r.update(fx.t - (r.wait || 0));
        extra?.(fx, dt);
      },
      remove: () => {
        for (const r of list) r.remove();
      },
    };
  }

  spawnHeal(e, wx, wz) {
    const { bits, heightAt, particles } = this.ctx;
    const size = e.size || 4;
    const y = heightAt(wx, wz);
    particles.glow.emit({ x: wx, y: y + 0.6, z: wz, life: 0.5, size: size * 0.9, size1: size * 1.5, color: [1, 0.8, 0.3, 0.45], color1: [0.4, 0.9, 0.3, 0] });
    const n = Math.round(size * 9);
    const gold = this.pieceRing(this.pieces.disc, ['#f2c230', '#5fbf4a', '#f7dd7a'], wx, wz, { radius: size, count: n, time: 1.0, hop: 0.25, size: 1.0 });
    const inner = { ...this.pieceRing(this.pieces.disc, ['#8ed35b', '#ffffff'], wx, wz, { radius: size * 0.7, count: Math.round(n * 0.6), time: 0.9, hop: 0.2, size: 0.8 }), wait: 0.18 };
    return this.rings([gold, inner], (fx, dt) => {
      // Studs of light drift up from everyone standing in it.
      for (let i = Math.random() < dt * size * 16 ? 2 : 0; i > 0; i--) {
        const a = Math.random() * 6.28;
        const r = Math.sqrt(Math.random()) * size * 0.95;
        bits.emit('disc', { x: wx + Math.cos(a) * r, y: y + 0.15, z: wz + Math.sin(a) * r, vy: 1.1 + Math.random() * 0.7, life: 0.9, size: 0.12, size1: 0.07, spin: 3, color: ['#f7dd7a', '#5fbf4a', '#ffffff'][Math.floor(Math.random() * 3)] });
      }
    });
  }

  spawnWarcry(e, wx, wz) {
    const { heightAt, particles } = this.ctx;
    const size = e.size || 4;
    const y = heightAt(wx, wz);
    particles.glow.emit({ x: wx, y: y + 0.8, z: wz, life: 0.3, size: size * 0.6, size1: size * 1.3, color: [1, 0.25, 0.08, 0.5], color1: [0.8, 0.05, 0, 0] });
    const n = Math.round(size * 8);
    const list = [0, 0.16, 0.32].map((wait, i) => ({ ...this.pieceRing(i === 1 ? this.pieces.spike : this.pieces.tile, i === 1 ? ['#ffb02e', '#ff7a1a'] : ['#c91a09', '#e2442c', '#8f1206'], wx, wz, { radius: size * (1 - i * 0.12), count: n, time: 0.6, hop: 0.4, size: 1.15 - i * 0.15 }), wait }));
    return this.rings(list);
  }

  /** Jagged bolts of blue bars from the sky, striking all over the circle. */
  spawnLightning(e, wx, wz) {
    const { bits, heightAt, particles } = this.ctx;
    const size = e.size || 2.5;
    const HIGH = 6;
    const JOINTS = 8;
    const strikes = [];
    const bars = new THREE.InstancedMesh((this.barGeo ??= this.own(new THREE.BoxGeometry(1, 1, 1))), (this.boltMat ??= this.own(new THREE.MeshBasicMaterial({ color: 0xffffff }))), 7 * JOINTS * 2);
    bars.frustumCulled = false;
    this.group.add(bars);
    const rnd = seeded(Math.floor(e.x * 7 + e.y));
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4 + rnd(i);
      const r = i ? size * (0.3 + rnd(i + 7) * 0.6) : 0;
      strikes.push({ x: wx + Math.cos(a) * r, z: wz + Math.sin(a) * r, at: i * 0.12, done: false });
    }
    const up = new THREE.Vector3(0, 1, 0);
    const from = new THREE.Vector3();
    const to = new THREE.Vector3();
    const draw = (s, i, k) => {
      const ground = heightAt(s.x, s.z);
      const flicker = Math.floor(k * 6);
      const joint = (j, out) => out.set(s.x + (j ? (rnd(i * 31 + j + flicker * 7) - 0.5) * 0.9 : 0), ground + (j / JOINTS) * HIGH, s.z + (j ? (rnd(i * 17 + j * 3 + flicker * 5) - 0.5) * 0.9 : 0));
      for (let j = 0; j < JOINTS; j++) {
        joint(j, from);
        joint(j + 1, to);
        this._d.copy(to).sub(from);
        const len = this._d.length();
        this._q.setFromUnitVectors(up, this._d.divideScalar(len));
        from.add(to).multiplyScalar(0.5);
        for (const [c, w, color] of [[0, 0.07, '#e8fbff'], [1, 0.13, '#3aa8ff']]) {
          const n = i * JOINTS * 2 + j * 2 + c;
          // The blue sheath trails a little behind its white core.
          if (c) from.z -= 0.05;
          bars.setMatrixAt(n, this._m.compose(from, this._q, this._s.set(w, len * 1.03, w)));
          bars.setColorAt(n, this._c.set(color));
        }
      }
    };
    const hide = (i) => {
      for (let n = i * JOINTS * 2; n < (i + 1) * JOINTS * 2; n++) bars.setMatrixAt(n, this._m.makeScale(0, 0, 0));
    };
    return {
      update: (fx) => {
        strikes.forEach((s, i) => {
          const k = (fx.t - s.at) / 0.24;
          if (k < 0 || k >= 1) return hide(i);
          draw(s, i, k);
          if (s.done) return undefined;
          s.done = true;
          const y = heightAt(s.x, s.z);
          particles.glow.emit({ x: s.x, y: y + 0.3, z: s.z, life: 0.22, size: 1.9, size1: 0.8, color: [0.35, 0.7, 1, 0.8], color1: [0.1, 0.3, 1, 0] });
          for (let n = 0; n < 9; n++) bits.emit('disc', { x: s.x, y: y + 0.1, z: s.z, vx: (Math.random() - 0.5) * 4, vz: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 2, gravity: 9, life: 0.6, size: 0.11, spin: 12, color: ['#8fe3ff', '#ffffff', '#3aa8ff'][n % 3] });
          return undefined;
        });
        this._s.setScalar(1);
        bars.instanceMatrix.needsUpdate = true;
        if (bars.instanceColor) bars.instanceColor.needsUpdate = true;
      },
      remove: () => {
        bars.removeFromParent();
        bars.dispose();
      },
    };
  }

  /** A powder keg going up: a bigger shell burst in a cloud of plastic smoke. */
  spawnPowder(e, wx, wz) {
    const { bits, heightAt } = this.ctx;
    const size = e.size || 2.2;
    const y = heightAt(wx, wz);
    const rec = this.spawnBlast({ ...e, size }, wx, wz);
    for (let i = 0; i < 34; i++) {
      const a = Math.random() * 6.28;
      const r = Math.sqrt(Math.random()) * size * 0.7;
      const v = 0.5 + Math.random() * 1.2;
      bits.puff(wx + Math.cos(a) * r * 0.5, y + 0.25 + Math.random() * 0.5, wz + Math.sin(a) * r * 0.5, { vx: Math.cos(a) * v * size * 0.8, vz: Math.sin(a) * v * size * 0.8, vy: 0.7 + Math.random() * 1.8, size: 0.12, size1: 0.26 + Math.random() * 0.2, life: 0.9 + Math.random() * 0.9, color: ['#f2efe8', '#b9b4ab', '#6f6b66', '#ffb02e'][i % 9 === 0 ? 3 : i % 3] });
    }
    return rec;
  }

  /** A wall of blue bricks that rolls over the land as it goes under. */
  spawnFlood(e, wx, wz) {
    const { bits, heightAt } = this.ctx;
    const size = (e.size || 4) + 0.5;
    const step = size > 9 ? 1 : 0.5;
    const across = Math.ceil((size * 2) / step);
    const ROWS = 4;
    const crest = new THREE.InstancedMesh(this.pieces.wave, this.looseMat, across * ROWS);
    for (let i = 0; i < crest.count; i++) crest.setColorAt(i, this._c.setScalar(0.9 + ((i * 7) % 5) * 0.03));
    crest.frustumCulled = false;
    crest.castShadow = true;
    this.group.add(crest);
    return {
      update: (fx, dt) => {
        const k = Math.min(1, fx.t / fx.life);
        const front = -size + size * 2.15 * k;
        const tall = Math.sin(Math.min(1, k * 1.08) * Math.PI) ** 0.6;
        for (let i = 0; i < across; i++) {
          const u = (i + 0.5) * step - size;
          // The ends of the wave lag behind its middle.
          const lag = (u / size) ** 2 * 1.2 + Math.sin(i * 1.7 + fx.t * 5) * 0.12;
          for (let row = 0; row < ROWS; row++) {
            const v = front - lag - row * step * 0.92;
            const inside = Math.hypot(u, v) < size * 1.08;
            const h = inside ? tall * [1.5, 1.15, 0.7, 0.35][row] * (0.85 + ((i * 5) % 4) * 0.08) : 0;
            // It rolls from the north, toward the camera.
            const n = i * ROWS + row;
            crest.setMatrixAt(n, this._m.makeScale((step / 0.5) * 0.98, Math.max(0.001, h * 1.6), (step / 0.5) * 0.98).setPosition(wx + u, -0.14, wz + v));
            if (h <= 0.02) crest.setMatrixAt(n, this._m.makeScale(0, 0, 0));
          }
          if (tall > 0.25 && Math.random() < dt * 5) bits.emit('disc', { x: wx + u, y: heightAt(wx + u, wz + front) + tall * 0.9, z: wz + front - lag + 0.2, vx: (Math.random() - 0.5) * 0.8, vz: 1.6, vy: 1.2 + Math.random(), gravity: 7, life: 0.8, size: 0.13, spin: 8, color: i % 2 ? '#ffffff' : '#9ed8ee' });
        }
        crest.instanceMatrix.needsUpdate = true;
      },
      remove: () => {
        crest.removeFromParent();
        crest.dispose();
      },
    };
  }

  spawnRubble(e, wx, wz) {
    const { heightAt } = this.ctx;
    const size = e.size || 2;
    const rnd = seeded(Math.floor(e.x * 31 + e.y * 17));
    // Over the sea only some of it floats.
    const afloat = this.ctx.game.map.get(Math.floor(wx), Math.floor(wz)) === T.WATER;
    const loose = this.looseBricks(Math.round(size * size * (afloat ? 2 : 4)));
    // Only a mine leaves some that was nobody's; in the bedroom it was a piggy bank.
    const china = this.ctx.room && e.owner === undefined;
    const holder = new THREE.Group();
    const ground = heightAt(wx, wz);
    const m = this._m;
    const q = this._q;
    const p = this._v;
    const one = this._s.set(1, 1, 1);
    for (let i = 0; i < loose.count; i++) {
      const [mesh, k] = loose.at(i);
      const r = Math.sqrt(rnd(i)) * size * 0.5;
      const a = rnd(i + 99) * Math.PI * 2;
      const px = Math.cos(a) * r;
      const pz = Math.sin(a) * r;
      // Most lie flat; a few rest on their sides or lean on the heap.
      const flat = rnd(i + 5) < 0.6;
      q.setFromEuler(new THREE.Euler(flat ? 0 : (rnd(i + 3) - 0.5) * 2.4, rnd(i + 7) * 6.28, flat ? 0 : (rnd(i + 9) - 0.5) * 2.4));
      const heap = afloat ? -0.05 : Math.max(0, 1 - r / (size * 0.4)) * 0.3 * rnd(i + 17);
      m.compose(p.set(px, heightAt(wx + px, wz + pz) - ground + 0.09 + heap, pz), q, one);
      mesh.setMatrixAt(k, m);
      mesh.setColorAt(k, china ? this._c.set(SHARDS[Math.floor(rnd(i + 40) * SHARDS.length)]) : this.brickColor(rnd, i + 40, e.owner ?? -1));
    }
    for (const x of loose.meshes) {
      x.computeBoundingSphere();
      x.frustumCulled = true;
    }
    holder.add(...loose.meshes);
    holder.position.set(wx, ground, wz);
    this.group.add(holder);
    return {
      update: (fx) => {
        const left = fx.life - fx.t;
        holder.position.y = ground - (left < 8 ? (8 - left) / 8 : 0) * 0.5;
        if (!afloat) return;
        holder.position.y += Math.sin(fx.t * 1.2) * 0.025;
        holder.rotation.set(Math.sin(fx.t * 0.9) * 0.012, 0, Math.cos(fx.t * 0.7) * 0.012);
      },
      remove: () => {
        holder.removeFromParent();
        for (const x of loose.meshes) x.dispose();
      },
    };
  }

  /** A shower of flying bricks on top of the usual dust, and the spells. */
  spawn(e) {
    const wx = e.x / TILE;
    const wz = e.y / TILE;
    const seen = this.visibleAt(wx, wz);
    if (e.type === 'splash') {
      if (seen) this.column(wx, wz, Math.max(0.7, Math.min(1.6, e.size || 1)));
      return {};
    }
    const elven = this.factionOf(e) === 'elf';
    if (e.type === 'blast' && elfBursts[e.kind] && (elven || e.kind !== 'keg')) return seen ? elfBursts[e.kind](this, e, wx, wz) : {};
    if (e.type === 'blast' && e.kind === 'keg') return seen ? kegBurst(this, e, wx, wz, this.ctx.game.map.get(Math.floor(wx), Math.floor(wz)) === T.WATER) : {};
    const spell = { heal: 'spawnHeal', warcry: 'spawnWarcry', lightning: 'spawnLightning', powder: 'spawnPowder', flood: 'spawnFlood' }[e.type];
    if (spell) return seen || e.type === 'flood' ? this[spell](e, wx, wz) : {};
    // A mire lasts, so somebody may come upon it later.
    if (SPELLS[e.type]) return seen || e.type === 'mire' ? SPELLS[e.type](this, e, wx, wz) : {};
    const rec = super.spawn(e);
    // Nothing burns or breaks when a puffball goes.
    if (e.type !== 'explosion' || !this.visibleAt(wx, wz) || (elven && e.kind === 'keg')) return rec;
    const size = e.size || 2;
    const rnd = seeded(Math.floor(e.x + e.y * 3));
    // The taller it stood, the more there is to come down.
    const tall = this.ctx.layers.buildings.fallenHeight?.(wx, wz) ?? size;
    const loose = this.looseBricks(Math.round(size * 14 * Math.max(1, tall / size)));
    for (let i = 0; i < loose.count; i++) {
      const [mesh, k] = loose.at(i);
      mesh.setColorAt(k, this.brickColor(rnd, i + 40, e.owner ?? -1));
    }
    return this.fling(loose, wx, wz, { radius: size * 0.3, rise: Math.max(size, tall) * 0.6, speed: 2.6, lift: 3.6, life: e.life });
  }

  ghost(type) {
    if (!this.ghosts[type]) {
      const geo = this.ctx.layers.buildings.ghostGeometry(type, this.ctx.game.localPlayer);
      const mesh = new THREE.Mesh(geo, this.ghostMat);
      mesh.renderOrder = 7;
      mesh.visible = false;
      this.group.add(mesh);
      this.ghosts[type] = mesh;
    }
    return this.ghosts[type];
  }
}
