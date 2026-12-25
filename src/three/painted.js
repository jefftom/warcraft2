// Painted figures: units with a texture and soft joints, made with Tripo and Blender
// (tools/blender/painted.py), in place of the ones built in code. While a model loads,
// or if it can't be, the unit layer draws the one built in code.
//
//   loadPainted(base)             → { 'faction:type': PaintedModel }
//   new PaintedBatch(layer, rig, model, owner)   all figures of one kind and team
//
// Made for crowds. A kind and team costs one draw call and one for its shadows. Each
// clip is baked once into bone matrices, thirty a second; a figure's pose is a mix of a
// few of those, so nothing is animated bone by bone while the game runs. A file has the
// figure twice: `Full` for the eye, and `Light`, with under a third of the triangles, for its
// shadow, for crowds and from high up. Figures outside the picture are left out.

import * as THREE from 'three';
import { loadModel } from './assets.js';
import { InstanceBatch } from './batch.js';
import { dozing, hushable } from './elf-unit-spells.js';
import { teamColors } from './palette.js';
import { hurry } from './powder.js';
import { approach, clamp01, inCombat, lerp, readiness, smooth } from './unit-kit.js';

/**
 * `stride`: tiles covered by one round of the Walk clip. `lift`: how much brighter than its texture,
 * `vivid`: how much stronger its colors.
 * `lead`: seconds before a blow or a shot in which it is made ready, `after`: seconds from then on
 * until the fighter stands as before; both together must be less than the cooldown.
 * `works`: has tools and loads, of which one at most is seen, and the clips Work, Haul and Load.
 * `mount`: someone in the saddle; Walk is a gallop that kicks up dust.
 * `muzzle`: where a gun smokes when it is fired. `sparks`: where what is in the bottle shows, while it
 * hangs there, once it is held up and as it is thrown. Both are [x, y, z] in front of someone who faces +Z.
 * `glow`: a caster, who also has the clip Cast, for a spell. What shines is on the bone `on` (the lantern, the
 * kettle, the harp), in its `color`, and as strong as `rest` while nothing happens.
 * `engine`: a machine on wheels with a crew. Its Attack is the whole time from one shot to the next.
 * `powder`: someone with a load that goes off, who never fights but has the clip Run, `dash` tiles a round, for the last
 * stretch. What comes out at the bone `tip`: a burning 'fuse', or 'spores'.
 */
