// The Grumblins' town: everything here was something else once, mostly in a kitchen.
// Each design is an ordered list of pieces, foundation first and roof last; see
// toy-kit.js for the pieces and architecture.js for how a design is found.
// What stands at the water, makes machines or keeps dragons is in orc-yard.js.

import { BRICK, CRAYONS, PITCH, PLATE, T, TURN, Toy, ball, bend, biscuit, blob, bush, box, brick, can, disc, egg, eye, eyes, fork, hash, hoop, knob, knobs, merge, mix, pencil, pick, pillow, pipe, put, rod, slab, snack, spike, spoon, spring, turned, word } from './toy-kit.js';
import { yards } from './silly-orc-yard.js';

const { sin, cos, PI } = Math;
const WOOD = mix(T.bark, T.barkLight, T.barkDark, T.caramel);

/** Ground plates in the browns of the Grumblins, with a path of `path` studs up to the front. */
export function yard(s, { a = T.barkLight, b = T.caramel, path = null, bare = () => false } = {}) {
  s.plates(0, 0, s.N, s.N, (x, z) => (path && path(x, z) ? T.sand : hash(x * 7 + z * 3 + s.N) < 0.4 ? b : a), 0, 5, (x, z) => !bare(x, z));
  return PLATE;
}
/** A fence of toothpicks from (x0, z0) to (x1, z1), held by a string. */
export function fence(s, x0, z0, x1, z1, y, h = 0.42, step = 0.17) {
  const l = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.max(1, Math.round(l / step));
  const a = Math.atan2(z1 - z0, x1 - x0);
  for (let i = 0; i <= n; i += 3) {
    const some = [];
    for (let j = i; j < Math.min(i + 3, n + 1); j++) some.push(pick(h * (0.84 + hash(j * 7 + x0 * 13 + z0 * 5) * 0.34), { x: x0 + ((x1 - x0) * j) / n, y, z: z0 + ((z1 - z0) * j) / n, rz: (hash(j * 3 + x0) - 0.5) * 0.16 }, 0.042, j % 3 ? T.pick : T.biscuit));
    s.add(some);
  }
  s.add(slab(l + 0.06, 0.045, 0.035, T.barkDark, { x: (x0 + x1) / 2, y: y + h * 0.42, z: (z0 + z1) / 2, ry: -a }));
}
/** A gable roof like Site.gable, in the team's color with paler stripes. */
const stripes = (tc) => (k) => (k % 2 ? tc.main : tc.dark);

/**
 * A pot upside down with its rim at y, R wide at the rim: the Grumblins' favourite hat.
 * Pieces from the rim up. `grip` is the angle its long handle points to.
 */
export function pothat(R, H, color, { grip = null, rim = T.steel, band = null, long = 0.9 } = {}) {
  const geos = [hoop(R * 1.0, R * 0.045, rim, { y: R * 0.03 }, 30, 7)];
  const wall = [[R * 0.985, 0], [R * 0.95, H * 0.36], [R * 0.93, H * 0.7], [R * 0.9, H * 0.84], [R * 0.82, H * 0.95], [R * 0.7, H]];
  geos.push(turned(wall.slice(0, 2), color, {}, 30, { sharp: 0 }), turned(wall.slice(1, 3), color, {}, 30, { sharp: 0 }), turned(wall.slice(2), color, {}, 30, { sharp: 0 }), turned([[R * 0.7, H], [0, H * 1.005]], color, {}, 30));
  if (band) geos.push(turned([[R * 0.972, H * 0.2], [R * 0.955, H * 0.36]], band, {}, 30));
  if (grip !== null) geos.push(put([slab(0.16, 0.09, 0.12, rim, { z: R * 0.98, y: H * 0.45 }, 0.02), slab(0.15, 0.075, long, T.black, { z: R * 0.98 + long / 2, y: H * 0.45 + long * 0.06, rx: -0.12 }, 0.03), hoop(0.05, 0.018, rim, { z: R * 0.98 + long * 0.98, y: H * 0.45 + long * 0.12 }, 10, 5)], { ry: grip }));
  return geos;
}

// ---- the Pot Palace -------------------------------------------------------------------------

/** A goblin's head as big as a house, with a pot on it like everybody's. */
function head(s, tc, cx, cz, r, y, courses, crownly) {
  const skin = mix(T.goblin, T.goblinLight, T.goblinDark);
  const mouth = (a, c) => Math.abs(a) < 0.36 && c < 3;
  s.add(disc(r - 0.02, 0.03, T.barkDark, { x: cx, y, z: cz }, 26));
  const top = s.round(cx, cz, r, y, courses, 13, skin, { hole: mouth, studs: false });
  const front = cz + r;
  // The mouth is the gate, and the tongue is the mat.
  s.add(box(0.94, 0.7, 0.06, '#2a1416', { x: cx, y, z: front - 0.26 }));
  const lip = (k) => pipe([[k * 0.5, 0, 0], [k * 0.52, 0.34, 0.02], [k * 0.36, 0.62, 0.07], [0, 0.7, 0.1]], 0.1, 0.1, T.goblinDark, { segs: 10, steps: 9 });
  s.each(...[-1, 1].map((k) => put(lip(k), { x: cx, y, z: front - 0.06 })));
  s.each(...[-1, 1].map((k) => put(turned([[0.11, 0], [0.11, 0.12], [0.07, 0.28], [0, 0.37]], T.bone, {}, 9, { sharp: 0.2 }), { x: cx + k * 0.33, y, z: front + 0.04, rz: k * 0.08 })));
  s.each(...[-0.17, 0.05].map((x) => box(0.17, 0.14, 0.08, T.bone, { x: cx + x, y: y + 0.52, z: front + 0.02 }, 0.03)));
  // Nose, ears, eyes.
  s.add(ball(0.2, T.goblinLight, { x: cx, y: y + 0.82, z: front + 0.12, sz: 1.2, sy: 0.85 }, 14), ...[-1, 1].map((k) => ball(0.032, T.goblinDark, { x: cx + k * 0.075, y: y + 0.77, z: front + 0.32 }, 6)));
  for (const k of [-1, 1]) {
    const ear = (R, L, color) => turned([[R, 0], [R * 1.12, L * 0.25], [R * 0.75, L * 0.65], [0, L]], color, { sz: 0.5 }, 12, { sharp: 0 });
    s.add(put([ear(0.32, 0.96, T.goblin), ear(0.22, 0.76, '#ef9f8e').translate(0, 0.06, 0.1)], { x: cx + k * (r - 0.14), y: y + 0.62, z: cz + r * 0.3, rz: -k * 1.15, rx: -0.55, order: 'ZYX' }));
    const a = k * 0.37;
    const [white, black] = eye(k < 0 ? 0.31 : 0.26, { look: [-k * 0.1, 0.02] });
    const at = [cx + sin(a) * (r + 0.02), y + 1.08, cz + cos(a) * (r + 0.02)];
    s.add(put(white, { x: at[0], y: at[1], z: at[2], ry: a * 0.7, rx: -0.42, order: 'YXZ' }));
    s.move(k < 0 ? 'lookA' : 'lookB', at, put(black, { ry: a * 0.7, rx: -0.42, order: 'YXZ' }));
  }
  s.each(put(pillow(0.42, 0.09, 0.14, 0.04, T.barkDark), { x: cx - 0.46, y: y + 1.42, z: front + 0.02, rz: -0.28, ry: -0.3 }), put(pillow(0.34, 0.09, 0.14, 0.04, T.barkDark), { x: cx + 0.45, y: y + 1.36, z: front + 0.02, rz: 0.1, ry: 0.3 }));
  return top;
}

