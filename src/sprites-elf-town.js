// The buildings of the elves for the classic view, and what they are made of.
// The origin is the upper left corner of the footprint, S its size in pixels.

import { hash, ellipse, poly, rect, shade, shadowBox } from './sprite-kit.js';
import {
  BLOSSOM, CREAM, CREAM_DARK, LEAF, LEAF_DARK, LEAF_LIGHT, SILVER, SILVER_DARK, SILVER_LIGHT, THISTLE, WOOD, WOOD_DARK, WOOD_LIGHT,
  blossom, inked, leaf, shine, strand,
} from './sprites-elf.js';

const TAU = Math.PI * 2;
const OAK = '#a87c4c';
const OAK_LIGHT = '#cba46a';
const OAK_DARK = '#74502e';
const WARM = '255,206,112';
const MOON = '176,232,255';

// ---------------------------------------------------------------------------
// Parts

/** Living wood with its bark, in the outline `d` that reaches from x0 to x1 and y0 to y1. */
export function trunk(ctx, d, x0, x1, y0, y1, seed = 1, n = 9) {
  inked(ctx, d, OAK, OAK_DARK, 1.6);
  ctx.save();
  ctx.clip(new Path2D(d));
  const w = x1 - x0;
  const h = y1 - y0;
  rect(ctx, x0 + w * 0.66, y0, w * 0.34, h, 'rgba(66,40,18,0.26)');
  rect(ctx, x0 + w * 0.84, y0, w * 0.16, h, 'rgba(66,40,18,0.26)');
  rect(ctx, x0, y0, w * 0.2, h, 'rgba(255,226,166,0.2)');
  for (let k = 0; k < n; k++) {
    // Furrows spread towards the foot, like the tree.
    const f = (k + 0.3 + hash(k * 7 + seed) * 0.5) / n;
    const mid = (x0 + x1) / 2;
    const top = mid + (x0 + w * f - mid) * 0.6;
    const low = x0 + w * f;
    const from = y0 + h * hash(k * 5 + seed) * 0.4;
    const to = y1 - h * hash(k * 11 + seed) * 0.3;
    strand(ctx, [top, from, (top + low) / 2 + (hash(k + seed) - 0.5) * 5, (from + to) / 2, low, to], 1.1 + hash(k * 3) * 0.9, k % 3 ? 'rgba(84,54,26,0.5)' : 'rgba(255,224,164,0.45)');
  }
  ctx.restore();
}

/** Roots that hold on to the ground, from the trunk at `y0` out to `y1`. */
function roots(ctx, list) {
  for (const [x0, y0, x1, y1, w] of list) {
    poly(ctx, [x0 - w, y0, x0 + w, y0, x1 + (x1 > x0 ? 2 : -2), y1, x1 - (x1 > x0 ? 3 : -3), y1 + 1.5], x1 > x0 ? OAK_DARK : '#93693d');
    strand(ctx, [x0, y0 + 2, x1, y1], 1, x1 > x0 ? OAK : OAK_LIGHT);
  }
}

/** Field stones along the foot of a house. */
export function cobbles(ctx, x0, x1, y, h, seed = 3) {
  rect(ctx, x0, y, x1 - x0, h, '#6d675e');
  let x = x0;
  for (let k = 0; x < x1 - 2; k++) {
    const w = Math.min(x1 - x, 6 + hash(k * 7 + seed) * 5);
    ctx.fillStyle = shade('#9c968a', (hash(k * 5 + seed) - 0.5) * 0.24);
    ctx.beginPath();
    ctx.roundRect(x + 0.4, y + hash(k * 3 + seed) * 1.4, w - 0.9, h - 1.2, 2.4);
    ctx.fill();
    rect(ctx, x + 1.6, y + 1.8, w - 4, 1, 'rgba(255,255,255,0.24)');
    x += w;
  }
}

/** A round-topped door, `w` wide, with its sill at (x, y). */
export function archDoor(ctx, x, y, w, h, double = false) {
  const r = w / 2;
  const arch = (grow, fill) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x - r - grow, y);
    ctx.lineTo(x - r - grow, y - h + r);
    ctx.arc(x, y - h + r, r + grow, Math.PI, 0);
    ctx.lineTo(x + r + grow, y);
    ctx.fill();
  };
  arch(3, WOOD_DARK);
  arch(1.8, WOOD_LIGHT);
  arch(0, '#6b4423');
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - r, y - h, w, h);
  ctx.clip();
  for (let k = 1; k < w / 3.4; k++) rect(ctx, x - r + k * 3.4, y - h, 0.8, h, 'rgba(30,16,6,0.4)');
  ctx.restore();
  if (double) {
    rect(ctx, x - 0.8, y - h + 1, 1.6, h - 1, '#2f1c0d');
    for (const d of [-1, 1]) {
      ellipse(ctx, x + d * r * 0.5, y - h * 0.62, r * 0.27, r * 0.3, WOOD_DARK);
      ellipse(ctx, x + d * r * 0.5, y - h * 0.62, r * 0.18, r * 0.21, '#ffe09a');
      ellipse(ctx, x + d * 2.6, y - h * 0.36, 1.1, 1.1, SILVER);
    }
  } else {
    ellipse(ctx, x, y - h * 0.62, r * 0.42, r * 0.42, WOOD_DARK);
    ellipse(ctx, x, y - h * 0.62, r * 0.28, r * 0.28, '#ffe09a');
    ellipse(ctx, x + r * 0.6, y - h * 0.34, 1, 1, SILVER);
  }
}

/** A round window with somebody at home. */
export function porthole(ctx, x, y, r) {
  shine(ctx, x, y, r * 2.4, WARM, 0.8);
  ellipse(ctx, x, y, r + 1.7, r + 1.7, WOOD_DARK);
  ellipse(ctx, x, y, r, r, '#ffc85c');
  ellipse(ctx, x - r * 0.2, y - r * 0.2, r * 0.6, r * 0.6, '#fff0bf');
  rect(ctx, x - 0.5, y - r, 1, r * 2, WOOD_DARK);
  rect(ctx, x - r, y - 0.5, r * 2, 1, WOOD_DARK);
}

/** A lantern on a cord that hangs down from (x, y). */
export function lamp(ctx, x, y, cord = 4, r = 2.6, light = WARM) {
  if (cord) rect(ctx, x - 0.5, y, 1, cord, '#3f2d1a');
  const cy = y + cord + r * 1.2;
  shine(ctx, x, cy, r * 4, light, 1.1);
  ellipse(ctx, x, cy, r, r * 1.2, light === WARM ? '#d98f28' : '#7fb9d6');
  ellipse(ctx, x, cy, r * 0.72, r * 0.9, light === WARM ? '#fff0b8' : '#f2fdff');
  rect(ctx, x - r * 0.7, cy - r * 1.45, r * 1.4, r * 0.55, WOOD_DARK);
}

/**
 * A roof like a flower turned upside down, in the color of the side: `n`
 * petals from the bud at (x, y), `w` wide and `h` high.
 */
