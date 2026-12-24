// A fixed scene with every unit, building, prop and effect, for checking the
// 3D art. Open tools/showcase.html?focus=units (see PRESETS) via `npm start`,
// or screenshot it with `node tools/shot.mjs --focus units`.

import { Game } from '../src/game.js';
import { T, TILE, PLAYER, ENEMY, SEASONS, STEP } from '../src/config.js';
import { Renderer3D } from '../src/three/index.js';
import { SEA_PRESETS, seaScene } from './showcase-sea.js';
import { MAGIC_PRESETS, magicScene } from './showcase-magic.js';
import { POWDER_PRESETS, powderScene } from './showcase-powder.js';
import { SEASON_PRESETS, seasonScene } from './showcase-seasons.js';
import { ELF_PRESETS, elfScene } from './showcase-elf.js';

const params = new URLSearchParams(location.search);
const focus = params.get('focus') || 'overview';

// Camera presets: centre (tiles) and distance.
export const PRESETS = {
  overview: { x: 40, z: 41, d: 40 },
  units: { x: 27, z: 31.5, d: 12 },
  unitsclose: { x: 24.5, z: 31.5, d: 6.5 },
  fight: { x: 45, z: 31.5, d: 13 },
  buildings: { x: 31, z: 44, d: 24 },
  townhall: { x: 22, z: 42, d: 12 },
  workshops: { x: 35, z: 42.5, d: 13 },
  construction: { x: 27, z: 53.5, d: 15 },
  foliage: { x: 55, z: 44, d: 19 },
  effects: { x: 44, z: 36, d: 15 },
  fog: { x: 66, z: 42, d: 28 },
  // Brick-style prototype scene (?style=brick).
  brick: { x: 26.5, z: 40.5, d: 13 },
  brickclose: { x: 24, z: 39.6, d: 6.2 },
  brickwide: { x: 28, z: 41, d: 22 },
  brickunits: { x: 22.5, z: 37.2, d: 5.5 },
  brickarmies: { x: 26.5, z: 36.6, d: 8.5 },
  // Every brick building, human row above, orc row below (?style=brick).
  bricktown: { x: 32.5, z: 46, d: 23 },
  bricktown1: { x: 23.5, z: 42, d: 9.5 },
  bricktown2: { x: 33, z: 42, d: 9.5 },
  bricktown3: { x: 42, z: 42.5, d: 9.5 },
  bricktown4: { x: 23.5, z: 48.5, d: 9.5 },
  bricktown5: { x: 33, z: 48.5, d: 9.5 },
  bricktown6: { x: 42, z: 48, d: 9.5 },
  brickbuild: { x: 33, z: 54, d: 14 },
  // Orc buildings: complete, close up, then half-built and burning; and cannons.
  orctown: { x: 31, z: 43, d: 23 },
  orctown1: { x: 23.5, z: 42, d: 9 },
  orctown2: { x: 32.5, z: 41.7, d: 9 },
  orctown3: { x: 40.5, z: 41.5, d: 9 },
  orcbuild: { x: 31.5, z: 48, d: 16 },
  orcburn: { x: 31.5, z: 54, d: 16 },
  cannons: { x: 29.5, z: 42.5, d: 11 },
  // Orcs at work and in battle; cannons shelling runners. Add &skip=4 to start 4 s in.
  warband: { x: 27.5, z: 41, d: 12.5 },
  siege: { x: 28, z: 42, d: 16 },
  // Islands, ships, flyers, heroes: scenes of their own in showcase-sea.js.
  ...SEA_PRESETS,
  // Spellcasters, keeps and spells, in showcase-magic.js.
  ...MAGIC_PRESETS,
  // Powder barrows and the boats under water, in showcase-powder.js.
  ...POWDER_PRESETS,
  // A valley to look at in every season, in showcase-seasons.js.
  ...SEASON_PRESETS,
  // The elves, in showcase-elf.js.
  ...ELF_PRESETS,
};
const room = params.get('style') === 'bedroom';
const style = room || params.get('style') === 'brick' ? 'brick' : 'standard';

let game = new Game({ seed: 3, ai: false });
const { map } = game;

