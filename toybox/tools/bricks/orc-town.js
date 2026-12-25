// The orcs' town: the Chieftain's Hall and its stronghold, the Hog Pen, the War Camp, the
// Saw Pit, the War Forge, the Spike Tower and the Palisade. Black stone, dark timber, iron,
// the bones of large animals, and the team's color on roofs and banners. What stands at the
// water or on a crag is in orc-yard.js.

import { O, axe, banner, barrel, batter, brazier, crownOf, drape, drum, flag, flames, hog, leanTo, masonry, palisade, platform, shingles, signOn, skull, stake, timbers, yard } from './orc-town-kit.js';
import { yards } from './orc-yard.js';
import { BRICK, PITCH, PLATE, T, TURN, Toy, ball, box, brick, chain, disc, glowing, hash, hoop, horn, knob, merge, pillow, pipe, put, rod, slab, spike, spire, turned, wedge } from './toy-kit.js';

const { sin, cos, PI, abs, max, min } = Math;

/** A square tower on studs x0..x1, z0..z1 with spiked battlements, and a pointed roof if `roof` is given. Returns its top. */
function keepTower(s, x0, z0, x1, z1, y, courses, { roof = null, bones = 0.5, seen = () => false } = {}) {
  s.walls(x0, z0, x1, z1, courses, y, masonry, seen);
  const top = y + courses * BRICK;
  const [cx, cz] = [s.at((x0 + x1) / 2), s.at((z0 + z1) / 2)];
  const [w, d] = [x1 - x0 + 1, z1 - z0 + 1];
  const floor = platform(s, x0, z0, x1, z1, top);
  // Corner posts with iron shoes.
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) s.add(box(0.13, courses * BRICK, 0.13, O.timberDark, { x: s.at(x) + (x === x0 ? -0.07 : 0.07), y, z: s.at(z) + (z === z0 ? -0.07 : 0.07) }, 0.02));
  crownOf(s, x0, z0, x1, z1, floor, { bones });
  if (!roof) return floor;
  const r = (min(w, d) * PITCH) / 2 - 0.09;
  s.add(box(2 * r, BRICK + 0.06, 2 * r, O.timber, { x: cx, y: floor, z: cz }, 0.02));
  const peak = spire(s, cx, cz, r + 0.13, 0.04, floor + BRICK, roof.h, roof.rows || 4, roof.color, { rough: 0.07, wide: 0.3 });
  s.add(spike(0.06, 0.34, O.iron, { x: cx, y: peak - 0.05, z: cz }, 6), ball(0.06, O.iron, { x: cx, y: peak, z: cz }, 8));
  return peak;
}

/** A steep roof about cx whose ridge runs from z0 to z1; `half` wide to each side. Returns its ridge. */
function longRoof(s, cx, half, z0, z1, y, h, rows, tc, { wide = 0.32 } = {}) {
  const color = shingles(tc, []);
  const n = max(1, Math.round((z1 - z0) / wide));
  const d = (z1 - z0) / n;
  for (const side of [-1, 1]) s.add(wedge(side > 0 ? [[0, 0], [half - 0.06, 0], [0, h - 0.05]] : [[0, 0], [0, h - 0.05], [0.06 - half, 0]], z1 - z0 - 0.06, O.timberDark).translate(cx, y, (z0 + z1) / 2));
  for (let k = 0; k < rows; k++) for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
    const luck = hash(k * 43 + i * 9 + side * 3);
    if (k > 0 && luck < 0.06) continue;
    const [a, b] = [half * (1 - k / rows) + 0.09 * (luck - 0.2), half * (1 - (k + 1) / rows)];
    const H = h / rows;
    const lift = 0.035 + 0.03 * hash(i * 3 + k * 5);
    const out = [[a, 0], [a, lift], [b, H + 0.02], [max(0, b - 0.08), H + 0.02], [max(0, b - 0.08), H - 0.04]];
    s.add(wedge(side > 0 ? out : out.map(([q, r]) => [-q, r]).reverse(), d - 0.01, color(k, i, side + 1)).translate(cx, y + k * H, z0 + (i + 0.5) * d));
  }
  return y + h;
}
/** Cloth in the team's color over such a roof at z, `w` wide, with the sign on both sides. */
function overRidge(s, cx, half, z, y, h, w, tc) {
  const tilt = Math.atan2(h, half);
  for (const k of [-1, 1]) {
    s.add(drape([0, 0.2, 0.4, 0.6, 0.8, 0.98, 1.06].map((q) => [cx + k * half * min(q, 1.02), y + h * (1 - min(q, 1.02)) + 0.09 - (q > 1 ? 0.14 : 0), z]), w, tc, [0, 0, 1]));
    s.add(signOn(w * 0.09, 0, 0, 0, 0).rotateZ(-k * tilt).translate(cx + k * half * 0.52, y + h * 0.48 + 0.12, z));
  }
}

