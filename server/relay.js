// The meeting point for network games. It runs no game itself: it keeps the
// rooms, collects each player's orders turn by turn and sends them out again.
// `npm start` attaches it to the local web server; on its own it runs with
// `node server/relay.js` (PORT sets the port, HOST the address it listens on).
// With OPEN=1 it stands on the internet, behind a web server on the same machine:
// then nobody gets more of it than a few games need. See server/meeting/README.md.

import { createServer } from 'node:http';
import { randomBytes, randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { FACTIONS, MAX_PLAYERS, SEASONS, TALE_LEVELS } from '../src/config.js';
import { LANDS } from '../src/lands.js';
import { AWAY_MS, CLOSED_MS, PROTOCOL, DELAY, MAX_SEATS, PORT, SPEEDS, sizesOf } from '../src/protocol.js';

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

/** What strangers may take. Several people behind one address, as in a family or a school, are normal. */
export const OPEN = {
  people: 600,
  sameAddress: 16, // connections at a time
  sameHost: 6, // games opened from one address at a time
  guesses: 20, // wrong codes from one address, in GUESS_MS
  idle: 120_000, // for somebody who is in no game
  messages: 60, // a second, for long; a match needs ten to fifteen, and twice that to catch up
  bytes: 400_000, // a second, for long
  map: 500_000, // letters; the largest of ours has 45,000
  waiting: 6_000_000, // bytes on their way to somebody who doesn't fetch them
  allWaiting: 150_000_000, // and to all of them together
  memory: 400_000_000, // no new games, maps or copies above this
};
const GUESS_MS = 600_000;
const BURST = 10; // seconds' worth that may come at once: a whole map, or everything after a dropout

const text = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '');
const oneOf = (v, list, fallback) => (list.includes(v) ? v : fallback);
const CLEAN = [1000, 1005]; // the codes of connections that were closed on purpose
const PAGE_GONE = 1001;
const SIDES = Object.keys(FACTIONS);
const LEVELS = ['easy', 'normal', 'hard'];

