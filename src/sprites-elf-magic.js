// What the elves throw, sing and grow, for the classic view: shots, bursts,
// spells and the signs on whoever is under one.

import { TILE } from './config.js';
import { clamp } from './util.js';
import { hash, ellipse, poly, rect, makeCanvas } from './sprite-kit.js';
import { disc, haze, ring, sparkle } from './sprites-lights.js';
import { LEAF, LEAF_DARK, LEAF_LIGHT, SILVER_LIGHT, WOOD, WOOD_DARK, WOOD_LIGHT, blossom, leaf, strand } from './sprites-elf.js';
import { acorn } from './sprites-elf-air.js';

const TAU = Math.PI * 2;
const PETALS = ['#e89aa5', '#f7ccd2', '#f2e8cf', '#c9b0ec'];

/** An eighth note, or a pair of them, with its head at (x, y). */
function note(ctx, x, y, s, color, pair) {
  ellipse(ctx, x, y, s, s * 0.76, color);
  rect(ctx, x + s * 0.62, y - s * 4, s * 0.4, s * 4, color);
  if (pair) {
    ellipse(ctx, x + s * 3.4, y - s * 0.7, s, s * 0.76, color);
    rect(ctx, x + s * 4, y - s * 4.7, s * 0.4, s * 4, color);
    poly(ctx, [x + s * 0.62, y - s * 4, x + s * 4.4, y - s * 4.7, x + s * 4.4, y - s * 3.6, x + s * 0.62, y - s * 2.9], color);
  } else poly(ctx, [x + s * 0.7, y - s * 4, x + s * 2.6, y - s * 2.5, x + s * 2.2, y - s * 1.5, x + s * 0.9, y - s * 2.8], color);
}

// ---------------------------------------------------------------------------
// Shots

// A ball of spines, violet at the tips.
function burr(ctx, x, y, r, spin) {
  ctx.lineCap = 'round';
  for (let k = 0; k < 14; k++) {
    const a = spin + (k / 14) * TAU;
    const l = r * (k % 2 ? 1.75 : 1.45);
    strand(ctx, [x, y, x + Math.cos(a) * l, y + Math.sin(a) * l], 1.7, k % 2 ? '#c9a5f0' : '#8a62c4');
  }
  ctx.lineCap = 'butt';
  disc(ctx, x, y, r, '#5f3d94');
  disc(ctx, x - r * 0.2, y - r * 0.25, r * 0.72, '#9a78c8');
  disc(ctx, x - r * 0.35, y - r * 0.4, r * 0.3, '#ead9ff');
}

/** Lobbed shots: `peak` and `start` are heights, see `LOBBED` in sprites-effects.js. */
export const ELF_LOBBED = {
  acorn: {
    peak: (range) => Math.min(120, 24 + range * 0.42),
    draw: (ctx, x, y, p, k) => acorn(ctx, x, y, 7.4, (k * 8 + p.sx) * (p.tx < p.sx ? -1 : 1)),
  },
  thistle: {
    peak: (range) => Math.min(90, 10 + range * 0.26),
    start: 40, // it comes off the top of a tower
    draw: (ctx, x, y, p, k) => burr(ctx, x, y, 5.6, k * 9 * (p.tx < p.sx ? -1 : 1)),
  },
  lantern: {
    peak: (range) => Math.min(80, 10 + range * 0.24),
    start: 16,
    draw(ctx, x, y, p, k) {
      // Sparks fall behind it along the way it came.
      const back = p.tx < p.sx ? 1 : -1;
      for (let i = 1; i < 6; i++) disc(ctx, x + back * i * 5, y + (k - 0.5) * -i * 5 + Math.sin(i * 2 + k * 30), 3.4 - i * 0.5, `rgba(255,${200 - i * 16},90,${0.62 - i * 0.1})`);
      haze(ctx, x, y, 20, '255,196,96', 0.75);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(k * 14) * 0.5);
      ellipse(ctx, 0, 0, 5, 6.2, '#c47a1c');
      ellipse(ctx, 0, 0, 3.9, 5, '#ffd27a');
      ellipse(ctx, 0, 0.6, 2.1, 2.9, '#fffbe6');
      rect(ctx, -0.4, -5.6, 0.8, 11, 'rgba(120,64,10,0.7)');
      rect(ctx, -3, -7.6, 6, 2, WOOD_DARK);
      rect(ctx, -2.4, 5, 4.8, 1.6, WOOD_DARK);
      ctx.restore();
    },
  },
};

