// Everything magical in the classic view: spellcasters, bone brawlers, rubber
// ducks, the casters' halls and the keeps they need.

import {
  hash, ellipse, poly, rect, stoneWall, hipRoof, door, windowAt, flag, shadowBox,
  logWall, tusk, stake, hideRoof, clanBanner, beastSkull, brazier, attackCurve,
  SKIN, ORC_SKIN, ORC_SHADE, IVORY,
} from './sprite-kit.js';
import { ELF_KEEP } from './sprites-elf-town.js';
import { risingNotes } from './sprites-elf-magic.js';

const TAU = Math.PI * 2;

// ---------------------------------------------------------------------------
// Units. All face right and stand around the origin, with their feet at y = 12.

function shape(ctx, fill, draw, stroke) {
  ctx.beginPath();
  draw(ctx);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (!stroke) return;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

function stroke(ctx, pts, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'butt';
}

function glow(ctx, x, y, r, color, strength) {
  for (const [d, a] of [[1, 0.14], [0.66, 0.2], [0.4, 0.26]]) ellipse(ctx, x, y, r * d, r * d, `rgba(${color},${Math.min(1, a * strength)})`);
}

const AMBER = '255,186,74';
const GREEN = '126,255,96';

// How far a robe swings: with the steps, or a little in the wind.
function swing(u, time) {
  return u.moving ? Math.sin(u.walkAnim * 0.9 * TAU) * 1.7 : Math.sin(time * 2.2 + (u.id || 0)) * 0.5;
}

/** The Lamplighter: a hooded mender with a lantern on a long pole. */
function drawLamplighter(ctx, u, tc, time) {
  const cast = attackCurve(u);
  const w = swing(u, time);
  rect(ctx, -5 + w * 0.9, 10, 4.5, 2.5, '#4a3524');
  rect(ctx, 1.5 - w * 0.9, 10, 4.5, 2.5, '#4a3524');
  // The robe falls to the ankles.
  shape(ctx, '#eee4c9', () => {
    ctx.moveTo(-5.5, -6);
    ctx.quadraticCurveTo(-7.5, 3, -9 + w, 11);
    ctx.quadraticCurveTo(0, 13, 8.5 + w, 11);
    ctx.quadraticCurveTo(6.5, 3, 5.5, -6);
  });
  shape(ctx, '#cbbd98', () => {
    ctx.moveTo(2, -6);
    ctx.quadraticCurveTo(3, 4, 3.4 + w, 11.8);
    ctx.lineTo(8.5 + w, 11);
    ctx.quadraticCurveTo(6.5, 3, 5.5, -6);
  });
  poly(ctx, [-4, 2, -3.2, 2, -4.6 + w, 11.6, -6 + w, 11.5], '#cbbd98');
  // A sash down the front, and a belt with an oil can.
  poly(ctx, [-1.8, -3, 1.6, -3, 2 + w * 0.8, 9.4, -1.8 + w * 0.8, 9.4], tc.main);
  poly(ctx, [0.6, -3, 1.6, -3, 2 + w * 0.8, 9.4, 0.8 + w * 0.8, 9.4], tc.dark);
  rect(ctx, -7, 2, 13.4, 2, '#7a4f28');
  rect(ctx, -10, 3, 5.6, 5.4, '#b5652f');
  rect(ctx, -10, 3, 1.8, 5.4, '#e39a5c');
  poly(ctx, [-10, 4.6, -13, 1.4, -11.8, 0.8, -9, 3.4], '#b5652f');
  rect(ctx, -8.6, 1.4, 2.6, 1.8, '#7d3f18');
  // The mantle over the shoulders.
  shape(ctx, tc.main, () => {
    ctx.moveTo(-4, -8);
    ctx.quadraticCurveTo(-9.5, -5, -9, 0.6);
    ctx.quadraticCurveTo(0, 3.2, 7.6, 0);
    ctx.quadraticCurveTo(7.6, -5.4, 4, -8);
  });
  shape(ctx, tc.dark, () => {
    ctx.moveTo(2.4, -8);
    ctx.quadraticCurveTo(4, -3, 3.4, 1.4);
    ctx.lineTo(7.6, 0);
    ctx.quadraticCurveTo(7.6, -5.4, 4, -8);
  });
  stroke(ctx, [-8.6, 0, -4, 1.5, 0, 1.8, 4, 1, 7.2, -0.4], 1.2, tc.light);
  // A deep hood with its point hanging back.
  shape(ctx, '#eee4c9', () => {
    ctx.moveTo(5.4, -7);
    ctx.quadraticCurveTo(7.4, -16.6, 0.6, -17.4);
    ctx.quadraticCurveTo(-6, -17.4, -10, -11.4);
    ctx.quadraticCurveTo(-6.4, -11.6, -5.6, -7);
  });
  poly(ctx, [-10, -11.4, -6, -14.6, -5.2, -7, -6, -8.6], '#cbbd98');
  ellipse(ctx, 2.4, -10.6, 4.2, 4.9, '#5b4a3a');
  ellipse(ctx, 3, -10, 3.4, 3.9, SKIN);
  rect(ctx, 3.8, -11, 1.8, 2, '#2a1f14');
  rect(ctx, 0.4, -13.4, 5.4, 1.6, 'rgba(60,40,24,0.45)');
  // The pole, with the lantern swinging from its bracket.
  ctx.save();
  ctx.translate(8.4, 0);
  ctx.rotate(0.05 + cast * 0.55);
  stroke(ctx, [0, 11.5, 0, -22], 2.4, '#5a3a1c');
  stroke(ctx, [-0.4, 11, -0.4, -21.6], 1, '#a5763f');
  stroke(ctx, [0, -21.5, 6, -23.4, 6.4, -20.6], 1.6, '#3a3d44');
  ctx.translate(6.4, -20.6);
  ctx.rotate(-0.05 - cast * 0.4 + w * 0.07);
  lantern(ctx, 1 + cast * 1.4 + 0.12 * Math.sin(time * 6 + (u.id || 0)));
  ctx.restore();
  ellipse(ctx, 8 + cast * 1.4, -1.4, 2.3, 2.3, SKIN);
}

// A lantern hanging from the origin.
function lantern(ctx, bright) {
  glow(ctx, 0, 5.6, 11.5, AMBER, bright);
  poly(ctx, [-3.8, 2.4, 0, -0.6, 3.8, 2.4], '#c8902a');
  rect(ctx, -3, 2.4, 6, 7, '#6b4214');
  rect(ctx, -2.2, 2.8, 4.4, 6, '#ffb52e');
  ellipse(ctx, 0, 6.2, 1.7, 2.6, '#fff3bd');
  rect(ctx, -3.6, 8.8, 7.2, 1.6, '#c8902a');
}

/** The Bog Witch: bent double under a floppy hat, with a pot on a crooked staff. */
function drawBogWitch(ctx, u, tc, time) {
  const cast = attackCurve(u);
  const w = swing(u, time);
  const s = u.moving ? w * 1.4 : 0;
  // Bare feet.
  rect(ctx, -5 + s, 9, 3, 2, ORC_SHADE);
  rect(ctx, 1.5 - s, 9, 3, 2, ORC_SHADE);
  ellipse(ctx, -2.6 + s, 11.4, 3, 1.5, ORC_SHADE);
  ellipse(ctx, 4 - s, 11.4, 3, 1.5, ORC_SKIN);
  // A hump of a back under a ragged shawl.
  shape(ctx, '#4b5a2b', () => {
    ctx.moveTo(5, -7);
    ctx.quadraticCurveTo(-5, -13, -10, -4);
    ctx.quadraticCurveTo(-12, 3, -10.6 + w, 10);
    for (let k = 0; k < 6; k++) ctx.lineTo(-9 + k * 3 + w * 0.8, k % 2 ? 11 : 7.4);
    ctx.quadraticCurveTo(8.6, 2, 5, -7);
  });
  shape(ctx, '#74863c', () => {
    ctx.moveTo(5, -7);
    ctx.quadraticCurveTo(-4, -12.4, -9.2, -4.6);
    ctx.quadraticCurveTo(-11.4, 0, -10.6, 3.6);
    for (let k = 0; k < 7; k++) ctx.lineTo(-9.4 + k * 2.6 + w * 0.3, k % 2 ? 1.4 + (k > 3 ? 1 : 0) : 5.4);
    ctx.quadraticCurveTo(8, -2, 5, -7);
  });
  for (const [x, y] of [[-7, -5], [-4.4, -1], [-8.6, 0], [-1.6, -5.4]]) ellipse(ctx, x, y, 1.5, 0.9, '#9bb04f');
  // The sash across it all, knotted at the hip.
  poly(ctx, [-8, -8, -4.6, -9.8, 7, 2, 5.4, 5.4], tc.main);
  poly(ctx, [-8, -8, -7, -8.6, 6, 4.4, 5.4, 5.4], tc.dark);
  poly(ctx, [5, 3, 8, 4, 7.4 + w * 0.5, 10.4, 5.4 + w * 0.5, 9, 4 + w * 0.5, 10.2], tc.main);
  ellipse(ctx, 5.8, 3.8, 2.1, 1.9, tc.light);
  // Straggly hair and a face that is mostly nose.
  poly(ctx, [-1, -13, 4, -12, 2.4, -3 + w * 0.3, 0.4, -5, -0.8, -1.6 + w * 0.3, -2, -5.6, -3.6, -3.4], '#a9a58f');
  ellipse(ctx, 5, -8.4, 4.6, 4.4, ORC_SKIN);
  shape(ctx, ORC_SKIN, () => {
    ctx.moveTo(7.6, -10);
    ctx.quadraticCurveTo(13.6, -9.6, 12.2, -4.6);
    ctx.quadraticCurveTo(10.4, -7, 7.6, -6.6);
  });
  shape(ctx, ORC_SHADE, () => {
    ctx.moveTo(8, -7);
    ctx.quadraticCurveTo(10.8, -7.2, 12.2, -4.6);
    ctx.quadraticCurveTo(10.4, -6.2, 8, -6);
  });
  rect(ctx, 5.6, -10.4, 2.4, 2, '#ffe14a');
  rect(ctx, 6.8, -10.2, 1.2, 1.6, '#241a10');
  rect(ctx, 4.2, -5.7, 4.4, 0.9, '#3f5520');
  poly(ctx, [5, -5.2, 5.8, -7.8, 6.8, -5.2], IVORY);
  // The hat: a wide brim and a crown that has given up standing.
  shape(ctx, '#3b2c40', () => {
    ctx.moveTo(-3.4, -13.4);
    ctx.quadraticCurveTo(-3, -18.6, -5.6, -20.6);
    ctx.quadraticCurveTo(-8.4, -21.4, -11.6, -16.4);
    ctx.quadraticCurveTo(-11.6, -25.6, -3.4, -26);
    ctx.quadraticCurveTo(6.4, -25.4, 8.6, -13);
  });
  shape(ctx, '#574262', () => {
    ctx.moveTo(-10.6, -20);
    ctx.quadraticCurveTo(-8.6, -25, -3.4, -25.2);
    ctx.quadraticCurveTo(2, -24.6, 4.4, -18.6);
    ctx.quadraticCurveTo(-2, -23.6, -10.6, -20);
  });
  poly(ctx, [-3.6, -17.4, 7.6, -17.2, 8.8, -12.8, -3.8, -13.4], tc.main);
  poly(ctx, [4, -17.3, 7.6, -17.2, 8.8, -12.8, 4.6, -13], tc.dark);
  // Reeds stuck in the band.
  stroke(ctx, [-1, -14, -4.6, -28], 1, '#a9bf58');
  stroke(ctx, [0.6, -14, 1.6, -29], 1, '#a9bf58');
  stroke(ctx, [-4.3, -26.6, -5, -29.4], 2.2, '#a5642e');
  stroke(ctx, [1.5, -27.6, 1.7, -30.4], 2.2, '#a5642e');
  ctx.save();
  ctx.translate(3, -13.2);
  ctx.rotate(0.09);
  ellipse(ctx, 0, 0, 11.4, 2.6, '#2a1f30');
  ellipse(ctx, -0.4, -0.8, 10.8, 1.7, '#6b5474');
  ctx.restore();
  // A staff like a root, with the pot hanging from its crook.
  ctx.save();
  ctx.translate(12, 1);
  ctx.rotate(0.05 + cast * 0.5);
  const root = [0.4, 10.6, -0.8, 4, 1, -3, -0.6, -10, 1.4, -16, 5.4, -18, 7.6, -14.6];
  stroke(ctx, root, 3, '#3d2a18');
  stroke(ctx, root, 1.3, '#8d6a42');
  stroke(ctx, [-0.4, -9, -3, -12], 1.6, '#3d2a18');
  ctx.translate(7.6, -14.6);
  ctx.rotate(-0.05 - cast * 0.4 + w * 0.07);
  pot(ctx, 1 + cast * 1.4 + 0.15 * Math.sin(time * 4 + (u.id || 0)), time + (u.id || 0));
  ctx.restore();
  ellipse(ctx, 12 + cast, 0, 2.4, 2.3, ORC_SKIN);
}

// A little cauldron hanging from the origin.
function pot(ctx, bright, time) {
  glow(ctx, 0, 4.4, 10.5, GREEN, bright);
  stroke(ctx, [-3.4, 4.6, 0, 0, 3.4, 4.6], 0.9, '#22252a');
  ellipse(ctx, 0, 6.6, 4.2, 3.7, '#22252a');
  ellipse(ctx, -1.5, 7, 1.2, 1.7, '#565c66');
  ellipse(ctx, 0, 4.6, 3.9, 1.5, '#3b4048');
  ellipse(ctx, 0, 4.5, 3.1, 1.1, '#8dff5a');
  for (let k = 0; k < 2; k++) {
    const t = (time * 0.8 + k / 2) % 1;
    ellipse(ctx, (k - 0.5) * 3 + Math.sin(t * 6 + k) * 0.8, 3.8 - t * 8, 1.3 * (1 - t * 0.5), 1.3 * (1 - t * 0.5), `rgba(170,255,120,${0.9 * (1 - t)})`);
  }
}

const BONE = '#f3ecd6';
const BONE_SHADE = '#cdbf9a';
const BONE_EDGE = '#6e5c3f';

// A bone from one knuckle to the other.
function bone(ctx, x0, y0, x1, y1, w, r, fill = BONE) {
  const l = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = -((y1 - y0) / l) * r * 0.75;
  const ny = ((x1 - x0) / l) * r * 0.75;
  const knobs = (d, color) => {
    for (const [x, y] of [[x0, y0], [x1, y1]]) for (const s of [-1, 1]) ellipse(ctx, x + nx * s, y + ny * s, r + d, r + d, color);
  };
  stroke(ctx, [x0, y0, x1, y1], w + 1.2, BONE_EDGE);
  knobs(0.6, BONE_EDGE);
  stroke(ctx, [x0, y0, x1, y1], w, fill);
  knobs(0, fill);
}

/** The Bone Brawler: mostly skull, with a grin and a club made of somebody bigger. */
function drawBones(ctx, u, tc, time) {
  const s = u.moving ? Math.sin(u.walkAnim * 0.9 * TAU) * 3 : 0;
  const blow = attackCurve(u);
  // Rattles as it goes.
  const rattle = u.moving ? Math.sin(u.walkAnim * 1.8 * TAU) * 0.09 : Math.sin(time * 2.4 + (u.id || 0)) * 0.03;
  // Legs like drumsticks.
  bone(ctx, -3, 5, -3.6 + s, 10.4, 1.8, 1.2);
  bone(ctx, 2.6, 5, 3 - s, 10.4, 1.8, 1.2);
  ellipse(ctx, -2.6 + s, 11.6, 3, 1.4, BONE);
  ellipse(ctx, 4 - s, 11.6, 3, 1.4, BONE);
  // The arm behind.
  bone(ctx, -6.4, -2.6, -8.8 - s * 0.5, 4, 1.6, 1.2, BONE_SHADE);
  // Ribs around nothing.
  ctx.fillStyle = '#4a3d30';
  ctx.beginPath();
  ctx.roundRect(-6, -4.6, 12, 9.4, 3.6);
  ctx.fill();
  rect(ctx, -0.6, -4, 1.6, 9.4, BONE_SHADE);
  for (let k = 0; k < 3; k++) {
    ctx.strokeStyle = BONE;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-6.2 + k * 0.5, -3 + k * 2.8);
    ctx.quadraticCurveTo(0, -1.4 + k * 2.8, 6.2 - k * 0.5, -3 + k * 2.8);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
  // A scrap of cloth for decency.
  poly(ctx, [-5, 4.4, 5, 4.4, 4.4, 9.6, 1.6, 8, 0, 10.4, -2, 8.2, -4.4, 9.4], tc.main);
  rect(ctx, -5.4, 3.4, 10.8, 2, tc.dark);
  ctx.save();
  ctx.translate(0.6, -5);
  ctx.rotate(rattle);
  // The jaw drops when it swings.
  const jaw = 0.8 + blow * 2.4 + (u.moving ? Math.abs(rattle) * 9 : 0);
  ctx.fillStyle = BONE_EDGE;
  ctx.beginPath();
  ctx.roundRect(-3.4, -3.4 + jaw, 8.8, 4.8, 2);
  ctx.fill();
  ctx.fillStyle = BONE_SHADE;
  ctx.beginPath();
  ctx.roundRect(-2.8, -3.2 + jaw, 7.6, 4, 1.6);
  ctx.fill();
  ellipse(ctx, 0.4, -7.6, 8.1, 7.3, BONE_EDGE);
  ellipse(ctx, 0.4, -7.6, 7.5, 6.7, BONE);
  shape(ctx, BONE_SHADE, () => {
    ctx.moveTo(-6.8, -9);
    ctx.quadraticCurveTo(-7.4, -2.4, -0.6, -1.2);
    ctx.quadraticCurveTo(-4.6, -4, -5, -11);
  });
  // One eye is bigger than the other.
  ellipse(ctx, -0.8, -7.2, 2.5, 2.7, '#2a1f18');
  ellipse(ctx, 4.8, -7.4, 2, 2.2, '#2a1f18');
  ellipse(ctx, -0.2, -7, 0.95, 0.95, '#fff6c8');
  ellipse(ctx, 5.2, -7.2, 0.8, 0.8, '#fff6c8');
  poly(ctx, [2.2, -5.4, 3.4, -5.4, 2.8, -3.8], '#2a1f18');
  rect(ctx, -2.4, -3, 7, 1.8, '#2a1f18');
  for (let k = 0; k < 4; k++) rect(ctx, -2.2 + k * 1.75, -3.1, 1.3, 1.6, '#ffffff');
  // A headscarf with the knot flying.
  shape(ctx, tc.main, () => {
    ctx.moveTo(-7, -9);
    ctx.quadraticCurveTo(-6, -15.4, 1, -15);
    ctx.quadraticCurveTo(7, -14.6, 7.8, -10.2);
    ctx.quadraticCurveTo(0, -12.6, -7, -9);
  });
  poly(ctx, [-6.6, -9.8, -12, -12 - rattle * 14, -10.4, -9, -12.4, -6 - rattle * 10, -6.6, -8.2], tc.dark);
  ellipse(ctx, 1.4, -13.2, 1.1, 0.8, tc.light);
  ellipse(ctx, 4.8, -12.6, 1.1, 0.8, tc.light);
  ellipse(ctx, -2.4, -12.6, 1.1, 0.8, tc.light);
  ctx.restore();
  // The club.
  ctx.save();
  ctx.translate(7.2, -1);
  ctx.rotate(0.3 + blow * 1.7);
  bone(ctx, 0, 3, 0, -8, 2.4, 1.4, BONE_SHADE);
  for (const [d, c] of [[0.7, BONE_EDGE], [0, '#e8dcb8']]) {
    poly(ctx, [-1.4 - d, -7, -2.4 - d, -13, 2.4 + d, -13, 1.4 + d, -7], c);
    ellipse(ctx, -2.8, -14.4, 3.1 + d, 3.1 + d, c);
    ellipse(ctx, 2.8, -14.4, 3.1 + d, 3.1 + d, c);
  }
  ellipse(ctx, -3.6, -15.4, 1.1, 1.1, '#ffffff');
  ellipse(ctx, 0, 0, 2.1, 2.1, BONE);
  ctx.restore();
}

/** Somebody who has been turned into a rubber duck. */
export function drawDuck(ctx, u, tc, time) {
  const left = u.buff ? u.buff.t : 9;
  const step = u.walkAnim * 0.8 * TAU;
  // It waddles along, and shivers when the spell is about to break.
  ctx.save();
  ctx.translate(0, 12);
  ctx.rotate(u.moving ? Math.sin(step) * 0.17 : Math.sin(time * 1.7 + (u.id || 0)) * 0.03);
  if (left < 1.2) ctx.translate(Math.sin(time * 60) * 1.1, 0);
  ctx.translate(0, -12);
  const EDGE = '#a96a08';
  const YELLOW = '#ffd21f';
  const body = () => {
    ctx.moveTo(-13.6, -5.4);
    ctx.quadraticCurveTo(-12.6, 0, -11, 3);
    ctx.quadraticCurveTo(-10.6, 12, 0, 12);
    ctx.quadraticCurveTo(11.4, 12, 10.6, 3);
    ctx.quadraticCurveTo(9.6, -3, 2, -2.4);
    ctx.quadraticCurveTo(-6, 1, -13.6, -5.4);
  };
  ctx.lineWidth = 1.6;
  shape(ctx, YELLOW, body, EDGE);
  ctx.lineWidth = 1;
  // Shade below, shine above: it is rubber.
  ctx.save();
  ctx.beginPath();
  body();
  ctx.clip();
  ellipse(ctx, 0, 14, 13, 6, '#eda414');
  ellipse(ctx, 1, 11.6, 9, 3.4, '#f7bb1c');
  ctx.restore();
  // The wing.
  shape(ctx, '#f3b016', () => {
    ctx.moveTo(3.6, 2);
    ctx.quadraticCurveTo(0, 9, -7.6, 5.6);
    ctx.quadraticCurveTo(-5.4, 5, -9.6, 2);
    ctx.quadraticCurveTo(-2, 0.4, 3.6, 2);
  });
  ellipse(ctx, -2.4, 2.8, 4, 1, '#ffe67a');
  // Head, bill and eye.
  ellipse(ctx, 4, -10, 7.9, 7.6, EDGE);
  ellipse(ctx, 4, -10, 7.1, 6.8, YELLOW);
  ellipse(ctx, 1.4, -13.4, 2.6, 1.7, '#fff3b0');
  stroke(ctx, [2, -17, 0.4, -19.4], 1.6, YELLOW);
  shape(ctx, '#f0761a', () => {
    ctx.moveTo(9.4, -11.8);
    ctx.quadraticCurveTo(13, -11, 16.4, -9.4);
    ctx.quadraticCurveTo(16.8, -7.6, 13.6, -7);
    ctx.quadraticCurveTo(10.6, -6, 8.8, -7.4);
  }, '#9c420a');
  stroke(ctx, [9.8, -8.6, 15, -8.6], 0.9, '#9c420a');
  ellipse(ctx, 6.6, -11.8, 1.7, 2.1, '#2a1a10');
  ellipse(ctx, 7.1, -12.6, 0.7, 0.8, '#ffffff');
  // The scarf tells whose duck it is.
  poly(ctx, [-3.6, -4.6, -10, -1.6 + Math.sin(time * 5) * 0.8, -8.6, 2.6 + Math.sin(time * 5) * 0.8, -6.4, 0.6, -2, -1], tc.dark);
  shape(ctx, tc.main, () => {
    ctx.moveTo(-3.8, -6.4);
    ctx.quadraticCurveTo(3, -1.8, 10, -5);
    ctx.quadraticCurveTo(11.4, -2.8, 9.8, -1);
    ctx.quadraticCurveTo(3, 2, -4, -2);
    ctx.quadraticCurveTo(-5.4, -4, -3.8, -6.4);
  });
  ctx.strokeStyle = tc.light;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-3.4, -4.2);
  ctx.quadraticCurveTo(3, 0, 9.8, -3);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.restore();
}

