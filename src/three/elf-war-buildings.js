// The elves' later buildings: the Glasshouse, where siege engines ripen, the Moth
// Loft and the Singing Stones. Same conventions as the designs in elf-buildings.js.

import { box, cone, cyl, ico, mix, sphere, torus } from './geo.js';
import { PT, TAU, facing } from './building-kit.js';
import { bend, log, sheet } from './orc-buildings.js';
import {
  CREAM,
  HOLLOW,
  LAMP,
  LEAF,
  MOSS,
  PINK,
  SILVER,
  STONE,
  STONE_LIGHT,
  WOOD,
  WOOD_DARK,
  WOOD_LIGHT,
  acorn,
  basket,
  bigLeaf,
  blossom,
  bough,
  boulder,
  crown,
  flower,
  lamp,
  leafBanner,
  leafFlag,
  onWall,
  petalRoof,
  puffball,
  roundDoor,
  swirl,
  terrace,
  trunk,
  tuft,
} from './elf-building-kit.js';

const PANE = '#cfeae2';
const NOTE = '#9ff0d0'; // the light in the carvings

// ---- the Glasshouse --------------------------------------------------------------

function buildGlasshouse(p) {
  const { tc } = p;
  terrace(p, 3);
  const [cx, cz] = [-0.12, -0.36];
  const r = 1.04;
  const [low, high] = [PT + 0.34, 1.86];
  // How far out the dome stands at height share f: a bud, widest a little above the wall.
  const at = (a, f, k = 1) => {
    const rr = r * k * (0.97 + 0.16 * Math.sin(Math.PI * Math.min(1, f * 1.6))) * Math.cos((f * Math.PI) / 2) ** 0.72;
    return [cx + Math.sin(a) * rr, low + (high - low) * f, cz + Math.cos(a) * rr];
  };
  p.body.push(cyl(r + 0.02, r + 0.05, low - PT + 0.04, 20, STONE, { x: cx, y: (low + PT) / 2, z: cz }));
  for (let i = 0; i < 20; i++) {
    const a = ((i + 0.5) / 20) * TAU;
    p.body.push(box(0.3, 0.15, 0.09, p.rnd() < 0.5 ? STONE : STONE_LIGHT, { x: cx + Math.sin(a) * r, y: PT + 0.1 + (i % 2) * 0.16, z: cz + Math.cos(a) * r, ry: a, shade: (p.rnd() - 0.5) * 0.16 }));
  }
  p.metal.push(torus(r, 0.035, 4, 20, SILVER, { x: cx, y: low + 0.01, z: cz, rx: Math.PI / 2 }));
  // Warm light on beds of moss, and what grows in them.
  p.glow.push(cyl(r * 0.94, r * 0.94, 0.02, 20, '#b98a44', { x: cx, y: low - 0.05, z: cz }), sphere(0.17, 8, 6, LAMP, { x: cx, y: 1.32, z: cz }));
  p.fx.lamps.push([cx, 1.32, cz, 0.55]);
  acorn(p.body, cx + 0.06, low + 0.3, cz + 0.42, 0.25, { rx: -0.3, rz: -0.35 });
  puffball(p, cx + 0.62, low + 0.16, cz + 0.0, 0.24);
  puffball(p, cx - 0.56, low + 0.14, cz + 0.1, 0.2);
  for (const [dx, dz, s] of [[0, -0.5, 0.42], [-0.6, -0.3, 0.3], [0.56, -0.36, 0.32], [-0.36, 0.5, 0.2]]) tuft(p, cx + dx, low, cz + dz, s);
  // Five petals hold five panes between them, with silver along every edge.
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU;
    const half = Math.PI / n;
    const rows = [0, 0.18, 0.38, 0.58, 0.78, 1];
    p.glass.push(sheet(rows.map((f) => [-1, -0.33, 0.33, 1].map((s) => at(a + half + s * half * 0.62, Math.min(f, 0.96)))), () => PANE));
    // A petal narrows toward the top and leans out a little there.
    const petal = (k) => rows.map((f) => [-1, -0.08, 0.08, 1].map((s) => at(a + s * half * 0.52 * (1 - 0.72 * f ** 2.2), Math.min(f, 0.9), k + 0.07 * f + (Math.abs(s) < 0.5 ? 0.04 : 0))));
    p.body.push(sheet(petal(1.03), (row, j) => (j === 1 ? tc.light : row % 2 ? tc.main : mix(tc.main, tc.dark, 0.14))));
    p.body.push(sheet(petal(1.0).map((row) => row.reverse()), () => tc.dark));
    for (const s of [-1, 1]) bough(Object.assign(Object.create(p), { body: p.metal }), rows.slice(0, 5).map((f) => at(a + s * half * 0.56, f, 1.015)), 0.028, 0.02, { segs: 4, color: SILVER, base: SILVER });
  }
  p.metal.push(torus(at(0, 0.62)[2] - cz, 0.02, 4, 20, SILVER, { x: cx, y: at(0, 0.62)[1], z: cz, rx: Math.PI / 2 }));
  // A lantern of leaves on top lets out the warm air.
  p.metal.push(cyl(0.2, 0.26, 0.1, 10, SILVER, { x: cx, y: high - 0.06, z: cz }));
  for (let i = 0; i < 5; i++) p.body.push(cyl(0.016, 0.016, 0.2, 4, WOOD_DARK, { x: cx + Math.sin((i / 5) * TAU) * 0.18, y: high + 0.08, z: cz + Math.cos((i / 5) * TAU) * 0.18 }));
  petalRoof(p, { x: cx, y: high + 0.14, z: cz, r: 0.42, h: 0.26, n: 7, rows: 3, curve: 1.1 });
  p.metal.push(cone(0.03, 0.2, 5, SILVER, { x: cx, y: high + 0.5, z: cz }));
  // The way in, under a leaf.
  const zf = cz + r;
  p.body.push(cyl(0.36, 0.36, 0.5, 12, WOOD, { x: cx, y: PT + 0.28, z: zf - 0.02, rx: Math.PI / 2 }));
  onWall(p, cx, 0, zf + 0.23, 0, (q, o) => roundDoor(q, 0, PT, o, 0.28));
  bigLeaf(p.body, [[cx, 1.02, zf - 0.24], [cx, 0.98, zf + 0.0], [cx, 0.9, zf + 0.24], [cx, 0.78, zf + 0.44]], 0.9, { color: tc.main, rib: tc.light, droop: 0.4, veins: 4 });
  // A crooked flue at the back.
  bough(p, [[cx + 0.86, 0.3, cz - 0.62], [cx + 0.92, 0.9, cz - 0.66], [cx + 0.84, 1.4, cz - 0.64], [cx + 0.92, 1.86, cz - 0.62]], 0.12, 0.085, { segs: 7, color: STONE_LIGHT, base: STONE });
  p.body.push(cyl(0.12, 0.1, 0.07, 8, STONE, { x: cx + 0.92, y: 1.88, z: cz - 0.62 }), cyl(0.075, 0.075, 0.02, 8, HOLLOW, { x: cx + 0.92, y: 1.925, z: cz - 0.62 }));
  p.fx.chimneys.push([cx + 0.92, 1.98, cz - 0.62, 0]);
  // Ripe ones wait outside: an acorn in a cradle and a puffball in the straw.
  const [ax, az] = [0.98, 0.72];
  for (const s of [-1, 1]) bough(p, bend([ax - 0.36, PT + 0.02, az + s * 0.2], [ax, PT - 0.06, az + s * 0.24], [ax + 0.36, PT + 0.24, az + s * 0.2], 4), 0.04, 0.03, { segs: 4 });
  acorn(p.body, ax, PT + 0.32, az, 0.28, { rx: -0.35, rz: -1.1 });
  p.body.push(cyl(0.34, 0.38, 0.07, 10, '#d9bc6a', { x: -0.98, y: PT + 0.03, z: 0.8 }));
  puffball(p, -0.98, PT + 0.27, 0.8, 0.25);
  lamp(p, cx - 0.46, 0.9, zf + 0.28, 1.1, 0.1);
  lamp(p, cx + 0.46, 0.9, zf + 0.28, 1.1, 0.1);
  leafFlag(p, 1.24, PT, 1.36, 0.1, 0.44, 0.24);
  leafFlag(p, -1.26, PT, 1.2, 0.36, 0.4, 0.22);
  for (const [x, z] of [[1.24, 1.0], [-0.52, 1.24], [-1.24, -1.0]]) tuft(p, x, PT, z, 0.15);
  p.fx.fires.push([-0.6, 1.2, 0.2], [0.4, 1.3, 0.1], [0, 1.7, -0.4], [0.9, 0.7, 0.6]);
  p.core = { x0: cx - r, x1: cx + r, z0: cz - r, z1: cz + r, top: 1.2, round: r };
}

