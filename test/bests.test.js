import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { bestOf, noteResult } from '../src/bests.js';

let data;
beforeEach(() => {
  data = {};
  globalThis.localStorage = { getItem: (k) => data[k] ?? null, setItem: (k, v) => (data[k] = String(v)) };
});

test('the best result of each map and level is kept', () => {
  assert.equal(bestOf('night', 'easy'), null);
  assert.equal(noteResult('night', 12, 'easy'), null, 'nothing to beat yet');
  assert.equal(noteResult('night', 9, 'easy'), 12);
  assert.equal(bestOf('night', 'easy'), 12);
  assert.equal(noteResult('night', 15, 'easy'), 12);
  assert.equal(bestOf('night', 'easy'), 15);
  assert.equal(bestOf('night', 'hard'), null);
  noteResult('own-1', 0);
  assert.equal(bestOf('own-1'), 0);
  assert.equal(bestOf('night', 'easy'), 15, 'other maps are left alone');
});

test('damaged or missing storage does no harm', () => {
  for (const junk of ['{', 'null', '[1]', '{"night":7}', '{"night":{"easy":"<b>"}}']) {
    data['ironvale.bests'] = junk;
    assert.equal(bestOf('night', 'easy'), null, junk);
    noteResult('night', 3, 'easy');
    assert.equal(bestOf('night', 'easy'), 3, junk);
  }
  globalThis.localStorage = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('full'); } };
  assert.equal(noteResult('night', 3, 'easy'), null);
  assert.equal(bestOf('constructor'), null);
});
