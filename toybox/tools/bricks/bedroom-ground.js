// The ground of the bedroom battlefield: a play mat of big foam tiles that
// interlock like a puzzle. Everything on it is worked out in the shader from
// two small textures, one texel per tile, so it is crisp at every zoom and
// follows trees that fall and land that floods at no cost: dirt is brown
// crayon, forests stand on dark felt, rock on grey crayon, and the coast has a
// rim of cream foam; bedroom-seasons.js has other colours for winter and the wastes. Where the mat ends its teeth stick out over the floor.

import * as THREE from 'three';
import { T } from '../../../src/config.js';
import { makeCanvas } from '../../../src/sprites.js';
import { hash } from '../../../src/three/geo.js';
import { FLOOR, noiseTexture, windowed } from './bedroom-kit.js';
import { ROOM_LOOKS } from './bedroom-seasons.js';
import { part } from './kit.js';
import { BrickTerrain } from './terrain.js';

const MAT = 8; // map tiles to a foam tile, more or less: whole ones have to fit
const REACH = 0.34; // how far a tooth sticks out

// Signed distance to the cut between two foam tiles, below 0 on the first one's
// side. `across` runs over the cut, `along` down a side that is `side` long.
// The first one's teeth widen toward their ends, so the tiles hold together.
const PUZZLE = `
float puzzle( float across, float along, float side ) {
  float n = floor( ( side - 1.0 ) / 1.2 );
  float step_ = ( side - 1.0 ) / n;
  float t = along - 0.5;
  if ( t < 0.0 || t > side - 1.0 ) return across;
  float u = abs( fract( t / step_ ) - 0.5 ) * step_;
  float tooth = max( across - ${REACH}, ( u - step_ * 0.25 - ( across - ${REACH / 2} ) * 0.3 ) / 1.044 );
  float h = max( 0.12 - abs( across - tooth ), 0.0 ) / 0.12;
  return min( across, tooth ) - h * h * 0.03;
}`;

const GROUND_PARS = `
uniform sampler2D uKinds;
uniform sampler2D uNoise;
uniform vec2 uMats;
uniform vec3 uFoam[ 4 ];
uniform vec3 uInk[ 5 ];
${PUZZLE}
// Crayon strokes: how much wax lies here, for a slant and a pitch.
float crayon( vec2 p, vec2 slant, float pitch, float wobble, float grain ) {
  float s = dot( p, slant ) * pitch + wobble;
  float line = abs( fract( s ) - 0.5 ) * 2.0;
  float blur = clamp( fwidth( s ) * 2.0, 0.0, 1.0 );
  line = mix( smoothstep( 0.1, 0.62, line + ( grain - 0.5 ) * 0.9 ), 0.72, blur );
  return line;
}`;

