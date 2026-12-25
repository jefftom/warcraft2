import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { STEP } from '../src/config.js';
import { Coach, STEP_IDS } from '../src/coach.js';

// Just enough of a page for one card.
function card() {
  const parts = { b: {}, p: {}, button: { on: null, addEventListener: (_, f) => (parts.button.on = f), removeEventListener: () => (parts.button.on = null) } };
  return { hidden: true, parts, querySelector: (q) => parts[q] };
}

function setup(known = []) {
  const game = new Game({ seed: 5, players: [{}, { controller: 'idle' }] });
  const picked = [];
  const controller = { groups: new Map(), options: { edges: true }, ownSelectedUnits: () => picked, getCommands: () => (picked.length ? [{ id: 'build', hotkey: 'B' }] : []) };
  const at = { x: 0, y: 0 };
  const el = card();
  const done = [];
  const coach = new Coach({ game, controller, me: 0, center: () => ({ ...at }) }, el, known, (id) => done.push(id));
  const run = (seconds, quiet) => {
    for (let t = 0; t < seconds; t += 0.1) coach.update(0.1, quiet);
  };
  return { game, picked, at, el, done, coach, run };
}

test('the coach shows one card at a time and moves on once it is done', () => {
  const { game, picked, at, el, done, run } = setup();
  run(0.2);
  // No soldiers yet, so it starts with the camera.
  assert.equal(el.hidden, false);
  assert.match(el.parts.b.textContent, /Look around/);
  at.x = 400;
  run(0.2);
  assert.deepEqual(done, ['camera']);
  assert.equal(el.hidden, true);
  run(3);
  assert.match(el.parts.b.textContent, /work/);
  const worker = game.units.find((u) => u.owner === 0);
  const mine = game.buildings.find((b) => b.type === 'goldmine');
  worker.setOrder(game, { type: 'harvest', target: mine.id });
  run(3);
  assert.match(el.parts.p.textContent, /only they can build/);
  picked.push(worker);
  run(0.2);
  assert.match(el.parts.p.textContent, /Press B/);
});

test('the coach is quiet during conversations, skips what is known and can be sent away', () => {
  const a = setup(STEP_IDS.filter((id) => id !== 'mine'));
  a.run(2, true);
  assert.equal(a.el.hidden, true);
  a.run(2);
  assert.match(a.el.parts.b.textContent, /work/);
  a.el.parts.button.on();
  assert.deepEqual(a.done, [null]);
  a.run(5);
  assert.equal(a.el.hidden, true);
});

test('a campaign difficulty changes how hard the enemy hits', () => {
  const hurt = (might) => {
    const game = new Game({ seed: 9, players: [{ controller: 'idle' }, { controller: 'idle', might }] });
    const victim = game.addUnit('footman', 0, 30, 30);
    victim.hp = victim.maxHp = 10000;
    const enemy = game.addUnit('footman', 1, 31, 30);
    for (let i = 0; i < 200; i++) game.dealDamage(enemy, victim);
    game.update(STEP);
    return 10000 - victim.hp;
  };
  const usual = hurt(100);
  assert.ok(hurt(65) < usual * 0.75 && hurt(65) > usual * 0.5);
  assert.ok(hurt(130) > usual * 1.2);
  assert.equal(hurt(undefined), usual);
});
