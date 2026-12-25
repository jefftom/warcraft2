// Map scripts: "when these things are true, do these things". A trigger is
//   { name, each, repeat, when: [conditions], then: [actions] }
// With `each` it runs separately for every person playing, and the owner 'me'
// and a '{p}' in region and counter names stand for that player (1 to 4).
// Texts can show counters: "Lives: {lives}", or "{lives-#}" for "lives-{p}".
// Without `repeat` it fires once. The tables below list every condition and
// action with its fields; the map editor builds its forms from them.

import { TILE, defsOf } from './config.js';

const CHECK_EVERY = 6; // ticks
const MAX_UNITS = 400;

// Field kinds: owner (0-3 or 'me'), to (owner or 'all'), region, unit (a unit
// type or 'any'), type (unit or building type, or 'any'), number, whole (a number
// without a fraction, as the Godot version counts gold in those), text, name
// (a counter's name), op, flag, res (gold, wood or oil), who (a speaker), clip
// (the name of a recording, or nothing).
export const OPS = { '>=': (a, b) => a >= b, '<=': (a, b) => a <= b, '=': (a, b) => a === b };

export const CONDITIONS = {
  time: { label: 'Time played reaches', fields: { seconds: 'number' }, test: (t, c) => t.game.time >= c.seconds },
  every: { label: 'Every so many seconds', fields: { seconds: 'number' }, test: (t, c, me, run) => t.game.time >= (run.next ?? c.seconds) },
  unitsIn: {
    label: 'Units are in a region',
    fields: { owner: 'owner', unit: 'unit', region: 'region', op: 'op', count: 'number' },
    test: (t, c, me) => OPS[c.op](t.unitsIn(c.owner, c.unit, c.region, me).length, c.count),
  },
  owns: {
    label: 'Player owns',
    fields: { owner: 'owner', what: 'type', op: 'op', count: 'number' },
    test: (t, c, me) => OPS[c.op](t.owned(c.owner, c.what, me), c.count),
  },
  resource: {
    label: 'Player has gold, lumber or oil',
    fields: { owner: 'owner', what: 'res', op: 'op', count: 'number' },
    test: (t, c, me) => OPS[c.op](t.game.players[t.who(c.owner, me)]?.[c.what] ?? 0, c.count),
  },
  hurt: {
    label: 'Unit is down to so much health (%)',
    fields: { owner: 'owner', unit: 'unit', percent: 'number' },
    test: (t, c, me) => t.game.units.some((u) => !u.dead && u.owner === t.who(c.owner, me) && (c.unit === 'any' || u.type === c.unit) && u.hp <= (u.maxHp * c.percent) / 100),
  },
  kills: {
    label: 'Player has slain',
    fields: { owner: 'owner', op: 'op', count: 'number' },
    test: (t, c, me) => OPS[c.op](t.game.players[t.who(c.owner, me)]?.stats.kills ?? 0, c.count),
  },
  counter: {
    label: 'Counter is',
    fields: { name: 'name', op: 'op', count: 'number' },
    test: (t, c, me) => OPS[c.op](t.counters[t.name(c.name, me)] || 0, c.count),
  },
  countdown: { label: 'Countdown has run out', fields: {}, test: (t) => t.countdown !== null && t.game.time >= t.countdown.at },
};

// Who can speak in a map's conversations; portraits.js draws them.
export const SPEAKERS = {
  thorne: 'Marshal Edmund Thorne',
  wren: 'Captain Wren Halloway',
  gorra: 'Warlord Gorra Splitoak',
  mog: 'Old Mog',
  regent: 'Lord Regent Cassius Grey',
  peasant: 'Villager',
  footman: 'Sergeant',
  peon: 'Peon',
  grunt: 'Grunt',
  ilsabet: 'Queen Ilsabet Larkspur',
  nettle: 'Nettle Quickwood',
  forager: 'Forager',
  briar: 'Briar Guard',
  narrator: '',
};

/** Which speaker a map or a saved game means. The marshal used to go by another name there. */
export function speaker(who) {
  if (who === 'edda') return 'thorne';
  return Object.hasOwn(SPEAKERS, who) ? who : 'narrator';
}

