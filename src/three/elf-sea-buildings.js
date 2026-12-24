// What the elves build on the water: the Willow Dock and the Reed Pump. Both
// stand on the deck of sea-buildings.js, whose piles go down as far as they need to.

import * as THREE from 'three';
import { box, cone, cyl, mix, polys, sphere, torus } from './geo.js';
import { TAU, addSway } from './building-kit.js';
import { bend, log, place } from './orc-buildings.js';
import { DECK, deck } from './sea-buildings.js';
import {
  CREAM,
  HOLLOW,
  LEAF,
  MOSS,
  SILVER,
  STONE,
  STONE_LIGHT,
  WOOD,
  WOOD_DARK,
  WOOD_LIGHT,
  basket,
  bigLeaf,
  bough,
  crown,
  lamp,
  leafCloth,
  leafFlag,
  onWall,
  petalRoof,
  roundDoor,
  roundWindow,
  trunk,
  tuft,
} from './elf-building-kit.js';

const REED = '#bdb765';
const REED_DARK = '#8f8a42';
const CLAY = '#c98a5e';

/** A strand of willow leaves `len` long that hangs from (x, y, z) and stirs in the wind. */
function strand(p, x, y, z, len, ry) {
  const g = new THREE.PlaneGeometry(1, len, 1, 5).toNonIndexed();
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const f = 0.5 - pos.getY(i) / len;
    const row = Math.floor(i / 6);
    pos.setXYZ(i, pos.getX(i) * (Math.round(f * 5) % 2 ? 0.17 : 0.09) * (f > 0.95 ? 0.1 : 1), -f * len, 0.16 * Math.sin(f * 2.2) - 0.1 * f);
    c.set(row % 2 ? LEAF : mix(MOSS, LEAF, 0.45)).toArray(col, i * 3);
  }
  g.deleteAttribute('uv');
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  p.cloth.push(addSway(g.rotateY(ry).translate(x, y, z), y, y - len, 0.09));
}

/** A lantern on a post with a bent head. */
function lampPost(p, x, z, y, h, way = 1) {
  bough(p, bend([x, y, z], [x, y + h * 1.25, z], [x + way * 0.2, y + h, z], 5), 0.03, 0.018, { segs: 4, alongZ: true });
  lamp(p, x + way * 0.2, y + h, z, 1.05, 0.05);
}

