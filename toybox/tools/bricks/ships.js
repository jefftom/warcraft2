// Ships for the brick style, each on a moulded hull about a tile and a half
// long. Model origin is the waterline amidships and the bow points to +Z.
// A model is { hull, load, moving, guns, funnels, size }: `load` shows while
// the ship carries something, `moving` is what turns or rows as it sails. One
// with necks and wings is all joints instead (see rigged.js): { rig, pose, load,
// glow, size }, where `pose` moves the joints and `glow` shines.

import * as THREE from 'three';
import { teamColors } from '../../../src/three/palette.js';
import { approach, readiness, smooth } from '../../../src/three/unit-kit.js';
import { BRICK, BRICK_COLORS as C, PLATE, brick, cyl, merge, part, rbox, roundBrick, slope, sphere, torus } from './kit.js';
import { ELF_SHIPS } from './elf-ships.js';
import { assemble } from './rigged.js';
import { IRON, barrel, course, crate, deckStuds, gun, horn, mast, mate, pennant, rim, sail, sideShield } from './shipkit.js';

const lantern = (x, y, z) => merge([cyl(0.03, 0.03, 0.06, 8, C.yellow, { x, y, z }), cyl(0.012, 0.038, 0.03, 8, C.black, { x, y: y + 0.045, z })]);

/** Several courses, each { L, W, h, color }, stacked from y up. Returns the top. */
function stack(out, y, opts, courses) {
  for (const { L, W, h, color, ...own } of courses) {
    out.push(course(L, W, h, y, color, { ...opts, ...own }));
    y += h;
  }
  return y;
}

// ---- humans -----------------------------------------------------------------

function frigate(tc) {
  const g = [];
  const o = { bow: 0.46, transom: 0.74 };
  let y = stack(g, -0.05, o, [
    { L: 1.4, W: 0.46, h: 0.1, color: C.brown },
    { L: 1.48, W: 0.54, h: 0.08, color: C.reddishBrown },
    { L: 1.54, W: 0.58, h: 0.09, color: tc.main },
    { L: 1.56, W: 0.6, h: 0.03, color: C.yellow },
  ]);
  g.push(course(1.5, 0.54, 0.02, y, C.tan, o), rim(1.6, 0.62, 0.09, y, C.reddishBrown, o));
  g.push(...deckStuds(1.5, 0.5, y + 0.02, C.tan, o, (x, z) => z < -0.36));
  // Quarterdeck with a lit stern gallery.
  g.push(brick(2, 2, 3, C.reddishBrown, 0, y, -0.56, { studs: false }), brick(2, 2, 1, tc.main, 0, y + BRICK, -0.56));
  g.push(rbox(0.32, 0.1, 0.02, C.yellow, { y: y + 0.13, z: -0.765 }, 0.004), rbox(0.44, 0.03, 0.03, C.yellow, { y: y + 0.21, z: -0.76 }, 0.004));
  for (const x of [-0.055, 0.055]) g.push(rbox(0.02, 0.1, 0.03, C.reddishBrown, { x, y: y + 0.13, z: -0.765 }, 0.004));
  g.push(lantern(0, y + 0.42, -0.72));
  // Two masts of white sails with a band in team colour.
  g.push(mast(1.04, -0.12, y), mast(0.84, 0.32, y));
  g.push(sail(0.74, 0.56, [C.white, tc.main, C.white, C.white], { y: y + 0.92, z: -0.09 }), sail(0.56, 0.44, [C.white, tc.main, C.white], { y: y + 0.74, z: 0.35 }));
  g.push(pennant(tc, y + 1.06, -0.12, 1.1), pennant(tc, y + 0.86, 0.32, 0.8));
  g.push(cyl(0.012, 0.024, 0.46, 8, C.reddishBrown, { y: y + 0.13, z: 0.9, rx: Math.PI / 2 - 0.35 }));
  for (const side of [-1, 1]) for (const z of [-0.26, -0.02, 0.22]) g.push(gun(side, 0.28, y - 0.075, z));
  g.push(mate(0.1, y + 0.02, 0.12, { shirt: tc.main, hat: C.white }), mate(0, y + BRICK + PLATE, -0.56, { shirt: tc.dark, hat: C.black }));
  return { hull: merge(g), guns: [-0.26, -0.02, 0.22].map((z) => [0.42, y - 0.06, z]), size: [1.7, 0.62, 1.4] };
}

