// What the spellcasters' spells look like in toy plastic. Each function takes
// the effects layer, the effect and the place it happens, and returns
// { update(fx, dt), remove() } like the other effects. The plates of slime that
// a mire is made of are here as well.

import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash } from '../../../src/three/geo.js';
import { BRICK_COLORS as C, PITCH, merge, part, plastic, rbox, sphere, stud } from './kit.js';

const TURN = Math.PI * 2;
const { random } = Math;
const near = (r) => (random() - 0.5) * r;
/** Runs from 0 to 1 while t goes from `from` to `to`. */
const span = (t, from, to) => Math.min(1, Math.max(0, (t - from) / (to - from)));
const easeOut = (k) => 1 - (1 - k) ** 3;

// ---- slime -------------------------------------------------------------------------

/**
 * A flat puddle with a wavy, rounded edge, `h` thick, standing on y = 0.
 * `reach(angle)` may hold the edge back; angles run from +Z toward +X.
 */
export function blobPlate(r, h, color, seed = 0, reach = null) {
  const edge = [[0, 0], [0, 1], [0.86, 1], [0.95, 0.86], [0.99, 0.5], [1, 0]].slice(1);
  const g = new THREE.LatheGeometry([...edge].reverse().map(([x, y]) => new THREE.Vector2(x * r, y * h)), 44);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const [x, z] = [pos.getX(i), pos.getZ(i)];
    const a = Math.atan2(x, z);
    const wave = 1 + Math.sin(a * 5 + seed) * 0.045 + Math.sin(a * 8 + seed * 2.3) * 0.026 + Math.sin(a * 2 + seed * 5) * 0.015;
    const k = reach ? Math.min(wave, reach(a) / r) : wave;
    pos.setX(i, x * k);
    pos.setZ(i, z * k);
  }
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const smooth = mergeVertices(g, 1e-4);
  smooth.computeVertexNormals();
  return part(smooth, color);
}

/** Half a ball standing on y = 0. */
export const bubbleDome = (r, color) => part(new THREE.SphereGeometry(r, 12, 6, 0, TURN, 0, Math.PI / 2), color);

