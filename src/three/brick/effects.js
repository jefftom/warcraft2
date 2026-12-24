// Effects for the brick style. Toys don't bleed: beaten figures topple over,
// buildings burst into loose bricks that rain down and lie about, and shells
// scatter small round plates and studs.

import * as THREE from 'three';
import { PLAYER, TILE } from '../../config.js';
import { EffectsLayer, seeded } from '../effects.js';
import { teamColors } from '../palette.js';
import { BRICK, BRICK_COLORS, brick, cyl, merge, part, plastic, rbox, roundBrick, sphere, stud } from './kit.js';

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

const SCRAP_COLORS = [BRICK_COLORS.orange, BRICK_COLORS.yellow, BRICK_COLORS.reddishBrown, BRICK_COLORS.darkTan, BRICK_COLORS.darkGrey, BRICK_COLORS.green];

export class BrickEffectsLayer extends EffectsLayer {
  constructor(ctx) {
    super(ctx);
    // White bricks; each instance brings its own colour.
    this.looseMat = this.own(plastic(ctx.fog, { key: 'brick-loose' }));
    this.looseGeos = LOOSE.map(([w, d, p]) => this.own(brick(w, d, p, '#ffffff').translate(0, (-p * BRICK) / 6, 0)));
  }

  shotModel(kind) {
    this.toyMat ??= this.own(plastic(this.ctx.fog, { key: 'brick-shots' }));
    if (kind === 'axe') return [hatchetGeometry(), this.toyMat];
    if (kind === 'shell') return [shellGeometry(), this.toyMat];
    return super.shotModel(kind);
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
    const mix = [BRICK_COLORS.lightGrey, BRICK_COLORS.darkGrey, BRICK_COLORS.reddishBrown, BRICK_COLORS.tan, tc ? tc.main : BRICK_COLORS.darkTan, tc ? tc.dark : BRICK_COLORS.yellow];
    return this._c.set(mix[Math.floor(rnd(i) * mix.length)]);
  }

  spawnCorpse(e, wx, wz) {
    const { heightAt, layers } = this.ctx;
    const holder = new THREE.Group();
    const figure = layers.units.createFigure({ id: 1, type: e.unitType || 'footman', owner: e.owner ?? PLAYER, dirX: 0, dirY: 1 });
    figure.update?.({ attackAnim: 0, moving: false, def: { speed: 1 } }, 0);
    figure.root.rotation.set(0, 0, 0);
    figure.root.position.set(0, 0, 0);
    const tip = new THREE.Group();
    tip.add(figure.root);
    holder.add(tip);
    holder.rotation.y = (((e.x * 13 + e.y * 7) % 100) / 100) * Math.PI * 2;
    const ground = heightAt(wx, wz);
    const big = e.unitType === 'knight';
    holder.position.set(wx, ground, wz);
    this.group.add(holder);
    const side = (e.facing || 1) > 0 ? -1 : 1;
    const rest = big ? 0.2 : 0.16;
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

  spawnRubble(e, wx, wz) {
    const { heightAt } = this.ctx;
    const size = e.size || 2;
    const rnd = seeded(Math.floor(e.x * 31 + e.y * 17));
    const loose = this.looseBricks(Math.round(size * size * 4));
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
      const heap = Math.max(0, 1 - r / (size * 0.4)) * 0.3 * rnd(i + 17);
      m.compose(p.set(px, heightAt(wx + px, wz + pz) - ground + 0.09 + heap, pz), q, one);
      mesh.setMatrixAt(k, m);
      mesh.setColorAt(k, this.brickColor(rnd, i + 40, e.owner ?? -1));
    }
    holder.add(...loose.meshes);
    holder.position.set(wx, ground, wz);
    this.group.add(holder);
    return {
      update: (fx) => {
        const left = fx.life - fx.t;
        holder.position.y = ground - (left < 8 ? (8 - left) / 8 : 0) * 0.5;
      },
      remove: () => {
        holder.removeFromParent();
        for (const x of loose.meshes) x.dispose();
      },
    };
  }

  /** A shower of flying bricks on top of the usual dust. */
  spawn(e) {
    const rec = super.spawn(e);
    const wx = e.x / TILE;
    const wz = e.y / TILE;
    if (e.type !== 'explosion' || !this.visibleAt(wx, wz)) return rec;
    const size = e.size || 2;
    const rnd = seeded(Math.floor(e.x + e.y * 3));
    const loose = this.looseBricks(Math.round(size * 14));
    for (let i = 0; i < loose.count; i++) {
      const [mesh, k] = loose.at(i);
      mesh.setColorAt(k, this.brickColor(rnd, i + 40, e.owner ?? -1));
    }
    return this.fling(loose, wx, wz, { radius: size * 0.3, rise: size * 0.6, speed: 2.6, lift: 3.6, life: e.life });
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
