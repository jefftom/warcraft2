// The Acorn Slinger and the elves of the air for the classic view: things that
// turn. `P` places points by heading, side and height, see `view`.

import { ellipse, poly, rect } from './sprite-kit.js';
import { mix, pole, shape, stack } from './sprites-sea.js';
import {
  BROWN, CREAM, LEAF, LEAF_DARK, LEAF_LIGHT, OLIVE, PALE, SILVER_DARK, SILVER_LIGHT, TAN, WOOD, WOOD_DARK, WOOD_LIGHT,
  ears, elfLegs, face, inked, leaf, pullOf, strand,
} from './sprites-elf.js';

const TAU = Math.PI * 2;

/** An acorn as big as a head, its cap up when `spin` is 0. */
export function acorn(ctx, x, y, r, spin) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.scale(r / 10, r / 10);
  inked(ctx, 'M-8.6 -2 C-9 6 -4 10.6 0 13 C4 10.6 9 6 8.6 -2Z', '#a8682c', '#5b3414', 1.6);
  inked(ctx, 'M-6.4 -1 C-6.6 5 -3.6 8.4 -1.4 9.6 C-3.4 5 -3.4 2 -3 -1Z', '#d99a52');
  inked(ctx, 'M-10.4 -1.4 C-10.8 -8.4 -5 -11.4 0 -11.4 C5 -11.4 10.8 -8.4 10.4 -1.4 Q0 2 -10.4 -1.4Z', '#6d4a26', '#3f2812', 1.6);
  for (const [px, py] of [[-6.4, -4], [-2.2, -3.2], [2.2, -3.2], [6.4, -4], [-4.2, -7], [0, -6.8], [4.2, -7]]) ellipse(ctx, px, py, 1.7, 1.3, '#a07a48');
  rect(ctx, -1.2, -14.4, 2.6, 4, '#3f2812');
  ctx.restore();
}

// How far the sapling has whipped up: 0 bent back, 1 straight after a shot.
function whip(u) {
  if (u.attackAnim > 0) return Math.min(1, (1 - u.attackAnim / 0.3) * 2.6);
  const total = u.def?.cooldown || 0;
  if (!(u.cooldown > 0) || !total) return 0;
  const since = 1 - u.cooldown / total;
  return since < 0.3 ? 1 : Math.max(0, 1 - (since - 0.3) / 0.45);
}

// A slice of a log, standing along the keel line.
function slice(ctx, P, l, b, r, spin) {
  const ring = (d) => {
    const pts = [];
    for (let k = 0; k < 12; k++) pts.push(P(l + Math.cos((k / 12) * TAU) * r * d, b, r + Math.sin((k / 12) * TAU) * r * d));
    return pts;
  };
  shape(ctx, ring(1.06), '#4a331d');
  shape(ctx, ring(0.84), '#d1a870');
  shape(ctx, ring(0.56), '#b98d55');
  shape(ctx, ring(0.42), '#dcb984');
  pole(ctx, P(l, b, r), P(l + Math.cos(spin) * r * 0.8, b, r + Math.sin(spin) * r * 0.8), 1.1, '#7a5230');
  const [x, y] = P(l, b, r);
  ellipse(ctx, x, y, 1.5, 1.5, '#4a331d');
}

