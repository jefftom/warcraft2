// The unarmed scouts of the air for the classic view: a balloon with somebody
// and a spyglass in its basket, and an orc under a kite of hides.

import { ellipse, poly, rect } from './sprite-kit.js';
import { mix, pole, shape } from './sprites-sea.js';
import { drawFallenDandelion } from './sprites-elf-air.js';

const CREAM = '#f3e8cc';
const WICKER = '#b98a4c';
const WICKER_DARK = '#7d5628';
const BONE = '#efe6cc';
const HIDE = '#a9764a';
const GREEN = '#7fae46';

/** The balloon over (0, 0), where the basket hangs. `P` places points by heading, side and height. */
export function drawBalloon(ctx, u, tc, P, time) {
  const t = time + (u.id || 0) * 1.3;
  const sway = Math.sin(t * 1.4) * 1.2;
  const X = sway;
  const Y = -27;
  // Ropes, at the back first.
  for (const [a, b] of [[-5, -10], [5, 10], [-2, -4], [2, 4]]) pole(ctx, [a, -3], [X + b, Y + 11], 0.9, '#4a3a26');
  // The rotor at the back, which only turns under way.
  const rotor = () => {
    const [rx, ry] = P(-9, 0, 1);
    pole(ctx, [0, 1], [rx, ry], 1.6, '#5a4a3a');
    const spin = u.moving ? Math.abs(Math.sin(t * 17)) : 0.9;
    ellipse(ctx, rx, ry, 1.2 + 1.5 * Math.abs(P.s), 6 * spin + 0.8, 'rgba(232,225,205,0.75)');
    ellipse(ctx, rx, ry, 1.3, 1.3, '#c9a23a');
  };
  if (P.s >= 0) rotor();
  // The scout, up to the shoulders in the basket, and the spyglass.
  const look = P.c >= 0 ? 1 : -1;
  ellipse(ctx, 0, -3, 4, 3.4, tc.dark);
  ellipse(ctx, 0, -8, 3.5, 3.5, '#e9b98d');
  ellipse(ctx, 0, -9.6, 3.9, 2.8, '#6b4623');
  rect(ctx, -3.4, -9.4, 6.8, 1.6, '#c9a23a');
  const [gx, gy] = P(10, 2 * look, 7);
  pole(ctx, [2 * look, -6.6], mix([2 * look, -6.6], [gx, gy], 0.6), 2, '#8a6a2a');
  pole(ctx, mix([2 * look, -6.6], [gx, gy], 0.5), [gx, gy], 2.8, '#d9b44a');
  // Basket, with sandbags.
  poly(ctx, [-6.6, -3, 6.6, -3, 5.2, 6, -5.2, 6], WICKER, WICKER_DARK);
  for (const y of [-0.4, 2.4]) rect(ctx, -6, y, 12, 1, WICKER_DARK);
  for (const x of [-3.4, 0, 3.4]) rect(ctx, x - 0.4, -2, 0.8, 7.4, 'rgba(90,58,24,0.6)');
  rect(ctx, -7.2, -4, 14.4, 2, tc.main);
  ellipse(ctx, -6.6, 2.4, 1.9, 2.5, '#d8c69a');
  ellipse(ctx, 6.6, 2.4, 1.9, 2.5, '#d8c69a');
  if (P.s < 0) rotor();
  // The bag: broad stripes that narrow towards the edge.
  poly(ctx, [X - 5, Y + 17, X + 5, Y + 17, X + 9.5, Y + 9, X - 9.5, Y + 9], tc.dark);
  ellipse(ctx, X, Y, 16, 16.5, tc.dark);
  ellipse(ctx, X, Y - 0.4, 15.2, 15.7, tc.main);
  ellipse(ctx, X, Y - 0.4, 11, 15.7, CREAM);
  ellipse(ctx, X, Y - 0.4, 5.2, 15.7, tc.main);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(X, Y, 16, 16.5, 0, 0, Math.PI * 2);
  ctx.clip();
  ellipse(ctx, X - 3.5, Y - 4, 17.5, 17, 'rgba(0,0,0,0)');
  ctx.beginPath();
  ctx.rect(X - 20, Y - 20, 40, 40);
  ctx.ellipse(X - 3.4, Y - 4.2, 16.5, 17, 0, 0, Math.PI * 2, true);
  ctx.fillStyle = 'rgba(20,12,30,0.24)';
  ctx.fill();
  ctx.restore();
  ellipse(ctx, X - 6, Y - 7.5, 3.4, 4.6, 'rgba(255,255,255,0.32)');
  rect(ctx, X - 5.4, Y + 15.4, 10.8, 2.2, '#c9a23a');
  // A pennant on top streams out behind.
  const [px, py] = P(-13, Math.sin(t * 6) * 2.4, 0);
  poly(ctx, [X, Y - 22, X + px, Y - 20 + py * 0.5, X, Y - 17.6], tc.light);
  pole(ctx, [X, Y - 16], [X, Y - 22.5], 1.2, '#5a4a3a');
}

