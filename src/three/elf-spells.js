// The elves' spells, what their shots look like in flight and where they land, and
// how a puffball ends. Same rules as spells.js: each spell draws one game effect
// and returns the { update, remove } record the effects layer keeps.

import * as THREE from 'three';
import { box, cone, cyl, ico, merge, mix, polys, sphere, torus } from './geo.js';
import { puffball } from './elf-engines.js';
import { teamColors } from './palette.js';
import { around, clamp01, ease, wave } from './spells.js';
import { Kit } from './unit-kit.js';
import { isWet, pieces } from './wrecks.js';

const { random } = Math;
const near = (r) => (random() - 0.5) * 2 * r;
const TAU = Math.PI * 2;

// ---- shapes ------------------------------------------------------------------------

/** A leaf along +z, folded a little along its rib; white, for tinting. */
const leafShape = () =>
  merge([
    polys(
      [
        ['#ffffff', [0, 0, 0.12], [0.055, 0.02, 0], [0, -0.005, -0.1]],
        ['#d6dccb', [0, 0, 0.12], [0, -0.005, -0.1], [-0.055, 0.02, 0]],
      ],
      true,
    ),
  ]);

/** A plate of bark, bent round whoever it is for: rough outside, pale at the edges. */
const barkShape = () =>
  merge([
    box(0.12, 0.34, 0.045, '#6b4f32'),
    box(0.075, 0.28, 0.045, '#5c452c', { x: 0.09, y: 0.01, z: -0.025, ry: 0.6 }),
    box(0.075, 0.26, 0.045, '#7a5c3a', { x: -0.09, y: -0.015, z: -0.025, ry: -0.6 }),
    box(0.03, 0.3, 0.02, '#8a6a44', { x: 0.02, z: 0.028 }),
    box(0.13, 0.02, 0.05, '#c49c68', { y: 0.17 }),
  ]);

/** A note, upright, facing +z. `pair` ties two together. */
function noteShape(color, dark, pair) {
  const list = [];
  const one = (x) => list.push(sphere(0.062, 7, 5, color, { x, y: 0, sx: 1.25, sz: 0.5, rz: 0.35 }), box(0.02, 0.27, 0.02, dark, { x: x + 0.068, y: 0.14 }));
  one(0);
  if (pair) {
    one(0.2);
    list.push(box(0.22, 0.045, 0.024, dark, { x: 0.168, y: 0.27 }));
  } else list.push(box(0.09, 0.04, 0.02, dark, { x: 0.105, y: 0.25, rz: -0.6 }));
  return merge(list);
}

/** An open flower on a short stalk; the petals are white, for tinting. */
const budShape = () => merge(Array.from({ length: 5 }, (_, i) => cone(0.052, 0.13, 4, '#ffffff', { z: 0.065, rx: Math.PI / 2 - 0.35, sx: 1, sz: 0.3 }).rotateY((i / 5) * TAU)).map((g) => g.translate(0, 0.2, 0)));
const stalkShape = () => merge([cyl(0.01, 0.014, 0.2, 4, '#6f9a45', { y: 0.1 }), ico(0.032, 0, '#ffd75a', { y: 0.215 }), cone(0.028, 0.13, 3, '#9cc45a', { x: 0.05, y: 0.06, rz: -1.0 }), cone(0.028, 0.11, 3, '#86b04c', { x: -0.04, y: 0.05, z: 0.02, rz: 1.0 })]);

const _e = new THREE.Euler();

/** `n` copies of a shape that a spell places anew every frame. */
class Swarm {
  constructor(layer, name, shape, n, look = 'matte') {
    this.layer = layer;
    const geos = (layer.elfGeos ??= {});
    this.mesh = new THREE.InstancedMesh((geos[name] ??= layer.own(shape())), layer.ctx.palette[look], n);
    this.mesh.castShadow = look !== 'glow';
    this.mesh.frustumCulled = false;
    this.n = n;
    layer.group.add(this.mesh);
  }

  tint(colorOf) {
    for (let i = 0; i < this.n; i++) this.mesh.setColorAt(i, this.layer._c.set(colorOf(i)));
    return this;
  }

  put(i, x, y, z, rx, ry, rz, size) {
    const { _m, _v, _q, _s2 } = this.layer;
    this.mesh.setMatrixAt(i, _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s2.setScalar(Math.max(0.0001, size))));
  }

  done() {
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  remove() {
    this.mesh.removeFromParent();
    this.mesh.dispose();
  }
}

// ---- the Songstress --------------------------------------------------------------------

const LEAVES = ['#9cc45a', '#6f9a45', '#b9d47a'];

