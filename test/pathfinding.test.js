import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLAYER, STEP, T } from '../src/config.js';
import { PathFinder } from '../src/pathfinding.js';
import { field, runUntil } from './helpers.js';

function grid(rows) {
  const h = rows.length;
  const w = rows[0].length;
  const passable = (x, y) => x >= 0 && y >= 0 && x < w && y < h && rows[y][x] !== '#';
  return { w, h, passable };
}

test('finds a straight path on open ground', () => {
  const g = grid(['.....', '.....', '.....']);
  const pf = new PathFinder(g.w, g.h);
  const res = pf.find(0, 1, { x: 4, y: 1, w: 1, h: 1 }, 0, g.passable);
  assert.equal(res.reached, true);
  assert.deepEqual(res.path.at(-1), { x: 4, y: 1 });
  assert.equal(res.path.length, 4);
});

test('routes around walls and never cuts corners', () => {
  const g = grid([
    '......',
    '.####.',
    '.#..#.',
    '.####.',
    '......',
  ]);
  const pf = new PathFinder(g.w, g.h);
  const res = pf.find(2, 2, { x: 0, y: 0, w: 1, h: 1 }, 0, g.passable);
  // A sealed room: diagonal squeezes between wall corners are not allowed.
  assert.equal(res.reached, false);

  const open = grid([
    '......',
    '.####.',
    '.#....',
    '.#..#.',
    '......',
  ]);
  const pf2 = new PathFinder(open.w, open.h);
  const res2 = pf2.find(2, 2, { x: 0, y: 0, w: 1, h: 1 }, 0, open.passable);
  assert.equal(res2.reached, true);
  let px = 2;
  let py = 2;
  for (const step of res2.path) {
    assert.ok(open.passable(step.x, step.y), `step ${step.x},${step.y} is passable`);
    assert.ok(Math.abs(step.x - px) <= 1 && Math.abs(step.y - py) <= 1, 'steps are adjacent');
    if (step.x !== px && step.y !== py) {
      assert.ok(open.passable(step.x, py) && open.passable(px, step.y), 'diagonal does not cut a corner');
    }
    px = step.x;
    py = step.y;
  }
});

test('stops within range of a rectangle goal', () => {
  const g = grid(['........', '........', '........', '........']);
  const pf = new PathFinder(g.w, g.h);
  const res = pf.find(0, 0, { x: 5, y: 1, w: 3, h: 3 }, 1, g.passable);
  assert.equal(res.reached, true);
  const end = res.path.at(-1);
  assert.equal(end.x, 4);
});

test('returns a partial path toward an unreachable goal', () => {
  const g = grid(['...#...', '...#...', '...#...']);
  const pf = new PathFinder(g.w, g.h);
  const res = pf.find(0, 1, { x: 6, y: 1, w: 1, h: 1 }, 0, g.passable);
  assert.equal(res.reached, false);
  assert.equal(res.path.at(-1).x, 2, 'gets as close as the wall allows');
});

test('a longest way: finds the same as without one, or nothing, and looks at far less', () => {
  // A wall with a gap at its far end.
  const rows = Array.from({ length: 21 }, (_, y) => Array.from({ length: 40 }, (_, x) => (x === 10 && y < 20 ? '#' : '.')).join(''));
  const g = grid(rows);
  const pf = new PathFinder(g.w, g.h);
  const goal = { x: 14, y: 2, w: 1, h: 1 };
  let looked = 0;
  const passable = (x, y) => {
    looked++;
    return g.passable(x, y);
  };
  const long = pf.find(6, 2, goal, 0, passable);
  assert.ok(long.reached);
  const all = looked;
  looked = 0;
  assert.deepEqual(pf.find(6, 2, goal, 0, passable, undefined, long.path.length).path, long.path);
  looked = 0;
  assert.equal(pf.find(6, 2, goal, 0, passable, undefined, 14).reached, false);
  assert.ok(looked < all / 2, `${looked} of ${all} tiles`);
});

test('knows whether it has looked everywhere', () => {
  const g = grid(['.....', '..#..', '.#.#.', '..#..', '.....']);
  const pf = new PathFinder(g.w, g.h);
  const res = pf.find(0, 0, { x: 2, y: 2, w: 1, h: 1 }, 0, g.passable);
  assert.equal(res.reached, false);
  assert.ok(res.searchedAll);
  assert.ok(!pf.find(0, 0, { x: 2, y: 2, w: 1, h: 1 }, 0, g.passable, 5).searchedAll, 'gave up early');
});

test('an army sent where nobody can go gathers at the nearest spot and is done', () => {
  const { g, x, y } = field();
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (i || j) g.map.set(x + 3 + i, y + j, T.ROCK);
  const us = Array.from({ length: 10 }, (_, i) => g.addUnit('footman', PLAYER, x - 4 + (i % 2), y - 2 + (i >> 1)));
  for (const u of us) u.setOrder(g, { type: 'move', x: x + 3, y });
  const { searches } = g.pathfinder;
  g.update(STEP);
  assert.equal(g.deadEnd, null, 'forgotten after the tick');
  assert.ok(g.pathfinder.searches - searches >= 10);
  assert.ok(runUntil(g, () => us.every((u) => u.isIdle()), 30), us.map((u) => u.order?.type).join());
  for (const u of us) assert.ok(Math.max(Math.abs(u.tx - x - 3), Math.abs(u.ty - y)) <= 5, `${u.tx - x},${u.ty - y}`);
});