/** The kite over (0, 0), with its orc hanging below. */
export function drawKite(ctx, u, tc, P, time) {
  const t = time + (u.id || 0) * 1.7;
  const lift = Math.sin(t * 2.3) * 1.6;
  const flap = Math.sin(t * 9) * 0.8;
  // A tail of knotted rags.
  const tail = [];
  for (let k = 0; k <= 7; k++) tail.push(P(-10 - k * 3.6, Math.sin(t * 5 - k * 0.8) * (0.8 + k * 0.6), 7 - k * 0.5 + lift));
  for (let k = 0; k < 7; k++) pole(ctx, tail[k], tail[k + 1], 1.1, '#5a4028');
  for (const k of [2, 4, 6]) {
    const [x, y] = tail[k];
    poly(ctx, [x - 3, y - 2, x + 3, y + 2, x + 3, y - 2, x - 3, y + 2], k === 4 ? CREAM : tc.main);
  }
  // The orc: hands on the bar, legs streaming behind.
  const kick = Math.sin(t * 3) * 1.4;
  for (const b of [-1.8, 1.8]) {
    ctx.lineCap = 'round';
    pole(ctx, P(-2, b, -8), P(-10, b, -9 + (b > 0 ? kick : -kick)), 3, '#5a4028');
    pole(ctx, P(-9, b, -9 + (b > 0 ? kick : -kick)), P(-12, b, -9 + (b > 0 ? kick : -kick)), 3, '#3a2a1c');
  }
  pole(ctx, P(-3, 0, -7), P(4, 0, -5), 7, tc.dark);
  for (const b of [-4, 4]) pole(ctx, P(3, b * 0.7, -5), P(6, b, 1), 2.2, GREEN);
  ctx.lineCap = 'butt';
  const [hx, hy] = P(7, 0, -4);
  ellipse(ctx, hx, hy, 3.9, 3.7, '#567a2e');
  ellipse(ctx, hx, hy - 0.4, 3.4, 3.2, GREEN);
  rect(ctx, hx - 3, hy - 2.2, 6, 1.7, '#3a2a1c');
  if (P.s >= -0.2) {
    ellipse(ctx, hx - 1.4, hy - 1.3, 1, 1, '#f3d25a');
    ellipse(ctx, hx + 1.4, hy - 1.3, 1, 1, '#f3d25a');
    rect(ctx, hx - 1.9, hy + 0.8, 0.9, 1.6, BONE);
    rect(ctx, hx + 1, hy + 0.8, 0.9, 1.6, BONE);
  }
  pole(ctx, P(6, -5, 1 + lift * 0.5), P(6, 5, 1 + lift * 0.5), 1.8, BONE);
  // The hide, one half after the other: the far one first.
  const at = (l, b, h) => P(l, b, h + lift);
  const half = (d) => {
    const nose = at(16, 0, 8);
    const tip = at(-9, 26 * d, 10 + flap * d);
    const notch = at(-5, 13 * d, 8);
    const back = at(-11, 0, 9);
    for (const b of [6, 3]) pole(ctx, at(0, b * d, 8), at(6, 4 * d, -7), 0.7, '#4a3a26');
    shape(ctx, [nose, tip, notch, back], '#6e4826');
    shape(ctx, [nose, mix(nose, tip, 0.96), mix(notch, nose, 0.05), mix(back, nose, 0.05)], HIDE);
    // Painted in the colors of the clan, with a patch where it once tore.
    shape(ctx, [mix(nose, tip, 0.42), mix(nose, tip, 0.8), mix(notch, mix(nose, tip, 0.8), 0.35), mix(back, mix(nose, tip, 0.42), 0.42)], tc.main);
    shape(ctx, [mix(nose, tip, 0.42), mix(nose, tip, 0.52), mix(notch, mix(nose, tip, 0.52), 0.4), mix(back, mix(nose, tip, 0.42), 0.42)], tc.light);
    ctx.lineCap = 'round';
    pole(ctx, nose, tip, 2, BONE);
    pole(ctx, nose, notch, 1.2, BONE);
    ctx.lineCap = 'butt';
  };
  const far = P.c >= 0 ? -1 : 1;
  half(far);
  half(-far);
  ctx.lineCap = 'round';
  pole(ctx, at(17, 0, 8.6), at(-11, 0, 9.4), 2.2, BONE);
  ctx.lineCap = 'butt';
  // A small skull at the front, for luck.
  const [sx, sy] = at(16, 0, 9);
  ellipse(ctx, sx, sy, 2.8, 2.5, BONE);
  if (P.s >= -0.3) {
    ellipse(ctx, sx - 1, sy, 0.7, 0.8, '#2a1f14');
    ellipse(ctx, sx + 1, sy, 0.7, 0.8, '#2a1f14');
  }
}

/** What is left of each where it came down, around (0, 0). */
export const FALLEN_SCOUTS = {
  human(ctx, tc) {
    // An empty bag, folded over its basket.
    poly(ctx, [-24, 4, -16, -5, -4, -7, 8, -4, 18, -6, 25, 3, 14, 8, -8, 9], tc.dark);
    poly(ctx, [-20, 3, -14, -4, -5, -5, -7, 7], tc.main);
    poly(ctx, [-3, -5, 7, -3, 6, 7, -5, 7], CREAM);
    poly(ctx, [9, -3, 17, -4, 21, 3, 13, 6, 8, 7], tc.main);
    poly(ctx, [-3, 2, 8, 0, 9, 8, -1, 9], WICKER, WICKER_DARK);
  },
  orc(ctx, tc) {
    poly(ctx, [-24, -4, 2, -9, 5, 3, -8, 8], HIDE);
    poly(ctx, [-14, -4, -4, -7, -2, 3, -9, 5], tc.main);
    poly(ctx, [6, -5, 24, 2, 10, 8, 4, 3], '#8a5c36');
    pole(ctx, [-24, -4], [5, -9], 2, BONE);
    pole(ctx, [5, 5], [24, 2], 2, BONE);
  },
  elf: drawFallenDandelion,
};