function buildWillowDock(p) {
  const { tc } = p;
  deck(p, -1.4, 1.4, -1.4, 1.36, { color: WOOD_LIGHT, pile: WOOD_DARK });
  const y = DECK;
  // The shipwrights' hut, round, under petals.
  const [hx, hz, r] = [-0.66, -0.62, 0.56];
  p.body.push(cyl(r, r * 1.04, 0.66, 14, CREAM, { x: hx, y: y + 0.33, z: hz }), cyl(r * 1.08, r * 1.1, 0.08, 14, WOOD, { x: hx, y: y + 0.04, z: hz }));
  for (let i = 0; i < 9; i++) {
    const a = 0.36 + (i / 9) * TAU;
    log(p.body, [hx + Math.sin(a) * r * 1.02, y, hz + Math.cos(a) * r * 1.02], [hx + Math.sin(a) * r, y + 0.68, hz + Math.cos(a) * r], 0.036, 0.03, WOOD_DARK, { segs: 4 });
  }
  onWall(p, hx, hz, r + 0.01, 0.0, (q, o) => roundDoor(q, 0, y, o, 0.23));
  for (const a of [-1.0, 1.02]) onWall(p, hx, hz, r, a, (q, o) => roundWindow(q, 0, y + 0.42, o, 0.09));
  petalRoof(p, { x: hx, y: y + 0.64, z: hz, r: 0.92, h: 0.6, n: 8, curve: 1.25, turn: 0.2 });
  // The willow, in a ring of stones of its own, leans over the slip.
  const [tx, tz] = [0.62, -1.0];
  for (let i = 0; i < 9; i++) p.body.push(box(0.2, 0.14, 0.12, i % 2 ? STONE : STONE_LIGHT, { x: tx + Math.sin((i / 9) * TAU) * 0.32, y: y + 0.05, z: tz + Math.cos((i / 9) * TAU) * 0.32, ry: (i / 9) * TAU }));
  trunk(p, tx, tz, [[y - 0.02, 0.3], [0.6, 0.19, 0.03], [1.2, 0.17, 0.0, 0.1], [1.85, 0.12, 0.08, 0.26]], { ridges: 6, twist: 0.6 });
  const [wx, wy, wz] = [tx + 0.08, 1.86, tz + 0.34];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.4;
    bough(p, bend([wx, 1.7, wz - 0.08], [wx + Math.sin(a) * 0.4, 2.15, wz + Math.cos(a) * 0.4], [wx + Math.sin(a) * 0.72, wy + 0.02, wz + Math.cos(a) * 0.72], 4), 0.06, 0.025, { segs: 4 });
  }
  crown(p, { x: wx, y: wy, z: wz, r: 0.8, h: 0.46, n: 10, rows: 4, hue: 0.12, curve: 1.8 });
  for (let i = 0; i < 34; i++) {
    const a = i * 2.4;
    // Shorter in front, so that one can see the hull.
    const front = Math.max(0, Math.cos(a));
    const rr = 0.42 + (i / 34) * 0.42;
    strand(p, wx + Math.sin(a) * rr, wy + 0.5 - rr * 0.52, wz + Math.cos(a) * rr, (0.7 + rr * 0.85) * (1 - front * 0.5) * (0.85 + p.rnd() * 0.3), a);
  }
  // On the slip a hull is growing: one great leaf, folded up along its keel.
  const sx = 0.78;
  for (const z of [-0.45, 0.1, 0.65, 1.1]) {
    p.body.push(box(0.72, 0.07, 0.09, WOOD_DARK, { x: sx, y: y + 0.035, z }));
    for (const s of [-1, 1]) log(p.body, [sx + s * 0.34, y + 0.04, z], [sx + s * 0.2, y + 0.3, z], 0.026, 0.026, WOOD, { segs: 4 });
  }
  const keel = [[-0.86, 0.66], [-0.72, 0.42], [-0.45, 0.25], [-0.05, 0.18], [0.35, 0.18], [0.75, 0.25], [1.05, 0.42], [1.3, 0.72]].map(([z, h]) => [sx, y + h, z + 0.12]);
  bigLeaf(p.body, keel, 0.98, { color: mix(LEAF, CREAM, 0.22), rib: WOOD_LIGHT, vein: CREAM, under: mix(MOSS, LEAF, 0.4), droop: -1.15, full: 0.55, veins: 6 });
  for (const f of [2, 3, 4]) {
    const [, ky, kz] = keel[f];
    bough(p, bend([sx - 0.46, ky + 0.5, kz], [sx, ky - 0.42, kz], [sx + 0.46, ky + 0.5, kz], 6), 0.026, 0.022, { segs: 4, color: WOOD_LIGHT, base: WOOD_LIGHT, alongZ: true });
  }
  // Its mast is up already, with a sail like a petal.
  log(p.body, [sx, y + 0.2, 0.42], [sx, 1.72, 0.38], 0.03, 0.02, WOOD, { segs: 5 });
  leafCloth(p, { x: sx - 0.02, y: 1.68, z: 0.44, ry: 0.5 }, 0.96, 0.6, { amp: 0.09 });
  // Pennants on a line from the hut to a pole on the quay.
  const [ax, ay, az] = [-0.3, 1.3, -0.08];
  const [bx, by, bz] = [-1.26, 1.24, 1.16];
  log(p.body, [bx, y - 0.02, bz], [bx, by + 0.05, bz], 0.028, 0.022, WOOD_DARK, { segs: 5 });
  const line = bend([ax, ay, az], [(ax + bx) / 2, 0.95, (az + bz) / 2], [bx, by, bz], 7);
  bough(p, line, 0.008, 0.008, { segs: 3, color: '#e6dcbf', base: '#e6dcbf' });
  for (let i = 1; i < 7; i++) {
    const [x, h, z] = line[i];
    p.body.push(polys([[i % 2 ? tc.main : tc.light, [-0.075, 0, 0], [0, -0.2, 0], [0.075, 0, 0]]], true).rotateY(-0.92).translate(x, h, z));
  }
  // Bent planks, a pot of resin, lanterns.
  for (let i = 0; i < 4; i++) bough(p, bend([-0.62, y + 0.04 + i * 0.05, 0.62 + (i % 2) * 0.12], [-0.25, y + 0.02 + i * 0.05, 0.66], [0.14, y + 0.1 + i * 0.05, 0.6 + (i % 2) * 0.12], 3), 0.035, 0.03, { segs: 4, color: WOOD_LIGHT, base: '#c98f4a' });
  basket(p, -0.96, 0.52, y, 0.13, 0.16, '#d99a3a');
  basket(p, -0.52, 1.1, y, 0.1, 0.13, WOOD_LIGHT);
  lampPost(p, 0.24, 1.22, y, 0.66);
  lampPost(p, -1.3, 0.1, y, 0.66);
  leafFlag(p, hx, 1.4, 1.98, hz, 0.42, 0.24);
  p.fx.fires.push([-0.7, 1.3, -0.4], [0.7, 1.9, -0.6], [0.8, 0.6, 0.3]);
  p.core = { x0: hx - r, x1: hx + r, z0: hz - r, z1: hz + r, top: y + 0.64, round: r };
}

