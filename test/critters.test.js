import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { Herd, herdOf } from '../src/critters.js';
import { PLAYER, T, TILE } from '../src/config.js';
import { checksum } from '../src/save.js';
import { run } from './helpers.js';

const live = (g, herd, seconds) => {
  for (let i = 0; i < seconds * 10; i++) {
    run(g, 0.1);
    herd.update();
  }
};

test('animals live on open ground, away from the towns, and stay on it', () => {
  for (const [season, kind] of [['summer', 'sheep'], ['winter', 'penguin'], ['wastes', 'boar']]) {
    const g = new Game({ seed: 11, ai: false, season });
    const herd = new Herd(g, 3);
    assert.equal(herd.kind, kind);
    assert.ok(herd.list.length >= 6, `${herd.list.length} of them`);
    const before = herd.list.map((c) => [c.x, c.y]);
    for (let i = 0; i < 40; i++) {
      live(g, herd, 1);
      for (const c of herd.list) assert.ok(g.isPassable(Math.floor(c.x / TILE), Math.floor(c.y / TILE)), 'stands on something it can stand on');
      const spots = new Set(herd.list.map((c) => `${c.tx},${c.ty}`));
      assert.equal(spots.size, herd.list.length, 'one to a tile');
    }
    assert.ok(herd.list.some((c, i) => Math.hypot(c.x - before[i][0], c.y - before[i][1]) > TILE), 'they wander');
  }
});

test('the rules know nothing about them', () => {
  const [a, b] = [0, 1].map(() => new Game({ seed: 5, difficulty: 'normal' }));
  const herd = new Herd(a, 1);
  for (let i = 0; i < 300; i++) {
    run(a, 0.1);
    herd.update();
    herd.poke(herd.list[0].x, herd.list[0].y);
    run(b, 0.1);
  }
  assert.equal(checksum(a), checksum(b));
  assert.equal(herdOf(a), herdOf(a), 'all views share one herd');
});

test('they run from soldiers, and stand still while the game is paused', () => {
  const g = new Game({ seed: 11, ai: false });
  const herd = new Herd(g, 3);
  const c = herd.list[0];
  const u = g.addUnit('footman', PLAYER, c.tx + 1, c.ty);
  const gap = () => Math.hypot(u.x - c.x, u.y - c.y) / TILE;
  live(g, herd, 4);
  assert.ok(gap() > 2, `only ${gap().toFixed(1)} tiles away`);
  const at = [c.x, c.y];
  for (let i = 0; i < 50; i++) herd.update();
  assert.deepEqual([c.x, c.y], at);
});

test('one that loses the ground under its feet goes somewhere else, or away', () => {
  const g = new Game({ seed: 11, ai: false });
  const herd = new Herd(g, 3);
  const c = herd.list[0];
  const { tx, ty } = c;
  g.map.set(tx, ty, T.WATER);
  live(g, herd, 3);
  assert.ok(g.isPassable(Math.floor(c.x / TILE), Math.floor(c.y / TILE)));
  for (let y = 0; y < g.map.h; y++) for (let x = 0; x < g.map.w; x++) if (g.map.get(x, y) !== T.TREE) g.map.set(x, y, T.WATER);
  live(g, herd, 3);
  assert.equal(herd.list.length, 0);
});

test('poke one often enough and it has had enough', () => {
  const g = new Game({ seed: 11, ai: false });
  g.revealMap = true;
  const herd = new Herd(g, 3);
  const c = herd.list[0];
  assert.equal(herd.poke(-500, -500), null);
  for (let i = 0; i < 6; i++) assert.equal(herd.poke(c.x, c.y), c);
  assert.equal(c.spin, 0);
  herd.poke(c.x, c.y);
  assert.equal(c.spin, 1);
  g.revealMap = false;
  assert.equal(herd.poke(c.x, c.y), null, 'nobody can poke what is in the fog');
});
