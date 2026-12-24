// The kinds of random map. The usual mainland is in map.js and the islands are in
// islands.js; here are the lands that something divides: a river, a lake, a
// forest or mountains.

import { BUILDINGS, T } from './config.js';
import { generateIslands } from './islands.js';
import { carve, clearCircle, generateMap, smooth, stamp } from './map.js';
import { length2, rectRectDist } from './util.js';

const MINE = BUILDINGS.goldmine.size;
const at = (x, y) => ({ x: Math.round(x), y: Math.round(y), w: MINE, h: MINE });

// A wavering number for every t from 0 to 1, starting from 0.
function waver(rng, bends, most) {
  const stops = [0];
  for (let i = 0; i < bends; i++) stops.push((rng() * 2 - 1) * most);
  return (t) => {
    const p = Math.min(bends - 0.001, Math.max(0, t * bends));
    const i = Math.floor(p);
    let k = p - i;
    k = k * k * (3 - 2 * k);
    return stops[i] * (1 - k) + stops[i + 1] * k;
  };
}

/**
 * The line that keeps the players apart: from one empty corner to the other, or
 * a cross between four. Returns a function that tells for a tile how far it is
 * from the line (`off`) and from the middle of the map (`along`), in tiles.
 */
function divide(map, rng, four) {
  const cx = (map.w - 1) / 2;
  const cy = (map.h - 1) / 2;
  if (four) {
    return (x, y) => {
      const dx = Math.abs(x - cx);
      const dy = Math.abs(y - cy);
      return dx < dy ? { off: dx, along: dy } : { off: dy, along: dx };
    };
  }
  const long = map.w * 0.71;
  const bend = waver(rng, 4, map.w / 14);
  return (x, y) => {
    const along = (x - cx - (y - cy)) * 0.7071;
    const side = (x - cx + (y - cy)) * 0.7071;
    // The far half mirrors this one, so the line has to pass through the middle.
    return { off: Math.abs(side - (along < 0 ? -1 : 1) * bend(Math.abs(along) / long)), along: Math.abs(along) };
  };
}

/** Paints a band along the line with gaps to cross it, clear of the mines and towns. */
function paintBand(map, rng, { four, taken, base }, { type, half, gaps, gap, floor, thin = 0 }) {
  const where = divide(map, rng, four);
  const thick = waver(rng, 6, half * 0.35);
  const reach = map.w * (four ? 0.5 : 0.71);
  // A way from the first town to each of its crossings, whatever grows there.
  for (const g of gaps) {
    for (const arm of four ? [0, 1] : [0]) {
      let best = null;
      for (let y = 0; y < map.h / 2; y++) {
        for (let x = 0; x < (four ? map.w / 2 : map.w); x++) {
          if (four && x > y === !!arm) continue;
          const { off, along } = where(x, y);
          const d = off + Math.abs(along - g * reach);
          if (!best || d < best.d) best = { x, y, d };
        }
      }
      carve(map, base.x, base.y, best.x, best.y);
    }
  }
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) {
      const { off, along } = where(x, y);
      const width = (along < thin ? 1 : half + thick(along / reach)) + (rng() - 0.5) * 0.7;
      const inGap = gaps.some((g) => Math.abs(along - g * reach) <= gap / 2);
      const i = y * map.w + x;
      if (inGap && off <= width + 3) map.tiles[i] = off <= width ? floor : T.GRASS;
      else if (off <= width && !taken.some((r) => rectRectDist(r, { x, y, w: 1, h: 1 }) < 4)) map.tiles[i] = type;
    }
  }
}

function river(map, rng, info) {
  // Two or three fords, or one on each side of the crossing.
  const gaps = info.four ? [0.5] : map.w < 80 ? [0.4] : [0, 0.5];
  paintBand(map, rng, info, { type: T.WATER, half: Math.min(4, map.w / 26), gaps, gap: 4.5, floor: T.DIRT });
  if (info.four) stamp(map, rng, (map.w - 1) / 2, (map.h - 1) / 2, map.w / 14, T.WATER);
}