export function petals(ctx, x, y, w, h, tc, n = 5) {
  const petal = (t, k, fill, rib) => {
    const pw = (w / n) * 0.66 * k;
    const ax = x + t * w * 0.05;
    const bx = x + t * w * 0.41;
    const by = y + h * (0.86 - 0.26 * t * t) * k;
    const lean = t * w * 0.07;
    ctx.beginPath();
    ctx.moveTo(ax - 1.4, y);
    ctx.bezierCurveTo(ax + t * w * 0.2 - pw * 0.5, y + h * 0.1, bx - pw * 1.12, by - h * 0.36, bx - pw * 0.86, by - h * 0.04);
    ctx.quadraticCurveTo(bx - pw * 0.3 + lean, by + h * 0.13, bx + lean, by + h * 0.16);
    ctx.quadraticCurveTo(bx + pw * 0.3 + lean, by + h * 0.13, bx + pw * 0.86, by - h * 0.04);
    ctx.bezierCurveTo(bx + pw * 1.12, by - h * 0.36, ax + t * w * 0.2 + pw * 0.5, y + h * 0.1, ax + 1.4, y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = 'rgba(12,10,30,0.42)';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (rib) strand(ctx, [ax, y + 2, (ax + bx) / 2 + t * w * 0.03, y + (by - y) * 0.42, bx + lean * 0.6, by], 1.2, rib);
  };
  // Shorter ones behind close the gaps.
  for (let k = 0; k < n - 1; k++) petal(((k + 0.5) / (n - 1)) * 2 - 1, 0.94, tc.dark, null);
  for (let i = 0; i < n; i++) {
    // From the sides to the middle, so that the middle one lies on top.
    const k = i % 2 ? n - 1 - (i >> 1) : i >> 1;
    const t = n === 1 ? 0 : (k / (n - 1)) * 2 - 1;
    petal(t, 1, t > 0.45 ? tc.dark : tc.main, t > 0.45 ? tc.main : tc.light);
  }
  ellipse(ctx, x, y + 0.6, w * 0.055 + 1.2, w * 0.035 + 1.2, '#e0b04a');
  ellipse(ctx, x - 0.6, y, w * 0.03 + 0.6, w * 0.02 + 0.6, '#ffe9a6');
}

/** A banner cut like a leaf that hangs from (x, y). */
export function leafBanner(ctx, x, y, w, h, tc) {
  rect(ctx, x - w * 0.62, y - 1, w * 1.24, 1.8, WOOD_DARK);
  const d = (k) => {
    ctx.beginPath();
    ctx.moveTo(x - w * 0.5 * k, y);
    ctx.bezierCurveTo(x - w * 0.62 * k, y + h * 0.5, x - w * 0.3 * k, y + h * 0.8, x, y + h * (0.94 + 0.06 * k));
    ctx.bezierCurveTo(x + w * 0.3 * k, y + h * 0.8, x + w * 0.62 * k, y + h * 0.5, x + w * 0.5 * k, y);
    ctx.closePath();
  };
  d(1.18);
  ctx.fillStyle = CREAM;
  ctx.fill();
  d(0.9);
  ctx.fillStyle = tc.main;
  ctx.fill();
  ctx.save();
  ctx.clip();
  rect(ctx, x, y, w, h, tc.dark);
  ctx.restore();
  strand(ctx, [x, y + 1, x, y + h * 0.8], 1, CREAM);
  for (const k of [0.3, 0.52]) for (const s of [-1, 1]) strand(ctx, [x, y + h * (k + 0.1), x + s * w * 0.28, y + h * (k - 0.02)], 0.8, CREAM);
}

/** A flat crown of leaves around (x, y). */
export function crown(ctx, x, y, rx, ry, seed = 1) {
  const ringOf = (k, n, rnd, color, dy) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + seed;
      const s = rnd * (0.8 + hash(i * 7 + seed * 3) * 0.5);
      ellipse(ctx, x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k + dy, s * 1.25, s, color);
    }
  };
  const n = Math.round(rx / 2.6) + 4;
  const r = Math.min(ry * 0.62, rx * 0.3);
  ellipse(ctx, x, y + 2, rx, ry, '#36522a');
  ringOf(0.86, n, r, '#36522a', 2.6);
  ellipse(ctx, x, y, rx * 0.95, ry * 0.95, LEAF_DARK);
  ringOf(0.8, n, r, LEAF_DARK, 0);
  ringOf(0.62, n - 2, r, LEAF, -1.4);
  ellipse(ctx, x, y - 1.4, rx * 0.62, ry * 0.62, LEAF);
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + seed;
    const d = Math.sqrt((i + 0.5) / n) * 0.82;
    const lx = x - rx * 0.08 + Math.cos(a) * rx * d;
    const ly = y - ry * 0.16 + Math.sin(a) * ry * d;
    leaf(ctx, lx - 2.6, ly + 1, lx + 2.8, ly - 1.4, 1.2, i % 3 ? LEAF_LIGHT : '#86b050');
  }
}

/** A flag shaped like a leaf on a staff from (x, y) down to `foot`. */
function leafFlag(ctx, x, y, foot, tc, l = 12) {
  strand(ctx, [x, y, x, foot], 1.6, WOOD_DARK);
  leaf(ctx, x, y + 3.6, x + l, y + 5.4, 3.2, tc.dark, null, 0.4);
  leaf(ctx, x, y + 3, x + l - 0.8, y + 4.4, 2.5, tc.main, tc.light, 0.4);
  ellipse(ctx, x, y, 1.4, 1.4, '#e0b04a');
}

const steps = (ctx, list) => {
  for (const [x, y, w] of list) {
    rect(ctx, x, y, w, 3.2, WOOD_LIGHT);
    rect(ctx, x, y + 2.4, w, 1.6, WOOD_DARK);
  }
};

// ---------------------------------------------------------------------------
// The Hollow Oak and the Crown Oak

// Trunk, roots, door and windows, which both share. The upper end is at y = 26.
function oak(ctx, S, tc) {
  shadowBox(ctx, S);
  ellipse(ctx, 64, 112, 58, 12, 'rgba(30,24,12,0.3)');
  // The stair starts behind the trunk on the left.
  steps(ctx, [[14, 100, 14], [15, 92, 13], [18, 84, 12], [21, 76, 11], [24, 68, 11], [28, 60, 10]]);
  strand(ctx, [14, 92, 21, 68, 29, 50], 1.2, CREAM_DARK);
  for (const [x, y] of [[15, 100], [18, 84], [24, 68]]) rect(ctx, x, y - 9, 1.2, 9, WOOD_DARK);
  cobbles(ctx, 12, 116, 108, 13, 4);
  trunk(ctx, 'M20 114 C30 104 32 88 33 72 C34 54 32 40 26 26 L102 26 C96 40 94 54 95 72 C96 88 98 104 108 114 Q64 121 20 114Z', 24, 104, 26, 118, 2, 13);
  roots(ctx, [[30, 98, 8, 118, 6], [44, 106, 34, 121, 6], [98, 98, 121, 118, 6], [84, 106, 94, 121, 6]]);
  cobbles(ctx, 44, 84, 113, 8, 9);
  // Light falls out of the door onto the step.
  shine(ctx, 64, 98, 26, WARM, 0.8);
  archDoor(ctx, 64, 115, 26, 32, true);
  rect(ctx, 49, 114, 30, 3, '#c9c2b2');
  rect(ctx, 46, 117, 36, 3.4, '#a8a193');
  // Ivy leaves over the arch.
  for (const [x, y, a] of [[48, 95, -2.4], [51, 87, -2], [57, 82, -1.8], [64, 80, -1.57], [71, 82, -1.3], [77, 87, -1.1], [80, 95, -0.7]]) leaf(ctx, x, y, x + Math.cos(a) * 7, y + Math.sin(a) * 7, 2, LEAF_LIGHT, LEAF_DARK);
  porthole(ctx, 44, 72, 5.4);
  porthole(ctx, 84, 72, 5.4);
  leafBanner(ctx, 38, 88, 9, 19, tc);
  leafBanner(ctx, 90, 88, 9, 19, tc);
  // The stair comes round again on the right.
  steps(ctx, [[91, 64, 12], [89, 56, 12], [86, 48, 12], [84, 40, 11]]);
  strand(ctx, [102, 56, 97, 36, 93, 30], 1.2, CREAM_DARK);
}