function townhall(tc, keep = false) {
  const s = new Toy(4);
  const y = yard(s, { path: (x, z) => z === 15 && (x === 5 || x === 10), bare: (x, z) => (x === 5 || x === 10) && (z === 5 || z === 10) });
  const cz = -0.32;
  const R = 1.3;
  let foot = y;
  if (keep) {
    // A fort of its own under the head, ringed with toothpicks that point at everybody.
    s.round(0, cz, 1.56, y, 3, 16, WOOD, { hole: (a, c) => Math.abs(a) < 0.3 });
    foot = y + 3 * BRICK;
    s.add(disc(1.6, PLATE, T.caramel, { y: foot, z: cz }, 30));
    for (let i = 1; i < 22; i++) { const a = (i / 22) * TURN; if (Math.abs(sin(a / 2)) > 0.2) s.add(put(pick(0.5, {}, 0.05, i % 2 ? T.pick : T.biscuit), { y: foot - 0.12, z: 1.5, rx: 1.02 }).rotateY(a).translate(0, 0, cz)); }
    foot += PLATE;
    for (let i = 0; i < 4; i++) s.block(7, 14.6 + i * 0.9, 6, 1, (4 - i) * 2.4, i % 2 ? T.caramel : T.barkLight, y, false);
  }
  const top = head(s, tc, 0, cz, R, foot, 6);
  // The tongue rolls down to the path.
  const lick = keep ? [[0, foot + 0.05, cz + R - 0.2], [0, foot + 0.07, cz + R + 0.16], [0, foot - 0.34, cz + R + 0.55], [0, y + 0.12, cz + R + 0.92]] : [[0, y + 0.05, cz + R - 0.2], [0, y + 0.09, cz + R + 0.1], [0, y + 0.04, cz + R + 0.5], [0, y + 0.04, cz + R + 0.8]];
  s.add(put(pipe(lick.map(([x, h, z]) => [x, h / 0.16, z]), 0.24, 0.27, T.pinkDark, { segs: 12, steps: 9, round: true }).scale(1, 0.16, 1)), slab(0.03, 0.03, 0.5, '#c9527f', { y: y + 0.095, z: cz + R + 0.5 + (keep ? 0.3 : 0) }, 0.01));
  // A tin chimney behind the ear.
  s.each(can(0.24, 0.7, { x: -1.5, y, z: -1.5 }), can(0.22, 0.7, { x: -1.5, y: y + 0.7, z: -1.5 }), can(0.2, keep ? 1.2 : 0.65, { x: -1.47, y: y + 1.4, z: -1.5, rz: -0.05 }, { lid: false }));
  s.puffs(-1.44, y + (keep ? 2.7 : 2.2), -1.5);
  // The hat.
  const lean = { x: 0.03, y: top - 0.04, z: cz - 0.1, rz: 0.05, rx: -0.12 };
  for (const g of pothat(R + 0.06, 0.92, tc.main, { grip: 2.2, band: tc.light, long: keep ? 1.0 : 0.95 })) s.add(put(g, lean));
  const plate = top - 0.04 + 0.93;
  if (!keep) {
    // Somebody is making breakfast on it: the sun is hot enough.
    s.add(put(egg(0.52, {}, 2), { ...lean, y: plate + 0.005, x: -0.14, z: cz + 0.02 }));
    s.add(put([rod(0.075, 0.5, '#b5532c', { rz: PI / 2, y: 0.07 }, 10), ball(0.075, '#b5532c', { x: 0.25, y: 0.07 }, 10), ball(0.075, '#b5532c', { x: -0.25, y: 0.07 }, 10)], { ...lean, x: 0.36, y: plate - 0.02, z: cz - 0.55, ry: 0.5 }));
    s.pennant(-0.1, cz - 0.86, plate - 0.12, 0.9, tc, 1.3, fork(0.95));
  } else crowned(s, tc, cz - 0.16, plate - 0.03);
  // Toothpicks round the yard, party snacks for gateposts.
  fence(s, -1.9, -1.0, -1.9, 1.25, y, 0.5);
  fence(s, 1.9, -1.75, 1.9, 1.25, y, 0.5);
  fence(s, -1.0, -1.9, 1.75, -1.9, y, 0.5);
  for (const k of keep ? [] : [-1, 1]) {
    s.add(snack(1.0, k < 0 ? 'olive' : 'cherry', { x: k * 1.72, y, z: 1.72, k: 1.35 }));
    s.add(disc(0.2, 0.12, T.barkDark, { x: k * 1.72, y, z: 1.72 }, 12));
    s.add(snack(0.7, k < 0 ? 'cheese' : 'pickle', { x: k * 1.36, y, z: 1.82, k: 1.15, rz: -k * 0.12 }));
  }
  s.add(knobs(0.3, T.caramel, y, -1.4, 0.9), biscuit(0.4, { x: 1.25, y: y + 0.06, z: 1.25, rx: -PI / 2, rz: 0.6 }));
  s.fires([-0.8, 1.8, 0.7], [0.9, 1.7, 0.5], [0.1, 2.5, 0.1], [-0.5, 2.4, -0.9], [1.1, 1.2, 0.5], [0, 1.1, 1.1]);
  return s.done(keep ? 4.2 : 3.2);
}

