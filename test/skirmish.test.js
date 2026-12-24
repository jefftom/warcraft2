// Quick games in every size, and what the end screen's graphs are drawn from.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { HISTORY_EVERY, PLAYER } from '../src/config.js';
import { LANDS } from '../src/lands.js';
import { OPPONENTS, SIZES, STOCKS, skirmish } from '../src/skirmish.js';
import { niceStep, short } from '../src/chart.js';
import { loadGame, saveGame } from '../src/save.js';
import { run } from './helpers.js';

const usual = { faction: 'human', opponents: 1, map: 'mainland', mapSize: 'medium', stock: 'low', difficulty: 'normal' };

test('every choice on the title screen gives a game that starts', () => {
  for (const opponents of OPPONENTS) {
    for (const mapSize of Object.keys(SIZES)) {
      for (const map of Object.keys(LANDS)) {
        const { label, ...opts } = skirmish({ ...usual, opponents, mapSize, map });
        const g = new Game({ seed: 3, ...opts });
        const n = opponents === 'team' ? 4 : opponents + 1;
        assert.equal(g.players.length, n, label);
        assert.equal(g.buildings.filter((b) => b.type === 'townhall').length, n, label);
        run(g, 2);
        assert.equal(g.winner, null);
      }
    }
  }
});

test('the computer can play every side', () => {
  for (const opponents of OPPONENTS) {
    const { label, ...opts } = skirmish({ ...usual, faction: 'watch', opponents, map: 'lake', season: 'winter' });
    assert.match(label, /^Lake, (Two|Three|Four) (armies|against two), normal$/);
    const g = new Game({ seed: 3, ...opts });
    assert.equal(g.map.season, 'winter');
    assert.equal(g.ai.length, g.players.length);
    assert.equal(new Set(g.players.map((p) => p.name)).size, g.players.length, 'everyone has a name of their own');
    if (opponents === 'team') assert.deepEqual(g.players.map((p) => p.team), [0, 1, 0, 1]);
  }
});

test('riches are the same for everybody', () => {
  const { label, ...opts } = skirmish({ ...usual, opponents: 3, stock: 'high' });
  assert.equal(label, 'Humans against three enemies, normal');
  const g = new Game({ seed: 3, ...opts });
  for (const p of g.players) assert.deepEqual([p.gold, p.wood, p.oil], [STOCKS.high.gold, STOCKS.high.wood, STOCKS.high.oil]);
});

test('an ally shares the victory', () => {
  const { label, ...opts } = skirmish({ ...usual, faction: 'orc', opponents: 'team' });
  assert.equal(label, 'Orcs and an ally against two, normal');
  const g = new Game({ seed: 3, ...opts });
  assert.ok(g.isAlly ? g.isAlly(0, 2) : g.players[0].team === g.players[2].team);
  g.defeat(1);
  g.defeat(0);
  run(g, 1);
  assert.equal(g.winner, null, 'the ally fights on');
  g.defeat(3);
  run(g, 1);
  assert.equal(g.winner, g.players[PLAYER].team);
});

test('a game remembers how it went, also when it is saved', () => {
  const g = new Game({ seed: 3, difficulty: 'hard', playerAI: 'hard' });
  run(g, 5 * HISTORY_EVERY);
  const copy = loadGame(JSON.parse(JSON.stringify(saveGame(g))));
  run(copy, 5 * HISTORY_EVERY);
  const { army, riches } = copy.players[PLAYER].history;
  assert.equal(army.length, 10);
  assert.equal(riches.length, 10);
  assert.ok(riches.every((v, i) => !i || v >= riches[i - 1]), 'what was gathered only grows');
  assert.ok(riches.at(-1) > 100);
});

test('the axis of a graph has round steps', () => {
  for (const max of [1, 3, 7, 12, 49, 260, 999, 5100, 23456, 180000]) {
    const step = niceStep(max);
    assert.match(String(step), /^[125]0*$/, `${max}: ${step}`);
    assert.ok(max / step <= 5 && (max / step > 1.9 || max < 3), `${max}: ${step}`);
  }
  assert.equal(short(1250), '1,250');
  assert.equal(short(23450), '23.5K');
});
