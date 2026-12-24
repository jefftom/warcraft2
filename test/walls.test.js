import test from 'node:test';
import assert from 'node:assert/strict';
import { Controller } from '../src/controller.js';
import { FACTIONS, T, TILE } from '../src/config.js';
import { Game } from '../src/game.js';
import { lineOfTiles } from '../src/util.js';
import { MAX_PLANS } from '../src/unit.js';
import { checkOccupancy, field, run, runUntil } from './helpers.js';

const wallAt = (g, x, y) => g.buildings.some((b) => !b.dead && b.type === 'wall' && b.complete && b.x === x && b.y === y);

/** A closed ring of walls around a spot. */
function ring(g, owner, x, y, r) {
  const walls = [];
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r) walls.push(g.addBuilding('wall', owner, x + i, y + j));
  return walls;
}

/** A player with workers, wood and gold, whose pointer points at tiles. */
function mason(faction = 'human', workers = 2) {
  const f = field([faction, 'orc']);
  const { g, x, y } = f;
  Object.assign(g.players[0], { gold: 5000, wood: 5000 });
  g.addBuilding('lumbermill', 0, x - 6, y - 6);
  const crew = Array.from({ length: workers }, (_, i) => g.addUnit('peasant', 0, x - 4 + 8 * i, y + 3));
  const target = () => ({ style: {}, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0 }) });
  globalThis.window = target();
  globalThis.document = target();
  const audio = { play() {}, selected() {}, ordered() {}, unlock() {}, loadVoices() {} };
  const view = { centerOn() {}, screenToWorld: (px, py) => ({ x: px, y: py }) };
  const c = new Controller(g, target(), target(), audio, view);
  g.fog.explored.fill(1);
  c.setSelection(crew);
  const at = (tx, ty) => Object.assign(c.mouse, { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, inside: true });
  return { ...f, c, crew, at };
}

test('a line of tiles has no gap a unit could slip through', () => {
  for (const [w, h] of [[0, 0], [7, 0], [0, -5], [6, 6], [-9, 4], [3, 11], [-2, -13]]) {
    const line = lineOfTiles({ x: 20, y: 20 }, { x: 20 + w, y: 20 + h });
    assert.equal(line.length, Math.abs(w) + Math.abs(h) + 1);
    assert.deepEqual(line.at(-1), { x: 20 + w, y: 20 + h });
    for (let i = 1; i < line.length; i++) assert.equal(Math.abs(line[i].x - line[i - 1].x) + Math.abs(line[i].y - line[i - 1].y), 1);
  }
});

test('dragging lays a line, which the workers share out and raise', () => {
  for (const faction of Object.keys(FACTIONS)) {
    const { g, x, y, c, crew, at } = mason(faction);
    c.mode = { type: 'place', btype: 'wall' };
    at(x - 4, y);
    assert.equal(c.placementPreview().cells.length, 1);
    c.startWall();
    at(x + 4, y + 1);
    assert.equal(c.placementPreview().cells.length, 10);
    c.tryPlace();
    assert.equal(c.mode?.btype, 'wall', 'ready for the next line');
    assert.equal(c.wallFrom, null);
    const jobs = crew.map((u) => [u.order, ...u.plans].filter((o) => o?.type === 'build').length);
    assert.deepEqual(jobs, [5, 5]);
    const { cost } = g.defs(0).buildings.wall;
    assert.equal(g.players[0].gold, 5000 - 10 * cost.gold);
    // The same line again changes nothing: all of it is planned.
    at(x - 4, y);
    c.startWall();
    at(x + 4, y + 1);
    c.tryPlace();
    assert.equal(g.players[0].gold, 5000 - 10 * cost.gold);
    // The workers stay picked while they are at it, and take on more.
    assert.ok(runUntil(g, () => crew.every((u) => u.hidden), 20));
    c.pruneSelection();
    assert.equal(c.selection.length, 2);
    assert.ok(c.getCommands().length);
    at(x - 4, y + 5);
    c.startWall();
    at(x + 4, y + 5);
    c.tryPlace();
    assert.equal(g.players[0].gold, 5000 - 19 * cost.gold);
    const line = [...lineOfTiles({ x: x - 4, y }, { x: x + 4, y: y + 1 }), ...lineOfTiles({ x: x - 4, y: y + 5 }, { x: x + 4, y: y + 5 })];
    assert.ok(runUntil(g, () => line.every((t) => wallAt(g, t.x, t.y)), 120), faction);
    assert.deepEqual(checkOccupancy(g), []);
    assert.equal(g.players[0].stats.buildingsBuilt, 0, 'a fence is no feat');
  }
});

