// What the elves go to sea in, for the classic view: a lily pad, a leaf, two
// birds and a shell. `P` places points by heading, side and height, see `view`.

import { attackCurve, ellipse, poly, rect } from './sprite-kit.js';
import { hull, pennant, pole, seats, shape, stack, TILT } from './sprites-sea.js';
import { puff } from './sprites-deep.js';
import {
  BLOSSOM, BROWN, CREAM, DEEP, LEAF, LEAF_DARK, LEAF_LIGHT, OLIVE, PALE, TAN, WOOD_DARK, WOOD_LIGHT,
  ears, face, inked, leaf, shine, strand,
} from './sprites-elf.js';

const TAU = Math.PI * 2;
const DOWN = '#f6f4ec'; // the white of the birds
const DOWN_DARK = '#c3cad0';
const DOWN_EDGE = '#7e8a94';

const near = (P) => (P.c >= 0 ? 1 : -1);

// ---------------------------------------------------------------------------
// The Lily Barge

function jar(ctx, x, y, tc) {
  ctx.save();
  ctx.translate(x, y);
  inked(ctx, 'M-2.4 0 C-5 -3 -5 -8 -2 -10 L2 -10 C5 -8 5 -3 2.4 0Z', '#b0623a', '#5e2f18');
  inked(ctx, 'M-2.2 -1 C-4 -3.4 -4 -7.4 -1.8 -9.2 L-0.6 -9.2 C-2.4 -7 -2.4 -3.4 -1 -1Z', '#dc9a68');
  rect(ctx, -4.1, -6.4, 8.2, 2.2, tc.main);
  ellipse(ctx, 0, -10.2, 2.5, 1.2, '#efe2bd');
  ctx.restore();
}

function lilyFlower(ctx, x, y, r) {
  // Three rounds of petals, the outer ones first.
  for (const [n, d, w, tilt, color, rib] of [[9, 1.25, 0.34, 0.34, '#d9798a', '#c0617a'], [7, 0.98, 0.32, 0.62, BLOSSOM, '#d9798a'], [5, 0.66, 0.3, 0.9, '#f7ccd2', '#e89aa5']]) {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + tilt;
      const py = Math.sin(a) * 0.6 - tilt * 0.62;
      leaf(ctx, x, y, x + Math.cos(a) * r * d, y + py * r * d, r * w, color, rib, 0.5);
    }
  }
  ellipse(ctx, x, y - r * 0.32, r * 0.24, r * 0.2, '#ffe08a');
}

