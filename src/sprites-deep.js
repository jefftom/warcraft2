// For the classic view: whoever pushes a keg of powder about, and what swims
// under water. Like the ships, the divers are modelled along the keel and
// projected for the heading they have.

import { ORC_SHADE, ORC_SKIN, IVORY, SKIN, attackCurve, body, ellipse, head, legs, orcBody, orcHead, poly, rect } from './sprite-kit.js';
import { TILT, pole, shape } from './sprites-sea.js';

const TAU = Math.PI * 2;

// ---------------------------------------------------------------------------
// Powder

const isLit = (u) => !!u.order && (u.order.type === 'blast' || u.order.type === 'attack');

/** A fuse from (x, y) to a spark that never quite holds still. */
function fuse(ctx, x, y, dx, dy, u, time) {
  const lit = isLit(u);
  ctx.strokeStyle = '#e8dcc0';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + dx * 0.1, y + dy * 1.2, x + dx, y + dy);
  ctx.stroke();
  ctx.lineWidth = 1;
  const f = 0.7 + 0.3 * Math.sin(time * 31 + (u.id || 0)) * Math.sin(time * 17);
  const r = (lit ? 5.4 : 3) * f;
  const [sx, sy] = [x + dx, y + dy];
  ellipse(ctx, sx, sy, r * 1.6, r * 1.6, 'rgba(255,150,40,0.35)');
  for (let i = 0; i < (lit ? 7 : 4); i++) {
    const a = i * 2.4 + Math.floor(time * 14) * 1.7;
    const d = r * (0.9 + 0.9 * ((i * 0.37 + time * 3) % 1));
    rect(ctx, sx + Math.cos(a) * d - 0.7, sy + Math.sin(a) * d - 0.7, 1.4, 1.4, '#ffd35a');
  }
  ellipse(ctx, sx, sy, r * 0.8, r * 0.8, '#ffb02e');
  ellipse(ctx, sx, sy, r * 0.4, r * 0.4, '#fffbe0');
}

/** Pushes a wheelbarrow with far too much in it, leaning well away from it. */
function drawPowderBarrow(ctx, u, tc, time) {
  const roll = u.walkAnim * 5;
  const lean = u.moving ? 0.16 : 0;
  ctx.save();
  ctx.translate(-7, 0);
  legs(ctx, u.walkAnim * (isLit(u) ? 1.3 : 0.9), u.moving, '#4f4436');
  ctx.rotate(lean);
  body(ctx, '#8a6a4a', tc.main);
  head(ctx, null);
  // A bandanna, and wide eyes.
  poly(ctx, [-5, -11, -4.5, -14.5, 0, -16, 4.5, -14.5, 5.2, -11.6], tc.main);
  poly(ctx, [-4.6, -12, -10, -14, -9, -9.5], tc.dark);
  ellipse(ctx, 2.4, -10, 1.8, 2, '#ffffff');
  rect(ctx, 2.4, -10.6, 1.3, 1.6, '#2a1f14');
  ctx.restore();
  // The far wheel strut, the tray, and the keg in it.
  poly(ctx, [2, 2, 18, 2, 15, 8, 5, 8], '#7a5230', '#3d2814');
  const jolt = u.moving ? Math.abs(Math.sin(u.walkAnim * 6)) * 0.8 : 0;
  ctx.save();
  ctx.translate(10, 2 - jolt);
  ctx.beginPath();
  ctx.moveTo(-5.4, 0);
  ctx.quadraticCurveTo(-8.4, -8, -5.4, -16);
  ctx.lineTo(5.4, -16);
  ctx.quadraticCurveTo(8.4, -8, 5.4, 0);
  ctx.closePath();
  ctx.fillStyle = '#8f5f35';
  ctx.fill();
  ctx.strokeStyle = '#3d2814';
  ctx.stroke();
  for (const x of [-3.2, 0.4, 3.8]) rect(ctx, x, -15, 0.9, 14.5, 'rgba(60,36,16,0.55)');
  rect(ctx, -5.2, -14.6, 1.8, 13, 'rgba(255,225,170,0.28)');
  rect(ctx, -6.2, -13.4, 12.4, 1.9, '#3a3d44');
  rect(ctx, -6.2, -3.8, 12.4, 1.9, '#3a3d44');
  rect(ctx, -7.1, -10.4, 14.2, 5.2, tc.main);
  // A flame painted on the band says what is inside.
  poly(ctx, [-2, -5.8, -2.6, -8, -0.4, -10, 0.2, -8.2, 1.4, -9.2, 2.4, -7.2, 1.8, -5.8], '#ffe08a');
  ellipse(ctx, 0, -16, 5.4, 1.9, '#a87443');
  fuse(ctx, 1, -16.5, 5, -5, u, time);
  ctx.restore();
  // The front board, the wheel, and the shafts he holds.
  poly(ctx, [2, 2, 18, 2, 16.6, 5, 3.4, 5], '#9a6d40');
  ctx.save();
  ctx.translate(17, 8.4);
  ctx.rotate(roll);
  ellipse(ctx, 0, 0, 4.6, 4.6, '#33210f');
  ellipse(ctx, 0, 0, 3.2, 3.2, '#a87443');
  rect(ctx, -3.4, -0.7, 6.8, 1.4, '#33210f');
  rect(ctx, -0.7, -3.4, 1.4, 6.8, '#33210f');
  ctx.restore();
  ctx.lineCap = 'round';
  pole(ctx, [-3, 0], [17, 8], 1.8, '#5a3d22');
  pole(ctx, [5, 6], [4, 11.5], 1.6, '#5a3d22');
  pole(ctx, [-7, -3], [-2.6, 0.4], 3.2, '#8a6a4a');
  ctx.lineCap = 'butt';
  ellipse(ctx, -2.2, 0.4, 2, 2, SKIN);
}

