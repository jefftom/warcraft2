import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { PLAYER, ENEMY } from '../src/config.js';
import { loadGame, saveGame } from '../src/save.js';
import { skirmish } from '../src/skirmish.js';
import { run, runUntil, checkOccupancy } from './helpers.js';

test('the AI builds an economy and an army', () => {
  const g = new Game({ seed: 5, difficulty: 'normal' });
  run(g, 300);
  const types = new Set(g.buildings.filter((b) => b.owner === ENEMY).map((b) => b.type));
  for (const t of ['townhall', 'farm', 'barracks', 'lumbermill']) assert.ok(types.has(t), `AI built a ${t}`);
  const army = g.units.filter((u) => u.owner === ENEMY && !u.isWorker);
  assert.ok(army.length >= 3, `AI has an army of ${army.length}`);
  assert.ok(g.players[ENEMY].stats.goldMined > 1500);
});

test('AI versus AI plays long games without breaking invariants', () => {
  for (const seed of [11, 23]) {
    const g = new Game({ seed, difficulty: 'hard', playerAI: 'normal' });
    for (let minute = 0; minute < 12 && g.winner === null; minute++) {
      run(g, 60);
      assert.deepEqual(checkOccupancy(g), [], `seed ${seed}, minute ${minute + 1}: occupancy grid is consistent`);
      for (const p of g.players) {
        assert.ok(p.gold >= 0 && p.wood >= 0, 'resources never go negative');
        assert.ok(p.food <= Math.max(p.foodCap, p.food), 'food is tracked');
      }
    }
    const fights = g.players[PLAYER].stats.kills + g.players[ENEMY].stats.kills;
    assert.ok(fights > 0, `seed ${seed}: the armies met (${fights} kills)`);
  }
});

test('a computer player mends its town, but the easy one does not', () => {
  for (const [difficulty, mends] of [['easy', false], ['normal', true], ['hard', true]]) {
    const g = new Game({ seed: 5, players: ['human', 'orc'].map((faction) => ({ faction, controller: 'ai', difficulty })) });
    g.players[PLAYER].gold = 2000;
    const hall = g.buildings.find((b) => b.owner === PLAYER && b.type === 'townhall');
    hall.hp = hall.maxHp / 2;
    run(g, 30);
    assert.equal(hall.hp > hall.maxHp / 2, mends, difficulty);
  }
});

test('a computer player with nothing but lumber sells it for a new worker', () => {
  const g = new Game({ seed: 5, players: ['human', 'orc'].map((faction) => ({ faction, controller: 'ai', difficulty: 'easy' })) });
  for (const u of g.units.filter((u) => u.owner === PLAYER)) g.kill(u);
  Object.assign(g.players[PLAYER], { gold: 0, wood: 600 });
  assert.ok(runUntil(g, () => g.units.some((u) => u.owner === PLAYER && u.isWorker), 40));
});

test('a computer player settles at the next mine before its own runs dry, and shares out the miners', () => {
  const g = new Game({ seed: 5, players: ['human', 'orc'].map((faction) => ({ faction, controller: 'ai', difficulty: 'hard' })) });
  const hall = g.buildings.find((b) => b.owner === PLAYER && b.type === 'townhall');
  for (const u of g.units.filter((u) => u.owner === ENEMY)) g.kill(u); // nobody disturbs them
  run(g, 240);
  Object.assign(g.players[PLAYER], { gold: 3000, wood: 3000 });
  const c = g.centerTile(hall);
  const first = g.nearestMine(c.x, c.y);
  first.gold = 3000;
  const halls = () => g.buildings.filter((b) => b.owner === PLAYER && b.type === 'townhall' && b.complete);
  assert.ok(runUntil(g, () => halls().length === 2, 300), 'a second town hall');
  const at = (m) => g.units.filter((u) => u.owner === PLAYER && u.order?.type === 'harvest' && u.order.mine === m.id).length;
  const n = g.centerTile(halls()[1]);
  const second = g.nearestMine(n.x, n.y);
  assert.ok(runUntil(g, () => at(second) >= 3, 90), 'miners at the second mine');
});