// The crew: she keeps the rope, he pushes and hopes that it goes the right way.
function hand(ctx, P, l, b, tc, u, him) {
  const [x, y] = P(l, b, 0);
  const skin = him ? PALE : BROWN;
  ctx.save();
  ctx.translate(x, y - 7);
  ctx.scale((P.c >= 0 ? 1 : -1) * 0.74, 0.74);
  ellipse(ctx, 0, 11, 7, 2.6, 'rgba(0,0,0,0.25)');
  elfLegs(ctx, u, him ? '#8d7a5e' : '#6d5a44', '#4f3320');
  if (him) ctx.rotate(0.16);
  if (!him) strand(ctx, [-2.6, -14, -6.4, -10, -7, -4], 3.6, '#3a2418');
  poly(ctx, [-4.6, -6.6, 4.6, -6.6, 5.8, 5.6, -5.8, 5.6], him ? CREAM : tc.main);
  poly(ctx, [2, -6.6, 4.6, -6.6, 5.8, 5.6, 2.4, 5.6], him ? '#cdbd97' : tc.dark);
  if (him) poly(ctx, [-4.8, -7, 4.8, -7, 3.6, -3.6, -3.6, -3.6], tc.main);
  rect(ctx, -5.2, 0, 10.4, 1.9, '#7a5230');
  ears(ctx, skin);
  face(ctx, skin);
  if (him) inked(ctx, 'M5.6 -13 L3.4 -14.2 L4.4 -17.4 L0.6 -16.2 L-1.8 -18.2 L-3.4 -15.4 L-6 -14 L-4.8 -9.6 L-2.6 -13 L2 -13.6Z', '#dca745');
  else {
    inked(ctx, 'M5.2 -13 C4.2 -17.6 -0.6 -17.8 -2.8 -16.4 C-5.2 -14.6 -5.2 -11.4 -4.4 -9 C-2.4 -13.4 1.4 -14.6 5.2 -13Z', '#3a2418');
    rect(ctx, -4.6, -14.6, 9.6, 1.6, tc.light);
  }
  strand(ctx, [1, -4, 8, him ? -4.6 : -3], 2.8, him ? CREAM : tc.light);
  ellipse(ctx, 8.4, him ? -4.6 : -3, 1.9, 1.9, skin[0]);
  ctx.restore();
}

/** A young tree on wheels, bent back with a rope until it wants to be straight again. */
function drawAcornSlinger(ctx, u, tc, P) {
  const s = whip(u);
  const spin = u.moving ? -u.walkAnim * 2.2 : 0.7;
  const parts = [];
  for (const d of [-1, 1]) {
    for (const l of [-10, 10]) parts.push([l, d * 9.6, () => slice(ctx, P, l, d * 9.6, 5.8, spin + l)]);
    parts.push([0, d * 7, () => {
      pole(ctx, P(-16, d * 7, 6.5), P(16, d * 7, 6.5), 5, WOOD_DARK);
      pole(ctx, P(-16, d * 7, 7.3), P(16, d * 7, 7.3), 2.8, WOOD_LIGHT);
      // Roots grip the frame.
      strand(ctx, [...P(5, 0, 10), ...P(1, d * 4, 9.4), ...P(-3, d * 7, 6)], 2.6, WOOD_DARK);
      strand(ctx, [...P(6, 0, 10), ...P(11, d * 4, 9.6), ...P(13, d * 7, 6)], 2.6, WOOD);
    }]);
  }
  parts.push([-14, 0, () => pole(ctx, P(-14, -8, 7), P(-14, 8, 7), 3.2, WOOD)]);
  // A leaf-shaped screen in front, in the color of the side.
  parts.push([16, 0, () => {
    const at = (b, h) => P(15.5, b, h);
    shape(ctx, [at(0, 3), at(7.6, 8), at(7.4, 14), at(0, 23), at(-7.4, 14), at(-7.6, 8)], SILVER_DARK);
    shape(ctx, [at(0, 4.6), at(6.2, 8.8), at(6, 13.6), at(0, 21), at(-6, 13.6), at(-6.2, 8.8)], tc.main);
    shape(ctx, [at(0, 4.6), at(6.2, 8.8), at(6, 13.6), at(0, 21)], tc.dark);
    pole(ctx, at(0, 3.4), at(0, 20.4), 1.6, CREAM);
    for (const h of [8, 12]) for (const b of [-4.4, 4.4]) pole(ctx, at(0, h), at(b, h + 3), 1, CREAM);
  }]);
  // From the root over the bend to the cup at its tip.
  const lerp = (a, b) => a + (b - a) * s;
  const root = P(6, 0, 8);
  const bend = P(lerp(11, 4), 0, lerp(40, 26));
  const tip = P(lerp(-17, 12), 0, lerp(16, 40));
  const on = (t) => mix(mix(root, bend, t), mix(bend, tip, t), t);
  parts.push([lerp(-5, 7), 0, () => {
    ctx.lineCap = 'round';
    for (const [w, color, off] of [[1.4, WOOD_DARK, 0], [0, '#a07c50', 0], [-3, '#cfae7c', -0.7]]) {
      for (let k = 0; k < 6; k++) {
        const a = on(k / 6);
        const b = on((k + 1) / 6);
        pole(ctx, [a[0] + off, a[1]], [b[0] + off, b[1]], Math.max(0.8, 6 - k * 0.6 + w), color);
      }
    }
    ctx.lineCap = 'butt';
    // It has not given up being a tree.
    for (const [t, a, c] of [[0.32, -2.4, LEAF], [0.4, -0.4, LEAF_LIGHT], [0.56, -1.9, LEAF_LIGHT], [0.62, -0.9, LEAF], [0.76, -1.2, LEAF_LIGHT]]) {
      const [x, y] = on(t);
      leaf(ctx, x, y, x + Math.cos(a) * 9, y + Math.sin(a) * 9, 2.4, c, LEAF_DARK);
    }
    const [x, y] = on(0.2);
    rect(ctx, x - 4, y - 1.8, 8, 3.6, tc.main);
    rect(ctx, x - 4, y - 1.8, 8, 1, tc.light);
    if (s < 0.2) acorn(ctx, tip[0], tip[1] - 9.4, 7.2, 0.2);
    poly(ctx, [tip[0] - 6.6, tip[1] - 3.4, tip[0] + 6.6, tip[1] - 3.4, tip[0] + 4, tip[1] + 2.6, tip[0] - 4, tip[1] + 2.6], WOOD, WOOD_DARK);
    rect(ctx, tip[0] - 7, tip[1] - 4.2, 14, 1.8, tc.main);
  }]);
  // The rope from her hands to the tip; it hangs loose after the shot.
  parts.push([-20, -5, () => {
    const hold = P(-23, -4.6, 9);
    const m = mix(hold, tip, 0.5);
    ctx.strokeStyle = '#efe2bd';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(...hold);
    ctx.quadraticCurveTo(m[0], m[1] + 2 + s * 16, tip[0], tip[1]);
    ctx.stroke();
    ctx.lineWidth = 1;
  }]);
  parts.push([-26, -5, () => hand(ctx, P, -26, -5, tc, u, false)]);
  parts.push([-23, 7, () => hand(ctx, P, -23, 7, tc, u, true)]);
  stack(P, parts);
}