/** All that belongs to one household: whoever has one address of the new kind has a whole street of them. */
export function household(address) {
  const old = /(?:^|:)(\d+\.\d+\.\d+\.\d+)$/.exec(address);
  if (old) return old[1];
  if (!address.includes(':')) return address;
  const [front, back] = address.toLowerCase().split('%')[0].split('::').map((x) => (x ? x.split(':') : []));
  const all = back ? [...front, ...Array(Math.max(0, 8 - front.length - back.length)).fill('0'), ...back] : front;
  return all.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':');
}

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
    const { faction, team } = this.setup.scenario?.players[i] || {};
    return { kind: 'open', client: null, name: '', faction: oneOf(faction, [...SIDES, 'random'], SIDES[i % SIDES.length]), team: Number.isInteger(team) ? team : i, difficulty: 'normal' };
  }

  get clients() {
    return this.seats.map((s) => s.client).filter(Boolean);
  }

  send(msg, except = null) {
    const data = Buffer.from(JSON.stringify(msg));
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
    // Only what the room shows: this goes out to everybody after each change.
    const map = scenario && { name: scenario.name, description: scenario.description, players: scenario.players.map((p) => ({ name: text(p.name, 40), faction: text(p.faction, 20), team: Number.isInteger(p.team) ? p.team : 0, controller: text(p.controller, 20), optional: p.optional === true })) };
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
      if ('faction' in m) s.faction = oneOf(m.faction, [...SIDES, 'random'], s.faction);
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
    const factionOf = (s) => (s.faction === 'random' ? SIDES[randomInt(SIDES.length)] : s.faction);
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
    this.copies = new Map(); // turn -> the host's game as it stood then, of the last turns
    this.pending = new Set(); // back with nothing, while nobody who has the game is there
    this.left = new Map(); // key -> the seat and player number of those who left
    this.back = []; // players who take over from the computer again at the next turn
    this.playerOf = new Map(); // client -> player number
    players.forEach((p, i) => {
      if (p.seat !== undefined) this.playerOf.set(this.seats[p.seat].client, i);
      delete p.seat;
    });
    const game = { seed: randomInt(2 ** 31), map: land, season, heroes, mapSize: size, scenario, players, ...(scenario ? { difficulty: level } : {}) };
    for (const [c, you] of this.playerOf) {
      c.key = randomBytes(12).toString('hex');
      c.from = DELAY; // the first turn that waits for their orders
      c.ready = true;
      c.send({ t: 'start', game: { ...game, localPlayer: you }, speed, host: c === this.host, code: this.code, key: c.key });
    }
  }

  // ---- the game --------------------------------------------------------------

  collect(client, m) {
    const p = this.playerOf?.get(client);
    if (p === undefined || !Number.isInteger(m.n) || m.n < this.turn || m.n < client.from || m.n > this.turn + DELAY || !Array.isArray(m.c)) return;
    const key = `${m.n}.${p}`;
    if (this.orders.has(key)) return;
    this.orders.set(key, m.c.slice(0, MAX_ORDERS));
    client.ready = true; // nobody plays on without the game
    if (m.sum) this.compare(m.sum[0], m.sum[1]);
    this.flush();
  }

  /** The [client, player number] of everyone whose orders the next turn needs. */
  get active() {
    return [...this.playerOf].filter(([c]) => c.from <= this.turn);
  }

  // Sends out every turn that has everyone's orders.
  flush() {
    while (this.playing && this.active.length) {
      const players = this.active.map(([, p]) => p).sort((a, b) => a - b);
      if (players.some((p) => !this.orders.has(`${this.turn}.${p}`))) return;
      const c = [];
      for (const p of players) {
        for (const o of this.orders.get(`${this.turn}.${p}`)) c.push([p, o]);
      }
      // Those of somebody who has just come back anew don't count.
      for (const p of this.playerOf.values()) this.orders.delete(`${this.turn}.${p}`);
      const msg = { t: 'turn', n: this.turn, c, ...(this.dropped.length ? { drop: this.dropped } : {}), ...(this.back.length ? { back: this.back } : {}), ...(this.syncNext ? { sync: true } : {}) };
      this.send(msg);
      this.sent.push(msg);
      if (this.sent.length > KEPT_TURNS) this.sent.shift();
      this.dropped = [];
      this.back = [];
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
    for (const c of [...this.playerOf.keys()]) if (c.away && now > c.away) this.leave(c);
    if (!this.playing || now - this.turnStart < NUDGE_MS || now - this.nudged < NUDGE_MS) return;
    const late = this.active.filter(([, p]) => !this.orders.has(`${this.turn}.${p}`)).map(([c]) => c);
    if (!late.length) return;
    // Said again and again: whoever hears nothing at all knows that their own connection is dead.
    this.nudged = now;
    const left = late.filter((c) => c.away).map((c) => Math.ceil((c.away - now) / 1000));
    this.send({ t: 'waiting', names: late.map((c) => c.name), ...(left.length ? { left: Math.max(...left) } : {}) });
  }

  /** The host's game, for everybody else. Only of a turn at which it was asked for: these are long. */
  copy(state) {
    const turn = this.sent.find((m) => m.n === state.n);
    if (!turn?.sync && !turn?.back) return;
    this.copies.set(state.n, state);
    for (const n of this.copies.keys()) if (n < this.turn - KEPT_TURNS) this.copies.delete(n);
    for (const c of this.clients) if (c !== this.host && (turn.sync || c.copyAt === state.n)) c.send(state);
  }

  /** The connection broke, but perhaps only for a moment. */
  lose(client, ms) {
    if (this.playing && this.playerOf.has(client)) client.away = Date.now() + ms;
    else this.leave(client);
  }

  /** Here again, on another connection. `have` is the last turn that arrived. */
  welcome(client, have) {
    client.away = 0;
    client.send({ t: 'back' });
    client.send({ t: 'host', is: client === this.host });
    for (const m of this.sent) if (m.n > have) client.send(m);
    for (const m of this.copies.values()) if (m.n >= have - KEPT_TURNS) client.send(m);
    // Now there is somebody again who can hand out a copy.
    const { pending } = this;
    this.pending = new Set();
    for (const c of pending) if (!c.away && c.ws.readyState === 1) this.restore(c);
  }

  /** Here again with nothing but the key: the host's game is copied at the next turn. */
  restore(client) {
    // The copy has to come from somebody who has the game and is there.
    const giver = [this.host, ...this.clients].find((c) => c !== client && !c.away && c.ready);
    client.ready = false;
    client.away = 0;
    if (!giver) {
      if (!this.clients.some((c) => c !== client && c.ready)) return client.send({ t: 'gone' });
      // They are only away for a moment, or give up their place soon.
      client.copyAt = client.from = Infinity;
      this.pending.add(client);
      return;
    }
    if (!this.playerOf.has(client)) {
      const { seat, i, p } = this.left.get(client.key);
      this.left.delete(client.key);
      this.seats[i] = seat;
      seat.client = client;
      client.room = this;
      this.playerOf.set(client, p);
    }
    const change = giver !== this.host;
    if (change) {
      this.host.send({ t: 'host', is: false });
      this.host = giver;
      giver.send({ t: 'host', is: true });
    }
    const p = this.playerOf.get(client);
    for (const key of this.orders.keys()) if (key.endsWith(`.${p}`)) this.orders.delete(key); // from before
    if (!this.back.includes(p)) this.back.push(p);
    client.copyAt = this.turn;
    client.from = this.turn + DELAY;
    client.send({ t: 'back' });
    client.send({ t: 'start', at: this.turn, game: { localPlayer: p }, speed: this.setup.speed, host: false, code: this.code, key: client.key });
    this.flush();
    if (change) this.owed(client);
  }

  /** The host is another one. Whoever still waits for a copy from the last one gets it from the new one, at a later turn. */
  owed(except = null) {
    for (const c of this.clients) {
      if (c === except || c.ready || c.copyAt >= this.turn || this.copies.has(c.copyAt)) continue;
      if (c.away) c.copyAt = Infinity; // when they are back
      else this.restore(c);
    }
  }

  forget(client) {
    client.room = null;
    if (this.host === client) this.host = null;
  }

  /** Who is host after somebody left: best one who is there, and never one without the game. */
  get heir() {
    const fit = this.playing ? this.clients.filter((c) => c.ready) : this.clients;
    return fit.find((c) => !c.away) || fit[0] || null;
  }

  leave(client) {
    const i = this.seats.findIndex((s) => s.client === client);
    const seat = this.seats[i];
    if (i >= 0) this.seats[i] = this.emptySeat(i);
    const wasHost = this.host === client;
    this.forget(client);
    if (wasHost) this.host = this.heir;
    if (this.playing && !this.clients.some((c) => c.ready)) this.host = null; // nobody left has the game
    if (!this.host) {
      this.relay.rooms.delete(this.code);
      this.playing = false;
      for (const c of new Set([...this.clients, ...(this.pending || [])])) {
        c.room = null;
        c.send({ t: 'gone' });
      }
      return;
    }
    if (!this.playing) return this.lobby();
    const p = this.playerOf.get(client);
    this.playerOf.delete(client);
    if (wasHost) this.host.send({ t: 'host', is: true });
    if (p !== undefined) {
      this.left.set(client.key, { seat, i, p });
      this.dropped.push(p);
      this.back = this.back.filter((x) => x !== p);
      if (wasHost) this.owed();
      this.flush();
    }
  }
}

