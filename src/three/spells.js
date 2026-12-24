// Heroes' powers and the rising sea: heal, war cry, lightning, powder kegs, the
// flood wave, and the water thrown up by a miss. Each function draws one game
// effect and returns the { update, remove } record the effects layer keeps. The
// casters' spells are in magic-spells.js.

import * as THREE from 'three';

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const ease = (k) => 1 - (1 - k) ** 2;
const FOAM = [0.93, 0.98, 1];

// ---- a wave running outward along the ground ---------------------------------------

const WAVE_VERT = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`;

const WAVE_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uPale;
uniform float uFront;
uniform float uWidth;
uniform float uFill;
uniform float uRays;
uniform float uFade;
varying vec2 vAt;
void main() {
  float r = length( vAt );
  float a = atan( vAt.y, vAt.x );
  float rays = uRays > 0.0 ? 0.65 + 0.35 * sin( a * uRays + r * 5.0 ) : 1.0;
  float ragged = uRays > 0.0 ? 0.03 * sin( a * uRays * 1.7 ) : 0.0;
  float d = ( uFront + ragged * uFront - r ) / uWidth;
  float edge = d < 0.0 ? smoothstep( -0.18, 0.0, d ) : exp( -d * 2.6 );
  float inside = step( 0.0, d ) * uFill * rays * smoothstep( 0.0, 0.5, r );
  float glow = ( edge * rays + inside ) * uFade * smoothstep( 1.0, 0.97, r );
  if ( glow < 0.004 ) discard;
  gl_FragColor = vec4( mix( uColor, uPale, edge * edge * 0.8 ), min( 1.0, glow ) );
}`;

/** A ring of light `size` wide at most. set(front, fade) places it, both 0..1. */
export function wave(layer, wx, wz, size, o) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: WAVE_VERT,
    fragmentShader: WAVE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: o.solid ? THREE.NormalBlending : THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: { uColor: { value: new THREE.Color(o.color) }, uPale: { value: new THREE.Color(o.pale) }, uFront: { value: 0 }, uWidth: { value: o.width || 0.22 }, uFill: { value: o.fill || 0 }, uRays: { value: o.rays || 0 }, uFade: { value: 1 } },
  });
  const mesh = new THREE.Mesh(layer.decalGeo, mat);
  // Lie clear of the highest ground it will cross.
  let y = -Infinity;
  for (let i = 0; i < 17; i++) {
    const r = i < 8 ? size : i < 16 ? size / 2 : 0;
    y = Math.max(y, layer.ctx.surfaceAt(wx + Math.cos(i * 0.785) * r, wz + Math.sin(i * 0.785) * r));
  }
  mesh.position.set(wx, y + (o.lift || 0.07), wz);
  mesh.scale.set(size * 2, 1, size * 2);
  mesh.renderOrder = 6;
  layer.group.add(mesh);
  return {
    set(front, fade) {
      mat.uniforms.uFront.value = front;
      mat.uniforms.uFade.value = fade;
      mesh.visible = fade > 0.004;
    },
    remove() {
      mesh.removeFromParent();
      mat.dispose();
    },
  };
}

export const around = (r) => {
  const a = Math.random() * Math.PI * 2;
  return [Math.cos(a), Math.sin(a), Math.sqrt(Math.random()) * r];
};

// ---- the spells -----------------------------------------------------------------------

/** A gold-green ring opens over the ground and light rises from it. */
export function heal(layer, e, wx, wz) {
  const { surfaceAt, particles } = layer.ctx;
  const size = e.size || 4;
  const ring = wave(layer, wx, wz, size, { color: 0x3f9a26, pale: 0xe8b84a, width: 0.26, fill: 0.16, rays: 12 });
  particles.glow.emit({ x: wx, y: surfaceAt(wx, wz) + 0.6, z: wz, life: 0.5, size: 1.2, size1: 2.8, color: [0.9, 0.75, 0.25, 0.55], color1: [0.3, 0.7, 0.15, 0] });
  let t = 0;
  return {
    linger: 1.0,
    update: (fx, dt) => {
      t += dt;
      ring.set(ease(clamp01(t / 0.55)) * 0.97, 0.8 * clamp01((1.7 - t) / 0.9));
      if (t > 1.15) return;
      for (let i = Math.random() < dt * size * 18 ? 2 : 0; i > 0; i--) {
        const [cx, cz, r] = around(size * 0.92 * ease(clamp01(t / 0.55)));
        const gold = Math.random() < 0.6;
        particles.glow.emit({ x: wx + cx * r, y: surfaceAt(wx + cx * r, wz + cz * r) + 0.1, z: wz + cz * r, vy: 0.9 + Math.random() * 0.8, life: 0.9 + Math.random() * 0.4, size: 0.2, size1: 0.06, color: gold ? [1, 0.82, 0.32, 1] : [0.5, 1, 0.35, 1], color1: gold ? [1, 0.7, 0.2, 0] : [0.3, 0.9, 0.2, 0], drag: 0.6 });
      }
    },
    remove: ring.remove,
  };
}

