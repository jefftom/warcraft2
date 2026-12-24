// The player's side of a network game: the connection to the relay server and
// the lockstep clock that runs the simulation turn by turn (see protocol.js).

import { STEP } from './config.js';
import { Game } from './game.js';
import { checkScenario } from './scenario.js';
import { checksum, loadGame, saveGame } from './save.js';
import { PROTOCOL, TURN_TICKS, DELAY, SUM_EVERY } from './protocol.js';
import { RULES } from './rules.js';

const SILENT_MS = 6000; // without a word from the server, while it should say who we wait for
const PATIENT_MS = 5000; // for one try to connect
const GIVE_UP_MS = 120_000;
const BROKEN = 4000; // closed, but not to say goodbye

/**
 * A connection to the relay server. Messages arrive at the function set with on().
 * Once a game has begun, a connection that breaks is made again: `resume()` gives the
 * messages to begin with. `trying` is true in the meantime.
 */
export class Link {
  static connect(url, WebSocketClass = globalThis.WebSocket) {
    return new Promise((resolve, reject) => {
      let ws;
      try {
        ws = new WebSocketClass(url);
      } catch {
        reject(new Error('That is not a valid server address.'));
        return;
      }
      const link = new Link(ws, () => new WebSocketClass(url));
      link.url = url;
      ws.onopen = () => resolve(link);
      ws.onerror = () => reject(new Error('Could not reach the server.'));
    });
  }

  constructor(ws, again) {
    this.again = again;
    this.resume = null;
    this.pause = 1000; // between two tries
    this.since = 0; // when the connection broke
    this.handlers = {};
    this.closed = false;
    this.gone = false; // the server says that there is nothing to come back to
    this.attach(ws);
  }

  get trying() {
    return this.since > 0;
  }

  attach(ws) {
    this.ws = ws;
    this.heard = Date.now();
    ws.onmessage = (e) => {
      if (ws !== this.ws) return;
      this.heard = Date.now();
      const m = JSON.parse(e.data);
      if (m.t === 'back') this.since = 0;
      else if (m.t === 'gone') {
        this.gone = true;
        this.end();
      }
      else this.handlers[m.t]?.(m);
    };
    ws.onerror = () => {};
    ws.onclose = () => ws === this.ws && this.broken();
  }

  broken() {
    if (this.closed) return;
    const first = !this.trying;
    this.since ||= Date.now();
    if (!this.resume || Date.now() - this.since > GIVE_UP_MS) this.end();
    // The first try comes at once: in a hidden tab, timers may take a minute.
    else if (first) this.retry();
    else setTimeout(() => this.retry(), this.pause);
  }

  retry() {
    if (this.closed) return;
    const ws = this.again();
    this.attach(ws);
    const timer = setTimeout(() => ws.close(BROKEN), PATIENT_MS);
    ws.onopen = () => {
      clearTimeout(timer);
      for (const m of this.resume()) this.send(m);
    };
  }

  /** Called while the game waits: a dead connection may not know that it is dead. */
  listen() {
    if (this.closed || !this.resume || (this.trying && this.ws.readyState !== 1) || Date.now() - this.heard < SILENT_MS) return;
    const { ws } = this;
    this.ws = { readyState: 3, close() {} };
    ws.close(BROKEN);
    this.broken();
  }

  /** There is no way back. */
  end() {
    if (this.closed) return;
    this.since = 0;
    this.close();
    this.handlers.closed?.();
  }

  on(handlers) {
    Object.assign(this.handlers, handlers);
  }

  send(msg) {
    if (this.ws.readyState === 1) this.ws.send(JSON.stringify(msg));
  }

  host(name) {
    this.send({ t: 'host', v: PROTOCOL, rules: RULES, name });
  }

  /** What to say to get one's place in a running game again. */
  static back(seat) {
    return { t: 'back', v: PROTOCOL, rules: RULES, code: seat.code, key: seat.key };
  }

  join(name, code) {
    this.send({ t: 'join', v: PROTOCOL, rules: RULES, name, code });
  }

  close() {
    this.closed = true;
    this.ws.close();
  }
}

