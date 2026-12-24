// The maps of the second campaign, "The Drowned Clans". The words are in story.js.

import { NEUTRAL, BUILDINGS } from '../config.js';
import { Sketch, T } from '../maps/sketch.js';
import { talk } from './story.js';

const YOU = 0;
const GREY = 4; // the Lord Regent's army, in iron

/** A drawing board with coasts, woods and roads. */
class Land extends Sketch {
  constructor(size, seed) {
    super(size, T.WATER, seed);
    this.region('everywhere', 0, 0, size, size);
  }

  /** Land where these circles [x, y, r] lie, with a few bays and spits around the edge. */
  coast(circles) {
    for (const [x, y, r] of circles) {
      this.blob(x, y, r, T.GRASS);
      for (let i = 0; i < r / 2; i++) {
        const a = this.rng() * Math.PI * 2;
        this.blob(x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85, r * (0.2 + this.rng() * 0.25), T.GRASS);
      }
    }
  }

  // Rounds off single-tile spikes and channels nobody could sail through.
  smooth() {
    const { size } = this;
    for (let pass = 0; pass < 3; pass++) {
      const old = this.tiles.slice();
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          let sea = 0;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) if (old[Math.min(size - 1, Math.max(0, y + dy)) * size + Math.min(size - 1, Math.max(0, x + dx))] === T.WATER) sea++;
          }
          const wet = old[y * size + x] === T.WATER;
          if (wet ? sea < 4 : sea > 5) this.set(x, y, wet ? T.GRASS : T.WATER);
        }
      }
    }
  }

  /** Paints blobs [x, y, r] of woods or rock, on dry land only. */
  grow(type, blobs) {
    for (const [x, y, r] of blobs) this.blob(x, y, r, type, T.GRASS);
  }

  /** Clears a round spot of land, leaving the sea alone. */
  clear(cx, cy, r, type = T.GRASS) {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r && x >= 0 && y >= 0 && x < this.size && y < this.size && this.get(x, y) !== T.WATER) this.set(x, y, type);
      }
    }
  }

  /** A trodden road through [x, y] points, wide enough for an army. */
  road(points, width = 1.6) {
    const steps = [];
    for (let i = 1; i < points.length; i++) {
      const [ax, ay] = points[i - 1];
      const [bx, by] = points[i];
      const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 1.5);
      for (let k = 0; k <= n; k++) steps.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
    }
    for (const [x, y] of steps) this.clear(x, y, width);
    for (const [x, y] of steps) if (this.rng() < 0.85) this.clear(x + (this.rng() - 0.5) * 0.9, y + (this.rng() - 0.5) * 0.9, 0.8, T.DIRT);
  }

  /** A ring of rock around (cx, cy), open where `gates` [degrees, half the width in tiles] say. East is 0, south is 90. */
  ring(cx, cy, r, gates, thick = 1.2) {
    const n = Math.ceil(r * 10);
    for (let i = 0; i < n; i++) {
      const deg = (i / n) * 360;
      const off = (g) => (Math.abs(((deg - g + 540) % 360) - 180) * Math.PI * r) / 180;
      if (gates.some(([g, half]) => off(g) <= half + thick)) continue;
      const a = (deg * Math.PI) / 180;
      this.clear(cx + Math.cos(a) * r, cy + Math.sin(a) * r, thick, T.ROCK);
    }
  }

  /** Puts a building down on bare earth, with room to walk around it. */
  build(type, owner, x, y, extra = {}) {
    const { size, site } = BUILDINGS[type];
    if (!site && type !== 'oilpatch') {
      for (let ty = y - 1; ty <= y + size; ty++) {
        for (let tx = x - 1; tx <= x + size; tx++) {
          const inside = tx >= x && ty >= y && tx < x + size && ty < y + size;
          if (inside) this.set(tx, ty, T.DIRT);
          else if (this.get(tx, ty) === T.TREE || this.get(tx, ty) === T.ROCK) this.set(tx, ty, T.GRASS);
        }
      }
    }
    this.put(type, owner, x, y, extra);
  }

  /** Units at a list of [x, y] tiles. */
  units(type, owner, spots, extra = {}) {
    for (const [x, y] of spots) this.put(type, owner, x, y, extra);
  }

  /** The smallest region that holds all dry land between two columns. */
  strip(name, x0, x1) {
    let top = this.size;
    let bottom = 0;
    for (let y = 0; y < this.size; y++) {
      for (let x = x0; x < x1; x++) {
        if (this.get(x, y) === T.WATER) continue;
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
    this.region(name, x0, Math.min(top, bottom), x1 - x0, Math.max(1, bottom - top + 1));
  }
}

// ---- short forms for the triggers ---------------------------------------------

const at = (seconds) => ['time', { seconds }];
const here = (owner, unit, region, count = 1, op = '>=') => ['unitsIn', { owner, unit, region, op, count }];
const owns = (owner, what, op, count) => ['owns', { owner, what, op, count }];
const flag = (name, count = 1, op = '=') => ['counter', { name, op, count }];
const set = (name, count = 1) => ['set', { name, count }];
const add = (name, count = 1) => ['add', { name, count }];
const goal = (text) => ['objective', { to: YOU, text }];
const say = (text) => ['say', { to: YOU, text }];
const look = (region) => ['look', { to: YOU, region }];
const show = (region) => ['show', { to: YOU, region }];
const spawn = (owner, unit, count, region, extra = {}) => ['spawn', { owner, unit, count, region, ...extra }];
const send = (owner, region, goto, attack = true, unit = 'any') => ['order', { owner, unit, region, goto, attack }];
const win = ['win', { owner: YOU }];
const lose = ['lose', { owner: YOU }];

const nobody = (team) => ({ name: 'Nobody', faction: 'human', team, controller: 'idle' });
const grey = (extra = {}) => ({ name: 'Grey army', faction: 'human', team: GREY, controller: 'idle', ...extra });
const clans = (extra = {}) => ({ name: 'Drowned Clans', faction: 'orc', team: YOU, controller: 'human', ...extra });

/** The mission is lost when one of your heroes falls. */
function heroes(s, names) {
  for (const [unit, name] of Object.entries(names)) {
    s.trigger(`${name} falls`, [], [at(1), owns(YOU, unit, '=', 0)], [goal(`${name} has fallen.`), lose]);
  }
}

// ---- 1. The Morning the Sea Stood Up ------------------------------------------
// A long island that goes under from west to east, one strip after another.

function o1() {
  const s = new Land(96, 11);
  const FOLK = 1;
  s.coast([
    [11, 53, 8.5], [18, 45, 6], [24, 37, 5.5], [31, 27, 8], [38, 34, 5], [42, 41, 2.6], [44, 46, 2.4], [46, 51, 2.8],
    [50, 60, 7], [52, 68, 5.5], [60, 65, 5], [65, 58, 5], [70, 51, 7], [72, 43, 4], [73, 36, 4.5], [75, 27, 7.5], [81, 33, 4.5], [84, 41, 5], [87, 49, 6],
  ]);
  // Crumbs of land that were bigger yesterday.
  s.coast([[30, 60, 2.6], [36, 66, 1.8], [56, 40, 2.8], [16, 24, 2.4], [60, 22, 2.2], [89, 70, 2.6], [80, 74, 2]]);
  s.smooth();
  s.scatter(0.04, T.DIRT, T.GRASS);
  s.grow(T.TREE, [
    [6, 48, 2], [15, 58, 1.8], [22, 48, 2], [14, 43, 1.8], [19, 36, 2], [28, 41, 1.7], [26, 22, 2.2], [36, 24, 2.4], [34, 20, 1.5], [41, 32, 1.8],
    [45, 63, 2], [56, 56, 2], [48, 72, 2], [58, 70, 2.4], [63, 62, 2.2], [57, 62, 1.6], [66, 48, 2], [75, 55, 2], [76, 48, 1.6], [70, 38, 1.4],
    [70, 24, 2.2], [80, 22, 2], [76, 21, 1.5], [84, 30, 2], [80, 38, 1.4], [88, 38, 1.6], [92, 46, 1.6], [83, 52, 1.6], [56, 40, 1.6], [30, 60, 1.4],
  ]);
  s.grow(T.ROCK, [[27, 33, 1.2], [21, 41, 1], [40, 37, 0.9], [61, 60, 1.2], [68, 56, 0.9], [74, 40, 1.1], [70, 34, 0.9], [82, 29, 1], [78, 35, 0.9], [89, 70, 1.2]]);
  s.road([[8, 55], [13, 51], [18, 45], [23, 38], [28, 30], [32, 27], [37, 33], [42, 41], [44, 46], [46, 52], [49, 59], [53, 66], [59, 66], [65, 59], [70, 51], [72, 43], [73, 36], [75, 29], [81, 33], [84, 41], [87, 49]]);
  s.clear(87, 49, 4, T.DIRT);

  // Split Oak village.
  for (const [x, y] of [[4, 53], [6, 58], [9, 47], [14, 54]]) s.build('farm', FOLK, x, y);
  s.put('champion', YOU, 11, 52);
  s.units('footman', YOU, [[13, 50], [14, 51], [12, 49], [13, 53]]);
  s.units('peasant', YOU, [[10, 54], [9, 52]]);

  // The hamlets on the way. Their people come along when somebody fetches them.
  const hamlets = [
    { name: 'Hogwallow', x: 27, y: 22, w: 10, h: 10, pens: [[29, 23], [33, 24], [27, 27]], peasant: [[31, 26], [32, 25], [30, 27]], footman: [[33, 28], [31, 29]] },
    { name: 'Low Mill', x: 45, y: 56, w: 11, h: 11, pens: [[46, 58], [47, 63], [52, 59]], peasant: [[49, 61], [50, 62], [48, 61]], footman: [[51, 62]], archer: [[49, 64], [51, 64]] },
    { name: 'Stony Nook', x: 66, y: 46, w: 10, h: 10, pens: [[66, 50], [71, 54], [73, 49]], peasant: [[69, 49], [70, 48], [68, 52]], footman: [[71, 51]], archer: [[69, 53]] },
    { name: 'Oak End', x: 70, y: 21, w: 11, h: 10, pens: [[72, 23], [77, 24], [71, 28]], peasant: [[75, 25], [76, 27], [74, 26]], knight: [[75, 23], [78, 27]] },
  ];
  for (const h of hamlets) {
    for (const [x, y] of h.pens) s.build('farm', FOLK, x, y);
    for (const type of ['peasant', 'footman', 'archer', 'knight']) s.units(type, FOLK, h[type] || []);
    s.region(h.name, h.x, h.y, h.w, h.h);
  }

  // Grey soldiers along the road.
  s.units('footman', GREY, [[23, 39], [24, 38]]);
  s.units('footman', GREY, [[45, 49], [44, 48], [46, 52], [47, 53]]);
  s.units('archer', GREY, [[46, 50], [48, 54]]);
  s.units('footman', GREY, [[70, 44], [73, 44]]);
  s.units('archer', GREY, [[71, 41], [73, 41]]);
  s.units('footman', GREY, [[82, 37], [84, 37], [85, 39]]);
  s.units('archer', GREY, [[83, 40], [85, 41]]);
  s.region('causeway', 36, 32, 9, 12);
  s.region('causeway end', 43, 46, 6, 8);
  s.region('thicket', 57, 60, 8, 9);
  s.region('ambush', 63, 63, 2, 2);
  s.region('ambush behind', 55, 69, 2, 2);
  s.region('beach', 82, 44, 14, 14);
  s.units('transport', FOLK, [[93, 51], [88, 56], [92, 54]]);

  // The sea comes in from the west.
  const FIRST = 14;
  const PACE = 20; // seconds between two waves: whoever dawdles gets wet feet
  const STRIPS = [];
  for (let x = 0; x < 80; x += 5) STRIPS.push(x);
  STRIPS.forEach((x, i) => s.strip(`strip ${i}`, x, x + 5));
  const LAST = STRIPS.length;
    s.trigger('Begin', [], [at(1)], [
    talk('o1_1'),
    goal('Lead everyone east, along the road.\nPeons with you: {peons} (you need 6)'),
    ['countdown', { seconds: FIRST, text: 'until the next wave' }],
    show('beach'),
  ]);
  STRIPS.forEach((x, i) => {
    s.trigger(`Wave ${i + 1}`, [], [['countdown'], flag('sea', i)], [
      ['flood', { region: `strip ${i}` }],
      add('sea'),
      ...(i + 1 < LAST ? [['countdown', { seconds: PACE, text: 'until the next wave' }]] : []),
      ...(i === 0 ? [talk('o1_2')] : []),
    ]);
  });

  // How many peons are still with us, for the objective.
  for (let n = 0; n <= 14; n++) s.trigger(`Peons: ${n}`, ['repeat'], [owns(YOU, 'peasant', '=', n)], [set('peons', n)]);

  hamlets.forEach((h, i) => {
    const gone = Math.floor(h.x / 5) + 2; // the wave that reaches its middle
    s.trigger(`${h.name} joins`, [], [here(YOU, 'any', h.name), flag(`hamlet ${i}`, 0)], [
      ['join', { owner: FOLK, unit: 'any', region: h.name, to: YOU }],
      set(`hamlet ${i}`),
      add('hamlets'),
      say(`The people of ${h.name} come with you.`),
    ]);
    s.trigger(`${h.name} drowns`, [], [flag('sea', gone, '>='), flag(`hamlet ${i}`, 0)], [set(`hamlet ${i}`), add('hamlets'), say(`${h.name} is gone.`)]);
  });

  s.trigger('Causeway', [], [here(YOU, 'any', 'causeway')], [talk('o1_3'), look('causeway end')]);
  s.trigger('Ambush', [], [here(YOU, 'any', 'thicket')], [
    spawn(GREY, 'footman', 3, 'ambush'),
    spawn(GREY, 'archer', 1, 'ambush behind'),
    send(GREY, 'ambush', 'thicket'),
    send(GREY, 'ambush behind', 'thicket'),
    say('An ambush! They were waiting in the thicket.'),
  ]);
  s.trigger('The beach', [], [here(YOU, 'any', 'beach')], [
    ['join', { owner: FOLK, unit: 'transport', region: 'beach', to: YOU }],
    set('beach'),
    talk('o1_4'),
    goal('Get Gorra and all your Peons aboard: select them and right-click a raft.\nPeons with you: {peons} (you need 6)'),
  ]);

  const enough = [owns(YOU, 'champion', '>=', 1), owns(YOU, 'peasant', '>=', 6)];
  const away = [set('won'), goal('Away, over open water.'), talk('o1_5'), win];
  // Whoever is out of sight is on a raft.
  s.trigger('All aboard', [], [flag('beach'), here(YOU, 'champion', 'everywhere', 0, '='), here(YOU, 'peasant', 'everywhere', 0, '='), ...enough], away);
  // Only the beach is left: everybody still alive is there or on the water.
  s.trigger('Last wave', [], [flag('beach'), flag('sea', LAST, '>='), ...enough], away);
  heroes(s, { champion: 'Warlord Splitoak' });
  s.trigger('Too few', [], [flag('hamlets', 4), owns(YOU, 'peasant', '<=', 5)], [goal('Fewer than six Peons are left. The clans are lost.'), lose]);

  return s.scenario({
    name: 'The Morning the Sea Stood Up',
    description: 'Lead the clans of Split Oak Island to the rafts in the east, ahead of the water.',
    elimination: false,
    players: [clans(), { name: 'Split Oak folk', faction: 'orc', team: YOU, controller: 'idle' }, nobody(2), nobody(3), grey()],
  });
}

// ---- 2. Hungry Shore ------------------------------------------------------------
// A camp on somebody else's beach. Gold and lumber for the crossing, while the
// Shore Guard's patrols get bigger and bigger.

function o2() {
  const s = new Land(80, 22);
  const BLUE = 1;
  s.coast([
    [34, 20, 10], [31, 33, 9], [30, 46, 11], [36, 60, 10], [48, 68, 9], [46, 32, 13], [48, 48, 13], [62, 24, 13], [64, 42, 14], [64, 60, 13],
    [76, 16, 8], [78, 32, 9], [78, 52, 9], [76, 70, 8], [50, 12, 7],
  ]);
  s.coast([[9, 24, 2.6], [13, 63, 3], [7, 44, 1.8], [20, 74, 2.2], [14, 11, 2]]);
  s.smooth();
  // A pond in the middle and the inlet the ferry comes up.
  s.blob(47, 41, 3.2, T.WATER);
  s.blob(50, 43, 2.2, T.WATER);
  s.scatter(0.035, T.DIRT, T.GRASS);
  s.grow(T.TREE, [
    [24, 53, 2.4], [27, 56, 3], [32, 55, 2.4], [22, 39, 2], [36, 38, 2.8], [39, 41, 2.2], [33, 34, 2.2], [40, 52, 2.6], [38, 56, 1.8], [27, 35, 1.8],
    [29, 26, 2.4], [37, 26, 3], [42, 22, 2.4], [30, 16, 1.8], [44, 14, 2], [50, 26, 2.6], [55, 34, 2.6], [52, 17, 2], [60, 48, 2.6], [56, 52, 2.8], [53, 58, 2.2],
    [44, 60, 2.2], [40, 66, 2], [50, 73, 2], [62, 66, 2.8], [72, 62, 3], [74, 46, 2.6], [68, 50, 2], [70, 12, 2.4], [62, 14, 2.6], [76, 38, 2.4], [58, 70, 2.2], [13, 63, 1.5],
  ]);
  s.grow(T.ROCK, [[43, 36, 1.4], [35, 30, 1.2], [52, 52, 1.2], [57, 40, 1.3], [46, 24, 1], [60, 55, 1.4], [40, 18, 1.1], [66, 56, 1], [56, 22, 1.2], [9, 24, 1.2], [45, 56, 1]]);
  s.road([[79, 30], [72, 31], [64, 33], [59, 37], [54, 39], [49, 37], [43, 39], [40, 45], [34, 46], [29, 45]], 1.8);
  s.road([[59, 37], [57, 45], [54, 48], [51, 54], [48, 62], [41, 62], [35, 63], [31, 60], [31, 52], [29, 46]], 1.5);
  s.road([[29, 45], [27, 40], [29, 33], [31, 27], [33, 20], [30, 13]], 1.5);

  // The camp, with the rafts pulled up on the sand.
  s.clear(27, 45, 6);
  s.build('townhall', YOU, 25, 42);
  s.build('farm', YOU, 22, 48);
  s.build('farm', YOU, 26, 49);
  s.build('goldmine', NEUTRAL, 34, 49, { gold: 1600 }); // enough to start on, not enough to leave
  s.put('champion', YOU, 30, 43);
  s.units('footman', YOU, [[31, 42], [31, 44], [30, 41]]);
  s.units('archer', YOU, [[30, 45], [29, 41]]);
  s.units('peasant', YOU, [[24, 47], [25, 47], [26, 47], [27, 47]]);
  s.units('transport', YOU, [[17, 41], [16, 46], [17, 49]], { peaceful: true });

  // The Shore Guard's post on the east road, and the hill Marshal Thorne shouts from.
  s.grow(T.ROCK, [[61, 25, 1.6], [64, 26, 1.8], [67, 27, 1.7], [59, 23, 1.6], [70, 27, 1.4]]);
  s.clear(64, 21, 3.4);
  s.clear(71, 21, 4);
  s.road([[72, 31], [74, 26], [71, 21], [65, 21]], 1.4);
  s.build('barracks', BLUE, 69, 18);
  s.build('tower', BLUE, 70, 28);
  s.build('tower', BLUE, 74, 28);
  s.build('farm', BLUE, 74, 21);
  s.build('farm', BLUE, 74, 17);
  s.put('champion', BLUE, 64, 22, { invincible: true, peaceful: true });
  s.units('footman', BLUE, [[72, 29], [73, 30], [69, 23], [73, 24]]);
  s.units('archer', BLUE, [[62, 21], [66, 22], [72, 27]]);
  // A fishing hamlet that is missing some soup.
  for (const [x, y] of [[45, 63], [50, 64], [44, 67]]) s.build('farm', BLUE, x, y);
  s.units('peasant', BLUE, [[47, 65], [49, 66]]);
  s.units('footman', BLUE, [[50, 61], [47, 61]]);
  // The good mines are further inland, and one of them is watched.
  s.build('goldmine', NEUTRAL, 45, 50, { gold: 5000 });
  s.units('footman', BLUE, [[48, 52], [49, 50], [47, 49]]);
  s.build('goldmine', NEUTRAL, 63, 60, { gold: 6000 });
  // What the last storm left behind.
  s.region('inland mine', 41, 46, 11, 11);
  s.region('wreck', 27, 9, 8, 7);
  s.region('camp', 26, 44, 5, 5);
  s.region('lookout', 62, 20, 5, 5);
  s.region('post', 68, 21, 5, 4);
  s.region('east road', 73, 30, 5, 3);
  s.region('north beach', 21, 23, 6, 6);
  s.region('ferry route', 3, 14, 3, 3);
  s.region('ferry landing', 19, 25, 4, 5);

  s.trigger('Begin', [], [at(1)], [talk('o2_1'), goal('Collect 2000 gold and 1000 lumber, and have both at the same time.\nGorra must survive.')]);
  s.trigger('Soup', [], [at(45)], [talk('o2_2')]);
  s.trigger('The Marshal', [], [at(75)], [show('lookout'), look('lookout'), talk('o2_3'), talk('o2_4')]);
  s.trigger('Look home', [], [at(84)], [look('camp')]);
  s.trigger('The Marshal leaves', [], [at(100)], [send(BLUE, 'lookout', 'post', false, 'champion')]);
  s.trigger('Wreck', [], [here(YOU, 'any', 'wreck')], [['give', { to: YOU, gold: 100, wood: 200, oil: 0 }], say('A wreck on the sand, and good timber in it: 100 gold and 200 lumber.')]);

  s.trigger('Inland mine', [], [at(270)], [show('inland mine'), say('There is not much gold left by the camp. There is more inland, to the east.')]);

  // Patrols, for as long as the guard post stands.
  const post = owns(BLUE, 'barracks', '>=', 1);
  const patrol = (units) => [...Object.entries(units).map(([unit, n]) => spawn(BLUE, unit, n, 'east road')), send(BLUE, 'east road', 'camp')];
  const PATROLS = [
    [160, { footman: 2 }],
    [250, { footman: 3 }],
    [340, { footman: 3, archer: 1 }],
    [430, { footman: 4, archer: 2 }],
    [560, { footman: 4, archer: 2, knight: 1 }],
    [650, { footman: 5, archer: 3, knight: 1 }],
    [740, { footman: 6, archer: 3, knight: 2 }],
  ];
  PATROLS.forEach(([seconds, units], i) => s.trigger(`Patrol ${i + 1}`, [], [at(seconds), post], [...patrol(units), ...(i < 2 ? [say('A Shore Guard patrol is on the east road.')] : [])]));
  s.trigger('More patrols', ['repeat'], [at(820), ['every', { seconds: 100 }], post], patrol({ footman: 6, archer: 3, knight: 2 }));
  // One landing from the sea. The ferry sets its soldiers down when it reaches the shore.
  s.trigger('Ferry', [], [at(480)], [spawn(BLUE, 'transport', 1, 'ferry route'), send(BLUE, 'ferry route', 'ferry landing', false), say('A blue ferry is coming in from the north-west!')]);
  s.trigger('Landing', [], [here(BLUE, 'transport', 'ferry landing')], [
    spawn(BLUE, 'footman', 4, 'north beach'),
    spawn(BLUE, 'archer', 2, 'north beach'),
    send(BLUE, 'north beach', 'camp'),
    send(BLUE, 'ferry landing', 'ferry route', false, 'transport'),
  ]);


  s.trigger('Enough', [], [['resource', { owner: YOU, what: 'gold', op: '>=', count: 2000 }], ['resource', { owner: YOU, what: 'wood', op: '>=', count: 1000 }], owns(YOU, 'champion', '>=', 1)], [
    goal('Enough for the crossing. North!'),
    talk('o2_5'),
    win,
  ]);
  heroes(s, { champion: 'Warlord Splitoak' });
  s.trigger('Camp lost', [], [at(1), owns(YOU, 'townhall', '=', 0), owns(YOU, 'peasant', '=', 0)], [goal('The camp is gone, and nobody is left to build another.'), lose]);

  return s.scenario({
    name: 'Hungry Shore',
    description: 'Collect gold and lumber for the crossing while the Shore Guard tries to get its beach back.',
    elimination: false,
    players: [clans({ gold: 350, wood: 200, locked: ['shipyard', 'foundry', 'roost', 'sanctum', 'knight', 'catapult', 'flyer'] }), { name: 'Shore Guard', faction: 'human', team: BLUE, controller: 'idle' }],
  });
}

// ---- 3. The Storm-Caller -----------------------------------------------------------
// Tar, a Keel Yard and longships, to fetch Old Mog from the grey army's prison island.

function o3() {
  const s = new Land(96, 34);
  const CLANSMEN = 2; // Old Mog, and some castaways
  // Home, the prison, and the crumbs between.
  s.coast([[21, 71, 12], [13, 62, 7], [31, 77, 8], [28, 62, 7], [19, 83, 7]]);
  s.coast([[70, 23, 13], [81, 28, 8.5], [59, 27, 7], [74, 11, 6.5], [85, 17, 6]]);
  s.coast([[48, 47, 5.5], [17, 28, 6], [66, 76, 7], [84, 58, 4], [38, 10, 3.5]]);
  s.smooth();
  s.scatter(0.035, T.DIRT, T.GRASS);
  s.grow(T.TREE, [
    [9, 60, 2.2], [12, 66, 2.4], [10, 72, 2.2], [14, 79, 2.6], [21, 84, 2.6], [27, 80, 2.2], [18, 60, 2], [24, 58, 1.8], [30, 82, 2], [36, 76, 1.8], [16, 86, 1.6],
    [56, 22, 1.6], [58, 32, 1.8], [66, 34, 1.8], [84, 32, 2], [88, 22, 1.5], [78, 8, 1.8], [70, 8, 1.6], [86, 12, 1.4], [80, 35, 1.6],
    [51, 50, 1.6], [45, 44, 1.4], [14, 25, 2], [20, 32, 1.8], [62, 78, 2], [70, 80, 1.8], [68, 71, 1.6], [84, 58, 1.7], [38, 10, 1.6],
  ]);
  s.grow(T.ROCK, [[32, 66, 1], [25, 76, 0.9], [8, 67, 0.9], [15, 31, 1], [70, 74, 1], [44, 49, 0.9], [62, 22, 0.9], [38, 12, 0.8]]);

  // The clans' camp.
  s.clear(21, 70, 7);
  s.road([[21, 73], [27, 70], [32, 66], [35, 62]], 1.8);
  s.build('townhall', YOU, 18, 68);
  s.build('farm', YOU, 14, 73);
  s.build('farm', YOU, 17, 75);
  s.build('barracks', YOU, 22, 63);
  s.build('goldmine', NEUTRAL, 26, 73, { gold: 9000 });
  s.put('champion', YOU, 23, 68);
  s.units('footman', YOU, [[24, 67], [25, 68], [24, 69]]);
  s.units('archer', YOU, [[23, 70], [25, 70]]);
  s.units('peasant', YOU, [[18, 73], [19, 73], [20, 73], [21, 73], [22, 73], [23, 73]]);
  for (const [x, y] of [[42, 62], [31, 51], [58, 62], [44, 27]]) s.put('oilpatch', NEUTRAL, x, y);

  // Between the islands: gold under guard, castaways, and a shed full of tar.
  s.build('goldmine', NEUTRAL, 47, 46, { gold: 5000 });
  s.units('footman', GREY, [[46, 50], [50, 45]]);
  s.units('archer', CLANSMEN, [[16, 28], [18, 27]], { peaceful: true });
  s.units('knight', CLANSMEN, [[17, 30], [19, 29]], { peaceful: true });
  s.build('farm', GREY, 65, 76);
  s.units('archer', GREY, [[64, 74], [67, 77]]);
  s.region('castaways', 11, 22, 13, 13);
  s.region('tar shed', 62, 73, 9, 8);

  // The prison: a wall of rock with a guarded gate in the west and a careless one in the east.
  const [cx, cy] = [72, 21];
  s.clear(cx, cy, 8);
  s.ring(cx, cy, 8.5, [[180, 1.6], [0, 1.6]]);
  s.road([[56, 27], [60, 25], [64, 21], [72, 21], [80, 21], [85, 24], [88, 27]], 1.6);
  s.ring(72, 16, 2.6, [[90, 0.6]], 0.6);
  s.clear(72, 16, 1.6, T.DIRT);
  s.put('captain', CLANSMEN, 72, 16, { invincible: true, peaceful: true });
  s.build('barracks', GREY, 75, 23);
  s.build('farm', GREY, 68, 24);
  s.build('tower', GREY, 66, 17);
  s.build('tower', GREY, 59, 28);
  s.build('tower', GREY, 57, 23);
  s.units('footman', GREY, [[56, 26], [57, 27], [58, 25], [62, 23]]);
  s.units('archer', GREY, [[60, 26], [61, 22]]);
  s.units('footman', GREY, [[70, 20], [74, 20], [71, 22]]);
  s.units('archer', GREY, [[73, 22], [69, 21]]);
  s.units('footman', GREY, [[84, 23], [85, 26]]);
  s.units('archer', GREY, [[83, 25]]);
  s.region('prison island', 50, 2, 46, 40);
  s.region('inside the reef', 53, 5, 38, 33);
  s.region('cell', 68, 14, 8, 9);
  s.region('west beach', 54, 21, 10, 10);
  s.region('camp', 14, 62, 16, 16);

  // Grey frigates go up and down in front of it.
  s.units('destroyer', GREY, [[48, 18], [50, 20], [72, 42]]);
  s.region('west channel north', 43, 13, 9, 9);
  s.region('west channel south', 45, 32, 9, 7);
  s.region('south channel west', 66, 39, 9, 8);
  s.region('south channel east', 84, 39, 9, 8);
  const beat = (a, b) => [send(GREY, a, b, true, 'destroyer'), send(GREY, b, a, true, 'destroyer')];
  s.trigger('Frigates', ['repeat'], [['every', { seconds: 45 }]], [...beat('west channel north', 'west channel south'), ...beat('south channel west', 'south channel east')]);

  s.trigger('Begin', [], [at(1)], [
    talk('o3_1'),
    show('prison island'),
    look('prison island'),
    goal('Build a Saw Pit and a Keel Yard, then a Tar Barge for the oil.'),
  ]);
  s.trigger('Look home', [], [at(9)], [look('camp')]);
  s.trigger('Yard', [], [owns(YOU, 'shipyard', '>=', 1)], [goal('Build a Tar Rig on an oil patch. Then build Longships and War Rafts, and land on the prison island in the north-east.\nBoth heroes must survive.')]);
  s.trigger('Castaways', [], [here(YOU, 'any', 'castaways')], [
    ['join', { owner: CLANSMEN, unit: 'any', region: 'castaways', to: YOU }],
    say('Castaways of the Broken Mast clan! They will fight for a place on a raft.'),
  ]);
  s.trigger('Tar shed', [], [here(YOU, 'any', 'tar shed')], [['give', { to: YOU, gold: 100, wood: 0, oil: 300 }], say('A shed full of tar barrels: 300 oil.')]);

  // The grey army comes to look, now by sea and now by ferry.
  s.region('north sea', 27, 2, 4, 4);
  s.region('harbour', 37, 58, 7, 7);
  s.region('ferry route', 60, 90, 4, 4);
  s.region('ferry landing', 39, 74, 6, 7);
  s.region('east beach', 33, 73, 6, 6);
  const ferry = (units) => (name, seconds) => {
    s.trigger(`${name} sets out`, [], [at(seconds)], [spawn(GREY, 'transport', 1, 'ferry route'), send(GREY, 'ferry route', 'ferry landing', false), set(name), say('A grey ferry is coming from the south-east!')]);
    s.trigger(`${name} lands`, [], [flag(name), here(GREY, 'transport', 'ferry landing')], [
      ...Object.entries(units).map(([unit, n]) => spawn(GREY, unit, n, 'east beach')),
      send(GREY, 'east beach', 'camp'),
      send(GREY, 'ferry landing', 'ferry route', false, 'transport'),
    ]);
  };
  const raid = (seconds, n) => s.trigger(`Raid at ${seconds}`, [], [at(seconds)], [spawn(GREY, 'destroyer', n, 'north sea'), send(GREY, 'north sea', 'harbour')]);
  ferry({ footman: 3, archer: 1 })('First ferry', 270);
  raid(420, 1);
  ferry({ footman: 4, archer: 2 })('Second ferry', 570);
  raid(720, 2);
  ferry({ footman: 5, archer: 2, knight: 1 })('Third ferry', 870);
  raid(1050, 2);
  ferry({ footman: 5, archer: 3, knight: 2 })('Fourth ferry', 1200);

  s.trigger('Ashore', [], [here(YOU, 'any', 'inside the reef'), flag('mog', 0)], [goal('Free Old Mog. His cell is in the middle of the walls: beat the guards in front of it.\nBoth heroes must survive.')]);
  // Nobody opens a cell with a guard still standing in front of it.
  const guards = ['footman', 'archer', 'knight'].map((u) => here(GREY, u, 'cell', 0, '='));
  s.trigger('Mog is free', [], [here(YOU, 'any', 'cell'), ...guards], [
    ['join', { owner: CLANSMEN, unit: 'captain', region: 'cell', to: YOU }],
    set('mog'),
    talk('o3_2'),
    talk('o3_3'),
    talk('o3_4'),
    goal('Bring Old Mog back to camp, or leave no grey soldier standing on the prison island.\nBoth heroes must survive.'),
    ['heal', { owner: YOU, unit: 'any', region: 'cell' }],
    say('Mog hands round something from a bottle, and every wound closes. The guards on the west beach have heard him.'),
    send(GREY, 'west beach', 'cell'),
  ]);
  const heroesAlive = [owns(YOU, 'champion', '>=', 1), owns(YOU, 'captain', '>=', 1)];
  const done = [goal('Old Mog is free.'), talk('o3_5'), win];
  s.trigger('Mog comes home', [], [flag('mog'), ...heroesAlive, here(YOU, 'captain', 'camp')], done);
  s.trigger('Prison emptied', [], [flag('mog'), ...heroesAlive, ...['footman', 'archer', 'knight'].map((u) => here(GREY, u, 'prison island', 0, '='))], done);
  heroes(s, { champion: 'Warlord Splitoak' });
  s.trigger('Old Mog falls', [], [flag('mog'), owns(YOU, 'captain', '=', 0)], [goal('Old Mog has fallen, and nobody else knows what he knew.'), lose]);
  s.trigger('Camp lost', [], [at(1), owns(YOU, 'townhall', '=', 0), owns(YOU, 'peasant', '=', 0)], [goal('The camp is gone, and nobody is left to build another.'), lose]);

  return s.scenario({
    name: 'The Storm-Caller',
    season: 'winter',
    description: 'Build a fleet, land on the prison island and free Old Mog.',
    elimination: false,
    players: [
      clans({ gold: 900, wood: 600, locked: ['battleship', 'foundry', 'roost', 'sanctum', 'catapult', 'flyer'] }),
      nobody(1),
      { name: 'Clansmen', faction: 'orc', team: YOU, controller: 'idle' },
      nobody(3),
      grey(),
    ],
  });
}

// ---- 4. The Marshal's Wall ---------------------------------------------------------
// Along the shore, through the wall, and then shoulder to shoulder with the people behind it.

function o4() {
  const s = new Land(96, 45);
  const BLUE = 1;
  const spine = [[2, 46, 12], [12, 45, 14], [23, 47, 14], [33, 45, 13], [42, 46, 12], [50, 46, 12], [58, 45, 13], [68, 46, 14], [78, 45, 12], [87, 47, 11], [95, 46, 11]];
  s.coast(spine);
  s.coast([[22, 60, 5], [38, 33, 4], [71, 32, 5], [63, 60, 4]]);
  s.coast([[14, 78, 3], [44, 73, 2.2], [80, 74, 4], [28, 18, 3], [60, 20, 2.4], [86, 24, 3]]);
  s.smooth();
  s.scatter(0.035, T.DIRT, T.GRASS);
  s.grow(T.TREE, [
    [5, 36, 2.6], [10, 33, 2.6], [4, 55, 2.4], [9, 58, 2.4], [16, 57, 2], [18, 34, 2.4], [25, 37, 2.2], [24, 60, 2], [30, 57, 2.2], [36, 53, 2.6], [33, 35, 2.2], [38, 38, 2], [28, 48, 1.8],
    [40, 57, 2], [43, 36, 1.8], [56, 36, 2.2], [57, 56, 2.4], [66, 57, 2.4], [72, 54, 2.2], [73, 34, 2.4], [80, 38, 2.4], [82, 54, 2.6], [89, 38, 2.2], [92, 55, 2], [68, 35, 1.8], [80, 74, 2], [14, 78, 1.6],
  ]);
  s.grow(T.ROCK, [[14, 38, 1], [27, 41, 1.3], [31, 50, 1.2], [36, 42, 1], [22, 55, 1], [75, 41, 1.2], [78, 50, 1.3], [86, 42, 1.1], [62, 34, 1.1], [28, 18, 1.4], [86, 24, 1.3], [60, 20, 1]]);
  s.road([[8, 47], [18, 47], [26, 45], [33, 46], [40, 45], [49, 45], [58, 45], [68, 47], [78, 45], [88, 47], [95, 47]], 1.9);

  // The wall, from sea to sea, with a gatehouse in the road and an old postern in the north.
  for (let y = 0; y < 96; y++) {
    const x = 48 + (Math.abs(y - 45) > 4 ? Math.round(Math.sin(y / 4) * 1.2) : 0);
    s.rect(x, y, 3, 1, T.GRASS);
    if (s.get(x - 1, y) === T.WATER && s.get(x + 3, y) === T.WATER) s.rect(x, y, 3, 1, T.WATER);
    else s.rect(x, y, 3, 1, T.ROCK);
  }
  s.build('barracks', BLUE, 48, 44);
  for (const y of [43, 47]) s.rect(48, y, 3, 1, T.ROCK);

  // The clans' camp.
  s.clear(12, 46, 7);
  s.build('townhall', YOU, 9, 44);
  s.build('barracks', YOU, 15, 50);
  s.build('lumbermill', YOU, 6, 38);
  s.build('blacksmith', YOU, 17, 42);
  for (const [x, y] of [[6, 50], [9, 51], [3, 45], [3, 48]]) s.build('farm', YOU, x, y);
  s.build('goldmine', NEUTRAL, 11, 37, { gold: 9000 });
  s.build('goldmine', NEUTRAL, 31, 53, { gold: 6000 });
  s.put('champion', YOU, 18, 47);
  s.put('captain', YOU, 17, 48);
  s.units('footman', YOU, [[20, 46], [20, 47], [20, 48], [21, 47]]);
  s.units('archer', YOU, [[19, 45], [19, 49]]);
  s.units('knight', YOU, [[22, 46]]);
  s.units('peasant', YOU, [[10, 43], [11, 43], [12, 43], [13, 43], [14, 45], [14, 46], [14, 47]]);

  // The Shore Guard: a watch post on the road, the wall, and the yard behind it.
  s.build('tower', BLUE, 33, 41);
  s.units('footman', BLUE, [[34, 44], [35, 47], [33, 48]]);
  s.units('archer', BLUE, [[36, 45]]);
  for (const [x, y] of [[45, 41], [45, 49], [52, 41], [52, 48]]) s.build('tower', BLUE, x, y);
  s.units('footman', BLUE, [[46, 45], [46, 46], [54, 45], [57, 43], [57, 48], [61, 47]]);
  s.units('archer', BLUE, [[52, 44], [52, 46], [58, 42], [62, 43]]);
  s.units('knight', BLUE, [[60, 42], [60, 49]]);
  s.put('champion', BLUE, 63, 46);
  s.build('townhall', BLUE, 65, 40);
  s.build('blacksmith', BLUE, 71, 41);
  s.build('lumbermill', BLUE, 60, 52);
  for (const [x, y] of [[66, 50], [69, 51], [63, 37], [76, 48]]) s.build('farm', BLUE, x, y);
  s.units('peasant', BLUE, [[64, 49], [70, 48], [69, 45]], { peaceful: true });

  s.region('camp', 14, 44, 7, 7);
  s.region('before the wall', 37, 32, 11, 28);
  s.region('gate', 40, 43, 5, 5);
  s.region('yard', 55, 42, 8, 8);
  s.region('keep yard', 64, 44, 6, 6);
  s.region('road end', 86, 42, 10, 10);
  s.region('east road', 80, 43, 7, 6);

  s.trigger('Begin', [], [at(1)], [talk('o4_1'), goal('Build a Smelter and Rock Lobbers, and break the gatehouse in the wall.\nBoth heroes must survive.')]);
  s.trigger('At the wall', [], [here(YOU, 'any', 'before the wall')], [show('yard'), look('yard'), talk('o4_2')]);
  // The gatehouse sends patrols for as long as it stands.
  const gate = owns(BLUE, 'barracks', '>=', 1);
  const quiet = flag('truce', 0);
  const sortie = (units) => [...Object.entries(units).map(([unit, n]) => spawn(BLUE, unit, n, 'gate')), send(BLUE, 'gate', 'camp')];
  [
    [150, { footman: 2, archer: 1 }],
    [260, { footman: 3, archer: 1 }],
    [370, { footman: 4, archer: 2 }],
    [490, { footman: 4, archer: 2, knight: 1 }],
    [610, { footman: 5, archer: 3, knight: 1 }],
  ].forEach(([seconds, units], i) => s.trigger(`Sortie ${i + 1}`, [], [at(seconds), gate, quiet], sortie(units)));
  s.trigger('More sorties', ['repeat'], [at(730), ['every', { seconds: 130 }], gate, quiet], sortie({ footman: 5, archer: 3, knight: 2 }));

  s.trigger('The wall breaks', [], [at(1), owns(BLUE, 'barracks', '=', 0), quiet], [talk('o4_3'), goal('Beat Marshal Thorne in a fair fight. Do not worry: nobody is going to kill her.\nBoth heroes must survive.')]);

  // The truce. If a stray rock knocks her out in one blow, she is carried to the keep and wakes up there.
  s.trigger('Knocked out', [], [at(1), owns(BLUE, 'champion', '=', 0), quiet], [spawn(BLUE, 'champion', 1, 'keep yard', { peaceful: true }), set('down'), say('They carry the Marshal to her keep. She is alive, and furious.')]);
  const truce = [
    set('truce'),
    ['ally', { owner: BLUE, to: YOU }],
    ['heal', { owner: BLUE, unit: 'champion', region: 'everywhere' }],
    talk('o4_4'),
    talk('o4_5'),
    goal('The Marshal has stopped fighting. Listen.'),
    ['countdown', { seconds: 14, text: 'a moment of quiet' }],
  ];
  s.trigger('Truce', [], [quiet, ['hurt', { owner: BLUE, unit: 'champion', percent: 50 }]], truce);
  s.trigger('Truce in the keep', [], [quiet, flag('down')], truce);
  s.trigger('Grey banners', [], [flag('truce'), ['countdown'], flag('grey', 0)], [
    set('grey'),
    show('east road'),
    look('east road'),
    talk('o4_6'),
    talk('o4_7'),
    spawn(BLUE, 'footman', 4, 'keep yard'),
    spawn(BLUE, 'archer', 3, 'keep yard'),
    ...['footman', 'archer', 'knight'].map((unit) => ['join', { owner: BLUE, unit, region: 'everywhere', to: YOU }]),
    ['give', { to: YOU, gold: 500, wood: 300, oil: 0 }],
    say('The Shore Guard shares its stores: 500 gold and 300 lumber. Its soldiers follow you now.'),
    goal('Hold the east road against the grey army, together with the Shore Guard.\nAttacks beaten off or on their way: {waves} of 4'),
    ['countdown', { seconds: 35, text: 'until the first grey attack' }],
  ]);
  const WAVES = [{ footman: 5, archer: 2 }, { footman: 6, archer: 3, knight: 1 }, { footman: 6, archer: 4, knight: 2, catapult: 1 }, { footman: 8, archer: 5, knight: 3, catapult: 2 }];
  WAVES.forEach((units, i) => {
    s.trigger(`Grey attack ${i + 1}`, [], [flag('grey', i + 1), ['countdown']], [
      set('grey', i + 2),
      set('waves', i + 1),
      ...Object.entries(units).map(([unit, n]) => spawn(GREY, unit, n, 'road end')),
      send(GREY, 'road end', 'yard'),
      ...(i + 1 < WAVES.length ? [['countdown', { seconds: 75, text: 'until the next grey attack' }]] : [goal('This is the last of them. Leave no grey soldier on the road!')]),
    ]);
  });
  s.trigger('To the last', ['repeat'], [['every', { seconds: 25 }], flag('grey', WAVES.length + 1)], [send(GREY, 'everywhere', 'yard')]);
  s.trigger('Road held', [], [flag('grey', WAVES.length + 1), owns(GREY, 'units', '=', 0), owns(YOU, 'champion', '>=', 1), owns(YOU, 'captain', '>=', 1)], [goal('The east road is quiet.'), win]);
  heroes(s, { champion: 'Warlord Splitoak', captain: 'Old Mog' });
  s.trigger('Camp lost', [], [at(1), owns(YOU, 'townhall', '=', 0), owns(YOU, 'peasant', '=', 0)], [goal('The camp is gone, and nobody is left to build another.'), lose]);

  return s.scenario({
    name: "The Marshal's Wall",
    description: 'Break through the wall on the Long Shore, and make Marshal Thorne listen.',
    elimination: false,
    players: [
      clans({ gold: 900, wood: 600, locked: ['shipyard', 'roost', 'flyer'] }),
      { name: 'Shore Guard', faction: 'human', team: BLUE, controller: 'idle' },
      nobody(2),
      nobody(3),
      grey(),
    ],
  });
}

// ---- 5. One Bell, Two Banners --------------------------------------------------------
// Orcs in the west, the Shore Guard in the east, and the Iron Isle between them.

function o5() {
  const s = new Land(96, 56);
  const BLUE = 1;
  const FLEET = 2; // Captain Halloway's ships
  s.coast([[17, 74, 12], [9, 66, 6], [26, 80, 8], [27, 69, 6], [14, 84, 6]]);
  s.coast([[79, 75, 11], [86, 66, 6], [71, 81, 7], [70, 71, 6], [84, 84, 6]]);
  s.coast([[48, 25, 17], [36, 20, 9], [61, 22, 9], [48, 38, 8], [40, 33, 7], [57, 33, 7], [48, 11, 8]]);
  s.coast([[12, 42, 5.5], [84, 42, 5.5], [48, 62, 5], [12, 14, 5], [85, 13, 4]]);
  s.smooth();
  s.scatter(0.035, T.DIRT, T.GRASS);
  s.grow(T.TREE, [
    [6, 70, 2.4], [8, 78, 2.4], [14, 85, 2.4], [22, 84, 2.4], [30, 82, 1.8], [10, 62, 2], [29, 66, 1.8], [18, 64, 1.8], [24, 88, 1.6],
    [90, 70, 2.2], [88, 78, 2.4], [82, 86, 2.4], [72, 85, 2], [68, 78, 1.8], [87, 63, 1.8], [77, 65, 1.8],
    [32, 14, 2], [30, 22, 1.8], [38, 10, 1.8], [64, 15, 2], [67, 24, 1.8], [58, 9, 2], [36, 36, 1.8], [61, 37, 1.6], [50, 6, 1.6], [42, 41, 1.4],
    [10, 40, 1.8], [86, 44, 1.8], [46, 64, 1.6], [51, 60, 1.3], [11, 12, 1.8], [86, 12, 1.6],
  ]);
  s.grow(T.ROCK, [[24, 74, 0.9], [12, 70, 0.9], [84, 72, 0.9], [74, 76, 0.9], [34, 28, 1.2], [63, 28, 1.2], [43, 8, 1], [14, 45, 1], [82, 40, 1], [48, 60, 0.9], [14, 16, 0.9]]);

  // The clans' camp.
  s.clear(17, 74, 7);
  s.road([[18, 73], [25, 72], [31, 68]], 1.7);
  s.build('townhall', YOU, 14, 72);
  s.build('barracks', YOU, 20, 77);
  s.build('lumbermill', YOU, 10, 77);
  s.build('blacksmith', YOU, 23, 66);
  for (const [x, y] of [[15, 67], [18, 67], [10, 73], [15, 80], [18, 81], [12, 68]]) s.build('farm', YOU, x, y);
  // The harbour, with the ships they came in.
  s.build('shipyard', YOU, 32, 71);
  s.units('destroyer', YOU, [[37, 66], [38, 69]]);
  s.units('transport', YOU, [[36, 68], [36, 74]]);
  s.units('tanker', YOU, [[37, 72]]);
  s.build('goldmine', NEUTRAL, 25, 74, { gold: 12000 });
  s.put('champion', YOU, 20, 73);
  s.put('captain', YOU, 20, 74);
  s.units('footman', YOU, [[21, 71], [22, 71], [22, 72], [21, 72]]);
  s.units('archer', YOU, [[19, 71], [20, 71]]);
  s.units('peasant', YOU, [[18, 76], [18, 75], [19, 76], [19, 75], [18, 74], [17, 76], [16, 76], [15, 76]]);
  for (const [x, y] of [[36, 63], [6, 53], [87, 54], [59, 64], [27, 42], [66, 45]]) s.put('oilpatch', NEUTRAL, x, y);

  // The Shore Guard's island, played by the computer.
  s.clear(79, 75, 7);
  s.build('townhall', BLUE, 78, 73);
  s.build('barracks', BLUE, 73, 78);
  s.build('lumbermill', BLUE, 84, 78);
  for (const [x, y] of [[79, 68], [82, 68], [86, 74], [76, 83]]) s.build('farm', BLUE, x, y);
  s.build('goldmine', NEUTRAL, 71, 71, { gold: 15000 });
  s.units('peasant', BLUE, [[77, 77], [78, 77], [79, 77], [80, 77], [76, 75], [76, 74]]);
  s.units('footman', BLUE, [[82, 72], [83, 73], [82, 74]]);
  s.units('archer', BLUE, [[83, 75], [82, 76]]);
  s.units('destroyer', FLEET, [[56, 70], [58, 72], [60, 70]]);
  s.units('battleship', FLEET, [[58, 74]]);

  // The Iron Isle: beaches, towers, a wall with two gates, and the bell in the middle.
  const [cx, cy] = [48, 24];
  s.clear(cx, cy, 11);
  s.ring(cx, cy, 11.5, [[90, 2], [180, 1.6]], 1.3);
  s.road([[48, 43], [48, 38], [48, 24]], 1.8);
  s.road([[27, 23], [33, 24], [48, 24]], 1.6);
  s.build('belltower', GREY, 47, 21, { invincible: true });
  // The tidiest gardens on the Shallow Sea.
  for (const [x, y] of [[45, 29], [51, 29], [45, 31], [51, 31], [45, 33], [51, 33], [43, 26], [41, 26], [39, 26], [43, 22], [41, 22], [39, 22]]) s.set(x, y, T.TREE);
  s.build('tower', GREY, 44, 36);
  s.build('tower', GREY, 51, 36);
  s.build('cannon', GREY, 52, 40);
  s.build('tower', GREY, 34, 20);
  s.build('tower', GREY, 34, 26);
  s.build('tower', GREY, 29, 25);
  s.build('barracks', GREY, 53, 25);
  s.build('blacksmith', GREY, 53, 19);
  s.build('foundry', GREY, 40, 17);
  for (const [x, y] of [[45, 15], [48, 14], [51, 15], [56, 23]]) s.build('farm', GREY, x, y);
  s.units('footman', GREY, [[46, 40], [47, 41], [49, 40], [50, 41], [46, 34], [50, 34]]);
  s.units('archer', GREY, [[45, 39], [50, 39], [47, 34], [49, 34]]);
  s.units('footman', GREY, [[32, 23], [31, 24], [32, 25], [37, 23], [37, 25]]);
  s.units('archer', GREY, [[33, 23], [38, 24]]);
  s.units('footman', GREY, [[45, 25], [50, 25], [46, 27], [50, 27]]);
  s.units('archer', GREY, [[45, 20], [51, 21]]);
  s.units('knight', GREY, [[46, 29], [49, 29], [44, 24]]);
  s.units('catapult', GREY, [[50, 23]]);
  s.region('iron isle', 26, 3, 45, 43);
  s.region('gates', 41, 33, 15, 11);
  s.region('bell', 44, 18, 9, 9);

  // Outlying rocks with something on them, for as long as they are there.
  s.build('goldmine', NEUTRAL, 11, 42, { gold: 3000 });
  s.build('goldmine', NEUTRAL, 83, 41, { gold: 3000 });
  s.build('goldmine', NEUTRAL, 12, 14, { gold: 4000 });
  s.region('middle rock', 42, 56, 13, 13);
  s.region('west rock', 5, 35, 15, 15);

  // The grey fleet.
  s.units('battleship', GREY, [[44, 50]]);
  s.units('destroyer', GREY, [[41, 49], [52, 49], [22, 28], [72, 32]]);
  s.region('south water', 38, 47, 20, 7);
  s.region('west water', 17, 25, 9, 12);
  s.region('north-west', 24, 2, 4, 4);
  s.region('harbour', 35, 64, 7, 9);
  s.region('camp', 15, 70, 8, 8);
  s.region('ferry route', 2, 26, 4, 4);
  s.region('ferry landing', 1, 58, 7, 8);
  s.region('north shore', 6, 60, 7, 6);
  s.region('fleet', 53, 67, 11, 11);

  s.trigger('Begin', [], [at(1)], [
    talk('o5_1'),
    show('iron isle'),
    look('iron isle'),
    goal('Bring Old Mog to the Tidebell, in the middle of the Iron Isle.\nBoth heroes must survive.'),
  ]);
  s.trigger('Look home', [], [at(9)], [look('camp')]);
  s.trigger('Captain Halloway', [], [at(25)], [show('fleet'), look('fleet'), talk('o5_2')]);
  s.trigger('Back to camp', [], [at(33)], [look('camp')]);
  s.trigger('First sight', [], [here(YOU, 'any', 'iron isle')], [talk('o5_3')]);

  // Wren's ships go for the grey ones, again and again.
  s.trigger('Fleet, first', [], [at(330)], [send(FLEET, 'fleet', 'south water'), say("Captain Halloway's ships are going in from the south.")]);
  [600, 870, 1140].forEach((seconds, i) =>
    s.trigger(`Fleet ${i + 2}`, [], [at(seconds)], [spawn(FLEET, 'destroyer', 3, 'fleet'), ...(i % 2 ? [spawn(FLEET, 'battleship', 1, 'fleet')] : []), send(FLEET, 'fleet', 'south water'), say('More Shore Guard ships are joining the fight.')]),
  );

  // The grey army hits back.
  const raid = (seconds, n) => s.trigger(`Raid at ${seconds}`, [], [at(seconds)], [spawn(GREY, 'destroyer', n, 'north-west'), send(GREY, 'north-west', 'harbour')]);
  const ferry = (name, seconds, units) => {
    s.trigger(`${name} sets out`, [], [at(seconds)], [spawn(GREY, 'transport', 1, 'ferry route'), send(GREY, 'ferry route', 'ferry landing', false), set(name), say('A grey ferry is coming down the west coast!')]);
    s.trigger(`${name} lands`, [], [flag(name), here(GREY, 'transport', 'ferry landing')], [
      ...Object.entries(units).map(([unit, n]) => spawn(GREY, unit, n, 'north shore')),
      send(GREY, 'north shore', 'camp'),
      send(GREY, 'ferry landing', 'ferry route', false, 'transport'),
    ]);
  };
  ferry('First ferry', 240, { footman: 4, archer: 2 });
  raid(400, 1);
  ferry('Second ferry', 560, { footman: 5, archer: 2, knight: 1 });
  raid(740, 2);
  ferry('Third ferry', 900, { footman: 5, archer: 3, knight: 2, catapult: 1 });
  raid(1080, 2);
  ferry('Fourth ferry', 1260, { footman: 6, archer: 4, knight: 3, catapult: 1 });

  // Now and then he rings it, and something small goes back in the Box.
  const ring = (seconds, region, name) => {
    s.trigger(`${name}, the bell`, [], [at(seconds)], [show(region), say(`The Tidebell is ringing. ${name} is next: get off it!`), ['countdown', { seconds: 40, text: `until the sea takes ${name}` }], set(name)]);
    s.trigger(`${name}, the wave`, [], [flag(name), ['countdown']], [['flood', { region }], say(`The sea has taken ${name}.`), set(name, 2)]);
  };
  ring(450, 'middle rock', 'Middle Rock');
  ring(960, 'west rock', 'West Rock');

  s.trigger('Not while they shoot', [], [here(YOU, 'captain', 'bell'), flag('listen', 0)], [set('listen'), goal('Beat the guards around the Tidebell, so that Old Mog can have his word with it.\nBoth heroes must survive.')]);
  s.trigger('A word with the bell', [], [here(YOU, 'captain', 'bell'), ...['footman', 'archer', 'knight', 'catapult'].map((u) => here(GREY, u, 'bell', 0, '=')), owns(YOU, 'champion', '>=', 1)], [goal('Listen.'), look('bell'), talk('o5_4'), talk('o5_5'), talk('o5_6'), win]);
  heroes(s, { champion: 'Warlord Splitoak', captain: 'Old Mog' });
  s.trigger('Camp lost', [], [at(1), owns(YOU, 'townhall', '=', 0), owns(YOU, 'peasant', '=', 0)], [goal('The camp is gone, and nobody is left to build another.'), lose]);

  return s.scenario({
    name: 'One Bell, Two Banners',
    description: 'Orcs and Shore Guard against the Iron Isle. Bring Old Mog to the Tidebell.',
    elimination: false,
    players: [
      clans({ gold: 1500, wood: 1000, oil: 200 }),
      { name: 'Shore Guard', faction: 'human', team: YOU, controller: 'ai', difficulty: 'easy', gold: 1200, wood: 800, oil: 200, calm: 780 },
      { name: "Halloway's fleet", faction: 'human', team: YOU, controller: 'idle' },
      nobody(3),
      grey(),
    ],
  });
}

export const orcMissions = { o1, o2, o3, o4, o5 };