/** The bog itself: spreads fast, lies there bubbling, and sinks away at the end. */
export function mire(layer, e, wx, wz) {
  const { heightAt, bits, fog } = layer.ctx;
  const size = e.size || 2.5;
  const ground = heightAt(wx, wz);
  layer.slimeMat ??= layer.own(plastic(fog, { key: 'brick-slime', roughness: 0.22, clearcoat: 0.9, transparent: true, opacity: 0.8 }));
  layer.bubbleGeo ??= layer.own(merge([bubbleDome(1, '#ffffff'), sphere(0.17, '#ffffff', { x: -0.42, y: 0.78, z: 0.36 }, 6, 5)]));
  // It stops at the water's edge.
  const reach = (a) => {
    let r = 0.3;
    while (r < size * 1.15 && heightAt(wx + Math.sin(a) * r, wz + Math.cos(a) * r) > ground - 0.06) r += 0.1;
    return r;
  };
  const seed = (e.x * 0.7 + e.y) % 7;
  const geos = [blobPlate(size, 0.035, '#1d3517', seed, reach), blobPlate(size * 0.86, 0.05, '#2f5220', seed + 1.4, (a) => reach(a) * 0.88)];
  const N = Math.ceil(size / PITCH);
  for (let i = -N; i <= N; i++) {
    for (let j = -N; j <= N; j++) {
      const [x, z] = [i * PITCH, j * PITCH];
      const r = Math.hypot(x, z);
      if (r < size * 0.8 && hash(i * 7 + j * 13 + 900) < 0.22 && r < reach(Math.atan2(x, z)) * 0.8) geos.push(stud(hash(i + j * 5 + 77) < 0.5 ? '#47732c' : '#38601f', x, 0.045, z, 8));
    }
  }
  const plate = new THREE.Mesh(merge(geos), layer.slimeMat);
  plate.receiveShadow = true;
  plate.renderOrder = 2;
  const BUBBLES = Math.round(size * 13);
  const bubbles = new THREE.InstancedMesh(layer.bubbleGeo, layer.slimeMat, BUBBLES);
  bubbles.frustumCulled = false;
  bubbles.renderOrder = 3;
  const spots = Array.from({ length: BUBBLES }, (_, i) => {
    const a = i * 2.39996;
    const r = Math.min(Math.sqrt((i + 0.5) / BUBBLES) * size * 0.9, reach(a) * 0.85);
    bubbles.setColorAt(i, layer._c.set(['#6fa032', '#8cbc3e', '#52802c'][i % 3]));
    return { x: Math.sin(a) * r, z: Math.cos(a) * r, big: 0.06 + hash(i * 3 + 5) * 0.11, pace: 0.45 + hash(i + 31) * 0.5, off: hash(i * 11), burst: -1 };
  });
  const holder = new THREE.Group();
  holder.add(plate, bubbles);
  holder.position.set(wx, ground, wz);
  layer.group.add(holder);
  return {
    update: (fx) => {
      const seen = layer.visibleAt(wx, wz);
      holder.visible = seen;
      if (!seen) return;
      const spread = easeOut(span(fx.t, 0, 0.5));
      const gone = span(fx.life - fx.t, 1, 0);
      const wide = Math.max(0.01, spread * (1 - gone * 0.35));
      plate.scale.set(wide, 1, wide);
      plate.position.y = 0.012 - gone * gone * 0.075;
      spots.forEach((s, i) => {
        const turn = fx.t * s.pace + s.off;
        const k = turn % 1;
        // Swells slowly, then is gone at a stroke, leaving a few drops.
        const r = s.big * (k < 0.9 ? Math.sin((k / 0.9) * 1.45) : 0) * spread * (1 - gone);
        if (k >= 0.9 && s.burst !== Math.floor(turn)) {
          s.burst = Math.floor(turn);
          if (i % 2 && gone < 0.5) for (let n = 0; n < 3; n++) bits.emit('dome', { x: wx + s.x * wide, y: ground + 0.08, z: wz + s.z * wide, vx: near(0.9), vz: near(0.9), vy: 1 + random() * 0.6, gravity: 5, life: 0.45, size: 0.035, color: '#8cbc3e' });
        }
        layer._m.makeScale(Math.max(0.001, r), Math.max(0.001, r * 0.85), Math.max(0.001, r)).setPosition(s.x * wide, plate.position.y + 0.045, s.z * wide);
        bubbles.setMatrixAt(i, layer._m);
      });
      bubbles.instanceMatrix.needsUpdate = true;
    },
    remove: () => {
      holder.removeFromParent();
      plate.geometry.dispose();
      bubbles.dispose();
    },
  };
}

// ---- small spells on one unit ----------------------------------------------------------

/** Gold studs and little crosses wind upward round whoever is mended. */
export function mend(layer, e, wx, wz) {
  const { heightAt, bits, particles } = layer.ctx;
  const y = heightAt(wx, wz);
  particles.glow.emit({ x: wx, y: y + 0.5, z: wz, vy: 0.3, life: 0.9, size: 1.1, size1: 1.7, color: [1, 0.6, 0.12, 0.5], color1: [1, 0.4, 0.05, 0] });
  let due = 0;
  let turn = 0;
  return {
    update: (fx, dt) => {
      for (due += dt * 40 * (1 - span(fx.t, 0.5, 0.85)); due >= 1; due--) {
        const a = turn * 1.1;
        const r = 0.46 - (turn % 3) * 0.06;
        const cross = turn % 4 === 0;
        turn++;
        bits.emit(cross ? 'plus' : 'disc', { x: wx + Math.cos(a) * r, y: y + 0.1 + random() * 0.15, z: wz + Math.sin(a) * r, vx: -Math.sin(a) * 0.55 - Math.cos(a) * 0.2, vz: Math.cos(a) * 0.55 - Math.sin(a) * 0.2, vy: 1.5 + random() * 0.5, life: 0.85, size: cross ? 0.25 : 0.16, size1: cross ? 0.3 : 0.08, twirl: 5, color: cross ? '#ffe08a' : ['#ffb81f', '#f2c230', '#fff0b8'][turn % 3] });
      }
    },
  };
}

