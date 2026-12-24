// Siege engines, flyers and heroes for the classic view.

import {
  hash, ellipse, poly, rect, legs, beastSkull, attackCurve, orcArm,
  SKIN, ORC_SKIN, ORC_SHADE, ORC_DARK, IVORY,
} from './sprite-kit.js';
import { TILT, view, shape, stack, pole, mix } from './sprites-sea.js';
import { drawBalloon, drawKite } from './sprites-scouts.js';
import { ELF_HEROES } from './sprites-elf.js';
import { ELF_TURNING } from './sprites-elf-air.js';

// ---------------------------------------------------------------------------
// Catapults

// A wheel standing along the keel line, seen at whatever angle the engine has.
function wheel(ctx, P, l, b, r, spin, spokes) {
  const ring = [];
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    ring.push(P(l + Math.cos(a) * r, b, r + Math.sin(a) * r));
  }
  shape(ctx, ring, spokes ? '#8a6540' : '#6b4a2a');
  ctx.lineWidth = 2;
  poly(ctx, ring.flat(), null, '#33210f');
  ctx.lineWidth = 1;
  for (let k = 0; k < spokes; k++) {
    const a = spin + (k / spokes) * Math.PI;
    pole(ctx, P(l - Math.cos(a) * r, b, r - Math.sin(a) * r), P(l + Math.cos(a) * r, b, r + Math.sin(a) * r), 1.2, '#4a3018');
  }
  const [x, y] = P(l, b, r);
  ellipse(ctx, x, y, 1.6, 1.6, '#2f3136');
}

// How far the throwing arm has swung: 0 cocked, 1 upright after a shot.
function armSwing(u) {
  if (u.attackAnim > 0) return Math.min(1, (1 - u.attackAnim / 0.3) * 2.5);
  const total = u.def?.cooldown || 0;
  if (!(u.cooldown > 0) || !total) return 0;
  const since = 1 - u.cooldown / total;
  return since < 0.35 ? 1 : Math.max(0, 1 - (since - 0.35) / 0.4);
}

function crewman(ctx, P, l, b, orc, tc, u) {
  const [x, y] = P(l, b, 0);
  ctx.save();
  ctx.translate(x, y - 7);
  ctx.scale((P.c >= 0 ? 1 : -1) * 0.72, 0.72);
  ellipse(ctx, 0, 11, 7, 2.6, 'rgba(0,0,0,0.25)');
  legs(ctx, u.walkAnim * 0.9, u.moving, '#4a3a2a');
  rect(ctx, -5.5, -6, 11, 12, orc ? ORC_SHADE : tc.main);
  if (orc) rect(ctx, -5.5, 1, 11, 3.5, tc.main);
  else rect(ctx, -5.5, 0, 11, 2, '#4a3018');
  ellipse(ctx, 0.5, -10, 4.8, 4.8, orc ? ORC_SKIN : SKIN);
  rect(ctx, 2, -11, 1.8, 1.8, '#2a1f14');
  if (orc) {
    poly(ctx, [2, -6, 3, -9, 4.2, -6], IVORY);
    poly(ctx, [-2, -12, -8, -14, -3, -8], ORC_SHADE);
  } else {
    ellipse(ctx, 0, -13.5, 5.4, 3, '#a4aab1');
    rect(ctx, -5.8, -13.2, 11.6, 1.8, '#7f858d');
  }
  ctx.restore();
}

function siegeEngine(ctx, u, tc, P, orc) {
  const wood = orc ? '#7d5a38' : '#9a6f42';
  const dark = orc ? '#4f3820' : '#6b4623';
  const swing = armSwing(u);
  const spin = u.moving ? u.walkAnim * 2.2 : 0;
  const parts = [];
  for (const d of [-1, 1]) {
    for (const l of [-10, 10]) parts.push([l, d * 9.5, () => wheel(ctx, P, l, d * 9.5, orc ? 5.6 : 5.2, spin, orc ? 2 : 4)]);
    parts.push([0, d * 7, () => {
      pole(ctx, P(-15, d * 7, 6), P(16, d * 7, 6), 4.4, dark);
      pole(ctx, P(-15, d * 7, 7), P(16, d * 7, 7), 2.6, wood);
      // Uprights and braces.
      pole(ctx, P(3, d * 7, 6), P(5, d * 7, 23), 3.6, dark);
      pole(ctx, P(3, d * 7, 6), P(5, d * 7, 23), 2, wood);
      pole(ctx, P(-9, d * 7, 7), P(3, d * 7, 19), 1.8, dark);
      if (orc) {
        const [x, y] = P(16, d * 7, 6);
        const [x1, y1] = P(24, d * 9, 11);
        poly(ctx, [x, y - 2, x1, y1, x, y + 2], IVORY, '#6d5530');
      }
    }]);
  }
  parts.push([14, 0, () => {
    // A painted screen at the front.
    const s = [P(15, -7, 7), P(15, 7, 7), P(14, 6, 17), P(14, -6, 17)];
    shape(ctx, s, orc ? '#a87a49' : '#d9c79a', '#3f2a16');
    shape(ctx, [mix(s[0], s[1], 0.3), mix(s[0], s[1], 0.7), mix(s[3], s[2], 0.7), mix(s[3], s[2], 0.3)], tc.main);
    if (orc && P.s > 0.3) {
      const [x, y] = P(15.5, 0, 13);
      beastSkull(ctx, x, y, 0.6);
    }
  }]);
  parts.push([-13, 0, () => pole(ctx, P(-13, -8, 7), P(-13, 8, 7), 3, wood)]);
  parts.push([-1, 0, () => {
    pole(ctx, P(-1, -8, 8), P(-1, 8, 8), 4, dark);
    ellipse(ctx, ...P(-1, 0, 8), 3.4, 3, '#d3bd8a');
    // The arm, thrown forward against the crossbar.
    const a = Math.PI - 0.32 - swing * 1.35;
    const tip = (r) => P(-1 + Math.cos(a) * r, 0, 8 + Math.sin(a) * r);
    const bar = () => {
      pole(ctx, P(5, -8, 23), P(5, 8, 23), 5, dark);
      pole(ctx, P(5, -4, 23.5), P(5, 4, 23.5), 5.4, tc.main);
    };
    if (P.s > 0) {
      pole(ctx, tip(0), tip(22), 4.2, dark);
      pole(ctx, tip(0), tip(22), 2.4, wood);
      bar();
    } else {
      bar();
      pole(ctx, tip(0), tip(22), 4.2, dark);
      pole(ctx, tip(0), tip(22), 2.4, wood);
    }
    const [x, y] = tip(23);
    ellipse(ctx, x, y, 5.4, 4.2, dark);
    ellipse(ctx, x, y - 0.8, 4.2, 2.8, '#2a1a10');
    if (swing < 0.25) boulder(ctx, x, y - 3, 4.6, 0);
  }]);
  stack(P, [...parts, [-24, 4, () => crewman(ctx, P, -24, 4, orc, tc, u)]]);
}

