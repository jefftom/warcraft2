// Brick building designs, human and orc. Each design is an ordered list of
// pieces (foundation first, roof last) laid on a grid of studs, five to a map
// tile, with the front of the building facing +Z. See BrickBuildingLayer.

import { teamColors } from '../palette.js';
import { hash } from '../geo.js';
import { BRICK, BRICK_COLORS as C, PITCH, PLATE, brick, conePiece, cyl, merge, rbox, ridge, roundBrick, slope, sphere, stud, torus } from './kit.js';

/** Collects the pieces of one building on an N x N stud footprint. */
class Site {
  constructor(tiles) {
    this.N = tiles * 5;
    this.pieces = [];
    this.smoke = []; // chimney tops, in local coordinates
    this.height = 1;
  }

  // Stud index to a local coordinate (0 is the middle of the footprint).
  at(i) {
    return (i - (this.N - 1) / 2) * PITCH;
  }

  add(...geos) {
    this.pieces.push(merge(geos));
    return this;
  }

  /** A brick covering studs x..x+w-1, z..z+d-1, `plates` tall, base at y. */
  block(x, z, w, d, plates, color, y = 0, studs = true) {
    return this.add(brick(w, d, plates, color, this.at(x + (w - 1) / 2), y, this.at(z + (d - 1) / 2), { studs }));
  }

  /** Splits a large plate into smaller ones so it assembles piece by piece. */
  plates(x, z, w, d, color, y = 0, step = 5, studs = true) {
    for (let j = 0; j < d; j += step) {
      for (let i = 0; i < w; i += step) {
        const c = typeof color === 'function' ? color(x + i, z + j) : color;
        this.block(x + i, z + j, Math.min(step, w - i), Math.min(step, d - j), 1, c, y, studs);
      }
    }
    return this;
  }

  /**
   * Four walls in a staggered bond around studs x0..x1, z0..z1.
   * `hole(x, z, course)` leaves gaps for doors and windows.
   */
  walls(x0, z0, x1, z1, courses, y, color, hole = () => false, longest = 3) {
    for (let c = 0; c < courses; c++) {
      const top = c === courses - 1;
      const run = (n, cell, lay) => {
        let i = 0;
        let first = c % 2 ? 1 + (c % 4 === 3 ? 1 : 0) : longest;
        while (i < n) {
          if (cell(i)) {
            i++;
            continue;
          }
          let len = 1;
          while (len < first && i + len < n && !cell(i + len)) len++;
          first = longest;
          lay(i, len, color(c, i));
          i += len;
        }
      };
      const yy = y + c * BRICK;
      run(x1 - x0 + 1, (i) => hole(x0 + i, z1, c), (i, len, col) => this.block(x0 + i, z1, len, 1, 3, col, yy, top));
      run(x1 - x0 + 1, (i) => hole(x0 + i, z0, c), (i, len, col) => this.block(x0 + i, z0, len, 1, 3, col, yy, top));
      run(z1 - z0 - 1, (i) => hole(x0, z0 + 1 + i, c), (i, len, col) => this.block(x0, z0 + 1 + i, 1, len, 3, col, yy, top));
      run(z1 - z0 - 1, (i) => hole(x1, z0 + 1 + i, c), (i, len, col) => this.block(x1, z0 + 1 + i, 1, len, 3, col, yy, top));
    }
    return this;
  }

