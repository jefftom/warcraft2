// The elves in the air for the brick style: a big soft moth with an archer on
// her back, and a dandelion seed with a scout on a swing under it. Each is one
// skinned mesh. The origin is the moth's belly and the seat of the swing; the
// layer hangs them well above the ground.

import * as THREE from 'three';
import { teamColors } from '../../../src/three/palette.js';
import { approach, inCombat, lerp, readiness, smooth } from '../../../src/three/unit-kit.js';
import { ELF, HAIR, Rig, aim, bar, bent, both, bowJoints, busy, drawBow, helper, hoop, leaf, placeOf, ribbed, ring } from './elf-unit-kit.js';
import { cyl, part, sphere } from './kit.js';
import { jointed } from './rigged.js';

const DUST = '#a37c57';
const DUST_DARK = '#6d4c35';
const FUR = '#f6ecd6';

// ---- Moth Rider --------------------------------------------------------------------------

/** A flat piece of wing cut along a smooth line through `points` ([x, z], for the right side `k` = 1). */
function membrane(points, k, color, y, thick, straight = 0) {
  const at = points.map(([x, z]) => new THREE.Vector2(x * k, -z));
  const shape = new THREE.Shape();
  shape.moveTo(at[0].x, at[0].y);
  // The first `straight` points are corners, as along a hinge.
  for (const p of at.slice(1, straight)) shape.lineTo(p.x, p.y);
  shape.splineThru([...at.slice(Math.max(1, straight)), at[0]]);
  return part(new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2), color, { y: y - thick / 2 });
}

/** An eye on a wing in team color, that looks at whoever is above. */
const eyeSpot = (x, y, z, r, tc) => [
  cyl(r, r, 0.034, 18, DUST_DARK, { x, y, z }),
  cyl(r * 0.88, r * 0.88, 0.04, 18, tc.main, { x, y, z }),
  cyl(r * 0.42, r * 0.42, 0.046, 12, '#2a1d2b', { x, y, z }),
  cyl(r * 0.15, r * 0.15, 0.052, 8, '#ffffff', { x: x + r * 0.16, y, z: z + r * 0.16 }),
];

const HINGE = 0.42;
const SADDLE = [0, 0.055, -0.03];
const PLUMP = 1.2;