function hollowOak(ctx, S, tc) {
  oak(ctx, S, tc);
  porthole(ctx, 64, 60, 6);
  // Broad boughs, each with its own crown and awning.
  for (const [d, x] of [[-1, 34], [1, 94]]) {
    strand(ctx, [x + d * -6, 44, x + d * 8, 36, x + d * 18, 30], 8, OAK_DARK);
    strand(ctx, [x + d * -6, 43, x + d * 8, 35, x + d * 18, 29], 5.4, d < 0 ? OAK_LIGHT : OAK);
  }
  crown(ctx, 24, 34, 22, 10, 2);
  crown(ctx, 104, 34, 22, 10, 5);
  petals(ctx, 22, 11, 40, 25, tc, 5);
  petals(ctx, 106, 11, 40, 25, tc, 5);
  crown(ctx, 64, 27, 45, 16, 3);
  lamp(ctx, 34, 41, 5, 2.8);
  lamp(ctx, 94, 41, 5, 2.8);
  petals(ctx, 64, -12, 86, 44, tc, 7);
  leafFlag(ctx, 64, -23, -12, tc, 15);
}

// A small round house on a bough, with a petal roof and a lantern under it.
function nestHouse(ctx, x, y, w, tc) {
  const h = w * 0.95;
  poly(ctx, [x - w * 0.42, y - h, x + w * 0.42, y - h, x + w * 0.5, y, x - w * 0.5, y], OAK_LIGHT, OAK_DARK);
  poly(ctx, [x + w * 0.14, y - h, x + w * 0.42, y - h, x + w * 0.5, y, x + w * 0.16, y], OAK);
  ellipse(ctx, x, y, w * 0.62, w * 0.2, WOOD_DARK);
  ellipse(ctx, x, y - 1, w * 0.58, w * 0.17, WOOD_LIGHT);
  porthole(ctx, x, y - h * 0.46, w * 0.15);
  petals(ctx, x, y - h - w * 0.55, w * 1.55, w * 0.8, tc, 5);
  lamp(ctx, x, y + w * 0.1, 2, w * 0.13);
}

function crownOak(ctx, S, tc) {
  // Boughs at the back, then the tree in front of them.
  for (const [x0, y0, x1, y1, x2, y2] of [[50, 6, 34, 0, 26, -12], [78, 6, 94, 0, 102, -12]]) {
    strand(ctx, [x0, y0, x1, y1, x2, y2], 7.4, OAK_DARK);
    strand(ctx, [x0, y0 - 0.8, x1, y1 - 0.8, x2, y2], 5, x1 < 64 ? OAK_LIGHT : OAK);
  }
  crown(ctx, 64, -18, 38, 13, 7);
  nestHouse(ctx, 26, -13, 19, tc);
  nestHouse(ctx, 102, -13, 19, tc);
  oak(ctx, S, tc);
  trunk(ctx, 'M40 30 C48 14 48 0 45 -24 L83 -24 C80 0 80 14 88 30Z', 42, 86, -24, 30, 5, 8);
  // The balcony runs all the way round.
  ellipse(ctx, 64, 34, 46, 12, 'rgba(40,24,10,0.4)');
  ellipse(ctx, 64, 30, 46, 11.6, WOOD_DARK);
  ellipse(ctx, 64, 28, 46, 11, WOOD_LIGHT);
  ellipse(ctx, 64, 26.6, 37, 7.6, OAK_DARK);
  trunk(ctx, 'M42 30 C46 20 47 10 47 0 L81 0 C81 10 82 20 86 30 Q64 35 42 30Z', 42, 86, 0, 32, 8, 7);
  archDoor(ctx, 64, 31, 12, 17);
  for (let k = 0; k <= 12; k++) {
    const a = 0.1 + (k / 12) * (Math.PI - 0.2);
    rect(ctx, 64 + Math.cos(a) * 45 - 0.7, 28 + Math.sin(a) * 10.6 - 8, 1.5, 9, WOOD_DARK);
  }
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(64, 20, 45, 10.8, 0, 0.06, Math.PI - 0.06);
  ctx.stroke();
  ctx.lineWidth = 1;
  // Petal-shaped cloths hang from the rail.
  for (let k = 0; k < 7; k++) {
    const a = 0.34 + (k / 6) * (Math.PI - 0.68);
    const x = 64 + Math.cos(a) * 45;
    const y = 29.4 + Math.sin(a) * 11;
    ctx.fillStyle = k % 2 ? tc.main : a < 1.2 ? tc.dark : tc.main;
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 1);
    ctx.quadraticCurveTo(x - 5, y + 8, x, y + 11);
    ctx.quadraticCurveTo(x + 5, y + 8, x + 6, y - 1);
    ctx.fill();
    strand(ctx, [x, y, x, y + 8], 0.9, tc.light);
  }
  porthole(ctx, 64, 0, 5);
  // Lower boughs with two more houses, and the biggest one on top.
  for (const [x0, y0, x1, y1] of [[44, 14, 14, 17], [84, 14, 114, 17]]) {
    strand(ctx, [x0, y0 + 6, (x0 + x1) / 2, y0 + 8, x1, y1], 6.6, OAK_DARK);
    strand(ctx, [x0, y0 + 5, (x0 + x1) / 2, y0 + 7, x1, y1 - 1], 4.4, x1 < 64 ? OAK_LIGHT : OAK);
  }
  nestHouse(ctx, 14, 17, 18, tc);
  nestHouse(ctx, 114, 17, 18, tc);
  crown(ctx, 64, -27, 30, 9, 4);
  nestHouse(ctx, 64, -27, 22, tc);
  petals(ctx, 64, -66, 50, 27, tc, 7);
  leafFlag(ctx, 64, -79, -66, tc, 18);
  for (const [x, y, r] of [[38, -22, 3.4], [47, -31, 3], [88, -22, 3.4], [80, -31, 3], [31, -14, 2.6], [96, -5, 2.8], [22, 24, 3], [104, 25, 3], [30, 22, 2.6]]) blossom(ctx, x, y, r, x % 2 ? CREAM : BLOSSOM);
}

// ---------------------------------------------------------------------------
// The Berry Garden

function trellis(ctx, x, y, w, color, seed) {
  for (const px of [x, x + w * 0.5, x + w]) rect(ctx, px - 0.7, y - 15, 1.5, 17, WOOD_LIGHT);
  for (const py of [y - 13, y - 7]) rect(ctx, x - 1.5, py, w + 3, 1.3, WOOD_LIGHT);
  for (let k = 0; k < 9; k++) {
    const lx = x + hash(k * 7 + seed) * w;
    const ly = y - 13 + hash(k * 3 + seed) * 12;
    leaf(ctx, lx - 2.4, ly + 1, lx + 3, ly - 1.6, 1.7, k % 3 ? LEAF : LEAF_LIGHT);
  }
  for (let k = 0; k < 8; k++) {
    const bx = x + ((k + 0.4) / 8) * w;
    const by = y - 11 + hash(k * 11 + seed) * 10;
    ellipse(ctx, bx, by, 1.9, 1.9, color);
    ellipse(ctx, bx - 0.6, by - 0.7, 0.6, 0.6, 'rgba(255,255,255,0.8)');
  }
}

