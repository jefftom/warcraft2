// The elves' buildings on land: Hollow Oak and Crown Oak, Berry Garden, Muster
// Glade, Bowyer, Silversmith, Watch Tree and Thistle Tree, and the Hedge. They
// are grown rather than built: living wood on low stone terraces, under petals
// and leaves in the owner's color. Same conventions as the human designs in
// buildings.js, which merges, caches and draws these.

import { box, cone, cyl, ico, mix, torus } from './geo.js';
import { SWATCH as C } from './palette.js';
import { PT, TAU } from './building-kit.js';
import { bend, log, place, sheet } from './orc-buildings.js';
import {
  CREAM,
  HOLLOW,
  LEAF,
  MOSS,
  PINK,
  SILVER,
  STONE,
  STONE_LIGHT,
  THISTLE,
  WOOD,
  WOOD_DARK,
  WOOD_LIGHT,
  basket,
  bigLeaf,
  blossom,
  bough,
  boulder,
  crown,
  dark,
  flower,
  lamp,
  leafBanner,
  leafCloth,
  leafFlag,
  onWall,
  petalRoof,
  roundDoor,
  roundWindow,
  terrace,
  trunk,
  tuft,
} from './elf-building-kit.js';

const BERRY = ['#c23a4a', '#3f5fc4'];
const STRAW = '#d9bc6a';

// ---- the oaks -----------------------------------------------------------------

/** Trunk, roots, door and lit windows that both oaks share. rAt(y) is how far out the bark stands. */
function oakFoot(p, z0, r, top) {
  const prof = [[PT - 0.1, 1.24], [0.4, 1.08], [0.85, 0.98], [1.5, 0.92], [top - 0.4, 0.94], [top, 1.12]].map(([y, k]) => [y, r * k]);
  trunk(p, 0, z0, prof, { ridges: 13, deep: 0.075, twist: 0.12 });
  // Roots grip the stones all round, except in front of the door.
  for (let i = 0; i < 9; i++) {
    const a = 0.72 + (i / 8) * (TAU - 1.44);
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const far = 1.62 + (i % 3) * 0.1;
    const z = z0 + c * far;
    const end = Math.min(1.8, Math.max(-1.8, z));
    bough(p, bend([s * r * 0.86, 0.85, z0 + c * r * 0.86], [s * r * 1.32, 0.42, z0 + c * r * 1.3], [s * far, PT - 0.05, end], 5), 0.25, 0.07);
  }
  // The great double door, in a porch of bent roots.
  const front = z0 + r * 1.12;
  p.body.push(cyl(0.6, 0.6, 0.5, 14, WOOD, { y: PT + 0.4, z: front - 0.1, rx: Math.PI / 2 }));
  for (const s of [-1, 1]) bough(p, bend([s * 0.86, PT - 0.05, front + 0.2], [s * 0.7, 1.12, front + 0.16], [0, 1.16, front + 0.18], 6), 0.13, 0.07);
  roundDoor(p, 0, PT, front + 0.16, 0.45, { double: true });
  for (const s of [-1, 1]) {
    bough(p, bend([s * 0.7, 0.86, front + 0.06], [s * 0.94, 1.02, front + 0.24], [s * 0.9, 0.98, front + 0.4], 3), 0.045, 0.02, { segs: 4 });
    lamp(p, s * 0.9, 0.98, front + 0.4, 1.2, 0.08);
  }
  // Steps down to the path.
  for (const [w, z] of [[1.2, 0.44], [1.0, 0.6]]) p.body.push(cyl(w / 2, w / 2 + 0.03, 0.05, 12, STONE_LIGHT, { y: PT + 0.03, z: front + z - 0.1, sz: 0.55, shade: -0.05 }));
  return front;
}

/** Planks winding up round a trunk from angle a0 to a1, with a rope on posts for the careful. */
function windingStair(p, z0, r, y0, y1, a0, a1, n) {
  const rail = [];
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const a = a0 + (a1 - a0) * f;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const y = y0 + (y1 - y0) * f;
    p.body.push(box(0.27, 0.055, 0.46, i % 2 ? WOOD_LIGHT : mix(WOOD_LIGHT, CREAM, 0.25), { x: s * (r + 0.12), y, z: z0 + c * (r + 0.12), ry: a }));
    if (i % 2) continue;
    const [px, pz] = [s * (r + 0.33), z0 + c * (r + 0.33)];
    p.body.push(cyl(0.016, 0.02, 0.32, 4, WOOD_DARK, { x: px, y: y + 0.16, z: pz }));
    rail.push([px, y + 0.31, pz]);
  }
  bough(p, rail, 0.014, 0.014, { segs: 3, color: WOOD_LIGHT, base: WOOD_LIGHT });
}

/** A leafy crown with a big flower in the owner's color opened over it. */
function flowerCrown(p, x, y, z, r, h, turn, o = {}) {
  crown(p, { x, y, z, r, h: h * 0.6, n: o.leaves || 10, turn, curve: 1.9 });
  petalRoof(p, { x, y: y + h * 0.22, z, r: r * (o.petals || 0.8), h: h * 0.78, n: o.n || 8, turn: turn + 0.2, curve: 1.45 });
}

function buildHollowOak(p) {
  const z0 = -0.36;
  const r = 1.0;
  terrace(p, 4);
  const front = oakFoot(p, z0, r, 2.4);
  windingStair(p, z0, r, PT + 0.12, 1.98, 0.86, 5.35, 17);
  for (const [a, y, s] of [[-0.62, 1.12, 0.13], [0.55, 1.34, 0.13], [-1.35, 0.95, 0.12], [1.9, 1.5, 0.12], [-2.3, 1.4, 0.12], [3.0, 1.0, 0.12]]) onWall(p, 0, z0, r * 0.93, a, (q, o) => roundWindow(q, 0, y, o, s));
  // Three broad crowns, each on a bough of its own.
  bough(p, bend([-0.55, 1.65, z0 + 0.2], [-1.1, 1.75, 0.1], [-1.12, 2.12, 0.12], 5), 0.26, 0.12);
  bough(p, bend([0.6, 1.8, z0 - 0.1], [1.15, 1.9, -0.5], [1.16, 2.3, -0.5], 5), 0.26, 0.12);
  flowerCrown(p, -1.12, 1.98, 0.14, 0.8, 0.46, 0.3, { leaves: 8, n: 6 });
  flowerCrown(p, 1.1, 2.16, -0.52, 0.82, 0.46, 1.1, { leaves: 8, n: 6 });
  flowerCrown(p, 0, 2.36, z0 - 0.08, 1.42, 0.7, 0, { leaves: 11, n: 9 });
  leafFlag(p, 0, 3.0, 3.42, z0 - 0.08, 0.5, 0.22);
  // Leaves of cloth beside the door, lanterns under the crowns, blossoms.
  for (const s of [-1, 1]) leafBanner(p, s * 0.92, 1.62, z0 + r * 0.86, s * 0.7, 0.62, 0.34);
  lamp(p, -1.42, 1.86, 0.5, 1.3, 0.16);
  lamp(p, 1.42, 2.04, -0.1, 1.3, 0.16);
  for (const [x, y, z] of [[-1.72, 2.08, 0.42], [-0.7, 2.12, 0.72], [1.68, 2.26, -0.12], [1.5, 2.24, -1.1], [-1.1, 2.55, -0.98], [1.0, 2.55, 0.42], [-0.9, 2.56, 0.5]]) blossom(p, x, y, z, 0.085);
  boulder(p, -1.6, 1.44, 0.16);
  boulder(p, 1.62, 1.3, 0.2);
  tuft(p, -1.32, PT, 1.58, 0.2);
  tuft(p, 1.3, PT, 1.6, 0.18);
  for (const [x, c] of [[1.12, '#e6b93a'], [1.36, C.woodLight]]) basket(p, x, front + 0.5, PT, 0.13, 0.17, c);
  p.fx.fires.push([-0.9, 2.3, 0.4], [0.9, 2.45, -0.2], [0.2, 2.8, 0.3], [-0.5, 1.2, 0.6], [1.3, 2.4, -0.7], [0.4, 0.9, 0.9]);
  p.core = { x0: -r, x1: r, z0: z0 - r, z1: z0 + r, top: 2.2, round: r * 0.95 };
}