/** Rolls a keg along with both hands, and hasn't thought about what comes after. */
function drawKegRoller(ctx, u, tc, time) {
  const roll = u.walkAnim * 3.2;
  const step = u.moving ? Math.sin(u.walkAnim * (isLit(u) ? 9 : 6)) * 1.2 : 0;
  ctx.save();
  ctx.translate(-7, 0);
  legs(ctx, u.walkAnim * (isLit(u) ? 1.3 : 0.9), u.moving, '#5a4630');
  ctx.rotate(0.2);
  orcBody(ctx, ORC_SHADE, tc);
  poly(ctx, [-6, -6, -3, -6, 6, 2, 3, 2], '#6b4a2a');
  orcHead(ctx);
  // Goggles pushed up on a leather cap: safety first.
  ctx.fillStyle = '#6b4a2a';
  ctx.beginPath();
  ctx.arc(1, -11.5, 5.6, Math.PI, 0);
  ctx.fill();
  rect(ctx, -4.6, -13.4, 11.4, 2, '#3a2716');
  ellipse(ctx, 3.4, -13.4, 2.4, 2, '#8fd0d8');
  ctx.restore();
  // The keg from its end: hoops, planks and a painted skull.
  ctx.save();
  ctx.translate(9.5, 2.4);
  ellipse(ctx, 0, 0, 10, 10, '#2b1d10');
  ellipse(ctx, 0, 0, 9.2, 9.2, tc.main);
  ellipse(ctx, 0, 0, 7.4, 7.4, '#3a3d44');
  ellipse(ctx, 0, 0, 6.6, 6.6, '#8f5f35');
  ctx.save();
  ctx.rotate(roll);
  for (const y of [-3.4, -0.4, 2.6]) rect(ctx, -6, y, 12, 0.9, 'rgba(60,36,16,0.6)');
  rect(ctx, -9.6, -1, 3, 2, tc.light);
  rect(ctx, 6.6, -1, 3, 2, tc.light);
  ellipse(ctx, 0, -0.6, 3.3, 3, IVORY);
  rect(ctx, -1.7, 1.4, 3.4, 2.2, IVORY);
  ellipse(ctx, -1.3, -0.6, 0.9, 1, '#2a1f14');
  ellipse(ctx, 1.3, -0.6, 0.9, 1, '#2a1f14');
  ctx.restore();
  ctx.fillStyle = 'rgba(255,240,210,0.22)';
  ctx.beginPath();
  ctx.arc(0, 0, 9, Math.PI * 1.05, Math.PI * 1.6);
  ctx.arc(0, 0, 7.4, Math.PI * 1.6, Math.PI * 1.05, true);
  ctx.fill();
  fuse(ctx, 3, -7, 5, -8, u, time);
  ctx.restore();
  ctx.lineCap = 'round';
  pole(ctx, [-6, -3], [1.6 + step, -3.4], 3.6, ORC_SKIN);
  pole(ctx, [-6, -1], [1 - step, 2.4], 3.4, ORC_SHADE);
  ctx.lineCap = 'butt';
  ellipse(ctx, 2 + step, -3.4, 2.2, 2.2, ORC_SKIN);
}

