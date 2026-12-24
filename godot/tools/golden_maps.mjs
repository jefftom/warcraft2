// The same as golden.mjs for the hand-made maps: somebody strong wanders from region to
// region, and gives all sorts of orders on the way.   node godot/tools/golden_maps.mjs [ids]
import { readFileSync, writeFileSync } from 'node:fs';
import { Game } from '../../src/game.js';
import { ACTIONS, CONDITIONS } from '../../src/triggers.js';
import { adventure, checksum, dice, fidget } from './golden.mjs';

const used = new Set();
for (const [table, kind] of [[CONDITIONS, 'test'], [ACTIONS, 'run']]) {
  for (const [name, entry] of Object.entries(table)) {
    const own = entry[kind];
    entry[kind] = (...args) => {
      const yes = own(...args);
      if (kind === 'run' || yes) used.add(name);
      return yes;
    };
  }
}

function sum(g) {
  let h = checksum(g);
  for (const k of Object.keys(g.triggers.counters).sort()) h = Math.imul(h ^ Math.round(g.triggers.counters[k] * 16), 16777619);
  for (const p of g.players) h = Math.imul(h ^ p.team, 16777619);
  return h >>> 0;
}

const read = (id) => JSON.parse(readFileSync(new URL(`../data/maps/${id}.json`, import.meta.url)));

/** A map of its own for the triggers that the others have no use for. */
function extras() {
  const s = read('last-stand');
  const once = (when, then, more) => s.triggers.push({ name: 'extra', each: false, repeat: false, when, then, ...more });
  s.regions.push({ name: 'all', x: 0, y: 0, w: s.size, h: s.size }, { name: 'nook', x: 10, y: 10, w: 9, h: 9 });
  once([{ type: 'resource', owner: 0, what: 'gold', op: '>=', count: 300 }, { type: 'resource', owner: 0, what: 'oil', op: '<=', count: 5 }], [{ type: 'give', to: 'all', gold: 700, wood: 300, oil: 50 }]);
  once([{ type: 'kills', owner: 0, op: '>=', count: 6 }], [{ type: 'heal', owner: 0, unit: 'any', region: 'all' }, { type: 'wake', owner: 4 }, { type: 'show', to: 'all', region: 'nook' }]);
  once([{ type: 'hurt', owner: 4, unit: 'any', percent: 50 }], [{ type: 'kill', owner: 4, unit: 'archer', region: 'all' }, { type: 'say', to: 0, text: '{player} {p} {lives} {lives-#}' }]);
  once([{ type: 'time', seconds: 120 }], [{ type: 'ally', owner: 1, to: 2 }, { type: 'join', owner: 4, unit: 'footman', region: 'all', to: 0 }, { type: 'teleport', owner: 0, unit: 'any', region: 'all', goto: 'nook' }]);
  once([{ type: 'time', seconds: 200 }], [{ type: 'flood', region: 'nook' }, { type: 'spawn', owner: 0, unit: 'transport', count: 3, region: 'nook', peaceful: false }, { type: 'blast', region: 'nook' }]);
  writeFileSync(new URL('../tests/extras.json', import.meta.url), JSON.stringify(s));
  return s;
}

function play([id, seed, seat, minutes, might]) {
  const scenario = id === 'extras' ? extras() : read(id);
  // Nobody can kill the wanderer's people, or most missions would be over soon.
  if (seat === 'human') for (const e of scenario.entities) if (e.owner === 0) e.invincible = true;
  const players = scenario.players.map((p, i) => ({ ...(i === 0 ? { controller: seat, might } : {}) }));
  const g = new Game({ scenario, seed, players });
  const roll = dice(seed);
  const commands = [];
  const issue = (cmd) => {
    commands.push({ tick: g.tick, ...cmd });
    g.issue(0, cmd);
  };
  const sums = [sum(g)];
  while (g.tick < minutes * 3600 && g.winner === null) {
    if (seat === 'human' && g.tick % 60 === 0) {
      const mine = g.units.filter((u) => u.owner === 0 && !u.dead && !u.hidden);
      const own = g.buildings.filter((b) => b.owner === 0);
      const hall = own.find((b) => b.type === 'townhall') || own[0];
      if (g.tick % 600 === 0 && mine.length) {
        const r = g.triggers.regions[roll(g.triggers.regions.length)];
        if (r) issue({ t: roll(4) ? 'move' : 'smart', ids: mine.filter((u) => roll(5) || u.def.hero).map((u) => u.id), x: r.x + (r.w >> 1), y: r.y + (r.h >> 1), attack: roll(3) > 0 });
      }
      if (hall && g.tick % 120 === 0) fidget(g, issue, roll);
      else if (hall && g.tick % 180 === 0) adventure(g, issue, roll, mine, own, hall);
    }
    g.update(1 / 60);
    g.events.length = 0;
    if (g.tick % 120 === 0) sums.push(sum(g));
  }
  console.log(`${id} ${seat}: ${(g.tick / 3600).toFixed(1)} min, winner ${g.winner}, ${commands.length} orders, ${Object.keys(g.triggers.runs).filter((k) => g.triggers.runs[k].done).length} triggers fired`);
  return { id, seed, seat, might, winner: g.winner, ticks: g.tick, sums, commands };
}

const ids = ['h1', 'h2', 'h3', 'h4', 'h5', 'o1', 'o2', 'o3', 'o4', 'o5', 'l1', 'l2', 'l3', 'cannon-run', 'last-stand', 'long-night', 'siege', 'extras'];
const some = process.argv[2]?.split(',');
const games = ids.flatMap((id, i) => [[id, 100 + i, 'human', 14, 600], ...('h3 h4 o2 o4 long-night siege'.split(' ').includes(id) ? [[id, 200 + i, 'ai', 15, 100]] : [])]).filter(([id]) => !some || some.includes(id));
const list = games.map(play);
console.log('never used:', [...Object.keys(CONDITIONS), ...Object.keys(ACTIONS)].filter((k) => !used.has(k)).join(', '));
writeFileSync(new URL(some ? '../tests/some_maps.json' : '../tests/golden_maps.json', import.meta.url), JSON.stringify(list));