/** A note off the Songstress's harp. It keeps its head down, whichever way it flies. */
export function elfSpark(ctx, p) {
  const flown = Math.hypot(p.x - p.sx, p.y - p.sy);
  haze(ctx, 0, 0, 14, '170,255,205', 0.6);
  for (let k = 6; k > 0; k--) disc(ctx, -k * 4.6, Math.sin(flown / 9 + k * 1.2) * 2.6 * (k / 6), 2.5 - k * 0.3, `rgba(206,255,226,${0.74 - k * 0.1})`);
  ctx.rotate(-Math.atan2(p.ty - p.sy, p.tx - p.sx) + Math.sin(flown / 12) * 0.3);
  note(ctx, -1.6, 2.8, 3, '#4f8f78', true);
  note(ctx, -1.8, 2.4, 2.6, '#f4fff8', true);
}

/** A seed with a sharp end that swims by itself. */
export function elfTorpedo(ctx, flown) {
  const wag = Math.sin(flown / 7) * 2.4;
  for (const d of [-1, 1]) leaf(ctx, -6, 0, -14, d * 4 + wag, 1.7, LEAF, LEAF_DARK);
  poly(ctx, [-8, 0, -2, -3.8, 5, -3, 13, 0, 5, 3, -2, 3.8], '#5e6b70');
  poly(ctx, [-7, -0.4, -2, -3, 5, -2.4, 11.6, -0.2, 4, 0.6], SILVER_LIGHT);
  rect(ctx, -3, -3.4, 2.2, 6.8, '#9a78c8');
}

// ---------------------------------------------------------------------------
// Bursts

// Bits that fly out and come down: `draw(i)` paints one at the origin.
function debris(ctx, e, k, R, n, high, draw) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + e.x;
    const d = R * (0.4 + 0.85 * hash(i * 7 + 3)) * (1 - (1 - k) ** 2);
    const up = Math.sin(Math.PI * Math.min(1, k * 1.15)) * high * (0.5 + 0.7 * hash(i * 3 + 1));
    ctx.save();
    ctx.globalAlpha *= 1 - k ** 4;
    ctx.translate(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d * 0.8 - up);
    ctx.rotate(a + k * 8 * (i % 2 ? 1 : -1));
    draw(i);
    ctx.restore();
  }
}

function puffs(ctx, e, k, R, n, far, r, rise, color, alpha) {
  if (alpha <= 0) return;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + e.x + n;
    const d = R * far * (0.7 + 0.5 * hash(i * 7 + n)) * (1 - (1 - k) ** 3);
    disc(ctx, e.x + Math.cos(a) * d, e.y + Math.sin(a) * d * 0.85 - rise * k, R * r * (0.8 + 0.4 * hash(i * 3 + n)), `rgba(${color},${alpha})`);
  }
}

