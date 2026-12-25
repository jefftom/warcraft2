import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { WebSocket } from 'ws';
import { household, OPEN, Relay } from '../server/relay.js';
import { dropSeat, findSeat, keepSeat, seatKept } from '../src/lobby.js';
import { Link, NetGame } from '../src/net.js';
import { addressOf } from '../src/protocol.js';
import { checksum, saveGame } from '../src/save.js';
import { checkScenario } from '../src/scenario.js';
import { lastStand } from '../src/maps/last-stand.js';
import { longNight } from '../src/maps/long-night.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (what, fn, ms = 8000) => {
  const end = Date.now() + ms;
  while (!fn()) {
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
    await sleep(5);
  }
};

async function table(t, names, options = {}) {
  const people = [];
  const server = createServer();
  const relay = new Relay(server, { log: () => {}, ...options });
  await new Promise((r) => server.listen(0, r));
  t.after(() => {
    for (const p of people) p.link.close();
    relay.close();
    server.close();
  });
  const url = `ws://localhost:${server.address().port}/play`;
  for (const name of names) {
    const link = await Link.connect(url, WebSocket);
    const p = { name, link, room: null, net: null, errors: [], chat: [] };
    link.on({
      room: (m) => (p.room = m),
      start: (m) => (p.net = new NetGame(link, m)),
      error: (m) => p.errors.push(m.text),
      chat: (m) => p.chat.push(m),
    });
    if (!people.length) link.host(name);
    else link.join(name, people[0].room.code.toLowerCase());
    await until(`${name} to sit down`, () => p.room || p.errors.length);
    people.push(p);
  }
  return { relay, url, people };
}

// Plays everyone's game up to a turn, letting messages travel in between.
async function play(nets, turns, each = () => {}) {
  const goal = turns * 6;
  const end = Date.now() + 20000;
  while (nets.some((n) => n.game.tick < goal)) {
    if (Date.now() > end) throw new Error(`Stuck at ticks ${nets.map((n) => n.game.tick)} of ${goal}`);
    let moved = false;
    for (const n of nets) {
      for (let i = 0; i < 12 && n.game.tick < goal; i++) {
        if (!n.step()) break;
        moved = true;
        if (n.game.tick % 6 === 0) each(n);
      }
    }
    if (!moved) await sleep(1);
    else await new Promise(setImmediate);
  }
}

test('two players stay in step while both give orders', async (t) => {
  const { people } = await table(t, ['Ann', 'Bob']);
  const [a, b] = people;
  assert.deepEqual(b.room.seats.map((s) => s.name), ['Ann', 'Bob', '', '']);
  a.link.send({ t: 'start' });
  await until('the start', () => a.net && b.net);
  assert.equal(a.net.game.localPlayer, 0);
  assert.equal(b.net.game.localPlayer, 1);
  assert.equal(a.net.game.players[1].name, 'Bob');
  await play([a.net, b.net], 150, (n) => {
    const g = n.game;
    if (g.tick % 60 !== 0) return;
    const own = g.units.filter((u) => u.owner === n.me);
    const hall = g.buildings.find((x) => x.owner === n.me);
    if (g.tick === 60) n.order({ t: 'gold', ids: own.map((u) => u.id), target: g.nearestMine(own[0].tx, own[0].ty).id });
    if (g.tick === 120) n.order({ t: 'train', id: hall.id, type: 'peasant' });
    if (g.tick === 300) n.order({ t: 'move', ids: [own[0].id], x: 40, y: 40 });
  });
  assert.equal(checksum(a.net.game), checksum(b.net.game));
  assert.ok(a.net.game.players.every((p) => p.stats.goldMined > 0));
  assert.equal(a.net.game.units.length, 8);
});

