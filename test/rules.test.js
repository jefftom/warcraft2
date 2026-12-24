// Things that once went wrong in the rules and must not again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { run, runUntil } from './helpers.js';

const rich = () => new Game({ seed: 5, revealMap: true, players: [{ controller: 'human', gold: 5000, wood: 5000 }, { controller: 'idle' }] });

/** The first place near player 0's start where `type` can stand. */
function siteFor(g, type, unit) {
  for (let r = 5; r < 24; r++) {
    for (let y = g.starts[0].y - r; y <= g.starts[0].y + r; y++) {
      for (let x = g.starts[0].x - r; x <= g.starts[0].x + r; x++) if (g.canPlace(type, 0, x, y, unit).ok) return { x, y };
    }
  }
  throw new Error(`no room for a ${type}`);
}

function put(g, type, owner, x, y) {
  const spot = g.findFreeTileAround({ x, y, w: 1, h: 1 }, x, y, 8);
  return g.addUnit(type, owner, spot.x, spot.y);
}

test('towers and units on hold stop shooting when peace is made', () => {
  const g = rich();
  const site = siteFor(g, 'tower');
  const tower = g.addBuilding('tower', 0, site.x, site.y);
  const guest = put(g, 'knight', 1, tower.x + 3, tower.y + 1);
  guest.peaceful = true;
  guest.hp = guest.maxHp = 5000;
  guest.setOrder(g, { type: 'hold', target: 0 });
  const archer = put(g, 'archer', 0, guest.tx + 1, guest.ty + 1);
  archer.setOrder(g, { type: 'hold', target: 0 });
  assert.ok(runUntil(g, () => tower.target === guest.id && archer.order.target === guest.id, 10), 'both open fire');
  g.players[1].team = g.players[0].team;
  run(g, 2); // what is in the air still lands
  const { hp } = guest;
  run(g, 10);
  assert.equal(guest.hp, hp);
});

test('a builder killed on the way gives the money back', () => {
  const g = rich();
  const u = g.units.find((x) => x.owner === 0);
  const { gold, wood } = g.players[0];
  assert.ok(g.issue(0, { t: 'build', ids: [u.id], type: 'barracks', ...siteFor(g, 'barracks', u) }));
  assert.ok(g.players[0].gold < gold);
  g.kill(u, 1);
  assert.deepEqual([g.players[0].gold, g.players[0].wood], [gold, wood]);
});

test('finishing a building does not mend what was knocked out of it', () => {
  const g = rich();
  const u = g.units.find((x) => x.owner === 0);
  const site = siteFor(g, 'farm', u);
  const farm = g.startConstruction(u, 'farm', site.x, site.y);
  assert.ok(runUntil(g, () => farm.progress > 0.95, 60));
  farm.hp = 20;
  assert.ok(runUntil(g, () => !farm.constructing, 10));
  assert.ok(farm.hp < farm.maxHp * 0.2, `${farm.hp} of ${farm.maxHp}`);
  const whole = g.startConstruction(u, 'farm', ...Object.values(siteFor(g, 'farm', u)));
  assert.ok(runUntil(g, () => !whole.constructing, 60));
  assert.equal(whole.hp, whole.maxHp);
});

test('allies see for each other, enemies do not', () => {
  const g = new Game({ seed: 5, mapSize: 96, players: [0, 1, 0].map((team) => ({ team, controller: 'human' })) });
  run(g, 1);
  const seen = (player, by) => g.fogs[player].isVisible(g.starts[by].x + 1, g.starts[by].y + 1);
  assert.ok(seen(0, 2) && seen(2, 0));
  assert.ok(!seen(0, 1) && !seen(1, 0) && !seen(1, 2));
});

test('a flood drowns whoever is inside a building, and a ferry that changes sides takes its passengers along', () => {
  const g = rich();
  const mine = g.nearestMine(g.starts[0].x, g.starts[0].y);
  const men = g.units.filter((u) => u.owner === 0);
  g.issue(0, { t: 'gold', ids: men.map((u) => u.id), target: mine.id });
  assert.ok(runUntil(g, () => men.some((u) => u.hidden), 60));
  const [diver] = men.filter((u) => u.hidden);
  g.flood({ x: mine.x - 1, y: mine.y - 1, w: mine.size + 2, h: mine.size + 2 });
  assert.ok(diver.dead);

  const sea = new Game({ seed: 3, map: 'islands', mapSize: 96, players: [{ controller: 'idle' }, { controller: 'idle' }] });
  const spot = sea.findFreeTileAround({ x: 1, y: 1, w: 1, h: 1 }, 1, 1, 8, 'sea');
  const ferry = sea.addUnit('transport', 0, spot.x, spot.y);
  const guest = put(sea, 'footman', 0, sea.starts[0].x, sea.starts[0].y);
  sea.board(guest, ferry);
  sea.elimination = false;
  // The trigger's own code; an ordinary game has no triggers.
  return import('../src/triggers.js').then(({ Triggers }) => {
    Triggers.prototype.join.call({ game: sea }, ferry, 1);
    sea.cleanup();
    const taken = sea.units.find((u) => u.isTransport);
    assert.deepEqual([taken.owner, taken.cargo, guest.owner, guest.inside], [1, [guest.id], 1, taken.id]);
  });
});

test('orders with odd names or lists for names are turned down', () => {
  const g = rich();
  const u = g.units.find((x) => x.owner === 0);
  const hall = g.buildings.find((b) => b.owner === 0);
  const site = siteFor(g, 'farm', u);
  for (const cmd of [
    { t: { toString: 1, valueOf: 1 } },
    { t: ['move'], ids: [u.id], x: 5, y: 5 },
    { t: 'build', ids: [u.id], type: ['farm'], ...site },
    { t: 'build', ids: [u.id], type: { toString: 1, valueOf: 1 }, ...site },
    { t: 'train', id: hall.id, type: ['peasant'] },
    { t: 'constructor' },
    null,
  ]) assert.equal(g.issue(0, cmd), false);
  assert.equal(g.issue(0, { t: 'train', id: hall.id, type: 'peasant' }), true);
});

test('every random map joins the bases by land, and every island map keeps them apart', () => {
  const start = (g, i) => g.units.find((u) => u.owner === i);
  for (const seed of [1, 128, 145]) {
    const g = new Game({ seed, mapSize: 80, players: [{ controller: 'idle' }, { controller: 'idle' }] });
    assert.ok(g.onFoot(start(g, 0).tx, start(g, 0).ty)[start(g, 1).ty * 80 + start(g, 1).tx], `seed ${seed}`);
  }
  for (let seed = 1; seed <= 12; seed++) {
    const g = new Game({ seed, map: 'islands', mapSize: 96, players: [{ controller: 'idle' }, { controller: 'idle' }] });
    assert.notEqual(g.map.region(start(g, 0).tx, start(g, 0).ty), g.map.region(start(g, 1).tx, start(g, 1).ty), `seed ${seed}`);
  }
});

test('the computer recovers from a raid that leaves it two workers and no farm', () => {
  const g = new Game({ seed: 11, difficulty: 'hard' });
  g.players[0].controller = 'idle';
  for (const b of g.buildings) if (b.owner === 0) b.invincible = true;
  run(g, 240);
  for (const b of [...g.buildings]) if (b.owner === 1 && b.type === 'farm') g.kill(b, 0);
  g.units.filter((u) => u.owner === 1 && u.isWorker).slice(2).forEach((u) => g.kill(u, 0));
  run(g, 400);
  const workers = g.units.filter((u) => u.owner === 1 && u.isWorker).length;
  assert.ok(workers >= 6, `${workers} workers`);
});
