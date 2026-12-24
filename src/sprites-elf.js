// Elves on foot and in the saddle for the classic view, and the parts they
// are made of. All face right and stand around the origin, with their feet at
// y = 12, like everybody else.

import { ellipse, poly, rect, attackCurve } from './sprite-kit.js';

const TAU = Math.PI * 2;

export const WOOD = '#8a6a44';
export const WOOD_DARK = '#5c452c';
export const WOOD_LIGHT = '#b48f5e';
export const LEAF = '#6f9a45';
export const LEAF_LIGHT = '#9cc45a';
export const LEAF_DARK = '#4a6d33';
export const CREAM = '#f2e8cf';
export const CREAM_DARK = '#cdbd97';
export const SILVER = '#c9d3d6';
export const SILVER_DARK = '#8c999f';
export const SILVER_LIGHT = '#f3f7f8';
export const BLOSSOM = '#e89aa5';
export const THISTLE = '#9a78c8';
const LEATHER = '#7a5230';
const LEATHER_DARK = '#4f3320';

// Skin and its shade.
export const DEEP = ['#75492c', '#55321d'];
export const BROWN = ['#a8734b', '#805233'];
export const TAN = ['#d29f70', '#a87549'];
export const OLIVE = ['#c79a6b', '#9c7145'];
export const PALE = ['#f3cfb0', '#cf9f7c'];

// ---------------------------------------------------------------------------
// Parts

const outlines = new Map();

/** Fills an outline that never changes (an SVG path). Its parsed form is kept. */
export function inked(ctx, d, fill, edge, width = 1) {
  let p = outlines.get(d);
  if (!p) outlines.set(d, (p = new Path2D(d)));
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(p);
  }
  if (!edge) return;
  ctx.strokeStyle = edge;
  ctx.lineWidth = width;
  ctx.stroke(p);
  ctx.lineWidth = 1;
}

/** A leaf from its stem to its tip, `w` wide to either side. */
export function leaf(ctx, x0, y0, x1, y1, w, fill, rib, k = 0.42) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const l = Math.hypot(dx, dy) || 1;
  const nx = (-dy / l) * w * 1.9;
  const ny = (dx / l) * w * 1.9;
  const mx = x0 + dx * k;
  const my = y0 + dy * k;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(mx + nx, my + ny, x1, y1);
  ctx.quadraticCurveTo(mx - nx, my - ny, x0, y0);
  ctx.fill();
  if (rib) strand(ctx, [x0, y0, x0 + dx * 0.86, y0 + dy * 0.86], Math.max(0.7, w * 0.16), rib);
}

/** A line with round ends through the points x, y, x, y … */
export function strand(ctx, pts, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'butt';
}

/** A little flower with five petals. */
export function blossom(ctx, x, y, r, color, heart = '#ffe08a') {
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI / 2 + (k / 5) * TAU;
    ellipse(ctx, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.52, r * 0.52, color);
  }
  ellipse(ctx, x, y, r * 0.36, r * 0.36, heart);
}

/** A soft light around a lantern. `color` is 'r,g,b'. */
export function shine(ctx, x, y, r, color, strength = 1) {
  for (const [d, a] of [[1, 0.13], [0.66, 0.18], [0.4, 0.26]]) ellipse(ctx, x, y, r * d, r * d, `rgba(${color},${Math.min(1, a * strength)})`);
}

const sway = (u, time, k = 0) => (u.moving ? Math.sin(u.walkAnim * 0.9 * TAU + k) * 1.7 : Math.sin(time * 2.2 + (u.id || 0) + k) * 0.5);

// Slim legs in soft boots with turned-up toes.
export function elfLegs(ctx, u, hose, boots, x = 0) {
  const s = u.moving ? Math.sin(u.walkAnim * 0.9 * TAU) * 3.2 : 0;
  for (const [lx, d] of [[-3.6, 1], [1, -1]]) {
    const f = x + lx + s * 0.5 * d;
    const y = s * 0.3 * d;
    rect(ctx, x + lx, 3, 2.7, 7 + y, hose);
    poly(ctx, [f - 0.2, 7.4 + y, f + 2.9, 7.4 + y, f + 3, 10 + y, f + 5.4, 9.4 + y, f + 4.6, 12 + y, f - 0.4, 12 + y], boots);
  }
}

/** Two long ears, straight out and a little up; the far one lies behind the head. */
export function ears(ctx, [skin, dark], x = 0, y = 0) {
  poly(ctx, [x + 3, y - 13.4, x + 12.4, y - 16.4, x + 5, y - 8.8], dark);
  poly(ctx, [x - 2.6, y - 13.8, x - 13.4, y - 16.8, x - 3.4, y - 8], skin);
  poly(ctx, [x - 4, y - 12.2, x - 10.6, y - 15.2, x - 4.2, y - 9.6], dark);
}

export function face(ctx, [skin, dark], x = 0, y = 0) {
  ellipse(ctx, x + 0.5, y - 10.6, 4.8, 5, skin);
  rect(ctx, x + 2, y - 11.6, 1.8, 2.2, '#2a1f14');
  rect(ctx, x + 2.4, y - 7.5, 2, 0.9, dark);
}

const freckles = (ctx, x = 0, y = 0) => {
  for (const [dx, dy] of [[1, -9], [2.2, -8.6], [3.8, -8.9]]) rect(ctx, x + dx, y + dy, 0.8, 0.8, '#bd7c52');
};

// Hair plaited into knots along a line.
function braid(ctx, pts, r, color, dark) {
  for (let i = 0; i < pts.length; i += 2) ellipse(ctx, pts[i], pts[i + 1], r - i * 0.09, r * 0.9, (i / 2) % 2 ? dark : color);
}

// ---------------------------------------------------------------------------
// The Forager

const swingOf = (u) => (u.isHammering ? Math.sin((u.workAnim * TAU) / 0.55) * 1.1 : attackCurve(u) * 1.2);