  /**
   * A gable roof over studs x0..x1, z0..z1 (including overhang) with its ridge
   * along X, or along Z when `alongZ`. `fill` colours the gable ends.
   */
  gable(x0, z0, x1, z1, y, color, ridgeColor, fill, alongZ = false) {
    const [a0, a1, b0, b1] = alongZ ? [z0, z1, x0, x1] : [x0, x1, z0, z1];
    const len = a1 - a0 + 1;
    const ry = alongZ ? Math.PI / 2 : 0;
    const pos = (a, b) => (alongZ ? [this.at(b), this.at(a)] : [this.at(a), this.at(b)]);
    let k = 0;
    let yy = y;
    const strips = (put) => {
      for (let i = 0; i < len; i += 4) {
        const w = Math.min(4, len - i);
        put(w, a0 + i + (w - 1) / 2);
      }
    };
    for (; b1 - b0 + 1 - 2 * k > 4; k++, yy += BRICK) {
      const shade = typeof color === 'function' ? color(k) : color;
      strips((w, a) => {
        const [fx, fz] = pos(a, b1 - k - 0.5);
        this.add(slope(w, 2, shade, fx, yy, fz, ry, { studs: false }));
        const [bx, bz] = pos(a, b0 + k + 0.5);
        this.add(slope(w, 2, shade, bx, yy, bz, ry + Math.PI, { studs: false }));
      });
      const gap = b1 - b0 + 1 - 2 * k - 4;
      if (gap > 0 && fill) {
        for (const a of [a0 + 1, a1 - 1]) {
          const mid = (b0 + b1) / 2;
          const [ex, ez] = pos(a, mid);
          this.add(alongZ ? brick(gap, 1, 3, fill, ex, yy, ez, { studs: false }) : brick(1, gap, 3, fill, ex, yy, ez, { studs: false }));
        }
      }
    }
    const rest = b1 - b0 + 1 - 2 * k;
    strips((w, a) => {
      const [x, z] = pos(a, (b0 + b1) / 2);
      this.add(ridge(w, rest, ridgeColor, x, yy, z, ry));
    });
    this.top = yy + BRICK;
    return this;
  }

  /** Round tower of radius r studs centred on stud (x, z). */
  drum(x, z, r, courses, y, color, segs = 18) {
    for (let c = 0; c < courses; c++) {
      const col = typeof color === 'function' ? color(c) : color;
      this.add(cyl(r * PITCH - 0.004, r * PITCH - 0.004, BRICK - 0.008, segs, col, { x: this.at(x), y: y + (c + 0.5) * BRICK, z: this.at(z) }));
    }
    return this;
  }

  cone(x, z, r, h, color, y, top = 0.2, segs = 18) {
    return this.add(conePiece(r * PITCH, top * PITCH, h, color, this.at(x), y, this.at(z), false, segs));
  }

  /** A pennant on a pole. */
  flag(x, z, y, h, tc, size = 1) {
    const px = this.at(x);
    const pz = this.at(z);
    return this.add(
      cyl(0.018, 0.022, h, 8, C.darkGrey, { x: px, y: y + h / 2, z: pz }),
      sphere(0.035, C.yellow, { x: px, y: y + h, z: pz }, 8, 6),
      rbox(0.32 * size, 0.2 * size, 0.024, tc.main, { x: px + 0.17 * size, y: y + h - 0.13 * size, z: pz }, 0.006),
      rbox(0.32 * size, 0.045 * size, 0.03, tc.light, { x: px + 0.17 * size, y: y + h - 0.13 * size, z: pz }, 0.004),
    );
  }

  /** A door slab with planks and a knob, facing +Z. */
  door(x, z, w, h, y, color = C.reddishBrown) {
    const cx = this.at(x + (w - 1) / 2);
    const cz = this.at(z);
    const W = w * PITCH - 0.03;
    const geos = [
      rbox(W, h - 0.02, PITCH * 0.5, color, { x: cx, y: y + h / 2, z: cz }, 0.01),
      sphere(0.022, C.yellow, { x: cx + W * 0.36, y: y + h * 0.46, z: cz + PITCH * 0.28 }, 8, 6),
    ];
    for (const k of [0.25, 0.75]) geos.push(rbox(W * 0.96, 0.035, 0.02, C.darkGrey, { x: cx, y: y + h * k, z: cz + PITCH * 0.26 }, 0.004));
    return this.add(...geos);
  }