/** Plates of bark swirl up round a friend and close in, with a few leaves about. */
export function bark(layer, e, wx, wz) {
  const { surfaceAt, particles } = layer.ctx;
  const y = surfaceAt(wx, wz);
  const size = Math.max(0.5, e.size || 0.6);
  const ring = wave(layer, wx, wz, size * 1.5, { color: 0x86a84a, pale: 0xe6d3a0, width: 0.3, fill: 0.35, rays: 9, solid: true });
  const plates = new Swarm(layer, 'bark', barkShape, 14);
  const leaves = new Swarm(layer, 'leaf', leafShape, 10).tint((i) => LEAVES[i % 3]);
  for (let i = 0; i < 12; i++) {
    const [cx, cz] = around(1);
    particles.smoke.emit({ x: wx + cx * size * 0.7, y: y + 0.08, z: wz + cz * size * 0.7, vx: cx * 0.4, vy: 0.25 + random() * 0.4, vz: cz * 0.4, life: 0.7 + random() * 0.4, size: 0.2, size1: 0.55, color: [0.62, 0.5, 0.33, 0.55], color1: [0.72, 0.62, 0.45, 0], drag: 1.5 });
  }
  let t = 0;
  return {
    linger: 0.4,
    update: (fx, dt) => {
      t += dt;
      ring.set(0.3 + 0.62 * ease(clamp01(t / 0.4)), 0.8 * clamp01((1.2 - t) / 0.6));
      for (let i = 0; i < plates.n; i++) {
        const k = ease(clamp01((t - i * 0.025) / 0.7));
        const a = i * 2.4 + 4.6 * k;
        const r = size * (1.15 - 0.55 * k);
        // They press in at the end, and are gone into the skin.
        plates.put(i, wx + Math.sin(a) * r, y + 0.06 + (0.2 + (i % 5) * 0.19) * k, wz + Math.cos(a) * r, (1 - k) * 1.3, a, Math.sin(i * 3) * 0.3, 1.15 * clamp01((t - i * 0.025) / 0.12) * clamp01((1.35 - t) / 0.25));
      }
      for (let i = 0; i < leaves.n; i++) {
        const f = clamp01(t / 1.4);
        const a = i * 1.9 - 5 * f;
        const r = size * (0.7 + 0.5 * Math.sin(f * 3 + i));
        leaves.put(i, wx + Math.sin(a) * r, y + 0.1 + f * (0.9 + (i % 4) * 0.2), wz + Math.cos(a) * r, t * 5 + i, a, t * 3, 1.1 * clamp01(t / 0.1) * clamp01((1.45 - t) / 0.35));
      }
      plates.done();
      leaves.done();
      if (t < 0.9 && random() < dt * 30) particles.glow.emit({ x: wx + near(size), y: y + random() * 0.9, z: wz + near(size), vy: 0.4, life: 0.5, size: 0.17, size1: 0.03, color: [0.85, 1, 0.45, 0.9], color1: [0.5, 0.8, 0.2, 0] });
    },
    remove: () => {
      ring.remove();
      plates.remove();
      leaves.remove();
    },
  };
}