/** A pop, a cloud of yellow and white, and feathers rocking down out of it. */
export function duckPuff(layer, e, wx, wz) {
  const { heightAt, bits, particles } = layer.ctx;
  const y = heightAt(wx, wz) + 0.45;
  particles.glow.emit({ x: wx, y, z: wz, life: 0.28, size: 0.9, size1: 1.9, color: [1, 0.75, 0.2, 0.55], color1: [1, 0.6, 0.1, 0] });
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * TURN + near(0.3);
    const v = 1.1 + random() * 1.1;
    bits.puff(wx + Math.cos(a) * 0.12, y + near(0.4), wz + Math.sin(a) * 0.12, { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 0.2 + random() * 1.1, size: 0.09, size1: 0.2 + random() * 0.1, life: 0.55 + random() * 0.4, drag: 2.6, color: ['#ffffff', '#ffd84a', '#fff3c4'][i % 3] });
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    bits.emit('feather', { x: wx + Math.cos(a) * 0.2, y: y + 0.3, z: wz + Math.sin(a) * 0.2, vx: Math.cos(a) * (0.7 + random() * 0.7), vz: Math.sin(a) * (0.7 + random() * 0.7), vy: 2 + random() * 0.9, gravity: 2.6, drag: 1.5, life: 1.3 + random() * 0.4, size: 0.26, spin: 2 + near(3), twirl: 3, color: i % 3 ? '#ffe14d' : '#ffffff' });
  }
  return {};
}

/** Two strands of red and orange flames whirl up round somebody and are gone. */
export function frenzy(layer, e, wx, wz) {
  const { heightAt, bits, particles } = layer.ctx;
  const y = heightAt(wx, wz);
  layer.flameGeo ??= layer.own(merge([sphere(0.09, '#ffffff', {}, 10, 7), part(new THREE.ConeGeometry(0.084, 0.24, 10), '#ffffff', { y: 0.13 })]));
  const N = 26;
  const flames = new THREE.InstancedMesh(layer.flameGeo, layer.brightMat, N);
  flames.frustumCulled = false;
  for (let i = 0; i < N; i++) flames.setColorAt(i, layer._c.set(['#ff3414', '#ff7a12', '#e01808', '#ffa51f'][i % 4]));
  layer.group.add(flames);
  particles.glow.emit({ x: wx, y: y + 0.6, z: wz, life: 0.7, size: 1.2, size1: 1.9, color: [1, 0.16, 0.03, 0.5], color1: [0.8, 0.02, 0, 0] });
  return {
    update: (fx, dt) => {
      for (let i = 0; i < N; i++) {
        const n = i >> 1;
        // Each flame follows the one before it up the spiral.
        const k = span(fx.t, n * 0.028, n * 0.028 + 0.72);
        const a = (i % 2) * Math.PI + k * 8.5 - n * 0.16;
        const r = 0.52 - k * 0.16;
        const s = k > 0 && k < 1 ? Math.sin(k * Math.PI) ** 0.6 * (1.25 - n * 0.045) : 0.001;
        layer._q.setFromEuler(layer._e.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5));
        flames.setMatrixAt(i, layer._m.compose(layer._v.set(wx + Math.cos(a) * r, y + 0.1 + k * 1.35, wz + Math.sin(a) * r), layer._q, layer._s.setScalar(s)));
      }
      layer._s.setScalar(1);
      flames.instanceMatrix.needsUpdate = true;
      if (fx.t < 0.8 && random() < dt * 14) bits.emit('plus', { x: wx + near(0.7), y: y + 0.5 + random() * 0.6, z: wz + near(0.7), vy: 1.4, life: 0.5, size: 0.1, size1: 0.05, twirl: 9, color: '#ff8a1f' });
    },
    remove: () => {
      flames.removeFromParent();
      flames.dispose();
    },
  };
}

