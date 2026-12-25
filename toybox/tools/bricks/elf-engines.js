// What the elves bring to a siege, for the brick style: a sapling in a tub that
// throws giant acorns, and a hand cart with one very ripe puffball. Each is one
// skinned mesh, crew included. Models face +Z and stand on y = 0.

import * as THREE from 'three';
import { teamColors } from '../../../src/three/palette.js';
import { approach, lerp, smooth } from '../../../src/three/unit-kit.js';
import { ELF, HAIR, ORIGIN, Rig, acorn, bar, bent, both, busy, helper, hoop, leaf, placeOf, ribbed, ring, span, tile } from './elf-unit-kit.js';
import { cyl, part, sphere } from './kit.js';
import { jointed } from './rigged.js';

/** A wheel sawn off a log at (x, y, z): bark outside, rings on both sides. */
function slice(x, y, z, r, wide = 0.075) {
  const disc = (k, w, color) => cyl(r * k, r * k, w, 16, color, { x, y, z, rz: Math.PI / 2 });
  return [disc(1, wide, ELF.darkWood), disc(0.87, wide + 0.012, '#d9b57e'), disc(0.6, wide + 0.018, '#b98f58'), disc(0.5, wide + 0.024, '#d9b57e'), disc(0.2, wide + 0.05, ELF.gold)];
}

/** A log from a to b, its sawn ends showing. */
const log = (a, b, r, color = ELF.wood) => {
  const past = (p, q) => p.map((v, i) => v + Math.sign(v - q[i]) * 0.006);
  return [bar(a, b, r, r, color, 10), bar(past(a, b), past(b, a), r * 0.76, r * 0.76, '#d9b57e', 10)];
};

// ---- the acorn slinger -------------------------------------------------------------------

const LINK = 0.24; // the sapling bends in four places
const ROOT = [0, 0.42, 0.2];
const CREW = { gal: [0.43, 0, -0.42], lad: [-0.27, 0, -0.74] };
/** How far each link leans back, from upright: pulled down and let go. */
const PULLED = [0.3, 0.6, 0.62, 0.48];
const FREE = [-0.06, -0.08, -0.1, -0.12];

