// Random island maps: every player starts on an island of their own, with more
// gold on the islands between them and oil under the water around.

import { T, BUILDINGS, MINE_GOLD } from './config.js';
import { GameMap, clearCircle, mirrorRect } from './map.js';
import { length2, rectRectDist } from './util.js';

// Room is short out here, so there is more in every tree and mine.
const ISLAND_WOOD = 120;
const ISLAND_GOLD = MINE_GOLD * 1.5;

// An island is a few overlapping circles, so no two coasts look alike.
function island(map, rng, cx, cy, r, keepOff = null) {
  const circles = [[cx, cy, r]];
  for (let i = 0; i < 7; i++) circles.push([cx + (rng() * 2 - 1) * r * 0.8, cy + (rng() * 2 - 1) * r * 0.8, r * (0.3 + rng() * 0.25)]);
  for (const [x, y, s] of circles) {
    for (let ty = Math.floor(y - s); ty <= y + s; ty++) {
      for (let tx = Math.floor(x - s); tx <= x + s; tx++) {
        const edge = Math.min(tx, ty, map.w - 1 - tx, map.h - 1 - ty);
        if (edge >= 3 && length2(tx - x, ty - y) <= s && !keepOff?.[ty * map.w + tx]) map.tiles[ty * map.w + tx] = T.GRASS;
      }
    }
  }
}

// All tiles less than `d` away from land.
function shallows(map, d) {
  const near = new Uint8Array(map.w * map.h);
  for (let i = 0; i < near.length; i++) {
    if (map.tiles[i] === T.WATER) continue;
    const x = i % map.w;
    const y = (i / map.w) | 0;
    for (let ty = Math.max(0, y - d); ty <= Math.min(map.h - 1, y + d); ty++) near.fill(1, ty * map.w + Math.max(0, x - d), ty * map.w + Math.min(map.w - 1, x + d) + 1);
  }
  return near;
}

// Paints `type` on land only.
function patch(map, rng, cx, cy, r, type) {
  for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) {
    for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      if (!map.inBounds(x, y) || map.isSea(x, y)) continue;
      if (length2(x - cx, y - cy) <= r + (rng() - 0.5) * 1.4) map.tiles[y * map.w + x] = type;
    }
  }
}

// Rounds off single-tile spikes and channels nobody could sail through.
function smooth(map) {
  for (let pass = 0; pass < 3; pass++) {
    const old = map.tiles.slice();
    for (let y = 1; y < map.h - 1; y++) {
      for (let x = 1; x < map.w - 1; x++) {
        let sea = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (old[(y + dy) * map.w + x + dx] === T.WATER) sea++;
        const i = y * map.w + x;
        if (old[i] === T.WATER ? sea < 4 : sea > 5) map.tiles[i] = old[i] === T.WATER ? T.GRASS : T.WATER;
      }
    }
  }
}

// Only one sea: anything cut off from it becomes land.
function drainLakes(map) {
  map.regions = null;
  const open = map.region(0, 0);
  for (let i = 0; i < map.tiles.length; i++) if (map.tiles[i] === T.WATER && map.region(i % map.w, (i / map.w) | 0) !== open) map.tiles[i] = T.GRASS;
  map.regions = null;
}

