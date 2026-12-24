// How the bigger units end: ships list and go under, flyers fall out of the
// sky, siege engines break into planks. Also the planks and casks that float
// where something went down. Everything here returns the { update, remove }
// records the effects layer keeps for each game effect.

import * as THREE from 'three';
import { PLAYER, T, UNITS } from '../config.js';
import { CREAM, LAMP, LEAF, leaf, MOSS, PINK, tube, WOOD, WOOD_DARK, WOOD_LIGHT } from './elf-unit-kit.js';
import { box, cyl, merge, mix, torus } from './geo.js';
import { SWATCH, teamColors } from './palette.js';
import { createUnitModel } from './units.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const FOAM = [0.93, 0.98, 1];

/** True where the middle of (wx, wz)'s tile is water. */
export const isWet = (ctx, wx, wz) => ctx.game.map.get(Math.floor(wx), Math.floor(wz)) === T.WATER;

const factionOf = (layer, e) => e.faction || layer.ctx.game.players[e.owner ?? PLAYER]?.faction;
const modelOf = (layer, e) => createUnitModel(e.unitType, e.owner ?? PLAYER, layer.ctx.palette, factionOf(layer, e));

/** The way it was facing, or a repeatable guess. */
function heading(layer, e, wx, wz) {
  return layer.ctx.layers.units.lastYaw?.(e.unitType, e.owner ?? PLAYER, wx, wz) ?? (((e.x * 13 + e.y * 7) % 100) / 100) * Math.PI * 2;
}

/** Loose parts every wreck may use: a plank, a cask, a wheel. */
export function pieces(layer) {
  return (layer.wreckGeos ??= {
    plank: layer.own(merge([box(0.52, 0.05, 0.11, mix(SWATCH.wood, SWATCH.woodLight, 0.4)), box(0.03, 0.054, 0.114, SWATCH.woodDark, { x: 0.2 })])),
    cask: layer.own(merge([cyl(0.085, 0.085, 0.24, 8, SWATCH.wood, { rz: Math.PI / 2 }), cyl(0.09, 0.09, 0.03, 8, SWATCH.ironDark, { x: 0.07, rz: Math.PI / 2 }), cyl(0.09, 0.09, 0.03, 8, SWATCH.ironDark, { x: -0.07, rz: Math.PI / 2 })])),
    wheel: layer.own(merge([torus(0.17, 0.03, 5, 12, SWATCH.woodDark), box(0.3, 0.035, 0.03, SWATCH.wood), box(0.035, 0.3, 0.03, SWATCH.wood), cyl(0.045, 0.045, 0.07, 7, SWATCH.ironDark, { rx: Math.PI / 2 })])),
  });
}

/** What the elves' things come apart into: a leaf, feather or shard that takes any color, a twig and a slice of log. */
function elfPieces(layer) {
  return (layer.elfWreckGeos ??= {
    chip: layer.own(leaf(0.24, 0.46, ['#ffffff', '#e4e4e0'], { bend: 0.14, stem: 0.4 }).translate(0, 0.23, -0.05).rotateX(-Math.PI / 2)),
    twig: layer.own(tube([[-0.26, 0, 0], [0.02, 0.03, 0.04], [0.28, 0, -0.03]], [0.035, 0.04, 0.02], 5, (i) => (i % 5 ? WOOD : WOOD_DARK))),
    slice: layer.own(merge([cyl(0.18, 0.18, 0.07, 9, WOOD_DARK, { rx: Math.PI / 2 }), cyl(0.15, 0.15, 0.076, 9, WOOD_LIGHT, { rx: Math.PI / 2 }), cyl(0.04, 0.04, 0.12, 5, WOOD, { rx: Math.PI / 2 })])),
  });
}

/** The colors of those shards, by what it was that broke. */
const SHARDS = {
  catapult: [MOSS, LEAF, WOOD_LIGHT],
  tanker: [MOSS, LEAF, PINK],
  transport: [MOSS, LEAF, LEAF],
  destroyer: ['#f6f4ec', '#d5d8d4', '#f6f4ec'],
  battleship: ['#f6f4ec', '#93a3ae', LAMP],
  diver: [CREAM, '#a4643a', CREAM],
};

