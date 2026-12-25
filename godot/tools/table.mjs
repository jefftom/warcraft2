// Whole network matches between both versions of the game, each player in a program of their own:
//   node godot/tools/table.mjs [only this one]        (needs `npm ci` and `dotnet build godot/tests -c Release`)
// Either version is the meeting point; the players' connections break, they end the game and come
// back, one computer goes wrong, the host leaves. In the end all must have the same battle.
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Link, NetGame } from '../../src/net.js';
import { checksum as netSum } from '../../src/save.js';
import { checksum, dice } from './golden.mjs';

const HERE = fileURLToPath(import.meta.url);
const DLL = fileURLToPath(new URL('../tests/bin/Release/net8.0/RulesTests.dll', import.meta.url));
const MAPS = new URL('../data/maps/', import.meta.url);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (line) => process.stdout.write(`${line}\n`);

// ---- one player of the browser's version, the same as in tests/Table.cs --------------------

async function relay(port, away) {
  const { Relay } = await import('../../server/relay.js');
  const server = createServer();
  const r = new Relay(server, { log: (s) => say(`log ${s}`), ...(away ? { away: Number(away.split('=')[1]), closed: Number(away.split('=')[1]) } : {}) });
  server.listen(port, () => say(`port ${server.address().port}`));
  let drifts = 0;
  setInterval(() => (drifts = Math.max(drifts, ...[...r.rooms.values()].map((x) => x.resyncs || 0))), 20);
  process.stdin.on('end', () => {
    say(`rooms ${r.rooms.size}`);
    say(`drifts ${drifts}`);
    process.exit(0);
  });
  process.stdin.resume();
}

function fool(g, me, roll) {
  if (roll(3)) return null;
  const own = g.units.filter((u) => u.owner === me && !u.dead);
  const halls = g.buildings.filter((b) => b.owner === me && !b.dead);
  if (!own.length) return null;
  const some = (n) => Array.from({ length: n }, () => own[roll(own.length)].id);
  const [x, y] = [roll(g.map.w), roll(g.map.h)];
  switch (roll(8)) {
    case 0: return { t: 'move', ids: some(3), x, y, attack: roll(2) === 0, queue: roll(3) === 0 };
    case 1: case 2: { const mine = g.nearestMine(own[0].tx, own[0].ty); return mine && { t: 'gold', ids: some(4), target: mine.id }; }
    case 3: case 4: return halls.length ? { t: 'train', id: halls[roll(halls.length)].id, type: roll(3) ? 'peasant' : 'footman' } : null;
    case 5: return { t: 'build', ids: some(1), type: roll(2) ? 'farm' : 'barracks', x: own[0].tx + roll(13) - 6, y: own[0].ty + roll(13) - 6 };
    case 6: return { t: 'patrol', ids: some(2), x, y };
    default: return { t: 'stop', ids: some(1) };
  }
}

async function seat(url, how, name, seed, turns, ...rest) {
  const roll = dice(Number(seed) + 99);
  const goal = Number(turns) * 6;
  let people = 2;
  let setup = [];
  const mishaps = new Map();
  for (const a of rest) {
    if (a.startsWith('people=')) people = Number(a.slice(7));
    else if (a.startsWith('setup=')) setup = JSON.parse(readFileSync(a.slice(6), 'utf8'));
    else mishaps.set(Number(a.split(':')[1]), a.split(':')[0]);
  }
  let [link, net, code, begun, ended] = [null, null, null, false, false];
  const open = async (first) => {
    const mine = (link = await Link.connect(url));
    mine.on({
      closed: () => mine === link && (ended = true),
      error: (m) => say(`error ${m.text}`),
      start: (m) => {
        net = new NetGame(mine, m);
        net.code = m.code;
        net.onReplaced = (g, back) => say(`copy ${back ? 'back' : 'drift'}`);
      },
      room: (m) => {
        if (!code) say(`code ${(code = m.code)}`);
        if (begun || how !== 'host' || m.seats.filter((s) => s.kind === 'human').length < people) return;
        begun = true;
        for (const o of setup) mine.send(o);
        mine.send({ t: 'start' });
      },
    });
    first(mine);
  };
  await open((l) => (how === 'host' ? l.host(name) : l.join(name, how)));
  let last = Date.now();
  while (true) {
    if (ended) {
      say(`ended at ${net?.game?.tick / 6}${link.gone ? ' gone' : ''}`);
      process.exit(1);
    }
    let moved = false;
    for (let i = 0; i < 12 && net?.game && net.game.tick < goal; i++) {
      if (!net.step()) break;
      moved = true;
      const g = net.game;
      g.events.length = 0;
      if (g.tick % 6) continue;
      const turn = g.tick / 6;
      if (turn % 10 === 0) say(`sum ${turn} ${netSum(g)} ${checksum(g)}`);
      const order = fool(g, net.me, roll);
      if (order) net.order(order);
      const what = mishaps.get(turn);
      if (!what) continue;
      mishaps.delete(turn);
      say(`${what} ${turn}`);
      if (what === 'cut') link.ws.close(4000);
      if (what === 'drift') g.players[0].gold += 7;
      if (what === 'vanish') process.exit(0);
      if (what === 'quit') {
        net.leave();
        await sleep(300);
        process.exit(0);
      }
      if (what === 'reload') {
        const place = { code: net.code, key: net.key };
        link.closed = true;
        link.ws.close(4001); // a page may not say 1001 by itself
        net = null;
        await open((l) => l.send(Link.back(place)));
        break;
      }
    }
    if (moved) {
      last = Date.now();
      await new Promise(setImmediate);
    } else await sleep(1);
    if (net?.game?.tick >= goal && !net.copyAt) {
      say(`done ${net.game.players.map((p) => p.controller).join(',')} ${net.isHost ? 'host' : 'guest'}`);
      await sleep(1500);
      net.leave();
      await sleep(300);
      process.exit(0);
    }
    if (Date.now() - last > 60_000) {
      say(`STUCK at turn ${net?.game?.tick / 6}, waiting for ${net?.waitingFor}`);
      process.exit(1);
    }
  }
}