/** A song comes down over the place: notes that rock from side to side, and dust the color of dusk. */
export function lullaby(layer, e, wx, wz, rnd) {
  const { surfaceAt, particles, rig } = layer.ctx;
  const y = surfaceAt(wx, wz);
  const size = e.size || 2;
  const ring = wave(layer, wx, wz, size, { color: 0x7f86e6, pale: 0xe2deff, width: 0.4, fill: 0.5, rays: 0, solid: true });
  const singles = new Swarm(layer, 'note', () => noteShape('#efeaff', '#b7b0f2', false), 8, 'glow');
  const pairs = new Swarm(layer, 'notes', () => noteShape('#fff3d6', '#c9b6ee', true), 5, 'glow');
  const notes = Array.from({ length: 13 }, (_, i) => {
    const r = size * (0.15 + 0.75 * Math.sqrt(rnd(i)));
    return { x: wx + Math.sin(i * 2.4) * r, z: wz + Math.cos(i * 2.4) * r, wait: rnd(i + 20) * 0.45, up: 1.7 + rnd(i + 40) * 0.6, s: 1.2 + rnd(i + 60) * 0.5 };
  });
  let t = 0;
  let due = 0;
  return {
    linger: 1.1,
    update: (fx, dt) => {
      t += dt;
      ring.set(0.25 + 0.72 * ease(clamp01(t / 0.7)), 0.6 * clamp01(t / 0.2) * clamp01((2.2 - t) / 1.1));
      notes.forEach((n, i) => {
        const swarm = i < 8 ? singles : pairs;
        const f = clamp01((t - n.wait) / 1.65);
        const sway = Math.sin(t * 3.2 + i * 1.7);
        // They face the camera, or one couldn't read the music.
        swarm.put(i < 8 ? i : i - 8, n.x + sway * 0.16, y + 0.25 + n.up * (1 - f) ** 1.3, n.z, -0.6, rig.yaw, sway * 0.35, n.s * clamp01(f / 0.12) * clamp01((1 - f) / 0.2));
      });
      singles.done();
      pairs.done();
      if (t > 1.35) return;
      for (due += dt * 26 * size; due > 1; due--) {
        const [cx, cz, r] = around(size * 0.95);
        const blue = random() < 0.6;
        const h = 1 + random() * 1.4;
        particles.glow.emit({ x: wx + cx * r, y: y + h, z: wz + cz * r, vx: near(0.25), vy: -0.7, vz: near(0.25), life: 0.9 + random() * 0.7, size: 0.13, size1: 0.05, color: blue ? [0.55, 0.62, 1, 0.9] : [0.85, 0.65, 1, 0.9], color1: blue ? [0.4, 0.45, 1, 0] : [0.7, 0.45, 1, 0], drag: 0.6 });
        if (random() < 0.16) particles.smoke.emit({ x: wx + cx * r, y: y + 0.35, z: wz + cz * r, vy: -0.08, life: 1.4, size: 0.5, size1: 1.1, color: [0.72, 0.7, 0.95, 0], color1: [0.62, 0.6, 0.92, 0.18] });
      }
    },
    remove: () => {
      ring.remove();
      singles.remove();
      pairs.remove();
    },
  };
}

const HUSHED = ['#c4e2b8', '#9fcb96', '#e6f4dc'];

/** A ring of pale leaves blows in from all sides, closes, and there is nobody there. */
export function hush(layer, e, wx, wz, rnd) {
  const { surfaceAt, particles } = layer.ctx;
  const y = surfaceAt(wx, wz);
  const size = e.size || 2.5;
  const ring = wave(layer, wx, wz, size, { color: 0x9cc8a4, pale: 0xf0fff0, width: 0.3, fill: 0.3, solid: true });
  const n = 44;
  const leaves = new Swarm(layer, 'leaf', leafShape, n, 'glow').tint((i) => HUSHED[i % 3]);
  let t = 0;
  return {
    linger: 0.6,
    update: (fx, dt) => {
      t += dt;
      const k = ease(clamp01(t / 1.25));
      ring.set(0.97 - 0.8 * k, 0.75 * clamp01(t / 0.12) * clamp01((1.5 - t) / 0.5));
      for (let i = 0; i < n; i++) {
        const mine = ease(clamp01((t - rnd(i) * 0.2) / 1.25));
        const a = (i / n) * TAU + 2.6 * mine;
        const r = size * (0.98 - 0.86 * mine) * (0.9 + 0.2 * rnd(i + 90));
        const px = wx + Math.sin(a) * r;
        const pz = wz + Math.cos(a) * r;
        leaves.put(i, px, surfaceAt(px, pz) + 0.12 + Math.sin(mine * Math.PI) * (0.35 + rnd(i + 50) * 0.7) + mine * 0.5, pz, t * 6 + i, a + 1.6, t * 4 + i * 2, 1.35 * clamp01(t / 0.1) * clamp01((1.6 - t) / 0.45));
      }
      leaves.done();
      if (t < 1 && random() < dt * 34) {
        const a = random() * TAU;
        const r = size * (1 - 0.85 * k);
        particles.smoke.emit({ x: wx + Math.sin(a) * r, y: y + 0.25, z: wz + Math.cos(a) * r, vx: -Math.sin(a) * 1.2, vy: 0.25, vz: -Math.cos(a) * 1.2, life: 0.9, size: 0.4, size1: 1.0, color: [0.86, 0.94, 0.87, 0.35], color1: [0.95, 1, 0.95, 0], drag: 1 });
      }
    },
    remove: () => {
      ring.remove();
      leaves.remove();
    },
  };
}

// ---- the heroes ------------------------------------------------------------------------

const BLOOMS = ['#e89aa5', '#f2e8cf', '#f4b7c4', '#c9a6e6', '#ffffff'];

