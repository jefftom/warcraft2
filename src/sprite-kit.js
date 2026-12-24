// Small drawing helpers shared by all the 2D art: shapes, walls, roofs and the
// parts that people and orcs are made of.

import { TEAM_COLORS, NEUTRAL } from './config.js';

export const SKIN = '#e8b98f';
export const ORC_SKIN = '#9cc653';
export const ORC_SHADE = '#759f3b';
export const ORC_DARK = '#435c24';
export const IVORY = '#f1e8cf';
export const HIDE = '#a87a49';
export const HIDE_DARK = '#7d5630';

export function team(owner) {
  return TEAM_COLORS[owner] || TEAM_COLORS[NEUTRAL];
}

export function hash(n) {
  n = (n ^ 61) ^ (n >>> 16);
  n = (n + (n << 3)) | 0;
  n ^= n >>> 4;
  n = Math.imul(n, 0x27d4eb2d);
  n ^= n >>> 15;
  return (n >>> 0) / 4294967296;
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (amt >= 0) {
    r += (255 - r) * amt;
    g += (255 - g) * amt;
    b += (255 - b) * amt;
  } else {
    r *= 1 + amt;
    g *= 1 + amt;
    b *= 1 + amt;
  }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

export function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function poly(ctx, pts, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export function rect(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

export function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined' && typeof document === 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function stoneWall(ctx, x, y, w, h, base = '#8d877c') {
  rect(ctx, x, y, w, h, base);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let row = 0; row * 7 < h; row++) {
    ctx.fillRect(x, y + row * 7, w, 1);
    for (let col = (row % 2) * 6; col < w; col += 12) ctx.fillRect(x + col, y + row * 7, 1, 7);
  }
  rect(ctx, x, y, w, 2, 'rgba(255,255,255,0.15)');
}

export function plankWall(ctx, x, y, w, h, base = '#8a5f37') {
  rect(ctx, x, y, w, h, base);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let col = 0; col < w; col += 6) ctx.fillRect(x + col, y, 1, h);
}

export function gableRoof(ctx, x, y, w, h, color, dark) {
  poly(ctx, [x - 4, y + h, x + w / 2, y, x + w + 4, y + h], color);
  poly(ctx, [x + w / 2, y, x + w + 4, y + h, x + w / 2, y + h], dark);
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  for (let k = 1; k < 5; k++) {
    const yy = y + (h * k) / 5;
    const half = ((w / 2 + 4) * k) / 5;
    ctx.beginPath();
    ctx.moveTo(x + w / 2 - half, yy);
    ctx.lineTo(x + w / 2 + half, yy);
    ctx.stroke();
  }
}

export function hipRoof(ctx, x, y, w, h, ridge, color, dark) {
  const r0 = x + (w - ridge) / 2;
  poly(ctx, [x - 4, y + h, r0, y, r0 + ridge, y, x + w + 4, y + h], color);
  poly(ctx, [r0 + ridge, y, x + w + 4, y + h, x + w / 2 + ridge / 2, y + h], dark);
  ctx.strokeStyle = 'rgba(0,0,0,0.15)';
  for (let k = 1; k < 4; k++) {
    const yy = y + (h * k) / 4;
    ctx.beginPath();
    ctx.moveTo(x - 4 + ((r0 - x + 4) * (4 - k)) / 4, yy);
    ctx.lineTo(x + w + 4 - ((x + w + 4 - r0 - ridge) * (4 - k)) / 4, yy);
    ctx.stroke();
  }
}

export function door(ctx, x, y, w, h) {
  rect(ctx, x, y + w / 2, w, h - w / 2, '#3b2615');
  ellipse(ctx, x + w / 2, y + w / 2, w / 2, w / 2, '#3b2615');
  rect(ctx, x + w / 2 - 0.5, y + 2, 1, h - 2, '#24170c');
}

export function windowAt(ctx, x, y, lit = true) {
  rect(ctx, x, y, 6, 7, '#2a2016');
  rect(ctx, x + 1, y + 1, 4, 5, lit ? '#f0c060' : '#3d4b5c');
  rect(ctx, x + 2.5, y + 1, 1, 5, '#2a2016');
}

