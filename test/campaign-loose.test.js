import test from 'node:test';
import assert from 'node:assert/strict';
import { STEP } from '../src/config.js';
import { Game } from '../src/game.js';
import { checkScenario } from '../src/scenario.js';
import { CAMPAIGNS, LINES } from '../src/campaign/story.js';
import { looseMissions } from '../src/campaign/loose.js';
import { AUDIO } from '../src/audio-manifest.js';

const IDS = ['l1', 'l2', 'l3'];
const YOU = 0;
const ORCS = 1;
const FRIENDS = 2;
const GREY = 4;

function start(id, seed = 1) {
  const { scenario, problems } = checkScenario(looseMissions[id]());
  assert.deepEqual(problems, []);
  const g = new Game({ scenario, seed });
  g.heard = [];
  return g;
}

function run(g, seconds) {
  for (let i = 0; i < seconds * 60 && g.winner === null; i++) {
    g.update(STEP);
    for (const e of g.events) if (e.type === 'talk') g.heard.push(e.clip);
    g.events.length = 0;
  }
}

const all = (g, owner, type = null) => g.units.filter((u) => !u.dead && u.owner === owner && (!type || u.type === type));
const one = (g, owner, type) => all(g, owner, type)[0];
const built = (g, owner, type = null) => g.buildings.filter((b) => !b.dead && b.owner === owner && (!type || b.type === type));
const move = (g, u, region) => g.triggers.teleport(u, g.triggers.center(region));
const counter = (g, name) => g.triggers.counters[name] || 0;
const lost = (g) => g.winner !== null && g.winner !== g.players[YOU].team;
const won = (g) => g.winner === g.players[YOU].team;
// Nobody to fight, so that a test sees only the triggers.
const disarm = (g) => {
  for (const u of g.units) if (u.owner !== YOU) u.peaceful = true;
  for (const b of g.buildings) if (b.owner !== YOU && b.canAttack()) g.kill(b);
};
const walk = (g, from, region) => {
  const a = g.triggers.center(from);
  const c = g.triggers.center(region);
  return g.findPath({ id: 0, moves: 'land', tx: a.x, ty: a.y }, { x: c.x, y: c.y, w: 1, h: 1 }, 2, false).reached;
};

for (const id of IDS) {
  test(`${id} is a sound map`, () => {
    const raw = looseMissions[id]();
    assert.deepEqual(looseMissions[id](), raw, 'the same every time');
    const { scenario, problems } = checkScenario(raw);
    assert.deepEqual(problems, []);
    assert.deepEqual(checkScenario(scenario).scenario, scenario);
    assert.equal(scenario.entities.length, raw.entities.length);
    assert.equal(scenario.elimination, false);
    assert.ok(raw.size >= 64 && raw.size <= 96);
    const g = new Game({ scenario, seed: 1 });
    assert.equal(g.units.length + g.buildings.length, scenario.entities.length, 'everything found room');
  });

  test(`${id} speaks its whole script`, () => {
    const spoken = looseMissions[id]().triggers.flatMap((t) => t.then).filter((a) => a.type === 'talk');
    const script = Object.keys(LINES).filter((l) => l.startsWith(`${id}_`));
    assert.deepEqual([...new Set(spoken.map((a) => a.clip))].sort(), script.sort());
    for (const a of spoken) assert.deepEqual([a.who, a.text], LINES[a.clip]);
  });
}

test('every line of the story has a recording', () => {
  const lines = [...Object.keys(LINES), ...Object.entries(CAMPAIGNS).flatMap(([side, c]) => [...c.missions.map((m) => `${m.id}_brief`), `${side}_end`])];
  for (const line of lines) assert.ok(AUDIO.story[line] > 0.5, line);
});

for (const [id, hero] of [['l1', 'captain'], ['l3', 'captain'], ['l3', 'champion']]) {
  test(`${id} is lost with its ${hero}`, () => {
    const g = start(id);
    run(g, 2);
    assert.equal(g.winner, null);
    g.kill(one(g, YOU, hero));
    run(g, 1);
    assert.ok(lost(g));
  });
}

// ---- 1. A Small Amount of Powder ----------------------------------------------------------------

test('l1: nobody gets out of the cove without powder', () => {
  const g = start('l1');
  assert.ok(!walk(g, 'cove', 'valley'));
  assert.ok(walk(g, 'valley', 'quarry'), 'the guarded road');
  assert.ok(!walk(g, 'valley', 'glade') && !walk(g, 'glade', 'quarry'), 'the way round is shut twice');
});

