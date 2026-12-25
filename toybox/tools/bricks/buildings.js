// Brick-built buildings. Each model is an ordered list of pieces, foundation
// first and roof last, so a building under construction assembles itself
// brick by brick as progress rises. The human farm is here; every other
// design comes from architecture.js. A design's `movers` (a bell, a pump, molten
// metal) are meshes of their own that appear once the rest is up. A town hall
// that becomes a keep is taken down to its walls and put together again as one.

import * as THREE from 'three';
import { TILE } from '../../../src/config.js';
import { teamColors } from '../../../src/three/palette.js';
import { hash } from '../../../src/three/geo.js';
import { BRICK, BRICK_COLORS, PITCH, PLATE, brick, cyl, merge, plastic, rbox, roundBrick, slope, sphere } from './kit.js';
import { BRICK_LOOKS, lawnSwap } from './seasons.js';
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
function model(type, faction, owner, keep = false) {
  const key = `${type}:${faction}:${owner}:${keep}`;
  if (!(key in MODELS)) {
    const d = type === 'farm' && faction === 'human' ? { pieces: farmPieces(owner), height: PLATE + 6 * BRICK, smoke: [[at(8, 10), PLATE + 7.2 * BRICK, at(1, 10)]] } : design(type, faction, owner, keep);
    if (d) {
      let n = 0;
      const ends = d.pieces.map((g) => (n += g.attributes.position.count));
      const geometry = merge(d.pieces);
      geometry.computeBoundingSphere();
      for (const g of d.pieces) if (g !== geometry) g.dispose();
      MODELS[key] = { geometry, ends, height: d.height, smoke: d.smoke, gun: d.gun, movers: d.movers || [], halos: d.halos || [] };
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

const REBUILD = 1.2; // seconds a town hall takes to become a keep
const STANDING = 0.35; // the share of its pieces it starts from

export class BrickBuildingLayer {
  constructor(ctx) {
    this.ctx = ctx;
    this.mat = ctx.fog.patch(plastic(ctx.fog), { key: 'brick-buildings', beginVertex: lawnSwap(BRICK_LOOKS[ctx.season]) });
    // Oil: glossy, but dull enough to stay black in the sun.
    this.slickMat = plastic(ctx.fog, { key: 'brick-slick', roughness: 0.5, clearcoat: 0 });
    this.slickMat.specularIntensity = 0.3;
    // Unlit, for molten metal, flames and runes.
    this.glowMat = ctx.fog.patch(new THREE.MeshBasicMaterial({ vertexColors: true }), { key: 'brick-glow' });
    this.glassMat = plastic(ctx.fog, { key: 'brick-glass', roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.2 });
    this.glassMat.depthWrite = false;
    this.group = new THREE.Group();
    ctx.scene.add(this.group);
    this.records = new Map();
    this.fallen = []; // the last few buildings that went: { x, z, height }
  }

  modelOf(b) {
    // In the bedroom gold comes out of a piggy bank.
    const type = this.ctx.room && b.type === 'goldmine' ? 'piggybank' : b.type;
    return model(type, factionOf(this.ctx.game, b.owner), b.owner, b.tier === 2);
  }

  /** How tall the building was that has just gone from (x, z), if it was seen. */
  fallenHeight(x, z) {
    return this.fallen.findLast((f) => f.x === x && f.z === z)?.height;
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
      let rec = this.records.get(b.id);
      if (rec && rec.model !== m) {
        this.takeDown(b.id, rec);
        rec = this.putUp(b, m);
        rec.rebuilt = STANDING;
        this.rebuildDust(rec, b.size);
      }
      rec ??= this.putUp(b, m);
      // Assemble: show as many pieces as construction allows.
      const all = m.ends.length;
      rec.rebuilt = Math.min(1, rec.rebuilt + (dt / REBUILD) * (1 - STANDING));
      const done = b.constructing ? b.progress : rec.rebuilt;
      const want = Math.min(all, Math.max(1, Math.floor(all * done)));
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
        rec.movers[i].visible = done > 0.92;
        p.move?.(rec.movers[i], clock, b);
      });
    }
    for (const [id, rec] of this.records) {
      if (seen.has(id)) continue;
      const { x, z } = rec.mesh.position;
      this.fallen.push({ x, z, height: rec.model.height });
      if (this.fallen.length > 8) this.fallen.shift();
      this.takeDown(id, rec);
    }
  }

  /** Puts the meshes of a building in the scene. */
  putUp(b, m) {
    const rec = { model: m, mesh: new THREE.Mesh(m.geometry, b.def.flat ? this.slickMat : this.mat), shown: m.ends.length, rebuilt: 1 };
    rec.mesh.castShadow = !b.def.flat;
    rec.mesh.receiveShadow = true;
    rec.mesh.position.set(b.x + b.size / 2, this.ctx.siteHeight(b.x, b.y, b.size), b.y + b.size / 2);
    this.group.add(rec.mesh);
    this.records.set(b.id, rec);
    if (m.gun) this.mountGun(rec, m.gun, b);
    rec.movers = m.movers.map((p) => {
      const mesh = new THREE.Mesh(p.geometry, p.glow ? this.glowMat : p.glass ? this.glassMat : rec.mesh.material);
      mesh.position.set(...p.at).add(rec.mesh.position);
      mesh.castShadow = !p.glow && !p.glass && !b.def.flat;
      mesh.receiveShadow = !p.glow;
      this.group.add(mesh);
      return mesh;
    });
    return rec;
  }

  takeDown(id, rec) {
    rec.mesh.removeFromParent();
    rec.gun?.removeFromParent();
    for (const mesh of rec.movers) mesh.removeFromParent();
    this.records.delete(id);
  }

  /** Builders' dust, and gold plates flying, as a town hall becomes a keep. */
  rebuildDust(rec, size) {
    const { bits } = this.ctx;
    const { x, y, z } = rec.mesh.position;
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      const [dx, dz] = [Math.cos(a), Math.sin(a)];
      const r = size * 0.5;
      if (i % 2) bits?.puff(x + dx * r, y + 0.2, z + dz * r, { vx: dx * 0.9, vz: dz * 0.9, vy: 0.5 + Math.random(), size1: 0.34, life: 1.1 + Math.random() * 0.4 });
      else bits?.emit('disc', { x: x + dx * r * 0.7, y: y + 1 + Math.random(), z: z + dz * r * 0.7, vx: dx * 1.6, vz: dz * 1.6, vy: 2.5 + Math.random() * 2, gravity: 7, life: 1.2, size: 0.18, spin: 8, color: i % 4 ? BRICK_COLORS.yellow : BRICK_COLORS.lightGrey });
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
    for (const [x, y, z, tint = [0.85, 0.85, 0.85, 0.5]] of m.smoke || []) {
      if (Math.random() < rate * dt) {
        smoke.emit({ x: cx + x, y: ground + y, z: cz + z, vx: 0.12, vy: 0.55, life: 2.6, size: 0.18, size1: 0.6, color: tint, color1: [0.9, 0.9, 0.9, 0], drag: 0.2 });
      }
    }
    // Lamplight: soft glows that overlap, so together they flicker gently.
    for (const { at, size, color } of m.halos) {
      if (Math.random() < 3.5 * dt) glow.emit({ x: cx + at[0], y: ground + at[1], z: cz + at[2], life: 1.6, size: size * 0.85, size1: size * (1 + Math.random() * 0.2), color, color1: [color[0], color[1], color[2], 0] });
    }
    // Burning when badly damaged.
    if (b.owner >= 0 && b.hp < b.maxHp * 0.5 && Math.random() < 9 * dt) {
      const x = cx + (Math.random() - 0.5) * b.size * 0.6;
      // A keep's own tower would hide a fire behind it.
      const z = cz + (Math.random() - (b.tier === 2 ? 0.1 : 0.5)) * b.size * 0.6;
      const y = ground + m.height * 0.55;
      glow.emit({ x, y, z, vy: 1.2, life: 0.6, size: 0.5, size1: 0.1, color: [1, 0.6, 0.2, 1], color1: [1, 0.2, 0.05, 0] });
      smoke.emit({ x, y: y + 0.3, z, vy: 0.8, life: 2, size: 0.4, size1: 1.2, color: [0.2, 0.2, 0.2, 0.6], color1: [0.35, 0.35, 0.35, 0] });
    }
  }

  dispose() {
    this.group.removeFromParent();
    this.mat.dispose();
    this.glowMat.dispose();
    this.glassMat.dispose();
    this.slickMat.dispose();
  }
}
