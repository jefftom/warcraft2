// The elves' boats for the brick style: a lily pad, a curled leaf, a swan, a
// heron with sails for wings and, under water, a nautilus. Model origin is the
// waterline amidships and the bow points to +Z. Whatever moves on them is moved
// by their `pose` (see ShipFigure in ships.js and DiverFigure in divers.js).

import * as THREE from 'three';
import { lerp, smooth } from '../../../src/three/unit-kit.js';
import { ELF, HAIR, ORIGIN, acorn, aim, bar, bent, both, busy, elfHead, helper, hoop, leaf, ribbed, ring, span } from './elf-unit-kit.js';
import { BRICK_COLORS as C, cyl, merge, part, sphere } from './kit.js';
import { jointed } from './rigged.js';
import { course, deckStuds, rim } from './shipkit.js';

const SWAN = '#f7f8f6';
const SHADE = '#dfe6ea';
const HERON = '#d3dbe0';
const SLATE = '#7f909c';
const TERRACOTTA = '#b8683f';

/** A small elf aboard, from the waist up if `deep`: enough to be seen from above. */
function aboard(x, y, z, { skin, hair, shirt, ry = 0, deep = 0 }) {
  return [
    cyl(0.055, 0.092, 0.2, 10, shirt, { y: 0.1 - deep, sz: 0.8 }),
    sphere(0.068, shirt, { y: 0.2 - deep, sy: 0.7, sz: 0.85 }, 9, 6),
    sphere(0.074, skin, { y: 0.305 - deep }, 10, 7),
    sphere(0.079, hair, { y: 0.322 - deep, z: -0.018 }, 10, 7),
    ...both((k) => cyl(0.002, 0.028, 0.12, 5, skin, { x: k * 0.105, y: 0.325 - deep, z: -0.01, rz: -k * 1.25, sz: 0.5 })),
    ...both((k) => sphere(0.011, '#20191a', { x: k * 0.027, y: 0.305 - deep, z: 0.069 }, 5, 4)),
  ].map((g) => g.rotateY(ry).translate(x, y, z));
}

/** Feathers side by side that point where `dirs` say. */
const plumes = (dirs, w, tint) => dirs.flatMap(([at, dir, len, face = 0], i) => aim(leaf(w, len, tint(i), { from: 0.12, widest: 0.62, belly: 0.03, thick: 0.022, n: 4 }, { ry: face }), at, dir));

/** A leaf for a sail, its tip up, `w` wide and `h` high from y up, with a yard to hold its foot and `veins` to either side at these heights (0 to 1). */
function leafSail(tc, w, h, y, z, veins) {
  const [belly, fold] = [h * 0.17, 0.045];
  const on = (x, v) => [x, y + h * v, z + belly * Math.sin(Math.PI * v) - (fold * 2 * Math.abs(x)) / w + 0.014];
  return [
    ...ribbed(w, h, tc.main, ELF.cream, { from: 0.06, belly, fold, thick: 0.024, widest: 0.62, n: 9 }, { rx: Math.PI, ry: Math.PI, y, z }),
    ...veins.flatMap(([v, len]) => both((k) => bent([on(k * w * 0.06, v - 0.06), on(k * len * 0.5, v - 0.01), on(k * len, v + 0.08)], [0.017, 0.005], tc.light, 4, 5))),
    bar([-w * 0.2, y + 0.035, z + 0.02], [w * 0.2, y + 0.035, z + 0.02], 0.017, 0.017, ELF.darkWood, 7),
  ];
}

// ---- Lily Barge -------------------------------------------------------------------------------

const POLER = [0.33, 0.055, -0.08];