export function flag(ctx, x, y, tc) {
  rect(ctx, x, y, 2, 18, '#5a4630');
  poly(ctx, [x + 2, y + 1, x + 13, y + 4, x + 2, y + 8], tc.main);
  poly(ctx, [x + 2, y + 5, x + 13, y + 4, x + 2, y + 8], tc.dark);
}

export function shadowBox(ctx, S) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(S / 2 + 4, S - 8, S / 2, S / 6, 0, 0, Math.PI * 2);
  ctx.fill();
}

// Upright rough logs with sharpened tops.
export function logWall(ctx, x, y, w, h, base = '#7d5a38', step = 7) {
  const n = Math.round(w / step);
  const lw = w / n;
  for (let k = 0; k < n; k++) {
    const lx = x + k * lw;
    const top = y + hash(k * 5 + w) * 5;
    const c = shade(base, (hash(k * 3 + h) - 0.5) * 0.24);
    poly(ctx, [lx, y + h, lx, top + 5, lx + lw / 2, top - 1, lx + lw, top + 5, lx + lw, y + h], c);
    poly(ctx, [lx + 0.5, top + 5, lx + lw / 2, top - 1, lx + lw - 0.5, top + 5], shade('#c39b68', -0.05));
    rect(ctx, lx, top + 5, 1.5, y + h - top - 5, 'rgba(255,235,200,0.16)');
    rect(ctx, lx + lw - 1.5, top + 5, 1.5, y + h - top - 5, 'rgba(0,0,0,0.32)');
  }
}

// A tusk planted at (x, y). The tip ends `lean` to the side; the belly bulges
// the other way.
export function tusk(ctx, x, y, h, lean, w = 6) {
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.quadraticCurveTo(x - w / 2 - lean * 0.75, y - h * 0.6, x + lean, y - h);
  ctx.quadraticCurveTo(x + w / 2 - lean * 0.45, y - h * 0.5, x + w / 2, y);
  ctx.closePath();
  ctx.fillStyle = IVORY;
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,50,20,0.55)';
  ctx.stroke();
  rect(ctx, x - w / 2 - 1, y - 4, w + 2, 4, '#5a4630');
}

export function stake(ctx, x0, y0, x1, y1, w, color = '#8a6540') {
  const l = Math.hypot(x1 - x0, y1 - y0);
  const nx = ((y0 - y1) / l) * (w / 2);
  const ny = ((x1 - x0) / l) * (w / 2);
  poly(ctx, [x0 - nx, y0 - ny, x1, y1, x0 + nx, y0 + ny], color, 'rgba(0,0,0,0.35)');
}

export function stitches(ctx, x0, y0, x1, y1, n) {
  ctx.strokeStyle = 'rgba(40,22,8,0.55)';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  for (let k = 1; k < n; k++) {
    const x = x0 + ((x1 - x0) * k) / n;
    const y = y0 + ((y1 - y0) * k) / n;
    ctx.moveTo(x - 2, y - 1);
    ctx.lineTo(x + 2, y + 1);
  }
  ctx.stroke();
}