const MODELS = {
  'human:peasant': { path: 'assets/models/painted/human_peasant.glb', stride: 0.61, lift: 1.4, works: true },
  'human:footman': { path: 'assets/models/painted/human_footman.glb', stride: 0.63, lift: 1.4 },
  'human:archer': { path: 'assets/models/painted/human_archer.glb', stride: 0.62, lift: 1.4, lead: 0.45, after: 0.62 },
  'human:knight': { path: 'assets/models/painted/human_knight.glb', stride: 1.7, lift: 1.25, vivid: 0.9, after: 0.5, mount: true },
  'human:champion': { path: 'assets/models/painted/human_champion.glb', stride: 0.8, lift: 1.3 },
  'human:captain': { path: 'assets/models/painted/human_captain.glb', stride: 0.79, lift: 1.4, lead: 0.4, after: 0.62, muzzle: [-0.04, 0.88, 0.86] },
  'human:caster': {
    path: 'assets/models/painted/human_caster.glb',
    stride: 0.56,
    lift: 1.25,
    lead: 0.5,
    after: 0.6,
    glow: { on: 'lamp', color: [1, 0.68, 0.22], rest: 0.7 },
  },
  'human:catapult': { path: 'assets/models/painted/human_catapult.glb', stride: 0.52, lift: 1.3, vivid: 1.05, engine: true },
  'human:barrow': { path: 'assets/models/painted/human_barrow.glb', stride: 0.56, dash: 0.93, lift: 1.3, vivid: 1.05, powder: 'fuse' },
  'orc:peasant': { path: 'assets/models/painted/orc_peon.glb', stride: 0.59, lift: 1.4, works: true },
  'orc:footman': { path: 'assets/models/painted/orc_grunt.glb', stride: 0.67, lift: 1.4 },
  'orc:archer': { path: 'assets/models/painted/orc_axe_thrower.glb', stride: 0.68, lift: 1.4, lead: 0.5, after: 0.65 },
  'orc:knight': { path: 'assets/models/painted/orc_wolf_rider.glb', stride: 1.9, lift: 1.4, after: 0.5, mount: true },
  'orc:champion': { path: 'assets/models/painted/orc_champion.glb', stride: 0.82, lift: 1.4, after: 0.5 },
  'orc:captain': {
    path: 'assets/models/painted/orc_captain.glb',
    stride: 0.56,
    lift: 1.4,
    lead: 0.55,
    after: 0.6,
    sparks: { rest: [-0.35, 0.73, 0.4], raised: [-0.3, 1.24, 0.33], thrown: [-0.36, 0.72, 0.85] },
  },
  'orc:caster': {
    path: 'assets/models/painted/orc_caster.glb',
    stride: 0.53,
    lift: 1.4,
    lead: 0.5,
    after: 0.6,
    glow: { on: 'lamp', color: [0.42, 0.95, 0.16], rest: 0.7 },
  },
  'orc:catapult': { path: 'assets/models/painted/orc_catapult.glb', stride: 0.56, lift: 1.4, engine: true },
  'orc:barrow': { path: 'assets/models/painted/orc_barrow.glb', stride: 0.585, dash: 0.975, lift: 1.4, powder: 'fuse' },
  'elf:peasant': { path: 'assets/models/painted/elf_forager.glb', stride: 0.63, lift: 1.4, works: true },
  'elf:footman': { path: 'assets/models/painted/elf_briar_guard.glb', stride: 0.71, lift: 1.2 },
  'elf:archer': { path: 'assets/models/painted/elf_longbow.glb', stride: 0.65, lift: 1.4, lead: 0.45, after: 0.62 },
  'elf:knight': { path: 'assets/models/painted/elf_stag_rider.glb', stride: 2, lift: 1.3, vivid: 1, after: 0.5, mount: true },
  'elf:caster': {
    path: 'assets/models/painted/elf_caster.glb',
    stride: 0.7,
    lift: 1.2,
    lead: 0.5,
    after: 0.6,
    glow: { on: 'harp', color: [1, 0.8, 0.45], rest: 0.3 },
  },
  'elf:catapult': { path: 'assets/models/painted/elf_catapult.glb', stride: 0.52, lift: 1.3, vivid: 1.1, engine: true },
  'elf:barrow': { path: 'assets/models/painted/elf_barrow.glb', stride: 0.56, dash: 0.93, lift: 1.3, vivid: 1.1, powder: 'spores' },
  'elf:champion': { path: 'assets/models/painted/elf_champion.glb', stride: 0.87, lift: 1.2 },
  'elf:captain': { path: 'assets/models/painted/elf_captain.glb', stride: 0.77, lift: 1.4, lead: 0.45, after: 0.62 },
};
const LEAD = 0.38;
const AFTER = 0.4;
const TOOLS = ['weapon', 'pick', 'sack', 'logs']; // the bones of a worker's axe, pick, gold and wood
const SPELL = 8; // so much mana gone at once was a spell
const CHOP = 0.55; // seconds from one stroke of the axe to the next

const CREW = /^[ab]_/; // how the bones of an engine's crew are named
const WHEELS = ['front', 'rear']; // and its axles
const LOADED = 0.9; // where in an engine's Attack the new shot lies in the bowl

