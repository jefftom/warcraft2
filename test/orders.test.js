// Mending, patrols and orders that wait for their turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, PLAYER, ENEMY, REPAIR_PRICE, T, TRADE, UNITS } from '../src/config.js';
import { checksum, loadGame, saveGame } from '../src/save.js';
import { field, run, runUntil } from './helpers.js';

const smart = (g, units, x, y, target, more = {}) => g.issue(PLAYER, { t: 'smart', ids: units.map((u) => u.id), x, y, target: target ? target.id : 0, ...more });

function rich(g) {
  Object.assign(g.players[PLAYER], { gold: 5000, wood: 5000, oil: 5000 });
}

test('workers mend a building, at a fair price', () => {
  const { g, x, y } = field();
  rich(g);
  const b = g.addBuilding('barracks', PLAYER, x, y);
  b.hp = b.maxHp / 2;
  const [u, v] = [g.addUnit('peasant', PLAYER, x - 2, y), g.addUnit('peasant', PLAYER, x - 2, y + 1)];
  assert.equal(g.smartKind([u, v], x, y, b), 'repair');
  assert.equal(smart(g, [u, v], x, y, b), 'repair');
  assert.ok(runUntil(g, () => u.isHammering, 5));
  assert.ok(runUntil(g, () => b.hp === b.maxHp, 120));
  run(g, 1);
  assert.ok(u.isIdle() && v.isIdle());
  const { gold, wood } = g.players[PLAYER];
  const { cost } = BUILDINGS.barracks;
  // Two workers each keep a few pennies.
  assert.ok(Math.abs(5000 - gold - (cost.gold * REPAIR_PRICE) / 2) <= 2, `${5000 - gold} gold`);
  assert.ok(Math.abs(5000 - wood - (cost.wood * REPAIR_PRICE) / 2) <= 2, `${5000 - wood} lumber`);
});

test('mending stops when the money is gone, and goes on to the next building when done', () => {
  const { g, x, y } = field();
  const [a, b] = [g.addBuilding('farm', PLAYER, x, y), g.addBuilding('farm', PLAYER, x + 4, y)];
  a.hp = a.maxHp - 6;
  b.hp = b.maxHp - 6;
  const u = g.addUnit('peasant', PLAYER, x - 1, y);
  Object.assign(g.players[PLAYER], { gold: 50, wood: 50 });
  smart(g, [u], x, y, a);
  assert.ok(runUntil(g, () => a.hp === a.maxHp && b.hp === b.maxHp, 60), 'both are mended');
  b.hp = 1;
  Object.assign(g.players[PLAYER], { gold: 0, wood: 0 });
  smart(g, [u], b.x, b.y, b);
  run(g, 20);
  assert.ok(b.hp < 100, 'nothing left to pay with');
  assert.equal(u.order, null);
  assert.equal(g.players[PLAYER].gold, 0);
});

test('siege engines can be mended; soldiers, foes and building sites can not', () => {
  const { g, x, y } = field();
  rich(g);
  const u = g.addUnit('peasant', PLAYER, x, y);
  const engine = g.addUnit('catapult', PLAYER, x + 2, y);
  const man = g.addUnit('footman', PLAYER, x + 3, y);
  const site = g.addBuilding('farm', PLAYER, x, y + 3);
  Object.assign(site, { constructing: true, progress: 0.5, hp: 100 });
  const foe = g.addBuilding('farm', ENEMY, x + 3, y + 3);
  for (const e of [engine, man, foe]) e.hp = 10;
  const mend = (t) => g.issue(PLAYER, { t: 'repair', ids: [u.id], target: t.id });
  assert.equal(mend(man), false);
  assert.equal(mend(site), false);
  assert.equal(mend(foe), false);
  assert.equal(mend(engine), true);
  assert.ok(runUntil(g, () => engine.hp === UNITS.catapult.hp, 60));
});

test('a patrol walks to and fro, and goes on after a fight', () => {
  const { g, x, y } = field();
  const u = g.addUnit('footman', PLAYER, x - 5, y);
  assert.ok(g.issue(PLAYER, { t: 'patrol', ids: [u.id], x: x + 5, y }));
  for (let i = 0; i < 2; i++) {
    assert.ok(runUntil(g, () => u.tx === x + 5, 20));
    assert.ok(runUntil(g, () => u.tx === x - 5, 20));
  }
  const foe = g.addUnit('peasant', ENEMY, x, y + 1);
  foe.peaceful = true;
  assert.ok(runUntil(g, () => foe.dead, 40));
  assert.ok(runUntil(g, () => u.tx === x + 5, 20));
  assert.ok(runUntil(g, () => u.tx === x - 5, 20));
});

