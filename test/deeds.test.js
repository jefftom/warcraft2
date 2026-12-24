import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { HISTORY_EVERY } from '../src/config.js';
import { DEEDS, DeedBook, factsOf } from '../src/deeds.js';
import { Triggers } from '../src/triggers.js';

const storage = (start = {}) => {
  const data = { ...start };
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => (data[k] = String(v)), data };
};

/** A battle in its first second, and a book that lists what it hears of. */
function setUp(opts = {}) {
  const heard = [];
  const store = storage();
  const book = new DeedBook((d) => heard.push(d.id), store);
  const { foes = 1, allies = 0, ...rest } = opts;
  const ai = (team) => ({ faction: 'orc', controller: 'ai', team });
  const players = [{ faction: 'human', team: 0 }, ...Array(foes).fill(ai(1)), ...Array(allies).fill(ai(0))];
  const game = new Game({ seed: 3, players, difficulty: 'normal', ...rest });
  return { game, book, heard, store };
}

test('every deed has its own id, and one way at most to be done', () => {
  assert.equal(new Set(DEEDS.map((d) => d.id)).size, DEEDS.length);
  assert.equal(new Set(DEEDS.map((d) => d.name)).size, DEEDS.length);
  for (const d of DEEDS) assert.ok([d.end, d.now, d.goal].filter(Boolean).length <= 1, d.id);
});

test('a battle that is lost, or has just begun, brings no deed', () => {
  const { game, book, heard } = setUp();
  book.look(factsOf(game, 0));
  book.finish(factsOf(game, 0));
  assert.deepEqual(heard, []);
});

test('winning brings the deeds of that battle, once', () => {
  const { game, book, heard } = setUp({ foes: 3, difficulty: 'hard' });
  game.time = 900;
  game.players[0].stats.unitsLost = 4;
  book.finish(factsOf(game, 0, { won: true, view: 'bedroom', islands: true }));
  assert.deepEqual([...heard].sort(), ['bed', 'nomercy', 'place', 'three', 'waves']);
  book.finish(factsOf(game, 0, { won: true }));
  assert.equal(heard.length, 5);
});

test('an ally makes it a different deed, if they are still there', () => {
  const { game, book, heard } = setUp({ foes: 2, allies: 1 });
  game.time = 2000;
  game.players[0].stats.unitsLost = 1;
  game.players[3].defeated = true;
  book.finish(factsOf(game, 0, { won: true }));
  assert.ok(!heard.includes('side'));
  game.players[3].defeated = false;
  book.finish(factsOf(game, 0, { won: true }));
  assert.ok(heard.includes('side') && !heard.includes('three'));
});

test('coming back from behind counts only after the first minutes', () => {
  const { game, book, heard } = setUp();
  const early = Math.floor(200 / HISTORY_EVERY);
  const late = Math.floor(400 / HISTORY_EVERY);
  const army = Array(late + 1).fill(1000);
  game.players[1].history.army = army;
  game.players[0].history.army = army.map((v, i) => (i <= early ? 100 : v));
  book.finish(factsOf(game, 0, { won: true }));
  assert.ok(!heard.includes('odds'));
  game.players[0].history.army[late] = 400;
  book.finish(factsOf(game, 0, { won: true }));
  assert.ok(heard.includes('odds'));
});

test('deeds along the way are seen while the battle goes on, but not on hand-made maps', () => {
  const { game, book, heard } = setUp();
  game.players[0].stats.goldMined = 15000;
  game.buildings.find((b) => b.owner === 0 && b.type === 'townhall').tier = 2;
  for (const type of ['footman', 'archer', 'knight', 'catapult', 'barrow', 'flyer']) game.addUnit(type, 0, 40, 40);
  game.triggers = new Triggers(game, {});
  book.look(factsOf(game, 0));
  assert.deepEqual(heard, []);
  game.triggers = null;
  book.look(factsOf(game, 0));
  assert.deepEqual(heard, ['pockets', 'keep']);
  game.addUnit('caster', 0, 40, 40);
  book.look(factsOf(game, 0));
  assert.deepEqual(heard, ['pockets', 'keep', 'toybox']);
});

test('counts and deeds last, and damaged ones do no harm', () => {
  const { book, heard, store } = setUp();
  const { goal } = DEEDS.find((d) => d.id === 'quack');
  for (let i = 1; i < goal; i++) book.count('quack');
  assert.deepEqual(heard, []);
  const later = new DeedBook((d) => heard.push(d.id), store);
  later.count('quack');
  later.count('quack');
  assert.deepEqual(heard, ['quack']);
  assert.equal(new DeedBook(undefined, store).total, 1);
  for (const bad of ['no', '[]', 'null', '{"done":5,"counts":{"quack":"x","nobody":3}}']) {
    const b = new DeedBook(undefined, storage({ 'ironvale.deeds': bad }));
    assert.equal(b.total, 0);
    assert.deepEqual(b.counts, {});
  }
});

test('The Long Night has two deeds, and only the real one', () => {
  const { game, book, heard } = setUp();
  game.triggers = new Triggers(game, { score: { counter: 'waves', label: 'Waves' } });
  game.triggers.counters.waves = 14;
  book.finish(factsOf(game, 0, { map: 'long-night' }));
  assert.deepEqual(heard, []);
  game.triggers.counters.waves = 30;
  book.finish(factsOf(game, 0, { map: 'own-1', won: true }));
  assert.deepEqual(heard, []);
  book.finish(factsOf(game, 0, { map: 'long-night' }));
  assert.deepEqual(heard, ['halfnight']);
  book.finish(factsOf(game, 0, { map: 'long-night', won: true }));
  assert.deepEqual(heard, ['halfnight', 'dawn']);
});

test('The Siege has two deeds, and the hurried one is not for Easy', () => {
  const { game, book, heard } = setUp();
  game.triggers = new Triggers(game, { score: { counter: 'spare', label: 'Minutes to spare' } });
  game.triggers.counters.spare = 20;
  book.finish(factsOf(game, 0, { map: 'siege' }));
  assert.deepEqual(heard, [], 'lost');
  game.difficulty = 'easy';
  book.finish(factsOf(game, 0, { map: 'siege', won: true }));
  assert.deepEqual(heard, ['siege']);
  game.difficulty = 'normal';
  book.finish(factsOf(game, 0, { map: 'siege', won: true }));
  assert.deepEqual(heard, ['siege', 'spare']);
});
