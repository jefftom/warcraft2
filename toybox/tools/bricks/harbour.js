// Brick designs for the buildings that came with ships and flyers: shipyards,
// foundries, roosts and oil platforms for both factions, the Tidebell and the
// oil patch. Same rules as architecture.js. A design may also have `movers`,
// parts with a mesh of their own: { geometry, at, move(mesh, clock, b), glow, glass }.
//
// Anything at sea stands on piles that reach below the waterline, so a
// shipyard works whichever of its tiles are water.

import { hash } from '../../../src/three/geo.js';
import { BRICK, BRICK_COLORS as C, PITCH, PLATE, brick, cyl, merge, rbox, roundBrick, slope, sphere, stud, torus } from './kit.js';
import { Site, hut, mixed, palisade, skull } from './site.js';
import { barrel, course, crate, horn } from './shipkit.js';
import { boulder } from './siege.js';

const DEEP = -0.42; // how far down piles go
const QUAY = 0.07; // underside of a deck: clear of the grass and of the waves
const HOT = '#ff7a1a';
const HOTTER = '#ffc233';

/** Piles and a planked deck over the whole footprint; returns the deck's top. */
export function quay(s, planks, pile, inset = 0) {
  const n = s.N - 1 - inset;
  for (const x of [inset + 0.4, s.N / 2 - 0.5, n - 0.4]) for (const z of [inset + 0.4, s.N / 2 - 0.5, n - 0.4]) s.add(cyl(0.1, 0.1, QUAY - DEEP, 10, pile, { x: s.at(x), y: (QUAY + DEEP) / 2, z: s.at(z) }));
  const w = s.N - inset * 2;
  for (let z = inset; z <= n; z += 1) {
    const cut = 4 + Math.floor(hash(z * 7) * 6);
    for (const [x0, len] of [[inset, cut], [inset + cut, w - cut]]) {
      s.add(rbox(len * PITCH - 0.008, PLATE - 0.004, PITCH - 0.012, planks[Math.floor(hash(z * 13 + x0) * planks.length)], { x: s.at(x0 + (len - 1) / 2), y: QUAY + PLATE / 2, z: s.at(z) }, 0.01));
    }
  }
  return QUAY + PLATE;
}

/** Mooring posts at the corners of a deck, standing a little proud of it. */
function bollards(s, y, color, cap) {
  for (const x of [0.1, s.N - 1.1]) for (const z of [0.1, s.N - 1.1]) s.add(cyl(0.085, 0.085, 0.2, 10, color, { x: s.at(x), y: y + 0.1, z: s.at(z) }), cyl(0.1, 0.1, 0.05, 10, cap, { x: s.at(x), y: y + 0.21, z: s.at(z) }));
}

/** A hull on the stocks, its ribs still showing above the first planks. */
function halfBuilt(s, x, z, y, { plank, rib, stripe, tusks = false }) {
  const px = s.at(x);
  const pz = s.at(z);
  for (const dz of [-0.55, 0, 0.55]) s.add(rbox(0.7, 0.09, 0.12, C.darkTan, { x: px, y: y + 0.045, z: pz + dz }, 0.012), ...[-1, 1].map((k) => rbox(0.08, 0.2, 0.1, C.darkTan, { x: px + k * 0.3, y: y + 0.12, z: pz + dz, rz: -k * 0.4 }, 0.012)));
  const o = { bow: 0.44, transom: 0.7 };
  const put = (L, W, h, yy, c) => s.add(course(L, W, h, yy, c, o).translate(px, 0, pz));
  put(1.6, 0.34, 0.09, y + 0.1, rib);
  put(1.72, 0.48, 0.08, y + 0.19, plank);
  put(1.78, 0.56, 0.08, y + 0.27, stripe);
  for (let i = 0; i < 6; i++) {
    const zz = pz - 0.72 + i * 0.25;
    for (const k of [-1, 1]) {
      if (tusks) s.add(horn(px + k * 0.25, y + 0.3, zz, 0.44, { rz: -k * 0.5, bend: k * 0.42, thick: 0.1 }));
      else s.add(rbox(0.04, 0.3, 0.06, rib, { x: px + k * 0.255, y: y + 0.46, z: zz }, 0.01));
    }
  }
  if (!tusks) for (const k of [-1, 1]) s.add(rbox(0.035, 0.05, 1.32, plank, { x: px + k * 0.262, y: y + 0.57, z: pz - 0.1 }, 0.008));
  s.add(rbox(0.07, 0.42, 0.08, rib, { x: px, y: y + 0.44, z: pz + 0.86, rx: 0.35 }, 0.02));
}

// ---- shipyards ------------------------------------------------------------------

function humanShipyard(tc) {
  const s = new Site(3);
  const y = quay(s, [C.tan, C.sand, C.darkTan], C.brown);
  bollards(s, y, C.reddishBrown, C.white);
  // Boathouse at the back, with its big doors open.
  const mouth = (x, z, c) => z === 7 && x >= 2 && x <= 5 && c < 3;
  s.walls(0, 1, 7, 7, 4, y, mixed(C.white, C.tan, 0.14, C.darkGrey), mouth);
  s.block(2, 6, 4, 1, 9, C.black, y, false);
  for (const [x, r] of [[1.4, 0.5], [5.6, -0.5]]) s.add(rbox(0.38, 3 * BRICK - 0.03, 0.04, tc.dark, { x: s.at(x), y: y + 1.5 * BRICK, z: s.at(8.1), ry: r }, 0.01));
  s.gable(-0.6, 0, 7.4, 8, y + 4 * BRICK, tc.main, tc.dark, C.white, true);
  s.add(torus(0.13, 0.03, C.yellow, { x: s.at(3.4), y: y + 4.7 * BRICK, z: s.at(8.4) }), cyl(0.02, 0.02, 0.26, 8, C.yellow, { x: s.at(3.4), y: y + 4.7 * BRICK, z: s.at(8.4), rz: 0.8 }), cyl(0.02, 0.02, 0.26, 8, C.yellow, { x: s.at(3.4), y: y + 4.7 * BRICK, z: s.at(8.4), rz: -0.8 }));
  s.flag(3.4, 4, s.top - 0.04, 0.5, tc, 1.2);
  // A ship on the stocks, and the crane that serves it.
  halfBuilt(s, 11.2, 7.4, y, { plank: C.reddishBrown, rib: C.tan, stripe: tc.main });
  s.block(8, 1, 2, 2, 3, C.darkGrey, y);
  s.add(rbox(0.12, 1.5, 0.12, C.yellow, { x: s.at(8.5), y: y + BRICK + 0.72, z: s.at(1.5) }, 0.014));
  s.add(rbox(1.0, 0.1, 0.1, C.yellow, { x: s.at(10.3), y: y + BRICK + 1.42, z: s.at(1.9), ry: -0.22 }, 0.014), rbox(0.5, 0.06, 0.06, C.yellow, { x: s.at(9.4), y: y + BRICK + 1.2, z: s.at(1.7), rz: 0.8 }, 0.01), rbox(0.2, 0.16, 0.16, C.darkGrey, { x: s.at(7.6), y: y + BRICK + 1.4, z: s.at(1.3) }, 0.014));
  s.add(cyl(0.008, 0.008, 0.55, 5, C.black, { x: s.at(12.3), y: y + BRICK + 1.12, z: s.at(2.5) }), crate(s.at(12.3), y + BRICK + 0.62, s.at(2.5), 0.22, C.tan, C.reddishBrown));
  // Oil casks and a coil of rope on the quay.
  for (const [x, z, k] of [[0.6, 11.4, 0], [1.7, 11.8, 0], [1.1, 12.6, 0], [1.1, 11.9, 1]]) s.add(barrel(s.at(x), y + k * 0.23, s.at(z), { r: 0.105, h: 0.23, hoop: tc.light, lid: C.darkGrey }));
  s.add(torus(0.1, 0.034, C.sand, { x: s.at(4.6), y: y + 0.03, z: s.at(12.6), rx: Math.PI / 2 }), torus(0.08, 0.03, C.sand, { x: s.at(4.6), y: y + 0.08, z: s.at(12.6), rx: Math.PI / 2 }));
  s.add(crate(s.at(6.2), y, s.at(10.4), 0.26, C.tan, C.reddishBrown, 0.3));
  return s.done(2.3);
}

