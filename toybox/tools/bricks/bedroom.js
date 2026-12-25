// The child's bedroom the bricks do battle in: floorboards, a rug, walls, and
// giant furniture and toys just past the edges of the map. The map itself, the
// play mat, is bedroom-ground.js; the things are built in bedroom-furniture.js.
//
// Everything is laid out from the size of the map. The camera looks north from
// above, so things may stand tall on the far side and to the left and right,
// while on the near side they lie low and never hide the mat. Whatever stands
// on one side is merged into one mesh per material.

import * as THREE from 'three';
import { makeCanvas } from '../../../src/sprites.js';
import { hash } from '../../../src/three/geo.js';
import { ROOM_LOOKS } from './bedroom-seasons.js';
import { FLOOR, noiseTexture, place, windowed } from './bedroom-kit.js';
import * as toys from './bedroom-furniture.js';
import { cyl, merge, part, rbox } from './kit.js';

const FAR_WALL = -7.8;
const LEFT_WALL = -24;
const RIGHT_WALL = 27; // past the right edge of the map
const WALL = 46;
const TALL = 17; // higher than anything that stands on the floor
const BOARD = 2.7;
const STRETCH = 74; // how far along an edge one mesh reaches

const FLOORBOARDS = `
vec2 P = vFogXZ;
float px = fwidth( P.x ) + 0.0001;
float row = floor( P.x / ${BOARD} );
float f = P.x - row * ${BOARD};
float r1 = fract( sin( row * 127.1 ) * 4375.5 );
float run = P.y / 26.0 + r1 * 7.0;
float r2 = fract( sin( row * 31.7 + floor( run ) * 71.3 ) * 2731.3 );
vec2 q = vec2( P.x * 0.31 + r2 * 17.0, P.y * 0.021 + r2 * 5.0 );
vec4 broad = texture2D( uNoise, q );
vec4 close = texture2D( uNoise, q * vec2( 2.7, 3.1 ) );
diffuseColor.rgb = mix( uWood[ 0 ], uWood[ 1 ], r2 );
diffuseColor.rgb *= 0.74 + 0.3 * broad.g + 0.24 * close.b;
diffuseColor.rgb *= 1.0 - 0.2 * smoothstep( 0.5, 1.0, sin( ( broad.r * 7.0 + f * 0.7 ) * 6.28 ) * 0.5 + 0.5 ) * close.g;
float gap = min( min( f, ${BOARD} - f ), min( fract( run ), 1.0 - fract( run ) ) * 26.0 );
diffuseColor.rgb *= 1.0 - 0.6 * ( 1.0 - smoothstep( 0.02, 0.05 + px, gap ) ) / ( 1.0 + px * 6.0 );
diffuseColor.rgb *= 1.0 + 0.12 * exp( - abs( gap - 0.1 ) * 22.0 );
// Dark under the edge of the mat.
diffuseColor.rgb *= 1.0 - 0.45 * exp( - outside * 1.6 );`;

/** Striped paper with stars and moons, one repeat of it. */
function wallpaper() {
  const S = 256;
  const c = makeCanvas(S, S);
  const g = c.getContext('2d');
  g.fillStyle = '#9fb3a6';
  g.fillRect(0, 0, S, S);
  g.fillStyle = '#a8bbad';
  g.fillRect(0, 0, S / 2, S);
  g.fillStyle = '#e4d6ae';
  for (const x of [0, S / 2]) g.fillRect(x, 0, 2, S);
  const starAt = (x, y, r) => {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const k = i % 2 ? r * 0.45 : r;
      g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
    }
    g.fill();
  };
  starAt(64, 50, 17);
  starAt(192, 178, 17);
  starAt(40, 150, 7);
  starAt(98, 200, 5);
  starAt(168, 40, 5);
  starAt(226, 90, 7);
  // A moon is a disc with a bite out of it.
  g.beginPath();
  g.arc(64, 178, 17, 0.6, 5.2);
  g.arc(72, 172, 14, 5.0, 0.8, true);
  g.fill();
  g.beginPath();
  g.arc(192, 50, 17, 0.6, 5.2);
  g.arc(200, 44, 14, 5.0, 0.8, true);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// What may stand along each side: [name, room it takes, how to make it, ...].
