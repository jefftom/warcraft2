// The showcase's sea scenes: two island harbours with a fleet between them,
// flyers, siege engines, heroes and every new effect, all placed by hand.

import { Game } from '../src/game.js';
import { T, TILE, PLAYER, ENEMY, NEUTRAL } from '../src/config.js';
import { hash } from '../src/three/geo.js';

export const SEA_PRESETS = {
  island: { x: 29, z: 31, d: 40 },
  coast: { x: 30, z: 38, d: 15 },
  sea: { x: 48, z: 60, d: 42 },
  flood: { x: 28, z: 32, d: 30 },
  fleet: { x: 47, z: 57, d: 15 },
  fleetclose: { x: 45, z: 55.4, d: 8 },
  orcfleet: { x: 45, z: 59.6, d: 8 },
  battle: { x: 47, z: 73, d: 17 },
  harbour: { x: 31, z: 41, d: 19 },
  orcharbour: { x: 65.5, z: 41, d: 19 },
  harbourbuild: { x: 48, z: 85, d: 18 },
  arsenal: { x: 28, z: 30.5, d: 15 },
  orcarsenal: { x: 66.5, z: 30.5, d: 15 },
  bell: { x: 47, z: 49, d: 10 },
  sky: { x: 47, z: 43, d: 15 },
  skyclose: { x: 44, z: 42, d: 7.5 },
  heroes: { x: 28, z: 35.5, d: 8.5 },
  heroesclose: { x: 27, z: 35.6, d: 5 },
  siegeworks: { x: 66, z: 36, d: 8.5 },
  shots: { x: 47, z: 73, d: 16 },
  magic: { x: 26, z: 31.5, d: 17 },
  wrecks: { x: 47, z: 66, d: 14 },
};

