// What the elves send through the air, in toy plastic: their songs and arts,
// their shots and how those burst, and the marks around whoever is under a
// song. A song is a function of the effects layer, the effect and its place, like
// those in spells.js; units.js draws the marks.

import * as THREE from 'three';
import { PLAYER } from '../../../src/config.js';
import { hash } from '../../../src/three/geo.js';
import { teamColors } from '../../../src/three/palette.js';
import { puffball } from './elf-engines.js';
import { BRICK_COLORS as C, cyl, merge, part, plastic, rbox, sphere, torus } from './kit.js';
import { ELF, acorn, blossom, burr, leaf } from './elf-town-kit.js';

const TURN = Math.PI * 2;
const GOLDEN = 2.39996; // an even spread over a circle
const { random, sin, cos } = Math;
const near = (r) => (random() - 0.5) * r;
/** Runs from 0 to 1 while t goes from `from` to `to`. */
const span = (t, from, to) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const easeOut = (k) => 1 - (1 - k) ** 3;
/** From 0 to 1 with a little too much in between, as things on a spring. */
const spring = (k) => 1 - (1 - k) ** 3 + sin(k * Math.PI) * 0.22;

const WHITE = '#ffffff';
const DUSK = ['#8f9cf0', '#b9a3f2', '#6f7de0', '#dcd6ff']; // the colours of sleep
const GREENS = [ELF.moss, ELF.leaf, '#5f8c3f'];

/**
 * `count` pieces of one shape that each go their own way. `pose(i, t, at, turn)`
 * fills in where piece i is and how it is turned, and returns its size (0: not there).
 */
function swarm(layer, geo, colors, count, pose, mat = layer.looseMat) {
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  mesh.castShadow = mat === layer.looseMat;
  for (let i = 0; i < count; i++) mesh.setColorAt(i, layer._c.set(colors[i % colors.length]));
  layer.group.add(mesh);
  return {
    update: (t) => {
      for (let i = 0; i < count; i++) {
        const size = pose(i, t, layer._v, layer._e);
        layer._q.setFromEuler(layer._e);
        mesh.setMatrixAt(i, layer._m.compose(layer._v, layer._q, layer._s.setScalar(Math.max(0.001, size))));
      }
      layer._s.setScalar(1);
      mesh.instanceMatrix.needsUpdate = true;
    },
    remove: () => {
      mesh.removeFromParent();
      mesh.dispose();
    },
  };
}

/** Runs swarms and rings from one effect, and `linger` seconds longer than it lasts. */
function show(list, linger = 0, extra = null) {
  let t = 0;
  return {
    linger,
    update: (fx, dt) => {
      t += dt;
      for (const s of list) s.update(t);
      extra?.(t, dt);
    },
    remove: () => {
      for (const s of list) s.remove();
    },
  };
}

/** The white parts all this is made of; every piece brings its own colour. */
const shapes = {
  plate: () => merge([rbox(0.2, 0.3, 0.06, WHITE, {}, 0.018), ...[-0.06, 0.005, 0.065].map((x, i) => rbox(0.018, 0.25 - i * 0.03, 0.02, '#8a8178', { x, y: i * 0.012 - 0.01, z: 0.032 }, 0.004))]),
  leaf: () => leaf(0.26, 0.14, WHITE, { pitch: 0.15, curl: -0.5, thick: 0.02, nu: 4 }).translate(0, 0, -0.13),
  note: () => merge([sphere(0.07, WHITE, { x: -0.03, y: -0.1, sx: 1.25, rz: 0.35 }, 9, 6), cyl(0.014, 0.014, 0.27, 5, WHITE, { x: 0.04, y: 0.04 }), rbox(0.11, 0.045, 0.026, WHITE, { x: 0.088, y: 0.15, rz: -0.55 }, 0.006)]),
  pair: () => merge([...[-0.09, 0.09].flatMap((x) => [sphere(0.062, WHITE, { x: x - 0.045, y: -0.1, sx: 1.25, rz: 0.35 }, 9, 6), cyl(0.013, 0.013, 0.24, 5, WHITE, { x: x + 0.02, y: 0.02 })]), rbox(0.21, 0.05, 0.026, WHITE, { x: 0.02, y: 0.14, rz: 0.12 }, 0.006)]),
  mote: () => sphere(0.05, WHITE, {}, 7, 5),
  flower: () => merge([cyl(0.014, 0.018, 0.24, 5, ELF.moss, { y: 0.12 }), ...[0.6, 3.7].map((a) => leaf(0.17, 0.08, ELF.leaf, { pitch: 0.7, curl: -0.9, thick: 0.018, nu: 3 }).rotateY(a).translate(0, 0.03, 0)), blossom(0, 0.25, 0, 0.13, WHITE, C.yellow, { rx: 0.35 })]),
  // An arrow with its point at the origin, standing up.
  arrow: () => merge([cyl(0.013, 0.013, 0.76, 5, ELF.woodLight, { y: 0.41 }), cyl(0.034, 0.002, 0.11, 5, ELF.silver, { y: 0.05, sz: 0.45 }), ...[0, 1, 2].map((i) => rbox(0.04, 0.14, 0.01, WHITE, { x: 0.03, y: 0.7 }, 0.003).rotateY((i * TURN) / 3))]),
};
const shape = (layer, kind) => ((layer.elfShapes ??= {})[kind] ??= layer.own(shapes[kind]()));