function orcShipyard(tc) {
  const s = new Site(3);
  const y = quay(s, [C.reddishBrown, C.brown, C.darkTan], C.brown);
  for (const x of [0.2, 13.8]) for (const z of [0.2, 13.8]) s.stake(x, z, y, 0.34, C.reddishBrown, C.bone, 0.1);
  // The keel on its cradle: a great ribcage of tusks.
  halfBuilt(s, 10.8, 7.6, y, { plank: C.brown, rib: C.reddishBrown, stripe: tc.main, tusks: true });
  skull(s, 10.8, 12.9, y + 0.62, 1.5);
  // Round hut with a hide roof for the shipwrights, tar on the boil outside.
  s.block(2.4, 6, 2, 1, 8, C.black, y, false);
  hut(s, 3.4, 3.6, 3.3, 4, y, tc, { rings: 3, pitch: 0.34, door: true });
  s.add(rbox(0.5, 0.05, 0.42, tc.main, { x: s.at(3.2), y: y + 0.86, z: s.at(7.8), rx: 0.35 }, 0.012));
  for (const x of [1.8, 4.6]) s.post(x, 8.7, y, 0.8, C.brown, 0.04);
  s.add(cyl(0.24, 0.18, 0.24, 16, C.black, { x: s.at(3), y: y + 0.24, z: s.at(11.6) }), torus(0.24, 0.028, C.darkGrey, { x: s.at(3), y: y + 0.36, z: s.at(11.6), rx: Math.PI / 2 }), cyl(0.21, 0.21, 0.02, 16, '#121218', { x: s.at(3), y: y + 0.355, z: s.at(11.6) }));
  s.flame(2.3, 12, y, 0.9);
  s.flame(3.7, 12, y, 0.9);
  s.smoke.push([s.at(3), y + 0.4, s.at(11.6)]);
  // A crooked gallows crane with a log on the hook.
  s.add(cyl(0.07, 0.09, 1.7, 10, C.brown, { x: s.at(7), y: y + 0.84, z: s.at(1.2), rz: 0.08 }), cyl(0.045, 0.06, 1.0, 10, C.reddishBrown, { x: s.at(9.2), y: y + 1.56, z: s.at(1.4), rz: Math.PI / 2 + 0.22 }), cyl(0.008, 0.008, 0.5, 5, C.black, { x: s.at(11.2), y: y + 1.4, z: s.at(1.5) }));
  s.log(11.2, 1.6, y + 1.05, 4, 0.08);
  s.tusk(6.6, 1.2, y + 1.6, 0.45, -0.6);
  for (const [x, z] of [[6, 12.8], [7, 13.1]]) s.add(barrel(s.at(x), y, s.at(z), { r: 0.105, h: 0.23, hoop: C.bone, lid: C.reddishBrown }));
  s.flag(13.6, 1, y, 1.3, tc, 1.2);
  return s.done(2.3);
}

// ---- foundries ---------------------------------------------------------------------

/** Molten metal: bright pieces that seem to glow on their own. */
const melt = (geos) => ({ geometry: merge(geos), at: [0, 0, 0], glow: true });

function humanFoundry(tc) {
  const s = new Site(3);
  s.plates(0, 0, 15, 15, (x, z) => (z < 10 ? C.darkGrey : hash(x * 3 + z) < 0.4 ? C.darkGrey : C.lightGrey));
  const y = PLATE;
  // Casting hall under a saw-toothed roof.
  const gate = (x, z, c) => z === 9 && x >= 1 && x <= 5 && c < 3;
  s.walls(0, 1, 9, 9, 4, y, mixed('#8a4a34', C.darkRed, 0.22, C.darkGrey), gate);
  s.block(1, 7, 5, 2, 9, C.black, y, false);
  s.add(rbox(5.4 * PITCH, 0.1, 0.1, C.lightGrey, { x: s.at(3), y: y + 3 * BRICK + 0.05, z: s.at(9.6) }, 0.012));
  for (const x of [7, 8]) s.window(x, 9, 1, 2 * BRICK, y + BRICK, 'z', HOTTER);
  const roof = y + 4 * BRICK;
  s.plates(-0.4, 0, 10, 10, C.darkGrey, roof, 5, false);
  for (let k = 0; k < 3; k++) {
    const z = 1 + k * 3.3;
    for (const x of [1.2, 4.6, 8]) {
      const w = x === 8 ? 3 : 4;
      s.add(slope(w === 3 ? 3 : 3, 2, k % 2 ? tc.dark : tc.main, s.at(x), roof + PLATE + BRICK, s.at(z + 0.2), Math.PI, { studs: false }), brick(3, 1, 3, tc.main, s.at(x), roof + PLATE, s.at(z + 0.7), { studs: false }), slope(3, 1, tc.dark, s.at(x), roof + PLATE, s.at(z - 0.3), Math.PI, { studs: false }), rbox(2.6 * PITCH, 0.13, 0.02, HOTTER, { x: s.at(x), y: roof + PLATE + BRICK * 0.62, z: s.at(z + 0.7) + PITCH * 0.52 }, 0.004));
    }
  }
  // Two round stacks, banded.
  for (const [x, z, n] of [[12.4, 2.2, 12], [12.4, 6.2, 9]]) {
    s.drum(x, z, 1.7, 2, y, C.darkGrey, 18);
    s.drum(x, z, 1.35, n - 2, y + 2 * BRICK, (c) => (c % 4 === 3 ? C.white : '#8a4a34'), 18);
    const top = y + n * BRICK;
    s.add(cyl(0.33, 0.29, 0.1, 18, C.darkGrey, { x: s.at(x), y: top + 0.04, z: s.at(z) }), cyl(0.22, 0.22, 0.03, 16, C.black, { x: s.at(x), y: top + 0.085, z: s.at(z) }));
    s.smoke.push([s.at(x), top + 0.14, s.at(z)]);
  }
  s.add(torus(1.4 * PITCH, 0.035, tc.main, { x: s.at(12.4), y: y + 8.5 * BRICK, z: s.at(2.2), rx: Math.PI / 2 }), torus(1.4 * PITCH, 0.035, tc.main, { x: s.at(12.4), y: y + 6 * BRICK, z: s.at(6.2), rx: Math.PI / 2 }));
  // Fresh guns on their racks, a stack of shot and a mould in the yard.
  const barrelOf = (x, z, yy, len = 0.85) => merge([cyl(0.07, 0.1, len, 14, C.black, { x: s.at(x), y: yy, z: s.at(z), rz: Math.PI / 2 }), cyl(0.085, 0.085, 0.05, 14, C.darkGrey, { x: s.at(x) - len / 2 + 0.02, y: yy, z: s.at(z), rz: Math.PI / 2 }), sphere(0.09, C.black, { x: s.at(x) + len / 2, y: yy, z: s.at(z) }, 12, 8), sphere(0.035, C.black, { x: s.at(x) + len / 2 + 0.1, y: yy, z: s.at(z) }, 8, 6)]);
  for (const x of [8.8, 12]) s.block(x, 10.6, 1, 3, 2, C.reddishBrown, y, false);
  s.add(barrelOf(10.4, 10.9, y + 0.26)).add(barrelOf(10.4, 12.3, y + 0.26)).add(barrelOf(10.4, 11.6, y + 0.4));
  for (const [x, z, k] of [[13.2, 13.2, 0], [14, 13.4, 0], [13.5, 14, 0], [13.6, 13.6, 1]]) s.add(sphere(0.085, C.black, { x: s.at(x), y: y + 0.085 + k * 0.12, z: s.at(z) }, 12, 8));
  s.block(1, 12, 5, 3, 1, C.darkGrey, y, false);
  s.add(rbox(5 * PITCH, 0.12, 0.09, C.lightGrey, { x: s.at(3), y: y + 0.1, z: s.at(11.8) }, 0.01), rbox(5 * PITCH, 0.12, 0.09, C.lightGrey, { x: s.at(3), y: y + 0.1, z: s.at(14.1) }, 0.01));
  s.flag(7, 13.8, y, 1.1, tc, 1.1);
  const hot = [rbox(0.2, 0.05, 0.86, HOT, { x: s.at(3), y: y + 0.07, z: s.at(10.4) }, 0.012), rbox(0.09, 0.055, 0.86, HOTTER, { x: s.at(3), y: y + 0.072, z: s.at(10.4) }, 0.012), rbox(4.4 * PITCH, 0.03, 1.9 * PITCH, HOT, { x: s.at(3), y: y + PLATE + 0.012, z: s.at(13) }, 0.012), rbox(3.4 * PITCH, 0.03, 0.8 * PITCH, HOTTER, { x: s.at(3), y: y + PLATE + 0.02, z: s.at(13) }, 0.012), rbox(3.6 * PITCH, 0.36, 0.04, HOT, { x: s.at(3), y: y + 0.2, z: s.at(8.05) + 0.14 }, 0.02), rbox(2.4 * PITCH, 0.22, 0.05, HOTTER, { x: s.at(3), y: y + 0.13, z: s.at(8.05) + 0.145 }, 0.02)];
  return { ...s.done(3.1), movers: [melt(hot)] };
}

