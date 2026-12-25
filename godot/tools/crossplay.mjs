// Do the browser's version and this one play the same game? For matches between the two they
// must agree to the last digit, whatever anybody orders. This plays battles of two to four
// people with the browser's rules, who order wisely, foolishly and sheer nonsense, leave and
// come back, and writes down what the C# rules have to come to as well:
//   node godot/tools/crossplay.mjs make <folder> [games] [first seed] [minutes]
//   dotnet run -c Release --project godot/tests -- crossplay <folder>
//   node godot/tools/crossplay.mjs check <folder>
// The last one takes the copies of running games that the C# rules wrote, and plays on from them.
import { fork } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Game } from '../../src/game.js';
import { LANDS } from '../../src/lands.js';
import { BUILDINGS, SEASONS, SPELLS, UNITS } from '../../src/config.js';
import { TURN_TICKS, sizesOf } from '../../src/protocol.js';
import { checkScenario } from '../../src/scenario.js';
import { checksum as netSum, loadGame, saveGame } from '../../src/save.js';
import { checksum, dice, fidget } from './golden.mjs';

const SIDES = ['human', 'orc', 'elf'];
const LEVELS = ['easy', 'normal', 'hard'];
const MAPS = new URL('../data/maps/', import.meta.url);

const WORDS = [...Object.keys(UNITS), ...Object.keys(BUILDINGS), ...Object.keys(SPELLS), 'weapons', 'armor', 'lore', 'gold', 'wood', 'oil', 'constructor', '__proto__', 'toString', '', 'x'.repeat(41), '\ud800', 'Ünit'];
const VERBS = ['smart', 'move', 'follow', 'patrol', 'explore', 'repair', 'attack', 'blast', 'stop', 'hold', 'gold', 'wood', 'oil', 'board', 'unload', 'cast', 'keep', 'trade', 'return', 'build', 'abort', 'train', 'research', 'raze', 'cancel', 'rally', 'point'];

// Orders as nobody would give them, but a tampered game could.
function nonsense(g, me, roll) {
  const all = [...g.units, ...g.buildings];
  const own = all.filter((e) => e.owner === me);
  const some = (list) => (list.length ? list[roll(list.length)].id : 0);
  const anybody = () => [some(own), some(own), some(own), some(all), roll(g.nextId + 5), -1, 0][roll(7)];
  const odd = () => [null, 1.5, -3, 1e15, '7', true, {}, [], 'x'][roll(9)];
  const maybe = (v) => (roll(60) === 0 ? odd() : v);
  const at = () => (roll(12) === 0 ? roll(400) - 100 : roll(g.map.w));
  const word = () => WORDS[roll(WORDS.length)];
  const o = { t: roll(80) === 0 ? word() : VERBS[roll(VERBS.length)] };
  if (roll(20)) o.ids = roll(60) === 0 ? odd() : Array.from({ length: [1, 1, 2, 5, 12, 230][roll(6)] }, () => (roll(200) === 0 ? odd() : anybody()));
  if (roll(12)) [o.x, o.y] = [maybe(at()), maybe(at())];
  if (roll(3)) o.id = maybe(anybody());
  if (roll(3)) o.target = maybe(anybody());
  if (roll(5) === 0) o.only = maybe(anybody());
  if (roll(3) === 0) o.index = maybe(roll(8) - 2);
  if (roll(4)) o.type = maybe(word());
  if (roll(3)) o.spell = maybe(roll(4) ? Object.keys(SPELLS)[roll(Object.keys(SPELLS).length)] : word());
  if (roll(3)) o.res = maybe(['gold', 'wood', 'oil', word()][roll(4)]);
  for (const flag of ['attack', 'buy', 'queue']) if (roll(2)) o[flag] = maybe(roll(2) === 0);
  if (roll(50) === 0) o.more = { a: [1, 2, 3] };
  return o;
}

/** What the server would say at the start of game number `seed`, for a map or a random land. */
function opening(seed, roll) {
  const maps = readdirSync(MAPS).filter((f) => f.endsWith('.json')).sort();
  if (seed % 4 === 0) {
    const file = maps[(seed / 4) % maps.length];
    const { scenario } = checkScenario(JSON.parse(readFileSync(new URL(file, MAPS), 'utf8')));
    const people = scenario.players.map((p, i) => (p.controller === 'human' ? i : -1)).filter((i) => i >= 0);
    const players = scenario.players.map((p, i) => {
      if (p.controller !== 'human') return { might: [65, 100, 130][roll(3)] };
      return i === people[0] || !p.optional || roll(3) ? { name: `Player ${i + 1}`, faction: p.faction, team: p.team, controller: 'human' } : { controller: 'none' };
    });
    return { label: file.replace('.json', ''), game: { seed, map: 'mainland', season: 'summer', heroes: false, mapSize: 80, scenario, players, difficulty: LEVELS[roll(3)] } };
  }
  const land = Object.keys(LANDS)[roll(Object.keys(LANDS).length)];
  const sizes = sizesOf(land);
  const n = 2 + roll(3);
  const rich = roll(3) > 0 ? { gold: 20000, wood: 12000, oil: 6000 } : {};
  const players = Array.from({ length: n }, (_, i) => {
    const person = i < 2 || roll(2) === 0;
    return { name: `Player ${i + 1}`, faction: SIDES[roll(3)], team: n > 2 ? (roll(2) ? i : i % 2) : i, controller: person ? 'human' : 'ai', difficulty: LEVELS[roll(3)], ...rich };
  });
  return { label: land, game: { seed, map: land, season: Object.keys(SEASONS)[roll(Object.keys(SEASONS).length)], heroes: roll(2) === 0, mapSize: sizes[roll(sizes.length)], scenario: null, players } };
}

