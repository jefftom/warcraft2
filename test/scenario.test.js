import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { STEP, T } from '../src/config.js';
import { packBytes } from '../src/pack.js';
import { checkScenario, SCENARIO_FORMAT } from '../src/scenario.js';
import { checksum, loadGame, saveGame } from '../src/save.js';
import { cannonRun } from '../src/maps/cannon-run.js';
import { lastStand } from '../src/maps/last-stand.js';
import { longNight } from '../src/maps/long-night.js';
import { siege } from '../src/maps/siege.js';

const SIZE = 32;
const grass = () => packBytes(new Uint8Array(SIZE * SIZE).fill(T.GRASS));
const person = { name: 'Me', controller: 'human' };
const map = (extra) => ({ format: SCENARIO_FORMAT, name: 'Test', size: SIZE, tiles: grass(), players: [person], elimination: false, ...extra });
const start = (raw, opts = {}) => {
  const { scenario, problems } = checkScenario(JSON.parse(JSON.stringify(raw)));
  assert.deepEqual(problems, []);
  return new Game({ scenario, seed: 1, ...opts });
};
const run = (g, seconds) => {
  const seen = [];
  for (let i = 0; i < seconds * 60; i++) {
    g.update(STEP);
    seen.push(...g.events.splice(0));
  }
  return seen;
};

test('a scenario puts its terrain, units, buildings and gold on the map', () => {
  const g = start(map({
    players: [{ ...person, faction: 'orc', gold: 70, wood: 30 }, { controller: 'idle' }],
    entities: [
      { type: 'footman', owner: 0, x: 3, y: 4 },
      { type: 'footman', owner: 0, x: 3, y: 4 }, // the tile is taken
      { type: 'townhall', owner: 1, x: 10, y: 10, invincible: true },
      { type: 'goldmine', owner: 1, x: 20, y: 20, gold: 500 },
      { type: 'dragon', owner: 0, x: 1, y: 1 },
      { type: 'footman', owner: 0, x: 99, y: 1 },
    ],
  }));
  assert.equal(g.units.length, 1);
  assert.equal(g.units[0].def.name, 'Grunt');
  assert.deepEqual([g.players[0].gold, g.players[0].wood], [70, 30]);
  assert.equal(g.buildings.length, 2);
  assert.equal(g.buildings.find((b) => b.type === 'goldmine').gold, 500);
  assert.equal(g.buildings.find((b) => b.type === 'townhall').invincible, true);
});

test('files that are not maps are refused, odd values are tidied', () => {
  for (const raw of [null, 7, [], {}, { format: 'x' }, map({ size: 33 }), map({ tiles: 'zz' }), map({ players: [] }), map({ players: [{ controller: 'ai' }] })]) {
    assert.throws(() => checkScenario(raw), Error);
  }
  const { scenario, problems } = checkScenario(map({
    name: 5,
    players: [{ ...person, faction: '__proto__', team: 1e9, gold: -5 }],
    regions: [{ name: 'a', x: -4, y: 30, w: 1e9, h: 1e9 }],
    triggers: [{ when: [{ type: 'constructor' }, { type: 'owns', owner: 44, what: 'toString', op: 'x', count: 'y' }], then: [{ type: 'spawn', region: 'nowhere' }] }],
  }));
  assert.equal(scenario.name, 'Untitled map');
  assert.deepEqual([scenario.players[0].faction, scenario.players[0].gold], ['human', 0]);
  assert.deepEqual(scenario.regions[0], { name: 'a', x: 0, y: 30, w: 32, h: 2 });
  assert.deepEqual(scenario.triggers[0].when, [{ type: 'owns', owner: 0, what: 'any', op: '>=', count: 0 }]);
  assert.equal(problems.length, 2);
  // Checking twice changes nothing.
  assert.deepEqual(checkScenario(scenario).scenario, scenario);
});

test('maps and saved games that call the marshal by the old name still show him', () => {
  const say = (who) => ({ when: [{ type: 'time', seconds: 0 }], then: [{ type: 'talk', to: 'all', who, text: 'Hello.' }] });
  const { scenario } = checkScenario(map({ triggers: [say('edda'), say('nobody')] }));
  assert.deepEqual(scenario.triggers.map((t) => t.then[0].who), ['thorne', 'narrator']);
  const g = start(map({ triggers: [say('thorne')] }));
  g.triggers.list[0].then[0].who = 'edda'; // as an old save has it
  assert.deepEqual(run(g, 2).filter((e) => e.type === 'talk').map((e) => e.who), ['thorne']);
});