function lilyBarge(tc) {
  // The pad: a disc with a wavy, turned-up rim and a dent where the flower grows.
  const pad = (points, color) => {
    const g = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 36);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const [x, z] = [pos.getX(i), pos.getZ(i)];
      const r = Math.sqrt(x * x + z * z);
      const a = Math.atan2(x, -z);
      const k = 1 - 0.3 * Math.max(0, 1 - Math.abs(a) / 0.4);
      pos.setXYZ(i, x * k, pos.getY(i) + Math.cos(a * 7) * 0.012 * (r > 0.5 ? 1 : 0), z * k);
    }
    g.computeVertexNormals();
    return part(g, color);
  };
  const jar = (x, z, s) => [
    sphere(0.105 * s, TERRACOTTA, { x, y: 0.05 + 0.115 * s, z, sy: 1.12 }, 12, 8),
    cyl(0.06 * s, 0.05 * s, 0.06 * s, 10, '#8f4d2d', { x, y: 0.05 + 0.24 * s, z }),
    sphere(0.074 * s, tc.main, { x, y: 0.05 + 0.262 * s, z, sy: 0.55 }, 10, 5),
    hoop(0.058 * s, 0.012 * s, ELF.cream, { x, y: 0.05 + 0.24 * s, z, rx: Math.PI / 2 }, Math.PI * 2, 10),
  ];
  const petal = (a, len, up, color, w = 0.12) => aim(leaf(w, len, color, { belly: -0.035, thick: 0.018, widest: 0.55, n: 4 }, { ry: a + Math.PI }), [Math.sin(a) * 0.03, 0.16, -0.6 + Math.cos(a) * 0.03], [Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up)]);
  const hull = [
    ...[
      pad([[0, -0.07], [0.5, -0.05], [0.6, 0.03], [0.635, 0.13]], '#a8596a'),
      pad([[0.635, 0.1], [0.68, 0.18], [0.67, 0.215], [0.635, 0.2], [0.6, 0.12]], tc.main),
      pad([[0.605, 0.13], [0.55, 0.06], [0.42, 0.04], [0, 0.05]], ELF.moss),
      ...ring(11, (a) => bar([Math.sin(a) * 0.05, 0.047, Math.cos(a) * 0.05], [Math.sin(a) * 0.55, 0.056, Math.cos(a) * 0.55], 0.017, 0.006, ELF.leaf, 5), Math.PI / 11),
      sphere(0.06, ELF.leaf, { y: 0.045, sy: 0.3 }, 10, 5),
    ].map((g) => g.scale(0.82, 1, 1.12)),
    ...ring(9, (a) => petal(a, 0.32, 0.18, ELF.blossom)).flat(),
    ...ring(8, (a) => petal(a, 0.27, 0.62, '#f2b3bb'), 0.3).flat(),
    ...ring(6, (a) => petal(a, 0.2, 1.05, '#fbdadd', 0.09)).flat(),
    sphere(0.055, ELF.lantern, { y: 0.22, z: -0.6 }, 10, 7),
    // A passenger who has not paid.
    sphere(0.055, '#4f9a3c', { x: -0.27, y: 0.1, z: 0.42, sy: 0.75, sz: 1.2 }, 10, 7),
    ...both((k) => [sphere(0.02, '#4f9a3c', { x: -0.27 + k * 0.028, y: 0.145, z: 0.455 }, 7, 5), sphere(0.01, C.black, { x: -0.27 + k * 0.03, y: 0.15, z: 0.472 }, 5, 4), sphere(0.024, '#437f33', { x: -0.27 + k * 0.05, y: 0.075, z: 0.4, sz: 1.5 }, 6, 5)]),
    ...jar(-0.3, -0.24, 0.72),
  ];
  return {
    rig: jointed({
      hull: { at: ORIGIN, geos: hull },
      pole: { at: ORIGIN, geos: [cyl(0.017, 0.02, 1, 7, ELF.lightWood, { y: -0.5 }), cyl(0.024, 0.024, 0.05, 7, tc.main, { y: -0.12 }), cyl(0.024, 0.024, 0.05, 7, tc.main, { y: -0.42 })] },
      ...helper('man', {
        skin: '#a86f48',
        hair: HAIR.honey,
        shirt: tc.main,
        skirt: tc.light,
        sleeve: ELF.cream,
        trousers: ELF.cream,
        man: true,
        look: 'cheerful',
        // A leaf for a hat, stalk and all, and a proper moustache.
        hat: [
          part(new THREE.ConeGeometry(0.19, 0.085, 16), ELF.moss, { y: 0.865, z: -0.01, rx: -0.12 }),
          ...ring(6, (a) => bar([0, 0.915, -0.015], [Math.sin(a) * 0.17, 0.832 + Math.cos(a) * 0.02, -0.01 + Math.cos(a) * 0.17], 0.009, 0.004, ELF.leaf, 4)),
          bent([[0, 0.9, -0.015], [0, 0.95, -0.02], [0.03, 0.975, -0.03]], [0.013, 0.01, 0.008], ELF.leaf, 3, 5),
          ...both((k) => leaf(0.035, 0.07, HAIR.honey, { from: 0.1, thick: 0.02, n: 3 }, { x: k * 0.008, y: 0.732, z: 0.102, rz: k * 1.15 })),
        ],
      }),
    }),
    load: merge([...jar(-0.08, 0.36, 1.1), ...jar(-0.31, 0.12, 1.1), ...jar(-0.06, 0.09, 1.2), ...jar(0.16, 0.27, 0.95), ...jar(-0.1, -0.2, 0.95)]),
    pose: (b, { t, go, spin }) => {
      // Reach forward, push off, and again.
      const k = spin * 0.55;
      const stroke = Math.sin(k) * go;
      const lift = Math.max(0, Math.cos(k)) * 0.22 * go;
      const top = _a.set(0.42, 1.02 + lift, 0.0 + stroke * 0.05);
      const foot = _b.set(0.74, -0.3 + lift, 0.06 - stroke * 0.42);
      span(b.pole, top, foot);
      const grip = (q) => [lerp(top.x, foot.x, q), lerp(top.y, foot.y, q), lerp(top.z, foot.z, q)];
      busy(b, 'man', POLER, grip(0.42 + lift * 0.5), grip(0.27 + lift * 0.5), { face: 1.0, lean: 0.06 + stroke * 0.12, turn: -0.75 + Math.sin(t * 0.5) * 0.25 * (1 - go) });
    },
    size: [1.45, 1.0, 1.1],
  };
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

// ---- Leafboat ------------------------------------------------------------------------------------

