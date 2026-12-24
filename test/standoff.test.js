// Battles must come to an end: nobody stands in the way forever, and computer
// players neither forget their army nor wait for what will never come.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { ADRIFT, T } from '../src/config.js';
import { packBytes } from '../src/pack.js';
import { checksum, loadGame, saveGame } from '../src/save.js';
import { checkScenario } from '../src/scenario.js';
import { checkOccupancy, run, runUntil } from './helpers.js';

const SIZE = 48;
const at = (type, owner, x, y, more = {}) => ({ type, owner, x, y, ...more });
const of = (g, type, owner = 0) => g.units.filter((u) => u.type === type && u.owner === owner && !u.dead);

/** A map painted by `paint(set)`, on grass or whatever `ground` is. */
function land(entities, { paint, ground = T.GRASS, players, ...rest } = {}) {
  const tiles = new Uint8Array(SIZE * SIZE).fill(ground);
  paint?.((x, y, w, h, type) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) tiles[j * SIZE + i] = type;
  });
  const { scenario } = checkScenario({
    format: 1,
    name: 'Standoff',
    size: SIZE,
    tiles: packBytes(tiles),
    players: players || [{ controller: 'human' }, { controller: 'idle', faction: 'orc', team: 1 }],
    entities,
    reveal: true,
    ...rest,
  });
  return new Game({ scenario, seed: 1 });
}

test('two groups that meet in a narrow pass get by each other', () => {
  const west = [0, 1, 2, 3, 4].map((i) => at('footman', 0, 8 + (i % 2), 18 + i));
  const east = [0, 1, 2, 3, 4].map((i) => at('footman', 0, 38 + (i % 2), 18 + i));
  const g = land([...west, ...east, at('farm', 1, 2, 44)], { paint: (set) => (set(14, 0, 20, 20, T.ROCK), set(14, 21, 20, 27, T.ROCK)) });
  const men = of(g, 'footman');
  const left = men.filter((u) => u.tx < 20);
  const right = men.filter((u) => u.tx > 20);
  g.commandMove(left, 40, 20);
  g.commandMove(right, 6, 20);
  assert.ok(runUntil(g, () => left.every((u) => u.tx > 33) && right.every((u) => u.tx < 14), 60), men.map((u) => `${u.tx},${u.ty}`).join(' '));
  assert.deepEqual(checkOccupancy(g), []);
});

test('a ring of units that wait for each other moves on', () => {
  // Four men on four tiles, each of whom wants to be where the next one stands.
  const spots = [[20, 20], [21, 20], [21, 21], [20, 21]];
  const g = land([...spots.map(([x, y]) => at('footman', 0, x, y)), at('farm', 1, 2, 44)], {
    ground: T.ROCK,
    paint: (set) => (set(20, 20, 2, 2, T.GRASS), set(0, 42, 8, 6, T.GRASS)),
  });
  const men = spots.map(([x, y]) => g.unitAt(x, y));
  men.forEach((u, i) => g.commandMove([u], ...spots[(i + 1) % 4]));
  run(g, 4);
  assert.deepEqual(men.map((u) => [u.tx, u.ty]), [1, 2, 3, 0].map((i) => spots[i]));
  assert.deepEqual(checkOccupancy(g), []);
});

const LAKE = { ground: T.WATER, paint: (set) => (set(0, 0, 16, SIZE, T.GRASS), set(32, 0, 16, SIZE, T.GRASS)) };

test('a fleet without a home gives up after a while', () => {
  const g = land([at('farm', 0, 4, 4), at('farm', 1, 40, 40), at('destroyer', 1, 24, 24)], LAKE);
  g.players[0].controller = 'idle';
  run(g, 2);
  g.kill(g.buildings.find((b) => b.owner === 1));
  let told = 0;
  for (let i = 0; i < 60 * (ADRIFT - 5); i++) {
    g.update(1 / 60);
    told += g.events.filter((e) => e.type === 'adrift' && e.owner === 1).length;
    g.events.length = 0;
  }
  assert.equal(told, 1, 'everybody is told, once');
  assert.equal(g.winner, null);
  run(g, 10);
  assert.equal(g.winner, 0);
});

test('a loaded ferry is not a lost war, nor is a fleet that never had a home', () => {
  const g = land([at('farm', 0, 4, 4), at('transport', 1, 24, 24, { cargo: ['footman'] }), at('footman', 1, 32, 24)], LAKE);
  const [ferry] = of(g, 'transport', 1);
  g.commandBoard(of(g, 'footman', 1), ferry);
  assert.ok(runUntil(g, () => ferry.cargo.length === 1, 30));
  run(g, ADRIFT + 10);
  assert.equal(g.winner, null);
  g.kill(ferry); // and whoever is aboard
  run(g, 1);
  assert.equal(g.winner, 0);
  const sea = land([at('destroyer', 0, 18, 2), at('destroyer', 1, 30, 44)], LAKE);
  run(sea, ADRIFT + 10);
  assert.equal(sea.winner, null);
});