test('l1: three kegs open the way round, and more come when they are gone', () => {
  const g = start('l1');
  disarm(g);
  run(g, 1);
  const blow = (x, y) => {
    const keg = one(g, YOU, 'barrow');
    g.issue(YOU, { t: 'blast', ids: [keg.id], x, y });
    for (let t = 0; t < 60 && !keg.dead; t++) run(g, 1);
    assert.ok(keg.dead, `the keg for ${x},${y}`);
  };
  // The door, the wood and the wall, each with one click from where the last hole led.
  blow(24, 47);
  assert.ok(walk(g, 'cove', 'valley'));
  blow(29, 39);
  assert.ok(walk(g, 'valley', 'glade'));
  blow(36, 25);
  assert.ok(walk(g, 'glade', 'quarry'));
  run(g, 30);
  assert.equal(all(g, YOU, 'barrow').length, 2);
});

test('l1: free the diggers and bring six of them to the boats', () => {
  const g = start('l1');
  disarm(g);
  run(g, 1);
  assert.equal(all(g, FRIENDS, 'peasant').length, 9);
  for (const b of built(g, GREY, 'barracks')) g.kill(b);
  move(g, one(g, YOU, 'footman'), 'quarry');
  run(g, 2);
  assert.equal(all(g, YOU, 'peasant').length, 0, 'not while they are guarded');
  const q = g.triggers.regions.find((r) => r.name === 'quarry');
  for (const u of all(g, GREY)) if (u.tx >= q.x && u.tx < q.x + q.w && u.ty >= q.y && u.ty < q.y + q.h) g.kill(u);
  run(g, 2);
  const diggers = all(g, YOU, 'peasant');
  assert.equal(diggers.length, 9);
  assert.ok(diggers.every((u) => !u.invincible));
  for (const u of diggers.slice(0, 5)) move(g, u, 'cove');
  run(g, 5);
  assert.equal(g.winner, null, 'five are not enough');
  move(g, diggers[5], 'cove');
  run(g, 2);
  assert.ok(won(g));
  assert.equal(g.heard.at(-1), 'l1_6');
});

test('l1 is lost with too many of the diggers', () => {
  const g = start('l1');
  disarm(g);
  run(g, 1);
  for (const u of all(g, GREY)) g.kill(u);
  move(g, one(g, YOU, 'footman'), 'quarry');
  run(g, 1);
  for (const u of all(g, YOU, 'peasant').slice(0, 4)) g.kill(u);
  run(g, 3);
  assert.ok(lost(g));
});

// ---- 2. What Moves Below ------------------------------------------------------------------------

test('l2: fifteen barges sail, and six at the Works are too many', () => {
  const barges = looseMissions.l2().triggers.flatMap((t) => t.then).filter((a) => a.type === 'spawn' && a.unit === 'transport').reduce((n, a) => n + a.count, 0);
  assert.equal(barges, 15);
  const g = start('l2');
  run(g, 700);
  assert.ok(lost(g), 'nobody stopped them');
  assert.ok(counter(g, 'through') >= 6);
});

test('l2 is won when the last convoy is gone and few got through', () => {
  const g = start('l2');
  for (const b of built(g, GREY, 'tower')) g.kill(b);
  for (let t = 0; t < 740 && g.winner === null; t++) {
    run(g, 1);
    for (const u of all(g, GREY)) g.kill(u);
  }
  assert.ok(won(g));
  assert.equal(counter(g, 'through'), 0);
  assert.deepEqual(g.heard, ['l2_1', 'l2_2', 'l2_3', 'l2_4', 'l2_5', 'l2_6']);
});

test('l2 is lost when nobody is left to go under', () => {
  const g = start('l2');
  run(g, 1);
  for (const e of [...all(g, YOU, 'diver'), ...all(g, YOU, 'peasant'), ...built(g, YOU, 'shipyard')]) g.kill(e);
  run(g, 1);
  assert.ok(lost(g));
});

// ---- 3. The Lid ---------------------------------------------------------------------------------

test('l3: three foundries, and the lid comes down', () => {
  const g = start('l3');
  disarm(g);
  run(g, 2);
  const foundries = built(g, GREY, 'foundry');
  assert.equal(foundries.length, 3);
  assert.ok(!walk(g, 'old-gate', 'ridge') && walk(g, 'town', 'works') && walk(g, 'town', 'old-gate'));
  g.kill(foundries[0]);
  run(g, 1);
  g.kill(foundries[1]);
  run(g, 1);
  assert.equal(g.winner, null);
  g.kill(foundries[2]);
  run(g, 1);
  assert.ok(won(g));
  assert.deepEqual(g.heard, ['l3_1', 'l3_2', 'l3_3', 'l3_4', 'l3_5', 'l3_6', 'l3_7', 'l3_8']);
});

test('l3: the clans fight on the same side, and the lid does not wait', () => {
  const g = start('l3');
  assert.equal(g.players[ORCS].team, g.players[YOU].team);
  const end = looseMissions.l3().triggers.find((t) => t.name === 'Closed');
  assert.ok(end.when[0].seconds === 2400 && end.then.some((a) => a.type === 'lose'));
});
