// Units for the brick style. Foot soldiers and riders come from Blender
// (figures.js); the block figures built here are the stand-ins while those
// load, or if they can't. Arms and legs swing stiffly on their hinges. Ships,
// boats that dive, flyers, siege engines, powder kegs, heroes and spellcasters
// are built in code, each in its own file, and so is the rubber duck that anybody can be turned into.
// Models face +Z and stand on y = 0; one Group per unit with hinged parts.

import * as THREE from 'three';
import { TILE } from '../../../src/config.js';
import { teamColors } from '../../../src/three/palette.js';
import { BRICK_COLORS, cyl, merge, part, plastic, rbox, roundBrick, sphere, torus } from './kit.js';
import { GltfFigure, factionOf, loadFigures } from './figures.js';
import { Bits } from './bits.js';
import { SHIPS, ShipFigure, shipModel } from './ships.js';
import { FlyerFigure, flyerModel } from './flyers.js';
import { ScoutFigure, scoutModel } from './scouts.js';
import { SiegeFigure, siegeModel } from './siege.js';
import { PowderFigure, powderModel } from './powder.js';
import { DiverFigure, deepPlastic, diverModel } from './divers.js';
import { HeroFigure, heroModel, isHero } from './heroes.js';
import { MagicFigure, isMagic, magicModel } from './magic.js';
import { ELF_RINGS, snore, veil } from './elf-spells.js';
import { ELF_FIGURES, elfLook } from './elf-unit-list.js';
import { DuckFigure } from './duck.js';
import { thin } from './thin.js';
import { blobPlate, bubbleDome } from './spells.js';

const MM = 0.025; // world units per millimetre at this scale
const SKIN = BRICK_COLORS.yellow;
const HIP_Y = 12.8 * MM;
const SHOULDER_Y = 27 * MM;

// The tapered torso block.
function torsoGeo(color) {
  const g = new THREE.BoxGeometry(15.6 * MM, 12.8 * MM, 8 * MM);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0) pos.setX(i, pos.getX(i) * (12 / 15.6));
  g.computeVertexNormals();
  return part(g, color, { y: HIP_Y + 3.2 * MM + 6.4 * MM });
}

function faceGeo() {
  const z = 4.6 * MM + 0.004;
  const y = SHOULDER_Y + 1.5 * MM + 5.5 * MM;
  return merge([
    sphere(0.011, BRICK_COLORS.black, { x: -0.04, y: y + 0.02, z, sz: 0.5 }, 8, 6),
    sphere(0.011, BRICK_COLORS.black, { x: 0.04, y: y + 0.02, z, sz: 0.5 }, 8, 6),
    torus(0.036, 0.007, BRICK_COLORS.black, { y: y + 0.006, z: z - 0.004, rz: Math.PI * 1.1 }, Math.PI * 0.8),
  ]);
}

function headGeo(withStud = true) {
  const y0 = SHOULDER_Y + 1.5 * MM;
  const parts = [
    cyl(2.5 * MM, 2.5 * MM, 1.5 * MM, 10, SKIN, { y: SHOULDER_Y + 0.75 * MM }),
    cyl(4.8 * MM, 4.8 * MM, 8.6 * MM, 20, SKIN, { y: y0 + 4.3 * MM }),
    faceGeo(),
  ];
  if (withStud) parts.push(cyl(3 * MM, 3 * MM, 1.7 * MM, 14, SKIN, { y: y0 + 8.6 * MM + 0.85 * MM }));
  return merge(parts);
}

function legGeo(color, side) {
  const x = side * 3.9 * MM;
  return merge([
    rbox(7.6 * MM, 11.2 * MM, 7.4 * MM, color, { x, y: -HIP_Y + 1.6 * MM + 5.6 * MM, z: 0 }, 0.008),
    rbox(7.6 * MM, 1.6 * MM, 9.2 * MM, color, { x, y: -HIP_Y + 0.8 * MM, z: 0.9 * MM }, 0.005),
  ]);
}