function orcFoundry(tc) {
  const s = new Site(3);
  s.plates(0, 0, 15, 15, (x, z) => (hash(x * 5 + z * 3) < 0.5 ? C.darkGrey : hash(x + z) < 0.5 ? C.brown : C.darkTan));
  const y = PLATE;
  const slate = '#55585a';
  // A beehive furnace: rings of dark stone narrowing to a chimney.
  const rings = [4.6, 4.5, 4.2, 3.7, 3.1, 2.4, 1.9, 1.7, 1.6];
  rings.forEach((r, c) => s.drum(4.6, 4.6, r, 1, y + c * BRICK, c % 2 ? C.darkGrey : slate, 20));
  const top = y + rings.length * BRICK;
  s.add(cyl(0.38, 0.32, 0.14, 16, C.black, { x: s.at(4.6), y: top + 0.05, z: s.at(4.6) }));
  for (let i = 0; i < 6; i++) s.add(horn(s.at(4.6) + Math.sin(i * 1.047) * 0.33, top + 0.04, s.at(4.6) + Math.cos(i * 1.047) * 0.33, 0.34, { rx: Math.cos(i * 1.047) * 0.5, rz: -Math.sin(i * 1.047) * 0.5, thick: 0.13 }));
  s.smoke.push([s.at(4.6), top + 0.2, s.at(4.6)]);
  for (const a of [-1.2, 2.2, 3.4]) s.tusk(4.6 + Math.sin(a) * 4.6, 4.6 + Math.cos(a) * 4.6, y, 1.0, Math.sin(a) > 0 ? 0.5 : -0.5);
  // The furnace mouth, a frame of iron teeth.
  s.block(3, 8, 4, 1, 7, C.black, y, false);
  for (const x of [2.4, 7]) s.block(x, 8.4, 1, 1, 9, C.darkGrey, y, false);
  s.add(rbox(5.6 * PITCH, 0.16, 0.2, C.darkGrey, { x: s.at(4.7), y: y + 0.76, z: s.at(8.6) }, 0.02));
  for (const x of [3.4, 4.3, 5.2, 6.1]) s.add(cyl(0.05, 0.003, 0.17, 8, C.bone, { x: s.at(x), y: y + 0.62, z: s.at(9) }));
  // A huge ladle on a gallows, tipping its load into the trough.
  for (const x of [8.8, 14]) s.add(cyl(0.07, 0.09, 1.55, 10, C.brown, { x: s.at(x), y: y + 0.76, z: s.at(6.4) }));
  s.add(cyl(0.065, 0.065, 1.3, 10, C.reddishBrown, { x: s.at(11.4), y: y + 1.5, z: s.at(6.4), rz: Math.PI / 2 }));
  for (const x of [10.2, 12.6]) s.add(cyl(0.014, 0.014, 0.5, 6, C.black, { x: s.at(x), y: y + 1.22, z: s.at(6.5) }));
  const tilt = { x: s.at(11.4), y: y + 0.88, z: s.at(6.7), rx: 0.6 };
  s.add(cyl(0.32, 0.22, 0.42, 18, C.black, tilt), torus(0.32, 0.035, C.darkGrey, { x: s.at(11.4), y: y + 0.88 + 0.175, z: s.at(6.7) + 0.12, rx: Math.PI / 2 + 0.6 }), cyl(0.3, 0.27, 0.07, 18, tc.main, { ...tilt, y: y + 0.83, z: s.at(6.7) - 0.03 }));
  s.block(10, 9, 4, 5, 2, C.darkGrey, y, false);
  // Team-colour hide over the bellows, iron pigs and heaps of ore.
  for (const [x, z] of [[9.4, 0.6], [13.8, 0.6], [9.4, 4], [13.8, 4]]) s.post(x, z, y, z < 2 ? 1.0 : 0.8, C.brown, 0.05);
  s.add(rbox(1.16, 0.05, 0.96, tc.main, { x: s.at(11.6), y: y + 0.94, z: s.at(2.3), rx: 0.24 }, 0.014), rbox(1.17, 0.055, 0.14, tc.light, { x: s.at(11.6), y: y + 0.86, z: s.at(4.0), rx: 0.24 }, 0.012), rbox(1.17, 0.055, 0.1, tc.dark, { x: s.at(11.6), y: y + 0.945, z: s.at(2.3), rx: 0.24 }, 0.012));
  s.add(cyl(0.2, 0.2, 0.6, 14, C.reddishBrown, { x: s.at(11.6), y: y + 0.24, z: s.at(2.3), rz: Math.PI / 2 }));
  for (const [x, z, r] of [[1.4, 11.4, 0.15], [2.8, 12.2, 0.17], [1.6, 13, 0.14], [2.4, 11.9, 0.13]]) s.add(boulder(r).rotateY(x).translate(s.at(x), y + r * 0.7 + (r === 0.13 ? 0.18 : 0), s.at(z)));
  for (let k = 0; k < 3; k++) for (let i = 0; i < 3 - k; i++) s.add(rbox(0.34, 0.09, 0.13, C.steel, { x: s.at(6.6), y: y + 0.05 + k * 0.095, z: s.at(12 + i * 0.8 + k * 0.4) }, 0.016));
  skull(s, 4.7, 9.7, y + 1.12, 1.5);
  s.flag(0.6, 9.6, y, 1.25, tc, 1.2);
  const hot = [
    rbox(3.4 * PITCH, 0.4, 0.05, HOT, { x: s.at(4.6), y: y + 0.22, z: s.at(8.62) }, 0.02),
    rbox(2.2 * PITCH, 0.24, 0.06, HOTTER, { x: s.at(4.6), y: y + 0.14, z: s.at(8.63) }, 0.02),
    cyl(0.27, 0.27, 0.03, 18, HOTTER, { x: s.at(11.4), y: y + 1.04, z: s.at(6.7) + 0.115, rx: 0.6 }),
    rbox(0.15, 0.64, 0.05, HOT, { x: s.at(11.4), y: y + 0.6, z: s.at(9.15), rx: -0.12 }, 0.02),
    rbox(3.3 * PITCH, 0.04, 4.2 * PITCH, HOT, { x: s.at(11.5), y: y + 2 * PLATE + 0.012, z: s.at(11) }, 0.014),
    rbox(1.8 * PITCH, 0.045, 3.4 * PITCH, HOTTER, { x: s.at(11.5), y: y + 2 * PLATE + 0.016, z: s.at(10.8) }, 0.014),
    // Slits of light between the furnace's rings.
    ...[-0.9, -0.3, 0.9, 1.6].map((a) => rbox(0.12, 0.1, 0.05, HOT, { x: s.at(4.6) + Math.sin(a) * 0.62, y: y + 4.5 * BRICK, z: s.at(4.6) + Math.cos(a) * 0.62, ry: a }, 0.01)),
  ];
  return { ...s.done(2.75), movers: [melt(hot)] };
}

