// Brick building designs, human and orc. Each design is an ordered list of
// pieces, foundation first and roof last (see Site in site.js). The buildings
// for ships, flyers and heavy guns are in harbour.js, the spellcasters' in
// sanctum.js, all of the elves' in elf-town.js and elf-harbour.js. See
// BrickBuildingLayer.

import { teamColors } from '../../../src/three/palette.js';
import { hash } from '../../../src/three/geo.js';
import { BRICK, BRICK_COLORS as C, PITCH, PLATE, brick, cyl, merge, rbox, roundBrick, slope, sphere, stud, torus } from './kit.js';
import { Site, hut, mixed, palisade, skull } from './site.js';
import { horn } from './shipkit.js';
import * as harbour from './harbour.js';
import * as sanctum from './sanctum.js';
import { town as stronghold } from './orc-town.js';
import { town as glade } from './elf-town.js';
import { outskirts } from './elf-harbour.js';
import { piggyBank } from './bedroom-mine.js';

// ---- humans -----------------------------------------------------------------

/** A long banner with a gold border, hanging from (x, y) down the front of a wall. */
function banner(s, x, z, y, w, h, tc) {
  const at = (dx, dy, dz) => ({ x: s.at(x) + dx, y: y + dy, z: s.at(z) + dz });
  return s.add(
    rbox(w + 0.08, 0.04, 0.05, C.yellow, at(0, 0, 0.01), 0.01),
    rbox(w, h, 0.024, C.yellow, at(0, -h / 2, 0), 0.006),
    rbox(w - 0.045, h - 0.03, 0.032, tc.main, at(0, -h / 2 + 0.015, 0), 0.006),
    rbox(w * 0.34, w * 0.34, 0.04, tc.light, { ...at(0, -h * 0.42, 0), rz: Math.PI / 4 }, 0.006),
    ...[-1, 1].map((k) => cyl(0.004, w * 0.27, 0.1, 4, tc.main, { ...at(k * w * 0.25, -h - 0.045, 0), rx: Math.PI, sz: 0.16 })),
  );
}

/** The town hall; as a keep the same castle has grown a great tower, a gatehouse and higher walls. */
function humanTownhall(tc, keep = false) {
  const s = new Site(4);
  const stone = mixed(C.lightGrey, C.darkGrey, 0.14, C.darkGrey);
  s.plates(0, 0, 20, 15, C.lightGrey, 0, 5, (x, z) => x === 0 || x === 15 || z === 0);
  s.plates(0, 15, 7, 5, C.green);
  s.plates(13, 15, 7, 5, C.green);
  s.plates(7, 15, 6, 5, C.tan);
  const y = PLATE;
  // The curtain wall, with a gate and two tall windows.
  const wall = keep ? 7 : 6;
  const gate = (x, z, c) => z === 14 && x >= 8 && x <= 11 && c < 4;
  const win = (x, z, c) => !keep && z === 14 && (x === 5 || x === 14) && c >= 2 && c <= 3;
  s.walls(3, 3, 16, 14, wall, y, stone, (x, z, c) => gate(x, z, c) || win(x, z, c));
  s.door(8, 14, 4, 4 * BRICK, y);
  if (!keep) for (const x of [5, 14]) s.window(x, 14, 1, 2 * BRICK, y + 2 * BRICK, 'z', C.yellow);
  const deck = y + wall * BRICK;
  s.plates(3, 3, 14, 12, C.darkGrey, deck, 7, false);
  s.battlements(3, 3, 16, 14, deck + PLATE, C.lightGrey, 2);
  // The great hall rises behind the battlements under the main roof.
  const hall = deck + PLATE;
  s.walls(5, 5, 14, 11, 3, hall, mixed(C.white, C.tan, 0.2), (x, z, c) => z === 11 && c === 1 && (x === 7 || x === 12));
  s.window(7, 11, 1, BRICK, hall + BRICK, 'z', C.yellow);
  s.window(12, 11, 1, BRICK, hall + BRICK, 'z', C.yellow);
  if (!keep) s.shield(9.5, 11.7, hall + 1.6 * BRICK, tc, 0.18);
  s.gable(4, 4, 15, 12, hall + 3 * BRICK, tc.main, tc.dark, C.white);
  const chimney = keep ? 13 : 12;
  s.block(chimney, 7, keep ? 1 : 2, 2, 9, C.darkGrey, hall + 4 * BRICK);
  s.smoke.push([s.at(chimney + (keep ? 0 : 0.5)), hall + 7.4 * BRICK, s.at(7.5)]);
  // Four round corner towers with cone roofs.
  const tall = keep ? 11 : 9;
  for (const [x, z] of [[2, 2], [17, 2], [2, 15], [17, 15]]) {
    s.drum(x, z, 2.2, tall, y, (c) => (c % 4 === 3 ? C.darkGrey : C.lightGrey));
    s.drum(x, z, 2.5, 1, y + tall * BRICK, C.darkGrey);
    const eaves = y + (tall + 1) * BRICK;
    if (keep) s.add(cyl(0.53, 0.53, 0.05, 18, C.yellow, { x: s.at(x), y: eaves - 0.02, z: s.at(z) }));
    if (z === 15) s.window(x, z + 2.05, 1, 1.4 * BRICK, y + (tall - 3) * BRICK, 'z', C.yellow);
    const pitch = keep ? 0.5 : 0.42;
    s.cone(x, z, 2.7, pitch, tc.main, eaves, 1.5);
    s.cone(x, z, 1.5, pitch, tc.main, eaves + pitch, 0.25);
    if (keep) s.flag(x, z, eaves + 2 * pitch - 0.04, 0.34, tc, 0.9);
    else s.add(sphere(0.05, C.yellow, { x: s.at(x), y: eaves + 2 * pitch + 0.03, z: s.at(z) }, 10, 8));
  }
  if (keep) keepTowers(s, tc, y, hall);
  else s.flag(9.5, 8, s.top - 0.02, 0.62, tc, 1.25);
  // Hedges by the gate.
  for (const x of keep ? [5.2, 13.8] : [5, 14]) s.add(sphere(0.15, C.brightGreen, { x: s.at(x), y: y + 0.13, z: s.at(17.5) }, 12, 8), stud(C.brightGreen, s.at(x), y + 0.26, s.at(17.5)));
  return s.done(keep ? 4.7 : 3.6);
}

/** What makes a keep of the town hall: the gatehouse and the great tower over the roof. */
function keepTowers(s, tc, y, hall) {
  // Two turrets flank the gate, with a gold-edged arch and the arms between them.
  for (const x of [6.6, 12.4]) {
    s.drum(x, 15, 1.15, 7, y, (c) => (c === 0 || c === 5 ? C.darkGrey : C.lightGrey), 16);
    s.drum(x, 15, 1.4, 1, y + 7 * BRICK, C.darkGrey, 16);
    s.cone(x, 15, 1.6, 0.56, tc.main, y + 8 * BRICK, 0.2, 16);
    s.add(sphere(0.045, C.yellow, { x: s.at(x), y: y + 8 * BRICK + 0.58, z: s.at(15) }, 10, 8));
  }
  s.block(8, 15, 4, 1, 3, C.lightGrey, y + 4 * BRICK, false);
  s.add(rbox(4 * PITCH, 0.05, 0.05, C.yellow, { x: s.at(9.5), y: y + 4 * BRICK + 0.03, z: s.at(15.5) + 0.01 }, 0.01));
  s.block(8, 15, 1, 1, 2, C.lightGrey, y + 5 * BRICK).block(11, 15, 1, 1, 2, C.lightGrey, y + 5 * BRICK);
  s.shield(9.5, 15.65, y + 4.55 * BRICK, tc, 0.13);
  banner(s, 4.9, 14.62, y + 6.3 * BRICK, 0.27, 0.92, tc);
  banner(s, 14.1, 14.62, y + 6.3 * BRICK, 0.27, 0.92, tc);
  // The great tower stands astride the ridge.
  const foot = hall + 3 * BRICK;
  const lit = (x, z, c) => z === 11 && c === 3 && (x === 9 || x === 10);
  s.walls(7, 6, 12, 11, 5, foot, mixed(C.white, C.tan, 0.2), lit);
  s.window(9, 11, 2, BRICK, foot + 3 * BRICK, 'z', C.yellow);
  banner(s, 9.5, 11.62, foot + 2.8 * BRICK, 0.34, 0.5, tc);
  const top = foot + 5 * BRICK;
  s.plates(6, 5, 8, 8, C.darkGrey, top, 8, false);
  for (const [x, z] of [[6, 5], [13, 5], [6, 12], [13, 12]]) s.add(roundBrick(3, C.lightGrey, s.at(x), top + PLATE, s.at(z), { studs: false }), cyl(0.004, 0.1, 0.16, 10, C.yellow, { x: s.at(x), y: top + PLATE + BRICK + 0.08, z: s.at(z) }));
  const roof = top + PLATE;
  s.add(cyl(0.42, 0.98, 0.5, 4, tc.main, { x: s.at(9.5), y: roof + 0.25, z: s.at(8.5), ry: Math.PI / 4 }), cyl(0.03, 0.5, 0.42, 4, tc.dark, { x: s.at(9.5), y: roof + 0.68, z: s.at(8.5), ry: Math.PI / 4 }));
  s.flag(9.5, 8.5, roof + 0.86, 0.5, tc, 1.4);
}