function townhall(tc, keep = false) {
  const s = new Toy(4);
  const y = yard(s, (x, z) => z >= 15 && x >= 5 && x < 15, (x, z) => x === 5 && z >= 5 && z < 15 ? false : x >= 5 && x < 15 && z >= 5 && z < 15);
  const C = keep ? 7 : 5;
  const [front, cz] = [s.at(14) + PITCH / 2, s.at(9)];
  // The hall itself, with a gate that a troll fits through.
  const gate = (x, z, c) => z === 14 && x >= 8 && x <= 11 && c < 4;
  batter(s, 4, 3, 15, 14, y, masonry, (x, z) => z > 14 && x > 6 && x < 13);
  s.walls(4, 3, 15, 14, C, y, masonry, gate);
  const top = y + C * BRICK;
  s.add(box(0.84, 4 * BRICK, 0.05, '#160d0c', { y, z: front - 0.22 }), glowing(box(0.7, 0.3, 0.03, O.lava, { y: y + 0.02, z: front - 0.19 })));
  s.each(...[-0.27, -0.09, 0.09, 0.27].map((x) => put(rod(0.024, 0.98, O.iron, { y: 0.49 }, 6), { x, y: y + 0.05, z: front - 0.08 })), slab(0.8, 0.05, 0.05, O.iron, { y: y + 0.42, z: front - 0.08 }), slab(0.8, 0.05, 0.05, O.iron, { y: y + 0.78, z: front - 0.08 }));
  s.add(pillow(1.1, 0.2, 0.26, 0.04, O.timberDark, { y: y + 4 * BRICK + 0.06, z: front + 0.03 }));
  // Tusks for a gateway, and what they came from.
  for (const k of [-1, 1]) s.add(put(horn(1.42, 0.15, -k * 0.44, O.bone, { segs: 9, steps: 9 }), { x: k * 0.66, y, z: front + 0.16, rx: 0.08 }), box(0.32, 0.16, 0.32, O.black, { x: k * 0.66, y, z: front + 0.16 }, 0.03));
  // Two towers in front.
  const T0 = C + (keep ? 1 : 1);
  for (const k of [0, 1]) {
    const x0 = k ? 14 : 1;
    batter(s, x0, 12, x0 + 4, 16, y, masonry, (x, z) => (k ? x < 14 : x > 5));
    s.walls(x0, 12, x0 + 4, 16, T0, y, masonry);
    const t = y + T0 * BRICK;
    const floor = platform(s, x0, 12, x0 + 4, 16, t);
    crownOf(s, x0, 12, x0 + 4, 16, floor, { bones: 0.62 });
    brazier(s, s.at(x0 + 2), s.at(14), floor, 0.3, 1.25);
    s.add(put(banner(0.62, 1.05, tc), { x: s.at(x0 + 2), y: t - 0.14, z: s.at(16) + PITCH / 2 + 0.05, rx: -0.12 }));
  }
  s.add(put(skull(keep ? 0.92 : 0.78, { eyes: O.ember }), { y: top + (keep ? 0.3 : 0.24), z: front + 0.12, rx: -0.66 }));
  // Behind: a black chimney, wood for the winter, and what the washing left.
  s.add(...[0, 1, 2].map((i) => brick(2, 2, 3, [O.black, O.coal, O.black][i], s.at(17.5), y + i * BRICK, s.at(4.5), { studs: false })), brick(3, 3, 1, O.stone, s.at(17.5), y + 3 * BRICK, s.at(4.5), { studs: false }));
  s.add(turned([[0.19, 0], [0.15, 0.7], [0.19, 0.76], [0.19, 0.84], [0.12, 0.84], [0.12, 0.7], [0, 0.7]], O.black, { x: s.at(17.5), y: y + 3 * BRICK + PLATE, z: s.at(4.5) }, 10), glowing(disc(0.12, 0.02, O.lava, { x: s.at(17.5), y: y + 3 * BRICK + PLATE + 0.72, z: s.at(4.5) }, 10)));
  s.puffs(s.at(17.5), y + 1.75, s.at(4.5), 1);
  palisade(s, [s.at(0.3), s.at(0.3)], [s.at(0.3), s.at(10)], y, 0.86);
  palisade(s, [s.at(1.6), s.at(0.3)], [s.at(18.7), s.at(0.3)], y, 0.86);
  palisade(s, [s.at(18.7), s.at(1.4)], [s.at(18.7), s.at(10)], y, 0.86);
  // One sock.
  s.add(chain([s.at(0.3), y + 0.8, s.at(9.6)], [s.at(3.4), y + 0.98, s.at(9.2)], O.rope, { sag: 0.05, r: 0.02, thick: 0.007 }), put([slab(0.09, 0.2, 0.035, '#e7e2d2', { y: -0.1 }), slab(0.17, 0.08, 0.035, '#e7e2d2', { x: 0.04, y: -0.22 }), slab(0.094, 0.035, 0.038, tc.main, { y: -0.03 })], { x: s.at(1.9), y: y + 0.85, z: s.at(9.4) }));
  s.add(put(axe(1.05), { x: s.at(17.6), y, z: s.at(9.6), rx: -0.2, rz: 0.12 }), put(barrel(0.17, 0.34), { x: s.at(17.2), y, z: s.at(7.8) }));
  let height = 3.1;
  if (!keep) {
    // A long roof with ribs over it.
    s.add(box(12 * PITCH + 0.06, PLATE, 12 * PITCH + 0.06, O.timberDark, { y: top, z: s.at(8.5) }, 0.02));
    const [z0, z1] = [s.at(3) - 0.2, s.at(14) + 0.02];
    const eaves = top + PLATE;
    s.add(wedge([[-1.12, 0], [1.12, 0], [0, 1.02]], 0.1, O.timber).translate(0, eaves, z1 - 0.1), wedge([[-1.12, 0], [1.12, 0], [0, 1.02]], 0.1, O.timber).translate(0, eaves, z0 + 0.12));
    const ridge = longRoof(s, 0, 1.34, z0, z1, eaves - 0.04, 1.12, 5, tc);
    overRidge(s, 0, 1.34, z0 + (z1 - z0) * 0.31, eaves - 0.04, 1.12, 0.66, tc);
    overRidge(s, 0, 1.34, z0 + (z1 - z0) * 0.69, eaves - 0.04, 1.12, 0.66, tc);
    for (let i = 0; i < 5; i++) s.add(slab(0.15, 0.13, 0.49, O.timberDark, { y: ridge + 0.02, z: z0 + 0.25 + i * 0.5 }, 0.02));
    for (const z of [0.12, 0.5, 0.88].map((q) => z0 + (z1 - z0) * q)) for (const k of [-1, 1]) s.add(pipe([[k * 1.5, eaves - 0.34, z], [k * 1.42, eaves + 0.3, z], [k * 0.8, ridge - 0.26, z], [k * 0.1, ridge + 0.36, z]], 0.085, 0.02, O.bone, { segs: 7, steps: 9 }));
    s.add(put(horn(0.8, 0.1, 0.1, O.bone), { x: 0, y: ridge, z: z1 - 0.06, ry: -PI / 2, rx: 0.3 }));
    flag(s, 0, z0 + 0.1, ridge, 0.95, tc, 1.15);
    s.fires([-0.9, 1.9, 0.2], [0.8, 2.1, -0.6], [-1.4, 1.7, 1.0], [0.3, 2.5, -0.2]);
  } else {
    // The stronghold: a court full of spikes round a great tower.
    for (let z = 3; z < 15; z += 2) for (let x = 4; x < 16; x += 4) s.block(x, z, 4, 2, 1, [O.stone, O.coal, O.darkTan, O.stone, O.moss][Math.floor(hash(x * 3 + z) * 5)], top);
    crownOf(s, 4, 3, 15, 14, top + PLATE, { bones: 0 });
    const peak = keepTower(s, 6, 5, 13, 12, top + PLATE, 4, { roof: { h: 1.35, rows: 6, color: shingles(tc, [1, 2]) }, bones: 0.7, seen: (x, z, c) => z === 12 && (x === 8 || x === 11) && c === 2 });
    s.add(...[8, 11].map((x) => glowing(box(0.16, 0.2, 0.03, O.lava, { x: s.at(x), y: top + PLATE + 2 * BRICK + 0.02, z: s.at(12) - 0.02 }))));
    s.add(put(banner(0.8, 0.86, tc), { y: top + PLATE + 4 * BRICK - 0.08, z: s.at(12) + PITCH / 2 + 0.06, rx: -0.1 }));
    for (const k of [-1, 1]) keepTower(s, k < 0 ? 2 : 14, 2, k < 0 ? 5 : 17, 5, y, C + 2, { roof: { h: 0.86, rows: 4, color: shingles(tc) }, bones: 0.4 });
    // Lava runs in the seams of its foot.
    s.add(...[[-1.72, 0.3], [-1.72, -0.35], [1.72, 0.3], [1.72, -0.35]].map(([x, z]) => glowing(box(0.12, 0.1, 0.44, O.lava, { x: x * 0.98, y, z }))));
    height = peak + 0.3;
    s.fires([-0.6, 2.3, 0.7], [0.8, 2.6, -0.4], [-1.5, 2.2, 1.0], [0, 3.6, 0]);
  }
  // A cage swings from the right tower, open, with the door bitten off.
  const [bx, by, bz] = [s.at(18.4) + 0.06, y + (T0 - 1) * BRICK, s.at(17)];
  s.add(slab(0.09, 0.09, 0.62, O.timberDark, { x: s.at(16.6), y: by, z: bz + 0.1 }));
  s.move('swing', [s.at(16.6), by, bz + 0.34], chain([0, 0, 0], [0, -0.42, 0], O.iron), put([disc(0.15, 0.03, O.iron, {}, 9), disc(0.15, 0.03, O.iron, { y: 0.32 }, 9), ...[0, 1, 2, 3, 4].map((i) => rod(0.012, 0.32, O.iron, { x: sin(i * 1.05 + 1) * 0.13, y: 0.17, z: cos(i * 1.05 + 1) * 0.13 }, 4)), put(skull(0.17, { horns: false, jaw: false }), { y: 0.12 })], { y: -0.77 }));
  return s.done(height);
}

