import test from 'node:test';
import assert from 'node:assert/strict';
import { STEP } from '../src/config.js';
import { Game } from '../src/game.js';
import { checkScenario } from '../src/scenario.js';
import { missionMap } from '../src/campaign/screens.js';
import { Live, Recorder, Replay, checkReplay } from '../src/replay.js';
import { checksum, loadGame, saveGame } from '../src/save.js';

const run = (g, seconds) => {
  for (let t = 0; t < seconds / STEP; t++) g.update(STEP);
};
const copy = (x) => JSON.parse(JSON.stringify(x));

// A short game in which the player builds, trains, fights a little and walks off.
function played(seconds = 150) {
  const g = new Game({ seed: 5, players: [{ name: 'You' }, { faction: 'orc', controller: 'ai', difficulty: 'hard' }] });
  const rec = new Recorder(g);
  const mine = (type) => [...g.units, ...g.buildings].filter((e) => e.owner === 0 && e.type === type && !e.dead);
  const workers = mine('peasant').map((u) => u.id);
  g.issue(0, { t: 'gold', ids: workers, x: 0, y: 0, target: g.buildings.find((b) => b.type === 'goldmine').id });
  run(g, 5);
  g.issue(0, { t: 'train', id: mine('townhall')[0].id, type: 'peasant' });
  run(g, 25.5);
  g.issue(0, { t: 'move', ids: [workers[0]], x: 40, y: 40, attack: true });
  g.issue(0, { t: 'nonsense' });
  run(g, seconds - 30.5);
  return { g, data: copy(rec.finish(g, { label: 'Test', when: 1 })) };
}

test('a replay plays out exactly like the game', () => {
  const { g, data } = played();
  assert.ok(data.log.length === 3 && data.sums.length >= 8);
  const r = new Replay(data);
  while (r.step());
  assert.equal(r.game.tick, g.tick);
  assert.equal(checksum(r.game), checksum(g));
  assert.equal(r.drifted, false);
});

test('jumping about in a replay ends up in the same place', () => {
  const { g, data } = played();
  const r = new Replay(data);
  assert.equal(r.seek(g.tick), false); // forward runs the same game
  assert.equal(checksum(r.game), checksum(g));
  assert.equal(r.seek(40 / STEP), true); // back needs another one
  assert.equal(r.game.tick, 40 / STEP);
  assert.equal(r.seek(140 / STEP), true); // and forward again skips by snapshot
  while (r.step());
  assert.equal(checksum(r.game), checksum(g));
  assert.equal(r.drifted, false);
  r.seek(-5);
  assert.equal(r.game.tick, 0);
});

test('watching over the shoulder of the computer changes nothing', () => {
  const { g, data } = played(60);
  const r = new Replay(data);
  while (r.step()) {
    r.game.localPlayer = r.game.tick % 2;
    r.game.seeAll = r.game.tick % 3 === 0;
  }
  assert.equal(checksum(r.game), checksum(g));
  r.game.seeAll = false;
  r.game.localPlayer = 1;
  assert.ok(r.game.fog.explored.some(Boolean));
});

test('a recording can start from a saved game, and missions can be recorded', () => {
  const { scenario } = checkScenario(missionMap('h3'));
  const first = new Game({ scenario });
  run(first, 20);
  const g = loadGame(copy(saveGame(first)));
  const rec = new Recorder(g);
  run(g, 40);
  const r = new Replay(copy(rec.finish(g, { label: 'Mine', mission: 'h3', map: { not: 'text' } })));
  assert.deepEqual([r.label, r.mission, r.map], ['Mine', 'h3', undefined]);
  assert.equal(new Replay(copy(rec.finish(g, { map: 'long-night' }))).map, 'long-night');
  assert.equal(r.first, first.tick);
  while (r.step());
  assert.equal(checksum(r.game), checksum(g));
});

test('somebody leaving is part of the replay, and one can take over from it', () => {
  const g = new Game({ seed: 8, players: [{ name: 'A' }, { name: 'B', faction: 'orc' }] });
  const rec = new Recorder(g);
  run(g, 10);
  g.leave(1);
  run(g, 60);
  const r = new Replay(copy(rec.finish(g)));
  r.seek(5 / STEP);
  const mine = r.takeOver(0);
  assert.deepEqual(mine.players.map((p) => p.controller), ['human', 'ai']);
  const theirs = r.takeOver(1);
  assert.deepEqual(theirs.players.map((p) => p.controller), ['ai', 'human']);
  assert.equal(theirs.localPlayer, 1);
  run(theirs, 5);
  while (r.step());
  assert.equal(checksum(r.game), checksum(g));
  assert.deepEqual(r.game.players.map((p) => p.controller), ['human', 'ai']);
});

