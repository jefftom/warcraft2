// The late war buildings: Foundry and Smelter, Eagle Loft and Drake Roost.

import { box, cyl, cone, ico, dodeca, sphere, torus, mix } from './geo.js';
import { SWATCH as C } from './palette.js';
import { GLOW, PT, QUOIN, TAU, archAt, bannerAt, coneRoof, doorAt, flagAt, frustum, gableRoof, plinth, stoneWalls, timberWalls, torchAt, windowAt } from './building-kit.js';
import { BONE, BONE_DARK, GLOOM, LOG, LOG_DARK, LOG_PALE, MUD, bend, brazier, earth, hides, horn, log, longTent, place, sheet, skull, tentRoof, warBanner } from './orc-buildings.js';

const BRICK = '#a5583c';
const BRICK_DARK = '#7d3f2c';
const CLAY = '#9a6a48';
const EGG = '#e9e2cc';
const EYE = '#ffc23a';

// ---- foundry --------------------------------------------------------------------------

/** A tall round chimney in brick courses with iron hoops. */
function stack(p, x, z, y0, y1, r0, r1) {
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = y0 + ((y1 - y0) * i) / n;
    const b = y0 + ((y1 - y0) * (i + 1)) / n;
    const ra = r0 + ((r1 - r0) * i) / n;
    const rb = r0 + ((r1 - r0) * (i + 1)) / n;
    p.body.push(cyl(rb, ra, b - a, 10, i % 2 ? BRICK : mix(BRICK, BRICK_DARK, 0.35), { x, y: (a + b) / 2, z }));
    if (i) p.body.push(cyl(ra + 0.02, ra + 0.02, 0.035, 10, C.ironDark, { x, y: a, z }));
  }
  p.body.push(cyl(r1 + 0.09, r1 + 0.02, 0.13, 10, BRICK_DARK, { x, y: y1 + 0.04, z }), cyl(r1 + 0.1, r1 + 0.1, 0.05, 10, C.stoneLight, { x, y: y1 + 0.12, z }));
  p.glow.push(cyl(r1 * 0.72, r1 * 0.72, 0.02, 9, GLOW.forge, { x, y: y1 + 0.152, z }));
  p.fx.chimneys.push([x, y1 + 0.2, z, 1], [x + 0.06, y1 + 0.24, z - 0.03, 1]);
}

