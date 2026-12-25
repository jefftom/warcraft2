// The showcase's season scenes: one hand-made valley with a town, woods, rocks
// and a coast, for judging a season's look. Add &season=winter or &season=wastes
// (that works with every other preset too) and &after=1 to see the same place
// once trees have been felled, rocks blown up and land flooded.

import { Game } from '../src/game.js';
import { T, TILE, PLAYER, ENEMY, NEUTRAL } from '../src/config.js';
import { hash } from '../src/three/geo.js';

export const SEASON_PRESETS = {
  season: { x: 31, z: 32, d: 27 },
  seasonwide: { x: 32, z: 32, d: 42 },
  seasontown: { x: 25, z: 29.5, d: 13 },
  seasonwoods: { x: 17, z: 25, d: 11 },
  seasonrocks: { x: 41, z: 24, d: 11 },
  seasonshore: { x: 38, z: 38, d: 13 },
  seasonunits: { x: 30.5, z: 33.6, d: 7 },
};

export function seasonScene(params) {
  const game = new Game({ seed: 5, ai: false, mapSize: 64 });
  const { map } = game;
  for (const u of [...game.units]) game.kill(u);
  for (const b of [...game.buildings]) game.removeBuilding(b);
  game.cleanup();
  game.effects.length = 0;
  game.elimination = false;
  const each = (f) => {
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) f(x, y);
  };
  const wob = (x, y) => (hash(x * 31 + y * 57) - 0.5) * 1.4;
  each((x, y) => {
    map.set(x, y, T.GRASS);
    // The sea takes the lower right corner, with an inlet.
    const coast = 45 - (x - 20) * 0.34 + Math.sin(x * 0.45) * 1.6;
    if (y > coast && x > 22) map.set(x, y, T.WATER);
  });
  const blob = (cx, cy, rx, ry, t) => each((x, y) => {
    if (map.get(x, y) !== T.WATER && Math.hypot((x - cx) / rx, (y - cy) / ry) + wob(x, y) / rx < 1) map.set(x, y, t);
  });
  blob(14, 24, 7, 8, T.TREE);
  blob(24, 14, 13, 5, T.TREE);
  blob(12, 42, 8, 5, T.TREE);
  blob(54, 20, 6, 8, T.TREE);
  blob(29, 39, 2.6, 1.8, T.TREE);
  each((x, y) => (x < 4 || y < 6 || x > 60) && map.get(x, y) !== T.WATER && map.set(x, y, T.TREE));
  blob(44, 21, 3.4, 2.2, T.ROCK);
  blob(38, 15, 2.2, 1.6, T.ROCK);
  blob(21, 41, 1.6, 1.4, T.ROCK);
  for (const [x, y] of [[36, 24], [47, 27], [34, 36], [19, 36]]) map.set(x, y, T.ROCK);
  // Paths from the town to the mine and down to the water.
  const path = (x0, y0, x1, y1) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n + Math.sin(i * 0.5) * 0.4;
      const y = y0 + ((y1 - y0) * i) / n + Math.cos(i * 0.4) * 0.4;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) if (map.get(x + dx | 0, y + dy | 0) === T.GRASS) map.set(x + dx | 0, y + dy | 0, T.DIRT);
    }
  };
  path(25, 31, 38, 26);
  path(25, 31, 33, 38);
  path(20, 30, 25, 31);
  path(38, 26, 52, 32);
  for (const [x, y] of [[20, 26], [21, 24], [20, 28], [19, 30], [27, 19], [29, 18]]) map.set(x, y, T.STUMP);

  const build = (type, owner, x, y, more = {}) => Object.assign(game.addBuilding(type, owner, x, y), more);
  build('townhall', PLAYER, 23, 26);
  build('barracks', PLAYER, 29, 27);
  build('farm', PLAYER, 28, 22);
  build('farm', PLAYER, 31, 22);
  build('lumbermill', PLAYER, 23, 32);
  build('tower', PLAYER, 34, 31);
  const site = build('blacksmith', PLAYER, 27, 34);
  Object.assign(site, { constructing: true, progress: 0.5, hp: site.maxHp * 0.6 });
  build('goldmine', NEUTRAL, 38, 22, { gold: 9000 });
  build('tower', ENEMY, 50, 28);
  build('farm', ENEMY, 48, 24);

  const still = [];
  const put = (type, owner, x, y, dx = 1, dy = 0, more = {}) => {
    const u = game.addUnit(type, owner, x, y);
    Object.assign(u, { dirX: dx, dirY: dy, facing: dx < 0 ? -1 : 1, hp: 1e5, maxHp: 1e5, peaceful: true }, more);
    still.push(u);
    return u;
  };
  for (let i = 0; i < 4; i++) put('footman', PLAYER, 29 + i, 32, 1, 0.3);
  for (let i = 0; i < 3; i++) put('archer', PLAYER, 28 + i, 33, 1, 0.3);
  put('knight', PLAYER, 32, 34, 1, 0.2);
  put('peasant', PLAYER, 27, 30, -1, 0, { carry: { type: 'gold', amount: 10 } });
  put('peasant', PLAYER, 35, 27, 1, 0);
  put('peasant', PLAYER, 21, 31, 1, 0, { carry: { type: 'wood', amount: 10 } });
  game.commandHarvestWood([game.addUnit('peasant', PLAYER, 21, 25), game.addUnit('peasant', PLAYER, 21, 27)], 19, 25);
  for (let i = 0; i < 3; i++) put('footman', ENEMY, 45 + i, 30, -1, 0.2);
  put('archer', ENEMY, 47, 31, -1, 0);
  put('knight', ENEMY, 44, 31, -1, 0);
  put('destroyer', PLAYER, 40, 43, 1, -0.2);
  put('transport', PLAYER, 45, 40, 1, 0.3);
  put('flyer', PLAYER, 36, 29, 1, 0.4);
  // A few of them hurt, so that health bars show.
  still[1].hp = 6e4;
  still[12].hp = 3e4;

  let t = 0;
  const tick = (dt) => {
    if (params.get('after') && t < 0.3 && t + dt >= 0.3) {
      each((x, y) => {
        const was = map.get(x, y);
        if (was === T.TREE && Math.hypot(x - 19, y - 24) < 4.5) map.set(x, y, T.STUMP);
        if (was === T.ROCK && Math.hypot(x - 42, y - 21) < 2.6) map.set(x, y, T.DIRT);
        if (x > 30 && y > 35 && y > 57 - x * 0.5 && was !== T.WATER && !game.buildingGrid[y * map.w + x]) map.set(x, y, T.WATER);
      });
      game.addEffect({ type: 'blast', kind: 'keg', x: 42 * TILE, y: 21.5 * TILE, size: 2.5, life: 1 });
      game.addEffect({ type: 'rubble', x: 33 * TILE, y: 29.5 * TILE, size: 2, owner: ENEMY, life: 60 });
    }
    t += dt;
  };
  game.revealMap = params.get('fog') !== '1';
  game.updateFog();
  return { game, tick, selection: new Set(still.slice(0, 8).map((u) => u.id)) };
}