// ---- the table --------------------------------------------------------------------------------

const programs = { browser: [process.execPath, HERE], godot: ['dotnet', DLL] };

function run(version, args) {
  const [cmd, first] = programs[version];
  const p = spawn(cmd, [first, ...args.map(String)], { stdio: ['pipe', 'pipe', 'pipe'] });
  const it = { version, lines: [], p, over: new Promise((r) => p.on('exit', (code) => ((it.code = code), r()))) };
  let rest = '';
  p.stdout.on('data', (d) => {
    const parts = (rest + d).split(/\r?\n/);
    rest = parts.pop();
    it.lines.push(...parts);
  });
  p.stderr.on('data', (d) => it.lines.push(...String(d).split(/\r?\n/).filter(Boolean).map((l) => `STDERR ${l}`)));
  return it;
}

const find = (it, word) => it.lines.find((l) => l.startsWith(`${word} `))?.slice(word.length + 1);
async function hear(it, word) {
  for (let i = 0; i < 3000; i++) {
    if (find(it, word) !== undefined) return find(it, word);
    if (it.code !== undefined) break;
    await sleep(10);
  }
  throw new Error(`never said "${word}": ${it.lines.slice(-5).join(' / ')}`);
}

const land = (m) => [{ t: 'setup', ...m }];
const map = (file) => [{ t: 'setup', scenario: JSON.parse(readFileSync(new URL(`${file}.json`, MAPS), 'utf8')), level: 'hard' }];
const bot = (i, faction) => ({ t: 'seat', i, kind: 'ai', faction, difficulty: 'hard' });

// Who sits where, what the host sets up, and what befalls whom. `drifts` is how often a game may go wrong.
const TABLES = {
  'quiet, browser hosts': { seats: [['browser'], ['godot']] },
  'quiet, godot hosts': { seats: [['godot'], ['browser']] },
  'four people': { seats: [['godot'], ['browser'], ['godot'], ['browser']], setup: land({ land: 'river', size: 96, season: 'winter', heroes: true, speed: 1.5 }) },
  'against computers': { seats: [['browser'], ['godot']], setup: [...land({ land: 'islands' }), bot(2, 'elf'), bot(3, 'random')], turns: 1200 },
  'a map with a script': { seats: [['godot'], ['browser']], setup: map('last-stand'), turns: 900 },
  'cables pulled': { seats: [['browser', 'cut:60', 'cut:200'], ['godot', 'cut:90', 'cut:91', 'cut:200'], ['godot', 'cut:200']] },
  'guest from godot comes back': { seats: [['browser'], ['godot', 'reload:80', 'reload:220']] },
  'guest from the browser comes back': { seats: [['godot'], ['browser', 'reload:80', 'reload:220']] },
  'host from godot comes back': { seats: [['godot', 'reload:100'], ['browser'], ['godot']] },
  'host from the browser comes back': { seats: [['browser', 'reload:100'], ['godot'], ['browser']] },
  'both come back, one after the other': { seats: [['godot', 'reload:100'], ['browser', 'reload:170']], setup: [bot(2, 'orc')] },
  'godot goes wrong': { seats: [['browser'], ['godot', 'drift:95']], drifts: 1 },
  'browser goes wrong': { seats: [['godot'], ['browser', 'drift:95']], drifts: 1 },
  'a script goes on in a copy': { seats: [['browser'], ['godot', 'reload:300'], ['browser', 'drift:500']], setup: map('long-night'), turns: 900, drifts: 1 },
  'host from godot quits': { seats: [['godot', 'quit:100'], ['browser'], ['godot']] },
  'host from the browser quits': { seats: [['browser', 'quit:100'], ['godot'], ['browser']] },
  'somebody vanishes': { seats: [['browser'], ['godot', 'vanish:100'], ['browser', 'vanish:180'], ['godot']] },
};

