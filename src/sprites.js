// Procedural art. Every unit, building and terrain tile is drawn with canvas
// primitives, so the game needs no image assets. Buildings are cached per
// type/tier/team/faction; units are cheap enough to draw live (they animate).

import { TILE, BUILDINGS, UNITS } from './config.js';
import { clamp } from './util.js';
import {
  ORC_SKIN,
  ORC_SHADE,
  IVORY,
  team,
  hash,
  ellipse,
  poly,
  rect,
  makeCanvas,
  stoneWall,
  plankWall,
  gableRoof,
  hipRoof,
  door,
  windowAt,
  flag,
  shadowBox,
  logWall,
  tusk,
  stake,
  hideRoof,
  clanBanner,
  beastSkull,
  brazier,
  log,
  legs,
  body,
  head,
  attackCurve,
  orcBody,
  orcHead,
  orcArm,
  axe,
  horn,
  shade,
} from './sprite-kit.js';
import { SHIP_SIZE, drawShip, drawShipBody } from './sprites-sea.js';
import { HERO_SCALE, LIFT, drawHeroBody, drawTurning } from './sprites-special.js';
import { TOPS, WORKS, ORC_WORKS, drawPier, oilPatch } from './sprites-works.js';
import { drawFlotsam, drawHeroRing, drawWreck } from './sprites-effects.js';
import { POWDER_UNITS } from './sprites-deep.js';
import { ELF_UNITS, drawFallenElf } from './sprites-elf.js';
import { ELF_BLASTS, faded } from './sprites-elf-magic.js';
import { ELF_BUILDINGS, drawThistleGun, drawThistleShot, thistleMount } from './sprites-elf-town.js';
import { ELF_WORKS } from './sprites-elf-works.js';
import { KEEPS, MAGIC_UNITS, SANCTUMS, FALLEN_CASTERS, drawBoneHeap, drawDuck } from './sprites-magic.js';

// ---------------------------------------------------------------------------
// Buildings

const buildingCache = new Map();

// What a building of tier 2 is drawn as.
const GROWN = { townhall: 'keep', tower: 'guntower' };

/** Pixels a building's picture reaches above its footprint. A town hall of tier 2 is a keep. */
export const topOf = (type, tier = 1) => TOPS[tier === 2 ? GROWN[type] : type] ?? 24;

function cachedSprite(key, size, draw, top = 24) {
  let c = buildingCache.get(key);
  if (c) return c;
  c = makeCanvas(size * TILE, size * TILE + top);
  const ctx = c.getContext('2d');
  ctx.translate(0, top);
  draw(ctx, size * TILE);
  buildingCache.set(key, c);
  return c;
}

export function getBuildingSprite(type, owner, faction = 'human', tier = 1) {
  const grown = type === 'tower' ? GUN_TOWERS : KEEPS;
  const draw = tier === 2 ? grown[faction] || grown.human : BUILDINGS_OF[faction]?.[type] || BUILDING_DRAW[type];
  return cachedSprite(`${type}:${tier}:${owner}:${faction}`, BUILDINGS[type].size, (ctx, S) => draw(ctx, S, team(owner)), topOf(type, tier));
}

const BUILDING_DRAW = {
  // Fills its tile, so that a line of them joins up whichever way it runs.
  wall(ctx, S, tc) {
    rect(ctx, 0, -8, S, S, '#aaa498');
    rect(ctx, 5, -3, S - 10, S - 10, '#989185');
    for (const [x, y] of [[9, 1], [18, 4], [12, 11], [21, 13]]) rect(ctx, x, y, 5, 1, 'rgba(0,0,0,0.14)');
    stoneWall(ctx, 0, S - 9, S, 9, '#857f73');
    for (const x of [0, S - 7]) {
      for (const y of [-14, S - 15]) {
        rect(ctx, x, y, 7, 7, '#bdb7aa');
        stoneWall(ctx, x, y + 6, 7, 5, '#8f897d');
      }
    }
    poly(ctx, [S / 2 - 4, S - 9, S / 2 + 4, S - 9, S / 2 + 4, S - 4, S / 2, S - 1, S / 2 - 4, S - 4], tc.main, 'rgba(0,0,0,0.45)');
  },

  townhall(ctx, S, tc) {
    shadowBox(ctx, S);
    stoneWall(ctx, 8, 56, S - 16, S - 62);
    rect(ctx, 8, S - 10, S - 16, 4, 'rgba(0,0,0,0.25)');
    hipRoof(ctx, 8, 14, S - 16, 44, 40, tc.main, tc.dark);
    // Central keep with spire.
    stoneWall(ctx, S / 2 - 16, 4, 32, 54, '#9a9488');
    poly(ctx, [S / 2 - 20, 6, S / 2, -22, S / 2 + 20, 6], tc.main);
    poly(ctx, [S / 2, -22, S / 2 + 20, 6, S / 2, 6], tc.dark);
    flag(ctx, S / 2 - 1, -40, tc);
    windowAt(ctx, S / 2 - 3, 18);
    door(ctx, S / 2 - 9, S - 34, 18, 26);
    windowAt(ctx, 22, 70);
    windowAt(ctx, S - 28, 70);
    windowAt(ctx, 36, 72);
    windowAt(ctx, S - 42, 72);
    // Steps and torches.
    rect(ctx, S / 2 - 14, S - 9, 28, 4, '#a8a397');
    rect(ctx, S / 2 - 16, S - 34, 3, 8, '#5a4630');
    ellipse(ctx, S / 2 - 14.5, S - 36, 2.5, 3, '#ffb347');
    rect(ctx, S / 2 + 13, S - 34, 3, 8, '#5a4630');
    ellipse(ctx, S / 2 + 14.5, S - 36, 2.5, 3, '#ffb347');
  },

  farm(ctx, S, tc) {
    shadowBox(ctx, S);
    // Crop field.
    rect(ctx, 2, 30, 30, 30, '#7b5a34');
    for (let r = 0; r < 5; r++) {
      rect(ctx, 4, 33 + r * 6, 26, 3, r % 2 ? '#8fb04a' : '#a7c25a');
      for (let k = 0; k < 6; k++) rect(ctx, 5 + k * 4.4, 32 + r * 6, 2, 2, '#c8d870');
    }
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(2, 30, 30, 30);
    ctx.lineWidth = 1;
    // Cottage.
    plankWall(ctx, 32, 30, 28, 28, '#c9ad7a');
    gableRoof(ctx, 30, 6, 32, 26, '#c9a24a', '#a8842f');
    rect(ctx, 30, 30, 32, 3, tc.main);
    door(ctx, 41, 42, 9, 16);
    windowAt(ctx, 52, 38);
    rect(ctx, 52, 8, 5, 12, '#7d7468');
  },

  barracks(ctx, S, tc) {
    shadowBox(ctx, S);
    stoneWall(ctx, 6, 40, S - 12, S - 46);
    hipRoof(ctx, 6, 8, S - 12, 34, 50, tc.main, tc.dark);
    door(ctx, S / 2 - 9, S - 32, 18, 26);
    windowAt(ctx, 16, 54);
    windowAt(ctx, S - 22, 54);
    // Shield with crossed swords.
    ellipse(ctx, S / 2, 52, 9, 10, '#d9d3c4');
    ellipse(ctx, S / 2, 52, 7, 8, tc.main);
    ctx.strokeStyle = '#e6e6e6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(S / 2 - 6, 45);
    ctx.lineTo(S / 2 + 6, 59);
    ctx.moveTo(S / 2 + 6, 45);
    ctx.lineTo(S / 2 - 6, 59);
    ctx.stroke();
    ctx.lineWidth = 1;
    flag(ctx, 12, -8, tc);
    flag(ctx, S - 18, -8, tc);
    // Weapon rack.
    rect(ctx, S - 20, S - 22, 12, 2, '#5a3d22');
    for (let k = 0; k < 3; k++) rect(ctx, S - 19 + k * 4, S - 30, 1, 10, '#cfcfcf');
  },

  lumbermill(ctx, S, tc) {
    shadowBox(ctx, S);
    plankWall(ctx, 8, 38, S - 30, S - 44, '#8a5f37');
    gableRoof(ctx, 6, 8, S - 26, 32, '#6b4a2a', '#563a20');
    rect(ctx, 4, 38, S - 22, 3, tc.main);
    door(ctx, 24, S - 30, 16, 24);
    windowAt(ctx, 50, 50);
    // Saw wheel.
    ellipse(ctx, S - 16, 48, 14, 14, '#9aa0a6');
    ellipse(ctx, S - 16, 48, 11, 11, '#c5cbd1');
    ctx.strokeStyle = '#6a7076';
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(S - 16 + Math.cos(a) * 11, 48 + Math.sin(a) * 11);
      ctx.lineTo(S - 16 + Math.cos(a + 0.2) * 14, 48 + Math.sin(a + 0.2) * 14);
      ctx.stroke();
    }
    ellipse(ctx, S - 16, 48, 3, 3, tc.main);
    // Log pile.
    for (let k = 0; k < 3; k++) {
      ellipse(ctx, S - 30 + k * 9, S - 10, 4.5, 4.5, '#7a5230');
      ellipse(ctx, S - 30 + k * 9, S - 10, 2.5, 2.5, '#c49a62');
    }
    ellipse(ctx, S - 25, S - 17, 4.5, 4.5, '#7a5230');
    ellipse(ctx, S - 25, S - 17, 2.5, 2.5, '#c49a62');
  },

  blacksmith(ctx, S, tc) {
    shadowBox(ctx, S);
    stoneWall(ctx, 8, 36, S - 16, S - 42, '#7c766c');
    hipRoof(ctx, 8, 6, S - 16, 32, 30, '#5b6068', '#474b52');
    rect(ctx, 4, 36, S - 8, 3, tc.main);
    // Chimney.
    stoneWall(ctx, S - 30, -12, 12, 30, '#6d675e');
    // Forge glow.
    rect(ctx, 16, S - 34, 22, 26, '#2a1a10');
    rect(ctx, 19, S - 26, 16, 14, '#ff7a1a');
    rect(ctx, 22, S - 22, 10, 8, '#ffd04a');
    door(ctx, S - 36, S - 32, 16, 26);
    // Anvil.
    rect(ctx, S / 2 - 6, S - 14, 14, 4, '#3d3f44');
    rect(ctx, S / 2 - 2, S - 10, 6, 5, '#2d2f33');
    poly(ctx, [S / 2 - 10, S - 14, S / 2 - 6, S - 14, S / 2 - 6, S - 11], '#3d3f44');
  },

  tower(ctx, S, tc) {
    shadowBox(ctx, S);
    stoneWall(ctx, 14, 6, S - 28, S - 12, '#968f83');
    ellipse(ctx, S / 2, S - 6, (S - 28) / 2, 4, '#7d776c');
    // Battlements.
    rect(ctx, 10, 0, S - 20, 10, '#a39c90');
    for (let k = 0; k < 5; k++) rect(ctx, 10 + k * ((S - 24) / 4), -6, 4, 6, '#a39c90');
    poly(ctx, [12, -6, S / 2, -30, S - 12, -6], tc.main);
    poly(ctx, [S / 2, -30, S - 12, -6, S / 2, -6], tc.dark);
    rect(ctx, S / 2 - 2, 20, 4, 9, '#20160d');
    rect(ctx, S / 2 - 2, 38, 4, 9, '#20160d');
    door(ctx, S / 2 - 5, S - 20, 10, 14);
  },

  goldmine(ctx, S) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(S / 2 + 4, S - 8, S / 2, S / 5, 0, 0, Math.PI * 2);
    ctx.fill();
    poly(ctx, [2, S - 6, 10, 30, 30, 6, 56, 0, 80, 14, S - 2, 40, S - 4, S - 6], '#7a6a55');
    poly(ctx, [30, 6, 56, 0, 80, 14, 60, 26, 36, 22], '#968470');
    poly(ctx, [80, 14, S - 2, 40, S - 4, S - 6, 74, S - 10, 66, 34], '#5f523f');
    poly(ctx, [2, S - 6, 10, 30, 22, 40, 26, S - 8], '#6d5e4a');
    // Entrance.
    poly(ctx, [S / 2 - 16, S - 6, S / 2 - 14, S - 34, S / 2 + 14, S - 34, S / 2 + 16, S - 6], '#16110b');
    rect(ctx, S / 2 - 18, S - 38, 36, 5, '#6b4a2a');
    rect(ctx, S / 2 - 18, S - 38, 5, 34, '#6b4a2a');
    rect(ctx, S / 2 + 13, S - 38, 5, 34, '#6b4a2a');
    // Gold veins.
    for (const [gx, gy, r] of [
      [22, 50, 4],
      [70, 42, 5],
      [44, 18, 3],
      [78, 62, 3],
      [16, 72, 3],
    ]) {
      ellipse(ctx, gx, gy, r, r * 0.8, '#d4a017');
      ellipse(ctx, gx - 1, gy - 1, r * 0.5, r * 0.4, '#fff0a0');
    }
    // Cart.
    rect(ctx, S - 30, S - 18, 16, 8, '#6b4a2a');
    ellipse(ctx, S - 22, S - 20, 7, 3, '#e8c33a');
    ellipse(ctx, S - 27, S - 9, 3, 3, '#333');
    ellipse(ctx, S - 17, S - 9, 3, 3, '#333');
  },

  cannon(ctx, S, tc) {
    gunEmplacement(ctx, S, tc);
    drawGun(ctx, tc, CANNON_REST, 0);
  },

  oilpatch: oilPatch,
  sanctum: SANCTUMS.human,
  ...WORKS,
};