/** Spring, all at once: flowers come up in a wave from the middle, stand for a while and are over. */
export function bloom(layer, e, wx, wz, rnd) {
  const { ctx } = layer;
  const { surfaceAt, particles } = ctx;
  const size = e.size || 4.5;
  const ring = wave(layer, wx, wz, size, { color: 0x7fb84a, pale: 0xffd9e2, width: 0.34, fill: 0.2, rays: 10, solid: true });
  const spots = [];
  for (let i = 0; i < 110; i++) {
    const r = size * Math.sqrt((i + 0.5) / 110) * 0.96;
    const a = i * 2.39996 + rnd(i) * 0.5;
    const x = wx + Math.sin(a) * r;
    const z = wz + Math.cos(a) * r;
    // Nothing grows on water.
    if (!isWet(ctx, x, z)) spots.push({ x, z, y: surfaceAt(x, z), at: (r / size) * 0.7 + rnd(i + 200) * 0.08, ry: rnd(i + 300) * 6, lean: (rnd(i + 400) - 0.5) * 0.5, s: 1.15 + rnd(i + 500) * 0.9 });
  }
  const stalks = new Swarm(layer, 'stalk', stalkShape, spots.length);
  const heads = new Swarm(layer, 'bud', budShape, spots.length).tint((i) => BLOOMS[i % 5]);
  particles.glow.emit({ x: wx, y: surfaceAt(wx, wz) + 0.6, z: wz, life: 0.5, size: 1.2, size1: 2.8, color: [1, 0.7, 0.75, 0.5], color1: [0.5, 0.8, 0.3, 0] });
  let t = 0;
  return {
    linger: 2.4,
    update: (fx, dt) => {
      t += dt;
      ring.set(ease(clamp01(t / 0.8)) * 0.97, 0.75 * clamp01((1.8 - t) / 0.9));
      spots.forEach((p, i) => {
        // Up a little too far, and back.
        const k = clamp01((t - p.at) / 0.35);
        const grown = k < 1 ? k * (2.2 - 1.2 * k) : 1;
        const over = clamp01((3.5 - rnd(i) * 0.6 - t) / 0.4);
        const nod = Math.sin(t * 2.4 + p.x) * 0.1;
        stalks.put(i, p.x, p.y, p.z, p.lean + nod, p.ry, 0, p.s * grown * over);
        heads.put(i, p.x, p.y, p.z, p.lean + nod, p.ry, 0, p.s * grown * over * (0.4 + 0.6 * clamp01((t - p.at - 0.12) / 0.3)));
      });
      stalks.done();
      heads.done();
      if (t > 1.3) return;
      for (let i = random() < dt * size * 14 ? 2 : 0; i > 0; i--) {
        const [cx, cz, r] = around(size * 0.95 * ease(clamp01(t / 0.8)));
        const petal = random() < 0.5;
        particles.glow.emit({ x: wx + cx * r, y: surfaceAt(wx + cx * r, wz + cz * r) + 0.2, z: wz + cz * r, vx: near(0.3), vy: 0.6 + random() * 0.7, vz: near(0.3), life: 1 + random() * 0.5, size: 0.18, size1: 0.05, color: petal ? [1, 0.6, 0.7, 1] : [0.65, 1, 0.4, 1], color1: petal ? [1, 0.45, 0.6, 0] : [0.35, 0.85, 0.2, 0], drag: 0.6 });
      }
    },
    remove: () => {
      ring.remove();
      stalks.remove();
      heads.remove();
    },
  };
}

const FALL = 0.24; // seconds an arrow is seen coming down
const SLANT = [0.32, -0.95, 0.12]; // the way they fall