// Clear a stage in the middle of the map, removing anything already there.
for (const u of [...game.units]) if (u.tx >= 14 && u.tx < 68 && u.ty >= 22 && u.ty < 62) game.kill(u);
for (const b of [...game.buildings]) {
  if (b.x + b.size > 14 && b.x < 68 && b.y + b.size > 22 && b.y < 62) game.removeBuilding(b);
}
game.cleanup();
for (let y = 22; y < 62; y++) for (let x = 14; x < 68; x++) map.set(x, y, (x * 7 + y * 3) % 23 === 0 ? T.DIRT : T.GRASS);

// Foliage corner: a forest, a lake, rocks, stumps and a dirt path.
for (let y = 38; y < 50; y++) for (let x = 50; x < 62; x++) if ((x - 56) ** 2 + (y - 44) ** 2 < 30 + ((x * y) % 7)) map.set(x, y, T.TREE);
for (let y = 51; y < 59; y++) for (let x = 51; x < 60; x++) if ((x - 55.5) ** 2 / 16 + (y - 55) ** 2 / 9 < 1) map.set(x, y, T.WATER);
for (const [x, y] of [[50, 34], [51, 35], [53, 34], [62, 37], [63, 52]]) map.set(x, y, T.ROCK);
for (const [x, y] of [[49, 41], [49, 43], [50, 46], [48, 44]]) map.set(x, y, T.STUMP);
for (let x = 14; x < 50; x++) map.set(x, 37, T.DIRT);
// A lake edge and some forest under fog, east of the stage.
for (let y = 36; y < 48; y++) for (let x = 64; x < 68; x++) map.set(x, y, T.TREE);

// Units: a lineup of every type for both sides.
const types = ['peasant', 'peasant', 'peasant', 'footman', 'archer', 'knight'];
const lineup = [];
types.forEach((t, i) => {
  const a = game.addUnit(t, PLAYER, 22 + i * 1, 30);
  const b = game.addUnit(t, ENEMY, 22 + i * 1, 33);
  lineup.push(a, b);
  if (i === 1) {
    a.carry = { type: 'gold', amount: 10 };
    b.carry = { type: 'gold', amount: 10 };
  }
  if (i === 2) {
    a.carry = { type: 'wood', amount: 10 };
    b.carry = { type: 'wood', amount: 10 };
  }
});
for (const u of lineup) u.facing = 1;
// Walkers pacing back and forth so walk cycles show.
const walkers = [game.addUnit('footman', PLAYER, 22, 28), game.addUnit('knight', ENEMY, 31, 28), game.addUnit('peasant', PLAYER, 22, 35)];

// A fight.
const blue = [];
const red = [];
for (let i = 0; i < 3; i++) {
  blue.push(game.addUnit('footman', PLAYER, 42, 29 + i * 2));
  red.push(game.addUnit('footman', ENEMY, 47, 29 + i * 2));
}
blue.push(game.addUnit('archer', PLAYER, 40, 31), game.addUnit('knight', PLAYER, 41, 33));
red.push(game.addUnit('archer', ENEMY, 49, 31), game.addUnit('knight', ENEMY, 48, 33));

// A lumberjack at work.
const jack = game.addUnit('peasant', PLAYER, 49, 40);
game.commandHarvestWood([jack], 50, 40);

// Buildings: both sides, then construction and damage states.
const row = [['townhall', 20], ['farm', 25], ['barracks', 28], ['lumbermill', 32], ['blacksmith', 36], ['tower', 40]];
for (const [type, x] of row) {
  game.addBuilding(type, PLAYER, x, 40);
  game.addBuilding(type, ENEMY, x, 46);
}
const mine = game.addBuilding('goldmine', -1, 43, 40);
mine.gold = 9000;
const c1 = game.addBuilding('barracks', PLAYER, 20, 52);
c1.constructing = true;
c1.progress = 0.3;
c1.hp = c1.maxHp * 0.35;
const c2 = game.addBuilding('farm', PLAYER, 24, 52);
c2.constructing = true;
c2.progress = 0.75;
c2.hp = c2.maxHp * 0.75;
const d1 = game.addBuilding('townhall', ENEMY, 27, 52);
d1.hp = d1.maxHp * 0.4;
const d2 = game.addBuilding('tower', ENEMY, 32, 52);
d2.hp = d2.maxHp * 0.2;
const d3 = game.addBuilding('lumbermill', PLAYER, 35, 52);
d3.hp = d3.maxHp * 0.6;