function basket(ctx, carry) {
  poly(ctx, [-13.6, -7, -3.6, -7, -4.6, 4.6, -11.8, 4.6], '#a87a42');
  for (const y of [-4.4, -1.4, 1.6]) rect(ctx, -13.2 + (y + 7) * 0.15, y, 9 - (y + 7) * 0.16, 1.2, '#7c5527');
  for (const x of [-11.4, -8.8, -6.2]) rect(ctx, x, -6, 0.9, 10.4, 'rgba(255,226,170,0.35)');
  ellipse(ctx, -8.6, -7, 5.4, 1.9, '#5b3c1a');
  if (carry?.type === 'gold') {
    ellipse(ctx, -8.6, -8, 4.9, 2.9, '#c9971c');
    for (const [x, y, r] of [[-11, -9, 2.1], [-8.4, -10.4, 2.5], [-6, -8.8, 2.1]]) {
      ellipse(ctx, x, y, r, r * 0.9, '#f0c437');
      ellipse(ctx, x - r * 0.3, y - r * 0.35, r * 0.4, r * 0.32, '#fff3b0');
    }
  } else if (carry) {
    for (const [x0, y0, x1, y1] of [[-13.4, -6, -17, -17], [-9.6, -6, -11.6, -19.4], [-6, -6, -6.6, -17]]) {
      strand(ctx, [x0 + 1.2, y0, x1, y1], 4, '#6b4623');
      strand(ctx, [x0 + 0.6, y0, x1 - 0.5, y1], 1.6, '#93683a');
      ellipse(ctx, x1, y1 - 0.8, 2.1, 1.7, '#d9b27a');
    }
  } else {
    // Something for the way: berries and a leaf.
    leaf(ctx, -7, -7, -12.4, -11, 1.7, LEAF);
    for (const [x, y] of [[-10.2, -8.2], [-7.8, -8.8], [-5.8, -7.9]]) ellipse(ctx, x, y, 1.5, 1.4, '#c8443c');
  }
  rect(ctx, -14, -7.4, 10.8, 1.6, '#c79a5c');
}

function drawForager(ctx, u, tc, time) {
  const w = sway(u, time);
  braid(ctx, [-3.6, -9, -5, -6, -5.6, -3], 2.1, '#6b3f22', '#54301a');
  basket(ctx, u.carry);
  elfLegs(ctx, u, '#a98459', LEATHER_DARK);
  // A tunic that flares over the hips, and an apron with pockets.
  poly(ctx, [-4.4, -6.4, 4.4, -6.4, 5, 0, 7 + w * 0.4, 7, -7 + w * 0.4, 7, -5, 0], tc.main);
  poly(ctx, [1.6, -6.4, 4.4, -6.4, 5, 0, 7 + w * 0.4, 7, 2.6 + w * 0.4, 7], tc.dark);
  rect(ctx, -7 + w * 0.4, 5.8, 14, 1.3, tc.light);
  poly(ctx, [-2.6, 0.4, 3.6, 0.4, 4.6 + w * 0.3, 5.6, -3.4 + w * 0.3, 5.6], CREAM);
  rect(ctx, -5.2, -0.6, 10.4, 1.8, LEATHER);
  strand(ctx, [-4.6, -5.6, -2.4, -1], 1.6, LEATHER);
  poly(ctx, [-1.8, -6.8, 3, -6.8, 0.8, -4], CREAM);
  ears(ctx, TAN);
  face(ctx, TAN);
  ctx.save();
  ctx.translate(-0.4, -1.4);
  flowerHat(ctx);
  ctx.restore();
  // A hatchet for the trees, a pick for the mine.
  const gold = u.order?.res === 'gold';
  ctx.save();
  ctx.translate(5.4, -2.4);
  ctx.rotate(-0.25 + swingOf(u));
  rect(ctx, -0.9, -12.6, 1.9, 16, '#8d6236');
  if (gold) {
    ctx.strokeStyle = SILVER;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, -5.4, 8, -2.5, -0.64);
    ctx.stroke();
    ctx.lineWidth = 1;
  } else {
    inked(ctx, 'M-1.6 -13 L1.4 -13 Q6 -15.4 8.4 -13.4 Q9 -9.6 6.6 -6.4 Q4.4 -9 1.4 -9 L-1.6 -9Z', SILVER);
    inked(ctx, 'M8.4 -13.4 Q9 -9.6 6.6 -6.4 Q7 -10 8.4 -13.4Z', '#ffffff', '#ffffff', 0.8);
  }
  ellipse(ctx, 0, 0, 2.1, 2.1, TAN[0]);
  ctx.restore();
}

// Straw, with the brim turned up all round like the petals of a flower.
function flowerHat(ctx) {
  for (const [x, y, c] of [[-6, -22.4, '#c9a54c'], [7.4, -22, '#c9a54c'], [0.6, -23.8, '#dcbc66']]) leaf(ctx, 0.6 + (x - 0.6) * 0.3, -13.4, x, y, 3.3, c);
  ellipse(ctx, 0.6, -15.6, 4.8, 4.2, '#b8923a');
  ellipse(ctx, 0.2, -16.6, 3.8, 2.8, '#d8b65c');
  inked(ctx, 'M-4.4 -15.2 Q0.6 -13.2 5.6 -15.2 L6 -12.8 Q0.6 -10.8 -4.8 -12.8Z', '#a57e2c');
  for (const [x, y] of [[-10.6, -17.8], [11.6, -17.4]]) leaf(ctx, 0.6 + (x - 0.6) * 0.18, -12.6, x, y, 3, '#efd68e', '#c9a54c');
  for (const [x, y] of [[-6.4, -14.4], [6.8, -14.6]]) leaf(ctx, 0.4, -12.7, x, y - 0.6, 1.9, '#f6e2a4');
}

// ---------------------------------------------------------------------------
// The Briar Guard

/** The leaf she stands behind: from (x, y - h) to (x, y + h). */
export function leafShield(ctx, x, y, h, tc) {
  leaf(ctx, x, y - h - 1.4, x, y + h + 1.4, h * 0.66, SILVER_DARK, null, 0.5);
  leaf(ctx, x, y - h, x, y + h, h * 0.58, tc.main, null, 0.5);
  ctx.fillStyle = tc.dark;
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.quadraticCurveTo(x + h * 1.1, y, x, y + h);
  ctx.fill();
  strand(ctx, [x, y - h * 0.94, x, y + h * 0.9], h * 0.15, CREAM);
  for (const k of [-0.42, 0, 0.42]) {
    strand(ctx, [x, y + h * (k + 0.16), x - h * (0.4 - Math.abs(k) * 0.4), y + h * (k - 0.12)], 0.9, CREAM);
    strand(ctx, [x, y + h * (k + 0.16), x + h * (0.4 - Math.abs(k) * 0.4), y + h * (k - 0.12)], 0.9, CREAM);
  }
}