/** The air is full of arrows, and then the ground is. */
export function volley(layer, e, wx, wz, rnd) {
  const { ctx } = layer;
  const { surfaceAt, particles } = ctx;
  const size = e.size || 2.5;
  const ring = wave(layer, wx, wz, size, { color: 0x5f8f3a, pale: 0xf6ffe0, width: 0.2, fill: 0.22, solid: true });
  const n = 90;
  const model = layer.shots.arrow;
  const arrows = new THREE.InstancedMesh(model.geometry, model.material, n);
  arrows.castShadow = true;
  arrows.frustumCulled = false;
  layer.group.add(arrows);
  const list = Array.from({ length: n }, (_, i) => {
    const r = size * Math.sqrt((i + 0.5) / n) * 0.97;
    const a = i * 2.39996 + rnd(i) * 0.6;
    const x = wx + Math.sin(a) * r;
    const z = wz + Math.cos(a) * r;
    const way = new THREE.Vector3(SLANT[0] + (rnd(i + 100) - 0.5) * 0.24, SLANT[1], SLANT[2] + (rnd(i + 200) - 0.5) * 0.24).normalize();
    // Two showers, one close on the other. At sea they don't stay.
    return { x, z, y: surfaceAt(x, z), at: 0.12 + (i % 2) * 0.32 + rnd(i + 300) * 0.4, q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), way), way, deep: 0.12 + rnd(i + 400) * 0.12, wet: isWet(ctx, x, z), hit: false };
  });
  let t = 0;
  return {
    linger: 1.6,
    update: (fx, dt) => {
      t += dt;
      ring.set(0.97, 0.6 * clamp01(t / 0.15) * clamp01((1.5 - t) / 0.6));
      list.forEach((p, i) => {
        const left = Math.max(0, p.at - t);
        const back = 0.42 - p.deep + (left / FALL) * 6.5;
        // Out of sight before, and gone again soon after.
        const s = t < p.at - FALL ? 0 : clamp01((2.75 - rnd(i + 500) * 0.4 - t) / 0.25) * (p.wet && t > p.at ? 0 : 1);
        arrows.setMatrixAt(i, layer._m.compose(layer._v.set(p.x, p.y, p.z).addScaledVector(p.way, -back), p.q, layer._s2.setScalar(Math.max(0.0001, s * 1.25))));
        if (p.hit || t < p.at) return;
        p.hit = true;
        if (i % 3 === 0) particles.smoke.emit({ x: p.x, y: p.y + 0.08, z: p.z, vy: 0.35, life: 0.5, size: 0.14, size1: 0.45, color: p.wet ? [0.92, 0.98, 1, 0.8] : [0.72, 0.64, 0.48, 0.65], color1: p.wet ? [0.95, 1, 1, 0] : [0.78, 0.72, 0.6, 0] });
      });
      arrows.instanceMatrix.needsUpdate = true;
    },
    remove: () => {
      ring.remove();
      arrows.removeFromParent();
      arrows.dispose();
    },
  };
}

// ---- shots in flight ----------------------------------------------------------------------

/** What an Acorn Slinger throws, cap up. */
const acornShot = () =>
  merge([
    sphere(0.17, 9, 6, '#c08a48', { sy: 1.15 }),
    cone(0.05, 0.09, 6, '#5c452c', { y: -0.22, rx: Math.PI }),
    ico(0.195, 1, '#6b4a2a', { y: 0.09, sy: 0.62 }),
    cyl(0.02, 0.028, 0.09, 5, '#4a3520', { y: 0.24, rz: 0.2 }),
  ]);

/** A thistle head that means it. */
function thistleShot() {
  const geos = [ico(0.13, 1, '#8a66bd'), cone(0.1, 0.12, 7, '#6f9a45', { z: -0.13, rx: -Math.PI / 2 })];
  for (let i = 0; i < 18; i++) {
    const h = 1 - (2 * (i + 0.5)) / 18;
    const spine = cone(0.024, 0.17, 4, i % 3 ? '#b79ae0' : '#f2e8cf', { y: 0.18 }).rotateX(Math.acos(h));
    geos.push(spine.rotateY(i * 2.4));
  }
  return merge(geos);
}

/** A paper lantern somebody will miss. */
const lanternShot = () =>
  merge([
    sphere(0.15, 9, 7, '#ffc255', { sy: 1.05 }),
    ...[-0.07, 0, 0.07].map((y) => torus(Math.sqrt(0.0235 - y * y), 0.008, 3, 10, '#b9722a', { y, rx: Math.PI / 2 })),
    cyl(0.06, 0.085, 0.035, 7, '#5f6a70', { y: 0.155 }),
    cyl(0.05, 0.035, 0.03, 7, '#5f6a70', { y: -0.16 }),
    torus(0.035, 0.009, 3, 7, '#8a979d', { y: 0.2 }),
  ]);

/** The Songstress sings at them: one note, lying in the air so that one sees it from above. */
const chimeShot = () => noteShape('#eafff0', '#86e0ae', false).scale(1.25, 1.25, 1.25).rotateX(-Math.PI / 2 + 0.35).translate(-0.05, 0, 0.1);

/** What the Nautilus sends out: a long striped shell that screws itself along. */
const augerShot = () => merge([...[0.085, 0.08, 0.066, 0.05, 0.032].map((r, i) => cyl(r * 0.8, r, 0.105, 8, i % 2 ? '#a06a3e' : '#f2e8cf', { z: -0.16 + i * 0.1, rx: Math.PI / 2, rz: 0 })), cone(0.024, 0.12, 6, '#c9d3d6', { z: 0.35, rx: Math.PI / 2 }), cyl(0.05, 0.085, 0.04, 8, '#7d4f2c', { z: -0.23, rx: -Math.PI / 2 })]);