function moth(tc) {
  const Y = 0.31;
  const shrink = (points, by, [cx, cz]) => points.map(([x, z]) => [cx + (x - cx) * by, cz + (z - cz) * by]);
  const inner = [[HINGE, 0.36], [HINGE, -0.13], [0.2, -0.13], [0, -0.09], [0, 0.1], [0.2, 0.27]];
  const outer = [[HINGE, -0.13], [HINGE, 0.36], [0.62, 0.44], [0.83, 0.44], [0.93, 0.3], [0.85, 0.08], [0.66, -0.08]];
  const hind = [[0, 0], [0.28, 0.02], [0.52, -0.08], [0.61, -0.28], [0.5, -0.47], [0.32, -0.53], [0.16, -0.42], [0.05, -0.2]];
  const wing = (k, side) => {
    const [x, z] = [k * 0.1, 0.1];
    const put = (geos) => geos.flat().map((g) => g.translate(x, 0, z));
    return {
      [`wing${side}`]: { at: [x, Y, z], parent: 'moth', geos: put([
        membrane(inner, k, DUST, Y, 0.024, 2),
        membrane([[HINGE, 0.28], [HINGE, -0.07], [0.2, -0.07], [0.05, -0.03], [0.05, 0.08], [0.2, 0.2]], k, FUR, Y, 0.032, 2),
        bar([0, Y, 0.09], [k * HINGE, Y, 0.35], 0.022, 0.018, DUST_DARK, 7),
        ...[0.12, 0.24].map((d) => bar([k * d, Y, -0.02], [k * (d + 0.12), Y, 0.2], 0.02, 0.02, DUST, 5)),
      ]) },
      [`tip${side}`]: { at: [x + k * HINGE, Y, z], parent: `wing${side}`, geos: put([
        membrane(outer, k, DUST, Y, 0.024, 2),
        membrane([[HINGE, -0.07], [HINGE, 0.28], ...shrink(outer.slice(2), 0.82, [0.6, 0.18])], k, FUR, Y, 0.032, 2),
        bar([k * HINGE, Y, 0.35], [k * 0.8, Y, 0.43], 0.018, 0.01, DUST_DARK, 7),
        eyeSpot(k * 0.655, Y, 0.185, 0.145, tc),
      ]) },
      [`hind${side}`]: { at: [x, Y - 0.03, z - 0.06], parent: 'moth', geos: put([
        membrane(hind, k, DUST_DARK, Y - 0.035, 0.022),
        membrane(shrink(hind, 0.84, [0.27, -0.22]), k, '#e6cfa6', Y - 0.035, 0.03),
        eyeSpot(k * 0.38, Y - 0.035, -0.27, 0.105, tc),
      ]) },
    };
  };
  const feeler = (k) => {
    const [from, dir] = [[k * 0.045, 0.33, 0.38], [k * 0.42, 0.62, 0.8]];
    const barbs = Array.from({ length: 6 }, (_, i) => both((s) => bar([0, -0.06 - i * 0.045, 0], [s * (0.062 - Math.abs(i - 2) * 0.011), -0.11 - i * 0.045, 0.01], 0.008, 0.004, DUST, 4)));
    return aim([bent([[0, 0, 0], [0, -0.17, -0.02], [0, -0.36, 0.03]], [0.013, 0.01, 0.003], DUST_DARK, 5, 5), ...barbs.flat()], from, dir);
  };
  return {
    ...jointed({
      moth: {
        at: [0, 0.25, 0.05],
        geos: [
          // A round furry chest and a striped, well-fed rest of her.
          sphere(0.165, FUR, { y: 0.22, z: 0.08, sz: 1.15 }, 18, 12),
          ...[[-0.1, 0.15, '#d9b98d'], [-0.2, 0.145, FUR], [-0.3, 0.128, '#d9b98d'], [-0.39, 0.102, FUR], [-0.465, 0.07, '#d9b98d']].map(([z, r, color], i) => sphere(r, color, { y: 0.21 - i * 0.012, z, sz: 0.72 }, 14, 9)),
          sphere(0.115, FUR, { y: 0.255, z: 0.3 }, 16, 11),
          // Eyes like buttons, a small face, and a collar any queen would like.
          ...both((k) => [
            sphere(0.058, '#241a22', { x: k * 0.075, y: 0.28, z: 0.36, sy: 1.1 }, 12, 9),
            sphere(0.015, '#ffffff', { x: k * 0.095, y: 0.31, z: 0.405 }, 6, 5),
            sphere(0.024, '#eba99c', { x: k * 0.055, y: 0.215, z: 0.396, sz: 0.5 }, 7, 5),
            ...feeler(k),
            ...[0.18, 0.08, -0.02].map((z, i) => bent([[k * 0.09, 0.12, z], [k * 0.17, 0.05, z + 0.03], [k * 0.12, -0.02, z + 0.02 - i * 0.03]], [0.018, 0.015, 0.006], DUST_DARK, 4, 5)),
          ]),
          ...ring(13, (a, i) => aim(cyl(0.05, 0.002, 0.15, 6, i % 2 ? '#ffffff' : FUR, { y: -0.055 }), [Math.sin(a) * 0.1, 0.25 + Math.cos(a) * 0.1, 0.19], [Math.sin(a), Math.cos(a), 0.55])).flat(),
          // A saddle cloth of two leaves in team color.
          ...both((k) => ribbed(0.3, 0.26, tc.main, tc.light, { from: 0.25, belly: 0.05, curl: -0.04, thick: 0.02, n: 5 }, { x: k * 0.08, y: 0.385, z: 0.02, ry: (k * Math.PI) / 2 }).map((g) => g.translate(-k * 0.08, -0.385, 0).rotateZ(k * 0.5).translate(k * 0.08, 0.385, 0))),
          sphere(0.11, ELF.leather, { y: 0.37, z: -0.01, sy: 0.4, sz: 1.15 }, 12, 7),
          hoop(0.166, 0.013, ELF.leather, { y: 0.215, z: 0.0 }),
        ].map((g) => g.translate(0, -0.25, -0.05).scale(PLUMP, PLUMP, PLUMP).translate(0, 0.25, 0.05)),
      },
      ...wing(-1, 'L'),
      ...wing(1, 'R'),
      ...helper('gal', {
        skin: '#8a5a3a',
        hair: HAIR.chestnut,
        shirt: tc.main,
        sleeve: ELF.cream,
        trousers: ELF.cream,
        short: true,
        look: 'calm',
        on: [leaf(0.15, 0.17, ELF.leather, { from: 0.15, belly: 0.03, fold: 0.03, thick: 0.02, n: 4 }, { y: 0.64, z: 0.07 }), cyl(0.045, 0.036, 0.24, 9, ELF.leather, { x: 0.02, y: 0.55, z: -0.115, rz: -0.45 }), ...[-0.02, 0.02, 0.06].map((d) => leaf(0.035, 0.07, d ? tc.light : ELF.cream, { thick: 0.012, n: 2 }, { x: 0.085 + d * 0.5, y: 0.76 - d * 0.3, z: -0.115 + d * 0.2, rz: -0.45 }))],
        hat: [hoop(0.098, 0.014, tc.main, { y: 0.8, z: 0, rx: 1.35 })],
        back: [bent([[0, 0.77, -0.09], [0, 0.7, -0.15], [0, 0.58, -0.14], [0, 0.47, -0.17]], [0.034, 0.036, 0.03, 0.004], HAIR.chestnut, 7, 7)],
      }),
      ...bowJoints(0.86, { wood: ELF.lightWood, tip: ELF.gold, grip: tc.main, r: 0.015, arrow: tc.light }),
    }),
    height: 0.95,
    radius: 0.6,
  };
}

