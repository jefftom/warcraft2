// Powder barrows: one trip, one bang.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLAYER, ENEMY, T, UNITS } from '../src/config.js';
import { checksum, loadGame, saveGame } from '../src/save.js';
import { field, run, runUntil } from './helpers.js';

const ids = (...units) => units.map((u) => u.id);

test('a powder barrow blows up what it is sent at, and itself', () => {
  const { g, x, y } = field();
  const farm = g.addBuilding('farm', ENEMY, x + 3, y);
  const own = g.addBuilding('farm', PLAYER, x + 3, y + 3);
  const [guard, far] = [g.addUnit('footman', ENEMY, x + 2, y), g.addUnit('peasant', ENEMY, x + 5, y - 3)];
  const friend = g.addUnit('peasant', PLAYER, x + 1, y + 2);
  far.peaceful = true;
  guard.peaceful = true;
  const u = g.addUnit('barrow', PLAYER, x - 3, y + 1);
  g.issue(PLAYER, { t: 'attack', ids: ids(u), target: farm.id });
  assert.ok(runUntil(g, () => u.dead, 15));
  assert.ok(farm.dead || farm.hp < farm.maxHp * 0.6, `${farm.hp} left`);
  assert.equal(own.hp, own.maxHp);
  assert.ok(guard.dead || guard.hp < guard.maxHp / 2);
  assert.equal(far.hp, far.maxHp);
  assert.equal(friend.hp, friend.maxHp);
  assert.equal(g.players[PLAYER].stats.unitsLost, 1);
  assert.equal(g.effects.some((e) => e.type === 'corpse' && e.unitType === 'barrow'), false, 'nothing is left of it');
});

test('it waits to be told where to go off', () => {
  const { g, x, y } = field();
  const [u, v] = [g.addUnit('barrow', PLAYER, x, y), g.addUnit('barrow', PLAYER, x, y + 2)];
  const foe = g.addUnit('peasant', ENEMY, x + 3, y);
  foe.peaceful = true;
  g.issue(PLAYER, { t: 'hold', ids: ids(v) });
  run(g, 5);
  assert.ok(!u.dead && !v.dead && u.isIdle(), 'an enemy close by is not enough');
  g.issue(PLAYER, { t: 'move', ids: ids(u), x: x + 5, y, attack: true });
  run(g, 6);
  assert.ok(!u.dead && u.tx === x + 5);
  g.applyHit(u, { damage: 0, pierce: 1 }, foe.id, ENEMY);
  run(g, 2);
  assert.ok(!u.dead && u.isIdle(), 'nor is being hit');
});

test('it opens a way through woods and rocks', () => {
  const { g, x, y } = field();
  // A wall three deep, with nothing but the bang to get through it.
  for (let i = 0; i < g.map.h; i++) {
    g.map.set(x + 3, i, T.ROCK);
    g.map.set(x + 4, i, T.TREE);
    g.map.set(x + 5, i, T.TREE);
  }
  const scout = g.addUnit('footman', PLAYER, x, y + 2);
  assert.equal(g.canReach(scout, { x: x + 7, y, w: 1, h: 1 }), false);
  const [u, v] = [g.addUnit('barrow', PLAYER, x, y), g.addUnit('barrow', PLAYER, x - 2, y)];
  assert.equal(g.issue(PLAYER, { t: 'blast', ids: ids(u, v, scout), x: x + 3, y }), true);
  assert.equal(u.order.type, 'blast');
  assert.equal(v.order, null, 'one is enough for one place');
  assert.equal(scout.order, null);
  assert.equal(g.issue(PLAYER, { t: 'blast', ids: ids(u, v), x: x + 5, y }), true);
  assert.equal(v.order.type, 'blast', 'the next click sends the next one');
  assert.ok(runUntil(g, () => u.dead, 20));
  assert.deepEqual([3, 4, 5].map((d) => g.map.get(x + d, y)), [T.DIRT, T.STUMP, T.TREE]);
  g.issue(PLAYER, { t: 'blast', ids: ids(v), x: x + 5, y });
  assert.ok(runUntil(g, () => v.dead, 20));
  g.issue(PLAYER, { t: 'move', ids: ids(scout), x: x + 7, y });
  assert.ok(runUntil(g, () => scout.tx === x + 7, 15), 'the way is open');
});

test('aimed at the middle of a thick wall, it takes the edge', () => {
  const { g, x, y } = field();
  for (let i = 0; i < g.map.h; i++) for (let d = 3; d < 8; d++) g.map.set(x + d, i, T.ROCK);
  const u = g.addUnit('barrow', PLAYER, x, y);
  g.issue(PLAYER, { t: 'blast', ids: ids(u), x: x + 5, y });
  assert.ok(runUntil(g, () => u.dead, 20));
  assert.deepEqual([3, 4, 5].map((d) => g.map.get(x + d, y)), [T.DIRT, T.DIRT, T.ROCK]);
  // Open ground beyond it is no reason to go off.
  const v = g.addUnit('barrow', PLAYER, x, y);
  g.issue(PLAYER, { t: 'blast', ids: ids(v), x: x + 20, y });
  run(g, 15);
  assert.ok(!v.dead && v.isIdle());
});

test('a click on the far side of a wall means the wall, not the way around it', () => {
  const { g, x, y } = field();
  for (let i = -12; i <= 12; i++) for (const d of [3, 4]) g.map.set(x + d, y + i, T.ROCK);
  const u = g.addUnit('barrow', PLAYER, x, y);
  g.issue(PLAYER, { t: 'blast', ids: ids(u), x: x + 4, y });
  assert.ok(runUntil(g, () => u.dead, 8));
  assert.deepEqual([3, 4].map((d) => g.map.get(x + d, y)), [T.DIRT, T.DIRT]);
});

test('orders for barrows are checked, and survive a saved game', () => {
  const { g, x, y } = field();
  const u = g.addUnit('barrow', PLAYER, x, y);
  assert.equal(g.issue(ENEMY, { t: 'blast', ids: ids(u), x, y }), false);
  assert.equal(g.issue(PLAYER, { t: 'blast', ids: ids(u), x: -1, y }), false);
  assert.equal(g.issue(PLAYER, { t: 'blast', ids: ids(u), x: x + 4, y }), true);
  run(g, 0.5);
  const copy = loadGame(JSON.parse(JSON.stringify(saveGame(g))));
  assert.equal(checksum(copy), checksum(g));
  for (const it of [g, copy]) run(it, 5);
  assert.equal(checksum(copy), checksum(g));
  assert.ok(u.dead);
});

test('both sides can train them, once there is a foundry', () => {
  for (const owner of [PLAYER, ENEMY]) {
    const { g, x, y } = field();
    Object.assign(g.players[owner], { gold: 1000, wood: 1000 });
    const b = g.addBuilding('barracks', owner, x, y);
    g.addBuilding('farm', owner, x + 4, y);
    assert.match(g.refuseTrain(b, 'barrow')[0], owner === PLAYER ? /Foundry/ : /Smelter/);
    g.addBuilding('foundry', owner, x - 4, y);
    assert.equal(g.issue(owner, { t: 'train', id: b.id, type: 'barrow' }), true);
    assert.ok(runUntil(g, () => g.units.some((u) => u.type === 'barrow'), UNITS.barrow.time + 3));
  }
});