function mountains(map, rng, info) {
  // Foothills: short walls of rock that armies have to walk around.
  for (let i = 0; i < map.w / 9; i++) {
    let x = rng() * map.w;
    let y = rng() * map.h;
    const dx = rng() * 2 - 1;
    const dy = rng() * 2 - 1;
    for (let s = 0; s < 6; s++, x += dx * 1.5, y += dy * 1.5) {
      if (!info.taken.some((r) => rectRectDist(r, { x, y, w: 1, h: 1 }) < 6)) stamp(map, rng, x, y, 0.9, T.ROCK);
    }
  }
  // Two passes. In the middle the ridge is thin enough for a barrow of powder.
  paintBand(map, rng, info, { type: T.ROCK, half: 2.4, gaps: info.four ? [0.55] : [0.42], gap: 5, floor: T.DIRT, thin: info.four ? 0 : 3 });
}

function forest(map, rng, { four, base, homeMine, expansions, taken, mirror }) {
  const { w, h } = map;
  const keep = map.tiles.slice();
  map.tiles.fill(T.TREE);
  // Clearings stay as they were: towns and mines, and glades without gold.
  const open = (c, r) => {
    for (let y = Math.max(0, Math.floor(c.y - r)); y <= Math.min(h - 1, c.y + r); y++) {
      for (let x = Math.max(0, Math.floor(c.x - r)); x <= Math.min(w - 1, c.x + r); x++) {
        const i = y * w + x;
        if (length2(x - c.x, y - c.y) <= r - rng() * 1.6) map.tiles[i] = keep[i] === T.WATER || keep[i] === T.ROCK ? T.GRASS : keep[i];
      }
    }
  };
  open(base, 11);
  open(homeMine, 5);
  const middle = { x: (w - 1) / 2, y: (h - 1) / 2 };
  open(middle, w / 13);
  for (const e of expansions) open(e, 6.5);
  const glades = [];
  for (let i = 0; i < 40 && glades.length < (w * h) / (four ? 2600 : 1300); i++) {
    const c = { x: 7 + rng() * ((four ? w / 2 : w) - 14), y: 7 + rng() * (h / 2 - 11) };
    if (taken.some((r) => rectRectDist(r, { ...c, w: 1, h: 1 }) < 9) || glades.some((g) => length2(g.x - c.x, g.y - c.y) < 9)) continue;
    glades.push(c);
    open(c, 2.5 + rng() * 2.5);
  }
  // Trails wind from clearing to clearing.
  const trail = (a, b) => {
    const mid = { x: (a.x + b.x) / 2 + (rng() * 2 - 1) * 7, y: (a.y + b.y) / 2 + (rng() * 2 - 1) * 7 };
    mid.x = Math.min(w - 4, Math.max(3, mid.x));
    mid.y = Math.min(h - 4, Math.max(3, mid.y));
    carve(map, a.x, a.y, mid.x, mid.y);
    carve(map, mid.x, mid.y, b.x, b.y);
  };
  for (const e of expansions) trail(base, e);
  trail(expansions.at(-1) || base, middle);
  // Each glade hangs on whatever clearing is nearest; a few stay hidden.
  const known = [base, middle, ...expansions];
  for (const g of glades) {
    if (rng() < 0.25) continue;
    trail(g, known.reduce((a, b) => (length2(b.x - g.x, b.y - g.y) < length2(a.x - g.x, a.y - g.y) ? b : a)));
    known.push(g);
  }
  if (four) {
    trail(base, { x: middle.x, y: base.y + 4 });
    trail(base, { x: base.x + 4, y: middle.y });
  }
  mirror();
}