export const MAGIC_UNITS = {
  human: { caster: drawLamplighter, bones: drawBones },
  orc: { caster: drawBogWitch, bones: drawBones },
};

/** A caster lying down: drawn upright, the caller tips it over. */
export const FALLEN_CASTERS = {
  human(ctx, tc) {
    poly(ctx, [-6, -6, 5, -6, 9, 11, 4, 9, 0, 12, -4, 9, -9, 11], '#d8cdae');
    poly(ctx, [-6, -7, 5, -7, 7, 0, 0, 2, -8, 0], tc.main);
    ellipse(ctx, 0.6, -10.4, 5, 5, '#b89c80');
    poly(ctx, [-6, -6, -7, -14, 0, -17, 3, -14, -2, -11, -2, -6], '#d8cdae');
  },
  orc(ctx, tc) {
    poly(ctx, [-6, -6, 5, -6, 9, 11, 4, 9, 0, 12, -4, 9, -9, 11], '#4b5a2b');
    poly(ctx, [-6, -7, 5, -7, 7, 0, 0, 2, -8, 0], '#74863c');
    poly(ctx, [-7, -6, -4, -7, 6, 3, 4, 6], tc.main);
    ellipse(ctx, 0.6, -10.4, 5, 5, '#83a04d');
    // The hat has rolled off.
    ellipse(ctx, 2, -19, 9, 2.6, '#2a1f30');
    poly(ctx, [-5, -19, 1, -30, 8, -19], '#3b2c40');
    rect(ctx, -4, -21.4, 11, 2.6, tc.main);
  },
};

