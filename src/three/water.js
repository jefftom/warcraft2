// Everything the sea is drawn with: the coast field (how deep the water is and
// how far the shore), a small tiling noise texture, and the shader code that
// turns them into shallows, foam, waves and a sandy waterline.
//
// The coast field has one texel per tile corner, like the ground mesh, and is
// all that changes when land floods, so a flood never repaints the ground.

import * as THREE from 'three';
import { hash } from './geo.js';

export const WATER_LEVEL = -0.2;
const OUTSIDE = 16; // tiles of open sea drawn past the edge of the map

/** Signed distance to the shore in tiles for every corner: positive at sea. */
export function shoreDistance(wet, W, H) {
  const d = new Float32Array(W * H).fill(1e3);
  const D = Math.SQRT2;
  for (let z = 0; z < H; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      const other = (dx, dz) => x + dx >= 0 && z + dz >= 0 && x + dx < W && z + dz < H && wet[i + dz * W + dx] !== wet[i];
      if (other(1, 0) || other(-1, 0) || other(0, 1) || other(0, -1)) d[i] = 0.5;
      else if (other(1, 1) || other(-1, 1) || other(1, -1) || other(-1, -1)) d[i] = 0.75;
    }
  }
  // Two sweeps spread the distance from the shore over both sides.
  for (let z = 0; z < H; z++) {
    for (let x = 0; x < W; x++) {
      const i = z * W + x;
      if (x > 0) d[i] = Math.min(d[i], d[i - 1] + 1);
      if (z > 0) d[i] = Math.min(d[i], d[i - W] + 1);
      if (x > 0 && z > 0) d[i] = Math.min(d[i], d[i - W - 1] + D);
      if (x < W - 1 && z > 0) d[i] = Math.min(d[i], d[i - W + 1] + D);
    }
  }
  for (let z = H - 1; z >= 0; z--) {
    for (let x = W - 1; x >= 0; x--) {
      const i = z * W + x;
      if (x < W - 1) d[i] = Math.min(d[i], d[i + 1] + 1);
      if (z < H - 1) d[i] = Math.min(d[i], d[i + W] + 1);
      if (x < W - 1 && z < H - 1) d[i] = Math.min(d[i], d[i + W + 1] + D);
      if (x > 0 && z < H - 1) d[i] = Math.min(d[i], d[i + W - 1] + D);
    }
  }
  for (let i = 0; i < d.length; i++) d[i] = Math.min(d[i], 30) * (wet[i] ? 1 : -1);
  // A light blur rounds off the staircase of tiles.
  const out = new Float32Array(d.length);
  for (let z = 0; z < H; z++) {
    for (let x = 0; x < W; x++) {
      let sum = 0;
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const k = dx && dz ? 1 : dx || dz ? 2 : 4;
          sum += k * d[Math.max(0, Math.min(H - 1, z + dz)) * W + Math.max(0, Math.min(W - 1, x + dx))];
        }
      }
      out[z * W + x] = sum / 16;
    }
  }
  return out;
}

/** Tiling noise: red is a web of foam (thinner the higher `web`), green soft clouds, blue-alpha the slope of small waves. */
export function seaTexture(web = 2.6) {
  const S = 256;
  const data = new Uint8Array(S * S * 4);
  const cells = 12;
  const px = new Float32Array(cells * cells);
  const py = new Float32Array(cells * cells);
  for (let i = 0; i < px.length; i++) {
    px[i] = (i % cells) + 0.15 + hash(i * 31 + 7) * 0.7;
    py[i] = Math.floor(i / cells) + 0.15 + hash(i * 57 + 3) * 0.7;
  }
  const lattice = (n, seed) => {
    const v = Array.from({ length: n * n }, (_, i) => hash(i * 7919 + seed));
    return (x, y) => {
      const fx = (x / S) * n;
      const fy = (y / S) * n;
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      let tx = fx - x0;
      let ty = fy - y0;
      tx = tx * tx * (3 - 2 * tx);
      ty = ty * ty * (3 - 2 * ty);
      const at = (a, b) => v[((b + n) % n) * n + ((a + n) % n)];
      const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx;
      const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
      return a + (b - a) * ty;
    };
  };
  const [c1, c2, c3] = [lattice(5, 11), lattice(11, 23), lattice(23, 37)];
  const TAU = Math.PI * 2;
  const wave = (x, y) =>
    Math.sin((x / S) * TAU * 5 + Math.sin((y / S) * TAU * 3) * 1.2) * 0.5 +
    Math.sin((y / S) * TAU * 7 + Math.sin((x / S) * TAU * 2) * 1.4) * 0.4 +
    Math.sin(((x + y) / S) * TAU * 9 + c1(x, y) * 4) * 0.22;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const gx = (x / S) * cells;
      const gy = (y / S) * cells;
      let f1 = 9;
      let f2 = 9;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const cx = Math.floor(gx) + ox;
          const cy = Math.floor(gy) + oy;
          const wx = (cx + cells) % cells;
          const wy = (cy + cells) % cells;
          const k = wy * cells + wx;
          const d = Math.hypot(px[k] - wx + cx - gx, py[k] - wy + cy - gy);
          if (d < f1) {
            f2 = f1;
            f1 = d;
          } else if (d < f2) f2 = d;
        }
      }
      const i = (y * S + x) * 4;
      data[i] = 255 * Math.max(0, 1 - (f2 - f1) * web);
      data[i + 1] = 255 * (c1(x, y) * 0.5 + c2(x, y) * 0.32 + c3(x, y) * 0.18);
      data[i + 2] = 128 + Math.max(-127, Math.min(127, (wave(x + 1, y) - wave(x - 1, y)) * 210));
      data[i + 3] = 128 + Math.max(-127, Math.min(127, (wave(x, y + 1) - wave(x, y - 1)) * 210));
    }
  }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** The coast field as a texture: red is the depth of the water, green the distance to the shore. */