/** The keep's hat has a crown, horns and room for the whole breakfast; four tins stand guard. */
function crowned(s, tc, cz, plate) {
  for (const k of [-1, 1]) s.add(put(turned([[0.24, 0], [0.25, 0.08]], T.steel, {}, 14), { x: k * 1.32, y: plate - 0.48, z: cz + 0.15, rz: -k * 1.35 }), pipe([[k * 1.3, plate - 0.48, cz + 0.15], [k * 1.66, plate - 0.4, cz + 0.17], [k * 1.86, plate - 0.02, cz + 0.2], [k * 1.8, plate + 0.42, cz + 0.22]], 0.2, 0.02, T.bone, { segs: 10, steps: 8 }));
  const gold = '#f7c22e';
  s.add(turned([[0.92, -0.02], [0.95, 0.2], [0.9, 0.2], [0.88, 0.0]], gold, { y: plate, z: cz }, 30));
  for (let i = 0; i < 10; i++) s.add(put([spike(0.17, 0.36, gold, { sz: 0.3 }, 8), ball(0.055, i % 2 ? T.berry : T.sky, { y: 0.37 }, 8)], { y: plate + 0.18, z: 0.925, rx: 0.1 }).rotateY(((i + 0.5) / 10) * TURN).translate(0, 0, cz));
  s.add(egg(0.4, { x: -0.3, y: plate + 0.02, z: cz + 0.28 }, 2));
  s.add(egg(0.36, { x: 0.36, y: plate + 0.02, z: cz + 0.3 }, 5));
  for (const [z, x, a] of [[-0.18, -0.2, 0.15], [-0.38, -0.12, 0.05]]) s.add(put([rod(0.075, 0.52, '#b5532c', { rz: PI / 2 }, 10), ball(0.075, '#b5532c', { x: 0.26 }, 10), ball(0.075, '#b5532c', { x: -0.26 }, 10)], { x, y: plate + 0.09, z: cz + z, ry: a }));
  s.pennant(0.48, cz - 0.42, plate, 1.15, tc, 1.7, fork(1.2));
  const y = PLATE;
  for (const [x, z, n] of [[-1.62, 1.45, 1], [1.62, 1.45, 1], [1.62, -1.62, 2]]) {
    for (let i = 0; i < n; i++) s.add(can(0.33, 0.95, { x, y: y + i * 0.95, z }, { label: i % 2 ? T.orange : T.lime }));
    const hat = pothat(0.4, 0.36, tc.main, { grip: x < 0 ? -0.6 : 0.6, long: 0.4 });
    s.add(put(hat, { x, y: y + n * 0.95 - 0.03, z, rz: x < 0 ? 0.08 : -0.08 }));
    if (z > 0) s.add(put(eyes(0.095, 0.22), { x, y: y + 0.52, z: z + 0.33 }));
  }
}

// ---- the Mud Kitchen --------------------------------------------------------------------------

function farm(tc) {
  const s = new Toy(2);
  s.plates(0, 0, 10, 5, T.barkLight, 0, 5, (x) => x === 0);
  s.plates(0, 5, 10, 5, T.mudLight);
  const y = PLATE;
  s.add(blob(0.62, T.mud, { x: -0.36, y: y + 0.035, z: 0.42, sx: 1 }, 3, 0.07));
  s.add(blob(0.3, T.mud, { x: 0.55, y: y + 0.035, z: 0.66 }, 1, 0.08));
  // The kitchen: three walls, a counter, a roof like an awning.
  const wall = mix(T.bark, T.barkLight, T.caramel);
  s.walls(4, 0, 9, 4, 3, y, wall, (x, z, c) => z === 4 && x > 4 && x < 9 && c > 0);
  s.add(box(0.8, 0.5, 0.05, '#3a2114', { x: 0.4, y: y + BRICK, z: -0.32 }));
  s.add(box(1.24, 0.06, 0.34, T.plank, { x: 0.4, y: y + BRICK + 0.01, z: 0.02 }, 0.02));
  // Mud pies, with a cherry on the best one.
  for (const [i, x] of [0.02, 0.4, 0.78].entries()) s.add(put([turned([[0.075, 0], [0.12, 0.09], [0.1, 0.09]], T.steel, {}, 12), ball(0.1, i === 1 ? T.mudLight : T.mud, { y: 0.08, sy: 0.7 }, 11, true), i === 1 && ball(0.034, T.berry, { y: 0.16 }, 8)], { x, y: y + BRICK + 0.07, z: 0.03 }));
  // The roof goes down in scallops at the front.
  const eaves = y + 3 * BRICK;
  s.gable(3, -0.5, 10, 5, eaves, stripes(tc), tc.main, wall(1, 1));
  for (let i = 0; i < 8; i++) s.add(turned([[0.095, 0], [0.095, 0.02]], i % 2 ? tc.light : tc.main, { x: s.at(3 + i), y: eaves + 0.02, z: 0.2, rx: PI / 2 }, 10, { from: -PI / 2, arc: PI }), put(disc(0.097, 0.03, i % 2 ? tc.light : tc.main, {}, 12), { x: s.at(3 + i), y: eaves + 0.03, z: 0.185, rx: PI / 2 }));
  // A tin stove with a pot of the finest puddle.
  s.each(can(0.23, 0.42, { x: -0.66, y, z: -0.62 }, { label: T.orange }), turned([[0.2, 0], [0.25, 0.05], [0.26, 0.2], [0.28, 0.22], [0.24, 0.22], [0.23, 0.17], [0, 0.17]], T.iron, { x: -0.66, y: y + 0.42, z: -0.62 }, 18));
  s.add(box(0.2, 0.13, 0.03, T.hot, { x: -0.66, y: y + 0.12, z: -0.4 }, 0.02));
  s.add(spoon(0.6, T.plank, { x: -0.6, y: y + 0.52, z: -0.66, rz: 0.4, rx: PI }).translate(0, 0.42, 0));
  s.move('bobMud', [-0.66, y + 0.58, -0.62], ball(0.1, T.mudLight, { x: -0.05 }, 10, true), ball(0.06, T.mudLight, { x: 0.1, z: 0.07 }, 8, true));
  s.puffs(-0.66, y + 0.8, -0.62);
  s.add(can(0.09, 0.34, { x: 0.78, y: eaves + 0.3, z: -0.62 }, { lid: false }));
  s.puffs(0.78, eaves + 0.72, -0.62);
  // The cook.
  s.move('swingPig', [-0.36, y + 0.05, 0.42], pig());
  s.add(spoon(0.62, T.plank, { x: 0.62, y: y + 0.02, z: 0.66, rz: -0.35 }));
  fence(s, -0.93, -0.2, -0.93, 0.93, y, 0.3, 0.16);
  fence(s, -0.8, 0.94, 0.2, 0.94, y, 0.26, 0.16);
  s.add(snack(0.6, 'pickle', { x: 0.9, y, z: 0.9 }));
  s.fires([0.4, 1.2, -0.3], [0.1, 1, 0.1], [-0.6, 0.6, -0.5]);
  return s.done(1.5);
}

