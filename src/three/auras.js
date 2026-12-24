// Signs under a unit's feet: the gold ring a hero stands on, the pale blue
// shimmer of a guard, the red blaze of a war cry and the puddle of a mire. One
// instanced mesh each, refilled every frame by the unit layer.

import * as THREE from 'three';

const VERT = /* glsl */ `
attribute float aUp;
varying float vUp;
varying vec2 vAt;
varying float vSeed;
uniform float uTime;
void main() {
  vUp = aUp;
  vAt = position.xz;
  vec4 wp = modelMatrix * instanceMatrix * vec4( position, 1.0 );
  vSeed = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const FRAG = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uPale;
uniform float uTime;
uniform float uKind;
varying float vUp;
varying vec2 vAt;
varying float vSeed;
void main() {
  float a = atan( vAt.y, vAt.x );
  float r = length( vAt );
  float glow;
  vec3 col = uColor;
  if ( uKind < 0.5 ) {
    // Hero: a crown of points turning slowly on the ground.
    float teeth = abs( fract( a * 1.2732 + uTime * 0.12 ) - 0.5 ) * 2.0;
    float band = smoothstep( 0.76, 0.79, r ) * smoothstep( 0.88, 0.85, r );
    float point = smoothstep( 0.0, 0.06, teeth * 0.12 - ( r - 0.86 ) ) * step( 0.86, r );
    glow = max( band, point ) * 0.85;
    col = mix( uColor, uPale, 0.5 + 0.5 * sin( a * 2.0 - uTime * 2.2 ) );
  } else if ( uKind < 1.5 ) {
    // Guard: a soft wall of light that ripples round.
    float ripple = 0.62 + 0.38 * sin( a * 6.0 + uTime * 3.0 + vSeed ) * sin( a * 3.0 - uTime * 1.7 );
    glow = vUp > 0.0 ? pow( 1.0 - vUp, 1.6 ) * 0.55 * ripple : smoothstep( 0.7, 0.98, r ) * 0.75;
    col = mix( uColor, uPale, ripple * 0.6 );
  } else if ( uKind > 2.5 ) {
    // Mire: a ragged puddle that clings, with bubbles swelling and bursting in it.
    float edge = 0.84 + 0.09 * sin( a * 3.0 + vSeed ) + 0.06 * sin( a * 7.0 - vSeed * 2.0 + uTime * 0.7 );
    float inside = smoothstep( edge, edge - 0.07, r );
    float swirl = 0.5 + 0.5 * sin( r * 13.0 - uTime * 1.3 + a * 2.0 );
    col = mix( uColor * 0.6, uColor, swirl );
    col = mix( col, uPale, smoothstep( edge - 0.24, edge - 0.09, r ) * 0.6 );
    for ( float i = 0.0; i < 7.0; i++ ) {
      float t = uTime * 0.55 + fract( sin( i * 7.3 + vSeed ) * 43.7 );
      float turn = i * 0.9 + 0.8 * sin( floor( t ) * 3.1 + i ) + vSeed;
      float away = 0.4 + 0.28 * fract( sin( floor( t ) * 5.7 + i * 2.3 ) * 91.3 );
      float size = 0.13 * smoothstep( 0.0, 0.75, fract( t ) );
      float d = length( vAt - vec2( cos( turn ), sin( turn ) ) * away );
      float gone = step( fract( t ), 0.86 );
      col = mix( col, uPale * 1.15, smoothstep( size, size - 0.035, d ) * smoothstep( size - 0.075, size - 0.02, d ) * gone );
      col += 0.35 * smoothstep( size * 0.3, 0.0, length( vAt - vec2( cos( turn ), sin( turn ) ) * away + vec2( size * 0.35 ) ) ) * gone;
    }
    glow = inside * 0.9;
  } else {
    // War cry: tongues of red that leap up.
    float tongue = 0.5 + 0.5 * sin( a * 9.0 + sin( a * 4.0 + uTime * 5.0 ) * 1.4 + vSeed );
    glow = vUp > 0.0 ? smoothstep( 0.0, 0.35, tongue * 0.95 + 0.12 - vUp ) * ( 1.0 - vUp ) * 0.9 : smoothstep( 0.68, 0.98, r ) * 0.9;
    col = mix( uColor, uPale, ( 1.0 - vUp ) * 0.45 * tongue );
  }
  if ( glow < 0.01 ) discard;
  gl_FragColor = vec4( col, glow );
}`;

