// Cannon Run: one rider, five lives, and a winding road under fire.

import { Sketch, T } from './sketch.js';

const GUNS = 4; // the side that owns the cannons
const NAME = 'Cannon Run';
const DESCRIPTION = 'One rider, five lives, and a winding road under cannon fire. Reach the castle at the end. One to four players race; the first one there wins.';

function make() {
  const s = new Sketch(64, T.WATER, 7);

  // The road: four long straights, joined at alternate ends.
  s.rect(3, 53, 57, 7, T.GRASS);
  s.rect(53, 38, 7, 22, T.GRASS);
  s.rect(4, 38, 56, 7, T.GRASS);
  s.rect(4, 22, 7, 23, T.GRASS);
  s.rect(4, 22, 56, 7, T.GRASS);
  s.rect(53, 6, 7, 23, T.GRASS);
  s.rect(24, 6, 36, 7, T.GRASS);
  s.scatter(0.05, T.DIRT, T.GRASS);
  // Rocks to hide behind, never blocking the way.
  for (const [x, y] of [[19, 55], [30, 57], [41, 54], [44, 23], [33, 27], [22, 24], [40, 8], [48, 10]]) s.rect(x, y, 2, 1, T.ROCK);

  const gun = (x, y) => {
    s.rect(x, y, 2, 2, T.DIRT);
    s.put('cannon', GUNS, x, y, { invincible: true });
  };
  // First straight: guns on alternating banks.
  for (const x of [16, 34, 48]) gun(x, 50);
  for (const x of [25, 42]) gun(x, 61);
  // Third straight: closer together.
  for (const x of [15, 29, 43]) gun(x, 19);
  for (const x of [22, 36, 50]) gun(x, 30);
  // The last corner and the run to the castle.
  gun(61, 18);
  gun(50, 14);
  for (const x of [34, 46]) gun(x, 3);
  gun(40, 14);

  for (let p = 1; p <= 4; p++) s.region(`start-${p}`, 5 + ((p - 1) % 2) * 2, 54 + Math.floor((p - 1) / 2) * 3, 1, 1);
  s.region('halfway', 53, 46, 7, 5);
  s.region('bend', 4, 31, 7, 5);
  s.region('castle', 24, 6, 6, 7);
  s.put('townhall', GUNS, 25, 1, { invincible: true });
  s.rect(24, 1, 6, 5, T.GRASS);
  for (let x = 24; x < 30; x++) s.set(x, 5, T.DIRT);

  // Second straight: the ground itself blows up, one strip after another.
  const strips = [47, 41, 35, 29, 23, 17, 11];
  strips.forEach((x, i) => {
    s.rect(x, 38, 4, 7, T.DIRT);
    s.region(`mine-${i}`, x, 38, 4, 7);
  });
  s.trigger('Tick', ['repeat'], [['every', { seconds: 1.3 }]], [['add', { name: 'beat', count: 1 }], ['set', { name: 'armed', count: 1 }]]);
  const boom = (beat, which) =>
    s.trigger(`Mines ${beat}`, ['repeat'], [['counter', { name: 'beat', op: '=', count: beat }], ['counter', { name: 'armed', op: '=', count: 1 }]], [
      ...which.map((i) => ['blast', { region: `mine-${i}` }]),
      ['set', { name: 'armed', count: 0 }],
      ...(beat === 3 ? [['set', { name: 'beat', count: 0 }]] : []),
    ]);
  boom(1, [0, 3, 6]);
  boom(2, [1, 4]);
  boom(3, [2, 5]);

  const rider = (region) => ['spawn', { owner: 'me', unit: 'knight', count: 1, region, peaceful: true }];
  const nobody = ['owns', { owner: 'me', what: 'units', op: '=', count: 0 }];
  const at = (cp) => ['counter', { name: 'checkpoint-{p}', op: '=', count: cp }];
  s.trigger('Begin', ['each'], [['time', { seconds: 0 }]], [
    ['set', { name: 'lives-{p}', count: 5 }],
    ['objective', { to: 'me', text: 'Ride to the castle.\nLives left: {lives-#}' }],
    ['say', { to: 'me', text: 'Shells land where you are heading. Keep turning!' }],
    rider('start-{p}'),
    ['look', { to: 'me', region: 'start-{p}' }],
  ]);
  ['start-{p}', 'halfway', 'bend'].forEach((region, cp) => {
    s.trigger(`Next rider (${cp})`, ['each', 'repeat'], [['time', { seconds: 1 }], nobody, ['counter', { name: 'lives-{p}', op: '>=', count: 1 }], at(cp)], [
      ['add', { name: 'lives-{p}', count: -1 }],
      ['say', { to: 'me', text: 'Blown to bits! The next rider sets out.' }],
      rider(region),
      ['look', { to: 'me', region }],
    ]);
  });
  s.trigger('Out of lives', ['each'], [['time', { seconds: 1 }], nobody, ['counter', { name: 'lives-{p}', op: '=', count: 0 }]], [
    ['objective', { to: 'me', text: 'You ran out of riders.' }],
    ['lose', { owner: 'me' }],
  ]);
  ['halfway', 'bend'].forEach((region, cp) => {
    s.trigger(`Checkpoint ${cp + 1}`, ['each'], [['unitsIn', { owner: 'me', unit: 'any', region, op: '>=', count: 1 }], ['counter', { name: 'checkpoint-{p}', op: '<=', count: cp }]], [
      ['set', { name: 'checkpoint-{p}', count: cp + 1 }],
      ['heal', { owner: 'me', unit: 'any', region }],
      ['say', { to: 'me', text: cp ? 'Checkpoint! The last stretch.' : 'Checkpoint! Mind the dirt strips: they blow up in turn.' }],
    ]);
  });
  s.trigger('Home', ['each'], [['unitsIn', { owner: 'me', unit: 'any', region: 'castle', op: '>=', count: 1 }]], [
    ['objective', { to: 'all', text: 'The race is over.' }],
    ['objective', { to: 'me', text: 'You reached the castle with {lives-#} lives to spare.' }],
    ['win', { owner: 'me' }],
  ]);

  return s.scenario({
    name: NAME,
    description: DESCRIPTION,
    elimination: false,
    reveal: true,
    players: [
      { name: 'Rider 1', faction: 'human', team: 0, controller: 'human' },
      { name: 'Rider 2', faction: 'orc', team: 1, controller: 'human', optional: true },
      { name: 'Rider 3', faction: 'human', team: 2, controller: 'human', optional: true },
      { name: 'Rider 4', faction: 'orc', team: 3, controller: 'human', optional: true },
      { name: 'The guns', faction: 'human', team: 4, controller: 'idle' },
    ],
  });
}

export const cannonRun = { name: NAME, description: DESCRIPTION, make };