// Arm hangs from a shoulder hinge at the origin, bent slightly forward,
// with the C-shaped hand at the end.
function armGeo(color, side) {
  return merge([
    cyl(2.4 * MM, 2.6 * MM, 10 * MM, 10, color, { x: side * 0.6 * MM, y: -5 * MM, z: 0.8 * MM, rx: 0.25 }),
    cyl(1.9 * MM, 1.9 * MM, 3 * MM, 10, SKIN, { x: side * 0.6 * MM, y: -11 * MM, z: 3.4 * MM, rx: 1.2 }),
    torus(2.2 * MM, 1 * MM, SKIN, { x: side * 0.6 * MM, y: -12.4 * MM, z: 5.2 * MM, rx: Math.PI / 2, rz: side * 0.6 }, Math.PI * 1.6),
  ]);
}

// Where a hand's grip sits, relative to the shoulder hinge.
const HAND = new THREE.Vector3(0, -12.4 * MM, 5.4 * MM);

function swordGeo() {
  return merge([
    rbox(0.034, 0.36, 0.012, BRICK_COLORS.steel, { y: 0.2 }, 0.004),
    rbox(0.11, 0.02, 0.03, BRICK_COLORS.yellow, { y: 0.02 }, 0.004),
    cyl(0.014, 0.014, 0.07, 8, BRICK_COLORS.reddishBrown, { y: -0.03 }),
  ]);
}

function shieldGeo(tc) {
  return merge([
    rbox(0.26, 0.3, 0.025, tc.main, {}, 0.01),
    rbox(0.21, 0.04, 0.03, tc.light, { y: 0.03 }, 0.004),
    rbox(0.04, 0.2, 0.03, tc.light, { y: 0.01 }, 0.004),
    cyl(0.024, 0.024, 0.03, 10, BRICK_COLORS.yellow, { rx: Math.PI / 2, z: 0.016, y: 0.03 }),
  ]);
}

function helmetGeo(tc) {
  const y = SHOULDER_Y + 1.5 * MM;
  return merge([
    cyl(5.4 * MM, 5.4 * MM, 5 * MM, 20, BRICK_COLORS.lightGrey, { y: y + 7.6 * MM }),
    sphere(5.4 * MM, BRICK_COLORS.lightGrey, { y: y + 9.8 * MM, sy: 0.5 }, 18, 8),
    rbox(10 * MM, 7 * MM, 2 * MM, BRICK_COLORS.lightGrey, { y: y + 4.8 * MM, z: -4.4 * MM }, 0.004),
    rbox(1.4 * MM, 6 * MM, 3 * MM, BRICK_COLORS.lightGrey, { y: y + 6 * MM, z: 4.9 * MM }, 0.003),
    rbox(2.2 * MM, 4 * MM, 9 * MM, tc.main, { y: y + 13.4 * MM, z: -1 * MM }, 0.008),
    rbox(2.2 * MM, 2.6 * MM, 6 * MM, tc.light, { y: y + 15.4 * MM, z: -3.5 * MM, rx: -0.5 }, 0.006),
  ]);
}

function capGeo() {
  const y = SHOULDER_Y + 1.5 * MM;
  return merge([
    cyl(8 * MM, 8 * MM, 1.2 * MM, 20, BRICK_COLORS.tan, { y: y + 7 * MM }),
    cyl(4.6 * MM, 5.2 * MM, 4.5 * MM, 18, BRICK_COLORS.tan, { y: y + 9.6 * MM }),
  ]);
}

function hoodGeo(tc) {
  const y = SHOULDER_Y + 1.5 * MM;
  return merge([
    sphere(5.6 * MM, tc.dark, { y: y + 6.6 * MM, z: -0.8 * MM, sy: 1.1 }, 16, 10),
    rbox(13 * MM, 3 * MM, 9 * MM, tc.dark, { y: SHOULDER_Y + 0.5 * MM, z: -0.5 * MM }, 0.006),
  ]);
}

function pickGeo() {
  return merge([
    cyl(0.012, 0.012, 0.34, 8, BRICK_COLORS.reddishBrown, { y: 0.12 }),
    rbox(0.2, 0.03, 0.03, BRICK_COLORS.darkGrey, { y: 0.27, rz: 0.15 }, 0.006),
  ]);
}

