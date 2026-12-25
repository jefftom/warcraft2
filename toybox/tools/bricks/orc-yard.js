// The rest of the orcs' town: the Keel Yard, the Smelter, the Drake Roost on its crag, the
// Witch Hut and the Tar Rig. See orc-town.js.

import { O, axe, banner, barrel, batter, brazier, crag, dragonEgg, flag, flames, leanTo, masonry, palisade, shingles, skull, stake, timbers, yard } from './orc-town-kit.js';
import { BRICK, PITCH, PLATE, T, TURN, Toy, ball, box, brick, chain, cog, disc, duckling, glowing, hash, hoop, horn, knob, merge, mirror, mix, pillow, pipe, put, rod, skin, slab, spike, spire, turned, wedge } from './toy-kit.js';

const { sin, cos, PI, abs, max } = Math;
const DEEP = -0.42; // how far down piles go
const QUAY = 0.07; // underside of a deck: clear of the grass and of the waves

/** A deck of heavy planks on piles over the whole site; returns its top. */
function deck(s, { x0 = -s.N / 10, x1 = s.N / 10, z0 = -s.N / 10, z1 = s.N / 10, wide = 0.2 } = {}) {
  for (const x of [x0 + 0.12, (x0 + x1) / 2, x1 - 0.12]) for (const z of [z0 + 0.12, (z0 + z1) / 2, z1 - 0.12]) s.add(rod(0.11, QUAY - DEEP, O.timberDark, { x, y: (QUAY + DEEP) / 2, z }, 9), turned([[0.125, 0], [0.125, 0.07]], O.iron, { x, y: -0.02, z }, 9));
  const n = Math.round((z1 - z0) / wide);
  for (let i = 0; i < n; i++) {
    // Two planks to a row, joined now here, now there.
    const cut = x0 + (x1 - x0) * (i % 2 ? 0.36 : 0.62);
    for (const [a, b, k] of [[x0 - 0.03 * hash(i), cut, 0], [cut, x1 + 0.03 * hash(i + 5), 1]]) s.add(box(b - a - 0.01, PLATE, wide - 0.014, [O.timber, O.timberRed, O.timber, O.tan][Math.floor(hash(i * 7 + k * 3) * 4)], { x: (a + b) / 2, y: QUAY, z: z0 + (i + 0.5) * wide }));
  }
  return QUAY + PLATE;
}

