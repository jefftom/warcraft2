// Shared tools for the brick building designs: the Site that collects pieces on
// a grid of studs, five to a map tile, with the front of the building facing
// +Z, and a few larger pieces that several designs use.

import { hash } from '../../../src/three/geo.js';
import { BRICK, BRICK_COLORS as C, PITCH, arc, brick, cyl, merge, rbox, ridge, slope, sphere } from './kit.js';

/** Collects the pieces of one building on an N x N stud footprint. */
export class Site {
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

  /**
   * Splits a large plate into smaller ones so it assembles piece by piece.
   * `studs` may be a function of a plate's first stud, to leave them off where
   * a building will hide them.
   */
  plates(x, z, w, d, color, y = 0, step = 5, studs = true) {
    for (let j = 0; j < d; j += step) {
      for (let i = 0; i < w; i += step) {
        const c = typeof color === 'function' ? color(x + i, z + j) : color;
        const bare = typeof studs === 'function' ? !studs(x + i, z + j) : !studs;
        this.block(x + i, z + j, Math.min(step, w - i), Math.min(step, d - j), 1, c, y, !bare);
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
      strips((w, a) => {
        const shade = typeof color === 'function' ? color(k, a) : color;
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

  /**
   * A round tower of radius r studs centred on stud (x, z), of curved bricks that are
   * laid like those of a wall. `hole(angle, course)` leaves gaps (0 looks to the front).
   */
  drum(x, z, r, courses, y, color, segs = 18, hole = null) {
    const at = { x: this.at(x), z: this.at(z) };
    const R = r * PITCH - 0.004;
    const n = Math.max(4, Math.round((R * Math.PI * 2) / 0.44));
    for (let c = 0; c < courses; c++) {
      const col = (i) => (typeof color === 'function' ? color(c, i) : color);
      const yy = y + c * BRICK;
      if (r < 1.25) {
        this.add(cyl(R, R, BRICK - 0.008, 14, col(0), { ...at, y: yy + BRICK / 2 }));
        continue;
      }
      const step = (Math.PI * 2) / n;
      for (let i = 0; i < n; i++) {
        const a = (i + (c % 2) / 2) * step;
        if (hole?.(a + step / 2, c)) continue;
        this.add(arc(R, R, R - 0.13, BRICK, a, a + step, col(i), { ...at, y: yy }));
      }
      // Nobody can look in from above.
      if (c === courses - 1) this.add(cyl(R - 0.12, R - 0.12, 0.05, 14, col(0), { ...at, y: yy + BRICK - 0.03 }));
    }
    return this;
  }

  /** A round roof from radius r to `top`, `h` high, tiled in rows; or one piece, if it is small. */
  cone(x, z, r, h, color, y, top = 0.2, segs = 18) {
    const tile = (k, i) => (typeof color === 'function' ? color(k, i) : color);
    const at = { x: this.at(x), z: this.at(z) };
    if (r < 1.1 || segs < 8) return this.add(cyl(top * PITCH, r * PITCH, h, segs < 8 ? segs : 14, tile(0, 0), { ...at, y: y + h / 2 }));
    const rows = Math.max(1, Math.round(h / 0.17));
    for (let k = 0; k < rows; k++) {
      const [t0, t1] = [k / rows, (k + 1) / rows];
      const r0 = (r + (top - r) * t0) * PITCH + 0.012;
      const r1 = (r + (top - r) * t1) * PITCH;
      const n = Math.max(4, Math.round((r0 * Math.PI * 2) / 0.34));
      const step = (Math.PI * 2) / n;
      if (r1 < 0.07) {
        this.add(cyl(Math.max(0.004, r1), r0, h / rows, 14, tile(k, 0), { ...at, y: y + (h * (t0 + t1)) / 2 }));
        continue;
      }
      for (let i = 0; i < n; i++) {
        const a = (i + (k % 2) / 2) * step;
        this.add(arc(r0, r1, Math.max(0.02, r1 - 0.1), h / rows + 0.004, a, a + step, tile(k, i), { ...at, y: y + h * t0 }));
      }
    }
    if (top * PITCH > 0.1) this.add(cyl(top * PITCH - 0.08, top * PITCH - 0.08, 0.04, 12, tile(rows, 0), { ...at, y: y + h - 0.02 }));
    return this;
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

  /**
   * Battlements along the edge of studs x0..x1, z0..z1, the same from every
   * side: they are set out from both ends, and where two meet in the middle
   * they are one brick. `corner` studs stay free at each corner for a tower.
   */
  battlements(x0, z0, x1, z1, y, color, corner = 0) {
    const run = (a, b, put) => {
      for (; a <= b; a += 2, b -= 2) {
        if (b - a < 2) put(a, b - a + 1);
        else {
          put(a, 1);
          put(b, 1);
        }
      }
    };
    for (const z of [z0, z1]) run(x0 + corner, x1 - corner, (x, w) => this.block(x, z, w, 1, 2, color, y));
    for (const x of [x0, x1]) run(z0 + 2, z1 - 2, (z, d) => this.block(x, z, 1, d, 2, color, y));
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
export const mixed = (main, odd, chance = 0.16, foot = null) => (c, i) => (foot && c === 0 ? foot : hash(c * 97 + i * 13 + 5) < chance ? odd : main);

/** A round hut with a stepped team-colour roof; returns the roof's top. */
export function hut(s, x, z, r, courses, y, tc, opts = {}) {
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
export function palisade(s, x0, z0, x1, z1, y, h) {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0)));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const z = z0 + ((z1 - z0) * i) / n;
    s.stake(x, z, y, h * (0.85 + hash(Math.round(x * 31 + z * 17)) * 0.3), i % 3 ? C.brown : C.reddishBrown);
  }
}

/** A horned skull ornament facing +Z. */
export function skull(s, x, z, y, k = 1) {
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
