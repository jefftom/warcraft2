// Brick-built buildings. Each model is an ordered list of pieces, foundation
// first and roof last, so a building under construction assembles itself
// brick by brick as progress rises. The human farm is here; every other
// design comes from architecture.js. A design's `movers` (a bell, a pump, molten
// metal) are meshes of their own that appear once the rest is up.

import * as THREE from 'three';
import { TILE } from '../../config.js';
import { teamColors } from '../palette.js';
import { hash } from '../geo.js';
import { BRICK, BRICK_COLORS, PITCH, PLATE, brick, cyl, merge, plastic, rbox, roundBrick, slope, sphere } from './kit.js';
import { design } from './architecture.js';
import { factionOf } from './figures.js';

// Stud index (0..n-1 across a footprint of n studs) to a local coordinate.
const at = (i, n) => (i - (n - 1) / 2) * PITCH;

function farmPieces(owner) {
  const tc = teamColors(owner);
  const N = 10; // a 2x2-tile footprint is 10 x 10 studs
  const pieces = [];
  const add = (geo) => pieces.push(geo);

  // Foundation plates: a field on the left, a yard on the right.
  add(brick(4, 10, 1, BRICK_COLORS.reddishBrown, at(1.5, N), 0, at(4.5, N)));
  add(brick(6, 10, 1, BRICK_COLORS.tan, at(6.5, N), 0, at(4.5, N)));
  const base = PLATE;

  // Cottage walls: x 4..9, z 0..4, four courses laid in a staggered bond.
  const X0 = 4;
  const X1 = 9;
  const Z0 = 0;
  const Z1 = 4;
  const doorX = [6, 7];
  for (let c = 0; c < 4; c++) {
    const y = base + c * BRICK;
    const color = (i) => (c === 0 ? BRICK_COLORS.darkTan : hash(c * 97 + i * 13) < 0.2 ? BRICK_COLORS.tan : BRICK_COLORS.white);
    // Front and back rows run the full width; their joints shift each course.
    for (const z of [Z0, Z1]) {
      let x = X0;
      if (c % 2) {
        add(brick(1, 1, 3, color(x + z), at(x, N), y, at(z, N)));
        x++;
      }
      while (x <= X1) {
        const isDoor = z === Z1 && c < 3 && doorX.includes(x);
        const isWindow = z === Z1 && (c === 1 || c === 2) && (x === X0 + 0 || x === X0 + 1);
        if (isDoor || isWindow) {
          x++;
          continue;
        }
        const len = x + 1 <= X1 && !(z === Z1 && c < 3 && doorX.includes(x + 1)) && !(z === Z1 && (c === 1 || c === 2) && x + 1 <= X0 + 1) ? 2 : 1;
        add(brick(len, 1, 3, color(x + z * 7), at(x + (len - 1) / 2, N), y, at(z, N)));
        x += len;
      }
    }
    // Side walls fill between them.
    for (const x of [X0, X1]) {
      let z = Z0 + 1;
      if (c % 2 === 0) {
        add(brick(1, 1, 3, color(x + z * 3), at(x, N), y, at(z, N)));
        z++;
      }
      while (z < Z1) {
        if (x === X1 && (c === 1 || c === 2) && z === 2) {
          z++;
          continue;
        }
        const len = z + 1 < Z1 && !(x === X1 && (c === 1 || c === 2) && z + 1 === 2) ? 2 : 1;
        add(brick(1, len, 3, color(x * 5 + z), at(x, N), y, at(z + (len - 1) / 2, N)));
        z += len;
      }
    }
  }
  // Door with a knob, windows with clear panes.
  add(
    merge([
      rbox(2 * PITCH - 0.03, 3 * BRICK - 0.02, PITCH * 0.5, BRICK_COLORS.reddishBrown, { x: at(6.5, N), y: base + 1.5 * BRICK, z: at(Z1, N) }, 0.01),
      sphere(0.02, BRICK_COLORS.yellow, { x: at(7, N), y: base + 1.4 * BRICK, z: at(Z1, N) + PITCH * 0.28 }, 8, 6),
    ]),
  );
  const pane = (x, z, w, d) =>
    merge([
      rbox(w, 2 * BRICK - 0.01, d, BRICK_COLORS.white, { x, y: base + 2 * BRICK, z }, 0.008),
      rbox(w * 0.8, 2 * BRICK * 0.8, d * 1.15, BRICK_COLORS.transClear, { x, y: base + 2 * BRICK, z }, 0.004),
      rbox(0.012, 2 * BRICK * 0.8, d * 1.2, BRICK_COLORS.white, { x, y: base + 2 * BRICK, z }, 0.002),
    ]);
  add(pane(at(4.5, N), at(Z1, N), 2 * PITCH - 0.01, PITCH * 0.6));
  add(pane(at(X1, N), at(2, N), PITCH * 0.6, PITCH - 0.01));

  // Roof: slope bricks on both sides with a ridge, in team colour.
  const top = base + 4 * BRICK;
  const roofW = X1 - X0 + 3;
  const roofX = at((X0 + X1) / 2, N);
  add(slope(roofW, 2, tc.main, roofX, top, at(Z1 - 0.5, N) + PITCH, 0));
  add(slope(roofW, 2, tc.main, roofX, top, at(Z0 + 0.5, N) - PITCH, Math.PI));
  add(brick(roofW, 1, 3, tc.dark, roofX, top, at(2, N), { studs: false }));
  add(slope(roofW, 2, tc.main, roofX, top + BRICK, at(2.5, N), 0));
  add(slope(roofW, 2, tc.main, roofX, top + BRICK, at(1.5, N), Math.PI));
  add(brick(roofW, 1, 1, tc.dark, roofX, top + 2 * BRICK, at(2, N)));
  // Chimney.
  for (let k = 0; k < 3; k++) add(brick(1, 1, 3, BRICK_COLORS.darkGrey, at(8, N), top + k * BRICK, at(1, N), { studs: k === 2 }));

  // Crops: rows of green plants and golden wheat.
  for (let z = 1; z < 9; z++) {
    for (const x of [0.6, 2.4]) {
      if ((z + Math.round(x)) % 2) {
        add(merge([cyl(0.012, 0.012, 0.12, 6, BRICK_COLORS.darkGreen, { x: at(x, N), y: base + 0.06, z: at(z, N) }), sphere(0.07, BRICK_COLORS.brightGreen, { x: at(x, N), y: base + 0.13, z: at(z, N), sy: 0.8 }, 10, 6)]));
      } else {
        add(merge([0, 1, 2].map((k) => cyl(0.018, 0.018, 0.2, 6, BRICK_COLORS.yellow, { x: at(x, N) + (k - 1) * 0.035, y: base + 0.1, z: at(z, N) + (k % 2) * 0.03 }))));
      }
    }
  }
  // Yard: a hay bale and a white fence along the front.
  add(roundBrick(3, BRICK_COLORS.yellow, at(8.5, N), base, at(7, N)));
  add(roundBrick(3, BRICK_COLORS.yellow, at(7.3, N), base, at(7.6, N)));
  for (let x = 0; x < N; x += 2) {
    add(
      merge([
        rbox(2 * PITCH - 0.01, 0.03, 0.03, BRICK_COLORS.white, { x: at(x + 0.5, N), y: base + 0.17, z: at(9, N) }, 0.006),
        rbox(2 * PITCH - 0.01, 0.03, 0.03, BRICK_COLORS.white, { x: at(x + 0.5, N), y: base + 0.08, z: at(9, N) }, 0.006),
        rbox(0.05, 0.22, 0.05, BRICK_COLORS.white, { x: at(x, N), y: base + 0.11, z: at(9, N) }, 0.008),
      ]),
    );
  }
  return pieces;
}