function farm(tc) {
  const s = new Toy(2);
  const y = yard(s, (x, z) => z >= 5, (x, z) => z < 5);
  // The sty: field stones below, timber above.
  s.walls(0, 0, 9, 4, 1, y, masonry, (x, z) => z === 4 && x >= 3 && x <= 6);
  s.walls(0, 0, 9, 4, 2, y + BRICK, timbers, (x, z) => z === 4 && x >= 3 && x <= 6);
  const top = y + 3 * BRICK;
  s.add(box(0.8, 0.7, 0.04, '#1c110c', { y, z: s.at(4) - 0.06 }), box(1.96, 0.05, 0.96, O.timberDark, { y: top, z: s.at(2) }));
  // Its roof falls to the front, so that everybody sees whose hogs these are.
  const [z0, z1, h] = [s.at(0) - 0.12, s.at(4) + 0.3, 0.6];
  leanTo(s, 0, 2.1, z0, z1, top - 0.06, h, 4, tc);
  s.add(box(2.0, 0.42, 0.07, O.timber, { y: top, z: s.at(0) - 0.05 }), slab(2.24, 0.11, 0.13, O.timberDark, { y: top + h - 0.02, z: z0 }));
  for (const k of [-1, 1]) s.add(put(horn(0.62, 0.075, -k * 0.2, O.bone), { x: k * 1.0, y: top + h - 0.06, z: z0 }), put(horn(0.42, 0.055, -k * 0.12, O.bone), { x: k * 0.94, y: top - 0.04, z: z1 - 0.1, rx: 0.5 }));
  s.add(put(skull(0.4, { horns: true }), { y: top + 0.14, z: z1 - 0.02, rx: -0.7 }));
  // Fence and mud.
  for (const [x, z] of [[0, 5.6], [0, 7.6], [0, 9], [2.6, 9], [6.4, 9], [9, 9], [9, 7.6], [9, 5.6]]) s.add(put(stake(0.44, 0.062, hash(x + z) < 0.5 ? O.timber : O.timberRed), { x: s.at(x), y, z: s.at(z) }));
  for (const h1 of [0.15, 0.29]) s.add(slab(0.05, 0.05, 0.72, O.timberRed, { x: s.at(0), y: y + h1, z: s.at(7.2) }), slab(0.05, 0.05, 0.72, O.timberRed, { x: s.at(9), y: y + h1, z: s.at(7.2) }), slab(0.54, 0.05, 0.05, O.timberRed, { x: s.at(1.3), y: y + h1, z: s.at(9) }), slab(0.54, 0.05, 0.05, O.timberRed, { x: s.at(7.7), y: y + h1, z: s.at(9) }));
  s.add(turned([[0.36, 0], [0.33, 0.045], [0, 0.05]], '#4a3222', { x: 0.05, y: y + 0.002, z: 0.52, sx: 1.7, sy: 0.7 }, 14));
  s.add(hog({ x: -0.42, y, z: 0.42, ry: 0.5 }));
  // The other one plays soldier.
  s.move('bob', [0.42, y + 0.03, 0.44], hog({ ry: -0.45 }, '#75543f'), put([turned([[0.15, 0], [0.14, 0.09], [0.08, 0.15], [0, 0.17]], T.steel, {}, 10, { sharp: 0 }), spike(0.03, 0.12, T.gold, { y: 0.15 }, 6)], { x: -0.13, y: 0.36, z: 0.26, rx: 0.15 }));
  s.add(slab(0.5, 0.1, 0.2, O.timber, { x: 0.0, y: y + 0.06, z: 0.82 }), slab(0.42, 0.03, 0.13, O.straw, { x: 0.0, y: y + 0.11, z: 0.82 }));
  s.puffs(0.7, top + h + 0.1, -0.7);
  return s.done(1.6);
}