function drawLilyBarge(ctx, u, tc, P, time) {
  const N = 26;
  // The notch every lily pad has points back.
  const ring = (rl, rb, h, notch) => {
    const pts = [];
    for (let k = 0; k < N; k++) {
      const a = Math.PI + ((k + 0.5) / N) * TAU;
      const cut = k === 0 || k === N - 1 ? notch : 1;
      const wave = 1 + Math.sin(a * 5) * 0.025;
      pts.push(P(Math.cos(a) * rl * cut * wave, Math.sin(a) * rb * wave, h));
    }
    return pts;
  };
  const low = ring(18, 12.4, 0, 0.8);
  const top = ring(24, 16.4, 7.5, 0.72);
  shape(ctx, low, '#33502a');
  for (let k = 0; k < N; k++) {
    const j = (k + 1) % N;
    const q = [top[k], top[j], low[j], low[k]];
    shape(ctx, q, k % 2 ? '#4c7436' : '#456b31', '#456b31');
  }
  shape(ctx, top, LEAF, '#33502a');
  shape(ctx, ring(21.4, 14.2, 5.4, 0.7), LEAF_LIGHT);
  // Veins run out from the middle.
  const mid = P(0, 0, 4.6);
  for (let k = 0; k < 9; k++) {
    const a = Math.PI + ((k + 0.5) / 9) * TAU;
    pole(ctx, mid, P(Math.cos(a) * 20, Math.sin(a) * 13.4, 5.6), 1, '#6f9a45');
  }
  // Her side's color round the rim.
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3.4;
  poly(ctx, top.flat(), null, tc.dark);
  ctx.lineWidth = 2;
  poly(ctx, top.flat(), null, tc.main);
  ctx.lineWidth = 1;
  ctx.lineJoin = 'miter';
  const parts = [[-13, 0, () => {
    const [x, y] = P(-14, 0, 9);
    lilyFlower(ctx, x, y, 11.5);
  }]];
  if (u.carry) {
    for (const [l, b] of [[2, -6], [9, -4.6], [2, 5.6], [9, 4.6], [5.4, 0.2]]) parts.push([l, b, () => jar(ctx, ...P(l, b, 5), tc)]);
  } else {
    // Dew, and the rings that the jars left.
    for (const [l, b] of [[3, -5], [9, 3], [2, 5]]) {
      const [x, y] = P(l, b, 5);
      ellipse(ctx, x, y, 3.4, 2.3, 'rgba(74,109,51,0.5)');
      ellipse(ctx, x, y, 2.4, 1.5, LEAF_LIGHT);
    }
    const [x, y] = P(6, -1, 5.4);
    ellipse(ctx, x, y, 2, 1.6, 'rgba(255,255,255,0.75)');
  }
  // He has a pole, a hat and all the time in the world.
  parts.push([-4, near(P) * 6, () => {
    const b = near(P) * 6.4;
    const [x, y] = P(-4, b, 5.4);
    const push = u.moving ? Math.sin(time * 3) : 0.3;
    ctx.save();
    ctx.translate(x, y - 8);
    ctx.scale(near(P) * 0.78, 0.78);
    strand(ctx, [6.4 + push * 2, -21, 3.4 - push * 3, 18], 2, WOOD_DARK);
    strand(ctx, [6 + push * 2, -21, 3 - push * 3, 18], 0.9, WOOD_LIGHT);
    rect(ctx, -3.6, 4, 2.8, 6, '#6d5a44');
    rect(ctx, 0.8, 4, 2.8, 6, '#6d5a44');
    poly(ctx, [-4.6, -6.6, 4.6, -6.6, 5.4, 5, -5.4, 5], tc.main);
    poly(ctx, [1.8, -6.6, 4.6, -6.6, 5.4, 5, 2.2, 5], tc.dark);
    rect(ctx, -5.2, 0.4, 10.4, 1.8, '#7a5230');
    ears(ctx, OLIVE);
    face(ctx, OLIVE);
    rect(ctx, -4.4, -15, 9, 2.4, '#3a2418');
    leaf(ctx, -8.4, -14.4, 10.4, -14.6, 2.6, LEAF, LEAF_DARK, 0.5);
    strand(ctx, [0, -4, 5.6 + push, -5], 2.8, CREAM);
    strand(ctx, [0, -3, 5 - push * 0.4, 1.4], 2.8, CREAM);
    ctx.restore();
  }]);
  stack(P, parts);
}

// ---------------------------------------------------------------------------
// The Leafboat