export class CoastField {
  constructor(w, h) {
    this.W = w + 1;
    this.H = h + 1;
    this.data = new Uint16Array(this.W * this.H * 2);
    this.texture = new THREE.DataTexture(this.data, this.W, this.H, THREE.RGFormat, THREE.HalfFloatType);
    this.texture.magFilter = this.texture.minFilter = THREE.LinearFilter;
  }

  set(heights, shore) {
    const half = THREE.DataUtils.toHalfFloat;
    for (let i = 0; i < heights.length; i++) {
      this.data[i * 2] = half(WATER_LEVEL - heights[i]);
      this.data[i * 2 + 1] = half(shore[i]);
    }
    this.texture.needsUpdate = true;
  }
}

const linear = (hex) => {
  const c = new THREE.Color(hex);
  return `vec3( ${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)} )`;
};

const vec3 = (rgb) => `vec3( ${rgb.join(', ')} )`;

const DECL = /* glsl */ `
uniform sampler2D uCoast;
uniform sampler2D uSea;
uniform float uTide;`;

function inject(material, uniforms, edit) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = edit(shader.fragmentShader.replace('#include <common>', `#include <common>\n${DECL}`));
  };
  return material;
}

/**
 * Adds the beach, the sea bed and light playing over the shallows to a ground
 * material, and whatever the season does to the land itself (see seasons.js).
 */
