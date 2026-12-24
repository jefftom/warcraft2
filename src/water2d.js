// The sea in the classic view. Its still parts (depth, beaches) go into the
// cached terrain image; swell and surf are drawn over it every frame.

import { TILE, T } from './config.js';
import { hash, makeCanvas } from './sprite-kit.js';

const SUB = 4; // depth samples per tile
export const REACH = 5; // tiles from the coast until the sea stops getting darker
const CHUNK = 12; // surf is kept in squares of this many tiles
const SURF = [13, 11, 9, 7.2]; // how far from the waterline each wave line is

// Colour by distance from land, in pixels.
const DEPTHS = [
  [0, 104, 186, 184],
  [14, 74, 157, 176],
  [36, 53, 124, 160],
  [72, 42, 101, 146],
  [116, 35, 85, 130],
  [REACH * TILE, 30, 73, 116],
];

const SHALLOW = DEPTHS[0].slice(1);

// Smooth noise from -1 to 1 that repeats every 256 pixels.
const NOISE = 256;
let noiseData = null;

function noiseTile() {
  if (noiseData) return noiseData;
  noiseData = new Float32Array(NOISE * NOISE);
  for (const [cells, amount] of [[8, 0.35], [16, 0.35], [32, 0.3]]) {
    const step = NOISE / cells;
    const at = (x, y) => hash((((y + cells) % cells) * cells + ((x + cells) % cells)) * 7 + cells) * 2 - 1;
    for (let y = 0; y < NOISE; y++) {
      const gy = Math.floor(y / step);
      let v = y / step - gy;
      v = v * v * (3 - 2 * v);
      for (let x = 0; x < NOISE; x++) {
        const gx = Math.floor(x / step);
        let u = x / step - gx;
        u = u * u * (3 - 2 * u);
        const top = at(gx, gy) * (1 - u) + at(gx + 1, gy) * u;
        const low = at(gx, gy + 1) * (1 - u) + at(gx + 1, gy + 1) * u;
        noiseData[y * NOISE + x] += (top * (1 - v) + low * v) * amount;
      }
    }
  }
  return noiseData;
}

const noise = (x, y) => noiseTile()[(y & (NOISE - 1)) * NOISE + (x & (NOISE - 1))];

function swellPattern(seed, marks) {
  const c = makeCanvas(NOISE, NOISE);
  const ctx = c.getContext('2d');
  ctx.lineCap = 'round';
  for (let k = 0; k < marks; k++) {
    const x = hash(seed + k * 3) * NOISE;
    const y = hash(seed + k * 5 + 1) * NOISE;
    const w = 5 + hash(seed + k * 7 + 2) * 9;
    const bend = 1.5 + hash(seed + k * 11 + 3) * 2;
    const line = (color, dy, width) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      // Drawn again across the seams, so that the pattern has no edges.
      for (const ox of [0, x > NOISE - 20 ? -NOISE : NOISE]) {
        for (const oy of [0, y > NOISE - 20 ? -NOISE : NOISE]) {
          ctx.beginPath();
          ctx.moveTo(x + ox - w, y + oy + dy);
          ctx.quadraticCurveTo(x + ox - w * 0.3, y + oy + dy - bend * 1.6, x + ox + w * 0.2, y + oy + dy - bend * 0.5);
          ctx.quadraticCurveTo(x + ox + w * 0.6, y + oy + dy + bend * 0.4, x + ox + w, y + oy + dy - bend * 0.4);
          ctx.stroke();
        }
      }
    };
    line('rgba(8,34,64,0.17)', 2, 2);
    line('rgba(205,232,244,0.26)', 0, 1.3);
  }
  return c;
}

export class Sea {
  constructor(map) {
    this.map = map;
    this.wet = new Uint8Array(map.w * map.h);
    this.depth = makeCanvas(map.w * SUB, map.h * SUB);
    this.dctx = this.depth.getContext('2d');
    this.surf = new Map(); // chunk index -> one path per entry of SURF
    this.window = { key: '', path: null };
    this.version = 0;
    this.strip = null;
    this.any = false;
    this.measure();
  }

  isWater(x, y) {
    return this.map.tiles[y * this.map.w + x] === T.WATER;
  }

