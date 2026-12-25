// Signs under a unit's feet: the gold ring a hero stands on, the pale blue
// shimmer of a guard, the red blaze of a war cry, the puddle of a mire, the
// violet pool and the letters over somebody asleep, the leaves that go round the
// hushed and the flowers round those in second spring. One instanced mesh each,
// refilled every frame by the unit layer.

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

// Letters over a sleeper's head: they swell, sway and thin out on their way up,
// and always face the camera. `aLetter` is when each sets out, 0..1.
const SNORE_VERT = /* glsl */ `
attribute float aLetter;
attribute float aInk;
uniform float uTime;
varying float vInk;
varying float vFade;
void main() {
  vInk = aInk;
  vec4 at = modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );
  float t = fract( uTime * 0.42 + aLetter + at.x * 0.37 + at.z * 0.61 );
  vFade = smoothstep( 0.0, 0.12, t ) * smoothstep( 1.0, 0.72, t );
  at.xyz += vec3( 0.14 * sin( t * 7.0 + aLetter * 6.0 ) + t * 0.22, t * 0.95, 0.0 );
  vec4 mv = viewMatrix * at;
  float tilt = 0.25 * sin( t * 5.0 );
  mv.xy += mat2( cos( tilt ), sin( tilt ), -sin( tilt ), cos( tilt ) ) * position.xy * ( 0.45 + 0.75 * t );
  gl_Position = projectionMatrix * mv;
}`;

