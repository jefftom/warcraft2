// A small drawing board for making maps in code.

import { T } from '../config.js';
import { packBytes } from '../pack.js';
import { SCENARIO_FORMAT } from '../scenario.js';
import { mulberry32 } from '../util.js';

export class Sketch {
  constructor(size, ground, seed = 1) {
    this.size = size;
    this.tiles = new Uint8Array(size * size).fill(ground);
    this.rng = mulberry32(seed);
    this.entities = [];
    this.regions = [];
    this.triggers = [];
  }

  set(x, y, type) {
    if (x >= 0 && y >= 0 && x < this.size && y < this.size) this.tiles[y * this.size + x] = type;
  }

  get(x, y) {
    return this.tiles[y * this.size + x];
  }

  rect(x, y, w, h, type) {
    for (let ty = y; ty < y + h; ty++) for (let tx = x; tx < x + w; tx++) this.set(tx, ty, type);
  }

  /** A blob with a ragged edge; `only` limits it to one kind of ground. */
  blob(cx, cy, r, type, only = null) {
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) {
      for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (Math.sqrt(dx * dx + dy * dy) > r + (this.rng() - 0.5) * 1.5) continue;
        if (only === null || this.get(x, y) === only) this.set(x, y, type);
      }
    }
  }

  /** Scatters `type` over ground of kind `on`, with the given chance per tile. */
  scatter(chance, type, on) {
    for (let i = 0; i < this.tiles.length; i++) if (this.tiles[i] === on && this.rng() < chance) this.tiles[i] = type;
  }

  put(type, owner, x, y, extra = {}) {
    this.entities.push({ type, owner, x, y, ...extra });
  }

  region(name, x, y, w, h) {
    this.regions.push({ name, x, y, w, h });
  }

  /** when and then are lists of [type, fields]. */
  trigger(name, flags, when, then) {
    const parts = (list) => list.map(([type, fields = {}]) => ({ type, ...fields }));
    this.triggers.push({ name, each: flags.includes('each'), repeat: flags.includes('repeat'), when: parts(when), then: parts(then) });
  }

  scenario(info) {
    const { size, entities, regions, triggers } = this;
    return { format: SCENARIO_FORMAT, size, tiles: packBytes(this.tiles), entities, regions, triggers, ...info };
  }
}

export { T };