function slinger(tc) {
  const at = (i) => ROOT[1] + i * LINK;
  const trunk = (i, r0, r1) => [cyl(r1, r0, LINK + 0.01, 9, ELF.wood, { y: at(i) + LINK / 2, z: ROOT[2] }), sphere(r1, ELF.wood, { y: at(i + 1), z: ROOT[2] }, 9, 5)];
  const sprig = (y, a, len, color = ELF.leaf) => leaf(len * 0.42, len, color, { belly: 0.02, thick: 0.014, n: 4 }, { x: Math.sin(a) * 0.03, y, z: ROOT[2] + Math.cos(a) * 0.03, ry: a, rx: -2.1 * Math.cos(a), rz: 2.1 * Math.sin(a) });
  const link = (i, geos) => ({ at: [0, at(i), ROOT[2]], parent: i ? `bend${i - 1}` : 'frame', geos });
  const top = at(4);
  return {
    ...jointed({
      frame: {
        at: [0, 0.27, 0],
        geos: [
          ...both((k) => [
            ...log([k * 0.2, 0.27, -0.44], [k * 0.2, 0.27, 0.52], 0.056),
            // A leaf in team color over each side.
            ...ribbed(0.36, 0.26, tc.main, tc.light, { from: 0.22, belly: 0.03, thick: 0.022, n: 5 }, { x: k * 0.262, y: 0.325, z: 0.03, ry: (k * Math.PI) / 2 }),
          ]),
          ...log([-0.27, 0.31, -0.36], [0.27, 0.31, -0.36], 0.042, ELF.darkWood),
          ...log([-0.27, 0.31, 0.43], [0.27, 0.31, 0.43], 0.042, ELF.darkWood),
          // The tub, its hoop in team color, with moss on top and roots that look for a way out.
          cyl(0.185, 0.145, 0.26, 16, '#a9713a', { y: 0.35, z: 0.2 }),
          cyl(0.19, 0.178, 0.075, 16, tc.main, { y: 0.42, z: 0.2 }),
          cyl(0.162, 0.156, 0.03, 16, ELF.gold, { y: 0.27, z: 0.2 }),
          sphere(0.17, ELF.moss, { y: 0.475, z: 0.2, sy: 0.22 }, 14, 6),
          ...ring(4, (a) => bent([[Math.sin(a) * 0.03, 0.56, 0.2 + Math.cos(a) * 0.03], [Math.sin(a) * 0.1, 0.51, 0.2 + Math.cos(a) * 0.1], [Math.sin(a) * 0.19, 0.49, 0.2 + Math.cos(a) * 0.19], [Math.sin(a) * 0.2, 0.42, 0.2 + Math.cos(a) * 0.2]], [0.035, 0.03, 0.022, 0.006], ELF.wood, 6, 6), 0.5),
          sphere(0.035, '#d8483c', { x: 0.1, y: 0.54, z: 0.28, sy: 0.7 }, 8, 6),
          cyl(0.012, 0.014, 0.05, 6, ELF.cream, { x: 0.1, y: 0.515, z: 0.28 }),
          // Spare acorns, a bar to push, and a pennant.
          ...[[-0.085, -0.2], [0.085, -0.17], [0, -0.05]].flatMap(([x, z], i) => acorn(0.068, 7).map((g) => g.rotateX(1.1).rotateY(i * 2.2).translate(x, 0.345, z))),
          tile(0.4, 0.03, 0.42, '#a9713a', { y: 0.255, z: -0.14 }),
          bar([-0.2, 0.28, -0.4], [-0.16, 0.5, -0.53], 0.022, 0.018, ELF.wood),
          bar([-0.22, 0.28, -0.4], [-0.38, 0.5, -0.53], 0.022, 0.018, ELF.wood),
          bar([-0.44, 0.5, -0.53], [-0.1, 0.5, -0.53], 0.021, 0.021, tc.main, 8),
          bar([0.2, 0.3, 0.44], [0.25, 1.06, 0.4], 0.017, 0.012, ELF.lightWood),
          sphere(0.026, ELF.gold, { x: 0.25, y: 1.08, z: 0.4 }, 8, 6),
        ],
      },
      flag: { at: [0.245, 1.0, 0.4], parent: 'frame', geos: ribbed(0.25, 0.42, tc.main, tc.light, { from: 0.12, belly: 0.05, curl: -0.05, thick: 0.018, n: 7 }, { x: 0.245, y: 0.94, z: 0.4, ry: Math.PI / 2, rx: 0 }).map((g) => g.translate(-0.245, -0.94, -0.4).rotateX(1.35).translate(0.245, 0.96, 0.385)) },
      axle0: { at: [0, 0.2, -0.3], geos: [...slice(-0.32, 0.2, -0.3, 0.2), ...slice(0.32, 0.2, -0.3, 0.2), cyl(0.024, 0.024, 0.62, 7, ELF.darkWood, { y: 0.2, z: -0.3, rz: Math.PI / 2 })] },
      axle1: { at: [0, 0.2, 0.36], geos: [...slice(-0.32, 0.2, 0.36, 0.2), ...slice(0.32, 0.2, 0.36, 0.2), cyl(0.024, 0.024, 0.62, 7, ELF.darkWood, { y: 0.2, z: 0.36, rz: Math.PI / 2 })] },
      bend0: link(0, [...trunk(0, 0.066, 0.056), sprig(at(0.7), 0.9, 0.17)]),
      bend1: link(1, [...trunk(1, 0.056, 0.048), sprig(at(1.4), -1.3, 0.2), sprig(at(1.9), 1.5, 0.18, ELF.moss)]),
      bend2: link(2, [...trunk(2, 0.048, 0.042), sprig(at(2.3), -1.8, 0.2, ELF.moss), sprig(at(2.7), 1.2, 0.22), cyl(0.052, 0.054, 0.06, 10, tc.main, { y: at(2.5), z: ROOT[2] })]),
      bend3: link(3, [
        ...trunk(3, 0.042, 0.036),
        cyl(0.048, 0.049, 0.05, 10, tc.main, { y: at(3.3), z: ROOT[2] }),
        // The cup: half a nutshell with a collar of leaves.
        part(new THREE.SphereGeometry(0.155, 16, 7, 0, Math.PI * 2, Math.PI / 2, 1.25), '#a9713a', { y: top, z: ROOT[2] + 0.15, rx: Math.PI / 2 }),
        part(new THREE.SphereGeometry(0.143, 16, 7, 0, Math.PI * 2, Math.PI / 2, 1.25).scale(-1, 1, 1), '#6b4324', { y: top, z: ROOT[2] + 0.15, rx: Math.PI / 2 }),
        hoop(0.15, 0.017, ELF.gold, { y: top, z: ROOT[2] + 0.15 }),
        ...[-1.5, -0.75, 0, 0.75, 1.5].map((a, i) => leaf(0.085, 0.2, i % 2 ? ELF.leaf : ELF.moss, { curl: -0.03, thick: 0.014, n: 4 }, { x: Math.sin(a) * 0.13, y: top + Math.cos(a) * 0.13, z: ROOT[2] + 0.1, rz: Math.PI - a })),
      ]),
      nut: { at: [0, top, ROOT[2] + 0.17], parent: 'bend3', geos: acorn(0.142, 14).map((g) => g.rotateX(1.35).translate(0, top, ROOT[2] + 0.17)) },
      rope: { at: ORIGIN, geos: [cyl(0.013, 0.013, 1, 5, '#e8dcc0', { y: -0.5 })] },
      ...helper('gal', { skin: '#8a5636', hair: HAIR.black, shirt: tc.main, skirt: ELF.cream, look: 'calm', hat: [sphere(0.048, HAIR.black, { y: 0.865, z: -0.045 }, 9, 6), hoop(0.035, 0.013, tc.light, { y: 0.84, z: -0.04, rx: 1.2 })] }),
      ...helper('lad', { skin: '#dca679', hair: HAIR.honey, shirt: ELF.cream, skirt: tc.main, sleeve: ELF.cream, man: true, look: 'cheerful', freckles: true, on: [leaf(0.15, 0.2, tc.main, { from: 0.2, belly: 0.03, thick: 0.02, n: 4 }, { y: 0.64, z: 0.07 }), leaf(0.17, 0.26, tc.main, { from: 0.2, belly: -0.03, thick: 0.02, n: 4 }, { y: 0.65, z: -0.075 })], hat: ring(5, (a) => cyl(0.002, 0.03, 0.07, 6, HAIR.honey, { x: Math.sin(a) * 0.05, y: 0.85, z: -0.02 + Math.cos(a) * 0.05, rx: Math.cos(a) * 0.6, rz: -Math.sin(a) * 0.6 }), 0.3) }),
    }),
    height: 1.12,
    radius: 0.52,
  };
}

