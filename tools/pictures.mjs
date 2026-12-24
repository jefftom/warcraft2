// Takes the pictures in the README again: node tools/pictures.mjs [scene,... [look,...]]
//
// Each scene is played in Node, kept as a saved game and opened in the browser,
// so that every look shows the very same moment. Writes JPEGs to docs/.

import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Game } from '../src/game.js';
import { ENEMY, PLAYER, STEP, T, TILE } from '../src/config.js';
import { longNight } from '../src/maps/long-night.js';
import { siege } from '../src/maps/siege.js';
import { saveGame } from '../src/save.js';
import { checkScenario } from '../src/scenario.js';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const LOOKS = ['3d', 'brick', 'bedroom', '2d'];

const run = (game, seconds) => {
  for (let t = 0; t < seconds; t += STEP) {
    game.update(STEP);
    game.events.length = 0;
  }
};
const hall = (game, p) => game.buildings.find((b) => b.owner === p && b.type === 'townhall');

/** Puts troops into rows around a tile and sends them somewhere. */
function troop(game, owner, types, x, y, to, wide = 6, gap = 1) {
  const all = types.map((type, i) => game.addUnit(type, owner, Math.round(x + ((i % wide) - wide / 2) * gap), Math.round(y + Math.floor(i / wide) * gap))).filter(Boolean);
  if (to) game.issue(owner, { t: 'amove', units: all.map((u) => u.id), x: to[0], y: to[1] });
  return all;
}
/** The middle of the stretch of open water nearest to a building. */
function openWater(game, near, half = 4) {
  let best = null;
  for (let y = half; y < game.map.h - half; y++) {
    for (let x = half; x < game.map.w - half; x++) {
      const far = (x - near.x) ** 2 + (y - near.y) ** 2;
      if (best && far >= best.far) continue;
      let open = true;
      for (let dy = -half; open && dy <= half; dy++) for (let dx = -half; open && dx <= half; dx++) open = game.map.get(x + dx, y + dy) === T.WATER;
      if (open) best = { x, y, far };
    }
  }
  return best;
}
const many = (list) => Object.entries(list).flatMap(([type, n]) => Array(n).fill(type));

const ai = (faction, more = {}) => ({ faction, controller: 'ai', difficulty: 'hard', gold: 4000, wood: 3000, oil: 1000, ...more });
const burn = (building, share = 0.35) => building && (building.hp = Math.round(building.maxHp * share));

const SCENES = {
  // A grown town with an army at its door.
  siege: {
    looks: LOOKS,
    make() {
      const game = new Game({ seed: 11, players: [ai('human'), ai('orc')], revealMap: true });
      run(game, 420);
      const h = hall(game, PLAYER);
      const at = [h.x + 14, h.y + 4];
      troop(game, PLAYER, many({ knight: 3, footman: 8, archer: 7 }), at[0] - 2, at[1], [at[0] + 3, at[1] + 1]);
      troop(game, ENEMY, many({ knight: 4, footman: 10, archer: 6 }), at[0] + 4, at[1] + 2, at, 5);
      troop(game, ENEMY, many({ catapult: 2 }), at[0] + 7, at[1] + 5, at);
      burn(game.buildings.find((b) => b.owner === PLAYER && b.type === 'blacksmith'));
      run(game, 2);
      return { game, at: [at[0] - 1, at[1] + 1], zoom: -240 };
    },
  },
  // Orcs come upon a town of the elves.
  elves: {
    looks: ['3d', 'brick'],
    make() {
      const game = new Game({ seed: 11, players: [ai('elf'), ai('orc')], revealMap: true });
      run(game, 420);
      const h = hall(game, PLAYER);
      const at = [h.x + 13, h.y + 4];
      const own = troop(game, PLAYER, many({ knight: 3, footman: 7, archer: 7, caster: 2, champion: 1 }), at[0] - 2, at[1], [at[0] + 3, at[1] + 1]);
      troop(game, PLAYER, many({ flyer: 2 }), at[0] - 3, at[1] - 3, [at[0] + 3, at[1] - 1]);
      troop(game, ENEMY, many({ knight: 3, footman: 9, archer: 5 }), at[0] + 4, at[1] + 2, at, 5);
      for (const u of own) if (u.type === 'caster') u.mana = 200;
      run(game, 2);
      return { game, at: [at[0] - 2, at[1] + 1], zoom: -240 };
    },
  },
  // Two fleets meet off an island harbor.
  sea: {
    looks: ['3d'],
    make() {
      const game = new Game({ seed: 5, map: 'islands', mapSize: 96, players: [ai('human'), ai('orc')], revealMap: true });
      run(game, 600);
      const yard = game.buildings.find((b) => b.owner === PLAYER && b.type === 'shipyard') || hall(game, PLAYER);
      const spot = openWater(game, yard, 5);
      troop(game, PLAYER, many({ battleship: 1, destroyer: 4, transport: 1, flyer: 2 }), spot.x - 1, spot.y - 5, null, 3, 3);
      troop(game, ENEMY, many({ battleship: 2, destroyer: 3, flyer: 2 }), spot.x - 1, spot.y + 4, null, 3, 3);
      run(game, 1.5);
      return { game, at: [spot.x - 2, spot.y], zoom: -180 };
    },
  },
  // A gate of The Long Night, held by towers.
  night: {
    looks: ['brick'],
    make() {
      const { scenario } = checkScenario(longNight.make());
      const game = new Game({ scenario, seed: 4, players: scenario.players.map(() => ({})) });
      game.revealMap = true;
      run(game, 1);
      for (const [x, y] of [[20, 42], [23, 41], [20, 51], [23, 52]]) game.addBuilding('tower', 0, x, y);
      troop(game, 0, many({ footman: 7, archer: 6, knight: 2 }), 21, 46, null, 4);
      troop(game, 4, many({ footman: 9, archer: 5, knight: 5, catapult: 1 }), 12, 45, [24, 47], 4);
      run(game, 4);
      return { game, at: [17, 47], zoom: -100 };
    },
  },
  // Through the wall of The Siege.
  stronghold: {
    looks: ['3d'],
    make() {
      const { scenario } = checkScenario(siege.make());
      const game = new Game({ scenario, seed: 4, players: scenario.players.map(() => ({})) });
      game.revealMap = true;
      run(game, 1);
      for (const b of game.buildings.filter((x) => x.type === 'wall' && x.y === 27 && x.x > 36 && x.x < 40)) game.kill(b);
      troop(game, 0, many({ knight: 4, footman: 9, archer: 7, catapult: 2 }), 38, 22, [38, 31], 4);
      run(game, 5);
      return { game, at: [38, 27], zoom: -100 };
    },
  },
};

