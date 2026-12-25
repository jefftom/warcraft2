// Transient and interface effects: projectiles, corpses, rubble, bursts of
// fire/smoke/sparks, selection rings, command markers, the rally flag and the
// building placement preview. Everything is pooled; nothing is allocated per
// frame once the pools are warm. How ships, flyers and siege engines end is in
// wrecks.js, how a powder keg does in powder-blast.js, the heroes' powers and
// the flood in spells.js, the casters' spells in magic-spells.js. What the elves
// throw and sing is in elf-spells.js.

import * as THREE from 'three';
import { TILE, PLAYER, NEUTRAL, BUILDINGS, PROJECTILES, UNITS } from '../config.js';
import { SIGNAL } from '../colors.js';
import { createUnitModel } from './units.js';
import { createBuildingModel } from './buildings.js';
import { cyl, cone, box, dodeca, ico, prism, sphere, merge, mix } from './geo.js';
import { SWATCH, teamColors } from './palette.js';
import { breakUp, dropFlyer, floatingRubble, flotsam, isWet, sinkShip } from './wrecks.js';
import { kegBlast, spillKeg } from './powder-blast.js';
import { flood, heal, lightning, powder, ripple, splash, warcry } from './spells.js';
import { ELF_BURSTS, ELF_SHOTS, bark, bloom, hush, lullaby, sighOut, sporeBlast, volley } from './elf-spells.js';
import { boneHeap, duck, frenzy, lightfall, mend, mire, unearth } from './magic-spells.js';

const RINGS = ['own', 'ally', 'foe', 'neutral'];
const LANDING_COLOR = 0xff5a24;
const UP = new THREE.Vector3(0, 1, 0);
const ZERO = new THREE.Vector3();

function arrowGeometry() {
  return merge([
    cyl(0.012, 0.012, 0.52, 4, SWATCH.woodLight, { rx: Math.PI / 2 }),
    cone(0.032, 0.09, 4, SWATCH.iron, { z: 0.3, rx: Math.PI / 2 }),
    box(0.075, 0.004, 0.1, '#f2efe6', { z: -0.21 }),
    box(0.004, 0.075, 0.1, '#f2efe6', { z: -0.21 }),
  ]);
}

function boltGeometry() {
  return merge([
    cyl(0.03, 0.03, 0.6, 5, SWATCH.woodDark, { rx: Math.PI / 2 }),
    cone(0.06, 0.16, 5, SWATCH.ironDark, { z: 0.37, rx: Math.PI / 2 }),
    box(0.12, 0.008, 0.12, SWATCH.leather, { z: -0.24 }),
  ]);
}

// Haft along Y and bit toward +Z, centred where it balances so it can tumble.
function hatchetGeometry() {
  const steel = mix(SWATCH.steel, SWATCH.iron, 0.25);
  return merge([
    cyl(0.02, 0.026, 0.42, 5, SWATCH.woodLight, { y: -0.08 }),
    box(0.034, 0.075, 0.06, SWATCH.ironDark, { y: 0.09 }),
    prism([[0.02, 0.05], [-0.12, 0.115], [-0.155, 0.01], [-0.12, -0.105], [0.02, -0.04], [0.07, 0.005]], 0.03, steel, { y: 0.09, ry: Math.PI / 2 }),
  ]);
}

function shellGeometry() {
  return merge([ico(0.15, 2, '#17181c'), cyl(0.034, 0.034, 0.05, 6, SWATCH.ironDark, { y: 0.15 })]);
}

function rockGeometry() {
  return merge([
    dodeca(0.19, SWATCH.rock, { sx: 1.1, sy: 0.9 }),
    dodeca(0.13, SWATCH.rockDark, { x: 0.1, y: 0.06, z: 0.05, rx: 1 }),
    dodeca(0.12, mix(SWATCH.rock, '#ffffff', 0.18), { x: -0.09, y: -0.05, z: 0.08, ry: 1 }),
  ]);
}

function spearGeometry() {
  return merge([
    cyl(0.02, 0.02, 1.0, 5, SWATCH.woodLight, { rx: Math.PI / 2 }),
    cone(0.05, 0.22, 4, SWATCH.steel, { z: 0.6, rx: Math.PI / 2 }),
    cyl(0.032, 0.032, 0.06, 5, SWATCH.leather, { z: 0.46, rx: Math.PI / 2 }),
    box(0.13, 0.006, 0.16, '#f2efe6', { z: -0.4 }),
    box(0.006, 0.13, 0.16, '#f2efe6', { z: -0.4 }),
  ]);
}

// Self-lit shots fly with their hot end toward +Z.
function fireGeometry() {
  return merge([
    ico(0.14, 1, '#ffb02a', { z: 0.04 }),
    ico(0.085, 0, '#fff0b0', { z: 0.12 }),
    cone(0.13, 0.42, 6, '#ff6a14', { z: -0.2, rx: -Math.PI / 2 }),
    cone(0.07, 0.3, 5, '#ff8a20', { x: 0.07, y: 0.05, z: -0.16, rx: -Math.PI / 2 }),
    cone(0.07, 0.28, 5, '#ff8a20', { x: -0.07, y: -0.03, z: -0.15, rx: -Math.PI / 2 }),
  ]);
}

const ballGeometry = () => ico(0.1, 1, '#1b1d22');

/** Three balls that left the same deck together. */
const broadsideGeometry = () => merge([[0, 0.02, 0.12], [0.19, -0.03, -0.1], [-0.17, 0.0, -0.17]].map(([x, y, z]) => ico(0.115, 1, '#1b1d22', { x, y, z })));

const tracerGeometry = () => merge([box(0.035, 0.035, 0.55, '#ffd878', { z: -0.16 }), box(0.05, 0.05, 0.16, '#fff8dc', { z: 0.12 })]);

/** A knot of blue light with points in every direction. */
function stormGeometry() {
  const geos = [ico(0.1, 0, '#e4f8ff')];
  for (let i = 0; i < 7; i++) geos.push(cone(0.035, 0.3 - (i % 3) * 0.05, 3, i % 2 ? '#5cc0ff' : '#a6e4ff', { rx: i * 1.1, rz: i * 2.3, z: -(i % 3) * 0.04 }));
  return merge(geos);
}

/** A mote of light with two smaller ones in tow: a caster's shot. */
const moteGeometry = (core, light) => merge([ico(0.085, 1, core), ico(0.05, 0, light, { z: -0.13, y: 0.02 }), ico(0.034, 0, light, { z: -0.22, y: -0.02 }), ...[0, 1, 2, 3].map((i) => cone(0.028, 0.2, 3, light, { rz: (i * Math.PI) / 2 + 0.4, x: -Math.sin(i * 1.571 + 0.4) * 0.1, y: Math.cos(i * 1.571 + 0.4) * 0.1 }))]);

/** A clockwork torpedo: brass, a red nose, fins and a propeller. */
function torpedoGeometry() {
  const brass = '#d9a441';
  return merge([
    cyl(0.075, 0.075, 0.3, 8, brass, { rx: Math.PI / 2 }),
    sphere(0.075, 8, 6, '#cf3a22', { z: 0.15, sz: 1.25 }),
    cone(0.074, 0.17, 8, mix(brass, '#000000', 0.25), { z: -0.23, rx: -Math.PI / 2 }),
    cyl(0.08, 0.08, 0.03, 8, '#7d5a20', { z: 0.06, rx: Math.PI / 2 }),
    box(0.2, 0.014, 0.09, '#7d5a20', { z: -0.24 }),
    box(0.014, 0.2, 0.09, '#7d5a20', { z: -0.24 }),
    box(0.13, 0.03, 0.02, SWATCH.steel, { z: -0.32, rz: 0.6 }),
  ]);
}

/** What the orcs' fish spits: a smaller, rounder, angrier one, all spikes. */
function spitfishGeometry() {
  const skin = '#b9c93a';
  const geos = [sphere(0.115, 8, 6, skin, { sz: 1.15 }), sphere(0.1, 7, 5, '#f0e6a8', { y: -0.025, z: 0.03 }), box(0.11, 0.018, 0.03, '#4a1512', { y: -0.02, z: 0.125 })];
  for (const s of [1, -1]) geos.push(sphere(0.035, 6, 4, '#ffffff', { x: 0.06 * s, y: 0.06, z: 0.09 }), ico(0.017, 0, '#15100c', { x: 0.063 * s, y: 0.068, z: 0.118 }), box(0.06, 0.016, 0.03, '#6f7a1c', { x: 0.055 * s, y: 0.1, z: 0.095, rz: 0.45 * s }), cone(0.045, 0.13, 3, '#e0702a', { x: 0.14 * s, z: -0.03, rz: -1.7 * s, sz: 0.4 }));
  geos.push(prism([[0, 0.02], [-0.16, 0.1], [-0.12, 0], [-0.16, -0.1], [0, -0.02]], 0.02, '#e0702a', { z: -0.1, ry: -Math.PI / 2 }));
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4;
    const h = 1 - (i + 0.5) / 11;
    const r = Math.sqrt(1 - h * h);
    geos.push(cone(0.017, 0.09, 4, '#6f7a1c', { x: Math.cos(a) * r * 0.13, y: h * 0.13, z: Math.sin(a) * r * 0.14 - 0.02, rx: Math.sin(a) * r * 1.4, rz: -Math.cos(a) * r * 1.4 }));
  }
  return merge(geos);
}