const GROUND = `
vec2 P = vFogXZ;
vec2 side = uFogSize / uMats;
vec2 near = floor( P / side + 0.5 );
vec2 off = P - near * side;
vec2 along = fract( P / side ) * side;
vec2 cut = vec2( puzzle( off.x, along.y, side.y ), puzzle( off.y, along.x, side.x ) );
// The sides of the whole mat are straight here; bedroom teeth hang on outside.
cut = mix( cut, vec2( 9.0 ), step( near, vec2( 0.5 ) ) );
cut = mix( cut, vec2( - 9.0 ), step( uMats - 0.5, near ) );
vec2 cell = near - step( cut, vec2( 0.0 ) );
float seam = min( abs( cut.x ), abs( cut.y ) );
float edge = abs( cut.x ) < abs( cut.y ) ? cut.x : cut.y;
float px = fwidth( P.y ) + 0.0001;

vec4 cloud = texture2D( uNoise, P * 0.031 );
vec4 blot = texture2D( uNoise, P * 0.137 );
vec4 fine = texture2D( uNoise, P * 0.61 );
float shade = fract( sin( dot( cell, vec2( 12.7, 78.2 ) ) ) * 437.5 );
vec3 foam = uFoam[ int( mod( cell.x + 2.0 * cell.y, 4.0 ) ) ] * ( 0.96 + 0.07 * shade );
foam *= 0.95 + 0.1 * cloud.r;
foam *= 0.97 + 0.06 * fine.a;

vec4 kind = texture2D( uKinds, P / uFogSize );

// Dirt: rubbed on with the flat of a brown crayon, two ways.
float ragged = ( blot.g - 0.5 ) * 0.34 + ( fine.b - 0.5 ) * 0.14;
float dirt = smoothstep( 0.4, 0.56, kind.r + ragged );
if ( dirt > 0.0 ) {
  float wax = max( crayon( P, vec2( 0.5, 0.87 ), 3.1, cloud.g * 3.0, fine.b ), 0.75 * crayon( P, vec2( 0.8, -0.6 ), 2.6, blot.r * 1.6, fine.a ) );
  foam = mix( foam, uInk[ 0 ] * ( 0.93 + 0.12 * fine.b ), dirt * ( 0.5 + 0.38 * wax ) );
}
// Rock: the same with grey.
float stone = smoothstep( 0.4, 0.56, kind.b + ragged );
if ( stone > 0.0 ) foam = mix( foam, uInk[ 1 ], stone * ( 0.35 + 0.45 * crayon( P, vec2( 0.64, 0.77 ), 3.0, cloud.g * 3.0, fine.b ) ) );

// The cut between two tiles, its upper left side in the light.
float lip = exp( - seam * 15.0 );
foam *= 1.0 + lip * ( edge > 0.0 ? 0.16 : - 0.2 );
foam *= 1.0 - 0.62 * ( 1.0 - smoothstep( 0.012, 0.03 + px, seam ) ) / ( 1.0 + px * 12.0 );

// The coast: a rim of cream foam, glued on.
if ( kind.a > 0.03 ) {
  float rim = kind.a + ( blot.r - 0.5 ) * 0.05;
  foam = mix( foam, uInk[ 3 ] * ( 0.97 + 0.06 * fine.a ), smoothstep( 0.1, 0.1 + px * 1.5, rim ) );
  foam *= 1.0 - 0.3 * exp( - abs( rim - 0.1 ) * 34.0 );
}

// Under the trees: a piece of dark felt with a wavy edge.
float felt = kind.g + ( blot.g - 0.5 ) * 0.2;
foam *= 1.0 - 0.34 * smoothstep( 0.2, 0.42, felt );
float fuzz = smoothstep( 0.42, 0.45 + px, felt );
foam = mix( foam, mix( uInk[ 2 ], uInk[ 4 ], fine.b * 0.6 + blot.r * 0.4 ), fuzz );
diffuseColor.rgb = foam;`;

/** Fine criss-cross embossing, as on the top of such mats; eight strokes to a tile. */
function embossMap() {
  const S = 128;
  const n = 8;
  const height = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = (x / S) * n;
      const v = (y / S) * n;
      const flip = (Math.floor(u) + Math.floor(v)) % 2 ? 1 : -1;
      const a = (u % 1) - 0.5;
      const b = ((v % 1) - 0.5) * flip;
      const along = (a + b) * 0.707;
      const across = Math.abs((a - b) * 0.707);
      height[y * S + x] = Math.max(0, 1 - across / 0.17) * (Math.abs(along) < 0.42 ? 1 : 0);
    }
  }
  const data = new Uint8Array(S * S * 4);
  const h = (x, y) => height[((y + S) % S) * S + ((x + S) % S)];
  const v = new THREE.Vector3();
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      v.set(h(x - 1, y) - h(x + 1, y), h(x, y - 1) - h(x, y + 1), 2.4).normalize();
      data.set([(v.x * 0.5 + 0.5) * 255, (v.y * 0.5 + 0.5) * 255, (v.z * 0.5 + 0.5) * 255, 255], (y * S + x) * 4);
    }
  }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

// The outline of a tooth, the same as in the shader: its foot at z = 0, pointing to +z.
function toothGeometry(step) {
  const foot = step * 0.25 - 0.05;
  const head = step * 0.25 + 0.05;
  const s = new THREE.Shape();
  s.moveTo(-foot, -0.02);
  s.lineTo(foot, -0.02);
  s.lineTo(head - 0.02, REACH - 0.09);
  s.quadraticCurveTo(head, REACH, head - 0.09, REACH);
  s.lineTo(-head + 0.09, REACH);
  s.quadraticCurveTo(-head, REACH, -head + 0.02, REACH - 0.09);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: -FLOOR - 0.03, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelOffset: -0.03, bevelSegments: 1, curveSegments: 2 });
  // Extruded along z; lay it down with its front face up.
  g.rotateX(Math.PI / 2).translate(0, -0.03, 0);
  return part(g, '#ffffff');
}