/** The oak grown up: a gallery round its waist, five little turrets on boughs, and a second storey of crown. */
function buildCrownOak(p) {
  const { tc } = p;
  const z0 = -0.36;
  const r = 1.06;
  terrace(p, 4);
  const front = oakFoot(p, z0, r, 3.15);
  windingStair(p, z0, r, PT + 0.12, 1.62, 0.86, 4.6, 15);
  for (const [a, y, s] of [[-0.62, 1.12, 0.13], [0.6, 1.12, 0.13], [-1.35, 0.9, 0.12], [-0.42, 2.12, 0.14], [0.42, 2.12, 0.14], [1.6, 2.1, 0.13], [-1.6, 2.1, 0.13], [3.1, 2.1, 0.13]]) onWall(p, 0, z0, r * 0.93, a, (q, o) => roundWindow(q, 0, y, o, s));
  // The gallery.
  const y = 1.62;
  const R = 1.46;
  p.body.push(cyl(R, R * 0.9, 0.1, 20, WOOD, { y, z: z0 }), cyl(R - 0.03, R - 0.03, 0.02, 20, WOOD_LIGHT, { y: y + 0.06, z: z0 }), torus(R - 0.05, 0.025, 4, 20, WOOD_LIGHT, { y: y + 0.32, z: z0, rx: Math.PI / 2 }));
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    p.body.push(cyl(0.018, 0.022, 0.28, 4, WOOD_DARK, { x: s * (R - 0.05), y: y + 0.19, z: z0 + c * (R - 0.05) }));
    if (i % 4 === 2) bough(p, bend([s * r * 0.9, y - 0.6, z0 + c * r * 0.9], [s * r * 1.2, y - 0.2, z0 + c * r * 1.2], [s * R * 0.9, y - 0.03, z0 + c * R * 0.9], 3), 0.09, 0.05, { segs: 5 });
  }
  for (const a of [-0.95, -0.32, 0.32, 0.95]) leafBanner(p, Math.sin(a) * (R + 0.02), y + 0.04, z0 + Math.cos(a) * (R + 0.02), a, a ** 2 > 0.5 ? 0.62 : 0.46, 0.34, Math.abs(a) < 0.5 ? { rib: tc.light } : {});
  // Five little turrets at the ends of five boughs, with a lantern under each.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + TAU / 10;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const at = i === 0 || i === 4 ? 1.62 : 1.5;
    const [x, z] = [s * at, z0 + c * at];
    const ty = 2.5 + (i % 2) * 0.16;
    bough(p, bend([s * 0.8, 2.0, z0 + c * 0.8], [s * at, 2.0, z0 + c * at], [x, ty, z], 5), 0.2, 0.12);
    p.body.push(cyl(0.29, 0.17, 0.12, 9, WOOD, { x, y: ty, z }), cyl(0.23, 0.25, 0.32, 9, CREAM, { x, y: ty + 0.2, z }), cyl(0.255, 0.255, 0.035, 9, WOOD_DARK, { x, y: ty + 0.09, z }));
    onWall(p, x, z, 0.225, a > Math.PI ? Math.min(-0.2, a - TAU) : Math.max(0.2, a), (q, o) => roundWindow(q, 0, ty + 0.21, o, 0.075));
    petalRoof(p, { x, y: ty + 0.34, z, r: 0.42, h: 0.4, n: 6, rows: 3, turn: a, curve: 0.95 });
    p.metal.push(cone(0.022, 0.13, 5, SILVER, { x, y: ty + 0.82, z }));
    lamp(p, x + s * 0.12, ty - 0.1, z + c * 0.12, 1.15, 0.12);
  }
  // Two crowns one above the other, in flower.
  crown(p, { y: 3.02, z: z0, r: 1.5, h: 0.42, n: 12, curve: 1.9 });
  petalRoof(p, { y: 3.14, z: z0, r: 1.16, h: 0.52, n: 10, curve: 1.5 });
  trunk(p, 0, z0, [[3.4, 0.3], [3.85, 0.24]], { ridges: 6 });
  crown(p, { y: 3.72, z: z0, r: 0.74, h: 0.26, n: 8, rows: 4 });
  petalRoof(p, { y: 3.82, z: z0, r: 0.56, h: 0.34, n: 7, rows: 4, curve: 1.1 });
  leafFlag(p, 0, 4.12, 4.5, z0, 0.56, 0.24);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.26;
    blossom(p, Math.sin(a) * 1.36, 3.13, z0 + Math.cos(a) * 1.36, 0.095, i % 3 ? PINK : CREAM);
  }
  for (const [x, z] of [[-1.62, 1.44], [1.64, 1.36]]) {
    boulder(p, x, z, 0.18);
    leafFlag(p, x * 0.78, PT, 1.12, 1.56, 0.36, 0.2);
  }
  for (const [x, c] of [[1.02, '#e6b93a'], [-1.02, C.woodLight]]) basket(p, x, front + 0.42, PT, 0.13, 0.17, c);
  p.fx.fires.push([-0.9, 3.2, 0.5], [0.9, 3.2, 0.2], [0.2, 3.9, 0.1], [-0.5, 1.9, 0.9], [1.4, 2.8, 0.5], [0.4, 0.9, 0.9]);
  p.core = { x0: -r, x1: r, z0: z0 - r, z1: z0 + r, top: 2.6, round: r * 0.95 };
}

// ---- the Berry Garden --------------------------------------------------------------