// ---------------------------------------------------------------------------
// Orc buildings

function pig(ctx, x, y, dir) {
  ellipse(ctx, x, y + 3.5, 5.5, 2, 'rgba(0,0,0,0.25)');
  rect(ctx, x - 3.5, y + 1, 1.5, 3.5, '#b9746c');
  rect(ctx, x + 2, y + 1, 1.5, 3.5, '#b9746c');
  ellipse(ctx, x, y, 5.5, 3.6, '#e2a096');
  ellipse(ctx, x - 1, y - 1.2, 3.5, 1.6, '#f3bdb4');
  ellipse(ctx, x + dir * 5, y - 0.5, 2.6, 2.4, '#e2a096');
  ellipse(ctx, x + dir * 7, y, 1.1, 1.4, '#b9746c');
  rect(ctx, x + dir * 5 - 0.5, y - 1.8, 1, 1, '#2a1a10');
}

const ORC_BUILDING_DRAW = {
  wall(ctx, S, tc) {
    rect(ctx, 0, -4, S, S + 4, '#3b2a1a');
    for (const [k, y] of [-13, -5, 4].entries()) logWall(ctx, 0, y, S, y === 4 ? S - 4 : 20, k === 1 ? '#74522f' : '#7d5a38', 8);
    rect(ctx, 0, S - 13, S, 4, tc.main);
    rect(ctx, 0, S - 10, S, 1, tc.dark);
    for (let x = 4; x < S; x += 8) rect(ctx, x - 0.5, S - 12, 1.5, 2, '#d8c9a4');
  },

  townhall(ctx, S, tc) {
    const c = S / 2;
    shadowBox(ctx, S);
    logWall(ctx, 8, 54, S - 16, S - 62, '#7d5a38', 8);
    rect(ctx, 8, S - 12, S - 16, 4, 'rgba(0,0,0,0.3)');
    // Poles crossing over the smoke hole.
    ctx.lineCap = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#5a4028';
    for (const [x0, x1] of [[c - 14, c + 12], [c + 14, c - 12], [c - 2, c + 1]]) {
      ctx.beginPath();
      ctx.moveTo(x0, 10);
      ctx.lineTo(x1, -21);
      ctx.stroke();
    }
    ctx.lineWidth = 1;
    ctx.lineCap = 'butt';
    hideRoof(ctx, 6, -6, S - 12, 70, 26, tc, 62);
    rect(ctx, c - 15, -8, 30, 4, '#5a4028');
    // Horns on the shoulders of the roof.
    tusk(ctx, 24, 38, 34, -12, 8);
    tusk(ctx, S - 24, 38, 34, 12, 8);
    tusk(ctx, 9, 66, 24, -7, 6);
    tusk(ctx, S - 9, 66, 24, 7, 6);
    clanBanner(ctx, 20, 78, 16, 28, tc);
    clanBanner(ctx, S - 36, 78, 16, 28, tc);
    // Gate between two great tusks.
    poly(ctx, [c - 14, S - 8, c - 13, 84, c, 74, c + 13, 84, c + 14, S - 8], '#1d120a');
    poly(ctx, [c - 9, S - 8, c - 7, S - 24, c + 7, S - 24, c + 9, S - 8], 'rgba(255,140,40,0.28)');
    tusk(ctx, c - 17, S - 7, 50, 13, 10);
    tusk(ctx, c + 17, S - 7, 50, -13, 10);
    beastSkull(ctx, c, 68, 1.35);
    brazier(ctx, c - 30, S - 6);
    brazier(ctx, c + 30, S - 6);
  },

  farm(ctx, S, tc) {
    shadowBox(ctx, S);
    ellipse(ctx, S / 2, 42, 30, 19, '#6f5233');
    ellipse(ctx, 22, 48, 13, 6, '#5d4227');
    ellipse(ctx, 20, 47, 7, 2.5, '#7c6143');
    // Hut.
    logWall(ctx, 33, 24, 26, 22, '#7d5a38', 6.5);
    poly(ctx, [41, 46, 42, 34, 46, 31, 50, 34, 51, 46], '#1d120a');
    hideRoof(ctx, 32, 2, 28, 25, 6, tc, 20);
    tusk(ctx, 36, 14, 14, -5, 4);
    tusk(ctx, 56, 14, 14, 5, 4);
    // Fence, back then front, with the hogs between.
    const post = (x, y, h) => {
      poly(ctx, [x - 2, y, x - 2, y - h + 3, x, y - h, x + 2, y - h + 3, x + 2, y], '#8a6540');
      rect(ctx, x + 0.5, y - h + 3, 1.5, h - 3, 'rgba(0,0,0,0.3)');
    };
    rect(ctx, 3, 25, 29, 2.5, '#a07a4c');
    for (const x of [4, 13, 22, 31]) post(x, 32, 12);
    pig(ctx, 13, 38, 1);
    pig(ctx, 26, 45, -1);
    rect(ctx, 5, 47, 11, 4, '#4f3820');
    rect(ctx, 6, 46.5, 9, 2, '#c9b06a');
    rect(ctx, 2, 53, S - 6, 2.5, '#a07a4c');
    for (let k = 0; k < 7; k++) post(4 + k * 9.2, 60, 13 + (k % 3));
    clanBanner(ctx, 27, 51, 9, 10, tc);
  },

  barracks(ctx, S, tc) {
    const c = S / 2;
    shadowBox(ctx, S);
    logWall(ctx, 5, 42, S - 10, S - 50, '#75522f');
    rect(ctx, 5, S - 12, S - 10, 4, 'rgba(0,0,0,0.3)');
    // War tent with a striped front.
    for (const x of [20, c, S - 20]) stake(ctx, x, 14, x + (x - c) * 0.12, -16, 5, '#5a4028');
    hideRoof(ctx, 4, 2, S - 8, 46, 54, tc, 34);
    for (const side of [-1, 1]) {
      poly(ctx, [c + side * 22, 2, c + side * 27, 2, c + side * 42, 48, c + side * 32, 48], side < 0 ? tc.main : tc.dark);
    }
    rect(ctx, c - 29, 0, 58, 4, '#5a4028');
    // Doorway with parted flaps.
    poly(ctx, [c - 13, S - 8, c - 11, 52, c + 11, 52, c + 13, S - 8], '#1d120a');
    poly(ctx, [c - 14, S - 8, c - 11, 50, c - 1, 50, c - 9, S - 8], tc.main);
    poly(ctx, [c + 14, S - 8, c + 11, 50, c + 1, 50, c + 9, S - 8], tc.dark);
    beastSkull(ctx, c, 46, 1.1);
    // Shields on the wall.
    for (const x of [19, S - 19]) {
      ellipse(ctx, x, 64, 8, 8, '#4a3520');
      ellipse(ctx, x, 64, 6.5, 6.5, tc.main);
      ellipse(ctx, x, 64, 2, 2, IVORY);
    }
    // Stakes pointing outwards.
    for (const x of [5, 13, 21]) stake(ctx, x + 4, S - 5, x - 3, S - 23, 5);
    for (const x of [S - 5, S - 13, S - 21]) stake(ctx, x - 4, S - 5, x + 3, S - 23, 5);
  },

  lumbermill(ctx, S, tc) {
    shadowBox(ctx, S);
    logWall(ctx, 8, 34, S - 34, S - 46, '#6a4a2c');
    rect(ctx, 14, 48, S - 46, S - 62, '#22160c');
    hideRoof(ctx, 5, 4, S - 28, 36, 36, tc, 36);
    rect(ctx, 20, 2, S - 58, 4, '#5a4028');
    for (const x of [9, S - 28]) rect(ctx, x, 40, 5, S - 50, '#8a6540');
    tusk(ctx, 10, 34, 20, -6, 5);
    tusk(ctx, S - 28, 34, 20, 6, 5);
    // The pit: a trunk on trestles with a two-man saw through it.
    ellipse(ctx, 40, S - 13, 32, 9, '#3a2816');
    ellipse(ctx, 40, S - 11, 26, 6, '#1a1008');
    stake(ctx, 14, S - 8, 20, S - 32, 4);
    stake(ctx, 24, S - 8, 18, S - 32, 4);
    stake(ctx, 56, S - 8, 62, S - 32, 4);
    stake(ctx, 66, S - 8, 60, S - 32, 4);
    rect(ctx, 10, S - 36, 62, 11, '#7a5230');
    rect(ctx, 10, S - 36, 62, 3, '#98693e');
    rect(ctx, 10, S - 27, 62, 2, '#543719');
    log(ctx, 72, S - 30.5, 5.5);
    poly(ctx, [36, 44, 44, 44, 44, S - 12, 36, S - 12], '#b9c0c6');
    for (let k = 0; k < 7; k++) poly(ctx, [44, 46 + k * 5.5, 48, 48.5 + k * 5.5, 44, 51 + k * 5.5], '#e4e8eb');
    rect(ctx, 31, 42, 18, 3, '#4a3520');
    rect(ctx, 41, S - 36, 3, 11, 'rgba(0,0,0,0.35)');
    // Stacked trunks and a chopping block.
    for (const [x, y] of [[S - 19, S - 11], [S - 8, S - 11], [S - 13.5, S - 20]]) log(ctx, x, y, 5.5);
    clanBanner(ctx, S - 20, 40, 14, 22, tc);
    rect(ctx, S - 22, 34, 2.5, S - 62, '#5a4028');
  },

  blacksmith(ctx, S, tc) {
    shadowBox(ctx, S);
    // Chimney of stacked boulders.
    stoneWall(ctx, S - 32, -10, 16, 48, '#5b554d');
    rect(ctx, S - 34, -12, 20, 4, '#3f3a34');
    rect(ctx, S - 29, -12, 10, 2, '#ff8a2a');
    tusk(ctx, S - 35, 8, 18, -6, 5);
    tusk(ctx, S - 13, 8, 18, 6, 5);
    // Clay furnace.
    ctx.fillStyle = '#6a5a4b';
    ctx.beginPath();
    ctx.moveTo(34, S - 8);
    ctx.quadraticCurveTo(34, 26, S - 24, 24);
    ctx.quadraticCurveTo(S - 2, 28, S - 4, S - 8);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    poly(ctx, [S - 24, 20, S, 20, S, S, S - 20, S], 'rgba(0,0,0,0.22)');
    for (let k = 0; k < 9; k++) ellipse(ctx, 40 + hash(k * 5) * 50, 34 + hash(k * 11) * 48, 5, 3.5, k % 2 ? 'rgba(255,240,220,0.09)' : 'rgba(0,0,0,0.13)');
    ctx.restore();
    ctx.strokeStyle = '#ff9a3a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(S - 14, 40);
    ctx.lineTo(S - 18, 48);
    ctx.lineTo(S - 12, 54);
    ctx.moveTo(48, 46);
    ctx.lineTo(52, 40);
    ctx.stroke();
    ctx.lineWidth = 1;
    // Fire mouth with teeth.
    ellipse(ctx, 65, S - 30, 17, 17, '#2a1a10');
    rect(ctx, 48, S - 30, 34, 22, '#2a1a10');
    ellipse(ctx, 65, S - 24, 13, 14, '#e8551a');
    rect(ctx, 52, S - 24, 26, 14, '#e8551a');
    ellipse(ctx, 65, S - 17, 9, 9, '#ffc23a');
    ellipse(ctx, 65, S - 14, 5, 5, '#fff0b0');
    for (let k = 0; k < 4; k++) poly(ctx, [52 + k * 7, S - 44 + Math.abs(k - 1.5) * 3, 58 + k * 7, S - 44 + Math.abs(k - 1.5) * 3, 55 + k * 7, S - 35 + Math.abs(k - 1.5) * 2], IVORY);
    rect(ctx, 46, S - 10, 38, 4, '#4a4138');
    // Lean-to over the anvil.
    rect(ctx, 5, 44, 4, S - 52, '#6b4a2a');
    rect(ctx, 34, 40, 4, S - 48, '#6b4a2a');
    rect(ctx, 9, 48, 26, S - 58, '#3a2818');
    hideRoof(ctx, 4, 14, 40, 34, 24, tc, 34);
    rect(ctx, 11, 12, 26, 4, '#5a4028');
    ellipse(ctx, 21, S - 8, 10, 4, '#5a4630');
    rect(ctx, 16, S - 18, 10, 10, '#7a5230');
    poly(ctx, [10, S - 24, 32, S - 24, 28, S - 19, 26, S - 17, 15, S - 17, 14, S - 20], '#3a3d43');
    rect(ctx, 11, S - 24, 20, 1.5, '#8d939b');
    rect(ctx, 17, S - 26, 11, 2, '#ff8a2a');
  },

  tower(ctx, S, tc) {
    const c = S / 2;
    shadowBox(ctx, S);
    // Splayed legs with cross braces.
    ctx.lineCap = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#4f3820';
    ctx.beginPath();
    ctx.moveTo(18, 22);
    ctx.lineTo(S - 14, 50);
    ctx.moveTo(S - 18, 22);
    ctx.lineTo(14, 50);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.lineCap = 'butt';
    for (const side of [-1, 1]) {
      const x = c + side * 14;
      poly(ctx, [x - 4, 12, x + 4, 12, x + side * 7 + 4, S - 5, x + side * 7 - 4, S - 5], '#8a6540');
      poly(ctx, [x + 1, 12, x + 4, 12, x + side * 7 + 4, S - 5, x + side * 7 + 1, S - 5], '#5f4225');
    }
    poly(ctx, [c - 6, 14, c + 6, 14, c + 7, S - 7, c - 7, S - 7], '#6a4a2c');
    poly(ctx, [c - 5, S - 7, c - 4, S - 21, c + 4, S - 21, c + 5, S - 7], '#1d120a');
    clanBanner(ctx, c - 6, 19, 12, 20, tc);
    // Bristling stakes.
    for (const [y, r] of [[30, 13], [43, 15]]) {
      stake(ctx, c - 15, y, c - 15 - r, y - 6, 5, '#d9c8a0');
      stake(ctx, c + 15, y, c + 15 + r, y - 6, 5, '#d9c8a0');
    }
    // Fighting platform.
    rect(ctx, 9, 12, S - 18, 5, '#4f3820');
    stake(ctx, 12, 12, 0, 3, 6, '#d9c8a0');
    stake(ctx, S - 12, 12, S, 3, 6, '#d9c8a0');
    rect(ctx, 14, -6, S - 28, 12, '#1d120a');
    logWall(ctx, 10, 0, S - 20, 14, '#8a6540', 5.5);
    for (const x of [13, S - 16]) rect(ctx, x, -8, 3, 12, '#5a4028');
    hideRoof(ctx, 12, -20, S - 24, 14, 6, tc, 30);
    stake(ctx, c, -18, c, -24, 3, IVORY);
  },

  sanctum: SANCTUMS.orc,
  ...ORC_WORKS,
};