test("orders for somebody else's units do nothing", async (t) => {
  const { people } = await table(t, ['Ann', 'Mallory']);
  const [a, m] = people;
  a.link.send({ t: 'start' });
  await until('the start', () => a.net && m.net);
  const victim = a.net.game.units.find((u) => u.owner === 0);
  const start = { x: victim.tx, y: victim.ty };
  m.net.order({ t: 'move', ids: [victim.id], x: 40, y: 40 });
  m.net.order({ t: 'constructor' });
  m.net.order({ t: 'move', ids: 'all', x: {}, y: null });
  m.net.order(null);
  await play([a.net, m.net], 20);
  assert.deepEqual({ x: victim.tx, y: victim.ty }, start);
  assert.equal(checksum(a.net.game), checksum(m.net.game));
});

test('a game that drifts apart is put right with the host copy', async (t) => {
  const { people } = await table(t, ['Ann', 'Bob']);
  const [a, b] = people;
  a.link.send({ t: 'start' });
  await until('the start', () => a.net && b.net);
  let swapped = 0;
  b.net.onReplaced = () => swapped++;
  await play([a.net, b.net], 5);
  b.net.game.players[0].gold += 7;
  await play([a.net, b.net], 60);
  assert.equal(swapped, 1);
  assert.equal(b.net.game.localPlayer, 1);
  assert.equal(checksum(a.net.game), checksum(b.net.game));
});

test('when somebody leaves, the computer takes over and the rest play on', async (t) => {
  const { people } = await table(t, ['Ann', 'Bob', 'Cat']);
  const [a, b, c] = people;
  a.link.send({ t: 'start' });
  await until('the start', () => a.net && b.net && c.net);
  await play([a.net, b.net, c.net], 10);
  a.link.close(); // the host, so somebody else has to take over that role too
  await play([b.net, c.net], 80);
  assert.equal(b.net.game.players[0].controller, 'ai');
  assert.equal(b.net.isHost, true);
  assert.equal(checksum(b.net.game), checksum(c.net.game));
});

test('a connection that breaks is made again, and nobody loses their place', async (t) => {
  const { relay, people } = await table(t, ['Ann', 'Bob', 'Cat']);
  const [a, b, c] = people;
  a.link.send({ t: 'start' });
  await until('the start', () => people.every((p) => p.net));
  const nets = people.map((p) => p.net);
  const lost = [];
  for (const p of people) p.link.on({ closed: () => lost.push(p.name) });
  await play(nets, 10);
  // Orders given just before and during the dropout still count.
  const hall = b.net.game.buildings.find((x) => x.owner === 1);
  b.net.order({ t: 'train', id: hall.id, type: 'peasant' });
  b.link.ws.terminate();
  await play(nets, 40);
  assert.equal(a.net.game.players[1].stats.unitsTrained + a.net.game.get(hall.id).queue.length, 1);
  // The host, who has to hand out a copy of the game right then.
  c.net.game.players[0].gold += 7;
  await until('the sums to be compared', () => (nets.forEach((n) => n.step()), [...relay.rooms.values()][0].resyncs));
  a.link.ws.terminate();
  await play(nets, 90);
  // Everybody at once, and more than once.
  for (let i = 0; i < 3; i++) {
    for (const p of people) p.link.ws.terminate();
    await play(nets, 100 + i * 10);
  }
  assert.deepEqual(lost, []);
  for (const n of nets) assert.deepEqual(n.game.players.map((p) => p.controller), ['human', 'human', 'human']);
  assert.equal(new Set(nets.map((n) => checksum(n.game))).size, 1);
  assert.equal(a.net.isHost, true);
});

test('a connection that is dead without knowing it is noticed', async (t) => {
  const { people } = await table(t, ['Ann', 'Bob']);
  const [a, b] = people;
  a.link.send({ t: 'start' });
  await until('the start', () => a.net && b.net);
  await play([a.net, b.net], 5);
  const { ws } = b.link;
  ws.onmessage = () => {}; // nothing arrives any more
  await until('Bob to be stuck', () => (a.net.step(), !b.net.step()));
  b.link.heard -= 60_000;
  await play([a.net, b.net], 40);
  assert.notEqual(b.link.ws, ws);
  assert.equal(checksum(a.net.game), checksum(b.net.game));
});