/**
 * Planks and casks bobbing on the water within `radius` of (wx, wz).
 * update(t, under): t seconds since the start, `under` 0..1 as they go down.
 * With `shards`, a list of colors, it is what is left of something of the elves'.
 */
export function flotsam(layer, wx, wz, radius, n, rnd, tint, shards = null) {
  const { ctx } = layer;
  const [flat, round] = shards ? [elfPieces(layer).chip, elfPieces(layer).twig] : [pieces(layer).plank, pieces(layer).cask];
  const planks = new THREE.InstancedMesh(flat, ctx.palette.matte, n);
  const casks = new THREE.InstancedMesh(round, ctx.palette.matte, Math.ceil(n / 5));
  const all = [];
  for (const [mesh, base] of [[planks, 0], [casks, 100]]) {
    for (let i = 0; i < mesh.count; i++) {
      const a = rnd(base + i) * Math.PI * 2;
      const r = Math.sqrt(rnd(base + i + 40)) * radius;
      const x = wx + Math.cos(a) * r;
      const z = wz + Math.sin(a) * r;
      // Pieces that would lie on dry land are left out.
      all.push({ mesh, i, a, x, z, wet: isWet(ctx, x, z), turn: rnd(base + i + 60) * 6.28, size: 0.75 + rnd(base + i + 80) * 0.7 });
      mesh.setColorAt(i, layer._c.set(mesh === casks ? 0xffffff : i % 4 === 0 && tint ? tint : (shards?.[i % shards.length] ?? 0xffffff)).multiplyScalar(0.55 + rnd(base + i + 20) * 0.45));
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    layer.group.add(mesh);
  }
  const e = new THREE.Euler();
  return {
    meshes: [planks, casks],
    update(t, under = 0) {
      const show = layer.visibleAt(wx, wz);
      planks.visible = show;
      casks.visible = show;
      if (!show) return;
      for (const p of all) {
        // Drift apart slowly and ride the swell.
        const out = 1 - Math.exp(-t * 0.25);
        const x = p.x + Math.cos(p.a) * out * 0.35;
        const z = p.z + Math.sin(p.a) * out * 0.35;
        const y = ctx.surfaceAt(x, z) + Math.sin(t * 1.5 + p.turn) * 0.025 - under * 0.4;
        layer._q.setFromEuler(e.set(Math.sin(t * 1.2 + p.turn) * 0.1, p.turn + t * 0.05, Math.cos(t * 1.05 + p.turn) * 0.1));
        layer._m.compose(layer._v.set(x, y, z), layer._q, layer._s.setScalar(p.wet ? p.size : 0));
        p.mesh.setMatrixAt(p.i, layer._m);
      }
      layer._s.setScalar(1);
      planks.instanceMatrix.needsUpdate = true;
      casks.instanceMatrix.needsUpdate = true;
    },
    remove() {
      for (const mesh of [planks, casks]) {
        mesh.removeFromParent();
        mesh.dispose();
      }
    },
  };
}

/** Lists to one side, fills and slides under bow or stern first. */
export function sinkShip(layer, e, wx, wz, rnd) {
  const { ctx } = layer;
  const { smoke } = ctx.particles;
  const m = ctx.layers.units.metrics({ type: e.unitType, faction: ctx.game.players[e.owner ?? PLAYER]?.faction });
  const long = m.radius;
  const sea = ctx.surfaceAt(wx, wz);
  const holder = new THREE.Group();
  const model = modelOf(layer, e);
  holder.add(model);
  holder.position.set(wx, sea, wz);
  holder.rotation.y = heading(layer, e, wx, wz);
  layer.group.add(holder);
  const side = rnd(1) < 0.5 ? 1 : -1;
  const end = rnd(2) < 0.5 ? 1 : -1;
  const DOWN = 4.6;
  const bits = flotsam(layer, wx, wz, long * 0.8, Math.round(5 + long * 4), rnd, teamColors(e.owner ?? PLAYER).main, factionOf(layer, e) === 'elf' ? SHARDS[e.unitType] : null);
  if (layer.visibleAt(wx, wz)) layer.blast(wx, wz, 0.55 + long * 0.35, undefined, undefined, 0.35);
  return {
    update: (fx, dt) => {
      const seen = layer.visibleAt(wx, wz);
      const k = clamp01(fx.t / DOWN);
      holder.visible = seen && k < 1;
      model.rotation.z = side * 0.62 * (1 - (1 - clamp01(k * 1.7)) ** 2);
      model.rotation.x = end * (0.12 * k + 0.68 * k * k);
      model.position.y = -0.16 * k - (m.height + long * 0.7) * k ** 3.2;
      const left = fx.life - fx.t;
      bits.update(fx.t, Math.max(clamp01(1 - (fx.t - 0.7) / 0.6), clamp01((5 - left) / 5)));
      if (!seen || dt <= 0) return;
      // Air boils up round the hull until it has gone, and a little after.
      const boil = k < 1 ? 0.35 + k * 0.9 : clamp01(1 - (fx.t - DOWN) / 1.2);
      for (let i = Math.random() < dt * 60 * boil ? 2 : 0; i > 0; i--) {
        const a = Math.random() * 6.28;
        const r = Math.sqrt(Math.random()) * long * (1 - k * 0.45);
        smoke.emit({ x: wx + Math.cos(a) * r, y: sea + 0.05, z: wz + Math.sin(a) * r, vx: Math.cos(a) * 0.35, vy: 0.12 + Math.random() * 0.3, vz: Math.sin(a) * 0.35, life: 0.8 + Math.random() * 0.6, size: 0.16, size1: 0.55, color: [...FOAM, 0.75], color1: [...FOAM, 0], drag: 1.2 });
      }
      if (k < 0.75 && Math.random() < dt * 16) smoke.emit({ x: wx + (Math.random() - 0.5) * long * 0.7, y: sea + 0.5, z: wz + (Math.random() - 0.5) * long * 0.7, vx: 0.2, vy: 0.9, life: 1.8, size: 0.4, size1: 1.3, color: [0.16, 0.15, 0.15, 0.7], color1: [0.36, 0.35, 0.34, 0], drag: 0.3 });
    },
    remove: () => {
      holder.removeFromParent();
      bits.remove();
    },
  };
}

/** Tumbles down and either lies where it fell or goes under. */
export function dropFlyer(layer, e, wx, wz, rnd) {
  const { ctx } = layer;
  const { smoke } = ctx.particles;
  const holder = new THREE.Group();
  const model = modelOf(layer, e);
  model.position.y = -0.3; // so that it turns about its middle
  holder.add(model);
  layer.group.add(holder);
  const yaw = heading(layer, e, wx, wz);
  const ground = ctx.surfaceAt(wx, wz);
  const high = ctx.baseOf({ def: UNITS[e.unitType], x: e.x, y: e.y }) - ground + 0.1;
  const wet = isWet(ctx, wx, wz);
  const FALL = 0.8;
  const side = rnd(3) < 0.5 ? 1 : -1;
  let down = false;
  return {
    update: (fx, dt) => {
      const seen = layer.visibleAt(wx, wz);
      const k = clamp01(fx.t / FALL);
      const left = fx.life - fx.t;
      let sink = left < 4 ? (4 - left) / 4 : 0;
      if (wet) sink = clamp01((fx.t - FALL) / 2.2);
      holder.visible = seen && sink < 1;
      holder.position.set(wx, ground + 0.24 + high * (1 - k * k) - sink * 1.3, wz);
      holder.rotation.set((1 - k) * k * 2.4, yaw + k * 3.4, side * (2.75 * k + (wet ? sink * 0.3 : 0)), 'YXZ');
      if (seen && k < 1 && Math.random() < dt * 40) smoke.emit({ x: wx + (Math.random() - 0.5) * 0.8, y: holder.position.y + 0.3, z: wz, vy: -0.3, life: 1.3, size: 0.09, size1: 0.07, color: [0.95, 0.92, 0.85, 0.9], color1: [0.95, 0.92, 0.85, 0], drag: 1.5 });
      if (k >= 1 && !down) {
        down = true;
        if (!seen) return;
        if (wet) layer.splash(wx, wz, 1.1);
        else layer.dust(wx, wz, 1.4);
      }
    },
    remove: () => holder.removeFromParent(),
  };
}

/** A siege engine comes apart: beams, wheels and a cloud of dust. */
export function breakUp(layer, e, wx, wz, rnd) {
  const { ctx } = layer;
  const elf = factionOf(layer, e) === 'elf';
  const [beam, wheel] = elf ? [elfPieces(layer).twig, elfPieces(layer).slice] : [pieces(layer).plank, pieces(layer).wheel];
  // Beams, wheels and, of a sapling, its leaves.
  const planks = new THREE.InstancedMesh(beam, ctx.palette.matte, elf ? 9 : 18);
  const wheels = new THREE.InstancedMesh(wheel, ctx.palette.matte, 4);
  const leaves = elf ? new THREE.InstancedMesh(elfPieces(layer).chip, ctx.palette.matte, 12) : null;
  const meshes = leaves ? [planks, wheels, leaves] : [planks, wheels];
  const tc = teamColors(e.owner ?? PLAYER);
  for (let i = 0; i < planks.count; i++) planks.setColorAt(i, layer._c.set(!elf && i % 6 === 2 ? tc.main : 0xffffff).multiplyScalar(0.6 + rnd(i) * 0.4));
  for (let i = 0; i < 4; i++) wheels.setColorAt(i, layer._c.set(0xffffff));
  for (let i = 0; leaves && i < leaves.count; i++) leaves.setColorAt(i, layer._c.set(i % 4 === 2 ? tc.main : SHARDS.catapult[i % 3]).multiplyScalar(0.75 + rnd(i) * 0.25));
  const all = meshes.flatMap((mesh) => Array.from({ length: mesh.count }, (_, i) => [mesh, i]));
  const off = layer.fling(
    { meshes, count: all.length, at: (i) => all[i], scale: [0.85, 0.5] },
    wx,
    wz,
    { radius: 0.45, rise: 0.8, speed: 1.0, lift: 2.6, life: Math.max(3, e.life - 0.2) },
  );
  if (layer.visibleAt(wx, wz)) {
    layer.dust(wx, wz, 1.2);
    layer.sparks(wx, wz);
  }
  return {
    update: (fx, dt) => {
      const seen = layer.visibleAt(wx, wz);
      for (const mesh of meshes) mesh.visible = seen;
      off.update(fx, dt);
    },
    remove: off.remove,
  };
}

/** What a building leaves on the water. */
export function floatingRubble(layer, e, wx, wz, rnd) {
  const { ctx } = layer;
  const size = e.size || 3;
  const bits = flotsam(layer, wx, wz, size * 0.5, Math.round(size * 7), rnd, null);
  return {
    update: (fx) => {
      const left = fx.life - fx.t;
      bits.update(fx.t, clamp01((8 - left) / 8));
      if (fx.t < 9 && Math.random() < 0.1 && layer.visibleAt(wx, wz)) {
        ctx.particles.smoke.emit({ x: wx + (Math.random() - 0.5) * size * 0.6, y: ctx.surfaceAt(wx, wz) + 0.15, z: wz + (Math.random() - 0.5) * size * 0.6, vx: 0.15, vy: 0.5, life: 2.4, size: 0.4, size1: 1.3, color: [0.4, 0.4, 0.4, 0.45], color1: [0.5, 0.5, 0.5, 0], drag: 0.3 });
      }
    },
    remove: bits.remove,
  };
}