function drawBriarGuard(ctx, u, tc, time) {
  const w = sway(u, time);
  const thrust = attackCurve(u);
  elfLegs(ctx, u, SILVER_DARK, LEATHER_DARK);
  // A skirt of leaves, silver and the color of her side in turn.
  for (const [x, c] of [[-5, SILVER_DARK], [5.4, SILVER_DARK], [-2, tc.dark], [2.8, tc.dark]]) leaf(ctx, x * 0.7, -0.6, x * 1.25 + w * 0.4, 9, 2.6, c);
  leaf(ctx, 0.4, -0.6, 0.5 + w * 0.4, 9.6, 2.9, SILVER, SILVER_DARK);
  inked(ctx, 'M-4.6 -6.6 Q0.4 -8 5 -6.6 L4.8 0.8 Q0 2.4 -4.4 0.8Z', '#aab6bb');
  inked(ctx, 'M-4 -6.4 Q-1 -7.4 1 -7.2 L0.4 1.4 L-3.9 0.6Z', '#dfe7e9');
  rect(ctx, -4.8, -0.4, 9.8, 1.9, LEATHER);
  ears(ctx, PALE);
  face(ctx, PALE);
  freckles(ctx);
  // One silver leaf, folded round her head with its tip in the air.
  inked(ctx, 'M-5 -9.6 C-6.6 -14.4 -4.6 -18.2 -3.4 -22.6 C-0.6 -19.4 6.6 -18.4 5.8 -12.2 C3.4 -14.4 0.8 -14.6 -1.6 -13.4 C-3.4 -12.6 -4.4 -11.4 -5 -9.6Z', SILVER);
  inked(ctx, 'M-3.4 -22.6 C-0.6 -19.4 6.6 -18.4 5.8 -12.2 C4.8 -15.6 0.4 -17.4 -3.4 -22.6Z', SILVER_DARK);
  strand(ctx, [-3.4, -21.4, -2.6, -17.4, -0.4, -14.4], 0.9, SILVER_LIGHT);
  // Her braid hangs over the shoulder that the shield leaves free.
  braid(ctx, [-2.9, -8.6, -1, -6.2, 0.7, -3.8, 1.7 - w * 0.2, -1.2, 2.2 - w * 0.4, 1.6, 2.4 - w * 0.6, 4.4], 2.3, '#d0662f', '#a1471c');
  // The spear comes down level for a fight.
  const level = u.attackAnim > 0 || u.cooldown > 0;
  ctx.save();
  ctx.translate(6.4 + thrust * 6, level ? -2 : -1);
  ctx.rotate(level ? 1.5 : 0.1);
  rect(ctx, -0.9, level ? -15 : -21, 1.9, level ? 28 : 33, '#8d6236');
  rect(ctx, -0.9, level ? -15 : -21, 0.7, level ? 28 : 33, WOOD_LIGHT);
  ctx.translate(0, level ? -14 : -20);
  leaf(ctx, 0, 0.6, 0, -9.4, 2.5, SILVER_LIGHT, SILVER_DARK);
  rect(ctx, -1.5, -0.6, 3.1, 2.2, tc.main);
  ctx.restore();
  ellipse(ctx, 6.6 + thrust * 6, -1, 2.1, 2.1, PALE[0]);
  leafShield(ctx, -6.6, 0.4, 10.4, tc);
}

// ---------------------------------------------------------------------------
// The Longbow

/** A bow with its middle at (x, y), `h` tall to either side; the string is drawn back by `pull`. */
function bow(ctx, x, y, h, pull, { wood = '#a4703a', dark = '#6b4220', width = 2.4, curl = 0, arrow = pull > 0.5 } = {}) {
  const tip = x - h * 0.34;
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(tip + curl, y - h);
    if (curl) ctx.quadraticCurveTo(tip - curl * 0.4, y - h * 0.86, tip + curl * 0.6, y - h * 0.7);
    ctx.quadraticCurveTo(x + h * 0.3, y - h * 0.3, x, y);
    ctx.quadraticCurveTo(x + h * 0.3, y + h * 0.3, curl ? tip + curl * 0.6 : tip, y + h * (curl ? 0.7 : 1));
    if (curl) ctx.quadraticCurveTo(tip - curl * 0.4, y + h * 0.86, tip + curl, y + h);
  };
  ctx.lineCap = 'round';
  for (const [w, c] of [[width + 0.8, dark], [width - 0.8, wood]]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    trace();
    ctx.stroke();
  }
  ctx.strokeStyle = '#efe9d8';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(tip + curl * 0.2, y - h * 0.94);
  ctx.lineTo(tip - pull, y);
  ctx.lineTo(tip + curl * 0.2, y + h * 0.94);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.lineCap = 'butt';
  if (!arrow) return;
  rect(ctx, tip - pull, y - 0.6, x - tip + pull + 4, 1.2, '#d9c7a0');
  poly(ctx, [x + 3.4, y - 1.9, x + 8, y, x + 3.4, y + 1.9], SILVER_LIGHT);
}

// Drawn while the blow falls due, let go at the end of it.
export const pullOf = (u) => (u.attackAnim > 0 ? Math.max(0, 1 - u.attackAnim / 0.3) : 0);

function drawLongbow(ctx, u, tc, time) {
  const w = sway(u, time);
  const blow = u.moving ? 3 : 0;
  // A black ponytail as long as she is patient.
  ctx.fillStyle = '#1d1a20';
  ctx.beginPath();
  ctx.moveTo(-1, -17);
  ctx.quadraticCurveTo(-10 - blow, -21, -11 - blow - w, -10);
  ctx.quadraticCurveTo(-11.4 - blow - w, -3, -14 - blow - w * 1.6, 3.4);
  ctx.quadraticCurveTo(-7.4 - blow - w, -1, -7 - blow * 0.6, -9);
  ctx.quadraticCurveTo(-6.4, -14, -2, -13);
  ctx.fill();
  elfLegs(ctx, u, '#8d6b47', LEATHER_DARK);
  // The quiver at her hip.
  ctx.save();
  ctx.translate(-6, 1);
  ctx.rotate(0.42);
  for (const x of [-1.4, 0.4, 2]) {
    rect(ctx, x - 0.4, -8, 0.9, 5, '#d9c7a0');
    rect(ctx, x - 1, -9.6, 2, 3, CREAM);
  }
  rect(ctx, -2.2, -4.4, 5, 11, LEATHER);
  rect(ctx, -2.2, -4.4, 5, 1.8, WOOD_LIGHT);
  ctx.restore();
  // Shirt, leather bodice and a short skirt.
  poly(ctx, [-4.2, -6.6, 4.2, -6.6, 4.4, 0, 6 + w * 0.3, 5.6, -5.8 + w * 0.3, 5.6, -4.4, 0], CREAM);
  poly(ctx, [2.4, -6.6, 4.2, -6.6, 4.4, 0, 6 + w * 0.3, 5.6, 2.8 + w * 0.3, 5.6], CREAM_DARK);
  poly(ctx, [-4.2, -4, 4.2, -4, 4.5, 1.6, -4.5, 1.6], LEATHER);
  strand(ctx, [0.6, -3.4, 0.6, 1.2], 0.9, CREAM);
  // A cape cut like a leaf, its point behind her.
  ctx.fillStyle = tc.dark;
  ctx.beginPath();
  ctx.moveTo(3.4, -8);
  ctx.quadraticCurveTo(-9, -9.4, -8.6 - blow * 0.5, -1);
  ctx.quadraticCurveTo(-8.4 - blow, 4, -11.6 - blow - w, 9);
  ctx.quadraticCurveTo(-1.4 - blow * 0.4, 6, 0.6, -2);
  ctx.quadraticCurveTo(1.4, -5, 5, -5.6);
  ctx.fill();
  ctx.fillStyle = tc.main;
  ctx.beginPath();
  ctx.moveTo(3.4, -8);
  ctx.quadraticCurveTo(-9, -9.4, -8.6 - blow * 0.5, -1);
  ctx.quadraticCurveTo(-8.4 - blow, 4, -11.6 - blow - w, 9);
  ctx.quadraticCurveTo(-6 - blow * 0.7, 2, -3, -5.4);
  ctx.fill();
  strand(ctx, [1, -7, -4.6, -4, -7 - blow * 0.6, 1.4, -10 - blow - w * 0.7, 6.8], 1, tc.light);
  ellipse(ctx, 3.4, -6.6, 1.5, 1.5, SILVER);
  ears(ctx, OLIVE);
  face(ctx, OLIVE);
  // Hair drawn back tight.
  inked(ctx, 'M5.2 -13 C4.2 -17.4 -0.6 -17.6 -2.8 -16.2 C-5 -14.6 -5 -11.8 -4.2 -10 C-2.4 -13.4 1.4 -14.6 5.2 -13Z', '#1d1a20');
  rect(ctx, -3.8, -17.6, 3, 2.4, tc.main);
  strand(ctx, [-1.6, -15.8, 2.6, -15.2], 0.9, '#5a5566');
  const pull = pullOf(u);
  bow(ctx, 11.4, -5, 18.4, pull * 5);
  strand(ctx, [2, -5, 10.4, -5], 2.6, CREAM);
  ellipse(ctx, 11, -5, 2, 2.1, OLIVE[0]);
}