const _cup = new THREE.Vector3();
const _end = new THREE.Vector3();

export class SlingerFigure extends Rig {
  constructor(layer, key, u) {
    super(layer, key, u, engineModel('catapult', u.owner), 5);
  }

  update(u, dt, clock, bits) {
    const { bones: b } = this;
    const time = clock + this.seed;
    const fired = this.struck(u, dt);
    const t = this.since;
    this.go = approach(this.go, u.moving ? 1 : 0, dt * 6);
    const { go } = this;
    // Let go, it whips up and trembles; then she pulls it down again, hand over hand.
    const up = t < 0.1 ? t / 0.1 : t < 0.7 ? 1 : 1 - smooth((t - 0.7) / 1.7);
    const free = t < 0.75 ? 1 : 0;
    const tremble = t < 2 ? Math.sin(t * 24) * Math.exp(-t * 3.2) * 0.2 : Math.sin(time * 9) * 0.012 * go;
    for (let i = 0; i < 4; i++) b[`bend${i}`].rotation.x = -lerp(PULLED[i], FREE[i], up) - tremble * (0.4 + i * 0.35);
    b.nut.scale.setScalar(t < 2.5 ? 0.001 : Math.min(1, 0.3 + (t - 2.5) * 4));

    const ph = (u.walkAnim || 0) * Math.PI * 2 * 1.1;
    const step = Math.sin(ph) * go;
    const jolt = t < 0.6 ? Math.sin(t * 26) * (0.6 - t) * 0.12 : 0;
    b.frame.rotation.set(jolt - (u.flash > 0 ? 0.04 : 0), 0, Math.sin(ph * 0.5) * 0.012 * go);
    b.frame.position.y = b.frame.userData.rest.y + Math.abs(Math.sin(ph)) * 0.012 * go;
    b.axle0.rotation.x = b.axle1.rotation.x = (u.walkAnim || 0) / 0.2;
    b.flag.rotation.set(Math.sin(time * 2.1) * 0.06 + go * 0.12, Math.sin(time * (1.7 + go * 5)) * (0.16 + go * 0.14), 0);

    placeOf(_cup, 0, LINK * 0.72, 0.0, b.bend3, b.bend2, b.bend1, b.bend0, b.frame);
    const pull = t > 0.7 && t < 2.4 ? Math.sin((t - 0.7) * 11) : 0;
    const cheer = free * smooth(t / 0.25);
    const right = [0.27, 0.5 + pull * 0.05 + cheer * 0.42, -0.36 + go * 0.1 - cheer * 0.04];
    const left = [0.24, 0.42 - pull * 0.05 + cheer * 0.36, -0.52 + go * 0.12 - cheer * 0.06];
    // While nobody holds the rope, it hangs from the cup.
    _end.set(right[0], right[1], right[2]);
    if (free) _end.set(_cup.x + 0.03, _cup.y - 0.42, _cup.z - 0.1 - tremble);
    span(b.rope, _cup, _end);
    const hop = Math.abs(Math.cos(ph)) * 0.02 * go;
    busy(b, 'gal', CREW.gal, right, left, { face: lerp(-1.75, -0.5, go), lean: 0.06 - Math.max(0, pull) * 0.2 - (t > 0.7 && t < 2.4 ? 0.16 : 0), nod: cheer * -0.35, turn: go * 0.4 + Math.sin(time * 0.6) * 0.15 * (1 - go), step: step * 0.55, hop });
    busy(b, 'lad', CREW.lad, [-0.17, 0.515, -0.53], [-0.36, 0.515, -0.53], { lean: 0.08 + go * 0.2, nod: cheer * -0.5 - 0.05, turn: 0.35 * (1 - go) + Math.sin(time * 0.45 + 2) * 0.25 * (1 - go), step: step * -0.6, hop });
    if (!fired || !bits) return;
    for (let i = 0; i < 7; i++) bits.emit?.('disc', { x: this.root.position.x + (Math.random() - 0.5) * 0.3, y: this.root.position.y + 0.95, z: this.root.position.z + (Math.random() - 0.5) * 0.3, vx: (Math.random() - 0.5) * 1.2, vy: 0.8 + Math.random(), vz: (Math.random() - 0.5) * 1.2, gravity: 3, life: 0.9, size: 0.06, size1: 0.04, spin: 8, color: i % 2 ? ELF.leaf : ELF.moss });
  }
}

