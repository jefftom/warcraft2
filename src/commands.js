// Every order a player can give, as plain data: { t: 'move', ids: [4, 7], x: 10, y: 12 }.
// The controller sends these through game.issue(); in a network game they
// travel to every player and run on the same tick everywhere. They may come
// from another computer, so nothing in them is trusted.

import { SPELLS, TRADE } from './config.js';

/** In place of an order, in a replay: this player left. No order can be the same, as those are objects. */
export const LEFT = 'left';
export const BACK = 'back';

const MAX_UNITS = 200;

const isTile = (game, c) => Number.isInteger(c.x) && Number.isInteger(c.y) && game.map.inBounds(c.x, c.y);

function ownUnits(game, owner, ids) {
  if (!Array.isArray(ids)) return [];
  const list = [...new Set(ids.slice(0, MAX_UNITS))].map((id) => game.get(id));
  return game.ownUnits(list, owner);
}

function ownBuilding(game, owner, id) {
  const b = game.get(id);
  return b && !b.dead && b.kind === 'building' && b.owner === owner ? b : null;
}

// Nobody can point at a boat that they haven't spotted.
const target = (game, owner, id) => {
  const e = id ? game.get(id) : null;
  return e && !e.dead && game.makesOut(owner, e) ? e : null;
};

// With `queue: true`, these come after what a unit is doing already.
const QUEUEABLE = new Set(['smart', 'move', 'follow', 'attack', 'patrol', 'explore', 'repair', 'gold', 'wood', 'oil', 'build', 'unload', 'cast', 'blast']);

const number = (x) => Number.isInteger(x);
const word = (x) => typeof x === 'string' && x.length <= 40;
const flag = (x) => typeof x === 'boolean';

// Everything an order may hold.
const FIELDS = { x: number, y: number, id: number, target: number, only: number, index: number, type: word, spell: word, res: word, attack: flag, buy: flag, queue: flag };

/**
 * An order with nothing in it but what belongs there, or null if it is none:
 * what isn't understood must not fill up everybody's replays.
 */
export function cleanCommand(cmd) {
  if (!cmd || typeof cmd.t !== 'string' || !Object.hasOwn(HANDLERS, cmd.t)) return null;
  const clean = { t: cmd.t };
  if (cmd.ids !== undefined) {
    if (!Array.isArray(cmd.ids)) return null;
    clean.ids = cmd.ids.slice(0, MAX_UNITS);
    if (!clean.ids.every(number)) return null;
  }
  for (const [name, fits] of Object.entries(FIELDS)) {
    const value = cmd[name];
    if (value === undefined || value === null) continue;
    if (!fits(value)) return null;
    clean[name] = value;
  }
  return clean;
}