/** What is left of a brawler: a heap, with the skull on top. */
export function drawBoneHeap(ctx, e, tc) {
  const out = 1 - (1 - Math.min(1, e.t / 0.35)) ** 2;
  const hop = Math.sin(Math.PI * Math.min(1, e.t / 0.35)) * 8;
  ellipse(ctx, e.x, e.y + 8, 13 * out, 5 * out, 'rgba(30,24,14,0.35)');
  poly(ctx, [e.x - 11 * out, e.y + 7, e.x - 2, e.y + 3, e.x + 6, e.y + 9, e.x - 6, e.y + 12], tc.dark);
  for (let i = 0; i < 8; i++) {
    const a = hash(i * 7 + 3) * TAU;
    const x = e.x + Math.cos(a) * 8 * out;
    const y = e.y + 7 + Math.sin(a) * 3 - hop * hash(i * 5);
    const t = hash(i * 11) * Math.PI;
    bone(ctx, x - Math.cos(t) * 3.4, y - Math.sin(t) * 1.8, x + Math.cos(t) * 3.4, y + Math.sin(t) * 1.8, 1.4, 1.1, i % 3 ? BONE : BONE_SHADE);
  }
  const y = e.y + 1 - hop;
  ellipse(ctx, e.x + 1, y, 5.6, 5, BONE_EDGE);
  ellipse(ctx, e.x + 1, y, 5, 4.4, BONE);
  ellipse(ctx, e.x - 0.8, y + 0.6, 1.5, 1.6, '#2a1f18');
  ellipse(ctx, e.x + 3.4, y + 0.6, 1.3, 1.4, '#2a1f18');
}