// ---- songs and arts --------------------------------------------------------------------

/** Plates of bark wind up round a friend, close in, and are gone but for a few leaves. */
function bark(layer, e, wx, wz) {
  const { heightAt, bits, particles } = layer.ctx;
  const y = heightAt(wx, wz);
  const N = 21;
  particles.glow.emit({ x: wx, y: y + 0.5, z: wz, vy: 0.3, life: 0.9, size: 1.0, size1: 1.6, color: [0.5, 0.75, 0.2, 0.35], color1: [0.3, 0.5, 0.1, 0] });
  const plates = swarm(layer, shape(layer, 'plate'), [ELF.wood, ELF.woodDark, ELF.woodLight, '#7a5630'], N, (i, t, at, turn) => {
    // Three rows, the lowest first; each plate stays where it belongs once it is up.
    const row = i % 3;
    const k = easeOut(span(t, row * 0.1 + (i / N) * 0.12, row * 0.1 + 0.5));
    const shut = span(t, 0.62, 0.8);
    const a = ((i - row) / N) * TURN + row * 0.45 + (1 - k) * 3.4;
    const r = 0.74 - k * 0.24 - shut * 0.1;
    at.set(wx + sin(a) * r, y + 0.05 + k * (0.18 + row * 0.31), wz + cos(a) * r);
    turn.set((1 - k) * 1.2, a, (1 - k) * 2, 'YXZ');
    return k > 0 ? (0.7 + k * 0.45) * (1 - span(t, 0.95, 1.18)) : 0;
  });
  let due = 0;
  return show([plates], 0, (t, dt) => {
    layer._e.order = 'XYZ';
    if (t > 0.9) return;
    for (due += dt * 13; due >= 1; due--) {
      const a = random() * TURN;
      bits.emit('feather', { x: wx + sin(a) * 0.55, y: y + 0.2 + random() * 0.3, z: wz + cos(a) * 0.55, vx: cos(a) * 1.1, vz: -sin(a) * 1.1, vy: 1.3 + random() * 0.5, drag: 1.2, life: 0.9, size: 0.17, spin: 3, twirl: 5, color: GREENS[Math.floor(random() * 3)] });
    }
  });
}

/** Notes and dust the colour of dusk come rocking down over everybody. */
function lullaby(layer, e, wx, wz) {
  const { heightAt, bits, particles } = layer.ctx;
  const size = e.size || 2;
  const y = heightAt(wx, wz);
  particles.glow.emit({ x: wx, y: y + 0.6, z: wz, life: 1.5, size: size * 1.7, size1: size * 2.3, color: [0.35, 0.36, 1, 0.34], color1: [0.3, 0.2, 0.9, 0] });
  const drift = (kind, n, from, wide) => swarm(layer, shape(layer, kind), kind === 'pair' ? ['#dcd6ff', '#fff3c4'] : ['#b9a3f2', '#ffffff', '#a9b6ff'], n, (i, t, at, turn) => {
    const a = i * GOLDEN + wide;
    const r = Math.sqrt((i + 0.5) / n) * size * 0.88;
    const k = span(t, i * 0.035, i * 0.035 + 1.35);
    const rock = sin(t * 4.2 + i * 1.9);
    at.set(wx + sin(a) * r + rock * 0.13, y + 0.25 + (from + hash(i) * 0.5) * (1 - k) ** 1.4, wz + cos(a) * r);
    turn.set(-0.5, rock * 0.35, rock * 0.4);
    return k > 0 && k < 1 ? 1.5 * Math.min(1, k * 7) * Math.min(1, (1 - k) * 4) : 0;
  }, layer.brightMat);
  const n = Math.round(size * 9);
  const ring = layer.pieceRing(layer.pieces.disc, DUSK, wx, wz, { radius: size, count: n, time: 1.1, hop: 0.1, size: 0.9, from: 0.6 });
  return show([drift('note', Math.round(size * 6), 1.7, 0), drift('pair', Math.round(size * 3), 1.9, 1.1), ring], 0.6, (t, dt) => {
    if (t > 1.1) return;
    for (let i = dt * size * 26; i > random(); i--) {
      const a = random() * TURN;
      const r = Math.sqrt(random()) * size;
      bits.emit('dome', { x: wx + sin(a) * r, y: y + 0.9 + random() * 1.1, z: wz + cos(a) * r, vx: near(0.4), vz: near(0.4), vy: -0.75, life: 1.1, size: 0.05, size1: 0.025, color: DUSK[Math.floor(random() * 4)] });
    }
  });
}