/** A rough rock of radius `r`, turned by `spin`. */
export function boulder(ctx, x, y, r, spin) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  const pts = [];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const d = r * (0.86 + 0.26 * hash(k * 7 + 3));
    pts.push([Math.cos(a) * d, Math.sin(a) * d]);
  }
  shape(ctx, pts, '#77736b', '#3d3a35');
  shape(ctx, [pts[4], pts[5], pts[6], pts[7], [r * 0.1, -r * 0.1]], '#a29d93');
  shape(ctx, [pts[1], pts[2], pts[3], [-r * 0.1, r * 0.2]], '#58544d');
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Flyers

/** How high flyers are drawn above the spot they are over. */
export const LIFT = 46;

function rider(ctx, P, l, h, u, tc) {
  const [x, y] = P(l, 0, h);
  ctx.save();
  ctx.translate(x, y - 5);
  ctx.scale(P.c >= -0.02 ? 0.8 : -0.8, 0.8);
  // Short cape blown back.
  poly(ctx, [-3, -6, 2, -6, -2, 5, -12, 4, -8, -1], tc.dark);
  rect(ctx, -2, 3, 5, 6, '#4a3a2a');
  ctx.fillStyle = tc.main;
  ctx.beginPath();
  ctx.roundRect(-5, -6, 10, 11, 3);
  ctx.fill();
  rect(ctx, -5, 1, 10, 2, '#e8c35a');
  ellipse(ctx, 0.5, -10, 4.8, 4.8, SKIN);
  rect(ctx, 2, -11, 1.8, 1.8, '#2a1f14');
  ctx.fillStyle = '#c9ced5';
  ctx.beginPath();
  ctx.arc(0, -11, 5.4, Math.PI, 0);
  ctx.fill();
  rect(ctx, -5.4, -11.4, 10.8, 1.8, '#9298a1');
  poly(ctx, [-1, -16, -10, -19, -4, -13], '#f4efe2');
  // The spear goes with the throw and the hand picks up the next.
  const t = u.attackAnim > 0 ? 1 - u.attackAnim / 0.3 : 1;
  ctx.translate(4 + (t < 0.4 ? t * 14 : 0), -5);
  ctx.rotate(t < 0.4 ? 0.1 : -0.42);
  if (t < 0.4 || t > 0.75) {
    rect(ctx, -13, -0.9, 28, 1.8, '#8a6a40');
    poly(ctx, [15, -2.6, 22, 0, 15, 2.6], '#eef1f4', '#7a818a');
  }
  ellipse(ctx, 0, 0, 2, 2, SKIN);
  ctx.restore();
}

function eagleWing(ctx, P, d, beat, late, tc) {
  const h1 = 4 + beat * 7;
  const h2 = 4 + beat * 8 + late * 7;
  const root = [[8, 3 * d, 5], [-8, 3 * d, 4]];
  const wrist = [11, 15 * d, h1];
  const at = (p) => P(...p);
  // Long feathers at the tip, then the row behind the arm.
  for (let k = 0; k < 6; k++) {
    const f = k / 5;
    const tip = [7 - f * 19, (31 - f * 9) * d, h2 - f * 2];
    const base = [9 - f * 11, (15 - f * 3) * d, h1];
    const [x0, y0] = at(base);
    const [x1, y1] = at(tip);
    ctx.lineCap = 'round';
    pole(ctx, [x0, y0], [x1, y1], 5.6, '#3d2915');
    pole(ctx, [x0, y0], mix([x0, y0], [x1, y1], 0.82), 4.4, '#6b4825');
  }
  for (let k = 0; k < 4; k++) {
    const f = k / 3;
    const b = (5 + f * 9) * d;
    pole(ctx, at([0, b, 4 + beat * 5 * f]), at([-13 + f * 2, b, 3 + beat * 6 * f]), 5.4, '#4a3219');
    pole(ctx, at([0, b, 4 + beat * 5 * f]), at([-10.5 + f * 2, b, 3 + beat * 6 * f]), 4.4, '#7b5632');
  }
  ctx.lineCap = 'butt';
  shape(ctx, [at(root[0]), at(wrist), at([1, 17 * d, h1]), at([-4, 8 * d, 4 + beat * 3]), at(root[1])], '#8f673c');
  // Painted band on the shoulder.
  shape(ctx, [at([8.6, 5 * d, 5 + beat]), at([9.8, 11 * d, 4 + beat * 5]), at([1, 11 * d, 4 + beat * 5]), at([-1, 5 * d, 5 + beat])], tc.main);
  shape(ctx, [at([8.6, 5 * d, 5 + beat]), at([9.8, 11 * d, 4 + beat * 5]), at([7.4, 11 * d, 4 + beat * 5]), at([6.4, 5 * d, 5 + beat])], tc.light);
}