// ---- the puffball cart ----------------------------------------------------------------------

const PUFF = 0.285;

/** The puffball, `PUFF` thick around the origin, with a hole at the top and two straps in team color. */
export function puffball(tc) {
  const r = PUFF;
  const spots = Array.from({ length: 34 }, (_, i) => {
    const y = 0.86 - (i + 0.5) * (1.5 / 34);
    const a = i * 2.4;
    const flatness = Math.sqrt(1 - y * y);
    const size = [0.03, 0.019, 0.024, 0.036][i % 4];
    return sphere(size, i % 3 ? '#a77f58' : '#8a6243', { sy: 0.4 }, 7, 5).rotateX(Math.acos(y)).rotateY(a).translate(Math.sin(a) * flatness * r * 0.995, y * r * 0.965, Math.cos(a) * flatness * r * 0.995);
  });
  return [
    sphere(r, '#f1e4cb', { sy: 0.97 }, 26, 16),
    sphere(r * 0.55, '#d9c3a0', { y: -r * 0.72, sy: 0.6 }, 14, 7),
    ...spots,
    cyl(r * 0.16, r * 0.34, 0.05, 14, '#c9a67c', { y: r * 0.985 }),
    cyl(r * 0.12, r * 0.12, 0.012, 12, '#3f2c1f', { y: r * 0.985 + 0.024 }),
    ...both((k) => {
      const x = k * r * 0.44;
      const ringR = Math.sqrt(r * r - x * x);
      return [cyl(ringR + 0.013, ringR + 0.013, 0.052, 28, tc.main, { x, rz: Math.PI / 2, sx: 0.97 }), cyl(ringR + 0.016, ringR + 0.016, 0.016, 28, tc.light, { x, rz: Math.PI / 2, sx: 0.97 })];
    }),
  ];
}