/** Blasts by what went off; `k` is how far through its life one is, `R` its radius in pixels. */
export const ELF_BLASTS = {
  acorn(ctx, e, k, R) {
    ellipse(ctx, e.x, e.y + 4, R * 0.7 * k ** 0.4, R * 0.5 * k ** 0.4, `rgba(40,28,14,${0.45 * (1 - k)})`);
    ring(ctx, e.x, e.y, R * k ** 0.5, R * 0.9 * k ** 0.5, `rgba(255,236,190,${0.7 * (1 - k)})`, 3 * (1 - k) + 0.4);
    puffs(ctx, e, k, R, 9, 0.6, 0.2 + 0.1 * k, 20, '168,140,102', 0.72 * (1 - k * k));
    puffs(ctx, e, k, R, 6, 0.28, 0.2 + 0.1 * k, 14, '206,180,138', 0.8 * (1 - k));
    debris(ctx, e, k, R, 13, 40, (i) => {
      if (i === 0) {
        // The cap goes farthest, as every child knows.
        ellipse(ctx, 0, 0, 6, 4, '#3f2812');
        ellipse(ctx, 0, -0.6, 5, 3, '#8a6336');
      } else if (i % 4 === 3) leaf(ctx, -5, 0, 5, 0, 2, LEAF_LIGHT, LEAF_DARK);
      else {
        poly(ctx, [-5.4, 1.6, 0, -3.2, 5.4, 1, 1, 2.6], '#5b3414');
        poly(ctx, [-4.4, 1, 0, -2.4, 4.2, 0.6, 0.6, 1.4], i % 2 ? '#d99a52' : '#b5712f');
      }
    });
  },

  thistle(ctx, e, k, R) {
    const out = 1 - (1 - k) ** 3;
    ellipse(ctx, e.x, e.y + 4, R * 0.7 * out, R * 0.5 * out, `rgba(40,20,60,${0.4 * (1 - k)})`);
    puffs(ctx, e, k, R, 9, 0.55, 0.2 + 0.1 * k, 22, '138,98,196', 0.7 * (1 - k * k));
    puffs(ctx, e, k, R, 7, 0.28, 0.2 + 0.08 * k, 16, '222,200,248', 0.85 * (1 - k));
    if (k < 0.25) disc(ctx, e.x, e.y, R * (0.5 - k), `rgba(246,232,255,${1 - k * 4})`);
    // Spines in all directions.
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU + hash(i + e.y) * 0.2;
      const d = R * (0.2 + (0.8 + 0.4 * hash(i * 5)) * out);
      const l = 9 * (1 - k * 0.5);
      const [c, s] = [Math.cos(a), Math.sin(a) * 0.88];
      strand(ctx, [e.x + c * d, e.y + s * d, e.x + c * (d + l), e.y + s * (d + l)], 1.9, `rgba(${i % 2 ? '122,82,184' : '190,150,236'},${1 - k ** 3})`);
    }
  },

  /** The mushroom on the cart: a cloud of spores that hangs in the air, scraps of its skin, no fire. */
  puffball(ctx, e, k, R) {
    const out = 1 - (1 - k) ** 3;
    ellipse(ctx, e.x, e.y + 4, R * 0.8 * out, R * 0.6 * out, `rgba(60,46,24,${0.4 * (1 - k)})`);
    ring(ctx, e.x, e.y, R * out, R * 0.9 * out, `rgba(250,240,206,${0.75 * (1 - k)})`, 4 * (1 - k) + 0.5);
    puffs(ctx, e, k, R, 13, 0.7, 0.24 + 0.16 * k, 26, '150,132,84', 0.75 * (1 - k * k));
    puffs(ctx, e, k, R, 10, 0.4, 0.26 + 0.16 * k, 40, '206,190,136', 0.8 * (1 - k * k));
    puffs(ctx, e, k, R, 5, 0.15, 0.24 + 0.1 * k, 54, '246,238,204', 0.85 * (1 - k));
    debris(ctx, e, k, R, 14, 60, (i) => {
      poly(ctx, [-6, 1.8, -1, -4, 6, -1, 2, 3.4], '#a3865a');
      poly(ctx, [-4.8, 1.2, -0.8, -3, 4.8, -0.8, 1.6, 2.4], i % 3 ? '#f3ead4' : '#c9a978');
    });
  },

  lantern(ctx, e, k, R) {
    const out = 1 - (1 - k) ** 3;
    haze(ctx, e.x, e.y - 4, R * 1.5, '255,196,96', 0.8 * (1 - k) ** 1.4);
    ring(ctx, e.x, e.y, R * out, R * 0.9 * out, `rgba(255,226,150,${0.85 * (1 - k)})`, 3 * (1 - k) + 0.5);
    puffs(ctx, e, k, R, 8, 0.4, 0.22, 10, '255,190,80', 0.85 * (1 - k * 1.6));
    if (k < 0.3) disc(ctx, e.x, e.y, R * (0.55 - k), `rgba(255,252,230,${1 - k * 3.3})`);
    // Small flames where the oil ran.
    const on = Math.sin(Math.PI * Math.min(1, k * 1.1));
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4 + e.x;
      const d = R * 0.75 * Math.sqrt((i + 0.4) / 8) * out;
      const x = e.x + Math.cos(a) * d;
      const y = e.y + 5 + Math.sin(a) * d * 0.8;
      const h = (9 + 6 * hash(i * 3) + Math.sin(k * 40 + i * 2) * 2) * on;
      poly(ctx, [x - 3.4 * on, y, x - 0.6, y - h, x + 3.4 * on, y], '#ff9a2e');
      poly(ctx, [x - 1.8 * on, y, x, y - h * 0.6, x + 1.8 * on, y], '#fff0a8');
    }
    debris(ctx, e, k, R, 9, 34, (i) => {
      if (i % 3) poly(ctx, [-2.4, 1.6, 0.4, -2.6, 2.6, 1.2], i % 2 ? 'rgba(255,240,190,0.95)' : 'rgba(255,205,110,0.95)');
      else rect(ctx, -3.4, -1, 6.8, 2, WOOD_DARK);
    });
  },
};