function buildFoundry(p) {
  const { tc } = p;
  plinth(p, 2.8, 2.8, { paving: [[-1.35, 1.35, 0.52, 1.35]] });
  const [x0, x1, z0, z1] = [-1.28, 0.5, -1.26, 0.3];
  stoneWalls(p, x0, x1, z0, z1, PT, 1.02, { color: mix(BRICK, C.stone, 0.35), density: 0.6 });
  gableRoof(p, { x: (x0 + x1) / 2, y: 1.0, z: (z0 + z1) / 2, w: x1 - x0 + 0.22, d: z1 - z0 + 0.28, h: 0.72, color: tc.main, end: BRICK, rows: 5 });
  // A raised vent along the ridge lets the heat out.
  p.body.push(box(0.9, 0.2, 0.32, C.woodDark, { x: -0.4, y: 1.74, z: -0.48 }));
  p.glow.push(box(0.8, 0.09, 0.335, '#ff9a3c', { x: -0.4, y: 1.74, z: -0.48 }));
  gableRoof(p, { x: -0.4, y: 1.82, z: -0.48, w: 1.02, d: 0.5, h: 0.2, color: tc.dark, end: C.woodDark, rows: 2, trim: null });
  // The casting hall's mouth, white hot inside.
  p.body.push(archAt('S', -0.42, z1, 0.02, 1.06, 0.8, 0.14, QUOIN, PT), archAt('S', -0.42, z1, 0.06, 0.88, 0.68, 0.1, GLOOM, PT));
  p.glow.push(archAt('S', -0.42, z1, 0.1, 0.76, 0.56, 0.04, GLOW.forge, PT), archAt('S', -0.42, z1, 0.125, 0.44, 0.34, 0.03, GLOW.forgeHot, PT));
  p.fx.forge = [-0.42, PT + 0.36, z1 + 0.18];
  windowAt(p, 'E', x1, 0.66, -0.2, 0.17, 0.22, { arch: true, color: '#ffa044' });
  for (const z of [-0.9, -0.15]) windowAt(p, 'W', x0, 0.66, z, 0.17, 0.22, { arch: true, color: '#ffa044' });
  torchAt(p, 'S', 0.28, 0.62, z1);
  // The great chimney and the blast furnace at its foot.
  p.body.push(cyl(0.5, 0.58, 0.95, 10, mix(BRICK, C.stone, 0.2), { x: 0.92, y: PT + 0.45, z: -0.72 }), cyl(0.53, 0.53, 0.07, 10, C.ironDark, { x: 0.92, y: PT + 0.62, z: -0.72 }), cyl(0.36, 0.5, 0.26, 10, BRICK_DARK, { x: 0.92, y: PT + 1.04, z: -0.72 }));
  p.glow.push(place([box(0.22, 0.2, 0.05, GLOW.forge, {})], { x: 0.92, y: PT + 0.26, z: -0.155 }));
  p.body.push(box(0.34, 0.06, 0.12, C.ironDark, { x: 0.92, y: PT + 0.4, z: -0.13 }));
  stack(p, 0.92, -0.72, PT + 1.1, 2.62, 0.33, 0.24);
  // A channel of molten iron runs out to the ball moulds.
  p.body.push(box(0.24, 0.06, 0.66, C.stoneDark, { x: -0.42, y: PT + 0.03, z: 0.74 }));
  p.glow.push(box(0.11, 0.03, 0.66, GLOW.forge, { x: -0.42, y: PT + 0.055, z: 0.74 }), box(0.05, 0.033, 0.6, GLOW.forgeHot, { x: -0.42, y: PT + 0.057, z: 0.74 }));
  p.body.push(box(0.84, 0.1, 0.24, C.stoneDark, { x: -0.42, y: PT + 0.05, z: 1.14 }));
  for (const x of [-0.7, -0.42, -0.14]) p.glow.push(cyl(0.085, 0.085, 0.02, 9, x < -0.5 ? '#c2481a' : GLOW.forge, { x, y: PT + 0.102, z: 1.14 }));
  // Shot in pyramids, a finished gun, and the swing crane that lifts them.
  for (const [cx, cz] of [[0.32, 1.06], [-1.12, 0.86]]) {
    const r = 0.085;
    for (const [i, j, k] of [[-1, 0, 0], [0, 0, 0], [1, 0, 0], [-0.5, 1, 0], [0.5, 1, 0], [-0.5, 0.4, 1], [0.5, 0.4, 1], [0, 0.6, 2]]) p.metal.push(ico(r, 1, '#3b4046', { x: cx + i * r * 2, y: PT + r + k * r * 1.6, z: cz + j * r * 1.75 - 0.08 }));
  }
  p.metal.push(place([cyl(0.075, 0.11, 0.7, 9, '#474d54', { rx: Math.PI / 2 }), cyl(0.12, 0.12, 0.05, 9, C.iron, { z: -0.2, rx: Math.PI / 2 }), cyl(0.1, 0.1, 0.05, 9, C.iron, { z: 0.33, rx: Math.PI / 2 }), ico(0.06, 0, C.iron, { z: -0.39 })], { x: 0.98, y: PT + 0.2, z: 0.76, ry: 0.5 }));
  for (const dz of [-0.14, 0.16]) p.body.push(box(0.36, 0.1, 0.1, C.wood, { x: 0.98 + dz * 0.5, y: PT + 0.05, z: 0.76 + dz, ry: 0.5 }));
  log(p.body, [0.72, PT, 0.42], [0.72, 1.32, 0.42], 0.055, 0.045, C.wood);
  log(p.body, [0.52, 1.18, 0.34], [1.18, 1.36, 0.86], 0.04, 0.035, C.woodLight);
  p.body.push(cyl(0.008, 0.008, 0.46, 4, C.ironDark, { x: 1.14, y: 1.12, z: 0.83 }), torus(0.04, 0.014, 4, 8, C.iron, { x: 1.14, y: 0.88, z: 0.83 }));
  bannerAt(p, 'S', 0.08, 0.98, z1, 0.24, 0.46, tc);
  p.body.push(cyl(0.016, 0.02, 0.5, 5, C.woodDark, { x: -1.2, y: 1.9, z: -0.48 }));
  flagAt(p, -1.2, 2.16, -0.48, 0.42, 0.24, tc.main, { stripe: tc.light });
  p.fx.fires.push([-0.7, 1.45, -0.3], [0.0, 1.4, -0.4], [0.92, 1.3, -0.5]);
  p.core = { x0, x1, z0, z1, top: 1.0 };
}

