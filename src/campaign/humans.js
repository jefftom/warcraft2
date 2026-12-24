// The Shore Guard: the maps of the human campaign. The words are in story.js.
//
// You are always player 0 and the orcs are player 1; the Lord Regent's grey
// army is player 4. A counter that has been set to 1 with `s.clock(name)` runs
// on by one every second, so "is it 20 yet" means "20 seconds later".

import { BUILDINGS, NEUTRAL, UNITS } from '../config.js';
import { Sketch, T } from '../maps/sketch.js';
import { talk } from './story.js';

const YOU = 0;
const ORCS = 1;
const FRIENDS = 2;
const GREY = 4;

// ---- drawing coasts -------------------------------------------------------------

// Smooth random hills and dips between -1 and 1, about `cell` tiles across.
function ripples(rng, size, cell) {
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

const far = (dx, dy) => Math.sqrt(dx * dx + dy * dy);

class Chart extends Sketch {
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

const start = ['time', { seconds: 0 }];
const at = (seconds) => ['time', { seconds }];
const every = (seconds) => ['every', { seconds }];
const owns = (owner, what, op, count) => ['owns', { owner, what, op, count }];
const none = (owner, what) => owns(owner, what, '=', 0);
const within = (owner, unit, region, op = '>=', count = 1) => ['unitsIn', { owner, unit, region, op, count }];
const is = (name, op, count) => ['counter', { name, op, count }];

const set = (name, count = 1) => ['set', { name, count }];
const add = (name, count = 1) => ['add', { name, count }];
const goal = (text) => ['objective', { to: YOU, text }];
const say = (text) => ['say', { to: YOU, text }];
const look = (region) => ['look', { to: YOU, region }];
const show = (region) => ['show', { to: YOU, region }];
const give = (gold, wood = 0, oil = 0) => ['give', { to: YOU, gold, wood, oil }];
const spawn = (owner, unit, count, region, peaceful = false) => ['spawn', { owner, unit, count, region, peaceful }];
const send = (owner, unit, region, goto, attack = true) => ['order', { owner, unit, region, goto, attack }];
const flood = (region) => ['flood', { region }];
const win = ['win', { owner: YOU }];
const lose = (text) => [goal(text), ['lose', { owner: YOU }]];

const nobody = (name) => ({ name, controller: 'idle', gold: 0, wood: 0 });

// ---- 1. Smoke over Pebble Cove ---------------------------------------------------------

function h1() {
  const s = new Chart(64, 11);
  s.land([[46, 40, 27], [36, 20, 18], [54, 14, 17], [22, 56, 13], [62, 62, 14], [5, 6, 3.5]], [[13, 44, 9.5], [7, 38, 9], [36, 1, 5]]);
  s.frame(2.5);
  // The woods between the village and the northern beach, and a few smaller ones.
  s.grow(T.TREE, [[24, 26, 4], [30, 27, 4.5], [36, 25, 4], [43, 27, 4.5], [49, 25, 4], [55, 27, 4], [40, 31, 2.5], [27, 31, 2.4], [51, 36, 3], [57, 43, 3], [44, 56, 3.5], [36, 58, 2.6], [30, 60, 3], [40, 42, 2.4], [47, 12, 2.4], [56, 9, 3], [51, 6, 2], [24, 17, 1.8], [22, 35, 1.8], [46, 44, 1.4]]);
  s.grow(T.ROCK, [[33, 21, 1.4], [46, 21, 1.6], [59, 34, 1.4], [20, 52, 1.2], [42, 51, 1.2], [29, 9, 1.2]]);
  s.lane([[58, 57], [48, 50], [38, 47], [31, 47]]);
  s.lane([[32, 46], [37, 36], [38, 27], [40, 18], [36, 11]]);
  s.lane([[37, 36], [48, 32], [55, 22]]);
  s.lane([[30, 48], [23, 49]]);
  s.clear(30, 44, 6);
  s.clear(36, 11, 6);
  s.scatter(0.012, T.STUMP, T.GRASS);
  s.scatter(0.012, T.TREE, T.GRASS);

  // Pebble Cove.
  s.build('townhall', YOU, 28, 43);
  s.build('goldmine', NEUTRAL, 36, 50);
  for (const [x, y] of [[34, 41], [31, 51], [26, 51]]) s.build('farm', YOU, x, y);
  s.men('peasant', FRIENDS, 24, 52, 5, { peaceful: true });
  for (const [x, y] of [[33, 45], [32, 49], [30, 49], [26, 48]]) s.men('footman', ORCS, x, y, 1, { hold: true });
  s.region('village', 22, 39, 18, 16);
  s.region('gate', 34, 44, 10, 9);

  // The Shore Guard comes up the road, and meets two of them on the way.
  s.men('champion', YOU, 57, 56);
  s.men('footman', YOU, 58, 58, 4);
  s.men('footman', ORCS, 46, 49, 2);
  s.region('road', 55, 54, 5, 5);

  // The camp on the northern beach.
  s.build('barracks', ORCS, 33, 9);
  for (const [x, y] of [[29, 12], [32, 15], [39, 8], [41, 12]]) s.build('farm', ORCS, x, y);
  s.men('footman', ORCS, 38, 16, 4);
  s.men('footman', ORCS, 34, 13, 4);
  s.men('archer', ORCS, 37, 12, 2);
  s.men('peasant', ORCS, 31, 9, 4, { peaceful: true });
  s.men('transport', ORCS, 25, 5, 3, { peaceful: true });
  s.region('camp', 24, 5, 21, 15);
  s.region('camp-gate', 38, 18, 4, 4);
  s.region('rafts', 25, 6, 6, 5);
  s.region('raft-water', 17, 0, 15, 8);
  s.region('open-sea', 8, 10, 2, 2);
  s.region('away', 4, 5, 3, 3);
  s.build('farm', ORCS, 3, 3);

  // An old watchpost on the eastern hill, with something left in it.
  s.grow(T.ROCK, [[53, 17, 1], [58, 16, 1.2], [57, 20, 0.9]]);
  s.build('tower', FRIENDS, 55, 17, { invincible: true });
  s.region('watchpost', 52, 15, 8, 8);

  s.clock('saved');
  s.clock('barracks');
  s.clock('rout');
  s.once('Begin', [start], [talk('h1_1'), look('road'), goal('Follow the road west to Pebble Cove.')]);
  s.once('First steps', [at(9)], [say('Select your soldiers, then right-click where they should go.')]);
  s.once('At the gate', [within(YOU, 'any', 'gate')], [
    goal('Drive the raiders out of the village.'),
    send(ORCS, 'any', 'village', 'gate'),
  ]);
  s.once('Village saved', [at(2), within(YOU, 'champion', 'village'), within(ORCS, 'any', 'village', '=', 0)], [
    talk('h1_2'),
    talk('h1_3'),
    set('saved'),
    ['join', { owner: FRIENDS, unit: 'peasant', region: 'village', to: YOU }],
    give(500, 300),
    goal('Build a Barracks. The gold mine and the woods will pay for it.'),
  ]);
  s.once('Work', [is('saved', '>=', 14), is('barracks', '=', 0)], [say('Send some Peasants to the mine and some to the woods. One of them can build.')]);
  s.once('Barracks begun', [is('saved', '>=', 1), owns(YOU, 'barracks', '>=', 1)], [set('barracks')]);
  const found = [
    talk('h1_4'),
    set('found'),
    show('camp'),
    goal('Train Footmen, then drive the raiders from their camp in the north.'),
  ];
  s.once('Camp reported', [is('barracks', '>=', 42), is('found', '=', 0)], found);
  s.once('Camp stumbled upon', [within(YOU, 'any', 'camp'), is('found', '=', 0)], found);
  s.once('Farms', [is('barracks', '>=', 75)], [say('Every Farm feeds four more soldiers. Five or six Footmen should do.')]);

  // They come back for seconds.
  const raid = (when, count) => [spawn(ORCS, 'footman', count, 'camp-gate'), send(ORCS, 'any', 'camp-gate', 'village'), say(when)];
  s.once('Second helping', [is('barracks', '>=', 95), is('rout', '=', 0)], raid('Raiders on the road from the north!', 2));
  s.once('Third helping', [is('barracks', '>=', 210), is('rout', '=', 0)], raid('Three more raiders are coming down from the woods.', 3));
  s.always('More helpings', [is('barracks', '>=', 330), every(120), is('rout', '=', 0)], raid('The raiders are coming back.', 3));

  s.once('Watchpost', [within(YOU, 'any', 'watchpost')], [give(300, 150), say('Someone left a chest in the old watchpost: 300 gold and 150 lumber.')]);

  // Once their fighters are gone, the rest run for the sea.
  const run = [set('rout'), send(ORCS, 'any', 'camp', 'rafts', false), look('rafts'), goal('They are running. Let them go.')];
  s.once('Camp broken', [owns(ORCS, 'barracks', '=', 0), is('rout', '=', 0)], run);
  s.once('Fighters gone', [is('found', '>=', 1), none(ORCS, 'footman'), none(ORCS, 'archer'), is('rout', '=', 0)], run);
  s.always('All aboard', [is('rout', '>=', 1)], ['footman', 'archer', 'peasant'].map((unit) => ['teleport', { owner: ORCS, unit, region: 'rafts', goto: 'away' }]));
  s.once('Rafts put out', [is('rout', '>=', 6)], [send(ORCS, 'transport', 'raft-water', 'open-sea', false)]);
  s.once('Driven out', [is('rout', '>=', 11)], [goal('Pebble Cove is safe.'), talk('h1_5'), win]);
  s.once('Marshal lost', [none(YOU, 'champion')], lose('Marshal Thorne has fallen.'));

  return s.scenario({
    name: 'Smoke over Pebble Cove',
    elimination: false,
    players: [
      { name: 'Shore Guard', faction: 'human', team: 0, controller: 'human', gold: 0, wood: 0, locked: ['blacksmith', 'shipyard', 'foundry', 'roost', 'knight', 'catapult'] },
      { name: 'Raiders', faction: 'orc', team: 1, controller: 'idle' },
      { name: 'Pebble Cove', faction: 'human', team: 0, controller: 'idle' },
    ],
  });
}

// ---- 2. The Smuggler of Gull Rock ---------------------------------------------------------

function h2() {
  const s = new Chart(80, 23);
  s.land(
    [[74, 18, 13], [79, 40, 23], [74, 64, 14], [64, 30, 6], [13, 29, 8], [19, 36, 6.5], [12, 20, 5], [38, 62, 4.6], [39, 21, 5.4], [31, 45, 2.6], [50, 8, 2.4]],
    [[52, 48, 6], [58, 12, 4]],
  );
  s.frame(2);
  s.grow(T.TREE, [[71, 30, 3], [76, 26, 3], [75, 56, 3.5], [68, 60, 3], [77, 47, 2.4], [70, 14, 3], [77, 10, 3], [66, 24, 2], [63, 56, 2], [15, 22, 2], [10, 35, 2.2], [21, 39, 2], [38, 64, 2], [41, 19, 1.8], [12, 17, 1.6], [70, 52, 1.6]]);
  s.grow(T.ROCK, [[14, 33, 1.7], [16, 29, 1.3], [7, 25, 1.4], [20, 32, 1.2], [37, 23, 1.4], [73, 36, 1.4], [69, 20, 1.3], [40, 60, 1], [31, 45, 1]]);
  s.lane([[67, 9], [71, 20], [66, 33], [66, 39]]);
  s.lane([[66, 44], [59, 45]]);
  s.lane([[67, 44], [70, 56], [73, 66]]);
  s.lane([[23, 38], [17, 36], [11, 31], [10, 28]], 0.8);
  s.beach(16, 30, 16);
  s.beach(38, 62, 8);
  s.clear(66, 41, 6);
  s.clear(10, 28, 2.6);
  // Shoals: ships have to sail around them.
  for (const [x, y] of [[29, 30], [30, 31], [46, 34], [47, 34], [46, 35], [44, 50], [25, 52], [26, 52], [31, 14], [48, 60]]) s.set(x, y, T.ROCK);
  s.scatter(0.012, T.STUMP, T.GRASS);
  s.scatter(0.02, T.TREE, T.GRASS);

  // The Shore Guard's town.
  s.build('townhall', YOU, 65, 39);
  s.build('goldmine', NEUTRAL, 73, 41);
  s.build('barracks', YOU, 62, 33);
  for (const [x, y] of [[69, 35], [71, 37], [61, 38]]) s.build('farm', YOU, x, y);
  s.men('peasant', YOU, 70, 42, 6);
  s.men('champion', YOU, 64, 45);
  s.men('footman', YOU, 62, 44, 4);
  s.region('town', 60, 34, 12, 12);
  s.region('mainland', 51, 0, 29, 80);
  s.region('north-beach', 64, 6, 5, 5);

  // Gull Rock: the Captain's camp in the west, orcs all over the rest of it.
  s.build('farm', FRIENDS, 7, 28, { invincible: true });
  s.men('captain', FRIENDS, 10, 29, 1, { peaceful: true, invincible: true });
  s.region('wren', 5, 24, 10, 10);
  s.region('gull-rock', 2, 12, 26, 32);
  s.men('footman', ORCS, 21, 35, 3);
  s.men('archer', ORCS, 19, 37, 1);
  s.men('footman', ORCS, 15, 36, 2);
  s.men('archer', ORCS, 16, 34, 1);
  s.build('farm', ORCS, 17, 25);
  s.build('farm', ORCS, 13, 19);
  s.men('footman', ORCS, 17, 28, 3);
  s.men('archer', ORCS, 14, 24, 2);
  s.region('orc-landing', 14, 20, 5, 5);
  s.men('transport', ORCS, 20, 20, 2, { peaceful: true });
  // A longship keeps the north channel; the south is open.
  s.men('destroyer', ORCS, 25, 17, 1, { hold: true });
  s.region('north-channel', 24, 6, 14, 16);

  // Tern Skerry: two castaways and what they saved. Mossback: an orc lookout on a chest.
  s.men('archer', FRIENDS, 37, 60, 2, { peaceful: true });
  s.region('skerry', 32, 55, 13, 14);
  s.men('footman', ORCS, 39, 20, 2);
  s.build('tower', ORCS, 40, 22);
  s.region('mossback', 33, 15, 13, 13);

  s.clock('yard');
  s.clock('joined');
  s.once('Begin', [start], [talk('h2_1'), goal('Build a Lumber Mill, then a Shipyard on the coast.')]);
  s.once('Yard begun', [owns(YOU, 'shipyard', '>=', 1)], [set('yard'), goal('Build a Ferry at the Shipyard.')]);
  s.once('Where a yard goes', [at(75), is('yard', '=', 0)], [say('A Shipyard stands on the coast, half in the water. The bay west of town will do.')]);
  s.once('Ferry built', [owns(YOU, 'transport', '>=', 1)], [
    show('gull-rock'),
    look('gull-rock'),
    goal('Take Marshal Thorne and her soldiers to Gull Rock in the west, and find Captain Halloway.'),
    say('A Ferry holds six. Right-click it to board, then right-click a shore to land.'),
  ]);
  s.once('North channel', [within(YOU, 'transport', 'north-channel')], [say('A longship guards the north channel. Better keep to the south!')]);
  s.once('Landed', [within(YOU, 'any', 'gull-rock'), is('joined', '=', 0)], [say("The Captain's hut is on the west side of the rock.")]);
  s.once('Found', [within(YOU, 'champion', 'wren')], [
    talk('h2_2'),
    talk('h2_3'),
    talk('h2_4'),
    ['join', { owner: FRIENDS, unit: 'captain', region: 'wren', to: YOU }],
    set('joined'),
    goal('Bring Marshal Thorne and Captain Halloway home to the mainland.'),
  ]);
  s.once('Breakfast', [is('joined', '>=', 9)], [
    spawn(ORCS, 'footman', 4, 'orc-landing'),
    spawn(ORCS, 'archer', 1, 'orc-landing'),
    send(ORCS, 'footman', 'gull-rock', 'wren'),
    send(ORCS, 'archer', 'gull-rock', 'wren'),
    say('The orcs have heard you. Here they come!'),
  ]);
  s.once('Home', [is('joined', '>=', 1), within(YOU, 'champion', 'mainland'), within(YOU, 'captain', 'mainland')], [
    goal('Captain Halloway is ashore, and under arrest. More or less.'),
    talk('h2_5'),
    win,
  ]);

  // Rafts keep landing on the beach north of the town.
  const raid = (footman, archer, text) => [
    spawn(ORCS, 'footman', footman, 'north-beach'),
    spawn(ORCS, 'archer', archer, 'north-beach'),
    send(ORCS, 'any', 'north-beach', 'town'),
    say(text),
  ];
  s.once('Raid 1', [at(190)], raid(2, 0, 'A raft has landed on the beach north of town!'));
  s.once('Raid 2', [at(330)], raid(3, 0, 'More orcs on the north beach!'));
  s.once('Raid 3', [at(480)], raid(3, 1, 'Another raft on the north beach!'));
  s.always('Raids', [at(630), every(160)], raid(4, 1, 'Orcs on the north beach again!'));

  s.once('Castaways', [within(YOU, 'any', 'skerry')], [
    ['join', { owner: FRIENDS, unit: 'archer', region: 'skerry', to: YOU }],
    give(200, 100),
    say('Two shipwrecked archers join you, and they have saved 200 gold and 100 lumber.'),
  ]);
  s.once('Mossback', [within(YOU, 'any', 'mossback'), within(ORCS, 'footman', 'mossback', '=', 0)], [give(400, 200), say("The orcs' lookout was sitting on a chest: 400 gold and 200 lumber.")]);

  s.once('Marshal lost', [none(YOU, 'champion')], lose('Marshal Thorne has fallen.'));
  s.once('Captain lost', [is('joined', '>=', 1), none(YOU, 'captain')], lose('Captain Halloway has fallen.'));
  s.once('Town lost', [none(YOU, 'townhall'), none(YOU, 'peasant'), none(YOU, 'transport')], lose('The town is lost, and there is no way across.'));

  return s.scenario({
    name: 'The Smuggler of Gull Rock',
    elimination: false,
    players: [
      { name: 'Shore Guard', faction: 'human', team: 0, controller: 'human', gold: 400, wood: 200, locked: ['blacksmith', 'foundry', 'roost', 'knight', 'catapult', 'tanker', 'destroyer', 'battleship', 'oilplatform'] },
      { name: 'Raiders', faction: 'orc', team: 1, controller: 'idle' },
      { name: 'Gull Rock', faction: 'human', team: 0, controller: 'idle' },
    ],
  });
}

// ---- 3. Black Water --------------------------------------------------------------------------

function h3() {
  const TAR = 2; // a second clan, in the smaller harbour
  const HUNTERS = 3;
  const s = new Chart(96, 37);
  s.land(
    [
      [72, 74, 14], [60, 80, 8], [83, 64, 9], [78, 86, 8], // home
      [20, 20, 11.5], [31, 14, 7], [14, 32, 7], [26, 30, 5], // the great harbour
      [70, 16, 7.5], [79, 20, 6], [63, 11, 4], // the small one
      [42, 47, 5.6], [22, 62, 5], [30, 82, 5.6], [88, 40, 4], [47, 27, 3], [8, 48, 3], [51, 66, 2], [52, 8, 2.4],
    ],
    [[60, 70, 5], [70, 26, 3.5], [36, 22, 4]],
  );
  s.grow(T.TREE, [
    [80, 78, 4], [74, 86, 3.8], [84, 88, 3.4], [86, 65, 3.6], [58, 83, 3.4], [81, 58, 2.6], [66, 84, 2.4], [87, 74, 2], [77, 63, 2.4], [84, 61, 2],
    [12, 17, 3.6], [18, 11, 3], [30, 10, 3.4], [13, 36, 3.6], [24, 31, 3.2], [33, 17, 2], [10, 30, 2.4],
    [67, 11, 2], [80, 17, 2.2], [74, 12, 1.8],
    [40, 44, 2], [44, 51, 1.6], [20, 64, 2], [31, 85, 2.4], [28, 79, 1.6], [88, 41, 1.6], [47, 27, 1.4],
  ]);
  s.grow(T.ROCK, [[64, 74, 1.2], [80, 68, 1.4], [70, 84, 1.2], [21, 34, 1.4], [27, 12, 1.2], [9, 24, 1.3], [76, 22, 1], [45, 44, 1.2], [33, 80, 1.2], [8, 48, 1.2], [23, 59, 1]]);
  for (const [x, y] of [[52, 38], [53, 38], [52, 39], [34, 52], [35, 53], [60, 34], [61, 35], [18, 46], [40, 64], [41, 64], [66, 48], [14, 74], [82, 32]]) s.set(x, y, T.ROCK);
  s.lane([[74, 73], [66, 73]]);
  s.lane([[74, 76], [76, 84]]);
  s.lane([[76, 72], [82, 65]]);
  s.lane([[22, 22], [16, 32]]);
  s.lane([[23, 19], [30, 15]]);
  s.lane([[70, 21], [78, 20]], 0.8);
  s.clear(73, 73, 6);
  s.clear(21, 20, 6.5);
  s.clear(70, 18, 3.5);
  s.beach(72, 74, 26);
  s.scatter(0.012, T.STUMP, T.GRASS);
  s.scatter(0.02, T.TREE, T.GRASS);

  // Home: a town with everything but a harbour.
  s.build('townhall', YOU, 72, 71);
  s.build('goldmine', NEUTRAL, 80, 73, { gold: 16000 });
  s.build('barracks', YOU, 66, 77);
  s.build('lumbermill', YOU, 75, 79);
  for (const [x, y] of [[70, 66], [74, 66], [78, 68], [67, 70]]) s.build('farm', YOU, x, y);
  s.men('peasant', YOU, 77, 75, 7);
  s.men('captain', YOU, 70, 76);
  s.men('footman', YOU, 68, 75, 4);
  s.men('archer', YOU, 70, 78, 2);
  s.region('harbour', 56, 66, 10, 10);
  s.region('black-water', 51, 66, 12, 11);

  // The black water: one patch by the bay, the others farther out.
  for (const [x, y] of [[55, 70], [89, 52], [49, 55], [38, 34], [56, 18], [10, 41], [40, 74]]) s.build('oilpatch', NEUTRAL, x, y, { oil: 9000 });

  // The great harbour, with a living town behind it.
  s.build('townhall', ORCS, 19, 18);
  s.build('goldmine', NEUTRAL, 12, 22);
  s.build('barracks', ORCS, 25, 22);
  s.build('lumbermill', ORCS, 24, 14);
  for (const [x, y] of [[17, 13], [20, 25], [15, 27], [30, 18]]) s.build('farm', ORCS, x, y);
  s.build('shipyard', ORCS, 33, 20);
  s.build('tower', ORCS, 30, 23);
  s.men('peasant', ORCS, 17, 20, 6);
  s.men('footman', ORCS, 27, 20, 3);
  s.men('archer', ORCS, 29, 20, 1);
  s.region('great-harbour', 24, 10, 20, 26);

  // The small harbour, held by a few longships.
  s.build('shipyard', TAR, 70, 23);
  s.build('tower', TAR, 66, 19);
  for (const [x, y] of [[72, 14], [68, 14], [79, 21]]) s.build('farm', TAR, x, y);
  s.men('footman', TAR, 71, 19, 4);
  s.men('archer', TAR, 74, 19, 2);
  s.men('destroyer', TAR, 68, 30, 2);
  s.men('transport', TAR, 63, 17, 1, { peaceful: true });
  s.region('small-harbour', 60, 10, 26, 24);
  s.region('tar-water', 66, 28, 8, 5);

  // Little islands with something on them.
  s.build('goldmine', NEUTRAL, 41, 46, { gold: 6000 });
  s.region('lamp-isle', 24, 76, 13, 13);
  s.region('hermit-isle', 16, 56, 13, 13);
  s.build('farm', HUNTERS, 21, 61, { invincible: true });
  s.men('archer', HUNTERS, 23, 62, 3, { peaceful: true });

  s.once('Begin', [start], [
    talk('h3_1'),
    show('black-water'),
    goal('Build a Shipyard on the coast.'),
    set('yards', 2),
  ]);
  s.once('Yard begun', [owns(YOU, 'shipyard', '>=', 1)], [
    look('black-water'),
    goal('Build an Oil Tanker, and let it put an Oil Platform on the black water west of town.'),
  ]);
  s.once('Rig begun', [owns(YOU, 'oilplatform', '>=', 1)], [
    set('rig'),
    show('small-harbour'),
    goal('Build Frigates, then burn the orc harbours.\nKeel Yards left: {yards}'),
    say('The tanker carries the oil to the Shipyard by itself. Frigates cost 120 oil each.'),
  ]);
  s.once('Hail', [owns(YOU, 'destroyer', '>=', 1), is('hail', '=', 0), within(YOU, 'destroyer', 'small-harbour')], [set('hail'), talk('h3_2'), talk('h3_3')]);
  s.once('Hail from the west', [owns(YOU, 'destroyer', '>=', 1), is('hail', '=', 0), within(YOU, 'destroyer', 'great-harbour')], [set('hail'), talk('h3_2'), talk('h3_3')]);

  // The Tar clan sends a longship now and then, until its yard is gone.
  const prowl = (count) => [spawn(TAR, 'destroyer', count, 'tar-water'), send(TAR, 'destroyer', 'tar-water', 'harbour')];
  s.once('Prowlers 1', [at(400), owns(TAR, 'shipyard', '>=', 1)], [...prowl(1), say('A longship is heading for our harbour!')]);
  s.once('Prowlers 2', [at(600), owns(TAR, 'shipyard', '>=', 1)], [...prowl(1), say('Longships in the bay!')]);
  s.always('Prowlers', [at(780), every(200), owns(TAR, 'shipyard', '>=', 1)], [...prowl(2), say('Longships in the bay!')]);

  s.always('Two yards', [owns(ORCS, 'shipyard', '>=', 1), owns(TAR, 'shipyard', '>=', 1)], [set('yards', 2)]);
  s.always('Only the great one', [owns(ORCS, 'shipyard', '>=', 1), none(TAR, 'shipyard')], [set('yards', 1)]);
  s.always('Only the small one', [none(ORCS, 'shipyard'), owns(TAR, 'shipyard', '>=', 1)], [set('yards', 1)]);
  s.once('Small harbour burnt', [none(TAR, 'shipyard'), owns(ORCS, 'shipyard', '>=', 1)], [show('great-harbour'), look('great-harbour'), say('One harbour is burning. The other lies in the north-west.')]);
  s.once('Black water', [none(ORCS, 'shipyard'), none(TAR, 'shipyard')], [goal('Both harbours are burning.'), talk('h3_4'), talk('h3_5'), win]);

  s.once('Lamp oil', [within(YOU, 'any', 'lamp-isle')], [give(200, 0, 300), say('Barrels of lamp oil in an old smugglers\' cave: 300 oil and 200 gold.')]);
  s.once('Hermits', [within(YOU, 'any', 'hermit-isle')], [['join', { owner: HUNTERS, unit: 'archer', region: 'hermit-isle', to: YOU }], say('Three hunters on this island would like to come along.')]);

  s.once('Captain lost', [none(YOU, 'captain')], lose('Captain Halloway has fallen.'));
  s.once('Town lost', [none(YOU, 'townhall'), none(YOU, 'peasant'), none(YOU, 'destroyer')], lose('The town is lost.'));

  const early = ['foundry', 'roost', 'catapult', 'battleship', 'flyer'];
  return s.scenario({
    name: 'Black Water',
    elimination: false,
    players: [
      { name: 'Shore Guard', faction: 'human', team: 0, controller: 'human', gold: 900, wood: 500, locked: early },
      { name: 'Drowned Clans', faction: 'orc', team: 1, controller: 'ai', difficulty: 'easy', gold: 400, wood: 300, locked: early, calm: 660 },
      { name: 'Tar Clan', faction: 'orc', team: 1, controller: 'idle' },
      { name: 'Hunters', faction: 'human', team: 0, controller: 'idle' },
    ],
  });
}

// ---- 4. Hollow Isle --------------------------------------------------------------------------

function h4() {
  const s = new Chart(96, 52);
  s.land(
    [
      [50, 27, 13], [43, 43, 11], [58, 45, 11], [53, 54, 9], [38, 31, 7.5], [63, 31, 6], // Hollow Isle
      [76, 84, 11], [62, 88, 7], [86, 78, 7], [84, 90, 7], // home
      [89, 32, 4.4], [12, 72, 5], [30, 82, 3.6], [11, 14, 4], [88, 56, 2.6],
    ],
    [[69, 38, 4], [31, 40, 4], [68, 76, 4]],
    1.8,
  );
  // The hill: a ring of rocks with a way in from the south and one from the east.
  for (const [x, y, r] of [[40, 24, 1.6], [41, 27, 1.5], [42, 30, 1.6], [44, 32.5, 1.5], [47, 34, 1.3], [54, 34, 1.4], [57, 32.5, 1.6], [59, 21, 1.6], [58, 18, 1.4], [43, 20, 1.4]]) s.blob(x, y, r, T.ROCK, T.GRASS);
  s.grow(T.TREE, [
    [37, 34, 2.6], [34, 29, 2], [39, 45, 2.8], [46, 48, 2.2], [48, 40, 1.8], [60, 49, 2.6], [65, 46, 2], [56, 40, 1.8], [64, 29, 2], [44, 16, 1.8], [55, 57, 1.5],
    [80, 90, 4], [72, 91, 3.4], [88, 86, 3.4], [62, 90, 3.2], [70, 83, 1.8], [87, 76, 3], [58, 86, 2.2], [84, 92, 2.6], [82, 75, 2],
    [11, 73, 2], [31, 83, 1.4], [11, 14, 1.8], [89, 32, 1.4],
  ]);
  s.grow(T.ROCK, [[36, 48, 1.2], [63, 40, 1.2], [44, 54, 1], [78, 80, 1], [14, 70, 1.1], [30, 80, 0.9], [88, 56, 1.1]]);
  for (const [x, y] of [[26, 58], [27, 59], [40, 66], [70, 58], [71, 57], [20, 26], [21, 26], [78, 20], [44, 74]]) s.set(x, y, T.ROCK);
  s.lane([[52, 60], [52, 50], [51, 42], [50, 33], [50, 25]]);
  s.lane([[51, 44], [40, 40]]);
  s.lane([[52, 47], [62, 45], [70, 44]]);
  s.lane([[53, 27], [64, 31], [69, 32]]);
  s.lane([[76, 82], [68, 81]]);
  s.lane([[78, 85], [85, 79]]);
  s.clear(51, 25, 6);
  s.clear(76, 84, 6);
  s.clear(52, 58, 5);
  s.beach(50, 40, 34);
  s.scatter(0.012, T.STUMP, T.GRASS);
  s.scatter(0.015, T.TREE, T.GRASS);

  // Home.
  s.build('townhall', YOU, 75, 82);
  s.build('goldmine', NEUTRAL, 83, 83, { gold: 16000 });
  s.build('barracks', YOU, 70, 86);
  s.build('lumbermill', YOU, 78, 89);
  s.build('blacksmith', YOU, 82, 78);
  s.build('shipyard', YOU, 66, 81);
  for (const [x, y] of [[74, 78], [78, 78], [74, 88], [67, 89], [87, 81], [64, 86], [80, 75], [88, 78]]) s.build('farm', YOU, x, y);
  s.build('tower', YOU, 71, 79);
  s.build('oilplatform', YOU, 58, 77, { oil: 9000 });
  s.men('tanker', YOU, 61, 80, 2);
  s.men('peasant', YOU, 80, 84, 8);
  s.men('champion', YOU, 71, 83);
  s.men('captain', YOU, 72, 84);
  s.men('footman', YOU, 70, 82, 6);
  s.men('archer', YOU, 73, 81, 4);
  s.men('knight', YOU, 71, 85, 2);
  s.men('transport', YOU, 65, 78, 2);
  s.men('destroyer', YOU, 62, 74, 2);
  s.region('home', 58, 70, 37, 25);
  s.region('home-water', 63, 71, 6, 5);
  s.region('home-beach', 86, 88, 5, 5);
  s.region('town', 74, 81, 6, 6);

  // Hollow Isle: a beach guard, two hamlets, and the hill.
  s.region('isle', 22, 10, 60, 59);
  s.region('south-beach', 46, 53, 14, 9);
  s.region('beach-water', 50, 66, 6, 3);
  s.build('tower', ORCS, 48, 52);
  s.men('footman', ORCS, 51, 54, 4);
  s.men('archer', ORCS, 53, 53, 1);
  for (const [x, y] of [[37, 40], [40, 37], [36, 43], [62, 42], [66, 41]]) s.build('farm', ORCS, x, y);
  s.men('footman', ORCS, 41, 41, 3);
  s.men('archer', ORCS, 40, 43, 1);
  s.men('footman', ORCS, 61, 46, 3);
  s.men('archer', ORCS, 62, 44, 2);
  s.build('shipyard', ORCS, 71, 32);
  s.build('townhall', ORCS, 49, 21);
  s.build('barracks', ORCS, 45, 26);
  s.build('barracks', ORCS, 54, 26);
  s.build('lumbermill', ORCS, 55, 20);
  for (const [x, y] of [[45, 22], [47, 18], [52, 17], [50, 30]]) s.build('farm', ORCS, x, y);
  s.build('tower', ORCS, 47, 31);
  s.build('tower', ORCS, 53, 31);
  s.men('footman', ORCS, 50, 34, 4);
  s.men('footman', ORCS, 51, 27, 5);
  s.men('archer', ORCS, 50, 29, 4);
  s.men('knight', ORCS, 58, 28, 2);
  s.men('catapult', ORCS, 50, 24, 1);
  s.men('peasant', ORCS, 48, 26, 6, { peaceful: true });
  s.men('champion', ORCS, 51, 25, 1, { peaceful: true, invincible: true });
  s.region('hill', 48, 24, 6, 6);
  s.region('muster', 49, 35, 4, 4);
  s.men('destroyer', ORCS, 75, 30, 2, { hold: true });
  s.men('transport', ORCS, 78, 42, 3, { peaceful: true });
  s.region('yard-water', 75, 32, 4, 5);
  s.region('orc-boats', 66, 41, 13, 9);
  s.region('refuge', 87, 30, 5, 5);
  s.region('refuge-water', 88, 40, 4, 4);
  s.region('grey-fleet', 1, 42, 6, 9);
  s.region('grey-line', 20, 42, 5, 5);

  for (const [x, y] of [[84, 66], [32, 70], [18, 50], [80, 10]]) s.build('oilpatch', NEUTRAL, x, y);
  s.build('goldmine', NEUTRAL, 12, 71, { gold: 6000 });
  s.region('wreck', 6, 8, 11, 12);

  s.clock('bell');
  s.once('Begin', [start], [
    talk('h4_1'),
    show('south-beach'),
    goal('Land on the south beach of Hollow Isle, across the strait to the north-west.'),
  ]);
  s.once('Ashore', [at(3), within(YOU, 'footman', 'isle')], [goal("Break the orc camp on the hill in the north of the isle."), show('hill')]);
  s.once('Ashore too', [at(3), within(YOU, 'champion', 'isle')], [goal("Break the orc camp on the hill in the north of the isle."), show('hill')]);
  s.once('Wreck', [within(YOU, 'any', 'wreck')], [give(400, 200, 200), say('A wrecked tea clipper: 400 gold, 200 lumber and 200 oil.')]);

  // The orcs answer now and then, by land and by sea, until the bell rings.
  const quiet = is('bell', '=', 0);
  s.always('Sallies', [every(100), quiet, within(YOU, 'any', 'isle', '>=', 4), owns(ORCS, 'footman', '<=', 13), owns(ORCS, 'barracks', '>=', 1)], [
    spawn(ORCS, 'footman', 2, 'muster'),
    spawn(ORCS, 'archer', 1, 'muster'),
    send(ORCS, 'any', 'muster', 'south-beach'),
  ]);
  const longships = (count, text) => [spawn(ORCS, 'destroyer', count, 'yard-water'), send(ORCS, 'destroyer', 'yard-water', 'home-water'), say(text)];
  s.once('Longships', [at(330), quiet, owns(ORCS, 'shipyard', '>=', 1)], longships(1, 'A longship is coming for our harbour!'));
  s.always('More longships', [at(560), every(230), quiet, owns(ORCS, 'shipyard', '>=', 1)], longships(2, 'Longships are coming for our harbour!'));
  const rafts = (footman, archer) => [
    spawn(ORCS, 'footman', footman, 'home-beach'),
    spawn(ORCS, 'archer', archer, 'home-beach'),
    send(ORCS, 'any', 'home-beach', 'town'),
    say('A raft has landed on the beach south-east of our town!'),
  ];
  s.once('Raft', [at(260), quiet], rafts(3, 0));
  s.always('More rafts', [at(480), every(240), quiet], rafts(3, 2));

  // The camp is all but broken: Gorra calls a halt, and the bell rings.
  const halt = [
    set('bell'),
    ['ally', { owner: ORCS, to: YOU }],
    look('hill'),
    talk('h4_2'),
    goal('Look at the water!'),
    send(ORCS, 'any', 'isle', 'orc-boats', false),
  ];
  s.once('Hall down', [quiet, none(ORCS, 'townhall')], halt);
  s.once('Barracks down', [quiet, none(ORCS, 'barracks')], halt);
  s.once('Few huts left', [quiet, owns(ORCS, 'buildings', '<=', 6)], halt);
  s.once('Grey sails', [is('bell', '>=', 6)], [
    spawn(GREY, 'battleship', 2, 'grey-fleet'),
    spawn(GREY, 'destroyer', 4, 'grey-fleet'),
    show('grey-fleet'),
    look('grey-fleet'),
    talk('h4_3'),
    talk('h4_4'),
    send(ORCS, 'any', 'isle', 'orc-boats', false),
  ]);
  s.once('To the ships', [is('bell', '>=', 20)], [
    talk('h4_5'),
    look('south-beach'),
    goal('Get Marshal Thorne and Captain Halloway off Hollow Isle!\nThe sea is coming from the north.'),
    ['countdown', { seconds: 35, text: 'until the wave' }],
    spawn(YOU, 'transport', 2, 'home-water'),
    send(YOU, 'transport', 'home-water', 'beach-water', false),
    send(GREY, 'any', 'grey-fleet', 'grey-line'),
    send(ORCS, 'any', 'isle', 'orc-boats', false),
    say('Two more Ferries are on their way to the south beach.'),
  ]);
  s.always('Orcs aboard', [is('bell', '>=', 1)], ['footman', 'archer', 'knight', 'catapult', 'peasant', 'champion'].map((unit) => ['teleport', { owner: ORCS, unit, region: 'orc-boats', goto: 'refuge' }]));
  s.once('Gorra aboard', [is('bell', '>=', 45)], [['teleport', { owner: ORCS, unit: 'champion', region: 'isle', goto: 'refuge' }]]);
  s.once('Rafts away', [is('bell', '>=', 90)], [send(ORCS, 'transport', 'orc-boats', 'refuge-water', false)]);

  // Row by row, from north to south.
  const FIRST = 55;
  const PACE = 12;
  const rows = 10;
  for (let row = 0; row < rows; row++) {
    const y = 10 + Math.round((59 * row) / rows);
    const h = 10 + Math.round((59 * (row + 1)) / rows) - y;
    for (let k = 0; k < 5; k++) s.region(`wave-${row}-${k}`, 22 + k * 12, y, 12, h);
    s.once(`Wave ${row + 1}`, [is('bell', '>=', FIRST + row * PACE)], [
      ...[0, 2, 4].map((k) => flood(`wave-${row}-${k}`)),
      ...(row < rows - 1 ? [['countdown', { seconds: PACE, text: row < rows - 2 ? 'until the next wave' : 'until the last wave' }]] : []),
    ]);
    s.once(`Wave ${row + 1}, second half`, [is('bell', '>=', FIRST + row * PACE + 2)], [1, 3].map((k) => flood(`wave-${row}-${k}`)));
  }
  s.once('Hunters', [is('bell', '>=', 105)], [
    spawn(GREY, 'destroyer', 2, 'grey-fleet'),
    send(GREY, 'destroyer', 'grey-fleet', 'beach-water'),
    say('Grey frigates are making for the beach. Hurry!'),
  ]);
  const gone = FIRST + (rows - 1) * PACE + 8;
  s.once('Off the isle', [is('bell', '>=', gone), owns(YOU, 'champion', '>=', 1), owns(YOU, 'captain', '>=', 1)], [goal('Hollow Isle is gone, and everyone who could be saved is afloat.'), talk('h4_6'), win]);

  s.once('Marshal lost', [none(YOU, 'champion')], lose('Marshal Thorne is lost.'));
  s.once('Captain lost', [none(YOU, 'captain')], lose('Captain Halloway is lost.'));
  s.once('Town lost', [quiet, none(YOU, 'buildings'), none(YOU, 'peasant')], lose('The town is lost.'));

  return s.scenario({
    name: 'Hollow Isle',
    elimination: false,
    players: [
      { name: 'Shore Guard', faction: 'human', team: 0, controller: 'human', gold: 1000, wood: 700, oil: 300, locked: ['roost', 'flyer'] },
      { name: 'Drowned Clans', faction: 'orc', team: 1, controller: 'idle' },
      nobody('Nobody'),
      nobody('No one'),
      { name: 'The Grey Fleet', faction: 'human', team: 4, controller: 'idle' },
    ],
  });
}

// ---- 5. The Regent's Bell ---------------------------------------------------------------------

// Covers every tile for which wanted(x, y) is true with rectangles that touch
// nothing but wanted and allowed tiles, the biggest ones first.
function tiling(size, wanted, allowed, most = 12) {
  const left = new Set();
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (wanted(x, y)) left.add(y * size + x);
  const out = [];
  while (left.size) {
    let best = null;
    for (const i of left) {
      const x = i % size;
      const y = (i / size) | 0;
      let w = Math.min(most, size - x);
      for (let h = 1; h <= most && y + h <= size && w; h++) {
        let row = 0;
        while (row < w && (left.has((y + h - 1) * size + x + row) || allowed(x + row, y + h - 1))) row++;
        w = row;
        let covered = 0;
        for (let ty = y; ty < y + h; ty++) for (let tx = x; tx < x + w; tx++) if (left.has(ty * size + tx)) covered++;
        if (w && (!best || covered > best.covered)) best = { x, y, w, h, covered };
      }
    }
    out.push(best);
    for (let ty = best.y; ty < best.y + best.h; ty++) for (let tx = best.x; tx < best.x + best.w; tx++) left.delete(ty * size + tx);
  }
  return out;
}

function h5() {
  const FISHERS = 2;
  const HOME = { x: 24, y: 72 };
  const s = new Chart(96, 77);
  s.land(
    [
      [24, 72, 17], [35, 80, 8], [14, 82, 7], [31, 60, 7], [13, 64, 7], // home
      [20, 20, 11], [29, 14, 7], [13, 28, 6], [39, 21, 2.2], // Gorra's camp and her lookout
      [69, 46, 15], [60, 54, 9], [66, 33, 9], [78, 54, 9], [80, 38, 9], // the Iron Isle
      [48, 85, 4.6], [50, 9, 4], [88, 82, 4.4], [44, 44, 3],
    ],
    [[50, 45, 4], [28, 28, 4], [89, 46, 4]],
    1.6,
  );

  // The Iron Isle: a ring of rock around the yard, open in the south-west and the north.
  const YARD = { x: 71, y: 44 };
  for (let y = 25; y < 64; y++) {
    for (let x = 50; x < 92; x++) {
      const dx = Math.abs(x - YARD.x);
      const dy = Math.abs(y - YARD.y);
      const d = Math.max(dx, dy, (dx + dy) * 0.72); // eight straight walls: he likes them straight
      const south = Math.abs(x - 62 + (y - 53)) < 4.5 && y > YARD.y;
      const north = Math.abs(x - YARD.x) < 2.5 && y < YARD.y;
      if (d >= 10.4 && d < 12 && !south && !north && s.get(x, y) === T.GRASS) s.set(x, y, T.ROCK);
    }
  }
  s.grow(T.TREE, [
    [20, 11, 3], [12, 18, 3.4], [11, 29, 3.6], [31, 11, 3.4], [21, 30, 3], [15, 32, 2.6], [24, 9, 2],
    [55, 58, 2.4], [64, 61, 2.4], [83, 58, 2.6], [74, 60, 2], [85, 36, 2.4], [60, 31, 2.2], [72, 27, 1.8], [84, 46, 1.4], [54, 50, 1.6],
    [47, 86, 2], [50, 9, 1.8], [88, 83, 1.8], [44, 44, 1.2],
  ]);
  s.lane([[59, 60], [60, 55], [66, 49]]);
  s.lane([[68, 28], [71, 34], [71, 40]]);
  s.lane([[22, 22], [30, 15]]);
  s.lane([[19, 24], [13, 29]]);
  s.clear(21, 20, 6.5);
  s.clear(28, 21, 5);

  // Home: a town on a hill. All the sand around it is living on borrowed time.
  const wobble = ripples(s.rng, s.size, 7);
  const RINGS = [21.5, 18, 15.5, 13.5, 12]; // what is farther from the hill than this goes down with ring 1, 2, ...
  const zone = (x, y) => {
    if (x > 45 || y < 48) return -1;
    const bx = (x >> 1) * 2 + 0.5;
    const by = (y >> 1) * 2 + 0.5;
    const d = far(bx - HOME.x, by - HOME.y) + wobble(bx, by) * 2;
    return RINGS.findIndex((r) => d > r);
  };
  const low = (x, y) => zone(x, y) >= 0 && s.get(x, y) !== T.WATER;
  for (let y = 48; y < s.size; y++) for (let x = 0; x < 46; x++) if (low(x, y)) s.set(x, y, T.DIRT);
  for (const [x, y, r] of [[34, 84, 2.2], [12, 84, 2.2], [32, 58, 2], [11, 62, 2.2], [39, 78, 1.6], [24, 88, 1.8], [8, 72, 1.6]]) s.blob(x, y, r, T.TREE, T.DIRT);
  s.grow(T.TREE, [[18, 79, 3.6], [29, 80, 3.4], [15, 69, 3], [24, 61, 2.6], [21, 81, 2.6], [22, 67, 1.6]]);
  // An open rim, so that ferries can always land when the hill is all that is left.
  for (let y = 48; y < s.size; y++) {
    for (let x = 0; x < 46; x++) {
      if (s.get(x, y) !== T.TREE || zone(x, y) >= 0) continue;
      let edge = false;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) edge ||= zone(x + dx, y + dy) >= 0;
      if (edge) s.set(x, y, T.GRASS);
    }
  }
  s.build('townhall', YOU, 22, 70);
  s.build('goldmine', NEUTRAL, 30, 71, { gold: 20000 });
  s.build('barracks', YOU, 28, 65);
  s.build('lumbermill', YOU, 24, 77);
  s.build('blacksmith', YOU, 20, 64);
  s.build('foundry', YOU, 24, 81);
  for (const [x, y] of [[17, 74], [15, 75], [17, 68], [21, 76], [28, 76], [24, 64], [15, 72], [25, 67], [17, 65]]) s.build('farm', YOU, x, y);
  s.build('shipyard', YOU, 41, 70);
  s.build('oilplatform', YOU, 47, 72, { oil: 12000 });
  s.men('tanker', YOU, 46, 70, 2);
  s.men('peasant', YOU, 27, 73, 10);
  s.men('champion', YOU, 27, 69);
  s.men('captain', YOU, 28, 70);
  s.men('footman', YOU, 31, 69, 5);
  s.men('archer', YOU, 32, 75, 3);
  s.men('knight', YOU, 33, 72, 2);
  s.men('transport', YOU, 44, 66, 2);
  s.men('destroyer', YOU, 47, 66, 2);
  s.region('town', 21, 68, 8, 8);
  s.region('home-water', 44, 62, 6, 6);
  s.region('east-shore', 32, 70, 4, 4);

  // Fishermen on the western sand, who had better be quick.
  s.build('farm', FISHERS, 9, 78);
  s.build('farm', FISHERS, 6, 68);
  s.men('peasant', FISHERS, 10, 76, 2, { peaceful: true });
  s.men('peasant', FISHERS, 8, 70, 2, { peaceful: true });
  s.region('home', 0, 48, 46, 48);

  // Gorra's camp; she watches from her own rock, out of everybody's way.
  s.build('townhall', ORCS, 19, 18);
  s.build('goldmine', NEUTRAL, 11, 22, { gold: 20000 });
  s.build('barracks', ORCS, 25, 17);
  s.build('lumbermill', ORCS, 18, 12);
  s.build('shipyard', ORCS, 32, 20);
  for (const [x, y] of [[23, 13], [26, 13], [16, 26], [14, 14], [20, 26], [28, 14]]) s.build('farm', ORCS, x, y);
  s.men('peasant', ORCS, 17, 21, 7);
  s.men('footman', ORCS, 26, 21, 5);
  s.men('archer', ORCS, 28, 18, 3);
  s.men('transport', ORCS, 37, 26, 1);
  s.men('destroyer', ORCS, 40, 28, 2);
  s.men('champion', ORCS, 39, 21, 1, { peaceful: true, invincible: true, hold: true });

  // The Regent's yard, with his tidy row of farms.
  s.build('belltower', GREY, 70, 43);
  s.build('townhall', GREY, 75, 40);
  s.build('barracks', GREY, 65, 41);
  s.build('barracks', GREY, 75, 47);
  for (const x of [66, 69, 72, 75]) s.build('farm', GREY, x, 36);
  for (const [x, y] of [[59, 51], [65, 56], [67, 31], [73, 31], [68, 48], [74, 44]]) s.build('tower', GREY, x, y);
  s.build('shipyard', GREY, 50, 53);
  s.region('iron-isle', 49, 23, 43, 42);
  s.region('yard', 68, 41, 8, 8);
  s.region('grey-harbour', 44, 50, 5, 5);
  s.build('cannon', GREY, 68, 38);
  s.men('footman', GREY, 61, 57, 5);
  s.men('archer', GREY, 62, 59, 3);
  s.men('footman', GREY, 70, 29, 5);
  s.men('archer', GREY, 69, 31, 3);
  s.men('footman', GREY, 67, 46, 6);
  s.men('archer', GREY, 72, 47, 5);
  s.men('knight', GREY, 73, 42, 3);
  s.men('catapult', GREY, 72, 48, 1);
  s.men('destroyer', GREY, 46, 53, 2);
  s.men('destroyer', GREY, 58, 22, 2);
  s.men('battleship', GREY, 47, 57, 1);

  for (const [x, y] of [[56, 74], [38, 36], [6, 44], [90, 20], [74, 80]]) s.build('oilpatch', NEUTRAL, x, y);
  s.build('goldmine', NEUTRAL, 48, 84, { gold: 6000 });
  s.region('teapot', 84, 77, 9, 10);

  s.once('Begin', [start], [
    talk('h5_1'),
    talk('h5_2'),
    show('iron-isle'),
    goal('Destroy the Tidebell on the Iron Isle in the east.'),
    ['countdown', { seconds: 240, text: 'until the bell rings' }],
  ]);
  s.once('Sand', [at(16)], [say('The bell takes the sand first. The grass on the hill is safe: build there.')]);
  s.once('The Regent speaks', [within(YOU, 'any', 'iron-isle'), at(20)], [talk('h5_3')]);
  s.once('Teapot', [within(YOU, 'any', 'teapot')], [give(800, 400, 400), say("The Regent's summer house. He won't miss 800 gold, 400 lumber and 400 oil.")]);

  // Every ring takes the next stretch of sand.
  const seaBy = (k) => (x, y) => s.get(x, y) === T.WATER || (zone(x, y) >= 0 && zone(x, y) < k);
  RINGS.forEach((_, k) => {
    const when = 240 + k * 270;
    const parts = tiling(s.size, (x, y) => zone(x, y) === k && low(x, y), seaBy(k));
    parts.forEach((r, i) => s.region(`tide-${k + 1}-${i + 1}`, r.x, r.y, r.w, r.h));
    s.once(`Warning ${k + 1}`, [at(when - 30)], [say('The bell will ring in half a minute. Clear the outer sand!')]);
    s.once(`Ring ${k + 1}`, [at(when)], [
      k === 0 ? talk('h5_4') : say(k < RINGS.length - 1 ? 'The bell! Off the sand!' : 'The bell! The last of the sand is going!'),
      send(FISHERS, 'peasant', 'home', 'town', false),
      ...(k < RINGS.length - 1 ? [['countdown', { seconds: 270, text: 'until the bell rings again' }]] : []),
    ]);
    for (let part = 0; part < 3; part++) {
      s.once(`Ring ${k + 1}, wave ${part + 1}`, [at(when + 12 + part)], parts.map((_r, i) => i).filter((i) => i % 3 === part).map((i) => flood(`tide-${k + 1}-${i + 1}`)));
    }
  });
  s.once('Fishermen', [at(262)], [['join', { owner: FISHERS, unit: 'peasant', region: 'home', to: YOU }]]);

  // The grey army fills its gaps and comes calling after every ring.
  s.always('Guard changes', [every(80), owns(GREY, 'barracks', '>=', 1), owns(GREY, 'footman', '<=', 10), owns(GREY, 'archer', '<=', 9)], [
    spawn(GREY, 'footman', 2, 'yard'),
    spawn(GREY, 'archer', 1, 'yard'),
  ]);
  const visit = (time, men, ships) => {
    s.once(`Grey ships ${time}`, [at(time), owns(GREY, 'shipyard', '>=', 1)], [
      ...ships.map(([unit, count]) => spawn(GREY, unit, count, 'grey-harbour')),
      send(GREY, 'any', 'grey-harbour', 'home-water'),
      say('Grey sails are heading for our harbour!'),
    ]);
    s.once(`Grey boats ${time}`, [at(time + 45), owns(GREY, 'barracks', '>=', 1)], [
      ...men.map(([unit, count]) => spawn(GREY, unit, count, 'east-shore')),
      send(GREY, 'any', 'east-shore', 'town'),
      say('Grey soldiers have landed on our eastern shore!'),
    ]);
  };
  visit(300, [['footman', 3]], [['destroyer', 1]]);
  visit(570, [['footman', 4], ['archer', 1]], [['destroyer', 2]]);
  visit(840, [['footman', 4], ['archer', 2]], [['destroyer', 2]]);
  visit(1110, [['footman', 5], ['archer', 3]], [['destroyer', 2], ['battleship', 1]]);
  s.always('Grey sails', [at(1380), every(240), owns(GREY, 'shipyard', '>=', 1)], [
    spawn(GREY, 'destroyer', 3, 'grey-harbour'),
    send(GREY, 'any', 'grey-harbour', 'home-water'),
    say('Grey sails are heading for our harbour!'),
  ]);

  s.once('The bell falls', [none(GREY, 'belltower')], [goal('The Tidebell is broken.'), talk('h5_5'), talk('h5_6'), win]);
  s.once('Marshal lost', [none(YOU, 'champion')], lose('Marshal Thorne has fallen.'));
  s.once('Captain lost', [none(YOU, 'captain')], lose('Captain Halloway has fallen.'));
  s.once('Town lost', [none(YOU, 'buildings'), none(YOU, 'peasant')], lose('The town is lost.'));

  return s.scenario({
    name: "The Regent's Bell",
    elimination: false,
    players: [
      { name: 'Shore Guard', faction: 'human', team: 0, controller: 'human', gold: 1000, wood: 800, oil: 400 },
      { name: 'Drowned Clans', faction: 'orc', team: 0, controller: 'ai', difficulty: 'normal', gold: 1000, wood: 1500, oil: 300, calm: 420 },
      { name: 'Fishermen', faction: 'human', team: 0, controller: 'idle' },
      nobody('Nobody'),
      { name: 'Lord Regent', faction: 'human', team: 4, controller: 'idle' },
    ],
  });
}

export const humanMissions = { h1, h2, h3, h4, h5 };