const BOW = { rest: -0.084, half: 0.42 };
const mix = (from, to, k) => from.map((v, i) => lerp(v, to[i], k));

export class MothFigure extends Rig {
  constructor(layer, key, u) {
    super(layer, key, u, airModel('flyer', u.owner), 6);
    this.phase = this.seed;
    this.guard = 0;
    this.bank = 0;
    this.pitch = 0;
    this.lastYaw = null;
  }

  /** Sets the wings for a point in the beat; `power` 0..1 scales the stroke. */
  flap(phase, power = 1) {
    const { bones: b } = this;
    const a = Math.sin(phase) * power;
    for (const [side, s] of [['L', -1], ['R', 1]]) {
      b[`wing${side}`].rotation.set(-0.1 * Math.cos(phase) * power, 0, s * (0.2 + 0.55 * a));
      b[`tip${side}`].rotation.z = s * (0.02 + 0.5 * Math.sin(phase - 1.1) * power);
      b[`hind${side}`].rotation.set(0.05, 0, s * (0.05 + 0.45 * Math.sin(phase - 0.55) * power));
    }
    return a;
  }

  update(u, dt, clock) {
    const { bones: b } = this;
    const t = clock + this.seed;
    this.struck(u, dt);
    const { since } = this;
    this.go = approach(this.go, u.moving ? 1 : 0, dt * 3);
    this.guard = approach(this.guard, inCombat(u) || since < 0.9 ? 1 : 0, dt * 6);
    // Slow, soft strokes, and she bobs with each.
    this.phase += dt * (3.6 + this.go * 2);
    const a = this.flap(this.phase);
    this.body.position.y = -a * 0.085 + Math.sin(t * 0.8) * 0.05;
    this.pitch += ((u.moving ? 0.14 : -0.05) + (u.flash > 0 ? -0.2 : 0) - this.pitch) * Math.min(1, dt * 5);
    // Lean into turns.
    const dYaw = this.lastYaw === null ? 0 : Math.atan2(Math.sin(this.yaw - this.lastYaw), Math.cos(this.yaw - this.lastYaw));
    this.lastYaw = this.yaw;
    const lean = dt > 0 ? Math.max(-0.45, Math.min(0.45, (-dYaw / dt) * 0.12)) : 0;
    this.bank += (lean - this.bank) * Math.min(1, dt * 5);
    this.body.rotation.set(this.pitch, 0, this.bank + Math.sin(t * 0.6) * 0.04);

    // One hand in her fur and the bow at rest, or a shot over her head.
    const drawn = readiness(u, 0.55);
    const { guard } = this;
    const loose = since < 0.45 ? 1 - smooth((since - 0.2) / 0.25) : 0;
    const bow = mix([-0.22, 0.52 + a * 0.02, 0.14], [-0.02, 0.62, 0.27], smooth(guard));
    const right = mix(mix([0.06, 0.42, 0.2], [0.08, 0.62, 0.02], smooth(guard)), [0.05, 0.635, -0.035], drawn);
    busy(b, 'gal', SADDLE, right, bow, { lean: 0.06 + this.go * 0.12 - guard * 0.08, face: guard * 0.55, turn: -guard * 0.5, nod: guard * 0.12, sit: 0.7, astride: 0.75, wave: 0.12 + this.go * 0.6 + a * 0.08 });
    if (loose > 0) b.galHead.rotation.x += loose * 0.06;
    b.tool.position.set(...bow);
    b.tool.rotation.set(lerp(1.0, 0, smooth(guard)), 0, lerp(0.35, 0.12, guard));
    drawBow(b, BOW, bow, right, drawn > 0.35 && since > 0.3, since);
  }
}