export const ACTIONS = {
  talk: {
    label: 'Someone speaks',
    fields: { to: 'to', who: 'who', text: 'text', clip: 'clip' },
    run: (t, a, me) => t.each(a.to, me, (p) => p.controller === 'human' && t.game.emit({ type: 'talk', owner: p.id, who: speaker(a.who), text: t.fill(a.text, p.id), clip: a.clip })),
  },
  say: { label: 'Show a message', fields: { to: 'to', text: 'text' }, run: (t, a, me) => t.each(a.to, me, (p) => t.game.message(p.id, t.fill(a.text, p.id))) },
  objective: {
    label: 'Set the objective',
    fields: { to: 'to', text: 'text' },
    run: (t, a, me) =>
      t.each(a.to, me, (p) => {
        t.objectives[p.id] = String(a.text);
      }),
  },
  look: {
    label: 'Look at a region',
    fields: { to: 'to', region: 'region' },
    run: (t, a, me) =>
      t.each(a.to, me, (p) => {
        const c = t.center(a.region, me);
        if (c && p.controller === 'human') t.game.emit({ type: 'look', owner: p.id, x: (c.x + 0.5) * TILE, y: (c.y + 0.5) * TILE });
      }),
  },
  spawn: {
    label: 'Create units',
    fields: { owner: 'owner', unit: 'unit', count: 'number', region: 'region', peaceful: 'flag' },
    run: (t, a, me) => t.spawn(a, me),
  },
  order: {
    label: 'Send units somewhere',
    fields: { owner: 'owner', unit: 'unit', region: 'region', goto: 'region', attack: 'flag' },
    run(t, a, me) {
      const units = t.unitsIn(a.owner, a.unit, a.region, me);
      const c = t.center(a.goto, me);
      if (units.length && c) t.game.commandMove(units, c.x, c.y, !!a.attack);
    },
  },
  teleport: {
    label: 'Teleport units',
    fields: { owner: 'owner', unit: 'unit', region: 'region', goto: 'region' },
    run(t, a, me) {
      const c = t.center(a.goto, me);
      if (c) for (const u of t.unitsIn(a.owner, a.unit, a.region, me)) t.teleport(u, c);
    },
  },
  kill: {
    label: 'Remove units',
    fields: { owner: 'owner', unit: 'unit', region: 'region' },
    run: (t, a, me) => t.unitsIn(a.owner, a.unit, a.region, me).forEach((u) => t.game.kill(u)),
  },
  heal: {
    label: 'Heal units',
    fields: { owner: 'owner', unit: 'unit', region: 'region' },
    run: (t, a, me) => t.unitsIn(a.owner, a.unit, a.region, me).forEach((u) => (u.hp = u.maxHp)),
  },
  join: {
    label: 'Units change sides',
    fields: { owner: 'owner', unit: 'unit', region: 'region', to: 'owner' },
    run: (t, a, me) => t.unitsIn(a.owner, a.unit, a.region, me).forEach((u) => t.join(u, t.who(a.to, me))),
  },
  ally: {
    label: 'Two sides make peace',
    fields: { owner: 'owner', to: 'owner' },
    run: (t, a, me) => t.ally(t.who(a.owner, me), t.who(a.to, me)),
  },
  wake: {
    label: 'Let the computer play a side',
    fields: { owner: 'owner' },
    run(t, a, me) {
      const p = t.game.players[t.who(a.owner, me)];
      if (p && p.controller === 'idle' && !p.defeated) t.game.addAI(p.id, t.game.difficulty);
    },
  },
  show: {
    label: 'Uncover a region on the map',
    fields: { to: 'to', region: 'region' },
    run(t, a, me) {
      const r = t.region(a.region, me);
      if (r) t.each(a.to, me, (p) => t.game.fogs[p.id].explore(r));
    },
  },
  flood: {
    label: 'The sea takes a region',
    fields: { region: 'region' },
    run(t, a, me) {
      const r = t.region(a.region, me);
      if (r) t.game.flood(r);
    },
  },
  blast: { label: 'Blow up a region', fields: { region: 'region' }, run: (t, a, me) => t.blast(t.region(a.region, me)) },
  give: {
    label: 'Give gold, lumber and oil',
    fields: { to: 'to', gold: 'whole', wood: 'whole', oil: 'whole' },
    run: (t, a, me) =>
      t.each(a.to, me, (p) => {
        p.gold = Math.max(0, p.gold + (a.gold || 0));
        p.wood = Math.max(0, p.wood + (a.wood || 0));
        p.oil = Math.max(0, p.oil + (a.oil || 0));
      }),
  },
  set: {
    label: 'Set a counter',
    fields: { name: 'name', count: 'number' },
    run(t, a, me) {
      t.counters[t.name(a.name, me)] = a.count;
    },
  },
  add: {
    label: 'Add to a counter',
    fields: { name: 'name', count: 'number' },
    run(t, a, me) {
      const n = t.name(a.name, me);
      t.counters[n] = (t.counters[n] || 0) + a.count;
    },
  },
  countdown: {
    label: 'Start a countdown',
    fields: { seconds: 'number', text: 'text' },
    run(t, a) {
      t.countdown = { at: t.game.time + a.seconds, text: String(a.text || '') };
    },
  },
  win: {
    label: 'Player wins',
    fields: { owner: 'owner' },
    run(t, a, me) {
      const p = t.game.players[t.who(a.owner, me)];
      if (p) t.game.endGame(p.team);
    },
  },
  lose: {
    label: 'Player loses',
    fields: { owner: 'owner' },
    run(t, a, me) {
      const p = t.game.players[t.who(a.owner, me)];
      if (p) t.game.defeat(p.id);
    },
  },
};