test('a patrol to a place out of reach ends quietly', () => {
  const { g, x, y } = field();
  const u = g.addUnit('footman', PLAYER, x, y);
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (i || j) g.addBuilding('tower', ENEMY, x + 4 + i * 2, y + j * 2).def = { ...BUILDINGS.tower, attack: null };
  g.issue(PLAYER, { t: 'patrol', ids: [u.id], x: x + 4, y });
  run(g, 30);
  assert.ok(!u.dead);
});

test('orders given with Shift wait for their turn', () => {
  const { g, x, y } = field();
  const u = g.addUnit('footman', PLAYER, x - 5, y);
  const go = (tx, ty, queue) => smart(g, [u], tx, ty, null, { queue });
  go(x, y - 4, true); // nothing to wait for
  assert.equal(u.order.type, 'move');
  go(x + 5, y, true);
  go(x, y + 4, true);
  assert.equal(u.plans.length, 2);
  const seen = [];
  const corners = [[x, y - 4], [x + 5, y], [x, y + 4]];
  runUntil(g, () => {
    const i = corners.findIndex(([a, b]) => u.tx === a && u.ty === b);
    if (i >= 0 && seen.at(-1) !== i) seen.push(i);
    return u.isIdle();
  }, 60);
  assert.deepEqual(seen, [0, 1, 2]);
  // An order without Shift forgets the rest.
  go(x, y, true);
  go(x + 5, y, true);
  go(x - 5, y, false);
  assert.equal(u.plans.length, 0);
});

test('a worker builds one thing after the other and then goes to work', () => {
  const { g, x, y } = field();
  rich(g);
  const u = g.addUnit('peasant', PLAYER, x, y);
  const mine = g.addBuilding('goldmine', -1, x - 6, y - 2);
  mine.gold = 5000;
  g.addBuilding('townhall', PLAYER, x + 1, y - 6);
  run(g, 1); // a look around
  const build = (bx, by) => g.issue(PLAYER, { t: 'build', ids: [u.id], type: 'farm', x: bx, y: by, queue: true });
  assert.ok(build(x + 2, y + 2));
  assert.ok(build(x - 2, y + 2));
  smart(g, [u], mine.x, mine.y, mine, { queue: true });
  assert.deepEqual([u.order.type, ...u.plans.map((o) => o.type)], ['build', 'build', 'harvest']);
  // Work that never ends is replaced by what is asked for next.
  build(x - 2, y - 1);
  assert.deepEqual([u.order.type, ...u.plans.map((o) => o.type)], ['build', 'build', 'build']);
  smart(g, [u], mine.x, mine.y, mine, { queue: true });
  assert.ok(runUntil(g, () => g.players[PLAYER].gold > 5000 - 3 * BUILDINGS.farm.cost.gold, 120), 'gold comes in');
  assert.equal(g.buildings.filter((b) => b.type === 'farm' && b.complete).length, 3);
});

test('buildings that were only planned are paid back', () => {
  const { g, x, y } = field();
  rich(g);
  const u = g.addUnit('peasant', PLAYER, x, y);
  run(g, 1); // a look around
  for (let i = 0; i < 20; i++) g.issue(PLAYER, { t: 'build', ids: [u.id], type: 'farm', x: x + 2, y: y + 2, queue: true });
  assert.equal(u.plans.length, 12);
  assert.equal(g.players[PLAYER].gold, 5000 - 13 * BUILDINGS.farm.cost.gold);
  g.issue(PLAYER, { t: 'stop', ids: [u.id] });
  assert.equal(g.players[PLAYER].gold, 5000);
  g.issue(PLAYER, { t: 'build', ids: [u.id], type: 'farm', x: x + 2, y: y + 2, queue: true });
  g.issue(PLAYER, { t: 'build', ids: [u.id], type: 'farm', x: x - 2, y: y + 2, queue: true });
  g.kill(u);
  assert.equal(g.players[PLAYER].gold, 5000);
});