function bowGeo() {
  return merge([
    torus(0.2, 0.012, BRICK_COLORS.reddishBrown, { rz: Math.PI / 2 - 1.1 }, 2.2),
    cyl(0.003, 0.003, 0.36, 4, BRICK_COLORS.white, { x: 0.075 }),
  ]);
}

function lanceGeo() {
  return merge([
    cyl(0.016, 0.022, 0.9, 8, BRICK_COLORS.white, { y: 0.32 }),
    cyl(0.003, 0.05, 0.12, 10, BRICK_COLORS.lightGrey, { y: -0.16 }),
  ]);
}

function sackGeo(kind) {
  if (kind === 'gold') {
    return merge([roundBrick(3, BRICK_COLORS.reddishBrown, 0, -0.05, 0, { studs: false }), sphere(0.07, BRICK_COLORS.yellow, { y: 0.24 }, 10, 8)]);
  }
  return merge([
    cyl(0.04, 0.04, 0.34, 10, BRICK_COLORS.reddishBrown, { rz: Math.PI / 2, y: 0.02 }),
    cyl(0.04, 0.04, 0.34, 10, BRICK_COLORS.brown, { rz: Math.PI / 2, y: 0.1, z: 0.02 }),
    cyl(0.04, 0.04, 0.34, 10, BRICK_COLORS.reddishBrown, { rz: Math.PI / 2, y: 0.06, z: -0.07 }),
  ]);
}

function horseGeo(tc) {
  const W = BRICK_COLORS.white;
  return merge([
    rbox(0.34, 0.26, 0.82, W, { y: 0.5 }, 0.03),
    rbox(0.2, 0.36, 0.2, W, { y: 0.74, z: 0.42, rx: -0.5 }, 0.03),
    rbox(0.17, 0.16, 0.32, W, { y: 0.9, z: 0.6 }, 0.03),
    rbox(0.05, 0.08, 0.05, W, { x: 0.06, y: 1.0, z: 0.52 }, 0.01),
    rbox(0.05, 0.08, 0.05, W, { x: -0.06, y: 1.0, z: 0.52 }, 0.01),
    rbox(0.06, 0.2, 0.22, BRICK_COLORS.darkGrey, { y: 0.88, z: 0.38, rx: -0.5 }, 0.01),
    // Caparison in team colour hanging off each flank, with a light border.
    rbox(0.37, 0.24, 0.7, tc.main, { y: 0.44 }, 0.02),
    rbox(0.38, 0.03, 0.71, tc.light, { y: 0.33 }, 0.01),
    rbox(0.24, 0.07, 0.3, BRICK_COLORS.reddishBrown, { y: 0.66, z: -0.04 }, 0.02),
    cyl(0.03, 0.01, 0.22, 8, BRICK_COLORS.darkGrey, { y: 0.52, z: -0.48, rx: -2.4 }),
  ]);
}

function horseLegGeo() {
  return merge([rbox(0.09, 0.4, 0.1, BRICK_COLORS.white, { y: -0.2 }, 0.015), rbox(0.1, 0.06, 0.12, BRICK_COLORS.darkGrey, { y: -0.39 }, 0.01)]);
}

const LOOKS = {
  peasant: { torso: BRICK_COLORS.tan, legs: BRICK_COLORS.reddishBrown, arms: BRICK_COLORS.tan, head: 'cap', right: 'pick', sash: true },
  footman: { torso: 'team', legs: BRICK_COLORS.darkGrey, arms: 'team', head: 'helmet', right: 'sword', left: 'shield' },
  archer: { torso: BRICK_COLORS.darkGreen, legs: BRICK_COLORS.reddishBrown, arms: BRICK_COLORS.darkGreen, head: 'hood', left: 'bow', sash: true },
  knight: { torso: 'team', legs: BRICK_COLORS.lightGrey, arms: BRICK_COLORS.lightGrey, head: 'helmet', right: 'lance', left: 'shield', horse: true },
};