// Stud index (0..n-1 across a footprint of n studs) to a local coordinate.
const spot = (i, n) => (i - (n - 1) / 2) * PITCH;

function humanFarm(tc) {
  const N = 10; // a 2x2-tile footprint is 10 x 10 studs
  const pieces = [];
  const add = (geo) => pieces.push(geo);

  // Foundation plates: a field on the left, a yard on the right.
  add(brick(4, 10, 1, C.reddishBrown, spot(1.5, N), 0, spot(4.5, N)));
  add(brick(6, 10, 1, C.tan, spot(6.5, N), 0, spot(4.5, N)));
  const base = PLATE;

  // Cottage walls: x 4..9, z 0..4, four courses laid in a staggered bond.
  const X0 = 4;
  const X1 = 9;
  const Z0 = 0;
  const Z1 = 4;
  const doorX = [6, 7];
  for (let c = 0; c < 4; c++) {
    const y = base + c * BRICK;
    const color = (i) => (c === 0 ? C.darkTan : hash(c * 97 + i * 13) < 0.2 ? C.tan : C.white);
    // Front and back rows run the full width; their joints shift each course.
    for (const z of [Z0, Z1]) {
      let x = X0;
      if (c % 2) {
        add(brick(1, 1, 3, color(x + z), spot(x, N), y, spot(z, N)));
        x++;
      }
      while (x <= X1) {
        const isDoor = z === Z1 && c < 3 && doorX.includes(x);
        const isWindow = z === Z1 && (c === 1 || c === 2) && (x === X0 + 0 || x === X0 + 1);
        if (isDoor || isWindow) {
          x++;
          continue;
        }
        const len = x + 1 <= X1 && !(z === Z1 && c < 3 && doorX.includes(x + 1)) && !(z === Z1 && (c === 1 || c === 2) && x + 1 <= X0 + 1) ? 2 : 1;
        add(brick(len, 1, 3, color(x + z * 7), spot(x + (len - 1) / 2, N), y, spot(z, N)));
        x += len;
      }
    }
    // Side walls fill between them.
    for (const x of [X0, X1]) {
      let z = Z0 + 1;
      if (c % 2 === 0) {
        add(brick(1, 1, 3, color(x + z * 3), spot(x, N), y, spot(z, N)));
        z++;
      }
      while (z < Z1) {
        if (x === X1 && (c === 1 || c === 2) && z === 2) {
          z++;
          continue;
        }
        const len = z + 1 < Z1 && !(x === X1 && (c === 1 || c === 2) && z + 1 === 2) ? 2 : 1;
        add(brick(1, len, 3, color(x * 5 + z), spot(x, N), y, spot(z + (len - 1) / 2, N)));
        z += len;
      }
    }
  }
  // Door with a knob, windows with clear panes.
  add(
    merge([
      rbox(2 * PITCH - 0.03, 3 * BRICK - 0.02, PITCH * 0.5, C.reddishBrown, { x: spot(6.5, N), y: base + 1.5 * BRICK, z: spot(Z1, N) }, 0.01),
      sphere(0.02, C.yellow, { x: spot(7, N), y: base + 1.4 * BRICK, z: spot(Z1, N) + PITCH * 0.28 }, 8, 6),
    ]),
  );
  const pane = (x, z, w, d) =>
    merge([
      rbox(w, 2 * BRICK - 0.01, d, C.white, { x, y: base + 2 * BRICK, z }, 0.008),
      rbox(w * 0.8, 2 * BRICK * 0.8, d * 1.15, C.transClear, { x, y: base + 2 * BRICK, z }, 0.004),
      rbox(0.012, 2 * BRICK * 0.8, d * 1.2, C.white, { x, y: base + 2 * BRICK, z }, 0.002),
    ]);
  add(pane(spot(4.5, N), spot(Z1, N), 2 * PITCH - 0.01, PITCH * 0.6));
  add(pane(spot(X1, N), spot(2, N), PITCH * 0.6, PITCH - 0.01));

  // Roof: slope bricks on both sides with a ridge, in team colour.
  const top = base + 4 * BRICK;
  const roofW = X1 - X0 + 3;
  const roofX = spot((X0 + X1) / 2, N);
  add(slope(roofW, 2, tc.main, roofX, top, spot(Z1 - 0.5, N) + PITCH, 0));
  add(slope(roofW, 2, tc.main, roofX, top, spot(Z0 + 0.5, N) - PITCH, Math.PI));
  add(brick(roofW, 1, 3, tc.dark, roofX, top, spot(2, N), { studs: false }));
  add(slope(roofW, 2, tc.main, roofX, top + BRICK, spot(2.5, N), 0));
  add(slope(roofW, 2, tc.main, roofX, top + BRICK, spot(1.5, N), Math.PI));
  add(brick(roofW, 1, 1, tc.dark, roofX, top + 2 * BRICK, spot(2, N)));
  // Chimney.
  for (let k = 0; k < 3; k++) add(brick(1, 1, 3, C.darkGrey, spot(8, N), top + k * BRICK, spot(1, N), { studs: k === 2 }));

  // Crops: rows of green plants and golden wheat.
  for (let z = 1; z < 9; z++) {
    for (const x of [0.6, 2.4]) {
      if ((z + Math.round(x)) % 2) {
        add(merge([cyl(0.012, 0.012, 0.12, 6, C.darkGreen, { x: spot(x, N), y: base + 0.06, z: spot(z, N) }), sphere(0.07, C.brightGreen, { x: spot(x, N), y: base + 0.13, z: spot(z, N), sy: 0.8 }, 10, 6)]));
      } else {
        add(merge([0, 1, 2].map((k) => cyl(0.018, 0.018, 0.2, 6, C.yellow, { x: spot(x, N) + (k - 1) * 0.035, y: base + 0.1, z: spot(z, N) + (k % 2) * 0.03 }))));
      }
    }
  }
  // Yard: a hay bale and a white fence along the front.
  add(roundBrick(3, C.yellow, spot(8.5, N), base, spot(7, N)));
  add(roundBrick(3, C.yellow, spot(7.3, N), base, spot(7.6, N)));
  for (let x = 0; x < N; x += 2) {
    add(
      merge([
        rbox(2 * PITCH - 0.01, 0.03, 0.03, C.white, { x: spot(x + 0.5, N), y: base + 0.17, z: spot(9, N) }, 0.006),
        rbox(2 * PITCH - 0.01, 0.03, 0.03, C.white, { x: spot(x + 0.5, N), y: base + 0.08, z: spot(9, N) }, 0.006),
        rbox(0.05, 0.22, 0.05, C.white, { x: spot(x, N), y: base + 0.11, z: spot(9, N) }, 0.008),
      ]),
    );
  }
  return { pieces, height: PLATE + 6 * BRICK, smoke: [[spot(8, 10), PLATE + 7.2 * BRICK, spot(1, 10)]] };
}

