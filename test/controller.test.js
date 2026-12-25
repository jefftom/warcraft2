import test from 'node:test';
import assert from 'node:assert/strict';
import { Controller, GRID } from '../src/controller.js';
import { Game } from '../src/game.js';
import { BUILDINGS, FACTIONS, TILE, UNITS } from '../src/config.js';

// Just enough of a page: things that can be listened to.
const target = () => ({ style: {}, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0 }) });
globalThis.window = target();
globalThis.document = target();

function setup(faction = 'human') {
  const game = new Game({ seed: 5, players: [{ faction }, { controller: 'human' }] });
  Object.assign(game.players[0], { gold: 9999, wood: 9999, oil: 9999 });
  const audio = { play() {}, selected() {}, ordered() {}, unlock() {}, loadVoices() {} };
  const view = { at: null, centerOn: (x, y) => (view.at = { x, y }), panBy() {}, zoomBy() {}, turnBy: (a) => (view.turned = a), turnStep: (way) => (view.steps ??= []).push(way), wheel() {}, screenToWorld: (x, y) => ({ x, y }) };
  const c = new Controller(game, target(), target(), audio, view);
  const press = (key, code = `Key${key.toUpperCase()}`) => c.onKeyDown({ key, code, preventDefault() {}, target: null });
  return { game, c, view, press };
}

/** Everything that can be picked, alone and all together. */
function* cards(faction) {
  const { game, c } = setup(faction);
  const hall = game.buildings.find((b) => b.owner === 0 && b.type === 'townhall');
  game.players[0].upgrades.lore = 1;
  const units = Object.keys(UNITS).map((type) => game.addUnit(type, 0, hall.x + 6, hall.y + 6));
  for (const u of units) {
    c.selection = [u.id];
    yield [u.type, c];
    if (!u.isWorker) continue;
    for (const menu of ['build', 'build2']) {
      c.menu = menu;
      yield [`${u.type}, ${menu}`, c];
    }
    c.menu = 'main';
  }
  for (const type of Object.keys(BUILDINGS)) {
    if (BUILDINGS[type].neutral) continue;
    const b = type === 'townhall' ? hall : game.addBuilding(type, 0, 40, 40);
    c.selection = [b.id];
    yield [type, c];
  }
}

test('no two orders on a card share a key or a place, by name and by place', () => {
  for (const faction of Object.keys(FACTIONS)) {
    for (const keys of ['names', 'grid']) {
      for (const [what, c] of cards(faction)) {
        c.options = { ...c.options, keys };
        const cmds = c.getCommands();
        const say = `${faction} ${what} (${keys}): ${cmds.map((x) => `${x.id}=${x.hotkey}`).join(' ')}`;
        assert.ok(cmds.length <= 9, say);
        assert.equal(new Set(cmds.map((x) => x.hotkey)).size, cmds.length, say);
        assert.equal(new Set(cmds.map((x) => x.place)).size, cmds.length, say);
        assert.ok(cmds.every((x) => x.place >= 0 && x.place < 9 && /^[A-Z]$/.test(x.hotkey)), say);
      }
    }
  }
});

test('a mixed group reaches every order, the last ones on a second page', () => {
  for (const faction of Object.keys(FACTIONS)) {
    for (const others of [['footman'], ['caster'], ['caster', 'footman', 'barrow'], ['champion', 'caster']]) {
      const { game, c } = setup(faction);
      const worker = game.units.find((u) => u.owner === 0 && u.isWorker);
      c.setSelection([worker, ...others.map((type, i) => game.addUnit(type, 0, 30 + i, 40))]);
      const page = () => c.getCommands().filter((x) => x.place !== undefined);
      const first = page();
      assert.equal(first.length, 9);
      assert.equal(new Set(first.map((x) => x.place)).size, 9);
      assert.equal(first[8].id, 'more');
      first[8].action();
      const second = page();
      const all = c.getCommands();
      assert.equal(new Set(all.map((x) => x.hotkey)).size, all.length, 'no two on one key');
      assert.deepEqual([...first, ...second].filter((x) => x.id !== 'more').map((x) => x.id).sort(), all.filter((x) => x.id !== 'more').map((x) => x.id).sort());
      second.at(-1).action();
      assert.equal(c.menu, 'main');
    }
  }
});

test('orders by name leave I, J and N free for finding idle workers, heroes and trouble', () => {
  for (const faction of Object.keys(FACTIONS)) {
    for (const [what, c] of cards(faction)) {
      const taken = c.getCommands().filter((x) => 'IJN'.includes(x.hotkey));
      assert.deepEqual(taken.map((x) => x.id), [], `${faction} ${what}`);
    }
  }
});