function shipyard(tc) {
  const s = new Toy(3);
  const y = deck(s);
  // A ship on the stocks: its ribs were somebody's.
  const [kx, z0, z1] = [0.42, -1.16, 1.0];
  s.each(...[-0.86, -0.2, 0.46].map((z) => put([slab(0.9, 0.1, 0.13, O.timberDark, { y: 0.05 }), ...[-1, 1].map((k) => slab(0.09, 0.4, 0.1, O.timberDark, { x: k * 0.42, y: 0.2, rz: -k * 0.35 }))], { x: kx, y, z })));
  s.add(slab(0.13, 0.17, z1 - z0, O.timberRed, { x: kx, y: y + 0.19, z: (z0 + z1) / 2 }, 0.02));
  const ribs = 7;
  const W = (t) => 0.2 + 0.4 * sin(Math.min(1, t * 1.18) * PI) ** 0.7;
  for (let i = 0; i < ribs; i++) {
    const t = (i + 0.4) / ribs;
    const z = z0 + (z1 - z0) * t;
    for (const k of [-1, 1]) s.add(pipe([[0, 0.22, 0], [k * W(t) * 0.75, 0.32, 0], [k * W(t), 0.62, 0], [k * W(t) * 0.92, 0.98 + 0.12 * abs(t - 0.5), 0]], 0.06, 0.032, i % 2 ? O.bone : O.boneDark, { segs: 6, steps: 7 }).translate(kx, y, z));
  }
  // Planks are on up to the third row.
  for (const k of [-1, 1]) for (let r = 0; r < 3; r++) {
    const net = Array.from({ length: 8 }, (_, i) => [0, 1].map((j) => { const t = 0.04 + (i / 7) * (r === 2 ? 0.55 : 0.88); const q = (r + j) / 3; return [kx + k * (W(t) * (0.72 + 0.36 * q) + 0.05), y + 0.27 + q * 0.34, z0 + (z1 - z0) * t]; }));
    s.add(skin(net, r === 1 ? tc.main : r ? O.timberRed : O.timber, 0.04));
  }
  // The beast at the bow.
  s.add(pipe([[kx, y + 0.2, z1 - 0.12], [kx, y + 0.5, z1 + 0.18], [kx, y + 0.98, z1 + 0.16], [kx, y + 1.3, z1 + 0.24]], 0.12, 0.1, O.timberRed, { segs: 8, steps: 8 }), put(skull(0.4, { eyes: O.ember }), { x: kx, y: y + 1.42, z: z1 + 0.28, rx: -0.45 }));
  s.add(box(0.5, 0.05, 0.5, O.tan, { x: kx, y: y + 0.52, z: -0.9 }, 0.01), put([duckling({ k: 0.55 })], { x: kx - 0.06, y: y + 0.57, z: -0.86, ry: 0.5 }));
  // The shipwright's shed.
  s.walls(0, 0, 5, 5, 4, y, timbers, (x, z, c) => z === 5 && x >= 2 && x <= 3 && c < 3);
  s.add(box(0.42, 3 * BRICK, 0.05, '#1a100c', { x: s.at(2.5), y, z: s.at(5) - 0.04 }), box(1.28, PLATE, 1.28, O.timberDark, { x: s.at(2.5), y: y + 4 * BRICK, z: s.at(2.5) }, 0.02));
  const peak = spire(s, s.at(2.5), s.at(2.5), 0.84, 0.05, y + 4 * BRICK + 0.05, 0.98, 5, shingles(tc), { sag: 0.4, rough: 0.07, wide: 0.32 });
  s.add(put(horn(0.6, 0.075, 0.16, O.bone), { x: s.at(2.5), y: peak - 0.08, z: s.at(2.5) }));
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.add(put(horn(0.44, 0.06, -0.16, O.bone, { segs: 6, steps: 5 }), { x: s.at(2.5) + i * 0.78, y: y + 4 * BRICK + 0.02, z: s.at(2.5) + j * 0.78, ry: Math.atan2(-j, i) }));
  // A crane with an anchor on it.
  const [cx, cz] = [-0.86, 0.5];
  s.add(box(0.44, 0.16, 0.44, O.black, { x: cx, y, z: cz }, 0.03), rod(0.085, 1.9, O.timberDark, { x: cx, y: y + 0.95, z: cz }, 8), slab(0.1, 0.12, 1.5, O.timberRed, { x: cx + 0.05, y: y + 1.86, z: cz + 0.28, rx: -0.1 }), slab(0.07, 0.8, 0.07, O.timberRed, { x: cx, y: y + 1.5, z: cz + 0.32, rx: 0.72 }), box(0.3, 0.3, 0.34, O.stone, { x: cx + 0.05, y: y + 1.52, z: cz - 0.36 }, 0.03));
  s.move('swing', [cx + 0.05, y + 1.9, cz + 0.92], chain([0, 0, 0], [0, -0.66, 0], O.iron), rod(0.035, 0.52, O.iron, { y: -0.9 }, 6), slab(0.34, 0.05, 0.05, O.iron, { y: -0.72 }), pipe([[-0.24, -1.0, 0], [-0.14, -1.14, 0], [0, -1.18, 0], [0.14, -1.14, 0], [0.24, -1.0, 0]], 0.036, 0.036, O.iron, { segs: 6, steps: 8 }), ...[-1, 1].map((k) => spike(0.06, 0.12, O.iron, { x: k * 0.25, y: -1.0, rz: -k * 0.4, sz: 0.5 }, 4)));
  s.add(barrel(0.16, 0.32, { x: -1.25, y, z: -0.02 }, '#241d1a'), put(barrel(0.15, 0.3, {}), { x: -1.3, y: y + 0.15, z: 0.96, rz: PI / 2, ry: 0.5 }), hoop(0.13, 0.032, O.rope, { x: -0.5, y: y + 0.03, z: 1.22 }, 12, 5), hoop(0.11, 0.03, O.rope, { x: -0.5, y: y + 0.08, z: 1.22 }, 12, 5));
  for (const [x, z] of [[-1.4, 1.4], [1.4, 1.4], [1.4, -1.4]]) s.add(put(stake(0.5, 0.09, O.timberDark, { band: true }), { x, y: y - 0.02, z }));
  brazier(s, 1.3, -1.02, y, 0.42);
  flag(s, -1.34, 1.24, y, 1.6, tc, 1.05);
  s.fires([-0.8, 1.5, -0.7], [0.4, 0.9, 0.2], [0.4, 0.9, -0.7]);
  return s.done(2.2);
}

