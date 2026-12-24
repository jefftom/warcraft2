// Shots in flight, abilities, sinking ships and other passing things for the
// classic view.

import { TILE } from './config.js';
import { clamp } from './util.js';
import { hash, ellipse, poly, rect, team } from './sprite-kit.js';
import { disc, haze, ring, sparkle } from './sprites-lights.js';
import { SHIP_SIZE, drawShipBody } from './sprites-sea.js';
import { LIFT, boulder, drawTurning } from './sprites-special.js';
import { FALLEN_SCOUTS } from './sprites-scouts.js';
import { drawFallenMoth } from './sprites-elf-air.js';
import { ELF_BUFFS, ELF_EFFECTS, ELF_GROUND, ELF_LOBBED, ELF_MOTES, elfSpark, elfTorpedo } from './sprites-elf-magic.js';

const TAU = Math.PI * 2;

// ---------------------------------------------------------------------------
// Projectiles

// How far along its way a projectile is, from 0 to 1.
function progress(p) {
  const total = Math.hypot(p.tx - p.sx, p.ty - p.sy);
  return total > 0 ? clamp(Math.hypot(p.x - p.sx, p.y - p.sy) / total, 0, 1) : 1;
}

/** Shots that fly between things in the air or on the ground: `lift` is their height. */
const FLAT = {
  arrow(ctx) {
    rect(ctx, -9, -0.75, 10, 1.5, '#6b4a2a');
    rect(ctx, 1, -1.5, 3, 3, '#d8d8d8');
    rect(ctx, -10, -2, 2, 4, '#eee');
  },
  bolt(ctx) {
    rect(ctx, -10, -1.5, 13, 3, '#3a3a3a');
    rect(ctx, 3, -2.5, 4, 5, '#bbb');
  },
  spear(ctx) {
    rect(ctx, -17, -1, 25, 2, '#8a6a40');
    rect(ctx, -17, -1, 25, 0.8, '#c39b68');
    poly(ctx, [7, -3, 16, 0, 7, 3], '#eef1f4', '#7a818a');
    poly(ctx, [-17, 0, -22, -2.6, -14, -1, -14, 1, -22, 2.6], '#f4efe2');
  },
  fire(ctx, p) {
    const flown = Math.hypot(p.x - p.sx, p.y - p.sy);
    for (let k = 5; k >= 0; k--) {
      const f = k / 5;
      const wob = Math.sin(flown / 9 + k * 1.7) * 3 * f;
      disc(ctx, -k * 6, wob, 7.5 - k * 0.7, ['rgba(255,244,190,0.95)', 'rgba(255,205,80,0.9)', 'rgba(255,150,40,0.8)', 'rgba(240,95,25,0.62)', 'rgba(190,60,25,0.42)', 'rgba(80,60,55,0.35)'][k]);
    }
    disc(ctx, 0, 0, 15, 'rgba(255,150,40,0.18)');
    disc(ctx, 1, 0, 3.4, '#ffffff');
  },
  ball(ctx) {
    for (let k = 1; k < 4; k++) disc(ctx, -k * 6, 0, 2.6 + k * 0.7, `rgba(214,212,206,${0.4 - k * 0.1})`);
    disc(ctx, 0, 0, 3.6, '#17181b');
    disc(ctx, -0.3, -0.4, 2.8, '#2f3238');
    disc(ctx, -1, -1.2, 1, '#b4bac2');
  },
  shot(ctx) {
    const g = ctx.createLinearGradient(-34, 0, 4, 0);
    g.addColorStop(0, 'rgba(255,210,110,0)');
    g.addColorStop(1, 'rgba(255,238,170,0.95)');
    ctx.fillStyle = g;
    ctx.fillRect(-34, -1.1, 37, 2.2);
    disc(ctx, 2, 0, 2, '#ffffff');
  },
  storm(ctx, p) {
    const flown = Math.hypot(p.x - p.sx, p.y - p.sy);
    disc(ctx, 0, 0, 13, 'rgba(80,170,255,0.2)');
    ctx.lineJoin = 'round';
    for (const [w, color] of [[4, 'rgba(70,150,255,0.55)'], [1.6, '#e2f6ff']]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let k = 1; k < 6; k++) ctx.lineTo(-k * 6, (hash(k * 5 + Math.floor(flown / 14)) - 0.5) * 11);
      ctx.stroke();
    }
    ctx.lineJoin = 'miter';
    ctx.lineWidth = 1;
    disc(ctx, 0, 0, 5, '#5ab4ff');
    disc(ctx, 0, 0, 2.8, '#ffffff');
  },
  // Runs just under the surface; the orcs' is a fish, and not a happy one.
  torpedo(ctx, p, faction) {
    const flown = Math.hypot(p.x - p.sx, p.y - p.sy);
    for (let k = 1; k < 9; k++) disc(ctx, -8 - k * 5 + (flown % 5), Math.sin(k * 2.1 + flown / 20) * (1 + k * 0.35), 2.6 - k * 0.2, `rgba(236,248,252,${0.62 - k * 0.065})`);
    ellipse(ctx, 0, 0, 13, 5.5, 'rgba(214,238,246,0.28)');
    if (faction === 'elf') return elfTorpedo(ctx, flown);
    if (faction === 'orc') {
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * TAU + flown / 40;
        poly(ctx, [Math.cos(a) * 9, Math.sin(a) * 8, Math.cos(a + 0.3) * 5, Math.sin(a + 0.3) * 4.6, Math.cos(a - 0.3) * 5, Math.sin(a - 0.3) * 4.6], '#e9dfb4');
      }
      ellipse(ctx, 0, 0, 6.4, 5.4, '#b7803c');
      ellipse(ctx, 0.6, -1, 4.6, 3.4, '#dba55a');
      disc(ctx, 3.6, -1.6, 1.4, '#ffffff');
      disc(ctx, 4, -1.6, 0.7, '#241a10');
      poly(ctx, [-6, 0, -10, -3.4, -10, 3.4], '#8a5a28');
      return;
    }
    ellipse(ctx, 0, 0, 9, 3, '#7d5720');
    ellipse(ctx, 0.4, -0.5, 8, 2.1, '#d9a94a');
    disc(ctx, 7, 0, 2.2, '#c23a2a');
    poly(ctx, [-7, 0, -11, -4, -9, 0, -11, 4], '#7d5720');
  },
  // A mote from a caster's lantern, or a green one out of a witch's pot.
  spark(ctx, p, faction) {
    if (faction === 'elf') return elfSpark(ctx, p);
    const flown = Math.hypot(p.x - p.sx, p.y - p.sy);
    const [glow, warm, core] = faction === 'orc' ? ['120,255,80', '150,255,90', '#eaffd0'] : ['255,170,50', '255,200,90', '#fff6d0'];
    haze(ctx, 0, 0, 13, glow, 0.6);
    for (let k = 6; k > 0; k--) disc(ctx, -k * 4.4, Math.sin(flown / 8 + k * 1.3) * 2.2 * (k / 6), 3 - k * 0.38, `rgba(${warm},${0.7 - k * 0.09})`);
    disc(ctx, 0, 0, 3.9, `rgb(${warm})`);
    ctx.rotate(flown / 16);
    sparkle(ctx, 0, 0, 4.4, core);
    disc(ctx, 0, 0, 2.2, '#ffffff');
  },
};