/** Half the width, and the height of the keel, of a leaf that curls up into a boat, at t from the stern (0) to the bow. */
const leafWide = (t, W) => (W / 2) * Math.max(0.03, Math.sin(Math.PI * t ** 1.15)) ** 0.62;
const leafRise = (t) => 0.2 * (2 * t - 1) ** 4 + 0.05 * (2 * t - 1) ** 2;

/** One skin of that leaf, `L` long and `W` wide; `lift` and `slim` keep the inner one inside the outer. */
function leafHull(L, W, color, { lift = 0, slim = 1, thick = 0.03 } = {}) {
  const g = new THREE.BoxGeometry(1, 1, 1, 8, 14, 1);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const a = pos.getX(i) * 2 * 1.35;
    const t = 0.5 - pos.getY(i);
    const inside = pos.getZ(i) > 0 ? 1 : 0;
    const w = leafWide(t, W);
    pos.setXYZ(i, w * (slim - inside * thick) * (Math.sin(a) / Math.sin(1.35)), -0.1 + lift + inside * thick + leafRise(t) + 0.33 * (1 - Math.cos(a)) * Math.sqrt((2 * w) / W), (t - 0.5) * L);
  }
  g.computeVertexNormals();
  return part(g, color);
}

function leafboat(tc) {
  const [L, W] = [1.5, 0.74];
  const edge = (k) => Array.from({ length: 9 }, (_, i) => {
    const t = 0.02 + (i / 8) * 0.965;
    const w = leafWide(t, W);
    return [k * w * 0.985, -0.085 + leafRise(t) + 0.33 * (1 - Math.cos(1.35)) * Math.sqrt((2 * w) / W), (t - 0.5) * L];
  });
  const vein = (t, k) => {
    const at = (u, s) => {
      const w = leafWide(s, W);
      const a = u * 1.35;
      return [k * w * 0.93 * (Math.sin(a) / Math.sin(1.35)), -0.045 + leafRise(s) + 0.33 * (1 - Math.cos(a)) * Math.sqrt((2 * w) / W), (s - 0.5) * L];
    };
    return bent([at(0.05, t - 0.1), at(0.5, t - 0.04), at(0.93, t + 0.03)], [0.016, 0.006], '#c9dd8c', 4, 5);
  };
  const deck = { bow: 0.5, stern: 0.4, transom: 0.3 };
  const hull = [
    leafHull(L, W, ELF.moss),
    leafHull(L, W, ELF.leaf, { lift: 0.022, slim: 0.96 }),
    ...both((k) => [bent(edge(k), [0.018, 0.027, 0.027, 0.027], tc.main, 20, 6), ...[0.3, 0.46, 0.62, 0.78].map((t) => vein(t, k))]),
    // The stalk runs along the keel and curls up at the bow, and the leaf's tip at the stern.
    bent([[0, -0.1, -0.66], [0, -0.115, 0], [0, 0.03, 0.62], [0, 0.26, 0.82], [0, 0.52, 0.88], [0, 0.7, 0.78], [0, 0.7, 0.63], [0, 0.59, 0.6], [0, 0.56, 0.68]], [0.02, 0.035, 0.05, 0.048, 0.044, 0.038, 0.032, 0.026, 0.018], '#a9c561', 30, 8),
    ...ribbed(0.2, 0.34, ELF.leaf, '#c9dd8c', { from: 0.25, belly: 0.05, curl: 0.16, thick: 0.02, n: 6 }, { y: 0.16, z: -0.7, rx: Math.PI - 0.5 }),
    hoop(0.052, 0.016, tc.main, { y: 0.26, z: 0.82, rx: 1.2 }, Math.PI * 2, 10),
    // A floor to stand on.
    course(1.0, 0.44, 0.035, 0.045, ELF.wood, deck),
    ...deckStuds(1.0, 0.44, 0.075, ELF.wood, deck),
    cyl(0.02, 0.028, 1.22, 8, ELF.darkWood, { y: 0.66, z: -0.12 }),
    sphere(0.03, ELF.gold, { y: 1.28, z: -0.12 }, 8, 6),
    ...aboard(0.05, 0.08, -0.46, { skin: '#c98f62', hair: HAIR.chestnut, shirt: tc.main }),
  ];
  const people = [['#f0cba9', HAIR.copper], ['#8a5636', HAIR.black], ['#d99a6c', HAIR.silver], ['#6f4530', HAIR.chestnut], ['#e2b48c', HAIR.honey]];
  const seats = [[-0.13, 0.36], [0.13, 0.3], [-0.14, 0.08], [0.13, 0.03], [-0.13, -0.26]];
  return {
    rig: jointed({
      hull: { at: ORIGIN, geos: hull },
      sail: {
        at: [0, 0.26, -0.12],
        geos: leafSail(tc, 0.78, 0.98, 0.24, -0.07, [[0.28, 0.24], [0.45, 0.31], [0.62, 0.31], [0.78, 0.2]]),
      },
      oar: { at: [-0.14, 0.42, -0.52], geos: [bar([-0.06, 0.5, -0.42], [-0.28, 0.0, -0.78], 0.014, 0.014, ELF.lightWood, 6), aim(leaf(0.13, 0.24, ELF.wood, { from: 0.1, thick: 0.02, n: 4 }), [-0.26, 0.04, -0.75], [-0.22, -0.5, -0.36])].flat() },
    }),
    load: merge([
      ...seats.flatMap(([x, z], i) => aboard(x, 0.08, z, { skin: people[i][0], hair: people[i][1], shirt: i % 2 ? ELF.cream : tc.main, ry: (i % 3) * 0.4 - 0.4, deep: 0.03 })),
      // And their bundles.
      sphere(0.085, tc.light, { x: 0.13, y: 0.14, z: -0.22, sy: 0.85 }, 10, 7),
      cyl(0.02, 0.035, 0.05, 7, tc.dark, { x: 0.13, y: 0.22, z: -0.22 }),
      ...acorn(0.055, 9).map((g) => g.translate(0.0, 0.14, 0.2)),
    ]),
    pose: (b, { t, go }) => {
      b.sail.rotation.set(-0.16 - go * 0.07 + Math.sin(t * 1.3) * 0.025, Math.sin(t * 0.6) * 0.14 * (1 - go * 0.5), 0);
      b.sail.scale.z = 0.75 + go * 0.55 + Math.sin(t * 2.1) * 0.06;
      b.oar.rotation.set(0, Math.sin(t * 1.4) * (0.08 + go * 0.18), 0);
    },
    size: [1.65, 0.78, 1.25],
  };
}

