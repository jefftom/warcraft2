// Core simulation. Has no DOM dependencies so it runs headless in tests.

import {
  T,
  MAP_SIZE,
  TEAM_COLORS,
  FACTIONS,
  HISTORY_EVERY,
  ADRIFT,
  PROJECTILES,
  REPAIR_HP,
  REPAIR_PRICE,
  MINE_GOLD,
  PATCH_OIL,
  MAX_FOOD,
  MAX_QUEUE,
  PLAYER,
  ENEMY,
  NEUTRAL,
  SPELLS,
  SEASONS,
  START_RESOURCES,
  TILE,
  TRADE,
  UNITS,
  defsOf,
} from './config.js';
import { length2, mulberry32, rectDist, rectRectDist, sq } from './util.js';
import { generateLand } from './lands.js';
import { PathFinder } from './pathfinding.js';
import { SIDESTEP, Unit } from './unit.js';
import { Building } from './building.js';
import { Fog } from './fog.js';
import { AIController } from './ai.js';
import { buildScenario } from './scenario.js';
import { BACK, cleanCommand, LEFT, runCommand } from './commands.js';

export class Player {
  /** @param opts name, faction, team, controller ('human', 'ai' or 'idle'), gold, wood */
  constructor(id, opts = {}) {
    this.id = id;
    this.faction = FACTIONS[opts.faction] ? opts.faction : 'human';
    this.name = opts.name || `${TEAM_COLORS[id].name} ${FACTIONS[this.faction].name}`;
    // Players on one team share their sight and win or lose together.
    this.team = opts.team ?? id;
    this.controller = opts.controller || 'human';
    this.gatherBonus = 1;
    this.might = opts.might ?? 100; // the damage this player deals, in percent
    this.defeated = false;
    this.gold = opts.gold ?? START_RESOURCES.gold;
    this.wood = opts.wood ?? START_RESOURCES.wood;
    this.oil = opts.oil ?? START_RESOURCES.oil;
    // Units and buildings this player can't have on a hand-made map.
    this.locked = opts.locked || [];
    this.food = 0;
    this.foodCap = 0;
    this.unitCount = 0;
    this.buildingCount = 0;
    this.upgrades = { weapons: 0, armor: 0, lore: 0 };
    this.researching = {};
    this.lastAlert = -100;
    this.lastHit = null;
    this.ashore = false; // whether there ever was anything on land
    this.adrift = 0; // when a fleet without a home gives up
    this.stats = {
      goldMined: 0,
      woodHarvested: 0,
      oilPumped: 0,
      unitsTrained: 0,
      unitsLost: 0,
      kills: 0,
      buildingsBuilt: 0,
      buildingsLost: 0,
      razed: 0,
    };
    // Every HISTORY_EVERY seconds: what the army is worth, and all that was ever gathered.
    this.history = { army: [], riches: [] };
  }
}

// The usual game: you against one computer player.
function defaultPlayers(opts) {
  const factions = opts.factions || ['human', 'orc'];
  const ai = (difficulty) => ({ controller: 'ai', difficulty });
  return [
    { name: 'You', faction: factions[PLAYER], ...(opts.playerAI ? ai(opts.playerAI) : {}) },
    { name: 'Enemy', faction: factions[ENEMY], ...(opts.ai === false ? { controller: 'idle' } : ai(opts.difficulty || 'normal')) },
  ];
}

export class Game {
  /**
   * @param {object} opts seed, difficulty, mapSize, revealMap, localPlayer, and
   *   either `players` (a list of { name, faction, team, controller, difficulty })
   *   or the short form for two sides: factions, ai (false for none), playerAI.
   *   `map` is the kind of random map, `season` what it looks like (config.js).
   *   With `heroes`, each side has its heroes on a random map, too.
   *   `scenario` starts a hand-made map instead of a random one (scenario.js).
   */
  constructor(opts = {}) {
    this.seed = opts.seed ?? Math.floor(Math.random() * 2 ** 31);
    this.difficulty = opts.difficulty || 'normal';
    this.rng = mulberry32(this.seed);
    this.time = 0;
    this.tick = 0;
    this.units = [];
    this.buildings = [];
    this.entities = new Map();
    this.nextId = 1;
    this.projectiles = [];
    this.effects = [];
    this.events = [];
    this.queueing = false; // while an order runs that comes after the others
    this.ai = [];
    this.triggers = null;
    // With elimination on, a team loses once it has no units or buildings left.
    this.elimination = true;
    this.heroes = !!opts.heroes && !opts.scenario; // heroes can be called at a town hall
    this.winner = null; // the winning team, or -1 if nobody is left
    this.needsCleanup = false;
    this.revealMap = !!opts.revealMap;
    // Who sits at this screen. Only the view, never the rules, may depend on it.
    this.localPlayer = opts.localPlayer ?? PLAYER;
    this.seeAll = false; // the view shows everything; for watching replays
    this.allFogs = false; // keep the computer's fog up to date too, for the same reason
    this.recorder = null; // writes the orders down (replay.js)
    if (opts.restoring) return; // save.js fills in the rest

    const slots = opts.scenario ? opts.scenario.players.map((p, i) => ({ ...p, ...opts.players?.[i] })) : opts.players || defaultPlayers(opts);
    this.players = slots.map((p, i) => new Player(i, p));
    if (opts.scenario) {
      buildScenario(this, opts.scenario);
    } else {
      const gen = generateLand(opts.map, this.rng, opts.mapSize || MAP_SIZE, slots.length);
      if (Object.hasOwn(SEASONS, opts.season)) gen.map.season = opts.season;
      this.setMap(gen.map);
      this.placeStarts(gen);
    }
    slots.forEach((p, i) => p.controller === 'ai' && this.addAI(i, p.difficulty || this.difficulty, p.calm));
    this.updatePlayers();
    this.updateFog();
  }

  setMap(map) {
    this.map = map;
    this.unitGrid = new Int32Array(map.w * map.h);
    this.airGrid = new Int32Array(map.w * map.h); // flyers pass over everyone else
    this.buildingGrid = new Int32Array(map.w * map.h);
    this.pathfinder = new PathFinder(map.w, map.h);
    this.deadEnd = null;
    this.fogs = this.players.map(() => new Fog(map.w, map.h));
  }

  // A town hall and three workers for every player, and the gold mines.
  placeStarts(gen) {
    this.starts = gen.starts;
    for (const m of gen.mines) {
      const mine = this.addBuilding('goldmine', NEUTRAL, m.x, m.y);
      mine.gold = gen.mineGold || MINE_GOLD;
    }
    for (const p of gen.patches || []) this.addPatch(p.x, p.y);
    for (const { id: owner } of this.players) {
      const s = gen.starts[owner];
      const hall = this.addBuilding('townhall', owner, s.x, s.y);
      const mine = this.nearestMine(s.x + 2, s.y + 2, 20);
      const toward = mine ? this.centerTile(mine) : { x: s.x + 2, y: s.y + 6 };
      for (let i = 0; i < 3; i++) {
        const spot = this.findFreeTileAround(hall.rect(), toward.x, toward.y, 4);
        if (spot) this.addUnit('peasant', owner, spot.x, spot.y);
      }
      const spot = this.heroes && this.findFreeTileAround(hall.rect(), toward.x, toward.y, 4);
      if (spot) this.addUnit('champion', owner, spot.x, spot.y);
    }
  }

  /** What a building can train here. */
  trains(b) {
    return (b.def.trains || []).filter((type) => this.heroes || !UNITS[type].hero);
  }

  /** Hands a player over to the computer. */
  addAI(owner, difficulty, calm = 0) {
    const ai = new AIController(this, owner, difficulty);
    if (calm) ai.nextAttackTime = calm;
    this.players[owner].controller = 'ai';
    this.players[owner].gatherBonus = ai.cfg.gatherBonus;
    this.ai = this.ai.filter((x) => x.owner !== owner);
    this.ai.push(ai);
  }

  /** What the player at this screen has explored and can see. */
  get fog() {
    if (!this.seeAll) return this.fogs[this.localPlayer];
    if (this.clear?.w !== this.map.w) {
      this.clear = new Fog(this.map.w, this.map.h);
      this.clear.revealAll();
    }
    return this.clear;
  }

  updateFog() {
    for (const p of this.players) {
      // The rules only ask about people's fog; the computer plays without it.
      if (p.controller !== 'human' && !p.person && p.id !== this.localPlayer && !this.allFogs) continue;
      if (this.revealMap) this.fogs[p.id].revealAll();
      else this.fogs[p.id].update(this, p.id);
    }
  }

  /** The unit, building and research definitions of a player's faction. */
  defs(owner) {
    return defsOf(owner >= 0 ? this.players[owner].faction : 'human');
  }

  /**
   * Carries out one order from a player. Every click and key press ends up
   * here as plain data, so it can also be sent over the network.
   */
  issue(owner, cmd) {
    const clean = cleanCommand(cmd);
    if (!clean) return false;
    this.recorder?.add(this, owner, clean);
    return runCommand(this, owner, clean);
  }

  /**
   * Somebody left a network game: the computer plays on for them, except on
   * scripted maps, where their side is simply out.
   */
  leave(owner) {
    if (this.players[owner].defeated) return false;
    this.recorder?.add(this, owner, LEFT);
    // They may come back, so what they explored is kept up on every computer.
    this.players[owner].person = true;
    if (this.elimination) this.addAI(owner, 'normal');
    else this.defeat(owner);
    return true;
  }

  /** Somebody who had left is back and takes over from the computer. */
  comeBack(owner) {
    const p = this.players[owner];
    if (!p.person || p.defeated || p.controller !== 'ai') return false;
    this.recorder?.add(this, owner, BACK);
    this.ai = this.ai.filter((x) => x.owner !== owner);
    p.controller = 'human';
    p.gatherBonus = 1;
    return true;
  }

  // ---- entity bookkeeping ---------------------------------------------

  get(id) {
    return id ? this.entities.get(id) : undefined;
  }

  addUnit(type, owner, x, y, faction = this.players[owner]?.faction) {
    const u = new Unit(this.nextId++, type, owner, x, y, faction);
    this.units.push(u);
    this.entities.set(u.id, u);
    this.occupy(u, x, y);
    return u;
  }

  addBuilding(type, owner, x, y) {
    const b = new Building(this.nextId++, type, owner, x, y, this.players[owner]?.faction);
    this.buildings.push(b);
    this.entities.set(b.id, b);
    if (b.def.flat) return b;
    for (let ty = y; ty < y + b.size; ty++) {
      for (let tx = x; tx < x + b.size; tx++) this.buildingGrid[ty * this.map.w + tx] = b.id;
    }
    return b;
  }

  addPatch(x, y, oil = PATCH_OIL) {
    const patch = this.addBuilding('oilpatch', NEUTRAL, x, y);
    patch.oil = oil;
    return patch;
  }

  gridFor(moves) {
    return moves === 'air' ? this.airGrid : this.unitGrid;
  }

  occupy(u, x, y) {
    this.gridFor(u.moves)[y * this.map.w + x] = u.id;
  }

  release(u, x, y) {
    const grid = this.gridFor(u.moves);
    const i = y * this.map.w + x;
    if (grid[i] === u.id) grid[i] = 0;
  }