/** A pig in a chef's hat, sitting in it up to the belly. */
function pig() {
  const P = '#ff9eb4';
  const D = '#f2799a';
  return put([
    ball(0.27, P, { y: 0.14, z: -0.04, sz: 1.2 }, 16),
    ball(0.21, P, { y: 0.36, z: 0.2 }, 15),
    disc(0.095, 0.08, D, { y: 0.33, z: 0.37, rx: PI / 2 }, 12), ...[-1, 1].map((k) => ball(0.02, '#8f3450', { x: k * 0.035, y: 0.33, z: 0.45 }, 6)),
    ...[-1, 1].map((k) => put(eye(0.055), { x: k * 0.09, y: 0.45, z: 0.35, rx: -0.3 })),
    ...[-1, 1].map((k) => put(spike(0.08, 0.15, D, { sz: 0.5 }, 7), { x: k * 0.15, y: 0.5, z: 0.16, rz: -k * 0.6, rx: 0.3 })),
    ...[-1, 1].map((k) => ball(0.07, P, { x: k * 0.2, y: 0.12, z: 0.24, sz: 1.3 }, 9)),
    ball(0.1, T.mud, { x: 0.17, y: 0.26, z: -0.12, sy: 0.7 }, 8),
    // The hat.
    turned([[0.1, 0], [0.11, 0.12], [0.17, 0.17], [0.18, 0.25], [0.12, 0.31], [0, 0.32]], T.white, { y: 0.54, z: 0.14, rx: -0.15, rz: 0.12 }, 14, { sharp: 0.1 }),
    pipe([[0, 0.2, -0.36], [0.05, 0.26, -0.4], [0, 0.29, -0.42], [-0.03, 0.24, -0.44], [0.03, 0.22, -0.48]], 0.022, 0.012, D, { segs: 5, steps: 10 }),
  ], { ry: 0.45 });
}

// ---- the Bonk Camp -------------------------------------------------------------------------------

function barracks(tc) {
  const s = new Toy(3);
  s.plates(0, 0, 15, 9, T.barkLight, 0, 5, false);
  s.plates(0, 9, 15, 6, (x) => (x === 5 ? T.sand : T.caramel));
  const y = PLATE;
  const wall = mix(T.bark, T.barkLight, T.barkDark, T.caramel);
  const gate = (x, z, c) => z === 8 && ((x >= 6 && x <= 8 && c < 3) || ((x === 2 || x === 3 || x === 11 || x === 12) && c === 1));
  s.walls(1, 1, 13, 8, 4, y, wall, gate);
  // A door with a knocker, and someone behind every window.
  s.add(box(0.56, 3 * BRICK - 0.02, 0.1, T.caramel, { x: 0, y, z: s.at(8) }, 0.02), ...[-0.17, 0, 0.17].map((x) => slab(0.012, 0.66, 0.02, T.barkDark, { x, y: y + 0.36, z: s.at(8) + 0.052 }, 0.003)), hoop(0.07, 0.018, T.steel, { y: y + 0.42, z: s.at(8) + 0.07, rx: PI / 2 }, 12, 5));
  for (const x of [2.5, 11.5]) s.add(box(0.38, BRICK, 0.04, T.black, { x: s.at(x), y: y + BRICK, z: s.at(8) - 0.05 }), put(eyes(0.062, 0.14, {}, { look: [x < 7 ? 0.3 : -0.3, 0] }), { x: s.at(x), y: y + 1.5 * BRICK, z: s.at(8) - 0.02 }));
  // Pencils for beams, their points outside.
  for (const z of [1.2, 7.8]) s.add(pencil(3.0, 0.085, CRAYONS[z > 2 ? 1 : 4], { y: y + 4 * BRICK - 0.02, z: s.at(z) }));
  s.gable(0, 0, 14, 9, y + 4 * BRICK, stripes(tc), tc.main, T.caramel);
  const ridge = s.top;
  // The sign says what goes on here.
  s.add(...[-0.62, 0.62].map((x) => slab(0.07, 0.5, 0.07, T.barkDark, { x, y: ridge + 0.1, z: s.at(4.5), rx: -0.3 })));
  const sign = (g) => put(g, { y: ridge + 0.4, z: s.at(4.7), rx: -0.62, rz: -0.04 });
  s.add(sign(box(2.06, 0.72, 0.07, T.barkDark, { y: -0.36 }, 0.03)));
  s.add(sign(merge(word('BONK!', 0.105, T.yellow, 0.06).translate(0, 0, 0.055), ...[[-0.96, 0.29], [0.96, 0.29], [-0.96, -0.29], [0.96, -0.29]].map(([x, h]) => disc(0.035, 0.03, T.steel, { x, y: h, z: 0.03, rx: PI / 2 }, 8)))));
  // The yard: spoons in a rack, a skipping ring of toothpicks, and Stuffy, who can take it.
  const rz = s.at(11);
  s.add(slab(1.0, 0.06, 0.07, T.barkDark, { x: -0.92, y: y + 0.34, z: rz }), ...[-1.36, -0.48].map((x) => slab(0.07, 0.4, 0.07, T.barkDark, { x, y: y + 0.2, z: rz })));
  for (let i = 0; i < 3; i++) s.add(i === 1 ? fork(0.78, T.steel, { x: -0.92, y, z: rz + 0.12, rx: -0.16 }) : spoon(0.8, i ? T.steel : T.plank, { x: -1.2 + i * 0.28, y, z: rz + 0.12, rx: -0.16 }));
  s.add(disc(0.34, 0.05, T.barkDark, { x: 0.86, y, z: 0.86 }, 18), knobs(0.3, T.barkDark, y + 0.05, 0.86, 0.86, 0.14), spring(0.09, 0.24, 3, T.steelDark).translate(0.86, y + 0.05, 0.86));
  s.move('swingStuffy', [0.86, y + 0.12, 0.86], stuffy(tc));
  fence(s, -1.42, 0.55, -1.42, 1.4, y, 0.36);
  fence(s, 1.42, 0.35, 1.42, 1.4, y, 0.36);
  fence(s, -1.3, 1.42, -0.42, 1.42, y, 0.32);
  s.add(snack(0.72, 'cheese', { x: 0.42, y, z: 1.38 }), snack(0.72, 'olive', { x: -0.3, y, z: 1.42 }));
  s.add(biscuit(0.3, { x: -0.55, y: y + 0.05, z: 1.15, rx: -PI / 2, rz: 0.8 }), biscuit(0.26, { x: 0.35, y: y + 0.05, z: 0.55, rx: -PI / 2, rz: -0.5 }));
  s.pennant(-1.38, s.at(9.4), y, 1.6, tc, 1.35);
  s.pennant(1.02, s.at(9.2), y, 1.5, tc, 1.2);
  s.fires([-0.8, 1.35, -0.5], [0.6, 1.35, -0.6], [-0.1, 1.6, -0.8], [1.05, 1.4, -0.4], [-1.1, 1, -0.1]);
  return s.done(2.35);
}