/** A sail cut like a leaf on the mast at `l`, turned so that it shows its face on any heading. */
function leafSail(ctx, P, l, h0, h1, half, tc) {
  const brace = -0.66 * Math.sin(2 * Math.atan2(P.s, P.c));
  const ux = Math.cos(brace);
  const uy = Math.sin(brace) * TILT;
  const w = half * (1 - 0.18 * P.c * P.c);
  const [mx, my] = P(l, 0, 0);
  // u from -1 to 1 across, v from 0 at the tip to 1 at the stem.
  const at = (u, v) => {
    const wide = Math.sin(Math.PI * v ** 1.25) ** 0.8 * u;
    const belly = Math.sin(Math.PI * v) * (1 - 0.35 * u * u);
    return [mx + ux * wide * w + P.c * 5 * belly, my + uy * wide * w - (h1 + (h0 - h1) * v) + P.s * 3.4 * belly];
  };
  const side = (u, from = 0, to = 1) => {
    const pts = [];
    for (let k = 0; k <= 8; k++) pts.push(at(u, from + ((to - from) * k) / 8));
    return pts;
  };
  shape(ctx, [...side(-1.12), ...side(1.12).reverse()], CREAM, 'rgba(40,28,16,0.6)');
  shape(ctx, [...side(-0.88, 0.05, 0.95), ...side(0, 0.05, 0.95).reverse()], tc.main);
  shape(ctx, [...side(0.88, 0.05, 0.95), ...side(0, 0.05, 0.95).reverse()], tc.dark);
  const rib = side(0, 0.02, 1).flat();
  strand(ctx, rib, 1.8, CREAM);
  for (const v of [0.34, 0.54, 0.74]) for (const u of [-0.8, 0.8]) strand(ctx, [...at(0, v), ...at(u, v - 0.15)], 0.9, CREAM);
}

function passengers(ctx, P, n, h, l, tc) {
  seats(P, n, l).forEach(([a, b], i) => {
    const [x, y] = P(a, b, h);
    const [skin, dark] = [PALE, BROWN, TAN, DEEP, OLIVE][(i * 3) % 5];
    ellipse(ctx, x, y - 1, 3.6, 2.8, tc.main);
    poly(ctx, [x - 1, y - 6.4, x - 7, y - 8.4, x - 1, y - 3.4], skin);
    poly(ctx, [x + 1, y - 6.4, x + 7, y - 8.4, x + 1, y - 3.4], dark);
    ellipse(ctx, x, y - 4.8, 2.8, 2.8, skin);
    ctx.fillStyle = ['#c8602c', '#1d1a20', '#e0aa4c', '#eef3f5', '#7b3d22'][(i * 2) % 5];
    ctx.beginPath();
    ctx.arc(x, y - 5.2, 3.1, Math.PI, 0);
    ctx.fill();
  });
}

function drawLeafboat(ctx, u, tc, P, time) {
  hull(ctx, P, [[-26, 1, 17, -20, 0.8], [-19, 7, 11.5, -16, 5.6], [-9, 10.5, 9, -9, 8], [8, 10.5, 8.5, 8, 8], [18, 6.6, 10.5, 16, 5], [26, 0.8, 16, 20, 0.6]], {
    side: '#5d8a3a',
    deck: LEAF_LIGHT,
    rail: '#3c5c28',
    bands: [[0.74, 1, tc.main]],
    seams: 0,
  });
  // One leaf, so there is a rib down the middle and veins to the edges.
  pole(ctx, P(-24, 0, 14), P(24, 0, 13.4), 2, '#5d8a3a');
  for (const l of [-14, -6, 2, 10]) for (const d of [-1, 1]) pole(ctx, P(l, 0, 8), P(l + 6, d * 8.6, 9), 1, '#6f9a45');
  const n = u.cargo ? u.cargo.length : 0;
  const stem = () => {
    // The stem curls up at the bow, with a lantern in the curl.
    const pts = [];
    for (let k = 0; k <= 12; k++) {
      const a = -0.5 + (k / 12) * 4.6;
      const r = 9.6 - k * 0.5;
      pts.push(...P(24 + Math.sin(a) * r * 0.9 - 1, 0, 25 - Math.cos(a) * r));
    }
    strand(ctx, [...P(24, 0, 14), ...pts], 3.6, '#3c5c28');
    strand(ctx, [...P(24, 0, 14), ...pts], 1.8, '#86a94c');
    const [x, y] = P(23, 0, 25);
    shine(ctx, x, y, 8, '255,210,122');
    ellipse(ctx, x, y, 2.4, 2.8, '#ffe6a8');
  };
  stack(P, [
    [25, 0, stem],
    [7, 0, () => {
      if (n) passengers(ctx, P, n, 8.5, 2, tc);
      else {
        // Bundles, so that it doesn't look forgotten.
        for (const [l, b, c] of [[4, -3, '#d8c69c'], [10, 2.6, '#b98a4c']]) {
          const [x, y] = P(l, b, 8);
          ellipse(ctx, x, y - 2.4, 4.2, 3.4, c);
          rect(ctx, x - 0.6, y - 5.6, 1.3, 6.4, '#7a5230');
          ellipse(ctx, x, y - 5.8, 1.6, 1.2, c);
        }
      }
    }],
    [-7, 0, () => {
      strand(ctx, [...P(-7, 0, 7), ...P(-7.6, 0, 24), ...P(-7, 0, 41)], 2.6, WOOD_DARK);
      leafSail(ctx, P, -7, 13, 42, 15, tc);
      pennant(ctx, P, -7, 45, tc, time, 9);
    }],
  ]);
}

