// The spellcasters' halls, the Lamp House and the Witch Hut, and what the two
// town halls grow into: the Keep and the Stronghold. A keep is a town hall with
// `tier` 2; buildings.js draws it under the name 'keep'.

import { box, cone, cyl, dodeca, ico, mix, prism, sphere, torus } from './geo.js';
import { SWATCH as C } from './palette.js';
import { GLOW, PT, QUOIN, TAU, WALL, addSway, archAt, bannerAt, chimneyAt, coneRoof, doorAt, flagAt, frustum, gableRoof, hipRoof, plinth, shieldShape, stoneWalls, torchAt, windowAt } from './building-kit.js';
import {
  BONE,
  BONE_DARK,
  CUT,
  GLOOM,
  HIDE,
  LOG,
  LOG_DARK,
  LOG_PALE,
  MUD,
  ROPE,
  bend,
  black,
  brazier,
  doorway,
  earth,
  hides,
  horn,
  log,
  longTent,
  palisade,
  peephole,
  place,
  roundWall,
  sheet,
  skull,
  tentRoof,
  warBanner,
} from './orc-buildings.js';

const FLAME = '#ffb52e';
const FLAME_CORE = '#fff0b0';
const BREW = '#7df03a';
const BREW_CORE = '#dcff9a';
const THATCH = '#b9a052';
const THATCH_DARK = '#8c8a3e';
const BOG = '#3b5220';

/** Runs a design step as if the front of the building faced `ry`, around (x, z). Walls and lights only. */
function facing(p, x, z, ry, build) {
  const q = Object.assign(Object.create(p), { body: [], glow: [], metal: [] });
  build(q);
  p.seed = q.seed;
  for (const list of ['body', 'glow', 'metal']) for (const g of q[list]) p[list].push(g.rotateY(ry).translate(x, 0, z));
}

// ---- the Lamp House -----------------------------------------------------------------

/** A little lantern hung from (x, y, z). */
function hangLamp(p, x, y, z, s = 1) {
  p.body.push(cone(0.06 * s, 0.05 * s, 6, C.goldDark, { x, y: y - 0.03 * s, z }), cyl(0.05 * s, 0.055 * s, 0.025 * s, 6, C.goldDark, { x, y: y - 0.16 * s, z }));
  p.glow.push(cyl(0.045 * s, 0.045 * s, 0.09 * s, 6, FLAME, { x, y: y - 0.1 * s, z }));
  p.fx.lanterns.push([x, y - 0.1 * s, z]);
}