function humanBarracks(tc) {
  const s = new Site(3);
  s.plates(0, 0, 15, 9, C.darkGrey);
  s.plates(0, 9, 15, 6, C.tan);
  const y = PLATE;
  const hole = (x, z, c) => z === 8 && ((x >= 6 && x <= 8 && c < 4) || ((x === 3 || x === 11) && c >= 2 && c <= 3));
  s.walls(1, 1, 13, 8, 5, y, mixed(C.white, C.tan, 0.12, C.darkGrey), hole);
  s.door(6, 8, 3, 4 * BRICK, y);
  s.window(3, 8, 1, 2 * BRICK, y + 2 * BRICK);
  s.window(11, 8, 1, 2 * BRICK, y + 2 * BRICK);
  // Timber framing on the front.
  for (const x of [1, 5, 9, 13]) s.add(rbox(PITCH * 0.7, 5 * BRICK, 0.05, C.reddishBrown, { x: s.at(x), y: y + 2.5 * BRICK, z: s.at(8) + PITCH * 0.55 }, 0.008));
  s.add(rbox(13 * PITCH, 0.08, 0.06, C.reddishBrown, { x: s.at(7), y: y + 4.9 * BRICK, z: s.at(8) + PITCH * 0.55 }, 0.008));
  s.gable(0, 0, 14, 9, y + 5 * BRICK, tc.main, tc.dark, C.white);
  // Crossed swords over the door.
  s.shield(7, 10.1, y + 4.5 * BRICK, tc, 0.16);
  for (const a of [0.8, -0.8]) s.add(rbox(0.03, 0.5, 0.015, C.steel, { x: s.at(7), y: y + 4.5 * BRICK, z: s.at(10) + 0.01, rz: a }, 0.004));
  // Yard: weapon rack, a straw training dummy and banners.
  s.add(rbox(4 * PITCH, 0.05, 0.05, C.reddishBrown, { x: s.at(2.5), y: y + 0.3, z: s.at(12) }, 0.008), rbox(0.05, 0.34, 0.05, C.reddishBrown, { x: s.at(0.8), y: y + 0.17, z: s.at(12) }, 0.008), rbox(0.05, 0.34, 0.05, C.reddishBrown, { x: s.at(4.2), y: y + 0.17, z: s.at(12) }, 0.008));
  for (const x of [1.5, 2.5, 3.5]) s.add(rbox(0.03, 0.42, 0.012, C.steel, { x: s.at(x), y: y + 0.24, z: s.at(12.2), rx: -0.2 }, 0.004), rbox(0.1, 0.02, 0.03, C.yellow, { x: s.at(x), y: y + 0.09, z: s.at(12.4) }, 0.004));
  s.post(11.5, 12, y, 0.42);
  s.add(cyl(0.11, 0.13, 0.26, 12, C.yellow, { x: s.at(11.5), y: y + 0.4, z: s.at(12) }), sphere(0.08, C.tan, { x: s.at(11.5), y: y + 0.6, z: s.at(12) }, 10, 8), cyl(0.03, 0.03, 0.46, 8, C.reddishBrown, { x: s.at(11.5), y: y + 0.45, z: s.at(12), rz: Math.PI / 2 }));
  s.flag(0.4, 9.6, y, 1.15, tc, 1.1);
  s.flag(13.6, 9.6, y, 1.15, tc, 1.1);
  return s.done(2.35);
}

function humanLumbermill(tc) {
  const s = new Site(3);
  s.plates(0, 0, 15, 15, (x) => (x < 9 ? C.darkTan : C.tan));
  const y = PLATE;
  // Back half: a closed plank store. Front half: an open saw shed on posts.
  s.walls(0, 0, 8, 6, 4, y, (c) => (c % 2 ? C.brown : C.reddishBrown), (x, z, c) => z === 6 && x >= 3 && x <= 5 && c < 3);
  s.door(3, 6, 3, 3 * BRICK, y, C.tan);
  for (const [x, z] of [[0, 12.5], [8, 12.5], [0, 9.5], [8, 9.5]]) s.post(x, z, y, 4 * BRICK, C.reddishBrown, 0.07);
  s.add(rbox(9 * PITCH, 0.09, 0.09, C.reddishBrown, { x: s.at(4), y: y + 4 * BRICK - 0.045, z: s.at(12.5) }, 0.01));
  // The saw bench: a log halfway through a big steel blade.
  s.block(2, 9, 5, 2, 4, C.reddishBrown, y, false);
  const by = y + 4 * PLATE;
  s.log(3.2, 9.5, by, 5, 0.085);
  s.add(cyl(0.24, 0.24, 0.02, 28, C.steel, { x: s.at(5), y: by + 0.06, z: s.at(9.5), rx: Math.PI / 2, ry: 0 }), torus(0.235, 0.018, C.lightGrey, { x: s.at(5), y: by + 0.06, z: s.at(9.5) }));
  s.gable(0, 0, 8, 13, y + 4 * BRICK, tc.main, tc.dark, C.reddishBrown, true);
  // Stacked logs and sawn planks in the yard.
  for (const [row, n] of [[0, 4], [1, 3], [2, 2]]) for (let i = 0; i < n; i++) s.log(12, 2.2 + i * 1.05 + row * 0.52, y + row * 0.17, 5, 0.1);
  for (let k = 0; k < 4; k++) s.block(10, 8, 4, 2, 1, k % 2 ? C.tan : C.sand, y + k * PLATE, k === 3);
  s.block(11, 12, 2, 2, 3, C.reddishBrown, y);
  s.add(cyl(0.016, 0.016, 0.42, 8, C.tan, { x: s.at(11.6), y: y + BRICK + 0.14, z: s.at(12.6), rz: 0.6 }), rbox(0.14, 0.11, 0.03, C.steel, { x: s.at(12.1), y: y + BRICK + 0.05, z: s.at(12.6), rz: 0.6 }, 0.008));
  return s.done(2.4);
}

function humanBlacksmith(tc) {
  const s = new Site(3);
  s.plates(0, 0, 15, 15, (x, z) => (z < 10 ? C.darkGrey : C.lightGrey));
  const y = PLATE;
  const hole = (x, z, c) => z === 9 && ((x >= 2 && x <= 4 && c < 3) || (x >= 7 && x <= 9 && c < 3));
  s.walls(0, 1, 10, 9, 4, y, mixed(C.lightGrey, C.darkGrey, 0.3, C.darkGrey), hole);
  s.door(2, 9, 3, 3 * BRICK, y, C.brown);
  // Forge mouth: a fire inside a dark arch.
  s.block(7, 8, 3, 1, 9, C.black, y, false);
  s.add(rbox(3 * PITCH, 0.12, 0.05, C.orange, { x: s.at(8), y: y + 0.12, z: s.at(8) + PITCH * 0.55 }, 0.01), rbox(2.2 * PITCH, 0.07, 0.05, C.yellow, { x: s.at(8), y: y + 0.21, z: s.at(8) + PITCH * 0.56 }, 0.01));
  s.flame(8, 9, y + 0.12, 1.2);
  s.gable(0, 0, 10, 10, y + 4 * BRICK, tc.main, tc.dark, C.lightGrey);
  // The great chimney.
  for (let c = 0; c < 11; c++) s.block(11, 3, 3, 3, 3, c % 3 === 2 ? C.lightGrey : C.darkGrey, y + c * BRICK, false);
  s.plates(10, 2, 5, 5, C.darkGrey, y + 11 * BRICK, 5, true);
  s.add(cyl(0.2, 0.2, 0.05, 16, C.black, { x: s.at(12), y: y + 11 * BRICK + PLATE + 0.045, z: s.at(4) }), cyl(0.15, 0.15, 0.06, 16, C.orange, { x: s.at(12), y: y + 11 * BRICK + PLATE + 0.05, z: s.at(4) }));
  s.smoke.push([s.at(12), y + 11 * BRICK + PLATE + 0.1, s.at(4)]);
  // Anvil on a block, a water butt and finished work.
  s.block(5, 12, 2, 2, 4, C.reddishBrown, y, false);
  const ay = y + 4 * PLATE;
  s.add(rbox(0.16, 0.08, 0.14, C.darkGrey, { x: s.at(5.5), y: ay + 0.04, z: s.at(12.5) }, 0.01), rbox(0.42, 0.09, 0.17, C.darkGrey, { x: s.at(5.6), y: ay + 0.12, z: s.at(12.5) }, 0.02), cyl(0.005, 0.07, 0.16, 10, C.darkGrey, { x: s.at(5.6) - 0.27, y: ay + 0.13, z: s.at(12.5), rz: Math.PI / 2 }));
  s.add(rbox(0.09, 0.07, 0.07, C.steel, { x: s.at(6), y: ay + 0.2, z: s.at(12.5) }, 0.01), cyl(0.012, 0.012, 0.26, 8, C.tan, { x: s.at(6) + 0.14, y: ay + 0.2, z: s.at(12.5), rz: Math.PI / 2 }));
  s.add(roundBrick(4, C.brown, s.at(12), y, s.at(9), { studs: false }), cyl(0.085, 0.085, 0.02, 14, C.transBlue, { x: s.at(12), y: y + 4 * PLATE + 0.005, z: s.at(9) }));
  s.shield(12, 11.6, y + 0.2, tc, 0.16);
  s.add(rbox(0.035, 0.44, 0.014, C.steel, { x: s.at(10), y: y + 0.24, z: s.at(12), rx: -0.25 }, 0.004), rbox(0.12, 0.024, 0.03, C.yellow, { x: s.at(10), y: y + 0.09, z: s.at(12.3) }, 0.004));
  return s.done(2.9);
}