function berryGarden(ctx, S, tc) {
  shadowBox(ctx, S);
  // Turned earth on the left with the bushes tied up in rows.
  ctx.fillStyle = '#6d4c2c';
  ctx.beginPath();
  ctx.roundRect(2, 20, 31, 40, 5);
  ctx.fill();
  for (const y of [32, 45, 58]) ellipse(ctx, 17, y - 0.6, 14, 2.4, '#553a20');
  trellis(ctx, 5, 31, 22, '#d23c46', 1);
  trellis(ctx, 5, 44, 22, '#4a63c9', 2);
  trellis(ctx, 5, 57, 22, '#d23c46', 5);
  // A round hut of wattle under a flower turned upside down.
  ellipse(ctx, 45, 57, 16, 4, 'rgba(40,26,12,0.45)');
  inked(ctx, 'M32 30 L58 30 Q61 44 59 57 Q45 61 31 57 Q29 44 32 30Z', '#e2cf9f', '#8a6a44', 1.2);
  inked(ctx, 'M49 30 L58 30 Q61 44 59 57 Q55 58.6 50 59 Q52 44 49 30Z', '#bea672');
  cobbles(ctx, 31, 60, 54, 5, 6);
  archDoor(ctx, 45, 58, 10, 17);
  ellipse(ctx, 35.4, 43, 2.6, 2.6, WOOD_DARK);
  ellipse(ctx, 35.4, 43, 1.7, 1.7, '#ffd76a');
  petals(ctx, 44, 0, 38, 38, tc, 5);
  strand(ctx, [45, 0, 44, -5, 47, -9], 2.4, LEAF_DARK);
  leaf(ctx, 46, -7, 54, -11, 2, LEAF_LIGHT, LEAF_DARK);
  // A basket that is already full.
  poly(ctx, [54, 53, 63, 53, 61.6, 60, 55.4, 60], '#b98a4c', '#7a5426');
  for (const [x, y] of [[56, 52], [58.6, 51], [61, 52]]) ellipse(ctx, x, y, 1.9, 1.8, '#d23c46');
}

// ---------------------------------------------------------------------------
// The Muster Glade

function musterGlade(ctx, S, tc) {
  shadowBox(ctx, S);
  // The yard.
  ellipse(ctx, 48, 80, 45, 13, '#c4a670');
  ellipse(ctx, 46, 79, 38, 9.4, '#d3b780');
  // The hall lies in the shade behind the arches, lit from inside.
  poly(ctx, [8, 34, 88, 34, 88, 72, 8, 72], '#3a2614');
  for (const x of [21, 48, 75]) shine(ctx, x, 58, 15, WARM, 1.2);
  archDoor(ctx, 48, 73, 16, 26, true);
  for (const x of [21, 75]) {
    // Benches and a shield on the wall.
    rect(ctx, x - 8, 65, 16, 2.4, WOOD_LIGHT);
    rect(ctx, x - 7, 67, 2, 5, WOOD);
    rect(ctx, x + 5, 67, 2, 5, WOOD);
    leaf(ctx, x, 44, x, 60, 4.6, SILVER, null, 0.5);
    leaf(ctx, x, 45, x, 59, 3.6, tc.main, CREAM, 0.5);
  }
  // Young trees, planted in a row and bent towards each other.
  const arch = (x0, x1, y0, y1) => {
    const d = `M${x0} ${y1} C${x0} ${y0 + 14} ${x0 + 3} ${y0} ${(x0 + x1) / 2} ${y0} C${x1 - 3} ${y0} ${x1} ${y0 + 14} ${x1} ${y1}`;
    inked(ctx, d, null, WOOD_DARK, 7.4);
    inked(ctx, d, null, OAK, 5);
    ctx.save();
    ctx.translate(-1, -0.4);
    inked(ctx, d, null, OAK_LIGHT, 1.6);
    ctx.restore();
  };
  arch(8, 34, 36, 74);
  arch(62, 88, 36, 74);
  arch(34, 62, 32, 75);
  for (const x of [8, 34, 62, 88]) {
    ellipse(ctx, x, 75, 6, 2.6, '#7c766b');
    ellipse(ctx, x - 1, 74.4, 4, 1.7, '#a8a193');
  }
  // One leaf as long as the hall is its roof.
  const roof = 'M-1 30 C8 6 34 -14 56 -12 C74 -10 86 2 94.6 24 C84 34 66 38 46 38 C26 38 10 36 -1 30Z';
  inked(ctx, roof, tc.main, WOOD_DARK, 2);
  ctx.save();
  ctx.clip(new Path2D(roof));
  inked(ctx, 'M-1 30 C24 16 62 8 98 24 L98 44 L-1 44Z', tc.dark);
  for (let k = 0; k < 7; k++) {
    const x = 10 + k * 12.4;
    const y = 25 - Math.sin((k + 1) * 0.42) * 10;
    strand(ctx, [x, y, x + 9, y - 14, x + 15, y - 26], 1.2, tc.light);
    strand(ctx, [x, y, x + 5, y + 10, x + 7, y + 20], 1.2, tc.main);
  }
  ctx.restore();
  inked(ctx, 'M-1 30 C24 16 62 8 94 23.4', null, CREAM, 2.6);
  strand(ctx, [2, 29, -1, 31, -2, 26], 2.6, WOOD_LIGHT);
  leafFlag(ctx, 22, -20, 2, tc);
  leafFlag(ctx, 76, -20, 0, tc);
  lamp(ctx, 34, 36, 3, 2.4);
  lamp(ctx, 62, 36, 3, 2.4);
  // Spears in their rack, and a straw target that has seen a lot.
  for (let k = 0; k < 4; k++) {
    const x = 70 + k * 5;
    strand(ctx, [x, 90, x + 2, 64], 1.6, WOOD_LIGHT);
    leaf(ctx, x + 2, 65, x + 2.6, 56, 1.9, SILVER_LIGHT, SILVER_DARK);
  }
  rect(ctx, 67, 79, 22, 2.4, WOOD_DARK);
  rect(ctx, 67, 78.4, 22, 1.2, WOOD_LIGHT);
  strand(ctx, [12, 92, 18, 78], 2, WOOD_DARK);
  strand(ctx, [28, 92, 22, 78], 2, WOOD_DARK);
  for (const [r, c] of [[10, '#a8823a'], [9, '#e6cb7c'], [6.4, tc.main], [4, CREAM], [1.8, tc.main]]) ellipse(ctx, 20, 80, r, r, c);
  strand(ctx, [18, 78.6, 9, 73], 1.1, WOOD_DARK);
  leaf(ctx, 10.6, 74, 6.6, 71.6, 1.4, CREAM);
}

// ---------------------------------------------------------------------------
// The Bowyer

