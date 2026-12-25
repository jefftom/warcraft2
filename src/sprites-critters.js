// The animals of critters.js in the classic view.

import { ellipse, poly, rect } from './sprite-kit.js';

const DRAW = {
  sheep(ctx, step, down) {
    for (const [x, k] of [[-5, 1], [-2.5, -1], [3, 1], [5.5, -1]]) rect(ctx, x + step * k * 1.4 - 1, -5, 2, 5, '#3d352f');
    ellipse(ctx, 0, -8.5, 8, 5.5, '#c9c2b2');
    for (const [x, y, r] of [[-5, -9, 4], [-1.5, -11, 4.2], [2.5, -10.5, 4.2], [5, -8.5, 3.6], [0, -8, 5]]) ellipse(ctx, x, y, r, r * 0.9, '#f3eee2');
    ellipse(ctx, 9, -10 + down * 6, 3.4, 2.8, '#3d352f');
    ellipse(ctx, 7.6, -12 + down * 6, 2.2, 1.6, '#f3eee2');
    rect(ctx, 9.5, -11 + down * 6, 1.2, 1.2, '#fff');
  },
  penguin(ctx, step) {
    ctx.rotate(step * 0.14);
    ellipse(ctx, -2.2, -1, 2.6, 1.4, '#f2932b');
    ellipse(ctx, 2.6, -1, 2.6, 1.4, '#f2932b');
    ellipse(ctx, 0, -8, 5.2, 7.2, '#38425a');
    ellipse(ctx, 1.4, -7.4, 3.6, 5.8, '#f7f7f2');
    ellipse(ctx, 0.3, -15.5, 3.9, 3.7, '#38425a');
    ellipse(ctx, 1.9, -15, 2.2, 2.4, '#f7f7f2');
    poly(ctx, [3.4, -16, 7.4, -14.6, 3.4, -13.6], '#f2932b');
    rect(ctx, 2, -16.6, 1.3, 1.3, '#101218');
    ellipse(ctx, -3.6, -8, 1.5, 4.6, '#272f42');
  },
  boar(ctx, step, down) {
    for (const [x, k] of [[-6, 1], [-3.5, -1], [3, 1], [5.5, -1]]) rect(ctx, x + step * k * 1.6 - 1, -5, 2.4, 5, '#4b3a30');
    ellipse(ctx, 0, -8.5, 9, 5.5, '#8f7f70');
    ellipse(ctx, 3.5, -9.5, 5.5, 5, '#9b8a7a');
    for (let k = 0; k < 6; k++) poly(ctx, [-6 + k * 2.4, -12.5 - (k > 2 ? 1 : 0), -6.6 + k * 2.4, -16 - (k > 2 ? 1 : 0), -3.4 + k * 2.4, -12.8 - (k > 2 ? 1 : 0)], '#4b3a30');
    ellipse(ctx, 10, -8 + down * 3.5, 4, 3.2, '#a89584');
    ellipse(ctx, 13.4, -7.4 + down * 3.5, 1.5, 2, '#c98d7b');
    poly(ctx, [10.6, -6 + down * 3.5, 12.4, -10 + down * 3.5, 12, -5.6 + down * 3.5], '#f1e7cd');
    rect(ctx, 9.4, -9.8 + down * 3.5, 1.3, 1.3, '#14100c');
  },
};

export function drawCritter(ctx, c, kind, time) {
  const step = c.moving ? Math.sin(c.steps * 14) : 0;
  const rest = !c.moving && c.fear <= 0;
  const down = rest ? Math.min(1, Math.max(0, Math.sin((time + c.id * 2.3) * 0.55) * 3)) : 0;
  const up = (c.hop > 0 ? Math.sin(c.hop * Math.PI) * 9 : 0) + (c.spin > 0 ? Math.sin(c.spin * Math.PI) * 28 : 0) + Math.abs(step) * (c.fear > 0 ? 2.5 : 1);
  ctx.save();
  ctx.translate(c.x, c.y + 8);
  ellipse(ctx, 0, 0, kind === 'penguin' ? 6 : 9.5, 3, 'rgba(0,0,0,0.28)');
  ctx.translate(0, -up);
  if (Math.sin(c.dir) < 0) ctx.scale(-1, 1);
  if (c.spin > 0) {
    ctx.translate(0, -8);
    ctx.rotate(c.spin * c.spin * Math.PI * 6);
    ctx.translate(0, 8);
  }
  DRAW[kind](ctx, step, down);
  ctx.restore();
}
