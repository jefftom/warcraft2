// What drifts through the air in winter and in the wastes: snow, or embers and
// spores. One draw call of points that never move in memory: the vertex shader
// works out where each of them has got to and folds the lot into a box that
// goes along with the camera, so wherever one looks there is weather, and none
// of it follows the view.

import * as THREE from 'three';
import { hash } from './geo.js';

const BOX = new THREE.Vector3(46, 9, 40);

// `mote` rounds a point off: snow is soft, in the brick style it is a stud's worth of plastic.
const KINDS = {
  snow: { colors: ['#ffffff', '#e6effb'], size: [0.055, 0.075], drift: [0.55, -1.25, 0.25], sway: 0.35, alpha: 0.85, glow: false },
  embers: { colors: ['#ff8a2e', '#c9d26a'], size: [0.05, 0.06], drift: [0.5, 0.34, -0.16], sway: 0.5, alpha: 0.8, glow: true },
  studs: { colors: ['#ffffff', '#dbe8f4'], size: [0.1, 0.03], drift: [0.4, -1.0, 0.2], sway: 0.3, alpha: 1, glow: false },
  sparks: { colors: ['#ff8a2e', '#ffc23a'], size: [0.08, 0.03], drift: [0.45, 0.36, -0.15], sway: 0.45, alpha: 0.95, glow: false },
};

const VERT = `
attribute vec4 aSeed;
uniform float uTime;
uniform float uScale;
uniform vec3 uCentre;
uniform vec3 uBox;
uniform vec3 uDrift;
uniform vec2 uSize;
uniform float uSway;
uniform float uGlow;
uniform float uNear;
varying float vAlpha;
varying float vKind;
varying vec2 vXZ;
void main() {
  vec3 p = position * uBox + uDrift * uTime * ( 0.65 + 0.7 * aSeed.y );
  p.xz += uSway * vec2( sin( uTime * ( 0.6 + aSeed.x ) + aSeed.z * 6.28 ), cos( uTime * ( 0.5 + aSeed.y ) + aSeed.w * 6.28 ) );
  vec3 low = uCentre - vec3( 0.5, 0.0, 0.5 ) * uBox;
  p = low + mod( p - low, uBox );
  // Nothing pops into sight or out of it: they fade at the top and at the ground.
  float up = ( p.y - low.y ) / uBox.y;
  vAlpha = smoothstep( 0.0, 0.08, up ) * smoothstep( 1.0, 0.75, up );
  vAlpha *= mix( 1.0, 0.35 + 0.65 * sin( uTime * ( 1.5 + 3.0 * aSeed.x ) + aSeed.w * 40.0 ), uGlow );
  vKind = step( 0.72, aSeed.w );
  vXZ = p.xz;
  vec4 mv = viewMatrix * vec4( p, 1.0 );
  gl_Position = projectionMatrix * mv;
  // None of them right in front of the lens.
  vAlpha *= smoothstep( 0.45, 0.7, - mv.z / uNear );
  float s = ( uSize.x + uSize.y * aSeed.x ) * uScale / max( 0.001, - mv.z );
  // Smaller than a pixel or two they only flicker, so thin them out instead.
  gl_PointSize = max( s, 1.8 );
  vAlpha *= min( 1.0, s / 1.8 );
}`;

const FRAG = `
uniform sampler2D uFogTex;
uniform vec2 uFogSize;
uniform vec3 uColors[ 2 ];
uniform float uAlpha;
varying float vAlpha;
varying float vKind;
varying vec2 vXZ;
void main() {
  vec2 at = gl_PointCoord - 0.5;
  float r = length( at );
  float vis = smoothstep( 0.2, 0.8, texture2D( uFogTex, vXZ / uFogSize ).r );
  vec3 c = mix( uColors[ 0 ], uColors[ 1 ], vKind );
#ifdef PLASTIC
  // A round plate with its stud, seen from above.
  float a = smoothstep( 0.5, 0.44, r );
  c *= 1.0 - 0.18 * smoothstep( 0.34, 0.24, abs( r - 0.3 ) * 4.0 ) + 0.25 * smoothstep( 0.2, 0.05, length( at + 0.12 ) );
#else
  float a = smoothstep( 0.5, 0.12, r );
#endif
  gl_FragColor = vec4( c, a * vAlpha * vis * uAlpha );
  if ( gl_FragColor.a < 0.01 ) discard;
  #include <colorspace_fragment>
}`;

export class Weather {
  /**
   * @param {import('./index.js').LayerContext} ctx
   * @param {{kind: 'snow'|'embers'|'studs'|'sparks', count: number}} opts
   */
  constructor(ctx, { kind, count }) {
    this.ctx = ctx;
    const look = KINDS[kind];
    const plastic = kind === 'studs' || kind === 'sparks';
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count * 4);
    for (let i = 0; i < pos.length; i++) pos[i] = hash(i * 7 + 3);
    for (let i = 0; i < seed.length; i++) seed[i] = hash(i * 13 + 5);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    this.uniforms = {
      uTime: { value: 0 },
      uScale: { value: 400 },
      uCentre: { value: new THREE.Vector3() },
      uBox: { value: BOX },
      uDrift: { value: new THREE.Vector3(...look.drift) },
      uSize: { value: new THREE.Vector2(...look.size) },
      uSway: { value: look.sway },
      uNear: { value: 20 },
      uGlow: { value: look.glow ? 1 : 0 },
      uColors: { value: look.colors.map((c) => new THREE.Color(c)) },
      uAlpha: { value: look.alpha },
      uFogTex: ctx.fog.uniforms.uFogTex,
      uFogSize: ctx.fog.uniforms.uFogSize,
    };
    const material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, defines: plastic ? { PLASTIC: 1 } : {}, transparent: true, depthWrite: false, blending: look.glow ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.points = new THREE.Points(geo, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 13;
    ctx.scene.add(this.points);
  }

  update(clock, bufferHeight) {
    const { camera, focus, distance } = this.ctx.rig;
    this.uniforms.uTime.value = clock;
    this.uniforms.uScale.value = bufferHeight * 0.5 * camera.projectionMatrix.elements[5];
    this.uniforms.uNear.value = distance;
    this.uniforms.uCentre.value.set(focus.x, -0.2, focus.z);
  }

  dispose() {
    this.points.removeFromParent();
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}