// What each projectile looks like in flight: `max` drawn at once, `arc` the
// height it climbs over a shot of d tiles, `spin` in radians per tile, `from`
// how high above the shooter's feet (or keel) and `ahead` how far in front of
// its middle it starts, `trail` what it leaves behind and how many puffs a
// second. `look` picks the material. A `flat` shot keeps the height it left at,
// and one that swims can `wag`. DIALECT names what the same shot looks like from
// another side: an orc's `spark` is a `hex`, an elf's a `chime`.
const SHOTS = {
  arrow: { max: 192, geometry: arrowGeometry, arc: (d) => Math.min(2.4, d * 0.2) },
  axe: { max: 96, geometry: hatchetGeometry, arc: (d) => Math.min(0.9, d * 0.14), spin: 3.4, from: 0.85 },
  bolt: { max: 48, geometry: boltGeometry, arc: (d) => d * 0.05 },
  shell: { max: 64, geometry: shellGeometry, arc: (d) => Math.min(3.4, 0.7 + d * 0.3), spin: 1.3, look: 'metal', trail: ['fuse', 45] },
  rock: { max: 48, geometry: rockGeometry, arc: (d) => Math.min(4, 1 + d * 0.32), spin: 1.9, from: 1.05, trail: ['grit', 14] },
  spear: { max: 64, geometry: spearGeometry, arc: (d) => d * 0.06, from: 0.35, ahead: 0.3 },
  fire: { max: 64, geometry: fireGeometry, arc: () => 0, from: 0.3, ahead: 0.75, look: 'glow', trail: ['flames', 55] },
  ball: { max: 64, geometry: ballGeometry, arc: (d) => d * 0.07, from: 0.45, ahead: 0.35, look: 'metal', trail: ['wisp', 22] },
  broadside: { max: 48, geometry: broadsideGeometry, arc: (d) => Math.min(2.4, 0.5 + d * 0.2), from: 0.55, ahead: 0.5, look: 'metal', trail: ['wisp', 40] },
  shot: { max: 48, geometry: tracerGeometry, arc: () => 0, ahead: 0.6, look: 'glow' },
  storm: { max: 48, geometry: stormGeometry, arc: (d) => d * 0.03, spin: 4, from: 0.95, ahead: 0.35, look: 'glow', trail: ['crackle', 60] },
  spark: { max: 64, geometry: () => moteGeometry('#fff3c0', '#ffbe3a'), arc: (d) => 0.12 + d * 0.06, from: 0.95, ahead: 0.35, look: 'glow', trail: ['embers', 45] },
  hex: { max: 64, geometry: () => moteGeometry('#ecffb8', '#86f23c'), arc: (d) => 0.12 + d * 0.06, from: 0.9, ahead: 0.35, look: 'glow', trail: ['fumes', 45] },
};
// The shots of the boats that swim under water run along its surface.
SHOTS.torpedo = { max: 48, geometry: torpedoGeometry, arc: () => 0, flat: true, from: 0.015, ahead: 0.45, look: 'metal', trail: ['bubbles', 60] };
SHOTS.spitfish = { ...SHOTS.torpedo, geometry: spitfishGeometry, look: 'matte', wag: 0.3 };
Object.assign(SHOTS, ELF_SHOTS);
const DIALECT = { orc: { spark: 'hex', torpedo: 'spitfish' }, elf: { spark: 'chime', torpedo: 'auger' } };
const BARREL = 0.55; // how far a cannon's muzzle sits from its middle

// The glitter of a caster's shot where it hits: [flash, sparkles], each with how it fades.
const GLITTER = {
  spark: [[1, 0.75, 0.3, 0.75], [1, 0.45, 0.05, 0], [1, 0.85, 0.45, 1], [1, 0.45, 0.05, 0]],
  hex: [[0.5, 1, 0.2, 0.75], [0.2, 0.8, 0.05, 0], [0.7, 1, 0.35, 1], [0.2, 0.8, 0.1, 0]],
  chime: [[0.55, 1, 0.75, 0.7], [0.2, 0.75, 0.5, 0], [0.85, 1, 0.92, 1], [0.3, 0.85, 0.6, 0]],
};

// How a shell bursts, and a rock, which has no powder in it: dirt and splinters
// only. The elves' shots have entries of the same kind, see ELF_BURSTS.
const BURSTS = {
  shell: { ring: 0xffd9a0, scorch: 0x14100c, go: (layer, wx, wz, size, wet) => layer.blast(wx, wz, size, undefined, undefined, wet ? 0 : 1) },
  rock: { ring: 0xc9b48c, scorch: 0x3a2c1c, go: (layer, wx, wz, size) => layer.dust(wx, wz, size) },
  ...ELF_BURSTS,
};

/** A repeatable stream: seeded(n)(i) is in 0..1 and never touches the game's dice. */
export const seeded = (seed) => (i) => {
  const s = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return s - Math.floor(s);
};

// A soft dark blot used for blood stains and scorch marks.
function blotTexture() {
  const S = 64;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d');
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const r = i === 0 ? 0 : 10 + (i % 3) * 3;
    const x = S / 2 + Math.cos(a) * r;
    const y = S / 2 + Math.sin(a) * r;
    const gr = g.createRadialGradient(x, y, 0, x, y, 16);
    gr.addColorStop(0, 'rgba(255,255,255,0.8)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// A flat rounded-square frame of the given outer size and line width.
function frameGeometry(size, width) {
  const h = size / 2;
  const r = Math.min(0.35, size * 0.12);
  const shape = new THREE.Shape();
  const rounded = (path, hs, rr) => {
    path.moveTo(-hs + rr, -hs);
    path.lineTo(hs - rr, -hs);
    path.quadraticCurveTo(hs, -hs, hs, -hs + rr);
    path.lineTo(hs, hs - rr);
    path.quadraticCurveTo(hs, hs, hs - rr, hs);
    path.lineTo(-hs + rr, hs);
    path.quadraticCurveTo(-hs, hs, -hs, hs - rr);
    path.lineTo(-hs, -hs + rr);
    path.quadraticCurveTo(-hs, -hs, -hs + rr, -hs);
  };
  rounded(shape, h, r);
  const hole = new THREE.Path();
  rounded(hole, h - width, Math.max(0.01, r - width));
  shape.holes.push(hole);
  const g = new THREE.ShapeGeometry(shape, 6);
  g.rotateX(-Math.PI / 2);
  return g;
}

// Gives a flat piece vertex colours: white, which takes on the material's colour, or all but black.
function shaded(geo, light) {
  const n = geo.attributes.position.count;
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(light), 3));
  return geo.index ? geo.toNonIndexed() : geo;
}

// A ring with a dark line along both sides, for ground as light as the ring.
const edged = (r0, r1, line, segs) =>
  merge([[r0, r1, 1], [r0 - line, r0, 0.03], [r1, r1 + line, 0.03]].map(([a, b, light]) => shaded(new THREE.RingGeometry(a, b, segs), light))).rotateX(-Math.PI / 2);

function overlayMaterial(color, opacity) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}

