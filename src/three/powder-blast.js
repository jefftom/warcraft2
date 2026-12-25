// How a powder keg ends: the big cartoon bang when it goes off, and the spill
// when somebody stops it in time. Like wrecks.js and spells.js, each function
// draws one game effect and returns the { update, remove } record the effects
// layer keeps. The brick style has its own, in brick/powder.js.

import * as THREE from 'three';
import { PLAYER } from '../config.js';
import { box, cyl, ico, merge, mix, polys, torus } from './geo.js';
import { SWATCH, teamColors } from './palette.js';
import { looseKeg } from './powder.js';
import { around, clamp01, ease, wave } from './spells.js';
import { isWet, pieces } from './wrecks.js';

const STAVE = '#96562f';

/** The flash: a ragged star of `n` points in three layers, flat, facing +z. */
export function starGeometry(n = 11) {
  const list = [];
  for (const [r, z, color] of [[1, 0, '#ff7a18'], [0.76, 0.02, '#ffcf3a'], [0.48, 0.04, '#fffbe2']]) {
    const at = (i) => {
      const a = (i / (n * 2)) * Math.PI * 2;
      const d = r * (i % 2 ? 0.58 : 0.86 + 0.14 * Math.sin(i * 2.7));
      return [Math.sin(a) * d, Math.cos(a) * d, z];
    };
    for (let i = 0; i < n * 2; i++) list.push([color, [0, 0, z], at(i + 1), at(i)]);
  }
  return polys(list);
}

/** What flies out of a keg: curved staves, hoops and both lids, for `fling`. */
function kegPieces(layer, n, rnd) {
  const { ctx } = layer;
  const geos = (layer.kegGeos ??= {
    stave: layer.own(merge([box(0.2, 0.035, 0.11, STAVE), box(0.17, 0.034, 0.1, mix(STAVE, '#000000', 0.2), { x: 0.17, y: -0.022, rz: -0.26 }), box(0.17, 0.034, 0.1, mix(STAVE, '#ffffff', 0.12), { x: -0.17, y: -0.022, rz: 0.26 })])),
    hoop: layer.own(torus(0.21, 0.02, 4, 12, SWATCH.iron, { rx: Math.PI / 2 })),
    lid: layer.own(merge([cyl(0.18, 0.18, 0.04, 10, '#b9794a'), cyl(0.045, 0.045, 0.05, 7, SWATCH.ironDark)])),
  });
  const staves = new THREE.InstancedMesh(geos.stave, ctx.palette.matte, n);
  const hoops = new THREE.InstancedMesh(geos.hoop, ctx.palette.metal, 2);
  const lids = new THREE.InstancedMesh(geos.lid, ctx.palette.matte, 2);
  for (let i = 0; i < n; i++) staves.setColorAt(i, layer._c.setScalar(0.65 + rnd(i + 5) * 0.5));
  return { meshes: [staves, hoops, lids], count: n + 4, at: (i) => (i < n ? [staves, i] : i < n + 2 ? [hoops, i - n] : [lids, i - n - 2]), scale: [0.9, 0.45] };
}

/** A scorch mark `size` wide that follows the lie of the land, which is bumpy where rocks have stood. */
function scorchMark(layer, wx, wz, size) {
  const N = 8;
  const mesh = layer.decal(0x120e0a, 0.85);
  const geo = new THREE.PlaneGeometry(size, size, N, N).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  const c = Math.cos(wx * 7 + wz * 3);
  const s = Math.sin(wx * 7 + wz * 3);
  for (let i = 0; i < p.count; i++) {
    const x = wx + p.getX(i) * c - p.getZ(i) * s;
    const z = wz + p.getX(i) * s + p.getZ(i) * c;
    p.setXYZ(i, x, layer.ctx.surfaceAt(x, z) + 0.03, z);
  }
  mesh.geometry = geo;
  mesh.frustumCulled = false;
  layer.group.add(mesh);
  return mesh;
}

