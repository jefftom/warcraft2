// Hand-made maps. A scenario is one JSON object:
//   format, name, description
//   size         tiles along each side (maps are square)
//   season       what it looks like: summer (if left out), winter or wastes
//   tiles        terrain, packed by pack.js
//   players      1 to 5, people in the first four places, of { name, faction, team, controller, difficulty, gold, wood, oil, optional, locked, calm }
//                controller: human, ai, or idle (nobody plays it, but its towers shoot)
//                locked: units and buildings it can't have ('sanctum' also means no keep); calm: seconds before a computer player's first attack
//   entities     { type, owner (-1 for neutral), x, y, invincible, hold, peaceful, gold, oil, grown }
//                grown: a keep instead of a town hall, a tower with its gun
//   regions      { name, x, y, w, h } rectangles for the triggers
//   triggers     see triggers.js
//   elimination  whether a player with nothing left has lost
//   reveal       no fog of war
//   score        { counter, label } of the trigger counter that says how well it went; the best is remembered

import { T, NEUTRAL, MAX_PEOPLE, MAX_PLAYERS, MINE_GOLD, PATCH_OIL, FACTIONS, DIFFICULTY, UNITS, BUILDINGS, SEASONS, TREE_WOOD } from './config.js';
import { GameMap } from './map.js';
import { ACTIONS, CONDITIONS, OPS, speaker, Triggers } from './triggers.js';
import { packBytes, unpackBytes } from './pack.js';

export const SCENARIO_FORMAT = 1;
export const SIZES = [32, 48, 64, 80, 96, 128];
const MAX = { entities: 1500, regions: 200, triggers: 300, parts: 40 };

/** Fills a fresh Game (players already made) from a checked scenario. */
export function buildScenario(game, s) {
  const map = new GameMap(s.size, s.size);
  map.season = s.season;
  map.tiles = unpackBytes(s.tiles, s.size * s.size);
  for (let i = 0; i < map.tiles.length; i++) {
    map.wood[i] = map.tiles[i] === T.TREE ? TREE_WOOD : 0;
    map.variant[i] = Math.floor(game.rng() * 256);
  }
  game.setMap(map);
  game.elimination = s.elimination !== false;
  if (s.reveal) game.revealMap = true;
  // Nobody took this seat: its units stay off the map.
  for (const p of game.players) if (p.controller === 'none') p.defeated = true;

  for (const e of s.entities) {
    if (e.owner !== NEUTRAL && game.players[e.owner].defeated) continue;
    if (UNITS[e.type]) {
      const { moves } = UNITS[e.type];
      if (!game.isPassable(e.x, e.y, moves) || game.unitAt(e.x, e.y, moves)) continue;
      const u = game.addUnit(e.type, e.owner, e.x, e.y);
      if (e.invincible) u.invincible = true;
      if (e.peaceful) u.peaceful = true;
      if (e.hold) u.setOrder(game, { type: 'hold', target: 0 });
    } else {
      if (!canHold(map, game, e)) continue;
      const b = game.addBuilding(e.type, e.owner, e.x, e.y);
      if (e.grown) b.promote();
      if (e.invincible) b.invincible = true;
      if (e.type === 'goldmine') b.gold = e.gold ?? MINE_GOLD;
      if (OILY.includes(e.type)) b.oil = e.oil ?? PATCH_OIL;
    }
  }
  game.triggers = new Triggers(game, { triggers: s.triggers, regions: s.regions, score: s.score });
}

const OILY = ['oilpatch', 'oilplatform'];

function canHold(map, game, e) {
  const { size, site } = BUILDINGS[e.type];
  const fits = (x, y) => (OILY.includes(e.type) ? game.isPassable(x, y, 'sea') : game.isPassable(x, y) || (site === 'shore' && game.isPassable(x, y, 'sea')));
  for (let y = e.y; y < e.y + size; y++) for (let x = e.x; x < e.x + size; x++) if (!fits(x, y)) return false;
  return true;
}

// ---- checking -----------------------------------------------------------------

const text = (v, max, fallback = '') => (typeof v === 'string' ? v.slice(0, max) : fallback);
const int = (v, lo, hi, fallback) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : fallback);
const list = (v, max) => (Array.isArray(v) ? v.slice(0, max).filter((x) => x && typeof x === 'object') : []);

function part(kinds, c, players, regions, problems, where) {
  if (!Object.hasOwn(kinds, c.type)) {
    problems.push(`${where}: "${text(String(c.type), 30)}" is not something this game knows.`);
    return null;
  }
  const out = { type: c.type };
  for (const [key, kind] of Object.entries(kinds[c.type].fields)) {
    const v = c[key];
    if (kind === 'number') out[key] = Number.isFinite(v) ? Math.min(1e6, Math.max(-1e6, v)) : 0;
    else if (kind === 'whole') out[key] = int(v, -1e6, 1e6, 0);
    else if (kind === 'text') out[key] = text(v, 300);
    else if (kind === 'name') out[key] = text(v, 40, 'counter') || 'counter';
    else if (kind === 'flag') out[key] = !!v;
    else if (kind === 'res') out[key] = ['gold', 'wood', 'oil'].includes(v) ? v : 'gold';
    else if (kind === 'who') out[key] = speaker(v);
    else if (kind === 'clip') out[key] = text(v, 40).replace(/[^a-z0-9_]/g, '');
    else if (kind === 'op') out[key] = Object.hasOwn(OPS, v) ? v : '>=';
    else if (kind === 'owner') out[key] = v === 'me' ? 'me' : int(v, 0, players - 1, 0);
    else if (kind === 'to') out[key] = v === 'me' || v === 'all' ? v : int(v, 0, players - 1, 0);
    else if (kind === 'unit') out[key] = Object.hasOwn(UNITS, v) || v === 'any' ? v : 'any';
    else if (kind === 'type') out[key] = Object.hasOwn(UNITS, v) || Object.hasOwn(BUILDINGS, v) || ['units', 'buildings'].includes(v) ? v : 'any';
    else if (kind === 'region') {
      out[key] = text(v, 40);
      const fits = regions.some((r) => r.name === out[key] || r.name === out[key].replace('{p}', '1'));
      if (!fits) problems.push(`${where}: there is no region called "${out[key]}".`);
    }
  }
  if (c.type === 'every' || c.type === 'countdown') if ('seconds' in out) out.seconds = Math.max(0.1, out.seconds);
  return out;
}

