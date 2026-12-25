// The ground of the classic view, its trees and rocks, in every season, and the
// colors of the small map, which all views share.

import { T, TILE } from './config.js';
import { ellipse, hash, poly, rect } from './sprite-kit.js';

// Colors, light and dark, of each part of the land. `sea` is for water2d.js:
// `depths` go by distance from the shore in pixels.
export const LOOKS = {
  summer: {
    grass: ['#4f7d2f', '#4b792c', '#537f31', '#4d7a2e'],
    blades: ['#5f8f39', '#43702a'],
    specks: ['#e9e37a', '#f2f2f2'],
    dirt: ['#8b6c43', '#87683f'],
    grit: ['#7a5c36', '#9c7c50'],
    rock: ['#7d7a73', '#9e9a91', '#6a675f', '#86827a'],
    stump: ['#6b4a2a', '#c49a62', '#8f6a3e'],
    sea: {
      depths: [[0, 104, 186, 184], [14, 74, 157, 176], [36, 53, 124, 160], [72, 42, 101, 146], [116, 35, 85, 130], [160, 30, 73, 116]],
      beach: [205, 184, 126],
      sand: [214, 195, 138],
      wet: [181, 160, 108],
      foam: [232, 244, 242],
    },
    mini: { [T.GRASS]: [78, 125, 47], [T.TREE]: [32, 74, 30], [T.WATER]: [36, 82, 126], [T.ROCK]: [120, 116, 108], [T.STUMP]: [96, 120, 60], [T.DIRT]: [135, 104, 63], shallow: [72, 138, 168] },
  },
  winter: {
    grass: ['#d3dde6', '#cdd8e2', '#d8e1e9', '#d0dae4'],
    blades: ['#eaf1f6', '#b9c8d6'],
    specks: ['#7f8f62', '#97a374'],
    dirt: ['#a08d78', '#9a8772'],
    grit: ['#87745f', '#c9ccd0'],
    rock: ['#7e848c', '#f0f5f9', '#686e77', '#8a9098'],
    stump: ['#5d4330', '#eef3f7', '#c3cfda'],
    sea: {
      depths: [[0, 158, 205, 220], [12, 116, 176, 203], [30, 70, 128, 166], [64, 44, 92, 134], [110, 32, 70, 110], [160, 25, 56, 92]],
      beach: [226, 236, 243],
      sand: [214, 229, 238],
      wet: [173, 205, 222],
      foam: [240, 248, 252],
    },
    mini: { [T.GRASS]: [205, 216, 226], [T.TREE]: [74, 104, 92], [T.WATER]: [30, 66, 104], [T.ROCK]: [118, 124, 134], [T.STUMP]: [180, 188, 190], [T.DIRT]: [158, 140, 120], shallow: [140, 188, 208] },
  },
  wastes: {
    grass: ['#7d5438', '#785035', '#82583b', '#7a5237'],
    blades: ['#93683f', '#643f2b'],
    specks: ['#c79a3c', '#a8b04a'],
    dirt: ['#5d4a42', '#58453e'],
    grit: ['#4a3a34', '#74605a'],
    rock: ['#4b474c', '#6b666d', '#37343a', '#555058'],
    stump: ['#4a372c', '#8d7560', '#5e4a3c'],
    sea: {
      depths: [[0, 122, 148, 84], [14, 92, 124, 78], [36, 66, 98, 72], [72, 49, 77, 65], [116, 39, 62, 57], [160, 32, 52, 50]],
      beach: [122, 98, 66],
      sand: [110, 86, 58],
      wet: [82, 68, 46],
      foam: [206, 214, 160],
    },
    mini: { [T.GRASS]: [125, 84, 56], [T.TREE]: [66, 44, 58], [T.WATER]: [42, 66, 58], [T.ROCK]: [62, 58, 66], [T.STUMP]: [112, 84, 66], [T.DIRT]: [92, 74, 66], shallow: [104, 130, 82] },
  },
};

export const lookOf = (map) => LOOKS[map.season] || LOOKS.summer;