// ---- roosts ----------------------------------------------------------------------------

const egg = (x, y, z, r, color, spot) => merge([sphere(r, color, { x, y: y + r * 1.05, z, sy: 1.28 }, 14, 10), ...[0.6, 2.4, 4.4].map((a) => sphere(r * 0.24, spot, { x: x + Math.cos(a) * r * 0.78, y: y + r * 1.4, z: z + Math.sin(a) * r * 0.78 }, 6, 5))]);

/** A nest of crossed sticks around (x, z). */
function nest(s, x, z, y, r, colors) {
  const geos = [cyl(r * 0.92, r * 0.7, 0.1, 18, C.darkTan, { x: s.at(x), y: y + 0.06, z: s.at(z) })];
  const n = Math.round(r * 34);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    geos.push(cyl(0.022, 0.03, r * 0.85, 6, colors[i % colors.length], { x: s.at(x) + Math.sin(a) * r, y: y + 0.09 + (i % 3) * 0.055, z: s.at(z) + Math.cos(a) * r, rz: Math.PI / 2 + (hash(i) - 0.5) * 0.35, ry: a + (hash(i * 3) - 0.5) * 0.5 }));
  }
  s.add(...geos);
}

function humanRoost(tc) {
  const s = new Site(3);
  s.plates(0, 0, 15, 15, (x, z) => (hash(x * 3 + z * 11) < 0.35 ? C.darkGreen : C.green));
  const y = PLATE;
  // A crag of grey bricks with a stone tower growing out of it.
  s.block(2, 1, 11, 11, 3, C.darkGrey, y).block(3, 2, 9, 9, 3, C.lightGrey, y + BRICK, false);
  for (const [x, z, h] of [[1, 9, 3], [12, 2, 4], [12, 9, 2], [1, 2, 3]]) s.block(x, z, 2, 2, h, hash(x + z) < 0.5 ? C.lightGrey : C.darkGrey, y);
  const base = y + 2 * BRICK;
  const slit = (x, z, c) => z === 9 && ((x === 7 && c === 4) || (x >= 6 && x <= 8 && c < 0));
  s.walls(4, 3, 10, 9, 6, base, mixed(C.lightGrey, C.darkGrey, 0.18), slit);
  s.window(7, 9, 1, BRICK, base + 4 * BRICK, 'z', C.yellow);
  // Banner down the front, stairs up the crag, a door at their head.
  s.add(rbox(0.42, 0.86, 0.03, tc.main, { x: s.at(7), y: base + 2 * BRICK, z: s.at(9) + 0.115 }, 0.01), rbox(0.44, 0.06, 0.035, tc.light, { x: s.at(7), y: base + 0.34 * BRICK, z: s.at(9) + 0.115 }, 0.008), rbox(0.5, 0.05, 0.05, C.yellow, { x: s.at(7), y: base + 3.85 * BRICK, z: s.at(9) + 0.12 }, 0.01), ...[-1, 1].map((k) => rbox(0.17, 0.05, 0.04, C.white, { x: s.at(7) + k * 0.075, y: base + 2.2 * BRICK, z: s.at(9) + 0.12, rz: k * 0.45 }, 0.01)), sphere(0.035, C.white, { x: s.at(7), y: base + 2.35 * BRICK, z: s.at(9) + 0.13 }, 8, 6));
  // The wide loft on brackets, with the nest in the middle of it.
  const deck = base + 6 * BRICK;
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.add(rbox(0.09, 0.62, 0.09, C.reddishBrown, { x: s.at(7) + dx * 0.86, y: deck - 0.2, z: s.at(6) + dz * 0.86, rz: -dx * 0.6, rx: dz * 0.6 }, 0.012));
  for (let z = 0; z < 12; z++) s.add(rbox((z % 11 ? 13 : 11) * PITCH - 0.01, PLATE, PITCH - 0.01, z % 2 ? C.tan : C.darkTan, { x: s.at(7), y: deck + PLATE / 2, z: s.at(z + 0.5) }, 0.01));
  const d = deck + PLATE;
  nest(s, 6.4, 6.6, d, 0.72, [C.reddishBrown, C.tan, C.brown, C.darkTan]);
  for (const [x, z, r] of [[5.4, 6.2, 0.12], [7, 7.4, 0.125], [6.8, 5.8, 0.115]]) s.add(egg(s.at(x), d + 0.06, s.at(z), r, C.white, C.darkTan));
  // Half-roof at the back on posts, perches at the front corners.
  for (const x of [1.2, 12.8]) for (const z of [0.8, 3.4]) s.post(x, z, d, 0.72, C.reddishBrown, 0.055);
  s.add(slope(7, 2, tc.main, s.at(3.5), d + 0.72, s.at(3.6), 0, { studs: false }), slope(7, 2, tc.main, s.at(10.5), d + 0.72, s.at(3.6), 0, { studs: false }));
  s.add(slope(7, 2, tc.main, s.at(3.5), d + 0.72 + BRICK, s.at(2.6), 0, { studs: false }), slope(7, 2, tc.main, s.at(10.5), d + 0.72 + BRICK, s.at(2.6), 0, { studs: false }));
  s.add(brick(7, 2, 3, tc.dark, s.at(3.5), d + 0.72, s.at(1.6), { studs: false }), brick(7, 2, 3, tc.dark, s.at(10.5), d + 0.72, s.at(1.6), { studs: false }), brick(7, 1, 1, tc.dark, s.at(3.5), d + 0.72 + 2 * BRICK, s.at(2.1)), brick(7, 1, 1, tc.dark, s.at(10.5), d + 0.72 + 2 * BRICK, s.at(2.1)), brick(7, 1, 3, tc.dark, s.at(3.5), d + 0.72 + BRICK, s.at(1.1), { studs: false }), brick(7, 1, 3, tc.dark, s.at(10.5), d + 0.72 + BRICK, s.at(1.1), { studs: false }));
  for (const x of [1.4, 12.6]) s.add(cyl(0.03, 0.03, 0.4, 8, C.reddishBrown, { x: s.at(x), y: d + 0.2, z: s.at(10.8) }), cyl(0.03, 0.03, 0.44, 8, C.reddishBrown, { x: s.at(x), y: d + 0.4, z: s.at(10.8), rz: Math.PI / 2 }));
  // An old eagle keeping an eye on things.
  s.add(...perched(s.at(12.6), d + 0.42, s.at(10.8)));
  s.flag(0.8, 11, d, 0.75, tc, 1.1);
  return s.done(4.0);
}