// Four towns, or two and two camps, around a lake with oil and an island of gold.
function lake(map, rng, { four, base, expansions, taken, copies, mirror }) {
  const { w, h } = map;
  const cx = (w - 1) / 2;
  const cy = (h - 1) / 2;
  const wet = (x, y, r) => {
    for (let ty = Math.floor(y - r); ty <= y + r; ty++) {
      for (let tx = Math.floor(x - r); tx <= x + r; tx++) {
        if (map.inBounds(tx, ty) && length2(tx - x, ty - y) <= r && !taken.some((m) => rectRectDist(m, { x: tx, y: ty, w: 1, h: 1 }) < 4)) map.tiles[ty * w + tx] = T.WATER;
      }
    }
  };
  // A road all the way around.
  const stops = four ? [{ x: cx, y: base.y }, base, { x: base.x, y: cy }] : [{ x: base.x, y: h - 1 - base.y }, base, ...expansions.toReversed(), { x: w - 1 - base.x, y: h - 1 - base.y }];
  stops.slice(1).forEach((p, i) => carve(map, stops[i].x, stops[i].y, p.x, p.y));
  const R = w * 0.215;
  wet(cx, cy, R);
  for (let i = 0; i < 14; i++) wet(cx + (rng() * 2 - 1) * R * 0.8, cy + (rng() * 2 - 1) * R * 0.8, R * (0.4 + rng() * 0.25));
  mirror();
  smooth(map);

  const isle = at(w / 2 - 2, h / 2 - 2);
  clearCircle(map, cx, cy, 4.6);
  clearCircle(map, isle.x + 1, isle.y + 1, 2.3, T.DIRT);
  mirror();
  const patches = [];
  const fits = (r) => {
    for (let y = r.y - 2; y < r.y + r.h + 2; y++) for (let x = r.x - 2; x < r.x + r.w + 2; x++) if (!map.isSea(x, y)) return false;
    return true;
  };
  for (let tries = 0; tries < 600 && patches.length < 4; tries++) {
    const r = { x: rng.int(4, w - 8), y: rng.int(4, Math.floor(h / 2) - 2), w: 3, h: 3 };
    const all = copies(r);
    if (all.every((a, i) => fits(a) && [...patches, ...all.slice(0, i)].every((p) => rectRectDist(a, p) >= 5))) patches.push(...all);
  }
  return { mines: [isle], patches };
}

export const LANDS = {
  mainland: { label: 'Mainland', about: 'Open country with woods and ponds.' },
  river: {
    label: 'River',
    about: 'A river between you, and only a few fords.',
    plan: {
      woods: 1,
      ponds: 0,
      rocks: 0.8,
      shape: river,
      expansions: (w, h, rng, four) => (four ? [at(w * 0.33 - 2, h * 0.33 - 2)] : [at(w * 0.6 + rng.int(-1, 1), 8 + rng.int(-1, 1)), at(w / 2 - 14, h / 2 - 7)]),
    },
  },
  lake: {
    label: 'Lake',
    about: 'Armies walk around it, fleets fight on it. There is oil in the water and gold on the island.',
    plan: {
      woods: 0.8,
      ponds: 0,
      rocks: 0.8,
      shape: lake,
      expansions: (w, h, rng, four) => (four ? [at(w / 2 - 8, 6 + rng.int(-1, 1))] : [at(w - 13 + rng.int(-1, 1), 9 + rng.int(-1, 1)), at(w * 0.55, 6 + rng.int(-1, 1))]),
    },
  },
  forest: { label: 'Forest', about: 'Trails and clearings in deep woods. Axes make new ways.', plan: { woods: 0, ponds: 0.4, rocks: 0.5, shape: forest } },
  mountains: {
    label: 'Mountains',
    about: 'A ridge with two passes. Powder can open a third.',
    plan: {
      woods: 0.8,
      ponds: 0.6,
      rocks: 1.6,
      shape: mountains,
      expansions: (w, h, rng, four) => (four ? [at(w * 0.33 - 2, h * 0.33 - 2)] : [at(w * 0.6 + rng.int(-1, 1), 8 + rng.int(-1, 1)), at(w / 2 - 14, h / 2 - 6)]),
    },
  },
  islands: { label: 'Islands', about: 'Everyone on an island of their own. You will need ships.', make: generateIslands },
};

/** @returns {{ map, starts, mines, mineGold?, patches? }} */
export function generateLand(kind, rng, size, players) {
  const land = (Object.hasOwn(LANDS, kind) && LANDS[kind]) || LANDS.mainland;
  return land.make ? land.make(rng, size, players) : generateMap(rng, size, players, land.plan);
}