/** Runs one network game from the server's 'start' message. */
export class NetGame {
  constructor(link, start) {
    this.link = link;
    this.speed = start.speed;
    this.key = start.key;
    this.game = null;
    this.me = start.game.localPlayer;
    this.waitingFor = [];
    this.left = 0; // seconds until the computer takes over for them
    this.onReplaced = () => {}; // the game object was swapped for the host's copy
    this.onDropped = () => {};
    this.onBack = () => {};
    this.onTurn = () => {};
    this.begin(start);
    if (!this.copyAt) {
      const opts = { ...start.game };
      // The map may come from a stranger's computer.
      if (opts.scenario) opts.scenario = checkScenario(opts.scenario).scenario;
      this.game = new Game(opts);
    }
    link.resume = () => [{ ...Link.back(start), have: this.latest }, ...this.said];
    link.on({
      turn: (m) => {
        this.turns.set(m.n, m);
        this.latest = m.n;
        this.waitingFor = [];
        this.onTurn();
      },
      state: (m) => {
        if (!this.copyAt && m.n < this.game.tick / TURN_TICKS) return; // an old one, sent again
        this.states.set(m.n, m.data);
        if (m.n === this.copyAt) this.take(m.n);
        this.onTurn();
      },
      start: (m) => this.begin(m), // back after the computer had taken over
      host: (m) => {
        this.isHost = m.is;
        this.onTurn();
      },
      waiting: (m) => {
        this.waitingFor = m.names;
        this.left = m.left || 0;
      },
    });
  }

  /** At the start, or with `at`, the turn before which the host's game is copied. */
  begin({ at = 0, host }) {
    this.isHost = host;
    this.copyAt = at; // until the copy is here
    this.queue = [];
    this.turns = new Map();
    this.states = new Map();
    this.said = []; // the latest messages, for a connection that breaks
    this.latest = (at || DELAY) - 1;
    this.sentFor = at + DELAY - 1;
    if (at) this.watch();
  }

  // Nobody else looks after the connection of a page that waits for its copy.
  watch() {
    clearTimeout(this.watching);
    this.watching = setTimeout(() => {
      if (!this.copyAt || this.link.closed) return;
      this.link.listen();
      this.watch();
    }, 2000);
  }

  /** The host's copy takes the place of the game here. */
  take(n) {
    const data = this.states.get(n);
    this.states.clear();
    const back = this.copyAt > 0;
    this.copyAt = 0;
    this.game = loadGame({ ...data, localPlayer: this.me });
    this.onReplaced(this.game, back);
  }

  order(cmd) {
    this.queue.push(cmd);
  }

  say(msg) {
    this.said.push(msg);
    if (this.said.length > 2 * DELAY + 2) this.said.shift();
    this.link.send(msg);
  }

  /** How many turns have arrived that this computer hasn't played yet. */
  get behind() {
    return this.latest - Math.floor(this.game.tick / TURN_TICKS);
  }

  /** Runs one tick. Returns false if it has to wait for the other players. */
  step() {
    if (this.copyAt) return false;
    if (this.game.tick % TURN_TICKS === 0) {
      const n = this.game.tick / TURN_TICKS;
      if (!this.beginTurn(n)) {
        this.link.listen();
        return false;
      }
    }
    this.game.update(STEP);
    return true;
  }

  beginTurn(n) {
    const turn = this.turns.get(n);
    if (n >= DELAY) {
      if (!turn) return false;
      if ((turn.sync || turn.back) && !this.sync(n, turn)) return false;
      for (const p of turn.drop || []) this.drop(p);
      for (const p of turn.back || []) if (this.game.comeBack(p) || (p !== this.me && !this.game.players[p].defeated)) this.onBack(p);
      this.turns.delete(n);
      for (const [owner, cmd] of turn.c) {
        // An order that trips up the game does so on every computer alike, so
        // skipping it keeps everyone in step.
        try {
          this.game.issue(owner, cmd);
        } catch (err) {
          console.error('skipped an order', err);
        }
      }
    }
    if (n + DELAY > this.sentFor) {
      const msg = { t: 'turn', n: n + DELAY, c: this.queue };
      if (n % SUM_EVERY === 0) msg.sum = [n, checksum(this.game)];
      this.say(msg);
      this.queue = [];
      this.sentFor = n + DELAY;
    }
    return true;
  }

  // The host hands out a copy of the game, for somebody who is back or, if the games
  // drifted apart, for everyone.
  sync(n, { sync, back }) {
    if (this.isHost) this.say({ t: 'state', n, data: saveGame(this.game) });
    else if (sync && !back?.includes(this.me)) {
      if (!this.states.has(n)) return false;
      this.take(n);
    }
    return true;
  }

  // Somebody left.
  drop(p) {
    if (this.game.leave(p)) this.onDropped(p);
  }

  /** The connection is gone: the game goes on here, without the others. */
  goLocal() {
    for (const p of this.game.players) if (p.id !== this.me && p.controller === 'human') this.drop(p.id);
  }

  leave() {
    this.link.send({ t: 'leave' });
    this.link.close();
  }
}