function barracks(tc) {
  const s = new Toy(3);
  const y = yard(s, (x, z) => z >= 9 && x >= 4 && x < 10, (x, z) => x > 1 && x < 10 && z > 0 && z < 9);
  const [cx, cz, R] = [-0.22, -0.4, 0.96];
  // A round hall under a ring of ribs.
  const door = (a) => abs(a) < 0.42;
  s.round(cx, cz, R + 0.1, y, 1, 10, masonry, { hole: door, studs: false });
  s.round(cx, cz, R, y + BRICK, 3, 9, timbers, { hole: (a, c) => door(a) && c < 2, studs: false });
  const eaves = y + 4 * BRICK;
  s.add(put([box(0.74, 0.74, 0.05, '#170e0b', { z: R - 0.2 }), glowing(box(0.6, 0.12, 0.03, O.lava, { y: 0.02, z: R - 0.16 }))], { x: cx, y, z: cz }));
  const peak = s.tiles(cx, cz, R + 0.34, 0.24, eaves - 0.05, 0.95, 5, 14, shingles(tc, [1]), 0.07);
  s.add(turned([[0.27, 0], [0.24, 0.1], [0.13, 0.16], [0.13, 0.05], [0, 0.05]], O.timberDark, { x: cx, y: peak - 0.04, z: cz }, 12));
  s.puffs(cx, peak + 0.15, cz);
  for (let i = 0; i < 7; i++) {
    const a = ((i + 0.5) / 7) * TURN + PI;
    s.add(pipe([[0, y, R + 0.28], [0, y + 0.7, R + 0.46], [0, eaves + 0.55, R + 0.06], [0, peak + 0.42, 0.42]], 0.1, 0.02, O.bone, { segs: 7, steps: 10 }).rotateY(a).translate(cx, 0, cz));
  }
  s.add(put(skull(0.52, { eyes: O.ember }), { x: cx, y: eaves + 0.06, z: cz + R + 0.3, rx: -0.65 }));
  for (const k of [-1, 1]) s.add(put(banner(0.36, 0.68, tc), { x: cx + k * 0.68, y: eaves - 0.02, z: cz + 0.86, ry: k * 0.62, rx: -0.1, order: 'YXZ' }));
  // The wolf pit: somebody is awake down there.
  const [wx, wz] = [0.96, 0.86];
  for (let i = 0; i < 9; i++) s.add(put(box(0.3, 0.2, 0.18, masonry(1, i), {}, 0.03), { z: 0.44 }).rotateY((i / 9) * TURN).translate(wx, y, wz));
  s.add(disc(0.4, 0.03, '#0f0b0e', { x: wx, y, z: wz }, 16), glowing(...[[-0.13, -0.08], [-0.02, -0.08], [0.12, 0.12], [0.22, 0.1]].map(([x, z]) => ball(0.032, '#ffd23a', { x: wx + x, y: y + 0.04, z: wz + z, sy: 0.6 }, 7))));
  s.add(...[-0.24, -0.08, 0.08, 0.24].map((x) => rod(0.022, 2 * Math.sqrt(0.46 ** 2 - x * x), O.iron, { x: wx + x, y: y + 0.21, z: wz, rx: PI / 2 }, 6)), ...[-0.15, 0.15].map((z) => slab(0.84, 0.025, 0.05, O.iron, { x: wx, y: y + 0.225, z: wz + z })));
  s.add(put([turned([[0.12, 0], [0.09, 0.08], [0.075, 0.08], [0.07, 0.03], [0, 0.03]], tc.main, {}, 12), slab(0.13, 0.03, 0.04, O.bone, { y: 0.08, rz: 0.4 }), ...[-1, 1].map((k) => ball(0.026, O.bone, { x: k * 0.065, y: 0.08 + k * 0.028 }, 6))], { x: 0.5, y, z: 1.28 }));
  // Drums, axes, and the one that never hits back.
  s.add(drum(0.27, 0.34, tc, { x: -1.08, y, z: 0.98 }), put([rod(0.02, 0.34, O.tan, { rz: 1.2 }, 5), ball(0.05, O.bone, { x: 0.16, y: 0.06 }, 7)], { x: -1.05, y: y + 0.42, z: 0.98, ry: 0.6 }), drum(0.18, 0.26, tc, { x: -0.72, y, z: 1.24 }));
  s.add(slab(0.7, 0.05, 0.05, O.timberDark, { x: 1.14, y: y + 0.5, z: -0.62, ry: PI / 2 - 0.2 }), ...[-1, 1].map((k) => rod(0.035, 0.62, O.timberDark, { x: 1.14 + k * 0.07, y: y + 0.3, z: -0.62 + k * 0.34 }, 6)));
  s.each(...[-0.22, 0, 0.22].map((q, i) => put(i === 1 ? merge(rod(0.024, 0.95, O.timberRed, { y: 0.47 }, 6), spike(0.055, 0.24, T.steel, { y: 0.94, sz: 0.4 }, 4)) : axe(0.82), { x: 1.2 + q * 0.2, y, z: -0.62 + q, ry: PI / 2 - 0.2, rx: -0.08 })));
  s.move('swing', [1.06, y + 0.02, 0.06], rod(0.035, 0.62, O.timber, { y: 0.31 }, 7), pillow(0.24, 0.34, 0.19, 0.07, O.straw, { y: 0.44 }), rod(0.03, 0.56, O.timber, { y: 0.52, rz: PI / 2 }, 6), ball(0.105, O.straw, { y: 0.71 }, 9), turned([[0.13, 0], [0.105, 0.13], [0, 0.13]], T.steelDark, { y: 0.74, rz: 0.12 }, 10), ...[-1, 1].map((k) => ball(0.018, T.black, { x: k * 0.036, y: 0.72, z: 0.1 }, 5)), pipe([[-0.05, 0.675, 0.095], [0, 0.655, 0.105], [0.05, 0.675, 0.095]], 0.009, 0.009, T.black, { segs: 4, steps: 4 }));
  palisade(s, [-1.38, 0.55], [-1.38, -1.35], y, 0.72);
  palisade(s, [-1.2, -1.4], [1.36, -1.4], y, 0.72);
  brazier(s, 0.42, 0.98, y, 0.4);
  flag(s, 1.34, -1.2, y, 1.75, tc, 1);
  return s.done(2.5);
}