function foundry(tc) {
  const s = new Toy(3);
  const y = yard(s, (x, z) => z >= 10, (x, z) => z < 10 && x > 0);
  // The furnace: a round tower of black stone with fire behind every slit.
  const [fx, fz] = [-0.62, -0.46];
  const slit = (a, c) => (c === 1 || c === 4) && abs(((a + PI / 6 + 9 * PI) % (PI / 3)) - PI / 6) < 0.15;
  s.add(glowing(turned([[0.64, 0], [0.58, 1.6]], O.lava, { x: fx, y, z: fz }, 16)));
  s.round(fx, fz, 0.86, y, 7, 9, masonry, { hole: (a, c) => slit(a, c) || (abs(a) < 0.36 && c < 2), taper: 0.03, studs: false });
  const rim = y + 7 * BRICK;
  s.add(turned([[0.72, 0], [0.8, 0.05], [0.8, 0.16], [0.52, 0.16], [0.5, 0.05]], O.iron, { x: fx, y: rim, z: fz }, 20), glowing(disc(0.52, 0.03, O.lava, { x: fx, y: rim + 0.05, z: fz }, 18), ...[[0.15, 0.1, 0.12], [-0.2, -0.05, 0.09], [0.02, -0.24, 0.1]].map(([x, z, r]) => ball(r, O.ember, { x: fx + x, y: rim + 0.07, z: fz + z }, 9))));
  for (let i = 0; i < 8; i++) s.add(put(horn(0.5, 0.075, -0.2, i % 2 ? O.bone : O.iron, { segs: 6, steps: 5 }), { x: 0.76, y: rim + 0.06 }).rotateY((i / 8) * TURN + 0.4).translate(fx, 0, fz));
  for (const c of [2, 5]) s.add(turned([[0.885 - c * 0.03, 0], [0.885 - c * 0.03, 0.09]], O.iron, { x: fx, y: y + c * BRICK + 0.06, z: fz }, 20));
  s.puffs(fx, rim + 0.35, fz, 1);
  s.places.torches.push([fx + 0.15, rim + 0.15, fz]);
  // It runs out at the front, along a gutter, into moulds.
  const out = fz + 0.86;
  s.add(glowing(box(0.18, 0.16, 0.2, O.lava, { x: fx, y: y + 0.24, z: out - 0.1 }), box(0.16, 0.03, 0.72, O.ember, { x: fx, y: y + 0.2, z: out + 0.3 }), box(0.15, 0.2, 0.05, O.ember, { x: fx, y: y + 0.02, z: out + 0.66 })), box(0.32, 0.18, 0.7, O.black, { x: fx, y, z: out + 0.28 }, 0.02), ...[-1, 1].map((k) => box(0.06, 0.09, 0.7, O.black, { x: fx + k * 0.13, y: y + 0.17, z: out + 0.28 })));
  s.each(...[-1.1, -0.62, -0.14].map((x, i) => put([box(0.42, 0.15, 0.36, O.ironDark, {}, 0.025), glowing(box(0.28, 0.02, 0.22, i === 1 ? O.ember : O.lava, { y: 0.14 }, 0.004))], { x, y, z: 1.18 })));
  // The shed where barrels are bored, under the team's tiles.
  s.walls(8, 0, 14, 6, 4, y, masonry, (x, z, c) => z === 6 && x >= 10 && x <= 12 && c < 3);
  s.add(box(0.62, 3 * BRICK, 0.05, '#1a0f0c', { x: s.at(11), y, z: s.at(6) - 0.04 }), glowing(box(0.5, 0.1, 0.03, O.lava, { x: s.at(11), y, z: s.at(6) })));
  const eaves = y + 4 * BRICK;
  s.add(box(1.46, PLATE, 1.46, O.timberDark, { x: s.at(11), y: eaves, z: s.at(3) }, 0.02));
  for (let i = 0; i < 2; i++) leanTo(s, s.at(11), 1.56, s.at(3) - 0.72 + i * 0.72, s.at(3) + 0.02 + i * 0.8, eaves + PLATE - 0.02, 0.52, 2, tc, { straps: 2, cloth: i ? 0.66 : 0 });
  s.add(put(skull(0.4), { x: s.at(11), y: eaves + 0.3, z: s.at(6) + 0.3, rx: -0.7 }));
  // A wheel that drives the bellows, and what comes of it all.
  s.add(slab(0.14, 1.0, 0.14, O.timberDark, { x: 0.62, y: y + 0.5, z: 0.42 }), rod(0.045, 0.4, O.iron, { x: 0.62, y: y + 0.86, z: 0.52, rx: PI / 2 }, 7));
  s.move('spin', [0.62, y + 0.86, 0.66], cog(0.42, 12, O.iron, T.gold, 0.12));
  s.add(put(cog(0.2, 8, T.gold, O.iron, 0.1), { x: 0.12, y: y + 0.62, z: 0.66, rz: 0.2 }), rod(0.04, 0.4, O.iron, { x: 0.12, y: y + 0.62, z: 0.52, rx: PI / 2 }, 6), slab(0.1, 0.62, 0.1, O.timberDark, { x: 0.12, y: y + 0.31, z: 0.46 }));
  const gun = (t) => put([turned([[0, -0.3], [0.1, -0.28], [0.13, -0.16], [0.1, 0.3], [0.13, 0.34], [0.13, 0.42], [0.07, 0.42], [0.07, 0.2], [0, 0.2]], O.ironDark, { rz: PI / 2 }, 11, { sharp: 0.5 }), turned([[0.125, -0.03], [0.125, 0.03]], T.gold, { rz: PI / 2, x: 0.02 }, 11)], t);
  s.each(gun({ x: 1.0, y: y + 0.13, z: 0.74 }), gun({ x: 1.0, y: y + 0.13, z: 1.02 }), gun({ x: 1.02, y: y + 0.36, z: 0.88 }));
  s.each(...[[0, 0, 0], [0.17, 0, 0], [0.085, 0, 0.15], [0.085, 0.14, 0.05]].map(([x, h, z]) => ball(0.085, O.black, { x: 0.36 + x, y: y + 0.085 + h, z: 1.18 + z }, 9)));
  // Eggs, sunny side up, on the hot end of the gutter.
  s.add(put([disc(0.13, 0.025, O.ironDark, {}, 11), rod(0.015, 0.24, O.timberRed, { rz: PI / 2, x: 0.22, y: 0.015 }, 5), disc(0.085, 0.012, '#fffdf6', { y: 0.025 }, 9), ball(0.035, T.yellow, { y: 0.035, sy: 0.6 }, 8)], { x: fx + 0.02, y: y + 0.27, z: out + 0.42, ry: -0.4 }));
  s.add(put(banner(0.46, 0.76, tc), { x: s.at(8.2), y: eaves - 0.05, z: s.at(6) + 0.16, rx: -0.12 }));
  flag(s, 1.36, 1.3, y, 1.4, tc, 0.95);
  s.fires([0.7, 1.4, -0.7], [-0.4, 1.8, -0.4], [0.9, 1.3, -0.3]);
  return s.done(2.5);
}