// ---------------------------------------------------------------------------
// The Songstress

function harp(ctx, bright, time) {
  shine(ctx, 1, -3, 13, '196,240,206', bright);
  for (let k = 0; k < 5; k++) rect(ctx, -2.6 + k * 1.7, -8.6 + Math.abs(k - 1) * 0.7, 0.6, 11.4 - k * 1.7, k % 2 ? '#ffffff' : '#e9f3e6');
  inked(ctx, 'M-4 -8.4 Q-6 -1 -2.4 5 L-0.4 3.6 Q7 -1 6.4 -6.6', null, '#5e3f1c', 3.2);
  inked(ctx, 'M-4 -8.4 Q-6 -1 -2.4 5 L-0.4 3.6 Q7 -1 6.4 -6.6', null, '#d9a94a', 1.7);
  inked(ctx, 'M-4 -8.4 Q-1 -13 2 -9.6 Q4.4 -7 7.6 -9.6', null, '#5e3f1c', 3.4);
  inked(ctx, 'M-4 -8.4 Q-1 -13 2 -9.6 Q4.4 -7 7.6 -9.6', null, '#efc765', 1.9);
  if (bright < 1) return;
  for (let k = 0; k < 3; k++) {
    const t = (time * 2.2 + k / 3) % 1;
    ellipse(ctx, 6 + t * 8, -7 - k * 3 - t * 5, 1.4, 1.1, `rgba(226,255,226,${1 - t})`);
  }
}

function drawSongstress(ctx, u, tc, time) {
  const cast = attackCurve(u);
  const w = sway(u, time);
  // Hair down to her knees.
  ctx.fillStyle = '#aebac2';
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.quadraticCurveTo(-9, -17, -8.6, -7);
  ctx.quadraticCurveTo(-9.6, 1, -12.4 - w, 9);
  ctx.quadraticCurveTo(-6, 9.6, -3, 5);
  ctx.lineTo(2, -8);
  ctx.fill();
  ctx.fillStyle = '#eef3f5';
  ctx.beginPath();
  ctx.moveTo(-1, -17);
  ctx.quadraticCurveTo(-9, -17, -8.6, -7);
  ctx.quadraticCurveTo(-9.6, 1, -12.4 - w, 9);
  ctx.quadraticCurveTo(-7.6 - w * 0.5, 2, -6, -5);
  ctx.fill();
  // The gown.
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.moveTo(-4, -7);
  ctx.quadraticCurveTo(-4.6, 1, -8.4 + w, 11.4);
  ctx.quadraticCurveTo(0, 13.4, 8 + w, 11.4);
  ctx.quadraticCurveTo(4.6, 1, 4, -7);
  ctx.fill();
  ctx.fillStyle = CREAM_DARK;
  ctx.beginPath();
  ctx.moveTo(1.8, -7);
  ctx.quadraticCurveTo(2, 3, 3 + w, 12.2);
  ctx.lineTo(8 + w, 11.4);
  ctx.quadraticCurveTo(4.6, 1, 4, -7);
  ctx.fill();
  strand(ctx, [-7.4 + w, 10.8, 0 + w * 0.6, 12.2, 7.2 + w, 10.8], 1.5, tc.main);
  // Sash with long ends.
  poly(ctx, [-4.7, -1.6, 4.4, -1.6, 5, 1.6, -5.2, 1.6], tc.main);
  poly(ctx, [-3.6, 1, -0.4, 1, -1.8 + w * 0.8, 10, -4.8 + w * 0.8, 9.2], tc.main);
  poly(ctx, [-1.4, 1, -0.4, 1, -1.8 + w * 0.8, 10, -3 + w * 0.8, 9.6], tc.dark);
  // Sleeves wide enough to hide a second harp in.
  poly(ctx, [2.6, -6.4, 10.4 + cast, -5, 9.6, -2.6, 10.6 + w * 0.3, 6.6, 4.6, 1.6], tc.dark);
  ctx.save();
  ctx.translate(9.6 + cast, -3.4 - cast * 1.4);
  ctx.rotate(0.12 - cast * 0.2);
  harp(ctx, 0.5 + cast * 1.6 + 0.12 * Math.sin(time * 4 + (u.id || 0)), time);
  ctx.restore();
  poly(ctx, [-4.6, -6.6, 0, -7, 8.6 + cast, -3.6, 8.4 + cast, -1.2, 5.6 + w * 0.3, 7.4, -0.6, 0.6, -5, -1.6], tc.main);
  poly(ctx, [8.6 + cast, -3.6, 8.4 + cast, -1.2, 5.6 + w * 0.3, 7.4, 4.2 + w * 0.3, 6, 6.6, -2.2], tc.light);
  ellipse(ctx, 9.4 + cast, -2.6, 2, 1.8, DEEP[0]);
  ears(ctx, DEEP);
  face(ctx, DEEP);
  rect(ctx, 2.4, -7.5, 2, 1, '#c26a5a');
  inked(ctx, 'M5.2 -13 C4.4 -17.8 -1 -18 -3.4 -16 C-5.8 -14 -5.6 -10 -5.4 -6.6 C-3.8 -9 -3.6 -13.4 0 -14.2 C2 -14.6 3.6 -14 5.2 -13Z', '#eef3f5');
  // A crown of whatever is in bloom.
  for (const [x, y, c] of [[-4.8, -14.6, BLOSSOM], [-2.4, -16.8, CREAM], [0.8, -17.8, BLOSSOM], [3.8, -16.6, '#c9b0ec'], [5.6, -14.2, BLOSSOM]]) blossom(ctx, x, y, 2.3, c);
}