// ---------------------------------------------------------------------------
// Spells and the heroes' powers

export const ELF_EFFECTS = {
  bark(ctx, e, k) {
    // Plates of bark come up around the body and close.
    const alpha = Math.min(1, (1 - k) * 3) * Math.min(1, k * 8);
    haze(ctx, e.x, e.y - 2, 26, '190,226,120', 0.4 * alpha);
    ring(ctx, e.x, e.y + 11, 8 + 11 * k, 4 + 5 * k, `rgba(156,196,90,${0.9 * (1 - k)})`, 2);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4 + k * 7;
      const front = Math.sin(a) > 0;
      const r = 21 - 9 * k;
      const x = e.x + Math.cos(a) * r;
      const y = e.y + 13 - ((i / 11) * 30 * Math.min(1, k * 1.7) + 6 * k) + Math.sin(a) * r * 0.4;
      ctx.save();
      ctx.globalAlpha *= alpha * (front ? 1 : 0.4);
      ctx.translate(x, y);
      ctx.rotate(Math.cos(a) * 0.5);
      const w = 3.4 + 1.6 * Math.abs(Math.sin(a));
      poly(ctx, [-w, -4.6, w * 0.7, -5.4, w, 3.6, 0, 5.4, -w, 4], WOOD_DARK);
      poly(ctx, [-w + 1, -3.6, w * 0.6, -4.4, w - 1, 2.8, 0, 4.2, -w + 1, 3], WOOD);
      rect(ctx, -w * 0.4, -3.4, 1, 6, WOOD_LIGHT);
      rect(ctx, w * 0.3, -2.8, 0.8, 5, WOOD_DARK);
      ctx.restore();
    }
    for (let i = 0; i < 7; i++) {
      const t = clamp(k * 1.6 - hash(i * 3) * 0.6, 0, 1);
      if (t <= 0 || t >= 1) continue;
      const a = i * 1.9 - k * 5;
      const x = e.x + Math.cos(a) * (12 + 12 * t);
      const y = e.y + 8 - t * 38 + Math.sin(a) * 5;
      leaf(ctx, x, y, x + Math.cos(a * 2) * 6.4, y + Math.sin(a * 2) * 4 - 2, 1.8, i % 2 ? LEAF_LIGHT : LEAF, LEAF_DARK);
    }
  },

  lullaby(ctx, e, k) {
    const R = (e.size || 2) * TILE;
    const on = Math.sin(Math.PI * Math.min(1, k * 1.05 + 0.04));
    haze(ctx, e.x, e.y, R * 1.12, '146,130,226', 0.42 * on);
    for (const lag of [0, 0.3]) {
      const t = clamp((k - lag) / (1 - lag), 0, 1);
      if (t > 0) ring(ctx, e.x, e.y, R * Math.sqrt(t), R * Math.sqrt(t), `rgba(206,196,255,${0.7 * (1 - t)})`, 2);
    }
    // Dust sinks down, and the tune with it.
    for (let i = 0; i < 26; i++) {
      const t = clamp(k * 1.5 - hash(i * 3 + 7) * 0.5, 0, 1);
      if (t <= 0 || t >= 1) continue;
      const a = hash(i * 13 + 1) * TAU;
      const d = R * Math.sqrt(hash(i * 7 + 5));
      disc(ctx, e.x + Math.cos(a) * d + Math.sin(t * 6 + i) * 4, e.y + Math.sin(a) * d - (1 - t) * 46, 1.8 * Math.sin(Math.PI * t) + 0.4, i % 3 ? 'rgba(196,186,255,0.95)' : 'rgba(255,246,214,0.95)');
    }
    for (let i = 0; i < 11; i++) {
      const t = clamp(k * 1.45 - (i % 4) * 0.12, 0, 1);
      if (t <= 0 || t >= 1) continue;
      const a = i * 2.4 + 0.7;
      const d = R * 0.86 * Math.sqrt((i + 0.4) / 11);
      const x = e.x + Math.cos(a) * d + Math.sin(t * 5 + i) * 7;
      const y = e.y + Math.sin(a) * d - (1 - t) * 58 + 4;
      ctx.save();
      ctx.globalAlpha *= Math.min(1, Math.sin(Math.PI * t) * 1.8);
      ctx.translate(x, y);
      ctx.rotate(Math.sin(t * 5 + i) * 0.3);
      note(ctx, 0.4, 0.5, 3.7, '#4b3f96', i % 2);
      note(ctx, 0, 0, 3.1, i % 3 ? '#e4deff' : '#fff3cf', i % 2);
      ctx.restore();
    }
  },

  hush(ctx, e, k) {
    const R = (e.size || 2.5) * TILE;
    const alpha = Math.min(1, k * 6) * Math.min(1, (1 - k) * 2.2);
    const r = R * (1.04 - 0.74 * k * k);
    haze(ctx, e.x, e.y, r * 1.15, '206,230,214', 0.4 * alpha);
    ring(ctx, e.x, e.y, r, r, `rgba(226,244,226,${0.45 * alpha})`, 1.6);
    ctx.save();
    ctx.globalAlpha *= alpha;
    for (let i = 0; i < 40; i++) {
      const row = i % 2;
      const a = (i / 40) * TAU + k * (row ? 2.4 : 3.1);
      const d = r * (row ? 1 : 0.86) + Math.sin(i * 3 + k * 9) * 4;
      const x = e.x + Math.cos(a) * d;
      const y = e.y + Math.sin(a) * d - 7 * Math.sin(Math.PI * k) * (1 + row);
      const t = a + 1.9 + Math.sin(k * 12 + i) * 0.5;
      leaf(ctx, x, y, x + Math.cos(t) * 14, y + Math.sin(t) * 13, 3.6, [LEAF, LEAF_LIGHT, '#b9c9a8', '#7fa886'][i % 4], LEAF_DARK);
    }
    ctx.restore();
  },

  bloom(ctx, e, k) {
    const R = (e.size || 4) * TILE;
    const out = 1 - (1 - k) ** 2;
    ring(ctx, e.x, e.y, R * out, R * out, `rgba(255,206,216,${0.85 * (1 - k)})`, 3);
    ring(ctx, e.x, e.y, R * out * 0.94, R * out * 0.94, `rgba(186,232,140,${0.6 * (1 - k)})`, 1.6);
    // Petals let go behind the wave.
    for (let i = 0; i < 44; i++) {
      const a = hash(i * 13 + 5) * TAU;
      const d = R * Math.sqrt(hash(i * 7 + 3)) * 0.95;
      const t = clamp(k * 1.7 - (d / R) * 0.6, 0, 1);
      if (t <= 0 || t >= 1) continue;
      const x = e.x + Math.cos(a) * d + Math.sin(t * 6 + i) * 7;
      const y = e.y + Math.sin(a) * d - t * 36;
      const b = i + t * 5;
      ctx.save();
      ctx.globalAlpha *= Math.sin(Math.PI * t);
      leaf(ctx, x, y, x + Math.cos(b) * 6, y + Math.sin(b) * 4, 2, PETALS[i % 4]);
      ctx.restore();
    }
  },

  volley(ctx, e, k) {
    for (const a of needles(e, k)) {
      if (a.t >= 1) {
        // Dust where one has just gone in.
        const f = (k - a.lands) / 0.12;
        if (f < 1) disc(ctx, a.x, a.y - f * 4, 2.4 + f * 4, `rgba(206,184,144,${0.7 * (1 - f)})`);
        continue;
      }
      const up = (1 - a.t) * 190;
      const [x, y] = [a.x - up * 0.32, a.y - up];
      strand(ctx, [x - 13, y - 40, x - 5, y - 15], 1, 'rgba(255,255,255,0.4)');
      needle(ctx, x, y, -5, -15);
    }
  },
};