async function table(name, relayBy, folder, seed) {
  const { seats, setup, turns = 400, drifts = 0 } = TABLES[name];
  const door = run(relayBy, ['relay', 0, 'away=2500']);
  const all = [];
  const wrong = [];
  let ticks = 0;
  try {
    const port = await hear(door, 'port');
    const url = `ws://127.0.0.1:${port}/play`;
    const extra = [`people=${seats.length}`];
    if (setup) {
      const file = join(folder, `${seed}.json`);
      writeFileSync(file, JSON.stringify(setup));
      extra.push(`setup=${file}`);
    }
    let code = 'host';
    for (const [i, [version, ...mishaps]] of seats.entries()) {
      const it = run(version, ['seat', url, code, `${version}${i + 1}`, seed * 10 + i, turns, ...extra, ...mishaps]);
      all.push(it);
      const said = await hear(it, 'code');
      if (!i) code = said;
    }
    await Promise.all(all.map((it) => it.over));
  } catch (err) {
    wrong.push(err.message);
    for (const it of all) it.p.kill();
  }
  door.p.stdin.end();
  await Promise.race([door.over, sleep(5000)]);
  door.p.kill();
  // Everybody's numbers for the same turn, except while a game is known to be wrong.
  const sums = new Map();
  const drifted = all.flatMap((it) => it.lines.filter((l) => l.startsWith('drift ')).map((l) => Number(l.slice(6))));
  for (const it of all) {
    for (const l of it.lines) {
      if (/^(STUCK|TROUBLE|STDERR|error)/.test(l) && !/ExperimentalWarning|trace-warnings/.test(l)) wrong.push(`${it.version}: ${l}`);
      if (!l.startsWith('sum ')) continue;
      const [, turn, ...both] = l.split(' ');
      if (drifted.some((d) => turn >= d && turn <= d + 30)) continue;
      const key = both.join(' ');
      if (!sums.has(turn)) sums.set(turn, key);
      else if (sums.get(turn) !== key) wrong.push(`${it.version} has another game at turn ${turn}`);
      ticks++;
    }
    const left = it.lines.some((l) => /^(quit|vanish) /.test(l));
    if (!left && find(it, 'done') === undefined) wrong.push(`${it.version} did not get to the end: ${it.lines.slice(-3).join(' / ')}`);
  }
  if (Number(find(door, 'drifts') ?? -1) !== drifts) wrong.push(`games drifted apart ${find(door, 'drifts')} times, not ${drifts}`);
  if (find(door, 'rooms') !== '0') wrong.push(`${find(door, 'rooms')} rooms are still open`);
  const ends = new Set(all.map((it) => find(it, 'done')?.split(' ')[0]).filter(Boolean));
  say(`${wrong.length ? 'FAIL' : 'ok  '} ${name}, met at ${relayBy}: ${ticks} sums, ${[...ends].join(' or ')}${wrong.length ? `\n     ${[...new Set(wrong)].slice(0, 6).join('\n     ')}` : ''}`);
  return !wrong.length;
}

const [mode, ...rest] = process.argv.slice(2);
if (mode === 'relay') await relay(...rest);
else if (mode === 'seat') await seat(...rest);
else {
  const folder = mkdtempSync(join(tmpdir(), 'table-'));
  const jobs = Object.keys(TABLES).filter((n) => !mode || n === mode).flatMap((n) => ['browser', 'godot'].map((by) => [n, by]));
  let good = 0;
  let seed = 1;
  const total = jobs.length;
  // Six tables at once: they mostly wait for each other.
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (jobs.length) {
      const [name, by] = jobs.shift();
      if (await table(name, by, folder, seed++)) good++;
    }
  }));
  rmSync(folder, { recursive: true, force: true });
  say(good === total ? `All ${total} matches ended with the same battle for everybody.` : `${total - good} of ${total} matches went wrong.`);
  process.exit(good === total ? 0 : 1);
}
