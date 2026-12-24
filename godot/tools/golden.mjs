// Plays battles with the original rules in src/ and writes down a checksum every few
// seconds, for the tests of the C# port:   node godot/tools/golden.mjs
// What the port leaves out is switched off here in the same way.
import { writeFileSync } from 'node:fs';
import { Game } from '../../src/game.js';
import { AIController } from '../../src/ai.js';

// Nobody has knights, engines or flyers, so the computer must not wait for them.
export const LOCKED = ['knight', 'catapult', 'barrow', 'foundry', 'roost', 'sanctum', 'shipyard', 'wall'];
const pick = AIController.prototype.pickUnitType;
AIController.prototype.pickUnitType = function (ctx) {
  const type = pick.call(this, ctx);
  if (type !== 'knight') return type;
  const archers = ctx.army.filter((u) => u.type === 'archer').length;
  return this.game.requirementsMet(this.owner, ['lumbermill']) && archers / (ctx.army.length + 1) < 0.35 ? 'archer' : 'footman';
};
for (const [name, real] of [['manageTowers', null], ['manageBombs', null], ['manageWalls', null]]) AIController.prototype[name] = real || (() => {});

const ORDERS = { move: 1, attackMove: 2, patrol: 3, attack: 4, hold: 5, harvest: 6, repair: 7, build: 8, construct: 9 };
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
  for (const p of g.players) [p.gold, p.wood, p.food, p.foodCap, p.upgrades.weapons, p.upgrades.armor, p.stats.kills].forEach(int);
  for (const u of g.units) {
    [u.id, u.owner, u.tx, u.ty].forEach(int);
    [u.x, u.y, u.hp, u.cooldown, u.blockedTime].forEach(num);
    int(u.hidden ? 1 : 0);
    int(u.order ? ORDERS[u.order.type] : 0);
    int(u.plans.length);
    int(u.path ? u.path.length - u.pathIndex : -1);
    int(u.carry ? u.carry.amount : 0);
  }
  for (const b of g.buildings) {
    [b.id, b.owner, b.x, b.y].forEach(int);
    num(b.hp);
    num(b.progress);
    int(b.gold);
    int(b.queue.length);
  }
  int(g.projectiles.length);
  return h >>> 0;
}

function play({ seed, players, minutes, script }) {
  const g = new Game({ seed, players: players.map((p) => ({ ...p, locked: LOCKED })) });
  for (const ai of g.ai) Object.assign(ai.noRoom, { foundry: 1e9, roost: 1e9, shipyard: 1e9, sanctum: 1e9 });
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
  console.log(`seed ${seed}: ${(g.tick / 3600).toFixed(1)} min, winner ${g.winner}, kills ${g.players.map((p) => p.stats.kills)}, ${commands.length} orders`);
  return { seed, players, winner: g.winner, ticks: g.tick, sums, commands };
}

const dice = (seed) => {
  let s = seed;
  return (n) => (s = (s * 48271) % 2147483647) % n;
};

// A person who gives every order there is, wisely or not.
function fidget(g, issue, roll) {
  const mine = g.units.filter((u) => u.owner === 0 && !u.dead);
  const workers = mine.filter((u) => u.isWorker);
  const army = mine.filter((u) => !u.isWorker);
  const own = g.buildings.filter((b) => b.owner === 0);
  const hall = own.find((b) => b.type === 'townhall');
  if (!hall || !workers.length) return;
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
    case 14: { const foe = g.units.find((u) => u.owner === 1 && !u.hidden); return foe && issue({ t: 'attack', ids: some(army, 12), target: foe.id, queue }); }
    default: { const b = own.find((o) => o.hp < o.maxHp && !o.constructing); return b ? issue({ t: 'repair', ids: some(workers, 3), target: b.id }) : issue({ t: 'follow', ids: some(army, 3), target: workers[0].id }); }
  }
}

const ai = (faction, difficulty, more) => ({ faction, controller: 'ai', difficulty, ...more });
const games = [
  { seed: 1, players: [ai('human', 'normal'), ai('orc', 'normal')], minutes: 25 },
  { seed: 7, players: [ai('human', 'hard'), ai('orc', 'easy')], minutes: 25 },
  { seed: 42, players: [ai('orc', 'hard', { gold: 6000, wood: 3000 }), ai('human', 'hard', { gold: 6000, wood: 3000 })], minutes: 25 },
  { seed: 5, players: [{ faction: 'human', gold: 3000, wood: 2000 }, ai('orc', 'easy')], minutes: 15, script: fidget },
  { seed: 99, players: [{ faction: 'orc', gold: 6000, wood: 3000 }, ai('human', 'normal')], minutes: 15, script: fidget },
];
if (process.argv[1].endsWith('golden.mjs')) writeFileSync(new URL('../tests/golden.json', import.meta.url), JSON.stringify(games.map(play)));
