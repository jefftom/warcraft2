// The battle of the day: the same for everybody on a date, and never the same for long.
import test from 'node:test';
import assert from 'node:assert/strict';
import { battleOf, dailyBattle, dayId, isDay } from '../src/daily.js';
import { Game } from '../src/game.js';
import { checksum } from '../src/save.js';
import { run } from './helpers.js';

const days = (n) => Array.from({ length: n }, (_, i) => dayId(new Date(2026, 11, 24 + i)));

test('a day has an id, by the clock on the wall', () => {
  assert.equal(dayId(new Date(2026, 0, 5, 0, 1)), 'day-2026-01-05');
  assert.equal(dayId(new Date(2026, 11, 31, 23, 59)), 'day-2026-12-31');
  assert.ok(days(400).every(isDay));
  for (const id of ['long-night', 'day-2026-13-01', 'day-1', 'own-day-2026-01-01', null, undefined, 7]) assert.equal(isDay(id), false, String(id));
});

test('the same day brings the same battle, on every level', () => {
  const [id] = days(1);
  assert.deepEqual(battleOf(id), battleOf(id));
  assert.equal(battleOf(id).date, 'December 24');
  const [a, b, hard] = ['easy', 'easy', 'hard'].map((level) => {
    const { label, ...opts } = dailyBattle(id, level);
    assert.match(label, /^Battle of the day, December 24, (easy|hard)$/);
    return new Game(opts);
  });
  assert.deepEqual([a.difficulty, hard.difficulty], ['easy', 'hard']);
  assert.deepEqual(a.map.tiles, hard.map.tiles);
  for (const g of [a, b]) run(g, 20);
  assert.equal(checksum(a), checksum(b));
});

test('the days differ, and all of them can be played', () => {
  const battles = days(90).map(battleOf);
  for (const key of ['faction', 'map', 'season', 'opponents', 'heroes', 'stock']) {
    const kinds = new Set(battles.map((b) => b.choices[key]));
    assert.ok(kinds.size >= { map: 6, season: 3, opponents: 3 }[key] || (kinds.size === 2 && !['map', 'season', 'opponents'].includes(key)), `${key}: ${[...kinds]}`);
  }
  assert.equal(new Set(battles.map((b) => b.seed)).size, 90);
  for (const { about } of battles) assert.doesNotMatch(about, /undefined/);
  for (const id of days(12)) {
    const { label, ...opts } = dailyBattle(id, 'normal');
    const g = new Game(opts);
    assert.equal(g.localPlayer, 0, label);
    assert.ok(g.players.every((p) => g.buildings.some((b) => b.owner === p.id && b.type === 'townhall')));
    run(g, 5);
  }
});