// `k` counts up, so that things of a kind differ; `once` marks the ones that would
// look odd twice.
const once = true;
const STANDING = [
  ['chest', 14.5, () => toys.chest(), once],
  ['teddy', 7.5, () => toys.teddy(), once],
  ['blocks', 13.5, (k) => toys.blocks(k)],
  ['bookRow', 9, (k) => toys.bookRow(8, k)],
  ['ball', 6.5, () => toys.ball(2.7), once],
  ['lamp', 7.5, () => toys.lamp(), once],
  ['rings', 5.5, () => toys.rings(), once],
  ['robot', 6, () => toys.robot(), once],
  ['stack', 8, (k) => toys.bookStack(5, k)],
  ['drum', 7, () => toys.drum(), once],
  ['car', 7, (k) => toys.car(['#4c8583', '#b4664a', '#d8a23e'][k % 3])],
];
// Along the sides, where the wall is far away.
const BESIDE = [
  ['globe', 8, () => toys.globe(), once],
  ['stack', 8, (k) => toys.bookStack(4, k + 1)],
  ['duck', 9, () => toys.duck(), once],
  ['blocks', 13.5, (k) => toys.blocks(k + 1)],
  ['top', 6.5, () => toys.top(), once],
  ['sneaker', 6, () => toys.sneaker('#54718a'), once],
  ['bookRow', 9, (k) => toys.bookRow(6, k + 2)],
  ['drum', 7, () => toys.drum(), once],
  ['ball', 6.5, () => toys.ball(2.7), once],
];
const LYING = [
  ['crayons', 13, () => toys.crayonBox()],
  ['puzzle', 10, (k) => toys.puzzlePieces(6, k * 7)],
  ['openBook', 11, () => toys.openBook()],
  ['marbles', 9, (k) => toys.marbles(6, k)],
  ['plane', 6, () => toys.paperPlane()],
  ['xylophone', 12, () => toys.xylophone()],
  ['sock', 6, () => toys.sock()],
  ['car', 7, (k) => toys.car(['#d8a23e', '#4c8583', '#b4664a'][k % 3])],
];

/** Things from a list for a stretch from `a` to `b`, spread evenly: [thing, where, count]. */
function fill(list, a, b, used, start = 0) {
  const row = [];
  let left = b - a;
  for (let i = start, misses = 0; misses < list.length; i++) {
    const thing = list[i % list.length];
    const n = used.get(thing[0]) || 0;
    if (thing[1] > left || (n && thing[3])) {
      misses++;
      continue;
    }
    misses = 0;
    used.set(thing[0], n + 1);
    row.push([thing, n]);
    left -= thing[1];
  }
  const gap = left / (row.length + 1);
  let at = a + gap;
  return row.map(([thing, n]) => {
    const spot = at + thing[1] / 2;
    at += thing[1] + gap;
    return [thing, spot, n + (whole(a) % 3)];
  });
}
const whole = (v) => Math.abs(Math.round(v));

