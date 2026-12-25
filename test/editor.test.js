import test from 'node:test';
import assert from 'node:assert/strict';
import { T } from '../src/config.js';
import { Game } from '../src/game.js';
import { EditorDoc, newPart } from '../src/editor-doc.js';
import { checkScenario } from '../src/scenario.js';
import { ACTIONS, CONDITIONS } from '../src/triggers.js';

const count = (doc, type) => doc.tiles.reduce((n, t) => n + (t === type ? 1 : 0), 0);

test('painting, filling and undo', () => {
  const d = new EditorDoc(EditorDoc.blank(32));
  d.mark();
  d.paint(10, 10, 3, T.WATER);
  assert.equal(count(d, T.WATER), 9);
  d.paint(0, 0, 9, T.WATER); // hangs over the corner
  d.mark();
  d.stroke(20, 0, 20, 31, 1, T.ROCK);
  assert.equal(count(d, T.ROCK), 32);
  d.mark();
  d.fill(31, 31, T.TREE);
  assert.equal(count(d, T.TREE), 11 * 32);
  assert.equal(d.undo(), true);
  assert.equal(count(d, T.TREE), 0);
  assert.equal(d.redo(), true);
  assert.equal(count(d, T.TREE), 11 * 32);
  d.undo();
  d.undo();
  d.undo();
  assert.equal(count(d, T.GRASS), 32 * 32);
  assert.equal(d.undo(), false);
});

test('things need room, and keep the ground under them', () => {
  const d = new EditorDoc(EditorDoc.blank(32));
  const hall = d.place('townhall', 0, 4, 4);
  assert.ok(hall);
  assert.equal(d.place('footman', 0, 7, 7), null);
  assert.equal(d.place('townhall', 0, 29, 29), null);
  assert.equal(d.place('goldmine', 1, 20, 20).owner, -1);
  d.paint(4, 4, 9, T.WATER);
  assert.equal(d.get(4, 4), T.GRASS);
  assert.equal(d.get(3, 3), T.WATER);
  assert.equal(d.move(hall, 3, 3), false);
  assert.equal(d.move(hall, 10, 10), true);
  assert.equal(d.entityAt(13, 13), hall);
  d.place('footman', 1, 1, 30);
  d.setPlayerCount(1);
  assert.equal(d.entities.length, 2);
  d.setPlayerCount(5);
  assert.equal(d.players[4].controller, 'idle');
});

test('renaming a region follows it into the triggers', () => {
  const d = new EditorDoc(EditorDoc.blank(32));
  const r = d.addRegion(8, 9, 3, 4);
  assert.deepEqual(r, { name: 'region 1', x: 3, y: 4, w: 6, h: 6 });
  d.addRegion(0, 0, 1, 1);
  const t = d.addTrigger();
  t.when.push(newPart(CONDITIONS, 'unitsIn', d.regions));
  t.then.push(newPart(ACTIONS, 'blast', d.regions));
  assert.equal(d.renameRegion(r, 'region 2'), false);
  assert.equal(d.renameRegion(r, 'gate'), true);
  assert.equal(t.when[1].region, 'gate');
  assert.equal(t.then[1].region, 'gate');
  assert.deepEqual(d.check().problems.filter((p) => /region/.test(p)), []);
});

test('every kind of condition and action has a form that passes the check', () => {
  const d = new EditorDoc(EditorDoc.blank(32));
  d.addRegion(1, 1, 4, 4);
  const t = d.addTrigger();
  t.when = Object.keys(CONDITIONS).map((k) => newPart(CONDITIONS, k, d.regions));
  t.then = Object.keys(ACTIONS).map((k) => newPart(ACTIONS, k, d.regions));
  const { scenario } = d.check();
  assert.deepEqual(scenario.triggers[0], JSON.parse(JSON.stringify(t)));
});

test('a random battlefield can be saved and played', () => {
  for (const n of [2, 3, 4]) {
    const { scenario, problems } = checkScenario(EditorDoc.random(64, n, 'mainland', 9));
    assert.deepEqual(problems, []);
    const g = new Game({ scenario, seed: 1 });
    assert.equal(g.units.length, 3 * n);
    for (let i = 0; i < 600; i++) g.update(1 / 60);
    assert.equal(g.winner, null);
  }
});

test('ships, platforms and shipyards each go only where they can stand', () => {
  const d = new EditorDoc(EditorDoc.blank(32));
  for (let y = 0; y < 32; y++) for (let x = 16; x < 32; x++) d.setTile(x, y, T.WATER);
  assert.equal(d.canPlace('footman', 20, 5), false);
  assert.ok(d.place('footman', 0, 3, 3));
  assert.equal(d.canPlace('destroyer', 5, 5), false);
  assert.ok(d.place('destroyer', 0, 20, 5));
  assert.ok(d.place('flyer', 0, 24, 5));
  assert.equal(d.canPlace('shipyard', 5, 10), false, 'inland');
  assert.equal(d.canPlace('shipyard', 22, 10), false, 'out at sea');
  assert.ok(d.place('shipyard', 0, 14, 10));
  assert.equal(d.canPlace('oilpatch', 5, 20), false);
  assert.equal(d.place('oilpatch', 0, 22, 20).owner, -1);
  d.setTile(20, 5, T.GRASS);
  assert.equal(d.get(20, 5), T.WATER, 'a ship keeps its water');
  const { problems } = d.check();
  assert.deepEqual(problems.filter((p) => !/loses? at once/.test(p)), []);
});

test('random islands can be saved and played', () => {
  const { scenario, problems } = checkScenario(EditorDoc.random(96, 2, 'islands', 4));
  assert.deepEqual(problems, []);
  assert.ok(scenario.entities.some((e) => e.type === 'oilpatch' && e.oil > 0));
  const g = new Game({ scenario, seed: 1 });
  for (let i = 0; i < 600; i++) g.update(1 / 60);
  assert.equal(g.winner, null);
});

test('undoing across two maps also brings back where the map is saved', () => {
  const d = new EditorDoc({ ...EditorDoc.blank(), name: 'First' });
  d.origin.id = 'own-1';
  d.replace({ ...EditorDoc.blank(), name: 'Second' }, 'own-2');
  assert.equal(d.origin.id, 'own-2');
  d.undo();
  assert.deepEqual([d.name, d.origin.id], ['First', 'own-1']);
  d.redo();
  assert.deepEqual([d.name, d.origin.id], ['Second', 'own-2']);
});

test('a town hall can be a keep and a tower can have a gun from the start', () => {
  const d = new EditorDoc(EditorDoc.blank());
  const hall = d.place('townhall', 0, 5, 5);
  const tower = d.place('tower', 1, 20, 20);
  const farm = d.place('farm', 1, 25, 25);
  for (const e of [hall, tower, farm]) e.grown = true;
  const { scenario } = checkScenario(JSON.parse(JSON.stringify(d.toScenario())));
  assert.deepEqual(scenario.entities.map((e) => !!e.grown), [true, true, false], 'a farm has nothing to grow into');
  const g = new Game({ scenario, seed: 1 });
  assert.deepEqual(g.buildings.map((b) => b.tier), [2, 2, 1]);
  assert.ok(g.requirementsMet(0, ['keep']));
});

test('a map nobody can play yet can be worked on, but not started', () => {
  const d = new EditorDoc(EditorDoc.blank());
  for (const p of d.players) p.controller = 'ai';
  assert.ok(d.check().problems.some((p) => /at least one player/.test(p)));
  assert.throws(() => checkScenario(d.toScenario()), /at least one player/);
});