export class EffectsLayer {
  /** @param {import('./index.js').LayerContext} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.group = new THREE.Group();
    ctx.scene.add(this.group);
    this.owned = []; // geometries/materials/textures to dispose
    const own = (x) => {
      this.owned.push(x);
      return x;
    };
    this.own = own;

    this._m = new THREE.Matrix4();
    this._spin = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._v = new THREE.Vector3();
    this._d = new THREE.Vector3();
    this._s = new THREE.Vector3(1, 1, 1);
    this._s2 = new THREE.Vector3();
    this._c = new THREE.Color();

    // Projectiles.
    this.refilled = [];
    this.shots = {};
    for (const [kind, shot] of Object.entries(SHOTS)) {
      const [geometry, material] = this.shotModel(kind);
      this.shots[kind] = this.pooled(new THREE.InstancedMesh(own(geometry), material, shot.max));
      this.shots[kind].castShadow = shot.look !== 'glow';
    }
    this.flights = new WeakMap();
    this.flying = []; // last frame's projectiles, to see which have landed
    // Where shells will land: a ring as wide as the blast that fills up as the shell comes down.
    this.landRings = this.pooled(new THREE.InstancedMesh(own(new THREE.RingGeometry(0.93, 1, 44).rotateX(-Math.PI / 2)), own(overlayMaterial(LANDING_COLOR, 0.85)), SHOTS.shell.max));
    this.landFills = this.pooled(new THREE.InstancedMesh(own(new THREE.CircleGeometry(0.93, 36).rotateX(-Math.PI / 2)), own(overlayMaterial(LANDING_COLOR, 0.3)), SHOTS.shell.max));
    this.landRings.renderOrder = 5;
    this.landFills.renderOrder = 4;

    // Game effects (corpses, rubble...) keyed by the effect object.
    this.live = new Map();
    this.blot = own(blotTexture());
    this.decalGeo = own(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
    this.chunkGeo = own(merge([dodeca(0.16, SWATCH.stone, { sy: 0.7 })]));
    this.timberGeo = own(box(0.5, 0.07, 0.09, SWATCH.woodDark));

    // Selection rings and building frames.
    this.ringGeo = own(new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2));
    this.wideRingGeo = own(new THREE.RingGeometry(0.93, 1, 56).rotateX(-Math.PI / 2)); // for ships and flyers
    this.outline = !!ctx.look.outline;
    this.selRings = this.outline ? [own(edged(0.86, 1, 0.055, 40)), own(edged(0.93, 1, 0.03, 56))] : [this.ringGeo, this.wideRingGeo];
    this.frameGeos = {};
    this.selMats = {};
    for (const k of RINGS) {
      const color = SIGNAL[k];
      this.selMats[k] = own(overlayMaterial(color, 0.95));
      this.selMats[`${k}Hover`] = own(overlayMaterial(color, 0.45));
      if (this.outline) for (const m of [k, `${k}Hover`]) this.selMats[m].vertexColors = true;
    }
    this.ringPool = [];
    this.framePool = [];

    // Command markers.
    this.markerPool = [];

    // Rally flag and its dotted trail.
    const tc = teamColors(ctx.game.localPlayer);
    const flag = new THREE.Group();
    const pole = new THREE.Mesh(own(cyl(0.025, 0.03, 0.9, 5, SWATCH.woodDark, { y: 0.45 })), ctx.palette.matte);
    const cloth = new THREE.Mesh(own(box(0.32, 0.2, 0.02, tc.main, { x: 0.17, y: 0.78 })), ctx.palette.matte);
    pole.castShadow = true;
    cloth.castShadow = true;
    flag.add(pole, cloth);
    flag.visible = false;
    this.flag = flag;
    this.flagCloth = cloth;
    this.group.add(flag);
    this.dots = new THREE.InstancedMesh(own(this.outline ? edged(0.001, 0.07, 0.03, 10) : new THREE.CircleGeometry(0.07, 10).rotateX(-Math.PI / 2)), own(overlayMaterial(SIGNAL.own, 0.8)), 120);
    this.dots.material.vertexColors = this.outline;
    this.dots.count = 0;
    this.dots.frustumCulled = false;
    this.group.add(this.dots);

    // Placement preview.
    this.ghosts = {};
    this.ghostMat = own(
      new THREE.MeshStandardMaterial({ color: 0x9dffb4, emissive: 0x2a8a3e, transparent: true, opacity: 0.55, depthWrite: true, roughness: 0.8 }),
    );
    this.tileQuads = new THREE.InstancedMesh(own(new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2)), own(overlayMaterial(0xffffff, 0.45)), 64);
    this.tileQuads.count = 0;
    this.tileQuads.frustumCulled = false;
    this.group.add(this.tileQuads);
    this.ghostShown = null;
  }

  /** An instanced mesh that is refilled every frame. */
  pooled(mesh) {
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(mesh);
    this.refilled.push(mesh);
    return mesh;
  }

  visibleAt(wx, wz) {
    return this.ctx.fog.levelAt(Math.floor(wx), Math.floor(wz)) > 0.5;
  }

  sync(frame, clock) {
    const dt = Math.min(0.1, frame.dt || 0);
    this.syncProjectiles(dt);
    this.syncGameEffects(dt);
    this.syncSelection(frame, clock);
    this.syncMarkers(frame);
    this.syncRally(frame, clock);
    this.syncPlacement(frame, clock);
  }

  // ---- projectiles ---------------------------------------------------------

  /** The [geometry, material] a projectile is drawn with. */
  shotModel(kind) {
    return [SHOTS[kind].geometry(), this.ctx.palette[SHOTS[kind].look || 'matte']];
  }

  /** The entry of SHOTS a projectile is drawn from. */
  shotKind(p) {
    return DIALECT[this.ctx.game.players[p.owner]?.faction]?.[p.kind] || (SHOTS[p.kind] ? p.kind : 'bolt');
  }

  /** The course of a projectile, worked out when it is first seen. */
  flight(p, shot) {
    const { game, surfaceAt, baseOf, layers } = this.ctx;
    const src = game.get(p.src);
    const target = game.get(p.target);
    const tx = p.tx / TILE;
    const tz = p.ty / TILE;
    const f = { x0: p.sx / TILE, z0: p.sy / TILE, y0: shot.from || 0.62, y1: target && target.kind === 'building' ? 0.9 : 0.45 };
    if (src && src.kind === 'building') f.y0 = layers.buildings.metrics(src).height * 0.85;
    f.total = Math.max(0.5, Math.hypot(tx - f.x0, tz - f.z0));
    f.arc = shot.arc(f.total);
    f.splash = PROJECTILES[p.kind]?.splash || 0;
    if (f.splash) {
      f.y1 = 0;
      if (src && src.kind === 'building') {
        // Out of the end of the barrel, which points at the landing spot.
        const cx = src.px / TILE;
        const cz = src.py / TILE;
        const d = Math.hypot(tx - cx, tz - cz) || 1;
        f.x0 = cx + ((tx - cx) / d) * BARREL;
        f.z0 = cz + ((tz - cz) / d) * BARREL;
        f.y0 = layers.buildings.metrics(src).height;
      }
      // Lay the marker clear of the highest ground it covers.
      f.markY = -Infinity;
      for (let i = 0; i < 9; i++) {
        const r = i < 8 ? f.splash : 0;
        f.markY = Math.max(f.markY, surfaceAt(tx + Math.cos((i / 8) * Math.PI * 2) * r, tz + Math.sin((i / 8) * Math.PI * 2) * r) + 0.055);
      }
    }
    // Ships fire from the water's surface and flyers from the sky.
    f.y0 += src && src.kind !== 'building' ? baseOf(src) : surfaceAt(f.x0, f.z0);
    f.y1 += target && target.kind !== 'building' ? baseOf(target) : surfaceAt(tx, tz);
    if (shot.flat) f.y1 = f.y0;
    return f;
  }

  syncProjectiles(dt) {
    const m = this._m;
    const d = this._d;
    let marks = 0;
    for (const mesh of this.refilled) mesh.count = 0;
    for (const p of this.flying) if (p.dead) this.impact(p);
    this.flying.length = 0;
    for (const p of this.ctx.game.projectiles) {
      const kind = this.shotKind(p);
      const shot = SHOTS[kind];
      let f = this.flights.get(p);
      if (!f) this.flights.set(p, (f = this.flight(p, shot)));
      const tx = p.tx / TILE;
      const tz = p.ty / TILE;
      let x = p.x / TILE;
      let z = p.y / TILE;
      const left = Math.hypot(tx - x, tz - z);
      let k = Math.min(1, Math.max(0, 1 - left / f.total));
      if (f.splash) {
        k = Math.min(1, Math.max(0, 1 - left / (Math.hypot(p.tx - p.sx, p.ty - p.sy) / TILE || 1)));
        x = f.x0 + (tx - f.x0) * k;
        z = f.z0 + (tz - f.z0) * k;
        if (this.visibleAt(tx, tz) && marks < this.landRings.instanceMatrix.count) {
          this.landRings.setMatrixAt(marks, m.makeScale(f.splash, 1, f.splash).setPosition(tx, f.markY, tz));
          this.landFills.setMatrixAt(marks++, m.makeScale(f.splash * k, 1, f.splash * k).setPosition(tx, f.markY, tz));
        }
      }
      if (shot.ahead) {
        x += Math.cos(p.angle) * shot.ahead * (1 - k);
        z += Math.sin(p.angle) * shot.ahead * (1 - k);
      }
      if (!this.visibleAt(x, z)) continue;
      const y = f.y0 + (f.y1 - f.y0) * k + Math.sin(k * Math.PI) * f.arc;
      const slope = (f.y1 - f.y0) / f.total + (Math.cos(k * Math.PI) * Math.PI * f.arc) / f.total;
      m.lookAt(d.set(Math.cos(p.angle), slope, Math.sin(p.angle)).normalize(), ZERO, UP);
      if (shot.spin) m.multiply(this._spin.makeRotationX(k * f.total * shot.spin));
      if (shot.wag) m.multiply(this._spin.makeRotationY(Math.sin(k * f.total * 7) * shot.wag));
      m.setPosition(x, y, z);
      const mesh = this.shots[kind];
      if (mesh.count < shot.max) mesh.setMatrixAt(mesh.count++, m);
      this.flying.push(p);
      if (shot.trail) for (let n = shot.trail[1] * dt; n > 0; n--) if (Math.random() < n) this[shot.trail[0]](x, y, z);
    }
    this.landRings.count = marks;
    this.landFills.count = marks;
    for (const mesh of this.refilled) if (mesh.count) mesh.instanceMatrix.needsUpdate = true;
  }