/** A sack with a target on it, a saucepan on its head and a brave smile. */
function stuffy(tc) {
  const SACK = '#eccf94';
  return [
    turned([[0.12, 0.12], [0.24, 0.2], [0.27, 0.42], [0.2, 0.62], [0.09, 0.68], [0.1, 0.72]], SACK, {}, 14, { sharp: 0 }),
    ...[[0.17, tc.main], [0.12, T.white], [0.065, tc.main]].map(([r, c], i) => put(disc(r, 0.03, c, {}, 14), { y: 0.4, z: 0.235 + i * 0.012, rx: PI / 2 })),
    rod(0.04, 0.84, T.plank, { y: 0.56, rz: PI / 2 + 0.12 }, 7), ...[-1, 1].map((k) => ball(0.08, SACK, { x: k * 0.42, y: 0.56 - k * 0.05 }, 9)),
    ball(0.2, SACK, { y: 0.88, sy: 0.92 }, 14),
    put(eye(0.06), { x: -0.075, y: 0.93, z: 0.17 }), ...[0.6, -0.6].map((a) => slab(0.1, 0.025, 0.02, T.black, { x: 0.08, y: 0.93, z: 0.19, rz: a + 0.2 }, 0.004)),
    pipe([[-0.08, 0.82, 0.185], [0, 0.785, 0.2], [0.09, 0.83, 0.18]], 0.014, 0.014, T.black, { segs: 5, steps: 5 }),
    slab(0.12, 0.05, 0.02, '#ff9f8f', { x: 0.1, y: 0.82, z: 0.18, rz: 0.5, ry: 0.4 }, 0.004),
    ...pothat(0.225, 0.17, T.steel, { grip: 1.1, long: 0.24 }).map((g) => put(g, { y: 0.98, rz: 0.16 })),
  ];
}

// ---- the Chop Shop ----------------------------------------------------------------------------------

function lumbermill(tc) {
  const s = new Toy(3);
  const y = yard(s, { a: T.barkLight, b: T.caramel, bare: (x, z) => x === 0 && z === 0 });
  // A shed on pencils.
  for (const [i, [x, z]] of [[-1.28, -1.28], [0.06, -1.28], [-1.28, 0.42], [0.06, 0.42]].entries()) s.add(pencil(1.0, 0.09, CRAYONS[i + 1], { x, y: y + 0.5, z, rz: PI / 2 }, { flat: true }));
  s.walls(1, 0, 7, 0, 3, y, mix(T.bark, T.caramel, T.barkDark));
  for (const x of [1, 7]) for (let c = 0; c < 2; c++) s.block(x, 1, 1, 3, 3, c ? T.bark : T.barkDark, y + c * BRICK, c === 1);
  // Inside: more of what is to be cut.
  for (let i = 0; i < 3; i++) s.add(pencil(0.95, 0.09, CRAYONS[i * 2], { x: -0.9 + i * 0.24, y: y + 0.1, z: -0.4, ry: PI / 2 }));
  s.gable(0, -0.4, 8, 10.4, y + 1.0, stripes(tc), tc.main, null, true);
  // The great chopping board.
  const [bx, bz, by] = [0.76, 0.42, y + 0.13];
  s.add(box(1.16, 0.13, 1.72, T.plank, { x: bx, y, z: bz }, 0.03), slab(0.34, 0.12, 0.3, T.plank, { x: bx - 0.2, y: y + 0.065, z: bz + 0.98 }, 0.03), disc(0.07, 0.012, T.barkDark, { x: bx - 0.2, y: y + 0.12, z: bz + 1.0 }, 12), ...[-0.32, 0.05, 0.4].map((x) => slab(0.02, 0.008, 1.6, '#c99c5d', { x: bx + x, y: by + 0.003, z: bz }, 0.002)));
  const px = bx - 0.16;
  s.add(pencil(1.5, 0.2, CRAYONS[0], { x: px, y: by + 0.18, z: bz - 0.76, ry: PI / 2, rx: 0 }));
  s.each(...[[0.34, 0.1], [0.5, 0.45], [0.66, 0.95]].map(([z, lean]) => put([rod(0.2, 0.085, CRAYONS[0], {}, 6), rod(0.17, 0.092, T.pick, {}, 6), rod(0.07, 0.1, CRAYONS[0], {}, 6)], { x: px, y: by + 0.18 - lean * 0.08, z: bz + z, rx: PI / 2 + lean })));
  s.add(put([rod(0.2, 0.085, CRAYONS[0], {}, 6), rod(0.17, 0.092, T.pick, {}, 6), rod(0.07, 0.1, CRAYONS[0], {}, 6)], { x: bx + 0.34, y: by + 0.05, z: bz + 0.6 }));
  // The cleaver never stops.
  s.move('bobChop', [px, by + 0.4, bz + 0.12], put([box(0.82, 0.52, 0.045, T.steel, { x: 0.1, y: -0.12 }, 0.01), box(0.82, 0.07, 0.03, '#f1f5f8', { x: 0.1, y: -0.17 }, 0.01), disc(0.05, 0.05, T.barkDark, { x: 0.4, y: 0.3, z: -0.0245, rx: PI / 2 }, 10), pillow(0.56, 0.15, 0.13, 0.06, tc.main, { x: 0.76, y: 0.32 }), ...[0.62, 0.86].map((x) => disc(0.026, 0.15, T.steel, { x, y: 0.32, z: -0.075, rx: PI / 2 }, 7)), pillow(0.09, 0.19, 0.15, 0.04, tc.dark, { x: 1.03, y: 0.31 })], { rz: 0.1 }));
  // The pile, and curls of what was shaved off.
  const heap = [[0, 5], [1, 4], [2, 3], [3, 2]];
  for (const [row, n] of heap) for (let i = 0; i < n; i++) s.add(pencil(1.15, 0.095, CRAYONS[(row * 3 + i) % 7], { x: 0.86 + (hash(row * 7 + i) - 0.5) * 0.08, y: y + 0.09 + row * 0.165, z: -1.34 + i * 0.19 + row * 0.095 }, {}));
  for (let i = 0; i < 6; i++) shaving(s, -1.2 + hash(i * 3) * 1.1, y, 0.75 + hash(i * 7) * 0.6, i);
  s.add(snack(0.8, 'pickle', { x: -1.36, y, z: 1.36 }));
  s.pennant(-1.32, 0.72, y, 1.55, tc, 1.3);
  s.fires([-0.85, 1.25, -0.6], [0, 1.25, -0.75], [0.95, 0.65, -0.7], [-0.4, 0.75, 0.66]);
  return s.done(2.0);
}

/** A curl from a sharpener: wood inside, a painted edge outside. */
export function shaving(s, x, y, z, i) {
  const a = hash(i * 5) * 6;
  s.add(put([turned([[0.05, 0.03], [0.13, 0]], T.pick, {}, 14, { arc: 4.6 }), turned([[0.13, 0], [0.142, 0.004], [0.13, 0.02]], CRAYONS[i % 7], {}, 14, { arc: 4.6 }), turned([[0.13, 0.0], [0.05, 0.03]], T.pick, {}, 14, { arc: 4.6 })], { x, y: y + 0.05, z, ry: a, rx: 0.4 }));
}

// ---- the Clonk Shop --------------------------------------------------------------------------------------