const RATE = 30; // poses kept for each second of a clip
const STRUCK = 0.36; // where in the Attack clip the arm is highest: the blow is due
const LANDED = 0.55; // where it has come down
const STRIKE_TIME = 0.12; // seconds from the one to the other, once the game says so
const HIGH_UP = 34; // from this far away the light mesh will do
const CROWD = 110; // and for more painted figures than this in the picture, of all kinds together
const FILL = 0.3; // light that a figure gets on its shady side too, so that it can be told from afar
const VIVID = 1.22; // stronger colors than the texture's
const MARGIN = 1.6; // tiles around a figure that its shadow and its axe may reach

/** Bone matrices of a clip: rows of 3x4 matrices, bone after bone, pose after pose. */
function bake(mesh, scene, clip) {
  const mixer = new THREE.AnimationMixer(scene);
  const action = mixer.clipAction(clip);
  action.setLoop(THREE.LoopOnce, 1);
  action.clampWhenFinished = true;
  action.play();
  const { bones, boneInverses } = mesh.skeleton;
  const steps = Math.round(clip.duration * RATE);
  const size = bones.length * 12;
  const data = new Float32Array((steps + 1) * size);
  const m = new THREE.Matrix4();
  for (let f = 0; f <= steps; f++) {
    mixer.setTime((f / steps) * clip.duration);
    scene.updateMatrixWorld(true);
    bones.forEach((bone, j) => {
      const e = m.multiplyMatrices(bone.matrixWorld, boneInverses[j]).multiply(mesh.bindMatrix).elements;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) data[f * size + j * 12 + r * 4 + c] = e[c * 4 + r];
    });
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(scene);
  return { data, steps, seconds: clip.duration };
}

function geometryOf(mesh) {
  const from = mesh.geometry;
  const geo = new THREE.BufferGeometry();
  geo.setIndex(from.index);
  for (const [name, own] of [['position', 'position'], ['normal', 'normal'], ['uv', 'uv'], ['skinIndex', 'aBones'], ['skinWeight', 'aWeights']]) geo.setAttribute(own, from.attributes[name]);
  return geo;
}

/** Where a bone turns, in the space of the mesh. */
const jointOf = (mesh, bone) => new THREE.Vector3().setFromMatrixPosition(view.copy(mesh.bindMatrix).premultiply(mesh.skeleton.boneInverses[bone]).invert());

/** What shines: the number of its bone and the middle of its points, in the space of the mesh. */
function lampOf(mesh, name) {
  const bone = mesh.skeleton.bones.findIndex((b) => b.name === name);
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  const box = new THREE.Box3();
  for (let i = 0; i < position.count; i++) {
    if (skinIndex.getX(i) === bone && skinWeight.getX(i) > 0.5) box.expandByPoint(new THREE.Vector3().fromBufferAttribute(position, i));
  }
  if (bone < 0 || box.isEmpty()) throw new Error('its light is missing');
  return { bone, at: box.getCenter(new THREE.Vector3()) };
}