// ---- Dandelion Drifter ----------------------------------------------------------------------

const KNOT = 0.86; // where the ropes of the swing meet, under the seed
const SEAT = [0, -0.33, 0];

/** One hair of the parachute, from the middle outward and up, with a star of finer hairs at its end. */
function hair(a, len, rise, tip) {
  const dir = [Math.sin(a) * Math.cos(rise), Math.sin(rise), Math.cos(a) * Math.cos(rise)];
  const star = new THREE.Shape(ring(14, (b, i) => new THREE.Vector2(Math.sin(b) * (i % 2 ? 0.024 : 0.088), Math.cos(b) * (i % 2 ? 0.024 : 0.088))));
  // The stars face up rather than outward: they are seen from there.
  const fluff = part(new THREE.ExtrudeGeometry(star, { depth: 0.012, bevelEnabled: false }).rotateX(-Math.PI / 2), tip, { rx: Math.cos(a) * (0.9 - rise), rz: -Math.sin(a) * (0.9 - rise) });
  return [bar([dir[0] * 0.04, 1.27, dir[2] * 0.04], [dir[0] * len, 1.27 + dir[1] * len, dir[2] * len], 0.0085, 0.006, '#ffffff', 4), fluff.translate(dir[0] * len, 1.27 + dir[1] * len, dir[2] * len)];
}