export function generateIslands(rng, size = 96, players = 2) {
  const four = players > 2;
  const w = size;
  const h = size;
  const map = new GameMap(w, h);
  map.tiles.fill(T.WATER);
  for (let i = 0; i < w * h; i++) map.variant[i] = Math.floor(rng() * 256);
  const k = size / 96;

  // Everything is laid out for the first player and mirrored for the others.
  const home = { x: Math.round((four ? 19 : 21) * k + rng.int(-1, 1)), y: Math.round((four ? 19 : 21) * k + rng.int(-1, 1)), r: (four ? 13 : 14.5) * Math.sqrt(k) };
  island(map, rng, home.x, home.y, home.r);
  const others = [];
  if (four) {
    others.push({ x: w / 2, y: 13 * k, r: 6.5 }, { x: 13 * k, y: h / 2, r: 6.5 }, { x: w / 2 - 1, y: h / 2 - 1, r: 9 });
  } else {
    others.push({ x: w - 20 * k, y: 18 * k, r: 9 }, { x: w / 2 - 5, y: h / 2 - 3, r: 8.5 });
    others.push({ x: 13 * k, y: 55 * k, r: 4 }, { x: 54 * k, y: 12 * k, r: 4 });
  }

  const N = w * h;
  const mirror = () => {
    if (four) for (let y = 0; y < h; y++) for (let x = 0; x < w / 2; x++) map.tiles[y * w + w - 1 - x] = map.tiles[y * w + x];
    for (let i = 0; i < N / 2; i++) map.tiles[N - 1 - i] = map.tiles[i];
  };
  mirror();
  // A strait stays open around everyone's home, or nobody would need a ship.
  const strait = shallows(map, 5);
  for (const o of others) island(map, rng, o.x, o.y, o.r, strait);
  mirror();
  smooth(map);
  drainLakes(map);

  const th = BUILDINGS.townhall.size;
  const ms = BUILDINGS.goldmine.size;
  const base = { x: home.x - 2, y: home.y - 2, w: th, h: th };
  const flip = rng() < 0.5;
  const place = (dx, dy) => (flip ? { x: home.x - 1 + dy, y: home.y - 1 + dx, w: ms, h: ms } : { x: home.x - 1 + dx, y: home.y - 1 + dy, w: ms, h: ms });
  const mines = [place(8, 1), place(-2, -9)];
  const [far, middle] = four ? [others[0], others[2]] : others;
  mines.push({ x: Math.round(far.x) - 1, y: Math.round(far.y) - 1, w: ms, h: ms });
  if (!four) mines.push({ x: Math.round(middle.x) - 1, y: Math.round(middle.y) - 1, w: ms, h: ms });

  // Woods around the edges of the home island, some on the others.
  for (let i = 0; i < 26; i++) {
    const x = home.x + (rng() * 2 - 1) * home.r;
    const y = home.y + (rng() * 2 - 1) * home.r;
    if (length2(x - home.x, y - home.y) > home.r * 0.55) patch(map, rng, x, y, 1.5 + rng() * 1.6, T.TREE);
  }
  for (const o of others) {
    for (let i = 0; i < o.r * 0.7; i++) patch(map, rng, o.x + (rng() * 2 - 1) * o.r, o.y + (rng() * 2 - 1) * o.r, 0.8 + rng() * 1.6, rng() < 0.2 ? T.ROCK : T.TREE);
  }
  const centre = (r) => ({ x: r.x + r.w / 2 - 0.5, y: r.y + r.h / 2 - 0.5 });
  // Open ground for the base, its mines and a way down to the beach.
  const land = map.tiles.map((t) => (t === T.WATER ? 0 : 1));
  const clear = (x, y, r, type) => clearCircle(map, x, y, r, type);
  clear(home.x, home.y, home.r * 0.62);
  for (const m of mines) {
    const c = centre(m);
    clear(c.x, c.y, 3.4);
    clear(c.x, c.y, 2.3, T.DIRT);
  }
  const away = flip ? { x: home.x - 8, y: home.y + 7 } : { x: home.x + 7, y: home.y - 8 };
  for (let s = 0; s <= 10; s++) clear(home.x + ((away.x - home.x) * s) / 8, home.y + ((away.y - home.y) * s) / 8, 2.2);
  // Clearing must not have filled in the sea, except under the mines.
  const dry = new Uint8Array(N);
  for (const m of mines) for (let y = m.y - 2; y < m.y + m.h + 2; y++) for (let x = m.x - 2; x < m.x + m.w + 2; x++) dry[y * w + x] = 1;
  for (let i = 0; i < N; i++) if (!land[i] && !dry[i]) map.tiles[i] = T.WATER;
  mirror();
  drainLakes(map);

  const across = (r) => ({ ...r, x: w - r.w - r.x });
  const copies = (r) => (four ? [r, mirrorRect(map, r), across(r), mirrorRect(map, across(r))] : [r, mirrorRect(map, r)]);
  const starts = copies(base);
  const allMines = mines.flatMap((m, i) => (four && i === 2 ? copies(m).slice(0, 2) : copies(m)));
  if (four) {
    // One rich island in the middle, for whoever takes it.
    const m = { x: w / 2 - 2, y: h / 2 - 2, w: ms, h: ms };
    clear(w / 2, h / 2, 5);
    clear(w / 2 - 0.5, h / 2 - 0.5, 2.6, T.DIRT);
    allMines.push(m);
  }

  // Oil: open water a few tiles off the coast, near home first.
  const offShore = (r) => {
    for (let y = r.y - 2; y < r.y + r.h + 2; y++) for (let x = r.x - 2; x < r.x + r.w + 2; x++) if (!map.isSea(x, y)) return false;
    return true;
  };
  const patches = [];
  const c = centre(base);
  const wanted = [[home.r + 1, home.r + 8], [home.r + 1, home.r + 11], [home.r + 10, home.r + 24], ...(four ? [] : [[home.r + 14, home.r + 34]])];
  for (const [near, far2] of wanted) {
    for (let tries = 0; tries < 400; tries++) {
      const r = { x: rng.int(4, w - 8), y: rng.int(4, (four ? h / 2 : h) - 8), w: 3, h: 3 };
      const d = length2(r.x + 1 - c.x, r.y + 1 - c.y);
      if (d < near || d > far2 || (four && r.x > w / 2 - 6) || !offShore(r)) continue;
      const all = copies(r);
      const clash = all.some((a, i) => patches.some((p) => rectRectDist(a, p) < 6) || all.some((b, j) => j > i && rectRectDist(a, b) < 6));
      if (clash) continue;
      patches.push(...all);
      break;
    }
  }

  for (let i = 0; i < N; i++) map.wood[i] = map.tiles[i] === T.TREE ? ISLAND_WOOD : 0;
  map.regions = null;
  return { map, starts, mines: allMines, mineGold: ISLAND_GOLD, patches };
}