/**
 * The keg goes off: a star of a flash, a ring racing out, round puffs of fire
 * that cool and shrink away, smoke, and the staves flying in all directions.
 */
export function kegBlast(layer, e, wx, wz, rnd) {
  const { surfaceAt, particles, palette, rig } = layer.ctx;
  const { glow, smoke, spark } = particles;
  const size = e.size || 1.9;
  const y = surfaceAt(wx, wz);
  const wet = isWet(layer.ctx, wx, wz);

  const star = new THREE.Mesh((layer.starGeo ??= layer.own(starGeometry())), (layer.starMat ??= layer.own(new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, depthTest: false, depthWrite: false }))));
  star.position.set(wx, y + 0.7, wz);
  star.renderOrder = 13;
  star.frustumCulled = false;
  const spin = rnd(1) * 6;
  layer.group.add(star);
  const ring = wave(layer, wx, wz, size * 1.5, { color: 0xffa040, pale: 0xfff4cf, width: 0.2, rays: 13, solid: true });

  // Two storeys of puffs and one on top: a small, proud mushroom.
  const N = 17;
  const puffs = new THREE.InstancedMesh((layer.puffGeo ??= layer.own(ico(1, 2, '#ffffff'))), palette.matte, N);
  puffs.frustumCulled = false;
  const balls = [];
  for (let i = 0; i < N; i++) {
    const low = i < 9;
    const a = low ? (i / 9) * 6.283 + rnd(2) : (i / 7) * 6.283 + rnd(3);
    balls.push({ a, r: i === N - 1 ? 0 : low ? 0.42 : 0.24, y: i === N - 1 ? 0.62 : low ? 0.1 : 0.42, up: low ? 0.12 : 0.5, out: low ? 0.36 : 0.1, s: (low ? 0.24 : i === N - 1 ? 0.3 : 0.27) * (0.8 + 0.4 * rnd(i + 20)), late: rnd(i + 40) * 0.12, shade: 0.8 + rnd(i + 60) * 0.25 });
    puffs.setColorAt(i, layer._c.set(0xffffff));
  }
  layer.group.add(puffs);
  const HOT = new THREE.Color(2.6, 1.5, 0.45);
  const FLAME = new THREE.Color(1.5, 0.42, 0.08);
  const EMBER = new THREE.Color(0.55, 0.13, 0.05);

  const bits = layer.fling(kegPieces(layer, 14, rnd), wx, wz, { radius: 0.3, rise: 0.6, speed: 2.9, lift: 5.4, life: 1.7, each: (p, i, dt, t) => {
    // The first few trail smoke, like rockets.
    if (i % 3 === 0 && t < 0.75 && Math.random() < dt * 34) smoke.emit({ x: p.x, y: p.y, z: p.z, life: 0.5, size: 0.15, size1: 0.36, color: [0.5, 0.46, 0.42, 0.55], color1: [0.7, 0.68, 0.65, 0] });
  } });
  let scorch = null;
  if (!wet) {
    scorch = scorchMark(layer, wx, wz, size * 2);
  } else layer.splash(wx, wz, 1.3);
  glow.emit({ x: wx, y: y + 0.6, z: wz, life: 0.2, size: size * 2.6, size1: size * 1.2, color: [1, 0.72, 0.3, 0.8], color1: [1, 0.35, 0.08, 0] });
  for (let i = 0; i < 40; i++) {
    const [cx, cz] = around(1);
    const v = 2 + Math.random() * 4.2;
    spark.emit({ x: wx, y: y + 0.4, z: wz, vx: cx * v, vy: 2.4 + Math.random() * 4.6, vz: cz * v, life: 0.5 + Math.random() * 0.55, size: 0.17, size1: 0.05, color: [1, 0.86, 0.45, 1], color1: [1, 0.35, 0.06, 0], gravity: 9 });
  }
  // A skirt of dust rolling out along the ground behind the ring.
  for (let i = 0; i < 34 && !wet; i++) {
    const a = (i / 34) * 6.283;
    const v = size * (1.9 + Math.random() * 0.6);
    smoke.emit({ x: wx + Math.cos(a) * 0.4, y: y + 0.16, z: wz + Math.sin(a) * 0.4, vx: Math.cos(a) * v, vy: 0.25 + Math.random() * 0.3, vz: Math.sin(a) * v, life: 0.9 + Math.random() * 0.6, size: 0.45, size1: 1.15, color: [0.7, 0.6, 0.45, 0.7], color1: [0.78, 0.7, 0.58, 0], drag: 2.4 });
  }

  // Pale smoke rising through the black of the explosion.
  for (let i = 0; i < 26; i++) {
    const [cx, cz, r] = around(size * 0.45);
    smoke.emit({ x: wx + cx * r, y: y + 0.5 + Math.random() * 0.8, z: wz + cz * r, vx: cx * 0.9, vy: 1.2 + Math.random() * 1.6, vz: cz * 0.9, life: 1 + Math.random() * 1.1, size: 0.6, size1: 1.7, color: [0.88, 0.8, 0.68, 0], color1: [0.72, 0.68, 0.62, 0.45 * Math.random()], drag: 1 });
  }

  const m = new THREE.Matrix4();
  let t = 0;
  return {
    linger: 4.6,
    update: (fx, dt) => {
      t += dt;
      const f = clamp01(t / 0.2);
      star.visible = t < 0.2;
      star.quaternion.copy(rig.camera.quaternion);
      star.rotateZ(spin + t * 2);
      star.scale.setScalar(size * (0.35 + 0.95 * ease(clamp01(f * 1.6))) * (f < 0.6 ? 1 : 1 - ((f - 0.6) / 0.4) ** 2 * 0.9));
      ring.set(0.12 + ease(clamp01(t / 0.45)) * 0.85, clamp01((0.55 - t) / 0.3));
      puffs.visible = t < 0.85;
      if (puffs.visible) {
        balls.forEach((b, i) => {
          const k = clamp01((t - b.late * 0.5) / 0.22);
          const grow = k < 1 ? 1.15 * ease(k) : 1.15 - 0.15 * clamp01((t - 0.22) / 0.1);
          const fade = clamp01((0.82 - b.late * 1.5 - t) / 0.45);
          const s = Math.max(0.0001, size * b.s * grow * Math.sqrt(fade));
          const out = size * (b.r * ease(k) + b.out * ease(clamp01(t / 1.2)));
          puffs.setMatrixAt(i, m.makeScale(s, s, s).setPosition(wx + Math.cos(b.a) * out, y + size * (b.y * ease(k) + b.up * ease(clamp01(t / 1.5))) + s * 0.3, wz + Math.sin(b.a) * out));
          const heat = t + b.late * 1.4;
          if (heat < 0.16) layer._c.copy(HOT);
          else if (heat < 0.4) layer._c.copy(HOT).lerp(FLAME, (heat - 0.16) / 0.24);
          else layer._c.copy(FLAME).lerp(EMBER, clamp01((heat - 0.4) / 0.3));
          puffs.setColorAt(i, layer._c.multiplyScalar(b.shade));
        });
        puffs.instanceMatrix.needsUpdate = true;
        puffs.instanceColor.needsUpdate = true;
      }
      if (t < 1.8) bits.update(fx, dt);
      if (scorch) scorch.material.opacity = 0.85 * clamp01((5.2 - t) / 2.5);
    },
    remove: () => {
      star.removeFromParent();
      puffs.removeFromParent();
      puffs.dispose();
      ring.remove();
      bits.remove();
      scorch?.removeFromParent();
      scorch?.geometry.dispose();
      scorch?.material.dispose();
    },
  };
}