// ---------------------------------------------------------------------------
// The birds

/**
 * One wing held up over the side. `tips` and `roots` are its feathers, from
 * the front to the back, as [along, across, up]; the band on its shoulder has
 * the color of the side.
 */
function wing(ctx, P, d, roots, tips, w, band, colors) {
  const at = ([l, b, h]) => P(l, b * d, h);
  for (let k = tips.length - 1; k >= 0; k--) {
    const a = at(roots[k]);
    const b = at(tips[k]);
    leaf(ctx, ...a, ...b, w + 0.9, DOWN_EDGE, null, 0.6);
    leaf(ctx, ...a, ...b, w, k % 2 ? colors[1] : colors[0], null, 0.6);
  }
  shape(ctx, band.map(at), colors[2], colors[3]);
}

// A long neck through points in the plane of the keel, thick at the bottom.
function neck(ctx, P, pts, w0, w1) {
  ctx.lineCap = 'round';
  for (const [grow, color, off] of [[1.8, DOWN_EDGE, 0], [0, DOWN_DARK, 0], [-1.6, DOWN, -0.7]]) {
    for (let k = 0; k < pts.length - 1; k++) {
      const a = P(pts[k][0], 0, pts[k][1]);
      const b = P(pts[k + 1][0], 0, pts[k + 1][1]);
      pole(ctx, [a[0] + off, a[1]], [b[0] + off, b[1]], w0 + ((w1 - w0) * k) / (pts.length - 2) + grow, color);
    }
  }
  ctx.lineCap = 'butt';
}

// Where a smooth line through a few points goes.
function smooth(points, n) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const f = (i / n) * (points.length - 1);
    const k = Math.min(points.length - 2, Math.floor(f));
    const t = f - k;
    const p = (j) => points[Math.max(0, Math.min(points.length - 1, k + j))];
    out.push([0, 1].map((c) => 0.5 * (2 * p(0)[c] + (p(1)[c] - p(-1)[c]) * t + (2 * p(-1)[c] - 5 * p(0)[c] + 4 * p(1)[c] - p(2)[c]) * t * t + (3 * p(0)[c] - p(-1)[c] - 3 * p(1)[c] + p(2)[c]) * t ** 3)));
  }
  return out;
}

function birdHead(ctx, P, l, h, r, bill, color, dark) {
  const [x, y] = P(l, 0, h);
  const beak = () => {
    const [bx, by] = P(l + bill, 0, h - bill * 0.22);
    const nx = -(by - y);
    const ny = bx - x;
    const k = (r * 0.62) / (Math.hypot(nx, ny) || 1);
    poly(ctx, [x + nx * k, y + ny * k, bx, by, x - nx * k, y - ny * k], color, dark);
  };
  if (P.s < 0) beak();
  ellipse(ctx, x, y, r + 0.9, r * 0.92 + 0.9, DOWN_EDGE);
  ellipse(ctx, x, y, r, r * 0.92, DOWN);
  if (P.s >= 0) beak();
  for (const b of [-r * 0.62, r * 0.62]) {
    if (P.depth(r * 0.4, b) < -r * 0.4) continue;
    const [ex, ey] = P(l + r * 0.42, b, h + r * 0.24);
    ellipse(ctx, ex, ey, r * 0.24, r * 0.26, '#1d1712');
  }
}