/** Three red shocks, one behind the other, that kick up the dust. */
export function warcry(layer, e, wx, wz) {
  const { surfaceAt, particles } = layer.ctx;
  const size = e.size || 4;
  const rings = [0, 0.16, 0.32].map((wait) => ({ wait, ...wave(layer, wx, wz, size, { color: 0xb80a02, pale: 0xff4a24, width: 0.26, rays: 22, fill: 0.08, solid: true }) }));
  particles.glow.emit({ x: wx, y: surfaceAt(wx, wz) + 0.8, z: wz, life: 0.35, size: 1.0, size1: 3.4, color: [1, 0.25, 0.08, 0.75], color1: [0.7, 0.05, 0, 0] });
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    particles.smoke.emit({ x: wx + Math.cos(a) * 0.5, y: surfaceAt(wx, wz) + 0.12, z: wz + Math.sin(a) * 0.5, vx: Math.cos(a) * size * 1.5, vy: 0.25, vz: Math.sin(a) * size * 1.5, life: 0.75 + Math.random() * 0.35, size: 0.3, size1: 0.9, color: [0.55, 0.32, 0.24, 0.5], color1: [0.6, 0.45, 0.35, 0], drag: 1.1 });
  }
  let t = 0;
  return {
    linger: 0.4,
    update: (fx, dt) => {
      t += dt;
      for (const r of rings) {
        const k = (t - r.wait) / 0.62;
        r.set(ease(clamp01(k)) * 0.97, k > 0 ? clamp01((1.25 - k) / 0.6) : 0);
      }
    },
    remove: () => rings.forEach((r) => r.remove()),
  };
}