/** A wreath of leaves closes round the friends in it, and there is nobody to be seen. */
function hush(layer, e, wx, wz) {
  const { heightAt, bits } = layer.ctx;
  const size = e.size || 2.5;
  const ROWS = 3;
  const n = Math.round(size * 13);
  const wreath = swarm(layer, shape(layer, 'leaf'), [ELF.moss, ELF.silver, '#5f8c3f', ELF.leaf, '#dfe9d8'], n * ROWS, (i, t, at, turn) => {
    const row = i % ROWS;
    const k = span(t, row * 0.09, 0.95 + row * 0.09);
    const a = (i / (n * ROWS)) * TURN + k * k * 2.3 + row * 0.2;
    const r = size * (1.02 - row * 0.07) * (1 - 0.68 * k * k);
    const [x, z] = [wx + sin(a) * r, wz + cos(a) * r];
    at.set(x, heightAt(x, z) + 0.1 + row * 0.17 + sin(k * Math.PI) * 0.4 + sin(i * 2.1 + t * 9) * 0.05, z);
    turn.set(sin(i * 1.7 + t * 7) * 0.7, a + Math.PI / 2, sin(i + t * 8) * 0.8);
    return 1.35 * Math.min(1, k * 8) * (1 - span(k, 0.62, 1));
  });
  return show([wreath], 0, (t, dt) => {
    // A breath of mist where they stood.
    if (t < 0.45 || t > 0.95) return;
    for (let i = dt * 30; i > random(); i--) {
      const a = random() * TURN;
      const r = random() * size * 0.7;
      bits.puff(wx + sin(a) * r, heightAt(wx, wz) + 0.15 + random() * 0.4, wz + cos(a) * r, { vy: 0.4, size: 0.05, size1: 0.15, life: 0.7, color: ['#eef4ea', '#cfe0c8'][Math.floor(random() * 2)] });
    }
  });
}

/** Flowers come up out of the ground, from the queen's feet outward. */
function bloom(layer, e, wx, wz) {
  const { heightAt, bits, particles } = layer.ctx;
  const size = e.size || 4.5;
  const y = heightAt(wx, wz);
  const N = Math.round(size * 19);
  particles.glow.emit({ x: wx, y: y + 0.6, z: wz, life: 0.7, size: size * 0.7, size1: size * 1.7, color: [1, 0.5, 0.65, 0.34], color1: [0.4, 0.9, 0.3, 0] });
  const beds = Array.from({ length: N }, (_, i) => {
    const r = Math.sqrt((i + 0.4) / N) * size * 0.97;
    const a = i * GOLDEN;
    const [x, z] = [wx + sin(a) * r, wz + cos(a) * r];
    const h = heightAt(x, z);
    // None of them grow in the sea.
    return { x, z, h, r, big: h < y - 0.25 ? 0 : 1.05 + hash(i * 3) * 0.75 };
  });
  const flowers = swarm(layer, shape(layer, 'flower'), ['#ffb3cf', WHITE, '#ff8fb5', '#fff0c2', '#d9b8ff'], N, (i, t, at, turn) => {
    const s = beds[i];
    const from = (s.r / size) * 0.5;
    const k = span(t, from, from + 0.32);
    const sway = sin(t * 3 + i) * 0.1;
    at.set(s.x, s.h - 0.02, s.z);
    turn.set(sway, i * 1.7, sway + (1 - k) * 0.6);
    return k > 0 ? s.big * spring(k) * (1 - span(t, 1.75 + from * 0.5, 2.1 + from * 0.5)) : 0;
  });
  const ring = layer.pieceRing(layer.pieces.disc, ['#ffb3cf', ELF.leaf, WHITE, ELF.moss], wx, wz, { radius: size, count: Math.round(size * 9), time: 0.8, hop: 0.25, size: 1.1, from: 0.08 });
  return show([flowers, ring], 1.2, (t, dt) => {
    if (t > 1.5) return;
    for (let i = dt * size * 7; i > random(); i--) {
      const a = random() * TURN;
      const r = Math.sqrt(random()) * size * Math.min(1, t / 0.5);
      bits.emit('feather', { x: wx + sin(a) * r, y: y + 0.3, z: wz + cos(a) * r, vx: near(0.5), vz: near(0.5), vy: 0.8 + random() * 0.5, drag: 0.6, life: 1.1, size: 0.13, spin: 2, twirl: 3, color: ['#ffb3cf', WHITE, '#ff8fb5'][Math.floor(random() * 3)] });
    }
  });
}