// ---- Swan Sloop -------------------------------------------------------------------------------------

function swanSloop(tc) {
  const wing = (k) => {
    const row = (n, len, more, z0, step, y) => Array.from({ length: n }, (_, i) => [[k * (0.27 + i * 0.004), y, z0 - i * step], [k * (0.34 + i * 0.035), 0.95 - i * 0.12, -0.42 - i * 0.17], len + i * more, (k * Math.PI) / 2]);
    return [
      ...plumes(row(7, 0.46, 0.042, 0.33, 0.1, 0.2), 0.17, (i) => (i % 2 ? SHADE : SWAN)),
      ...plumes(row(6, 0.29, 0.02, 0.34, 0.1, 0.2).map(([at, ...rest]) => [[at[0] + k * 0.038, at[1], at[2]], ...rest]), 0.15, (i) => (i % 2 ? tc.main : tc.light)),
      ...plumes(row(5, 0.17, 0.012, 0.33, 0.1, 0.19).map(([at, ...rest]) => [[at[0] + k * 0.066, at[1] - 0.01, at[2]], ...rest]), 0.14, () => SWAN),
    ];
  };
  const hull = [
    sphere(0.5, SWAN, { y: 0.1, z: -0.02, sx: 0.62, sy: 0.54, sz: 1.38 }, 22, 13),
    sphere(0.3, SWAN, { y: 0.17, z: 0.46, sx: 0.8, sy: 0.85, sz: 0.85 }, 16, 10),
    // A deck on her back, its edge in team color.
    cyl(0.215, 0.225, 0.05, 20, ELF.wood, { y: 0.35, z: -0.1, sz: 1.75 }),
    hoop(0.224, 0.026, tc.main, { y: 0.372, z: -0.1, rx: Math.PI / 2, sy: 1.75 }, Math.PI * 2, 24),
    ...[[-0.1, -0.1], [0.1, -0.1], [-0.1, 0.1], [0.1, 0.1], [0, -0.32]].map(([x, z]) => cyl(0.055, 0.055, 0.026, 9, ELF.wood, { x, y: 0.385, z })),
    // Her tail.
    ...plumes([-0.5, -0.25, 0, 0.25, 0.5].map((a) => [[a * 0.22, 0.2, -0.55], [a * 0.9, 0.75 - Math.abs(a) * 0.4, -1], 0.34 - Math.abs(a) * 0.1]), 0.15, (i) => (i % 2 ? SHADE : SWAN)),
    cyl(0.017, 0.025, 0.98, 8, ELF.lightWood, { y: 0.84, z: -0.12 }),
    sphere(0.03, ELF.gold, { y: 1.34, z: -0.12 }, 8, 6),
    ...aboard(0.0, 0.37, -0.36, { skin: '#d99a6c', hair: HAIR.black, shirt: tc.main }),
    ...aboard(0.0, 0.37, 0.16, { skin: '#f0cba9', hair: HAIR.copper, shirt: ELF.cream }),
  ];
  return {
    rig: jointed({
      hull: { at: ORIGIN, geos: hull },
      sail: { at: [0, 0.5, -0.12], geos: leafSail(tc, 0.62, 0.8, 0.5, -0.075, [[0.36, 0.2], [0.58, 0.24]]) },
      wingL: { at: [-0.27, 0.2, 0.1], geos: wing(-1) },
      wingR: { at: [0.27, 0.2, 0.1], geos: wing(1) },
      neck: { at: [0, 0.24, 0.56], geos: [bent([[0, 0.12, 0.44], [0, 0.32, 0.68], [0, 0.55, 0.72], [0, 0.74, 0.63]], [0.19, 0.125, 0.092, 0.078], SWAN, 10, 12), cyl(0.105, 0.11, 0.05, 14, tc.main, { y: 0.52, z: 0.722, rx: -0.12 }), ...both((k) => leaf(0.09, 0.15, tc.main, { from: 0.1, thick: 0.018, n: 3 }, { x: k * 0.02, y: 0.53, z: 0.82, rz: k * 0.5, rx: 0.12 })), sphere(0.03, ELF.gold, { y: 0.53, z: 0.832 }, 8, 6)] },
      throat: { at: [0, 0.74, 0.63], parent: 'neck', geos: [sphere(0.078, SWAN, { y: 0.74, z: 0.63 }, 10, 7), bent([[0, 0.74, 0.63], [0, 0.9, 0.6], [0, 1.03, 0.66], [0, 1.06, 0.72]], [0.078, 0.068, 0.068, 0.07], SWAN, 6, 11)] },
      head: {
        at: [0, 1.04, 0.69],
        parent: 'throat',
        geos: [
          sphere(0.092, SWAN, { y: 1.06, z: 0.73, sy: 0.95, sz: 1.18 }, 14, 10),
          // The mask, the knob and a beak that means what it says.
          cyl(0.034, 0.062, 0.1, 10, C.black, { y: 1.048, z: 0.822, rx: Math.PI / 2 + 0.14, sx: 1.0 }),
          cyl(0.018, 0.046, 0.15, 10, '#f08a2c', { y: 1.03, z: 0.9, rx: Math.PI / 2 + 0.14, sz: 0.7 }),
          sphere(0.026, C.black, { y: 1.095, z: 0.825 }, 8, 6),
          ...both((k) => [sphere(0.017, C.black, { x: k * 0.072, y: 1.085, z: 0.775, sz: 1.3 }, 7, 5), sphere(0.006, '#ffffff', { x: k * 0.085, y: 1.093, z: 0.785 }, 5, 4)]),
        ],
      },
    }),
    pose: (b, { t, go, ready, strike }) => {
      const paddle = Math.sin(t * 2.2) * 0.04 * go;
      b.neck.rotation.set(Math.sin(t * 0.8) * 0.04 - ready * 0.26 + strike * 0.3 + go * 0.05 + paddle, Math.sin(t * 0.45) * 0.14 * (1 - go), 0);
      b.throat.rotation.x = -ready * 0.36 + strike * 0.5 - paddle;
      b.head.rotation.x = ready * 0.55 - strike * 0.7 - go * 0.05;
      // Wings up when she is angry.
      const up = 0.05 * Math.sin(t * 1.1) + 0.12 * go + 0.3 * Math.max(ready, strike);
      b.wingL.rotation.set(0, -up * 0.25, up);
      b.wingR.rotation.set(0, up * 0.25, -up);
      b.sail.rotation.set(-0.14 - go * 0.06, Math.sin(t * 0.7) * 0.1, 0);
      b.sail.scale.z = 0.8 + go * 0.5 + Math.sin(t * 2) * 0.06;
    },
    size: [1.75, 0.66, 1.3],
  };
}