/** Entries for the table of shots in effects.js, which explains them. */
export const ELF_SHOTS = {
  acorn: { max: 48, geometry: acornShot, arc: (d) => Math.min(4, 1 + d * 0.32), spin: 1.9, from: 1.05, trail: ['leaflets', 12] },
  thistle: { max: 64, geometry: thistleShot, arc: (d) => Math.min(3.4, 0.7 + d * 0.3), spin: 1.3, trail: ['fluff', 34] },
  lantern: { max: 48, geometry: lanternShot, arc: (d) => Math.min(2.4, 0.5 + d * 0.2), spin: 0.35, from: 0.7, ahead: 0.9, look: 'glow', trail: ['glimmer', 38] },
  chime: { max: 64, geometry: chimeShot, arc: (d) => 0.12 + d * 0.06, from: 0.95, ahead: 0.35, look: 'glow', trail: ['chimes', 40] },
  auger: { max: 48, geometry: augerShot, arc: () => 0, flat: true, from: 0.015, ahead: 0.45, trail: ['bubbles', 60] },
};

// ---- and where they land ------------------------------------------------------------------

/** A splinter of an acorn's shell: hollow, brown outside and pale within. */
function huskShape() {
  const at = (i, j, r) => {
    const a = (i / 3 - 0.5) * 1.9;
    const w = 0.55 + 0.45 * Math.sin((j / 2) * 2.2 + 0.4);
    return [Math.sin(a) * r * w, Math.cos(a) * r * w - 0.1, (j - 1) * 0.12];
  };
  const faces = [];
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 2; j++) {
      faces.push([i % 2 ? '#a8763c' : '#c08a48', at(i, j, 0.15), at(i, j + 1, 0.15), at(i + 1, j + 1, 0.15), at(i + 1, j, 0.15)]);
      faces.push(['#ecd2a0', at(i, j, 0.13), at(i + 1, j, 0.13), at(i + 1, j + 1, 0.13), at(i, j + 1, 0.13)]);
    }
  }
  return polys(faces, true);
}
const spineShape = () => merge([cone(0.03, 0.34, 4, '#b79ae0', { y: 0.09 }), cone(0.03, 0.08, 4, '#6f9a45', { y: -0.12, rx: Math.PI })]);
const paperShape = () => polys([['#ffd27a', [-0.12, 0, -0.08], [0.02, 0.03, 0.12], [0.12, 0, -0.06]], ['#f0a848', [-0.12, 0, -0.08], [0.12, 0, -0.06], [0.0, 0.03, -0.14]]], true);

/** Loose pieces for the layer's `fling`. */
function loose(layer, name, shape, n, scale) {
  const mesh = new THREE.InstancedMesh(((layer.elfGeos ??= {})[name] ??= layer.own(shape())), layer.ctx.palette.matte, n);
  return { meshes: [mesh], count: n, at: (i) => [mesh, i], scale };
}

/**
 * How the elves' shots burst: the color of the shock `ring` and of the `scorch`
 * on the ground, what happens at once (`go`) and later (`after`), and the `bits`
 * that fly, with whatever is special about their flight.
 */