test('somebody coming back is part of the replay too, and sees what the computer explored for them', () => {
  const g = new Game({ seed: 8, players: [{ name: 'A' }, { name: 'B', faction: 'orc' }] });
  const rec = new Recorder(g);
  run(g, 10);
  assert.equal(g.comeBack(1), false, 'they never left');
  g.leave(1);
  const before = g.fogs[1].explored.reduce((a, b) => a + b, 0);
  run(g, 90);
  assert.ok(g.fogs[1].explored.reduce((a, b) => a + b, 0) > before);
  assert.equal(g.comeBack(1), true);
  assert.deepEqual(g.ai, []);
  g.issue(1, { t: 'move', ids: g.units.filter((u) => u.owner === 1).map((u) => u.id), x: 30, y: 30 });
  run(g, 20);
  const r = new Replay(copy(rec.finish(g)));
  while (r.step());
  assert.equal(r.drifted, false);
  assert.equal(checksum(r.game), checksum(g));
  assert.deepEqual(r.game.players.map((p) => p.controller), ['human', 'human']);
});

test('files that are no good are turned down', () => {
  const { data } = played(31);
  assert.throws(() => checkReplay({ format: 'x' }), /not a Kingdoms/);
  assert.throws(() => checkReplay({ ...data, rules: 1 }), /another version/);
  assert.throws(() => checkReplay({ ...data, protocol: -1 }), /another version/);
  for (const bad of [{ ticks: 1e12 }, { ticks: -1 }, { log: {} }, { log: [[9, 0, null]] }, { log: [[9, 7, {}]] }, { log: [[9, 0, {}], [3, 0, {}]] }, { start: null }, { sums: 3 }]) {
    assert.throws(() => checkReplay({ ...data, ...bad }), /damaged/, JSON.stringify(bad));
  }
  const evil = copy(data);
  evil.start.units[0].hp = '<img src=x onerror=alert(1)>';
  assert.throws(() => new Replay(evil), /damaged/);
  const sly = copy(data);
  sly.start.players[0].upgrades.weapons = '<img src=x onerror=alert(1)>';
  assert.throws(() => new Replay(sly), /damaged/);
  const wrong = copy(data);
  wrong.log[0][2].ids = [];
  const r = new Replay(wrong);
  while (r.step());
  assert.equal(r.drifted, true);
});

test('nothing that a player sends can spoil the replay of the others', () => {
  for (const evil of [null, 7, 'left', { t: 'left' }, [['left']], { t: 'stop', ids: 'x'.repeat(9999) }, { t: 'trade', id: 1, res: { toString: 1 } }]) {
    const g = new Game({ seed: 5, ai: false, players: [{ name: 'A' }, { name: 'B', faction: 'orc', controller: 'human' }] });
    const rec = new Recorder(g);
    run(g, 2);
    assert.equal(g.issue(1, evil), false);
    run(g, 32);
    const data = copy(rec.finish(g));
    assert.equal(data.log.length, 0);
    const r = new Replay(data);
    while (r.step());
    assert.equal(checksum(r.game), checksum(g));
    assert.equal(r.game.players[1].controller, 'human');
  }
  // What an order doesn't need is left out.
  const g = new Game({ seed: 5, ai: false });
  const rec = new Recorder(g);
  g.issue(0, { t: 'stop', ids: [1], junk: 'x'.repeat(9999), constructor: 1 });
  assert.deepEqual(rec.log, [[0, 0, { t: 'stop', ids: [1] }]]);
});

test('a replay shows who left, and who gave up in the last moment', () => {
  const g = new Game({ seed: 5, ai: false, players: [{ name: 'A' }, { name: 'B', faction: 'orc', controller: 'human' }, { name: 'C', controller: 'human' }] });
  const rec = new Recorder(g);
  run(g, 5);
  g.leave(2);
  run(g, 30);
  g.issue(0, { t: 'surrender' });
  const r = new Replay(copy(rec.finish(g)));
  while (r.step());
  assert.equal(r.drifted, false);
  assert.deepEqual(r.game.players.map((p) => [p.controller, p.defeated]), g.players.map((p) => [p.controller, p.defeated]));
  assert.equal(g.players[2].controller, 'ai');
  assert.equal(r.game.players[0].defeated, true);
  assert.equal(checksum(r.game), checksum(g));
});

test('a battle between computers can be watched, rewound and taken over', () => {
  const start = () => new Game({ seed: 8, season: 'wastes', players: ['human', 'orc'].map((faction) => ({ faction, controller: 'ai', difficulty: 'hard' })) });
  const plain = start();
  const live = new Live(start(), 'Two armies');
  run(plain, 100);
  while (live.game.tick < plain.tick) assert.equal(live.step(), true);
  assert.equal(checksum(live.game), checksum(plain), 'watching changes nothing');
  assert.equal(live.ticks, plain.tick);

  assert.equal(live.seek(40 / STEP), true, 'back');
  assert.equal(live.game.tick, 40 / STEP);
  assert.equal(live.ticks, plain.tick, 'the way ahead is known already');
  live.seek(1e9);
  assert.equal(live.game.tick, plain.tick, 'but no further');
  assert.equal(checksum(live.game), checksum(plain));

  const mine = live.takeOver(1);
  assert.equal(mine.players[1].controller, 'human');
  assert.equal(mine.map.season, 'wastes');
  assert.equal(mine.ai.length, 1);

  live.game.defeat(0);
  for (let i = 0; i < 120 && live.step(); i++);
  assert.equal(live.done, true, 'over once somebody has won');
  assert.equal(live.step(), false);
});
