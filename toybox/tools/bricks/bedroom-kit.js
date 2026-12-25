// What the pieces of the bedroom share (see bedroom.js): a noise texture for
// foam, felt, crayon and wood grain, the light that falls through the window,
// the way the fog of war ends at the edge of the map, and a few soft shapes.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { hash } from '../../../src/three/geo.js';
import { part } from './kit.js';

/** The floorboards lie this far below the top of the play mat. */
export const FLOOR = -0.4;

/**
 * Tiling noise, four kinds to a texel: soft clouds, blotches, streaky grain
 * and fine speckle, each 0..1 around a half.
 */
export function noiseTexture(S = 256) {
  const lattice = (n, seed) => Float32Array.from({ length: n * n }, (_, i) => hash(i * 7 + seed * 7919));
  const ease = (t) => t * t * (3 - 2 * t);
  const octave = (n, seed) => {
    const grid = lattice(n, seed);
    return (x, y) => {
      const u = (x / S) * n;
      const v = (y / S) * n;
      const i = Math.floor(u);
      const j = Math.floor(v);
      const fu = ease(u - i);
      const fv = ease(v - j);
      const at = (a, b) => grid[(b % n) * n + (a % n)];
      return (at(i, j) * (1 - fu) + at(i + 1, j) * fu) * (1 - fv) + (at(i, j + 1) * (1 - fu) + at(i + 1, j + 1) * fu) * fv;
    };
  };
  const kinds = [
    [[octave(4, 1), 0.55], [octave(8, 2), 0.3], [octave(16, 3), 0.15]],
    [[octave(16, 4), 0.5], [octave(32, 5), 0.3], [octave(64, 6), 0.2]],
    [[octave(64, 7), 0.5], [octave(128, 8), 0.5]],
    [[octave(128, 9), 0.4], [octave(256, 10), 0.6]],
  ];
  const data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) kinds.forEach((list, c) => (data[(y * S + x) * 4 + c] = list.reduce((sum, [f, k]) => sum + f(x, y) * k, 0) * 255));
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

// Late sun through tall windows in the far wall. A point is followed along the
// sun's rays down to the floor, so furniture stands in the same light as the
// boards around it. Panes are 7 wide, with bars and a soft edge.
// `uShade` and `uSunny` are the season's (bedroom-seasons.js), `uFlakes` is above 0 when
// paper snowflakes hang in the window; they travel with the uniforms of the fog of war.
export const WINDOW_LIGHT = `
uniform vec3 uShade;
uniform vec3 uSunny;
uniform float uFlakes;
// How much of the light a paper snowflake of size 1 at the origin takes.
float paperFlake( vec2 p, float turn ) {
  float r = length( p );
  if ( r > 1.1 ) return 0.0;
  float a = abs( mod( atan( p.y, p.x ) + turn, 1.0472 ) - 0.5236 );
  vec2 q = r * vec2( cos( a ), sin( a ) );
  float arm = max( q.y, q.x - 1.0 );
  float twig = min( abs( q.y - ( q.x - 0.42 ) * 1.4 ) + step( 0.78, q.x ) + step( q.x, 0.42 ), abs( q.y - ( q.x - 0.7 ) * 1.4 ) + step( 0.94, q.x ) + step( q.x, 0.7 ) );
  return 1.0 - smoothstep( 0.045, 0.1, min( arm, twig * 0.6 ) );
}
float windowPane( vec3 p ) {
  vec2 q = p.xz + vec2( 0.588, 0.382 ) * p.y;
  q.x -= q.y * 1.54;
  q -= vec2( 9.0, 19.0 );
  q.x += floor( q.y / 41.0 ) * 17.0;
  vec2 f = mod( q, vec2( 52.0, 41.0 ) ) - vec2( 26.0, 20.5 );
  vec2 inside = smoothstep( vec2( -0.9, -0.6 ), vec2( 0.9, 0.6 ), vec2( 10.5, 9.6 ) - abs( f ) );
  float bars = smoothstep( 0.1, 1.1, abs( f.x ) ) * smoothstep( 0.05, 0.7, abs( abs( f.y ) - 3.2 ) );
  float light = inside.x * inside.y * bars;
  // In winter a snowflake hangs in some of the panes, c being its place there. The light
  // falls aslant, but their shadows are drawn upright.
  if ( uFlakes > 0.0 && light > 0.0 ) {
    vec2 c = f.y > 0.0 ? ( f.x > 0.0 ? vec2( 5.0, 5.4 ) : vec2( -4.6, 1.2 ) ) : ( f.x > 0.0 ? vec2( 5.6, -2.2 ) : vec2( -5.2, -6.0 ) );
    vec2 d = f - c;
    light *= 1.0 - uFlakes * paperFlake( vec2( d.x + d.y * 1.54, d.y ) / ( 1.9 + 0.08 * c.x ), c.y );
  }
  return light;
}
vec3 windowLight( vec3 p ) {
  return mix( uShade, uSunny, windowPane( p ) );
}`;