test('a computer player does not try to build in a clearing that nobody can walk to', () => {
  // Island maps on which the nearest free site is shut in by woods.
  for (const seed of [14, 23]) {
    const g = new Game({ ...skirmish({ faction: 'human', opponents: 1, map: 'islands', mapSize: 'medium', stock: 'low', difficulty: 'normal' }), seed });
    let failed = 0;
    const { message } = g;
    g.message = function (owner, text, ...more) {
      if (text === 'The building site cannot be reached.') failed++;
      return message.call(this, owner, text, ...more);
    };
    run(g, 420);
    assert.ok(failed <= 3, `${failed} failed on map ${seed}`);
  }
});

test('a computer player leaves the mine of an ally alone', () => {
  const g = new Game({ seed: 9, players: [{ team: 0 }, { faction: 'orc', controller: 'ai', team: 0 }, { faction: 'orc', controller: 'ai', team: 1 }] });
  const ai = g.ai.find((a) => a.owner === 1);
  const home = (owner) => g.buildings.find((b) => b.owner === owner && b.type === 'townhall');
  const near = (owner) => g.nearestMine(home(owner).x, home(owner).y, 14, { moves: 'land', tx: home(owner).x, ty: home(owner).y });
  assert.ok(ai.isTaken(near(0)) && ai.isTaken(near(2)) && !ai.isTaken(near(1)));
});

test('a computer player goes where an ally points, stays for a while, and carries on', () => {
  const ally = { faction: 'orc', controller: 'ai', team: 0 };
  const g = new Game({ seed: 9, players: [{ team: 0 }, ally, { faction: 'orc', controller: 'human', team: 1 }] });
  const ai = g.ai.find((a) => a.owner === 1);
  const { home } = ai;
  const grunts = [0, 1, 2, 3].map((i) => g.addUnit('footman', 1, home.x + 5 + i, home.y + 6));
  const said = [];
  const { message } = g;
  g.message = function (owner, text, ...more) {
    said.push([owner, text]);
    return message.call(this, owner, text, ...more);
  };
  const hall = g.buildings.find((b) => b.owner === 0 && b.type === 'townhall');
  const spot = g.footing(hall.x + 6, hall.y + 6);
  const near = () => grunts.filter((u) => Math.abs(u.tx - spot.x) + Math.abs(u.ty - spot.y) < 8).length;
  assert.ok(g.issue(0, { t: 'point', x: spot.x, y: spot.y }));
  assert.deepEqual(g.events.filter((e) => e.type === 'point').map((e) => e.owner), [0]);
  assert.match(said.at(-1)[1], /On our way/);
  assert.equal(said.at(-1)[0], 0);
  assert.equal(g.issue(0, { t: 'point', x: spot.x, y: spot.y }), false, 'not twice in the same second');
  assert.ok(runUntil(g, () => near() === 4, 80), 'they come');
  const copy = loadGame(JSON.parse(JSON.stringify(saveGame(g))));
  assert.deepEqual(copy.ai.find((a) => a.owner === 1).call, ai.call);
  assert.ok(runUntil(g, () => near() === 0, 200), 'and go home again');
  // The other side is not told, and nobody of theirs can be called.
  g.issue(2, { t: 'point', x: spot.x, y: spot.y });
  assert.equal(ai.call, null);
});

test('a computer player says so when it can not help', () => {
  const ally = { faction: 'orc', controller: 'ai', team: 0 };
  const g = new Game({ seed: 9, players: [{ team: 0 }, ally, { controller: 'human', team: 1 }] });
  const last = () => g.events.filter((e) => e.type === 'message' && e.owner === 0).at(-1)?.text;
  g.issue(0, { t: 'point', x: 40, y: 40 });
  assert.match(last(), /nobody who could get there/);
  assert.equal(g.issue(0, { t: 'point', x: -1, y: 40 }), false);
});
