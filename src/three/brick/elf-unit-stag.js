// The stag rider for the brick style. The stag is one moulded piece of a
// doe-eyed plastic deer, and his antlers clip on: one can see the strap. How
// the rider moves is in elf-units.js, how he does is below.

import * as THREE from 'three';
import { ELF, HAIR, ORIGIN, arm, bent, both, elfHead, hoop, leaf, placeOf, pose, ribbed, span, tile } from './elf-unit-kit.js';
import { BRICK_COLORS as C, cyl, part, sphere } from './kit.js';
import { jointed } from './rigged.js';

const COAT = '#a9713f';
const COAT_DARK = '#8a5730';
const PALE = '#f0dcb8';
const HOOF = '#3b2c22';

const REINS = [['reinL', -0.055], ['reinR', 0.055]];

/** One antler with its tines, tips dipped in gold. */
function antler(k) {
  const from = [k * 0.05, 1.12, 0.45];
  const beam = [from, [k * 0.17, 1.2, 0.36], [k * 0.34, 1.32, 0.34], [k * 0.42, 1.5, 0.42]];
  const tines = [
    [[k * 0.09, 1.145, 0.42], [k * 0.12, 1.2, 0.55], [k * 0.115, 1.3, 0.61]],
    [[k * 0.21, 1.22, 0.35], [k * 0.23, 1.33, 0.44], [k * 0.22, 1.44, 0.47]],
    [[k * 0.32, 1.3, 0.34], [k * 0.43, 1.35, 0.33], [k * 0.52, 1.44, 0.36]],
    [[k * 0.35, 1.34, 0.34], [k * 0.37, 1.42, 0.26], [k * 0.42, 1.52, 0.23]],
  ];
  return [beam, ...tines].flatMap((points, i) => {
    const [, b, c] = i ? points : points.slice(1);
    const lerp = (q) => b.map((v, j) => v + (c[j] - v) * q);
    return [bent(points, i ? [0.021, 0.018, 0.009] : [0.03, 0.028, 0.024, 0.012], ELF.lightWood, i ? 5 : 8, 7), bent([lerp(0.72), lerp(0.88), lerp(1.12)], [0.0155, 0.013, 0.002], ELF.gold, 2, 7)];
  });
}

/** A leg from the hip at (x, y, z), in two pieces with the knee at half height. */
const stagLeg = (x, z, hind) => {
  const back = hind ? -0.035 : 0;
  return [
    [bent([[x, 0.52, z], [x * 1.02, 0.4, z + (hind ? 0.02 : 0)], [x, 0.28, z + back]], [hind ? 0.085 : 0.072, 0.055, 0.032], COAT, 5, 8), sphere(0.036, COAT_DARK, { x, y: 0.28, z: z + back }, 8, 6)],
    [cyl(0.03, 0.025, 0.2, 8, COAT_DARK, { x, y: 0.185, z: z + back }), cyl(0.031, 0.034, 0.07, 8, PALE, { x, y: 0.085, z: z + back }), cyl(0.034, 0.045, 0.06, 8, HOOF, { x, y: 0.03, z: z + back + 0.006 })],
  ];
};