/** A copy of the texture with everything red, which is the cloth, in a team's color. */
function dyed(image, color, vivid) {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  const picture = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = picture.data;
  const hex = new THREE.Color(color).getHex(THREE.SRGBColorSpace);
  const team = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
  for (let i = 0; i < d.length; i += 4) {
    const red = d[i];
    const much = red < 24 ? 0 : clamp01((red - 1.9 * Math.max(d[i + 1], d[i + 2])) / (red * 0.25 + 1));
    const gray = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
    for (let c = 0; c < 3; c++) d[i + c] = gray + (d[i + c] - gray) * vivid;
    if (!much) continue;
    const light = Math.min(1.25, red / 180);
    for (let c = 0; c < 3; c++) d[i + c] = lerp(d[i + c], Math.min(255, team[c] * light + Math.max(0, light - 1) * 90), much);
  }
  ctx.putImageData(picture, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.flipY = false;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

class PaintedModel {
  constructor(gltf, spec) {
    Object.assign(this, spec);
    const { scene } = gltf;
    const full = scene.getObjectByName('Full');
    const light = scene.getObjectByName('Light');
    this.bones = full.skeleton.bones.length;
    const names = full.skeleton.bones.map((b) => b.name);
    const joints = (list) => list.map((bone) => ({ bone, at: jointOf(full, bone) }));
    this.heads = joints(names.flatMap((name, i) => (name.replace(CREW, '') === 'head' ? [i] : [])));
    this.tools = spec.works ? TOOLS.map((name) => names.indexOf(name)) : [];
    if (this.tools.includes(-1)) throw new Error('a tool or a load is missing');
    if (spec.glow) this.lamp = lampOf(full, spec.glow.on);
    if (spec.engine) {
      // The bones of the machine come first, then those of its crew.
      this.machine = names.findIndex((name) => CREW.test(name));
      this.shot = names.indexOf('shot');
      this.wheels = WHEELS.map((name) => names.indexOf(name));
      if ([this.machine, this.shot, ...this.wheels].includes(-1) || names.slice(this.machine).some((name) => !CREW.test(name))) throw new Error('its bones are not those of an engine');
      this.wheels = joints(this.wheels);
    }
    if (spec.powder) {
      const [wheel, tip] = ['wheel', 'tip'].map((name) => names.indexOf(name));
      if (wheel < 0 || tip < 0 || !gltf.animations.some((c) => c.name === 'Run')) throw new Error('its wheel, its tip or its clip Run is missing');
      this.wheels = joints([wheel]);
      [this.lamp] = joints([tip]);
    }
    // Both meshes are on one skeleton, and their bones have to come in the same order.
    if (light.skeleton.bones.some((b, i) => b !== full.skeleton.bones[i])) throw new Error('its two meshes differ in their bones');
    this.full = geometryOf(full);
    this.light = geometryOf(light);
    this.clips = Object.fromEntries(gltf.animations.map((c) => [c.name, bake(full, scene, c)]));
    this.image = full.material.map.image;
    this.maps = new Map();
    this.lying = null;
  }

  map(owner) {
    const { main } = teamColors(owner);
    if (!this.maps.has(main)) this.maps.set(main, dyed(this.image, main, this.vivid ?? VIVID));
    return this.maps.get(main);
  }

  /** Adds `share` of the pose at `at` (0 to 1) of a clip to the bones that start at `o`: to all, or to those from `first` up to `end`. */
  add(out, o, name, at, share, first = 0, end = this.bones) {
    if (share < 0.001) return;
    const { data, steps } = this.clips[name];
    const f = clamp01(at) * steps;
    const from = Math.min(steps - 1, Math.floor(f));
    const size = this.bones * 12;
    const b = (f - from) * share;
    const a = share - b;
    for (let i = first * 12, p = from * size, q = p + size; i < end * 12; i++) out[o + i] += data[p + i] * a + data[q + i] * b;
  }

  /** Turns bones forward by `angle` about their joints, whatever the pose: heads that nod, wheels that roll. */
  tilt(out, o, joints, angle) {
    for (const { bone, at } of joints) this.tiltOne(out, o + bone * 12, at, angle);
  }

  tiltOne(out, h, { x, y, z }, angle) {
    const [py, pz] = [4, 8].map((r) => out[h + r] * x + out[h + r + 1] * y + out[h + r + 2] * z + out[h + r + 3]);
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    for (let i = 0; i < 4; i++) {
      const up = out[h + 4 + i] - (i === 3 ? py : 0);
      const on = out[h + 8 + i] - (i === 3 ? pz : 0);
      out[h + 4 + i] = c * up - s * on + (i === 3 ? py : 0);
      out[h + 8 + i] = s * up + c * on + (i === 3 ? pz : 0);
    }
  }

  /** Leaves only one tool or load in view, or none. */
  show(out, o, seen) {
    this.tools.forEach((bone, i) => {
      if (TOOLS[i] !== seen) out.fill(0, o + bone * 12, o + bone * 12 + 12);
    });
  }

  /** The light mesh as it stands idle, for bodies on the ground. */
  still() {
    if (this.lying) return this.lying;
    const rows = new Float32Array(this.bones * 12);
    this.add(rows, 0, 'Idle', 0, 1);
    this.show(rows, 0, 'pick');
    const geo = this.light.clone();
    const { position, normal, aBones, aWeights } = this.light.attributes;
    const place = new Float32Array(position.count * 3);
    const facing = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      for (let k = 0; k < 4; k++) {
        const w = aWeights.getComponent(i, k);
        if (!w) continue;
        const o = aBones.getComponent(i, k) * 12;
        for (let r = 0; r < 3; r++) {
          const [x, y, z, t] = rows.subarray(o + r * 4, o + r * 4 + 4);
          place[i * 3 + r] += w * (x * position.getX(i) + y * position.getY(i) + z * position.getZ(i) + t);
          facing[i * 3 + r] += w * (x * normal.getX(i) + y * normal.getY(i) + z * normal.getZ(i));
        }
      }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(place, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(facing, 3));
    geo.deleteAttribute('aBones');
    geo.deleteAttribute('aWeights');
    this.lying = geo;
    return geo;
  }
}

let loading = null;

/** Loads every painted figure, once for all views; resolves to { 'faction:type': PaintedModel }. */
export function loadPainted(base = '') {
  loading ??= Promise.all(
    Object.entries(MODELS).map(async ([key, spec]) => {
      try {
        return [key, new PaintedModel(await loadModel(spec.path, base), spec)];
      } catch (err) {
        console.warn(`Could not load ${spec.path}; using the figure built in code.`, err);
        return null;
      }
    }),
  ).then((list) => Object.fromEntries(list.filter(Boolean)));
  return loading;
}

// ---- drawing --------------------------------------------------------------------------

const DECL = /* glsl */ `
attribute vec4 aBones;
attribute vec4 aWeights;
uniform highp sampler2D uBones;
vec4 boneRow( int row ) {
  ivec4 at = ivec4( aBones + 0.5 ) * 3 + row;
  return texelFetch( uBones, ivec2( at.x, gl_InstanceID ), 0 ) * aWeights.x
    + texelFetch( uBones, ivec2( at.y, gl_InstanceID ), 0 ) * aWeights.y
    + texelFetch( uBones, ivec2( at.z, gl_InstanceID ), 0 ) * aWeights.z
    + texelFetch( uBones, ivec2( at.w, gl_InstanceID ), 0 ) * aWeights.w;
}`;
const ROWS = 'vec4 rowX = boneRow( 0 ), rowY = boneRow( 1 ), rowZ = boneRow( 2 );';
const MOVE = /* glsl */ `
{
  vec4 at = vec4( transformed, 1.0 );
  transformed = vec3( dot( rowX, at ), dot( rowY, at ), dot( rowZ, at ) );
}`;
const TURN = 'objectNormal = vec3( dot( rowX.xyz, objectNormal ), dot( rowY.xyz, objectNormal ), dot( rowZ.xyz, objectNormal ) );';

/** The fill light. */
function lit(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${FILL.toFixed(2)};`);
}

function inject(shader, uniforms, normals) {
  shader.uniforms.uBones = uniforms.uBones;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${DECL}`)
    .replace('#include <begin_vertex>', `${normals ? '' : ROWS}\n#include <begin_vertex>\n${MOVE}`);
  if (normals) shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', `${ROWS}\n#include <beginnormal_vertex>\n${TURN}`);
}

const frustum = new THREE.Frustum();
const sphere = new THREE.Sphere(new THREE.Vector3(), MARGIN);
const view = new THREE.Matrix4();

export class PaintedBatch extends InstanceBatch {
  /** `rig` is the one of the figure built in code: how fast it turns, how tall it is. */
  constructor(layer, rig, model, owner) {
    super(layer, model.bones);
    this.rig = rig;
    this.model = model;
    this.used = 0;
    const { fog } = layer.ctx;
    const paint = (key, more) => {
      const material = fog.patch(new THREE.MeshStandardMaterial({ map: model.map(owner), color: new THREE.Color().setScalar(model.lift), roughness: 0.74, metalness: 0.05 }), { key });
      const fogCompile = material.onBeforeCompile;
      material.onBeforeCompile = (shader, renderer) => {
        fogCompile.call(material, shader, renderer);
        lit(shader);
        more?.(shader);
      };
      return material;
    };
    this.material = paint('units-painted', (shader) => {
      inject(shader, this.uniforms, true);
      hushable(shader);
    });
    this.stillMaterial = paint('units-painted-still');
    this.depth = new THREE.MeshDepthMaterial();
    this.depth.onBeforeCompile = (shader) => inject(shader, this.uniforms, false);
    this.depth.customProgramCacheKey = () => 'units-painted-depth';
    this.ensure(16);
  }

  parts() {
    const part = { material: this.material, depth: this.depth };
    return [{ ...part, geometry: this.model.full, shadow: true }, { ...part, geometry: this.model.light, shadow: true }];
  }

  ensure(n) {
    const before = this.capacity;
    super.ensure(n);
    if (this.capacity === before) return;
    const [full, light] = this.meshes;
    full.castShadow = false; // the light one does it for both
    // Drawn for its shadow alone while the full one is there for the eye.
    light.onBeforeRender = () => {
      if (full.visible) light.count = 0;
    };
    light.onAfterRender = () => {
      light.count = this.used;
    };
  }

  /** Before a frame's figures: what the camera sees. */
  begin() {
    this.used = 0;
    const { camera } = this.layer.ctx.rig;
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  }

  /** A row for a figure at (x, y, z), or -1 for one outside the picture. */
  place(x, y, z) {
    sphere.center.set(x, y + 0.5, z);
    return frustum.intersectsSphere(sphere) ? this.used++ : -1;
  }

  /** Keeps up with what a unit does, seen or not. */
  follow(u, st, dt) {
    const { after = AFTER, works, mount, stride, muzzle, sparks, glow, clips, engine, powder } = this.model;
    if (powder) this.hasten(u, st, dt);
    // The crew winds the arm down after a shot, even if there is nothing left to aim at.
    st.guard = approach(st.guard, inCombat(u) || (engine && u.cooldown > 0) ? 1 : 0, dt * 7);
    st.nod = dozing(u, st, dt);
    if (st.fired) st.swing = 0;
    else if (st.swing !== undefined) st.swing += dt;
    if (st.swing > STRIKE_TIME + after) st.swing = undefined;
    if (mount) {
      const beat = st.walk > 0.5 ? Math.floor((u.walkAnim / stride + st.seed) * 2) : -1; // the hind legs, then the front ones
      if (st.beat >= 0 && beat > st.beat) this.layer.dust(st, beat & 1 ? 0.085 : -0.085);
      st.beat = beat;
    }
    if (muzzle && st.fired) this.layer.gunSmoke(st, ...muzzle, 0, 0.62);
    if (sparks) this.sparkle(u, st, dt);
    if (glow) {
      if (u.mana < (st.mana ?? u.mana) - SPELL) st.cast = 0;
      else if (st.cast !== undefined) st.cast += dt;
      if (st.cast > clips.Cast.seconds) st.cast = undefined;
      st.mana = u.mana;
    }
    if (!works) return;
    const chopping = u.isHammering && !u.isAsleep;
    st.chop = approach(st.chop, chopping ? 1 : 0, dt * 8);
    st.load = approach(st.load ?? 0, u.carry ? 1 : 0, dt * 8);
    const beat = chopping ? Math.floor(u.workAnim / CHOP) : -1;
    if (st.beat >= 0 && beat > st.beat) this.layer.chips(st);
    st.beat = beat;
  }

  /** Someone with a load that goes off makes up their mind to run, in step with the ground either way. */
  hasten(u, st, dt) {
    const { stride, dash } = this.model;
    const rush = hurry(u, st, dt);
    st.round = (st.round ?? st.seed) + (u.walkAnim - (st.way ?? u.walkAnim)) / lerp(stride, dash, rush);
    st.way = u.walkAnim;
    if (rush * st.walk > 0.5 && Math.random() < dt * 9) this.layer.dust(st, (Math.random() - 0.5) * 0.2);
  }

  /** Lightning in a bottle: now and then at rest, more while it is held up, and a burst when it is thrown. */
  sparkle(u, st, dt) {
    const { rest, raised, thrown } = this.model.sparks;
    const ready = st.guard * readiness(u, this.model.lead);
    if (st.fired) for (let i = 0; i < 7; i++) this.layer.motes(st, ...thrown, 0.55, 0.88, 1);
    else if (dt > 0 && Math.random() < ready * 0.5) this.layer.motes(st, ...raised, 0.35, 0.8, 1);
    else if (dt > 0 && st.guard < 0.5 && Math.random() < dt * 2.2) this.layer.motes(st, ...rest, 0.3, 0.75, 1);
  }

  /** The tool or the load a worker is seen with. */
  toolOf(u) {
    if (u.carry) return u.carry.type === 'gold' ? 'sack' : 'logs';
    const job = u.order?.type === 'harvest' ? u.order : u.lastHarvest;
    return job?.res === 'wood' ? 'weapon' : 'pick';
  }

  /** Bones of an engine: the machine goes by the time since its last shot, its crew pushes, winds or waits. */
  operate(o, u, st, clock) {
    const { model, boneData: out } = this;
    const { machine, wheels, clips, stride } = model;
    const at = 1 - clamp01(u.cooldown / u.def.cooldown);
    model.add(out, o, 'Attack', at, 1, 0, machine);
    const roll = u.walkAnim / wheels[0].at.y; // they stand on the ground
    model.tilt(out, o, wheels, roll % (Math.PI * 2));
    const jolt = 0.006 * Math.abs(Math.sin(roll * 1.7 + st.seed * 9)) * st.walk;
    for (let b = 0; b < machine; b++) if (!wheels.some((w) => w.bone === b)) out[o + b * 12 + 7] += jolt;
    const busy = smooth(st.guard) * (1 - st.walk);
    // Without hands to lift it, the next shot is not there before it lies in the bowl.
    if (at < LOADED && busy < 0.95 && at > 0.1) out.fill(0, o + model.shot * 12, o + model.shot * 12 + 12);
    model.add(out, o, 'Attack', at, busy, machine);
    model.add(out, o, 'Walk', (u.walkAnim / stride + st.seed) % 1, st.walk, machine);
    model.add(out, o, 'Idle', (clock / clips.Idle.seconds + st.seed) % 1, 1 - busy - st.walk, machine);
  }

  /** Bones of someone who pushes a load that goes off, and of the load. */
  push(o, u, st, clock) {
    const { model, boneData: out } = this;
    const { wheels, clips } = model;
    const rush = smooth(st.rush);
    model.add(out, o, 'Walk', st.round % 1, st.walk * (1 - rush));
    model.add(out, o, 'Run', st.round % 1, st.walk * rush);
    model.add(out, o, 'Idle', (clock / clips.Idle.seconds + st.seed) % 1, 1 - st.walk);
    model.tilt(out, o, wheels, (u.walkAnim / wheels[0].at.y) % (Math.PI * 2));
  }

  /** Writes a figure's bones. */
  pose(i, u, st, clock) {
    const { model, boneData: out } = this;
    const o = i * this.bones * 12;
    out.fill(0, o, o + this.bones * 12);
    if (model.engine) this.operate(o, u, st, clock);
    else if (model.powder) this.push(o, u, st, clock);
    else this.act(o, u, st, clock);
    if (st.nod) model.tilt(out, o, model.heads, (0.6 + 0.05 * Math.sin(clock * 1.15 + st.seed * 6)) * st.nod);
  }

  /** Bones of a figure that walks, fights and works. */
  act(o, u, st, clock) {
    const { model, boneData: out } = this;
    const { clips, lead = LEAD, after = AFTER } = model;
    // The arms go up for a spell, whatever they were doing.
    const spell = st.cast === undefined ? 0 : smooth(Math.min(1, st.cast / 0.12, (clips.Cast.seconds - st.cast) / 0.25));
    if (spell) model.add(out, o, 'Cast', st.cast / clips.Cast.seconds, spell);
    // A blow that has begun is finished, even if the fighter turns to go.
    const fight = Math.max(smooth(st.guard), st.swing === undefined ? 0 : 1 - st.walk) * (1 - spell);
    let at = STRUCK * readiness(u, lead);
    if (st.swing !== undefined) at = st.swing < STRIKE_TIME ? lerp(STRUCK, LANDED, st.swing / STRIKE_TIME) : lerp(LANDED, 1, (st.swing - STRIKE_TIME) / after);
    model.add(out, o, 'Attack', at, fight);
    const chop = model.works ? smooth(st.chop) * (1 - fight) : 0;
    if (chop) model.add(out, o, 'Work', (u.workAnim / CHOP) % 1, chop);
    const rest = (1 - fight - spell) * (1 - chop);
    const load = model.works ? smooth(st.load) : 0;
    const round = (u.walkAnim / model.stride + st.seed) % 1;
    const breath = (clock / clips.Idle.seconds + st.seed) % 1;
    model.add(out, o, 'Walk', round, st.walk * rest * (1 - load));
    model.add(out, o, 'Idle', breath, (1 - st.walk) * rest * (1 - load));
    if (load) {
      model.add(out, o, 'Haul', round, st.walk * rest * load);
      model.add(out, o, 'Load', breath, (1 - st.walk) * rest * load);
    }
    if (model.works) model.show(out, o, this.toolOf(u));
    if (model.glow) {
      const charge = smooth(st.guard) * readiness(u, 0.6);
      const shot = smooth(clamp01((u.attackAnim || 0) / 0.3));
      st.glow = model.glow.rest + (charge * 0.5 + shot * 0.5) * (1 - spell) + spell * 0.7;
    }
  }

  /** The light that a caster carries, or what burns or blows out of a load, wherever the pose has put it. */
  shine(i, st, dt) {
    const { glow, powder, lamp } = this.model;
    if (!lamp) return;
    const o = (i * this.bones + lamp.bone) * 12;
    const { x, y, z } = lamp.at;
    const [mx, my, mz] = [0, 4, 8].map((r) => this.boneData[o + r] * x + this.boneData[o + r + 1] * y + this.boneData[o + r + 2] * z + this.boneData[o + r + 3]);
    if (glow) this.layer.halo(st, mx, my, mz, glow.color, dt);
    else if (powder === 'fuse') this.layer.fizz(st, mx, my, mz, dt, true);
    else if (Math.random() < dt * lerp(0.35, 5, st.rush)) this.layer.spores(st, mx, my, mz);
  }

  commit() {
    super.commit(this.used);
    const [full, light] = this.meshes;
    // Not back and forth at the edge.
    const ease = this.far ? 0.9 : 1;
    this.far = this.layer.ctx.away() > HIGH_UP * ease || this.layer.crowd > CROWD * ease;
    full.visible = this.used > 0 && !this.far;
    light.visible = this.used > 0;
  }

  /** One that doesn't move, for a body on the ground. Shares what it is made of: do not dispose it. */
  still() {
    const mesh = new THREE.Mesh(this.model.still(), this.stillMaterial);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  dispose() {
    super.dispose();
    this.material.dispose();
    this.stillMaterial.dispose();
    this.depth.dispose();
  }
}