// What nobody has a version of its own of is the same for all.
const BUILDINGS_OF = { orc: ORC_BUILDING_DRAW, elf: { ...ELF_BUILDINGS, ...ELF_WORKS } };

export const CANNON_REST = -0.45;

// The mount a cannon turns on: a ring of stone with a wooden platform.
function gunEmplacement(ctx, S, tc) {
  const c = S / 2;
  shadowBox(ctx, S);
  ellipse(ctx, c, 41, 30, 21, '#6d675e');
  rect(ctx, 2, 32, 60, 9, '#6d675e');
  // Painted band on the outer wall.
  ctx.strokeStyle = tc.dark;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(c, 38, 28.5, 19.5, 0, 0.12, Math.PI - 0.12);
  ctx.stroke();
  ctx.strokeStyle = tc.main;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(c, 37.5, 28.5, 19.5, 0, 0.12, Math.PI - 0.12);
  ctx.stroke();
  ctx.lineWidth = 1;
  ellipse(ctx, c, 31, 30, 21, '#a39c90');
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * 23, 31 + Math.sin(a) * 15.5);
    ctx.lineTo(c + Math.cos(a) * 30, 31 + Math.sin(a) * 21);
    ctx.stroke();
  }
  ellipse(ctx, c, 31, 23, 15.5, '#4a3826');
  ellipse(ctx, c, 32.5, 22, 14, '#8a6540');
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(c, 32.5, 22, 14, 0, 0, Math.PI * 2);
  ctx.clip();
  for (let k = -3; k <= 3; k++) rect(ctx, c + k * 6.5 - 0.5, 16, 1, 32, 'rgba(0,0,0,0.28)');
  ctx.restore();
  // Shot ready to load.
  for (const [x, y] of [[8, 56], [15, 57.5], [11.5, 51.5]]) {
    ellipse(ctx, x, y, 3.6, 3.6, '#26282c');
    ellipse(ctx, x - 1.2, y - 1.3, 1.1, 1.1, '#8b9096');
  }
}