function drawEagle(ctx, u, tc, P, time) {
  const phase = time * 7.5 + (u.id || 0) * 1.7;
  const beat = Math.sin(phase);
  const late = Math.sin(phase - 0.8);
  const far = P.c >= 0 ? -1 : 1;
  const fan = () => {
    for (const b of [-5, 5, -2.5, 2.5, 0]) {
      ctx.lineCap = 'round';
      pole(ctx, P(-8, b * 0.4, 4), P(-21, b, 3), 4.6, '#b9ad94');
      pole(ctx, P(-8, b * 0.4, 4), P(-20, b, 3), 3.4, '#f4efe2');
      ctx.lineCap = 'butt';
    }
  };
  const torso = () => {
    ctx.lineCap = 'round';
    pole(ctx, P(-8, 0, 4), P(8, 0, 5), 11, '#4a3219');
    pole(ctx, P(-8, 0, 5), P(8, 0, 6), 8.5, '#80592f');
    // Saddle cloth.
    pole(ctx, P(-3, 0, 6), P(2.5, 0, 6), 10.5, tc.dark);
    pole(ctx, P(-2.5, 0, 6.6), P(2, 0, 6.6), 8.5, tc.main);
    ctx.lineCap = 'butt';
  };
  const neck = () => {
    ctx.lineCap = 'round';
    pole(ctx, P(8, 0, 5), P(14, 0, 8), 7, '#e4dcc8');
    ctx.lineCap = 'butt';
    const [x, y] = P(15, 0, 9);
    const [bx, by] = P(22.5, 0, 6);
    const [mx, my] = P(17, 0, 8.4);
    const nx = -(by - my) * 0.42;
    const ny = (bx - mx) * 0.42;
    if (P.s < 0) poly(ctx, [mx + nx, my + ny, bx, by, mx - nx, my - ny], '#f0b429');
    ellipse(ctx, x, y, 4.9, 4.5, '#fbf7ec');
    if (P.s >= 0) {
      poly(ctx, [mx + nx, my + ny - 1, bx, by, mx - nx, my - ny - 1], '#f0b429', '#9a6a10');
    }
    for (const b of [-2.4, 2.4]) {
      if (P.depth(3, b) < -1.2) continue;
      const [ex, ey] = P(17, b, 10);
      ellipse(ctx, ex, ey, 1.1, 1.1, '#241a10');
    }
  };
  eagleWing(ctx, P, far, beat, late, tc);
  if (P.s >= 0) {
    fan();
    torso();
    rider(ctx, P, -1, 9, u, tc);
    neck();
  } else {
    neck();
    torso();
    rider(ctx, P, -1, 9, u, tc);
    fan();
  }
  eagleWing(ctx, P, -far, beat, late, tc);
}

const DRAKE = '#4a7a5e';
const DRAKE_DARK = '#2b4a3a';
const DRAKE_LIGHT = '#8fb87a';