function blacksmith(tc) {
  const s = new Toy(3);
  s.plates(0, 0, 15, 15, (x, z) => (hash(x * 3 + z) < 0.5 ? T.greyDark : T.barkLight), 0, 5, (x, z) => z > 5 || x > 5);
  const y = PLATE;
  // The forge is a toaster: in goes the iron, out comes toast. Nobody knows why.
  const [cx, cz, W, D, H] = [-0.3, -0.62, 1.95, 1.2, 1.18];
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.add(disc(0.13, 0.12, T.black, { x: cx + x * 0.72, y, z: cz + z * 0.4 }, 12));
  s.add(box(W + 0.06, 0.12, D + 0.06, T.steelDark, { x: cx, y: y + 0.1, z: cz }, 0.05));
  s.add(put(pillow(W, H, D, 0.26, tc.main, {}, 4), { x: cx, y: y + 0.2 + H / 2, z: cz }));
  const top = y + 0.2 + H;
  s.add(pillow(W - 0.4, 0.1, D - 0.36, 0.04, T.steel, { x: cx, y: top, z: cz }));
  for (const dz of [-0.2, 0.2]) s.add(box(1.2, 0.03, 0.2, T.black, { x: cx, y: top + 0.045, z: cz + dz }, 0.01));
  s.move('glowSlots', [0, 0, 0], ...[-0.2, 0.2].map((dz) => box(1.1, 0.012, 0.12, T.hot, { x: cx, y: top + 0.076, z: cz + dz }, 0.004)), box(0.4, 0.3, 0.03, T.hot, { x: cx + 0.42, y: y + 0.42, z: cz + D / 2 - 0.005 }, 0.01), box(0.26, 0.16, 0.03, T.hotter, { x: cx + 0.42, y: y + 0.44, z: cz + D / 2 + 0.004 }, 0.01));
  // Bright trim, a door for the smith, a dial and the lever.
  s.add(slab(W * 0.86, 0.05, 0.04, T.steel, { x: cx, y: y + 1.12, z: cz + D / 2 }, 0.01), slab(W * 0.86, 0.05, 0.04, T.steel, { x: cx, y: y + 0.32, z: cz + D / 2 }, 0.01));
  s.add(box(0.46, 0.68, 0.08, T.barkDark, { x: cx - 0.44, y: y + 0.02, z: cz + D / 2 }, 0.02), box(0.36, 0.6, 0.1, T.caramel, { x: cx - 0.44, y: y + 0.02, z: cz + D / 2 }, 0.02), ball(0.03, T.gold, { x: cx - 0.32, y: y + 0.34, z: cz + D / 2 + 0.06 }, 8));
  s.add(merge(slab(0.52, 0.42, 0.05, T.steel, { x: cx + 0.42, y: y + 0.57, z: cz + D / 2 }, 0.02), ...[-0.12, 0, 0.12].map((x) => slab(0.025, 0.32, 0.03, T.iron, { x: cx + 0.42 + x, y: y + 0.57, z: cz + D / 2 + 0.03 }, 0.004))));
  s.add(disc(0.13, 0.06, T.steel, { x: cx - 0.02, y: y + 0.82, z: cz + D / 2, rx: PI / 2 }, 16), slab(0.03, 0.2, 0.05, T.black, { x: cx - 0.02, y: y + 0.82, z: cz + D / 2 + 0.06, rz: -0.6 }, 0.01), ...[-1.1, -0.4, 0.3, 1].map((a, i) => ball(0.018, [T.yellow, T.yellow, T.orange, T.berry][i], { x: cx - 0.02 + sin(a) * 0.19, y: y + 0.82 + cos(a) * 0.19, z: cz + D / 2 + 0.01 }, 6)));
  s.add(slab(0.05, 0.6, 0.1, T.black, { x: cx + W / 2, y: y + 0.8, z: cz + 0.1 }, 0.01), pillow(0.2, 0.1, 0.24, 0.04, T.steel, { x: cx + W / 2 + 0.1, y: y + 1.0, z: cz + 0.1 }));
  s.move('bobToastA', [cx - 0.24, top - 0.1, cz + 0.2], toast(0));
  s.move('bobToastB', [cx + 0.26, top - 0.02, cz - 0.2], toast(1));
  // A stovepipe with a bend in it.
  s.add(pipe([[-1.32, y + 0.5, -1.1], [-1.42, y + 0.7, -1.16], [-1.36, y + 1.3, -1.18], [-1.3, y + 2.0, -1.2]], 0.13, 0.12, T.steelDark, { segs: 10, steps: 9 }), hoop(0.14, 0.03, T.steel, { x: -1.36, y: y + 1.3, z: -1.18 }, 14, 5), put([turned([[0.15, 0], [0.17, 0.05], [0.13, 0.05]], T.steel, {}, 14), spike(0.22, 0.13, T.steelDark, { y: 0.13 }, 14)], { x: -1.3, y: y + 1.98, z: -1.2, rz: 0.15 }));
  s.puffs(-1.28, y + 2.3, -1.2, 1);
  // An awning for the customers.
  for (const z of [-0.9, 0.35]) s.add(pick(0.95, { x: 1.4, y, z }, 0.045));
  for (let i = 0; i < 5; i++) s.add(slab(0.72, 0.045, 0.28, i % 2 ? T.white : tc.main, { x: 1.08, y: y + 1.0, z: -0.84 + i * 0.28, rz: -0.36 }, 0.01));
  s.add(box(0.5, 0.3, 1.0, T.bark, { x: 1.14, y, z: -0.35 }, 0.02), box(0.56, 0.05, 1.08, T.plank, { x: 1.14, y: y + 0.3, z: -0.35 }, 0.02));
  for (const [i, z] of [-0.7, -0.35, 0].entries()) s.add(put(pothat(0.13, 0.12, [T.steel, T.gold, T.steel][i], { grip: 1.6, long: 0.16 }), { x: 1.16, y: y + 0.35, z }));
  // The anvil on a tin, a hammer, a pat of butter, somebody's horseshoe.
  s.add(can(0.2, 0.3, { x: -0.35, y, z: 0.86 }, { label: T.orange }));
  const ay = y + 0.3;
  s.add(box(0.2, 0.1, 0.16, T.iron, { x: -0.35, y: ay, z: 0.86 }, 0.02), box(0.46, 0.12, 0.2, T.iron, { x: -0.35, y: ay + 0.09, z: 0.86 }, 0.03), spike(0.085, 0.24, T.iron, { x: -0.13, y: ay + 0.16, z: 0.86, rz: -PI / 2 }, 9));
  s.move('swingHammer', [0.08, ay + 0.1, 1.02], put([rod(0.028, 0.5, T.plank, { x: -0.18, rz: PI / 2 }, 7), put(rod(0.085, 0.26, T.steel, {}, 12), { x: -0.42 })], { rz: -0.22 }));
  s.add(box(0.5, 0.05, 0.34, T.white, { x: 0.72, y, z: 1.04 }, 0.02), box(0.36, 0.15, 0.22, '#ffe27a', { x: 0.7, y: y + 0.05, z: 1.04 }, 0.03), box(0.06, 0.14, 0.21, '#ffe98f', { x: 0.93, y: y + 0.05, z: 1.05, rz: -0.3 }, 0.02));
  s.add(hoop(0.12, 0.035, T.steelDark, { x: -1.05, y: y + 0.03, z: 1.0 }, 14, 5), can(0.15, 0.36, { x: -1.2, y, z: 0.42 }, { label: T.sky }), disc(0.13, 0.01, T.sky, { x: -1.2, y: y + 0.352, z: 0.42 }, 12));
  s.pennant(-1.32, 1.3, y, 1.35, tc, 1.35);
  s.places.forge = [cx + 0.42, y + 0.5, cz + D / 2 + 0.05];
  s.fires([-0.95, 1.2, -0.4], [-0.2, 1.4, -0.7], [0.7, 1, 0.1]);
  return s.done(2.3);
}