// Towers with a gun: the same gun, this many pixels higher up.
const GUN_LIFT = 23;

function gunDeck(ctx, c, tc, edge, floor) {
  const y = 31 - GUN_LIFT;
  ellipse(ctx, c, y + 9, 29, 19, edge[1]);
  ctx.lineWidth = 4;
  ctx.strokeStyle = tc.main;
  ctx.beginPath();
  ctx.ellipse(c, y + 7, 28, 18.5, 0, 0.08, Math.PI - 0.08);
  ctx.stroke();
  ctx.lineWidth = 1;
  ellipse(ctx, c, y, 29, 19, edge[0]);
  ellipse(ctx, c, y, 22.5, 14.5, shade(floor, -0.3));
  ellipse(ctx, c, y + 1.5, 21.5, 13, floor);
}

const gunMounts = {
  human(ctx, S, tc) {
    const c = S / 2;
    shadowBox(ctx, S);
    ellipse(ctx, c, S - 9, 26, 8, '#7d776c');
    stoneWall(ctx, c - 23, 8, 46, S - 17, '#968f83');
    rect(ctx, c + 11, 8, 12, S - 17, 'rgba(0,0,0,0.16)');
    for (const y of [28, 45]) {
      rect(ctx, c - 24, y, 48, 4, '#3d3f44');
      for (let k = 0; k < 6; k++) rect(ctx, c - 20 + k * 8, y + 1, 2, 2, '#8b9096');
    }
    gunDeck(ctx, c, tc, ['#a39c90', '#7a746a'], '#8a6540');
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      line(ctx, c + Math.cos(a) * 22.5, 31 - GUN_LIFT + Math.sin(a) * 14.5, c + Math.cos(a) * 29, 31 - GUN_LIFT + Math.sin(a) * 19, 'rgba(0,0,0,0.25)');
    }
    door(ctx, c - 6, S - 20, 12, 15);
  },
  orc(ctx, S, tc) {
    const c = S / 2;
    shadowBox(ctx, S);
    for (const side of [-1, 1]) poly(ctx, [c + side * 16, 18, c + side * 23, 18, c + side * 31, S - 6, c + side * 22, S - 6], side < 0 ? '#8a6540' : '#5f4225');
    logWall(ctx, c - 20, 8, 40, S - 16, '#8a6540', 6.5);
    rect(ctx, c - 21, 31, 42, 5, '#3a3d43');
    for (let k = 0; k < 5; k++) stake(ctx, c - 17 + k * 8.5, 35, c - 17 + k * 8.5, 43, 4, '#d9c8a0');
    poly(ctx, [c - 6, S - 7, c - 5, S - 20, c + 5, S - 20, c + 6, S - 7], '#1d120a');
    gunDeck(ctx, c, tc, ['#7d5a38', '#4f3820'], '#6a4a2c');
    // Stakes around the rim, those at the back first.
    for (let k = 0; k < 12; k++) {
      const a = -Math.PI / 2 + (((k + 1) >> 1) / 12) * (k % 2 ? 1 : -1) * Math.PI * 2 + 0.26;
      const [x, y] = [c + Math.cos(a) * 27, 31 - GUN_LIFT + Math.sin(a) * 17.5];
      stake(ctx, x, y + 2, x + Math.cos(a) * 5, y - 8, 5, IVORY);
    }
  },
  elf: (ctx, S, tc) => thistleMount(ctx, S, tc, GUN_LIFT),
};

// The guns that turn on them. They return where the shot comes out.
const TOWER_GUNS = { human: drawGun, orc: drawGun, elf: drawThistleGun };

const line = (ctx, x0, y0, x1, y1, color) => {
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
};

// With the gun at rest, for the command card and the portrait.
const GUN_TOWERS = Object.fromEntries(
  Object.entries(gunMounts).map(([faction, mount]) => [
    faction,
    (ctx, S, tc) => {
      mount(ctx, S, tc);
      ctx.save();
      ctx.translate(0, -GUN_LIFT);
      TOWER_GUNS[faction](ctx, tc, CANNON_REST, 0);
      ctx.restore();
    },
  ]),
);

// The gun on top, pointing at `a` (radians on the map) and pushed back by
// `kick` pixels.
function drawGun(ctx, tc, a, kick) {
  const dx = Math.cos(a);
  const dy = Math.sin(a) * 0.8;
  const px = 32 - dx * kick;
  const py = 25 - dy * kick;
  const at = (d, lift) => [px + dx * d, py + dy * d - lift];
  const cheek = (side) => {
    const ox = 32 - Math.sin(a) * 8.5 * side;
    const oy = 32 + Math.cos(a) * 6 * side;
    const p = [ox - dx * 13, oy - dy * 13, ox + dx * 10, oy + dy * 10, ox + dx * 6, oy + dy * 6 - 11, ox - dx * 6, oy - dy * 6 - 9];
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    poly(ctx, p, tc.dark, tc.dark);
    ctx.lineWidth = 2.5;
    poly(ctx, p, tc.main, tc.main);
    ctx.lineWidth = 1;
    ctx.lineJoin = 'miter';
    ellipse(ctx, ox, oy - 6, 2, 2, '#e8c33a');
  };
  const near = Math.cos(a) >= 0 ? 1 : -1;
  cheek(-near);
  const [bx, by] = at(-10, 1);
  const [mx, my] = at(24, 11);
  const l = Math.hypot(mx - bx, my - by) || 1;
  const nx = -(my - by) / l;
  const ny = (mx - bx) / l;
  const tube = (from, to, w0, w1, fill) => {
    const x0 = bx + (mx - bx) * from;
    const y0 = by + (my - by) * from;
    const x1 = bx + (mx - bx) * to;
    const y1 = by + (my - by) * to;
    poly(ctx, [x0 + nx * w0, y0 + ny * w0, x1 + nx * w1, y1 + ny * w1, x1 - nx * w1, y1 - ny * w1, x0 - nx * w0, y0 - ny * w0], fill);
  };
  ellipse(ctx, bx, by, 7.5, 7.5, '#2b2d32');
  tube(0, 1, 7.5, 5.5, '#3a3d44');
  ctx.save();
  // Light falls from above, whichever way the gun points.
  const up = ny > 0 ? -1 : 1;
  ctx.translate(nx * 2.5 * up, ny * 2.5 * up);
  tube(0.02, 0.96, 2, 1.5, '#767c86');
  ctx.restore();
  tube(0.18, 0.26, 8, 7.6, '#c89a3a');
  tube(0.6, 0.67, 7, 6.8, '#c89a3a');
  tube(0.92, 1.04, 7, 7, '#2b2d32');
  // The mouth shows once the gun points towards us.
  const open = 0.22 + 0.55 * Math.sin(a);
  ctx.save();
  ctx.translate(bx + (mx - bx) * 1.04, by + (my - by) * 1.04);
  ctx.rotate(Math.atan2(my - by, mx - bx));
  ellipse(ctx, 0, 0, 7 * Math.max(0.15, open), 7, '#4a4e57');
  if (open > 0) ellipse(ctx, 0, 0, 4.5 * open, 4.5, '#0c0c0e');
  ctx.restore();
  cheek(near);
  return [mx, my];
}

