// Harbor, glasshouse, moth loft and reed pump of the elves for the classic
// view. All of them are 3x3 tiles; S is that size in pixels.

import { hash, ellipse, poly, rect, shadowBox } from './sprite-kit.js';
import { drawPier } from './sprites-works.js';
import {
  BLOSSOM, CREAM, CREAM_DARK, LEAF, LEAF_DARK, LEAF_LIGHT, SILVER, SILVER_DARK, SILVER_LIGHT, WOOD, WOOD_DARK, WOOD_LIGHT,
  blossom, inked, leaf, puffball, shine, strand,
} from './sprites-elf.js';
import { acorn } from './sprites-elf-air.js';
import { archDoor, cobbles, crown, lamp, leafBanner, petals, porthole, trunk } from './sprites-elf-town.js';

const TAU = Math.PI * 2;
const WARM = '255,206,112';

function jar(ctx, x, y, tc) {
  ellipse(ctx, x + 1, y, 5.4, 2, 'rgba(0,0,0,0.3)');
  ctx.save();
  ctx.translate(x, y);
  inked(ctx, 'M-3 0 C-6.4 -4 -6 -10 -2.4 -12.4 L2.4 -12.4 C6 -10 6.4 -4 3 0Z', '#b0623a', '#5e2f18');
  inked(ctx, 'M-2.6 -1 C-5 -4 -4.8 -9.4 -2 -11.6 L-0.6 -11.6 C-2.8 -9 -2.8 -4 -1.2 -1Z', '#dc9a68');
  rect(ctx, -5, -8, 10, 2.4, tc.main);
  ellipse(ctx, 0, -12.6, 3, 1.3, '#efe2bd');
  ctx.restore();
}

// Pennants in the color of the side on a sagging line.
function bunting(ctx, x0, y0, x1, y1, sag, n, tc) {
  const at = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(Math.PI * t) * sag];
  const pts = [];
  for (let k = 0; k <= 10; k++) pts.push(...at(k / 10));
  strand(ctx, pts, 1, CREAM_DARK);
  for (let k = 0; k < n; k++) {
    const [x, y] = at((k + 0.5) / n);
    poly(ctx, [x - 2.8, y, x + 2.8, y, x, y + 7], k % 2 ? CREAM : tc.main);
  }
}

// ---------------------------------------------------------------------------
// The Willow Dock