// Where every arrow of the rain comes down, and when; `t` runs from 0 in the clouds to 1 in the ground.
function needles(e, k) {
  const R = (e.size || 2.5) * TILE;
  const seed = Math.round(e.x + e.y * 3);
  const list = [];
  for (let i = 0; i < 38; i++) {
    const lands = 0.14 + 0.5 * hash(i * 11 + 3);
    const t = (k - lands + 0.13) / 0.13;
    if (t < 0) continue;
    const a = i * 2.4 + seed;
    const d = R * 0.95 * Math.sqrt((i + 0.4) / 38);
    list.push({ i, lands, t: Math.min(1, t), x: e.x + Math.cos(a) * d, y: e.y + Math.sin(a) * d });
  }
  return list;
}

// An arrow with its point at (x, y) and its feathers at (dx, dy) from there.
function needle(ctx, x, y, dx, dy, stuck = false) {
  strand(ctx, [x, y, x + dx, y + dy], 1.6, '#7a5530');
  if (!stuck) strand(ctx, [x, y, x + dx * 0.24, y + dy * 0.24], 2.4, SILVER_LIGHT);
  strand(ctx, [x + dx * 0.72, y + dy * 0.72, x + dx, y + dy], 3.2, '#f4efe2');
}

/** The parts of them that lie on the ground, under everybody's feet. */
export const ELF_GROUND = {
  bloom(ctx, e, k) {
    const R = (e.size || 4) * TILE;
    const alpha = Math.min(1, (1 - k) * 3.4);
    ctx.save();
    ctx.globalAlpha *= alpha;
    haze(ctx, e.x, e.y, R * Math.min(1, k * 1.8), '170,220,120', 0.4);
    for (let i = 0; i < 74; i++) {
      const f = Math.sqrt((i + 0.5) / 74);
      const a = i * 2.4 + e.x;
      const t = clamp((k * 1.9 - f) * 3.2, 0, 1);
      if (t <= 0) continue;
      // Up it comes, a little too far, and settles.
      const s = t < 0.7 ? (t / 0.7) * 1.25 : 1.25 - ((t - 0.7) / 0.3) * 0.25;
      const x = e.x + Math.cos(a) * R * f * 0.97;
      const y = e.y + Math.sin(a) * R * f * 0.97 + 5;
      const h = (5 + 7 * hash(i * 7)) * s;
      strand(ctx, [x, y, x + 0.6, y - h], 1.4, LEAF_DARK);
      leaf(ctx, x, y, x + (i % 2 ? 6 : -6) * s, y - 3.4 * s, 1.5 * s, LEAF_LIGHT);
      blossom(ctx, x + 0.6, y - h, (3 + 2.2 * hash(i * 3)) * s, PETALS[i % 4]);
    }
    ctx.restore();
  },

  volley(ctx, e, k) {
    const R = (e.size || 2.5) * TILE;
    const alpha = Math.min(1, (1 - k) * 5);
    ring(ctx, e.x, e.y, R, R, `rgba(242,232,207,${0.4 * alpha})`, 1.6);
    ctx.save();
    ctx.globalAlpha *= alpha;
    for (const a of needles(e, k)) {
      if (a.t < 1) continue;
      ellipse(ctx, a.x + 3, a.y + 1, 5, 1.6, 'rgba(0,0,0,0.25)');
      const quiver = Math.sin((k - a.lands) * 90) * Math.max(0, 1 - (k - a.lands) * 9) * 2;
      needle(ctx, a.x, a.y, -4.4 + quiver, -13, true);
    }
    ctx.restore();
  },
};

