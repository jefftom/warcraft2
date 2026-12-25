// Two players meet over the internet and play for half a minute: node server/meeting/check.mjs [address]
// Says how long the orders take, and whether both saw the same battle.
import WebSocket from 'ws';
import { MEETING } from '../../src/protocol.js';
import { Link, NetGame } from '../../src/net.js';
import { checksum } from '../../src/save.js';

const url = process.argv[2] || MEETING;
const until = async (what, fn, ms = 10_000) => {
  const end = Date.now() + ms;
  while (!fn()) {
    if (Date.now() > end) throw new Error(`Waited in vain for ${what}`);
    await new Promise((r) => setTimeout(r, 5));
  }
};
const sit = async (name, code) => {
  const p = { link: await Link.connect(url, WebSocket) };
  p.link.on({ room: (m) => (p.room = m), start: (m) => (p.net = new NetGame(p.link, m)), error: (m) => (p.error = m.text) });
  if (code) p.link.join(name, code);
  else p.link.host(name);
  await until(`${name}'s seat`, () => p.room || p.error);
  if (p.error) throw new Error(p.error);
  return p;
};

const began = Date.now();
const a = await sit('Ann');
const b = await sit('Bob', a.room.code);
console.log(`room ${a.room.code} at ${url}, after ${Date.now() - began} ms`);
const sent = Date.now();
await new Promise((r) => {
  b.link.on({ chat: r });
  a.link.send({ t: 'chat', text: 'hello' });
});
console.log(`a word there and back takes ${Date.now() - sent} ms`);
a.link.send({ t: 'start' });
await until('the start', () => a.net && b.net);
const TICKS = 600; // half a minute
const from = Date.now();
while (Math.min(a.net.game.tick, b.net.game.tick) < TICKS && Date.now() < from + 60_000) {
  for (const p of [a, b]) if (p.net.game.tick < TICKS) p.net.step();
  await new Promise((r) => setTimeout(r, 1));
}
const same = checksum(a.net.game) === checksum(b.net.game) && a.net.game.tick === TICKS;
console.log(`${a.net.game.tick / 20} seconds of battle in ${((Date.now() - from) / 1000).toFixed(1)}: ${same ? 'ok, the same for both' : 'FAIL, not the same'}`);
a.link.close();
b.link.close();
process.exit(same ? 0 : 1);