function shipOfTheLine(tc) {
  const g = [];
  const o = { bow: 0.38, transom: 0.8 };
  let y = stack(g, -0.05, o, [
    { L: 1.74, W: 0.62, h: 0.1, color: C.brown },
    { L: 1.84, W: 0.72, h: 0.08, color: C.reddishBrown },
    { L: 1.9, W: 0.78, h: 0.1, color: C.yellow },
    { L: 1.92, W: 0.8, h: 0.05, color: C.reddishBrown },
    { L: 1.94, W: 0.8, h: 0.1, color: C.yellow },
    { L: 1.96, W: 0.82, h: 0.06, color: tc.main },
  ]);
  const deck = y;
  g.push(course(1.88, 0.76, 0.02, y, C.tan, o), rim(2.0, 0.84, 0.09, y, C.reddishBrown, o));
  g.push(...deckStuds(1.86, 0.62, y + 0.02, C.tan, o, (x, z) => z < -0.4));
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) g.push(gun(side, 0.385, 0.18, -0.62 + i * 0.27, 0.032, 0.12));
    for (let i = 0; i < 4; i++) g.push(gun(side, 0.395, 0.33, -0.5 + i * 0.27, 0.028, 0.11));
  }
  // Stern castle in two steps, windows across the back, three lanterns.
  g.push(brick(3, 3, 3, C.reddishBrown, 0, y, -0.66, { studs: false }), brick(3, 3, 1, tc.main, 0, y + BRICK, -0.66), brick(3, 1, 2, C.reddishBrown, 0, y + BRICK + PLATE, -0.86, { studs: false }), brick(3, 1, 1, tc.dark, 0, y + 2 * BRICK, -0.86));
  for (const yy of [y - 0.12, y + 0.12, y + 0.4]) {
    for (const x of [-0.18, 0, 0.18]) g.push(rbox(0.12, 0.1, 0.02, C.transClear, { x, y: yy, z: -0.975 }, 0.004), rbox(0.15, 0.13, 0.014, C.yellow, { x, y: yy, z: -0.97 }, 0.004));
  }
  for (const x of [-0.22, 0, 0.22]) g.push(lantern(x, y + 2 * BRICK + 0.14, -0.88));
  // Three masts; the middle one carries two sails.
  g.push(mast(1.5, -0.06, y, 0, C.reddishBrown, 0.036), mast(1.2, 0.46, y, 0, C.reddishBrown, 0.03), mast(1.0, -0.5, y + 0.2, 0, C.reddishBrown, 0.03));
  g.push(
    sail(1.02, 0.58, [C.white, C.white, tc.main, C.white], { y: y + 0.86, z: -0.02, belly: 0.15 }),
    sail(0.72, 0.42, [C.white, tc.main, C.white], { y: y + 1.36, z: -0.02, belly: 0.11 }),
    sail(0.82, 0.48, [C.white, tc.main, C.white], { y: y + 0.76, z: 0.5, belly: 0.13 }),
    sail(0.58, 0.32, [C.white, C.white], { y: y + 1.12, z: 0.5, belly: 0.09 }),
    sail(0.66, 0.4, [tc.main, C.white], { y: y + 1.08, z: -0.47, belly: 0.09 }),
  );
  g.push(pennant(tc, y + 1.54, -0.06, 1.4), pennant(tc, y + 1.22, 0.46, 1.1), pennant(tc, y + 1.22, -0.5, 1.1));
  g.push(cyl(0.012, 0.03, 0.56, 8, C.reddishBrown, { y: y + 0.14, z: 1.1, rx: Math.PI / 2 - 0.4 }));
  // A golden figurehead under the bowsprit.
  g.push(sphere(0.05, C.yellow, { y: y - 0.02, z: 0.98 }, 10, 8), cyl(0.03, 0.055, 0.16, 8, C.yellow, { y: y - 0.12, z: 0.95, rx: 0.4 }));
  g.push(mate(0.16, y + 0.02, 0.2, { shirt: C.white, hat: tc.main }), mate(-0.14, y + 0.02, 0.28, { shirt: tc.main, hat: C.white }), mate(0, y + BRICK + PLATE, -0.6, { shirt: tc.main, hat: C.black, s: 1.1 }));
  return { hull: merge(g), guns: [-0.5, -0.2, 0.1, 0.4].map((z) => [0.54, 0.28, z]), size: [2.1, 0.84, deck + 1.5] };
}