export function seaScene(focus, params) {
  const game = new Game({ seed: 3, ai: false, mapSize: 96 });
  const { map } = game;
  for (const u of [...game.units]) game.kill(u);
  for (const b of [...game.buildings]) game.removeBuilding(b);
  game.cleanup();
  game.effects.length = 0;
  game.elimination = false;
  // Water everywhere, then two big islands and a few skerries.
  const isle = (cx, cy, rx, ry) => {
    for (let y = 0; y < map.h; y++) {
      for (let x = 0; x < map.w; x++) {
        const a = Math.atan2(y - cy, x - cx);
        const wob = 1 + 0.12 * Math.sin(a * 3 + cx) + 0.08 * Math.sin(a * 7 + cy);
        const d = Math.hypot((x - cx) / rx, (y - cy) / ry) / wob;
        if (d < 1) map.set(x, y, d < 0.55 && hash(x * 31 + y * 57) < 0.06 ? T.DIRT : T.GRASS);
      }
    }
  };
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) map.set(x, y, T.WATER);
  isle(28, 28, 13, 12);
  isle(67, 28, 13, 12);
  isle(10, 60, 5, 7);
  isle(80, 66, 6, 5);
  isle(48, 14, 4, 3);
  const wood = (cx, cy, r) => {
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (map.isWalkable(x, y) && Math.hypot(x - cx, y - cy) < r - hash(x * 7 + y * 13)) map.set(x, y, T.TREE);
  };
  wood(19, 24, 5);
  wood(28, 18, 4);
  wood(75, 24, 5);
  wood(67, 18, 4);
  wood(10, 60, 4);
  wood(80, 66, 3);
  for (const [x, y] of [[38, 33], [39, 34], [57, 34], [48, 14], [56, 31]]) map.set(x, y, T.ROCK);

  const still = [];
  const put = (type, owner, x, y, dx = 1, dy = 0, more = {}) => {
    const u = game.addUnit(type, owner, x, y);
    u.dirX = dx;
    u.dirY = dy;
    u.facing = dx < 0 ? -1 : 1;
    Object.assign(u, { hp: 1e5, maxHp: 1e5, peaceful: true }, more);
    still.push(u);
    return u;
  };
  const build = (type, owner, x, y, more = {}) => Object.assign(game.addBuilding(type, owner, x, y), more);
  const SHIPS = ['tanker', 'transport', 'destroyer', 'battleship'];

  // Harbours: a yard half in the water, a platform and a free patch offshore.
  for (const [who, x] of [[PLAYER, 24], [ENEMY, 63]]) {
    build('townhall', who, x + 2, 24);
    build('foundry', who, x - 1, 29);
    build('roost', who, x + 3, 29);
    build('tower', who, x + 8, 30);
    build('farm', who, x + 8, 27);
    build('shipyard', who, x + 2, 39);
    build('oilplatform', who, x + 9, 41, { oil: 4000 });
    build('oilpatch', NEUTRAL, x + 9, 46, { oil: 6000 });
    put('tanker', who, x + 7, 42, 1, 0, { carry: { type: 'oil', amount: 10 } });
    put('transport', who, x - 1, 42, 0, 1);
    put('destroyer', who, x + 3, 43, -1, 0);
    put('peasant', who, x + 7, 28, 0, 1);
  }
  build('belltower', NEUTRAL, 32, 22);
  build('belltower', ENEMY, 47, 47);

  // The fleets in line, human row above.
  for (const [who, y] of [[PLAYER, 55], [ENEMY, 59]]) {
    SHIPS.forEach((t, i) => {
      put(t, who, 41 + i * 3, y, 1, 0);
      put(t, who, 42 + i * 3, y + 2, 1, 1, { carry: t === 'tanker' ? { type: 'oil', amount: 10 } : null });
    });
  }
  for (const u of still) if (u.type === 'transport' && u.dirY && u.y > 50 * TILE) u.cargo = [1, 2, 3, 4];

  // Everyone in the air, and the same on the ground below for scale.
  for (const [who, y] of [[PLAYER, 41], [ENEMY, 44]]) {
    put('flyer', who, 42, y, 1, 0);
    put('flyer', who, 45, y, 0, 1);
    put('flyer', who, 48, y, -1, 0.4);
    put('flyer', who, 51, y, 0, -1);
    put('scout', who, 43, y - 1, 1, 1);
    put('scout', who, 46, y - 1, -1, 1, { peaceful: true });
    put('scout', who, 49, y - 1, 0.4, -1);
  }
  // Heroes and engines, with foot soldiers next to them for scale.
  for (const [who, x] of [[PLAYER, 25], [ENEMY, 63]]) {
    put('champion', who, x, 35, 0, 1);
    put('captain', who, x + 1, 35, 0, 1);
    put('footman', who, x + 2, 35, 0, 1);
    put('catapult', who, x + 4, 35, 1, 0);
    put('catapult', who, x + 6, 36, 0, 1);
  }
  if (/^heroes/.test(focus)) {
    put('champion', ENEMY, 28, 37, 0, 1);
    put('captain', ENEMY, 29, 37, 0, 1);
    put('footman', ENEMY, 30, 37, 0, 1);
    put('footman', PLAYER, 24, 37, 0, 1, { buff: { kind: 'guard', t: 9e9 } });
    put('footman', ENEMY, 26, 37, 0, 1, { buff: { kind: 'warcry', t: 9e9 } });
  }

  if (focus === 'harbourbuild') {
    for (const [i, t] of ['shipyard', 'oilplatform', 'foundry', 'roost'].entries()) {
      for (const [who, y] of [[PLAYER, 80], [ENEMY, 85]]) {
        if (t === 'foundry' || t === 'roost') for (let yy = y - 1; yy < y + 4; yy++) for (let xx = 39 + i * 5 - 1; xx < 39 + i * 5 + 5; xx++) map.set(xx, yy, T.GRASS);
        const b = build(t, who, 39 + i * 5, y);
        if (params.get('burn')) b.hp = b.maxHp * (0.2 + i * 0.1);
        else Object.assign(b, { constructing: true, progress: Number(params.get('progress') || 0) || 0.25 + i * 0.2, hp: b.maxHp * 0.5 });
      }
    }
  }

  // Ships and engines that fire over and over at a mark.
  const guns = [];
  if (focus === 'battle' || focus === 'shots') {
    const line = [['destroyer', PLAYER, 41, 70], ['battleship', PLAYER, 41, 73], ['destroyer', ENEMY, 52, 71], ['battleship', ENEMY, 53, 75], ['flyer', PLAYER, 44, 77], ['flyer', ENEMY, 50, 78]];
    const marks = [put('tanker', PLAYER, 40, 77, 0, 1), put('tanker', ENEMY, 55, 71, 0, 1)];
    for (const [t, who, x, y] of line) guns.push([put(t, who, x, y, who === PLAYER ? 1 : -1, 0), marks[1 - who]]);
  }

  const fire = (kind, src, dst) => {
    const dx = dst.x - src.x;
    const dy = dst.y - src.y;
    game.projectiles.push({ kind, x: src.x, y: src.y, sx: src.x, sy: src.y, tx: dst.x, ty: dst.y, src: src.id, target: dst.id, owner: src.owner, stats: { damage: 1, pierce: 0 }, dead: false, angle: Math.atan2(dy, dx), speed: 200 });
  };
  let t = 0;
  const every = (s, dt) => Math.floor((t + dt) / s) !== Math.floor(t / s);
  const tick = (dt) => {
    for (const [i, [u, mark]] of guns.entries()) {
      if (every(2.4 + i * 0.2, dt)) {
        u.attackAnim = 0.3;
        u.order = { type: 'attack', target: mark.id };
        u.cooldown = 2;
        fire(u.def.projectile, u, mark);
      }
    }
    if (focus === 'shots' && every(0.8, dt)) {
      ['rock', 'spear', 'fire', 'ball', 'broadside', 'shot', 'storm', 'shell'].forEach((kind, i) => fire(kind, { x: 42 * TILE, y: (67 + i * 1.5) * TILE, owner: 0, id: 0 }, { x: 53 * TILE, y: (67 + i * 1.5) * TILE, id: 0 }));
    }
    if (focus === 'magic' && every(1.6, dt)) {
      ['heal', 'warcry', 'lightning', 'powder'].forEach((type, i) => game.addEffect({ type, x: (20 + i * 4.6) * TILE, y: 33 * TILE, size: [3, 3, 2.5, 2][i], life: 1.4 }));
      game.addEffect({ type: 'splash', x: 25 * TILE, y: 41 * TILE, size: 1.3, life: 1 });
      game.addEffect({ type: 'flood', x: 30 * TILE, y: 39 * TILE, size: 3, life: 1.5 });
    }
    if (focus === 'wrecks' && t === 0) {
      SHIPS.forEach((type, i) => [PLAYER, ENEMY].forEach((owner) => game.addEffect({ type: 'corpse', x: (41 + i * 3.4) * TILE, y: (64 + owner * 3) * TILE, unitType: type, owner, facing: 1, life: 18 })));
      game.addEffect({ type: 'rubble', x: 56 * TILE, y: 65 * TILE, size: 3, life: 60 });
      for (const owner of [PLAYER, ENEMY]) game.addEffect({ type: 'corpse', x: (43 + owner * 5) * TILE, y: 70 * TILE, unitType: 'flyer', owner, facing: 1, life: 18 });
    }
    if (focus === 'flood' && t < 1 && t + dt >= 1) {
      for (let y = 30; y < 44; y++) for (let x = 14; x < 44; x++) if (map.get(x, y) !== T.WATER && y > 32 + Math.sin(x) * 1.5 && !game.buildingGrid[y * map.w + x]) map.set(x, y, T.WATER);
      game.addEffect({ type: 'flood', x: 29 * TILE, y: 38 * TILE, size: 7, life: 1.6 });
    }
    if (params.get('move')) for (const u of still) if (u.def.moves) u.moving = true;
    for (const u of still) if (u.moving) u.walkAnim += dt * u.def.speed;
    t += dt;
  };
  game.revealMap = true;
  game.updateFog();
  return { game, tick, selection: new Set(params.get('select') ? still.filter((u) => u.def.moves || u.def.hero).map((u) => u.id) : []) };
}