test('a wall that is called off while it is being drawn leaves nothing behind', () => {
  const ways = {
    escape: (c) => c.onKeyDown({ key: 'Escape', preventDefault() {} }),
    'another selection': (c, crew) => c.setSelection(crew),
    'stepping back': (c) => c.stepBack(),
  };
  for (const [name, callOff] of Object.entries(ways)) {
    const { g, x, y, c, crew, at } = mason();
    c.mode = { type: 'place', btype: 'wall' };
    at(x - 4, y);
    c.startWall();
    at(x + 4, y);
    callOff(c, crew);
    assert.deepEqual([c.mode, c.wallFrom], [null, null], name);
    c.onMouseUp({ button: 0 });
    c.tryPlace();
    assert.equal(g.players[0].gold, 5000);
    // Another building chosen in the middle of it is not put down by letting go.
    c.mode = { type: 'place', btype: 'wall' };
    c.startWall();
    c.menu = 'build';
    c.getCommands().find((k) => k.id === 'build-farm').action();
    c.onMouseUp({ button: 0 });
    assert.equal(c.mode.btype, 'farm');
    assert.equal(g.players[0].gold, 5000);
  }
});

test('a worker told to stop finishes the piece at hand and no more', () => {
  const { g, x, y, c, crew, at } = mason('human', 1);
  c.mode = { type: 'place', btype: 'wall' };
  at(x - 4, y);
  c.startWall();
  at(x + 4, y);
  c.tryPlace();
  assert.ok(runUntil(g, () => crew[0].hidden, 20));
  g.issue(0, { t: 'stop', ids: [crew[0].id] });
  g.issue(1, { t: 'stop', ids: [crew[0].id] });
  run(g, 60);
  assert.equal(g.buildings.filter((b) => b.type === 'wall').length, 1);
  assert.equal(g.players[0].gold, 5000 - g.defs(0).buildings.wall.cost.gold);
});

test('whoever closes a ring around the town is on the inside', () => {
  for (const from of [-1, 1]) {
    const { g, x, y } = field();
    Object.assign(g.players[0], { gold: 5000, wood: 5000 });
    g.addBuilding('lumbermill', 0, x - 12, y - 6);
    g.addBuilding('townhall', 0, x - 2, y - 2);
    const walls = ring(g, 0, x, y, 6);
    const last = walls.find((b) => b.x === x && b.y === y + 6);
    g.razeWall(last);
    run(g, 1);
    const u = g.addUnit('peasant', 0, x, y + 6 + from);
    g.issue(0, { t: 'build', ids: [u.id], type: 'wall', x, y: y + 6 });
    assert.ok(runUntil(g, () => wallAt(g, x, y + 6) && !u.hidden, 30));
    assert.ok(u.ty < y + 6, `from ${from}: ${u.tx - x}, ${u.ty - y}`);
  }
});

test('a line stops where the money or the workers do', () => {
  const { g, x, y, c, crew, at } = mason('human', 1);
  const lay = () => {
    c.mode = { type: 'place', btype: 'wall' };
    at(x - 6, y);
    c.startWall();
    at(x + 6, y + 4);
    c.tryPlace();
    return [crew[0].order, ...crew[0].plans].filter((o) => o?.type === 'build').length;
  };
  const { cost } = g.defs(0).buildings.wall;
  g.players[0].gold = cost.gold * 3 + 1;
  assert.equal(lay(), 3);
  assert.equal(g.players[0].gold, 1);
  g.issue(0, { t: 'stop', ids: [crew[0].id] });
  assert.equal(g.players[0].gold, cost.gold * 3 + 1, 'what was only planned is paid back');
  g.players[0].gold = 5000;
  assert.ok(lay() >= MAX_PLANS);
});

test('an army goes around a wall, and through it only when there is no other way', () => {
  for (const gap of [true, false]) {
    const { g, x, y } = field();
    const walls = ring(g, 1, x, y, 3);
    g.addBuilding('farm', 1, x, y);
    if (gap) g.razeWall(walls[0 + 3]);
    const men = Array.from({ length: 6 }, (_, i) => g.addUnit('footman', 0, x - 3 + i, y + 6));
    g.issue(0, { t: 'move', attack: true, ids: men.map((u) => u.id), x, y: y - 1 });
    const farm = g.buildings.find((b) => b.type === 'farm');
    assert.ok(runUntil(g, () => farm.dead, 120), `gap: ${gap}`);
    const gone = walls.filter((b) => b.dead).length;
    if (gap) assert.equal(gone, 1, 'only the piece that was taken out');
    else assert.ok(gone >= 1 && gone <= 6, `${gone} pieces`);
    assert.equal(g.players[1].stats.buildingsLost, 1);
  }
});