test('computer players on a cramped island find room for a mill and a shipyard', () => {
  const g = new Game({ seed: 11, map: 'islands', players: ['human', 'orc'].map((faction) => ({ faction, controller: 'ai', difficulty: 'hard' })) });
  const yards = () => g.buildings.filter((b) => b.type === 'shipyard').length;
  assert.ok(runUntil(g, () => yards() === 2, 420), 'both have one');
});

test('against a flyer over the next island, defenders go to what it is after', () => {
  const g = land([at('townhall', 0, 8, 20), at('farm', 0, 13, 22), ...[0, 1, 2, 3].map((i) => at('footman', 0, 4 + i, 28)), at('flyer', 1, 20, 23), at('farm', 1, 40, 40)], {
    ...LAKE,
    paint: (set) => (LAKE.paint(set), set(19, 22, 3, 3, T.GRASS)),
  });
  g.addAI(0, 'hard');
  of(g, 'flyer', 1)[0].setOrder(g, { type: 'hold' });
  run(g, 3);
  const men = of(g, 'footman');
  assert.ok(men.some((u) => u.order?.type === 'attackMove'), 'they are on the way');
  for (const { order } of men) if (order?.x !== undefined) assert.equal(g.map.region(order.x, order.y), g.map.region(8, 28), `${order.type} to ${order.x},${order.y}`);
});

test('with nothing left to earn, a computer player goes all in', () => {
  const g = land([at('townhall', 0, 8, 8), ...[0, 1, 2, 3, 4].map((i) => at('peasant', 0, 13, 8 + i)), at('footman', 0, 14, 14), at('farm', 1, 40, 40)], {
    players: [{ controller: 'human', gold: 20, wood: 450 }, { controller: 'idle', faction: 'orc', team: 1 }],
  });
  g.addAI(0, 'normal');
  g.time = 700;
  run(g, 5);
  assert.ok(g.players[0].wood < 200, 'the last lumber is sold');
  assert.ok(runUntil(g, () => g.winner === 0, 400), 'and the farm falls');
});

test('friends of two owners get by each other in a pass, too', () => {
  const west = [0, 1, 2].map((i) => at('footman', 0, 8 + (i % 2), 18 + i));
  const east = [0, 1, 2].map((i) => at('footman', 1, 38 + (i % 2), 18 + i));
  const g = land([...west, ...east, at('farm', 2, 2, 44)], {
    paint: (set) => (set(14, 0, 20, 20, T.ROCK), set(14, 21, 20, 27, T.ROCK)),
    players: [{ controller: 'human', team: 0 }, { controller: 'human', team: 0 }, { controller: 'idle', faction: 'orc', team: 1 }],
  });
  g.commandMove(of(g, 'footman', 0), 40, 20);
  g.commandMove(of(g, 'footman', 1), 6, 20);
  assert.ok(runUntil(g, () => of(g, 'footman', 0).every((u) => u.tx > 33) && of(g, 'footman', 1).every((u) => u.tx < 14), 60));
  assert.deepEqual(checkOccupancy(g), []);
});

test('a worker that waits for a new town hall in a pass does not hold up the others for good', () => {
  // The upper pass is one tile wide, the lower one two.
  const g = land([at('townhall', 0, 2, 18), at('goldmine', -1, 38, 18), at('peasant', 0, 36, 19), ...[0, 1, 2].map((i) => at('footman', 0, 42 + i, 24)), at('farm', 1, 2, 44)], {
    paint: (set) => (set(16, 0, 16, SIZE, T.ROCK), set(16, 19, 16, 1, T.GRASS), set(16, 32, 16, 2, T.GRASS)),
  });
  const [worker] = of(g, 'peasant');
  g.commandHarvestGold([worker], g.buildings.find((b) => b.type === 'goldmine'));
  assert.ok(runUntil(g, () => worker.carry && worker.tx === 24, 60));
  g.kill(g.buildings.find((b) => b.type === 'townhall'));
  g.commandMove(of(g, 'footman'), 6, 24);
  assert.ok(runUntil(g, () => of(g, 'footman').every((u) => u.tx < 14), 60), of(g, 'footman').map((u) => `${u.tx},${u.ty}`).join(' '));
});

test('a computer player with nobody left to send and nothing to live on gives up', () => {
  const start = (more = {}) => {
    const g = land([at('townhall', 0, 2, 2), at('peasant', 0, 8, 8), at('townhall', 1, 40, 40), at('barracks', 1, 34, 40)], {
      players: [{ controller: 'human' }, { controller: 'ai', faction: 'orc', team: 1, gold: 0, wood: 0, ...more }],
      elimination: true,
    });
    g.time = 601;
    run(g, 5);
    return g;
  };
  const g = start();
  assert.equal(g.winner, 0);
  assert.equal(start({ gold: 900 }).winner, null, 'it can still hire a worker');
});

