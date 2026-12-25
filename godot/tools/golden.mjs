// Plays battles with the original rules in src/ and writes down a checksum every few
// seconds, for the tests of the C# port:   node godot/tools/golden.mjs
import { writeFileSync } from 'node:fs';
import { Game } from '../../src/game.js';
import { generateLand, LANDS } from '../../src/lands.js';
import { mulberry32 } from '../../src/util.js';

const ORDERS = { move: 1, attackMove: 2, patrol: 3, attack: 4, hold: 5, harvest: 6, repair: 7, build: 8, construct: 9, explore: 10, blast: 11, board: 12, pickup: 13, unload: 14, cast: 15 };
const cell = new DataView(new ArrayBuffer(8));

export function checksum(g) {
  let h = 2166136261;
  const int = (v) => {
    h = Math.imul(h ^ v, 16777619);
  };
  const num = (v) => {
    cell.setFloat64(0, v, true);
    int(cell.getInt32(0, true));
    int(cell.getInt32(4, true));
  };
  int(g.tick);
  int(g.rng.state | 0);
  for (const p of g.players) [p.gold, p.wood, p.food, p.foodCap, p.oil, p.upgrades.lore, p.upgrades.weapons, p.upgrades.armor, p.stats.kills].forEach(int);
  for (const u of g.units) {
    [u.id, u.owner, u.tx, u.ty].forEach(int);
    [u.x, u.y, u.hp, u.cooldown, u.blockedTime].forEach(num);
    int(u.hidden ? 1 : 0);
    int(u.order ? ORDERS[u.order.type] : 0);
    int(u.plans.length);
    int(u.path ? u.path.length - u.pathIndex : -1);
    int(u.carry ? u.carry.amount : 0);
    [u.mana, u.recharge, u.surfaced, u.life, u.buff ? u.buff.t : -1].forEach(num);
    int(u.spotted);
    int(u.cargo.length);
  }
  for (const b of g.buildings) {
    [b.id, b.owner, b.x, b.y].forEach(int);
    num(b.hp);
    num(b.progress);
    int(b.gold);
    int(b.oil);
    int(b.tier);
    int(b.queue.length);
  }
  for (const p of g.projectiles) [p.x, p.y].forEach(num);
  int(g.projectiles.length);
  return h >>> 0;
}

function play({ seed, players, minutes, script, map = 'mainland', size = 80, heroes = false }) {
  const g = new Game({ seed, players, map, mapSize: size, heroes });
  const sums = [checksum(g)];
  const commands = [];
  const issue = (cmd) => {
    commands.push({ tick: g.tick, ...cmd });
    g.issue(0, cmd);
  };
  const roll = script && dice(seed);
  while (g.tick < minutes * 3600 && g.winner === null) {
    if (script && g.tick % 30 === 0) script(g, issue, roll);
    g.update(1 / 60);
    g.events.length = 0;
    if (g.tick % 120 === 0) sums.push(checksum(g));
  }
  console.log(`${map} ${seed}: ${(g.tick / 3600).toFixed(1)} min, winner ${g.winner}, kills ${g.players.map((p) => p.stats.kills)}, ${commands.length} orders`);
  return { seed, players, map, size, heroes, winner: g.winner, ticks: g.tick, sums, commands };
}

export const dice = (seed) => {
  let s = seed;
  return (n) => (s = (s * 48271) % 2147483647) % n;
};

// A person who gives every order there is, wisely or not: player `me`, with an eye on `foe`.
export function fidget(g, issue, roll, me = 0, foe = 1) {
  const mine = g.units.filter((u) => u.owner === me && !u.dead);
  const workers = mine.filter((u) => u.isWorker);
  const army = mine.filter((u) => !u.isWorker);
  const own = g.buildings.filter((b) => b.owner === me);
  const hall = own.find((b) => b.type === 'townhall');
  if (!hall || !workers.length) return;
  if (g.tick % 60 === 0) {
    adventure(g, issue, roll, mine, own, hall, me, foe);
    return;
  }
  const some = (list, n) => list.filter(() => roll(3) > 0).slice(0, n).map((u) => u.id);
  const near = (r) => ({ x: hall.x + roll(2 * r) - r, y: hall.y + roll(2 * r) - r });
  const goldmine = g.nearestMine(hall.x, hall.y);
  const queue = roll(3) === 0;
  const idle = workers.filter((u) => u.isIdle()).map((u) => u.id);
  if (idle.length) issue(roll(2) ? { t: 'smart', ids: idle, x: goldmine.x + 1, y: goldmine.y + 1, target: goldmine.id } : { t: 'wood', ids: idle, ...near(8) });
  switch (roll(16)) {
    case 0: return issue({ t: 'train', id: hall.id, type: 'peasant' });
    case 1: case 2: return issue({ t: 'build', ids: some(workers, 1), type: ['farm', 'barracks', 'lumbermill', 'blacksmith', 'tower', 'farm'][roll(6)], ...near(10), queue });
    case 3: case 4: case 5: for (const b of own.filter((o) => o.type === 'barracks')) issue({ t: 'train', id: b.id, type: ['footman', 'archer'][roll(2)] }); return;
    case 6: return issue({ t: 'move', ids: some(army, 40), ...near(20), attack: roll(2) === 0, queue });
    case 7: return issue({ t: 'patrol', ids: some(army, 5), ...near(14), queue });
    case 8: return issue({ t: 'hold', ids: some(army, 3) });
    case 9: return issue({ t: 'stop', ids: some(mine, 4) });
    case 10: return issue({ t: 'return', ids: some(workers, 5) });
    case 11: { const b = own[roll(own.length)]; return issue({ t: 'rally', id: b.id, ...near(9), target: roll(2) ? goldmine.id : 0 }); }
    case 12: { const b = own[roll(own.length)]; return issue({ t: 'cancel', id: b.id }); }
    case 13: { const b = own.find((o) => o.type === 'blacksmith'); return b && issue({ t: 'research', id: b.id, type: ['weapons', 'armor'][roll(2)] }); }
    case 14: { const enemy = g.units.find((u) => u.owner === foe && !u.hidden); return enemy && issue({ t: 'attack', ids: some(army, 12), target: enemy.id, queue }); }
    default: { const b = own.find((o) => o.hp < o.maxHp && !o.constructing); return b ? issue({ t: 'repair', ids: some(workers, 3), target: b.id }) : issue({ t: 'follow', ids: some(army, 3), target: workers[0].id }); }
  }
}

