// The maps of the last, short story, "Loose Pieces". The words are in story.js.
//
// It is about what the first two leave out: powder, boats under water, and a
// war with everything in it. You lead humans, then orcs, then humans again.

import { NEUTRAL } from '../config.js';
import { T } from '../maps/sketch.js';
import { Chart, at, every, give, goal, is, look, lose, nobody, none, owns, say, send, set, show, spawn, start, win, within } from './kit.js';
import { talk } from './story.js';

const YOU = 0;
const ORCS = 1;
const FRIENDS = 2;
const GREY = 4;

const grey = { name: 'Grey clerks', faction: 'human', team: 4, controller: 'idle' };

// ---- 1. A Small Amount of Powder --------------------------------------------------------

function l1() {
  const s = new Chart(64, 31);
  s.land([[36, 28, 42], [16, 46, 16]], [[2, 62, 15], [0, 40, 5]], 1.6);
  // Tinder Ridge: solid rock, with a few valleys in it.
  for (let y = 0; y < s.size; y++) for (let x = 0; x < s.size; x++) if (s.get(x, y) === T.GRASS && (y < 60 || x > 20)) s.set(x, y, T.ROCK);
  const valley = (circles) => {
    for (const [x, y, r] of circles) s.clear(x, y, r);
  };
  valley([[15, 47, 6.5], [19, 51, 5], [12, 42, 4], [12, 52, 4]]); // the cove
  valley([[34, 47, 6], [40, 50, 5], [30, 44, 4]]); // the long valley
  valley([[52, 42, 6], [54, 48, 5], [51, 36, 3.5]]); // the checkpoint
  valley([[30, 27, 5], [26, 31, 3.5]]); // the hidden glade
  valley([[47, 17, 7.5], [42, 20, 5], [51, 22, 4.5]]); // the quarry
  valley([[59, 12, 3.6], [57, 17, 2.6]]); // where the guards sleep
  s.lane([[40, 49], [46, 47], [52, 43]]);
  s.lane([[52, 42], [51, 34], [50, 27], [49, 20]]);
  s.lane([[52, 15], [58, 13]]);
  s.lane([[15, 47], [22, 47], [30, 46]]);
  s.lane([[34, 24], [42, 20]], 0.6);
  // Three doors that need a knock, one keg each: rock across the road, a wood, and a thin wall at the back of the quarry.
  for (let y = 41; y < 54; y++) for (const x of [24, 25]) if (s.get(x, y) !== T.WATER) s.set(x, y, T.ROCK);
  for (let y = 33; y < 41; y++) for (let x = 27; x < 31; x++) s.set(x, y, y > 38 ? T.TREE : T.GRASS);
  for (let y = 16; y < 30; y++) for (const x of [36, 37]) s.set(x, y, T.ROCK);
  s.grow(T.TREE, [[11, 40, 2], [20, 54, 1.8], [38, 53, 2], [57, 50, 2], [57, 42, 1.4], [32, 29, 1.6], [28, 24, 1.8], [52, 11, 1.6]]);
  s.scatter(0.02, T.STUMP, T.GRASS);
  s.clear(14, 49, 3);

  // The Captain and what she calls a small amount of powder.
  s.men('captain', YOU, 15, 48);
  s.men('footman', YOU, 17, 46, 5);
  s.men('archer', YOU, 14, 46, 3);
  s.men('caster', YOU, 15, 46);
  s.men('barrow', YOU, 13, 49, 3);
  s.men('transport', YOU, 7, 53, 2);
  s.build('farm', FRIENDS, 11, 44, { invincible: true });
  s.region('cove', 9, 44, 12, 9);
  s.region('shed', 12, 46, 3, 3);
  s.region('door', 19, 43, 5, 8);
  s.region('valley', 28, 41, 16, 14);

  // The long valley and the checkpoint on the road.
  s.men('footman', GREY, 35, 45, 2);
  s.men('archer', GREY, 38, 48);
  for (const [x, y] of [[48, 36], [53, 36]]) s.build('tower', GREY, x, y);
  s.men('footman', GREY, 50, 41, 4);
  s.men('archer', GREY, 53, 40, 3);
  s.build('farm', GREY, 55, 45);
  s.region('checkpoint', 46, 34, 13, 17);

  // The glade: two riders who asked too many questions, tied to a tree.
  s.men('knight', FRIENDS, 30, 26, 2, { peaceful: true, invincible: true });
  s.region('glade', 24, 22, 11, 11);

  // The quarry.
  // Their guards leave them alone, so that there is somebody left to free.
  s.men('peasant', FRIENDS, 47, 17, 9, { peaceful: true, invincible: true });
  s.build('farm', GREY, 50, 11);
  s.build('farm', GREY, 47, 10);
  s.men('footman', GREY, 47, 21, 4, { hold: true });
  s.men('archer', GREY, 44, 15, 2, { hold: true });
  s.men('knight', GREY, 50, 21);
  s.build('barracks', GREY, 58, 10);
  s.region('quarry', 38, 9, 18, 17);
  s.region('barracks-gate', 55, 14, 4, 4);

  s.clock('free');
  s.once('Begin', [start], [talk('l1_1'), look('cove'), goal('Follow the road east.')]);
  s.once('The door', [within(YOU, 'any', 'door')], [
    talk('l1_2'),
    talk('l1_3'),
    show('valley'),
    goal('Blast a way through the rocks.'),
    say('Select a single Powder Barrow, press F, and click the middle of the rocks.'),
  ]);
  s.once('Through', [within(YOU, 'any', 'valley')], [
    show('quarry'),
    goal('Reach the quarry in the north.\nThe road is guarded. Powder makes other ways.'),
    say('The road goes past two towers. The wood on the north side of this valley looks thin.'),
  ]);
  s.once('Glade', [within(YOU, 'any', 'glade')], [
    ['join', { owner: FRIENDS, unit: 'knight', region: 'glade', to: YOU }],
    say('Two riders of the Shore Guard! They will come along. The rocks to the east sound hollow.'),
  ]);
  s.always('More powder', [every(25), none(YOU, 'barrow')], [spawn(YOU, 'barrow', 2, 'shed'), say('Two more kegs are waiting at the boats.')]);
  s.once('Free', [within(YOU, 'any', 'quarry'), within(GREY, 'any', 'quarry', '=', 0)], [
    set('free'),
    ['join', { owner: FRIENDS, unit: 'peasant', region: 'quarry', to: YOU }],
    talk('l1_4'),
    talk('l1_5'),
    goal('Bring Captain Halloway and at least six of the diggers back to the boats.'),
  ]);
  // The whole barracks wakes up, unless somebody has seen to that.
  const chase = (time, men, archers) =>
    s.once(`Chase ${time}`, [is('free', '>=', time), owns(GREY, 'barracks', '>=', 1)], [
      spawn(GREY, 'footman', men, 'barracks-gate'),
      ...(archers ? [spawn(GREY, 'archer', archers, 'barracks-gate')] : []),
      send(GREY, 'any', 'barracks-gate', 'cove'),
      ...(time < 10 ? [say('The guards in the barracks are awake. Run!')] : []),
    ]);
  chase(6, 2, 0);
  chase(24, 2, 1);
  chase(45, 3, 1);
  chase(75, 3, 2);
  chase(110, 4, 2);
  s.always('Chase', [is('free', '>=', 140), every(35), owns(GREY, 'barracks', '>=', 1)], [spawn(GREY, 'footman', 3, 'barracks-gate'), spawn(GREY, 'archer', 1, 'barracks-gate'), send(GREY, 'any', 'barracks-gate', 'cove')]);
  s.once('To the boats', [is('free', '>=', 3), within(YOU, 'captain', 'cove'), within(YOU, 'peasant', 'cove', '>=', 6)], [goal('Everybody is aboard.'), talk('l1_6'), win]);
  s.once('Diggers lost', [is('free', '>=', 2), owns(YOU, 'peasant', '<=', 5)], lose('Too few of the diggers are left.'));
  s.once('Captain lost', [none(YOU, 'captain')], lose('Captain Halloway has fallen.'));

  return s.scenario({
    name: 'A Small Amount of Powder',
    season: 'wastes',
    elimination: false,
    players: [
      { name: 'Shore Guard', faction: 'human', team: 0, controller: 'human', gold: 0, wood: 0, locked: ['farm', 'barracks', 'townhall', 'tower', 'lumbermill', 'blacksmith', 'shipyard', 'foundry', 'roost', 'sanctum', 'wall', 'oilplatform'] },
      nobody('Nobody'),
      { name: 'The diggers', faction: 'human', team: 0, controller: 'idle' },
      nobody('No one'),
      grey,
    ],
  });
}