// ---- the Drake Roost -----------------------------------------------------------------------------

/** A wing half spread to one side (k): bones of black, a skin in the team's color. */
function wing(k, tc) {
  const ribs = [[0.62, 0.92, -0.42], [1.04, 0.66, -0.08], [1.08, 0.3, 0.44], [0.66, 0.06, 0.8]];
  const geos = ribs.map(([x, h, z]) => pipe([[0.05, 0, 0], [x * 0.55, h * 0.9 + 0.08, z * 0.5], [x, h, z]], 0.055, 0.02, O.black, { segs: 6, steps: 5 }));
  geos.push(put(horn(0.2, 0.04, 0.06, O.bone, { segs: 5, steps: 3 }), { x: 0.36, y: 0.62, z: -0.22 }));
  for (let i = 0; i < ribs.length - 1; i++) {
    const [A, B] = [ribs[i], ribs[i + 1]];
    geos.push(skin(Array.from({ length: 6 }, (_, a) => Array.from({ length: 5 }, (_, b) => {
      const [u, v] = [a / 5, b / 4];
      const e = A.map((q, j) => q + (B[j] - q) * v);
      const pull = u * (1 - 0.22 * sin(v * PI));
      return [0.1 + (e[0] - 0.1) * pull, e[1] * (pull + u * (1 - u) * 0.72) - sin(v * PI) * u * 0.05, e[2] * pull];
    })), i === 1 ? tc.dark : tc.main, 0.024));
  }
  return k < 0 ? mirror(merge(geos)) : merge(geos);
}
/** A drake's head and what goes with it, looking to +Z. */
function drakeHead(tc) {
  return put([
    pillow(0.36, 0.26, 0.36, 0.09, O.black), pillow(0.26, 0.16, 0.42, 0.06, O.coal, { y: -0.01, z: 0.32 }), pillow(0.22, 0.07, 0.36, 0.03, O.black, { y: -0.13, z: 0.27, rx: 0.16 }), pillow(0.38, 0.07, 0.2, 0.03, tc.main, { y: 0.12, z: 0.1, rx: 0.3 }),
    ...[-1, 1].flatMap((k) => [glowing(ball(0.038, O.ember, { x: k * 0.15, y: 0.07, z: 0.16 }, 7)), ball(0.026, O.black, { x: k * 0.07, y: 0.075, z: 0.5 }, 6), put(horn(0.44, 0.055, k * 0.1, O.bone, { segs: 6, steps: 5 }), { x: k * 0.12, y: 0.1, z: -0.12, rx: -1.0 }), ...[0.2, 0.32, 0.44].map((z) => spike(0.018, 0.06, T.white, { x: k * 0.1, y: -0.08, z, rx: PI }, 4)), spike(0.05, 0.16, tc.main, { x: k * 0.18, y: 0.0, z: -0.06, rz: -k * 1.5, sz: 0.5 }, 4)]),
    glowing(slab(0.12, 0.03, 0.26, O.lava, { y: -0.095, z: 0.3, rx: 0.08 })),
  ], { rx: 0.2 });
}