const wanted = process.argv[2]?.split(',') || Object.keys(SCENES);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  const file = join(root, path === '/' ? 'index.html' : path);
  try {
    if (!file.startsWith(root)) throw new Error('outside');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, r));
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
await mkdir(join(root, 'docs'), { recursive: true });

for (const name of wanted) {
  const { looks, make } = SCENES[name];
  const { game, at, zoom = 0, seconds = 1.5 } = make();
  const save = JSON.stringify({ label: name, saved: 1, data: saveGame(game) });
  for (const view of looks.filter((l) => !process.argv[3] || process.argv[3].split(',').includes(l))) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
    page.on('pageerror', (e) => console.log(`${name} ${view}: ${e.message}`));
    await page.addInitScript(([v]) => {
      localStorage.setItem('ironvale.settings', JSON.stringify({ view: v, faction: 'human', quality: 'high' }));
      localStorage.setItem('ironvale.coach', '"off"');
    }, [view]);
    await page.goto(`http://localhost:${server.address().port}/`);
    await page.waitForFunction(() => window.__ironvale?.session, null, { timeout: 90000 });
    await page.addStyleTag({ content: '#stage > :not(canvas), #messages { visibility: hidden !important } #stage { position: fixed !important; inset: 0 !important; width: 100vw !important; height: 100vh !important; max-width: none !important; z-index: 1000 }' });
    await page.evaluate(async ([text, x, y, dz, s]) => {
      const { loadGame } = await import('/src/save.js');
      const loaded = loadGame(JSON.parse(text).data);
      loaded.seeAll = true;
      window.__ironvale.play(loaded, { label: 'Picture' });
      const { renderer } = window.__ironvale.session;
      renderer.centerOn(x, y);
      if (dz) renderer.zoomBy(dz);
      for (let i = 0; i < s * 60; i++) loaded.update(1 / 60);
      loaded.update = () => {};
    }, [save, at[0] * TILE, at[1] * TILE, zoom, seconds]);
    await page.waitForTimeout(view === '2d' ? 2000 : 12000);
    await page.evaluate(([x, y]) => window.__ironvale.session.renderer.centerOn(x, y), [at[0] * TILE, at[1] * TILE]);
    await page.waitForTimeout(view === '2d' ? 500 : 5000);
    const file = join(root, 'docs', looks.length > 1 ? `${name}-${view}.jpg` : `${name}.jpg`);
    await page.screenshot({ path: file, type: 'jpeg', quality: 82, timeout: 180000 });
    console.log(file);
    await page.close();
  }
}
await browser.close();
server.close();