export class Bedroom {
  constructor(ctx) {
    this.ctx = ctx;
    const { map } = ctx.game;
    this.w = map.w;
    this.h = map.h;
    this.group = new THREE.Group();
    ctx.scene.add(this.group);
    this.noise = noiseTexture();
    this.paper = wallpaper();
    const patch = (mat, key) => windowed(ctx.fog.patch(mat, { key }), true);
    this.mats = {
      matte: patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, envMapIntensity: 0.8 }), 'room-matte'),
      gloss: patch(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.25 }), 'room-gloss'),
      glow: patch(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'room-glow'),
    };
    this.layFloor(patch);
    this.raiseWalls(patch);
    this.bins = new Map();
    this.furnish();
    this.sides = [...this.bins].map(([key, bin]) => ({ side: key.slice(0, -1), meshes: this.build(bin) }));
    this.startTrain();
  }

  layFloor(patch) {
    const { w, h } = this;
    const near = 46;
    const geo = new THREE.PlaneGeometry(w + RIGHT_WALL - LEFT_WALL, h + near - FAR_WALL).rotateX(-Math.PI / 2);
    geo.translate((w + RIGHT_WALL + LEFT_WALL) / 2, FLOOR, (h + near + FAR_WALL) / 2);
    const mat = patch(new THREE.MeshPhysicalMaterial({ roughness: 0.46, clearcoat: 0.3, clearcoatRoughness: 0.35, envMapIntensity: 0.9 }), 'room-floor');
    const patched = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader) => {
      patched(shader);
      shader.uniforms.uNoise = { value: this.noise };
      shader.uniforms.uWood = { value: ['#ad7a4a', '#936238'].map((c) => new THREE.Color(c)) };
      shader.fragmentShader = shader.fragmentShader.replace('uniform vec2 uFogSize;', 'uniform vec2 uFogSize;\nuniform sampler2D uNoise;\nuniform vec3 uWood[ 2 ];').replace('#include <map_fragment>', FLOORBOARDS);
    };
    this.floor = new THREE.Mesh(geo, mat);
    this.floor.receiveShadow = true;
    this.group.add(this.floor);
  }

  raiseWalls(patch) {
    const { w, h } = this;
    const long = w + RIGHT_WALL - LEFT_WALL;
    const deep = h + 40 - FAR_WALL;
    const wall = (length, x, z, ry) => {
      const g = new THREE.PlaneGeometry(length, WALL);
      const { uv } = g.attributes;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * length) / 9, (uv.getY(i) * WALL) / 9);
      return g.rotateY(ry).translate(x, FLOOR + WALL / 2, z);
    };
    const geo = merge([wall(long, LEFT_WALL + long / 2, FAR_WALL, 0), wall(deep, LEFT_WALL, FAR_WALL + deep / 2, Math.PI / 2), wall(deep, w + RIGHT_WALL, FAR_WALL + deep / 2, -Math.PI / 2)]);
    this.walls = new THREE.Mesh(geo, patch(new THREE.MeshStandardMaterial({ map: this.paper, roughness: 0.92 }), 'room-wall'));
    this.group.add(this.walls);
  }

  // The things on one side go into one mesh per material, or two on a long map.
  bin(side, along) {
    const key = side + (along > STRETCH ? 1 : 0);
    if (!this.bins.has(key)) this.bins.set(key, {});
    return this.bins.get(key);
  }

  /**
   * Stands a thing on the floor: `side` is north, south, west or east, `along` runs
   * with that edge of the map and `out` away from it.
   */
  put(side, thing, along, out, turn = 0, more = {}) {
    const [x, z] = side === 'north' ? [along, -out] : side === 'south' ? [along, this.h + out] : side === 'west' ? [-out, along] : [this.w + out, along];
    const bin = this.bin(side, along);
    for (const kind of ['matte', 'gloss', 'glow']) {
      if (!thing[kind]) continue;
      const list = [thing[kind]].flat();
      place(list, { x, y: FLOOR, z, ry: turn, ...more });
      (bin[kind] ??= []).push(...list);
    }
  }

  furnish() {
    const { w, h } = this;
    const used = new Map(); // how many of each thing there are
    const wobble = (v) => (hash(whole(v * 13)) - 0.5) * 0.5;
    // The far side, against the wall.
    const standing = this.ctx.season === 'wastes' ? STANDING.map((thing) => (thing[0] === 'ball' ? ['cactus', 6.5, () => toys.cactus(), once] : thing)) : STANDING;
    for (const [[name, , make], x, k] of fill(standing, -3, w + 9, used)) {
      if (name === 'teddy') this.put('north', make(k), x - 0.6, 4.1, 0.12, { rz: 0.1 });
      else this.put('north', make(k), x, name === 'bookRow' ? 5.4 : 4.3, name === 'chest' || name === 'bookRow' ? 0 : wobble(x));
    }
    // A rug on the right with toys on it, and more on either side of it.
    const R = Math.min(17, h * 0.3);
    const c = h * 0.52;
    const rug = toys.rug(R);
    this.put('east', { matte: rug }, c, R * 0.12);
    this.put('east', toys.xylophone(), c - R * 0.52, 7, -0.5);
    if (R > 13) this.put('east', toys.bookStack(3, 5), c + R * 0.55, 8.5, -0.7);
    this.put('east', toys.robot(), c + 0.5, 9.5, -0.55);
    this.put('east', toys.car('#b4664a'), c + 3.5, 4.4, 2.4);
    for (const [[, , make], z, k] of fill(BESIDE, 2, c - R - 1, used)) this.put('east', make(k + 1), z, 6, -0.4 + wobble(z));
    for (const [[, , make], z, k] of fill(BESIDE, c + R + 1, h + 5, used, 3)) this.put('east', make(k + 2), z, 6, -0.4 + wobble(z));
    // The bed on the left, then the railway if there is room for it.
    this.put('west', toys.bed(), 13.5, 4.6, Math.PI / 2);
    let from = 33;
    this.put('west', toys.sneaker(), from + 2, 4.2, 0.5);
    this.put('west', toys.sneaker(), from + 4.4, 7.6, 1.1);
    from += 8;
    if (h - from > 24) {
      this.railway = { L: 13, R: 5, x: -8.8, z: from + 12.5 };
      this.put('west', toys.track(13, 5), this.railway.z, 8.8);
      this.put('west', toys.blocks(1), this.railway.z, 9, 0.7, { s: 0.7 });
      from += 26;
    }
    for (const [[, , make], z, k] of fill(BESIDE, from, h + 6, used, 5)) this.put('west', make(k), z, 6, 0.45 + wobble(z));
    // The near side: nothing taller than it is far from the mat.
    for (const [[, , make], x, k] of fill(LYING, 0, w, used)) this.put('south', make(k), x, 4.6, wobble(x) * 1.6);
    this.strew();
    this.trim();
  }

  /** What the season has left on the floor around the mat: paper snowflakes, or dry leaves. */
  strew() {
    const make = { winter: toys.paperFlake, wastes: toys.leaf }[this.ctx.season];
    if (!make) return;
    let k = 0;
    for (const [side, length] of [['north', this.w], ['south', this.w], ['west', this.h], ['east', this.h]]) {
      for (let at = 1; at < length; at += 3 + hash(k * 17) * 5) this.put(side, make(++k), at, 1.3 + hash(k * 23) * 1.7, hash(k * 29) * 6.28);
    }
  }

  /** The skirting board, a window with curtains and a few drawings on the far wall. What hangs there throws no shadow: it would fall far out on the map. */
  trim() {
    const { w, h } = this;
    const matte = [];
    const white = '#e9e2d2';
    const skirting = (side, from, to, t) => {
      for (const [a, b] of to > STRETCH ? [[from, STRETCH], [STRETCH, to]] : [[from, to]]) {
        const at = side === 'north' ? { x: (a + b) / 2, z: t } : { x: t, z: (a + b) / 2, ry: Math.PI / 2 };
        const bin = this.bin(side, (a + b) / 2);
        (bin.matte ??= []).push(rbox(b - a, 1.9, 0.3, white, { ...at, y: FLOOR + 0.95 }, 0.05), rbox(b - a, 0.35, 0.42, white, { ...at, y: FLOOR + 1.95 }, 0.1));
      }
    };
    skirting('north', LEFT_WALL, w + RIGHT_WALL, FAR_WALL + 0.15);
    skirting('west', FAR_WALL, h + 40, LEFT_WALL + 0.15);
    skirting('east', FAR_WALL, h + 40, w + RIGHT_WALL - 0.15);
    const x = w * 0.36;
    const z = FAR_WALL;
    const [ww, wh, wy] = [17, 19, 24];
    const glow = [part(new THREE.PlaneGeometry(ww, wh), ROOM_LOOKS[this.ctx.season].sky, { x, y: wy, z: z + 0.05 })];
    for (const k of [-1, 0, 1]) matte.push(rbox(k ? 1 : 0.6, wh + 1, 0.6, white, { x: x + (k * ww) / 2, y: wy, z: z + 0.2 }, 0.1));
    for (const k of [-1, -0.33, 0.33, 1]) matte.push(rbox(ww + 1, Math.abs(k) === 1 ? 1 : 0.5, 0.6, white, { x, y: wy + (k * wh) / 2, z: z + 0.2 }, 0.1));
    matte.push(rbox(ww + 3, 0.6, 1.6, white, { x, y: wy - wh / 2 - 0.6, z: z + 0.8 }, 0.15), cyl(0.3, 0.3, ww + 12, 10, '#bb8650', { x, y: wy + wh / 2 + 2, z: z + 1.4, rz: Math.PI / 2 }));
    for (const k of [-1, 1]) matte.push(this.curtain(x + k * (ww / 2 + 2), wy + 0.4, z + 1.4, 6, wh + 5));
    if (this.ctx.season === 'winter') {
      // Paper snowflakes on threads from the sill, where the opening shot sees them.
      const sill = wy - wh / 2 - 0.8;
      [[-8.6, 3.2, 1.1], [-5.6, 5, 0.85], [-2.6, 2.6, 0.95], [1, 4.6, 1.15], [4.6, 2.8, 0.9], [8, 4.4, 1.05]].forEach(([dx, down, s], k) => {
        matte.push(rbox(0.05, down, 0.05, white, { x: x + dx, y: sill - down / 2, z: z + 0.7 }, 0.01), ...place(toys.paperFlake(k + 1).matte.map((g) => g.rotateY(k * 0.4)), { x: x + dx, y: sill - down, z: z + 0.75, rx: Math.PI / 2, s }));
      });
    }
    // Drawings, taped up.
    [['#c98a6a', 0.62], ['#7f9c93', 0.7], ['#d7b25f', 0.78]].forEach(([c, at], i) => {
      const t = { x: w * at, y: 15 + (i % 2) * 2.2, z: z + 0.06, rz: (hash(i * 3) - 0.5) * 0.14 };
      matte.push(rbox(6, 4.6, 0.05, '#f1ead8', t, 0.01), rbox(4.6, 1.5, 0.06, c, { ...t, y: t.y - 0.9 }, 0.01), cyl(0.7, 0.7, 0.06, 16, '#d8a23e', { x: t.x + 1.4, y: t.y + 1.1, z: t.z + 0.01, rx: Math.PI / 2 }));
    });
    this.hanging = this.build({ matte, glow }, false);
  }

  curtain(x, y, z, w, h) {
    const g = new THREE.PlaneGeometry(w, h, 28, 4);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / w) * 34) * (0.45 + 0.12 * (0.5 - p.getY(i) / h)));
    g.computeVertexNormals();
    return part(g, '#c98f7c', { x, y, z });
  }

  build(bin, casts = true) {
    const meshes = [];
    for (const [kind, mat] of Object.entries(this.mats)) {
      if (!bin[kind]) continue;
      const geo = merge(bin[kind]);
      for (const g of bin[kind]) if (g !== geo) g.dispose();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = casts && kind !== 'glow';
      mesh.receiveShadow = kind !== 'glow';
      this.group.add(mesh);
      meshes.push(mesh);
    }
    return meshes;
  }

  /** Whatever a turned view would look at from behind or from inside steps aside. */
  makeWay({ x, y, z }) {
    for (const mesh of this.hanging) mesh.visible = z > FAR_WALL + 2;
    // The south side has nothing tall on it.
    const out = { north: -z, west: -x, east: x - this.w, south: 0 };
    for (const { side, meshes } of this.sides) for (const mesh of meshes) mesh.visible = out[side] < 1 || y > TALL;
  }

  // The train goes round and round, unhurried.
  startTrain() {
    if (!this.railway) return;
    this.engine = new THREE.Mesh(toys.engine(), this.mats.gloss);
    this.wagons = new THREE.InstancedMesh(toys.wagon(), this.mats.gloss, 2);
    for (const m of [this.engine, this.wagons]) {
      m.castShadow = true;
      m.receiveShadow = true;
      this.group.add(m);
    }
    this.wagons.frustumCulled = false;
    this._at = new THREE.Vector4();
    this._m = new THREE.Matrix4();
    this.update(0);
  }

  update(clock) {
    const { rig } = this.ctx;
    // Farther out one may look farther into the room.
    rig.margin = 3 + rig.distance * 0.2;
    this.makeWay(rig.camera.position);
    if (!this.railway) return;
    const { L, R, x, z } = this.railway;
    for (let i = 0; i < 3; i++) {
      const p = toys.onTrack(L, R, clock * 1.5 - i * 4.1, this._at);
      if (i === 0) {
        this.engine.position.set(p.x + x, FLOOR, p.z + z);
        this.engine.rotation.y = p.w;
      } else this.wagons.setMatrixAt(i - 1, this._m.makeRotationY(p.w).setPosition(p.x + x, FLOOR, p.z + z));
    }
    this.wagons.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      o.geometry?.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
    this.floor.material.dispose();
    this.walls.material.dispose();
    for (const m of Object.values(this.mats)) m.dispose();
    this.noise.dispose();
    this.paper.dispose();
  }
}
