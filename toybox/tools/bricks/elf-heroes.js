// The elves' two heroes for the brick style: Queen Ilsabet Larkspur, tall and
// calm, and Nettle Quickwood, short and neither. Built like the other elves on
// foot (elf-units.js), and moved by the same figure.

import { ELF, HAIR, ORIGIN, arm, bent, blossom, both, bowJoints, elfHead, hoop, leaf, legs, pose, quiver, ribbed, ring, tile } from './elf-unit-kit.js';
import { cyl, sphere } from './kit.js';
import { jointed } from './rigged.js';

const LARKSPUR = '#5b62d6';

// ---- Ilsabet Larkspur --------------------------------------------------------------------

/** Living twigs woven into a ring, some standing up, with larkspur on them. */
function twigCrown(y, z) {
  const R = 0.108;
  const twigs = ring(9, (a, i) => {
    const h = [0.15, 0.085, 0.115][i % 3] * (Math.cos(a) > 0.3 ? 1.2 : 1);
    const at = (d, r) => [Math.sin(a + d) * r, 0, Math.cos(a + d) * r];
    const [x0, , z0] = at(-0.25, R);
    const [x1, , z1] = at(0, R * 1.08);
    const [x2, , z2] = at(0.08, R * 1.22);
    return bent([[x0, y, z + z0], [x1, y + h * 0.35, z + z1], [x2, y + h, z + z2]], [0.013, 0.01, 0.003], i % 2 ? ELF.wood : ELF.lightWood, 4, 5);
  });
  return [
    hoop(R, 0.014, ELF.wood, { y, z, rx: Math.PI / 2 + 0.05 }),
    hoop(R * 1.01, 0.009, ELF.lightWood, { y: y + 0.013, z, rx: Math.PI / 2 - 0.1 }),
    ...twigs,
    ...ring(7, (a, i) => blossom(Math.sin(a) * R * 1.12, y + 0.028 + (i % 2) * 0.03, z + Math.cos(a) * R * 1.12, i % 2 ? 0.024 : 0.03, i % 3 === 1 ? '#8a7fe8' : LARKSPUR, { rx: -0.3, ry: a }, '#ffffff'), 0.22).flat(),
    ...ring(5, (a) => leaf(0.028, 0.06, ELF.leaf, { n: 3, thick: 0.01 }, { x: Math.sin(a) * R * 1.1, y: y + 0.03, z: z + Math.cos(a) * R * 1.1, ry: a, rx: Math.PI - 0.6 }), 0.9),
  ];
}