/** What a child has drawn on the mat, and a few stickers: [picture, how many in a hundred]. */
const PICTURES = [
  (g) => {
    // The sun.
    g.arc(0, 0, 26, 0, 7);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.2;
      g.moveTo(Math.cos(a) * 36, Math.sin(a) * 36);
      g.lineTo(Math.cos(a) * (52 + (i % 2) * 6), Math.sin(a) * (52 + (i % 2) * 6));
    }
  },
  (g) => {
    // A house with smoke.
    g.moveTo(-34, 44);
    g.lineTo(-33, -4);
    g.lineTo(34, -5);
    g.lineTo(35, 45);
    g.lineTo(-36, 43);
    g.moveTo(-44, -2);
    g.lineTo(1, -46);
    g.lineTo(45, -4);
    g.moveTo(-8, 44);
    g.lineTo(-8, 16);
    g.lineTo(10, 16);
    g.lineTo(10, 44);
    g.moveTo(26, -24);
    g.lineTo(26, -44);
    g.moveTo(28, -50);
    g.bezierCurveTo(40, -58, 24, -62, 38, -68);
  },
  (g) => {
    // A flower.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.moveTo(Math.cos(a) * 24 + 11, Math.sin(a) * 24 - 20);
      g.arc(Math.cos(a) * 24, Math.sin(a) * 24 - 20, 11, 0, 6.5);
    }
    g.moveTo(9, -20);
    g.arc(0, -20, 9, 0, 6.6);
    g.moveTo(2, 14);
    g.quadraticCurveTo(-6, 36, 2, 60);
    g.moveTo(0, 42);
    g.quadraticCurveTo(22, 40, 26, 24);
  },
  (g) => {
    // A star in one stroke.
    for (let i = 0; i <= 5; i++) {
      const a = -Math.PI / 2 + i * ((Math.PI * 4) / 5);
      g.lineTo(Math.cos(a) * 52 + (i % 2) * 3, Math.sin(a) * 52);
    }
  },
  (g) => {
    // A cat.
    g.arc(0, 6, 36, 0, 6.6);
    g.moveTo(-32, -10);
    g.lineTo(-34, -48);
    g.lineTo(-10, -30);
    g.moveTo(12, -29);
    g.lineTo(36, -47);
    g.lineTo(33, -8);
    for (const s of [-1, 1]) {
      g.moveTo(s * 13 + 3, 0);
      g.arc(s * 13, 0, 3, 0, 6.6);
      g.moveTo(s * 18, 16);
      g.lineTo(s * 54, 10);
      g.moveTo(s * 18, 21);
      g.lineTo(s * 54, 26);
    }
    g.moveTo(-9, 20);
    g.quadraticCurveTo(-4, 28, 0, 19);
    g.quadraticCurveTo(5, 28, 10, 20);
  },
  (g) => {
    // A long scribble.
    g.moveTo(-54, 10);
    for (let i = 0; i < 9; i++) g.bezierCurveTo(-50 + i * 12, -46 + (i % 3) * 8, -30 + i * 11, 48 - (i % 2) * 14, -44 + i * 12, 8 - (i % 2) * 10);
  },
  (g) => {
    // Hopping squares.
    for (const [x, y] of [[-14, 30], [-14, 2], [-42, -26], [14, -26], [-14, -54]]) {
      g.moveTo(x, y);
      g.lineTo(x + 28, y + 1);
      g.lineTo(x + 27, y + 28);
      g.lineTo(x - 1, y + 27);
      g.lineTo(x, y - 1);
    }
  },
  (g) => {
    // A heart.
    g.moveTo(0, 44);
    g.bezierCurveTo(-70, -6, -44, -54, -2, -20);
    g.bezierCurveTo(42, -58, 72, -4, 0, 46);
  },
];