// ---------------------------------------------------------------------------
// Buildings. S is the size of the footprint in pixels.

function line(ctx, x0, y0, x1, y1, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.lineWidth = 1;
}

const GOLD = '#e8b83a';
const GOLD_DARK = '#a5741c';

// A trim of gold: a strip with light on top and shade below.
function trim(ctx, x, y, w, h = 3) {
  rect(ctx, x, y, w, h, GOLD);
  rect(ctx, x, y, w, 1, '#ffe69a');
  rect(ctx, x, y + h - 1, w, 1, GOLD_DARK);
}

// A round turret seen from the side, with a pointed roof.
function turret(ctx, x, y, w, h, roof, tc) {
  stoneWall(ctx, x, y, w, h, '#9a9488');
  rect(ctx, x, y, 3, h, 'rgba(255,255,255,0.10)');
  rect(ctx, x + w * 0.66, y, w * 0.34, h, 'rgba(0,0,0,0.18)');
  rect(ctx, x - 2, y - 4, w + 4, 6, '#b1ab9e');
  rect(ctx, x - 2, y + 1, w + 4, 1.5, 'rgba(0,0,0,0.25)');
  const c = x + w / 2;
  poly(ctx, [x - 3, y - 4, c, y - 4 - roof, x + w + 3, y - 4], tc.main);
  poly(ctx, [c, y - 4 - roof, x + w + 3, y - 4, c + 2, y - 4], tc.dark);
  trim(ctx, x - 3, y - 5, w + 6, 2);
  ellipse(ctx, c, y - 4 - roof, 1.7, 1.7, GOLD);
}