/** A jagged ribbon of light, white in the middle and blue at the edges. */
function boltGeometry(rnd, high) {
  const pos = [];
  const col = [];
  const strip = (pts, w, core, k) => {
    // Shared normals at the joints, so that the ribbon has no gaps.
    const side = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const thin = w * (1 - 0.55 * (i / (pts.length - 1)));
      return [(-(b[1] - a[1]) / len) * thin, ((b[0] - a[0]) / len) * thin];
    });
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay, az] = pts[i];
      const [bx, by, bz] = pts[i + 1];
      const [an, am] = side[i];
      const [bn, bm] = side[i + 1];
      for (const s of [-1, 1]) {
        pos.push(ax, ay, az, bx, by, bz, bx + bn * s, by + bm * s, bz, ax, ay, az, bx + bn * s, by + bm * s, bz, ax + an * s, ay + am * s, az);
        for (const edge of [0, 0, 1, 0, 1, 1]) col.push(...(edge ? [0, 0, 0] : core.map((c) => c * k)));
      }
    }
  };
  const path = (x, y, z, n, dx, k, base) => {
    const pts = [[x, y, z]];
    for (let i = 1; i <= n; i++) {
      x += (rnd(base + i) - 0.5) * 0.75 + dx;
      y -= high / 10;
      pts.push([x, y, z + (rnd(base + i + 50) - 0.5) * 0.3]);
    }
    strip(pts, 0.2 * k, [0.06, 0.22, 0.9], 0.6);
    strip(pts, 0.05 * k, [0.8, 0.92, 1], 1.5);
    return pts;
  };
  // Drawn from the ground up so that it always strikes its mark.
  const main = path(0, high, 0, 10, 0, 1, 0);
  const foot = main[main.length - 1];
  for (let i = 0; i < pos.length; i += 3) {
    const f = 1 - pos[i + 1] / high;
    pos[i] -= foot[0] * f;
    pos[i + 2] -= foot[2] * f;
  }
  for (const [at, dir] of [[3, 0.32], [5, -0.34], [7, 0.3]]) {
    const f = 1 - main[at][1] / high;
    path(main[at][0] - foot[0] * f, main[at][1], main[at][2] - foot[2] * f, 3, dir, 0.55, at * 13);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** Bolts out of a dark cloud, all over the circle. */
export function lightning(layer, e, wx, wz, rnd) {
  const { surfaceAt, particles } = layer.ctx;
  const size = e.size || 2.5;
  const HIGH = 6.5;
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
  const strikes = Array.from({ length: 7 }, (_, i) => {
    const a = i * 2.4 + rnd(i) * 0.6;
    const r = i ? size * (0.3 + rnd(i + 7) * 0.62) : 0;
    const x = wx + Math.cos(a) * r;
    const z = wz + Math.sin(a) * r;
    const mesh = new THREE.Mesh(boltGeometry((n) => rnd(n + i * 97), HIGH), mat);
    mesh.position.set(x, surfaceAt(x, z), z);
    mesh.frustumCulled = false;
    mesh.renderOrder = 13;
    mesh.visible = false;
    layer.group.add(mesh);
    return { mesh, x, z, at: i * 0.13, done: false };
  });
  const ring = wave(layer, wx, wz, size, { color: 0x1a50d8, pale: 0x6fb0ff, width: 0.3, fill: 0.12, rays: 9 });
  for (let i = 0; i < 22; i++) {
    const [cx, cz, r] = around(size);
    particles.smoke.emit({ x: wx + cx * r, y: surfaceAt(wx, wz) + HIGH - 0.6 + Math.random() * 0.8, z: wz + cz * r, vx: 0.2, life: 1.3 + Math.random() * 0.6, size: 1.1, size1: 2.2, color: [0.16, 0.18, 0.28, 0.5], color1: [0.3, 0.33, 0.45, 0] });
  }
  let t = 0;
  return {
    linger: 0.5,
    update: (fx, dt) => {
      t += dt;
      ring.set(0.96, 0.55 * clamp01(t / 0.1) * clamp01((1.3 - t) / 0.5) * (0.7 + 0.3 * Math.sin(t * 60)));
      for (const s of strikes) {
        const k = (t - s.at) / 0.26;
        // On, a blink, and on again.
        s.mesh.visible = k >= 0 && k < 1 && !(k > 0.4 && k < 0.55);
        if (k > 0.55) s.mesh.scale.x = -1;
        if (k < 0 || s.done) continue;
        s.done = true;
        const y = surfaceAt(s.x, s.z);
        particles.glow.emit({ x: s.x, y: y + 0.35, z: s.z, life: 0.24, size: 2.6, size1: 1.0, color: [0.5, 0.75, 1, 0.95], color1: [0.1, 0.3, 1, 0] });
        for (let n = 0; n < 10; n++) {
          const [cx, cz] = around(1);
          particles.spark.emit({ x: s.x, y: y + 0.15, z: s.z, vx: cx * 2.4, vy: 1.5 + Math.random() * 2.6, vz: cz * 2.4, life: 0.45 + Math.random() * 0.25, size: 0.15, size1: 0.04, color: [0.75, 0.92, 1, 1], color1: [0.2, 0.5, 1, 0], gravity: 8 });
        }
      }
    },
    remove: () => {
      ring.remove();
      for (const s of strikes) {
        s.mesh.removeFromParent();
        s.mesh.geometry.dispose();
      }
      mat.dispose();
    },
  };
}

/** Kegs of powder: a big blast that leaves a rolling cloud of smoke. */
export function powder(layer, e, wx, wz) {
  const { surfaceAt, particles } = layer.ctx;
  const size = e.size || 2.2;
  const rec = layer.spawnBlast({ ...e, size }, wx, wz);
  const y = surfaceAt(wx, wz);
  particles.glow.emit({ x: wx, y: y + 0.7, z: wz, life: 0.3, size: size * 2.6, size1: size * 1.2, color: [1, 0.9, 0.65, 1], color1: [1, 0.45, 0.1, 0] });
  for (let i = 0; i < 46; i++) {
    const [cx, cz, r] = around(size * 0.7);
    const v = 0.6 + Math.random() * 1.6;
    const s = 0.55 + Math.random() * 0.35;
    particles.smoke.emit({ x: wx + cx * r * 0.5, y: y + 0.2 + Math.random() * 0.6, z: wz + cz * r * 0.5, vx: cx * v * size * 0.8, vy: 0.5 + Math.random() * 1.7, vz: cz * v * size * 0.8, life: 1.3 + Math.random() * 1.3, size: 0.6, size1: 1.7 + Math.random() * 0.8, color: [s, s * 0.97, s * 0.92, 0.7], color1: [0.75, 0.74, 0.72, 0], drag: 1.7 });
  }
  return rec;
}

/** Water thrown up where a shot or something heavier falls into the sea. */
export function splash(layer, wx, wz, size) {
  const { surfaceAt, particles } = layer.ctx;
  const y = surfaceAt(wx, wz) + 0.04;
  const { smoke } = particles;
  // A white column, drops flung out of it, and foam spreading at its foot.
  for (let i = 0; i < 16 * size; i++) smoke.emit({ x: wx + (Math.random() - 0.5) * 0.2, y: y + Math.random() * 0.2, z: wz + (Math.random() - 0.5) * 0.2, vx: (Math.random() - 0.5) * 0.7, vy: (1.8 + Math.random() * 3.4) * Math.sqrt(size), vz: (Math.random() - 0.5) * 0.7, life: 0.55 + Math.random() * 0.35, size: 0.26 * size, size1: 0.6 * size, color: [...FOAM, 0.85], color1: [0.75, 0.92, 1, 0], gravity: 7.5 });
  for (let i = 0; i < 22 * size; i++) {
    const [cx, cz] = around(1);
    const v = 0.8 + Math.random() * 1.7 * size;
    smoke.emit({ x: wx + cx * 0.15, y, z: wz + cz * 0.15, vx: cx * v, vy: 1.6 + Math.random() * 2.4, vz: cz * v, life: 0.55 + Math.random() * 0.3, size: 0.13, size1: 0.07, color: [0.88, 0.97, 1, 1], color1: [0.6, 0.88, 1, 0], gravity: 8.5 });
  }
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    smoke.emit({ x: wx + Math.cos(a) * 0.2, y: y + 0.02, z: wz + Math.sin(a) * 0.2, vx: Math.cos(a) * size * 1.5, vz: Math.sin(a) * size * 1.5, life: 0.8 + Math.random() * 0.3, size: 0.22, size1: 0.5, color: [...FOAM, 0.6], color1: [...FOAM, 0], drag: 1.9 });
  }
}