function buildLampHouse(p) {
  const { tc } = p;
  plinth(p, 2.8, 2.8, { paving: [[-0.42, 0.42, 0.82, 1.36], [-1.36, -0.5, 0.95, 1.36], [0.5, 1.36, 0.95, 1.36]] });
  // Eight walls of pale stone; `flat` is how far each stands from the middle.
  const z0 = -0.24;
  const R = 1.02;
  const top = 1.08;
  const flat = R * Math.cos(Math.PI / 8);
  const turn = Math.PI / 8;
  p.body.push(cyl(R, R * 1.03, top - PT, 8, WALL, { y: (top + PT) / 2, z: z0, ry: turn }), cyl(R * 1.07, R * 1.09, 0.14, 8, C.stoneDark, { y: PT + 0.07, z: z0, ry: turn }));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const back = Math.cos(a) < -0.5;
    facing(p, 0, z0, a, (q) => {
      // Dressed stones up the corner, a few odd ones in the wall.
      const w = R * Math.sin(Math.PI / 8);
      for (let k = 0; k < 6; k++) q.body.push(box(k % 2 ? 0.17 : 0.1, 0.12, 0.05, QUOIN, { x: w - 0.03, y: PT + 0.2 + k * 0.137, z: flat - 0.002, shade: (q.rnd() - 0.5) * 0.14 }));
      if (back) return;
      for (let k = 0; k < 6; k++) q.body.push(box(0.14 + q.rnd() * 0.08, 0.09, 0.03, WALL, { x: (q.rnd() - 0.5) * 0.5, y: PT + 0.18 + q.rnd() * 0.6, z: flat, shade: (q.rnd() - 0.5) * 0.24 }));
      if (i) windowAt(q, 'S', 0, 0.62, flat, 0.2, 0.36, { arch: true, frame: C.gold });
    });
  }
  // A skirt of slates, blue under whoever's banner, with the team's course on top.
  const slate = mix(tc.main, '#51637f', 0.3);
  const rows = 5;
  const eave = 1.2;
  const fall = (eave - 0.72) / rows;
  p.body.push(cyl(eave, eave, 0.06, 8, mix(slate, '#000000', 0.5), { y: top - 0.01, z: z0, ry: turn }));
  for (let i = 0; i < rows; i++) {
    const r0 = eave - fall * i;
    p.body.push(cyl(r0 - fall, r0 + (i ? 0.05 : 0), 0.11, 8, i === rows - 1 ? tc.main : i % 2 ? mix(slate, '#000000', 0.22) : slate, { y: top + 0.055 + i * 0.085, z: z0, ry: turn }));
  }
  // The lamp itself: a hand lantern as big as a room. Its panes lean in toward
  // the top, so that they shine up at whoever looks down on them.
  const y0 = top + 0.46;
  const g0 = 0.64;
  const g1 = 0.42;
  const h = 0.76;
  const lean = Math.atan2(g1 - g0, h);
  p.body.push(cyl(0.74, 0.78, 0.09, 8, C.stoneLight, { y: y0, z: z0, ry: turn }));
  p.metal.push(cyl(g0 + 0.03, g0 + 0.09, 0.09, 8, C.gold, { y: y0 + 0.08, z: z0, ry: turn }), cyl(g1 + 0.03, g1 + 0.07, 0.07, 8, C.gold, { y: y0 + h + 0.13, z: z0, ry: turn }));
  p.glow.push(cyl(g1, g0, h, 8, FLAME, { y: y0 + 0.12 + h / 2, z: z0, ry: turn }));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    facing(p, 0, z0, a, (q) => {
      // The flame shows as a brighter leaf in every pane.
      const mid = ((g0 + g1) / 2) * Math.cos(turn);
      q.glow.push(prism([[-0.09, -0.22], [0.09, -0.22], [0.115, -0.06], [0, 0.25], [-0.115, -0.06]], 0.014, FLAME_CORE, { y: y0 + 0.47, z: mid + 0.012, rx: lean * 0.92 }));
    });
    const a1 = a + turn;
    const s = Math.sin(a1);
    const c = Math.cos(a1);
    log(p.metal, [s * g0, y0 + 0.1, z0 + c * g0], [s * g1, y0 + h + 0.14, z0 + c * g1], 0.036, 0.03, C.ironDark, { segs: 4 });
  }
  // Its cap, and the ring a giant would carry it by.
  coneRoof(p, { z: z0, y: y0 + h + 0.17, r: 0.5, h: 0.34, color: slate, rows: 2, segs: 8 });
  p.metal.push(cyl(0.09, 0.15, 0.1, 8, C.gold, { y: y0 + h + 0.49, z: z0 }), torus(0.15, 0.032, 5, 14, C.gold, { y: y0 + h + 0.66, z: z0 }));
  p.fx.lamps.push([0, y0 + 0.5, z0, 1]);
  // Door with a lamp on either side, and long banners beside it.
  const front = z0 + flat;
  doorAt(p, 'S', 0, front, 0.42, 0.6, { frame: C.stoneLight });
  p.body.push(box(0.72, 0.06, 0.2, C.stoneLight, { y: PT + 0.03, z: front + 0.2, shade: -0.08 }));
  p.metal.push(prism(shieldShape(0.14, 0.15), 0.03, C.gold, { y: 0.94, z: front + 0.25 }));
  for (const s of [-1, 1]) torchAt(p, 'S', s * 0.33, 0.72, front - 0.01);
  gableRoof(p, { z: front + 0.12, y: 0.84, w: 0.4, d: 0.74, h: 0.3, ry: Math.PI / 2, color: tc.main, end: C.stoneLight, rows: 2, trim: C.goldDark });
  bannerAt(p, 'W', -flat, 0.96, z0, 0.3, 0.6, tc, { out: 0.06 });
  bannerAt(p, 'E', flat, 0.96, z0, 0.3, 0.6, tc, { out: 0.06 });
  // Posts at the front corners with a banner and a lamp each.
  for (const s of [-1, 1]) {
    const x = s * 1.16;
    const z = 1.12;
    p.body.push(cyl(0.034, 0.045, 1.2, 6, C.woodDark, { x, y: PT + 0.6, z }), box(0.44, 0.04, 0.04, C.woodDark, { x: x - s * 0.08, y: PT + 1.12, z }), ico(0.05, 0, C.gold, { x, y: PT + 1.24, z }));
    bannerAt(p, 'S', x + s * 0.01, PT + 1.05, z, 0.24, 0.52, tc, { out: 0.05 });
    hangLamp(p, x - s * 0.24, PT + 1.09, z, 1.15);
  }
  // The mender's workbench: bottles of every colour under a small awning.
  const bx = -0.74;
  const bz = 0.93;
  p.body.push(box(0.6, 0.045, 0.28, C.woodLight, { x: bx, y: PT + 0.32, z: bz }));
  for (const [dx, dz] of [[-0.26, -0.1], [0.26, -0.1], [-0.26, 0.1], [0.26, 0.1]]) p.body.push(box(0.04, 0.32, 0.04, C.woodDark, { x: bx + dx, y: PT + 0.16, z: bz + dz }));
  for (const [dx, dz, c, k] of [[-0.22, 0.04, '#e0506a', 1], [-0.12, -0.06, '#58c8e8', 1.25], [-0.03, 0.05, '#f2c23a', 0.9], [0.08, -0.05, '#8fd84a', 1.15], [0.2, 0.02, '#c98cf0', 1]])
    p.body.push(cyl(0.032 * k, 0.038 * k, 0.09 * k, 6, c, { x: bx + dx, y: PT + 0.345 + 0.045 * k, z: bz + dz }), cyl(0.014, 0.014, 0.045, 5, C.plaster, { x: bx + dx, y: PT + 0.36 + 0.1 * k, z: bz + dz }));
  // Oil casks and a big copper can on the other side.
  for (const [x, z, r] of [[0.66, 0.92, 0.13], [0.94, 0.86, 0.13]]) p.body.push(cyl(r, r, 0.3, 9, C.wood, { x, y: PT + 0.15, z }), cyl(r + 0.012, r + 0.012, 0.03, 9, C.ironDark, { x, y: PT + 0.07, z }), cyl(r + 0.012, r + 0.012, 0.03, 9, C.ironDark, { x, y: PT + 0.23, z }), cyl(r * 0.86, r * 0.86, 0.02, 9, C.woodLight, { x, y: PT + 0.3, z }));
  p.metal.push(cone(0.1, 0.12, 8, C.goldDark, { x: 0.8, y: PT + 0.17, z: 1.14 }), cyl(0.1, 0.11, 0.11, 8, C.goldDark, { x: 0.8, y: PT + 0.055, z: 1.14 }), box(0.02, 0.02, 0.17, C.gold, { x: 0.8, y: PT + 0.15, z: 1.26, rx: -0.6 }));
  p.fx.fires.push([-0.7, 1.3, 0.2], [0.75, 1.25, -0.4], [0, 2.1, z0], [0.3, 1.2, 0.6], [-0.6, 1.3, -0.8]);
  p.core = { x0: -R, x1: R, z0: z0 - R, z1: z0 + R, top, round: R };
}