function drawSwanSloop(ctx, u, tc, P, time) {
  const beat = attackCurve(u);
  const lift = Math.sin(time * 1.6 + (u.id || 0)) * 0.8 + beat * 5;
  const sides = (d) => {
    const roots = [[8, 5.4, 9], [3, 6, 9.4], [-3, 6.4, 9.4], [-9, 6.2, 9.6], [-14, 5.4, 10], [-17, 4.6, 10.4]];
    const tips = [[0, 11, 27 + lift], [-8, 12.6, 27 + lift], [-15, 13, 24.6 + lift], [-21, 12.4, 21 + lift], [-25, 11, 17 + lift * 0.7], [-28, 9, 13 + lift * 0.4]];
    const band = [[10, 5, 8], [5, 9, 16 + lift * 0.5], [-2, 10, 18 + lift * 0.5], [-10, 10, 16.4 + lift * 0.5], [-19, 6, 10], [-8, 6.2, 8]];
    wing(ctx, P, d, roots, tips, 3.1, band, [DOWN, '#e4e6e3', DOWN, DOWN_EDGE]);
    shape(ctx, [[9, 5.4, 8.6], [5.4, 8.8, 15 + lift * 0.4], [-2, 9.8, 17 + lift * 0.4], [-9, 9.8, 15.4 + lift * 0.4], [-9, 8.4, 12.4], [-1, 8.2, 13], [4, 7, 11]].map(([l, b, h]) => P(l, b * d, h)), tc.main);
  };
  const head = () => {
    neck(ctx, P, smooth([[14, 6], [23, 12], [21.5, 21], [18.6, 28], [22.6, 34]], 12), 9, 4.6);
    birdHead(ctx, P, 23.6, 34, 4.4, 9.4, '#f0a53a', '#8a5412');
    // A collar in her color.
    const [x, y] = P(21.4, 0, 21.4);
    ellipse(ctx, x, y, 4.4, 2, tc.dark);
    ellipse(ctx, x, y - 0.6, 4, 1.5, tc.main);
  };
  sides(-near(P));
  if (P.s < 0) head();
  hull(ctx, P, [[-24, 1, 15, -19, 0.8], [-17, 5.4, 10.4, -15, 4], [-7, 7.4, 9, -7, 5.8], [7, 7.2, 8.6, 7, 5.6], [15, 4.8, 9, 14, 3.4], [21, 0.8, 9.6, 18, 0.5]], {
    side: '#e6e8e4',
    deck: '#c9a877',
    rail: DOWN_EDGE,
    bands: [[0.2, 0.42, tc.main]],
    seams: 0,
  });
  stack(P, [
    [-22, 0, () => {
      for (const [b, h] of [[-3, 18], [3, 18], [0, 21]]) {
        leaf(ctx, ...P(-17, b * 0.5, 10), ...P(-28, b, h), 2.8, DOWN_EDGE);
        leaf(ctx, ...P(-17, b * 0.5, 10), ...P(-27.4, b, h - 0.4), 2, DOWN);
      }
    }],
    [-1, 0, () => {
      strand(ctx, [...P(-2, 0, 8), ...P(-2, 0, 40)], 2.4, WOOD_DARK);
      leafSail(ctx, P, -2, 14, 41, 12, tc);
      pennant(ctx, P, -2, 44, tc, time, 9);
    }],
  ]);
  sides(near(P));
  if (P.s >= 0) head();
}

