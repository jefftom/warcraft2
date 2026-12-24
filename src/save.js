// Saving and loading. A saved game is plain JSON holding the entire state of
// the simulation, down to the random number generator, so a loaded game
// continues exactly as the original would have. Network games use the same
// snapshot to bring a player back in step.

import { SEASONS } from './config.js';
import { Game, Player } from './game.js';
import { GameMap } from './map.js';
import { Unit } from './unit.js';
import { Building } from './building.js';
import { AIController } from './ai.js';
import { Triggers } from './triggers.js';
import { packBytes, unpackBytes } from './pack.js';

export const SAVE_VERSION = 3;

// ---- packing ---------------------------------------------------------------

const packGrid = (grid) => {
  const out = [];
  grid.forEach((id, i) => id && out.push(i, id));
  return out;
};

const unpackGrid = (list, grid) => {
  for (let i = 0; i < list.length; i += 2) grid[list[i]] = list[i + 1];
};

const strip = (e) => {
  const { def, ...rest } = e;
  return rest;
};

// ---- whole games -------------------------------------------------------------

/** The complete state of a game as a plain object, ready for JSON.stringify. */
export function saveGame(game) {
  const { map } = game;
  return {
    version: SAVE_VERSION,
    seed: game.seed,
    difficulty: game.difficulty,
    rng: game.rng.state,
    time: game.time,
    tick: game.tick,
    nextId: game.nextId,
    elimination: game.elimination,
    heroes: game.heroes,
    winner: game.winner,
    revealMap: game.revealMap,
    localPlayer: game.localPlayer,
    needsCleanup: game.needsCleanup,
    map: { w: map.w, h: map.h, season: map.season, tiles: packBytes(map.tiles), wood: packBytes(map.wood), variant: packBytes(map.variant) },
    players: game.players.map((p) => ({ ...p })),
    units: game.units.map(strip),
    buildings: game.buildings.map(strip),
    unitGrid: packGrid(game.unitGrid),
    airGrid: packGrid(game.airGrid),
    projectiles: game.projectiles,
    effects: game.effects,
    fogs: game.fogs.map((f) => packBytes(f.explored)),
    ai: game.ai.map((a) => a.save()),
    triggers: game.triggers ? game.triggers.save() : null,
  };
}

// Snapshots also come from other people, as replays or from the host of a
// network game. Units, buildings and players (but for what they are called) hold
// nothing but numbers, flags and names from config.js, so nothing else may get in:
// the page shows some of it as it is.
const plain = (x) => (typeof x === 'string' ? /^[\w ,.:-]*$/.test(x) : !x || typeof x !== 'object' || Object.entries(x).every(([k, v]) => plain(k) && plain(v)));

/** Rebuilds a game from saveGame()'s output (after a trip through JSON or not). */
export function loadGame(data) {
  if (!data || data.version !== SAVE_VERSION) throw new Error('This saved game comes from another version of the game.');
  // A copy, so the running game never writes into the saved one.
  const s = JSON.parse(JSON.stringify(data));
  if (!plain(s.units) || !plain(s.buildings) || !s.players.every(({ name, ...rest }) => typeof name === 'string' && plain(rest))) throw new Error('This saved game is damaged.');
  const game = new Game({ seed: s.seed, difficulty: s.difficulty, revealMap: s.revealMap, localPlayer: s.localPlayer, restoring: true });
  game.rng.state = s.rng;
  for (const k of ['time', 'tick', 'nextId', 'elimination', 'winner', 'needsCleanup', 'projectiles', 'effects']) game[k] = s[k];
  game.heroes = !!s.heroes;
  game.players = s.players.map((p) => Object.assign(new Player(p.id, p), p));

  const { w, h } = s.map;
  const map = new GameMap(w, h);
  if (Object.hasOwn(SEASONS, s.map.season)) map.season = s.map.season;
  map.tiles = unpackBytes(s.map.tiles, w * h);
  map.wood = unpackBytes(s.map.wood, w * h);
  map.variant = unpackBytes(s.map.variant, w * h);
  game.setMap(map);

  const revive = (Type, e) => Object.assign(Type === Unit ? new Unit(e.id, e.type, e.owner, e.tx, e.ty, e.faction) : new Building(e.id, e.type, e.owner, e.x, e.y, e.faction), e);
  game.units = s.units.map((e) => revive(Unit, e));
  game.buildings = s.buildings.map((e) => {
    const b = revive(Building, e);
    if (b.tier === 2) b.def = b.def.keep;
    return b;
  });
  for (const e of [...game.units, ...game.buildings]) game.entities.set(e.id, e);
  unpackGrid(s.unitGrid, game.unitGrid);
  unpackGrid(s.airGrid, game.airGrid);
  for (const b of game.buildings) {
    if (b.dead || b.def.flat) continue;
    for (let y = b.y; y < b.y + b.size; y++) for (let x = b.x; x < b.x + b.size; x++) game.buildingGrid[y * w + x] = b.id;
  }
  s.fogs.forEach((f, i) => {
    game.fogs[i].explored = unpackBytes(f, w * h);
  });
  game.ai = s.ai.map((a) => AIController.load(game, a));
  if (s.triggers) game.triggers = Triggers.load(game, s.triggers);

  // Refreshes what is visible now without touching anything the rules read.
  const seen = game.buildings.map((b) => b.seenBy);
  game.updateFog();
  game.buildings.forEach((b, i) => {
    b.seenBy = seen[i];
  });
  s.fogs.forEach((f, i) => {
    if (!game.revealMap) game.fogs[i].explored = unpackBytes(f, w * h);
  });
  return game;
}

// ---- checksum -------------------------------------------------------------------

const f64 = new Float64Array(1);
const u32 = new Uint32Array(f64.buffer);

/** One number for the state of a game; network players compare it to stay in step. */
export function checksum(game) {
  let h = 0x811c9dc5;
  const add = (x) => {
    f64[0] = x;
    h = Math.imul(h ^ u32[0], 0x01000193);
    h = Math.imul(h ^ u32[1], 0x01000193);
    h ^= h >>> 15;
  };
  add(game.tick);
  add(game.rng.state);
  add(game.nextId);
  for (const p of game.players) {
    add(p.gold);
    add(p.wood);
    add(p.oil);
    add(p.food);
  }
  for (const u of game.units) {
    add(u.id);
    add(u.owner);
    add(u.hp);
    add(u.x);
    add(u.y);
    add(u.cooldown);
    add(u.mana);
  }
  for (const b of game.buildings) {
    add(b.id);
    add(b.hp);
    add(b.gold);
    add(b.oil);
    add(b.progress);
  }
  for (const p of game.projectiles) {
    add(p.x);
    add(p.y);
  }
  return h >>> 0;
}
