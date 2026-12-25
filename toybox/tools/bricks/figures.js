// Toy soldiers modelled and animated in Blender (tools/blender/figures.py)
// and loaded as glTF. Each figure is one skinned mesh with vertex colours;
// parts painted pure magenta take the owner's team colour. Clips: Idle, Walk,
// Attack, and Work for the workers' chopping.

import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { loadModel } from '../../../src/three/assets.js';
import { teamColors } from '../../../src/three/palette.js';
import { approach } from '../../../src/three/unit-kit.js';

const MODELS = {
  'human:peasant': 'assets/models/human_peasant.glb',
  'human:footman': 'assets/models/human_footman.glb',
  'human:archer': 'assets/models/human_archer.glb',
  'human:knight': 'assets/models/human_knight.glb',
  'orc:peasant': 'assets/models/orc_peon.glb',
  'orc:footman': 'assets/models/orc_grunt.glb',
  'orc:archer': 'assets/models/orc_axethrower.glb',
  'orc:knight': 'assets/models/orc_wolfrider.glb',
};

// Tiles covered by one cycle of the Walk clip.
const STRIDE = { knight: 1.6 };
const STRIDE_ON_FOOT = 0.9;
const SWING_TIME = 0.42; // seconds an Attack clip is squeezed into
const CHOP_CYCLE = 0.55; // seconds per axe blow; the game plays its sound at the end of each
const CHOP_IMPACT = 0.86; // where in the Work clip the blow lands
const _nod = new THREE.Quaternion();
const _side = new THREE.Vector3(1, 0, 0);

export const factionOf = (game, owner) => game.players[owner]?.faction ?? 'human';

class FigureAsset {
  constructor(gltf) {
    this.scene = gltf.scene;
    this.clips = Object.fromEntries(gltf.animations.map((c) => [c.name, c]));
    this.mesh = null;
    this.scene.traverse((o) => {
      if (o.isSkinnedMesh && !this.mesh) this.mesh = o;
    });
    this.teamGeos = new Map();
  }

  // The base geometry with magenta replaced by a team colour (cached per team).
  teamGeometry(owner) {
    if (this.teamGeos.has(owner)) return this.teamGeos.get(owner);
    const geo = this.mesh.geometry.clone();
    const col = geo.attributes.color;
    const team = new THREE.Color(teamColors(owner).main);
    if (col) {
      const out = new Float32Array(col.count * 3);
      for (let i = 0; i < col.count; i++) {
        const r = col.getX(i);
        const g = col.getY(i);
        const b = col.getZ(i);
        const marker = r > 0.85 && b > 0.85 && g < 0.15;
        out[i * 3] = marker ? team.r : r;
        out[i * 3 + 1] = marker ? team.g : g;
        out[i * 3 + 2] = marker ? team.b : b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(out, 3));
    }
    this.teamGeos.set(owner, geo);
    return geo;
  }

  dispose() {
    for (const g of this.teamGeos.values()) g.dispose();
  }
}

/** Loads every Blender figure; resolves to { 'faction:unitType': FigureAsset }. */
export async function loadFigures(base = '') {
  const list = await Promise.all(
    Object.entries(MODELS).map(async ([type, path]) => {
      try {
        return [type, new FigureAsset(await loadModel(path, base))];
      } catch (err) {
        console.warn(`Could not load ${path}; using the built-in figure.`, err);
        return null;
      }
    }),
  );
  return Object.fromEntries(list.filter(Boolean));
}