function willowDock(ctx, S, tc) {
  drawPier(ctx, S, 'elf');
  // The willow stands at the back and lets everything hang.
  const curtain = (list) => {
    for (const [x, y, l, c] of list) {
      strand(ctx, [x, y, x + 1.5, y + l * 0.5, x + 0.5, y + l], 1.2, LEAF_DARK);
      for (let k = 0; k < l / 4.4; k++) {
        const ly = y + 2 + k * 4.4;
        leaf(ctx, x + 1, ly, x + (k % 2 ? 4.6 : -3), ly + 5, 1.4, c);
      }
    }
  };
  trunk(ctx, 'M52 48 C58 34 55 18 60 0 C62 -8 58 -14 54 -20 L74 -20 C70 -8 71 2 70 12 C70 28 70 38 78 48Z', 50, 78, -20, 48, 4, 6);
  crown(ctx, 63, -19, 28, 10, 3);
  curtain([
    [34, -17, 34, LEAF], [38, -13, 44, LEAF_LIGHT], [43, -10, 30, '#86b050'], [48, -9, 38, LEAF_LIGHT], [53, -8, 20, LEAF], [58, -8, 27, LEAF_LIGHT],
    [66, -8, 24, '#86b050'], [71, -8, 18, LEAF_LIGHT], [76, -9, 36, LEAF], [81, -10, 30, LEAF_LIGHT], [86, -13, 48, '#86b050'], [90, -17, 42, LEAF_LIGHT],
  ]);
  // The boatwright's hut.
  ellipse(ctx, 22, 51, 18, 4, 'rgba(40,24,8,0.4)');
  inked(ctx, 'M7 22 L37 22 L39 50 Q22 54 5 50Z', '#e2cf9f', '#8a6a44', 1.2);
  inked(ctx, 'M27 22 L37 22 L39 50 Q33 52 28 52Z', '#bea672');
  archDoor(ctx, 22, 51, 12, 19);
  porthole(ctx, 10.6, 35, 2.4);
  petals(ctx, 22, -14, 48, 38, tc, 5);
  strand(ctx, [22, -14, 22, -28], 1.6, WOOD_DARK);
  leaf(ctx, 22, -25, 36, -23, 3.4, tc.dark, null, 0.4);
  leaf(ctx, 22, -25.6, 35, -24, 2.6, tc.main, tc.light, 0.4);
  // A leaf on the stocks: the bottom is on, above it the ribs still show.
  rect(ctx, 44, 75, 50, 4, 'rgba(0,0,0,0.3)');
  for (const x of [54, 68, 82]) poly(ctx, [x - 5, 80, x, 68, x + 5, 80], WOOD_DARK);
  poly(ctx, [45, 50, 91, 48, 86, 64, 52, 66], '#33261a');
  for (let k = 0; k < 7; k++) {
    const x = 49 + k * 6.4;
    strand(ctx, [x + (3 - k) * 0.8, 68, x, 58, x - (3 - k) * 0.6, 45 + (k % 2) * 2], 3.2, WOOD_DARK);
    strand(ctx, [x + (3 - k) * 0.8, 68, x, 58, x - (3 - k) * 0.6, 45 + (k % 2) * 2], 1.8, '#dcb984');
  }
  inked(ctx, 'M43 55 C47 68 55 76 68 76 C81 76 89 68 92 53 C84 59 76 61.6 67 61.6 C57 61.6 50 59.4 43 55Z', '#5d8a3a', '#35522a', 1.6);
  inked(ctx, 'M43 55 C50 59.4 57 61.6 67 61.6 C76 61.6 84 59 92 53 L90.8 57.6 C83 63 76 65.4 67 65.4 C57 65.4 50 63.4 44.6 60Z', tc.main);
  strand(ctx, [50, 66, 67, 70, 86, 64.6], 1.2, LEAF_LIGHT);
  for (const x of [56, 64, 72, 80]) strand(ctx, [x, 66.6, x + 2, 73], 0.9, LEAF_LIGHT);
  strand(ctx, [91.4, 54, 93.4, 42, 90, 36, 86.6, 39, 88.6, 42], 2.8, '#35522a');
  strand(ctx, [91.4, 54, 93.4, 42, 90, 36, 86.6, 39, 88.6, 42], 1.4, LEAF_LIGHT);
  // A pot of paint, a mallet, and light to work by.
  jar(ctx, 10, 72, tc);
  jar(ctx, 21, 76, tc);
  strand(ctx, [31, 76, 37, 68], 1.6, WOOD_LIGHT);
  rect(ctx, 33.4, 63.6, 7, 4.4, WOOD_DARK);
  bunting(ctx, 42, 20, 88, 18, 9, 7, tc);
  lamp(ctx, 49, 2, 5, 3);
  lamp(ctx, 80, 2, 5, 3);
}

// ---------------------------------------------------------------------------
// The Glasshouse