// ---------------------------------------------------------------------------
// The Stag Rider

const HIDE = '#a9713c';
const HIDE_DARK = '#7b4d25';
const HIDE_LIGHT = '#ecd9b4';

// The beam and its tines in one line, and the gold on every tip, for either side.
const ANTLERS = [-1, 1].map((d) => {
  const tines = [[-2.2, -4.6, -5.8, -9.4], [0.2, -8.4, -2, -13.6], [3, -11, 2.8, -15.4], [-1.4, -3, 3.4, -5.6]];
  const horn = `M0 0L${-2.6 * d} -4L${0.6 * d} -9L${5.6 * d} -12.6${tines.map(([x0, y0, x1, y1]) => `M${x0 * d} ${y0}L${x1 * d} ${y1}`).join('')}`;
  const tips = [[5.6, -12.6], ...tines.map((t) => [t[2], t[3]])].map(([x, y]) => `M${x * d - 1.1} ${y}a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0Z`).join('');
  return { horn, tips };
});

function antler(ctx, d, color, dark) {
  const { horn, tips } = ANTLERS[d < 0 ? 0 : 1];
  ctx.lineCap = ctx.lineJoin = 'round';
  inked(ctx, horn, null, dark, 2.8);
  inked(ctx, horn, null, color, 1.5);
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  inked(ctx, tips, '#f0c84a');
}

function drawStagRider(ctx, u, tc, time) {
  const ph = u.walkAnim * 0.65 * TAU;
  const m = u.moving ? 1 : 0;
  const strike = attackCurve(u);
  const w = sway(u, time);
  ctx.save();
  ctx.rotate(Math.sin(ph) * 0.05 * m);
  // Long thin legs, those on the far side darker.
  for (const [lx, o, c] of [[-10, 0.5, HIDE_DARK], [5.4, Math.PI + 0.5, HIDE_DARK], [-7, 0, HIDE], [8.4, Math.PI, HIDE]]) {
    const s = Math.sin(ph + o) * 4.4 * m;
    poly(ctx, [lx - 1.8, 3, lx + 2, 3, lx + 1 + s, 11.6, lx - 0.9 + s, 11.6], c);
    rect(ctx, lx - 1.1 + s, 10.8, 3, 2.4, '#33241a');
  }
  poly(ctx, [-11, -3.6, -16.4, -4.6, -14.6, 1.6, -11, 2], HIDE_LIGHT);
  ellipse(ctx, -7.4, 0.6, 6, 6, HIDE);
  ellipse(ctx, 0, 1, 11.4, 5.4, HIDE);
  ellipse(ctx, 7, 0.4, 5.8, 6.2, HIDE);
  ellipse(ctx, 0, 4.4, 9.6, 2.2, HIDE_LIGHT);
  for (const [x, y] of [[-11, -2], [-9, 0.8], [-11.6, 1.6], [10.4, 2.6]]) ellipse(ctx, x, y, 0.9, 0.9, HIDE_LIGHT);
  // Neck, head and antlers go down with the blow.
  ctx.save();
  ctx.translate(9.4, -2);
  ctx.rotate(0.08 + strike * 0.62);
  ctx.save();
  ctx.translate(8.2, -15.6);
  ctx.rotate(0.18);
  antler(ctx, 1, '#c9ab7a', '#6d5230');
  ctx.restore();
  inked(ctx, 'M-5 2 C-2 -4 0 -10 3 -14 L10 -11.4 C8 -5 7.4 1 3 6Z', HIDE);
  inked(ctx, 'M3 6 C7.4 1 8 -5 10 -11.4 L7.8 -10.4 C5.8 -5 3.6 0 0 5.6Z', HIDE_LIGHT);
  ctx.save();
  ctx.translate(0.6, -2.6);
  poly(ctx, [3.4, -11, -2.6, -13.4, 2.6, -8.6], HIDE_DARK);
  ellipse(ctx, 6.8, -11.4, 4, 3.3, HIDE);
  poly(ctx, [7.4, -14.2, 14.6, -9.4, 14, -7, 7, -8.4], HIDE);
  ellipse(ctx, 13.6, -8.2, 1.8, 1.6, '#33241a');
  rect(ctx, 7.8, -12.6, 1.8, 1.9, '#241810');
  ctx.save();
  ctx.translate(4.6, -13.4);
  ctx.rotate(-0.24);
  antler(ctx, -1, '#e4c99a', '#7d6038');
  ctx.restore();
  ctx.restore();
  // Collar with a bell.
  strand(ctx, [-0.6, -5.6, 7.6, -2.6], 2.2, tc.main);
  ellipse(ctx, 7.4, -1.2, 1.7, 1.7, '#f0c84a');
  ctx.restore();
  // Saddle cloth, cut like a leaf.
  inked(ctx, 'M-7.6 -5 L4.6 -5 Q6.6 1 3.6 4 L-1.4 9.6 L-6.6 4.6 Q-9 0 -7.6 -5Z', tc.main);
  inked(ctx, 'M0 -5 L4.6 -5 Q6.6 1 3.6 4 L-1.4 9.6Z', tc.dark);
  inked(ctx, 'M-7.6 -5 Q-9 0 -6.6 4.6 L-1.4 9.6 L3.6 4 Q6.6 1 4.6 -5', null, CREAM, 1.2);
  // Her honey hair streams behind.
  ctx.translate(-2, -9);
  const blow = 2 + m * 3;
  ctx.fillStyle = '#c98f35';
  ctx.beginPath();
  ctx.moveTo(1, -16);
  ctx.quadraticCurveTo(-8, -17, -10 - blow, -8 - w);
  ctx.quadraticCurveTo(-12 - blow, -5, -15 - blow, -3.4 + w);
  ctx.quadraticCurveTo(-9 - blow, -1, -4, -5);
  ctx.fill();
  strand(ctx, [-3, -13, -8 - blow * 0.6, -8, -12.4 - blow, -4 + w * 0.6], 1.6, '#efc469');
  // Rider: silver leaves over cream, a leg in a tall boot.
  poly(ctx, [-3, 2, 3.4, 2, 4.4, 7, 5, 10, 0.6, 10.4, 0, 6.6, -3.6, 5], '#6b4a2c');
  poly(ctx, [0.2, 7, 4.6, 7, 6.8, 10.6, 1, 10.8], LEATHER_DARK);
  inked(ctx, 'M-4.6 -6.6 Q0 -8 4.6 -6.6 L4.4 2.8 L-4.6 2.8Z', CREAM);
  poly(ctx, [1.4, -7, 4.6, -6.6, 4.4, 2.8, 1.8, 2.8], CREAM_DARK);
  poly(ctx, [-4.6, -6.4, -1, -7, 4.6, 1, 4.4, 2.8, 1.6, 2.8], tc.main);
  rect(ctx, -4.8, 0.8, 9.4, 1.8, LEATHER);
  ears(ctx, TAN);
  face(ctx, TAN);
  inked(ctx, 'M5.4 -12.8 C4.6 -17.8 -1 -18 -3.4 -16 C-5.6 -14 -5.4 -10.4 -4.8 -7.6 C-3.4 -10.6 -3 -13 0.4 -14.2 C2.2 -14.6 4 -14 5.4 -12.8Z', '#e0aa4c');
  strand(ctx, [-4.4, -13.6, 0, -15.2, 5, -13.6], 1.5, SILVER);
  leaf(ctx, 3.6, -14, 4.6, -18.6, 1.5, SILVER_LIGHT);
  leaf(ctx, -4.6, -7.6, -5, -0.6, 3, SILVER, SILVER_DARK);
  // A long lance along the neck of the stag.
  const thrust = strike * 7;
  ctx.save();
  ctx.translate(3 + thrust, 2.4);
  ctx.rotate(0.07);
  rect(ctx, -17, -1.1, 40, 2.2, '#8d6236');
  rect(ctx, -17, -1.1, 40, 0.8, WOOD_LIGHT);
  leaf(ctx, 22, 0, 31.6, 0, 2.5, SILVER_LIGHT, SILVER_DARK);
  poly(ctx, [21, 1, 14.6, 1, 11.6 - w, 7, 15, 5.4, 17, 8], tc.main);
  ellipse(ctx, 0, 0, 2.2, 2.2, TAN[0]);
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The Puffball Cart

const isLit = (u) => !!u.order && (u.order.type === 'blast' || u.order.type === 'attack');

/** A very ripe mushroom of radius `r` standing on (x, y). `shake` is how much it quivers. */
export function puffball(ctx, x, y, r, time, shake) {
  const q = Math.sin(time * 17) * 0.02 * shake;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1 + q, 1 - q);
  ctx.rotate(Math.sin(time * 23) * 0.012 * shake);
  poly(ctx, [-r * 0.42, 0, -r * 0.6, -r * 0.5, r * 0.6, -r * 0.5, r * 0.42, 0], '#b89f74');
  ellipse(ctx, 0, -r * 1.02, r, r * 0.96, '#a48a60');
  ellipse(ctx, -r * 0.04, -r * 1.06, r * 0.94, r * 0.9, '#e9dcbd');
  ellipse(ctx, -r * 0.2, -r * 1.24, r * 0.68, r * 0.64, '#fbf4e2');
  for (const [a, d, s] of [[0.3, 0.55, 0.15], [1.3, 0.3, 0.12], [2.2, 0.62, 0.16], [3.3, 0.7, 0.11], [4.1, 0.36, 0.17], [5, 0.74, 0.13], [5.7, 0.42, 0.1], [2.8, 0.2, 0.09]]) {
    ellipse(ctx, Math.cos(a) * r * d, -r * 1.04 + Math.sin(a) * r * d, r * s, r * s * 0.86, '#b98e5a');
    ellipse(ctx, Math.cos(a) * r * d - r * 0.03, -r * 1.07 + Math.sin(a) * r * d, r * s * 0.55, r * s * 0.45, '#8d6538');
  }
  // The mouth on top, which must stay shut.
  ellipse(ctx, 0, -r * 1.9, r * 0.24, r * 0.1, '#7a5a34');
  ctx.restore();
  for (let k = 0; k < (shake > 1 ? 6 : 3); k++) {
    const t = (time * (0.35 + shake * 0.3) + k * 0.37) % 1;
    ellipse(ctx, x + Math.sin(k * 2.6 + t * 4) * r * 0.5, y - r * 1.9 - t * r * 0.8, 1 + t * 2.4, 0.9 + t * 2, `rgba(240,214,150,${0.85 * (1 - t)})`);
  }
}