// ---- the Witch Hut ---------------------------------------------------------------------

function cattail(p, x, z, h, lean) {
  const g = [cyl(0.01, 0.014, h, 4, '#7e8f3e', { y: h / 2 }), cyl(0.028, 0.028, 0.13, 6, '#6b3f22', { y: h * 0.92 }), cyl(0.006, 0.008, 0.08, 4, '#a8a860', { y: h * 0.92 + 0.1 })];
  p.cloth.push(addSway(place(g, { x, y: PT - 0.03, z, rz: lean }), PT, PT + h, 0.035));
}

function buildWitchHut(p) {
  const { tc } = p;
  earth(p, 3, { color: mix(MUD, BOG, 0.45) });
  // A bog pool laps round the front, green and bubbling.
  const pool = (r, y, color, k = 1) => cyl(r, r * 1.02, 0.02, 14, color, { x: -0.5, y, z: 0.78, sx: 1.12 * k, sz: 0.62 * k });
  p.body.push(pool(0.74, PT + 0.016, mix(MUD, '#2a2416', 0.45)), pool(0.68, PT + 0.024, BOG), pool(0.52, PT + 0.03, mix(BOG, BREW, 0.2)));
  for (const [x, z, r] of [[-0.75, 0.74, 0.06], [-0.32, 0.9, 0.045], [-0.52, 0.62, 0.035], [-0.95, 0.9, 0.03]]) p.glow.push(sphere(r, 7, 4, mix(BREW, BOG, 0.45), { x, y: PT + 0.035, z, sy: 0.7 }));
  for (const [x, z, r] of [[-1.1, 0.5, 0.12], [-0.14, 1.1, 0.1], [-1.2, 0.98, 0.08], [0.12, 0.72, 0.07]]) p.body.push(dodeca(r, C.rock, { x, y: PT + 0.02, z, sy: 0.6, ry: x * 9 }), dodeca(r * 0.8, '#6f8a34', { x: x + 0.01, y: PT + 0.05, z, sy: 0.4, ry: x * 5 }));
  for (const [x, z, h, l] of [[-1.24, 0.72, 0.62, 0.1], [-1.14, 0.84, 0.78, 0.05], [-1.06, 1.06, 0.55, 0.12], [-0.98, 1.16, 0.66, 0.02], [-0.02, 1.02, 0.5, -0.1], [1.2, -0.3, 0.7, -0.08], [1.26, -0.46, 0.55, -0.12]]) cattail(p, x, z, h, l);
  // The hut stands clear of the wet on roots that went on growing.
  const hx = 0.12;
  const hz = -0.42;
  const deck = 0.62;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.25;
    const s = Math.sin(a);
    const c = Math.cos(a);
    const far = 1.0 + (i % 3) * 0.1;
    horn(p.body, bend([hx + s * 0.42, deck, hz + c * 0.42], [hx + s * 1.1, deck - 0.1, hz + c * 1.02], [hx + s * far, PT - 0.1, hz + c * far * 0.92], 5), 0.11, 0.055, { color: LOG, base: LOG_DARK, segs: 6 });
  }
  p.body.push(cyl(0.3, 0.42, deck - PT, 8, LOG_DARK, { x: hx, y: (deck + PT) / 2, z: hz }), cyl(0.84, 0.8, 0.07, 14, LOG_PALE, { x: hx, y: deck, z: hz }), cyl(0.86, 0.86, 0.03, 14, LOG_DARK, { x: hx, y: deck - 0.05, z: hz }));
  // Walls of crooked logs, daubed with mud.
  const top = 1.22;
  p.body.push(cyl(0.6, 0.62, top - deck, 12, black(MUD, 0.15), { x: hx, y: (deck + top) / 2, z: hz }));
  roundWall(p, hx, hz, 0.63, deck - 0.02, top, 20, (a) => Math.abs(a - 0.1) < 0.36);
  facing(p, hx, hz, 0.1, (q) => {
    q.body.push(box(0.36, 0.5, 0.06, GLOOM, { y: deck + 0.28, z: 0.62 }), box(0.5, 0.06, 0.1, LOG_PALE, { y: deck + 0.54, z: 0.66, rz: 0.07 }));
    for (const s of [-1, 1]) log(q.body, [s * 0.21, deck, 0.66], [s * 0.18, deck + 0.55, 0.66], 0.04, 0.034, LOG_PALE);
    q.glow.push(archAt('S', 0.03, 0.62, 0.035, 0.24, 0.36, 0.02, mix(BREW, '#3a7a1a', 0.35), deck + 0.03), archAt('S', 0.05, 0.62, 0.045, 0.13, 0.22, 0.02, BREW, deck + 0.03));
    // Planks lead down to the ground.
    for (let i = 0; i < 5; i++) q.body.push(box(0.32, 0.035, 0.1, i % 2 ? LOG_PALE : CUT, { x: (i % 2) * 0.02, y: deck - 0.02 - i * 0.095, z: 0.86 + i * 0.105, rz: 0.06 * (i % 2 ? 1 : -1) }));
  });
  for (const a of [-1.0, 1.15]) peephole(p, hx + Math.sin(a) * 0.66, 0.95, hz + Math.cos(a) * 0.66, a, 0.12);
  // A roof of old thatch that has slumped to one side like a hat.
  const ring = [
    [0, 1.12, 0, 1.12],
    [0.01, 1.36, 0, 0.86],
    [0.0, 1.66, -0.02, 0.6],
    [-0.03, 1.94, -0.05, 0.42],
    [-0.02, 2.2, -0.08, 0.27],
    [0.08, 2.44, -0.1, 0.16],
    [0.26, 2.62, -0.1, 0.085],
    [0.46, 2.66, -0.08, 0.015],
  ];
  const n = 22;
  const at = (i, j, out = 0, drop = 0) => {
    const [x, y, z, r] = ring[i];
    const a = (j / n) * TAU - Math.PI;
    const rr = r * (j % 2 ? 0.955 : 1.02) + out;
    return [hx + x + Math.sin(a) * rr, y - drop, hz + z + Math.cos(a) * rr];
  };
  const grid = ring.map((_, i) => Array.from({ length: n + 1 }, (_, j) => at(i, j)));
  const straw = (i, j) => black(mix(THATCH, THATCH_DARK, i > 3 ? 0.5 : (j * 7 + i * 3) % 5 === 0 ? 0.8 : 0.12), (j % 2) * 0.12 + (i % 2) * 0.06);
  p.body.push(sheet(grid, straw), sheet([grid[0].map(() => [hx, 1.2, hz]), grid[0]], () => GLOOM));
  // Loose straw along the eaves. It is hung last, with the cloth.
  const rag = Array.from({ length: n }, () => 0.04 + p.rnd() * 0.14);
  p.cloth.push(addSway(sheet([Array.from({ length: n + 1 }, (_, j) => at(0, j, 0.03, rag[j % n])), Array.from({ length: n + 1 }, (_, j) => at(0, j, 0.012, -0.03))], straw), 1.12, 0.94, 0.02));
  // The clan's cloth, wound round it twice.
  for (const [i, k] of [[1, 0.42], [4, 0.36]]) {
    const band = (f, out) => Array.from({ length: n + 1 }, (_, j) => at(i, j).map((v, q) => v + (at(i + 1, j)[q] - v) * f + (q === 1 ? 0 : out * (q ? Math.cos((j / n) * TAU - Math.PI) : Math.sin((j / n) * TAU - Math.PI)))));
    p.body.push(sheet([band(0.02, 0.035), band(0.02 + k, 0.035)], (_, j) => (j % 6 === 4 ? tc.light : j % 2 ? tc.dark : tc.main)));
  }
  // Rags, bones and bottles under the eaves.
  for (const [a, w, l] of [[-0.62, 0.17, 0.36], [0.72, 0.2, 0.42], [1.5, 0.18, 0.34], [-1.45, 0.18, 0.4]]) {
    const x = hx + Math.sin(a) * 1.05;
    const z = hz + Math.cos(a) * 1.05;
    p.cloth.push(addSway(place([box(w, l, 0.014, tc.main, { y: -l / 2 }), box(w * 0.55, l * 0.3, 0.014, tc.dark, { y: -l * 1.1, rz: 0.2 })], { x, y: 1.16, z, ry: a }), 1.16, 0.72, 0.05));
  }
  // Two crooked poles with a line of bottles between them.
  const line = bend([-1.2, 1.08, 0.24], [-0.85, 0.84, 0.5], [-0.42, 1.12, 0.36], 5);
  log(p.body, [-1.22, PT - 0.1, 0.24], [-1.18, 1.16, 0.23], 0.035, 0.025, LOG_PALE, { point: 0.1, tip: BONE });
  horn(p.body, line, 0.011, 0.011, { segs: 3, color: ROPE, base: ROPE });
  for (const [i, c, l] of [[1, '#c98cf0', 0.1], [2, BREW, 0.14], [3, '#58c8e8', 0.09], [4, '#ff9a4a', 0.12]]) {
    const [x, y, z] = line[i];
    p.body.push(cyl(0.008, 0.008, l, 3, ROPE, { x, y: y - l / 2, z }), cyl(0.016, 0.02, 0.05, 5, C.plaster, { x, y: y - l - 0.02, z }));
    p.glow.push(ico(0.052, 0, mix(c, '#203018', 0.2), { x, y: y - l - 0.085, z, sy: 1.15 }));
  }
  // The great cauldron on its fire.
  const cx = 0.92;
  const cz = 0.82;
  for (let i = 0; i < 7; i++) p.body.push(dodeca(0.085, i % 2 ? C.rock : C.rockDark, { x: cx + Math.sin(i * 0.9) * 0.36, y: PT + 0.04, z: cz + Math.cos(i * 0.9) * 0.36, sy: 0.8, ry: i }));
  for (let i = 0; i < 4; i++) log(p.body, [cx + Math.sin(i * 1.57 + 0.4) * 0.28, PT + 0.03, cz + Math.cos(i * 1.57 + 0.4) * 0.28], [cx, PT + 0.12, cz], 0.035, 0.03, LOG_DARK, { segs: 5 });
  p.glow.push(ico(0.15, 0, GLOW.flameCore, { x: cx, y: PT + 0.08, z: cz + 0.05, sy: 0.6 }));
  p.metal.push(sphere(0.37, 12, 7, C.ironDark, { x: cx, y: PT + 0.38, z: cz, sy: 0.78 }), cyl(0.39, 0.36, 0.07, 12, C.iron, { x: cx, y: PT + 0.65, z: cz }));
  p.glow.push(cyl(0.325, 0.325, 0.02, 12, BREW, { x: cx, y: PT + 0.68, z: cz }));
  for (const [dx, dz, r] of [[0.1, 0.06, 0.08], [-0.13, 0.1, 0.055], [0.0, -0.14, 0.065], [0.18, -0.1, 0.04]]) p.glow.push(sphere(r, 7, 4, BREW_CORE, { x: cx + dx, y: PT + 0.69, z: cz + dz, sy: 0.75 }));
  log(p.body, [cx + 0.1, PT + 0.62, cz - 0.12], [cx + 0.34, PT + 1.12, cz - 0.3], 0.028, 0.024, LOG_PALE);
  for (const s of [-1, 1]) horn(p.body, bend([cx + s * 0.38, PT + 0.6, cz], [cx + s * 0.55, PT + 0.62, cz], [cx + s * 0.52, PT + 0.82, cz], 4), 0.045, 0.012, { segs: 5 });
  p.fx.brews.push([cx, PT + 0.7, cz, 1], [-0.55, PT + 0.05, 0.78, 0.45]);
  warBanner(p, 1.24, 0.24, 1.2, 0.34, 0.6);
  p.fx.chimneys.push([hx + 0.1, 2.45, hz - 0.1, 0]);
  p.fx.fires.push([-0.4, 1.6, -0.1], [0.65, 1.5, -0.5], [0.05, 2.2, hz], [0.2, 0.9, 0.3], [-0.5, 1.4, -0.8]);
  p.core = { x0: hx - 0.8, x1: hx + 0.8, z0: hz - 0.8, z1: hz + 0.8, top, round: 0.8 };
}