const cache = new Map();
function kit(type, owner) {
  const key = `${type}:${owner}`;
  if (cache.has(key)) return cache.get(key);
  const tc = teamColors(owner);
  const look = LOOKS[type] || LOOKS.footman;
  const c = (v) => (v === 'team' ? tc.main : v);
  const torsoParts = [
    torsoGeo(c(look.torso)),
    rbox(15.6 * MM, 3.2 * MM, 8 * MM, c(look.legs), { y: HIP_Y + 1.6 * MM }, 0.004),
    headGeo(look.head !== 'cap'),
  ];
  if (look.sash) torsoParts.push(rbox(14 * MM, 2.2 * MM, 8.4 * MM, tc.main, { y: HIP_Y + 8 * MM, rz: 0.5 }, 0.003));
  if (look.torso === 'team') {
    // A printed crest on the chest.
    torsoParts.push(rbox(5 * MM, 6 * MM, 0.6 * MM, tc.light, { y: HIP_Y + 9.5 * MM, z: 4.1 * MM }, 0.002));
    torsoParts.push(rbox(10 * MM, 1.4 * MM, 0.8 * MM, BRICK_COLORS.yellow, { y: HIP_Y + 4.4 * MM, z: 4.1 * MM }, 0.002));
  }
  if (look.head === 'helmet') torsoParts.push(helmetGeo(tc));
  if (look.head === 'cap') torsoParts.push(capGeo());
  if (look.head === 'hood') torsoParts.push(hoodGeo(tc));
  if (type === 'archer') torsoParts.push(cyl(0.035, 0.035, 0.26, 10, BRICK_COLORS.reddishBrown, { y: 0.62, z: -0.13, rx: 0.3 }));
  const k = {
    torso: merge(torsoParts),
    legL: legGeo(c(look.legs), -1),
    legR: legGeo(c(look.legs), 1),
    armL: armGeo(c(look.arms), -1),
    armR: armGeo(c(look.arms), 1),
    right: look.right === 'sword' ? swordGeo() : look.right === 'pick' ? pickGeo() : look.right === 'lance' ? lanceGeo() : null,
    left: look.left === 'shield' ? shieldGeo(tc) : look.left === 'bow' ? bowGeo() : null,
    horse: look.horse ? horseGeo(tc) : null,
    horseLeg: look.horse ? horseLegGeo() : null,
    look,
  };
  cache.set(key, k);
  return k;
}

const SACKS = {};
function sack(kind) {
  if (!SACKS[kind]) SACKS[kind] = sackGeo(kind);
  return SACKS[kind];
}

