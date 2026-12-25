import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { BUILDINGS, T, UNITS } from '../src/config.js';
import { packBytes } from '../src/pack.js';
import { checkScenario } from '../src/scenario.js';
import { checksum, loadGame, saveGame } from '../src/save.js';
import { isEntityVisible } from '../src/visibility.js';
import { checkOccupancy, run, runUntil } from './helpers.js';

const SIZE = 48;

// Two shores with a strait between them: land up to x = 15 and from x = 32.
function strait(entities, { players, change, ...rest } = {}) {
  const t = new Uint8Array(SIZE * SIZE).fill(T.WATER);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (x < 16 || x >= 32) t[y * SIZE + x] = T.GRASS;
  change?.((x, y, type) => (t[y * SIZE + x] = type));
  const { scenario } = checkScenario({
    format: 1,
    name: 'Strait',
    size: SIZE,
    tiles: packBytes(t),
    players: players || [{ controller: 'human', gold: 5000, wood: 5000, oil: 0 }, { controller: 'idle', faction: 'orc', team: 1 }],
    entities,
    reveal: true,
    ...rest,
  });
  return new Game({ scenario, seed: 1 });
}

const at = (type, owner, x, y, more = {}) => ({ type, owner, x, y, ...more });
const of = (g, type, owner = 0) => g.units.filter((u) => u.type === type && u.owner === owner && !u.dead);
const squad = (n, x, y, type = 'footman') => Array.from({ length: n }, (_, i) => at(type, 0, x + (i % 6), y + Math.floor(i / 6)));
const EAST = at('farm', 1, 44, 44);

test('ships keep to the water, soldiers to the land, and flyers go anywhere', () => {
  const g = strait([at('destroyer', 0, 18, 10), at('footman', 0, 12, 10), at('flyer', 0, 12, 14), EAST]);
  const [ship] = of(g, 'destroyer');
  const [man] = of(g, 'footman');
  const [bird] = of(g, 'flyer');
  g.issue(0, { t: 'move', ids: [ship.id, man.id, bird.id], x: 40, y: 12 });
  run(g, 20);
  assert.equal(ship.tx, 31, 'the ship stops at the far shore');
  assert.ok(man.tx < 16, 'the soldier stays on this side');
  assert.ok(bird.tx > 36, 'the flyer is across');
  assert.deepEqual(checkOccupancy({ ...g, units: [man], get: (id) => g.get(id) }).filter((p) => /blocked/.test(p)), []);
});

