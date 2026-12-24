import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { WebSocket } from 'ws';
import { Relay } from '../server/relay.js';
import { Link, NetGame } from '../src/net.js';
import { checksum } from '../src/save.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (what, fn, ms = 8000) => {
  const end = Date.now() + ms;
  while (!fn()) {
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
    await sleep(5);
  }
};

async function table(t, names) {
  const server = createServer();
  const relay = new Relay(server, { log: () => {} });
  await new Promise((r) => server.listen(0, r));
  t.after(() => {
    relay.close();
    server.close();
  });
  const url = `ws://localhost:${server.address().port}/play`;
  const people = [];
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
  a.link.send({ t: 'setup', size: 64, speed: 1.5 });
  a.link.send({ t: 'start' });
  await until('the start', () => a.net && b.net);
  assert.deepEqual(a.net.game.players.map((p) => p.controller), ['human', 'human', 'ai']);
  assert.equal(a.net.game.map.w, 64);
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