// Drawings that take the place of some of these in other seasons, by number.
const SEASONAL = {
  winter: {
    0: (g) => {
      // A snowflake.
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.1;
        const at = (r, turn = 0) => [Math.cos(a + turn) * r, Math.sin(a + turn) * r];
        g.moveTo(0, 0);
        g.lineTo(...at(54));
        for (const [r, long, spread] of [[24, 38, 0.36], [38, 50, 0.26]]) {
          g.moveTo(...at(long, -spread));
          g.lineTo(...at(r));
          g.lineTo(...at(long, spread));
        }
      }
    },
    2: (g) => {
      // A snowman with a hat.
      g.arc(0, 34, 24, 0, 6.6);
      g.moveTo(18, -2);
      g.arc(0, -2, 17, 0, 6.6);
      g.moveTo(12, -29);
      g.arc(0, -29, 12, 0, 6.6);
      g.moveTo(-18, -39);
      g.lineTo(18, -40);
      g.moveTo(-10, -40);
      g.lineTo(-9, -58);
      g.lineTo(10, -58);
      g.lineTo(10, -40);
      g.moveTo(-16, -6);
      g.lineTo(-42, -22);
      g.moveTo(16, -6);
      g.lineTo(42, -24);
      g.moveTo(0, -28);
      g.lineTo(18, -25);
    },
    5: (g) => {
      // A fir.
      for (const [y, w] of [[-52, 20], [-28, 32], [-2, 44]]) {
        g.moveTo(0, y);
        g.lineTo(-w, y + 34);
        g.lineTo(w, y + 33);
        g.lineTo(1, y - 1);
      }
      g.moveTo(-6, 33);
      g.lineTo(-6, 54);
      g.lineTo(7, 54);
      g.lineTo(7, 33);
    },
  },
  wastes: {
    1: (g) => {
      // A volcano.
      g.moveTo(-58, 46);
      g.lineTo(-16, -14);
      g.lineTo(-6, -8);
      g.lineTo(4, -15);
      g.lineTo(16, -12);
      g.lineTo(58, 46);
      g.lineTo(-56, 47);
      for (const k of [-1, 0, 1]) {
        g.moveTo(k * 7, -20);
        g.quadraticCurveTo(k * 12, -48, k * 36, -44 + Math.abs(k) * 14);
      }
      g.moveTo(-2, -6);
      g.bezierCurveTo(-12, 14, 8, 20, -6, 42);
    },
    2: (g) => {
      // A dinosaur.
      g.moveTo(-60, 20);
      g.bezierCurveTo(-34, 20, -30, -18, 2, -16);
      g.bezierCurveTo(24, -16, 20, -52, 38, -54);
      g.bezierCurveTo(60, -54, 60, -36, 42, -36);
      g.bezierCurveTo(38, -8, 36, 10, 24, 18);
      g.lineTo(26, 42);
      g.lineTo(14, 42);
      g.lineTo(10, 22);
      g.lineTo(-10, 22);
      g.lineTo(-12, 42);
      g.lineTo(-24, 42);
      g.lineTo(-26, 22);
      g.quadraticCurveTo(-44, 26, -60, 20);
      g.moveTo(47, -46);
      g.arc(45, -46, 2.4, 0, 6.6);
      for (const [x, y] of [[-24, -4], [-10, -14], [4, -17]]) {
        g.moveTo(x - 7, y + 3);
        g.lineTo(x - 2, y - 13);
        g.lineTo(x + 6, y - 1);
      }
    },
    4: (g) => {
      // A bone.
      g.moveTo(-32, -8);
      g.lineTo(32, -8);
      g.bezierCurveTo(28, -30, 56, -28, 50, 0);
      g.bezierCurveTo(56, 28, 28, 30, 32, 8);
      g.lineTo(-32, 8);
      g.bezierCurveTo(-28, 30, -56, 28, -50, 0);
      g.bezierCurveTo(-56, -28, -28, -30, -32, -8);
    },
  },
};

