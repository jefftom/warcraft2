// What the maps of the campaign are made with: a drawing board for coasts, woods
// and towns, and short names for the parts of a trigger. You are always player 0.

import { BUILDINGS, UNITS } from '../config.js';
import { Sketch, T } from '../maps/sketch.js';

const YOU = 0;

// ---- drawing coasts -------------------------------------------------------------

// Smooth random hills and dips between -1 and 1, about `cell` tiles across.
export function ripples(rng, size, cell) {
  const n = Math.ceil(size / cell) + 2;
  const grid = Array.from({ length: n * n }, () => rng() * 2 - 1);
  const ease = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const gx = Math.floor(x / cell);
    const gy = Math.floor(y / cell);
    const fx = ease(x / cell - gx);
    const fy = ease(y / cell - gy);
    const at = (i, k) => grid[(gy + k) * n + gx + i];
    return (at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy;
  };
}

export const far = (dx, dy) => Math.sqrt(dx * dx + dy * dy);

export class Chart extends Sketch {
  constructor(size, seed) {
    super(size, T.WATER, seed);
    this.taken = new Set();
  }

  // Land made of circles [x, y, r] with a crooked coast, less the bays.
  land(circles, bays = [], rough = 2) {
    const { size } = this;
    const wide = ripples(this.rng, size, 9);
    const fine = ripples(this.rng, size, 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let d = -99;
        for (const [cx, cy, r] of circles) d = Math.max(d, r - far(x - cx, y - cy));
        for (const [cx, cy, r] of bays) d = Math.min(d, far(x - cx, y - cy) - r);
        if (d + (wide(x, y) + fine(x, y) * 0.6) * rough > 0) this.set(x, y, T.GRASS);
      }
    }
    this.smooth();
  }

  // Takes away spikes and channels nobody could use, puddles and crumbs.
  smooth() {
    const { size } = this;
    for (let pass = 0; pass < 3; pass++) {
      const old = this.tiles.slice();
      for (let y = 1; y < size - 1; y++) {
        for (let x = 1; x < size - 1; x++) {
          let sea = 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (old[(y + dy) * size + x + dx] === T.WATER) sea++;
          const wet = old[y * size + x] === T.WATER;
          if (wet ? sea < 4 : sea > 5) this.set(x, y, wet ? T.GRASS : T.WATER);
        }
      }
    }
    const seen = new Uint8Array(size * size);
    for (let i = 0; i < seen.length; i++) {
      if (seen[i]) continue;
      const wet = this.tiles[i] === T.WATER;
      const patch = [i];
      seen[i] = 1;
      for (let k = 0; k < patch.length; k++) {
        const x = patch[k] % size;
        for (const n of [x > 0 ? patch[k] - 1 : -1, x < size - 1 ? patch[k] + 1 : -1, patch[k] - size, patch[k] + size]) {
          if (n < 0 || n >= seen.length || seen[n] || (this.tiles[n] === T.WATER) !== wet) continue;
          seen[n] = 1;
          patch.push(n);
        }
      }
      if (patch.length < (wet ? 60 : 8)) for (const n of patch) this.tiles[n] = wet ? T.GRASS : T.WATER;
    }
  }

  /** Woods, rocks or bare earth on dry land, as ragged blobs [x, y, r]. */
  grow(type, blobs) {
    for (const [x, y, r] of blobs) this.blob(x, y, r, type, T.GRASS);
  }

  /** Woods along the edges of the map wherever there is land. */
  frame(depth) {
    const { size } = this;
    const wobble = ripples(this.rng, size, 5);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const edge = Math.min(x, y, size - 1 - x, size - 1 - y);
        if (edge < depth + wobble(x, y) * 2 && this.get(x, y) === T.GRASS) this.set(x, y, T.TREE);
      }
    }
  }

  /** Fells the trees and rolls away the rocks around a spot. */
  clear(cx, cy, r) {
    this.paint(cx, cy, r, (t) => (t === T.TREE || t === T.ROCK ? T.GRASS : t));
  }

  /** Bare earth on whatever land is there. */
  pave(cx, cy, r) {
    this.paint(cx, cy, r, (t) => (t === T.WATER ? t : T.DIRT));
  }

  paint(cx, cy, r, change) {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        if (far(x - cx, y - cy) <= r && x >= 0 && y >= 0 && x < this.size && y < this.size) this.set(x, y, change(this.get(x, y)));
      }
    }
  }

  /** A dirt lane through the given points; it cuts through woods, not through water. */
  lane(points, width = 1) {
    const sway = ripples(this.rng, this.size, 6);
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1];
      const [bx, by] = points[i];
      const steps = Math.ceil(far(bx - ax, by - ay) * 2);
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const bend = 10 * t * (1 - t); // the ends stay where they are
        const x = ax + (bx - ax) * t + sway(ax * (1 - t) + bx * t, ay) * bend;
        const y = ay + (by - ay) * t + sway(bx, ay * (1 - t) + by * t) * bend;
        this.clear(x, y, width + 0.8);
        this.pave(x, y, width * 0.8);
      }
    }
  }

  /** Low, sandy ground along the coast of everything within the circle. */
  beach(cx, cy, r, depth = 1) {
    const { size } = this;
    const dry = [];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (this.get(x, y) === T.WATER || this.get(x, y) === T.ROCK || far(x - cx, y - cy) > r) continue;
        let shore = false;
        for (let dy = -depth; dy <= depth; dy++) for (let dx = -depth; dx <= depth; dx++) if (this.get(x + dx, y + dy) === T.WATER && x + dx >= 0 && x + dx < size) shore = true;
        if (shore) dry.push([x, y]);
      }
    }
    for (const [x, y] of dry) this.set(x, y, T.DIRT);
  }

  // ---- putting things on it ------------------------------------------------------

  /** A building with its ground levelled, or whatever fits closest to (x, y). */
  build(type, owner, x, y, extra) {
    const { size, site } = BUILDINGS[type];
    const free = (tx, ty) => tx >= 0 && ty >= 0 && tx < this.size && ty < this.size && !this.taken.has(ty * this.size + tx);
    const fits = (bx, by) => {
      let wet = 0;
      let open = 0;
      for (let ty = by - 1; ty <= by + size; ty++) {
        for (let tx = bx - 1; tx <= bx + size; tx++) {
          const within = tx >= bx && ty >= by && tx < bx + size && ty < by + size;
          const sea = this.get(tx, ty) === T.WATER;
          if (within && !free(tx, ty)) return false;
          if (within && sea) wet++;
          if (!within && sea) open++;
        }
      }
      const all = size * size;
      if (site === 'shore') return wet >= 3 && wet <= all - 3 && open >= 4;
      return site === 'oil' || type === 'oilpatch' ? wet === all : wet === 0;
    };
    const [bx, by] = this.closest(x, y, fits);
    for (let ty = by; ty < by + size; ty++) {
      for (let tx = bx; tx < bx + size; tx++) {
        this.taken.add(ty * this.size + tx);
        if (this.get(tx, ty) === T.TREE || this.get(tx, ty) === T.ROCK) this.set(tx, ty, T.GRASS);
      }
    }
    if (type === 'goldmine') this.pave(bx + 1, by + 1, 2.6);
    this.put(type, owner, bx, by, extra);
    return [bx, by];
  }

  /** Units, each on the free tile closest to (x, y): on land or, for ships, at sea. */
  men(type, owner, x, y, count = 1, extra = {}) {
    const sea = UNITS[type].moves === 'sea';
    const fits = (tx, ty) => {
      const t = this.get(tx, ty);
      return !this.taken.has(ty * this.size + tx) && (sea ? t === T.WATER : t === T.GRASS || t === T.DIRT);
    };
    for (let i = 0; i < count; i++) {
      const [tx, ty] = this.closest(x, y, fits);
      this.taken.add(ty * this.size + tx);
      this.put(type, owner, tx, ty, extra);
    }
  }

  closest(x, y, fits) {
    for (let r = 0; r < 14; r++) {
      let best = null;
      let bestD = Infinity;
      for (let ty = y - r; ty <= y + r; ty++) {
        for (let tx = x - r; tx <= x + r; tx++) {
          if (tx < 0 || ty < 0 || tx >= this.size || ty >= this.size) continue;
          const d = far(tx - x, ty - y);
          if (d >= bestD || Math.max(Math.abs(tx - x), Math.abs(ty - y)) !== r || !fits(tx, ty)) continue;
          bestD = d;
          best = [tx, ty];
        }
      }
      if (best) return best;
    }
    throw new Error(`No room near ${x},${y}`);
  }

  // ---- telling the story -----------------------------------------------------------

  /** A counter that, once set to 1, goes up by one every second. */
  clock(name) {
    this.trigger(`Clock: ${name}`, ['repeat'], [['every', { seconds: 1 }], ['counter', { name, op: '>=', count: 1 }]], [['add', { name, count: 1 }]]);
  }

  once(name, when, then) {
    this.trigger(name, [], when, then);
  }

  always(name, when, then) {
    this.trigger(name, ['repeat'], when, then);
  }
}