  /** Takes in new water or land; returns the tiles that turned into the other. */
  update(dirty) {
    const { tiles, w } = this.map;
    const changed = dirty.filter((i) => (tiles[i] === T.WATER) !== !!this.wet[i]);
    if (!changed.length) return changed;
    this.measure();
    for (const i of changed) {
      const x = i % w;
      const y = (i / w) | 0;
      for (const cy of [y - 1, y + 1]) for (const cx of [x - 1, x + 1]) this.surf.delete(this.chunkOf(cx, cy));
    }
    return changed;
  }

  chunkOf(x, y) {
    return Math.floor(y / CHUNK) * 1000 + Math.floor(x / CHUNK);
  }

  /** Repaints the depth map from how far each spot is from land. */
  measure() {
    const { w, h, tiles } = this.map;
    this.version++;
    this.any = false;
    for (let i = 0; i < tiles.length; i++) {
      this.wet[i] = tiles[i] === T.WATER ? 1 : 0;
      if (this.wet[i]) this.any = true;
    }
    if (!this.any) return;
    const W = w * SUB;
    const H = h * SUB;
    const max = REACH * SUB;
    // Distance to land straight up or down, then the nearest over each row.
    const col = new Uint8Array(W * H);
    for (let x = 0; x < W; x++) {
      const tx = (x / SUB) | 0;
      let d = max;
      for (let y = 0; y < H; y++) {
        d = this.wet[((y / SUB) | 0) * w + tx] ? Math.min(max, d + 1) : 0;
        col[y * W + x] = d;
      }
      d = max;
      for (let y = H - 1; y >= 0; y--) {
        d = this.wet[((y / SUB) | 0) * w + tx] ? Math.min(max, d + 1) : 0;
        if (d < col[y * W + x]) col[y * W + x] = d;
      }
    }
    const image = this.dctx.createImageData(W, H);
    const px = TILE / SUB;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const o = (y * W + x) * 4;
        let best = max * max;
        if (col[y * W + x]) {
          for (let k = -max; k <= max; k++) {
            if (x + k < 0 || x + k >= W) continue;
            const v = col[y * W + x + k];
            const d = k * k + v * v;
            if (d < best) best = d;
          }
        } else best = 0;
        const wobble = noise(x * 2, y * 2);
        const d = Math.max(0, (Math.sqrt(best) - 0.5) * px * (1 + wobble * 0.3) + noise(x * 5 + 90, y * 5) * 5);
        let s = 0;
        while (s < DEPTHS.length - 2 && d > DEPTHS[s + 1][0]) s++;
        const [d0, r0, g0, b0] = DEPTHS[s];
        const [d1, r1, g1, b1] = DEPTHS[s + 1];
        const k = Math.min(1, (d - d0) / (d1 - d0));
        // Far out, wide patches of lighter and darker water.
        const patch = 1 + noise(x * 0.7 + 40, y * 0.7) * 0.13 * Math.min(1, d / 90);
        image.data[o] = (r0 + (r1 - r0) * k) * patch;
        image.data[o + 1] = (g0 + (g1 - g0) * k) * patch;
        image.data[o + 2] = (b0 + (b1 - b0) * k) * patch;
        image.data[o + 3] = 255;
      }
    }
    this.dctx.putImageData(image, 0, 0);
  }

  /** The open water of a stretch of tiles; land gets painted over it. */
  paintWater(ctx, x0, y0, x1, y1) {
    if (!this.any) return;
    const { w, h } = this.map;
    x0 = Math.max(0, x0 - 1);
    y0 = Math.max(0, y0 - 1);
    x1 = Math.min(w - 1, x1 + 1);
    y1 = Math.min(h - 1, y1 + 1);
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.depth, x0 * SUB, y0 * SUB, (x1 - x0 + 1) * SUB, (y1 - y0 + 1) * SUB, x0 * TILE, y0 * TILE, (x1 - x0 + 1) * TILE, (y1 - y0 + 1) * TILE);
    ctx.imageSmoothingEnabled = smooth;
  }

  // Whether land and water meet in or around this tile.
  isCoast(x, y) {
    const { w, h } = this.map;
    const own = this.wet[y * w + x];
    for (let ny = Math.max(0, y - 1); ny <= Math.min(h - 1, y + 1); ny++) {
      for (let nx = Math.max(0, x - 1); nx <= Math.min(w - 1, x + 1); nx++) if (this.wet[ny * w + nx] !== own) return true;
    }
    return false;
  }

  // Signed distance to the waterline in pixels, up to 16 or so either way;
  // positive is water. Corners come out round and the line wanders a little.
  shore(px, py) {
    const { w, h } = this.map;
    const gx = px / TILE - 0.5;
    const gy = py / TILE - 0.5;
    const x = Math.floor(gx);
    const y = Math.floor(gy);
    const u = gx - x;
    const v = gy - y;
    const xa = x < 0 ? 0 : x;
    const xb = x + 1 >= w ? w - 1 : x + 1;
    const ya = (y < 0 ? 0 : y) * w;
    const yb = (y + 1 >= h ? h - 1 : y + 1) * w;
    const { wet } = this;
    const f = (wet[ya + xa] * (1 - u) + wet[ya + xb] * u) * (1 - v) + (wet[yb + xa] * (1 - u) + wet[yb + xb] * u) * v;
    return (f - 0.5) * TILE + noise(px | 0, py | 0) * 6;
  }

  /** Beaches and the edge of the foam for tiles x0 to x1 of one row. */
  paintCoast(ctx, x0, x1, y) {
    if (!this.any) return;
    let from = -1;
    let to = -1;
    for (let x = x0; x <= x1; x++) {
      if (!this.isCoast(x, y)) continue;
      if (from < 0) from = x;
      to = x;
    }
    if (from < 0) return;
    const width = (to - from + 1) * TILE;
    if (!this.strip) this.strip = makeCanvas(this.map.w * TILE, TILE);
    const sctx = this.strip.getContext('2d');
    const image = sctx.createImageData(width, TILE);
    const { data } = image;
    for (let x = from; x <= to; x++) {
      if (!this.isCoast(x, y)) continue;
      const water = this.isWater(x, y);
      for (let j = 0; j < TILE; j++) {
        for (let i = 0; i < TILE; i++) {
          const px = x * TILE + i;
          const py = y * TILE + j;
          const s = this.shore(px, py);
          const grain = hash(px * 131 + py * 977);
          let r;
          let g;
          let b;
          let a = 255;
          if (s < -6.5 && !water) {
            // Sand scattered into the grass.
            if (s < -10 || grain * 3.5 > s + 10) continue;
            [r, g, b, a] = [205, 184, 126, 190];
          } else if (s < 1.6) {
            const k = grain < 0.12 ? -16 : grain > 0.9 ? 12 : 0;
            [r, g, b] = [214 + k, 195 + k, 138 + k];
          } else if (s < 3.6) {
            [r, g, b] = [181, 160, 108];
          } else {
            // Thin foam over the shallows.
            const foam = s < 5.4 ? 0.8 : s < 9 ? 0.32 * (9 - s) / 3.6 : 0;
            if (water) {
              if (!foam) continue;
              [r, g, b, a] = [232, 244, 242, foam * 255];
            } else {
              r = SHALLOW[0] + (232 - SHALLOW[0]) * foam;
              g = SHALLOW[1] + (244 - SHALLOW[1]) * foam;
              b = SHALLOW[2] + (242 - SHALLOW[2]) * foam;
            }
          }
          const o = (j * width + (x - from) * TILE + i) * 4;
          data[o] = r;
          data[o + 1] = g;
          data[o + 2] = b;
          data[o + 3] = a;
        }
      }
    }
    sctx.putImageData(image, 0, 0);
    ctx.drawImage(this.strip, 0, 0, width, TILE, from * TILE, y * TILE, width, TILE);
  }

  // Wave lines of one chunk, traced through the shore field.
  surfOf(cx, cy) {
    const key = cy * 1000 + cx;
    let paths = this.surf.get(key);
    if (paths) return paths;
    const { w, h } = this.map;
    paths = SURF.map(() => new Path2D());
    let any = false;
    const G = 8;
    const n = TILE / G;
    for (let y = cy * CHUNK; y < Math.min(h, (cy + 1) * CHUNK); y++) {
      for (let x = cx * CHUNK; x < Math.min(w, (cx + 1) * CHUNK); x++) {
        if (!this.isWater(x, y) || !this.isCoast(x, y)) continue;
        any = true;
        const field = [];
        for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) field.push(this.shore(x * TILE + i * G, y * TILE + j * G));
        for (let j = 0; j < n; j++) {
          for (let i = 0; i < n; i++) {
            const a = field[j * (n + 1) + i];
            const b = field[j * (n + 1) + i + 1];
            const c = field[(j + 1) * (n + 1) + i + 1];
            const d = field[(j + 1) * (n + 1) + i];
            SURF.forEach((level, k) => {
              const cuts = [];
              const px = x * TILE + i * G;
              const py = y * TILE + j * G;
              const cut = (p, q, ax, ay, bx, by) => {
                if (p < level === q < level) return;
                const t = (level - p) / (q - p);
                cuts.push(px + (ax + (bx - ax) * t) * G, py + (ay + (by - ay) * t) * G);
              };
              cut(a, b, 0, 0, 1, 0);
              cut(b, c, 1, 0, 1, 1);
              cut(c, d, 1, 1, 0, 1);
              cut(d, a, 0, 1, 0, 0);
              for (let m = 0; m + 3 < cuts.length; m += 4) {
                paths[k].moveTo(cuts[m], cuts[m + 1]);
                paths[k].lineTo(cuts[m + 2], cuts[m + 3]);
              }
            });
          }
        }
      }
    }
    paths.any = any;
    this.surf.set(key, paths);
    return paths;
  }

  // The visible water as one shape, kept clear of the beaches.
  waterPath(x0, y0, x1, y1) {
    const key = `${x0},${y0},${x1},${y1},${this.version}`;
    if (this.window.key === key) return this.window.path;
    const path = new Path2D();
    const { w, h } = this.map;
    const dry = (x, y) => x >= 0 && y >= 0 && x < w && y < h && !this.wet[y * w + x];
    let any = false;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (!this.wet[y * w + x]) continue;
        any = true;
        const up = dry(x, y - 1) ? 7 : 0;
        const down = dry(x, y + 1) ? 7 : 0;
        const from = x;
        while (x < x1 && this.wet[y * w + x + 1] && (dry(x + 1, y - 1) ? 7 : 0) === up && (dry(x + 1, y + 1) ? 7 : 0) === down) x++;
        const left = dry(from - 1, y) ? 7 : 0;
        const right = dry(x + 1, y) ? 7 : 0;
        path.rect(from * TILE + left, y * TILE + up, (x - from + 1) * TILE - left - right, TILE - up - down);
      }
    }
    this.window = { key, path: any ? path : null };
    return this.window.path;
  }

  /** Swell, surf and glints for the visible tiles. */
  animate(ctx, x0, y0, x1, y1, time) {
    if (!this.any) return;
    const path = this.waterPath(x0, y0, x1, y1);
    if (!path) return;
    if (!this.swell) this.swell = [swellPattern(3, 38), swellPattern(700, 30)].map((c) => ctx.createPattern(c, 'repeat'));
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    this.swell[0].setTransform(new DOMMatrix([1, 0, 0, 1, (time * 7) % NOISE, Math.sin(time * 0.7) * 3 + ((time * 2.2) % NOISE)]));
    this.swell[1].setTransform(new DOMMatrix([1.4, 0, 0, 1.4, (-time * 4.5) % (NOISE * 1.4), Math.cos(time * 0.55) * 3 + ((time * 3.4) % (NOISE * 1.4))]));
    ctx.globalAlpha = 0.72 + 0.18 * Math.sin(time * 0.9);
    ctx.fillStyle = this.swell[0];
    ctx.fill(path);
    ctx.globalAlpha = 0.72 - 0.18 * Math.sin(time * 0.9);
    ctx.fillStyle = this.swell[1];
    ctx.fill(path);
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = smooth;

    // Waves run up the beach, one after another.
    const step = (time * 0.42) % 1;
    ctx.lineCap = 'round';
    for (let k = 0; k < SURF.length; k++) {
      const at = (step * (SURF.length + 1.5) - k) / 1.6;
      const glow = at > 0 && at < 1 ? Math.sin(at * Math.PI) : 0;
      if (glow <= 0) continue;
      ctx.strokeStyle = `rgba(236,248,250,${glow * (0.28 + k * 0.1)})`;
      ctx.lineWidth = 1.2 + k * 0.35;
      for (let cy = Math.floor(y0 / CHUNK); cy <= Math.floor(y1 / CHUNK); cy++) {
        for (let cx = Math.floor(x0 / CHUNK); cx <= Math.floor(x1 / CHUNK); cx++) {
          const paths = this.surfOf(cx, cy);
          if (paths.any) ctx.stroke(paths[k]);
        }
      }
    }
    ctx.lineCap = 'butt';
    ctx.lineWidth = 1;
  }
}