test('whoever stays away for too long is replaced, and strangers get no seat', async (t) => {
  const { relay, url, people } = await table(t, ['Ann', 'Bob'], { away: 3000 });
  const [a, b] = people;
  a.link.send({ t: 'start' });
  await until('the start', () => a.net && b.net);
  await play([a.net, b.net], 5);
  const [room] = relay.rooms.values();
  const stranger = await Link.connect(url, WebSocket);
  let sent = 0;
  stranger.on({ closed: () => sent++ });
  stranger.send({ t: 'back', code: room.code, key: 'x', have: 0 });
  await until('the stranger to be sent away', () => sent);
  const { again } = b.link;
  b.link.again = () => new WebSocket('ws://localhost:1/'); // no way through
  b.link.pause = 100;
  b.link.ws.terminate();
  await until('Ann to hear of it', () => (a.net.step(), a.net.left > 0));
  assert.deepEqual(a.net.waitingFor, ['Bob']);
  await play([a.net], 40);
  assert.equal(a.net.game.players[1].controller, 'ai');
  assert.equal(b.link.trying, true);
  b.link.again = again;
  // Better late than never: he gets a copy of the game and takes over again.
  let back = 0;
  a.net.onBack = () => back++;
  await until('Bob to be back', () => (a.net.step(), b.net.step(), back));
  await play([a.net, b.net], a.net.game.tick / 6 + 20);
  assert.deepEqual(a.net.game.players.map((p) => p.controller), ['human', 'human']);
  assert.equal(checksum(a.net.game), checksum(b.net.game));
  assert.equal(relay.rooms.size, 1);
  b.link.close();
  await until('Bob to be gone', () => room.clients.length === 1);
  a.net.leave();
  await until('the room to close', () => !relay.rooms.size);
});

test('a page that is loaded anew gets back into its game, the host included', async (t) => {
  const { url, people } = await table(t, ['Ann', 'Bob', 'Cat'], { closed: 300 });
  const [a, b, c] = people;
  let seats = [];
  for (const p of people) p.link.on({ start: (m) => ((p.seat = m), (p.net = new NetGame(p.link, m))) });
  a.link.send({ t: 'start' });
  await until('the start', () => people.every((p) => p.net));
  const nets = () => people.map((p) => p.net);
  await play(nets(), 20);
  // The page is gone; a new one knows nothing but the key.
  const reload = async (p) => {
    p.link.closed = true;
    p.link.ws.close(1001);
    p.link = await Link.connect(url, WebSocket);
    seats = [];
    p.link.on({ start: (m) => ((p.net = new NetGame(p.link, m)), seats.push(m)), closed: () => seats.push(null) });
    p.link.send(Link.back(p.seat));
    await until('an answer', () => seats.length);
    assert.ok(seats[0], 'the seat is still there');
    await until('the copy', () => (nets().forEach((n) => n.game && n.step()), p.net.game));
  };
  await reload(b);
  assert.equal(b.net.me, 1);
  assert.equal(b.net.game.players[1].controller, 'human');
  const goal = () => Math.max(...nets().map((n) => n.game.tick)) / 6 + 30;
  await play(nets(), goal());
  await reload(a); // the host
  await play(nets(), goal());
  assert.equal(nets().filter((n) => n.isHost).length, 1);
  assert.equal(a.net.isHost, false);
  // Away until the computer has taken over, and then back all the same.
  const { closed } = c.link;
  assert.equal(closed, false);
  c.link.closed = true;
  c.link.ws.close(1001);
  await until('the computer to take over', () => ([a, b].forEach((p) => p.net.step()), a.net.game.players[2].controller === 'ai' && b.net.game.players[2].controller === 'ai'));
  await play([a.net, b.net], a.net.game.tick / 6 + 100);
  await reload(c);
  await play(nets(), goal());
  for (const n of nets()) assert.deepEqual(n.game.players.map((p) => p.controller), ['human', 'human', 'human']);
  assert.equal(new Set(nets().map((n) => checksum(n.game))).size, 1);
  assert.equal(new Set(nets().map((n) => JSON.stringify(saveGame(n.game).fogs))).size, 1);
  // Their orders count again.
  // Everybody is sent, and more than once: some may be inside a mine or a depot.
  const hold = () => a.net.game.units.some((u) => u.owner === 2 && u.order?.type === 'hold');
  assert.equal(hold(), false);
  for (let i = 0; i < 10 && !hold(); i++) {
    c.net.order({ t: 'hold', ids: c.net.game.units.filter((u) => u.owner === 2).map((u) => u.id) });
    await play(nets(), goal());
  }
  assert.ok(hold());
  assert.equal(new Set(nets().map((n) => checksum(n.game))).size, 1);
});