function drawPuffballCart(ctx, u, tc, time) {
  const lit = isLit(u);
  const jolt = u.moving ? Math.abs(Math.sin(u.walkAnim * 6)) * 0.8 : 0;
  // A man who would rather be somewhere else, leaning well back.
  ctx.save();
  ctx.translate(-9.4, 0);
  elfLegs(ctx, u, '#8d7a5e', LEATHER_DARK);
  ctx.rotate(-0.14);
  inked(ctx, 'M-4.8 -6.4 Q0 -7.6 4.8 -6.4 L5.6 5.4 L-5.6 5.4Z', '#d8c69c');
  poly(ctx, [1.8, -6.8, 4.8, -6.4, 5.6, 5.4, 2.4, 5.4], '#b39c6c');
  rect(ctx, -5.2, 0.6, 10.4, 2, LEATHER);
  ears(ctx, BROWN);
  face(ctx, BROWN);
  inked(ctx, 'M5.4 -13 C4.6 -17.6 0.6 -18.6 -2.8 -17 C-6 -15 -5.4 -11 -4.6 -9.4 C-3.6 -11.4 -3 -13.6 0 -14 C2 -14.4 3.6 -14 5.4 -13Z', '#3b2a20');
  // The scarf over his nose, knotted behind.
  poly(ctx, [-4.4, -9.6, 5.4, -10, 5.6, -7, 2.6, -4.2, -2.6, -4.6], tc.main);
  poly(ctx, [2.4, -9.9, 5.4, -10, 5.6, -7, 2.6, -4.2], tc.dark);
  const w = sway(u, time);
  poly(ctx, [-4, -9, -11, -9.6 + w, -9, -7, -10.6, -3.6 + w, -4, -6.4], tc.main);
  rect(ctx, 1.4, -13.4, 3, 0.9, '#2a1c14');
  ctx.restore();
  // Cart, mushroom, painted boards in front of it.
  puffball(ctx, 9.6, 2.4 - jolt, 11.4, time + (u.id || 0), lit ? 2.6 : u.moving ? 1.6 : 1);
  poly(ctx, [-1, -0.6, 20, -0.6, 17.4, 7, 2, 7], '#6b4623');
  poly(ctx, [0, 0.4, 19, 0.4, 18.2, 3, 0.8, 3], tc.main);
  poly(ctx, [1, 3.6, 18, 3.6, 17, 6.2, 2, 6.2], WOOD);
  rect(ctx, -0.8, -0.8, 20.6, 1.2, tc.light);
  // A wheel cut from a log.
  ctx.save();
  ctx.translate(10, 7.6);
  ctx.rotate(u.walkAnim * 5);
  ellipse(ctx, 0, 0, 5.2, 5.2, '#4a331d');
  ellipse(ctx, 0, 0, 4.2, 4.2, '#d1a870');
  for (const r of [3, 1.8]) {
    ctx.strokeStyle = '#a87c48';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.stroke();
  }
  rect(ctx, 0, -0.5, 4, 1, '#7a5230');
  ellipse(ctx, 0, 0, 1.2, 1.2, '#4a331d');
  ctx.restore();
  // Handles, at arm's length.
  strand(ctx, [2, 3, -3.6, -0.6], 1.9, WOOD_DARK);
  strand(ctx, [-10, -4, -3.4, -1], 2.8, '#d8c69c');
  ellipse(ctx, -2.8, -0.8, 2, 2, BROWN[0]);
}