function buildSmelter(p) {
  const { tc } = p;
  earth(p, 3, { color: mix(MUD, '#3f3833', 0.6) });
  const dome = (x, z, r, h, seed) => {
    const n = 10;
    const prof = [[1.05, -0.05], [1.0, 0.3], [0.9, 0.62], [0.66, 0.86], [0.4, 1.0], [0.36, 1.1]];
    const rings = prof.map(([k, f], i) =>
      Array.from({ length: n + 1 }, (_, j) => {
        const a = (((j % n) + (i % 2) * 0.5) / n) * TAU;
        const rr = r * k * (0.95 + 0.08 * Math.sin((j % n) * 2.3 + i + seed));
        return [x + Math.sin(a) * rr, PT + h * f, z + Math.cos(a) * rr];
      }),
    );
    p.body.push(sheet(rings, (i, j) => mix(CLAY, i % 2 ? '#5d3f2d' : '#c0906a', ((j * 3 + i) % 4) * 0.12)));
    for (const f of [0.33, 0.66]) p.body.push(cyl(r * (1.16 - f * 0.42), r * (1.2 - f * 0.4), 0.06, 10, C.ironDark, { x, y: PT + h * f, z }));
  };
  // Two clay furnaces: a giant and its little brother, joined by a pipe.
  dome(0.42, -0.42, 0.82, 1.42, 1);
  dome(-0.86, -0.58, 0.5, 0.9, 4);
  // The big one's chimney is a ring of horns around a hot throat.
  p.body.push(cyl(0.3, 0.36, 0.62, 9, CLAY, { x: 0.42, y: PT + 1.72, z: -0.42 }), cyl(0.34, 0.34, 0.08, 9, C.ironDark, { x: 0.42, y: PT + 1.96, z: -0.42 }));
  p.glow.push(cyl(0.24, 0.24, 0.03, 9, GLOW.forge, { x: 0.42, y: PT + 2.03, z: -0.42 }), cyl(0.13, 0.13, 0.034, 8, GLOW.forgeHot, { x: 0.42, y: PT + 2.035, z: -0.42 }));
  p.fx.chimneys.push([0.42, PT + 2.15, -0.42, 1], [0.36, PT + 2.2, -0.42, 1]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.5;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    horn(p.body, bend([0.42 + s * 0.3, PT + 1.55, -0.42 + c * 0.3], [0.42 + s * 0.62, PT + 1.95, -0.42 + c * 0.62], [0.42 + s * 0.34, PT + 2.42, -0.42 + c * 0.34], 5), 0.065, 0.012, { segs: 5 });
  }
  p.body.push(cyl(0.15, 0.18, 0.5, 8, C.ironDark, { x: -0.86, y: PT + 1.18, z: -0.58 }));
  p.glow.push(cyl(0.11, 0.11, 0.02, 8, GLOW.forge, { x: -0.86, y: PT + 1.44, z: -0.58 }));
  p.fx.chimneys.push([-0.86, PT + 1.55, -0.58, 1]);
  // Fire mouths.
  const mouth = (x, z, w, h) => {
    p.body.push(archAt('S', x, z, 0.0, w * 1.45, h * 1.3, 0.24, '#4c443e', PT - 0.02));
    p.glow.push(archAt('S', x, z, 0.12, w, h, 0.03, GLOW.forge, PT + 0.02), archAt('S', x, z, 0.14, w * 0.55, h * 0.6, 0.03, GLOW.forgeHot, PT + 0.02));
    for (const s of [-1, 1]) p.body.push(cone(0.05, 0.2, 5, BONE, { x: x + s * w * 0.3, y: PT + h * 0.92, z: z + 0.16, rx: Math.PI }));
  };
  mouth(0.42, 0.34, 0.5, 0.52);
  mouth(-0.86, -0.12, 0.34, 0.36);
  p.fx.forge = [0.42, PT + 0.34, 0.54];
  for (const s of [-1, 1]) p.glow.push(place([box(0.16, 0.06, 0.05, GLOW.forgeHot, { rz: s * 0.5 })], { x: 0.42 + s * 0.24, y: PT + 0.98, z: 0.2, rx: -0.55 }));
  // Slag runs into a basin; iron pigs stacked beside it.
  p.body.push(cyl(0.42, 0.48, 0.14, 10, '#4c443e', { x: 0.36, y: PT + 0.04, z: 0.98, sz: 0.72 }));
  p.glow.push(cyl(0.34, 0.34, 0.02, 10, GLOW.forge, { x: 0.36, y: PT + 0.115, z: 0.98, sz: 0.7 }), cyl(0.17, 0.17, 0.022, 9, GLOW.forgeHot, { x: 0.38, y: PT + 0.117, z: 0.96, sz: 0.7 }), box(0.12, 0.03, 0.34, GLOW.forge, { x: 0.4, y: PT + 0.09, z: 0.66 }));
  for (let i = 0; i < 6; i++) p.metal.push(frustum(0.3, 0.12, 0.24, 0.08, 0.08, i % 2 ? C.iron : C.ironDark, { x: 1.08, y: PT + Math.floor(i / 3) * 0.085, z: 0.62 + (i % 3) * 0.16 + (i > 2 ? 0.07 : 0), ry: 0.12 }));
  // Ore in a cart, hides over the bellows, a wheel ready for the lobbers.
  longTent(p, { x: -0.86, z: 0.6, y: PT + 0.42, w: 0.95, d: 0.92, h: 0.48, lift: 0.16, n: 4, rows: 3, color: hides(tc, [1]), poles: 0.26 });
  for (const x of [-1.26, -0.46]) for (const z of [0.22, 0.98]) log(p.body, [x, PT - 0.05, z], [x, PT + 0.46, z], 0.042, 0.038, LOG_PALE);
  p.body.push(box(0.56, 0.16, 0.36, LOG_DARK, { x: -0.86, y: PT + 0.12, z: 0.62 }));
  for (let i = 0; i < 7; i++) p.body.push(dodeca(0.085, i % 2 ? '#7a5a4a' : '#5c4a44', { x: -1.02 + (i % 4) * 0.11, y: PT + 0.22 + (i > 3 ? 0.06 : 0), z: 0.56 + (i % 2) * 0.13 }));
  p.body.push(cyl(0.24, 0.24, 0.07, 11, LOG_DARK, { x: 1.2, y: PT + 0.23, z: 0.2, rz: Math.PI / 2, ry: 0.4 }), cyl(0.07, 0.07, 0.1, 7, C.iron, { x: 1.2, y: PT + 0.23, z: 0.2, rz: Math.PI / 2, ry: 0.4 }));
  skull(p, 0.42, PT + 1.24, 0.3, 0.36, { rx: -0.45 });
  brazier(p, -0.18, 1.16, 0.22, 0.75);
  warBanner(p, -0.18, 0.1, 1.5, 0.36, 0.66);
  p.fx.fires.push([0.42, 1.3, 0.1], [-0.86, 1.0, 0.0], [-0.8, 0.9, 0.6]);
  p.core = { x0: -1.3, x1: 1.2, z0: -1.2, z1: 0.36, top: 1.0 };
}