// The same for ships, flyers, spells, heroes, powder, walls and keeps.
export function adventure(g, issue, roll, mine, own, hall, me = 0, them = 1) {
  const near = (x, y, r) => ({ x: x + roll(2 * r + 1) - r, y: y + roll(2 * r + 1) - r });
  const queue = roll(4) === 0;
  const foes = g.units.filter((u) => u.owner === them && !u.hidden);
  const foe = foes.length ? foes[roll(foes.length)] : null;
  const only = (fits) => mine.filter((u) => fits(u) && !u.hidden);
  const ids = (list) => list.map((u) => u.id);
  const workers = only((u) => u.isWorker);
  const casters = only((u) => u.def.spells);
  const bombs = only((u) => u.isBomb);
  const tankers = only((u) => u.isTanker);
  const ferries = only((u) => u.isTransport);
  const heroes = only((u) => u.def.ability);
  for (const type of ['captain', 'champion']) if (g.heroes && hall.queue.length < 3 && !g.refuseTrain(hall, type)) issue({ t: 'train', id: hall.id, type });
  const den = own.find((b) => b.type === 'sanctum' && !b.constructing);
  if (den && g.players[me].upgrades.lore < 1) issue({ t: 'research', id: den.id, type: 'lore' });
  for (const u of casters) {
    const spell = u.def.spells[roll(3)];
    const t = roll(2) ? foe : mine[roll(mine.length)];
    if (t && !t.hidden) issue({ t: 'cast', ids: [u.id], spell, x: t.tx, y: t.ty, target: t.id, queue });
  }
  for (const u of heroes) if (foe && u.order?.type !== 'cast') issue({ t: 'cast', ids: [u.id], x: foe.tx, y: foe.ty });
  if (bombs.length && foe && roll(3) === 0) issue({ t: 'blast', ids: ids(bombs), ...near(foe.tx, foe.ty, 3) });
  if (bombs.length && roll(6) === 0) issue({ t: 'blast', ids: ids(bombs), ...near(bombs[0].tx, bombs[0].ty, 8) });
  for (const u of tankers) {
    if (!u.isIdle()) continue;
    const spot = g.buildings.find((b) => (b.type === 'oilpatch' || (b.type === 'oilplatform' && b.owner === me)) && roll(3) === 0);
    if (spot) issue({ t: 'smart', ids: [u.id], x: spot.x + 1, y: spot.y + 1, target: spot.id });
  }
  for (const s of ferries) {
    if (!s.isIdle()) continue;
    if (s.cargo.length) issue({ t: 'unload', ids: [s.id], ...near(foe ? foe.tx : hall.x, foe ? foe.ty : hall.y, 6), only: roll(5) === 0 ? s.cargo[0] : undefined });
    else issue({ t: 'board', ids: ids(only((u) => u.moves === 'land' && !u.isWorker)).slice(0, 8), target: s.id });
  }
  const scouts = ids(only((u) => u.def.scout));
  if (scouts.length && roll(5) === 0) issue({ t: 'explore', ids: scouts });
  const kinds = ['shipyard', 'foundry', 'roost', 'sanctum', 'wall', 'wall', 'barracks', 'lumbermill', 'blacksmith', 'farm'];
  const { food, foodCap } = g.players[me];
  const type = food + 2 > foodCap ? 'farm' : !den && hall.tier === 2 ? 'sanctum' : kinds[roll(kinds.length)];
  if (workers.length) {
    for (let i = 0; i < 12; i++) {
      const at = type === 'shipyard' ? near(hall.x, hall.y, 20) : near(hall.x, hall.y, 11);
      if (!g.map.inBounds(at.x, at.y) || !g.canPlace(type, me, at.x, at.y).ok) continue;
      issue({ t: 'build', ids: [workers[roll(workers.length)].id], type, ...at, queue });
      break;
    }
  }
  for (const b of own) {
    if (b.constructing || roll(3)) continue;
    const trains = g.trains(b);
    if (b.def.keep && roll(4) === 0) issue({ t: 'keep', id: b.id });
    else if (b.def.research && roll(3) === 0) issue({ t: 'research', id: b.id, type: b.def.research[roll(b.def.research.length)] });
    else if (b.def.wall && roll(6) === 0) issue({ t: 'raze', id: b.id });
    else if (trains.length && b.queue.length < 2) issue({ t: 'train', id: b.id, type: trains[roll(trains.length)] });
  }
  if (roll(12) === 0) issue({ t: 'trade', id: hall.id, res: ['wood', 'oil'][roll(2)], buy: roll(2) === 0 });
  if (roll(9) === 0) issue({ t: 'point', ...near(hall.x, hall.y, 9) });
}