/** A hollow reed `h` long standing at (x, y, z), with its joints. */
function reed(list, x, y, z, r, h, color = REED) {
  list.push(cyl(r * 0.92, r, h, 7, color, { x, y: y + h / 2, z }), cyl(r * 0.68, r * 0.68, 0.02, 5, HOLLOW, { x, y: y + h + 0.002, z }));
  // Only the upper joints are ever out of the collar.
  for (let k = h - 0.2 - ((x * 7 + z * 11) % 0.2); k > h * 0.55; k -= 0.48) list.push(cyl(r * 1.1, r * 1.1, 0.045, 7, REED_DARK, { x, y: y + k, z }));
}

/** A clay jar with a waist and a rim, a band in the owner's color round its belly. */
function jar(p, x, y, z, r) {
  p.body.push(sphere(r, 8, 4, CLAY, { x, y: y + r * 0.92, z, sy: 1.05 }), cyl(r * 1.03, r * 1.03, r * 0.34, 8, p.tc.main, { x, y: y + r * 0.95, z }), cyl(r * 0.5, r * 0.42, r * 0.4, 7, CLAY, { x, y: y + r * 2.02, z }), cyl(r * 0.58, r * 0.56, r * 0.16, 7, WOOD_DARK, { x, y: y + r * 2.22, z }), cyl(r * 0.42, r * 0.42, 0.01, 7, HOLLOW, { x, y: y + r * 2.31, z }));
}