function humanTower(tc, grown = false) {
  if (grown) return cannonTower(tc);
  const s = new Site(2);
  s.plates(0, 0, 10, 10, C.lightGrey);
  const y = PLATE;
  s.walls(1, 1, 8, 8, 2, y, mixed(C.darkGrey, C.lightGrey, 0.2));
  s.plates(1, 1, 8, 8, C.darkGrey, y + 2 * BRICK, 8, false);
  const slit = (x, z, c) => z === 7 && ((x === 4 || x === 5) && c === 4);
  s.walls(2, 2, 7, 7, 7, y + 2 * BRICK, mixed(C.lightGrey, C.darkGrey, 0.16), slit);
  s.door(4, 8.35, 2, 2.4 * BRICK, y);
  s.window(4, 7, 2, BRICK, y + 6 * BRICK, 'z', C.black);
  const deck = y + 9 * BRICK;
  s.plates(1, 1, 8, 8, C.darkGrey, deck, 8, false);
  s.battlements(1, 1, 8, 8, deck + PLATE, C.lightGrey);
  for (const [x, z] of [[2.5, 2.5], [6.5, 2.5], [2.5, 6.5], [6.5, 6.5]]) s.post(x, z, deck + PLATE, 2.6 * BRICK, C.reddishBrown, 0.055);
  const ry = deck + PLATE + 2.6 * BRICK;
  s.cone(4.5, 4.5, 4.5, 0.42, tc.main, ry, 2.2, 4 * 5);
  s.cone(4.5, 4.5, 2.2, 0.42, tc.main, ry + 0.42, 0.3, 4 * 5);
  // A stout crossbow keeping watch.
  s.add(rbox(0.07, 0.06, 0.5, C.reddishBrown, { y: deck + PLATE + 0.42, z: 0.2 }, 0.01), torus(0.24, 0.02, C.darkGrey, { y: deck + PLATE + 0.44, z: 0.22, rx: Math.PI / 2, rz: 0.5 }, 2.2), cyl(0.03, 0.05, 0.4, 8, C.darkGrey, { y: deck + PLATE + 0.2, z: 0.1 }));
  s.flag(4.5, 4.5, ry + 0.8, 0.36, tc, 0.9);
  s.shield(4.5, 7.7, y + 7.9 * BRICK, tc, 0.15);
  return s.done(3.5);
}

// ---- orcs ---------------------------------------------------------------------

/** The chieftain's hall; as a stronghold it has a second storey, a great tusk arch and iron teeth. */
function orcTownhall(tc, keep = false) {
  const s = new Site(4);
  s.plates(0, 0, 20, 20, (x, z) => (hash(x * 7 + z * 3) < 0.4 ? C.darkTan : C.reddishBrown), 0, 5, (x, z) => x === 0 || x === 15 || z === 0 || z === 15);
  const y = PLATE;
  let top = hut(s, 9.5, 8.5, 7, 5, y, tc, keep ? { rings: 2, pitch: 0.36, door: true } : { rings: 4, pitch: 0.4, door: true });
  if (keep) top = secondStorey(s, tc, y);
  // A hide-covered porch between two great tusks.
  s.block(7, 14, 1, 4, 12, C.brown, y);
  s.block(12, 14, 1, 4, 12, C.brown, y);
  s.block(8, 15, 4, 1, 12, C.black, y, false);
  s.gable(6, 14, 13, 18, y + 4 * BRICK, tc.main, tc.dark, C.brown, true);
  if (keep) tuskArch(s, tc, y);
  else {
    s.tusk(5.6, 18.4, y, 1.35, -0.75);
    s.tusk(13.4, 18.4, y, 1.35, 0.75);
  }
  skull(s, 9.5, 18.9, y + 4.9 * BRICK, keep ? 1.9 : 1.6);
  // Smoke hole and crown of spikes.
  s.drum(9.5, 8.5, 1.1, 1, top - 0.06, C.darkGrey);
  s.smoke.push([0, top + 0.22, s.at(8.5)]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    s.add(cyl(0.004, 0.06, 0.5, 8, C.bone, { x: s.at(9.5) + Math.sin(a) * 0.34, y: top + 0.12, z: s.at(8.5) + Math.cos(a) * 0.34, rx: Math.cos(a) * 0.5, rz: -Math.sin(a) * 0.5 }));
  }
  // Watch platforms at the back corners and stakes along the sides.
  const watch = keep ? 10 : 6;
  for (const x of [1.5, 17.5]) {
    s.drum(x, 1.5, 1.4, watch, y, (c) => (keep && c % 4 === 3 ? C.darkGrey : c % 2 ? C.reddishBrown : C.brown), 14);
    if (keep) ironTeeth(s, x, 1.5, 1.5, y + (watch - 1) * BRICK, 8, 0.2);
    s.cone(x, 1.5, 1.9, 0.5, tc.main, y + watch * BRICK, 0.2, 14);
    s.flag(x, 1.5, y + watch * BRICK + 0.45, 0.4, tc, keep ? 1.2 : 1);
  }
  palisade(s, 0.5, 5, 0.5, 14, y, keep ? 0.62 : 0.42);
  palisade(s, 18.5, 5, 18.5, 14, y, keep ? 0.62 : 0.42);
  for (const x of keep ? [1.6, 17.4] : [2.5, 16.5]) {
    s.drum(x, 16.5, 0.8, keep ? 3 : 1, y, C.darkGrey, 12);
    if (keep) s.add(cyl(0.26, 0.17, 0.14, 14, C.black, { x: s.at(x), y: y + 3 * BRICK + 0.05, z: s.at(16.5) }));
    s.flame(x, 16.5, y + (keep ? 3.4 : 1) * BRICK, keep ? 2.1 : 1.7);
  }
  return s.done(keep ? 4.5 : 3.3);
}

/** A ring of iron spikes pointing outward and up from a wall of radius r studs. */
function ironTeeth(s, x, z, r, y, n, size) {
  const teeth = [];
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    teeth.push(cyl(0.004, size * 0.2, size, 8, C.steel, { x: s.at(x) + Math.sin(a) * (r * PITCH + size * 0.3), y: y + size * 0.3, z: s.at(z) + Math.cos(a) * (r * PITCH + size * 0.3), rx: Math.cos(a) * 1.0, rz: -Math.sin(a) * 1.0 }));
  }
  return s.add(...teeth);
}

/** The stronghold's upper hall, hung with banners and ringed with iron; returns its roof's top. */
function secondStorey(s, tc, y) {
  const floor = y + 5 * BRICK + 0.62;
  s.drum(9.5, 8.5, 4.9, 1, floor - 0.1, C.darkGrey, 22);
  ironTeeth(s, 9.5, 8.5, 4.9, floor - 0.02, 13, 0.42);
  const top = hut(s, 9.5, 8.5, 4.3, 4, floor + 0.12, tc, { rings: 3, pitch: 0.36 });
  // A window full of firelight with a hide banner to each side.
  const front = s.at(8.5) + 4.3 * PITCH;
  s.add(rbox(0.36, 0.34, 0.08, C.black, { y: floor + 0.62, z: front }, 0.03), rbox(0.26, 0.24, 0.1, C.orange, { y: floor + 0.62, z: front }, 0.02), rbox(0.04, 0.26, 0.12, C.black, { y: floor + 0.62, z: front }, 0.01));
  for (const a of [-0.62, 0.62]) {
    const at = (h, out) => ({ x: Math.sin(a) * (4.35 * PITCH + out), y: floor + h, z: s.at(8.5) + Math.cos(a) * (4.35 * PITCH + out), ry: a });
    s.add(rbox(0.4, 0.05, 0.05, C.bone, at(1.0, 0.06), 0.012), rbox(0.32, 0.66, 0.03, tc.main, at(0.66, 0.06), 0.01), rbox(0.33, 0.07, 0.036, tc.light, at(0.42, 0.06), 0.008), sphere(0.07, C.bone, { ...at(0.72, 0.08), sz: 0.4 }, 10, 8));
  }
  return top;
}