function glasshouse(ctx, S, tc) {
  shadowBox(ctx, S);
  // A little chimney for the still at the back.
  strand(ctx, [79, 20, 80, 0, 77, -14, 79, -26], 9, '#4f4a43');
  strand(ctx, [78.4, 20, 79.4, 0, 76.4, -14, 78.4, -26], 6.4, '#a8a193');
  ellipse(ctx, 79, -27, 6, 2.6, '#4f4a43');
  ellipse(ctx, 79, -27.4, 4, 1.6, '#1f1c1a');
  // The vault of glass, warm from inside.
  const vault = 'M7 78 L7 30 C8 4 26 -14 48 -16 C70 -14 88 4 89 30 L89 78Z';
  shine(ctx, 48, 34, 54, WARM, 0.7);
  inked(ctx, vault, '#f3cf82', SILVER_DARK, 3);
  ctx.save();
  ctx.clip(new Path2D(vault));
  ellipse(ctx, 48, 52, 38, 40, '#ffe6a8');
  ellipse(ctx, 48, 58, 24, 26, '#fff6d8');
  // Ferns, and what they grow here.
  for (const [x, y, d] of [[12, 74, 1], [84, 74, -1], [47, 58, 1], [52, 60, -1], [30, 40, 1]]) {
    for (let k = 0; k < 5; k++) {
      const a = -1.57 + (k - 2) * 0.46 + d * 0.12;
      leaf(ctx, x, y, x + Math.cos(a) * 20, y + Math.sin(a) * 19, 2.6, k % 2 ? LEAF : '#557f36', LEAF_DARK);
    }
  }
  acorn(ctx, 23, 60, 13.4, -0.14);
  puffball(ctx, 74, 78, 14, 0, 0);
  // Panes: green in the shade, white where the sky is in them.
  rect(ctx, 66, -20, 30, 100, 'rgba(70,130,130,0.2)');
  inked(ctx, 'M10 40 C12 12 26 -6 44 -10 L36 0 C24 8 18 22 17 44Z', 'rgba(255,255,255,0.5)');
  inked(ctx, 'M52 -10 C62 -6 70 0 76 10 L70 12 C64 4 58 0 51 -2Z', 'rgba(255,255,255,0.34)');
  ctx.restore();
  // Ribs of silver, spreading like the veins of a leaf.
  for (const [d, w] of [
    ['M48 -16 L48 78', 2.6],
    ['M48 -14 C38 -4 32 12 31 30 L31 78', 2], ['M48 -14 C58 -4 64 12 65 30 L65 78', 2],
    ['M40 -14 C24 -2 18 14 17 30 L17 78', 1.6], ['M56 -14 C72 -2 78 14 79 30 L79 78', 1.6],
    ['M8 30 L88 30', 2.2], ['M12 11 Q48 18 84 11', 1.6], ['M24 -5 Q48 0 72 -5', 1.4], ['M7 54 L89 54', 1.6],
  ]) {
    inked(ctx, d, null, SILVER_DARK, w + 0.8);
    inked(ctx, d, null, SILVER_LIGHT, w * 0.55);
  }
  inked(ctx, vault, null, SILVER_DARK, 4.4);
  inked(ctx, vault, null, SILVER, 2.4);
  // Petals of cloth along the eaves keep the sun off the seedlings.
  for (let k = 0; k < 9; k++) {
    const x = 5 + k * 9.6;
    ctx.fillStyle = k > 5 ? tc.dark : k % 2 ? tc.dark : tc.main;
    ctx.beginPath();
    ctx.moveTo(x, 28);
    ctx.lineTo(x + 9.6, 28);
    ctx.bezierCurveTo(x + 11, 35, x + 9, 41, x + 4.8, 43);
    ctx.bezierCurveTo(x + 0.6, 41, x - 1.4, 35, x, 28);
    ctx.fill();
    strand(ctx, [x + 4.8, 30, x + 4.8, 40], 0.9, tc.light);
  }
  rect(ctx, 4, 26, 88, 3, WOOD_LIGHT);
  rect(ctx, 4, 28.4, 88, 1.2, WOOD_DARK);
  // A spray of silver leaves on the ridge, and the flag.
  for (const [dx, dy] of [[-11, -5], [11, -5], [-7, -11], [7, -11]]) leaf(ctx, 48, -15, 48 + dx, -15 + dy, 2.6, SILVER_LIGHT, SILVER_DARK);
  strand(ctx, [48, -16, 48, -39], 1.8, WOOD_DARK);
  leaf(ctx, 48, -35, 64, -33, 4, tc.dark, null, 0.4);
  leaf(ctx, 48, -35.6, 63, -34, 3.2, tc.main, tc.light, 0.4);
  // Plinth and double door.
  cobbles(ctx, 3, 93, 77, 11, 5);
  archDoor(ctx, 48, 88, 19, 33, true);
  // Flower pots by the door, and a pile of acorns to carry off.
  for (const [x, c] of [[32, BLOSSOM], [64, '#c9b0ec']]) {
    poly(ctx, [x - 4, 84, x + 4, 84, x + 3, 91, x - 3, 91], '#b0623a', '#5e2f18');
    for (const [dx, dy] of [[-3, -3], [2.6, -2.6], [0, -6]]) blossom(ctx, x + dx, 83 + dy, 2.8, c);
  }
  for (const [x, y, a] of [[80, 88, 0.3], [89, 89, -0.4], [85, 81, 0.1]]) acorn(ctx, x, y, 5, a);
}