/** Ann, Bob and so on in the middle of a game, with what it takes to go and to come back. */
async function under(t, names, options) {
  const { relay, url, people } = await table(t, names, options);
  for (const p of people) p.link.on({ start: (m) => ((p.seat = m), (p.net = new NetGame(p.link, m))) });
  people[0].link.send({ t: 'start' });
  await until('the start', () => people.every((p) => p.net));
  const quit = (p) => {
    p.link.closed = true;
    p.link.ws.close(1001);
  };
  const back = async (p) => {
    const link = (p.link = await Link.connect(url, WebSocket));
    p.net = p.answer = null;
    link.on({ start: (m) => ((p.answer = 'start'), (p.net = new NetGame(link, m))), closed: () => (p.answer = 'gone') });
    link.send(Link.back(p.seat));
  };
  const dropOut = (p) => {
    const { again } = p.link;
    p.link.pause = 20;
    p.link.again = () => new WebSocket('ws://localhost:1/');
    p.link.ws.terminate();
    return () => (p.link.again = again);
  };
  const step = (...list) => list.forEach((p) => p.net?.game && p.net.step());
  const inStep = async (...list) => {
    const goal = Math.max(...list.map((p) => (p.net.game?.tick || 0) / 6)) + 30;
    await until('everybody to play on', () => (step(...list), list.every((p) => p.net.game && !p.net.copyAt && p.net.game.tick >= goal * 6)));
    await play(list.map((p) => p.net), Math.max(...list.map((p) => Math.ceil(p.net.game.tick / 6))) + 2);
    assert.equal(new Set(list.map((p) => checksum(p.net.game))).size, 1);
    assert.equal(list.filter((p) => p.net.isHost).length, 1);
  };
  await play(people.map((p) => p.net), 10);
  return { relay, room: [...relay.rooms.values()][0], people, quit, back, dropOut, step, inStep };
}

for (const how of ['leaves', 'loads the page anew']) {
  test(`somebody is back, and the host ${how} before the copy is sent`, async (t) => {
    const { room, people: [a, b, c], quit, back, step, inStep } = await under(t, ['Ann', 'Bob', 'Cat'], { closed: 300 });
    quit(c);
    await back(c);
    await until('an answer', () => c.answer);
    const at = c.net.copyAt;
    // Bob has already played the turn in question when he becomes the host.
    await until('Bob to be past it', () => (a.net.game.tick < at * 6 && step(a), step(b), b.net.game.tick > at * 6));
    assert.equal(c.net.copyAt, at);
    if (how === 'leaves') {
      a.net.leave();
      await inStep(b, c);
    } else {
      quit(a);
      await back(a);
      await until('an answer', () => a.answer);
      await inStep(a, b, c);
    }
    assert.equal(b.net.isHost, true);
    assert.equal(room.orders.size <= 3 * 3, true);
  });
}

test('two are back a turn apart, and both copies arrive although a connection breaks', async (t) => {
  const { room, people: [a, b, c, d], quit, back, dropOut, step, inStep } = await under(t, ['Ann', 'Bob', 'Cat', 'Dan'], { closed: 3000 });
  quit(b);
  quit(c);
  await sleep(20);
  await back(b);
  await until('an answer', () => b.answer);
  await until('the turn to go out', () => ([a, d].forEach((p) => p.net.game.tick < (b.net.copyAt - 1) * 6 && step(p)), room.turn > b.net.copyAt));
  await back(c);
  await until('an answer', () => c.answer);
  await until('Bob to hear of the turn', () => b.net.latest >= b.net.copyAt);
  const mend = dropOut(b);
  const at = c.net.copyAt;
  assert.ok(at > b.net.copyAt);
  await until('both copies', () => (step(a, d), room.copies.has(at)));
  mend();
  await inStep(a, b, c, d);
});