// Lingering effects.
for (const [x, y] of [[44, 37], [45.5, 37.5], [43, 38]]) {
  game.addEffect({ type: 'corpse', x: x * TILE, y: y * TILE, unitType: 'footman', owner: ENEMY, facing: 1, life: 999 });
}
game.addEffect({ type: 'rubble', x: 39.5 * TILE, y: 37 * TILE, size: 3, life: 999 });

game.revealMap = params.get('fog') !== '1';
game.updateFog();

// The brick prototype scene: footmen of both sides, farms in every state,
// a copse, a pond and a path. It sits on top of the standard scene's stage.
if (style === 'brick') {
  for (let y = 35; y < 48; y++) for (let x = 15; x < 40; x++) map.set(x, y, T.GRASS);
  for (const b of [...game.buildings]) if (b.x + b.size > 14 && b.x < 41 && b.y + b.size > 34 && b.y < 49) game.removeBuilding(b);
  for (const u of [...game.units]) if (u.tx >= 14 && u.tx < 41 && u.ty >= 34 && u.ty < 49) game.kill(u);
  game.cleanup();
  game.effects.length = 0;
  for (let x = 15; x < 40; x++) map.set(x, 38, T.DIRT);
  for (let y = 43; y < 47; y++) for (let x = 16; x < 20; x++) if ((x - 17.5) ** 2 + (y - 44.8) ** 2 < 4.2) map.set(x, y, T.WATER);
  for (let y = 40; y < 47; y++) for (let x = 33; x < 39; x++) if ((x - 35.5) ** 2 + (y - 43) ** 2 < 9) map.set(x, y, T.TREE);
  map.set(31, 45, T.ROCK);
  map.set(21, 46, T.STUMP);
  game.addBuilding('farm', PLAYER, 21, 40);
  game.addBuilding('farm', PLAYER, 24, 40);
  const half = game.addBuilding('farm', PLAYER, 27, 40);
  half.constructing = true;
  half.progress = 0.55;
  half.hp = half.maxHp * 0.6;
  game.addBuilding('farm', ENEMY, 30, 40);
  game.addBuilding('farm', ENEMY, 22, 43);
  const blues = [];
  const reds = [];
  for (let i = 0; i < 4; i++) {
    blues.push(game.addUnit('footman', PLAYER, 21 + i, 36));
    reds.push(game.addUnit('footman', ENEMY, 28 + i, 36));
  }
  blues.push(game.addUnit('peasant', PLAYER, 25, 39), game.addUnit('archer', PLAYER, 20, 37), game.addUnit('knight', PLAYER, 19, 36));
  reds.push(game.addUnit('knight', ENEMY, 32, 37), game.addUnit('archer', ENEMY, 33, 36));
  blues[4].carry = { type: 'gold', amount: 10 };
  setTimeout(() => {
    game.commandAttack(blues.slice(0, 3), reds[0]);
    game.commandAttack(reds.slice(0, 3), blues[0]);
    game.commandMove([blues[4]], 33, 39);
  }, 300);
}

if (focus.startsWith('bricktown') || focus === 'brickbuild') {
  for (const b of [...game.buildings]) if (b.x + b.size > 14 && b.x < 68 && b.y + b.size > 22 && b.y < 62) game.removeBuilding(b);
  for (const u of [...game.units]) if (u.tx >= 14 && u.tx < 68 && u.ty >= 22 && u.ty < 62) game.kill(u);
  game.cleanup();
  game.effects.length = 0;
  for (let y = 36; y < 60; y++) for (let x = 15; x < 50; x++) map.set(x, y, T.GRASS);
  const town = [['townhall', 20], ['barracks', 25], ['lumbermill', 29], ['blacksmith', 33], ['tower', 37], ['farm', 40]];
  for (const [type, x] of town) {
    game.addBuilding(type, PLAYER, x, 40);
    game.addBuilding(type, ENEMY, x, 46);
  }
  game.addBuilding('goldmine', -1, 43, 41).gold = 9000;
  game.addUnit('footman', PLAYER, 24, 44);
  game.addUnit('footman', ENEMY, 24, 50);
  [['townhall', 20, 0.35], ['barracks', 25, 0.55], ['lumbermill', 29, 0.7], ['blacksmith', 33, 0.45], ['tower', 37, 0.6]].forEach(([type, x, k], i) => {
    const b = game.addBuilding(type, i % 2 ? ENEMY : PLAYER, x, 53);
    b.constructing = true;
    b.progress = k;
    b.hp = b.maxHp * k;
  });
  game.addEffect({ type: 'rubble', x: 42 * TILE, y: 54 * TILE, size: 3, owner: ENEMY, life: 999 });
}

