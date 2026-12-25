import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, ENEMY, FACTIONS, PLAYER, UNITS } from '../src/config.js';
import { checksum, loadGame, saveGame } from '../src/save.js';
import { Game } from '../src/game.js';
import { field, run, runUntil } from './helpers.js';

const rich = (g, owner = PLAYER) => Object.assign(g.players[owner], { gold: 5000, wood: 5000 });
const armed = (g, owner, x, y) => {
  const t = g.addBuilding('tower', owner, x, y);
  t.promote();
  return t;
};

test('a tower gets a gun once there is a foundry', () => {
  const { g, x, y } = field();
  rich(g);
  const tower = g.addBuilding('tower', PLAYER, x - 3, y);
  assert.equal(g.issue(PLAYER, { t: 'keep', id: tower.id }), false, 'needs a foundry');
  g.addBuilding('foundry', PLAYER, x + 3, y);
  assert.equal(g.issue(ENEMY, { t: 'keep', id: tower.id }), false);
  tower.hp -= 50;
  assert.ok(g.issue(PLAYER, { t: 'keep', id: tower.id }));
  assert.equal(g.players[PLAYER].gold, 5000 - BUILDINGS.tower.keep.cost.gold);
  assert.ok(runUntil(g, () => tower.tier === 2, 60));
  assert.equal(tower.def.name, 'Cannon Tower');
  assert.equal(tower.maxHp - tower.hp, 50, 'the damage stays');
  assert.equal(g.issue(PLAYER, { t: 'keep', id: tower.id }), false, 'there is nothing after it');
  const again = loadGame(JSON.parse(JSON.stringify(saveGame(g))));
  assert.equal(checksum(again), checksum(g));
  assert.equal(again.get(tower.id).def.name, 'Cannon Tower');
  assert.equal(FACTIONS.orc.buildings.tower.keep.name, 'Boom Tower');
});

test('a gun tower is no keep', () => {
  const { g, x, y } = field();
  armed(g, PLAYER, x - 3, y);
  assert.ok(!g.requirementsMet(PLAYER, ['keep']));
  g.addBuilding('townhall', PLAYER, x + 2, y).promote();
  assert.ok(g.requirementsMet(PLAYER, ['keep']));
});

test('where there is no foundry to be had, nobody is offered a gun', () => {
  const { g, x, y } = field();
  const tower = g.addBuilding('tower', PLAYER, x - 3, y);
  assert.ok(!g.keepLocked(tower));
  g.players[PLAYER].locked = ['foundry'];
  assert.ok(g.keepLocked(tower));
});

test('its shells hit everybody near, but nobody of its own side and nobody in the air', () => {
  const { g, x, y } = field();
  armed(g, PLAYER, x - 3, y);
  const crowd = [[2, 0], [2, 1], [3, 0]].map(([i, j]) => g.addUnit('footman', ENEMY, x + i, y + j));
  const friend = g.addUnit('footman', PLAYER, x + 3, y + 1);
  for (const u of [...crowd, friend]) u.peaceful = true;
  const full = UNITS.footman.hp;
  assert.ok(runUntil(g, () => crowd.every((u) => u.hp < full), 12));
  assert.equal(friend.hp, friend.maxHp);

  const { g: h, x: hx, y: hy } = field();
  const tower = armed(h, PLAYER, hx - 3, hy);
  const flyer = h.addUnit('flyer', ENEMY, hx + 1, hy);
  flyer.peaceful = true;
  run(h, 8);
  assert.equal(flyer.hp, flyer.maxHp);
  assert.equal(tower.target, 0);
});

test('a tower that gets a gun lets go of the flyer it was shooting at', () => {
  const { g, x, y } = field();
  const tower = g.addBuilding('tower', PLAYER, x - 3, y);
  const flyer = g.addUnit('flyer', ENEMY, x + 1, y);
  flyer.peaceful = true;
  assert.ok(runUntil(g, () => flyer.hp < flyer.maxHp, 5));
  tower.promote();
  run(g, 1); // bolts that were on their way
  const { hp } = flyer;
  run(g, 6);
  assert.equal(flyer.hp, hp);
});

test('a computer player with money to spare arms its towers, but keeps one that can shoot at flyers', () => {
  const g = new Game({ seed: 7, difficulty: 'hard' });
  const hall = g.buildings.find((b) => b.owner === ENEMY && b.type === 'townhall');
  for (const [type, i, j] of [['foundry', 0, 6], ['tower', -4, 0], ['tower', -4, 3], ['tower', 6, 0]]) g.addBuilding(type, ENEMY, hall.x + i, hall.y + j);
  for (let i = 0; i < 12; i++) g.addUnit('footman', ENEMY, hall.x + (i % 6), hall.y - 2 - Math.floor(i / 6));
  const towers = g.buildings.filter((b) => b.type === 'tower');
  for (let i = 0; i < 12; i++) {
    rich(g, ENEMY);
    run(g, 10);
  }
  assert.equal(towers.filter((b) => b.tier === 2).length, 2);
});