const carry = (g, owner, what) => {
  if (what === 'left') g.leave(owner);
  else if (what === 'back') g.comeBack(owner);
  else g.issue(owner, what);
};

function play(seed, minutes) {
  const roll = dice(seed * 7919 + 1);
  const { label, game: start } = opening(seed, roll);
  const g = new Game(structuredClone(start));
  const people = g.players.filter((p) => p.controller === 'human').map((p) => p.id);
  const log = [];
  const sums = [[0, netSum(g), checksum(g)]];
  const copies = [];
  const trips = [];
  const give = (owner, what) => {
    // As it arrives: once around the world as text.
    const said = typeof what === 'string' ? what : JSON.parse(JSON.stringify(what));
    log.push([g.tick, owner, said]);
    try {
      carry(g, owner, said);
    } catch (err) {
      trips.push(`${JSON.stringify(said)}: ${err.stack.split('\n').slice(0, 2).join(' ')}`);
    }
  };
  const last = minutes * 3600;
  const wild = 1 + roll(4); // how much nonsense there is in this game
  while (g.tick < last && g.winner === null) {
    if (g.tick % TURN_TICKS === 0) {
      const turn = g.tick / TURN_TICKS;
      for (const me of people) {
        const p = g.players[me];
        if (p.defeated) continue;
        if (roll(1500) === 0) give(me, p.controller === 'human' ? 'left' : 'back');
        else if (p.controller !== 'human' && roll(200) === 0) give(me, 'back');
        if (p.controller !== 'human') continue;
        const foe = g.players.find((q) => q.team !== p.team && !q.defeated)?.id ?? 0;
        if ((turn + me) % 5 === 0) {
          try {
            fidget({ __proto__: g, tick: Math.floor(turn / 5) * 30 }, (o) => give(me, o), roll, me, foe);
          } catch {
            // They had no idea what to do.
          }
        }
        if (roll(12) < wild) give(me, nonsense(g, me, roll));
      }
      if (roll(9000) === 0 && g.tick > 7200) give(people[roll(people.length)], { t: 'surrender' });
    }
    if (g.tick % 3600 === 0 && g.tick > 0) copies.push([g.tick, log.length, JSON.parse(JSON.stringify(saveGame(g)))]);
    g.update(1 / 60);
    g.events.length = 0;
    if (g.tick % 60 === 0) sums.push([g.tick, netSum(g), checksum(g)]);
  }
  console.log(`${seed} ${label}: ${(g.tick / 3600).toFixed(1)} min, ${people.length} of ${g.players.length} people, ${log.length} orders, winner ${g.winner}${trips.length ? `, ${trips.length} ORDERS TRIPPED IT UP, like ${trips[0]}` : ''}`);
  return { seed, label, start, log, sums, copies, ticks: g.tick, winner: g.winner };
}

// Each copy that the C# rules wrote has to go on as the game did.
function check(folder, file) {
  const { label, seed, log, sums, ticks } = JSON.parse(readFileSync(join(folder, file), 'utf8'));
  const copies = JSON.parse(readFileSync(join(folder, file.replace('.game.json', '.copies.json')), 'utf8'));
  const want = new Map(sums.map(([tick, net, all]) => [tick, [net, all]]));
  for (const [tick, given, data] of copies) {
    const g = loadGame(data);
    let next = given;
    for (const end = Math.min(ticks, tick + 3600); g.tick < end; ) {
      for (; next < log.length && log[next][0] === g.tick; next++) {
        try {
          carry(g, log[next][1], log[next][2]);
        } catch {
          // It did so in the game as well.
        }
      }
      g.update(1 / 60);
      g.events.length = 0;
      const sum = want.get(g.tick);
      if (sum && (sum[0] !== netSum(g) || sum[1] !== checksum(g))) {
        console.log(`FAIL ${seed} ${label}: the copy of tick ${tick} parts ways by tick ${g.tick}`);
        return false;
      }
    }
  }
  console.log(`ok   ${seed} ${label}: ${copies.length} copies go on as the game did`);
  return true;
}

async function spread(list, args) {
  const jobs = Math.max(1, Math.min(12, availableParallelism() - 4, list.length));
  const codes = await Promise.all(
    Array.from({ length: jobs }, (_, i) => new Promise((done) => fork(fileURLToPath(import.meta.url), [...args, list.filter((_, k) => k % jobs === i).join(',')]).on('exit', done))),
  );
  return codes.every((c) => c === 0);
}

const [mode, folder, ...rest] = process.argv.slice(2);
if (mode === 'make') {
  const [count = 24, first = 1, minutes = 8] = rest.map(Number);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  process.exitCode = (await spread(Array.from({ length: count }, (_, i) => first + i), ['make-some', folder, minutes])) ? 0 : 1;
} else if (mode === 'make-some') {
  for (const seed of rest[1].split(',').map(Number)) writeFileSync(join(folder, `${seed}.game.json`), JSON.stringify(play(seed, Number(rest[0]))));
} else if (mode === 'check') {
  const files = readdirSync(folder).filter((f) => f.endsWith('.game.json'));
  const ok = await spread(files, ['check-some', folder]);
  console.log(ok ? 'All copies are good.' : 'Some copies are wrong.');
  process.exitCode = ok ? 0 : 1;
} else if (mode === 'check-some') {
  process.exitCode = rest[0].split(',').map((f) => check(folder, f)).every(Boolean) ? 0 : 1;
}
