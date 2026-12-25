// What the casters do to the world: mending, ducks, falling light, frenzy, the
// opened grave and the mire. Same rules as spells.js: each function draws one
// game effect and returns the { update, remove } record the effects layer keeps.

import * as THREE from 'three';
import { dodeca, ico, merge } from './geo.js';
import { SWATCH } from './palette.js';
import { around, clamp01, ease, wave } from './spells.js';

const { random } = Math;
const near = (r) => (random() - 0.5) * 2 * r;
const smooth = (t) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};
const BONE = '#f1e8cf';

/** Warm gold winds up round somebody who is being patched up. */
export function mend(layer, e, wx, wz) {
  const { surfaceAt, particles } = layer.ctx;
  const { glow } = particles;
  const y = surfaceAt(wx, wz);
  const size = Math.max(0.5, e.size || 0.6);
  const ring = wave(layer, wx, wz, size * 1.25, { color: 0xf9ca58, pale: 0xfff3c4, width: 0.3, fill: 0.4, rays: 8, solid: true });
  glow.emit({ x: wx, y: y + 0.5, z: wz, life: 0.9, size: 1.1, size1: 1.9, color: [1, 0.72, 0.25, 0.5], color1: [1, 0.55, 0.1, 0] });
  let t = 0;
  let due = 0;
  return {
    linger: 0.5,
    update: (fx, dt) => {
      t += dt;
      ring.set(0.35 + 0.6 * ease(clamp01(t / 0.4)), 0.85 * clamp01((1.3 - t) / 0.7));
      if (t > 1) return;
      for (due += dt * 70; due > 1; due--) {
        // Two strands climb round each other, with loose sparkles between them.
        const loose = random() < 0.35;
        const a = t * 9 + (random() < 0.5 ? Math.PI : 0) + near(0.25);
        const r = loose ? random() * size * 0.7 : size * (0.8 - 0.3 * t);
        glow.emit({ x: wx + Math.cos(a) * r, y: y + (loose ? 0.1 + random() * 0.6 : 0.1 + t * 1.15), z: wz + Math.sin(a) * r, vy: 0.45 + random() * 0.4, life: 0.55 + random() * 0.35, size: loose ? 0.17 : 0.2, size1: 0.03, color: [1, 0.86, 0.42, 1], color1: [1, 0.6, 0.12, 0], drag: 0.5 });
      }
    },
    remove: ring.remove,
  };
}

/** A puff of yellow and white, and a few feathers that take their time. */
export function duck(layer, e, wx, wz) {
  const { surfaceAt, particles, palette } = layer.ctx;
  const y = surfaceAt(wx, wz);
  particles.glow.emit({ x: wx, y: y + 0.5, z: wz, life: 0.22, size: 1.5, size1: 0.7, color: [1, 0.95, 0.6, 0.8], color1: [1, 0.8, 0.2, 0] });
  for (let i = 0; i < 26; i++) {
    const [cx, cz] = around(1);
    const v = 0.5 + random() * 1.3;
    const pale = random() < 0.55;
    particles.smoke.emit({ x: wx + cx * 0.15, y: y + 0.2 + random() * 0.7, z: wz + cz * 0.15, vx: cx * v, vy: 0.2 + random() * 0.8, vz: cz * v, life: 0.6 + random() * 0.45, size: 0.4, size1: 0.95, color: pale ? [1, 1, 0.96, 0.8] : [1, 0.86, 0.3, 0.8], color1: pale ? [1, 1, 1, 0] : [1, 0.92, 0.55, 0], drag: 2.4 });
  }
  const n = 9;
  const feathers = new THREE.InstancedMesh((layer.featherGeo ??= layer.own(ico(0.1, 0, '#ffffff', { sx: 0.5, sy: 0.12, sz: 1.35 }))), palette.matte, n);
  const list = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + random();
    feathers.setColorAt(i, layer._c.set(i % 3 ? 0xffd21e : 0xfffdf0));
    return { a, r: 0.35 + random() * 0.55, up: 0.75 + random() * 0.7, turn: random() * 6, s: 0.7 + random() * 0.6, pace: 0.35 + random() * 0.25 };
  });
  feathers.castShadow = true;
  feathers.frustumCulled = false;
  layer.group.add(feathers);
  const euler = new THREE.Euler();
  let t = 0;
  return {
    linger: 1.6,
    update: (fx, dt) => {
      t += dt;
      list.forEach((f, i) => {
        const out = f.r * ease(clamp01(t / 0.5));
        // Up with the puff, then down from side to side.
        const h = Math.max(0.03, f.up * ease(clamp01(t / 0.3)) * 1.3 - Math.max(0, t - 0.25) * f.pace);
        const swing = h > 0.04 ? Math.sin(t * 5 + f.turn) : 0;
        const k = f.s * clamp01((2.7 - t) / 0.4);
        layer._v.set(wx + Math.cos(f.a) * out + swing * 0.12, y + h, wz + Math.sin(f.a) * out);
        feathers.setMatrixAt(i, layer._m.compose(layer._v, layer._q.setFromEuler(euler.set(0.2, f.turn + t, swing * 0.7)), layer._s2.setScalar(Math.max(0.001, k))));
      });
      feathers.instanceMatrix.needsUpdate = true;
    },
    remove: () => {
      feathers.removeFromParent();
      feathers.dispose();
    },
  };
}