function ferry(tc) {
  const g = [];
  const o = { bow: 0.2, stern: 0.08, transom: 0.9 };
  const y = stack(g, -0.05, o, [
    { L: 1.42, W: 0.68, h: 0.1, color: C.darkTan },
    { L: 1.5, W: 0.76, h: 0.09, color: tc.main },
    { L: 1.52, W: 0.78, h: 0.03, color: C.white },
  ]);
  g.push(course(1.46, 0.72, 0.02, y, C.tan, o), rim(1.54, 0.8, 0.12, y, C.white, o, 0.05), rim(1.55, 0.81, 0.03, y + 0.12, tc.main, o, 0.06));
  g.push(...deckStuds(1.4, 0.62, y + 0.02, C.tan, o, (x, z) => z < -0.36));
  // Landing ramp over the bow.
  g.push(rbox(0.36, 0.03, 0.34, C.reddishBrown, { y: y + 0.17, z: 0.82, rx: -0.55 }, 0.008));
  for (const k of [-0.1, 0, 0.1]) g.push(rbox(0.34, 0.02, 0.03, C.tan, { y: y + 0.19 - k * 0.6, z: 0.82 + k, rx: -0.55 }, 0.004));
  // Wheelhouse, a stubby mast and a pair of round bumpers a side.
  g.push(brick(2, 1, 3, C.white, 0, y, -0.58, { studs: false }), rbox(0.3, 0.1, 0.02, C.transClear, { y: y + 0.16, z: -0.475 }, 0.004), slope(3, 2, tc.main, 0, y + BRICK, -0.56, 0), rbox(0.6, 0.02, 0.02, C.yellow, { y: y + BRICK + 0.02, z: -0.35 }, 0.004));
  g.push(mast(0.96, -0.4, y), sail(0.7, 0.36, [tc.main, C.white, tc.main], { y: y + 0.88, z: -0.37, belly: 0.1 }), pennant(tc, y + 0.98, -0.4, 0.9));
  for (const side of [-1, 1]) for (const z of [-0.3, 0.2]) g.push(torus(0.07, 0.028, C.black, { x: side * 0.41, y: 0.08, z, ry: Math.PI / 2 }));
  g.push(mate(0.24, y + 0.02, -0.32, { shirt: C.white, hat: tc.dark }));
  const load = merge([
    ...[[-0.2, 0.36], [0.02, 0.4], [0.21, 0.32], [-0.08, 0.16]].map(([x, z], i) => mate(x, y + 0.02, z, { shirt: i % 2 ? C.lightGrey : tc.main, hat: C.lightGrey, s: 1.25 })),
    crate(0.2, y + 0.02, 0.06, 0.19, C.tan, C.reddishBrown, 0.2),
    crate(-0.22, y + 0.02, -0.08, 0.17, C.sand, C.reddishBrown, -0.3),
    barrel(0.02, y + 0.02, -0.12, { color: C.reddishBrown, lid: C.tan }),
  ]);
  return { hull: merge(g), load, size: [1.6, 0.8, 1.15] };
}

// A paddle wheel pair on one axle, spun about X.
function paddles(x, r, color, hub) {
  const geos = [cyl(0.03, 0.03, x * 2 + 0.1, 8, C.darkGrey, { rz: Math.PI / 2 })];
  for (const side of [-1, 1]) {
    geos.push(torus(r * 0.8, 0.016, hub, { x: side * x, ry: Math.PI / 2 }));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      geos.push(rbox(0.12, 0.02, 0.1, color, { x: side * x, y: Math.cos(a) * r * 0.86, z: Math.sin(a) * r * 0.86, rx: a + Math.PI / 2 }, 0.005));
    }
  }
  return merge(geos);
}

function tanker(tc) {
  const g = [];
  const o = { bow: 0.34, transom: 0.8 };
  const y = stack(g, -0.05, o, [
    { L: 1.38, W: 0.5, h: 0.1, color: C.darkRed },
    { L: 1.46, W: 0.58, h: 0.12, color: C.darkGrey },
    { L: 1.5, W: 0.62, h: 0.05, color: C.white },
  ]);
  g.push(course(1.44, 0.56, 0.02, y, C.lightGrey, o), rim(1.52, 0.64, 0.07, y, tc.main, o));
  g.push(...deckStuds(1.4, 0.5, y + 0.02, C.lightGrey, o, (x, z) => z < 0.16));
  // Bridge, a tall funnel with a team band, and the big oil hatch.
  g.push(brick(2, 2, 3, C.white, 0, y, -0.52, { studs: false }), rbox(0.34, 0.1, 0.02, C.black, { y: y + 0.15, z: -0.315 }, 0.004), brick(3, 2, 1, tc.main, 0, y + BRICK, -0.52));
  g.push(cyl(0.1, 0.115, 0.5, 16, C.black, { y: y + 0.25, z: -0.16 }), cyl(0.113, 0.116, 0.12, 16, tc.main, { y: y + 0.34, z: -0.16 }), cyl(0.12, 0.12, 0.03, 16, C.lightGrey, { y: y + 0.5, z: -0.16 }), cyl(0.085, 0.085, 0.02, 14, '#050505', { y: y + 0.508, z: -0.16 }));
  // Paddle boxes: half drums over each wheel.
  for (const side of [-1, 1]) {
    g.push(part(new THREE.CylinderGeometry(0.235, 0.235, 0.15, 16, 1, false, -Math.PI / 2, Math.PI), C.white, { x: side * 0.375, y: 0.13, z: -0.1, rz: Math.PI / 2 }));
    g.push(part(new THREE.CylinderGeometry(0.15, 0.15, 0.16, 14, 1, false, -Math.PI / 2, Math.PI), tc.main, { x: side * 0.375, y: 0.13, z: -0.1, rz: Math.PI / 2 }));
  }
  g.push(cyl(0.02, 0.026, 0.62, 8, C.yellow, { y: y + 0.3, z: 0.14 }), cyl(0.014, 0.014, 0.48, 8, C.yellow, { y: y + 0.52, z: 0.32, rx: Math.PI / 2 - 0.4 }), cyl(0.004, 0.004, 0.24, 4, C.black, { y: y + 0.5, z: 0.53 }), pennant(tc, y + 0.68, 0.14, 0.8));
  g.push(mate(0.16, y + 0.02, 0.16, { shirt: C.orange, hat: tc.main }));
  const load = merge([
    ...[[-0.14, 0.28], [0.06, 0.3], [-0.1, 0.5], [0.1, 0.49]].map(([x, z]) => barrel(x, y + 0.02, z, { r: 0.09, h: 0.2, hoop: tc.light, lid: C.darkGrey })),
    barrel(-0.01, y + 0.22, 0.4, { r: 0.09, h: 0.2, hoop: tc.light, lid: C.darkGrey }),
  ]);
  return { hull: merge(g), load, moving: { geometry: paddles(0.375, 0.22, C.reddishBrown, C.yellow), at: [0, 0.1, -0.1], kind: 'paddle' }, funnels: [[0, y + 0.55, -0.16]], size: [1.55, 0.84, 1.0] };
}

