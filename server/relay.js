// The meeting point for network games. It runs no game itself: it keeps the
// rooms, collects each player's orders turn by turn and sends them out again.
// `npm start` attaches it to the local web server; on its own it runs with
// `node server/relay.js` (PORT sets the port).

import { createServer } from 'node:http';
import { randomBytes, randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { MAX_PLAYERS, SEASONS, TALE_LEVELS } from '../src/config.js';
import { LANDS } from '../src/lands.js';
import { AWAY_MS, PROTOCOL, DELAY, MAX_SEATS, SPEEDS, sizesOf } from '../src/protocol.js';

const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
const MAX_ROOMS = 500;
const MAX_ORDERS = 60; // per player and turn
const BIG = 3_000_000; // bytes; only maps and saved states come near it
const SMALL = 40_000;
const PING_MS = 5000;
const NUDGE_MS = 1500; // tell the others who they are waiting for
const RESYNC_MS = 10_000;
const KEPT_TURNS = 5 * DELAY; // for those who come back after a dropout
const MAX_DEPTH = 24; // nothing the game sends is nested deeper

const text = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '');
const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);
const CLEAN = new Set([1000, 1001, 1005]); // the codes of connections that were closed on purpose
const FACTIONS = ['human', 'orc', 'random'];
const LEVELS = ['easy', 'normal', 'hard'];

// Turning deeply nested data back into text would overflow the stack.
const isFlat = (v, depth = MAX_DEPTH) => !v || typeof v !== 'object' || (depth > 0 && Object.values(v).every((x) => isFlat(x, depth - 1)));

class Room {
  constructor(relay, code, rules) {
    this.relay = relay;
    this.code = code;
    this.rules = rules;
    this.host = null;
    this.setup = { size: 80, land: 'mainland', season: 'summer', heroes: false, speed: 1, level: 'normal', scenario: null };
    this.seats = Array.from({ length: MAX_SEATS }, (_, i) => this.emptySeat(i));
    this.playing = false;
  }

  // Hand-made maps say who fights for whom.
  emptySeat(i) {
    const { faction = i % 2 ? 'orc' : 'human', team = i } = this.setup.scenario?.players[i] || {};
    return { kind: 'open', client: null, name: '', faction, team, difficulty: 'normal' };
  }

  get clients() {
    return this.seats.map((s) => s.client).filter(Boolean);
  }

  send(msg, except = null) {
    const data = JSON.stringify(msg);
    for (const c of this.clients) if (c !== except) c.raw(data);
  }

  // ---- lobby -------------------------------------------------------------

  // On a hand-made map only the seats meant for people can be taken.
  playable(i) {
    const p = this.setup.scenario?.players[i];
    return !this.setup.scenario || (p && p.controller === 'human');
  }

  join(client) {
    const i = this.seats.findIndex((s, k) => s.kind === 'open' && this.playable(k));
    if (this.playing || i < 0) return client.fail(this.playing ? 'That game has already started.' : 'That game is full.');
    Object.assign(this.seats[i], { kind: 'human', client, name: client.name });
    client.room = this;
    this.host = this.host || client;
    this.lobby();
  }

  lobby() {
    const { scenario, ...setup } = this.setup;
    const map = scenario && { name: scenario.name, description: scenario.description, players: scenario.players };
    const seats = this.seats.map(({ client, ...s }) => ({ ...s, host: !!client && client === this.host }));
    this.seats.forEach((s, i) => s.client?.send({ t: 'room', code: this.code, you: i, setup: { ...setup, map }, seats }));
  }

  changeSetup(m) {
    if ('land' in m) this.setup.land = oneOf(m.land, Object.keys(LANDS), 'mainland');
    if ('season' in m) this.setup.season = oneOf(m.season, Object.keys(SEASONS), 'summer');
    if ('heroes' in m) this.setup.heroes = m.heroes === true;
    if ('size' in m || 'land' in m) {
      const sizes = sizesOf(this.setup.land);
      this.setup.size = oneOf(m.size ?? this.setup.size, sizes, sizes.includes(80) ? 80 : sizes[0]);
    }
    if ('speed' in m) this.setup.speed = oneOf(m.speed, SPEEDS, 1);
    if ('level' in m) this.setup.level = oneOf(m.level, LEVELS, 'normal');
    if ('scenario' in m) {
      this.setup.level = 'normal';
      const s = m.scenario;
      const ok = s && typeof s === 'object' && Array.isArray(s.players) && s.players.length <= MAX_PLAYERS && s.players.every((p) => p && typeof p === 'object');
      if (ok && !s.players.slice(0, MAX_SEATS).some((p) => p.controller === 'human')) return this.host.fail('Nobody can play on that map.');
      this.setup.scenario = ok ? { ...s, name: text(s.name, 60), description: text(s.description, 400) } : null;
      // Move people out of seats this map keeps for the computer. The host sits
      // down first, so there is always somebody left to start the game.
      const people = this.seats.filter((x) => x.client).sort((a, b) => (b.client === this.host) - (a.client === this.host));
      this.seats = this.seats.map((_, i) => this.emptySeat(i));
      for (const p of people) {
        const i = this.seats.findIndex((x, k) => x.kind === 'open' && this.playable(k));
        if (i < 0) {
          p.client.fail('This map has no room for you.');
          this.forget(p.client);
        } else {
          const { faction, team } = this.seats[i];
          this.seats[i] = { ...p, team, faction: this.setup.scenario ? faction : p.faction };
        }
      }
    }
    this.lobby();
  }

