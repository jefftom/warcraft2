// The showcase's scenes for the elves: everybody next to humans and orcs for scale,
// the town in every state, the fleet, and what their spells and shots look like.
// Add &season=winter or &season=wastes for the other seasons.

import { Game } from '../src/game.js';
import { T, TILE } from '../src/config.js';

export const ELF_PRESETS = {
  elves: { x: 25, z: 14.6, d: 10 },
  elvesclose: { x: 22.6, z: 13.6, d: 5.2 },
  elfheroes: { x: 30.6, z: 13.8, d: 5.2 },
  elfwork: { x: 24, z: 20, d: 8 },
  elfriders: { x: 24.5, z: 25.6, d: 9 },
  elfridersclose: { x: 21.6, z: 25.2, d: 5 },
  elfsky: { x: 32.5, z: 25.4, d: 7 },
  elftown: { x: 29, z: 34.5, d: 23 },
  elftown1: { x: 21.5, z: 33.5, d: 10 },
  elftown2: { x: 30, z: 33.5, d: 10 },
  elftown3: { x: 38.5, z: 33.5, d: 10 },
  elftown4: { x: 21.5, z: 39.5, d: 10 },
  elftown5: { x: 30, z: 39.5, d: 10 },
  elftown6: { x: 38.5, z: 39.5, d: 10 },
  elfbuild: { x: 29, z: 47.5, d: 22 },
  elfhedge: { x: 46, z: 14.5, d: 8 },
  elfspells: { x: 27, z: 58.5, d: 15 },
  elfbuffs: { x: 24, z: 53, d: 6 },
  elfshots: { x: 41, z: 58, d: 12 },
  elffleet: { x: 64.5, z: 34, d: 14 },
  elffleetclose: { x: 62.5, z: 33, d: 7 },
  elfharbour: { x: 60.5, z: 22.5, d: 14 },
};

const ELF = 0;
const FOE = 1; // elves of another color
const HUMAN = 2;
const ORC = 3;