// ---------------------------------------------------------------------------
// The Moth Loft

function cocoon(ctx, x, y, cord, r) {
  rect(ctx, x - 0.4, y, 0.8, cord, CREAM);
  ctx.save();
  ctx.translate(x, y + cord);
  ctx.scale(r / 5, r / 5);
  inked(ctx, 'M0 0 C5 2 5.4 9 0 15 C-5.4 9 -5 2 0 0Z', '#efe3c6', '#8d7a5e', 1.2);
  for (const d of ['M-3 3.6 Q0 5.6 3.4 3', 'M-4 7 Q0 9.4 4.2 6.4', 'M-3 10.4 Q0 12.4 3 10']) inked(ctx, d, null, '#b8a27a', 1.1);
  ellipse(ctx, -1.6, 4.6, 1, 2.4, 'rgba(255,255,255,0.8)');
  ctx.restore();
}

// Asleep on the bark, with its wings spread.
function sleeper(ctx, x, y, tc) {
  for (const d of [-1, 1]) {
    ellipse(ctx, x + d * 8.6, y - 2, 8.4, 6.6, '#75583a');
    ellipse(ctx, x + d * 8.4, y - 2.2, 7.2, 5.4, CREAM);
    ellipse(ctx, x + d * 6, y + 6, 6, 5, '#75583a');
    ellipse(ctx, x + d * 5.8, y + 5.6, 4.8, 3.8, CREAM);
    ellipse(ctx, x + d * 9.4, y - 2.2, 3.6, 3.2, tc.main);
    ellipse(ctx, x + d * 9.4, y - 2.2, 1.6, 1.5, '#1d1712');
    strand(ctx, [x + d, y - 7, x + d * 5, y - 12, x + d * 8, y - 11], 1, '#75583a');
  }
  ellipse(ctx, x, y + 1.6, 2.8, 7.6, '#75583a');
  ellipse(ctx, x, y - 3, 3.2, 3.6, '#fdf6e4');
}