// ---- the Keep ------------------------------------------------------------------------------

/** Teeth of stone along a wall top from (x0, z0) to (x1, z1). */
function merlons(p, x0, z0, x1, z1, y, n, s = 0.13) {
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0.5;
    p.body.push(box(s, s * 1.15, s, i % 2 ? QUOIN : C.stoneLight, { x: x0 + (x1 - x0) * t, y: y + s * 0.55, z: z0 + (z1 - z0) * t }));
  }
}

/** A round tower with a crown of battlements and a tall cap inside it. */
function turret(p, x, z, r, y1, cap, o = {}) {
  const { tc } = p;
  p.body.push(cyl(r, r * 1.09, y1 - PT, 10, WALL, { x, y: (PT + y1) / 2, z }), cyl(r * 1.13, r * 1.16, 0.12, 10, C.stoneDark, { x, y: PT + 0.06, z }));
  for (let y = PT + 0.48; y < y1 - 0.2; y += 0.46) p.body.push(cyl(r * 1.05, r * 1.06, 0.045, 10, QUOIN, { x, y, z }));
  p.body.push(cyl(r * 1.26, r * 1.02, 0.14, 10, QUOIN, { x, y: y1 + 0.02, z }), cyl(r * 1.28, r * 1.28, 0.05, 10, C.gold, { x, y: y1 + 0.1, z }), cyl(r * 1.24, r * 1.24, 0.06, 10, C.stoneLight, { x, y: y1 + 0.15, z }));
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    p.body.push(box(0.12, 0.13, 0.09, i % 2 ? QUOIN : C.stoneLight, { x: x + Math.sin(a) * r * 1.13, y: y1 + 0.23, z: z + Math.cos(a) * r * 1.13, ry: a }));
  }
  coneRoof(p, { x, z, y: y1 + 0.2, r: r * 0.98, h: cap, color: tc.main, rows: 4 });
  const tip = y1 + 0.2 + cap;
  p.body.push(ico(0.05, 0, C.gold, { x, y: tip + 0.02, z }));
  if (!o.flag) return;
  p.body.push(cyl(0.013, 0.018, 0.34, 5, C.woodDark, { x, y: tip + 0.17, z }));
  flagAt(p, x + 0.012, tip + 0.34, z, 0.3, 0.15, tc.main, { stripe: tc.light, shape: 'pennant' });
}