function batWing(ctx, P, d, beat, late, tc) {
  const at = (l, b, h) => P(l, b * d, h);
  const h1 = 6 + beat * 9;
  const h2 = 4 + beat * 8 + late * 8;
  const shoulder = at(6, 3, 6);
  const elbow = at(12, 13, h1);
  const tips = [at(10, 32, h2), at(-3, 30, h2 - 2), at(-13, 21, h2 * 0.7), at(-12, 9, 3 + beat * 2)];
  const back = at(-7, 3, 5);
  // Skin stretched between the fingers, with hollow edges.
  const skin = (fill) => {
    ctx.beginPath();
    ctx.moveTo(...shoulder);
    ctx.lineTo(...elbow);
    ctx.lineTo(...tips[0]);
    for (let k = 1; k <= tips.length; k++) {
      const to = tips[k] || back;
      const from = tips[k - 1];
      const m = mix(mix(from, to, 0.5), elbow, 0.26);
      ctx.quadraticCurveTo(m[0], m[1], to[0], to[1]);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  skin(tc.main);
  ctx.strokeStyle = tc.dark;
  ctx.stroke();
  shape(ctx, [shoulder, elbow, mix(tips[1], elbow, 0.3), mix(tips[2], elbow, 0.3), back], tc.dark);
  ctx.lineCap = 'round';
  for (const t of tips) pole(ctx, elbow, t, 1.7, DRAKE_DARK);
  pole(ctx, shoulder, elbow, 4.4, DRAKE_DARK);
  pole(ctx, shoulder, elbow, 2.8, DRAKE);
  pole(ctx, elbow, tips[0], 2.6, DRAKE);
  ctx.lineCap = 'butt';
  poly(ctx, [elbow[0] - 1.4, elbow[1], elbow[0] + 1.4, elbow[1], elbow[0] + P.c * 3, elbow[1] - 4], IVORY);
}

function drawDrake(ctx, u, tc, P, time) {
  const phase = time * 6 + (u.id || 0) * 1.7;
  const beat = Math.sin(phase);
  const late = Math.sin(phase - 0.9);
  const far = P.c >= 0 ? -1 : 1;
  const lunge = attackCurve(u);
  const chain = (pts) => {
    ctx.lineCap = 'round';
    for (const [w, color, up] of [[2.4, DRAKE_DARK, 0], [0, DRAKE, 0.4], [-0.62, DRAKE_LIGHT, null]]) {
      if (up === null) continue;
      for (let k = 0; k < pts.length - 1; k++) {
        const [l0, b0, h0, w0] = pts[k];
        const [l1, b1, h1, w1] = pts[k + 1];
        pole(ctx, P(l0, b0, h0 + up), P(l1, b1, h1 + up), (w0 + w1) / 2 + w, color);
      }
    }
    ctx.lineCap = 'butt';
  };
  const tail = () => {
    const pts = [];
    for (let k = 0; k <= 7; k++) {
      const f = k / 7;
      pts.push([-7 - f * 24, Math.sin(time * 3 - f * 3.4) * 5 * f, 5 - Math.sin(f * 3) * 2.5, 7 * (1 - f) + 1.6]);
    }
    const end = pts[7];
    const [x, y] = P(end[0], end[1], end[2]);
    const [x0, y0] = P(end[0] - 8, end[1] * 1.15, end[2]);
    const nx = -(y0 - y) * 0.55;
    const ny = (x0 - x) * 0.55;
    poly(ctx, [x + nx, y + ny, x0, y0, x - nx, y - ny], tc.main, DRAKE_DARK);
    chain(pts);
  };
  const torso = () => {
    chain([[-9, 0, 5, 8], [-1, 0, 5.5, 11], [8, 0, 6, 9.5]]);
    ctx.lineCap = 'round';
    pole(ctx, P(-6, 0, 2.6), P(7, 0, 3), 5, DRAKE_LIGHT);
    ctx.lineCap = 'butt';
    // Spines down the back.
    for (let l = -9; l <= 9; l += 4.5) {
      const [x, y] = P(l, 0, 10.4);
      poly(ctx, [x - 2, y + 1, x + 2, y + 1, x - P.c * 1.6, y - 4.2], IVORY);
    }
  };
  const neck = () => {
    const l = 21 + lunge * 5;
    const sway = Math.sin(time * 2.2 + (u.id || 0)) * 1.6;
    chain([[8, 0, 6, 8], [13, sway * 0.5, 9, 6.4], [18 + lunge * 3, sway, 12, 5.6]]);
    const [x, y] = P(l, sway, 12.5);
    const [mx, my] = P(l + 9, sway, 10.5);
    const [jx, jy] = P(l + 8, sway, 7 - lunge * 3);
    // Horns swept back, jaws forward.
    for (const b of [-3, 3]) {
      const [hx, hy] = P(l - 8, sway + b * 2, 17);
      const [ox, oy] = P(l - 1, sway + b * 0.7, 14.5);
      poly(ctx, [ox - 1.6, oy, hx, hy, ox + 1.6, oy + 1.4], IVORY, '#8a7a50');
    }
    ctx.lineCap = 'round';
    pole(ctx, [x, y + 2], [jx, jy], 4.4, DRAKE_DARK);
    if (lunge > 0.05) pole(ctx, [x, y + 1], [(mx + jx) / 2, (my + jy) / 2], 3, '#ff8a2a');
    pole(ctx, [x, y], [mx, my], 6.6, DRAKE_DARK);
    ellipse(ctx, x, y - 0.4, 5, 4.4, DRAKE_DARK);
    pole(ctx, [x, y - 0.6], [mx, my - 0.6], 4.6, DRAKE);
    ellipse(ctx, x, y - 0.8, 4, 3.4, DRAKE);
    ctx.lineCap = 'butt';
    for (const b of [-2.6, 2.6]) {
      if (P.depth(2, b) < -1.2) continue;
      const [ex, ey] = P(l + 1.5, sway + b, 14);
      ellipse(ctx, ex, ey, 1.4, 1.3, '#ffd23a');
      rect(ctx, ex - 0.4, ey - 1.1, 0.9, 2.2, '#241a10');
    }
    if (lunge > 0.05) {
      const [fx, fy] = P(l + 13, sway, 9);
      ellipse(ctx, fx, fy, 5 * lunge, 4.4 * lunge, 'rgba(255,140,40,0.9)');
      ellipse(ctx, fx, fy, 3 * lunge, 2.6 * lunge, '#fff0b0');
    }
  };
  const claws = () => {
    for (const b of [-4, 4]) {
      const [x, y] = P(-4, b, 0);
      ellipse(ctx, x, y, 2.2, 2.6, DRAKE_DARK);
      rect(ctx, x - 1.6, y + 1.6, 1, 1.8, IVORY);
      rect(ctx, x + 0.6, y + 1.6, 1, 1.8, IVORY);
    }
  };
  batWing(ctx, P, far, beat, late, tc);
  claws();
  if (P.s >= 0) {
    tail();
    torso();
    neck();
  } else {
    neck();
    torso();
    tail();
  }
  batWing(ctx, P, -far, beat, late, tc);
}

// A kite has corners; everything else that carries a scout is round from above.
const KITE = [[16, 0], [-9, 25], [-5, 12], [-11, 0], [-5, -12], [-9, -25]];

/** The shadow of a flyer on the ground below it. */
export function drawFlyerShadow(ctx, u, x, y, angle, time) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const moth = u.faction === 'elf';
  const span = (moth ? 30 : 24) + 3 * Math.cos(time * (moth ? 3.6 : 7) + (u.id || 0) * 1.7);
  ctx.save();
  ctx.translate(x + 5, y + 7);
  ctx.transform(c, s * TILT, -s, c * TILT, 0, 0);
  ctx.fillStyle = 'rgba(0,0,0,0.26)';
  ctx.beginPath();
  if (u.type === 'scout') {
    if (u.faction === 'orc') KITE.forEach((p) => ctx.lineTo(...p));
    else ctx.arc(0, 0, 15, 0, Math.PI * 2);
  } else if (moth) {
    // Four round wings.
    for (const d of [-1, 1]) {
      ctx.moveTo(19, span * 0.5 * d);
      ctx.ellipse(8, span * 0.5 * d, 11, span * 0.5, 0, 0, Math.PI * 2);
      ctx.moveTo(0, span * 0.4 * d);
      ctx.ellipse(-9, span * 0.4 * d, 9, span * 0.42, 0, 0, Math.PI * 2);
    }
  } else {
    ctx.ellipse(0, 0, 18, 5, 0, 0, Math.PI * 2, true);
    ctx.moveTo(10, 0);
    ctx.quadraticCurveTo(8, -span * 0.7, -4, -span);
    ctx.quadraticCurveTo(-4, -span * 0.4, -7, 0);
    ctx.quadraticCurveTo(-4, span * 0.4, -4, span);
    ctx.quadraticCurveTo(8, span * 0.7, 10, 0);
  }
  ctx.fill();
  ctx.restore();
}

const TURNING = {
  human: { catapult: (ctx, u, tc, P) => siegeEngine(ctx, u, tc, P, false), scout: drawBalloon, flyer: drawEagle },
  orc: { catapult: (ctx, u, tc, P) => siegeEngine(ctx, u, tc, P, true), scout: drawKite, flyer: drawDrake },
  elf: ELF_TURNING,
};

/** Catapults and flyers can face any way; `angle` is their heading. */
export function drawTurning(ctx, u, tc, angle, time) {
  (TURNING[u.faction] || TURNING.human)[u.type](ctx, u, tc, view(angle), time);
}

// ---------------------------------------------------------------------------
// Heroes, in the same frame as the other people on foot: they face right, with
// the feet at y = 12.

function wind(time, id, k = 0) {
  return Math.sin(time * 3.2 + (id || 0) + k);
}

function longLegs(ctx, u, cloth, boots) {
  const s = u.moving ? Math.sin(u.walkAnim * 0.9 * Math.PI * 2) * 3.4 : 0;
  for (const [x, d] of [[-4.6, 1], [1, -1]]) {
    rect(ctx, x, 3, 3.8, 8 + s * 0.3 * d, cloth);
    rect(ctx, x + s * 0.5 * d, 7.5 + s * 0.3 * d, 4.4, 4.5, boots);
  }
}

function drawThorne(ctx, u, tc, time) {
  const w = wind(time, u.id) * (u.moving ? 1.6 : 0.8);
  const blow = u.moving ? 4 : 0;
  // Long cape.
  poly(ctx, [-6, -7, 3, -7, 4, 8, 1, 12 + w * 0.4, -5 - blow * 0.6, 11.5 - w * 0.5, -12 - blow - w, 12, -10 - blow * 0.6, 2], tc.main);
  poly(ctx, [-6, -7, -2, -7, -4, 11.5 - w * 0.5, -8 - blow - w * 0.5, 11.8, -7 - blow * 0.4, 0], tc.dark);
  poly(ctx, [-9.4 - blow * 0.6, 1, -8.2 - blow * 0.5, 1, -10 - blow - w, 11.8, -12 - blow - w, 12], tc.light);
  longLegs(ctx, u, '#8b929c', '#5b616b');
  rect(ctx, -3.8, 6.6, 2.6, 1.3, '#cdd3da');
  rect(ctx, 1.8, 6.6, 2.6, 1.3, '#cdd3da');
  // Plate skirt, breastplate and tabard.
  poly(ctx, [-6.5, 2, 6.5, 2, 7.5, 6.5, -7.5, 6.5], '#7f8690');
  ctx.fillStyle = '#b3bac4';
  ctx.beginPath();
  ctx.roundRect(-7, -7, 14, 11, 4);
  ctx.fill();
  poly(ctx, [1, -7, 7, -5, 7, 3, 3, 4], '#8f96a1');
  poly(ctx, [-3.4, -6.6, 3.4, -6.6, 3, 7.5, 0, 9.5, -3, 7.5], tc.main);
  poly(ctx, [0, -6.6, 3.4, -6.6, 3, 7.5, 0, 9.5], tc.dark);
  rect(ctx, -7, 1.4, 14, 2, '#7a5a24');
  rect(ctx, -1.6, 1, 3.2, 2.8, '#f0c84a');
  // Far pauldron, gorget, head.
  ellipse(ctx, 7, -5, 4, 3.4, '#9aa1ac');
  ellipse(ctx, 6.6, -5.8, 2.8, 1.8, '#d6dbe2');
  rect(ctx, -3.4, -8.6, 7, 3, '#8f96a1');
  ellipse(ctx, 0.6, -11.6, 5, 5.2, SKIN);
  poly(ctx, [-3, -10, 1, -7, 5, -8.4, 4, -6.8, 0, -6.2, -3, -8], '#cf9c74');
  rect(ctx, 2.4, -12.6, 1.8, 1.8, '#2a1f14');
  rect(ctx, 1.4, -14.1, 3.6, 1.4, '#3b2e26');
  // A short beard, grey at the chin, and a mustache.
  poly(ctx, [-3.2, -12, -1.6, -10, 1.6, -9.8, 2.6, -10.8, 5.6, -10.6, 5.8, -8, 4.4, -5.6, 1, -5.4, -2.2, -7.4], '#59473a');
  poly(ctx, [2.6, -8.4, 5.7, -8.6, 4.4, -5.6, 2, -5.5], '#a79d92');
  rect(ctx, 3.2, -9.3, 2.4, 0.9, '#b9705a');
  // Cropped brown hair, white at the temple.
  ctx.fillStyle = '#5a493d';
  ctx.beginPath();
  ctx.moveTo(4.9, -14.4);
  ctx.quadraticCurveTo(3.8, -17.9, -0.6, -17.5);
  ctx.quadraticCurveTo(-5.8, -16.8, -4.9, -10.6);
  ctx.lineTo(-3, -11);
  ctx.lineTo(-1.8, -13.6);
  ctx.lineTo(0.4, -14.8);
  ctx.closePath();
  ctx.fill();
  poly(ctx, [-4.7, -13.4, -2.4, -13.2, -3, -11, -4.9, -10.6], '#c4bdb4');
  poly(ctx, [-1, -17, 3.2, -16.2, 0, -16, -3.4, -14.8, -3.6, -15.6], '#8a7563');
  // Sword arm.
  const swing = attackCurve(u);
  ctx.save();
  ctx.translate(7.4, -2.5);
  ctx.rotate(-0.12 + swing * 1.9);
  poly(ctx, [-1.6, -4, -1.6, -23, 0, -26, 1.6, -23, 1.6, -4], '#eef1f4', '#7a818a');
  rect(ctx, -0.4, -22, 0.9, 17, '#a9b0ba');
  rect(ctx, -4.6, -4.4, 9.2, 2.2, '#f0c84a');
  rect(ctx, -0.9, -2.4, 1.8, 5, '#5a3d22');
  ellipse(ctx, 0, 3, 1.4, 1.4, '#f0c84a');
  ellipse(ctx, 0, 0, 2.4, 2.4, '#8f96a1');
  ctx.restore();
  // Round shield with a wave on it.
  ellipse(ctx, -6.5, 0.5, 7.4, 7.6, '#5b616b');
  ellipse(ctx, -6.5, 0.2, 6.9, 7, '#dfe4ea');
  ellipse(ctx, -6.5, 0.4, 5.6, 5.7, tc.main);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-11.4, 2);
  ctx.quadraticCurveTo(-9.6, -3.2, -6.6, -2.2);
  ctx.quadraticCurveTo(-4, -1, -6.4, 0.6);
  ctx.moveTo(-11, 3.4);
  ctx.quadraticCurveTo(-8.4, 0.8, -6, 2.6);
  ctx.quadraticCurveTo(-4, 4, -1.8, 2.2);
  ctx.stroke();
  ctx.lineWidth = 1;
}

