import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PROTOCOL } from '../src/protocol.js';
import { RULES } from '../src/rules.js';

// Players of both versions can only meet as long as the numbers are the same.
test('the Godot version has these rules', () => {
  const net = JSON.parse(readFileSync(new URL('../godot/data/net.json', import.meta.url), 'utf8'));
  assert.deepEqual([net.protocol, net.rules], [PROTOCOL, RULES], 'run: node godot/tools/export_rules.mjs');
});