/** The ring a splash leaves on the water. */
export function ripple(layer, wx, wz, size) {
  const ring = wave(layer, wx, wz, size * 1.3, { color: 0xbfe8f2, pale: 0xffffff, width: 0.16, solid: true, lift: 0.03 });
  let t = 0;
  return {
    linger: 0.5,
    update: (fx, dt) => {
      t += dt;
      ring.set(0.15 + ease(clamp01(t / 1.1)) * 0.8, 0.7 * clamp01((1.15 - t) / 0.8));
    },
    remove: ring.remove,
  };
}

// ---- the flood -------------------------------------------------------------------------

const FLOOD_VERT = /* glsl */ `
uniform float uSize;
uniform float uFront;
uniform float uTall;
uniform float uTime;
varying float vV;
varying float vIn;
varying vec3 vW;
void main() {
  vV = uv.y;
  float u = position.x * uSize;
  // The ends of the wave lag behind its middle.
  float lag = position.x * position.x * 1.3 + sin( u * 1.9 + uTime * 4.0 ) * 0.14 + sin( u * 0.7 ) * 0.25;
  float z = uFront - lag;
  float edge = 1.0 - smoothstep( 0.86, 1.04, length( vec2( u, z ) ) / uSize );
  float h = uTall * edge * ( 0.82 + 0.18 * sin( u * 1.3 + uTime * 2.0 ) );
  // A steep curling face in front and a long back.
  float p = pow( max( 0.0, sin( pow( uv.y, 0.55 ) * 3.14159 ) ), 0.8 );
  vec3 at = vec3( u, p * h, z - ( 1.0 - uv.y ) * 0.0 - uv.y * 2.6 + p * p * 0.55 * h );
  vIn = edge;
  vec4 wp = modelMatrix * vec4( at, 1.0 );
  vW = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const FLOOD_FRAG = /* glsl */ `