/** A flat ring from r0 to 1, plus a wall `up` high when that is above zero. */
function ringGeometry(r0, r1, up) {
  const n = 40;
  const pos = [];
  const at = [];
  const index = [];
  const band = (a, b) => {
    const start = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * Math.PI * 2;
      for (const [r, y, u] of [a, b]) {
        pos.push(Math.cos(t) * r, y, Math.sin(t) * r);
        at.push(u);
      }
    }
    for (let i = 0; i < n; i++) {
      const k = start + i * 2;
      index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
  };
  band([r0, 0, 0], [r1, 0, 0]);
  if (up) band([r1, 0, 0.001], [r1 * 1.05, up, 1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aUp', new THREE.Float32BufferAttribute(at, 1));
  g.setIndex(index);
  return g;
}

const KINDS = {
  hero: { max: 24, kind: 0, color: 0xe8a81c, pale: 0xfff0a8, geometry: () => ringGeometry(0.72, 1.04, 0), blend: THREE.NormalBlending },
  guard: { max: 128, kind: 1, color: 0x4aa8ff, pale: 0xdff4ff, geometry: () => ringGeometry(0.66, 1, 0.62), blend: THREE.AdditiveBlending },
  warcry: { max: 128, kind: 2, color: 0xd01205, pale: 0xff6a2a, geometry: () => ringGeometry(0.64, 1, 0.66), blend: THREE.NormalBlending },
  mire: { max: 128, kind: 3, color: 0x48702a, pale: 0xa3c74a, geometry: () => ringGeometry(0.02, 1, 0), blend: THREE.NormalBlending },
};

export class Auras {
  constructor(ctx) {
    this.ctx = ctx;
    this.m = new THREE.Matrix4();
    this.sets = {};
  }

  /** The mesh of one kind, made the first time it is needed. */
  set(name) {
    if (this.sets[name]) return this.sets[name];
    const k = KINDS[name];
    const mesh = new THREE.InstancedMesh(
      k.geometry(),
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: { uTime: this.ctx.fog.uniforms.uTime, uColor: { value: new THREE.Color(k.color) }, uPale: { value: new THREE.Color(k.pale) }, uKind: { value: k.kind } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: k.blend,
      }),
      k.max,
    );
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    mesh.count = 0;
    this.ctx.scene.add(mesh);
    return (this.sets[name] = mesh);
  }

  begin() {
    for (const mesh of Object.values(this.sets)) mesh.count = 0;
  }

  /** Marks a unit drawn at (x, y, z) whose selection radius is `radius`. */
  add(u, x, y, z, radius) {
    if (u.def.hero) this.put('hero', x, y + 0.045, z, radius * 1.35);
    if (u.buff && KINDS[u.buff.kind]) this.put(u.buff.kind, x, y + 0.07, z, radius * (u.def.hero || u.buff.kind === 'mire' ? 1.75 : 1.4));
  }

  put(name, x, y, z, r) {
    const mesh = this.set(name);
    if (mesh.count >= KINDS[name].max) return;
    mesh.setMatrixAt(mesh.count++, this.m.makeScale(r, 1, r).setPosition(x, y, z));
  }

  commit() {
    for (const mesh of Object.values(this.sets)) {
      mesh.visible = mesh.count > 0;
      if (mesh.count) mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    for (const mesh of Object.values(this.sets)) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
    this.sets = {};
  }
}