/** Posts and laths from (x0, z0) to (x1, z1), leafy and full of berries. */
function trellis(p, x0, z0, x1, z1, h, color) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const ry = -Math.atan2(z1 - z0, x1 - x0);
  const g = [];
  const n = Math.round(len / 0.36);
  for (let i = 0; i <= n; i++) g.push(cyl(0.02, 0.026, h + 0.08, 4, WOOD_DARK, { x: (i / n - 0.5) * len, y: h / 2 }));
  for (const f of [0.35, 0.72, 1]) g.push(box(len + 0.06, 0.024, 0.024, WOOD_LIGHT, { y: h * f }));
  for (let i = 0; i < len / 0.19; i++) {
    const x = ((i + 0.5) / Math.ceil(len / 0.19) - 0.5) * len;
    const y = h * (0.42 + 0.42 * p.rnd());
    g.push(ico(0.125, 0, mix(MOSS, i % 2 ? LEAF : '#3f6b35', 0.4), { x, y, sz: 0.7, ry: i * 2.1, rz: i }));
    for (const [dx, dy, dz] of [[-0.05, 0.06, 0.085], [0.06, -0.05, 0.09], [0.02, 0.12, 0.02]]) g.push(ico(0.038, 0, color, { x: x + dx, y: y + dy, z: dz }));
  }
  p.body.push(place(g, { x: (x0 + x1) / 2, y: PT - 0.02, z: (z0 + z1) / 2, ry }));
}

function buildBerryGarden(p) {
  const { tc } = p;
  terrace(p, 2, { color: '#7a5f3c' });
  // The hut: a drum of daubed wattle under a flower.
  const [hx, hz] = [-0.3, -0.36];
  const r = 0.46;
  p.body.push(cyl(r, r * 1.04, 0.52, 14, CREAM, { x: hx, y: PT + 0.26, z: hz }), cyl(r * 1.1, r * 1.14, 0.1, 14, STONE, { x: hx, y: PT + 0.04, z: hz }));
  for (let i = 0; i < 9; i++) {
    const a = 0.42 + (i / 9) * TAU;
    log(p.body, [hx + Math.sin(a) * r * 1.02, PT, hz + Math.cos(a) * r * 1.02], [hx + Math.sin(a) * r, PT + 0.56, hz + Math.cos(a) * r], 0.034, 0.028, WOOD_DARK, { segs: 4 });
  }
  onWall(p, hx, hz, r + 0.01, 0.08, (q, o) => roundDoor(q, 0, PT, o, 0.18));
  onWall(p, hx, hz, r, 0.98, (q, o) => roundWindow(q, 0, PT + 0.34, o, 0.08));
  onWall(p, hx, hz, r, -0.98, (q, o) => roundWindow(q, 0, PT + 0.34, o, 0.08));
  petalRoof(p, { x: hx, y: PT + 0.52, z: hz, r: 0.74, h: 0.5, n: 7, curve: 1.25, turn: 0.15 });
  // Its stalk is the chimney.
  bough(p, bend([hx, 1.08, hz], [hx + 0.02, 1.3, hz], [hx + 0.14, 1.4, hz - 0.03], 4), 0.06, 0.05, { color: LEAF, base: MOSS });
  p.fx.chimneys.push([hx + 0.15, 1.44, hz - 0.03, 0]);
  // Berries to pick, red and blue, in beds on two sides of the path to the door.
  for (const [x0, z0, x1, z1, h, c] of [[0.46, -0.78, 0.46, 0.02, 0.46, 1], [0.8, -0.72, 0.8, 0.3, 0.46, 0], [0.06, 0.4, 0.62, 0.4, 0.4, 0], [0.02, 0.78, 0.66, 0.78, 0.36, 1], [-0.82, 0.14, -0.82, 0.62, 0.36, 0]]) {
    const wide = Math.abs(x1 - x0) > 0.1;
    p.body.push(box(wide ? x1 - x0 + 0.12 : 0.2, 0.05, wide ? 0.2 : z1 - z0 + 0.12, '#5b4128', { x: (x0 + x1) / 2, y: PT + 0.01, z: (z0 + z1) / 2 }));
    trellis(p, x0, z0, x1, z1, h, BERRY[c]);
  }
  for (const [x, z] of [[-0.27, 0.34], [-0.36, 0.58], [-0.28, 0.82]]) p.body.push(cyl(0.12, 0.14, 0.04, 7, STONE_LIGHT, { x, y: PT + 0.01, z, sz: 0.75, ry: x * 9 }));
  basket(p, -0.58, 0.72, PT, 0.1, 0.13, BERRY[0]);
  leafFlag(p, 0.86, PT, 0.98, 0.84, 0.3, 0.16);
  for (const [x, z] of [[-0.84, -0.1], [0.12, 0.1]]) blossom(p, x, PT + 0.08, z, 0.06, tc.light);
  p.fx.fires.push([-0.3, 1.0, -0.2], [-0.1, 0.8, -0.5], [0.6, 0.5, -0.3]);
  p.core = { x0: hx - r, x1: hx + r, z0: hz - r, z1: hz + r, top: PT + 0.52, round: r };
}

// ---- the Muster Glade ------------------------------------------------------------

/** Two trees grown into one arch over the depth of a hall, `h` high. */
function livingArch(p, x, z0, z1, h, r = 0.085) {
  const zm = (z0 + z1) / 2;
  for (const z of [z0, z1]) bough(p, bend([x, PT - 0.05, z], [x, h * 0.98, z + (z - zm) * 0.25], [x, h, zm], 6), r * 1.25, r * 0.8, { alongZ: true, segs: 5 });
}

/** A target of straw on two legs, leaning back a little. */
function strawTarget(p, x, z, ry) {
  const { tc } = p;
  const ring = (r, c, d) => cyl(r, r, 0.03, 14, c, { y: 0.44, z: d, rx: Math.PI / 2 });
  p.body.push(
    place(
      [
        cyl(0.3, 0.3, 0.12, 14, STRAW, { y: 0.44, rx: Math.PI / 2 }),
        ring(0.26, CREAM, 0.055),
        ring(0.19, tc.main, 0.062),
        ring(0.12, CREAM, 0.069),
        ring(0.055, '#d8a72e', 0.076),
        ...[-1, 1].map((s) => box(0.04, 0.66, 0.04, WOOD_DARK, { x: s * 0.2, y: 0.28, z: -0.09, rz: s * 0.12 })),
        cyl(0.008, 0.008, 0.26, 4, WOOD_LIGHT, { x: 0.05, y: 0.5, z: 0.16, rx: Math.PI / 2 - 0.15 }),
        cone(0.028, 0.07, 4, tc.light, { x: 0.05, y: 0.52, z: 0.28, rx: Math.PI / 2 - 0.15 }),
      ],
      { x, y: PT, z, ry, rx: -0.12 },
    ),
  );
}

/** Spears in a stand, points up, for anybody who comes by. */
function spearRack(p, x, z, ry) {
  const { tc } = p;
  const g = [];
  for (const s of [-1, 1]) g.push(box(0.045, 0.5, 0.045, WOOD_DARK, { x: s * 0.36, y: 0.25 }));
  g.push(box(0.8, 0.04, 0.05, WOOD_LIGHT, { y: 0.44, z: 0.02 }), box(0.8, 0.05, 0.14, WOOD, { y: 0.06, z: 0.08 }));
  for (let i = 0; i < 5; i++) {
    const at = { x: -0.28 + i * 0.14, rx: -0.14 };
    g.push(cyl(0.013, 0.013, 0.92, 4, WOOD_LIGHT, { ...at, y: 0.5, z: 0.06 }), cone(0.032, 0.15, 4, '#e4ebec', { ...at, y: 1.02, z: -0.013 }), cone(0.035, 0.07, 4, tc.main, { ...at, y: 0.92, z: 0.0 }));
  }
  p.body.push(place(g, { x, y: PT, z, ry }));
}