function roost(tc) {
  const s = new Toy(3);
  const y = yard(s, (x, z) => z > 11 && x > 4 && x < 10, (x, z) => x > 1 && x < 12 && z < 10);
  const rock = mix(O.coal, O.stone, O.black, O.stoneLight, O.stone);
  const mouth = (x, z) => abs(x + 0.1) < 0.45 && z > 0.45;
  crag(s, (x, z) => (mouth(x, z) ? 0 : max(0, 5.3 - 3.2 * Math.hypot((x + 0.02) * 0.95, z + 0.36) ** 1.25)), y, rock, { keep: () => true });
  const top = y + 5 * BRICK;
  // A hole with a door of ribs.
  s.add(box(0.86, 0.78, 0.05, '#120c10', { x: -0.1, y, z: 0.42 }));
  for (const k of [-1, 1]) s.add(put(horn(1.05, 0.105, -k * 0.38, O.bone, { segs: 8, steps: 8 }), { x: -0.1 + k * 0.5, y, z: 0.74, rx: 0.06 }));
  s.add(...[-0.28, -0.1, 0.08].map((x) => rod(0.022, 0.72, O.iron, { x, y: y + 0.36, z: 0.56 }, 6)), glowing(...[-0.24, -0.06].map((x) => ball(0.034, '#ffd23a', { x: x + 0.05, y: y + 0.36, z: 0.46, sy: 0.6 }, 7))));
  // The nest on top.
  const [nx, nz] = [0.0, -0.34];
  s.add(turned([[0.62, 0], [0.78, 0.14], [0.72, 0.26], [0.54, 0.22], [0.46, 0.08], [0, 0.06]], O.timberDark, { x: nx, y: top - 0.06, z: nz }, 16, { sharp: 0.5 }));
  for (let i = 0; i < 20; i++) s.add(put(i % 5 === 2 ? horn(0.62, 0.045, 0.1, O.bone, { segs: 5, steps: 4 }) : rod(0.034, 0.62, [O.timber, O.tan, O.timberRed][i % 3], { y: 0.3 }, 5), { x: -0.3, z: 0.68, y: top + 0.02 + hash(i * 7) * 0.12, rz: -PI / 2 + 0.3 - hash(i * 3) * 0.6 }).rotateY((i / 20) * TURN + hash(i) * 0.2).translate(nx, 0, nz));
  s.each(dragonEgg(0.16, tc.main, { x: nx + 0.16, y: top + 0.04, z: nz + 0.34, rz: -0.15 }), dragonEgg(0.15, O.coal, { x: nx - 0.12, y: top + 0.04, z: nz + 0.4, rx: 0.15 }));
  // One is kept warm by hand: it wears a knitted cap.
  s.add(put([turned([[0.115, 0], [0.12, 0.05], [0.09, 0.11], [0, 0.14]], '#5fa8d8', {}, 10, { sharp: 0 }), ball(0.035, T.white, { y: 0.15 }, 7)], { x: nx - 0.1, y: top + 0.24, z: nz + 0.45, rx: 0.2 }));
  // She sits behind them, chained, which nobody has told her.
  const back = nz - 0.24;
  s.add(ball(0.42, O.black, { x: nx, y: top + 0.36, z: back, sy: 1.05, sz: 0.95 }, 14), ball(0.32, O.stone, { x: nx, y: top + 0.32, z: back + 0.16, sy: 1.1, sz: 0.8 }, 12), ...[-1, 1].map((k) => pipe([[nx + k * 0.24, top + 0.4, back + 0.1], [nx + k * 0.38, top + 0.24, back + 0.32], [nx + k * 0.34, top + 0.12, back + 0.52]], 0.1, 0.06, O.black, { segs: 7, steps: 5 })));
  s.add(pipe([[nx + 0.2, top + 0.2, back - 0.2], [nx + 0.8, top - 0.1, back - 0.24], [1.22, y + 0.7, back + 0.1], [1.28, y + 0.36, back + 0.7], [1.0, y + 0.22, back + 1.2]], 0.2, 0.03, O.black, { segs: 8, steps: 14 }), put(spike(0.13, 0.26, tc.main, { sz: 0.35 }, 4), { x: 1.02, y: y + 0.2, z: back + 1.16, rx: PI / 2 - 0.1, ry: -0.8, order: 'YXZ' }));
  for (const k of [-1, 1]) s.add(put(wing(k, tc), { x: nx + k * 0.24, y: top + 0.6, z: back - 0.02 }));
  s.add(pipe([[nx, top + 0.6, back + 0.04], [nx, top + 0.94, back - 0.02], [nx, top + 1.16, back + 0.18]], 0.19, 0.13, O.black, { segs: 9, steps: 6 }), ...[0.5, 0.7, 0.9, 1.08].map((h, i) => put(spike(0.07, 0.17, tc.main, { sx: 0.3 }, 4), { x: nx, y: top + h, z: back - 0.2 + i * 0.02 + (i === 0 ? -0.14 : 0), rx: -1.1 + i * 0.22 })), hoop(0.2, 0.035, O.iron, { x: nx, y: top + 0.76, z: back + 0.0 }, 12, 5));
  s.move('bob', [nx, top + 1.2, back + 0.24], drakeHead(tc));
  s.add(chain([nx + 0.2, top + 0.72, back + 0.06], [1.24, y + 0.62, 0.3], O.iron, { sag: 0.2 }), rod(0.07, 0.66, O.timberDark, { x: 1.26, y: y + 0.33, z: 0.32 }, 7));
  // Leftovers.
  s.add(put(skull(0.3, { horns: true, jaw: false }), { x: 0.86, y: y + 0.14, z: 1.22, ry: -0.5, rx: -0.3 }), put(pipe([[0, 0, 0], [0.1, 0.12, 0], [0.1, 0.26, 0]], 0.025, 0.015, O.bone, { segs: 5, steps: 4 }), { x: 1.14, y, z: 1.2 }));
  brazier(s, -1.12, 1.12, y, 0.42);
  s.add(put(banner(0.42, 0.7, tc), { x: 0.92, y: y + 0.96, z: 0.72, rx: -0.2 }), rod(0.03, 0.98, O.timberDark, { x: 0.92, y: y + 0.49, z: 0.68 }, 6));
  flag(s, -1.36, 0.6, y, 1.7, tc, 1);
  s.fires([0.4, 1.4, 0.2], [-0.7, 1.0, -0.2], [0.1, 1.7, -0.5]);
  return s.done(2.9);
}

// ---- the Witch Hut ----------------------------------------------------------------------------------