function drawWren(ctx, u, tc, time) {
  const w = wind(time, u.id) * (u.moving ? 1.6 : 0.7);
  const blow = u.moving ? 3.5 : 0;
  const coat = '#2f3a4c';
  const coatDark = '#1f2734';
  // Coat tails, open at the front to show the lining.
  poly(ctx, [-5, 0, 5, 0, 7.5 - blow * 0.4, 10.5 + w * 0.3, 3, 11, -9 - blow - w, 11.4, -7, 3], tc.main);
  longLegs(ctx, u, '#cdbb98', '#3a2616');
  poly(ctx, [-6, 0, 0.5, 0, -0.5, 4, -4.5 - blow * 0.5, 11.6 - w * 0.3, -10.5 - blow - w, 11.6, -7.6, 3], coat);
  poly(ctx, [4, 0, 6.4, 0, 9, 10.6 + w * 0.3, 5.6, 11.2], coatDark);
  poly(ctx, [-4.5 - blow * 0.5, 11.6 - w * 0.3, -3.3 - blow * 0.4, 11.4, 0.5, 4, -0.5, 4], tc.light);
  // Brown hair tied back.
  ctx.save();
  ctx.translate(-4, -11);
  ctx.rotate(0.35 + w * 0.12 + blow * 0.12);
  poly(ctx, [-1.6, 0, 1.8, 0, 1.4, 7, -0.4, 11, -2.2, 7], '#7a4526');
  rect(ctx, -1.8, 1.2, 3.6, 1.8, tc.main);
  ctx.restore();
  // Coat, shirt, brace of pistols.
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.roundRect(-6, -7, 12, 11, 3);
  ctx.fill();
  poly(ctx, [0, -7, 4, -7, 5, 3, 1.5, 3], '#efe6d2');
  poly(ctx, [-1.5, -7, 1.4, -7, 2.6, 3, 1, 3], tc.main);
  poly(ctx, [4, -7, 6, -6, 6, 3, 4.6, 3], coatDark);
  poly(ctx, [-6, -5, -4, -6.5, 5.6, 2, 4, 3.4], '#8a5a2c');
  for (const [x, y] of [[-2.6, -3], [1.2, 0.2]]) {
    poly(ctx, [x - 2, y - 2.6, x - 0.4, y - 3.4, x + 1.6, y + 1.4, x + 0.2, y + 2], '#3a2616');
    rect(ctx, x - 2.4, y - 3.4, 2, 1.6, '#e0b04a');
  }
  rect(ctx, -6, 2.6, 12, 2, '#4a2e18');
  rect(ctx, -0.8, 2.3, 2.6, 2.6, '#f0c84a');
  // Spyglass on the belt.
  ctx.save();
  ctx.translate(-5, 4.6);
  ctx.rotate(0.25);
  rect(ctx, -1.4, 0, 2.8, 4.4, '#c8922e');
  rect(ctx, -1, 4.4, 2, 2.4, '#f0c84a');
  ctx.restore();
  // Head and tricorn.
  poly(ctx, [-4.6, -13, -5.4, -7, -1.4, -6.4, 0, -12], '#7a4526');
  ellipse(ctx, 0.8, -11, 4.6, 4.9, '#e3ab7f');
  rect(ctx, 2.6, -11.8, 1.8, 1.9, '#2a1f14');
  rect(ctx, 2, -13, 2.8, 0.8, '#5d3219');
  rect(ctx, 3.2, -8.6, 2, 0.9, '#a8463a');
  poly(ctx, [-3.8, -13.2, -1, -13, -2, -9.6, -3.8, -8], '#7a4526');
  poly(ctx, [-9.6, -14.4, -3, -19.4, 2.4, -19.6, 9.4, -14.8, 4.6, -12.9, -2.6, -12.7], '#20242e');
  poly(ctx, [-9.6, -14.4, -4, -16.4, 3, -16.4, 9.4, -14.8, 4.6, -12.9, -2.6, -12.7], '#363d4c');
  ctx.strokeStyle = '#f0c84a';
  ctx.beginPath();
  ctx.moveTo(-9.6, -14.4);
  ctx.lineTo(-2.6, -12.7);
  ctx.lineTo(4.6, -12.9);
  ctx.lineTo(9.4, -14.8);
  ctx.stroke();
  poly(ctx, [-6, -16, -11, -23 + w, -7, -23.4 + w, -2.6, -17.6], tc.main);
  ellipse(ctx, -4, -16, 1.6, 1.6, '#f0c84a');
  // Long musket.
  const kick = attackCurve(u);
  ctx.save();
  ctx.translate(4 - kick * 2.4, -1.4);
  ctx.rotate(u.attackAnim > 0 ? -0.06 - kick * 0.1 : -0.5);
  poly(ctx, [-9, 1, -2, -1.2, 3, -1.2, 3, 1.2, -3, 2, -8.4, 5], '#7a4a22');
  rect(ctx, -2, -1.6, 24, 2.2, '#4a4f59');
  rect(ctx, -2, -1.6, 24, 0.8, '#a3abb7');
  rect(ctx, 2, 0.6, 14, 1.4, '#7a4a22');
  rect(ctx, 6, -2, 1.6, 4, '#e0b04a');
  rect(ctx, 14, -2, 1.6, 4, '#e0b04a');
  ellipse(ctx, -0.4, 0.8, 2.2, 2.2, '#e3ab7f');
  ellipse(ctx, 9, 1.4, 2.2, 2, '#e3ab7f');
  if (u.attackAnim > 0.12) {
    poly(ctx, [22, -2, 30, -5, 27, -1, 34, -0.5, 27, 0.8, 30, 4, 22, 1.4], '#ffb52e');
    ellipse(ctx, 24, -0.4, 3, 2.2, '#fff4c4');
  } else if (u.attackAnim > 0) ellipse(ctx, 27, -3, 5, 4, 'rgba(225,222,214,0.6)');
  ctx.restore();
}