/** It rains arrows. Some of them stay where they came down. */
function volley(layer, e, wx, wz) {
  const { heightAt, bits } = layer.ctx;
  const size = e.size || 2.5;
  const N = Math.round(size * 22);
  const HIGH = 7;
  const FALL = 0.24;
  const lean = 0.34;
  const flights = Array.from({ length: N }, (_, i) => {
    const r = Math.sqrt((i + 0.4) / N) * size;
    const a = i * GOLDEN;
    const [x, z] = [wx + sin(a) * r, wz + cos(a) * r];
    return { x, z, h: heightAt(x, z), at: ((i * 13) % N) * (0.85 / N), rx: near(0.16), rz: lean + near(0.18), stays: i % 3 !== 1, down: false };
  });
  const arrows = swarm(layer, shape(layer, 'arrow'), [WHITE, '#cfe8b0', WHITE, '#f2e6c2'], N, (i, t, at, turn) => {
    const s = flights[i];
    const k = span(t, s.at, s.at + FALL);
    const up = (1 - k) * HIGH;
    // Down the line it leans along; the point goes a little way into the ground.
    at.set(s.x - Math.tan(s.rz) * up, s.h + up - 0.07, s.z + Math.tan(s.rx) * up);
    turn.set(s.rx, 0, s.rz);
    if (k >= 1 && !s.down) {
      s.down = true;
      for (let n = 0; n < 2; n++) bits.puff(s.x, s.h + 0.05, s.z, { vx: near(1.4), vz: near(1.4), vy: 0.5, size: 0.04, size1: 0.11, life: 0.45, color: layer.ctx.layers.terrain.look.dust });
    }
    // They quiver after the blow.
    if (k >= 1) turn.x += sin((t - s.at) * 60) * 0.12 * Math.max(0, 1 - (t - s.at - FALL) * 4);
    const gone = s.stays ? span(t, 2.1, 2.45) : span(t, s.at + FALL, s.at + FALL + 0.3);
    return k > 0 ? 1.35 * (1 - gone) : 0;
  });
  return show([arrows], 1.3);
}

export const elfSpells = { bark, lullaby, hush, bloom, volley };

// ---- shots -------------------------------------------------------------------------------

/** A burning lantern of the Great Heron: amber all through, in a silver cage. */
function fireLantern() {
  const flame = (len, r, x, y, color) => cyl(0.004, r, len, 8, color, { x, y, z: -0.1 - len / 2, rx: -Math.PI / 2 });
  return merge([
    sphere(0.15, ELF.amber, {}, 14, 10),
    ...[0, 1, 2, 3].map((i) => sphere(0.055, ELF.pale, { x: sin(i * 1.571 + 0.8) * 0.105, z: cos(i * 1.571 + 0.8) * 0.105, sy: 1.5 }, 7, 5)),
    ...[0, Math.PI / 2].map((ry) => torus(0.158, 0.014, '#c3ccd0', { ry })),
    cyl(0.085, 0.11, 0.05, 10, '#aeb8bd', { y: 0.15 }),
    cyl(0.1, 0.07, 0.04, 10, '#aeb8bd', { y: -0.15 }),
    flame(0.34, 0.1, 0, 0.02, '#ff7a12'),
    flame(0.22, 0.06, 0.06, 0.06, '#ffc02e'),
    flame(0.24, 0.06, -0.06, 0.05, '#ffc02e'),
  ]);
}

/** What a Songstress throws: one clear note, with two small ones after it. */
function songNote() {
  return merge([
    sphere(0.085, '#e8fff2', { y: -0.05, sx: 1.25, rz: 0.35 }, 11, 8),
    cyl(0.018, 0.018, 0.3, 6, '#a9f0c0', { x: 0.075, y: 0.12 }),
    rbox(0.13, 0.05, 0.03, '#a9f0c0', { x: 0.13, y: 0.25, rz: -0.55 }, 0.006),
    ...[[-0.2, 0.048], [-0.33, 0.032]].map(([z, r], i) => sphere(r, i ? '#5fd08a' : '#a9f0c0', { z, y: i * 0.05 }, 8, 6)),
  ]);
}

/** The Nautilus sends out a long striped shell that screws itself along. */
function auger() {
  const out = [cyl(0.004, 0.036, 0.14, 8, ELF.silver, { z: 0.32, rx: Math.PI / 2 })];
  for (let i = 0; i < 6; i++) out.push(torus(0.078 - i * 0.0095, 0.03 - i * 0.002, i % 2 ? '#c98a5a' : ELF.cream, { z: -0.12 + i * 0.066, rx: 0.16 }));
  out.push(cyl(0.03, 0.075, 0.42, 10, '#c98a5a', { z: 0.04, rx: Math.PI / 2 }), ...[0, 1, 2].map((i) => leaf(0.2, 0.12, ELF.moss, { pitch: 0.45, nu: 4 }).rotateY(Math.PI).translate(0, 0.04, -0.14).rotateZ((i * TURN) / 3)));
  return merge(out);
}