test('with keys by place, the key decides by where it sits, not by what is printed on it', () => {
  const { game, c, press } = setup();
  c.options = { ...c.options, keys: 'grid' };
  c.keyNames = 'AZEQSDWXC'; // a French keyboard
  c.setSelection([game.units.find((u) => u.owner === 0 && u.isWorker)]);
  const build = c.getCommands().find((x) => x.id === 'build');
  assert.equal(build.hotkey, c.keyNames[build.place]);
  press('b');
  assert.equal(c.menu, 'main');
  press(build.hotkey.toLowerCase(), GRID[build.place]);
  assert.equal(c.menu, 'build');
});

test('a building is ordered by key and click', () => {
  const { game, c, press } = setup();
  const worker = game.units.find((u) => u.owner === 0 && u.isWorker);
  c.setSelection([worker]);
  press('b');
  press(c.getCommands().find((x) => x.id === 'build-farm').hotkey.toLowerCase());
  assert.equal(c.mode?.type, 'place');
  const spot = [];
  for (let y = worker.ty - 6; y < worker.ty + 7; y++) for (let x = worker.tx - 6; x < worker.tx + 7; x++) if (game.canPlace('farm', 0, x, y, worker).ok) spot.push({ x, y });
  assert.ok(spot.length);
  const at = { clientX: (spot[0].x + 0.5) * TILE, clientY: (spot[0].y + 0.5) * TILE };
  c.onMouseMove(at);
  c.onMouseDown({ button: 0, ...at, preventDefault() {}, ctrlKey: false, shiftKey: false });
  assert.equal(worker.order?.type, 'build');
  assert.equal(c.markers.length, 1);
  assert.equal(c.mode, null);
});

test('I goes from one idle worker to the next, and N to where the trouble was', () => {
  const { game, c, view, press } = setup();
  const workers = game.units.filter((u) => u.owner === 0 && u.isWorker);
  assert.ok(workers.length > 1);
  const seen = workers.map(() => (press('i'), c.selection[0]));
  assert.deepEqual([...seen].sort((a, b) => a - b), workers.map((u) => u.id).sort((a, b) => a - b));
  press('i');
  assert.equal(c.selection[0], seen[0]);
  c.lastAlarm = { x: 111, y: 222 };
  press('n');
  assert.deepEqual(view.at, { x: 111, y: 222 });
});

test('the view turns by key, and with Ctrl and the middle button', () => {
  const { c, view, press } = setup();
  for (const key of [',', '.', '>', 'Home']) press(key, 'x');
  assert.deepEqual(view.steps, [1, -1, -1, 0]);
  const at = (clientX, more) => ({ clientX, clientY: 50, preventDefault() {}, ...more });
  let panned = 0;
  view.panBy = (dx) => (panned += dx);
  c.enabled = true;
  c.onMouseDown(at(100, { button: 1, ctrlKey: true }));
  c.onMouseMove(at(80));
  assert.ok(view.turned > 0 && panned === 0);
  c.onMouseUp(at(80, { button: 1 }));
  view.turned = 0;
  c.onMouseDown(at(100, { button: 1 }));
  c.onMouseMove(at(80));
  assert.deepEqual([view.turned, panned], [0, 20]);
});

test('Alt and a click, or Z, shows allies a spot', () => {
  const { game, c, view, press } = setup();
  view.pick = () => null;
  const sent = [];
  c.send = (cmd) => sent.push(cmd);
  c.enabled = true;
  const click = (more) => c.onMouseDown({ button: 0, clientX: 10 * TILE + 3, clientY: 12 * TILE + 3, ...more });
  click({ altKey: true });
  press('z');
  assert.equal(c.mode, null, 'nobody is on our side');
  assert.deepEqual(sent, []);
  c.drag = null;
  game.players[1].team = game.players[0].team;
  click({ altKey: true });
  assert.equal(c.drag, null);
  press('z');
  assert.equal(c.mode.cmd, 'point');
  click();
  assert.equal(c.mode, null);
  assert.deepEqual(sent, [{ t: 'point', x: 10, y: 12 }, { t: 'point', x: 10, y: 12 }]);
  c.showPoint({ owner: 1, x: 100, y: 200 });
  assert.deepEqual(c.lastAlarm, { x: 100, y: 200 });
});

test('the key for heroes goes from one to the next, also with one aboard a ship', () => {
  const { game, c, press } = setup();
  const [a, b] = ['champion', 'captain'].map((type, i) => game.addUnit(type, 0, 10 + i, 20));
  const ship = game.addUnit('transport', 0, 12, 20);
  a.hp = 10;
  const next = () => (press('j'), c.selected().map((u) => u.type).join());
  assert.deepEqual([next(), next(), next()], ['champion', 'captain', 'champion']);
  a.hidden = true;
  a.inside = ship.id;
  ship.cargo.push(a.id);
  c.setSelection([]);
  assert.deepEqual([next(), next(), next()], ['transport', 'captain', 'transport']);
  // With both aboard it is the ship either way.
  Object.assign(b, { hidden: true, inside: ship.id });
  assert.deepEqual([next(), next()], ['transport', 'transport']);
});