function buildKeep(p) {
  const { tc } = p;
  const dark = mix(tc.main, '#000000', 0.2);
  plinth(p, 3.86, 3.86, { paving: [[-1.86, -0.62, 1.5, 1.9], [0.62, 1.86, 1.5, 1.9], [-1.88, -1.45, -1.0, 0.6], [1.45, 1.88, -1.0, 0.6]] });
  // The old hall, a storey higher, on a sloping foot.
  const [hx0, hx1, hz0, hz1] = [-1.35, 1.35, -1.45, 0.95];
  const top = 1.72;
  const mz = (hz0 + hz1) / 2;
  p.body.push(frustum(hx1 - hx0 + 0.26, hz1 - hz0 + 0.26, hx1 - hx0, hz1 - hz0, 0.42, C.stone, { y: PT, z: mz }));
  stoneWalls(p, hx0, hx1, hz0, hz1, PT, top, { density: 0.3, noBase: true });
  p.body.push(box(hx1 - hx0 + 0.1, 0.05, hz1 - hz0 + 0.1, C.gold, { y: top - 0.12, z: mz }));
  hipRoof(p, { z: mz, y: top - 0.02, w: 2.9, d: 2.6, h: 0.8, color: tc.main, rows: 5, ridge: C.goldDark });
  // The great tower: taller, with corbels, battlements and a steep roof behind them.
  const kz = -0.36;
  const k = 0.68;
  const kt = 3.0;
  stoneWalls(p, -k, k, kz - k, kz + k, top, kt, { noBase: true, density: 0.34, frontQuoins: true });
  p.body.push(box(k * 2 + 0.05, 0.07, k * 2 + 0.05, QUOIN, { y: 2.42, z: kz }));
  p.body.push(frustum(k * 2, k * 2, k * 2 + 0.26, k * 2 + 0.26, 0.14, C.stoneDark, { y: kt - 0.12, z: kz }), box(k * 2 + 0.28, 0.05, k * 2 + 0.28, C.gold, { y: kt + 0.04, z: kz }), box(k * 2 + 0.26, 0.08, k * 2 + 0.26, C.stoneLight, { y: kt + 0.1, z: kz }));
  const e = k + 0.07;
  merlons(p, -e, kz + e, e, kz + e, kt + 0.13, 7);
  merlons(p, -e, kz - e, e, kz - e, kt + 0.13, 7);
  for (const s of [-1, 1]) merlons(p, s * e, kz - e + 0.25, s * e, kz + e - 0.25, kt + 0.13, 5);
  hipRoof(p, { z: kz, y: kt + 0.16, w: 1.22, d: 1.22, h: 0.86, color: tc.main, rows: 4 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) log(p.body, [sx * 0.64, kt + 0.17, kz + sz * 0.64], [0, kt + 1.04, kz], 0.032, 0.026, C.goldDark, { segs: 4 });
  p.body.push(cyl(0.018, 0.03, 0.5, 5, C.woodDark, { y: kt + 1.22, z: kz }), ico(0.065, 0, C.gold, { y: kt + 1.04, z: kz }));
  flagAt(p, 0.016, kt + 1.47, kz, 0.52, 0.26, tc.main, { stripe: tc.light });
  windowAt(p, 'S', -0.33, 2.68, kz + k, 0.16, 0.28, { arch: true, frame: C.gold });
  windowAt(p, 'S', 0.33, 2.68, kz + k, 0.16, 0.28, { arch: true, frame: C.gold });
  for (const [f, x] of [['W', -k], ['E', k]]) windowAt(p, f, x, 2.68, kz, 0.16, 0.28, { arch: true });
  bannerAt(p, 'S', 0, 2.96, kz + k, 0.3, 0.66, tc, { out: 0.06 });
  // Four corner towers, each with its own pennant.
  for (const [x, z] of [[-1.44, -1.44], [1.44, -1.44], [-1.44, 1.02], [1.44, 1.02]]) {
    const front = z > 0;
    turret(p, x, z, 0.36, front ? 1.95 : 2.2, 0.72, { flag: true });
    const s = Math.sign(x);
    windowAt(p, s < 0 ? 'W' : 'E', x + s * 0.36, 1.45, z, 0.06, 0.22, { sill: false, frame: C.stoneDark });
    if (front) {
      bannerAt(p, 'S', x, 1.86, z + 0.375, 0.32, 0.86, tc, { out: 0.03 });
      windowAt(p, s < 0 ? 'W' : 'E', x + s * 0.37, 0.75, z, 0.06, 0.2, { sill: false, frame: C.stoneDark });
    }
  }
  // A gatehouse where the porch was: two slim towers and a gilded arch.
  stoneWalls(p, -0.5, 0.5, 0.9, 1.52, PT, 1.34, { noQuoins: true, density: 0.3 });
  p.body.push(box(1.06, 0.05, 0.66, C.gold, { y: 1.34, z: 1.21 }), box(1.04, 0.05, 0.64, C.stoneLight, { y: 1.38, z: 1.21 }));
  merlons(p, -0.26, 1.48, 0.26, 1.48, 1.4, 4, 0.1);
  for (const s of [-1, 1]) turret(p, s * 0.62, 1.4, 0.2, 1.4, 0.5);
  doorAt(p, 'S', 0, 1.52, 0.52, 0.72, { double: true, frame: C.gold });
  p.body.push(prism(shieldShape(0.3, 0.32), 0.02, C.gold, { y: 1.13, z: 1.535 }), prism(shieldShape(0.24, 0.26), 0.03, tc.main, { y: 1.13, z: 1.55 }), box(0.05, 0.22, 0.02, tc.light, { y: 1.14, z: 1.568 }), box(0.18, 0.05, 0.02, tc.light, { y: 1.17, z: 1.568 }));
  for (const s of [-1, 1]) torchAt(p, 'S', s * 0.4, 0.8, 1.52);
  p.body.push(box(1.0, 0.06, 0.2, C.stoneLight, { y: PT + 0.03, z: 1.76, shade: -0.08 }));
  // Windows: two storeys along the sides, one beside the gate.
  for (const s of [-1, 1]) windowAt(p, 'S', s * 0.98, 1.3, hz1, 0.16, 0.28, { arch: true });
  for (const z of [-0.75, -0.2, 0.35]) {
    for (const [f, x] of [['W', hx0], ['E', hx1]]) {
      windowAt(p, f, x, 1.24, z, 0.17, 0.28, { arch: true, frame: C.gold });
      windowAt(p, f, x, 0.72, z, 0.07, 0.2, { sill: false, frame: C.stoneDark });
    }
  }
  chimneyAt(p, 1.02, -0.95, 1.85, 2.75, 0.24, 0.24);
  for (const s of [-1, 1]) p.body.push(box(0.08, 0.02, 0.6, dark, { x: s * 1.0, y: 2.06, z: 0.62, rx: 0.6 }));
  p.fx.fires.push([-0.95, 2.15, 0.3], [1.0, 2.1, -0.4], [0, 3.5, kz], [-1.44, 2.5, 1.02], [0.95, 2.0, 0.55], [-0.75, 2.3, -0.9]);
  p.core = { x0: hx0, x1: hx1, z0: hz0, z1: hz1, top };
}

// ---- the Stronghold ---------------------------------------------------------------------------

function buildStronghold(p) {
  const { tc } = p;
  earth(p, 4);
  const hz = -0.36;
  const R = 1.24;
  const top = 1.12;
  // The chieftain's round hall, bound with iron now.
  p.body.push(cyl(R, R, top - PT, 20, black(MUD, 0.3), { y: (PT + top) / 2, z: hz }));
  roundWall(p, 0, hz, R, PT - 0.05, top, 36, (a) => Math.abs(a) < 0.3);
  for (const y of [0.46, 0.84]) p.body.push(cyl(R + 0.125, R + 0.125, 0.06, 24, C.ironDark, { y, z: hz }));
  for (const a of [-1.15, -0.72, 0.72, 1.15]) peephole(p, Math.sin(a) * (R + 0.1), 0.65, hz + Math.cos(a) * (R + 0.1), a, 0.12);
  tentRoof(p, { z: hz, y: 1.02, r: 1.7, top: 0.8, h: 0.78, n: 12, rows: 4, rag: 0.1, spar: 0.032, color: hides(tc, [3, 7, 10]) });
  // On top of it a second hall behind a stockade, with its own fires.
  const y1 = 1.72;
  p.body.push(cyl(0.98, 0.94, 0.09, 16, LOG_PALE, { y: y1, z: hz }), cyl(0.7, 0.72, 0.8, 14, black(MUD, 0.35), { y: y1 + 0.4, z: hz }));
  roundWall(p, 0, hz, 0.72, y1 - 0.06, y1 + 0.78, 22, (a) => Math.abs(a) < 0.26);
  p.body.push(cyl(0.8, 0.8, 0.055, 18, C.ironDark, { y: y1 + 0.52, z: hz }));
  p.body.push(box(0.38, 0.44, 0.06, GLOOM, { y: y1 + 0.26, z: hz + 0.72 }));
  p.glow.push(archAt('S', 0, hz + 0.72, 0.035, 0.26, 0.34, 0.02, '#c2581a', y1 + 0.06), archAt('S', 0, hz + 0.72, 0.045, 0.15, 0.2, 0.02, GLOW.flameCore, y1 + 0.06));
  for (let i = 0; i < 18; i++) {
    const a = ((i + 0.5) / 18) * TAU;
    if (Math.cos(a) > 0.9) continue;
    const s = Math.sin(a);
    const c = Math.cos(a);
    log(p.body, [s * 0.94, y1 - 0.12, hz + c * 0.94], [s * 1.04, y1 + 0.26, hz + c * 1.04], 0.042, 0.036, i % 3 ? LOG : LOG_DARK, { point: 0.14, tip: i % 2 ? C.iron : BONE, segs: 5 });
  }
  const y2 = y1 + 0.7;
  tentRoof(p, { z: hz, y: y2, r: 1.2, top: 0.09, h: 1.02, n: 10, rows: 4, rag: 0.09, spar: 0.028, color: hides(tc, [2, 6]) });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.3;
    const s = Math.sin(a);
    const c = Math.cos(a);
    log(p.body, [s * 0.13, y2 + 0.82, hz + c * 0.13], [-s * 0.22, y2 + 1.3 + (i % 2) * 0.1, hz - c * 0.22], 0.032, 0.022, LOG_PALE, { point: 0.14, tip: BONE });
  }
  log(p.body, [0, y2 + 0.8, hz], [0, y2 + 1.78, hz], 0.03, 0.018, LOG_DARK);
  flagAt(p, 0.014, y2 + 1.78, hz, 0.6, 0.3, tc.main, { stripe: tc.light });
  p.fx.chimneys.push([0.34, y2 + 0.72, hz - 0.3, 0]);
  // The ribs are still there, and reach the upper hall.
  for (const [a, d] of [[1.72, 1.8], [2.62, 1.94]]) {
    for (const k of [-1, 1]) {
      const s = Math.sin(a) * k;
      const c = Math.cos(a);
      horn(p.body, bend([s * d, PT - 0.12, c * d], [s * (d + 0.3), 2.5, c * (d + 0.3) - 0.05], [s * 0.98, 3.1, hz + c * 0.98], 7), 0.15, 0.02, { segs: 7 });
      p.body.push(cyl(0.175, 0.19, 0.08, 7, C.ironDark, { x: s * (d + 0.02), y: PT + 0.14, z: c * (d + 0.02) }));
      for (let i = 0; i < 3; i++) p.body.push(dodeca(0.1 + p.rnd() * 0.04, C.rockDark, { x: s * d + (i - 1) * 0.13, y: PT + 0.02, z: c * d + 0.1 - (i % 2) * 0.05, sy: 0.7, ry: i }));
    }
  }
  // Two tusks as tall as the roof make a gate, hung with a trophy.
  for (const k of [-1, 1]) {
    horn(p.body, bend([k * 1.04, PT - 0.1, 1.62], [k * 1.52, 1.75, 1.72], [k * 0.12, 2.5, 1.5], 9), 0.2, 0.03, { segs: 8 });
    p.body.push(cyl(0.23, 0.25, 0.13, 8, C.ironDark, { x: k * 1.05, y: PT + 0.12, z: 1.62 }), cyl(0.19, 0.2, 0.1, 8, tc.main, { x: k * 1.18, y: 0.78, z: 1.64, rz: -k * 0.16 }), cyl(0.165, 0.17, 0.05, 8, ROPE, { x: k * 1.19, y: 1.3, z: 1.63 }));
  }
  log(p.body, [-1.14, 1.72, 1.6], [1.14, 1.72, 1.6], 0.045, 0.045, LOG_DARK, { cut: true });
  skull(p, 0, 1.86, 1.66, 0.5, { rx: -0.3 });
  const flag = (x, w, l) => {
    p.cloth.push(addSway(place([box(w, l, 0.016, tc.main, { y: -l / 2 }), box(w * 0.72, l * 0.12, 0.018, tc.light, { y: -l * 0.72 }), box(w * 0.55, l * 0.3, 0.016, tc.dark, { y: -l * 1.12, x: w * 0.1 })], { x, y: 1.7, z: 1.65 }), 1.7, 1.7 - l, 0.05));
  };
  flag(-0.62, 0.3, 0.52);
  flag(0.62, 0.3, 0.52);
  // The door under its long tent, set back behind the gate.
  doorway(p, 0, 1.1, 0.64, 0.7, tc.dark);
  longTent(p, { z: 1.12, y: 0.92, w: 0.86, d: 1.36, h: 0.46, lift: 0.1, n: 3, rows: 3, ry: Math.PI / 2, color: hides(tc, [1]), poles: 0.2 });
  // Stakes, braziers and war banners round the yard.
  palisade(p, -1.84, -0.7, -1.84, 0.72, 0.52);
  palisade(p, 1.84, -0.7, 1.84, 0.72, 0.52);
  for (const [x, z, dx, dz] of [[-1.72, 1.08, -0.3, 0.24], [1.72, 1.08, 0.3, 0.24], [-1.5, 1.36, -0.2, 0.32], [1.5, 1.36, 0.2, 0.32]]) log(p.body, [x - dx * 0.5, PT - 0.05, z - dz * 0.5], [x + dx * 0.6, 0.62, z + dz * 0.6], 0.05, 0.04, LOG_PALE, { point: 0.2, tip: C.steel });
  for (const s of [-1, 1]) {
    brazier(p, s * 0.62, 1.7, 0.36, 1.25);
    warBanner(p, s * 1.68, 1.5, 1.7, 0.42, 0.9);
    // A fire burns on the upper deck on either side of the door.
    const [x, y, z] = [s * 0.46, y1 + 0.08, hz + 0.8];
    p.body.push(cyl(0.1, 0.06, 0.1, 7, C.ironDark, { x, y: y + 0.04, z }));
    p.glow.push(ico(0.08, 0, GLOW.flameCore, { x, y: y + 0.12, z, sy: 0.7 }), cone(0.06, 0.2, 5, GLOW.flame, { x, y: y + 0.22, z }));
    p.fx.torches.push([x, y + 0.26, z, 1.1]);
  }
  p.body.push(ico(0.15, 0, C.gold, { x: -1.42, y: PT + 0.06, z: 0.98, sx: 1.1, sy: 0.55 }), ico(0.1, 0, C.goldDark, { x: -1.26, y: PT + 0.04, z: 1.1, sy: 0.55 }), box(0.3, 0.2, 0.22, black(HIDE, 0.35), { x: 1.4, y: PT + 0.1, z: 0.98, ry: -0.4 }), ico(0.1, 0, C.gold, { x: 1.4, y: PT + 0.22, z: 0.98, sy: 0.5 }));
  for (const [x, z] of [[-1.05, 1.86], [1.05, 1.86]]) p.body.push(sphere(0.09, 6, 5, BONE_DARK, { x, y: PT + 0.05, z }), sphere(0.08, 6, 5, BONE, { x: x + 0.12, y: PT + 0.04, z: z - 0.05 }));
  p.fx.fires.push([-0.95, 1.7, 0.1], [0.9, 1.65, -0.5], [0.1, 3.1, hz], [-0.5, 1.5, 0.9], [0.95, 1.5, 0.4], [-0.7, 2.7, -0.5]);
  p.core = { x0: -R, x1: R, z0: hz - R, z1: hz + R, top, round: R };
}

export const MAGIC_BUILDERS = { sanctum: buildLampHouse, keep: buildKeep };
export const MAGIC_ORC_BUILDERS = { sanctum: buildWitchHut, keep: buildStronghold };
export const MAGIC_HEIGHT = { sanctum: 2.5, keep: 4.2 };
export const MAGIC_ORC_HEIGHT = { sanctum: 2.75, keep: 4.0 };