export const ELF_BURSTS = {
  acorn: {
    ring: 0xd8b981,
    scorch: 0x3a2c1c,
    go: (layer, wx, wz, size) => layer.dust(wx, wz, size),
    bits: (layer, n) => loose(layer, 'husk', huskShape, Math.ceil(n * 1.3), [0.6, 0.8]),
    flight: { speed: 2.1, lift: 4.2 },
  },
  thistle: {
    ring: 0xc9a6f0,
    scorch: 0x55436a,
    go(layer, wx, wz, size) {
      const { smoke, glow } = layer.ctx.particles;
      const y = layer.ctx.surfaceAt(wx, wz);
      glow.emit({ x: wx, y: y + 0.35, z: wz, life: 0.18, size: size * 1.7, size1: size, color: [0.85, 0.6, 1, 0.8], color1: [0.5, 0.25, 0.9, 0] });
      for (let i = 0; i < 30; i++) {
        const [cx, cz, r] = around(size * 0.5);
        const white = i % 3 === 0;
        const v = 0.6 + random() * 1.8;
        smoke.emit({ x: wx + cx * r, y: y + 0.2 + random() * 0.3, z: wz + cz * r, vx: cx * v, vy: 0.5 + random() * 1.5, vz: cz * v, life: 0.7 + random() * 0.8, size: 0.35, size1: size * 0.7, color: white ? [0.97, 0.94, 1, 0.7] : [0.6, 0.43, 0.8, 0.7], color1: white ? [1, 1, 1, 0] : [0.72, 0.6, 0.86, 0], drag: 2 });
      }
      // Down that nobody told it is over.
      for (let i = 0; i < 16; i++) smoke.emit({ x: wx + near(size), y: y + 0.4 + random() * 0.8, z: wz + near(size), vx: near(0.5), vy: 0.35 + random() * 0.5, vz: near(0.5), life: 1.4 + random(), size: 0.09, size1: 0.07, color: [1, 1, 1, 0.95], color1: [1, 1, 1, 0], gravity: 0.25, drag: 0.8 });
    },
    bits: (layer, n) => loose(layer, 'spine', spineShape, Math.ceil(n * 1.6), [0.8, 0.5]),
    flight: { speed: 3.6, lift: 2.4 },
  },
  lantern: {
    ring: 0xffd27a,
    scorch: 0x1c130a,
    go: (layer, wx, wz, size, wet) => layer.blast(wx, wz, size * 0.8, [1, 0.74, 0.3, 0.9], [1, 0.35, 0.05, 0], wet ? 0 : 0.3),
    /** Lamp oil burns on for a moment, in small tidy flames. */
    after(layer, wx, wz, size, t, dt) {
      if (t > 1.7) return;
      const { glow } = layer.ctx.particles;
      for (let i = 0; i < 6; i++) {
        if (random() > dt * 13 * (1.9 - t)) continue;
        const x = wx + Math.sin(i * 2.4 + wx) * size * (0.2 + i * 0.1);
        const z = wz + Math.cos(i * 2.4 + wx) * size * (0.2 + i * 0.1);
        glow.emit({ x: x + near(0.06), y: layer.ctx.surfaceAt(x, z) + 0.08, z: z + near(0.06), vy: 0.7, life: 0.35, size: 0.34, size1: 0.08, color: [1, 0.68, 0.25, 0.9], color1: [1, 0.25, 0.04, 0] });
      }
    },
    bits: (layer, n) => loose(layer, 'paper', paperShape, n, [0.7, 0.6]),
    flight: { speed: 1.5, lift: 3.4 },
  },
};

// ---- the puffball ----------------------------------------------------------------------------

/** Rags of the skin of a puffball. */
const skinShape = () => merge([box(0.24, 0.035, 0.2, '#f2e8cf'), box(0.2, 0.035, 0.12, '#d8c69c', { z: 0.14, y: -0.045, rx: 0.6 }), ico(0.035, 0, '#c9b68c', { x: 0.05, y: 0.025 })]);

/** One great cloud of spores that shoves everybody aside: round, brown-gold, and no fire in it at all. */
export function sporeBlast(layer, e, wx, wz, rnd) {
  const { surfaceAt, particles, palette } = layer.ctx;
  const { smoke } = particles;
  const size = e.size || 1.9;
  const y = surfaceAt(wx, wz);
  const ring = wave(layer, wx, wz, size * 1.5, { color: 0xc9a85a, pale: 0xfff6d8, width: 0.24, solid: true });
  const N = 34;
  const puffs = new THREE.InstancedMesh((layer.puffGeo ??= layer.own(ico(1, 2, '#ffffff'))), palette.matte, N);
  puffs.frustumCulled = false;
  layer.group.add(puffs);
  const balls = Array.from({ length: N }, (_, i) => {
    // Three rows, each narrower than the one below.
    const row = i < 16 ? 0 : i < 27 ? 1 : 2;
    puffs.setColorAt(i, layer._c.set(mix('#e0a93c', '#fff1c2', rnd(i + 9))));
    return { a: i * 2.4 + rnd(i) * 0.5, r: [0.72, 0.46, 0.18][row] * (0.85 + rnd(i + 20) * 0.3), up: [0.08, 0.38, 0.66][row] + rnd(i + 30) * 0.12, s: 0.23 * (0.7 + rnd(i + 60) * 0.7) };
  });
  const bits = layer.fling(loose(layer, 'skin', skinShape, 16, [0.8, 0.6]), wx, wz, { radius: 0.3, rise: 0.5, speed: 2.6, lift: 4.6, life: 1.6 });
  for (let i = 0; i < 46; i++) {
    const [cx, cz] = around(1);
    const v = size * (0.7 + random() * 1.5);
    const pale = random() < 0.4;
    smoke.emit({ x: wx + cx * 0.3, y: y + 0.2 + random() * 0.7, z: wz + cz * 0.3, vx: cx * v, vy: 0.3 + random() * 1.3, vz: cz * v, life: 1.2 + random() * 1.4, size: 0.5, size1: 1.5, color: pale ? [0.95, 0.88, 0.66, 0.65] : [0.7, 0.55, 0.26, 0.65], color1: pale ? [0.98, 0.94, 0.8, 0] : [0.8, 0.68, 0.42, 0], drag: 2 });
  }
  let t = 0;
  return {
    linger: 1.6,
    update: (fx, dt) => {
      t += dt;
      ring.set(0.12 + ease(clamp01(t / 0.5)) * 0.85, clamp01((0.75 - t) / 0.4));
      puffs.visible = t < 1.1;
      balls.forEach((b, i) => {
        const k = ease(clamp01(t / 0.28));
        const s = Math.max(0.0001, size * b.s * k * Math.sqrt(clamp01((1.05 - rnd(i + 80) * 0.2 - t) / 0.55)));
        const out = size * b.r * (k + 0.3 * t);
        puffs.setMatrixAt(i, layer._m.makeScale(s, s * 0.9, s).setPosition(wx + Math.cos(b.a) * out, y + size * b.up * (0.4 * k + 0.6 * ease(clamp01(t / 1.1))) + s * 0.4, wz + Math.sin(b.a) * out));
      });
      puffs.instanceMatrix.needsUpdate = true;
      if (t < 1.7) bits.update(fx, dt);
    },
    remove: () => {
      ring.remove();
      puffs.removeFromParent();
      puffs.dispose();
      bits.remove();
    },
  };
}