/** Two pairs of huge tusks, bound in iron, meeting high over the porch. */
function tuskArch(s, tc, y) {
  for (const k of [-1, 1]) {
    const x = 9.5 + k * 4.4;
    s.add(horn(s.at(x), y, s.at(18), 2.1, { rz: -k * 0.42, bend: k * 0.42, thick: 0.085 }));
    s.add(horn(s.at(x + k * 1.2), y, s.at(16.6), 1.2, { rz: -k * 0.62, bend: k * 0.42, thick: 0.09 }));
    s.add(cyl(0.2, 0.21, 0.09, 14, C.darkGrey, { x: s.at(x) + k * 0.05, y: y + 0.12, z: s.at(18), rz: -k * 0.42 }), cyl(0.175, 0.185, 0.07, 14, tc.main, { x: s.at(x) + k * 0.17, y: y + 0.4, z: s.at(18), rz: -k * 0.42 }));
  }
}

function orcFarm(tc) {
  const s = new Site(2);
  s.plates(0, 0, 10, 5, C.darkTan);
  s.plates(0, 5, 10, 5, C.reddishBrown);
  const y = PLATE;
  s.block(5.5, 3.6, 2, 1, 6, C.black, y, false);
  hut(s, 6.5, 2.2, 2.1, 3, y, tc, { rings: 2, pitch: 0.36, door: true });
  // Mud, trough and hogs.
  s.add(cyl(0.34, 0.36, 0.02, 18, C.brown, { x: s.at(3), y: y + 0.045, z: s.at(6.8) }));
  s.block(0.4, 1, 3, 1, 1, C.tan, y);
  s.add(rbox(3 * PITCH, 0.06, 0.9 * PITCH, C.yellow, { x: s.at(1.4), y: y + PLATE + 0.03, z: s.at(1) }, 0.01));
  const hog = (x, z, ry, k) => {
    const c = Math.cos(ry);
    const n = Math.sin(ry);
    const put = (dx, dz) => ({ x: s.at(x) + (dx * c + dz * n) * k, z: s.at(z) + (dz * c - dx * n) * k });
    const legs = [[-0.06, 0.09], [0.06, 0.09], [-0.06, -0.09], [0.06, -0.09]].map(([dx, dz]) => cyl(0.025 * k, 0.025 * k, 0.09 * k, 8, C.pink, { ...put(dx, dz), y: y + 0.045 * k + 0.02 }));
    s.add(
      ...legs,
      sphere(0.13 * k, C.pink, { ...put(0, 0), y: y + 0.17 * k, ry, sz: 1.35, sy: 0.9 }, 14, 10),
      sphere(0.085 * k, C.pink, { ...put(0, 0.2), y: y + 0.2 * k }, 12, 8),
      cyl(0.04 * k, 0.045 * k, 0.05 * k, 10, '#d07f80', { ...put(0, 0.285), y: y + 0.19 * k, rx: Math.PI / 2, ry: 0, rz: 0 }),
      sphere(0.012 * k, C.black, { ...put(0.04, 0.265), y: y + 0.24 * k }, 6, 5),
      sphere(0.012 * k, C.black, { ...put(-0.04, 0.265), y: y + 0.24 * k }, 6, 5),
    );
  };
  hog(2.6, 6.6, 0.7, 1.15);
  hog(6.2, 7, -0.9, 1.05);
  hog(4.6, 5.6, 2.5, 0.8);
  for (let x = 0; x < 10; x += 1.5) s.stake(x + 0.3, 9.2, y, 0.2 + hash(x * 9) * 0.07, C.brown, C.tan, 0.05);
  s.add(rbox(9.6 * PITCH, 0.04, 0.04, C.darkTan, { x: s.at(4.5), y: y + 0.15, z: s.at(9.2) + 0.05 }, 0.008));
  for (const x of [0.2, 9]) {
    for (const z of [5.2, 7.2]) s.stake(x, z, y, 0.24, C.brown, C.tan, 0.05);
    s.add(rbox(0.04, 0.04, 4.6 * PITCH, C.darkTan, { x: s.at(x), y: y + 0.15, z: s.at(7) }, 0.008));
  }
  return s.done(1.65);
}

function orcBarracks(tc) {
  const s = new Site(3);
  s.plates(0, 0, 15, 15, (x, z) => (z >= 10 ? C.darkTan : C.reddishBrown));
  const y = PLATE;
  // A long house of stacked logs under a low team-colour roof.
  for (let c = 0; c < 5; c++) {
    for (const z of [2, 8]) {
      if (z === 8 && c < 4) {
        s.log(2.9, z, y + c * 0.2, 5, 0.1, false, c % 2 ? C.brown : C.reddishBrown);
        s.log(11.1, z, y + c * 0.2, 5, 0.1, false, c % 2 ? C.brown : C.reddishBrown);
      } else s.log(7, z, y + c * 0.2, 13.4, 0.1, false, c % 2 ? C.brown : C.reddishBrown);
    }
    for (const x of [1, 13]) s.log(x, 5, y + c * 0.2 + 0.05, 7, 0.1, true, c % 2 ? C.reddishBrown : C.brown);
  }
  s.block(5.5, 7, 3, 1, 10, C.black, y, false);
  s.gable(0, 0, 14, 10, y + 1.03, tc.main, tc.dark, C.brown);
  const top = s.top;
  for (const x of [0.6, 13.4]) {
    s.tusk(x, 9.6, y + 0.95, 0.7, x < 7 ? -0.7 : 0.7);
    s.tusk(x, 5, top - 0.1, 0.6, x < 7 ? -0.6 : 0.6);
  }
  skull(s, 7, 10.2, y + 1.18, 1.5);
  // Fighting pit, axes and war drums out front.
  palisade(s, 0.4, 11, 0.4, 14, y, 0.36);
  palisade(s, 0.4, 14.2, 4.6, 14.2, y, 0.36);
  palisade(s, 9.6, 14.2, 13.8, 14.2, y, 0.36);
  palisade(s, 13.8, 11, 13.8, 14, y, 0.36);
  for (const x of [2.3, 3.5]) s.add(cyl(0.016, 0.016, 0.5, 8, C.tan, { x: s.at(x), y: y + 0.24, z: s.at(12), rx: -0.2 }), rbox(0.15, 0.13, 0.025, C.steel, { x: s.at(x) + 0.05, y: y + 0.4, z: s.at(11.8), rx: -0.2 }, 0.01));
  for (const x of [10.6, 12]) s.add(cyl(0.13, 0.11, 0.2, 14, tc.main, { x: s.at(x), y: y + 0.1, z: s.at(12) }), cyl(0.12, 0.12, 0.02, 14, C.bone, { x: s.at(x), y: y + 0.21, z: s.at(12) }));
  s.flag(7, 5, top - 0.05, 0.5, tc, 1.2);
  return s.done(2.45);
}