function dandelion(tc) {
  const ribbon = (i) => {
    const a = i * 2.1 + 0.6;
    const [x, z] = [Math.sin(a) * 0.045, Math.cos(a) * 0.045];
    return {
      [`ribbon${i}`]: { at: [x, 1.13, z], parent: 'seed', geos: [leaf(0.085, 0.4, i === 1 ? tc.light : tc.main, { from: 0.12, widest: 0.9, belly: 0.04, thick: 0.014, n: 5 }, { x, y: 1.13, z, ry: a })] },
      [`end${i}`]: { at: [x, 0.76, z], parent: `ribbon${i}`, geos: [leaf(0.09, 0.36, i === 1 ? tc.light : tc.main, { from: 0.4, widest: 0.5, belly: -0.05, thick: 0.014, n: 5 }, { x, y: 0.775, z, ry: a })] },
    };
  };
  return {
    ...jointed({
      seed: {
        at: [0, KNOT, 0],
        geos: [
          // The seed with its little hooks, the stalk, and the parachute around a button in team color.
          bent([[0, 0.8, 0], [0, 0.87, 0], [0, 1.0, 0], [0, 1.08, 0]], [0.01, 0.052, 0.06, 0.018], '#8a5f36', 8, 9),
          ...ring(7, (a) => aim(cyl(0.013, 0.001, 0.05, 4, '#a97a48', { y: -0.02 }), [Math.sin(a) * 0.05, 1.0, Math.cos(a) * 0.05], [Math.sin(a), 0.8, Math.cos(a)])).flat(),
          cyl(0.016, 0.02, 0.24, 7, '#d8c48f', { y: 1.17 }),
          hoop(0.03, 0.016, tc.main, { y: 1.13, rx: Math.PI / 2 }),
          ...ring(18, (a, i) => hair(a, i % 2 ? 0.47 : 0.53, i % 2 ? 0.42 : 0.12, i % 3 ? '#ffffff' : tc.light)).flat(),
          ...ring(11, (a) => hair(a, 0.36, 0.62, '#ffffff'), 0.2).flat(),
          ...ring(5, (a) => hair(a, 0.27, 1.1, '#ffffff')).flat(),
          sphere(0.085, tc.main, { y: 1.285, sy: 0.55 }, 14, 8),
          cyl(0.03, 0.03, 0.03, 10, tc.light, { y: 1.335 }),
        ],
      },
      ...ribbon(0),
      ...ribbon(1),
      ...ribbon(2),
      swing: {
        at: [0, 0, 0],
        geos: [
          ...both((k) => [bar([k * 0.15, -0.01, 0], [k * 0.018, KNOT, 0], 0.011, 0.011, '#e8dcc0', 5), sphere(0.022, tc.main, { x: k * 0.15, y: -0.02 }, 7, 5)]),
          cyl(0.02, 0.02, 0.3, 8, ELF.wood, { rz: Math.PI / 2, y: -0.022 }),
          ...ribbed(0.28, 0.32, ELF.leaf, ELF.moss, { from: 0.1, belly: 0.03, thick: 0.02, n: 4 }, { y: -0.012, z: -0.15, rx: -Math.PI / 2 }),
        ],
      },
      ...helper('gal', {
        skin: '#e8b48d',
        hair: HAIR.copper,
        shirt: tc.main,
        sleeve: ELF.cream,
        trousers: ELF.leather,
        short: true,
        look: 'cheerful',
        freckles: true,
        // An acorn's cup makes a good helmet.
        hat: [part(new THREE.SphereGeometry(0.107, 16, 6, 0, Math.PI * 2, 0, 1.35), '#7d5733', { y: 0.785, z: -0.012, rx: -0.12 }), hoop(0.104, 0.014, ELF.darkWood, { y: 0.802, z: -0.012, rx: Math.PI / 2 - 0.12 }), cyl(0.016, 0.02, 0.05, 7, ELF.wood, { y: 0.905, z: -0.02, rx: 0.2 })],
        back: [bent([[0, 0.72, -0.08], [0.01, 0.66, -0.12], [0, 0.55, -0.12]], [0.03, 0.032, 0.004], HAIR.copper, 5, 7)],
      }),
      glass: { at: [0, 0, 0], geos: [cyl(0.019, 0.022, 0.12, 9, ELF.leather, { z: 0.06, rx: Math.PI / 2 }), cyl(0.026, 0.028, 0.12, 9, ELF.gold, { z: 0.17, rx: Math.PI / 2 }), cyl(0.035, 0.031, 0.025, 10, ELF.gold, { z: 0.235, rx: Math.PI / 2 }), cyl(0.026, 0.026, 0.006, 10, '#bfe6ee', { z: 0.25, rx: Math.PI / 2 })] },
    }),
    height: 1.55,
    radius: 0.5,
  };
}