// ---- falling light -------------------------------------------------------------------

const SHAFT_VERT = /* glsl */ `
attribute vec4 aShaft; // x, z, radius, delay
attribute float aLean;
uniform float uTime;
varying vec2 vAt;
varying float vK;
varying float vRim;
void main() {
  vAt = vec2( position.x, position.y );
  float t = uTime - aShaft.w;
  // Each one shoots down, stands for a moment and thins out to nothing.
  float down = clamp( t / 0.16, 0.0, 1.0 );
  vK = step( 0.0, t ) * clamp( 1.0 - ( t - 0.35 ) / 0.4, 0.0, 1.0 );
  float r = aShaft.z * ( 0.35 + 0.65 * vK ) * ( 1.0 - 0.35 * position.y );
  float y = mix( 1.0 - down, 1.0, position.y ) * 7.0;
  vec4 wp = modelMatrix * vec4( aShaft.x + position.x * r + y * aLean, y, aShaft.y + position.z * r - y * 0.12, 1.0 );
  vec3 n = normalize( vec3( position.x, 0.0, position.z ) );
  vRim = abs( dot( n, normalize( cameraPosition - wp.xyz ) ) );
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const SHAFT_FRAG = /* glsl */ `
varying vec2 vAt;
varying float vK;
varying float vRim;
void main() {
  float core = smoothstep( 0.1, 1.0, vRim );
  float glow = vK * core * core * pow( 1.0 - vAt.y, 1.3 ) * smoothstep( 0.0, 0.05, vAt.y );
  if ( glow < 0.004 ) discard;
  gl_FragColor = vec4( mix( vec3( 1.0, 0.76, 0.28 ), vec3( 1.0, 0.97, 0.8 ), core * core * glow ), glow * 0.8 );
}`;

/** Shafts and motes of golden light come down all over the circle and burn out. */
export function lightfall(layer, e, wx, wz, rnd) {
  const { surfaceAt, particles } = layer.ctx;
  const { glow, spark, smoke } = particles;
  const size = e.size || 2;
  const n = 11;
  const at = new Float32Array(n * 4);
  const lean = new Float32Array(n);
  const base = surfaceAt(wx, wz);
  const falls = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + rnd(i) * 0.5;
    const r = i ? size * (0.25 + 0.68 * Math.sqrt(rnd(i + 20))) : 0;
    const wait = i ? 0.05 + (i / n) * 0.6 : 0;
    at.set([Math.cos(a) * r, Math.sin(a) * r, 0.2 + rnd(i + 40) * 0.2 + (i ? 0 : 0.18), wait], i * 4);
    lean[i] = 0.1 + (rnd(i + 60) - 0.5) * 0.06;
    falls.push({ x: wx + Math.cos(a) * r, z: wz + Math.sin(a) * r, at: wait + 0.14, done: false });
  }
  const tube = new THREE.CylinderGeometry(1, 1, 1, 14, 5, true).translate(0, 0.5, 0);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = tube.index;
  geo.setAttribute('position', tube.attributes.position);
  geo.setAttribute('aShaft', new THREE.InstancedBufferAttribute(at, 4));
  geo.setAttribute('aLean', new THREE.InstancedBufferAttribute(lean, 1));
  geo.instanceCount = n;
  const mat = new THREE.ShaderMaterial({ vertexShader: SHAFT_VERT, fragmentShader: SHAFT_FRAG, uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.FrontSide });
  const shafts = new THREE.Mesh(geo, mat);
  shafts.position.set(wx, base, wz);
  shafts.frustumCulled = false;
  shafts.renderOrder = 12;
  layer.group.add(shafts);
  const ring = wave(layer, wx, wz, size, { color: 0xf9c850, pale: 0xfff2c0, width: 0.24, fill: 0.3, rays: 14, solid: true });
  let t = 0;
  let due = 0;
  return {
    linger: 0.6,
    update: (fx, dt) => {
      t += dt;
      mat.uniforms.uTime.value = t;
      ring.set(0.3 + 0.66 * ease(clamp01(t / 0.35)), 0.75 * clamp01((1.45 - t) / 0.7));
      for (const f of falls) {
        if (f.done || t < f.at) continue;
        f.done = true;
        const y = surfaceAt(f.x, f.z);
        glow.emit({ x: f.x, y: y + 0.2, z: f.z, life: 0.4, size: 1.3, size1: 0.5, color: [1, 0.82, 0.4, 0.7], color1: [1, 0.45, 0.08, 0] });
        for (let i = 0; i < 7; i++) {
          const [cx, cz] = around(1);
          spark.emit({ x: f.x, y: y + 0.1, z: f.z, vx: cx * 1.7, vy: 1 + random() * 1.8, vz: cz * 1.7, life: 0.5 + random() * 0.3, size: 0.14, size1: 0.03, color: [1, 0.9, 0.55, 1], color1: [1, 0.5, 0.1, 0], gravity: 6 });
        }
        smoke.emit({ x: f.x, y: y + 0.1, z: f.z, vy: 0.3, life: 0.9, size: 0.35, size1: 0.9, color: [0.9, 0.78, 0.55, 0.35], color1: [0.95, 0.9, 0.8, 0] });
      }
      if (t > 0.95) return;
      for (due += dt * 60; due > 1; due--) {
        const [cx, cz, r] = around(size * 0.95);
        const h = 1.4 + random() * 2.6;
        glow.emit({ x: wx + cx * r + h * 0.1, y: base + h, z: wz + cz * r - h * 0.12, vx: -0.3, vy: -3 - random() * 1.5, vz: 0.35, life: h / 4.4 + 0.12, size: 0.17, size1: 0.1, color: [1, 0.85, 0.45, 0], color1: [1, 0.9, 0.55, 1] });
      }
    },
    remove: () => {
      ring.remove();
      shafts.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}

// ---- frenzy ---------------------------------------------------------------------------

const SWIRL_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`;