/** A saw blade as big as a cart wheel, looking to +Z. */
const sawBlade = (r) => merge(turned([[r * 0.9, -0.014], [r * 0.9, 0.014], [r * 0.2, 0.02], [r * 0.2, 0.05], [0, 0.05]], T.steel, { rx: PI / 2 }, 24, { sharp: 0.95 }), turned([[0, 0.05], [r * 0.2, 0.05], [r * 0.2, 0.02], [r * 0.9, 0.014]], T.steel, { rx: -PI / 2 }, 24, { sharp: 0.95 }), ...Array.from({ length: 18 }, (_, i) => put(wedge([[-0.075 * r * 2, 0], [0.075 * r * 2, 0], [0.09 * r * 2, 0.17 * r]], 0.026, T.steel), { y: r * 0.87 }).rotateZ((i / 18) * TURN)), disc(r * 0.12, 0.13, O.ironDark, { rx: PI / 2, z: -0.065 }, 8), ...[0, 1, 2].map((i) => slab(r * 0.12, r * 0.5, 0.032, tc0, { rz: (i * TURN) / 3 + 0.3, x: -sin((i * TURN) / 3 + 0.3) * r * 0.5, y: cos((i * TURN) / 3 + 0.3) * r * 0.5 }, 0)));
const tc0 = O.iron;
/** A trunk along X with pale ends. */
const trunk = (L, r, t = {}, color = O.timberRed) => put([rod(r, L, color, { rz: PI / 2 }, 10), ...[-1, 1].map((k) => disc(r * 0.86, 0.012, O.cut, { x: (k * L) / 2, rz: (-k * PI) / 2 }, 10)), ...[-1, 1].map((k) => disc(r * 0.45, 0.016, O.tan, { x: (k * L) / 2, rz: (-k * PI) / 2 }, 8))], t);

function lumbermill(tc) {
  const s = new Toy(3);
  const y = yard(s, (x, z) => z >= 8 && x < 12, (x, z) => z > 1 && z < 6 && x > 1 && x < 9);
  // An open shed on trunks, its roof falling to the front.
  const [x0, x1, z0, z1] = [-1.3, 0.72, -1.3, 0.12];
  for (const [x, z, h] of [[x0, z0, 1.62], [x1, z0, 1.62], [x0, z1, 1.12], [x1, z1, 1.12], [(x0 + x1) / 2, z0, 1.62]]) s.add(rod(0.085, h, O.timber, { x, y: y + h / 2, z }, 8), box(0.26, 0.1, 0.26, O.stone, { x, y, z }, 0.02));
  s.walls(1, 1, 9, 1, 3, y, timbers);
  s.add(slab(2.3, 0.1, 0.1, O.timberDark, { x: -0.29, y: y + 1.12, z: z1 }), slab(2.3, 0.1, 0.1, O.timberDark, { x: -0.29, y: y + 1.62, z: z0 }));
  leanTo(s, -0.29, 2.4, z0 - 0.26, z1 + 0.22, y + 1.1, 0.68, 5, tc, { straps: 4 });
  s.add(slab(2.5, 0.12, 0.14, O.timberDark, { x: -0.29, y: y + 1.8, z: z0 - 0.24 }));
  for (const k of [-1, 1]) s.add(pipe([[-0.29 + k * 1.24, y + 0.98, z1 + 0.34], [-0.29 + k * 1.24, y + 1.36, z1 - 0.4], [-0.29 + k * 1.24, y + 1.82, z0 - 0.02], [-0.29 + k * 1.2, y + 2.3, z0 + 0.1]], 0.085, 0.02, O.bone, { segs: 7, steps: 9 }));
  s.add(put(skull(0.42), { x: -0.29, y: y + 1.84, z: z0 + 0.06, rx: -0.7 }));
  // The saw and its supper.
  const [bx, bz] = [0.24, 0.66];
  s.each(...[-0.92, -0.2, 0.52].map((x) => put([slab(0.09, 0.44, 0.5, O.timberDark, { y: 0.2 }), slab(0.13, 0.09, 0.66, O.timber, { y: 0.42 })], { x: bx + x, y, z: bz })));
  s.add(trunk(1.42, 0.24, { x: bx - 0.66, y: y + 0.7, z: bz }), slab(0.62, 0.03, 0.03, '#2a1a10', { x: bx - 0.2, y: y + 0.935, z: bz }));
  s.add(put(box(0.86, 0.09, 0.42, O.cut, {}, 0.01), { x: bx + 0.66, y: y + 0.47, z: bz }), put(box(0.8, 0.09, 0.4, O.tan, {}, 0.01), { x: bx + 0.68, y: y + 0.57, z: bz, ry: 0.06 }));
  s.add(slab(0.09, 1.0, 0.09, O.ironDark, { x: bx + 0.12, y: y + 0.5, z: bz - 0.36 }), slab(0.09, 1.0, 0.09, O.ironDark, { x: bx + 0.12, y: y + 0.5, z: bz + 0.36 }), rod(0.035, 0.84, O.iron, { x: bx + 0.12, y: y + 0.86, z: bz, rx: PI / 2 }, 7));
  s.move('spin', [bx + 0.12, y + 0.86, bz], sawBlade(0.6));
  // Trunks that wait, held by a chain, and a bird that thinks this is a tree.
  const heap = [[1.12, -0.95, 0], [1.12, -0.62, 0], [1.12, -0.29, 0], [1.12, -0.79, 1], [1.12, -0.46, 1], [1.12, -0.62, 2]];
  s.each(...heap.map(([x, z, r], i) => trunk(1.0, 0.165, { x: x - 0.12, y: y + 0.165 + r * 0.285, z, ry: (hash(i) - 0.5) * 0.06 }, [O.timberRed, O.timber, O.timberRed][i % 3])));
  s.add(put([hoop(0.1, 0.035, O.straw, { y: 0.02 }, 10, 5), ball(0.075, '#4b77b8', { y: 0.07, sz: 1.3 }, 9), ball(0.052, '#4b77b8', { y: 0.15, z: 0.06 }, 8), spike(0.02, 0.06, T.orange, { y: 0.15, z: 0.1, rx: PI / 2 }, 5)], { x: 0.8, y: y + 0.9, z: -0.62, ry: 0.4 }));
  s.add(turned([[0.36, 0], [0.18, 0.12], [0, 0.2]], O.cut, { x: bx + 0.2, y, z: bz + 0.52 }, 12, { sharp: 0 }), turned([[0.22, 0], [0.1, 0.09], [0, 0.13]], O.straw, { x: bx - 0.25, y, z: bz + 0.6 }, 10, { sharp: 0 }));
  s.add(put([turned([[0.17, 0], [0.18, 0.2], [0.17, 0.26], [0, 0.26]], O.timberRed, {}, 10), put(axe(0.72), { x: 0.05, y: 0.2, rz: -0.55 })], { x: 1.2, y, z: 1.12 }));
  flag(s, -1.3, 1.2, y, 1.5, tc, 1);
  s.places.forge = [bx + 0.05, y + 0.95, bz + 0.1];
  return s.done(2.3);
}

