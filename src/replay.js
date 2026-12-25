// Replays. The simulation does the same thing every time it is given the same
// orders, so a replay is no more than the game as it began and a list of who
// ordered what, and when. Watching one plays the game again.

import { BACK, LEFT } from './commands.js';
import { STEP } from './config.js';
import { checksum, loadGame, saveGame } from './save.js';
import { PROTOCOL } from './protocol.js';
import { RULES } from './rules.js';

export const REPLAY_FORMAT = 'kingdoms-of-plastic-replay';
const SUM_EVERY = 30 / STEP; // ticks between checksums, to notice a replay that goes astray
const MARK_EVERY = 30 / STEP; // ticks between the snapshots used to jump back
const MAX_TICKS = 12 * 3600 * 60; // twelve hours

/** Writes down a game from the moment it is made. */
export class Recorder {
  constructor(game) {
    this.start = JSON.stringify(saveGame(game));
    this.log = [];
    this.sums = [];
    game.recorder = this;
  }

  /** Called by the game for every order, before it is carried out, and with LEFT and BACK. */
  add(game, owner, cmd) {
    this.log.push([game.tick, owner, cmd]);
  }

  /** Called by the game at the end of every tick. */
  ticked(game) {
    if (game.tick % SUM_EVERY === 0) this.sums.push(game.tick, checksum(game));
  }

  /** The replay so far, ready for JSON.stringify. `about` holds { label, mission, map, when }. */
  finish(game, about = {}) {
    return {
      format: REPLAY_FORMAT,
      protocol: PROTOCOL,
      rules: RULES,
      ...about,
      ticks: game.tick,
      winner: game.winner,
      sums: this.sums,
      log: this.log,
      start: JSON.parse(this.start),
    };
  }
}

const count = (x, max) => Number.isInteger(x) && x >= 0 && x <= max;

/** Throws with a message for the player if this is no replay that can be watched here. */
export function checkReplay(raw) {
  if (!raw || typeof raw !== 'object' || raw.format !== REPLAY_FORMAT) throw new Error('This is not a Kingdoms of Plastic replay.');
  if (raw.protocol !== PROTOCOL || raw.rules !== RULES) throw new Error('This replay comes from another version of the game.');
  const { ticks, log, sums, start } = raw;
  const sound =
    count(ticks, MAX_TICKS) &&
    start &&
    count(start.tick, ticks) &&
    Array.isArray(log) &&
    log.every((e, i) => Array.isArray(e) && count(e[0], ticks) && (!i || e[0] >= log[i - 1][0]) && count(e[1], start.players.length - 1) && (e[2] === LEFT || e[2] === BACK || (e[2] && typeof e[2] === 'object'))) &&
    Array.isArray(sums);
  if (!sound) throw new Error('This replay is damaged.');
  return raw;
}

/** Plays a recorded game again. `game` is the game as it stands; a jump back replaces it. */
export class Replay {
  constructor(data) {
    const { ticks, log, sums, start, label, mission, map } = checkReplay(data);
    this.ticks = ticks;
    this.log = log;
    this.sums = new Map();
    for (let i = 0; i < sums.length; i += 2) this.sums.set(sums[i], sums[i + 1]);
    this.label = typeof label === 'string' ? label.slice(0, 120) : '';
    this.mission = typeof mission === 'string' ? mission : undefined;
    this.map = typeof map === 'string' ? map : undefined;
    this.first = start.tick;
    this.next = 0; // the first order that has not been given yet
    this.drifted = false;
    this.marks = [{ tick: start.tick, next: 0, data: JSON.stringify(start) }];
    this.load(this.marks[0]);
  }

  load(mark) {
    this.game = loadGame(JSON.parse(mark.data));
    this.game.allFogs = true; // so that one can watch over anybody's shoulder
    for (const p of this.game.players) if (p.controller !== 'human') this.game.fogs[p.id].update(this.game, p.id);
    this.next = mark.next;
    if (this.done) this.give();
  }

  get done() {
    return this.game.tick >= this.ticks;
  }

  /** Hands out the orders of this tick. */
  give() {
    const { game, log } = this;
    for (; this.next < log.length && log[this.next][0] <= game.tick; this.next++) {
      const [, owner, cmd] = log[this.next];
      try {
        if (cmd === LEFT) game.leave(owner);
        else if (cmd === BACK) game.comeBack(owner);
        else game.issue(owner, cmd);
      } catch (err) {
        console.error('skipped an order', err); // as it was when it was given
      }
    }
  }

  /** Runs one tick; false at the end. */
  step() {
    if (this.done) return false;
    const { game } = this;
    this.give();
    game.update(STEP);
    const { tick } = game;
    if (this.sums.has(tick) && this.sums.get(tick) !== checksum(game)) this.drifted = true;
    if ((tick - this.first) % MARK_EVERY === 0 && tick > this.marks.at(-1).tick) this.marks.push({ tick, next: this.next, data: JSON.stringify(saveGame(game)) });
    if (this.done) this.give(); // somebody may have given up at the very end
    return true;
  }

  /** Goes to a moment of the game. Returns true if that took a new `game` object. */
  seek(tick) {
    const to = Math.max(this.first, Math.min(this.ticks, Math.round(tick)));
    const back = to < this.game.tick;
    // A snapshot also saves time on the way forward, where there is one.
    const mark = this.marks.findLast((m) => m.tick <= to);
    const jump = back || mark.tick > this.game.tick;
    if (jump) this.load(mark);
    while (this.game.tick < to) {
      this.step();
      this.game.events.length = 0;
    }
    return jump;
  }

  /** A game to play on with from here; whoever else took part is played by the computer. */
  takeOver(me) {
    const game = loadGame(saveGame(this.game));
    game.localPlayer = me;
    for (const p of game.players) if (p.id !== me && p.controller === 'human') game.leave(p.id);
    if (game.players[me].controller !== 'human') {
      game.ai = game.ai.filter((a) => a.owner !== me);
      game.players[me].controller = 'human';
      game.players[me].gatherBonus = 1;
    }
    game.updateFog();
    return game;
  }
}

/**
 * A battle that only the computer plays, to be watched like a replay: one can go
 * back, look over shoulders and take over. Only nobody knows yet how it ends.
 */
export class Live extends Replay {
  constructor(game, label) {
    super({ format: REPLAY_FORMAT, protocol: PROTOCOL, rules: RULES, ticks: game.tick, sums: [], log: [], start: saveGame(game), label });
    this.live = true;
  }

  get done() {
    return this.game.winner !== null;
  }

  step() {
    const more = super.step();
    this.ticks = Math.max(this.ticks, this.game.tick);
    return more;
  }
}