// ---------------------------------------------------------------------------
// The Moth Rider

const DUST = '#a98a63';
const DUST_DARK = '#75583a';
const FUR = '#efe3c6';

// A soft closed outline through points.
function soft(ctx, pts, fill, edge) {
  const n = pts.length;
  ctx.beginPath();
  ctx.moveTo(...mix(pts[n - 1], pts[0], 0.5));
  for (let i = 0; i < n; i++) ctx.quadraticCurveTo(...pts[i], ...mix(pts[i], pts[(i + 1) % n], 0.5));
  ctx.fillStyle = fill;
  ctx.fill();
  if (!edge) return;
  ctx.strokeStyle = edge;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.lineWidth = 1;
}

const FORE = [[9, 2], [19, 10], [20, 30], [8, 37], [-2, 30], [-3, 14], [-1, 2]];
const HIND = [[1, 2], [-3, 26], [-12, 31], [-21, 22], [-18, 8], [-8, 1]];

function mothWing(ctx, P, d, beat, late, tc) {
  const at = ([l, b]) => P(l, b * d * (1 - 0.1 * Math.abs(beat)), 5 + beat * b * 0.36 + late * Math.max(0, b - 14) * 0.3);
  const wing = (outline, [cl, cb], r, eye) => {
    const grow = (k) => outline.map(([l, b]) => at([cl + (l - cl) * k, cb + (b - cb) * k]));
    soft(ctx, outline.map(at), DUST, DUST_DARK);
    soft(ctx, grow(0.86), CREAM);
    soft(ctx, grow(0.7), '#dcc79c');
    soft(ctx, grow(0.62), CREAM);
    // The round eye that keeps birds, and drakes, at a distance.
    const disc = (k, fill, dl = 0, db = 0) => {
      const pts = [];
      for (let i = 0; i < 10; i++) pts.push(at([eye[0] + dl + Math.cos((i / 10) * TAU) * r * k, eye[1] + db + Math.sin((i / 10) * TAU) * r * k]));
      soft(ctx, pts, fill);
    };
    disc(1.5, DUST_DARK);
    disc(1.26, tc.main);
    disc(0.68, tc.dark);
    disc(0.46, '#1d1712');
    disc(0.22, '#ffffff', r * 0.24, -r * 0.2);
  };
  wing(HIND, [-9, 14], 4, [-11, 18]);
  wing(FORE, [8, 18], 5.4, [9, 23]);
  pole(ctx, at([8, 2]), at([17, 14]), 2.4, DUST_DARK);
}