// ---- orcs --------------------------------------------------------------------

function longship(tc) {
  const g = [];
  const o = { bow: 0.44, stern: 0.4, transom: 0.12 };
  const y = stack(g, -0.05, o, [
    { L: 1.36, W: 0.38, h: 0.1, color: C.brown },
    { L: 1.5, W: 0.48, h: 0.08, color: C.reddishBrown },
    { L: 1.58, W: 0.54, h: 0.07, color: C.brown },
  ]);
  g.push(course(1.44, 0.44, 0.02, y, C.darkTan, o), rim(1.64, 0.57, 0.08, y, C.reddishBrown, o));
  g.push(...deckStuds(1.3, 0.4, y + 0.02, C.darkTan, o));
  // Beast's head on a curved neck, and a curled tail.
  g.push(
    rbox(0.13, 0.26, 0.16, C.brown, { y: y + 0.08, z: 0.76, rx: 0.5 }, 0.03),
    rbox(0.12, 0.26, 0.14, C.brown, { y: y + 0.28, z: 0.85, rx: 0.15 }, 0.03),
    rbox(0.16, 0.15, 0.24, tc.main, { y: y + 0.44, z: 0.92, rx: 0.12 }, 0.035),
    rbox(0.13, 0.05, 0.2, C.black, { y: y + 0.385, z: 0.99, rx: 0.3 }, 0.015),
    rbox(0.12, 0.05, 0.2, tc.dark, { y: y + 0.34, z: 0.98, rx: 0.42 }, 0.015),
  );
  for (const side of [-1, 1]) {
    g.push(sphere(0.026, C.yellow, { x: side * 0.078, y: y + 0.48, z: 0.95 }, 8, 6), horn(side * 0.06, y + 0.5, 0.86, 0.26, { rx: -0.7, rz: -side * 0.5, bend: side * 0.2, bendX: 0.35 }));
    for (const z of [1.0, 1.06]) g.push(cyl(0.002, 0.014, 0.05, 6, C.bone, { x: side * 0.045, y: y + 0.395, z }));
  }
  g.push(rbox(0.1, 0.26, 0.12, C.brown, { y: y + 0.1, z: -0.78, rx: -0.45 }, 0.03), rbox(0.09, 0.2, 0.1, tc.main, { y: y + 0.28, z: -0.86, rx: -0.1 }, 0.03), torus(0.07, 0.034, tc.main, { y: y + 0.4, z: -0.8, ry: Math.PI / 2 }, Math.PI * 1.5));
  // One great striped sail with a skull on it.
  g.push(mast(1.0, -0.08, y, 0, C.brown, 0.034), sail(0.92, 0.6, [tc.main, C.bone, tc.main, C.bone], { y: y + 0.92, z: -0.04, belly: 0.17, yard: C.brown }));
  g.push(sphere(0.09, C.black, { y: y + 0.64, z: 0.125, sz: 0.4, sx: 1.05 }, 12, 8), pennant(tc, y + 1.02, -0.08, 1));
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) g.push(sideShield(side, 0.29 - Math.abs(i - 1.8) * 0.012, y + 0.05, -0.42 + i * 0.2, i % 2 ? C.bone : tc.main, i % 2 ? tc.main : C.steel, 0.088));
  // The bow gun.
  g.push(brick(1, 1, 1, C.black, 0, y + 0.02, 0.42, { studs: false }), cyl(0.05, 0.062, 0.3, 12, C.black, { y: y + 0.16, z: 0.48, rx: Math.PI / 2 - 0.25 }), cyl(0.062, 0.058, 0.05, 12, C.darkGrey, { y: y + 0.195, z: 0.61, rx: Math.PI / 2 - 0.25 }));
  g.push(mate(0, y + 0.02, 0.2, { shirt: tc.main, hat: C.darkGrey, orc: true }), mate(0, y + 0.02, -0.5, { shirt: C.brown, hat: tc.main, orc: true }));
  const oars = [];
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) oars.push(cyl(0.011, 0.011, 0.46, 6, C.tan, { x: side * 0.4, y: -0.06, z: i * 0.2, rz: side * 1.05 }), rbox(0.03, 0.12, 0.05, C.tan, { x: side * 0.58, y: -0.165, z: i * 0.2, rz: side * 1.05 }, 0.006));
  return { hull: merge(g), moving: { geometry: merge(oars), at: [0, y + 0.04, -0.34], kind: 'oars' }, guns: [[0, y + 0.24, 0.72]], bowGun: true, size: [1.8, 0.6, 1.25] };
}

