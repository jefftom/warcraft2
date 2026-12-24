import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { Controller } from '../src/controller.js';
import { Game } from '../src/game.js';
import { BUILDINGS, TILE } from '../src/config.js';

// A page with a map of the same size as the world, one pixel for one pixel.
const target = () => {
  const on = {};
  return {
    style: {},
    on,
    addEventListener: (type, f) => (on[type] = f),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 960 }),
  };
};
globalThis.window = target();
globalThis.document = target();

function setup() {
  const game = new Game({ seed: 5, players: [{ faction: 'human' }, { controller: 'human' }] });
  const audio = { play() {}, selected() {}, ordered() {}, unlock() {}, loadVoices() {} };
  const canvas = target();
  const minimap = target();
  const pans = [];
  const zooms = [];
  const turns = [];
  const all = () => [...game.units, ...game.buildings].filter((e) => !e.hidden && !e.dead);
  const view = {
    centerOn: (x, y) => (view.at = { x, y }),
    panBy: (dx, dy) => pans.push([dx, dy]),
    zoomBy: (d) => zooms.push(d),
    turnBy: (a) => turns.push(a),
    screenToWorld: (x, y) => ({ x, y }),
    unitsInRect: (x0, y0, x1, y1) =>
      game.units.filter((u) => u.x >= Math.min(x0, x1) && u.x <= Math.max(x0, x1) && u.y >= Math.min(y0, y1) && u.y <= Math.max(y0, y1)),
    pick: (x, y) =>
      all().find((e) => (e.kind === 'unit' ? Math.abs(e.x - x) < 12 && Math.abs(e.y - y) < 12 : Math.abs(e.px - x) < (e.def.size * TILE) / 2 && Math.abs(e.py - y) < (e.def.size * TILE) / 2)) || null,
  };
  const c = new Controller(game, canvas, minimap, audio, view);
  c.enabled = true;
  c.setViewSize(960, 960);
  const orders = [];
  const issue = c.order.bind(c);
  c.order = (cmd) => (orders.push(cmd), issue(cmd));
  // `resting` are fingers elsewhere on the page.
  const resting = [];
  const send = (type, points, el = canvas) => {
    const targetTouches = points.map(([clientX, clientY], identifier) => ({ identifier, clientX, clientY }));
    el.on[type]({ type, preventDefault() {}, targetTouches, touches: [...resting, ...targetTouches] });
  };
  const hall = game.buildings.find((b) => b.owner === 0);
  const own = game.units.filter((u) => u.owner === 0);
  const at = (e) => (e.kind === 'unit' ? [e.x, e.y] : [e.px, e.py]);
  const tap = (p, el) => (send('touchstart', [p], el), send('touchend', [], el));
  return { game, c, view, pans, zooms, turns, orders, send, tap, hall, own, at, minimap, resting };
}

test('a tap picks one of ours, and then gives the order that fits', () => {
  const { game, c, tap, at, own, hall, orders } = setup();
  tap(at(own[0]));
  assert.deepEqual(c.selection, [own[0].id]);
  const mine = game.buildings.find((b) => b.type === 'goldmine');
  tap(at(mine));
  assert.equal(orders.at(-1).t, 'smart');
  assert.equal(orders.at(-1).target, mine.id);
  assert.deepEqual(c.selection, [own[0].id]);
  // Another of ours is picked, not followed.
  tap(at(own[1]));
  assert.deepEqual(c.selection, [own[1].id]);
  assert.equal(orders.length, 1);
  tap(at(hall));
  assert.deepEqual(c.selection, [hall.id]);
});

test('a tap on a ferry of ours sends the troops aboard', () => {
  const { game, tap, at, own, orders } = setup();
  const ferry = game.addUnit('transport', 0, 25, 25);
  const man = game.addUnit('footman', 0, own[0].tx + 3, own[0].ty + 3);
  tap(at(man));
  tap(at(ferry));
  assert.equal(orders.at(-1).target, ferry.id);
});

test('a finger that slides moves the map and gives no order', () => {
  const { c, send, at, own, pans, orders } = setup();
  c.setSelection([own[0]]);
  const [x, y] = at(own[0]);
  send('touchstart', [[x + 100, y + 100]]);
  send('touchmove', [[x + 60, y + 90]]);
  send('touchmove', [[x + 50, y + 90]]);
  send('touchend', []);
  assert.deepEqual(pans, [[40, 10], [10, 0]]);
  assert.equal(orders.length, 0);
  assert.deepEqual(c.selection, [own[0].id]);
});

test('two fingers zoom, and lifting them one by one does nothing more', () => {
  const { send, zooms, orders, c } = setup();
  send('touchstart', [[400, 400]]);
  send('touchstart', [[400, 400], [500, 400]]);
  send('touchmove', [[350, 400], [550, 400]]);
  assert.ok(zooms[0] < 0, 'fingers apart: closer');
  send('touchend', [[350, 400]]);
  send('touchmove', [[380, 420]]);
  send('touchend', []);
  assert.equal(zooms.length, 1);
  assert.equal(orders.length, 0);
  assert.deepEqual(c.selection, []);
});