// ---- the Moth Loft -----------------------------------------------------------------

/** A cocoon on its thread, `s` long. */
function cocoon(p, x, y, z, s, drop) {
  p.body.push(cyl(0.008, 0.008, drop, 3, '#d9cda8', { x, y: y - drop / 2, z }));
  const at = y - drop - s * 0.5;
  p.body.push(sphere(s * 0.34, 7, 5, CREAM, { x, y: at, z, sy: 1.6 }));
  p.body.push(cyl(s * 0.33, s * 0.33, s * 0.06, 7, '#cdbf95', { x, y: at + s * 0.12, z, rz: 0.12 }));
}

function buildMothLoft(p) {
  terrace(p, 3);
  const z0 = -0.3;
  // A trunk that swells into a loft.
  trunk(p, 0, z0, [[PT - 0.05, 0.6], [0.45, 0.42], [0.8, 0.36], [1.04, 0.5], [1.3, 0.76], [1.68, 0.8], [2.1, 0.6]], { ridges: 10, twist: 0.25, deep: 0.07 });
  for (let i = 0; i < 7; i++) {
    const a = 0.45 + (i / 7) * TAU;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    bough(p, bend([s * 0.42, 0.62, z0 + c * 0.42], [s * 0.66, 0.26, z0 + c * 0.66], [s * 1.08, PT - 0.05, z0 + c * 1.04], 3), 0.15, 0.045, { segs: 5 });
  }
  onWall(p, 0, z0, 0.44, 0, (q, o) => roundDoor(q, 0, PT, o + 0.06, 0.2));
  // Round holes with a plank before each, lit from inside.
  for (const a of [-0.52, 0.52, 2.1, -2.1]) {
    facing(p, 0, z0, a, (q) => {
      const o = 0.76;
      q.body.push(torus(0.225, 0.05, 3, 10, WOOD_LIGHT, { y: 1.5, z: o + 0.03 }), cyl(0.22, 0.22, 0.1, 9, HOLLOW, { y: 1.5, z: o - 0.02, rx: Math.PI / 2 }));
      q.glow.push(cyl(0.17, 0.17, 0.03, 9, '#f2b457', { y: 1.47, z: o + 0.025, rx: Math.PI / 2 }));
      q.body.push(box(0.34, 0.045, 0.46, WOOD_LIGHT, { y: 1.25, z: o + 0.2 }), box(0.05, 0.05, 0.4, WOOD_DARK, { y: 1.13, z: o + 0.08, rx: -0.5 }), box(0.28, 0.012, 0.09, p.tc.main, { y: 1.276, z: o + 0.38 }));
    });
  }
  // A cap of petals over a frill of leaves.
  crown(p, { y: 2.0, z: z0, r: 1.0, h: 0.3, n: 9, rows: 3 });
  petalRoof(p, { y: 2.1, z: z0, r: 0.93, h: 0.5, n: 9, curve: 1.35 });
  // The moon of the moths: a paper lantern as big as a barrel, held up by a forked bough.
  const y = 3.14;
  trunk(p, 0, z0, [[2.46, 0.16], [2.66, 0.12]], { ridges: 5 });
  for (const s of [-1, 1]) bough(p, bend([0, 2.6, z0], [s * 0.6, 2.74, z0], [s * 0.42, y + 0.2, z0], 6), 0.07, 0.03, { segs: 5, alongZ: true });
  p.glow.push(sphere(0.36, 11, 7, LAMP, { y, z: z0, sy: 0.96 }));
  for (const f of [-0.5, 0, 0.5]) p.metal.push(torus(0.36 * Math.sqrt(1 - f * f) + 0.006, 0.013, 3, 12, SILVER, { y: y + f * 0.345, z: z0, rx: Math.PI / 2 }));
  p.metal.push(cyl(0.13, 0.19, 0.08, 10, SILVER, { y: y + 0.35, z: z0 }), cone(0.05, 0.16, 6, SILVER, { y: y + 0.46, z: z0 }), cyl(0.16, 0.1, 0.07, 10, SILVER, { y: y - 0.35, z: z0 }));
  p.fx.lamps.push([0, y, z0, 0.95]);
  // Cocoons under the eaves, some smaller than others.
  for (const [a, s, d] of [[-1.2, 0.44, 0.14], [1.2, 0.48, 0.18], [-0.02, 0.3, 0.02], [2.9, 0.42, 0.12]]) cocoon(p, Math.sin(a) * 0.9, 2.02, z0 + Math.cos(a) * 0.9, s, d);
  // A perch in the yard, leaves for the caterpillars, a ring to land in.
  p.body.push(torus(0.46, 0.035, 3, 16, STONE_LIGHT, { x: 0.12, y: PT + 0.02, z: 0.9, rx: Math.PI / 2, sy: 0.72 }), cyl(0.44, 0.44, 0.02, 14, mix(MOSS, LEAF, 0.5), { x: 0.12, y: PT + 0.012, z: 0.9, sz: 0.72 }));
  basket(p, -1.04, 0.74, PT, 0.16, 0.18, MOSS);
  basket(p, -0.78, 1.0, PT, 0.12, 0.14, LEAF);
  log(p.body, [0.98, PT, 0.62], [0.98, 0.72, 0.62], 0.045, 0.04, WOOD, { segs: 5 });
  log(p.body, [0.68, 0.72, 0.7], [1.28, 0.72, 0.54], 0.04, 0.034, WOOD_LIGHT, { segs: 5, cut: true });
  cocoon(p, 1.16, 0.72, 0.57, 0.26, 0.06);
  leafBanner(p, 0, 1.24, z0 + 0.78, 0, 0.5, 0.32);
  for (const s of [-1, 1]) leafFlag(p, s * 1.26, PT, 1.34, s < 0 ? 0.3 : -0.1, 0.44, 0.24);
  boulder(p, 1.1, -1.08, 0.17);
  tuft(p, -1.12, PT, -1.02, 0.2);
  tuft(p, 1.24, PT, 1.0, 0.15);
  p.fx.fires.push([-0.5, 2.3, 0.1], [0.5, 2.2, 0.0], [0, 1.4, 0.5], [0.3, 2.6, -0.5]);
  p.core = { x0: -0.72, x1: 0.72, z0: z0 - 0.72, z1: z0 + 0.72, top: 2.0, round: 0.6 };
}