  changeSeat(i, m, mine) {
    const s = Number.isInteger(i) ? this.seats[i] : null;
    if (!s || (!mine && s.client)) return;
    if (!this.setup.scenario) {
      if ('faction' in m) s.faction = oneOf(m.faction, FACTIONS, s.faction);
      if ('team' in m) s.team = oneOf(m.team, [0, 1, 2, 3], s.team);
    }
    if (!mine) {
      if ('kind' in m && !this.setup.scenario) s.kind = oneOf(m.kind, ['open', 'closed', 'ai'], s.kind);
      if ('difficulty' in m) s.difficulty = oneOf(m.difficulty, LEVELS, s.difficulty);
    }
    this.lobby();
  }

  start(client) {
    const { scenario, size, land, season, heroes, speed, level } = this.setup;
    const factionOf = (s) => (s.faction === 'random' ? ['human', 'orc'][randomInt(2)] : s.faction);
    let players;
    if (scenario) {
      players = scenario.players.map((p, i) => {
        const s = this.seats[i];
        if (!s || p.controller !== 'human') return { might: TALE_LEVELS[level].might };
        return s.client ? { name: s.name, faction: factionOf(s), team: s.team, controller: 'human', seat: i } : { controller: 'none' };
      });
      const missing = scenario.players.some((p, i) => p.controller === 'human' && !p.optional && !this.seats[i]?.client);
      if (missing) return client.fail('This map needs more players.');
    } else {
      const taken = this.seats.map((s, seat) => ({ ...s, seat })).filter((s) => s.kind === 'human' || s.kind === 'ai');
      if (new Set(taken.map((s) => s.team)).size < 2) return client.fail('You need at least two sides. Add a computer player or wait for a friend.');
      let bots = 0;
      players = taken.map((s) => ({
        name: s.client ? s.name : `Computer${taken.filter((x) => !x.client).length > 1 ? ` ${++bots}` : ''}`,
        faction: factionOf(s),
        team: s.team,
        controller: s.client ? 'human' : 'ai',
        difficulty: s.difficulty,
        ...(s.client ? { seat: s.seat } : {}),
      }));
    }
    this.playing = true;
    this.turn = DELAY;
    this.orders = new Map();
    this.dropped = [];
    this.sums = new Map();
    this.syncNext = false;
    this.lastSync = 0;
    this.turnStart = Date.now();
    this.nudged = 0;
    this.sent = []; // the last turns
    this.state = null; // the last copy of the host's game
    this.playerOf = new Map(); // client -> player number
    players.forEach((p, i) => {
      if (p.seat !== undefined) this.playerOf.set(this.seats[p.seat].client, i);
      delete p.seat;
    });
    const game = { seed: randomInt(2 ** 31), map: land, season, heroes, mapSize: size, scenario, players, ...(scenario ? { difficulty: level } : {}) };
    for (const [c, you] of this.playerOf) {
      c.key = randomBytes(12).toString('hex');
      c.send({ t: 'start', game: { ...game, localPlayer: you }, speed, host: c === this.host, code: this.code, key: c.key });
    }
  }

  // ---- the game --------------------------------------------------------------

  collect(client, m) {
    const p = this.playerOf?.get(client);
    if (p === undefined || !Number.isInteger(m.n) || m.n < this.turn || m.n > this.turn + DELAY || !Array.isArray(m.c)) return;
    const key = `${m.n}.${p}`;
    if (this.orders.has(key)) return;
    this.orders.set(key, m.c.slice(0, MAX_ORDERS));
    if (m.sum) this.compare(m.sum[0], m.sum[1]);
    this.flush();
  }