function blacksmith(tc) {
  const s = new Toy(3);
  const y = yard(s, (x, z) => z >= 9 && x > 3 && x < 11, (x, z) => x < 10 && z < 9);
  // The forge: black stone, and a hearth like the mouth of a mountain.
  const mouth = (x, z, c) => z === 8 && x >= 3 && x <= 7 && c < 3;
  batter(s, 1, 1, 9, 8, y, masonry, (x, z) => (z > 8 && x > 1.6 && x < 8.4) || x < 1);
  s.walls(1, 1, 9, 8, 5, y, masonry, mouth);
  const front = s.at(8) + PITCH / 2;
  const mx = s.at(5);
  s.add(box(1.0, 3 * BRICK, 0.06, '#1b0c08', { x: mx, y, z: front - 0.34 }), glowing(box(0.94, 0.36, 0.26, O.lava, { x: mx, y, z: front - 0.18 }, 0.04), ...[[-0.3, 0.36, 0.1], [0.05, 0.36, 0.13], [0.3, 0.34, 0.09]].map(([x, h, r]) => ball(r, O.ember, { x: mx + x, y: y + h, z: front - 0.15 }, 8))), flames(1.15).translate(mx - 0.2, y + 0.36, front - 0.18), flames(1.0).translate(mx + 0.2, y + 0.36, front - 0.16));
  for (let i = 0; i < 5; i++) s.add(put(spike(0.085, 0.24, O.iron, {}, 4), { x: mx + (i - 2) * 0.2, y: y + 3 * BRICK + 0.02, z: front + 0.02, rx: PI }));
  for (const k of [-1, 1]) s.add(put(horn(1.05, 0.11, -k * 0.34, O.bone, { steps: 8 }), { x: mx + k * 0.66, y, z: front + 0.12, rx: 0.1 }));
  const top = y + 5 * BRICK;
  s.add(put(skull(0.5, { eyes: O.lava }), { x: mx, y: top - 0.12, z: front + 0.16, rx: -0.65 }));
  // Roof with four sides; the chimney goes right through it.
  s.add(box(1.92, PLATE, 1.72, O.timberDark, { x: mx, y: top, z: s.at(4.5) }, 0.02));
  const peak = spire(s, mx, s.at(4.5), 1.12, 0.36, top + PLATE - 0.02, 0.72, 4, shingles(tc), { sag: 0.3, rough: 0.08, wide: 0.32 });
  for (let i = 0; i < 4; i++) {
    const r = 0.36 - i * 0.02;
    s.add(box(2 * r, BRICK - 0.006, 2 * r, [O.black, O.coal, O.black, O.stone][i], { x: mx, y: peak - 0.1 + i * BRICK, z: s.at(4.5) }, 0.02));
  }
  const chim = peak - 0.1 + 4 * BRICK;
  s.add(box(0.76, 0.1, 0.76, O.iron, { x: mx, y: chim, z: s.at(4.5) }, 0.02), glowing(disc(0.24, 0.03, O.lava, { x: mx, y: chim + 0.1, z: s.at(4.5) }, 12)), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => put(horn(0.36, 0.055, -0.1, O.iron, { segs: 6, steps: 4 }), { x: mx + i * 0.31, y: chim + 0.08, z: s.at(4.5) + j * 0.31, ry: Math.atan2(-j, i) })));
  s.puffs(mx, chim + 0.3, s.at(4.5), 1);
  // Lava runs off into a trough of its own.
  s.add(glowing(box(0.2, 0.06, 0.5, O.lava, { x: mx + 0.0, y: y + 0.0, z: front + 0.18 })), box(0.09, 0.12, 0.56, O.black, { x: mx - 0.15, y, z: front + 0.2 }), box(0.09, 0.12, 0.56, O.black, { x: mx + 0.15, y, z: front + 0.2 }));
  s.add(box(0.62, 0.14, 0.42, O.black, { x: mx, y, z: front + 0.66 }, 0.03), glowing(box(0.5, 0.02, 0.3, O.ember, { x: mx, y: y + 0.135, z: front + 0.66 }, 0.004)));
  // Anvil and the hammer over it.
  const [ax, az] = [0.94, 0.5];
  s.add(turned([[0.27, 0], [0.28, 0.24], [0, 0.24]], O.timberRed, { x: ax, y, z: az }, 12), put([slab(0.34, 0.1, 0.26, O.iron, { y: 0.05 }), slab(0.18, 0.12, 0.16, O.iron, { y: 0.15 }), slab(0.62, 0.15, 0.28, O.iron, { y: 0.28 }), spike(0.09, 0.26, O.iron, { x: 0.3, y: 0.29, rz: -PI / 2 }, 7), glowing(slab(0.42, 0.03, 0.06, O.ember, { y: 0.37, ry: 0.3 }))], { x: ax, y: y + 0.24, z: az, ry: -0.25 }));
  s.add(slab(0.12, 1.5, 0.12, O.timberDark, { x: 1.36, y: y + 0.75, z: az - 0.42 }), slab(0.72, 0.12, 0.12, O.timberDark, { x: 1.06, y: y + 1.46, z: az - 0.42 }), slab(0.1, 0.1, 0.6, O.timberDark, { x: ax, y: y + 1.52, z: az - 0.18 }));
  s.move('swing', [ax, y + 1.5, az], rod(0.035, 0.56, O.timberRed, { y: -0.28 }, 7), slab(0.44, 0.26, 0.26, T.steel, { y: -0.62 }, 0.03), ...[-1, 1].map((k) => slab(0.05, 0.3, 0.3, O.ironDark, { x: k * 0.15, y: -0.62 }, 0.02)));
  // What is done, and what is for lunch.
  s.add(slab(0.09, 0.62, 0.09, O.timberDark, { x: 1.36, y: y + 0.31, z: -0.4 }), slab(0.09, 0.62, 0.09, O.timberDark, { x: 1.36, y: y + 0.31, z: -1.24 }), slab(0.08, 0.08, 0.96, O.timber, { x: 1.36, y: y + 0.6, z: -0.82 }));
  s.each(put(axe(0.86), { x: 1.26, y, z: -1.08, rz: -0.12, ry: PI / 2 }), put(axe(0.78), { x: 1.26, y, z: -0.76, rz: -0.12, ry: PI / 2 }), put([slab(0.09, 0.62, 0.03, T.steel, { y: 0.44 }, 0.012), slab(0.24, 0.05, 0.06, O.ironDark, { y: 0.14 }), rod(0.025, 0.14, O.timberRed, { y: 0.06 }, 5)], { x: 1.28, y, z: -0.5, rz: -0.12, ry: PI / 2 }));
  s.add(put([rod(0.014, 0.62, O.tan, { y: 0.31 }, 5), rod(0.045, 0.19, '#b8553a', { y: 0.54, rz: PI / 2 - 0.2 }, 8)], { x: mx + 0.42, y, z: front + 0.62, rz: 0.72 }));
  s.add(put(barrel(0.19, 0.36, {}, '#4d86b8'), { x: 0.52, y, z: 1.2 }));
  s.add(put(banner(0.5, 0.8, tc), { x: s.at(1.4), y: top - 0.12, z: front + 0.06, rx: -0.14 }));
  flag(s, -1.36, 1.3, y, 1.5, tc, 1);
  s.places.forge = [mx, y + 0.5, front];
  s.places.torches.push([mx, y + 0.55, front - 0.05]);
  s.fires([mx, 1.8, -0.2], [-0.9, 1.4, 0], [0.2, 1.5, -0.8]);
  return s.done(2.9);
}