function mothRider(ctx, P, u, tc) {
  const [x, y] = P(-2, 0, 11);
  ctx.save();
  ctx.translate(x, y - 5);
  ctx.scale(P.c >= -0.02 ? 0.82 : -0.82, 0.82);
  strand(ctx, [-3, -13, -8, -12, -11.4, -8], 3.6, '#a5542a');
  poly(ctx, [-2, 2, 3, 2, 5.4, 7, 1.4, 8.6], '#6d5a44');
  poly(ctx, [-4.4, -6.6, 4.4, -6.6, 5, 4.6, -5, 4.6], CREAM);
  poly(ctx, [-4.8, -6.8, 4.8, -6.8, 3, -2.4, -3, 1.6, -8.4, 2.4], tc.main);
  rect(ctx, -5, 1.4, 10, 1.8, '#7a5230');
  ears(ctx, TAN);
  face(ctx, TAN);
  inked(ctx, 'M5.2 -13 C4.2 -17.6 -0.6 -17.8 -2.8 -16.4 C-5.2 -14.6 -5.2 -11.4 -4.4 -8 C-2.4 -13.4 1.4 -14.6 5.2 -13Z', '#b8602f');
  // Her bow, and an arrow on it as the shot falls due.
  const pull = pullOf(u);
  ctx.strokeStyle = '#6b4220';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(6, -14);
  ctx.quadraticCurveTo(14.6, -4, 6, 6);
  ctx.stroke();
  ctx.strokeStyle = '#efe9d8';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(6, -14);
  ctx.lineTo(6 - pull * 4, -4);
  ctx.lineTo(6, 6);
  ctx.stroke();
  ctx.lineWidth = 1;
  if (pull > 0.4) {
    rect(ctx, 6 - pull * 4, -4.6, 12, 1.2, '#d9c7a0');
    poly(ctx, [16, -6, 20, -4, 16, -2], SILVER_LIGHT);
  }
  strand(ctx, [1, -4, 9, -4], 2.4, CREAM);
  ellipse(ctx, 10, -4, 1.9, 1.9, TAN[0]);
  ctx.restore();
}

function drawMoth(ctx, u, tc, P, time) {
  const phase = time * 3.6 + (u.id || 0) * 1.7;
  const beat = Math.sin(phase);
  const late = Math.sin(phase - 0.8);
  const far = P.c >= 0 ? -1 : 1;
  const torso = () => {
    ctx.lineCap = 'round';
    for (const [w, up, color] of [[2, 0, DUST_DARK], [0, 0.6, FUR]]) {
      pole(ctx, P(-15, 0, 3 + up), P(-3, 0, 4.6 + up), 7 + w, color);
      pole(ctx, P(-5, 0, 5 + up), P(5, 0, 5.4 + up), 10 + w, color);
    }
    for (const l of [-14, -10.6, -7.4]) pole(ctx, P(l, -2.4, 5.4), P(l, 2.4, 5.4), 1.6, DUST);
    // The saddle.
    pole(ctx, P(-5, 0, 7), P(1, 0, 7), 9.4, tc.dark);
    pole(ctx, P(-4.4, 0, 7.8), P(0.4, 0, 7.8), 7.4, tc.main);
    ctx.lineCap = 'butt';
  };
  const headPart = () => {
    // A collar of fur; nobody can fly in the cold without one.
    const [cx, cy] = P(8, 0, 6);
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * TAU;
      ellipse(ctx, cx + Math.cos(a) * 4.6, cy + Math.sin(a) * 3.8, 3.4, 3, k % 2 ? '#fdf6e4' : FUR);
    }
    ellipse(ctx, cx, cy, 5, 4.2, '#fdf6e4');
    const [x, y] = P(13, 0, 6.6);
    const feelers = () => {
      for (const b of [-1, 1]) {
        const p0 = P(14, b * 1.6, 9);
        const p1 = P(20, b * 5, 16);
        const p2 = P(24, b * 11, 14);
        strand(ctx, [...p0, ...mix(p0, p1, 0.6), ...p1, ...p2], 1.4, DUST_DARK);
        for (const t of [0.15, 0.45, 0.75, 1]) {
          const [fx, fy] = mix(p1, p2, t);
          strand(ctx, [fx - 2.2, fy - 2.4, fx, fy, fx + 2.2, fy - 2.4], 0.9, DUST_DARK);
        }
      }
    };
    if (P.s < 0) feelers();
    ellipse(ctx, x, y, 4.6, 4.2, DUST_DARK);
    ellipse(ctx, x, y - 0.4, 3.9, 3.5, FUR);
    for (const b of [-2.9, 2.9]) {
      if (P.depth(3, b) < -1.4) continue;
      const [ex, ey] = P(15, b, 7.4);
      ellipse(ctx, ex, ey, 2.1, 2.2, '#1d1712');
      ellipse(ctx, ex - 0.6, ey - 0.7, 0.7, 0.7, '#ffffff');
    }
    if (P.s >= 0) feelers();
  };
  mothWing(ctx, P, far, beat, late, tc);
  if (P.s >= 0) {
    torso();
    mothRider(ctx, P, u, tc);
    headPart();
  } else {
    headPart();
    torso();
    mothRider(ctx, P, u, tc);
  }
  mothWing(ctx, P, -far, beat, late, tc);
}