function mothLoft(ctx, S, tc) {
  shadowBox(ctx, S);
  ellipse(ctx, 48, 85, 40, 9, 'rgba(30,24,12,0.3)');
  cobbles(ctx, 16, 80, 80, 10, 7);
  // Boughs that carry the cocoons.
  for (const d of [-1, 1]) {
    strand(ctx, [48 + d * 8, 12, 48 + d * 24, 4, 48 + d * 38, -4], 6, '#74502e');
    strand(ctx, [48 + d * 8, 11, 48 + d * 24, 3, 48 + d * 38, -5], 3.4, d < 0 ? '#cba46a' : '#a87c4c');
  }
  // Bare as a mast up to the light.
  trunk(ctx, 'M22 86 C32 76 33 56 34 40 C35 14 37 -8 39 -26 L57 -26 C59 -8 61 14 62 40 C63 56 64 76 74 86 Q48 93 22 86Z', 26, 72, -26, 90, 6, 9);
  for (const [x, y, l] of [[12, 0, 9], [25, 4, 5], [71, 4, 9], [84, 0, 6]]) cocoon(ctx, x, y, l, 5.6);
  crown(ctx, 11, -6, 11, 5, 2);
  crown(ctx, 85, -6, 11, 5, 4);
  // A skirt of petals over the entrance.
  petals(ctx, 48, 28, 82, 36, tc, 7);
  trunk(ctx, 'M34 38 C35 14 37 -8 39 -26 L57 -26 C59 -8 61 14 62 38 Q48 43 34 38Z', 32, 64, -26, 40, 6, 6);
  // Round openings with a plank to land on.
  for (const [x, y, d] of [[44, 24, -1], [53, 2, 1]]) {
    shine(ctx, x, y, 14, WARM, 0.8);
    ellipse(ctx, x, y, 8, 8.4, WOOD_DARK);
    ellipse(ctx, x, y, 6.4, 6.8, '#3a2412');
    ellipse(ctx, x, y + 2, 4.6, 4.4, '#ffc85c');
    ellipse(ctx, x, y + 3, 2.8, 2.6, '#fff0bf');
    poly(ctx, [x - 7, y + 7, x + 7, y + 7, x + d * 30, y + 9, x + d * 30, y + 12, x - 7, y + 11], WOOD_LIGHT, WOOD_DARK);
    poly(ctx, [x + d * 18, y + 7.4, x + d * 27, y + 8.6, x + d * 26, y + 20, x + d * 22, y + 16, x + d * 18, y + 19], tc.main);
    strand(ctx, [x + d * 4, y + 22, x + d * 20, y + 11.6], 2, WOOD_DARK);
  }
  sleeper(ctx, 28, 66, tc);
  archDoor(ctx, 50, 88, 15, 23);
  leafBanner(ctx, 68, 66, 8, 16, tc);
  // The great lantern that calls them all home.
  ctx.save();
  ctx.translate(0, 4);
  shine(ctx, 48, -36, 23, WARM, 1.2);
  for (const d of [-1, 1]) strand(ctx, [48 + d * 7, -22, 48 + d * 16, -28, 48 + d * 16.6, -40, 48 + d * 9, -50], 3, WOOD_DARK);
  ellipse(ctx, 48, -36, 15, 15, '#d98f28');
  ellipse(ctx, 48, -36, 13.4, 13.4, '#ffc85c');
  ellipse(ctx, 46.6, -37.4, 9, 9, '#fff0b8');
  ellipse(ctx, 45, -39, 4.6, 4.6, '#ffffff');
  for (const k of [-1, 0, 1]) {
    ctx.strokeStyle = 'rgba(150,88,20,0.6)';
    ctx.beginPath();
    ctx.ellipse(48, -36, Math.abs(k) * 8 + 0.1, 14, 0, 0, TAU);
    ctx.stroke();
  }
  rect(ctx, 40, -25, 16, 3.4, WOOD_DARK);
  petals(ctx, 48, -55, 30, 13, tc, 5);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The Reed Pump

// Hollow reeds: middle, foot, top, half width, and how far the inner one rises and when.
const REEDS = [[50, 56, 4, 4, 13, 0], [73, 56, 0, 4, 13, 2.1], [61, 60, -20, 5.4, 20, 4.2]];

function reed(ctx, x, y0, y1, r, light = '#b9c56a', main = '#8fa14a', dark = '#566a2c') {
  rect(ctx, x - r, y1, r * 2, y0 - y1, dark);
  rect(ctx, x - r + 0.8, y1, r * 2 - 1.6, y0 - y1, main);
  rect(ctx, x - r + 1.2, y1, r * 0.6, y0 - y1, light);
  for (let y = y0 - 13; y > y1 + 6; y -= 15) {
    rect(ctx, x - r - 0.8, y, r * 2 + 1.6, 2.2, dark);
    rect(ctx, x - r - 0.4, y - 0.4, r * 2 + 0.8, 1, light);
  }
}

/**
 * The inner reeds at the moment `time`, which are what pumps, with (x, y) the
 * corner of the platform. Without a time they are all the way down.
 */
export function drawPump(ctx, x, y, tc, time) {
  ctx.save();
  ctx.translate(x, y);
  for (const [rx, , top, r, rise, phase] of REEDS) {
    const up = 7 + (time === undefined ? 0 : rise * (0.5 + 0.5 * Math.sin(time * 1.9 + phase)));
    const w = r * 0.62;
    rect(ctx, rx - w, top - up, w * 2, up + 1, '#6c5a26');
    rect(ctx, rx - w + 0.6, top - up, w * 2 - 1.2, up + 1, '#d9cf86');
    // A tuft on its tip, and a ribbon that goes up and down with it.
    for (const d of [-1, 0, 1]) leaf(ctx, rx, top - up + 1, rx + d * 5, top - up - 9 + Math.abs(d) * 3, 1.7, d ? LEAF : LEAF_LIGHT);
    rect(ctx, rx - w - 0.8, top - up + 1, w * 2 + 1.6, 3, tc.main);
    ctx.strokeStyle = '#566a2c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(rx, top, r, r * 0.4, 0, 0, Math.PI);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  ctx.restore();
}

function reedPump(ctx, S, tc) {
  drawPier(ctx, S, 'elf');
  // A hut for whoever counts the jars.
  ellipse(ctx, 21, 49, 17, 4, 'rgba(40,24,8,0.4)');
  inked(ctx, 'M8 22 L34 22 L36 48 Q21 52 6 48Z', '#e2cf9f', '#8a6a44', 1.2);
  inked(ctx, 'M25 22 L34 22 L36 48 Q30 50 26 50Z', '#bea672');
  archDoor(ctx, 21, 49, 11, 17);
  petals(ctx, 21, -10, 42, 34, tc, 5);
  // Thin reeds behind, then the three that pump.
  ellipse(ctx, 62, 60, 26, 9, 'rgba(6,20,36,0.6)');
  for (const [x, y0, y1, r] of [[44, 54, 12, 2.6], [56, 52, -8, 3], [67, 52, -12, 3], [80, 54, 10, 2.6]]) {
    reed(ctx, x, y0, y1, r, '#a3b45a', '#7a8d40', '#4c5e28');
    for (const d of [-1, 1]) leaf(ctx, x, y1 + 8, x + d * 9, y1 - 6, 1.8, d < 0 ? LEAF_LIGHT : LEAF);
  }
  for (const [x, foot, top, r] of REEDS) {
    reed(ctx, x, foot, top, r);
    ellipse(ctx, x, top, r + 0.6, r * 0.4 + 0.6, '#566a2c');
    ellipse(ctx, x, top, r - 0.4, r * 0.4 - 0.2, '#1f2412');
  }
  // Lashed together in the color of the side.
  for (const [y, h] of [[14, 6], [38, 7]]) {
    poly(ctx, [42, y, 82, y, 82, y + h, 62, y + h + 3, 42, y + h], tc.main);
    poly(ctx, [66, y, 82, y, 82, y + h, 66, y + h + 2.4], tc.dark);
    strand(ctx, [42, y + 1, 82, y + 1], 1, tc.light);
  }
  drawPump(ctx, 0, 0, tc);
  // A spout, and the jar under it.
  strand(ctx, [55, 50, 46, 53, 43, 58], 4.4, '#566a2c');
  strand(ctx, [55, 49.6, 46, 52.6, 43, 58], 2.4, '#b9c56a');
  ellipse(ctx, 43, 60.6, 1.3, 2.2, '#17131a');
  for (const [x, y] of [[43, 76], [31, 71], [20, 77], [82, 77], [70, 78]]) jar(ctx, x, y, tc);
  // The lantern on its bent pole.
  strand(ctx, [90, 74, 91, 30, 88, 4, 80, 0], 3, WOOD_DARK);
  strand(ctx, [89.6, 74, 90.6, 30, 87.6, 4, 80, -0.4], 1.4, WOOD);
  lamp(ctx, 82, 1, 4, 3.4);
  for (let k = 0; k < 3; k++) ellipse(ctx, 57 + k * 9, 66 + hash(k) * 3, 3, 1.2, 'rgba(20,14,24,0.6)');
}

export const ELF_WORKS = { shipyard: willowDock, foundry: glasshouse, roost: mothLoft, oilplatform: reedPump };