class Minifig {
  constructor(layer, key, u) {
    const k = kit(u.type, u.owner);
    const mat = layer.mat;
    this.type = u.type;
    this.key = key;
    this.root = new THREE.Group();
    this.rider = new THREE.Group();
    this.root.add(this.rider);
    const mesh = (g) => {
      const m = new THREE.Mesh(g, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };
    this.rider.add(mesh(k.torso));
    const hinge = (g, x, y) => {
      const h = new THREE.Group();
      h.position.set(x, y, 0);
      h.add(mesh(g));
      this.rider.add(h);
      return h;
    };
    this.legL = hinge(k.legL, 0, HIP_Y);
    this.legR = hinge(k.legR, 0, HIP_Y);
    this.armL = hinge(k.armL, -7.2 * MM, SHOULDER_Y);
    this.armR = hinge(k.armR, 7.2 * MM, SHOULDER_Y);
    this.armL.rotation.z = -0.12;
    this.armR.rotation.z = 0.12;
    if (k.right) {
      const tool = mesh(k.right);
      tool.position.copy(HAND);
      tool.rotation.x = k.look.right === 'lance' ? 1.35 : 1.2;
      this.armR.add(tool);
    }
    if (k.left) {
      const held = mesh(k.left);
      held.position.copy(HAND);
      if (k.look.left === 'shield') {
        held.position.z += 0.05;
        held.position.x -= 0.02;
      } else held.rotation.y = Math.PI / 2;
      this.armL.add(held);
    }
    this.carry = new THREE.Group();
    this.carry.position.set(0, 0.48, -0.17);
    this.rider.add(this.carry);
    this.carryKind = null;
    if (k.horse) {
      this.horse = mesh(k.horse);
      this.root.add(this.horse);
      this.hooves = [
        [-0.12, 0.25],
        [0.12, 0.25],
        [-0.12, -0.28],
        [0.12, -0.28],
      ].map(([x, z]) => {
        const h = new THREE.Group();
        h.position.set(x, 0.4, z);
        h.add(mesh(k.horseLeg));
        this.root.add(h);
        return h;
      });
      // Sit the rider in the saddle with legs forward.
      this.rider.position.set(0, 0.38, -0.04);
      this.legL.rotation.x = -1.45;
      this.legR.rotation.x = -1.45;
      this.legL.position.x = -0.035;
      this.legR.position.x = 0.035;
    }
    this.yaw = 0;
  }

  setCarry(kind) {
    if (kind === this.carryKind) return;
    this.carryKind = kind;
    this.carry.clear();
    if (kind) {
      const m = new THREE.Mesh(sack(kind), this.carryMat);
      m.castShadow = true;
      this.carry.add(m);
    }
  }
}

// Signs under a unit's feet: the gold ring a hero stands on, and the ring of
// studs that circles whoever a hero has blessed or roused. All one tile wide.
function heroRing() {
  const out = [torus(0.44, 0.022, BRICK_COLORS.yellow, { rx: Math.PI / 2, sz: 0.7 })];
  for (let i = 0; i < 8; i++) out.push(cyl(0.05, 0.055, 0.04, 10, i % 2 ? BRICK_COLORS.yellow : '#fff2b8', { x: Math.sin((i * Math.PI) / 4) * 0.44, y: 0.012, z: Math.cos((i * Math.PI) / 4) * 0.44 }));
  return merge(out);
}

function buffRing(color, pale, spiky) {
  const out = [torus(0.4, 0.018, color, { rx: Math.PI / 2 })];
  for (let i = 0; i < 6; i++) {
    const at = { x: Math.sin((i * Math.PI) / 3) * 0.4, z: Math.cos((i * Math.PI) / 3) * 0.4 };
    out.push(spiky ? cyl(0.004, 0.05, 0.16, 6, i % 2 ? color : pale, { ...at, y: 0.08 }) : cyl(0.05, 0.05, 0.05, 10, i % 2 ? color : pale, { ...at, y: 0.02 }));
  }
  return merge(out);
}

/** A puddle that has hold of somebody's feet, with bubbles in it. */
function mireRing() {
  const out = [blobPlate(0.52, 0.045, '#23401c', 3), blobPlate(0.39, 0.06, '#3a5f26', 8)];
  for (const [a, r, size] of [[0.4, 0.43, 0.085], [1.5, 0.37, 0.05], [2.5, 0.44, 0.07], [3.7, 0.38, 0.055], [4.6, 0.43, 0.08], [5.6, 0.37, 0.045]]) {
    out.push(bubbleDome(size, '#7fae3a').translate(Math.sin(a) * r, 0.045, Math.cos(a) * r));
  }
  return merge(out);
}

// `look` picks the material; `turn` is how fast a ring goes round.
const RINGS = {
  hero: { max: 8, geometry: heroRing },
  guard: { max: 96, geometry: () => buffRing('#6fb8f2', '#d8f0ff', false), look: 'glowMat' },
  warcry: { max: 96, geometry: () => buffRing('#d8301f', '#ff8a5a', true), look: 'glowMat' },
  mire: { max: 96, geometry: mireRing, look: 'slimeMat', turn: 0.12 },
  ...ELF_RINGS,
};

const CROWD = 40; // figures
const HIGH_UP = 34; // tiles between the camera and the ground

/** Swaps the meshes of a figure for thinner ones, or back. */
function dress(f, thinned) {
  f.thinned = thinned;
  f.root.traverse((o) => {
    if (!o.isMesh) return;
    const full = o.userData.full || o.geometry;
    o.geometry = thinned ? thin(full) : full;
    o.userData.full = full;
  });
}

export class BrickUnitLayer {
  constructor(ctx) {
    this.ctx = ctx;
    this.mat = plastic(ctx.fog, { key: 'brick-units' });
    // Lit from within: potion bottles and magic rings.
    this.glowMat = ctx.fog.patch(new THREE.MeshBasicMaterial({ vertexColors: true }), { key: 'brick-glow' });
    // The shiniest plastic there is, for ducks; and see-through green, for slime.
    this.rubberMat = plastic(ctx.fog, { key: 'brick-rubber', roughness: 0.2, clearcoat: 1 });
    this.rubberMat.clearcoatRoughness = 0.06;
    this.slimeMat = plastic(ctx.fog, { key: 'brick-slime', roughness: 0.22, clearcoat: 0.9, transparent: true, opacity: 0.85 });
    this.group = new THREE.Group();
    ctx.scene.add(this.group);
    this.bits = ctx.bits = new Bits(ctx);
    this.rings = {};
    for (const [kind, { max, geometry, look = 'mat' }] of Object.entries(RINGS)) {
      const mesh = new THREE.InstancedMesh(geometry(), this[look], max);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      this.group.add(mesh);
      this.rings[kind] = mesh;
    }
    this._m = new THREE.Matrix4();
    this._v = new THREE.Vector3();
    this.figs = new Map();
    this.thinned = false; // see sync
    // Blender-made figures replace the built-in ones as soon as they load.
    this.assets = {};
    loadFigures(ctx.assetBase || '').then((assets) => {
      if (this.disposed) return;
      this.assets = assets;
      for (const [id, f] of this.figs) {
        if (!assets[f.key] || f instanceof GltfFigure) continue;
        f.root.removeFromParent();
        this.figs.delete(id);
      }
    });
  }

