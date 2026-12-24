// What grows and lies about in bricks, by season. Summer: pines of stacked cone
// pieces and round trees of stacked plates. Winter: the same with a load of
// white on every tier. Wastes: bare trees of bars and round bricks, and
// mushrooms. A tree comes to 200 or 300 triangles, so ends nobody sees are open.

import { BRICK, BRICK_COLORS, PLATE, PITCH, brick, conePiece, merge, part, roundBrick, cyl, stud } from './kit.js';
import * as THREE from 'three';

function pine() {
  return merge([
    roundBrick(3, BRICK_COLORS.reddishBrown, 0, 0, 0, { studs: false }),
    conePiece(0.46, 0.3, BRICK * 1.05, BRICK_COLORS.darkGreen, 0, BRICK, 0, false, 10),
    conePiece(0.36, 0.2, BRICK * 1.05, BRICK_COLORS.darkGreen, 0, BRICK * 2.05, 0, false, 10),
    conePiece(0.24, 0.07, BRICK * 1.1, BRICK_COLORS.green, 0, BRICK * 3.1, 0, true, 10),
  ]);
}

function broadleaf() {
  const tier = (r, y, color, studRing) => {
    const out = [cyl(r, r, PLATE * 2, 10, color, { y: y + PLATE })];
    // A ring of studs on top, as on round plates.
    for (let i = 0; i < studRing; i++) {
      const a = (i / studRing) * Math.PI * 2;
      out.push(stud(color, Math.cos(a) * (r - PITCH * 0.6), y + PLATE * 2, Math.sin(a) * (r - PITCH * 0.6), 6));
    }
    return merge(out);
  };
  return merge([
    roundBrick(3, BRICK_COLORS.reddishBrown, 0, 0, 0, { studs: false }),
    roundBrick(3, BRICK_COLORS.reddishBrown, 0, BRICK, 0, { studs: false }),
    tier(0.42, BRICK * 2, BRICK_COLORS.green, 0),
    tier(0.48, BRICK * 2 + PLATE * 2, BRICK_COLORS.brightGreen, 0),
    tier(0.34, BRICK * 2 + PLATE * 4, BRICK_COLORS.brightGreen, 0),
    tier(0.18, BRICK * 2 + PLATE * 6, BRICK_COLORS.limeGreen, 1),
  ]);
}

function stump() {
  return merge([roundBrick(2, BRICK_COLORS.reddishBrown, 0, 0, 0, { studs: true })]);
}

function rock() {
  return merge([
    brick(3, 2, 3, BRICK_COLORS.lightGrey, 0, 0, 0),
    brick(2, 2, 3, BRICK_COLORS.darkGrey, -0.1, BRICK, 0),
    brick(1, 2, 3, BRICK_COLORS.lightGrey, 0.2, BRICK, 0.1, { ry: 0 }),
  ]);
}

// ---- winter ------------------------------------------------------------------

const SNOW = '#d3dae1';
const SNOW_SHADE = '#b9c7d5';
const BARK = '#5d3d2a';

/** A round piece without its two ends. */
const tube = (rTop, rBottom, h, segs, color, t) => part(new THREE.CylinderGeometry(rTop, rBottom, h, segs, 1, true), color, t);

function snowyPine() {
  const tier = (r, top, h, y, green, snow) => {
    const line = r + (top - r) * 0.5;
    return [tube(line, r, h * 0.5, 10, green, { y: y + h * 0.25 }), conePiece(line + 0.018, top + 0.012, h * 0.5, snow, 0, y + h * 0.5, 0, false, 10)];
  };
  return merge([
    tube(0.094, 0.094, BRICK, 10, BRICK_COLORS.reddishBrown, { y: BRICK / 2 }),
    ...tier(0.47, 0.28, BRICK * 1.05, BRICK, '#1d4a33', SNOW),
    ...tier(0.37, 0.19, BRICK * 1.05, BRICK * 2.05, '#1d4a33', SNOW),
    ...tier(0.25, 0.07, BRICK * 1.1, BRICK * 3.1, '#27593d', SNOW),
    stud(SNOW, 0, BRICK * 4.2, 0, 6),
  ]);
}

/** A round tree whose plates carry smaller white ones. */
function snowyTree() {
  const plate = (r, y, h, color) => cyl(r, r, h, 10, color, { y: y + h / 2 });
  return merge([
    tube(0.094, 0.094, BRICK * 2, 10, BARK, { y: BRICK }),
    plate(0.48, BRICK * 2, PLATE * 2, '#3f6b4c'),
    plate(0.41, BRICK * 2 + PLATE * 2, PLATE, SNOW_SHADE),
    plate(0.37, BRICK * 2 + PLATE * 3, PLATE * 2, '#4d7c57'),
    plate(0.26, BRICK * 2 + PLATE * 5, PLATE, SNOW),
    plate(0.17, BRICK * 2 + PLATE * 6, PLATE * 2, SNOW),
    stud(SNOW, 0, BRICK * 2 + PLATE * 8, 0, 6),
  ]);
}

const snowyStump = () => merge([roundBrick(2, BARK, 0, 0, 0, { studs: false }), roundBrick(1, SNOW, 0, PLATE * 2, 0)]);

