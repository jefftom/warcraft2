import test from 'node:test';
import assert from 'node:assert/strict';
import { STEP } from '../src/config.js';
import { Game } from '../src/game.js';
import { checkScenario } from '../src/scenario.js';
import { LINES } from '../src/campaign/story.js';
import { orcMissions } from '../src/campaign/orcs.js';

const IDS = ['o1', 'o2', 'o3', 'o4', 'o5'];
const YOU = 0;
const BLUE = 1;
const GREY = 4;

function start(id, seed = 1) {
  const { scenario, problems } = checkScenario(orcMissions[id]());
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
const move = (g, u, region) => g.triggers.teleport(u, g.triggers.center(region));
const counter = (g, name) => g.triggers.counters[name] || 0;
const lost = (g) => g.winner !== null && g.winner !== g.players[YOU].team;
const won = (g) => g.winner === g.players[YOU].team;
// Nobody to fight, so that a test sees only the triggers.
const disarm = (g) => {
  for (const u of g.units) u.peaceful = true;
  for (const b of g.buildings) if (b.owner !== YOU && b.canAttack()) g.kill(b);
};
const walk = (g, from, region) => {
  const c = g.triggers.center(region);
  return g.findPath({ id: 0, moves: 'land', tx: from[0], ty: from[1] }, { x: c.x, y: c.y, w: 1, h: 1 }, 2, false).reached;
};

for (const id of IDS) {
  test(`${id} is a sound map`, () => {
    const raw = orcMissions[id]();
    assert.deepEqual(orcMissions[id](), raw, 'the same every time');
    const { scenario, problems } = checkScenario(raw);
    assert.deepEqual(problems, []);
    assert.deepEqual(checkScenario(scenario).scenario, scenario);
    assert.equal(scenario.entities.length, raw.entities.length);
    assert.equal(scenario.elimination, false);
    const g = new Game({ scenario, seed: 1 });
    assert.equal(g.units.length + g.buildings.length, scenario.entities.length, 'everything found room');
  });

  test(`${id} speaks its whole script`, () => {
    const spoken = orcMissions[id]().triggers.flatMap((t) => t.then).filter((a) => a.type === 'talk');
    const script = Object.keys(LINES).filter((l) => l.startsWith(`${id}_`));
    assert.deepEqual([...new Set(spoken.map((a) => a.clip))].sort(), script.sort());
    for (const a of spoken) assert.deepEqual([a.who, a.text], LINES[a.clip]);
  });

  test(`${id} is lost when a hero falls`, () => {
    for (const hero of ['champion', 'captain']) {
      const g = start(id);
      run(g, 2);
      const u = one(g, YOU, hero);
      if (!u) continue;
      assert.equal(g.winner, null);
      g.kill(u);
      run(g, 1);
      assert.ok(lost(g), `${hero}: winner ${g.winner}`);
    }
  });
}

for (const id of ['o2', 'o3', 'o4', 'o5']) {
  test(`${id} is lost when nobody is left to rebuild the camp`, () => {
    const g = start(id);
    run(g, 2);
    for (const e of [...all(g, YOU, 'peasant'), ...g.buildings.filter((b) => b.owner === YOU)]) g.kill(e);
    run(g, 1);
    assert.ok(lost(g));
  });
}

// ---- 1 -------------------------------------------------------------------------

test('o1: everybody on the road can reach the beach', () => {
  const g = start('o1');
  for (const r of ['Hogwallow', 'Low Mill', 'Stony Nook', 'Oak End', 'beach']) assert.ok(walk(g, [11, 52], r), r);
});

test('o1: whoever stays behind drowns', () => {
  const g = start('o1');
  run(g, 90);
  assert.ok(lost(g));
  assert.ok(counter(g, 'sea') >= 2);
  assert.ok(g.heard.includes('o1_2'));
});

test('o1: too few Peons is a defeat', () => {
  const g = start('o1');
  disarm(g);
  run(g, 2);
  move(g, one(g, YOU, 'champion'), 'beach');
  for (const u of all(g, YOU, 'peasant')) g.kill(u);
  run(g, 420);
  assert.ok(lost(g));
  assert.match(g.triggers.objectives[YOU], /Fewer than six/);
});

test('o1: marching along the road and boarding the rafts wins', () => {
  const g = start('o1', 3);
  const road = [[18, 45], [23, 38], [28, 30], [32, 27], [37, 33], [42, 41], [44, 46], [46, 52], [49, 59], [53, 66], [59, 66], [65, 59], [70, 51], [72, 43], [73, 36], [75, 29], [81, 33], [84, 41], [87, 49]];
  let leg = 0;
  run(g, 480, () => {
    const gorra = one(g, YOU, 'champion');
    if (!gorra) return;
    const ashore = all(g, YOU).filter((u) => !u.hidden && u.moves === 'land');
    const people = ashore.filter((u) => u.isWorker || u.def.hero);
    if (counter(g, 'beach')) {
      // Peons and Gorra first, spread over the rafts.
      all(g, YOU, 'transport').forEach((raft, i) => {
        const go = people.filter((u, k) => k % 3 === i && u.order?.type !== 'board').map((u) => u.id);
        if (go.length) g.issue(YOU, { t: 'board', ids: go, target: raft.id });
      });
      return;
    }
    const foe = all(g, GREY).some((u) => Math.hypot(u.tx - gorra.tx, u.ty - gorra.ty) < 9);
    if (!foe && Math.hypot(gorra.tx - road[leg][0], gorra.ty - road[leg][1]) < 3 && leg < road.length - 1) leg++;
    const send = (units, [x, y], attack) => g.issue(YOU, { t: 'move', ids: units.filter((u) => !u.order || u.order.type === 'move').map((u) => u.id), x, y, attack });
    send(ashore.filter((u) => u.isMilitary), road[leg], true);
    send(ashore.filter((u) => u.isWorker), road[Math.max(0, leg - (foe ? 1 : 0))], false);
  });
  assert.ok(won(g), `winner ${g.winner} at ${Math.round(g.time)} s: ${g.triggers.status(YOU).text}`);
  assert.deepEqual([...new Set(g.heard)].sort(), ['o1_1', 'o1_2', 'o1_3', 'o1_4', 'o1_5']);
});

// ---- 2 -------------------------------------------------------------------------

test('o2: the mines, the wreck and the guard post can all be walked to', () => {
  const g = start('o2');
  for (const r of ['inland mine', 'wreck', 'post', 'north beach', 'east road']) assert.ok(walk(g, [30, 43], r), r);
});

test('o2: gold and lumber at the same time win, one of them does not', () => {
  const g = start('o2');
  run(g, 1);
  g.players[YOU].gold = 5000;
  run(g, 1);
  assert.equal(g.winner, null);
  Object.assign(g.players[YOU], { gold: 1990, wood: 1000 });
  run(g, 1);
  assert.equal(g.winner, null);
  g.players[YOU].gold = 2000;
  run(g, 1);
  assert.ok(won(g));
  assert.ok(g.heard.includes('o2_5'));
});

test('o2: the Marshal shouts and leaves unharmed, and the patrols come by land and by sea', () => {
  const g = start('o2');
  for (const u of all(g, YOU)) u.invincible = true;
  for (const b of g.buildings) b.invincible = true;
  run(g, 130);
  const thorne = one(g, BLUE, 'champion');
  const { x, y, w, h } = g.triggers.region('post');
  assert.ok(thorne.tx >= x - 1 && thorne.tx <= x + w && thorne.ty >= y - 1 && thorne.ty <= y + h, `at ${thorne.tx}, ${thorne.ty}`);
  assert.deepEqual(g.heard, ['o2_1', 'o2_2', 'o2_3', 'o2_4']);
  g.applyHit(thorne, { damage: 9999, pierce: 0 }, 0, YOU);
  assert.equal(thorne.dead, false);
  const camp = g.triggers.center('camp');
  let near = 0;
  run(g, 130, () => (near = Math.max(near, all(g, BLUE).filter((u) => Math.hypot(u.tx - camp.x, u.ty - camp.y) < 9).length)));
  assert.ok(near >= 1, 'a patrol reached the camp');
  let landed = 0;
  const beach = g.triggers.region('north beach');
  run(g, 280, () => (landed = Math.max(landed, all(g, BLUE).filter((u) => u.moves === 'land' && u.tx < beach.x + beach.w && u.ty < beach.y + beach.h).length)));
  assert.ok(landed >= 4, `${landed} soldiers came by ferry`);
});

// ---- 3 -------------------------------------------------------------------------

test('o3: there is a way to the cell from both beaches, and ships can get to them', () => {
  const g = start('o3');
  assert.ok(walk(g, [57, 28], 'cell'));
  assert.ok(walk(g, [90, 27], 'cell'));
  const raft = { tx: 40, ty: 62, moves: 'sea' };
  for (const [x, y] of [[56, 28], [90, 27], [17, 28], [66, 76]]) assert.ok(g.findLanding(raft, x, y, 0, 6), `${x}, ${y}`);
});

test('o3: Mog waits behind his guards, joins, and coming home wins', () => {
  const g = start('o3');
  disarm(g);
  run(g, 2);
  const mog = one(g, 2, 'captain');
  assert.ok(mog && mog.invincible);
  const gorra = one(g, YOU, 'champion');
  move(g, gorra, 'cell');
  run(g, 1);
  assert.equal(counter(g, 'mog'), 0, 'not with guards in front of the cell');
  for (const u of g.triggers.unitsIn(GREY, 'any', 'cell')) g.kill(u);
  run(g, 1);
  assert.equal(counter(g, 'mog'), 1);
  const freed = one(g, YOU, 'captain');
  assert.equal(freed.def.name, 'Old Mog the Storm-Caller');
  assert.ok(!freed.invincible && !freed.peaceful);
  assert.equal(g.winner, null);
  move(g, freed, 'camp');
  run(g, 1);
  assert.ok(won(g));
  assert.deepEqual(g.heard, ['o3_1', 'o3_2', 'o3_3', 'o3_4', 'o3_5']);
});

test('o3: with Mog free, an empty prison wins and a dead Mog loses', () => {
  for (const kill of ['guards', 'mog']) {
    const g = start('o3');
    disarm(g);
    run(g, 2);
    for (const u of g.triggers.unitsIn(GREY, 'any', 'cell')) g.kill(u);
    move(g, one(g, YOU, 'champion'), 'cell');
    run(g, 1);
    if (kill === 'mog') g.kill(one(g, YOU, 'captain'));
    else for (const u of all(g, GREY)) if (u.moves === 'land') g.kill(u);
    run(g, 1);
    assert.ok(kill === 'mog' ? lost(g) : won(g), kill);
  }
});

// ---- 4 -------------------------------------------------------------------------

test('o4: the gatehouse is the only way through the wall', () => {
  const g = start('o4');
  assert.ok(walk(g, [18, 47], 'gate'));
  assert.ok(!walk(g, [18, 47], 'yard'));
  g.kill(g.buildings.find((b) => b.owner === BLUE && b.type === 'barracks'));
  assert.ok(walk(g, [18, 47], 'yard'));
  assert.ok(walk(g, [18, 47], 'road end'));
});

function o4toTruce(how) {
  const g = start('o4');
  disarm(g);
  for (const hero of ['champion', 'captain']) one(g, YOU, hero).invincible = true;
  run(g, 2);
  move(g, one(g, YOU, 'captain'), 'before the wall');
  run(g, 1);
  g.kill(g.buildings.find((b) => b.owner === BLUE && b.type === 'barracks'));
  run(g, 1);
  assert.equal(g.isAlly(YOU, BLUE), false);
  const thorne = one(g, BLUE, 'champion');
  if (how === 'dead') g.kill(thorne);
  else thorne.hp = thorne.maxHp * 0.45;
  run(g, 1);
  assert.equal(g.isAlly(YOU, BLUE), true);
  return g;
}

test('o4: a beaten Marshal makes peace, and holding the road together wins', () => {
  const g = o4toTruce('hurt');
  const thorne = one(g, BLUE, 'champion');
  assert.equal(thorne.hp, thorne.maxHp);
  run(g, 20);
  assert.deepEqual(g.heard, ['o4_1', 'o4_2', 'o4_3', 'o4_4', 'o4_5', 'o4_6', 'o4_7']);
  assert.ok(all(g, YOU).some((u) => u.faction === 'human'), 'the Shore Guard follows Gorra now');
  let seen = 0;
  run(g, 400, () => {
    seen = Math.max(seen, all(g, GREY).length);
    if (g.time % 40 < 1) for (const u of all(g, GREY)) g.kill(u);
  });
  assert.ok(seen >= 7);
  assert.ok(won(g), g.triggers.status(YOU).text);
});

test('o4: knocking the Marshal out in one blow still leads to the truce', () => {
  const g = o4toTruce('dead');
  run(g, 1);
  assert.ok(one(g, BLUE, 'champion'), 'he wakes up in his keep');
  assert.equal(g.winner, null);
  assert.ok(g.heard.includes('o4_4'));
});

test('o4: losing after the truce is still a defeat', () => {
  const g = o4toTruce('hurt');
  g.kill(one(g, YOU, 'champion'));
  run(g, 1);
  assert.ok(lost(g));
});

// ---- 5 -------------------------------------------------------------------------

test('o5: the bell can be walked to from the south and the west, and ships get to both', () => {
  const g = start('o5');
  assert.ok(walk(g, [48, 42], 'bell'));
  assert.ok(walk(g, [29, 23], 'bell'));
  for (const [x, y] of [[48, 42], [29, 23], [12, 42]]) assert.ok(g.findLanding({ tx: 37, ty: 68, moves: 'sea' }, x, y, 0, 6), `${x}, ${y}`);
});

test('o5: only Old Mog ends it, and only when nobody is shooting at him', () => {
  const g = start('o5');
  disarm(g);
  run(g, 2);
  const bell = g.buildings.find((b) => b.type === 'belltower');
  g.applyHit(bell, { damage: 9999, pierce: 0 }, 0, YOU);
  assert.equal(bell.dead, false);
  move(g, one(g, YOU, 'champion'), 'bell');
  run(g, 1);
  assert.equal(g.winner, null);
  move(g, one(g, YOU, 'captain'), 'bell');
  run(g, 1);
  assert.equal(g.winner, null);
  for (const u of g.triggers.unitsIn(GREY, 'any', 'bell')) g.kill(u);
  run(g, 1);
  assert.ok(won(g));
  assert.deepEqual(g.heard, ['o5_1', 'o5_3', 'o5_4', 'o5_5', 'o5_6']);
});

test('o5: Captain Halloway reports, and the bell takes an islet', () => {
  const g = start('o5');
  disarm(g);
  for (const u of all(g, YOU)) u.invincible = true;
  run(g, 30);
  assert.ok(g.heard.includes('o5_2'));
  const r = g.triggers.region('middle rock');
  const land = () => {
    let n = 0;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (!g.map.isSea(x, y)) n++;
    return n;
  };
  assert.ok(land() > 40);
  run(g, 470);
  assert.equal(g.winner, null);
  assert.equal(land(), 0);
});
