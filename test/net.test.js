import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { WebSocket } from 'ws';
import { Relay } from '../server/relay.js';
import { Link, NetGame } from '../src/net.js';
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
  const own = c.net.game.units.find((u) => u.owner === 2);
  const from = [own.tx, own.ty];
  c.net.order({ t: 'move', ids: [own.id], x: 40, y: 40 });
  await play(nets(), goal());
  assert.notDeepEqual([a.net.game.get(own.id).tx, a.net.game.get(own.id).ty], from);
  assert.equal(new Set(nets().map((n) => checksum(n.game))).size, 1);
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
  a.link.send({ t: 'seat', i: 2, kind: 'ai', difficulty: 'hard', team: 2 });
  a.link.send({ t: 'setup', land: 'river', season: 'winter', heroes: true, size: 64, speed: 1.5 });
  a.link.send({ t: 'start' });
  await until('the start', () => a.net && b.net);
  assert.deepEqual(a.net.game.players.map((p) => p.controller), ['human', 'human', 'ai']);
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