  /** The unit on a tile: whoever stands or floats there, or with 'air' the flyer above. */
  unitAt(x, y, moves = 'land') {
    if (!this.map.inBounds(x, y)) return null;
    const id = this.gridFor(moves)[y * this.map.w + x];
    return id ? this.entities.get(id) || null : null;
  }

  buildingAt(x, y) {
    if (!this.map.inBounds(x, y)) return null;
    const id = this.buildingGrid[y * this.map.w + x];
    if (id) return this.entities.get(id) || null;
    return this.map.isSea(x, y) ? this.patchAt(x, y) : null;
  }

  patchAt(x, y) {
    return this.buildings.find((b) => b.def.flat && !b.dead && rectDist(x, y, b.rect()) === 0) || null;
  }

  isPassable(x, y, moves = 'land') {
    if (moves === 'air') return this.map.inBounds(x, y);
    const open = moves === 'sea' ? this.map.isSea(x, y) : this.map.isWalkable(x, y);
    return open && this.buildingGrid[y * this.map.w + x] === 0;
  }

  /** Whether a unit could ever get within `range` of a rectangle. */
  canReach(u, rect, range = 1) {
    if (u.moves === 'air') return true;
    const { map } = this;
    const home = map.region(u.tx, u.ty);
    if (rect.w === 1 && rect.h === 1 && map.region(rect.x, rect.y) === home) return true;
    for (let y = rect.y - range; y < rect.y + rect.h + range; y++) {
      for (let x = rect.x - range; x < rect.x + rect.w + range; x++) if (map.region(x, y) === home) return true;
    }
    return false;
  }

  /** Under water, or under the elves' Hush: only seen near something that spots. */
  isConcealed(e) {
    return (!!e.def.submerged && !(e.surfaced > 0)) || !!e.isHushed;
  }

  /** Whether `owner` can make out `e`, which matters for boats under water and the hushed. (Fog is another thing.) */
  makesOut(owner, e) {
    if (!this.isConcealed(e) || owner < 0 || this.isAlly(owner, e.owner)) return true;
    return !!(e.spotted & (1 << owner)) || this.isExposed(e.owner);
  }

  /** Notes for everyone concealed which players have somebody close enough to spot them. */
  spotConcealed() {
    for (const u of this.units) {
      if ((!u.def.submerged && !u.isHushed) || u.dead) continue;
      u.spotted = 0;
      const r = u.rect();
      const look = (e) => {
        if (e.dead || e.hidden || e.constructing || !e.def.spots || !this.isHostile(e, u) || rectRectDist(e.rect(), r) > e.def.spots) return;
        for (const p of this.players) if (this.isAlly(p.id, e.owner)) u.spotted |= 1 << p.id;
      };
      this.units.forEach(look);
      this.buildings.forEach(look);
    }
  }

  /** Only some weapons reach flyers, and torpedoes only what stands in the water. */
  canHit(src, target) {
    if (src.def.afloat) return target.kind === 'unit' ? target.moves === 'sea' : !!target.def.site;
    return target.kind !== 'unit' || target.moves !== 'air' || src.antiAir;
  }