// ---- 2. What Moves Below ----------------------------------------------------------------

function l2() {
  const s = new Chart(80, 44);
  s.land(
    [
      [38, 68, 10], [27, 71, 6], [50, 70, 7], // the clans' island
      [1, 18, 10], [2, 30, 6], // the grey quay
      [75, 13, 10], [79, 24, 6], // the Works
      [27, 41, 3.2], [54, 33, 3.4], [15, 52, 2.6], [67, 50, 4], [40, 13, 3],
    ],
    [],
    1.3,
  );
  s.grow(T.TREE, [[30, 73, 3], [22, 72, 2.4], [53, 73, 2.6], [46, 74, 2.2], [35, 75, 2.4], [1, 12, 3], [78, 8, 3], [68, 51, 1.6], [15, 52, 1.2]]);
  s.grow(T.ROCK, [[27, 41, 0.9], [40, 13, 1.4], [70, 47, 1.2]]);
  s.beach(38, 68, 20);
  s.clear(38, 67, 5);
  // A pond in the corner where barges go that have been unloaded.
  s.rect(0, 70, 9, 10, T.TREE);
  s.rect(2, 72, 5, 6, T.WATER);
  s.region('gone', 3, 74, 3, 2);

  s.build('townhall', YOU, 36, 66);
  s.build('goldmine', NEUTRAL, 44, 68, { gold: 18000 });
  s.build('lumbermill', YOU, 32, 69);
  s.build('blacksmith', YOU, 40, 72);
  s.build('foundry', YOU, 48, 72);
  s.build('shipyard', YOU, 36, 57);
  for (const [x, y] of [[29, 67], [32, 65], [41, 63], [49, 67], [24, 70], [53, 69]]) s.build('farm', YOU, x, y);
  s.build('tower', YOU, 32, 60);
  s.build('oilplatform', YOU, 50, 56, { oil: 12000 });
  s.build('oilpatch', NEUTRAL, 24, 57);
  s.men('peasant', YOU, 41, 68, 9);
  s.men('tanker', YOU, 46, 58, 3);
  s.men('diver', YOU, 38, 53, 4);
  s.region('home-water', 32, 50, 12, 7);

  // The grey quay, two watchtowers on the skerries, and the Works, which nobody can get at from the sea.
  s.build('shipyard', GREY, 8, 17, { invincible: true });
  s.build('barracks', GREY, 2, 16, { invincible: true });
  for (const [x, y] of [[26, 39], [54, 32]]) s.build('tower', GREY, x, y);
  s.build('shipyard', GREY, 65, 13, { invincible: true });
  s.build('foundry', GREY, 73, 11, { invincible: true });
  s.build('foundry', GREY, 73, 16, { invincible: true });
  s.region('quay', 11, 21, 6, 6);
  s.region('first-stop', 23, 30, 9, 7);
  s.region('second-stop', 44, 25, 9, 7);
  s.region('dock', 60, 15, 6, 7);
  s.region('sound', 10, 0, 70, 80);
  s.region('gulls', 13, 48, 6, 7);

  s.once('Begin', [start], [
    talk('l2_1'),
    talk('l2_2'),
    talk('l2_3'),
    look('home-water'),
    show('quay'),
    show('first-stop'),
    show('second-stop'),
    show('dock'),
    goal('Sink the stone barges on their way from the west to the Works in the north-east.\nBarges that got through: {through} of 5 at most'),
  ]);
  s.once('How', [at(24)], [say('Deep Anglers are hidden while under water. They come up when they spit.')]);
  s.once('Where', [at(36)], [say('Every convoy waits twice on its way, at the two watchtowers. Stay out of their sight.')]);

  // Each convoy: when, barges, and who is with them.
  const convoys = [
    [55, 2, []],
    [170, 2, [['destroyer', 1]]],
    [290, 2, [['destroyer', 2]]],
    [420, 3, [['destroyer', 1], ['flyer', 1]]],
    [560, 3, [['destroyer', 2], ['flyer', 1]]],
    [710, 3, [['battleship', 1], ['destroyer', 1], ['flyer', 1]]],
  ];
  convoys.forEach(([time, barges, escort], k) => {
    const all = ['transport', ...escort.map(([unit]) => unit)];
    const go = (from, to) => all.map((unit) => send(GREY, unit, from, to, unit !== 'transport'));
    s.once(`Convoy ${k + 1}`, [at(time)], [
      set('convoy', k + 1),
      spawn(GREY, 'transport', barges, 'quay', true),
      ...escort.map(([unit, count]) => spawn(GREY, unit, count, 'quay')),
      ...go('quay', 'first-stop'),
      ...(k === 3 ? [talk('l2_4'), talk('l2_5')] : [say(k === 5 ? 'The last convoy is leaving the quay, with everything they have.' : `Convoy ${k + 1} of ${convoys.length} is leaving the quay.`)]),
    ]);
    s.once(`Convoy ${k + 1}, second leg`, [at(time + 26)], go('first-stop', 'second-stop'));
    s.once(`Convoy ${k + 1}, last leg`, [at(time + 52)], go('second-stop', 'dock'));
    // Nobody stays behind for good.
    s.once(`Convoy ${k + 1}, stragglers`, [at(time + 75)], [send(GREY, 'transport', 'sound', 'dock', false)]);
    s.once(`Convoy ${k + 1}, home`, [at(time + 95)], [send(GREY, 'destroyer', 'dock', 'second-stop'), send(GREY, 'flyer', 'dock', 'second-stop')]);
  });
  for (const count of [3, 2, 1]) {
    s.always(`Unloaded ${count}`, [within(GREY, 'transport', 'dock', '>=', count)], [
      ['add', { name: 'through', count }],
      ['teleport', { owner: GREY, unit: 'transport', region: 'dock', goto: 'gone' }],
      say(count > 1 ? 'Barges have reached the Works.' : 'A barge has reached the Works.'),
    ]);
  }
  // Whoever is in the way of a convoy gets a visit.
  s.once('Visit', [at(360)], [spawn(GREY, 'destroyer', 2, 'quay'), send(GREY, 'destroyer', 'quay', 'home-water'), say('Grey frigates are looking for our harbour!')]);
  s.once('Second visit', [at(630)], [spawn(GREY, 'destroyer', 3, 'quay'), send(GREY, 'destroyer', 'quay', 'home-water'), say('More grey frigates are coming for our harbour!')]);
  s.once('Gulls', [within(YOU, 'any', 'gulls')], [give(300, 200, 300), say('A grey supply raft behind the gull rock: 300 gold, 200 lumber and 300 oil.')]);

  s.once('Stopped', [at(722), within(GREY, 'transport', 'sound', '=', 0), is('through', '<=', 5)], [goal('No more stone for the lid.'), talk('l2_6'), win]);
  s.once('Too many', [is('through', '>=', 6)], lose('Six barges have reached the Works. That is enough stone.'));
  s.once('Fleet lost', [none(YOU, 'diver'), none(YOU, 'shipyard'), none(YOU, 'peasant')], lose('Nobody is left who could stop them.'));

  return s.scenario({
    name: 'What Moves Below',
    elimination: false,
    players: [
      { name: 'Drowned Clans', faction: 'orc', team: 0, controller: 'human', gold: 900, wood: 500, oil: 700, locked: ['destroyer', 'battleship', 'transport', 'roost', 'flyer', 'sanctum'] },
      nobody('Nobody'),
      nobody('No one'),
      nobody('Someone else'),
      grey,
    ],
  });
}

