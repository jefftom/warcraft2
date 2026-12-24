import test from 'node:test';
import assert from 'node:assert/strict';
import { STEP, T } from '../src/config.js';
import { Game } from '../src/game.js';
import { checkScenario } from '../src/scenario.js';
import { LINES } from '../src/campaign/story.js';
import { humanMissions } from '../src/campaign/humans.js';

const IDS = ['h1', 'h2', 'h3', 'h4', 'h5'];
const YOU = 0;
const ORCS = 1;
const GREY = 4;

function start(id, seed = 1) {
  const { scenario, problems } = checkScenario(humanMissions[id]());
  assert.deepEqual(problems, []);
  const g = new Game({ scenario, seed });
  g.heard = [];
  return g;
}

function run(g, seconds, each = null) {
  for (let i = 0; i < seconds * 60 && g.winner === null; i++) {
    g.update(STEP);
    for (const e of g.events) if (e.type === 'talk') g.heard.push(e.clip);
    g.events.length = 0;
    if (each && i % 30 === 0) each();
  }
}

const all = (g, owner, type = null) => g.units.filter((u) => !u.dead && u.owner === owner && (!type || u.type === type));
const one = (g, owner, type) => all(g, owner, type)[0];
const built = (g, owner, type = null) => g.buildings.filter((b) => !b.dead && b.owner === owner && (!type || b.type === type));
const spot = (g, region) => g.triggers.center(region);
const move = (g, u, region) => g.triggers.teleport(u, spot(g, region));
const lost = (g) => g.winner !== null && g.winner !== g.players[YOU].team;
const won = (g) => g.winner === g.players[YOU].team;
// Nobody to fight, so that a test sees only the triggers.
const disarm = (g) => {
  for (const u of g.units) u.peaceful = true;
  for (const b of g.buildings) if (b.owner !== YOU && b.canAttack()) g.kill(b);
};
const walk = (g, from, to) => {
  const a = spot(g, from);
  const b = spot(g, to);
  return g.findPath({ id: 0, moves: 'land', tx: a.x, ty: a.y }, { x: b.x, y: b.y, w: 1, h: 1 }, 2, false).reached;
};
const sail = (g, ship, region) => {
  const c = spot(g, region);
  return Boolean(g.findLanding(ship, c.x, c.y));
};

// A new ship on the open water nearest to the middle of a region.
const launch = (g, type, region) => {
  const c = spot(g, region);
  for (let d = 0; d < 12; d++) {
    for (let y = c.y - d; y <= c.y + d; y++) for (let x = c.x - d; x <= c.x + d; x++) if (g.map.isSea(x, y) && !g.unitAt(x, y, 'sea')) return g.addUnit(type, YOU, x, y);
  }
  throw new Error(`no water near ${region}`);
};

for (const id of IDS) {
  test(`${id} is a sound map`, () => {
    const raw = humanMissions[id]();
    assert.deepEqual(humanMissions[id](), raw, 'the same every time');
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
    const spoken = humanMissions[id]().triggers.flatMap((t) => t.then).filter((a) => a.type === 'talk');
    const script = Object.keys(LINES).filter((l) => l.startsWith(`${id}_`));
    assert.deepEqual([...new Set(spoken.map((a) => a.clip))].sort(), script.sort());
    for (const a of spoken) assert.deepEqual([a.who, a.text], LINES[a.clip]);
  });

  test(`${id} is lost when a hero falls`, () => {
    let heroes = 0;
    for (const hero of ['champion', 'captain']) {
      const g = start(id);
      run(g, 2);
      const u = one(g, YOU, hero);
      if (!u) continue;
      heroes++;
      assert.equal(g.winner, null);
      g.kill(u);
      run(g, 1);
      assert.ok(lost(g), `${hero}: winner ${g.winner}`);
    }
    assert.ok(heroes > 0);
  });
}

for (const id of ['h2', 'h3', 'h4', 'h5']) {
  test(`${id} is lost when nobody is left to rebuild the town`, () => {
    const g = start(id);
    run(g, 2);
    for (const e of [...all(g, YOU).filter((u) => !u.def.hero), ...built(g, YOU)]) g.kill(e);
    run(g, 1);
    assert.ok(lost(g));
  });
}

test('a hero aboard a ship is not a lost hero', () => {
  const g = start('h5');
  run(g, 1);
  g.board(one(g, YOU, 'champion'), one(g, YOU, 'transport'));
  run(g, 2);
  assert.equal(g.winner, null);
});