// ---------------------------------------------------------------------------
// Signs on units

function zed(ctx, x, y, s, alpha) {
  const d = [x - s, y - s, x + s, y - s, x - s, y + s, x + s, y + s];
  ctx.save();
  ctx.globalAlpha *= alpha;
  strand(ctx, d, s * 0.56 + 2.2, '#3f3582');
  strand(ctx, d, s * 0.56, '#f1edff');
  ctx.restore();
}

/** Under the feet of somebody asleep, hushed or in bloom; `r` is the size of its ring. */
export const ELF_BUFFS = {
  sleep(ctx, u, x, y, r, time) {
    const beat = 0.5 + 0.5 * Math.sin(time * 1.6 + (u.id || 0));
    ellipse(ctx, x, y, r * 1.25, r * 0.66, `rgba(150,134,232,${0.2 + 0.12 * beat})`);
    ring(ctx, x, y, r * 1.25, r * 0.66, `rgba(206,196,255,${0.5 + 0.2 * beat})`, 1.4);
  },
  hush(ctx, u, x, y, r, time) {
    // Leaves on their way round, and the ring they leave open.
    ctx.setLineDash([3, 5]);
    ctx.lineDashOffset = -time * 6;
    ring(ctx, x, y, r * 1.2, r * 0.62, 'rgba(214,240,214,0.75)', 1.4);
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
  },
  bloom(ctx, u, x, y, r, time) {
    const ending = u.buff.t < 1.5 ? 0.45 + 0.55 * Math.abs(Math.sin(time * 9)) : 1;
    ellipse(ctx, x, y, r * 1.2, r * 0.62, `rgba(170,224,120,${0.26 * ending})`);
    ring(ctx, x, y, r * 1.2, r * 0.62, `rgba(247,190,204,${0.85 * ending})`, 1.8);
    for (let k = 0; k < 4; k++) {
      const a = time * 0.7 + (k / 4) * TAU + (u.id || 0);
      blossom(ctx, x + Math.cos(a) * r * 1.2, y + Math.sin(a) * r * 0.62, 2.6, PETALS[k]);
    }
  },
};