test('a hidden tab that comes back does not keep the others waiting', async (t) => {
  const { room, people: [a, b], quit, back, step } = await under(t, ['Ann', 'Bob'], { closed: 100 });
  quit(b);
  await until('the computer to take over', () => (step(a), a.net.game.players[1].controller === 'ai'));
  await back(b);
  await until('an answer', () => b.answer);
  b.net.onTurn = () => {
    while (b.net.step()); // nothing else makes a hidden page go on
  };
  const goal = room.turn + 20;
  await until('the game to go on', () => (step(a), room.turn >= goal));
});

test('the same seat opened twice: the newer page has it, and the older one is told', async (t) => {
  const { relay, people: [a, b], back, step, inStep } = await under(t, ['Ann', 'Bob']);
  let connections = 0;
  relay.wss.on('connection', () => connections++);
  const twin = { seat: b.seat };
  t.after(() => twin.link.close());
  await back(twin);
  await until('an answer', () => twin.answer);
  await until('the older page to end', () => (step(a, twin), b.link.closed));
  await inStep(a, twin);
  await sleep(100);
  assert.equal(connections, 1);
  assert.equal(twin.link.closed, false);
});

test('a page loaded anew waits for the others if they are only away for a moment', async (t) => {
  const { relay, people: [a, b], quit, back, dropOut, inStep } = await under(t, ['Ann', 'Bob']);
  const mend = dropOut(b);
  await sleep(50);
  quit(a);
  await back(a);
  await sleep(150);
  assert.equal(a.answer, null, 'no answer yet');
  mend();
  await until('an answer', () => a.answer);
  assert.equal(a.answer, 'start');
  await inStep(a, b);
  assert.deepEqual(b.net.game.players.map((p) => p.controller), ['human', 'human']);
  assert.equal(relay.rooms.size, 1);
});

test('and is told if they never return', async (t) => {
  const { relay, people: [a, b], quit, back, dropOut } = await under(t, ['Ann', 'Bob'], { away: 300 });
  dropOut(b);
  await sleep(50);
  quit(a);
  await back(a);
  await until('an answer', () => a.answer);
  assert.equal(a.answer, 'gone');
  assert.equal(a.link.gone, true);
  assert.equal(relay.rooms.size, 0);
});

test('a server can be typed the short way, and the Godot version takes the same', () => {
  for (const [typed, url] of JSON.parse(readFileSync(new URL('../godot/tests/addresses.json', import.meta.url), 'utf8'))) assert.equal(addressOf(typed), url, `"${typed}"`);
});

test('a page finds the way back into its game, also when the server is out of reach at first', async (t) => {
  const { relay, people: [a, b], quit, step } = await under(t, ['Ann', 'Bob']);
  const store = new Map();
  globalThis.sessionStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  t.after(() => delete globalThis.sessionStorage);
  assert.equal(await findSeat(), null);
  // The way to the server is shut to begin with.
  const [room] = relay.rooms.values();
  const front = createServer();
  await new Promise((r) => front.listen(0, r));
  const { port } = front.address();
  await new Promise((r) => front.close(r));
  keepSeat({ url: `ws://localhost:${port}/play`, code: room.code, key: b.seat.key });
  quit(b);
  const looking = findSeat();
  await sleep(300);
  assert.equal(seatKept().key, b.seat.key);
  relay.wss.options.server.close();
  const door = createServer();
  door.on('upgrade', (req, socket, head) => relay.wss.handleUpgrade(req, socket, head, (ws) => relay.wss.emit('connection', ws, req)));
  await new Promise((r) => door.listen(port, r));
  t.after(() => door.close());
  const [link, msg] = await looking;
  assert.equal(msg.key, b.seat.key);
  b.link = link;
  b.net = new NetGame(link, msg);
  await until('the copy', () => (step(a, b), b.net.game));
  // Somebody else's old key opens nothing, and is forgotten; a newer seat is not.
  keepSeat({ url: `ws://localhost:${port}/play`, code: room.code, key: 'x' });
  dropSeat('y');
  assert.equal(seatKept().key, 'x');
  assert.equal(await findSeat(), null);
  assert.equal(seatKept(), null);
  // Whoever begins something else is not looked for any longer.
  keepSeat({ url: 'ws://localhost:1/play', code: 'ABCD', key: 'z' });
  let wanted = true;
  setTimeout(() => (wanted = false), 100);
  assert.equal(await findSeat(() => wanted), null);
  assert.equal(seatKept().key, 'z');
});