  // Sends out every turn that has everyone's orders.
  flush() {
    while (this.playing && this.playerOf.size) {
      const waiting = [...this.playerOf.values()].filter((p) => !this.orders.has(`${this.turn}.${p}`));
      if (waiting.length) return;
      const c = [];
      for (const p of [...this.playerOf.values()].sort((a, b) => a - b)) {
        for (const o of this.orders.get(`${this.turn}.${p}`)) c.push([p, o]);
        this.orders.delete(`${this.turn}.${p}`);
      }
      const msg = { t: 'turn', n: this.turn, c, ...(this.dropped.length ? { drop: this.dropped } : {}), ...(this.syncNext ? { sync: true } : {}) };
      this.send(msg);
      this.sent.push(msg);
      if (this.sent.length > KEPT_TURNS) this.sent.shift();
      this.dropped = [];
      this.syncNext = false;
      this.turn++;
      this.turnStart = Date.now();
      this.nudged = 0;
    }
  }

  // Everyone's checksum for the same turn must match. If not, the host's game
  // is copied to everyone at the next turn.
  compare(n, sum) {
    if (!Number.isInteger(n) || !Number.isInteger(sum)) return;
    if (!this.sums.has(n)) {
      this.sums.set(n, sum);
      if (this.sums.size > 20) this.sums.delete(this.sums.keys().next().value);
    } else if (this.sums.get(n) !== sum && Date.now() - this.lastSync > RESYNC_MS) {
      this.lastSync = Date.now();
      this.syncNext = true;
      this.resyncs = (this.resyncs || 0) + 1;
      this.relay.log(`room ${this.code}: games drifted apart at turn ${n}, copying the host's`);
    }
  }

  check(now) {
    if (!this.playing) return;
    const { away } = this.relay;
    for (const c of [...this.playerOf.keys()]) if (c.away && now - c.away > away) this.leave(c);
    if (!this.playing || now - this.turnStart < NUDGE_MS || now - this.nudged < NUDGE_MS) return;
    const late = [...this.playerOf.keys()].filter((c) => !this.orders.has(`${this.turn}.${this.playerOf.get(c)}`));
    if (!late.length) return;
    // Said again and again: whoever hears nothing at all knows that their own connection is dead.
    this.nudged = now;
    const left = late.filter((c) => c.away).map((c) => Math.ceil((c.away + away - now) / 1000));
    this.send({ t: 'waiting', names: late.map((c) => c.name), ...(left.length ? { left: Math.max(...left) } : {}) });
  }

  /** The host's game, for everybody else. */
  copy(state) {
    this.state = state;
    this.send(state, this.host);
  }

  /** The connection broke, but perhaps only for a moment. */
  lose(client) {
    if (this.playing && this.playerOf.has(client)) client.away = Date.now();
    else this.leave(client);
  }

  /** Here again, on another connection. `have` is the last turn that arrived. */
  welcome(client, have) {
    client.away = 0;
    client.send({ t: 'back' });
    if (client === this.host) client.send({ t: 'host' });
    for (const m of this.sent) if (m.n > have) client.send(m);
    if (this.state && this.state.n > have - KEPT_TURNS) client.send(this.state);
  }

  forget(client) {
    client.room = null;
    if (this.host === client) this.host = null;
  }

  leave(client) {
    const i = this.seats.findIndex((s) => s.client === client);
    if (i >= 0) this.seats[i] = this.emptySeat(i);
    const wasHost = this.host === client;
    this.forget(client);
    if (wasHost) this.host = this.clients.find((c) => !c.away) || this.clients[0] || null;
    if (!this.host) {
      this.relay.rooms.delete(this.code);
      this.playing = false;
      return;
    }
    if (!this.playing) return this.lobby();
    const p = this.playerOf.get(client);
    this.playerOf.delete(client);
    if (wasHost) this.host.send({ t: 'host' });
    if (p !== undefined) {
      this.dropped.push(p);
      this.flush();
    }
  }
}

class Client {
  constructor(relay, ws) {
    this.relay = relay;
    this.name = 'Player';
    this.room = null;
    this.key = null; // to come back with
    this.away = 0; // since when the connection is broken
    this.use(ws);
    // Whoever comes back takes their old place, so ask the connection whose it is.
    ws.on('message', (data) => {
      const { client } = ws;
      // One player's nonsense must not end everyone else's games.
      try {
        client.receive(data);
      } catch (err) {
        relay.log(`dropped a player: ${err.message}`);
        client.room?.leave(client);
        ws.terminate();
      }
    });
    ws.on('pong', () => (ws.client.alive = true));
    ws.on('close', (code) => {
      const { client } = ws;
      if (client.ws !== ws || !client.room) return;
      // Closed in good order means goodbye.
      if (CLEAN.has(code)) client.room.leave(client);
      else client.room.lose(client);
    });
    ws.on('error', () => {});
  }