/** What rises in front of them. (x, y) is a little above the feet. */
export const ELF_MOTES = {
  sleep(ctx, u, x, y, r, time) {
    for (let k = 0; k < 3; k++) {
      const t = (time * 0.42 + k / 3 + (u.id || 0) * 0.17) % 1;
      zed(ctx, x + 5 + t * 14 + Math.sin(t * 7 + k) * 2, y - 20 - t * 26, 1.8 + t * 3, Math.min(1, t * 5) * Math.min(1, (1 - t) * 3));
    }
  },
  hush(ctx, u, x, y, r, time) {
    for (let k = 0; k < 3; k++) {
      const a = time * 1.5 + (k / 3) * TAU + (u.id || 0);
      const lx = x + Math.cos(a) * r * 1.25;
      const ly = y + 5 + Math.sin(a) * r * 0.62;
      leaf(ctx, lx, ly, lx - Math.sin(a) * 7, ly + Math.cos(a) * 3.4 - 1.4, 1.9, k ? LEAF_LIGHT : '#b9c9a8', LEAF_DARK);
    }
  },
  bloom(ctx, u, x, y, r, time) {
    for (let k = 0; k < 4; k++) {
      const t = (time * 0.5 + k / 4 + (u.id || 0) * 0.13) % 1;
      const px = x + Math.sin(k * 2.1 + t * 4) * r * 1.05;
      const py = y + 2 - t * 26;
      const b = t * 6 + k;
      ctx.save();
      ctx.globalAlpha *= Math.sin(Math.PI * t);
      if (k === 3) sparkle(ctx, px, py, 2.6, '#d8f5a8');
      else leaf(ctx, px, py, px + Math.cos(b) * 5, py + Math.sin(b) * 3, 1.7, PETALS[k]);
      ctx.restore();
    }
  },
};

/** The music of the Moon Circle, on its way up from (x, y). */
export function risingNotes(ctx, x, y, time, busy) {
  const n = busy ? 5 : 3;
  for (let k = 0; k < n; k++) {
    const t = (time * (busy ? 0.42 : 0.24) + k / n) % 1;
    const nx = x - 1 + Math.sin(t * 5 + k * 2.1) * 9 + (k - (n - 1) / 2) * 5;
    ctx.save();
    ctx.globalAlpha *= Math.sin(Math.PI * t);
    note(ctx, nx + 0.4, y + 0.5 - t * 62, 3.2, '#7a5a1c', k % 2);
    note(ctx, nx, y - t * 62, 2.7, '#fff0bf', k % 2);
    ctx.restore();
  }
}

let sheet = null;

/** Draws `paint` half transparent as one picture, so that its parts don't show through each other. */
export function faded(ctx, x, y, alpha, paint) {
  const S = 128;
  sheet ||= makeCanvas(S * 2, S * 2);
  const s = sheet.getContext('2d');
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.clearRect(0, 0, S * 2, S * 2);
  s.setTransform(2, 0, 0, 2, S, S * 1.5);
  paint(s);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(sheet, Math.round(x) - S / 2, Math.round(y) - S * 0.75, S, S);
  ctx.restore();
}