// ---- perches ---------------------------------------------------------------------------------

/** A ragged nest of sticks holding a clutch of eggs. */
function nest(p, x, y, z, r, eggs, o = {}) {
  const twigs = o.twigs || [C.wood, C.woodDark, C.thatchDark, C.woodLight];
  p.body.push(cyl(r * 0.8, r * 0.6, 0.08, 10, o.lining || C.thatchDark, { x, y: y + 0.03, z }));
  const n = 30;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + p.rnd() * 0.2;
    const lay = i % 3;
    const rr = r * (0.84 + lay * 0.07);
    const len = r * (0.7 + p.rnd() * 0.4);
    p.body.push(box(0.04, 0.04, len, twigs[i % 4], { x: x + Math.sin(a) * rr, y: y + 0.05 + lay * 0.055 + p.rnd() * 0.03, z: z + Math.cos(a) * rr, ry: a + Math.PI / 2 + (p.rnd() - 0.5) * 0.7, rx: (p.rnd() - 0.5) * 0.5 }));
  }
  eggs.forEach(([ex, ez, s, c]) => p.body.push(sphere(s, 8, 6, c, { x: x + ex, y: y + 0.07 + s * 0.8, z: z + ez, sy: 1.25, rz: ex * 0.6 })));
}

function buildLoft(p) {
  const { tc } = p;
  plinth(p, 2.7, 2.7, { paving: [[-1.3, 1.3, 0.8, 1.3]] });
  // A stone foot, a tall timber shaft and a wide flight deck on top.
  stoneWalls(p, -0.72, 0.72, -0.86, 0.42, PT, 0.92);
  timberWalls(p, -0.6, 0.6, -0.74, 0.3, 0.92, 1.92, { mid: 1.42 });
  doorAt(p, 'S', 0, 0.42, 0.34, 0.54);
  torchAt(p, 'S', -0.42, 0.62, 0.42);
  torchAt(p, 'S', 0.42, 0.62, 0.42);
  windowAt(p, 'S', -0.3, 1.66, 0.3, 0.16, 0.2);
  windowAt(p, 'S', 0.3, 1.66, 0.3, 0.16, 0.2);
  for (const s of [-1, 1]) windowAt(p, s < 0 ? 'W' : 'E', s * 0.6, 1.2, -0.22, 0.16, 0.2);
  const y = 1.96;
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) log(p.body, [sx * 0.58, 1.3, sz * 0.5 - 0.22], [sx * 0.94, y - 0.04, sz * 0.86 - 0.18], 0.045, 0.045, C.woodDark, { segs: 5 });
  p.body.push(cyl(1.14, 1.08, 0.1, 12, C.wood, { y, z: -0.16 }), cyl(1.1, 1.1, 0.03, 12, C.woodLight, { y: y + 0.06, z: -0.16 }));
  for (let i = -5; i <= 5; i++) p.body.push(box(0.018, 0.012, 2 * Math.sqrt(1.1 * 1.1 - (i * 0.2) ** 2) - 0.06, C.woodDark, { x: i * 0.2, y: y + 0.08, z: -0.16 }));
  // Landing board painted in the team's colours.
  p.body.push(box(0.66, 0.05, 0.56, C.wood, { y: y + 0.03, z: 1.06 }), box(0.62, 0.012, 0.5, tc.main, { y: y + 0.062, z: 1.06 }), box(0.1, 0.014, 0.5, tc.light, { y: y + 0.064, z: 1.06 }));
  nest(p, -0.3, y + 0.07, 0.06, 0.52, [[-0.12, 0.05, 0.12, EGG], [0.13, 0.08, 0.115, '#dcd3b8'], [0.02, -0.14, 0.12, '#f3eedd']]);
  // The keeper's turret under a pointed roof.
  p.body.push(cyl(0.36, 0.38, 0.52, 10, C.plaster, { x: 0.5, y: y + 0.32, z: -0.56 }), cyl(0.385, 0.385, 0.05, 10, C.woodDark, { x: 0.5, y: y + 0.32, z: -0.56 }));
  for (const a of [-0.3, 0.6]) p.glow.push(place([box(0.12, 0.18, 0.04, GLOW.win, {})], { x: 0.5 + Math.sin(a) * 0.37, y: y + 0.42, z: -0.56 + Math.cos(a) * 0.37, ry: a }));
  coneRoof(p, { x: 0.5, y: y + 0.56, z: -0.56, r: 0.52, h: 0.78, color: tc.main, rows: 4 });
  p.body.push(ico(0.045, 0, C.gold, { x: 0.5, y: y + 1.36, z: -0.56 }), cyl(0.016, 0.02, 0.4, 5, C.woodDark, { x: 0.5, y: y + 1.5, z: -0.56 }));
  flagAt(p, 0.5, y + 1.7, -0.56, 0.46, 0.25, tc.main, { stripe: tc.light });
  // A gilded wing on the turret side, and rails with roosting bars.
  for (const s of [-1, 1]) {
    log(p.body, [s * 1.04, y, -0.7], [s * 1.04, y + 0.36, -0.7], 0.026, 0.026, C.woodDark, { segs: 5 });
    log(p.body, [s * 1.0, y, 0.3], [s * 1.0, y + 0.36, 0.3], 0.026, 0.026, C.woodDark, { segs: 5 });
    log(p.body, [s * 1.05, y + 0.34, -0.78], [s * 1.0, y + 0.34, 0.38], 0.024, 0.024, C.woodLight, { segs: 5 });
  }
  bannerAt(p, 'S', 0, 1.88, 0.3, 0.26, 0.6, tc);
  bannerAt(p, 'E', 0.6, 1.88, -0.55, 0.24, 0.5, tc);
  bannerAt(p, 'W', -0.6, 1.88, -0.55, 0.24, 0.5, tc);
  // Feed baskets, a target and shed feathers at the foot.
  for (const [x, z] of [[-1.02, 0.86], [-0.78, 1.04]]) p.body.push(cyl(0.13, 0.1, 0.16, 8, C.thatchDark, { x, y: PT + 0.08, z }), cyl(0.11, 0.11, 0.02, 8, '#c8d3d8', { x, y: PT + 0.165, z }));
  p.body.push(cyl(0.2, 0.2, 0.05, 12, C.plaster, { x: 1.02, y: PT + 0.42, z: 0.8, rx: Math.PI / 2 - 0.2 }), cyl(0.13, 0.13, 0.055, 12, tc.main, { x: 1.02, y: PT + 0.42, z: 0.8, rx: Math.PI / 2 - 0.2 }), cyl(0.05, 0.05, 0.06, 8, tc.light, { x: 1.02, y: PT + 0.42, z: 0.8, rx: Math.PI / 2 - 0.2 }));
  for (const s of [-1, 1]) log(p.body, [1.02 + s * 0.14, PT, 0.84], [1.02, PT + 0.6, 0.76], 0.02, 0.02, C.woodDark, { segs: 4 });
  p.fx.fires.push([-0.2, 2.2, 0.0], [0.5, 2.7, -0.4], [0.2, 1.5, 0.3]);
  p.core = { x0: -0.72, x1: 0.72, z0: -0.86, z1: 0.42, top: 1.9 };
}