function buildMusterGlade(p) {
  const { tc } = p;
  terrace(p, 3);
  const [z0, z1] = [-1.18, -0.02];
  const zm = (z0 + z1) / 2;
  // The hall: panels of daub between five living arches.
  p.body.push(box(2.24, 0.94, z1 - z0 - 0.14, CREAM, { y: PT + 0.47, z: zm }), box(2.34, 0.16, z1 - z0 - 0.02, STONE, { y: PT + 0.06, z: zm }), box(2.1, 0.3, 0.66, dark(CREAM, 0.1), { y: PT + 1.06, z: zm }));
  for (const x of [-1.16, -0.58, 0.58, 1.16]) livingArch(p, x, z0, z1, x > 1 ? 1.38 : 1.5);
  for (const s of [-1, 1]) {
    onWall(p, s * 0.87, 0, z1 - 0.07, 0, (q, o) => roundWindow(q, 0, PT + 0.6, o, 0.125));
    onWall(p, 0, zm, 1.13, (s * Math.PI) / 2, (q, o) => roundWindow(q, 0, PT + 0.62, o, 0.14));
    onWall(p, s * 0.6, zm, (z1 - z0) / 2 - 0.07, Math.PI, (q, o) => roundWindow(q, 0, PT + 0.6, o, 0.12));
  }
  // A porch before the double door, with a leaf of its own over it.
  for (const s of [-1, 1]) bough(p, bend([s * 0.5, PT - 0.05, 0.2], [s * 0.52, 1.0, 0.24], [0, 1.02, 0.22], 5), 0.08, 0.055, { segs: 5 });
  onWall(p, 0, 0, z1 - 0.05, 0, (q, o) => roundDoor(q, 0, PT, o, 0.36, { double: true }));
  bigLeaf(p.body, [[0, 1.3, -0.3], [0, 1.24, -0.06], [0, 1.14, 0.18], [0, 1.0, 0.36], [0, 0.94, 0.5]], 1.05, { color: tc.main, rib: tc.light, droop: 0.42 });
  // One giant leaf is the roof: the stalk curls up at one end, the tip hangs over at the other.
  const ridge = [[-1.5, 1.6], [-1.3, 1.6], [-1.0, 1.65], [-0.66, 1.71], [-0.28, 1.74], [0.12, 1.74], [0.5, 1.71], [0.86, 1.64], [1.16, 1.53], [1.4, 1.37], [1.6, 1.14]].map(([x, y]) => [x, y, zm]);
  bigLeaf(p.body, ridge, 1.9, { color: tc.main, droop: 0.56, full: 0.42, veins: 8, sweep: 0.13 });
  bough(p, bend([-1.3, 1.6, zm], [-1.66, 1.62, zm], [-1.6, 1.94, zm + 0.04], 5), 0.06, 0.035, { segs: 5, color: LEAF, base: MOSS, alongZ: true });
  for (let i = 0; i < 6; i++) tuft(p, -1.24 + i * 0.5, 1.12 + (i % 2) * 0.04, z1 + 0.08 - (i % 2) * 0.06, 0.15);
  // The yard: a ring to practice in, spears, a target, a shield like a leaf.
  p.body.push(cyl(0.52, 0.54, 0.02, 16, '#cdbd8a', { x: 0.1, y: PT + 0.022, z: 0.86, sz: 0.72 }));
  spearRack(p, -0.98, 0.62, 0.35);
  strawTarget(p, 1.02, 0.66, -0.4);
  bigLeaf(p.body, [[-0.66, PT + 0.02, 1.2], [-0.66, PT + 0.16, 1.17], [-0.66, PT + 0.3, 1.12], [-0.66, PT + 0.44, 1.04]], 0.3, { color: SILVER, rib: tc.main, under: '#8d989c', droop: -0.15, veins: 2 });
  for (const s of [-1, 1]) {
    lamp(p, s * 0.5, 0.96, 0.28, 1.05, 0.1);
    leafFlag(p, s * 1.24, PT, 1.42, 1.22, 0.44, 0.24);
  }
  for (const [x, z] of [[1.3, 0.2], [-1.3, 0.24], [0.62, 1.28]]) tuft(p, x, PT, z, 0.15);
  p.fx.fires.push([-0.8, 1.55, zm + 0.3], [0.6, 1.6, zm], [0.1, 1.2, 0.2], [1.0, 1.1, -0.2]);
  p.core = { x0: -1.2, x1: 1.2, z0, z1, top: 1.2 };
}

// ---- the Bowyer --------------------------------------------------------------------