function bowyer(ctx, S, tc) {
  shadowBox(ctx, S);
  ellipse(ctx, 46, 84, 44, 9, 'rgba(30,20,8,0.3)');
  // Open at the front: a wall at the back with tools, posts at the corners.
  poly(ctx, [12, 46, 74, 46, 74, 82, 12, 82], '#5a3f26');
  for (let k = 0; k < 9; k++) rect(ctx, 12 + k * 7, 46, 1, 36, 'rgba(0,0,0,0.28)');
  shine(ctx, 43, 62, 24, WARM, 0.7);
  // Bows hang on the wall, from small to very large.
  for (const [x, h] of [[21, 7], [29, 9], [60, 9], [67, 7]]) {
    ctx.strokeStyle = '#d9a763';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(x - h * 0.7, 60, h * 1.2, -1, 1);
    ctx.stroke();
    ctx.lineWidth = 1;
    rect(ctx, x - h * 0.06, 60 - h, 0.8, h * 2, CREAM);
  }
  // The bench with a stave in the vise, the drawknife on it.
  rect(ctx, 30, 69, 30, 4, WOOD_LIGHT);
  rect(ctx, 30, 72, 30, 1.6, WOOD_DARK);
  rect(ctx, 33, 73, 3, 10, WOOD);
  rect(ctx, 54, 73, 3, 10, WOOD);
  strand(ctx, [26, 66, 42, 65, 60, 67.6], 2.6, '#e6bf83');
  rect(ctx, 38, 63, 9, 2, SILVER);
  rect(ctx, 37, 62.4, 1.8, 4, WOOD_DARK);
  rect(ctx, 46.4, 62.4, 1.8, 4, WOOD_DARK);
  // Curls of shavings.
  for (let k = 0; k < 11; k++) {
    const x = 27 + hash(k * 7) * 36;
    const y = 81 + hash(k * 3) * 6;
    ctx.strokeStyle = k % 2 ? '#f2dcaa' : '#d9b273';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y, 2.4, k, k + 4.4);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
  // The gable is a bow with its string drawn tight along the eaves.
  poly(ctx, [6, 46, 80, 46, 74, 26, 60, 8, 43, 2, 26, 8, 12, 26], '#c9a268');
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(6, 46);
  ctx.bezierCurveTo(8, 18, 26, 0, 43, 0);
  ctx.bezierCurveTo(60, 0, 78, 18, 80, 46);
  ctx.clip();
  for (let k = 0; k < 7; k++) rect(ctx, 0, 6 + k * 6, 90, 1.2, 'rgba(70,42,16,0.4)');
  // Cloth over the ridge in the color of the side.
  poly(ctx, [25, -4, 61, -4, 58, 26, 43, 46, 28, 26], tc.main);
  poly(ctx, [43, -4, 61, -4, 58, 26, 43, 46], tc.dark);
  ctx.restore();
  leaf(ctx, 43, 9, 43, 35, 6.6, CREAM, tc.main, 0.5);
  const limb = 'M2 51 C-4 42 5 38 8 32 C12 16 26 -3 43 -3 C60 -3 74 16 78 32 C81 38 90 42 84 51';
  inked(ctx, limb, null, '#4b2d13', 8.4);
  inked(ctx, limb, null, '#b9783a', 5.8);
  ctx.save();
  ctx.translate(-0.8, -1.4);
  inked(ctx, limb, null, '#e4ad68', 1.8);
  ctx.restore();
  rect(ctx, 3, 47, 80, 1.8, '#f6f0df');
  poly(ctx, [36, -8, 50, -8, 51.4, 3, 34.6, 3], '#7a5230');
  for (const y of [-6, -3, 0]) rect(ctx, 35.4, y, 15.2, 1, '#4a2f18');
  // Corner posts.
  for (const x of [10, 73]) {
    rect(ctx, x, 48, 5, 36, OAK_DARK);
    rect(ctx, x, 48, 2, 36, OAK_LIGHT);
    ellipse(ctx, x + 2.5, 85, 5, 2.4, '#8f897d');
  }
  lamp(ctx, 43, 49, 2, 2.6);
  // Staves drying against a rack on the right, logs in front.
  for (let k = 0; k < 6; k++) strand(ctx, [81 + k * 2.3, 84, 79 + k * 2.5, 44 + (k % 2) * 4], 1.8, k % 2 ? '#e6bf83' : '#c99a5c');
  rect(ctx, 78, 58, 17, 2, WOOD_DARK);
  for (const [x, y] of [[72, 88], [82, 88], [77, 80.4], [90.6, 88]]) {
    ellipse(ctx, x, y, 5.2, 5, WOOD_DARK);
    ellipse(ctx, x, y, 4.1, 3.9, '#dcb984');
    ellipse(ctx, x, y, 2.2, 2.1, '#b98d55');
    ellipse(ctx, x, y, 0.9, 0.8, WOOD_DARK);
  }
  // The shaving wheel: a grindstone on a trestle.
  strand(ctx, [10, 92, 15, 80, 20, 92], 2.2, WOOD_DARK);
  ellipse(ctx, 15, 79, 8, 8, '#7d776c');
  ellipse(ctx, 14.4, 78.4, 6.6, 6.6, '#b6afa2');
  ellipse(ctx, 15, 79, 1.8, 1.8, WOOD_DARK);
  strand(ctx, [15, 79, 21, 82], 1.8, WOOD_LIGHT);
}

// ---------------------------------------------------------------------------
// The Silversmith

function silversmith(ctx, S, tc) {
  shadowBox(ctx, S);
  // A slim chimney that somebody bent and nobody straightened.
  strand(ctx, [68, 40, 70, 20, 64, 4, 69, -12], 13, '#4f4a43');
  strand(ctx, [67, 40, 69, 20, 63, 4, 68, -12], 10, '#8f897d');
  strand(ctx, [65, 40, 67, 20, 61, 4, 66, -12], 3, '#b6afa2');
  for (const [x, y] of [[66, 26], [67, 12], [62, 1], [66, -8]]) rect(ctx, x - 4, y, 8, 1, 'rgba(0,0,0,0.25)');
  ellipse(ctx, 69, -14, 8, 3.4, '#4f4a43');
  ellipse(ctx, 69, -14.6, 5.6, 2.2, '#1f1c1a');
  // Low, round and heavy: stones below, roots over the top.
  const dome = 'M6 86 C4 50 18 24 46 24 C74 24 92 48 90 86 Q48 95 6 86Z';
  inked(ctx, dome, '#989286', '#4f4a43', 1.6);
  ctx.save();
  ctx.clip(new Path2D(dome));
  for (let r = 0; r < 8; r++) {
    for (let k = 0; k < 11; k++) {
      const x = k * 10 - 6 + (r % 2) * 5;
      const y = 26 + r * 8;
      ctx.fillStyle = shade('#a39c90', (hash(k * 7 + r * 13) - 0.5) * 0.24 - (x > 60 ? 0.12 : 0));
      ctx.beginPath();
      ctx.roundRect(x + 0.6, y + 0.6, 9, 7, 2.6);
      ctx.fill();
    }
  }
  rect(ctx, 66, 20, 30, 80, 'rgba(24,20,30,0.18)');
  ctx.restore();
  for (const p of [[47, 24, 30, 28, 17, 44, 10, 64, 5, 88], [47, 24, 40, 36, 36, 40, 33, 46], [47, 24, 62, 28, 76, 42, 85, 62, 92, 88], [48, 24, 56, 36, 62, 44, 64, 52], [30, 28, 26, 42, 24, 52]]) {
    strand(ctx, p, 6, OAK_DARK);
    strand(ctx, p, 3.6, p[2] < 47 ? OAK_LIGHT : OAK);
  }
  crown(ctx, 47, 23, 15, 6, 4);
  // An awning of petals over the mouth of the forge.
  shine(ctx, 38, 72, 30, MOON, 1.3);
  inked(ctx, 'M20 88 L20 66 Q22 50 38 49 Q54 50 56 66 L56 88Z', '#5e594f');
  inked(ctx, 'M24 88 L24 67 Q26 54 38 53 Q50 54 52 67 L52 88Z', '#1d2433');
  shine(ctx, 38, 76, 17, MOON, 2.2);
  // White-hot, with the blue of silver.
  inked(ctx, 'M25 88 Q26 72 33 74 Q36 62 40 72 Q46 68 51 88Z', '#6fbbe8');
  inked(ctx, 'M28 88 Q30 77 35 78 Q38 69 41 77 Q46 75 48 88Z', '#d8f4ff');
  ellipse(ctx, 38, 85, 7, 3, '#ffffff');
  poly(ctx, [15, 52, 61, 52, 56, 44, 20, 44], WOOD_DARK);
  for (let k = 0; k < 5; k++) {
    const x = 15 + k * 9.2;
    ctx.fillStyle = k % 2 ? tc.dark : tc.main;
    ctx.beginPath();
    ctx.moveTo(x + 1.6, 42);
    ctx.lineTo(x + 7.6, 42);
    ctx.bezierCurveTo(x + 11, 50, x + 10, 57, x + 4.6, 60);
    ctx.bezierCurveTo(x - 0.8, 57, x - 1.8, 50, x + 1.6, 42);
    ctx.fill();
    strand(ctx, [x + 4.6, 44, x + 4.6, 56], 0.9, tc.light);
  }
  rect(ctx, 14, 41, 48, 2.6, WOOD_LIGHT);
  // Leaves of silver that ring in the wind.
  for (const [x, l] of [[66, 7], [71, 12], [76, 8], [81, 13]]) {
    rect(ctx, x - 0.3, 50, 0.7, l, CREAM);
    leaf(ctx, x, 49 + l, x + 0.6, 59 + l, 2.7, SILVER_LIGHT, SILVER_DARK, 0.5);
  }
  strand(ctx, [62, 51, 72, 49.4, 84, 51], 2.4, WOOD_DARK);
  archDoor(ctx, 73, 88, 12, 18);
  // The anvil on its block.
  ellipse(ctx, 40, 95, 9, 2.4, 'rgba(0,0,0,0.3)');
  rect(ctx, 35, 88, 10, 7, WOOD);
  rect(ctx, 35, 88, 10, 1.6, WOOD_LIGHT);
  poly(ctx, [28, 80, 48, 80, 51, 82.6, 44, 85, 43, 88.4, 36.4, 88.4, 35, 85], '#646d78');
  rect(ctx, 30, 80, 17, 1.5, '#b9c6d2');
  leaf(ctx, 34, 79.6, 43, 78, 1.8, '#f2fdff');
  leafBanner(ctx, 88, 60, 8, 17, tc);
}