test('a computer player waits for the worker it has paid for, and for the hall that is being built', () => {
  const town = [at('barracks', 0, 10, 4), at('farm', 0, 4, 10), at('goldmine', -1, 4, 14, { gold: 20000 }), at('townhall', 1, 40, 40)];
  const start = (extra, gold, wood) => {
    const g = land([...town, ...extra], { players: [{ controller: 'ai', gold, wood }, { controller: 'human', faction: 'orc', team: 1 }], elimination: true });
    g.time = 660;
    return g;
  };
  const raided = start([at('townhall', 0, 4, 4)], 100, 100);
  assert.ok(runUntil(raided, () => of(raided, 'peasant').length, 30), 'the last gold buys a worker');
  assert.equal(raided.winner, null);
  const razed = start([at('farm', 0, 7, 10), at('peasant', 0, 12, 12)], 450, 300);
  assert.ok(runUntil(razed, () => razed.buildings.some((b) => b.owner === 0 && b.type === 'townhall' && !b.constructing), 100), 'the last worker builds a hall');
  assert.equal(razed.winner, null);
  // With gold to spare, it doesn't go into lumber that is sold again at once.
  const rich = start([at('townhall', 0, 4, 4)], 3000, 100);
  run(rich, 30);
  assert.ok(rich.players[0].gold > 1500, `${rich.players[0].gold} gold left of 3000`);
});

test('a fleet whose home is gone fights on as long as its friends hold land', () => {
  const g = land([at('battleship', 0, 20, 20), at('farm', 1, 42, 42), at('farm', 2, 2, 2)], {
    paint: (set) => set(10, 10, 20, 20, T.WATER),
    players: [{ controller: 'human', team: 0 }, { controller: 'idle', team: 0 }, { controller: 'idle', faction: 'orc', team: 1 }],
    elimination: true,
  });
  g.players[0].ashore = true;
  run(g, ADRIFT + 10);
  assert.equal(g.players[0].defeated, false);
  g.kill(g.buildings.find((b) => b.owner === 1));
  run(g, ADRIFT - 10);
  assert.equal(g.players[0].defeated, false);
  run(g, 20);
  assert.equal(g.winner, 1);
});

test('when its mine runs low, a computer player settles across the water', () => {
  const g = land([
    at('townhall', 0, 4, 20), at('goldmine', -1, 4, 28, { gold: 2000 }), ...Array.from({ length: 9 }, (_, i) => at('peasant', 0, 10, 14 + i)), at('barracks', 0, 2, 12), at('lumbermill', 0, 7, 12), at('farm', 0, 2, 38), at('farm', 0, 5, 38), at('farm', 0, 8, 38),
    at('transport', 0, 20, 22), at('goldmine', -1, 38, 20, { gold: 20000 }), at('farm', 1, 2, 2),
  ], { ...LAKE, paint: (set) => (LAKE.paint(set), set(0, 0, 16, 8, T.WATER), set(1, 1, 5, 5, T.GRASS)), players: [{ controller: 'human', gold: 1500, wood: 900 }, { controller: 'idle', faction: 'orc', team: 1 }] });
  g.addAI(0, 'normal');
  g.time = 420;
  const [ai] = g.ai;
  assert.ok(runUntil(g, () => ai.colony?.phase === 'sail', 90), 'a crew sets sail');
  const copy = loadGame(saveGame(g));
  const colony = (h) => h.buildings.find((b) => b.type === 'townhall' && b.x > 30 && !b.constructing);
  assert.ok(runUntil(g, () => colony(g), 200), 'and builds a town hall');
  assert.ok(runUntil(g, () => g.units.filter((u) => u.isWorker && (u.tx > 30 || u.hidden)).length >= 4 && g.buildings.find((b) => b.gold > 9000).gold < 20000, 60), 'and digs');
  while (copy.tick < g.tick) copy.update(1 / 60);
  assert.equal(checksum(copy), checksum(g));
});

test('a computer player whose settlers are lost at sea starts over at home', () => {
  const g = land([
    at('townhall', 0, 4, 20), at('goldmine', -1, 4, 28, { gold: 2000 }), ...Array.from({ length: 9 }, (_, i) => at('peasant', 0, 10, 14 + i)), at('barracks', 0, 2, 12), at('lumbermill', 0, 7, 12), at('farm', 0, 2, 38), at('farm', 0, 5, 38), at('farm', 0, 8, 38),
    at('transport', 0, 20, 22), at('goldmine', -1, 38, 20, { gold: 20000 }), at('farm', 1, 2, 2),
  ], { ...LAKE, paint: (set) => (LAKE.paint(set), set(0, 0, 16, 8, T.WATER), set(1, 1, 5, 5, T.GRASS)), players: [{ controller: 'human', gold: 1500, wood: 900 }, { controller: 'idle', faction: 'orc', team: 1 }] });
  g.addAI(0, 'normal');
  g.time = 420;
  const [ai] = g.ai;
  assert.ok(runUntil(g, () => ai.colony?.phase === 'sail' && of(g, 'transport')[0].ty !== 22, 90), 'a crew sets sail');
  run(g, 3);
  for (const u of of(g, 'transport')) g.kill(u);
  for (const b of g.buildings) if (b.type === 'shipyard') g.kill(b);
  Object.assign(g.players[0], { gold: 3000, wood: 3000 });
  run(g, 5);
  assert.equal(ai.colony, null);
  const before = g.buildings.filter((b) => b.owner === 0).length;
  run(g, 60);
  assert.ok(g.buildings.filter((b) => b.owner === 0).length > before, 'it builds again');
});