export const POWDER_UNITS = { human: { barrow: drawPowderBarrow }, orc: { barrow: drawKegRoller } };

// ---------------------------------------------------------------------------
// Divers

/**
 * A round body along the keel: `at(l)` gives its radius and the height of its
 * middle for l from `from` to `to`.
 */
function trunk(ctx, P, from, to, at, [dark, main, light]) {
  const steps = 26;
  const pass = (grow, up, scale, color) => {
    for (let k = 0; k <= steps; k++) {
      // From far to near, so that what is closer covers the rest.
      const f = P.s >= 0 ? k / steps : 1 - k / steps;
      const l = from + (to - from) * f;
      const [r, h] = at(l);
      const [x, y] = P(l, 0, h);
      ellipse(ctx, x, y - up * r, r * scale + grow, r * scale + grow, color);
    }
  };
  pass(1.3, 0, 1, dark);
  pass(0, 0, 1, main);
  pass(0, 0.42, 0.42, light);
}

/** A hoop around the body at `l`. */
function hoop(ctx, P, l, at, color, w = 1.6) {
  const [r, h] = at(l);
  const [x, y] = P(l, 0, h);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.ellipse(x, y, r * Math.max(0.16, Math.abs(P.s)), r, P.c * P.s > 0 ? -0.2 : 0.2, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 1;
}

const knots = (table) => (l) => {
  let k = 0;
  while (k < table.length - 2 && l > table[k + 1][0]) k++;
  const [l0, r0, h0] = table[k];
  const [l1, r1, h1] = table[k + 1];
  const f = Math.max(0, Math.min(1, (l - l0) / (l1 - l0)));
  const s = f * f * (3 - 2 * f);
  return [r0 + (r1 - r0) * s, h0 + (h1 - h0) * s];
};

const PIKE = knots([[-24, 1.8, 5], [-12, 5.2, 5], [0, 7.6, 5.4], [9, 7, 5], [19, 4.2, 4.4], [28, 2.2, 3.6]]);
const ANGLER = knots([[-22, 2, 6], [-10, 7.6, 6], [4, 11, 6.4], [13, 10.4, 6], [19, 8.4, 5]]);

/** A clockwork fish of riveted brass, with a propeller for a tail. */
function drawBrassPike(ctx, u, tc, P, time) {
  const spin = time * (u.moving ? 16 : 2.4) + (u.id || 0);
  const wag = Math.sin(time * 3 + (u.id || 0)) * 2;
  const fin = (d) => {
    // Side fins row slowly.
    const row = Math.sin(time * 2.6 + (u.id || 0)) * 2.4;
    shape(ctx, [P(5, d * 6, 4), P(-1, d * 6, 4), P(-7, d * 15, 3 + row), P(1, d * 13, 3 + row)], tc.dark, '#5b3f16');
  };
  const near = P.c >= 0 ? 1 : -1;
  const tail = () => {
    shape(ctx, [P(-18, 0, 6), P(-28, wag, 16), P(-25, wag * 0.4, 5), P(-28, wag, -3), P(-18, 0, 3)], tc.main, tc.dark);
    const [x, y] = P(-29, 0, 5);
    for (let k = 0; k < 3; k++) {
      const a = spin + (k * TAU) / 3;
      const [bx, by] = P(-29, Math.cos(a) * 6.4, 5 + Math.sin(a) * 6.4);
      ctx.lineCap = 'round';
      pole(ctx, [x, y], [bx, by], 2.8, '#7d5720');
      pole(ctx, [x, y], [bx, by], 1.6, '#e2b557');
      ctx.lineCap = 'butt';
    }
    ellipse(ctx, x, y, 1.8, 1.8, '#7d5720');
  };
  const nose = () => {
    // Long flat jaws with a row of teeth, and headlights for eyes.
    for (const d of [-1, 1]) {
      if (P.c * d < -0.2) continue;
      ctx.lineCap = 'round';
      pole(ctx, P(15, d * 4.6, 2.6), P(28, d * 1.6, 2.6), 1.5, '#4d3410');
      for (let l = 17; l <= 27; l += 2.6) {
        const [x, y] = P(l, d * (4.6 - (l - 15) * 0.23), 2.4);
        poly(ctx, [x - 1, y, x + 1, y, x, y + 2.4], '#fff3cf');
      }
      ctx.lineCap = 'butt';
      const [ex, ey] = P(16, d * 4.2, 7.4);
      ellipse(ctx, ex, ey, 3, 3, '#4d3410');
      ellipse(ctx, ex, ey, 2.1, 2.1, '#fff0a8');
      ellipse(ctx, ex + P.c * 0.7, ey, 0.9, 1.1, '#2a1f14');
    }
  };
  fin(-near);
  if (P.s >= 0) tail();
  else nose();
  trunk(ctx, P, -24, 28, PIKE, ['#6b4a18', '#c8963a', '#f3d587']);
  for (const l of [-14, -5, 5, 13]) hoop(ctx, P, l, PIKE, 'rgba(92,62,20,0.8)');
  for (const d of [-1, 1]) {
    if (P.c * d <= -0.12) continue;
    for (const l of [-9, 0, 9]) {
      const [r, h] = PIKE(l);
      const [x, y] = P(l, d * r * 0.9, h + 0.6);
      const w = Math.max(0.4, Math.abs(P.c));
      ellipse(ctx, x, y, 2.9 * w, 2.9, '#5b3f16');
      ellipse(ctx, x, y, 1.9 * w, 1.9, '#ffe9a0');
    }
  }
  // The hatch with its periscope, and a sail for a back fin.
  shape(ctx, [P(-3, 0, 11), P(-13, 0, 9), P(-16, 0, 18), P(-9, 0, 17)], tc.main, tc.dark);
  const [hx, hy] = P(4, 0, 12);
  rect(ctx, hx - 3.6, hy - 3.4, 7.2, 4.6, '#a87a2a');
  ellipse(ctx, hx, hy - 3.4, 3.6, 1.6, '#f3d587');
  ctx.lineCap = 'round';
  pole(ctx, [hx, hy - 3.6], [hx, hy - 12], 2, '#7d5720');
  pole(ctx, [hx, hy - 12], [hx + P.c * 3.4, hy - 12 + P.s * 1.6], 2.6, '#7d5720');
  ctx.lineCap = 'butt';
  ellipse(ctx, hx + P.c * 4.4, hy - 12 + P.s * 2, 1.2, 1.4, '#bff0ff');
  if (P.s >= 0) nose();
  else tail();
  fin(near);
  puff(ctx, u, P, 32);
}

/** A big ugly fish, with a saddle, and somebody in a barrel on it. */
function drawDeepAngler(ctx, u, tc, P, time) {
  const wag = Math.sin(time * (u.moving ? 8 : 2.4) + (u.id || 0)) * 5;
  const gape = 2 + attackCurve(u) * 6 + Math.sin(time * 1.4 + (u.id || 0)) * 0.6;
  const near = P.c >= 0 ? 1 : -1;
  const fin = (d) => {
    const row = Math.sin(time * 3 + (u.id || 0)) * 3;
    shape(ctx, [P(4, d * 9, 5), P(-3, d * 9, 4), P(-9, d * 18, 2 + row), P(-4, d * 17, 5 + row), P(-2, d * 19, 7 + row)], tc.main, tc.dark);
  };
  const tail = () => {
    shape(ctx, [P(-16, 0, 8), P(-29, wag, 17), P(-25, wag * 0.7, 9), P(-31, wag, 6), P(-25, wag * 0.7, 3), P(-28, wag, -4), P(-16, 0, 3)], tc.main, tc.dark);
  };
  const mouth = () => {
    // A jaw like a drawer full of nails.
    const lower = [P(8, -9, 3), P(20, -7, 1 - gape), P(25, 0, 1 - gape), P(20, 7, 1 - gape), P(8, 9, 3)];
    const upper = [P(9, -9, 6), P(20, -7, 6), P(24, 0, 6), P(20, 7, 6), P(9, 9, 6)];
    shape(ctx, [...upper, ...[...lower].reverse()], '#3a1216');
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#2c4f49';
    ctx.lineWidth = 4;
    ctx.beginPath();
    lower.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
    for (const [l, b] of [[17, -7.4], [21.5, -5], [24.5, 0], [21.5, 5], [17, 7.4]]) {
      if (P.s < -0.3 && P.depth(l, b) < -12) continue;
      const [x, y] = P(l, b, 1.6 - gape);
      poly(ctx, [x - 1.5, y, x + 1.5, y, x + 0.3, y - 5], IVORY);
      const [ux, uy] = P(l - 1, b, 6.6);
      poly(ctx, [ux - 1.3, uy, ux + 1.3, uy, ux, uy + 4], IVORY);
    }
    for (const d of [-1, 1]) {
      if (P.c * d < -0.35) continue;
      const [ex, ey] = P(15, d * 7, 12.5);
      ellipse(ctx, ex, ey, 3.2, 3.2, '#24403c');
      ellipse(ctx, ex, ey, 2.5, 2.5, '#ffe36a');
      ellipse(ctx, ex + P.c * 0.9, ey + P.s * 0.4, 1.1, 1.5, '#241a10');
    }
  };
  const lure = () => {
    const sway = Math.sin(time * 1.9 + (u.id || 0)) * 2;
    const [ax, ay] = P(10, 0, 16);
    const [bx, by] = P(19, sway * 0.5, 30);
    const [tx, ty] = P(29, sway, 21);
    ctx.strokeStyle = '#2c4f49';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(bx, by, tx, ty);
    ctx.stroke();
    ctx.lineWidth = 1;
    const f = 0.8 + 0.2 * Math.sin(time * 4 + (u.id || 0));
    ellipse(ctx, tx, ty, 7.5 * f, 7.5 * f, 'rgba(160,255,190,0.28)');
    ellipse(ctx, tx, ty, 3.2, 3.2, '#a8ffc4');
    ellipse(ctx, tx - 0.8, ty - 0.9, 1.2, 1.2, '#ffffff');
  };
  const rider = () => {
    const [x, y] = P(-3, 0, 15);
    // Saddle blanket, barrel, porthole and the face behind it.
    ellipse(ctx, x, y + 2.6, 8.4, 4.2, tc.dark);
    rect(ctx, x - 6, y - 12, 12, 14, '#8a6238');
    ellipse(ctx, x, y + 2, 6, 2.4, '#6b4623');
    ellipse(ctx, x, y - 12, 6, 2.4, '#b58a54');
    rect(ctx, x - 6, y - 10, 12, 1.6, '#43474e');
    rect(ctx, x - 6, y - 0.4, 12, 1.6, '#43474e');
    const lx = x + P.c * 3;
    ellipse(ctx, lx, y - 5, 4, 3.8, '#23262c');
    ellipse(ctx, lx, y - 5, 3, 2.9, '#a7dfe0');
    ellipse(ctx, lx, y - 4.2, 2.2, 2, ORC_SKIN);
    rect(ctx, lx - 1.4, y - 5.4, 1, 1, '#241a10');
    rect(ctx, lx + 0.5, y - 5.4, 1, 1, '#241a10');
    // Something to breathe through.
    pole(ctx, [x - P.c * 3, y - 13], [x - P.c * 3, y - 19], 1.8, '#43474e');
  };
  fin(-near);
  if (P.s >= 0) tail();
  else {
    lure();
    mouth();
  }
  trunk(ctx, P, -22, 18, ANGLER, ['#1c3532', '#3f7268', '#7fb3a0']);
  // Warts, and spines along the back.
  for (const [l, b, r] of [[-9, 5, 1.4], [1, 8, 1.8], [8, 7, 1.3], [-4, -7, 1.5], [6, -8, 1.6]]) {
    if (P.c * Math.sign(b) < -0.1) continue;
    const [x, y] = P(l, b, 9);
    ellipse(ctx, x, y, r, r, '#2c4f49');
  }
  for (let l = -16; l <= -8; l += 4) {
    const [x, y] = P(l, 0, 6 + ANGLER(l)[0]);
    poly(ctx, [x - 2, y + 1, x + 2, y + 1, x - P.c * 2, y - 6], tc.main, tc.dark);
  }
  if (P.s >= 0) {
    rider();
    mouth();
    lure();
  } else {
    tail();
    rider();
  }
  fin(near);
  puff(ctx, u, P, 28);
}

/** Water spat out along with a torpedo. */
export function puff(ctx, u, P, l) {
  if (!(u.attackAnim > 0)) return;
  const k = 1 - u.attackAnim / 0.3;
  for (let i = 0; i < 5; i++) {
    const [x, y] = P(l + k * 10 + i, (i - 2) * 2.4 * (1 + k), 3);
    ellipse(ctx, x, y, 2.6 + k * 2, 2 + k * 1.6, `rgba(236,248,252,${0.85 * (1 - k)})`);
  }
}

export const DIVERS = { human: drawBrassPike, orc: drawDeepAngler };

// How far down each boat is on this screen, 0 (up) to 1. The rules only know up
// and down; here they rise and sink.
const depths = new WeakMap();

export function depthOf(u, time) {
  const goal = u.surfaced > 0 ? 0 : 1;
  const d = depths.get(u) || { depth: goal, time };
  const step = Math.max(0, Math.min(0.1, time - d.time)) * 2.8;
  d.depth = goal > d.depth ? Math.min(goal, d.depth + step) : Math.max(goal, d.depth - step);
  d.time = time;
  depths.set(u, d);
  return d.depth;
}

let sheet = null;

/** Draws `paint` as it looks through `depth` (0 to 1) of water. The origin stays where it is. */
export function throughWater(ctx, depth, paint) {
  if (depth <= 0.02) return paint(ctx);
  const [W, H] = [112, 104];
  const scale = 2;
  if (!sheet) {
    sheet = document.createElement('canvas');
    sheet.width = W * scale;
    sheet.height = H * scale;
  }
  const s = sheet.getContext('2d');
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.globalCompositeOperation = 'source-over';
  s.clearRect(0, 0, sheet.width, sheet.height);
  s.setTransform(scale, 0, 0, scale, (W / 2) * scale, (H * 0.6) * scale);
  paint(s);
  s.setTransform(1, 0, 0, 1, 0, 0);
  s.globalCompositeOperation = 'source-atop';
  s.fillStyle = `rgba(28,92,132,${0.5 * depth})`;
  s.fillRect(0, 0, sheet.width, sheet.height);
  ctx.save();
  ctx.globalAlpha *= 1 - 0.26 * depth;
  ctx.drawImage(sheet, -W / 2, -H * 0.6 + 7 * depth, W, H);
  ctx.restore();
}

/** Rings on the surface over a boat that is down there: hardly anything. */
export function stirWater(ctx, u, x, y, len, time) {
  for (let i = 0; i < 2; i++) {
    const t = (time * 0.45 + i / 2 + (u.id || 0) * 0.37) % 1;
    ctx.strokeStyle = `rgba(222,240,246,${0.3 * (1 - t) * Math.min(1, t * 5)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, len * (0.2 + 0.4 * t), len * (0.2 + 0.4 * t) * TILT, 0, 0, TAU);
    ctx.stroke();
  }
  if (!u.moving) return;
  for (let i = 0; i < 3; i++) {
    const t = (time * 0.8 + i / 3) % 1;
    ellipse(ctx, x - (u.dirX || 0) * (len * 0.4 + t * 12) + Math.sin(i * 5 + time) * 2, y - (u.dirY || 0) * (len * 0.4 + t * 12), 1 + t * 1.4, 0.8 + t, `rgba(232,246,250,${0.45 * (1 - t)})`);
  }
}