/**
 * Checks and tidies a scenario from a file, the editor or another player.
 * Throws if it can't be played at all; returns { scenario, problems } where
 * problems are things its author should know about. The editor also takes maps
 * that nobody can play yet.
 */
export function checkScenario(raw, { unfinished = false } = {}) {
  if (!raw || typeof raw !== 'object' || raw.format !== SCENARIO_FORMAT) throw new Error('This is not a Kingdoms of Plastic map.');
  if (!SIZES.includes(raw.size)) throw new Error('The map has a size this game does not support.');
  const problems = [];
  const tiles = unpackBytes(raw.tiles, raw.size * raw.size);
  if (tiles.some((t) => t > T.DIRT)) throw new Error('The map has terrain this game does not know.');

  const players = list(raw.players, MAX_PLAYERS).map((p, i) => ({
    name: text(p.name, 24, `Player ${i + 1}`),
    faction: Object.hasOwn(FACTIONS, p.faction) ? p.faction : 'human',
    team: int(p.team, 0, MAX_PLAYERS - 1, i),
    controller: ['human', 'ai', 'idle'].includes(p.controller) && (i < MAX_PEOPLE || p.controller !== 'human') ? p.controller : i < MAX_PEOPLE ? 'human' : 'idle',
    difficulty: Object.hasOwn(DIFFICULTY, p.difficulty) ? p.difficulty : 'normal',
    gold: int(p.gold, 0, 100000, 0),
    wood: int(p.wood, 0, 100000, 0),
    oil: int(p.oil, 0, 100000, 0),
    locked: Array.isArray(p.locked) ? p.locked.filter((t) => Object.hasOwn(UNITS, t) || Object.hasOwn(BUILDINGS, t)).slice(0, 40) : [],
    calm: int(p.calm, 0, 7200, 0),
    optional: !!p.optional,
  }));
  if (!players.some((p) => p.controller === 'human')) {
    const missing = 'The map needs at least one player that a person can play.';
    if (!unfinished) throw new Error(missing);
    problems.push(missing);
  }

  const entities = [];
  for (const e of list(raw.entities, MAX.entities)) {
    const isUnit = Object.hasOwn(UNITS, e.type);
    if (!isUnit && !Object.hasOwn(BUILDINGS, e.type)) continue;
    const size = isUnit ? 1 : BUILDINGS[e.type].size;
    const owner = !isUnit && BUILDINGS[e.type].neutral ? NEUTRAL : int(e.owner, 0, players.length - 1, 0);
    if (!Number.isInteger(e.x) || !Number.isInteger(e.y) || e.x < 0 || e.y < 0 || e.x + size > raw.size || e.y + size > raw.size) continue;
    const out = { type: e.type, owner, x: e.x, y: e.y };
    if (e.invincible) out.invincible = true;
    if (e.hold && isUnit) out.hold = true;
    if (e.peaceful && isUnit) out.peaceful = true;
    if (e.grown && !isUnit && BUILDINGS[e.type].keep) out.grown = true;
    if (e.type === 'goldmine') out.gold = int(e.gold, 10, 1000000, MINE_GOLD);
    if (OILY.includes(e.type)) out.oil = int(e.oil, 10, 1000000, PATCH_OIL);
    entities.push(out);
  }

  const regions = list(raw.regions, MAX.regions).map((r, i) => {
    const x = int(r.x, 0, raw.size - 1, 0);
    const y = int(r.y, 0, raw.size - 1, 0);
    return { name: text(r.name, 40, `region ${i + 1}`), x, y, w: int(r.w, 1, raw.size - x, 1), h: int(r.h, 1, raw.size - y, 1) };
  });
  const triggers = list(raw.triggers, MAX.triggers).map((t, i) => {
    const name = text(t.name, 60, `Trigger ${i + 1}`);
    const parts = (kinds, v) => list(v, MAX.parts).map((c) => part(kinds, c, players.length, regions, problems, name)).filter(Boolean);
    return { name, each: !!t.each, repeat: !!t.repeat, when: parts(CONDITIONS, t.when), then: parts(ACTIONS, t.then) };
  });

  const scenario = {
    format: SCENARIO_FORMAT,
    name: text(raw.name, 60, 'Untitled map') || 'Untitled map',
    description: text(raw.description, 400),
    size: raw.size,
    season: Object.hasOwn(SEASONS, raw.season) ? raw.season : 'summer',
    tiles: packBytes(tiles),
    players,
    entities,
    regions,
    triggers,
    elimination: raw.elimination !== false,
    reveal: !!raw.reveal,
    score: raw.score && typeof raw.score === 'object' && text(raw.score.counter, 40) ? { counter: text(raw.score.counter, 40), label: text(raw.score.label, 40, 'Result') || 'Result' } : null,
  };
  if (scenario.elimination) {
    players.forEach((p, i) => {
      if (!entities.some((e) => e.owner === i)) problems.push(`${p.name} has no units or buildings, so they lose at once.`);
    });
  }
  return { scenario, problems };
}