export function queen(tc) {
  const skin = '#a06c47';
  const hair = HAIR.silver;
  const cloth = { sleeve: ELF.cream, fore: ELF.silver, hand: skin, cuff: ELF.gold, r: 0.046 };
  const [armL, foreL] = arm(-0.16, 1.0, 0.17, cloth);
  const [armR, foreR] = arm(0.16, 1.0, 0.17, cloth);
  const [legL, legR] = legs(0.065, 0.4, { thigh: ELF.cream, boot: ELF.silver, r: 0.046 });
  // Shoulders of three leaves, one over the other.
  const spaulder = (k) => [0, 1, 2].flatMap((i) => ribbed(0.15 - i * 0.012, 0.16, i % 2 ? '#e4eaec' : ELF.silver, ELF.gold, { belly: 0.02, curl: 0.06, fold: 0.04, thick: 0.018, n: 4 }, { x: k * (0.176 + i * 0.016), y: 1.085 - i * 0.035, ry: (k * Math.PI) / 2 }).slice(0, i === 2 ? 2 : 1));
  return {
    ...jointed({
      body: {
        at: [0, 0.68, 0],
        geos: [
          sphere(0.148, ELF.cream, { y: 0.965, sy: 0.9, sz: 0.77 }, 18, 11),
          cyl(0.108, 0.112, 0.16, 16, ELF.cream, { y: 0.84, sz: 0.82 }),
          // Dress armor: a cuirass of silver leaves, edged with gold.
          ...ribbed(0.25, 0.33, ELF.silver, ELF.gold, { from: 0.14, belly: 0.035, fold: 0.05, thick: 0.022, n: 7 }, { y: 1.09, z: 0.092 }),
          ...both((k) => leaf(0.13, 0.24, '#e4eaec', { belly: 0.03, fold: 0.02, thick: 0.018 }, { x: k * 0.082, y: 0.985, z: 0.088, ry: k * 0.6, rz: -k * 0.2 })),
          sphere(0.024, LARKSPUR, { y: 1.0, z: 0.137, sz: 0.6 }, 9, 7),
          cyl(0.119, 0.124, 0.038, 16, ELF.gold, { y: 0.765, sz: 0.85 }),
          ...ring(7, (a, i) => leaf(0.12, 0.2, i % 2 ? '#e4eaec' : ELF.silver, { from: 0.08, curl: 0.035, fold: 0.015, thick: 0.018, n: 4 }, { x: Math.sin(a) * 0.116, y: 0.765, z: Math.cos(a) * 0.098, ry: a, rx: -0.24 * Math.cos(a), rz: 0.24 * Math.sin(a) })),
          cyl(0.036, 0.048, 0.08, 10, skin, { y: 1.11 }),
          hoop(0.05, 0.012, ELF.gold, { y: 1.085, rx: Math.PI / 2 }),
          ...spaulder(-1),
          ...spaulder(1),
          // The cloak's collar, and a band of team color down the front of her dress.
          hoop(0.085, 0.032, tc.main, { y: 1.075, z: -0.018, rx: Math.PI / 2 - 0.25 }),
        ],
      },
      skirt: {
        at: [0, 0.75, 0],
        parent: 'body',
        geos: [
          bent([[0, 0.76, 0], [0, 0.58, 0], [0, 0.28, -0.012], [0, 0.03, -0.03]], [0.112, 0.145, 0.205, 0.275], ELF.cream, 7, 20),
          ...ring(8, (a) => bent([[Math.sin(a) * 0.12, 0.72, Math.cos(a) * 0.12], [Math.sin(a) * 0.182, 0.38, Math.cos(a) * 0.182], [Math.sin(a) * 0.268, 0.05, Math.cos(a) * 0.268 - 0.03]], [0.006, 0.017, 0.027], '#fbf4e2', 4, 5), 0.4),
          leaf(0.15, 0.66, tc.main, { from: 0.1, widest: 0.8, belly: -0.015, thick: 0.02 }, { y: 0.755, z: 0.124, rx: -0.215 }),
          leaf(0.03, 0.6, ELF.silver, { from: 0.1, widest: 0.8, belly: -0.015, thick: 0.03 }, { y: 0.755, z: 0.124, rx: -0.215 }),
          hoop(0.272, 0.016, ELF.silver, { y: 0.04, z: -0.03, rx: Math.PI / 2 }),
          cyl(0.266, 0.272, 0.006, 20, ELF.cream, { y: 0.028, z: -0.03 }),
        ],
      },
      // The cloak: so long that it follows her at a distance.
      cape: {
        at: [0, 1.08, -0.07],
        parent: 'body',
        geos: [
          leaf(0.62, 1.12, tc.main, { from: 0.17, widest: 0.62, belly: -0.05, curl: -0.27, fold: -0.09, thick: 0.026, n: 9 }, { y: 1.085, z: -0.095 }),
          leaf(0.075, 1.1, tc.light, { from: 0.17, widest: 0.62, belly: -0.05, curl: -0.27, thick: 0.046, n: 9 }, { y: 1.085, z: -0.097 }),
          ...both((k) => [0.32, 0.56, 0.8].map((v) => tile(0.17 - Math.abs(v - 0.6) * 0.12, 0.02, 0.014, tc.light, { x: k * 0.085, y: 1.085 - v * 1.12 + 0.05, z: -0.105 - 0.05 * Math.sin(v * 3.14) - 0.27 * v * v + 0.02 - 0.02, rz: k * 0.6, ry: -k * 0.28 }))),
        ],
      },
      head: { at: [0, 1.13, 0], parent: 'body', geos: [...elfHead(1.235, 0.012, { skin, hair, look: 'calm', lips: '#9a3f3c', ear: { len: 0.22, up: 0.34 } }), ...twigCrown(1.305, -0.004)] },
      hair: { at: [0, 1.25, -0.07], parent: 'head', geos: [[0, 0.05, 0.52, 0], [-0.056, 0.042, 0.45, -0.045], [0.056, 0.042, 0.46, 0.045], [-0.092, 0.027, 0.34, -0.03], [0.092, 0.027, 0.35, 0.03]].map(([x, r, len, out]) => bent([[x * 0.7, 1.29, -0.055 - (0.1 - Math.abs(x)) * 0.3], [x, 1.19, -0.115 + Math.abs(x) * 0.55], [x + out * 0.5, 1.24 - len * 0.55, -0.165 + Math.abs(x) * 0.5], [x + out, 1.24 - len, -0.22 + Math.abs(x) * 0.5]], [r * 0.7, r, r * 1.05, 0.004], hair, 8, 7)) },
      armL: { at: [-0.16, 1.0, 0], parent: 'body', geos: armL },
      foreL: { at: [-0.16, 0.83, 0], parent: 'armL', geos: foreL },
      armR: { at: [0.16, 1.0, 0], parent: 'body', geos: armR },
      foreR: { at: [0.16, 0.83, 0], parent: 'armR', geos: foreR },
      legL: { at: [-0.065, 0.4, 0], geos: legL },
      legR: { at: [0.065, 0.4, 0], geos: legR },
      // A slim longsword, its hilt two silver leaves.
      tool: {
        at: ORIGIN,
        geos: [
          leaf(0.05, 0.68, '#eef3f4', { from: 0.3, widest: 0.5, thick: 0.014, n: 5 }, { y: 0.09, rx: Math.PI }),
          leaf(0.014, 0.6, ELF.darkSilver, { from: 0.2, widest: 0.5, thick: 0.02, n: 3 }, { y: 0.09, rx: Math.PI }),
          ...both((k) => leaf(0.055, 0.12, ELF.gold, { thick: 0.02, n: 4, curl: 0.0 }, { y: 0.075, rz: k * 1.9 })),
          cyl(0.013, 0.015, 0.15, 8, ELF.darkLeather, { y: 0.0 }),
          sphere(0.024, LARKSPUR, { y: -0.085 }, 8, 6),
        ],
      },
    }),
    shoulder: 0.17,
    poses: {
      // Both hands on the pommel, the point on the ground: she has time.
      idle: pose([0.035, 0.84, 0.235], [-0.045, 0.8, 0.235], { tilt: Math.PI - 0.06, nod: -0.02 }),
      walk: pose([0.23, 0.76, 0.13], [-0.21, 0.72, 0.08], { lean: 0.04, tilt: 0.12, roll: -0.12 }),
      guard: pose([0.24, 0.9, 0.12], [-0.22, 0.86, 0.17], { twist: 0.15, tilt: 0.35, roll: 0.1 }),
      ready: pose([0.27, 1.16, -0.02], [-0.2, 0.9, 0.24], { twist: 0.45, lean: -0.05, tilt: -0.45, roll: -0.25 }),
      strike: pose([0.0, 0.8, 0.31], [-0.25, 0.86, -0.02], { twist: -0.55, lean: 0.18, tilt: 1.75, roll: 0.45 }),
    },
    lead: 0.4,
    hold: 0.22,
    back: 0.65,
    swing: 0.05,
    stride: 0.3,
    height: 1.48,
    radius: 0.36,
  };
}