const BALL = [0, 0.6, 0.08];
const PUSHER = [0, 0, -0.56];

function puffballCart(tc) {
  const skin = '#b97f54';
  const wheelAt = [0, 0.17, 0.46];
  return {
    ...jointed({
      cart: {
        at: wheelAt,
        geos: [
          // Two long bent poles from the wheel to his hands, a woven tray and a cushion of moss.
          ...both((k) => [
            bent([[k * 0.07, 0.17, 0.48], [k * 0.19, 0.27, 0.28], [k * 0.21, 0.32, -0.05], [k * 0.15, 0.49, -0.42]], [0.026, 0.028, 0.026, 0.021], ELF.wood, 9, 7),
            bar([k * 0.158, 0.47, -0.36], [k * 0.146, 0.5, -0.45], 0.027, 0.027, tc.main),
            bar([k * 0.2, 0.31, -0.04], [k * 0.22, 0.02, -0.1], 0.022, 0.018, ELF.darkWood),
          ]),
          cyl(0.25, 0.2, 0.07, 18, '#a9713a', { y: 0.335, z: 0.08 }),
          hoop(0.247, 0.02, '#d3a262', { y: 0.37, z: 0.08, rx: Math.PI / 2 }),
          sphere(0.225, ELF.moss, { y: 0.37, z: 0.08, sy: 0.26 }, 16, 6),
          ...ring(5, (a) => leaf(0.13, 0.17, ELF.leaf, { belly: 0.03, thick: 0.015, n: 4 }, { x: Math.sin(a) * 0.22, y: 0.385, z: 0.08 + Math.cos(a) * 0.22, ry: a, rx: -0.5 * Math.cos(a), rz: 0.5 * Math.sin(a) }), 0.35),
          cyl(0.02, 0.02, 0.2, 8, ELF.darkSilver, { y: 0.17, z: 0.46, rz: Math.PI / 2 }),
        ],
      },
      wheel: { at: wheelAt, parent: 'cart', geos: slice(0, 0.17, 0.46, 0.17, 0.06) },
      ball: { at: [0, 0.4, 0.08], parent: 'cart', geos: puffball(tc).map((g) => g.translate(...BALL)) },
      ...helper('man', {
        skin,
        hair: HAIR.chestnut,
        shirt: '#c9b088',
        skirt: tc.main,
        man: true,
        look: 'worried',
        ear: { up: 0.1 },
        // A scarf over his nose, tied behind his head; tousled hair above it.
        on: [hoop(0.062, 0.024, tc.main, { y: 0.665, rx: Math.PI / 2 })],
        hat: [
          part(new THREE.SphereGeometry(0.103, 16, 6, 0, Math.PI * 2, 1.62, 1.0), tc.main, { y: 0.752, z: 0.013 }),
          hoop(0.099, 0.013, tc.light, { y: 0.749, z: 0.01, rx: Math.PI / 2 }),
          sphere(0.03, tc.main, { y: 0.745, z: -0.105 }, 8, 6),
          ...ring(6, (a) => cyl(0.002, 0.034, 0.08, 6, HAIR.chestnut, { x: Math.sin(a) * 0.055, y: 0.85, z: -0.02 + Math.cos(a) * 0.05, rx: Math.cos(a) * 0.8, rz: -Math.sin(a) * 0.8 })),
        ],
        back: both((k) => leaf(0.06, 0.17, k > 0 ? tc.main : tc.light, { from: 0.15, belly: -0.02, thick: 0.014, n: 4 }, { x: k * 0.018, y: 0.745, z: -0.115, rx: 0.25, rz: k * 0.3 })),
      }),
    }),
    height: 1.0,
    radius: 0.5,
  };
}

