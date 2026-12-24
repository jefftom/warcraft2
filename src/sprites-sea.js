// Ships for the classic view. They can point anywhere, so each is modelled as
// a few outlines in space (along the keel, across it, up) that get projected
// for the heading it has. Sizes are in pixels.

import { hash, ellipse, poly, rect, shade, beastSkull, attackCurve, ORC_SKIN, IVORY, SKIN } from './sprite-kit.js';
import { DIVERS, depthOf, stirWater, throughWater } from './sprites-deep.js';
import { ELF_SHIPS } from './sprites-elf-sea.js';

export const TILT = 0.72; // how far the view is tipped: depth on the ground looks this much shorter
const SAIL = '#f0e7d0';
const CARGO_SEATS = [[-3, -4], [-3, 4], [5, -4], [5, 4], [12, -4], [12, 4]];

// Turns (along, across, up) into canvas pixels for a ship heading `a`.
export function view(a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const P = (l, b, h = 0) => [l * c - b * s, (l * s + b * c) * TILT - h];
  P.c = c;
  P.s = s;
  P.depth = (l, b) => l * s + b * c;
  return P;
}

export const area = (p) => {
  let sum = 0;
  for (let i = 0; i < p.length; i++) {
    const [x0, y0] = p[i];
    const [x1, y1] = p[(i + 1) % p.length];
    sum += x0 * y1 - x1 * y0;
  }
  return sum;
};

export function shape(ctx, pts, fill, stroke) {
  poly(ctx, pts.flat(), fill, stroke);
}

export const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

/**
 * A hull from stern to bow. Each station is [along, half beam at the rail, rail
 * height, along at the waterline, half beam at the waterline].
 * `bands` paint strips of the side: [from, to, colour], 0 at the water, 1 at
 * the rail. `ports` are gun ports: [station index, how far to the next, height].
 */
export function hull(ctx, P, st, { side, deck, rail, bands = [], ports = null, seams = 2, sunk = 0 }) {
  const top = (i, d) => P(st[i][0], st[i][1] * d, st[i][2] - sunk);
  const low = (i, d) => P(st[i][3], st[i][4] * d, 0);
  const wall = (i, d) => {
    const q = d > 0 ? [top(i, d), top(i + 1, d), low(i + 1, d), low(i, d)] : [top(i + 1, d), top(i, d), low(i, d), low(i + 1, d)];
    if (area(q) <= 0) return;
    // Light from the upper left.
    const nx = -(q[1][1] - q[0][1]);
    const run = Math.hypot(q[1][0] - q[0][0], nx) || 1;
    const lit = -nx / run;
    const tone = (c) => shade(c, -0.1 + 0.16 * lit);
    shape(ctx, q, tone(side), tone(side));
    const strip = (f0, f1, color) => shape(ctx, [mix(q[3], q[0], f1), mix(q[2], q[1], f1), mix(q[2], q[1], f0), mix(q[3], q[0], f0)], color);
    for (let k = 1; k <= seams; k++) strip(k / (seams + 1) - 0.03, k / (seams + 1) + 0.05, 'rgba(0,0,0,0.22)');
    for (const [f0, f1, color] of bands) strip(f0, f1, tone(color));
    strip(0, 0.14, 'rgba(8,24,40,0.5)');
    if (ports) {
      for (const [index, at, height] of ports) {
        if (index !== i) continue;
        const left = d > 0 ? at : 1 - at;
        const [x, y] = mix(mix(q[3], q[2], left), mix(q[0], q[1], left), height);
        rect(ctx, x - 1.7, y - 1.7, 3.4, 3.4, '#120c08');
        rect(ctx, x - 0.9, y - 0.7, 1.8, 1.6, '#5c626b');
      }
    }
  };
  const n = st.length;
  for (const d of [-1, 1]) for (let i = 0; i < n - 1; i++) wall(i, d);
  const stern = [top(0, -1), top(0, 1), low(0, 1), low(0, -1)];
  if (area(stern) > 0) {
    shape(ctx, stern, shade(side, -0.12), shade(side, -0.3));
    for (const [f0, f1, color] of bands) shape(ctx, [mix(stern[3], stern[0], f1), mix(stern[2], stern[1], f1), mix(stern[2], stern[1], f0), mix(stern[3], stern[0], f0)], shade(color, -0.1));
  }
  const rim = [];
  for (let i = 0; i < n; i++) rim.push(top(i, -1));
  for (let i = n - 1; i >= 0; i--) rim.push(top(i, 1));
  shape(ctx, rim, deck);
  // Planks along the deck.
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (const b of [-0.45, 0, 0.45]) {
    for (let i = 0; i < n - 1; i++) {
      const [x0, y0] = top(i, b);
      const [x1, y1] = top(i + 1, b);
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
    }
  }
  ctx.stroke();
  ctx.lineWidth = 1.8;
  ctx.lineJoin = 'round';
  poly(ctx, rim.flat(), null, rail);
  ctx.lineJoin = 'miter';
  ctx.lineWidth = 1;
}

// Draws parts of a ship from far to near: [along, across, draw].
export function stack(P, parts) {
  parts.sort((a, b) => P.depth(a[0], a[1]) - P.depth(b[0], b[1]));
  for (const p of parts) p[2]();
}

export function pole(ctx, [x0, y0], [x1, y1], w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.lineWidth = 1;
}