const HANDLERS = {
  // Right-click: attack, harvest, deliver or walk, whatever fits.
  smart(game, owner, c) {
    if (!isTile(game, c)) return null;
    return game.commandSmart(ownUnits(game, owner, c.ids), c.x, c.y, target(game, owner, c.target));
  },
  move(game, owner, c) {
    if (!isTile(game, c)) return false;
    game.commandMove(ownUnits(game, owner, c.ids), c.x, c.y, !!c.attack);
    return true;
  },
  follow(game, owner, c) {
    const t = target(game, owner, c.target);
    if (!t) return false;
    for (const u of ownUnits(game, owner, c.ids)) if (u !== t) u.setOrder(game, { type: 'move', target: t.id, range: 1 });
    return true;
  },
  patrol(game, owner, c) {
    if (!isTile(game, c)) return false;
    game.commandPatrol(ownUnits(game, owner, c.ids).filter((u) => (u.canAttack() && !u.isBomb) || u.def.scout), c.x, c.y);
    return true;
  },
  explore(game, owner, c) {
    const scouts = ownUnits(game, owner, c.ids).filter((u) => u.def.scout);
    for (const u of scouts) u.setOrder(game, { type: 'explore' });
    return scouts.length > 0;
  },
  repair(game, owner, c) {
    const t = target(game, owner, c.target);
    if (!game.canRepair(owner, t)) return false;
    game.commandRepair(ownUnits(game, owner, c.ids).filter((u) => u.isWorker), t);
    return true;
  },
  attack(game, owner, c) {
    const t = target(game, owner, c.target);
    if (!t) return false;
    game.commandAttack(ownUnits(game, owner, c.ids), t);
    return true;
  },
  // A powder barrow blows up a place: trees, rocks, or whoever is there by then.
  blast(game, owner, c) {
    return isTile(game, c) && game.commandBlast(ownUnits(game, owner, c.ids), c.x, c.y);
  },
  stop(game, owner, c) {
    const units = ownUnits(game, owner, c.ids);
    game.commandStop(units);
    // Whoever is inside a building site finishes it, but starts nothing else.
    for (const id of Array.isArray(c.ids) ? c.ids.slice(0, MAX_UNITS) : []) {
      const u = game.get(id);
      if (u?.kind === 'unit' && !u.dead && u.owner === owner && u.hidden && u.order?.type === 'construct') u.dropPlans(game);
    }
    return true;
  },
  hold(game, owner, c) {
    game.commandHold(ownUnits(game, owner, c.ids));
    return true;
  },
  gold(game, owner, c) {
    const mine = target(game, owner, c.target);
    if (!mine || mine.type !== 'goldmine') return false;
    game.commandHarvestGold(ownUnits(game, owner, c.ids).filter((u) => u.isWorker), mine);
    return true;
  },
  wood(game, owner, c) {
    if (!isTile(game, c)) return false;
    game.commandHarvestWood(ownUnits(game, owner, c.ids).filter((u) => u.isWorker), c.x, c.y);
    return true;
  },
  oil(game, owner, c) {
    const rig = target(game, owner, c.target);
    if (!rig || rig.type !== 'oilplatform' || rig.owner !== owner) return false;
    game.commandHarvestOil(ownUnits(game, owner, c.ids).filter((u) => u.isTanker), rig);
    return true;
  },
  board(game, owner, c) {
    const ship = target(game, owner, c.target);
    return !!ship && ship.kind === 'unit' && ship.isTransport && ship.owner === owner && game.commandBoard(ownUnits(game, owner, c.ids), ship);
  },
  // With `only`, a single passenger gets off.
  unload(game, owner, c) {
    if (!isTile(game, c)) return false;
    game.commandUnload(ownUnits(game, owner, c.ids).filter((u) => u.isTransport), c.x, c.y, Number.isInteger(c.only) ? c.only : 0);
    return true;
  },
  // A hero's ability, or a caster's spell.
  cast(game, owner, c) {
    const [u] = ownUnits(game, owner, c.ids);
    if (!u || !isTile(game, c)) return false;
    if (c.spell === undefined) return game.commandCast(u, c.x, c.y);
    return Object.hasOwn(SPELLS, c.spell) && game.commandSpell(u, c.spell, c.x, c.y, target(game, owner, c.target));
  },
  // A town hall becomes a keep, a tower gets a gun.
  keep(game, owner, c) {
    const b = ownBuilding(game, owner, c.id);
    return !!b && game.startKeep(b);
  },
  // Sells a lot of lumber or oil, or buys one with `buy: true`.
  trade(game, owner, c) {
    const b = ownBuilding(game, owner, c.id);
    return !!b && Object.hasOwn(c.buy ? TRADE.price : TRADE.gold, c.res) && game.trade(b, c.res, !!c.buy);
  },
  return(game, owner, c) {
    game.commandReturn(ownUnits(game, owner, c.ids).filter((u) => u.isWorker || u.isTanker));
    return true;
  },
  build(game, owner, c) {
    let [u] = ownUnits(game, owner, c.ids);
    if (!u && c.queue && Array.isArray(c.ids)) {
      // Somebody at work inside a building site can still take on the next one.
      const at = game.get(c.ids[0]);
      if (at?.kind === 'unit' && !at.dead && at.owner === owner && at.order?.type === 'construct') u = at;
    }
    return !!u && isTile(game, c) && Object.hasOwn(game.defs(owner).buildings, c.type) && game.commandBuild(u, c.type, c.x, c.y);
  },
  abort(game, owner, c) {
    const b = ownBuilding(game, owner, c.id);
    if (!b) return false;
    game.cancelConstruction(b);
    return true;
  },
  train(game, owner, c) {
    const b = ownBuilding(game, owner, c.id);
    return !!b && Object.hasOwn(game.defs(owner).units, c.type) && game.train(b, c.type);
  },
  research(game, owner, c) {
    const b = ownBuilding(game, owner, c.id);
    return !!b && Object.hasOwn(game.defs(owner).research, c.type) && game.research(b, c.type);
  },
  raze(game, owner, c) {
    const b = ownBuilding(game, owner, c.id);
    if (!b?.def.wall || b.constructing) return false;
    game.razeWall(b);
    return true;
  },
  cancel(game, owner, c) {
    const b = ownBuilding(game, owner, c.id);
    if (!b) return false;
    game.cancelQueueItem(b, Number.isInteger(c.index) ? c.index : b.queue.length - 1);
    return true;
  },
  rally(game, owner, c) {
    const b = ownBuilding(game, owner, c.id);
    if (!b || !isTile(game, c)) return false;
    game.setRally(b, c.x, c.y, target(game, owner, c.target));
    return true;
  },
  // Shows a spot to everybody on the same side.
  point(game, owner, c) {
    return isTile(game, c) && game.point(owner, c.x, c.y);
  },
  surrender(game, owner) {
    game.defeat(owner);
    game.checkVictory();
    return true;
  },
};

/** Why the game would turn `cmd` down, as [message, cue], or null. Changes nothing. */
export function refuseCommand(game, owner, cmd) {
  if (cmd.t === 'build') {
    const u = game.get(cmd.ids[0]);
    return u ? game.refuseBuild(u, cmd.type, cmd.x, cmd.y) : null;
  }
  if (cmd.t === 'cast' && cmd.spell) {
    const u = game.get(cmd.ids[0]);
    return u ? game.refuseSpell(u, cmd.spell) : null;
  }
  const b = ['train', 'research', 'keep', 'trade'].includes(cmd.t) ? game.get(cmd.id) : null;
  if (!b) return null;
  if (cmd.t === 'keep') return game.refuseKeep(b);
  if (cmd.t === 'trade') return game.refuseTrade(b, cmd.res, cmd.buy);
  return cmd.t === 'train' ? game.refuseTrain(b, cmd.type) : game.refuseResearch(b, cmd.type);
}

/**
 * Runs `cmd`, which has been through cleanCommand(), for `owner`. Returns what the order became ('attack', 'harvest',
 * 'move' and so on) for smart orders, otherwise whether it was accepted.
 */
export function runCommand(game, owner, cmd) {
  const p = game.players[owner];
  if (!p || p.defeated || game.winner !== null) return false;
  if (cmd.queue && QUEUEABLE.has(cmd.t)) game.queueing = true;
  try {
    return HANDLERS[cmd.t](game, owner, cmd);
  } finally {
    game.queueing = false;
  }
}
