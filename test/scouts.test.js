// The unarmed scouts of the air: the balloon and the kite.

import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { T } from '../src/config.js';
import { packBytes } from '../src/pack.js';
import { checkScenario } from '../src/scenario.js';
import { checksum, loadGame, saveGame } from '../src/save.js';
import { run, runUntil } from './helpers.js';

const SIZE = 48;
const at = (type, owner, x, y, more = {}) => ({ type, owner, x, y, ...more });
const of = (g, type, owner = 0) => g.units.filter((u) => u.type === type && u.owner === owner && !u.dead);

// Two shores with a strait between them.
function strait(entities, { rival = 'idle', ...rest } = {}) {
  const t = new Uint8Array(SIZE * SIZE).fill(T.WATER);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (x < 16 || x >= 32) t[y * SIZE + x] = T.GRASS;
  const { scenario } = checkScenario({
    format: 1,
    name: 'Strait',
    size: SIZE,
    tiles: packBytes(t),
    players: [{ controller: 'human', gold: 5000, wood: 5000, oil: 0 }, { controller: rival, faction: 'orc', team: 1, gold: 5000, wood: 5000, oil: 2000 }],
    entities,
    ...rest,
  });
  return new Game({ scenario, seed: 1 });
}

test('a foundry builds a scout, which finds boats under water and never fights', () => {
  const g = strait([at('foundry', 0, 6, 6), at('farm', 0, 2, 2), at('diver', 1, 24, 10), at('footman', 1, 12, 20, { peaceful: true }), at('farm', 1, 40, 40)]);
  const works = g.buildings.find((b) => b.type === 'foundry');
  assert.equal(g.issue(0, { t: 'train', id: works.id, type: 'scout' }), true);
  assert.ok(runUntil(g, () => of(g, 'scout').length, 30));
  const [scout] = of(g, 'scout');
  const [boat] = of(g, 'diver', 1);
  const [man] = of(g, 'footman', 1);
  assert.equal(scout.canAttack(), false);
  assert.equal(g.makesOut(0, boat), false);
  g.issue(0, { t: 'move', ids: [scout.id], x: 20, y: 10 });
  assert.ok(runUntil(g, () => g.makesOut(0, boat), 20), 'seen from above');
  g.issue(0, { t: 'attack', ids: [scout.id], target: man.id });
  run(g, 10);
  assert.equal(man.hp, man.maxHp);
});

test('a scout sent to explore sees the whole map, then stops', () => {
  const g = strait([at('scout', 0, 8, 8), at('scout', 0, 9, 12), at('peasant', 0, 3, 30), at('farm', 0, 2, 2), at('farm', 1, 44, 44)]);
  const scouts = of(g, 'scout');
  const [man] = of(g, 'peasant');
  assert.equal(g.issue(0, { t: 'explore', ids: [man.id] }), false, 'only scouts explore by themselves');
  assert.equal(g.issue(0, { t: 'explore', ids: scouts.map((u) => u.id) }), true);
  run(g, 3);
  const [a, b] = scouts.map((u) => u.order);
  assert.ok((a.x - b.x) ** 2 + (a.y - b.y) ** 2 > 100, 'they split up');
  // The way goes on after loading, just the same.
  const copy = loadGame(JSON.parse(JSON.stringify(saveGame(g))));
  run(g, 5);
  run(copy, 5);
  assert.equal(checksum(copy), checksum(g));
  const unseen = () => g.fogs[0].explored.reduce((n, seen) => n + (seen ? 0 : 1), 0);
  assert.ok(runUntil(g, () => scouts.every((u) => u.isIdle()), 120));
  assert.ok(unseen() < SIZE * SIZE * 0.02, `${unseen()} tiles left`);
});

test('a scout can patrol', () => {
  const g = strait([at('scout', 0, 8, 8), at('farm', 0, 2, 2), at('farm', 1, 44, 44)]);
  const [scout] = of(g, 'scout');
  assert.equal(g.issue(0, { t: 'patrol', ids: [scout.id], x: 20, y: 8 }), true);
  assert.ok(runUntil(g, () => scout.tx >= 19, 10));
  assert.ok(runUntil(g, () => scout.tx <= 9, 10));
});

test("a lone scout doesn't keep a lost war going", () => {
  const g = strait([at('scout', 1, 40, 8), at('footman', 0, 8, 8), at('farm', 0, 2, 2)]);
  assert.ok(runUntil(g, () => g.winner !== null && g.winner !== undefined, 5));
  assert.equal(g.winner, 0);
});

test('a computer player with a fleet gets a scout against boats under water', () => {
  const base = [at('townhall', 1, 38, 8), at('farm', 1, 44, 8), at('barracks', 1, 38, 14), at('lumbermill', 1, 43, 14), at('foundry', 1, 38, 20), at('shipyard', 1, 30, 26), at('destroyer', 1, 28, 20), at('destroyer', 1, 28, 24)];
  const with_ = (type) => strait([...base, at(type, 0, 20, 40), at('farm', 0, 2, 2), at('peasant', 1, 40, 30)], { rival: 'ai', difficulty: 'normal' });
  const g = with_('diver');
  assert.ok(runUntil(g, () => of(g, 'scout', 1).length, 90), 'it trains one');
  run(g, 20);
  assert.equal(of(g, 'scout', 1).length, 1, 'and only one');
  const plain = with_('transport');
  run(plain, 60);
  assert.equal(of(plain, 'scout', 1).length, 0, 'without such boats there is no need');
});

test('a worker mends a scout that hovers nearby', () => {
  const g = strait([at('peasant', 0, 6, 10), at('scout', 0, 10, 10), at('farm', 0, 2, 2), at('farm', 1, 40, 40)]);
  const [man] = of(g, 'peasant');
  const [scout] = of(g, 'scout');
  assert.equal(g.issue(0, { t: 'repair', ids: [man.id], target: scout.id }), false, 'nothing to mend');
  scout.hp = 10;
  assert.equal(g.issue(0, { t: 'repair', ids: [man.id], target: scout.id }), true);
  assert.ok(runUntil(g, () => scout.hp === scout.maxHp, 60));
  assert.ok(g.players[0].gold < 5000 && g.players[0].gold > 4900);
});