/** The ground of one tile. Water is painted beforehand (see water2d.js). */
export function drawTileBase(ctx, map, x, y) {
  const i = y * map.w + x;
  const t = map.tiles[i];
  if (t === T.WATER) return;
  const look = lookOf(map);
  const v = map.variant[i];
  const px = x * TILE;
  const py = y * TILE;
  const dirt = t === T.DIRT;
  rect(ctx, px, py, TILE, TILE, dirt ? look.dirt[v & 1 ? 0 : 1] : look.grass[v & 3]);
  // Speckles and grass blades.
  for (let k = 0; k < 5; k++) {
    const r = hash(i * 7 + k);
    const sx = px + Math.floor(hash(i * 13 + k * 3) * 30);
    const sy = py + Math.floor(r * 30);
    if (dirt) rect(ctx, sx, sy, 2, 2, look.grit[r > 0.5 ? 0 : 1]);
    else {
      ctx.fillStyle = look.blades[r > 0.5 ? 0 : 1];
      ctx.fillRect(sx, sy, map.season === 'winter' ? 3 : 1, map.season === 'winter' ? 1 : 3);
    }
  }
  if (dirt) return;
  // Soften the border with neighbouring dirt.
  blendEdges(ctx, map, look, x, y, px, py, i);
  if ((v & 31) === 3) {
    // Occasional flowers, or whatever else grows here.
    rect(ctx, px + 8 + (v & 7), py + 10, 2, 2, look.specks[0]);
    rect(ctx, px + 20, py + 18 - (v & 3), 2, 2, look.specks[1]);
  }
  if (map.season === 'winter' && (v & 15) === 5) drawTuft(ctx, px, py, v);
  if (map.season === 'wastes' && (v & 7) === 5) drawCrack(ctx, px, py, i);
}

// Grass that looks out of the snow.
function drawTuft(ctx, px, py, v) {
  const x = px + 9 + (v >> 4);
  ellipse(ctx, x + 2, py + 21, 6, 3, '#b7c2a4');
  ctx.strokeStyle = '#7d8c55';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const [dx, lean] of [[-2, -2], [1, 0], [4, 2]]) {
    ctx.moveTo(x + dx, py + 22);
    ctx.lineTo(x + dx + lean, py + 16);
  }
  ctx.stroke();
}

// Dry ground breaks up.
function drawCrack(ctx, px, py, i) {
  const at = (k) => 3 + hash(i * 19 + k) * 26;
  ctx.strokeStyle = 'rgba(48,26,18,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(px + at(0), py + 2);
  ctx.lineTo(px + at(1), py + 12);
  ctx.lineTo(px + at(2), py + 20);
  ctx.lineTo(px + at(3), py + 30);
  ctx.moveTo(px + at(1), py + 12);
  ctx.lineTo(px + at(4), py + 15);
  ctx.stroke();
}