// ---------------------------------------------------------------------------
// Watch Tree and Thistle Tree

function slenderTree(ctx, S, tc, top) {
  shadowBox(ctx, S);
  ellipse(ctx, 32, 57, 25, 6.4, '#6d675e');
  for (let k = 0; k < 9; k++) {
    const a = 0.1 + (k / 8) * (Math.PI - 0.2);
    ellipse(ctx, 32 + Math.cos(a) * 22, 56 + Math.sin(a) * 4.6, 4.4, 3, shade('#a39c90', (hash(k * 7) - 0.5) * 0.2));
  }
  const d = `M13 60 C20 54 23 44 23.4 32 L22 ${top} L42 ${top} L40.6 32 C41 44 44 54 51 60 Q32 64 13 60Z`;
  trunk(ctx, d, 16, 48, top, 62, 3, 7);
  roots(ctx, [[20, 53, 7, 60, 3.4], [44, 53, 57, 60, 3.4]]);
  shine(ctx, 32, 52, 11, WARM, 0.8);
  archDoor(ctx, 32, 60, 10, 15);
  porthole(ctx, 32, 36, 2.8);
  // A ladder of rope for those in a hurry.
  for (const x of [46, 52]) strand(ctx, [x, top + 6, x + 1.6, 40, x, 58], 1, CREAM_DARK);
  for (let k = 0; k < 8; k++) rect(ctx, 46.4, top + 11 + k * ((46 - top) / 8), 6, 1.4, WOOD_LIGHT);
  leafBanner(ctx, 14.6, top + 9, 8, 18, tc);
}

function watchTree(ctx, S, tc) {
  slenderTree(ctx, S, tc, 16);
  // Struts, the round platform and its rail.
  ctx.save();
  ctx.translate(0, 9);
  for (const d of [-1, 1]) strand(ctx, [32 + d * 8, 22, 32 + d * 20, 10], 3, OAK_DARK);
  ellipse(ctx, 32, 11, 27, 8, WOOD_DARK);
  ellipse(ctx, 32, 8.6, 27, 7.6, WOOD_LIGHT);
  ellipse(ctx, 32, 8, 23, 5.6, WOOD);
  for (const x of [13, 51]) rect(ctx, x - 1.2, -20, 2.4, 28, WOOD_DARK);
  // Somebody is always awake: a hood, two ears and a bow.
  poly(ctx, [27.6, -1, 36.4, -1, 38, 9, 26, 9], tc.dark);
  poly(ctx, [29, -7.6, 20.6, -9.4, 29, -3.6], '#d29f70');
  poly(ctx, [35, -7.6, 43.4, -9.4, 35, -3.6], '#a87549');
  ellipse(ctx, 32, -4.6, 4, 4.2, '#d29f70');
  inked(ctx, 'M27.6 -4 C27.4 -9.4 30 -10.6 32 -10.6 C34 -10.6 36.6 -9.4 36.4 -4 L34.6 -7 L29.4 -7Z', '#7b3d22');
  rect(ctx, 30, -5, 1.2, 1.6, '#241810');
  rect(ctx, 33, -5, 1.2, 1.6, '#241810');
  for (let k = 0; k <= 8; k++) {
    const a = 0.1 + (k / 8) * (Math.PI - 0.2);
    rect(ctx, 32 + Math.cos(a) * 26 - 0.7, 8 + Math.sin(a) * 7 - 7, 1.5, 8, WOOD_DARK);
  }
  ctx.strokeStyle = CREAM;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(32, 2, 26, 7.2, 0, 0.06, Math.PI - 0.06);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.restore();
  lamp(ctx, 52, -5, 5, 2.4);
  petals(ctx, 32, -22, 54, 21, tc, 5);
}

/** What the thistle turns on. Its deck is `lift` pixels higher than that of a gun on the ground. */
export function thistleMount(ctx, S, tc, lift) {
  const y = 31 - lift;
  slenderTree(ctx, S, tc, 14);
  for (const d of [-1, 1]) {
    strand(ctx, [32 + d * 6, 34, 32 + d * 22, y + 12], 4, OAK_DARK);
    strand(ctx, [32 + d * 6, 33, 32 + d * 22, y + 11], 1.8, d < 0 ? OAK_LIGHT : OAK);
  }
  // The platform hangs in a cup of leaves.
  for (let k = 0; k < 11; k++) {
    const a = 0.02 + (k / 10) * (Math.PI - 0.04);
    const x = 32 + Math.cos(a) * 27;
    const ly = y + 4 + Math.sin(a) * 15;
    leaf(ctx, x, ly, x + Math.cos(a) * 3, ly + 12, 4.4, k % 2 ? tc.main : tc.dark, tc.light);
  }
  ellipse(ctx, 32, y + 3, 30, 18, WOOD_DARK);
  ellipse(ctx, 32, y, 30, 18, WOOD_LIGHT);
  ellipse(ctx, 32, y, 25, 14.4, OAK_DARK);
  ellipse(ctx, 32, y + 1, 24, 13.4, WOOD);
  for (const r of [18, 11]) {
    ctx.strokeStyle = 'rgba(60,36,14,0.45)';
    ctx.beginPath();
    ctx.ellipse(32, y + 1, r, r * 0.56, 0, 0, TAU);
    ctx.stroke();
  }
  for (const x of [8, 56]) lamp(ctx, x, y + 6, 4, 2);
}