  /** A framed window; `axis` is the wall's facing. */
  window(x, z, w, h, y, axis = 'z', lit = C.transClear) {
    const W = w * PITCH - 0.01;
    const cx = this.at(axis === 'z' ? x + (w - 1) / 2 : x);
    const cz = this.at(axis === 'z' ? z : z + (w - 1) / 2);
    const box = (bw, bh, bd, col, r) => rbox(axis === 'z' ? bw : bd, bh, axis === 'z' ? bd : bw, col, { x: cx, y: y + h / 2, z: cz }, r);
    return this.add(box(W, h - 0.01, PITCH * 0.6, C.white, 0.008), box(W * 0.78, h * 0.78, PITCH * 0.7, lit, 0.004), box(0.014, h * 0.78, PITCH * 0.74, C.white, 0.002));
  }

  /** Battlements along a rectangle's edge. */
  battlements(x0, z0, x1, z1, y, color) {
    const put = (x, z) => this.block(x, z, 1, 1, 2, color, y);
    for (let x = x0; x <= x1; x += 2) {
      put(x, z1);
      put(x, z0);
    }
    for (let z = z0 + 2; z < z1; z += 2) {
      put(x0, z);
      put(x1, z);
    }
    return this;
  }

  /** A log lying along X (or Z), with pale cut ends. */
  log(x, z, y, len, r = 0.09, alongZ = false, color = C.reddishBrown) {
    const t = { x: this.at(x), y: y + r, z: this.at(z), ...(alongZ ? { rx: Math.PI / 2 } : { rz: Math.PI / 2 }) };
    const L = len * PITCH;
    return this.add(cyl(r, r, L, 12, color, t), cyl(r * 0.78, r * 0.78, L + 0.012, 12, C.tan, t));
  }

  post(x, z, y, h, color = C.reddishBrown, r = 0.05) {
    return this.add(cyl(r, r, h, 10, color, { x: this.at(x), y: y + h / 2, z: this.at(z) }));
  }

  /** A sharpened palisade stake. */
  stake(x, z, y, h, color = C.brown, tip = C.tan, r = 0.085) {
    const px = this.at(x);
    const pz = this.at(z);
    return this.add(cyl(r, r, h, 10, color, { x: px, y: y + h / 2, z: pz }), cyl(0.004, r, r * 2, 10, tip, { x: px, y: y + h + r, z: pz }));
  }

  /** A curved tusk rising from (x, z), leaning along `lean` (radians about Z). */
  tusk(x, z, y, size, lean, ry = 0, color = C.bone) {
    const geos = [];
    let px = this.at(x);
    let py = y;
    const pz = this.at(z);
    let a = lean;
    const n = 5;
    for (let i = 0; i < n; i++) {
      const L = size / n;
      const r0 = 0.075 * size * (1 - i / n);
      const r1 = 0.075 * size * (1 - (i + 1) / n) + 0.002;
      const dx = Math.sin(a) * L;
      const dy = Math.cos(a) * L;
      geos.push(cyl(r1, r0, L * 1.08, 10, color, { x: px + (dx / 2) * Math.cos(ry), y: py + dy / 2, z: pz - (dx / 2) * Math.sin(ry), ry, rz: -a }));
      px += dx * Math.cos(ry);
      py += dy;
      a -= lean * 0.55;
    }
    return this.add(...geos);
  }

  /** A little fire: flame pieces over crossed logs. */
  flame(x, z, y, s = 1) {
    const px = this.at(x);
    const pz = this.at(z);
    return this.add(
      cyl(0.004, 0.07 * s, 0.24 * s, 8, C.orange, { x: px, y: y + 0.12 * s, z: pz }),
      cyl(0.004, 0.045 * s, 0.17 * s, 8, C.yellow, { x: px + 0.05 * s, y: y + 0.085 * s, z: pz + 0.03 * s }),
      cyl(0.004, 0.045 * s, 0.15 * s, 8, C.orange, { x: px - 0.05 * s, y: y + 0.075 * s, z: pz + 0.02 * s }),
    );
  }