/**
 * Lets the window light fall on a material that has the fog patch. With
 * `room` it also belongs to the room around the map, which is there to be seen
 * from the start: the fog of war reaches only a few tiles past the edge.
 */
export function windowed(material, room = false) {
  const patched = material.onBeforeCompile;
  material.onBeforeCompile = (shader) => {
    patched(shader);
    shader.vertexShader = shader.vertexShader.replace('varying vec2 vFogXZ;', 'varying vec2 vFogXZ;\nvarying float vFogY;').replace('vFogXZ = fogWp.xz;', 'vFogXZ = fogWp.xz;\nvFogY = fogWp.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vFogY;\n${WINDOW_LIGHT}`)
      .replace('#include <opaque_fragment>', 'outgoingLight *= windowLight( vec3( vFogXZ.x, vFogY, vFogXZ.y ) );\n#include <opaque_fragment>');
    if (!room) return;
    shader.fragmentShader = shader.fragmentShader
      // Nothing of the room may lie over the map.
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nfloat outside = length( max( max( - vFogXZ, vFogXZ - uFogSize ), 0.0 ) );\nif ( outside <= 0.0 ) discard;')
      .replace('float fogV = texture2D( uFogTex, vFogXZ / uFogSize ).r;', 'float fogV = 1.0;')
      .replace(
        '#include <dithering_fragment>',
        `float nearMap = 1.0 - smoothstep( 0.0, 3.6, outside + vFogY * 0.6 - 0.2 );
gl_FragColor.rgb *= mix( 1.0, 0.12 + 0.88 * texture2D( uFogTex, vFogXZ / uFogSize ).r, nearMap );
gl_FragColor.rgb *= 1.0 - 0.75 * smoothstep( 24.0, 75.0, outside );
#include <dithering_fragment>`,
      );
  };
  return material;
}

// ---- soft shapes -----------------------------------------------------------------

/** A cushion of a box: corners rounded by `r` in a few steps. */
export const soft = (w, h, d, color, t, r = 0.2, steps = 3) => part(new RoundedBoxGeometry(w, h, d, steps, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)), color, t);

/**
 * A bent sheet: `at(u, v)` gives the point for u and v from 0 to 1, `color(i, j)`
 * the colour of a cell. Its front is the side from which u runs right and v down.
 */
export function sheet(nu, nv, at, color, t) {
  const pts = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pts.push(at(i / nu, j / nv));
  const g = new THREE.BufferGeometry();
  const index = [];
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const k = j * (nu + 1) + i;
      index.push(k, k + nu + 1, k + nu + 2, k, k + nu + 2, k + 1);
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const out = part(g, '#ffffff', t);
  if (typeof color !== 'function') return paint(out, () => color);
  return paint(out, (face) => {
    const cell = face >> 1;
    return color(cell % nu, (cell / nu) | 0);
  });
}

const _c = new THREE.Color();

/** Recolours a finished piece face by face; `color(face)` may return null to leave one as it is. */
export function paint(g, color) {
  const { array } = g.attributes.color;
  for (let f = 0; f < array.length / 9; f++) {
    const c = color(f);
    if (c === null) continue;
    _c.set(c);
    for (let v = 0; v < 3; v++) _c.toArray(array, f * 9 + v * 3);
  }
  return g;
}

/** Moves a finished piece, or a list of them. */
export function place(geos, { x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1 } = {}) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s));
  for (const g of [geos].flat()) g.applyMatrix4(m);
  return geos;
}