test('the lobby: seats, computer players, chat and refusals', async (t) => {
  const { people, url } = await table(t, ['Ann', 'Bob']);
  const [a, b] = people;
  b.link.send({ t: 'start' }); // only the host may
  b.link.send({ t: 'seat', i: 2, kind: 'ai' });
  b.link.send({ t: 'me', faction: 'random', team: 0 });
  a.link.send({ t: 'chat', text: 'hello <b>there</b>' });
  await until('the chat', () => b.chat.length);
  assert.equal(b.chat[0].from, 'Ann');
  await until("Bob's choice", () => a.room.seats[1].faction === 'random');
  assert.equal(a.room.seats[2].kind, 'open');
  assert.equal(a.net, null);
  a.link.send({ t: 'start' }); // both on team 0
  await until('a refusal', () => a.errors.length);
  assert.match(a.errors[0], /two sides/);
  a.link.send({ t: 'seat', i: 2, kind: 'ai', difficulty: 'hard', team: 2, faction: 'orc' });
  a.link.send({ t: 'me', faction: 'elf' });
  a.link.send({ t: 'setup', land: 'river', season: 'winter', heroes: true, size: 64, speed: 1.5 });
  a.link.send({ t: 'start' });
  await until('the start', () => a.net && b.net);
  assert.deepEqual(a.net.game.players.map((p) => p.controller), ['human', 'human', 'ai']);
  assert.equal(b.net.game.players[0].faction, 'elf');
  assert.equal(b.net.game.players[2].faction, 'orc');
  assert.equal(a.net.game.map.w, 64);
  assert.equal(b.net.game.map.season, 'winter');
  assert.equal(b.net.game.units.filter((u) => u.type === 'champion').length, 3);
  assert.equal(a.net.speed, 1.5);
  const late = await Link.connect(url, WebSocket);
  const errors = [];
  late.on({ error: (m) => errors.push(m.text) });
  late.join('Late', a.room.code);
  late.join('Late', 'NOPE');
  await until('two refusals', () => errors.length === 2);
  assert.match(errors[0], /already started/);
  assert.match(errors[1], /no game/);
  late.close();
});

test('nonsense from one player does not bring the server or the others down', async (t) => {
  const { relay, url, people } = await table(t, ['Ann', 'Bob']);
  const [a, b] = people;
  const deep = (n) => '['.repeat(n) + ']'.repeat(n);
  a.link.send({ t: 'seat', i: 'length', faction: 'human' });
  a.link.send({ t: 'setup', scenario: { players: [] } });
  await until('a refusal', () => a.errors.length);
  a.link.send({ t: 'start' });
  await until('the start', () => a.net && b.net);
  const raw = new WebSocket(url);
  await new Promise((r) => raw.on('open', r));
  raw.send('null');
  raw.send(`{"t":"host","v":${deep(9000)}}`);
  b.link.ws.send(`{"t":"turn","n":2,"c":[${deep(15000)}]}`);
  b.net.order({ t: { toString: 1, valueOf: 1 } });
  await play([a.net, b.net], 30);
  assert.equal(checksum(a.net.game), checksum(b.net.game));
  assert.equal(relay.rooms.size, 1);
  raw.close();
});