const SWIRL_FRAG = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
void main() {
  // Three flames chase each other upward round the unit.
  float turn = fract( vUv.x * 3.0 + vUv.y * 1.6 - uTime * 3.4 );
  float tail = smoothstep( 0.0, 0.62, turn ) * smoothstep( 1.0, 0.9, turn );
  float rise = clamp( uTime / 0.3, 0.0, 1.0 );
  float at = smoothstep( 0.0, 0.12, vUv.y ) * smoothstep( rise, rise - 0.35, vUv.y );
  float glow = tail * at * clamp( ( 1.05 - uTime ) / 0.4, 0.0, 1.0 );
  if ( glow < 0.01 ) discard;
  gl_FragColor = vec4( mix( vec3( 0.82, 0.05, 0.01 ), vec3( 1.0, 0.68, 0.16 ), tail * tail * ( 1.0 - vUv.y * 0.6 ) ), min( 1.0, glow * 1.15 ) );
}`;

/** A red whirl races up round somebody who has stopped being careful. */
export function frenzy(layer, e, wx, wz) {
  const { surfaceAt, particles } = layer.ctx;
  const y = surfaceAt(wx, wz);
  const size = Math.max(0.5, e.size || 0.6);
  const mat = new THREE.ShaderMaterial({ vertexShader: SWIRL_VERT, fragmentShader: SWIRL_FRAG, uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh((layer.swirlGeo ??= layer.own(new THREE.CylinderGeometry(1.15, 0.8, 1, 28, 8, true).translate(0, 0.5, 0))), mat);
  mesh.position.set(wx, y + 0.05, wz);
  mesh.scale.set(size, 1.5, size);
  mesh.renderOrder = 8;
  layer.group.add(mesh);
  particles.glow.emit({ x: wx, y: y + 0.6, z: wz, life: 0.35, size: 1.2, size1: 2.0, color: [1, 0.35, 0.08, 0.65], color1: [0.8, 0.08, 0, 0] });
  let t = 0;
  let due = 0;
  return {
    linger: 0.1,
    update: (fx, dt) => {
      t += dt;
      mat.uniforms.uTime.value = t;
      if (t > 0.85) return;
      for (due += dt * 55; due > 1; due--) {
        const a = -t * 11 + Math.floor(random() * 3) * 2.09;
        const [s, c] = [Math.sin(a), Math.cos(a)];
        particles.glow.emit({ x: wx + c * size, y: y + 0.1 + random() * 1.0, z: wz + s * size, vx: s * 2.4, vy: 0.9, vz: -c * 2.4, life: 0.35 + random() * 0.2, size: 0.24, size1: 0.05, color: [1, 0.55, 0.12, 1], color1: [0.9, 0.08, 0.01, 0], drag: 1.5 });
      }
    },
    remove: () => {
      mesh.removeFromParent();
      mat.dispose();
    },
  };
}

// ---- the opened grave ---------------------------------------------------------------------

/** The ground bursts: clods, dust and somebody's spare bones. */
export function unearth(layer, e, wx, wz) {
  const { surfaceAt, particles, palette } = layer.ctx;
  const size = e.size || 1;
  const y = surfaceAt(wx, wz);
  layer.clodGeo ??= layer.own(merge([dodeca(0.13, SWATCH.dirt, { sy: 0.75 }), dodeca(0.07, SWATCH.dirt, { x: 0.1, y: 0.02, shade: -0.15 })]));
  const clods = new THREE.InstancedMesh(layer.clodGeo, palette.matte, 26);
  const chips = new THREE.InstancedMesh(boneGeo(layer), palette.matte, 9);
  for (let i = 0; i < clods.count; i++) clods.setColorAt(i, layer._c.setScalar(0.55 + random() * 0.45));
  const flung = layer.fling({ meshes: [clods, chips], count: 35, at: (i) => (i < 26 ? [clods, i] : [chips, i - 26]), scale: [0.55, 0.75] }, wx, wz, { radius: size * 0.55, rise: 0.15, speed: 1.6 * size, lift: 4.2, life: 1.9 });
  // A dark hole with a lip of earth stays for a moment.
  const hole = layer.decal(0x1c1008, 0.9);
  hole.position.set(wx, y + 0.04, wz);
  layer.group.add(hole);
  for (let i = 0; i < 34; i++) {
    const [cx, cz, r] = around(size * 0.8);
    const s = 0.8 + random() * 0.3;
    particles.smoke.emit({ x: wx + cx * r * 0.6, y: y + 0.1, z: wz + cz * r * 0.6, vx: cx * 1.2, vy: 0.5 + random() * 1.6, vz: cz * 1.2, life: 0.9 + random() * 0.7, size: 0.35, size1: 1.1, color: [0.5 * s, 0.38 * s, 0.25 * s, 0.7], color1: [0.6, 0.5, 0.38, 0], drag: 1.6 });
  }
  let t = 0;
  let due = 0;
  return {
    linger: 1.0,
    update: (fx, dt) => {
      t += dt;
      flung.update(fx, dt);
      const open = size * 2.1 * ease(clamp01(t / 0.25));
      hole.scale.set(open, 1, open);
      hole.material.opacity = 0.9 * clamp01((2.1 - t) / 0.9);
      if (t > 0.8) return;
      for (due += dt * 24; due > 1; due--) {
        const [cx, cz, r] = around(size * 0.6);
        particles.glow.emit({ x: wx + cx * r, y: y + 0.1, z: wz + cz * r, vy: 0.8 + random() * 0.7, life: 0.7, size: 0.22, size1: 0.04, color: [0.6, 1, 0.5, 0.8], color1: [0.2, 0.7, 0.3, 0] });
      }
    },
    remove: () => {
      flung.remove();
      hole.removeFromParent();
      hole.material.dispose();
    },
  };
}

/** One loose bone, a knob at either end. */
const boneGeo = (layer) => (layer.boneGeo ??= layer.own(merge([ico(0.05, 0, BONE, { x: 0.13, z: 0.03 }), ico(0.05, 0, BONE, { x: 0.13, z: -0.03 }), ico(0.05, 0, BONE, { x: -0.13, z: 0.03 }), ico(0.05, 0, BONE, { x: -0.13, z: -0.03 }), ico(0.14, 0, BONE, { sy: 0.2, sz: 0.24 })])));

/** What a Bone Brawler leaves: a heap of bones with its skull and scarf on top. */
export function boneHeap(layer, e, wx, wz, rnd, cloth) {
  const { ctx } = layer;
  const ground = ctx.heightAt(wx, wz);
  const heap = new THREE.Group();
  const n = 14;
  const bones = new THREE.InstancedMesh(boneGeo(layer), ctx.palette.matte, n);
  const euler = new THREE.Euler();
  for (let i = 0; i < n; i++) {
    const a = rnd(i) * Math.PI * 2;
    const r = 0.08 + 0.34 * rnd(i + 20);
    euler.set((rnd(i + 30) - 0.5) * 0.9, rnd(i + 40) * 6.28, (rnd(i + 50) - 0.5) * 0.9);
    bones.setMatrixAt(i, layer._m.compose(layer._v.set(Math.cos(a) * r, 0.05 + (0.42 - r) * 0.4 * rnd(i + 60), Math.sin(a) * r), layer._q.setFromEuler(euler), layer._s2.setScalar(0.85 + rnd(i + 70) * 0.55)));
    bones.setColorAt(i, layer._c.setScalar(0.72 + rnd(i + 80) * 0.28));
  }
  layer.skullGeo ??= layer.own(merge([ico(0.15, 1, BONE, { y: 0.13 }), dodeca(0.075, BONE, { y: 0.06, z: 0.1, sx: 1.2 }), ico(0.045, 0, '#2e261d', { x: 0.06, y: 0.13, z: 0.12 }), ico(0.038, 0, '#2e261d', { x: -0.055, y: 0.13, z: 0.125 })]));
  layer.scarfGeo ??= layer.own(ico(0.2, 0, '#ffffff', { sy: 0.12, sx: 1.3 }));
  const skull = new THREE.Mesh(layer.skullGeo, ctx.palette.matte);
  skull.position.set(0.05, 0.12, 0.08);
  skull.rotation.set(-0.35, (rnd(3) - 0.5) * 1.6, 0.3);
  const scarf = new THREE.InstancedMesh(layer.scarfGeo, ctx.palette.matte, 1);
  scarf.setMatrixAt(0, layer._m.makeRotationY(rnd(5) * 6).setPosition(-0.18, 0.12, 0.14));
  scarf.setColorAt(0, layer._c.set(cloth));
  for (const m of [bones, skull, scarf]) {
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    heap.add(m);
  }
  heap.position.set(wx, ground, wz);
  layer.group.add(heap);
  for (let i = 0; i < 10; i++) {
    const [cx, cz] = around(1);
    ctx.particles.smoke.emit({ x: wx, y: ground + 0.3, z: wz, vx: cx * 0.8, vy: 0.3, vz: cz * 0.8, life: 0.7, size: 0.3, size1: 0.7, color: [0.85, 0.8, 0.68, 0.55], color1: [0.9, 0.86, 0.75, 0], drag: 2 });
  }
  return {
    update: (fx) => {
      heap.visible = layer.visibleAt(wx, wz);
      // It drops into a heap, and the ground takes it back in the end.
      const drop = 1 - smooth(fx.t / 0.22);
      const left = fx.life - fx.t;
      heap.scale.set(1 - 0.35 * drop, 1 + 2.2 * drop, 1 - 0.35 * drop);
      heap.position.y = ground - (left < 4 ? ((4 - left) / 4) * 0.45 : 0);
    },
    remove: () => {
      heap.removeFromParent();
      bones.dispose();
      scarf.dispose();
    },
  };
}

// ---- the mire --------------------------------------------------------------------------------

const MIRE_VERT = /* glsl */ `
varying vec2 vAt;
varying vec2 vXZ;
uniform float uSize;
void main() {
  vAt = position.xz;
  vec4 wp = modelMatrix * vec4( position, 1.0 );
  vXZ = wp.xz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const MIRE_FRAG = /* glsl */ `
uniform float uTime;
uniform float uSize;
uniform float uGrow;
uniform float uSink;
uniform float uSeed;
uniform sampler2D uFogTex;
uniform vec2 uFogSize;
varying vec2 vAt;
varying vec2 vXZ;
float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float noise( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + 1.0 ), f.x ), f.y );
}
void main() {
  float r = length( vAt );
  float a = atan( vAt.y, vAt.x );
  // The shore wanders in and out, and creeps while the bog spreads.
  float shore = uSize * uGrow * ( 0.9 + 0.07 * sin( a * 3.0 + uSeed ) + 0.05 * sin( a * 5.0 - uSeed * 2.0 + uTime * 0.25 ) + 0.035 * sin( a * 11.0 + uSeed * 3.0 ) );
  float d = shore - r;
  float body = smoothstep( 0.0, 0.1, d );
  if ( body < 0.01 ) discard;
  // Slow stirring: noise dragged round by more noise.
  vec2 q = vAt * 1.5 + uSeed;
  float n = noise( q + vec2( noise( q * 1.3 + uTime * 0.12 ), noise( q * 1.1 - uTime * 0.1 ) ) * 1.6 );
  float vein = smoothstep( 0.09, 0.0, abs( n - 0.5 ) );
  vec3 col = mix( vec3( 0.022, 0.045, 0.008 ), vec3( 0.085, 0.15, 0.022 ), n );
  col = mix( col, vec3( 0.17, 0.28, 0.035 ), vein * 0.55 );
  // Scum along the edge.
  col = mix( col, vec3( 0.24, 0.33, 0.06 ), smoothstep( 0.34, 0.08, d ) * ( 0.45 + 0.55 * noise( vAt * 5.0 + uSeed ) ) );
  col = mix( col, vec3( 0.07, 0.05, 0.02 ), smoothstep( 0.09, 0.0, d ) );
  // Bubbles: one to a cell; it swells, shines and bursts into a ring.
  for ( int k = 0; k < 2; k++ ) {
    float cell = k == 0 ? 0.62 : 0.4;
    vec2 g = vAt / cell + float( k ) * 7.3 + uSeed;
    vec2 id = floor( g );
    float t = uTime * ( 0.34 + 0.2 * hash( id + 3.1 ) ) + hash( id ) * 9.0;
    float turn = floor( t );
    float f = fract( t );
    if ( hash( id + turn * 1.7 ) < 0.45 ) continue;
    vec2 c = vec2( 0.5 ) + ( vec2( hash( id + turn ), hash( id + turn + 5.5 ) ) - 0.5 ) * 0.4;
    vec2 v = fract( g ) - c;
    float at = length( v );
    float big = 0.27 * smoothstep( 0.0, 0.8, f );
    if ( f < 0.84 ) {
      float skin = smoothstep( big, big - 0.03, at );
      col = mix( col, vec3( 0.14, 0.25, 0.03 ), skin * 0.8 );
      col = mix( col, vec3( 0.42, 0.62, 0.12 ), skin * smoothstep( big - 0.09, big - 0.02, at ) );
      col += vec3( 0.75, 0.85, 0.5 ) * smoothstep( big * 0.32, big * 0.12, length( v - vec2( -big, -big ) * 0.38 ) ) * skin;
    } else {
      float o = ( f - 0.84 ) / 0.16;
      col = mix( col, vec3( 0.42, 0.62, 0.12 ), smoothstep( 0.05, 0.0, abs( at - 0.27 - o * 0.12 ) ) * ( 1.0 - o ) * step( at, 0.42 ) );
    }
  }
  // Wet: a streak of sky moves over it.
  col += vec3( 0.06, 0.085, 0.07 ) * smoothstep( 0.55, 0.95, noise( vAt * vec2( 1.1, 2.6 ) + uTime * 0.16 ) );
  float vis = texture2D( uFogTex, vXZ / uFogSize ).r;
  gl_FragColor = vec4( col * 0.62 * vis, body * 0.96 * ( 1.0 - uSink ) );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** A bog spreads over the ground, bubbles there, and drains away at the end. */
export function mire(layer, e, wx, wz, rnd) {
  const { ctx } = layer;
  const size = e.size || 2.5;
  // A sheet that follows the ground, so that it never cuts into a slope.
  const geo = new THREE.PlaneGeometry(size * 2.2, size * 2.2, 22, 22).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, ctx.surfaceAt(wx + pos.getX(i), wz + pos.getZ(i)) + 0.05);
  const { uFogTex, uFogSize } = ctx.fog.uniforms;
  const mat = new THREE.ShaderMaterial({
    vertexShader: MIRE_VERT,
    fragmentShader: MIRE_FRAG,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: { uFogTex, uFogSize, uTime: { value: 0 }, uSize: { value: size }, uGrow: { value: 0 }, uSink: { value: 0 }, uSeed: { value: rnd(1) * 20 } },
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(wx, 0, wz);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  layer.group.add(mesh);
  const { smoke, glow } = ctx.particles;
  let due = 0;
  return {
    update: (fx, dt) => {
      const left = fx.life - fx.t;
      const seen = layer.visibleAt(wx, wz);
      mesh.visible = seen;
      const { uniforms } = mat;
      uniforms.uTime.value = fx.t;
      uniforms.uGrow.value = (0.15 + 0.85 * ease(clamp01(fx.t / 0.7))) * (0.55 + 0.45 * smooth(left));
      uniforms.uSink.value = 1 - smooth(left);
      if (!seen || left < 0.8) return;
      for (due += dt * 9; due > 1; due--) {
        const [cx, cz, r] = around(size * 0.8 * uniforms.uGrow.value);
        const x = wx + cx * r;
        const z = wz + cz * r;
        const y = ctx.surfaceAt(x, z) + 0.08;
        if (random() < 0.3) smoke.emit({ x, y, z, vy: 0.22, life: 1.8, size: 0.3, size1: 0.95, color: [0.3, 0.42, 0.14, 0.2], color1: [0.4, 0.5, 0.2, 0] });
        for (let i = 0; i < 2; i++) smoke.emit({ x, y, z, vx: near(0.35), vy: 0.8 + random() * 0.5, vz: near(0.35), life: 0.4, size: 0.09, size1: 0.05, color: [0.34, 0.48, 0.1, 1], color1: [0.3, 0.42, 0.1, 0], gravity: 5 });
        if (random() < 0.15) glow.emit({ x, y: y + 0.1, z, vy: 0.2, life: 1.4, size: 0.12, size1: 0.04, color: [0.6, 1, 0.25, 0.7], color1: [0.3, 0.8, 0.1, 0] });
      }
    },
    remove: () => {
      mesh.removeFromParent();
      geo.dispose();
      mat.dispose();
    },
  };
}