/** One animated instance of a figure in the world. */
export class GltfFigure {
  /** `carryGeo(kind)` gives the geometry of a carried load ('gold' or 'wood'). */
  constructor(asset, key, u, material, carryGeo) {
    this.asset = asset;
    this.material = material;
    this.carryGeo = carryGeo;
    this.carryKind = null;
    this.type = u.type;
    this.key = key;
    this.root = new THREE.Group();
    const model = cloneSkinned(asset.scene);
    model.traverse((o) => {
      if (o.isSkinnedMesh) {
        o.geometry = asset.teamGeometry(u.owner);
        o.material = material;
        o.castShadow = true;
        o.receiveShadow = true;
        // Skinned bounds are stale once animated; the layer handles visibility.
        o.frustumCulled = false;
      }
    });
    this.root.add(model);
    this.carry = model.getObjectByName('carry') || null;
    this.head = model.getObjectByName('head') || null;
    this.upright = this.head?.quaternion.clone();
    this.nap = 0; // 0 awake, 1 fast asleep
    this.stride = STRIDE[u.type] || STRIDE_ON_FOOT;
    this.mixer = new THREE.AnimationMixer(model);
    this.actions = {};
    for (const [name, clip] of Object.entries(asset.clips)) this.actions[name] = this.mixer.clipAction(clip);
    const attack = this.actions.Attack;
    if (attack) {
      attack.setLoop(THREE.LoopOnce, 1);
      attack.clampWhenFinished = false;
    }
    this.current = null;
    this.lastAttackAnim = 0;
    this.yaw = Math.atan2(u.dirX || 0, u.dirY || 1);
    // Start each figure at a different point so crowds don't move in lockstep.
    this.play('Idle', 0);
    if (this.current) this.current.time = (u.id * 0.37) % 2;
  }

  play(name, fade = 0.15) {
    const next = this.actions[name];
    if (!next || next === this.current) return;
    next.reset();
    next.enabled = true;
    next.setEffectiveWeight(1);
    next.play();
    if (this.current && fade > 0) next.crossFadeFrom(this.current, fade, false);
    else if (this.current) this.current.stop();
    this.current = next;
  }

  setCarry(kind) {
    if (kind === this.carryKind || !this.carry) return;
    this.carryKind = kind;
    this.carry.clear();
    if (!kind) return;
    const load = new THREE.Mesh(this.carryGeo(kind), this.material);
    load.castShadow = true;
    // The bone sits on the surface of the back; the load hangs behind it.
    load.position.set(0, -0.06, kind === 'gold' ? -0.12 : -0.08);
    this.carry.add(load);
  }

  update(u, dt) {
    this.setCarry(u.carry ? u.carry.type : null);
    // A new swing starts whenever the game resets attackAnim upward.
    const swinging = u.attackAnim > 0;
    if (swinging && u.attackAnim > this.lastAttackAnim + 0.01) {
      const a = this.actions.Attack;
      if (a) {
        if (this.current === a) a.reset();
        this.play('Attack', 0.06);
        a.timeScale = a.getClip().duration / SWING_TIME;
      }
    }
    this.lastAttackAnim = u.attackAnim;
    const attacking = this.current === this.actions.Attack && this.current.isRunning();
    if (!attacking) {
      if (u.moving) {
        this.play('Walk');
        // Match the stride to the unit's speed.
        const walk = this.actions.Walk;
        if (walk) walk.timeScale = (u.def.speed / this.stride) * walk.getClip().duration;
      } else if (this.actions.Work && u.isHammering) {
        this.play('Work', 0.1);
        // Follow the game's own clock so the axe lands on the chop sound.
        const work = this.actions.Work;
        const length = work.getClip().duration;
        work.timeScale = 0;
        work.time = (((u.workAnim / CHOP_CYCLE + CHOP_IMPACT) % 1) * length) || 0;
      } else {
        this.play('Idle', 0.25);
      }
    }
    this.mixer.update(dt);
    // The clips know nothing of sleep: the chin sinks on top of whatever they do.
    const nap = approach(this.nap, u.buff?.kind === 'sleep' ? 1 : 0, dt * 1.6);
    if (this.head && (nap > 0 || this.nap > 0)) this.head.quaternion.copy(this.upright).multiply(_nod.setFromAxisAngle(_side, nap * 0.6));
    this.nap = nap;
  }

  dispose() {
    this.mixer.stopAllAction();
    this.root.removeFromParent();
    // Every figure has bones of its own, kept in a small texture.
    this.root.traverse((o) => o.isSkinnedMesh && o.skeleton.dispose());
  }
}