test('nobody bothers with a wall that is not in the way', () => {
  const { g, x, y } = field();
  const wall = g.addBuilding('wall', 1, x, y);
  g.addUnit('footman', 0, x + 1, y + 1);
  g.addBuilding('tower', 0, x + 3, y);
  run(g, 15);
  assert.equal(wall.hp, wall.maxHp);
  // Told to, they do it.
  const u = g.addUnit('footman', 0, x - 1, y);
  g.issue(0, { t: 'attack', ids: [u.id], target: wall.id });
  assert.ok(runUntil(g, () => wall.dead, 120));
});

test('a wall out of reach does not keep an army busy for ever', () => {
  const { g, x, y } = field();
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (Math.max(Math.abs(i), Math.abs(j)) === 3) g.map.set(x + i, y + j, T.ROCK);
  g.addBuilding('wall', 1, x + 5, y);
  const men = [0, 1, 2].map((i) => g.addUnit('footman', 0, x - 1 + i, y));
  g.issue(0, { t: 'move', attack: true, ids: men.map((u) => u.id), x: x + 9, y });
  run(g, 30);
  assert.ok(men.every((u) => u.isIdle()));
});

test('walls behind the goal stay, and a powder barrow never goes off at one by itself', () => {
  const { g, x, y } = field();
  g.map.set(x, y, T.ROCK);
  for (let i = -3; i <= 3; i++) g.addBuilding('wall', 1, x + i, y + 4);
  const u = g.addUnit('footman', 0, x, y - 4);
  g.issue(0, { t: 'move', attack: true, ids: [u.id], x, y });
  run(g, 60);
  assert.equal(g.buildings.filter((b) => b.def.wall && !b.dead).length, 7);
  const f = field();
  ring(f.g, 1, f.x, f.y, 3);
  const barrow = f.g.addUnit('barrow', 0, f.x, f.y + 6);
  f.g.issue(0, { t: 'move', attack: true, ids: [barrow.id], x: f.x, y: f.y });
  run(f.g, 30);
  assert.equal(barrow.dead, false);
});

test('a computer player whose mine is walled in gets it back', () => {
  const g = new Game({ seed: 11, players: [{ faction: 'human', controller: 'human' }, { faction: 'orc', controller: 'ai', difficulty: 'normal' }] });
  run(g, 100);
  const hall = g.buildings.find((b) => b.owner === 1 && b.type === 'townhall');
  const mine = g.nearestMine(hall.x, hall.y);
  for (let j = -1; j <= 3; j++) {
    for (let i = -1; i <= 3; i++) {
      const [x, y] = [mine.x + i, mine.y + j];
      if (Math.max(Math.abs(i - 1), Math.abs(j - 1)) !== 2 || !g.isPassable(x, y)) continue;
      const u = g.unitAt(x, y);
      if (u) g.kill(u);
      g.addBuilding('wall', 0, x, y);
    }
  }
  run(g, 30);
  const { goldMined } = g.players[1].stats;
  run(g, 240);
  assert.ok(g.players[1].stats.goldMined > goldMined + 200, `${g.players[1].stats.goldMined - goldMined}`);
});

test('walls alone keep nobody in the war', () => {
  const { g, x, y } = field();
  g.elimination = true;
  for (const b of [...g.buildings]) if (b.owner === 1) g.kill(b);
  ring(g, 1, x, y, 2);
  g.addUnit('footman', 0, x + 5, y + 5);
  run(g, 5);
  assert.ok(g.players[1].defeated);
});

test('only one\'s own finished walls can be taken down', () => {
  const { g, x, y } = field();
  const [mine, theirs] = [g.addBuilding('wall', 0, x, y), g.addBuilding('wall', 1, x + 2, y)];
  const farm = g.addBuilding('farm', 0, x, y + 3);
  for (const b of [theirs, farm]) g.issue(0, { t: 'raze', id: b.id });
  g.issue(0, { t: 'raze', id: mine.id });
  assert.deepEqual([mine.dead, theirs.dead, farm.dead], [true, false, false]);
  run(g, 1);
  assert.ok(g.isPassable(x, y));
});

test('a crowd shut in by its own walls does not hold up the game', () => {
  const { g, x, y } = field();
  ring(g, 0, x, y, 4);
  for (let i = 0; i < 40; i++) g.addUnit('footman', 0, x - 3 + (i % 7), y - 3 + Math.floor(i / 7));
  for (let i = 0; i < 6; i++) g.addUnit('grunt' in g.defs(1).units ? 'grunt' : 'footman', 1, x - 3 + i, y + 6);
  const t = performance.now();
  run(g, 20);
  const each = (performance.now() - t) / 1200;
  assert.ok(each < 6, `${each.toFixed(1)} ms a tick`);
});