  /** Height above where the unit is drawn from (ground, water or air), and radius, in tiles. */
  metrics(u) {
    const { type, owner } = u;
    if (u.buff?.kind === 'duck') return { height: 0.95, radius: 0.36 };
    if (type in ELF_FIGURES && factionOf(this.ctx.game, owner) === 'elf') {
      const { height, radius } = elfLook(type, owner);
      return { height, radius };
    }
    if (type in SHIPS.human) {
      const [L, , H] = shipModel(factionOf(this.ctx.game, owner), type, owner).size;
      return { height: H, radius: L * 0.4 };
    }
    if (type === 'diver') {
      const [L, , H] = diverModel(factionOf(this.ctx.game, owner), owner).size;
      return { height: H, radius: L * 0.42 };
    }
    if (type === 'barrow') {
      const { height, radius } = powderModel(factionOf(this.ctx.game, owner), owner);
      return { height, radius };
    }
    const m = type === 'flyer' ? flyerModel(factionOf(this.ctx.game, owner), owner) : type === 'scout' ? scoutModel(factionOf(this.ctx.game, owner), owner) : type === 'catapult' ? siegeModel(factionOf(this.ctx.game, owner), owner) : null;
    if (m) return { height: m.height, radius: m.radius };
    if (isMagic(type)) {
      const { height, radius } = magicModel(factionOf(this.ctx.game, owner), type, owner);
      return { height, radius };
    }
    if (isHero(type)) return { height: heroModel(factionOf(this.ctx.game, owner), type, owner).height, radius: 0.36 };
    return type === 'knight' ? { height: 1.5, radius: 0.48 } : { height: 1.0, radius: 0.26 };
  }

  /** For boats that go under water; made when the first one shows up. */
  get deepMats() {
    return (this.deep ??= deepPlastic(this.ctx.fog));
  }