  shield(x, z, y, tc, r = 0.13) {
    const t = (dz) => ({ x: this.at(x), y, z: this.at(z) + dz, rx: Math.PI / 2 });
    return this.add(cyl(r, r, 0.03, 16, tc.light, t(0)), cyl(r * 0.8, r * 0.8, 0.035, 16, tc.main, t(0.004)), sphere(r * 0.25, C.yellow, { x: this.at(x), y, z: this.at(z) + 0.02, sz: 0.6 }, 10, 6));
  }

  done(height) {
    return { pieces: this.pieces, smoke: this.smoke, height };
  }
}

// Mostly one colour with the odd brick in another, as if from a mixed box.
const mixed = (main, odd, chance = 0.16, foot = null) => (c, i) => (foot && c === 0 ? foot : hash(c * 97 + i * 13 + 5) < chance ? odd : main);

// ---- humans -----------------------------------------------------------------

function humanTownhall(tc) {
  const s = new Site(4);
  const stone = mixed(C.lightGrey, C.darkGrey, 0.14, C.darkGrey);
  s.plates(0, 0, 20, 15, C.lightGrey);
  s.plates(0, 15, 7, 5, C.green);
  s.plates(13, 15, 7, 5, C.green);
  s.plates(7, 15, 6, 5, C.tan);
  const y = PLATE;
  // The keep, with a gate and two tall windows.
  const gate = (x, z, c) => z === 14 && x >= 8 && x <= 11 && c < 4;
  const win = (x, z, c) => z === 14 && (x === 5 || x === 14) && c >= 2 && c <= 3;
  s.walls(3, 3, 16, 14, 6, y, stone, (x, z, c) => gate(x, z, c) || win(x, z, c));
  s.door(8, 14, 4, 4 * BRICK, y);
  s.window(5, 14, 1, 2 * BRICK, y + 2 * BRICK, 'z', C.yellow);
  s.window(14, 14, 1, 2 * BRICK, y + 2 * BRICK, 'z', C.yellow);
  const deck = y + 6 * BRICK;
  s.plates(3, 3, 14, 12, C.darkGrey, deck, 7, false);
  s.battlements(5, 3, 15, 14, deck + PLATE, C.lightGrey);
  // The great hall rises behind the battlements under the main roof.
  const hall = deck + PLATE;
  s.walls(5, 5, 14, 11, 3, hall, mixed(C.white, C.tan, 0.2), (x, z, c) => z === 11 && c === 1 && (x === 7 || x === 12));
  s.window(7, 11, 1, BRICK, hall + BRICK, 'z', C.yellow);
  s.window(12, 11, 1, BRICK, hall + BRICK, 'z', C.yellow);
  s.shield(9.5, 11.7, hall + 1.6 * BRICK, tc, 0.18);
  s.gable(4, 4, 15, 12, hall + 3 * BRICK, tc.main, tc.dark, C.white);
  s.block(12, 7, 2, 2, 9, C.darkGrey, hall + 4 * BRICK);
  s.smoke.push([s.at(12.5), hall + 7.4 * BRICK, s.at(7.5)]);
  // Four round corner towers with cone roofs.
  for (const [x, z] of [[2, 2], [17, 2], [2, 15], [17, 15]]) {
    s.drum(x, z, 2.2, 9, y, (c) => (c % 4 === 3 ? C.darkGrey : C.lightGrey));
    s.drum(x, z, 2.5, 1, y + 9 * BRICK, C.darkGrey);
    if (z === 15) s.window(x, z + 2.05, 1, 1.4 * BRICK, y + 6 * BRICK, 'z', C.yellow);
    s.cone(x, z, 2.7, 0.42, tc.main, y + 10 * BRICK, 1.5);
    s.cone(x, z, 1.5, 0.42, tc.main, y + 10 * BRICK + 0.42, 0.25);
    s.add(sphere(0.05, C.yellow, { x: s.at(x), y: y + 10 * BRICK + 0.87, z: s.at(z) }, 10, 8));
  }
  s.flag(9.5, 8, s.top - 0.02, 0.62, tc, 1.25);
  // Hedges by the gate.
  for (const x of [5, 14]) s.add(sphere(0.15, C.brightGreen, { x: s.at(x), y: y + 0.13, z: s.at(17.5) }, 12, 8), stud(C.brightGreen, s.at(x), y + 0.26, s.at(17.5)));
  return s.done(3.6);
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
  s.shield(7, 9.1, y + 4.55 * BRICK, tc, 0.16);
  for (const a of [0.8, -0.8]) s.add(rbox(0.03, 0.5, 0.015, C.steel, { x: s.at(7), y: y + 4.55 * BRICK, z: s.at(9) + 0.01, rz: a }, 0.004));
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

function humanTower(tc) {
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
  s.battlements(2, 1, 8, 8, deck + PLATE, C.lightGrey);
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

const hide = (c, i) => (hash(c * 61 + i * 29 + 3) < 0.25 ? C.darkTan : C.brown);

/** A round hut with a stepped team-colour roof; returns the roof's top. */
function hut(s, x, z, r, courses, y, tc, opts = {}) {
  s.drum(x, z, r, courses, y, (c) => (c % 2 ? C.brown : C.reddishBrown), 22);
  // Log ribs stand proud of the wall.
  const ribs = Math.round(r * 2.4);
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * Math.PI * 2 + 0.3;
    if (opts.door && Math.cos(a) > 0.9) continue;
    s.post(x + Math.sin(a) * r, z + Math.cos(a) * r, y, courses * BRICK + 0.03, C.darkTan, 0.055);
  }
  const top = y + courses * BRICK;
  const rings = opts.rings || 3;
  let yy = top;
  const R = r + 0.9;
  for (let k = 0; k < rings; k++) {
    const r0 = R * (1 - k / rings) + (k ? 0.12 : 0);
    const r1 = R * (1 - (k + 1) / rings) + 0.25;
    s.cone(x, z, r0, opts.pitch || 0.34, k % 2 ? tc.dark : tc.main, yy, r1, 22);
    yy += opts.pitch || 0.34;
  }
  return yy;
}

/** A row of stakes from (x0, z0) to (x1, z1), uneven like cut timber. */
function palisade(s, x0, z0, x1, z1, y, h) {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0)));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const z = z0 + ((z1 - z0) * i) / n;
    s.stake(x, z, y, h * (0.85 + hash(Math.round(x * 31 + z * 17)) * 0.3), i % 3 ? C.brown : C.reddishBrown);
  }
}