function orcLumbermill(tc) {
  const s = new Site(3);
  s.plates(0, 0, 15, 15, (x, z) => (hash(x + z * 5) < 0.35 ? C.darkTan : C.reddishBrown));
  const y = PLATE;
  // A canopy of hides on crooked posts over the saw pit.
  s.block(2, 3, 7, 3, 1, C.black, y, false);
  for (const [x, z] of [[1, 1], [10, 1], [1, 8], [10, 8]]) s.post(x, z, y, 1.05, C.brown, 0.085);
  s.log(5.5, 4.5, y + 0.3, 10, 0.13);
  for (const x of [2, 9]) s.block(x, 3, 1, 4, 3, C.brown, y, false);
  s.add(cyl(0.3, 0.3, 0.025, 24, C.steel, { x: s.at(6.5), y: y + 0.46, z: s.at(4.5), rz: Math.PI / 2 }), torus(0.29, 0.022, C.lightGrey, { x: s.at(6.5), y: y + 0.46, z: s.at(4.5), ry: Math.PI / 2 }));
  s.gable(0, 0, 11, 9, y + 1.05, tc.main, tc.dark, null);
  for (const x of [0.4, 10.6]) s.tusk(x, 4.5, s.top - 0.12, 0.55, x < 6 ? -0.6 : 0.6);
  // Log piles, a chopping stump with an axe, and chips on the ground.
  for (const [row, n] of [[0, 3], [1, 2], [2, 1]]) for (let i = 0; i < n; i++) s.log(12.9, 4.5 - (n - 1) * 0.6 + i * 1.2, y + row * 0.2, 0.1, 0.12);
  for (const [row, n] of [[0, 3], [1, 2], [2, 1]]) for (let i = 0; i < n; i++) s.log(13.3 - i * 1.25 - row * 0.62, 5, y + row * 0.21, 8, 0.12, true);
  for (const [row, n] of [[0, 3], [1, 2]]) for (let i = 0; i < n; i++) s.log(4, 13.2 - i * 1.2 - row * 0.6, y + row * 0.2, 6, 0.115);
  s.drum(10, 12, 1.1, 1, y, C.brown, 14);
  s.add(cyl(0.19, 0.19, 0.02, 14, C.tan, { x: s.at(10), y: y + BRICK, z: s.at(12) }), cyl(0.02, 0.02, 0.55, 8, C.tan, { x: s.at(9.4), y: y + BRICK + 0.2, z: s.at(12), rz: 0.55 }), rbox(0.2, 0.18, 0.035, C.steel, { x: s.at(10), y: y + BRICK + 0.04, z: s.at(12), rz: 0.55 }, 0.012));
  skull(s, 5.5, 9.6, y + 1.2, 1.2);
  return s.done(2.4);
}

function orcBlacksmith(tc) {
  const s = new Site(3);
  s.plates(0, 0, 15, 15, (x, z) => (hash(x * 3 + z) < 0.5 ? C.darkGrey : C.darkTan));
  const y = PLATE;
  // A squat stone furnace shaped like a maw.
  s.drum(6, 5.5, 5.2, 3, y, (c) => (c % 2 ? C.darkGrey : '#55585a'), 20);
  s.cone(6, 5.5, 5.2, 0.42, C.darkGrey, y + 3 * BRICK, 3.8, 20);
  s.cone(6, 5.5, 3.9, 0.4, '#55585a', y + 3 * BRICK + 0.42, 2.4, 20);
  const top = y + 3 * BRICK + 0.82;
  s.drum(6, 5.5, 1.8, 2, top, C.darkGrey, 16);
  s.add(cyl(0.3, 0.3, 0.06, 16, C.orange, { x: s.at(6), y: top + 2 * BRICK, z: s.at(5.5) }), cyl(0.2, 0.2, 0.07, 16, C.yellow, { x: s.at(6), y: top + 2 * BRICK + 0.01, z: s.at(5.5) }));
  s.smoke.push([s.at(6), top + 2 * BRICK + 0.1, s.at(5.5)]);
  // Mouth: glowing coals behind iron teeth.
  const mz = s.at(10.2);
  s.add(rbox(4 * PITCH, 0.52, 0.2, C.black, { x: s.at(6), y: y + 0.3, z: mz }, 0.04), rbox(3.4 * PITCH, 0.18, 0.22, C.orange, { x: s.at(6), y: y + 0.14, z: mz + 0.01 }, 0.03), rbox(2.4 * PITCH, 0.1, 0.23, C.yellow, { x: s.at(6), y: y + 0.24, z: mz + 0.01 }, 0.03));
  for (const dx of [-0.3, -0.1, 0.1, 0.3]) s.add(cyl(0.05, 0.003, 0.17, 8, C.bone, { x: s.at(6) + dx, y: y + 0.48, z: mz + 0.12 }));
  s.tusk(1.4, 9.8, y, 1.15, -0.55);
  s.tusk(10.6, 9.8, y, 1.15, 0.55);
  // Team-colour awning over the workbench.
  for (const [x, z] of [[11.5, 2], [14, 2], [11.5, 7], [14, 7]]) s.post(x, z, y, x < 13 ? 1.05 : 0.8, C.brown, 0.05);
  s.add(rbox(3.6 * PITCH, 0.05, 6.4 * PITCH, tc.main, { x: s.at(12.7), y: y + 0.95, z: s.at(4.5), rz: -0.42 }, 0.012));
  for (const z of [2.6, 4.5, 6.4]) s.add(rbox(3.62 * PITCH, 0.055, 0.6 * PITCH, tc.light, { x: s.at(12.7), y: y + 0.952, z: s.at(z), rz: -0.42 }, 0.01));
  s.block(12, 3, 2, 4, 4, C.brown, y, false);
  // Anvil, spare blades and a banner.
  s.block(5, 12.4, 2, 2, 3, C.brown, y, false);
  s.add(rbox(0.44, 0.13, 0.2, C.black, { x: s.at(5.6), y: y + BRICK + 0.07, z: s.at(12.9) }, 0.02), cyl(0.004, 0.08, 0.18, 8, C.black, { x: s.at(5.6) + 0.3, y: y + BRICK + 0.09, z: s.at(12.9), rz: -Math.PI / 2 }));
  for (const x of [9.6, 11]) s.add(cyl(0.018, 0.018, 0.55, 8, C.tan, { x: s.at(x), y: y + 0.27, z: s.at(12), rx: -0.22 }), rbox(0.2, 0.18, 0.03, C.steel, { x: s.at(x) + 0.05, y: y + 0.44, z: s.at(11.8), rx: -0.22 }, 0.012));
  s.flag(1, 13, y, 1.1, tc, 1.2);
  return s.done(2.5);
}

function orcTower(tc, grown = false) {
  if (grown) return boomTower(tc);
  const s = new Site(2);
  s.plates(0, 0, 10, 10, C.reddishBrown);
  const y = PLATE;
  // Four leaning legs braced with crossbeams around a trunk.
  const H = 1.9;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    s.add(cyl(0.07, 0.095, H + 0.05, 10, C.brown, { x: sx * 0.56, y: y + H / 2, z: sz * 0.56, rx: -sz * 0.13, rz: sx * 0.13 }));
  }
  s.drum(4.5, 4.5, 1.6, 7, y, (c) => (c % 2 ? C.reddishBrown : C.brown), 14);
  for (const k of [0.55, 1.2]) {
    for (const z of [-1, 1]) s.add(cyl(0.04, 0.04, 1.35, 8, C.darkTan, { y: y + k, z: z * (0.72 - k * 0.13), rz: Math.PI / 2 }));
    for (const x of [-1, 1]) s.add(cyl(0.04, 0.04, 1.35, 8, C.darkTan, { y: y + k, x: x * (0.72 - k * 0.13), rx: Math.PI / 2 }));
  }
  const deck = y + H;
  s.plates(1, 1, 8, 8, C.brown, deck, 8, false);
  for (let i = 0; i <= 7; i++) {
    const h = 0.26 + hash(i * 7) * 0.1;
    s.stake(1 + i, 8, deck + PLATE, h, C.reddishBrown);
    s.stake(1 + i, 1, deck + PLATE, h, C.reddishBrown);
    if (i > 0 && i < 7) {
      s.stake(1, 1 + i, deck + PLATE, h, C.reddishBrown);
      s.stake(8, 1 + i, deck + PLATE, h, C.reddishBrown);
    }
  }
  // A canopy on a central mast.
  s.post(4.5, 4.5, deck + PLATE, 0.85, C.brown, 0.07);
  s.cone(4.5, 4.5, 4, 0.4, tc.main, deck + PLATE + 0.7, 1.7, 14);
  s.cone(4.5, 4.5, 1.85, 0.36, tc.dark, deck + PLATE + 1.1, 0.2, 14);
  s.add(rbox(0.07, 0.06, 0.55, C.brown, { x: 0.2, y: deck + PLATE + 0.42, z: 0.35 }, 0.01), torus(0.25, 0.022, C.bone, { x: 0.2, y: deck + PLATE + 0.44, z: 0.36, rx: Math.PI / 2, rz: 0.5 }, 2.2));
  s.tusk(0.2, 9, y, 0.75, -0.6);
  s.tusk(8.8, 9, y, 0.75, 0.6);
  skull(s, 4.5, 9.1, deck + 0.05, 1.3);
  return s.done(3.45);
}

// ---- neutral --------------------------------------------------------------------