// ---- Nettle Quickwood -------------------------------------------------------------------------

export function ranger(tc) {
  const skin = '#f2caab';
  const hair = '#c4562a';
  const jerkin = '#7d8a74';
  const cloth = { sleeve: '#5f6b58', fore: ELF.leather, hand: skin, cuff: tc.main, r: 0.044 };
  const [armL, foreL] = arm(-0.138, 0.79, 0.155, cloth);
  const [armR, foreR] = arm(0.138, 0.79, 0.155, cloth);
  const [legL, legR] = legs(0.063, 0.48, { thigh: '#6a5a45', boot: ELF.darkLeather, cuff: ELF.lightWood, r: 0.05, high: 0.62 });
  const y = 1.02;
  // Hair she cut herself, in the dark, with a hatchet.
  const tuft = (a, up, len, r = 0.036) => {
    const [c, s] = [Math.cos(up), Math.sin(up)];
    const at = (d) => [Math.sin(a) * c * d, y + 0.02 + s * d, -0.015 + Math.cos(a) * c * d];
    return bent([at(0.05), at(0.1), [at(0.1 + len)[0], at(0.1 + len)[1] - len * 0.25, at(0.1 + len)[2]]], [r, r, 0.003], hair, 3, 6);
  };
  const tufts = [[0.35, 0.85, 0.05], [-0.5, 0.9, 0.06], [1.15, 0.62, 0.055], [-1.15, 0.62, 0.05], [2.0, 0.5, 0.075], [-2.0, 0.45, 0.07], [2.75, 0.2, 0.08], [-2.7, 0.25, 0.085], [3.14, 0.75, 0.085], [1.6, 1.1, 0.07], [-1.7, 1.15, 0.065], [2.4, -0.25, 0.06], [-2.4, -0.2, 0.065], [0.05, 0.62, 0.035]];
  return {
    ...jointed({
      body: {
        at: [0, 0.5, 0],
        geos: [
          sphere(0.138, jerkin, { y: 0.75, sy: 0.9, sz: 0.78 }, 16, 10),
          cyl(0.108, 0.112, 0.15, 14, jerkin, { y: 0.645, sz: 0.83 }),
          ...ring(6, (a, i) => leaf(0.15, 0.17, i % 2 ? '#6b7763' : jerkin, { from: 0.1, curl: 0.03, thick: 0.022, n: 4 }, { x: Math.sin(a) * 0.105, y: 0.58, z: Math.cos(a) * 0.09, ry: a, rx: -0.24 * Math.cos(a), rz: 0.24 * Math.sin(a) }), 0.5),
          cyl(0.118, 0.12, 0.04, 14, ELF.leather, { y: 0.575, sz: 0.85 }),
          tile(0.05, 0.05, 0.02, ELF.silver, { y: 0.575, z: 0.104 }),
          ...[0.68, 0.73, 0.78].map((h) => tile(0.06, 0.011, 0.012, ELF.cream, { y: h, z: 0.112 - Math.abs(h - 0.75) * 0.2, rz: 0.12 })),
          bent([[-0.09, 0.86, 0.03], [-0.04, 0.8, 0.112], [0.05, 0.69, 0.113], [0.115, 0.61, 0.03]], [0.015, 0.015], ELF.leather, 8, 5),
          cyl(0.036, 0.05, 0.06, 9, skin, { y: 0.89 }),
          // A scarf wound twice, one end over the shoulder.
          hoop(0.074, 0.036, tc.main, { y: 0.865, rx: Math.PI / 2 - 0.12, sy: 0.92 }),
          hoop(0.068, 0.028, tc.light, { y: 0.9, z: 0.004, rx: Math.PI / 2 + 0.1, sy: 0.92 }),
          leaf(0.08, 0.22, tc.main, { from: 0.12, widest: 0.7, thick: 0.02, n: 4 }, { x: -0.06, y: 0.86, z: 0.1, rz: -0.12, rx: -0.08 }),
          // More arrows than a quiver is made for.
          ...quiver(0.09, 0.73, -0.19, -0.42, tc.light, 12, ELF.darkLeather).map((g) => g.translate(0, 0.02, 0)),
        ],
      },
      // Half a cape: the other half is still on some branch.
      cape: { at: [-0.06, 0.88, -0.06], parent: 'body', geos: [...ribbed(0.34, 0.52, tc.main, tc.light, { from: 0.2, belly: -0.03, fold: -0.05, thick: 0.024, widest: 0.5 }, { x: -0.085, y: 0.885, z: -0.09, rx: 0.1, rz: -0.1, ry: -0.25 }), sphere(0.082, tc.main, { x: -0.138, y: 0.812, sy: 0.75 }, 10, 7)] },
      head: { at: [0, 0.9, 0], parent: 'body', geos: [...elfHead(y, 0.012, { skin, hair, r: 0.108, look: 'stern', freckles: true, ear: { len: 0.21, up: 0.28 } }), ...tufts.map((o) => tuft(...o)), ...ribbed(0.07, 0.17, ELF.leaf, ELF.moss, { belly: 0.02, thick: 0.012, n: 4 }, { x: 0.105, y: y + 0.045, z: -0.015, rx: Math.PI + 0.55, rz: 0.45, ry: 0.3 })] },
      hair: { at: [0.06, 0.88, -0.08], parent: 'body', geos: [leaf(0.075, 0.3, tc.main, { from: 0.12, widest: 0.75, belly: -0.03, thick: 0.02, n: 4 }, { x: 0.07, y: 0.88, z: -0.09, rx: 0.12, rz: 0.2 })] },
      armL: { at: [-0.138, 0.79, 0], parent: 'body', geos: armL },
      foreL: { at: [-0.138, 0.635, 0], parent: 'armL', geos: foreL },
      armR: { at: [0.138, 0.79, 0], parent: 'body', geos: armR },
      foreR: { at: [0.138, 0.635, 0], parent: 'armR', geos: foreR },
      legL: { at: [-0.063, 0.48, 0], geos: legL },
      legR: { at: [0.063, 0.48, 0], geos: legR },
      ...bowJoints(1.3, { wood: '#7a4526', tip: ELF.gold, grip: tc.main, r: 0.023, recurve: 0.13, arrow: tc.light }),
    }),
    bow: { rest: -0.13, half: 0.6175 },
    shoulder: 0.155,
    poses: {
      idle: pose([0.17, 0.62, 0.1], [-0.27, 0.66, 0.13], { tilt: 0.05, roll: 0.12, nod: 0.06 }),
      walk: pose([0.19, 0.58, 0.08], [-0.23, 0.62, 0.1], { lean: 0.13, tilt: 0.55, roll: 0.1 }),
      guard: pose([0.15, 0.96, -0.1], [-0.03, 0.78, 0.29], { twist: 0.55, tilt: 0.15, roll: 0.12, nod: 0.05 }),
      ready: pose([0.05, 0.92, -0.02], [-0.03, 0.9, 0.36], { twist: 0.95, lean: -0.04, nod: 0.05 }),
      strike: pose([0.15, 0.92, -0.12], [-0.03, 0.9, 0.36], { twist: 1.05, lean: -0.07 }),
    },
    lead: 0.55,
    swing: 0.07,
    height: 1.32,
    radius: 0.36,
  };
}