// Lobbed shot: how high it goes for its range, how high up it starts (8 if it
// doesn't say) and its picture.
const LOBBED = {
  ...ELF_LOBBED,
  rock: {
    peak: (range) => Math.min(120, 24 + range * 0.42),
    draw(ctx, x, y, p, k) {
      boulder(ctx, x, y, 7, (k * 7 + p.sx) * (p.tx < p.sx ? -1 : 1));
    },
  },
  broadside: {
    peak: (range) => Math.min(70, 8 + range * 0.22),
    draw(ctx, x, y) {
      disc(ctx, x, y, 5, '#17181b');
      disc(ctx, x - 0.4, y - 0.5, 3.9, '#2f3238');
      disc(ctx, x - 1.6, y - 1.8, 1.4, '#b4bac2');
    },
    // Three balls, a little apart and one behind the other.
    salvo: [[0, 0], [-0.07, 9], [-0.13, -8]],
  },
};

/**
 * Draws any projectile but shells and axes. `from` and `to` are the heights it
 * leaves and lands at, `faction` says which side shot it.
 */
export function drawProjectile(ctx, p, from = 0, to = 0, faction = 'human') {
  const k = progress(p);
  const lob = LOBBED[p.kind];
  if (lob) {
    const dx = p.tx - p.sx;
    const dy = p.ty - p.sy;
    const range = Math.hypot(dx, dy) || 1;
    for (const [delay, side] of lob.salvo || [[0, 0]]) {
      const f = k + delay * (1 - k);
      if (f <= 0) continue;
      const gx = p.sx + dx * f - (dy / range) * side;
      const gy = p.sy + dy * f + (dx / range) * side;
      const up = 4 * f * (1 - f) * lob.peak(range);
      ellipse(ctx, gx, gy + 14 * (1 - f), 6 - up * 0.02, 3 - up * 0.01, `rgba(0,0,0,${0.36 - up * 0.001})`);
      lob.draw(ctx, gx, gy - up - (lob.start ?? 8) * (1 - f), p, f);
    }
    return;
  }
  const lift = from + (to - from) * k;
  if (lift > 6) ellipse(ctx, p.x + 3, p.y + 6, 5, 2, 'rgba(0,0,0,0.2)');
  // A shot between different heights points up or down along its real path.
  const angle = from === to ? p.angle : Math.atan2(p.ty - to - (p.sy - from), p.tx - p.sx);
  ctx.save();
  ctx.translate(p.x, p.y - lift);
  ctx.rotate(angle);
  (FLAT[p.kind] || FLAT.bolt)(ctx, p, faction);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Passing effects. Each gets the effect and how far through its life it is.

const EFFECTS = {
  ...ELF_EFFECTS,

  splash(ctx, e, k) {
    const s = e.size || 1;
    for (const [d, w] of [[1, 1], [0.6, 1.4]]) ring(ctx, e.x, e.y + 3, (8 + 26 * k) * s * d, (5 + 16 * k) * s * d, `rgba(232,246,250,${0.7 * (1 - k)})`, w + 1.4 * (1 - k));
    const up = Math.sin(Math.PI * Math.min(1, k * 1.15));
    const h = 34 * s * up;
    // The column, then drops that arc away from it.
    ctx.fillStyle = `rgba(196,226,240,${0.75 * (1 - k)})`;
    ctx.beginPath();
    ctx.moveTo(e.x - 9 * s * (1 - k * 0.4), e.y + 3);
    ctx.quadraticCurveTo(e.x - 3 * s, e.y - h * 0.6, e.x - 3.5 * s, e.y - h);
    ctx.quadraticCurveTo(e.x, e.y - h * 1.22, e.x + 3.5 * s, e.y - h);
    ctx.quadraticCurveTo(e.x + 3 * s, e.y - h * 0.6, e.x + 9 * s * (1 - k * 0.4), e.y + 3);
    ctx.fill();
    poly(ctx, [e.x - 3 * s, e.y + 2, e.x - 1 * s, e.y - h * 0.95, e.x + 1.4 * s, e.y - h * 0.7, e.x + 1.5 * s, e.y + 2], `rgba(255,255,255,${0.7 * (1 - k)})`);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + e.x;
      const far = (10 + 18 * hash(i * 7 + 1)) * s * k;
      const high = Math.sin(Math.PI * k) * (16 + 22 * hash(i * 5 + 2)) * s;
      disc(ctx, e.x + Math.cos(a) * far, e.y + Math.sin(a) * far * 0.6 - high, (2.6 - k * 1.6) * (0.6 + 0.6 * hash(i)), `rgba(240,250,252,${0.95 * (1 - k * k)})`);
    }
  },

  heal(ctx, e, k) {
    const R = (e.size || 2) * TILE;
    const out = 1 - (1 - k) ** 3;
    const g = ctx.createRadialGradient(e.x, e.y, R * 0.3 * out, e.x, e.y, R * out + 1);
    g.addColorStop(0, 'rgba(190,240,140,0)');
    g.addColorStop(0.82, `rgba(200,240,130,${0.2 * (1 - k)})`);
    g.addColorStop(1, `rgba(255,226,120,${0.42 * (1 - k)})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(e.x, e.y, R * out, 0, TAU);
    ctx.fill();
    ring(ctx, e.x, e.y, R * out, R * out, `rgba(255,236,150,${0.85 * (1 - k)})`, 2.5);
    ring(ctx, e.x, e.y, R * out * 0.86, R * out * 0.86, `rgba(180,236,140,${0.5 * (1 - k)})`, 1.4);
    for (let i = 0; i < 34; i++) {
      const a = hash(i * 13 + 5) * TAU;
      const d = R * Math.sqrt(hash(i * 7 + 3)) * 0.95;
      const t = clamp(k * 1.5 - hash(i * 3) * 0.5, 0, 1);
      if (t <= 0 || t >= 1) continue;
      const x = e.x + Math.cos(a) * d;
      const y = e.y + Math.sin(a) * d - t * 34;
      const c = i % 2 ? '255,232,140' : '196,246,150';
      const r = 3.2 * Math.sin(Math.PI * t);
      sparkle(ctx, x, y, r, `rgba(${c},${1 - t * 0.6})`);
    }
  },

  warcry(ctx, e, k) {
    const R = (e.size || 2) * TILE;
    for (const lag of [0, 0.16, 0.32]) {
      const t = clamp((k - lag) / (1 - lag), 0, 1);
      if (t <= 0) continue;
      const r = R * (1 - (1 - t) ** 2.4);
      ring(ctx, e.x, e.y, r, r, `rgba(255,${70 - lag * 100},40,${0.8 * (1 - t)})`, 6 * (1 - t) + 1);
    }
    const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, R);
    g.addColorStop(0, `rgba(255,120,60,${0.36 * (1 - k)})`);
    g.addColorStop(1, 'rgba(220,30,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(e.x, e.y, R, 0, TAU);
    ctx.fill();
    // Jagged streaks of sound.
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU + 0.2;
      const r0 = R * (0.2 + 0.6 * k);
      const r1 = r0 + R * 0.2 * (1 - k);
      const at = (r, d) => [e.x + Math.cos(a + d) * r, e.y + Math.sin(a + d) * r];
      poly(ctx, [...at(r0, -0.05), ...at(r1, 0), ...at(r0, 0.05)], `rgba(255,170,110,${0.8 * (1 - k)})`);
    }
  },

  lightning(ctx, e, k) {
    const R = (e.size || 2) * TILE;
    const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, R);
    g.addColorStop(0, `rgba(170,215,255,${0.5 * (1 - k)})`);
    g.addColorStop(0.8, `rgba(80,130,220,${0.3 * (1 - k)})`);
    g.addColorStop(1, 'rgba(60,100,200,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(e.x, e.y, R, 0, TAU);
    ctx.fill();
    ring(ctx, e.x, e.y, R * Math.min(1, k * 3), R * Math.min(1, k * 3), `rgba(190,225,255,${0.7 * (1 - k)})`, 2);
    // A dark cloud hangs over it all.
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      disc(ctx, e.x + Math.cos(a) * R * 0.6, e.y - 118 + Math.sin(a) * R * 0.22, R * 0.34, `rgba(44,50,70,${0.4 * (1 - k)})`);
    }
    const bolts = 7;
    for (let i = 0; i < bolts; i++) {
      const start = (i / bolts) * 0.72;
      const t = (k - start) / 0.2;
      if (t < 0 || t > 1) continue;
      const a = hash(i * 17 + Math.round(e.x)) * TAU;
      const d = i ? R * 0.85 * Math.sqrt(hash(i * 5 + Math.round(e.y))) : 0;
      const x = e.x + Math.cos(a) * d;
      const y = e.y + Math.sin(a) * d;
      const path = [[x + (hash(i * 3) - 0.5) * 60, y - 118]];
      for (let s = 1; s < 8; s++) {
        const f = s / 8;
        path.push([path[0][0] + (x - path[0][0]) * f + (hash(i * 31 + s * 7) - 0.5) * 24, y - 118 * (1 - f)]);
      }
      path.push([x, y]);
      const glow = 1 - t;
      ctx.lineJoin = 'round';
      for (const [w, color] of [[9, `rgba(90,160,255,${0.3 * glow})`], [4, `rgba(150,205,255,${0.75 * glow})`], [1.8, `rgba(255,255,255,${glow})`]]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        path.forEach(([px, py], s) => (s ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        // One fork part of the way down.
        ctx.moveTo(...path[4]);
        ctx.lineTo(path[4][0] + (i % 2 ? 15 : -15), path[4][1] + 17);
        ctx.lineTo(path[4][0] + (i % 2 ? 19 : -19), path[4][1] + 36);
        ctx.stroke();
      }
      ctx.lineJoin = 'miter';
      ctx.lineWidth = 1;
      ellipse(ctx, x, y, 16 * (0.5 + t), 9 * (0.5 + t), `rgba(225,242,255,${0.8 * glow})`);
      for (let s = 0; s < 6; s++) {
        const b = (s / 6) * TAU + i;
        rect(ctx, x + Math.cos(b) * 18 * t - 1, y + Math.sin(b) * 10 * t - 8 * Math.sin(Math.PI * t) - 1, 2.4, 2.4, `rgba(210,236,255,${glow})`);
      }
    }
    if (k < 0.12) {
      ctx.fillStyle = `rgba(235,245,255,${0.5 * (1 - k / 0.12)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, R * 1.15, 0, TAU);
      ctx.fill();
    }
  },

  powder(ctx, e, k) {
    const R = (e.size || 2) * TILE;
    const out = 1 - (1 - k) ** 3;
    ellipse(ctx, e.x, e.y + 4, R * 0.95 * out, R * 0.8 * out, `rgba(24,18,12,${0.55 * (1 - k)})`);
    ring(ctx, e.x, e.y, R * 1.06 * out, R * out, `rgba(255,226,160,${0.9 * (1 - k)})`, 5 * (1 - k) + 0.6);
    const puff = (n, far, r, rise, color, a) => {
      if (a <= 0) return;
      for (let i = 0; i < n; i++) {
        const b = (i / n) * TAU + e.x + n;
        const d = R * far * (0.65 + 0.5 * hash(i * 7 + n)) * out;
        disc(ctx, e.x + Math.cos(b) * d, e.y + Math.sin(b) * d * 0.8 - rise * k * (0.6 + 0.7 * hash(i * 9)), R * r * (0.75 + 0.45 * hash(i * 3 + n)), `rgba(${color},${a})`);
      }
    };
    const fire = Math.max(0, 1 - 2.2 * k * k);
    puff(13, 0.72, 0.2 + 0.16 * k, 60, '52,46,44', 0.72 * (1 - k * k));
    puff(9, 0.4, 0.24 + 0.16 * k, 84, '84,76,70', 0.66 * (1 - k * k));
    puff(12, 0.62, 0.22, 26, '214,62,16', 0.95 * fire);
    puff(10, 0.46, 0.23, 24, '255,140,30', 0.95 * fire);
    puff(7, 0.24, 0.24, 20, '255,220,110', fire);
    if (k < 0.25) disc(ctx, e.x, e.y, R * (0.7 - k), `rgba(255,250,224,${1 - k * 4})`);
    // Staves and hoops of the keg.
    for (let i = 0; i < 16; i++) {
      const a = hash(i * 13 + 5) * TAU;
      const d = R * (0.6 + 0.8 * hash(i * 5 + 2)) * out;
      const up = Math.sin(Math.PI * k) * (24 + 34 * hash(i * 3 + 9));
      ctx.save();
      ctx.translate(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d * 0.85 - up);
      ctx.rotate(k * 9 + i);
      rect(ctx, -4, -1.2, 8, 2.4, i % 3 ? `rgba(110,72,36,${1 - k})` : `rgba(255,${200 - i * 6},90,${1 - k})`);
      ctx.restore();
    }
  },

  flood(ctx, e, k) {
    const R = (e.size || 1) * TILE;
    const fade = k < 0.2 ? k / 0.2 : 1 - (k - 0.2) / 0.8;
    ellipse(ctx, e.x, e.y + 2, R * 0.9, R * 0.66, `rgba(66,140,170,${0.45 * fade})`);
    // Three crests roll over the spot, one behind the other.
    for (let i = 0; i < 3; i++) {
      const t = clamp(k * 1.5 - i * 0.22, 0, 1);
      if (t <= 0 || t >= 1) continue;
      const y = e.y - R * 0.75 + t * R * 1.4;
      const w = R * (0.55 + 0.45 * Math.sin(Math.PI * t));
      const h = 13 * Math.sin(Math.PI * t) * Math.min(1.6, 0.7 + (e.size || 1) * 0.3);
      ctx.beginPath();
      ctx.moveTo(e.x - w, y + 3);
      for (let s = 0; s <= 10; s++) {
        const u = -1 + s / 5;
        ctx.lineTo(e.x + u * w, y - h * Math.sqrt(Math.max(0, 1 - u * u)) - Math.sin(s * 1.9 + e.x + k * 14) * 1.6);
      }
      ctx.lineTo(e.x + w, y + 3);
      ctx.quadraticCurveTo(e.x, y + 9, e.x - w, y + 3);
      ctx.closePath();
      ctx.fillStyle = `rgba(74,152,184,${0.75 * Math.sin(Math.PI * t)})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(240,250,252,${0.95 * Math.sin(Math.PI * t)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let s = 0; s <= 10; s++) {
        const u = -1 + s / 5;
        const px = e.x + u * w;
        const py = y - h * Math.sqrt(Math.max(0, 1 - u * u)) - Math.sin(s * 1.9 + e.x + k * 14) * 1.6;
        if (s) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.stroke();
      ctx.lineWidth = 1;
      for (let s = 0; s < 7; s++) {
        const u = hash(s * 7 + i) * 2 - 1;
        disc(ctx, e.x + u * w, y - h - 3 - hash(s * 3 + i) * 8 * Math.sin(Math.PI * t), 1.7, `rgba(244,252,254,${0.9 * (1 - t)})`);
      }
    }
  },

  // ---- spells ----

  mend(ctx, e, k) {
    const on = Math.sin(Math.PI * Math.min(1, k * 1.2));
    haze(ctx, e.x, e.y - 4, 30, '255,214,110', 0.45 * on);
    ring(ctx, e.x, e.y + 10, 8 + 12 * k, 4 + 6 * k, `rgba(255,226,130,${0.9 * (1 - k)})`, 2);
    for (let i = 0; i < 16; i++) {
      const t = clamp(k * 1.7 - hash(i * 3 + 1) * 0.7, 0, 1);
      if (t <= 0 || t >= 1) continue;
      const a = i * 2.4 + t * 2;
      const d = 8 + 9 * hash(i * 7 + 3);
      sparkle(ctx, e.x + Math.cos(a) * d, e.y + 11 + Math.sin(a) * d * 0.4 - t * 38, 3.4 * Math.sin(Math.PI * t), i % 3 ? '#ffd75a' : '#fffbe0');
    }
  },

  duck(ctx, e, k) {
    const out = 1 - (1 - k) ** 3;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + e.x;
      const d = (8 + 20 * hash(i * 7 + 2)) * out;
      disc(ctx, e.x + Math.cos(a) * d, e.y - 2 + Math.sin(a) * d * 0.8 - 10 * k, (8 + 5 * hash(i * 3)) * (0.6 + 0.6 * k), `rgba(${i % 2 ? '255,250,226' : '255,226,110'},${0.8 * (1 - k) ** 1.3})`);
    }
    haze(ctx, e.x, e.y - 2, 40 * (0.5 + k * 2), '255,255,230', 1 - k * 4);
    // Feathers go up fast and come down slowly.
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + 0.5;
      const x = e.x + Math.cos(a) * (14 + 16 * hash(i * 5)) * out + Math.sin(k * 9 + i) * 4;
      const y = e.y - 6 + Math.sin(a) * 14 * out - 34 * Math.sin(Math.PI * Math.min(1, k * 1.5 + 0.12)) * (0.5 + 0.5 * hash(i * 9)) + 12 * k;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - k) * 2.5);
      ctx.translate(x, y);
      ctx.rotate(Math.sin(k * 8 + i * 2) * 0.9 + i);
      ctx.beginPath();
      ctx.moveTo(-6.4, 1);
      ctx.quadraticCurveTo(-3, -4.4, 6, -2.4);
      ctx.quadraticCurveTo(3, 3, -3.4, 1.8);
      ctx.fillStyle = i % 3 ? '#ffe04a' : '#fffdf0';
      ctx.fill();
      ctx.strokeStyle = '#d9a21c';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-7.4, 1.8);
      ctx.quadraticCurveTo(-2, -0.8, 4, -1.6);
      ctx.stroke();
      ctx.restore();
    }
  },

  lightfall(ctx, e, k) {
    const R = (e.size || 2) * TILE;
    const HIGH = 150;
    const seed = Math.round(e.x + e.y * 3);
    // Shafts strike one after the other, all over the area.
    for (let i = 0; i < 13; i++) {
      const t = (k - hash(i * 19 + 4) * 0.5) / 0.34;
      if (t < 0 || t > 1) continue;
      const a = i * 2.4 + seed;
      const d = R * 0.9 * Math.sqrt((i + 0.4) / 13);
      const x = e.x + Math.cos(a) * d;
      const y = e.y + Math.sin(a) * d;
      const on = t < 0.25 ? t / 0.25 : 1 - (t - 0.25) / 0.75;
      const w = 7 * (0.35 + 0.65 * on);
      const top = y - HIGH;
      for (const [half, color, alpha] of [[w * 1.7, '255,176,50', 0.3], [w, '255,218,110', 0.6], [w * 0.4, '255,252,226', 0.9]]) {
        const g = ctx.createLinearGradient(0, top, 0, y);
        g.addColorStop(0, `rgba(${color},0)`);
        g.addColorStop(0.55, `rgba(${color},${alpha * 0.55 * on})`);
        g.addColorStop(1, `rgba(${color},${alpha * on})`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x + 24 - half * 0.45, top);
        ctx.lineTo(x + 24 + half * 0.45, top);
        ctx.lineTo(x + half, y);
        ctx.ellipse(x, y, half, half * 0.5, 0, 0, Math.PI);
        ctx.fill();
      }
      haze(ctx, x, y, 17 * (0.5 + t * 0.6), '255,232,150', 0.8 * on);
      for (let s = 0; s < 5; s++) {
        const b = s * 1.3 + i;
        disc(ctx, x + Math.cos(b) * 15 * t, y + Math.sin(b) * 9 * t - 12 * Math.sin(Math.PI * t), 1.5, `rgba(255,214,110,${on})`);
      }
    }
    // Motes drift down with them, and embers go up at the end.
    for (let i = 0; i < 30; i++) {
      const t = clamp(k * 1.5 - hash(i * 3 + 7) * 0.5, 0, 1);
      if (t <= 0 || t >= 1) continue;
      const a = hash(i * 13 + 1) * TAU;
      const d = R * Math.sqrt(hash(i * 7 + 5));
      const y = e.y + Math.sin(a) * d - (i % 3 ? (1 - t) * 60 : t * 30);
      sparkle(ctx, e.x + Math.cos(a) * d, y, 2.6 * Math.sin(Math.PI * t), i % 2 ? '#ffe28a' : '#ffb23a');
    }
  },

  frenzy(ctx, e, k) {
    const on = Math.sin(Math.PI * Math.min(1, k * 1.15 + 0.05));
    haze(ctx, e.x, e.y - 2, 26, '255,90,30', 0.42 * on);
    // Three tongues wind up around the body, thin at both ends.
    const N = 16;
    for (let j = 0; j < 3; j++) {
      const at = (s) => {
        const f = s / N;
        const a = k * 15 + (j * TAU) / 3 - f * 3.4;
        const r = 17 - 5 * f;
        return [e.x + Math.cos(a) * r, e.y + 11 - (8 + 26 * k) * f - 14 * k * (j / 3) + Math.sin(a) * r * 0.42, Math.sin(a)];
      };
      for (const [width, color] of [[6, '214,40,16'], [2.4, '255,170,60']]) {
        for (let s = 0; s < N; s++) {
          const [x0, y0, front] = at(s);
          const [x1, y1] = at(s + 1);
          // What passes behind the body is faint.
          ctx.lineCap = front > 0 ? 'round' : 'butt';
          ctx.strokeStyle = `rgba(${color},${front > 0 ? 1 : 0.3})`;
          ctx.lineWidth = Math.max(0.1, width * Math.sin((Math.PI * (s + 0.5)) / N) * on);
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
        }
      }
      ctx.lineCap = 'butt';
      ctx.lineWidth = 1;
    }
    for (let i = 0; i < 10; i++) {
      const t = (k * 1.6 + hash(i * 3)) % 1;
      const a = i * 2.4 + k * 9;
      disc(ctx, e.x + Math.cos(a) * (10 + 8 * t), e.y + 8 - t * 34, 1.8 * (1 - t), `rgba(255,${150 + i * 8},60,${on})`);
    }
  },

  bones(ctx, e, k) {
    const R = (e.size || 1) * TILE;
    const out = 1 - (1 - k) ** 3;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + e.x;
      const d = R * (0.45 + 0.55 * hash(i * 7 + 1)) * out;
      disc(ctx, e.x + Math.cos(a) * d, e.y + Math.sin(a) * d * 0.7 - 16 * k * hash(i * 5 + 2), R * (0.2 + 0.2 * k) * (0.7 + 0.5 * hash(i * 3)), `rgba(${i % 2 ? '150,124,92' : '112,90,64'},${0.62 * (1 - k)})`);
    }
    // Clods and chips of bone fly up and fall back.
    for (let i = 0; i < 20; i++) {
      const a = i * 2.4 + 0.6;
      const f = clamp(k * 1.25, 0, 1);
      const x = e.x + Math.cos(a) * R * (0.35 + 0.8 * hash(i * 5 + 2)) * f;
      const y = e.y + Math.sin(a) * R * 0.6 * (0.3 + 0.7 * hash(i * 5 + 2)) * f - Math.sin(Math.PI * f) * (18 + 34 * hash(i * 3 + 9));
      ctx.save();
      ctx.globalAlpha = Math.min(1, (1 - k) * 3);
      ctx.translate(x, y);
      ctx.rotate(k * (7 + 5 * hash(i)) + i);
      if (i % 5 < 2) {
        rect(ctx, -4, -1, 8, 2, '#f3ecd6');
        for (const [bx, by] of [[-4, -1.2], [-4, 1.2], [4, -1.2], [4, 1.2]]) disc(ctx, bx, by, 1.5, '#f3ecd6');
      } else poly(ctx, [-2.6, -1, 0.4, -2.6, 2.8, 0, 0.6, 2.2, -2, 1.8], i % 2 ? '#5e452b' : '#7a5c3a');
      ctx.restore();
    }
  },
};

/** Draws an ability, spell or water effect; returns false for the types it doesn't know. */
export function drawEffect(ctx, e) {
  const draw = EFFECTS[e.type];
  if (!draw) return false;
  draw(ctx, e, clamp(e.t / e.life, 0, 1));
  return true;
}

// A closed, wobbly outline around (x, y) that is the same every time.
function blot(ctx, x, y, rx, ry, seed, rough = 0.16) {
  const n = 18;
  const at = (i) => {
    const a = ((i % n) / n) * TAU;
    const d = 1 - rough * hash((i % n) * 7 + seed);
    return [x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d];
  };
  const mid = (i) => at(i).map((v, j) => (v + at(i + 1)[j]) / 2);
  ctx.beginPath();
  ctx.moveTo(...mid(0));
  for (let i = 1; i <= n; i++) ctx.quadraticCurveTo(...at(i), ...mid(i));
  ctx.closePath();
}

// A bubble that swells and pops, over and over. `t` runs from 0 to 1.
function bogBubble(ctx, x, y, r, t, alpha = 1) {
  if (t < 0.8) {
    const d = r * Math.sqrt(t / 0.8);
    disc(ctx, x, y - d * 0.4, d, `rgba(116,146,58,${alpha})`);
    disc(ctx, x, y - d * 0.4, d * 0.72, `rgba(86,114,42,${alpha})`);
    disc(ctx, x - d * 0.3, y - d * 0.75, d * 0.24, `rgba(222,240,170,${alpha})`);
  } else {
    const f = (t - 0.8) / 0.2;
    ring(ctx, x, y, r * (1 + f), r * (0.55 + 0.5 * f), `rgba(170,200,100,${alpha * (1 - f)})`, 1.3);
  }
}

// The parts of a spell that lie on the ground, under everybody's feet.
const GROUND = {
  ...ELF_GROUND,

  mire(ctx, e) {
    const grown = 1 - (1 - clamp(e.t / 0.7, 0, 1)) ** 3;
    const left = clamp(e.life - e.t, 0, 1);
    const R = (e.size || 2.5) * TILE * grown * (0.8 + 0.2 * left);
    if (R < 1) return;
    const seed = Math.round(e.x * 3 + e.y);
    ctx.save();
    ctx.globalAlpha = Math.min(1, left * 1.4);
    // Small pools run into the big one, so that its edge is no neat circle.
    const pools = (grow, fill) => {
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + seed;
        const d = R * (0.86 + 0.12 * hash(i * 5 + seed));
        const w = R * (0.1 + 0.09 * hash(i * 9 + seed)) + grow;
        ellipse(ctx, e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, w, w * 0.85, fill);
      }
    };
    const main = (d, fill, shift = 0) => {
      blot(ctx, e.x, e.y, R * d, R * d, seed + shift, 0.2);
      ctx.fillStyle = fill;
      ctx.fill();
    };
    pools(3, '#4c5527');
    main(1.04, '#4c5527');
    pools(0, '#45592a');
    main(1, '#45592a');
    pools(-4, '#36481c');
    main(0.93, '#36481c');
    main(0.7, '#2c3d15', 9);
    // Scum and wet light move about slowly.
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + seed + Math.sin(e.t * 0.5 + i) * 0.16;
      const d = R * 0.82 * Math.sqrt((i + 0.5) / 9);
      const w = R * (0.1 + 0.09 * hash(i * 5 + seed));
      ellipse(ctx, e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, w, w * 0.42, i % 3 ? 'rgba(98,124,48,0.55)' : 'rgba(170,196,120,0.3)');
    }
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4 + 1 + seed;
      const d = R * 0.76 * Math.sqrt((i + 0.5) / 16);
      const pace = 0.35 + 0.35 * hash(i * 11 + seed);
      bogBubble(ctx, e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, 2.4 + 3.6 * hash(i * 3 + seed), (e.t * pace + hash(i * 7)) % 1);
    }
    // Rushes that came up with it.
    ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + seed * 0.7;
      const d = R * (0.58 + 0.34 * hash(i * 13 + seed));
      const x = e.x + Math.cos(a) * d;
      const y = e.y + Math.sin(a) * d;
      const sway = Math.sin(e.t * 1.6 + i) * 1.2;
      for (const [lean, h] of [[-4, 9], [0, 13], [4, 10]]) {
        ctx.strokeStyle = lean ? '#7f9c3e' : '#a4be58';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x + lean * 0.3, y);
        ctx.quadraticCurveTo(x + lean * 0.4, y - h * 0.6 * grown, x + lean + sway, y - h * grown);
        ctx.stroke();
      }
    }
    ctx.restore();
  },

  lightfall(ctx, e, k) {
    const R = (e.size || 2) * TILE;
    const on = k < 0.25 ? k / 0.25 : 1 - (k - 0.25) / 0.75;
    haze(ctx, e.x, e.y, R * 1.15, '255,200,76', 0.8 * on);
    ring(ctx, e.x, e.y, R * Math.min(1, 0.6 + k * 2), R * Math.min(1, 0.6 + k * 2), `rgba(255,232,150,${0.85 * on})`, 2);
  },

  bones(ctx, e, k) {
    const R = (e.size || 1) * TILE;
    const open = Math.min(1, k * 5);
    const alpha = Math.min(1, (1 - k) * 2);
    ctx.save();
    ctx.globalAlpha = alpha;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + hash(i * 3) * 0.5;
      const d = R * (0.8 + 0.4 * hash(i * 7)) * open;
      // A crack: wide in the middle of it all, with a kink on its way out.
      const at = (dist, turn, side) => [e.x + Math.cos(a + turn) * dist - Math.sin(a) * side, e.y + 4 + Math.sin(a + turn) * dist * 0.72 + Math.cos(a) * side];
      const kink = i % 2 ? 0.2 : -0.2;
      poly(ctx, [...at(R * 0.2, 0, -5), ...at(d * 0.65, kink, -2), ...at(d, 0, 0), ...at(d * 0.65, kink, 2), ...at(R * 0.2, 0, 5)], '#2c1f12');
    }
    for (const [d, fill] of [[0.74, '#7a5c3a'], [0.6, '#5e452b'], [0.46, '#1e140b']]) {
      blot(ctx, e.x, e.y + 4, R * d * open, R * d * 0.66 * open, Math.round(e.x), 0.3);
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.restore();
  },
};

/** Draws what an effect does to the ground, before the units are drawn. */
export function drawGroundEffect(ctx, e) {
  GROUND[e.type]?.(ctx, e, clamp(e.t / e.life, 0, 1));
}

/** The area a spell or a hero's power would hit: { x, y, radius } in pixels. */
export function drawAim(ctx, { x, y, radius }, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  disc(ctx, x, y, radius, 'rgba(199,155,255,0.14)');
  ring(ctx, x, y, radius, radius, 'rgba(40,14,70,0.45)', 4);
  ring(ctx, x, y, radius, radius, '#c79bff', 2);
  disc(ctx, x, y, 2.5, '#c79bff');
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The end of ships, flyers and catapults

function plank(ctx, x, y, l, a, color, alpha) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(a);
  rect(ctx, -l / 2, -1.8, l, 3.6, 'rgba(8,24,40,0.35)');
  rect(ctx, -l / 2, -2.4, l, 3.4, color);
  rect(ctx, -l / 2, -2.4, l, 1, 'rgba(255,235,200,0.3)');
  ctx.restore();
}

// What a ship and a catapult of each side are built of.
const PLANKS = { human: ['#8a5f37', '#6b4623', '#a87c48'], orc: ['#6a4a2c', '#7d5a38', '#4f3820'], elf: ['#8a6a44', '#9cc45a', '#e6e8e4'] };
const TIMBER = { human: ['#9a6f42', '#6b4623', '#b08850'], orc: PLANKS.orc, elf: ['#8a6a44', '#5c452c', '#dcb984'] };

function sinkingShip(ctx, e, faction) {
  const planks = PLANKS[faction] || PLANKS.human;
  const DOWN = 5;
  const [len] = SHIP_SIZE[e.unitType];
  const t = e.t;
  const angle = e.dirX || e.dirY ? Math.atan2(e.dirY, e.dirX) : e.facing < 0 ? Math.PI - 0.3 : 0.3;
  if (t < DOWN) {
    const k = t / DOWN;
    const deep = k * k * 46;
    // Only what is above the water shows.
    ctx.save();
    ctx.beginPath();
    ctx.rect(e.x - 70, e.y - 90, 140, 90 + 12 * (1 - k));
    ctx.clip();
    ctx.globalAlpha = 1 - 0.5 * k;
    ctx.translate(e.x, e.y + deep);
    ctx.rotate((e.facing < 0 ? 1 : -1) * (0.08 + 0.5 * k) * Math.min(1, t * 1.6));
    const wreck = { type: e.unitType, faction, moving: false, id: 0, attackAnim: 0, carry: null, cargo: [] };
    drawShipBody(ctx, wreck, team(e.owner), angle, t);
    ctx.restore();
    if (t < 2.6) {
      for (let i = 0; i < 4; i++) {
        const f = (t * 0.7 + i / 4) % 1;
        disc(ctx, e.x - 10 + i * 7 + f * 5, e.y - 16 + deep - f * 30, 4 + f * 8, `rgba(50,46,46,${0.5 * (1 - f) * (1 - t / 2.6)})`);
      }
    }
    for (let i = 0; i < 9; i++) {
      const f = (t * 0.9 + i / 9) % 1;
      const a = i * 2.4;
      ring(ctx, e.x + Math.cos(a) * len * 0.36, e.y + 4 + Math.sin(a) * 9, 2 + f * 9, 1.2 + f * 5.4, `rgba(232,246,250,${0.6 * (1 - f)})`, 1.4);
    }
  }
  // What is left drifts apart.
  const out = clamp(t / 3, 0, 1);
  const fade = Math.min(1, (e.life - t) / 5);
  for (let i = 0; i < 8; i++) {
    const a = i * 0.85 + hash(i * 3) * 1.4;
    const d = (8 + 20 * hash(i * 7 + 1)) * out + t * 0.5;
    const bob = Math.sin(t * 1.8 + i) * 1.1;
    plank(ctx, e.x + Math.cos(a) * d * 1.2, e.y + 4 + Math.sin(a) * d * 0.7 + bob, 8 + hash(i) * 9, a * 2 + Math.sin(t * 0.6 + i) * 0.15, planks[i % 3], out * fade);
  }
  if (t > DOWN && fade > 0) {
    for (let i = 0; i < 3; i++) {
      const f = (t * 0.6 + i / 3) % 1;
      disc(ctx, e.x + (i - 1) * 7, e.y + 4 - f * 3, 1 + f * 1.6, `rgba(232,246,250,${0.5 * (1 - f) * fade})`);
    }
  }
}

/** A flyer tumbling out of the sky; true while it is still in the air. */
export function drawFalling(ctx, e, faction, time) {
  const DROP = 0.75;
  if (e.t >= DROP) return false;
  const k = e.t / DROP;
  const u = { type: e.unitType, faction, moving: false, id: 0, attackAnim: 0, walkAnim: 0 };
  ellipse(ctx, e.x + 4, e.y + 7, 14, 6, `rgba(0,0,0,${0.16 + 0.14 * k})`);
  ctx.save();
  ctx.translate(e.x, e.y - LIFT * (1 - k * k));
  ctx.rotate((e.facing || 1) * k * 2.4);
  ctx.scale(1 - 0.15 * k, 1 - 0.15 * k);
  drawTurning(ctx, u, team(e.owner), e.facing < 0 ? Math.PI - 0.4 : 0.4, time);
  ctx.restore();
  return true;
}

const FALLEN_FLYERS = {
  human(ctx, tc) {
    poly(ctx, [-4, 0, -25, -8, -22, 0, -26, 6, -8, 6], '#4a3219');
    poly(ctx, [2, 1, 20, -10, 20, -2, 26, 3, 6, 6], '#6b4825');
    ellipse(ctx, 0, 1, 10, 5, '#7b5632');
    rect(ctx, -4, -3, 7, 7, tc.dark);
    ellipse(ctx, 12, 4, 4, 3.4, '#e4dcc8');
    poly(ctx, [15, 3, 20, 5, 15, 6], '#c98f1c');
  },
  orc(ctx, tc) {
    poly(ctx, [-4, 0, -26, -9, -20, 2, -24, 8, -8, 6], tc.dark);
    poly(ctx, [2, 1, 20, -12, 18, -1, 26, 4, 6, 7], tc.main);
    ellipse(ctx, 0, 1, 11, 5, '#3b6350');
    ellipse(ctx, 14, 5, 5, 3.4, '#3b6350');
    poly(ctx, [15, 3, 13, -4, 18, 2], '#f1e8cf');
  },
  elf: drawFallenMoth,
};

// Feathers, scales or dust from the wings, as 'r,g,b'.
const PLUMAGE = { human: '143,103,60', orc: '74,122,94', elf: '239,227,198' };

function fallenFlyer(ctx, e, faction, wet) {
  const t = e.t - 0.75;
  if (t < 0) return;
  const plumage = PLUMAGE[faction] || PLUMAGE.human;
  const tc = team(e.owner);
  if (wet) {
    if (t < 1.4) EFFECTS.splash(ctx, { x: e.x, y: e.y, size: 1.1 }, t / 1.4);
    const fade = Math.min(1, (e.life - e.t) / 5);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      const d = 6 + 12 * hash(i * 5) + t * 0.7;
      ellipse(ctx, e.x + Math.cos(a) * d, e.y + 3 + Math.sin(a) * d * 0.6 + Math.sin(t * 2 + i), 3.4, 1.3, `rgba(${plumage},${fade})`);
    }
    return;
  }
  const fade = Math.min(1, (e.life - e.t) / 4);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(e.x, e.y + 5);
  ctx.scale(e.facing || 1, 1);
  if (e.unitType === 'scout') {
    (FALLEN_SCOUTS[faction] || FALLEN_SCOUTS.human)(ctx, tc);
    ctx.restore();
    return;
  }
  if (t < 0.5) for (let i = 0; i < 6; i++) disc(ctx, (i - 2.5) * 9 * (0.6 + t), 4 - t * 6, 5 + t * 8, `rgba(180,160,120,${0.5 * (1 - t * 2)})`);
  ellipse(ctx, 0, 2, 20, 8, 'rgba(40,20,10,0.35)');
  (FALLEN_FLYERS[faction] || FALLEN_FLYERS.human)(ctx, tc);
  for (let i = 0; i < 5; i++) ellipse(ctx, -20 + i * 10, 9 + hash(i) * 4, 2.6, 1, `rgb(${plumage})`);
  ctx.restore();
}

function wreckedCatapult(ctx, e, faction) {
  const fade = Math.min(1, (e.life - e.t) / 4);
  const out = 1 - (1 - Math.min(1, e.t / 0.4)) ** 2;
  const hop = Math.sin(Math.PI * Math.min(1, e.t / 0.4)) * 9;
  ctx.save();
  ctx.globalAlpha = fade;
  ellipse(ctx, e.x, e.y + 7, 20 * out, 8 * out, 'rgba(30,20,10,0.4)');
  const woods = TIMBER[faction] || TIMBER.human;
  for (let i = 0; i < 11; i++) {
    const a = i * 0.62 + hash(i * 3) * 1.2;
    const d = (6 + 14 * hash(i * 7 + 1)) * out;
    plank(ctx, e.x + Math.cos(a) * d * 1.2, e.y + 6 + Math.sin(a) * d * 0.55 - hop * hash(i * 5), 9 + hash(i) * 13, a * 1.7, woods[i % 3], 1);
  }
  for (const [x, y, s] of [[-15, 10, 1], [16, 3, 0.55]]) {
    ring(ctx, e.x + x * out, e.y + y - hop * 0.5, 5.4, 5.4 * s, '#33210f', 2.4);
    ring(ctx, e.x + x * out, e.y + y - hop * 0.5, 2, 2 * s, '#6b4a2a', 1.6);
  }
  rect(ctx, e.x - 5, e.y + 2 - hop, 11, 5, team(e.owner).dark);
  ctx.restore();
}

/** Remains that aren't a body: ships, flyers, catapults. False for the rest. */
export function drawWreck(ctx, e, faction, wet) {
  if (SHIP_SIZE[e.unitType]) sinkingShip(ctx, e, faction);
  else if (e.unitType === 'flyer' || e.unitType === 'scout') fallenFlyer(ctx, e, faction, wet);
  else if (e.unitType === 'catapult') wreckedCatapult(ctx, e, faction);
  else if (e.unitType === 'barrow') {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.scale(0.72, 0.72);
    wreckedCatapult(ctx, { ...e, x: 0, y: 0 }, faction);
    ctx.restore();
  }
  else return false;
  return true;
}

/** Planks bobbing where a building stood in the water. */
export function drawFlotsam(ctx, x, y, k, t) {
  const drift = Math.min(7, t * 0.25);
  const a = hash(k * 5) * TAU;
  plank(ctx, x + Math.cos(a) * drift, y + Math.sin(a) * drift * 0.6 + Math.sin(t * 1.7 + k) * 1.2, 9 + hash(k * 3) * 14, a + Math.sin(t * 0.5 + k) * 0.12, ['#8a6238', '#6b4623', '#b58a54'][k % 3], 1);
}

// ---------------------------------------------------------------------------
// Signs on units

// Somebody bogged down stands in a puddle of the stuff.
function puddle(ctx, u, x, y, r, time) {
  const w = r * 1.4;
  const seed = (u.id || 0) * 5;
  for (const [d, fill] of [[1.08, 'rgba(66,52,28,0.55)'], [1, '#3b4c20'], [0.78, '#26340f']]) {
    blot(ctx, x, y, w * d, w * 0.56 * d, seed, 0.2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(176,204,110,0.6)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.7, w * 0.36, 0, 3.6 + Math.sin(time) * 0.1, 4.9);
  ctx.stroke();
  ctx.lineWidth = 1;
}

/**
 * The ring under someone protected by Stand Fast or stirred by a War Cry, the
 * bog under someone in a Mire, or a sign of the elves. A duck shows for itself.
 */
export function drawBuff(ctx, u, x, y, r, time) {
  if (u.buff.kind === 'duck') return;
  const sign = u.buff.kind === 'mire' ? puddle : ELF_BUFFS[u.buff.kind];
  if (sign) {
    sign(ctx, u, x, y, r, time);
    return;
  }
  const guard = u.buff.kind === 'guard';
  const c = guard ? '150,212,255' : '255,84,58';
  const ending = u.buff.t < 1.5 ? 0.45 + 0.55 * Math.abs(Math.sin(time * 9)) : 1;
  const beat = 0.5 + 0.5 * Math.sin(time * (guard ? 3 : 8) + (u.id || 0));
  ellipse(ctx, x, y, r * 1.15, r * 0.6, `rgba(${c},${(0.12 + 0.1 * beat) * ending})`);
  ring(ctx, x, y, r * 1.15, r * 0.6, `rgba(${c},${(0.55 + 0.3 * beat) * ending})`, 1.6);
  ctx.strokeStyle = guard ? `rgba(240,250,255,${0.9 * ending})` : `rgba(255,210,150,${0.9 * ending})`;
  ctx.lineWidth = 1.8;
  for (let k = 0; k < 2; k++) {
    const a = time * (guard ? 1.8 : 4) + k * Math.PI;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.15, r * 0.6, 0, a, a + 0.8);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
}

/** Small marks rising in front of a unit with a buff. */
export function drawBuffMotes(ctx, u, x, y, r, time) {
  if (u.buff.kind === 'duck') return;
  if (u.buff.kind === 'mire') {
    // Mud over the feet, and bubbles coming up around them.
    ellipse(ctx, x, y + 8.5, r * 0.86, 3.2, '#3b4c20');
    ellipse(ctx, x - r * 0.2, y + 7.6, r * 0.4, 1, 'rgba(150,180,86,0.7)');
    for (let k = 0; k < 5; k++) {
      const a = k * 1.35 + (u.id || 0);
      bogBubble(ctx, x + Math.cos(a) * r * 1.05, y + 7 + Math.sin(a) * r * 0.42, 2.6 + (k % 2), (time * 0.55 + k * 0.23) % 1);
    }
    return;
  }
  if (ELF_MOTES[u.buff.kind]) {
    ELF_MOTES[u.buff.kind](ctx, u, x, y, r, time);
    return;
  }
  const guard = u.buff.kind === 'guard';
  for (let k = 0; k < 3; k++) {
    const t = (time * (guard ? 0.6 : 1.1) + k / 3 + (u.id || 0) * 0.13) % 1;
    const px = x + (k - 1) * r * 0.85;
    const py = y - 2 - t * 22;
    const a = Math.sin(Math.PI * t) * 0.85;
    if (guard) poly(ctx, [px, py - 3, px + 1.4, py, px, py + 3, px - 1.4, py], `rgba(206,236,255,${a})`);
    else poly(ctx, [px - 3, py + 1.5, px, py - 2, px + 3, py + 1.5, px, py], `rgba(255,96,64,${a})`);
  }
}

/** The gold ring heroes stand in. */
export function drawHeroRing(ctx, x, y, r, time) {
  ellipse(ctx, x, y, r, r * 0.5, 'rgba(255,206,84,0.20)');
  ring(ctx, x, y, r, r * 0.5, 'rgba(120,78,12,0.6)', 3);
  ring(ctx, x, y, r, r * 0.5, 'rgba(255,212,92,0.95)', 1.5);
  for (let k = 0; k < 4; k++) {
    const a = time * 0.5 + (k * Math.PI) / 2;
    ellipse(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.5, 1.7, 1.4, '#fff0b8');
  }
}

export function drawStar(ctx, x, y, r) {
  const pts = [];
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const d = k % 2 ? r * 0.45 : r;
    pts.push(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.lineWidth = 2;
  poly(ctx, pts, '#ffd24a', '#5a3c08');
  ctx.lineWidth = 1;
  poly(ctx, pts, '#ffd24a');
}