function goldmine() {
  const s = new Site(3);
  s.plates(0, 0, 15, 15, (x, z) => (z >= 10 ? C.tan : hash(x + z * 3) < 0.4 ? C.darkTan : C.tan));
  const y = PLATE;
  // A hill of grey bricks, highest at the back, hollow behind the entrance.
  const rock = (c, i) => (hash(c * 31 + i * 7) < 0.35 ? C.lightGrey : C.darkGrey);
  const hill = (x, z) => {
    const dx = (x - 7) / 7.4;
    const dz = (z - 4.6) / 5.6;
    const d = 1 - dx * dx - dz * dz;
    if (d <= 0) return 0;
    return Math.max(1, Math.round(Math.sqrt(d) * 6.4 + (hash(x * 13 + z * 37) - 0.5) * 2));
  };
  const cells = 2;
  const list = [];
  for (let z = 0; z < 10; z += cells) {
    for (let x = 0; x < 15; x += cells) {
      const inMouth = x >= 4 && x < 10 && z >= 6;
      const h = inMouth ? 0 : hill(x + 0.5, z + 0.5);
      if (h > 0) list.push({ x, z, h });
    }
  }
  const top = Math.max(...list.map((q) => q.h));
  const heightOf = (x, z) => list.find((q) => q.x === x && q.z === z)?.h || 0;
  for (let c = 0; c < top; c++) {
    for (const { x, z, h } of list) {
      if (c >= h) continue;
      const w = Math.min(cells, 15 - x);
      const buried = c < h - 1 && [[-2, 0], [2, 0], [0, -2], [0, 2]].every(([dx, dz]) => heightOf(x + dx, z + dz) > c);
      if (buried) continue;
      const i = x * 5 + z * 11;
      const cx = s.at(x + (w - 1) / 2);
      const cz = s.at(z + 0.5);
      // Outer edges end in slopes so the hill has shoulders.
      const front = heightOf(x, z + 2) <= c;
      const back = heightOf(x, z - 2) <= c;
      if (c === h - 1 && w === 2 && (front || back) && hash(i + c) < 0.7) s.add(slope(2, 2, rock(c, i), cx, y + c * BRICK, cz, front ? 0 : Math.PI));
      else s.block(x, z, w, cells, 3, rock(c, i), y + c * BRICK, c === h - 1);
    }
  }
  // Timber entrance, dark inside.
  s.block(5, 7, 4, 2, 11, C.black, y, false);
  s.block(4, 8, 1, 2, 12, C.reddishBrown, y, false);
  s.block(9, 8, 1, 2, 12, C.reddishBrown, y, false);
  s.block(3, 8, 8, 2, 3, C.brown, y + 4 * BRICK);
  // Gold showing in the rock and spilling out.
  const nugget = (x, z, yy, r) => s.add(sphere(r, C.yellow, { x: s.at(x), y: yy, z: s.at(z), sy: 0.8 }, 10, 7));
  for (const [x, z, yy, r] of [[2, 9.6, 0.3, 0.1], [3, 7.9, 0.75, 0.09], [11.5, 9.7, 0.35, 0.1], [12.6, 7.8, 0.6, 0.09], [6, 9.7, 1.24, 0.07], [8, 9.8, 1.24, 0.08]]) nugget(x, z, yy, r);
  // Rails and a cart heaped with gold.
  for (const x of [6, 8]) s.add(rbox(0.03, 0.03, 6 * PITCH, C.steel, { x: s.at(x), y: y + 0.075, z: s.at(12) }, 0.004));
  for (let z = 10; z < 15; z += 1.3) s.add(rbox(3 * PITCH, 0.035, 0.09, C.brown, { x: s.at(7), y: y + 0.05, z: s.at(z) }, 0.006));
  s.add(rbox(0.46, 0.24, 0.5, C.darkGrey, { x: s.at(7), y: y + 0.27, z: s.at(12) }, 0.03), rbox(0.38, 0.04, 0.42, C.brown, { x: s.at(7), y: y + 0.385, z: s.at(12) }, 0.01));
  for (const [x, z] of [[-0.2, -0.15], [0.2, -0.15], [-0.2, 0.15], [0.2, 0.15]]) s.add(cyl(0.075, 0.075, 0.04, 14, C.black, { x: s.at(7) + x, y: y + 0.13, z: s.at(12) + z, rz: Math.PI / 2 }));
  const heap = [];
  for (let i = 0; i < 11; i++) heap.push(sphere(0.07, C.yellow, { x: s.at(7) + (hash(i * 3) - 0.5) * 0.3, y: y + 0.41 + hash(i * 5) * 0.07, z: s.at(12) + (hash(i * 7) - 0.5) * 0.34 }, 10, 7));
  s.add(...heap);
  for (const x of [1.5, 12.5]) s.add(roundBrick(1, C.yellow, s.at(x), y, s.at(12)), roundBrick(1, C.yellow, s.at(x) + 0.2, y, s.at(12.6)), roundBrick(1, C.yellow, s.at(x) + 0.06, y + PLATE, s.at(12.3)));
  // A lantern on each post.
  for (const x of [4, 9]) s.add(cyl(0.045, 0.045, 0.1, 10, C.yellow, { x: s.at(x), y: y + 0.75, z: s.at(9.8) }), cyl(0.02, 0.055, 0.05, 10, C.black, { x: s.at(x), y: y + 0.82, z: s.at(9.8) }));
  return s.done(1.9);
}

/**
 * A gun emplacement, the same for every side. The gun is a mesh of its own so
 * that it can turn: `gun.at` is its pivot, it points to +Z, and `gun.muzzle`
 * is where shells leave it, as [height above the pivot, distance out].
 */
/** Four iron balls in the front corner. */
function pile(s, y) {
  const shot = (x, z, up) => sphere(0.082, C.black, { x: s.at(x), y: y + 0.08 + up, z: s.at(z) }, 14, 10);
  s.add(shot(0, 9, 0), shot(0.85, 9.05, 0), shot(0.05, 8.15, 0), shot(0.35, 8.7, 0.125));
}

function cannon(tc) {
  const s = new Site(2);
  s.plates(0, 0, 10, 10, (x, z) => ((x + z) % 10 ? C.darkTan : C.tan));
  const y = PLATE;
  const corner = (x, z) => (x === 1 || x === 8) && (z === 1 || z === 8);
  s.walls(1, 1, 8, 8, 2, y, mixed(C.lightGrey, C.darkGrey, 0.24, C.darkGrey), corner);
  for (const [x, z] of [[1, 1], [8, 1], [1, 8], [8, 8]]) for (let c = 0; c < 2; c++) s.add(roundBrick(3, c ? C.lightGrey : C.darkGrey, s.at(x), y + c * BRICK, s.at(z)));
  const deck = y + 2 * BRICK;
  s.plates(1, 1, 8, 8, C.darkGrey, deck, 4, false);
  // Parapet: two merlons to a side, capped in team colour, with the corners left open.
  for (const k of [2, 6]) {
    for (const edge of [1, 8]) {
      s.block(k, edge, 2, 1, 3, C.lightGrey, deck + PLATE, false).block(k, edge, 2, 1, 1, tc.main, deck + PLATE + BRICK);
      s.block(edge, k, 1, 2, 3, C.lightGrey, deck + PLATE, false).block(edge, k, 1, 2, 1, tc.main, deck + PLATE + BRICK);
    }
  }
  s.shield(4.5, 8.62, y + 1.05 * BRICK, tc, 0.19);
  // Shot stacked on one side, a powder keg on the other, a pennant behind.
  pile(s, y);
  s.add(roundBrick(3, C.reddishBrown, s.at(9), y, s.at(9)), cyl(0.102, 0.102, 0.025, 12, C.darkGrey, { x: s.at(9), y: y + 0.06, z: s.at(9) }), cyl(0.102, 0.102, 0.025, 12, C.darkGrey, { x: s.at(9), y: y + 0.18, z: s.at(9) }));
  s.flag(0.2, 0.2, y, 1.25, tc, 0.9);
  return { ...s.done(1.25), gun: gunOn(tc, deck + PLATE) };
}