function buildBowyer(p) {
  const { tc } = p;
  terrace(p, 3);
  const [cx, z0, z1] = [-0.34, -1.2, 0.08];
  const [half, low, high] = [0.98, 0.98, 1.72];
  const arc = (u) => [cx + Math.sin(u) * half * 1.06, low - 0.12 + (high - low + 0.12) * Math.cos(u) ** 0.8];
  // Posts, a back wall of staves and a floor of boards.
  p.body.push(box(half * 2 + 0.1, 0.06, z1 - z0 + 0.1, WOOD_LIGHT, { x: cx, y: PT + 0.02, z: (z0 + z1) / 2 }));
  for (const s of [-1, 1]) for (const z of [z0 + 0.06, z1 - 0.02]) bough(p, bend([cx + s * half * 0.96, PT - 0.04, z], [cx + s * half * 1.04, 0.6, z], [cx + s * half * 0.98, low + 0.06, z], 3), 0.09, 0.065, { segs: 5 });
  for (let i = 0; i < 9; i++) p.body.push(box(half * 0.215, 0.98 + 0.5 * Math.cos((i - 4) * 0.33), 0.05, i % 2 ? WOOD : mix(WOOD, WOOD_LIGHT, 0.5), { x: cx + (i - 4) * half * 0.218, y: PT + 0.49 + 0.25 * Math.cos((i - 4) * 0.33), z: z0 + 0.05 }));
  // Four giant leaves lie across the ridge, tips over the eaves, on a vault of laths.
  const vault = Array.from({ length: 9 }, (_, i) => arc(-1.4 + (i / 8) * 2.8));
  p.body.push(sheet(vault.map(([x, y]) => [[x, y - 0.03, z0], [x, y - 0.03, z1]]), () => mix(tc.dark, WOOD_DARK, 0.35)));
  p.body.push(sheet(vault.map(([x, y]) => [[x, y - 0.06, z0], [x, y - 0.06, z1]]).reverse(), () => WOOD_DARK));
  for (let i = 0; i < 4; i++) {
    const z = z0 + 0.12 + i * 0.345;
    const flip = i % 2 ? -1 : 1;
    const spine = Array.from({ length: 11 }, (_, k) => {
      const u = -1.62 + (k / 10) * 3.24;
      const [x, y] = arc(Math.max(-1.52, Math.min(1.52, u)));
      const over = Math.max(0, Math.abs(u) - 1.4);
      return [cx + flip * (x - cx + Math.sign(u) * over * 0.5), y + 0.02 + (i % 2) * 0.025 - over * 0.35, z];
    });
    bigLeaf(p.body, spine, 0.62, { color: i % 2 ? mix(tc.main, tc.dark, 0.2) : tc.main, rib: tc.light, droop: 0.12, full: 0.32, sweep: 0.05 });
  }
  // The gable is a bow as big as the house, strung and with an arrow on it.
  const zb = z1 + 0.1;
  const tip = half * 1.34;
  for (const s of [-1, 1]) {
    bough(p, [[cx, high + 0.1, zb], [cx + s * 0.42, high + 0.03, zb], [cx + s * 0.82, high - 0.24, zb], [cx + s * 1.06, low + 0.14, zb], [cx + s * 1.18, low - 0.08, zb], [cx + s * tip, low - 0.13, zb], [cx + s * (tip + 0.1), low - 0.02, zb]], 0.1, 0.03, { color: '#c98f4a', base: '#a8713a', segs: 7, alongZ: true });
    p.metal.push(ico(0.05, 0, SILVER, { x: cx + s * (tip + 0.1), y: low, z: zb }));
  }
  p.body.push(cyl(0.012, 0.012, tip * 2, 4, '#f7f1df', { x: cx, y: low - 0.12, z: zb, rz: Math.PI / 2 }), cyl(0.125, 0.125, 0.34, 8, tc.main, { x: cx, y: high + 0.1, z: zb, rz: Math.PI / 2 }));
  p.body.push(cyl(0.026, 0.026, high - low + 0.72, 6, WOOD_LIGHT, { x: cx, y: (high + low) / 2 + 0.16, z: zb + 0.09 }));
  p.metal.push(cone(0.1, 0.3, 4, '#e4ebec', { x: cx, y: high + 0.66, z: zb + 0.09, sz: 0.4 }));
  for (const s of [-1, 1]) p.body.push(box(0.1, 0.2, 0.014, tc.light, { x: cx + s * 0.06, y: low + 0.0, z: zb + 0.09, rz: s * 0.25 }));
  lamp(p, cx - 0.55, low + 0.36, zb - 0.02, 1.05, 0.14);
  lamp(p, cx + 0.55, low + 0.36, zb - 0.02, 1.05, 0.14);
  // The shaving wheel on its bench turns by itself, and nobody asks why.
  const [wx, wy, wz] = [1.06, 0.6, 0.34];
  for (const s of [-1, 1]) p.body.push(box(0.07, 0.56, 0.07, WOOD_DARK, { x: wx, y: PT + 0.26, z: wz + s * 0.14, rx: s * -0.12 }), box(0.07, 0.62, 0.07, WOOD_DARK, { x: wx - 0.46, y: PT + 0.14, z: wz + s * 0.1, rx: s * -0.1, sy: 0.5 }));
  log(p.body, [wx - 0.92, 0.4, wz], [wx - 0.34, 0.44, wz], 0.05, 0.047, WOOD_LIGHT, { cut: true });
  const R = 0.34;
  const wheel = [torus(R, 0.045, 5, 18, '#d8b981', {}), cyl(0.075, 0.075, 0.13, 8, WOOD_DARK, { rx: Math.PI / 2 })];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    wheel.push(box(R, 0.045, 0.045, WOOD, { x: (Math.cos(a) * R) / 2, y: (Math.sin(a) * R) / 2, rz: a }), box(0.13, 0.035, 0.1, SILVER, { x: Math.cos(a) * (R + 0.05), y: Math.sin(a) * (R + 0.05), rz: a + 0.5 }));
  }
  p.spin.push(...wheel);
  p.spinAt = [wx, wy, wz];
  p.fx.saw = [wx - 0.3, 0.48, wz];
  // Curls of shavings under it.
  for (let i = 0; i < 7; i++) p.body.push(torus(0.05 + p.rnd() * 0.03, 0.014, 3, 7, i % 2 ? '#ecd6a4' : '#dcbd84', { x: wx - 0.62 + p.rnd() * 0.7, y: PT + 0.05, z: wz + 0.16 + p.rnd() * 0.24, rx: 1.2 + p.rnd() * 0.6, ry: i }));
  // Staves drying in a rack, and finished bows leaning beside them.
  const rx = -0.62;
  for (const s of [-1, 1]) p.body.push(box(0.05, 0.62, 0.05, WOOD_DARK, { x: rx + s * 0.5, y: PT + 0.3, z: 0.72 }));
  p.body.push(box(1.1, 0.045, 0.05, WOOD, { x: rx, y: PT + 0.52, z: 0.72 }));
  for (let i = 0; i < 8; i++) log(p.body, [rx - 0.43 + i * 0.12, PT, 0.94], [rx - 0.43 + i * 0.12, PT + 0.74 + (i % 3) * 0.05, 0.62], 0.024, 0.018, i % 3 ? '#c98f4a' : '#e0b978', { segs: 4 });
  // Logs to make more of them.
  for (const [x, y, z] of [[0.98, 0.1, 0.92], [0.98, 0.1, 1.14], [0.98, 0.28, 1.03]]) log(p.body, [x - 0.42, PT + y, z], [x + 0.4, PT + y, z], 0.11, 0.1, WOOD, { cut: true, segs: 7 });
  log(p.body, [0.02, PT + 0.08, 1.2], [0.42, PT + 0.08, 1.08], 0.08, 0.075, WOOD_LIGHT, { cut: true });
  leafBanner(p, 1.02, 1.32, -0.62, 0.6, 0.66, 0.36);
  log(p.body, [1.02, PT, -0.66], [1.02, 1.4, -0.64], 0.04, 0.03, WOOD_DARK, { segs: 5 });
  boulder(p, 1.12, -0.98, 0.16);
  tuft(p, 0.92, PT, -0.32, 0.16);
  tuft(p, -1.26, PT, 0.52, 0.15);
  p.fx.fires.push([-0.6, 1.7, -0.5], [0.2, 1.6, -0.2], [-0.3, 1.8, -0.9], [0.9, 0.7, 0.4]);
  p.core = { x0: cx - half, x1: cx + half, z0, z1, top: low };
}

// ---- the Silversmith ------------------------------------------------------------------

const MELT = '#d3f0ff';
const MELT_DEEP = '#7fc4ee';