// A long cloth with a gold sun on it, hanging from a rail.
function sunBanner(ctx, x, y, w, h, tc) {
  poly(ctx, [x, y, x + w, y, x + w, y + h, x + w / 2, y + h - 5, x, y + h], tc.main);
  poly(ctx, [x + w * 0.62, y, x + w, y, x + w, y + h, x + w * 0.62, y + h - 4], tc.dark);
  rect(ctx, x - 1.5, y - 2, w + 3, 2.5, GOLD);
  ellipse(ctx, x + w / 2, y + h * 0.42, w * 0.25, w * 0.25, '#ffe08a');
}

function keep(ctx, S, tc) {
  const c = S / 2;
  shadowBox(ctx, S);
  // Turrets at the back look over the roof.
  turret(ctx, 15, -8, 16, 40, 20, tc);
  turret(ctx, S - 31, -8, 16, 40, 20, tc);
  hipRoof(ctx, 10, 4, S - 20, 40, 46, tc.main, tc.dark);
  // The great tower.
  stoneWall(ctx, c - 21, -26, 42, 74, '#a39d91');
  rect(ctx, c + 10, -26, 11, 74, 'rgba(0,0,0,0.14)');
  rect(ctx, c - 25, -34, 50, 10, '#b1ab9e');
  rect(ctx, c - 25, -25, 50, 1.5, 'rgba(0,0,0,0.3)');
  for (let k = 0; k < 6; k++) rect(ctx, c - 25 + k * 8.8, -39, 6, 6, '#b1ab9e');
  poly(ctx, [c - 19, -35, c, -64, c + 19, -35], tc.main);
  poly(ctx, [c, -64, c + 19, -35, c + 3, -35], tc.dark);
  trim(ctx, c - 20, -36, 40, 2.5);
  flag(ctx, c - 1, -80, tc);
  ellipse(ctx, c, -64, 2.4, 2.4, GOLD);
  for (const x of [c - 12, c + 6]) {
    windowAt(ctx, x, -18);
    rect(ctx, x - 1, -20, 8, 2, GOLD);
  }
  sunBanner(ctx, c - 8, -5, 16, 36, tc);
  stoneWall(ctx, 8, 44, S - 16, S - 50, '#8d877c');
  rect(ctx, 8, S - 10, S - 16, 4, 'rgba(0,0,0,0.25)');
  trim(ctx, 6, 42, S - 12);
  // Turrets at the front corners stand on the ground.
  for (const x of [1, S - 25]) {
    ellipse(ctx, x + 12, S - 6, 13, 4, '#7d776c');
    turret(ctx, x, 30, 24, S - 36, 28, tc);
    rect(ctx, x + 10, 44, 4, 10, '#20160d');
    sunBanner(ctx, x + 6, 62, 12, 30, tc);
  }
  windowAt(ctx, 32, 56);
  windowAt(ctx, S - 38, 56);
  windowAt(ctx, 32, 78);
  windowAt(ctx, S - 38, 78);
  // The gatehouse.
  stoneWall(ctx, c - 17, 58, 34, S - 64, '#a8a296');
  for (let k = 0; k < 4; k++) rect(ctx, c - 17 + k * 9.3, 53, 6, 6, '#a8a296');
  trim(ctx, c - 17, 60, 34, 2.5);
  ellipse(ctx, c, S - 27, 13, 13, GOLD);
  rect(ctx, c - 13, S - 27, 26, 20, GOLD);
  door(ctx, c - 11, S - 38, 22, 31);
  for (let k = 0; k < 4; k++) rect(ctx, c - 8 + k * 5, S - 37 + Math.abs(k - 1.5) * 2, 1.2, 14, '#8d939b');
  rect(ctx, c - 10, S - 28, 20, 1.2, '#8d939b');
  ellipse(ctx, c, 72, 5.4, 5.4, GOLD);
  ellipse(ctx, c, 72, 3.6, 3.6, tc.main);
  // Steps and torches.
  rect(ctx, c - 17, S - 8, 34, 4, '#b8b3a7');
  rect(ctx, c - 21, S - 5, 42, 4, '#a8a397');
  for (const x of [c - 20, c + 20]) {
    rect(ctx, x - 1.5, S - 34, 3, 9, '#5a4630');
    ellipse(ctx, x, S - 37, 3.4, 4, '#ff9a3a');
    ellipse(ctx, x, S - 36.4, 1.8, 2.6, '#ffe07a');
  }
}

// An iron spike on a wooden foot.
function spike(ctx, x, y, h, lean, w = 5) {
  stake(ctx, x, y, x + lean, y - h, w, '#5b616b');
  line(ctx, x - w * 0.2, y - 2, x + lean * 0.9 - 0.5, y - h * 0.85, 1, '#aab2bd');
  rect(ctx, x - w / 2 - 1, y - 3, w + 2, 3, '#2f3238');
}

// A pile of burning logs, as seen over a parapet.
function beacon(ctx, x, y) {
  poly(ctx, [x - 7, y, x - 6, y - 8, x - 3, y - 5, x - 1, y - 14, x + 2, y - 8, x + 5, y - 11, x + 7, y], '#ff7a1a');
  poly(ctx, [x - 4, y, x - 2, y - 6, x, y - 9, x + 2, y - 5, x + 4, y - 6, x + 4, y], '#ffd04a');
}