/** A thistle as big as a barrel in its cradle, aimed at `a` and pushed back by `kick` pixels. */
export function drawThistleGun(ctx, tc, a, kick) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const Q = (d, b, h) => [32 + c * (d - kick) - s * b, 29 + (s * (d - kick) + c * b) * 0.8 - h];
  const near = c >= 0 ? 1 : -1;
  // Two leaves hold it; the far one lies behind.
  const cheek = (d) => {
    const pts = [Q(-14 + kick, d * 9, 0), Q(-6 + kick, d * 10, 12), Q(4 + kick, d * 10, 15), Q(12 + kick, d * 9, 5), Q(6 + kick, d * 9, -2)].flat();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    poly(ctx, pts, tc.dark, tc.dark);
    ctx.lineWidth = 1.6;
    poly(ctx, pts, tc.main, tc.main);
    ctx.lineWidth = 1;
    ctx.lineJoin = 'miter';
    strand(ctx, [...Q(-10 + kick, d * 10, 1), ...Q(5 + kick, d * 10, 11)], 1.4, CREAM);
  };
  // It has lost half its spines right after a shot, and grows them again.
  const full = 1 - (kick / 7) * 0.5;
  const tuft = () => {
    const base = [];
    const tips = [];
    for (let k = 0; k < 18; k++) {
      const t = (k / 18) * TAU;
      base.push(Q(12, Math.cos(t) * 6.4, 11 + Math.sin(t) * 6.4));
      // The inner ones are the longest, so that it is round and ragged from the side as well.
      const [r, l] = [[13.4, 5], [4, 17], [10, 11]][k % 3];
      tips.push(Q(14 + (l + ((k * 7) % 5)) * full, Math.cos(t) * r * (0.7 + 0.3 * full), 13 + Math.sin(t) * r * (0.7 + 0.3 * full)));
    }
    ctx.lineCap = 'round';
    for (let k = 0; k < 18; k++) {
      poly(ctx, [...base[k], ...tips[k], ...base[(k + 2) % 18]], k % 2 ? '#7d57b4' : '#5f3d94');
      strand(ctx, [...base[k], ...tips[k]], 1.6, k % 3 ? '#a981dc' : '#caa8f2');
    }
    // The soft middle shows when it looks at us.
    if (s > -0.2) {
      const [x, y] = Q(16 + 6 * full, 0, 12);
      ellipse(ctx, x, y, 7, 6.6, '#8a62c4');
      for (let k = 0; k < 9; k++) {
        const t = (k / 9) * TAU + 0.2;
        strand(ctx, [x, y, x + Math.cos(t) * 7.6, y + Math.sin(t) * 7], 1.4, k % 2 ? '#d8bdf7' : THISTLE);
      }
      ellipse(ctx, x, y, 2.4, 2.2, '#f0e2ff');
    }
    ctx.lineCap = 'butt';
  };
  const bulb = () => {
    strand(ctx, [...Q(-20, 0, 2), ...Q(-10, 0, 5), ...Q(2, 0, 9)], 7, '#3f5c2b');
    strand(ctx, [...Q(-20, 0, 3), ...Q(-10, 0, 6), ...Q(2, 0, 10)], 3, LEAF_LIGHT);
    const [x, y] = Q(5, 0, 10);
    ellipse(ctx, x, y, 11, 10.4, '#3f5c2b');
    ellipse(ctx, x - 0.6, y - 1, 9.6, 9, LEAF);
    // Scales, each with a thorn.
    for (const [d, r, n, l] of [[0, 9.6, 7, 4], [6, 9.4, 8, 5]]) {
      for (let k = 0; k < n; k++) {
        const t = (k / n) * TAU + d;
        const p = Q(d, Math.cos(t) * r * 0.86, 10 + Math.sin(t) * r * 0.86);
        const q = Q(d + 3, Math.cos(t) * (r + l), 10 + Math.sin(t) * (r + l));
        leaf(ctx, ...p, ...q, 1.8, k % 2 ? LEAF_LIGHT : '#557f36');
      }
    }
  };
  cheek(-near);
  if (s < 0) {
    tuft();
    bulb();
  } else {
    bulb();
    tuft();
  }
  cheek(near);
  return Q(30, 0, 12);
}

/** Spines and fluff leaving it `k` (0 to 1) of the way through a shot; (x, y) is where they come from. */
export function drawThistleShot(ctx, x, y, a, k) {
  const dx = Math.cos(a);
  const dy = Math.sin(a) * 0.8;
  for (let i = 0; i < 5; i++) {
    const d = 3 + i * 5 + k * 14;
    ellipse(ctx, x + dx * d + (i % 2 ? 4 : -4) * (0.6 + k), y + dy * d - k * 9 + (i % 3) * 2, 3 + k * 6, 2.6 + k * 5, `rgba(${i % 2 ? '216,189,247' : '240,232,244'},${0.7 * (1 - k)})`);
  }
  ctx.lineCap = 'round';
  for (let i = -3; i <= 3; i++) {
    const t = a + i * 0.24;
    const d = 6 + k * 34;
    const [ux, uy] = [Math.cos(t), Math.sin(t) * 0.8];
    strand(ctx, [x + ux * d, y + uy * d, x + ux * (d + 7), y + uy * (d + 7)], 1.5, `rgba(122,82,184,${1 - k})`);
  }
  ctx.lineCap = 'butt';
}

// ---------------------------------------------------------------------------
// The Hedge

// Fills its tile, so that a line of them joins up whichever way it runs.
function hedge(ctx, S, tc) {
  rect(ctx, 0, -8, S, S, LEAF_DARK);
  rect(ctx, 0, S - 11, S, 11, '#30492a');
  rect(ctx, 0, S - 2.4, S, 2.4, '#3a2a18');
  // Stakes that it has grown around.
  for (const x of [5, S - 6]) {
    rect(ctx, x - 1.6, S - 12, 3.4, 12, WOOD);
    rect(ctx, x - 1.6, S - 12, 1.1, 12, WOOD_LIGHT);
  }
  for (let k = 0; k < 30; k++) {
    // The clipped top, lighter to the upper left; nothing sticks out at the sides.
    const x = 3 + hash(k * 7 + 1) * (S - 6);
    const y = -8 + hash(k * 13 + 5) * (S - 9);
    ellipse(ctx, x, y, 3.2, 2.4, k % 3 === 0 ? '#557f36' : k % 3 === 1 ? LEAF : '#43662f');
  }
  for (let k = 0; k < 13; k++) {
    const x = 3 + hash(k * 17 + 2) * (S - 8);
    const y = -7 + hash(k * 5 + 9) * (S - 10);
    leaf(ctx, x - 1.4, y + 1, x + 2.8, y - 1.4, 1.3, k % 2 ? LEAF_LIGHT : '#86b050');
  }
  for (let k = 0; k < 9; k++) {
    const x = 2 + k * 3.5;
    ellipse(ctx, x, S - 10 + (k % 2) * 1.4, 2.6, 2.2, k % 2 ? '#557f36' : '#43662f');
    ellipse(ctx, x + 1, S - 5.4 + (k % 3), 2, 1.6, '#3d5c2c');
  }
  // Thorns, all pointing out.
  for (const [x, y, dx, dy] of [[6, -8, -1.4, -4.6], [15, -9, 0.6, -5], [25, -8, 1.8, -4.6], [10, 4, -2.8, -3.6], [22, 9, 3, -3.4], [12, 24, -2, 4], [23, 25, 2, 4]]) poly(ctx, [x - 1.1, y, x + 1.1, y, x + dx, y + dy], '#efe2bd');
  for (const [x, y, r] of [[8, -2, 2.6], [24, 1, 2.8], [14, 12, 2.5], [27, 15, 2.2], [4, 13, 2.2], [18, -6, 2.1]]) blossom(ctx, x, y, r, '#ffffff');
  // A ribbon says whose it is.
  poly(ctx, [S / 2 - 1, S - 11, S / 2 - 8, S - 14, S / 2 - 7, S - 8], tc.main, 'rgba(0,0,0,0.4)');
  poly(ctx, [S / 2 + 1, S - 11, S / 2 + 8, S - 14, S / 2 + 7, S - 8], tc.main, 'rgba(0,0,0,0.4)');
  poly(ctx, [S / 2 - 1.6, S - 10, S / 2 + 1.6, S - 10, S / 2 + 3.6, S - 2, S / 2, S - 4, S / 2 - 3.6, S - 2], tc.dark, 'rgba(0,0,0,0.4)');
  ellipse(ctx, S / 2, S - 11, 2.4, 2.2, tc.light);
}