test('new ships and buildings come in step with the story', () => {
  const locked = Object.fromEntries(IDS.map((id) => [id, new Set(humanMissions[id]().players[YOU].locked)]));
  for (const x of ['shipyard', 'foundry', 'roost', 'knight', 'blacksmith']) assert.ok(locked.h1.has(x), `h1 ${x}`);
  for (const x of ['tanker', 'destroyer', 'battleship']) assert.ok(locked.h2.has(x), `h2 ${x}`);
  for (const x of ['shipyard', 'transport']) assert.ok(!locked.h2.has(x), `h2 ${x}`);
  for (const x of ['tanker', 'destroyer', 'blacksmith', 'knight', 'oilplatform']) assert.ok(!locked.h3.has(x), `h3 ${x}`);
  for (const x of ['foundry', 'catapult', 'battleship']) assert.ok(locked.h3.has(x) && !locked.h4.has(x), `h3/h4 ${x}`);
  assert.equal(locked.h5.size, 0);
});

// ---- the goals, one mission after the other -----------------------------------------------------

test('h1: save the village, find the camp, break it', () => {
  const g = start('h1');
  assert.ok(walk(g, 'road', 'village') && walk(g, 'village', 'camp') && walk(g, 'village', 'watchpost'));
  disarm(g);
  run(g, 3);
  assert.equal(all(g, YOU, 'peasant').length, 0);
  for (const u of all(g, ORCS)) {
    const v = g.triggers.regions.find((r) => r.name === 'village');
    if (u.tx >= v.x && u.tx < v.x + v.w && u.ty >= v.y && u.ty < v.y + v.h) g.kill(u);
  }
  move(g, one(g, YOU, 'champion'), 'village');
  run(g, 2);
  assert.deepEqual(g.heard, ['h1_1', 'h1_2', 'h1_3']);
  assert.ok(all(g, YOU, 'peasant').length >= 4);
  move(g, one(g, YOU, 'footman'), 'camp');
  run(g, 1);
  assert.equal(g.heard.at(-1), 'h1_4');
  assert.equal(g.winner, null);
  for (const type of ['footman', 'archer']) for (const u of all(g, ORCS, type)) g.kill(u);
  run(g, 20);
  assert.ok(won(g));
  assert.equal(g.heard.at(-1), 'h1_5');
});

test('h2: fetch the Captain home', () => {
  const g = start('h2');
  assert.ok(!walk(g, 'town', 'wren'), 'only a boat gets there');
  disarm(g);
  run(g, 3);
  assert.equal(one(g, YOU, 'captain'), undefined);
  const ship = launch(g, 'transport', 'north-channel');
  for (const region of ['town', 'wren', 'skerry', 'mossback']) assert.ok(sail(g, ship, region), region);
  move(g, one(g, YOU, 'champion'), 'wren');
  run(g, 3);
  assert.ok(one(g, YOU, 'captain'));
  assert.deepEqual(g.heard, ['h2_1', 'h2_2', 'h2_3', 'h2_4']);
  move(g, one(g, YOU, 'champion'), 'town');
  run(g, 2);
  assert.equal(g.winner, null, 'not without the Captain');
  move(g, one(g, YOU, 'captain'), 'town');
  run(g, 2);
  assert.ok(won(g));
  assert.equal(g.heard.at(-1), 'h2_5');
});

test('h2 is lost with the Captain once she has joined', () => {
  const g = start('h2');
  disarm(g);
  run(g, 1);
  move(g, one(g, YOU, 'champion'), 'wren');
  run(g, 3);
  g.kill(one(g, YOU, 'captain'));
  run(g, 1);
  assert.ok(lost(g));
});

test('h3: strike oil and burn both harbours', () => {
  const g = start('h3');
  run(g, 2);
  const tanker = launch(g, 'tanker', 'black-water');
  const patch = g.buildings.filter((b) => b.type === 'oilpatch').find((b) => g.canPlace('oilplatform', YOU, b.x, b.y, tanker).ok);
  assert.ok(patch, 'a rig can be built at once');
  const ship = launch(g, 'destroyer', 'tar-water');
  ship.peaceful = true;
  run(g, 1);
  assert.deepEqual(g.heard, ['h3_1', 'h3_2', 'h3_3']);
  for (const b of built(g, 2, 'shipyard')) g.kill(b);
  run(g, 1);
  assert.equal(g.winner, null);
  for (const b of built(g, ORCS, 'shipyard')) g.kill(b);
  run(g, 1);
  assert.ok(won(g));
  assert.deepEqual(g.heard.slice(-2), ['h3_4', 'h3_5']);
});

// Breaks the orc camp, which rings the bell.
function ring() {
  const g = start('h4');
  assert.ok(walk(g, 'south-beach', 'hill'));
  disarm(g);
  run(g, 4);
  for (const b of built(g, ORCS, 'townhall')) g.kill(b);
  run(g, 8);
  assert.deepEqual(g.heard, ['h4_1', 'h4_2', 'h4_3', 'h4_4']);
  assert.ok(!g.isHostile({ owner: YOU }, { owner: ORCS }), 'friends now');
  for (const u of all(g, GREY)) g.kill(u);
  return g;
}