test('a tanker builds a platform on a patch and brings the oil home until it runs dry', () => {
  const g = strait([at('shipyard', 0, 14, 10), at('tanker', 0, 18, 12), at('oilpatch', -1, 22, 10, { oil: 300 }), at('peasant', 0, 5, 5), EAST]);
  const [tanker] = of(g, 'tanker');
  const [patch] = g.buildings.filter((b) => b.type === 'oilpatch');
  assert.match(g.refuseBuild(tanker, 'oilplatform', 25, 20)[0], /oil patch/);
  assert.match(g.refuseBuild(of(g, 'peasant')[0], 'oilplatform', 22, 10)[0], /Can't build/);
  g.issue(0, { t: 'smart', ids: [tanker.id], x: patch.x + 1, y: patch.y + 1, target: patch.id });
  assert.ok(runUntil(g, () => g.buildings.some((b) => b.type === 'oilplatform' && !b.constructing), 120), 'the platform stands');
  assert.ok(runUntil(g, () => g.players[0].oil > 0, 90), 'the tanker goes on to fetch oil by itself');
  assert.ok(runUntil(g, () => !g.buildings.some((b) => b.type === 'oilplatform'), 600), 'the platform closes');
  run(g, 60);
  assert.equal(g.players[0].stats.oilPumped, 300);
  assert.equal(g.players[0].oil, 300);
});

test('a shipyard needs land and water under it, and only ships leave it', () => {
  const g = strait([at('peasant', 0, 12, 20), at('lumbermill', 0, 4, 4), at('barracks', 0, 8, 4), at('farm', 0, 2, 40), EAST]);
  const [worker] = of(g, 'peasant');
  assert.match(g.refuseBuild(worker, 'shipyard', 5, 20)[0], /coast/);
  g.issue(0, { t: 'build', ids: [worker.id], type: 'shipyard', x: 14, y: 20 });
  assert.ok(runUntil(g, () => g.buildings.some((b) => b.type === 'shipyard' && !b.constructing), 150));
  const yard = g.buildings.find((b) => b.type === 'shipyard');
  assert.equal(worker.hidden, false, 'the builder comes out again');
  g.players[0].oil = 1000;
  g.issue(0, { t: 'train', id: yard.id, type: 'tanker' });
  assert.ok(runUntil(g, () => of(g, 'tanker').length === 1, 90));
  const [ship] = of(g, 'tanker');
  assert.ok(g.map.isSea(ship.tx, ship.ty));
});

test('ferries that load side by side all fill up, and everyone gets ashore on the far side', () => {
  const men = squad(18, 4, 20);
  const g = strait([at('transport', 0, 17, 20), at('transport', 0, 17, 21), at('transport', 0, 18, 23), ...men, EAST]);
  const ships = of(g, 'transport');
  const units = of(g, 'footman');
  // Mixed up on purpose: neighbours are sent to different ships.
  ships.forEach((s, i) => g.issue(0, { t: 'board', ids: units.filter((_, k) => k % 3 === i).map((u) => u.id), target: s.id }));
  assert.ok(runUntil(g, () => ships.every((s) => s.cargo.length === 6), 60), `aboard: ${ships.map((s) => s.cargo.length)}`);
  assert.ok(units.every((u) => u.hidden));
  g.issue(0, { t: 'unload', ids: ships.map((s) => s.id), x: 33, y: 24 });
  assert.ok(runUntil(g, () => units.every((u) => !u.hidden), 60), `still aboard: ${ships.map((s) => s.cargo.length)}`);
  assert.ok(units.every((u) => u.tx >= 32));
  assert.deepEqual(checkOccupancy({ ...g, units, map: g.map, get: (id) => g.get(id) }).filter((p) => /blocked/.test(p)), []);
});

test('one passenger can get off while the others stay', () => {
  const g = strait([at('transport', 0, 16, 20), ...squad(4, 11, 20), EAST]);
  const [ship] = of(g, 'transport');
  const men = of(g, 'footman');
  g.issue(0, { t: 'board', ids: men.map((u) => u.id), target: ship.id });
  assert.ok(runUntil(g, () => ship.cargo.length === 4, 30));
  g.issue(0, { t: 'unload', ids: [ship.id], x: ship.tx, y: ship.ty, only: men[2].id });
  run(g, 3);
  assert.deepEqual(men.map((u) => u.hidden), [true, true, false, true]);
});

test('nobody is put ashore where trees shut them in', () => {
  // The whole eastern beach is forest, but for one clearing by the water and a gap further on.
  const g = strait([at('transport', 0, 16, 20), ...squad(3, 11, 20), EAST], {
    change: (set) => {
      for (let y = 0; y < SIZE; y++) for (let x = 32; x < 36; x++) set(x, y, T.TREE);
      set(32, 20, T.GRASS);
      for (let x = 32; x < 36; x++) for (let y = 30; y < 33; y++) set(x, y, T.GRASS);
    },
  });
  const [ship] = of(g, 'transport');
  const men = of(g, 'footman');
  g.issue(0, { t: 'board', ids: men.map((u) => u.id), target: ship.id });
  assert.ok(runUntil(g, () => ship.cargo.length === 3, 30));
  g.issue(0, { t: 'unload', ids: [ship.id], x: 38, y: 20 });
  assert.ok(runUntil(g, () => men.every((u) => !u.hidden), 60));
  assert.ok(men.every((u) => g.roomy(u.tx, u.ty)), men.map((u) => `${u.tx},${u.ty}`).join(' '));
});

test('a sunk ferry takes its passengers with it', () => {
  const g = strait([at('transport', 0, 16, 20), ...squad(4, 11, 20), at('peasant', 0, 2, 2), EAST]);
  const [ship] = of(g, 'transport');
  g.issue(0, { t: 'board', ids: of(g, 'footman').map((u) => u.id), target: ship.id });
  assert.ok(runUntil(g, () => ship.cargo.length === 4, 30));
  g.kill(ship, 1);
  run(g, 1);
  assert.equal(of(g, 'footman').length, 0);
  assert.equal(g.players[0].stats.unitsLost, 5);
});

test('a game saved with people at sea, an ability recovering and oil goes on just the same', () => {
  const g = strait([at('transport', 0, 16, 20), ...squad(4, 11, 20), at('champion', 0, 10, 22), at('destroyer', 0, 20, 25), at('shipyard', 0, 14, 10), at('tanker', 0, 18, 8), at('oilpatch', -1, 22, 10), at('tower', 1, 33, 24)]);
  const [ship] = of(g, 'transport');
  g.issue(0, { t: 'smart', ids: of(g, 'tanker').map((u) => u.id), x: 23, y: 11, target: g.buildings.find((b) => b.type === 'oilpatch').id });
  g.issue(0, { t: 'board', ids: of(g, 'footman').map((u) => u.id), target: ship.id });
  g.issue(0, { t: 'cast', ids: of(g, 'champion').map((u) => u.id), x: 10, y: 22 });
  assert.ok(runUntil(g, () => ship.cargo.length === 4, 30));
  g.issue(0, { t: 'unload', ids: [ship.id], x: 33, y: 28 });
  run(g, 2);
  const copy = loadGame(JSON.parse(JSON.stringify(saveGame(g))));
  for (let i = 0; i < 5; i++) {
    assert.equal(checksum(copy), checksum(g), `after ${i * 10} s`);
    run(g, 10);
    run(copy, 10);
  }
  assert.equal(of(copy, 'champion')[0].recharge, of(g, 'champion')[0].recharge);
});

test('only some weapons reach the sky', () => {
  const g = strait([at('footman', 1, 10, 10), at('archer', 1, 10, 12), at('flyer', 0, 11, 11, { peaceful: true }), at('peasant', 0, 2, 40)]);
  const [bird] = of(g, 'flyer');
  assert.equal(g.canHit(of(g, 'footman', 1)[0], bird), false);
  assert.equal(g.canHit(of(g, 'archer', 1)[0], bird), true);
});

for (const [faction, id] of [['human', 'guard'], ['orc', 'warcry']]) {
  test(`${id}: friends close by get the hero's help, others do not`, () => {
    const g = strait([at('champion', 0, 8, 20), at('footman', 0, 10, 20), at('footman', 0, 8, 40), at('footman', 1, 40, 20)], { players: [{ controller: 'human', faction }, { controller: 'idle', team: 1 }] });
    const [hero] = of(g, 'champion');
    const [near, distant] = of(g, 'footman');
    near.hp = 20;
    assert.ok(g.issue(0, { t: 'cast', ids: [hero.id], x: 0, y: 0 }));
    assert.equal(near.buff.kind, id);
    assert.equal(distant.buff, null);
    assert.equal(near.hp, id === 'guard' ? 50 : 20);
    assert.equal(!!g.issue(0, { t: 'cast', ids: [hero.id], x: 0, y: 0 }), false, 'it has to recover first');
    run(g, 41);
    assert.equal(near.buff, null, 'it wears off');
    assert.equal(hero.recharge, 0);
  });
}

for (const [faction, id] of [['human', 'powder'], ['orc', 'storm']]) {
  test(`${id}: hurts enemies where it lands, from a distance, and nobody else`, () => {
    const g = strait([at('captain', 0, 4, 20), at('footman', 0, 13, 21), at('footman', 1, 13, 20, { peaceful: true }), at('peasant', 1, 40, 40)], { players: [{ controller: 'human', faction }, { controller: 'idle', team: 1 }] });
    const [hero] = of(g, 'captain');
    const [foe] = of(g, 'footman', 1);
    of(g, 'footman')[0].peaceful = true;
    g.issue(0, { t: 'cast', ids: [hero.id], x: 13, y: 20 });
    assert.ok(runUntil(g, () => hero.recharge > 0, 15), 'the hero walks into range and lets go');
    assert.ok(hero.tx < 13);
    assert.ok(foe.dead || foe.hp < foe.maxHp);
    assert.equal(of(g, 'footman')[0].hp, of(g, 'footman')[0].maxHp);
  });
}

test('the sea can take land, with whoever and whatever is on it', () => {
  const g = strait([at('footman', 0, 10, 10), at('footman', 0, 3, 30), at('farm', 0, 8, 8), at('flyer', 0, 9, 11), EAST], {
    regions: [{ name: 'low ground', x: 6, y: 6, w: 10, h: 8 }],
    triggers: [{ name: 'Tide', when: [{ type: 'time', seconds: 2 }], then: [{ type: 'flood', region: 'low ground' }] }],
  });
  run(g, 3);
  assert.ok(g.map.isSea(6, 6) && g.map.isSea(15, 13));
  assert.equal(g.map.isSea(5, 6), false);
  assert.deepEqual(of(g, 'footman').map((u) => u.tx), [3]);
  assert.equal(of(g, 'flyer').length, 1);
  assert.equal(g.buildings.some((b) => b.type === 'farm' && b.owner === 0), false);
  // The water joins the strait, so ships can sail in.
  assert.equal(g.map.region(6, 6), g.map.region(20, 20));
});

test('a map can keep things from being built or trained', () => {
  const g = strait([at('peasant', 0, 8, 20), at('barracks', 0, 3, 3), at('lumbermill', 0, 9, 3), EAST], { players: [{ controller: 'human', gold: 9999, wood: 9999, locked: ['shipyard', 'archer'] }, { controller: 'idle', team: 1 }] });
  assert.match(g.refuseBuild(of(g, 'peasant')[0], 'shipyard', 14, 20)[0], /Not available/);
  assert.match(g.refuseTrain(g.buildings.find((b) => b.type === 'barracks'), 'archer')[0], /Not available/);
});

test('a tanker and a platform alone do not keep a lost war going', () => {
  const g = strait([at('footman', 0, 5, 5), at('tanker', 1, 20, 20), at('oilplatform', 1, 24, 24), at('farm', 1, 40, 40)]);
  run(g, 2);
  assert.equal(g.winner, null);
  g.kill(g.buildings.find((b) => b.type === 'farm'));
  run(g, 2);
  assert.equal(g.winner, 0);
});

test('with scripted rules, the team that is still standing wins when the last person is out', () => {
  const g = strait([at('footman', 0, 5, 5), at('footman', 1, 40, 5), at('footman', 2, 40, 9)], {
    elimination: false,
    players: [{ controller: 'human', team: 0 }, { controller: 'idle', team: 0 }, { controller: 'idle', team: 2 }],
    triggers: [{ name: 'Lost', when: [{ type: 'time', seconds: 1 }], then: [{ type: 'lose', owner: 0 }] }],
  });
  run(g, 2);
  assert.equal(g.winner, 2);
});

test('a crowd marches the whole way instead of giving up behind one another', () => {
  const g = strait([...squad(24, 2, 40), at('farm', 1, 44, 44)]);
  const men = of(g, 'footman');
  g.issue(0, { t: 'move', ids: men.map((u) => u.id), x: 8, y: 4 });
  run(g, 40);
  const far = Math.max(...men.map((u) => Math.max(Math.abs(u.tx - 8), Math.abs(u.ty - 4))));
  assert.ok(far <= 6, `the last one is ${far} tiles away`);
});

test('a crowd waits its turn at a gate instead of walking around half the world', () => {
  // A wall with one gap, and a way around it across two causeways and the other shore.
  const g = strait([...squad(24, 5, 12), at('farm', 1, 44, 24)], {
    change: (set) => {
      for (let x = 0; x < 16; x++) if (x !== 7) set(x, 20, T.ROCK);
      for (let x = 16; x < 32; x++) for (const y of [2, 3, 44, 45]) set(x, y, T.GRASS);
    },
  });
  const men = of(g, 'footman');
  g.issue(0, { t: 'move', ids: men.map((u) => u.id), x: 7, y: 32 });
  let east = 0;
  for (let i = 0; i < 40; i++) {
    run(g, 1);
    east = Math.max(east, ...men.map((u) => u.tx));
  }
  assert.ok(east < 16, `somebody got to x = ${east}`);
  assert.ok(men.every((u) => u.ty > 24), 'everybody is through');
  assert.deepEqual(checkOccupancy(g), []);
});

for (const players of [2, 3, 4]) {
  test(`random islands for ${players}: everyone has an island, gold, timber, a coast and oil`, () => {
    for (let seed = 1; seed <= 4; seed++) {
      const g = new Game({ seed, map: 'islands', mapSize: 96, players: Array.from({ length: players }, () => ({ controller: 'idle' })) });
      const homes = g.players.map((p) => g.homeTile(p.id));
      const regions = homes.map((h) => g.map.region(h.x, h.y));
      assert.equal(new Set(regions).size, players, `seed ${seed}: nobody shares an island`);
      homes.forEach((h, i) => {
        const mine = g.nearestMine(h.x, h.y, 14, { moves: 'land', tx: h.x, ty: h.y });
        assert.ok(mine, `seed ${seed}: player ${i} has gold`);
        let trees = 0;
        let coast = false;
        for (let y = 0; y < 96; y++) {
          for (let x = 0; x < 96; x++) {
            if (g.map.region(x, y) !== regions[i]) continue;
            if (g.map.isTree(x, y)) trees++;
            coast = coast || g.canPlace('shipyard', i, x, y).ok;
          }
        }
        assert.ok(trees >= 80, `seed ${seed}: player ${i} has ${trees} trees`);
        assert.ok(coast, `seed ${seed}: player ${i} has room for a shipyard`);
      });
      assert.ok(g.buildings.filter((b) => b.type === 'oilpatch').length >= players);
    }
  });
}

test('computers fight an island war to its end', () => {
  const g = new Game({ seed: 3, map: 'islands', mapSize: 96, players: ['human', 'orc'].map((faction) => ({ faction, controller: 'ai', difficulty: 'normal' })) });
  assert.ok(runUntil(g, () => g.winner !== null, 2400), 'somebody wins');
  // (Whoever is overrun in the first minutes may not have got to it.)
  assert.ok(g.players[g.winner].stats.oilPumped > 0, 'the winner found oil');
});

test('shipyards build ships and nothing else', () => {
  for (const type of BUILDINGS.shipyard.trains) assert.equal(UNITS[type].moves, 'sea', type);
});

test('a boat under water is hard to see, and hard to hit', () => {
  const g = strait([at('diver', 0, 18, 10), at('farm', 0, 2, 2), at('destroyer', 1, 26, 10), at('tower', 1, 32, 30), at('flyer', 1, 40, 40), EAST]);
  const [boat] = of(g, 'diver');
  const [ship] = of(g, 'destroyer', 1);
  const [bird] = of(g, 'flyer', 1);
  ship.peaceful = true;
  run(g, 1);
  assert.equal(g.makesOut(1, boat), false);
  assert.equal(g.makesOut(0, boat), true, 'its owner always sees it');
  assert.equal(g.issue(1, { t: 'attack', ids: [bird.id], target: boat.id }), false, 'nobody can point at what they cannot see');
  boat.setOrder(g, { type: 'attack', target: ship.id });
  assert.ok(runUntil(g, () => ship.hp < ship.maxHp, 20), 'the torpedo hits');
  // It comes up when it fires, for a moment.
  assert.ok(runUntil(g, () => g.makesOut(1, boat), 10));
  assert.ok(runUntil(g, () => !g.makesOut(1, boat), 10));
  // A tower and a flyer see it even so.
  g.issue(0, { t: 'move', ids: [boat.id], x: 28, y: 30 });
  assert.ok(runUntil(g, () => g.makesOut(1, boat), 30), 'spotted from the tower');
  g.issue(0, { t: 'move', ids: [boat.id], x: 18, y: 10 });
  assert.ok(runUntil(g, () => boat.isIdle() && !g.makesOut(1, boat), 30));
  g.issue(1, { t: 'move', ids: [bird.id], x: 20, y: 14 });
  assert.ok(runUntil(g, () => g.makesOut(1, boat), 30), 'spotted from the air');
  assert.equal(g.issue(1, { t: 'attack', ids: [bird.id], target: boat.id }), true);
});

test('torpedoes sink ships and rigs, and leave the land alone', () => {
  const g = strait([at('diver', 0, 28, 10), at('footman', 1, 32, 10), at('farm', 1, 32, 12), at('transport', 1, 30, 14), at('shipyard', 1, 30, 20), EAST]);
  const [boat] = of(g, 'diver');
  const [man] = of(g, 'footman', 1);
  const [ferry] = of(g, 'transport', 1);
  const yard = g.buildings.find((b) => b.type === 'shipyard');
  const farm = g.buildings.find((b) => b.type === 'farm');
  man.peaceful = true;
  assert.deepEqual([man, farm, ferry, yard].map((e) => g.canHit(boat, e)), [false, false, true, true]);
  assert.ok(runUntil(g, () => ferry.dead, 60), 'it finds the ferry by itself');
  assert.equal(man.hp, man.maxHp);
  assert.equal(farm.hp, farm.maxHp);
  boat.setOrder(g, { type: 'attack', target: yard.id });
  assert.ok(runUntil(g, () => yard.hp < yard.maxHp, 30));
});

test('people see boats under water only where the rules let them', () => {
  const g = strait([at('diver', 1, 20, 10), at('footman', 0, 14, 10), at('farm', 0, 2, 2), EAST]);
  const [boat] = of(g, 'diver', 1);
  boat.peaceful = true;
  run(g, 1);
  assert.equal(isEntityVisible(g, boat), false);
  g.seeAll = true;
  assert.equal(isEntityVisible(g, boat), true, 'in a replay one sees everything');
  g.seeAll = false;
  const spy = g.addUnit('diver', 0, 18, 12);
  spy.peaceful = true;
  run(g, 1);
  assert.equal(isEntityVisible(g, boat), true);
});

test('a ferry with more than one thing to do lands its passengers where it was told', () => {
  const g = strait([at('transport', 0, 16, 20), ...squad(3, 11, 20), EAST]);
  const [ship] = of(g, 'transport');
  const men = of(g, 'footman');
  const order = (o) => g.issue(0, { ids: [ship.id], ...o });
  g.issue(0, { t: 'board', ids: men.map((u) => u.id), target: ship.id });
  assert.ok(runUntil(g, () => ship.cargo.length === 3, 30));
  order({ t: 'move', x: 31, y: 20 });
  order({ t: 'unload', x: 14, y: 20, queue: true }); // back home, where it still is
  assert.ok(runUntil(g, () => ship.tx > 28, 30));
  assert.ok(runUntil(g, () => !ship.cargo.length, 30));
  assert.ok(men.every((u) => !u.hidden && u.tx < 16), men.map((u) => u.tx).join());
});

test('raised bones that fall apart on board leave room for others', () => {
  const g = strait([at('transport', 0, 16, 20), ...squad(6, 10, 20, 'bones'), at('footman', 0, 14, 24), at('farm', 0, 2, 2), EAST]);
  const [ship] = of(g, 'transport');
  g.issue(0, { t: 'board', ids: of(g, 'bones').map((u) => u.id), target: ship.id });
  assert.ok(runUntil(g, () => ship.cargo.length === 6, 20));
  assert.ok(runUntil(g, () => !of(g, 'bones').length, 60));
  assert.deepEqual(ship.cargo, []);
  assert.ok(g.issue(0, { t: 'board', ids: [of(g, 'footman')[0].id], target: ship.id }));
  assert.ok(runUntil(g, () => ship.cargo.length === 1, 20));
});