// Every model as one merged geometry whose vertices run in building order, so
// drawing only the first `ends[n - 1]` vertices shows the first n pieces.
const MODELS = {};
function model(type, faction, owner) {
  const key = `${type}:${faction}:${owner}`;
  if (!(key in MODELS)) {
    const d = type === 'farm' && faction === 'human' ? { pieces: farmPieces(owner), height: PLATE + 6 * BRICK, smoke: [[at(8, 10), PLATE + 7.2 * BRICK, at(1, 10)]] } : design(type, faction, owner);
    if (d) {
      let n = 0;
      const ends = d.pieces.map((g) => (n += g.attributes.position.count));
      const geometry = merge(d.pieces);
      geometry.computeBoundingSphere();
      for (const g of d.pieces) if (g !== geometry) g.dispose();
      MODELS[key] = { geometry, ends, height: d.height, smoke: d.smoke, gun: d.gun, movers: d.movers || [] };
    } else MODELS[key] = null;
  }
  return MODELS[key];
}

// The geometry with only its first pieces drawn; shares the vertex buffers.
function partialGeometry(m) {
  const g = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(m.geometry.attributes)) g.setAttribute(name, attr);
  g.boundingSphere = m.geometry.boundingSphere;
  return g;
}

export class BrickBuildingLayer {
  constructor(ctx) {
    this.ctx = ctx;
    this.mat = plastic(ctx.fog, { key: 'brick-buildings' });
    // Oil: glossy, but dull enough to stay black in the sun.
    this.slickMat = plastic(ctx.fog, { key: 'brick-slick', roughness: 0.5, clearcoat: 0 });
    this.slickMat.specularIntensity = 0.3;
    // Unlit, for molten metal, flames and runes.
    this.glowMat = ctx.fog.patch(new THREE.MeshBasicMaterial({ vertexColors: true }), { key: 'brick-glow' });
    this.group = new THREE.Group();
    ctx.scene.add(this.group);
    this.models = new Map();
  }