test('h4: the bell, the ferries and the end of Hollow Isle', () => {
  const g = ring();
  const ferries = all(g, YOU, 'transport').length;
  run(g, 15);
  assert.equal(g.heard.at(-1), 'h4_5');
  assert.equal(all(g, YOU, 'transport').length, ferries + 2);
  const isle = g.triggers.regions.find((r) => r.name === 'isle');
  const dry = () => {
    let n = 0;
    for (let y = isle.y; y < isle.y + isle.h; y++) for (let x = isle.x; x < isle.x + isle.w; x++) if (g.map.get(x, y) !== T.WATER && g.map.get(x, y) !== T.ROCK) n++;
    return n;
  };
  const before = dry();
  run(g, 30);
  assert.equal(dry(), before, 'time to get going');
  run(g, 60);
  assert.ok(dry() < before && walk(g, 'south-beach', 'south-beach'), 'the beach goes last');
  assert.equal(g.winner, null);
  run(g, 120, () => {
    for (const u of all(g, GREY)) g.kill(u);
  });
  assert.equal(dry(), 0);
  assert.ok(won(g));
  assert.equal(g.heard.at(-1), 'h4_6');
});

test('h4 is lost when a hero stays on the sinking island', () => {
  const g = ring();
  move(g, one(g, YOU, 'captain'), 'south-beach');
  run(g, 240, () => {
    for (const u of all(g, GREY)) g.kill(u);
  });
  assert.ok(lost(g));
});

test('h5: the bell takes the sand, never the hill', () => {
  const g = start('h5');
  const tides = g.triggers.regions.filter((r) => r.name.startsWith('tide-'));
  const under = (e) => tides.filter((r) => e.x < r.x + r.w && e.x + (e.def?.size || 1) > r.x && e.y < r.y + r.h && e.y + (e.def?.size || 1) > r.y);
  for (const b of built(g, YOU)) if (!b.def.site) assert.deepEqual(under(b), [], `${b.type} stays dry`);
  for (const b of g.buildings) if (b.type === 'goldmine') assert.deepEqual(under(b), [], 'mines stay dry');
  disarm(g);
  const quiet = () => {
    for (const u of all(g, GREY)) g.kill(u);
  };
  const home = g.triggers.regions.find((r) => r.name === 'home');
  const land = () => {
    let n = 0;
    for (let y = home.y; y < home.y + home.h; y++) for (let x = home.x; x < home.x + home.w; x++) if (g.map.get(x, y) !== T.WATER) n++;
    return n;
  };
  const town = () => built(g, YOU).length;
  const before = land();
  const houses = town();
  run(g, 236, quiet);
  assert.equal(land(), before);
  assert.deepEqual(g.heard, ['h5_1', 'h5_2']);
  run(g, 22, quiet);
  assert.equal(g.heard.at(-1), 'h5_4');
  const after = land();
  assert.ok(after < before && after > before / 2);
  assert.equal(town(), houses);
  assert.equal(g.winner, null);
});

test('h5: a ferry can still land when only the hill is left', () => {
  const g = start('h5');
  for (const r of g.triggers.regions) if (r.name.startsWith('tide-')) g.flood(r);
  const hall = built(g, YOU, 'townhall')[0];
  let shore = 0;
  for (let y = 48; y < 96; y++) {
    for (let x = 0; x < 46; x++) {
      if (!g.isPassable(x, y) || ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g.map.isSea(x + dx, y + dy))) continue;
      const near = g.findPath({ id: 0, moves: 'land', tx: x, ty: y }, hall.rect(), 2, false).reached;
      assert.ok(near, `the shore at ${x},${y} is not walled off`);
      shore++;
    }
  }
  assert.ok(shore > 40, `${shore} tiles of shore`);
});

test('h5: Gorra keeps to her rock when somebody points there', () => {
  const g = start('h5');
  const gorra = one(g, ORCS, 'champion');
  const { tx, ty } = gorra;
  g.issue(YOU, { t: 'point', x: tx, y: ty });
  const ai = g.ai.find((a) => a.owner === ORCS);
  assert.ok(ai.call.ids.length && !ai.call.ids.includes(gorra.id));
  run(g, 60);
  assert.deepEqual([gorra.tx, gorra.ty, gorra.order?.type], [tx, ty, 'hold']);
});

test('h5: break the bell', () => {
  const g = start('h5');
  const ship = one(g, YOU, 'transport');
  for (const region of ['iron-isle', 'teapot', 'town']) assert.ok(sail(g, ship, region), region);
  assert.ok(walk(g, 'iron-isle', 'yard'));
  disarm(g);
  run(g, 21);
  move(g, one(g, YOU, 'footman'), 'iron-isle');
  run(g, 1);
  assert.equal(g.heard.at(-1), 'h5_3');
  assert.equal(g.winner, null);
  g.kill(built(g, GREY, 'belltower')[0]);
  run(g, 1);
  assert.ok(won(g));
  assert.deepEqual(g.heard.slice(-2), ['h5_5', 'h5_6']);
});
