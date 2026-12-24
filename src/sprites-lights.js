// Rings, discs, glints and light: what shots, spells and other passing things
// of the classic view are made of.

import { poly } from './sprite-kit.js';

const TAU = Math.PI * 2;

export function ring(ctx, x, y, rx, ry, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 1;
}

export function disc(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, TAU);
  ctx.fill();
}

/** A four-pointed glint. */
export function sparkle(ctx, x, y, r, color) {
  poly(ctx, [x, y - r * 1.6, x + r * 0.5, y, x, y + r * 1.6, x - r * 0.5, y], color);
  poly(ctx, [x - r * 1.2, y, x, y - r * 0.5, x + r * 1.2, y, x, y + r * 0.5], color);
}

/** A round light that fades out towards its edge. `color` is 'r,g,b'. */
export function haze(ctx, x, y, r, color, alpha) {
  if (r <= 0 || alpha <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${color},${alpha})`);
  g.addColorStop(1, `rgba(${color},0)`);
  disc(ctx, x, y, r, g);
}
