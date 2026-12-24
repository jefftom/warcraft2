// The player's side of a network game: the connection to the relay server and
// the lockstep clock that runs the simulation turn by turn (see protocol.js).

import { STEP, UNITS, BUILDINGS, RESEARCH, FACTIONS, PROJECTILES } from './config.js';
import { Game } from './game.js';
import { checkScenario } from './scenario.js';
import { checksum, loadGame, saveGame } from './save.js';
import { PROTOCOL, TURN_TICKS, DELAY, SUM_EVERY } from './protocol.js';

// Two computers can only play together if they share the same rules.
const RULES = (() => {
  let h = 5381;
  for (const c of JSON.stringify([UNITS, BUILDINGS, RESEARCH, FACTIONS, PROJECTILES])) h = (Math.imul(h, 33) ^ c.charCodeAt(0)) >>> 0;
  return h;
})();

/** A connection to the relay server. Messages arrive at the function set with on(). */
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
      const link = new Link(ws);
      ws.onopen = () => resolve(link);
      ws.onerror = () => reject(new Error('Could not reach the server.'));
    });
  }

  constructor(ws) {
    this.ws = ws;
    this.handlers = {};
    this.closed = false;
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      this.handlers[m.t]?.(m);
    };
    ws.onclose = () => {
      if (this.closed) return;
      this.closed = true;
      this.handlers.closed?.();
    };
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
    this.isHost = start.host;
    const opts = { ...start.game };
    // The map may come from a stranger's computer.
    if (opts.scenario) opts.scenario = checkScenario(opts.scenario).scenario;
    this.game = new Game(opts);
    this.me = opts.localPlayer;
    this.queue = [];
    this.turns = new Map();
    this.states = new Map();
    this.latest = DELAY - 1;
    this.sentFor = DELAY - 1;
    this.waitingFor = [];
    this.onReplaced = () => {}; // the game object was swapped for the host's copy
    this.onDropped = () => {};
    this.onTurn = () => {};
    link.on({
      turn: (m) => {
        this.turns.set(m.n, m);
        this.latest = m.n;
        this.waitingFor = [];
        this.onTurn();
      },
      state: (m) => this.states.set(m.n, m.data),
      host: () => (this.isHost = true),
      waiting: (m) => (this.waitingFor = m.names),
    });
  }

  order(cmd) {
    this.queue.push(cmd);
  }

  /** How many turns have arrived that this computer hasn't played yet. */
  get behind() {
    return this.latest - Math.floor(this.game.tick / TURN_TICKS);
  }

  /** Runs one tick. Returns false if it has to wait for the other players. */
  step() {
    if (this.game.tick % TURN_TICKS === 0) {
      const n = this.game.tick / TURN_TICKS;
      if (!this.beginTurn(n)) return false;
    }
    this.game.update(STEP);
    return true;
  }

  beginTurn(n) {
    const turn = this.turns.get(n);
    if (n >= DELAY) {
      if (!turn) return false;
      if (turn.sync && !this.sync(n)) return false;
      for (const p of turn.drop || []) this.drop(p);
      for (const [owner, cmd] of turn.c) this.game.issue(owner, cmd);
      this.turns.delete(n);
    }
    if (n + DELAY > this.sentFor) {
      const msg = { t: 'turn', n: n + DELAY, c: this.queue };
      if (n % SUM_EVERY === 0) msg.sum = [n, checksum(this.game)];
      this.link.send(msg);
      this.queue = [];
      this.sentFor = n + DELAY;
    }
    return true;
  }

  // The games drifted apart: everyone takes over the host's.
  sync(n) {
    if (this.isHost) {
      this.link.send({ t: 'state', n, data: saveGame(this.game) });
      return true;
    }
    const data = this.states.get(n);
    if (!data) return false;
    this.states.clear();
    this.game = loadGame({ ...data, localPlayer: this.me });
    this.onReplaced(this.game);
    return true;
  }

  // Somebody left: the computer plays on for them, except on scripted maps,
  // where their side is simply out.
  drop(p) {
    const { game } = this;
    if (game.players[p].defeated) return;
    if (game.elimination) game.addAI(p, 'normal');
    else game.defeat(p);
    this.onDropped(p);
  }

  /** The connection is gone: the game goes on here, without the others. */
  goLocal() {
    for (const p of this.game.players) if (p.id !== this.me && p.controller === 'human') this.drop(p.id);
  }

  leave() {
    this.link.close();
  }
}
