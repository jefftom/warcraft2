// Grid A* with 8-way movement (no corner cutting). Goals are rectangles plus
// a range, so the same search handles "walk to tile", "stand next to a
// building" and "get within bow range". When the goal can't be reached the
// path leads to the closest reachable tile instead.

import { rectDist } from './util.js';

// Straight steps first, then diagonal ones.
const DX = [1, -1, 0, 0, 1, -1, 1, -1];
const DY = [0, 0, 1, -1, 1, 1, -1, -1];
const DIAGONAL = Math.SQRT2 - 1;

class MinHeap {
  constructor() {
    this.items = [];
    this.prios = [];
  }
  get size() {
    return this.items.length;
  }
  clear() {
    this.items.length = 0;
    this.prios.length = 0;
  }
  push(item, prio) {
    const items = this.items;
    const prios = this.prios;
    let i = items.length;
    items.push(item);
    prios.push(prio);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (prios[p] <= prio) break;
      items[i] = items[p];
      prios[i] = prios[p];
      i = p;
    }
    items[i] = item;
    prios[i] = prio;
  }
  pop() {
    const items = this.items;
    const prios = this.prios;
    const top = items[0];
    const lastItem = items.pop();
    const lastPrio = prios.pop();
    const n = items.length;
    if (n > 0) {
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        if (l >= n) break;
        const r = l + 1;
        const c = r < n && prios[r] < prios[l] ? r : l;
        if (prios[c] >= lastPrio) break;
        items[i] = items[c];
        prios[i] = prios[c];
        i = c;
      }
      items[i] = lastItem;
      prios[i] = lastPrio;
    }
    return top;
  }
}

export class PathFinder {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    const n = w * h;
    this.g = new Float32Array(n);
    this.parent = new Int32Array(n);
    this.steps = new Int32Array(n); // tiles walked to get there
    this.seen = new Uint32Array(n);
    this.closed = new Uint32Array(n);
    this.asked = new Uint32Array(n); // tiles whose passability is known in this search, ...
    this.open = new Uint8Array(n); // ... and what it is
    this.gen = 0;
    this.heap = new MinHeap();
    this.searches = 0;
  }

  /**
   * @param {number} sx start x
   * @param {number} sy start y
   * @param {{x:number,y:number,w:number,h:number}} goal goal rectangle
   * @param {number} range Chebyshev distance from the goal that counts as arrived
   * @param {(x:number, y:number) => boolean} passable
   * @param {number} maxNodes search budget
   * @param {number} longest looks only for ways of at most so many tiles
   * @returns {{path: {x:number,y:number}[], reached: boolean, searchedAll?: boolean}} `searchedAll` if the goal is known to be out of reach
   */
  find(sx, sy, goal, range, passable, maxNodes = 7000, longest = Infinity) {
    this.searches++;
    const { w, h } = this;
    if (rectDist(sx, sy, goal) <= range) return { path: [], reached: true };

    this.gen++;
    const { gen, g, parent, steps, seen, closed, asked, open, heap } = this;
    heap.clear();
    const x1 = goal.x + goal.w - 1;
    const y1 = goal.y + goal.h - 1;
    // Octile distance to the goal's rectangle, as octileToRect in util.js, less the range.
    const ahead = (x, y) => {
      const dx = x < goal.x ? goal.x - x : x > x1 ? x - x1 : 0;
      const dy = y < goal.y ? goal.y - y : y > y1 ? y - y1 : 0;
      const d = (dx > dy ? dx + DIAGONAL * dy : dy + DIAGONAL * dx) - range;
      return d > 0 ? d : 0;
    };
    const ok = (i, x, y) => {
      if (asked[i] !== gen) {
        asked[i] = gen;
        open[i] = passable(x, y) ? 1 : 0;
      }
      return open[i] === 1;
    };

    const start = sy * w + sx;
    g[start] = 0;
    parent[start] = -1;
    steps[start] = 0;
    seen[start] = gen;
    heap.push(start, 0);

    let best = start;
    let bestH = ahead(sx, sy);
    let found = -1;
    let expanded = 0;

    while (heap.size > 0) {
      const cur = heap.pop();
      if (closed[cur] === gen) continue;
      closed[cur] = gen;
      const cx = cur % w;
      const cy = (cur / w) | 0;

      if (rectDist(cx, cy, goal) <= range) {
        found = cur;
        break;
      }
      const hCur = ahead(cx, cy);
      if (hCur < bestH || (hCur === bestH && g[cur] < g[best])) {
        best = cur;
        bestH = hCur;
      }
      if (++expanded > maxNodes) break;

      for (let d = 0; d < 8; d++) {
        const nx = cx + DX[d];
        const ny = cy + DY[d];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const ni = ny * w + nx;
        if (closed[ni] === gen) continue;
        const ng = g[cur] + (d < 4 ? 1 : Math.SQRT2);
        if (seen[ni] === gen && ng >= g[ni]) continue;
        if (!ok(ni, nx, ny)) continue;
        if (d > 3 && (!ok(cy * w + nx, nx, cy) || !ok(ny * w + cx, cx, ny))) continue;
        if (steps[cur] + 1 + rectDist(nx, ny, goal) - range > longest) continue;
        seen[ni] = gen;
        g[ni] = ng;
        parent[ni] = cur;
        steps[ni] = steps[cur] + 1;
        // Slightly inflated heuristic keeps searches snappy on open ground.
        heap.push(ni, ng + 1.001 * ahead(nx, ny));
      }
    }

    const end = found >= 0 ? found : best;
    const path = [];
    for (let i = end; i !== start && i >= 0; i = parent[i]) {
      path.push({ x: i % w, y: (i / w) | 0 });
    }
    path.reverse();
    return { path, reached: found >= 0, searchedAll: found < 0 && heap.size === 0 };
  }
}