test('triggers: once, repeated, per player, counters and texts', () => {
  const g = start(map({
    players: [person, { ...person, name: 'You' }],
    entities: [{ type: 'footman', owner: 0, x: 2, y: 2 }],
    regions: [{ name: 'home-1', x: 1, y: 1, w: 4, h: 4 }, { name: 'home-2', x: 20, y: 20, w: 4, h: 4 }],
    triggers: [
      { name: 'once', when: [{ type: 'time', seconds: 1 }], then: [{ type: 'add', name: 'once', count: 1 }] },
      { name: 'beat', repeat: true, when: [{ type: 'every', seconds: 2 }], then: [{ type: 'add', name: 'beats', count: 1 }] },
      { name: 'home', each: true, when: [{ type: 'unitsIn', owner: 'me', unit: 'any', region: 'home-{p}', op: '>=', count: 1 }], then: [{ type: 'set', name: 'home-{p}', count: 1 }] },
      { name: 'goal', each: true, when: [{ type: 'time', seconds: 0 }], then: [{ type: 'objective', to: 'me', text: '{player}: {home-#}, beats {beats}' }] },
    ],
  }));
  run(g, 9);
  assert.equal(g.triggers.counters.once, 1);
  assert.ok(g.triggers.counters.beats === 4 || g.triggers.counters.beats === 5, `beats ${g.triggers.counters.beats}`);
  assert.equal(g.triggers.counters['home-1'], 1);
  assert.equal(g.triggers.counters['home-2'], undefined);
  assert.match(g.triggers.status(0).text, /^Me: 1, beats [45]$/);
  assert.match(g.triggers.status(1).text, /^You: 0, beats [45]$/);
});

test('triggers: spawn, order, teleport, heal, blast, give, countdown, win', () => {
  const g = start(map({
    players: [person, { controller: 'idle' }],
    entities: [{ type: 'knight', owner: 0, x: 28, y: 28 }],
    regions: [{ name: 'a', x: 2, y: 2, w: 3, h: 3 }, { name: 'b', x: 10, y: 2, w: 4, h: 4 }, { name: 'c', x: 2, y: 20, w: 5, h: 5 }],
    triggers: [
      { name: '1', when: [{ type: 'time', seconds: 1 }], then: [
        { type: 'spawn', owner: 0, unit: 'footman', count: 3, region: 'a' },
        { type: 'order', owner: 0, unit: 'footman', region: 'a', goto: 'b' },
        { type: 'spawn', owner: 1, unit: 'footman', count: 4, region: 'c' },
        { type: 'give', to: 'all', gold: 50, wood: 20 },
        { type: 'countdown', seconds: 14, text: 'left' },
      ] },
      { name: '2', when: [{ type: 'unitsIn', owner: 0, unit: 'footman', region: 'b', op: '>=', count: 3 }], then: [{ type: 'teleport', owner: 0, unit: 'any', region: 'b', goto: 'a' }, { type: 'set', name: 'crossed', count: 1 }] },
      { name: '3', when: [{ type: 'time', seconds: 3 }], then: [{ type: 'blast', region: 'c' }] },
      { name: '4', when: [{ type: 'countdown' }], then: [{ type: 'win', owner: 0 }] },
    ],
  }));
  run(g, 2);
  assert.equal(g.units.filter((u) => u.owner === 1).length, 4);
  assert.equal(g.players[0].gold, 50);
  assert.equal(g.triggers.status(0).countdown.text, 'left');
  run(g, 2);
  assert.equal(g.units.filter((u) => u.owner === 1).length, 0);
  run(g, 9);
  assert.equal(g.triggers.counters.crossed, 1);
  assert.equal(g.winner, null);
  const seen = run(g, 4);
  assert.equal(g.winner, 0);
  assert.ok(seen.some((e) => e.type === 'gameOver'));
});

test('a scripted game continues exactly after loading', () => {
  const { scenario } = checkScenario(lastStand.make());
  const a = new Game({ scenario, seed: 4, players: scenario.players.map((p, i) => (i && p.controller === 'human' ? { controller: 'none' } : {})) });
  run(a, 100);
  const b = loadGame(JSON.parse(JSON.stringify(saveGame(a))));
  for (const g of [a, b]) run(g, 60);
  assert.equal(checksum(b), checksum(a));
  assert.deepEqual(b.triggers.runs, a.triggers.runs);
});