function ironjaw(tc) {
  const g = [];
  const o = { bow: 0.3, transom: 0.86, stern: 0.1 };
  const steel = '#6a7074';
  const y = stack(g, -0.05, o, [
    { L: 1.66, W: 0.72, h: 0.12, color: C.black },
    { L: 1.76, W: 0.82, h: 0.1, color: IRON },
    { L: 1.8, W: 0.86, h: 0.05, color: tc.main },
    { L: 1.78, W: 0.84, h: 0.1, color: IRON },
  ]);
  g.push(course(1.7, 0.78, 0.03, y, steel, o));
  g.push(...deckStuds(1.66, 0.7, y + 0.03, steel, o, (x, z) => z < 0.3 && z > -0.76 && Math.abs(x) < 0.36));
  // Rivets along the plates.
  for (const side of [-1, 1]) for (let i = 0; i < 7; i++) g.push(sphere(0.02, C.steel, { x: side * 0.425, y: 0.1, z: -0.78 + i * 0.18 }, 6, 5), sphere(0.02, C.steel, { x: side * 0.42, y: 0.28, z: -0.78 + i * 0.18 }, 6, 5));
  // A casemate of sloped armour with gun ports.
  g.push(slope(5, 1, IRON, -0.26, y + 0.03, -0.22, -Math.PI / 2, { studs: false }), slope(5, 1, IRON, 0.26, y + 0.03, -0.22, Math.PI / 2, { studs: false }), slope(2, 1, IRON, 0, y + 0.03, 0.34, 0, { studs: false }));
  g.push(brick(2, 5, 3, IRON, 0, y + 0.03, -0.22, { studs: false }), brick(3, 5, 1, tc.main, 0, y + 0.03 + BRICK, -0.24));
  for (const side of [-1, 1]) for (const z of [-0.56, -0.24, 0.08]) g.push(gun(side, 0.32, y + 0.12, z, 0.04, 0.18));
  // The turret with two heavy guns.
  const t = y + 0.03 + BRICK + PLATE;
  g.push(cyl(0.21, 0.23, 0.17, 18, steel, { y: t + 0.085, z: -0.04 }), cyl(0.225, 0.225, 0.03, 18, C.black, { y: t + 0.17, z: -0.04 }), roundBrick(1, tc.main, 0, t + 0.185, -0.08));
  for (const x of [-0.085, 0.085]) g.push(cyl(0.045, 0.055, 0.42, 12, C.black, { x, y: t + 0.12, z: 0.28, rx: Math.PI / 2 - 0.12 }), cyl(0.062, 0.056, 0.06, 12, C.darkGrey, { x, y: t + 0.145, z: 0.49, rx: Math.PI / 2 - 0.12 }));
  // Two crooked funnels at the back.
  for (const x of [-0.14, 0.14]) g.push(cyl(0.075, 0.09, 0.42, 14, C.black, { x, y: t + 0.2, z: -0.56, rz: -x * 0.9 }), cyl(0.09, 0.09, 0.07, 14, tc.main, { x: x * 1.12, y: t + 0.26, z: -0.56, rz: -x * 0.9 }), cyl(0.1, 0.085, 0.05, 14, C.darkGrey, { x: x * 1.4, y: t + 0.42, z: -0.56, rz: -x * 0.9 }));
  // The jaw: an iron muzzle over a toothed ram, with a mean pair of eyes.
  g.push(rbox(0.56, 0.17, 0.42, IRON, { y: y + 0.08, z: 0.86, rx: 0.12 }, 0.05), rbox(0.46, 0.1, 0.1, steel, { y: y + 0.15, z: 1.03, rx: 0.12 }, 0.03), rbox(0.6, 0.1, 0.56, steel, { y: 0.03, z: 0.9, rx: -0.1 }, 0.04), rbox(0.48, 0.14, 0.36, '#8c1a14', { y: 0.16, z: 0.84 }, 0.02));
  for (const x of [-0.21, -0.105, 0, 0.105, 0.21]) g.push(cyl(0.04, 0.002, 0.13, 8, C.bone, { x, y: y - 0.05, z: 1.05 }));
  for (const x of [-0.16, -0.053, 0.053, 0.16]) g.push(cyl(0.002, 0.04, 0.13, 8, C.bone, { x, y: 0.15, z: 1.13 }));
  for (const side of [-1, 1]) {
    for (const z of [0.72, 0.86, 1.0]) g.push(cyl(0.002, 0.035, 0.12, 8, C.bone, { x: side * 0.27, y: 0.14, z }));
    g.push(sphere(0.055, C.orange, { x: side * 0.17, y: y + 0.19, z: 0.95 }, 10, 8), sphere(0.024, C.black, { x: side * 0.17, y: y + 0.205, z: 0.998 }, 8, 6), rbox(0.17, 0.045, 0.1, IRON, { x: side * 0.17, y: y + 0.255, z: 0.96, rz: side * 0.4, rx: 0.2 }, 0.012));
    g.push(horn(side * 0.26, y + 0.12, 0.74, 0.42, { rz: -side * 1.1, bend: side * 0.42, rx: 0.25, thick: 0.13 }));
  }
  g.push(cyl(0.016, 0.02, 0.7, 8, C.darkGrey, { y: y + 0.4, z: -0.86 }), rbox(0.03, 0.24, 0.36, tc.main, { y: y + 0.62, z: -1.05, rx: 0.08 }, 0.008), rbox(0.034, 0.06, 0.36, tc.light, { y: y + 0.62, z: -1.05, rx: 0.08 }, 0.006), horn(0, y + 0.74, -0.86, 0.14, { rx: 0.2 }));
  g.push(mate(0.26, y + 0.03, 0.42, { shirt: tc.main, hat: C.darkGrey, orc: true, s: 1.1 }), mate(-0.26, y + 0.03, -0.78, { shirt: C.brown, hat: tc.main, orc: true }));
  return { hull: merge(g), guns: [[-0.09, t + 0.18, 0.62], [0.09, t + 0.18, 0.62]], bowGun: true, funnels: [[-0.2, t + 0.46, -0.56], [0.2, t + 0.46, -0.56]], size: [2.1, 0.88, 1.2] };
}