/** Stopped in time: the puffball rolls off its cart, lies there and lets its breath out slowly. */
export function sighOut(layer, e, wx, wz, rnd) {
  const { ctx } = layer;
  const { smoke } = ctx.particles;
  const owner = e.owner ?? 0;
  const R = 0.28;
  const geo = ((layer.loosePuffs ??= {})[owner] ??= layer.own(loosePuff(R, teamColors(owner))));
  const ground = ctx.surfaceAt(wx, wz);
  const holder = new THREE.Group();
  const puff = new THREE.Mesh(geo, ctx.palette.matte);
  puff.castShadow = true;
  holder.add(puff);
  holder.position.set(wx, ground, wz);
  holder.rotation.y = rnd(1) * TAU;
  layer.group.add(holder);
  const geos = pieces(layer);
  const planks = new THREE.InstancedMesh(geos.plank, ctx.palette.matte, 5);
  const wheels = new THREE.InstancedMesh(geos.wheel, ctx.palette.matte, 2);
  const cart = layer.fling({ meshes: [planks, wheels], count: 7, at: (i) => (i < 5 ? [planks, i] : [wheels, i - 5]), scale: [0.55, 0.3] }, wx, wz, { radius: 0.35, rise: 0.4, speed: 0.9, lift: 2.2, life: Math.max(3, e.life - 0.2) });
  if (layer.visibleAt(wx, wz)) layer.dust(wx, wz, 0.8);
  return {
    update: (fx, dt) => {
      const seen = layer.visibleAt(wx, wz);
      holder.visible = planks.visible = wheels.visible = seen;
      cart.update(fx, dt);
      const drop = clamp01(fx.t / 0.35);
      const roll = 1 - (1 - clamp01((fx.t - 0.2) / 1.4)) ** 3;
      // Out goes the air, and with it most of the puffball.
      const flat = ease(clamp01((fx.t - 1.4) / 3));
      const sink = clamp01((4 - (fx.life - fx.t)) / 4);
      puff.scale.set(1 + 0.25 * flat, 1 - 0.62 * flat, 1 + 0.25 * flat);
      puff.position.set(0, 0.5 * (1 - drop * drop) + R * 0.9 * (1 - 0.62 * flat) - sink * 0.4, roll * 0.75);
      puff.rotation.x = roll * 2.6 * (1 - flat);
      if (!seen || fx.t < 1.2 || fx.t > 5 || random() > dt * 16) return;
      const turn = holder.rotation.y;
      smoke.emit({ x: wx + Math.sin(turn) * 0.75 + near(0.12), y: ground + 0.35, z: wz + Math.cos(turn) * 0.75 + near(0.12), vx: 0.1 + near(0.1), vy: 0.45, vz: near(0.1), life: 1.4, size: 0.14, size1: 0.6, color: [0.83, 0.7, 0.4, 0.55], color1: [0.93, 0.86, 0.65, 0] });
    },
    remove: () => {
      holder.removeFromParent();
      cart.remove();
    },
  };
}

function loosePuff(r, tc) {
  const k = new Kit({ b: {} });
  puffball(k, r, tc);
  return merge(k.parts.map((p) => p.g));
}