function drawGreatHeron(ctx, u, tc, P, time) {
  const beat = attackCurve(u);
  const lift = Math.sin(time * 1.3 + (u.id || 0)) * 0.9 + beat * 4;
  // Two pairs of wings, each a sail.
  const sail = (l0, d, k) => {
    const S = (l, b, h) => [l0 + l * k, b * k, 12 + (h - 12) * k + (lift * h) / 40];
    const roots = [S(6, 4, 14), S(3, 4, 14), S(0, 4.4, 14), S(-3, 4.4, 14), S(-6, 4, 14), S(-8, 4, 14)];
    const tips = [S(-1, 17, 49), S(-7, 20, 48), S(-12, 22, 44), S(-16, 22.6, 38), S(-18, 21, 31), S(-18, 18, 24)];
    const band = [S(7, 4, 13), S(5.4, 9, 27), S(3, 12.4, 35), S(-3.6, 14.4, 33.4), S(-8, 14.4, 27.6), S(-10.4, 11.4, 20.6), S(-9, 4, 13)];
    wing(ctx, P, d, roots, tips, 3.7 * k, band, ['#dfe4e6', '#b9c3ca', tc.main, tc.dark]);
    const rib = [S(6, 4, 14), S(4.4, 9, 27), S(2.4, 12.4, 35)].map(([l, b, h]) => P(l, b * d, h));
    strand(ctx, rib.flat(), 2.4, WOOD_LIGHT);
    for (const [f, t] of [[S(4, 6, 19), S(-8.4, 8, 17)], [S(4.4, 9, 26), S(-8.4, 13, 24)]]) strand(ctx, [...P(f[0], f[1] * d, f[2]), ...P(t[0], t[1] * d, t[2])], 1.2, tc.light);
  };
  const head = () => {
    neck(ctx, P, smooth([[19, 10], [30, 17], [30, 27], [22, 36], [21, 47], [27, 54 - beat * 6]], 16), 10.5, 5);
    const [x, y] = P(27, 0, 54 - beat * 6);
    // A crest, blown back.
    for (const [b, k] of [[-1.6, tc.dark], [1.6, tc.main]]) leaf(ctx, x, y - 2.6, ...P(13, b * 3, 59 - beat * 6), 1.7, k);
    birdHead(ctx, P, 28, 54 - beat * 6, 5, 18, '#e0a03c', '#7d4a12');
    const [cx, cy] = P(29.4, 0, 25);
    ellipse(ctx, cx, cy, 5.2, 2.4, tc.dark);
    ellipse(ctx, cx, cy - 0.7, 4.8, 1.9, tc.main);
  };
  const far = -near(P);
  if (P.s < 0) head();
  sail(P.s >= 0 ? -15 : 6, far, P.s >= 0 ? 0.86 : 1);
  sail(P.s >= 0 ? 6 : -15, far, P.s >= 0 ? 1 : 0.86);
  hull(ctx, P, [[-32, 1.4, 21, -25, 1], [-23, 8, 15, -20, 6], [-10, 10.6, 13, -10, 8], [8, 10.4, 12.6, 8, 8], [19, 6.8, 13, 17, 5], [27, 1, 14, 22, 0.6]], {
    side: '#c9d0d4',
    deck: '#c9a877',
    rail: '#66717c',
    bands: [[0.14, 0.34, tc.main], [0.8, 1, '#eef0ee']],
    seams: 0,
  });
  // Lanterns along the side we see; they are the guns too.
  const d = near(P);
  const side = [];
  for (const l of [-20, -12, -4, 4, 12]) side.push(P(l, d * (l > 8 ? 9.6 : l < -14 ? 9.4 : 11), 8.4));
  for (const [x, y] of side) shine(ctx, x, y, 7, '255,196,96', 0.8 + beat);
  for (const [x, y] of side) {
    rect(ctx, x - 1.6, y - 3.6, 3.2, 1.4, WOOD_DARK);
    ellipse(ctx, x, y, 2.2, 2.6, '#c47a1c');
    ellipse(ctx, x, y - 0.2, 1.6, 2, '#fff0b8');
  }
  stack(P, [
    [-29, 0, () => {
      for (const [b, h] of [[-5, 22], [5, 22], [0, 27]]) {
        leaf(ctx, ...P(-22, b * 0.5, 14), ...P(-37, b, h), 3.6, DOWN_EDGE);
        leaf(ctx, ...P(-22, b * 0.5, 14), ...P(-36.4, b, h - 0.5), 2.7, '#dfe4e6');
      }
    }],
    [-4, 0, () => {
      // The mast, with the biggest lantern of all.
      strand(ctx, [...P(-4, 0, 12), ...P(-5, 0, 34), ...P(-4, 0, 58)], 2.8, WOOD_DARK);
      pennant(ctx, P, -4, 63, tc, time, 13);
      const [x, y] = P(-4, 0, 53);
      shine(ctx, x, y, 11, '255,196,96', 0.9);
      ellipse(ctx, x, y, 3.8, 4.4, '#c47a1c');
      ellipse(ctx, x, y - 0.2, 2.8, 3.4, '#ffe9a6');
      rect(ctx, x - 2.4, y - 5.6, 4.8, 1.8, WOOD_DARK);
    }],
  ]);
  sail(P.s >= 0 ? -15 : 6, d, P.s >= 0 ? 0.86 : 1);
  sail(P.s >= 0 ? 6 : -15, d, P.s >= 0 ? 1 : 0.86);
  if (P.s >= 0) head();
}