/** Shots lit from within, and those of plain plastic; see BRIGHT and DULL in effects.js. */
export const elfBright = { lantern: fireLantern, chime: songNote };
export const elfDull = { acorn: () => acorn(0.17), thistle: () => burr(0.18), auger };

// ---- how they burst --------------------------------------------------------------------------

/** Pieces fly, a ring runs outward over the ground, a mark is left on it for a while. */
function burstOf(layer, e, wx, wz, { parts, tints, count, speed, lift, rings, stain, each, extra }) {
  const y = layer.ctx.heightAt(wx, wz);
  const loose = layer.looseBricks(Math.round(count * Math.min(1.6, e.size / 1.4)), parts);
  for (let i = 0; i < loose.count; i++) {
    const [mesh, k] = loose.at(i);
    mesh.setColorAt(k, layer._c.set(tints[i % parts.length][Math.floor(i / parts.length) % tints[i % parts.length].length]));
  }
  const off = layer.fling({ ...loose, scale: [0.75, 0.5] }, wx, wz, { radius: e.size * 0.2, rise: 0.25, speed, lift, life: 1.5, each });
  const mark = layer.decal(...stain);
  mark.scale.set(e.size * 1.7, 1, e.size * 1.7);
  mark.rotation.y = wx * 7 + wz * 3;
  mark.position.set(wx, y + 0.03, wz);
  layer.group.add(mark);
  let t = 0;
  return {
    linger: 3.4,
    update: (fx, dt) => {
      t += dt;
      if (t < 1.6) off.update(fx, dt);
      for (const r of rings) r.update(t - (r.wait || 0));
      extra?.(t, dt);
      mark.material.opacity = stain[1] * Math.min(1, Math.max(0, (4 - t) / 2));
    },
    remove: () => {
      off.remove();
      for (const r of rings) r.remove();
      mark.removeFromParent();
      mark.material.dispose();
    },
  };
}

/** It cracks: bits of shell, half a cap and a good deal of dust. */
function acornBurst(layer, e, wx, wz) {
  const { bits, heightAt } = layer.ctx;
  const y = heightAt(wx, wz);
  const { size } = e;
  layer.nutParts ??= [leaf(0.3, 0.2, WHITE, { shape: 'petal', curl: -1.2, cup: -0.6, nu: 4, thick: 0.035 }).translate(0, 0, -0.14), rbox(0.09, 0.26, 0.05, WHITE, {}, 0.012), sphere(0.075, WHITE, { sy: 0.7 }, 8, 6)].map(layer.own);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TURN + near(0.2);
    const v = size * (0.9 + random() * 0.9);
    bits.puff(wx + sin(a) * 0.15, y + 0.12 + random() * 0.2, wz + cos(a) * 0.15, { vx: sin(a) * v, vz: cos(a) * v, vy: 0.4 + random() * 1.2, drag: 2.2, size: 0.09, size1: 0.2 + random() * 0.14, life: 0.7 + random() * 0.5, color: ['#c9ab7c', '#a5875c', '#e6d3ac'][i % 3] });
  }
  const ring = layer.pieceRing(layer.pieces.tile, [ELF.woodLight, ELF.woodDark, '#a8703a'], wx, wz, { radius: size * 1.15, count: Math.round(size * 10), time: 0.5, hop: 0.35, size: 0.9, from: 0.15 });
  return burstOf(layer, e, wx, wz, { parts: layer.nutParts, tints: [['#a8703a', '#c08a4c', '#8f5c2c'], [ELF.woodLight, '#e0bd80'], [ELF.woodDark, '#74583a']], count: 30, speed: 2.6, lift: 4.2, rings: [ring], stain: [0x3a2c1c, 0.5] });
}

