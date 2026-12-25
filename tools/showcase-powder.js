// The showcase's powder and deep-water scenes: both sides' kegs, standing about,
// being pushed and going off among trees and rocks, and both boats that swim
// under water, down below, up again, and firing.

import { Game } from '../src/game.js';
import { T, TILE, PLAYER, ENEMY } from '../src/config.js';

export const POWDER_PRESETS = {
  powder: { x: 28, z: 30, d: 14 },
  powderclose: { x: 24.6, z: 27.1, d: 5.6 },
  powderrun: { x: 24, z: 31.4, d: 7.5 },
  powderblast: { x: 34, z: 30, d: 9 },
  divers: { x: 28, z: 31, d: 13 },
  diversclose: { x: 26.4, z: 28.2, d: 6.5 },
  torpedoes: { x: 28.5, z: 36.6, d: 9 },
};

function stage(ground) {
  const game = new Game({ seed: 3, ai: false, mapSize: 64 });
  const { map } = game;
  for (const u of [...game.units]) game.kill(u);
  for (const b of [...game.buildings]) game.removeBuilding(b);
  game.cleanup();
  game.effects.length = 0;
  game.elimination = false;
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) map.set(x, y, ground);
  const put = (type, owner, x, y, dx = 0, dy = 1, more = {}) => {
    const u = game.addUnit(type, owner, x, y);
    return Object.assign(u, { dirX: dx, dirY: dy, facing: dx < 0 ? -1 : 1, peaceful: true, hp: 1e5, maxHp: 1e5 }, more);
  };
  game.revealMap = true;
  game.seeAll = true;
  return { game, map, put };
}

function kegs(focus, params) {
  const { game, map, put } = stage(T.GRASS);
  for (let y = 22; y < 42; y++) for (let x = 16; x < 42; x++) if ((x * 7 + y * 3) % 17 === 0) map.set(x, y, T.DIRT);
  for (let y = 21; y < 25; y++) for (let x = 17; x < 24 - (y % 2); x++) map.set(x, y, T.TREE);
  // What there is to blow up: a wall of rocks, a corner of a wood, and both.
  const marks = [];
  const wall = (x0, y0, w, h, tile) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) marks.push([x, y, tile(x, y)]);
  };
  wall(33, 25, 6, 2, () => T.ROCK);
  wall(33, 32, 6, 3, () => T.TREE);
  wall(28, 36, 5, 2, (x) => (x < 30 ? T.TREE : T.ROCK));
  const rebuild = () => marks.forEach(([x, y, t]) => map.set(x, y, t));
  rebuild();

  // Standing about, next to somebody to compare them with.
  for (const [who, y] of [[PLAYER, 26], [ENEMY, 28]]) {
    put('barrow', who, 23, y, 0, 1);
    put('barrow', who, 25, y, 1, 0.3);
    put('barrow', who, 27, y, -1, -0.6);
    put('peasant', who, 21, y, 0, 1);
    put('footman', who, 22, y, 0, 1);
  }
  if (params.get('spell')) {
    put('barrow', PLAYER, 23, 24, 0, 1, { buff: { kind: 'duck', t: 9e9 } });
    put('barrow', ENEMY, 25, 24, 0, 1, { buff: { kind: 'warcry', t: 9e9 } });
    put('barrow', PLAYER, 27, 24, 0, 1, { buff: { kind: 'guard', t: 9e9 } });
  }
  // Under way: strolling, and running for it.
  const runners = [
    put('barrow', PLAYER, 21, 30, 1, 0),
    put('barrow', ENEMY, 21, 31, 1, 0),
    Object.assign(put('barrow', PLAYER, 26, 32, -1, 0), { rush: true }),
    Object.assign(put('barrow', ENEMY, 26, 33, -1, 0), { rush: true }),
  ];
  const still = [];
  let t = 0;
  const tick = (dt) => {
    for (const [i, u] of runners.entries()) {
      // Driven by hand, so that those who hurry never arrive.
      const lap = ((t * 1.5 + i * 0.9) % 12) - 6;
      const dir = lap < 0 ? 1 : -1;
      u.x = (24 + dir * (Math.abs(lap) - 3) * -1) * TILE;
      u.dirX = dir;
      u.dirY = 0;
      u.moving = true;
      u.walkAnim += dt * 1.5;
      u.order = u.rush ? { type: 'blast', x: 60, y: 60 } : { type: 'move', x: 60, y: 60 };
    }
    if (focus !== 'powderclose' && Math.floor(t / 7) !== Math.floor((t - dt) / 7)) {
      rebuild();
      for (const [who, x, y, tx, ty] of [[PLAYER, 31, 28, 34, 26], [ENEMY, 37, 29, 37, 26], [PLAYER, 32, 30, 34, 32], [ENEMY, 38, 30, 38, 32], [PLAYER, 28, 34, 30, 36]]) {
        const u = put('barrow', who, x, y, 0, 1);
        still.push(u);
        u.setOrder(game, { type: 'blast', x: tx, y: ty });
      }
      // And one that somebody stops in time.
      still.push(put('barrow', PLAYER, 35, 29, 1, 0, { doomed: true }), put('barrow', ENEMY, 36, 30, -1, 0, { doomed: true }));
    }
    if (t % 7 > 1.2) for (const u of still.splice(0)) if (u.doomed && !u.dead) game.kill(u);
    t += dt;
  };
  game.updateFog();
  return { game, tick, selection: new Set() };
}