// ---- the Singing Stones ----------------------------------------------------------------

/** A standing stone `h` high, its broad side turned to `ry`, with moss on its head and a lit swirl. */
function menhir(p, x, z, ry, h, w, o = {}) {
  facing(p, x, z, ry, (q) => {
    const lean = o.lean ?? 0.05;
    const ring = (y, k, dz) => [[-0.5, -0.34], [0.5, -0.34], [0.62, 0], [0.46, 0.34], [-0.46, 0.34], [-0.62, 0], [-0.5, -0.34]].map(([a, b]) => [a * w * k, y, b * w * k + dz]).reverse();
    const rows = [ring(PT - 0.1, 1.12, 0), ring(PT + h * 0.45, 1, -lean * h * 0.4), ring(PT + h * 0.85, 0.86, -lean * h * 0.85), ring(PT + h, 0.5, -lean * h)];
    q.body.push(sheet(rows, (i, j) => mix(STONE_LIGHT, STONE, ((i + j) % 3) * 0.45)), sheet([rows[3], rows[3].map(() => [0, PT + h + 0.03, -lean * h])], () => STONE_LIGHT));
    q.body.push(ico(w * 0.42, 0, MOSS, { y: PT + h * 0.98, z: -lean * h, sy: 0.35, sz: 0.7, ry: x }));
    swirl(q.glow, 0, PT + h * 0.6, w * 0.34 - lean * h * 0.55, w * 0.29, NOTE);
  });
}