test('a finger held still draws a box, or sets where new units gather', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const { c, send, own, hall, at, orders } = setup();
    const xs = own.map((u) => u.x);
    const ys = own.map((u) => u.y);
    send('touchstart', [[Math.min(...xs) - 30, Math.min(...ys) - 14]]);
    mock.timers.tick(500);
    send('touchmove', [[Math.max(...xs) + 14, Math.max(...ys) + 14]]);
    send('touchend', []);
    assert.deepEqual(new Set(c.selection), new Set(own.map((u) => u.id)));

    c.setSelection([hall]);
    const [x, y] = at(hall);
    send('touchstart', [[x, y + 4 * TILE]]);
    mock.timers.tick(500);
    send('touchend', []);
    assert.equal(orders.at(-1).t, 'rally');
    assert.equal(orders.at(-1).id, hall.id);
  } finally {
    mock.timers.reset();
  }
});

test('a thumb on the panel does not count', () => {
  const { c, tap, at, own, send, pans, zooms, resting } = setup();
  resting.push({ identifier: 9, clientX: 5, clientY: 5 });
  tap(at(own[0]));
  assert.deepEqual(c.selection, [own[0].id]);
  send('touchstart', [[400, 400]]);
  send('touchmove', [[350, 400]]);
  send('touchend', []);
  assert.equal(pans.length, 1);
  assert.equal(zooms.length, 0);
});

test('a building goes where the finger is lifted', () => {
  const { game, c, send, own, orders } = setup();
  Object.assign(game.players[0], { gold: 9999, wood: 9999 });
  c.setSelection([own[0]]);
  c.menu = 'build';
  c.getCommands().find((x) => x.id === 'build-farm').action();
  let spot = null;
  for (let r = 3; r < 14 && !spot; r++) {
    for (let d = -r; d <= r && !spot; d++) {
      if (!game.canPlace('farm', 0, own[0].tx + d, own[0].ty + r).ok) continue;
      spot = [own[0].tx + d, own[0].ty + r];
    }
  }
  assert.ok(spot, 'there is room for a farm');
  const half = (BUILDINGS.farm.size * TILE) / 2 - 5;
  send('touchstart', [[300, 300]]);
  send('touchmove', [[spot[0] * TILE + half, spot[1] * TILE + half]]);
  assert.equal(orders.length, 0);
  send('touchend', []);
  assert.equal(orders.at(-1).t, 'build');
  assert.deepEqual([orders.at(-1).x, orders.at(-1).y], spot);
});

test('the small map: a tap looks there, or takes an order that is being aimed', () => {
  const { game, c, view, tap, send, minimap, own, orders } = setup();
  tap([480, 480], minimap);
  assert.deepEqual(view.at, { x: (game.map.w * TILE) / 2, y: (game.map.h * TILE) / 2 });
  c.setSelection([own[0]]);
  c.mode = { type: 'target', cmd: 'move' };
  view.at = null;
  send('touchstart', [[480, 480]], minimap);
  send('touchmove', [[482, 481]], minimap);
  send('touchend', [], minimap);
  assert.equal(orders.at(-1).t, 'move');
  assert.equal(orders.at(-1).x, game.map.w / 2);
  assert.equal(view.at, null, 'an order does not move the view');
  send('touchstart', [[480, 480]], minimap);
  send('touchmove', [[240, 480]], minimap);
  assert.equal(view.at.x, (game.map.w * TILE) / 4);
});

test('two fingers that turn take the map with them, but not at the first tremble', () => {
  const { send, turns } = setup();
  const pair = (angle) => [[400 - 100 * Math.cos(angle), 400 - 100 * Math.sin(angle)], [400 + 100 * Math.cos(angle), 400 + 100 * Math.sin(angle)]];
  send('touchstart', pair(0));
  send('touchmove', pair(0.1));
  send('touchmove', pair(0.2));
  send('touchmove', pair(0.1));
  assert.deepEqual(turns, []);
  for (const a of [0.2, 0.3, 0.6, 1]) send('touchmove', pair(a));
  assert.ok(turns.reduce((sum, a) => sum + a, 0) > 0.6);
  // Past half a turn the angle jumps; the map doesn't.
  for (const a of [2, 3, 3.5, 4]) send('touchmove', pair(a));
  assert.ok(turns.every((a) => a > 0 && a < 1.2));
  send('touchend', []);
  turns.length = 0;
  send('touchstart', pair(0));
  send('touchmove', pair(0.1));
  assert.deepEqual(turns, [], 'the next pinch starts anew');
});

test('a finger draws a line of wall, and a second finger calls it off', () => {
  const { game, c, own, send, tap } = setup();
  Object.assign(game.players[0], { gold: 5000, wood: 5000 });
  game.fog.explored.fill(1);
  const { w, h } = game.map;
  let spot = null;
  for (let y = 2; y < h - 2 && !spot; y++) for (let x = 2; x < w - 8 && !spot; x++) if ([0, 1, 2, 3, 4, 5].every((i) => game.canPlace('wall', 0, x + i, y).ok)) spot = { x, y };
  game.addBuilding('lumbermill', 0, 40, 40);
  c.setSelection(own);
  c.mode = { type: 'place', btype: 'wall' };
  const p = (i) => [(spot.x + i + 0.5) * TILE, (spot.y + 0.5) * TILE];
  const walls = () => game.units.flatMap((u) => [u.order, ...u.plans]).filter((o) => o?.btype === 'wall').length;
  send('touchstart', [p(0)]);
  send('touchmove', [p(3)]);
  send('touchstart', [p(3), p(5)]);
  send('touchend', []);
  assert.equal(walls(), 0);
  assert.equal(c.wallFrom, null);
  send('touchstart', [p(0)]);
  send('touchmove', [p(4)]);
  assert.equal(c.placementPreview().cells.length, 5);
  send('touchend', []);
  assert.equal(walls(), 5);
  tap(p(5));
  assert.equal(walls(), 6, 'a tap is a line of one');
});