test('plans, patrols and hammers survive saving', () => {
  const { g, x, y } = field();
  rich(g);
  const b = g.addBuilding('barracks', PLAYER, x, y);
  b.hp = 200;
  const u = g.addUnit('peasant', PLAYER, x - 2, y);
  const v = g.addUnit('footman', PLAYER, x - 2, y + 2);
  smart(g, [u], x, y, b);
  smart(g, [u], x - 4, y - 4, null, { queue: true });
  g.issue(PLAYER, { t: 'patrol', ids: [v.id], x: x - 5, y: y + 5 });
  run(g, 7);
  const copy = loadGame(JSON.parse(JSON.stringify(saveGame(g))));
  assert.equal(checksum(copy), checksum(g));
  run(g, 40);
  run(copy, 40);
  assert.equal(checksum(copy), checksum(g));
});

test('a town hall buys lumber and oil, in lots', () => {
  const { g, x, y } = field();
  const hall = g.addBuilding('townhall', PLAYER, x, y);
  const p = g.players[PLAYER];
  Object.assign(p, { gold: 0, wood: TRADE.lot + 50, oil: TRADE.lot });
  const sell = (res, id = hall.id, who = PLAYER) => g.issue(who, { t: 'trade', id, res });
  assert.equal(sell('wood'), true);
  assert.equal(sell('wood'), false, 'not enough for another lot');
  assert.deepEqual([p.gold, p.wood], [TRADE.gold.wood, 50]);
  assert.equal(sell('oil'), true);
  assert.deepEqual([p.gold, p.oil], [TRADE.gold.wood + TRADE.gold.oil, 0]);
  Object.assign(p, { wood: 1000 });
  for (const res of ['gold', 'food', 'constructor', undefined, 5]) assert.equal(sell(res), false, String(res));
  assert.equal(sell('wood', hall.id, ENEMY), false, 'not with other people\'s goods');
  assert.equal(sell('wood', g.addBuilding('farm', PLAYER, x + 6, y).id), false);
  hall.constructing = true;
  assert.equal(sell('wood'), false);
});

test('a town hall sells lumber too, but dear, and no oil', () => {
  const { g, x, y } = field();
  const hall = g.addBuilding('townhall', PLAYER, x, y);
  const p = g.players[PLAYER];
  Object.assign(p, { gold: TRADE.price.wood + 5, wood: 3, oil: 0 });
  const buy = (res) => g.issue(PLAYER, { t: 'trade', id: hall.id, res, buy: true });
  assert.equal(buy('wood'), true);
  assert.deepEqual([p.gold, p.wood], [5, TRADE.lot + 3]);
  assert.equal(buy('wood'), false, 'too poor');
  p.gold = 9999;
  for (const res of ['oil', 'gold', 'constructor', undefined]) assert.equal(buy(res), false, String(res));
  assert.ok(TRADE.price.wood > TRADE.gold.wood, 'nobody gets rich by it');
});

test('a computer player without a tree left buys its lumber', () => {
  const { g, x, y } = field();
  g.addAI(PLAYER, 'normal');
  g.addBuilding('townhall', PLAYER, x, y);
  g.map.tiles.forEach((t, i) => t === T.TREE && (g.map.tiles[i] = T.STUMP));
  Object.assign(g.players[PLAYER], { gold: 5000, wood: 0 });
  assert.ok(runUntil(g, () => g.players[PLAYER].stats.built > 0 || g.buildings.some((b) => b.owner === PLAYER && b.type !== 'townhall'), 120));
});

test('mending costs the same however often the order is given', () => {
  const { g, x, y } = field();
  rich(g);
  const b = g.addBuilding('barracks', PLAYER, x, y);
  b.hp = b.maxHp / 2;
  const u = g.addUnit('peasant', PLAYER, x - 1, y);
  let { hp } = b;
  while (b.hp < b.maxHp && g.time < 200) {
    if (!u.order || b.hp !== hp) smart(g, [u], x, y, b);
    hp = b.hp;
    run(g, 1 / 60);
  }
  const price = (BUILDINGS.barracks.cost.gold * REPAIR_PRICE) / 2;
  assert.ok(b.hp === b.maxHp && Math.abs(5000 - g.players[PLAYER].gold - price) <= 2, `${5000 - g.players[PLAYER].gold} gold`);
});

test('a patrol that waits for its turn goes to and fro from where it begins', () => {
  const { g, x, y } = field();
  const u = g.addUnit('footman', PLAYER, x, y);
  g.issue(PLAYER, { t: 'move', ids: [u.id], x: x + 5, y });
  g.issue(PLAYER, { t: 'patrol', ids: [u.id], x: x + 5, y: y + 5, queue: true });
  assert.ok(runUntil(g, () => u.ty === y + 5, 30));
  assert.ok(runUntil(g, () => u.ty === y, 30));
  assert.equal(u.tx, x + 5);
});
