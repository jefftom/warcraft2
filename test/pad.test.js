// A game controller: a page with a map of the same size as the world, and buttons
// that are pressed by hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Controller } from '../src/controller.js';
import { Game } from '../src/game.js';
import { T, TILE } from '../src/config.js';

const target = (more = {}) => {
  const on = {};
  const el = {
    style: {},
    on,
    sent: [],
    hidden: true,
    parentElement: null,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    addEventListener: (type, f) => (on[type] = f),
    dispatchEvent: (e) => (el.sent.push(e.type), on[e.type]?.(e)),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 960 }),
    replaceChildren() {},
    contains: () => false,
    closest: () => null,
    querySelector: () => null,
    ...more,
  };
  return el;
};
globalThis.window = target();
globalThis.document = target({ hasFocus: () => true, body: target(), createElement: () => ({ append() {} }) });
document.activeElement = document.body;
globalThis.innerWidth = globalThis.innerHeight = 960;
const pad = { id: 'pad', mapping: 'standard', index: 0, connected: true, timestamp: 1, axes: [0, 0, 0, 0], buttons: [] };
Object.defineProperty(navigator, 'getGamepads', { value: () => [null, pad], configurable: true });
for (const name of ['MouseEvent', 'PointerEvent', 'KeyboardEvent']) globalThis[name] = class { constructor(type, more) { Object.assign(this, { type }, more); } };
const { GamePad, labelsFor, placeOf, stick } = await import('../src/pad.js');

const NAMES = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'start', 'ls', 'rs', 'up', 'down', 'left', 'right'];
const DT = 1 / 60;

function setup() {
  pad.axes = [0, 0, 0, 0];
  pad.buttons = NAMES.map(() => ({ pressed: false, value: 0 }));
  const game = new Game({ seed: 5, players: [{ faction: 'human' }, { controller: 'human' }] });
  const audio = { play() {}, selected() {}, ordered() {}, unlock() {}, loadVoices() {} };
  const canvas = target();
  const pans = [];
  const all = () => [...game.units, ...game.buildings].filter((e) => !e.hidden && !e.dead);
  const view = {
    centerOn: (x, y) => (view.at = { x, y }),
    panBy: (dx, dy) => pans.push([dx, dy]),
    zoomBy: (d) => (view.zoomed = d),
    turnBy: (a) => (view.turned = (view.turned || 0) + a),
    screenToWorld: (x, y) => ({ x, y }),
    isOnScreen: () => true,
    unitsInRect: (x0, y0, x1, y1) => game.units.filter((u) => u.x >= Math.min(x0, x1) && u.x <= Math.max(x0, x1) && u.y >= Math.min(y0, y1) && u.y <= Math.max(y0, y1)),
    pick: (x, y) =>
      all().find((e) => (e.kind === 'unit' ? Math.abs(e.x - x) < 12 && Math.abs(e.y - y) < 12 : Math.abs(e.px - x) < (e.def.size * TILE) / 2 && Math.abs(e.py - y) < (e.def.size * TILE) / 2)) || null,
  };
  const ctl = new Controller(game, canvas, target(), audio, view);
  ctl.setViewSize(960, 960);
  const orders = [];
  const issue = ctl.order.bind(ctl);
  ctl.order = (cmd) => (orders.push(cmd), issue(cmd));
  let menus = 0;
  ctl.onMenu = () => menus++;
  const ui = { els: { commands: target({ children: Array.from({ length: 9 }, () => target()) }) }, showTooltip: (c) => (ui.told = c.id), hideTooltip() {} };
  const page = { front: null, session: () => ({ controller: ctl, ui }), root: () => page.front, talk: { busy: false }, bar: {}, speed: () => page.pace, pace: 1, used: (on) => (page.on = on), pointer: target(), hints: target() };
  document.elementFromPoint = () => page.front || canvas;
  const hand = new GamePad(page);
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) hand.update(DT);
  };
  const set = (name, on) => {
    pad.buttons[NAMES.indexOf(name)] = { pressed: on, value: on ? 1 : 0 };
    pad.timestamp++;
    step();
  };
  const press = (name) => (set(name, true), set(name, false));
  const to = (x, y) => (Object.assign(hand, { x, y }), step());
  const at = (e) => (e.kind === 'unit' ? [e.x, e.y] : [e.px, e.py]);
  const own = game.units.filter((u) => u.owner === 0);
  press('a'); // somebody is there
  return { game, ctl, view, pans, orders, page, hand, step, set, press, to, at, own, ui, canvas, menus: () => menus };
}