// ---------------------------------------------------------------------------
// Heroes

function drawIlsabet(ctx, u, tc, time) {
  const w = sway(u, time) * 0.9;
  const blow = u.moving ? 3.4 : 0;
  // A cloak that arrives some time after she does.
  poly(ctx, [-4, -7.4, 4, -7.4, 5, 6, 2, 12, -7 - blow * 0.6, 11.6, -17.4 - blow - w, 12.4, -11.6 - blow * 0.8, 3], tc.main);
  poly(ctx, [-3, -7, 3, -7, 3.4, 11, -4, 11.4, -7 - blow * 0.6, 11.6, -4.4, 1], tc.dark);
  strand(ctx, [-5, -6, -11 - blow * 0.8, 3.4, -16.6 - blow - w, 12], 1.2, tc.light);
  // Silver hair over it.
  ctx.fillStyle = '#b3bec6';
  ctx.beginPath();
  ctx.moveTo(1, -17.4);
  ctx.quadraticCurveTo(-7.6, -17.6, -7.4, -8);
  ctx.quadraticCurveTo(-7.6, -1, -11.4 - blow * 0.7 - w, 5.6);
  ctx.quadraticCurveTo(-5, 4, -2, -5);
  ctx.fill();
  strand(ctx, [-4.6, -14.6, -6.4, -8, -7, -2, -9.6 - blow * 0.6 - w * 0.8, 3.6], 1.7, '#eef3f6');
  // Skirt: cream, with long silver leaves laid over it.
  poly(ctx, [-4.2, 0, 4.4, 0, 7.6 + w * 0.6, 12, -6.4 + w * 0.6, 12], CREAM);
  poly(ctx, [2, 0, 4.4, 0, 7.6 + w * 0.6, 12, 3.4 + w * 0.6, 12], CREAM_DARK);
  leaf(ctx, -2.6, -0.4, -4 + w * 0.5, 9.6, 1.9, SILVER_DARK);
  leaf(ctx, 3, -0.4, 5 + w * 0.5, 9.6, 1.9, SILVER_DARK);
  leaf(ctx, 0.2, -0.6, 0.6 + w * 0.5, 11, 2.3, SILVER, SILVER_LIGHT);
  // Breastplate and belt.
  inked(ctx, 'M-4.8 -7.4 Q0 -9 5 -7.4 L4.4 0.6 Q0 2 -4.4 0.6Z', '#a5b1b7');
  inked(ctx, 'M-4.4 -7.2 Q-1.6 -8.2 0.6 -8.2 L0.2 1.3 L-4 0.6Z', '#e3eaec');
  leaf(ctx, 0.3, 0.6, 0.3, -7, 1.8, tc.main, tc.light);
  rect(ctx, -4.6, -0.6, 9.2, 1.7, '#8a6a2a');
  ellipse(ctx, 0.3, 0.2, 1.4, 1.4, '#7f86e6');
  rect(ctx, -1.6, -8.6, 3.8, 2.6, BROWN[1]);
  ears(ctx, BROWN);
  ellipse(ctx, 0.6, -11.4, 4.7, 5.1, BROWN[0]);
  // Half-closed eyes: it can all wait.
  rect(ctx, 2.2, -12.2, 2, 1.8, '#1d130c');
  rect(ctx, 1.8, -13, 2.8, 0.9, '#6d4427');
  rect(ctx, 2.8, -8.4, 2, 0.9, '#8d4738');
  inked(ctx, 'M5.4 -13.8 C4.6 -18 -0.8 -18.6 -3.2 -16.4 C-5.8 -14 -5 -9.4 -4.8 -6 C-3 -9 -3 -14 0.6 -15 C2.4 -15.4 4.2 -15 5.4 -13.8Z', '#e6ecef');
  // Crown of living twigs, in flower.
  for (const p of [[-4.6, -14, -6.8, -18.2], [-2.4, -15.6, -2.9, -20.4], [0.8, -16.4, 1.5, -21.2], [3.6, -15.4, 5.8, -19.2]]) {
    strand(ctx, p, 1.4, WOOD_DARK);
    blossom(ctx, p[2], p[3], 2.2, '#747ae4', '#e6e8ff');
  }
  strand(ctx, [-5, -14.2, -1, -16.4, 5.2, -14.6], 1.8, WOOD_DARK);
  strand(ctx, [-4.6, -14.6, -1, -16.8, 5, -15], 0.8, WOOD_LIGHT);
  for (const [x, y] of [[-3.4, -16], [1, -16.6], [4, -15.6]]) ellipse(ctx, x, y, 1.5, 1.4, '#7f86e6');
  // A slim longsword.
  const swing = attackCurve(u);
  ctx.save();
  ctx.translate(7, -2);
  ctx.rotate(0.16 + swing * 1.75);
  poly(ctx, [-1.1, -4, -1.1, -22, 0, -26, 1.1, -22, 1.1, -4], SILVER_LIGHT, SILVER_DARK);
  rect(ctx, -0.3, -21, 0.7, 17, '#a7b5bb');
  leaf(ctx, 0, -3.4, -5.4, -5.8, 1.5, SILVER);
  leaf(ctx, 0, -3.4, 5.4, -5.8, 1.5, SILVER);
  rect(ctx, -0.8, -3.6, 1.7, 6, '#5a3d22');
  ellipse(ctx, 0, 3, 1.4, 1.4, '#7f86e6');
  ellipse(ctx, 0, 0, 2.1, 2.1, BROWN[0]);
  ctx.restore();
  strand(ctx, [4, -5.6, 6.4, -3], 3, CREAM);
  // Shoulder of folded leaves.
  leaf(ctx, 3, -7.8, 8.8, -4.6, 2, SILVER_DARK);
  leaf(ctx, -2.4, -8.4, -8.8, -2.6, 3, SILVER, SILVER_LIGHT);
  leaf(ctx, -2.4, -8.4, -7.2, -5.8, 2.2, SILVER_LIGHT);
}