// ---- 3. The Lid -------------------------------------------------------------------------

const LID = 2400; // seconds until it is finished

function l3() {
  const s = new Chart(96, 53);
  s.land(
    [
      [20, 74, 16], [34, 68, 11], [12, 60, 8], // the coast the Marshal holds
      [60, 80, 11], [48, 76, 8], // where the clans have landed
      [34, 48, 11], [46, 42, 10], [22, 46, 8], // the moor
      [50, 20, 16], [36, 26, 10], [64, 26, 8], // the Works
      [15, 22, 12], [20, 36, 5.5], // the ridge in the west
      [83, 50, 7.5], [80, 57, 5], // the forge at sea
      [86, 84, 5], [6, 90, 4],
    ],
    [[66, 60, 6], [28, 58, 2.5]],
    1.6,
  );
  s.grow(T.TREE, [
    [10, 70, 3.4], [12, 80, 3.4], [22, 85, 3], [30, 78, 2.4], [38, 74, 2], [8, 58, 2.6], [64, 86, 3], [68, 78, 2.4], [52, 82, 2],
    [30, 42, 3], [40, 52, 2.6], [50, 46, 2.4], [18, 44, 2.6], [44, 36, 2.2], [26, 52, 1.8],
    [40, 10, 3], [60, 10, 3], [34, 20, 2.6], [66, 20, 2.4], [85, 46, 2], [86, 85, 2.4],
  ]);
  s.lane([[24, 72], [32, 62], [34, 50], [44, 42], [48, 32], [50, 24]]);
  s.lane([[58, 78], [46, 74], [36, 66]]);
  s.lane([[34, 48], [24, 40], [19, 34]]);

  // A round wall of rock around the first foundry. The old gate has been bricked up, and not very well.
  for (let y = 6; y < 40; y++) {
    for (let x = 0; x < 32; x++) {
      const d = Math.sqrt((x - 15) ** 2 + (y - 22) ** 2);
      if (d > 7.6 && d < 10.8 && s.get(x, y) !== T.WATER) s.set(x, y, T.ROCK);
      else if (d <= 7.6 && s.get(x, y) !== T.WATER) s.set(x, y, T.GRASS);
    }
  }
  for (let y = 28; y < 32; y++) for (let x = 16; x < 20; x++) if (s.get(x, y) === T.ROCK && y !== 30) s.set(x, y, T.DIRT);
  s.build('foundry', GREY, 13, 20);
  s.build('tower', GREY, 18, 23);
  s.build('tower', GREY, 10, 24);
  s.men('footman', GREY, 16, 26, 4);
  s.men('archer', GREY, 14, 25, 3);
  s.region('ridge', 3, 10, 24, 24);
  s.region('old-gate', 14, 31, 9, 6);

  // The second one, on a rock at sea.
  s.build('foundry', GREY, 82, 49);
  s.build('tower', GREY, 79, 52);
  s.build('tower', GREY, 86, 53);
  s.build('shipyard', GREY, 74, 50);
  s.men('footman', GREY, 82, 54, 3);
  s.men('archer', GREY, 84, 53, 3);
  s.men('destroyer', GREY, 72, 45, 2);
  s.men('diver', GREY, 74, 60, 2);
  s.region('forge-isle', 72, 42, 20, 20);
  s.region('grey-water', 68, 42, 6, 6);

  // The Works, and the third.
  s.build('foundry', GREY, 50, 13);
  s.build('townhall', GREY, 43, 16);
  s.build('barracks', GREY, 57, 18);
  s.build('barracks', GREY, 40, 23);
  s.build('sanctum', GREY, 57, 12);
  for (const [x, y] of [[46, 27], [52, 27], [60, 25], [36, 28]]) s.build('tower', GREY, x, y);
  for (const x of [44, 47, 54]) s.build('farm', GREY, x, 9);
  for (const [x, y] of [[50, 18], [55, 23]]) s.build('cannon', GREY, x, y);
  s.men('footman', GREY, 49, 29, 6);
  s.men('archer', GREY, 50, 26, 5);
  s.men('footman', GREY, 50, 21, 6);
  s.men('knight', GREY, 53, 22, 4);
  s.men('caster', GREY, 50, 23, 3);
  s.men('catapult', GREY, 47, 21, 1);
  s.region('works', 34, 6, 36, 28);
  s.region('works-yard', 47, 20, 7, 5);
  s.region('works-gate', 45, 32, 8, 5);

  // The Marshal's town.
  s.build('townhall', YOU, 20, 72);
  s.build('goldmine', NEUTRAL, 27, 74, { gold: 24000 });
  s.build('barracks', YOU, 25, 66);
  s.build('lumbermill', YOU, 16, 77);
  s.build('blacksmith', YOU, 18, 66);
  s.build('shipyard', YOU, 4, 72);
  for (const [x, y] of [[23, 78], [26, 79], [14, 73], [14, 68], [22, 62], [29, 69]]) s.build('farm', YOU, x, y);
  s.build('tower', YOU, 32, 62);
  s.men('champion', YOU, 24, 70);
  s.men('captain', YOU, 25, 71);
  s.men('peasant', YOU, 24, 74, 10);
  s.men('footman', YOU, 28, 64, 5);
  s.men('archer', YOU, 30, 66, 3);
  s.men('caster', YOU, 26, 70, 1);
  s.region('town', 18, 66, 12, 12);
  s.region('town-road', 30, 58, 8, 8);
  s.region('oil-water', 0, 78, 9, 9);

  // The clans, a short walk along the beach.
  s.build('townhall', ORCS, 59, 78);
  s.build('goldmine', NEUTRAL, 65, 81, { gold: 20000 });
  s.build('barracks', ORCS, 54, 74);
  s.build('lumbermill', ORCS, 57, 84);
  for (const [x, y] of [[63, 75], [60, 74], [51, 79], [62, 86]]) s.build('farm', ORCS, x, y);
  s.men('peasant', ORCS, 62, 79, 7);
  s.men('footman', ORCS, 54, 71, 4);
  s.men('archer', ORCS, 56, 72, 2);

  s.build('goldmine', NEUTRAL, 36, 44, { gold: 12000 });
  s.build('goldmine', NEUTRAL, 86, 83, { gold: 9000 });
  for (const [x, y] of [[4, 82], [60, 60], [72, 72], [90, 68], [26, 90]]) s.build('oilpatch', NEUTRAL, x, y);

  s.once('Begin', [start], [
    talk('l3_1'),
    talk('l3_2'),
    talk('l3_3'),
    talk('l3_4'),
    ...['ridge', 'forge-isle', 'works', 'oil-water'].map(show),
    goal('Destroy the three grey Foundries before the lid is finished.'),
    ['countdown', { seconds: LID, text: 'until the lid is finished' }],
  ]);
  s.once('Keep', [at(50)], [say('With a Lumber Mill and a Barracks, your Town Hall can become a Keep, and a Keep can train Lamplighters.')]);
  s.once('Old gate', [within(YOU, 'any', 'old-gate')], [say('The old gate in the ridge has been walled up with loose rock. A Powder Barrow would make short work of it.')]);
  s.once('One', [owns(GREY, 'foundry', '=', 2)], [talk('l3_5'), goal('Destroy the other two grey Foundries before the lid is finished.')]);
  s.once('Two', [owns(GREY, 'foundry', '=', 1)], [talk('l3_6'), goal('One hinge left. Destroy the last grey Foundry!')]);
  s.once('Three', [none(GREY, 'foundry')], [goal('The lid is coming down.'), talk('l3_7'), talk('l3_8'), win]);
  s.once('Ten minutes', [at(LID - 600)], [say('Ten minutes until the lid is finished!')]);
  s.once('Closed', [at(LID)], lose('The lid is closed. It is very quiet.'));

  // The Works send out what they have, and fill their gaps.
  const visit = (time, men) =>
    s.once(`Visit ${time}`, [at(time), owns(GREY, 'barracks', '>=', 1)], [...men.map(([unit, count]) => spawn(GREY, unit, count, 'works-gate')), send(GREY, 'any', 'works-gate', 'town-road'), say('The Works have sent soldiers down the moor road!')]);
  visit(240, [['footman', 4]]);
  visit(450, [['footman', 4], ['archer', 2]]);
  visit(690, [['footman', 5], ['archer', 2], ['caster', 1]]);
  visit(960, [['footman', 5], ['archer', 3], ['knight', 2], ['caster', 1]]);
  visit(1260, [['footman', 6], ['archer', 4], ['knight', 3], ['catapult', 1]]);
  s.always('Later visits', [at(1500), every(260), owns(GREY, 'barracks', '>=', 1)], [
    spawn(GREY, 'footman', 6, 'works-gate'),
    spawn(GREY, 'archer', 3, 'works-gate'),
    spawn(GREY, 'knight', 3, 'works-gate'),
    spawn(GREY, 'caster', 2, 'works-gate'),
    send(GREY, 'any', 'works-gate', 'town-road'),
    say('The Works have sent soldiers down the moor road!'),
  ]);
  s.always('Guard changes', [every(75), owns(GREY, 'barracks', '>=', 1), within(GREY, 'any', 'works', '<=', 23)], [spawn(GREY, 'footman', 3, 'works-yard'), spawn(GREY, 'archer', 1, 'works-yard')]);
  s.always('Boats', [at(600), every(200), owns(GREY, 'shipyard', '>=', 1), owns(GREY, 'destroyer', '<=', 1)], [spawn(GREY, 'destroyer', 1, 'grey-water')]);

  s.once('Marshal lost', [none(YOU, 'champion')], lose('Marshal Thorne has fallen.'));
  s.once('Captain lost', [none(YOU, 'captain')], lose('Captain Halloway has fallen.'));
  s.once('Town lost', [none(YOU, 'buildings'), none(YOU, 'peasant')], lose('The town is lost.'));

  return s.scenario({
    name: 'The Lid',
    season: 'winter',
    elimination: false,
    players: [
      { name: 'Shore Guard', faction: 'human', team: 0, controller: 'human', gold: 1200, wood: 900, oil: 300 },
      { name: 'Drowned Clans', faction: 'orc', team: 0, controller: 'ai', difficulty: 'easy', gold: 600, wood: 600, oil: 0, calm: 480 },
      nobody('Nobody'),
      nobody('No one'),
      { ...grey, name: 'The Works' },
    ],
  });
}

export const looseMissions = { l1, l2, l3 };