uniform sampler2D uSea;
uniform sampler2D uFogTex;
uniform vec2 uFogSize;
uniform float uTime;
uniform float uTall;
varying float vV;
varying float vIn;
varying vec3 vW;
void main() {
  float n = texture2D( uSea, vW.xz * 0.35 + vec2( 0.0, -uTime * 0.25 ) ).g;
  float m = texture2D( uSea, vW.xz * 0.9 + vec2( uTime * 0.1, -uTime * 0.5 ) ).g;
  float crest = smoothstep( 0.42, 0.1, vV ) * smoothstep( 0.0, 0.03, vV );
  float foam = clamp( crest * ( 0.35 + n * 1.1 ) + smoothstep( 0.55, 0.8, m ) * ( 1.0 - vV ) * 0.6 + smoothstep( 0.07, 0.0, vV ), 0.0, 1.0 );
  vec3 col = mix( mix( vec3( 0.02, 0.22, 0.34 ), vec3( 0.1, 0.52, 0.58 ), crest ), vec3( 0.86, 0.95, 0.97 ), foam );
  float vis = texture2D( uFogTex, vW.xz / uFogSize ).r;
  gl_FragColor = vec4( col * vis, vIn * smoothstep( 1.0, 0.55, vV ) * clamp( uTall * 3.0, 0.0, 1.0 ) * mix( 0.8, 1.0, foam ) );
  if ( gl_FragColor.a < 0.01 ) discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** A wave that washes over the land while the ground goes under. */
export function flood(layer, e, wx, wz) {
  const { ctx } = layer;
  const { smoke } = ctx.particles;
  const size = (e.size || 4) + 0.7;
  const { uFogTex, uFogSize, uTime } = ctx.fog.uniforms;
  layer.floodGeo ??= layer.own(new THREE.PlaneGeometry(2, 1, 72, 12));
  const mat = new THREE.ShaderMaterial({
    vertexShader: FLOOD_VERT,
    fragmentShader: FLOOD_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uFogTex, uFogSize, uTime, uSea: { value: ctx.layers.terrain?.seaTex ?? null }, uSize: { value: size }, uFront: { value: -size }, uTall: { value: 0 } },
  });
  const mesh = new THREE.Mesh(layer.floodGeo, mat);
  mesh.position.set(wx, ctx.surfaceAt(wx, wz) - 0.05, wz);
  mesh.frustumCulled = false;
  mesh.renderOrder = 7;
  layer.group.add(mesh);
  let t = 0;
  return {
    linger: 0.6,
    update: (fx, dt) => {
      t += dt;
      const k = clamp01(t / (fx.life + 0.5));
      const front = -size * 0.95 + size * 2.05 * k;
      const tall = Math.sin(clamp01(k * 1.04) * Math.PI) ** 0.55;
      mat.uniforms.uFront.value = front;
      mat.uniforms.uTall.value = tall * Math.min(1.25, 0.55 + size * 0.09);
      if (tall < 0.2 || !layer.visibleAt(wx, wz)) return;
      for (let n = Math.min(5, dt * size * 14); n > 0; n--) {
        if (n < 1 && Math.random() > n) break;
        const u = (Math.random() * 2 - 1) * Math.sqrt(Math.max(0, size * size - front * front));
        const z = front - (u / size) ** 2 * 1.3;
        smoke.emit({ x: wx + u, y: ctx.surfaceAt(wx + u, wz + z) + 0.35 + tall * 0.4, z: wz + z, vx: (Math.random() - 0.5) * 0.9, vy: 0.8 + Math.random() * 1.4, vz: 1.4 + Math.random(), life: 0.6 + Math.random() * 0.4, size: 0.2, size1: 0.6, color: [...FOAM, 0.75], color1: [...FOAM, 0], gravity: 4.5 });
      }
    },
    remove: () => {
      mesh.removeFromParent();
      mat.dispose();
    },
  };
}