function drawNettle(ctx, u, tc, time) {
  const w = sway(u, time);
  const blow = u.moving ? 3 : 0;
  // A quiver with room for twenty arrows and thirty in it.
  ctx.save();
  ctx.translate(-6, -3);
  ctx.rotate(-0.36);
  for (let k = 0; k < 7; k++) {
    const x = -4.6 + k * 1.5;
    strand(ctx, [x * 0.5, -4, x * 1.3, -13.4 - (k % 3) * 1.4], 0.9, '#d9c7a0');
    leaf(ctx, x * 1.1, -10 - (k % 3) * 1.4, x * 1.45, -15.6 - (k % 3) * 1.4, 1.2, k % 2 ? CREAM : tc.light);
  }
  poly(ctx, [-3.6, -6, 3.6, -6, 2.6, 8, -2.6, 8], LEATHER);
  rect(ctx, -3.8, -6.4, 7.6, 2.2, WOOD_LIGHT);
  rect(ctx, -3.2, 2, 6.4, 1.4, LEATHER_DARK);
  ctx.restore();
  elfLegs(ctx, u, '#6d5a44', '#3f2a1a');
  // Jerkin.
  poly(ctx, [-4.4, -7, 4.6, -7, 4.8, 0, 6.2, 6, 2, 5, 0.4, 7, -1.4, 5, -5.4, 6, -4.6, 0], '#7f8c74');
  poly(ctx, [2, -7, 4.6, -7, 4.8, 0, 6.2, 6, 2.6, 5], '#5e6a56');
  strand(ctx, [0.8, -5, 0.8, 0], 0.9, '#d9c7a0');
  rect(ctx, -4.8, 0, 9.8, 2.1, LEATHER);
  rect(ctx, -0.6, -0.2, 2.4, 2.4, '#e0b04a');
  strand(ctx, [-4, -6.4, 4, 1], 1.6, LEATHER_DARK);
  // Half a cape: the other half is on a bramble somewhere.
  poly(ctx, [-1, -8, -5.6, -7.4, -9.4 - blow * 0.6, 0, -12.4 - blow - w, 8.4, -8.6 - blow * 0.8, 6.6, -7 - blow * 0.6, 9.6, -4.4, 5, -2.4, -2], tc.main);
  poly(ctx, [-1, -8, -3.4, -7.4, -6, 1, -7 - blow * 0.6, 9.6, -4.4, 5, -2.4, -2], tc.dark);
  // Scarf with a loose end.
  poly(ctx, [-4.6, -8.8, 4.8, -8.6, 4.4, -5.4, -4, -5.2], tc.main);
  rect(ctx, -4.4, -8.8, 9, 1.2, tc.light);
  poly(ctx, [-4, -8, -10 - blow, -10.4 + w, -14 - blow, -8 + w * 1.5, -9.4 - blow, -7 + w, -4, -5.6], tc.main);
  ears(ctx, PALE, 0, -0.8);
  ellipse(ctx, 0.6, -11.6, 4.7, 4.9, PALE[0]);
  freckles(ctx, 0.2, -1);
  // The scowl.
  rect(ctx, 2.2, -12.4, 1.8, 2, '#2f4a24');
  strand(ctx, [1, -14.2, 4.6, -12.6], 1.3, '#8a3a14');
  rect(ctx, 2.6, -8.4, 2.4, 0.9, '#a8503e');
  // Hair cut with a hunting knife, in a hurry.
  inked(ctx, 'M5.8 -13.6 L4 -14.8 L5 -17.6 L2 -17 L2.6 -20.4 L-0.8 -18.2 L-3.4 -20.8 L-3.4 -17.4 L-7.4 -17.6 L-5.4 -14.6 L-7.6 -12 L-4.8 -11.4 L-5 -8.6 L-2.8 -11 L-1 -14 L1.4 -13.4Z', '#d2632a');
  inked(ctx, 'M2.6 -20.4 L-0.8 -18.2 L-3.4 -20.8 L-3.4 -17.4 L-1 -16 L1 -17Z', '#ee8a4c');
  leaf(ctx, -3.2, -12.6, -8.6, -19.4, 1.9, LEAF_LIGHT, LEAF_DARK);
  // A recurve bow as tall as a door.
  const pull = pullOf(u);
  bow(ctx, 12, -4.6, 18, pull * 5, { wood: '#c98a48', dark: '#5a3216', width: 3, curl: 3.4 });
  rect(ctx, 10.6, -6.6, 3.2, 4.2, tc.main);
  strand(ctx, [3, -4.6, 11, -4.6], 2.7, '#7f8c74');
  ellipse(ctx, 11.6, -4.6, 2.1, 2.1, PALE[0]);
}

export const ELF_HEROES = { champion: drawIlsabet, captain: drawNettle };
export const ELF_UNITS = { peasant: drawForager, footman: drawBriarGuard, archer: drawLongbow, knight: drawStagRider, barrow: drawPuffballCart, caster: drawSongstress };

// Hair and skin of those who may lie about on the ground.
const LOOKS = {
  peasant: ['#6a4426', TAN], footman: ['#b0592c', PALE], archer: ['#2d2019', DEEP],
  barrow: ['#7a4a2a', OLIVE], caster: ['#d8a24a', TAN], champion: ['#dfe6ea', BROWN], captain: ['#c4602c', PALE],
};

/** An elf who fell, drawn upright; the caller tips her over. */
export function drawFallenElf(ctx, type, tc) {
  const [hair, skin] = LOOKS[type] || LOOKS.footman;
  if (type === 'knight') {
    // The stag, and the cloth it wore.
    ellipse(ctx, 0, 1, 13, 6.4, '#9a6a3c');
    ellipse(ctx, 1, 2.6, 9, 3.4, '#e6d3ad');
    poly(ctx, [-6, -5, 6, -5, 7, 5, -7, 5], tc.main);
    ellipse(ctx, 13.5, -4, 5, 3.4, '#9a6a3c');
    for (const d of [-1, 1]) {
      strand(ctx, [13, -6, 14 + d * 5, -13, 13 + d * 9, -17], 1.5, '#c9ab7a');
      strand(ctx, [14 + d * 5, -13, 14 + d * 2, -18], 1.3, '#c9ab7a');
    }
    return;
  }
  const long = type === 'champion' || type === 'caster';
  // Hair spread out behind her, and a cloak or skirt under her.
  inked(ctx, long ? 'M-5 -13 Q-11 -4 -8 6 L-2 3 L6 5 Q9 -4 5 -13Z' : 'M-5 -13 Q-8 -8 -6 -4 L5 -4 Q7 -9 5 -13Z', hair);
  poly(ctx, long || type === 'captain' ? [-8, -6, 7, -6, 11, 12, -12, 12] : [-6, -5, 5, -5, 8, 8, -8, 8], tc.main);
  poly(ctx, [-5, -6, 5, -6, 5, 5, -5, 5], type === 'caster' ? CREAM : type === 'footman' || type === 'champion' ? SILVER : LEAF);
  rect(ctx, -5, 3, 10, 2.4, tc.dark);
  for (const x of [-4, 1.4]) rect(ctx, x, 6, 2.8, 7, LEATHER);
  ears(ctx, skin);
  ellipse(ctx, 0, -10, 4.8, 4.8, skin[0]);
  inked(ctx, 'M-5 -10.4 Q-5 -16 0.4 -15.6 Q5.4 -15.4 5 -10.6 Q1 -13.4 -5 -10.4Z', hair);
}