  /** Whether passengers could step ashore from this water tile. */
  hasShore(x, y, region = 0, ground = null) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tx = x + dx;
        const ty = y + dy;
        if (!this.isPassable(tx, ty) || (region && this.map.region(tx, ty) !== region)) continue;
        if (ground ? ground[ty * this.map.w + tx] : this.roomy(tx, ty)) return true;
      }
    }
    return false;
  }

  /** Whether one can walk about here, rather than being shut in by trees and walls. */
  roomy(x, y) {
    return this.onFoot(x, y, 12).size >= 12;
  }

  /** The walkable tile nearest to a spot, or null. */
  footing(x, y) {
    for (let r = 0; r <= 6; r++) {
      for (let ty = y - r; ty <= y + r; ty++) {
        for (let tx = x - r; tx <= x + r; tx++) if (this.isPassable(tx, ty) && this.roomy(tx, ty)) return { x: tx, y: ty };
      }
    }
    return null;
  }

  /**
   * The ground that can be walked to from a tile as things stand: 1 for each
   * tile, and `size` tiles in all. It stops looking after `limit` tiles.
   */
  onFoot(x, y, limit = Infinity) {
    const { w } = this.map;
    const ground = new Uint8Array(w * this.map.h);
    const queue = [];
    const add = (tx, ty) => {
      if (!this.isPassable(tx, ty) || ground[ty * w + tx]) return;
      ground[ty * w + tx] = 1;
      queue.push(ty * w + tx);
    };
    add(x, y);
    for (let i = 0; i < queue.length && queue.length < limit; i++) {
      const tx = queue[i] % w;
      const ty = (queue[i] - tx) / w;
      add(tx + 1, ty);
      add(tx - 1, ty);
      add(tx, ty + 1);
      add(tx, ty - 1);
    }
    ground.size = queue.length;
    return ground;
  }

  /**
   * The nearest open water to a spot from which a ship can reach that shore, or
   * null. With `ground` (see onFoot), only shores from which one can walk on.
   */
  findLanding(ship, x, y, region = 0, maxRing = 24, ground = null) {
    // Where other ships are headed; one that is just alongside gets in the way.
    const taken = this.units.filter((u) => u.isTransport && u !== ship && !u.dead).map((u) => (u.order?.type === 'pickup' ? u.order : u.order?.sail)).filter(Boolean);
    const sea = this.map.region(ship.tx, ship.ty);
    const near = this.map.region(x, y);
    const shore = region || (this.map.isSea(x, y) ? 0 : near);
    for (let r = 0; r <= maxRing; r++) {
      let best = null;
      let bestD = Infinity;
      for (let ty = y - r; ty <= y + r; ty++) {
        const edge = Math.abs(ty - y) === r;
        for (let tx = x - r; tx <= x + r; tx += edge || r === 0 ? 1 : 2 * r) {
          if (!this.isPassable(tx, ty, 'sea') || this.map.region(tx, ty) !== sea) continue;
          const other = this.unitAt(tx, ty);
          if ((other && other !== ship) || !this.hasShore(tx, ty, shore, ground)) continue;
          if (taken.some((t) => Math.abs(t.x - tx) <= 1 && Math.abs(t.y - ty) <= 1)) continue;
          const d = sq(tx - x) + sq(ty - y) + 0.01 * (sq(tx - ship.tx) + sq(ty - ship.ty));
          if (d < bestD) {
            bestD = d;
            best = { x: tx, y: ty };
          }
        }
      }
      if (best) return best;
    }
    return null;
  }

  centerTile(e) {
    if (e.kind === 'building') return { x: e.x + Math.floor(e.size / 2), y: e.y + Math.floor(e.size / 2) };
    return { x: e.tx, y: e.ty };
  }

  /** The heart of a player's base; hand-made maps may have no town hall, or only units. */
  homeTile(owner) {
    const own = (x) => !x.dead && x.owner === owner;
    const e = this.buildings.find((b) => own(b) && b.type === 'townhall') || this.buildings.find(own) || this.units.find(own);
    return e ? this.centerTile(e) : { x: Math.floor(this.map.w / 2), y: Math.floor(this.map.h / 2) };
  }

  /** Whether two owners are the same player or on the same team. */
  isAlly(a, b) {
    return a === b || (a >= 0 && b >= 0 && this.players[a].team === this.players[b].team);
  }

  isHostile(a, b) {
    return a.owner >= 0 && b.owner >= 0 && !this.isAlly(a.owner, b.owner);
  }

  // ---- queries ------------------------------------------------------------

  /** With `longest`, only ways of at most so many tiles are looked for. */
  findPath(unit, rect, range, avoidUnits, longest) {
    const w = this.map.w;
    const { moves } = unit;
    const grid = this.gridFor(moves);
    let passable;
    if (avoidUnits) {
      passable = (x, y) => {
        if (!this.isPassable(x, y, moves)) return false;
        const id = grid[y * w + x];
        if (id && id !== unit.id) {
          const d = Math.max(Math.abs(x - unit.tx), Math.abs(y - unit.ty));
          if (d <= SIDESTEP) {
            const o = this.entities.get(id);
            if (o && (!o.moving || d <= 1)) return false;
          }
        }
        return true;
      };
    } else {
      passable = (x, y) => this.isPassable(x, y, moves);
    }
    const { pathfinder } = this;
    if (avoidUnits) return pathfinder.find(unit.tx, unit.ty, rect, range, passable, undefined, longest);
    // Looking for a way that doesn't exist takes the longest. When a whole army is sent to
    // such a place, the first to look finds the nearest spot, and the others go there.
    const key = `${moves},${rect.x},${rect.y},${rect.w},${rect.h},${range}`;
    if (this.deadEnd?.key === key) {
      const { x, y } = this.deadEnd;
      const { path, reached } = pathfinder.find(unit.tx, unit.ty, { x, y, w: 1, h: 1 }, 0, passable);
      if (reached) return { path, reached: false };
    }
    const res = pathfinder.find(unit.tx, unit.ty, rect, range, passable);
    if (this.deadEnd && res.searchedAll) this.deadEnd = { key, ...(res.path.at(-1) || { x: unit.tx, y: unit.ty }) };
    return res;
  }

  findFreeTileAround(rect, prefX, prefY, maxRing = 6, moves = 'land') {
    const grid = this.gridFor(moves);
    for (let r = rect.w === 1 && rect.h === 1 ? 0 : 1; r <= maxRing; r++) {
      let best = null;
      let bestD = Infinity;
      for (let y = rect.y - r; y < rect.y + rect.h + r; y++) {
        for (let x = rect.x - r; x < rect.x + rect.w + r; x++) {
          if (rectDist(x, y, rect) !== r) continue;
          if (!this.isPassable(x, y, moves) || grid[y * this.map.w + x]) continue;
          const d = sq(x - prefX) + sq(y - prefY);
          if (d < bestD) {
            bestD = d;
            best = { x, y };
          }
        }
      }
      if (best) return best;
    }
    return null;
  }

  // Finds the most attractive hostile target within `radius` tiles.
  findTarget(src, radius) {
    const sr = src.rect();
    const near = src.def.minRange || 0;
    const range = src.kind === 'unit' ? src.def.range : radius;
    // Nobody sets out for something on another island or out at sea.
    const inReach = (d, e) => d >= near && (d <= range || this.canReach(src, e.rect(), range));
    let best = null;
    let bestScore = Infinity;
    for (const u of this.units) {
      if (u.dead || u.hidden || u.invincible || !this.isHostile(src, u) || !this.canHit(src, u)) continue;
      const d = rectRectDist(sr, u.rect());
      if (d > radius || !this.makesOut(src.owner, u)) continue;
      const score = d + (u.isMilitary ? 0 : 3);
      if (score < bestScore && inReach(d, u)) {
        bestScore = score;
        best = u;
      }
    }
    for (const b of this.buildings) {
      // Walls are only in the way: see `breach` in unit.js.
      if (b.dead || b.invincible || b.def.wall || !this.isHostile(src, b) || !this.canHit(src, b)) continue;
      const d = rectRectDist(sr, b.rect());
      if (d > radius) continue;
      const score = d + (b.canAttack() ? 2 : src.def.siege ? 3 : 6);
      if (score < bestScore && inReach(d, b)) {
        bestScore = score;
        best = b;
      }
    }
    return best;
  }

  nearestDepot(owner, res, x, y, unit = null) {
    let best = null;
    let bestD = Infinity;
    for (const b of this.buildings) {
      if (b.dead || b.owner !== owner || b.constructing || !b.def.depot || !b.def.depot.includes(res)) continue;
      const d = rectDist(x, y, b.rect());
      if (d < bestD && (!unit || this.canReach(unit, b.rect()))) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  nearestMine(x, y, maxDist = Infinity, unit = null) {
    let best = null;
    let bestD = Infinity;
    for (const b of this.buildings) {
      if (b.dead || b.type !== 'goldmine' || b.gold <= 0) continue;
      const d = rectDist(x, y, b.rect());
      if (d < bestD && d <= maxDist && (!unit || this.canReach(unit, b.rect()))) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  /** Buildings, ships, siege engines and scouts of the air can be mended, also those of allies. */
  canRepair(owner, e) {
    if (!e || e.dead || e.hidden || e.hp >= e.maxHp || e.owner < 0 || !this.isAlly(owner, e.owner)) return false;
    return e.kind === 'building' ? !e.constructing : !!e.def.machine || e.moves === 'sea';
  }

  /** The closest building of its owner that needs a hammer. */
  nearestDamage(worker, maxDist) {
    let best = null;
    let bestD = maxDist + 1;
    for (const b of this.buildings) {
      if (b.owner !== worker.owner || !this.canRepair(worker.owner, b)) continue;
      const d = rectDist(worker.tx, worker.ty, b.rect());
      if (d < bestD && this.canReach(worker, b.rect())) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  /** The nearest oil platform a tanker can draw from. */
  nearestRig(tanker, maxDist = Infinity) {
    let best = null;
    let bestD = Infinity;
    for (const b of this.buildings) {
      if (b.dead || b.type !== 'oilplatform' || b.owner !== tanker.owner || b.oil <= 0) continue;
      const d = rectDist(tanker.tx, tanker.ty, b.rect());
      if (d < bestD && d <= maxDist && this.canReach(tanker, b.rect())) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  hasStandingSpot(x, y, region = 0) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if ((dx || dy) && this.isPassable(x + dx, y + dy) && (!region || this.map.region(x + dx, y + dy) === region)) return true;
      }
    }
    return false;
  }

  /** The best tree for `unit` near a point, which may lie between tiles. */
  findTreeNear(cx, cy, unit, bad = null, avoid = null, maxR = 14) {
    const ux = unit ? unit.tx : cx;
    const uy = unit ? unit.ty : cy;
    const region = unit ? this.map.region(ux, uy) : 0;
    let best = null;
    let bestScore = Infinity;
    for (let y = Math.ceil(cy - maxR); y <= cy + maxR; y++) {
      for (let x = Math.ceil(cx - maxR); x <= cx + maxR; x++) {
        if (!this.map.isTree(x, y)) continue;
        const i = y * this.map.w + x;
        if (bad && bad.includes(i)) continue;
        if (!this.hasStandingSpot(x, y, region)) continue;
        const score = length2(x - cx, y - cy) + 0.6 * length2(x - ux, y - uy) + (avoid && avoid.has(i) ? 3 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = { x, y };
        }
      }
    }
    return best;
  }

  requirementsMet(owner, reqs) {
    return !this.missingRequirements(owner, reqs).length;
  }

  missingRequirements(owner, reqs) {
    if (!reqs) return [];
    const meets = (b, r) => (r === 'keep' ? b.type === 'townhall' && b.tier === 2 : b.type === r);
    return reqs.filter((r) => !this.buildings.some((b) => !b.dead && b.owner === owner && meets(b, r) && !b.constructing));
  }

  /** "Requires: ..." for the buildings a player still lacks, or ''. */
  requires(owner, reqs) {
    const { buildings } = this.defs(owner);
    const names = this.missingRequirements(owner, reqs).map((r) => (r === 'keep' ? buildings.townhall.keep : buildings[r]).name);
    return names.length ? `Requires: ${names.join(', ')}.` : '';
  }

  canAfford(owner, cost) {
    const p = this.players[owner];
    return p.gold >= (cost.gold || 0) && p.wood >= (cost.wood || 0) && p.oil >= (cost.oil || 0);
  }

  affordMessage(owner, cost) {
    const p = this.players[owner];
    if (p.gold < (cost.gold || 0)) return ['Not enough gold.', 'needGold'];
    if (p.wood < (cost.wood || 0)) return ['Not enough lumber.', 'needWood'];
    if (p.oil < (cost.oil || 0)) return ['Not enough oil.', 'needOil'];
    return [''];
  }

  spend(owner, cost) {
    const p = this.players[owner];
    p.gold -= cost.gold || 0;
    p.wood -= cost.wood || 0;
    p.oil -= cost.oil || 0;
  }

  refund(owner, cost, fraction = 1) {
    const p = this.players[owner];
    p.gold += Math.floor((cost.gold || 0) * fraction);
    p.wood += Math.floor((cost.wood || 0) * fraction);
    p.oil += Math.floor((cost.oil || 0) * fraction);
  }

  addResource(owner, type, amount) {
    const p = this.players[owner];
    if (type === 'gold') {
      p.gold += amount;
      p.stats.goldMined += amount;
    } else if (type === 'oil') {
      p.oil += amount;
      p.stats.oilPumped += amount;
    } else {
      p.wood += amount;
      p.stats.woodHarvested += amount;
    }
  }

  gatherBonus(owner) {
    return this.players[owner].gatherBonus;
  }

  canPlace(type, owner, x, y, ignoreUnit = null) {
    const { size: s, site } = this.defs(owner).buildings[type];
    const fog = owner >= 0 && this.players[owner].controller === 'human' ? this.fogs[owner] : null;
    const { w, h } = this.map;
    if (x < 0 || y < 0 || x + s > w || y + s > h) return { ok: false, reason: 'bounds', message: "Can't build there." };
    if (site === 'oil') {
      const patch = this.buildings.find((b) => b.type === 'oilpatch' && !b.dead && b.x === x && b.y === y);
      if (!patch) return { ok: false, reason: 'site', message: 'That goes on an oil patch.' };
    }
    const units = [];
    let wet = 0;
    for (let ty = y; ty < y + s; ty++) {
      for (let tx = x; tx < x + s; tx++) {
        if (fog && !fog.isExplored(tx, ty)) {
          return { ok: false, reason: 'fog', message: 'You must explore that area first.' };
        }
        const sea = this.map.isSea(tx, ty);
        if (sea) wet++;
        if (!(sea ? site : this.map.isBuildable(tx, ty)) || this.buildingGrid[ty * w + tx]) {
          return { ok: false, reason: 'blocked', message: "Can't build there." };
        }
        const u = this.unitAt(tx, ty);
        if (u && u !== ignoreUnit && !units.includes(u)) units.push(u);
      }
    }
    if (site === 'shore' && !this.onShore(x, y, s, wet)) {
      return { ok: false, reason: 'site', message: 'That goes on the coast, partly in the water.' };
    }
    if (type === 'townhall') {
      const rect = { x, y, w: s, h: s };
      for (const b of this.buildings) {
        if (!b.dead && b.type === 'goldmine' && rectRectDist(rect, b.rect()) < 3) {
          return { ok: false, reason: 'mine', message: 'Too close to a gold mine.' };
        }
      }
    }
    if (units.length) return { ok: false, reason: 'units', units, message: 'Something is in the way.' };
    return { ok: true };
  }

  // Enough of the footprint in the water, some of it on land, and room for ships.
  onShore(x, y, s, wet) {
    if (wet < 2 || wet > s * s - 2) return false;
    let sea = 0;
    for (let ty = y - 1; ty <= y + s; ty++) for (let tx = x - 1; tx <= x + s; tx++) if (this.isPassable(tx, ty, 'sea')) sea++;
    return sea - wet >= 2;
  }

  // ---- unit/building lifecycle -----------------------------------------

  enterBuilding(u, b) {
    this.release(u, u.tx, u.ty);
    u.hidden = true;
    u.inside = b.id;
    u.path = null;
  }

  ejectUnit(u, prefX, prefY) {
    if (!u.hidden) return true;
    const host = this.get(u.inside);
    const rect = host ? host.rect() : { x: u.tx, y: u.ty, w: 1, h: 1 };
    const spot = this.findFreeTileAround(rect, prefX, prefY, 8, u.moves);
    if (!spot) return false;
    u.hidden = false;
    u.inside = 0;
    u.tx = spot.x;
    u.ty = spot.y;
    u.x = (spot.x + 0.5) * TILE;
    u.y = (spot.y + 0.5) * TILE;
    u.moving = false;
    u.faceTile(prefX, prefY);
    this.occupy(u, spot.x, spot.y);
    return true;
  }

  /** A worker steps out of what they have built: in front of it or, from a wall, on the side of the town. */
  leaveSite(u, b) {
    const hall = b.def.wall && this.nearestDepot(b.owner, 'gold', b.x, b.y);
    const at = hall ? this.centerTile(hall) : { x: this.centerTile(b).x, y: b.y + b.size };
    return this.ejectUnit(u, at.x, at.y);
  }

  /** A unit climbs into a transport. */
  board(u, ship) {
    this.enterBuilding(u, ship);
    u.dropPlans(this);
    u.order = null;
    u.resetNav();
    ship.cargo.push(u.id);
    this.emit({ type: 'sound', name: 'board', x: ship.x, y: ship.y, owner: ship.owner });
  }

  /** Sets one passenger ashore, as near to (x, y) as there is room. */
  disembark(ship, u, { x, y }) {
    if (u && !u.dead) {
      const shore = this.map.region(x, y);
      const foot = this.map.isSea(x, y) ? null : this.footing(x, y);
      const ground = foot && this.onFoot(foot.x, foot.y);
      let best = null;
      let bestD = Infinity;
      for (let ty = ship.ty - 2; ty <= ship.ty + 2; ty++) {
        for (let tx = ship.tx - 2; tx <= ship.tx + 2; tx++) {
          if (!this.isPassable(tx, ty) || this.unitAt(tx, ty)) continue;
          if (!this.roomy(tx, ty)) continue;
          const d = sq(tx - x) + sq(ty - y) + (this.map.region(tx, ty) === shore ? 0 : 1000) + (!ground || ground[ty * this.map.w + tx] ? 0 : 500) + 4 * (rectDist(tx, ty, ship.rect()) - 1);
          if (d < bestD) {
            bestD = d;
            best = { x: tx, y: ty };
          }
        }
      }
      if (!best) {
        this.clearBeach(ship);
        return false;
      }
      u.hidden = false;
      u.inside = 0;
      u.tx = best.x;
      u.ty = best.y;
      u.x = (best.x + 0.5) * TILE;
      u.y = (best.y + 0.5) * TILE;
      u.moving = false;
      u.faceTile(x, y);
      this.occupy(u, best.x, best.y);
      if (best.x !== x || best.y !== y) u.setOrder(this, { type: 'move', x, y, range: 1 });
    }
    ship.cargo = ship.cargo.filter((id) => id !== u?.id && this.get(id));
    this.emit({ type: 'sound', name: 'board', x: ship.x, y: ship.y, owner: ship.owner });
    return true;
  }

  // Those already ashore and idle walk a little inland, so that the rest can land.
  clearBeach(ship) {
    const taken = new Set();
    const ashore = this.units.filter((u) => u.owner === ship.owner && u.moves === 'land' && !u.hidden && u.isIdle() && rectDist(u.tx, u.ty, ship.rect()) <= 3);
    for (const u of ashore) {
      let best = null;
      let bestD = Infinity;
      for (let y = u.ty - 7; y <= u.ty + 7; y++) {
        for (let x = u.tx - 7; x <= u.tx + 7; x++) {
          const d = sq(x - u.tx) + sq(y - u.ty);
          if (d >= bestD || rectDist(x, y, ship.rect()) < 4 || taken.has(y * this.map.w + x)) continue;
          if (!this.isPassable(x, y) || this.unitAt(x, y) || this.map.region(x, y) !== this.map.region(u.tx, u.ty)) continue;
          bestD = d;
          best = { x, y };
        }
      }
      if (!best) continue;
      taken.add(best.y * this.map.w + best.x);
      u.setOrder(this, { type: 'move', x: best.x, y: best.y });
    }
  }

  startConstruction(builder, type, x, y) {
    const patch = this.defs(builder.owner).buildings[type].site === 'oil' ? this.patchAt(x, y) : null;
    const b = this.addBuilding(type, builder.owner, x, y);
    if (patch) {
      b.oil = patch.oil;
      patch.dead = true;
      this.needsCleanup = true;
    }
    b.constructing = true;
    b.progress = 0;
    b.hp = Math.max(1, Math.round(b.maxHp * 0.1));
    b.builder = builder.id;
    this.enterBuilding(builder, b);
    builder.order = { type: 'construct', building: b.id };
    builder.resetNav();
    this.emit({ type: 'sound', name: 'build', x: b.px, y: b.py, owner: b.owner });
    return b;
  }

  completeConstruction(b) {
    b.constructing = false;
    b.progress = 1;
    b.hp = Math.min(b.maxHp, b.hp + 1); // the crumbs lost to rounding, but not damage
    if (!b.def.wall) this.players[b.owner].stats.buildingsBuilt++;
    const u = this.get(b.builder);
    if (u && u.hidden && u.inside === b.id) {
      if (this.leaveSite(u, b)) {
        u.finishOrder();
        // A tanker starts pumping from the platform it has just finished.
        if (u.isTanker && !u.order) this.commandHarvestOil([u], b);
      }
    }
    if (!b.def.wall) {
      this.emit({ type: 'sound', name: 'complete', x: b.px, y: b.py, owner: b.owner });
      this.message(b.owner, `${b.def.name} complete.`, 'built');
    }
    this.addEffect({ type: 'dust', x: b.px, y: b.py, size: b.size, life: 0.8 });
  }

  cancelConstruction(b) {
    if (!b.constructing || b.dead) return;
    this.refund(b.owner, b.def.cost, 0.75);
    this.removeBuilding(b);
    this.addEffect({ type: 'dust', x: b.px, y: b.py, size: b.size, life: 0.8 });
  }

  /** Takes down one's own wall, to get out or to start over. */
  razeWall(b) {
    this.removeBuilding(b);
    this.addEffect({ type: 'dust', x: b.px, y: b.py, size: b.size, life: 0.8 });
  }

  removeBuilding(b) {
    b.dead = true;
    for (let ty = b.y; ty < b.y + b.size; ty++) {
      for (let tx = b.x; tx < b.x + b.size; tx++) {
        const i = ty * this.map.w + tx;
        if (this.buildingGrid[i] === b.id) this.buildingGrid[i] = 0;
      }
    }
    if (b.owner >= 0) {
      for (const item of b.queue) if (item.kind === 'research') this.players[b.owner].researching[item.type] = false;
    }
    b.queue.length = 0;
    this.needsCleanup = true;
    // The oil is still down there.
    if (b.oil > 0 && !b.def.flat) this.addPatch(b.x, b.y, b.oil).seenBy = b.seenBy;
  }

  kill(e, killerOwner = null) {
    if (e.dead) return;
    if (e.kind === 'unit') {
      e.dead = true;
      e.hp = 0;
      if (e.order) e.cancelOrder(this, e.order); // what it was going to build is paid back
      e.dropPlans(this);
      this.release(e, e.tx, e.ty);
      if (e.moving) {
        this.release(e, e.fromX, e.fromY);
        this.release(e, e.toX, e.toY);
      }
      if (this.heroes && e.def.hero) this.message(e.owner, `${e.def.name} has fallen. A ${this.defs(e.owner).buildings.townhall.name} can call for help again.`);
      // Everyone on board goes down with the ship.
      for (const id of e.cargo) {
        const u = this.get(id);
        if (u) this.kill(u, killerOwner);
      }
      e.cargo = [];
      this.needsCleanup = true;
      if (e.hidden) {
        const ship = this.get(e.inside);
        if (ship?.cargo?.includes(e.id)) ship.cargo = ship.cargo.filter((id) => id !== e.id);
        if (e.owner >= 0) this.players[e.owner].stats.unitsLost++;
        if (killerOwner !== null && killerOwner >= 0) this.players[killerOwner].stats.kills++;
        return;
      }
      if (!e.blown) this.addEffect({ type: 'corpse', x: e.x, y: e.y, unitType: e.type, owner: e.owner, facing: e.facing, dirX: e.dirX, dirY: e.dirY, life: 18 });
      if (!e.blown) this.emit({ type: 'sound', name: e.moves === 'sea' ? 'sink' : 'death', x: e.x, y: e.y, owner: e.owner, unit: e.type });
      if (e.owner >= 0 && !e.def.lifetime) this.players[e.owner].stats.unitsLost++;
      if (killerOwner !== null && killerOwner >= 0) this.players[killerOwner].stats.kills++;
      return;
    }
    // Buildings.
    this.removeBuilding(e);
    e.hp = 0;
    if (e.type === 'goldmine') {
      this.addEffect({ type: 'rubble', x: e.px, y: e.py, size: e.size, life: 60 });
      for (const p of this.players) if (e.seenBy & (1 << p.id)) this.message(p.id, 'A gold mine has collapsed.', 'mineEmpty');
      return;
    }
    this.addEffect({ type: 'explosion', x: e.px, y: e.py, size: e.size, owner: e.owner, life: 1.2 });
    this.addEffect({ type: 'rubble', x: e.px, y: e.py, size: e.size, owner: e.owner, life: 60 });
    this.emit({ type: 'sound', name: 'collapse', x: e.px, y: e.py, owner: e.owner });
    if (e.def.wall) return;
    this.players[e.owner].stats.buildingsLost++;
    if (killerOwner !== null && killerOwner >= 0) this.players[killerOwner].stats.razed++;
  }

  harvestTree(x, y, amount) {
    if (!this.map.isTree(x, y)) return 0;
    const i = y * this.map.w + x;
    const take = Math.min(amount, this.map.wood[i]);
    this.map.wood[i] -= take;
    if (this.map.wood[i] <= 0) {
      this.map.set(x, y, T.STUMP);
      this.emit({ type: 'sound', name: 'treefall', x: (x + 0.5) * TILE, y: (y + 0.5) * TILE });
    }
    return take;
  }

  mineGold(mine, amount) {
    const take = Math.min(amount, mine.gold);
    mine.gold -= take;
    if (mine.gold <= 0) this.kill(mine);
    return take;
  }

  pumpOil(rig, amount) {
    const take = Math.min(amount, rig.oil);
    rig.oil -= take;
    if (rig.oil <= 0) {
      this.message(rig.owner, `${rig.def.name} has run dry.`, 'rigEmpty');
      this.kill(rig);
    }
    return take;
  }

  spawnTrained(b, type) {
    let prefX = b.x + Math.floor(b.size / 2);
    let prefY = b.y + b.size;
    if (b.rally) {
      prefX = b.rally.x;
      prefY = b.rally.y;
    }
    const spot = this.findFreeTileAround(b.rect(), prefX, prefY, 3, this.defs(b.owner).units[type].moves);
    if (!spot) return false;
    const u = this.addUnit(type, b.owner, spot.x, spot.y);
    this.players[b.owner].stats.unitsTrained++;
    if (b.rally) {
      const target = b.rally.entity ? this.get(b.rally.entity) : null;
      if (target && !target.dead) {
        const c = this.centerTile(target);
        this.commandSmart([u], c.x, c.y, target);
      } else {
        this.commandSmart([u], b.rally.x, b.rally.y, null);
      }
    }
    this.emit({ type: 'sound', name: 'ready', x: u.x, y: u.y, owner: u.owner, unit: type });
    return true;
  }

  completeKeep(b) {
    b.promote();
    this.message(b.owner, `Your ${b.def.name} is ready.`, 'built');
    this.emit({ type: 'sound', name: 'complete', x: b.px, y: b.py, owner: b.owner });
  }

  completeResearch(owner, type) {
    const p = this.players[owner];
    p.upgrades[type]++;
    p.researching[type] = false;
    this.message(owner, `${this.defs(owner).research[type].name} ${p.upgrades[type]} researched.`, 'researched');
    this.emit({ type: 'sound', name: 'complete', owner });
  }

  // ---- combat --------------------------------------------------------------

  /** A hero's special ability, on the spot (x, y) or around the hero. */
  cast(hero, x, y) {
    const { ability } = hero.def;
    if (!ability || hero.recharge > 0) return false;
    hero.recharge = ability.cooldown;
    hero.attackAnim = 0.3;
    if (ability.damage) hero.showItself();
    const aimed = ability.range !== undefined;
    const cx = aimed ? (x + 0.5) * TILE : hero.x;
    const cy = aimed ? (y + 0.5) * TILE : hero.y;
    const inside = (u) => !u.dead && !u.hidden && length2(u.x - cx, u.y - cy) <= ability.radius * TILE;
    const effect = { guard: 'heal', warcry: 'warcry', powder: 'powder', storm: 'lightning', bloom: 'bloom', volley: 'volley' }[ability.id];
    this.addEffect({ type: effect, x: cx, y: cy, size: ability.radius, life: 1.2 });
    this.emit({ type: 'sound', name: ability.id, x: cx, y: cy, owner: hero.owner });
    if (ability.damage) {
      const stats = { damage: ability.damage, pierce: 0 };
      for (const u of [...this.units]) if (inside(u) && this.isHostile(hero, u)) this.applyHit(u, stats, hero.id, hero.owner);
      for (const b of [...this.buildings]) {
        if (!b.dead && this.isHostile(hero, b) && rectDist(Math.floor(cx / TILE), Math.floor(cy / TILE), b.rect()) < ability.radius) this.applyHit(b, stats, hero.id, hero.owner);
      }
      return true;
    }
    for (const u of this.units) {
      if (!inside(u) || !this.isAlly(hero.owner, u.owner)) continue;
      if (!u.isDuck) u.buff = { kind: ability.id, t: ability.time };
      if (ability.heal) u.hp = Math.min(u.maxHp, u.hp + ability.heal);
    }
    return true;
  }

  // ---- spells ----------------------------------------------------------------

  /** Whether `t` is somebody that this spell can be cast on. */
  spellFits(u, s, t) {
    if (!t || t.dead || t.hidden || t.invincible || t.kind !== 'unit' || t.owner < 0) return false;
    if (s.target === 'friend') {
      if (!this.isAlly(u.owner, t.owner) || t.isDuck) return false;
      return s.heal ? t.hp < t.maxHp && !t.def.siege && t.moves !== 'sea' : t.isMilitary;
    }
    return this.isHostile(u, t) && t.moves === 'land' && !t.def.hero;
  }

  commandSpell(u, id, x, y, target) {
    if (this.refused(u.owner, this.refuseSpell(u, id))) return false;
    const s = SPELLS[id];
    if (s.target === 'ground') target = null;
    else if (!this.spellFits(u, s, target)) return false;
    u.setOrder(this, { type: 'cast', spell: id, x, y, target: target ? target.id : 0 });
    return true;
  }

  /** Whether a spell on the ground does something to `e`. */
  spellTakes(u, s, e) {
    if (e.dead || e.hidden || e.isDuck) return false;
    if (s.friends) return this.isAlly(u.owner, e.owner);
    if (s.buff === 'sleep' && (e.moves !== 'land' || e.def.hero || e.def.siege)) return false;
    return this.isHostile(u, e);
  }

  castSpell(u, id, x, y, target) {
    const s = SPELLS[id];
    u.mana -= s.mana;
    u.recharge = 1;
    u.attackAnim = 0.3;
    if (s.target !== 'friend' && !s.friends) u.showItself();
    const cx = target ? target.x : (x + 0.5) * TILE;
    const cy = target ? target.y : (y + 0.5) * TILE;
    this.addEffect({ type: id, x: cx, y: cy, size: s.radius || 0.6, life: s.buff === 'mire' ? s.time : 1.2 });
    this.emit({ type: 'sound', name: id, x: cx, y: cy, owner: u.owner });
    if (s.summon) {
      for (let i = 0; i < s.count; i++) {
        const spot = this.findFreeTileAround({ x, y, w: 1, h: 1 }, x, y, 3);
        if (spot) this.addUnit(s.summon, u.owner, spot.x, spot.y);
      }
      return;
    }
    if (target) {
      if (s.heal) target.hp = Math.min(target.maxHp, target.hp + s.heal);
      if (s.buff) target.buff = { kind: s.buff, t: s.time };
      return;
    }
    for (const e of [...this.units]) {
      if (length2(e.x - cx, e.y - cy) > s.radius * TILE) continue;
      if (s.damage && !e.dead && !e.hidden && this.isHostile(u, e)) this.applyHit(e, { damage: s.damage, pierce: 0 }, u.id, u.owner);
      if (s.buff && this.spellTakes(u, s, e)) e.buff = { kind: s.buff, t: s.time };
    }
    if (!s.damage) return;
    for (const b of [...this.buildings]) {
      if (!b.dead && this.isHostile(u, b) && rectDist(x, y, b.rect()) < s.radius) this.applyHit(b, { damage: s.damage, pierce: 0 }, u.id, u.owner);
    }
  }

  /**
   * A caster picks a spell of its own accord. People's casters only use those
   * marked `auto`; the computer's use everything they know.
   */
  autoCast(u) {
    const clever = this.players[u.owner].controller !== 'human';
    for (const id of u.def.spells) {
      const s = SPELLS[id];
      if ((!s.auto && !clever) || this.refuseSpell(u, id)) continue;
      const at = this.pickSpellTarget(u, s);
      if (!at || (u.peaceful && s.target !== 'friend')) continue;
      this.castSpell(u, id, at.x, at.y, at.target);
      return true;
    }
    return false;
  }

  pickSpellTarget(u, s) {
    const near = (e, range) => !e.dead && !e.hidden && rectDist(u.tx, u.ty, e.rect()) <= range;
    if (s.target !== 'ground') {
      let best = null;
      let bestScore = 0;
      for (const e of this.units) {
        if (!near(e, s.range) || !this.spellFits(u, s, e)) continue;
        // Bad wounds first; frenzy for whoever is in a fight; ducks out of the strongest.
        let score;
        if (s.heal) score = e.maxHp - e.hp >= Math.min(s.heal, e.maxHp / 3) ? 2 - e.hp / e.maxHp : 0;
        else if (s.target === 'friend') score = !e.buff && !e.def.spells && e.order?.type === 'attack' ? e.def.damage + e.def.pierce : 0;
        else score = !e.buff && e.isMilitary && !e.def.lifetime && e.maxHp >= 55 ? e.hp : 0;
        if (score > bestScore) {
          best = e;
          bestScore = score;
        }
      }
      return best && { x: best.tx, y: best.ty, target: best };
    }
    if (s.friends) return this.pickHideout(u, s);
    // Where the most enemies stand together, or right in front of the first one.
    const foes = this.units.filter((e) => near(e, s.range) && this.isHostile(u, e) && !(s.buff && (e.buff || !this.spellTakes(u, s, e))));
    if (s.summon) {
      const foe = foes.find((e) => e.moves === 'land'); // they have nothing but their hands
      return foe ? { x: foe.tx, y: foe.ty, target: null } : null;
    }
    let best = null;
    let most = 2;
    for (const e of foes) {
      const n = foes.filter((o) => length2(o.x - e.x, o.y - e.y) <= s.radius * TILE).length;
      if (n > most) {
        most = n;
        best = e;
      }
    }
    return best && { x: best.tx, y: best.ty, target: null };
  }

  /** The computer hushes a troop on its way to somebody's town, as long as nobody there has noticed it. */
  pickHideout(u, s) {
    if (u.order?.type !== 'attackMove') return null;
    if (this.units.some((e) => !e.dead && !e.hidden && this.isHostile(u, e) && rectDist(u.tx, u.ty, e.rect()) <= 7)) return null;
    if (!this.buildings.some((b) => !b.dead && !b.def.wall && this.isHostile(u, b) && rectDist(u.tx, u.ty, b.rect()) <= 14)) return null;
    const troop = this.units.filter((e) => !e.buff && e.isMilitary && this.spellTakes(u, s, e) && length2(e.x - u.x, e.y - u.y) <= s.radius * TILE);
    return troop.length >= 4 ? { x: u.tx, y: u.ty, target: null } : null;
  }

  attackStats(src) {
    if (src.kind === 'building') return { damage: src.def.attack.damage, pierce: src.def.attack.pierce };
    const bonus = src.isMilitary ? 2 * this.players[src.owner].upgrades.weapons : 0;
    return { damage: src.def.damage + bonus, pierce: src.def.pierce };
  }

  armorOf(t) {
    if (t.kind === 'building') return t.def.armor;
    if (t.isDuck) return 0;
    const bonus = t.isMilitary && t.owner >= 0 ? 2 * this.players[t.owner].upgrades.armor : 0;
    return t.def.armor + bonus;
  }

  dealDamage(attacker, target) {
    this.applyHit(target, this.attackStats(attacker), attacker.id, attacker.owner);
    this.emit({ type: 'sound', name: target.kind === 'building' ? 'hitBuilding' : 'hit', x: target.x, y: target.y, owner: attacker.owner });
  }

  applyHit(target, stats, attackerId, attackerOwner) {
    if (target.dead || target.invincible) return;
    const base = Math.max(0, stats.damage - this.armorOf(target)) + stats.pierce;
    const guarded = target.buff && target.buff.kind === 'guard' ? 0.5 : 1;
    const might = attackerOwner >= 0 ? this.players[attackerOwner].might / 100 : 1;
    const dmg = Math.max(1, Math.round(base * guarded * might * (0.5 + this.rng() * 0.5)));
    target.hp -= dmg;
    target.flash = 0.12;
    if (target.isAsleep) target.buff = null;
    const px = target.kind === 'building' ? target.px : target.x;
    const py = target.kind === 'building' ? target.py : target.y;
    this.addEffect({ type: 'hit', x: px + (this.rng() - 0.5) * 10, y: py + (this.rng() - 0.5) * 10, life: 0.3 });

    if (target.owner >= 0) {
      const p = this.players[target.owner];
      const c = this.centerTile(target);
      p.lastHit = { time: this.time, x: c.x, y: c.y };
      if (this.time - p.lastAlert > 15) {
        p.lastAlert = this.time;
        this.emit({ type: 'alert', owner: target.owner, x: px, y: py });
        if (target.kind === 'building') this.message(target.owner, 'Your base is under attack!', 'townAttacked');
        else this.message(target.owner, 'Your forces are under attack!', 'troopsAttacked');
      }
    }

    if (target.hp <= 0) {
      this.kill(target, attackerOwner);
      return;
    }
    if (target.kind === 'unit' && !target.order && target.canAttack() && !target.isBomb) {
      const a = this.get(attackerId);
      if (a && !a.dead && !a.hidden && this.isHostile(target, a) && this.canHit(target, a) && this.makesOut(target.owner, a) && this.canReach(target, a.rect(), target.def.range)) {
        const c = this.centerTile(target);
        target.setOrder(this, { type: 'attack', target: a.id, leash: { x: c.x, y: c.y, d: 12 } });
      }
    }
  }

  /** A powder barrow goes off: it is gone, and so is much of what stands around it. Woods and rocks go around `at` too. */
  detonate(u, at = null) {
    const { radius, walls } = u.def.bomb;
    const stats = this.attackStats(u);
    const { x, y, tx, ty, id, owner } = u;
    this.addEffect({ type: 'explosion', kind: 'keg', x, y, size: radius * 1.4, owner, life: 1.2 });
    this.addEffect({ type: 'blast', kind: 'keg', x, y, size: radius + 0.4, owner, life: 0.8 });
    this.emit({ type: 'sound', name: 'keg', x, y, owner });
    u.blown = true;
    this.kill(u);
    for (const e of [...this.units]) {
      if (e.dead || e.hidden || e.moves === 'air' || !this.isHostile(u, e)) continue;
      if (length2(e.x - x, e.y - y) <= (radius + 0.1) * TILE) this.applyHit(e, stats, id, owner);
    }
    for (const b of [...this.buildings]) {
      if (b.dead || !this.isHostile(u, b) || rectDist(tx, ty, b.rect()) > 1) continue;
      this.applyHit(b, { damage: stats.damage * walls, pierce: stats.pierce * walls }, id, owner);
    }
    let fell = false;
    for (const c of at ? [{ x: tx, y: ty }, at] : [{ x: tx, y: ty }]) {
      for (let cy = c.y - 1; cy <= c.y + 1; cy++) {
        for (let cx = c.x - 1; cx <= c.x + 1; cx++) {
          const t = this.map.get(cx, cy);
          if (!this.map.inBounds(cx, cy) || (t !== T.TREE && t !== T.ROCK)) continue;
          this.map.set(cx, cy, t === T.TREE ? T.STUMP : T.DIRT);
          fell = fell || t === T.TREE;
        }
      }
    }
    if (fell) this.emit({ type: 'sound', name: 'treefall', x, y });
  }

  /** Arrows, axes and bolts follow their target; shells fly to a spot and burst. */
  spawnProjectile(src, target, kind) {
    const sx = src.kind === 'building' ? src.px : src.x;
    const sy = src.kind === 'building' ? src.py - 20 : src.y - 6;
    const shot = PROJECTILES[kind];
    let tx = target.kind === 'building' ? target.px : target.x;
    let ty = target.kind === 'building' ? target.py : target.y;
    if (shot.splash && target.moving) {
      // Aim a little ahead of a running target: a straight run gets you hit,
      // a change of direction saves you.
      const lead = Math.min(2.5, length2(tx - sx, ty - sy) / shot.speed) * target.def.speed * TILE;
      const len = length2(target.dirX, target.dirY) || 1;
      tx += (target.dirX / len) * lead;
      ty += (target.dirY / len) * lead;
    }
    this.projectiles.push({
      kind,
      x: sx,
      y: sy,
      sx,
      sy,
      angle: 0,
      target: shot.splash ? 0 : target.id,
      tx,
      ty,
      speed: shot.speed,
      stats: this.attackStats(src),
      owner: src.owner,
      src: src.id,
      dead: false,
    });
    this.emit({ type: 'sound', name: shot.sound, x: sx, y: sy, owner: src.owner });
  }

  updateProjectiles(dt) {
    let landed = false;
    for (const p of this.projectiles) {
      const t = p.target ? this.get(p.target) : null;
      const alive = t && !t.dead && !t.hidden;
      if (alive) {
        p.tx = t.kind === 'building' ? t.px : t.x;
        p.ty = t.kind === 'building' ? t.py : t.y;
      }
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const dist = length2(dx, dy);
      const step = p.speed * dt;
      p.angle = Math.atan2(dy, dx);
      if (dist <= step) {
        p.dead = true;
        landed = true;
        if (PROJECTILES[p.kind].splash) this.burst(p);
        else if (alive) this.applyHit(t, p.stats, p.src, p.owner);
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    }
    if (landed) this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  // A shell lands: everyone hostile nearby is hurt, less so towards the edge.
  burst(p) {
    const radius = PROJECTILES[p.kind].splash * TILE;
    const bx = Math.floor(p.tx / TILE);
    const by = Math.floor(p.ty / TILE);
    const wet = this.map.isSea(bx, by) && !this.unitAt(bx, by) && !this.buildingGrid[by * this.map.w + bx];
    this.addEffect({ type: wet ? 'splash' : 'blast', kind: p.kind, x: p.tx, y: p.ty, size: PROJECTILES[p.kind].splash, life: wet ? 0.8 : 0.6 });
    this.emit({ type: 'sound', name: wet ? 'splash' : 'burst', x: p.tx, y: p.ty });
    for (const u of [...this.units]) {
      if (u.dead || u.hidden || u.moves === 'air' || !this.isHostile(p, u)) continue;
      const d = length2(u.x - p.tx, u.y - p.ty);
      if (d > radius) continue;
      const k = d < radius * 0.5 ? 1 : 0.5;
      this.applyHit(u, { damage: p.stats.damage * k, pierce: p.stats.pierce * k }, p.src, p.owner);
    }
    for (const b of [...this.buildings]) {
      if (b.dead || !this.isHostile(p, b)) continue;
      if (rectDist(bx, by, b.rect()) === 0) this.applyHit(b, p.stats, p.src, p.owner);
    }
  }

  addEffect(e) {
    e.t = 0;
    this.effects.push(e);
  }

  updateEffects(dt) {
    let any = false;
    for (const e of this.effects) {
      e.t += dt;
      if (e.t >= e.life) any = true;
    }
    if (any) this.effects = this.effects.filter((e) => e.t < e.life);
  }

  // ---- commands (shared by the player's input and the AI) -----------------

  ownUnits(units, owner) {
    return units.filter((u) => u && !u.dead && !u.hidden && u.kind === 'unit' && u.owner === owner);
  }

  // Ships and flyers are longer than a tile, so they keep every other one free.
  formationTiles(x, y, n, group) {
    const { moves } = group[0];
    const loose = moves !== 'land';
    const home = moves === 'air' ? 0 : this.map.region(group[0].tx, group[0].ty);
    const w = this.map.w;
    const groupIds = new Set(group.map((u) => u.id));
    let start = null;
    for (let r = 0; r <= (loose ? 24 : 6) && !start; r++) {
      let bestD = Infinity;
      for (let ty = y - r; ty <= y + r; ty++) {
        for (let tx = x - r; tx <= x + r; tx++) {
          if (Math.max(Math.abs(tx - x), Math.abs(ty - y)) !== r || !this.isPassable(tx, ty, moves)) continue;
          if (loose && home && this.map.region(tx, ty) !== home) continue;
          const d = sq(tx - x) + sq(ty - y);
          if (d < bestD) {
            bestD = d;
            start = { x: tx, y: ty };
          }
        }
      }
    }
    if (!start) return [];
    const tiles = [];
    const seen = new Set([start.y * w + start.x]);
    const queue = [start];
    for (let qi = 0; qi < queue.length && tiles.length < n && qi < 600; qi++) {
      const c = queue[qi];
      const occ = this.unitAt(c.x, c.y, moves);
      const spaced = !loose || ((c.x - start.x) % 2 === 0 && (c.y - start.y) % 2 === 0);
      if (spaced && (!occ || groupIds.has(occ.id) || occ.moving)) tiles.push(c);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const nx = c.x + dx;
        const ny = c.y + dy;
        const i = ny * w + nx;
        if (seen.has(i) || !this.isPassable(nx, ny, moves)) continue;
        seen.add(i);
        queue.push({ x: nx, y: ny });
      }
    }
    return tiles;
  }

  commandMove(units, x, y, attackMove = false) {
    if (!units.length) return;
    const kinds = new Set(units.map((u) => u.moves));
    if (kinds.size > 1) {
      for (const k of kinds) this.commandMove(units.filter((u) => u.moves === k), x, y, attackMove);
      return;
    }
    this.sendTo(units, x, y, (u, tx, ty) => ({ type: attackMove ? 'attackMove' : 'move', x: tx, y: ty }));
  }

  /** Back and forth between here and (x, y), attacking whoever turns up. */
  commandPatrol(units, x, y) {
    for (const moves of new Set(units.map((u) => u.moves))) {
      const list = units.filter((u) => u.moves === moves);
      this.sendTo(list, x, y, (u, tx, ty) => ({ type: 'patrol', x: tx, y: ty, ...(this.queueing && u.order ? {} : { backX: u.tx, backY: u.ty }) }));
    }
  }

  /**
   * Where scout `u` should look next: the nearest corner of the map that its player hasn't
   * seen, if possible one that no other scout is on the way to. Null when there is none.
   */
  unseen(u) {
    if (this.players[u.owner]?.controller !== 'human') return null;
    const { map } = this;
    const { explored } = this.fogs[u.owner];
    const others = this.units.filter((o) => o !== u && !o.dead && o.owner === u.owner && o.order?.type === 'explore' && o.order.x !== undefined);
    const CELL = 4;
    let best = null;
    let bestD = Infinity;
    for (let y = CELL / 2; y < map.h; y += CELL) {
      for (let x = CELL / 2; x < map.w; x += CELL) {
        if (explored[y * map.w + x]) continue;
        const d = sq(x - u.tx) + sq(y - u.ty) + (others.some((o) => sq(o.order.x - x) + sq(o.order.y - y) < 144) ? 1e6 : 0);
        if (d < bestD) {
          bestD = d;
          best = { x, y };
        }
      }
    }
    return best;
  }

  /** Gives each unit a place of its own around (x, y), and the order that `make` returns for it. */
  sendTo(units, x, y, make) {
    if (units.length === 1) {
      const [only] = units;
      const [spot] = only.moves === 'sea' ? this.formationTiles(x, y, 1, units) : [];
      only.setOrder(this, spot ? make(only, spot.x, spot.y) : make(only, x, y));
      return;
    }
    const tiles = this.formationTiles(x, y, units.length, units);
    const remaining = [...units];
    for (const t of tiles) {
      let bi = 0;
      let bd = Infinity;
      for (let i = 0; i < remaining.length; i++) {
        const d = sq(remaining[i].tx - t.x) + sq(remaining[i].ty - t.y);
        if (d < bd) {
          bd = d;
          bi = i;
        }
      }
      const [u] = remaining.splice(bi, 1);
      u.setOrder(this, make(u, t.x, t.y));
    }
    for (const u of remaining) u.setOrder(this, make(u, x, y));
  }

  commandAttack(units, target) {
    for (const u of units) {
      if (u.canAttack() && this.canHit(u, target)) u.setOrder(this, { type: 'attack', target: target.id });
      else u.setOrder(this, { type: 'move', target: target.id, range: 1 });
    }
  }

  /**
   * Sends one powder barrow to blow up whatever is at (x, y): the nearest that has
   * nowhere to be yet, so that several clicks send several.
   */
  commandBlast(units, x, y) {
    const free = units.filter((u) => u.isBomb && !(u.order && (u.order.type === 'blast' || u.order.type === 'attack')));
    const list = free.length ? free : units.filter((u) => u.isBomb);
    if (!list.length) return false;
    const far = (u) => sq(u.tx - x) + sq(u.ty - y);
    const u = list.reduce((a, b) => (far(b) < far(a) ? b : a));
    u.setOrder(this, { type: 'blast', ...(this.wallOnTheWay(u, x, y) || { x, y }) });
    return true;
  }

  /**
   * A click on the far side of a wall means the wall, not a long walk around it to
   * the other side: the tree or rock that is in the way, straight ahead, or null.
   */
  wallOnTheWay(u, x, y) {
    const steps = Math.max(Math.abs(x - u.tx), Math.abs(y - u.ty));
    if (steps < 2 || steps > 8) return null;
    const { path, reached } = this.findPath(u, { x, y, w: 1, h: 1 }, 1, false);
    if (!reached || path.length <= steps * 2 + 4) return null;
    for (let i = 1; i <= steps; i++) {
      const at = { x: Math.round(u.tx + ((x - u.tx) * i) / steps), y: Math.round(u.ty + ((y - u.ty) * i) / steps) };
      const t = this.map.get(at.x, at.y);
      if (t === T.TREE || t === T.ROCK) return at;
      if (!this.isPassable(at.x, at.y)) return null;
    }
    return null;
  }

  commandStop(units) {
    for (const u of units) u.setOrder(this, null);
  }

  commandHold(units) {
    for (const u of units) u.setOrder(this, { type: 'hold', target: 0 });
  }

  commandHarvestGold(workers, mine) {
    for (const u of workers) u.setOrder(this, { type: 'harvest', res: 'gold', mine: mine.id, phase: 'toResource' });
  }

  commandHarvestWood(workers, x, y) {
    const taken = new Set();
    for (const u of workers) {
      const tree = this.findTreeNear(x, y, u, null, taken, 10);
      if (!tree) continue;
      taken.add(tree.y * this.map.w + tree.x);
      u.setOrder(this, { type: 'harvest', res: 'wood', tx: tree.x, ty: tree.y, phase: 'toResource' });
    }
  }

  commandHarvestOil(tankers, rig) {
    for (const u of tankers) u.setOrder(this, { type: 'harvest', res: 'oil', mine: rig.id, phase: 'toResource' });
  }

  /** Land units walk to a transport, which comes to meet them if it lies off shore. */
  commandBoard(units, ship) {
    this.queueing = false; // this takes the ship along, whatever it had planned
    const walkers = units.filter((u) => u.moves === 'land' && u !== ship);
    const room = ship.def.cargo - ship.cargo.length;
    if (!walkers.length) return false;
    if (room <= 0) {
      this.message(ship.owner, 'The ship is full.');
      return false;
    }
    walkers.sort((a, b) => rectDist(a.tx, a.ty, ship.rect()) - rectDist(b.tx, b.ty, ship.rect()));
    const going = walkers.slice(0, room);
    const [first] = going;
    const island = this.map.region(first.tx, first.ty);
    for (const u of going) u.setOrder(this, { type: 'board', target: ship.id });
    const ground = this.onFoot(first.tx, first.ty);
    if (this.hasShore(ship.tx, ship.ty, island, ground) && !ship.moving) {
      if (ship.order) ship.setOrder(this, null);
      return true;
    }
    const at = this.findLanding(ship, first.tx, first.ty, island, 40, ground);
    if (at) ship.setOrder(this, { type: 'pickup', x: at.x, y: at.y });
    return true;
  }

  /** Another transport taking people on board, for someone who can't get to theirs. */
  otherFerry(unit, ship) {
    let best = null;
    let bestD = 8;
    for (const s of this.units) {
      if (s === ship || !s.isTransport || s.owner !== unit.owner || s.dead || s.hidden || s.cargo.length >= s.def.cargo) continue;
      const d = rectDist(unit.tx, unit.ty, s.rect());
      if (d >= bestD || !(s.cargo.length || this.units.some((u) => u.order?.type === 'board' && u.order.target === s.id))) continue;
      bestD = d;
      best = s;
    }
    return best;
  }

  /** A transport sails to the shore nearest (x, y) and lands its passengers there. */
  commandUnload(ships, x, y, only = 0) {
    for (const ship of ships) {
      if (!ship.cargo.length) continue;
      const berth = this.berth(ship, x, y);
      if (!berth) {
        this.message(ship.owner, 'No ship can land there.');
        continue;
      }
      // A ship that has something else to do first will look again from where it is by then.
      ship.setOrder(this, { type: 'unload', x, y, only, sail: this.queueing && ship.order ? null : berth.sail, look: this.queueing && !!ship.order });
    }
  }

  /** Where `ship` lands its passengers near a spot: { sail }, a tile or null for right here. Null if nowhere. */
  berth(ship, x, y) {
    if (this.hasShore(ship.tx, ship.ty, this.map.isWalkable(x, y) ? this.map.region(x, y) : 0) && rectDist(x, y, ship.rect()) <= 2) return { sail: null };
    const foot = this.map.isSea(x, y) ? null : this.footing(x, y);
    const ground = foot && this.onFoot(foot.x, foot.y);
    const sail = this.findLanding(ship, x, y, 0, 24, ground) || this.findLanding(ship, x, y);
    return sail && { sail };
  }

  commandCast(hero, x, y) {
    const { ability } = hero.def;
    if (!ability || hero.recharge > 0) return false;
    if (ability.range === undefined) return this.cast(hero, hero.tx, hero.ty);
    hero.setOrder(this, { type: 'cast', x, y });
    return true;
  }

  commandRepair(workers, target) {
    for (const u of workers) if (u !== target) u.setOrder(this, { type: 'repair', target: target.id, phase: 'walking' });
  }

  /** One knock with the hammer. The worker remembers the pennies. False if the owner can't pay. */
  repair(worker, t) {
    const hp = Math.min(REPAIR_HP, t.maxHp - t.hp);
    const owed = worker.owed || (worker.owed = { gold: 0, wood: 0, oil: 0 });
    const bill = {};
    for (const k of ['gold', 'wood', 'oil']) {
      owed[k] += ((t.def.cost[k] || 0) * REPAIR_PRICE * hp) / t.maxHp;
      bill[k] = Math.floor(owed[k]);
    }
    if (this.refused(worker.owner, this.canAfford(worker.owner, bill) ? null : this.affordMessage(worker.owner, bill))) return false;
    this.spend(worker.owner, bill);
    for (const k of ['gold', 'wood', 'oil']) owed[k] -= bill[k];
    t.hp += hp;
    this.emit({ type: 'sound', name: 'build', x: worker.x, y: worker.y, owner: worker.owner });
    return true;
  }

  commandReturn(workers) {
    for (const u of workers) {
      if (!u.carry) continue;
      const last = u.lastHarvest || {};
      u.setOrder(this, { type: 'harvest', res: last.res, mine: last.mine, tx: last.tx, ty: last.ty, phase: 'toDepot' });
    }
  }

  // What ships do on a right-click where land units would do something else.
  smartShips(units, x, y, target, act) {
    const { owner } = units[0];
    if (target && !target.dead) {
      if (target.isTransport && target.owner === owner) {
        const walkers = units.filter((u) => u.moves === 'land');
        if (walkers.length) return act && this.commandBoard(walkers, target), 'board';
      }
      const tankers = units.filter((u) => u.isTanker);
      if (tankers.length && target.type === 'oilplatform' && target.owner === owner) {
        return act && this.commandHarvestOil(tankers, target), 'harvest';
      }
      if (tankers.length && target.type === 'oilpatch') {
        return act && this.commandBuild(tankers[0], 'oilplatform', target.x, target.y), 'harvest';
      }
      return null;
    }
    const loaded = units.filter((u) => u.isTransport && u.cargo.length);
    if (loaded.length && this.map.isWalkable(x, y)) {
      if (act) {
        this.commandUnload(loaded, x, y);
        this.commandMove(units.filter((u) => !loaded.includes(u)), x, y);
      }
      return 'unload';
    }
    return null;
  }

  /** What a right-click will turn into: 'attack', 'harvest', 'repair', 'board', 'unload' or 'move'. */
  smartKind(units, x, y, target) {
    const workers = units.filter((u) => u.isWorker || u.isTanker);
    const ships = this.smartShips(units, x, y, target, false);
    if (ships) return ships;
    if (target && !target.dead) {
      if (this.isHostile(units[0], target)) return 'attack';
      if (target.type === 'goldmine') return workers.length ? 'harvest' : 'move';
      const depot = target.kind === 'building' && target.owner === units[0].owner && !target.constructing && target.def.depot;
      if (depot && workers.some((u) => u.carry && depot.includes(u.carry.type))) return 'harvest';
      return units.some((u) => u.isWorker) && this.canRepair(units[0].owner, target) ? 'repair' : 'move';
    }
    return this.map.isTree(x, y) && workers.length ? 'harvest' : 'move';
  }

  // Right-click behaviour: decide what to do from what was clicked.
  commandSmart(units, x, y, target) {
    if (!units.length) return null;
    const owner = units[0].owner;
    const workers = units.filter((u) => u.isWorker);
    const others = units.filter((u) => !u.isWorker);
    const ships = this.smartShips(units, x, y, target, true);
    if (ships) return ships;
    if (target && !target.dead) {
      if (this.isHostile(units[0], target)) {
        this.commandAttack(units, target);
        return 'attack';
      }
      if (target.type === 'goldmine') {
        this.commandHarvestGold(workers, target);
        this.commandMove(others, x, y);
        return workers.length ? 'harvest' : 'move';
      }
      const depot = target.kind === 'building' && target.owner === owner && !target.constructing ? target.def.depot : null;
      const carriers = depot ? units.filter((u) => u.carry && depot.includes(u.carry.type)) : [];
      this.commandReturn(carriers);
      const menders = this.canRepair(owner, target) ? workers.filter((u) => !carriers.includes(u)) : [];
      this.commandRepair(menders, target);
      for (const u of units) {
        if (u !== target && !carriers.includes(u) && !menders.includes(u)) u.setOrder(this, { type: 'move', target: target.id, range: 1 });
      }
      return carriers.length ? 'harvest' : menders.length ? 'repair' : 'move';
    }
    if (this.map.isTree(x, y) && workers.length) {
      this.commandHarvestWood(workers, x, y);
      this.commandMove(others, x, y);
      return 'harvest';
    }
    this.commandMove(units, x, y);
    return 'move';
  }

  // The refuse... methods say why an order can't be carried out, as [message,
  // herald's cue], or null if it can. They change nothing, so the controller
  // also asks them before sending an order.

  refuseBuild(unit, type, x, y) {
    const { owner } = unit;
    const { buildings } = this.defs(owner);
    const def = buildings[type];
    const builder = def && def.site === 'oil' ? unit.isTanker : unit.isWorker;
    if (!builder || def.neutral || def.special) return ["Can't build that."];
    if (this.players[owner].locked.includes(type)) return ['Not available on this map.'];
    const missing = this.requires(owner, def.requires);
    if (missing) return [missing];
    if (!this.canAfford(owner, def.cost)) return this.affordMessage(owner, def.cost);
    const check = this.canPlace(type, owner, x, y, unit);
    return check.ok || check.reason === 'units' ? null : [check.message];
  }

  refuseTrain(b, type) {
    const { owner } = b;
    const { units, buildings } = this.defs(owner);
    const def = units[type];
    if (b.dead || b.constructing || !def || !this.trains(b).includes(type)) return ["Can't train that here."];
    if (this.players[owner].locked.includes(type)) return ['Not available on this map.'];
    const missing = this.requires(owner, def.requires);
    if (missing) return [missing];
    const here = def.hero && this.heroHere(owner, type);
    if (here) return [here];
    if (b.queue.length >= MAX_QUEUE) return ['The training queue is full.'];
    const p = this.players[owner];
    if (p.food + def.food > p.foodCap) {
      return p.foodCap >= MAX_FOOD ? ['Food limit reached.'] : [`Not enough food. Build more ${buildings.farm.name}s.`, 'needFood'];
    }
    return this.canAfford(owner, def.cost) ? null : this.affordMessage(owner, def.cost);
  }

  /** Why a hero can't be called just now, or null. There is only one of each. */
  heroHere(owner, type) {
    const { name } = this.defs(owner).units[type];
    if (this.units.some((u) => !u.dead && u.owner === owner && u.type === type)) return `${name} is already with you.`;
    return this.buildings.some((b) => !b.dead && b.owner === owner && b.queue.some((q) => q.type === type)) ? `${name} is on the way.` : null;
  }

  refuseResearch(b, type) {
    const { owner } = b;
    const def = this.defs(owner).research[type];
    if (b.dead || b.constructing || !def || !b.def.research || !b.def.research.includes(type)) return ["Can't research that here."];
    const p = this.players[owner];
    const level = p.upgrades[type];
    if (p.researching[type]) return ['Already being researched.'];
    if (level >= def.levels.length) return ['Already fully upgraded.'];
    if (b.queue.length >= MAX_QUEUE) return ['The queue is full.'];
    return this.canAfford(owner, def.levels[level]) ? null : this.affordMessage(owner, def.levels[level]);
  }

  /** Whether this map doesn't let a player turn this building into a better one. */
  keepLocked(b) {
    const { locked } = this.players[b.owner];
    return b.type === 'townhall' ? locked.includes('sanctum') : b.def.keep.requires.some((r) => locked.includes(r));
  }

  refuseKeep(b) {
    const { owner } = b;
    const { keep } = b.def;
    if (b.dead || b.constructing || !keep) return ["Can't do that here."];
    if (this.keepLocked(b)) return ['Not available on this map.'];
    const missing = this.requires(owner, keep.requires);
    if (missing) return [missing];
    if (b.queue.some((q) => q.kind === 'keep')) return ['Already being built.'];
    if (b.queue.length >= MAX_QUEUE) return ['The queue is full.'];
    return this.canAfford(owner, keep.cost) ? null : this.affordMessage(owner, keep.cost);
  }

  /** Why a caster can't cast this spell now, or null. */
  refuseSpell(u, id) {
    const s = SPELLS[id];
    if (!s || !u.def.spells?.includes(id)) return ["Can't cast that."];
    if (u.isDuck) return ['Ducks can only quack.'];
    if ((s.lore || 0) > this.players[u.owner].upgrades.lore) return [`Not learned yet. Research ${this.defs(u.owner).research.lore.name} first.`];
    return u.mana >= s.mana ? null : ['Not enough mana.'];
  }

  /** The sea takes a stretch of land, with everyone and everything on it. */
  flood(r) {
    const { map } = this;
    const wet = (x, y) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
    for (const u of [...this.units]) if (!u.dead && !u.hidden && u.moves === 'land' && (wet(u.tx, u.ty) || (u.moving && wet(u.toX, u.toY)))) this.kill(u);
    for (const b of [...this.buildings]) {
      if (b.dead || b.def.site || b.def.flat || rectRectDist(r, b.rect()) !== 0) continue;
      for (const u of [...this.units]) if (!u.dead && u.hidden && u.inside === b.id) this.kill(u);
      this.kill(b);
    }
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (!map.isSea(x, y)) map.set(x, y, T.WATER);
    this.addEffect({ type: 'flood', x: (r.x + r.w / 2) * TILE, y: (r.y + r.h / 2) * TILE, size: Math.max(r.w, r.h) / 2, life: 1.6 });
    this.emit({ type: 'sound', name: 'flood', x: (r.x + r.w / 2) * TILE, y: (r.y + r.h / 2) * TILE });
  }

  // Tells the player and returns true if the order was refused.
  refused(owner, why) {
    if (why) this.message(owner, ...why);
    return !!why;
  }

  commandBuild(unit, type, x, y) {
    const { owner } = unit;
    if (this.refused(owner, this.refuseBuild(unit, type, x, y))) return false;
    this.spend(owner, this.defs(owner).buildings[type].cost);
    unit.setOrder(this, { type: 'build', btype: type, x, y, paid: true });
    return true;
  }

  train(b, type) {
    const { owner } = b;
    if (this.refused(owner, this.refuseTrain(b, type))) return false;
    const def = this.defs(owner).units[type];
    this.spend(owner, def.cost);
    b.queue.push({ kind: 'unit', type, time: def.time, elapsed: 0 });
    this.players[owner].food += def.food;
    return true;
  }

  research(b, type) {
    const { owner } = b;
    if (this.refused(owner, this.refuseResearch(b, type))) return false;
    const p = this.players[owner];
    const cost = this.defs(owner).research[type].levels[p.upgrades[type]];
    this.spend(owner, cost);
    b.queue.push({ kind: 'research', type, time: cost.time, elapsed: 0, cost });
    p.researching[type] = true;
    return true;
  }

  refuseTrade(b, res, buy = false) {
    if (b.type !== 'townhall' || !b.complete) return ['Only a finished town hall trades.'];
    if (buy) {
      const cost = { gold: TRADE.price[res] };
      return this.canAfford(b.owner, cost) ? null : this.affordMessage(b.owner, cost);
    }
    return this.players[b.owner][res] < TRADE.lot ? [`Not enough ${res === 'wood' ? 'lumber' : 'oil'} to sell.`] : null;
  }

  /** Sells a lot of lumber or oil to the town hall, or buys one from it. */
  trade(b, res, buy = false) {
    if (this.refused(b.owner, this.refuseTrade(b, res, buy))) return false;
    const p = this.players[b.owner];
    p[res] += buy ? TRADE.lot : -TRADE.lot;
    p.gold += buy ? -TRADE.price[res] : TRADE.gold[res];
    this.emit({ type: 'sound', name: 'gold', x: b.px, y: b.py, owner: b.owner });
    return true;
  }

  /** Starts turning a town hall into a keep, or a tower into one with a gun. */
  startKeep(b) {
    if (this.refused(b.owner, this.refuseKeep(b))) return false;
    const { cost, time } = b.def.keep;
    this.spend(b.owner, cost);
    b.queue.push({ kind: 'keep', type: 'keep', time, elapsed: 0, cost });
    return true;
  }

  cancelQueueItem(b, index = b.queue.length - 1) {
    if (index < 0 || index >= b.queue.length) return;
    const [item] = b.queue.splice(index, 1);
    if (item.kind === 'unit') {
      this.refund(b.owner, this.defs(b.owner).units[item.type].cost);
    } else {
      this.refund(b.owner, item.cost);
      if (item.kind === 'research') this.players[b.owner].researching[item.type] = false;
    }
    this.updatePlayers();
  }

  setRally(b, x, y, target) {
    b.rally = { x, y, entity: target && target !== b ? target.id : 0 };
  }

  // ---- main loop -------------------------------------------------------------

  emit(e) {
    this.events.push(e);
  }

  /** Tells one player something; `cue` names the herald's line for it. */
  message(owner, text, cue = '') {
    if (text && this.players[owner].controller !== 'ai') this.emit({ type: 'message', owner, text, cue });
  }

  updatePlayers() {
    for (const p of this.players) {
      p.food = 0;
      p.foodCap = 0;
      p.unitCount = 0;
      p.buildingCount = 0;
    }
    for (const u of this.units) {
      if (u.dead || u.owner < 0) continue;
      const p = this.players[u.owner];
      p.food += u.def.food;
      p.unitCount++;
    }
    for (const b of this.buildings) {
      if (b.dead || b.owner < 0) continue;
      const p = this.players[b.owner];
      if (!b.def.wall) p.buildingCount++;
      if (!b.constructing && b.def.food) p.foodCap += b.def.food;
      for (const q of b.queue) if (q.kind === 'unit') p.food += this.defs(b.owner).units[q.type].food;
    }
    for (const p of this.players) p.foodCap = Math.min(MAX_FOOD, p.foodCap);
  }

  cleanup() {
    if (!this.needsCleanup) return;
    this.needsCleanup = false;
    for (const u of this.units) if (u.dead) this.entities.delete(u.id);
    for (const b of this.buildings) if (b.dead) this.entities.delete(b.id);
    this.units = this.units.filter((u) => !u.dead);
    this.buildings = this.buildings.filter((b) => !b.dead);
  }

  checkVictory() {
    if (this.winner !== null) return;
    if (!this.elimination) return;
    const alive = this.players.map(() => false);
    const afloat = this.players.map(() => false);
    // Tankers, empty ferries, platforms and scouts can't keep a lost war going.
    for (const u of this.units) {
      if (u.dead || u.owner < 0 || u.isTanker || u.isTransport || u.def.scout) continue;
      (u.moves === 'sea' ? afloat : alive)[u.owner] = true;
    }
    for (const b of this.buildings) if (!b.dead && b.owner >= 0 && b.def.site !== 'oil' && !b.def.wall) alive[b.owner] = true;
    const holding = new Set(this.players.filter((p) => alive[p.id]).map((p) => p.team));
    for (const p of this.players) {
      if (p.defeated) continue;
      if (alive[p.id]) {
        p.ashore = true;
        p.adrift = 0;
      } else if (afloat[p.id] && holding.has(p.team)) p.adrift = 0; // the fleet still has friends ashore
      else if (!afloat[p.id] || (p.adrift && this.time >= p.adrift)) this.defeat(p.id);
      else if (p.ashore && !p.adrift) {
        // Warships whose home is gone fight on for a while, but nobody has to hunt the last
        // one down on a lake of its own. A fleet that never had a home may sail on.
        p.adrift = this.time + ADRIFT;
        this.emit({ type: 'adrift', owner: p.id });
      }
    }
    const teams = new Set(this.players.filter((p) => !p.defeated).map((p) => p.team));
    if (teams.size <= 1) this.endGame(teams.size ? [...teams][0] : -1);
  }

  /** Shows a spot to a player's allies. Those who are computers go there. */
  point(owner, x, y) {
    const p = this.players[owner];
    if (this.time < (p.pointAgain || 0)) return false;
    p.pointAgain = this.time + 1;
    this.emit({ type: 'point', owner, x: (x + 0.5) * TILE, y: (y + 0.5) * TILE });
    for (const ai of this.ai) if (ai.owner !== owner && this.isAlly(ai.owner, owner)) ai.answer(owner, x, y);
    return true;
  }

  /** Takes a player out of the game, along with everything they still own. */
  defeat(owner) {
    const p = this.players[owner];
    if (p.defeated || this.winner !== null) return;
    p.defeated = true;
    for (const e of [...this.units, ...this.buildings]) if (e.owner === owner && !e.dead) this.kill(e);
    this.ai = this.ai.filter((a) => a.owner !== owner);
    if (this.players.length > 2) this.emit({ type: 'defeated', owner });
    // Scripted maps decide who wins, but with nobody left to play, it's over.
    if (!this.elimination && !this.players.some((q) => q.controller === 'human' && !q.defeated)) {
      this.endGame(this.players.find((q) => !q.defeated && q.team !== p.team)?.team ?? -1);
    }
  }

  endGame(team) {
    if (this.winner !== null) return;
    this.winner = team;
    this.emit({ type: 'gameOver', winner: team });
  }

  // A player with no buildings left has nowhere to hide: their units are revealed.
  isExposed(owner) {
    return owner >= 0 && this.elimination && this.players[owner].buildingCount === 0;
  }

  /** How a player stands: the price of all their soldiers and ships, and everything gathered so far. */
  standing(owner) {
    const { goldMined, woodHarvested, oilPumped } = this.players[owner].stats;
    let army = 0;
    for (const u of this.units) {
      if (u.dead || u.owner !== owner || u.isWorker || u.isTanker) continue;
      const { cost } = u.def;
      army += cost.gold + cost.wood + (cost.oil || 0);
    }
    return { army, riches: goldMined + woodHarvested + oilPumped };
  }

  keepHistory() {
    if (this.winner !== null) return;
    for (const p of this.players) {
      const now = this.standing(p.id);
      p.history.army.push(now.army);
      p.history.riches.push(now.riches);
    }
  }

  update(dt) {
    this.time += dt;
    this.tick++;
    this.deadEnd = { key: '' }; // see findPath; must not outlive the tick, saved games don't know it
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      if (!u.dead) u.update(this, dt);
    }
    this.deadEnd = null;
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      if (!b.dead) b.update(this, dt);
    }
    this.updateProjectiles(dt);
    this.updateEffects(dt);
    this.cleanup();
    this.updatePlayers();
    for (const ai of this.ai) ai.update(dt);
    if (this.triggers) this.triggers.update();
    if (this.tick % 12 === 6) this.spotConcealed();
    if (this.tick % 12 === 0) this.updateFog();
    if (this.tick % 30 === 0) this.checkVictory();
    if (this.tick % (HISTORY_EVERY * 60) === 0) this.keepHistory();
    this.recorder?.ticked(this);
  }
}