export class PuffballFigure extends Rig {
  constructor(layer, key, u) {
    super(layer, key, u, engineModel('barrow', u.owner), 7);
    this.rush = 0; // 0..1: about to go off, and running
    this.jelly = 0;
  }

  update(u, dt, clock, bits) {
    const { bones: b } = this;
    const t = clock + this.seed;
    const lit = u.order?.type === 'blast' || u.order?.type === 'attack';
    this.rush = approach(this.rush, lit ? 1 : 0, dt * 4);
    this.go = approach(this.go, u.moving ? 1 : 0, dt * 7);
    const { go, rush } = this;
    const ph = (u.walkAnim || 0) * Math.PI * 2 * 0.85;
    const step = Math.sin(ph) * go;
    // It breathes, and at every step and stone it shakes like a pudding.
    this.jelly += dt * (2.2 + 9 * go + 9 * rush);
    const shake = Math.sin(this.jelly) * (0.016 + 0.024 * go + 0.03 * rush) + (u.flash > 0 ? 0.08 : 0);
    const swell = 1 + rush * 0.1 + Math.sin(t * 1.3) * 0.012;
    b.ball.scale.set(swell * (1 + shake * 0.6), swell * (1 - shake), swell * (1 + shake * 0.6));
    b.ball.rotation.set(Math.sin(this.jelly * 0.7) * 0.03 * (go + rush), 0, step * 0.05 * (1 + rush));
    b.cart.rotation.set(-0.03 * go, 0, step * 0.022 * (1 + rush));
    b.wheel.rotation.x = (u.walkAnim || 0) / 0.17;

    // As far from it as his arms allow, and he would rather not look.
    const lean = -0.1 + go * (0.14 + 0.2 * rush) - (u.flash > 0 ? 0.1 : 0);
    const knock = Math.sin(t * 24) * 0.006 * (1 - go);
    const grip = (x) => placeOf(_end, x, 0.335, -0.87, b.cart).toArray();
    const away = Math.max(0, Math.sin(t * 0.7)) * (1 - go);
    busy(b, 'man', PUSHER, grip(0.15), grip(-0.15), { lean, nod: go * 0.05 - away * 0.1, turn: -0.75 * smooth(away * 2) + knock * 6, step: step * (0.55 + 0.35 * rush), hop: Math.abs(Math.cos(ph)) * (0.02 + 0.03 * rush) * go, wave: 0.1 + go * (0.7 + 0.5 * rush) + Math.sin(t * (2 + go * 14)) * 0.08 });
    if (!bits || dt <= 0) return;
    if (Math.random() < dt * (0.8 + 1.5 * go + 14 * rush)) {
      const [c, s] = [Math.cos(this.yaw), Math.sin(this.yaw)];
      const near = () => (Math.random() - 0.5) * 0.35;
      bits.puff(this.root.position.x + BALL[2] * s, this.root.position.y + BALL[1] + PUFF * swell, this.root.position.z + BALL[2] * c, { vx: near(), vy: 0.35 + Math.random() * 0.3, vz: near(), size: 0.02, size1: 0.06 + 0.04 * rush, life: 1.1, color: ['#cdb98a', '#b79f6c', '#e3d5a8'][Math.floor(Math.random() * 3)] });
    }
  }
}

const MODELS = { catapult: slinger, barrow: puffballCart };
const cache = new Map();
export function engineModel(type, owner) {
  const key = `${type}:${owner}`;
  if (!cache.has(key)) cache.set(key, MODELS[type](teamColors(owner)));
  return cache.get(key);
}