if (/^(orc|cannons)/.test(focus)) {
  for (const b of [...game.buildings]) if (b.x + b.size > 14 && b.x < 68 && b.y + b.size > 22 && b.y < 62) game.removeBuilding(b);
  for (const u of [...game.units]) if (u.tx >= 14 && u.tx < 68 && u.ty >= 22 && u.ty < 62) game.kill(u);
  game.cleanup();
  game.effects.length = 0;
  const town = [['townhall', 20], ['barracks', 25], ['lumbermill', 29], ['blacksmith', 33], ['tower', 37], ['farm', 40]];
  if (focus === 'cannons') {
    game.addBuilding('cannon', PLAYER, 26, 42);
    game.addBuilding('cannon', ENEMY, 29, 42).hp = 300;
    const half = game.addBuilding('cannon', ENEMY, 32, 42);
    half.constructing = true;
    half.progress = 0.6;
    for (let i = 0; i < 4; i++) game.addUnit('footman', ENEMY, 21 + i, 38 + i * 3).invincible = true;
  } else {
    const k = Number(params.get('progress') || 0);
    town.forEach(([type, x], i) => {
      game.addBuilding(type, ENEMY, x, 40);
      const half = game.addBuilding(type, ENEMY, x, 46);
      half.constructing = true;
      half.progress = k || 0.3 + i * 0.1;
      half.hp = half.maxHp * half.progress;
      const hurt = game.addBuilding(type, ENEMY, x, 52);
      hurt.hp = hurt.maxHp * (i % 2 ? 0.4 : 0.2);
    });
    game.addUnit('footman', ENEMY, 24, 44);
    game.addUnit('peasant', ENEMY, 28, 44);
  }
}

if (focus === 'warband' || focus === 'siege') {
  for (const b of [...game.buildings]) if (b.x + b.size > 14 && b.x < 68 && b.y + b.size > 22 && b.y < 62) game.removeBuilding(b);
  for (const u of [...game.units]) if (u.tx >= 14 && u.tx < 68 && u.ty >= 22 && u.ty < 62) game.kill(u);
  game.cleanup();
  game.effects.length = 0;
  walkers.length = 0;
  const tough = (type, owner, x, y) => Object.assign(game.addUnit(type, owner, x, y), { hp: 1e5, maxHp: 1e5 });
  if (focus === 'warband') {
    for (const [x, y] of [[21, 38], [22, 38], [21, 39], [21, 40]]) map.set(x, y, T.TREE);
    game.addBuilding('lumbermill', ENEMY, 15, 41);
    game.commandHarvestWood([game.addUnit('peasant', ENEMY, 22, 39), game.addUnit('peasant', ENEMY, 22, 40)], 21, 39);
    walkers.push(tough('peasant', ENEMY, 23, 42), tough('peasant', ENEMY, 25, 43), tough('knight', ENEMY, 22, 45));
    walkers[0].carry = { type: 'gold', amount: 10 };
    walkers[1].carry = { type: 'wood', amount: 10 };
    const foes = [tough('footman', PLAYER, 29, 38), tough('knight', PLAYER, 32, 40), tough('archer', PLAYER, 28, 41)];
    const orcs = [tough('footman', ENEMY, 28, 38), tough('knight', ENEMY, 31, 40), tough('archer', ENEMY, 25, 41), tough('archer', ENEMY, 25, 39)];
    game.commandAttack(foes.slice(0, 2), orcs[0]);
    game.commandAttack([foes[1]], orcs[1]);
    game.commandAttack([orcs[0], orcs[3]], foes[0]);
    game.commandAttack([orcs[1]], foes[1]);
    game.commandAttack([orcs[2]], foes[2]);
  } else {
    game.addBuilding('cannon', ENEMY, 24, 38);
    game.addBuilding('cannon', ENEMY, 31, 38);
    ['footman', 'knight', 'archer', 'peasant'].forEach((type, i) => walkers.push(tough(type, PLAYER, 23 + i * 3, 42 + i)));
  }
}