/** A slice with a face burnt into it, standing on its lower edge and looking to +Z. */
function toast(kind) {
  const form = (k, d, color, z) => merge(slab(0.5 * k, 0.4 * k, d, color, { y: 0.2, z }, 0.02), slab(0.56 * k, 0.16 * k, d, color, { y: 0.4, z }, 0.05));
  const burn = '#7a3f1b';
  return put([form(1, 0.1, '#b96f2f', 0), form(0.86, 0.108, '#efb96a', 0), ...(kind ? [slab(0.07, 0.07, 0.115, burn, { x: -0.1, y: 0.34 }, 0.02), slab(0.07, 0.07, 0.115, burn, { x: 0.1, y: 0.34 }, 0.02), slab(0.2, 0.05, 0.115, burn, { y: 0.21 }, 0.02)] : [slab(0.07, 0.09, 0.115, burn, { x: -0.1, y: 0.35 }, 0.02), slab(0.07, 0.09, 0.115, burn, { x: 0.1, y: 0.35 }, 0.02), slab(0.18, 0.045, 0.115, burn, { y: 0.19 }, 0.015), ...[-1, 1].map((k) => slab(0.045, 0.07, 0.115, burn, { x: k * 0.1, y: 0.225 }, 0.015))])], { rz: kind ? -0.07 : 0.06 });
}

// ---- the Spike Tower ------------------------------------------------------------------------------------------

function tower(tc, grown = false) {
  if (grown) return tins(tc);
  const s = new Toy(2);
  const y = yard(s, { bare: () => false });
  s.round(0, 0, 0.62, y, 1, 7, T.barkDark, { studs: false });
  const top = s.round(0, 0, 0.55, y + BRICK, 6, 7, WOOD, { studs: false, taper: 0.012 });
  s.add(box(0.34, 0.46, 0.08, T.barkDark, { y, z: 0.56 }, 0.03), box(0.25, 0.4, 0.1, T.caramel, { y, z: 0.56 }, 0.02), ball(0.022, T.gold, { x: 0.07, y: y + 0.2, z: 0.62 }, 7));
  s.add(put(eyes(0.1, 0.24, {}, { lid: T.barkLight }), { y: y + 1.12, z: 0.5, rx: -0.2 }));
  // Party food on sticks, all the way up.
  const kinds = ['olive', 'cheese', 'cherry', 'pickle'];
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 6; i++) { const a = ((i + 0.5 + ring * 0.5) / 6) * TURN; if (cos(a) > 0.9) continue; s.add(put(snack(0.52, kinds[(i + ring) % 4], { k: 0.92 }), { y: y + 0.62 + ring * 0.56, z: 0.44, rx: 1.12 }).rotateY(a)); }
  // The lookout stands on a cracker.
  s.add(disc(0.62, 0.1, T.barkDark, { y: top }, 20));
  const deck = top + 0.1;
  s.add(put([turned([[0.86, 0], [0.9, 0.03], [0.9, 0.07], [0.86, 0.1], [0, 0.1]], '#e7ae5c', {}, 28, { sharp: 0.3 }), ...Array.from({ length: 9 }, (_, i) => disc(0.026, 0.008, '#a8692c', { x: sin(i * 2.4) * (0.2 + (i % 3) * 0.24), y: 0.098, z: cos(i * 2.4) * (0.2 + (i % 3) * 0.24) }, 7)), ...Array.from({ length: 18 }, (_, i) => ball(0.055, '#e7ae5c', { x: sin((i / 18) * TURN) * 0.89, y: 0.05, z: cos((i / 18) * TURN) * 0.89 }, 6))], { y: deck }));
  const floor = deck + 0.1;
  for (let i = 0; i < 9; i++) s.add(put(snack(0.5, kinds[(i * 3) % 4], { k: 1.1 }), { y: floor - 0.02, z: 0.78, rx: 0.16 }).rotateY(((i + 0.5) / 9) * TURN));
  // Under a paper parasol.
  const P = 0.76;
  const mastTop = floor + 0.98;
  const lean = (g) => put(put(g, { y: -floor }), { x: 0, y: floor, z: -0.08, rx: 0.16, rz: -0.12 });
  s.add(lean(rod(0.035, 1.1, T.pick, { y: floor + 0.55 }, 8)));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TURN;
    s.add(lean(turned([[P, mastTop - 0.36], [P * 0.99, mastTop - 0.33], [P * 0.5, mastTop - 0.12], [0.03, mastTop]], i % 2 ? tc.light : tc.main, {}, 3, { from: a + 0.004, arc: TURN / 10 - 0.008, sharp: 0 })));
  }
  s.add(lean(merge(...Array.from({ length: 10 }, (_, i) => put(slab(0.018, 0.018, P * 1.08, T.pick, { z: P * 0.52, y: -0.165, rx: 0.42 }, 0.004), { y: mastTop + 0.01, ry: (i / 10) * TURN })), ball(0.05, T.cream, { y: mastTop + 0.03 }, 9))));
  // A toilet roll makes a fine telescope.
  s.add(put([rod(0.075, 0.42, '#c9a276', { rx: PI / 2 }, 12), rod(0.056, 0.425, T.black, { rx: PI / 2 }, 10)], { x: 0.34, y: floor + 0.34, z: 0.5, rx: 0.1, ry: 0.3 }), pick(0.3, { x: 0.34, y: floor, z: 0.46 }, 0.03));
  // A comb for a ladder.
  s.add(put([slab(0.05, 0.62, 0.05, T.pinkDark, { x: -0.13, y: 0.31 }), ...Array.from({ length: 7 }, (_, i) => slab(0.26, 0.03, 0.035, T.pinkDark, { y: 0.05 + i * 0.086 }, 0.008))], { x: -0.42, y, z: 0.66, rx: -0.25, ry: -0.5 }));
  s.add(biscuit(0.3, { x: 0.68, y: y + 0.05, z: 0.74, rx: -PI / 2, rz: 0.7 }), snack(0.55, 'olive', { x: 0.82, y, z: -0.8 }), snack(0.5, 'cheese', { x: -0.82, y, z: -0.78 }));
  s.fires([0, 2.6, 0.25], [-0.35, 2.1, 0.2], [0.3, 1.25, 0.45]);
  return s.done(3.2);
}