/** All the drawings on one canvas, four to a row, in crayon. */
function drawings(season, wax) {
  const S = 128;
  const c = makeCanvas(S * 4, S * 2);
  const g = c.getContext('2d');
  g.lineCap = g.lineJoin = 'round';
  Object.assign([...PICTURES], SEASONAL[season]).forEach((draw, i) => {
    // Three thin strokes that don't quite meet make one of wax.
    for (let k = 0; k < 3; k++) {
      g.setTransform(0.94, 0, 0, 0.94, ((i % 4) + 0.5) * S + (k - 1) * 1.1, (Math.floor(i / 4) + 0.5) * S + (k % 2) * 1.2);
      g.strokeStyle = wax[i];
      g.globalAlpha = 0.55;
      g.lineWidth = 3.2 - k * 0.5;
      g.beginPath();
      draw(g);
      g.stroke();
    }
  });
  g.setTransform(1, 0, 0, 1, 0, 0);
  // The tooth of the foam shows through.
  const img = g.getImageData(0, 0, c.width, c.height);
  for (let i = 3, k = 0; i < img.data.length; i += 4, k++) if (img.data[i]) img.data[i] *= 0.62 + 0.38 * hash(k * 3 + 5);
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class RoomTerrain extends BrickTerrain {
  lookOf(season) {
    return ROOM_LOOKS[season];
  }

  makeGround() {
    const { ctx, map } = this;
    const { ink } = this.look;
    // The light from the window, in its shade and in its sun (see windowed).
    ctx.fog.uniforms.uShade = { value: new THREE.Vector3(...this.look.window[0]) };
    ctx.fog.uniforms.uSunny = { value: new THREE.Vector3(...this.look.window[1]) };
    ctx.fog.uniforms.uFlakes = { value: this.look.flakes || 0 };
    this.mats = new THREE.Vector2(Math.max(1, Math.round(map.w / MAT)), Math.max(1, Math.round(map.h / MAT)));
    this.foam = this.look.foam.map((c) => new THREE.Color(c));
    this.kinds = new THREE.DataTexture(new Uint8Array(map.w * map.h * 4), map.w, map.h, THREE.RGBAFormat);
    this.kinds.magFilter = this.kinds.minFilter = THREE.LinearFilter;
    for (let i = 0; i < map.tiles.length; i++) this.markKind(i);
    this.kinds.needsUpdate = true;
    this.noise = noiseTexture();
    this.normalTex = embossMap();
    this.normalTex.repeat.set(map.w, map.h);
    this.normalTex.anisotropy = ctx.renderer.capabilities.getMaxAnisotropy();

    const mat = windowed(
      ctx.fog.patch(new THREE.MeshStandardMaterial({ normalMap: this.normalTex, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.86, envMapIntensity: 0.6 }), {
        key: 'play-mat',
        uniforms: {},
      }),
    );
    this.cutWater(mat);
    const patched = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader) => {
      patched(shader);
      Object.assign(shader.uniforms, {
        uKinds: { value: this.kinds },
        uNoise: { value: this.noise },
        uMats: { value: this.mats },
        uFoam: { value: this.foam },
        uInk: { value: [ink.dirt, ink.rock, ink.felt[0], ink.rim, ink.felt[1]].map((c) => new THREE.Color(c)) },
      });
      shader.fragmentShader = shader.fragmentShader.replace('uniform vec2 uFogSize;', `uniform vec2 uFogSize;\n${GROUND_PARS}`).replace('#include <map_fragment>', GROUND);
    };
    this.scribble();
    return new THREE.Mesh(this.plane(), mat);
  }

  /** Red: dirt. Green: trees. Blue: rock. Alpha: water. */
  markKind(i) {
    const t = this.map.tiles[i];
    this.kinds.image.data.set([t === T.DIRT ? 255 : 0, t === T.TREE ? 255 : 0, t === T.ROCK ? 255 : 0, t === T.WATER ? 255 : 0], i * 4);
  }

  /** The colour of the foam tile at (x, z). */
  foamAt(x, z) {
    const side = (v, size, n) => Math.min(n - 1, Math.max(0, Math.floor((v / size) * n)));
    return this.foam[(side(x, this.w, this.mats.x) + 2 * side(z, this.h, this.mats.y)) % 4];
  }

  /** Crayon drawings here and there, on open ground only. */
  scribble() {
    const { ctx, map, mats } = this;
    const pos = [];
    const uv = [];
    const open = (x, y) => map.inBounds(x, y) && (map.get(x, y) === T.GRASS || map.get(x, y) === T.STUMP);
    for (let j = 0; j < mats.y; j++) {
      for (let i = 0; i < mats.x; i++) {
        const k = j * 57 + i * 13;
        if (hash(k * 3 + 1) > 0.5) continue;
        const r = 0.95 + hash(k * 5) * 0.55;
        const x = ((i + 0.28 + hash(k * 7) * 0.44) * map.w) / mats.x;
        const z = ((j + 0.28 + hash(k * 11) * 0.44) * map.h) / mats.y;
        if (![-1, 0, 1].every((dy) => [-1, 0, 1].every((dx) => open(Math.floor(x + dx * r), Math.floor(z + dy * r))))) continue;
        const a = (hash(k * 17) - 0.5) * 1.1;
        const n = Math.floor(hash(k * 19) * PICTURES.length);
        const corner = [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]];
        for (const [u, v] of corner) {
          pos.push(x + (u * Math.cos(a) - v * Math.sin(a)) * r, 0.006, z + (u * Math.sin(a) + v * Math.cos(a)) * r);
          uv.push(((n % 4) + 0.5 + u * 0.49) / 4, 1 - (Math.floor(n / 4) + 0.5 + v * 0.49) / 2);
        }
      }
    }
    if (!pos.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    this.waxTex = drawings(ctx.season, this.look.wax);
    const mat = windowed(ctx.fog.patch(new THREE.MeshStandardMaterial({ map: this.waxTex, transparent: true, opacity: 0.6, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), { key: 'mat-wax' }));
    this.cutWater(mat);
    const mesh = new THREE.Mesh(g, mat);
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  // The mat's own colours on the outside, cream foam along the water.
  sides(x, z, nx, nz) {
    const outside = (nx < 0 && x <= 0) || (nx > 0 && x >= this.w) || (nz > 0 && z >= this.h);
    if (!outside) return (this.strata ??= [[0, FLOOR, new THREE.Color(this.look.ink.rim).multiplyScalar(0.92)]]);
    return [[0, FLOOR, this.foamAt(x, z).clone().multiplyScalar(0.8)]];
  }

  // The teeth of the outermost tiles, over the floorboards.
  makeTable() {
    const { ctx, map, mats } = this;
    this.teeth = [];
    const edge = (length, n, spot) => {
      const side = length / n;
      const count = Math.floor((side - 1) / 1.2);
      const step = (side - 1) / count;
      for (let i = 0; i < n * count; i++) this.teeth.push({ step, ...spot(Math.floor(i / count) * side + 0.5 + ((i % count) + 0.5) * step) });
    };
    edge(map.w, mats.x, (x) => ({ x, z: map.h, ry: 0, tx: x, tz: map.h - 0.5 }));
    edge(map.w, mats.x, (x) => ({ x, z: 0, ry: Math.PI, tx: x, tz: 0.5 }));
    edge(map.h, mats.y, (z) => ({ x: map.w, z, ry: Math.PI / 2, tx: map.w - 0.5, tz: z }));
    edge(map.h, mats.y, (z) => ({ x: 0, z, ry: -Math.PI / 2, tx: 0.5, tz: z }));
    const mat = windowed(ctx.fog.patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, envMapIntensity: 0.6 }), { key: 'mat-teeth' }), true);
    this.toothMesh = new THREE.InstancedMesh(toothGeometry(1.2), mat, this.teeth.length);
    this.toothMesh.receiveShadow = true;
    this.group.add(this.toothMesh);
    this.setTeeth();
  }

  /** Teeth beside water belong to the blue foam that the sea is laid on. */
  setTeeth() {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const c = new THREE.Color();
    this.teeth.forEach((t, i) => {
      const wet = this.map.get(Math.floor(t.tx), Math.floor(t.tz)) === T.WATER;
      m.compose(new THREE.Vector3(t.x, wet ? -0.16 : 0, t.z), q.setFromAxisAngle(up, t.ry), new THREE.Vector3(t.step / 1.2, wet ? 0.6 : 1, 1));
      this.toothMesh.setMatrixAt(i, m);
      this.toothMesh.setColorAt(i, wet ? c.set(this.look.pool) : c.copy(this.foamAt(t.tx, t.tz)));
    });
    this.toothMesh.instanceMatrix.needsUpdate = true;
    this.toothMesh.instanceColor.needsUpdate = true;
    this.toothMesh.computeBoundingSphere();
  }

  onTilesChanged(indices) {
    for (const i of indices) this.markKind(i);
    this.kinds.needsUpdate = true;
    const flooded = super.onTilesChanged(indices);
    if (flooded) this.setTeeth();
    return flooded;
  }

  repaint() {}

  dispose() {
    super.dispose();
    this.toothMesh.dispose();
    for (const t of [this.kinds, this.noise, this.waxTex]) t?.dispose();
  }
}