/** The gun of a cannon or a tower: it turns on a round plate at height `floor`. */
function gunOn(tc, floor) {
  const pitch = 0.42;
  const along = (d) => ({ y: 0.36 + Math.sin(pitch) * d, z: -0.05 + Math.cos(pitch) * d, rx: Math.PI / 2 - pitch });
  const gun = [cyl(0.48, 0.48, PLATE - 0.006, 28, C.darkTan, { y: PLATE / 2 })];
  for (const x of [-0.27, 0.27]) {
    gun.push(brick(1, 3, 3, C.reddishBrown, x, PLATE, -0.02, { studs: false }), slope(1, 2, C.reddishBrown, x, PLATE + BRICK, -0.06, 0, { studs: false }));
    gun.push(cyl(0.05, 0.05, 0.03, 12, C.yellow, { x: x * 1.4, y: 0.33, z: 0.02, rz: Math.PI / 2 }));
  }
  gun.push(
    cyl(0.165, 0.2, 0.62, 20, C.black, along(0.2)),
    sphere(0.2, C.black, along(-0.11), 20, 12),
    sphere(0.06, C.black, along(-0.33), 12, 8),
    cyl(0.205, 0.208, 0.05, 20, C.darkGrey, along(0.0)),
    cyl(0.198, 0.203, 0.08, 20, tc.main, along(0.27)),
    cyl(0.225, 0.19, 0.12, 20, C.black, along(0.5)),
    cyl(0.23, 0.23, 0.035, 20, C.darkGrey, along(0.57)),
    cyl(0.145, 0.145, 0.012, 20, '#050505', along(0.585)),
  );
  const { y: up, z: out } = along(0.6);
  return { geometry: merge(gun), at: [0, floor, 0], muzzle: [up, out] };
}

/** The guard tower with a gun: stouter, bound in black, and open at the top. */
function cannonTower(tc) {
  const s = new Site(2);
  s.plates(0, 0, 10, 10, C.lightGrey);
  const y = PLATE;
  s.drum(4.5, 4.5, 4.4, 1, y, C.darkGrey, 24);
  s.drum(4.5, 4.5, 4, 5, y + BRICK, (c) => (c === 1 || c === 4 ? C.black : hash(c * 5) < 0.3 ? C.darkGrey : C.lightGrey), 24);
  s.door(4, 8.6, 2, 2.4 * BRICK, y);
  s.shield(4.5, 8.75, y + 4.1 * BRICK, tc, 0.19);
  for (const x of [1.4, 7.6]) s.add(rbox(0.09, 0.2, 0.08, C.black, { x: s.at(x), y: y + 3.6 * BRICK, z: s.at(7.05), ry: x < 4 ? -0.88 : 0.88 }, 0.01));
  const deck = y + 6 * BRICK;
  s.drum(4.5, 4.5, 4.7, 1, deck, C.darkGrey, 24);
  const rim = deck + BRICK;
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * Math.PI * 2;
    const at = (h) => ({ x: Math.sin(a) * 0.82, y: rim + h, z: Math.cos(a) * 0.82, ry: a });
    s.add(rbox(0.36, 0.17, 0.17, C.lightGrey, at(0.085), 0.012), rbox(0.36, 0.06, 0.17, tc.main, at(0.2), 0.012));
  }
  s.flag(0.7, 0.7, rim, 0.95, tc, 0.9);
  pile(s, y);
  return { ...s.done(2.35), gun: gunOn(tc, rim) };
}

/** The orcs' answer to it, of logs, stakes and iron. */
function boomTower(tc) {
  const s = new Site(2);
  s.plates(0, 0, 10, 10, C.reddishBrown);
  const y = PLATE;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.add(cyl(0.09, 0.12, 1.3, 10, C.brown, { x: sx * 0.72, y: y + 0.62, z: sz * 0.72, rx: -sz * 0.2, rz: sx * 0.2 }));
  s.drum(4.5, 4.5, 3.6, 6, y, (c) => (c === 3 ? C.darkGrey : c % 2 ? C.reddishBrown : C.brown), 20);
  ironTeeth(s, 4.5, 4.5, 3.7, y + 3.4 * BRICK, 14, 0.24);
  s.door(4, 8.3, 2, 2.2 * BRICK, y);
  const deck = y + 6 * BRICK;
  s.drum(4.5, 4.5, 4.5, 1, deck, C.brown, 20);
  const rim = deck + BRICK;
  for (let k = 0; k < 14; k++) {
    const a = ((k + 0.5) / 14) * Math.PI * 2;
    s.add(cyl(0.008, 0.07, 0.4, 8, k % 2 ? C.bone : C.darkTan, { x: Math.sin(a) * 0.9, y: rim + 0.1, z: Math.cos(a) * 0.9, rx: Math.cos(a) * 0.55, rz: -Math.sin(a) * 0.55 }));
  }
  for (const a of [-1.0, 1.0]) s.add(rbox(0.36, 0.5, 0.05, tc.main, { x: Math.sin(a) * 0.76, y: y + 0.45, z: Math.cos(a) * 0.76, ry: a }, 0.012), rbox(0.37, 0.07, 0.06, tc.light, { x: Math.sin(a) * 0.76, y: y + 0.3, z: Math.cos(a) * 0.76, ry: a }, 0.01));
  s.tusk(1.2, 9, y, 0.85, -0.5);
  s.tusk(7.8, 9, y, 0.85, 0.5);
  skull(s, 4.5, 8.7, y + 4.3 * BRICK, 1.3);
  s.flag(0.9, 0.9, rim, 0.95, tc, 0.9);
  return { ...s.done(2.35), gun: gunOn(tc, rim) };
}

/** Fills its tile, so that a line of them joins up whichever way it runs. */
function humanWall(tc) {
  const s = new Site(1);
  for (let c = 0; c < 3; c++) {
    const y = c * BRICK;
    const tone = (k) => ((c + k) % 3 ? C.lightGrey : C.darkGrey);
    const w = c % 2 ? 2 : 3;
    s.block(0, 0, w, 5, 3, tone(0), y, false).block(w, 0, 5 - w, 5, 3, tone(1), y, false);
  }
  const top = 3 * BRICK;
  s.block(0, 0, 5, 5, 1, C.lightGrey, top);
  for (const [x, z] of [[0, 0], [4, 0], [0, 4], [4, 4]]) s.block(x, z, 1, 1, 3, C.darkGrey, top + PLATE);
  s.add(rbox(0.3, 0.34, 0.03, C.yellow, { y: 0.4, z: 0.508 }, 0.02), rbox(0.24, 0.28, 0.04, tc.main, { y: 0.4, z: 0.512 }, 0.02));
  return s.done(top + PLATE + BRICK);
}

function orcWall(tc) {
  const s = new Site(1);
  s.block(0, 0, 5, 5, 1, C.reddishBrown, 0, false);
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 5; j++) {
      // Only the outer logs can be seen below the points.
      const h = 0.66 + hash(i * 7 + j * 3) * 0.16;
      const x = s.at(i);
      const z = s.at(j);
      s.add(cyl(PITCH / 2 - 0.004, PITCH / 2 - 0.004, h, 8, (i + j) % 3 ? C.reddishBrown : C.brown, { x, y: PLATE + h / 2, z }), cyl(0.012, PITCH / 2 - 0.006, 0.16, 8, C.tan, { x, y: PLATE + h + 0.08, z }));
    }
  }
  for (const k of [-1, 1]) s.add(rbox(1, 0.11, 0.03, tc.main, { y: 0.5, z: k * 0.5 }, 0.01), rbox(0.03, 0.11, 1, tc.main, { x: k * 0.5, y: 0.5 }, 0.01));
  return s.done(1.0);
}

const DESIGNS = {
  human: { wall: humanWall, townhall: humanTownhall, farm: humanFarm, barracks: humanBarracks, lumbermill: humanLumbermill, blacksmith: humanBlacksmith, tower: humanTower, ...harbour.human, ...sanctum.human },
  orc: { wall: orcWall, townhall: orcTownhall, farm: orcFarm, barracks: orcBarracks, lumbermill: orcLumbermill, blacksmith: orcBlacksmith, tower: orcTower, ...harbour.orc, ...sanctum.orc, ...stronghold },
  elf: { ...glade, ...outskirts },
};
// The same whoever owns them.
const COMMON = { goldmine, piggybank: piggyBank, cannon, belltower: harbour.belltower, oilpatch: harbour.oilpatch };

/**
 * Builds a design, or returns null if there isn't one for this building.
 * `keep` asks for a town hall as it looks once it has been turned into one, or a tower with its gun.
 */
export function design(type, faction, owner, keep = false) {
  const make = COMMON[type] || DESIGNS[faction]?.[type];
  return make ? make(teamColors(owner), keep) : null;
}
