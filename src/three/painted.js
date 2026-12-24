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
import { teamColors } from './palette.js';
import { approach, clamp01, inCombat, lerp, readiness, smooth } from './unit-kit.js';

/** `stride`: tiles covered by one round of the Walk clip. `lift`: how much brighter than its texture. */
const MODELS = {
  'orc:footman': { path: 'assets/models/painted/orc_grunt.glb', stride: 0.67, lift: 1.4 },
  'human:footman': { path: 'assets/models/painted/human_footman.glb', stride: 0.63, lift: 1.4 },
};

const RATE = 30; // poses kept for each second of a clip
const STRUCK = 0.36; // where in the Attack clip the arm is highest: the blow is due
const LANDED = 0.55; // where it has come down
const STRIKE_TIME = 0.12; // seconds from the one to the other, once the game says so
const RECOVER_TIME = 0.4;
const HIGH_UP = 34; // from this far away the light mesh will do
const CROWD = 110; // and for more figures than this in the picture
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

/** A copy of the texture with everything red, which is the cloth, in a team's color. */
function dyed(image, color) {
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
    for (let c = 0; c < 3; c++) d[i + c] = gray + (d[i + c] - gray) * VIVID;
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
    if (!this.maps.has(main)) this.maps.set(main, dyed(this.image, main));
    return this.maps.get(main);
  }

  /** Adds `share` of the pose at `at` (0 to 1) of a clip to the bones that start at `o`. */
  add(out, o, name, at, share) {
    if (share < 0.001) return;
    const { data, steps } = this.clips[name];
    const f = clamp01(at) * steps;
    const from = Math.min(steps - 1, Math.floor(f));
    const size = this.bones * 12;
    const b = (f - from) * share;
    const a = share - b;
    for (let i = 0, p = from * size, q = p + size; i < size; i++) out[o + i] += data[p + i] * a + data[q + i] * b;
  }

  /** The light mesh as it stands idle, for bodies on the ground. */
  still() {
    if (this.lying) return this.lying;
    const rows = new Float32Array(this.bones * 12);
    this.add(rows, 0, 'Idle', 0, 1);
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
    this.material = paint('units-painted', (shader) => inject(shader, this.uniforms, true));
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
    st.guard = approach(st.guard, inCombat(u) ? 1 : 0, dt * 7);
    if (st.fired) st.swing = 0;
    else if (st.swing !== undefined) st.swing += dt;
    if (st.swing > STRIKE_TIME + RECOVER_TIME) st.swing = undefined;
  }

  /** Writes a figure's bones. */
  pose(i, u, st, clock) {
    const { model } = this;
    const o = i * this.bones * 12;
    this.boneData.fill(0, o, o + this.bones * 12);
    // A blow that has begun is finished, even if the fighter turns to go.
    const fight = Math.max(smooth(st.guard), st.swing === undefined ? 0 : 1 - st.walk);
    let at = STRUCK * readiness(u, 0.38);
    if (st.swing !== undefined) at = st.swing < STRIKE_TIME ? lerp(STRUCK, LANDED, st.swing / STRIKE_TIME) : lerp(LANDED, 1, (st.swing - STRIKE_TIME) / RECOVER_TIME);
    const idle = (clock / model.clips.Idle.seconds + st.seed) % 1;
    model.add(this.boneData, o, 'Attack', at, fight);
    model.add(this.boneData, o, 'Walk', (u.walkAnim / model.stride + st.seed) % 1, st.walk * (1 - fight));
    model.add(this.boneData, o, 'Idle', idle, (1 - st.walk) * (1 - fight));
  }

  commit() {
    super.commit(this.used);
    const [full, light] = this.meshes;
    // Not back and forth at the edge.
    const ease = this.far ? 0.9 : 1;
    this.far = this.layer.ctx.away() > HIGH_UP * ease || this.used > CROWD * ease;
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