for (const m of [cannonRun, lastStand, longNight, siege]) {
  test(`${m.name} is a sound map`, () => {
    const { scenario, problems } = checkScenario(m.make());
    assert.deepEqual(problems, []);
    assert.deepEqual(checkScenario(scenario).scenario, scenario);
    assert.deepEqual(m.make(), m.make());
    const g = new Game({ scenario, seed: 1 });
    assert.equal(g.units.length + g.buildings.length, scenario.entities.length, 'everything found room');
  });
}

// Drives a rider along the road, weaving so that shells land where it was going.
function ride(g, seconds) {
  const road = [[20, 56], [35, 56], [50, 56], [56, 56], [56, 48], [56, 41], [51, 41], [45, 41], [39, 41], [33, 41], [27, 41], [21, 41], [15, 41], [8, 41], [7, 33], [7, 25], [20, 25], [35, 25], [50, 25], [56, 25], [56, 16], [56, 9], [40, 9], [27, 9]];
  let leg = 0;
  let id = 0;
  for (let i = 0; i < seconds * 60 && g.winner === null; i++) {
    const u = g.units.find((x) => x.owner === 0);
    if (u && u.id !== id) {
      id = u.id;
      const cp = g.triggers.counters['checkpoint-1'] || 0;
      leg = [0, 4, 14][cp];
    }
    if (u && i % 12 === 0) {
      while (leg < road.length - 1 && Math.abs(u.tx - road[leg][0]) + Math.abs(u.ty - road[leg][1]) < 3) leg++;
      g.issue(0, { t: 'move', ids: [u.id], x: road[leg][0], y: road[leg][1] });
    }
    g.update(STEP);
    g.events.length = 0;
  }
}

test('Cannon Run: standing still is deadly, and the run ends one way or the other', () => {
  const { scenario } = checkScenario(cannonRun.make());
  const solo = scenario.players.map((p, i) => (i && p.controller === 'human' ? { controller: 'none' } : {}));
  const g = new Game({ scenario, seed: 2, players: solo });
  run(g, 1);
  assert.equal(g.units.length, 1);
  assert.equal(g.units[0].peaceful, true);
  assert.equal(g.triggers.status(0).text, 'Ride to the castle.\nLives left: 5');
  ride(g, 240);
  assert.notEqual(g.winner, null, `still going with ${g.triggers.counters['lives-1']} lives at checkpoint ${g.triggers.counters['checkpoint-1']}`);
});

test('Cannon Run: a patient rider can cross the mine strips', () => {
  const { scenario } = checkScenario(cannonRun.make());
  const g = new Game({ scenario, seed: 1, players: scenario.players.map((p, i) => (i && p.controller === 'human' ? { controller: 'none' } : {})) });
  run(g, 1);
  const [u] = g.units;
  g.triggers.teleport(u, { x: 51, y: 41 });
  const blown = new Set();
  const { blast } = g.triggers;
  g.triggers.blast = function (r) {
    blown.add(r.x);
    blast.call(this, r);
  };
  for (const x of [47, 41, 35, 29, 23, 17, 11]) {
    blown.clear();
    for (let i = 0; i < 400 && !blown.has(x); i++) run(g, STEP);
    g.issue(0, { t: 'move', ids: [u.id], x: x - 2, y: 41 });
    run(g, 2);
    assert.deepEqual([u.dead, u.tx], [false, x - 2]);
  }
});

test('Cannon Run: reaching the castle wins the race', () => {
  const { scenario } = checkScenario(cannonRun.make());
  const g = new Game({ scenario, seed: 2 });
  run(g, 1);
  assert.equal(g.units.length, 4);
  const u = g.units.find((x) => x.owner === 2);
  g.triggers.teleport(u, { x: 26, y: 9 });
  run(g, 1);
  assert.equal(g.winner, g.players[2].team);
});

test('Last Stand: an undefended town falls and the game ends', () => {
  const { scenario } = checkScenario(lastStand.make());
  const g = new Game({ scenario, seed: 3, players: scenario.players.map((p, i) => (i && p.controller === 'human' ? { controller: 'none' } : {})) });
  run(g, 700);
  assert.equal(g.players[0].defeated, true);
  assert.equal(g.winner, g.players[4].team);
});

const alone = (scenario) => scenario.players.map((p, i) => (i && p.controller === 'human' ? { controller: 'none' } : {}));

test('The Long Night: an undefended town falls, and the waves are counted', () => {
  const { scenario } = checkScenario(longNight.make());
  const g = new Game({ scenario, seed: 3, players: alone(scenario) });
  assert.deepEqual(g.triggers.result(0), { label: 'Waves held off', value: 0 });
  run(g, 260);
  assert.equal(g.winner, null, 'the first waves are small');
  assert.equal(g.triggers.result(0).value, 3);
  const copy = loadGame(JSON.parse(JSON.stringify(saveGame(g))));
  assert.deepEqual(copy.triggers.result(0), g.triggers.result(0), 'saved with the game');
  for (let i = 0; i < 20 && g.winner === null; i++) run(g, 30);
  assert.equal(g.winner, g.players[4].team);
  const { value } = g.triggers.result(0);
  assert.ok(value >= 4 && value <= 10, `${value} waves`);
});