// ---- Great Heron ------------------------------------------------------------------------------------

function greatHeron(tc) {
  const o = { bow: 0.52, stern: 0.24, transom: 0.5 };
  const hull = [
    course(1.96, 0.58, 0.1, -0.05, SLATE, o),
    course(2.06, 0.7, 0.1, 0.05, '#a9b7c0', o),
    course(2.14, 0.8, 0.11, 0.15, HERON, o),
    course(2.17, 0.83, 0.055, 0.26, tc.main, o),
    course(2.1, 0.76, 0.03, 0.31, ELF.wood, o),
    rim(2.17, 0.83, 0.06, 0.315, '#eef2f3', o, 0.045),
    ...deckStuds(2.0, 0.66, 0.338, ELF.wood, o, (x, z) => Math.abs(z) > 0.72 || Math.abs(x) > 0.25),
    // Her breast, her shoulders, and a tail of long feathers.
    sphere(0.3, HERON, { y: 0.28, z: 0.72, sx: 0.85, sz: 1.05 }, 16, 10),
    ...plumes([-0.6, -0.3, 0, 0.3, 0.6].map((a) => [[a * 0.32, 0.27, -0.9], [a * 0.7, 0.5 - Math.abs(a) * 0.2, -1], 0.46 - Math.abs(a) * 0.14]), 0.18, (i) => [HERON, SLATE, tc.main, SLATE, HERON][i]),
    // A cabin like an upturned nest, and the big stern lantern on a bent twig.
    cyl(0.2, 0.24, 0.17, 16, '#eef2f3', { y: 0.42, z: -0.62 }),
    part(new THREE.SphereGeometry(0.265, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), tc.main, { y: 0.5, z: -0.62, sy: 0.62 }),
    hoop(0.262, 0.022, ELF.gold, { y: 0.505, z: -0.62, rx: Math.PI / 2 }, Math.PI * 2, 20),
    cyl(0.055, 0.055, 0.035, 10, tc.light, { y: 0.67, z: -0.62 }),
    bent([[0, 0.34, -0.93], [0, 0.72, -1.02], [0, 1.02, -0.94], [0, 1.05, -0.8]], [0.03, 0.024, 0.02, 0.014], ELF.wood, 8, 6),
    ...aboard(-0.02, 0.34, 0.42, { skin: '#8a5636', hair: HAIR.silver, shirt: tc.main }),
    ...aboard(0.1, 0.34, -0.05, { skin: '#e2b48c', hair: HAIR.copper, shirt: ELF.cream, ry: 0.5 }),
  ];
  const glow = [];
  const lamp = (x, y, z, r) => {
    hull.push(cyl(r * 0.35, r * 1.05, r * 0.7, 8, ELF.silver, { x, y: y + r * 1.25, z }), cyl(r * 0.8, r * 0.7, r * 0.35, 8, ELF.silver, { x, y: y - r * 1.05, z }));
    glow.push(sphere(r, '#ffc65c', { x, y, z }, 9, 6), sphere(r * 0.72, '#fff2c4', { x, y: y + r * 0.42, z }, 7, 5));
  };
  // A row of lanterns along either side, following the hull.
  for (const k of [-1, 1]) for (const [z, x] of [[-0.78, 0.31], [-0.5, 0.4], [-0.21, 0.415], [0.08, 0.405], [0.34, 0.345], [0.57, 0.25]]) {
    lamp(k * x, 0.44, z, 0.043);
    hull.push(cyl(0.012, 0.014, 0.05, 5, ELF.darkSilver, { x: k * x, y: 0.375, z }));
  }
  lamp(0, 0.93, -0.79, 0.075);
  // Two pairs of wings for sails: a spar in front, long feathers behind it.
  const wing = (k, z, size) => {
    const at = [k * 0.3, 0.36, z];
    const dirs = [0.02, 0.19, 0.36, 0.53, 0.7, 0.87].map((a, i) => [at, [k * Math.sin(a), Math.cos(a), -0.12 - i * 0.05], size * (0.98 - Math.abs(i - 1.5) * 0.07), 0]);
    const short = dirs.slice(0, 5).map(([, dir, len], i) => [[at[0] + dir[0] * 0.03, at[1], at[2] + 0.026], [k * Math.sin(0.11 + i * 0.17), Math.cos(0.11 + i * 0.17), dir[2]], len * 0.55, 0]);
    return [
      ...plumes(dirs, 0.23 * size, (i) => (i % 2 ? HERON : tc.main)),
      ...plumes(short, 0.2 * size, (i) => (i % 2 ? tc.light : '#eef2f3')),
      bar([at[0], at[1] - 0.05, at[2] + 0.03], [at[0] + k * 0.1 * size, at[1] + 0.62 * size, at[2] + 0.0], 0.026, 0.014, ELF.darkWood, 7),
      sphere(0.05, ELF.gold, { x: at[0], y: at[1], z: at[2] + 0.035 }, 9, 6),
    ];
  };
  const joint = (k, z, size) => ({ at: [k * 0.3, 0.36, z], geos: wing(k, z, size) });
  return {
    rig: jointed({
      hull: { at: ORIGIN, geos: hull },
      foreL: joint(-1, 0.3, 1.0),
      foreR: joint(1, 0.3, 1.0),
      aftL: joint(-1, -0.28, 0.84),
      aftR: joint(1, -0.28, 0.84),
      neck: { at: [0, 0.38, 0.85], geos: [bent([[0, 0.25, 0.72], [0, 0.5, 0.98], [0, 0.78, 1.03], [0, 0.98, 0.9]], [0.21, 0.125, 0.085, 0.072], HERON, 10, 12), bent([[0, 0.34, 0.93], [0, 0.54, 1.07], [0, 0.78, 1.085]], [0.06, 0.05, 0.03], '#f4f6f6', 5, 8), cyl(0.108, 0.115, 0.055, 14, tc.main, { y: 0.63, z: 1.03, rx: 0.02 })] },
      throat: { at: [0, 0.98, 0.9], parent: 'neck', geos: [sphere(0.073, HERON, { y: 0.98, z: 0.9 }, 10, 7), bent([[0, 0.98, 0.9], [0, 1.18, 0.77], [0, 1.4, 0.77], [0, 1.53, 0.88]], [0.072, 0.063, 0.06, 0.062], HERON, 9, 11)] },
      head: {
        at: [0, 1.52, 0.86],
        parent: 'throat',
        geos: [
          sphere(0.09, '#eef2f3', { y: 1.55, z: 0.92, sy: 0.9, sz: 1.35 }, 14, 10),
          // A long dagger of a beak, a dark stripe over the eye, and two plumes behind.
          cyl(0.004, 0.05, 0.42, 9, '#e8a33a', { y: 1.525, z: 1.22, rx: Math.PI / 2 + 0.06, sz: 0.8 }),
          cyl(0.003, 0.03, 0.3, 7, '#b8742a', { y: 1.5, z: 1.16, rx: Math.PI / 2 + 0.03 }),
          ...both((k) => [
            leaf(0.055, 0.26, '#2f3b46', { from: 0.1, thick: 0.022, n: 4 }, { x: k * 0.06, y: 1.595, z: 0.99, rx: Math.PI / 2 - 0.12, rz: 0 }),
            sphere(0.021, ELF.lantern, { x: k * 0.074, y: 1.565, z: 0.975 }, 8, 6),
            sphere(0.011, C.black, { x: k * 0.091, y: 1.567, z: 0.982 }, 6, 5),
            ...aim(leaf(0.06, 0.42, k > 0 ? tc.main : tc.light, { from: 0.1, belly: 0.05, thick: 0.016, n: 5 }), [k * 0.025, 1.6, 0.84], [k * 0.12, -0.12, -1]),
          ]),
        ],
      },
      // The next lantern to throw hangs from her beak.
      lamp: { at: [0, 1.51, 1.33], parent: 'head', geos: [bar([0, 1.52, 1.33], [0, 1.38, 1.33], 0.007, 0.007, ELF.darkWood, 4), cyl(0.03, 0.07, 0.05, 8, ELF.silver, { y: 1.37, z: 1.33 }), sphere(0.066, '#ffc65c', { y: 1.31, z: 1.33 }, 10, 7), sphere(0.05, '#fff2c4', { y: 1.335, z: 1.345 }, 8, 6), cyl(0.05, 0.045, 0.025, 8, ELF.silver, { y: 1.245, z: 1.33 })] },
    }),
    glow: merge(glow),
    pose: (b, { t, go, ready, strike, since }) => {
      b.neck.rotation.set(Math.sin(t * 0.6) * 0.03 - ready * 0.24 + strike * 0.28, Math.sin(t * 0.37) * 0.16 * (1 - go), 0);
      b.throat.rotation.x = Math.sin(t * 0.6 + 1) * 0.04 - ready * 0.48 + strike * 0.6;
      b.head.rotation.x = ready * 0.55 - strike * 0.65 + Math.sin(t * 0.6 + 2) * 0.05;
      b.lamp.rotation.x = -b.neck.rotation.x - b.throat.rotation.x - b.head.rotation.x + Math.sin(t * 1.9) * 0.12;
      b.lamp.scale.setScalar(since < 1.4 ? 0.001 : smooth((since - 1.4) / 0.4));
      const beat = Math.sin(t * 1.2);
      for (const [name, k, off] of [['foreL', 1, 0], ['foreR', -1, 0], ['aftL', 1, 0.7], ['aftR', -1, 0.7]]) {
        const open = 0.06 * Math.sin(t * 1.2 - off) - 0.1 * go + strike * 0.16;
        b[name].rotation.set(-0.3 - go * 0.1 + beat * 0.02, -k * (0.5 + go * 0.15), k * open);
      }
    },
    size: [2.2, 0.86, 1.7],
  };
}