function buildDrakeRoost(p) {
  const { tc } = p;
  earth(p, 3, { color: mix(MUD, '#5a5248', 0.5) });
  // A crag, hollow in front.
  const n = 14;
  const prof = [[1.24, -0.1], [1.2, 0.35], [1.08, 0.8], [0.92, 1.2], [0.72, 1.62], [0.5, 1.92], [0, 1.95]];
  const colors = ['#7d7568', '#686156', '#8c8374', '#5a544b'];
  const rings = prof.map(([r, y], i) =>
    Array.from({ length: n + 1 }, (_, j) => {
      const q = j % n;
      const a = ((q + (i % 2) * 0.5) / n) * TAU;
      const k = r * (0.9 + 0.16 * Math.sin(q * 2.7 + i * 1.3) * (i < 6 ? 1 : 0) + 0.06 * Math.sin(q * 5 + i));
      return [Math.sin(a) * k, PT + y, -0.34 + Math.cos(a) * k * 0.86];
    }),
  );
  p.body.push(sheet(rings, (i, j) => (i === 5 ? '#9a917f' : colors[(i * 5 + j * 3) % 4])));
  for (const [x, z, r, h] of [[-1.02, -0.86, 0.3, 1.25], [1.0, -0.94, 0.34, 1.6], [0.62, -1.08, 0.3, 2.05]]) p.body.push(frustum(r * 1.7, r * 1.6, r * 0.5, r * 0.4, h, colors[(r * 100) % 4 | 0], { x, y: PT - 0.05, z, ry: r * 9 }));
  // The cave: dark, with something warm breathing at the back.
  const mz = 0.62;
  p.body.push(archAt('S', -0.1, mz, 0, 1.02, 0.86, 0.3, '#544d44', PT - 0.02), archAt('S', -0.1, mz, 0.14, 0.82, 0.7, 0.06, GLOOM, PT - 0.02));
  p.glow.push(archAt('S', -0.06, mz, 0.175, 0.44, 0.34, 0.02, '#8a2f10', PT), archAt('S', -0.04, mz, 0.187, 0.24, 0.18, 0.02, GLOW.forge, PT));
  for (const s of [-1, 1]) p.glow.push(place([box(0.1, 0.04, 0.02, EYE, { rz: -s * 0.35 })], { x: -0.1 + s * 0.13, y: PT + 0.5, z: mz + 0.18 }));
  for (const x of [-0.36, -0.14, 0.1, 0.3]) p.body.push(cone(0.06, 0.22 + Math.abs(x) * 0.2, 5, BONE_DARK, { x: x - 0.06, y: PT + 0.7 - Math.abs(x) * 0.4, z: mz + 0.18, rx: Math.PI }));
  p.fx.forge = [-0.06, PT + 0.24, mz + 0.24];
  // Great ribs curve up over the crag like a cage.
  for (const [z, h, w] of [[-0.95, 2.75, 1.06], [-0.42, 2.95, 1.22], [0.1, 2.6, 1.2]]) {
    for (const s of [-1, 1]) horn(p.body, bend([s * w, PT - 0.1, z], [s * (w + 0.42), 1.9, z - 0.04], [s * 0.26, h, z + 0.08], 8), 0.1, 0.02, { segs: 6 });
  }
  // The nest on the summit with its mottled eggs.
  nest(p, 0, PT + 1.92, -0.36, 0.52, [[-0.16, 0.08, 0.135, '#8fb56a'], [0.15, 0.1, 0.13, tc.light], [0.0, -0.14, 0.14, '#c9a65a']], { twigs: [LOG, BONE_DARK, LOG_DARK, BONE], lining: '#5d4630' });
  // Hides stretched for shade, chains, and the leavings of dinner.
  tentRoof(p, { x: 0.94, z: 0.66, y: PT + 0.5, r: 0.5, top: 0.05, h: 0.5, n: 7, rows: 3, color: hides(tc, [2]) });
  for (const [x, z] of [[0.62, 0.92], [1.24, 0.92], [1.26, 0.4]]) log(p.body, [x, PT - 0.05, z], [x, PT + 0.55, z], 0.036, 0.032, LOG_PALE);
  p.body.push(cyl(0.2, 0.22, 0.1, 9, LOG_DARK, { x: 0.94, y: PT + 0.05, z: 0.68 }), dodeca(0.12, '#a5483c', { x: 0.92, y: PT + 0.14, z: 0.68 }));
  for (let i = 0; i < 7; i++) {
    const [x, z, a] = [[-0.9, 1.1, 0.4], [-0.62, 1.24, 1.9], [0.3, 1.2, 0.9], [-1.18, 0.78, 2.4], [0.02, 1.28, 2.8], [-0.36, 1.1, 0.1], [0.5, 1.3, 1.4]][i];
    p.body.push(place([cyl(0.022, 0.022, 0.24, 5, BONE, { rz: Math.PI / 2 }), ico(0.036, 0, BONE, { x: 0.12 }), ico(0.036, 0, BONE, { x: -0.12 })], { x, y: PT + 0.04, z, ry: a }));
  }
  skull(p, -0.98, PT + 0.2, 0.86, 0.36, { ry: -0.35 });
  warBanner(p, -1.2, 0.3, 1.6, 0.4, 0.74);
  brazier(p, 0.5, 1.02, 0.2, 0.8);
  p.fx.fires.push([0, 2.2, -0.2], [0.94, 1.0, 0.7], [-0.6, 1.2, 0.3]);
  p.core = { x0: -1.0, x1: 1.0, z0: -1.12, z1: 0.52, top: 1.6 };
}

export const WAR_BUILDERS = { foundry: buildFoundry, roost: buildLoft };
export const WAR_ORC_BUILDERS = { foundry: buildSmelter, roost: buildDrakeRoost };
export const WAR_HEIGHT = { foundry: 2.75, roost: 3.6 };
export const WAR_ORC_HEIGHT = { foundry: 2.55, roost: 2.9 };