const inside = (r, x, y) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;

export class Triggers {
  constructor(game, { triggers = [], regions = [], score = null }) {
    this.game = game;
    this.list = triggers;
    this.regions = regions;
    this.counters = {};
    this.objectives = game.players.map(() => '');
    this.countdown = null; // { at: game time, text }
    this.runs = {}; // "<trigger>.<player>" -> { done, next }
    this.score = score; // { counter, label } or null
  }

  save() {
    const { list, regions, counters, objectives, countdown, runs, score } = this;
    return { list, regions, counters, objectives, countdown, runs, score };
  }

  static load(game, data) {
    return Object.assign(new Triggers(game, {}), data);
  }

  /** The names of all recordings that the map's conversations use. */
  recordings() {
    return this.list.flatMap((t) => t.then).filter((a) => a.clip).map((a) => a.clip);
  }

  update() {
    const { game } = this;
    if (game.tick % CHECK_EVERY !== 0 || game.winner !== null) return;
    this.list.forEach((trigger, i) => {
      if (!trigger.each) return this.check(trigger, i, null);
      for (const p of game.players) if (p.controller === 'human' && !p.defeated) this.check(trigger, i, p.id);
    });
  }

  check(trigger, i, me) {
    if (this.game.winner !== null) return;
    const key = `${i}.${me ?? 'all'}`;
    const run = (this.runs[key] = this.runs[key] || {});
    if (run.done) return;
    if (!trigger.when.every((c) => CONDITIONS[c.type].test(this, c, me, run))) return;
    if (!trigger.repeat) run.done = true;
    const every = trigger.when.find((c) => c.type === 'every');
    if (every) run.next = this.game.time + every.seconds;
    for (const a of trigger.then) ACTIONS[a.type].run(this, a, me);
  }

  // ---- helpers for the tables above ----------------------------------------

  who(owner, me) {
    return owner === 'me' ? me : owner;
  }

  each(to, me, fn) {
    const { players } = this.game;
    if (to === 'all') players.forEach(fn);
    else if (players[this.who(to, me)]) fn(players[this.who(to, me)]);
  }

  name(name, me) {
    return String(name).replace('{p}', me === null ? '' : String(me + 1));
  }

  region(name, me) {
    const n = this.name(name, me);
    return this.regions.find((r) => r.name === n) || null;
  }

