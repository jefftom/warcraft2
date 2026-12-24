import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { STEP } from '../src/config.js';
import { checksum, loadGame, saveGame } from '../src/save.js';
import { packBytes, unpackBytes } from '../src/pack.js';

const run = (g, seconds) => {
  for (let i = 0; i < seconds * 60; i++) g.update(STEP);
  g.events.length = 0;
};

test('byte packing survives a round trip and rejects damage', () => {
  const bytes = Uint8Array.from({ length: 500 }, (_, i) => (i % 97 < 60 ? 3 : i % 251));
  assert.deepEqual(unpackBytes(packBytes(bytes), 500), bytes);
  assert.throws(() => unpackBytes(packBytes(bytes), 499), /damaged/);
  assert.throws(() => unpackBytes('zz zz*', 4), /damaged/);
});

for (const [seed, at] of [[11, 45], [12, 330], [13, 520]]) {
  test(`a loaded game continues exactly like the original (seed ${seed}, ${at}s in)`, () => {
    const a = new Game({ seed, difficulty: 'hard', playerAI: 'normal' });
    run(a, at);
    const b = loadGame(JSON.parse(JSON.stringify(saveGame(a))));
    assert.equal(checksum(b), checksum(a));
    for (let i = 0; i < 6; i++) {
      run(a, 20);
      run(b, 20);
      assert.equal(checksum(b), checksum(a), `after ${(i + 1) * 20}s`);
    }
    assert.equal(JSON.stringify(saveGame(b).units), JSON.stringify(saveGame(a).units));
  });
}

test('saving does not disturb the running game', () => {
  const a = new Game({ seed: 5 });
  const b = new Game({ seed: 5 });
  for (let i = 0; i < 20; i++) {
    run(a, 2);
    run(b, 2);
    saveGame(a);
  }
  assert.equal(checksum(a), checksum(b));
});

test('saves from another version are refused', () => {
  assert.throws(() => loadGame({ version: 99 }), /another version/);
});