// ---------------------------------------------------------------------------
// The Nautilus

const SHELL = [-5, 11, 14.6, 8]; // along and up of its middle, its radius, half its width

function drawNautilus(ctx, u, tc, P, time) {
  const [cl, ch, R, W] = SHELL;
  const row = Math.sin(time * (u.moving ? 7 : 2.2) + (u.id || 0));
  const paddle = (d) => {
    shape(ctx, [P(4, d * 6, 5), P(-1, d * 6, 5), P(-7 - row * 3, d * 17, 3 - row * 2), P(-1 - row * 3, d * 18, 3 - row * 2)], tc.main, tc.dark);
    pole(ctx, P(2, d * 6, 5), P(-3 - row * 3, d * 16.4, 3.4 - row * 2), 1.2, CREAM);
  };
  // The neck of the shell and the round window in it.
  const window = () => {
    ctx.lineCap = 'round';
    pole(ctx, P(0, 0, 6.6), P(9, 0, 7), 17, '#7a5230');
    pole(ctx, P(0, 0, 6.8), P(9, 0, 7.2), 15, CREAM);
    ctx.lineCap = 'butt';
    const s = Math.max(0.3, Math.abs(P.s));
    const disc = (l, r, color) => {
      const [x, y] = P(l, 0, 7);
      ellipse(ctx, x, y, r * s + 1, r, color);
    };
    // A band in her color, then brass, then glass.
    disc(9, 9, tc.dark);
    disc(11, 8.8, tc.main);
    if (P.s < -0.15) return;
    disc(13.4, 8.2, '#7a5410');
    disc(14.4, 7.6, '#e2b24a');
    disc(15.4, 6, '#2c6d78');
    disc(16.2, 5.2, '#9fe3df');
    const [x, y] = P(16.6, 0, 6.6);
    const w = 0.4 + 0.6 * s;
    poly(ctx, [x - 1.6 * w, y - 0.6, x - 5 * w, y - 2.6, x - 1.6 * w, y + 1.4], TAN[1]);
    poly(ctx, [x + 1.6 * w, y - 0.6, x + 5 * w, y - 2.6, x + 1.6 * w, y + 1.4], TAN[1]);
    ellipse(ctx, x, y + 0.6, 2.7 * w, 2.9, TAN[0]);
    ellipse(ctx, x, y - 1.4, 2.8 * w, 1.6, '#7b3d22');
    rect(ctx, x - 1.5 * w, y + 0.2, 1, 1.3, '#1d1712');
    rect(ctx, x + 0.7 * w, y + 0.2, 1, 1.3, '#1d1712');
    ellipse(ctx, x - 2.4 * w, y - 3, 1.3, 1, 'rgba(255,255,255,0.85)');
  };
  const shell = () => {
    const [x, y] = P(cl, 0, ch);
    const rx = Math.hypot(R * P.c, W * P.s);
    ellipse(ctx, x, y, rx + 1.2, R + 1.2, '#5e3a1c');
    ellipse(ctx, x, y, rx, R, '#efe0bd');
    // Stripes run over the shell from one side to the other.
    const seen = (l, b, h) => (l * P.s + (b * P.c * R) / W) * 0.7 + h * 0.7 > -0.5;
    for (let k = 0; k < 13; k++) {
      const a = 0.5 + (k / 13) * TAU;
      const w = 2.1 * (0.5 + 0.5 * (k / 13));
      let last = null;
      for (let j = -5; j <= 5; j++) {
        const t = (j / 5) * 1.3;
        const r = R * Math.cos(t);
        const b = W * Math.sin(t);
        const bend = a - Math.abs(t) * 0.55;
        const l = Math.cos(bend) * r;
        const h = Math.sin(bend) * r;
        const p = seen(l, b, h) ? P(cl + l, b, ch + h) : null;
        if (last && p) pole(ctx, last, p, w * Math.cos(t) + 0.6, '#a8643a');
        last = p;
      }
    }
    if (Math.abs(P.c) > 0.25) {
      // Round and round to the middle, on the side we see.
      const d = near(P);
      const turn = [];
      for (let k = 0; k <= 22; k++) {
        const a = -0.5 + (k / 22) * 9.4;
        const r = R * 0.74 * (1 - k / 25);
        turn.push(...P(cl + Math.cos(a) * r, d * W * Math.sqrt(1 - (r / R) ** 2), ch + Math.sin(a) * r));
      }
      strand(ctx, turn, 2.4, '#7a4526');
      strand(ctx, turn, 0.8, '#d49a62');
    }
    ellipse(ctx, x - rx * 0.34, y - R * 0.5, rx * 0.2, R * 0.16, 'rgba(255,255,255,0.55)');
  };
  // It looks out on a stalk, like a snail.
  const stalk = () => {
    const sway = Math.sin(time * 1.7 + (u.id || 0)) * 1.4;
    const [ax, ay] = P(5, 0, 15);
    const [bx, by] = P(7, sway * 0.5, 25);
    const [tx, ty] = P(10, sway, 30);
    strand(ctx, [ax, ay, bx, by, tx, ty], 3.2, '#5e3a1c');
    strand(ctx, [ax, ay, bx, by, tx, ty], 1.8, '#e2b24a');
    ellipse(ctx, tx, ty, 3.3, 3.3, '#7a5410');
    ellipse(ctx, tx + P.c * 0.8, ty + P.s * 0.5, 2.2, 2.2, '#bff0ff');
    ellipse(ctx, tx + P.c * 1.5, ty + P.s * 0.9, 0.9, 1, '#1d1712');
  };
  const rudder = () => shape(ctx, [P(-17, 0, 8), P(-28, row * 3, 15), P(-25, row * 2, 7), P(-27, row * 3, 0), P(-17, 0, 4)], tc.main, tc.dark);
  paddle(-near(P));
  if (P.s >= 0) {
    rudder();
    shell();
    window();
    stalk();
  } else {
    window();
    stalk();
    shell();
    rudder();
  }
  paddle(near(P));
  puff(ctx, u, P, 24);
}

export const ELF_SHIPS = { tanker: drawLilyBarge, transport: drawLeafboat, destroyer: drawSwanSloop, battleship: drawGreatHeron, diver: drawNautilus };
