// The Long Night: thirty waves against a valley with four gates. Few will see the dawn,
// so what counts is how many waves somebody holds off.

import { NEUTRAL } from '../config.js';
import { Sketch, T } from './sketch.js';

const RAIDERS = 4;
const SIZE = 96;
const NAME = 'The Long Night';
const WAVES = 30;
const FIRST = 100; // seconds until the first wave ...
const EVERY = 50; // ... and between two of them
const DESCRIPTION = `A valley with four gates, ${WAVES} waves, and a long time until dawn. How many can you hold off? One to four players defend together.`;

/** Who comes with wave `i`, for each defender: { front, flank, air }. */
function wave(i) {
  const size = i < 12 ? i : 12 + (i - 12) * 0.6; // from here on the town can't grow much either
  const horde = (n) => ({
    footman: 1 + Math.floor(n * 0.6),
    archer: Math.floor(n * 0.4),
    knight: Math.max(0, Math.floor((n - 3) * 0.33)),
    catapult: n < 8 ? 0 : Math.floor((n - 3) / 5),
    caster: n < 12 ? 0 : Math.floor((n - 8) / 5),
  });
  const front = horde(size);
  if (i % 10 === 0) front.champion = i / 10;
  return { front, flank: i % 3 === 0 && i > 3 ? horde(size * 0.6) : {}, air: i % 5 === 0 ? { flyer: Math.floor(i / 5) + 1 } : {} };
}