function stronghold(ctx, S, tc) {
  const c = S / 2;
  shadowBox(ctx, S);
  // Watchtowers of whole trunks behind the hall.
  for (const side of [-1, 1]) {
    const x = c + side * 47;
    poly(ctx, [x - 8, 60, x - 6, -20, x + 6, -20, x + 8, 60], '#6a4a2c');
    rect(ctx, x + 1, -20, 6, 80, 'rgba(0,0,0,0.25)');
    clanBanner(ctx, x - 6, -10, 12, 26, tc);
    beacon(ctx, x, -29);
    logWall(ctx, x - 12, -32, 24, 16, '#8a6540', 6);
    for (const d of [-10, 10]) spike(ctx, x + d, -28, 16, d * 0.35, 4);
    rect(ctx, x - 13, -18, 26, 3, '#3a3d44');
  }
  logWall(ctx, 6, 52, S - 12, S - 60, '#6f4f30', 8);
  rect(ctx, 6, S - 12, S - 12, 4, 'rgba(0,0,0,0.3)');
  // Bands of iron round the logs.
  for (const y of [66, S - 22]) {
    rect(ctx, 6, y, S - 12, 4, '#3a3d44');
    rect(ctx, 6, y, S - 12, 1, '#7d8590');
    for (let k = 0; k < 13; k++) ellipse(ctx, 12 + k * 8.7, y + 2, 1.2, 1.2, '#aab2bd');
  }
  hideRoof(ctx, 6, 14, S - 12, 46, 62, tc, 84);
  // The second storey, with a roof of its own.
  logWall(ctx, c - 30, -24, 60, 46, '#7d5a38', 7.5);
  rect(ctx, c - 30, 17, 60, 4, '#3a3d44');
  rect(ctx, c - 30, 17, 60, 1, '#7d8590');
  for (const x of [c - 24, c + 14]) {
    rect(ctx, x, -6, 10, 13, '#1d120a');
    rect(ctx, x + 1.5, -3, 7, 10, '#ff8a2a');
    rect(ctx, x + 3, 1, 4, 6, '#ffd76a');
    rect(ctx, x + 4.3, -6, 1.4, 13, '#3b2615');
  }
  ctx.lineCap = 'round';
  for (const [x0, x1] of [[c - 11, c + 9], [c + 11, c - 9], [c, c + 1]]) line(ctx, x0, -58, x1, -77, 3, '#5a4028');
  ctx.lineCap = 'butt';
  hideRoof(ctx, c - 32, -66, 64, 46, 18, tc, 36);
  rect(ctx, c - 11, -68, 22, 4, '#5a4028');
  tusk(ctx, c - 27, -29, 28, -10, 7);
  tusk(ctx, c + 27, -29, 28, 10, 7);
  clanBanner(ctx, c - 9, -14, 18, 32, tc);
  // Horns and spikes along the lower eaves.
  tusk(ctx, 13, 46, 30, -11, 8);
  tusk(ctx, S - 13, 46, 30, 11, 8);
  for (const side of [-1, 1]) for (const d of [34, 46]) spike(ctx, c + side * d, 48, 17, side * 4, 5);
  clanBanner(ctx, 13, 74, 16, 32, tc);
  clanBanner(ctx, S - 29, 74, 16, 32, tc);
  // Stakes and shields guard the foot of the walls.
  for (const x of [3, 11]) {
    spike(ctx, x + 2, S - 4, 21, -5, 5);
    spike(ctx, S - x - 2, S - 4, 21, 5, 5);
  }
  // The gate, under an arch of two tusks as long as a ship's keel.
  poly(ctx, [c - 17, S - 8, c - 16, 80, c, 68, c + 16, 80, c + 17, S - 8], '#1d120a');
  poly(ctx, [c - 11, S - 8, c - 9, S - 28, c + 9, S - 28, c + 11, S - 8], 'rgba(255,140,40,0.34)');
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(c + side * 28, S - 6);
    ctx.bezierCurveTo(c + side * 36, 78, c + side * 26, 48, c + side * 1, 40);
    ctx.bezierCurveTo(c + side * 15, 56, c + side * 19, 78, c + side * 17, S - 6);
    ctx.closePath();
    ctx.fillStyle = side < 0 ? IVORY : '#dccfa9';
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,50,20,0.65)';
    ctx.stroke();
    line(ctx, c + side * 24, S - 16, c + side * 24, 78, 1.5, side < 0 ? '#ffffff' : IVORY);
    rect(ctx, c + side * 23 - 8, S - 17, 16, 4, '#3a3d44');
    rect(ctx, c + side * 23 - 8, S - 9, 16, 4, '#5a4630');
  }
  beastSkull(ctx, c, 60, 1.7);
  brazier(ctx, c - 41, S - 5);
  brazier(ctx, c + 41, S - 5);
}

// The keep that a town hall turns into.
export const KEEPS = { human: keep, orc: stronghold, elf: ELF_KEEP };

function bottle(ctx, x, y, h, color) {
  const w = h * 0.6;
  rect(ctx, x - w * 0.22, y - h * 1.4, w * 0.44, h * 0.6, 'rgba(230,240,240,0.8)');
  rect(ctx, x - w * 0.3, y - h * 1.55, w * 0.6, h * 0.25, '#8a5f37');
  ellipse(ctx, x, y - h * 0.45, w * 0.62, h * 0.5, color);
  ellipse(ctx, x - w * 0.2, y - h * 0.6, w * 0.16, h * 0.16, '#ffffff');
}