function log(x, y, z, len, r, color, alongX = false) {
  const t = alongX ? { x, y, z, rz: Math.PI / 2 } : { x, y, z, rx: Math.PI / 2 };
  return merge([cyl(r, r, len, 10, color, t), cyl(r * 0.76, r * 0.76, len + 0.012, 10, C.tan, t)]);
}

function warRaft(tc) {
  const g = [];
  for (let i = 0; i < 6; i++) g.push(log((i - 2.5) * 0.135, 0.035, (i % 2) * 0.05 - 0.02, 1.4 - Math.abs(i - 2.5) * 0.06, 0.068, i % 2 ? C.brown : C.reddishBrown));
  for (const z of [-0.5, 0.02, 0.5]) g.push(log(0, 0.13, z, 0.86, 0.034, C.darkTan, true));
  const y = 0.12;
  g.push(brick(3, 5, 1, C.darkTan, 0, y, 0.06));
  // Stake walls hung with shields, open at the front.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const h = 0.24 + ((i * 7) % 3) * 0.03;
      g.push(cyl(0.042, 0.042, h, 8, i % 2 ? C.brown : C.reddishBrown, { x: side * 0.385, y: y + h / 2, z: -0.5 + i * 0.15 }), cyl(0.002, 0.042, 0.07, 8, C.tan, { x: side * 0.385, y: y + h + 0.035, z: -0.5 + i * 0.15 }));
    }
    for (const z of [-0.34, -0.04, 0.26]) g.push(sideShield(side, 0.44, y + 0.13, z, z === -0.04 ? C.bone : tc.main, z === -0.04 ? tc.main : C.steel, 0.1));
    g.push(horn(side * 0.3, 0.08, 0.68, 0.5, { rx: 0.95, rz: -side * 0.3, bendX: -0.4, bend: side * 0.1, thick: 0.13 }));
  }
  g.push(mast(1.0, -0.3, y, 0, C.brown, 0.036), sail(0.96, 0.5, [tc.main, tc.main, tc.dark, tc.main], { y: y + 0.92, z: -0.26, belly: 0.16, yard: C.brown, taper: 1 }));
  g.push(sphere(0.095, C.bone, { y: y + 0.68, z: -0.105, sz: 0.5 }, 12, 8), rbox(0.1, 0.06, 0.05, C.bone, { y: y + 0.59, z: -0.1 }, 0.01), sphere(0.026, C.black, { x: -0.035, y: y + 0.685, z: -0.06 }, 6, 5), sphere(0.026, C.black, { x: 0.035, y: y + 0.685, z: -0.06 }, 6, 5), horn(-0.46, y + 0.92, -0.3, 0.2, { rz: 0.9, bend: -0.4 }), horn(0.46, y + 0.92, -0.3, 0.2, { rz: -0.9, bend: 0.4 }));
  g.push(cyl(0.016, 0.016, 0.6, 8, C.tan, { x: 0.16, y: y + 0.14, z: -0.72, rx: 0.9 }), mate(0.1, y + PLATE, -0.5, { shirt: C.brown, hat: tc.main, orc: true }));
  const load = merge([
    ...[[-0.2, 0.42], [0.05, 0.46], [0.2, 0.26], [-0.08, 0.2]].map(([x, z], i) => mate(x, y + PLATE, z, { shirt: i % 2 ? C.brown : tc.main, hat: C.darkGrey, orc: true, s: 1.3 })),
    crate(-0.2, y + PLATE, -0.02, 0.17, C.darkTan, C.brown, 0.3),
    barrel(0.16, y + PLATE, 0.0, { color: C.brown, lid: C.tan }),
  ]);
  return { hull: merge(g), load, size: [1.6, 0.9, 1.15] };
}