  /** The smoke a shell leaves along its arc. */
  fuse(x, y, z) {
    this.ctx.particles.smoke.emit({ x, y, z, vy: 0.15, life: 0.7, size: 0.2, size1: 0.45, color: [0.3, 0.29, 0.28, 0.5], color1: [0.55, 0.54, 0.52, 0], drag: 0.5 });
    this.ctx.particles.spark.emit({ x, y: y + 0.12, z, vx: (Math.random() - 0.5) * 0.8, vy: 0.5, vz: (Math.random() - 0.5) * 0.8, life: 0.25, size: 0.16, size1: 0.04, color: [1, 0.8, 0.4, 1], color1: [1, 0.4, 0.1, 0] });
  }

  /** Grit shaken off a flying rock. */
  grit(x, y, z) {
    this.ctx.particles.smoke.emit({ x, y, z, vy: -0.4, life: 0.6, size: 0.12, size1: 0.26, color: [0.6, 0.56, 0.48, 0.7], color1: [0.66, 0.62, 0.55, 0], gravity: 1.5 });
  }

  /** The thin smoke behind a cannon ball. */
  wisp(x, y, z) {
    this.ctx.particles.smoke.emit({ x: x + (Math.random() - 0.5) * 0.2, y, z: z + (Math.random() - 0.5) * 0.2, vy: 0.1, life: 0.5, size: 0.16, size1: 0.34, color: [0.62, 0.62, 0.62, 0.45], color1: [0.75, 0.75, 0.75, 0], drag: 0.5 });
  }

  /** A drake's fire streams behind it. */
  flames(x, y, z) {
    const { glow, smoke } = this.ctx.particles;
    const r = () => (Math.random() - 0.5) * 0.16;
    glow.emit({ x: x + r(), y: y + r(), z: z + r(), vx: r() * 3, vy: 0.35, vz: r() * 3, life: 0.3 + Math.random() * 0.15, size: 0.46, size1: 0.1, color: [1, 0.5, 0.12, 0.85], color1: [0.85, 0.12, 0.02, 0] });
    if (Math.random() < 0.3) smoke.emit({ x, y, z, vy: 0.4, life: 0.8, size: 0.2, size1: 0.6, color: [0.2, 0.17, 0.15, 0.4], color1: [0.4, 0.37, 0.35, 0] });
  }

  /** Sparks round a ball of lightning. */
  crackle(x, y, z) {
    const { glow, spark } = this.ctx.particles;
    const r = () => (Math.random() - 0.5) * 0.3;
    glow.emit({ x, y, z, life: 0.2, size: 0.6, size1: 0.15, color: [0.25, 0.55, 1, 0.55], color1: [0.1, 0.25, 1, 0] });
    if (Math.random() < 0.6) spark.emit({ x: x + r(), y: y + r(), z: z + r(), vx: r() * 6, vy: r() * 6, vz: r() * 6, life: 0.25, size: 0.13, size1: 0.03, color: [0.75, 0.92, 1, 1], color1: [0.25, 0.5, 1, 0] });
  }

  /** Warm sparkles behind a Lamplighter's shot. */
  embers(x, y, z) {
    const { glow } = this.ctx.particles;
    const r = () => (Math.random() - 0.5) * 0.12;
    if (Math.random() < 0.4) glow.emit({ x, y, z, life: 0.16, size: 0.6, size1: 0.3, color: [1, 0.68, 0.22, 0.45], color1: [1, 0.5, 0.1, 0] });
    glow.emit({ x: x + r(), y: y + r(), z: z + r(), vx: r() * 3, vy: 0.1 + r() * 2, vz: r() * 3, life: 0.35 + Math.random() * 0.25, size: 0.16, size1: 0.03, color: [1, 0.85, 0.4, 1], color1: [1, 0.45, 0.05, 0] });
  }

  /** Green fumes behind a Bog Witch's. */
  fumes(x, y, z) {
    const { glow, smoke } = this.ctx.particles;
    const r = () => (Math.random() - 0.5) * 0.14;
    if (Math.random() < 0.4) glow.emit({ x, y, z, life: 0.16, size: 0.6, size1: 0.3, color: [0.4, 1, 0.12, 0.45], color1: [0.2, 0.8, 0.05, 0] });
    glow.emit({ x: x + r(), y: y + r(), z: z + r(), vx: r() * 2, vy: 0.2, vz: r() * 2, life: 0.4 + Math.random() * 0.2, size: 0.17, size1: 0.04, color: [0.65, 1, 0.3, 1], color1: [0.15, 0.7, 0.05, 0] });
    if (Math.random() < 0.25) smoke.emit({ x, y, z, vy: 0.15, life: 0.6, size: 0.14, size1: 0.4, color: [0.4, 0.55, 0.2, 0.4], color1: [0.5, 0.6, 0.35, 0] });
  }

  /** Bits of leaf and dust off a flying acorn. */
  leaflets(x, y, z) {
    const leaf = Math.random() < 0.5;
    this.ctx.particles.smoke.emit({ x, y, z, vx: (Math.random() - 0.5) * 0.5, vy: -0.2, vz: (Math.random() - 0.5) * 0.5, life: 0.7, size: leaf ? 0.1 : 0.14, size1: leaf ? 0.08 : 0.3, color: leaf ? [0.61, 0.77, 0.35, 1] : [0.72, 0.62, 0.45, 0.6], color1: leaf ? [0.61, 0.77, 0.35, 0] : [0.78, 0.7, 0.55, 0], gravity: leaf ? 1 : 0.3 });
  }

  /** Down that a thistle loses on its way. */
  fluff(x, y, z) {
    const r = () => (Math.random() - 0.5) * 0.2;
    const pale = Math.random() < 0.6;
    this.ctx.particles.smoke.emit({ x: x + r(), y: y + r(), z: z + r(), vx: r(), vy: 0.12, vz: r(), life: 0.7 + Math.random() * 0.4, size: pale ? 0.11 : 0.16, size1: pale ? 0.16 : 0.34, color: pale ? [1, 0.98, 1, 0.9] : [0.62, 0.45, 0.82, 0.55], color1: pale ? [1, 1, 1, 0] : [0.75, 0.62, 0.9, 0], drag: 0.8 });
  }

  /** The light a flying lantern drags along. */
  glimmer(x, y, z) {
    const { glow } = this.ctx.particles;
    const r = () => (Math.random() - 0.5) * 0.14;
    if (Math.random() < 0.45) glow.emit({ x, y, z, life: 0.2, size: 0.85, size1: 0.35, color: [1, 0.7, 0.28, 0.4], color1: [1, 0.45, 0.08, 0] });
    glow.emit({ x: x + r(), y: y + r(), z: z + r(), vx: r(), vy: -0.15, vz: r(), life: 0.4 + Math.random() * 0.35, size: 0.18, size1: 0.03, color: [1, 0.82, 0.45, 1], color1: [1, 0.4, 0.05, 0], gravity: 0.6 });
  }

  /** What rings on behind a Songstress's note. */
  chimes(x, y, z) {
    const { glow } = this.ctx.particles;
    const r = () => (Math.random() - 0.5) * 0.14;
    if (Math.random() < 0.35) glow.emit({ x, y, z, life: 0.16, size: 0.55, size1: 0.3, color: [0.45, 1, 0.7, 0.4], color1: [0.2, 0.75, 0.5, 0] });
    glow.emit({ x: x + r(), y: y + r(), z: z + r(), vx: r() * 2, vy: 0.1 + r(), vz: r() * 2, life: 0.4 + Math.random() * 0.25, size: 0.15, size1: 0.03, color: Math.random() < 0.5 ? [0.9, 1, 0.95, 1] : [0.55, 1, 0.75, 1], color1: [0.25, 0.8, 0.55, 0] });
  }

