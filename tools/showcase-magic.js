// The showcase's scenes for spellcasters: casters next to soldiers, their halls
// and the keeps, everything a spell does to somebody, and every spell in turn.

import { Game } from '../src/game.js';
import { T, TILE, PLAYER, ENEMY } from '../src/config.js';

export const MAGIC_PRESETS = {
  casters: { x: 26, z: 36, d: 9 },
  castersclose: { x: 24.5, z: 36, d: 5 },
  sanctums: { x: 28, z: 25, d: 17 },
  keeps: { x: 28, z: 18, d: 17 },
  guntowers: { x: 28, z: 11.5, d: 12 },
  walls: { x: 45, z: 20.5, d: 13 },
  wallsclose: { x: 44.5, z: 17, d: 5 },
  sanctumbuild: { x: 28, z: 49, d: 17 },
  bewitched: { x: 26, z: 41, d: 9 },
  spells: { x: 28, z: 57, d: 15 },
};

export function magicScene(focus) {
  const game = new Game({ seed: 3, ai: false, mapSize: 64 });
  const { map } = game;
  for (const u of [...game.units]) game.kill(u);
  for (const b of [...game.buildings]) game.removeBuilding(b);
  game.cleanup();
  game.effects.length = 0;
  game.elimination = false;
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) map.set(x, y, x < 8 || x > 50 || y < 8 ? T.TREE : T.GRASS);

  const still = [];
  const put = (type, owner, x, y, dx = 0, dy = 1, more = {}) => {
    const u = game.addUnit(type, owner, x, y);
    Object.assign(u, { dirX: dx, dirY: dy, facing: dx < 0 ? -1 : 1, hp: 1e5, maxHp: 1e5, peaceful: true }, more);
    still.push(u);
    return u;
  };
  const build = (type, owner, x, y, more = {}) => Object.assign(game.addBuilding(type, owner, x, y), more);

  for (const [who, x] of [[PLAYER, 18], [ENEMY, 30]]) {
    build('townhall', who, x, 16);
    build('townhall', who, x + 6, 16).promote();
    build('sanctum', who, x, 24);
    build('sanctum', who, x + 6, 24, { queue: [{ kind: 'unit', type: 'caster', time: 1e9, elapsed: 1 }] });
    build('sanctum', who, x, 48, { constructing: true, progress: 0.35, hp: 300 });
    build('sanctum', who, x + 6, 48, { constructing: true, progress: 0.75, hp: 500 });
  }
  // A corner of a town behind its wall, with a gap for a gate, one piece half done and one half gone.
  for (const [who, y] of [[PLAYER, 13], [ENEMY, 21]]) {
    for (let i = 0; i < 9; i++) if (i !== 4 && i !== 5) build('wall', who, 41 + i, y + 5);
    for (let j = 0; j < 5; j++) build('wall', who, 41, y + j);
    build('wall', who, 45, y + 5, { constructing: true, progress: 0.6, hp: 100 });
    build('wall', who, 43, y + 2);
    build('wall', who, 48, y + 2, { hp: 60 });
    build('farm', who, 45, y + 1);
    put('footman', who, 46, y + 6);
    put('archer', who, 43, y + 4);
  }
  // Towers with and without a gun. The guns follow somebody who walks up and down.
  const guns = [];
  for (const [who, x] of [[PLAYER, 22], [ENEMY, 30]]) {
    build('tower', who, x, 10);
    const tower = build('tower', who, x + 3, 10);
    tower.promote();
    guns.push(tower);
    put('footman', who, x + 2, 13);
  }
  const walker = put('knight', ENEMY, 28, 14, 1, 0, { moving: true });
  // Two casters, a brawler, and soldiers for scale; one row faces us, one walks past.
  for (const [who, y] of [[PLAYER, 35], [ENEMY, 37]]) {
    put('caster', who, 23, y);
    put('footman', who, 24, y);
    put('archer', who, 25, y);
    put('caster', who, 26, y, 1, 0, { moving: true });
    put('bones', who, 27, y);
    put('bones', who, 28, y, 1, 0, { moving: true });
    put('caster', who, 29, y, 0, -1);
  }
  // Everything a spell can do to somebody.
  for (const [who, y] of [[PLAYER, 40], [ENEMY, 42]]) {
    ['duck', 'mire', 'warcry', 'guard'].forEach((kind, i) => put(i === 1 ? 'knight' : 'footman', who, 23 + i, y, 0, 1, { buff: { kind, t: 9e9 } }));
    put('knight', who, 28, y, 1, 0, { buff: { kind: 'duck', t: 9e9 }, moving: true });
    put('peasant', who, 29, y, 0, 1, { buff: { kind: 'duck', t: 9e9 } });
  }
  const mages = [put('caster', PLAYER, 20, 60, 1, 0), put('caster', ENEMY, 36, 60, -1, 0)];
  const target = put('footman', ENEMY, 24, 60, -1, 0);

  let t = 0;
  const every = (s, dt) => Math.floor((t + dt) / s) !== Math.floor(t / s);
  const tick = (dt) => {
    if (focus === 'spells' && (t === 0 || every(2, dt))) {
      ['mend', 'duck', 'lightfall', 'frenzy', 'bones', 'mire'].forEach((type, i) =>
        game.addEffect({ type, x: (21 + (i % 3) * 6 + 0.5) * TILE, y: (i < 3 ? 54.5 : 58.5) * TILE, size: { lightfall: 2, bones: 1, mire: 2.5 }[type] || 0.6, life: type === 'mire' ? 8 : 1.2 }),
      );
    }
    if (every(1.2, dt)) {
      for (const m of mages) {
        m.attackAnim = 0.3;
        m.order = { type: 'attack', target: target.id };
        game.projectiles.push({ kind: 'spark', x: m.x, y: m.y, sx: m.x, sy: m.y, tx: target.x, ty: target.y, src: m.id, target: target.id, owner: m.owner, stats: { damage: 1, pierce: 0 }, dead: false, angle: Math.atan2(target.y - m.y, target.x - m.x), speed: 200 });
      }
    }
    const at = Math.sin(t * 0.7);
    Object.assign(walker, { x: (28 + at * 5) * TILE, dirX: Math.cos(t * 0.7) < 0 ? -1 : 1 });
    for (const b of guns) {
      b.target = walker.id;
      b.cooldown -= dt;
      if (b.cooldown <= 0) b.cooldown = b.def.attack.cooldown;
    }
    for (const u of still) if (u.moving) u.walkAnim += dt * u.def.speed;
    t += dt;
  };
  game.revealMap = true;
  game.updateFog();
  return { game, tick, selection: new Set() };
}