function deep(focus) {
  const { game, map, put } = stage(T.WATER);
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (Math.hypot(x - 28, (y - 18) * 1.7) < 9 || Math.hypot(x - 40, y - 34) < 3) map.set(x, y, T.GRASS);
  const boats = [];
  for (const [who, y] of [[PLAYER, 26], [ENEMY, 28.7]]) {
    boats.push(put('diver', who, 23, Math.round(y), 0.2, 1), put('diver', who, 25, Math.round(y), 1, 0.3), put('diver', who, 28, Math.round(y), 0.2, 1, { up: true }), put('diver', who, 30, Math.round(y), 1, 0.3, { up: true }));
    put('destroyer', who, 33, Math.round(y), 1, 0.3);
  }
  // Swimming to and fro.
  const cruisers = [put('diver', PLAYER, 23, 31, 1, 0), put('diver', ENEMY, 25, 33, -1, 0), put('diver', PLAYER, 30, 31, 1, 0, { up: true }), put('diver', ENEMY, 32, 33, -1, 0, { up: true })];
  // Firing at a target that will not sink.
  const marks = [put('tanker', PLAYER, 25, 38, 0, 1), put('tanker', ENEMY, 32, 36, 0, 1)];
  const guns = [[put('diver', PLAYER, 28, 36, 1, 0), marks[1]], [put('diver', ENEMY, 29, 38, -1, 0), marks[0]]];
  let t = 0;
  const every = (s, dt) => Math.floor((t + dt) / s) !== Math.floor(t / s);
  const tick = (dt) => {
    for (const u of boats) if (u.up) u.surfaced = 2;
    for (const [i, u] of cruisers.entries()) {
      const lap = ((t + i * 1.7) % 10) - 5;
      const dir = lap < 0 ? 1 : -1;
      u.x = ([24.5, 24.5, 31, 31][i] - dir * (Math.abs(lap) - 2.5)) * TILE;
      u.dirX = dir;
      u.dirY = 0;
      u.moving = true;
      u.walkAnim += dt * 1.6;
      if (u.up) u.surfaced = 2;
    }
    if (every(4.5, dt) || t === 0) {
      for (const [u, mark] of guns) {
        const dx = mark.x - u.x;
        const dy = mark.y - u.y;
        Object.assign(u, { attackAnim: 0.3, surfaced: 2, order: { type: 'attack', target: mark.id }, cooldown: 4.5 });
        game.projectiles.push({ kind: 'torpedo', x: u.x, y: u.y, sx: u.x, sy: u.y, tx: mark.x, ty: mark.y, src: u.id, target: mark.id, owner: u.owner, stats: { damage: 1, pierce: 0 }, dead: false, angle: Math.atan2(dy, dx), speed: 170 });
      }
    }
    if (focus === 'divers' && t === 0) {
      [PLAYER, ENEMY].forEach((owner, i) => game.addEffect({ type: 'corpse', x: (21 + i * 2.4) * TILE, y: 35 * TILE, unitType: 'diver', owner, facing: 1, life: 18 }));
    }
    t += dt;
  };
  game.updateFog();
  return { game, tick, selection: new Set() };
}

export function powderScene(focus, params) {
  const scene = focus.startsWith('powder') ? kegs(focus, params) : deep(focus);
  if (params.get('select')) scene.selection = new Set(scene.game.units.map((u) => u.id));
  return scene;
}