/** Spines everywhere, and a cloud of violet down that takes its time to settle. */
function thistleBurst(layer, e, wx, wz) {
  const { bits, heightAt, particles } = layer.ctx;
  const y = heightAt(wx, wz);
  const { size } = e;
  layer.spineParts ??= [cyl(0.001, 0.028, 0.36, 5, WHITE), cyl(0.001, 0.02, 0.26, 5, WHITE), leaf(0.2, 0.09, WHITE, { curl: -0.8, nu: 3 })].map(layer.own);
  particles.glow.emit({ x: wx, y: y + 0.4, z: wz, life: 0.28, size: size * 1.4, size1: size * 0.7, color: [0.75, 0.35, 1, 0.5], color1: [0.4, 0.1, 0.9, 0] });
  // The first spines go straight out along the ground, faster than one can jump.
  const n = Math.round(size * 15);
  const spikes = layer.pieceRing((layer.dartGeo ??= layer.own(cyl(0.002, 0.036, 0.5, 5, WHITE, { rx: Math.PI / 2 }).rotateY(Math.PI))), ['#8458bb', '#c3a2e6', '#5f3a94'], wx, wz, { radius: size * 1.1, count: n, time: 0.34, hop: 0.2, size: 1.1, from: 0.1 });
  for (let i = 0; i < 26; i++) {
    const a = i * GOLDEN;
    const v = size * (0.4 + random());
    bits.emit('dome', { x: wx + sin(a) * 0.15, y: y + 0.3, z: wz + cos(a) * 0.15, vx: sin(a) * v, vz: cos(a) * v, vy: 1.4 + random() * 1.8, gravity: 3.2, drag: 1.8, life: 0.9 + random() * 0.5, size: 0.07 + random() * 0.05, size1: 0.045, color: ['#c3a2e6', '#8458bb', '#ecdcff'][i % 3] });
  }
  return burstOf(layer, e, wx, wz, { parts: layer.spineParts, tints: [['#8458bb', '#c3a2e6'], ['#5f3a94', '#ecdcff'], GREENS], count: 34, speed: 3.4, lift: 4.6, rings: [spikes], stain: [0x35204a, 0.45] });
}

/** A warm flash, shards of amber, and small flames that dance where it fell. */
function lanternBurst(layer, e, wx, wz) {
  const { bits, heightAt, particles } = layer.ctx;
  const y = heightAt(wx, wz);
  const { size } = e;
  layer.lampParts ??= [rbox(0.13, 0.17, 0.05, WHITE, { rz: 0.4 }, 0.014), sphere(0.06, WHITE, {}, 8, 6), torus(0.11, 0.016, WHITE, {}, Math.PI)].map(layer.own);
  particles.glow.emit({ x: wx, y: y + 0.45, z: wz, life: 0.3, size: size * 1.9, size1: size * 0.9, color: [1, 0.42, 0.06, 0.55], color1: [1, 0.2, 0.02, 0] });
  const ring = layer.pieceRing(layer.pieces.disc, ['#ffb62e', '#ff8a1a', '#ffe08a'], wx, wz, { radius: size * 1.15, count: Math.round(size * 11), time: 0.45, hop: 0.25, size: 1.05, from: 0.15 });
  const fires = Array.from({ length: 11 }, (_, i) => {
    const r = Math.sqrt((i + 0.2) / 11) * size * 0.75;
    const [x, z] = [wx + sin(i * GOLDEN) * r, wz + cos(i * GOLDEN) * r];
    return { x, z, h: heightAt(x, z), big: 1.9 - (r / size) * 0.9 };
  });
  layer.blazeGeo ??= layer.own(merge([sphere(0.1, WHITE, { y: 0.07 }, 9, 6), part(new THREE.ConeGeometry(0.094, 0.28, 9), WHITE, { y: 0.22 })]));
  const blaze = swarm(layer, layer.blazeGeo, ['#ff7a12', '#ffb62e', '#ff5410'], fires.length * 2, (i, t, at, turn) => {
    const f = fires[i >> 1];
    const inner = i % 2;
    at.set(f.x + inner * 0.03, f.h, f.z + inner * 0.06);
    turn.set(sin(t * 11 + i * 2) * 0.16, 0, sin(t * 13 + i) * 0.16);
    return f.big * (inner ? 0.62 : 1) * (0.82 + sin(t * 19 + i * 3) * 0.16) * easeOut(span(t, 0.05, 0.2)) * (1 - span(t, 1.0 + (i % 5) * 0.12, 1.6 + (i % 5) * 0.12));
  }, layer.brightMat);
  return burstOf(layer, e, wx, wz, {
    parts: layer.lampParts,
    tints: [[ELF.amber, ELF.pale, '#ff8a1a'], [ELF.pale, '#ff8a1a'], [ELF.silver]],
    count: 24,
    speed: 2.4,
    lift: 4.0,
    rings: [ring, blaze],
    stain: [0x14100c, 0.7],
    extra: (t, dt) => {
      if (t < 1.4 && random() < dt * 14) bits.puff(wx + near(size), y + 0.35, wz + near(size), { vy: 0.9, size1: 0.15, life: 0.9, color: ['#6f6b66', '#8d8a86'][Math.floor(random() * 2)] });
    },
  });
}

const SPORES = ['#e8d49a', '#c9a85a', '#fff3cf', '#b8934a'];