test('sticks rest in the middle, and point at nine places', () => {
  assert.deepEqual(stick(0.1, -0.1), { x: 0, y: 0 });
  assert.ok(stick(0.4, 0).x < 0.2 && stick(0.4, 0).x > 0);
  assert.ok(Math.abs(stick(0, -1).y + 1) < 1e-9);
  assert.deepEqual([[-0.7, -0.7], [0, -1], [0.7, -0.7], [-1, 0], [0, 0], [1, 0], [-0.7, 0.7], [0, 1], [0.7, 0.7]].map(([x, y]) => placeOf(x, y)), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(labelsFor('DualSense Wireless Controller (Vendor: 054c Product: 0ce6)').a, '✕');
  assert.equal(labelsFor('Pro Controller (Vendor: 057e)').a, 'B');
  assert.equal(labelsFor('Xbox 360 Controller').a, 'A');
});

test('picking and sending', () => {
  const { game, ctl, orders, press, to, at, own, page, menus, set } = setup();
  assert.equal(page.on, true);
  assert.deepEqual(ctl.selection, [], 'the first press only wakes it');
  const [x, y] = at(own[0]);
  to(x + 14, y); // a little beside
  press('a');
  assert.deepEqual(ctl.selection, [own[0].id]);
  const mine = game.buildings.find((b) => b.type === 'goldmine');
  to(...at(mine));
  press('x');
  assert.deepEqual([orders.at(-1).t, orders.at(-1).target, orders.at(-1).queue], ['smart', mine.id, false]);
  to(10 * TILE, 12 * TILE);
  set('rt', true);
  press('x');
  set('rt', false);
  assert.deepEqual([orders.at(-1).x, orders.at(-1).y, orders.at(-1).queue], [10, 12, true]);
  // One press attacks, and the pointer is an ordinary one again.
  press('y');
  assert.deepEqual([orders.at(-1).t, orders.at(-1).attack], ['move', true]);
  assert.equal(ctl.mode, null);
  press('b');
  assert.deepEqual(ctl.selection, []);
  press('start');
  assert.equal(menus(), 1);
});

test('holding A draws a box, and the trigger adds to it', () => {
  const { ctl, set, press, to, at, own } = setup();
  const xs = own.map((u) => u.x);
  const ys = own.map((u) => u.y);
  to(Math.min(...xs) - 20, Math.min(...ys) - 20);
  set('a', true);
  to(Math.max(...xs) + 20, Math.max(...ys) + 20);
  assert.ok(ctl.dragRect());
  set('a', false);
  assert.equal(ctl.selection.length, own.length);
  to(...at(own[0]));
  press('a');
  set('rt', true);
  to(...at(own[1]));
  press('a');
  set('rt', false);
  assert.deepEqual(ctl.selection, [own[0].id, own[1].id]);
});

test('the left trigger opens the orders', () => {
  const { game, ctl, set, press, to, step, at, own, orders, ui, hand } = setup();
  to(...at(own[0]));
  press('a');
  const placed = (id) => ctl.getCommands().find((c) => c.id === id).place;
  const point = (n) => {
    pad.axes = [(n % 3) - 1, Math.floor(n / 3) - 1, 0, 0];
    step();
    pad.axes = [0, 0, 0, 0];
    step();
  };
  const x = hand.x;
  set('lt', true);
  point(placed('build'));
  assert.equal(ui.told, 'build');
  assert.equal(hand.x, x, 'the pointer waits meanwhile');
  press('a');
  assert.equal(ctl.menu, 'build');
  point(placed('build-farm'));
  press('a');
  assert.deepEqual(ctl.mode, { type: 'place', btype: 'farm' });
  // The stick is the pointer again, even with the trigger still held.
  pad.axes = [0, 1, 0, 0];
  step(5);
  pad.axes = [0, 0, 0, 0];
  assert.ok(hand.x === x && hand.y > at(own[0])[1]);
  set('lt', false);
  const free = (tx, ty) => game.canPlace('farm', 0, tx, ty, own[0]).ok;
  let spot = null;
  for (let ty = 2; ty < 30 && !spot; ty++) for (let tx = 2; tx < 30 && !spot; tx++) if (free(tx, ty)) spot = [tx, ty];
  to((spot[0] + 1) * TILE, (spot[1] + 1) * TILE);
  press('a');
  assert.equal(orders.at(-1).t, 'build');
  // The same order again and again, without letting go.
  press('left');
  set('lt', true);
  point(placed('train-peasant'));
  press('a');
  press('a');
  set('lt', false);
  assert.equal(orders.filter((o) => o.t === 'train').length, 2);
});

test('arrows, groups and the camera', () => {
  const { game, ctl, view, pans, set, press, step, own, hand } = setup();
  press('left');
  assert.equal(game.get(ctl.selection[0]).type, 'townhall');
  press('right');
  assert.ok(own.some((u) => u.id === ctl.selection[0]));
  const worker = ctl.selection[0];
  set('rt', true);
  set('right', true);
  step(40);
  set('right', false);
  press('left'); // an empty group changes nothing
  assert.deepEqual([...ctl.groups], [['2', [worker]]]);
  set('rt', false);
  press('b');
  set('rt', true);
  press('right');
  set('rt', false);
  assert.deepEqual(ctl.selection, [worker]);

  pans.length = 0;
  pad.axes = [0, 0, 0, 1];
  step();
  assert.ok(pans[0][0] === 0 && pans[0][1] > 5, 'the right stick scrolls');
  Object.assign(hand, { x: 1, y: 400 });
  pans.length = 0;
  pad.axes = [-1, 0, 0, 0];
  step();
  assert.ok(pans[0][0] < -5, 'so does the pointer at the edge');
  pad.axes = [0, 0, 0, 0];
  pans.length = 0;
  step(10);
  assert.equal(pans.length, 0);
  ctl.update(DT);
  assert.equal(pans.length, 0, 'but it only rests there');
  set('rb', true);
  assert.ok(view.zoomed < 0);
});

test('on a page, the buttons press what is there and go back', () => {
  const { page, hand, press, set, step, ctl } = setup();
  page.front = target();
  page.front.closest = () => page.front;
  page.front.matches = () => false;
  step();
  press('a');
  assert.deepEqual(page.front.sent.filter((t) => t !== 'pointerover'), ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']);
  press('b');
  assert.deepEqual(document.body.sent, ['keydown']);
  // A press that was begun on a page does nothing on the field.
  set('a', true);
  page.front = null;
  step();
  set('a', false);
  assert.equal(ctl.drag, null);
  window.on.pointermove({ isTrusted: true, movementX: 3 });
  assert.equal(hand.on, false);
  assert.equal(page.on, false);
  assert.equal(page.pointer.hidden, true);
});

test('a button that is held when the mouse takes over is let go, not pressed', () => {
  const { page, hand, set, step } = setup();
  page.front = target();
  page.front.closest = () => page.front;
  page.front.matches = () => false;
  step();
  set('a', true);
  window.on.pointermove({ isTrusted: true, movementX: 3 });
  assert.equal(hand.on, false);
  assert.deepEqual(page.front.sent.filter((t) => t.startsWith('pointer') === false), ['mousedown', 'mouseup']);
});

test('a wheel or a worn stick at rest leaves the mouse alone', () => {
  const { page, step } = setup();
  const nudge = () => window.on.pointermove({ isTrusted: true, movementX: 2, type: 'pointermove' });
  pad.axes = [0, -1, 0, 0];
  nudge();
  assert.equal(page.on, false);
  step(5);
  assert.equal(page.on, false, 'it rests there');
  pad.axes = [0.6, -1, 0, 0];
  step();
  assert.equal(page.on, true, 'now somebody moved it');
  pad.mapping = '';
  step();
  assert.equal(page.on, false, 'nobody knows its buttons');
  pad.buttons[0] = { pressed: true, value: 1 };
  step(3);
  assert.equal(page.on, false);
  pad.mapping = 'standard';
});

test('a menu or the mouse puts an end to a box that is being drawn', () => {
  const { ctl, set, to, page, step } = setup();
  to(100, 100);
  set('a', true);
  to(200, 200);
  assert.ok(ctl.dragRect());
  page.front = target({ querySelectorAll: () => [] });
  step();
  assert.equal(ctl.drag, null);
  set('a', false);
  page.front = null;
  step();
  set('a', true);
  assert.ok(ctl.drag);
  window.on.pointermove({ isTrusted: true, movementX: 2, type: 'pointermove' });
  assert.equal(ctl.drag, null);
});

test('the orders let go of the small map', () => {
  const { ctl, set, press, to, at, own, canvas } = setup();
  to(...at(own[0]));
  press('a');
  const mini = ctl.minimapCanvas;
  document.elementFromPoint = () => mini;
  set('a', true);
  assert.equal(ctl.minimapDrag, true);
  const up = window.on.mouseup;
  assert.ok(up, 'the controller listens for it');
  mini.on.mouseup = up; // it bubbles
  set('lt', true);
  assert.equal(ctl.minimapDrag, false);
  document.elementFromPoint = () => canvas;
});

test('move and harvest are not caught by a worker nearby', () => {
  const { game, ctl, orders, press, to, own } = setup();
  const [a, b] = own;
  const give = (id, x, y) => {
    ctl.setSelection([a]);
    ctl.runCommand(ctl.getCommands().find((c) => c.id === id));
    to(x, y);
    press('a');
    return orders.at(-1);
  };
  assert.deepEqual([give('move', b.x + 20, b.y).t, orders.at(-1).x], ['move', Math.floor((b.x + 20) / TILE)]);
  assert.equal(give('move', b.x, b.y).t, 'follow', 'but whoever points right at one means it');
  const i = game.map.tiles.findIndex((t, k) => t === T.TREE && k % game.map.w > 2);
  const [tx, ty] = [i % game.map.w, Math.floor(i / game.map.w)];
  Object.assign(b, { x: (tx + 1) * TILE + 6, y: (ty + 0.5) * TILE });
  assert.deepEqual([give('harvest', (tx + 1) * TILE - 8, (ty + 0.5) * TILE).t, orders.at(-1).x], ['wood', tx]);
  const mine = game.buildings.find((e) => e.type === 'goldmine');
  assert.deepEqual([give('harvest', mine.px + (mine.def.size * TILE) / 2 + 8, mine.py).t, orders.at(-1).target], ['gold', mine.id]);
});

test('with both shoulder buttons the right stick turns the view', () => {
  const { view, pans, set, step } = setup();
  set('lb', true);
  set('rb', true);
  view.zoomed = 0;
  pans.length = 0;
  pad.axes = [0, 0, 1, 0];
  step(30);
  assert.ok(view.turned < -0.5, 'the view turns to the right');
  assert.deepEqual([pans.length, view.zoomed], [0, 0]);
  set('lb', false);
  assert.ok(pans.length > 0);
});

test('the pointer can be set to be slower or faster', () => {
  const { hand, page, step, to } = setup();
  const way = (pace) => {
    page.pace = pace;
    to(480, 480);
    pad.axes[0] = 1;
    const { x } = hand;
    step(3);
    pad.axes[0] = 0;
    step();
    return hand.x - x;
  };
  const usual = way(1);
  assert.ok(usual > 0);
  assert.ok(Math.abs(way(1.5) - usual * 1.5) < 1e-6 && Math.abs(way(0.6) - usual * 0.6) < 1e-6);
});

test('A held down draws a line of wall', () => {
  const { game, ctl, to, set, own } = setup();
  Object.assign(game.players[0], { gold: 5000, wood: 5000 });
  game.fog.explored.fill(1);
  const { w, h } = game.map;
  let spot = null;
  for (let y = 2; y < h - 2 && !spot; y++) for (let x = 2; x < w - 8 && !spot; x++) if ([0, 1, 2, 3, 4].every((i) => game.canPlace('wall', 0, x + i, y).ok)) spot = { x, y };
  game.addBuilding('lumbermill', 0, 40, 40);
  ctl.setSelection(own);
  ctl.mode = { type: 'place', btype: 'wall' };
  to((spot.x + 0.5) * TILE, (spot.y + 0.5) * TILE);
  set('a', true);
  to((spot.x + 4.5) * TILE, (spot.y + 0.5) * TILE);
  set('a', false);
  assert.equal(game.units.flatMap((u) => [u.order, ...u.plans]).filter((o) => o?.btype === 'wall').length, 5);
});