// ---- spells on a place -------------------------------------------------------------------

/** Golden bars of light drop out of the sky one after another and burn down. */
export function lightfall(layer, e, wx, wz) {
  const { heightAt, bits, particles } = layer.ctx;
  const size = e.size || 2;
  const HIGH = 5.2;
  const FALL = 0.15;
  const N = 20;
  layer.shaftGeo ??= layer.own(rbox(1, 1, 1, '#ffffff', { y: 0.5 }, 0.06));
  layer.shaftMat ??= layer.own(layer.ctx.fog.patch(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false }), { key: 'brick-shaft' }));
  // Every shaft is a thin bright core in a wide amber sleeve.
  const bars = new THREE.InstancedMesh(layer.shaftGeo, layer.shaftMat, N * 2);
  bars.frustumCulled = false;
  bars.renderOrder = 6;
  const shafts = Array.from({ length: N }, (_, i) => {
    const a = i * 2.39996;
    const r = Math.sqrt((i + 0.3) / N) * size * 0.95;
    bars.setColorAt(i * 2, layer._c.set('#ffe27a'));
    bars.setColorAt(i * 2 + 1, layer._c.set(i % 2 ? '#ff9d1c' : '#ffb52e'));
    const [x, z] = [wx + Math.cos(a) * r, wz + Math.sin(a) * r];
    return { x, z, y: heightAt(x, z), at: ((i * 7) % N) * 0.026, wide: 0.13 + hash(i * 5) * 0.08, down: false };
  });
  layer.group.add(bars);
  const ground = heightAt(wx, wz);
  particles.glow.emit({ x: wx, y: ground + 0.5, z: wz, life: 0.9, size: size * 1.5, size1: size * 2.2, color: [1, 0.5, 0.08, 0.38], color1: [1, 0.3, 0.02, 0] });
  const ring = layer.pieceRing(layer.pieces.tile, ['#f5b81f', '#ffe08a', '#e08a12'], wx, wz, { radius: size, count: Math.round(size * 15), time: 0.75, hop: 0.2, size: 1, from: 0.35 });
  return {
    update: (fx, dt) => {
      ring.update(fx.t - 0.12);
      shafts.forEach((s, i) => {
        const t = fx.t - s.at;
        const drop = span(t, 0, FALL);
        const burn = span(t, FALL + 0.08, FALL + 0.5);
        const on = t > 0 && burn < 1;
        const foot = s.y + (1 - drop) * HIGH;
        // It burns down from the top like a candle, and thins as it goes.
        const tall = on ? HIGH * (0.35 + 0.65 * drop) * (1 - burn) ** 1.6 : 0;
        for (const [n, k] of [[i * 2, 0.42], [i * 2 + 1, 1]]) {
          const w = on ? s.wide * k * (1 - burn * 0.5) : 0.0001;
          bars.setMatrixAt(n, layer._m.makeScale(w, Math.max(0.0001, tall), w).setPosition(s.x, foot, s.z));
        }
        if (drop < 1 || s.down) return;
        s.down = true;
        particles.glow.emit({ x: s.x, y: s.y + 0.2, z: s.z, life: 0.3, size: 0.8, size1: 0.35, color: [1, 0.55, 0.1, 0.6], color1: [1, 0.3, 0.02, 0] });
        for (let n = 0; n < 5; n++) bits.emit('disc', { x: s.x, y: s.y + 0.08, z: s.z, vx: near(2.6), vz: near(2.6), vy: 1.6 + random() * 1.6, gravity: 7, life: 0.6, size: 0.12, spin: 10, color: ['#ffc42e', '#fff0b8', '#ff9d1c'][n % 3] });
      });
      bars.instanceMatrix.needsUpdate = true;
      // Motes float up out of the glow.
      if (fx.t > 0.2 && random() < dt * 30) {
        const a = random() * TURN;
        const r = Math.sqrt(random()) * size;
        bits.emit('plus', { x: wx + Math.cos(a) * r, y: ground + 0.15, z: wz + Math.sin(a) * r, vy: 0.9 + random() * 0.6, life: 0.8, size: 0.13, size1: 0.05, twirl: 6, color: '#ffd24a' });
      }
    },
    remove: () => {
      ring.remove();
      bars.removeFromParent();
      bars.dispose();
    },
  };
}