/** The puffball goes: no fire at all, but nobody will see or smell anything else for a while. */
function sporeBurst(layer, e, wx, wz) {
  const { bits, heightAt } = layer.ctx;
  const y = heightAt(wx, wz);
  const { size } = e;
  layer.skinParts ??= [leaf(0.44, 0.34, WHITE, { shape: 'petal', curl: -1.3, cup: -0.5, nu: 4, thick: 0.03 }).translate(0, 0, -0.2), rbox(0.09, 0.05, 0.34, WHITE, {}, 0.012), sphere(0.055, WHITE, {}, 7, 5)].map(layer.own);
  // Three rows of clouds, each narrower than the one below, that roll outward.
  for (let i = 0; i < 66; i++) {
    const row = i < 34 ? 0 : i < 54 ? 1 : 2;
    const a = i * GOLDEN;
    const v = size * [2.1, 1.35, 0.5][row] * (0.75 + random() * 0.5);
    bits.puff(wx + sin(a) * 0.2, y + 0.15 + row * 0.3, wz + cos(a) * 0.2, { vx: sin(a) * v, vz: cos(a) * v, vy: [0.35, 1.1, 2.1][row] + random() * 0.4, drag: 2.3, size: 0.16, size1: 0.34 + random() * 0.22, life: 1.0 + random() * 0.9, color: SPORES[i % 4] });
  }
  const n = Math.round(size * 12);
  const rings = [[layer.pieces.disc, ['#fff3cf', '#e8d49a', ELF.leaf], 1.5, 0.6], [layer.pieces.tile, ['#c9a85a', ELF.woodLight], 1.15, 0.65]].map(([geo, colors, out, time]) => layer.pieceRing(geo, colors, wx, wz, { radius: size * out, count: n, time, hop: 0.35, size: 1.15, from: 0.12 }));
  return burstOf(layer, e, wx, wz, {
    parts: layer.skinParts,
    tints: [[ELF.cream, '#d8c39a', '#c9ad7d'], [ELF.wood, ELF.woodDark], SPORES],
    count: 30,
    speed: 2.8,
    lift: 4.8,
    rings,
    stain: [0x6b5526, 0.55],
    // What is left of it hangs about.
    extra: (t, dt) => {
      for (let i = t < 1.6 ? dt * 22 : 0; i > random(); i--) bits.emit('dome', { x: wx + near(size * 2.2), y: y + 0.9 + random() * 0.6, z: wz + near(size * 2.2), vy: -0.35, vx: near(0.4), vz: near(0.4), life: 1.3, size: 0.045, size1: 0.03, color: SPORES[Math.floor(random() * 4)] });
    },
  });
}

/** By the `kind` of a blast; a `keg` only if elves pushed it there. */
export const elfBursts = { acorn: acornBurst, thistle: thistleBurst, lantern: lanternBurst, keg: sporeBurst };

/** A cart that never got there: the puffball rolls off and sighs itself flat. */
export function sigh(layer, e, wx, wz) {
  const { bits, heightAt } = layer.ctx;
  const owner = e.owner ?? PLAYER;
  const tc = teamColors(owner);
  const y = heightAt(wx, wz);
  layer.looseBalls ??= {};
  layer.looseBalls[owner] ??= layer.own(merge(puffball(tc)));
  const geo = layer.looseBalls[owner];
  if (!geo.boundingBox) geo.computeBoundingBox();
  const low = -geo.boundingBox.min.y;
  const ball = new THREE.Mesh(geo, layer.looseMat);
  ball.castShadow = true;
  ball.receiveShadow = true;
  layer.group.add(ball);
  layer.cartParts ??= [rbox(0.09, 0.05, 0.36, WHITE, {}, 0.012), rbox(0.2, 0.045, 0.26, WHITE, {}, 0.012), torus(0.13, 0.026, WHITE, { rx: Math.PI / 2 })].map(layer.own);
  const loose = layer.looseBricks(12, layer.cartParts);
  for (let i = 0; i < loose.count; i++) {
    const [mesh, k] = loose.at(i);
    mesh.setColorAt(k, layer._c.set(i % 5 === 1 ? tc.main : [ELF.wood, ELF.woodLight, ELF.woodDark][i % 3]));
  }
  const off = layer.fling({ ...loose, scale: [0.85, 0.2] }, wx, wz, { radius: 0.35, rise: 0.5, speed: 0.9, lift: 2.4, life: Math.max(2, e.life - 0.1) });
  const way = ((e.x * 13 + e.y * 7) % 100) * 0.0628;
  return {
    update: (fx, dt) => {
      const seen = layer.visibleAt(wx, wz);
      ball.visible = seen;
      for (const mesh of loose.meshes) mesh.visible = seen;
      off.update(fx, dt);
      const roll = easeOut(span(fx.t, 0, 1.1));
      const flat = easeOut(span(fx.t, 0.3, 2.6));
      const sink = span(fx.life - fx.t, 4, 0);
      const tall = 1 - flat * 0.74 + sin(fx.t * 14) * 0.05 * (1 - flat);
      ball.scale.set(1 + flat * 0.22, tall, 1 + flat * 0.22);
      ball.rotation.set(0, way + roll * 1.4, 0);
      ball.position.set(wx + sin(way) * roll * 0.35, y + low * tall - sink * 0.5, wz + cos(way) * roll * 0.35);
      if (seen && flat > 0 && flat < 1) for (let i = dt * 26 * (1 - flat); i > random(); i--) bits.puff(ball.position.x + near(0.2), y + low * 2 * tall, ball.position.z + near(0.2), { vx: near(0.5), vz: near(0.5), vy: 0.9 + random() * 0.6, size: 0.05, size1: 0.17, life: 1, color: SPORES[Math.floor(random() * 4)] });
    },
    remove: () => {
      off.remove();
      ball.removeFromParent();
    },
  };
}