function buildSingingStones(p) {
  const { tc } = p;
  terrace(p, 3);
  const z0 = -0.12;
  // The stage is a great flower in the owner's color, laid flat.
  flower(p, { y: PT + 0.015, z: z0, r: 0.98, h: 0.07, n: 10, rows: 3, turn: TAU / 20, color: tc.dark, curve: 2, fold: 0.03 });
  flower(p, { y: PT + 0.06, z: z0, r: 0.92, h: 0.09, n: 10, rows: 4, color: [tc.main, mix(tc.main, tc.dark, 0.18)], rib: tc.light, curve: 2, fold: 0.03 });
  p.body.push(cyl(0.46, 0.5, 0.1, 18, CREAM, { y: PT + 0.18, z: z0 }), cyl(0.36, 0.36, 0.02, 18, mix(CREAM, tc.light, 0.4), { y: PT + 0.235, z: z0 }));
  for (let i = 0; i < 10; i++) p.body.push(ico(0.05, 0, '#e9b83c', { x: Math.sin((i / 10) * TAU) * 0.47, y: PT + 0.22, z: z0 + Math.cos((i / 10) * TAU) * 0.47 }));
  swirl(p.glow, 0, 0, 0, 0.26, NOTE, 2);
  p.glow[p.glow.length - 1].rotateX(-Math.PI / 2).translate(0, PT + 0.25, z0);
  // A ring of stones, the tallest at the back, open in front.
  const r = 1.2;
  for (const [a, h, w] of [[1.12, 0.78, 0.36], [1.84, 1.22, 0.42], [2.46, 1.0, 0.36], [-1.12, 0.92, 0.38], [-1.84, 1.1, 0.4], [-2.46, 1.28, 0.36]]) menhir(p, Math.sin(a) * r, z0 + Math.cos(a) * r, a + Math.PI, h, w);
  // Two of them are the frame of a harp.
  const zh = z0 - 1.06;
  menhir(p, -0.44, zh, 0.12, 1.92, 0.34, { lean: 0.0 });
  menhir(p, 0.44, zh, -0.12, 1.66, 0.34, { lean: 0.0 });
  const neck = bend([-0.62, 2.04, zh], [0.12, 2.34, zh], [0.66, 1.78, zh], 7);
  bough(p, neck, 0.075, 0.05, { alongZ: true });
  bough(p, bend([0.66, 1.78, zh], [0.82, 1.62, zh], [0.72, 1.52, zh], 3), 0.05, 0.02, { segs: 5, alongZ: true });
  for (let i = 0; i < 7; i++) {
    const x = -0.24 + i * 0.08;
    const top = 2.1 - Math.max(0, i - 1) * 0.045;
    p.glow.push(cyl(0.007, 0.007, top - 0.42, 3, '#c4ecdf', { x, y: (top + 0.42) / 2, z: zh + 0.03 }));
  }
  p.body.push(box(0.62, 0.09, 0.14, WOOD, { y: 0.4, z: zh }));
  // Blossoms on a bough, banners on the shoulders of the stones, drums for the slow songs.
  for (const [i, c] of [[1, PINK], [2, CREAM], [4, PINK], [5, PINK]]) blossom(p, neck[i][0], neck[i][1] + 0.08, zh + 0.03, 0.085, c);
  for (const [a, h] of [[1.12, 0.78], [-1.12, 0.92]]) {
    const [x, z] = [Math.sin(a) * (r + 0.02), z0 + Math.cos(a) * (r + 0.02)];
    leafFlag(p, x + (a > 0 ? 0.16 : -0.16), PT, PT + h + 0.62, z + 0.24, 0.46, 0.26);
  }
  for (const [x, z, s] of [[-0.72, 1.06, 0.15], [-0.44, 1.18, 0.11]]) p.body.push(cyl(s, s * 0.72, s * 1.5, 10, WOOD_LIGHT, { x, y: PT + s * 0.75, z }), cyl(s * 0.94, s * 0.94, 0.02, 10, CREAM, { x, y: PT + s * 1.52, z }), cyl(s * 1.03, s * 1.03, 0.035, 10, tc.main, { x, y: PT + s * 1.36, z }));
  for (const [x, z] of [[0.62, 1.1], [0.86, 0.94], [0.76, 1.22], [-1.24, 0.92], [1.26, 0.62]]) blossom(p, x, PT + 0.08, z, 0.075, x > 0.8 ? CREAM : PINK);
  tuft(p, 0.74, PT, 1.08, 0.2);
  tuft(p, -1.2, PT, 0.98, 0.18);
  p.fx.runes.push([-0.44, 1.3, zh + 0.2], [0.44, 1.15, zh + 0.2], [0, 0.45, z0], [-1.0, 0.8, -0.5], [1.0, 0.85, -0.5], [0, 1.6, zh + 0.1]);
  p.fx.fires.push([-0.4, 0.6, 0.2], [0.5, 0.5, 0.1], [0, 1.0, -0.9], [0.9, 0.9, -0.5]);
  p.core = { x0: -1.2, x1: 1.2, z0: -1.3, z1: 0.5, top: 1.2 };
}

export const ELF_WAR_BUILDERS = { foundry: buildGlasshouse, roost: buildMothLoft, sanctum: buildSingingStones };
export const ELF_WAR_HEIGHT = { foundry: 2.5, roost: 3.7, sanctum: 2.3 };