// ---------------------------------------------------------------------------
// The Singing Stones

function standingStone(ctx, x, y, w, h, lean, tc) {
  const top = x + lean;
  ellipse(ctx, x + 3, y, w * 0.8, 3.4, 'rgba(20,20,24,0.35)');
  const d = `M${x - w / 2} ${y} L${top - w * 0.42} ${y - h * 0.86} Q${top - w * 0.2} ${y - h * 1.04} ${top + w * 0.14} ${y - h} Q${top + w * 0.46} ${y - h * 0.94} ${top + w * 0.44} ${y - h * 0.8} L${x + w / 2} ${y} Q${x} ${y + 3} ${x - w / 2} ${y}Z`;
  inked(ctx, d, '#a5a79f', '#55574f', 1.4);
  ctx.save();
  ctx.clip(new Path2D(d));
  rect(ctx, x + w * 0.12, y - h - 4, w, h + 8, 'rgba(40,42,54,0.28)');
  rect(ctx, x - w, y - h - 4, w * 0.66, h + 8, 'rgba(255,255,255,0.16)');
  for (let k = 0; k < 5; k++) ellipse(ctx, x + (hash(k * 7 + x) - 0.5) * w, y - hash(k * 3 + x) * h * 0.3, 3, 1.8, k % 2 ? LEAF : LEAF_DARK);
  ctx.restore();
  // A swirl, cut deep and never quite dark.
  const r = w * 0.3;
  const cy = y - h * 0.6;
  const cx = x + lean * 0.6;
  shine(ctx, cx, cy, r * 2.4, MOON, 1.3);
  const swirl = [];
  for (let k = 0; k <= 16; k++) {
    const a = k * 0.62;
    swirl.push(cx + Math.cos(a) * r * (1 - k / 18), cy + Math.sin(a) * r * (1 - k / 18));
  }
  strand(ctx, swirl, 2.4, '#5b98bd');
  strand(ctx, swirl, 1.1, '#eafcff');
  if (tc) {
    // A sash tied round it.
    const by = y - h * 0.24;
    poly(ctx, [x - w * 0.5, by - 2, x + w * 0.5, by - 2, x + w * 0.52, by + 3, x - w * 0.52, by + 3], tc.main);
    rect(ctx, x, by - 2, w * 0.5, 5, tc.dark);
    poly(ctx, [x - 2, by + 2, x + 2, by + 2, x + 3.4, by + 11, x, by + 9, x - 3.4, by + 11], tc.main);
  }
}

function singingStones(ctx, S, tc) {
  shadowBox(ctx, S);
  ellipse(ctx, 48, 62, 46, 29, '#5b7a3a');
  ellipse(ctx, 48, 61, 43, 26, '#7ba04c');
  for (let k = 0; k < 16; k++) {
    const a = k * 2.4;
    const d = 0.62 + hash(k * 7) * 0.34;
    blossom(ctx, 48 + Math.cos(a) * 42 * d, 62 + Math.sin(a) * 25 * d, 1.7 + hash(k) * 0.9, [BLOSSOM, CREAM, '#c9b0ec'][k % 3]);
  }
  // The two tall ones at the back carry the strings.
  standingStone(ctx, 48, 40, 13, 34, 0, null);
  standingStone(ctx, 19, 48, 18, 70, 6, tc);
  standingStone(ctx, 77, 48, 18, 70, -6, tc);
  poly(ctx, [22, -20, 74, -20, 72, -14, 24, -14], WOOD_DARK);
  poly(ctx, [22, -20, 74, -20, 73, -17.4, 23, -17.4], '#e0b04a');
  // A pennon along the beam, petal by petal.
  for (let k = 0; k < 6; k++) {
    const x = 25 + k * 8;
    ctx.fillStyle = k % 2 ? tc.dark : tc.main;
    ctx.beginPath();
    ctx.moveTo(x, -15);
    ctx.bezierCurveTo(x - 1, -8, x + 1, -5, x + 3.4, -3);
    ctx.bezierCurveTo(x + 6, -5, x + 8, -8, x + 7, -15);
    ctx.fill();
    strand(ctx, [x + 3.5, -14, x + 3.5, -6], 0.8, tc.light);
  }
  shine(ctx, 48, 26, 30, MOON, 0.9);
  for (let k = 0; k < 9; k++) rect(ctx, 28.6 + k * 4.8, -14, 0.9, 62, k % 2 ? 'rgba(255,255,255,0.95)' : 'rgba(214,240,250,0.8)');
  leafFlag(ctx, 48, -34, -19, tc, 13);
  // A low stage of two steps with a cloth on it.
  ellipse(ctx, 48, 63, 27, 14, '#6d675e');
  ellipse(ctx, 48, 60.4, 27, 13.4, '#bfb8a9');
  ellipse(ctx, 48, 58, 20.6, 10, '#8f897d');
  ellipse(ctx, 48, 56, 20.6, 9.6, '#d5cebf');
  ellipse(ctx, 48, 55.8, 16, 7.2, tc.dark);
  ellipse(ctx, 48, 55.4, 14.4, 6.2, tc.main);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU;
    leaf(ctx, 48, 55.4, 48 + Math.cos(a) * 11, 55.4 + Math.sin(a) * 4.8, 1.6, tc.light);
  }
  ellipse(ctx, 48, 55.2, 3, 1.6, CREAM);
  // The smaller ones in front.
  standingStone(ctx, 10, 74, 13, 36, 1, null);
  standingStone(ctx, 86, 74, 13, 36, -1, null);
  standingStone(ctx, 27, 87, 12, 24, 0, null);
  standingStone(ctx, 69, 87, 12, 24, 0, null);
}

export const ELF_BUILDINGS = {
  wall: hedge,
  townhall: hollowOak,
  farm: berryGarden,
  barracks: musterGlade,
  lumbermill: bowyer,
  blacksmith: silversmith,
  tower: watchTree,
  sanctum: singingStones,
};

export const ELF_KEEP = crownOak;