// ---------------------------------------------------------------------------
// The Dandelion Drifter

/** She sits on a swing at (0, 0); the seed hangs below her and its hairs hold the wind above. */
function drawDandelion(ctx, u, tc, P, time) {
  const t = time + (u.id || 0) * 1.3;
  const sway = Math.sin(t * 1.3) * 1.6;
  const [lx, ly] = u.moving ? P(5, 0, 0) : [0, 0];
  const X = sway + lx;
  const Y = -23 + ly;
  const look = P.c >= 0 ? 1 : -1;
  // Ribbons stream behind.
  for (const [b, c] of [[-3, tc.dark], [3, tc.main]]) {
    const at = (k) => {
      const [x, y] = P(-k * 25, b * (1 + k), 0);
      return [X + x, Y + 6 + y * 0.6 + k * 10 + Math.sin(t * 5 - k * 5 + b) * 2 * k];
    };
    strand(ctx, [X, Y + 6, ...at(0.3), ...at(0.6), ...at(1)], 2.6, c);
  }
  // Stalk and seed.
  strand(ctx, [X, Y, X * 0.5, -10, 0, 6], 2.4, '#7c8c3e');
  strand(ctx, [X - 0.4, Y, X * 0.5 - 0.4, -10, -0.4, 6], 0.9, '#c6d684');
  inked(ctx, 'M0 4 C5 6 5 14 0 20 C-5 14 -5 6 0 4Z', '#7a4f26', '#472c12', 1.2);
  strand(ctx, [-1.6, 7, -2, 11, -0.6, 16], 1.1, '#b98550');
  for (const y of [8, 11.4]) rect(ctx, 1, y, 2.6, 1, '#472c12');
  // The swing, with somebody small on it.
  for (const x of [-6, 6]) pole(ctx, [x, 3], [X * 0.8, Y + 10], 0.9, '#e9dcb8');
  ctx.save();
  ctx.scale(look, 1);
  const kick = Math.sin(t * 2.6) * 1.6;
  strand(ctx, [-1, 2, 4.6, 3.4, 6 + kick, 9], 2.6, '#8d6b47');
  strand(ctx, [5.4 + kick, 9, 8 + kick, 9.6], 2.6, '#4f3320');
  ctx.translate(-1.4, -0.6);
  ctx.scale(0.78, 0.78);
  poly(ctx, [-4.2, -6.6, 4, -6.6, 4.8, 4.6, -5, 4.6], tc.main);
  poly(ctx, [1.6, -6.6, 4, -6.6, 4.8, 4.6, 2, 4.6], tc.dark);
  poly(ctx, [-4.6, -7, 4.6, -7, 4, -4, -4, -4], CREAM);
  strand(ctx, [-3.6, -6, -8.6, -3.4 + kick * 0.4], 2.4, tc.main);
  ears(ctx, OLIVE);
  face(ctx, OLIVE);
  inked(ctx, 'M5.4 -13 C4.6 -18.4 -2 -19 -4.4 -16 C-7 -13 -5.6 -8.6 -3.6 -8 C-3.8 -11.4 -1.4 -14 5.4 -13Z', '#7b3d22');
  ellipse(ctx, -3.6, -17.4, 2.9, 2.6, '#7b3d22');
  // The spyglass.
  strand(ctx, [1, -4, 6, -8.4], 2.4, CREAM);
  strand(ctx, [3.4, -10.8, 10.4, -11.8], 2.4, '#8a6a2a');
  strand(ctx, [9.4, -11.6, 15, -12.6], 3.4, '#e0b750');
  ellipse(ctx, 6.4, -9.8, 1.8, 1.8, OLIVE[0]);
  ctx.restore();
  rect(ctx, -7.2, 2.6, 14.4, 2.4, tc.main);
  rect(ctx, -7.2, 2.6, 14.4, 0.9, tc.light);
  // The hairs: a white parasol, thin enough to see the sky through.
  const breath = 1 + Math.sin(t * 2.1) * 0.04;
  ellipse(ctx, X, Y - 12, 20 * breath, 11, 'rgba(255,255,255,0.22)');
  ellipse(ctx, X, Y - 13, 13 * breath, 7.4, 'rgba(255,255,255,0.24)');
  const tips = [];
  for (let k = 0; k < 13; k++) {
    const a = -Math.PI + (k / 12) * Math.PI;
    tips.push([X + Math.cos(a) * 21.6 * breath, Y - 8.4 + Math.sin(a) * 14.6]);
  }
  for (let k = 0; k < 8; k++) tips.push([X + (-14 + k * 4) * breath, Y - 12.6 + Math.abs(k - 3.5) * 1.1]);
  ctx.beginPath();
  for (const [x, y] of tips) {
    ctx.moveTo(X, Y);
    ctx.quadraticCurveTo(X + (x - X) * 0.4, Y + (y - Y) * 0.72, x, y);
  }
  ctx.strokeStyle = 'rgba(118,128,112,0.55)';
  ctx.lineWidth = 1.7;
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.beginPath();
  for (const [x, y] of tips) {
    const a = Math.atan2(y - Y, x - X);
    for (const d of [-0.9, -0.3, 0.3, 0.9]) {
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a + d) * 4.2, y + Math.sin(a + d) * 4.2);
    }
  }
  ctx.stroke();
  ctx.lineWidth = 1;
  ellipse(ctx, X, Y, 2.6, 2, '#c6d684');
}