  center(name, me) {
    const r = this.region(name, me);
    return r && { x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) };
  }

  unitsIn(owner, type, regionName, me) {
    const r = this.region(regionName, me);
    const id = this.who(owner, me);
    if (!r) return [];
    return this.game.units.filter((u) => !u.dead && !u.hidden && u.owner === id && (type === 'any' || u.type === type) && inside(r, u.tx, u.ty));
  }

  owned(owner, type, me) {
    const id = this.who(owner, me);
    const { units, buildings } = this.game;
    const n = (list) => list.reduce((k, e) => k + (!e.dead && e.owner === id && (type === 'any' || e.type === type) ? 1 : 0), 0);
    if (type === 'units') return units.reduce((k, u) => k + (!u.dead && u.owner === id ? 1 : 0), 0);
    if (type === 'buildings') return buildings.reduce((k, b) => k + (!b.dead && !b.def.wall && b.owner === id ? 1 : 0), 0);
    return n(units) + n(buildings);
  }

  spawn(a, me) {
    const { game } = this;
    const owner = this.who(a.owner, me);
    const c = this.center(a.region, me);
    const p = game.players[owner];
    const def = p && defsOf(p.faction).units[a.unit];
    if (!c || !def || p.defeated) return;
    for (let i = 0; i < a.count && game.units.length < MAX_UNITS; i++) {
      const spot = game.findFreeTileAround({ x: c.x, y: c.y, w: 1, h: 1 }, c.x, c.y, 8, def.moves);
      if (!spot) return;
      const u = game.addUnit(a.unit, owner, spot.x, spot.y);
      if (a.peaceful) u.peaceful = true;
    }
  }

  teleport(u, c) {
    const { game } = this;
    const spot = game.findFreeTileAround({ x: c.x, y: c.y, w: 1, h: 1 }, c.x, c.y, 8, u.moves);
    if (!spot) return;
    game.release(u, u.tx, u.ty);
    if (u.moving) game.release(u, u.toX, u.toY);
    u.moving = false;
    u.tx = spot.x;
    u.ty = spot.y;
    u.x = (spot.x + 0.5) * TILE;
    u.y = (spot.y + 0.5) * TILE;
    game.occupy(u, spot.x, spot.y);
    u.setOrder(game, null);
  }

  // The unit starts a new life in the other player's colours.
  join(old, to) {
    const { game } = this;
    const p = game.players[to];
    if (!p || p.defeated || old.owner === to) return;
    old.setOrder(game, null);
    game.release(old, old.tx, old.ty);
    if (old.moving) game.release(old, old.toX, old.toY);
    old.dead = true;
    game.needsCleanup = true;
    const u = game.addUnit(old.type, to, old.tx, old.ty, old.faction);
    u.hp = old.hp;
    u.facing = old.facing;
    u.dirX = old.dirX;
    u.dirY = old.dirY;
    // Whoever is on board comes along.
    u.cargo = old.cargo;
    old.cargo = [];
    for (const id of u.cargo) {
      const passenger = game.get(id);
      if (passenger) Object.assign(passenger, { owner: to, inside: u.id });
    }
  }

  ally(a, b) {
    const { players } = this.game;
    if (!players[a] || !players[b]) return;
    const { team } = players[a];
    for (const p of players) if (p.team === team) p.team = players[b].team;
  }

  // Everyone standing in the region is lost, whoever they belong to.
  blast(r) {
    if (!r) return;
    const { game } = this;
    const step = Math.max(2, Math.ceil(Math.sqrt((r.w * r.h) / 6)));
    for (let y = r.y; y < r.y + r.h; y += step) {
      for (let x = r.x; x < r.x + r.w; x += step) {
        const w = Math.min(step, r.x + r.w - x);
        const h = Math.min(step, r.y + r.h - y);
        game.addEffect({ type: 'blast', x: (x + w / 2) * TILE, y: (y + h / 2) * TILE, size: Math.max(w, h) * 0.75, life: 0.6 });
      }
    }
    game.emit({ type: 'sound', name: 'burst', x: (r.x + r.w / 2) * TILE, y: (r.y + r.h / 2) * TILE });
    for (const u of [...game.units]) if (!u.dead && !u.hidden && !u.invincible && inside(r, u.tx, u.ty)) game.kill(u);
  }

  /** Text with {counter} names replaced by their values. */
  fill(text, me) {
    return String(text).replace(/\{([^{}]+)\}/g, (_, n) => {
      if (n === 'p') return String(me + 1);
      if (n === 'player') return this.game.players[me]?.name ?? '';
      return String(this.counters[n.replace('#', String(me + 1))] ?? 0);
    });
  }

  /** How well a player did, on maps that count something: { label, value } or null. */
  result(player) {
    const { score } = this;
    return score && { label: score.label, value: this.counters[this.name(score.counter, player)] || 0 };
  }

  /** What the objective panel shows: { text, countdown: { text, left } | null }. */
  status(player) {
    const c = this.countdown;
    const left = c ? Math.max(0, c.at - this.game.time) : 0;
    return { text: this.fill(this.objectives[player] || '', player), countdown: c && left > 0 ? { text: c.text, left } : null };
  }
}
