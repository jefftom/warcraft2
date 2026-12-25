// The campaign, played through from the player's seat by tools/playthrough.mjs. What a
// middling player wins on easy every time has to stay that way.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const TOOL = fileURLToPath(new URL('../tools/playthrough.mjs', import.meta.url));

for (const missions of [['h1', 'h2', 'h4', 'h5'], ['o1', 'o3', 'o4', 'o5'], ['l1', 'l2']]) {
  test(`a player wins ${missions.join(', ')} on easy`, async () => {
    const { stdout } = await promisify(execFile)(process.execPath, [TOOL, missions.join(), 'easy', '1']);
    const lines = stdout.trim().split('\n');
    assert.equal(lines.length, missions.length);
    for (const line of lines) assert.match(line, /^\w+ easy +seed 1 won /);
  });
}