export function elfScene(focus, params) {
  const game = new Game({ seed: 3, mapSize: 80, players: ['elf', 'elf', 'human', 'orc'].map((faction) => ({ faction, controller: 'idle' })) });
  const { map } = game;
  map.season = params?.get('season') || 'summer';
  for (const u of [...game.units]) game.kill(u);
  for (const b of [...game.buildings]) game.removeBuilding(b);
  game.cleanup();
  game.effects.length = 0;
  game.elimination = false;
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) map.set(x, y, x > 56 ? T.WATER : x < 9 || y < 7 || (x > 53 && (y < 17 || y > 29)) ? T.TREE : T.GRASS);
  for (const [x, y] of [[20, 18], [20, 19], [21, 18]]) map.set(x, y, T.TREE);

  const still = [];
  const put = (type, owner, x, y, dx = 0, dy = 1, more = {}) => {
    const u = game.addUnit(type, owner, Math.floor(x), Math.floor(y));
    Object.assign(u, { dirX: dx, dirY: dy, facing: dx < 0 ? -1 : 1, hp: 1e5, maxHp: 1e5, peaceful: true, x: (x + 0.5) * TILE, y: (y + 0.5) * TILE }, more);
    still.push(u);
    return u;
  };
  const build = (type, owner, x, y, more = {}) => Object.assign(game.addBuilding(type, owner, x, y), more);

  // On foot: facing us, walking past, from behind; then humans and orcs for scale.
  const FEET = ['peasant', 'footman', 'archer', 'caster'];
  FEET.forEach((type, i) => {
    put(type, ELF, 20 + i, 13);
    put(type, FOE, 25 + i, 13);
    put(type, ELF, 20 + i, 15, 1, 0, { moving: true });
    put(type, FOE, 25 + i, 15, 0, -1);
    put(type, HUMAN, 20 + i, 17);
    put(type, ORC, 25 + i, 17);
  });
  put('champion', ELF, 30, 13);
  put('captain', ELF, 31, 13);
  put('champion', FOE, 30, 15, 1, 0, { moving: true });
  put('captain', FOE, 31, 15, -1, 0, { moving: true });
  put('champion', HUMAN, 32.4, 13);
  put('champion', ORC, 32.4, 15);

  // At work: gold, wood, chopping; and a fight.
  put('peasant', ELF, 23, 19, 1, 0, { moving: true, carry: { type: 'gold', amount: 10 } });
  put('peasant', ELF, 25, 19, 1, 0, { moving: true, carry: { type: 'wood', amount: 10 } });
  const jack = put('peasant', ELF, 21, 19, -1, 0, { order: { type: 'harvest', res: 'wood', tx: 20, ty: 19, phase: 'chopping' } });
  const fighters = [put('footman', ELF, 24, 21, 1, 0), put('footman', FOE, 25, 21, -1, 0), put('archer', ELF, 21, 21, 1, 0), put('knight', FOE, 27, 21, -1, 0), put('knight', ELF, 26, 21, 1, 0), put('champion', ELF, 29, 21, 1, 0), put('captain', ELF, 29, 19, 1, 0)];

  // Beasts and engines.
  ['knight', 'catapult', 'barrow'].forEach((type, i) => {
    put(type, ELF, 20.5 + i * 2, 24, 0.4, 1);
    put(type, FOE, 20.5 + i * 2, 27, 1, 0, { moving: true });
    put(type, HUMAN, 26.5 + i * 1.6, 27);
  });
  put('flyer', ELF, 31, 24.5, 0.5, 1, { moving: true });
  put('flyer', FOE, 31.5, 27, 1, 0, { moving: true });
  put('scout', ELF, 34, 24.5, 0, 1, { moving: true });
  put('scout', FOE, 34, 27, 1, 0, { moving: true });

  // The town, twice; the second row has the grown versions. Then half built, and on fire.
  const TOWN = [['townhall', 17], ['farm', 22], ['barracks', 25], ['lumbermill', 29], ['blacksmith', 33], ['tower', 37], ['foundry', 40], ['roost', 44], ['sanctum', 48]];
  TOWN.forEach(([type, x], i) => {
    build(type, ELF, x, 31);
    const b = build(type, FOE, x, 37);
    if (b.def.keep) b.promote();
    build(type, i % 2 ? FOE : ELF, x, 43, { constructing: true, progress: 0.25 + (i % 4) * 0.2, hp: 300 });
    build(type, i % 2 ? ELF : FOE, x, 48).hp *= i % 2 ? 0.45 : 0.2;
  });
  put('footman', ELF, 21, 35);
  put('knight', HUMAN, 24, 35);
  put('footman', FOE, 32, 41);

  // A corner of a town behind its hedge, one piece half grown and one half cut down.
  for (let i = 0; i < 8; i++) if (i !== 4) build('wall', ELF, 42 + i, 16);
  for (let j = 0; j < 4; j++) build('wall', ELF, 42, 12 + j);
  build('wall', ELF, 46, 13, { constructing: true, progress: 0.5, hp: 100 });
  build('wall', FOE, 48, 13).hp = 60;
  put('footman', ELF, 46, 17);
  put('archer', ELF, 44, 14);

  // What spells do to somebody.
  ['guard', 'sleep', 'hush', 'bloom', 'warcry', 'mire'].forEach((kind, i) => {
    put('footman', ELF, 21 + i, 52, 0, 1, { buff: { kind, t: 9e9 } });
    put(i % 2 ? 'knight' : 'archer', kind === 'hush' ? ELF : ORC, 21 + i, 54, 0, 1, { buff: { kind, t: 9e9 } });
  });
  // Shots: slinger, thistle tree and heron at a crowd of orcs.
  const slinger = put('catapult', ELF, 37, 58, 1, 0);
  const thorns = build('tower', ELF, 37, 60);
  thorns.promote();
  const targets = [put('footman', ORC, 43, 58, -1, 0), put('footman', ORC, 44, 61, -1, 0), put('knight', ORC, 44, 55, -1, 0)];
  const singer = put('caster', ELF, 38, 55, 1, 0);

  // The fleet, and the harbour on the coast.
  const SHIPS = ['tanker', 'transport', 'destroyer', 'battleship'];
  SHIPS.forEach((type, i) => {
    put(type, ELF, 59.5 + i * 2.4, 31, 0.6, 1);
    put(type, FOE, 59.5 + i * 2.4, 34, 1, 0, { moving: true });
    put(type, HUMAN, 59.5 + i * 2.4, 37, 1, 0);
  });
  still.find((u) => u.type === 'tanker' && u.owner === FOE).carry = { type: 'oil', amount: 100 };
  const diver = put('diver', ELF, 70, 31, 0.6, 1, { surfaced: 9e9 });
  put('diver', ELF, 70, 34, 1, 0, { moving: true });
  put('diver', HUMAN, 70, 37, 1, 0, { surfaced: 9e9 });
  build('shipyard', ELF, 55, 20);
  build('shipyard', FOE, 55, 25, { constructing: true, progress: 0.6, hp: 300 });
  build('oilpatch', -1, 61, 24);
  build('oilplatform', ELF, 61, 19);
  build('oilplatform', FOE, 66, 19, { constructing: true, progress: 0.6, hp: 300 });

  let t = 0;
  const every = (s, dt) => Math.floor((t + dt) / s) !== Math.floor(t / s);
  const shoot = (kind, src, target, speed, owner = ELF) => game.projectiles.push({ kind, x: src.x ?? src.px, y: src.y > 1000 ? src.y : (src.py ?? src.y), sx: src.px ?? src.x, sy: src.py ?? src.y, tx: target.x, ty: target.y, src: src.id, target: 0, owner, stats: { damage: 0, pierce: 0 }, dead: false, angle: Math.atan2(target.y - (src.py ?? src.y), target.x - (src.px ?? src.x)), speed });
  const tick = (dt) => {
    if (focus === 'elfspells' && (t === 0 || every(2.4, dt))) {
      [['bark', 21, 57, 0.6, 1.2], ['lullaby', 26, 57, 2, 1.2], ['hush', 32, 57, 2.5, 1.2], ['bloom', 23, 63, 4.5, 1.2], ['volley', 32, 63, 2.5, 1.2]].forEach(([type, x, y, size, life]) => game.addEffect({ type, x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, size, life }));
    }
    if (focus === 'elfshots' && (t === 0 || every(1.6, dt))) {
      slinger.attackAnim = singer.attackAnim = 0.3;
      shoot('acorn', slinger, targets[0], 210);
      shoot('thistle', thorns, targets[1], 220);
      shoot('spark', singer, targets[2], 200);
      shoot('lantern', { x: 41 * TILE, y: 54 * TILE, id: 0 }, targets[0], 250);
    }
    if (every(1, dt)) for (const u of fighters) u.attackAnim = 0.3;
    if (every(3, dt)) for (const u of still) if (u.type === 'battleship' || u.type === 'destroyer') u.attackAnim = 0.3;
    thorns.target = targets[1].id;
    jack.workAnim += dt;
    diver.surfaced = 9e9;
    for (const u of still) if (u.moving) u.walkAnim += dt * u.def.speed;
    t += dt;
  };
  game.revealMap = true;
  game.localPlayer = ELF;
  game.updateFog();
  return { game, tick, selection: new Set() };
}