// ---- short names for the parts of a trigger -----------------------------------------

export const start = ['time', { seconds: 0 }];
export const at = (seconds) => ['time', { seconds }];
export const every = (seconds) => ['every', { seconds }];
export const owns = (owner, what, op, count) => ['owns', { owner, what, op, count }];
export const none = (owner, what) => owns(owner, what, '=', 0);
export const within = (owner, unit, region, op = '>=', count = 1) => ['unitsIn', { owner, unit, region, op, count }];
export const is = (name, op, count) => ['counter', { name, op, count }];

export const set = (name, count = 1) => ['set', { name, count }];
export const goal = (text) => ['objective', { to: YOU, text }];
export const say = (text) => ['say', { to: YOU, text }];
export const look = (region) => ['look', { to: YOU, region }];
export const show = (region) => ['show', { to: YOU, region }];
export const give = (gold, wood = 0, oil = 0) => ['give', { to: YOU, gold, wood, oil }];
export const spawn = (owner, unit, count, region, peaceful = false) => ['spawn', { owner, unit, count, region, peaceful }];
export const send = (owner, unit, region, goto, attack = true) => ['order', { owner, unit, region, goto, attack }];
export const flood = (region) => ['flood', { region }];
export const win = ['win', { owner: YOU }];
export const lose = (text) => [goal(text), ['lose', { owner: YOU }]];

export const nobody = (name) => ({ name, controller: 'idle', gold: 0, wood: 0 });