// Somebody who comes through the web server in front, from an address of their own.
const from = (address) => class extends WebSocket {
  constructor(url) {
    super(url, { headers: { 'X-Forwarded-For': `1.2.3.4, ${address}` } });
  }
};

test('on the internet nobody gets more than a few games need', async (t) => {
  const limits = { ...OPEN, sameAddress: 3, sameHost: 2, guesses: 3 };
  const { relay, url, people } = await table(t, ['Ann', 'Bob'], { limits });
  const [a, b] = people;
  const guest = async (address) => {
    const link = await Link.connect(url, from(address));
    const p = { link, errors: [], room: null, closed: false };
    link.on({ error: (m) => p.errors.push(m.text), room: (m) => (p.room = m), closed: () => (p.closed = true) });
    t.after(() => link.close());
    return p;
  };

  // Two games from one address are fine, the third is not. Somebody else may still open one.
  const hosts = [await guest('10.0.0.1'), await guest('10.0.0.1'), await guest('10.0.0.1')];
  for (const h of hosts) h.link.host('H');
  await until('the answers', () => hosts.every((h) => h.room || h.errors.length));
  assert.equal(hosts.filter((h) => h.room).length, 2);
  assert.match(hosts.find((h) => h.errors.length).errors[0], /Too many games/);
  const other = await guest('10.0.0.2');
  other.link.host('O');
  await until('another game', () => other.room);
  assert.equal(relay.rooms.size, 4);

  // The fourth connection from one address never comes about.
  const fourth = new (from('10.0.0.1'))(url);
  assert.match((await new Promise((r) => fourth.on('error', r))).message, /429/);

  // A map that is too large is refused, and what is said of one that fits stays short.
  const { scenario } = checkScenario(lastStand.make());
  other.link.send({ t: 'setup', scenario: { ...scenario, more: 'x'.repeat(OPEN.map) } });
  await until('a refusal', () => other.errors.length);
  assert.match(other.errors[0], /too large/);
  scenario.players[0].more = scenario.players[0].faction = 'x'.repeat(100_000);
  other.link.send({ t: 'setup', scenario });
  await until('the map', () => other.room.setup.map);
  assert.ok(JSON.stringify(other.room).length < 3000);
  assert.equal(other.room.seats[0].faction, 'human');

  // Nor may more wait for people who don't fetch it than the server can hold.
  const slow = { bufferedAmount: OPEN.waiting - 10 };
  assert.ok(relay.carries({ bufferedAmount: 0 }, 1_000_000) && relay.carries(slow, 5) && !relay.carries(slow, 50));
  // If all of them together have too much waiting, the slowest goes, and not whoever is next.
  const gone = [];
  const reader = (name, bufferedAmount) => ({ readyState: 1, bufferedAmount, terminate: () => gone.push(name) });
  const [slowest, slower, quick] = [{ ...reader('slowest', 5e6), readyState: 2 }, reader('slower', 3e6), reader('quick', 0)];
  const some = { limits: { ...OPEN, allWaiting: 4e6 }, log: () => {}, wss: { clients: new Set([quick, slower, slowest]) } };
  assert.ok(relay.carries.call(some, quick, 100_000));
  assert.deepEqual(gone, ['slowest']);
  assert.ok(relay.carries.call(some, quick, 100_000));
  assert.deepEqual(gone, ['slowest']);
  assert.ok(!relay.carries.call(some, slower, 1_500_000));

  // Nobody can try all the codes, not even with a new connection, and not once they have found one.
  for (let i = 0; i < 4; i++) {
    const g = await guest('10.0.0.3');
    g.link.join('G', i < 3 ? 'NOPE' : a.room.code);
    await until('a refusal', () => g.errors.length);
    assert.match(g.errors[0], i < 3 ? /no game/ : /Too many wrong codes/);
    g.link.close();
    await until('the goodbye', () => [...relay.wss.clients].every((ws) => ws.address !== '10.0.0.3'));
  }

  // Somebody who floods the server is out, and the others play on.
  const flood = new (from('10.0.0.4'))(url);
  await new Promise((r) => flood.on('open', r));
  flood.on('error', () => {});
  const over = new Promise((r) => flood.on('close', r));
  for (let i = 0; i < 2000; i++) flood.send('{"t":"chat","text":"x"}');
  await over;
  a.link.send({ t: 'start' });
  await until('the start', () => a.net && b.net);
  await play([a.net, b.net], 60);
  assert.equal(checksum(a.net.game), checksum(b.net.game));
});