function buildSilversmith(p) {
  const { tc } = p;
  terrace(p, 3);
  const [hx, hz] = [-0.3, -0.42];
  const r = 0.86;
  // A drum of field stones, held together by roots.
  p.body.push(cyl(r * 0.96, r * 1.02, 0.84, 16, STONE, { x: hx, y: PT + 0.42, z: hz }));
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 16; i++) {
      const a = ((i + (row % 2) * 0.5) / 16) * TAU;
      if (Math.abs(a - 0.12) < 0.5 || TAU - a < 0.36 || p.rnd() < 0.22) continue;
      p.body.push(box(0.27 + p.rnd() * 0.06, 0.145, 0.06, p.rnd() < 0.4 ? STONE_LIGHT : STONE, { x: hx + Math.sin(a) * r, y: PT + 0.08 + row * 0.165, z: hz + Math.cos(a) * r, ry: a, shade: (p.rnd() - 0.5) * 0.2 }));
    }
  }
  for (const a of [0.86, 2.0, 3.1, 4.2, 5.35]) {
    const [s, c] = [Math.sin(a), Math.cos(a)];
    bough(p, bend([hx + s * 0.84, 0.98, hz + c * 0.84], [hx + s * 1.06, 0.6, hz + c * 1.06], [hx + s * 1.2, PT - 0.04, hz + c * 1.16], 4), 0.1, 0.05, { segs: 5 });
  }
  petalRoof(p, { x: hx, y: 0.96, z: hz, r: 1.14, h: 0.6, n: 9, curve: 1.35 });
  for (const a of [-1.25, 1.3]) onWall(p, hx, hz, r + 0.02, a, (q, o) => roundWindow(q, 0, 0.62, o, 0.115));
  // The mouth of the forge: white-blue inside, and a runnel of silver out of it.
  onWall(p, hx, hz, r, 0.12, (q, o) => {
    q.body.push(cyl(0.4, 0.4, 0.16, 14, dark(STONE, 0.25), { y: PT + 0.36, z: o - 0.02, rx: Math.PI / 2 }), torus(0.37, 0.07, 5, 14, STONE_LIGHT, { y: PT + 0.36, z: o + 0.06 }));
    q.glow.push(cyl(0.32, 0.32, 0.04, 14, MELT_DEEP, { y: PT + 0.36, z: o + 0.06, rx: Math.PI / 2 }), cyl(0.2, 0.24, 0.05, 12, MELT, { y: PT + 0.28, z: o + 0.07, rx: Math.PI / 2 }));
    q.body.push(box(0.3, 0.14, 0.62, STONE, { y: PT + 0.05, z: o + 0.3 }), cyl(0.27, 0.23, 0.2, 10, STONE, { y: PT + 0.07, z: o + 0.68 }));
    q.glow.push(box(0.13, 0.02, 0.62, MELT, { y: PT + 0.128, z: o + 0.32 }), cyl(0.2, 0.2, 0.02, 10, MELT, { y: PT + 0.175, z: o + 0.68 }));
  });
  p.fx.forge = [hx + 0.12, PT + 0.4, hz + r + 0.12];
  p.fx.cold = true;
  // A slim chimney that could not decide on a direction.
  const stack = [[hx - 0.52, 0.9, hz - 0.36], [hx - 0.6, 1.3, hz - 0.4], [hx - 0.5, 1.62, hz - 0.42], [hx - 0.62, 1.96, hz - 0.4], [hx - 0.52, 2.24, hz - 0.4]];
  bough(p, stack, 0.17, 0.105, { segs: 7, color: STONE_LIGHT, base: STONE });
  p.body.push(cyl(0.15, 0.12, 0.08, 8, STONE, { x: hx - 0.52, y: 2.26, z: hz - 0.4 }), cyl(0.09, 0.09, 0.02, 8, HOLLOW, { x: hx - 0.52, y: 2.31, z: hz - 0.4 }));
  for (const [i, t] of [[1, 0.5], [3, 0.5]]) p.body.push(torus(0.15 - i * 0.012, 0.025, 4, 8, tc.main, { x: stack[i][0] + (stack[i + 1][0] - stack[i][0]) * t * 0.2, y: stack[i][1], z: stack[i][2], rx: Math.PI / 2 }));
  p.fx.chimneys.push([hx - 0.52, 2.36, hz - 0.4, 0]);
  // Silver leaves chime on a bough over the anvil.
  const tree = bend([1.14, PT - 0.05, -0.5], [1.34, 1.75, -0.42], [0.5, 1.6, 0.3], 7);
  bough(p, tree, 0.12, 0.035);
  for (let i = 0; i < 7; i++) {
    const q = tree[3 + Math.floor(i / 2) + (i > 5 ? 0 : 0)] || tree[7];
    const [x, z] = [q[0] + (i % 2 ? 0.07 : -0.07), q[2] + (i % 2 ? -0.05 : 0.08)];
    const drop = 0.14 + (i % 3) * 0.08;
    p.body.push(cyl(0.006, 0.006, drop, 3, WOOD_DARK, { x, y: q[1] - drop / 2, z }));
    p.metal.push(cone(0.07, 0.2, 4, '#e9f1f3', { x, y: q[1] - drop - 0.08, z, rx: Math.PI, sz: 0.35, ry: i }));
    p.fx.glints.push([x, q[1] - drop - 0.08, z + 0.05]);
  }
  tuft(p, 1.18, 1.3, -0.24, 0.24);
  tuft(p, 0.98, 1.56, -0.06, 0.18);
  // Anvil on a stump, a hammer, bars of silver.
  const [ax, az] = [0.62, 0.72];
  p.body.push(cyl(0.2, 0.25, 0.3, 9, WOOD, { x: ax, y: PT + 0.14, z: az }), cyl(0.17, 0.17, 0.02, 9, WOOD_LIGHT, { x: ax, y: PT + 0.295, z: az }));
  p.metal.push(box(0.16, 0.1, 0.14, '#7d8890', { x: ax, y: PT + 0.35, z: az }), box(0.36, 0.1, 0.19, '#98a5ac', { x: ax, y: PT + 0.44, z: az }), cone(0.085, 0.24, 6, '#98a5ac', { x: ax - 0.29, y: PT + 0.445, z: az, rz: Math.PI / 2 }));
  p.fx.anvil = [ax, PT + 0.52, az];
  p.metal.push(box(0.12, 0.07, 0.07, SILVER, { x: ax + 0.06, y: PT + 0.53, z: az + 0.02, ry: 0.5 }));
  p.body.push(cyl(0.014, 0.014, 0.28, 4, WOOD_LIGHT, { x: ax + 0.13, y: PT + 0.53, z: az + 0.16, rx: Math.PI / 2, ry: 0.5 }));
  for (const [x, y, z] of [[1.06, 0.04, 0.96], [1.06, 0.04, 1.1], [1.06, 0.12, 1.03]]) p.metal.push(box(0.3, 0.075, 0.11, '#dfe8ea', { x, y: PT + y, z }));
  // What is finished hangs on the wall: a shield in the owner's color.
  p.body.push(box(0.05, 0.86, 0.05, WOOD_DARK, { x: -0.98, y: PT + 0.4, z: 0.82 }), box(0.05, 0.86, 0.05, WOOD_DARK, { x: -0.44, y: PT + 0.4, z: 0.98 }), box(0.66, 0.05, 0.05, WOOD_LIGHT, { x: -0.71, y: PT + 0.8, z: 0.9, ry: -0.29 }));
  leafCloth(p, { x: -0.71, y: PT + 0.8, z: 0.93, ry: -0.29 }, 0.62, 0.42, { amp: 0.03 });
  leafFlag(p, 1.2, PT, 1.3, 0.5, 0.42, 0.22);
  p.fx.fires.push([-0.6, 1.4, 0.1], [0.1, 1.3, -0.4], [-0.4, 1.0, 0.4], [-0.2, 1.6, -0.6]);
  p.core = { x0: hx - r, x1: hx + r, z0: hz - r, z1: hz + r, top: 0.96, round: r };
}