  use(ws) {
    this.ws = ws;
    this.alive = true;
    ws.client = this;
  }

  /** Takes this connection to the place its player had before. */
  comeBack(m) {
    const room = this.relay.rooms.get(text(m.code, 8));
    const old = room?.playing && typeof m.key === 'string' && [...room.playerOf.keys()].find((c) => c.key === m.key);
    if (!old || !Number.isInteger(m.have)) return this.send({ t: 'gone' });
    const { ws } = this;
    const before = old.ws;
    old.use(ws);
    before.terminate();
    room.welcome(old, m.have);
  }

  raw(data) {
    if (this.ws.readyState === 1) this.ws.send(data);
  }

  send(msg) {
    this.raw(JSON.stringify(msg));
  }

  fail(message) {
    this.send({ t: 'error', text: message });
  }

  receive(data) {
    let m;
    try {
      m = JSON.parse(data);
    } catch {
      return;
    }
    if (!m || typeof m !== 'object' || !isFlat(m)) return;
    if (data.length > SMALL && m.t !== 'setup' && m.t !== 'state') return;
    this.alive = true;
    const { room } = this;
    const hosting = room && room.host === this;
    switch (m.t) {
      case 'host':
      case 'join':
        if (room) return;
        if (m.v !== PROTOCOL) return this.fail('Your game is a different version from this server.');
        this.name = text(m.name, 20) || 'Player';
        return m.t === 'host' ? this.relay.open(this, m) : this.relay.enter(this, m);
      case 'back':
        return room ? undefined : this.comeBack(m);
      case 'leave':
        return room?.leave(this);
      case 'me':
        return room && !room.playing && room.changeSeat(room.seats.findIndex((s) => s.client === this), m, true);
      case 'seat':
        return hosting && !room.playing && room.changeSeat(m.i, m, false);
      case 'setup':
        return hosting && !room.playing && room.changeSetup(m);
      case 'start':
        return hosting && !room.playing && room.start(this);
      case 'turn':
        return room?.playing && room.collect(this, m);
      case 'state':
        return hosting && room.playing && Number.isInteger(m.n) && room.copy({ t: 'state', n: m.n, data: m.data });
      case 'chat': {
        const line = text(m.text, 200);
        return room && line && room.send({ t: 'chat', from: this.name, text: line });
      }
      default:
    }
  }
}

export class Relay {
  /** @param server an http.Server; games connect to `path` on it */
  constructor(server, { path = '/play', log = console.log, away = AWAY_MS } = {}) {
    this.away = away;
    this.rooms = new Map();
    this.log = log;
    this.wss = new WebSocketServer({ server, path, maxPayload: BIG });
    this.wss.on('connection', (ws) => new Client(this, ws));
    this.timer = setInterval(() => this.beat(), 500);
    this.timer.unref?.();
    this.lastPing = 0;
  }

  beat() {
    const now = Date.now();
    for (const r of this.rooms.values()) r.check(now);
    if (now - this.lastPing < PING_MS) return;
    this.lastPing = now;
    for (const ws of this.wss.clients) {
      // Two missed pings in a row and the others play on without them.
      if (!ws.client?.alive && ws.missed) ws.terminate();
      else {
        ws.missed = !ws.client?.alive;
        if (ws.client) ws.client.alive = false;
        ws.ping();
      }
    }
  }

  open(client, m) {
    if (this.rooms.size >= MAX_ROOMS) return client.fail('The server is full. Try again later.');
    let code;
    do code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
    while (this.rooms.has(code));
    const room = new Room(this, code, m.rules);
    this.rooms.set(code, room);
    room.join(client);
  }

  enter(client, m) {
    const room = this.rooms.get(text(m.code, 8).toUpperCase());
    if (!room) return client.fail('There is no game with that code.');
    if (room.rules !== m.rules) return client.fail("Your game is a different version from the host's. Reload the page and try again.");
    room.join(client);
  }

  close() {
    clearInterval(this.timer);
    for (const ws of this.wss.clients) ws.terminate();
    this.wss.close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 8081;
  const server = createServer((req, res) => res.writeHead(200, { 'Content-Type': 'text/plain' }).end('Kingdoms of Plastic relay server\n'));
  new Relay(server);
  server.listen(port, () => console.log(`Relay server on ws://localhost:${port}/play`));
}