export function stagRider(tc) {
  const skin = '#cf9a69';
  const hair = HAIR.honey;
  const cloth = { sleeve: ELF.cream, fore: ELF.silver, hand: skin, cuff: ELF.gold, r: 0.041 };
  const [armL, foreL] = arm(-0.128, 1.1, 0.135, cloth);
  const [armR, foreR] = arm(0.128, 1.1, 0.135, cloth);
  const [fx, fz, hz] = [0.095, 0.25, -0.25];
  const [upFL, loFL] = stagLeg(-fx, fz, false);
  const [upFR, loFR] = stagLeg(fx, fz, false);
  const [upHL, loHL] = stagLeg(-fx, hz, true);
  const [upHR, loHR] = stagLeg(fx, hz, true);
  const stag = [
    // Barrel, chest and rump, a pale belly, spots.
    sphere(0.175, COAT, { y: 0.585, sz: 1.75 }, 20, 12),
    sphere(0.172, COAT, { y: 0.61, z: 0.2, sx: 0.96, sy: 1.08 }, 16, 11),
    sphere(0.166, COAT, { y: 0.6, z: -0.23, sx: 1.02 }, 16, 11),
    sphere(0.15, PALE, { y: 0.535, z: 0.01, sx: 0.96, sz: 1.9 }, 16, 9),
    ...both((k) => [[0.13, 0.68, -0.27], [0.15, 0.62, -0.32], [0.11, 0.72, -0.19]].map(([x, y, z]) => sphere(0.021, PALE, { x: k * x, y, z }, 6, 5))),
    // The saddle cloth: a leaf in team color down each side, joined over the back.
    part(new THREE.CylinderGeometry(0.192, 0.192, 0.42, 16, 1, false, Math.PI - 1.25, 2.5), tc.main, { y: 0.58, z: -0.03, rx: -Math.PI / 2 }),
    ...both((k) => [...ribbed(0.5, 0.37, tc.main, tc.light, { from: 0.24, belly: 0.05, curl: -0.03, fold: 0.03, thick: 0.024, widest: 0.46 }, { x: k * 0.165, y: 0.68, z: -0.03, ry: (k * Math.PI) / 2 }), leaf(0.53, 0.4, ELF.silver, { from: 0.24, belly: 0.045, curl: -0.03, fold: 0.03, thick: 0.018, widest: 0.46 }, { x: k * 0.155, y: 0.68, z: -0.03, ry: (k * Math.PI) / 2 })]),
    // The saddle, with a stud to sit on.
    sphere(0.12, ELF.leather, { y: 0.755, z: -0.05, sy: 0.42, sz: 1.25 }, 14, 8),
    cyl(0.02, 0.035, 0.07, 8, ELF.gold, { y: 0.81, z: 0.075 }),
    cyl(0.181, 0.181, 0.03, 18, ELF.leather, { y: 0.585, z: 0.11, rx: Math.PI / 2 }),
  ];
  const neck = [
    bent([[0, 0.6, 0.25], [0, 0.76, 0.37], [0, 0.93, 0.42], [0, 1.03, 0.46]], [0.135, 0.105, 0.078, 0.07], COAT, 8, 12),
    bent([[0, 0.6, 0.3], [0, 0.74, 0.412], [0, 0.9, 0.454], [0, 1.0, 0.49]], [0.105, 0.085, 0.062, 0.05], PALE, 6, 10),
  ];
  const face = [
    // A long, polite face.
    sphere(0.086, COAT, { y: 1.055, z: 0.49, sz: 1.12 }, 14, 10),
    bent([[0, 1.05, 0.52], [0, 1.0, 0.62], [0, 0.965, 0.69]], [0.075, 0.056, 0.048], COAT, 4, 10),
    sphere(0.05, PALE, { y: 0.958, z: 0.69, sy: 0.85 }, 10, 8),
    sphere(0.026, '#2a1d18', { y: 0.985, z: 0.728, sx: 1.2 }, 8, 6),
    ...both((k) => [
      sphere(0.022, '#1c1412', { x: k * 0.069, y: 1.07, z: 0.546, sy: 1.25 }, 8, 6),
      sphere(0.007, '#ffffff', { x: k * 0.085, y: 1.082, z: 0.556 }, 5, 4),
      leaf(0.075, 0.17, COAT, { belly: -0.02, thick: 0.014, n: 4 }, { x: k * 0.07, y: 1.09, z: 0.43, rz: k * 1.85, ry: -k * 0.25 }),
      leaf(0.04, 0.12, '#e2a58a', { belly: -0.02, thick: 0.014, n: 3 }, { x: k * 0.08, y: 1.093, z: 0.439, rz: k * 1.85, ry: -k * 0.25 }),
      ...antler(k),
      // What the antlers clip on to.
      tile(0.075, 0.05, 0.085, C.lightGrey, { x: k * 0.06, y: 1.133, z: 0.445, rz: -k * 0.35 }),
    ]),
    hoop(0.09, 0.012, tc.main, { y: 1.05, z: 0.46, rx: 0.08, sy: 1.02 }),
    hoop(0.058, 0.01, tc.main, { y: 0.988, z: 0.645, rx: -0.42 }),
  ];
  return {
    ...jointed({
      stag: { at: [0, 0.55, 0], geos: stag },
      neck: { at: [0, 0.68, 0.28], parent: 'stag', geos: neck },
      face: { at: [0, 1.03, 0.45], parent: 'neck', geos: face },
      ...Object.fromEntries(REINS.map(([name]) => [name, { at: ORIGIN, geos: [cyl(0.008, 0.008, 1, 4, ELF.darkLeather, { y: -0.5 })] }])),
      tail: { at: [0, 0.68, -0.37], parent: 'stag', geos: [leaf(0.11, 0.17, COAT, { curl: -0.04, thick: 0.03, n: 4 }, { y: 0.69, z: -0.37, rx: 0.5 }), leaf(0.09, 0.15, '#ffffff', { curl: -0.04, thick: 0.03, n: 4 }, { y: 0.683, z: -0.362, rx: 0.4 })] },
      upFL: { at: [-fx, 0.52, fz], parent: 'stag', geos: upFL },
      loFL: { at: [-fx, 0.28, fz], parent: 'upFL', geos: loFL },
      upFR: { at: [fx, 0.52, fz], parent: 'stag', geos: upFR },
      loFR: { at: [fx, 0.28, fz], parent: 'upFR', geos: loFR },
      upHL: { at: [-fx, 0.52, hz], parent: 'stag', geos: upHL },
      loHL: { at: [-fx, 0.28, hz - 0.035], parent: 'upHL', geos: loHL },
      upHR: { at: [fx, 0.52, hz], parent: 'stag', geos: upHR },
      loHR: { at: [fx, 0.28, hz - 0.035], parent: 'upHR', geos: loHR },
      body: {
        at: [0, 0.82, -0.04],
        geos: [
          sphere(0.126, tc.main, { y: 1.06, z: -0.01, sy: 0.88, sz: 0.77 }, 16, 10),
          cyl(0.096, 0.1, 0.15, 14, tc.main, { y: 0.95, z: -0.01, sz: 0.82 }),
          ...ribbed(0.19, 0.24, ELF.silver, ELF.gold, { from: 0.12, belly: 0.03, fold: 0.045, thick: 0.02 }, { y: 1.15, z: 0.068 }),
          cyl(0.105, 0.108, 0.034, 14, ELF.leather, { y: 0.9, z: -0.01, sz: 0.84 }),
          ...both((k) => [
            leaf(0.12, 0.12, ELF.silver, { belly: 0.02, curl: 0.055, fold: 0.04, thick: 0.02, n: 4 }, { x: k * 0.15, y: 1.16, ry: (k * Math.PI) / 2 }),
            // Astride, long boots down the flanks.
            bent([[k * 0.05, 0.86, -0.03], [k * 0.15, 0.82, 0.05], [k * 0.21, 0.68, 0.1]], [0.066, 0.06, 0.048], ELF.cream, 5, 9),
            bent([[k * 0.21, 0.7, 0.1], [k * 0.215, 0.56, 0.07], [k * 0.21, 0.45, 0.05]], [0.052, 0.045, 0.04], ELF.leather, 4, 8),
            cyl(0.058, 0.054, 0.026, 9, ELF.gold, { x: k * 0.211, y: 0.69, z: 0.099 }),
            sphere(0.05, ELF.leather, { x: k * 0.21, y: 0.43, z: 0.085, sy: 0.65, sz: 1.5 }, 9, 6),
            // A skirt split for riding.
            leaf(0.17, 0.24, tc.main, { from: 0.1, belly: 0.03, thick: 0.02, n: 4 }, { x: k * 0.085, y: 0.905, z: -0.02, ry: (k * Math.PI) / 2.4, rx: -0.25 }),
          ]),
          leaf(0.2, 0.2, tc.light, { from: 0.1, belly: 0.02, thick: 0.02, n: 4 }, { y: 0.9, z: -0.09, ry: Math.PI, rx: 0.5 }),
          cyl(0.033, 0.044, 0.07, 9, skin, { y: 1.19 }),
          hoop(0.05, 0.018, tc.light, { y: 1.165, rx: Math.PI / 2 }),
        ],
      },
      head: {
        at: [0, 1.2, 0],
        parent: 'body',
        geos: [
          ...elfHead(1.3, 0.012, { skin, hair, look: 'calm', ear: { len: 0.2, up: 0.36 } }),
          // A silver circlet with a leaf on the brow.
          hoop(0.112, 0.013, ELF.silver, { y: 1.345, z: -0.004, rx: Math.PI / 2 - 0.18 }),
          leaf(0.055, 0.1, '#e4eaec', { thick: 0.016, n: 4, belly: 0.01 }, { y: 1.42, z: 0.1, rx: 0.1 }),
          sphere(0.014, tc.main, { y: 1.365, z: 0.118 }, 7, 5),
        ],
      },
      // Honey hair that never touches her shoulders at this speed.
      hair: { at: [0, 1.32, -0.08], parent: 'head', geos: [[0, 0.048, 0.44], [-0.05, 0.04, 0.38], [0.05, 0.04, 0.36], [-0.085, 0.028, 0.28], [0.085, 0.028, 0.3]].map(([x, r, len]) => bent([[x * 0.8, 1.36, -0.045], [x, 1.27, -0.115 + Math.abs(x) * 0.5], [x * 1.3, 1.3 - len * 0.55, -0.17 + Math.abs(x) * 0.3], [x * 1.7, 1.31 - len, -0.27]], [r * 0.7, r, r * 1.05, 0.004], hair, 7, 7)) },
      armL: { at: [-0.128, 1.1, 0], parent: 'body', geos: armL },
      foreL: { at: [-0.128, 0.965, 0], parent: 'armL', geos: foreL },
      armR: { at: [0.128, 1.1, 0], parent: 'body', geos: armR },
      foreR: { at: [0.128, 0.965, 0], parent: 'armR', geos: foreR },
      // The lance, a pennant under its point.
      tool: {
        at: ORIGIN,
        geos: [
          cyl(0.013, 0.021, 1.25, 8, ELF.cream, { y: 0.3 }),
          ...ribbed(0.08, 0.2, '#e3eaec', ELF.darkSilver, { widest: 0.62, thick: 0.016, n: 4 }, { y: 1.1 }),
          leaf(0.15, 0.25, ELF.silver, { from: 0.1, belly: 0.03, fold: 0.07, thick: 0.018, n: 5 }, { y: 0.21, z: 0.0, rx: 0.0 }),
          cyl(0.02, 0.052, 0.1, 10, ELF.silver, { y: 0.09 }),
          ...ribbed(0.14, 0.3, tc.main, tc.light, { from: 0.1, belly: 0.03, thick: 0.014, n: 5 }, { y: 0.84, z: -0.012, rx: 0.9 }),
          sphere(0.026, ELF.gold, { y: -0.34 }, 8, 6),
        ],
      },
    }),
    gait,
    pace: 1.45,
    shoulder: 0.135,
    poses: {
      idle: pose([0.24, 0.98, 0.1], [-0.04, 0.95, 0.19], { tilt: 0.16, roll: -0.06 }),
      walk: pose([0.23, 0.96, 0.08], [-0.04, 0.95, 0.21], { lean: 0.16, tilt: 0.72, roll: -0.05 }),
      guard: pose([0.21, 0.94, 0.02], [-0.05, 0.96, 0.19], { lean: 0.1, twist: 0.15, tilt: 1.42 }),
      ready: pose([0.21, 0.98, -0.12], [-0.05, 0.98, 0.18], { lean: -0.04, twist: 0.35, tilt: 1.46 }),
      strike: pose([0.16, 0.99, 0.2], [-0.06, 0.95, 0.2], { lean: 0.3, twist: -0.3, tilt: 1.62 }),
    },
    lead: 0.36,
    hold: 0.2,
    back: 0.6,
    swing: 0,
    height: 1.62,
    radius: 0.5,
  };
}