function sanctum(tc) {
  const s = new Toy(3);
  const y = yard(s);
  const GREEN = '#7dff3c';
  // The hut stands on the legs of something large.
  const [hx, hz, lift] = [-0.5, -0.52, 0.62];
  for (const [i, j] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const at = [hx + i * 0.5, hz + j * 0.46];
    s.add(pipe([[at[0] - i * 0.1, y + lift + 0.06, at[1] - j * 0.08], [at[0] + i * 0.2, y + lift * 0.62, at[1] + j * 0.1], [at[0], y + 0.14, at[1]]], 0.1, 0.065, O.bone, { segs: 7, steps: 7 }), ...[-0.7, 0, 0.7].map((a) => put(horn(0.32, 0.055, 0.1, O.boneDark, { segs: 5, steps: 4 }), { rz: -PI / 2 + 0.5 }).rotateY(-Math.atan2(j, i) + a).translate(at[0], y + 0.12, at[1])));
  }
  const f = y + lift;
  s.add(box(1.5, PLATE, 1.42, O.timberDark, { x: hx, y: f, z: hz }, 0.02));
  const x0 = 2, x1 = 8, z0 = 2, z1 = 7;
  const g = f + PLATE;
  s.walls(x0, z0, x1, z1, 3, g, mix(O.timber, O.timberDark, '#6b4a7d', O.timberRed), (x, z, c) => z === z1 && ((x >= 4 && x <= 5) || (x === 7 && c === 1)));
  s.add(box(0.42, 3 * BRICK, 0.05, '#1c1420', { x: s.at(4.5), y: g, z: s.at(7) - 0.05 }), glowing(box(0.18, BRICK - 0.03, 0.05, GREEN, { x: s.at(7), y: g + BRICK + 0.015, z: s.at(7) }), box(0.3, 0.5, 0.03, '#4fae2a', { x: s.at(4.5), y: g + 0.02, z: s.at(7) - 0.01 })));
  s.each(...[0, 1, 2].map((i) => box(0.44, 0.07, 0.17, O.timberRed, { x: s.at(4.5), y: y + 0.14 + (2 - i) * 0.17, z: hz + 0.8 + i * 0.17 }, 0.012)));
  // A roof that has had a hard life: each storey leans another way.
  const e = g + 3 * BRICK;
  const [cx, cz] = [s.at(5), s.at(4.5)];
  s.add(box(1.5, 0.06, 1.34, O.timberDark, { x: cx, y: e, z: cz }, 0.02));
  const lean = (n, t) => { for (const q of s.pieces.slice(n)) put(q.translate(-cx, -t.from, -cz), { rz: t.rz, rx: t.rx || 0, x: cx + t.x, y: t.y, z: cz + (t.z || 0) }); };
  let n = s.pieces.length;
  spire(s, cx, cz, 0.98, 0.5, e, 0.62, 4, shingles(tc), { sag: 0.3, wide: 0.3, rough: 0.08 });
  lean(n, { from: e, rz: -0.06, x: 0, y: e + 0.03 });
  n = s.pieces.length;
  spire(s, cx, cz, 0.5, 0.2, e, 0.56, 3, shingles(tc, [2]), { sag: 0.2, wide: 0.3, rough: 0.06 });
  lean(n, { from: e, rz: -0.22, x: 0.03, y: e + 0.62 });
  n = s.pieces.length;
  spire(s, cx, cz, 0.21, 0.02, e, 0.46, 2, shingles(tc, []), { sag: 0.1, wide: 0.3 });
  lean(n, { from: e, rz: -0.62, x: 0.14, y: e + 1.14 });
  s.add(put(skull(0.3, { eyes: GREEN }), { x: cx, y: e + 0.16, z: cz + 0.98, rx: -0.65 }));
  s.add(pipe([[cx - 0.62, e + 0.1, cz - 0.3], [cx - 0.66, e + 0.6, cz - 0.3], [cx - 0.52, e + 0.86, cz - 0.3], [cx - 0.6, e + 1.12, cz - 0.3]], 0.085, 0.085, O.iron, { segs: 8, steps: 9 }));
  s.puffs(cx - 0.6, e + 1.25, cz - 0.3);
  // The cauldron in a claw of bones.
  const [px, pz, R] = [0.78, 0.5, 0.5];
  for (let i = 0; i < 4; i++) s.add(pipe([[0, y, 0.72], [0, y + 0.34, 0.78], [0, y + 0.78, 0.64], [0, y + 1.0, 0.44]], 0.085, 0.015, O.bone, { segs: 7, steps: 7 }).rotateY((i / 4) * TURN + 0.75).translate(px, 0, pz));
  for (let i = 0; i < 6; i++) s.add(put(rod(0.05, 0.42, i % 2 ? O.timber : O.timberRed, { rz: PI / 2, x: 0.2 }, 6), { y: 0.05 }).rotateY((i / 6) * TURN).translate(px, y, pz));
  s.add(flames(0.8).translate(px, y + 0.06, pz + 0.3), flames(0.7).translate(px - 0.26, y + 0.06, pz + 0.1), flames(0.7).translate(px + 0.26, y + 0.06, pz + 0.12));
  const wall = [[0, 0], [0.5, 0.03], [0.88, 0.3], [1, 0.62], [0.92, 0.94], [1.04, 1.0], [1.04, 1.08], [0.86, 1.08], [0.84, 0.94]].map(([a, b]) => [a * R, b * 0.62]);
  s.add(turned(wall, O.black, { x: px, y: y + 0.2, z: pz }, 20, { sharp: 0.5 }), ...[-1, 1].map((k) => put(hoop(0.1, 0.022, O.iron, {}, 10, 5), { x: px + k * R * 1.0, y: y + 0.66, z: pz, rz: PI / 2 - k * 0.3 })));
  const soup = y + 0.2 + 0.56;
  s.add(glowing(disc(R * 0.87, 0.02, GREEN, { x: px, y: soup, z: pz }, 18), ...[[0.18, 0.14, 0.085], [-0.2, 0.08, 0.07], [0.02, -0.22, 0.09]].map(([x, z, r]) => ball(r, '#c4ff8a', { x: px + x, y: soup + 0.02, z: pz + z }, 9))));
  s.move('spiny', [px, soup, pz], put([rod(0.028, 0.95, O.bone, { y: 0.5 }, 6), ...[-1, 1].map((k) => ball(0.05, O.bone, { x: k * 0.04, y: 0.98 }, 7))], { rz: -0.42, x: 0.08 }));
  s.move('bob', [px - 0.08, soup + 0.03, pz + 0.24], glowing(ball(0.1, '#c4ff8a', {}, 10)));
  s.places.brews.push([px, soup + 0.1, pz], [px - 0.2, soup + 0.1, pz + 0.2], [px + 0.2, soup + 0.1, pz - 0.1]);
  // Those who asked too many questions, and one who is being repainted.
  for (const [x, z, h, ry] of [[1.32, 1.3, 0.72, -0.3], [-1.32, 1.28, 0.8, 0.3]]) s.add(put(stake(h, 0.05, O.timberDark), { x, y, z }), put(skull(0.26, { horns: x < 0, eyes: GREEN }), { x, y: y + h + 0.02, z, ry, rx: -0.45, order: 'YXZ' }));
  s.add(put([turned([[0.09, 0], [0.12, 0.17], [0.1, 0.17], [0.09, 0.13], [0, 0.13]], T.steel, {}, 10), disc(0.1, 0.012, tc.main, { y: 0.135 }, 10), rod(0.014, 0.26, O.tan, { x: 0.05, y: 0.2, rz: -0.4 }, 5)], { x: -1.02, y, z: 1.34 }), put(ball(0.09, tc.main, { sz: 0.7, sy: 0.7 }, 8), { x: -1.36, y: y + 0.96, z: 1.24 }));
  // Bottles, crystals, a black cat asleep where it is warm.
  for (const [i, [x, z]] of [[0.02, 1.26], [0.22, 1.36], [-0.18, 1.38]].entries()) s.add(turned([[0.06, 0], [0.085, 0.03], [0.085, 0.13], [0.03, 0.19], [0.03, 0.25], [0, 0.25]], ['#9b5fe0', O.ember, '#46b7e8'][i], { x, y, z }, 9, { sharp: 0.3 }));
  for (const [x, z, h, r] of [[1.2, -1.1, 0.62, 0.13], [1.36, -0.92, 0.4, 0.1], [1.02, -1.3, 0.42, 0.1], [1.32, -1.32, 0.3, 0.08]]) s.add(glowing(put([turned([[r * 0.8, 0], [r, h * 0.7]], '#a45cff', {}, 6), turned([[r, h * 0.7], [0.005, h]], '#c79bff', {}, 6)], { x, y, z, rz: (x - 1.2) * -0.5, rx: (z + 1.1) * 0.5 })));
  s.places.runes.push([1.2, y + 0.6, -1.1]);
  s.add(put([ball(0.11, T.black, { y: 0.07, sx: 1.35, sy: 0.7 }, 10), ball(0.065, T.black, { x: 0.14, y: 0.09, z: 0.04 }, 9), ...[-1, 1].map((k) => spike(0.022, 0.05, T.black, { x: 0.14 + k * 0.035, y: 0.14, z: 0.04 }, 4)), pipe([[-0.12, 0.04, 0], [-0.17, 0.04, 0.1], [-0.04, 0.03, 0.15]], 0.022, 0.018, T.black, { segs: 5, steps: 5 })], { x: hx + 0.5, y: f + PLATE, z: hz + 0.62 }));
  s.add(put(banner(0.4, 0.62, tc), { x: s.at(2.4), y: e - 0.06, z: s.at(7) + 0.16, rx: -0.12 }));
  s.fires([-0.6, 1.7, -0.3], [0, 1.4, 0], [-0.9, 1.3, 0]);
  return s.done(3.0);
}