const sea = SEA_PRESETS[focus] ? seaScene(focus, params) : MAGIC_PRESETS[focus] ? magicScene(focus) : POWDER_PRESETS[focus] ? powderScene(focus, params) : SEASON_PRESETS[focus] ? seasonScene(params) : ELF_PRESETS[focus] ? elfScene(focus, params) : null;
if (sea) {
  game = sea.game;
  walkers.length = 0;
}
// &season=winter or &season=wastes dresses any scene.
if (Object.hasOwn(SEASONS, params.get('season'))) game.map.season = params.get('season');

const stage = document.getElementById('stage');
const canvas = document.getElementById('game');
const renderer = new Renderer3D(canvas, game, stage, { style, room, assetBase: '../' });
const preset = { ...(PRESETS[focus] || PRESETS.overview) };
// &x=, &z= and &d= move the camera of any preset.
for (const k of ['x', 'z', 'd']) if (params.get(k)) preset[k] = Number(params.get(k));

function resize() {
  renderer.resize(stage.clientWidth, stage.clientHeight);
}
resize();
window.addEventListener('resize', resize);
renderer.rig.distance = renderer.rig.goalDistance = preset.d;
renderer.rig.centerOn(preset.x, preset.z);
// &arrive=5: the opening shot across the room, five seconds long.
if (params.get('arrive')) renderer.arrive(Number(params.get('arrive')));

// Fog demo: only the lineup is visible; the east is explored but dark.
if (params.get('fog') === '1') {
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (x > 55) game.fog.explored[y * map.w + x] = 1;
}

const selection = sea ? sea.selection : new Set([lineup[0].id, lineup[6].id, lineup[9].id, blue[0].id]);
const markers = sea ? [] : [
  { x: 35 * TILE, y: 34 * TILE, color: '#5aff6a', t: 0, life: 1e9 },
  { x: 37 * TILE, y: 34 * TILE, color: '#ff5040', t: 0, life: 1e9 },
];
const barracks = game.buildings.find((b) => b.type === 'barracks' && b.owner === PLAYER && !b.constructing);
if (barracks) game.setRally(barracks, 30, 37, null);
const pace = () => {
  for (const w of walkers) if (!w.order && !w.moving) game.commandMove([w], w.tx < 26 ? 34 : 21, w.ty);
};
for (let i = 0; i < Number(params.get('skip') || 0) / STEP; i++) {
  pace();
  sea?.tick(STEP);
  game.update(STEP);
}
let elapsed = 0;
let fightStarted = false;
let last = performance.now();
const frameState = { frames: 0 };

function frame(now) {
  // The first frame's time can lie before the script's own clock reading.
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  elapsed += dt;
  game.update(STEP);
  sea?.tick(dt);
  game.events.length = 0;
  if (!sea && !fightStarted && elapsed > 0.2) {
    fightStarted = true;
    game.commandAttack(blue, red[0]);
    game.commandAttack(red, blue[0]);
  }
  pace();
  // Keep the demo explosions coming.
  if (!sea && Math.floor(elapsed / 2) !== Math.floor((elapsed - dt) / 2)) {
    game.addEffect({ type: 'explosion', x: 46 * TILE, y: 37.5 * TILE, size: 2, life: 1.2 });
    game.addEffect({ type: 'dust', x: 41 * TILE, y: 36 * TILE, size: 2, life: 0.8 });
    game.addEffect({ type: 'hit', x: 44.5 * TILE, y: 31 * TILE, life: 0.3 });
  }
  renderer.syncTerrain(null);
  renderer.render({
    time: game.time,
    dt,
    selection,
    hover: sea ? null : lineup[3],
    markers,
    alerts: [],
    dragRect: null,
    placement: params.get('place')
      ? { type: params.get('place'), x: Math.round(preset.x), y: Math.round(preset.z), tileOk: (tx, ty) => (tx + ty) % 5 > 0 }
      : focus === 'effects' || focus === 'overview' ? { type: 'barracks', x: 34, y: 33, tileOk: (tx) => tx < 36 } : null,
  });
  frameState.frames++;
  window.__showcase = {
    ready: frameState.frames > 30,
    frames: frameState.frames,
    calls: renderer.renderer.info.render.calls,
    triangles: renderer.renderer.info.render.triangles,
    geometries: renderer.renderer.info.memory.geometries,
  };
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