// A sagging hide roof from ridge (y) to eaves (y + h) with a ragged hem.
// `stripe` widens from the ridge to the eaves and carries the team colour.
export function hideRoof(ctx, x, y, w, h, ridge, tc, stripe) {
  const cx = x + w / 2;
  const side = (half, foot) => {
    ctx.beginPath();
    ctx.moveTo(cx - half, y);
    ctx.quadraticCurveTo(cx - half - (foot - half) * 0.35, y + h * 0.65, cx - foot, y + h);
    const n = Math.max(2, Math.round(foot / 6));
    for (let k = 1; k <= n * 2; k++) ctx.lineTo(cx - foot + (foot * k) / n, y + h + (k % 2 ? 4 : 0));
    ctx.quadraticCurveTo(cx + half + (foot - half) * 0.35, y + h * 0.65, cx + half, y);
    ctx.closePath();
  };
  ctx.save();
  side(ridge / 2, w / 2 + 5);
  ctx.fillStyle = HIDE;
  ctx.fill();
  ctx.clip();
  poly(ctx, [cx + ridge / 2, y, cx + w, y, cx + w, y + h + 6, cx + w * 0.22, y + h + 6], HIDE_DARK);
  for (let k = 0; k < 7; k++) {
    ellipse(ctx, x + hash(k * 9 + w) * w, y + hash(k * 7 + h) * h, 3 + hash(k) * 5, 2 + hash(k * 2) * 3, k % 2 ? 'rgba(255,230,190,0.10)' : 'rgba(50,28,10,0.14)');
  }
  ctx.restore();
  ctx.save();
  side((ridge / 2) * 0.8, stripe / 2);
  ctx.fillStyle = tc.main;
  ctx.fill();
  ctx.clip();
  poly(ctx, [cx + ridge * 0.2, y, cx + w, y, cx + w, y + h + 6, cx + stripe * 0.2, y + h + 6], tc.dark);
  ctx.restore();
  stitches(ctx, cx - ridge / 2 - 2, y + 3, x + w * 0.1, y + h - 2, 6);
  stitches(ctx, cx + ridge / 2 + 2, y + 3, x + w * 0.9, y + h - 2, 6);
}

export function clanBanner(ctx, x, y, w, h, tc) {
  rect(ctx, x - 2, y - 2, w + 4, 2, '#4a3520');
  poly(ctx, [x, y, x + w, y, x + w, y + h, x + w / 2, y + h - 4, x, y + h], tc.main);
  poly(ctx, [x + w / 2, y, x + w, y, x + w, y + h, x + w / 2, y + h - 4], tc.dark);
  poly(ctx, [x + w * 0.2, y + h * 0.25, x + w * 0.5, y + h * 0.7, x + w * 0.8, y + h * 0.25, x + w * 0.5, y + h * 0.45], tc.light);
}

export function beastSkull(ctx, x, y, s) {
  poly(ctx, [x - 4 * s, y - 2 * s, x - 11 * s, y - 3 * s, x - 13 * s, y - 9 * s, x - 9 * s, y - 6 * s, x - 3 * s, y - 5 * s], IVORY);
  poly(ctx, [x + 4 * s, y - 2 * s, x + 11 * s, y - 3 * s, x + 13 * s, y - 9 * s, x + 9 * s, y - 6 * s, x + 3 * s, y - 5 * s], IVORY);
  ellipse(ctx, x, y - 2 * s, 5 * s, 4.5 * s, IVORY);
  poly(ctx, [x - 3 * s, y, x + 3 * s, y, x + 2 * s, y + 7 * s, x - 2 * s, y + 7 * s], '#d9cda8');
  ellipse(ctx, x - 2.2 * s, y - 1.5 * s, 1.4 * s, 1.5 * s, '#2a1a10');
  ellipse(ctx, x + 2.2 * s, y - 1.5 * s, 1.4 * s, 1.5 * s, '#2a1a10');
}

export function brazier(ctx, x, y) {
  stake(ctx, x - 4, y, x + 2, y - 11, 2, '#4a3520');
  stake(ctx, x + 4, y, x - 2, y - 11, 2, '#4a3520');
  poly(ctx, [x - 4, y - 12, x + 4, y - 12, x + 2.5, y - 8, x - 2.5, y - 8], '#33302e');
  poly(ctx, [x - 3.5, y - 12, x - 1.5, y - 19, x + 0.5, y - 15, x + 2, y - 18, x + 3.5, y - 12], '#ff8a2a');
  poly(ctx, [x - 1.5, y - 12, x, y - 16, x + 1.5, y - 12], '#ffe07a');
}

export function log(ctx, x, y, r) {
  ellipse(ctx, x, y, r, r, '#6b4628');
  ellipse(ctx, x, y, r * 0.7, r * 0.7, '#c49a62');
  ellipse(ctx, x, y, r * 0.3, r * 0.3, '#a47a48');
}