function perched(x, y, z) {
  return [
    sphere(0.1, C.reddishBrown, { x, y: y + 0.12, z, sy: 1.35 }, 14, 10),
    sphere(0.08, C.white, { x, y: y + 0.14, z: z + 0.04, sy: 1.2 }, 12, 8),
    sphere(0.066, C.white, { x, y: y + 0.31, z: z + 0.02 }, 12, 8),
    cyl(0.004, 0.026, 0.08, 8, C.yellow, { x, y: y + 0.295, z: z + 0.1, rx: 1.9 }),
    ...[-1, 1].map((k) => rbox(0.04, 0.26, 0.14, '#5a3420', { x: x + k * 0.1, y: y + 0.1, z: z - 0.03, rx: 0.2 }, 0.016)),
    ...[-1, 1].map((k) => sphere(0.011, C.black, { x: x + k * 0.03, y: y + 0.33, z: z + 0.077 }, 6, 5)),
  ];
}

function orcRoost(tc) {
  const s = new Site(3);
  s.plates(0, 0, 15, 15, (x, z) => (hash(x * 7 + z * 5) < 0.4 ? C.darkTan : C.reddishBrown));
  const y = PLATE;
  // A crag of dark rock, hollow at the front.
  const rock = (i) => ['#5c5148', '#6f6257', C.darkGrey][Math.floor(hash(i * 17 + 3) * 3)];
  const tall = (x, z) => {
    const d = Math.hypot((x - 6.6) / 7.6, (z - 4.2) / 6.4);
    return d > 1 ? 0 : Math.max(1, Math.round((1 - d * d) * 8 + (hash(x * 5 + z * 23) - 0.4) * 2.6));
  };
  for (let c = 0; c < 10; c++) {
    for (let z = 0; z < 11; z += 2) {
      for (let x = 0; x < 15; x += 2) {
        const h = tall(x + 0.5, z + 0.5);
        const cave = x >= 4 && x < 9 && z >= 6 && c < 4;
        if (c >= h || cave) continue;
        const edge = c === h - 1;
        const hidden = !edge && [[-2, 0], [2, 0], [0, 2]].every(([dx, dz]) => tall(x + dx + 0.5, z + dz + 0.5) > c && !(x + dx >= 4 && x + dx < 9 && z + dz >= 6 && c < 4));
        if (hidden) continue;
        const w = Math.min(2, 15 - x);
        const i = x * 3 + z * 7 + c * 11;
        if (edge && w === 2 && hash(i) < 0.6) s.add(slope(2, 2, rock(i), s.at(x + 0.5), y + c * BRICK, s.at(z + 0.5), x < 6 ? -Math.PI / 2 : x > 8 ? Math.PI / 2 : 0));
        else s.block(x, z, w, 2, 3, rock(i), y + c * BRICK, edge);
      }
    }
  }
  s.block(4, 5, 5, 1, 12, C.black, y, false);
  // The cave mouth between two enormous fangs, a hide of team colour over it.
  s.tusk(3.4, 9.8, y, 1.35, -0.42);
  s.tusk(9.4, 9.8, y, 1.35, 0.42);
  s.add(rbox(1.16, 0.3, 0.05, tc.main, { x: s.at(6.4), y: y + 4.35 * BRICK, z: s.at(8.6) + 0.02, rx: -0.12 }, 0.014), rbox(1.17, 0.06, 0.055, tc.light, { x: s.at(6.4), y: y + 3.85 * BRICK, z: s.at(8.6) + 0.04, rx: -0.12 }, 0.01));
  skull(s, 6.4, 9.2, y + 4.6 * BRICK, 1.8);
  // Eggs in a nest of bones, more bones than anyone wants to count.
  nest(s, 6.4, 8.8, y, 0.46, [C.bone, C.darkTan, C.brown]);
  for (const [x, z, r] of [[5.6, 8.6, 0.12], [7.1, 8.9, 0.125], [6.3, 9.6, 0.11]]) s.add(egg(s.at(x), y + 0.05, s.at(z), r, '#8fae4c', '#4c6a2b'));
  for (const [x, z, ry] of [[1.6, 12.4, 0.4], [3, 13.4, 1.9], [11, 12.6, 2.6], [12.6, 11.6, 0.9]]) s.add(cyl(0.024, 0.024, 0.3, 8, C.bone, { x: s.at(x), y: y + 0.03, z: s.at(z), rz: Math.PI / 2, ry }), ...[-1, 1].map((k) => sphere(0.042, C.bone, { x: s.at(x) + Math.cos(ry) * 0.15 * k, y: y + 0.035, z: s.at(z) - Math.sin(ry) * 0.15 * k }, 8, 6)));
  for (let i = 0; i < 4; i++) s.add(horn(s.at(12) - 0.02, y, s.at(9.6 + i), 0.5, { rz: 0.5, bend: -0.45, thick: 0.08 }), horn(s.at(12.6), y, s.at(9.6 + i), 0.5, { rz: -0.5, bend: 0.45, thick: 0.08 }));
  // A perch on top with a chain, banners either side.
  const peak = y + 9.4 * BRICK;
  s.add(cyl(0.05, 0.075, 0.9, 10, C.brown, { x: s.at(6.6), y: peak - 0.1, z: s.at(3.6) }), cyl(0.05, 0.05, 0.86, 10, C.reddishBrown, { x: s.at(6.6), y: peak + 0.3, z: s.at(3.6), rz: Math.PI / 2 }), ...[-1, 1].map((k) => horn(s.at(6.6) + k * 0.4, peak + 0.3, s.at(3.6), 0.26, { rz: -k * 0.9, bend: k * 0.5 })));
  s.flag(1, 11.2, y, 1.35, tc, 1.25);
  s.flag(13.4, 13.6, y, 1.0, tc, 1.1);
  palisade(s, 0.4, 13.8, 3.6, 13.8, y, 0.3);
  return s.done(2.85);
}