  modelOf(b) {
    return model(b.type, factionOf(this.ctx.game, b.owner), b.owner);
  }

  metrics(b) {
    return { height: this.modelOf(b)?.height ?? 1.5 };
  }

  /** A see-through copy for the placement preview. */
  ghostGeometry(type, owner) {
    const m = model(type, factionOf(this.ctx.game, owner), owner);
    if (!m) return null;
    const extras = [...(m.gun ? [m.gun] : []), ...m.movers];
    if (!extras.length) return m.geometry;
    return (m.ghost ??= merge([m.geometry, ...extras.map((p) => p.geometry.clone().translate(...p.at))]));
  }

  sync(frame, clock) {
    const { game } = this.ctx;
    const dt = Math.min(0.1, frame.dt || 0);
    const seen = new Set();
    for (const b of game.buildings) {
      if (!this.ctx.visible(b)) continue;
      const m = this.modelOf(b);
      if (!m) continue;
      seen.add(b.id);
      let rec = this.models.get(b.id);
      if (!rec) {
        rec = { mesh: new THREE.Mesh(m.geometry, b.def.flat ? this.slickMat : this.mat), shown: m.ends.length };
        rec.mesh.castShadow = !b.def.flat;
        rec.mesh.receiveShadow = true;
        const cx = b.x + b.size / 2;
        const cz = b.y + b.size / 2;
        rec.mesh.position.set(cx, this.ctx.siteHeight(b.x, b.y, b.size), cz);
        this.group.add(rec.mesh);
        this.models.set(b.id, rec);
        if (m.gun) this.mountGun(rec, m.gun, b);
        rec.movers = m.movers.map((p) => {
          const mesh = new THREE.Mesh(p.geometry, p.glow ? this.glowMat : rec.mesh.material);
          mesh.position.set(...p.at).add(rec.mesh.position);
          mesh.castShadow = !p.glow && !b.def.flat;
          mesh.receiveShadow = !p.glow;
          this.group.add(mesh);
          return mesh;
        });
      }
      // Assemble: show as many pieces as construction allows.
      const all = m.ends.length;
      const want = b.constructing ? Math.max(1, Math.floor(all * b.progress)) : all;
      if (want !== rec.shown) {
        if (want >= all) rec.mesh.geometry = m.geometry;
        else {
          rec.partial ??= partialGeometry(m);
          rec.partial.setDrawRange(0, m.ends[want - 1]);
          rec.mesh.geometry = rec.partial;
        }
        // Each new piece lands with a tiny hop of the whole model.
        rec.hop = 1;
        rec.shown = want;
      }
      rec.hop = Math.max(0, (rec.hop || 0) - dt * 6);
      rec.mesh.scale.y = 1 + rec.hop * 0.012;
      this.emitSmoke(b, m, rec.mesh.position.y, dt);
      if (rec.gun) this.aimGun(rec, m.gun, b, dt);
      m.movers.forEach((p, i) => {
        rec.movers[i].visible = !b.constructing || b.progress > 0.92;
        p.move?.(rec.movers[i], clock, b);
      });
    }
    for (const [id, rec] of this.models) {
      if (seen.has(id)) continue;
      rec.mesh.removeFromParent();
      rec.gun?.removeFromParent();
      for (const mesh of rec.movers) mesh.removeFromParent();
      this.models.delete(id);
    }
  }