export function shoreGround(material, uniforms, look) {
  return inject(material, uniforms, (src) =>
    src.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${look.slope || ''}`).replace(
      '#include <map_fragment>',
      /* glsl */ `#include <map_fragment>
${look.ground || ''}
{
  vec2 cUv = ( vFogXZ + 0.5 ) / ( uFogSize + 1.0 );
  float shore = texture2D( uCoast, cUv ).g;
  if ( shore > -1.6 ) {
    float rag = texture2D( uSea, vFogXZ * 0.11 ).g - 0.5;
    float grit = texture2D( uSea, vFogXZ * 0.83 ).g - 0.5;
    float s = shore + rag * 1.15 + grit * 0.25;
    vec3 sand = ${linear(look.sand)} * ( 1.0 + grit * 0.35 );
    // Wet and dark along the waterline.
    sand *= mix( 1.0, 0.72, smoothstep( -0.32, 0.05, shore ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, sand, smoothstep( -0.72, -0.36, s ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, ${linear(look.bed)}, smoothstep( 0.45, 2.2, shore + rag * 0.5 ) );
    float web = texture2D( uSea, vFogXZ * 0.31 + vec2( uTide * 0.021, uTide * 0.013 ) ).r * texture2D( uSea, vFogXZ * 0.27 - vec2( uTide * 0.017, uTide * -0.011 ) ).r;
    diffuseColor.rgb += ${vec3(look.caustics)} * web * smoothstep( 0.1, 0.7, shore ) * smoothstep( 3.0, 0.8, shore );
  }
}`,
    ),
  );
}

/** The surface of the water: a flat sheet whose colour, foam and ripples live in the shader. */
export function waterMaterial(fog, uniforms, { colors, foam, surf, extra = '' }, gone) {
  const mat = fog.patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0, transparent: true }), { key: 'sea' });
  return inject(mat, uniforms, (src) =>
    src
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
vec2 past = max( -vFogXZ, vFogXZ - uFogSize );
float outside = max( max( past.x, past.y ), 0.0 );
vec4 coast = texture2D( uCoast, ( clamp( vFogXZ, vec2( 0.0 ), uFogSize ) + 0.5 ) / ( uFogSize + 1.0 ) );
if ( outside > 0.0 && coast.r < 0.02 ) discard;
float depth = coast.r;
float shore = coast.g;
float cloud = texture2D( uSea, vFogXZ * 0.045 + vec2( uTide * 0.004, uTide * -0.003 ) ).g;
float wob = texture2D( uSea, vFogXZ * 0.17 + vec2( uTide * 0.011, uTide * 0.008 ) ).g;
float web = texture2D( uSea, vFogXZ * 0.21 + vec2( uTide * -0.012, uTide * 0.009 ) + ( wob - 0.5 ) * 0.16 ).r;
float reach = shore + ( cloud - 0.5 ) * 2.2;
vec3 sea = mix( ${linear(colors[0])}, ${linear(colors[1])}, smoothstep( 0.2, 1.7, reach ) );
sea = mix( sea, ${linear(colors[2])}, smoothstep( 1.3, 4.2, reach ) );
sea = mix( sea, ${linear(colors[3])}, smoothstep( 3.6, 9.0, reach ) );
sea *= 0.86 + 0.32 * cloud;
// Foam: a rim that laps at the beach, waves rolling in, and the odd whitecap far out.
float lap = 0.5 + 0.5 * sin( uTide * 1.25 + wob * 7.0 + vFogXZ.x * 0.35 );
float rim = 1.0 - smoothstep( 0.03 + 0.05 * lap, 0.075 + 0.075 * lap, depth );
float roll = fract( shore * 0.62 + uTide * 0.12 + wob * 0.55 );
float crest = smoothstep( 0.72, 0.97, roll ) * smoothstep( 1.0, 0.985, roll );
float broken = smoothstep( 0.3, 0.75, web + ( wob - 0.5 ) * 0.9 );
float surf = crest * broken * smoothstep( 2.9, 0.7, shore ) * smoothstep( 0.05, 0.3, shore );
float lace = smoothstep( 0.62, 0.95, web ) * smoothstep( 1.9, 0.3, shore ) * 0.42;
float caps = smoothstep( 0.62, 0.95, web * ( 0.35 + texture2D( uSea, vFogXZ * 0.43 - vec2( uTide * 0.013, 0.0 ) ).g ) ) * smoothstep( 0.6, 0.74, cloud ) * smoothstep( 0.54, 0.7, wob ) * smoothstep( 2.0, 4.0, shore ) * 0.3;
float foam = clamp( max( rim * ( 0.65 + 0.35 * web ), max( surf * 0.85, max( lace, caps ) ) ), 0.0, 1.0 );
foam *= ${surf.toFixed(2)};
diffuseColor.rgb = mix( sea, ${vec3(foam)}, foam );
diffuseColor.a = max( mix( 0.5, 0.965, smoothstep( 0.1, 1.9, reach ) ), foam * 0.95 );
float ice = 0.0;${extra}
float gone = smoothstep( 0.5, ${OUTSIDE.toFixed(1)} * 0.7, outside );`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, 0.95, foam );')
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `
vec2 w1 = texture2D( uSea, vFogXZ * 0.13 + vec2( uTide * 0.016, uTide * 0.011 ) ).ba - 0.5;
vec2 w2 = texture2D( uSea, vFogXZ.yx * 0.071 + vec2( uTide * -0.009, uTide * 0.014 ) ).ba - 0.5;
vec2 slope = ( w1 * 0.34 + w2.yx * 0.4 ) * mix( 0.35, 1.0, smoothstep( 0.0, 2.5, shore ) ) * ( 1.0 - 0.85 * ice );
normal = normalize( ( viewMatrix * vec4( -slope.x, 1.0, -slope.y, 0.0 ) ).xyz );`,
      )
      // Keep the sun's glitter to sparkles, or it bleaches half the screen.
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = vec3( 0.2, 0.19, 0.16 ) * smoothstep( 0.9, 3.4, reflectedLight.directSpecular.r ) * ( 1.0 - ice );')
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\ngl_FragColor.rgb = mix( gl_FragColor.rgb, ${vec3(gone)}, gone );`),
  );
}

/** One big sheet reaching a little past the map. */
export function waterGeometry(w, h) {
  const geo = new THREE.PlaneGeometry(w + OUTSIDE * 2, h + OUTSIDE * 2);
  geo.rotateX(-Math.PI / 2);
  geo.translate(w / 2, WATER_LEVEL, h / 2);
  return geo;
}