function drawGorra(ctx, u, tc, time) {
  const w = wind(time, u.id) * (u.moving ? 1.5 : 0.7);
  // Long red-brown braid down her back.
  ctx.lineCap = 'round';
  for (let k = 0; k < 6; k++) {
    const x = -5 - k * 0.9 - (u.moving ? k * 0.8 : 0) + w * k * 0.12;
    ellipse(ctx, x, -11 + k * 3.1, 2.6 - k * 0.18, 2.2, k % 2 ? '#8a3d1e' : '#a54e28');
  }
  ctx.lineCap = 'butt';
  rect(ctx, -11 - (u.moving ? 4 : 0) + w * 0.6, 5.6, 3, 2.2, '#e0b04a');
  longLegs(ctx, u, '#5a4028', '#3a2818');
  rect(ctx, -5, 6.6, 4.6, 1.6, IVORY);
  rect(ctx, 0.6, 6.6, 4.6, 1.6, IVORY);
  orcArm(ctx, -6.6, -4, 8);
  // Strong bare shoulders over a hide jerkin.
  ellipse(ctx, 0, -5, 7.6, 3.6, ORC_SHADE);
  ctx.fillStyle = '#6b4a2c';
  ctx.beginPath();
  ctx.roundRect(-6, -5.6, 12, 10.6, 3);
  ctx.fill();
  poly(ctx, [-3, -6, 4, -6, 1.6, -2.4], ORC_SHADE);
  ctx.strokeStyle = '#3d2816';
  ctx.beginPath();
  for (let k = 0; k < 3; k++) {
    ctx.moveTo(-1.4, -1.6 + k * 2);
    ctx.lineTo(2.6, -0.6 + k * 2);
  }
  ctx.stroke();
  // Sash from shoulder to hip, with a tail that flies.
  poly(ctx, [2.6, -6.4, 6, -5.4, -3.6, 5, -6.6, 3.4], tc.main);
  poly(ctx, [4.6, -6, 6, -5.4, -3.6, 5, -5, 4.2], tc.dark);
  rect(ctx, -6.4, 2.6, 12.8, 2.8, tc.main);
  poly(ctx, [-6, 4, -2.4, 5, -5 - w, 12, -9 - w, 10.6], tc.main);
  poly(ctx, [-3, 5, 4.4, 5, 3.4, 9.6, -2, 9.6], '#5a4028');
  // Head: braided crown, small tusks, war paint.
  poly(ctx, [-2.6, -13, -10, -15.6, -3.4, -9], ORC_SHADE);
  ellipse(ctx, 0.8, -11.6, 5, 5, ORC_SKIN);
  ellipse(ctx, 2.6, -8.8, 3.6, 2.6, ORC_SKIN);
  rect(ctx, 1, -13.4, 4.8, 1.3, ORC_DARK);
  rect(ctx, 3, -12, 1.9, 1.9, '#2a1f14');
  rect(ctx, 0.6, -10.2, 4.6, 1.2, tc.main);
  poly(ctx, [1.4, -7, 2.2, -10, 3.2, -7], IVORY);
  poly(ctx, [4.6, -7, 5.6, -10, 6.2, -7], IVORY);
  ctx.fillStyle = '#a54e28';
  ctx.beginPath();
  ctx.moveTo(5.8, -14);
  ctx.quadraticCurveTo(4.4, -18.6, -0.6, -18);
  ctx.quadraticCurveTo(-6.8, -17.2, -6.2, -10);
  ctx.lineTo(-3.6, -11.6);
  ctx.lineTo(-1.4, -14.4);
  ctx.closePath();
  ctx.fill();
  poly(ctx, [5.8, -14, 3, -15.6, -1.4, -14.4, -3.6, -11.6, -2.6, -14.6, 1, -16.6], '#7d3719');
  rect(ctx, -5.2, -13.6, 2, 3.2, '#e0b04a');
  // Two-handed axe.
  const swing = attackCurve(u);
  ctx.save();
  ctx.translate(6.6, -0.6);
  ctx.rotate(0.12 + swing * 1.8);
  rect(ctx, -1.2, -22, 2.6, 31, '#6b4a2a');
  rect(ctx, -1.2, -22, 1, 31, '#98693e');
  for (const y of [-1, 4]) rect(ctx, -1.6, y, 3.4, 2, '#3d2816');
  for (const d of [1, -1]) {
    ctx.fillStyle = d > 0 ? '#c9d0d8' : '#9aa2ad';
    ctx.beginPath();
    ctx.moveTo(d * 1, -20);
    ctx.lineTo(d * 7, -24.5);
    ctx.quadraticCurveTo(d * 13, -17, d * 7, -9.5);
    ctx.lineTo(d * 1, -14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f7f9fa';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(d * 7, -24.5);
    ctx.quadraticCurveTo(d * 13, -17, d * 7, -9.5);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
  rect(ctx, -2.2, -20, 4.6, 6, '#4a4f59');
  poly(ctx, [-1.6, -22, 0.2, -27, 2, -22], '#c9d0d8');
  ellipse(ctx, 0, 0, 2.8, 2.6, ORC_SKIN);
  ctx.restore();
  // Split oak pauldron bound with iron.
  poly(ctx, [-13, -3, -12, -9.6, -7, -12, -3.4, -9.4, -3, -3.6, -7, -1], '#7a5230', '#3a2412');
  poly(ctx, [-12, -9.6, -7, -12, -3.4, -9.4, -7.6, -8], '#ab7c4a');
  ctx.strokeStyle = '#2a1a0c';
  ctx.beginPath();
  ctx.moveTo(-8, -12);
  ctx.lineTo(-7, -8);
  ctx.lineTo(-8.8, -5);
  ctx.lineTo(-7.4, -1);
  ctx.stroke();
  ctx.strokeStyle = '#a7aeb8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-12.6, -6.6);
  ctx.quadraticCurveTo(-8, -4.4, -3.2, -6.6);
  ctx.stroke();
  ctx.lineWidth = 1;
}

function drawMog(ctx, u, tc, time) {
  const w = wind(time, u.id) * 0.8;
  const cast = attackCurve(u);
  legs(ctx, u.walkAnim * 0.7, u.moving, '#4a3a2a');
  // Feathered cloak over a bent back.
  ctx.fillStyle = '#4a4238';
  ctx.beginPath();
  ctx.moveTo(4, -8);
  ctx.quadraticCurveTo(-9, -12, -11, -2);
  ctx.lineTo(-11 - w, 9);
  ctx.lineTo(6, 9.6);
  ctx.closePath();
  ctx.fill();
  for (let r = 0; r < 4; r++) {
    for (let k = 0; k < 5 - (r === 0 ? 2 : 0); k++) {
      const x = -10.5 + k * 3.5 + (r % 2) * 1.6 + (r === 0 ? 2.5 : 0);
      const y = -5 + r * 4;
      const c = ['#6d6456', '#38424c', '#8a7f6c'][(r + k) % 3];
      poly(ctx, [x - 1.8, y, x + 1.8, y, x + 1.2 - w * 0.4, y + 4.4, x - w * 0.6, y + 6.4, x - 1.4 - w * 0.4, y + 4.4], c);
    }
  }
  // Shawl.
  ctx.fillStyle = tc.main;
  ctx.beginPath();
  ctx.moveTo(6.6, -6);
  ctx.quadraticCurveTo(0, -11.6, -9, -7);
  ctx.quadraticCurveTo(-12, -4, -10.4, -1.6);
  ctx.quadraticCurveTo(-2, -5, 6, 0);
  ctx.closePath();
  ctx.fill();
  for (let k = 0; k < 5; k++) rect(ctx, -10 + k * 3.4, -2.4 + Math.abs(k - 2) * 0.3, 1.2, 2.6, tc.light);
  rect(ctx, -9, -6.4, 14, 1.2, tc.dark);
  // Head carried low and forward, under a hood.
  ellipse(ctx, 5.4, -8.6, 4.8, 4.6, ORC_SKIN);
  poly(ctx, [8.6, -9.4, 12.6, -7.4, 8.8, -6.4], ORC_SHADE);
  rect(ctx, 6.4, -10.6, 2, 1.8, '#bfe8ff');
  rect(ctx, 7.2, -10.4, 1, 1.4, '#1d2a3a');
  poly(ctx, [5, -11.8, 9.4, -11.2, 9.2, -10.2, 5, -10.6], '#e9e6dc');
  ctx.fillStyle = '#3c352c';
  ctx.beginPath();
  ctx.moveTo(9, -12.2);
  ctx.quadraticCurveTo(5, -18, -2, -15.6);
  ctx.quadraticCurveTo(-5, -12, -3.4, -6);
  ctx.lineTo(3, -5.4);
  ctx.quadraticCurveTo(1.6, -10.6, 5, -12);
  ctx.closePath();
  ctx.fill();
  poly(ctx, [8, -13.2, 3, -16, -2, -15.2, 3, -13.8], '#5c5244');
  poly(ctx, [-1, -15, -5, -21, 1, -15.8], '#8fb7c9');
  poly(ctx, [-2, -14, -8, -18, -1, -13], '#e9e6dc');
  // An enormous beard.
  poly(ctx, [2.6, -7, 9.6, -6.6, 10, -2, 8.4 + w * 0.6, 3, 7 + w, 8.6, 4.4 + w * 0.6, 4.6, 2, 0], '#d9d6cc');
  poly(ctx, [4, -6, 7, -5.6, 7.4 + w * 0.4, 2, 6 + w * 0.8, 6.6, 4, 1], '#f6f4ee');
  poly(ctx, [4.6, -5, 5.2, -8, 6.4, -5], IVORY);
  poly(ctx, [8, -5, 8.8, -8, 9.8, -5], IVORY);
  rect(ctx, 4.8 + w * 0.4, 2, 3.6, 1.6, tc.main);
  // Crooked staff with a bottled storm.
  ctx.save();
  ctx.translate(11.6 + cast * 3, 1);
  ctx.rotate(0.06 + cast * 0.35);
  ctx.strokeStyle = '#4a3018';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  const crook = () => {
    ctx.beginPath();
    ctx.moveTo(-1, 11);
    ctx.lineTo(0.6, 2);
    ctx.lineTo(-0.8, -7);
    ctx.lineTo(1, -14);
    ctx.quadraticCurveTo(1.4, -20, 6, -19.4);
    ctx.stroke();
  };
  crook();
  ctx.strokeStyle = '#8a6540';
  ctx.lineWidth = 1.4;
  crook();
  ctx.lineJoin = 'miter';
  ctx.lineWidth = 1;
  const glow = 0.7 + 0.3 * Math.sin(time * 7 + (u.id || 0)) + cast * 0.6;
  ellipse(ctx, 6, -13, 7.6, 7.6, `rgba(90,180,255,${0.16 * glow})`);
  ellipse(ctx, 6, -13, 5, 5, `rgba(120,200,255,${0.32 * glow})`);
  rect(ctx, 5.4, -19.4, 1, 2.4, '#d3bd8a');
  rect(ctx, 4.7, -17.6, 2.6, 2, '#8a5a2c');
  ellipse(ctx, 6, -12.8, 3, 3.6, '#2f7fd0');
  ellipse(ctx, 6, -12.4, 2.2, 2.6, '#8fdcff');
  poly(ctx, [6.6, -15, 4.8, -12.4, 6, -12.4, 5.2, -10.2, 7.4, -13, 6.2, -13], '#ffffff');
  ellipse(ctx, 0, 0, 2.5, 2.4, ORC_SKIN);
  ctx.restore();
  if (cast > 0.2) {
    ctx.strokeStyle = `rgba(190,232,255,${cast})`;
    ctx.beginPath();
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + time * 20;
      ctx.moveTo(19, -13);
      ctx.lineTo(19 + Math.cos(a) * 5, -13 + Math.sin(a) * 5);
      ctx.lineTo(19 + Math.cos(a + 0.5) * 10, -13 + Math.sin(a + 0.5) * 10);
    }
    ctx.stroke();
  }
}

const HEROES = { human: { champion: drawThorne, captain: drawWren }, orc: { champion: drawGorra, captain: drawMog }, elf: ELF_HEROES };

/** How much bigger heroes are drawn than other people. */
export const HERO_SCALE = 1.3;

export function drawHeroBody(ctx, u, tc, time) {
  (HEROES[u.faction] || HEROES.human)[u.type](ctx, u, tc, time);
}