const ai = (faction, difficulty, more) => ({ faction, controller: 'ai', difficulty, ...more });
const rich = { gold: 20000, wood: 12000, oil: 6000 };
const games = [
  { seed: 1, players: [ai('human', 'normal'), ai('orc', 'normal')], minutes: 25 },
  { seed: 7, players: [ai('elf', 'hard'), ai('orc', 'easy')], minutes: 25 },
  { seed: 42, players: [ai('orc', 'hard', { gold: 6000, wood: 3000 }), ai('human', 'hard', { gold: 6000, wood: 3000 })], minutes: 25, heroes: true },
  { seed: 5, players: [{ faction: 'human', gold: 3000, wood: 2000 }, ai('orc', 'easy')], minutes: 15, script: fidget },
  { seed: 99, players: [{ faction: 'orc', ...rich }, ai('human', 'normal')], minutes: 20, script: fidget, heroes: true },
  { seed: 12, map: 'islands', size: 96, players: [ai('human', 'hard'), ai('elf', 'hard')], minutes: 35 },
  { seed: 13, map: 'islands', size: 96, players: [{ faction: 'elf', ...rich }, ai('orc', 'normal')], minutes: 25, script: fidget },
  { seed: 14, map: 'lake', size: 96, players: [ai('orc', 'hard'), ai('elf', 'normal'), ai('human', 'hard'), ai('human', 'easy')], minutes: 25 },
  { seed: 15, map: 'lake', players: [{ faction: 'human', team: 0, ...rich }, ai('orc', 'hard', { team: 1 }), ai('elf', 'normal', { team: 0 })], minutes: 20, script: fidget, heroes: true },
  { seed: 16, map: 'river', players: [ai('elf', 'hard'), ai('orc', 'hard')], minutes: 30, heroes: true },
  { seed: 17, map: 'forest', size: 64, players: [ai('elf', 'normal', { might: 120 }), ai('human', 'hard')], minutes: 30 },
  { seed: 18, map: 'mountains', size: 96, players: [ai('human', 'hard', rich), ai('orc', 'hard', rich), ai('elf', 'hard', rich)], minutes: 25 },
  { seed: 19, map: 'mountains', players: [{ faction: 'elf', ...rich }, ai('orc', 'hard')], minutes: 20, script: fidget },
  { seed: 21, players: [{ faction: 'elf', ...rich }, ai('human', 'easy')], minutes: 20, script: fidget, heroes: true },
  { seed: 22, map: 'river', players: [{ faction: 'orc', ...rich }, ai('elf', 'easy')], minutes: 20, script: fidget, heroes: true },
  { seed: 20, map: 'islands', size: 128, players: [ai('orc', 'hard', { team: 0 }), ai('elf', 'hard', { team: 1 }), ai('human', 'hard', { team: 0 }), ai('orc', 'normal', { team: 1 })], minutes: 30 },
];

/** A number for each land: its tiles, starts, mines and oil. */
function landSum(kind, seed, size, players) {
  const land = generateLand(kind, mulberry32(seed), size, players);
  let h = 2166136261;
  const int = (v) => (h = Math.imul(h ^ v, 16777619));
  land.map.tiles.forEach(int);
  land.map.wood.forEach(int);
  land.map.variant.forEach(int);
  for (const r of [...land.starts, ...land.mines, ...(land.patches || [])]) [r.x, r.y, r.w, r.h].forEach(int);
  return { kind, seed, size, players, sum: h >>> 0 };
}

if (process.argv[1]?.endsWith('golden.mjs')) {
  const lands = Object.keys(LANDS).flatMap((kind) => [64, 80, 96, 128].flatMap((size) => [2, 4].flatMap((n) => [1, 2, 3].map((seed) => landSum(kind, seed, size, n)))));
  const some = process.argv[2]?.split(',').map(Number);
  const list = some ? games.filter((g) => some.includes(g.seed)) : games;
  writeFileSync(new URL(some ? '../tests/some.json' : '../tests/golden.json', import.meta.url), JSON.stringify({ lands, games: list.map(play) }));
}