function tarBarge(tc) {
  const g = [];
  const o = { bow: 0.26, transom: 0.82, stern: 0.12 };
  const y = stack(g, -0.05, o, [
    { L: 1.36, W: 0.56, h: 0.11, color: C.black },
    { L: 1.44, W: 0.66, h: 0.1, color: C.brown },
  ]);
  g.push(course(1.42, 0.62, 0.02, y, C.darkTan, o));
  for (const side of [-1, 1]) g.push(log(side * 0.33, y + 0.02, -0.1, 1.06, 0.06, C.reddishBrown), horn(side * 0.24, y, 0.62, 0.4, { rx: 0.8, rz: -side * 0.45, bendX: -0.4, thick: 0.13 }), sideShield(side, 0.4, y + 0.02, 0.1, tc.main, C.steel, 0.095), sideShield(side, 0.4, y + 0.02, -0.4, tc.main, C.steel, 0.095));
  g.push(...deckStuds(1.36, 0.5, y + 0.02, C.darkTan, o, (x, z) => z < 0.2));
  // A hide roof on poles over the helm, in team colour.
  for (const side of [-1, 1]) for (const z of [-0.62, -0.34]) g.push(cyl(0.022, 0.022, 0.36, 8, C.brown, { x: side * 0.2, y: y + 0.18, z }));
  g.push(slope(3, 2, tc.main, 0, y + 0.34, -0.28, 0, { studs: false }), slope(3, 2, tc.dark, 0, y + 0.34, -0.66, Math.PI, { studs: false }), rbox(0.6, 0.05, 0.06, C.bone, { y: y + 0.6, z: -0.47 }, 0.015));
  // The tar pot, still hot, and a chimney of odd round bricks.
  g.push(cyl(0.18, 0.14, 0.2, 16, C.black, { y: y + 0.13, z: 0.02 }), torus(0.18, 0.024, C.darkGrey, { y: y + 0.23, z: 0.02, rx: Math.PI / 2 }), cyl(0.16, 0.16, 0.02, 16, '#0b0b10', { y: y + 0.22, z: 0.02 }), sphere(0.045, '#17171f', { x: 0.05, y: y + 0.23, z: 0.05 }, 10, 6), rbox(0.24, 0.05, 0.24, C.orange, { y: y + 0.04, z: 0.02 }, 0.01));
  for (let k = 0; k < 4; k++) g.push(cyl(0.07, 0.075, 0.13, 12, k % 2 ? C.darkGrey : C.black, { x: -0.22 + (k % 2) * 0.025, y: y + 0.08 + k * 0.13, z: -0.14 }));
  g.push(cyl(0.09, 0.07, 0.05, 12, C.darkGrey, { x: -0.2, y: y + 0.55, z: -0.14 }), pennant(tc, y + 0.98, -0.47, 1), cyl(0.014, 0.018, 0.42, 8, C.brown, { y: y + 0.78, z: -0.47 }));
  g.push(mate(0.24, y + 0.02, -0.12, { shirt: C.darkTan, hat: tc.main, orc: true, s: 1.1 }));
  const load = merge([
    ...[[-0.15, 0.32], [0.08, 0.34], [-0.05, 0.52]].map(([x, z]) => barrel(x, y + 0.02, z, { r: 0.095, h: 0.2, color: C.black, hoop: C.bone, lid: C.reddishBrown })),
    barrel(-0.03, y + 0.22, 0.4, { r: 0.095, h: 0.2, color: C.black, hoop: C.bone, lid: C.reddishBrown }),
  ]);
  return { hull: merge(g), load, funnels: [[-0.2, y + 0.6, -0.14]], size: [1.5, 0.84, 1.0] };
}

export const SHIPS = {
  human: { tanker, transport: ferry, destroyer: frigate, battleship: shipOfTheLine },
  orc: { tanker: tarBarge, transport: warRaft, destroyer: longship, battleship: ironjaw },
  elf: ELF_SHIPS,
};

const cache = new Map();
/** The shared geometry of a ship: one set per faction, type and team. */
export function shipModel(faction, type, owner) {
  const key = `${faction}:${type}:${owner}`;
  if (!cache.has(key)) cache.set(key, SHIPS[faction][type](teamColors(owner)));
  return cache.get(key);
}

/** A ship in the world: bobs, heels when it fires, trails foam and smoke. */
export class ShipFigure {
  constructor(layer, key, u, faction) {
    this.key = key;
    this.type = u.type;
    this.model = shipModel(faction, u.type, u.owner);
    this.turn = 4; // slower to come about than a figure
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    if (this.model.hull) this.body.add(layer.solid(this.model.hull));
    if (this.model.rig) {
      const { mesh, bones, loose } = assemble(this.model.rig, layer.mat);
      this.mesh = mesh;
      this.bones = bones;
      this.body.add(...loose);
      this.root.add(mesh);
    }
    if (this.model.glow) this.body.add(new THREE.Mesh(this.model.glow, layer.glowMat));
    if (this.model.moving) {
      this.moving = layer.solid(this.model.moving.geometry);
      this.moving.position.set(...this.model.moving.at);
      this.body.add(this.moving);
    }
    if (this.model.load) {
      this.load = layer.solid(this.model.load);
      this.load.visible = false;
      this.body.add(this.load);
    }
    this.kick = 0;
    this.broadside = 0; // seconds left of showing the enemy a side
    this.lastAttack = 0;
    this.since = 9; // seconds since the last shot
    this.go = 0; // 0 at rest, 1 under way
    this.spin = 0;
    this.wake = 0;
    this.yaw = Math.atan2(u.dirX || 0, u.dirY || 1);
  }