const _eye = new THREE.Vector3();

export class DandelionFigure extends Rig {
  constructor(layer, key, u) {
    super(layer, key, u, airModel('scout', u.owner), 3);
    this.spin = this.seed;
  }

  update(u, dt, clock) {
    const { bones: b } = this;
    const t = clock + this.seed;
    this.go += ((u.moving ? 1 : 0) - this.go) * Math.min(1, dt * 1.8);
    const { go } = this;
    const hit = u.flash > 0 ? 0.16 : 0;
    // The swing trails behind the seed, and the seed turns slowly in the wind.
    const [ax, az] = [0.16 * go + 0.07 * Math.sin(t * 1.15), 0.06 * Math.sin(t * 0.83) + hit];
    this.body.rotation.set(ax, 0, az);
    this.body.position.set(Math.sin(az) * KNOT, 0.07 * Math.sin(t * 0.9), -Math.sin(ax) * KNOT);
    this.spin += dt * (0.12 + 0.2 * go);
    b.seed.rotation.set(-ax * 0.4 + 0.12 * go, this.spin, -az * 0.4);
    for (let i = 0; i < 3; i++) {
      // Ribbons stream away from where she is going, whichever way the seed has turned.
      const face = i * 2.1 + 0.6 + this.spin;
      const wind = 0.35 + 0.65 * go;
      const flutter = Math.sin(t * (3 + go * 4) + i * 2) * 0.16;
      const [rx, rz] = [Math.cos(this.spin) * wind, Math.sin(this.spin) * wind];
      b[`ribbon${i}`].rotation.set(rx - Math.cos(face - this.spin) * 0.35 + flutter, 0, rz + Math.sin(face - this.spin) * 0.35 + flutter * 0.6);
      b[`end${i}`].rotation.set(rx * 0.3 + Math.sin(t * (3 + go * 4) + i * 2 - 1.2) * 0.35, 0, rz * 0.3);
    }
    const look = Math.sin(t * 0.37);
    const turn = 0.7 * look * (1 - 0.6 * go);
    const kick = Math.sin(t * 1.9) * 0.22;
    const shoulder = [0.06, 0.42, 0.2];
    busy(b, 'gal', SEAT, shoulder, [-0.1, 0.38, 0.02], { face: turn * 0.45, turn: turn * 0.8, nod: 0.12 - go * 0.05, lean: 0.03, sit: 1.0 + kick * 0.5, step: kick, wave: 0.1 + go * 0.5 });
    // The spyglass stays at her eye, and her hand on the spyglass.
    placeOf(_eye, 0.036, 0.095, 0.1, b.galHead, b.galBody);
    b.glass.position.copy(_eye);
    b.glass.rotation.set(b.galHead.rotation.x + b.galBody.rotation.x, turn * 1.25, 0, 'YXZ');
    placeOf(_eye, 0.02, -0.015, 0.1, b.glass);
    busy(b, 'gal', SEAT, [_eye.x, _eye.y, _eye.z], [-0.1, 0.38, 0.02], { face: turn * 0.45, turn: turn * 0.8, nod: 0.12 - go * 0.05, lean: 0.03, sit: 1.0 + kick * 0.5, step: kick, wave: 0.1 + go * 0.5 });
  }
}

const MODELS = { flyer: moth, scout: dandelion };
const cache = new Map();
export function airModel(type, owner) {
  const key = `${type}:${owner}`;
  if (!cache.has(key)) cache.set(key, MODELS[type](teamColors(owner)));
  return cache.get(key);
}