/** The ground tips open in slabs, and bones fly up out of the hole. */
export function unearth(layer, e, wx, wz) {
  const { heightAt, bits } = layer.ctx;
  const size = e.size || 1;
  const y = heightAt(wx, wz);
  layer.pitGeo ??= layer.own(blobPlate(0.5, 0.02, '#1a120c', 2));
  layer.slabGeo ??= layer.own(merge([rbox(0.4, 0.1, 0.42, C.brown, { y: 0.05, z: 0.2 }, 0.02), rbox(0.4, 0.04, 0.42, C.green, { y: 0.115, z: 0.2 }, 0.012), stud(C.green, -0.1, 0.13, 0.12, 8), stud(C.green, 0.1, 0.13, 0.12, 8), stud(C.green, 0.1, 0.13, 0.3, 8)]));
  const holder = new THREE.Group();
  const pit = new THREE.Mesh(layer.pitGeo, layer.looseMat);
  pit.receiveShadow = true;
  const SLABS = 7;
  const slabs = new THREE.InstancedMesh(layer.slabGeo, layer.looseMat, SLABS);
  slabs.castShadow = true;
  slabs.receiveShadow = true;
  slabs.frustumCulled = false;
  holder.add(pit, slabs);
  holder.position.set(wx, y, wz);
  layer.group.add(holder);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TURN;
    bits.puff(wx + Math.cos(a) * size * 0.45, y + 0.1, wz + Math.sin(a) * size * 0.45, { vx: Math.cos(a) * size * 1.5, vz: Math.sin(a) * size * 1.5, vy: 0.5 + random() * 0.5, size: 0.08, size1: 0.26, life: 0.9 + random() * 0.4, color: i % 2 ? '#a58d6b' : '#7d6448' });
  }
  for (let i = 0; i < 18; i++) {
    const a = random() * TURN;
    const v = 0.5 + random() * 1.5 * size;
    if (i < 9) bits.emit('bone', { x: wx, y: y + 0.15, z: wz, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 3.2 + random() * 1.8, gravity: 8.5, life: 1.05, size: 0.75 + random() * 0.4, spin: 9 + near(6), color: i % 3 ? C.bone : '#fff8e2' });
    else bits.emit('disc', { x: wx, y: y + 0.1, z: wz, vx: Math.cos(a) * v * 1.3, vz: Math.sin(a) * v * 1.3, vy: 2.2 + random() * 2, gravity: 9, life: 0.8, size: 0.16, spin: 11, color: i % 2 ? C.brown : '#4a2f1c' });
  }
  return {
    update: (fx) => {
      const open = easeOut(span(fx.t, 0, 0.16));
      const shut = span(fx.t, fx.life * 0.6, fx.life);
      const wide = Math.max(0.01, size * open * (1 - shut));
      pit.scale.set(wide * 1.25, 1, wide * 1.25);
      for (let i = 0; i < SLABS; i++) {
        const a = (i / SLABS) * TURN + 0.3;
        const lean = open * (1.05 - (i % 3) * 0.18) * (1 - shut);
        layer._q.setFromEuler(layer._e.set(-lean, a, 0, 'YXZ'));
        layer._m.compose(layer._v.set(Math.sin(a) * size * 0.5, -0.12 + open * 0.1 - shut * 0.14, Math.cos(a) * size * 0.5), layer._q, layer._s.setScalar(size * (0.85 + (i % 2) * 0.2)));
        slabs.setMatrixAt(i, layer._m);
      }
      layer._e.order = 'XYZ';
      layer._s.setScalar(1);
      slabs.instanceMatrix.needsUpdate = true;
    },
    remove: () => {
      holder.removeFromParent();
      slabs.dispose();
    },
  };
}