function lampHouse(ctx, S, tc) {
  const c = S / 2;
  shadowBox(ctx, S);
  // Eight walls, of which three show.
  poly(ctx, [6, S - 14, 24, S - 6, S - 24, S - 6, S - 6, S - 14, S - 6, 44, 6, 44], '#8d877c');
  stoneWall(ctx, 24, 44, S - 48, S - 50, '#a39d91');
  for (const [x0, x1, y0, y1, fill] of [[6, 24, S - 14, S - 6, 'rgba(0,0,0,0.10)'], [S - 24, S - 6, S - 6, S - 14, 'rgba(0,0,0,0.30)']]) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0, 40);
    ctx.lineTo(x1, 40);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x0, y0);
    ctx.clip();
    stoneWall(ctx, x0, 40, x1 - x0, S - 46, '#968f83');
    rect(ctx, x0, 40, x1 - x0, S, fill);
    ctx.restore();
  }
  // A roof of blue slate.
  const SLATE = '#5a7391';
  poly(ctx, [2, 48, 24, 54, 34, 18, 28, 16], '#6d88a8');
  poly(ctx, [24, 54, S - 24, 54, S - 34, 18, 34, 18], SLATE);
  poly(ctx, [S - 24, 54, S - 2, 48, S - 28, 16, S - 34, 18], '#3d506a');
  for (let k = 1; k < 4; k++) {
    const y = 18 + k * 9;
    const half = 14 + k * 2.5;
    line(ctx, c - half, y, c + half, y, 1, 'rgba(0,0,0,0.2)');
    line(ctx, c - half, y, 28 - k * 6.4, 16 + k * 8, 1, 'rgba(0,0,0,0.14)');
    line(ctx, c + half, y, S - 28 + k * 6.4, 16 + k * 8, 1, 'rgba(0,0,0,0.2)');
    for (let i = -2; i < 3; i++) rect(ctx, c + i * 8 + (k % 2) * 4 - 1, y - 9, 1, 9, 'rgba(0,0,0,0.14)');
  }
  // The great lantern: a room of glass with a gold frame.
  glow(ctx, c, -12, 30, AMBER, 0.8);
  poly(ctx, [c - 18, 22, c + 18, 22, c + 15, 14, c - 15, 14], '#3f4a58');
  trim(ctx, c - 17, 11, 34, 4);
  poly(ctx, [c - 14, 11, c + 14, 11, c + 17, -28, c - 17, -28], '#d8861a');
  poly(ctx, [c - 12, 10, c + 12, 10, c + 14, -27, c - 14, -27], '#ffb938');
  ellipse(ctx, c, -9, 10, 15, '#ffd76a');
  ellipse(ctx, c, -6, 6, 10, '#fff4c4');
  poly(ctx, [c - 3.5, 1, c - 4.4, -7, c, -17, c + 4.4, -7, c + 3.5, 1], '#ffffff');
  for (const d of [-1, -0.33, 0.33, 1]) line(ctx, c + d * 13.6, 11, c + d * 16.6, -28, d % 1 ? 1.6 : 2.6, '#7a4f16');
  line(ctx, c - 15.5, -9, c + 15.5, -9, 1.6, '#7a4f16');
  poly(ctx, [c - 14, 9, c - 10, 9, c - 11, -26, c - 15, -26], 'rgba(255,255,255,0.28)');
  poly(ctx, [c - 21, -27, c, -42, c + 21, -27], '#6d88a8');
  poly(ctx, [c, -42, c + 21, -27, c + 3, -27], '#3d506a');
  trim(ctx, c - 21, -29, 42, 3.5);
  line(ctx, c, -42, c, -48, 2, GOLD_DARK);
  ellipse(ctx, c, -47, 2.6, 2.6, GOLD);
  // The door stands open and warm; banners either side.
  ellipse(ctx, c - 4, S - 26, 9, 9, '#6b4a2a');
  rect(ctx, c - 13, S - 26, 18, 20, '#6b4a2a');
  ellipse(ctx, c - 4, S - 25, 7, 7, '#ffc65a');
  rect(ctx, c - 11, S - 25, 14, 19, '#ffc65a');
  rect(ctx, c - 11, S - 12, 14, 6, '#e39a3c');
  poly(ctx, [c + 3, S - 31, c + 9, S - 27, c + 9, S - 3, c + 3, S - 6], '#4a3018');
  sunBanner(ctx, 27, 52, 10, 26, tc);
  sunBanner(ctx, S - 34, 52, 10, 18, tc);
  sunBanner(ctx, 10, 52, 9, 24, tc);
  // The workbench, with everything a lamp needs.
  rect(ctx, S - 36, S - 17, 35, 4, '#a87c48');
  rect(ctx, S - 36, S - 13.5, 35, 2, '#6b4623');
  for (const x of [S - 34, S - 6]) rect(ctx, x, S - 12, 3, 10, '#6b4623');
  bottle(ctx, S - 30, S - 17, 8, '#ffb52e');
  bottle(ctx, S - 21, S - 17, 10, '#5fb3e6');
  bottle(ctx, S - 12, S - 17, 7, '#e0604a');
  poly(ctx, [S - 8, S - 17, S - 7, S - 23, S - 3, S - 23, S - 2, S - 17], '#b5652f');
  // Oil in barrels.
  for (const [x, y] of [[9, S - 6], [18, S - 3]]) {
    ellipse(ctx, x + 1, y, 6, 2, 'rgba(0,0,0,0.3)');
    rect(ctx, x - 5, y - 12, 10, 12, '#7b5128');
    rect(ctx, x + 2, y - 12, 3, 12, 'rgba(0,0,0,0.25)');
    rect(ctx, x - 5.5, y - 10, 11, 1.6, '#c8902a');
    rect(ctx, x - 5.5, y - 4, 11, 1.6, '#c8902a');
    ellipse(ctx, x, y - 12, 5, 1.8, '#a87c48');
  }
}

function reed(ctx, x, y, h, lean, head = true) {
  line(ctx, x, y, x + lean, y - h, 1.3, '#93a84c');
  line(ctx, x + 1, y, x + lean * 2.2 + 3, y - h * 0.6, 1, '#6f8a3a');
  if (head) line(ctx, x + lean * 0.8, y - h * 0.8, x + lean, y - h, 3, '#7a4a22');
}

function witchHut(ctx, S, tc) {
  // The bog comes first; everything else stands in it.
  ellipse(ctx, S / 2 + 1, S - 17, 47, 16, '#5b4a2b');
  ellipse(ctx, S / 2 + 1, S - 18, 44, 14, '#2f3d1c');
  ellipse(ctx, S / 2 - 6, S - 20, 34, 9, '#3f5424');
  ellipse(ctx, S / 2 - 22, S - 14, 12, 3, '#5f7a34');
  for (const [x, y, r] of [[14, S - 20, 2.4], [58, S - 9, 2], [30, S - 9, 1.6]]) ellipse(ctx, x, y, r, r * 0.8, '#7fa045');
  reed(ctx, 7, S - 14, 32, -2);
  reed(ctx, 12, S - 12, 24, 3);
  reed(ctx, S - 5, S - 20, 34, 2);
  reed(ctx, S - 9, S - 22, 26, -3);
  // Roots hold the hut out of the wet.
  for (const pts of [[24, 54, 14, 66, 20, S - 14], [36, 56, 34, 70, 40, S - 12], [58, 56, 68, 66, 62, S - 20], [68, 50, 82, 60, 80, S - 24]]) {
    stroke(ctx, pts, 7, '#3d2a18');
    stroke(ctx, pts, 3.4, '#6b4a2a');
  }
  ctx.save();
  // Nothing about it is straight.
  ctx.translate(S / 2, 56);
  ctx.rotate(-0.07);
  ctx.translate(-S / 2, -56);
  rect(ctx, 14, 52, 64, 6, '#4f3820');
  rect(ctx, 14, 52, 64, 1.5, '#8a6540');
  poly(ctx, [21, 53, 17, 18, 74, 14, 72, 53], '#7a5a3a');
  for (let k = 1; k < 8; k++) line(ctx, 18 + k * 7, 17, 21 + k * 6.3, 53, 1, 'rgba(0,0,0,0.3)');
  poly(ctx, [56, 16, 74, 14, 72, 53, 58, 53], 'rgba(0,0,0,0.22)');
  // A patched hide by the round door, and an eye of a window.
  ellipse(ctx, 34, 41, 9.5, 12, '#4f3820');
  ellipse(ctx, 34, 42, 7.5, 10.5, '#170f0a');
  ellipse(ctx, 34, 46, 5, 6, 'rgba(126,255,96,0.35)');
  ellipse(ctx, 60, 33, 6.4, 6.4, '#4f3820');
  ellipse(ctx, 60, 33, 4.7, 4.7, '#b4f060');
  line(ctx, 60, 28, 60, 38, 1.4, '#4f3820');
  line(ctx, 55, 33, 65, 33, 1.4, '#4f3820');
  thatch(ctx, tc);
  ctx.restore();
  // Bottles and bundles on strings under the eaves.
  for (const [x, y, l, color] of [[13, 22, 14, '#8dff5a'], [22, 24, 8, '#c98aff'], [79, 14, 16, '#ffb52e'], [87, 13, 9, '#8dff5a']]) {
    line(ctx, x, y, x, y + l, 1, '#d3bd8a');
    ellipse(ctx, x, y + l + 6, 5.6, 6, 'rgba(150,255,110,0.14)');
    rect(ctx, x - 1.2, y + l, 2.4, 3, '#8a5f37');
    ellipse(ctx, x, y + l + 6, 3.2, 3.9, color);
    ellipse(ctx, x - 1.1, y + l + 5, 0.9, 1.2, '#ffffff');
  }
  // The witch's washing.
  clanBanner(ctx, 43, 58, 12, 17, tc);
  cauldron(ctx, 66, 74);
}