test('a household is known by its address, however that is written', () => {
  assert.equal(household('203.0.113.7'), '203.0.113.7');
  assert.equal(household('::ffff:203.0.113.7'), '203.0.113.7');
  for (const a of ['2001:db8::1', '2001:db8::2:3', '2001:0db8:0:0:ffff::', '2001:db8:0:0:1:2:3:4', '2001:DB8::']) assert.equal(household(a), '2001:db8:0:0', a);
  assert.equal(household('2001:db8:0:1::1'), '2001:db8:0:1');
  assert.equal(household('::1'), '0:0:0:0');
});

test('on the internet, whoever is in no game does not stay for ever, and a match does', async (t) => {
  const { relay, url, people } = await table(t, ['Ann', 'Bob'], { limits: { ...OPEN, idle: 50 } });
  const idler = new WebSocket(url);
  await new Promise((r) => idler.on('open', r));
  const closed = new Promise((r) => idler.on('close', r));
  await sleep(100);
  relay.lastPing = 0;
  relay.beat();
  assert.equal(await closed, 1000);
  assert.equal(relay.wss.clients.size, 2);
  assert.ok(people.every((p) => p.link.ws.readyState === 1));
});

test('on a co-op map friends share a side whenever they join, and the host always keeps a seat', async (t) => {
  const { scenario } = checkScenario(lastStand.make());
  const { url, people } = await table(t, ['Ann']);
  const [a] = people;
  a.link.send({ t: 'setup', scenario });
  await until('the map', () => a.room.setup.map);
  const join = async (name) => {
    const link = await Link.connect(url, WebSocket);
    const p = { link, errors: [] };
    link.on({ room: (m) => (p.room = m), error: (m) => p.errors.push(m.text) });
    link.join(name, a.room.code);
    await until(`${name} to sit down`, () => p.room);
    return p;
  };
  const b = await join('Bob');
  assert.equal(b.room.seats[1].team, b.room.seats[0].team);
  a.link.close();
  await until('Bob to be host', () => b.room.seats[1].host);
  const c = await join('Cat');
  const solo = structuredClone(scenario);
  solo.players.forEach((p, i) => (p.controller = i ? 'idle' : 'human'));
  b.link.send({ t: 'setup', scenario: solo });
  await until('Cat to be sent away', () => c.errors.length);
  assert.deepEqual(b.room.seats.map((s) => [s.name, s.host]).slice(0, 2), [['Bob', true], ['', false]]);
});

test('the host picks how hard the raiders of a map hit', async (t) => {
  const { people } = await table(t, ['Ann', 'Bob']);
  const [a, b] = people;
  a.link.send({ t: 'setup', scenario: checkScenario(longNight.make()).scenario });
  await until('the map', () => b.room.setup.map);
  assert.equal(b.room.setup.level, 'normal');
  b.link.send({ t: 'setup', level: 'easy' }); // not Bob's to say
  a.link.send({ t: 'setup', level: 'silly' });
  a.link.send({ t: 'setup', level: 'hard' });
  await until('the level', () => b.room.setup.level === 'hard');
  a.link.send({ t: 'start' });
  await until('the start', () => a.net && b.net);
  for (const { net } of people) assert.deepEqual(net.game.players.map((p) => p.might), [100, 100, 100, 100, 130]);
  await play([a.net, b.net], 40);
  assert.equal(checksum(a.net.game), checksum(b.net.game));
  assert.deepEqual(a.net.game.triggers.result(0), { label: 'Waves held off', value: 0 });
});