const _bit = new THREE.Vector3();
const _hand = new THREE.Vector3();
const LEGS = [['FL', 0], ['FR', 0.5], ['HL', 0.42], ['HR', 0.92]];

/** The stag's part of it: a canter, a dip of the antlers with every blow; returns how high the rider is thrown. */
function gait(b, { ph, go, still, t, drawn, blow, nap, hit, p }) {
  for (const [leg, off] of LEGS) {
    const at = ph + off * Math.PI * 2;
    b[`up${leg}`].rotation.x = -Math.sin(at) * 0.62 * go;
    b[`lo${leg}`].rotation.x = Math.max(0, Math.cos(at)) * 0.95 * go * (leg[0] === 'H' ? 0.8 : 1);
  }
  // Now and then a hoof scrapes the ground.
  const paw = Math.max(0, Math.sin(t * 0.37) - 0.93) * 14 * still;
  b.upFR.rotation.x -= paw * (0.35 + 0.25 * Math.sin(t * 9));
  b.loFR.rotation.x += paw * 0.7;
  const hop = Math.sin(ph * 2) * 0.5 + 0.5;
  b.stag.position.y = b.stag.userData.rest.y + hop * 0.055 * go;
  b.stag.rotation.set(Math.sin(ph) * 0.05 * go - hit * 0.08 - drawn * 0.06 + blow * 0.1, 0, 0);
  const graze = Math.sin(t * 0.29 + 2);
  const down = Math.max(0, graze - 0.6) * 0.8 * still * (1 - blow) + blow * 0.5 + nap * 0.45;
  b.neck.rotation.set(Math.sin(ph + 0.8) * 0.09 * go + go * 0.12 - drawn * 0.2 + down, still * Math.sin(t * 0.5) * 0.2 * (1 - blow) * (1 - drawn), 0);
  b.face.rotation.set(down * 1.1 - go * 0.1 + drawn * 0.1, 0, 0);
  b.tail.rotation.set(go * -0.5 + Math.sin(t * 13) * 0.25 * Math.max(0, Math.sin(t * 0.8)), 0, 0);
  // The reins go from the bit to her left hand, wherever both are.
  _hand.set(p[3], p[4], p[5]);
  for (const [name, x] of REINS) span(b[name], placeOf(_bit, x, -0.035, 0.2, b.face, b.neck, b.stag), _hand);
  return hop * 0.05 * go;
}