const SNORE_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uPale;
varying float vInk;
varying float vFade;
void main() {
  if ( vFade < 0.02 ) discard;
  gl_FragColor = vec4( mix( uPale, uColor, vInk ), vFade );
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
  } else if ( uKind > 5.5 ) {
    // Bloom: a green shimmer with a wreath of flowers lying on it.
    float turn = a - uTime * 0.18 + vSeed;
    float part = 6.28318 / 7.0;
    float spot = ( fract( turn / part ) - 0.5 ) * part;
    float odd = mod( floor( turn / part ), 2.0 );
    vec2 p = vec2( spot * r, r - 0.82 );
    float petal = 0.105 + 0.05 * cos( ( atan( p.y, p.x ) + odd + uTime * 0.3 ) * 5.0 );
    float flower = smoothstep( petal, petal - 0.025, length( p ) );
    float pulse = 0.75 + 0.25 * sin( uTime * 2.6 + vSeed );
    col = mix( uColor, mix( uPale, vec3( 1.0, 0.95, 0.88 ), odd * 0.7 ), flower );
    col = mix( col, vec3( 1.0, 0.78, 0.25 ), smoothstep( 0.05, 0.03, length( p ) ) );
    glow = max( flower, smoothstep( 0.35, 0.8, r ) * smoothstep( 1.0, 0.84, r ) * 0.6 * pulse );
  } else if ( uKind > 4.5 ) {
    // Hush: two rows of silver-green leaves go round, one each way, in a thin veil.
    if ( vUp > 0.0 ) {
      float drift = 0.5 + 0.5 * sin( a * 5.0 - uTime * 1.1 + vSeed );
      glow = pow( 1.0 - vUp, 1.4 ) * ( 0.16 + 0.2 * drift );
      col = uPale;
    } else {
      float row = step( 0.8, r );
      float turn = a + uTime * mix( -0.3, 0.42, row ) + vSeed;
      float part = 6.28318 / 8.0;
      float along = ( fract( turn / part ) - 0.5 ) * part * r;
      float across = r - mix( 0.7, 0.9, row ) + along * 0.22;
      float body = 0.1 * ( 1.0 - pow( abs( along ) / 0.24, 1.7 ) );
      float leaf = smoothstep( 0.0, 0.02, body - abs( across ) );
      col = mix( uPale, uColor, min( 1.0, 0.75 * smoothstep( 0.02, 0.008, abs( across ) ) + 0.3 * step( across, 0.0 ) ) );
      glow = max( leaf * 0.95, smoothstep( 0.45, 1.0, r ) * 0.14 );
    }
  } else if ( uKind > 3.5 ) {
    // Sleep: a violet pool that breathes in and out.
    float breath = 0.5 + 0.5 * sin( uTime * 1.9 + vSeed );
    float rim = 0.72 + 0.2 * breath;
    float edge = smoothstep( 0.1, 0.0, abs( r - rim ) );
    glow = smoothstep( rim, rim - 0.5, r ) * 0.4 + edge * ( 0.85 - 0.35 * breath );
    col = mix( uColor, uPale, edge );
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

/** Three letters one after the other, each on a dark one that is a little fatter. */
function snoreGeometry() {
  const pos = [];
  const letter = [];
  const ink = [];
  const bar = (i, dark, pts) => {
    for (const k of [0, 1, 2, 0, 2, 3]) {
      pos.push(pts[k][0], pts[k][1], 0);
      letter.push(i / 3);
      ink.push(dark);
    }
  };
  for (let i = 0; i < 3; i++) {
    for (const [dark, m] of [[1, 0.035], [0, 0]]) {
      const [w, h, b] = [0.13 + m, 0.15 + m, 0.05 + m * 2];
      bar(i, dark, [[-w, h - b], [w, h - b], [w, h], [-w, h]]);
      bar(i, dark, [[-w, -h], [w, -h], [w, -h + b], [-w, -h + b]]);
      bar(i, dark, [[-w, -h + b * 0.4], [-w + b * 1.3, -h + b * 0.4], [w, h - b * 0.4], [w - b * 1.3, h - b * 0.4]]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aLetter', new THREE.Float32BufferAttribute(letter, 1));
  g.setAttribute('aInk', new THREE.Float32BufferAttribute(ink, 1));
  return g;
}

const KINDS = {
  hero: { max: 24, kind: 0, color: 0xe8a81c, pale: 0xfff0a8, geometry: () => ringGeometry(0.72, 1.04, 0), blend: THREE.NormalBlending },
  guard: { max: 128, kind: 1, color: 0x4aa8ff, pale: 0xdff4ff, geometry: () => ringGeometry(0.66, 1, 0.62), blend: THREE.AdditiveBlending },
  warcry: { max: 128, kind: 2, color: 0xd01205, pale: 0xff6a2a, geometry: () => ringGeometry(0.64, 1, 0.66), blend: THREE.NormalBlending },
  mire: { max: 128, kind: 3, color: 0x48702a, pale: 0xa3c74a, geometry: () => ringGeometry(0.02, 1, 0), blend: THREE.NormalBlending },
  sleep: { max: 128, kind: 4, color: 0x6f62d8, pale: 0xddd6ff, geometry: () => ringGeometry(0.02, 1, 0), blend: THREE.NormalBlending },
  snore: { max: 128, color: 0x3a2f78, pale: 0xf3efff, geometry: snoreGeometry, blend: THREE.NormalBlending, vert: SNORE_VERT, frag: SNORE_FRAG, order: 13 },
  hush: { max: 128, kind: 5, color: 0x5f9468, pale: 0xcfeccb, geometry: () => ringGeometry(0.4, 1, 0.7), blend: THREE.NormalBlending },
  bloom: { max: 128, kind: 6, color: 0x8fd65a, pale: 0xf08fa6, geometry: () => ringGeometry(0.3, 1, 0), blend: THREE.NormalBlending },
};
// How big the ring is against the one of a selected unit; 1.4 if it isn't here.
const WIDTH = { mire: 1.75, sleep: 1.6, hush: 1.55, bloom: 1.65 };

export class Auras {
  constructor(ctx) {
    this.ctx = ctx;
    this.m = new THREE.Matrix4();
    this.sets = {};
    this.last = 0;
    this.dt = 0; // since the last frame, for what the marks let fly
  }

  /** The mesh of one kind, made the first time it is needed. */
  set(name) {
    if (this.sets[name]) return this.sets[name];
    const k = KINDS[name];
    const mesh = new THREE.InstancedMesh(
      k.geometry(),
      new THREE.ShaderMaterial({
        vertexShader: k.vert || VERT,
        fragmentShader: k.frag || FRAG,
        uniforms: { uTime: this.ctx.fog.uniforms.uTime, uColor: { value: new THREE.Color(k.color) }, uPale: { value: new THREE.Color(k.pale) }, uKind: { value: k.kind ?? 0 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: k.blend,
      }),
      k.max,
    );
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.renderOrder = k.order || 4;
    mesh.count = 0;
    this.ctx.scene.add(mesh);
    return (this.sets[name] = mesh);
  }

  begin() {
    const now = this.ctx.fog.uniforms.uTime.value;
    this.dt = Math.min(0.1, Math.max(0, now - this.last));
    this.last = now;
    for (const mesh of Object.values(this.sets)) mesh.count = 0;
  }

  /** Marks a unit drawn at (x, y, z) whose selection radius is `radius`. */
  add(u, x, y, z, radius) {
    if (u.def.hero) this.put('hero', x, y + 0.045, z, radius * 1.35);
    const kind = u.buff?.kind;
    if (!KINDS[kind]) return;
    this.put(kind, x, y + 0.07, z, radius * (u.def.hero ? 1.75 : WIDTH[kind] || 1.4));
    if (kind === 'sleep') this.put('snore', x, y + 0.62 + radius * 0.9, z, 1);
    else if (kind === 'hush' && Math.random() < this.dt * 1.6) this.shed(x, y + 0.5, z, radius, [0.8, 0.95, 0.76, 0.9], -0.12);
    else if (kind === 'bloom' && Math.random() < this.dt * 3.2) this.shed(x, y + 0.15, z, radius, Math.random() < 0.6 ? [1, 0.66, 0.75, 1] : [0.72, 0.92, 0.45, 1], 0.55);
  }

  /** A leaf or a petal comes loose near (x, y, z) and drifts off, up or down by `rise`. */
  shed(x, y, z, radius, color, rise) {
    const a = Math.random() * Math.PI * 2;
    const r = radius * (0.7 + Math.random() * 0.6);
    this.ctx.particles.smoke.emit({ x: x + Math.cos(a) * r, y: y + Math.random() * 0.4, z: z + Math.sin(a) * r, vx: -Math.sin(a) * 0.35, vy: rise, vz: Math.cos(a) * 0.35, life: 1.3 + Math.random() * 0.5, size: 0.13, size1: 0.07, color, color1: [color[0], color[1], color[2], 0], drag: 0.4 });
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
