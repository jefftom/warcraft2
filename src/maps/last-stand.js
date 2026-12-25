// Last Stand: hold out together until the relief army arrives.

import { MINE_GOLD, NEUTRAL } from '../config.js';
import { Sketch, T } from './sketch.js';

const RAIDERS = 4;
const NAME = 'Last Stand';
const DESCRIPTION = 'Waves of raiders come from the corners, each bigger than the last. Hold out for twelve minutes. One to four players defend together.';
const MINUTES = 12;

// When each wave sets out (seconds) and who is in it, per defender.
const WAVES = [
  [75, { footman: 2 }],
  [135, { footman: 3 }],
  [195, { footman: 3, archer: 2 }],
  [255, { footman: 4, archer: 2 }],
  [315, { footman: 4, archer: 2, knight: 1 }],
  [370, { footman: 5, archer: 3, knight: 1 }],
  [425, { footman: 5, archer: 3, knight: 2 }],
  [480, { footman: 6, archer: 4, knight: 2 }],
  [530, { footman: 7, archer: 4, knight: 3 }],
  [580, { footman: 7, archer: 5, knight: 3 }],
  [630, { footman: 8, archer: 5, knight: 4 }],
];

function make() {
  const size = 80;
  const s = new Sketch(size, T.GRASS, 21);
  s.scatter(0.03, T.DIRT, T.GRASS);
  for (let i = 0; i < size; i++) {
    for (let d = 0; d < 3; d++) for (const [x, y] of [[i, d], [i, size - 1 - d], [d, i], [size - 1 - d, i]]) if (d < 2 || s.rng() < 0.6) s.set(x, y, T.TREE);
  }
  // A lake in the middle, woods between the four towns.
  s.blob(39.5, 39.5, 4.5, T.WATER);
  for (const [x, y] of [[39.5, 24], [39.5, 55], [24, 39.5], [55, 39.5]]) s.blob(x, y, 4, T.TREE, T.GRASS);
  for (let i = 0; i < 26; i++) s.blob(s.rng() * size, s.rng() * size, 1 + s.rng() * 1.6, i % 4 ? T.TREE : T.ROCK, T.GRASS);

  const flip = (v, on, w = 1) => (on ? size - w - v : v);
  for (let p = 0; p < 4; p++) {
    // Neighbours sit in opposite corners first, so two players cover both sides.
    const right = p === 1 || p === 2;
    const down = p === 1 || p === 3;
    const spot = (x, y, w = 1) => [flip(x, right, w), flip(y, down, w)];
    const clear = (x, y, w, h) => s.rect(flip(x, right, w), flip(y, down, h), w, h, T.GRASS);
    clear(18, 18, 18, 16);
    clear(5, 5, 7, 7);
    // The road the raiders take.
    for (let i = 8; i < 22; i++) for (let k = -1; k <= 1; k++) s.set(...spot(i, i + k), T.DIRT);
    const put = (type, x, y, w, extra) => s.put(type, type === 'goldmine' ? NEUTRAL : p, ...spot(x, y, w), extra);
    put('townhall', 24, 24, 4);
    put('goldmine', 32, 26, 3, { gold: MINE_GOLD });
    put('barracks', 20, 27, 3);
    put('farm', 27, 19, 2);
    put('farm', 30, 19, 2);
    put('tower', 21, 21, 2);
    for (let i = 0; i < 5; i++) put('peasant', 29, 24 + i, 1);
    for (let i = 0; i < 3; i++) put('footman', 23 + i, 22, 1);
    s.region(`gate-${p + 1}`, ...spot(6, 6, 5), 5, 5);
    s.region(`town-${p + 1}`, ...spot(24, 24, 4), 4, 4);
  }

  s.trigger('Begin', [], [['time', { seconds: 0 }]], [
    ['countdown', { seconds: MINUTES * 60, text: 'until help arrives' }],
    ['objective', { to: 'all', text: 'Hold your town. If your last building falls, you are out.' }],
  ]);
  WAVES.forEach(([seconds, units], i) => {
    s.trigger(`Wave ${i + 1}`, ['each'], [['time', { seconds }]], [
      ...Object.entries(units).map(([unit, count]) => ['spawn', { owner: RAIDERS, unit, count, region: 'gate-{p}' }]),
      ['order', { owner: RAIDERS, unit: 'any', region: 'gate-{p}', goto: 'town-{p}', attack: true }],
      ['say', { to: 'me', text: `Wave ${i + 1} is on its way!`, cue: 'wave' }],
    ]);
  });
  s.trigger('Relief', [], [['countdown']], [
    ['objective', { to: 'all', text: 'The relief army is here. You held!' }],
    ['win', { owner: 0 }],
  ]);
  s.trigger('Overrun', ['each'], [['owns', { owner: 'me', what: 'buildings', op: '=', count: 0 }]], [
    ['objective', { to: 'me', text: 'Your town was overrun.' }],
    ['lose', { owner: 'me' }],
  ]);

  const seat = (i) => ({ name: `Defender ${i + 1}`, faction: 'human', team: 0, controller: 'human', gold: 400, wood: 300, optional: i > 0 });
  return s.scenario({
    name: NAME,
    description: DESCRIPTION,
    elimination: false,
    players: [seat(0), seat(1), seat(2), seat(3), { name: 'Raiders', faction: 'orc', team: 4, controller: 'idle' }],
  });
}

export const lastStand = { name: NAME, description: DESCRIPTION, make };