/** Stopped in time: the keg tips over and rolls to a halt, its powder on the ground and its barrow in bits. */
export function spillKeg(layer, e, wx, wz, rnd) {
  const { ctx } = layer;
  const { smoke } = ctx.particles;
  const tc = teamColors(e.owner ?? PLAYER);
  const orc = (e.faction || ctx.game.players[e.owner ?? PLAYER]?.faction) === 'orc';
  const ground = ctx.surfaceAt(wx, wz);
  const holder = new THREE.Group();
  const keg = kegModel(layer, e, tc);
  const r = keg.userData.r;
  holder.add(keg);
  holder.position.set(wx, ground, wz);
  holder.rotation.y = rnd(1) * 6.283;
  layer.group.add(holder);
  const powder = layer.decal(0x17130f, 0.9);
  powder.position.y = 0.025;
  holder.add(powder);

  const geos = pieces(layer);
  const n = orc ? 4 : 9;
  const planks = new THREE.InstancedMesh(geos.plank, ctx.palette.matte, n);
  const wheels = new THREE.InstancedMesh(geos.wheel, ctx.palette.matte, orc ? 0 : 1);
  for (let i = 0; i < n; i++) planks.setColorAt(i, layer._c.set(i === 2 ? tc.main : 0xffffff).multiplyScalar(0.6 + rnd(i) * 0.4));
  const off = layer.fling({ meshes: orc ? [planks] : [planks, wheels], count: n + wheels.count, at: (i) => (i < n ? [planks, i] : [wheels, 0]), scale: [0.55, 0.4] }, wx, wz, { radius: 0.35, rise: 0.5, speed: 0.9, lift: 2.4, life: Math.max(3, e.life - 0.2) });
  if (layer.visibleAt(wx, wz)) {
    layer.dust(wx, wz, 0.9);
    layer.sparks(wx, wz);
  }
  return {
    update: (fx, dt) => {
      const seen = layer.visibleAt(wx, wz);
      holder.visible = seen;
      for (const mesh of [planks, wheels]) mesh.visible = seen;
      off.update(fx, dt);
      // Over it goes, then a roll and a half that dies away.
      const tip = clamp01(fx.t / 0.4);
      const roll = 1 - (1 - clamp01((fx.t - 0.3) / 1.5)) ** 3;
      const sink = clamp01((4 - (fx.life - fx.t)) / 4);
      keg.rotation.set(roll * 5.2, 0, (orc ? 1 : tip * tip) * (Math.PI / 2), 'XYZ');
      keg.position.set(0, r - sink * 0.75 + 0.12 * Math.sin(tip * Math.PI), roll * 5.2 * r * 0.55);
      const spread = 0.35 + 0.75 * clamp01(fx.t / 1.6);
      powder.scale.set(spread * 1.5, 1, spread * 1.9);
      powder.position.z = roll * 0.35;
      powder.material.opacity = 0.85 * (1 - sink);
      // The fuse has gone out, not for want of trying.
      if (seen && fx.t < 3.2 && Math.random() < dt * 9 * (1 - fx.t / 3.2)) smoke.emit({ x: wx + (Math.random() - 0.5) * 0.4, y: ground + r * 1.6, z: wz + (Math.random() - 0.5) * 0.4, vx: 0.08, vy: 0.5, life: 0.9, size: 0.1, size1: 0.4, color: [0.75, 0.73, 0.7, 0.5], color1: [0.8, 0.8, 0.78, 0] });
    },
    remove: () => {
      holder.removeFromParent();
      powder.material.dispose();
      off.remove();
    },
  };
}

/** The keg of a fallen barrow, lying about its own middle. */
function kegModel(layer, e, tc) {
  const { palette } = layer.ctx;
  const owner = e.owner ?? PLAYER;
  const geos = ((layer.looseKegs ??= {})[owner] ??= Object.entries(looseKeg(0.21, 0.44, tc)).map(([mat, g]) => [mat, layer.own(g)]));
  const group = new THREE.Group();
  for (const [mat, g] of geos) {
    const mesh = new THREE.Mesh(g, palette[mat]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  group.userData.r = 0.21;
  return group;
}