export const ELF_SHIPS = { tanker: lilyBarge, transport: leafboat, destroyer: swanSloop, battleship: greatHeron };

// ---- Nautilus ---------------------------------------------------------------------------------------------

/** Joints as given, `k` times the size. */
const grown = (joints, k) => jointed(Object.fromEntries(Object.entries(joints).map(([name, j]) => [name, { ...j, at: j.at.map((v) => v * k), geos: j.geos.map((g) => g.scale(k, k, k)) }])));

export function nautilus(tc) {
  const TURN = Math.PI * 2;
  const [R, CY, CZ] = [0.3, 0.32, -0.04];
  const SEGS = 14;
  const RINGS = 46;
  const LONG = 1.62; // turns that show
  // Out of the middle, over the top, down behind and forward along the bottom.
  const spiral = Array.from({ length: 30 }, (_, i) => {
    const q = (i / 29) * LONG * TURN - LONG * TURN;
    const r = R * 3.1 ** (q / TURN);
    return [0, CY - Math.cos(q) * r, CZ + Math.sin(q) * r];
  });
  const small = 3.1 ** -LONG;
  const shell = bent([...spiral, [0, CY - R, CZ + 0.1], [0, CY - R + 0.015, CZ + 0.22]], [0.235 * small, 0.245], '#f4ead2', RINGS, SEGS);
  // Brown flames across its back, as if painted with a wide brush.
  const [color, brown, pale] = [shell.attributes.color, new THREE.Color('#9a5a30'), new THREE.Color('#c98f58')];
  for (let i = 0; i < color.count; i++) {
    const along = Math.floor(i / (6 * SEGS));
    if (along % 4 < 2 && along < RINGS - 7) color.setXYZ(i, ...(along % 4 ? pale : brown));
  }
  shell.scale(1.22, 1, 1);
  const front = CZ + 0.22;
  const y = CY - R + 0.015;
  const collar = (r, w, z, tint) => cyl(r, r, w, 22, tint, { y, z, rx: Math.PI / 2, sx: 1.22 });
  const hull = [
    shell,
    // A collar in team color where shell and window meet, and over the top a crest in the same.
    collar(0.262, 0.1, front - 0.04, tc.main),
    collar(0.268, 0.024, front - 0.09, tc.light),
    hoop(0.225, 0.04, ELF.gold, { y, z: front + 0.025, sx: 1.2 }, Math.PI * 2, 22),
    ...ring(8, (a) => sphere(0.018, '#8a6420', { x: Math.sin(a) * 0.27, y: y + Math.cos(a) * 0.225, z: front + 0.058 }, 6, 4)),
    sphere(0.215, '#bfe3e4', { y, z: front - 0.0, sx: 1.18, sz: 0.38 }, 18, 10),
    // Whoever steers looks out of it.
    ...elfHead(y + 0.045, front + 0.02, { skin: '#c98f62', hair: HAIR.copper, r: 0.12, look: 'cheerful', ear: { len: 0.1 } }),
    ...both((k) => bar([k * 0.16, y - 0.12, front + 0.05], [k * 0.05, y - 0.19, front + 0.09], 0.012, 0.012, ELF.gold, 5)),
    // The hatch.
    cyl(0.075, 0.09, 0.06, 12, ELF.gold, { y: CY + 0.265, z: CZ - 0.02 }),
    cyl(0.08, 0.08, 0.03, 12, tc.main, { y: CY + 0.3, z: CZ - 0.02 }),
    ...both((k) => cyl(0.05, 0.05, 0.05, 10, ELF.gold, { x: k * 0.27, y: 0.03, z: -0.06, rz: Math.PI / 2 })),
  ];
  const paddle = (k) => [bar([k * 0.27, 0.03, -0.06], [k * 0.4, 0.02, -0.08], 0.018, 0.016, ELF.gold, 6), ...aim(leaf(0.17, 0.27, tc.main, { from: 0.1, thick: 0.026, widest: 0.6, n: 5 }, { rx: 0, ry: 0 }), [k * 0.37, 0.02, -0.08], [k, -0.12, -0.45])];
  const stalk = [
    bent([[0.13, CY + 0.1, CZ + 0.16], [0.15, CY + 0.28, CZ + 0.22], [0.13, CY + 0.42, CZ + 0.18], [0.13, CY + 0.52, CZ + 0.24]], [0.026, 0.022, 0.02, 0.022], ELF.moss, 8, 7),
    leaf(0.07, 0.13, ELF.leaf, { thick: 0.012, n: 3 }, { x: 0.15, y: CY + 0.3, z: CZ + 0.21, rx: 0.9, rz: 0.9 }),
    sphere(0.056, ELF.moss, { x: 0.13, y: CY + 0.55, z: CZ + 0.26 }, 10, 7),
    cyl(0.044, 0.044, 0.05, 12, ELF.gold, { x: 0.13, y: CY + 0.55, z: CZ + 0.3, rx: Math.PI / 2 }),
    cyl(0.034, 0.034, 0.056, 10, '#bff0ff', { x: 0.13, y: CY + 0.55, z: CZ + 0.301, rx: Math.PI / 2 }),
  ];
  // Feelers under the window: it came with the shell.
  const feelers = (k) => [0, 1, 2].map((i) => bent([[k * (0.03 + i * 0.055), y - 0.19 + i * 0.02, front], [k * (0.04 + i * 0.08), y - 0.23 + i * 0.015, front + 0.11], [k * (0.05 + i * 0.085), y - 0.19 + i * 0.03, front + 0.22 - i * 0.02], [k * (0.07 + i * 0.1), y - 0.13 + i * 0.03, front + 0.25 - i * 0.02]], [0.028, 0.022, 0.016, 0.005], i % 2 ? '#f0c4a8' : '#e6a98c', 6, 6));
  return {
    ...grown({
      hull: { at: [0, 0.06, 0], geos: hull },
      scope: { at: [0.13, CY + 0.1, CZ + 0.16], parent: 'hull', geos: stalk },
      finL: { at: [0.27, 0.03, -0.06], parent: 'hull', geos: paddle(1) },
      finR: { at: [-0.27, 0.03, -0.06], parent: 'hull', geos: paddle(-1) },
      feelL: { at: [0.06, y - 0.19, front], parent: 'hull', geos: feelers(1) },
      feelR: { at: [-0.06, y - 0.19, front], parent: 'hull', geos: feelers(-1) },
    }, 1.15),
    glow: merge(both((k) => sphere(0.036, '#ffe6a0', { x: k * 0.3, y: y + 0.13, z: front + 0.05 }, 9, 6))).translate(0, -0.06, 0).scale(1.15, 1.15, 1.15),
    glowOn: 'hull',
    move: (b, { ph, w, kick, stroke, rise }) => {
      // Two paddles, one after the other, like somebody who has just learned to swim.
      b.finL.rotation.set(Math.sin(stroke) * (0.35 + 0.5 * w), Math.cos(stroke) * 0.4 * w, -0.1);
      b.finR.rotation.set(-Math.sin(stroke) * (0.35 + 0.5 * w), Math.cos(stroke) * 0.4 * w, 0.1);
      b.feelL.rotation.set(Math.sin(ph * 1.6) * 0.16 - kick * 0.7, Math.sin(ph * 1.1) * 0.14, 0);
      b.feelR.rotation.set(Math.sin(ph * 1.6 + 1) * 0.16 - kick * 0.7, Math.sin(ph * 1.1 + 2) * 0.14, 0);
      b.scope.rotation.set(Math.sin(ph * 0.9) * 0.05, (1 - w) * 0.9 * Math.sin(ph * 0.6), Math.sin(ph * 0.7) * 0.05);
      b.scope.position.y = b.scope.userData.rest.y - 0.08 * rise;
    },
    depth: 0.42,
    size: [1.3, 0.7, 1.0],
    nose: 0.62,
  };
}