export function legs(ctx, phase, moving, color = '#4a3a2a') {
  const s = moving ? Math.sin(phase * Math.PI * 2) * 3 : 0;
  rect(ctx, -4, 4, 3, 7 + s * 0.3, color);
  rect(ctx, 1, 4, 3, 7 - s * 0.3, color);
  rect(ctx, -4 + s * 0.5, 10 + s * 0.3, 4, 2, '#2a1f14');
  rect(ctx, 1 - s * 0.5, 10 - s * 0.3, 4, 2, '#2a1f14');
}

export function body(ctx, color, trim) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-6, -6, 12, 12, 3);
  ctx.fill();
  if (trim) rect(ctx, -6, -1, 12, 3, trim);
}

export function head(ctx, helmet, plume) {
  ellipse(ctx, 0, -10, 5, 5, SKIN);
  rect(ctx, 1, -11, 2, 2, '#2a1f14');
  if (helmet) {
    ctx.fillStyle = helmet;
    ctx.beginPath();
    ctx.arc(0, -11, 5.5, Math.PI, 0);
    ctx.fill();
    rect(ctx, -5.5, -11, 11, 2, helmet);
    if (plume) {
      ctx.fillStyle = plume;
      ctx.beginPath();
      ctx.ellipse(-1, -17, 2.5, 4, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// 0 at rest, up to 1 in the middle of a blow.
export function attackCurve(u) {
  return u.attackAnim > 0 ? Math.sin((u.attackAnim / 0.3) * Math.PI) : 0;
}

export function orcBody(ctx, color, tc) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-7, -6, 14, 11, 4);
  ctx.fill();
  // Belt and loincloth.
  rect(ctx, -6, 2, 12, 2.5, tc.main);
  poly(ctx, [-3, 4, 4, 4, 3, 10, -2, 10], tc.main);
  rect(ctx, 0, 4, 1.5, 6, tc.light);
}

export function orcHead(ctx) {
  poly(ctx, [-2, -12, -9, -13.5, -3, -7], ORC_SHADE);
  ellipse(ctx, 1, -10, 5.5, 5, ORC_SKIN);
  ellipse(ctx, 3, -7, 4.5, 3, ORC_SKIN);
  rect(ctx, 1, -12, 5.5, 1.5, ORC_DARK);
  rect(ctx, 3, -10.5, 2, 2, '#2a1f14');
  poly(ctx, [0.8, -5, 1.6, -9, 3, -5], IVORY);
  poly(ctx, [5, -5, 6.4, -9, 7.2, -5], IVORY);
}

export function orcArm(ctx, x, y, len = 8) {
  ellipse(ctx, x, y, 3, 3, ORC_SKIN);
  rect(ctx, x - 1.75, y, 3.5, len, ORC_SHADE);
}

// An axe standing on its grip, with the edge to the right.
export function axe(ctx, len, size, steel = '#c3c9cf') {
  rect(ctx, -1, -len, 2, len + 5, '#6b4a2a');
  const y = -len + size * 0.6;
  const edge = (from) => {
    ctx.quadraticCurveTo(size * 1.15, y, size * 0.7, y + size * 0.8);
    ctx.quadraticCurveTo(from, y, size * 0.7, y - size * 0.8);
    ctx.fill();
  };
  ctx.fillStyle = steel;
  rect(ctx, 0, y - size * 0.22, size * 0.5, size * 0.44, steel);
  ctx.beginPath();
  ctx.moveTo(size * 0.7, y - size * 0.8);
  edge(size * 0.1);
  ctx.fillStyle = '#f7f9fa';
  ctx.beginPath();
  ctx.moveTo(size * 0.7, y - size * 0.8);
  edge(size * 0.8);
}

export function horn(ctx, dir) {
  poly(ctx, [dir * 4, -15, dir * 8, -15.5, dir * 10.5, -21, dir * 5.5, -18.5, dir * 3, -17.5], IVORY);
}