/** A cannon aimed at `angle`; `sinceShot` seconds ago it fired. */
export function drawCannon(ctx, b, x, y, angle, sinceShot) {
  const tc = team(b.owner);
  const tower = b.type === 'tower';
  const mount = tower ? gunMounts[b.faction] || gunMounts.human : gunEmplacement;
  const gun = (tower && TOWER_GUNS[b.faction]) || drawGun;
  const top = topOf(b.type, b.tier);
  ctx.drawImage(cachedSprite(`${tower ? `mount:${b.faction}` : 'emplacement'}:${b.owner}`, b.size, (c, S) => mount(c, S, tc), top), x, y - top);
  ctx.save();
  ctx.translate(x, tower ? y - GUN_LIFT : y);
  const [mx, my] = gun(ctx, tc, angle, 7 * Math.max(0, 1 - sinceShot / 0.4));
  if (sinceShot < 0.5 && gun === drawThistleGun) drawThistleShot(ctx, mx, my, angle, sinceShot / 0.5);
  else if (sinceShot < 0.5) {
    const k = sinceShot / 0.5;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle) * 0.8;
    for (let i = 0; i < 4; i++) {
      const d = 6 + i * 5 + k * 12;
      ctx.fillStyle = `rgba(225,220,210,${0.55 * (1 - k)})`;
      ctx.beginPath();
      ctx.arc(mx + dx * d + (i % 2 ? 3 : -3), my + dy * d - k * 14, 4 + k * 8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (sinceShot < 0.12) {
      ellipse(ctx, mx + dx * 8, my + dy * 8, 9, 8, '#ff9a2a');
      ellipse(ctx, mx + dx * 6, my + dy * 6, 5, 5, '#fff0b0');
    }
  }
  ctx.restore();
}

// Construction: a foundation with scaffolding and the building rising.
export function drawConstruction(ctx, b, x, y) {
  const S = b.size * TILE;
  const p = b.progress;
  if (BUILDINGS[b.type].site) {
    // By the sea the piles and the deck come first.
    ctx.save();
    ctx.translate(x, y);
    drawPier(ctx, S, b.faction, Math.min(1, p * 4));
    ctx.restore();
  } else {
    rect(ctx, x + 2, y + 2, S - 4, S - 4, '#7a5d3a');
    ctx.strokeStyle = '#5c4329';
    ctx.strokeRect(x + 2.5, y + 2.5, S - 5, S - 5);
  }
  if (p > 0.25) {
    const sprite = getBuildingSprite(b.type, b.owner, b.faction);
    const visible = Math.min(1, (p - 0.25) / 0.75);
    const h = (S + topOf(b.type)) * visible;
    ctx.globalAlpha = 0.85;
    ctx.drawImage(sprite, 0, S + topOf(b.type) - h, S, h, x, y + S - h, S, h);
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = '#b08850';
  ctx.lineWidth = 2;
  const posts = Math.max(2, b.size + 1);
  for (let k = 0; k < posts; k++) {
    const px = x + 4 + (k * (S - 8)) / (posts - 1);
    ctx.beginPath();
    ctx.moveTo(px, y + S - 2);
    ctx.lineTo(px, y + 6);
    ctx.stroke();
  }
  for (let r = 0; r < 3; r++) {
    const py = y + S - 4 - r * (S / 3);
    ctx.beginPath();
    ctx.moveTo(x + 4, py);
    ctx.lineTo(x + S - 4, py);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
}

// ---------------------------------------------------------------------------
// Units

function toolSwing(u) {
  const chopping = u.isHammering;
  if (chopping) return Math.sin(u.workAnim * Math.PI * 2 / 0.55) * 1.1;
  return attackCurve(u) * 1.2;
}

function drawPeasant(ctx, u, tc) {
  const moving = u.moving;
  legs(ctx, u.walkAnim * 0.9, moving, '#5a4630');
  body(ctx, '#9b7a4f', tc.main);
  head(ctx, null);
  // Straw hat.
  ellipse(ctx, 0, -14, 7, 2.5, '#d8bd6a');
  ellipse(ctx, 0, -15.5, 4, 3, '#cdb05a');
  ctx.save();
  ctx.translate(5, -3);
  ctx.rotate(-0.6 + toolSwing(u));
  rect(ctx, -1, -12, 2, 14, '#7a5230');
  rect(ctx, -1, -13, 6, 4, '#9aa0a6');
  ctx.restore();
  drawCarried(ctx, u.carry);
}

function drawCarried(ctx, carry) {
  if (!carry) return;
  if (carry.type === 'gold') {
    ellipse(ctx, -7, -3, 5, 5, '#c9a227');
    ellipse(ctx, -7, -6, 3, 1.5, '#8c6f14');
    ellipse(ctx, -8, -4, 1.5, 1.5, '#fff0a0');
  } else {
    for (let k = 0; k < 3; k++) {
      rect(ctx, -12, -9 + k * 3, 10, 3, k % 2 ? '#7a5230' : '#8f6238');
      ellipse(ctx, -12, -7.5 + k * 3, 1.5, 1.5, '#c49a62');
    }
  }
}

function drawFootman(ctx, u, tc) {
  legs(ctx, u.walkAnim * 0.9, u.moving, '#5c5f66');
  body(ctx, '#8d939b', null);
  rect(ctx, -4, -6, 8, 12, tc.main);
  rect(ctx, -1, -6, 2, 12, tc.light);
  head(ctx, '#9ba1a8', tc.main);
  // Sword arm.
  const swing = attackCurve(u) * 1.6;
  ctx.save();
  ctx.translate(5, -2);
  ctx.rotate(-0.4 + swing);
  rect(ctx, -1, -15, 2.5, 13, '#e6e8eb');
  rect(ctx, -3, -3, 6.5, 2, '#a07a2a');
  rect(ctx, -0.5, -1, 1.5, 4, '#5a3d22');
  ctx.restore();
  // Shield.
  ellipse(ctx, -6, 0, 5, 6.5, '#c8c8c8');
  ellipse(ctx, -6, 0, 3.8, 5.2, tc.main);
  ellipse(ctx, -6, 0, 1.2, 1.2, '#e8d070');
}

function drawArcher(ctx, u, tc) {
  legs(ctx, u.walkAnim * 0.9, u.moving, '#4f5a35');
  body(ctx, '#6b8a3f', null);
  rect(ctx, -6, -6, 3, 12, tc.main);
  // Quiver.
  rect(ctx, -8, -12, 4, 12, '#6b4a2a');
  rect(ctx, -8, -14, 1, 3, '#ddd');
  rect(ctx, -6, -15, 1, 3, '#ddd');
  head(ctx, null);
  // Hood.
  ctx.fillStyle = tc.dark;
  ctx.beginPath();
  ctx.arc(0, -11, 5.5, Math.PI * 0.95, Math.PI * 0.05);
  ctx.fill();
  // Bow.
  const draw = u.attackAnim > 0 ? Math.max(0, 1 - u.attackAnim / 0.3) : 0;
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(4, -3, 9, -1.2, 1.2);
  ctx.stroke();
  ctx.strokeStyle = '#ddd';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(4 + Math.cos(-1.2) * 9, -3 + Math.sin(-1.2) * 9);
  ctx.lineTo(4 - draw * 4, -3);
  ctx.lineTo(4 + Math.cos(1.2) * 9, -3 + Math.sin(1.2) * 9);
  ctx.stroke();
  ctx.lineWidth = 1;
}

function drawKnight(ctx, u, tc) {
  const ph = u.walkAnim * 0.7 * Math.PI * 2;
  const m = u.moving ? 1 : 0;
  // Horse legs.
  for (const [lx, o] of [
    [-9, 0],
    [-5, Math.PI],
    [6, Math.PI],
    [10, 0],
  ]) {
    const s = Math.sin(ph + o) * 3 * m;
    rect(ctx, lx + s * 0.4, 4, 3, 9, '#cfc9bd');
    rect(ctx, lx + s * 0.4, 12, 3, 2, '#3b3026');
  }
  // Horse body and head.
  ellipse(ctx, 0, 2, 13, 7, '#e2ddd2');
  ellipse(ctx, 0, 4, 12, 4, tc.main);
  rect(ctx, -12, 3, 24, 2, tc.light);
  ctx.save();
  ctx.translate(11, -4);
  ctx.rotate(-0.5);
  ellipse(ctx, 2, 0, 6, 3.5, '#e2ddd2');
  ctx.restore();
  ellipse(ctx, 16, -8, 3.5, 2.5, '#e2ddd2');
  rect(ctx, 9, -10, 3, 5, '#6b5a48');
  rect(ctx, -15, -1, 4, 8, '#6b5a48');
  // Rider.
  ctx.save();
  ctx.translate(-1, -8);
  body(ctx, '#9ba1a8', null);
  rect(ctx, -4, -6, 8, 12, tc.main);
  head(ctx, '#b4b9bf', tc.main);
  const thrust = attackCurve(u) * 6;
  rect(ctx, 0 + thrust, -4, 20, 2, '#8a6a40');
  poly(ctx, [20 + thrust, -5, 25 + thrust, -3, 20 + thrust, -1], '#e6e8eb');
  ellipse(ctx, -5, 0, 4.5, 6, tc.main);
  ellipse(ctx, -5, 0, 2, 3, tc.light);
  ctx.restore();
}

// Orcs are broader than humans and hunched, with the head low and forward.

function drawPeon(ctx, u, tc) {
  legs(ctx, u.walkAnim * 0.9, u.moving, '#5a4630');
  orcBody(ctx, ORC_SHADE, tc);
  // Strap over a bare chest.
  poly(ctx, [-6, -6, -3, -6, 6, 2, 3, 2], '#6b4a2a');
  orcHead(ctx);
  // Knotted headband.
  rect(ctx, -4.5, -14.5, 10.5, 2.5, tc.main);
  poly(ctx, [-4, -14.5, -10, -17, -8.5, -13.5, -10, -11.5, -4, -12], tc.main);
  ctx.save();
  ctx.translate(7, -1);
  ctx.rotate(0.3 + toolSwing(u));
  rect(ctx, -1, -13, 2, 17, '#7a5230');
  // A chipped stone lashed to the handle.
  poly(ctx, [-3.5, -13.5, 1, -15.5, 7, -14, 8, -9, 3, -8.5, -3, -10], '#aab0b6');
  poly(ctx, [7, -14, 8, -9, 3, -8.5, 4.5, -11.5], '#dfe3e6');
  rect(ctx, -1.5, -13.5, 3, 4, '#d8c39a');
  ellipse(ctx, 0, 0, 2.5, 2.5, ORC_SKIN);
  ctx.restore();
  drawCarried(ctx, u.carry);
}

function drawGrunt(ctx, u, tc) {
  legs(ctx, u.walkAnim * 0.9, u.moving, '#5a4630');
  orcArm(ctx, -7, -3);
  orcBody(ctx, '#6f5334', tc);
  rect(ctx, -7, -2, 14, 1.5, '#4a3520');
  orcHead(ctx);
  horn(ctx, -1);
  horn(ctx, 1);
  ctx.fillStyle = '#5f646c';
  ctx.beginPath();
  ctx.arc(0.5, -12, 6, Math.PI, 0);
  ctx.fill();
  rect(ctx, -5.5, -13, 12.5, 2, '#43474e');
  rect(ctx, 0, -18, 1.5, 5, '#8d939b');
  // Spiked shoulder.
  poly(ctx, [-10, -5, -11.5, -10, -7, -7], '#d9dde2');
  poly(ctx, [-7, -7, -6, -12, -3, -7], '#d9dde2');
  ellipse(ctx, -6.5, -4, 5, 4, tc.dark);
  ellipse(ctx, -6.5, -4.6, 4.4, 3.2, tc.main);
  ctx.save();
  ctx.translate(7, 0);
  ctx.rotate(0.15 + attackCurve(u) * 1.7);
  axe(ctx, 18, 11);
  ellipse(ctx, 0, 0, 2.8, 2.8, ORC_SKIN);
  ctx.restore();
}

function hatchet(ctx) {
  axe(ctx, 9, 7);
}

function drawAxeThrower(ctx, u, tc) {
  legs(ctx, u.walkAnim * 0.9, u.moving, '#6b4a2a');
  // A spare hatchet on the back.
  ctx.save();
  ctx.translate(-6, 2);
  ctx.rotate(-2.5);
  ctx.scale(-0.9, 0.9);
  hatchet(ctx);
  ctx.restore();
  orcBody(ctx, ORC_SHADE, tc);
  poly(ctx, [6, -6, 3, -6, -6, 2, -3, 2], '#6b4a2a');
  orcHead(ctx);
  // Mohawk and war paint.
  poly(ctx, [5, -14, 6, -18, 3, -17.5, 1.5, -21, -1, -18.5, -4, -20, -4.5, -16.5, -8, -15.5, -5, -11, -3, -13.5], tc.main);
  poly(ctx, [5, -14, 3.5, -16, -3, -15.5, -5, -11, -3, -13.5], tc.dark);
  rect(ctx, 2, -8.5, 3.5, 1.25, tc.main);
  // The hatchet leaves the hand as the blow starts: the arm whips down empty,
  // then comes back up with the next one.
  const t = u.attackAnim > 0 ? 1 - u.attackAnim / 0.3 : 1;
  const arm = t < 0.5 ? -0.3 + t * 4.6 : 2 - (t - 0.5) * 2;
  ctx.save();
  ctx.translate(4, -3);
  ctx.rotate(arm);
  rect(ctx, -1.5, -7, 3, 8, ORC_SHADE);
  ellipse(ctx, 0, -7.5, 2.4, 2.4, ORC_SKIN);
  if (t > 0.6) {
    ctx.translate(0, -7.5);
    ctx.rotate(0.15 - arm);
    hatchet(ctx);
    ellipse(ctx, 0, 0, 2.2, 2.2, ORC_SKIN);
  }
  ctx.restore();
}

function drawWolfRider(ctx, u, tc) {
  const ph = u.walkAnim * 0.6 * Math.PI * 2;
  const m = u.moving ? 1 : 0;
  const fur = '#959aa2';
  const furDark = '#666b74';
  const furLight = '#c5c9cf';
  const swing = attackCurve(u);
  ctx.save();
  ctx.rotate(Math.sin(ph) * 0.07 * m);
  ctx.translate(swing * 2, 0);
  // A galloping gait: hind and front legs move in pairs.
  for (const [lx, o, c] of [
    [-10, 0.5, furDark],
    [7, Math.PI + 0.5, furDark],
    [-7, 0, fur],
    [10, Math.PI, fur],
  ]) {
    const s = Math.sin(ph + o) * 5 * m;
    poly(ctx, [lx - 2, 3, lx + 2.5, 3, lx + 1.5 + s, 12, lx - 1.5 + s, 12], c);
    rect(ctx, lx - 1.5 + s, 11, 4.5, 2, furDark);
  }
  poly(ctx, [-11, -2, -20, -8, -24, -5, -21, 1, -12, 4], furDark);
  poly(ctx, [-20, -8, -24, -5, -22, -2.5], furLight);
  ellipse(ctx, -8, 1.5, 6.5, 5.5, fur);
  ellipse(ctx, 0, 1, 10, 5, fur);
  ellipse(ctx, 8, 1, 7, 6.5, fur);
  ellipse(ctx, 9, 4, 5, 3.5, furLight);
  // Mane, head and jaws.
  poly(ctx, [3, -4, 4, -9, 8, -8, 11, -13, 15, -9, 14, 1, 6, 1], furDark);
  ellipse(ctx, 15, -5, 5.5, 4.5, fur);
  poly(ctx, [11, -8, 11.5, -14.5, 15, -9], fur);
  poly(ctx, [15, -9, 17, -13.5, 18.5, -7.5], furDark);
  poly(ctx, [17, -8, 25, -5.5, 25, -3, 17, -2], furLight);
  rect(ctx, 23.5, -6, 2.5, 2.5, '#2a1f14');
  poly(ctx, [17, -2, 24, -2.5, 22, 0.5 + swing * 2, 16, 0], '#7a2a22');
  poly(ctx, [21.5, -3, 24, -3, 23, 0], '#ffffff');
  rect(ctx, 16.5, -7, 2, 2, '#ffd84a');
  // Saddle cloth.
  poly(ctx, [-8, -4, 5, -4, 6, 6, -9, 6], tc.main);
  rect(ctx, -9, 4, 15, 2, tc.light);
  // Rider.
  ctx.translate(-2, -9);
  orcArm(ctx, -6, -3, 6);
  ctx.fillStyle = '#6f5334';
  ctx.beginPath();
  ctx.roundRect(-6, -6, 12, 12, 4);
  ctx.fill();
  rect(ctx, -2, 3, 5, 9, '#5a4630');
  rect(ctx, -6, 1, 12, 2, '#3d2b1a');
  orcHead(ctx);
  // Fur cap with a crest.
  ctx.fillStyle = '#4b3a2b';
  ctx.beginPath();
  ctx.arc(0.5, -12, 6, Math.PI, 0);
  ctx.fill();
  poly(ctx, [4, -16, 0, -22, -3, -18, -9, -19, -7, -14, -4, -13], tc.main);
  ellipse(ctx, -6, -3.6, 4.6, 3.8, tc.dark);
  ellipse(ctx, -6, -4.2, 4, 3, tc.main);
  // Notched sabre.
  ctx.translate(6, -1);
  ctx.rotate(0.55 + swing * 1.5);
  poly(ctx, [-1, -3, -1.5, -11, 1, -18, 5, -20, 3.5, -14, 4.5, -10, 3, -9, 3.5, -3], '#dfe4e8');
  poly(ctx, [-1, -3, -1.5, -11, 1, -18, 1.5, -10, 0.8, -3], '#9aa1a8');
  rect(ctx, -2.5, -3.5, 7, 2, '#8a6a2a');
  rect(ctx, 0, -2, 2, 5, '#5a3d22');
  ellipse(ctx, 1, 0, 2.5, 2.5, ORC_SKIN);
  ctx.restore();
}

const UNIT_DRAW = {
  human: { peasant: drawPeasant, footman: drawFootman, archer: drawArcher, knight: drawKnight, ...MAGIC_UNITS.human, ...POWDER_UNITS.human },
  orc: { peasant: drawPeon, footman: drawGrunt, archer: drawAxeThrower, knight: drawWolfRider, ...MAGIC_UNITS.orc, ...POWDER_UNITS.orc },
  elf: ELF_UNITS,
};

const unitDraw = (type, faction) => UNIT_DRAW[faction]?.[type] || UNIT_DRAW.human[type];

// How each unit fills the screen, in pixels around the spot it stands on: half
// its width, how far up and down it reaches, its selection ellipse (radii and
// offset) and its health bar (width and height above the spot).
const FORMS = {
  person: { half: 11, up: 20, down: 13, ring: [11, 5.5, 10], bar: [20, 26] },
  knight: { half: 16, up: 20, down: 13, ring: [16, 7, 11], bar: [26, 30] },
  champion: { half: 13, up: 28, down: 15, ring: [16, 8, 12], bar: [28, 36] },
  captain: { half: 13, up: 28, down: 15, ring: [16, 8, 12], bar: [28, 36] },
  caster: { half: 12, up: 25, down: 13, ring: [11, 5.5, 10], bar: [22, 34] },
  catapult: { half: 20, up: 22, down: 14, ring: [22, 13, 3], bar: [28, 32] },
  barrow: { half: 19, up: 24, down: 13, ring: [19, 7, 11], bar: [24, 32] },
  flyer: { half: 26, up: 24, down: 16, ring: [22, 11, 8], bar: [28, 32], lift: LIFT },
  scout: { half: 20, up: 44, down: 14, ring: [18, 9, 8], bar: [26, 50], lift: LIFT },
  tanker: { half: 23, up: 24, down: 14, ring: [28, 15, 2], bar: [30, 38] },
  transport: { half: 25, up: 36, down: 14, ring: [31, 17, 2], bar: [32, 48] },
  destroyer: { half: 24, up: 36, down: 14, ring: [30, 15, 2], bar: [32, 50] },
  battleship: { half: 30, up: 48, down: 17, ring: [37, 20, 2], bar: [42, 66] },
  diver: { half: 26, up: 24, down: 14, ring: [32, 15, 2], bar: [32, 36] },
};

export const formOf = (type) => FORMS[type] || FORMS.person;

export const airborne = (type) => UNITS[type]?.moves === 'air';

/** Ships, flyers and catapults turn to any heading; the rest only face left or right. */
export const turns = (type) => !!SHIP_SIZE[type] || airborne(type) || type === 'catapult';

const headingOf = (u) => (u.dirX || u.dirY ? Math.atan2(u.dirY, u.dirX) : u.facing < 0 ? Math.PI : 0);

/**
 * A unit standing at (x, y). `time` drives wings, sails and flames; `angle` is
 * the heading of units that turn. A flyer's shadow is drawn by drawFlyerShadow.
 */
export function drawUnit(ctx, u, x, y, time = 0, angle = headingOf(u)) {
  // Only its own side and allies ever get to see somebody hushed.
  if (u.buff?.kind === 'hush') faded(ctx, x, y, 0.5, (c) => paintUnit(c, u, 0, 0, time, angle));
  else paintUnit(ctx, u, x, y, time, angle);
}

function paintUnit(ctx, u, x, y, time, angle) {
  const tc = team(u.owner);
  const hero = u.type === 'champion' || u.type === 'captain';
  const duck = u.buff?.kind === 'duck';
  if (duck) {
    ellipse(ctx, x, y + 11.5, 12, 4, 'rgba(0,0,0,0.3)');
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y - (u.moving ? Math.abs(Math.sin(u.walkAnim * Math.PI * 1.6)) * 1.5 : 0)));
    ctx.scale(u.facing < 0 ? -1 : 1, 1);
    drawDuck(ctx, u, tc, time);
    ctx.restore();
  } else if (SHIP_SIZE[u.type]) drawShip(ctx, u, tc, x, y, angle, time);
  else if (airborne(u.type) || u.type === 'catapult') {
    ctx.save();
    if (airborne(u.type)) ctx.translate(x, y - LIFT + Math.sin(time * 2.1 + (u.id || 0)) * 2);
    else {
      ellipse(ctx, x + 2, y + 5, 20, 11, 'rgba(0,0,0,0.28)');
      ctx.translate(x, y + 4);
    }
    drawTurning(ctx, u, tc, angle, time);
    ctx.restore();
  } else {
    const big = u.type === 'knight' || u.type === 'barrow';
    ellipse(ctx, x, y + (big ? 12 : 11), big ? 14 : hero ? 10 : 8, big ? 4.5 : 3.5, 'rgba(0,0,0,0.3)');
    if (hero) drawHeroRing(ctx, x, y + 12, 15, time);
    ctx.save();
    const bob = u.moving ? Math.abs(Math.sin(u.walkAnim * Math.PI * 1.8)) * 1.2 : 0;
    ctx.translate(Math.round(x), Math.round(y - bob));
    ctx.scale(u.facing, 1);
    if (u.buff?.kind === 'sleep') {
      // Nods off where it stands, and breathes slowly.
      ctx.translate(0, 12);
      ctx.rotate(0.2);
      ctx.scale(1.04, 0.88 + 0.035 * Math.sin(time * 1.6 + (u.id || 0)));
      ctx.translate(0, -12);
    }
    if (hero) {
      ctx.translate(0, -3);
      ctx.scale(HERO_SCALE, HERO_SCALE);
      drawHeroBody(ctx, u, tc, time);
    } else unitDraw(u.type, u.faction)(ctx, u, tc, time);
    ctx.restore();
  }
  if (u.flash > 0) {
    const { half, up, down, lift = 0 } = formOf(u.type);
    ctx.save();
    ctx.globalAlpha = Math.min(0.6, u.flash * 5);
    ellipse(ctx, x, y - lift - (up - down) / 2 + 1, half * 0.75, (up + down) * 0.4, '#ffffff');
    ctx.restore();
  }
}

// How unit icons are framed: the width shown and its centre.
const FRAMES = {
  human: { scout: [62, 0, -21], caster: [42, 3.5, -6.5], bones: [40, 2.5, -5.5], knight: [46, 4.5, -7.5], champion: [41, 0.5, -8], captain: [41, 1.5, -6.5], catapult: [54, -4, -8], flyer: [54, 1, -5], tanker: [53, 0, -7], transport: [62, 1, -13], destroyer: [62, 3, -14], battleship: [79, 4, -20], barrow: [44, 4, -5.5], diver: [64, 1, -6] },
  orc: { scout: [52, -2, -5], peasant: [33, 2.5, -3], footman: [35, 3, -4.5], archer: [35, 1.5, -4.5], caster: [46, 5, -9.5], bones: [40, 2.5, -5.5], knight: [47, 1.5, -8.5], champion: [42, 0, -7.5], captain: [40, 3, -6], catapult: [56, -2, -8], flyer: [58, -1, -6], tanker: [56, 1, -6], transport: [62, 2, -14], destroyer: [62, 1, -15], battleship: [77, 4, -11], barrow: [42, 3, -4], diver: [64, 1, -9] },
  elf: { scout: [66, 0, -16], peasant: [37, -0.5, -6], footman: [38, -0.5, -7.5], archer: [38, 0, -5], caster: [37, 3, -4.5], bones: [40, 2.5, -5.5], knight: [48, 6, -9.5], champion: [41, -2, -8], captain: [41, -1, -5], catapult: [50, -6.5, -15.5], flyer: [59, 1, -7], tanker: [55, -1.5, -7.5], transport: [61, 2, -17], destroyer: [64, 2, -17], battleship: [84, 4.5, -24], barrow: [46, -2, -6], diver: [58, 0, -10] },
};

// The heading each turning unit shows its best side on.
const POSE = { catapult: 0.42, flyer: 0.62, scout: 0.62 };

// Used for interface portraits.
export function drawUnitIcon(ctx, type, owner, size, faction = 'human') {
  const fake = { type, owner, faction, facing: 1, moving: false, walkAnim: 0, attackAnim: 0, workAnim: 0, carry: null, cargo: [], order: null, id: 0 };
  const tc = team(owner);
  ctx.save();
  const [span, cx, cy] = (FRAMES[faction] || FRAMES.human)[type] || [30, 0, -2];
  const s = size / span;
  ctx.translate(size / 2 - cx * s, size / 2 - cy * s);
  ctx.scale(s, s);
  if (SHIP_SIZE[type]) {
    if (type === 'tanker' && faction !== 'orc') fake.carry = { type: 'oil' };
    const [len, half] = SHIP_SIZE[type];
    ellipse(ctx, 1, 3, len * 0.56, half * 1.25, 'rgba(70,150,190,0.55)');
    ellipse(ctx, 1, 3, len * 0.5, half * 0.95, 'rgba(16,52,84,0.6)');
    drawShipBody(ctx, fake, tc, 0.3, 2.4);
  } else if (POSE[type]) drawTurning(ctx, fake, tc, POSE[type], type === 'flyer' ? 0.13 : 0);
  else if (type === 'champion' || type === 'captain') drawHeroBody(ctx, fake, tc, 1);
  else unitDraw(type, faction)(ctx, fake, tc, 1);
  ctx.restore();
}

export function drawBuildingIcon(ctx, type, owner, size, faction = 'human', tier = 1) {
  const sprite = getBuildingSprite(type, owner, faction, tier);
  const w = sprite.width;
  // An oil patch has nothing above its footprint to show.
  const skip = BUILDINGS[type].flat ? topOf(type) : 0;
  const h = sprite.height - skip;
  const s = Math.min(size / w, size / h) * 0.95;
  if (BUILDINGS[type].flat) {
    ctx.fillStyle = '#2f78a5';
    ctx.fillRect(0, 0, size, size);
  }
  ctx.save();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(sprite, 0, skip, w, h, (size - w * s) / 2, (size - h * s) / 2, w * s, h * s);
  ctx.restore();
}

const isHero = (type) => type === 'champion' || type === 'captain';
const heroCloak = (ctx, tc) => poly(ctx, [-9, -7, 8, -7, 11, 12, -12, 12], tc.main);

// Whoever fell on land, drawn upright: `drawCorpse` tips them over.
const FALLEN = {
  human(ctx, type, tc) {
    if (type === 'caster') FALLEN_CASTERS.human(ctx, tc);
    else if (type === 'knight') ellipse(ctx, 0, 0, 12, 6, '#a9a399');
    else {
      if (isHero(type)) heroCloak(ctx, tc);
      body(ctx, '#6d6a64', tc.dark);
      ellipse(ctx, 0, -10, 5, 5, '#b89c80');
    }
  },
  orc(ctx, type, tc) {
    if (type === 'caster') FALLEN_CASTERS.orc(ctx, tc);
    else if (type === 'knight') {
      ellipse(ctx, 0, 0, 12, 6, '#777b82');
      ellipse(ctx, 12, -2, 5, 4, '#666a71');
      rect(ctx, -5, -6, 9, 10, tc.dark);
    } else {
      if (isHero(type)) heroCloak(ctx, tc);
      body(ctx, '#6f5334', tc.dark);
      ellipse(ctx, 0, -10, 5.5, 5, '#83a04d');
      poly(ctx, [1, -6, 2, -9, 3, -6], IVORY);
    }
  },
  elf: drawFallenElf,
};

/** What is left of a unit. `wet` says that it lies on water. */
export function drawCorpse(ctx, e, faction = 'human', wet = false) {
  if (drawWreck(ctx, e, faction, wet)) return;
  const fade = Math.min(1, (e.life - e.t) / 4);
  ctx.save();
  ctx.globalAlpha = fade;
  if (e.unitType === 'bones') {
    drawBoneHeap(ctx, e, team(e.owner));
    ctx.restore();
    return;
  }
  ellipse(ctx, e.x, e.y + 6, 9, 4, 'rgba(110,10,10,0.55)');
  if (e.t < e.life * 0.5) {
    ctx.translate(e.x, e.y + 4);
    ctx.rotate((Math.PI / 2) * (e.facing || 1));
    ctx.scale(0.8, 0.8);
    ctx.globalAlpha = fade * 0.75;
    (FALLEN[faction] || FALLEN.human)(ctx, e.unitType, team(e.owner));
  } else {
    // Bones.
    ctx.strokeStyle = '#e8e2d0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(e.x - 6, e.y + 4);
    ctx.lineTo(e.x + 6, e.y + 8);
    ctx.moveTo(e.x - 5, e.y + 9);
    ctx.lineTo(e.x + 5, e.y + 3);
    ctx.stroke();
    ellipse(ctx, e.x + 7, e.y + 2, 3, 3, '#e8e2d0');
    ctx.lineWidth = 1;
  }
  ctx.restore();
}

/** Rubble of a building. `isWet(x, y)` tells where it fell into water and floats. */
export function drawRubble(ctx, e, isWet = () => false) {
  const S = e.size * TILE;
  const fade = Math.min(1, (e.life - e.t) / 6);
  ctx.save();
  ctx.globalAlpha = fade;
  const x0 = e.x - S / 2;
  const y0 = e.y - S / 2;
  const n = e.size * 6;
  const spot = (k) => [x0 + 6 + hash(k * 7 + e.size) * (S - 12), y0 + 8 + hash(k * 13 + e.size * 3) * (S - 14)];
  if (!isWet(e.x, e.y)) ellipse(ctx, e.x, e.y + 4, S / 2 - 2, S / 2.6, 'rgba(40,30,20,0.55)');
  for (let k = 0; k < n; k++) {
    const [rx, ry] = spot(k);
    if (isWet(rx, ry)) {
      if (k % 2) drawFlotsam(ctx, rx, ry, k, e.t);
      continue;
    }
    const r = 2 + hash(k * 3) * 4;
    ellipse(ctx, rx, ry, r, r * 0.7, k % 3 ? '#6e665b' : '#4a3b2b');
  }
  ctx.restore();
}

export function drawFire(ctx, x, y, time, scale = 1) {
  for (let k = 0; k < 3; k++) {
    const ph = time * 9 + k * 2.1;
    const h = (8 + Math.sin(ph) * 3) * scale;
    const xo = (k - 1) * 4 * scale;
    poly(ctx, [x + xo - 3 * scale, y, x + xo, y - h, x + xo + 3 * scale, y], k === 1 ? '#ffd04a' : '#ff7a1a');
  }
  const sm = (time * 0.7) % 1;
  ctx.fillStyle = `rgba(60,60,60,${0.45 * (1 - sm)})`;
  ctx.beginPath();
  ctx.arc(x + sm * 6, y - 12 * scale - sm * 18, (4 + sm * 6) * scale, 0, Math.PI * 2);
  ctx.fill();
}

/** A thrown hatchet, spinning as it flies; `p` is a projectile. */
export function drawThrownAxe(ctx, p) {
  const dir = p.tx < p.sx ? -1 : 1;
  const flown = Math.hypot(p.x - p.sx, p.y - p.sy);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(dir, 1);
  ctx.rotate(flown / 11);
  ctx.translate(0, 2.5);
  hatchet(ctx);
  ctx.restore();
}

// The simulation moves a shell in a straight line from the middle of the
// cannon; it comes out of the muzzle this many pixels further on.
const MUZZLE = 24;

/** How far a shell is on its way from the muzzle to where it lands, 0 to 1. */
function shellProgress(p) {
  const total = Math.hypot(p.tx - p.sx, p.ty - p.sy) - MUZZLE;
  const flown = Math.hypot(p.x - p.sx, p.y - p.sy) - MUZZLE;
  return total > 0 ? clamp(flown / total, 0, 1) : 1;
}

/** A ring on the ground where a shell will burst; the disc fills as it nears. */
export function drawShellTarget(ctx, p, radius) {
  const k = shellProgress(p);
  ctx.save();
  ctx.translate(p.tx, p.ty);
  ctx.fillStyle = `rgba(255,80,25,${0.08 + 0.16 * k})`;
  ctx.beginPath();
  ctx.arc(0, 0, radius * k, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(255,130,60,${0.5 + 0.35 * k})`;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(-5, 0);
  ctx.lineTo(5, 0);
  ctx.moveTo(0, -5);
  ctx.lineTo(0, 5);
  ctx.stroke();
  ctx.restore();
}

/** A cannonball on its arc, with its shadow on the ground below. */
export function drawShell(ctx, p) {
  const k = shellProgress(p);
  if (k === 0) return;
  const range = Math.hypot(p.tx - p.sx, p.ty - p.sy);
  const lift = 4 * k * (1 - k) * Math.min(90, 10 + range * 0.32);
  // It starts 20 px above the ground and comes down to it.
  const ground = p.y + 20 * (1 - k);
  const y = p.y - lift;
  const high = lift / 90;
  ellipse(ctx, p.x, ground, 6 - high * 2, 3 - high, `rgba(0,0,0,${0.4 - high * 0.15})`);
  ellipse(ctx, p.x, y, 5.5, 5.5, '#17181b');
  ellipse(ctx, p.x - 0.4, y - 0.5, 4.3, 4.3, '#2f3238');
  ellipse(ctx, p.x - 1.8, y - 2, 1.5, 1.5, '#b4bac2');
}

/** A shell going off: a flash, a ball of fire that turns to smoke, and sparks. A rock only throws up dirt. */
// What a keg was made of, on its way out.
function drawStaves(ctx, e, k, R) {
  for (let i = 0; i < 11; i++) {
    const a = i * 0.571 * Math.PI + e.x;
    const d = R * (0.35 + 0.85 * hash(i * 7 + 3)) * (1 - (1 - k) ** 2);
    const up = Math.sin(Math.PI * k) * (26 + 34 * hash(i * 3 + 1));
    ctx.save();
    ctx.globalAlpha = 1 - k ** 4;
    ctx.translate(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d * 0.8 - up);
    ctx.rotate(a + k * 9 * (i % 2 ? 1 : -1));
    if (i % 4 === 3) {
      ctx.strokeStyle = '#43474e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 6, 0.3, 4);
      ctx.stroke();
    } else rect(ctx, -6, -1.6, 12, 3.2, i % 2 ? '#8f5f35' : '#6b4623');
    ctx.restore();
  }
}

export function drawBlast(ctx, e) {
  const k = e.t / e.life;
  const R = e.size * TILE;
  const out = 1 - (1 - k) ** 3;
  if (ELF_BLASTS[e.kind]) {
    ELF_BLASTS[e.kind](ctx, e, clamp(k, 0, 1), R);
    return;
  }
  const rock = e.kind === 'rock';
  if (e.kind === 'keg') drawStaves(ctx, e, k, R);
  ctx.save();
  ctx.translate(e.x, e.y);
  ellipse(ctx, 0, 4, R * 0.8 * out, R * 0.65 * out, `rgba(30,20,12,${0.5 * (1 - k)})`);
  ctx.strokeStyle = `rgba(255,220,150,${0.8 * (1 - k)})`;
  ctx.lineWidth = 3.5 * (1 - k) + 0.5;
  ctx.beginPath();
  ctx.arc(0, 0, R * out, 0, Math.PI * 2);
  ctx.stroke();
  const puff = (n, far, r, rise, fill) => {
    ctx.fillStyle = fill;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + e.x + n;
      const d = R * far * (0.7 + 0.5 * hash(i * 7 + n)) * out;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d * 0.85 - rise * k, R * r * (0.8 + 0.4 * hash(i * 3 + n)), 0, Math.PI * 2);
      ctx.fill();
    }
  };
  const fire = rock ? 0 : Math.max(0, 1 - 1.7 * k * k);
  const swell = 0.7 + 0.3 * fire;
  puff(9, 0.62, 0.2 + 0.1 * k, 24, `rgba(${rock ? '150,124,92' : '64,54,48'},${0.7 * (1 - k * k)})`);
  if (rock) puff(7, 0.3, 0.2 + 0.1 * k, 16, `rgba(186,160,124,${0.8 * (1 - k)})`);
  puff(10, 0.55, 0.24 * swell, 14, `rgba(214,62,16,${0.95 * fire})`);
  puff(8, 0.4, 0.23 * swell, 12, `rgba(255,140,30,${0.95 * fire})`);
  puff(6, 0.2, 0.22 * fire, 10, `rgba(255,214,90,${fire})`);
  if (k < 0.3 && !rock) ellipse(ctx, 0, 0, R * (0.45 - k), R * (0.42 - k), `rgba(255,250,220,${1 - k * 3})`);
  for (let i = 0; i < 12; i++) {
    const a = hash(i * 13 + 5) * Math.PI * 2;
    const d = R * (0.6 + 0.6 * hash(i * 5 + 2)) * out;
    const up = Math.sin(Math.PI * k) * 16 * hash(i * 3 + 9);
    rect(ctx, Math.cos(a) * d - 1.5, Math.sin(a) * d * 0.85 - up - 1.5, 3, 3, rock ? `rgba(96,78,56,${1 - k})` : `rgba(255,${220 - i * 9},90,${1 - k})`);
  }
  ctx.restore();
}

export { makeCanvas };