// ---- the Tar Rig ---------------------------------------------------------------------------------------

function oilplatform(tc) {
  const s = new Toy(3);
  const y = deck(s, { x0: -1.4, x1: 1.4, z0: -1.4, z1: 1.4 });
  // A derrick of four leaning trunks over the hole.
  const [hx, hz] = [-0.42, -0.36];
  const H = 2.05;
  const leg = (i, j, t) => [hx + i * (0.62 - 0.44 * t), y + H * t, hz + j * (0.62 - 0.44 * t)];
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.add(pipe([leg(i, j, 0), leg(i, j, 0.5), leg(i, j, 1.0)], 0.075, 0.055, O.timberDark, { segs: 6, steps: 2 }), box(0.28, 0.14, 0.28, O.black, { x: leg(i, j, 0)[0], y, z: leg(i, j, 0)[2] }, 0.03));
  for (const t of [0.3, 0.62, 0.94]) for (const [a, b] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[-1, -1], [1, -1]], [[-1, -1], [-1, 1]]]) { const [p, q] = [leg(...a, t), leg(...b, t)]; s.add(slab(Math.hypot(q[0] - p[0], q[2] - p[2]) + 0.14, 0.065, 0.065, O.timberRed, { x: (p[0] + q[0]) / 2, y: p[1], z: (p[2] + q[2]) / 2, ry: Math.atan2(-(q[2] - p[2]), q[0] - p[0]) })); }
  s.add(put(slab(1.06, 0.05, 0.05, O.timberRed, { rz: 0.52 }), { x: hx, y: y + H * 0.46, z: hz + 0.44 }), put(slab(1.06, 0.05, 0.05, O.timberRed, { rz: -0.52 }), { x: hx, y: y + H * 0.46, z: hz + 0.44 }));
  const top = y + H;
  s.add(box(0.72, 0.08, 0.72, O.timberDark, { x: hx, y: top, z: hz }, 0.02));
  const peak = spire(s, hx, hz, 0.56, 0.04, top + 0.06, 0.74, 4, shingles(tc), { sag: 0.4, wide: 0.3, rough: 0.06 });
  s.add(spike(0.05, 0.32, O.iron, { x: hx, y: peak - 0.04, z: hz }, 6), put(skull(0.36, { eyes: O.ember }), { x: hx, y: top + 0.06, z: hz + 0.52, rx: -0.6 }));
  // The well, its rod, and the beam that nods all day.
  s.add(turned([[0.3, 0], [0.26, 0.14], [0.17, 0.2], [0.17, 0.42], [0.21, 0.46], [0.21, 0.52], [0, 0.52]], O.iron, { x: hx, y, z: hz }, 14));
  s.places.stroke = 0.09;
  s.move('spin', [hx, y + 1.02, hz], rod(0.04, 1.0, T.steel, {}, 7), box(0.24, 0.1, 0.24, tc.main, { y: 0.42 }, 0.02), box(0.18, 0.08, 0.18, O.ironDark, { y: -0.3 }, 0.02));
  // Pipes to a tank of tar, and a chimney that burns what is left over.
  const [tx, tz] = [0.74, -0.7];
  s.round(tx, tz, 0.5, y, 3, 7, mix(O.coal, O.black, O.stone), { studs: false });
  s.add(turned([[0.52, 0], [0.54, 0.03], [0.54, 0.1], [0.44, 0.1], [0.43, 0.05]], tc.main, { x: tx, y: y + 3 * BRICK, z: tz }, 18), disc(0.44, 0.06, '#17130f', { x: tx, y: y + 3 * BRICK, z: tz }, 18), ...[[0.12, 0.08, 0.1], [-0.14, -0.06, 0.08]].map(([x, z, r]) => ball(r, '#17130f', { x: tx + x, y: y + 3 * BRICK + 0.05, z: tz + z, sy: 0.7 }, 9)), turned([[0.52, 0], [0.52, 0.08]], O.iron, { x: tx, y: y + 0.3, z: tz }, 18));
  s.add(pipe([[hx + 0.15, y + 0.3, hz], [0.1, y + 0.3, hz], [0.22, y + 0.36, hz - 0.06], [0.22, y + 0.72, tz + 0.1], [0.36, y + 0.86, tz]], 0.07, 0.07, O.iron, { segs: 8, steps: 14 }), hoop(0.085, 0.025, T.gold, { x: 0.02, y: y + 0.3, z: hz, rz: PI / 2 }, 9, 4));
  const [bx, bz] = [0.98, 0.52];
  s.add(turned([[0.2, 0], [0.13, 0.16], [0.1, 1.3], [0.16, 1.38], [0.16, 1.48], [0.09, 1.48], [0.09, 1.38], [0, 1.38]], O.black, { x: bx, y, z: bz }, 10), ...[0.5, 1.0].map((h) => turned([[0.135, 0], [0.135, 0.06]], O.iron, { x: bx, y: y + h, z: bz }, 10)), flames(1.35).translate(bx, y + 1.42, bz));
  s.places.torches.push([bx, y + 1.65, bz]);
  s.puffs(bx, y + 1.95, bz, 1);
  // Barrels; somebody off duty, or at least his boot.
  s.each(barrel(0.19, 0.38, { x: 0.12, y, z: 1.06 }, '#17130f'), barrel(0.19, 0.38, { x: 0.5, y, z: 1.14 }, '#17130f'), put(barrel(0.17, 0.36, {}), { x: 0.2, y: y + 0.17, z: 0.62, rz: PI / 2, ry: 0.4 }));
  s.add(pipe([[-1.05, y + 0.1, 1.0], [-1.18, y + 0.62, 1.3], [-1.34, y + 0.9, 1.72]], 0.026, 0.01, O.tan, { segs: 5, steps: 6 }), rod(0.006, 0.52, T.white, { x: -1.34, y: y + 0.64, z: 1.72 }, 3), put([rod(0.05, 0.13, O.timberRed, { y: 0.07 }, 8), pillow(0.1, 0.07, 0.17, 0.03, O.timberRed, { y: 0.01, z: 0.04 })], { x: -1.34, y: y + 0.26, z: 1.72, rx: 0.4 }));
  for (const [x, z] of [[-1.32, 1.32], [1.32, 1.32], [1.32, -1.32], [-1.32, -1.32]]) s.add(put(stake(0.5, 0.085, O.timberDark, { band: true }), { x, y: y - 0.02, z }));
  s.add(chain([1.32, y + 0.36, 1.32], [1.32, y + 0.36, -1.32], O.iron, { sag: 0.16 }));
  flag(s, -1.2, -1.2, y, 1.6, tc, 1.05);
  s.fires([0.7, 0.9, -0.6], [-0.3, 0.8, 0], [0.3, 0.5, 0.9]);
  return s.done(3.0);
}

export const yards = { shipyard, foundry, roost, sanctum, oilplatform };