function buildReedPump(p) {
  const y = 0.42;
  deck(p, -1.34, 1.34, -1.3, 1.3, { top: y, color: WOOD_LIGHT, pile: WOOD_DARK });
  const [dx, dz] = [-0.34, -0.3];
  // The bundle that rises and sinks: seven giant reeds tied together.
  const bundle = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * TAU;
    const k = i === 6 ? 0 : 0.2;
    reed(bundle, Math.sin(a) * k, -1.15 + (i % 3) * 0.1, Math.cos(a) * k, 0.105, 2.1 + (i === 6 ? 0.25 : (i % 3) * 0.14), i % 2 ? REED : mix(REED, LEAF, 0.35));
  }
  for (const h of [-0.35, 0.4]) bundle.push(cyl(0.33, 0.33, 0.1, 12, p.tc.main, { y: h }), cyl(0.335, 0.335, 0.025, 12, p.tc.light, { y: h }));
  p.spin.push(...bundle);
  p.spinAt = [dx, 1.72, dz];
  p.stroke = 0.17;
  // What it slides in: a collar of petals held by leaning reeds.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.63;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    log(p.body, [dx + s * 0.82, y - 0.04, dz + c * 0.82], [dx + s * 0.4, 1.86, dz + c * 0.4], 0.062, 0.05, i % 2 ? REED : REED_DARK, { segs: 6 });
    // Each still has a few leaves.
    tuft(p, dx + s * 0.4, 1.88, dz + c * 0.4, 0.26);
  }
  p.body.push(torus(0.43, 0.05, 4, 12, WOOD, { x: dx, y: 1.72, z: dz, rx: Math.PI / 2 }), cyl(0.5, 0.6, 0.18, 12, STONE, { x: dx, y: y + 0.08, z: dz }), cyl(0.42, 0.42, 0.02, 12, '#1f1a22', { x: dx, y: y + 0.18, z: dz }));
  petalRing(p, dx, 1.02, dz, 0.74);
  // The keeper's hut.
  const [hx, hz, r] = [0.78, -0.68, 0.4];
  p.body.push(cyl(r, r * 1.04, 0.52, 12, CREAM, { x: hx, y: y + 0.26, z: hz }), cyl(r * 1.08, r * 1.1, 0.07, 12, WOOD, { x: hx, y: y + 0.04, z: hz }));
  onWall(p, hx, hz, r + 0.01, -0.1, (q, o) => roundDoor(q, 0, y, o, 0.17));
  onWall(p, hx, hz, r, 1.1, (q, o) => roundWindow(q, 0, y + 0.32, o, 0.08));
  petalRoof(p, { x: hx, y: y + 0.5, z: hz, r: 0.68, h: 0.46, n: 7, curve: 1.2, rows: 4 });
  p.metal.push(cone(0.022, 0.14, 5, SILVER, { x: hx, y: y + 1.04, z: hz }));
  // Oil runs down a split reed into the jars.
  log(p.body, [dx + 0.44, y + 0.42, dz + 0.24], [0.66, y + 0.32, 0.42], 0.055, 0.05, REED, { segs: 6 });
  log(p.body, [0.36, y, 0.24], [0.36, y + 0.34, 0.24], 0.03, 0.03, WOOD_DARK, { segs: 4 });
  for (const [x, z, s] of [[0.78, 0.5, 0.24], [1.02, 0.96, 0.19], [0.54, 1.0, 0.21]]) jar(p, x, y, z, s);
  // Rails of cane around the back, a landing at the front, lanterns.
  for (const [ax, az, bx, bz] of [[-1.28, 1.22, -1.28, -1.24], [1.28, -1.24, 1.28, 1.22], [-1.28, -1.24, 1.28, -1.24]]) {
    log(p.body, [ax, y + 0.26, az], [bx, y + 0.26, bz], 0.024, 0.024, REED, { segs: 5 });
    for (let i = 0; i <= 3; i++) p.body.push(cyl(0.022, 0.026, 0.3, 4, WOOD_DARK, { x: ax + ((bx - ax) * i) / 3, y: y + 0.14, z: az + ((bz - az) * i) / 3 }));
  }
  for (const [h, z] of [[0.1, 1.42], [0.26, 1.36]]) p.body.push(box(0.56, 0.05, 0.2, WOOD_DARK, { x: -0.6, y: h, z }));
  lampPost(p, -1.14, 0.94, y, 0.8);
  lampPost(p, 0.16, 1.2, y, 0.62, -1);
  leafFlag(p, -1.2, y, 1.72, 0.5, 0.46, 0.26);
  p.fx.fires.push([0.74, y + 0.9, -0.6], [dx, 1.5, dz + 0.3], [0.7, y + 0.5, 0.6]);
  p.core = { x0: -0.95, x1: 1.16, z0: -1.08, z1: 0.32, top: y + 0.56 };
}

/** Petals round the pump, open in the middle, to keep the rain out of the well. */
function petalRing(p, x, y, z, r) {
  const { tc } = p;
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const leaf = [[0.4, 0.12], [r * 0.8, 0.06], [r * 1.06, -0.08], [r * 1.2, -0.14]].map(([d, h]) => [0, h, d]);
    const g = [];
    bigLeaf(g, leaf, 0.6, { color: i % 2 ? tc.main : mix(tc.main, tc.dark, 0.2), rib: tc.light, droop: 0.2, veins: 2, full: 0.35 });
    p.body.push(place(g, { x, y, z, ry: a }));
  }
}

export const ELF_SEA_BUILDERS = { shipyard: buildWillowDock, oilplatform: buildReedPump };
export const ELF_SEA_HEIGHT = { shipyard: 2.35, oilplatform: 3.0 };