function make() {
  const s = new Sketch(SIZE, T.GRASS, 33);
  const mid = SIZE / 2;

  // Woods all around, and the ring of rock that shuts in the valley.
  for (let i = 0; i < SIZE; i++) {
    for (let d = 0; d < 3; d++) for (const [x, y] of [[i, d], [i, SIZE - 1 - d], [d, i], [SIZE - 1 - d, i]]) if (d < 2 || s.rng() < 0.6) s.set(x, y, T.TREE);
  }
  const quarter = []; // painted once and turned, so that nobody is better off
  for (let y = 0; y < mid; y++) {
    for (let x = 0; x < mid; x++) {
      const [dx, dy] = [mid - 0.5 - x, mid - 0.5 - y];
      const far = Math.sqrt(dx * dx + dy * dy) + Math.max(dx, dy) * 0.35 + (s.rng() - 0.5) * 1.2;
      if (far > 38 && far < 43) quarter.push([x, y, T.ROCK]);
      else if (far > 36.6 && far < 38 && s.rng() < 0.65) quarter.push([x, y, T.TREE]);
      else if (far < 36 && s.rng() < 0.03) quarter.push([x, y, T.DIRT]);
      else if (far > 45 && s.rng() < 0.07) quarter.push([x, y, s.rng() < 0.8 ? T.TREE : T.ROCK]);
    }
  }

  // The defenders sit in the corners of the valley: two players across from each other first.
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
    const put = (type, x, y, w, extra) => s.put(type, type === 'goldmine' ? NEUTRAL : p, ...spot(x, y, w).slice(0, 2), extra);
    clear(24, 24, 20, 20);
    // The gate in the west, and the road through it to the middle.
    clear(3, 45, 25, 6);
    clear(3, 46, 45, 4, T.DIRT);
    for (const [x, y, r] of [[41, 21, 2.2], [21, 40, 1.8], [40, 42, 1.5]]) {
      const [cx, cy] = spot(x, y);
      s.blob(cx, cy, r, T.TREE, T.GRASS);
    }
    put('townhall', 29, 29, 4);
    put('goldmine', 35, 24, 3, { gold: 20000 });
    put('goldmine', 25, 36, 3, { gold: 12000 });
    put('barracks', 34, 34, 3);
    put('farm', 25, 25, 2);
    put('farm', 28, 25, 2);
    put('farm', 25, 28, 2);
    put('tower', 29, 42, 2);
    // What is left of an old wall, on both sides of the road through the gate.
    for (const x of [17, 18]) for (const y of [45, 50]) put('wall', x, y, 1);
    for (let i = 0; i < 6; i++) put('peasant', 31 + (i % 3), 27 + (i > 2 ? 1 : 0), 1);
    for (let i = 0; i < 4; i++) put('footman', 27 + i, 40, 1);
    for (let i = 0; i < 2; i++) put('archer', 28 + i, 39, 1);
    s.region(`front-${p + 1}`, ...spot(4, 45, 6));
    s.region(`flank-${p + 1}`, ...spot(45, 4, 6));
    s.region(`sky-${p + 1}`, ...spot(4, 4, 6));
    s.region(`town-${p + 1}`, ...spot(29, 29, 4));
    s.region(`streets-${p + 1}`, ...spot(24, 24, 18));
  }

  s.trigger('Begin', [], [['time', { seconds: 0 }]], [
    ['countdown', { seconds: FIRST, text: 'until the first wave' }],
    ['objective', { to: 'all', text: `Hold out until dawn.\nWithout a town hall you are out.\nWaves held off: {waves} of ${WAVES}` }],
    ['say', { to: 'all', text: 'They come through the gates. Put towers and walls by the road!' }],
  ]);
  for (let i = 1; i <= WAVES; i++) {
    const when = [['time', { seconds: FIRST + (i - 1) * EVERY }]];
    const { front, flank, air } = wave(i);
    const more = [
      ...(Object.keys(flank).length ? ['the second gate too'] : []),
      ...(Object.keys(air).length ? ['wings above the trees'] : []),
      ...(front.champion ? ['a warlord in front'] : []),
    ];
    s.trigger(`Wave ${i}`, [], when, [
      ['set', { name: 'waves', count: i - 1 }],
      ['countdown', { seconds: i < WAVES ? EVERY : EVERY * 2, text: i < WAVES ? 'until the next wave' : 'until dawn' }],
      ['say', { to: 'all', text: `Wave ${i}${i === WAVES ? ', the last one' : ''}!${more.length ? ` Look out: ${more.join(', ')}.` : ''}` }],
    ]);
    const send = (units, from) => [
      ...Object.entries(units).filter(([, count]) => count).map(([unit, count]) => ['spawn', { owner: RAIDERS, unit, count, region: from }]),
      ...(Object.keys(units).length ? [['order', { owner: RAIDERS, unit: 'any', region: from, goto: 'town-{p}', attack: true }]] : []),
    ];
    s.trigger(`Raiders ${i}`, ['each'], when, [...send(front, 'front-{p}'), ...send(flank, 'flank-{p}'), ...send(air, 'sky-{p}')]);
  }
  // Whoever finds nothing left to break goes on to the next corner of the valley.
  for (let k = 0; k < 4; k++) {
    const next = TURNS.indexOf((TURNS[k] + 1) % 4);
    s.trigger(`Prowl ${k + 1}`, ['repeat'], [['every', { seconds: 40 }], ['owns', { owner: k, what: 'townhall', op: '=', count: 0 }]], [
      ['order', { owner: RAIDERS, unit: 'any', region: `streets-${k + 1}`, goto: `town-${next + 1}`, attack: true }],
    ]);
  }
  s.trigger('Dawn', [], [['time', { seconds: FIRST + (WAVES + 1) * EVERY }]], [
    ['set', { name: 'waves', count: WAVES }],
    ['objective', { to: 'all', text: `The sun comes up over the snow, and the raiders run for the hills. You held off all ${WAVES} waves!` }],
    ['win', { owner: 0 }],
  ]);
  s.trigger('Overrun', ['each'], [['time', { seconds: 1 }], ['owns', { owner: 'me', what: 'townhall', op: '=', count: 0 }]], [
    ['objective', { to: 'me', text: 'The town has fallen, and it is still dark.' }],
    ['lose', { owner: 'me' }],
  ]);

  const seat = (i) => ({ name: `Defender ${i + 1}`, faction: 'human', team: 0, controller: 'human', gold: 500, wood: 400, locked: ['townhall'], optional: i > 0 });
  return s.scenario({
    name: NAME,
    description: DESCRIPTION,
    season: 'winter',
    elimination: false,
    score: { counter: 'waves', label: 'Waves held off' },
    players: [seat(0), seat(1), seat(2), seat(3), { name: 'Raiders', faction: 'orc', team: 4, controller: 'idle' }],
  });
}

export const longNight = { name: NAME, description: DESCRIPTION, levels: true, make };