class Client {
  constructor(relay, ws, address = '') {
    this.relay = relay;
    this.address = address;
    this.name = 'Player';
    this.room = null;
    this.key = null; // to come back with
    this.away = 0; // while the connection is broken: when the others stop waiting
    this.from = 0;
    this.copyAt = 0; // the turn whose copy of the game they need
    this.ready = false; // has the game
    this.use(ws);
    // Whoever comes back takes their old place, so ask the connection whose it is.
    ws.on('message', (data) => {
      const { client } = ws;
      if (!client || !relay.bearable(ws, data.length)) return;
      // One player's nonsense must not end everyone else's games.
      try {
        client.receive(data);
      } catch (err) {
        relay.log(`dropped a player: ${err.message}`);
        client.room?.leave(client);
        ws.terminate();
      }
    });
    ws.on('pong', () => ws.client && (ws.client.alive = true));
    ws.on('close', (code) => {
      const { client } = ws;
      if (!client?.room) return;
      // Closed in good order means goodbye.
      if (CLEAN.includes(code)) client.room.leave(client);
      else client.room.lose(client, code === PAGE_GONE ? relay.closed : relay.away);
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
    if (!room?.playing || typeof m.key !== 'string' || m.v !== PROTOCOL || m.rules !== room.rules) return this.send({ t: 'gone' });
    const old = [...room.playerOf.keys()].find((c) => c.key === m.key);
    if (!old) {
      if (!room.left.has(m.key)) return this.send({ t: 'gone' });
      this.key = m.key;
      this.name = room.left.get(m.key).seat.name;
      return room.restore(this);
    }
    const { ws } = this;
    const before = old.ws;
    old.use(ws);
    // If a page is still there, somebody opened the game a second time: the first one ends.
    before.client = null;
    if (before.readyState === 1) before.send('{"t":"gone"}');
    before.close();
    if (Number.isInteger(m.have) && old.copyAt <= m.have) room.welcome(old, m.have);
    else room.restore(old);
  }

  /** @param data a Buffer, so that its length is what it takes */
  raw(data) {
    const { ws } = this;
    if (ws.readyState !== 1) return;
    if (this.relay.limits && !this.relay.carries(ws, data.length)) ws.terminate();
    else ws.send(data, { binary: false });
  }

  send(msg) {
    this.raw(Buffer.from(JSON.stringify(msg)));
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
    if (this.relay.limits && data.length > SMALL) {
      if (m.t === 'setup' && data.length > this.relay.limits.map) return this.fail('That map is too large for this server.');
      if (this.relay.full) return this.fail('The server is full. Try again later.');
    }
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
  /**
   * @param server an http.Server; games connect to `path` on it
   * @param options `limits` (see OPEN) for a server that strangers can reach
   */
  constructor(server, { path = '/play', log = console.log, away = AWAY_MS, closed = CLOSED_MS, limits = null } = {}) {
    this.away = away;
    this.closed = closed;
    this.rooms = new Map();
    this.log = log;
    this.limits = limits;
    this.guesses = new Map(); // address -> wrong codes
    this.forgiven = Date.now();
    // Whoever is one too many is refused before there is a connection.
    const verifyClient = ({ req }, answer) => (this.welcomes(this.addressOf(req)) ? answer(true) : answer(false, 429));
    this.wss = new WebSocketServer({ server, path, maxPayload: BIG, ...(limits ? { verifyClient } : {}) });
    this.wss.on('connection', (ws, req) => {
      ws.address = this.addressOf(req);
      ws.since = Date.now();
      return new Client(this, ws, ws.address);
    });
    this.timer = setInterval(() => this.beat(), 500);
    this.timer.unref?.();
    this.lastPing = 0;
  }

  /** Who is there. The web server in front says it; only that one may. */
  addressOf(req) {
    const near = req?.socket?.remoteAddress || '';
    const said = this.limits && /^(::ffff:)?127\.|^::1$/.test(near) ? String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() : '';
    return household(said || near);
  }

  welcomes(address) {
    const { people, sameAddress } = this.limits;
    return this.wss.clients.size < people && [...this.wss.clients].filter((x) => x.address === address).length < sameAddress;
  }

  /** Whether so much more may wait for somebody to fetch it. If all of it becomes too much, those with the most waiting go. */
  carries(ws, size) {
    const { waiting, allWaiting } = this.limits;
    if (ws.bufferedAmount + size > waiting) return false;
    if (ws.bufferedAmount + size < SMALL) return true; // as nearly always
    // Those that are only just closing hold theirs as well.
    const holding = [...this.wss.clients].filter((x) => !x.sentAway).sort((a, b) => b.bufferedAmount - a.bufferedAmount);
    let all = holding.reduce((n, x) => n + x.bufferedAmount, size);
    for (const x of holding) {
      if (all <= allWaiting) break;
      all -= x.bufferedAmount;
      if (x === ws) return false;
      this.log('sent somebody away who fetched too little');
      x.sentAway = true;
      x.terminate();
    }
    return true;
  }

  get full() {
    if (!this.limits) return false;
    const { heapUsed, external } = process.memoryUsage();
    return heapUsed + external > this.limits.memory;
  }

  /** Whether somebody sends no more than a game does. If not, that was their last word. */
  bearable(ws, size) {
    if (!this.limits) return true;
    const { messages, bytes } = this.limits;
    const now = Date.now();
    const passed = (now - (ws.heard ?? now)) / 1000;
    ws.heard = now;
    ws.many = Math.max(0, (ws.many || 0) - passed * messages) + 1;
    ws.much = Math.max(0, (ws.much || 0) - passed * bytes) + size;
    if (ws.many <= messages * BURST && ws.much <= bytes * BURST) return true;
    this.log('sent somebody away who sent too much');
    ws.client.room?.leave(ws.client);
    ws.client = null;
    ws.terminate();
    return false;
  }

  beat() {
    const now = Date.now();
    for (const r of this.rooms.values()) r.check(now);
    if (now - this.forgiven > GUESS_MS) {
      this.forgiven = now;
      this.guesses.clear();
    }
    if (now - this.lastPing < PING_MS) return;
    this.lastPing = now;
    for (const ws of this.wss.clients) {
      if (this.limits && now - ws.since > this.limits.idle) {
        if (ws.client?.room) ws.since = now;
        else ws.close(1000);
      }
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
    const { limits } = this;
    if (this.rooms.size >= MAX_ROOMS || this.full) return client.fail('The server is full. Try again later.');
    if (limits && [...this.rooms.values()].filter((r) => r.opener === client.address).length >= limits.sameHost) return client.fail('Too many games are open from your address. Close one first.');
    let code;
    do code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
    while (this.rooms.has(code));
    const room = new Room(this, code, m.rules);
    room.opener = client.address;
    this.rooms.set(code, room);
    room.join(client);
  }

  enter(client, m) {
    const room = this.rooms.get(text(m.code, 8).toUpperCase());
    if (this.limits) {
      // Otherwise somebody could try all codes until one fits.
      const wrong = this.guesses.get(client.address) || 0;
      if (wrong >= this.limits.guesses) return client.fail('Too many wrong codes. Try again in ten minutes.');
      if (!room) this.guesses.set(client.address, wrong + 1);
    }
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
  const { PORT: port = PORT, HOST: host, OPEN: open } = process.env;
  const server = createServer((req, res) => {
    // For whoever looks after it: whether a restart would disturb anybody.
    const now = { rooms: relay.rooms.size, playing: [...relay.rooms.values()].filter((r) => r.playing).length, people: relay.wss.clients.size, protocol: PROTOCOL };
    if (req.url === '/now') res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(now));
    else res.writeHead(200, { 'Content-Type': 'text/plain' }).end('Kingdoms of Plastic relay server\n');
  });
  const relay = new Relay(server, { limits: open === '1' ? OPEN : null });
  server.listen(Number(port), host, () => console.log(`Relay server on ws://${host || 'localhost'}:${port}/play${relay.limits ? ', open to strangers' : ''}`));
}