function tower(tc, gun = false) {
  const s = new Toy(2);
  const y = yard(s, (x, z) => z > 6 && x > 2 && x < 7, (x, z) => x < 5 && z < 5 && x > 0);
  const door = (x, z, c) => z === 7 && (x === 4 || x === 5) && c < 2;
  batter(s, 2, 2, 7, 7, y, masonry, (x, z) => z > 7 && x > 3 && x < 6);
  if (gun) {
    // Stone and iron plates; the piece on top is what it's for.
    s.walls(2, 2, 7, 7, 5, y, masonry, door);
    s.add(box(0.4, 2 * BRICK, 0.05, '#1a100c', { y, z: s.at(7) - 0.04 }));
    const top = y + 5 * BRICK;
    for (const h of [2.2, 3.9]) s.add(box(1.26, 0.09, 1.26, O.iron, { y: y + h * BRICK }, 0.02));
    for (const [x, z, ry] of [[0, 0.62, 0], [0.62, 0, PI / 2], [-0.62, 0, -PI / 2]]) s.add(put(banner(0.52, 0.62, tc), { x, y: top - 0.02, z, ry, rx: -0.12, order: 'YXZ' }));
    s.add(box(1.56, PLATE * 1.5, 1.56, O.timberDark, { y: top }, 0.02));
    const deck = top + PLATE * 1.5;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) s.add(put(box(0.33, 0.2, 0.12, i % 2 ? tc.main : O.black, {}, 0.02), { x: -0.54 + j * 0.36, z: 0.7 }).rotateY((i * PI) / 2).translate(0, deck, 0));
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.add(put(horn(0.56, 0.085, -0.18, O.bone), { x: i * 0.7, y: deck, z: j * 0.7, ry: Math.atan2(-j, i) }));
    s.add(disc(0.5, 0.05, O.iron, { y: deck }, 18));
    const up = deck + 0.05;
    const barrelLine = [[0, -0.42], [0.1, -0.42], [0.17, -0.34], [0.2, -0.2], [0.17, 0.1], [0.15, 0.52], [0.21, 0.58], [0.21, 0.7], [0.13, 0.7], [0.12, 0.4], [0, 0.4]];
    s.move('gun', [0, up, 0], ...[-1, 1].map((k) => slab(0.09, 0.3, 0.56, O.timberRed, { x: k * 0.21, y: 0.16 })), disc(0.3, 0.04, O.timberDark, {}, 14), put([turned(barrelLine, O.ironDark, { rx: PI / 2 }, 14, { sharp: 0.5 }), ...[-0.2, 0.12, 0.36].map((z) => turned([[0.205 - (z + 0.2) * 0.07, -0.03], [0.205 - (z + 0.2) * 0.07, 0.03]], T.gold, { rx: PI / 2, z }, 14)), ...[-1, 1].map((k) => put(horn(0.3, 0.045, k * 0.13, O.bone, { segs: 6, steps: 5 }), { x: k * 0.16, y: 0.08, z: 0.5, rx: 0.5 })), ball(0.07, T.gold, { z: -0.46 }, 8)], { y: 0.36, rx: -0.12 }));
    s.places.muzzle = [up + 0.44, 0.72];
    s.each(...[[0, 0], [0.13, 0], [0.065, 0.11]].map(([x, z], i) => ball(0.07, O.black, { x: 0.6 + x, y: y + 0.07, z: 0.72 + z }, 8)), ball(0.07, O.black, { x: 0.665, y: y + 0.18, z: 0.755 }, 8));
    s.fires([-0.5, 1.4, 0.4], [0.4, 1.4, -0.4], [0, 1.6, 0]);
    return s.done(2.35);
  }
  s.walls(2, 2, 7, 7, 2, y, masonry, door);
  s.add(box(0.4, 2 * BRICK, 0.05, '#1a100c', { y, z: s.at(7) - 0.04 }), slab(0.56, 0.09, 0.2, O.timberDark, { y: y + 2 * BRICK, z: s.at(7) + 0.06 }));
  // A shaft of timber with spikes that point at whoever climbs.
  const mid = y + 2 * BRICK;
  s.walls(3, 3, 6, 6, 4, mid, timbers);
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.add(put(rod(0.075, 4 * BRICK + 0.1, O.timberDark, { y: 2 * BRICK }, 7), { x: i * 0.42, y: mid, z: j * 0.42 }));
  s.add(box(0.94, 0.07, 0.94, O.iron, { y: mid + 1.4 * BRICK }, 0.02));
  for (let i = 0; i < 8; i++) s.add(put(spike(0.055, 0.42, O.iron, {}, 6), { z: 0.42, y: mid + 1.55 * BRICK, rx: 1.15 }).rotateY((i / 8) * TURN));
  const top = mid + 4 * BRICK;
  s.add(put(skull(0.42, { eyes: O.ember }), { y: top - 0.24, z: 0.52, rx: -0.25 }));
  // The lookout hangs over on all sides.
  for (let i = 0; i < 4; i++) for (const x of [-0.36, 0.36]) s.add(put(slab(0.09, 0.09, 0.5, O.timberRed), { x, y: top - 0.1, z: 0.52, rx: -0.7 }).rotateY((i * PI) / 2));
  const deck = platform(s, 1, 1, 8, 8, top, -0.02);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) s.add(put(stake(0.34 + hash(i * 7 + j) * 0.1, 0.095, [O.timber, O.timberRed, O.timberDark][(i + j) % 3]), { x: (j - 3) * 0.2, z: 0.7 }).rotateY((i * PI) / 2).translate(0, deck, 0));
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.add(rod(0.05, 0.86, O.timberDark, { x: i * 0.4, y: deck + 0.43, z: j * 0.4 }, 7));
  const peak = spire(s, 0, 0, 0.62, 0.04, deck + 0.78, 1.0, 5, shingles(tc), { sag: 0.45, wide: 0.3, rough: 0.07 });
  s.add(spike(0.06, 0.4, O.iron, { y: peak - 0.05 }, 6), ball(0.065, O.iron, { y: peak }, 8));
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.add(put(horn(0.7, 0.085, -0.22, O.bone, { segs: 7, steps: 6 }), { x: i * 0.74, y: deck + 0.1, z: j * 0.74, ry: Math.atan2(-j, i) }));
  s.add(put(banner(0.5, 0.9, tc), { x: 0, y: mid + 1.3 * BRICK + 0.02, z: 0.62, rx: -0.12 }));
  brazier(s, -0.72, 0.74, y, 0.4);
  // Somebody was told to fix the ladder.
  const [lx, lz] = [0.72, 0.1];
  s.add(...[-1, 1].map((k) => rod(0.025, 1.5, O.tan, { x: lx, y: y + 0.72, z: lz + k * 0.12, rz: 0.22 }, 5)), ...[0.2, 0.42, 0.64, 1.08, 1.3].map((h, i) => rod(0.018, 0.26, O.tan, { x: lx + 0.17 - h * 0.225, y: y + h, z: lz, rx: PI / 2 + (i === 2 ? 0.45 : 0) }, 5)));
  s.add(slab(0.05, 0.05, 0.5, O.timberDark, { x: 0.58, y: deck + 0.72, z: 0.58, ry: PI / 4 }));
  s.move('swing', [0.72, deck + 0.7, 0.72], chain([0, 0, 0], [0, -0.3, 0], O.iron, { r: 0.034 }), put([turned([[0.03, 0.2], [0.09, 0.13], [0.09, 0.0], [0.05, -0.03]].reverse(), O.ironDark, {}, 7), glowing(ball(0.07, O.ember, { y: 0.07 }, 8))], { y: -0.5 }));
  s.fires([0.3, 2.0, 0.4], [-0.4, 1.4, 0.3], [0, 2.3, -0.3]);
  return s.done(peak + 0.3);
}

function wall(tc) {
  const s = new Toy(1);
  s.add(brick(5, 5, 2, O.coal, 0, 0, 0, { studs: false }));
  const y = 2 * PLATE;
  // Looks the same from everywhere, so that it can run any way.
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) s.add(put(stake(j ? 0.94 : 0.8, 0.155, [O.timber, O.timberDark, O.timberRed, O.timberDark][(i + j) % 4]), { x: -0.34 + j * 0.34, z: 0.34 }).rotateY((i * PI) / 2).translate(0, y, 0));
  s.add(box(0.94, 0.07, 0.94, O.iron, { y: y + 0.36 }, 0.02));
  s.add(box(0.44, 0.62, 0.44, tc.main, { y }, 0.03), put(spike(0.09, 0.3, O.bone, {}, 6), { y: y + 0.62 }));
  for (let i = 0; i < 4; i++) s.add(put(spike(0.05, 0.3, O.iron, {}, 4), { y: y + 0.4, z: 0.46, rx: 1.1 }).rotateY((i * PI) / 2 + 0.0));
  return s.done(1.12);
}

export const town = { townhall, farm, barracks, lumbermill, blacksmith, tower, wall, ...yards };