  /** A mesh of solid plastic that casts a shadow. */
  solid(geometry) {
    const m = new THREE.Mesh(geometry, this.mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  /** A posable figure for `u` ({ type, owner, id, dirX, dirY }). */
  createFigure(u) {
    const faction = factionOf(this.ctx.game, u.owner);
    const key = `${faction}:${u.type}`;
    if (faction === 'elf' && u.type in ELF_FIGURES) return new ELF_FIGURES[u.type](this, key, u);
    if (u.type in SHIPS[faction]) return new ShipFigure(this, key, u, faction);
    if (u.type === 'flyer') return new FlyerFigure(this, key, u, faction);
    if (u.type === 'scout') return new ScoutFigure(this, key, u, faction);
    if (u.type === 'catapult') return new SiegeFigure(this, key, u, faction);
    if (u.type === 'barrow') return new PowderFigure(this, key, u, faction);
    if (u.type === 'diver') return new DiverFigure(this, key, u, faction);
    if (isHero(u.type)) return new HeroFigure(this, key, u, faction);
    if (isMagic(u.type)) return new MagicFigure(this, key, u, faction);
    const asset = this.assets[key];
    if (asset) return new GltfFigure(asset, key, u, this.mat, sack);
    const f = new Minifig(this, key, u);
    f.carryMat = this.mat;
    f.yaw = Math.atan2(u.dirX || 0, u.dirY || 1);
    return f;
  }

  sync(frame, clock) {
    const { game } = this.ctx;
    const dt = Math.min(0.1, frame.dt || 0);
    const seen = new Set();
    for (const mesh of Object.values(this.rings)) mesh.count = 0;
    // In a crowd, or from high up, nobody sees the finer points of a figure.
    this.thinned = this.ctx.away() > HIGH_UP || this.figs.size > (this.thinned ? CROWD * 0.8 : CROWD);
    for (const u of game.units) {
      if (!this.ctx.visible(u)) continue;
      seen.add(u.id);
      const was = this.figs.get(u.id);
      const duck = u.buff?.kind === 'duck';
      let f = was;
      if (!f || !!f.isDuck !== duck) {
        // New here, or changing into a duck or back again.
        f = duck ? new DuckFigure(this, u, !!was) : this.createFigure(u);
        if (was) {
          f.yaw = was.yaw;
          this.drop(was);
        }
        this.figs.set(u.id, f);
        this.group.add(f.root);
      }
      if (!!f.thinned !== this.thinned) dress(f, this.thinned);
      f.root.position.set(u.x / TILE, this.ctx.baseOf(u), u.y / TILE);
      this.pose(f, u, dt, clock);
      if (u.def?.hero) this.ring('hero', u, 1, 0, 0.03);
      if (u.buff) this.ring(u.buff.kind, u, 0.92 + Math.sin(clock * 5 + u.id) * 0.05, clock * (RINGS[u.buff.kind]?.turn ?? 1.6), 0.05);
      if (u.buff?.kind === 'mire' && Math.random() < dt * 3) this.ooze(u);
      if (u.buff?.kind === 'sleep') snore(this, u, f.root.position.x, f.root.position.y, f.root.position.z, clock);
      veil(this, f, u.buff?.kind === 'hush');
    }
    for (const mesh of Object.values(this.rings)) mesh.instanceMatrix.needsUpdate = true;
    this.bits.update(dt);
    for (const [id, f] of this.figs) {
      if (seen.has(id)) continue;
      this.drop(f);
      this.figs.delete(id);
    }
  }

  /** Takes a figure off the table. */
  drop(f) {
    if (f.dispose) f.dispose();
    else f.root.removeFromParent();
  }

  /** A gob of mud works loose from somebody's boots. */
  ooze(u) {
    const a = Math.random() * 6.28;
    const r = this.metrics(u).radius + 0.1;
    this.bits.emit('dome', { x: u.x / TILE + Math.cos(a) * r, y: this.ctx.baseOf(u) + 0.1, z: u.y / TILE + Math.sin(a) * r, vy: 0.35, life: 0.7, size: 0.03, size1: 0.09, color: ['#7fae3a', '#4f7a2c'][u.id % 2] });
  }

  /** Lays a ring on the ground or water around a unit, as wide as the unit is. */
  ring(kind, u, scale, turn, lift) {
    const mesh = this.rings[kind];
    if (!mesh || mesh.count >= mesh.instanceMatrix.count) return;
    const x = u.x / TILE;
    const z = u.y / TILE;
    const r = Math.max(0.85, this.metrics(u).radius * 2.5) * scale;
    const air = u.def?.moves === 'air';
    this._m.makeRotationY(turn).scale(this._v.set(r, 1, r));
    this._m.setPosition(x, air ? this.ctx.baseOf(u) : this.ctx.surfaceAt(x, z) + lift, z);
    mesh.setMatrixAt(mesh.count++, this._m);
  }

  pose(f, u, dt, clock) {
    // Turn toward the heading, the short way round.
    if (u.dirX || u.dirY) {
      const d = (f.goalYaw ? f.goalYaw(u) : Math.atan2(u.dirX, u.dirY)) - f.yaw;
      f.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * (f.turn || 12));
    }
    f.root.rotation.y = f.yaw;
    if (f.body) {
      f.update(u, dt, clock, this.bits);
      return;
    }
    if (f instanceof GltfFigure) {
      f.update(u, dt);
      f.root.rotation.x = u.flash > 0 ? -0.15 : 0;
      return;
    }
    const mounted = !!f.horse;
    const walking = u.moving;
    const ph = u.walkAnim * Math.PI * 2 * (mounted ? 0.55 : 0.85);
    const swing = walking ? Math.sin(ph) : 0;
    const idle = Math.sin(clock * 2 + u.id) * 0.04;

    if (mounted) {
      f.hooves[0].rotation.x = swing * 0.6;
      f.hooves[3].rotation.x = swing * 0.6;
      f.hooves[1].rotation.x = -swing * 0.6;
      f.hooves[2].rotation.x = -swing * 0.6;
      f.horse.position.y = walking ? Math.abs(Math.sin(ph)) * 0.04 : 0;
      f.rider.position.y = 0.38 + f.horse.position.y;
    } else {
      f.legL.rotation.x = swing * 0.65;
      f.legR.rotation.x = -swing * 0.65;
      f.rider.position.y = walking ? Math.abs(Math.sin(ph)) * 0.03 : 0;
    }
    // Arms: swing while walking, hold weapons ready otherwise.
    let armR = walking ? swing * 0.5 : -0.25 + idle;
    let armL = walking ? -swing * 0.5 : -0.35 - idle;
    const chopping = u.isHammering;
    if (chopping) {
      const k = (u.workAnim % 0.55) / 0.55;
      armR = k < 0.6 ? -2.6 * (k / 0.6) : -2.6 + 3.0 * ((k - 0.6) / 0.4);
    } else if (u.attackAnim > 0) {
      const k = 1 - u.attackAnim / 0.3;
      if (u.type === 'archer') {
        armL = -1.55;
        armR = -1.4 + k * 0.5;
      } else if (u.type === 'knight') {
        armR = -0.6 + Math.sin(k * Math.PI) * 0.7;
      } else {
        // Raise the weapon, then bring it down hard.
        armR = k < 0.35 ? -2.7 * (k / 0.35) : -2.7 + 3.1 * ((k - 0.35) / 0.65);
      }
    } else if (u.type === 'archer' && !walking) {
      armL = -1.2;
    }
    if (mounted) armR = Math.min(armR, -0.6);
    f.armR.rotation.x = armR;
    f.armL.rotation.x = armL;
    // A stiff little jolt when hit.
    f.rider.rotation.x = u.flash > 0 ? -0.18 : 0;
    f.setCarry(u.carry ? u.carry.type : null);
  }

  dispose() {
    this.disposed = true;
    for (const f of this.figs.values()) if (f.dispose) f.dispose();
    for (const a of Object.values(this.assets)) a.dispose();
    for (const mesh of Object.values(this.rings)) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.bits.dispose();
    this.group.removeFromParent();
    this.veilMat?.dispose();
    for (const mat of [this.mat, this.glowMat, this.rubberMat, this.slimeMat, ...Object.values(this.deep || {})]) mat.dispose();
  }
}