/** What stands on a tile: stumps and rocks. */
export function drawTileProp(ctx, map, x, y) {
  const i = y * map.w + x;
  const t = map.tiles[i];
  const px = x * TILE;
  const py = y * TILE;
  const look = lookOf(map);
  if (t === T.STUMP) {
    const [bark, top, ring] = look.stump;
    ellipse(ctx, px + 16, py + 20, 7, 4, 'rgba(0,0,0,0.25)');
    ellipse(ctx, px + 16, py + 17, 6, 4, bark);
    ellipse(ctx, px + 16, py + 16, 5, 3, top);
    ctx.strokeStyle = ring;
    ctx.beginPath();
    ctx.ellipse(px + 16, py + 16, 2.5, 1.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (t === T.ROCK) {
    drawRock(ctx, px, py, i, look.rock);
  }
}

function blendEdges(ctx, map, look, x, y, px, py, i) {
  const nb = [
    [0, -1, px, py, TILE, 4],
    [0, 1, px, py + TILE - 4, TILE, 4],
    [-1, 0, px, py, 4, TILE],
    [1, 0, px + TILE - 4, py, 4, TILE],
  ];
  for (const [dx, dy, rx, ry, rw, rh] of nb) {
    if (map.get(x + dx, y + dy) !== T.DIRT) continue;
    for (let k = 0; k < 6; k++) {
      const a = hash(i * 31 + k * 5 + dx * 3 + dy * 11);
      const b = hash(i * 17 + k * 7 + dx * 5 + dy * 13);
      rect(ctx, rx + a * (rw - 3), ry + b * (rh - 2), 3, 3, look.dirt[1]);
    }
  }
}

function drawRock(ctx, px, py, i, [front, top, side, pebble]) {
  const r = hash(i);
  ellipse(ctx, px + 16, py + 24, 14, 6, 'rgba(0,0,0,0.3)');
  poly(ctx, [px + 3, py + 25, px + 6, py + 10, px + 14, py + 4, px + 25, py + 7, px + 30, py + 18, px + 27, py + 26], front);
  poly(ctx, [px + 6, py + 10, px + 14, py + 4, px + 25, py + 7, px + 18, py + 13], top);
  poly(ctx, [px + 18, py + 13, px + 25, py + 7, px + 30, py + 18, px + 22, py + 20], side);
  if (r > 0.5) poly(ctx, [px + 1, py + 30, px + 4, py + 22, px + 11, py + 22, px + 12, py + 30], pebble);
}

// Trees are drawn in a second pass so their canopies may overlap neighbours.
export function drawTree(ctx, map, x, y) {
  const i = y * map.w + x;
  const px = x * TILE + 16 + (hash(i * 3) - 0.5) * 6;
  const py = y * TILE + 16 + (hash(i * 5) - 0.5) * 4;
  const kind = hash(i * 11);
  ellipse(ctx, px + 3, py + 12, 12, 5, 'rgba(0,0,0,0.28)');
  (TREES[map.season] || TREES.summer)(ctx, px, py, kind, i);
}

function drawPine(ctx, px, py, [low, shade, mid, light]) {
  poly(ctx, [px, py - 16, px + 12, py + 6, px - 12, py + 6], low);
  poly(ctx, [px, py - 16, px + 12, py + 6, px, py + 6], shade);
  poly(ctx, [px, py - 10, px + 9, py - 1, px - 9, py - 1], mid);
  poly(ctx, [px, py - 10, px - 9, py - 1, px - 2, py - 1], light);
}

const TREES = {
  summer(ctx, px, py, kind) {
    rect(ctx, px - 2, py + 4, 4, 9, '#5a3d22');
    if (kind > 0.55) return drawPine(ctx, px, py, ['#24502a', '#1c4122', '#2f6634', '#3b7a3e']);
    ellipse(ctx, px, py + 1, 13, 11, '#2b5a1f');
    ellipse(ctx, px - 4, py - 3, 9, 8, '#3a7228');
    ellipse(ctx, px + 5, py - 4, 8, 7, '#356a25');
    ellipse(ctx, px - 2, py - 8, 7, 6, '#4a8a32');
    ellipse(ctx, px - 4, py - 9, 3, 2, '#62a544');
  },

  // Firs under snow, and here and there a bare tree.
  winter(ctx, px, py, kind) {
    if (kind < 0.16) return drawBare(ctx, px, py, '#5b4a3f', '#e8eff5');
    rect(ctx, px - 2, py + 4, 4, 9, '#4e3826');
    drawPine(ctx, px, py, ['#2c5148', '#223f3a', '#386355', '#467665']);
    // Snow lies on the shoulders of each layer.
    poly(ctx, [px, py - 17, px + 5, py - 8, px + 1, py - 10, px - 2, py - 7, px - 5, py - 8], '#f3f8fb');
    poly(ctx, [px - 9, py - 1, px - 4, py - 6, px - 1, py - 2, px - 5, py + 1], '#e4edf4');
    poly(ctx, [px + 9, py - 1, px + 5, py - 5, px + 2, py - 1, px + 6, py + 1], '#c8d6e2');
    poly(ctx, [px - 12, py + 6, px - 8, py - 1, px - 3, py + 4, px - 7, py + 7], '#eaf1f6');
    poly(ctx, [px + 12, py + 6, px + 8, py - 1, px + 4, py + 5, px + 8, py + 7], '#c3d2df');
  },

  // Dead wood, and mushrooms as tall as houses.
  wastes(ctx, px, py, kind, i) {
    if (kind < 0.42) {
      const cap = hash(i * 23) > 0.5 ? ['#7a3350', '#95415f', '#c98a8f'] : ['#8a5a2c', '#a87038', '#dcb576'];
      rect(ctx, px - 3, py - 3, 6, 15, '#b8a282');
      rect(ctx, px + 1, py - 3, 2, 15, '#94805f');
      ellipse(ctx, px, py - 3, 13, 7, cap[0]);
      ellipse(ctx, px - 1, py - 6, 11, 6, cap[1]);
      for (const [dx, dy, r] of [[-6, -6, 2], [1, -9, 2.4], [6, -5, 1.7]]) ellipse(ctx, px + dx, py + dy, r, r * 0.7, cap[2]);
      return;
    }
    drawBare(ctx, px, py, kind > 0.75 ? '#3b2d2a' : '#4a3730', kind > 0.75 ? '#5b4740' : '#6d5446');
  },
};

function drawBare(ctx, px, py, bark, light) {
  ctx.lineCap = 'round';
  const line = (color, width, list, off) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const [x0, y0, x1, y1] of list) {
      ctx.moveTo(px + x0 + off, py + y0 + off);
      ctx.lineTo(px + x1 + off, py + y1 + off);
    }
    ctx.stroke();
  };
  const boughs = [[0, 2, -8, -7], [0, -2, 8, -9], [0, -6, -4, -15], [0, -7, 4, -16]];
  const twigs = [[-8, -7, -12, -8], [-8, -7, -9, -13], [8, -9, 12, -10], [8, -9, 8, -15], [-4, -3, -10, -1], [4, -5, 10, -3]];
  line(bark, 5, [[0, 12, 0, 1]], 0);
  line(bark, 3, [[0, 2, 0, -8], ...boughs], 0);
  line(bark, 1.5, twigs, 0);
  line(light, 1, boughs, -1);
  ctx.lineCap = 'butt';
  ctx.lineWidth = 1;
}