  /** Air and foam in the wake of something swimming just under the surface. */
  bubbles(x, y, z) {
    const { smoke } = this.ctx.particles;
    const r = () => (Math.random() - 0.5) * 0.16;
    if (Math.random() < 0.55) smoke.emit({ x: x + r(), y: y + 0.03, z: z + r(), vx: r() * 0.9, vz: r() * 0.9, life: 1 + Math.random() * 0.6, size: 0.14, size1: 0.44, color: [0.9, 0.98, 1, 0.5], color1: [0.9, 0.98, 1, 0] });
    else smoke.emit({ x: x + r() * 1.6, y: y + 0.02, z: z + r() * 1.6, vy: 0.25 + Math.random() * 0.3, life: 0.35 + Math.random() * 0.4, size: 0.09, size1: 0.06, color: [0.95, 1, 1, 1], color1: [0.8, 0.95, 1, 0], gravity: 0.6 });
  }

  /** A shot that didn't burst has struck its mark. */
  impact(p) {
    const f = this.flights.get(p);
    if (!f || f.splash) return;
    const x = p.tx / TILE;
    const z = p.ty / TILE;
    const y = f.y1;
    const { glow, smoke, spark } = this.ctx.particles;
    const throwOut = (ps, n, speed, q) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.4 + Math.random());
        ps.emit({ x, y, z, vx: Math.cos(a) * v, vy: Math.random() * speed * 1.3, vz: Math.sin(a) * v, ...q });
      }
    };
    if (p.kind === 'fire') {
      throwOut(glow, 12, 1.3, { life: 0.4, size: 0.6, size1: 0.12, color: [1, 0.55, 0.15, 1], color1: [0.8, 0.12, 0.02, 0], drag: 2 });
      throwOut(smoke, 4, 0.5, { life: 1, size: 0.3, size1: 0.9, color: [0.2, 0.17, 0.15, 0.55], color1: [0.4, 0.38, 0.35, 0] });
    } else if (p.kind === 'storm') {
      glow.emit({ x, y, z, life: 0.22, size: 1.7, size1: 0.6, color: [0.45, 0.72, 1, 0.9], color1: [0.1, 0.3, 1, 0] });
      throwOut(spark, 12, 2.2, { life: 0.4, size: 0.15, size1: 0.04, color: [0.75, 0.92, 1, 1], color1: [0.2, 0.5, 1, 0], gravity: 5 });
    } else if (p.kind === 'spark') {
      const [flash, flash1, bit, bit1] = GLITTER[this.shotKind(p)];
      glow.emit({ x, y, z, life: 0.22, size: 1.0, size1: 0.4, color: flash, color1: flash1 });
      throwOut(glow, 9, 1.4, { life: 0.42, size: 0.16, size1: 0.03, color: bit, color1: bit1, gravity: 3, drag: 1 });
    } else if (p.kind === 'torpedo') {
      this.blast(x, z, 0.75, undefined, undefined, 0);
      this.splash(x, z, 1.25);
    } else if (p.kind === 'ball') {
      throwOut(smoke, 6, 0.8, { life: 0.8, size: 0.25, size1: 0.8, color: [0.5, 0.48, 0.45, 0.6], color1: [0.6, 0.6, 0.6, 0], drag: 1.4 });
      throwOut(spark, 8, 2.2, { life: 0.4, size: 0.13, size1: 0.05, color: [1, 0.85, 0.5, 1], color1: [1, 0.4, 0.1, 0], gravity: 8 });
      throwOut(smoke, 6, 1.6, { life: 0.6, size: 0.09, size1: 0.07, color: [0.5, 0.36, 0.22, 1], color1: [0.5, 0.36, 0.22, 0], gravity: 8 });
    }
  }

  // ---- corpses, rubble and bursts -------------------------------------------

  syncGameEffects(dt) {
    const { game } = this.ctx;
    const seen = new Set();
    for (const e of game.effects) {
      seen.add(e);
      let rec = this.live.get(e);
      if (!rec) {
        rec = this.spawn(e);
        this.live.set(e, rec);
      }
      if (rec.update) rec.update(e, dt);
    }
    for (const [e, rec] of this.live) {
      if (seen.has(e)) continue;
      // Debris and scorch marks outlast the effect that made them.
      if (rec.linger > 0) {
        rec.linger -= dt;
        rec.update(e, dt);
        continue;
      }
      if (rec.remove) rec.remove();
      this.live.delete(e);
    }
  }

  /** Whose doing an effect is, where it says so. */
  factionOf(e) {
    return e.faction || this.ctx.game.players[e.owner]?.faction;
  }

  spawn(e) {
    const wx = e.x / TILE;
    const wz = e.y / TILE;
    const visible = this.visibleAt(wx, wz);
    // What the elves push to a gate is no keg of powder.
    const spores = e.kind === 'keg' && this.factionOf(e) === 'elf';
    switch (e.type) {
      case 'corpse':
        return this.spawnCorpse(e, wx, wz);
      case 'rubble':
        return this.spawnRubble(e, wx, wz);
      case 'explosion':
        if (visible && !spores) this.burst(wx, wz, e.size || 2);
        return {};
      case 'blast':
        if (!visible) return {};
        return e.kind === 'keg' ? (spores ? sporeBlast : kegBlast)(this, e, wx, wz, seeded(Math.floor(e.x * 3 + e.y * 7))) : this.spawnBlast(e, wx, wz);
      case 'dust':
        if (visible) this.dust(wx, wz, e.size || 2);
        return {};
      case 'hit':
        if (visible) this.sparks(wx, wz);
        return {};
      case 'splash':
        if (!visible) return {};
        this.splash(wx, wz, Math.max(0.7, Math.min(1.6, e.size || 1)));
        return ripple(this, wx, wz, e.size || 1);
      case 'heal':
        return visible ? heal(this, e, wx, wz) : {};
      case 'warcry':
        return visible ? warcry(this, e, wx, wz) : {};
      case 'lightning':
        return visible ? lightning(this, e, wx, wz, seeded(Math.floor(e.x * 7 + e.y))) : {};
      case 'powder':
        return visible ? powder(this, e, wx, wz) : {};
      case 'flood':
        return flood(this, e, wx, wz);
      case 'mend':
        return visible ? mend(this, e, wx, wz) : {};
      case 'duck':
        return visible ? duck(this, e, wx, wz) : {};
      case 'lightfall':
        return visible ? lightfall(this, e, wx, wz, seeded(Math.floor(e.x * 7 + e.y))) : {};
      case 'frenzy':
        return visible ? frenzy(this, e, wx, wz) : {};
      case 'bones':
        return visible ? unearth(this, e, wx, wz) : {};
      case 'bark':
        return visible ? bark(this, e, wx, wz) : {};
      case 'lullaby':
        return visible ? lullaby(this, e, wx, wz, seeded(Math.floor(e.x * 7 + e.y))) : {};
      case 'hush':
        return visible ? hush(this, e, wx, wz, seeded(Math.floor(e.x * 7 + e.y))) : {};
      case 'bloom':
        return visible ? bloom(this, e, wx, wz, seeded(Math.floor(e.x * 7 + e.y))) : {};
      case 'volley':
        return visible ? volley(this, e, wx, wz, seeded(Math.floor(e.x * 7 + e.y))) : {};
      case 'mire':
        // It lasts, so somebody may come upon it later.
        return mire(this, e, wx, wz, seeded(Math.floor(e.x * 3 + e.y)));
      default:
        return {};
    }
  }

  decal(color, opacity) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      map: this.blot,
      transparent: true,
      opacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const mesh = new THREE.Mesh(this.decalGeo, mat);
    mesh.renderOrder = 3;
    return mesh;
  }

  /** Water thrown up at (wx, wz). */
  splash(wx, wz, size) {
    splash(this, wx, wz, size);
  }

  spawnCorpse(e, wx, wz) {
    const { heightAt, palette } = this.ctx;
    const def = UNITS[e.unitType];
    const owner = e.owner ?? PLAYER;
    const faction = this.factionOf(e) || this.ctx.game.players[owner]?.faction;
    const spill = faction === 'elf' ? sighOut : spillKeg;
    const end = def?.moves === 'sea' ? sinkShip : def?.moves === 'air' ? dropFlyer : e.unitType === 'catapult' ? breakUp : e.unitType === 'barrow' ? spill : null;
    if (end) return end(this, e, wx, wz, seeded(Math.floor(e.x * 5 + e.y * 11)));
    if (e.unitType === 'bones') return boneHeap(this, e, wx, wz, seeded(Math.floor(e.x * 5 + e.y * 11)), teamColors(owner).main);
    const holder = new THREE.Group();
    const kind = [e.unitType || 'footman', owner];
    const body = this.ctx.layers.units.still?.(...kind, faction) ?? createUnitModel(...kind, palette, faction);
    const big = e.unitType === 'knight';
    // Lie the model on its side, turned a little at random.
    body.rotation.set(0, 0, (e.facing || 1) > 0 ? -Math.PI / 2 : Math.PI / 2);
    body.position.y = big ? 0.32 : 0.14;
    holder.add(body);
    const stain = this.decal(0x5a0c0c, 0.6);
    stain.scale.set(big ? 1.1 : 0.75, 1, big ? 1.1 : 0.75);
    stain.position.y = 0.02;
    holder.add(stain);
    holder.rotation.y = (((e.x * 13 + e.y * 7) % 100) / 100) * Math.PI * 2;
    const ground = heightAt(wx, wz);
    holder.position.set(wx, ground, wz);
    this.group.add(holder);
    return {
      update: (fx) => {
        holder.visible = this.visibleAt(wx, wz);
        // Sink into the ground over the last four seconds.
        const left = fx.life - fx.t;
        const sink = left < 4 ? (4 - left) / 4 : 0;
        body.position.y = (big ? 0.32 : 0.14) - sink * 0.7;
        stain.material.opacity = 0.6 * (1 - sink);
      },
      remove: () => {
        holder.removeFromParent();
        stain.material.dispose();
      },
    };
  }

  spawnRubble(e, wx, wz) {
    const { heightAt, palette } = this.ctx;
    if (isWet(this.ctx, wx, wz)) return floatingRubble(this, e, wx, wz, seeded(Math.floor(e.x * 31 + e.y * 17)));
    const size = e.size || 2;
    const holder = new THREE.Group();
    const n = Math.round(size * size * 3);
    const stones = new THREE.InstancedMesh(this.chunkGeo, palette.matte, n);
    const beams = new THREE.InstancedMesh(this.timberGeo, palette.matte, Math.ceil(n / 3));
    const rnd = seeded(Math.floor(e.x * 31 + e.y * 17));
    const m = this._m;
    const q = this._q;
    const s = this._s;
    const p = this._v;
    // On a shore the stones that would land in the sea are gone, and planks float there.
    const dry = (px, pz) => (isWet(this.ctx, wx + px, wz + pz) ? 0 : 1);
    let wet = false;
    for (let i = 0; i < n; i++) {
      const px = (rnd(i) - 0.5) * size * 0.9;
      const pz = (rnd(i + 99) - 0.5) * size * 0.9;
      const sc = (0.5 + rnd(i + 7) * 1.1) * dry(px, pz);
      wet ||= !sc;
      q.setFromEuler(new THREE.Euler(rnd(i + 3) * 3, rnd(i + 5) * 6, rnd(i + 9) * 3));
      m.compose(p.set(px, heightAt(wx + px, wz + pz) - heightAt(wx, wz) + 0.04, pz), q, s.set(sc, sc, sc));
      stones.setMatrixAt(i, m);
      stones.setColorAt(i, this._c.setScalar(0.55 + rnd(i + 11) * 0.45));
    }
    for (let i = 0; i < beams.count; i++) {
      const px = (rnd(i + 300) - 0.5) * size * 0.8;
      const pz = (rnd(i + 400) - 0.5) * size * 0.8;
      q.setFromEuler(new THREE.Euler(rnd(i + 500) * 0.5, rnd(i + 600) * 6, rnd(i + 700) * 0.6));
      const sc = (0.8 + rnd(i + 800) * 1.4) * dry(px, pz);
      m.compose(p.set(px, heightAt(wx + px, wz + pz) - heightAt(wx, wz) + 0.06, pz), q, s.set(sc, sc ? 1 : 0, sc ? 1 : 0));
      beams.setMatrixAt(i, m);
      beams.setColorAt(i, this._c.setScalar(0.35 + rnd(i + 900) * 0.4));
    }
    stones.castShadow = true;
    stones.receiveShadow = true;
    beams.castShadow = true;
    const scorch = this.decal(0x14100c, 0.75);
    scorch.scale.set(size * 1.25, 1, size * 1.25);
    scorch.position.y = 0.02;
    holder.add(stones, beams, scorch);
    holder.position.set(wx, heightAt(wx, wz), wz);
    this.group.add(holder);
    s.set(1, 1, 1);
    const afloat = wet ? flotsam(this, wx, wz, size * 0.5, Math.round(size * 7), rnd, null) : null;
    return {
      update: (fx) => {
        const left = fx.life - fx.t;
        const fade = left < 8 ? (8 - left) / 8 : 0;
        afloat?.update(fx.t, fade);
        stones.position.y = -fade * 0.35;
        beams.position.y = -fade * 0.35;
        scorch.material.opacity = 0.75 * (1 - fade);
        // Smoulder for a while after the collapse.
        if (fx.t < 12 && Math.random() < 0.12 && this.visibleAt(wx, wz)) {
          this.ctx.particles.smoke.emit({
            x: wx + (Math.random() - 0.5) * size * 0.7,
            y: holder.position.y + 0.2,
            z: wz + (Math.random() - 0.5) * size * 0.7,
            vy: 0.5,
            vx: 0.15,
            life: 2.5,
            size: 0.5,
            size1: 1.4,
            color: [0.25, 0.23, 0.21, 0.5],
            color1: [0.35, 0.33, 0.3, 0],
            drag: 0.3,
          });
        }
      },
      remove: () => {
        afloat?.remove();
        holder.removeFromParent();
        stones.dispose();
        beams.dispose();
        scorch.material.dispose();
      },
    };
  }

  burst(wx, wz, size) {
    const { glow, smoke, spark } = this.ctx.particles;
    const y = this.ctx.surfaceAt(wx, wz);
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * size * 0.45;
      glow.emit({
        x: wx + Math.cos(a) * r,
        y: y + 0.2 + Math.random() * size * 0.5,
        z: wz + Math.sin(a) * r,
        vx: Math.cos(a) * 1.4,
        vy: 1.5 + Math.random() * 2.5,
        vz: Math.sin(a) * 1.4,
        life: 0.5 + Math.random() * 0.6,
        size: 0.8 + Math.random() * 0.9,
        size1: 0.2,
        color: [1, 0.62, 0.22, 1],
        color1: [0.9, 0.2, 0.05, 0],
        drag: 2,
      });
    }
    for (let i = 0; i < 30; i++) {
      smoke.emit({
        x: wx + (Math.random() - 0.5) * size,
        y: y + 0.4 + Math.random() * 0.8,
        z: wz + (Math.random() - 0.5) * size,
        vx: (Math.random() - 0.5) * 0.6,
        vy: 0.9 + Math.random() * 1.4,
        vz: (Math.random() - 0.5) * 0.6,
        life: 2.2 + Math.random() * 1.6,
        size: 0.9,
        size1: 2.6,
        color: [0.18, 0.16, 0.14, 0.75],
        color1: [0.4, 0.38, 0.35, 0],
        drag: 0.4,
      });
    }
    for (let i = 0; i < 34; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * 3.5;
      spark.emit({
        x: wx,
        y: y + 0.6,
        z: wz,
        vx: Math.cos(a) * sp,
        vy: 2.5 + Math.random() * 4,
        vz: Math.sin(a) * sp,
        life: 0.8 + Math.random() * 0.7,
        size: 0.14,
        size1: 0.06,
        color: [1, 0.85, 0.5, 1],
        color1: [1, 0.4, 0.1, 0],
        gravity: 9,
      });
    }
  }

  /** A shot going off: what BURSTS says, a shock ring as wide as the damage, flying bits and a scorch. */
  spawnBlast(e, wx, wz) {
    const { surfaceAt } = this.ctx;
    const size = e.size || 1.4;
    const ground = surfaceAt(wx, wz);
    const wet = isWet(this.ctx, wx, wz);
    const burst = BURSTS[e.kind] || BURSTS.shell;
    if (wet) this.splash(wx, wz, 0.9);
    burst.go(this, wx, wz, size, wet);
    const bits = this.fling(this.blastBits(Math.round(Math.min(40, size * 12)), e), wx, wz, { radius: size * 0.22, rise: 0.15, speed: 1.1 + size * 0.5, lift: 3.6, life: 1.15, ...burst.flight });
    const shock = new THREE.Mesh(this.ringGeo, overlayMaterial(burst.ring, 0.9));
    shock.position.set(wx, ground + 0.12, wz);
    shock.renderOrder = 6;
    this.group.add(shock);
    let scorch = null;
    if (!wet) {
      scorch = this.decal(burst.scorch, 0.8);
      scorch.scale.set(size * 1.7, 1, size * 1.7);
      scorch.rotation.y = wx * 7 + wz * 3;
      scorch.position.set(wx, ground + 0.03, wz);
      this.group.add(scorch);
    }
    let t = 0;
    return {
      linger: 4.4,
      update: (fx, dt) => {
        t += dt;
        const k = Math.min(1, t / 0.32);
        const r = size * (0.25 + 0.75 * (1 - (1 - k) ** 2));
        shock.scale.set(r, 1, r);
        shock.material.opacity = 0.9 * (1 - k);
        shock.visible = k < 1;
        if (t < 1.3) bits.update(fx, dt);
        if (!wet) burst.after?.(this, wx, wz, size, t, dt);
        if (scorch) scorch.material.opacity = 0.8 * Math.min(1, Math.max(0, (5 - t) / 2.5));
      },
      remove: () => {
        bits.remove();
        shock.removeFromParent();
        shock.material.dispose();
        scorch?.removeFromParent();
        scorch?.material.dispose();
      },
    };
  }

  /** Clods of earth, splinters at sea or whatever the shot was made of, as the instanced pieces `fling` throws. */
  blastBits(n, e) {
    const rnd = seeded(Math.floor(e.x + e.y * 3));
    const wet = isWet(this.ctx, e.x / TILE, e.y / TILE);
    const own = BURSTS[e.kind]?.bits;
    if (own && !wet) return own(this, n);
    if (wet) n = Math.ceil(n / 2);
    const mesh = new THREE.InstancedMesh(wet ? this.timberGeo : this.chunkGeo, this.ctx.palette.matte, n);
    const [pale, dark] = wet ? [0xffffff, 0xa89880] : [0xb98350, 0x7d6245];
    for (let i = 0; i < n; i++) mesh.setColorAt(i, this._c.set(rnd(i) < 0.6 ? pale : dark));
    return { meshes: [mesh], count: n, at: (i) => [mesh, i], scale: wet ? [0.3, 0.4] : [0.35, 0.65] };
  }

  /**
   * Throws instanced pieces out of (wx, wz): they fly, bounce, settle and
   * shrink away within `life` seconds. `each(position, i, dt, t)` is told where
   * every piece has got to. Returns { update, remove }.
   */
  fling({ meshes, count, at, scale = [1, 0] }, wx, wz, { radius, rise, speed, lift, life, each }) {
    const ground = this.ctx.surfaceAt(wx, wz) + 0.08;
    const rnd = seeded(Math.floor(wx * 32 + wz * 96));
    const bits = [];
    for (let i = 0; i < count; i++) {
      const a = rnd(i) * Math.PI * 2;
      const v = speed * (0.4 + rnd(i + 50));
      const r = radius * rnd(i + 9);
      bits.push({
        p: new THREE.Vector3(wx + Math.cos(a) * r, ground + rnd(i + 11) * rise, wz + Math.sin(a) * r),
        v: new THREE.Vector3(Math.cos(a) * v, lift * (0.65 + rnd(i + 70)), Math.sin(a) * v),
        r: new THREE.Euler(rnd(i + 1) * 6, rnd(i + 2) * 6, rnd(i + 3) * 6),
        w: (rnd(i + 4) - 0.5) * 14,
        s: scale[0] + scale[1] * rnd(i + 21),
      });
    }
    for (const m of meshes) {
      m.castShadow = true;
      m.frustumCulled = false;
      this.group.add(m);
    }
    const size = new THREE.Vector3();
    let t = 0;
    return {
      update: (fx, dt) => {
        t += dt;
        const shrink = Math.min(1, Math.max(0.001, (life - t) / 0.25));
        bits.forEach((b, i) => {
          b.v.y -= 11 * dt;
          b.p.addScaledVector(b.v, dt);
          if (b.p.y < ground) {
            b.p.y = ground;
            b.v.y *= -0.35;
            b.v.x *= 0.6;
            b.v.z *= 0.6;
            b.w *= 0.4;
          }
          b.r.x += b.w * dt;
          b.r.z += b.w * 0.7 * dt;
          each?.(b.p, i, dt, t);
          const [mesh, k] = at(i);
          mesh.setMatrixAt(k, this._m.compose(b.p, this._q.setFromEuler(b.r), size.setScalar(b.s * shrink)));
        });
        for (const m of meshes) m.instanceMatrix.needsUpdate = true;
      },
      remove: () => {
        for (const m of meshes) {
          m.removeFromParent();
          m.dispose();
        }
      },
    };
  }

  /** Fire, smoke and `earth` (0..1); `hot` and `ember` tint the flames as they cool. */
  blast(wx, wz, size, hot = [1, 0.66, 0.24, 1], ember = [0.85, 0.16, 0.04, 0], earth = 1) {
    const { glow, smoke, spark } = this.ctx.particles;
    const y = this.ctx.surfaceAt(wx, wz);
    const many = Math.min(2.5, Math.max(0.6, size / 1.4));
    const around = (r) => {
      const a = Math.random() * Math.PI * 2;
      return [Math.cos(a), Math.sin(a), Math.sqrt(Math.random()) * r];
    };
    glow.emit({ x: wx, y: y + 0.35, z: wz, life: 0.16, size: size * 1.9, size1: size, color: [1, 0.85, 0.55, 0.9], color1: [1, 0.5, 0.15, 0] });
    for (let i = 0; i < 26 * many; i++) {
      const [cx, cz, r] = around(size * 0.45);
      const v = 0.8 + Math.random() * 1.8;
      glow.emit({
        x: wx + cx * r,
        y: y + 0.15 + Math.random() * 0.35,
        z: wz + cz * r,
        vx: cx * v,
        vy: 1 + Math.random() * 2.6,
        vz: cz * v,
        life: 0.28 + Math.random() * 0.34,
        size: size * (0.45 + Math.random() * 0.35),
        size1: 0.12,
        color: hot,
        color1: ember,
        drag: 2.5,
      });
    }
    for (let i = 0; i < 16 * many; i++) {
      const [cx, cz, r] = around(size * 0.6);
      smoke.emit({
        x: wx + cx * r,
        y: y + 0.25 + Math.random() * 0.5,
        z: wz + cz * r,
        vx: cx * 0.7,
        vy: 0.7 + Math.random() * 1.3,
        vz: cz * 0.7,
        life: 0.9 + Math.random() * 0.9,
        size: size * 0.35,
        size1: size * 0.95,
        color: [0.2, 0.17, 0.14, 0.7],
        color1: [0.46, 0.43, 0.39, 0],
        drag: 0.9,
      });
    }
    // Earth thrown up in a crown.
    for (let i = 0; i < 26 * many * earth; i++) {
      const [cx, cz] = around(1);
      const v = size * (0.7 + Math.random() * 1.1);
      const shade = 0.75 + Math.random() * 0.4;
      smoke.emit({
        x: wx + cx * 0.2,
        y: y + 0.1,
        z: wz + cz * 0.2,
        vx: cx * v,
        vy: 2.6 + Math.random() * 3.2,
        vz: cz * v,
        life: 0.6 + Math.random() * 0.4,
        size: 0.12 + Math.random() * 0.14,
        size1: 0.3,
        color: [0.36 * shade, 0.24 * shade, 0.13 * shade, 1],
        color1: [0.42 * shade, 0.3 * shade, 0.18 * shade, 0],
        gravity: 9,
      });
    }
    for (let i = 0; i < 18 * many; i++) {
      const [cx, cz] = around(1);
      const v = 1.6 + Math.random() * 3;
      spark.emit({
        x: wx,
        y: y + 0.3,
        z: wz,
        vx: cx * v,
        vy: 2 + Math.random() * 3.4,
        vz: cz * v,
        life: 0.45 + Math.random() * 0.4,
        size: 0.13,
        size1: 0.04,
        color: [1, 0.85, 0.5, 1],
        color1: [1, 0.4, 0.1, 0],
        gravity: 9,
      });
    }
  }

  dust(wx, wz, size) {
    const [near, far] = this.ctx.look.cloud;
    if (isWet(this.ctx, wx, wz)) return this.splash(wx, wz, Math.min(1.3, size * 0.5));
    const y = this.ctx.surfaceAt(wx, wz);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const r = size * 0.55;
      this.ctx.particles.smoke.emit({
        x: wx + Math.cos(a) * r,
        y: y + 0.15,
        z: wz + Math.sin(a) * r,
        vx: Math.cos(a) * 1.2,
        vy: 0.35,
        vz: Math.sin(a) * 1.2,
        life: 1.2 + Math.random() * 0.5,
        size: 0.5,
        size1: 1.3,
        color: [...near, 0.6],
        color1: [...far, 0],
        drag: 2.2,
      });
    }
  }

  sparks(wx, wz) {
    // The game only says where; if a flyer is there, it was the one hit.
    const up = this.ctx.game.units.find((u) => u.def.moves === 'air' && !u.dead && Math.abs(u.x / TILE - wx) < 0.45 && Math.abs(u.y / TILE - wz) < 0.45);
    const y = (up ? this.ctx.baseOf(up) : this.ctx.surfaceAt(wx, wz)) + 0.5;
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * Math.PI * 2;
      this.ctx.particles.spark.emit({
        x: wx,
        y,
        z: wz,
        vx: Math.cos(a) * 1.8,
        vy: 1 + Math.random() * 1.5,
        vz: Math.sin(a) * 1.8,
        life: 0.25 + Math.random() * 0.15,
        size: 0.12,
        size1: 0.04,
        color: [1, 0.95, 0.7, 1],
        color1: [1, 0.6, 0.2, 0],
        gravity: 6,
      });
    }
  }

  // ---- selection ---------------------------------------------------------------

  frameGeo(size) {
    const frame = (grow, width) => frameGeometry(size + grow, width);
    if (!this.frameGeos[size]) this.frameGeos[size] = this.own(this.outline ? merge([shaded(frame(0.3, 0.09), 1), shaded(frame(0.37, 0.035), 0.03), shaded(frame(0.12, 0.035), 0.03)]) : frame(0.3, 0.09));
    return this.frameGeos[size];
  }

  syncSelection(frame, clock) {
    const { game, siteHeight, baseOf } = this.ctx;
    let nr = 0;
    let nf = 0;
    const pulse = 1 + Math.sin(clock * 5) * 0.035;
    const show = (e, hover) => {
      if (!e || e.dead || !this.ctx.visible(e)) return;
      const kind = e.owner === this.ctx.game.localPlayer ? 'own' : e.owner === NEUTRAL ? 'neutral' : this.ctx.game.isAlly(e.owner, this.ctx.game.localPlayer) ? 'ally' : 'foe';
      const mat = this.selMats[hover ? `${kind}Hover` : kind];
      if (e.kind === 'building') {
        let mesh = this.framePool[nf];
        if (!mesh) {
          mesh = new THREE.Mesh(this.frameGeo(e.size), mat);
          mesh.renderOrder = 5;
          this.framePool.push(mesh);
          this.group.add(mesh);
        }
        nf++;
        mesh.geometry = this.frameGeo(e.size);
        mesh.material = mat;
        const cx = e.x + e.size / 2;
        const cz = e.y + e.size / 2;
        mesh.position.set(cx, siteHeight(e.x, e.y, e.size) + 0.06, cz);
        mesh.visible = true;
      } else {
        let mesh = this.ringPool[nr];
        if (!mesh) {
          mesh = new THREE.Mesh(this.selRings[0], mat);
          mesh.renderOrder = 5;
          this.ringPool.push(mesh);
          this.group.add(mesh);
        }
        nr++;
        mesh.material = mat;
        const r = this.ctx.layers.units.metrics(e).radius * 1.25 * (hover ? 1 : pulse);
        const x = e.x / TILE;
        const z = e.y / TILE;
        mesh.geometry = this.selRings[r > 0.8 ? 1 : 0];
        mesh.scale.set(r, 1, r);
        mesh.position.set(x, baseOf(e) + 0.05, z);
        mesh.visible = true;
      }
    };
    for (const id of frame.selection) show(game.get(id), false);
    if (frame.hover && !frame.selection.has(frame.hover.id)) show(frame.hover, true);
    for (let i = nr; i < this.ringPool.length; i++) this.ringPool[i].visible = false;
    for (let i = nf; i < this.framePool.length; i++) this.framePool[i].visible = false;
  }

  // ---- command markers -----------------------------------------------------------

  syncMarkers(frame) {
    const { surfaceAt } = this.ctx;
    const list = (frame.markers || []).filter((m) => m.t >= 0);
    for (let i = 0; i < list.length; i++) {
      const mk = list[i];
      let mesh = this.markerPool[i];
      if (!mesh) {
        mesh = new THREE.Mesh(this.selRings[0], this.own(overlayMaterial(0xffffff, 1)));
        mesh.material.vertexColors = this.outline;
        mesh.renderOrder = 6;
        this.markerPool.push(mesh);
        this.group.add(mesh);
      }
      const k = Math.min(1, mk.t / mk.life);
      const x = mk.x / TILE;
      const z = mk.y / TILE;
      const r = 0.55 * (mk.size || 1) * (1 - k * 0.65);
      mesh.scale.set(r, 1, r);
      mesh.position.set(x, surfaceAt(x, z) + 0.06, z);
      mesh.material.color.set(mk.color);
      mesh.material.opacity = 1 - k * k;
      mesh.visible = true;
    }
    for (let i = list.length; i < this.markerPool.length; i++) this.markerPool[i].visible = false;
  }

  // ---- rally point ------------------------------------------------------------------

  syncRally(frame, clock) {
    const { game, surfaceAt } = this.ctx;
    let b = null;
    if (frame.selection.size === 1) {
      const e = game.get(frame.selection.values().next().value);
      if (e && e.kind === 'building' && e.owner === this.ctx.game.localPlayer && e.rally) b = e;
    }
    if (!b) {
      this.flag.visible = false;
      this.dots.count = 0;
      return;
    }
    const fx = b.rally.x + 0.5;
    const fz = b.rally.y + 0.5;
    this.flag.position.set(fx, surfaceAt(fx, fz), fz);
    this.flag.visible = true;
    this.flagCloth.rotation.y = Math.sin(clock * 4) * 0.25;
    // A marching trail of dots from the building to the flag.
    const sx = b.x + b.size / 2;
    const sz = b.y + b.size / 2;
    const len = Math.hypot(fx - sx, fz - sz);
    const step = 0.45;
    const n = Math.min(this.dots.instanceMatrix.count, Math.floor(len / step));
    const offset = (clock * 1.2) % step;
    const m = this._m;
    for (let i = 0; i < n; i++) {
      const t = Math.min(1, (i * step + offset) / len);
      const x = sx + (fx - sx) * t;
      const z = sz + (fz - sz) * t;
      m.makeTranslation(x, surfaceAt(x, z) + 0.06, z);
      this.dots.setMatrixAt(i, m);
    }
    this.dots.count = n;
    this.dots.instanceMatrix.needsUpdate = true;
  }

  // ---- building placement preview ------------------------------------------------------

  /** The see-through model of a building the local player is placing. */
  ghost(type) {
    const { game, palette } = this.ctx;
    const owner = game.localPlayer;
    const faction = game.players[owner]?.faction || 'human';
    const key = `${faction}:${type}:${owner}`;
    if (!this.ghosts[key]) {
      const obj = createBuildingModel(type, owner, palette, faction);
      obj.traverse((o) => {
        if (o.isMesh) {
          o.material = this.ghostMat;
          o.castShadow = false;
          o.receiveShadow = false;
          o.renderOrder = 7;
        }
      });
      obj.visible = false;
      this.group.add(obj);
      this.ghosts[key] = obj;
    }
    return this.ghosts[key];
  }

  syncPlacement(frame, clock) {
    const pl = frame.placement;
    const g = pl && BUILDINGS[pl.type] ? this.ghost(pl.type) : null;
    if (this.ghostShown && this.ghostShown !== g) this.ghostShown.visible = false;
    this.ghostShown = g;
    if (!g) {
      this.tileQuads.count = 0;
      return;
    }
    const { surfaceAt, siteHeight } = this.ctx;
    const size = BUILDINGS[pl.type].size;
    const cx = pl.x + size / 2;
    const cz = pl.y + size / 2;
    g.position.set(cx, siteHeight(pl.x, pl.y, size), cz);
    g.visible = true;
    let bad = false;
    let n = 0;
    const m = this._m;
    for (const { x, y } of pl.cells || [pl]) {
      for (let i = 0; i < size * size; i++) {
        const tx = x + (i % size);
        const ty = y + Math.floor(i / size);
        const ok = pl.tileOk(tx, ty);
        if (!ok) bad = true;
        m.makeTranslation(tx + 0.5, surfaceAt(tx + 0.5, ty + 0.5) + 0.05, ty + 0.5);
        this.tileQuads.setMatrixAt(n, m);
        this.tileQuads.setColorAt(n, this._c.set(`rgb(${ok ? SIGNAL.good : SIGNAL.bad})`));
        n++;
      }
    }
    this.tileQuads.count = n;
    this.tileQuads.instanceMatrix.needsUpdate = true;
    if (this.tileQuads.instanceColor) this.tileQuads.instanceColor.needsUpdate = true;
    this.ghostMat.color.set(bad ? 0xff9d8a : 0x9dffb4);
    this.ghostMat.emissive.set(bad ? 0x8a2a1e : 0x2a8a3e);
    this.ghostMat.opacity = 0.5 + Math.sin(clock * 4) * 0.06;
  }

  dispose() {
    for (const rec of this.live.values()) if (rec.remove) rec.remove();
    this.live.clear();
    this.group.removeFromParent();
    for (const m of this.refilled) m.dispose();
    this.dots.dispose();
    this.tileQuads.dispose();
    for (const x of this.owned) x.dispose();
  }
}