// ---- oil -------------------------------------------------------------------------------

/** A nodding pump beam pivoting on its post; the horse's head is at +X. */
function pump(s, x, z, y, color, head, ground) {
  s.add(rbox(0.1, 0.52, 0.1, color, { x: s.at(x) - 0.06, y: y + 0.25, z: s.at(z), rz: -0.16 }, 0.012), rbox(0.1, 0.52, 0.1, color, { x: s.at(x) + 0.06, y: y + 0.25, z: s.at(z), rz: 0.16 }, 0.012));
  s.add(cyl(0.05, 0.05, 0.3, 10, ground, { x: s.at(x) + 0.46, y: y + 0.15, z: s.at(z) }));
  const geometry = merge([rbox(0.92, 0.1, 0.11, head, {}, 0.016), rbox(0.14, 0.3, 0.13, head, { x: 0.44, y: -0.04, rz: 0.15 }, 0.03), cyl(0.11, 0.11, 0.12, 14, C.darkGrey, { x: -0.4, y: -0.02, rx: Math.PI / 2 }), cyl(0.045, 0.045, 0.18, 10, C.yellow, { rx: Math.PI / 2 }), cyl(0.01, 0.01, 0.3, 6, C.black, { x: 0.46, y: -0.28 })]);
  return {
    geometry,
    at: [s.at(x), y + 0.52, s.at(z)],
    move: (mesh, clock, b) => {
      mesh.rotation.z = b.constructing ? 0.1 : Math.sin(clock * 1.7 + b.id) * 0.2;
    },
  };
}

function lattice(s, x, z, y, h, r0, r1, color, r = 0.032, floors = 4) {
  const X = s.at(x);
  const Z = s.at(z);
  const w = (k) => r0 + (r1 - r0) * k;
  const lean = Math.atan2(r0 - r1, h);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.add(cyl(r, r * 1.25, h * 1.02, 8, color, { x: X + (dx * (r0 + r1)) / 2, y: y + h / 2, z: Z + (dz * (r0 + r1)) / 2, rx: -dz * lean, rz: dx * lean }));
  for (let f = 0; f < floors; f++) {
    const k0 = f / floors;
    const k1 = (f + 1) / floors;
    const a = w(k0);
    const b = w(k1);
    const geos = [];
    for (const k of [-1, 1]) {
      const L = Math.hypot(a + b, h / floors);
      const t = Math.atan2(a + b, h / floors) * (f % 2 ? 1 : -1) * k;
      geos.push(cyl(r * 0.6, r * 0.6, L, 6, color, { x: X, y: y + h * (k0 + k1) * 0.5, z: Z + (k * (a + b)) / 2, rz: t }), cyl(r * 0.6, r * 0.6, L, 6, color, { x: X + (k * (a + b)) / 2, y: y + h * (k0 + k1) * 0.5, z: Z, rx: t }));
      geos.push(rbox(b * 2 + 0.05, r * 1.5, r * 1.5, color, { x: X, y: y + h * k1, z: Z + k * b }, 0.008), rbox(r * 1.5, r * 1.5, b * 2 + 0.05, color, { x: X + k * b, y: y + h * k1, z: Z }, 0.008));
    }
    s.add(...geos);
  }
}

function humanPlatform(tc) {
  const s = new Site(3);
  const lift = 0.16;
  for (const x of [1.6, 7, 12.4]) for (const z of [1.6, 7, 12.4]) s.add(cyl(0.1, 0.12, lift + 0.42, 12, C.darkGrey, { x: s.at(x), y: (lift - 0.42) / 2, z: s.at(z) }), torus(0.125, 0.03, tc.main, { x: s.at(x), y: 0.06, z: s.at(z), rx: Math.PI / 2 }));
  s.plates(1, 1, 13, 13, (x, z) => ((x + z) % 10 < 5 ? C.lightGrey : C.darkGrey), lift, 5, false);
  const y = lift + PLATE;
  for (const z of [1, 13]) for (let x = 1; x < 14; x += 4) s.block(x, z, x === 13 ? 1 : Math.min(4, 14 - x), 1, 1, C.yellow, y);
  for (const x of [1, 13]) for (let z = 2; z < 13; z += 4) s.block(x, z, 1, Math.min(4, 13 - z), 1, C.yellow, y);
  // Derrick over the well.
  lattice(s, 5, 5, y, 2.1, 0.46, 0.13, C.yellow, 0.034, 4);
  s.add(brick(2, 2, 1, C.darkGrey, s.at(5), y + 2.1, s.at(5)), cyl(0.06, 0.06, 1.9, 10, C.black, { x: s.at(5), y: y + 0.95, z: s.at(5) }), cyl(0.13, 0.15, 0.2, 12, C.darkRed, { x: s.at(5), y: y + 0.1, z: s.at(5) }));
  s.flag(5, 5, y + 2.1 + PLATE, 0.45, tc, 1.2);
  // Tank with a team band, cabin, and a chimney for the donkey engine.
  s.drum(11, 4, 1.9, 3, y, (c) => (c === 1 ? tc.main : C.white), 20);
  s.add(cyl(0.36, 0.38, 0.05, 20, C.lightGrey, { x: s.at(11), y: y + 3 * BRICK + 0.02, z: s.at(4) }), ...[0, 1, 2, 3].map((i) => stud(C.lightGrey, s.at(11) + Math.cos(i * 1.57) * 0.2, y + 3 * BRICK + 0.04, s.at(4) + Math.sin(i * 1.57) * 0.2)));
  s.add(cyl(0.03, 0.03, 1.0, 8, C.darkRed, { x: s.at(8), y: y + 0.12, z: s.at(4.6), rz: Math.PI / 2 }));
  s.block(10, 9, 3, 3, 6, C.white, y, false);
  s.add(rbox(0.36, 0.2, 0.02, C.transClear, { x: s.at(11), y: y + 0.3, z: s.at(11) + 0.105 }, 0.006), slope(4, 3, tc.main, s.at(11), y + 2 * BRICK, s.at(10.2), 0));
  s.drum(9, 8, 0.6, 6, y, (c) => (c > 3 ? C.black : C.darkGrey), 12);
  s.smoke.push([s.at(9), y + 6 * BRICK + 0.04, s.at(8)]);
  for (const [x, z] of [[2.6, 11.6], [3.7, 11.4], [3.1, 10.6]]) s.add(barrel(s.at(x), y, s.at(z), { r: 0.1, h: 0.22, hoop: tc.light, lid: C.darkGrey }));
  const beam = pump(s, 6.6, 10.6, y, C.darkGrey, tc.main, C.darkRed);
  return { ...s.done(3.0), movers: [beam] };
}