  mountGun(rec, gun, b) {
    rec.gun = new THREE.Mesh(gun.geometry, this.mat);
    rec.gun.rotation.order = 'YXZ';
    rec.gun.castShadow = true;
    rec.gun.receiveShadow = true;
    rec.cooldown = b.cooldown;
    rec.recoil = 0;
    this.group.add(rec.gun);
  }

  /** Turns the gun toward its target and kicks it back when it fires. */
  aimGun(rec, gun, b, dt) {
    const g = rec.gun;
    g.visible = !b.constructing || b.progress > 0.9;
    const fired = b.cooldown > rec.cooldown + 0.01;
    rec.cooldown = b.cooldown;
    const t = b.target ? this.ctx.game.get(b.target) : null;
    if (t) {
      const [x, y] = t.kind === 'building' ? [t.px, t.py] : [t.x, t.y];
      const d = Math.atan2(x / TILE - rec.mesh.position.x, y / TILE - rec.mesh.position.z) - g.rotation.y;
      const turn = Math.atan2(Math.sin(d), Math.cos(d));
      g.rotation.y += fired ? turn : turn * Math.min(1, dt * 8);
    }
    rec.recoil = fired ? 1 : Math.max(0, rec.recoil - dt * 2.4);
    const kick = rec.recoil * rec.recoil;
    const dx = Math.sin(g.rotation.y);
    const dz = Math.cos(g.rotation.y);
    g.position.set(gun.at[0] - dx * 0.14 * kick, gun.at[1], gun.at[2] - dz * 0.14 * kick).add(rec.mesh.position);
    g.rotation.x = -0.1 * kick;
    if (fired) this.muzzleFlash(g.position.x + dx * gun.muzzle[1], g.position.y + gun.muzzle[0], g.position.z + dz * gun.muzzle[1], dx, dz);
  }

  muzzleFlash(x, y, z, dx, dz) {
    const { smoke, glow } = this.ctx.particles;
    const near = (k) => (Math.random() - 0.5) * k;
    for (let i = 0; i < 7; i++) {
      const v = 0.4 + Math.random() * 1.8;
      glow.emit({ x, y, z, vx: dx * v + near(0.5), vy: v * 0.5, vz: dz * v + near(0.5), life: 0.14 + Math.random() * 0.14, size: 0.65, size1: 0.1, color: [1, 0.75, 0.35, 1], color1: [1, 0.3, 0.05, 0], drag: 2 });
      smoke.emit({ x, y, z, vx: dx * v * 0.8 + near(0.4), vy: 0.3 + v * 0.35, vz: dz * v * 0.8 + near(0.4), life: 0.9 + Math.random() * 0.7, size: 0.26, size1: 0.8, color: [0.88, 0.87, 0.84, 0.6], color1: [0.95, 0.95, 0.95, 0], drag: 1.6 });
    }
  }

  emitSmoke(b, m, ground, dt) {
    if (b.constructing || !dt) return;
    const { smoke, glow } = this.ctx.particles;
    const cx = b.x + b.size / 2;
    const cz = b.y + b.size / 2;
    // Chimneys puff harder while the building is busy.
    const rate = b.queue.length ? 3.2 : 1.1;
    for (const [x, y, z] of m.smoke || []) {
      if (Math.random() < rate * dt) {
        smoke.emit({ x: cx + x, y: ground + y, z: cz + z, vx: 0.12, vy: 0.55, life: 2.6, size: 0.18, size1: 0.6, color: [0.85, 0.85, 0.85, 0.5], color1: [0.9, 0.9, 0.9, 0], drag: 0.2 });
      }
    }
    // Burning when badly damaged.
    if (b.owner >= 0 && b.hp < b.maxHp * 0.5 && Math.random() < 9 * dt) {
      const x = cx + (Math.random() - 0.5) * b.size * 0.6;
      const z = cz + (Math.random() - 0.5) * b.size * 0.6;
      const y = ground + m.height * 0.55;
      glow.emit({ x, y, z, vy: 1.2, life: 0.6, size: 0.5, size1: 0.1, color: [1, 0.6, 0.2, 1], color1: [1, 0.2, 0.05, 0] });
      smoke.emit({ x, y: y + 0.3, z, vy: 0.8, life: 2, size: 0.4, size1: 1.2, color: [0.2, 0.2, 0.2, 0.6], color1: [0.35, 0.35, 0.35, 0] });
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.mat.dispose();
    this.glowMat.dispose();
    this.slickMat.dispose();
  }
}
