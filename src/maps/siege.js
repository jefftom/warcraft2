// The Siege: a walled stronghold in the middle of the map, attackers in the corners, and
// a relief army on its way. What counts is how many minutes are left when the hall falls.

import { NEUTRAL } from '../config.js';
import { Sketch, T } from './sketch.js';

const CLANS = 4;
const SIZE = 80;
const NAME = 'The Siege';
const MINUTES = 30;
const DESCRIPTION = `A warlord has walled in the middle of the valley. Break through and burn down the Stronghold before the relief army comes, in ${MINUTES} minutes. One to four players attack together.`;
const FIRST = 150; // seconds until the first raid on the camps ...
const EVERY = 75; // ... and between two of them
const RAIDS = 22;

/** Who comes out of the hills for each attacker, the `i`th time. */
const raid = (i) => ({
  footman: 1 + Math.floor(i * 0.45),
  archer: Math.floor(i * 0.35),
  knight: Math.floor(Math.max(0, i - 4) * 0.3),
  catapult: i % 5 === 0 ? 1 : 0,
});

function make() {
  const s = new Sketch(SIZE, T.GRASS, 12);
  const mid = SIZE / 2;
  for (let i = 0; i < SIZE; i++) {
    for (let d = 0; d < 3; d++) for (const [x, y] of [[i, d], [i, SIZE - 1 - d], [d, i], [SIZE - 1 - d, i]]) if (d < 2 || s.rng() < 0.6) s.set(x, y, T.TREE);
  }
  const quarter = []; // painted once and turned, so that nobody is better off
  for (let y = 0; y < mid; y++) {
    for (let x = 0; x < mid; x++) {
      if (x > 24 && y > 24) {
        if (s.rng() < 0.12) quarter.push([x, y, T.DIRT]);
      } else if (s.rng() < 0.035) quarter.push([x, y, T.DIRT]);
    }
  }
  const woods = [[31, 9, 3.2], [9, 31, 3], [30, 17, 1.6], [17, 31, 1.7], [22, 24, 1.4]];

  // Two players sit across from each other first.
  const TURNS = [0, 2, 1, 3];
  const turned = (p) => (x, y, w = 1, h = w) => {
    let at = [x, y, w, h];
    for (let k = 0; k < TURNS[p]; k++) at = [SIZE - at[1] - at[3], at[0], at[3], at[2]];
    return at;
  };
  for (let p = 0; p < 4; p++) for (const [x, y, t] of quarter) s.set(...turned(p)(x, y).slice(0, 2), t);
  for (let p = 0; p < 4; p++) {
    const spot = turned(p);
    const clear = (x, y, w, h, t = T.GRASS) => s.rect(...spot(x, y, w, h), t);
    const put = (type, x, y, extra, w = SPANS[type] || 1, owner = p) => s.put(type, type === 'goldmine' ? NEUTRAL : owner, ...spot(x, y, w).slice(0, 2), extra);
    const clan = (type, x, y, extra) => put(type, x, y, extra, undefined, CLANS);
    for (const [x, y, r] of woods) {
      const [cx, cy] = spot(x, y);
      s.blob(cx, cy, r, T.TREE, T.GRASS);
    }
    // The road the raiders take out of the hills, and on to the wall.
    clear(37, 2, 6, 24);
    clear(39, 2, 2, 25, T.DIRT);
    clear(5, 5, 18, 18);

    put('townhall', 11, 11);
    put('goldmine', 18, 7, { gold: 20000 });
    put('goldmine', 6, 18, { gold: 15000 });
    put('barracks', 17, 14);
    put('lumbermill', 6, 6);
    put('farm', 11, 7);
    put('farm', 13, 7);
    put('farm', 7, 11);
    put('farm', 7, 13);
    put('tower', 19, 19);
    for (let i = 0; i < 6; i++) put('peasant', 11 + (i % 3), 16 + (i > 2 ? 1 : 0));
    for (let i = 0; i < 5; i++) put('footman', 15 + i, 18);
    for (let i = 0; i < 3; i++) put('archer', 15 + i, 19);
    put('catapult', 13, 19);
    put('barrow', 14, 20);

    // One side of the stronghold: a closed wall, and guns behind it.
    for (let x = 27; x < 52; x++) clan('wall', x, 27);
    clan('tower', 28, 28, { grown: true });
    clan('tower', 34, 29);
    clan('tower', 44, 29);
    clan('barracks', 38, 31);
    clan('farm', 31, 32);
    for (let i = 0; i < 3; i++) clan('footman', 37 + i * 2, 29);
    for (let i = 0; i < 2; i++) clan('archer', 32 + i * 14, 29);
    s.region(`camp-${p + 1}`, ...spot(11, 11, 4));
    s.region(`hills-${p + 1}`, ...spot(37, 3, 5));
    s.region(`march-${p + 1}`, ...spot(25, 1, 30, 20));
    s.region(`yard-${p + 1}`, ...spot(37, 35, 6, 2));
  }
  s.put('townhall', CLANS, mid - 2, mid - 2, { grown: true });

  s.trigger('Begin', [], [['time', { seconds: 0 }]], [
    ['countdown', { seconds: MINUTES * 60, text: 'until the relief army comes' }],
    ['objective', { to: 'all', text: 'Burn down the Stronghold behind the wall.\nWithout a town hall you are out.' }],
    ['show', { to: 'all', region: 'yard-1' }],
    ['say', { to: 'all', text: 'The wall has no gate. Bring catapults, or powder!' }],
  ]);
  s.trigger('Hope', ['each'], [['time', { seconds: 0 }]], [['set', { name: 'spare-{p}', count: MINUTES }]]);
  s.trigger('A minute less', ['each', 'repeat'], [['every', { seconds: 60 }]], [['add', { name: 'spare-{p}', count: -1 }]]);
  s.trigger('Garrison', ['each'], [['time', { seconds: 0 }]], [
    ['spawn', { owner: CLANS, unit: 'footman', count: 3, region: 'yard-{p}' }],
    ['spawn', { owner: CLANS, unit: 'archer', count: 3, region: 'yard-{p}' }],
    ['spawn', { owner: CLANS, unit: 'knight', count: 1, region: 'yard-{p}' }],
  ]);
  for (let i = 1; i <= RAIDS; i++) {
    s.trigger(`Raid ${i}`, ['each'], [['time', { seconds: FIRST + (i - 1) * EVERY }]], [
      ...Object.entries(raid(i)).filter(([, count]) => count).map(([unit, count]) => ['spawn', { owner: CLANS, unit, count, region: 'hills-{p}' }]),
      // From farther around, since somebody may have built on the spot itself.
      ['order', { owner: CLANS, unit: 'any', region: 'march-{p}', goto: 'camp-{p}', attack: true }],
      ...(i % 4 === 1 ? [['say', { to: 'me', text: 'Raiders come out of the hills!', cue: 'wave' }]] : []),
    ]);
  }
  // As long as a War Camp stands, somebody new mans the yard.
  s.trigger('Fresh warriors', ['each', 'repeat'], [['every', { seconds: 90 }], ['owns', { owner: CLANS, what: 'barracks', op: '>=', count: 1 }]], [
    ['spawn', { owner: CLANS, unit: 'footman', count: 1, region: 'yard-{p}' }],
    ['spawn', { owner: CLANS, unit: 'archer', count: 1, region: 'yard-{p}' }],
  ]);
  s.trigger('The hall falls', [], [['owns', { owner: CLANS, what: 'townhall', op: '=', count: 0 }]], [
    ['objective', { to: 'all', text: 'The Stronghold burns, and the relief army turns around on the road.' }],
    ['win', { owner: 0 }],
  ]);
  s.trigger('Five minutes', [], [['time', { seconds: (MINUTES - 5) * 60 }]], [['say', { to: 'all', text: 'Five minutes left. Horns sound in the distance.' }]]);
  s.trigger('Too late', [], [['countdown']], [
    ['objective', { to: 'all', text: 'The relief army is here. The siege is over.' }],
    ['win', { owner: CLANS }],
  ]);
  s.trigger('Overrun', ['each'], [['time', { seconds: 1 }], ['owns', { owner: 'me', what: 'townhall', op: '=', count: 0 }]], [
    ['set', { name: 'spare-{p}', count: 0 }],
    ['objective', { to: 'me', text: 'Your camp has fallen.' }],
    ['lose', { owner: 'me' }],
  ]);

  const seat = (i) => ({ name: `Besieger ${i + 1}`, faction: 'human', team: 0, controller: 'human', gold: 900, wood: 600, optional: i > 0 });
  return s.scenario({
    name: NAME,
    description: DESCRIPTION,
    season: 'wastes',
    elimination: false,
    score: { counter: 'spare-{p}', label: 'Minutes to spare' },
    players: [seat(0), seat(1), seat(2), seat(3), { name: 'Warlord', faction: 'orc', team: 4, controller: 'idle' }],
  });
}

const SPANS = { townhall: 4, goldmine: 3, barracks: 3, lumbermill: 3, farm: 2, tower: 2 };

export const siege = { name: NAME, description: DESCRIPTION, levels: true, make };