function orcPlatform(tc) {
  const s = new Site(3);
  const lift = 0.14;
  for (const x of [1.6, 7, 12.4]) for (const z of [1.6, 7, 12.4]) s.add(cyl(0.1, 0.12, lift + 0.5, 10, hash(x * 3 + z) < 0.5 ? C.brown : C.reddishBrown, { x: s.at(x), y: (lift - 0.42) / 2, z: s.at(z), rz: (hash(x + z * 7) - 0.5) * 0.14 }));
  for (let z = 0; z < 7; z++) s.log(7, 1 + z * 2, lift - 0.1, 13.4 - (z % 2) * 0.8, 0.12, false, z % 2 ? C.brown : C.reddishBrown);
  for (const x of [3, 11]) s.log(x, 7, lift + 0.1, 12.6, 0.05, true, C.darkTan);
  s.plates(2, 2, 11, 11, (x, z) => (hash(x + z * 3) < 0.5 ? C.darkTan : C.brown), lift + 0.13, 4, false);
  const y = lift + 0.13 + PLATE;
  // A derrick of tree trunks and tusks with a flare on top.
  lattice(s, 6, 5, y, 1.8, 0.56, 0.16, C.reddishBrown, 0.05, 3);
  s.add(cyl(0.07, 0.07, 1.7, 10, C.black, { x: s.at(6), y: y + 0.85, z: s.at(5) }), cyl(0.2, 0.12, 0.2, 14, C.darkGrey, { x: s.at(6), y: y + 1.92, z: s.at(5) }));
  for (const k of [-1, 1]) s.add(horn(s.at(6) + k * 0.16, y + 1.8, s.at(5), 0.42, { rz: -k * 0.9, bend: k * 0.42, thick: 0.12 }));
  s.smoke.push([s.at(6), y + 2.3, s.at(5)]);
  // Tar vats: one covered in team-colour hide, one open and bubbling.
  s.add(cyl(0.3, 0.27, 0.42, 16, C.reddishBrown, { x: s.at(11.2), y: y + 0.21, z: s.at(4) }), ...[0.08, 0.32].map((h) => torus(0.295, 0.024, C.darkGrey, { x: s.at(11.2), y: y + h, z: s.at(4), rx: Math.PI / 2 })), cyl(0.05, 0.36, 0.26, 16, tc.main, { x: s.at(11.2), y: y + 0.55, z: s.at(4) }));
  s.add(cyl(0.32, 0.26, 0.32, 16, C.black, { x: s.at(10.8), y: y + 0.17, z: s.at(10) }), torus(0.32, 0.034, C.darkGrey, { x: s.at(10.8), y: y + 0.33, z: s.at(10), rx: Math.PI / 2 }), cyl(0.29, 0.29, 0.02, 16, '#101016', { x: s.at(10.8), y: y + 0.31, z: s.at(10) }), sphere(0.07, '#1b1b24', { x: s.at(10.4), y: y + 0.31, z: s.at(10.3) }, 10, 7), sphere(0.05, '#1b1b24', { x: s.at(11.4), y: y + 0.31, z: s.at(9.6) }, 10, 7));
  for (const [x, z] of [[2.4, 10.8], [3.5, 11.2]]) s.add(barrel(s.at(x), y, s.at(z), { r: 0.105, h: 0.22, hoop: C.bone, lid: C.brown }));
  for (const x of [1.2, 12.8]) for (const z of [1.4, 12.6]) s.stake(x, z, y - 0.1, 0.4, C.brown, C.bone, 0.08);
  skull(s, 6, 8.4, y + 0.66, 1.3);
  s.flag(1.4, 6.6, y - 0.05, 1.3, tc, 1.25);
  s.flag(12.8, 7.4, y - 0.05, 0.95, tc, 1.0);
  const beam = pump(s, 6.6, 11, y, C.brown, C.bone, C.darkGrey);
  const flare = {
    glow: true,
    at: [s.at(6), y + 2.0, s.at(5)],
    geometry: merge([cyl(0.004, 0.13, 0.42, 10, HOT, { y: 0.2 }), cyl(0.004, 0.08, 0.28, 10, HOTTER, { y: 0.14, x: 0.03, z: 0.05 }), cyl(0.004, 0.07, 0.24, 8, HOT, { y: 0.12, x: -0.08 })]),
    move: (mesh, clock, b) => {
      mesh.visible = !b.constructing;
      mesh.rotation.y = clock * 2;
      mesh.scale.set(1, 0.85 + Math.sin(clock * 11 + b.id) * 0.2, 1);
    },
  };
  return { ...s.done(2.75), movers: [beam, flare] };
}

/** An oil slick: dark glossy round plates lying on the water. */
export function oilpatch() {
  const s = new Site(3);
  const shades = ['#0a0a0e', '#101018', '#15121f', '#0d1a24', '#1d1430'];
  const spots = [[0, 0, 0.62], [0.55, 0.3, 0.46], [-0.6, 0.22, 0.44], [0.2, -0.58, 0.46], [-0.38, -0.5, 0.4], [0.72, -0.32, 0.36], [-0.16, 0.66, 0.42], [0.46, 0.8, 0.26], [-0.86, -0.3, 0.28], [-0.72, 0.74, 0.24], [0.98, 0.1, 0.24], [0.66, -0.82, 0.22], [-0.2, -0.98, 0.24], [1.08, 0.62, 0.15], [-1.12, 0.3, 0.16], [0.06, 1.12, 0.18], [-0.86, -0.86, 0.16], [1.12, -0.5, 0.13]];
  spots.forEach(([x, z, r], i) => {
    // Clear of the swell, which rides up to 0.04 above the waterline.
    const h = 0.05 + (i % 4) * 0.007;
    const geos = [cyl(r, r, 0.07, 22, shades[i % shades.length], { x, y: h - 0.035, z })];
    // Thin rings with an oily sheen.
    if (r > 0.3) geos.push(cyl(r * 0.76, r * 0.76, 0.05, 22, ['#2a1b46', '#123340', '#3a1c3e'][i % 3], { x, y: h - 0.022, z }), cyl(r * 0.66, r * 0.66, 0.05, 22, shades[(i + 2) % shades.length], { x, y: h - 0.018, z }));
    if (i % 3 === 0) geos.push(stud(shades[0], x + r * 0.3, h - 0.006, z - r * 0.2, 10));
    s.add(...geos);
  });
  const bubble = (x, z, r, off) => ({
    geometry: merge([sphere(r, '#23202f', {}, 14, 8), sphere(r * 0.22, '#8d86b0', { x: -r * 0.4, y: r * 0.72, z: -r * 0.3 }, 6, 5)]),
    at: [x, 0.055, z],
    move: (mesh, clock, b) => {
      // Swell slowly, then pop.
      const k = (clock * 0.32 + off + b.id * 0.13) % 1;
      const size = k < 0.86 ? Math.sin((k / 0.86) * 1.5) : Math.max(0, 1 - (k - 0.86) / 0.05);
      mesh.scale.setScalar(Math.max(0.001, size));
    },
  });
  return { ...s.done(0.12), movers: [bubble(0.12, 0.1, 0.12, 0), bubble(-0.42, 0.36, 0.09, 0.4), bubble(0.52, -0.3, 0.1, 0.72)] };
}

// ---- the Tidebell -------------------------------------------------------------------------