  update(u, dt, clock, bits) {
    const m = this.model;
    const ph = clock + u.id * 1.7;
    if (this.load) this.load.visible = u.type === 'transport' ? !!u.cargo?.length : !!u.carry;
    const fired = u.attackAnim > this.lastAttack + 0.01;
    this.lastAttack = u.attackAnim || 0;
    this.since = fired ? 0 : this.since + dt;
    if (fired) {
      this.kick = 1;
      if (m.guns && !m.bowGun) this.broadside = 4.5;
    }
    this.broadside = Math.max(0, this.broadside - dt);
    this.kick = Math.max(0, this.kick - dt * 1.6);
    const heavy = u.type === 'battleship' ? 0.6 : 1;
    const jolt = Math.sin((1 - this.kick) * 9) * this.kick * this.kick;
    this.body.position.y = Math.sin(ph * 1.7) * 0.018;
    this.body.rotation.z = Math.sin(ph * 1.15) * 0.035 * heavy + (m.bowGun ? 0 : jolt * 0.1);
    this.body.rotation.x = Math.sin(ph * 0.9 + 1) * 0.02 * heavy - (u.moving ? 0.025 : 0) - (m.bowGun ? jolt * 0.07 : 0) + (u.flash > 0 ? 0.03 : 0);
    if (u.moving) this.spin += dt * 5;
    this.go = approach(this.go, u.moving ? 1 : 0, dt * 2.5);
    if (m.pose) {
      const { go, spin, since } = this;
      const strike = since < 0.12 ? since / 0.12 : 1 - smooth((since - 0.25) / 0.6);
      m.pose(this.bones, { t: ph, go, spin, since, ready: readiness(u, 0.7) * (since > 0.85 ? 1 : 0), strike });
    }
    if (this.moving) {
      if (m.moving.kind === 'paddle') this.moving.rotation.x = this.spin;
      else {
        // One stroke: reach forward in the air, pull back in the water.
        const [x, y, z] = m.moving.at;
        this.moving.position.set(x, y + Math.max(-0.02, Math.cos(this.spin) * 0.05), z + Math.sin(this.spin) * 0.09);
      }
    }
    if (!bits) return;
    const c = Math.cos(this.yaw);
    const s = Math.sin(this.yaw);
    const { x: px, y: py, z: pz } = this.root.position;
    const at = (x, z) => [px + x * c + z * s, pz + z * c - x * s];
    if (fired) {
      // Broadsides go off on the side that faces the target.
      const side = m.bowGun ? 1 : this.facing(u);
      for (const [gx, gy, gz] of m.guns || []) {
        const [x, z] = at(gx * side, gz);
        const out = m.bowGun ? [s, c] : [c * side, -s * side];
        bits.muzzle(x, py + gy, z, out[0], out[1], heavy < 1 ? 1.3 : 1);
      }
    }
    if (u.moving) {
      this.wake -= dt;
      if (this.wake <= 0) {
        this.wake = 0.075;
        const [L, W] = m.size;
        for (const side of [-1, 1]) {
          const [bx, bz] = at(side * W * 0.34, L * 0.24);
          bits.foam(bx, py, bz, c * side * 0.42 - s * 0.1, -s * side * 0.42 - c * 0.1, 0.13);
        }
        const [x, z] = at((Math.random() - 0.5) * W * 0.6, -L * 0.48);
        bits.foam(x, py, z, -s * 0.25, -c * 0.25, 0.17);
      }
    }
    for (const [fx, fy, fz] of m.funnels || []) {
      if (Math.random() > dt * (u.moving ? 5 : 1.6)) continue;
      const [x, z] = at(fx, fz);
      bits.puff(x, py + fy, z, { vx: 0.1 - s * 0.15, vy: 0.5, vz: -c * 0.15, size: 0.05, size1: 0.13, life: 1.5, color: '#4a4a4e' });
    }
  }

  /** Which side the target is on: 1 or -1. A firing ship's heading is toward it. */
  facing(u) {
    return (u.dirX || 0) * Math.cos(this.yaw) - (u.dirY || 0) * Math.sin(this.yaw) >= 0 ? 1 : -1;
  }

  /** Where the bow should point; ships with guns along the side turn it to the enemy. */
  goalYaw(u) {
    const ahead = Math.atan2(u.dirX, u.dirY);
    if (u.moving || !(this.broadside > 0)) return ahead;
    return ahead + (Math.sin(ahead - this.yaw) >= 0 ? -1 : 1) * (Math.PI / 2);
  }

  dispose() {
    this.root.removeFromParent();
    this.mesh?.skeleton.dispose();
  }
}