// Straw in shaggy layers under a crooked tip, tied down with cloth.
function thatch(ctx, tc) {
  const layer = (y0, y1, x0, x1, x2, x3, color, dark) => {
    const pts = [x0, y0, x1, y0];
    const n = 12;
    for (let k = 0; k <= n; k++) pts.push(x3 - ((x3 - x2) * k) / n, y1 + (k % 2 ? 6 : 0) + hash(k * 7 + y0) * 3);
    poly(ctx, pts, color);
    poly(ctx, [x1, y0, x3, y1 + 2, x3 - (x3 - x2) * 0.3, y1 + 4, x0 + (x1 - x0) * 0.7, y0], dark);
    for (let k = 1; k < 9; k++) line(ctx, x0 + ((x1 - x0) * k) / 9, y0, x2 + ((x3 - x2) * k) / 9, y1 + 2, 1, k % 2 ? 'rgba(255,240,190,0.22)' : 'rgba(60,40,10,0.25)');
  };
  stroke(ctx, [46, -22, 50, -34, 60, -38], 5, '#7a6428');
  layer(2, 20, 20, 72, 5, 91, '#94793a', 'rgba(50,34,8,0.35)');
  layer(-14, 4, 30, 62, 15, 79, '#a98c45', 'rgba(50,34,8,0.32)');
  layer(-28, -12, 41, 53, 26, 68, '#bb9d52', 'rgba(50,34,8,0.3)');
  // Two bands of cloth hold it all down.
  poly(ctx, [25, -9, 69, -11, 71, -4, 23, -2], tc.main);
  poly(ctx, [55, -10.4, 69, -11, 71, -4, 56, -3.4], tc.dark);
  poly(ctx, [12, 13, 84, 10, 87, 18, 9, 21], tc.main);
  poly(ctx, [62, 11, 84, 10, 87, 18, 63, 19], tc.dark);
  poly(ctx, [26, -8, 22, 6, 28, 2, 31, 8, 33, -7], tc.main);
  ellipse(ctx, 29.5, -6, 3, 2.6, tc.light);
}

// The big cauldron out front, standing on a fire.
function cauldron(ctx, x, y) {
  glow(ctx, x, y - 10, 25, GREEN, 0.9);
  ellipse(ctx, x, y + 13, 19, 5, 'rgba(0,0,0,0.35)');
  for (const s of [-1, 1]) line(ctx, x + s * 9, y + 6, x + s * 13, y + 15, 4, '#17191d');
  poly(ctx, [x - 9, y + 14, x - 5, y + 7, x, y + 12, x + 4, y + 6, x + 9, y + 14], '#ff8a2a');
  poly(ctx, [x - 4, y + 14, x, y + 9, x + 4, y + 14], '#ffe07a');
  ellipse(ctx, x, y - 1, 17, 13, '#1c1f24');
  ellipse(ctx, x - 6, y, 6, 8.6, '#3a4048');
  ellipse(ctx, x - 8, y - 1, 2.2, 4.6, '#6d7682');
  ellipse(ctx, x, y - 11, 17.5, 5.6, '#454c56');
  ellipse(ctx, x, y - 11, 14.6, 4.2, '#2d9a26');
  ellipse(ctx, x - 1, y - 10.4, 11.6, 3, '#6cf03f');
  ellipse(ctx, x - 3, y - 10.8, 5, 1.4, '#d4ff9a');
  for (const [dx, dy, r] of [[-7, -13, 2.6], [5, -13.6, 3.2], [0, -17, 1.8], [9, -12, 1.7]]) {
    ellipse(ctx, x + dx, y + dy, r, r, '#8dff5a');
    ellipse(ctx, x + dx - r * 0.3, y + dy - r * 0.3, r * 0.35, r * 0.35, '#f0ffd8');
  }
  // A ladle as long as an oar.
  line(ctx, x + 6, y - 12, x + 17, y - 31, 2.6, '#6b4a2a');
}

export const SANCTUMS = { human: lampHouse, orc: witchHut };

// Their light: where, how far it shines, in which color, and what rises in it.
const SHINES = {
  human: {
    at: [48, -10, 34],
    color: AMBER,
    motes(ctx, gx, gy, time, busy) {
      for (let k = 0; k < (busy ? 6 : 3); k++) {
        const t = (time * 0.4 + hash(k * 7)) % 1;
        const a = k * 2.1 + time * 0.5;
        ellipse(ctx, gx + Math.cos(a) * 20, gy + 10 - t * 34, 1.5, 1.5, `rgba(255,232,150,${Math.sin(Math.PI * t)})`);
      }
    },
  },
  orc: {
    at: [66, 63, 22],
    color: GREEN,
    motes(ctx, gx, gy, time, busy) {
      // Bubbles in the cauldron, and a wisp of green steam.
      for (let k = 0; k < 4; k++) {
        const t = (time * (busy ? 1.4 : 0.8) + k / 4) % 1;
        const d = 1 + 2.6 * Math.sin(Math.PI * t);
        ellipse(ctx, gx - 9 + k * 6, gy - d * 0.5, d, d, `rgba(200,255,140,${0.9 * (1 - t)})`);
      }
      for (let k = 0; k < 4; k++) {
        const t = (time * 0.35 + k / 4) % 1;
        ellipse(ctx, gx + Math.sin(t * 5 + k * 2) * 5, gy - 4 - t * 42, 4 + t * 7, 4 + t * 7, `rgba(140,220,100,${0.34 * (1 - t)})`);
      }
    },
  },
  elf: { at: [48, 52, 30], color: AMBER, motes: risingNotes },
};

/** The light of a casters' hall at (x, y). It is livelier while somebody is in training. */
export function drawShine(ctx, b, x, y, time) {
  const busy = b.queue.length > 0;
  const beat = (0.5 + 0.5 * Math.sin(time * (busy ? 4.4 : 1.7) + b.id)) * (busy ? 1.5 : 1);
  const { at: [gx, gy, r], color, motes } = SHINES[b.faction] || SHINES.human;
  glow(ctx, x + gx, y + gy, r * (1 + 0.12 * beat), color, 0.35 + 0.65 * beat);
  motes(ctx, x + gx, y + gy, time, busy);
}

/** Where a stronghold's beacons burn, in pixels from its corner. */
export const BEACONS = [[17, -31], [111, -31]];