export function belltower(tc) {
  const s = new Site(3);
  const mossy = (c, i) => (hash(c * 41 + i * 7) < 0.2 ? '#5f7466' : hash(c * 13 + i * 5) < 0.3 ? C.darkGrey : '#8b9290');
  s.plates(0, 0, 15, 15, (x, z) => (hash(x * 3 + z) < 0.5 ? C.darkGrey : '#5f7466'), 0, 5, false);
  let y = PLATE;
  // Worn steps, then a tapering tower of old stone.
  s.block(1, 1, 13, 13, 1, '#8b9290', y).block(2, 2, 11, 11, 2, C.darkGrey, y + PLATE, false);
  y += BRICK;
  const door = (x, z, c) => z === 11 && x >= 6 && x <= 8 && c < 3;
  s.walls(3, 3, 11, 11, 4, y, mossy, door);
  s.block(6, 10, 3, 1, 9, C.black, y, false);
  s.add(rbox(4.2 * PITCH, 0.12, 0.1, '#5f7466', { x: s.at(7), y: y + 3 * BRICK + 0.06, z: s.at(11.6) }, 0.014));
  s.plates(3, 3, 9, 9, C.darkGrey, y + 4 * BRICK, 9, false);
  y += 4 * BRICK + PLATE;
  s.walls(4, 4, 10, 10, 3, y, mossy);
  s.plates(3, 3, 9, 9, '#8b9290', y + 3 * BRICK, 9, true);
  y += 3 * BRICK + PLATE;
  // Open belfry: four stout pillars under a broken stone crown.
  for (const [x, z] of [[3.6, 3.6], [10.4, 3.6], [3.6, 10.4], [10.4, 10.4]]) {
    for (let c = 0; c < 5; c++) s.add(roundBrick(3, mossy(c, x * 3 + z), s.at(x), y + c * BRICK, s.at(z), { studs: false }), cyl(0.125, 0.125, 0.03, 12, C.darkGrey, { x: s.at(x), y: y + c * BRICK + 0.015, z: s.at(z) }));
  }
  const top = y + 5 * BRICK;
  for (const z of [3.6, 10.4]) s.add(brick(9, 1, 2, '#8b9290', s.at(7), top, s.at(z)));
  for (const x of [3.6, 10.4]) s.add(brick(1, 6, 2, C.darkGrey, s.at(x), top, s.at(7)));
  s.add(rbox(7 * PITCH, 0.12, 0.16, C.brown, { x: s.at(7), y: top + 0.08, z: s.at(7) }, 0.02));
  for (const [x, z, h] of [[3.6, 3.6, 3], [10.4, 3.6, 2], [3.6, 10.4, 1], [10.4, 10.4, 3]]) s.add(brick(1, 1, h, '#8b9290', s.at(x), top + 2 * PLATE, s.at(z)));
  // Barnacles and strands of weed up to the old high-water mark.
  const crust = [];
  for (let i = 0; i < 44; i++) {
    const side = i % 4;
    const u = (hash(i * 7) - 0.5) * 1.7;
    const yy = 0.3 + hash(i * 11) ** 1.6 * 1.3;
    const d = yy < 1.2 ? 0.905 : 0.71;
    const v = yy < 1.2 ? u : u * 0.78;
    const [x, z] = side === 0 ? [v, d] : side === 1 ? [v, -d] : side === 2 ? [d, v] : [-d, v];
    if (side === 0 && Math.abs(u) < 0.36 && yy < 1.1) continue;
    if (i % 3) crust.push(cyl(0.018, 0.05, 0.05, 7, i % 2 ? C.white : C.sand, { x, y: yy, z, rx: side === 0 ? Math.PI / 2 : side === 1 ? -Math.PI / 2 : 0, rz: side === 2 ? -Math.PI / 2 : side === 3 ? Math.PI / 2 : 0 }));
    else for (let k = 0; k < 3; k++) crust.push(rbox(side < 2 ? 0.05 : 0.025, 0.17, side < 2 ? 0.025 : 0.05, k % 2 ? C.darkGreen : C.olive, { x: x + (side < 2 ? (k % 2) * 0.03 : 0), y: yy - k * 0.13, z: z + (side < 2 ? 0 : (k % 2) * 0.03) }, 0.01));
  }
  for (let i = 0; i < crust.length; i += 9) s.add(...crust.slice(i, i + 9));
  // Two long banners show who holds it.
  for (const x of [4.2, 9.8]) s.add(rbox(0.28, 1.0, 0.03, tc.main, { x: s.at(x), y: PLATE + BRICK + 4 * BRICK - 0.5, z: s.at(11) + 0.13 }, 0.01), rbox(0.3, 0.07, 0.036, tc.light, { x: s.at(x), y: PLATE + 5 * BRICK - 0.95, z: s.at(11) + 0.13 }, 0.008), rbox(0.34, 0.05, 0.06, C.yellow, { x: s.at(x), y: PLATE + 5 * BRICK, z: s.at(11) + 0.13 }, 0.01));
  for (const x of [3.6, 10.4]) s.flag(x, 3.6, top + (x < 7 ? 3 : 2) * PLATE + 2 * PLATE, 0.5, tc, 1.0);
  // The bell: bronze gone green, big enough to fill the belfry.
  const bronze = '#4f8f7c';
  const bell = merge([
    cyl(0.17, 0.3, 0.3, 24, bronze, { y: -0.42 }),
    cyl(0.3, 0.44, 0.34, 24, '#5ea48e', { y: -0.74 }),
    cyl(0.44, 0.5, 0.12, 24, bronze, { y: -0.97 }),
    torus(0.485, 0.045, '#7c6a34', { y: -1.02, rx: Math.PI / 2 }),
    torus(0.315, 0.026, '#7c6a34', { y: -0.58, rx: Math.PI / 2 }),
    sphere(0.17, bronze, { y: -0.28, sy: 0.7 }, 18, 10),
    torus(0.08, 0.034, '#7c6a34', { y: -0.1 }),
    cyl(0.03, 0.03, 0.8, 8, C.darkGrey, { y: -0.72 }),
    sphere(0.1, C.darkGrey, { y: -1.1 }, 12, 8),
  ]);
  const runes = [];
  const mark = (x, yy, z, side) => {
    const t = side ? { ry: Math.PI / 2 } : {};
    const p = (u, v) => (side ? { x, y: yy + v, z: z + u } : { x: x + u, y: yy + v, z });
    runes.push(rbox(0.024, 0.18, 0.02, '#35d6c0', { ...p(-0.04, 0), ...t }, 0.004), rbox(0.024, 0.11, 0.02, '#35d6c0', { ...p(0.02, 0.045), ...t, rz: side ? 0 : 0.8 }, 0.004), rbox(0.024, 0.09, 0.02, '#35d6c0', { ...p(0.02, -0.035), ...t, rz: side ? 0 : -0.8 }, 0.004));
  };
  const band = PLATE + BRICK + 4 * BRICK + PLATE + 1.5 * BRICK;
  for (const u of [-0.42, -0.14, 0.14, 0.42]) {
    mark(u, band, 0.708, false);
    mark(0.708, band, u, true);
    mark(-0.708, band, u, true);
  }
  for (const u of [-0.16, 0.16]) mark(u, PLATE + BRICK + 3.7 * BRICK, 0.912, false);
  return {
    ...s.done(top + 0.55),
    movers: [
      {
        geometry: bell,
        at: [0, top + 0.06, 0],
        move: (mesh, clock, b) => {
          mesh.visible = !b.constructing || b.progress > 0.95;
          mesh.rotation.z = Math.sin(clock * 1.1) * 0.09;
        },
      },
      { geometry: merge(runes), at: [0, 0, 0], glow: true },
    ],
  };
}

export const human = { shipyard: humanShipyard, foundry: humanFoundry, roost: humanRoost, oilplatform: humanPlatform };
export const orc = { shipyard: orcShipyard, foundry: orcFoundry, roost: orcRoost, oilplatform: orcPlatform };