// ---- the Watch Tree and the Thistle Tree --------------------------------------------------

/** Roots round the foot of a slim trunk, a little door, and stones between them. */
function treeFoot(p, r) {
  for (let i = 0; i < 6; i++) {
    const a = 0.52 + (i / 6) * TAU;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    bough(p, bend([s * r * 0.8, 0.62, c * r * 0.8], [s * r * 1.3, 0.24, c * r * 1.3], [s * 0.86, PT - 0.05, c * 0.86], 4), 0.13, 0.04, { segs: 5 });
  }
}

/** A round deck of boards on a trunk, with a rail; `gaps` of the rail's posts are left out at the front. */
function lookout(p, y, r, o = {}) {
  p.body.push(cyl(r, r * 0.86, 0.09, 14, WOOD, { y }), cyl(r - 0.04, r - 0.04, 0.02, 14, WOOD_LIGHT, { y: y + 0.05 }), cyl(r * 0.62, r * 0.3, 0.16, 9, WOOD_DARK, { y: y - 0.12 }));
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU;
    p.body.push(cyl(0.02, 0.026, o.rail || 0.26, 4, WOOD_DARK, { x: Math.sin(a) * (r - 0.04), y: y + 0.04 + (o.rail || 0.26) / 2, z: Math.cos(a) * (r - 0.04) }));
  }
  p.body.push(torus(r - 0.04, 0.026, 4, 16, WOOD_LIGHT, { y: y + 0.05 + (o.rail || 0.26), rx: Math.PI / 2 }));
}

/** Two ropes and rungs from a deck down to the ground in front. */
function ropeLadder(p, y, z0, z1) {
  for (const s of [-1, 1]) p.body.push(place([cyl(0.013, 0.013, Math.hypot(y - PT, z1 - z0), 4, '#d9c79a')], { x: s * 0.11, y: (y + PT) / 2, z: (z0 + z1) / 2, rx: -Math.atan2(z1 - z0, y - PT) }));
  const n = Math.round((y - PT) / 0.17);
  for (let i = 1; i < n; i++) p.body.push(box(0.27, 0.03, 0.04, WOOD_LIGHT, { y: PT + ((y - PT) * i) / n, z: z1 + ((z0 - z1) * i) / n, rz: i % 2 ? 0.05 : -0.05 }));
}

function buildWatchTree(p) {
  const { tc } = p;
  terrace(p, 2);
  const deck = 1.92;
  trunk(p, 0, 0, [[PT - 0.05, 0.42], [0.4, 0.33], [0.9, 0.28], [1.4, 0.27], [deck - 0.05, 0.33]], { ridges: 7, twist: 0.35 });
  treeFoot(p, 0.36);
  onWall(p, 0, 0, 0.3, -0.5, (q, o) => roundWindow(q, 0, 0.98, o, 0.09));
  onWall(p, 0, 0, 0.3, 2.4, (q, o) => roundWindow(q, 0, 1.1, o, 0.09));
  lookout(p, deck, 0.72);
  ropeLadder(p, deck + 0.02, 0.72, 0.86);
  // The roof: a small flower on four bent boughs.
  for (let i = 0; i < 4; i++) {
    const a = TAU / 8 + (i / 4) * TAU;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    bough(p, bend([s * 0.6, deck, c * 0.6], [s * 0.72, 2.4, c * 0.72], [s * 0.3, 2.68, c * 0.3], 4), 0.045, 0.03, { segs: 4 });
  }
  crown(p, { y: 2.46, r: 0.86, h: 0.2, n: 8, rows: 3, curve: 1.6 });
  petalRoof(p, { y: 2.53, r: 0.76, h: 0.46, n: 7, curve: 1.15 });
  p.metal.push(cone(0.03, 0.2, 5, SILVER, { y: 3.12 }));
  // A quiver of arrows on the rail, a lantern under the eaves, a long leaf below the deck.
  p.body.push(cyl(0.07, 0.05, 0.26, 7, tc.main, { x: -0.5, y: deck + 0.2, z: 0.4 }));
  for (const [dx, dz] of [[-0.03, 0], [0.03, 0.01], [0, -0.03]]) p.body.push(cone(0.022, 0.1, 4, CREAM, { x: -0.5 + dx, y: deck + 0.38, z: 0.4 + dz }));
  lamp(p, 0.62, 2.5, 0.42, 1.5, 0.1);
  lamp(p, -0.6, deck - 0.03, 0.46, 1.1, 0.12);
  leafBanner(p, 0.38, deck - 0.06, 0.62, 0.55, 0.62, 0.32);
  leafBanner(p, -0.72, deck - 0.06, -0.04, -1.5, 0.5, 0.28);
  bough(p, bend([0.2, 1.25, 0], [0.5, 1.25, 0.05], [0.62, 1.42, 0.08], 3), 0.05, 0.03, { segs: 4 });
  tuft(p, 0.62, 1.4, 0.08, 0.2);
  tuft(p, -0.72, PT, 0.72, 0.16);
  boulder(p, 0.74, 0.62, 0.12);
  p.fx.fires.push([0.2, deck + 0.2, 0.4], [-0.3, 2.7, 0.2], [0.1, 1.1, 0.3]);
  p.core = { x0: -0.4, x1: 0.4, z0: -0.4, z1: 0.4, top: deck, round: 0.36 };
}

/** The Watch Tree without its roof, grown stout, with a giant thistle on top that throws its spines. */
function buildThistleTree(p) {
  terrace(p, 2);
  const deck = 1.42;
  trunk(p, 0, 0, [[PT - 0.05, 0.66], [0.4, 0.54], [0.9, 0.48], [deck - 0.05, 0.56]], { ridges: 9, twist: 0.3 });
  treeFoot(p, 0.56);
  onWall(p, 0, 0, 0.55, 0, (q, o) => roundDoor(q, 0, PT, o, 0.2));
  for (const a of [-0.85, 0.85, 2.6]) onWall(p, 0, 0, 0.49, a, (q, o) => roundWindow(q, 0, 0.88, o, 0.09));
  // A collar of petals and leaves under a wide deck.
  flower(p, { y: deck - 0.2, r: 1.0, h: 0.16, n: 10, rows: 3, point: true, color: [MOSS, mix(MOSS, LEAF, 0.6)] });
  petalRoof(p, { y: deck - 0.12, r: 0.93, h: 0.2, n: 9, rows: 3, curve: 1.2 });
  lookout(p, deck + 0.05, 0.78, { rail: 0.16 });
  for (const a of [-0.5, 0.5]) leafBanner(p, Math.sin(a) * 0.86, deck - 0.2, Math.cos(a) * 0.86, a, 0.44, 0.28);
  lamp(p, -0.86, deck - 0.2, 0.34, 1.1, 0.1);
  lamp(p, 0.86, deck - 0.2, 0.34, 1.1, 0.1);
  // Seed heads to load it with.
  for (const [x, y, z] of [[-0.74, 0.1, 0.66], [-0.58, 0.1, 0.8], [-0.64, 0.24, 0.72]]) p.body.push(ico(0.1, 1, THISTLE, { x, y: PT + y, z }), cone(0.07, 0.09, 5, MOSS, { x, y: PT + y - 0.07, z, rx: Math.PI }));
  leafFlag(p, -0.6, deck + 0.1, deck + 0.98, -0.5, 0.42, 0.22);
  tuft(p, 0.74, PT, 0.72, 0.16);
  mountThistle(p, deck + 0.11);
  p.fx.fires.push([-0.35, deck + 0.15, 0.5], [0.4, deck + 0.1, 0.4], [-0.2, 0.9, 0.5]);
  p.core = { x0: -0.55, x1: 0.55, z0: -0.55, z1: 0.55, top: deck, round: 0.52 };
}