// ---------------------------------------------------------------------------
// Where they came down

/** A moth that won't fly again, around (0, 0). */
export function drawFallenMoth(ctx, tc) {
  poly(ctx, [-2, 1, -12, -10, -28, -8, -24, 3, -10, 6], DUST);
  poly(ctx, [-4, 1, -13, -8, -25, -6, -22, 2, -10, 4], CREAM);
  ellipse(ctx, -17, -2.4, 4.4, 2.8, tc.main);
  ellipse(ctx, -17, -2.4, 2, 1.3, '#1d1712');
  poly(ctx, [3, 1, 14, -11, 29, -4, 24, 5, 9, 7], DUST);
  poly(ctx, [5, 1, 14, -8.6, 26, -3, 22, 3.6, 9, 5], CREAM);
  ellipse(ctx, 17, -1.6, 4.6, 3, tc.main);
  ellipse(ctx, 17, -1.6, 2.1, 1.4, '#1d1712');
  ellipse(ctx, 0, 2, 10, 4.4, DUST_DARK);
  ellipse(ctx, 0, 1.4, 9, 3.6, FUR);
  rect(ctx, -3.4, -2, 6, 6, tc.dark);
  ellipse(ctx, 10, 4, 3.6, 3, '#fdf6e4');
  strand(ctx, [12, 3, 16, 0, 20, 1], 1.2, DUST_DARK);
}

/** Loose hairs, the seed and a swing nobody sits on. */
export function drawFallenDandelion(ctx, tc) {
  for (let k = 0; k < 11; k++) {
    const a = -2.7 + k * 0.23;
    strand(ctx, [6, 2, 6 + Math.cos(a) * 21, 2 + Math.sin(a) * 11], 1.1, k % 2 ? '#ffffff' : '#dfe4d8');
    ellipse(ctx, 6 + Math.cos(a) * 21, 2 + Math.sin(a) * 11, 1.8, 1.3, 'rgba(255,255,255,0.9)');
  }
  strand(ctx, [6, 2, -8, 6, -16, 5], 2.4, '#7c8c3e');
  inked(ctx, 'M-14 5 C-18 1 -25 2 -29 6 C-25 9 -18 9 -14 5Z', '#7a4f26', '#472c12', 1.2);
  rect(ctx, -6, 6, 13, 2.6, tc.main);
  strand(ctx, [6, 3, 14, 8, 22, 6], 2.4, tc.dark);
}

export const ELF_TURNING = { catapult: drawAcornSlinger, scout: drawDandelion, flyer: drawMoth };