const snowyRock = () =>
  merge([
    brick(3, 2, 3, '#8b96a4', 0, 0, 0),
    brick(2, 2, 2, BRICK_COLORS.darkGrey, -0.1, BRICK, 0, { studs: false }),
    brick(2, 2, 1, SNOW, -0.1, BRICK + PLATE * 2, 0),
    brick(1, 2, 1, '#8b96a4', 0.2, BRICK, 0.1, { studs: false }),
    brick(1, 2, 1, SNOW, 0.2, BRICK + PLATE, 0.1),
  ]);

// ---- wastes ------------------------------------------------------------------

const DEAD = '#6a4a36';
const DEAD_LIGHT = '#8a6a50';

/** A bar from (x, y, z), `long` units along a heading and a rise, both angles. */
function bar(x, y, z, heading, rise, long, r, color, end = r * 0.7) {
  const g = tube(end, r, long, 6, color, { y: long / 2 });
  return g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, heading, rise - Math.PI / 2, 'YXZ')).setPosition(x, y, z));
}

/** A bare tree: a trunk of round bricks that don't quite line up, bars for boughs, a few last leaves. */
function bareTree() {
  const out = [];
  [[0, 0, 0, DEAD], [0.035, 1, 0.02, DEAD_LIGHT], [-0.02, 2, 0.03, DEAD], [0.03, 3, -0.02, DEAD_LIGHT]].forEach(([x, k, z, c], i) => out.push(cyl(0.12 - i * 0.012, 0.13 - i * 0.012, BRICK, 8, c, { x, y: BRICK * (k + 0.5), z })));
  const boughs = [[2.1, 0.2, 0.62, 0.42], [2.9, 1.7, 0.7, 0.46], [2.6, 3.3, 0.5, 0.44], [3.5, 4.5, 0.85, 0.4], [3.8, 5.7, 1.0, 0.36]];
  boughs.forEach(([k, heading, rise, long], i) => {
    const y = BRICK * k;
    out.push(bar(0, y, 0, heading, rise, long, 0.055, i % 2 ? DEAD : DEAD_LIGHT, 0.045));
    // Each ends in a bar that points up, two of them with a round plate on it.
    const d = Math.cos(rise) * (long - 0.02);
    const [x, up, z] = [Math.cos(heading) * d, y + Math.sin(rise) * (long - 0.02), -Math.sin(heading) * d];
    out.push(bar(x, up, z, heading + 0.7, 1.25, 0.26, 0.045, DEAD_LIGHT, 0.022));
    if (i % 2) out.push(cyl(0.17, 0.17, PLATE * 0.8, 8, i === 1 ? '#a0713a' : '#8a8248', { x: x * 1.05, y: up + 0.24, z: z * 1.05 }));
  });
  return merge(out);
}

/** A mushroom: round bricks for a stem, a dish and two cones for a cap. */
function mushroom() {
  const spots = [[0.33, 0.4], [0.35, 2.3], [0.33, 4.4]].map(([r, a]) => stud('#dccb9c', Math.cos(a) * r, BRICK * 3.62, Math.sin(a) * r, 6));
  return merge([
    tube(0.12, 0.14, BRICK * 1.5, 8, '#cdb78c', { y: BRICK * 0.75 }),
    tube(0.12, 0.12, BRICK * 1.5, 8, '#bda678', { y: BRICK * 2.25 }),
    conePiece(0.3, 0.5, PLATE, '#a08a66', 0, BRICK * 2.6, 0, false, 10),
    tube(0.5, 0.5, PLATE, 10, '#5d7f78', { y: BRICK * 2.6 + PLATE * 1.5 }),
    conePiece(0.5, 0.3, PLATE * 2, '#6f9088', 0, BRICK * 2.6 + PLATE * 2, 0, false, 10),
    conePiece(0.29, 0.12, PLATE * 1.4, '#7f9f94', 0, BRICK * 2.6 + PLATE * 4, 0, false, 10),
    stud('#dccb9c', 0, BRICK * 2.6 + PLATE * 5.4, 0, 6),
    ...spots,
  ]);
}

const deadStump = () => merge([roundBrick(2, DEAD, 0, 0, 0), bar(0.06, 0.05, 0.04, 0.6, 0.1, 0.2, 0.04, DEAD_LIGHT)]);

const basalt = () =>
  merge([
    brick(3, 2, 3, '#4c4a50', 0, 0, 0),
    brick(2, 2, 3, '#3a383e', -0.1, BRICK, 0),
    brick(1, 2, 3, '#5b585e', 0.2, BRICK, 0.1),
    roundBrick(3, '#3a383e', -0.2, BRICK * 2, 0.0),
  ]);

/** What foliage.js plants: two kinds of tree, a stump, and rocks. */
export const brickShapes = (season) =>
  ({
    summer: () => ({ trees: [pine(), broadleaf()], stump: stump(), rocks: [rock()] }),
    winter: () => ({ trees: [snowyPine(), snowyTree()], stump: snowyStump(), rocks: [snowyRock()] }),
    wastes: () => ({ trees: [bareTree(), mushroom()], stump: deadStump(), rocks: [basalt()] }),
  })[season]();