/** The gun of the elves: a thistle head in a cradle of bent boughs, on a turntable at height `y`. */
function mountThistle(p, y) {
  const pitch = 0.42;
  const list = p.gun;
  const at = (d, k = 0) => ({ y: 0.42 + Math.sin(pitch) * d + Math.cos(pitch) * k, z: -0.04 + Math.cos(pitch) * d - Math.sin(pitch) * k, rx: Math.PI / 2 - pitch });
  list.push(cyl(0.46, 0.5, 0.07, 12, WOOD_DARK, { y: 0.035 }), cyl(0.42, 0.42, 0.02, 12, WOOD_LIGHT, { y: 0.075 }));
  const arms = Object.assign(Object.create(p), { body: list });
  for (const s of [-1, 1]) {
    bough(arms, bend([s * 0.2, 0.05, -0.2], [s * 0.52, 0.2, -0.08], [s * 0.3, 0.5, 0.0], 4), 0.07, 0.05, { segs: 5 });
    p.gunMetal.push(cyl(0.06, 0.06, 0.08, 7, SILVER, { x: s * 0.33, y: 0.44, rz: Math.PI / 2 }));
  }
  // The green cup, scaly, with a band in the owner's color.
  list.push(cyl(0.04, 0.05, 0.36, 5, MOSS, at(-0.38)), cyl(0.27, 0.1, 0.2, 10, MOSS, at(-0.16)), cyl(0.24, 0.29, 0.2, 10, mix(MOSS, LEAF, 0.4), at(0.04)), cyl(0.268, 0.282, 0.075, 10, p.tc.main, at(0.1)));
  for (let ring = 0; ring < 2; ring++) {
    for (let i = 0; i < 9; i++) {
      const a = ((i + ring * 0.5) / 9) * TAU;
      const spine = cone(0.028, 0.16, 4, CREAM, { y: 0.06 });
      spine.rotateZ(-1.15).translate(0.27, ring * 0.14, 0).rotateY(a);
      list.push(place([spine], at(-0.1)));
    }
  }
  // The brush: violet, flaring toward the muzzle.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const out = i % 2 ? 0.62 : 0.34;
    const hair = cone(0.075, i % 2 ? 0.4 : 0.46, 4, i % 2 ? THISTLE : '#b79ae0', { y: 0.16 });
    hair.rotateZ(-out).translate(i % 2 ? 0.17 : 0.1, 0, 0).rotateY(a);
    list.push(place([hair], at(0.16)));
  }
  list.push(cyl(0.13, 0.12, 0.3, 8, '#7a58ab', at(0.26)), cyl(0.09, 0.09, 0.02, 8, HOLLOW, at(0.43)));
  p.gunMetal.push(torus(0.115, 0.03, 4, 10, SILVER, { ...at(0.42), rx: -pitch }));
  p.gunAt = [0, y, 0];
  p.muzzle = [y + 0.42 + Math.sin(pitch) * 0.56, Math.cos(pitch) * 0.56 - 0.04];
}

// ---- the Hedge ----------------------------------------------------------------------------

/** Clipped thorns one tile thick. A piece fills its tile, so that neighbors make one hedge. */
function buildHedge(p) {
  const { tc } = p;
  const h = 0.62;
  const deep = mix(MOSS, '#24542f', 0.62);
  const top = mix(MOSS, '#3f6b35', 0.45);
  p.body.push(box(1, h + 0.4, 0.98, deep, { y: h / 2 - 0.2 }), box(0.98, h + 0.3, 1, deep, { y: h / 2 - 0.2 }), box(0.94, 0.05, 0.94, top, { y: h + 0.01 }));
  // Leaves on top, clipped more or less level.
  for (const [x, z] of [[-0.22, -0.2], [0.24, -0.12], [0.02, 0.24]]) p.body.push(ico(0.26, 0, mix(top, LEAF, p.rnd() * 0.35), { x, y: h, z, sy: 0.5, ry: x * 9 }));
  for (let side = 0; side < 4; side++) {
    const ry = (side * Math.PI) / 2;
    const [s, c] = [Math.sin(ry), Math.cos(ry)];
    const at = (u, y, o) => ({ x: c * u + s * o, y, z: -s * u + c * o, ry });
    for (const [u, y, r] of [[-0.31, 0.58, 0.19], [0.06, 0.56, 0.17], [0.36, 0.6, 0.18], [0.12, 0.2, 0.16]]) p.body.push(ico(r, 0, mix(y > 0.5 ? top : deep, y > 0.5 ? LEAF : MOSS, 0.1 + p.rnd() * 0.5), { ...at(u, y, 0.4), sy: 0.8, ry: ry + u * 7 }));
    // Long thorns, and the ribbon that says whose hedge it is.
    for (const [u, y, tilt] of [[-0.12, 0.44, 0.9], [0.22, 0.3, 1.3]]) p.body.push(cone(0.035, 0.24, 4, CREAM, { ...at(u, y, 0.55), rx: tilt }));
    p.body.push(box(0.98, 0.09, 0.03, tc.main, at(0, 0.33, 0.505)));
  }
  for (const [x, z] of [[-0.3, 0.36], [0.24, 0.08], [-0.08, -0.32], [0.4, -0.34]]) blossom(p, x, h + 0.14, z, 0.075, '#fbf7ec');
  // Stakes at two corners hold it upright.
  for (const [x, z] of [[-0.42, 0.42], [0.42, -0.42]]) p.body.push(cyl(0.05, 0.06, 0.95, 5, WOOD_LIGHT, { x, y: 0.42, z }), cone(0.055, 0.12, 5, tc.main, { x, y: 0.95, z }));
  p.fx.fires.push([0, 0.7, 0]);
  p.core = { x0: -0.45, x1: 0.45, z0: -0.45, z1: 0.45, top: h };
}

export const ELF_LAND_BUILDERS = {
  townhall: buildHollowOak,
  keep: buildCrownOak,
  farm: buildBerryGarden,
  barracks: buildMusterGlade,
  lumbermill: buildBowyer,
  blacksmith: buildSilversmith,
  tower: buildWatchTree,
  guntower: buildThistleTree,
  wall: buildHedge,
};
export const ELF_LAND_HEIGHT = { townhall: 3.45, keep: 4.5, farm: 1.45, barracks: 1.95, lumbermill: 2.4, blacksmith: 2.35, tower: 3.2, guntower: 2.5, wall: 0.95 };