/** With a gun it is a tin of beans, eaten empty first. */
function tins(tc) {
  const s = new Toy(2);
  const y = yard(s, {});
  const R = 0.78;
  const H = 1.42;
  s.add(disc(0.9, 0.08, T.barkDark, { y }, 24));
  const foot = y + 0.08;
  s.add(turned([[R * 0.95, 0], [R, 0.03], [R, 0.12], [R * 0.97, 0.16], [R, 0.2]], T.steel, { y: foot }, 28, { sharp: 0.5 }));
  // The label is pasted on in pieces.
  for (let i = 0; i < 8; i++) s.add(turned([[R, 0.2], [R, H - 0.24]], tc.main, { y: foot }, 4, { from: (i / 8) * TURN + 0.004, arc: TURN / 8 - 0.008 }));
  s.add(turned([[R + 0.008, 0.26], [R + 0.008, 0.33]], T.yellow, { y: foot }, 28), turned([[R + 0.008, H - 0.36], [R + 0.008, H - 0.29]], T.yellow, { y: foot }, 28));
  // Its picture: three happy beans.
  const face = (g) => put(g, { y: foot + 0.68, z: R - 0.02 });
  s.add(face(put(disc(0.3, 0.05, T.cream, { sx: 1.25 }, 22), { rx: PI / 2 })));
  for (const [x, h, a] of [[-0.17, -0.04, 0.5], [0.02, 0.09, -0.2], [0.19, -0.05, -0.5]]) s.add(face(merge(put(ball(0.1, T.orange, { sx: 1.35, sz: 0.5 }, 12), { x, y: h, z: 0.06, rz: a }), ...[-1, 1].map((k) => ball(0.016, T.black, { x: x + k * 0.034, y: h + 0.02, z: 0.112 }, 6)))));
  s.add(turned([[R, H - 0.24], [R, H - 0.18], [R * 0.97, H - 0.14], [R, H - 0.1], [R, H - 0.04], [R * 1.04, H - 0.02], [R * 1.04, H + 0.02], [R * 0.94, H + 0.02], [R * 0.94, H - 0.08], [0, H - 0.08]], T.steel, { y: foot }, 28, { sharp: 0.5 }));
  // The lid hangs down behind by its last bit of tin.
  const teeth = Array.from({ length: 20 }, (_, i) => put(spike(0.075, 0.1, T.steelDark, { sz: 0.25 }, 5), { z: 0.7, rx: PI / 2 }).rotateY((i / 20) * TURN));
  s.add(put([turned([[0.72, 0], [0.7, 0.025], [0.5, 0.025], [0.48, 0.0], [0, 0.0]], T.steel, {}, 24, { sharp: 0.5 }), turned([[0.72, 0.0], [0.0, 0.0]], T.steelDark, { rx: PI }, 24), ...teeth], { y: foot + H + 0.55, z: -R - 0.24, rx: 1.25 }));
  // Toothpicks lean out all round, and a spoon to climb.
  for (let i = 0; i < 15; i++) { const a = ((i + 0.5) / 15) * TURN; if (Math.abs(sin(a / 2)) < 0.22) continue; s.add(put(pick(0.46, {}, 0.045, i % 2 ? T.pick : T.biscuit), { y: foot - 0.02, z: 0.8, rx: 0.62 }).rotateY(a)); }
  s.add(box(0.36, 0.42, 0.06, T.barkDark, { y: foot, z: R - 0.01 }, 0.03), box(0.27, 0.36, 0.08, T.caramel, { y: foot, z: R - 0.01 }, 0.02));
  s.pennant(-0.86, -0.86, y, 2.05, tc, 1.2);
  const floor = foot + H - 0.06;
  // The gun: a stockpot, two tins and a funnel, on biscuits for wheels.
  const up = 0.42;
  const along = (d) => ({ y: 0.36 + sin(up) * d, z: -0.05 + cos(up) * d, rx: PI / 2 - up });
  const gun = [disc(0.5, PLATE, T.barkDark, {}, 24), ...[-0.25, 0.25].map((x) => box(0.12, 0.3, 0.44, T.bark, { x, y: PLATE, z: -0.02 }, 0.02))];
  for (const x of [-0.34, 0.34]) gun.push(put([rod(0.17, 0.07, T.biscuit, {}, 16), ...[0, 1, 2, 3, 4].map((i) => ball(0.028, '#6b3a1c', { x: sin(i * 1.26) * 0.09, z: cos(i * 1.26) * 0.09, y: Math.sign(x) * 0.035 }, 6))], { x, y: 0.26, z: -0.02, rz: -PI / 2 }));
  gun.push(put(rod(0.17, 0.34, T.steel, {}, 18), along(0.1)), put(rod(0.19, 0.08, tc.main, {}, 18), along(0.1)), put(rod(0.15, 0.3, T.steelDark, {}, 16), along(0.36)), put(ball(0.2, T.iron, {}, 16), along(-0.1)), put(rod(0.045, 0.16, T.barkDark, {}, 8), along(-0.32)));
  gun.push(put(turned([[0.13, -0.08], [0.16, 0.0], [0.27, 0.15], [0.28, 0.15], [0.25, 0.14], [0.12, 0.02], [0, 0.02]], tc.main, {}, 18, { sharp: 0.5 }), along(0.5)), put(disc(0.12, 0.01, T.black, {}, 14), along(0.53)));
  s.move('gun', [0, floor, 0], gun);
  const m = along(0.64);
  s.places.muzzle = [floor + m.y, m.z];
  s.fires([-0.35, 1.6, 0.5], [0.4, 1.55, 0.4], [-0.3, 0.9, 0.7]);
  return s.done(2.2);
}

// ---- the toothpick fence ------------------------------------------------------------------------------------------

/** Fills its tile, so that a line of them joins up whichever way it runs. */
function wall(tc) {
  const s = new Toy(1);
  s.block(0, 0, 5, 5, 2, T.barkDark, 0, false);
  const y = 2 * PLATE;
  for (let i = 0; i < 5; i++) {
    const row = [];
    for (let j = 0; j < 5; j++) {
      if (i > 0 && i < 4 && j > 0 && j < 4 && (i + j) % 2) continue;
      const h = 0.62 + hash(i * 7 + j * 3) * 0.22;
      row.push(pick(h, { x: s.at(i), y, z: s.at(j), rx: (hash(i + j * 9) - 0.5) * 0.1, rz: (hash(i * 5 + j) - 0.5) * 0.1 }, 0.088, (i + j) % 3 ? T.pick : (i + j) % 2 ? T.biscuit : T.tip));
    }
    s.add(row);
  }
  for (const k of [-1, 1]) s.add(slab(1, 0.12, 0.035, tc.main, { y: y + 0.3, z: k * 0.485 }), slab(0.035, 0.12, 1, tc.main, { x: k * 0.485, y: y + 0.3 }));
  s.add(put(snack(0.95, 'olive', { k: 1.15 }), { x: 0.1, y, z: 0.1 }));
  return s.done(1.05);
}

export const town = { townhall, farm, barracks, lumbermill, blacksmith, tower, wall, ...yards };