// ---- marks ---------------------------------------------------------------------------------------

/** A soft ring of dusk to lie down in. */
function sleepRing() {
  const out = [torus(0.41, 0.026, '#7f8bea', { rx: Math.PI / 2 })];
  for (let i = 0; i < 9; i++) out.push(sphere(i % 3 ? 0.045 : 0.066, i % 3 ? '#b3a6f4' : '#e6e1ff', { x: sin((i * TURN) / 9) * 0.41, y: 0.012, z: cos((i * TURN) / 9) * 0.41, sy: 0.7 }, 9, 6));
  return merge(out);
}

/** Leaves that go round and round whoever is not there. */
function hushRing() {
  const out = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TURN;
    out.push(leaf(0.27, 0.13, [ELF.moss, '#dfe9d8', ELF.leaf, ELF.silver][i % 4], { pitch: 0.35, curl: -0.7, thick: 0.02, nu: 4 }).rotateY(Math.PI / 2 - 0.25).translate(0, 0.03 + (i % 2) * 0.05, 0.42).rotateY(a));
  }
  return merge(out);
}

/** Petals and a wreath of green at the feet of whoever is getting better. */
function bloomRing() {
  const out = [torus(0.4, 0.016, '#8fd16a', { rx: Math.PI / 2 })];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TURN;
    out.push(blossom(sin(a) * 0.41, 0.03, cos(a) * 0.41, 0.085, i % 2 ? '#ffc4d9' : '#ff96ba'), leaf(0.15, 0.09, ELF.leaf, { pitch: 0.2, curl: -0.4, thick: 0.02, nu: 3 }).rotateY(Math.PI / 2).translate(-0.07, 0.015, 0.41).rotateY(a + TURN / 10));
  }
  return merge(out);
}

/** A fat letter Z, half a tile high, that looks to +Z. */
const zed = () => merge([rbox(0.4, 0.11, 0.1, '#ecebff', { y: 0.19 }, 0.02), rbox(0.4, 0.11, 0.1, '#ecebff', { y: -0.19 }, 0.02), rbox(0.45, 0.11, 0.1, '#b9b4ff', { rz: 0.76 }, 0.02)]);

/** For the table RINGS in units.js. The `zeds` are not a ring; `snore` sets them. */
export const ELF_RINGS = {
  sleep: { max: 96, geometry: sleepRing, look: 'glowMat', turn: 0.4 },
  hush: { max: 96, geometry: hushRing, turn: 1.1 },
  bloom: { max: 96, geometry: bloomRing, turn: 0.7 },
  zeds: { max: 288, geometry: zed, look: 'glowMat' },
};

const _tilt = new THREE.Matrix4();
const _spot = new THREE.Vector3();

/** Three Zs that rise from a sleeper `u`, one after the other, and grow on the way. */
export function snore(layer, u, x, y, z, clock) {
  const mesh = layer.rings.zeds;
  const { height } = layer.metrics(u);
  for (let i = 0; i < 3; i++) {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    const k = (clock * 0.36 + i / 3 + u.id * 0.37) % 1;
    const size = (0.34 + k * 0.44) * Math.min(1, k * 6, (1 - k) * 4);
    const m = layer._m.copy(layer.ctx.rig.camera.matrixWorld).setPosition(0, 0, 0);
    m.multiply(_tilt.makeRotationZ(sin(clock * 2 + i * 2 + u.id) * 0.22)).scale(_spot.setScalar(Math.max(0.001, size)));
    m.setPosition(x + 0.1 + k * 0.6 + sin(k * 6 + u.id) * 0.1, y + height + 0.05 + k * 1.3, z);
    mesh.setMatrixAt(mesh.count++, m);
  }
}

/** Draws a figure in clear plastic while nobody else can see it, and in its own again after. */
export function veil(layer, f, hidden) {
  if (!!f.veiled === hidden) return;
  f.veiled = hidden;
  layer.veilMat ??= plastic(layer.ctx.fog, { key: 'brick-veil', roughness: 0.2, clearcoat: 0.9, transparent: true, opacity: 0.42 });
  f.root.traverse((o) => {
    if (!o.isMesh) return;
    o.userData.solid ??= o.material;
    o.material = hidden ? layer.veilMat : o.userData.solid;
  });
}