// A square sail on the mast at `l`. Its yard is braced so that it shows its
// face to us on any heading. `paint` decorates it, in units of the sail:
// x from -1 to 1 along the yard, y from 0 at the top to 1 at the foot.
function squareSail(ctx, P, l, h0, h1, half, color, paint, wind = 1) {
  const brace = -0.66 * Math.sin(2 * Math.atan2(P.s, P.c));
  const ux = Math.cos(brace);
  const uy = Math.sin(brace) * TILT;
  const w = half * (1 - 0.18 * P.c * P.c);
  const [mx, my] = P(l, 0, 0);
  const bx = P.c * 5 * wind;
  const by = P.s * 5 * TILT * wind;
  // A point on the sail, bellied out by the wind.
  const at = (u, v) => {
    const belly = Math.sin(Math.PI * Math.min(1, v * 0.62)) * (1 - 0.35 * u * u);
    const x = u * w * (1 + 0.1 * v);
    return [mx + ux * x + bx * belly, my + uy * x - (h1 + (h0 - h1) * v) + by * belly + 1.4 * v * v * (1 - u * u)];
  };
  const ring = [];
  for (let k = 0; k <= 6; k++) ring.push(at(-1 + k / 3, 0));
  for (let k = 1; k <= 6; k++) ring.push(at(1, k / 6));
  for (let k = 5; k >= 0; k--) ring.push(at(-1 + k / 3, 1));
  for (let k = 5; k >= 1; k--) ring.push(at(-1, k / 6));
  shape(ctx, ring, color, 'rgba(40,28,16,0.55)');
  const patch = (pts, fill) => {
    ctx.beginPath();
    pts.forEach(([u, v], i) => {
      const [x, y] = at(u, v);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  if (paint) paint(patch);
  // Shade towards the lee and the foot.
  patch([[0.35, 0], [1, 0], [1, 0.5], [1, 1], [0.5, 1], [0.3, 0.5]], 'rgba(60,40,20,0.13)');
  patch([[-1, 0.86], [0, 0.86], [1, 0.86], [1, 1], [0, 1], [-1, 1]], 'rgba(60,40,20,0.12)');
  pole(ctx, at(-1.08, 0), at(1.08, 0), 1.8, '#5a3d22');
  return at;
}

function mast(ctx, P, l, h, w = 2) {
  pole(ctx, P(l, 0, 0), P(l, 0, h), w, '#5a3d22');
  pole(ctx, P(l - 0.4, 0, 3), P(l - 0.4, 0, h), w * 0.35, '#8a6540');
}

export function pennant(ctx, P, l, h, tc, time, len = 11) {
  const [x, y] = P(l, 0, h);
  // It streams ahead of the ship, whose sails catch the same wind.
  const dx = P.c * 0.85 + (Math.abs(P.c) < 0.35 ? 0.6 : 0);
  const dy = P.s * TILT * 0.6;
  const wave = (k) => Math.sin(time * 6 + k * 3) * 1.4;
  poly(ctx, [x, y, x + dx * len * 0.5, y + dy * len * 0.5 + wave(0.5), x + dx * len, y + dy * len + 2 + wave(1), x + dx * len * 0.5, y + dy * len * 0.5 + 4.5 + wave(0.5), x, y + 5], tc.main, tc.dark);
}

function smoke(ctx, x, y, time, r, color = '70,66,64', puffs = 4) {
  for (let k = 0; k < puffs; k++) {
    const t = (time * 0.55 + k / puffs) % 1;
    ctx.fillStyle = `rgba(${color},${0.5 * (1 - t)})`;
    ctx.beginPath();
    ctx.arc(x + t * 7 + Math.sin(k * 5 + t * 4), y - t * 17, r * (0.7 + t * 1.5), 0, Math.PI * 2);
    ctx.fill();
  }
}

// A box standing on the deck: centre, half sizes and heights.
function box(ctx, P, l, b, hl, hb, h0, h1, wall, roof) {
  const at = (sl, sb, h) => P(l + hl * sl, b + hb * sb, h);
  const face = (p, q, c) => {
    const f = [at(...p, h1), at(...q, h1), at(...q, h0), at(...p, h0)];
    if (area(f) > 0) shape(ctx, f, c, 'rgba(0,0,0,0.3)');
  };
  face([1, -1], [-1, -1], shade(wall, -0.06));
  face([1, 1], [1, -1], shade(wall, P.c > 0 ? -0.22 : 0));
  face([-1, -1], [-1, 1], shade(wall, P.c > 0 ? 0 : -0.22));
  face([-1, 1], [1, 1], shade(wall, -0.06));
  shape(ctx, [at(-1, -1, h1), at(1, -1, h1), at(1, 1, h1), at(-1, 1, h1)], roof, 'rgba(0,0,0,0.35)');
}

function barrel(ctx, x, y, s = 1, color = '#7b5128') {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y - 3 * s, 3 * s, 4 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  rect(ctx, x - 2.8 * s, y - 5 * s, 5.6 * s, 1 * s, '#2f3136');
  rect(ctx, x - 2.8 * s, y - 2.2 * s, 5.6 * s, 1 * s, '#2f3136');
  ellipse(ctx, x, y - 6.4 * s, 2.2 * s, 1 * s, '#17131a');
}

const BARRELS = [[-1, -4], [6, -4], [-1, 3.5], [6, 3.5], [2.5, -0.5]];

function barrels(ctx, P, l, h) {
  const spots = BARRELS.map(([a, b]) => [a + l, b]);
  spots.sort((p, q) => P.depth(...p) - P.depth(...q));
  for (const [a, b] of spots) barrel(ctx, ...P(a, b, h));
  const [x, y] = P(l + 2.5, 0, h + 6);
  barrel(ctx, x, y);
}

/** Where `n` passengers sit around `l`, the farthest first. */
export function seats(P, n, l) {
  return CARGO_SEATS.slice(0, n).map(([a, b]) => [a + l, b]).sort((p, q) => P.depth(...p) - P.depth(...q));
}

// Passengers, seen from the shoulders up.
function heads(ctx, P, n, h, l, orc, tc) {
  for (const [a, b] of seats(P, n, l)) {
    const [x, y] = P(a, b, h);
    ellipse(ctx, x, y - 1, 3.6, 2.8, tc.main);
    ellipse(ctx, x, y - 4.6, 2.7, 2.7, orc ? ORC_SKIN : SKIN);
    ctx.fillStyle = orc ? '#4b3a2b' : '#a4aab1';
    ctx.beginPath();
    ctx.arc(x, y - 5, 2.9, Math.PI, 0);
    ctx.fill();
  }
}

// Smoke and flame at the guns of the side we see.
function broadsideFlash(ctx, P, u, spots, h, b) {
  if (!(u.attackAnim > 0)) return;
  const k = 1 - u.attackAnim / 0.3;
  const side = P.c >= 0 ? 1 : -1;
  for (const l of spots) {
    const [x, y] = P(l, side * (b + 1), h);
    const [x1, y1] = P(l, side * (b + 7 + k * 9), h + k * 2);
    ellipse(ctx, x1, y1, 3.5 + k * 4, 3 + k * 3, `rgba(226,222,214,${0.75 * (1 - k)})`);
    if (k < 0.45) {
      ellipse(ctx, (x + x1) / 2, (y + y1) / 2, 4, 3, '#ff9a2a');
      ellipse(ctx, (x * 2 + x1) / 3, (y * 2 + y1) / 3, 2.2, 2, '#fff0b0');
    }
  }
}

// ---------------------------------------------------------------------------
// Human ships

function drawTanker(ctx, u, tc, P, time) {
  const deck = 7.5;
  hull(ctx, P, [[-22, 7, 10, -20, 5], [-14, 9, 8.5, -13, 7], [6, 9, 7.5, 6, 7], [15, 6.5, 8.5, 13, 5], [22, 0.6, 11, 18, 0.4]], {
    side: '#8a5a30',
    deck: '#c39a62',
    rail: '#5d3b1e',
    bands: [[0.58, 0.82, tc.main]],
  });
  stack(P, [
    [-15, 0, () => {
      box(ctx, P, -15, 0, 4.5, 5, 8, 15, '#e2d3ae', tc.main);
      const [x, y] = P(-18, 0, 15);
      rect(ctx, x - 2, y - 7, 4, 8, '#4a4d55');
      rect(ctx, x - 2.5, y - 8, 5, 2, '#2f3238');
      smoke(ctx, x, y - 9, time, 2.2);
    }],
    [2, 0, () => {
      if (u.carry) barrels(ctx, P, -1, deck);
      else {
        // The open hold.
        const [a, b, c, d] = [P(-5, -5, deck), P(9, -5, deck), P(9, 5, deck), P(-5, 5, deck)];
        shape(ctx, [a, b, c, d], '#2a1c12', '#6b4623');
        shape(ctx, [mix(a, b, 0.08), mix(b, a, 0.08), mix(c, b, 0.35), mix(d, a, 0.35)], '#3d2a1a');
      }
    }],
    [13, 0, () => {
      // Loading crane.
      mast(ctx, P, 13, 26, 2.2);
      const swing = P(3, 0, 23);
      pole(ctx, P(13, 0, 12), swing, 1.6, '#6b4a2a');
      pole(ctx, P(13, 0, 26), swing, 0.7, '#d8caa4');
      pole(ctx, swing, [swing[0], swing[1] + 6], 0.8, '#d8caa4');
      rect(ctx, swing[0] - 1.2, swing[1] + 5, 2.4, 2.4, '#3a3d44');
      pennant(ctx, P, 13, 27, tc, time);
    }],
  ]);
}

function drawFerry(ctx, u, tc, P, time) {
  const deck = 7;
  hull(ctx, P, [[-24, 7.5, 11, -22, 6], [-16, 10, 8.5, -15, 8], [12, 10, 7.5, 11, 8], [22, 8, 8, 19, 6], [25, 7, 9.5, 21, 5]], {
    side: '#a2703d',
    deck: '#d0ab72',
    rail: '#6b4423',
    bands: [[0.55, 0.85, '#f0e7d0'], [0.62, 0.78, tc.main]],
  });
  // The ramp folded up at the bow.
  shape(ctx, [P(24, -5.5, 9), P(24, 5.5, 9), P(27, 5, 13), P(27, -5, 13)], '#8a5f37', '#4f3318');
  const n = u.cargo ? u.cargo.length : 0;
  stack(P, [
    [8, 0, () => {
      if (n) heads(ctx, P, n, deck + 0.5, 2, false, tc);
      else {
        // Benches.
        for (const l of [0, 7, 14]) shape(ctx, [P(l, -7, deck + 1), P(l + 2, -7, deck + 1), P(l + 2, 7, deck + 1), P(l, 7, deck + 1)], '#a87c48', '#6b4423');
      }
    }],
    [-13, 0, () => {
      // Striped awning on posts.
      for (const [l, b] of [[-20, -7], [-6, -7], [-20, 7], [-6, 7]]) pole(ctx, P(l, b, 8), P(l, b, 17), 1.4, '#5a3d22');
      for (let k = 0; k < 4; k++) {
        const l0 = -21 + k * 4;
        shape(ctx, [P(l0, -8, 17), P(l0 + 4, -8, 17), P(l0 + 4, 0, 20.5), P(l0, 0, 20.5)], k % 2 ? SAIL : tc.main);
        shape(ctx, [P(l0, 0, 20.5), P(l0 + 4, 0, 20.5), P(l0 + 4, 8, 17), P(l0, 8, 17)], k % 2 ? '#d8cdb0' : tc.dark);
      }
    }],
    [-3, 0, () => {
      mast(ctx, P, -3, 37, 2.2);
      squareSail(ctx, P, -3, 17, 34, 11, SAIL, (patch) => {
        patch([[-1, 0.36], [0, 0.36], [1, 0.36], [1, 0.64], [0, 0.64], [-1, 0.64]], tc.main);
      });
      pennant(ctx, P, -3, 39, tc, time, 9);
    }],
  ]);
}

function drawFrigate(ctx, u, tc, P, time) {
  hull(ctx, P, [[-22, 5.5, 13, -20, 4], [-15, 7, 11.5, -14, 5.5], [-14, 7, 9, -13, 5.6], [6, 7, 8.5, 6, 5.6], [15, 4.6, 10, 13, 3.4], [23, 0.5, 12.5, 18, 0.4]], {
    side: '#7a4a28',
    deck: '#c79f68',
    rail: '#3f2814',
    bands: [[0.52, 0.86, '#efe2c0'], [0.86, 1, tc.main]],
    ports: [[2, 0.18, 0.68], [2, 0.5, 0.68], [2, 0.82, 0.68], [3, 0.4, 0.7]],
  });
  pole(ctx, P(20, 0, 11.5), P(31, 0, 16), 1.8, '#5a3d22');
  broadsideFlash(ctx, P, u, [-9, -3, 3], 6, 7);
  stack(P, [
    [-18, 0, () => {
      const [x, y] = P(-22, 0, 15);
      ellipse(ctx, x, y, 1.8, 2.2, '#ffd86a');
    }],
    [16, 0, () => {
      // Jib.
      shape(ctx, [P(29, 0, 15.5), P(9, 0, 33), P(12, P.c >= 0 ? 3 : -3, 14)], '#e2d8bc', 'rgba(40,28,16,0.5)');
    }],
    [7, 0, () => {
      mast(ctx, P, 7, 37);
      squareSail(ctx, P, 7, 13, 26, 10, SAIL);
      squareSail(ctx, P, 7, 26.5, 35, 7.5, tc.main, (patch) => patch([[-1, 0.4], [0, 0.4], [1, 0.4], [1, 0.62], [0, 0.62], [-1, 0.62]], tc.light));
      pennant(ctx, P, 7, 39, tc, time, 8);
    }],
    [-9, 0, () => {
      mast(ctx, P, -9, 40);
      squareSail(ctx, P, -9, 14, 28, 11, SAIL, (patch) => {
        patch([[0, 0.2], [0.42, 0.5], [0, 0.86], [-0.42, 0.5]], tc.main);
        patch([[0, 0.36], [0.2, 0.52], [0, 0.7], [-0.2, 0.52]], '#f4d679');
      });
      squareSail(ctx, P, -9, 28.5, 38, 8, tc.main, (patch) => patch([[-1, 0.4], [0, 0.4], [1, 0.4], [1, 0.62], [0, 0.62], [-1, 0.62]], tc.light));
      pennant(ctx, P, -9, 42, tc, time, 10);
    }],
  ]);
}

function drawShipOfTheLine(ctx, u, tc, P, time) {
  hull(ctx, P, [[-29, 7.5, 20, -26, 5.5], [-20, 9, 18, -19, 7], [-19, 9.4, 13.5, -18, 7.4], [8, 9.4, 13, 8, 7.4], [19, 6.4, 15, 17, 4.6], [28, 0.6, 18, 22, 0.4]], {
    side: '#6a3f22',
    deck: '#c79f68',
    rail: '#2f1d0f',
    bands: [[0.28, 0.5, '#f0e0b4'], [0.62, 0.84, '#f0e0b4'], [0.88, 1, tc.main]],
    ports: [0.1, 0.32, 0.54, 0.76, 0.96].flatMap((k) => [[2, k, 0.39], [2, k, 0.73]]).concat([[3, 0.4, 0.4], [3, 0.4, 0.73]]),
    seams: 3,
  });
  // Stern gallery.
  if (P.s < -0.2) {
    for (const b of [-4, 0, 4]) {
      const [x, y] = P(-28, b, 13);
      rect(ctx, x - 1.4, y - 2, 2.8, 4, '#ffd86a');
    }
  }
  const lamp = P(-29, 0, 23);
  pole(ctx, P(26, 0, 16), P(38, 0, 22), 2.2, '#5a3d22');
  const beak = P(28, 0, 17);
  ellipse(ctx, beak[0], beak[1], 2.2, 2.2, '#f0c84a');
  broadsideFlash(ctx, P, u, [-15, -8, -1, 6], 8, 9.5);
  const band = (patch) => patch([[-1, 0.42], [0, 0.42], [1, 0.42], [1, 0.62], [0, 0.62], [-1, 0.62]], tc.light);
  stack(P, [
    [-28, 0, () => {
      ellipse(ctx, lamp[0], lamp[1], 2.4, 2.8, '#ffd86a');
      rect(ctx, lamp[0] - 2, lamp[1] - 4, 4, 1.4, '#8a6a2a');
    }],
    [24, 0, () => shape(ctx, [P(36, 0, 21), P(15, 0, 40), P(18, P.c >= 0 ? 3 : -3, 18)], '#e2d8bc', 'rgba(40,28,16,0.5)')],
    [15, 0, () => {
      mast(ctx, P, 14, 48, 2.4);
      squareSail(ctx, P, 14, 18, 33, 10, SAIL);
      squareSail(ctx, P, 14, 33.5, 45, 7.8, tc.main, band);
      pennant(ctx, P, 14, 50, tc, time, 9);
    }],
    [-1, 0, () => {
      mast(ctx, P, -1, 55, 2.6);
      squareSail(ctx, P, -1, 18, 37, 12.5, SAIL, (patch) => {
        // A crown over a wave, sewn on.
        patch([[-0.5, 0.3], [-0.25, 0.46], [0, 0.22], [0.25, 0.46], [0.5, 0.3], [0.42, 0.66], [-0.42, 0.66]], tc.main);
        patch([[-0.5, 0.74], [0, 0.68], [0.5, 0.74], [0.5, 0.82], [0, 0.76], [-0.5, 0.82]], tc.main);
      });
      squareSail(ctx, P, -1, 37.5, 52, 9.5, tc.main, band);
      pennant(ctx, P, -1, 57, tc, time, 12);
    }],
    [-16, 0, () => {
      mast(ctx, P, -16, 48, 2.4);
      squareSail(ctx, P, -16, 21, 34, 10, SAIL);
      squareSail(ctx, P, -16, 34.5, 45, 7.8, tc.main, band);
      pennant(ctx, P, -16, 50, tc, time, 9);
    }],
  ]);
}

// ---------------------------------------------------------------------------
// Orc ships

function logRaft(ctx, P, l0, l1, half, h, n, seed) {
  const w = (half * 2) / n;
  const rows = [];
  for (let k = 0; k < n; k++) rows.push(-half + w * (k + 0.5));
  rows.sort((a, b) => P.depth(0, a) - P.depth(0, b));
  for (const b of rows) {
    const from = l0 + hash(seed + Math.round(b * 10)) * 4;
    const to = l1 - hash(seed * 3 + Math.round(b * 10)) * 5;
    const base = shade('#7d5a38', (hash(seed * 7 + Math.round(b * 10)) - 0.5) * 0.22);
    ctx.lineCap = 'round';
    pole(ctx, P(from, b, h * 0.45), P(to, b, h * 0.45), w * 0.95 + 1, '#3b2816');
    pole(ctx, P(from, b, h * 0.62), P(to, b, h * 0.62), w * 0.9, base);
    pole(ctx, P(from + 1, b, h * 0.62 + w * 0.22), P(to - 1, b, h * 0.62 + w * 0.22), w * 0.22, '#a67c50');
    ctx.lineCap = 'butt';
    for (const [l, facing] of [[from, -P.s], [to, P.s]]) {
      if (facing < -0.35) continue;
      const [x, y] = P(l, b, h * 0.6);
      ellipse(ctx, x, y, w * 0.42, w * 0.46, '#c49a62');
      ellipse(ctx, x, y, w * 0.18, w * 0.2, '#8f6a3e');
    }
  }
}

function drawTarBarge(ctx, u, tc, P, time) {
  const deck = 7;
  hull(ctx, P, [[-22, 8, 9, -21, 7], [-14, 10, 7.5, -14, 9], [10, 10, 7, 10, 9], [19, 7.5, 9, 17, 6], [23, 3, 13, 18, 2.5]], {
    side: '#5f4227',
    deck: '#8a6540',
    rail: '#33210f',
    bands: [[0.6, 0.86, tc.main]],
    seams: 2,
  });
  const prow = P(24, 0, 16);
  stack(P, [
    [22, 0, () => {
      pole(ctx, P(21, 0, 8), P(25, 0, 18), 3, '#4f3820');
      beastSkull(ctx, prow[0], prow[1] - 2, 0.62);
    }],
    [-16, 0, () => {
      // Hide shelter over the stern.
      for (const [l, b] of [[-20, -6], [-11, -6], [-20, 6], [-11, 6]]) pole(ctx, P(l, b, 7), P(l, b, 15), 1.6, '#4f3820');
      shape(ctx, [P(-21, -8, 14), P(-10, -8, 14), P(-10, 0, 20), P(-21, 0, 20)], '#a87a49', '#4a3018');
      shape(ctx, [P(-21, 0, 20), P(-10, 0, 20), P(-10, 8, 14), P(-21, 8, 14)], '#8a6038', '#4a3018');
      shape(ctx, [P(-18, -8, 14.2), P(-13, -8, 14.2), P(-13, 0, 20.2), P(-18, 0, 20.2)], tc.main);
      shape(ctx, [P(-18, 0, 20.2), P(-13, 0, 20.2), P(-13, 8, 14.2), P(-18, 8, 14.2)], tc.dark);
    }],
    [3, 0, () => {
      if (u.carry) {
        barrels(ctx, P, -3, deck);
        return;
      }
      cauldron(ctx, P, 2, deck, time);
    }],
    [14, 0, () => {
      if (!u.carry) return;
      const [x, y] = P(14, 0, deck);
      barrel(ctx, x, y);
    }],
  ]);
}

function cauldron(ctx, P, l, deck, time) {
  const [x, y] = P(l, 0, deck);
  ellipse(ctx, x, y - 5, 8.5, 7.5, '#26282d');
  ellipse(ctx, x - 2.5, y - 4, 3.5, 4.5, '#43474f');
  ellipse(ctx, x, y - 10.5, 8, 4, '#3a3d44');
  ellipse(ctx, x, y - 10.5, 6.6, 3, '#0d0a10');
  ellipse(ctx, x - 2, y - 11, 2.6, 1, '#3d3550');
  for (let k = 0; k < 2; k++) {
    const t = (time * 0.8 + k * 0.5) % 1;
    ellipse(ctx, x + (k ? 2.5 : -1.5), y - 10.5 - t, 1.4 * Math.sin(t * Math.PI), 1.2 * Math.sin(t * Math.PI), '#5a4a72');
  }
  for (const d of [-1, 1]) {
    ctx.strokeStyle = '#6b7079';
    ctx.beginPath();
    ctx.arc(x + d * 8, y - 7, 2, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawWarRaft(ctx, u, tc, P, time) {
  logRaft(ctx, P, -25, 25, 11, 6, 6, 5);
  // Rope lashings.
  for (const l of [-15, 13]) {
    const [a, b] = [P(l, -11, 5), P(l, 11, 5)];
    pole(ctx, a, b, 2.4, '#d3bd8a');
    pole(ctx, a, b, 0.7, '#8a734a');
  }
  const n = u.cargo ? u.cargo.length : 0;
  const parts = [];
  for (const d of [-1, 1]) {
    for (const l of [-19, -9, 1, 11]) {
      parts.push([l, d * 11, () => {
        const [x, y] = P(l, d * 10.5, 9);
        ellipse(ctx, x, y, 4.6, 4.4, '#33210f');
        ellipse(ctx, x, y - 0.3, 3.8, 3.6, (l / 10 | 0) % 2 ? tc.main : '#a87a49');
        ellipse(ctx, x, y - 0.3, 1.3, 1.3, IVORY);
      }]);
    }
  }
  for (const b of [-8, 0, 8]) {
    parts.push([22, b, () => {
      const [x0, y0] = P(20, b, 4);
      const [x1, y1] = P(30, b, 13);
      ctx.lineCap = 'round';
      pole(ctx, [x0, y0], mix([x0, y0], [x1, y1], 0.6), 3, '#8a6540');
      pole(ctx, mix([x0, y0], [x1, y1], 0.55), [x1, y1], 1.6, IVORY);
      ctx.lineCap = 'butt';
    }]);
  }
  parts.push([6, 0, () => {
    if (n) heads(ctx, P, n, 6, 1, true, tc);
    else {
      const [x, y] = P(8, 0, 5);
      rect(ctx, x - 4, y - 6, 8, 7, '#8a6540');
      rect(ctx, x - 4, y - 6, 8, 1.4, '#b08a58');
      rect(ctx, x - 0.6, y - 6, 1.2, 7, '#4f3820');
    }
  }]);
  parts.push([-8, 0, () => {
    mast(ctx, P, -8, 36, 3);
    squareSail(ctx, P, -8, 12, 33, 13, '#a87a49', (patch) => {
      patch([[-0.42, 0], [0.42, 0], [0.5, 1], [-0.5, 1]], tc.main);
      // A tusked grin.
      patch([[-0.3, 0.38], [-0.05, 0.42], [-0.24, 0.52]], IVORY);
      patch([[0.3, 0.38], [0.05, 0.42], [0.24, 0.52]], IVORY);
      patch([[-0.32, 0.64], [0.32, 0.64], [0.2, 0.78], [-0.2, 0.78]], IVORY);
    }, 0.7);
    const [x, y] = P(-8, 0, 37);
    beastSkull(ctx, x, y, 0.5);
  }]);
  stack(P, parts);
}

function drawLongship(ctx, u, tc, P, time) {
  // Oars first on the far side, then the hull, then the near side.
  const row = u.moving ? Math.sin(time * 5) : 0.3;
  const oars = (d) => {
    for (const l of [-10, -4, 2, 8]) {
      pole(ctx, P(l, d * 5, 6.5), P(l - 3 + row * 4, d * 14, 1 + Math.max(0, Math.cos(time * 5)) * (u.moving ? 2 : 0)), 1.3, '#b08a58');
    }
  };
  const near = P.c >= 0 ? 1 : -1;
  oars(-near);
  hull(ctx, P, [[-25, 0.8, 19, -20, 0.6], [-20, 3.4, 12, -17, 2.4], [-12, 6.4, 8.5, -11, 5], [8, 6.4, 8, 8, 5], [17, 3.6, 11, 15, 2.4], [24, 0.8, 19, 18, 0.5]], {
    side: '#6b4527',
    deck: '#9b7348',
    rail: '#2f1c0d',
    bands: [[0.72, 0.95, '#8f6238']],
    seams: 3,
  });
  oars(near);
  const parts = [];
  // Painted shields along the rail.
  for (const d of [-1, 1]) {
    [-13, -7, -1, 5, 11].forEach((l, i) => parts.push([l, d * 6.6, () => {
      const [x, y] = P(l, d * 6.8, 8);
      ellipse(ctx, x, y, 3.3, 3.3, '#2f1c0d');
      ellipse(ctx, x, y, 2.6, 2.6, i % 2 ? IVORY : tc.main);
      ellipse(ctx, x, y, 1, 1, '#8d939b');
    }]));
  }
  parts.push([24, 0, () => {
    const [x, y] = P(25, 0, 21);
    // A carved serpent for a figurehead.
    const f = Math.abs(P.c) > 0.25 ? Math.sign(P.c) : 0.0;
    if (f) {
      poly(ctx, [x - f * 4, y + 4, x - f * 3, y - 4, x + f * 2, y - 6, x + f * 8, y - 2, x + f * 7, y + 0.5, x + f * 2, y, x + f * 1, y + 5], tc.main, tc.dark);
      poly(ctx, [x + f * 3, y, x + f * 7, y + 1, x + f * 3, y + 3], IVORY);
      rect(ctx, x + f * 1.5 - 0.8, y - 4, 1.6, 1.6, '#ffe07a');
      poly(ctx, [x - f * 1, y - 4.5, x - f * 5, y - 9, x - f * 3, y - 3], IVORY);
    } else {
      ellipse(ctx, x, y - 1, 3.6, 4.4, tc.main);
      poly(ctx, [x - 2, y - 4, x - 6, y - 8, x - 3.4, y - 1.6], IVORY);
      poly(ctx, [x + 2, y - 4, x + 6, y - 8, x + 3.4, y - 1.6], IVORY);
      if (P.s > 0) {
        rect(ctx, x - 2.2, y - 2.4, 1.4, 1.6, '#ffe07a');
        rect(ctx, x + 0.8, y - 2.4, 1.4, 1.6, '#ffe07a');
        poly(ctx, [x - 1.6, y + 1.6, x + 1.6, y + 1.6, x, y + 4], IVORY);
      }
    }
  }]);
  parts.push([-1, 0, () => {
    mast(ctx, P, -1, 40, 2.6);
    squareSail(ctx, P, -1, 13, 36, 14, '#e6d8b4', (patch) => {
      for (const u0 of [-1, -0.38, 0.24]) patch([[u0 + (u0 < 0 ? 0 : 0.1), 0], [u0 + 0.36, 0], [u0 + 0.36, 0.5], [u0 + 0.36, 1], [u0 + (u0 < 0 ? 0 : 0.1), 1], [u0, 0.5]], tc.main);
      patch([[-0.1, 0.3], [0.1, 0.3], [0.06, 0.72], [-0.06, 0.72]], '#2a1a10');
      patch([[-0.02, 0.26], [0.4, 0.34], [0.34, 0.5], [0, 0.46]], '#2a1a10');
      patch([[0.02, 0.26], [-0.4, 0.34], [-0.34, 0.5], [0, 0.46]], '#2a1a10');
    });
    pennant(ctx, P, -1, 43, tc, time, 10);
  }]);
  stack(P, parts);
  if (u.attackAnim > 0) {
    // The gun sits in the bow.
    const k = 1 - u.attackAnim / 0.3;
    const [x, y] = P(26 + k * 8, 0, 12);
    ellipse(ctx, x, y, 4 + k * 5, 3.5 + k * 4, `rgba(226,222,214,${0.75 * (1 - k)})`);
    if (k < 0.45) ellipse(ctx, x, y, 3.4, 3, '#ffb03a');
  }
}

function drawIronjaw(ctx, u, tc, P, time) {
  const iron = '#565c67';
  hull(ctx, P, [[-28, 8, 14, -26, 6.5], [-18, 11, 12, -17, 9.5], [8, 11, 11.5, 8, 9.5], [18, 8, 13, 17, 6.5], [26, 3.4, 14, 25, 3]], {
    side: iron,
    deck: '#6f5a42',
    rail: '#23262c',
    bands: [[0.5, 0.56, '#2f333a'], [0.62, 0.84, tc.main]],
    ports: [[1, 0.2, 0.36], [1, 0.42, 0.36], [1, 0.64, 0.36], [1, 0.86, 0.36]],
    seams: 0,
  });
  // Rivets along the plates.
  for (const d of [-1, 1]) {
    if (P.c * d <= -0.15) continue;
    for (let l = -24; l < 18; l += 5) {
      const [x, y] = P(l, d * 10.6, 10.8);
      rect(ctx, x - 0.6, y - 0.6, 1.4, 1.4, '#c3cad4');
    }
  }
  const parts = [];
  // The ram: iron jaws set with teeth.
  parts.push([28, 0, () => {
    const up = [P(22, -6, 15), P(33, -2.5, 15), P(38, 0, 13), P(33, 2.5, 15), P(22, 6, 15)];
    const lowJaw = [P(20, -7, 3), P(32, -4, 1), P(40, 0, 3), P(32, 4, 1), P(20, 7, 3)];
    shape(ctx, [P(20, -7, 9), P(30, -4, 9), P(34, 0, 8), P(30, 4, 9), P(20, 7, 9)], '#1a0f0c');
    shape(ctx, lowJaw, '#3d424b', '#1d2025');
    const tooth = (l, b, h, dir) => {
      const [x, y] = P(l, b, h);
      poly(ctx, [x - 1.7, y, x + 1.7, y, x + 0.2, y - 4.6 * dir], IVORY, 'rgba(60,40,20,0.6)');
    };
    for (const [l, b] of [[25, -6], [32, -3.6], [37, 0], [32, 3.6], [25, 6]]) tooth(l, b, 3.4, 1);
    shape(ctx, up, '#6b727e', '#23262c');
    shape(ctx, [P(22, -3, 17), P(33, -1, 16.5), P(33, 1, 16.5), P(22, 3, 17)], '#868e9b');
    for (const [l, b] of [[27, -4.8], [33, -2.6], [33, 2.6], [27, 4.8]]) tooth(l, b, 13.5, -1);
    for (const d of [-1, 1]) {
      const [x, y] = P(25, d * 3.6, 18);
      ellipse(ctx, x, y, 2, 1.8, '#ffb52e');
      ellipse(ctx, x, y, 0.8, 1.3, '#4a1408');
    }
  }]);
  // Paddle wheels under painted housings.
  for (const d of [-1, 1]) {
    parts.push([-8, d * 13, () => {
      const spin = u.moving ? time * 5 : 0;
      ctx.save();
      const [x, y] = P(-8, d * 13, 4);
      for (let k = 0; k < 6; k++) {
        const a = spin + (k / 6) * Math.PI;
        const l = Math.cos(a) * 9;
        const h = Math.sin(a) * 6;
        pole(ctx, P(-8 - l, d * 13, 4 - h), P(-8 + l, d * 13, 4 + h), 1.6, '#4a3520');
      }
      ellipse(ctx, x, y, 2, 2, '#23262c');
      const arch = [];
      for (let k = 0; k <= 8; k++) arch.push(P(-8 - Math.cos((k / 8) * Math.PI) * 10, d * 13.6, 6 + Math.sin((k / 8) * Math.PI) * 9));
      const inner = [];
      for (let k = 8; k >= 0; k--) inner.push(P(-8 - Math.cos((k / 8) * Math.PI) * 10, d * 10, 7 + Math.sin((k / 8) * Math.PI) * 9));
      shape(ctx, [...arch, ...inner], tc.dark);
      shape(ctx, arch, tc.main, tc.dark);
      const [ex, ey] = P(-8, d * 13.8, 10);
      ellipse(ctx, ex, ey, 2.4 * Math.max(0.35, Math.abs(P.c)), 2.6, IVORY);
      ctx.restore();
    }]);
  }
  // Two stacks, one behind the other.
  for (const [l, h] of [[-21, 27], [-13, 31]]) {
    parts.push([l, 0, () => {
      pole(ctx, P(l, 0, 11), P(l, 0, h), 7, '#2b2e34');
      pole(ctx, P(l - 0.1, 0, 11).map((v, i) => (i ? v : v - 1.6)), P(l - 0.1, 0, h).map((v, i) => (i ? v : v - 1.6)), 1.6, '#6b727e');
      const [x, y] = P(l, 0, h);
      rect(ctx, x - 3.6, y + 4, 7.2, 3.2, tc.main);
      ellipse(ctx, x, y, 4.4, 2.2, '#4a4f59');
      ellipse(ctx, x, y, 3, 1.4, '#ff8a2a');
      smoke(ctx, x, y - 2, time + h, 3, '40,38,40', 5);
    }]);
  }
  // The turret with its two barrels.
  parts.push([6, 0, () => {
    const kick = attackCurve(u) * 3;
    const [x, y] = P(5, 0, 12);
    ellipse(ctx, x, y, 9, 6.4, '#23262c');
    rect(ctx, x - 8.5, y - 6, 17, 6, '#474d57');
    ellipse(ctx, x, y - 0.4, 8.5, 5.6, '#474d57');
    ellipse(ctx, x, y - 6, 8.5, 5.6, '#6b727e');
    ellipse(ctx, x, y - 6.4, 5, 3.2, tc.main);
    for (const b of P.c >= 0 ? [-3, 3] : [3, -3]) {
      const from = P(9 - kick, b, 15.5);
      const to = P(23 - kick, b, 17.5);
      ctx.lineCap = 'round';
      pole(ctx, from, to, 4.6, '#1d2025');
      pole(ctx, from, to, 3.2, '#3d424b');
      pole(ctx, [from[0], from[1] - 1], [to[0], to[1] - 1], 1, '#9aa3b0');
      ctx.lineCap = 'butt';
      ellipse(ctx, to[0], to[1], 2.4, 2.4, '#0c0c0e');
      if (u.attackAnim > 0) {
        const k = 1 - u.attackAnim / 0.3;
        const [fx, fy] = P(29 + k * 10, b * 1.3, 18);
        ellipse(ctx, fx, fy, 5 + k * 5, 4.4 + k * 4, `rgba(220,214,204,${0.8 * (1 - k)})`);
        if (k < 0.45) {
          ellipse(ctx, fx, fy, 4.6, 4, '#ff9a2a');
          ellipse(ctx, fx, fy, 2.4, 2.2, '#fff0b0');
        }
      }
    }
  }]);
  stack(P, parts);
}

const SHIPS = {
  human: { tanker: drawTanker, transport: drawFerry, destroyer: drawFrigate, battleship: drawShipOfTheLine, diver: DIVERS.human },
  orc: { tanker: drawTarBarge, transport: drawWarRaft, destroyer: drawLongship, battleship: drawIronjaw, diver: DIVERS.orc },
  elf: ELF_SHIPS,
};

// Length and half beam at the waterline, for shadows, wakes and rings.
export const SHIP_SIZE = { tanker: [44, 9], transport: [50, 10], destroyer: [48, 7], battleship: [62, 11], diver: [52, 8] };

/** Draws a ship heading `angle` around the origin. */
export function drawShipBody(ctx, u, tc, angle, time) {
  const draw = (SHIPS[u.faction] || SHIPS.human)[u.type];
  draw(ctx, u, tc, view(angle), time);
}

/** A ship on the water, with its shadow, bow wave and wake. */
export function drawShip(ctx, u, tc, x, y, angle, time) {
  const [len, half] = SHIP_SIZE[u.type];
  const P = view(angle);
  const at = (l, b) => {
    const [px, py] = P(l, b, 0);
    return [x + px, y + py];
  };
  const L = len / 2;
  const depth = u.def?.submerged ? depthOf(u, time) : 0;
  if (depth > 0.5) {
    stirWater(ctx, u, x, y, len, time);
    ctx.save();
    ctx.translate(x, y + Math.sin(time * 1.1 + (u.id || 0) * 1.3) * 1.2);
    throughWater(ctx, depth, (c) => drawShipBody(c, u, tc, angle, time));
    ctx.restore();
    return;
  }
  // Shadow on the water, away from the light.
  ctx.save();
  ctx.translate(x + 4, y + 3);
  ctx.transform(P.c, P.s * TILT, -P.s, P.c * TILT, 0, 0);
  ctx.fillStyle = 'rgba(6,24,44,0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 0, L * 1.02, half * 1.35, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (u.moving) {
    // Two arms of foam spreading from the bow.
    ctx.lineCap = 'round';
    for (const d of [-1, 1]) {
      const arm = (t) => at(L * 0.8 - t * len * 1.25, d * (half * 0.45 + 14 * t ** 0.8 + Math.sin(t * 9 - time * 7) * 0.8));
      for (let k = 0; k < 7; k++) {
        const t = k / 7;
        const [x0, y0] = arm(t);
        const [x1, y1] = arm(t + 1 / 7);
        ctx.strokeStyle = `rgba(232,246,250,${0.62 * (1 - t)})`;
        ctx.lineWidth = 2.4 - t * 1.4;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
    }
    for (let k = 0; k < 5; k++) {
      const t = (time * 1.1 + k / 5) % 1;
      const [px, py] = at(-L - t * 22, Math.sin(k * 4 + time * 3) * 2.5);
      ellipse(ctx, px, py, 2 + t * 4, 1.3 + t * 2.4, `rgba(226,242,247,${0.42 * (1 - t)})`);
    }
    ctx.lineCap = 'butt';
    ctx.lineWidth = 1;
  } else {
    // Ripples around a hull at rest.
    const t = (time * 0.5 + (u.id || 0) * 0.37) % 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.transform(P.c, P.s * TILT, -P.s, P.c * TILT, 0, 0);
    ctx.strokeStyle = `rgba(222,240,246,${0.32 * (1 - t)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, L + t * 7, half + 1 + t * 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 1.7 + (u.id || 0) * 1.3) * 0.8);
  ctx.rotate(Math.sin(time * 1.2 + (u.id || 0)) * 0.018);
  throughWater(ctx, depth, (c) => drawShipBody(c, u, tc, angle, time));
  ctx.restore();
}