test('The Long Night: whoever still has a hall at dawn has won, and everybody has the same corner', () => {
  const { scenario } = checkScenario(longNight.make());
  const g = new Game({ scenario, seed: 3 });
  const tiles = (p) => {
    const hall = g.buildings.find((b) => b.owner === p && b.type === 'townhall');
    const near = (list) => list.filter((e) => Math.max(Math.abs((e.tx ?? e.x) - hall.x), Math.abs((e.ty ?? e.y) - hall.y)) < 18).length;
    return [near(g.units), near(g.buildings)];
  };
  for (const p of [1, 2, 3]) assert.deepEqual(tiles(p), tiles(0), `player ${p + 1}`);
  // Four gates, each six tiles wide.
  const { map } = g;
  const open = (at) => Array.from({ length: 6 }, (_, i) => at(45 + i)).every(([x, y]) => map.isWalkable(x, y));
  for (let d = 4; d < 30; d++) for (const at of [(k) => [d, k], (k) => [k, d], (k) => [95 - d, k], (k) => [k, 95 - d]]) assert.ok(open(at), `${at(45)}`);
  // Nobody can hurt the halls: straight on to the morning.
  for (const b of g.buildings) b.invincible = true;
  for (const t of g.triggers.list) if (t.name.startsWith('Raiders')) t.then = [];
  run(g, 100 + 31 * 50 + 2);
  assert.equal(g.winner, 0);
  assert.equal(g.triggers.result(2).value, 30);
});

test('a map can say which counter is its result', () => {
  const s = longNight.make();
  assert.equal(checkScenario({ ...s, score: undefined }).scenario.score, null);
  assert.equal(checkScenario({ ...s, score: { counter: '' } }).scenario.score, null);
  assert.deepEqual(checkScenario({ ...s, score: { counter: 'waves', label: 7, more: 1 } }).scenario.score, { counter: 'waves', label: 'Result' });
  const { scenario } = checkScenario({ ...s, score: { counter: 'hits-{p}', label: 'Hits' } });
  const g = new Game({ scenario, seed: 1 });
  g.triggers.counters['hits-2'] = 4;
  assert.deepEqual([g.triggers.result(0).value, g.triggers.result(1).value], [0, 4]);
});

test('The Siege: the stronghold is shut, and its fall ends it with the minutes that are left', () => {
  const { scenario } = checkScenario(siege.make());
  const g = new Game({ scenario, seed: 3 });
  const hall = g.buildings.find((b) => b.owner === 4 && b.type === 'townhall');
  assert.equal(hall.tier, 2, 'a keep');
  const guns = g.buildings.filter((b) => b.owner === 4 && b.type === 'tower' && b.tier === 2);
  assert.equal(guns.length, 4);
  assert.ok(guns.every((b) => b.hp === b.maxHp && b.maxHp === b.def.hp));
  // Nobody can walk in.
  const men = g.units.filter((u) => u.owner === 0 && u.isMilitary);
  const res = g.findPath(men[0], hall.rect(), 1, false);
  assert.equal(res.reached, false);
  // The same for every corner.
  const near = (p) => {
    const h = g.buildings.find((b) => b.owner === p && b.type === 'townhall');
    return [...g.units, ...g.buildings].filter((e) => e.owner === p && Math.max(Math.abs((e.tx ?? e.x) - h.x), Math.abs((e.ty ?? e.y) - h.y)) < 14).length;
  };
  for (const p of [1, 2, 3]) assert.equal(near(p), near(0));
  run(g, 130);
  const copy = loadGame(JSON.parse(JSON.stringify(saveGame(g))));
  copy.kill(copy.get(hall.id));
  run(copy, 1);
  assert.equal(copy.winner, 0);
  assert.equal(copy.triggers.result(0).value, 28);
});

test('The Siege: an idle camp falls, with nothing to spare', () => {
  const { scenario } = checkScenario(siege.make());
  const g = new Game({ scenario, seed: 3, players: alone(scenario) });
  for (let i = 0; i < 40 && g.winner === null; i++) run(g, 30);
  assert.equal(g.winner, 4);
  assert.equal(g.triggers.result(0).value, 0);
});