/** A horned skull ornament facing +Z. */
function skull(s, x, z, y, k = 1) {
  const px = s.at(x);
  const pz = s.at(z);
  s.add(
    sphere(0.12 * k, C.bone, { x: px, y, z: pz, sz: 0.8 }, 12, 8),
    rbox(0.13 * k, 0.1 * k, 0.1 * k, C.bone, { x: px, y: y - 0.11 * k, z: pz + 0.02 * k }, 0.01),
    sphere(0.03 * k, C.black, { x: px - 0.045 * k, y: y, z: pz + 0.085 * k }, 8, 6),
    sphere(0.03 * k, C.black, { x: px + 0.045 * k, y: y, z: pz + 0.085 * k }, 8, 6),
    cyl(0.004, 0.035 * k, 0.22 * k, 8, C.darkTan, { x: px - 0.17 * k, y: y + 0.09 * k, z: pz, rz: 1.0 }),
    cyl(0.004, 0.035 * k, 0.22 * k, 8, C.darkTan, { x: px + 0.17 * k, y: y + 0.09 * k, z: pz, rz: -1.0 }),
  );
}

function orcTownhall(tc) {
  const s = new Site(4);
  s.plates(0, 0, 20, 20, (x, z) => (hash(x * 7 + z * 3) < 0.4 ? C.darkTan : C.reddishBrown));
  const y = PLATE;
  const top = hut(s, 9.5, 8.5, 7, 5, y, tc, { rings: 4, pitch: 0.4, door: true });
  // A hide-covered porch between two great tusks.
  s.block(7, 14, 1, 4, 12, C.brown, y);
  s.block(12, 14, 1, 4, 12, C.brown, y);
  s.block(8, 15, 4, 1, 12, C.black, y, false);
  s.gable(6, 14, 13, 18, y + 4 * BRICK, tc.main, tc.dark, C.brown, true);
  s.tusk(5.6, 18.4, y, 1.35, -0.75);
  s.tusk(13.4, 18.4, y, 1.35, 0.75);
  skull(s, 9.5, 18.9, y + 4.9 * BRICK, 1.6);
  // Smoke hole and crown of spikes.
  s.drum(9.5, 8.5, 1.1, 1, top - 0.06, C.darkGrey);
  s.smoke.push([0, top + 0.22, s.at(8.5)]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    s.add(cyl(0.004, 0.06, 0.5, 8, C.bone, { x: s.at(9.5) + Math.sin(a) * 0.34, y: top + 0.12, z: s.at(8.5) + Math.cos(a) * 0.34, rx: Math.cos(a) * 0.5, rz: -Math.sin(a) * 0.5 }));
  }
  // Watch platforms at the back corners and stakes along the sides.
  for (const x of [1.5, 17.5]) {
    s.drum(x, 1.5, 1.4, 6, y, (c) => (c % 2 ? C.reddishBrown : C.brown), 14);
    s.cone(x, 1.5, 1.9, 0.5, tc.main, y + 6 * BRICK, 0.2, 14);
    s.flag(x, 1.5, y + 6 * BRICK + 0.45, 0.4, tc, 1);
  }
  palisade(s, 0.5, 5, 0.5, 14, y, 0.42);
  palisade(s, 18.5, 5, 18.5, 14, y, 0.42);
  for (const x of [2.5, 16.5]) {
    s.drum(x, 16.5, 0.8, 1, y, C.darkGrey, 12);
    s.flame(x, 16.5, y + BRICK, 1.7);
  }
  return s.done(3.3);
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

function orcTower(tc) {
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
  const shot = (x, z, up) => sphere(0.082, C.black, { x: s.at(x), y: y + 0.08 + up, z: s.at(z) }, 14, 10);
  s.add(shot(0, 9, 0), shot(0.85, 9.05, 0), shot(0.05, 8.15, 0), shot(0.35, 8.7, 0.125));
  s.add(roundBrick(3, C.reddishBrown, s.at(9), y, s.at(9)), cyl(0.102, 0.102, 0.025, 12, C.darkGrey, { x: s.at(9), y: y + 0.06, z: s.at(9) }), cyl(0.102, 0.102, 0.025, 12, C.darkGrey, { x: s.at(9), y: y + 0.18, z: s.at(9) }));
  s.flag(0.2, 0.2, y, 1.25, tc, 0.9);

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
  return { ...s.done(1.25), gun: { geometry: merge(gun), at: [0, deck + PLATE, 0], muzzle: [up, out] } };
}

const DESIGNS = {
  human: { townhall: humanTownhall, barracks: humanBarracks, lumbermill: humanLumbermill, blacksmith: humanBlacksmith, tower: humanTower },
  orc: { townhall: orcTownhall, farm: orcFarm, barracks: orcBarracks, lumbermill: orcLumbermill, blacksmith: orcBlacksmith, tower: orcTower },
};

/** Builds a design, or returns null if there isn't one for this building. */
export function design(type, faction, owner) {
  if (type === 'goldmine') return goldmine();
  if (type === 'cannon') return cannon(teamColors(owner));
  const make = DESIGNS[faction]?.[type];
  return make ? make(teamColors(owner)) : null;
}
